/**
 * MapView — full-height interactive map of observation pins (React-Leaflet).
 *
 * - Pins are CircleMarkers coloured by BC conservation status (avoids
 *   Leaflet's default-icon asset issues with bundlers, and is colour-coded).
 * - Clicking a pin opens a popup and reports the selection up to App.
 * - When `selectedId` changes (e.g. from the sidebar list) the map flies there.
 */
import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import { BC_BOUNDS, STATUS_STYLES } from '../constants.js';

/** Child component that can access the Leaflet map instance via useMap(). */
function FlyToSelected({ observations, selectedId, markerRefs }) {
  const map = useMap();
  useEffect(() => {
    const obs = observations.find((o) => o._id === selectedId);
    if (!obs) return;
    map.flyTo([obs.lat, obs.lng], Math.max(map.getZoom(), 10), { duration: 0.8 });
    // Open the popup once the fly animation ends
    const marker = markerRefs.current[selectedId];
    if (marker) map.once('moveend', () => marker.openPopup());
  }, [selectedId, observations, map, markerRefs]);
  return null;
}

function Legend() {
  return (
    <div className="absolute bottom-4 left-4 z-[400] rounded-md bg-white/95 p-3 text-xs shadow">
      <p className="mb-1 font-semibold">BC conservation status</p>
      {Object.entries(STATUS_STYLES).map(([key, s]) => (
        <div key={key} className="flex items-center gap-2">
          <span className="inline-block h-3 w-3 rounded-full" style={{ background: s.color }} />
          {s.label}
        </div>
      ))}
    </div>
  );
}

export default function MapView({ observations, selectedId, onSelect }) {
  const markerRefs = useRef({});

  return (
    <div className="relative h-full">
      <MapContainer bounds={BC_BOUNDS} minZoom={4} zoomSnap={0.25} scrollWheelZoom className="h-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {observations
          .filter((o) => Number.isFinite(o.lat) && Number.isFinite(o.lng))
          .map((o) => {
            const style = STATUS_STYLES[o.conservationStatus] || STATUS_STYLES.Unknown;
            const isSelected = o._id === selectedId;
            return (
              <CircleMarker
                key={o._id}
                center={[o.lat, o.lng]}
                radius={isSelected ? 11 : 7}
                ref={(ref) => (markerRefs.current[o._id] = ref)}
                pathOptions={{
                  color: '#fff',
                  weight: 2,
                  fillColor: style.color,
                  fillOpacity: o.status === 'pending' ? 0.55 : 0.9,
                  dashArray: o.status === 'pending' ? '3' : null,
                }}
                eventHandlers={{ click: () => onSelect(o._id) }}
              >
                <Popup>
                  <div className="min-w-[180px] space-y-1">
                    {o.imageUrl && (
                      <img src={o.imageUrl} alt={o.speciesName} className="mb-1 h-28 w-full rounded object-cover" />
                    )}
                    <p className="font-semibold italic">{o.speciesName}</p>
                    {o.commonName && <p className="text-gray-600">{o.commonName}</p>}
                    <span className={`inline-block rounded px-1.5 py-0.5 text-[11px] ${style.badge}`}>
                      {style.label}
                    </span>
                    <p className="text-xs text-gray-500">
                      {o.habitat} · {new Date(o.observedAt).toLocaleDateString()}
                    </p>
                    <p className="text-xs text-gray-500">
                      by {o.observerName || 'Anonymous'} · {o.status}
                    </p>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}

        <FlyToSelected observations={observations} selectedId={selectedId} markerRefs={markerRefs} />
      </MapContainer>
      <Legend />
    </div>
  );
}
