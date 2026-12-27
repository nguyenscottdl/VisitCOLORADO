// The manor's furniture, each piece standing at the origin and facing +z: chairs, tables, beds of cushions, instruments, armour, trophies, the throne and the stage

import { figure } from './forecourt.js';
import { ring } from './halls.js';
import { FLAT, GILT, TAU, mix, tint, candelabrum, candle, outline, point } from './manorkit.js';

const T = Math.PI / 2;
// a turned post from y0 to y1, its radii along it
const turned = (f, kind, [x, y0, z], y1, rad, o = {}) => f.tube(kind, rad.map((_, i) => [x, mix(y0, y1, i / (rad.length - 1)), z]), rad, o.sides ?? 8, { tone: o.tone ?? 0.8 });
// a bowed leg from (x, y, z) down to the floor, its knee out
const cabriole = (f, x, y, z, out = 0.05, o = {}) => f.tube(o.kind ?? 'dark', [[x, y, z], [x + Math.sign(x) * out, y * 0.72, z + Math.sign(z) * out], [x + Math.sign(x) * out * 0.1, y * 0.25, z + Math.sign(z) * out * 0.1], [x + Math.sign(x) * out * 0.7, 0.02, z + Math.sign(z) * out * 0.7]], [0.034, 0.036, 0.018, 0.028], 6, { tone: o.tone ?? 0.8 });
const cushion = (f, p, size, tone, rot = FLAT) => f.stone('velvet', p, size, rot, { n: 4, round: 0.42, rough: 0.015, tone });
// a railing of turned balusters from x = -w/2 to w/2
export function balusters(f, w, { h = 0.95, kind = 'marble', tone = 0.85, gap = 0.26 } = {}) {
  const n = Math.max(1, Math.round(w / gap));
  f.block(kind, [0, 0.05, 0], [w, 0.1, 0.24], FLAT, { bevel: 0.02, tone });
  f.block(kind, [0, h - 0.05, 0], [w, 0.1, 0.26], FLAT, { bevel: 0.03, tone: tone * 1.08 });
  for (let i = 0; i < n; i++) f.tube(kind, [0.1, 0.17, 0.3, 0.48, 0.66, 0.76, h - 0.1].map((y) => [-w / 2 + ((i + 0.5) * w) / n, y, 0]), [0.06, 0.045, 0.078, 0.05, 0.034, 0.055, 0.055], 6, { cap: false, tone });
}

