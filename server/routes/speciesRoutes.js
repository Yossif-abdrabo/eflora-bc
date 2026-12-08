/**
 * /api/species — taxonomic catalogue
 *
 *   GET  /api/species              list/search the catalogue
 *        ?q=fern                   text search (common, scientific, genus)
 *        ?genus=Erythronium        exact genus
 *        ?group=Bryophyte          Vascular Plant | Bryophyte | Fungus
 *        ?status=Red               Red | Blue | Yellow | Exotic | Unknown
 *        ?page=1&limit=50          pagination
 *   GET  /api/species/:id          one species
 *   POST /api/species/sync         pull species from GBIF into the local cache
 */
const express = require('express');
const Species = require('../models/Species');
const { syncSpeciesFromGbif } = require('../services/gbifService');

const router = express.Router();

// Escape user input before building a RegExp (prevents ReDoS / injection)
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get('/', async (req, res, next) => {
  try {
    const { q, genus, group, status } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);

    const filter = {};
    if (genus) filter.genus = new RegExp(`^${escapeRegex(genus)}$`, 'i');
    if (group) filter.group = group;
    if (status) filter.conservationStatus = { $in: String(status).split(',') };
    if (q) {
      // Partial, case-insensitive match is friendlier than $text for a live search box
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ commonName: rx }, { scientificName: rx }, { genus: rx }];
    }

    const [items, total] = await Promise.all([
      Species.find(filter)
        .sort({ scientificName: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Species.countDocuments(filter),
    ]);

    res.json({ data: items, meta: { total, page, limit, pages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const species = await Species.findById(req.params.id).lean();
    if (!species) return res.status(404).json({ error: { message: 'Species not found' } });
    res.json({ data: species });
  } catch (err) {
    next(err);
  }
});

// In a real deployment this would be admin-only (auth middleware) or a cron job.
router.post('/sync', async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.body?.limit, 10) || 40, 200);
    const result = await syncSpeciesFromGbif({ limitPerGroup: limit });
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
