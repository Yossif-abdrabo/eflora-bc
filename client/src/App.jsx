/**
 * App — top-level layout and state owner.
 *
 *  ┌──────────────── Header ────────────────┐
 *  │ Sidebar (filters + results) │   Map    │
 *  └─────────────────────────────┴──────────┘
 *  + UploadForm rendered as a modal / full-screen sheet on mobile.
 *
 * Data flow: filters live here → observations are fetched from the API
 * (falling back to mock data if the API is down) → filtered list goes to
 * both the Sidebar (list) and MapView (pins).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import MapView from './components/MapView.jsx';
import Sidebar from './components/Sidebar.jsx';
import UploadForm from './components/UploadForm.jsx';
import { getObservations } from './api/client.js';
import { MOCK_OBSERVATIONS } from './data/mockObservations.js';

const EMPTY_FILTERS = { query: '', genus: '', statuses: [] };

export default function App() {
  const [observations, setObservations] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selectedId, setSelectedId] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false); // mobile drawer
  const [loading, setLoading] = useState(true);
  const [usingMock, setUsingMock] = useState(false);

  // Load all pins once; filtering is done client-side for instant feedback.
  // (For very large datasets, pass filters + bbox to the API instead.)
  const loadObservations = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getObservations();
      setObservations(data);
      setUsingMock(false);
    } catch (err) {
      console.warn('API unavailable, using mock data:', err.message);
      setObservations(MOCK_OBSERVATIONS);
      setUsingMock(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadObservations();
  }, [loadObservations]);

  // Derived: observations that match the current sidebar filters
  const filtered = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return observations.filter((o) => {
      if (filters.genus && o.genus !== filters.genus) return false;
      if (filters.statuses.length && !filters.statuses.includes(o.conservationStatus)) return false;
      if (q) {
        const haystack = `${o.speciesName} ${o.commonName ?? ''} ${o.genus ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [observations, filters]);

  // Unique genera for the genus dropdown
  const genera = useMemo(
    () => [...new Set(observations.map((o) => o.genus).filter(Boolean))].sort(),
    [observations]
  );

  const handleCreated = (newObs) => {
    setObservations((prev) => [newObs, ...prev]);
    setSelectedId(newObs._id);
    setShowUpload(false);
  };

  return (
    <div className="flex h-full flex-col">
      {/* ---------- Header ---------- */}
      <header className="flex items-center justify-between bg-flora-700 px-4 py-3 text-white shadow">
        <div className="flex items-center gap-3">
          <button
            className="rounded p-1 hover:bg-flora-600 md:hidden"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle filters"
          >
            ☰
          </button>
          <h1 className="text-lg font-semibold tracking-tight">
            🌿 E-Flora BC <span className="hidden font-normal text-flora-100 sm:inline">· Citizen Atlas</span>
          </h1>
        </div>
        <button
          onClick={() => setShowUpload(true)}
          className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-flora-700 shadow hover:bg-flora-50"
        >
          + Report a sighting
        </button>
      </header>

      {usingMock && (
        <div className="bg-amber-100 px-4 py-1.5 text-center text-xs text-amber-900">
          Backend not reachable — showing demo data. Start the API on port 5000 to see live observations.
        </div>
      )}

      {/* ---------- Body ---------- */}
      <div className="relative flex flex-1 overflow-hidden">
        <Sidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          filters={filters}
          onFiltersChange={setFilters}
          onReset={() => setFilters(EMPTY_FILTERS)}
          genera={genera}
          results={filtered}
          total={observations.length}
          loading={loading}
          selectedId={selectedId}
          onSelect={(id) => {
            setSelectedId(id);
            setSidebarOpen(false);
          }}
        />
        <main className="flex-1">
          <MapView observations={filtered} selectedId={selectedId} onSelect={setSelectedId} />
        </main>
      </div>

      {showUpload && <UploadForm onClose={() => setShowUpload(false)} onCreated={handleCreated} />}
    </div>
  );
}