// a carved high-backed chair
export function seat(f, tone, { arms = false, high = 1.25, w = 0.5, gilt = false } = {}) {
  const [k, t] = gilt ? ['brass', tint(GILT, 0.8)] : ['dark', 0.75];
  for (const a of [-1, 1]) {
    cabriole(f, a * (w / 2 - 0.03), 0.42, 0.2, 0.04, { kind: k, tone: t });
    f.tube(k, [[a * (w / 2 - 0.03), 0, -0.25], [a * (w / 2 - 0.03), 0.42, -0.2], [a * (w / 2 - 0.02), high - 0.12, -0.31]], [0.024, 0.028, 0.02], 6, { tone: t });
    f.stone(k, [a * (w / 2 - 0.02), high - 0.06, -0.315], [0.06, 0.1, 0.06], FLAT, { n: 2, round: 1, rough: 0, tone: t });
    if (arms) f.tube(k, [[a * (w / 2), 0.68, -0.24], [a * (w / 2 + 0.03), 0.7, 0], [a * (w / 2 + 0.03), 0.66, 0.2], [a * (w / 2), 0.44, 0.17]], 0.022, 6, { tone: t });
  }
  f.block(k, [0, 0.41, 0], [w, 0.07, 0.46], FLAT, { bevel: 0.015, tone: t });
  cushion(f, [0, 0.475, 0.01], [w - 0.04, 0.11, 0.44], tone);
  f.within([0, 0.6, -0.245], [-0.1, 0, 0], () => {
    const o = { w: w - 0.1, h: high - 0.62 };
    f.tablet('velvet', outline(o, -0.02, 5), 0.05, { z: 0.035, bevel: 0.03, tone });
    f.sweep(k, outline(o, 0.012, 5).map(([x, y]) => [x, y, 0]), 0.045, 0.05, [0, 0, 1], { tone: t });
  });
}
// a long settee w wide
export function settee(f, w, tone) {
  const n = Math.max(2, Math.round(w / 0.75));
  for (const a of [-1, 0, 1]) for (const z of [-0.28, 0.3]) (a || w > 1.6) && cabriole(f, a * (w / 2 - 0.08) || 0.001, 0.3, z, a ? 0.05 : 0.01);
  f.block('dark', [0, 0.31, 0], [w, 0.09, 0.72], FLAT, { bevel: 0.03, tone: 0.75 });
  for (let i = 0; i < n; i++) cushion(f, [-w / 2 + ((i + 0.5) * w) / n, 0.42, 0.05], [w / n - 0.02, 0.17, 0.62], tone);
  const top = (s) => 0.86 + 0.16 * Math.sin(s * Math.PI) ** 2 + 0.03 * Math.cos(s * TAU * 2);
  f.sheet('velvet', (s, t) => [(s - 0.5) * w, mix(top(s), 0.42, t), -0.24 - 0.1 * (1 - t) + 0.035 * Math.abs(Math.sin(s * Math.PI * n)) * Math.sin(t * Math.PI)], 24, 5, { w, d: 0.5, tone, spread: 0 });
  f.sheet('velvet', (s, t) => [(0.5 - s) * w, mix(top(1 - s), 0.3, t), -0.37], 12, 2, { w, d: 0.5, tone: tint(tone, 0.8), spread: 0 });
  f.tube('dark', Array.from({ length: 17 }, (_, i) => [(i / 16 - 0.5) * (w + 0.04), top(i / 16) + 0.015, -0.35]), 0.032, 6, { tone: 0.85 });
  for (const a of [-1, 1]) {
    f.tube('velvet', [[a * (w / 2 + 0.02), 0.66, -0.32], [a * (w / 2 + 0.02), 0.66, 0.3]], 0.095, 9, { tone });
    f.block('velvet', [a * (w / 2 + 0.01), 0.49, 0], [0.12, 0.3, 0.6], FLAT, { bevel: 0.03, tone });
    f.tube('brass', [[a * (w / 2 + 0.02), 0.66, 0.295], [a * (w / 2 + 0.02), 0.66, 0.32]], [0.07, 0.03], 9, { tone: GILT });
  }
}
// a wing chair by a fire
export function wing(f, tone) {
  for (const a of [-1, 1]) for (const z of [-0.26, 0.28]) cabriole(f, a * 0.3, 0.26, z);
  f.block('velvet', [0, 0.3, 0], [0.76, 0.16, 0.7], FLAT, { bevel: 0.05, tone: tint(tone, 0.85) });
  cushion(f, [0, 0.44, 0.06], [0.6, 0.17, 0.62], tone);
  f.sheet('velvet', (s, t) => { const x = (s - 0.5) * 2; return [x * (0.42 - 0.03 * t), mix(1.2 + 0.05 * (1 - x * x), 0.36, t), -0.32 + 0.3 * Math.max(0, Math.abs(x) - 0.62) * 2.3 - 0.06 * (1 - t)]; }, 16, 8, { w: 1.2, d: 0.9, tone, spread: 0 });
  f.sheet('velvet', (s, t) => { const x = (0.5 - s) * 2; return [x * (0.45 - 0.03 * t), mix(1.215 + 0.05 * (1 - x * x), 0.24, t), -0.4 + 0.3 * Math.max(0, Math.abs(x) - 0.62) * 2.3]; }, 16, 4, { w: 1.2, d: 0.9, tone: tint(tone, 0.8), spread: 0 });
  for (const a of [-1, 1]) {
    f.tube('velvet', [[a * 0.36, 0.64, -0.28], [a * 0.38, 0.62, 0.3]], 0.075, 8, { tone });
    f.block('velvet', [a * 0.37, 0.46, 0.02], [0.1, 0.32, 0.6], FLAT, { bevel: 0.03, tone });
  }
}
// a carved table, its top w × d at h; cloth: a runner's colour
export function board(f, w, d, h = 0.78, { cloth = null, marble = false, tone = 0.75 } = {}) {
  f.block(marble ? 'marble' : 'dark', [0, h - 0.03, 0], [w, 0.06, d], FLAT, { bevel: 0.022, tone: marble ? 0.6 : tone * 1.15 });
  f.block('dark', [0, h - 0.12, 0], [w - 0.16, 0.13, d - 0.16], FLAT, { bevel: 0.02, tone });
  const n = Math.max(2, Math.round(w / 2.4) + 1);
  for (let i = 0; i < n; i++) for (const b of [-1, 1]) turned(f, 'dark', [-w / 2 + 0.16 + (i * (w - 0.32)) / (n - 1), 0, b * (d / 2 - 0.15)], h - 0.16, [0.06, 0.05, 0.03, 0.07, 0.085, 0.06, 0.03, 0.055], { tone });
  // a rail along the middle on rungs from leg to leg
  if (w > 3) { f.block('dark', [0, 0.16, 0], [w - 0.4, 0.06, 0.12], FLAT, { bevel: 0.015, tone }); for (let i = 0; i < n; i++) f.block('dark', [-w / 2 + 0.16 + (i * (w - 0.32)) / (n - 1), 0.16, 0], [0.07, 0.07, d - 0.3], FLAT, { bevel: 0.012, tone }); }
  if (cloth) {
    const c = d * 0.42;
    f.sheet('velvet', (s, t) => { const x = (s - 0.5) * (w + 0.5); const over = Math.max(0, Math.abs(x) - w / 2 - 0.01); return [Math.sign(x) * Math.min(Math.abs(x), w / 2 + 0.012), h + 0.006 - over * 1.6, (t - 0.5) * c]; }, 24, 3, { w, d: c, tone: cloth, spread: 0 });
    for (const b of [-1, 1]) f.block('brass', [0, h + 0.008, b * (c / 2 - 0.03)], [w, 0.006, 0.025], FLAT, { bevel: 0.001, tone: GILT });
  }
}
// a round one
export function round(f, r, h = 0.76, { marble = false, tone = 0.8 } = {}) {
  f.tube(marble ? 'marble' : 'dark', [[0, h - 0.06, 0], [0, h - 0.045, 0], [0, h - 0.012, 0], [0, h, 0]], [r * 0.95, r, r, r * 0.98], 28, { tone: marble ? 0.62 : tone });
  turned(f, 'dark', [0, 0.1, 0], h - 0.05, [0.16, 0.08, 0.05, 0.1, 0.13, 0.06, 0.1, 0.2].map((v) => v * (0.7 + 0.35 * r)), { tone, sides: 10 });
  for (let i = 0; i < 3; i++) f.within(FLAT, [0, (i * TAU) / 3, 0], () => f.tube('dark', [[0, 0.24, 0], [0, 0.2, r * 0.35], [0, 0.05, r * 0.55], [0, 0.03, r * 0.66]], [0.05, 0.045, 0.035, 0.045], 6, { tone }));
}
// a place laid at a table
export function place(f, x, y, z, ry) {
  f.within([x, y, z], [0, ry, 0], () => {
    f.tube('china', [[0, 0.002, 0], [0, 0.012, 0], [0, 0.016, 0]], [0.09, 0.15, 0.145], 12, { tone: [3, 2.1, 1.9] });
    f.tube('brass', [[0.2, 0, 0.12], [0.2, 0.01, 0.12], [0.2, 0.07, 0.12], [0.2, 0.1, 0.12], [0.2, 0.17, 0.12]], [0.035, 0.008, 0.008, 0.032, 0.036], 7, { tone: GILT });
    for (const [u, l] of [[-0.19, 0.2], [0.17, 0.2]]) f.block('steel', [u, 0.004, -0.02], [0.014, 0.006, l], FLAT, { bevel: 0.002, tone: 2.4 });
  });
}
// a dish of fruit or a roast under a silver cover
export function dish(f, x, y, z, i) {
  f.within([x, y, z], FLAT, () => {
    if (i % 2) {
      f.tube('steel', [[0, 0, 0], [0, 0.012, 0]], [0.24, 0.27], 16, { tone: 2.2 });
      f.tube('steel', [0, 0.06, 0.13, 0.18, 0.2].map((v) => [0, 0.012 + v, 0]), [0.22, 0.21, 0.15, 0.06, 0.01], 14, { tone: 2.6 });
      f.stone('brass', [0, 0.235, 0], [0.05, 0.06, 0.05], FLAT, { n: 2, round: 1, rough: 0, tone: GILT });
    } else {
      f.tube('brass', [[0, 0, 0], [0, 0.02, 0], [0, 0.12, 0], [0, 0.16, 0], [0, 0.2, 0]], [0.1, 0.03, 0.025, 0.16, 0.22], 14, { tone: GILT });
      for (let k = 0; k < 9; k++) f.stone('velvet', [0.13 * Math.cos(k * 2.4) * (k > 5 ? 0.5 : 1), 0.23 + (k > 5 ? 0.07 : 0), 0.13 * Math.sin(k * 2.4) * (k > 5 ? 0.5 : 1)], [0.09, 0.09, 0.09], FLAT, { n: 2, round: 1, rough: 0.04, tone: [[0.62, 0.05, 0.05], [0.5, 0.36, 0.06], [0.2, 0.04, 0.16]][k % 3] });
    }
  });
}
// a dining table laid for guests down both sides, its chairs drawn up
export function feast(f, w, d, tone, { ends = true, gap = 0.82, light = 1 } = {}) {
  board(f, w, d, 0.78, { cloth: tint(tone, 0.8) });
  const n = Math.floor((w - 0.5) / gap);
  for (let i = 0; i < n; i++) for (const b of [-1, 1]) {
    const x = (i - (n - 1) / 2) * gap;
    place(f, x, 0.782, b * (d / 2 - 0.21), b > 0 ? 0 : Math.PI);
    const back = f.r() < 0.12 ? 0.35 : 0;
    f.within([x, 0, b * (d / 2 + 0.24 + back)], [0, b > 0 ? Math.PI : 0, 0], () => f.within(FLAT, [0, back ? f.jit(0.5) : f.jit(0.06), 0], () => seat(f, tone)));
  }
  if (ends) for (const a of [-1, 1]) f.within([a * (w / 2 + 0.3), 0, 0], [0, -a * T, 0], () => seat(f, tone, { arms: true, high: 1.5, w: 0.6 }));
  const m = Math.max(1, Math.round(w / 2.2));
  for (let i = 0; i < m; i++) {
    const x = ((i + 0.5) / m - 0.5) * w;
    candelabrum(f, [x, 0.79, 0], 0.5, { arms: 5, spread: 0.24, light: light && i % 2 === (m > 1 ? 1 : 0) ? 0.8 : 0 });
    if (i < m - 1) dish(f, x + w / m / 2, 0.79, 0, i);
  }
}

