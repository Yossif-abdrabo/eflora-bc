/**
 * MongoDB connection helper (Tier 3 — data tier).
 * Uses Mongoose so that schemas/validation live in the application layer.
 *
 * Two modes:
 *   - Normal:  connects to MONGO_URI (local mongod or MongoDB Atlas).
 *   - Memory:  `npm run dev:memory` (or USE_MEMORY_DB=true) starts a throwaway
 *              in-memory MongoDB via mongodb-memory-server and seeds demo
 *              data. No MongoDB install needed; data is lost on restart.
 */
const mongoose = require('mongoose');

let memoryServer = null;

async function connectDB() {
  // Flag works on every OS (Windows cmd can't do `VAR=x node ...` in npm scripts)
  const useMemory = process.env.USE_MEMORY_DB === 'true' || process.argv.includes('--memory-db');
  try {
    let uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/eflora_bc';

    if (useMemory) {
      // Required lazily: it's a devDependency and only needed in this mode
      const { MongoMemoryServer } = require('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri('eflora_bc');
    }

    await mongoose.connect(uri);
    console.log(
      `✅ MongoDB connected: ${useMemory ? '(in-memory) ' : ''}${mongoose.connection.host}/${mongoose.connection.name}`
    );

    if (useMemory) {
      const { seedDatabase } = require('../scripts/seedData');
      const { species, observations } = await seedDatabase();
      console.log(`🌱 In-memory DB seeded with ${species} species and ${observations} observations`);
    }
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err.message);
    process.exit(1); // fail fast — the API is useless without its datastore
  }
}

// Stop the in-memory server cleanly on Ctrl+C / nodemon restarts
async function shutdown() {
  await mongoose.disconnect().catch(() => {});
  if (memoryServer) await memoryServer.stop();
  process.exit(0);
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

module.exports = connectDB;
