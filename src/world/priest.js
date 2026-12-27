// The house of the Ridge temple's priest: the altar he kept at home, his robes, and what he left on his walls
import { picture } from './lakehouse.js';
import { next, pinned } from './furniture.js';
import { cushion, daruma, scroll } from './tatami.js';
import { write } from './kanji.js';

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const mix = (a, b, t) => a + (b - a) * t;
const BLACK = [0.1, 0.09, 0.1];
const RED = [0.42, 0.045, 0.045];
const GILT = [1.3, 1.1, 0.8];

// an open book lying flat, its lines written close
function openBook(f, [x, y, z], turn, s = 1) {
  f.within([x, y, z], [0, turn, 0], () => {
    f.block('cloth', [0, 0.008 * s, 0], [0.44 * s, 0.014 * s, 0.3 * s], [0, 0, 0], { bevel: 0.004, tone: [0.3, 0.14, 0.1] });
    for (const k of [-1, 1]) {
      f.sheet('paint', (u, v) => [k * mix(0.004, 0.205, u) * s, (0.02 + 0.026 * Math.sin(Math.min(1, u * 1.25) * Math.PI) ** 0.7 * (1 - 0.6 * u)) * s, (v - 0.5) * 0.27 * s * k], 9, 2, { w: 0.2, d: 0.27, tone: [1.02, 0.96, 0.8] });
      for (let i = 0; i < 11; i++) f.block('void', [k * 0.105 * s, 0.0405 * s, (-0.1 + i * 0.02) * s], [(0.13 + f.jit(0.02)) * s, 0.0012, 0.0045 * s], [0, 0, -k * 0.1], { bevel: 0.0004, tone: 1.6 });
    }
    f.block('cloth', [0.012 * s, 0.03 * s, 0.13 * s], [0.018 * s, 0.003, 0.16 * s], [0, 0, 0], { bevel: 0.0006, tone: RED });
  });
}

// a string of beads run along pts, its drop at the end
function beads(f, pts, q = 0.0085) {
  for (const p of pts) f.stone('void', p, [q * 2, q * 2, q * 2], [0, 0, 0], { round: 1, rough: 0, n: 2, tone: 2.4 });
}

