# 🌿 E-Flora BC — Citizen Botanical & Geoinformatics Platform

A 3-tier web application where citizen scientists explore an interactive atlas of
British Columbia's vascular plants, bryophytes and fungi, and upload their own
geotagged photo observations.

| Tier | Technology | Responsibility |
|------|------------|----------------|
| Presentation | React 18 + Vite, Tailwind CSS, React-Leaflet | Map dashboard, filters, upload form |
| Application | Node.js 18+, Express 4 | REST API, validation, file uploads, GBIF integration |
| Data | MongoDB (Mongoose) + GBIF public API + simulated BC CDC | Users, species catalogue, observations |

## Project structure

```
eflora-bc/
├── README.md
├── server/                         # Node.js / Express API
│   ├── package.json
│   ├── .env.example
│   ├── server.js                   # entry point: middleware, routes, error handling
│   ├── config/
│   │   └── db.js                   # MongoDB connection
│   ├── models/
│   │   ├── Species.js              # taxonomic catalogue + conservation status
│   │   ├── Observation.js          # citizen sightings (GeoJSON Point, 2dsphere index)
│   │   └── User.js                 # citizen-scientist profiles
│   ├── routes/
│   │   ├── speciesRoutes.js        # GET /api/species, GET /:id, POST /sync
│   │   └── observationRoutes.js    # GET /api/observations, GET /:id, POST /
│   ├── services/
│   │   └── gbifService.js          # GBIF + simulated BC CDC integration layer
│   ├── middleware/
│   │   ├── upload.js               # multer image upload config
│   │   └── errorHandler.js         # 404 + centralised JSON errors
│   ├── scripts/
│   │   ├── seedData.js             # demo dataset + seedDatabase()
│   │   ├── seed.js                 # npm run seed
│   │   └── syncGbif.js             # import species from GBIF
│   └── uploads/                    # stored photos (created at runtime)
│
└── client/                         # React front end
    ├── package.json
    ├── vite.config.js              # dev proxy → Express on :5000
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── App.jsx                 # layout + state owner
        ├── index.css
        ├── constants.js            # status colours, habitats, BC bounds
        ├── api/
        │   └── client.js           # fetch wrappers for the REST API
        ├── data/
        │   └── mockObservations.js # fallback pins when the API is offline
        └── components/
            ├── MapView.jsx         # Leaflet map, coloured pins, popups, legend
            ├── Sidebar.jsx         # search, genus + status filters, result list
            └── UploadForm.jsx      # mobile-friendly sighting form
```

## Running locally

Prerequisites: Node.js 18 or newer. MongoDB is optional, as described below.

**Quickest (no MongoDB install):** this starts a throwaway in-memory MongoDB and seeds it with demo data on every start. The first run downloads a MongoDB binary of about 600 MB into `server/node_modules/.cache`.

```bash
cd server
npm install
npm run dev:memory  # API on http://localhost:5000
```

**With a real MongoDB** (local `mongod` or a MongoDB Atlas URI in `.env`):

```bash
cd server
cp .env.example .env
npm install
npm run seed        # demo data (no internet needed)
npm run dev         # API on http://localhost:5000
```

Optional: pull real BC species from GBIF into the catalogue.

```bash
npm run sync:gbif
```

In a second terminal:

```bash
cd client
npm install
npm run dev         # app on http://localhost:5173
```

If the API isn't running, the client falls back to built-in mock pins so the UI can still be demoed.

## REST API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/species?q=&genus=&group=&status=&page=&limit=` | Search the species catalogue |
| GET | `/api/species/:id` | One species |
| POST | `/api/species/sync` | Import species from GBIF (`{ "limit": 40 }`) |
| GET | `/api/observations?q=&genus=&status=Red,Blue&review=&bbox=minLng,minLat,maxLng,maxLat` | Map pins |
| GET | `/api/observations/:id` | One observation |
| POST | `/api/observations` | `multipart/form-data`: `speciesName`, `latitude`, `longitude`, `habitat`, optional `photo`, `notes`, `observedAt`, `observerName`, `accuracy` |

Errors always come back as `{ "error": { "message": "...", "details": { field: msg } } }`.

## Design notes

- **GeoJSON + 2dsphere index**: observations store `[lng, lat]` so MongoDB can answer viewport (`bbox`) queries efficiently. The API also exposes `lat`/`lng` virtuals for the client.
- **Denormalised status**: an observation copies `genus` and `conservationStatus` from its matched species at submission time, so map filtering needs no joins.
- **Name normalisation**: if the typed name matches a catalogue entry, whether by common or scientific name and in any case, `speciesName` becomes the canonical scientific name. The raw text is kept in `submittedName` for expert review.
- **Moderation workflow**: new uploads start as `pending`; experts would mark them `verified` or `rejected`. Rejected sightings are hidden from the public map.
- **GBIF integration**: `services/gbifService.js` uses an occurrence-search *facet* on `speciesKey` (filtered to `stateProvince=British Columbia`) to find the most-recorded species per group, then resolves taxonomy and English common names from the GBIF backbone.
- **BC CDC status is simulated**: the BC Conservation Data Centre has no simple public JSON API, so `getBcCdcStatus()` uses a lookup table. Replace it with a real data feed (for example, a CSV export from the BC Species & Ecosystems Explorer) for production use.

## Possible extensions

- JWT authentication tied to the `User` model, and an expert review dashboard
- Marker clustering (`react-leaflet-cluster`) for thousands of pins
- Photo storage in S3 or Azure Blob, with EXIF GPS extraction to pre-fill coordinates
- Automated tests with Jest + Supertest (the Express `app` is already exported)
