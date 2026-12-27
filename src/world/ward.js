// The Redline lab from inside: the ground floor of an old Japanese hospital, its lobby, wards, laboratory and theatre off one corridor, and what stands in them

import { tubes } from './works.js';
import { crt, keys } from './serverlab.js';
import { next } from './furniture.js';
import { runsOf } from './rooms.js';
import { LOCK, airlock } from './airlock.js';

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const NONE = [0, 0, 0];
const CREAM = [1.06, 1.05, 0.98];
const MINT = [0.62, 0.8, 0.74];
const WHITE = [1.12, 1.14, 1.12];
const mix = (a, b, t) => a + (b - a) * t;

// how thick the inner walls are
const THICK = 0.16;

// one face of a wall from u0 to u1: a green dado under cream paint, a rail between, a skirting, and a handrail where people were walked along it
function face(f, u0, u1, h, { rail = false, z = 0 } = {}) {
  const { jit } = f;
  const [m, w] = [(u0 + u1) / 2, u1 - u0];
  if (w < 0.02) return;
  const n = Math.max(1, Math.round(w / 1.22));
  for (let i = 0; i < n; i++) {
    const x = u0 + ((i + 0.5) * w) / n;
    f.block('leafplastic', [x, 0.56, z + 0.006], [w / n - 0.004, 0.96, 0.022], NONE, { bevel: 0.003, tone: MINT.map((v) => v * (1 + jit(0.05))) });
    f.block('leafplastic', [x, (1.08 + h) / 2, z], [w / n - 0.003, h - 1.08, 0.02], NONE, { bevel: 0.002, tone: CREAM.map((v) => v * (1 + jit(0.04))) });
  }
  f.block('wood', [m, 1.06, z + 0.018], [w, 0.05, 0.03], NONE, { bevel: 0.006, tone: 1.1 });
  f.block('rubber', [m, 0.05, z + 0.02], [w, 0.1, 0.016], NONE, { bevel: 0.004, tone: 2.2 });
  if (!rail || w < 0.7) return;
  f.tube('wood', [[u0 + 0.06, 0.82, z + 0.03], [u0 + 0.1, 0.84, z + 0.09], [u1 - 0.1, 0.84, z + 0.09], [u1 - 0.06, 0.82, z + 0.03]], 0.021, 8, { tone: 1.5 });
  for (let i = 0, k = Math.max(2, Math.round(w / 1.1)); i < k; i++) {
    const x = u0 + 0.2 + (i * (w - 0.4)) / (k - 1);
    f.tube('steel', [[x, 0.76, z + 0.02], [x, 0.77, z + 0.09], [x, 0.82, z + 0.09]], 0.008, 6, { tone: 1.7 });
  }
}
// a steel frame round a way w wide and h high, and what closes over it up to the ceiling at H
function frame(f, x, w, h, H, deep) {
  for (const k of [-1, 1]) f.block('steel', [x + k * (w / 2 + 0.02), h / 2, 0], [0.05, h, deep + 0.07], NONE, { bevel: 0.006, tone: 1.35 });
  f.block('steel', [x, h + 0.02, 0], [w + 0.09, 0.05, deep + 0.07], NONE, { bevel: 0.006, tone: 1.35 });
  f.block('leafplastic', [x, (h + 0.045 + H) / 2, 0], [w + 0.1, H - h - 0.045, deep + 0.012], NONE, { bevel: 0.003, tone: CREAM });
}
// a broad sliding door hung on a rail beside its way, with a tall handle and a slot of clouded glass
function slider(f, x, w, h) {
  f.block('steel', [x, h + 0.07, 0], [2 * w + 0.1, 0.09, 0.07], NONE, { bevel: 0.01, tone: 1.4 });
  f.within([x + 0.8 * w, 0, 0], NONE, () => {
    f.block('leafplastic', [0, h / 2 + 0.01, 0], [w + 0.06, h - 0.03, 0.04], NONE, { bevel: 0.006, tone: [1.0, 0.93, 0.78] });
    f.block('puddle', [-0.18 * w, 1.4, 0], [0.16, 0.8, 0.046], NONE, { bevel: 0.004, tone: 2 });
    f.block('steel', [0, 0.14, 0.022], [w, 0.24, 0.006], NONE, { bevel: 0.002, tone: 1.6 });
    f.tube('steel', [[-0.41 * w, 0.72, 0.02], [-0.41 * w, 0.74, 0.07], [-0.41 * w, 1.36, 0.07], [-0.41 * w, 1.38, 0.02]], 0.014, 8, { tone: 2 });
  });
}
// a small plate over a doorway
const plate = (f, x, y, z, tone) => {
  f.block('leafplastic', [x, y, z], [0.62, 0.17, 0.02], NONE, { bevel: 0.006, tone: WHITE });
  f.block('leafplastic', [x - 0.24, y, z + 0.011], [0.07, 0.1, 0.006], NONE, { bevel: 0.002, tone });
  for (let i = 0; i < 4; i++) f.block('rubber', [x - 0.1 + i * 0.1, y, z + 0.011], [0.055, 0.06, 0.004], NONE, { bevel: 0.001 });
};

