// VisitCOLORADO hub: the elevation grid behind the map

import { kmPerLon, KM_LAT } from './geo.js';
import { fbm2 } from '../ascii/noise.js';

export const STEP = 0.012;
export const GRID = { cols: 625, rows: 367 };

/* Mean cell size in km at a latitude (the square root of the cell's area). */
export const cellKm = (lat) => STEP * Math.sqrt(kmPerLon(lat) * KM_LAT);

/* --- Fallback relief ------------------------------------------------------ */

// Ground level west to east before the ranges are added
const BASE = [[-109.3, 1500], [-108, 1700], [-107, 2300], [-106, 2500], [-105.2, 2000], [-105, 1800], [-101.8, 1100]];

const RANGES = [
  { peak: 4200, pts: [[37.5, -105.4], [38.84, -105.04], [39.59, -105.64], [40.25, -105.62], [41, -105.8]] }, // Front Range
  { peak: 4300, pts: [[38.5, -106.3], [39.12, -106.45], [39.5, -106.4]] }, // Sawatch
  { peak: 4100, pts: [[38.9, -107.1], [39.1, -106.95]] }, // Elk
  { peak: 3600, pts: [[40.2, -106.8], [41, -106.6]] }, // Park
  { peak: 4200, pts: [[37.6, -108.0], [38.0, -107.4], [37.7, -107.0]] }, // San Juan
  { peak: 4200, pts: [[37.2, -105.4], [38.3, -105.8]] }, // Sangre de Cristo
];
const SIGMA_KM = 11;
const NOISE_M = 200;

function base(lon) {
  if (lon <= BASE[0][0]) return BASE[0][1];
  for (let k = 1; k < BASE.length; k++) {
    const [l1, h1] = BASE[k];
    if (lon <= l1) {
      const [l0, h0] = BASE[k - 1];
      return h0 + ((h1 - h0) * (lon - l0)) / (l1 - l0);
    }
  }
  return BASE[BASE.length - 1][1];
}

/* Squared distance in km² from a point to a segment, in a local flat frame. */
function seg2(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  const ex = x - (ax + t * dx), ey = y - (ay + t * dy);
  return ex * ex + ey * ey;
}

export function fallbackElevation(region, cols, rows) {
  const out = new Float32Array(cols * rows);
  const two = 2 * SIGMA_KM * SIGMA_KM;
  for (let r = 0; r < rows; r++) {
    const lat = region.lat1 - r * STEP;
    const kx = kmPerLon(lat);
    // Ranges in this row's km frame (x east, y north).
    const segs = RANGES.map((g) => g.pts.map(([la, lo]) => [lo * kx, la * KM_LAT]));
    for (let c = 0; c < cols; c++) {
      const lon = region.lon0 + c * STEP;
      const x = lon * kx, y = lat * KM_LAT;
      const b = base(lon);
      let lift = 0;
      for (let g = 0; g < RANGES.length; g++) {
        const p = segs[g];
        let d2 = Infinity;
        for (let k = 1; k < p.length; k++) d2 = Math.min(d2, seg2(x, y, p[k - 1][0], p[k - 1][1], p[k][0], p[k][1]));
        if (d2 > 16 * two) continue;
        const peak = RANGES[g].peak * (0.97 + 0.03 * fbm2(c / 9, r / 9, 11 + g));
        lift = Math.max(lift, (peak - b) * Math.exp(-d2 / two));
      }
      out[r * cols + c] = b + lift + (fbm2(c / 14, r / 14, 5) - 0.5) * 2 * NOISE_M;
    }
  }
  return out;
}

/* --- Real elevation (Terrarium tiles) ------------------------------------ */

const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const MAX_INFLIGHT = 6;

const mercY = (lat) => {
  const p = (lat * Math.PI) / 180;
  return (1 - Math.log(Math.tan(p) + 1 / Math.cos(p)) / Math.PI) / 2;
};

async function fetchTile(z, x, y, signal, canvas) {
  const url = TERRARIUM.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  const res = await fetch(url, { mode: 'cors', signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  // No colour management: the RGB bytes are the data.
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, 256, 256);
  ctx.drawImage(bmp, 0, 0, 256, 256);
  bmp.close?.();
  const d = ctx.getImageData(0, 0, 256, 256).data;
  const h = new Float32Array(65536);
  for (let i = 0, j = 0; i < 65536; i++, j += 4) h[i] = d[j] * 256 + d[j + 1] + d[j + 2] / 256 - 32768;
  return h;
}

// Fetch the tiles covering the region and sample the grid bilinearly
export async function loadElevation(region, cols, rows, { zoom = 7, signal } = {}) {
  const n = 2 ** zoom;
  const tx = (lon) => ((lon + 180) / 360) * n;
  const x0 = Math.floor(tx(region.lon0)), x1 = Math.floor(tx(region.lon1));
  const y0 = Math.floor(mercY(region.lat1) * n), y1 = Math.floor(mercY(region.lat0) * n);
  const jobs = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) jobs.push({ x, y });

  const tiles = new Map();
  const make = () => (typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(256, 256)
    : Object.assign(document.createElement('canvas'), { width: 256, height: 256 }));
  try {
    let next = 0;
    const lane = async () => {
      const canvas = make();
      while (next < jobs.length) {
        const j = jobs[next++];
        tiles.set(`${j.x}/${j.y}`, await fetchTile(zoom, j.x, j.y, signal, canvas));
      }
    };
    await Promise.all(Array.from({ length: Math.min(MAX_INFLIGHT, jobs.length) }, lane));
  } catch {
    return null;
  }

  const px = (gx, gy) => {
    const t = tiles.get(`${Math.floor(gx / 256)}/${Math.floor(gy / 256)}`);
    return t ? t[(gy & 255) * 256 + (gx & 255)] : 0;
  };
  const out = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const fy = mercY(region.lat1 - r * STEP) * n * 256 - 0.5;
    const iy = Math.floor(fy), v = fy - iy;
    for (let c = 0; c < cols; c++) {
      const fx = tx(region.lon0 + c * STEP) * 256 - 0.5;
      const ix = Math.floor(fx), u = fx - ix;
      const a = px(ix, iy), b = px(ix + 1, iy), d = px(ix, iy + 1), e = px(ix + 1, iy + 1);
      out[r * cols + c] = a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v;
    }
  }
  return out;
}
