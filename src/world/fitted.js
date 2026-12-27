// What a lived-in Japanese house is fitted with: its entrance, kitchen, wash room, bath and toilet, its closets and alcoves, its machines, and the lamps on its ceilings

import { write } from './kanji.js';
import { noren } from './yama.js';

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const tint = (t, k) => (Array.isArray(t) ? t.map((v) => v * k) : t * k);
// a block by its middle and size
const bk = (f, kind, p, s, tone = 1, o = {}) => f.block(kind, p, s, o.rot ?? FLAT, { bevel: Math.min(0.012, 0.22 * Math.min(...s)), tone, ...o });
// a round thing standing at (x, y, z): [height, radius] by turns
const turned = (f, kind, [x, y, z], line, n = 16, o = {}) => f.tube(kind, line.map(([h]) => [x, y + h, z]), line.map(([, r]) => r), n, o);
const loop = (r, n = 18) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((i / n) * TAU), r * Math.sin((i / n) * TAU)]);
export const next = (f) => (f.lampNo = (f.lampNo ?? 0) + 1);

const PALE = [1.26, 1.24, 1.16];
const PINK = [1.24, 0.96, 0.9];
const WOOD = [1.05, 0.78, 0.52];
const TEAK = [0.72, 0.42, 0.26];
const DARK = [0.5, 0.34, 0.25];
const STEEL = 0.8;

// ---- small things ----

const cup = (f, x, y, z, tone = [1.2, 1.2, 1.1], r = 0.036) => turned(f, 'leafplastic', [x, y, z], [[0, r * 0.62], [0.012, r * 0.86], [0.07, r]], 12, { tone, capTone: 0.4 });
const bottle = (f, x, y, z, tone, h = 0.2, r = 0.032) => turned(f, 'leafplastic', [x, y, z], [[0, r], [h * 0.66, r], [h * 0.8, r * 0.4], [h, r * 0.42]], 10, { tone });
const book = (f, x, y, z, h, w, d, tone) => bk(f, 'paint', [x, y + h / 2, z], [w, h, d], tone, { bevel: 0.002 });
const SPINES = [[0.9, 0.2, 0.14], [0.2, 0.34, 0.62], [0.95, 0.86, 0.6], [0.24, 0.46, 0.3], [1, 1, 0.94], [0.86, 0.52, 0.16], [0.36, 0.2, 0.36], [0.6, 0.62, 0.64]];
// books upright along a shelf w wide, some gaps
export function spines(f, x0, x1, y, z, deep = 0.17, full = 0.9) {
  for (let x = x0 + 0.02; x < x1 - 0.03;) {
    const [w, h] = [0.016 + 0.026 * f.r(), 0.16 + 0.08 * f.r()];
    if (f.r() < full) book(f, x + w / 2, y, z, h, w - 0.002, deep, SPINES[Math.floor(f.r() * SPINES.length)]);
    x += w;
  }
}
// slippers in a pair, toes to -z
const slippers = (f, x, z, tone = [0.3, 0.42, 0.62], turn = 0, y = 0) => f.within([x, y, z], [0, turn, 0], () => {
  for (const k of [-0.06, 0.06]) {
    f.stone('cloth', [k, 0.012, 0], [0.095, 0.02, 0.25], [0, k, 0], { round: 0.7, n: 3, tone: tint(tone, 0.7) });
    f.stone('cloth', [k, 0.034, -0.05], [0.1, 0.055, 0.14], [0, k, 0], { round: 0.85, n: 4, tone });
  }
});
const towel = (f, [x, y, z], w, h, tone) => f.sheet('cloth', (u, v) => [x + (u - 0.5) * w, y - v * h, z + 0.012 + 0.012 * Math.sin(u * 14 + v * 2)], 12, 8, { w, d: h, tone, shade: (u) => 0.85 + 0.2 * Math.sin(u * 14) });
// a tap of chrome bending over a basin
const tap = (f, [x, y, z], reach = 0.15, up = 0.16) => {
  f.tube('brushed', [[x, y, z], [x, y + up, z], [x, y + up + 0.03, z + 0.03], [x, y + up + 0.02, z + reach], [x, y + up - 0.03, z + reach + 0.01]], 0.011, 8);
  for (const k of [-0.055, 0.055]) f.stone('brushed', [x + k, y + 0.03, z], [0.035, 0.03, 0.035], FLAT, { round: 0.8, n: 3 });
};
// steps of a cabinet's doors: n of them over w at height y0…y1, on the face z
const doorsOn = (f, w, y0, y1, z, n, tone, { kind = 'paint', knob = 'brushed', x = 0 } = {}) => {
  for (let i = 0; i < n; i++) {
    const c = x - w / 2 + ((i + 0.5) * w) / n;
    bk(f, kind, [c, (y0 + y1) / 2, z], [w / n - 0.008, y1 - y0 - 0.008, 0.02], tint(tone, 1 + f.jit(0.04)));
    bk(f, knob, [c + (i % 2 ? -1 : 1) * (w / n / 2 - 0.045), (y0 + y1) / 2 + (y1 - y0) * 0.18, z + 0.016], [0.014, 0.09, 0.014]);
  }
};
// a kettle, and a pot with its lid
const kettle = (f, [x, y, z], tone = [0.9, 0.4, 0.3]) => {
  turned(f, 'hull', [x, y, z], [[0, 0.075], [0.02, 0.09], [0.09, 0.08], [0.125, 0.04], [0.14, 0.012]], 14, { tone });
  f.tube('hull', [[x + 0.07, y + 0.05, z], [x + 0.13, y + 0.1, z]], [0.018, 0.01], 7, { tone });
  f.tube('rubber', Array.from({ length: 8 }, (_, i) => { const a = (i / 7) * Math.PI; return [x + 0.065 * Math.cos(a), y + 0.11 + 0.09 * Math.sin(a), z]; }), 0.007, 6, { cap: false });
};
const pot = (f, [x, y, z], r = 0.1, tone = STEEL) => {
  turned(f, 'brushed', [x, y, z], [[0, r * 0.94], [0.01, r], [0.11, r], [0.115, r * 1.05], [0.135, r * 0.6], [0.14, 0.014], [0.16, 0.018]], 18, { tone });
  for (const k of [-1, 1]) bk(f, 'rubber', [x + k * (r + 0.02), y + 0.09, z], [0.05, 0.016, 0.03]);
};
// a looking glass w × h on the face z = 0, two streaks of light across it
export function mirror(f, w, h) {
  bk(f, 'leafplastic', [0, 0, 0.003], [w, h, 0.006], [0.42, 0.52, 0.56], { bevel: 0.002, spread: 0 });
  const c = (x, y) => [Math.min(w / 2 - 0.01, Math.max(-w / 2 + 0.01, x)), y];
  for (const [u, t] of [[-0.12, 0.16], [0.14, 0.05]]) f.slab('leafplastic', [c((u - t / 2 - 0.16) * w, -h / 2 + 0.012), c((u + t / 2 - 0.16) * w, -h / 2 + 0.012), c((u + t / 2 + 0.2) * w, h / 2 - 0.012), c((u - t / 2 + 0.2) * w, h / 2 - 0.012)], 0.0012, { z: 0.0066, tone: [0.6, 0.72, 0.76], spread: 0 });
}
// an oblong of glowing glass in the frame's x, y
const oblong = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];

// ---- what stands on the floor, each at the origin with its back to -z ----

