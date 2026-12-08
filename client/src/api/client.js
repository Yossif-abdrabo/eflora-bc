/**
 * Thin API client for the Express backend.
 * All URLs are relative — Vite's dev proxy forwards them to http://localhost:5000.
 * Set VITE_API_URL to point at a deployed API in production.
 */
const BASE = import.meta.env.VITE_API_URL || '';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body?.error?.message || `Request failed (${res.status})`);
    err.details = body?.error?.details;
    throw err;
  }
  return body;
}

/** Build a query string, skipping empty values. */
function qs(params) {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)) {
      p.set(k, Array.isArray(v) ? v.join(',') : v);
    }
  });
  const s = p.toString();
  return s ? `?${s}` : '';
}

export const getObservations = (filters = {}) =>
  request(`/api/observations${qs(filters)}`).then((r) => r.data);

export const getSpecies = (filters = {}) =>
  request(`/api/species${qs(filters)}`).then((r) => r.data);

/** @param {FormData} formData — multipart so the photo can be included */
export const createObservation = (formData) =>
  request('/api/observations', { method: 'POST', body: formData }).then((r) => r.data);
