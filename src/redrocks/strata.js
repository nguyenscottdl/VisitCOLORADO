// Red Rocks, RR—01: the tilted beds of the Fountain Formation against the basement

import { Cells, K, paint, cellSize, mix, hex, hash, scale } from '../denver/mosaic.js';

const SKY = 0;
const BASEMENT = 1;
const SOIL = 6;
const JUNIPER = 7;

// the Fountain beds east of the contact, west to east: layer and width on the valley floor, as a share of the width
const BEDS = [[2, 0.035], [3, 0.15], [4, 0.065], [5, 0.12], [2, 0.045], [3, 0.075], [4, 0.035]];
// past those, thinner beds that stay buried under the plains
const UNDER = [[2, 0.035], [5, 0.025], [4, 0.04], [3, 0.025]];
const BED_COLOURS = { 2: '#8e3a22', 3: '#c9562b', 4: '#7c3220', 5: '#b44a24' };

/** The cross-section, west on the left: 0 sky, 1 basement, 2–5 Fountain beds, 6 soil, 7 juniper. */
export function strataGrid(cols, rows, { aspect = 2.1, dip = 50 } = {}) {
  const layer = new Int8Array(cols * rows);
  const top = new Float32Array(cols);
  // columns a bed boundary moves east for every row down
  const run = aspect / Math.tan((dip * Math.PI) / 180);
  const floor = rows * 0.5;
  const crop = cols * 0.26;
  const along = (c, r) => c - (crop + (r - floor) * run);

  const beds = [];
  let end = 0;
  for (const [L, w] of BEDS) beds.push({ L, x0: end, x1: (end += w * cols) });
  const under = [];
  let cycle = 0;
  for (const [L, w] of UNDER) under.push({ L, x1: (cycle += w * cols) });
  const plainsAt = crop + end;

  const rockAt = (c, r) => {
    const d = along(c, r);
    if (d < 0) return BASEMENT;
    for (const b of beds) if (d < b.x1) return b.L;
    const u = (d - end) % cycle;
    for (const b of under) if (u < b.x1) return b.L;
    return 2;
  };

  // the ground line: foothills in the basement, valleys in the soft beds, fins in the hard ones, then the plains
  const slope = Math.min(0.85 / run, (floor - rows * 0.18) / crop);
  const bare = new Uint8Array(cols);
  for (let c = 0; c < cols; c++) {
    if (c < crop) {
      top[c] = floor - slope * (crop - c) + 0.9 * Math.sin(c * 0.31) + (hash(c >> 1, 1, 3) - 0.5) * 1.2;
      bare[c] = hash(c >> 2, 4, 3) < 0.25 ? 1 : 0;
    } else if (c < plainsAt) {
      top[c] = floor + 0.5 * Math.sin(c * 0.17) + (hash(c, 2, 3) - 0.5) * 0.6;
    } else {
      top[c] = floor + 1 + (hash(c, 3, 3) - 0.5) * 0.5;
    }
  }
  beds.forEach((b, i) => {
    if (b.L !== 3 && b.L !== 5) return;
    const a0 = crop + b.x0;
    const b0 = crop + b.x1;
    const w = b0 - a0;
    const peak = Math.min((w - Math.max(1.5, w * 0.18)) / run, rows * 0.4);
    for (let c = Math.max(0, Math.floor(a0 - 4)); c < Math.min(cols, Math.ceil(b0)); c++) {
      let h;
      if (c < a0) h = (4 - (a0 - c)) * 0.45;
      else h = Math.min((b0 - c) / run, (c - a0 + 0.6) / 0.12, peak + (hash(c, i, 5) - 0.5) * 0.9);
      if (floor - h < top[c]) top[c] = floor - h;
      if (c >= a0 && h > 1.2) bare[c] = 1;
    }
  });

  for (let c = 0; c < cols; c++) {
    top[c] = Math.max(rows * 0.08, Math.min(rows - 1, top[c]));
    const g = Math.ceil(top[c]);
    for (let r = 0; r < rows; r++) layer[r * cols + c] = r < g ? SKY : rockAt(c, r);
    if (bare[c]) continue;
    layer[g * cols + c] = SOIL;
    const odds = c >= plainsAt ? 0.12 : 0.3;
    if (g > 0 && hash(c, 7, 11) < odds) layer[(g - 1) * cols + c] = JUNIPER;
  }
  return { cols, rows, layer, top, along };
}

/** A cell's colour: layer, bedding, sunlit faces and depth. */
function shade(s, c, r) {
  const { cols, rows, layer } = s;
  const i = r * cols + c;
  const L = layer[i];
  const n = hash(c, r, 9);
  if (L === SKY) return mix('#16100d', '#3d2b20', Math.min(1, r / (rows * 0.5)) ** 1.6);
  if (L === JUNIPER) return mix('#3c5638', '#5f7d52', n);
  if (L === SOIL) return mix('#4e3324', '#6a4530', n);
  const depth = Math.max(0, r - s.top[c] - 2);
  let col;
  if (L === BASEMENT) {
    col = hash(c, r, 21) < 0.06 ? hex('#a2787c') : mix('#4a4352', '#857b91', n * 0.6);
    if ((c * 0.55 + r * 1.4) % 6 < 1) col = scale(col, 0.8);
  } else {
    col = scale(hex(BED_COLOURS[L]), 0.88 + n * 0.24);
    if (((s.along(c, r) % 4.5) + 4.5) % 4.5 < 0.8) col = scale(col, 0.78);
  }
  // the west faces catch the evening sun; the tops catch the sky
  if (c > 0 && layer[i - 1] === SKY) col = scale(col, 1.25);
  else if (r > 0 && layer[i - cols] === SKY) col = scale(col, 1.12);
  return scale(col, 1 - Math.min(0.3, depth * 0.012));
}

/** Paints the section into its canvas, and again whenever the box changes size. */
export function initStrata(canvas) {
  if (!canvas) return { destroy() {} };
  const ctx = canvas.getContext('2d');
  const draw = () => {
    const W = Math.round(canvas.clientWidth);
    const H = Math.round(canvas.clientHeight);
    if (W < 1 || H < 1) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { cw, ch, font } = cellSize(W < 520 ? 6.5 : 8, dpr);
    const cols = Math.ceil(W / cw);
    const rows = Math.ceil(H / ch);
    const s = strataGrid(cols, rows, { aspect: ch / cw });
    const g = new Cells(cols, rows);
    const KIND = { [SKY]: K.SKY, [JUNIPER]: K.TREE };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) g.set(c, r, shade(s, c, r), KIND[s.layer[r * cols + c]] ?? K.GEN);
    }
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    paint(ctx, g, { cw, ch, paper: '#1c1613', night: true, font, seed: 4, alpha: 0.9 });
  };

  let size = '';
  let timer = 0;
  const ro = typeof ResizeObserver === 'function'
    ? new ResizeObserver(() => {
        const k = `${canvas.clientWidth}x${canvas.clientHeight}`;
        if (k === size) return;
        size = k;
        clearTimeout(timer);
        timer = setTimeout(draw, 150);
      })
    : null;
  size = `${canvas.clientWidth}x${canvas.clientHeight}`;
  ro?.observe(canvas);
  draw();
  return {
    destroy() {
      ro?.disconnect();
      clearTimeout(timer);
    },
  };
}