// a glazed pair of doors in the front wall, shut, daylight behind them
function glazed(f, u, w, h) {
  f.within([u, h / 2, -0.4], NONE, () => f.pane('frost', [[-w / 2 - 0.05, -h / 2 - 0.05], [w / 2 + 0.05, -h / 2 - 0.05], [w / 2 + 0.05, h / 2 + 0.05], [-w / 2 - 0.05, h / 2 + 0.05]]));
  for (const k of [-1, 1]) f.block('steel', [u + k * (w / 2 + 0.04), h / 2, -0.18], [0.09, h + 0.1, 0.46], NONE, { bevel: 0.008, tone: 1.5 });
  f.block('steel', [u, h + 0.06, -0.18], [w + 0.17, 0.14, 0.46], NONE, { bevel: 0.008, tone: 1.5 });
  f.block('slab', [u, -0.02, -0.2], [w + 0.1, 0.06, 0.5], NONE, { bevel: 0.004, tone: 0.8 });
  for (const k of [-1, 1]) f.within([u + (k * w) / 4, 0, -0.12], NONE, () => {
    const a = w / 2 - 0.01;
    for (const s of [-1, 1]) f.block('steel', [s * (a / 2 - 0.035), h / 2, 0], [0.07, h - 0.02, 0.045], NONE, { bevel: 0.005, tone: 1.8 });
    for (const [y, b] of [[0.12, 0.22], [1.02, 0.06], [h - 0.06, 0.1]]) f.block('steel', [0, y, 0], [a - 0.1, b, 0.045], NONE, { bevel: 0.005, tone: 1.8 });
    f.tube('steel', [[-k * (a / 2 - 0.05), 0.85, 0.02], [-k * (a / 2 - 0.05), 0.87, 0.07], [-k * (a / 2 - 0.05), 1.3, 0.07], [-k * (a / 2 - 0.05), 1.32, 0.02]], 0.013, 8, { tone: 2.2 });
  });
  f.block('leafplastic', [u, h + 0.2, 0.05], [0.5, 0.12, 0.1], NONE, { bevel: 0.02, tone: 0.9 });
  for (let i = 0; i < 16; i++) f.block('rubber', [u, 0.012, 0.3 + i * 0.06], [w - 0.1, 0.018, 0.045], NONE, { bevel: 0.006, tone: i % 5 ? 1.6 : [1.2, 0.3, 0.24] });
}
// the armoured door down to the lift, under a red lamp
export function vault(f, w, h) {
  for (const k of [-1, 1]) f.block('steel', [k * (w / 2 + 0.11), h / 2 + 0.05, 0.05], [0.24, h + 0.3, 0.24], NONE, { bevel: 0.02, tone: 0.9 });
  f.block('steel', [0, h + 0.13, 0.05], [w + 0.46, 0.28, 0.26], NONE, { bevel: 0.02, tone: 0.9 });
  for (const k of [-1, 1]) f.within([(k * w) / 4, 0, 0.02], NONE, () => {
    f.block('armour', [0, h / 2, 0], [w / 2 - 0.012, h, 0.12], NONE, { bevel: 0.012, tone: 1.15 });
    for (const y of [0.42, 1.08, 1.76]) f.block('armour', [0, y, 0.07], [w / 2 - 0.14, 0.46, 0.03], NONE, { bevel: 0.014, tone: 1.25 });
    for (const y of [0.16, h - 0.14]) for (let i = 0; i < 4; i++) f.stone('steel', [-0.24 + i * 0.16, y, 0.066], [0.034, 0.034, 0.022], NONE, { round: 1, n: 2, tone: 1.6 });
    f.block('steel', [-k * (w / 4 - 0.09), 1.06, 0.1], [0.06, 0.42, 0.05], NONE, { bevel: 0.012, tone: 1.7 });
  });
  for (let i = 0; i < 9; i++) f.plank('paint', [-w / 2 + 0.03 + i * 0.165, 0.02, 0.086], [-w / 2 + 0.13 + i * 0.165, 0.13, 0.086], 0.075, 0.006, { n: [0, 0, 1], bevel: 0.002, tone: i % 2 ? [0.14, 0.13, 0.13] : [0.92, 0.62, 0.1] });
  // a card reader, and the lamp over it all
  f.block('hull', [w / 2 + 0.42, 1.18, 0.05], [0.13, 0.2, 0.06], NONE, { bevel: 0.01, tone: 0.5 });
  f.block('glow:red', [w / 2 + 0.42, 1.24, 0.083], [0.07, 0.014, 0.006], NONE, { bevel: 0.002 });
  f.tube('steel', [[0, h + 0.27, 0.1], [0, h + 0.3, 0.1]], 0.09, 14, { tone: 1.2 });
  f.stone('glow:red', [0, h + 0.35, 0.1], [0.13, 0.13, 0.13], NONE, { round: 1, rough: 0, n: 4 });
  f.mark('light', [0, h + 0.28, 0.5], { colour: 'red', power: 5, reach: 8 });
}

// the shell: a tiled ceiling, lino worn along its ways, painted walls and all its rooms
export function wardShell(f, R, { wallsOf, holesOf, between, backing, window }) {
  const { w, d, h } = R;
  const { r, jit, lump } = f;
  f.block('dark', [0, -0.16, 0], [w + 0.7, 0.24, d + 0.7], NONE, { bevel: 0.002, tone: 0.4 });
  const worn = (x, z) => Math.max(Math.exp(-(((z - 0.1) / 0.8) ** 2)), Math.exp(-((x / 0.7) ** 2)));
  for (let i = 0; i < 11; i++) for (let j = 0; j < 5; j++) f.sheet('leafplastic', (u, v) => {
    const [x, z] = [-w / 2 + ((i + u) * w) / 11, -d / 2 + ((j + v) * d) / 5];
    return [x, 0.002 * lump(x * 2, z * 2), z];
  }, 8, 12, { w: 2, d: 3, spread: 0.03, tone: [0.7, 0.76, 0.7], shade: (u, v) => {
    const [x, z] = [-w / 2 + ((i + u) * w) / 11, -d / 2 + ((j + v) * d) / 5];
    return (0.92 + 0.14 * lump(x * 0.7 + 3, z * 0.7)) * (1 - 0.2 * worn(x, z)) * (u < 0.02 || u > 0.98 ? 0.8 : 1);
  } });
  // the line you follow to the lift
  for (const [a, b] of [[7.0, 0.2], [0.1, -6.9]]) for (let k = 0, n = 9; k < n; k++) if (r() < 0.94) f.block('leafplastic', [0.62 + jit(0.004), 0.008, mix(a, b, (k + 0.5) / n)], [0.09, 0.004, Math.abs(b - a) / n - 0.012], NONE, { bevel: 0.001, tone: [1.05, 0.16, 0.13] });
  // outer walls
  for (const [name, [p, ry, W, s]] of Object.entries(wallsOf(R))) f.within(p, [0, ry, 0], () => {
    const holes = holesOf(R, name, s);
    const way = name === 'front' ? [[R.door * s, 0, 1.7, 2.2]] : name === 'back' ? [[R.back.x * s, 0, 1.5, 2.2]] : [];
    const cuts = [...holes, ...way];
    backing(f, W, h, () => h, name === 'front' ? cuts : holes);
    // the paint, in pieces round the windows
    const us = [...new Set([-W / 2, W / 2, ...cuts.flatMap(([u, , a]) => [u - a / 2, u + a / 2])])].sort((a, b) => a - b);
    for (let i = 1; i < us.length; i++) {
      const [a, b] = [us[i - 1], us[i]];
      const hole = cuts.find(([u, , wide]) => Math.abs((a + b) / 2 - u) < wide / 2);
      if (!hole) { face(f, a, b, h); continue; }
      const [, y, , high] = hole;
      const m = (a + b) / 2;
      if (y > 0) {
        f.block('leafplastic', [m, 0.56, 0.006], [b - a, 0.96, 0.022], NONE, { bevel: 0.003, tone: MINT });
        if (y > 1.1) f.block('leafplastic', [m, (1.08 + y) / 2, 0], [b - a, y - 1.08, 0.02], NONE, { bevel: 0.002, tone: CREAM });
        f.block('wood', [m, 1.06, 0.018], [b - a, 0.05, 0.03], NONE, { bevel: 0.006, tone: 1.1 });
        f.block('rubber', [m, 0.05, 0.02], [b - a, 0.1, 0.016], NONE, { bevel: 0.004, tone: 2.2 });
      }
      f.block('leafplastic', [m, (y + high + h) / 2, 0], [b - a, h - y - high, 0.02], NONE, { bevel: 0.002, tone: CREAM });
    }
    for (const q of holes) window(f, q, { tone: 1.5, bars: [2, 1], kind: 'steel' });
    if (name === 'front') { glazed(f, way[0][0], 1.7, 2.2); f.within([way[0][0], 0.004, LOCK.d], [0, Math.PI, 0], () => airlock(f, 'out')); }
    if (name === 'back') f.within([way[0][0], 0, 0], NONE, () => vault(f, 1.5, 2.2));
  });
  // inner walls, their doorways and doors
  for (const part of R.parts) {
    const [x0, z0, x1, z1, ways] = part;
    const l = Math.hypot(x1 - x0, z1 - z0);
    const turn = Math.atan2(z0 - z1, x1 - x0);
    f.within([x0, 0, z0], [0, turn, 0], () => {
      for (const [a, b] of runsOf(part)) {
        f.block('dark', [(a + b) / 2, h / 2 - 0.004, 0], [b - a, h - 0.008, THICK - 0.03], NONE, { bevel: 0.002 });
        const walk = Math.abs(z0) < 1.5 && z0 === z1;
        f.within([0, 0, THICK / 2 - 0.012], NONE, () => face(f, a, b, h, { rail: walk ? z0 < 0 : x0 < 0 && z0 < 0 }));
        f.within([l, 0, -THICK / 2 + 0.012], [0, Math.PI, 0], () => face(f, l - b, l - a, h, { rail: walk ? z0 > 0 : x0 > 0 && z0 < 0 }));
      }
      for (const [u, wide] of ways) {
        frame(f, u, wide, 2.1, h, THICK);
        // hung on the room's side of the wall, its plate on the corridor's
        const k = z0 > 0 ? 1 : -1;
        f.within([u, 0, k * (THICK / 2 + 0.06)], [0, k > 0 ? 0 : Math.PI, 0], () => slider(f, 0, wide, 2.1));
        f.within([u, 0, -k * (THICK / 2 + 0.012)], [0, k > 0 ? Math.PI : 0, 0], () => plate(f, 0, 2.36, 0.012, [[0.3, 0.6, 1], [1.1, 0.4, 0.3], [0.4, 0.9, 0.5], [1.1, 0.8, 0.2]][Math.abs(Math.round(u * 3)) % 4]));
      }
    });
  }
  // the ceiling: tiles in a grid, a few down with the dark over them
  f.block('dark', [0, h + 0.36, 0], [w + 0.9, 0.2, d + 0.9], NONE, { bevel: 0.002, tone: 0.6 });
  const [nx, nz] = [24, 16];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const [x, z] = [-w / 2 + ((i + 0.5) * w) / nx, -d / 2 + ((j + 0.5) * d) / nz];
    const lost = r() < 0.022;
    const at = lost ? [[x + 0.1, h - 0.06, z], [0.1, 0, 0.26 + jit(0.1)]] : [[x, h + 0.012, z], NONE];
    f.block('leafplastic', at[0], [w / nx - 0.02, 0.018, d / nz - 0.02], at[1], { bevel: 0.002, tone: CREAM.map((v, c) => v * (0.94 + jit(0.05)) * (lump(x * 0.9, z * 0.9 + 7) > 0.35 ? [0.93, 0.85, 0.7][c] : 1)) });
  }
  for (let i = 0; i <= nx; i++) f.block('leafplastic', [-w / 2 + (i * w) / nx, h + 0.004, 0], [0.024, 0.02, d], NONE, { bevel: 0.002, tone: 1.2 });
  for (let j = 0; j <= nz; j++) f.block('leafplastic', [0, h + 0.004, -d / 2 + (j * d) / nz], [w, 0.02, 0.024], NONE, { bevel: 0.002, tone: 1.2 });
}

