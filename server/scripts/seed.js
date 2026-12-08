/**
 * CLI: npm run seed
 * Seeds a small, offline-friendly dataset (species + observations) into the
 * MongoDB at MONGO_URI so the app can be demoed without calling GBIF.
 * Safe to re-run: it clears both collections first.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { seedDatabase } = require('./seedData');

(async () => {
  await connectDB();
  try {
    const { species, observations } = await seedDatabase();
    console.log(`🌱 Seeded ${species} species and ${observations} observations`);
  } catch (err) {
    console.error('❌ Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
