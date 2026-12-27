// What stands about the apartment house: bicycles, cartons and plants along its corridors, the letterboxes of its hall, and on its roof the lookout and the instruments turned on the monolith

import { bicycle } from './city.js';
import { crt } from './serverlab.js';
import { tripod } from './dump.js';
import { furnish } from './interiors.js';
import { sandbags, drumOf, vending } from './supplies.js';
import { FITTED } from './fitted.js';
import { dish, yagi } from './radiohouse.js';
import { write } from './kanji.js';

const FLAT = [0, 0, 0];
const T = Math.PI / 2;
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const OLIVE = [0.3, 0.34, 0.22];
const GREY = [0.62, 0.64, 0.6];
const bk = (f, kind, p, s, tone, o = {}) => f.block(kind, p, s, o.rot ?? FLAT, { bevel: 0.008, tone, ...o });
const loop = (rad, n = 22) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);
const pick = (f, list) => list[Math.floor(f.r() * list.length)];

// a round dial with its hand, its face toward +z
function gauge(f, [x, y, z], rad, turn = 0.6) {
  f.tube('void', [[x, y, z], [x, y, z + 0.004]], rad, 16);
  f.tube('steel', loop(rad, 16).map(([a, b]) => [x + a, y + b, z + 0.004]), rad * 0.12, 5, { cap: false, tone: 1.2 });
  f.within([x, y, z + 0.006], [0, 0, turn], () => f.block('leafplastic', [0, rad * 0.36, 0], [rad * 0.09, rad * 0.8, 0.002], FLAT, { bevel: 0.0005, tone: [1.2, 0.5, 0.2] }));
  for (let i = 0; i < 7; i++) { const a = -0.6 + (i / 6) * 4.34; f.block('leafplastic', [x + 0.78 * rad * Math.cos(a), y + 0.78 * rad * Math.sin(a), z + 0.0055], [rad * 0.14, rad * 0.05, 0.002], [0, 0, a], { bevel: 0.0005, tone: 1.1 }); }
}
// a cabinet w × h × d on feet, its front toward +z with what fill puts there; a hood of sheet metal and snow over it
function cabinet(f, w, h, d, tone, fill, { hood = true } = {}) {
  for (const s of [-1, 1]) f.plank('steel', [s * (w / 2 - 0.08), 0.05, -d / 2 + 0.03], [s * (w / 2 - 0.08), 0.05, d / 2 - 0.03], 0.09, 0.1, { n: [0, 1, 0], bevel: 0.01, tone: 0.7 });
  bk(f, 'hull', [0, 0.1 + h / 2, 0], [w, h, d], tone, { bevel: 0.02 });
  if (hood) {
    bk(f, 'hull', [0, h + 0.13, 0.03], [w + 0.12, 0.06, d + 0.16], tone.map((v) => v * 0.8), { bevel: 0.014 });
    f.mantle([0, h + 0.15, 0.03], w + 0.06, d + 0.1, 0.15, FLAT, { nu: 10, nv: 7, sharp: 4 });
  }
  f.within([0, 0.1, d / 2], FLAT, () => fill?.());
}
// a thick cable lying from point to point
const cable = (f, pts, rad = 0.018) => f.tube('rubber', pts, rad, 6, { cap: false, tone: 1.3 });

