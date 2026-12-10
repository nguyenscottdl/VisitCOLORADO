/* "My hikes", private first: saved routes and trip reports live only in this
   browser (localStorage "rm-hikes"). Nothing here is ever sent anywhere.
   Also the route's GPX export and its directions link, which need no account. */

import { routeLines } from './routes.js';

const KEY = 'rm-hikes';
const EMPTY = () => ({ v: 1, saved: {}, reports: {} });

export const CONDITIONS = [
  ['dry', 'Dry'],
  ['mud', 'Mud'],
  ['snow', 'Snow'],
  ['ice', 'Ice'],
  ['closed', 'Closed'],
];
export const GEAR = [
  ['spikes', 'Microspikes'],
  ['poles', 'Poles'],
  ['shell', 'Rain shell'],
  ['filter', 'Water filter'],
  ['headlamp', 'Headlamp'],
  ['bugs', 'Bug spray'],
];
export const condLabel = (k) => CONDITIONS.find(([v]) => v === k)?.[1] || k;
export const gearLabel = (k) => GEAR.find(([v]) => v === k)?.[1] || k;

let cache = null;
let usable = null;

/** False when the browser refuses storage (private mode, blocked cookies, quota). */
export function canStore() {
  if (usable === null) {
    try {
      const k = `${KEY}:probe`;
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      usable = true;
    } catch {
      usable = false;
    }
  }
  return usable;
}

function read() {
  if (cache) return cache;
  cache = EMPTY();
  try {
    const j = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (j && j.v === 1) cache = { ...EMPTY(), ...j };
  } catch {
    /* blocked or corrupt: start empty */
  }
  return cache;
}

/** Store `next`; on failure nothing changes, not even in memory, so the page never shows unsaved data. */
function write(next, detail) {
  let ok = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    cache = next;
  } catch {
    ok = false;
    usable = false;
  }
  document.dispatchEvent(new CustomEvent('rm:hikes', { detail: { ...detail, ok } }));
  return ok;
}

// another tab changed it
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  cache = null;
  document.dispatchEvent(new CustomEvent('rm:hikes', { detail: { remote: true, ok: true } }));
});

export const isSaved = (id) => Boolean(read().saved[id]);

export function setSaved(id, on) {
  const s = read();
  const saved = { ...s.saved };
  if (on) saved[id] = new Date().toISOString();
  else delete saved[id];
  return write({ ...s, saved }, { id, saved: on });
}

/** Newest visit first. */
export function reportsFor(id) {
  return [...(read().reports[id] || [])].sort((a, b) => (b.date + b.at).localeCompare(a.date + a.at));
}

export const lastReport = (id) => reportsFor(id)[0] || null;

export function addReport(id, r) {
  const s = read();
  const rec = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    date: String(r.date || '').slice(0, 10),
    cond: r.cond || '',
    gear: Array.isArray(r.gear) ? r.gear.slice(0, GEAR.length) : [],
    rating: Math.max(0, Math.min(5, Number(r.rating) || 0)),
    notes: String(r.notes || '').slice(0, 1000),
    at: new Date().toISOString(),
  };
  const list = [...(s.reports[id] || []), rec];
  return write({ ...s, reports: { ...s.reports, [id]: list } }, { id, report: rec.id }) ? rec : null;
}

/** Removes one report and returns it, so it can be put back (Undo). */
export function removeReport(id, rid) {
  const s = read();
  const list = s.reports[id] || [];
  const gone = list.find((r) => r.id === rid);
  if (!gone) return null;
  const rest = list.filter((r) => r.id !== rid);
  const reports = { ...s.reports };
  if (rest.length) reports[id] = rest;
  else delete reports[id];
  write({ ...s, reports }, { id, removed: rid });
  return gone;
}

export function restoreReport(id, rec) {
  const s = read();
  const list = (s.reports[id] || []).filter((r) => r.id !== rec.id);
  return write({ ...s, reports: { ...s.reports, [id]: [...list, rec] } }, { id, report: rec.id });
}

/* ---------- trailhead, directions, GPX ---------- */

/** Where to drive to: the first trailhead waypoint, else the start of the first line. */
export async function trailhead(t) {
  const w = (t.waypoints || []).find((p) => p.kind === 'trailhead' || p.kind === 'visitor');
  if (w) return { lat: w.lat, lon: w.lon, name: w.name };
  const r = await routeLines(t.id);
  const p = r.lines[0]?.pts[0];
  return p ? { lat: p.lat, lon: p.lon, name: r.from || t.title } : null;
}

/** Google Maps directions to a point: only its coordinates go in the URL. */
export const directionsUrl = (p) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;

const xml = (s) =>
  String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);

/**
 * GPX 1.1 of a route's OSM lines and waypoints.
 * @param {object} t tours.json entry
 * @param {(lineIndex: number, p: number) => number | null} [eleAt] metres, when a profile is loaded
 */
export async function gpxText(t, eleAt) {
  const r = await routeLines(t.id);
  const f6 = (v) => v.toFixed(6);
  const out = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Rocky Mountains route guide" xmlns="http://www.topografix.com/GPX/1/1">',
    '  <metadata>',
    `    <name>${xml(t.title)}</name>`,
    `    <desc>${xml(`${t.region} · ${t.type}. Approximate line for planning; confirm conditions and closures with the land manager.`)}</desc>`,
    '    <copyright author="OpenStreetMap contributors">',
    '      <license>https://opendatacommons.org/licenses/odbl/1-0/</license>',
    '    </copyright>',
    '    <link href="https://www.openstreetmap.org/copyright"><text>Map data © OpenStreetMap contributors</text></link>',
    `    <time>${new Date().toISOString()}</time>`,
    '  </metadata>',
  ];
  for (const w of t.waypoints || []) {
    out.push(`  <wpt lat="${f6(w.lat)}" lon="${f6(w.lon)}">`);
    if (w.ft) out.push(`    <ele>${(w.ft * 0.3048).toFixed(0)}</ele>`);
    out.push(`    <name>${xml(w.name)}</name>`);
    if (w.note) out.push(`    <desc>${xml(w.note)}</desc>`);
    out.push(`    <type>${xml(w.kind)}</type>`, '  </wpt>');
  }
  for (const ln of r.lines) {
    out.push('  <trk>', `    <name>${xml(ln.name || t.title)}</name>`, '    <trkseg>');
    // every 3rd densified point (about 200 m) keeps files small and smooth
    ln.pts.forEach((q, i) => {
      if (i % 3 && i !== ln.pts.length - 1) return;
      const e = eleAt?.(ln.index, q.p);
      out.push(
        e == null
          ? `      <trkpt lat="${f6(q.lat)}" lon="${f6(q.lon)}"/>`
          : `      <trkpt lat="${f6(q.lat)}" lon="${f6(q.lon)}"><ele>${e.toFixed(0)}</ele></trkpt>`,
      );
    });
    out.push('    </trkseg>', '  </trk>');
  }
  out.push('</gpx>', '');
  return out.join('\n');
}

export async function downloadGpx(t, eleAt) {
  const blob = new Blob([await gpxText(t, eleAt)], { type: 'application/gpx+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${t.id}.gpx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
