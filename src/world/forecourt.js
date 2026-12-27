// What crowds the cathedral outside: its stone figures and beasts, the broken gate over the steps, colonnades on the brink, tombs and machines between the buttresses, and the computer by its door; in the cave's metres

import { CHURCH, candle } from './cathedral.js';
import { caveLand } from './cave.js';
import { stairAt } from './hill.js';
import { archPts, archHalf, courses } from './halls.js';
import { wire } from './works.js';
import { rack } from './serverlab.js';
import { DUMP } from './dump.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const Z = CHURCH.z;
const mix = (a, b, t) => a + (b - a) * t;
const at0 = (z) => ([x, y]) => [x, y, z];
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const rnd = (i, k) => {
  const s = Math.sin(i * 91.7 + k * 233.1) * 43758.5453;
  return s - Math.floor(s);
};
const BAY = (i) => Z + CHURCH.from + CHURCH.bay * i;

// the computer that holds the map of the caves: where it stands and which way its screen looks
export const TERMINAL = { x: 4.12, z: 76.45, yaw: Math.PI + 0.3 };

// the colonnade along the brink: [x, z, how high what is left of each pier is]
const PIERS = [];
for (const k of [-1, 1]) {
  for (const x of [11.6, 15.8, 20, 24.3]) PIERS.push([k * x, 65.3, x > 24 ? 5 : 1.3 + 3.7 * rnd(x, k + 3)]);
  for (let i = 0; i < 20; i++) PIERS.push([k * 24.3, 70.4 + 5.1 * i, rnd(i, k + 7) < 0.3 ? 1.2 + 2 * rnd(i, k + 9) : 5]);
}
const GATE = { x: 7.05, z: 31.1, w: 1.8 };
const GIANTS = [-1, 1].map((k) => ({ x: k * 7.75, z: 65.75, w: 2.2, k }));
const FIRES = [[2.95, 68.6], [3.5, 66], [20.75, 82.5], [21.45, BAY(3)], [21.45, BAY(6)]].flatMap(([x, z]) => [-1, 1].map((k) => [k * x, z]));

// everything of it that stands on the ground, as turned blocks: what, where, how big
export const COURT = [
  { what: 'computer', x: TERMINAL.x, z: TERMINAL.z, w: 1, d: 0.72, yaw: TERMINAL.yaw },
  ...GIANTS.map(({ x, z, w }) => ({ what: 'plinth', x, z, w, d: w })),
  ...[-1, 1].map((k) => ({ what: 'gate', x: k * GATE.x, z: GATE.z, w: GATE.w, d: GATE.w })),
  ...PIERS.map(([x, z]) => ({ what: 'pier', x, z, w: 1.15, d: 1.15 })),
  ...FIRES.map(([x, z]) => ({ what: 'brazier', x, z, w: 0.8, d: 0.8 })),
  ...[-1, 1].map((k) => ({ what: 'cabinet', x: k * 10.1, z: 76.35, w: 1.7, d: 0.8 })),
  // each bay between the buttresses holds machines or two tombs
  ...[-1, 1].flatMap((k) => Array.from({ length: CHURCH.bays }, (_, i) => i).flatMap((i) => {
    const z = BAY(i) + 3;
    if ((i + (k > 0 ? 1 : 0)) % 2) return [{ what: 'racks', x: k * 16.72, z, w: 1.06, d: 2.9 }, { what: 'stacks', x: k * 19.45, z, w: 2, d: 2.3 }];
    return [17.35, 19.65].map((x, n) => ({ what: 'tomb', x: k * x, z: z + 0.5 * (rnd(i, n + k) - 0.5), w: 1.16, d: 2.36 }));
  })),
  ...[[23, 72.8, 0.05], [-22.6, 70.6, -0.3], [-15.8, 66.9, 1.3]].map(([x, z, yaw]) => ({ what: 'fallen', x, z, w: 1.05, d: 2.5, yaw })),
].map((q) => ({ yaw: 0, ...q }));
export const courtSolids = () => COURT;

// every stone figure: where its feet are, how high they stand over the paving, its own height, which way it looks and what it holds
export const STATUES = [
  ...GIANTS.map(({ x, z, k }) => ({ x, y: 1.65, z, h: 5.4, yaw: Math.PI + k * 0.2, holds: 'fire', wings: true })),
  // down both sides of the steps, on rocks of their own
  ...[-1, 1].flatMap((k) => [36.6, 43.6, 50.8, 57.8].map((z, i) => ({ x: k * 7.7, y: stairAt(z) + 1.2 - CHURCH.y, z, h: 3.5, yaw: k * -(Math.PI / 2 + 0.55), holds: ['sword', 'light', 'book', 'light'][(i + (k > 0 ? 2 : 0)) % 4], block: true }))),
  // the gallery over the portal, and both sides of it
  ...Array.from({ length: 9 }, (_, i) => ({ x: (i - 4) * 1.6, y: 27.3, z: Z - 0.5, h: 2.6, yaw: Math.PI, holds: ['book', 'sword', 'hands', 'light'][i % 4], ledge: 0.55 })),
  ...[-1, 1].flatMap((k) => [2, 5.9].map((y, i) => ({ x: k * 5.42, y, z: Z - 0.55, h: 2.4, yaw: Math.PI, holds: ['light', 'sword'][i], ledge: 0.6, hood: true }))),
  // on the towers
  ...[-1, 1].flatMap((k) => [-2.95, 2.95].flatMap((x) => [3.4, 8.6].map((y, i) => ({ x: k * 13 + x, y, z: Z - 1.55, h: 2.7, yaw: Math.PI, holds: ['book', 'hands', 'light'][(i + (x > 0 ? 1 : 0)) % 3], ledge: 0.6, hood: true })))),
  // on the buttresses, looking out
  ...[-1, 1].flatMap((k) => Array.from({ length: CHURCH.bays + 1 }, (_, i) => ({ x: k * 21.5, y: 4.3, z: BAY(i), h: 2.5, yaw: (k * Math.PI) / 2, holds: ['hands', 'light', 'book', 'sword'][(i * 3 + (k > 0 ? 1 : 0)) % 4], ledge: 0.6, hood: true }))),
];

