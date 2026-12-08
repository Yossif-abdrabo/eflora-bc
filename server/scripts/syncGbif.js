/**
 * CLI: npm run sync:gbif
 * Pulls BC species from GBIF into MongoDB without going through HTTP.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { syncSpeciesFromGbif } = require('../services/gbifService');

(async () => {
  await connectDB();
  try {
    const result = await syncSpeciesFromGbif({ limitPerGroup: 40 });
    console.log('✅ Sync complete:', result);
  } catch (err) {
    console.error('❌ Sync failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
