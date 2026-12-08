/**
 * Demo dataset + seeding function, shared by:
 *   - scripts/seed.js           (npm run seed — seeds your real MongoDB)
 *   - config/db.js memory mode  (npm run dev:memory — auto-seeds on startup)
 */
const Species = require('../models/Species');
const Observation = require('../models/Observation');

const SPECIES = [
  { scientificName: 'Erythronium oregonum', commonName: 'White Fawn Lily', genus: 'Erythronium', family: 'Liliaceae', group: 'Vascular Plant', conservationStatus: 'Yellow' },
  { scientificName: 'Camassia quamash', commonName: 'Common Camas', genus: 'Camassia', family: 'Asparagaceae', group: 'Vascular Plant', conservationStatus: 'Yellow' },
  { scientificName: 'Lupinus densiflorus', commonName: 'Dense-flowered Lupine', genus: 'Lupinus', family: 'Fabaceae', group: 'Vascular Plant', conservationStatus: 'Red', federalStatus: 'Endangered' },
  { scientificName: 'Castilleja levisecta', commonName: 'Golden Paintbrush', genus: 'Castilleja', family: 'Orobanchaceae', group: 'Vascular Plant', conservationStatus: 'Red', federalStatus: 'Endangered' },
  { scientificName: 'Isoetes nuttallii', commonName: "Nuttall's Quillwort", genus: 'Isoetes', family: 'Isoetaceae', group: 'Vascular Plant', conservationStatus: 'Blue' },
  { scientificName: 'Arbutus menziesii', commonName: 'Arbutus', genus: 'Arbutus', family: 'Ericaceae', group: 'Vascular Plant', conservationStatus: 'Yellow' },
  { scientificName: 'Polystichum munitum', commonName: 'Sword Fern', genus: 'Polystichum', family: 'Dryopteridaceae', group: 'Vascular Plant', conservationStatus: 'Yellow' },
  { scientificName: 'Cytisus scoparius', commonName: 'Scotch Broom', genus: 'Cytisus', family: 'Fabaceae', group: 'Vascular Plant', conservationStatus: 'Exotic' },
  { scientificName: 'Sphagnum capillifolium', commonName: 'Red Peat Moss', genus: 'Sphagnum', family: 'Sphagnaceae', group: 'Bryophyte', conservationStatus: 'Yellow' },
  { scientificName: 'Bartramia stricta', commonName: 'Rigid Apple Moss', genus: 'Bartramia', family: 'Bartramiaceae', group: 'Bryophyte', conservationStatus: 'Red', federalStatus: 'Endangered' },
  { scientificName: 'Cantharellus formosus', commonName: 'Pacific Golden Chanterelle', genus: 'Cantharellus', family: 'Cantharellaceae', group: 'Fungus', conservationStatus: 'Yellow' },
  { scientificName: 'Amanita muscaria', commonName: 'Fly Agaric', genus: 'Amanita', family: 'Amanitaceae', group: 'Fungus', conservationStatus: 'Yellow' },
];

// [speciesName, lat, lng, habitat]
const SIGHTINGS = [
  ['Erythronium oregonum', 48.4284, -123.3656, 'Coastal Bluff / Shoreline'],
  ['Camassia quamash', 48.4120, -123.3550, 'Grassland'],
  ['Lupinus densiflorus', 48.4660, -123.3010, 'Grassland'],
  ['Castilleja levisecta', 48.3820, -123.4120, 'Coastal Bluff / Shoreline'],
  ['Isoetes nuttallii', 48.5200, -123.4500, 'Wetland / Bog'],
  ['Arbutus menziesii', 49.1650, -123.9400, 'Coastal Forest'],
  ['Polystichum munitum', 49.3043, -123.1443, 'Coastal Forest'],
  ['Cytisus scoparius', 49.2500, -123.1000, 'Urban / Disturbed'],
  ['Sphagnum capillifolium', 49.1300, -123.0100, 'Wetland / Bog'],
  ['Bartramia stricta', 48.7800, -123.6500, 'Coastal Bluff / Shoreline'],
  ['Cantharellus formosus', 49.6800, -124.9900, 'Coastal Forest'],
  ['Amanita muscaria', 50.1163, -122.9574, 'Subalpine / Alpine'],
  ['Polystichum munitum', 54.3150, -130.3200, 'Coastal Forest'],
  ['Amanita muscaria', 53.9171, -122.7497, 'Interior Forest'],
];

/** Clears and re-populates the Species and Observation collections. */
async function seedDatabase() {
  await Promise.all([Species.deleteMany({}), Observation.deleteMany({})]);
  const species = await Species.insertMany(SPECIES.map((s) => ({ ...s, source: 'Manual' })));
  const byName = Object.fromEntries(species.map((s) => [s.scientificName, s]));

  await Observation.insertMany(
    SIGHTINGS.map(([name, lat, lng, habitat], i) => {
      const sp = byName[name];
      return {
        species: sp._id,
        speciesName: sp.scientificName,
        genus: sp.genus,
        commonName: sp.commonName,
        conservationStatus: sp.conservationStatus,
        location: { type: 'Point', coordinates: [lng, lat] },
        habitat,
        observerName: 'Seed Data',
        status: i % 4 === 0 ? 'pending' : 'verified',
        observedAt: new Date(Date.now() - i * 86400000 * 3),
      };
    })
  );

  return { species: species.length, observations: SIGHTINGS.length };
}

module.exports = { seedDatabase, SPECIES, SIGHTINGS };
