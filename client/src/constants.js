/**
 * Shared UI constants. Keep these in sync with the server's model enums
 * (server/models/Species.js and server/models/Observation.js).
 */

// Pin colours + labels for BC CDC conservation lists
export const STATUS_STYLES = {
  Red: { color: '#dc2626', label: 'Red-listed', badge: 'bg-red-100 text-red-800' },
  Blue: { color: '#2563eb', label: 'Blue-listed', badge: 'bg-blue-100 text-blue-800' },
  Yellow: { color: '#ca8a04', label: 'Yellow (secure)', badge: 'bg-yellow-100 text-yellow-800' },
  Exotic: { color: '#7c3aed', label: 'Exotic', badge: 'bg-purple-100 text-purple-800' },
  Unknown: { color: '#6b7280', label: 'Unknown', badge: 'bg-gray-100 text-gray-700' },
};

export const HABITATS = [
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

// Map initially framed on British Columbia
export const BC_CENTER = [53.7267, -127.6476];
export const BC_BOUNDS = [
  [48.2, -139.1],
  [60.0, -114.0],
];