export const PRIEST = {
  // the altar at home: a black lacquered cabinet, its gold doors open on a tablet, candles on three steps, a sutra, and a low desk with its bell before it
  oratory(f) {
    const black = { bevel: 0.012, tone: 0.42 };
    f.block('dark', [0, 0.41, -0.42], [1.42, 0.82, 0.5], [0, 0, 0], black);
    for (const k of [-1, 0, 1]) { f.block('dark', [k * 0.46, 0.42, -0.166], [0.42, 0.6, 0.012], [0, 0, 0], { bevel: 0.006, tone: 0.9 }); f.block('brass', [k * 0.46, 0.42, -0.1585], [0.16, 0.16, 0.004], [0, 0, T / 2], { bevel: 0.002, tone: GILT }); }
    f.block('dark', [0, 0.845, -0.42], [1.52, 0.045, 0.58], [0, 0, 0], { bevel: 0.012, tone: 0.7 });
    f.block('cloth', [0, 0.869, -0.42], [0.62, 0.004, 0.56], [0, 0, 0], { bevel: 0.001, tone: RED });
    for (const s of [-1, 1]) f.plank('brass', [s * 0.29, 0.8715, -0.7], [s * 0.29, 0.8715, -0.14], 0.012, 0.001, { bevel: 0.0003, tone: GILT });
    f.block('cloth', [0, 0.72, -0.128], [0.62, 0.3, 0.004], [0, 0, 0], { bevel: 0.001, tone: RED });
    for (let i = 0; i < 9; i++) f.plank('brass', [-0.28 + i * 0.07, 0.575, -0.125], [-0.28 + i * 0.07, 0.55, -0.125], 0.012, 0.002, { n: [0, 0, 1], tone: GILT });
    for (let k = 0; k < 2; k++) f.block('dark', [0, 0.9 + 0.075 * k, -0.56 - 0.05 * k], [1.24 - 0.1 * k, 0.075, 0.2 - 0.07 * k], [0, 0, 0], { bevel: 0.006, tone: 0.9 });
    // the shrine on top: a gold wall, two doors folded back, a roof, the tablet
    f.block('brass', [0, 1.36, -0.665], [0.66, 0.68, 0.01], [0, 0, 0], { bevel: 0.002, tone: GILT });
    for (const k of [-1, 1]) {
      f.block('dark', [k * 0.35, 1.36, -0.6], [0.04, 0.72, 0.15], [0, 0, 0], black);
      f.within([k * 0.37, 1.36, -0.53], [0, k * 0.5, 0], () => { f.block('dark', [k * 0.16, 0, 0], [0.31, 0.7, 0.02], [0, 0, 0], black); f.block('brass', [k * 0.16, 0, 0.0115], [0.25, 0.62, 0.004], [0, 0, 0], { bevel: 0.001, tone: GILT }); });
    }
    f.block('dark', [0, 1.74, -0.58], [0.86, 0.05, 0.26], [0, 0, 0], { bevel: 0.012, tone: 0.8 });
    f.block('dark', [0, 1.79, -0.6], [0.66, 0.06, 0.2], [0, 0, 0], { bevel: 0.016, tone: 0.6 });
    f.block('dark', [0, 1.29, -0.635], [0.13, 0.42, 0.02], [0, 0, 0], { bevel: 0.006, tone: 0.5 });
    f.within([0, 1.3, -0.624], [0, 0, 0], () => write(f, '南無', [0, 0, 0.0], 0.1, { down: true, brush: true, tone: [1.0, 0.7, 0.24] }));
    const lamp = next(f);
    [[-0.56, 0.938, -0.51, 0.2], [-0.42, 0.938, -0.5, 0.12], [-0.28, 0.938, -0.51, 0.16], [0.3, 0.938, -0.5, 0.1], [0.44, 0.938, -0.51, 0.21], [0.56, 0.938, -0.5, 0.13], [-0.5, 1.013, -0.61, 0.26], [0.5, 1.013, -0.61, 0.24], [-0.34, 1.013, -0.61, 0.14], [0.36, 1.013, -0.61, 0.17]].forEach(([x, y, z, h], i) => {
      f.tube('brass', [[x, y, z], [x, y + 0.008, z], [x, y + 0.02, z]], [0.036, 0.045, 0.03], 12, { tone: 0.9 });
      f.tube('wax', [[x, y + 0.012, z], [x, y + 0.03, z], [x, y + h, z]], [0.026, 0.02, 0.017], 8, { rough: 0.16, capTone: 1.4 });
      f.tube('char', [[x, y + h, z], [x + 0.002, y + h + 0.012, z]], 0.002, 4);
      if (i % 5 !== 3) f.mark('wick', [x, y + h, z], { size: 0.8, lamp });
    });
    f.mark('light', [0, 1.36, -0.24], { colour: 'candle', power: 4.6, reach: 7, lamp, what: 'candle' });
    openBook(f, [-0.02, 0.872, -0.3], 0, 0.8);
    // a bowl of ice from under the hill, and his beads
    f.tube('brass', [[0.42, 0.868, -0.27], [0.42, 0.885, -0.27], [0.42, 0.93, -0.27]], [0.035, 0.03, 0.09], 18, { cap: false, tone: 1.1 });
    for (let i = 0; i < 5; i++) f.stone('ice', [0.42 + f.jit(0.035), 0.92 + 0.012 * i, -0.27 + f.jit(0.035)], [0.05, 0.035, 0.045], [f.jit(0.5), i, 0], { rough: 0.2, n: 2 });
    beads(f, Array.from({ length: 27 }, (_, i) => [-0.44 + 0.085 * Math.cos((i / 27) * TAU), 0.876, -0.27 + 0.055 * Math.sin((i / 27) * TAU)]));
    beads(f, Array.from({ length: 5 }, (_, i) => [-0.44 + 0.02 * i, 0.876, -0.205 + 0.017 * i]), 0.01);
    // the low desk he sat at: a book of sutras, the bell on its cushion, the wooden fish and its stick
    f.within([0, 0, 0.2], [0, 0, 0], () => {
      f.block('dark', [0, 0.3, 0], [0.84, 0.03, 0.34], [0, 0, 0], { bevel: 0.01, tone: 0.8 });
      for (const k of [-1, 1]) f.block('dark', [k * 0.36, 0.145, 0], [0.035, 0.29, 0.28], [0, 0, 0], { bevel: 0.006, tone: 0.6 });
      f.within([0, 0.317, 0.02], [0, 0, 0], () => openBook(f, [0, 0, 0], 0, 0.75));
      for (const [x, c] of [[-0.3, RED], [0.3, [0.24, 0.1, 0.3]]]) f.stone('cloth', [x, 0.335, 0], [0.17, 0.045, 0.17], [0, 0, 0], { round: 0.7, n: 4, tone: c });
      f.tube('brass', [0, 0.012, 0.06, 0.1].map((y) => [-0.3, 0.352 + y, 0]), [0.03, 0.055, 0.075, 0.078], 20, { tone: 1.2, capTone: 0.3 });
      f.stone('red', [0.3, 0.4, 0], [0.15, 0.12, 0.13], [0, 0.3, 0], { round: 0.95, rough: 0.02, n: 5, tone: 1.2 });
      f.block('void', [0.3, 0.385, 0.06], [0.1, 0.012, 0.02], [0, 0.3, 0], { bevel: 0.003 });
      f.tube('wood', [[0.16, 0.325, 0.12], [0.36, 0.33, 0.14]], 0.007, 6); f.stone('cloth', [0.38, 0.333, 0.142], [0.04, 0.034, 0.034], [0, 0, 0], { round: 1, n: 2 });
    });
    cushion(f, 0, 0.56, 0, [0.3, 0.08, 0.26]);
  },
  // his robes on a rail: two black, one red with its stole worked in gold, a sedge hat over them and boots under
  vestments(f) {
    for (const k of [-1, 1]) {
      f.tube('wood', [[k * 0.5, 0.03, 0], [k * 0.5, 1.78, 0]], 0.02, 9, { tone: 0.5 });
      f.block('wood', [k * 0.5, 0.03, 0], [0.05, 0.05, 0.42], [0, 0, 0], { bevel: 0.01, tone: 0.5 });
    }
    f.tube('wood', [[-0.53, 1.74, 0], [0.53, 1.74, 0]], 0.017, 9, { tone: 0.55 });
    f.plank('wood', [-0.5, 0.2, 0], [0.5, 0.2, 0], 0.3, 0.025, { tone: 0.5 });
    [[-0.3, BLACK, 1.3], [0, RED, 1.38], [0.29, BLACK, 1.26]].forEach(([x, tone, l], i) => f.within([x, 1.7, 0], [0, T - 0.35 + 0.2 * i, 0], () => {
      f.tube('iron', [[0, 0.04, 0], [0.015, 0.075, 0], [0.03, 0.05, 0]], 0.005, 5);
      f.tube('wood', [[-0.2, -0.04, 0], [0, 0.025, 0], [0.2, -0.04, 0]], 0.011, 6, { tone: 0.8 });
      f.sheet('cloth', (u, v) => {
        const a = u * TAU;
        const [wide, deep] = [0.05 + 0.17 * Math.min(1, v * 5) + 0.06 * v, 0.03 + 0.035 * Math.min(1, v * 4) + 0.05 * v];
        const fold = 1 + 0.12 * v * Math.sin(a * 7 + i);
        return [wide * fold * Math.sin(a), 0.03 - l * v - 0.03 * Math.abs(Math.sin(a)) * (1 - v), deep * fold * Math.cos(a)];
      }, 48, 18, { w: 0.9, d: l, tone, loop: true, flip: true, shade: (u, v) => 0.72 + 0.3 * Math.sin(u * TAU * 7 + i) * v });
      for (const k of [-1, 1]) f.tube('cloth', [[k * 0.18, -0.06, 0], [k * 0.27, -0.34, 0.02], [k * 0.25, -0.66, 0.03]], [0.05, 0.06, 0.085], 9, { tone, cap: false });
      // the stole over the red one, worked in dull gold
      if (i === 1) for (const k of [-1, 1]) for (const [q, off] of [[1, 0], [-1, 0]]) f.sheet('linen', (u, v) => [k * (0.075 + 0.02 * v) + (u - 0.5) * 0.085, 0.045 - 1.02 * v, q * (0.072 + 0.055 * v + off)], 2, 12, { w: 0.085, d: 1, tone: [0.62, 0.46, 0.2], flip: q < 0 });
    }));
    // the hat on the shelf over the rail
    f.plank('wood', [-0.55, 1.86, 0], [0.55, 1.86, 0], 0.32, 0.022, { tone: 0.55 });
    f.tube('ochre', [[-0.2, 1.875, 0], [-0.2, 1.9, 0], [-0.2, 2.04, 0], [-0.2, 2.05, 0]], [0.235, 0.22, 0.03, 0.004], 26, { tone: [1.1, 0.92, 0.56] });
    for (let i = 1; i < 6; i++) f.tube('ochre', Array.from({ length: 25 }, (_, j) => [-0.2 + (0.232 - i * 0.034) * Math.cos((j / 24) * TAU), 1.893 + i * 0.026, (0.232 - i * 0.034) * Math.sin((j / 24) * TAU)]), 0.003, 4, { cap: false, tone: [0.7, 0.56, 0.32] });
    f.block('ochre', [0.24, 1.91, 0], [0.3, 0.09, 0.22], [0, 0.1, 0], { bevel: 0.006, tone: [0.5, 0.4, 0.3] });
    for (const k of [-1, 1]) f.within([k * 0.09 + 0.2, 0.215, 0.02], [0, 0.1 * k, 0], () => {
      f.tube('rubber', [[0, 0.02, -0.05], [0, 0.12, -0.05], [0, 0.27, -0.055]], [0.05, 0.045, 0.058], 11, { tone: 1.6, capTone: 0.4 });
      f.stone('rubber', [0, 0.035, 0.04], [0.09, 0.075, 0.2], [0, 0, 0], { round: 0.9, rough: 0.05, n: 3, tone: 1.6 });
    });
  },
  // a staff with a lantern hung from its crook, leant in a corner, and the little bell he walked with
  staff(f) {
    f.tube('wood', [[0.12, 0.02, 0.14], [0, 1.72, 0], [0.01, 1.86, 0.01], [0.07, 1.93, 0.04], [0.14, 1.88, 0.08], [0.13, 1.8, 0.08]], [0.02, 0.017, 0.016, 0.015, 0.014, 0.012], 9, { rough: 0.1, tone: 0.6 });
    f.tube('iron', [[0.13, 1.8, 0.08], [0.13, 1.72, 0.08]], 0.005, 5);
    f.tube('brass', [[0.13, 1.72, 0.08], [0.13, 1.7, 0.08], [0.13, 1.65, 0.08], [0.13, 1.63, 0.08]], [0.012, 0.03, 0.045, 0.055], 14, { cap: false, tone: 1.1 });
    f.stone('iron', [0.13, 1.632, 0.08], [0.018, 0.018, 0.018], [0, 0, 0], { round: 1, n: 2 });
  },
};

