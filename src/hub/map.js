// VisitCOLORADO hub: the map of Colorado from above, in characters

import { makeView, HIGHWAYS, STATE, REGION, KM_LAT, kmPerLon } from './geo.js';
import { STEP, cellKm } from './relief.js';
import { classify, TREELINE } from './terrain.js';
import { C, B, PAL_LIST, paletteIndex } from '../ascii/palettes.js';
import { hash2 } from '../ascii/noise.js';

const RAMP = ' .,:;-=+*xX#%@';
/* Every character the hub draws, so all of them come from the atlas. */
export const CHARS = `${RAMP}~≈∧·|/\\v○o•❦'^_I0123456789`;
const CI = new Map([...CHARS].map((ch, i) => [ch, i]));
const FONT = '"JetBrains Mono", ui-monospace, Consolas, monospace';
const MAX_CELLS = 120000;
const FS_DESK = 5; // character size, px: small, so the map reads as fine detail
const FS_PHONE = 4.5;
const SLICE_MS = 10; // longest stretch of rebuild work before yielding
const BAND = 4; // rows sampled or painted per step

/* Yields to the browser between slices (input and frames run in between). */
const chan = new MessageChannel();
const pending = [];
chan.port1.onmessage = () => pending.shift()?.();
const later = (f) => {
  pending.push(f);
  chan.port2.postMessage(0);
};
const DENVER = { lat: 39.739, lon: -104.99, km: 9 };
const PAPER = { day: '#eef2ec', night: '#0b140f' };

// How each kind of ground is drawn
const idx = (s) => [...s].map((ch) => CI.get(ch));
const KINDS = {
  plains: { ramp: idx(` .,'·:;`) },
  forest: { ramp: idx(`.:;+*x#%`), dark: { [C.FOREST]: C.FOREST_DK } },
  rock: { ramp: idx(`.,;=+x#%@`), light: { [C.ROCK]: C.ROCK_FAR }, dark: { [C.ROCK]: C.ROCK_DK } },
  snow: { ramp: idx(`.·:*+x#`), dark: { [C.SNOW]: C.SNOW_SH } },
};
const KIND_OF = new Map([
  [C.MEADOW, KINDS.plains], [C.LIME, KINDS.plains],
  [C.FOREST, KINDS.forest], [C.FOREST_DK, KINDS.forest], [C.ASPEN, KINDS.forest],
  [C.ROCK, KINDS.rock], [C.SNOW, KINDS.snow],
]);

/* Writes the character and colour of one ground cell. */
function shadeCell(out, i, fg, dens, c, r) {
  const kind = KIND_OF.get(fg) || KINDS.rock;
  let t = (dens - 30) / 150 + (hash2(c, r, 21) - 0.5) * 0.12; // light dither: finer cells need less
  t = t < 0 ? 0 : t > 0.999 ? 0.999 : t;
  out.ch[i] = kind.ramp[Math.floor(t * kind.ramp.length)];
  out.fg[i] = (t > 0.6 && kind.dark?.[fg]) || (t < 0.22 && kind.light?.[fg]) || fg;
}

