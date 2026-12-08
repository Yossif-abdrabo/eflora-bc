/**
 * /api/observations — citizen sightings (map pins)
 *
 *   GET  /api/observations
 *        ?q=lily                     text match on species/common name
 *        ?genus=Erythronium
 *        ?status=Red,Blue            conservation status(es)
 *        ?review=verified            pending | verified | rejected
 *        ?bbox=minLng,minLat,maxLng,maxLat   only pins inside the map viewport
 *   GET  /api/observations/:id
 *   POST /api/observations           multipart/form-data with optional "photo" file
 */
const fs = require('fs/promises');
const express = require('express');
const Observation = require('../models/Observation');
const Species = require('../models/Species');
const upload = require('../middleware/upload');

const router = express.Router();
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------- GET: map pins ----------
router.get('/', async (req, res, next) => {
  try {
    const { q, genus, status, review, bbox } = req.query;
    const filter = {};

    // By default hide rejected submissions from the public map
    filter.status = review ? review : { $ne: 'rejected' };

    if (genus) filter.genus = new RegExp(`^${escapeRegex(genus)}$`, 'i');
    if (status) filter.conservationStatus = { $in: String(status).split(',') };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ speciesName: rx }, { commonName: rx }, { genus: rx }];
    }

    // Spatial filter using the 2dsphere index
    if (bbox) {
      const [minLng, minLat, maxLng, maxLat] = bbox.split(',').map(Number);
      if ([minLng, minLat, maxLng, maxLat].some(Number.isNaN)) {
        return res.status(400).json({ error: { message: 'bbox must be minLng,minLat,maxLng,maxLat' } });
      }
      filter.location = {
        $geoWithin: { $box: [[minLng, minLat], [maxLng, maxLat]] },
      };
    }

    const observations = await Observation.find(filter)
      .sort({ observedAt: -1 })
      .limit(1000) // safety cap for the map; use clustering/pagination beyond this
      .populate('species', 'scientificName commonName family group');

    res.json({ data: observations, meta: { count: observations.length } });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const obs = await Observation.findById(req.params.id).populate('species');
    if (!obs) return res.status(404).json({ error: { message: 'Observation not found' } });
    res.json({ data: obs });
  } catch (err) {
    next(err);
  }
});

// ---------- POST: new citizen upload ----------
router.post('/', upload.single('photo'), async (req, res, next) => {
  // Multer has already written the photo to disk; delete it if the submission is rejected
  const discardPhoto = () => req.file && fs.unlink(req.file.path).catch(() => {});
  res.on('finish', () => res.statusCode >= 400 && discardPhoto());

  try {
    const { speciesName, latitude, longitude, accuracy, habitat, notes, observedAt, observerName } =
      req.body;

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ error: { message: 'Valid latitude and longitude are required' } });
    }

    // Soft geographic check: BC spans roughly 48.2–60.0 N, 114.0–139.1 W
    const insideBC = lat >= 48 && lat <= 60.1 && lng >= -139.2 && lng <= -114;
    if (!insideBC) {
      return res
        .status(400)
        .json({ error: { message: 'Observation must be located within British Columbia' } });
    }

    // Try to link to a catalogue entry (match scientific OR common name, case-insensitive)
    const nameRx = new RegExp(`^${escapeRegex(speciesName || '')}$`, 'i');
    const match = await Species.findOne({ $or: [{ scientificName: nameRx }, { commonName: nameRx }] });

    const observation = await Observation.create({
      species: match?._id ?? null,
      speciesName: match?.scientificName ?? speciesName,
      submittedName: speciesName,
      genus: match?.genus ?? (speciesName || '').trim().split(/\s+/)[0],
      commonName: match?.commonName ?? '',
      conservationStatus: match?.conservationStatus ?? 'Unknown',
      location: { type: 'Point', coordinates: [lng, lat] },
      locationAccuracyM: accuracy ? Number(accuracy) : null,
      habitat,
      notes,
      observedAt: observedAt ? new Date(observedAt) : Date.now(),
      observerName: observerName || 'Anonymous',
      imageUrl: req.file ? `/uploads/${req.file.filename}` : '',
      status: 'pending',
    });

    res.status(201).json({ data: observation });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
