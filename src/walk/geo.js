/* Walk mode: the ground under the walker.

   A flat local frame (metres east = +x, north = -z, up = +y) centred on the
   walk's start, and a height sampler over the same open elevation tiles the
   route view uses (Mapzen Terrain Tiles on AWS, Terrarium PNG encoding), so
   no new data source is involved and the browser cache is shared.

   Heights come from the finest zoom loaded for a point (13 ≈ 15 m a pixel,
   then 11, 9, 7). `ground()` is the surface actually drawn near the walker:
   a 16 m lattice of z13 samples, split into triangles exactly like the near
   terrain mesh (terrain.js), so feet, trees and signs sit on the drawn
   surface rather than on a slightly different interpolation of it. */

const DEG = Math.PI / 180;
const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
export const ZOOMS = [13, 11, 9, 7];
export const LATTICE = 16; // metres between the near terrain's vertices
const MAX_INFLIGHT = 6;
// Earth curvature with standard refraction: a point d metres away sits d²·K lower
export const CURVE = (1 - 0.13) / (2 * 6371008.8);

/** Local tangent frame at lat0/lon0 (equirectangular: fine over the tens of km a walk sees). */
export function makeFrame(lat0, lon0) {
  const p = lat0 * DEG;
  const mLat = 111132.954 - 559.822 * Math.cos(2 * p) + 1.175 * Math.cos(4 * p);
  const mLon = 111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p) + 0.118 * Math.cos(5 * p);
  return {
    lat0,
    lon0,
    x: (lon) => (lon - lon0) * mLon,
    z: (lat) => -(lat - lat0) * mLat,
    lat: (z) => lat0 - z / mLat,
    lon: (x) => lon0 + x / mLon,
  };
}

/**
 * @param {ReturnType<typeof makeFrame>} frame
 * @param {{onLoad?: (tile: {z: number}) => void}} [o]
 */
