/**
 * Sidebar — search + filters + result list.
 *
 * Desktop: fixed 320px column beside the map.
 * Mobile:  slide-in drawer toggled from the header (☰).
 *
 * Fully controlled: all filter state lives in App and is passed down.
 */
import { STATUS_STYLES } from '../constants.js';

export default function Sidebar({
  open,
  onClose,
  filters,
  onFiltersChange,
  onReset,
  genera,
  results,
  total,
  loading,
  selectedId,
  onSelect,
}) {
  const update = (patch) => onFiltersChange({ ...filters, ...patch });

  const toggleStatus = (status) => {
    const has = filters.statuses.includes(status);
    update({ statuses: has ? filters.statuses.filter((s) => s !== status) : [...filters.statuses, status] });
  };

  return (
    <>
      {/* Mobile backdrop */}
      {open && <div className="fixed inset-0 z-[450] bg-black/30 md:hidden" onClick={onClose} />}

      <aside
        className={`fixed inset-y-0 left-0 z-[500] flex w-80 max-w-[85vw] flex-col bg-white shadow-lg transition-transform
          md:static md:z-auto md:translate-x-0 md:shadow-none md:border-r
          ${open ? 'translate-x-0' : '-translate-x-full'}`}
        aria-label="Search and filter observations"
      >
        {/* ---------- Filters ---------- */}
        <div className="space-y-4 border-b p-4">
          <div>
            <label htmlFor="search" className="mb-1 block text-xs font-semibold uppercase text-gray-500">
              Search
            </label>
            <input
              id="search"
              type="search"
              placeholder="Common or scientific name…"
              value={filters.query}
              onChange={(e) => update({ query: e.target.value })}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-flora-500 focus:outline-none focus:ring-1 focus:ring-flora-500"
            />
          </div>

          <div>
            <label htmlFor="genus" className="mb-1 block text-xs font-semibold uppercase text-gray-500">
              Genus
            </label>
            <select
              id="genus"
              value={filters.genus}
              onChange={(e) => update({ genus: e.target.value })}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-flora-500 focus:outline-none"
            >
              <option value="">All genera</option>
              {genera.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="mb-1 text-xs font-semibold uppercase text-gray-500">Conservation status</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(STATUS_STYLES).map(([key, s]) => {
                const active = filters.statuses.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleStatus(key)}
                    aria-pressed={active}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition
                      ${active ? 'border-flora-600 bg-flora-50 font-medium' : 'border-gray-300 hover:bg-gray-50'}`}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                    {s.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>
              {loading ? 'Loading…' : `Showing ${results.length} of ${total} sightings`}
            </span>
            <button onClick={onReset} className="text-flora-600 hover:underline">
              Reset filters
            </button>
          </div>
        </div>

        {/* ---------- Results ---------- */}
        <ul className="flex-1 divide-y overflow-y-auto">
          {!loading && results.length === 0 && (
            <li className="p-6 text-center text-sm text-gray-500">No sightings match these filters.</li>
          )}
          {results.map((o) => {
            const s = STATUS_STYLES[o.conservationStatus] || STATUS_STYLES.Unknown;
            return (
              <li key={o._id}>
                <button
                  onClick={() => onSelect(o._id)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-flora-50
                    ${o._id === selectedId ? 'bg-flora-100' : ''}`}
                >
                  <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full" style={{ background: s.color }} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium italic">{o.speciesName}</span>
                    <span className="block truncate text-xs text-gray-500">
                      {o.commonName || '—'} · {o.habitat}
                    </span>
                  </span>
                  {o.status === 'pending' && (
                    <span className="ml-auto shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-600">
                      pending
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </aside>
    </>
  );
}
