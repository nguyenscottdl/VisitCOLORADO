/* Route geometry shared by the 3D view, the profile, the trail guide and the
   GPX export: OSM lines from Assets/Data/routes.json (ODbL, © OpenStreetMap
   contributors), stored as Google encoded polylines. No three.js here, so
   the 2D panels work where WebGL2 does not. */

const ROUTES_URL = 'Assets/Data/routes.json';
const DEG = Math.PI / 180;
export const ROUTE_STEP = 70; // max metres between densified points

let routesP = null;
/** { id: { from, to, lines: [{ name, enc }] } }, fetched once. */
export function loadRoutes() {
  routesP ??= fetch(ROUTES_URL)
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => j?.routes || {})
    .catch(() => ({}));
  return routesP;
}

/** Google encoded polyline (precision 1e5); '!' stands for '\' in the JSON. */
export function decodePolyline(s) {
  s = s.replace(/!/g, '\\');
  const pts = [];
  let i = 0;
  let lat = 0;
  let lon = 0;
  while (i < s.length) {
    for (let which = 0; which < 2; which++) {
      let shift = 0;
      let result = 0;
      let b;
      do {
        b = s.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20); // past the end b is NaN, which ends the loop
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += d;
      else lon += d;
    }
    pts.push([lat / 1e5, lon / 1e5]);
  }
  return pts;
}

/** Ground distance in metres between [lat, lon] pairs (fine at trail scale). */
export const metres = (a, b) => {
  const dy = (b[0] - a[0]) * 111320;
  const dx = (b[1] - a[1]) * 111320 * Math.cos(((a[0] + b[0]) / 2) * DEG);
  return Math.hypot(dx, dy);
};

/** Points no more than ROUTE_STEP apart, each with its distance from the start (m) and share of the line (p). */
export function densify(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (i) {
      const a = pts[i - 1];
      const b = pts[i];
      const n = Math.ceil(metres(a, b) / ROUTE_STEP);
      for (let k = 1; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    out.push(pts[i]);
  }
  let total = 0;
  const cum = [0];
  for (let i = 1; i < out.length; i++) cum.push((total += metres(out[i - 1], out[i])));
  return out.map((p, i) => ({ lat: p[0], lon: p[1], m: cum[i], p: total ? cum[i] / total : 0 }));
}

const linesCache = new Map();
/**
 * A route's lines, densified. `index` is the line's place in routes.json: the
 * 3D marker, the profile's line chips and the GPX tracks all use it.
 * @returns {Promise<{from?: string, to?: string, lines: {index: number, name: string, length: number, pts: {lat: number, lon: number, m: number, p: number}[]}[]}>}
 */
export async function routeLines(id) {
  if (linesCache.has(id)) return linesCache.get(id);
  const r = (await loadRoutes())[id];
  const lines = [];
  (r?.lines || []).forEach((ln, index) => {
    const pts = densify(decodePolyline(ln.enc || ''));
    if (pts.length >= 2) lines.push({ index, name: ln.name || '', length: pts[pts.length - 1].m, pts });
  });
  const out = { from: r?.from, to: r?.to, lines };
  linesCache.set(id, out);
  return out;
}

/** Nearest densified point to lat/lon over all lines: { line (index), p, m, dist (m) }. */
export function project(lines, lat, lon) {
  let best = null;
  const q = [lat, lon];
  for (const ln of lines) {
    for (const pt of ln.pts) {
      const d = metres(q, [pt.lat, pt.lon]);
      if (!best || d < best.dist) best = { line: ln.index, p: pt.p, m: pt.m, dist: d };
    }
  }
  return best;
}

/** Point at share p (0..1) of a line, interpolated. */
export function pointAt(line, p) {
  const pts = line.pts;
  const m = Math.max(0, Math.min(1, p)) * line.length;
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].m <= m) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const t = b.m > a.m ? (m - a.m) / (b.m - a.m) : 0;
  return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t, m };
}