export function createHeights(frame, o = {}) {
  const tiles = new Map(); // key -> { z, x, y, state: 0 queued | 1 loading | 2 ready | 3 failed, h }
  const queue = [];
  let inflight = 0;
  let disposed = false;
  let lastKey = -1;
  let lastH = null;
  const ctrl = new AbortController();
  const stats = { ready: 0, failed: 0 };
  let cv = null;
  let ctx = null;

  const key = (z, x, y) => z * 1073741824 + y * 32768 + x;

  /** Global pixel coordinates of lat/lon at zoom z (Web Mercator, 256 px tiles). */
  function merc(lat, lon, z, out) {
    const n = 256 * 2 ** z;
    const s = Math.sin(lat * DEG);
    out[0] = ((lon + 180) / 360) * n;
    out[1] = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
    return out;
  }

  function pix(z, gx, gy) {
    const k = key(z, gx >> 8, gy >> 8);
    let h;
    if (k === lastKey) h = lastH;
    else {
      h = tiles.get(k)?.h || null;
      lastKey = k;
      lastH = h;
    }
    return h ? h[((gy & 255) << 8) | (gx & 255)] : NaN;
  }

  const mp = [0, 0];
  function sampleZ(lat, lon, z) {
    merc(lat, lon, z, mp);
    const gx = mp[0] - 0.5;
    const gy = mp[1] - 0.5;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const a = pix(z, x0, y0);
    const b = pix(z, x0 + 1, y0);
    const c = pix(z, x0, y0 + 1);
    const d = pix(z, x0 + 1, y0 + 1);
    if (a !== a || b !== b || c !== c || d !== d) return NaN;
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }

  /** Height (m) at local x/z from the finest loaded zoom ≤ maxZoom; NaN if nothing covers it yet. */
  function sample(x, z, maxZoom = 13) {
    const lat = frame.lat(z);
    const lon = frame.lon(x);
    for (const zz of ZOOMS) {
      if (zz > maxZoom) continue;
      const v = sampleZ(lat, lon, zz);
      if (v === v) return v;
    }
    return NaN;
  }

  function request(z, tx, ty, pri) {
    const k = key(z, tx, ty);
    let t = tiles.get(k);
    if (t) {
      if (t.state === 0) t.pri = Math.min(t.pri, pri);
      return t;
    }
    t = { z, x: tx, y: ty, state: 0, h: null, pri };
    tiles.set(k, t);
    queue.push(t);
    return t;
  }

  /** Tiles at zoom z covering a square of half-size r (m) around local x/z. */
  function cover(x, zz, r, z) {
    const n = 2 ** z;
    const a = merc(frame.lat(zz - r), frame.lon(x - r), z, [0, 0]);
    const b = merc(frame.lat(zz + r), frame.lon(x + r), z, [0, 0]);
    const out = [];
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) / 256));
    const x1 = Math.min(n - 1, Math.floor(Math.max(a[0], b[0]) / 256));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) / 256));
    const y1 = Math.min(n - 1, Math.floor(Math.max(a[1], b[1]) / 256));
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) out.push([tx, ty]);
    return out;
  }

  /** Ask for every tile at zoom z within r metres of x/z. Coarse zooms load first. */
  function need(x, zz, r, z) {
    let all = true;
    for (const [tx, ty] of cover(x, zz, r, z)) {
      const t = request(z, tx, ty, z * 10);
      if (t.state < 2) all = false;
    }
    pump();
    return all;
  }

  function pump() {
    if (disposed) return;
    queue.sort((a, b) => a.pri - b.pri);
    while (inflight < MAX_INFLIGHT && queue.length) load(queue.shift());
  }

  async function load(t) {
    inflight++;
    t.state = 1;
    try {
      const url = TERRARIUM.replace('{z}', t.z).replace('{x}', t.x).replace('{y}', t.y);
      const res = await fetch(url, { mode: 'cors', signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      // no colour management: the RGB bytes are the data
      const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      if (!cv) {
        cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
        ctx = cv.getContext('2d', { willReadFrequently: true });
      }
      ctx.clearRect(0, 0, 256, 256);
      ctx.drawImage(bmp, 0, 0, 256, 256);
      bmp.close?.();
      const d = ctx.getImageData(0, 0, 256, 256).data;
      const h = new Float32Array(65536);
      for (let i = 0, j = 0; i < 65536; i++, j += 4) h[i] = d[j] * 256 + d[j + 1] + d[j + 2] / 256 - 32768;
      t.h = h;
      t.state = 2;
      stats.ready++;
    } catch (err) {
      if (disposed) return;
      t.state = 3;
      stats.failed++;
      console.warn(`[walk] elevation tile ${t.z}/${t.x}/${t.y} failed:`, err?.message || err);
    } finally {
      inflight--;
      lastKey = -1;
      if (!disposed) {
        o.onLoad?.(t);
        pump();
      }
    }
  }

  return {
    sample,
    need,
    stats,
    get busy() {
      return inflight + queue.length;
    },
    dispose() {
      disposed = true;
      ctrl.abort();
      tiles.clear();
      queue.length = 0;
    },
  };
}

/**
 * The near surface as drawn: z13 heights on a 16 m lattice, triangulated
 * like terrain.js (each square split along its (i+1, j)–(i, j+1) diagonal).
 */
export function createGround(heights) {
  const cache = new Map();
  const S = LATTICE;
  const lk = (i, j) => (i + 60000) * 131072 + (j + 60000);
  let fallback = 0;
  // the drive only: the road benched into the slope (bench.js); none on walks
  let carve = null;

  /** Lattice height at (i, j), in metres. */
  function at(i, j) {
    const k = lk(i, j);
    let v = cache.get(k);
    if (v === undefined) {
      v = heights.sample(i * S, j * S, 13);
      if (v === v) {
        const c = carve ? carve.at(i * S, j * S, v) : v;
        if (c === c) {
          v = c;
          cache.set(k, v);
        } // else: the road's height there is still loading; ask again later
      } else v = fallback;
    }
    return v;
  }

  const out = { h: 0, nx: 0, ny: 1, nz: 0 };
  /** Height and face normal of the drawn surface at local x/z. */
  function ground(x, z, o = out) {
    const gx = x / S;
    const gz = z / S;
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const a = at(i, j);
    const b = at(i + 1, j);
    const c = at(i, j + 1);
    let dx;
    let dz;
    if (fx + fz <= 1) {
      dx = b - a;
      dz = c - a;
      o.h = a + dx * fx + dz * fz;
    } else {
      const d = at(i + 1, j + 1);
      dx = d - c;
      dz = d - b;
      o.h = d - dx * (1 - fx) - dz * (1 - fz);
    }
    // normal of the plane y = h(x, z): (-dh/dx, 1, -dh/dz), normalised
    const sx = -dx / S;
    const sz = -dz / S;
    const inv = 1 / Math.hypot(sx, 1, sz);
    o.nx = sx * inv;
    o.ny = inv;
    o.nz = sz * inv;
    return o;
  }

  return {
    at,
    ground,
    height: (x, z) => ground(x, z).h,
    /** Forget cached samples (a finer tile arrived). */
    invalidate() {
      cache.clear();
      carve?.reset();
    },
    set fallback(v) {
      fallback = v;
    },
    /** Reshape the ground with { at(x, z, h), reset() } (the drive's road bench). */
    set carve(c) {
      carve = c;
      cache.clear();
    },
  };
}