export const FITTED = {
  // the shoe cupboard, a bowl for keys and a dried branch on it
  getabako(f, { tone = WOOD }) {
    const [w, h, d] = [0.92, 0.96, 0.34];
    bk(f, 'wood', [0, h / 2 + 0.04, -0.01], [w, h - 0.08, d - 0.03], tint(tone, 0.8));
    bk(f, 'dark', [0, 0.03, -0.02], [w - 0.06, 0.06, d - 0.08], 0.7);
    bk(f, 'wood', [0, h + 0.015, 0], [w + 0.03, 0.035, d + 0.02], tone);
    // two doors of slats
    for (const k of [-1, 1]) f.within([k * w * 0.25, 0.51, 0.162], FLAT, () => {
      for (const s of [-1, 1]) { bk(f, 'wood', [s * (w / 4 - 0.03), 0, 0], [0.05, 0.84, 0.024], tone); bk(f, 'wood', [0, s * 0.395, 0], [w / 2 - 0.02, 0.05, 0.024], tone); }
      for (let i = 0; i < 13; i++) bk(f, 'wood', [0, -0.34 + i * 0.057, 0], [w / 2 - 0.11, 0.045, 0.012], tint(tone, 0.92 + f.jit(0.08)), { rot: [0.5, 0, 0], bevel: 0.002 });
      bk(f, 'brass', [-k * (w / 4 - 0.03), 0.02, 0.018], [0.012, 0.1, 0.014]);
    });
    turned(f, 'leafplastic', [-0.28, h + 0.033, 0.02], [[0, 0.04], [0.02, 0.08], [0.045, 0.1]], 16, { tone: [0.35, 0.5, 0.6], capTone: 0.5 });
    turned(f, 'leafplastic', [0.26, h + 0.033, -0.02], [[0, 0.045], [0.08, 0.075], [0.17, 0.04], [0.22, 0.03], [0.24, 0.036]], 14, { tone: [0.42, 0.22, 0.16] });
    for (let i = 0; i < 4; i++) { const a = -0.5 + i * 0.36; f.tube('bark', [[0.26, h + 0.24, -0.02], [0.26 + 0.12 * a, h + 0.42, 0], [0.26 + 0.34 * a, h + 0.62 + 0.05 * f.r(), 0.02]], [0.007, 0.005, 0.002], 5); for (let j = 0; j < 4; j++) f.stone('red', [0.26 + 0.34 * a * (0.55 + j * 0.13), h + 0.46 + j * 0.045, 0.02], [0.016, 0.016, 0.016], FLAT, { round: 1, n: 1, tone: 1.8 }); }
  },
  umbrellas(f) {
    turned(f, 'leafplastic', FLAT, [[0, 0.1], [0.02, 0.115], [0.42, 0.12], [0.43, 0.108], [0.1, 0.1]], 16, { tone: [0.3, 0.4, 0.5], capTone: 0.2 });
    for (const [a, b, tone] of [[0.05, 0.02, [0.16, 0.2, 0.42]], [-0.04, 0.04, [1.2, 1.24, 1.3]], [0, -0.05, [0.6, 0.12, 0.1]]]) {
      f.tube('cloth', [[a * 0.4, 0.05, b * 0.4], [a, 0.5, b], [a * 1.4, 0.68, b * 1.4]], [0.012, 0.03, 0.014], 9, { tone });
      f.tube('brushed', [[a * 1.4, 0.68, b * 1.4], [a * 1.6, 0.82, b * 1.6]], 0.006, 6);
      f.tube('wood', Array.from({ length: 7 }, (_, i) => { const t = (i / 6) * Math.PI; return [a * 1.6 + 0.03 - 0.03 * Math.cos(t), 0.82 + 0.035 * Math.sin(t), b * 1.6]; }), 0.009, 6, { tone: 0.8 });
    }
  },
  // a western seat with its tank, warmed lid and little panel of buttons; a mat round its foot, the brush in its stand
  toilet(f, { tone = PALE, mat = [0.7, 0.4, 0.42] }) {
    f.within([0, 0, -0.27], FLAT, () => {
      bk(f, 'leafplastic', [0, 0.62, 0], [0.42, 0.4, 0.19], tone, { bevel: 0.035 });
      bk(f, 'leafplastic', [0, 0.835, 0], [0.44, 0.04, 0.205], tone, { bevel: 0.015 });
      // the little basin that fills the tank
      turned(f, 'leafplastic', [0, 0.84, 0.01], [[0, 0.12], [0.02, 0.15], [0.025, 0.14], [0.008, 0.02]], 16, { tone: tint(tone, 0.92) });
      f.tube('brushed', [[0, 0.85, -0.06], [0, 0.94, -0.06], [0, 0.97, -0.03], [0, 0.95, 0.01]], 0.009, 8);
      bk(f, 'brushed', [0.225, 0.72, 0.02], [0.03, 0.02, 0.07]);
    });
    const bowl = (y, k) => Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * TAU; return [k * 0.19 * Math.cos(a), y, 0.1 + k * (Math.sin(a) > 0 ? 0.27 : 0.2) * Math.sin(a)]; });
    const line = [[0, 0.62], [0.1, 0.56], [0.24, 0.62], [0.34, 0.92], [0.385, 1]];
    f.sheet('leafplastic', (u, v) => { const i = Math.min(line.length - 1, Math.round(v * (line.length - 1))); return bowl(...line[i])[Math.round(u * 28)]; }, 28, line.length - 1, { loop: true, flip: true, w: 1.2, d: 0.5, tone });
    bk(f, 'leafplastic', [0, 0.2, -0.16], [0.24, 0.4, 0.16], tone, { bevel: 0.03 });
    // the seat and, leaning on the tank, its lid
    const oval = (kx, kz) => Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * TAU; return [kx * Math.cos(a), kz * (Math.sin(a) > 0 ? 1.2 : 1) * Math.sin(a)]; });
    f.within([0, 0.395, 0.1], [-T, 0, 0], () => { f.slab('leafplastic', oval(0.195, 0.225).map(([a, b]) => [a, -b]).reverse(), 0.03, { tone: tint(tone, 1.04), z: 0.03, bevel: 0.01 }); f.slab('void', oval(0.115, 0.14).map(([a, b]) => [a, -b]).reverse(), 0.004, { z: 0.034, spread: 0 }); });
    f.within([0, 0.44, -0.13], [-0.16, 0, 0], () => f.slab('leafplastic', oval(0.19, 0.2).map(([a, b]) => [a, b + 0.2]), 0.025, { tone: tint(tone, 1.02), bevel: 0.01 }));
    bk(f, 'leafplastic', [0.245, 0.41, 0.06], [0.07, 0.05, 0.26], tint(tone, 0.95));
    for (let i = 0; i < 4; i++) bk(f, 'leafplastic', [0.245, 0.437, -0.02 + i * 0.05], [0.03, 0.006, 0.026], [[0.3, 0.6, 1], [1, 0.45, 0.55], [0.5, 0.9, 0.5], [0.8, 0.8, 0.8]][i], { bevel: 0.002 });
    // its mat, and the brush
    f.block('cloth', [0, 0.012, 0.27], [0.5, 0.02, 0.24], FLAT, { bevel: 0.009, tone: mat });
    for (const k of [-1, 1]) f.block('cloth', [k * 0.18, 0.012, 0.1], [0.14, 0.02, 0.12], FLAT, { bevel: 0.009, tone: mat });
    turned(f, 'leafplastic', [-0.27, 0, -0.24], [[0, 0.05], [0.1, 0.045], [0.13, 0.02], [0.36, 0.011]], 12, { tone });
  },
  // the old kind, let into a raised floor, its hood toward the wall
  squat(f, { tone = PALE }) {
    const line = [[0.03, 1], [0.045, 0.97], [0.035, 0.84], [-0.02, 0.72], [-0.05, 0.4]];
    f.sheet('leafplastic', (u, v) => { const [y, k] = line[Math.round(v * 4)]; const a = u * TAU; return [0.15 * k * Math.cos(a), y, 0.32 * k * Math.sin(a) + 0.02]; }, 26, 4, { loop: true, w: 1.4, d: 0.3, tone });
    f.block('puddle', [0, 0.0, 0.02], [0.16, 0.004, 0.4], FLAT, { bevel: 0.001 });
    f.sheet('leafplastic', (u, v) => { const a = u * Math.PI; return [0.15 * Math.cos(a), 0.04 + 0.2 * Math.sin(a) * (1 - v * 0.75), -0.29 + v * 0.13]; }, 16, 5, { w: 0.4, d: 0.2, flip: true, tone });
    f.sheet('leafplastic', (u, v) => { const a = u * Math.PI; return [0.15 * Math.cos(a), 0.04 + 0.2 * Math.sin(a) * (1 - v * 0.75), -0.291 + v * 0.13]; }, 16, 5, { w: 0.4, d: 0.2, tone });
    f.tube('brushed', [[0.2, 0, -0.34], [0.2, 1.3, -0.34]], 0.014, 8);
    bk(f, 'brushed', [0.2, 0.7, -0.3], [0.02, 0.02, 0.09]);
    slippers(f, 0.0, 0.52, [0.66, 0.34, 0.36], Math.PI);
  },
  // a deep tub for one, half its rolled lid drawn over warm water, the mixer on the wall
  bathtub(f, { tone = [1.0, 1.16, 1.2], lid = [1.2, 1.2, 1.14] }) {
    const [w, d, h] = [1.3, 0.8, 0.6];
    const wall = 0.07;
    for (const k of [-1, 1]) { bk(f, 'leafplastic', [0, h / 2, k * (d / 2 - wall / 2)], [w, h, wall], tone, { bevel: 0.022 }); bk(f, 'leafplastic', [k * (w / 2 - wall / 2), h / 2, 0], [wall, h, d - 0.02], tone, { bevel: 0.022 }); }
    f.sheet('leafplastic', (u, v) => [mix(-w / 2 + wall, w / 2 - wall, u), 0.09, mix(-d / 2 + wall, d / 2 - wall, v)], 2, 2, { w, d, flip: true, tone: tint(tone, 0.8) });
    f.sheet('ice', (u, v) => [mix(-w / 2 + wall, w / 2 - wall, u), 0.44 + 0.002 * Math.sin(u * 14 + v * 9), mix(-d / 2 + wall, d / 2 - wall, v)], 14, 10, { w, d, flip: true, tone: [0.3, 0.44, 0.44] });
    // the lid: slats that roll up
    for (let i = 0; i < 11; i++) bk(f, 'leafplastic', [-w / 2 + 0.05 + i * 0.055, h + 0.012, 0], [0.05, 0.018, d - 0.02], tint(lid, i % 2 ? 1 : 0.94), { bevel: 0.005 });
    for (let i = 0; i < 9; i++) { const [a, r] = [i * 0.95, 0.055 + i * 0.0055]; bk(f, 'leafplastic', [0.03 + r * Math.cos(a), h + 0.075 + r * Math.sin(a) * 0.7, 0], [0.05, 0.018, d - 0.02], lid, { rot: [0, 0, a + T], bevel: 0.005 }); }
    // a duck, and a basin on the rim
    f.stone('leafplastic', [0.42, 0.47, 0.1], [0.1, 0.06, 0.07], [0, 0.6, 0], { round: 1, n: 4, tone: [1.6, 1.2, 0.2] });
    f.stone('leafplastic', [0.46, 0.52, 0.07], [0.05, 0.05, 0.05], FLAT, { round: 1, n: 3, tone: [1.6, 1.2, 0.2] });
  },
  // where you wash before you get in: a low stool, a pail, bottles on a rack
  washplace(f, { tone = [1.1, 0.72, 0.7] }) {
    for (const k of [-0.12, 0.12]) bk(f, 'leafplastic', [-0.12, 0.12, k], [0.28, 0.24, 0.03], tone);
    bk(f, 'leafplastic', [-0.12, 0.25, 0], [0.32, 0.035, 0.28], tone, { bevel: 0.014 });
    turned(f, 'wood', [0.2, 0, 0.06], [[0, 0.105], [0.13, 0.125], [0.13, 0.112], [0.02, 0.1]], 18, { tone: 1.3, capTone: 0.8 });
    for (const y of [0.03, 0.1]) f.tube('brushed', loop(0.1155 + y * 0.12).map(([a, b]) => [0.2 + a, y, 0.06 + b]), 0.004, 5, { cap: false });
    [[1.1, 0.5, 0.6], [0.4, 0.7, 1.1], [1.2, 1.2, 1.1]].forEach((t, i) => bottle(f, 0.08 + i * 0.09, 0, -0.16, t, 0.2 + 0.02 * i, 0.034));
  },
  // a basin in a cupboard under its mirror, brushes in a glass
  washstand(f, { tone = PALE }) {
    const [w, d] = [0.64, 0.48];
    bk(f, 'leafplastic', [0, 0.39, -0.02], [w, 0.78, d - 0.04], tint(tone, 0.95));
    doorsOn(f, w - 0.02, 0.08, 0.72, 0.205, 2, tint(tone, 1.02), { kind: 'leafplastic' });
    // the basin
    const ring = (k, y) => Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * TAU; const c = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.7; return [(k * 0.235 * Math.cos(a)) / c, y, 0.02 + (k * 0.165 * Math.sin(a)) / c]; });
    f.sheet('leafplastic', (u, v) => { const [k, y] = [[1.32, 0.82], [1, 0.822], [0.92, 0.76], [0.62, 0.7], [0.1, 0.695]][Math.round(v * 4)]; return ring(k, y)[Math.round(u * 32)]; }, 32, 4, { loop: true, w: 1.6, d: 0.5, tone: tint(tone, 1.04) });
    bk(f, 'leafplastic', [0, 0.8, -0.2], [w, 0.06, 0.09], tone); bk(f, 'leafplastic', [0, 0.8, 0.215], [w, 0.05, 0.035], tone);
    for (const k of [-1, 1]) bk(f, 'leafplastic', [k * (w / 2 - 0.02), 0.8, 0], [0.04, 0.05, d - 0.04], tone);
    tap(f, [0, 0.83, -0.18], 0.15, 0.1);
    // the mirror's cupboard, a shelf and a tube over it
    bk(f, 'leafplastic', [0, 1.42, -0.2], [w, 0.8, 0.09], tone);
    f.within([0, 1.44, -0.155], FLAT, () => mirror(f, w - 0.1, 0.6));
    bk(f, 'leafplastic', [0, 1.08, -0.15], [w - 0.02, 0.018, 0.14], tint(tone, 1.04));
    cup(f, -0.2, 1.09, -0.13, [0.6, 0.9, 1.2]);
    for (const [a, t] of [[-0.215, [1.2, 0.3, 0.3]], [-0.19, [0.3, 0.6, 1.2]]]) f.tube('leafplastic', [[a, 1.1, -0.13], [a + 0.02, 1.27, -0.14]], 0.005, 5, { tone: t });
    bottle(f, 0.1, 1.09, -0.14, [0.4, 0.9, 0.7], 0.15, 0.024); bottle(f, 0.18, 1.09, -0.14, [1.2, 0.9, 1], 0.12, 0.028);
    towel(f, [w / 2 - 0.09, 0.72, 0.2], 0.18, 0.42, [0.5, 0.75, 0.9]);
  },
  // a washing machine with its lid up, powder and pegs over it
  washer(f, { tone = PALE }) {
    bk(f, 'leafplastic', [0, 0.46, 0], [0.56, 0.86, 0.54], tone, { bevel: 0.03 });
    bk(f, 'leafplastic', [0, 0.03, 0], [0.5, 0.06, 0.48], [0.4, 0.4, 0.42]);
    bk(f, 'leafplastic', [0, 0.94, -0.2], [0.56, 0.12, 0.14], tint(tone, 0.94), { rot: [-0.25, 0, 0] });
    for (let i = 0; i < 5; i++) bk(f, 'leafplastic', [-0.18 + i * 0.07, 0.965, -0.128], [0.04, 0.02, 0.012], i ? [0.6, 0.7, 0.8] : [1.2, 0.5, 0.3], { rot: [-0.25, 0, 0], bevel: 0.003 });
    turned(f, 'brushed', [0, 0.7, 0.04], [[0.196, 0.205], [0.17, 0.2], [0, 0.18], [0, 0.02]], 22, { cap: false, tone: 0.7 });
    f.sheet('cloth', (u, v) => { const a = u * TAU; return [0.17 * v * Math.cos(a), 0.8 + 0.05 * f.lump(u * 6, v * 3), 0.04 + 0.17 * v * Math.sin(a)]; }, 18, 6, { loop: true, w: 0.8, d: 0.3, flip: true, tone: [0.7, 0.75, 0.9] });
    bk(f, 'leafplastic', [0, 1.12, -0.13], [0.5, 0.4, 0.016], tint(tone, 1.03), { rot: [-0.12, 0, 0] });
    f.tube('rubber', [[-0.22, 0.86, -0.27], [-0.22, 1.2, -0.29], [-0.14, 1.34, -0.28]], 0.012, 7, { tone: 4 });
    bk(f, 'brushed', [-0.14, 1.36, -0.285], [0.05, 0.05, 0.03]);
  },
  // a basket of clothes
  basket(f) {
    f.sheet('ochre', (u, v) => { const a = u * TAU; const k = 0.85 + 0.15 * v; const c = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.6; return [(0.2 * k * Math.cos(a)) / c, 0.36 * v, (0.15 * k * Math.sin(a)) / c]; }, 48, 9, { loop: true, flip: true, both: true, w: 1.2, d: 0.36, tone: [1.05, 0.86, 0.6], shade: (u, v) => ((Math.round(u * 48) + Math.round(v * 9)) % 2 ? 0.72 : 1.1) });
    for (let i = 0; i < 4; i++) f.stone('cloth', [f.jit(0.07), 0.33 + i * 0.03, f.jit(0.04)], [0.26, 0.09, 0.2], [f.jit(0.2), i, f.jit(0.2)], { round: 0.8, rough: 0.16, n: 5, tone: [[0.3, 0.4, 0.62], [1.1, 1.08, 1], [0.7, 0.3, 0.26], [0.42, 0.5, 0.4]][i] });
  },
  // the kitchen: steel top and sink, a gas ring in its bay, cupboards under and over, a hood, tiles between
  // win: the window behind it in its own frame, [from, to, sill], which its tiles, hood and cupboard leave free
  sink(f, { tone = [1.0, 0.94, 0.76], tile = [1.2, 1.22, 1.16], win = null }) {
    const [W, D, H] = [2.04, 0.6, 0.82];
    bk(f, 'paint', [-0.32, H / 2 + 0.03, -0.02], [1.4, H - 0.1, D - 0.04], tint(tone, 0.8));
    bk(f, 'dark', [0, 0.04, -0.03], [W, 0.08, D - 0.1], 0.5);
    doorsOn(f, 1.38, 0.1, 0.6, D / 2 - 0.02, 3, tone, { x: -0.32 });
    for (let i = 0; i < 3; i++) bk(f, 'paint', [-0.78 + i * 0.46, 0.695, D / 2 - 0.02], [0.452, 0.16, 0.02], tint(tone, 1.02));
    f.block('brushed', [-0.32, H, 0], [1.4, 0.035, D], FLAT, { bevel: 0.01, tone: STEEL });
    bk(f, 'brushed', [-0.32, H + 0.05, -D / 2 + 0.012], [1.4, 0.09, 0.02], STEEL);
    // the sink
    const [sx, sw, sd, deep] = [-0.6, 0.62, 0.4, 0.16];
    for (const k of [-1, 1]) { f.sheet('brushed', (u, v) => [sx + (u - 0.5) * sw, H + 0.02 - v * deep, k * (sd / 2)], 1, 1, { w: sw, d: deep, flip: k > 0, tone: 0.6 }); f.sheet('brushed', (u, v) => [sx + k * (sw / 2), H + 0.02 - v * deep, (u - 0.5) * sd], 1, 1, { w: sd, d: deep, flip: k < 0, tone: 0.6 }); }
    f.block('void', [sx, H + 0.0195, 0], [sw, 0.004, sd], FLAT, { bevel: 0.001, tone: 5 });
    f.tube('brushed', [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => [sx + (a * sw) / 2, H + 0.022, (b * sd) / 2]), 0.009, 6, { cap: false });
    tap(f, [sx, H + 0.02, -0.25], 0.2, 0.2);
    // a drying rack with bowls, a board and knife, soap
    for (let i = 0; i < 7; i++) f.tube('brushed', [[-0.2 + i * 0.045, H + 0.03, -0.16], [-0.2 + i * 0.045, H + 0.13, -0.17]], 0.003, 4);
    for (let i = 0; i < 4; i++) f.within([-0.18 + i * 0.07, H + 0.1, -0.08], [0, 0, 0.2], () => f.tube('leafplastic', [[0, 0, 0], [0.012, 0, 0], [0.018, 0, 0]], [0.05, 0.075, 0.08], 16, { tone: i % 2 ? [0.5, 0.7, 1.1] : PALE }));
    bk(f, 'wood', [0.16, H + 0.03, 0.08], [0.24, 0.02, 0.36], [1.3, 1.05, 0.76], { rot: [0, 0.06, 0] });
    bottle(f, -0.94, H + 0.02, -0.2, [0.4, 1.0, 0.5], 0.2, 0.034);
    f.stone('cloth', [-0.85, H + 0.035, -0.2], [0.09, 0.035, 0.06], FLAT, { round: 0.4, n: 3, tone: [1.4, 1.2, 0.3] });
    // the gas ring in its lower bay
    bk(f, 'paint', [0.71, 0.31, -0.02], [0.62, 0.58, D - 0.04], tint(tone, 0.8));
    doorsOn(f, 0.6, 0.1, 0.58, D / 2 - 0.02, 1, tone, { x: 0.71 });
    bk(f, 'brushed', [0.71, 0.625, 0], [0.63, 0.03, D], STEEL);
    f.within([0.71, 0.64, 0.02], FLAT, () => {
      bk(f, 'hull', [0, 0.075, 0], [0.57, 0.13, 0.42], [0.9, 0.86, 0.74], { bevel: 0.016 });
      bk(f, 'iron', [0, 0.145, -0.02], [0.53, 0.012, 0.34], 1.3);
      for (const k of [-1, 1]) {
        turned(f, 'iron', [k * 0.14, 0.15, -0.02], [[0, 0.05], [0.014, 0.045]], 14, { tone: 1.6 });
        for (let i = 0; i < 4; i++) f.plank('iron', [k * 0.14 + 0.035 * Math.cos(i * T + 0.78), 0.172, -0.02 + 0.035 * Math.sin(i * T + 0.78)], [k * 0.14 + 0.115 * Math.cos(i * T + 0.78), 0.172, -0.02 + 0.115 * Math.sin(i * T + 0.78)], 0.012, 0.02, { tone: 1.2 });
        f.tube('rubber', [[k * 0.18, 0.075, 0.21], [k * 0.18, 0.075, 0.235]], 0.028, 14, { tone: 2 });
      }
      pot(f, [-0.14, 0.184, -0.02], 0.1, [1.1, 0.62, 0.3]);
      kettle(f, [0.14, 0.184, -0.02], [1.1, 1.05, 0.9]);
    });
    // tiles up the wall, their joints
    const clear = (a, b) => !win || b < win[0] - 0.08 || a > win[1] + 0.08;
    const strips = win ? [[-W / 2, Math.max(-W / 2, win[0] - 0.09), 1.42], [Math.max(-W / 2, win[0] - 0.09), Math.min(W / 2, win[1] + 0.09), Math.min(1.42, win[2] - 0.09)], [Math.min(W / 2, win[1] + 0.09), W / 2, 1.42]] : [[-W / 2, W / 2, 1.42]];
    for (const [a, b, top] of strips) if (b - a > 0.02) {
      f.sheet('leafplastic', (u, v) => [mix(a, b, u), mix(0.64, top, v), -D / 2 - 0.008], 8, 4, { w: b - a, d: top - 0.64, flip: true, tone: tile });
      f.fine(() => { for (let x = -W / 2 + 0.12; x < W / 2; x += 0.12) if (x > a && x < b) f.plank('plaster', [x, 0.88, -D / 2 - 0.0065], [x, top, -D / 2 - 0.0065], 0.005, 0.002, { n: [0, 0, 1], bevel: 0.0005, tone: 0.7 }); for (let y = 1; y < top; y += 0.12) f.plank('plaster', [a, y, -D / 2 - 0.0063], [b, y, -D / 2 - 0.0063], 0.005, 0.002, { n: [0, 0, 1], bevel: 0.0005, tone: 0.7 }); });
    }
    // the hood over the ring, ladles on a rail, a cupboard where no window is
    if (clear(0.41, 1.01)) f.within([0.71, 1.62, -0.06], FLAT, () => {
      f.sheet('brushed', (u, v) => { const a = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]][Math.round(u * 4)]; const k = [1, 1, 0.55, 0.5][Math.round(v * 3)]; return [a[0] * 0.3 * k, [-0.02, 0.05, 0.24, 0.66][Math.round(v * 3)], a[1] * 0.23 * k]; }, 4, 3, { w: 2, d: 0.7, flip: true, tone: 0.7 });
      bk(f, 'void', [0, -0.012, 0], [0.56, 0.006, 0.42]);
      for (let i = 0; i < 6; i++) bk(f, 'steel', [0, -0.017, -0.17 + i * 0.068], [0.5, 0.006, 0.02], 1.4, { bevel: 0.001 });
    });
    if (clear(0.24, 0.5)) f.tube('brushed', [[0.24, 1.3, -0.27], [0.54, 1.3, -0.27]], 0.006, 6);
    if (clear(0.24, 0.5)) for (let i = 0; i < 3; i++) { f.tube('brushed', [[0.29 + i * 0.09, 1.3, -0.262], [0.29 + i * 0.09, 1.1, -0.262]], 0.004, 5); f.stone('brushed', [0.29 + i * 0.09, 1.08, -0.255], [0.05 - i * 0.004, 0.06, 0.02], FLAT, { round: 0.9, n: 3 }); }
    for (const [x, w] of [[0.16, 0.42], [-0.72, 0.6]]) if (clear(x - w / 2, x + w / 2)) { bk(f, 'paint', [x, 1.82, -0.16], [w, 0.62, 0.3], tint(tone, 0.85)); doorsOn(f, w, 1.52, 2.12, -0.002, 1, tone, { x }); }
  },
  // a refrigerator with notes on its door, a toaster on top
  icebox(f, { tone = [1.14, 1.16, 1.1] }) {
    bk(f, 'leafplastic', [0, 0.82, -0.02], [0.6, 1.56, 0.58], tint(tone, 0.94), { bevel: 0.02 });
    bk(f, 'rubber', [0, 0.03, -0.02], [0.54, 0.06, 0.5], 1.4);
    for (const [y, h] of [[1.36, 0.46], [0.58, 1.04]]) { bk(f, 'leafplastic', [0, y, 0.285], [0.6, h, 0.05], tone, { bevel: 0.018 }); bk(f, 'brushed', [-0.25, y - (h > 1 ? -0.34 : 0.1), 0.325], [0.024, 0.2, 0.026]); }
    [[0.06, 1.42, 0.09, 0.12, [1.5, 1.4, 0.5]], [0.17, 1.36, 0.08, 0.1, [1.4, 1.4, 1.4]], [0.02, 0.9, 0.16, 0.22, [1.45, 1.45, 1.4]], [0.18, 0.96, 0.07, 0.07, [0.6, 1.1, 1.5]]].forEach(([x, y, w, h, t]) => { bk(f, 'paint', [x, y, 0.3115], [w, h, 0.002], t, { rot: [0, 0, f.jit(0.1)], bevel: 0.0005 }); f.stone('red', [x, y + h / 2 - 0.012, 0.316], [0.02, 0.02, 0.01], FLAT, { round: 1, n: 2, tone: 2 }); });
    f.within([0.02, 1.6, 0], FLAT, () => { bk(f, 'leafplastic', [0, 0.115, 0], [0.36, 0.2, 0.26], [0.9, 0.3, 0.24], { bevel: 0.02 }); bk(f, 'puddle', [-0.04, 0.115, 0.131], [0.24, 0.13, 0.004]); f.tube('leafplastic', [[0.14, 0.15, 0.13], [0.14, 0.15, 0.15]], 0.02, 12, { tone: PALE }); });
  },
  // a table to eat at, laid for some
  diner(f, { tone = WOOD, laid = 2, cloth = null }) {
    bk(f, 'wood', [0, 0.7, 0], [1.18, 0.035, 0.74], tone, { bevel: 0.012 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('wood', [a * 0.52, 0, b * 0.3], [a * 0.52, 0.68, b * 0.3], 0.055, 0.055, { n: [0, 0, 1], tone: tint(tone, 0.8) });
    for (const b of [-1, 1]) f.plank('wood', [-0.52, 0.64, b * 0.3], [0.52, 0.64, b * 0.3], 0.07, 0.022, { n: [0, 0, 1], tone: tint(tone, 0.8) });
    for (const a of [-1, 1]) f.plank('wood', [a * 0.52, 0.64, -0.3], [a * 0.52, 0.64, 0.3], 0.07, 0.022, { n: [1, 0, 0], tone: tint(tone, 0.8) });
    if (cloth) f.block('cloth', [0, 0.7215, 0], [0.98, 0.006, 0.6], FLAT, { bevel: 0.002, tone: cloth });
    const y = cloth ? 0.7245 : 0.7175;
    for (let i = 0; i < laid; i++) f.within([i % 2 ? 0.28 : -0.28, y, i < 2 ? 0.2 : -0.2], [0, i < 2 ? 0 : Math.PI, 0], () => {
      turned(f, 'leafplastic', [-0.09, 0, 0], [[0, 0.025], [0.02, 0.05], [0.055, 0.06]], 14, { tone: [0.4, 0.56, 0.9], capTone: 2.2 });
      turned(f, 'red', [0.06, 0, 0], [[0, 0.03], [0.02, 0.05], [0.06, 0.056]], 14, { tone: 0.8, capTone: 0.4 });
      for (const k of [0, 0.012]) f.tube('wood', [[-0.12, 0.006, 0.08 + k], [0.11, 0.006, 0.08 + k]], 0.003, 5, { tone: 0.8 });
    });
    // sauce, sticks in a pot, a dish of tangerines
    bottle(f, 0.02, y, -0.04, [0.12, 0.07, 0.05], 0.13, 0.022); bk(f, 'red', [0.02, y + 0.14, -0.04], [0.02, 0.02, 0.02], 1.6);
    turned(f, 'leafplastic', [0.1, y, -0.06], [[0, 0.03], [0.09, 0.034]], 12, { tone: [0.9, 0.8, 0.6], capTone: 0.3 });
    for (let i = 0; i < 5; i++) f.tube('wood', [[0.1 + f.jit(0.015), y + 0.03, -0.06 + f.jit(0.015)], [0.1 + f.jit(0.05), y + 0.19, -0.06 + f.jit(0.05)]], 0.003, 4, { tone: i % 2 ? 0.6 : [0.9, 0.2, 0.15] });
  },
  seat(f, { tone = WOOD, pad = [0.62, 0.3, 0.24] }) {
    for (const a of [-1, 1]) { f.plank('wood', [a * 0.18, 0, 0.18], [a * 0.18, 0.42, 0.17], 0.035, 0.035, { n: [0, 0, 1], tone: tint(tone, 0.85) }); f.plank('wood', [a * 0.18, 0, -0.2], [a * 0.175, 0.86, -0.2], 0.035, 0.035, { n: [0, 0, 1], tone: tint(tone, 0.85) }); }
    bk(f, 'wood', [0, 0.42, -0.01], [0.4, 0.03, 0.4], tone);
    bk(f, 'cloth', [0, 0.45, 0], [0.37, 0.045, 0.37], pad, { bevel: 0.02 });
    for (const y of [0.6, 0.71, 0.82]) f.plank('wood', [-0.175, y, -0.2], [0.175, y, -0.2], 0.055, 0.018, { n: [0, 0, 1], tone });
  },
  // a dresser with glass doors over drawers, plates standing in it
  cupboard(f, { tone = TEAK }) {
    const [w, d, h] = [0.92, 0.4, 1.86];
    bk(f, 'wood', [0, h / 2, -d / 2 + 0.01], [w, h, 0.02], tint(tone, 0.6));
    for (const k of [-1, 1]) bk(f, 'wood', [k * (w / 2 - 0.012), h / 2, 0], [0.024, h, d], tone);
    for (const y of [0.05, 0.78, 1.12, 1.46, h - 0.012]) bk(f, 'wood', [0, y, 0], [w - 0.03, 0.024, d - 0.01], tone);
    doorsOn(f, w - 0.05, 0.07, 0.56, d / 2 - 0.012, 2, tint(tone, 1.05), { kind: 'wood', knob: 'brass' });
    for (const k of [-1, 1]) { bk(f, 'wood', [k * 0.22, 0.67, d / 2 - 0.012], [0.42, 0.17, 0.02], tint(tone, 1.05)); bk(f, 'brass', [k * 0.22, 0.67, d / 2 + 0.006], [0.1, 0.014, 0.018]); }
    for (const y of [0.792, 1.132, 1.472]) for (let i = 0; i < 6; i++) {
      const x = -0.34 + i * 0.136;
      if (i % 3 === 0) f.within([x, y + 0.105, -0.08], [0.24, 0, 0], () => f.tube('leafplastic', [[0, 0, 0], [0, 0, 0.008], [0, 0, 0.016]], [0.05, 0.09, 0.1], 18, { tone: [[0.5, 0.7, 1.1], PALE, [0.8, 0.5, 0.36]][(i / 3 + Math.round(y * 3)) % 3] }));
      else for (let j = 0; j < 1 + (i % 3); j++) turned(f, 'leafplastic', [x, y + j * 0.028, 0.02], [[0, 0.028], [0.02, 0.05], [0.05, 0.058]], 12, { tone: [[1.1, 1.05, 0.9], [0.44, 0.6, 0.9], [0.86, 0.42, 0.3]][(i + j) % 3], capTone: 0.6 });
    }
    for (const k of [-1, 1]) { f.within([k * 0.215, 1.31, d / 2 - 0.006], FLAT, () => { f.slab('glasspane', oblong(0.4, 1.02), 0.004, { spread: 0 }); for (const s of [-1, 1]) { bk(f, 'wood', [s * 0.205, 0, 0], [0.03, 1.08, 0.02], tone); bk(f, 'wood', [0, s * 0.525, 0], [0.42, 0.03, 0.02], tone); } }); }
    // the rice cooker and a pot of tea stand on the ledge when it is open
    turned(f, 'leafplastic', [0.22, h, 0], [[0, 0.12], [0.02, 0.135], [0.16, 0.14], [0.2, 0.1], [0.215, 0.03]], 20, { tone: PINK });
  },
  // a deep television on its low stand, a tape machine under it, ornaments on top
  tvset(f, { on = true, tone = DARK }) {
    bk(f, 'wood', [0, 0.2, 0], [0.98, 0.03, 0.44], tone); bk(f, 'wood', [0, 0.42, 0], [0.98, 0.03, 0.44], tone); bk(f, 'wood', [0, 0.03, 0], [0.98, 0.03, 0.44], tone);
    for (const k of [-1, 1]) bk(f, 'wood', [k * 0.476, 0.22, 0], [0.028, 0.42, 0.44], tone);
    bk(f, 'wood', [0, 0.22, -0.21], [0.94, 0.4, 0.014], tint(tone, 0.6));
    bk(f, 'rubber', [-0.16, 0.26, 0.02], [0.42, 0.09, 0.32], 1.7); bk(f, 'puddle', [-0.06, 0.262, 0.182], [0.16, 0.03, 0.004]);
    for (let i = 0; i < 7; i++) bk(f, 'paint', [0.14 + i * 0.033, 0.285, 0.05], [0.028, 0.13, 0.2], SPINES[(i * 3) % 8], { bevel: 0.002 });
    for (let i = 0; i < 3; i++) bk(f, 'paint', [-0.2, 0.06 + i * 0.024, 0.03], [0.26, 0.018, 0.2], SPINES[i + 2], { rot: [0, f.jit(0.2), 0], bevel: 0.002 });
    const no = on ? next(f) : 0;
    f.within([0, 0.436, 0], FLAT, () => {
      bk(f, 'leafplastic', [0, 0.29, 0.09], [0.72, 0.56, 0.2], [0.36, 0.36, 0.38], { bevel: 0.03 });
      f.within([0, 0.29, -0.09], FLAT, () => f.sheet('leafplastic', (u, v) => { const a = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]][Math.round(u * 4)]; const k = 1 - 0.42 * v; return [a[0] * 0.33 * k, a[1] * 0.25 * k, 0.1 - v * 0.2]; }, 4, 3, { w: 2, d: 0.2, tone: [0.3, 0.3, 0.32] }));
      f.within([0, 0.31, 0.192], FLAT, () => f.pane(on ? `telly${no}` : 'dead', [[-0.27, -0.2], [0, -0.215], [0.27, -0.2], [0.285, 0], [0.27, 0.2], [0, 0.215], [-0.27, 0.2], [-0.285, 0]]));
      for (const k of [-1, 1]) for (let i = 0; i < 6; i++) bk(f, 'rubber', [k * 0.325, 0.16 + i * 0.05, 0.191], [0.02, 0.02, 0.004], 0.8, { bevel: 0.001 });
      bk(f, 'leafplastic', [0.24, 0.04, 0.192], [0.12, 0.02, 0.006], 1);
      f.block('cloth', [0, 0.576, 0.07], [0.4, 0.004, 0.2], [0, 0.04, 0], { bevel: 0.001, tone: [1.2, 1.15, 1] });
      if (on) f.mark('light', [0, 0.3, 0.6], { colour: 'telly', power: 1.8, reach: 4, lamp: no, what: 'television' });
    });
    // a carved bear with its salmon
    f.within([0.12, 1.012, 0.07], [0, -0.3, 0], () => { f.stone('dark', [0, 0.07, 0], [0.2, 0.12, 0.1], FLAT, { round: 0.9, rough: 0.08, n: 5, tone: 0.8 }); f.stone('dark', [0.1, 0.08, 0.01], [0.08, 0.08, 0.08], FLAT, { round: 0.9, rough: 0.08, n: 4, tone: 0.8 }); for (const a of [-0.06, 0.06]) for (const b of [-0.03, 0.03]) f.tube('dark', [[a, 0.06, b], [a, 0, b]], 0.022, 6, { tone: 0.8 }); f.stone('steel', [0.14, 0.055, 0.02], [0.04, 0.03, 0.13], [0, 0.3, 0], { round: 0.95, n: 3, tone: [1.6, 1, 0.8] }); });
  },
  // a closet as deep as a futon is wide: one paper door slid open on folded bedding and boxes
  closet(f, { w = 1.7, tone = [1.08, 1.0, 0.84], stripe = [0.42, 0.52, 0.56], high = 2.3 }) {
    const d = 0.8;
    const H = high;
    bk(f, 'plaster', [0, H / 2, -d / 2 + 0.01], [w, H, 0.02], [0.8, 0.72, 0.56]);
    for (const k of [-1, 1]) bk(f, 'plaster', [k * (w / 2 - 0.01), H / 2, 0], [0.02, H, d - 0.02], [0.8, 0.72, 0.56]);
    for (const y of [0.05, 0.86, 1.86]) bk(f, 'wood', [0, y, -0.03], [w - 0.03, 0.04, d - 0.1], [1.1, 0.9, 0.66]);
    for (const k of [-1, 0, 1]) f.plank('dark', [k * (w / 2 - 0.03), 0, d / 2 - 0.03], [k * (w / 2 - 0.03), k ? H : 0, d / 2 - 0.03], 0.06, 0.07, { n: [0, 0, 1], tone: 1.5 });
    for (const y of [0.025, 1.88, H - 0.03]) f.plank('dark', [-w / 2, y, d / 2 - 0.03], [w / 2, y, d / 2 - 0.03], 0.05, 0.08, { n: [0, 0, 1], tone: 1.5 });
    // folded futons above, a box and a fan below
    const heap = [[0.5, 0.6, 0.86], [1.15, 1.1, 1], [0.86, 0.5, 0.46], [1.12, 1.1, 1.0], [0.4, 0.5, 0.42]];
    heap.forEach((t, i) => f.block('cloth', [w / 4 + f.jit(0.01), 0.95 + i * 0.125, -0.04], [w / 2 - 0.1, 0.12, d - 0.2], [0, f.jit(0.02), 0], { bevel: 0.05, wear: 0.012, tone: t }));
    for (let i = 0; i < 2; i++) bk(f, 'ochre', [w * 0.13 + i * 0.36, 0.22, -0.02], [0.32, 0.3, 0.44], [1.1, 0.82, 0.56]);
    for (let i = 0; i < 2; i++) bk(f, 'ochre', [w * 0.16 + i * 0.4, 2.0, -0.05], [0.34, 0.2, 0.4], [1.05, 0.8, 0.54]);
    // the paper doors, both at the left, and the shut ones over them
    for (const [x, z] of [[-w / 4 + 0.01, d / 2 - 0.015], [-w / 4 + 0.05, d / 2 - 0.05]]) fusuma(f, [x, 0.96, z], w / 2 - 0.02, 1.8, { tone, stripe });
    for (const k of [-1, 1]) fusuma(f, [k * w * 0.25, (1.9 + H - 0.05) / 2, d / 2 - (k > 0 ? 0.015 : 0.045)], w / 2 - 0.01, H - 1.97, { tone, stripe });
  },
  // the alcove for the best things of the house: a scroll, a vase, a post left as the tree grew
  alcove(f, { words = '雪月花', w = 1.7, high = 2.3, scroll }) {
    const d = 0.6;
    bk(f, 'plaster', [0, high / 2, -d / 2 + 0.01], [w, high, 0.02], [0.72, 0.74, 0.58]);
    for (const k of [-1, 1]) bk(f, 'plaster', [k * (w / 2 - 0.01), high / 2, 0], [0.02, high, d - 0.02], [0.72, 0.74, 0.58]);
    bk(f, 'dark', [0, 0.05, 0], [w, 0.1, d], [1.5, 1.1, 0.85], { bevel: 0.012 });
    f.tube('log', [[w / 2 - 0.05, 0, d / 2 - 0.05], [w / 2 - 0.06, high * 0.5, d / 2 - 0.05], [w / 2 - 0.045, high, d / 2 - 0.05]], [0.062, 0.05, 0.056], 12, { rough: 0.1, tone: [1.25, 0.95, 0.7] });
    f.plank('dark', [-w / 2, 1.96, d / 2 - 0.06], [w / 2 - 0.08, 1.96, d / 2 - 0.06], 0.1, 0.05, { n: [0, 0, 1], tone: 1.6 });
    f.sheet('plaster', (u, v) => [mix(-w / 2, w / 2 - 0.06, u), mix(2, high, v), d / 2 - 0.07], 6, 2, { w, d: 0.3, flip: true, tone: [1.0, 0.92, 0.74] });
    scroll?.(f, [-0.22, 1.2, -d / 2 + 0.03], words, { w: 0.4, h: 1.25 });
    f.within([0.42, 0.1, -0.02], FLAT, () => {
      turned(f, 'leafplastic', FLAT, [[0, 0.06], [0.05, 0.1], [0.2, 0.11], [0.3, 0.05], [0.33, 0.06]], 18, { tone: [0.2, 0.3, 0.32], capTone: 0.3 });
      for (const [a, b, h] of [[0.18, 0.1, 0.5], [-0.12, 0.12, 0.42], [0.06, 0.06, 0.62]]) { f.tube('bark', [[0, 0.3, 0], [a * 0.5, 0.3 + h * 0.5, b * 0.5], [a, 0.3 + h, b]], [0.009, 0.006, 0.003], 6); for (let i = 0; i < 7; i++) f.stone('petal', [a * (0.4 + i * 0.09), 0.3 + h * (0.45 + i * 0.08), b * (0.4 + i * 0.09) + f.jit(0.02)], [0.03, 0.022, 0.03], [f.r(), f.r(), 0], { round: 0.8, n: 2, tone: [0.9, 0.62, 0.68] }); }
    });
    f.within([-0.62, 0.1, 0.05], [0, 0.3, 0], () => { bk(f, 'dark', [0, 0.02, 0], [0.24, 0.03, 0.16], 1.3); f.stone('red', [0, 0.09, 0], [0.1, 0.12, 0.1], FLAT, { round: 1, n: 4, tone: 1.2 }); });
  },
  // a western bed, its cover drawn up
  westbed(f, { cloth = [0.36, 0.46, 0.62], tone = WOOD, bare = false, quilt }) {
    for (const [z, h] of [[-1, 0.86], [1, 0.42]]) { bk(f, 'wood', [0, h / 2 + 0.06, z * 1.0], [1.0, h - 0.1, 0.04], tone); for (const k of [-1, 1]) f.plank('wood', [k * 0.48, 0, z * 1.0], [k * 0.48, h + 0.02, z * 1.0], 0.055, 0.055, { n: [0, 0, 1], tone: tint(tone, 0.9) }); }
    for (const k of [-1, 1]) f.plank('wood', [k * 0.48, 0.26, -0.98], [k * 0.48, 0.26, 0.98], 0.13, 0.028, { n: [1, 0, 0], tone });
    f.block('cloth', [0, 0.36, 0], [0.92, 0.18, 1.92], FLAT, { bevel: 0.05, tone: [1.12, 1.1, 1.02] });
    f.stone('cloth', [0, 0.5, -0.76], [0.6, 0.15, 0.34], [0.1, 0, 0], { round: 0.7, rough: 0.03, n: 5, tone: [1.2, 1.18, 1.1] });
    if (!bare) quilt(f, 0.94, 1.9, 0.43, cloth, { drop: 0.16, from: 0.24 });
    else f.block('cloth', [0.1, 0.5, 0.55], [0.6, 0.1, 0.5], [0, 0.3, 0], { bevel: 0.045, tone: cloth });
  },
  // a desk by a window: a computer of its time, a lamp, what is being worked on
  studydesk(f, { tone = WOOD, pc = true, on = false }) {
    bk(f, 'wood', [0, 0.71, 0], [1.1, 0.03, 0.6], tone);
    bk(f, 'wood', [0.38, 0.38, -0.01], [0.32, 0.6, 0.54], tint(tone, 0.85));
    for (let i = 0; i < 3; i++) { bk(f, 'wood', [0.38, 0.2 + i * 0.19, 0.27], [0.3, 0.18, 0.018], tint(tone, 1.04)); bk(f, 'brushed', [0.38, 0.22 + i * 0.19, 0.284], [0.09, 0.012, 0.014]); }
    for (const z of [-0.26, 0.26]) f.plank('wood', [-0.51, 0, z], [-0.51, 0.7, z], 0.045, 0.045, { n: [0, 0, 1], tone: tint(tone, 0.85) });
    bk(f, 'wood', [-0.08, 0.5, -0.28], [0.9, 0.3, 0.018], tint(tone, 0.8));
    if (pc) f.within([-0.14, 0.725, -0.06], [0, 0.1, 0], () => {
      const beige = [1.15, 1.06, 0.84];
      bk(f, 'leafplastic', [0, 0.05, 0], [0.42, 0.1, 0.4], beige, { bevel: 0.01 }); bk(f, 'rubber', [0.1, 0.055, 0.201], [0.13, 0.02, 0.004]);
      bk(f, 'leafplastic', [0, 0.29, 0], [0.38, 0.34, 0.34], beige, { bevel: 0.03 });
      const no = on ? next(f) : 0;
      f.within([0, 0.3, 0.173], FLAT, () => f.pane(on ? `screen${no}` : 'dead', oblong(0.28, 0.21)));
      if (on) f.mark('light', [0, 0.32, 0.5], { colour: 'screen', power: 1.3, reach: 3.4, lamp: no, what: 'computer' });
      bk(f, 'leafplastic', [0.02, 0.014, 0.29], [0.42, 0.022, 0.14], beige, { rot: [0.06, 0, 0] });
      f.fine(() => { for (let i = 0; i < 4; i++) for (let j = 0; j < 12; j++) bk(f, 'leafplastic', [-0.165 + j * 0.031, 0.029, 0.245 + i * 0.029], [0.024, 0.008, 0.022], (i + j) % 7 ? tint(beige, 1.06) : 0.8, { bevel: 0.002 }); });
    });
    // its lamp on a bent arm, a jar of pencils, paper
    const no = next(f);
    f.within([0.42, 0.725, -0.18], [0, 0.5, 0], () => {
      turned(f, 'leafplastic', FLAT, [[0, 0.075], [0.02, 0.07]], 16, { tone: [0.3, 0.34, 0.4] });
      f.tube('brushed', [[0, 0.02, 0], [0, 0.26, -0.05], [-0.16, 0.44, 0.06]], 0.007, 6);
      f.within([-0.18, 0.43, 0.08], [0.5, 0, 0.5], () => { f.tube('leafplastic', [[0, 0.05, 0], [0, 0.03, 0], [0, -0.05, 0]], [0.02, 0.04, 0.075], 16, { cap: false, tone: [0.3, 0.34, 0.4] }); f.stone(`glow:tube${no}`, [0, -0.03, 0], [0.09, 0.03, 0.09], FLAT, { round: 1, rough: 0, n: 3 }); });
      f.mark('light', [-0.22, 0.3, 0.14], { colour: 'tube', power: 2.2, reach: 4, lamp: no, what: 'desk lamp' });
    });
    turned(f, 'leafplastic', [0.24, 0.725, -0.2], [[0, 0.034], [0.1, 0.036]], 12, { tone: [0.5, 0.7, 1], capTone: 0.2 });
    for (let i = 0; i < 6; i++) f.tube('paint', [[0.24 + f.jit(0.02), 0.74, -0.2 + f.jit(0.02)], [0.24 + f.jit(0.05), 0.92, -0.2 + f.jit(0.05)]], 0.004, 5, { tone: SPINES[i] });
    for (let i = 0; i < 4; i++) bk(f, 'paint', [0.24 + f.jit(0.03), 0.727 + i * 0.002, 0.12 + f.jit(0.03)], [0.21, 0.0015, 0.29], [1.3, 1.28, 1.2], { rot: [0, f.jit(0.3), 0], bevel: 0.0004 });
  },
  swivel(f, { cloth = [0.24, 0.3, 0.4] }) {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; f.plank('iron', [0, 0.09, 0], [0.24 * Math.cos(a), 0.06, 0.24 * Math.sin(a)], 0.035, 0.025, { tone: 1.6 }); f.stone('rubber', [0.24 * Math.cos(a), 0.027, 0.24 * Math.sin(a)], [0.045, 0.054, 0.045], FLAT, { round: 0.9, n: 3 }); }
    f.tube('steel', [[0, 0.08, 0], [0, 0.42, 0]], 0.022, 10);
    f.block('cloth', [0, 0.46, 0], [0.44, 0.08, 0.43], FLAT, { bevel: 0.035, tone: cloth });
    f.plank('iron', [0, 0.44, -0.16], [0, 0.74, -0.24], 0.05, 0.02, { n: [0, 0, 1], tone: 1.6 });
    f.block('cloth', [0, 0.8, -0.22], [0.4, 0.34, 0.06], [-0.12, 0, 0], { bevel: 0.03, tone: cloth });
  },
  // a wardrobe, one door ajar on its clothes, a suitcase on top
  wardrobe(f, { tone = TEAK }) {
    const [w, d, h] = [0.92, 0.54, 1.86];
    bk(f, 'wood', [0, h / 2, -d / 2 + 0.012], [w, h, 0.02], tint(tone, 0.5));
    for (const k of [-1, 1]) bk(f, 'wood', [k * (w / 2 - 0.012), h / 2, 0], [0.024, h, d], tone);
    for (const y of [0.06, 0.42, h - 0.012]) bk(f, 'wood', [0, y, 0], [w - 0.03, 0.03, d - 0.01], tone);
    f.tube('brushed', [[-w / 2, 1.66, -0.02], [w / 2, 1.66, -0.02]], 0.012, 7);
    for (let i = 0; i < 7; i++) { const x = -0.02 + i * 0.062; f.sheet('cloth', (u, v) => [x + 0.022 * Math.cos(u * TAU), 1.62 - v * (0.8 + 0.1 * (i % 3)), -0.02 + 0.2 * Math.sin(u * TAU) * (0.5 + 0.5 * v)], 12, 5, { loop: true, flip: true, w: 0.8, d: 0.9, tone: SPINES[(i * 5 + 2) % 8] }); }
    bk(f, 'wood', [-0.23, 1.14, d / 2 - 0.008], [0.45, 1.4, 0.022], tint(tone, 1.05)); bk(f, 'brass', [-0.04, 1.1, d / 2 + 0.01], [0.014, 0.12, 0.016]);
    f.within([w / 2 - 0.01, 1.14, d / 2 - 0.008], [0, 1.0, 0], () => { bk(f, 'wood', [-0.225, 0, 0], [0.45, 1.4, 0.022], tint(tone, 1.05)); bk(f, 'puddle', [-0.225, 0.05, -0.013], [0.3, 1.1, 0.004]); });
    for (const k of [-1, 1]) { bk(f, 'wood', [k * 0.225, 0.24, d / 2 - 0.008], [0.44, 0.33, 0.022], tint(tone, 1.05)); bk(f, 'brass', [k * 0.225, 0.26, d / 2 + 0.01], [0.12, 0.014, 0.016]); }
    f.within([-0.04, h, 0], [0, 0.1, 0], () => { bk(f, 'cloth', [0, 0.11, 0], [0.62, 0.2, 0.4], [0.36, 0.22, 0.15], { bevel: 0.03 }); for (const k of [-0.18, 0.18]) bk(f, 'brass', [k, 0.13, 0.2], [0.04, 0.05, 0.012]); });
  },
  // a small electric heater with a fan, humming on the floor
  heatfan(f, { tone = [1.1, 1.08, 1.0] }) {
    const lamp = next(f);
    bk(f, 'leafplastic', [0, 0.24, 0], [0.42, 0.44, 0.19], tone, { bevel: 0.025 });
    bk(f, 'leafplastic', [0, 0.012, 0], [0.48, 0.024, 0.26], tint(tone, 0.7));
    bk(f, 'void', [-0.03, 0.22, 0.094], [0.32, 0.26, 0.008]);
    f.sheet(`glow:ember${lamp}`, (u, v) => [mix(-0.17, 0.11, u), mix(0.12, 0.32, v), 0.0998], 2, 2, { w: 0.3, d: 0.2, flip: true });
    for (let i = 0; i < 9; i++) bk(f, 'leafplastic', [-0.03, 0.105 + i * 0.029, 0.103], [0.32, 0.007, 0.012], tint(tone, 0.8), { bevel: 0.002 });
    for (let i = 0; i < 12; i++) bk(f, 'leafplastic', [-0.175 + i * 0.0265, 0.22, 0.1005], [0.004, 0.25, 0.006], tint(tone, 0.8), { bevel: 0.001 });
    bk(f, 'leafplastic', [0, 0.42, 0.097], [0.38, 0.05, 0.01], [0.4, 0.4, 0.42]); bk(f, `glow:ember${lamp}`, [0.13, 0.42, 0.104], [0.014, 0.012, 0.004]);
    for (const k of [0.02, 0.07]) bk(f, 'leafplastic', [k, 0.42, 0.105], [0.03, 0.022, 0.008], PALE);
    f.tube('rubber', [[-0.16, 0.06, -0.09], [-0.24, 0.012, -0.08], [-0.34, 0.012, -0.12], [-0.38, 0.1, -0.15], [-0.38, 0.24, -0.158]], 0.006, 6, { tone: 1.3 }); bk(f, 'leafplastic', [-0.38, 0.26, -0.158], [0.034, 0.05, 0.024], [0.5, 0.5, 0.52]);
    f.mark('light', [-0.03, 0.26, 0.3], { colour: 'ember', power: 2.6, reach: 4.4, lamp, what: 'electric heater', hot: 3 });
  },
  // open boxes stacked as shelves: comics, toys, a globe
  cubes(f, { tone = [1.1, 1.0, 0.82] }) {
    for (const x of [-0.41, 0, 0.41]) bk(f, 'paint', [x, 0.44, 0], [0.02, 0.88, 0.3], tone);
    for (const y of [0.01, 0.3, 0.59, 0.87]) bk(f, 'paint', [0, y, 0], [0.84, 0.02, 0.3], tone);
    bk(f, 'paint', [0, 0.44, -0.145], [0.82, 0.86, 0.01], tint(tone, 0.6));
    spines(f, -0.4, -0.02, 0.6, 0.02); spines(f, 0.02, 0.4, 0.31, 0.02); spines(f, -0.4, -0.12, 0.02, 0.02);
    bk(f, 'leafplastic', [0.2, 0.68, 0.02], [0.24, 0.12, 0.16], [0.7, 0.7, 0.74]); f.tube('rubber', [[0.1, 0.62, 0.1], [0.04, 0.61, 0.16], [0.14, 0.61, 0.17]], 0.004, 5);
    for (let i = 0; i < 4; i++) bk(f, 'paint', [0.08 + i * 0.09, 0.06 + 0.06 * (i % 2), 0.03], [0.08, 0.08, 0.08], SPINES[i * 2], { rot: [0, i, 0] });
    f.stone('cloth', [-0.2, 0.42, 0.04], [0.16, 0.2, 0.14], FLAT, { round: 1, rough: 0.06, n: 4, tone: [0.9, 0.62, 0.36] }); f.stone('cloth', [-0.2, 0.53, 0.05], [0.12, 0.1, 0.11], FLAT, { round: 1, n: 4, tone: [0.95, 0.68, 0.42] });
    turned(f, 'dark', [0.22, 0.88, 0], [[0, 0.07], [0.02, 0.06], [0.03, 0.01], [0.07, 0.01]], 14, { tone: 1.6 }); f.stone('leafplastic', [0.22, 1.05, 0], [0.22, 0.22, 0.22], FLAT, { round: 1, rough: 0.0, n: 7, tone: [0.3, 0.6, 0.95] });
    for (const [a, b] of [[0.3, 0.4], [2.2, 0.1], [4.1, 0.6]]) f.stone('leafplastic', [0.22 + 0.1 * Math.cos(a), 1.05 + 0.08 * b, 0.1 * Math.sin(a)], [0.09, 0.1, 0.09], FLAT, { round: 1, n: 4, tone: [0.5, 0.8, 0.36] });
  },
  // the telephone on its little stand, a pad and a pencil
  phone(f, { tone = TEAK }) {
    bk(f, 'wood', [0, 0.72, 0], [0.4, 0.024, 0.3], tone); bk(f, 'wood', [0, 0.34, 0], [0.36, 0.02, 0.26], tone);
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('wood', [a * 0.17, 0, b * 0.12], [a * 0.17, 0.71, b * 0.12], 0.028, 0.028, { n: [0, 0, 1], tone: tint(tone, 0.85) });
    for (let i = 0; i < 2; i++) bk(f, 'paint', [0, 0.375 + i * 0.05, 0], [0.22, 0.045, 0.24], [[1.4, 1.2, 0.3], [0.6, 0.8, 1.1]][i]);
    f.within([-0.04, 0.732, 0], [0, 0.12, 0], () => {
      const c = [0.72, 0.9, 0.72];
      bk(f, 'leafplastic', [0, 0.04, 0.01], [0.2, 0.07, 0.2], c, { rot: [0.12, 0, 0], bevel: 0.02 });
      f.fine(() => { for (let i = 0; i < 12; i++) bk(f, 'leafplastic', [0.0 + (i % 3) * 0.032, 0.083 - Math.floor(i / 3) * 0.004, -0.02 + Math.floor(i / 3) * 0.032], [0.022, 0.012, 0.022], PALE, { rot: [0.12, 0, 0], bevel: 0.004 }); });
      f.tube('leafplastic', [[-0.075, 0.1, -0.1], [-0.075, 0.118, -0.05], [-0.075, 0.118, 0.06], [-0.075, 0.095, 0.11]], [0.026, 0.015, 0.015, 0.026], 9, { tone: c });
      f.tube('rubber', Array.from({ length: 26 }, (_, i) => [-0.11 - 0.012 * Math.cos(i * 1.4) - 0.02 * Math.sin((i / 25) * Math.PI), 0.02 + 0.012 * Math.sin(i * 1.4), 0.1 - i * 0.008]), 0.004, 4, { tone: 2 });
    });
    bk(f, 'paint', [0.13, 0.736, 0.05], [0.09, 0.012, 0.13], [1.4, 1.36, 1.2]);
  },
  // an upright piano, its lid open, a tune on the stand
  piano(f) {
    const lac = [0.1, 0.09, 0.1];
    bk(f, 'velvet', [0, 0.6, -0.14], [1.46, 1.18, 0.32], lac); bk(f, 'velvet', [0, 1.2, -0.13], [1.5, 0.03, 0.36], lac);
    bk(f, 'velvet', [0, 0.62, 0.13], [1.46, 0.09, 0.3], lac); for (const k of [-1, 1]) { bk(f, 'velvet', [k * 0.71, 0.7, 0.12], [0.05, 0.12, 0.3], lac); bk(f, 'velvet', [k * 0.68, 0.3, 0.22], [0.07, 0.6, 0.07], lac); }
    bk(f, 'leafplastic', [0, 0.676, 0.17], [1.3, 0.018, 0.16], PALE, { bevel: 0.003 });
    for (let i = 1; i < 52; i++) f.plank('void', [-0.65 + i * 0.025, 0.6855, 0.09], [-0.65 + i * 0.025, 0.6855, 0.25], 0.0014, 0.001, { bevel: 0.0002 });
    for (let i = 0; i < 51; i++) if (![2, 6].includes(i % 7)) bk(f, 'rubber', [-0.625 + i * 0.025, 0.693, 0.14], [0.012, 0.016, 0.095], 0.7, { bevel: 0.002 });
    bk(f, 'velvet', [0, 0.82, 0.03], [1.3, 0.16, 0.02], lac, { rot: [-0.2, 0, 0] });
    for (const k of [-1, 1]) bk(f, 'paint', [k * 0.11, 0.98, 0.045], [0.21, 0.28, 0.003], [1.35, 1.32, 1.2], { rot: [-0.2, k * 0.05, 0], bevel: 0.0005 });
    f.fine(() => { for (const k of [-1, 1]) for (let i = 0; i < 6; i++) f.plank('void', [k * 0.11 - 0.09, 0.9 + i * 0.035, 0.066 - i * 0.007], [k * 0.11 + 0.09, 0.9 + i * 0.035, 0.066 - i * 0.007], 0.002, 0.001, { n: [0, 0, 1], bevel: 0.0002 }); });
    for (const k of [-0.05, 0.05]) f.stone('brass', [k, 0.09, 0.06], [0.05, 0.02, 0.12], FLAT, { round: 0.8, n: 3 });
    turned(f, 'brass', [-0.5, 1.215, -0.12], [[0, 0.05], [0.02, 0.03], [0.12, 0.012], [0.14, 0.03]], 12); turned(f, 'wax', [-0.5, 1.355, -0.12], [[0, 0.011], [0.1, 0.01]], 8);
    f.within([0.42, 1.215, -0.12], [0, -0.2, 0], () => { bk(f, 'dark', [0, 0.09, 0], [0.16, 0.2, 0.02], 1.6, { rot: [-0.2, 0, 0] }); bk(f, 'paint', [0, 0.09, 0.013], [0.12, 0.16, 0.003], [0.8, 0.74, 0.62], { rot: [-0.2, 0, 0], bevel: 0.0005 }); });
  },
  // a sewing machine folded up on its table, cloth under the needle
  sewing(f) {
    bk(f, 'wood', [0, 0.72, 0], [0.88, 0.03, 0.44], WOOD); bk(f, 'wood', [0.3, 0.54, 0.02], [0.24, 0.3, 0.38], tint(WOOD, 0.85));
    for (const x of [-0.38, 0.1, 0.38]) f.plank('iron', [x, 0, x === 0.1 ? -0.18 : 0.16], [x * 0.96, 0.71, x === 0.1 ? -0.18 : 0.16], 0.03, 0.02, { n: [0, 0, 1], tone: 1.4 });
    f.plank('iron', [-0.38, 0.1, 0], [0.38, 0.1, 0], 0.2, 0.02, { tone: 1.4 });
    f.tube('iron', loop(0.15).map(([a, b]) => [0.12, 0.34 + a, b]), 0.012, 6, { cap: false, tone: 1.4 });
    const c = [0.06, 0.07, 0.08];
    bk(f, 'hull', [0, 0.755, -0.02], [0.42, 0.04, 0.16], c, { bevel: 0.012 }); bk(f, 'hull', [0.15, 0.87, -0.02], [0.09, 0.2, 0.1], c, { bevel: 0.02 }); bk(f, 'hull', [-0.02, 0.96, -0.02], [0.38, 0.08, 0.09], c, { bevel: 0.025 }); bk(f, 'hull', [-0.17, 0.89, -0.02], [0.07, 0.14, 0.09], c, { bevel: 0.015 });
    f.tube('brushed', [[-0.17, 0.83, -0.02], [-0.17, 0.77, -0.02]], 0.004, 5); f.tube('hull', [[0.2, 0.93, -0.02], [0.23, 0.93, -0.02]], 0.06, 18, { tone: c });
    f.sheet('cloth', (u, v) => { const x = mix(-0.42, 0.02, u); const z = mix(-0.14, 0.34, v); return [x, z > 0.2 ? 0.74 - (z - 0.2) * 2 : 0.78 + 0.01 * Math.sin(u * 9 + v * 4), Math.min(z, 0.235)]; }, 14, 14, { w: 0.44, d: 0.5, flip: true, tone: [0.7, 0.26, 0.3] });
    for (let i = 0; i < 4; i++) turned(f, 'cloth', [0.28 + (i % 2) * 0.07, 0.735, -0.1 + Math.floor(i / 2) * 0.08], [[0, 0.022], [0.05, 0.022]], 10, { tone: SPINES[i] });
  },
  lowtable(f, { tone = WOOD, tea = true }) {
    bk(f, 'wood', [0, 0.34, 0], [1.08, 0.04, 0.58], tone, { bevel: 0.014 }); bk(f, 'wood', [0, 0.14, 0], [0.92, 0.02, 0.44], tint(tone, 0.85));
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('wood', [a * 0.48, 0, b * 0.23], [a * 0.47, 0.32, b * 0.22], 0.05, 0.05, { n: [0, 0, 1], tone: tint(tone, 0.8) });
    for (let i = 0; i < 4; i++) bk(f, 'paint', [-0.2 + f.jit(0.02), 0.155 + i * 0.009, 0.02], [0.24, 0.007, 0.3], SPINES[i + 1], { rot: [0, f.jit(0.3), 0], bevel: 0.001 });
    if (!tea) return;
    turned(f, 'leafplastic', [0.14, 0.36, -0.05], [[0, 0.04], [0.02, 0.065], [0.07, 0.07], [0.1, 0.045], [0.11, 0.012]], 14, { tone: [0.5, 0.34, 0.26] }); cup(f, 0.32, 0.36, 0.08); cup(f, -0.02, 0.36, 0.12, [0.6, 0.8, 1]);
    bk(f, 'rubber', [-0.3, 0.37, 0.12], [0.05, 0.018, 0.18], 1.6, { rot: [0, 0.5, 0] });
  },
  // a rubber plant that does not like the cold
  plant(f, { dry = false }) {
    turned(f, 'leafplastic', FLAT, [[0, 0.12], [0.26, 0.16], [0.28, 0.17], [0.28, 0.15], [0.24, 0.14]], 18, { tone: [0.72, 0.4, 0.28], capTone: 0.2 });
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1;
      const top = [0.12 * Math.cos(a), 0.86 + 0.14 * k, 0.12 * Math.sin(a)];
      f.tube('bark', [[0, 0.24, 0], [top[0] * 0.4, 0.55, top[2] * 0.4], top], [0.014, 0.011, 0.006], 6);
      for (let i = 0; i < 7; i++) { const t = 0.35 + i * 0.1; const b = a + i * 2.4; f.within([top[0] * t, mix(0.24, top[1], t), top[2] * t], [0, -b, dry ? -0.9 : -0.25 + 0.3 * f.r()], () => f.sheet('vine', (u, v) => [0.03 + u * 0.22, 0.03 * Math.sin(u * Math.PI) - 0.05 * u, (v - 0.5) * 0.11 * Math.sin(Math.PI * (0.06 + 0.92 * u)) ], 8, 4, { w: 0.22, d: 0.1, tone: dry ? [1.3, 0.8, 0.5] : [0.6, 0.9, 0.7] })); }
    }
  },
  // cartons, some taped shut, one open
  boxes(f) {
    for (const [x, y, z, w, h, d, t] of [[-0.2, 0, -0.02, 0.46, 0.34, 0.4, 0.04], [0.24, 0, 0.02, 0.38, 0.3, 0.42, -0.06], [-0.18, 0.34, 0, 0.4, 0.3, 0.36, 0.1]]) f.within([x, y, z], [0, t, 0], () => {
      bk(f, 'ochre', [0, h / 2, 0], [w, h, d], [1.06, 0.82, 0.58], { bevel: 0.004 });
      f.block('paint', [0, h + 0.0005, 0], [0.05, 0.002, d + 0.004], FLAT, { bevel: 0.0005, tone: [1.0, 0.84, 0.6] });
    });
    write(f, '本', [-0.18, 0.49, 0.186], 0.14, { brush: true, tone: 0.05 }); write(f, '冬服', [0.26, 0.15, 0.236], 0.1, { brush: true, tone: 0.05 });
    f.block('cloth', [0.24, 0.33, 0.02], [0.32, 0.05, 0.3], [0, 0.2, 0], { bevel: 0.02, tone: [0.4, 0.46, 0.62] });
  },
  // chairs and a chest under a dust sheet
  sheeted(f) {
    const { lump } = f;
    const h = (x, z) => 0.5 + 0.34 * Math.exp(-(((x + 0.4) / 0.28) ** 4)) + 0.05 * lump(x * 4 + 3, z * 4);
    f.sheet('linen', (u, v) => { const [a, b] = [2 * u - 1, 2 * v - 1]; const e = Math.max(Math.abs(a), Math.abs(b)); const [x, z] = [a * 0.72, b * 0.38]; const y = h(x * 0.95, z); return e > 0.8 ? [x * (1 + 0.03 * Math.sin(u * 40 + v * 30)), y * (1 - (e - 0.8) / 0.2) + 0.01, z * (1 + 0.05 * Math.sin(u * 40 + v * 30))] : [x * 0.95, y, z * 0.95]; }, 44, 30, { w: 1.5, d: 0.8, flip: true, tone: [1.25, 1.22, 1.14] });
  },

  // ---- a baker's ----
  breadrack(f, { full = 0.8 }) {
    for (const x of [-0.59, 0.59]) for (const z of [-0.2, 0.2]) f.plank('wood', [x, 0, z], [x, 1.6, z], 0.045, 0.045, { n: [0, 0, 1], tone: WOOD });
    for (const y of [0.35, 0.72, 1.09, 1.46]) { bk(f, 'wood', [0, y, 0], [1.2, 0.022, 0.42], WOOD, { rot: [0.1, 0, 0] }); bk(f, 'wood', [0, y - 0.005, 0.215], [1.2, 0.05, 0.016], WOOD); loaves(f, 1.1, y + 0.012, 0.36, full, 0.1); }
    f.within([0, 1.66, 0.12], FLAT, () => { bk(f, 'wood', FLAT, [0.62, 0.18, 0.02], [0.5, 0.32, 0.2]); write(f, '焼きたて', [0, 0, 0.0115], 0.13, { brush: true, tone: [1.2, 1.1, 0.8] }); });
  },
  breadtable(f, { full = 0.8 }) {
    bk(f, 'wood', [0, 0.72, 0], [1.4, 0.04, 0.8], WOOD); for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('wood', [a * 0.63, 0, b * 0.33], [a * 0.63, 0.7, b * 0.33], 0.06, 0.06, { n: [0, 0, 1], tone: tint(WOOD, 0.8) });
    f.block('cloth', [0, 0.742, 0], [1.3, 0.006, 0.7], FLAT, { bevel: 0.002, tone: [1.1, 0.5, 0.42] });
    for (const x of [-0.44, 0, 0.44]) for (const z of [-0.18, 0.18]) f.within([x, 0.746, z], FLAT, () => { f.sheet('ochre', (u, v) => { const a = u * TAU; const c = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.6; const k = 0.85 + 0.15 * v; return [(0.19 * k * Math.cos(a)) / c, 0.06 * v, (0.14 * k * Math.sin(a)) / c]; }, 32, 3, { loop: true, flip: true, both: true, w: 1, d: 0.06, tone: [1.0, 0.8, 0.54] }); loaves(f, 0.32, 0.01, 0.22, full, 0); });
  },
  // the counter with its till, tongs and trays, bags on a hook
  till(f, { tone = WOOD, name = null }) {
    bk(f, 'wood', [0, 0.44, 0], [1.28, 0.86, 0.54], tint(tone, 0.8)); for (let i = 0; i < 6; i++) bk(f, 'wood', [-0.53 + i * 0.212, 0.46, 0.275], [0.2, 0.78, 0.016], tint(tone, 0.94 + 0.06 * (i % 2)));
    bk(f, 'wood', [0, 0.9, 0], [1.32, 0.04, 0.6], tone, { bevel: 0.012 });
    f.within([0.32, 0.92, -0.04], [0, Math.PI, 0], () => { bk(f, 'leafplastic', [0, 0.06, 0], [0.38, 0.12, 0.4], [0.9, 0.88, 0.8]); bk(f, 'leafplastic', [0, 0.17, -0.06], [0.36, 0.12, 0.26], [0.94, 0.92, 0.84], { rot: [0.35, 0, 0] }); bk(f, 'puddle', [0.05, 0.3, -0.16], [0.2, 0.08, 0.05]); f.fine(() => { for (let i = 0; i < 20; i++) bk(f, 'leafplastic', [-0.13 + (i % 5) * 0.045, 0.235 - Math.floor(i / 5) * 0.014, -0.05 + Math.floor(i / 5) * 0.038], [0.034, 0.014, 0.03], i % 5 === 4 ? [1.2, 0.5, 0.3] : PALE, { rot: [0.35, 0, 0], bevel: 0.003 }); }); });
    bk(f, 'leafplastic', [-0.05, 0.93, 0.18], [0.2, 0.014, 0.14], [0.4, 0.7, 0.9]);
    for (let i = 0; i < 5; i++) bk(f, 'wood', [-0.42, 0.935 + i * 0.018, 0.02], [0.34, 0.014, 0.26], tint(WOOD, 1.1), { rot: [0, f.jit(0.05), 0] });
    if (name) write(f, name, [0, 0.5, 0.2845], 0.2, { brush: true, tone: [0.24, 0.08, 0.05] });
  },
  oven(f) {
    const lamp = next(f);
    bk(f, 'brushed', [0, 0.88, 0], [1.28, 1.7, 0.92], STEEL, { bevel: 0.02 }); bk(f, 'steel', [0, 0.03, 0], [1.2, 0.06, 0.84], 0.6);
    for (const y of [0.42, 0.9, 1.38]) { bk(f, 'steel', [0, y, 0.465], [1.04, 0.38, 0.03], 1.2, { bevel: 0.012 }); bk(f, y === 0.9 ? `glow:ember${lamp}` : 'puddle', [0, y, 0.482], [0.62, 0.18, 0.006]); f.tube('brushed', [[-0.4, y + 0.15, 0.5], [0.4, y + 0.15, 0.5]], 0.013, 8); }
    for (let i = 0; i < 3; i++) f.tube('rubber', [[0.58, 0.44 + i * 0.48, 0.46], [0.58, 0.44 + i * 0.48, 0.49]], 0.03, 14, { tone: 2 });
    f.tube('hull', [[0.3, 1.72, -0.2], [0.3, 2.3, -0.2], [0.3, 2.6, -0.2]], 0.08, 14, { tone: 1 });
    f.mark('light', [0, 0.9, 0.8], { colour: 'ember', power: 3, reach: 4.5, lamp, what: 'oven', hot: 3 });
  },
  mixer(f) {
    bk(f, 'hull', [0, 0.05, 0], [0.56, 0.1, 0.62], [0.6, 0.7, 0.72]); bk(f, 'hull', [0, 0.6, -0.2], [0.26, 1.1, 0.2], [0.6, 0.7, 0.72], { bevel: 0.04 }); bk(f, 'hull', [0, 1.2, -0.02], [0.3, 0.24, 0.56], [0.6, 0.7, 0.72], { bevel: 0.05 });
    turned(f, 'brushed', [0, 0.42, 0.1], [[0, 0.12], [0.06, 0.2], [0.34, 0.24], [0.35, 0.23], [0.2, 0.18]], 24, { tone: STEEL, capTone: 1.6 }); f.tube('brushed', [[0, 1.1, 0.1], [0, 0.6, 0.1], [0.08, 0.54, 0.1]], 0.016, 8);
    f.tube('hull', [[0, 0.1, 0.1], [0, 0.42, 0.1]], 0.06, 12, { tone: [0.6, 0.7, 0.72] });
  },
  worktable(f, { dough = true }) {
    bk(f, 'wood', [0, 0.8, 0], [1.68, 0.06, 0.78], [1.3, 1.08, 0.8], { bevel: 0.012 }); for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('steel', [a * 0.76, 0, b * 0.32], [a * 0.76, 0.77, b * 0.32], 0.05, 0.05, { n: [0, 0, 1], tone: 1.4 }); bk(f, 'brushed', [0, 0.26, 0], [1.56, 0.03, 0.66], STEEL);
    for (let i = 0; i < 3; i++) f.stone('cloth', [-0.4 + i * 0.4, 0.36, 0], [0.32, 0.2, 0.42], [0, f.jit(0.2), 0], { round: 0.6, rough: 0.05, n: 5, tone: [1.05, 0.98, 0.84] });
    if (!dough) return;
    f.sheet('leafplastic', (u, v) => [mix(-0.7, 0.4, u), 0.8325 + 0.002 * f.lump(u * 9, v * 7), mix(-0.3, 0.3, v)], 12, 8, { w: 1, d: 0.6, flip: true, tone: [1.25, 1.22, 1.14] });
    for (let i = 0; i < 8; i++) f.stone('leafplastic', [-0.56 + (i % 4) * 0.18, 0.86, -0.12 + Math.floor(i / 4) * 0.2], [0.11, 0.07, 0.11], FLAT, { round: 1, n: 4, tone: [1.3, 1.16, 0.9] });
    f.tube('wood', [[0.3, 0.86, -0.2], [0.34, 0.86, 0.2]], 0.028, 10, { tone: 1.3 }); turned(f, 'brushed', [0.6, 0.83, 0.05], [[0, 0.1], [0.12, 0.15], [0.12, 0.14], [0.03, 0.08]], 18, { tone: STEEL });
  },

  // ---- the post office and the town hall ----
  // a counter behind glass, a scale, a stamp pad, the sign of what is done there
  postcounter(f, { words = ['郵便', '貯金'], tone = [1.1, 1.06, 0.94], stripe = [0.62, 0.05, 0.04] }) {
    const W = 2.4;
    bk(f, 'paint', [0, 0.48, 0], [W, 0.94, 0.5], tint(tone, 0.85)); bk(f, 'hull', [0, 0.78, 0.253], [W, 0.1, 0.012], stripe); bk(f, 'wood', [0, 0.97, 0.02], [W + 0.02, 0.045, 0.62], [1.15, 0.92, 0.66], { bevel: 0.012 });
    for (const x of [-W / 2 + 0.02, 0, W / 2 - 0.02]) f.plank('brushed', [x, 0.99, 0.02], [x, 1.62, 0.02], 0.03, 0.03, { n: [0, 0, 1] });
    for (const k of [-1, 1]) { f.within([(k * W) / 4, 1.36, 0.02], FLAT, () => f.slab('glasspane', oblong(W / 2 - 0.05, 0.5), 0.006, { spread: 0 })); f.plank('brushed', [k > 0 ? 0 : -W / 2, 1.61, 0.02], [k > 0 ? W / 2 : 0, 1.61, 0.02], 0.03, 0.03, { n: [0, 0, 1] }); }
    words.forEach((t, i) => f.within([-W / 4 + (i * W) / 2, 1.76, 0.02], FLAT, () => { bk(f, 'leafplastic', FLAT, [0.62, 0.22, 0.03], [1.2, 1.18, 1.1]); write(f, t, [0, 0, 0.0165], 0.16, { tone: [0.6, 0.04, 0.03] }); write(f, t, [0, 0, 0.0165], 0.0001, { tone: 1 }); }));
    f.within([-0.7, 0.995, -0.08], FLAT, () => { bk(f, 'leafplastic', [0, 0.04, 0], [0.26, 0.08, 0.22], [0.6, 0.66, 0.7]); bk(f, 'brushed', [0, 0.095, 0], [0.24, 0.014, 0.2], STEEL); bk(f, 'ochre', [0.02, 0.15, 0], [0.16, 0.1, 0.12], [1.1, 0.84, 0.6], { rot: [0, 0.3, 0] }); });
    turned(f, 'red', [0.5, 0.995, 0.1], [[0, 0.035], [0.03, 0.035]], 14, { capTone: 1.8 }); f.tube('wood', [[0.58, 0.995, 0.12], [0.58, 1.08, 0.12]], [0.018, 0.012], 9, { tone: 0.7 });
    for (let i = 0; i < 6; i++) bk(f, 'paint', [0.86, 0.995 + i * 0.004, -0.05], [0.24, 0.003, 0.12], i % 2 ? [1.4, 1.36, 1.2] : [0.9, 1.1, 1.3], { rot: [0, f.jit(0.3), 0], bevel: 0.0005 });
  },
  // a desk to stand at and fill in forms: slips in their slots, pens on chains
  formdesk(f) {
    bk(f, 'wood', [0, 0.92, 0], [1.28, 0.035, 0.44], [1.15, 0.92, 0.66], { rot: [0.08, 0, 0] }); for (const x of [-0.56, 0.56]) { bk(f, 'wood', [x, 0.45, 0], [0.04, 0.9, 0.36], [0.95, 0.74, 0.52]); bk(f, 'wood', [x, 0.02, 0], [0.06, 0.04, 0.44], [0.95, 0.74, 0.52]); }
    for (let i = 0; i < 5; i++) { bk(f, 'leafplastic', [-0.46 + i * 0.23, 1.02, -0.18], [0.2, 0.14, 0.06], PALE); bk(f, 'paint', [-0.46 + i * 0.23, 1.06, -0.17], [0.17, 0.12, 0.03], [[1.1, 1.3, 1.1], [1.3, 1.1, 1.1], [1.1, 1.15, 1.4], [1.4, 1.36, 1.0], [1.3, 1.3, 1.3]][i]); }
    for (const x of [-0.3, 0.3]) { f.tube('leafplastic', [[x, 0.95, 0.1], [x + 0.11, 0.955, 0.05]], 0.005, 6, { tone: 0.5 }); f.tube('brushed', [[x + 0.11, 0.955, 0.05], [x + 0.16, 0.95, 0.02], [x + 0.18, 0.96, -0.08]], 0.002, 4); }
  },
  // little locked doors with their numbers
  poboxes(f) {
    bk(f, 'steel', [0, 0.85, -0.02], [1.28, 1.7, 0.3], 0.8); const [nx, ny] = [8, 10];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const [x, y] = [-0.56 + i * 0.16, 0.3 + j * 0.142]; bk(f, 'brass', [x, y, 0.134], [0.15, 0.132, 0.012], tint([0.92, 0.95, 1.05], 1 + f.jit(0.08))); bk(f, 'void', [x + 0.045, y - 0.03, 0.1412], [0.014, 0.014, 0.002]); bk(f, 'leafplastic', [x - 0.02, y + 0.03, 0.1412], [0.05, 0.024, 0.002], PALE); }
  },
  // the machine that gives you your money
  teller(f) {
    const no = next(f);
    const c = [0.9, 0.95, 1.0];
    bk(f, 'leafplastic', [0, 0.45, 0], [0.7, 0.9, 0.7], c, { bevel: 0.03 }); bk(f, 'leafplastic', [0, 1.2, -0.12], [0.7, 0.62, 0.46], c, { bevel: 0.03 }); bk(f, 'hull', [0, 1.42, 0.115], [0.66, 0.12, 0.012], [0.62, 0.05, 0.04]);
    write(f, '現金自動支払機', [0, 1.42, 0.123], 0.085, { room: 0.6, tone: [1.4, 1.35, 1.2] });
    f.within([0, 1.18, 0.118], FLAT, () => f.pane(`screen${no}`, oblong(0.34, 0.24)));
    bk(f, 'leafplastic', [0, 0.92, 0.2], [0.62, 0.03, 0.28], tint(c, 0.8), { rot: [0.12, 0, 0] }); f.fine(() => { for (let i = 0; i < 12; i++) bk(f, 'brushed', [-0.2 + (i % 3) * 0.05, 0.945 - Math.floor(i / 3) * 0.004, 0.13 + Math.floor(i / 3) * 0.045], [0.036, 0.012, 0.032], STEEL, { bevel: 0.003 }); });
    bk(f, 'void', [0.14, 0.94, 0.2], [0.24, 0.006, 0.12]);
    f.mark('light', [0, 1.2, 0.5], { colour: 'screen', power: 1.4, reach: 3.4, lamp: no, what: 'cash machine' });
  },
  safe(f) {
    bk(f, 'hull', [0, 0.55, 0], [0.7, 1.06, 0.64], [0.22, 0.3, 0.26], { bevel: 0.03 }); bk(f, 'hull', [0, 0.56, 0.325], [0.58, 0.9, 0.03], [0.26, 0.35, 0.3], { bevel: 0.012 });
    f.tube('brass', [[-0.02, 0.68, 0.34], [-0.02, 0.68, 0.365]], 0.05, 20); for (let i = 0; i < 3; i++) f.tube('brass', [[-0.02, 0.48, 0.365], [-0.02 + 0.1 * Math.cos(i * 2.09), 0.48 + 0.1 * Math.sin(i * 2.09), 0.365]], 0.011, 7); f.tube('brass', [[-0.02, 0.48, 0.34], [-0.02, 0.48, 0.38]], 0.024, 12);
  },
  mailbags(f) {
    for (const [x, z, h, t] of [[-0.3, -0.05, 0.62, [0.62, 0.5, 0.3]], [0.14, -0.1, 0.72, [0.7, 0.56, 0.34]], [0.36, 0.2, 0.44, [0.58, 0.46, 0.28]]]) f.within([x, 0, z], [0, x * 3, 0], () => { f.sheet('cloth', (u, v) => { const a = u * TAU; const q = 0.19 + 0.04 * Math.sin(v * Math.PI) - 0.05 * v ** 4 + 0.02 * Math.sin(a * 5 + v * 6); return [q * Math.cos(a), h * v, q * 0.86 * Math.sin(a)]; }, 26, 10, { loop: true, flip: true, w: 1.2, d: h, tone: t }); for (let i = 0; i < 6; i++) bk(f, 'paint', [f.jit(0.09), h - 0.02 + f.jit(0.03), f.jit(0.08)], [0.2, 0.12, 0.004], i % 3 ? [1.35, 1.3, 1.16] : [1.2, 0.86, 0.6], { rot: [f.jit(0.5), f.r() * 3, f.jit(0.4)], bevel: 0.001 }); });
    write(f, '〒', [-0.3, 0.32, 0.165], 0.16, { tone: [0.6, 0.05, 0.03] });
  },
  // a clerk's steel desk: drawers, trays of paper, a telephone, sometimes a computer
  officedesk(f, { pc = false, on = false }) {
    const g = [0.72, 0.76, 0.74];
    bk(f, 'hull', [0, 0.71, 0], [1.18, 0.035, 0.7], g); bk(f, 'hull', [0, 0.45, -0.31], [1.12, 0.46, 0.02], tint(g, 0.85)); bk(f, 'hull', [0.4, 0.37, 0], [0.36, 0.64, 0.62], tint(g, 0.92)); for (let i = 0; i < 3; i++) { bk(f, 'hull', [0.4, 0.18 + i * 0.2, 0.315], [0.34, 0.19, 0.016], g); bk(f, 'brushed', [0.4, 0.22 + i * 0.2, 0.326], [0.1, 0.016, 0.012]); } for (const z of [-0.3, 0.3]) f.plank('hull', [-0.56, 0, z], [-0.56, 0.7, z], 0.04, 0.04, { n: [0, 0, 1], tone: g });
    f.within([-0.36, 0.728, -0.16], FLAT, () => { for (let j = 0; j < 3; j++) { bk(f, 'brushed', [0, j * 0.07, 0], [0.26, 0.006, 0.34], STEEL); for (let i = 0; i < 4 - j; i++) bk(f, 'paint', [f.jit(0.01), 0.006 + j * 0.07 + i * 0.006, f.jit(0.01)], [0.21, 0.005, 0.3], [1.3, 1.28, 1.2], { rot: [0, f.jit(0.05), 0], bevel: 0.0006 }); } for (const a of [-1, 1]) for (const b of [-1, 1]) f.tube('brushed', [[a * 0.13, 0, b * 0.17], [a * 0.13, 0.16, b * 0.17]], 0.004, 5); });
    f.within([0.4, 0.728, -0.12], [0, -0.3, 0], () => { bk(f, 'leafplastic', [0, 0.035, 0], [0.19, 0.06, 0.2], [0.24, 0.24, 0.26], { rot: [0.12, 0, 0], bevel: 0.016 }); f.tube('leafplastic', [[-0.07, 0.08, -0.1], [-0.07, 0.098, -0.04], [-0.07, 0.098, 0.05], [-0.07, 0.076, 0.1]], [0.024, 0.014, 0.014, 0.024], 8, { tone: [0.24, 0.24, 0.26] }); });
    cup(f, 0.16, 0.728, 0.1, [0.5, 0.7, 1]); bk(f, 'paint', [0, 0.73, 0.14], [0.3, 0.004, 0.21], [1.3, 1.28, 1.2], { rot: [0, 0.1, 0], bevel: 0.0006 });
    if (!pc) return;
    const no = on ? next(f) : 0;
    f.within([0.02, 0.728, -0.12], FLAT, () => { bk(f, 'leafplastic', [0, 0.2, 0], [0.38, 0.34, 0.36], [1.12, 1.04, 0.84], { bevel: 0.03 }); f.within([0, 0.21, 0.184], FLAT, () => f.pane(on ? `screen${no}` : 'dead', oblong(0.28, 0.21))); bk(f, 'leafplastic', [0, 0.015, 0], [0.24, 0.03, 0.24], [1.05, 0.98, 0.8]); if (on) f.mark('light', [0, 0.3, 0.5], { colour: 'screen', power: 1.2, reach: 3.2, lamp: no, what: 'computer' }); });
  },
  files(f, { tone = [0.7, 0.76, 0.74] }) {
    bk(f, 'hull', [0, 0.9, -0.02], [0.9, 1.78, 0.38], tint(tone, 0.85)); bk(f, 'void', [0.0, 1.34, 0.172], [0.84, 0.82, 0.006]);
    for (const y of [0.94, 1.36]) { bk(f, 'hull', [0, y, 0.05], [0.84, 0.02, 0.26], tone); for (let i = 0; i < 15; i++) { const x = -0.39 + i * 0.056; bk(f, 'paint', [x, y + 0.165, 0.1], [0.05, 0.31, 0.2], SPINES[(i * 3 + Math.round(y * 10)) % 8].map((c) => 0.5 * c + 0.35), { bevel: 0.003 }); bk(f, 'paint', [x, y + 0.2, 0.2015], [0.03, 0.12, 0.002], [1.35, 1.32, 1.2], { bevel: 0.0005 }); } }
    for (const k of [-1, 1]) { bk(f, 'hull', [k * 0.222, 0.48, 0.18], [0.44, 0.82, 0.018], tone); bk(f, 'brushed', [k * 0.05, 0.5, 0.194], [0.02, 0.1, 0.012]); }
  },
  // the long counter of the town hall, its windows' names hung over it
  hallcounter(f, { words = ['住民課', '税務課', '建設課'] }) {
    const W = 3;
    bk(f, 'wood', [0, 0.48, -0.04], [W, 0.94, 0.5], [0.72, 0.52, 0.36]); for (let i = 0; i < 10; i++) bk(f, 'wood', [-W / 2 + (i + 0.5) * 0.3, 0.5, 0.215], [0.29, 0.82, 0.014], tint([1.0, 0.74, 0.5], 0.96 + 0.06 * (i % 2))); bk(f, 'wood', [0, 0.97, 0], [W + 0.04, 0.045, 0.64], [1.12, 0.84, 0.56], { bevel: 0.014 });
    words.forEach((t, i) => { const x = -W / 2 + ((i + 0.5) * W) / words.length; f.within([x, 1.0, 0.12], [-0.14, 0, 0], () => { bk(f, 'leafplastic', [0, 0.08, 0], [0.42, 0.15, 0.02], [0.1, 0.24, 0.42]); write(f, t, [0, 0.08, 0.0115], 0.11, { tone: [1.35, 1.35, 1.3] }); }); for (let j = 0; j < 3; j++) bk(f, 'paint', [x + 0.3, 1.0 + j * 0.005, 0.02], [0.21, 0.004, 0.29], [1.3, 1.26, 1.14], { rot: [0, f.jit(0.3), 0], bevel: 0.0006 }); });
    turned(f, 'brass', [-1.3, 0.995, 0.1], [[0, 0.045], [0.01, 0.045], [0.03, 0.03], [0.045, 0.006]], 16);
  },
  copier(f) {
    const c = [1.1, 1.08, 1.0];
    bk(f, 'leafplastic', [0, 0.42, 0], [0.74, 0.8, 0.62], c, { bevel: 0.02 }); bk(f, 'leafplastic', [0, 0.9, -0.02], [0.78, 0.14, 0.64], tint(c, 0.94), { bevel: 0.02 }); bk(f, 'leafplastic', [0.02, 1.0, -0.04], [0.62, 0.05, 0.54], [0.5, 0.52, 0.54], { bevel: 0.015 }); bk(f, 'leafplastic', [-0.42, 0.6, 0], [0.12, 0.02, 0.36], c); for (let i = 0; i < 3; i++) bk(f, 'leafplastic', [0, 0.18 + i * 0.2, 0.316], [0.66, 0.17, 0.014], tint(c, 1.04));
    for (let i = 0; i < 6; i++) bk(f, 'leafplastic', [0.1 + i * 0.045, 0.975, 0.275], [0.03, 0.01, 0.03], i ? [0.7, 0.74, 0.78] : [0.4, 1.1, 0.4]);
  },
  // the valley in plaster on a table, its houses little blocks, the lake a mirror
  valleymodel(f) {
    const { lump } = f;
    bk(f, 'wood', [0, 0.6, 0], [1.68, 0.1, 1.18], DARK); for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('wood', [a * 0.76, 0, b * 0.5], [a * 0.76, 0.56, b * 0.5], 0.08, 0.08, { n: [0, 0, 1], tone: DARK });
    const h = (x, z) => 0.66 + 0.24 * Math.max(0, Math.abs(x + 0.12 * Math.sin(z * 4)) - 0.28) + 0.1 * lump(x * 4 + 2, z * 4) * Math.min(1, Math.abs(x) * 2);
    f.sheet('snow', (u, v) => { const [x, z] = [(u - 0.5) * 1.56, (v - 0.5) * 1.06]; return [x, h(x, z), z]; }, 46, 32, { w: 1.6, d: 1.1, tone: 0.9 });
    f.sheet('puddle', (u, v) => { const a = u * TAU; return [-0.3 + 0.17 * v * Math.cos(a), 0.704, 0.3 + 0.11 * v * Math.sin(a)]; }, 20, 2, { loop: true, w: 0.5, d: 0.2, flip: true });
    for (let i = 0; i < 12; i++) { const [x, z] = [0.05 + 0.1 * Math.sin(i * 2.1), 0.36 - i * 0.075]; bk(f, 'red', [x + (i % 2 ? 0.07 : -0.07), h(x, z) + 0.012, z], [0.035, 0.03, 0.026], [1.4, 1, 1][i % 3], { rot: [0, i, 0], bevel: 0.002 }); }
    for (let i = 0; i < 70; i++) { const [x, z] = [f.jit(0.74), f.jit(0.5)]; if (Math.abs(x) < 0.2) continue; f.tube('vine', [[x, h(x, z) - 0.005, z], [x, h(x, z) + 0.05, z]], [0.014, 0.001], 5, { tone: 0.4 }); }
    f.sheet('glasspane', (u, v) => [(u - 0.5) * 1.6, 1.02, (v - 0.5) * 1.1], 1, 1, { w: 1.6, d: 1.1, flip: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) f.tube('brass', [[a * 0.8, 0.65, b * 0.55], [a * 0.8, 1.02, b * 0.55]], 0.008, 6);
  },
  // the town's flag on its staff
  banner(f, { tone = [0.12, 0.2, 0.42], sign = '黒' }) {
    turned(f, 'brass', FLAT, [[0, 0.2], [0.04, 0.18], [0.08, 0.05], [0.12, 0.03]], 20, { tone: 1 }); f.tube('wood', [[0, 0.1, 0], [0, 2.1, 0]], 0.017, 10, { tone: DARK }); f.stone('brass', [0, 2.14, 0], [0.07, 0.09, 0.07], FLAT, { round: 1, n: 4 });
    for (const s of [0, 1]) f.sheet('cloth', (u, v) => [0.018 + u * (0.18 + 0.05 * v), 2.04 - v * 1.1 - u * 0.16, 0.05 * Math.sin(u * 15 + v * 2) + (s ? -0.002 : 0)], 22, 12, { w: 0.9, d: 1.1, flip: Boolean(s), tone, shade: (u) => 0.75 + 0.35 * Math.sin(u * 15) ** 2 });
    void sign;
  },
  // a long table for the town's council, a glass of water at each place
  council(f) {
    bk(f, 'wood', [0, 0.72, 0], [2.56, 0.05, 1.06], [0.86, 0.6, 0.4], { bevel: 0.018 }); for (const a of [-1, 1]) bk(f, 'wood', [a * 1.05, 0.36, 0], [0.1, 0.7, 0.8], [0.7, 0.48, 0.32]); f.plank('wood', [-1, 0.3, 0], [1, 0.3, 0], 0.14, 0.05, { n: [0, 0, 1], tone: [0.7, 0.48, 0.32] });
    for (let i = 0; i < 6; i++) f.within([-0.85 + (i % 3) * 0.85, 0.746, i < 3 ? 0.32 : -0.32], [0, i < 3 ? 0 : Math.PI, 0], () => { bk(f, 'paint', [0, 0.003, 0], [0.21, 0.004, 0.29], [1.3, 1.28, 1.2], { rot: [0, f.jit(0.1), 0], bevel: 0.0006 }); cup(f, 0.2, 0, -0.06, [0.9, 1.1, 1.2], 0.03); bk(f, 'wood', [-0.02, 0.04, -0.17], [0.2, 0.07, 0.03], [0.4, 0.26, 0.18]); });
  },
  // a rack of lockers for shoes or clothes, one open
  lockbox(f, { tone = [1.0, 0.76, 0.5] }) {
    bk(f, 'wood', [0, 0.9, -0.02], [0.9, 1.78, 0.36], tint(tone, 0.7)); for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) { const [x, y] = [-0.29 + i * 0.29, 0.2 + j * 0.28]; bk(f, 'wood', [x, y, 0.17], [0.27, 0.26, 0.02], tint(tone, 1 + f.jit(0.08))); bk(f, 'wood', [x + 0.09, y, 0.185], [0.03, 0.1, 0.012], [1.4, 1.2, 0.9]); }
  },

  // the big tub of a bath house, sunk behind a tiled edge, water steaming in it
  bigtub(f, { tone = [0.7, 0.86, 0.9], w = 2.4, d = 1.5 }) {
    const [h, e] = [0.52, 0.16];
    for (const k of [-1, 1]) { bk(f, 'leafplastic', [0, h / 2, k * (d / 2 - e / 2)], [w, h, e], tone, { bevel: 0.03 }); bk(f, 'leafplastic', [k * (w / 2 - e / 2), h / 2, 0], [e, h, d - 0.04], tone, { bevel: 0.03 }); }
    f.fine(() => { for (const s of [-1, 1]) for (let i = 1; i < Math.round(w / 0.15); i++) f.plank('plaster', [-w / 2 + i * 0.15, 0, s * (d / 2 + 0.001)], [-w / 2 + i * 0.15, h - 0.02, s * (d / 2 + 0.001)], 0.006, 0.002, { n: [0, 0, s], bevel: 0.0005, tone: 0.8 }); });
    f.sheet('ice', (u, v) => [(u - 0.5) * (w - 2 * e + 0.02), 0.45 + 0.004 * Math.sin(u * 20 + v * 13), (v - 0.5) * (d - 2 * e + 0.02)], 26, 16, { w, d, flip: true, tone: [0.26, 0.42, 0.42] });
    f.tube('wood', [[-w / 2 + 0.3, 1.0, -d / 2 - 0.02], [-w / 2 + 0.3, 0.72, -d / 2 + 0.34]], 0.05, 10, { cap: false, tone: [1.1, 0.8, 0.5] });
    turned(f, 'wood', [w / 2 - 0.34, h, d / 2 - 0.08], [[0, 0.1], [0.12, 0.12], [0.12, 0.108], [0.02, 0.095]], 16, { tone: 1.3 });
  },
  // the boiler that makes it hot, by wire
  waterheater(f) {
    turned(f, 'hull', [0, 0.12, 0], [[0, 0.26], [0.04, 0.3], [1.34, 0.3], [1.42, 0.2], [1.44, 0.06]], 26, { tone: [1.1, 1.08, 1.0] }); for (let i = 0; i < 3; i++) f.tube('iron', [[0.22 * Math.cos(i * 2.1), 0, 0.22 * Math.sin(i * 2.1)], [0.22 * Math.cos(i * 2.1), 0.14, 0.22 * Math.sin(i * 2.1)]], 0.02, 7);
    for (const [a, h] of [[-0.12, 2.2], [0.12, 2.35]]) f.tube('copper', [[a, 1.5, 0], [a, h, 0], [a, h, -0.28]], 0.016, 8, { tone: 1.3 }); bk(f, 'steel', [0, 0.5, 0.3], [0.2, 0.26, 0.06], 1.2); bk(f, 'glow:red', [0.05, 0.57, 0.332], [0.014, 0.014, 0.006]);
  },
};

