// VisitCOLORADO hub: terrain from an elevation grid

import { C, B } from '../ascii/palettes.js';
import { hash2, fbm2 } from '../ascii/noise.js';

export const SNOWLINE = { winter: 2900, spring: 3300, summer: 3900, autumn: 3600 };
export const TREELINE = 3500;

const EPS = 1e-3;
const DC = [-1, 0, 1, -1, 1, -1, 0, 1];
const DR = [-1, -1, -1, 0, 0, 1, 1, 1];
const DIST = [Math.SQRT2, 1, Math.SQRT2, 1, 1, Math.SQRT2, 1, Math.SQRT2];

// Priority-flood with an epsilon gradient
export function fillPits(elev, cols, rows) {
  const n = cols * rows;
  const out = new Float32Array(elev);
  const seen = new Uint8Array(n);
  const hi = new Int32Array(n);
  const hk = new Float64Array(n);
  let size = 0;

  const push = (i, k) => {
    let j = size++;
    while (j > 0) {
      const p = (j - 1) >> 1;
      if (hk[p] <= k) break;
      hi[j] = hi[p]; hk[j] = hk[p]; j = p;
    }
    hi[j] = i; hk[j] = k;
  };
  const pop = () => {
    const top = hi[0];
    const li = hi[--size], lk = hk[size];
    let j = 0;
    for (;;) {
      let c = 2 * j + 1;
      if (c >= size) break;
      if (c + 1 < size && hk[c + 1] < hk[c]) c++;
      if (hk[c] >= lk) break;
      hi[j] = hi[c]; hk[j] = hk[c]; j = c;
    }
    hi[j] = li; hk[j] = lk;
    return top;
  };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) {
        const i = r * cols + c;
        seen[i] = 1;
        push(i, out[i]);
      }
    }
  }
  while (size) {
    const i = pop();
    const h = out[i];
    const r = (i / cols) | 0, c = i - r * cols;
    for (let k = 0; k < 8; k++) {
      const rr = r + DR[k], cc = c + DC[k];
      if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
      const j = rr * cols + cc;
      if (seen[j]) continue;
      seen[j] = 1;
      if (out[j] < h + EPS) out[j] = h + EPS;
      push(j, out[j]);
    }
  }
  return out;
}

// D8: each cell drains to its steepest-descent neighbour
export function flowAccumulation(filled, cols, rows) {
  const n = cols * rows;
  const rcv = new Int32Array(n).fill(-1);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const h = filled[i];
      let best = 0, to = -1;
      for (let k = 0; k < 8; k++) {
        const rr = r + DR[k], cc = c + DC[k];
        if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
        const j = rr * cols + cc;
        const drop = (h - filled[j]) / DIST[k];
        if (drop > best) { best = drop; to = j; }
      }
      rcv[i] = to;
    }
  }
  const order = new Uint32Array(n);
  for (let i = 0; i < n; i++) order[i] = i;
  order.sort((a, b) => filled[b] - filled[a]);
  const acc = new Float32Array(n).fill(1);
  for (let k = 0; k < n; k++) {
    const i = order[k];
    const to = rcv[i];
    if (to >= 0) acc[to] += acc[i];
  }
  return acc;
}

/* Light from the north-west (azimuth 315°), 45° up: unit vector (east, north, up). */
const LX = -0.5, LY = 0.5, LZ = Math.SQRT1_2;

// Buckets and glyph density per cell
export function classify(elev, acc, cols, rows, { season = 'summer', cellKm = 1 } = {}) {
  const n = cols * rows;
  const fg = new Uint8Array(n);
  const bg = new Uint8Array(n);
  const dens = new Uint8Array(n);
  const water = new Uint8Array(n);
  const snow = SNOWLINE[season] ?? SNOWLINE.summer;
  const cell2 = cellKm * cellKm;
  const span = 2 * cellKm * 1000;
  const autumn = season === 'autumn';

  for (let r = 0; r < rows; r++) {
    const rn = r > 0 ? r - 1 : r, rs = r < rows - 1 ? r + 1 : r;
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const h = elev[i];

      const area = acc[i] * cell2;
      if (area >= 150) { // creeks too: at 5 px cells they read as thin lines
        water[i] = area >= 4000 ? 2 : 1;
        fg[i] = C.WATER; bg[i] = B.WATER;
      } else if (h >= snow) {
        fg[i] = C.SNOW; bg[i] = B.SNOW;
      } else if (h >= TREELINE) {
        fg[i] = C.ROCK; bg[i] = B.ROCK;
      } else if (autumn && h >= 2500 && h <= 3300 && fbm2(c / 6, r / 6, 7) > 0.6) {
        fg[i] = C.ASPEN; bg[i] = B.ASPEN;
      } else if (h >= 2400) {
        fg[i] = C.FOREST_DK; bg[i] = B.FOREST_DK;
      } else if (h >= 1900) {
        fg[i] = C.FOREST; bg[i] = B.NONE;
      } else {
        fg[i] = hash2(c, r, 3) < 0.5 ? C.MEADOW : C.LIME; bg[i] = B.NONE;
      }

      // Hillshade: denser glyphs on steep ground and on faces turned from the light.
      const cw = c > 0 ? c - 1 : c, ce = c < cols - 1 ? c + 1 : c;
      const dzdx = (elev[r * cols + ce] - elev[r * cols + cw]) / (span * ((ce - cw) / 2 || 1));
      const dzdy = (elev[rn * cols + c] - elev[rs * cols + c]) / (span * ((rs - rn) / 2 || 1));
      const len = Math.hypot(dzdx, dzdy, 1);
      const shade = (-dzdx * LX - dzdy * LY + LZ) / len;
      const steep = Math.min(1, Math.hypot(dzdx, dzdy) / 0.5);
      const d = 55 + steep * 120 + (LZ - shade) * 800; // strong hillshade: carries the shapes at 5 px
      dens[i] = d < 40 ? 40 : d > 255 ? 255 : d;
    }
  }
  return { fg, bg, dens, water };
}