export const LOOKOUT = {
  cot: (f) => furnish(f, 'cot', {}),
  radio: (f) => furnish(f, 'radio', { lead: false }),
  crate(f) {
    bk(f, 'hull', [0, 0.26, 0], [0.92, 0.5, 0.62], OLIVE, { bevel: 0.03 });
    for (const x of [-0.32, 0.32]) bk(f, 'hull', [x, 0.26, 0], [0.05, 0.53, 0.65], [0.24, 0.27, 0.18], { bevel: 0.012 });
    for (const z of [-1, 1]) for (const x of [-0.18, 0.18]) f.block('steel', [x, 0.4, z * 0.32], [0.07, 0.1, 0.03], FLAT, { bevel: 0.006 });
    f.mantle([0, 0.51, 0], 0.86, 0.56, 0.1, FLAT, { nu: 8, nv: 6, sharp: 3 });
  },
  // the big glass on its legs, turned at the monolith
  scope(f) {
    for (let i = 0; i < 3; i++) f.tube('wood', [[0.5 * Math.cos(i * 2.094 + 0.5), 0, 0.5 * Math.sin(i * 2.094 + 0.5)], [0.05 * Math.cos(i * 2.094 + 0.5), 0.98, 0.05 * Math.sin(i * 2.094 + 0.5)]], 0.026, 7, { tone: 0.8 });
    f.tube('brass', [[0, 0.95, 0], [0, 1.08, 0]], 0.05, 10);
    f.within([0, 1.14, 0], [-0.1, 0, 0], () => {
      f.tube('hull', [[0, 0, -0.5], [0, 0, -0.46], [0, 0, 0.62], [0, 0, 0.66], [0, 0, 0.78]], [0.04, 0.052, 0.07, 0.088, 0.088], 16, { tone: [0.2, 0.24, 0.2] });
      for (const z of [-0.2, 0.2]) f.tube('brass', [[0, 0, z], [0, 0, z + 0.05]], 0.072, 14);
      f.tube('hull', [[0, 0.1, -0.2], [0, 0.1, 0.12]], 0.022, 8, { tone: 0.3 });
      for (const z of [-0.14, 0.06]) f.tube('hull', [[0, 0.05, z], [0, 0.1, z]], 0.012, 6, { tone: 0.3 });
    });
  },
  bags: (f) => sandbags(f, [[-0.95, 0], [0.95, 0]], 3),
  lamp(f) {
    tripod(f, true);
    f.mark('light', [0.25, 2.1, 0.4], { colour: 'tube', power: 11, reach: 13, lamp: 1 });
  },
  drums(f) {
    drumOf(f, [-0.32, 0, 0], 0.4, { tone: [0.6, 0.44, 0.08] });
    drumOf(f, [0.33, 0, 0.03], 1.5, { tone: [0.6, 0.44, 0.08] });
  },
  // a drum with a dead fire in it
  barrel(f) {
    f.tube('rust', [[0, 0, 0], [0, 0.02, 0], [0, 0.84, 0], [0, 0.86, 0]], [0.28, 0.29, 0.29, 0.28], 18, { cap: false });
    f.tube('char', [[0, 0.5, 0], [0, 0.56, 0]], [0.27, 0.1], 14);
    for (let i = 0; i < 5; i++) f.plank('char', [f.jit(0.12), 0.5, f.jit(0.12)], [f.jit(0.24), 0.95 + 0.15 * f.r(), f.jit(0.24)], 0.06, 0.05, {});
  },
  reel(f) {
    f.within([0, 0.42, 0], FLAT, () => {
      for (const s of [-1, 1]) f.tube('wood', [[0, 0, s * 0.3 - 0.03], [0, 0, s * 0.3 + 0.03]], 0.42, 20, { tone: 0.85 });
      f.tube('rubber', [[0, 0, -0.27], [0, 0, 0.27]], 0.3, 18, { tone: 1.2 });
    });
    f.tube('rubber', [[0.29, 0.4, 0], [0.42, 0.05, 0.1], [0.3, 0.02, 0.32]], 0.02, 5, { cap: false });
  },
  beacon(f) {
    for (let i = 0; i < 4; i++) f.tube('steel', [[0.3 * Math.cos(i * T + 0.78), 0, 0.3 * Math.sin(i * T + 0.78)], [0.05 * Math.cos(i * T + 0.78), 4.4, 0.05 * Math.sin(i * T + 0.78)]], 0.02, 6);
    for (let h = 0.5; h < 4.3; h += 0.5) for (let i = 0; i < 4; i++) {
      const at = (q, y) => { const s = mix(0.3, 0.05, y / 4.4); return [s * Math.cos(q * T + 0.78), y, s * Math.sin(q * T + 0.78)]; };
      f.tube('steel', [at(i, h), at(i + 1, h + (i % 2 ? 0.3 : 0))], 0.01, 5, { cap: false });
    }
    bk(f, 'glow:red', [0, 4.55, 0], [0.16, 0.2, 0.16], 1, { bevel: 0.05 });
    f.block('iron', [0, 4.4, 0], [0.2, 0.06, 0.2], FLAT, { bevel: 0.01 });
    f.mark('light', [0, 4.7, 0], { colour: 'red', power: 9, reach: 15 });
  },
  // a sheet stretched over poles for whoever watches up here
  tarp(f) {
    const [w, d] = [3.2, 2.4];
    const tops = [[-1, -1, 2.05], [1, -1, 1.95], [1, 1, 1.7], [-1, 1, 1.85]];
    for (const [a, b, h] of tops) f.tube('steel', [[a * w * 0.48, 0, b * d * 0.48], [a * w * 0.48, h, b * d * 0.48]], 0.022, 7);
    const y = (u, v) => mix(mix(tops[0][2], tops[1][2], u), mix(tops[3][2], tops[2][2], u), v) - 0.3 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) + 0.02 * Math.sin(u * 19) * Math.sin(v * 8);
    for (const flip of [false, true]) f.sheet('cloth', (u, v) => [(u - 0.5) * w, y(u, v) - (flip ? 0.012 : 0), (v - 0.5) * d], 20, 16, { w, d, tone: [0.32, 0.36, 0.24], flip: !flip });
    furnish(f, 'cot', {});
    f.within([1.1, 0, -0.5], [0, 0.4, 0], () => { bk(f, 'hull', [0, 0.26, 0], [0.92, 0.5, 0.62], OLIVE, { bevel: 0.03 }); for (const x of [-0.32, 0.32]) bk(f, 'hull', [x, 0.26, 0], [0.05, 0.53, 0.65], [0.24, 0.27, 0.18], { bevel: 0.012 }); });
    f.sheet('snow', (u, v) => { const e = Math.min(1, 6 * Math.min(u, 1 - u, v, 1 - v)); const [a, b] = [0.24 + 0.52 * u, 0.24 + 0.52 * v]; return [(a - 0.5) * w, y(a, b) + 0.005 + 0.12 * e * (2 - e), (b - 0.5) * d]; }, 14, 12, { w: 1.7, d: 1.2, flip: true });
  },

  // ---- what measures it ----

  // a dish on a turning mount, tipped at the monolith's middle, its drive and its cable
  dish(f) {
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.52; f.plank('steel', [0.1 * Math.cos(a), 0.09, 0.1 * Math.sin(a)], [1.05 * Math.cos(a), 0.09, 1.05 * Math.sin(a)], 0.12, 0.12, { n: [0, 1, 0], bevel: 0.012, tone: 0.8 }); f.tube('rubber', [[1.0 * Math.cos(a), 0, 1.0 * Math.sin(a)], [1.0 * Math.cos(a), 0.05, 1.0 * Math.sin(a)]], 0.11, 12, { tone: 1.2 }); }
    f.tube('hull', [[0, 0.03, 0], [0, 0.7, 0], [0, 0.74, 0], [0, 0.95, 0]], [0.2, 0.17, 0.27, 0.27], 18, { tone: GREY });
    f.tube('brushed', loop(0.29, 28).map(([a, b]) => [a, 0.8, b]), 0.02, 6, { cap: false, tone: 0.7 });
    for (const s of [-1, 1]) { f.plank('steel', [s * 0.24, 0.9, 0], [s * 0.24, 1.62, 0], 0.16, 0.05, { n: [1, 0, 0], bevel: 0.01, tone: 0.9 }); f.tube('brushed', [[s * 0.2, 1.52, 0], [s * 0.3, 1.52, 0]], 0.07, 14, { tone: 0.8 }); }
    f.within([0, 1.52, 0], [-0.24, 0, 0], () => {
      f.within([0, 0, 0.38], FLAT, () => dish(f, 1.08));
      bk(f, 'hull', [0, 0, -0.34], [0.34, 0.34, 0.42], GREY, { bevel: 0.03 });
      for (const s of [-1, 1]) f.plank('steel', [s * 0.12, 0, -0.5], [s * 0.12, 0, -0.86], 0.06, 0.03, { n: [1, 0, 0], tone: 0.8 });
      bk(f, 'iron', [0, 0, -0.9], [0.4, 0.3, 0.14], 1.4, { bevel: 0.02 });
    });
    f.tube('brushed', [[0.12, 0.78, -0.24], [0.12, 1.32, -0.42]], 0.028, 8, { tone: 0.9 });
    bk(f, 'hull', [0.42, 0.32, -0.28], [0.3, 0.42, 0.2], OLIVE, { bevel: 0.02 });
    f.plank('steel', [0.2, 0.3, -0.12], [0.36, 0.3, -0.24], 0.05, 0.03, { tone: 0.8 });
    bk(f, 'glow:green', [0.42, 0.44, -0.176], [0.03, 0.03, 0.01], 1, { bevel: 0.003 });
    cable(f, [[0.42, 0.12, -0.28], [0.44, 0.03, -0.42], [0.2, 0.02, -0.7], [-0.4, 0.02, -0.92]]);
  },
  // a board of small aerials on a frame, leaning back
  array(f) {
    const [w, h] = [2.1, 1.5];
    for (const s of [-1, 1]) { f.plank('steel', [s * 0.95, 0.06, 0.55], [s * 0.95, 0.06, -0.65], 0.1, 0.1, { n: [0, 1, 0], tone: 0.75 }); f.plank('steel', [s * 0.95, 0.08, -0.6], [s * 0.95, 1.5, -0.12], 0.07, 0.07, { n: [1, 0, 0], tone: 0.85 }); f.plank('steel', [s * 0.95, 0.08, 0.42], [s * 0.95, 1.7, -0.16], 0.08, 0.08, { n: [1, 0, 0], tone: 0.85 }); }
    f.within([0, 1.06, 0.13], [-0.34, 0, 0], () => {
      bk(f, 'hull', FLAT, [w, h, 0.07], [0.5, 0.52, 0.48], { bevel: 0.012 });
      for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) f.within([(i - 3) * 0.285, (j - 2) * 0.27, 0.035], FLAT, () => {
        f.tube('brass', [[0, 0, 0], [0, 0, 0.07]], 0.012, 7, { tone: 0.9 });
        f.tube('copper', loop(0.075, 14).map(([a, b]) => [a, b, 0.07]), 0.007, 5, { cap: false, tone: 1.1 });
        for (const a of [0, T]) f.tube('copper', [[-0.075 * Math.cos(a), -0.075 * Math.sin(a), 0.07], [0.075 * Math.cos(a), 0.075 * Math.sin(a), 0.07]], 0.006, 5, { tone: 1.1 });
      });
      for (const s of [-1, 1]) { f.block('steel', [s * w / 2, 0, 0], [0.05, h + 0.05, 0.1], FLAT, { bevel: 0.008, tone: 0.9 }); f.block('steel', [0, s * h / 2, 0], [w + 0.05, 0.05, 0.1], FLAT, { bevel: 0.008, tone: 0.9 }); }
      f.mantle([0, h / 2 + 0.02, 0], w, 0.1, 0.09, FLAT, { nu: 14, nv: 4, sharp: 3 });
      for (let i = 0; i < 5; i++) bk(f, 'hull', [-0.8 + i * 0.4, -0.2, -0.09], [0.26, 0.5, 0.12], GREY, { bevel: 0.015 });
      for (let i = 0; i < 5; i++) cable(f, [[-0.8 + i * 0.4, -0.44, -0.09], [-0.78 + i * 0.4, -0.72, -0.14], [-0.3 + i * 0.2, -0.96, -0.2]], 0.012);
    });
  },
  // two racks of instruments under one hood: dials, a trace, lamps, drawers
  racks(f) {
    cabinet(f, 2, 1.62, 0.7, [0.4, 0.43, 0.38], () => {
      for (const s of [-1, 1]) f.within([s * 0.5, 0, 0], FLAT, () => {
        bk(f, 'hull', [0, 0.81, 0.005], [0.9, 1.5, 0.02], [0.2, 0.22, 0.2]);
        bk(f, 'hull', [0, 1.36, 0.02], [0.84, 0.34, 0.03], [0.56, 0.58, 0.52]);
        for (let i = 0; i < 3; i++) gauge(f, [-0.27 + i * 0.27, 1.38, 0.036], 0.095, 1.2 - i * (s > 0 ? 0.8 : 0.5));
        bk(f, 'hull', [0, 0.98, 0.02], [0.84, 0.36, 0.03], [0.5, 0.52, 0.46]);
        bk(f, 'void', [-0.16, 0.98, 0.0365], [0.4, 0.28, 0.004], 1, { bevel: 0.001 });
        f.pane('glow:green', [[-0.34, 0.86], [0.02, 0.86], [0.02, 1.1], [-0.34, 1.1]], 0.0395);
        for (let i = 0; i < 6; i++) f.tube('leafplastic', [[0.14 + (i % 3) * 0.1, 1.05 - Math.floor(i / 3) * 0.13, 0.035], [0.14 + (i % 3) * 0.1, 1.05 - Math.floor(i / 3) * 0.13, 0.06]], 0.026, 12, { tone: 0.3 });
        for (let j = 0; j < 2; j++) {
          bk(f, 'hull', [0, 0.62 - j * 0.24, 0.02], [0.84, 0.21, 0.03], [0.44, 0.46, 0.42]);
          for (let i = 0; i < 9; i++) bk(f, ['glow:green', 'glow:amber', 'void', 'glow:green', 'void'][(i * 3 + j + (s > 0 ? 1 : 0)) % 5].replace('amber', 'sodium'), [-0.34 + i * 0.06, 0.66 - j * 0.24, 0.038], [0.022, 0.022, 0.006], 1, { bevel: 0.002 });
          for (const x of [0.28, 0.36]) f.tube('brushed', [[x, 0.62 - j * 0.24, 0.034], [x, 0.62 - j * 0.24, 0.055]], 0.02, 10, { tone: 0.9 });
        }
        for (let i = 0; i < 6; i++) bk(f, 'void', [0, 0.1 + i * 0.028, 0.0165], [0.7, 0.012, 0.004], 1, { bevel: 0.001 });
      });
      f.block('steel', [0, 0.81, 0.02], [0.05, 1.58, 0.04], FLAT, { bevel: 0.008, tone: 0.8 });
    });
    for (let i = 0; i < 4; i++) cable(f, [[-0.7 + i * 0.44, 0.4, -0.35], [-0.7 + i * 0.44, 0.06, -0.41], [-0.6 + i * 0.4, 0.02, -0.2]], 0.02);
    f.mark('light', [0, 1.2, 0.9], { colour: 'green', power: 1.6, reach: 4 });
  },
  // a lattice mast with beam aerials, a wind gauge and a lamp
  mast(f) {
    const H = 7.2;
    const at = (i, y) => { const s = mix(0.42, 0.14, y / H); return [s * Math.cos(i * 2.094), y, s * Math.sin(i * 2.094)]; };
    bk(f, 'concrete', [0, 0.08, 0], [1.3, 0.16, 1.3], 0.9, { bevel: 0.03 });
    for (let i = 0; i < 3; i++) f.tube('steel', [at(i, 0.1), at(i, H)], 0.03, 7, { tone: 1 });
    for (let k = 0; k < 14; k++) for (let i = 0; i < 3; i++) { f.tube('steel', [at(i, 0.2 + k * 0.5), at((i + 1) % 3, 0.7 + k * 0.5)], 0.011, 5, { cap: false, tone: 1 }); if (k % 2) f.tube('steel', [at(i, 0.2 + k * 0.5), at((i + 1) % 3, 0.2 + k * 0.5)], 0.011, 5, { cap: false, tone: 1 }); }
    f.tube('steel', [[0, H - 0.4, 0], [0, H + 1.6, 0]], 0.03, 8, { tone: 1.1 });
    bk(f, 'steel', [0, H - 0.02, 0], [0.34, 0.03, 0.34], 1, { bevel: 0.006 });
    for (const [y, turn, l] of [[H + 0.35, 0.5, 2], [H + 0.95, 2.1, 1.6]]) f.within([0, y, 0], [0, turn, 0], () => f.within([0.3, 0, 0], FLAT, () => yagi(f, l, 8)));
    for (let i = 0; i < 3; i++) { const a = i * 2.094; f.tube('steel', [[0, H + 1.6, 0], [0.18 * Math.cos(a), H + 1.6, 0.18 * Math.sin(a)]], 0.007, 5); f.stone('hull', [0.2 * Math.cos(a), H + 1.6, 0.2 * Math.sin(a)], [0.07, 0.07, 0.07], FLAT, { round: 1, n: 2, tone: 0.3 }); }
    f.within([at(0, 3.4)[0] + 0.06, 3.4, 0], [0, T, 0], () => { f.within([0, 0, 0.16], FLAT, () => dish(f, 0.42, { snow: 0.4 })); f.tube('steel', [[0, 0, -0.1], [0, 0, 0.1]], 0.03, 7); });
    bk(f, 'hull', [0, 1.3, 0.36], [0.4, 0.56, 0.2], GREY, { bevel: 0.02 });
    bk(f, 'glow:red', [0, H + 0.08, 0.1], [0.1, 0.12, 0.1], 1, { bevel: 0.03 });
    cable(f, [[0.02, 1.02, 0.36], [0.04, 0.3, 0.42], [0.3, 0.19, 0.58]]);
  },
  // the engine that feeds it all, humming under its cover, its fumes led away
  genset(f) {
    for (const s of [-1, 1]) f.plank('steel', [-0.95, 0.07, s * 0.34], [0.95, 0.07, s * 0.34], 0.14, 0.1, { n: [0, 1, 0], bevel: 0.012, tone: 0.7 });
    bk(f, 'hull', [0, 0.62, 0], [1.8, 0.96, 0.8], [0.66, 0.5, 0.12], { bevel: 0.03 });
    for (const s of [-1, 1]) f.within(FLAT, [0, s > 0 ? 0 : Math.PI, 0], () => {
      for (let i = 0; i < 9; i++) bk(f, 'void', [-0.5, 0.34 + i * 0.05, 0.401], [0.5, 0.022, 0.006], 1, { bevel: 0.001 });
      bk(f, 'hull', [0.34, 0.62, 0.405], [0.72, 0.72, 0.02], [0.58, 0.44, 0.1]);
      f.tube('steel', [[0.58, 0.62, 0.41], [0.58, 0.62, 0.45], [0.58, 0.74, 0.45], [0.58, 0.74, 0.41]], 0.01, 6);
    });
    write(f, '発電機', [0.28, 0.78, 0.417], 0.13, { tone: 0.05 });
    f.tube('iron', [[-0.72, 1.08, -0.2], [-0.72, 1.5, -0.2], [-0.72, 1.62, -0.24], [-0.72, 1.68, -0.36]], 0.045, 10, { tone: 1.6 });
    f.tube('iron', [[-0.72, 1.2, -0.2], [-0.72, 1.44, -0.2]], 0.09, 12, { tone: 1.3 });
    f.mantle([0.2, 1.09, 0], 1.3, 0.74, 0.12, FLAT, { nu: 12, nv: 7, sharp: 4 });
    f.within([0.92, 0.62, 0], [0, T, 0], () => { bk(f, 'hull', [0, 0, 0.02], [0.5, 0.5, 0.06], [0.2, 0.22, 0.2]); gauge(f, [-0.12, 0.1, 0.052], 0.07); gauge(f, [0.08, 0.1, 0.052], 0.07, -0.5); bk(f, 'glow:green', [-0.12, -0.08, 0.054], [0.03, 0.03, 0.01], 1, { bevel: 0.003 }); bk(f, 'glow:sodium', [0.02, -0.08, 0.054], [0.03, 0.03, 0.01], 1, { bevel: 0.003 }); });
    cable(f, [[0.95, 0.3, 0.1], [0.98, 0.04, 0.16], [0.9, 0.02, 0.42]], 0.026);
  },
  // a coil on a stand that feels how the monolith pulls, a needle over it writing on a drum
  magnet(f) {
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; f.tube('brass', [[0.4 * Math.cos(a), 0, 0.4 * Math.sin(a)], [0.05 * Math.cos(a), 0.86, 0.05 * Math.sin(a)]], 0.018, 7, { tone: 0.8 }); }
    f.tube('wood', [[0, 0.82, 0], [0, 0.88, 0]], 0.24, 20, { tone: 0.7 });
    f.within([0, 1.18, 0], FLAT, () => {
      for (const a of [0, T]) f.within(FLAT, [0, a, 0], () => { for (let i = 0; i < 4; i++) f.tube('copper', loop(0.27, 26).map(([x, y]) => [x, y, -0.03 + i * 0.02]), 0.011, 6, { cap: false, tone: 1.2 }); f.tube('wood', loop(0.29, 26).map(([x, y]) => [x, y, 0]), 0.012, 6, { cap: false, tone: 0.6 }); });
      f.tube('brushed', [[0, -0.3, 0], [0, 0.16, 0]], 0.008, 6);
      f.tube('steel', [[-0.18, 0, 0.05], [0, 0.02, 0], [0.18, 0, -0.05]], [0.002, 0.01, 0.002], 6, { tone: 1.4 });
    });
    cable(f, [[0.2, 0.84, 0.08], [0.34, 0.5, 0.2], [0.36, 0.02, 0.26], [0.1, 0.02, 0.4]], 0.01);
  },
  // the desk they read it at: two screens, keys, a paper strip, a telephone
  console(f) {
    for (const s of [-1, 1]) f.plank('steel', [s * 0.76, 0, 0], [s * 0.76, 0.74, 0], 0.06, 0.62, { n: [1, 0, 0], bevel: 0.01, tone: 0.8 });
    bk(f, 'hull', [0, 0.77, 0], [1.66, 0.06, 0.76], [0.44, 0.47, 0.42], { bevel: 0.012 });
    bk(f, 'hull', [0, 0.36, -0.3], [1.5, 0.6, 0.03], [0.36, 0.38, 0.34]);
    for (const x of [-0.46, 0.14]) f.within([x, 0.8, -0.1], [0, 0.1 - x * 0.4, 0], () => crt(f, FLAT, 0, 0.9, x < 0 ? 'screen' : 'log'));
    for (const x of [-0.46, 0.14]) { bk(f, 'leafplastic', [x, 0.812, 0.22], [0.44, 0.024, 0.16], [0.7, 0.68, 0.6]); for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) bk(f, 'leafplastic', [x - 0.187 + i * 0.034, 0.828, 0.165 + j * 0.036], [0.027, 0.012, 0.028], [0.9, 0.88, 0.8], { bevel: 0.003 }); }
    // the strip of paper it writes on, run over the edge
    bk(f, 'iron', [0.62, 0.87, -0.06], [0.3, 0.14, 0.3], 1.5, { bevel: 0.015 });
    f.sheet('linen', (u, v) => { const t = v * 1.1; return [0.52 + u * 0.2, t < 0.45 ? 0.945 - 0.1 * t : 0.9 - (t - 0.45) * 0.95, 0.09 + Math.min(t, 0.45) * 0.7 + 0.02 * Math.sin(t * 9)]; }, 4, 20, { w: 0.2, d: 0.9, flip: true, tone: 1 });
    f.tube('leafplastic', [[-0.8 + 0.06, 0.8, 0.2], [-0.74, 0.86, 0.2]], 0.05, 12, { tone: 0.3 });
    f.mark('light', [-0.1, 1.2, 0.5], { colour: 'screen', power: 2.2, reach: 4.5 });
  },
  // a cooler that blows off the building's heat, its fan under a grille
  cooler(f) {
    for (const s of [-1, 1]) f.plank('concrete', [-0.55, 0.06, s * 0.32], [0.55, 0.06, s * 0.32], 0.16, 0.12, { n: [0, 1, 0], bevel: 0.015 });
    bk(f, 'hull', [0, 0.68, 0], [1.1, 1.12, 0.84], [0.74, 0.74, 0.68], { bevel: 0.025 });
    for (const a of [0, Math.PI]) f.within(FLAT, [0, a, 0], () => { for (let i = 0; i < 16; i++) bk(f, 'void', [0, 0.26 + i * 0.056, 0.421], [0.94, 0.026, 0.006], 1, { bevel: 0.001 }); });
    f.tube('void', [[0, 1.241, 0], [0, 1.247, 0]], 0.36, 24);
    f.tube('hull', loop(0.37, 26).map(([a, b]) => [a, 1.25, b]), 0.03, 7, { cap: false, tone: 0.7 });
    for (let i = 0; i < 5; i++) f.within([0, 1.255, 0], [0, i * 1.2566, 0], () => f.block('iron', [0.18, 0, 0], [0.3, 0.012, 0.12], [0.4, 0, 0], { bevel: 0.004, tone: 1.4 }));
    for (let i = 1; i < 6; i++) f.tube('steel', loop(i * 0.06, 20).map(([a, b]) => [a, 1.285, b]), 0.005, 4, { cap: false, tone: 1.2 });
    for (const a of [0, T]) f.tube('steel', [[-0.36 * Math.cos(a), 1.283, -0.36 * Math.sin(a)], [0.36 * Math.cos(a), 1.283, 0.36 * Math.sin(a)]], 0.007, 5, { tone: 1.2 });
    f.tube('hull', [[0.55, 0.3, 0.2], [0.59, 0.3, 0.2], [0.59, 0.02, 0.2]], 0.03, 7, { tone: 0.6 });
  },
};