// a fireplace against a wall, its fire burning, a mirror or picture's room over it
export function hearth(f, { w = 2.1, h = 1.5, kind = 'marble', tone = 0.32, high = 0, power = 0.6 } = {}) {
  const depth = 0.5;
  for (const k of [-1, 1]) {
    f.block(kind, [k * (w / 2 + 0.2), h / 2, depth / 2], [0.42, h, depth], FLAT, { bevel: 0.05, tone });
    f.tube(kind, [0, 0.12, 0.2, h - 0.3, h - 0.2, h - 0.05].map((y) => [k * (w / 2 + 0.2), y, depth + 0.06]), [0.17, 0.17, 0.1, 0.085, 0.14, 0.17], 10, { tone: tone * 1.1 });
  }

  // the lintel with a low pointed arch cut in it, and the black throat behind
  f.sheet(kind, (s, t) => { const x = (0.5 - 0.5 * Math.cos(s * Math.PI) - 0.5) * w; const lo = 0.62 * h + 0.24 * h * point((2 * x) / w); return [x, mix(lo, h, t), depth]; }, 16, 2, { w, d: 0.5, tone, flip: true, spread: 0 });
  f.sheet('char', (s, t) => { const x = (0.5 - 0.5 * Math.cos(s * Math.PI) - 0.5) * w; return [x, 0.62 * h + 0.24 * h * point((2 * x) / w), depth * (1 - t)]; }, 16, 1, { w, d: 0.5, tone: 0.7, spread: 0 });
  f.block('char', [0, h / 2, 0.03], [w, h, 0.06], FLAT, { bevel: 0.01, tone: 0.9 });
  for (const k of [-1, 1]) f.block('char', [k * (w / 2 - 0.02), h * 0.4, depth / 2], [0.05, h * 0.8, depth - 0.04], FLAT, { bevel: 0.01, tone: 0.9 });
  f.block(kind, [0, h + 0.07, depth / 2 + 0.05], [w + 1.0, 0.16, depth + 0.26], FLAT, { bevel: 0.05, tone: tone * 1.15 });
  f.block(kind, [0, 0.04, depth / 2 + 0.3], [w + 0.9, 0.08, depth + 0.7], FLAT, { bevel: 0.03, tone: tone * 0.9 });
  // logs on iron dogs
  for (const k of [-1, 1]) f.tube('iron', [[k * 0.42, 0.08, 0.12], [k * 0.42, 0.2, 0.14], [k * 0.42, 0.2, 0.5], [k * 0.42, 0.55, 0.52]], 0.022, 6, { tone: 1.6 });
  for (let i = 0; i < 4; i++) f.tube('bark', [[-0.6 + f.jit(0.05), 0.27 + (i > 2 ? 0.13 : 0), 0.18 + (i % 3) * 0.12], [0.6 + f.jit(0.05), 0.26 + (i > 2 ? 0.15 : 0), 0.2 + (i % 3) * 0.11]], 0.065, 7, { tone: 0.5 });
  f.mark('fire', [0, 0.26, 0.28], { size: 0.62, wide: 0.42 * w });
  f.mark('lamp', [0, 0.75, 1.0], { power, reach: 5.2 });
  if (high) f.sheet(kind, (s, t) => [mix(-1, 1, s) * mix(w / 2 + 0.3, w / 2 - 0.25, t), mix(h + 0.14, high, t), mix(0.42, 0.2, t)], 1, 4, { w, d: high, tone: tone * 0.9, flip: true, spread: 0 });
}