// loaves, rolls and long bread laid on a tray w wide and d deep
function loaves(f, w, y, d, full, tilt) {
  const crust = [[1.25, 0.72, 0.32], [1.1, 0.58, 0.24], [1.4, 0.9, 0.46]];
  for (let i = 0; i < Math.floor(w / 0.13); i++) for (let j = 0; j < Math.floor(d / 0.13); j++) {
    if (f.r() > full) continue;
    const [x, z] = [-w / 2 + 0.075 + i * 0.13, -d / 2 + 0.075 + j * 0.13];
    f.stone('leafplastic', [x + f.jit(0.008), y + 0.035 - z * tilt, z + f.jit(0.008)], i % 4 === 3 ? [0.07, 0.06, 0.12] : [0.105, 0.07, 0.105], [0, f.jit(0.5), 0], { round: 1, rough: 0.03, n: 4, tone: crust[(i + j) % 3].map((c) => c * 0.8) });
  }
}

// a paper door w wide and h high about p, in a lacquered edge, a round pull in it, a band of colour along its foot
export function fusuma(f, [x, y, z], w, h, { tone = [1.08, 1.0, 0.84], stripe = null, pull = 1 } = {}) {
  f.within([x, y, z], FLAT, () => {
    f.block('paint', FLAT, [w - 0.02, h - 0.02, 0.018], FLAT, { bevel: 0.002, tone });
    if (stripe && h > 1) for (const s of [-1, 1]) { f.within([0, -h * 0.34, s * 0.0095], [0, s > 0 ? 0 : Math.PI, 0], () => { f.sheet('paint', (u, v) => [(u - 0.5) * (w - 0.05), (v - 0.5) * h * 0.26 + 0.06 * Math.sin(u * 5 + 1) * v, 0.0006], 14, 2, { w, d: h * 0.26, flip: true, tone: stripe }); f.sheet('paint', (u, v) => [(u - 0.5) * (w - 0.05), 0.12 * h + (v - 0.5) * 0.08 + 0.05 * Math.sin(u * 7 + 3), 0.0008], 14, 1, { w, d: 0.1, flip: true, tone: tint(stripe, 1.5) }); }); }
    for (const k of [-1, 1]) { f.plank('dark', [k * (w / 2 - 0.01), -h / 2, 0], [k * (w / 2 - 0.01), h / 2, 0], 0.02, 0.024, { n: [0, 0, 1], tone: 0.8, bevel: 0.003 }); f.plank('dark', [-w / 2, k * (h / 2 - 0.01), 0], [w / 2, k * (h / 2 - 0.01), 0], 0.02, 0.024, { n: [0, 0, 1], tone: 0.8, bevel: 0.003 }); }
    if (h > 1) for (const s of [-1, 1]) f.tube('brass', [[pull * (w / 2 - 0.08), -0.02, s * 0.0085], [pull * (w / 2 - 0.08), -0.02, s * 0.012]], 0.028, 14, { tone: 0.8, capTone: 0.4 });
  });
}
// a sliding door of wood with ribbed glass over a panel
export function glassDoor(f, [x, y, z], w, h, { tone = [1.0, 0.76, 0.52], low = 0.62, kind = 'wood', glass = 'glasspane', bars = 2 } = {}) {
  f.within([x, y, z], FLAT, () => {
    const o = { n: [0, 0, 1], tone, bevel: 0.004 };
    for (const k of [-1, 1]) { f.plank(kind, [k * (w / 2 - 0.035), -h / 2, 0], [k * (w / 2 - 0.035), h / 2, 0], 0.07, 0.03, o); f.plank(kind, [-w / 2 + 0.07, k * (h / 2 - 0.04), 0], [w / 2 - 0.07, k * (h / 2 - 0.04), 0], 0.08, 0.03, o); }
    f.plank(kind, [-w / 2 + 0.07, -h / 2 + low, 0], [w / 2 - 0.07, -h / 2 + low, 0], 0.07, 0.03, o);
    if (low > 0.2) f.block(kind, [0, -h / 2 + low / 2 + 0.02, 0], [w - 0.14, low - 0.1, 0.012], FLAT, { bevel: 0.002, tone: tint(tone, 0.85) });
    f.block(glass, [0, (low - 0.03) / 2, 0], [w - 0.14, h - low - 0.1, 0.006], FLAT, { bevel: 0.001, tone: 1.2 });
    for (let i = 1; i <= bars; i++) f.plank(kind, [-w / 2 + 0.07, -h / 2 + low + (i * (h - low)) / (bars + 1), 0], [w / 2 - 0.07, -h / 2 + low + (i * (h - low)) / (bars + 1), 0], 0.02, 0.022, o);
    for (const s of [-1, 1]) bk(f, 'brass', [w / 2 - 0.035, -0.05, s * 0.016], [0.02, 0.1, 0.006], 0.7);
  });
}

