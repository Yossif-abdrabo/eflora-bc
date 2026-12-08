/**
 * UploadForm — submit a new geotagged sighting.
 *
 * Mobile-first: renders as a full-screen sheet on phones and a centred
 * modal on larger screens. Features:
 *   - Species name with autocomplete from GET /api/species (datalist)
 *   - Lat/Lng inputs + "Use my location" (browser Geolocation API)
 *   - Habitat select
 *   - Drag-and-drop / tap-to-pick image zone with preview
 *   - Client-side validation mirroring the server rules
 */
import { useEffect, useRef, useState } from 'react';
import { createObservation, getSpecies } from '../api/client.js';
import { HABITATS } from '../constants.js';

const MAX_FILE_MB = 8;

const initialForm = {
  speciesName: '',
  latitude: '',
  longitude: '',
  accuracy: '',
  habitat: '',
  observedAt: new Date().toISOString().slice(0, 10),
  notes: '',
  observerName: '',
};

export default function UploadForm({ onClose, onCreated }) {
  const [form, setForm] = useState(initialForm);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [geoState, setGeoState] = useState('idle'); // idle | locating | done | error
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [speciesOptions, setSpeciesOptions] = useState([]);
  const fileInputRef = useRef(null);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  // ---------- Species autocomplete (debounced) ----------
  useEffect(() => {
    if (form.speciesName.trim().length < 2) return;
    const t = setTimeout(() => {
      getSpecies({ q: form.speciesName, limit: 10 })
        .then(setSpeciesOptions)
        .catch(() => setSpeciesOptions([])); // autocomplete is optional
    }, 300);
    return () => clearTimeout(t);
  }, [form.speciesName]);

  // Release the object URL used for the preview when it changes/unmounts
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // ---------- Geolocation ----------
  const detectLocation = () => {
    if (!('geolocation' in navigator)) {
      setGeoState('error');
      return;
    }
    setGeoState('locating');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((f) => ({
          ...f,
          latitude: coords.latitude.toFixed(6),
          longitude: coords.longitude.toFixed(6),
          accuracy: Math.round(coords.accuracy),
        }));
        setGeoState('done');
      },
      () => setGeoState('error'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // ---------- Image handling ----------
  const acceptFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors((e) => ({ ...e, photo: 'Please choose an image file.' }));
      return;
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setErrors((e) => ({ ...e, photo: `Image must be under ${MAX_FILE_MB} MB.` }));
      return;
    }
    setErrors(({ photo: _omit, ...rest }) => rest);
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    acceptFile(e.dataTransfer.files?.[0]);
  };

  // ---------- Validation ----------
  const validate = () => {
    const errs = {};
    const lat = parseFloat(form.latitude);
    const lng = parseFloat(form.longitude);
    if (!form.speciesName.trim()) errs.speciesName = 'Species name is required.';
    if (Number.isNaN(lat) || lat < 48 || lat > 60.1) errs.latitude = 'Latitude must be within BC (48 – 60).';
    if (Number.isNaN(lng) || lng < -139.2 || lng > -114) errs.longitude = 'Longitude must be within BC (-139 – -114).';
    if (!form.habitat) errs.habitat = 'Please choose a habitat.';
    return errs;
  };

  // ---------- Submit ----------
  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const data = new FormData();
    Object.entries(form).forEach(([k, v]) => v !== '' && data.append(k, v));
    if (photo) data.append('photo', photo);

    setSubmitting(true);
    try {
      const created = await createObservation(data);
      onCreated(created);
    } catch (err) {
      setServerError(err.message);
      if (err.details) setErrors(err.details);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = (field) =>
    `w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-1 ${
      errors[field]
        ? 'border-red-400 focus:ring-red-400'
        : 'border-gray-300 focus:border-flora-500 focus:ring-flora-500'
    }`;

  const FieldError = ({ field }) =>
    errors[field] ? <p className="mt-1 text-xs text-red-600">{errors[field]}</p> : null;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        noValidate
        className="flex h-[100dvh] w-full flex-col bg-white sm:h-auto sm:max-h-[90vh] sm:max-w-lg sm:rounded-xl sm:shadow-xl"
        aria-labelledby="upload-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 id="upload-title" className="text-lg font-semibold">Report a sighting</h2>
          <button type="button" onClick={onClose} className="text-2xl leading-none text-gray-400 hover:text-gray-600" aria-label="Close">
            ×
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Species */}
          <div>
            <label htmlFor="speciesName" className="mb-1 block text-sm font-medium">Species name *</label>
            <input
              id="speciesName"
              list="species-suggestions"
              autoComplete="off"
              placeholder="e.g. Erythronium oregonum or White Fawn Lily"
              value={form.speciesName}
              onChange={set('speciesName')}
              className={inputCls('speciesName')}
            />
            <datalist id="species-suggestions">
              {speciesOptions.map((s) => (
                <option key={s._id} value={s.scientificName}>
                  {s.commonName}
                </option>
              ))}
            </datalist>
            <FieldError field="speciesName" />
          </div>

          {/* Location */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-sm font-medium">Location *</span>
              <button
                type="button"
                onClick={detectLocation}
                disabled={geoState === 'locating'}
                className="flex items-center gap-1 rounded-md border border-flora-500 px-2.5 py-1 text-xs font-medium text-flora-700 hover:bg-flora-50 disabled:opacity-60"
              >
                📍 {geoState === 'locating' ? 'Locating…' : 'Use my location'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <input
                  aria-label="Latitude"
                  inputMode="decimal"
                  placeholder="Latitude"
                  value={form.latitude}
                  onChange={set('latitude')}
                  className={inputCls('latitude')}
                />
                <FieldError field="latitude" />
              </div>
              <div>
                <input
                  aria-label="Longitude"
                  inputMode="decimal"
                  placeholder="Longitude"
                  value={form.longitude}
                  onChange={set('longitude')}
                  className={inputCls('longitude')}
                />
                <FieldError field="longitude" />
              </div>
            </div>
            {geoState === 'done' && form.accuracy && (
              <p className="mt-1 text-xs text-flora-700">Location detected (±{form.accuracy} m)</p>
            )}
            {geoState === 'error' && (
              <p className="mt-1 text-xs text-amber-700">
                Couldn't get your location — check browser permissions or enter coordinates manually.
              </p>
            )}
          </div>

          {/* Habitat + date */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="habitat" className="mb-1 block text-sm font-medium">Habitat *</label>
              <select id="habitat" value={form.habitat} onChange={set('habitat')} className={inputCls('habitat')}>
                <option value="">Select habitat…</option>
                {HABITATS.map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </select>
              <FieldError field="habitat" />
            </div>
            <div>
              <label htmlFor="observedAt" className="mb-1 block text-sm font-medium">Date observed</label>
              <input
                id="observedAt"
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                value={form.observedAt}
                onChange={set('observedAt')}
                className={inputCls('observedAt')}
              />
            </div>
          </div>

          {/* Image drop zone */}
          <div>
            <span className="mb-1 block text-sm font-medium">Photo</span>
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-4 text-center transition
                ${dragOver ? 'border-flora-500 bg-flora-50' : 'border-gray-300 hover:border-flora-500'}`}
            >
              {preview ? (
                <div className="w-full">
                  <img src={preview} alt="Selected observation" className="mx-auto max-h-48 rounded object-contain" />
                  <p className="mt-2 truncate text-xs text-gray-500">{photo?.name} — tap to change</p>
                </div>
              ) : (
                <>
                  <span className="text-3xl">📷</span>
                  <p className="mt-1 text-sm text-gray-600">Drag a photo here, or tap to choose / take one</p>
                  <p className="text-xs text-gray-400">JPEG, PNG, WEBP or HEIC · max {MAX_FILE_MB} MB</p>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment" /* opens the rear camera on phones */
                className="hidden"
                onChange={(e) => acceptFile(e.target.files?.[0])}
              />
            </div>
            <FieldError field="photo" />
          </div>

          {/* Optional */}
          <div>
            <label htmlFor="notes" className="mb-1 block text-sm font-medium">Notes</label>
            <textarea
              id="notes"
              rows={3}
              maxLength={1000}
              placeholder="Flowering? Population size? Anything notable…"
              value={form.notes}
              onChange={set('notes')}
              className={inputCls('notes')}
            />
          </div>
          <div>
            <label htmlFor="observerName" className="mb-1 block text-sm font-medium">Your name (optional)</label>
            <input id="observerName" value={form.observerName} onChange={set('observerName')} className={inputCls('observerName')} />
          </div>

          {serverError && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{serverError}</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 border-t px-5 py-4">
          <button type="button" onClick={onClose} className="flex-1 rounded-md border border-gray-300 py-2 text-sm hover:bg-gray-50">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 rounded-md bg-flora-600 py-2 text-sm font-medium text-white hover:bg-flora-700 disabled:opacity-60"
          >
            {submitting ? 'Submitting…' : 'Submit sighting'}
          </button>
        </div>
      </form>
    </div>
  );
}