// a suit of armour standing guard with a halberd
export function armour(f, { arm = 1, tone = 1.9 } = {}) {
  const S = (p, size, rot = FLAT, round = 0.8) => f.stone('steel', p, size, rot, { n: 3, round, rough: 0.01, tone });
  f.block('dark', [0, 0.06, 0], [0.7, 0.12, 0.6], FLAT, { bevel: 0.03, tone: 0.7 });
  for (const k of [-1, 1]) {
    S([k * 0.12, 0.17, 0.06], [0.12, 0.1, 0.3]);
    f.tube('steel', [[k * 0.12, 0.18, 0], [k * 0.12, 0.4, -0.01], [k * 0.12, 0.6, 0.01], [k * 0.12, 0.66, 0.02], [k * 0.11, 0.98, 0]], [0.05, 0.068, 0.05, 0.06, 0.09], 8, { tone });
    S([k * 0.12, 0.63, 0.05], [0.13, 0.13, 0.1]);
    S([k * 0.25, 1.5, 0], [0.2, 0.17, 0.22]);
    f.tube('steel', [[k * 0.27, 1.45, 0], [k * 0.31, 1.18, 0.02], [k * 0.27, 1.02, 0.2]], [0.058, 0.05, 0.042], 7, { tone });
    S([k * 0.31, 1.17, 0], [0.11, 0.12, 0.11]);
    S([k * 0.265, 1.02, 0.23], [0.1, 0.1, 0.11]);
  }
  f.tube('steel', [0.96, 1.0, 1.12, 1.3, 1.48, 1.56].map((y) => [0, y, 0]), [0.2, 0.17, 0.145, 0.19, 0.2, 0.09], 12, { tone });
  f.tube('steel', [0.72, 0.86, 1.0].map((y) => [0, y, 0]), [0.235, 0.21, 0.165], 12, { cap: false, tone: tone * 0.9 });
  f.tube('steel', [1.56, 1.62, 1.72, 1.82, 1.88].map((y) => [0, y, 0.01]), [0.09, 0.115, 0.125, 0.09, 0.01], 12, { tone });
  f.block('dark', [0, 1.72, 0.12], [0.17, 0.018, 0.03], FLAT, { bevel: 0.004, tone: 0.15 });
  f.within([0, 1.68, 0.1], [0.5, 0, 0], () => f.cone('steel', [0, 0, 0], 0.075, 0.12, 6, 0.01, { tone }));
  f.sheet('velvet', (s, t) => [0.02 * Math.sin(t * 9), 1.88 + 0.13 * Math.sin(s * Math.PI) - 0.2 * t, -0.02 - 0.26 * t + (s - 0.5) * 0.1], 4, 5, { w: 0.3, d: 0.4, tone: [0.5, 0.04, 0.05] });
  f.tube('dark', [[arm * 0.265, 0.12, 0.26], [arm * 0.265, 2.35, 0.26]], 0.018, 6, { tone: 0.9 });
  f.tube('steel', [[arm * 0.265, 2.35, 0.26], [arm * 0.265, 2.75, 0.26]], [0.026, 0.002], 4, { tone: 2.2 });
  f.within([arm * 0.265, 2.3, 0.26], [0, T, 0], () => f.tablet('steel', [[0, -0.16], [0.2, -0.24], [0.26, 0], [0.2, 0.22], [0, 0.13]], 0.016, { z: 0.008, bevel: 0.006, tone: 2.2 }));
}
// a stone or marble figure on a plinth
export function statue(f, h = 1.9, { holds = 'hands', wings = false, tone = 0.95, foot = 0.85, kind = 'marble' } = {}) {
  f.block(kind, [0, 0.07, 0], [1.0, 0.14, 1.0], FLAT, { bevel: 0.03, tone: 0.6 });
  f.block(kind, [0, foot / 2 + 0.06, 0], [0.78, foot - 0.12, 0.78], FLAT, { bevel: 0.03, tone: 0.55 });
  f.block(kind, [0, foot + 0.02, 0], [0.94, 0.1, 0.94], FLAT, { bevel: 0.035, tone: 0.65 });
  f.within([0, foot + 0.07, 0], FLAT, () => figure(f, h, { holds, wings, tone }));
}
// a potted dead tree or a vase of roses
export function vase(f, y = 0, { roses = 9, dead = false, big = 1 } = {}) {
  f.within([0, y, 0], FLAT, () => {
    f.tube('china', [0, 0.03, 0.1, 0.24, 0.36, 0.42, 0.46].map((v) => [0, v * big, 0]), [0.08, 0.07, 0.13, 0.17, 0.09, 0.08, 0.11].map((v) => v * big), 12, { tone: [0.9, 0.35, 0.35] });
    for (let i = 0; i < roses; i++) {
      const [a, l] = [(i / roses) * TAU + f.jit(0.3), (0.24 + 0.2 * f.r()) * big];
      const top = [0.2 * big * Math.cos(a) * (0.5 + f.r()), 0.46 * big + l, 0.2 * big * Math.sin(a) * (0.5 + f.r())];
      f.tube('vine', [[0, 0.4 * big, 0], [top[0] * 0.4, 0.46 * big + l * 0.6, top[2] * 0.4], top], 0.006, 4, { cap: false, tone: 0.5 });
      bloom(f, top, 0.055 * big, dead || i % 4 === 3 ? [0.16, 0.08, 0.05] : [0.62, 0.02, 0.03]);
    }
  });
}
// a rose: petals wound round each other
export function bloom(f, [x, y, z], s, tone) {
  f.stone('velvet', [x, y, z], [s * 1.1, s * 1.2, s * 1.1], FLAT, { n: 2, round: 1, rough: 0.1, tone: tint(tone, 0.7) });
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    f.within([x, y - s * 0.3, z], [0, a, 0], () => f.sheet('velvet', (u, v) => [(u - 0.5) * s * 1.7 * Math.sin(Math.min(1, v + 0.25) * 2.2), v * s * 1.15, s * (0.45 + 0.55 * v * v) - (u - 0.5) ** 2 * s], 3, 2, { w: 0.1, d: 0.1, tone: tint(tone, 0.8 + 0.1 * i) }));
  }
}

