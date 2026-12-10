/* Imperial ↔ metric, tied to the °F/°C toggle: °F shows mi/ft/mph/in,
   °C shows km/m/km·h/cm. The source data stays imperial.

   State lives on <html data-measure="imperial|metric">, so any module (including
   the lazily loaded 3D view) can read it; `rm:unit` announces a change.
   Text that mentions lengths is marked `data-units`: the attribute holds the
   imperial source text and the element shows it converted. (Different names
   on purpose: the root must never match the `[data-units]` text selector.) */

const KEY = 'rm-unit'; // shared with weather.js: 'f' | 'c'
const root = document.documentElement;

export const isMetric = () => root.dataset.measure === 'metric';

const int = (v) => Math.round(v).toLocaleString('en-US');

/** Elevation or short length given in feet. */
export const elev = (ft) => (isMetric() ? `${int(ft * 0.3048)} m` : `${int(ft)} ft`);

/** Wind speed given in mph. */
export const speed = (mph) => (isMetric() ? `${Math.round(mph * 1.609344)} km/h` : `${Math.round(mph)} mph`);

/** Snow depth given in inches. */
export const depth = (inch) => (isMetric() ? `${(inch * 2.54).toFixed(1)} cm` : `${inch.toFixed(1)} in`);

const km = (mi) => {
  const v = mi * 1.609344;
  return v < 20 ? (Math.round(v * 10) / 10).toLocaleString('en-US') : int(v);
};

/** Convert "12.6 mi", "3,000 miles", "14,115 ft", "14,000 feet" inside prose. */
export function convertText(s) {
  if (!isMetric() || !s) return s;
  return s.replace(/(\d[\d,]*(?:\.\d+)?)(\s?)(miles|mile|mi|feet|ft)\b/g, (m, num, sp, u) => {
    const v = Number(num.replace(/,/g, ''));
    if (!Number.isFinite(v)) return m;
    return u.startsWith('mi') ? `${km(v)}${sp || ' '}km` : `${int(v * 0.3048)}${sp || ' '}m`;
  });
}

/** Attribute-safe source text for a `data-units` element. */
export const unitsAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Re-render every `data-units` element and unit-aware counter under `scope`. */
export function applyUnits(scope = document) {
  scope.querySelectorAll('body [data-units]').forEach((el) => {
    if (!el.dataset.units) el.dataset.units = el.textContent; // static HTML: source is the markup text
    el.textContent = convertText(el.dataset.units);
  });
  // counters: <span data-count="3000" data-count-unit="mi"> + <small data-unit-label>
  scope.querySelectorAll('[data-count-unit]').forEach((el) => {
    const src = Number(el.dataset.countSrc || el.dataset.count);
    el.dataset.countSrc = String(src);
    const u = el.dataset.countUnit;
    const v = !isMetric() ? src : u === 'mi' ? src * 1.609344 : src * 0.3048;
    el.dataset.count = String(Math.round(v));
    if (el.dataset.counted === '1') el.textContent = Math.round(v).toLocaleString('en-US');
    const label = el.parentElement?.querySelector('[data-unit-label]');
    if (label) label.textContent = !isMetric() ? u : u === 'mi' ? 'km' : 'm';
  });
}

export function setUnitSystem(unit) {
  root.dataset.measure = unit === 'c' ? 'metric' : 'imperial';
  applyUnits();
}

/** Call before anything renders lengths. */
export function initUnits() {
  let u = 'f';
  try {
    u = localStorage.getItem(KEY) === 'c' ? 'c' : 'f';
  } catch {
    /* storage blocked */
  }
  setUnitSystem(u);
}