// a robed and hooded figure, its feet at the origin and h high, looking to +z with its head bowed over what it holds
export function figure(f, h, { holds = 'hands', wings = false, tone = 1 } = {}) {
  const { jit, r } = f;
  const s = h / 2;
  const fine = h > 3 ? 1 : 0.62;
  const seed = 20 * r();
  const wide = [[0, 0.47], [0.05, 0.45], [0.3, 0.34], [0.58, 0.27], [0.74, 0.3], [0.84, 0.29], [0.93, 0.17], [1, 0.11]];
  const R = (t) => {
    let i = 1;
    while (i < wide.length - 1 && wide[i][0] < t) i++;
    const [[a, p], [b, q]] = [wide[i - 1], wide[i]];
    return mix(p, q, smooth(a, b, t));
  };
  // the robe in deep folds
  f.sheet('gothic', (u, v) => {
    const a = u * TAU;
    const fold = 1 + 0.16 * (1 - v) ** 0.7 * Math.cos(9 * a + seed + 1.6 * Math.sin(3 * v + seed)) + 0.05 * Math.cos(17 * a + 5 * v);
    const q = R(v) * (v > 0.8 ? 1 : fold);
    return [s * q * Math.cos(a), s * (1.66 * v - 0.02), s * (0.76 * q * Math.sin(a) + 0.09 * smooth(0.72, 1, v))];
  }, Math.round(38 * fine), Math.round(22 * fine), { w: 2.4 * s, d: 1.7 * s, loop: true, tone, shade: (u, v) => 0.78 + 0.34 * Math.cos(9 * u * TAU + seed + 1.6 * Math.sin(3 * v + seed)) * (1 - v) });
  // the hood, nothing but dark in it
  const face = (u, v) => smooth(0.72, 0.95, Math.sin(u * TAU)) * smooth(0.12, 0.3, v) * (1 - smooth(0.66, 0.84, v));
  f.sheet('gothic', (u, v) => {
    const [a, e] = [u * TAU, mix(-0.95, Math.PI / 2, v)];
    const k = 1 - 0.72 * face(u, v);
    const c = Math.cos(e);
    return [s * 0.2 * k * c * Math.cos(a), s * (1.7 + 0.27 * Math.sin(e)), s * (0.13 + 0.24 * k * c * Math.sin(a) - 0.1 * smooth(0.6, 1, v))];
  }, Math.round(30 * fine), Math.round(18 * fine), { w: 1.3 * s, d: 0.8 * s, loop: true, tone, shade: (u, v) => (face(u, v) > 0.35 ? 0.05 : 1.1) });
  // its sleeves, meeting before it
  for (const k of [-1, 1]) {
    f.tube('gothic', [[k * 0.24, 1.42, 0.05], [k * 0.36, 1.12, 0.14], [k * 0.3, 1.04, 0.28], [k * 0.13, 1.1, 0.4], [k * 0.08, 1.12, 0.43]].map((q) => q.map((v) => v * s)), [0.09, 0.13, 0.15, 0.17, 0.15].map((v) => v * s), Math.round(12 * fine) + 2, { tone, capTone: 0.1 });
    f.stone('gothic', [k * 0.05 * s, 1.13 * s, 0.47 * s], [0.1 * s, 0.13 * s, 0.13 * s], [0.4, 0, k * 0.4], { n: 2, round: 0.8, tone: 1.25 * tone });
  }
  if (holds === 'sword') {
    f.plank('gothic', [0, 0.04 * s, 0.53 * s], [0, 1.2 * s, 0.5 * s], 0.09 * s, 0.03 * s, { n: [0, 0, 1], tone: 1.3 });
    f.plank('gothic', [-0.2 * s, 1.06 * s, 0.505 * s], [0.2 * s, 1.06 * s, 0.505 * s], 0.06 * s, 0.05 * s, { n: [0, 0, 1], tone: 1.3 });
    f.tube('gothic', [[0, 1.05 * s, 0.505 * s], [0, 1.32 * s, 0.5 * s]], 0.028 * s, 6, { tone: 1.2 });
  } else if (holds === 'book') f.within([0, 1.16 * s, 0.5 * s], [-0.9, 0, 0], () => {
    for (const k of [-1, 1]) f.block('gothic', [k * 0.115 * s, 0, 0.02 * s], [0.22 * s, 0.3 * s, 0.05 * s], [0, k * -0.16, 0], { bevel: 0.01, tone: 1.35 });
  });
  else if (holds === 'light') candle(f, [0, 1.15 * s, 0.48 * s], 0.16 * s, 0.05 * s);
  else if (holds === 'fire') {
    f.tube('iron', [[0, 1.1, 0.5], [0, 1.16, 0.5], [0, 1.26, 0.5], [0, 1.31, 0.5]].map((q) => q.map((v) => v * s)), [0.06, 0.15, 0.24, 0.27].map((v) => v * s), 16, { tone: 1.6 });
    for (let i = 0; i < 8; i++) f.stone('glow:ember', [jit(0.13) * s, 1.29 * s, (0.5 + jit(0.13)) * s], [0.11 * s, 0.08 * s, 0.1 * s], [r(), r() * 3, 0], { n: 2, rough: 0.3 });
    f.mark('fire', [0, 1.31 * s, 0.5 * s], { size: 0.95 * s, wide: 0.24 * s, wild: true });
  }
  if (!wings) return;
  // wings half spread, some of their feathers broken off short and cables grown out of the stumps
  for (const k of [-1, 1]) {
    const arm = [[k * 0.12, 1.3, -0.14], [k * 0.42, 1.72, -0.32], [k * 0.7, 2.06, -0.36], [k * 0.98, 2.1, -0.3], [k * 1.16, 1.9, -0.24]].map((q) => q.map((v) => v * s));
    f.tube('gothic', arm, [0.1, 0.095, 0.08, 0.06, 0.03].map((v) => v * s), 9, { tone: 1.1 });
    for (let i = 0; i < 13; i++) {
      const t = 0.5 + (i / 12) * 3.4;
      const [n, q] = [Math.floor(t), t - Math.floor(t)];
      const from = arm[n].map((v, c) => mix(v, arm[Math.min(4, n + 1)][c], q));
      const l = s * mix(0.75, 1.5, Math.sin((i / 12) * Math.PI * 0.62)) * (rnd(i, k + 21) < 0.22 ? 0.4 : 1);
      const to = [from[0] + k * l * (0.02 + 0.2 * (i / 12)), from[1] - l, from[2] - 0.05 * s + jit(0.02)];
      f.plank('gothic', from, to, 0.15 * s, 0.035 * s, { n: [0, 0, 1], tone: 1 + 0.16 * (i % 2), snapB: l < 0.7 * s ? 0.3 : 0.08 });
    }
    // small ones over their roots
    for (let i = 0; i < 9; i++) {
      const t = 0.7 + (i / 8) * 3;
      const [n, q] = [Math.floor(t), t - Math.floor(t)];
      const from = arm[n].map((v, c) => mix(v, arm[Math.min(4, n + 1)][c], q));
      f.plank('gothic', [from[0], from[1] + 0.02 * s, from[2] + 0.07 * s], [from[0] + k * 0.03 * s, from[1] - 0.45 * s, from[2] + 0.04 * s], 0.17 * s, 0.03 * s, { n: [0, 0, 1], tone: 1.2 });
    }
    for (const [n, x] of [[2, 0.7], [3, 0.45]]) f.tube('rubber', [arm[n], [arm[n][0] + k * 0.1, arm[n][1] - 0.7 * s, arm[n][2] - 0.18 * s], [k * x * s * 0.8, 0.5 * s, -0.42 * s], [k * x * s * 0.62, -0.1, -0.36 * s]], 0.03 * s, 6, { cap: false });
  }
}