// a row of black and white keys w wide, their middle at p
function ivories(f, [x, y, z], w) {
  const n = Math.round(w / 0.036);
  for (let i = 0; i < n; i++) {
    f.block('bone', [x + ((i + 0.5) / n - 0.5) * w, y, z + 0.05], [w / n - 0.0015, 0.02, 0.15], FLAT, { bevel: 0.002, tone: 1.5 });
    if (![2, 6].includes(i % 7) && i < n - 1) f.block('dark', [x + ((i + 1) / n - 0.5) * w, y + 0.012, z + 0.02], [0.016, 0.02, 0.09], FLAT, { bevel: 0.002, tone: 0.12 });
  }
}
// a grand piano with its lid up, and its stool
export function piano(f) {
  const shape = [[-0.74, 0], [0.74, 0], [0.74, 1.25], [0.6, 1.75], [0.3, 2.05], [-0.1, 2.0], [-0.42, 1.7], [-0.62, 1.2], [-0.74, 0.95]];
  const flat = (y, h, k, kind = 'dark', tone = 0.42) => f.within([0, y, -0.2], [-T, 0, 0], () => f.tablet(kind, shape.map(([a, b]) => [a * k, 0.02 + b * k]), h, { z: h, bevel: 0.02, tone }));
  flat(0.68, 0.3, 1);
  flat(0.985, 0.008, 0.92, 'brass', tint(GILT, 0.55));
  f.within([-0.74, 1.0, -0.22], [0, 0, 0.62], () => f.within([0.74, 0, 0], [-T, 0, 0], () => f.tablet('dark', shape.map(([a, b]) => [a, b]), 0.03, { z: 0.03, bevel: 0.01, tone: 0.45 })));
  f.tube('dark', [[0.5, 1.0, -0.9], [0.34, 1.62, -0.92]], 0.014, 5, { tone: 0.6 });
  f.block('dark', [0, 0.79, 0.0], [1.48, 0.12, 0.42], FLAT, { bevel: 0.03, tone: 0.42 });
  ivories(f, [0, 0.86, 0.04], 1.24);
  f.mark('keys', [0, 0.86, 0.04], { of: 'piano' });
  f.within([0, 1.0, -0.22], [-0.3, 0, 0], () => f.block('dark', [0, 0.16, 0], [0.8, 0.32, 0.025], FLAT, { bevel: 0.01, tone: 0.5 }));
  for (const [x, z] of [[-0.6, 0.02], [0.6, 0.02], [0.18, -1.85]]) turned(f, 'dark', [x, 0.04, z], 0.7, [0.05, 0.03, 0.035, 0.06, 0.075, 0.09], { tone: 0.42 });
  f.within([0, 0, 0.78], FLAT, () => (round(f, 0.24, 0.5, { tone: 0.5 }), cushion(f, [0, 0.53, 0], [0.46, 0.1, 0.46], [0.42, 0.04, 0.05])));
  candelabrum(f, [0.58, 1.0, -0.28], 0.3, { arms: 3, spread: 0.13, light: 0 });
}
// a gilt harp
export function harp(f) {
  f.stone('brass', [0, 0.1, 0], [0.5, 0.2, 0.42], FLAT, { n: 3, round: 0.5, rough: 0, tone: GILT });
  f.tube('dark', [[0, 0.2, -0.22], [0, 0.9, -0.44], [0, 1.52, -0.52]], [0.17, 0.12, 0.05], 9, { tone: 1.2 });
  f.tube('brass', [0.2, 0.3, 0.4, 1.4, 1.6, 1.78, 1.86].map((y) => [0, y, 0.36 - 0.02 * y]), [0.075, 0.09, 0.05, 0.045, 0.06, 0.09, 0.03], 10, { tone: GILT });
  f.tube('brass', [[0, 1.52, -0.52], [0, 1.66, -0.42], [0, 1.5, -0.12], [0, 1.6, 0.16], [0, 1.78, 0.33]], [0.05, 0.055, 0.05, 0.05, 0.05], 8, { tone: GILT });
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const z = mix(-0.42, 0.26, t);
    f.tube('bone', [[0, 0.24 + (1 - t) * 0.55, -0.24 - 0.2 * (1 - t) + 0.42 * t], [0, 1.52 + 0.12 * Math.sin(t * 5 + 2.2), z]], 0.0022, 3, { cap: false, tone: 1.4 });
  }
}
// a cello leaning in its stand
export function cello(f) {
  f.within([0, 0.12, 0], [-0.16, 0, 0], () => {
    const half = [[0, 0], [0.16, 0.02], [0.22, 0.14], [0.2, 0.27], [0.12, 0.36], [0.125, 0.44], [0.17, 0.54], [0.15, 0.68], [0.05, 0.75], [0, 0.76]];
    for (const k of [-1, 1]) for (const [a, b] of [[0, 5], [4, 10]]) { const pts = [[0, half[a][1]], ...half.slice(a, b).map(([x, y]) => [k * x, y]), [0, half[b - 1][1]]]; f.tablet('dark', pts, 0.12, { z: 0.06, bevel: 0.02, tone: [2.4, 1.1, 0.6] }); }
    f.block('dark', [0, 0.98, 0.07], [0.045, 0.62, 0.035], FLAT, { bevel: 0.008, tone: 0.3 });
    f.stone('dark', [0, 1.32, 0.05], [0.07, 0.1, 0.09], FLAT, { n: 3, round: 0.9, rough: 0, tone: 1.6 });
    for (let i = 0; i < 4; i++) f.tube('bone', [[-0.018 + i * 0.012, 0.16, 0.08], [-0.012 + i * 0.008, 1.28, 0.095]], 0.0018, 3, { cap: false, tone: 1.3 });
    f.tube('iron', [[0, -0.12, 0], [0, 0.02, 0]], 0.008, 5);
  });
}
// a music stand with its sheet
export function stand(f) {
  turned(f, 'brass', [0, 0, 0], 1.05, [0.14, 0.03, 0.014, 0.014, 0.02, 0.012], { tone: GILT });
  f.within([0, 1.18, 0], [-0.4, 0, 0], () => { f.block('brass', [0, 0, 0], [0.46, 0.32, 0.012], FLAT, { bevel: 0.004, tone: tint(GILT, 0.8) }); f.block('bone', [0, 0.01, 0.01], [0.38, 0.27, 0.006], [0, 0, 0.03], { bevel: 0.001, tone: 1.2 }); });
}
// an organ: pipes rising in towers over its case and two rows of keys
export function organ(f, w = 6, h = 5) {
  f.block('dark', [0, 1.05, 0.4], [w, 2.1, 0.8], FLAT, { bevel: 0.04, tone: 0.55 });
  for (let i = 0; i < 6; i++) f.block('dark', [((i + 0.5) / 6 - 0.5) * w, 1.05, 0.81], [w / 6 - 0.2, 1.7, 0.04], FLAT, { bevel: 0.015, tone: 0.65 });
  const n = Math.round(w / 0.2);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const tower = Math.abs(((u * 3) % 1) - 0.5) * 2;
    const top = h * (0.62 + 0.36 * (1 - tower) * (Math.abs(u - 0.5) < 0.17 ? 1 : 0.8));
    const x = (u - 0.5) * (w - 0.2);
    f.tube('brass', [[x, 2.1, 0.45], [x, 2.4, 0.45], [x, 2.42, 0.45], [x, top, 0.45]], [0.02, 0.075, 0.085, 0.085], 9, { tone: tint(GILT, 0.9 + 0.2 * (i % 2)) });
    f.block('dark', [x, 2.56, 0.535], [0.07, 0.05, 0.01], FLAT, { bevel: 0.002, tone: 0.1 });
  }
  for (let k = 0; k <= 3; k++) turned(f, 'dark', [(k / 3 - 0.5) * w, 2.1, 0.45], h, [0.12, 0.1, 0.08, 0.08, 0.1, 0.14, 0.02], { tone: 0.6 });
  f.block('dark', [0, 0.78, 1.1], [1.7, 0.1, 0.6], FLAT, { bevel: 0.02, tone: 0.6 });
  for (const k of [-1, 1]) turned(f, 'dark', [k * 0.75, 0, 1.3], 0.74, [0.05, 0.03, 0.05, 0.06, 0.04, 0.05], { tone: 0.6 });
  ivories(f, [0, 0.86, 1.18], 1.3);
  ivories(f, [0, 0.98, 1.0], 1.3);
  f.mark('keys', [0, 0.92, 1.1], { of: 'organ' });
  f.within([0, 0, 1.95], FLAT, () => { board(f, 1.3, 0.36, 0.48); });
}

