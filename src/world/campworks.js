// What weather has done to the camp: its sign torn in two, canvas canopies in rags on their poles, old canoes left where they were last carried

import { drift, chain } from './works.js';

const mix = (a, b, t) => a + (b - a) * t;

// the camp's sign: one post snapped, half its board swinging from the other, the rest lying in the snow
export function ruinedSign(f, x, z, turn, { w = 5.4, h = 0.95, y = 3.3 } = {}) {
  const { r, jit } = f;
  f.within([x, 0, z], [0, turn, 0], () => {
    const P = w / 2 + 0.45;
    // the post that holds leans back from the wind, split down its side
    const at = (v) => [-P - 0.1 * v, v, -0.13 * v];
    f.tube('bark', [at(-0.4), at(1.2), at(2.6), at(y + 0.9)], [0.16, 0.15, 0.13, 0.11], 11, { rough: 0.18, tone: 0.8 });
    f.plank('wood', at(y - 0.2).map((v, i) => v + [0.12, 0, 0.06][i]), at(y + 1.25).map((v, i) => v + [0.24, 0, 0.1][i]), 0.09, 0.05, { n: [1, 0, 0], snapB: 0.6, tone: 0.9 });
    // the stump of the other, its top lying where it fell
    f.tube('bark', [[P, -0.4, 0], [P + 0.04, 0.5, 0.05], [P + 0.1, 0.95, 0.12]], [0.16, 0.155, 0.13], 11, { rough: 0.2, tone: 0.8 });
    for (let i = 0; i < 9; i++) f.plank('wood', [P + 0.08 + jit(0.09), 0.8, 0.1 + jit(0.09)], [P + 0.12 + jit(0.13), 1.05 + 0.35 * r(), 0.15 + jit(0.13)], 0.05, 0.03, { n: [0, 0, 1], snapB: 0.5, tone: 1.1 });
    f.tube('bark', [[P + 0.5, 0.16, 0.7], [P + 0.2, 0.2, 2], [P - 0.5, 0.14, 3.3]], [0.13, 0.125, 0.11], 10, { rough: 0.18, tone: 0.8 });
    // the beam, down at one end
    f.tube('bark', [at(y + 0.75), [-0.6, y * 0.62, 0.05], [P * 0.72, 0.2, 0.6]], [0.1, 0.1, 0.09], 9, { rough: 0.18, tone: 0.8 });
    // part [a, b] of its boards, 0..1 along them, each row broken off at its own length
    const board = (a, b, rows) => {
      const mid = (a + b) / 2 - 0.5;
      const long = [a, b].map((v) => (v - 0.5 - mid) * w);
      rows.forEach((on, i) => {
        const v = h / 2 - (i + 0.5) * (h / 4);
        if (on) f.plank('wood', [long[0] + (a ? 0.5 * r() : 0), v, 0], [long[1] - (b < 1 ? 0.5 * r() : 0), v + jit(0.03), 0], h / 4 - 0.02, 0.055, { n: [0, 0, 1], bevel: 0.012, snapA: a ? 0.5 : 0, snapB: b < 1 ? 0.5 : 0.1, tone: 0.6 + 0.15 * r() });
      });
      f.plank('iron', [a ? long[1] - 0.3 : long[0] + 0.3, -h / 2 + 0.05, 0.036], [a ? long[1] - 0.3 : long[0] + 0.3, h / 2 + 0.06, 0.036], 0.06, 0.012, { n: [0, 0, 1], tone: 1.3 });
      f.mark('camp', [0, 0, 0.034], { w: (b - a) * w, h, part: [a, b], long: w });
    };
    f.within([-P + 1.05, y - 0.75, -0.3], [0.1, 0.06, -1.02], () => board(0, 0.5, [1, 1, 1, 0]));
    chain(f, at(y + 0.6), [-P + 0.55, y + 0.24, -0.3], 0.045);
    f.within([1.35, 0.17, 1.3], [-1.3, 0.34, 0.05], () => board(0.5, 1, [0, 1, 1, 1]));
    for (let i = 0; i < 6; i++) f.plank('wood', [jit(2.2), 0.05, 1 + jit(1.2)], [jit(2.2), 0.1 + 0.2 * r(), 1.2 + jit(1.4)], 0.14, 0.03, { n: [0, 1, 0], snapA: 0.4, snapB: 0.5, tone: 0.8 });
    // its lamp hanging by its wire, dead
    f.tube('iron', [at(y + 0.85), [-P + 0.2, y + 0.9, 0.3], [-P + 0.35, y + 0.2, 0.42], [-P + 0.3, y - 0.5, 0.4]], 0.014, 5, { cap: false });
    f.within([-P + 0.3, y - 0.5, 0.4], [0.5, 0, 0.6], () => f.tube('iron', [[0, 0.04, 0], [0, 0, 0], [0, -0.09, 0], [0, -0.1, 0]], [0.03, 0.07, 0.17, 0.175], 14, { cap: false }));
    drift(f, [-P, -0.03, 0], 1.8, 1.5, 0.35, 0.4);
    drift(f, [P, -0.03, 0.1], 1.7, 1.6, 0.4, 1);
  });
}