// a ledge on a wall for a figure to stand on, and a spired hood over its head h up; the wall is l behind
function ledge(f, h, l, hood) {
  f.tube('gothic', [[0, -0.95, -l], [0, -0.6, -0.6 * l], [0, -0.22, -0.1], [0, -0.2, 0], [0, 0.01, 0]], [0.12, 0.26, 0.5, 0.58, 0.58], 8, { tone: 1.15 });
  f.block('gothic', [0, -0.1, -0.6 * l], [0.9, 0.2, l], FLAT, { bevel: 0.03, tone: 1.1 });
  if (!hood) return;
  f.block('gothic', [0, h + 0.36, -0.5 * l], [1.05, 0.24, l + 0.5], FLAT, { bevel: 0.05, tone: 1.15 });
  for (const k of [-1, 0, 1]) f.within([0, 0, 0], [0, (k * Math.PI) / 2, 0], () => f.sweep('gothic', archPts(0.8, 0.74, 5).map(([x, y]) => [x, h - 0.42 + y, 0.42]), 0.09, 0.1, [0, 0, 1], { tone: 1.2 }));
  f.tube('gothic', [[0, h + 0.46, -0.1], [0, h + 0.62, -0.1], [0, h + 1.9, -0.1], [0, h + 1.98, -0.1]], [0.52, 0.42, 0.07, 0.02], 6, { tone: 1.1 });
  f.stone('gothic', [0, h + 1.92, -0.1], [0.2, 0.14, 0.2], FLAT, { n: 2, round: 0.7, tone: 1.2 });
}