// a stag's head and antlers on a shield of wood, k tines big
export function antlers(f, u, y, s = 1) {
  f.within([u, y, 0], FLAT, () => f.within(FLAT, [0, 0, 0], () => {
    f.tablet('dark', [[-0.2, 0.2], [0.2, 0.2], [0.22, -0.02], [0.12, -0.24], [0, -0.32], [-0.12, -0.24], [-0.22, -0.02]].map(([a, b]) => [a * s, b * s]), 0.04, { z: 0.05, bevel: 0.02, tone: 0.9 });
    // a bare skull
    f.stone('bone', [0, 0.03 * s, 0.16 * s], [0.19 * s, 0.2 * s, 0.24 * s], FLAT, { n: 3, round: 0.9, rough: 0.05 });
    f.stone('bone', [0, -0.12 * s, 0.24 * s], [0.11 * s, 0.28 * s, 0.13 * s], [0.4, 0, 0], { n: 3, round: 0.8, rough: 0.05, tone: 0.95 });
    for (const k of [-1, 1]) {
      f.stone('dark', [k * 0.06 * s, 0.01 * s, 0.26 * s], [0.05 * s, 0.06 * s, 0.05 * s], FLAT, { n: 2, round: 1, rough: 0, tone: 0.1 });
      const p = (a, b, c) => [k * a * s, b * s, c * s];
      f.tube('bone', [p(0.05, 0.1, 0.12), p(0.2, 0.26, 0.06), p(0.42, 0.4, 0.12), p(0.5, 0.7, 0.2), p(0.42, 0.95, 0.3)], [0.03 * s, 0.026 * s, 0.024 * s, 0.018 * s, 0.004], 6, { tone: 0.75 });
      for (const [a, b] of [[p(0.22, 0.27, 0.07), p(0.2, 0.42, 0.28)], [p(0.42, 0.4, 0.12), p(0.62, 0.56, 0.24)], [p(0.49, 0.62, 0.18), p(0.68, 0.82, 0.24)], [p(0.48, 0.75, 0.22), p(0.36, 0.86, 0.12)]]) f.tube('bone', [a, b.map((v, i) => mix(a[i], v, 0.5) + (i === 1 ? -0.02 : 0)), b], [0.018 * s, 0.014 * s, 0.003], 5, { tone: 0.8 });
    }
  }));
}
// a shield over crossed swords
export function arms(f, u, y, s = 1, tone = [0.4, 0.04, 0.05]) {
  f.within([u, y, 0.05], FLAT, () => {
    for (const k of [-1, 1]) f.within([0, 0, 0.02 + 0.015 * k], [0, 0, k * 0.78], () => {
      f.block('steel', [0, 0.18 * s, 0], [0.05 * s, 1.35 * s, 0.012], FLAT, { bevel: 0.005, tone: 2.3 });
      f.block('brass', [0, -0.52 * s, 0], [0.26 * s, 0.035 * s, 0.03], FLAT, { bevel: 0.01, tone: GILT });
      f.tube('dark', [[0, -0.53 * s, 0], [0, -0.7 * s, 0]], 0.018 * s, 6, { tone: 0.5 });
      f.stone('brass', [0, -0.73 * s, 0], [0.06 * s, 0.06 * s, 0.05 * s], FLAT, { n: 2, round: 1, rough: 0, tone: GILT });
    });
    const o = [[-0.3, 0.36], [0.3, 0.36], [0.31, 0], [0.18, -0.3], [0, -0.44], [-0.18, -0.3], [-0.31, 0]].map(([a, b]) => [a * s, b * s]);
    f.tablet('velvet', o, 0.03, { z: 0.09, bevel: 0.03, tone });
    f.sweep('brass', [...o, o[0]].map(([a, b]) => [a, b, 0.07]), 0.04 * s, 0.04, [0, 0, 1], { closed: true, tone: GILT });
    f.block('brass', [0, -0.02 * s, 0.095], [0.05 * s, 0.7 * s, 0.012], FLAT, { bevel: 0.004, tone: GILT });
  });
}
// a cabinet of cups behind glass doors
export function cabinet(f, w = 1.6, h = 2.3) {
  for (const k of [-1, 1]) f.block('dark', [k * (w / 2), h / 2, 0.24], [0.08, h, 0.46], FLAT, { bevel: 0.015, tone: 0.7 });
  f.block('dark', [0, h / 2, 0.02], [w, h, 0.04], FLAT, { bevel: 0.005, tone: 0.4 });
  f.block('dark', [0, h + 0.05, 0.25], [w + 0.24, 0.12, 0.6], FLAT, { bevel: 0.035, tone: 0.8 });
  f.block('dark', [0, 0.25, 0.25], [w, 0.5, 0.48], FLAT, { bevel: 0.03, tone: 0.7 });
  f.within([0, h + 0.1, 0.28], FLAT, () => f.tablet('dark', outline({ w: w * 0.8, h: 0.42 }, 0, 6), 0.06, { z: 0.03, bevel: 0.02, tone: 0.8 }));
  const rows = Math.floor((h - 0.7) / 0.48);
  for (let j = 0; j < rows; j++) {
    const y = 0.52 + j * 0.48;
    f.block('dark', [0, y, 0.24], [w - 0.06, 0.025, 0.42], FLAT, { bevel: 0.005, tone: 0.8 });
    const n = Math.round(w / 0.36);
    for (let i = 0; i < n; i++) cup(f, [((i + 0.5) / n - 0.5) * (w - 0.1), y + 0.014, 0.24], 0.24 + 0.1 * f.r(), (i + j) % 3);
  }
}
// a cup, a vase or a crown
export function cup(f, [x, y, z], h, i = 0) {
  const at = (l, r) => f.tube(i === 2 ? 'steel' : 'brass', l.map((v) => [x, y + v * h, z]), r.map((v) => v * h), 10, { tone: i === 2 ? 2.4 : GILT });
  if (i === 1) {
    at([0, 0.14, 0.42], [0.36, 0.34, 0.38]);
    for (let k = 0; k < 7; k++) f.cone('brass', [x + 0.36 * h * Math.cos((k / 7) * TAU), y + 0.38 * h, z + 0.36 * h * Math.sin((k / 7) * TAU)], 0.07 * h, 0.36 * h, 5, 0.01 * h, { tone: GILT });
    return;
  }
  at([0, 0.05, 0.12, 0.38, 0.46, 0.62, 0.95, 1], [0.24, 0.22, 0.05, 0.045, 0.14, 0.28, 0.31, 0.33]);
  for (const k of [-1, 1]) f.tube('brass', [[x + k * 0.27 * h, y + 0.6 * h, z], [x + k * 0.47 * h, y + 0.72 * h, z], [x + k * 0.46 * h, y + 0.88 * h, z], [x + k * 0.31 * h, y + 0.92 * h, z]], 0.028 * h, 5, { cap: false, tone: GILT });
}