export function createMap(ground) {
  let base = document.createElement('canvas');
  let back = document.createElement('canvas');
  const measure = document.createElement('canvas').getContext('2d');

  const m = {
    base, view: null, W: 0, H: 0, dpr: 1, fs: 7, font: '', cw: 5, ch: 9, cols: 0, rows: 0, paper: PAPER.day, look: null,
    cityCells: new Int32Array(0), waterCells: new Int32Array(0),
    resize, setTerrain, setLook, at, toPx, isWater, crop, draw, colour, glyph, whenPainted, onPainted,
  };

  let terrain = null; // { elev, acc, cols, rows }
  let terrainId = 0;
  let look = null; // { theme, season }
  let pal = null;
  let paper = PAPER.day;
  const classified = new Map(); // season → classify() result on the full grid
  let geo = null; // the size asked for last: { W, H, dpr, fs, font, cw, ch, cols, rows, sw, sh, odd }
  let shown = null; // what `base` shows: { g, cells, atlas }
  let sampled = { key: '', cells: null, city: null, water: null }; // the last sampling (season, size, terrain)
  const atlases = new Map(); // palette and glyph size → atlas canvas
  let job = null; // the rebuild in progress (a generator)
  let pumping = false;
  const waiters = [];
  const listeners = [];

  function resize(W, H) {
    W = Math.max(1, Math.round(W));
    H = Math.max(1, Math.round(H));
    m.W = W;
    m.H = H;
    m.view = makeView(W, H);
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    m.dpr = dpr;
    let fs = W < 640 ? FS_PHONE : FS_DESK;
    let cw, ch, cols, rows;
    for (;;) {
      // Measured at the device size the base is painted at
      measure.font = `${fs * dpr}px ${FONT}`;
      cw = measure.measureText('MMMMMMMMMM').width / 10 / dpr;
      ch = Math.round(fs * 1.3);
      cols = Math.ceil(W / cw);
      rows = Math.ceil(H / ch);
      if (cols * rows <= MAX_CELLS || fs >= 12) break;
      fs += 0.5;
    }
    // Characters whose advance differs (a fallback font) are drawn one by one.
    const odd = new Uint8Array(CHARS.length);
    for (let i = 1; i < CHARS.length; i++) {
      if (Math.abs(measure.measureText(CHARS[i]).width / dpr - cw) > 0.01) odd[i] = 1;
    }
    geo = { W, H, dpr, fs, font: `${fs}px ${FONT}`, cw, ch, cols, rows, sw: Math.ceil(cw * dpr), sh: Math.ceil(ch * dpr), odd };
    ground.width = Math.round(W * dpr);
    ground.height = Math.round(H * dpr);
    if (shown) draw(ground.getContext('2d')); // the old map, stretched, until the new one is ready
    else commit(geo);
    refresh();
  }

  function setTerrain(t) {
    terrain = t;
    terrainId++;
    classified.clear();
    refresh();
  }

  function setLook(l) {
    look = { theme: l.theme === 'night' ? 'night' : 'day', season: l.season || 'summer' };
    m.look = look;
    pal = PAL_LIST[paletteIndex(look.season, look.theme)];
    let css = '';
    try {
      css = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
    } catch { /* no document styles */ }
    paper = css || PAPER[look.theme];
    m.paper = paper;
    refresh();
  }

  function classes(season) {
    let k = classified.get(season);
    if (!k) {
      k = classify(terrain.elev, terrain.acc, terrain.cols, terrain.rows, {
        season,
        cellKm: cellKm((REGION.lat0 + REGION.lat1) / 2),
      });
      classified.set(season, k);
    }
    return k;
  }

  /* The queries and the moving layers describe the map on screen. */
  function commit(g) {
    m.fs = g.fs;
    m.font = g.font;
    m.cw = g.cw;
    m.ch = g.ch;
    m.cols = g.cols;
    m.rows = g.rows;
  }

  // rebuilding, in slices

  function refresh() {
    if (!geo || !look) return;
    job = build(geo, m.view, pal, paper, look);
    if (!pumping) {
      pumping = true;
      later(pump);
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
    if (job) later(pump);
    else {
      pumping = false;
      for (const done of waiters.splice(0)) done();
    }
  }

  function* build(g, view, p, pp, lk) {
    const atlas = atlasFor(g, p);
    yield;
    let cl = null;
    if (terrain) {
      const key = `${lk.season}|${g.W}|${g.H}|${g.fs}|${g.dpr}|${terrainId}`;
      if (sampled.key !== key) {
        const k = classes(lk.season);
        yield;
        const s = makeSampler(view, g, k, g.cols, g.rows);
        for (let r = 0; r < g.rows; r += BAND) {
          s.sampleRows(r, Math.min(g.rows, r + BAND));
          yield;
        }
        sampled = { key, cells: s.out, ...overlay(s.out, view, g, g.cols, g.rows) };
        yield;
      }
      cl = sampled.cells;
    }
    back.width = Math.round(g.W * g.dpr);
    back.height = Math.round(g.H * g.dpr);
    const bg = back.getContext('2d');
    bg.setTransform(1, 0, 0, 1, 0, 0);
    bg.fillStyle = pp;
    bg.fillRect(0, 0, back.width, back.height);
    if (cl) {
      for (let r = 0; r < g.rows; r += BAND) {
        paintRows(back, cl, g.cols, g, p, atlas, r, Math.min(g.rows, r + BAND));
        yield;
      }
    }
    [base, back] = [back, base];
    m.base = base;
    shown = { g, cells: cl, atlas };
    commit(g);
    m.cityCells = cl ? sampled.city : new Int32Array(0);
    m.waterCells = cl ? sampled.water : new Int32Array(0);
    for (const f of listeners) f();
  }

  /** Resolves once no rebuild is pending. */
  function whenPainted() {
    return job || pumping ? new Promise((r) => waiters.push(r)) : Promise.resolve();
  }

  /** Called after every swap. */
  function onPainted(cb) {
    listeners.push(cb);
  }

  /* --- glyph atlas: one slot per (bucket, character) --------------------- */

  function atlasFor(g, p) {
    const key = `${PAL_LIST.indexOf(p)}|${g.fs}|${g.dpr}|${g.sw}|${g.sh}`;
    let a = atlases.get(key);
    if (a) return a;
    a = document.createElement('canvas');
    a.width = CHARS.length * g.sw;
    a.height = p.fg.length * g.sh;
    const c = a.getContext('2d');
    c.font = `${g.fs * g.dpr}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let b = 1; b < p.fg.length; b++) {
      if (!p.fg[b]) continue;
      c.fillStyle = p.fg[b];
      for (let i = 1; i < CHARS.length; i++) c.fillText(CHARS[i], i * g.sw + g.sw / 2, b * g.sh + g.sh / 2);
    }
    if (atlases.size >= 6) atlases.delete(atlases.keys().next().value);
    atlases.set(key, a);
    return a;
  }

  /* --- screen cells ------------------------------------------------------ */

  // Cells for `view` at the cell size of `g`, cols × rows, filled a band of rows at a time
  function makeSampler(view, g, k, cols, rows) {
    const n = cols * rows;
    const out = { ch: new Uint8Array(n), fg: new Uint8Array(n), bg: new Uint8Array(n), water: new Uint8Array(n), dens: new Uint8Array(n) };
    const gc = terrain.cols, gr = terrain.rows;
    const clampC = (v) => (v < 0 ? 0 : v > gc - 1 ? gc - 1 : v);
    const clampR = (v) => (v < 0 ? 0 : v > gr - 1 ? gr - 1 : v);

    // Grid columns under each screen column.
    const cA = new Int32Array(cols), cB = new Int32Array(cols), cM = new Int32Array(cols);
    for (let c = 0; c < cols; c++) {
      const l0 = (view.lon(c * g.cw) - REGION.lon0) / STEP;
      const l1 = (view.lon((c + 1) * g.cw) - REGION.lon0) / STEP;
      cM[c] = clampC(Math.round((l0 + l1) / 2));
      cA[c] = clampC(Math.ceil(l0));
      cB[c] = Math.max(cA[c], clampC(Math.floor(l1)));
    }
    const peak = CI.get('∧');

    function sampleRows(r0, r1) {
      for (let r = r0; r < r1; r++) {
        // Grid rows under this screen row.
        const a0 = (REGION.lat1 - view.lat(r * g.ch)) / STEP;
        const a1 = (REGION.lat1 - view.lat((r + 1) * g.ch)) / STEP;
        const rM = clampR(Math.round((a0 + a1) / 2));
        const rA = clampR(Math.ceil(a0));
        const rB = Math.max(rA, clampR(Math.floor(a1)));
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          // Rivers are thin: keep the widest flow anywhere under the cell.
          let w = 0;
          for (let y = rA; y <= rB && w < 2; y++) {
            const row = y * gc;
            for (let x = cA[c]; x <= cB[c]; x++) if (k.water[row + x] > w) w = k.water[row + x];
          }
          const gi = rM * gc + cM[c];
          out.dens[i] = k.dens[gi];
          if (w) {
            out.water[i] = w;
            out.fg[i] = C.WATER;
            out.bg[i] = w === 2 ? B.WATER : B.NONE; // only the big rivers get a tint
            out.ch[i] = CI.get(w === 2 ? '≈' : '~');
          } else {
            const fg = k.fg[gi];
            // Tints only where they read as ground: snow, aspen gold
            const bg = k.bg[gi];
            out.bg[i] = bg === B.SNOW || bg === B.ASPEN ? bg : B.NONE;
            shadeCell(out, i, fg, k.dens[gi], c, r);
            if (fg === C.ROCK && k.dens[gi] > 170 && terrain.elev[gi] >= TREELINE + 300) out.ch[i] = peak;
          }
        }
      }
    }
    return { out, sampleRows };
  }

  // The state line, the interstates and Denver's streets over the cells
  function overlay(out, view, g, cols, rows) {
    const put = (c, r, ch, fg, over = true) => {
      if (c < 0 || r < 0 || c >= cols || r >= rows) return;
      const i = r * cols + c;
      if (!over && out.water[i]) return;
      out.ch[i] = CI.get(ch);
      out.fg[i] = fg;
    };
    const cellOf = (lat, lon) => [Math.floor(view.x(lon) / g.cw), Math.floor(view.y(lat) / g.ch)];

    // The state line, dotted.
    const [cw0, rn] = cellOf(STATE.lat1, STATE.lon0);
    const [ce, rs] = cellOf(STATE.lat0, STATE.lon1);
    for (let c = cw0; c <= ce; c += 2) { put(c, rn, '·', C.EDGE_FAR, false); put(c, rs, '·', C.EDGE_FAR, false); }
    for (let r = rn; r <= rs; r++) { put(cw0, r, '·', C.EDGE_FAR, false); put(ce, r, '·', C.EDGE_FAR, false); }

    // Interstates: walk each segment in half-cell steps.
    for (const hw of HIGHWAYS) {
      for (let s = 1; s < hw.pts.length; s++) {
        const [la0, lo0] = hw.pts[s - 1], [la1, lo1] = hw.pts[s];
        const x0 = view.x(lo0), y0 = view.y(la0), x1 = view.x(lo1), y1 = view.y(la1);
        const dxc = (x1 - x0) / g.cw, dyc = (y1 - y0) / g.ch;
        const ch = Math.abs(dyc) < 0.4 * Math.abs(dxc) ? '=' : Math.abs(dxc) < 0.4 * Math.abs(dyc) ? '|' : (dxc > 0) === (dyc < 0) ? '/' : '\\';
        const steps = Math.max(1, Math.ceil(Math.hypot(dxc, dyc) * 2));
        for (let t = 0; t <= steps; t++) {
          put(Math.floor((x0 + ((x1 - x0) * t) / steps) / g.cw), Math.floor((y0 + ((y1 - y0) * t) / steps) / g.ch), ch, C.EDGE);
        }
      }
    }
    const label = (text, lat, lon, dc, dr) => {
      const [c, r] = cellOf(lat, lon);
      [...text].forEach((chr, k) => put(c + dc + k, r + dr, chr, C.LABEL));
    };
    if (view.pxPerKm > 2.5) {
      label('I-25', 39.2, -104.86, 2, 0);
      label('I-70', 39.66, -106.25, -1, -2);
    }

    // Denver: a street grid of blocks, ragged at the edge.
    const city = [];
    const [dc, dr] = cellOf(DENVER.lat, DENVER.lon);
    const rx = (DENVER.km * view.pxPerKm) / g.cw, ry = (DENVER.km * view.pxPerKm) / g.ch;
    for (let r = Math.floor(dr - ry); r <= Math.ceil(dr + ry); r++) {
      for (let c = Math.floor(dc - rx); c <= Math.ceil(dc + rx); c++) {
        if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
        const d = Math.hypot((c - dc) / rx, (r - dr) / ry) + (hash2(c, r, 9) - 0.5) * 0.25;
        if (d > 1 || out.water[r * cols + c]) continue;
        const sr = r % 2 === 0, sc = c % 3 === 0;
        if (sr && sc) put(c, r, '+', C.EDGE);
        else if (sr) put(c, r, '-', C.EDGE);
        else if (sc) put(c, r, '|', C.EDGE);
        else { put(c, r, '#', C.ROCK_DK); city.push(r * cols + c); }
      }
    }
    const water = [];
    for (let i = 0; i < out.water.length; i++) if (out.water[i]) water.push(i);
    return { city: Int32Array.from(city), water: Int32Array.from(water) };
  }

  /* --- painting ---------------------------------------------------------- */

  // Rows r0..r1 of the cells `cl` (cols wide) at the cell size of `g`
  function paintRows(cv, cl, cols, g, p, atlas, r0, r1, glyphsOnly = false) {
    const ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const dpr = g.dpr;
    if (!glyphsOnly) {
      // Background tints, as horizontal runs per bucket.
      for (let b = 1; b < p.bg.length; b++) {
        if (!p.bg[b]) continue;
        ctx.fillStyle = p.bg[b];
        // The scene's snow fill is near-opaque by day; at map scale it is a soft wash.
        ctx.globalAlpha = b === B.SNOW ? 0.45 : 1;
        for (let r = r0; r < r1; r++) {
          const y = Math.round(r * g.ch * dpr), h = Math.round((r + 1) * g.ch * dpr) - y;
          let run = -1;
          for (let c = 0; c <= cols; c++) {
            const on = c < cols && cl.bg[r * cols + c] === b;
            if (on && run < 0) run = c;
            else if (!on && run >= 0) {
              const x = Math.round(run * g.cw * dpr);
              ctx.fillRect(x, y, Math.round(c * g.cw * dpr) - x, h);
              run = -1;
            }
          }
        }
      }
      ctx.globalAlpha = 1;
    }
    // Glyphs: one run of text per colour per row
    ctx.font = `${g.fs * dpr}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const nb = p.fg.length;
    const used = new Uint8Array(nb);
    const line = new Array(cols);
    for (let r = r0; r < r1; r++) {
      const row = r * cols;
      used.fill(0);
      for (let c = 0; c < cols; c++) {
        const i = row + c;
        const ch = cl.ch[i];
        if (!ch || !cl.fg[i]) continue;
        if (g.odd[ch]) ctx.drawImage(atlas, ch * g.sw, cl.fg[i] * g.sh, g.sw, g.sh, Math.round(c * g.cw * dpr), Math.round(r * g.ch * dpr), g.sw, g.sh);
        else used[cl.fg[i]] = 1;
      }
      const y = (r + 0.5) * g.ch * dpr;
      for (let b = 1; b < nb; b++) {
        if (!used[b] || !p.fg[b]) continue;
        for (let c = 0; c < cols; c++) {
          const i = row + c;
          line[c] = cl.fg[i] === b && cl.ch[i] && !g.odd[cl.ch[i]] ? CHARS[cl.ch[i]] : ' ';
        }
        ctx.fillStyle = p.fg[b];
        ctx.fillText(line.join(''), 0, y);
      }
    }
  }

  /* --- queries and helpers ----------------------------------------------- */

  function at(col, row) {
    const s = shown;
    if (!s?.cells || col < 0 || row < 0 || col >= s.g.cols || row >= s.g.rows) return { fg: 0, bg: 0, water: 0, dens: 0 };
    const i = row * s.g.cols + col;
    return { fg: s.cells.fg[i], bg: s.cells.bg[i], water: s.cells.water[i], dens: s.cells.dens[i] };
  }

  function toPx(lat, lon) {
    return [m.view.x(lon), m.view.y(lat)];
  }

  function isWater(x, y) {
    const s = shown;
    if (!s?.cells) return false;
    const c = Math.floor(x / s.g.cw), r = Math.floor(y / s.g.ch);
    if (c < 0 || r < 0 || c >= s.g.cols || r >= s.g.rows) return false;
    return s.cells.water[r * s.g.cols + c] > 0;
  }

  // A still of the map around a point
  function crop(lat, lon, w, h, kmAcross, { theme, glyphsOnly = false } = {}) {
    const cv = document.createElement('canvas');
    const g = geo;
    if (!g) return cv;
    cv.width = Math.round(w * g.dpr);
    cv.height = Math.round(h * g.dpr);
    if (!terrain || !look || !m.view) return cv;
    const s = w / kmAcross;
    const kx = kmPerLon(lat) * s, ky = KM_LAT * s;
    const view = {
      W: w, H: h, pxPerKm: s,
      x: (lo) => w / 2 + (lo - lon) * kx,
      y: (la) => h / 2 - (la - lat) * ky,
      lon: (x) => lon + (x - w / 2) / kx,
      lat: (y) => lat - (y - h / 2) / ky,
    };
    const cols = Math.ceil(w / g.cw), rows = Math.ceil(h / g.ch);
    const smp = makeSampler(view, g, classes(look.season), cols, rows);
    smp.sampleRows(0, rows);
    overlay(smp.out, view, g, cols, rows);
    // Another theme (the always-dark footer) takes that theme's palette.
    const p = theme && theme !== look.theme ? PAL_LIST[paletteIndex(look.season, theme)] : pal;
    if (!glyphsOnly) {
      const ctx = cv.getContext('2d');
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, cv.width, cv.height);
    }
    paintRows(cv, smp.out, cols, g, p, atlasFor(g, p), 0, rows, glyphsOnly);
    return cv;
  }

  /* Copies the map on screen; stretched while a new size is being painted. */
  function draw(ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const cv = ctx.canvas;
    if (base.width === cv.width && base.height === cv.height) ctx.drawImage(base, 0, 0);
    else ctx.drawImage(base, 0, 0, cv.width, cv.height);
  }

  function colour(bucket) {
    return pal ? pal.fg[bucket] : '';
  }

  /* One character from the atlas at CSS px (x, y), top-left of its cell, optionally scaled up. */
  function glyph(ctx, chr, bucket, x, y, scale = 1) {
    const i = CI.get(chr);
    const s = shown;
    if (i == null || !s?.atlas) return;
    const { sw, sh, dpr } = s.g;
    ctx.drawImage(s.atlas, i * sw, bucket * sh, sw, sh, Math.round(x * dpr), Math.round(y * dpr), Math.round(sw * scale), Math.round(sh * scale));
  }

  return m;
}
