// The old mine's cage on its chain, and the storm lantern that swings in it

import { quadrant, LEVER } from './levers.js';
import { SHAFT as PIT } from './sites.js';
import { chain } from './works.js';
import { ring } from './halls.js';

const T = Math.PI / 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const TOP = 2.35;
// where the lamp's hook hangs
export const HOOK = 2.28;

// a rivet's head at p, looking along n
const rivet = (f, [x, y, z], [a, b, c], s = 0.014) => f.tube('iron', [[x, y, z], [x + a * s, y + b * s, z + c * s]], [s, 0.6 * s], 7, { tone: 1.9 });

// the cage: a plank floor in an iron frame, open to +z, plated to the shin and barred above, under a closed hood; floor at y 0; links is how much of the chain hangs over it
export function cage(f, links = 10.1) {
  const h = PIT.cage / 2;
  const e = h - 0.045;
  for (let i = 0; i < 9; i++) f.plank('dark', [-h, -0.035, -h + (i + 0.5) * (PIT.cage / 9)], [h, -0.035, -h + (i + 0.5) * (PIT.cage / 9)], PIT.cage / 9 - 0.01, 0.06, { tone: 1.2 + f.jit(0.15) });
  for (let s = 0; s < 4; s++) f.within(FLAT, [0, s * T, 0], () => {
    f.block('iron', [0, -0.12, e], [2 * h, 0.16, 0.08], FLAT, { bevel: 0.012, tone: 1.6 });
    f.block('iron', [0, 0.004, h - 0.03], [2 * h, 0.014, 0.06], FLAT, { bevel: 0.004, tone: 1.8 });
    // the beam round its top
    f.block('rust', [0, TOP, e], [2 * h, 0.1, 0.07], FLAT, { bevel: 0.01, tone: 0.95 });
    // the hood's leaf, dark under, ridged over, its foot shut by a lip
    const leaf = (k, y) => (u, v) => [mix(-h - 0.02, h + 0.02, u) * (1 - 0.88 * v), TOP + y + 0.56 * v, (h + 0.02) * (1 - 0.88 * v) * k];
    f.sheet('corr', leaf(1, 0.075), 10, 4, { w: 2, d: 1.2, flip: true, tone: 0.8 });
    f.sheet('rust', leaf(1, 0.04), 6, 3, { w: 2, d: 1.2, tone: 0.75 });
    f.block('rust', [0, TOP + 0.056, h + 0.02], [2 * h + 0.06, 0.05, 0.03], FLAT, { bevel: 0.008, tone: 0.9 });
  });
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    // a post of angle iron, a gusset at its foot and one at its head
    f.block('rust', [a * (h - 0.012), TOP / 2, b * (h - 0.05)], [0.024, TOP + 0.08, 0.1], FLAT, { bevel: 0.005 });
    f.block('rust', [a * (h - 0.05), TOP / 2, b * (h - 0.012)], [0.1, TOP + 0.08, 0.024], FLAT, { bevel: 0.005 });
    for (const [y, k] of [[0.02, 1], [TOP - 0.03, -1]]) {
      f.within([a * (h - 0.024), y, b * (h - 0.02)], [0, a > 0 ? -T : T, 0], () => { const q = a * b; f.tablet('iron', [[0, 0], [q * -0.24, 0], [q * -0.1, k * 0.2], [0, k * 0.24]], 0.014, { bevel: 0.004, tone: 1.6 }); });
      for (const [u, v] of [[0.05, 0.05], [0.16, 0.04], [0.05, 0.17]]) rivet(f, [a * (h - 0.032), y + k * v, b * (h - 0.02 - u)], [-a, 0, 0]);
    }
    // the hood's hips, over it and under it
    for (const [y, w] of [[0.055, 0.05], [0.095, 0.06]]) f.plank('rust', [a * h, TOP + y, b * h], [a * 0.1 * h, TOP + y + 0.535, b * 0.1 * h], w, 0.03, { tone: 0.85 });
  }
  // three sides: a plate to the shin, bars over it, rails, two flat bars crossed over those
  for (const turn of [T, Math.PI, -T]) f.within(FLAT, [0, turn, 0], () => {
    const W = 2 * h - 0.05;
    f.block('steel', [0, 0.18, e], [W, 0.34, 0.012], FLAT, { bevel: 0.003, tone: 0.7 });
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) rivet(f, [((i - 2.5) * W) / 6, k > 0 ? 0.31 : 0.06, e - 0.006], [0, 0, -1], 0.012);
    for (const [y, w] of [[0.36, 0.05], [1.0, 0.06]]) f.block('rust', [0, y, e], [W, w, 0.045], FLAT, { bevel: 0.012 });
    for (let i = 1; i < 11; i++) f.tube('iron', [[-h + (i * PIT.cage) / 11, 0.36, e], [-h + (i * PIT.cage) / 11, 1.0, e]], 0.0115, 6, { cap: false, tone: 1.7 });
    for (const k of [-1, 1]) f.plank('iron', [k * (h - 0.04), 1.02, e + k * 0.008], [-k * (h - 0.04), TOP - 0.03, e + k * 0.008], 0.05, 0.012, { n: [0, 0, 1], tone: 1.6 });
    f.tube('iron', [[0, (0.99 + TOP) / 2, e - 0.022], [0, (0.99 + TOP) / 2, e + 0.022]], 0.055, 14, { tone: 1.8 });
  });
  // the folded gate, against the left post
  const G = h - 0.075;
  for (const y of [0.05, 2.18]) f.block('iron', [-h + 0.21, y, G], [0.4, 0.024, 0.034], FLAT, { bevel: 0.006, tone: 1.6 });
  for (let i = 0; i < 6; i++) f.block('rust', [-h + 0.08 + i * 0.056, 1.115, G], [0.016, 2.13, 0.024], FLAT, { bevel: 0.004, tone: 1.1 });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) for (const s of [-1, 1]) f.plank('iron', [-h + 0.08 + i * 0.056, 0.22 + j * 0.31 + (s > 0 ? 0 : 0.28), G + s * 0.014], [-h + 0.136 + i * 0.056, 0.22 + j * 0.31 + (s > 0 ? 0.28 : 0), G + s * 0.014], 0.016, 0.006, { n: [0, 0, 1], tone: 1.7 });
  // shoes that keep it on its rails
  for (const k of [-1, 1]) for (const y of [0.02, TOP]) {
    f.block('iron', [k * (h + 0.06), y, 0], [0.14, 0.09, 0.22], FLAT, { bevel: 0.012, tone: 1.7 });
    for (const s of [-1, 1]) f.block('iron', [k * (h + 0.15), y, s * 0.085], [0.1, 0.09, 0.03], FLAT, { bevel: 0.008, tone: 1.7 });
  }
  // the bar across it that the lamp hangs from, and the lamp's hook
  f.block('rust', [0, TOP - 0.005, 0], [2 * h - 0.06, 0.06, 0.05], FLAT, { bevel: 0.01 });
  f.tube('iron', [[0, TOP - 0.02, 0], [0, HOOK + 0.012, 0]], 0.013, 8, { tone: 1.8 });
  f.tube('iron', ring(0.02, 12).map(([a, b]) => [a, HOOK + b, 0]), 0.006, 6, { cap: false, tone: 1.8 });
  // the lever's stand, strapped to the rail beside it
  quadrant(f, LEVER.mine);
  for (const s of [-1, 1]) f.block('iron', [(LEVER.mine[0] + 0.05 + e) / 2, 0.36, LEVER.mine[2] + s * 0.07], [e - LEVER.mine[0] + 0.06, 0.04, 0.016], FLAT, { bevel: 0.004, tone: 1.8 });
  // the cap that shuts the hood, its eye and the chain
  f.block('iron', [0, TOP + 0.64, 0], [0.36, 0.05, 0.36], FLAT, { bevel: 0.014, tone: 1.6 });
  f.tube('iron', [[0, TOP + 0.6, 0], [0, TOP + 0.7, 0], [0, TOP + 0.74, 0]], [0.075, 0.07, 0.04], 14, { tone: 1.7 });
  f.tube('iron', ring(0.1, 18).map(([a, b]) => [a, TOP + 0.82 + b, 0]), 0.026, 9, { cap: false, tone: 1.6 });
  chain(f, [0, TOP + 0.88, 0], [0, TOP + 0.9 + links, 0], 0.075);
}