// the throne: a tall gothic seat under a canopy hung from a gilt crown
export function throne(f, tone) {
  for (const k of [-1, 1]) {
    f.tube('dark', [0, 0.1, 0.2, 1.0, 2.6, 3.5, 3.65].map((y) => [k * 0.72, y, -0.5]), [0.14, 0.14, 0.09, 0.085, 0.08, 0.1, 0.13], 10, { tone: 0.5 });
    f.tube('brass', [[k * 0.72, 3.65, -0.5], [k * 0.72, 3.8, -0.5], [k * 0.72, 4.35, -0.5]], [0.13, 0.08, 0.004], 8, { tone: GILT });
    for (let i = 0; i < 4; i++) f.stone('brass', [k * 0.72 + 0.07 * Math.cos(i * T), 3.95, -0.5 + 0.07 * Math.sin(i * T)], [0.06, 0.09, 0.06], FLAT, { n: 2, round: 0.8, rough: 0.05, tone: GILT });
    // arms ending in claws round balls of glass
    f.block('dark', [k * 0.6, 0.66, -0.04], [0.16, 0.12, 0.98], FLAT, { bevel: 0.04, tone: 0.55 });
    f.stone('brass', [k * 0.6, 0.72, 0.5], [0.2, 0.2, 0.2], FLAT, { n: 3, round: 1, rough: 0, tone: [0.5, 0.05, 0.05] });
    for (let i = 0; i < 3; i++) f.tube('brass', [[k * 0.6 + (i - 1) * 0.06, 0.72, 0.36], [k * 0.6 + (i - 1) * 0.09, 0.85, 0.46], [k * 0.6 + (i - 1) * 0.05, 0.78, 0.62]], [0.03, 0.026, 0.006], 5, { tone: GILT });
    f.tube('dark', [[k * 0.6, 0.6, 0.42], [k * 0.66, 0.4, 0.5], [k * 0.58, 0.14, 0.44], [k * 0.64, 0.03, 0.52]], [0.07, 0.08, 0.045, 0.075], 8, { tone: 0.55 });
    f.block('dark', [k * 0.58, 0.3, -0.05], [0.08, 0.58, 0.9], FLAT, { bevel: 0.02, tone: 0.45 });
  }
  f.block('dark', [0, 0.4, 0], [1.16, 0.16, 1.0], FLAT, { bevel: 0.03, tone: 0.5 });
  cushion(f, [0, 0.52, 0.02], [1.02, 0.2, 0.9], tone);
  const back = { w: 1.3, h: 2.9 };
  f.within([0, 0.6, -0.5], FLAT, () => {
    f.tablet('dark', outline(back, 0.1), 0.12, { z: 0, bevel: 0.03, tone: 0.45 });
    f.tablet('velvet', outline({ w: 0.98, h: 1.9 }), 0.06, { z: 0.07, bevel: 0.05, tone });
    for (let i = 0; i < 12; i++) f.stone('brass', [(i % 3 - 1) * 0.28 + (Math.floor(i / 3) % 2 ? 0.14 : 0) * (i % 3 < 2 ? 1 : -2), 0.28 + Math.floor(i / 3) * 0.34, 0.075], [0.035, 0.035, 0.02], FLAT, { n: 2, round: 1, rough: 0, tone: GILT });
    f.sweep('brass', outline(back, 0.02).map(([x, y]) => [x, y, 0.01]), 0.09, 0.07, [0, 0, 1], { tone: GILT });
    f.sweep('brass', outline({ w: 0.98, h: 1.9 }, 0.04).map(([x, y]) => [x, y, 0.03]), 0.05, 0.05, [0, 0, 1], { tone: tint(GILT, 0.85) });
    // a red sun over the head, its rays in gilt
    f.tube('char', [[0, 2.28, 0.0], [0, 2.28, 0.05]], [0.2, 0.17], 18, { tone: 0.5 });
    for (let i = 0; i < 14; i++) f.within([0, 2.28, 0.03], [0, 0, (i / 14) * TAU], () => f.cone('brass', [0, 0.23, 0], 0.035, i % 2 ? 0.14 : 0.24, 4, 0.003, { tone: GILT }));
  });
  for (let i = 0; i < 7; i++) { const [x, y] = [(i / 6 - 0.5) * 1.3, 0]; f.within([x, 0.6 + 2.9 - 0.78 * 1.3 * (1 - point((2 * x) / 1.3)) + 0.1 + y, -0.55], [0, 0, -x * 0.9], () => f.cone('brass', [0, 0, 0], 0.05, 0.34 - 0.1 * Math.abs(x), 5, 0.004, { tone: GILT })); }
}
// a canopy h over a high seat, its curtains falling behind and drawn back at the sides
export function canopy(f, h, w, tone) {
  f.sweep('brass', ring(w * 0.36, 24).map(([a, b]) => [a, h, b * 0.7]), 0.12, 0.22, [0, 1, 0], { closed: true, back: true, tone: GILT });
  for (let i = 0; i < 12; i++) f.cone('brass', [w * 0.36 * Math.cos((i / 12) * TAU), h + 0.2, w * 0.25 * Math.sin((i / 12) * TAU)], 0.09, i % 2 ? 0.26 : 0.46, 5, 0.01, { tone: GILT });
  f.sheet('velvet', (s, t) => { const a = Math.PI * (1.02 + 0.96 * s); const r = w * (0.35 + 0.24 * t ** 1.6); const y = mix(h, 0.05, t); return [r * Math.cos(a) * 1.15, y, r * 0.72 * Math.sin(a) * (1 - 0.35 * t) + 0.05 * Math.sin(s * 70)]; }, 70, 12, { w: 6, d: h, tone, spread: 0, flip: true });
  for (const k of [-1, 1]) f.sheet('velvet', (s, t) => { const tie = Math.exp(-(((t - 0.6) / 0.17) ** 2)); return [k * (w * (0.38 + 0.26 * t + 0.1 * tie) + (s - 0.5) * 0.6 * (1 - 0.6 * tie)), mix(h, 0.04, t), 0.15 + 0.28 * t + 0.07 * Math.sin(s * 26)]; }, 18, 14, { w: 1, d: h, tone: tint(tone, 1.1), spread: 0 });
}
// a stage w wide and d deep, y high, with its gilt arch h over it, red curtains drawn half back and footlights
export function stage(f, w, d, y, h, tone) {
  f.block('dark', [0, y / 2, -d / 2 - 0.03], [w, y, d + 0.06], FLAT, { bevel: 0.03, tone: 0.55 });
  const n = Math.round(w / 0.24);
  for (let i = 0; i < n; i++) f.plank('dark', [((i + 0.5) / n - 0.5) * w, y + 0.006, -d], [((i + 0.5) / n - 0.5) * w, y + 0.006, 0.05], w / n - 0.006, 0.03, { n: [0, 1, 0], tone: 1.5 });
  for (let i = 0; i < 9; i++) f.block('dark', [((i + 0.5) / 9 - 0.5) * w, y / 2, 0.02], [w / 9 - 0.24, y - 0.22, 0.05], FLAT, { bevel: 0.015, tone: 0.75 });
  // its arch
  const o = { w: w - 2.6, h: h - 1.2 };
  for (const [e, a, b, k] of [[0.1, 0.24, 0.26, 1], [0.38, 0.14, 0.34, 0.75], [0.62, 0.3, 0.2, 0.9]]) f.sweep('brass', outline(o, e, 10).map(([x, v]) => [x, y + v, -0.3]), a, b, [0, 0, 1], { tone: tint(GILT, k) });
  f.stone('brass', [0, y + o.h + 0.7, 0.05], [0.9, 0.9, 0.3], FLAT, { n: 4, round: 0.8, rough: 0.05, tone: tint(GILT, 0.7) });
  for (const k of [-1, 1]) {
    f.sheet('velvet', (s, t) => { const tie = Math.exp(-(((t - 0.66) / 0.16) ** 2)); const inner = mix(o.w * 0.18, o.w * 0.34, t ** 0.7) + 0.35 * tie; const x = mix(inner, o.w / 2 + 0.35, s); return [k * x, mix(y + o.h + 0.2, y + 0.03, t), -0.62 + 0.12 * Math.sin(s * 34 + k) * (1 - 0.4 * tie)]; }, 46, 14, { w: o.w / 2, d: o.h, tone, spread: 0, flip: k < 0 });
    f.tube('brass', [[k * (o.w * 0.42), y + o.h * 0.35, -0.42], [k * (o.w * 0.34), y + o.h * 0.33, -0.36], [k * (o.w / 2 + 0.2), y + o.h * 0.37, -0.42]], 0.05, 7, { tone: GILT });
  }
  for (let i = 0; i < 5; i++) f.sheet('velvet', (s, t) => { const x = mix(-0.5, 0.5, (i + s) / 5) * (o.w + 0.4); return [x, y + o.h + 0.3 - t * (0.9 + 0.75 * Math.sin(s * Math.PI)) - Math.abs(x) * 0.06, -0.42 + 0.1 * Math.sin(t * 9) * Math.sin(s * Math.PI)]; }, 14, 7, { w: 2, d: 1.5, tone: tint(tone, 0.9), spread: 0 });
  for (let i = 0; i < 11; i++) { const x = (i / 10 - 0.5) * (w - 3.4); f.tube('brass', [[x, y + 0.02, -0.12], [x, y + 0.05, -0.12], [x, y + 0.14, -0.1]], [0.05, 0.03, 0.09], 8, { tone: GILT }); candle(f, [x, y + 0.05, -0.12], 0.1, 0.02); }
  // a painted wood of dead trees at the back, a paper moon hung over it
  f.sheet('velvet', (s, t) => [(s - 0.5) * (w - 0.8), mix(y + h - 0.8, y, t), -d + 0.3], 6, 6, { w, d: h, tone: [0.13, 0.035, 0.05], spread: 0 });
  for (const a of [-0.6, 0.6]) f.tube('iron', [[1.7 + a, y + h * 0.58 + 0.7, -d + 0.73], [1.7 + a, y + h - 0.7, -d + 0.73], [1.7 + a, y + h - 0.7, -d + 0.28]], 0.01, 4, { cap: false });
  f.tube('bone', [[1.7, y + h * 0.58, -d + 0.7], [1.7, y + h * 0.58, -d + 0.76]], [0.95, 0.93], 28, { tone: [0.7, 0.62, 0.48] });
  for (let i = 0; i < 9; i++) {
    const [x, l, z] = [((i + 0.5) / 9 - 0.5) * (w - 1.8) + f.jit(0.3), h * (0.42 + 0.22 * f.r()), -d + 0.6 + (i % 3) * 0.45];
    f.tube('dark', [[x, y, z], [x + f.jit(0.1), y + l * 0.4, z], [x + f.jit(0.3), y + l, z]], [0.13, 0.08, 0.01], 6, { tone: 0.3 });
    for (let j = 0; j < 5; j++) { const [k, v] = [j % 2 ? 1 : -1, 0.4 + 0.11 * j]; f.tube('dark', [[x, y + l * v, z], [x + k * 0.35, y + l * (v + 0.1), z], [x + k * (0.6 + 0.3 * f.r()), y + l * (v + 0.13), z]], [0.04, 0.025, 0.005], 5, { tone: 0.3 }); }
  }
}
// a globe in its ring
export function globe(f) {
  for (let i = 0; i < 3; i++) f.within(FLAT, [0, (i * TAU) / 3, 0], () => cabriole(f, 0.001, 0.62, 0.34, 0.03));
  f.sweep('dark', ring(0.4, 24).map(([a, b]) => [a, 0.62, b]), 0.09, 0.03, [0, 1, 0], { closed: true, back: true, tone: 0.9 });
  f.stone('velvet', [0, 0.68, 0], [0.64, 0.64, 0.64], [0.4, 0, 0.3], { n: 7, round: 1, rough: 0.012, tone: [0.3, 0.2, 0.12] });
  f.within([0, 0.68, 0], [0, 0.7, 0.35], () => f.sweep('brass', ring(0.355, 28).map(([a, b]) => [a, b, -0.012]), 0.02, 0.024, [0, 0, 1], { closed: true, back: true, tone: GILT }));
}
// a great bronze bowl of fire on a stand
export function bowl(f, h = 1.3, { power = 0.6, r = 0.42 } = {}) {
  for (let i = 0; i < 3; i++) f.within(FLAT, [0, (i * TAU) / 3, 0], () => f.tube('iron', [[0, h - 0.1, r * 0.5], [0, h * 0.55, r * 0.25], [0, 0.18, r * 0.6], [0, 0.02, r * 0.95]], [0.035, 0.03, 0.03, 0.045], 6, { tone: 1.5 }));
  f.tube('brass', [[0, h - 0.22, 0], [0, h - 0.18, 0], [0, h - 0.05, 0], [0, h + 0.05, 0], [0, h + 0.08, 0]], [0.05, r * 0.55, r * 0.9, r, r * 1.06], 18, { cap: false, tone: tint(GILT, 0.7) });
  f.tube('char', [[0, h - 0.02, 0], [0, h + 0.01, 0]], [r * 0.93, r * 0.9], 14);
  f.mark('fire', [0, h, 0], { size: 0.8 * r / 0.42, wide: r * 0.7 });
  f.mark('lamp', [0, h + 0.55, 0], { power, reach: 5.5 });
}
