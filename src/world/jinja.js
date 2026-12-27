// The shrine of the town: the gate, the paved way between its lion dogs, the water to wash at, the hall with its bell, the fortunes tied up in the cold, and the fox's red gates beside it

import { slope, swept } from './eaves.js';
import { dab, drift } from './works.js';
import { box, stoneLantern, strawRope, torii } from './street.js';
import { faced, uprights } from './yama.js';
import { write } from './kanji.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const RED = [0.62, 0.105, 0.06];
const CLOTH = [1.25, 0.12, 0.09];
const PATINA = [0.34, 1.35, 1.75];
const LIME = [1.3, 1.26, 1.16];

// a stone lion dog sitting on its block, looking along +z, its mouth open or shut
export function komainu(f, [x, y, z], turn, open) {
  f.within([x, y, z], [0, turn, 0], () => {
    f.block('stone', [0, 0.16, 0], [0.84, 0.44, 1.06], FLAT, { bevel: 0.03, wear: 0.02 });
    f.block('stone', [0, 0.72, 0], [0.62, 0.72, 0.84], FLAT, { bevel: 0.025, wear: 0.012, tone: 1.08 });
    f.block('stone', [0, 1.13, 0], [0.76, 0.12, 0.98], FLAT, { bevel: 0.025, wear: 0.01, tone: 1.12 });
    write(f, '奉納', [0, 0.74, 0.425], 0.2, { down: true, brush: false, tone: 0.04 });
    const o = { round: 1, rough: 0.03, n: 6, tone: 1.18 };
    f.within([0, 1.18, 0], FLAT, () => {
      // haunches, chest, head
      f.stone('stone', [0, 0.2, -0.2], [0.44, 0.42, 0.46], FLAT, o);
      for (const k of [-1, 1]) { f.stone('stone', [k * 0.17, 0.15, -0.13], [0.2, 0.32, 0.4], [0.1, 0, 0], o); f.stone('stone', [k * 0.18, 0.045, 0.1], [0.14, 0.1, 0.24], FLAT, o); }
      f.tube('stone', [[0, 0.12, -0.18], [0, 0.34, -0.06], [0, 0.56, 0.04], [0, 0.72, 0.08]], [0.2, 0.2, 0.18, 0.13], 14, { tone: 1.18 });
      for (const k of [-1, 1]) { f.tube('stone', [[k * 0.12, 0.5, 0.1], [k * 0.125, 0.28, 0.2], [k * 0.125, 0.06, 0.22]], [0.085, 0.07, 0.065], 10, { tone: 1.18 }); f.stone('stone', [k * 0.125, 0.045, 0.27], [0.15, 0.1, 0.2], FLAT, o); for (const q of [-0.04, 0, 0.04]) f.stone('stone', [k * 0.125 + q, 0.035, 0.365], [0.04, 0.06, 0.05], FLAT, { ...o, n: 2 }); }
      f.stone('stone', [0, 0.83, 0.12], [0.36, 0.34, 0.36], FLAT, o);
      f.stone('stone', [0, 0.8, 0.28], [0.26, 0.15, 0.2], FLAT, o);
      f.stone('stone', [0, 0.86, 0.37], [0.12, 0.08, 0.06], FLAT, { ...o, n: 3 });
      f.stone('stone', [0, open ? 0.66 : 0.71, open ? 0.25 : 0.27], [0.22, 0.09, 0.2], [open ? 0.28 : 0, 0, 0], o);
      if (open) { f.stone('void', [0, 0.725, 0.27], [0.19, 0.06, 0.16], FLAT, { round: 0.9, n: 3 }); for (const k of [-1, 1]) f.stone('stone', [k * 0.07, 0.725, 0.35], [0.03, 0.06, 0.03], FLAT, { ...o, n: 2, tone: 1.4 }); }
      for (const k of [-1, 1]) { f.stone('void', [k * 0.085, 0.9, 0.275], [0.05, 0.035, 0.03], FLAT, { round: 1, n: 3 }); f.stone('stone', [k * 0.085, 0.935, 0.27], [0.1, 0.035, 0.06], [0, 0, k * 0.25], { ...o, n: 3 }); f.stone('stone', [k * 0.2, 0.92, 0.08], [0.07, 0.17, 0.12], [0.3, 0, -k * 0.55], { ...o, n: 3 }); }
      // the curls of its mane and its tail like a flame
      for (let i = 0; i < 26; i++) { const [a, v] = [(i * 2.39996) % TAU, 0.42 + 0.021 * i]; const q = 0.16 - 0.06 * Math.abs(v - 0.78); const c = Math.cos(a); if (c > 0.35) continue; f.stone('stone', [q * Math.sin(a), v, 0.06 + q * c + (v - 0.5) * 0.12], [0.1, 0.1, 0.1], [i, i * 2, 0], { ...o, n: 3, rough: 0.12 }); }
      for (const [a, l] of [[0, 0.42], [0.5, 0.33], [-0.5, 0.33]]) f.tube('stone', [[0, 0.16, -0.4], [Math.sin(a) * l * 0.4, 0.34, -0.44], [Math.sin(a) * l * 0.75, 0.16 + l * 0.95, -0.4]], [0.075, 0.09, 0.012], 9, { tone: 1.18 });
      f.mantle([0, 1.0, 0.1], 0.27, 0.27, 0.12, FLAT, { nu: 8, nv: 8, sharp: 2, over: 0.01 });
      f.mantle([0, 0.4, -0.27], 0.3, 0.24, 0.1, FLAT, { nu: 8, nv: 8, sharp: 2, over: 0.01 });
    });
    f.mantle([0, 1.19, 0.4], 0.7, 0.14, 0.06, FLAT, { nu: 8, nv: 5, sharp: 3, over: 0.01 });
  });
  drift(f, [x, y - 0.03, z], 1.5, 1.6, 0.26, turn);
}