// a horned beast leaning out over the drop to +z, its jaw open
function beast(f, s) {
  const { r } = f;
  const p = (list) => list.map((q) => q.map((v) => v * s));
  f.tube('gothic', p([[0, -0.05, -0.7], [0, 0, 0.1], [0, 0.12, 0.6], [0, 0.4, 1], [0, 0.55, 1.28], [0, 0.5, 1.55], [0, 0.4, 1.8]]), [0.42, 0.44, 0.33, 0.21, 0.25, 0.18, 0.09].map((v) => v * s), 9, { rough: 0.12, tone: 1.05 });
  f.tube('gothic', p([[0, 0.38, 1.25], [0, 0.22, 1.5], [0, 0.16, 1.7]]), [0.15, 0.1, 0.05].map((v) => v * s), 7, { tone: 0.9 });
  for (const k of [-1, 1]) {
    f.tube('gothic', p([[k * 0.12, 0.7, 1.2], [k * 0.22, 0.95, 1.02], [k * 0.34, 1.02, 0.78], [k * 0.3, 1.2, 0.62]]), [0.08, 0.06, 0.04, 0.012].map((v) => v * s), 6, { tone: 1.2 });
    f.stone('gothic', [k * 0.16 * s, 0.68 * s, 1.36 * s], [0.12 * s, 0.1 * s, 0.14 * s], FLAT, { n: 2, round: 0.8, tone: 1.3 });
    // its wings folded up behind it, and its claws on the ledge
    f.within([k * 0.3 * s, 0.1 * s, 0.1 * s], [0, k * (1.25 + 0.2 * r()), k * -0.25], () => f.slab('gothic', [[-0.5, 0], [0.32, 0], [0.5, 0.5], [0.24, 1.25], [-0.1, 0.92], [-0.32, 1.1], [-0.62, 0.55]].map((q) => q.map((v) => v * s)), 0.07 * s, { tone: 1.1 }));
    f.tube('gothic', p([[k * 0.26, 0.02, 0.4], [k * 0.4, -0.12, 0.62], [k * 0.38, -0.34, 0.56]]), [0.12, 0.1, 0.05].map((v) => v * s), 6, { tone: 1.05 });
  }
}

// a pier of the colonnade up to y, whole with its pinnacle or broken off
function pier(f, y) {
  const { jit, r } = f;
  f.block('gothic', [0, 0.1, 0], [1.15, 0.9, 1.15], FLAT, { bevel: 0.08, wear: 0.02, tone: 1.1 });
  f.tube('gothic', [[0, 0.5, 0], [0, 0.62, 0], [0, y * 0.5, 0], [0, y, 0]], [0.5, 0.36, 0.34, 0.34], 10, { tone: 1, rough: 0.02 });
  for (let i = 0; i < 4; i++) f.tube('gothic', [[0.36 * Math.cos(i * 1.571 + 0.785), 0.5, 0.36 * Math.sin(i * 1.571 + 0.785)], [0.36 * Math.cos(i * 1.571 + 0.785), y - 0.1 * r(), 0.36 * Math.sin(i * 1.571 + 0.785)]], 0.1, 6, { tone: 1.15 });
  if (y < 4.9) {
    // a stump, its broken head and what fell from it
    f.crag('gothic', [0, y, 0], [0.74, 0.5, 0.72], [jit(0.3), r() * 6, jit(0.3)], { n: 5, tone: 0.9 });
    return;
  }
  f.tube('gothic', [[0, y - 0.35, 0], [0, y - 0.2, 0], [0, y, 0], [0, y + 0.16, 0]], [0.4, 0.44, 0.62, 0.62], 8, { tone: 1.2 });
  f.block('gothic', [0, y + 0.5, 0], [0.8, 0.8, 0.8], FLAT, { bevel: 0.05 });
  f.tube('gothic', [[0, y + 0.88, 0], [0, y + 2.5, 0], [0, y + 2.6, 0]], [0.5, 0.07, 0.02], 4, { tone: 1.05 });
}
// what runs from one pier to the next, w apart along +x: a rail on balusters, and an arch where both stand
function span(f, w, whole) {
  const { r, jit } = f;
  const gone = r() < 0.2;
  if (!gone) {
    f.block('gothic', [w / 2, 0.92, 0], [w - 0.5, 0.2, 0.42], [0, 0, jit(0.012)], { bevel: 0.05, tone: 1.15 });
    f.block('gothic', [w / 2, 0.06, 0], [w - 0.5, 0.3, 0.5], FLAT, { bevel: 0.05 });
    const n = Math.round((w - 1.2) / 0.62);
    for (let i = 0; i < n; i++) f.tube('gothic', [0.16, 0.3, 0.5, 0.72, 0.86].map((y) => [0.85 + ((w - 1.7) * i) / (n - 1), y, 0]), [0.1, 0.07, 0.13, 0.07, 0.1], 7, { tone: 1 });
  }
  if (!whole) return;
  const o = { tone: 1.1 };
  const arch = archPts(w - 0.7, 0.9 * (w - 0.7), 8).map(([x, y]) => [x + w / 2, y + 5, -0.22]);
  f.sweep('gothic', arch, 0.42, 0.44, [0, 0, 1], o);
  f.sweep('gothic', archPts(w - 1.3, 0.9 * (w - 1.3), 7).map(([x, y]) => [x + w / 2, y + 5.02, -0.14]), 0.22, 0.28, [0, 0, 1], { tone: 1.25 });
  f.tube('gothic', [[w / 2, 5 + 0.9 * (w - 0.7), 0], [w / 2, 5 + 0.9 * (w - 0.7) + 1.1, 0]], [0.3, 0.03], 4, o);
  // where the inner arches meet the piers
  for (const x of [0.45, w - 0.45]) f.block('gothic', [x, 5.02, 0], [0.62, 0.3, 0.6], FLAT, { bevel: 0.05, tone: 1.15 });
}

