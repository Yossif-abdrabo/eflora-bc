/**
 * E-Flora BC — Express API entry point
 * ------------------------------------
 * Tier 2 (application/logic tier) of the 3-tier architecture:
 *   Tier 1: React client  →  Tier 2: this Express API  →  Tier 3: MongoDB + GBIF/CDC
 *
 * Responsibilities:
 *   - Bootstraps environment config and the MongoDB connection
 *   - Registers global middleware (CORS, JSON parsing, logging, static uploads)
 *   - Mounts the REST resource routers under /api
 *   - Provides 404 and centralised error handling
 */
require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const connectDB = require('./config/db');
const speciesRoutes = require('./routes/speciesRoutes');
const observationRoutes = require('./routes/observationRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

// ---------- Global middleware ----------
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Uploaded observation photos are served statically, e.g. /uploads/1699999-abc.jpg
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ---------- Health check ----------
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'eflora-bc-api', time: new Date().toISOString() });
});

// ---------- Resource routes ----------
app.use('/api/species', speciesRoutes);
app.use('/api/observations', observationRoutes);

// ---------- Error handling (must be registered last) ----------
app.use(notFound);
app.use(errorHandler);

// ---------- Start ----------
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🌿 E-Flora BC API listening on http://localhost:${PORT}`);
  });
});

module.exports = app; // exported for testing (e.g. with supertest)