// a strip light flat on the ceiling
const strip = (f, x, z, h, turn = 0, dead = false) => f.within([x, h - 0.03, z], [0, turn, 0], () => tubes(f, NONE, [T, 0, 0], 1.3, dead ? { dead: true, guard: false } : { colour: 'tube', power: 7.5, reach: 11, guard: false, lamp: next(f), what: 'strip light' }));
// two upright posts of a frame on wheels, and rungs between
const bars = (f, pts, rad = 0.011, tone = 2) => f.tube('steel', pts, rad, 7, { tone });
const wheel = (f, x, z, rad = 0.05) => (f.tube('rubber', [[x - 0.014, rad, z], [x + 0.014, rad, z]], rad, 12), f.tube('steel', [[x, rad, z], [x, 2.6 * rad, z]], 0.01, 6, { tone: 1.8 }));
// a sheet drawn over a bed w wide from z a to b at height y
function linen(f, w, y, a, b, tone, fold = 0.16) {
  const { lump } = f;
  f.sheet('cloth', (u, v) => {
    const s = (u - 0.5) * (w + 2 * fold);
    const over = Math.max(0, Math.abs(s) - w / 2);
    const [x, z] = [Math.sign(s) * Math.min(Math.abs(s), w / 2 + 0.015), mix(a, b, v)];
    return [x, y - over + 0.018 * lump(s * 5 + 2, z * 4) + 0.01 * Math.sin(z * 13 + s * 6), z];
  }, 18, 18, { w, d: b - a, tone, flip: b < a });
}
// glassware on a bench at height y between x0 and x1
function glass(f, x0, x1, y, z, n) {
  const { r, jit } = f;
  for (let i = 0; i < n; i++) {
    const [x, q, s] = [mix(x0, x1, (i + 0.5) / n) + jit(0.03), z + jit(0.07), 0.6 + 0.7 * r()];
    const tone = [[1.5, 0.72, 0.3], [0.5, 1.2, 1.1], [1.6, 1.7, 1.6], [0.5, 0.75, 1.4], [1.2, 1.5, 0.5]][Math.floor(r() * 5)];
    const kind = Math.floor(r() * 3);
    if (kind === 0) f.tube('china', [[x, y, q], [x, y + 0.02, q], [x, y + 0.1 * s, q], [x, y + 0.16 * s, q], [x, y + 0.19 * s, q]], [0.055 * s, 0.06 * s, 0.028 * s, 0.018, 0.022], 14, { tone });
    if (kind === 1) f.tube('china', [[x, y, q], [x, y + 0.13 * s, q], [x, y + 0.15 * s, q], [x, y + 0.18 * s, q]], [0.034, 0.034, 0.016, 0.018], 12, { tone });
    if (kind === 2) (f.block('wood', [x, y + 0.035, q], [0.15, 0.07, 0.05], NONE, { bevel: 0.004, tone: 1.3 }), [-0.05, -0.017, 0.017, 0.05].forEach((a) => f.tube('china', [[x + a, y + 0.03, q], [x + a, y + 0.13 + 0.02 * r(), q]], 0.009, 8, { tone })));
  }
}

