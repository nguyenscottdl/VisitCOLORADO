// VisitCOLORADO hub: the map, faded, under the rest of the page

import { REGION, KM_LAT, kmPerLon } from './geo.js';

const TOP = { lat: 39.75, lon: -106.2 };
const BASE_PX_PER_KM = 5.8;
const BAND_PX = 120; // about this tall per crop
const SLICE_MS = 10;

const idle = window.requestIdleCallback
  ? (f) => window.requestIdleCallback(f, { timeout: 100 })
  : (f) => setTimeout(f, 16);

// The strip's scale for a page W px wide whose doors and footer are totalH px tall
export function stripScale(W, totalH) {
  const down = (TOP.lat - REGION.lat0 - 0.1) * KM_LAT;
  const side = 2 * Math.min(TOP.lon - REGION.lon0, REGION.lon1 - TOP.lon) * kmPerLon(TOP.lat);
  const pxPerKm = Math.max(BASE_PX_PER_KM, totalH / down, W / side);
  return { pxPerKm, bottomLat: TOP.lat - totalH / pxPerKm / KM_LAT };
}

export function initUnder(doorsCanvas, bandCanvas, map) {
  const doors = doorsCanvas.parentElement;
  const band = bandCanvas?.parentElement || null;
  // Each canvas with its theme ('' = the page's) and its offset from the doors' top.
  const parts = [{ cv: doorsCanvas, theme: '', top: 0, w: 0, h: 0 }];
  if (bandCanvas) parts.push({ cv: bandCanvas, theme: 'night', top: 0, w: 0, h: 0 });

  let scale = BASE_PX_PER_KM;
  let measured = false;
  let job = null; // the repaint in progress (a generator)
  let pumping = false;
  const waiters = [];

  /* Sizes and offsets: on resize only. */
  function measure() {
    const d = doors.getBoundingClientRect();
    const bottom = band ? band.getBoundingClientRect().bottom : d.bottom;
    for (const p of parts) {
      const r = p.cv.getBoundingClientRect();
      p.top = r.top - d.top;
      p.w = Math.round(r.width);
      p.h = Math.round(r.height);
    }
    scale = stripScale(d.width, bottom - d.top).pxPerKm;
    measured = true;
    repaint();
  }

  function* paint() {
    const dpr = map.dpr;
    for (const p of parts) {
      if (!p.w || !p.h) continue;
      const W = Math.round(p.w * dpr), H = Math.round(p.h * dpr);
      if (p.cv.width !== W || p.cv.height !== H) {
        p.cv.width = W;
        p.cv.height = H;
      }
      p.cv.getContext('2d').clearRect(0, 0, W, H);
      yield;
    }
    // Bands a whole number of character rows tall, so rows line up across them.
    const bandH = Math.max(1, Math.round(BAND_PX / map.ch)) * map.ch;
    const theme = map.look?.theme;
    for (const p of parts) {
      if (!p.w || !p.h) continue;
      const g = p.cv.getContext('2d');
      for (let y = 0; y < p.h; y += bandH) {
        const h = Math.min(bandH, p.h - y);
        const lat = TOP.lat - (p.top + y + h / 2) / scale / KM_LAT;
        const src = map.crop(lat, TOP.lon, p.w, h, p.w / scale, { theme: p.theme || theme, glyphsOnly: true });
        g.drawImage(src, 0, Math.round(y * dpr));
        yield;
      }
    }
  }

  function repaint() {
    if (!measured) return; // the first measure paints
    job = paint();
    if (!pumping) {
      pumping = true;
      idle(pump);
    }
  }

  function pump() {
    const t = performance.now();
    while (job) {
      const it = job;
      if (it.next().done) {
        if (job === it) job = null;
        break;
      }
      if (performance.now() - t > SLICE_MS) break;
    }
    if (job) idle(pump);
    else {
      pumping = false;
      for (const done of waiters.splice(0)) done();
    }
  }

  /** Resolves once measured and painted (no repaint pending). */
  function ready() {
    return !measured || job || pumping ? new Promise((r) => waiters.push(r)) : Promise.resolve();
  }

  const ro = new ResizeObserver(measure);
  ro.observe(doors);
  if (band) ro.observe(band);

  return { repaint, ready };
}
