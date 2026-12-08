/**
 * Observation model — a single citizen-submitted, geotagged sighting.
 *
 * Location is stored as a GeoJSON Point so MongoDB's 2dsphere index can answer
 * spatial queries (e.g. "all sightings inside the current map viewport").
 * NOTE: GeoJSON order is [longitude, latitude].
 */
const mongoose = require('mongoose');
const { CONSERVATION_STATUSES } = require('./Species');

const HABITATS = [
  'Coastal Forest',
  'Interior Forest',
  'Subalpine / Alpine',
  'Grassland',
  'Wetland / Bog',
  'Riparian',
  'Coastal Bluff / Shoreline',
  'Urban / Disturbed',
  'Other',
];

const REVIEW_STATUSES = ['pending', 'verified', 'rejected'];

const observationSchema = new mongoose.Schema(
  {
    // Link to the catalogue when the name matches a known species
    species: { type: mongoose.Schema.Types.ObjectId, ref: 'Species', default: null },
    // Scientific name if matched to the catalogue, otherwise the observer's text
    speciesName: { type: String, required: [true, 'Species name is required'], trim: true },
    // Exactly what the observer typed (kept for audit / expert review)
    submittedName: { type: String, trim: true },

    // Denormalised from Species at submission time so the map can filter fast
    genus: { type: String, trim: true, index: true },
    commonName: { type: String, trim: true },
    conservationStatus: { type: String, enum: CONSERVATION_STATUSES, default: 'Unknown', index: true },

    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: {
        type: [Number], // [lng, lat]
        required: true,
        validate: {
          validator: ([lng, lat]) => lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90,
          message: 'Coordinates out of range',
        },
      },
    },
    locationAccuracyM: { type: Number, default: null }, // from browser geolocation

    habitat: { type: String, enum: HABITATS, required: true },
    notes: { type: String, maxlength: 1000, default: '' },
    imageUrl: { type: String, default: '' },
    observedAt: { type: Date, default: Date.now },

    observer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    observerName: { type: String, default: 'Anonymous' },

    // Moderation workflow: new uploads are 'pending' until reviewed by an expert
    status: { type: String, enum: REVIEW_STATUSES, default: 'pending', index: true },
  },
  { timestamps: true }
);

observationSchema.index({ location: '2dsphere' });

// Convenience virtuals so the client doesn't need to know about GeoJSON ordering
observationSchema.virtual('lat').get(function () {
  return this.location?.coordinates?.[1];
});
observationSchema.virtual('lng').get(function () {
  return this.location?.coordinates?.[0];
});
observationSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Observation', observationSchema);
module.exports.HABITATS = HABITATS;
module.exports.REVIEW_STATUSES = REVIEW_STATUSES;