// a chest tomb lying along z, someone in stone asleep on it
function tomb(f) {
  const { r, jit } = f;
  f.block('gothic', [0, 0.06, 0], [1.16, 0.24, 2.36], FLAT, { bevel: 0.05, wear: 0.02 });
  f.block('gothic', [0, 0.46, 0], [0.86, 0.66, 2.06], FLAT, { bevel: 0.03, tone: 0.9 });
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) f.within([k * 0.44, 0.2, -0.75 + 0.5 * i], [0, (k * Math.PI) / 2, 0], () => f.sweep('gothic', archPts(0.36, 0.5, 4).map(at0(-0.01)), 0.06, 0.05, [0, 0, 1], { tone: 1.2 }));
  if (r() < 0.24) {
    // broken open, its lid slid off
    f.block('void', [0, 0.785, 0], [0.62, 0.02, 1.8], FLAT, { bevel: 0.004 });
    return f.block('gothic', [0.5, 0.52, 0.12], [1.06, 0.15, 2.2], [0, 0.1, -0.78], { bevel: 0.04, wear: 0.02, tone: 1.1 });
  }
  f.block('gothic', [0, 0.86, 0], [1.08, 0.16, 2.28], [0, jit(0.03), 0], { bevel: 0.05, wear: 0.02, tone: 1.12 });
  f.within([0, 0.98, 0.98], [-Math.PI / 2, 0, 0], () => f.within(FLAT, [0, 0, 0], () => figure(f, 1.9, { holds: r() < 0.5 ? 'sword' : 'hands', tone: 1.1 })));
  for (let i = 0; i < 4; i++) candle(f, [(i % 2 ? 1 : -1) * (0.46 + jit(0.03)), 0.93, jit(0.95)], 0.06 + 0.16 * r());
}

// a basket of fire on a tall iron stand
function brazier(f) {
  const { r, jit } = f;
  for (let i = 0; i < 3; i++) f.tube('iron', [[0.36 * Math.cos(i * 2.094), -0.04, 0.36 * Math.sin(i * 2.094)], [0.12 * Math.cos(i * 2.094), 0.3, 0.12 * Math.sin(i * 2.094)], [0, 0.5, 0]], 0.03, 6, { tone: 1.6 });
  f.tube('iron', [[0, 0.4, 0], [0, 1, 0], [0, 1.04, 0], [0, 1.12, 0], [0, 1.85, 0]], [0.04, 0.035, 0.07, 0.035, 0.04], 8, { tone: 1.6 });
  f.tube('iron', [[0, 1.8, 0], [0, 1.86, 0], [0, 2.02, 0], [0, 2.2, 0]], [0.12, 0.24, 0.34, 0.38], 14, { tone: 1.5 });
  for (let i = 0; i < 9; i++) f.stone('glow:ember', [jit(0.2), 2.18 + 0.06 * r(), jit(0.2)], [0.18, 0.13, 0.17], [r(), r() * 3, 0], { n: 2, rough: 0.3 });
  f.mark('fire', [0, 2.2, 0], { size: 0.7, wide: 0.32, wild: true });
}

// the broken gate over the foot of the steps
function gate(f, low) {
  const { r, jit } = f;
  const [w, z] = [2 * GATE.x - GATE.w, GATE.z];
  for (const k of [-1, 1]) f.within([k * GATE.x, 0, z], FLAT, () => {
    const g = low(k * GATE.x, z) - 1;
    f.block('gothic', [0, (g + 5) / 2, 0], [GATE.w, 5 - g, GATE.w], FLAT, { bevel: 0.1, wear: 0.02 });
    f.block('gothic', [0, 5.02, 0], [GATE.w + 0.4, 0.36, GATE.w + 0.4], FLAT, { bevel: 0.12, tone: 1.2 });
    f.block('gothic', [0, 7.4, 0], [GATE.w - 0.3, 4.6, GATE.w - 0.3], FLAT, { bevel: 0.08 });
    for (let s = 0; s < 4; s++) f.within(FLAT, [0, (s * Math.PI) / 2, 0], () => {
      f.sweep('gothic', archPts(1, 2.6, 6).map(([x, y]) => [x, y + 1.7, GATE.w / 2 - 0.02]), 0.14, 0.14, [0, 0, 1], { tone: 1.2 });
      f.sweep('gothic', archPts(0.8, 3, 6).map(([x, y]) => [x, y + 5.9, GATE.w / 2 - 0.17]), 0.13, 0.13, [0, 0, 1], { tone: 1.2 });
    });
    f.block('gothic', [0, 9.8, 0], [GATE.w, 0.34, GATE.w], FLAT, { bevel: 0.1, tone: 1.2 });
    if (k > 0) f.crag('gothic', [0, 10.1, 0], [1.3, 1, 1.2], [0.2, 1, 0.1], { n: 6 });
    else (f.tube('gothic', [[0, 9.9, 0], [0, 13.6, 0], [0, 13.8, 0]], [0.95, 0.1, 0.02], 4, { tone: 1.05 }), f.stone('gothic', [0, 13.5, 0], [0.5, 0.34, 0.5], FLAT, { n: 2, round: 0.7, tone: 1.2 }));
    f.within([0, 9.6, 0], [0, k > 0 ? 2.5 : -2.5, 0], () => f.within([0, 0, 0.8], FLAT, () => beast(f, 0.95)));
    for (let i = 0; i < 9; i++) candle(f, [jit(0.8), 5.19, (i % 2 ? 1 : -1) * (0.98 + jit(0.06))], 0.1 + 0.25 * r());
  });
  // its arch: the outer ring whole, the inner one fallen in on one side
  const ringOf = (e, y) => archPts(w - e, 0.88 * (w - e), 14).map(([x, v]) => [x, v + y, 0]);
  f.sweep('gothic', ringOf(-0.5, 5.2).map(([x, y]) => [x, y, z - 0.62]), 0.9, 1.24, [0, 0, 1], { tone: 1.05 });
  f.sweep('gothic', ringOf(0.6, 5.2).slice(0, 19).map(([x, y]) => [x, y, z - 0.4]), 0.42, 0.8, [0, 0, 1], { tone: 1.2 });
  f.sweep('gothic', ringOf(0.6, 5.2).slice(-5).map(([x, y]) => [x, y, z - 0.4]), 0.42, 0.8, [0, 0, 1], { tone: 1.2 });
  const top = 5.2 + 0.88 * (w + 0.5);
  for (let i = 3; i < 26; i++) {
    const [x, y] = ringOf(-0.5, 5.2)[i];
    if (i % 2) f.stone('gothic', [x * 1.05, y + 0.42, z], [0.5, 0.42, 0.5], [0.3, i, 0], { n: 2, round: 0.7, tone: 1.2 });
  }
  f.tube('gothic', [[0, top, z], [0, top + 2.4, z], [0, top + 2.5, z]], [0.5, 0.08, 0.02], 4, { tone: 1.1 });
  // chains and cables left hanging across it
  for (const [y, sag, dz] of [[8.4, 1.6, 0.3], [9.2, 2.3, -0.3], [7.3, 0.8, 0]]) wire(f, [-GATE.x + 0.74, y, z + dz], [GATE.x - 0.74, y - 0.7, z + dz], sag, 0.05, 'rubber');
}