// ---- what hangs on a wall, the wall at z = 0 and the room toward +z ----

export const HUNG = {
  // the inside half of the heater whose fan stands outside
  aircon(f) {
    bk(f, 'leafplastic', [0, 0, 0.09], [0.8, 0.27, 0.18], [1.2, 1.17, 1.06], { bevel: 0.03 }); bk(f, 'leafplastic', [0, -0.11, 0.165], [0.72, 0.05, 0.05], [0.7, 0.7, 0.68], { rot: [0.5, 0, 0] });
    for (let i = 0; i < 9; i++) bk(f, 'leafplastic', [0, 0.1 - i * 0.02, 0.181], [0.7, 0.005, 0.004], 0.8, { bevel: 0.001 }); bk(f, 'glow:screen', [0.32, -0.07, 0.182], [0.012, 0.008, 0.004]); f.tube('leafplastic', [[0.38, -0.1, 0.03], [0.44, -0.12, 0.03], [0.44, 0.14, 0.03]], 0.024, 8, { tone: [1.1, 1.06, 0.94] });
  },
  // a round clock, its hands where they stopped
  // a wall clock, whose hands go: only its face here
  clock(f, { r = 0.15, tone = [0.5, 0.32, 0.22] }) {
    f.tube('wood', [[0, 0, 0], [0, 0, 0.035]], r, 28, { tone }); f.tube('leafplastic', [[0, 0, 0.03], [0, 0, 0.037]], r * 0.88, 28, { tone: 1.3, capTone: 1.3 });
    for (let i = 0; i < 12; i++) f.plank('void', [r * 0.72 * Math.sin((i / 12) * TAU), r * 0.72 * Math.cos((i / 12) * TAU), 0.038], [r * 0.82 * Math.sin((i / 12) * TAU), r * 0.82 * Math.cos((i / 12) * TAU), 0.038], i % 3 ? 0.005 : 0.011, 0.001, { n: [0, 0, 1], bevel: 0.0002 });
    f.mark('clock', [0, 0, 0.039], { r: 0.88 * r }); f.tube('iron', [[0, 0, 0.036], [0, 0, 0.046]], 0.045 * r, 8, { tone: 1.2 });
  },
  // a shelf w wide with jars, books or tins on it
  shelf(f, { w = 0.9, what = 'books', goods, tone = WOOD }) {
    bk(f, 'wood', [0, 0, 0.11], [w, 0.024, 0.21], tone); for (const k of [-1, 1]) f.plank('iron', [k * (w / 2 - 0.12), -0.13, 0.012], [k * (w / 2 - 0.12), -0.012, 0.16], 0.022, 0.012, { n: [1, 0, 0], tone: 1.4 });
    if (what === 'books') spines(f, -w / 2 + 0.03, w / 2 - 0.05, 0.012, 0.1); else f.within([0, 0, 0.1], FLAT, () => goods?.(f, w - 0.08, 0.012, 0, { full: 0.85 }));
  },
  towels(f, { tones = [[0.5, 0.75, 0.9], [1.15, 0.8, 0.76]] }) {
    f.tube('brushed', [[-0.28, 0, 0.05], [0.28, 0, 0.05]], 0.008, 7); for (const k of [-1, 1]) f.tube('brushed', [[k * 0.28, 0, 0], [k * 0.28, 0, 0.05]], 0.01, 7);
    tones.forEach((t, i) => towel(f, [-0.13 + i * 0.26, 0.005, 0.05], 0.22, 0.46 + 0.06 * i, t));
  },
  // the hose and rose of a shower, its taps and a small mirror
  shower(f) {
    bk(f, 'brushed', [0, -0.55, 0.03], [0.26, 0.05, 0.05], STEEL); for (const [k, t] of [[-1, [1.3, 0.3, 0.26]], [1, [0.3, 0.5, 1.3]]]) { f.tube('brushed', [[k * 0.1, -0.55, 0.05], [k * 0.1, -0.55, 0.09]], 0.026, 10); bk(f, 'leafplastic', [k * 0.1, -0.55, 0.092], [0.016, 0.016, 0.004], t); } f.tube('brushed', [[0, -0.56, 0.05], [0, -0.56, 0.13], [0, -0.6, 0.15]], 0.012, 8);
    f.tube('brushed', [[0.02, -0.53, 0.05], [0.2, -0.75, 0.09], [0.3, -0.5, 0.08], [0.22, 0.02, 0.06], [0.2, 0.2, 0.06]], 0.009, 7, { cap: false, tone: 0.9 }); bk(f, 'leafplastic', [0.2, 0.2, 0.03], [0.04, 0.05, 0.06], PALE); f.within([0.2, 0.26, 0.09], [0.9, 0, 0], () => f.tube('leafplastic', [[0, -0.08, 0], [0, 0.0, 0], [0, 0.03, 0], [0, 0.045, 0]], [0.012, 0.014, 0.04, 0.045], 14, { tone: PALE, capTone: 0.7 }));
    bk(f, 'leafplastic', [-0.12, -0.02, 0.012], [0.32, 0.42, 0.02], PALE); f.within([-0.12, -0.02, 0.0215], FLAT, () => mirror(f, 0.28, 0.38));
  },
  // a roll of paper under its flap
  paper(f) {
    bk(f, 'brushed', [0, 0.05, 0.05], [0.15, 0.012, 0.1], STEEL, { rot: [0.3, 0, 0] }); f.tube('leafplastic', [[-0.055, 0, 0.06], [0.055, 0, 0.06]], 0.05, 18, { tone: [1.4, 1.38, 1.3], capTone: 0.8 }); f.sheet('leafplastic', (u, v) => [(u - 0.5) * 0.11, -v * 0.14, 0.11], 1, 1, { w: 0.1, d: 0.14, tone: [1.4, 1.38, 1.3] }); for (const k of [-1, 1]) bk(f, 'brushed', [k * 0.066, 0.01, 0.035], [0.008, 0.05, 0.07], STEEL);
  },
  coats(f, { coat, tones = [[0.34, 0.26, 0.18], [0.28, 0.36, 0.3], [0.62, 0.22, 0.16]] }) {
    const w = tones.length * 0.32;
    bk(f, 'wood', [0, 0.02, 0.012], [w, 0.09, 0.024], TEAK); f.within([0, -1.62, 0], FLAT, () => tones.forEach((t, i) => coat(f, -w / 2 + 0.16 + i * 0.32, t)));
  },
  // a child's drawings, taped up
  drawings(f) {
    for (const [x, y, w, h, t] of [[-0.2, 0.1, 0.3, 0.22, 0.04], [0.16, -0.02, 0.24, 0.32, -0.06], [-0.18, -0.18, 0.26, 0.2, -0.03]]) f.within([x, y, 0.004], [0, 0, t], () => { bk(f, 'paint', FLAT, [w, h, 0.003], [1.35, 1.32, 1.22], { bevel: 0.0005 }); f.slab('red', Array.from({ length: 12 }, (_, i) => [w * 0.2 + 0.03 * Math.cos((i / 12) * TAU), h * 0.24 + 0.03 * Math.sin((i / 12) * TAU)]), 0.001, { z: 0.0026, tone: 2 }); f.slab('paint', [[-w * 0.4, -h * 0.36], [w * 0.4, -h * 0.36], [w * 0.4, -h * 0.14], [0, h * 0.0], [-w * 0.4, -h * 0.16]], 0.001, { z: 0.0024, spread: 0, tone: [0.4, 0.8, 0.44] }); f.slab('paint', [[-w * 0.24, -h * 0.2], [-w * 0.02, -h * 0.2], [-w * 0.02, h * 0.06], [-w * 0.13, h * 0.22], [-w * 0.24, h * 0.06]], 0.001, { z: 0.0034, spread: 0, tone: [0.5, 0.6, 1.2] }); });
  },
  poster(f, { tone = [0.1, 0.2, 0.36], words = '冬まつり', w = 0.5, h = 0.72 }) {
    bk(f, 'paint', [0, 0, 0.004], [w, h, 0.003], tone, { bevel: 0.0005 }); f.slab('paint', [[-w * 0.46, -h * 0.46], [w * 0.46, -h * 0.46], [w * 0.46, -h * 0.2], [w * 0.16, h * 0.08], [-w * 0.06, -h * 0.08], [-w * 0.24, h * 0.03], [-w * 0.46, -h * 0.18]], 0.001, { z: 0.0066, spread: 0, tone: [1.3, 1.34, 1.4] }); f.slab('red', Array.from({ length: 16 }, (_, i) => [w * 0.22 + w * 0.13 * Math.cos((i / 16) * TAU), h * 0.2 + w * 0.13 * Math.sin((i / 16) * TAU)]), 0.001, { z: 0.0062, spread: 0, tone: 2 });
    write(f, words, [0, h * 0.38, 0.0062], Math.min(0.12, (w * 0.86) / [...words].length), { brush: true, tone: [1.4, 1.3, 1.0] });
  },
  // the breakers of the house over the way in
  breakers(f) {
    bk(f, 'leafplastic', [0, 0, 0.045], [0.44, 0.26, 0.09], [1.14, 1.08, 0.9], { bevel: 0.012 }); bk(f, 'leafplastic', [0.03, 0, 0.092], [0.32, 0.17, 0.006], [0.5, 0.5, 0.52]); f.fine(() => { for (let i = 0; i < 7; i++) for (const k of [-1, 1]) bk(f, 'leafplastic', [-0.1 + i * 0.043, k * 0.04, 0.1], [0.026, 0.05, 0.014], i ? 0.3 : [1.2, 0.3, 0.2], { bevel: 0.003 }); }); f.tube('leafplastic', [[0, 0.13, 0.03], [0, 0.6, 0.03]], 0.014, 7, { tone: [1.1, 1.05, 0.9] });
  },
  // hot water, by the bath's door
  panel(f) { bk(f, 'leafplastic', [0, 0, 0.012], [0.13, 0.12, 0.024], PALE); bk(f, 'glow:screen', [0, 0.025, 0.025], [0.05, 0.02, 0.002]); for (const k of [-1, 0, 1]) bk(f, 'leafplastic', [k * 0.034, -0.03, 0.026], [0.022, 0.018, 0.006], k ? 0.8 : [1.3, 0.5, 0.3]); },
  guitar(f) {
    f.within(FLAT, [0, 0, 0.06], () => { f.sheet('wood', (u, v) => { const a = u * TAU; const q = Math.sin(a); const w = 0.13 + 0.05 * q ** 2 * (q < 0 ? 1.4 : 0.6); return [v * w * Math.cos(a), -0.25 + v * 0.23 * q, 0.1]; }, 30, 3, { loop: true, flip: true, w: 0.8, d: 0.3, tone: [1.5, 0.96, 0.46] }); f.sheet('wood', (u, v) => { const a = u * TAU; const q = Math.sin(a); const w = 0.13 + 0.05 * q ** 2 * (q < 0 ? 1.4 : 0.6); return [w * Math.cos(a), -0.25 + 0.23 * q, 0.1 * v]; }, 30, 1, { loop: true, flip: true, w: 0.8, d: 0.1, tone: [0.6, 0.32, 0.18] }); f.tube('void', [[0, -0.2, 0.1], [0, -0.2, 0.102]], 0.045, 18); f.plank('dark', [0, -0.12, 0.108], [0, 0.42, 0.108], 0.05, 0.02, { n: [0, 0, 1], tone: 0.9 }); bk(f, 'dark', [0, 0.5, 0.1], [0.075, 0.16, 0.018], 0.9); for (let i = 0; i < 6; i++) f.tube('brushed', [[-0.018 + i * 0.0072, -0.36, 0.112], [-0.018 + i * 0.0072, 0.44, 0.121]], 0.0008, 3); bk(f, 'dark', [0, -0.36, 0.107], [0.13, 0.024, 0.014], 0.9); }); f.tube('iron', [[0, 0.44, 0], [0, 0.44, 0.09]], 0.012, 6);
  },
  extinguisher(f) { turned(f, 'leafmetal', [0, -0.22, 0.09], [[0, 0.06], [0.02, 0.072], [0.34, 0.072], [0.4, 0.03], [0.44, 0.02]], 16, { tone: [1.5, 0.1, 0.07] }); f.tube('rubber', [[0.02, 0.18, 0.1], [0.1, 0.12, 0.1], [0.1, -0.12, 0.1]], 0.012, 7); bk(f, 'rubber', [0, 0.23, 0.1], [0.04, 0.02, 0.13]); bk(f, 'steel', [0, 0, 0.01], [0.06, 0.2, 0.02], 1.2); },
  curtain: (f, { w = 0.9, drop = 0.5, words = null, tone = [0.16, 0.2, 0.42] }) => noren(f, FLAT, w, drop, { text: words, tone }),
};

