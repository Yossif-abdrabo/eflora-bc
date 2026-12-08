/**
 * Species model — the taxonomic catalogue ("electronic atlas" entries).
 *
 * Records are populated from external authorities (GBIF backbone taxonomy and
 * a simulated BC Conservation Data Centre feed) via services/gbifService.js,
 * then cached locally so the map and search stay fast and work offline.
 */
const mongoose = require('mongoose');

// BC CDC provincial lists: Red = extirpated/endangered/threatened,
// Blue = special concern, Yellow = secure. "Exotic" = introduced/non-native.
const CONSERVATION_STATUSES = ['Red', 'Blue', 'Yellow', 'Exotic', 'Unknown'];

// The three major groups covered by E-Flora BC
const TAXON_GROUPS = ['Vascular Plant', 'Bryophyte', 'Fungus'];

const speciesSchema = new mongoose.Schema(
  {
    scientificName: { type: String, required: true, unique: true, trim: true },
    commonName: { type: String, trim: true, default: '' },
    genus: { type: String, required: true, trim: true, index: true },
    family: { type: String, trim: true },
    group: { type: String, enum: TAXON_GROUPS, required: true },

    conservationStatus: {
      type: String,
      enum: CONSERVATION_STATUSES,
      default: 'Unknown',
      index: true,
    },
    // Federal SARA / COSEWIC designation if any (e.g. "Endangered")
    federalStatus: { type: String, default: null },

    description: { type: String, default: '' },
    imageUrl: { type: String, default: '' },

    // Provenance — where this record came from
    source: { type: String, enum: ['GBIF', 'BC-CDC', 'Manual'], default: 'Manual' },
    gbifKey: { type: Number, index: true, sparse: true },
    lastSyncedAt: { type: Date },
  },
  { timestamps: true }
);

// Full-text index powers the sidebar search box (common name / scientific name / genus)
speciesSchema.index({ scientificName: 'text', commonName: 'text', genus: 'text' });

module.exports = mongoose.model('Species', speciesSchema);
module.exports.CONSERVATION_STATUSES = CONSERVATION_STATUSES;
module.exports.TAXON_GROUPS = TAXON_GROUPS;
