/**
 * GBIF / BC CDC integration layer
 * -------------------------------
 * Populates the local Species catalogue from public biodiversity data.
 *
 * Strategy (2 calls per group + 1 per species, all against the public GBIF REST API):
 *   1. Ask GBIF's occurrence index which species have been recorded in British
 *      Columbia, using a *facet* on speciesKey. This returns the most-observed
 *      species keys without downloading millions of occurrence records.
 *   2. Resolve each speciesKey against the GBIF backbone taxonomy
 *      (/species/{key}) for scientific name, genus, family…
 *   3. Look up vernacular (common) names in English.
 *   4. Attach a provincial conservation status. The BC Conservation Data Centre
 *      does not expose a simple public JSON API, so this is *simulated* with a
 *      lookup table (getBcCdcStatus). Swap that function for a real call to the
 *      BC Species & Ecosystems Explorer export when available.
 *
 * GBIF docs: https://techdocs.gbif.org/en/openapi/
 */
const Species = require('../models/Species');

const GBIF = process.env.GBIF_BASE_URL || 'https://api.gbif.org/v1';

// GBIF backbone taxon keys for the three E-Flora BC groups
const GROUP_TAXON_KEYS = {
  'Vascular Plant': 7707728, // phylum Tracheophyta
  Bryophyte: 35, //             phylum Bryophyta (mosses)
  Fungus: 5, //                 kingdom Fungi
};

/** Small fetch wrapper with timeout + JSON parsing (Node 18+ has global fetch). */
async function gbifGet(path, params = {}) {
  const url = new URL(`${GBIF}${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'eflora-bc-student-project/1.0' },
    });
    if (!res.ok) throw new Error(`GBIF ${res.status} for ${url.pathname}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Step 1 — most-recorded species keys in BC for a taxon group.
 * limit=0 means "don't return occurrence records, only the facet counts".
 */
async function fetchBcSpeciesKeys(taxonKey, facetLimit = 40) {
  const data = await gbifGet('/occurrence/search', {
    country: 'CA',
    stateProvince: 'British Columbia',
    taxonKey,
    hasCoordinate: 'true',
    limit: 0,
    facet: 'speciesKey',
    facetLimit,
  });
  const counts = data.facets?.[0]?.counts ?? [];
  return counts.map((c) => ({ speciesKey: Number(c.name), occurrences: c.count }));
}

/** Steps 2 + 3 — taxonomy and English common name for one species. */
async function fetchSpeciesDetails(speciesKey) {
  const [taxon, vernacular] = await Promise.all([
    gbifGet(`/species/${speciesKey}`),
    gbifGet(`/species/${speciesKey}/vernacularNames`, { limit: 50 }).catch(() => ({ results: [] })),
  ]);
  const english = vernacular.results?.find((v) => v.language === 'eng');
  return {
    gbifKey: speciesKey,
    scientificName: taxon.canonicalName || taxon.scientificName,
    genus: taxon.genus || (taxon.canonicalName || '').split(' ')[0],
    family: taxon.family || '',
    commonName: english?.vernacularName || '',
  };
}

/**
 * Step 4 — SIMULATED BC Conservation Data Centre lookup.
 * Keys are scientific names; values mirror real CDC list designations for
 * a handful of well-known BC taxa. Everything else defaults to Yellow (secure).
 */
const BC_CDC_SIMULATED = {
  'Erythronium montanum': { status: 'Yellow' },
  'Lupinus densiflorus': { status: 'Red', federal: 'Endangered' },
  'Limnanthes macounii': { status: 'Red', federal: 'Threatened' },
  'Camassia leichtlinii': { status: 'Yellow' },
  'Quercus garryana': { status: 'Yellow' },
  'Castilleja levisecta': { status: 'Red', federal: 'Endangered' },
  'Triteleia howellii': { status: 'Red', federal: 'Endangered' },
  'Sanicula bipinnatifida': { status: 'Red', federal: 'Threatened' },
  'Cephalanthera austiniae': { status: 'Red', federal: 'Threatened' },
  'Isoetes nuttallii': { status: 'Blue' },
  'Bartramia stricta': { status: 'Red', federal: 'Endangered' },
  'Cytisus scoparius': { status: 'Exotic' },
  'Hedera helix': { status: 'Exotic' },
};

function getBcCdcStatus(scientificName) {
  const hit = BC_CDC_SIMULATED[scientificName];
  return { conservationStatus: hit?.status ?? 'Yellow', federalStatus: hit?.federal ?? null };
}

/** Run an async mapper over items with limited parallelism (be polite to GBIF). */
async function mapWithConcurrency(items, concurrency, fn) {
  const results = [];
  let i = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (i < items.length) {
      const idx = i++;
      try {
        results[idx] = await fn(items[idx]);
      } catch (err) {
        console.warn(`  ⚠ skipped item ${idx}: ${err.message}`);
        results[idx] = null;
      }
    }
  });
  await Promise.all(workers);
  return results.filter(Boolean);
}

/**
 * Public entry point: sync all three groups into MongoDB (upsert by scientificName).
 * @returns {Promise<{ upserted: number, byGroup: Record<string, number> }>}
 */
async function syncSpeciesFromGbif({ limitPerGroup = 40 } = {}) {
  const byGroup = {};
  let upserted = 0;

  for (const [group, taxonKey] of Object.entries(GROUP_TAXON_KEYS)) {
    console.log(`🔄 GBIF: fetching top ${limitPerGroup} ${group} species in BC…`);
    const keys = await fetchBcSpeciesKeys(taxonKey, limitPerGroup);
    const details = await mapWithConcurrency(keys, 5, (k) => fetchSpeciesDetails(k.speciesKey));

    const ops = details
      .filter((d) => d.scientificName && d.genus)
      .map((d) => ({
        updateOne: {
          filter: { scientificName: d.scientificName },
          update: {
            $set: {
              ...d,
              ...getBcCdcStatus(d.scientificName),
              group,
              source: 'GBIF',
              lastSyncedAt: new Date(),
            },
          },
          upsert: true,
        },
      }));

    if (ops.length) {
      const result = await Species.bulkWrite(ops, { ordered: false });
      upserted += result.upsertedCount + result.modifiedCount;
    }
    byGroup[group] = ops.length;
  }

  return { upserted, byGroup };
}

module.exports = {
  syncSpeciesFromGbif,
  fetchBcSpeciesKeys,
  fetchSpeciesDetails,
  getBcCdcStatus,
};
