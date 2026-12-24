// The house over the lake: its front corner torn out, everything in it thrown about, and a trapdoor in its floor over the cellar where the old mine's lift is

import { SHAFT as PIT, CELLAR } from './sites.js';
import { cellar } from './cellarwork.js';
import { hoard } from './hoard.js';
import { dab, windowed, roofDeck, roofSnow, chimney, chain, firewood, mast, tubes, fence, drift } from './works.js';
import { FENCES } from './fences.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const ring = (rad, n = 24, from = 0, to = TAU) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos(from + (i / n) * (to - from)), rad * Math.sin(from + (i / n) * (to - from))]);

// the house in its site's metres
export const HOUSE = { X: 5.2, Z0: -4.6, Z1: 4.4, eave: 3.3, ridge: 7.2, floor: 0.1, loft: 2.85 };
const { X, Z0, Z1, eave: EAVE, ridge: RIDGE, floor: FLOOR, loft: LOFT } = HOUSE;
const ROOM = { wood: [0.56, 0.68, 0.64] };

// whether the wall t metres round from the torn corner is gone at height y
const torn = (t, y, wide = 3.1) => y > 0.16 + 0.3 * Math.abs(Math.sin(t * 2.7 + 0.4)) && t < wide + 0.2 * y + 0.6 * Math.sin(y * 1.9 + 0.7) + 0.35 * Math.sin(y * 5.3);

// a boarded wall in the frame's x, y: weatherboards out, studs, and painted boards in; top(x) is how high it goes, holes [x, w, y0, y1], gone(x, y) where it is torn away
function wall(f, W, top, holes, gone = () => false) {
  const { jit } = f;
  const on = (x, y) => y < top(x) && !gone(x, y) && !holes.some(([hx, w, a, b]) => Math.abs(x - hx) < w / 2 && y > a && y < b);
  // the runs of v in 0..len where ok(v) holds, and whether each end is a torn one
  const runs = (len, ok, whole) => {
    const out = [];
    const n = Math.ceil(len / 0.09);
    let from = null;
    for (let i = 0; i <= n + 1; i++) {
      const v = (i / n) * len;
      const k = i <= n && ok(v);
      if (k && from === null) from = v;
      if (!k && from !== null) {
        const to = Math.min(len, ((i - 1) / n) * len);
        if (to - from > 0.12) out.push([from, to, from > 0.05 && whole(from), to < len - 0.05 && whole(to)]);
        from = null;
      }
    }
    return out;
  };
  const n = Math.round(W / 0.3);
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * (W / n);
    for (const [a, b, ta, tb] of runs(top(x), (y) => on(x, y), (y) => gone(x, y - 0.1) || gone(x, y + 0.1))) {
      f.plank('wood', [x, a, 0.05], [x + jit(0.004), b, 0.05], W / n - 0.008, 0.035, { n: [0, 0, 1], bevel: 0.006, tone: 0.72 * (1 + jit(0.14)), snapA: ta ? 0.4 : 0, snapB: tb ? 0.45 : 0 });
      if (b - a > 1) f.plank('wood', [x + W / n / 2, a, 0.08], [x + W / n / 2, b, 0.08], 0.05, 0.022, { n: [0, 0, 1], face: true, bevel: 0.005, tone: 0.6 });
    }
  }
  const high = Math.max(top(0), top(W / 2 - 0.1), top(0.1 - W / 2));
  for (let y = 0.12; y < high; y += 0.21)
    for (const [a, b, ta, tb] of runs(W, (v) => on(v - W / 2, y), (v) => gone(v - W / 2 - 0.1, y) || gone(v - W / 2 + 0.1, y)))
      f.plank('paint', [a - W / 2, y, -0.1], [b - W / 2, y + jit(0.004), -0.1], 0.203, 0.024, { n: [0, 0, -1], bevel: 0.005, tone: ROOM.wood.map((c) => c * (0.5 + jit(0.05))), snapA: ta ? 0.35 : 0, snapB: tb ? 0.35 : 0 });
  for (let x = -W / 2 + 0.07; x < W / 2; x += 0.62)
    for (const [a, b, ta, tb] of runs(top(x), (y) => on(x, y) || (gone(x, y) && !gone(x, y - 0.5) && y < top(x)), () => true)) if (!ta || !tb) f.plank('dark', [x, a, -0.03], [x, b, -0.03], 0.05, 0.09, { n: [1, 0, 0], snapA: ta && gone(x, a) ? 0.3 : 0, snapB: tb ? 0.4 : 0, tone: 1.2 });
}

// ---- what was in the house ----