// what hangs on his walls and lies on his floor
export function dressPriest(f, { on }, { coat, oilLamp, lone }) {
  f.within([-1.2, 2.62, -0.2], [0, 0, 0], () => oilLamp(f, { power: 6, reach: 8 }));
  on('front', (s) => {
    coat(f, 0.32 * s, [0.09, 0.085, 0.1]);
  });
  on('back', () => {
    f.plank('wood', [-1.0, 1.52, 0.12], [-0.3, 1.52, 0.12], 0.2, 0.024, { tone: 1 });
    daruma(f, [-0.62, 1.53, 0.15], 1.1, 0.2);
  });
  on('right', (s) => {
    scroll(f, [-0.62 * s, 1.5, 0.03], '鎮魂', { w: 0.44, h: 1.1 });
  });
  on('left', (s) => {
    // the fallen he prayed for, in small frames, a candle stub under the last
    [[-1.7, 0.3, 0.38, [0.36, 0.3, 0.26]], [-2.12, 0.26, 0.32, [0.3, 0.34, 0.36]], [-1.32, 0.24, 0.3, [0.42, 0.34, 0.24]]].forEach(([u, a, b, c], i) => picture(f, [u * s, 1.66 + 0.09 * (i % 2), 0.04], [0, 0, 0.02 * (i - 1)], a, b, c));
    // the yards of Blackmore on paper, one crossed through for each that emptied
    pinned(f, [2.35 * s, 1.62, 0.03], 0.86, 0.66, 9);
  });
  // what he burned down of an evening
  lone(f, [2.42, 0.535, -2.78], 0.07);
  for (let i = 0; i < 9; i++) f.stone('wax', [0.95 + f.jit(0.62), 0.006, -1.5 + f.jit(0.16)], [0.05 + 0.07 * f.r(), 0.016, 0.05 + 0.05 * f.r()], [0, i, 0], { round: 1, rough: 0.1, n: 2 });
}