// a length of ruined wall w wide with an empty window in it, its foot down in the rock
function ruin(f, w, h, seed) {
  const { r, jit } = f;
  const top = (x) => h * (0.52 + 0.48 * smooth(0.5 * w, -0.3 * w, x)) * (0.86 + 0.14 * Math.sin(x * 2.3 + seed));
  const cut = (y) => {
    // how far from its broken end the wall has gone at height y
    for (let x = w / 2; x > -w / 2; x -= 0.1) if (top(x) > y) return x;
    return -w / 2;
  };
  const [wx, wy, ww, wh] = [-0.12 * w, 2.4, 2, 5];
  for (const k of [1, -1]) f.within([0, 0, k * 0.3], [0, k > 0 ? 0 : Math.PI, 0], () => {
    const ends = k > 0 ? [() => -w / 2, (y) => cut(y)] : [(y) => -cut(y), () => w / 2];
    courses(f, 'gothic', h, ends, [[k * wx, (y) => archHalf(ww, wh, y - wy)]], { step: 0.62, len: 1.2, stones: true, y0: -4 });
  });
  for (let x = -w / 2 + 0.3; x < w / 2; x += 0.6) {
    const y = top(x) - 0.5;
    const half = Math.abs(x - wx) < ww / 2 + 0.3;
    if (!half) f.block('gothic', [x, (y - 4) / 2, 0], [0.62, y + 4, 0.5], FLAT, { bevel: 0.01, tone: 0.8 });
    else (f.block('gothic', [x, (wy - 4) / 2, 0], [0.62, wy + 4, 0.5], FLAT, { bevel: 0.01, tone: 0.8 }), y > wy + wh + 0.2 && f.block('gothic', [x, (y + wy + wh) / 2, 0], [0.62, y - wy - wh, 0.5], FLAT, { bevel: 0.01, tone: 0.8 }));
    if (r() < 0.9) f.crag('gothic', [x + jit(0.15), y + 0.3, 0], [0.75 + 0.4 * r(), 0.6 + 0.5 * r(), 0.72], [r(), r() * 6, r()], { n: 4 });
  }
  for (const z of [-0.36, 0.36]) f.sweep('gothic', archPts(ww + 0.1, wh + 0.1, 8).map(([x, y]) => [x + wx, y + wy, z - 0.15]), 0.34, 0.3, [0, 0, 1], { tone: 1.2 });
  f.plank('gothic', [wx, wy - 0.1, 0], [wx, wy + 3.4, 0], 0.16, 0.22, { n: [0, 0, 1], tone: 1.15 });
  for (const k of [-1, 1]) f.sweep('gothic', archPts(ww / 2, 3.2, 5).map(([x, y]) => [x + wx + (k * ww) / 4, y + wy, -0.08]), 0.1, 0.16, [0, 0, 1], { tone: 1.15 });
}

// the computer by the door, typing out the plan of the caves on its great screen
function computer(f) {
  const { r, jit } = f;
  f.within([TERMINAL.x, 0, TERMINAL.z], [0, TERMINAL.yaw, 0], () => {
    f.block('gothic', [0, 0.05, 0], [1.1, 0.26, 0.86], FLAT, { bevel: 0.05, tone: 1.1 });
    f.block('obsidian', [0, 0.55, -0.02], [0.82, 0.86, 0.5], FLAT, { bevel: 0.04, taper: 0.1, tone: 1.7 });
    for (const k of [-1, 1]) f.plank('copper', [k * 0.36, 0.2, 0.25], [k * 0.33, 0.94, 0.22], 0.035, 0.03, { n: [0, 0, 1], tone: 1.3 });
    f.within([0, 1.04, 0.16], [-1.05, 0, 0], () => {
      f.block('obsidian', FLAT, [0.92, 0.5, 0.09], FLAT, { bevel: 0.02, tone: 1.6 });
      for (let i = 0; i < 40; i++) f.block(i % 9 ? 'steel' : 'copper', [((i % 10) - 4.5) * 0.08, (Math.floor(i / 10) - 1.5) * 0.095, 0.055], [0.058, 0.055, 0.03], FLAT, { bevel: 0.006, tone: 1.2 });
    });
    f.within([0, 1.56, -0.1], [-0.12, 0, 0], () => {
      f.block('obsidian', [0, 0, -0.14], [1.12, 0.86, 0.34], FLAT, { bevel: 0.06, tone: 1.6 });
      f.block('obsidian', [0, 0, -0.4], [0.7, 0.56, 0.3], FLAT, { bevel: 0.05, taper: 0.2, tone: 1.4 });
      f.flat('void', [[-0.51, -0.38], [0.51, -0.38], [0.51, 0.38], [-0.51, 0.38]], { z: 0.034 });
      f.pane('console', [[-0.49, -0.36], [0.49, -0.36], [0.49, 0.36], [-0.49, 0.36]], 0.04);
    });
    // its cables down behind it, and candles somebody keeps lit on its foot
    for (const x of [-0.3, -0.1, 0.18, 0.32]) f.tube('rubber', [[x, 1.4, -0.62], [x * 1.2, 0.7, -0.6], [x * 1.4, 0.05, -0.7 + jit(0.08)], [x * 2.4, -0.1, -0.95]], 0.028, 6, { cap: false });
    for (let i = 0; i < 9; i++) candle(f, [(i % 2 ? 1 : -1) * (0.48 + jit(0.05)), 0.17, 0.3 - 0.07 * i], 0.06 + 0.2 * r());
  });
}