// a white fox on its block, a red cloth round its neck, a key or a jewel in its mouth
export function fox(f, [x, y, z], turn, holds) {
  f.within([x, y, z], [0, turn, 0], () => {
    f.block('stone', [0, 0.2, 0], [0.44, 0.48, 0.52], FLAT, { bevel: 0.02, wear: 0.012 });
    const o = { round: 1, rough: 0.012, n: 5, tone: 1.6 };
    f.within([0, 0.44, 0], FLAT, () => {
      f.stone('stone', [0, 0.12, -0.08], [0.2, 0.24, 0.24], FLAT, o);
      for (const k of [-1, 1]) { f.stone('stone', [k * 0.075, 0.09, -0.03], [0.09, 0.18, 0.2], FLAT, o); f.tube('stone', [[k * 0.045, 0.26, 0.04], [k * 0.05, 0.12, 0.095], [k * 0.05, 0.02, 0.1]], [0.036, 0.028, 0.027], 9, { tone: 1.6 }); f.stone('stone', [k * 0.05, 0.02, 0.125], [0.055, 0.04, 0.08], FLAT, { ...o, n: 3 }); }
      f.tube('stone', [[0, 0.08, -0.08], [0, 0.2, -0.03], [0, 0.32, 0.03], [0, 0.42, 0.05]], [0.095, 0.095, 0.075, 0.052], 12, { tone: 1.6 });
      f.stone('stone', [0, 0.47, 0.06], [0.14, 0.13, 0.15], FLAT, o);
      f.tube('stone', [[0, 0.465, 0.09], [0, 0.45, 0.155], [0, 0.443, 0.2]], [0.05, 0.032, 0.014], 9, { tone: 1.6 });
      f.stone('void', [0, 0.45, 0.205], [0.018, 0.014, 0.012], FLAT, { round: 1, n: 2 });
      for (const k of [-1, 1]) { f.tube('stone', [[k * 0.045, 0.51, 0.045], [k * 0.056, 0.58, 0.04], [k * 0.06, 0.635, 0.045]], [0.032, 0.022, 0.004], 7, { tone: 1.6 }); f.tube('cloth', [[k * 0.03, 0.487, 0.127], [k * 0.05, 0.497, 0.11]], 0.006, 5, { tone: CLOTH }); }
      f.tube('stone', [[0, 0.06, -0.17], [0, 0.2, -0.25], [0, 0.38, -0.24], [0, 0.52, -0.17]], [0.035, 0.065, 0.06, 0.008], 10, { tone: 1.6 });
      f.sheet('cloth', (u, v) => { const a = -1.2 + 2.4 * u; const q = 0.068 + 0.06 * v; return [q * Math.sin(a), 0.4 - 0.15 * v * (1 - 0.4 * (2 * u - 1) ** 2), 0.045 + q * Math.cos(a) + 0.014 * v]; }, 14, 4, { w: 0.22, d: 0.15, tone: CLOTH, both: true });
      f.tube('cloth', Array.from({ length: 13 }, (_, i) => [0.07 * Math.cos((i / 12) * TAU), 0.4, 0.045 + 0.07 * Math.sin((i / 12) * TAU)]), 0.012, 6, { cap: false, tone: CLOTH });
      if (holds === 'key') { f.tube('brass', [[-0.09, 0.432, 0.185], [0.09, 0.432, 0.185]], 0.008, 6, { tone: 1.2 }); f.block('brass', [0.075, 0.415, 0.185], [0.03, 0.035, 0.008], FLAT, { bevel: 0.002, tone: 1.2 }); }
      else f.stone('brass', [0, 0.428, 0.2], [0.042, 0.046, 0.042], FLAT, { round: 1, rough: 0, n: 4, tone: 1.3 });
      f.mantle([0, 0.535, 0.055], 0.09, 0.1, 0.05, FLAT, { nu: 6, nv: 6, sharp: 2, over: 0.005 });
    });
  });
}