// a round-legged table, its top at y 0.76
function table(f, p, rot, w = 1.7, d = 0.95) {
  f.within(p, rot, () => {
    for (let i = 0; i < 5; i++) f.plank('dark', [-w / 2, 0.76, -d / 2 + (i + 0.5) * (d / 5)], [w / 2, 0.76, -d / 2 + (i + 0.5) * (d / 5)], d / 5 - 0.006, 0.035, { tone: 1.35 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.tube('dark', [[a * (w / 2 - 0.1), 0.74, b * (d / 2 - 0.09)], [a * (w / 2 - 0.1), 0.4, b * (d / 2 - 0.09)], [a * (w / 2 - 0.08), 0, b * (d / 2 - 0.08)]], [0.035, 0.045, 0.022], 7, { tone: 1.2 });
    for (const b of [-1, 1]) f.plank('dark', [-w / 2 + 0.1, 0.69, b * (d / 2 - 0.09)], [w / 2 - 0.1, 0.69, b * (d / 2 - 0.09)], 0.09, 0.022, { n: [0, 0, 1], tone: 1.1 });
  });
}
// a slatted chair; short of a leg when broken
function chair(f, p, rot, broken = false) {
  f.within(p, rot, () => {
    f.block('dark', [0, 0.45, 0], [0.42, 0.035, 0.42], [0, 0, 0], { bevel: 0.012, tone: 1.5 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      if (broken && a > 0 && b > 0) continue;
      f.tube('dark', [[a * 0.17, 0.44, b * 0.17], [a * 0.19, 0, b * 0.2]], [0.02, 0.014], 6, { tone: 1.3 });
    }
    for (const a of [-1, 1]) f.tube('dark', [[a * 0.18, 0.44, -0.18], [a * 0.185, 0.96, -0.25]], [0.02, 0.015], 6, { tone: 1.3 });
    for (let i = 0; i < 3; i++) f.plank('dark', [-0.18, 0.62 + i * 0.14, -0.21 - i * 0.02], [0.18, 0.62 + i * 0.14, -0.21 - i * 0.02], 0.07, 0.015, { n: [0, 0, 1], tone: 1.4 });
  });
}
// a sagging sofa with its cushions pulled off
function sofa(f, p, rot) {
  const cloth = { tone: [0.5, 0.2, 0.17], bevel: 0.07, wear: 0.02 };
  f.within(p, rot, () => {
    f.block('cloth', [0, 0.24, 0], [2.1, 0.3, 0.85], [0, 0, 0], cloth);
    f.block('cloth', [0, 0.62, -0.36], [2.1, 0.62, 0.24], [-0.16, 0, 0], cloth);
    for (const k of [-1, 1]) f.block('cloth', [k * 0.98, 0.45, 0.02], [0.22, 0.46, 0.86], [0, 0, 0], cloth);
    f.block('cloth', [-0.45, 0.46, 0.06], [0.84, 0.16, 0.68], [0.03, 0.05, 0.02], { ...cloth, tone: [0.6, 0.27, 0.22] });
    for (const a of [-0.95, 0.95]) for (const b of [-0.34, 0.34]) f.tube('dark', [[a, 0, b], [a, 0.1, b]], 0.03, 6);
  });
}
// books: loose ones thrown over a floor, r metres round p
function books(f, p, rad, n) {
  const { r, jit } = f;
  for (let i = 0; i < n; i++) {
    const [a, d] = [r() * TAU, rad * Math.sqrt(r())];
    const open = r() < 0.25;
    const tone = [[1.1, 0.4, 0.35], [0.5, 0.7, 0.85], [0.5, 0.62, 0.42], [0.95, 0.75, 0.42], [0.45, 0.4, 0.45]][Math.floor(r() * 5)];
    f.within([p[0] + d * Math.cos(a), p[1] + 0.02, p[2] + d * Math.sin(a)], [jit(0.08), r() * TAU, jit(0.08)], () => {
      if (open) for (const k of [-1, 1]) f.block('paint', [k * 0.075, 0.012, 0], [0.15, 0.022, 0.21], [0, 0, k * 0.1], { tone: 0.95, bevel: 0.004 });
      else (f.block('ochre', [0, 0, 0], [0.16, 0.04, 0.23], [0, 0, 0], { tone, bevel: 0.004 }), f.block('paint', [0.006, 0, 0], [0.154, 0.03, 0.222], [0, 0, 0], { tone: 0.8, bevel: 0.002 }));
    });
  }
}
// a tall bookcase, a few books still on its shelves
function bookcase(f, p, rot) {
  const { r } = f;
  f.within(p, rot, () => {
    for (const k of [-1, 1]) f.plank('dark', [k * 0.6, 0, 0], [k * 0.6, 2.05, 0], 0.32, 0.03, { n: [1, 0, 0], tone: 1.2 });
    f.plank('dark', [0, 0, -0.15], [0, 2.05, -0.15], 1.2, 0.015, { n: [0, 0, 1], tone: 0.8 });
    for (let i = 0; i < 6; i++) {
      f.plank('dark', [-0.6, 0.06 + i * 0.39, 0], [0.6, 0.06 + i * 0.39, 0], 0.3, 0.025, { tone: 1.25 });
      if (i === 5) continue;
      for (let x = -0.52; x < 0.5; x += 0.05) if (r() < 0.24) f.block('ochre', [x, 0.2 + i * 0.39, 0.01], [0.04, 0.24, 0.17], [0, 0, f.jit(0.12)], { tone: [[1.1, 0.4, 0.35], [0.5, 0.7, 0.85], [0.5, 0.62, 0.42]][Math.floor(r() * 3)], bevel: 0.004 });
    }
  });
}
// an iron stove on its feet, its pipe up to y and broken off there
function stove(f, p, turn, up) {
  f.within(p, [0, turn, 0], () => {
    f.block('iron', [0, 0.52, 0], [0.72, 0.62, 0.6], [0, 0, 0], { bevel: 0.05, tone: 1.4 });
    f.block('iron', [0, 0.86, 0], [0.82, 0.06, 0.7], [0, 0, 0], { bevel: 0.02, tone: 1.5 });
    f.block('iron', [0, 0.5, 0.31], [0.4, 0.34, 0.04], [0, 0, 0], { bevel: 0.015, tone: 1.8 });
    f.tube('steel', [[-0.12, 0.5, 0.35], [0.12, 0.5, 0.35]], 0.014, 6);
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.tube('iron', [[a * 0.28, 0.24, b * 0.22], [a * 0.34, 0.1, b * 0.26], [a * 0.33, 0, b * 0.27]], [0.05, 0.035, 0.05], 6);
    f.tube('iron', [[0, 0.86, -0.12], [0, up, -0.12]], 0.085, 10, { cap: false, tone: 1.3 });
    for (let y = 1.3; y < up; y += 0.75) f.tube('iron', [[0, y, -0.12], [0, y + 0.05, -0.12]], 0.096, 10, { tone: 1.6 });
  });
}
// a brass bed dragged askew, its mattress half off
function bed(f, p, rot) {
  f.within(p, rot, () => {
    for (const [z, h] of [[-1, 1.15], [1, 0.8]]) {
      for (const k of [-1, 1]) f.tube('copper', [[k * 0.66, 0, z], [k * 0.66, h, z]], 0.026, 8), f.stone('copper', [k * 0.66, h + 0.03, z], [0.09, 0.09, 0.09], [0, 0, 0], { round: 1, n: 3 });
      f.tube('copper', [[-0.66, h - 0.05, z], [0.66, h - 0.05, z]], 0.02, 7);
      f.tube('copper', [[-0.66, 0.42, z], [0.66, 0.42, z]], 0.02, 7);
      for (let i = 1; i < 6; i++) f.tube('copper', [[-0.66 + i * 0.22, 0.42, z], [-0.66 + i * 0.22, h - 0.05, z]], 0.011, 5, { cap: false });
    }
    for (const k of [-1, 1]) f.plank('iron', [k * 0.64, 0.36, -1], [k * 0.64, 0.36, 1], 0.07, 0.03, { n: [1, 0, 0] });
    for (let i = 0; i < 9; i++) f.plank('dark', [-0.64, 0.36, -0.9 + i * 0.22], [0.64, 0.36, -0.9 + i * 0.22], 0.08, 0.02, { snap: 0.2 });
    f.sheet('paint', (u, v) => {
      const [a, b] = [u - 0.5, v - 0.5];
      const x = 0.28 + a * 1.3;
      const edge = (1 - (2 * a) ** 8) * (1 - (2 * b) ** 8);
      return [x, 0.4 + 0.17 * edge - 1.5 * Math.max(0, x - 0.62) ** 1.3 + 0.03 * Math.sin(b * 14 + a * 5) * edge, b * 1.9 + 0.1 * a];
    }, 16, 18, { w: 1.3, d: 1.9, tone: [0.62, 0.57, 0.5], flip: true });
    f.sheet('cloth', (u, v) => {
      const [a, b] = [u - 0.5, v - 0.5];
      return [-0.35 + a * 1.4 - 0.2 * b, Math.max(0.015, 0.56 - 1.25 * Math.max(0, -0.55 - a * 1.4 + 0.1) + 0.05 * Math.sin(a * 11 + b * 7)), 0.35 + b * 1.1 + 0.12 * Math.sin(a * 6)];
    }, 14, 10, { w: 1.4, d: 1.1, tone: [0.5, 0.3, 0.42], flip: true });
  });
}
// a kitchen bench along a wall: cupboards with their doors hanging, a sink and a tap
function kitchen(f, p, turn) {
  const { r, jit } = f;
  f.within(p, [0, turn, 0], () => {
    const W = 3.4;
    f.block('dark', [0, 0.42, -0.04], [W, 0.78, 0.5], [0, 0, 0], { tone: 0.5 });
    f.block('dark', [0, 0.88, 0], [W + 0.08, 0.06, 0.66], [0, 0, 0], { tone: 1.6, bevel: 0.012 });
    for (let i = 0; i < 5; i++) {
      const x = -W / 2 + (i + 0.5) * (W / 5);
      const open = [0, 1.9, 0, 0.7, 0][i];
      f.within([x - W / 10 + 0.02, 0.46, 0.23], [0, -open, i === 3 ? -0.12 : 0], () => {
        f.block('paint', [W / 10 - 0.02, 0, 0], [W / 5 - 0.03, 0.66, 0.025], [0, 0, 0], { tone: [0.3, 0.42, 0.4], bevel: 0.008 });
        f.stone('copper', [W / 5 - 0.09, 0.1, 0.03], [0.04, 0.04, 0.04], [0, 0, 0], { round: 1, n: 2 });
      });
    }
    f.block('china', [0.6, 0.9, 0], [0.62, 0.05, 0.46], [0, 0, 0], { tone: 1.8, bevel: 0.02 });
    f.block('void', [0.6, 0.915, 0], [0.5, 0.03, 0.34], [0, 0, 0], {});
    f.tube('steel', [[0.6, 0.9, -0.24], [0.6, 1.2, -0.24], [0.6, 1.24, -0.16], [0.6, 1.16, -0.1]], 0.016, 7);
    for (let i = 0; i < 9; i++) {
      const x = -1.5 + i * 0.2 + jit(0.06);
      const kind = Math.floor(r() * 3);
      if (kind === 0) f.tube('china', [[x, 0.91, jit(0.14)], [x, 1.0 + 0.08 * r(), jit(0.14)]], 0.045, 8, { tone: 1.4 });
      if (kind === 1) f.tube('iron', [[x, 0.91, 0.02], [x, 1.03, 0.02]], [0.09, 0.1], 10, { tone: 1.6 });
      if (kind === 2) f.tube('steel', [[x - 0.1, 0.95, jit(0.1)], [x + 0.12, 0.95, jit(0.1)]], [0.04, 0.015], 8);
    }
    // one wall cupboard still up, another hanging by a corner
    f.block('paint', [-0.95, 1.95, -0.1], [1.3, 0.7, 0.34], [0, 0, 0], { tone: [0.3, 0.42, 0.4], bevel: 0.01 });
    f.block('paint', [0.85, 1.82, -0.1], [1.3, 0.7, 0.36], [0, 0, -0.24], { tone: [0.3, 0.42, 0.4], bevel: 0.01 });
  });
}
// a tall clock on its face
function clock(f, p, rot) {
  f.within(p, rot, () => {
    f.block('dark', [0, 1.0, 0], [0.42, 1.5, 0.26], [0, 0, 0], { tone: 1.3, bevel: 0.02 });
    f.block('dark', [0, 0.14, 0], [0.54, 0.3, 0.34], [0, 0, 0], { tone: 1.2, bevel: 0.03 });
    f.block('dark', [0, 1.93, 0], [0.54, 0.44, 0.34], [0, 0, 0], { tone: 1.3, bevel: 0.03 });
    f.within([0, 1.95, 0.175], [0, 0, 0], () => {
      f.tube('paint', [[0, 0, 0], [0, 0, 0.012]], 0.15, 18, { tone: 1.05, capTone: 1 });
      for (const [t, l] of [[0.5, 0.11], [2.4, 0.075]]) f.plank('iron', [0, 0, 0.02], [l * Math.cos(t), l * Math.sin(t), 0.02], 0.012, 0.006, { n: [0, 0, 1] });
    });
    f.tube('copper', [[0, 0.9, 0.14], [0, 0.9, 0.155]], 0.075, 14);
  });
}
// a box of boards
function crate(f, p, rot, s = 0.6, tone = 1) {
  f.within(p, rot, () => {
    for (const [r0, r1] of [[0, 0], [Math.PI / 2, 0], [Math.PI, 0], [-Math.PI / 2, 0], [0, -Math.PI / 2]])
      f.within([0, s / 2, 0], [r1, r0, 0], () => {
        for (let i = 0; i < 4; i++) f.plank('wood', [-s / 2, -s / 2 + ((i + 0.5) * s) / 4, s / 2 - 0.01], [s / 2, -s / 2 + ((i + 0.5) * s) / 4, s / 2 - 0.01], s / 4 - 0.008, 0.018, { n: [0, 0, 1], tone, snap: 0.05 });
        for (const k of [-1, 1]) f.plank('wood', [k * (s / 2 - 0.05), -s / 2, s / 2 + 0.008], [k * (s / 2 - 0.05), s / 2, s / 2 + 0.008], 0.08, 0.018, { n: [0, 0, 1], tone: tone * 0.85 });
      });
  });
}
// a framed picture
const picture = (f, p, rot, w, h, tone) => f.within(p, rot, () => {
  f.block('dark', [0, 0, 0], [w, h, 0.03], [0, 0, 0], { tone: 1.7, bevel: 0.012 });
  f.block('ochre', [0, 0, 0.012], [w - 0.1, h - 0.1, 0.014], [0, 0, 0], { tone, bevel: 0.002 });
});

function thrownAbout(f) {
  const { r, jit } = f;
  const y = FLOOR;
  // the great room: everything slid toward the corner that went
  table(f, [-2.25, y + 0.19, 0.35], [1.35, 0.5, 0.2], 1.25, 0.9);
  chair(f, [-3.6, y, 2.9], [0, 2.2, 0]);
  chair(f, [-2.0, y + 0.2, 3.3], [-1.5, 0.7, 0.1], true);
  chair(f, [-3.4, y + 0.22, -0.35], [1.62, -0.9, 0]);
  chair(f, [-0.9, y + 0.2, 2.9], [-1.55, 2.9, 0], true);
  chair(f, [2.95, y, 2.75], [0, -2.2, 0]);
  sofa(f, [1.9, y, 3.75], [0, 2.95, 0]);
  f.within([0.2, y + 0.09, 2.8], [0.08, 0.8, 0.05], () => f.block('cloth', [0, 0, 0], [0.84, 0.17, 0.68], [0, 0, 0], { tone: [0.6, 0.27, 0.22], bevel: 0.07, wear: 0.02 }));
  bookcase(f, [3.05, y + 0.18, 0.05], [-1.5, 0.35, 0]);
  bookcase(f, [0.35, y, -4.3], [0, 0, 0]);
  books(f, [3.4, y, 0.75], 0.85, 30);
  books(f, [-1.4, y, 2.4], 2.1, 24);
  books(f, [0.4, y, -3.6], 0.8, 14);
  clock(f, [-0.72, y, -4.28], [0, 0.12, 0.05]);
  crate(f, [4.55, y, 3.85], [0, 0.3, 0], 0.7);
  crate(f, [4.5, y + 0.7, 3.8], [0, 0.7, 0], 0.5, 1.2);
  crate(f, [3.9, y, 4.02], [0, 1.1, 0], 0.45, 1.1);
  // a rug dragged into folds
  f.sheet('cloth', (u, v) => {
    const [a, b] = [u - 0.5, v - 0.5];
    return [-1.05 + a * 3 + 0.3 * b, y + 0.02 + 0.09 * Math.max(0, Math.sin(a * 13 + b * 2)) * Math.max(0, 1 - Math.abs(a - 0.15) * 2.6), 1.9 + b * 1.9 + 0.12 * Math.sin(a * 7)];
  }, 34, 10, { w: 3, d: 1.9, flip: true, tone: [0.55, 0.3, 0.3], shade: (u, v) => (Math.min(u, v, 1 - u, 1 - v) < 0.06 ? 1.7 : Math.abs(Math.sin(u * 22)) * Math.abs(Math.sin(v * 14)) > 0.55 ? 1.35 : 1) });
  // the kitchen along the right wall, the stove by it
  kitchen(f, [X - 0.4, y, -2.65], -Math.PI / 2);
  stove(f, [2.2, y, -3.95], 0, 2.6);
  f.tube('iron', [[1.4, y + 0.09, -2.9], [2.7, y + 0.09, -2.4]], 0.085, 10, { cap: false, tone: 1.3 });
  // the back left: a bed under the broken loft
  bed(f, [-3.55, y, -3.05], [0, 0.3, 0]);
  f.within([-1.75, y, -4.1], [0, 0.2, 0], () => {
    f.block('dark', [0, 0.24, 0], [0.95, 0.46, 0.55], [0, 0, 0], { tone: 1.2, bevel: 0.02 });
    f.within([0, 0.47, -0.27], [-1.1, 0, 0], () => f.block('dark', [0, 0.02, 0.27], [0.97, 0.1, 0.56], [0, 0, 0], { tone: 1.3, bevel: 0.03 }));
    for (const k of [-0.3, 0.3]) f.plank('iron', [k, 0.02, 0.285], [k, 0.47, 0.285], 0.05, 0.01, { n: [0, 0, 1], tone: 1.8 });
  });
  // pictures: some still up, some down
  picture(f, [2.2, 2.05, Z1 - 0.16], [0, Math.PI, 0.2], 0.8, 0.6, [0.4, 0.62, 0.7]);
  picture(f, [4.55, 2.3, Z1 - 0.16], [0, Math.PI, -0.1], 0.45, 0.55, [0.62, 0.55, 0.42]);
  picture(f, [X - 0.16, 1.85, 2.9], [0, -Math.PI / 2, -0.35], 0.6, 0.75, [0.8, 0.5, 0.35]);
  picture(f, [-0.7, y + 0.05, 3.5], [-1.45, 0.6, 0], 0.9, 0.65, [0.5, 0.6, 0.42]);
  // crockery, bottles, paper and splinters over the floor
  f.fine(() => {
    for (let i = 0; i < 110; i++) {
      const [x, z] = [mix(-4.4, 4.8, r()), mix(-2.6, 4.1, r())];
      if (Math.abs(x - CELLAR.stair.x) < 1 && z < CELLAR.stair.top + 0.4) continue;
      const k = r();
      if (k < 0.3) f.block('paint', [x, y + 0.012, z], [0.2, 0.004, 0.28], [jit(0.06), r() * 3, jit(0.06)], { tone: 1.05, bevel: 0.001 });
      else if (k < 0.45) f.tube('china', [[x, y + 0.035, z], [x + 0.16, y + 0.035, z + 0.12], [x + 0.22, y + 0.035, z + 0.165]], [0.034, 0.034, 0.013], 8, { tone: 1.2 });
      else if (k < 0.65) f.stone('china', [x, y + 0.015, z], [0.12, 0.03, 0.09], [0, r() * 3, 0], { n: 1, tone: 2.6 });
      else f.plank('wood', [x, y + 0.02, z], [x + jit(0.5), y + 0.03, z + jit(0.5)], 0.05 + 0.06 * r(), 0.015, { snap: 1, tone: 1.4 });
    }
  });
  hoard(f, HOUSE);
  f.mark('wood', [4.4, y, 3.8]);
}

export function lakehouse(f, g = () => 0) {
  const { r, jit } = f;
  const zc = (Z0 + Z1) / 2;
  const D = Z1 - Z0;
  const gable = (x) => EAVE + (RIDGE - EAVE) * (1 - Math.abs(x) / X);
  // the footing: field stones, deeper where the bank falls away
  for (let t = 0; t < 1; t += 1 / 74) {
    const q = t * 2 * (2 * X + D);
    const [x, z] = q < 2 * X ? [-X + q, Z1] : q < 2 * X + D ? [X, Z1 - (q - 2 * X)] : q < 4 * X + D ? [X - (q - 2 * X - D), Z0] : [-X, Z0 + (q - 4 * X - D)];
    f.stone('rock', [x, -0.12, z], [0.7, 0.55, 0.6], [jit(0.2), jit(0.5), jit(0.2)], { n: 3, round: 0.6, rough: 0.1 });
  }
  // the floor, open under the trapdoor and broken off short at the torn corner
  const { stair } = CELLAR;
  const [gx, g0, g1] = [stair.w / 2, stair.top - stair.mouth, stair.top];
  for (let x = -X + 0.12; x < X; x += 0.235) {
    const end = Z1 - Math.max(0, 1.4 - 0.55 * (x + X) + jit(0.35)) - 0.1;
    const [l, m] = [x - 0.114, x + 0.114];
    if (m > stair.x - gx && l < stair.x + gx) {
      // boards sawn round the opening, whole or in strips
      for (const [a, b] of [[Z0 + 0.1, g0], [g1, end]]) f.plank('wood', [x, FLOOR - 0.022, a], [x, FLOOR - 0.022, b], 0.228, 0.044, { tone: 0.66 * (1 + jit(0.16)) });
      for (const [p, q] of [[l, stair.x - gx], [stair.x + gx, m]]) if (q - p > 0.01 && q - p < 0.228) f.plank('wood', [(p + q) / 2, FLOOR - 0.022, g0], [(p + q) / 2, FLOOR - 0.022, g1], q - p, 0.044, { tone: 0.66 });
      continue;
    }
    const cuts = [[Z0 + 0.1, mix(Z0, Z1, 0.3 + 0.4 * r())], null];
    if (cuts[1] === null) cuts[1] = [cuts[0][1] + 0.006, end];
    for (const [a, b] of cuts) f.plank('wood', [x, FLOOR - 0.022, a], [x, FLOOR - 0.022 + jit(0.004), b], 0.228, 0.044, { tone: 0.66 * (1 + jit(0.16)), snapB: b === end && x < -2.6 ? 0.5 : 0 });
  }
  // the dark under the boards, so no snow shows between them
  for (const [a, b, c, d] of [[-X + 0.1, X - 0.1, Z0 + 0.1, g0 - 0.12], [-X + 0.1, stair.x - gx - 0.08, g0 - 0.12, g1 + 0.12], [stair.x + gx + 0.08, X - 0.1, g0 - 0.12, g1 + 0.12], [-X + 1.6, X - 0.1, g1 + 0.12, Z1 - 0.1]]) f.block('void', [(a + b) / 2, FLOOR - 0.058, (c + d) / 2], [b - a, 0.02, d - c], [0, 0, 0], { bevel: 0.002 });
  // four walls: the lake's side and the left one meet at the torn corner; the door is on the right
  const front = [[0.2, 1.3, 0.85, 2.15], [3.4, 1.4, 0.85, 2.15], [0.9, 1.1, 3.3, 4.6]];
  const faces = [
    [[0, 0, Z1], 0, 2 * X, gable, front, (x, y) => torn(x + X, y, 3.1)],
    [[0, 0, Z0], Math.PI, 2 * X, gable, [[3.2, 1.1, 1, 2.1], [-3.5, 1, 1, 2.1], [0, 1, 3.8, 5]], () => false],
    [[X, 0, zc], Math.PI / 2, D, () => EAVE, [[-(1.6 - zc), 1.25, 0, 2.2], [-(-0.05 - zc), 0.9, 1, 2.1]], () => false],
    [[-X, 0, zc], -Math.PI / 2, D, () => EAVE, [[-2.9 - zc, 1.2, 1, 2.1]], (x, y) => torn(Z1 - zc - x, y)],
  ];
  for (const [i, [p, ry, W, top, holes, gone]] of faces.entries())
    f.within(p, [0, ry, 0], () => {
      wall(f, W, top, holes, gone);
      for (const [hx, hw, y0, y1] of holes) if (y0 > 0) windowed(f, [hx, (y0 + y1) / 2, 0.06], 0, hw, y1 - y0, { lit: false, state: i === 0 ? 'destroyed' : 'snowed', shutters: y0 < 2 && i % 2 === 1, tone: 0.95 });
      for (const k of [-1, 1]) if (!gone(k * (W / 2 - 0.06), 1.5)) f.plank('wood', [k * (W / 2 - 0.05), 0, 0.09], [k * (W / 2 - 0.05), EAVE, 0.09], 0.22, 0.07, { n: [0, 0, 1], tone: 0.55 });
    });
  f.within([X, 0, 1.6], [0, Math.PI / 2, 0], () => {
    for (const k of [-1, 1]) f.plank('wood', [k * 0.68, 0, 0.04], [k * 0.68, 2.26, 0.04], 0.16, 0.26, { n: [0, 0, 1], tone: 0.6 });
    f.plank('wood', [-0.85, 2.3, 0.05], [0.85, 2.3, 0.05], 0.2, 0.28, { n: [0, 0, 1], tone: 0.6 });
  });
  // the door itself, off its hinges and leant on the wall outside
  f.within([X + 0.56, 0.02, 3.15], [0, 0, 0.18], () => f.within([0, 0, 0], [0, Math.PI / 2, 0], () => {
    for (let i = 0; i < 6; i++) f.plank('red', [-0.55 + i * 0.2, 0, 0], [-0.55 + i * 0.2, 2.1, 0], 0.19, 0.045, { n: [0, 0, 1], snap: 0.15 });
    for (const y of [0.3, 1, 1.8]) f.plank('red', [-0.6, y, 0.035], [0.55, y, 0.035], 0.14, 0.03, { n: [0, 0, 1], tone: 0.8 });
  }));
  // the loft over the back rooms: joists, boards broken short on the left, a ladder up to it
  for (let z = Z0 + 0.35; z < -0.6; z += 0.62) f.plank('dark', [-X + 0.1, LOFT - 0.12, z], [X - 0.1, LOFT - 0.12, z], 0.08, 0.17, { tone: 1.1 });
  for (let x = -X + 0.2; x < X; x += 0.27) {
    if (x < -2.2 && r() < 0.35) continue;
    const to = x < -2 ? mix(-3.2, -1.4, r()) : -0.75;
    f.plank('wood', [x, LOFT, Z0 + 0.1], [x, LOFT + jit(0.01), to], 0.25, 0.04, { tone: 0.7 * (1 + jit(0.15)), snapB: to < -1 ? 0.5 : 0 });
  }
  for (const [a, b] of [[-4.7, -4.1], [-2.7, -1.5]]) f.plank('dark', [a, LOFT - 0.1, -1.5], [b, FLOOR + 0.1, 0.2 + jit(0.3)], 0.2, 0.05, { snap: 1 });
  f.within([-0.6, FLOOR, 0.3], [-0.33, 0, 0.02], () => {
    for (const k of [-1, 1]) f.plank('wood', [k * 0.22, 0, 0], [k * 0.22, 3, 0], 0.07, 0.05, { n: [0, 0, 1] });
    for (let i = 0; i < 9; i++) if (i !== 4) f.plank('wood', [-0.22, 0.25 + i * 0.32, 0], [0.22, 0.25 + i * 0.32, 0], 0.05, 0.035, { n: [0, 0, 1] });
  });
  // posts and tie beams under the roof
  for (const [x, z] of [[-1.9, -0.7], [0.75, -0.7]]) f.plank('log', [x, 0, z], [x, LOFT - 0.2, z], 0.2, 0.2, { n: [0, 0, 1], tone: 0.8 });
  f.plank('log', [-X + 0.1, LOFT - 0.3, -0.7], [X - 0.1, LOFT - 0.3, -0.7], 0.2, 0.24, { tone: 0.75 });
  for (const [z, a] of [[1.9, -2.3], [3.9, -0.4]]) f.plank('log', [a, EAVE + 0.1 - (a < -2 ? 0.4 : 0), z], [X - 0.1, EAVE + 0.1, z], 0.2, 0.22, { tone: 0.75, snapA: 0.8 });
  // the roof, open over the torn corner
  const a = Math.atan2(RIDGE - EAVE, X);
  const L = (X + 0.8) / Math.cos(a);
  const W = D + 1.5;
  const hole = (x, q) => {
    const [hz, hx] = [zc - x, q * Math.cos(a)];
    const c = Math.hypot((hx + X + 0.8) / 4.1, (hz - Z1 - 0.7) / 3.9);
    return c < 1 + 0.12 * Math.sin(hx * 2.7 + hz) + 0.08 * Math.sin(hz * 4.3);
  };
  f.within([0, RIDGE + 0.16, zc], [0, Math.PI / 2, 0], () => {
    roofDeck(f, W, a, L, 'normal', { rows: 5, sag: 0.18, hole });
    roofSnow(f, W, a, L, 0.62, { sag: 0.18, over: 0.22, bare: (x, q) => (hole(x + 0.25, q) || hole(x - 0.25, q) || hole(x, q + 0.3) || hole(x, q - 0.3) ? 0 : 1) });
    f.icicles([-W / 2 + 0.2, -L * Math.sin(a) - 0.12, L * Math.cos(a) + 0.08], [W / 2 - 0.2, -L * Math.sin(a) - 0.12, L * Math.cos(a) + 0.08], 40, 1.2);
    f.icicles([0.5, -L * Math.sin(a) - 0.12, -L * Math.cos(a) - 0.08], [W / 2 - 0.2, -L * Math.sin(a) - 0.12, -L * Math.cos(a) - 0.08], 18, 1.2);
  });
  // what came down with the corner: a slab of roof hanging in, rafters, boards out over the bank
  for (let i = 0; i < 3; i++) f.plank('dark', [-X + 1.9 + i * 0.45, 0.05 + 0.1 * r(), Z1 + 0.1 + jit(0.4)], [-X + 2.4 + i * 0.45, 2.8 + 0.5 * r() - i * 0.3, 2.3 + jit(0.4)], 0.1, 0.16, { snapA: 0.5, snapB: 0.5, tone: 1.1 });
  for (let i = 0; i < 26; i++) {
    const [x, z] = [-X - 1.5 + 4.6 * r(), Z1 - 0.9 + 3.2 * r()];
    const [bx, bz] = [x + jit(1.6), z + jit(1.6)];
    const up = (px, pz) => (px > -X && pz < Z1 ? FLOOR : g(px, pz)) + 0.015;
    f.plank(r() < 0.5 ? 'wood' : 'dark', [x, up(x, z) + 0.05 * r(), z], [bx, up(bx, bz) + 0.25 * r(), bz], 0.18, 0.04, { snap: 0.7, tone: 0.9 });
  }
  // snow blown in through the hole, in a long tongue over the floor
  drift(f, [-4.2, FLOOR - 0.04, 3.6], 3, 2.6, 0.6, 0.6);
  drift(f, [-2.8, FLOOR - 0.03, 2.1], 2.8, 1.7, 0.24, 0.9);
  drift(f, [-4.75, FLOOR - 0.03, 1.5], 1.1, 1.9, 0.4, 0.2);
  // the balcony along the lake side, on posts down the bank; its left end has gone
  for (let i = 0; i < 9; i++) f.plank('wood', [-1.6 + jit(0.9), FLOOR - 0.03, Z1 + 0.22 + i * 0.235], [X, FLOOR - 0.03, Z1 + 0.22 + i * 0.235], 0.225, 0.045, { snapA: 0.8, tone: 0.75 });
  for (const x of [-1.2, 0.9, 3, 5.1]) {
    f.plank('log', [x, FLOOR - 0.14, Z1], [x, FLOOR - 0.14, Z1 + 2.2], 0.14, 0.16, { tone: 0.7 });
    f.plank('log', [x, g(x, Z1 + 2.15) - 0.5, Z1 + 2.15], [x, FLOOR + 1.0, Z1 + 2.15], 0.13, 0.13, { n: [0, 0, 1], tone: 0.75 });
  }
  for (const [y, k] of [[1.0, 0.1], [0.55, 0.06]]) f.plank('wood', [-0.3, FLOOR + y - 0.12, Z1 + 2.15], [5.1, FLOOR + y, Z1 + 2.15], k, 0.05, { snapA: 0.5, tone: 0.8 });
  dab(f, [2.5, FLOOR + 0.02, Z1 + 1.2], 5, 1.9, 0.22);
  // the bank under it: crags standing out of the snow down to the ice
  for (let i = 0; i < 12; i++) {
    const [q, d] = [(i / 11 - 0.5) * 0.56 + jit(0.014), 66.6 + (i % 2) * 2.6 + jit(0.6)];
    const [x, z] = [d * Math.sin(q), 80 - d * Math.cos(q)];
    const w = 6 + 3.4 * r();
    f.crag('rock', [x, g(x, z) - 2.3, z + 0.3], [w, 6 + 3 * r(), w * 0.72], [0.3 + jit(0.14), q + jit(0.5), jit(0.26)], { n: 12, sharp: 44, planes: 15, tone: 1.15 });
  }
  thrownAbout(f);
  cellar(f, { lamp: oilLamp });
  // two failing strip lights: one hanging by a chain in the great room, one at the door
  chain(f, [-0.65, EAVE + 0.02, 1.9], [-0.58, 2.76, 1.9], 0.03);
  chain(f, [0.9, EAVE + 0.02, 1.9], [0.78, 2.32, 1.9], 0.03);
  f.within([0.1, 2.5, 1.9], [0, 0, -0.32], () => tubes(f, [0, 0, 0], [Math.PI / 2, 0, 0], 1.5, { colour: 'dull', power: 1.3, reach: 8, glow: 0.3 }));
  tubes(f, [X + 0.16, 2.6, 1.6], [0.5, Math.PI / 2, 0], 0.9, { colour: 'dull', power: 1.5, reach: 7, glow: 0.35 });
  chimney(f, X + 0.6, -3.3, -0.1, RIDGE + 0.6, 1.05, 'snowed');
  firewood(f, [X + 0.55, 0, -1.3], Math.PI / 2, 9, 6, 1.6);
  // out by the door: a barrel fire of pallets, the upturned boat, a fence and the lamp on the way in
  f.within([10.6, 0, 6], [0, 0.3, 0], () => {
    for (let l = 0; l < 4; l++) f.within([jit(0.06), l * 0.135, jit(0.06)], [0, l * 0.4 + jit(0.2), 0], () => {
      for (let i = 0; i < 6; i++) f.plank('dark', [-0.6, 0.12, -0.5 + i * 0.2], [0.6, 0.12, -0.5 + i * 0.2], 0.12, 0.024, { tone: 0.7, snap: 0.3 });
      for (const x of [-0.52, 0, 0.52]) f.plank('dark', [x, 0.06, -0.55], [x, 0.06, 0.55], 0.08, 0.09, { tone: 0.55 });
    });
    for (let i = 0; i < 7; i++) f.stone('glow:ember', [jit(0.4), 0.12 + 0.4 * r(), jit(0.4)], [0.2, 0.07, 0.16], [jit(0.4), r() * 3, 0], { n: 2, rough: 0.2 });
    f.mark('fire', [0, 0.5, 0], { size: 0.8, reach: 1.15 });
    f.mark('light', [0, 1.1, 0], { colour: 'ember', power: 20, reach: 15, fire: true });
  });
  f.within([-10.4, 0.62, -1.5], [0, 0.3, 0], () => {
    for (const k of [false, true])
      f.sheet(k ? 'dark' : 'red', (u, v) => {
        const t = 2 * u - 1;
        const w = 0.68 * (1 - Math.abs(t) ** 2.6);
        const q = (v - 0.5) * Math.PI;
        return [w * Math.sin(q), 0.1 + (0.5 + 0.1 * t * t) * Math.cos(q) ** 0.8 - (k ? 0.03 : 0), t * 1.95];
      }, 18, 14, { w: 4, d: 2, flip: !k });
    f.plank('dark', [0, 0.62, -1.75], [0, 0.62, 1.75], 0.07, 0.1, {});
    for (const z of [-1.1, 1.1]) for (const k of [-1, 1]) f.plank('wood', [k * 0.65, -0.62, z], [k * 0.4, 0.12, z], 0.09, 0.07, { n: [0, 0, 1] });
  });
  mast(f, 11.6, -2.4, -0.7, 'crooked', { h: 5 });
  for (const q of FENCES.tarn) fence(f, ...q);
  drift(f, [-X - 1, -0.05, -2.6], 6, 2.8, 1, Math.PI / 2);
  drift(f, [3.2, -0.05, Z0 - 1], 5, 2.8, 1.1, 0);
  drift(f, [-3.2, -0.05, Z0 - 1], 4.4, 2.6, 1, 0);
}

// the cage on its chain: a plank floor in an iron frame, open to its front, a hipped iron hood, bars to hold; floor at y 0; links is how much of the chain hangs over it
export function cage(f, links = 10.1) {
  const h = PIT.cage / 2;
  const H = 2.35;
  for (let i = 0; i < 9; i++) f.plank('dark', [-h, -0.035, -h + (i + 0.5) * (PIT.cage / 9)], [h, -0.035, -h + (i + 0.5) * (PIT.cage / 9)], PIT.cage / 9 - 0.012, 0.06, { tone: 1.3 });
  for (const k of [-1, 1]) {
    f.plank('iron', [-h, -0.13, k * (h - 0.05)], [h, -0.13, k * (h - 0.05)], 0.1, 0.13, { tone: 1.6 });
    f.plank('iron', [k * (h - 0.05), -0.13, -h], [k * (h - 0.05), -0.13, h], 0.1, 0.13, { tone: 1.6 });
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    f.plank('rust', [a * (h - 0.05), -0.05, b * (h - 0.05)], [a * (h - 0.05), H, b * (h - 0.05)], 0.085, 0.085, { n: [0, 0, 1] });
    f.block('iron', [a * (h - 0.05), 0.02, b * (h - 0.05)], [0.18, 0.14, 0.18], [0, 0, 0], { bevel: 0.02, tone: 1.7 });
    f.plank('rust', [a * (h - 0.05), H, b * (h - 0.05)], [0, H + 0.62, 0], 0.07, 0.06, {});
  }
  // the hood: four iron leaves
  for (let s = 0; s < 4; s++) f.within([0, 0, 0], [0, (s * Math.PI) / 2, 0], () => f.sheet('corr', (u, v) => [mix(-h, h, u) * (1 - 0.9 * v), H + 0.02 + 0.58 * v, h * (1 - 0.9 * v)], 10, 4, { w: 2, d: 1.2, flip: true, tone: 0.8 }));
  for (let s = 0; s < 4; s++) f.within([0, 0, 0], [0, (s * Math.PI) / 2, 0], () => f.sheet('rust', (u, v) => [mix(-h, h, u) * (1 - 0.9 * v), H + 0.58 * v, h * (1 - 0.9 * v)], 6, 3, { w: 2, d: 1.2, tone: 0.6 }));
  // three barred sides, a waist rail and a cross in each
  for (const turn of [Math.PI / 2, Math.PI, -Math.PI / 2])
    f.within([0, 0, 0], [0, turn, 0], () => {
      const z = h - 0.05;
      for (const y of [0.42, 0.98, H - 0.04]) f.tube('rust', [[-h, y, z], [h, y, z]], 0.024, 7);
      for (let i = 1; i < 9; i++) f.tube('iron', [[-h + (i * PIT.cage) / 9, 0, z], [-h + (i * PIT.cage) / 9, 0.98, z]], 0.011, 5, { cap: false, tone: 1.7 });
      for (const k of [-1, 1]) f.plank('iron', [k * h, 0.98, z + 0.01], [-k * h, H - 0.05, z + 0.01], 0.045, 0.014, { n: [0, 0, 1], tone: 1.6 });
    });
  // the lever that calls it
  f.block('iron', [h - 0.14, 1.12, h - 0.2], [0.14, 0.24, 0.16], [0, 0, 0], { bevel: 0.02, tone: 1.8 });
  f.tube('rust', [[h - 0.16, 1.16, h - 0.2], [h - 0.34, 1.42, h - 0.2]], 0.016, 6);
  f.stone('red', [h - 0.35, 1.44, h - 0.2], [0.07, 0.07, 0.07], [0, 0, 0], { round: 1, n: 3, tone: 1.6 });
  // the ring and its chain
  f.tube('iron', ring(0.13, 14).map(([a, b]) => [a, H + 0.82 + b, 0]), 0.03, 7, { cap: false, tone: 1.6 });
  chain(f, [0, H + 0.9, 0], [0, H + 0.9 + links, 0], 0.075);
}
// the oil lamp that swings in it: its hook at the origin, hanging down
export function oilLamp(f, burn = {}) {
  chain(f, [0, 0, 0], [0, -0.3, 0], 0.022);
  f.tube('iron', ring(0.12, 12, 0, Math.PI).map(([a, b]) => [a, -0.42 + b, 0]), 0.008, 5, { tone: 1.8 });
  f.tube('copper', [[0, -0.36, 0], [0, -0.4, 0], [0, -0.46, 0]], [0.03, 0.075, 0.085], 14);
  f.tube('glow:candle', [[0, -0.47, 0], [0, -0.56, 0], [0, -0.67, 0]], [0.05, 0.068, 0.045], 12);
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * TAU + 0.4;
    f.tube('iron', [[0.075 * Math.cos(t), -0.45, 0.075 * Math.sin(t)], [0.092 * Math.cos(t), -0.56, 0.092 * Math.sin(t)], [0.075 * Math.cos(t), -0.69, 0.075 * Math.sin(t)]], 0.006, 5, { cap: false, tone: 1.8 });
  }
  f.tube('copper', [[0, -0.68, 0], [0, -0.7, 0], [0, -0.79, 0], [0, -0.81, 0]], [0.06, 0.1, 0.1, 0.075], 14);
  f.tube('copper', [[0.09, -0.74, 0], [0.125, -0.74, 0]], 0.014, 6);
  f.mark('light', [0, -0.57, 0], { colour: 'candle', power: 11, reach: 11, ...burn });
}