// what is in it
export const WARD = {
  // four moulded seats on one beam
  seats(f) {
    const { jit } = f;
    const tone = [0.36, 0.56, 0.52];
    f.block('steel', [0, 0.36, 0], [1.9, 0.05, 0.07], NONE, { bevel: 0.008, tone: 1.2 });
    for (const k of [-0.7, 0.7]) {
      f.block('steel', [k, 0.19, 0], [0.05, 0.34, 0.05], NONE, { bevel: 0.008, tone: 1.2 });
      f.block('steel', [k, 0.02, 0], [0.06, 0.04, 0.5], NONE, { bevel: 0.01, tone: 1.2 });
    }
    for (let i = 0; i < 4; i++) f.within([-0.72 + i * 0.48, 0.4, 0], [0, 0, 0], () => {
      const t = tone.map((v) => v * (1 + jit(0.12)));
      const line = (v) => (v < 0.5 ? [0.02 - 0.05 * Math.sin(v * 2 * Math.PI), 0.24 - v * 0.84] : [0.02 + (v - 0.5) * 0.86, -0.18 - 0.1 * (v - 0.5)]);
      for (const s of [0, 1]) f.sheet('leafplastic', (u, v) => {
        const [y, z] = line(v);
        const c = (2 * u - 1) ** 2;
        return [(u - 0.5) * (0.45 - 0.06 * v), y + 0.035 * c * (v < 0.5 ? 1 : 0) - s * 0.014, z + 0.05 * c * (v < 0.5 ? 0 : 1) - s * 0.008];
      }, 10, 16, { w: 0.45, d: 0.9, tone: t, flip: s === 0 });
    });
  },
  // the pigeonholes shoes were left in
  shoes(f) {
    const { r, jit } = f;
    const [w, h, d] = [1.3, 1.02, 0.34];
    f.block('wood', [0, h / 2, -d / 2 + 0.01], [w, h, 0.02], NONE, { bevel: 0.004, tone: 0.9 });
    for (let i = 0; i <= 5; i++) f.block('wood', [-w / 2 + (i * w) / 5, h / 2, 0], [0.022, h, d], NONE, { bevel: 0.004, tone: 1.2 });
    for (let j = 0; j <= 4; j++) f.block('wood', [0, 0.02 + (j * (h - 0.04)) / 4, 0], [w + 0.03, 0.024, d + 0.01], NONE, { bevel: 0.004, tone: 1.25 });
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) if (r() < 0.62) for (const k of [-1, 1]) f.within([-w / 2 + ((i + 0.5) * w) / 5 + k * 0.05, 0.036 + (j * (h - 0.04)) / 4, 0.03 + jit(0.03)], [0, jit(0.12), 0], () => {
      const t = [[0.34, 0.5, 0.42], [0.5, 0.36, 0.3], [0.2, 0.22, 0.25]][(i + j) % 3];
      f.block('leafplastic', [0, 0.012, 0], [0.078, 0.02, 0.23], NONE, { bevel: 0.008, tone: t });
      f.sheet('leafplastic', (u, v) => [0.042 * -Math.cos(u * Math.PI), 0.02 + 0.05 * Math.sin(u * Math.PI), -0.01 + 0.1 * v], 8, 3, { w: 0.1, d: 0.1, tone: t });
    });
    f.block('cloth', [0.36, h + 0.05, 0], [0.3, 0.09, 0.22], [0, 0.2, 0], { bevel: 0.03, tone: [0.5, 0.52, 0.48] });
  },
  // a bed on wheels with rails, a made or thrown back sheet, a rail round it from the ceiling and its curtain, and a drip on its stand
  hbed(f, { roof, made = true, shut = 0.35, side = 1, drip = false }) {
    const { jit } = f;
    const [w, l] = [0.88, 1.98];
    for (const x of [-0.36, 0.36]) for (const z of [-0.8, 0.8]) wheel(f, x, z, 0.06);
    for (const x of [-0.4, 0.4]) f.block('steel', [x, 0.34, 0], [0.05, 0.07, l - 0.1], NONE, { bevel: 0.01, tone: 1.7 });
    for (const z of [-0.8, 0, 0.8]) f.block('steel', [0, 0.32, z], [0.76, 0.05, 0.05], NONE, { bevel: 0.01, tone: 1.6 });
    // the ends, moulded boards in steel hoops
    for (const [z, h] of [[-l / 2, 0.98], [l / 2, 0.8]]) {
      bars(f, [[-0.43, 0.2, z], [-0.43, h - 0.08, z], [-0.36, h, z], [0.36, h, z], [0.43, h - 0.08, z], [0.43, 0.2, z]], 0.017);
      f.block('leafplastic', [0, 0.36 + (h - 0.36) / 2, z], [0.78, h - 0.42, 0.024], NONE, { bevel: 0.01, tone: [0.95, 0.86, 0.68] });
    }
    f.block('cloth', [0, 0.47, 0.01], [w, 0.17, l - 0.08], NONE, { bevel: 0.05, wear: 0.012, tone: [0.98, 1.0, 0.98] });
    f.stone('cloth', [0.02 + jit(0.04), 0.6, -0.76], [0.56, 0.13, 0.34], [0.08, jit(0.12), 0], { round: 0.75, rough: 0.03, n: 7, tone: [1.12, 1.14, 1.12] });
    if (made) {
      linen(f, w, 0.575, -0.46, 0.93, [0.92, 0.98, 0.98]);
      linen(f, w - 0.02, 0.587, -0.12, 0.94, [0.42, 0.56, 0.58], 0.24);
    } else {
      linen(f, w, 0.572, 0.1, 0.93, [0.92, 0.98, 0.98], 0.06);
      for (let i = 0; i < 4; i++) f.stone('cloth', [-0.2 + i * 0.16, 0.61, 0.42 + jit(0.1)], [0.3, 0.12, 0.44], [jit(0.2), jit(0.9), jit(0.2)], { round: 0.6, rough: 0.09, n: 6, tone: [0.42, 0.56, 0.58] });
    }
    // rails folded up at one side, down at the other
    for (const [k, y] of [[side, 0.86], [-side, 0.5]]) {
      bars(f, [[k * 0.47, y - 0.28, -0.42], [k * 0.47, y, -0.4], [k * 0.47, y, 0.4], [k * 0.47, y - 0.28, 0.42]], 0.012);
      for (let i = 0; i < 5; i++) bars(f, [[k * 0.47, y - 0.24, -0.3 + i * 0.15], [k * 0.47, y, -0.3 + i * 0.15]], 0.006);
    }
    // the chart at its foot
    f.block('steel', [0.1, 0.62, l / 2 + 0.03], [0.24, 0.32, 0.012], [-0.08, 0, 0], { bevel: 0.004, tone: 1.6 });
    f.block('paint', [0.1, 0.61, l / 2 + 0.039], [0.2, 0.26, 0.004], [-0.08, 0, 0], { bevel: 0.001, tone: [1.05, 1.05, 1] });
    // the rail on its rods, and the curtain on it
    const [cx, z0, z1, y] = [side * 0.82, -1.0, 1.25, 2.12];
    bars(f, [[cx, y, z0], [cx, y, z1 - 0.25], [cx - side * 0.07, y, z1 - 0.07], [cx - side * 0.25, y, z1], [-side * 0.5, y, z1]], 0.012);
    for (const [a, b] of [[cx, z0 + 0.1], [cx, 0.4], [-side * 0.3, z1]]) bars(f, [[a, y, b], [a, roof, b]], 0.007);
    const long = (z1 - z0 - 0.3) * shut + 0.22;
    for (const s of [0, 1]) f.sheet('cloth', (u, v) => [cx + side * (0.035 * Math.sin(u * long * 40) + (s ? 0.004 : 0)) * (0.6 + 0.4 * v), y - 0.02 - v * 1.72, z0 + 0.04 + u * long], 56, 8, { w: 2, d: 1.7, tone: [0.78, 0.92, 0.86], flip: Boolean(s) !== side > 0, shade: (u) => 0.8 + 0.2 * Math.sin(u * long * 40) });
    if (drip) f.within([-side * 0.68, 0, -0.72], NONE, () => {
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; bars(f, [[0, 0.09, 0], [0.24 * Math.sin(a), 0.06, 0.24 * Math.cos(a)]], 0.01); f.stone('rubber', [0.24 * Math.sin(a), 0.03, 0.24 * Math.cos(a)], [0.05, 0.06, 0.05], NONE, { round: 1, n: 2 }); }
      bars(f, [[0, 0.08, 0], [0, 1.86, 0]], 0.012);
      bars(f, [[-0.13, 1.9, 0], [-0.1, 1.86, 0], [0.1, 1.86, 0], [0.13, 1.9, 0]], 0.007);
      f.within([0.11, 1.68, 0], [0, 0.3, 0], () => f.block('china', [0, 0, 0], [0.12, 0.22, 0.045], NONE, { bevel: 0.03, tone: [2.4, 2.2, 1.9] }));
      f.tube('china', [[0.11, 1.57, 0], [0.12, 1.3, 0.03], [0.05, 0.9, 0.12], [side * 0.3, 0.72, 0.24]], 0.004, 5, { cap: false, tone: 2.4 });
    });
  },
  // a stretcher on wheels against a wall
  gurney(f) {
    for (const x of [-0.24, 0.24]) for (const z of [-0.72, 0.72]) wheel(f, x, z, 0.08);
    for (const x of [-0.24, 0.24]) bars(f, [[x, 0.22, -0.72], [x, 0.24, 0.72]], 0.014);
    for (const k of [-1, 1]) for (const x of [-0.24, 0.24]) bars(f, [[x, 0.24, k * 0.6], [x, 0.76, -k * 0.5]], 0.013);
    bars(f, [[-0.3, 0.78, -0.95], [0.3, 0.78, -0.95], [0.3, 0.78, 0.95], [-0.3, 0.78, 0.95], [-0.3, 0.78, -0.95]], 0.016);
    f.block('cloth', [0, 0.84, 0], [0.54, 0.09, 1.84], NONE, { bevel: 0.035, wear: 0.01, tone: [0.2, 0.22, 0.24] });
    linen(f, 0.55, 0.895, -0.3, 0.94, [0.98, 1.02, 1.0], 0.2);
    for (const z of [-0.35, 0.3]) f.block('leafwood', [0, 0.9, z], [0.58, 0.012, 0.045], NONE, { bevel: 0.004, tone: 0.7 });
  },
  wheelchair(f) {
    for (const k of [-1, 1]) {
      f.tube('rubber', Array.from({ length: 25 }, (_, i) => [k * 0.29, 0.31 + 0.3 * Math.sin((i / 24) * TAU), -0.12 + 0.3 * Math.cos((i / 24) * TAU)]), 0.014, 6, { cap: false, tone: 1.4 });
      f.tube('steel', Array.from({ length: 25 }, (_, i) => [k * 0.32, 0.31 + 0.25 * Math.sin((i / 24) * TAU), -0.12 + 0.25 * Math.cos((i / 24) * TAU)]), 0.007, 5, { cap: false, tone: 2 });
      for (let i = 0; i < 10; i++) f.tube('steel', [[k * 0.28, 0.31, -0.12], [k * 0.29, 0.31 + 0.29 * Math.sin((i / 10) * TAU), -0.12 + 0.29 * Math.cos((i / 10) * TAU)]], 0.0025, 4, { tone: 2 });
      wheel(f, k * 0.24, 0.32, 0.07);
      bars(f, [[k * 0.24, 0.16, 0.32], [k * 0.24, 0.66, 0.3], [k * 0.24, 0.68, 0.24], [k * 0.24, 0.68, -0.2]], 0.012);
      bars(f, [[k * 0.24, 0.3, -0.2], [k * 0.24, 0.92, -0.26], [k * 0.24, 0.95, -0.38]], 0.012);
      f.tube('rubber', [[k * 0.24, 0.95, -0.3], [k * 0.24, 0.955, -0.4]], 0.018, 8);
      f.block('leafplastic', [k * 0.24, 0.7, 0.03], [0.05, 0.03, 0.28], NONE, { bevel: 0.01, tone: 0.25 });
      bars(f, [[k * 0.2, 0.42, 0.28], [k * 0.18, 0.14, 0.46]], 0.011);
      f.block('steel', [k * 0.12, 0.12, 0.5], [0.15, 0.012, 0.17], [-0.2, 0, 0], { bevel: 0.004, tone: 1.6 });
    }
    f.block('cloth', [0, 0.45, 0.05], [0.46, 0.05, 0.44], NONE, { bevel: 0.02, tone: [0.16, 0.24, 0.3] });
    f.block('cloth', [0, 0.72, -0.235], [0.46, 0.42, 0.03], [-0.1, 0, 0], { bevel: 0.012, tone: [0.16, 0.24, 0.3] });
  },
  // a laboratory bench: drawers, a black top, a sink, a microscope, glass, and bottles on the shelf over it
  labbench(f, { sink = false, scope = true, wall = true, n = 0 }) {
    const { r, jit } = f;
    const [w, d] = [2.4, 0.78];
    f.block('leafplastic', [0, 0.45, -0.02], [w - 0.04, 0.78, d - 0.1], NONE, { bevel: 0.006, tone: WHITE });
    f.block('rubber', [0, 0.04, -0.03], [w - 0.1, 0.08, d - 0.16], NONE, { bevel: 0.004 });
    f.block('rubber', [0, 0.875, 0], [w, 0.045, d], NONE, { bevel: 0.01, tone: 1.8 });
    for (let i = 0; i < 4; i++) {
      const x = -w / 2 + 0.32 + i * 0.587;
      const rows = i % 2 ? [[0.24, 0.32], [0.6, 0.34]] : [[0.18, 0.18], [0.39, 0.18], [0.6, 0.18], [0.77, 0.11]];
      for (const [y, h] of rows) {
        const out = r() < 0.1 ? 0.09 : 0;
        f.block('leafplastic', [x, y, d / 2 - 0.055 + out], [0.55, h - 0.015, 0.022], NONE, { bevel: 0.005, tone: [0.86, 0.95, 0.98] });
        bars(f, [[x - 0.09, y + h / 2 - 0.045, d / 2 - 0.045 + out], [x - 0.08, y + h / 2 - 0.045, d / 2 - 0.015 + out], [x + 0.08, y + h / 2 - 0.045, d / 2 - 0.015 + out], [x + 0.09, y + h / 2 - 0.045, d / 2 - 0.045 + out]], 0.006);
      }
    }
    if (wall) {
      for (const y of [1.32, 1.68]) {
        f.block('leafplastic', [0, y, -0.26], [w, 0.025, 0.24], NONE, { bevel: 0.004, tone: WHITE });
        glass(f, -w / 2 + 0.1, w / 2 - 0.1, y + 0.013, -0.27, 13);
      }
      for (const x of [-w / 2 + 0.02, 0, w / 2 - 0.02]) f.block('steel', [x, 1.32, -0.36], [0.03, 0.86, 0.03], NONE, { bevel: 0.004, tone: 1.6 });
    }
    glass(f, -0.35, 0.55, 0.9, -0.1, 6);
    if (sink) {
      f.block('steel', [0.85, 0.892, 0], [0.5, 0.012, 0.42], NONE, { bevel: 0.004, tone: 1.9 });
      f.block('void', [0.85, 0.9, 0.01], [0.4, 0.006, 0.32], NONE, { bevel: 0.002 });
      bars(f, [[0.85, 0.9, -0.24], [0.85, 1.16, -0.24], [0.85, 1.21, -0.18], [0.85, 1.19, -0.06], [0.85, 1.13, -0.05]], 0.012);
      for (const k of [-0.09, 0.09]) f.tube('steel', [[0.85 + k, 0.9, -0.24], [0.85 + k, 0.97, -0.24], [0.85 + k, 0.98, -0.24]], [0.012, 0.012, 0.026], 8, { tone: 2 });
    }
    if (scope) f.within([-0.78, 0.898, 0.06], [0, 0.25 + jit(0.3), 0], () => {
      f.block('hull', [0, 0.02, 0], [0.17, 0.04, 0.24], NONE, { bevel: 0.012, tone: 0.9 });
      f.sweep('hull', [[0, 0.04, -0.09], [0, 0.2, -0.1], [0, 0.31, -0.06], [0, 0.34, 0.02]], 0.05, 0.06, [1, 0, 0], { tone: 0.95 });
      f.block('iron', [0, 0.13, 0.03], [0.15, 0.014, 0.14], NONE, { bevel: 0.004 });
      f.tube('hull', [[0, 0.24, 0.035], [0, 0.32, 0.035]], 0.03, 12, { tone: 0.85 });
      for (const a of [-0.35, 0.05, 0.45]) f.tube('steel', [[0.02 * a, 0.24, 0.035], [0.08 * a, 0.17, 0.045]], 0.011, 8, { tone: 2 });
      for (const k of [-1, 1]) f.tube('iron', [[k * 0.022, 0.33, 0.03], [k * 0.032, 0.44, -0.05]], 0.015, 10, { tone: 1.3 });
      for (const k of [-1, 1]) f.tube('steel', [[k * 0.035, 0.1, -0.09], [k * 0.075, 0.1, -0.09]], 0.026, 12, { tone: 1.8 });
    });
    else f.within([-0.8, 0.9, -0.02], NONE, () => {
      crt(f, [0, 0, 0], 0.1 + jit(0.2), 0.62, n % 2 ? 'screen' : 'dead');
      keys(f, [0.04, 0.002, 0.25], 0.1);
    });
  },
  // a fume hood: its cabinet, a sash half down, a pale light and a pipe to the ceiling
  hood(f, { roof }) {
    const [w, d] = [1.4, 0.82];
    f.block('leafplastic', [0, 0.42, 0], [w, 0.8, d - 0.06], NONE, { bevel: 0.008, tone: [0.86, 0.95, 0.98] });
    f.block('rubber', [0, 0.85, 0], [w, 0.05, d], NONE, { bevel: 0.01, tone: 1.8 });
    for (const k of [-1, 1]) f.block('leafplastic', [k * (w / 2 - 0.045), 1.5, -0.03], [0.09, 1.25, d - 0.08], NONE, { bevel: 0.008, tone: WHITE });
    f.block('leafplastic', [0, 1.5, -d / 2 + 0.03], [w - 0.1, 1.25, 0.03], NONE, { bevel: 0.004, tone: 0.8 });
    f.block('leafplastic', [0, 2.18, -0.03], [w, 0.16, d - 0.08], NONE, { bevel: 0.01, tone: WHITE });
    f.block('steel', [0, 1.52, d / 2 - 0.1], [w - 0.18, 0.05, 0.03], NONE, { bevel: 0.006, tone: 1.8 });
    f.within([0, 1.82, d / 2 - 0.1], NONE, () => f.pane('dead', [[-w / 2 + 0.1, -0.28], [w / 2 - 0.1, -0.28], [w / 2 - 0.1, 0.28], [-w / 2 + 0.1, 0.28]]));
    f.block('glow:tube', [0, 2.08, -0.05], [w - 0.4, 0.02, 0.06], NONE, { bevel: 0.004 });
    glass(f, -0.5, 0.5, 0.876, -0.1, 7);
    bars(f, [[-0.45, 0.88, -0.24], [-0.45, 1.4, -0.24]], 0.007);
    f.tube('steel', [[0.2, 2.26, -0.08], [0.2, roof, -0.08]], 0.13, 18, { cap: false, tone: 1.5 });
    f.tube('steel', [[0.2, 2.34, -0.08], [0.2, 2.38, -0.08]], 0.145, 18, { tone: 1.7 });
    for (let i = 0; i < 4; i++) f.stone('brass', [-0.4 + i * 0.12, 0.72, d / 2 - 0.02], [0.035, 0.035, 0.03], NONE, { round: 1, n: 2 });
  },
  // the operating table under its many-eyed lamp
  theatre(f, { roof }) {
    f.block('steel', [0, 0.05, 0], [0.5, 0.1, 0.8], NONE, { bevel: 0.03, tone: 1.4 });
    f.tube('steel', [[0, 0.1, 0], [0, 0.3, 0], [0, 0.32, 0], [0, 0.72, 0]], [0.14, 0.14, 0.1, 0.1], 18, { tone: 1.8 });
    f.block('steel', [0, 0.75, 0], [0.5, 0.06, 1.9], NONE, { bevel: 0.01, tone: 1.6 });
    for (const [z, l, a] of [[-0.78, 0.32, 0.12], [-0.12, 0.9, 0], [0.66, 0.58, 0]]) f.block('cloth', [0, 0.82 + 0.04 * a, z], [0.54, 0.09, l], [a, 0, 0], { bevel: 0.03, tone: [0.12, 0.15, 0.16] });
    linen(f, 0.55, 0.875, -0.5, 0.9, [0.36, 0.62, 0.56], 0.26);
    for (const k of [-1, 1]) f.within([k * 0.36, 0.8, -0.4], [0, k * 0.5, 0], () => f.block('cloth', [k * 0.14, 0, 0], [0.4, 0.05, 0.13], NONE, { bevel: 0.02, tone: [0.12, 0.15, 0.16] }));
    // the lamp on its arm
    const at = [0.05, 1.98, -0.1];
    f.tube('leafplastic', [[0.05, roof, 0.5], [0.05, roof - 0.05, 0.5], [0.05, roof - 0.09, 0.5]], [0.16, 0.15, 0.06], 18, { tone: WHITE });
    f.tube('leafplastic', [[0.05, roof - 0.06, 0.5], [0.05, roof - 0.3, 0.5], [0.05, roof - 0.36, 0.42], [0.05, 2.44, 0], [0.05, 2.36, -0.08], [0.05, 2.12, -0.1]], 0.03, 10, { tone: WHITE });
    f.within(at, [0.12, 0, 0.06], () => {
      f.tube('leafplastic', [[0, 0.14, 0], [0, 0.12, 0], [0, 0.05, 0], [0, -0.02, 0], [0, -0.03, 0]], [0.1, 0.24, 0.42, 0.46, 0.42], 30, { tone: WHITE });
      const no = next(f);
      for (let i = 0; i < 7; i++) {
        const [a, q] = i ? [(i / 6) * TAU, 0.27] : [0, 0];
        const [x, z] = [q * Math.sin(a), q * Math.cos(a)];
        f.tube('steel', [[x, -0.02, z], [x, -0.045, z]], 0.115, 16, { tone: 2 });
        f.tube(`glow:tube${no}`, [[x, -0.044, z], [x, -0.05, z]], 0.092, 16);
      }
      f.mark('light', [0, -0.2, 0], { colour: 'tube', power: 8, reach: 9, lamp: no, what: 'strip light' });
      bars(f, [[0, -0.03, 0], [0, -0.16, 0]], 0.018);
    });
  },
  // a trolley with a tray of instruments
  trolley(f) {
    const { r, jit } = f;
    for (const x of [-0.3, 0.3]) for (const z of [-0.18, 0.18]) (wheel(f, x, z, 0.045), bars(f, [[x, 0.11, z], [x, 0.9, z]], 0.011));
    for (const y of [0.24, 0.82]) {
      f.block('steel', [0, y, 0], [0.64, 0.014, 0.4], NONE, { bevel: 0.004, tone: 2 });
      bars(f, [[-0.31, y + 0.05, -0.19], [0.31, y + 0.05, -0.19], [0.31, y + 0.05, 0.19], [-0.31, y + 0.05, 0.19], [-0.31, y + 0.05, -0.19]], 0.007);
    }
    f.block('cloth', [-0.06, 0.832, 0.02], [0.4, 0.008, 0.28], [0, 0.06, 0], { bevel: 0.003, tone: [0.36, 0.62, 0.56] });
    for (let i = 0; i < 9; i++) f.within([-0.22 + i * 0.04, 0.842, 0.02 + jit(0.02)], [0, jit(0.12), 0], () => {
      bars(f, [[0, 0, -0.08], [0, 0.003, 0], [0.004, 0, 0.07 + 0.03 * r()]], 0.0035, 2.4);
      if (i % 3 === 0) for (const k of [-1, 1]) f.tube('steel', Array.from({ length: 9 }, (_, j) => [k * 0.013 + 0.011 * Math.cos((j / 8) * TAU), 0.002, -0.095 + 0.014 * Math.sin((j / 8) * TAU)]), 0.0028, 4, { cap: false, tone: 2.4 });
    });
    f.tube('steel', [[0.23, 0.83, 0], [0.23, 0.85, 0], [0.23, 0.89, 0], [0.23, 0.895, 0]], [0.05, 0.075, 0.085, 0.078], 18, { tone: 2.2, capTone: 0.6 });
    glass(f, -0.24, 0.24, 0.25, 0, 5);
  },
  // a steel desk with a screen, papers and a rack of files
  clerk(f) {
    const { jit } = f;
    f.block('hull', [0, 0.735, 0], [1.4, 0.035, 0.7], NONE, { bevel: 0.01, tone: [0.72, 0.76, 0.74] });
    for (const k of [-1, 1]) f.block('hull', [k * 0.68, 0.36, 0], [0.03, 0.72, 0.66], NONE, { bevel: 0.006, tone: 0.7 });
    f.block('hull', [0, 0.45, -0.32], [1.34, 0.52, 0.02], NONE, { bevel: 0.004, tone: 0.72 });
    f.block('hull', [0.46, 0.37, 0], [0.42, 0.68, 0.62], NONE, { bevel: 0.008, tone: 0.78 });
    for (let i = 0; i < 3; i++) (f.block('hull', [0.46, 0.16 + i * 0.215, 0.315], [0.38, 0.2, 0.016], NONE, { bevel: 0.006, tone: 0.86 }), f.block('steel', [0.46, 0.21 + i * 0.215, 0.33], [0.12, 0.018, 0.02], NONE, { bevel: 0.004, tone: 2 }));
    crt(f, [-0.32, 0.752, -0.14], 0.12, 0.7, 'screen');
    keys(f, [-0.28, 0.755, 0.18], 0.08);
    for (let i = 0; i < 6; i++) f.block('paint', [0.22 + jit(0.12), 0.755 + i * 0.002, 0.12 + jit(0.08)], [0.21, 0.0018, 0.295], [0, jit(0.4), 0], { bevel: 0.0005, tone: i % 3 ? [1.1, 1.1, 1.04] : [0.86, 1.0, 1.05] });
    for (let i = 0; i < 7; i++) f.block('leafplastic', [0.28 + i * 0.052, 0.9, -0.2], [0.046, 0.29, 0.24], [0, 0, i === 6 ? -0.14 : 0], { bevel: 0.005, tone: [[0.3, 0.42, 0.6], [0.7, 0.3, 0.26], [0.8, 0.8, 0.74]][i % 3] });
  },
  // a monitor on a wheeled stand, its trace still running
  monitor(f, { live = true }) {
    for (const x of [-0.18, 0.18]) for (const z of [-0.16, 0.16]) wheel(f, x, z, 0.04);
    f.block('hull', [0, 0.13, 0], [0.42, 0.04, 0.38], NONE, { bevel: 0.01, tone: 0.9 });
    bars(f, [[0, 0.14, -0.1], [0, 1.02, -0.1]], 0.024);
    f.block('hull', [0, 0.62, 0], [0.4, 0.2, 0.34], NONE, { bevel: 0.02, tone: 0.8 });
    for (let i = 0; i < 5; i++) f.tube('rubber', [[-0.14 + i * 0.07, 0.6, 0.17], [-0.14 + i * 0.07, 0.6, 0.19]], 0.018, 10, { tone: 1.6 });
    crt(f, [0, 1.02, -0.04], 0, 0.6, live ? 'screen' : 'dead');
    f.tube('rubber', [[0.16, 0.6, 0.18], [0.24, 0.42, 0.26], [0.3, 0.3, 0.1], [0.24, 0.2, -0.1]], 0.007, 5, { cap: false });
  },
};