// the shed over the water: four posts leaning in, a trough of one stone frozen to its brim, a bamboo spout, ladles on their rack
export function temizuya(f, x, z, turn, g) {
  f.within([x, g(x, z), z], [0, turn, 0], () => {
    f.block('slab', [0, -0.04, 0], [2.9, 0.2, 2.1], FLAT, { bevel: 0.03 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      f.block('stone', [a * 1.12, 0.12, b * 0.76], [0.3, 0.16, 0.3], FLAT, { bevel: 0.03, tone: 1.1 });
      f.plank('dark', [a * 1.12, 0.18, b * 0.76], [a * 1.0, 2.24, b * 0.66], 0.14, 0.14, { n: [0, 0, 1], tone: 1.3 });
    }
    for (const b of [-1, 1]) { f.plank('dark', [-1.25, 2.16, b * 0.67], [1.25, 2.16, b * 0.67], 0.16, 0.1, { n: [0, 0, 1], tone: 1.3 }); f.plank('dark', [-1.05, 1.86, b * 0.68], [1.05, 1.86, b * 0.68], 0.09, 0.06, { n: [0, 0, 1], tone: 1.3 }); }
    for (const a of [-1, 1]) { f.plank('dark', [a * 1.0, 2.2, -0.95], [a * 1.0, 2.2, 0.95], 0.13, 0.12, { n: [1, 0, 0], tone: 1.3 }); f.plank('dark', [a * 1.0, 2.2, 0], [a * 1.0, 2.76, 0], 0.11, 0.1, { n: [1, 0, 0], tone: 1.3 }); }
    swept(f, 2.9, slope([2.2, -1.25], [2.94, 0], [2.2, 1.25]), { tone: PATINA, lift: 0.07, snow: 0.26, ribs: 0.4, ice: 0.35 });
    f.plank('copper', [-1.42, 2.98, 0], [1.42, 2.98, 0], 0.2, 0.09, { n: [0, 1, 0], bevel: 0.02, tone: PATINA });
    // the trough: a hollow block, ice in it
    const [X, Z, h] = [0.8, 0.4, 0.74];
    for (const k of [-1, 1]) { f.block('stone', [0, 0.06 + h / 2, k * (Z - 0.06)], [2 * X, h, 0.13], FLAT, { bevel: 0.025, wear: 0.006, tone: 1.05 }); f.block('stone', [k * (X - 0.06), 0.06 + h / 2, 0], [0.13, h, 2 * Z - 0.24], FLAT, { bevel: 0.025, wear: 0.006, tone: 1.05 }); }
    f.block('stone', [0, 0.3, 0], [2 * X - 0.2, 0.56, 2 * Z - 0.2], FLAT, { bevel: 0.01, tone: 0.9 });
    f.sheet('ice', (u, v) => [(u - 0.5) * (2 * X - 0.24), 0.735 + 0.012 * f.lump(u * 6, v * 4), (v - 0.5) * (2 * Z - 0.24)], 14, 8, { w: 1.4, d: 0.6 });
    write(f, '清水', [0, 0.42, Z + 0.007], 0.3, { brush: false, tone: 0.03 });
    // the spout and what froze as it fell
    f.tube('leafplastic', [[-0.6, 0.06, -Z - 0.12], [-0.6, 1.1, -Z - 0.12]], 0.045, 9, { tone: [0.4, 0.42, 0.2] });
    f.tube('leafplastic', [[-0.6, 1.04, -Z - 0.14], [-0.5, 1.02, -0.12]], 0.035, 9, { tone: [0.4, 0.42, 0.2] });
    f.tube('ice', [[-0.5, 1.02, -0.13], [-0.49, 0.94, -0.1], [-0.49, 0.8, -0.1], [-0.48, 0.73, -0.1]], [0.02, 0.028, 0.034, 0.06], 8);
    f.plank('wood', [-0.72, 0.84, 0.12], [0.72, 0.84, 0.12], 0.045, 0.03, { tone: 1.1 });
    for (const x of [-0.7, 0.7]) f.block('wood', [x, 0.82, 0.12], [0.04, 0.05, 0.6], FLAT, { bevel: 0.006, tone: 1.1 });
    for (const [x, t] of [[0.1, 0.06], [0.34, -0.05], [0.56, 0.02]]) f.within([x, 0.875, 0.12], [0, t, 0], () => { f.tube('wood', [[0, 0, 0.28], [0, 0, -0.14]], 0.01, 6, { tone: 1.3 }); f.tube('wood', [[0, -0.045, -0.18], [0, 0.03, -0.18]], 0.045, 12, { tone: 1.3, capTone: 0.6 }); });
    drift(f, [1.5, -0.05, 0.9], 1.6, 1.0, 0.3, 0.6);
  });
}

// wishes on little boards, hung in rows under a roof of their own
export function wishes(f, x, z, turn, g) {
  const { r, jit } = f;
  f.within([x, g(x, z), z], [0, turn, 0], () => {
    for (const k of [-1, 1]) { f.plank('dark', [k * 1.05, -0.35, 0], [k * 1.05, 1.9, 0], 0.11, 0.11, { tone: 1.3 }); f.plank('dark', [k * 1.05, 1.74, -0.34], [k * 1.05, 1.74, 0.34], 0.08, 0.07, { n: [1, 0, 0], tone: 1.3 }); }
    for (const y of [0.62, 1.02, 1.42]) f.plank('dark', [-1.05, y + 0.2, 0], [1.05, y + 0.2, 0], 0.06, 0.05, { n: [0, 0, 1], tone: 1.2 });
    swept(f, 2.6, slope([1.8, -0.5], [2.1, 0], [1.8, 0.5]), { kind: 'shingle', t: 0.05, tone: 0.9, lift: 0.03, snow: 0.2, ribs: 0, rafters: 0, ice: 0.2, n: 10 });
    const said = ['祈', '福', '雪', '山', '光', '春'];
    for (const [j, y] of [0.62, 1.02, 1.42].entries()) for (let i = 0; i < 11; i++) {
      if (r() < 0.14) continue;
      for (const side of [1, -1]) if (side > 0 || r() < 0.4) f.within([-0.92 + i * 0.184 + jit(0.015), y + 0.16, side * 0.042], [side * 0.06, side < 0 ? Math.PI : 0, jit(0.09)], () => {
        f.tube('ochre', [[-0.012, 0.03, 0], [0, -0.03, 0.004], [0.012, 0.03, 0]], 0.003, 4, { tone: [1.6, 0.4, 0.3] });
        f.slab('leafplastic', [[-0.075, -0.125], [0.075, -0.125], [0.075, -0.035], [0, -0.005], [-0.075, -0.035]], 0.012, { tone: [0.86, 0.66, 0.4], z: 0.004 });
        if (side > 0) f.fine(() => { if ((i + j) % 3 === 0) write(f, said[(i + 2 * j) % said.length], [0, -0.078, 0.02], 0.085, { tone: [0.5, 0.05, 0.04] }); else for (const q of [-0.03, 0, 0.03]) f.block('void', [q, -0.08, 0.02], [0.006, 0.05 + jit(0.015), 0.001], FLAT, { bevel: 0.0004 }); });
      });
    }
    drift(f, [0, -0.04, 0.1], 2.6, 1.1, 0.26, 0);
  });
}
// two lines strung between posts, white with fortunes nobody wanted to keep
export function fortunes(f, x, z, turn, g) {
  const { r, jit } = f;
  f.within([x, g(x, z), z], [0, turn, 0], () => {
    for (const k of [-1, 1]) { f.tube('dark', [[k * 0.95, -0.35, 0], [k * 0.95, 1.5, 0]], 0.05, 9, { tone: 1.3 }); dab(f, [k * 0.95, 1.5, 0], 0.12, 0.12, 0.06); }
    for (const y of [0.72, 1.04, 1.36]) {
      const sag = (t) => y - 0.09 * t * (1 - t);
      f.tube('ochre', Array.from({ length: 13 }, (_, i) => [mix(-0.95, 0.95, i / 12), sag(i / 12), 0]), 0.009, 5, { cap: false, tone: [1.4, 1.5, 1.5] });
      for (let i = 0; i < 30; i++) {
        if (r() < 0.12) continue;
        const t = (i + 0.7) / 31;
        f.within([mix(-0.95, 0.95, t), sag(t), 0], [jit(0.5), jit(0.4), jit(0.3)], () => { f.block('linen', [0, 0, 0], [0.026, 0.034, 0.03], FLAT, { bevel: 0.006, tone: 1.6 }); for (const k of [-1, 1]) f.block('linen', [k * 0.012, -0.05 - 0.015 * r(), 0.004 * k], [0.02, 0.085, 0.004], [k * 0.12, 0, k * 0.16], { bevel: 0.001, tone: 1.55 }); });
      }
    }
    drift(f, [0, -0.04, 0], 2.2, 0.8, 0.2, 0);
  });
}

// the great tree behind the hall, in the yard's metres
export const OLD_ONE = { x: -5.7, z: -7.2, yaw: 0.52, h: 27 };

// where you stand to pull the bell's rope, and where the fortunes are drawn, in the yard's metres
export const BELL = [0, -0.3];
export const LOTS = [2.55, 1.35];

// the hall: white walls between cedar posts on a raised floor, one long roof that comes down over its steps, the bell and its rope, the box for coins
function hall(f, z0) {
  const { jit } = f;
  f.within([0, 0, z0], FLAT, () => {
    const [X, Z, F, H] = [2.6, 1.8, 0.72, 3.2];
    const line = slope([3.1, -3.0], [5.35, -0.2], [2.95, 4.75], { hollow: 1.5 });
    f.block('slab', [0, -0.06, 0.3], [7.0, 0.22, 6.2], FLAT, { bevel: 0.03 });
    f.block('void', [0, 0.35, 0], [2 * X - 0.24, 0.6, 2 * Z - 0.24], FLAT, { bevel: 0.002 });
    f.block('void', [0, (F + H) / 2, -0.06], [2 * X - 0.2, H - F, 2 * Z - 0.36], FLAT, { bevel: 0.002 });
    // its posts on their stones, those under the porch too
    for (const x of [-X, -0.95, 0.95, X]) for (const z of [-Z, Z]) { f.block('stone', [x, 0.1, z], [0.34, 0.16, 0.34], FLAT, { bevel: 0.03 }); f.tube('dark', [[x, 0.14, z], [x, H, z]], 0.115, 12, { tone: 1.45 }); }
    for (const k of [-1, 1]) { f.block('stone', [k * 1.35, 0.12, 4.0], [0.36, 0.2, 0.36], FLAT, { bevel: 0.03 }); f.plank('dark', [k * 1.35, 0.18, 4.0], [k * 1.35, 2.62, 4.0], 0.17, 0.17, { n: [0, 0, 1], tone: 1.45 }); f.plank('dark', [k * 1.35, 2.42, 4.0], [k * 1.35, 2.98, 1.8], 0.12, 0.15, { n: [0, 1, 0], tone: 1.4 }); }
    f.plank('dark', [-1.75, 2.62, 4.0], [1.75, 2.62, 4.0], 0.24, 0.17, { n: [0, 0, 1], tone: 1.45 });
    for (const x of [-1.35, 0, 1.35]) { f.block('dark', [x, 2.79, 4.0], [0.4, 0.12, 0.24], FLAT, { bevel: 0.03, tone: 1.5 }); f.block('dark', [x, 2.68, 4.02], [0.22, 0.12, 0.2], FLAT, { bevel: 0.03, tone: 1.4 }); }
    // the walls: boards below, white above, up into the gables
    const sides = [[[0, 0, -Z], Math.PI, 2 * X], [[X, 0, 0], Math.PI / 2, 2 * Z], [[-X, 0, 0], -Math.PI / 2, 2 * Z]];
    for (const [p, ry, W] of sides) f.within(p, [0, ry, 0], () => {
      faced(f, 'plaster', W - 0.1, () => H, [], { from: F + 0.9, tone: LIME });
      uprights(f, W - 0.1, () => F + 0.95, [], { from: F, tone: [1.0, 0.82, 0.68], wide: 0.2, z: 0.02 });
      for (const [y, w] of [[F + 0.05, 0.16], [F + 0.98, 0.1], [H - 0.34, 0.12], [H + 0.02, 0.2]]) f.plank('dark', [-W / 2, y, 0.06], [W / 2, y, 0.06], w, 0.09, { n: [0, 0, 1], tone: 1.4 });
    });
    for (const k of [-1, 1]) {
      f.sheet('plaster', (u, v) => { const z = mix(-Z - 0.05, Z + 0.05, u); return [k * (X - 0.02), mix(H, line.over(z) - 0.1, v), z]; }, 16, 5, { w: 2 * Z, d: 2, flip: k < 0, tone: LIME, spread: 0 });
      f.plank('dark', [k * X, H + 0.1, 0], [k * X, line.over(-0.2) - 0.14, -0.2], 0.16, 0.12, { n: [k, 0, 0], tone: 1.4 });
      for (const y of [H + 0.62, H + 1.18]) { const z = 1.72 - (y - H) * 0.92; f.plank('dark', [k * X, y, -z], [k * X, y, z], 0.12, 0.1, { n: [k, 0, 0], tone: 1.4 }); }
    }
    // the walls go on up to the roof, before and behind
    for (const s of [-1, 1]) box(f, 'plaster', [-X + 0.05, X - 0.05], [H - 0.05, line.over(s * Z) - 0.13], [s * (Z - 0.03) - 0.04, s * (Z - 0.03) + 0.04], { tone: LIME, bevel: 0.01 });
    // the front: lattice before paper with a light behind it, its middle pair the doors
    f.within([0, 0, Z], FLAT, () => {
      for (const [y, w] of [[F + 0.05, 0.16], [H - 0.42, 0.14], [H + 0.02, 0.22]]) f.plank('dark', [-X, y, 0.05], [X, y, 0.05], w, 0.1, { n: [0, 0, 1], tone: 1.4 });
      faced(f, 'plaster', 2 * X - 0.1, () => H, [], { from: H - 0.42, tone: LIME });
      for (const [a, b] of [[-X + 0.11, -1.06], [-0.84, 0], [0, 0.84], [1.06, X - 0.11]]) {
        const [w, y0, y1] = [b - a, F + 0.12, H - 0.48];
        f.within([(a + b) / 2, 0, -0.01], FLAT, () => {
          f.pane('window', [[-w / 2, y0 + 0.5], [w / 2, y0 + 0.5], [w / 2, y1], [-w / 2, y1]], -0.05);
          for (const k of [-1, 1]) f.plank('dark', [k * (w / 2 - 0.035), y0, 0], [k * (w / 2 - 0.035), y1, 0], 0.07, 0.06, { n: [0, 0, 1], tone: 1.5 });
          for (const y of [y0 + 0.04, y0 + 0.52, y1 - 0.04]) f.plank('dark', [-w / 2, y, 0], [w / 2, y, 0], 0.08, 0.055, { n: [0, 0, 1], tone: 1.5 });
          f.block('wood', [0, y0 + 0.28, -0.02], [w - 0.12, 0.42, 0.02], FLAT, { bevel: 0.004, tone: [1.0, 0.82, 0.68] });
          const [n, m] = [Math.round(w / 0.13), Math.round((y1 - y0 - 0.55) / 0.13)];
          for (let i = 1; i < n; i++) f.plank('dark', [-w / 2 + (i * w) / n, y0 + 0.55, -0.02], [-w / 2 + (i * w) / n, y1 - 0.08, -0.02], 0.024, 0.026, { n: [0, 0, 1], face: true, bevel: 0.004, tone: 1.4 });
          for (let j = 1; j < m; j++) f.plank('dark', [-w / 2 + 0.06, mix(y0 + 0.55, y1 - 0.08, j / m), -0.024], [w / 2 - 0.06, mix(y0 + 0.55, y1 - 0.08, j / m), -0.024], 0.024, 0.02, { n: [0, 0, 1], face: true, bevel: 0.004, tone: 1.4 });
        });
      }
    });
    // the floor that runs round it on short posts, with its rail
    const [VX, VZ] = [X + 0.88, Z + 0.9];
    const deck = (x0, x1, za, zb) => { const n = Math.round((zb - za) / 0.15); for (let i = 0; i < n; i++) { const z = mix(za, zb, (i + 0.5) / n); f.plank('wood', [x0, F - 0.03, z], [x1, F - 0.03, z], (zb - za) / n - 0.004, 0.06, { seg: 3, tone: [1.0, 0.86, 0.74] }); } };
    deck(-VX, VX, Z, VZ); deck(-VX, -X + 0.02, -Z, Z); deck(X - 0.02, VX, -Z, Z);
    for (const [x, z] of [[-VX + 0.1, VZ - 0.1], [-1.5, VZ - 0.1], [1.5, VZ - 0.1], [VX - 0.1, VZ - 0.1], [-VX + 0.1, 0.2], [VX - 0.1, 0.2], [-VX + 0.1, -Z + 0.1], [VX - 0.1, -Z + 0.1]]) { f.block('stone', [x, 0.09, z], [0.24, 0.14, 0.24], FLAT, { bevel: 0.03 }); f.plank('dark', [x, 0.12, z], [x, F - 0.05, z], 0.11, 0.11, { n: [0, 0, 1], tone: 1.3 }); }
    for (const [a, b] of [[[-VX, VZ - 0.06], [VX, VZ - 0.06]], [[-VX + 0.06, -Z], [-VX + 0.06, VZ]], [[VX - 0.06, -Z], [VX - 0.06, VZ]]]) f.plank('dark', [a[0], F - 0.14, a[1]], [b[0], F - 0.14, b[1]], 0.16, 0.1, { n: a[1] === b[1] ? [0, 0, 1] : [1, 0, 0], tone: 1.35 });
    const rail = (pts) => {
      for (let i = 1; i < pts.length; i++) for (const [y, q] of [[0.52, 0.036], [0.34, 0.026], [0.1, 0.03]]) f.tube(q > 0.03 ? 'paint' : 'dark', [[pts[i - 1][0], F + y, pts[i - 1][1]], [pts[i][0], F + y, pts[i][1]]], q, 9, { tone: q > 0.03 ? RED : 1.4 });
      for (const [k, [x, z]] of pts.entries()) {
        f.tube('dark', [[x, F - 0.05, z], [x, F + 0.6, z]], 0.05, 10, { tone: 1.4 });
        if (k === 0) { f.tube('brass', [0.58, 0.64, 0.68, 0.74, 0.8].map((y) => [x, F + y, z]), [0.056, 0.056, 0.036, 0.055, 0.008], 12, { tone: 0.85 }); }
        dab(f, [x, F + (k ? 0.6 : 0.8), z], 0.1, 0.1, 0.05);
      }
      for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; f.within([(a[0] + b[0]) / 2, F + 0.55, (a[1] + b[1]) / 2], [0, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0], () => f.mantle(FLAT, Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.08, 0.07, 0.06, FLAT, { nu: 14, nv: 4, sharp: 3, over: 0.005 })); }
    };
    for (const k of [-1, 1]) rail([[k * 1.12, VZ - 0.08], [k * 2.2, VZ - 0.08], [k * (VX - 0.08), VZ - 0.08], [k * (VX - 0.08), 0.5], [k * (VX - 0.08), -Z + 0.08]]);
    // the steps under the porch
    for (let i = 0; i < 4; i++) { const y = F - 0.16 - i * 0.17; f.plank('dark', [-1.05, y + 0.03, VZ + 0.16 + i * 0.27], [1.05, y + 0.03, VZ + 0.16 + i * 0.27], 0.3, 0.07, { seg: 3, tone: 1.3 }); if (y > 0.1) f.block('dark', [0, (y - 0.02) / 2 + 0.03, VZ + 0.05 + i * 0.27], [2.0, Math.max(0.05, y - 0.08), 0.04], FLAT, { bevel: 0.004, tone: 0.8 }); }
    for (const k of [-1, 1]) f.plank('dark', [k * 1.1, F - 0.02, VZ], [k * 1.1, 0.06, VZ + 1.12], 0.2, 0.07, { n: [k, 0, 0], tone: 1.4 });
    // the roof, its ridge box, the logs across it and the forked ends that show the way to the gods
    swept(f, 7.5, line, { t: 0.17, tone: PATINA, lift: 0.14, snow: 0.42, ribs: 0.46, rafters: 0.32, ice: 0.6, n: 34 });
    f.block('copper', [0, 5.42, -0.2], [7.1, 0.3, 0.4], FLAT, { bevel: 0.03, tone: PATINA });
    f.mantle([0, 5.56, -0.2], 7.1, 0.5, 0.26, FLAT, { nu: 44, nv: 9, sharp: 5, over: 0.07 });
    for (const x of [-2.2, -1.1, 0, 1.1, 2.2]) { f.tube('dark', [[x, 5.68, -0.75], [x, 5.68, -0.2], [x, 5.68, 0.35]], [0.1, 0.14, 0.1], 12, { tone: 1.3 }); for (const e of [-0.76, 0.36]) f.tube('brass', [[x, 5.68, e - 0.01], [x, 5.68, e + 0.01]], 0.105, 12, { tone: 0.8 }); f.mantle([x, 5.79, -0.2], 0.2, 0.9, 0.12, FLAT, { nu: 5, nv: 10, sharp: 3, over: 0.01 }); }
    for (const k of [-1, 1]) for (const s of [-1, 1]) f.plank('dark', [k * 3.44, 4.9, -0.2 + s * 0.5], [k * 3.44, 6.5, -0.2 - s * 0.46], 0.17, 0.07, { n: [1, 0, 0], tone: 1.3 });
    // under the porch: the thick rope, the bell with its cord of three colours, the box, a paper lantern each side
    strawRope(f, [-1.27, 2.52, 4.12], [1.27, 2.52, 4.12], 0.12, 0.09, { n: 4 });
    f.within([0, 2.12, 3.3], FLAT, () => {
      f.tube('iron', [[0, line.over(3.3) - 2.28, 0], [0, 0.18, 0]], 0.012, 5);
      f.stone('brass', [0, 0.06, 0], [0.3, 0.28, 0.3], FLAT, { round: 1, rough: 0, n: 7, tone: 0.95 });
      f.tube('brass', Array.from({ length: 21 }, (_, i) => [0.155 * Math.cos((i / 20) * TAU), 0.05, 0.155 * Math.sin((i / 20) * TAU)]), 0.013, 6, { cap: false, tone: 1.1 });
      f.block('void', [0, -0.05, 0.05], [0.18, 0.05, 0.12], FLAT, { bevel: 0.01 });
      for (let k = 0; k < 3; k++) f.tube('cloth', Array.from({ length: 37 }, (_, i) => { const t = i / 36; const a = t * 19 + (k * TAU) / 3; return [0.026 * Math.cos(a), -0.06 - t * 1.0, 0.03 + 0.026 * Math.sin(a)]; }), 0.026, 6, { tone: [[1.3, 0.14, 0.1], [1.7, 1.7, 1.6], [0.3, 0.12, 0.44]][k] });
      f.tube('cloth', [[0, -1.04, 0.03], [0, -1.12, 0.03], [0, -1.3, 0.03]], [0.05, 0.055, 0.075], 10, { tone: [1.3, 0.14, 0.1] });
    });
    f.within([0, F, 2.3], FLAT, () => {
      box(f, 'dark', [-0.52, 0.52], [0.06, 0.52], [-0.24, 0.24], { tone: 1.35 });
      for (const k of [-1, 1]) f.block('dark', [k * 0.4, 0.04, 0], [0.1, 0.1, 0.56], FLAT, { bevel: 0.015, tone: 1.4 });
      f.block('void', [0, 0.53, 0], [0.92, 0.02, 0.38], FLAT, { bevel: 0.002 });
      for (let i = 0; i < 9; i++) f.plank('dark', [-0.46, 0.555, -0.18 + i * 0.045], [0.46, 0.555, -0.18 + i * 0.045], 0.024, 0.03, { n: [0, 1, 0.5], tone: 1.5 });
      for (const k of [-1, 1]) f.plank('dark', [-0.55, 0.555, k * 0.225], [0.55, 0.555, k * 0.225], 0.06, 0.08, { tone: 1.5 });
      write(f, '奉納', [0, 0.29, 0.246], 0.3, { gap: 1.3, tone: [0.9, 0.66, 0.24] });
    });
    for (const x of [-0.45, 0.45]) f.block('dark', [x, 3.14, 1.94], [0.09, 0.2, 0.2], FLAT, { bevel: 0.012, tone: 1.3 });
    f.within([0, 3.02, 2.02], [0.14, 0, 0], () => { f.block('dark', [0, 0, 0], [1.3, 0.44, 0.06], FLAT, { bevel: 0.02, tone: 1.0 }); for (const y of [-0.22, 0.22]) f.plank('brass', [-0.68, y, 0.01], [0.68, y, 0.01], 0.05, 0.07, { n: [0, 0, 1], tone: 0.8 }); write(f, '黒野神社', [0, 0, 0.036], 0.28, { tone: [0.95, 0.72, 0.28] }); });
    for (const k of [-1, 1]) f.within([k * 1.64, 1.98, 4.0], FLAT, () => {
      f.tube('iron', [[0, 0.54, 0], [0, 0.3, 0]], 0.008, 5);
      f.tube('dark', [[0, 0.24, 0], [0, 0.3, 0]], 0.12, 14, { tone: 1.2 }); f.tube('dark', [[0, -0.3, 0], [0, -0.24, 0]], 0.12, 14, { tone: 1.2 });
      f.tube('glow:akari', Array.from({ length: 13 }, (_, i) => [0, -0.25 + (i * 0.5) / 12, 0]), Array.from({ length: 13 }, (_, i) => 0.17 - 0.05 * Math.abs(i / 6 - 1) ** 3 + (i % 2 ? 0.006 : 0)), 16, { cap: false });
      write(f, '神', [0, 0, 0.178], 0.2, { tone: [0.5, 0.04, 0.03] });
    });
    f.mark('light', [0, 1.9, 4.6], { colour: 'fairygold', power: 8, reach: 10, night: true });
    // snow blown up onto the floor and against its feet
    for (const k of [-1, 1]) f.mantle([k * (X + 0.45), F + 0.005, -0.4], 0.7, 2.6, 0.18, FLAT, { nu: 8, nv: 14, sharp: 2.4, over: 0.01 });
    for (const [x, z, w, d, h] of [[0, -Z - 0.8, 6.4, 1.8, 0.7], [X + 1.5, -0.2, 1.4, 4.2, 0.5], [-X - 1.5, -0.2, 1.4, 4.2, 0.5]]) drift(f, [x, -0.04, z], w, d, h, jit(0.05));
    for (const x of [-2.4, 2.4]) drift(f, [x, -0.04, VZ + 0.5], 1.8, 1.1, 0.34, jit(0.1));
  });
}