// ---- the lamps of a modern house, hung from a ceiling at height h over the floor ----

export const LAMPS = {
  // a square shade of slats round two ring tubes, a cord to pull
  pendant(f, h, no) {
    const y = Math.min(h - 0.42, 1.98);
    f.tube('rubber', [[0, h, 0], [0, y + 0.18, 0]], 0.006, 5, { tone: 1.6 }); turned(f, 'leafplastic', [0, h - 0.03, 0], [[0, 0.045], [0.03, 0.05]], 14, { tone: PALE });
    for (const [s, q] of [[0.27, y], [0.17, y + 0.13]]) { for (let i = 0; i < 4; i++) f.within([0, q, 0], [0, i * T, 0], () => f.within([0, 0, s], [-0.18, 0, 0], () => { bk(f, `glow:akari${no}`, [0, 0, -0.006], [s * 2 - 0.02, s === 0.27 ? 0.13 : 0.1, 0.003], 1, { bevel: 0.0005 }); for (const v of [-1, 1]) f.plank('wood', [-s, v * (s === 0.27 ? 0.065 : 0.05), 0], [s, v * (s === 0.27 ? 0.065 : 0.05), 0], 0.016, 0.016, { n: [0, 0, 1], tone: [1.0, 0.7, 0.42] }); for (let j = 0; j <= 8; j++) f.plank('wood', [-s + (j * s) / 4, -0.06, 0.002], [-s + (j * s) / 4, 0.06, 0.002], j % 8 ? 0.004 : 0.016, 0.008, { n: [0, 0, 1], tone: [1.0, 0.7, 0.42], bevel: 0.001 }); })); }
    f.tube(`glow:tube${no}`, loop(0.15, 24).map(([a, b]) => [a, y - 0.03, b]), 0.013, 8, { cap: false }); f.tube(`glow:tube${no}`, loop(0.1, 20).map(([a, b]) => [a, y + 0.02, b]), 0.012, 8, { cap: false });
    f.sheet('leafplastic', (u, v) => { const [a, b] = [(u - 0.5) * 0.5, (v - 0.5) * 0.5]; return [a, y + 0.075, b]; }, 1, 1, { w: 0.5, d: 0.5, both: true, tone: 1.2 });
    f.tube('cloth', [[0.03, y - 0.03, 0], [0.03, y - 0.34, 0]], 0.003, 4, { tone: 1.2 }); f.stone('leafplastic', [0.03, y - 0.36, 0], [0.018, 0.045, 0.018], FLAT, { round: 0.8, n: 2, tone: [1.2, 1.1, 0.8] });
    f.mark('cord', [0.03, y - 0.34, 0], { lamp: no });
    return [0, y - 0.16, 0];
  },
  // a round shade flat on the ceiling
  round(f, h, no) { turned(f, 'leafplastic', [0, h - 0.035, 0], [[0, 0.2], [0.035, 0.21]], 26, { tone: PALE }); f.stone(`glow:tube${no}`, [0, h - 0.05, 0], [0.44, 0.1, 0.44], FLAT, { round: 0.95, rough: 0, n: 7 }); return [0, h - 0.24, 0]; },
  // two bare tubes in a tray
  tube(f, h, no, { l = 1.2, along = 0 } = {}) { f.within([0, h, 0], [0, along ? T : 0, 0], () => { bk(f, 'leafplastic', [0, -0.03, 0], [l, 0.05, 0.16], PALE); for (const k of [-1, 1]) f.tube(`glow:tube${no}`, [[-l / 2 + 0.04, -0.075, k * 0.045], [l / 2 - 0.04, -0.075, k * 0.045]], 0.016, 8); for (const k of [-1, 1]) bk(f, 'leafplastic', [k * (l / 2 - 0.02), -0.07, 0], [0.035, 0.07, 0.15], PALE); }); return [0, h - 0.24, 0]; },
  // a milk glass globe in a small room
  bulb(f, h, no) { turned(f, 'leafplastic', [0, h - 0.05, 0], [[0, 0.05], [0.05, 0.06]], 14, { tone: PALE }); f.stone(`glow:akari${no}`, [0, h - 0.11, 0], [0.16, 0.14, 0.16], FLAT, { round: 1, rough: 0, n: 5 }); return [0, h - 0.26, 0]; },
};
// how strong each is and how far it reaches
export const SHINE = { pendant: ['tube', 11, 7.5], round: ['tube', 10, 7], tube: ['tube', 10, 7], bulb: ['akari', 4.6, 4.6] };