// its lights, the notices on its walls and the small things people left
export function wardDress(f, { R }) {
  const { h } = R;
  const { r, jit } = f;
  for (const [x, z, turn] of [[-1.6, 4.4, 0], [-7.4, 0.1, 0], [7.4, 0.1, 0], [-8.1, 4.6, 0], [8.1, 4.6, 0], [-6.3, -4.3, 0]]) strip(f, x, z, h, turn);
  for (const [x, z] of [[2.2, 4.4], [-3.6, 0.1], [3.6, 0.1], [-9.6, -4.3], [-3, -4.3], [9.4, -4.4], [0, -3.2]]) strip(f, x, z, h, x === 0 ? T : 0, true);
  const wall = (p, ry, fn) => f.within(p, [0, ry, 0], fn);
  // a board of notices by the counter
  wall([-5.1, 1.62, 5.9], T, () => {
    f.block('cloth', [0, 0, 0.012], [1.5, 0.9, 0.02], NONE, { bevel: 0.003, tone: [0.36, 0.5, 0.42] });
    for (const k of [-1, 1]) (f.block('steel', [k * 0.76, 0, 0.018], [0.03, 0.96, 0.035], NONE, { bevel: 0.004, tone: 1.8 }), f.block('steel', [0, k * 0.46, 0.018], [1.55, 0.03, 0.035], NONE, { bevel: 0.004, tone: 1.8 }));
    for (let i = 0; i < 11; i++) {
      const [x, y, a] = [-0.6 + (i % 5) * 0.3 + jit(0.04), 0.22 - Math.floor(i / 5) * 0.32 + jit(0.03), jit(0.06)];
      f.within([x, y, 0.026], [0, 0, a], () => {
        f.block('paint', NONE, [0.21, 0.27, 0.003], NONE, { bevel: 0.001, tone: [[1.1, 1.1, 1.05], [1.05, 1.0, 0.8], [0.85, 1.0, 1.05]][i % 3] });
        for (let j = 0; j < 5; j++) f.block('rubber', [jit(0.01), 0.08 - j * 0.04, 0.002], [0.15 - 0.05 * r(), 0.008, 0.002], NONE, { bevel: 0.0005 });
        f.stone('red', [0, 0.12, 0.005], [0.014, 0.014, 0.01], NONE, { round: 1, n: 2, tone: 1.8 });
      });
    }
  });
  // round clocks, both stopped at the same time
  for (const [p, ry] of [[[-0.0, 2.52, -1.02], 0], [[5.1, 2.3, 3.4], -T]]) if (p[0]) wall(p, ry, () => {
    f.tube('leafplastic', [[0, 0, 0], [0, 0, 0.04], [0, 0, 0.05]], [0.19, 0.19, 0.17], 28, { tone: WHITE });
    for (let i = 0; i < 12; i++) f.block('rubber', [0.14 * Math.sin((i / 12) * TAU), 0.14 * Math.cos((i / 12) * TAU), 0.052], [0.008, i % 3 ? 0.02 : 0.034, 0.003], [0, 0, (-i / 12) * TAU], { bevel: 0.0008 });
    for (const [a, l] of [[1.9, 0.08], [4.4, 0.125]]) f.block('rubber', [(l / 2) * Math.sin(a), (l / 2) * Math.cos(a), 0.056], [0.009, l, 0.003], [0, 0, -a], { bevel: 0.001 });
  });
  // an extinguisher in the corridor and one in the lobby
  for (const [x, z] of [[-1.9, -0.92], [4.98, 1.62]]) f.within([x, 0, z], NONE, () => {
    f.tube('red', [[0, 0.02, 0], [0, 0.05, 0], [0, 0.42, 0], [0, 0.5, 0], [0, 0.52, 0]], [0.07, 0.08, 0.08, 0.04, 0.03], 18, { tone: 1.7 });
    f.block('iron', [0, 0.56, 0.02], [0.03, 0.05, 0.13], NONE, { bevel: 0.006 });
    f.tube('rubber', [[0, 0.52, 0.03], [0.09, 0.46, 0.07], [0.1, 0.2, 0.06]], 0.012, 6);
    f.block('leafplastic', [0, 0.27, 0.08], [0.09, 0.14, 0.004], NONE, { bevel: 0.001, tone: WHITE });
  });
  // films left on their lit box in the examination room, and the sight chart
  wall([-10.98, 1.62, 3.4], T, () => {
    f.block('hull', [0, 0, 0.04], [1.24, 0.62, 0.08], NONE, { bevel: 0.012, tone: 0.95 });
    f.block('glow:tube', [0, 0, 0.082], [1.14, 0.52, 0.004], NONE, { bevel: 0.001 });
    for (const x of [-0.3, 0.24]) f.within([x, 0.02, 0.088], [0, 0, jit(0.04)], () => {
      f.block('void', NONE, [0.38, 0.46, 0.003], NONE, { bevel: 0.0008 });
      f.tube('bone', [[0, -0.17, 0.003], [0.004, 0, 0.003], [0, 0.17, 0.003]], 0.009, 5, { tone: 1.5 });
      for (let i = 0; i < 6; i++) for (const k of [-1, 1]) f.tube('bone', Array.from({ length: 6 }, (_, j) => [k * (0.012 + 0.1 * Math.sin((j / 5) * 2.2)), 0.13 - i * 0.045 - 0.05 * (j / 5), 0.003]), 0.0035, 4, { cap: false, tone: 1.3 });
    });
  });
  // the glazed tiles of the theatre
  for (const [p, ry, a, b] of [[[1.6, 0, 0], T, 1.12, 7.48], [[0, 0, -7.46], 0, 1.6, 10.96]]) wall(p, ry, () => {
    const n = Math.round((b - a) / 0.3);
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) f.block('china', [a + ((i + 0.5) * (b - a)) / n, 1.24 + j * 0.3, 0.012], [(b - a) / n - 0.006, 0.292, 0.012], NONE, { bevel: 0.003, tone: [1.9, 1.7, 1.75].map((v) => v * (1 + jit(0.08))) });
  });
  // papers blown along the corridor, and a chart dropped by the lift's door
  for (let i = 0; i < 22; i++) f.block('paint', [jit(9), 0.008 + 0.0006 * i, 0.1 + jit(0.95)], [0.21, 0.002, 0.295], [jit(0.03), r() * 6, jit(0.03)], { bevel: 0.0006, tone: i % 4 ? [1.1, 1.1, 1.04] : [0.86, 1.0, 1.05] });
}