// a canvas-skinned canoe with its keel down at p; tone its paint, hole where it is stove in along it, 0..1
export function canoe(f, p, rot, { tone = [0.42, 0.13, 0.1], hole = null, long = 4.7 } = {}) {
  const { r } = f;
  const L = long / 2;
  const half = (t) => 0.45 * Math.max(0, 1 - Math.abs(t) ** 2.5) + 0.012;
  const sheer = (t) => 0.2 * t ** 4;
  const skin = (u, v, inset) => {
    const t = 2 * u - 1;
    const q = (v - 0.5) * Math.PI;
    const deep = 0.42 + sheer(t) - 0.06 * t ** 6;
    return [(half(t) - inset) * Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** 0.8, sheer(t) - (deep - inset) * Math.cos(q) ** 0.62, t * (L - inset * 1.5)];
  };
  const gone = hole === null ? undefined : (u, v) => Math.hypot((u - hole) * 9, (v - 0.66) * 4.2) < 0.62 + 0.16 * Math.sin(v * 31 + u * 47);
  f.within(p, rot, () => {
    f.sheet('cloth', (u, v) => skin(u, v, 0), 34, 16, { w: long, d: 1.6, tone, skip: gone });
    f.sheet('wood', (u, v) => skin(u, v, 0.02), 34, 16, { w: long, d: 1.6, tone: 0.8, flip: true, skip: gone });
    for (const k of [-1, 1]) f.tube('wood', Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1; return [k * half(t), sheer(t) + 0.01, t * L]; }), 0.022, 6, { tone: 0.9 });
    for (const t of [-0.52, 0.04, 0.55]) f.plank('wood', [-half(t), sheer(t) - 0.02, t * L], [half(t), sheer(t) - 0.02, t * L], 0.13, 0.022, { n: [0, 1, 0], tone: 0.75, snapB: r() < 0.3 ? 0.6 : 0 });
    for (let i = 1; i < 14; i++) f.tube('wood', Array.from({ length: 9 }, (_, j) => skin(i / 14, 0.04 + (j / 8) * 0.92, 0.03)), 0.012, 4, { cap: false, tone: 0.7 });
  });
}