// the fox's own little house on its stone, red, its doors shut
function hokora(f, x, z) {
  f.within([x, 0, z], FLAT, () => {
    f.block('stone', [0, 0.2, 0], [1.5, 0.52, 1.4], FLAT, { bevel: 0.04, wear: 0.02 });
    f.block('stone', [0, 0.06, 0.86], [0.9, 0.2, 0.36], FLAT, { bevel: 0.03, wear: 0.02 });
    box(f, 'paint', [-0.44, 0.44], [0.6, 1.36], [-0.36, 0.3], { tone: [0.86, 0.82, 0.74] });
    f.block('paint', [0, 0.54, 0.02], [1.14, 0.12, 1.0], FLAT, { bevel: 0.02, tone: RED });
    for (const a of [-1, 1]) { for (const b of [-0.37, 0.31]) f.block('paint', [a * 0.44, 0.98, b], [0.09, 0.8, 0.09], FLAT, { bevel: 0.012, tone: RED }); f.block('paint', [a * 0.42, 0.95, 0.56], [0.08, 0.78, 0.08], FLAT, { bevel: 0.012, tone: RED }); }
    f.block('paint', [0, 1.34, 0.56], [1.0, 0.09, 0.08], FLAT, { bevel: 0.012, tone: RED });
    f.block('paint', [0, 1.36, -0.03], [1.02, 0.09, 0.8], FLAT, { bevel: 0.012, tone: RED });
    for (const a of [-1, 1]) { f.block('paint', [a * 0.2, 0.96, 0.31], [0.36, 0.66, 0.03], FLAT, { bevel: 0.008, tone: RED }); f.block('brass', [a * 0.05, 0.96, 0.33], [0.05, 0.08, 0.015], FLAT, { bevel: 0.004 }); for (const y of [0.72, 1.2]) f.block('brass', [a * 0.32, y, 0.329], [0.12, 0.04, 0.012], FLAT, { bevel: 0.003 }); }
    const line = slope([1.42, -0.72], [1.95, -0.05], [1.4, 0.95]);
    for (const a of [-1, 1]) f.sheet('paint', (u, v) => { const z = mix(-0.36, 0.3, u); return [a * 0.44, mix(1.36, line.over(z) - 0.05, v), z]; }, 8, 3, { w: 0.7, d: 0.5, flip: a < 0, tone: [0.86, 0.82, 0.74] });
    for (const z of [-0.33, 0.27]) box(f, 'paint', [-0.43, 0.43], [1.33, line.over(z) - 0.045], [z - 0.02, z + 0.02], { tone: [0.86, 0.82, 0.74], bevel: 0.004 });
    swept(f, 1.6, line, { t: 0.06, tone: PATINA, lift: 0.05, snow: 0.2, ribs: 0.3, rafters: 0.2, ice: 0.25, n: 16 });
    f.block('copper', [0, 1.98, -0.05], [1.5, 0.1, 0.16], FLAT, { bevel: 0.02, tone: PATINA });
    strawRope(f, [-0.38, 1.27, 0.61], [0.38, 1.27, 0.61], 0.08, 0.035, { n: 3 });
    // rice cakes and a cup left on its step
    for (const [y, q] of [[0.63, 0.075], [0.69, 0.055]]) f.stone('china', [-0.22, y, 0.44], [q * 2, 0.06, q * 2], FLAT, { round: 1, rough: 0.01, n: 5, tone: 2.4 });
    f.tube('china', [[0.2, 0.6, 0.44], [0.2, 0.66, 0.44]], [0.022, 0.034], 12, { tone: 2.4 });
    drift(f, [0, -0.03, -0.9], 2, 1, 0.45, 0);
  });
}