const TONES = [[0.5, 0.12, 0.1], [0.14, 0.26, 0.36], [0.3, 0.34, 0.3], [0.86, 0.84, 0.78], [0.1, 0.1, 0.12], [0.7, 0.5, 0.14]];
export const HALLTHINGS = {
  plant: (f) => f.within(FLAT, [0, f.r() * 6, 0], () => FITTED.plant(f, { dry: f.r() < 0.5 })),
  umbrellas: (f) => FITTED.umbrellas(f, {}),
  washer: (f) => FITTED.washer(f, {}),
  boxes(f) {
    const { r } = f;
    for (const [x, y, w, h, d, t] of [[-0.13, 0, 0.34, 0.28, 0.36, 0.03], [0.18, 0, 0.24, 0.22, 0.34, -0.04], [-0.12, 0.28, 0.3, 0.22, 0.3, 0.12]]) f.within([x, y, 0], [0, t, 0], () => {
      bk(f, 'ochre', [0, h / 2, 0], [w, h, d], [1.06, 0.8, 0.56].map((v) => v * (0.92 + 0.12 * r())), { bevel: 0.004 });
      bk(f, 'paint', [0, h + 0.0005, 0], [0.05, 0.002, d + 0.003], [0.9, 0.74, 0.5], { bevel: 0.0005 });
    });
    write(f, '荷物', [0.18, 0.11, 0.168], 0.08, { tone: 0.08 });
  },
  bike: (f) => bicycle(f, FLAT, 0, pick(f, TONES), false),
  // two crates for empty bottles, one on the other
  cases(f) {
    const tone = pick(f, [[0.66, 0.12, 0.08], [0.72, 0.56, 0.1], [0.12, 0.3, 0.5]]);
    for (const y of [0, 0.27]) {
      for (const [x, z, w, d] of [[0, 0.155, 0.4, 0.016], [0, -0.155, 0.4, 0.016], [0.192, 0, 0.016, 0.32], [-0.192, 0, 0.016, 0.32]]) { bk(f, 'leafplastic', [x, y + 0.06, z], [w, 0.12, d], tone, { bevel: 0.004 }); bk(f, 'leafplastic', [x, y + 0.235, z], [w, 0.05, d], tone, { bevel: 0.004 }); }
      for (const a of [-1, 1]) for (const b of [-1, 1]) bk(f, 'leafplastic', [a * 0.185, y + 0.13, b * 0.148], [0.03, 0.26, 0.03], tone, { bevel: 0.005 });
      bk(f, 'leafplastic', [0, y + 0.012, 0], [0.38, 0.02, 0.3], tone.map((v) => v * 0.8), { bevel: 0.003 });
      if (y) for (let i = 0; i < 6; i++) if (f.r() < 0.75) f.tube('ice', [0, 0.02, 0.17, 0.21, 0.27, 0.28].map((h) => [(i % 3 - 1) * 0.115, y + 0.022 + h, (i < 3 ? -1 : 1) * 0.072]), [0.034, 0.036, 0.036, 0.015, 0.014, 0.016], 10, { tone: [0.2, 0.34, 0.2] });
    }
  },
  // a child's three-wheeler
  trike(f) {
    const tone = pick(f, [[0.8, 0.12, 0.1], [0.1, 0.3, 0.7], [0.9, 0.5, 0.6]]);
    for (const [x, z, rad] of [[0.2, 0, 0.12], [-0.18, 0.14, 0.08], [-0.18, -0.14, 0.08]]) { f.tube('rubber', loop(rad - 0.012, 18).map(([a, b]) => [x + a, rad + b, z]), 0.013, 6, { cap: false, tone: 1.2 }); f.tube('leafplastic', [[x, rad, z - 0.012], [x, rad, z + 0.012]], rad - 0.02, 14, { tone: 1.1 }); }
    f.tube('leafmetal', [[-0.18, 0.08, -0.14], [-0.18, 0.08, 0.14]], 0.009, 6);
    f.tube('leafmetal', [[-0.18, 0.09, 0], [-0.08, 0.16, 0], [0.12, 0.2, 0], [0.17, 0.34, 0]], 0.014, 7, { tone: tone.map((v) => 2 * v) });
    f.tube('leafmetal', [[0.2, 0.12, 0.035], [0.17, 0.3, 0.02], [0.14, 0.44, 0]], 0.01, 6); f.tube('leafmetal', [[0.2, 0.12, -0.035], [0.17, 0.3, -0.02], [0.14, 0.44, 0]], 0.01, 6);
    f.tube('leafmetal', [[0.1, 0.45, 0.15], [0.14, 0.44, 0], [0.1, 0.45, -0.15]], 0.009, 6);
    for (const s of [-1, 1]) { f.tube('leafplastic', [[0.1, 0.45, s * 0.12], [0.09, 0.452, s * 0.18]], 0.014, 8, { tone }); bk(f, 'leafplastic', [0.2 + s * 0.03, 0.12 + s * 0.05, s * 0.055], [0.05, 0.012, 0.05], 0.3, { bevel: 0.003 }); }
    bk(f, 'leafplastic', [-0.08, 0.2, 0], [0.18, 0.035, 0.15], tone, { bevel: 0.014 });
    f.tube('leafmetal', [[-0.08, 0.15, 0], [-0.08, 0.19, 0]], 0.012, 6);
    bk(f, 'leafplastic', [-0.17, 0.28, 0], [0.025, 0.14, 0.15], tone, { bevel: 0.01, rot: [0, 0, 0.2] });
  },
  // what is left out for a cat
  bowls(f) {
    bk(f, 'linen', [0, 0.004, 0], [0.38, 0.006, 0.26], [0.7, 0.68, 0.62], { bevel: 0.002 });
    for (const [x, tone] of [[-0.09, [2.4, 2.3, 2.1]], [0.09, [0.6, 1.2, 2.0]]]) { f.tube('china', [0, 0.01, 0.04, 0.045, 0.02].map((h) => [x, 0.008 + h, 0]), [0.045, 0.055, 0.075, 0.07, 0.05], 16, { cap: false, tone }); f.tube(x < 0 ? 'ochre' : 'puddle', [[x, 0.024, 0], [x, 0.036, 0]], 0.062, 14, { tone: x < 0 ? [0.5, 0.3, 0.18] : 1 }); }
  },
  // a snow shovel and a broom against the wall, their feet out
  shovel(f) {
    f.within([-0.1, 0, 0.06], [-0.13, 0, 0.03], () => {
      f.tube('wood', [[0, 0.3, 0], [0, 1.3, 0]], 0.015, 8, { tone: 0.9 });
      f.tube('leafplastic', [[-0.07, 1.31, 0], [0.07, 1.31, 0]], 0.016, 8, { tone: 0.4 });
      for (const flip of [false, true]) f.sheet('leafplastic', (u, v) => [(u - 0.5) * 0.36, 0.01 + v * 0.36, 0.05 * Math.cos((u - 0.5) * 2.6) - 0.045 + (flip ? -0.006 : 0.006)], 8, 6, { w: 0.36, d: 0.36, flip: !flip, tone: [0.9, 0.3, 0.1] });
      f.tube('leafplastic', [[0, 0.16, 0.012], [0, 0.34, 0.004]], 0.022, 8, { tone: [0.9, 0.3, 0.1] });
    });
    f.within([0.16, 0, 0.06], [-0.13, 0, -0.03], () => {
      f.tube('wood', [[0, 0.3, 0], [0, 1.22, 0]], 0.012, 8, { tone: 1 });
      f.tube('ochre', [[0, 0.01, 0], [0, 0.2, 0], [0, 0.34, 0]], [0.1, 0.055, 0.018], 12, { tone: 1.1 });
      f.tube('red', [[0, 0.27, 0], [0, 0.29, 0]], 0.036, 10);
    });
  },
  extinguisher(f) {
    f.tube('leafmetal', [0, 0.02, 0.4, 0.46, 0.5].map((h) => [0, h, 0]), [0.06, 0.074, 0.074, 0.03, 0.024], 16, { tone: [1.5, 0.1, 0.07] });
    f.tube('rubber', [[0.02, 0.48, 0], [0.11, 0.42, 0.02], [0.1, 0.14, 0.02]], 0.012, 7, { tone: 1.2 });
    bk(f, 'brushed', [0, 0.52, 0.03], [0.03, 0.02, 0.11], 0.9, { bevel: 0.004 });
    bk(f, 'leafplastic', [0, 0.24, 0.0745], [0.08, 0.13, 0.002], [1.1, 1.1, 1.0], { bevel: 0.0005 });
    bk(f, 'hull', [0, 0.006, 0], [0.26, 0.012, 0.2], [0.7, 0.1, 0.08], { bevel: 0.003 });
  },
  vending: (f) => vending(f, FLAT, 0, { broken: false, tone: [0.7, 0.06, 0.05], line: [1.1, 1.1, 1.06] }),
  // a bench of three moulded seats
  seat(f) {
    f.plank('steel', [-0.8, 0.36, 0], [0.8, 0.36, 0], 0.06, 0.05, { n: [0, 1, 0], tone: 0.9 });
    for (const s of [-1, 1]) { f.plank('steel', [s * 0.62, 0.04, 0], [s * 0.62, 0.35, 0], 0.05, 0.05, { tone: 0.9 }); f.plank('steel', [s * 0.62, 0.02, -0.24], [s * 0.62, 0.02, 0.24], 0.05, 0.04, { n: [0, 1, 0], tone: 0.9 }); }
    for (let i = -1; i < 2; i++) for (const flip of [false, true]) f.sheet('leafplastic', (u, v) => { const t = v * 2; const x = (u - 0.5) * (0.48 - 0.1 * Math.max(0, t - 1)); const dip = 0.03 * Math.cos((u - 0.5) * 3); return t < 1 ? [i * 0.54 + x, 0.42 - dip * t + 0.03 * (1 - t) * (1 - t) * -1 - (flip ? 0.012 : 0), 0.24 - t * 0.42] : [i * 0.54 + x, 0.42 - dip + (t - 1) * 0.38, -0.18 - 0.09 * (t - 1) - dip - (flip ? 0.012 : 0)]; }, 8, 12, { w: 0.5, d: 0.85, flip: flip, tone: [0.9, 0.42, 0.12] });
  },
  // the letterboxes of seventy flats, some overfull
  postboxes(f) {
    const { r } = f;
    const [n, m, w, h] = [14, 5, 0.19, 0.2];
    bk(f, 'hull', [0, 1.05, -0.03], [n * w + 0.06, m * h + 0.06, 0.22], [0.5, 0.52, 0.5], { bevel: 0.01 });
    for (const s of [-1, 1]) bk(f, 'hull', [s * (n * w * 0.44), 0.26, -0.03], [0.08, 0.52, 0.16], [0.42, 0.44, 0.42], { bevel: 0.01 });
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const [x, y] = [(i - (n - 1) / 2) * w, 1.05 + (j - (m - 1) / 2) * h];
      bk(f, 'brushed', [x, y, 0.084], [w - 0.012, h - 0.012, 0.012], 0.66 + 0.05 * r(), { bevel: 0.003 });
      bk(f, 'void', [x, y + 0.055, 0.0905], [w - 0.05, 0.022, 0.002], 1, { bevel: 0.0005 });
      write(f, `${m * 2 - Math.floor(j * 2) + (i > 6 ? 1 : 0)}0${(i % 7) + 1}`, [x - 0.03, y - 0.045, 0.0915], 0.026, { tone: 0.08 });
      f.tube('brass', [[x + 0.055, y - 0.045, 0.09], [x + 0.055, y - 0.045, 0.1]], 0.011, 8);
      if (r() < 0.24) for (let k = 0; k < 1 + r() * 3; k++) f.block('linen', [x + f.jit(0.02), y + 0.052 + k * 0.005, 0.12], [0.1, 0.004, 0.09], [0.12 + f.jit(0.1), f.jit(0.1), 0], { bevel: 0.0008, tone: [[1, 0.98, 0.9], [0.95, 0.8, 0.5], [0.7, 0.85, 1]][Math.floor(r() * 3)] });
    }
    bk(f, 'hull', [0, 1.7, 0.06], [0.7, 0.16, 0.02], 1.05, { bevel: 0.004 });
    write(f, '郵便受', [0, 1.7, 0.072], 0.11, { tone: 0.08 });
    bk(f, 'hull', [0, 1.62, 0], [0.04, 0.12, 0.08], [0.5, 0.52, 0.5], { bevel: 0.006 });
  },
  // six bicycles in a rack of hoops
  bikerack(f) {
    for (const z of [-0.42, 0.42]) f.tube('steel', [[-1.9, 0.05, z], [1.9, 0.05, z]], 0.022, 7, { tone: 1 });
    for (let i = 0; i < 7; i++) {
      const x = -1.68 + i * 0.56;
      f.tube('steel', [[x, 0.05, -0.42], [x, 0.36, -0.36], [x, 0.36, -0.1], [x, 0.05, 0.02]], 0.012, 6, { tone: 1 });
      if (i !== 3 && f.r() < 0.86) f.within([x + 0.05, 0, 0], [0, T, 0], () => bicycle(f, FLAT, 0, pick(f, TONES), false));
    }
  },
  // a rubber dinghy let down and rolled up, somebody's summer
  rubber(f) {
    for (let i = 0; i < 3; i++) f.tube('cloth', [[-0.48 + 0.04 * i, 0.13 + (i === 2 ? 0.17 : 0), i === 1 ? 0.13 : i === 2 ? 0 : -0.11], [0.48 - 0.05 * i, 0.13 + (i === 2 ? 0.17 : 0), i === 1 ? 0.13 : i === 2 ? 0 : -0.11]], [0.12, 0.125], 14, { tone: [0.9, 0.44, 0.08] });
    for (const x of [-0.2, 0.22]) f.tube('linen', loop(0.24, 20).map(([a, b]) => [x, 0.24 + b * 0.92, a * 1.06]), 0.009, 5, { cap: false });
  },
};