// a canvas roof on four poles, w × d, corners at heights hs, sagging and torn; its loose edges hang
export function canopy(f, x, z, turn, { w = 4.4, d = 3.4, hs = [2.4, 2.3, 2.2, 2.3], sag = 0.3, tear = 0.5, tone = [0.46, 0.44, 0.34] } = {}) {
  const { r, jit } = f;
  const seed = r() * 9;
  f.within([x, 0, z], [0, turn, 0], () => {
    const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
    corners.forEach(([a, b], i) => {
      const fell = hs[i] < 1;
      const top = [a, hs[i] + 0.08, b];
      f.tube('bark', fell ? [[a - 0.9, 0.05, b + 0.8], [a - 0.3, 0.25, b + 0.3], top] : [[a + Math.sign(a) * 0.12, -0.3, b + Math.sign(b) * 0.1], [a, hs[i] * 0.5, b], top], [0.062, 0.055, 0.045], 8, { rough: 0.16, tone: 0.9 });
      if (fell) return;
      const stake = [a + Math.sign(a) * 1.5, 0, b + Math.sign(b) * 1.1];
      f.tube('rubber', [top, top.map((v, c) => mix(v, stake[c], 0.5) - (c === 1 ? 0.08 : 0)), stake], 0.01, 4, { cap: false, tone: 3 });
      f.plank('wood', [stake[0] + 0.05, -0.2, stake[2]], [stake[0] - 0.04, 0.22, stake[2]], 0.05, 0.04, { n: [0, 0, 1], tone: 0.8 });
    });
    const cloth = (u, v) => {
      const y = mix(mix(hs[0], hs[1], u), mix(hs[3], hs[2], u), v);
      const loose = Math.max(0, Math.min(u, v, 1 - u, 1 - v));
      const fold = 0.035 * Math.sin(u * 23 + seed) * Math.sin(v * 9 + 1.7 * seed);
      return [mix(-w / 2, w / 2, u) * (1 - 0.05 * Math.sin(v * Math.PI)), Math.max(0.06, y - sag * 4 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * (0.6 + 0.4 * loose) + fold), mix(-d / 2, d / 2, v) * (1 - 0.06 * Math.sin(u * Math.PI))];
    };
    // rents run in from one edge, and a hole worn through the middle
    const torn = (u, v) => (v > 1 - tear * (0.35 + 0.65 * Math.abs(Math.sin(u * 7 + seed)) ** 2) * (u > 0.12 && u < 0.88 ? 1 : 0)) || Math.hypot((u - 0.36) * 1.3, v - 0.4) < 0.1 + 0.04 * Math.sin(u * 40 + v * 33);
    for (const flip of [false, true]) f.sheet('cloth', (u, v) => cloth(u, v).map((c, i) => (i === 1 && !flip ? c - 0.012 : c)), 34, 26, { w, d, tone, flip: !flip, skip: torn });
    // strips still hanging off the torn edge
    for (let i = 0; i < 9; i++) {
      const u = 0.14 + 0.72 * r();
      const v = Math.max(0.3, 1 - tear * (0.35 + 0.65 * Math.abs(Math.sin(u * 7 + seed)) ** 2) - 0.03);
      const [a, b, c] = cloth(u, v);
      const [l, wide] = [0.3 + 0.8 * r(), 0.07 + 0.12 * r()];
      for (const flip of [false, true]) f.sheet('cloth', (p, q) => [a + (p - 0.5) * wide * (1 - 0.6 * q), Math.max(0.04, b - l * q), c + 0.1 * Math.sin(q * 3 + i) + 0.02 * p], 2, 6, { w: 0.2, d: l, tone, flip });
    }
    // what it was put up to keep dry
    for (const [a, b, s] of [[-w * 0.24, -d * 0.24, 0.62], [-w * 0.24 + 0.7, -d * 0.27, 0.5], [w * 0.22, -d * 0.2, 0.55]]) {
      f.block('wood', [a, s * 0.45, b], [s, s * 0.9, s * 0.85], [0, jit(0.3), 0], { bevel: 0.015, tone: 0.8 });
      for (const y of [0.12, 0.78]) f.block('dark', [a, s * y, b], [s + 0.03, 0.06, s * 0.88], [0, 0, 0], { bevel: 0.01 });
    }
    f.within([-w * 0.24 + 0.25, 0.68, -d * 0.24], [0, 0.4, 0], () => f.tube('rust', [[0, -0.1, 0], [0, 0.16, 0], [0, 0.18, 0]], [0.13, 0.15, 0.15], 12, { cap: false }));
  });
}

// two sawhorses and the canoe left on them
export function trestles(f, x, z, turn) {
  f.within([x, 0, z], [0, turn, 0], () => {
    for (const q of [-1.15, 1.2]) {
      f.plank('wood', [-0.62, 0.78, q], [0.62, 0.78, q], 0.1, 0.1, { tone: 0.8 });
      for (const k of [-1, 1]) for (const s of [-1, 1]) f.plank('wood', [k * 0.45, 0.76, q], [k * 0.52, -0.1, q + s * 0.3], 0.08, 0.05, { n: [1, 0, 0], tone: 0.75 });
    }
    canoe(f, [0, 0.86, 0], [0, 0.03, Math.PI], { hole: 0.63 });
  });
}