export const GATES = Array.from({ length: 6 }, (_, i) => [-7.3 + 0.06 * Math.sin(i * 1.9), 5.4 - i * 1.02]);
const FOXY = [-7.3, -2.1];
const HALL_Z = -4.4;
// the whole of it, its front toward +z; g: how high the ground is
export function shrine(f, g) {
  const { jit } = f;
  torii(f, 0, 9.6, 0, { w: 3.9, h: 3.7, big: 1.3, name: '黒野神社', feet: [g(-2, 9.6), g(2, 9.6)] });
  // the paved way, swept: slabs a hand wide of snow between them and the banks
  for (let i = 0, z = 11.6; z > 1.1; i++, z -= 0.62) for (const k of [-0.5, 0.5]) f.block('slab', [k * 1.02 + jit(0.01), g(k, z) - 0.045 + jit(0.008), z - 0.3], [0.99, 0.13, 0.59], [jit(0.008), jit(0.01), jit(0.008)], { bevel: 0.02, tone: 1 + jit(0.12) });
  for (const k of [-1, 1]) {
    for (const [z, w] of [[8.0, 1.9], [4.6, 2.9], [1.9, 1.7]]) drift(f, [k * 1.45, g(k * 1.45, z) - 0.05, z], 0.85, w, 0.3, jit(0.04));
    stoneLantern(f, [k * 2.15, g(k * 2.15, 6.6), 6.6], 0, { k: 1.05 });
    komainu(f, [k * 2.2, g(k * 2.2, 3.5), 3.5], -k * 0.35, k > 0);
  }
  temizuya(f, 6.1, 6.2, -Math.PI / 2, g);
  wishes(f, 6.0, 1.3, -Math.PI / 2 + 0.15, g);
  fortunes(f, 3.1, 0.5, 0, g);
  hall(f, HALL_Z);
  // the box a fortune is drawn from, on its stand beside the lines they are tied to
  f.within([LOTS[0] - 1.0, g(LOTS[0] - 1, LOTS[1]), LOTS[1] - 0.95], [0, 0.1, 0], () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('dark', [a * 0.24, -0.2, b * 0.16], [a * 0.22, 0.8, b * 0.14], 0.05, 0.05, { tone: 1.3 });
    box(f, 'wood', [-0.3, 0.3], [0.78, 0.83], [-0.21, 0.21], { tone: [1.2, 0.96, 0.7] });
    f.tube('dark', [[-0.08, 0.83, 0], [-0.08, 1.12, 0], [-0.08, 1.15, 0]], [0.1, 0.1, 0.08], 6, { tone: 1.5, capTone: 1 });
    f.tube('void', [[-0.08, 1.15, 0], [-0.08, 1.153, 0]], 0.02, 8);
    f.within([0.16, 0.93, 0.02], [-0.2, 0, 0], () => { f.block('wood', [0, 0, 0], [0.13, 0.24, 0.02], FLAT, { bevel: 0.004, tone: [1.4, 1.14, 0.84] }); write(f, 'おみくじ', [0, 0, 0.011], 0.052, { down: true, tone: [0.5, 0.05, 0.04] }); });
    dab(f, [0.02, 0.83, -0.15], 0.5, 0.1, 0.05);
  });
  hokora(f, ...FOXY);
  for (const [i, [x, z]] of GATES.entries()) torii(f, x, z, jit(0.03), { w: 1.25, h: 1.95, y: g(x, z), rope: i === 0, name: i ? null : '稲荷', big: 0.72 });
  for (const k of [-1, 1]) fox(f, [FOXY[0] + k * 0.95, g(FOXY[0] + k * 0.95, FOXY[1] + 1.35), FOXY[1] + 1.35], -k * 0.2, k > 0 ? 'key' : 'jewel');
  // the rope round the tree a god lives in
  f.within([OLD_ONE.x, g(OLD_ONE.x, OLD_ONE.z), OLD_ONE.z], FLAT, () => {
    // how thick it has grown at its foot
    f.tube('bark', [-0.4, 0.1, 0.5, 1.2, 2.4, 4.2, 6.4, 8.6].map((y) => [0.03 * Math.sin(y * 2), y, 0]), [0.98, 0.9, 0.76, 0.68, 0.62, 0.54, 0.44, 0.33], 26, { cap: false, rough: 0.05 });
    for (let i = 0; i < 6; i++) { const a = 0.4 + i * 1.05; f.tube('bark', [[0.5 * Math.sin(a), 0.75, 0.5 * Math.cos(a)], [0.86 * Math.sin(a), 0.22, 0.86 * Math.cos(a)], [1.35 * Math.sin(a + 0.1), -0.08, 1.35 * Math.cos(a + 0.1)]], [0.16, 0.2, 0.08], 10, { rough: 0.05 }); }
  });
  f.within([OLD_ONE.x, g(OLD_ONE.x, OLD_ONE.z) + 1.45, OLD_ONE.z], FLAT, () => {
    const R = 0.72;
    for (let k = 0; k < 2; k++) f.tube('ochre', Array.from({ length: 61 }, (_, i) => { const a = (i / 60) * TAU; const b = a * 14 + k * Math.PI; const q = R + 0.035 * Math.cos(b); return [q * Math.sin(a), 0.035 * Math.sin(b), q * Math.cos(a)]; }), 0.042, 7, { cap: false, tone: [1.15, 1.75, 2.7] });
    for (let i = 0; i < 7; i++) f.within(FLAT, [0, 0.5 + (i / 7) * TAU, 0], () => { for (const [j, x] of [0, 0.045, 0.01, 0.055].entries()) f.block('linen', [x, -0.1 - j * 0.085, R + 0.05], [0.085, 0.095, 0.004], [0.04, 0, 0.1 * (j % 2 ? 1 : -1)], { bevel: 0.001, tone: 1.6 }); });
  });
  // a stone with the shrine's name, by the gate
  f.within([-3.3, g(-3.3, 9.2), 9.2], [0, 0.12, 0], () => { f.block('stone', [0, 0.05, 0], [0.9, 0.3, 0.7], FLAT, { bevel: 0.04, wear: 0.03 }); f.block('stone', [0, 1.1, 0], [0.42, 2.0, 0.34], FLAT, { bevel: 0.03, wear: 0.012, tone: 1.1, taper: 0.06 }); write(f, '黒野神社', [0, 1.14, 0.176], 0.34, { down: true, tone: 0.03 }); dab(f, [0, 2.1, 0], 0.38, 0.3, 0.12); drift(f, [0, -0.04, 0], 1.6, 1.4, 0.26, 0); });
}
// how high the hall's steps and the floor round it are at (x, z), or -1 off them
export function shrineFloor(x, z) {
  const b = z - HALL_Z;
  if (Math.abs(x) < 3.48 && b > -1.8 && b <= 2.7) return 0.72;
  return Math.abs(x) < 1.06 && b > 2.7 && b < 3.82 ? (0.72 * (3.82 - b)) / 1.12 : -1;
}
// what of it stops you, [x, z, w, d, turn]
export const shrineSolids = () => [
  [-2.05, 9.6, 0.5, 0.5], [2.05, 9.6, 0.5, 0.5], ...[-1, 1].flatMap((k) => [[k * 2.15, 6.6, 0.75, 0.75], [k * 2.2, 3.5, 0.9, 1.1], [FOXY[0] + k * 0.95, FOXY[1] + 1.35, 0.46, 0.54], [k * 1.35, HALL_Z + 4, 0.36, 0.36], [k * 2.32, HALL_Z + 2.62, 2.32, 0.1], [k * 3.4, HALL_Z + 0.41, 0.1, 4.42], [k * 1.1, HALL_Z + 3.26, 0.08, 1.12]]),
  [6.1, 6.2, 0.95, 1.8], ...[-0.76, 0.76].flatMap((x) => [-1.12, 1.12].map((z) => [6.1 + x, 6.2 + z, 0.3, 0.3])), [6.0, 1.3, 0.3, 2.3, 0.15], [3.1, 0.5, 2.1, 0.2],
  [0, HALL_Z, 5.3, 3.7], [0, HALL_Z + 2.3, 0.96, 0.44], [OLD_ONE.x, OLD_ONE.z, 1.3, 1.3], [FOXY[0], FOXY[1], 1.6, 1.5], [-3.3, 9.2, 0.6, 0.5], ...GATES.flatMap(([x, z]) => [-0.66, 0.66].map((k) => [x + k, z, 0.24, 0.24])),
];