// all of it
export function forecourt(f) {
  const { r, jit } = f;
  const H = CHURCH.y;
  gate(f, caveLand().height);
  for (const k of [-1, 1]) {
    f.within([k * 16.4, 0, 34], [0, k * 0.16, 0], () => f.within([0, 0, 0], [0, k > 0 ? 0 : Math.PI, 0], () => ruin(f, 10, 9.5, 2 * k)));
    f.within([k * 13.4, 5.2, 46], [0, k * -0.24, 0], () => f.within([0, 0, 0], [0, k > 0 ? 0 : Math.PI, 0], () => ruin(f, 7, 8, 5 + k)));
  }
  f.within([0, H, 0], FLAT, () => {
    for (const q of STATUES) f.within([q.x, q.y, q.z], [0, q.yaw, 0], () => {
      if (q.ledge) ledge(f, q.h, q.ledge, q.hood);
      if (q.wings) {
        // the great ones' plinths, candles all over them
        f.block('gothic', [0, -1.65, 0], [2.2, 0.7, 2.2], FLAT, { bevel: 0.1, wear: 0.02 });
        f.block('gothic', [0, -0.75, 0], [1.8, 1.3, 1.8], FLAT, { bevel: 0.06 });
        f.block('gothic', [0, -0.12, 0], [2.1, 0.26, 2.1], FLAT, { bevel: 0.09, tone: 1.2 });
        for (let s = 0; s < 4; s++) f.within(FLAT, [0, (s * Math.PI) / 2, 0], () => [-0.45, 0.45].forEach((x) => f.sweep('gothic', archPts(0.7, 1, 5).map(([a, y]) => [a + x, y - 1.35, 0.88]), 0.08, 0.09, [0, 0, 1], { tone: 1.2 })));
        for (let i = 0; i < 16; i++) candle(f, [(i % 2 ? 1 : -1) * (0.86 + jit(0.08)), 0, jit(0.9)], 0.1 + 0.3 * r());
      }
      if (q.block) (f.block('gothic', [0, -2.5, 0], [1.6, 4.8, 1.6], FLAT, { bevel: 0.08, wear: 0.03 }), f.block('gothic', [0, -0.12, 0], [1.9, 0.26, 1.9], FLAT, { bevel: 0.08, tone: 1.2 }), [0, 1, 2, 3, 4].forEach((i) => candle(f, [-0.7 + 0.35 * i, 0, 0.74 + jit(0.06)], 0.08 + 0.2 * r())));
      f.within([0, 0, 0], FLAT, () => figure(f, q.h, q));
    });
    // beasts at the corners of the towers and out from the buttresses
    for (const k of [-1, 1]) {
      for (const y of [16.7, 33.7, 51.4]) for (const [a, b] of [[-1, -1], [1, -1], [k, 1]]) f.within([k * 13 + a * 6.3, y, Z + 4.5 + b * 6.3], [0, Math.atan2(a, b), 0], () => beast(f, 1.15));
      for (let i = 0; i <= CHURCH.bays; i++) f.within([k * 20.6, 21.9, BAY(i)], [0, (k * Math.PI) / 2, 0], () => beast(f, 0.95));
    }
    // the colonnade
    for (const [x, z, y] of PIERS) f.within([x, 0, z], FLAT, () => pier(f, y));
    for (const k of [-1, 1]) {
      const list = PIERS.filter(([x]) => x * k > 0);
      const front = list.filter(([, z]) => z < 66);
      const run = [front.at(-1), ...list.filter(([, z]) => z > 66)];
      for (const line of [front, run]) line.slice(1).forEach((b, i) => {
        const a = line[i];
        const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
        f.within([a[0], 0, a[1]], [0, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0], () => span(f, w, a[2] > 4.9 && b[2] > 4.9 && rnd(i, k + 31) < 0.8));
      });
      for (const [x, z] of list) for (let i = 0; i < 3; i++) if (r() < 0.7) candle(f, [x - k * (0.75 + 0.2 * r()), -0.02, z + jit(0.5)], 0.06 + 0.24 * r());
    }
    for (const [x, z] of FIRES) f.within([x, 0, z], [0, r() * 3, 0], () => brazier(f));
    for (const q of COURT) f.within([q.x, 0, q.z], [0, q.yaw, 0], () => {
      if (q.what === 'tomb') return f.within(FLAT, [0, q.x > 0 ? 0 : Math.PI, 0], () => tomb(f));
      if (q.what === 'stacks') return f.within(FLAT, [0, (Math.sign(q.x) * Math.PI) / 2, 0], () => DUMP.stacks(f));
      if (q.what === 'fallen') return [-0.8, 0.02, 0.86].forEach((z, i) => f.tube('gothic', [[jit(0.08), 0.4, z - 0.39], [jit(0.08), 0.4, z + 0.39]], 0.42 - 0.02 * i, 12, { rough: 0.05, tone: 1.05 }));
      if (q.what !== 'racks') return;
      f.within(FLAT, [0, (Math.sign(q.x) * Math.PI) / 2, 0], () => {
        for (let i = 0; i < 3; i++) {
          const h = 2.05 + 0.25 * r();
          rack(f, [-0.94 + 0.94 * i, -0.02, 0], [0, 0, 0], h, { door: false, dead: r() < 0.12 });
          // down to it from the buttress beside it, and from the one beyond
          if (i !== 1) wire(f, [(i - 1) * 2.06, 7.6 + r(), 2.3], [(i - 1) * 0.94, h - 0.03, 0.1], 0.9, 0.045, 'rubber');
        }
      });
    });
    // cables slung from buttress to buttress
    for (const k of [-1, 1]) for (let i = 0; i < CHURCH.bays; i++) for (let c = 0; c < 4; c++) {
      const y = 9.8 + 1.7 * c + r();
      const to = y + jit(1);
      wire(f, [k * (19.2 + 0.2 * c), y, BAY(i) + (y < 17 ? 0.79 : 0.64)], [k * (19.2 + 0.2 * c), to, BAY(i + 1) - (to < 17 ? 0.79 : 0.64)], 0.7 + 1.5 * r(), 0.03 + 0.03 * r(), 'rubber');
    }
    // long torn banners down the towers
    for (const k of [-1, 1]) f.within([k * 13, 0, Z - 1], [0, Math.PI, 0], () => {
      const [l, w, y, seed] = [14, 0.66, 32.4, 7 * k];
      f.tube('iron', [[-w - 0.2, y, 0.5], [w + 0.2, y, 0.5]], 0.045, 7, { tone: 1.6 });
      for (const e of [-1, 1]) f.tube('iron', [[e * (w + 0.1), y, 0.5], [e * (w + 0.1), y + 0.4, -0.1]], 0.035, 6, { tone: 1.6 });
      const torn = (u, v) => v > 0.86 + 0.14 * f.lump(u * 5 + seed + 9, 3) - 0.2 * Math.max(0, f.lump(u * 2 + seed + 9, 8) - 0.55) || f.lump(u * 3 + seed + 9, v * 22 + 9) > 0.84;
      const trim = (u, v) => (Math.min(u, 1 - u) < 0.09 ? 2.4 : Math.abs(Math.hypot((u - 0.5) * 2 * w, ((v * 5) % 1 - 0.5) * 2.8) - 0.36) < 0.05 || Math.abs(u - 0.5) < 0.025 ? 2.4 : 1);
      for (const flip of [false, true]) f.sheet('cloth', (u, v) => [(u - 0.5) * 2 * w * (1 - 0.05 * v), y + 0.01 - l * v, 0.5 + (flip ? -0.012 : 0) + (0.05 * Math.sin(u * 9 + seed) + 0.16 * Math.sin(v * 7 + seed)) * v], 20, 90, { w: 2 * w, d: l, flip: !flip, skip: torn, whole: true, tone: [0.4, 0.05, 0.045], shade: trim });
    });
    // cabinets at the towers' feet, and thick cables up from them to the first ledge
    for (const k of [-1, 1]) f.within([k * 10.1, 0, 76.35], [0, Math.PI, 0], () => {
      f.block('steel', [0, 0.72, 0], [1.6, 1.5, 0.7], FLAT, { bevel: 0.03, tone: 0.6 });
      for (const x of [-0.4, 0.4]) (f.block('steel', [x, 0.74, 0.36], [0.72, 1.3, 0.04], FLAT, { bevel: 0.01, tone: 0.7 }), f.block('glow:red', [x + 0.24, 1.24, 0.385], [0.05, 0.05, 0.02], FLAT, { bevel: 0.006 }));
      for (let i = 0; i < 6; i++) {
        const x = k * (0.62 + 0.11 * i);
        f.tube(i % 3 ? 'rubber' : 'copper', [[k * (0.1 + 0.12 * i), 1.42, -0.1], [k * (0.2 + 0.12 * i), 2.1, -0.15], [x, 3, -0.32], [x, 9, -0.32], [x + jit(0.05), 16.7, -0.35]], 0.05, 7, { cap: false, tone: 1.2 });
      }
    });
    // candles along the foot of the front
    for (let i = 0; i < 90; i++) {
      const x = (i % 2 ? 1 : -1) * (4.9 + 14 * r());
      const z = Math.abs(x) < 6.1 ? Z - 0.5 - 0.6 * r() : Math.abs(x) > 8.9 && Math.abs(x) < 17 ? Z - 1.25 - 0.4 * r() : Z - 2.45 - 0.3 * r();
      if (COURT.some((q) => Math.abs(q.x - x) < 0.7 * q.w && Math.abs(q.z - z) < 0.7 * q.d)) continue;
      candle(f, [x, -0.02, z], 0.07 + 0.3 * r() ** 2);
    }
    computer(f);
  });
}
