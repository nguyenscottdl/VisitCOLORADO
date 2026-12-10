/* Elevation along a route, from the same open terrain tiles the 3D view uses
   (Mapzen Terrain Tiles on AWS, Terrarium encoding: USGS 3DEP, SRTM,
   GMTED2010). Only the tiles the route crosses are fetched, at the finest
   zoom that keeps them to a couple of dozen, so a 236-mile loop works too.

   Figures are our own calculation on a ~30 m grid, smoothed: good for
   planning, not a survey. */

import { routeLines, pointAt } from './routes.js';

const TILE = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const MAX_TILES = 24;
const HYST = 3; // metres of climb or drop before it counts (grid noise)

const tiles = new Map(); // "z/x/y" -> Promise<Float32Array | null>

const tx = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const ty = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z;
};

function decode(img) {
  const c = 'OffscreenCanvas' in window ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, 256, 256).data;
  const out = new Float32Array(256 * 256);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
  return out;
}

function tile(z, x, y) {
  const k = `${z}/${x}/${y}`;
  if (!tiles.has(k)) {
    const url = TILE.replace('{z}', z).replace('{x}', x).replace('{y}', y);
    tiles.set(
      k,
      fetch(url, { mode: 'cors' })
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then((b) => createImageBitmap(b))
        .then(decode)
        .catch(() => {
          tiles.delete(k); // try again next time
          return null;
        }),
    );
  }
  return tiles.get(k);
}

/** Bilinear height in metres at lat/lon from loaded tiles at zoom z, or null. */
function heightAt(grid, z, lat, lon) {
  const fx = tx(lon, z);
  const fy = ty(lat, z);
  const px = (fx - Math.floor(fx)) * 256 - 0.5;
  const py = (fy - Math.floor(fy)) * 256 - 0.5;
  const g = grid.get(`${Math.floor(fx)}/${Math.floor(fy)}`);
  if (!g) return null;
  const x0 = Math.max(0, Math.min(255, Math.floor(px)));
  const y0 = Math.max(0, Math.min(255, Math.floor(py)));
  const x1 = Math.min(255, x0 + 1);
  const y1 = Math.min(255, y0 + 1);
  const ax = Math.max(0, Math.min(1, px - x0));
  const ay = Math.max(0, Math.min(1, py - y0));
  const top = g[y0 * 256 + x0] * (1 - ax) + g[y0 * 256 + x1] * ax;
  const bot = g[y1 * 256 + x0] * (1 - ax) + g[y1 * 256 + x1] * ax;
  return top * (1 - ay) + bot * ay;
}

/** Tobler's hiking function: km/h on slope s (rise over run). */
const tobler = (s) => 6 * Math.exp(-3.5 * Math.abs(s + 0.05));

/** Moving time walking the samples in order (m must increase). */
function hours(samples) {
  let h = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    const run = b.m - a.m;
    if (run <= 0) continue;
    const s = (b.e - a.e) / run;
    h += run / 1000 / tobler(s);
  }
  return h;
}

function climb(samples) {
  let gain = 0;
  let loss = 0;
  let ref = samples[0].e;
  for (const q of samples) {
    if (q.e - ref > HYST) {
      gain += q.e - ref;
      ref = q.e;
    } else if (ref - q.e > HYST) {
      loss += ref - q.e;
      ref = q.e;
    }
  }
  return { gain, loss };
}

const profiles = new Map(); // route id -> Promise

/**
 * Elevation profile of every line of a route.
 * @returns {Promise<{lines: {index: number, name: string, length: number, loop: boolean,
 *   samples: {m: number, p: number, lat: number, lon: number, e: number}[],
 *   gain: number, loss: number, min: number, max: number, hoursOut: number, hoursBack: number}[]} | null>}
 *   metres and hours; null when no terrain could be read
 */
export function routeProfile(id) {
  if (!profiles.has(id)) {
    const job = build(id).catch(() => null);
    profiles.set(id, job);
    job.then((r) => r || profiles.delete(id)); // failures may be retried
  }
  return profiles.get(id);
}

async function build(id) {
  const r = await routeLines(id);
  if (!r.lines.length) return null;
  // ~25 m apart, 60..400 samples a line
  const plan = r.lines.map((ln) => {
    const n = Math.max(60, Math.min(400, Math.round(ln.length / 25)));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const p = i / n;
      pts.push({ p, ...pointAt(ln, p) });
    }
    return { ln, pts };
  });

  let z = 13;
  let need;
  for (;;) {
    need = new Set();
    for (const { pts } of plan) for (const q of pts) need.add(`${Math.floor(tx(q.lon, z))}/${Math.floor(ty(q.lat, z))}`);
    if (need.size <= MAX_TILES || z <= 8) break;
    z--;
  }
  const grid = new Map();
  const keys = [...need];
  // a few at a time: polite to the bucket, quick enough
  for (let i = 0; i < keys.length; i += 6) {
    const got = await Promise.all(
      keys.slice(i, i + 6).map((k) => {
        const [x, y] = k.split('/').map(Number);
        return tile(z, x, y);
      }),
    );
    got.forEach((g, j) => g && grid.set(keys[i + j], g));
  }
  if (!grid.size) return null;

  const lines = [];
  for (const { ln, pts } of plan) {
    const raw = pts.map((q) => heightAt(grid, z, q.lat, q.lon));
    if (raw.every((e) => e == null)) continue;
    // fill holes from neighbours, then a 5-point moving average
    let last = raw.find((e) => e != null);
    const filled = raw.map((e) => (e == null ? last : (last = e)));
    const samples = pts.map((q, i) => {
      let s = 0;
      let c = 0;
      for (let k = -2; k <= 2; k++) {
        const e = filled[i + k];
        if (e != null) {
          s += e;
          c++;
        }
      }
      return { m: q.m, p: q.p, lat: q.lat, lon: q.lon, e: s / c };
    });
    const { gain, loss } = climb(samples);
    const es = samples.map((q) => q.e);
    const a = ln.pts[0];
    const b = ln.pts[ln.pts.length - 1];
    lines.push({
      index: ln.index,
      name: ln.name,
      length: ln.length,
      loop: Math.hypot((a.lat - b.lat) * 111320, (a.lon - b.lon) * 111320 * Math.cos((a.lat * Math.PI) / 180)) < 250,
      samples,
      gain,
      loss,
      min: Math.min(...es),
      max: Math.max(...es),
      hoursOut: hours(samples),
      hoursBack: hours([...samples].reverse().map((q) => ({ ...q, m: ln.length - q.m }))),
    });
  }
  return lines.length ? { lines, zoom: z } : null;
}

/** Elevation (m) on a profiled line at share p, interpolated; null if unknown. */
export function eleOn(line, p) {
  const s = line?.samples;
  if (!s?.length) return null;
  const f = Math.max(0, Math.min(1, p)) * (s.length - 1);
  const i = Math.floor(f);
  const j = Math.min(s.length - 1, i + 1);
  return s[i].e + (s[j].e - s[i].e) * (f - i);
}

/** "3 h 10 min" style. */
export function fmtHours(h) {
  const mins = Math.round((h * 60) / 5) * 5;
  const hh = Math.floor(mins / 60);
  const mm = mins % 60;
  return hh ? (mm ? `${hh} h ${mm} min` : `${hh} h`) : `${mm} min`;
}