// the storm lantern: its hook at the origin, hanging down; tank, burner and flame, a glass in its wires, a vented hood and the bail it hangs by
export function oilLamp(f, burn = {}) {
  chain(f, [0, 0, 0], [0, -0.2, 0], 0.022);
  const X = 0.098;
  // its bail, hooked into the ears of the two side pipes
  f.tube('iron', [...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return [X * Math.cos(a), -0.31 + 0.11 * Math.sin(a), 0]; })], 0.005, 6, { tone: 1.9 });
  for (const k of [-1, 1]) {
    f.tube('iron', [[k * X, -0.31, 0], [k * X, -0.4, 0]], 0.005, 6, { tone: 1.9 });
    f.tube('copper', [[k * 0.045, -0.41, 0], [k * 0.085, -0.4, 0], [k * X, -0.43, 0], [k * (X + 0.004), -0.56, 0], [k * X, -0.68, 0], [k * 0.07, -0.72, 0]], 0.0105, 8);
  }
  // hood and chimney
  f.tube('copper', [[0, -0.33, 0], [0, -0.335, 0], [0, -0.36, 0], [0, -0.375, 0], [0, -0.42, 0], [0, -0.445, 0], [0, -0.455, 0]], [0.02, 0.05, 0.056, 0.04, 0.045, 0.082, 0.08], 18);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI + 0.2; f.block('iron', [0.045 * Math.cos(a), -0.395, 0.045 * Math.sin(a)], [0.012, 0.024, 0.012], [0, -a, 0], { bevel: 0.002, tone: 0.5 }); }
  // the glass and its wires
  f.tube('glasspane', [[0, -0.452, 0], [0, -0.48, 0], [0, -0.54, 0], [0, -0.6, 0], [0, -0.652, 0]], [0.05, 0.062, 0.074, 0.066, 0.046], 18, { cap: false });
  for (const [y, q] of [[-0.5, 0.079], [-0.6, 0.077]]) f.tube('iron', ring(q, 20).map(([a, b]) => [a, y, b]), 0.0035, 5, { cap: false, tone: 1.9 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 2 * Math.PI + 0.785; f.tube('iron', [-0.45, -0.5, -0.55, -0.6, -0.655].map((y, j) => { const q = [0.074, 0.079, 0.081, 0.077, 0.056][j]; return [q * Math.cos(a), y, q * Math.sin(a)]; }), 0.0035, 5, { cap: false, tone: 1.9 }); }
  // burner and flame
  f.tube('brass', [[0, -0.68, 0], [0, -0.655, 0], [0, -0.645, 0], [0, -0.625, 0]], [0.06, 0.056, 0.03, 0.016], 14, { tone: 0.8 });
  f.tube(`glow:candle${burn.lamp ?? ''}`, [[0, -0.632, 0], [0, -0.61, 0], [0, -0.58, 0], [0, -0.545, 0], [0, -0.51, 0]], [0.012, 0.027, 0.031, 0.019, 0.003], 10);
  // the tank, its filler and the wick's wheel
  f.tube('copper', [[0, -0.672, 0], [0, -0.69, 0], [0, -0.705, 0], [0, -0.765, 0], [0, -0.78, 0], [0, -0.79, 0]], [0.05, 0.075, 0.09, 0.093, 0.086, 0.075], 20);
  f.tube('brass', [[0.055, -0.7, 0.04], [0.055, -0.672, 0.04]], 0.015, 9, { tone: 0.8 });
  f.tube('brass', [[0, -0.665, 0.04], [0, -0.665, 0.1], [0, -0.665, 0.108]], [0.004, 0.004, 0.015], 9, { tone: 0.8 });
  f.mark('light', [0, -0.57, 0], { colour: 'candle', power: 11, reach: 11, what: 'oil lamp', ...burn });
}
