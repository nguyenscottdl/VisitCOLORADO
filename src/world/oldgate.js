// The Raven Gate: a dark stone gatehouse in the rock, its huge leaves of oak and steel, the small door in one of them, torches, and a coach left in the snow

import { courses, archPts, ring, steeple } from './halls.js';
import { chain } from './works.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;

// the great arch: how wide, where it springs from, how far its two centres lie apart, and where its leaves stand
export const ARCH = { w: 10.4, spring: 5, c: 1, z: -1 };
const R = ARCH.w / 2 + ARCH.c;
ARCH.h = ARCH.spring + Math.sqrt(R * R - ARCH.c ** 2);
// the small door in the right leaf: the middle of its sill, and its size
export const WICKET = { x: 2.62, y: 0.2, w: 1.16, h: 2.24 };

// the arch's outline grown by e, and half its width at height y
const outline = (e = 0, n = 12) => {
  const [r, s] = [R + e, ARCH.spring];
  const end = Math.acos(ARCH.c / r);
  const left = Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * end;
    return [ARCH.c - r * Math.cos(a), s + r * Math.sin(a)];
  });
  return [[-ARCH.w / 2 - e, 0], ...left, ...left.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [ARCH.w / 2 + e, 0]];
};
const half = (y, e = 0) => (y < 0 || y > ARCH.h + e ? 0 : y < ARCH.spring ? ARCH.w / 2 + e : Math.max(0, Math.sqrt(Math.max(0, (R + e) ** 2 - (y - ARCH.spring) ** 2)) - ARCH.c));
// how high the leaves reach at x
const topAt = (x) => ARCH.spring + Math.sqrt(Math.max(0, R * R - (Math.abs(x) + ARCH.c) ** 2));

// an iron scroll curling in from p, opening the way it faces
export function scroll(f, [x, y, z], rad, { turns = 1.35, from = 0, way = 1, thick = 0.05, kind = 'iron', tone = 1.7, n = 26 } = {}) {
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = from + way * t * turns * TAU;
    const k = rad * (1 - 0.82 * t);
    return [x + k * Math.cos(a), y + k * Math.sin(a), z];
  });
  f.tube(kind, pts, (t) => thick * (1 - 0.35 * t), 8, { tone });
  f.stone(kind, pts.at(-1), [thick * 3, thick * 3, thick * 2.6], FLAT, { n: 2, round: 1, rough: 0, tone });
}
// a flat plate over pts, its good side always to the front
const plate = (f, kind, pts, d, o) => {
  const area = pts.reduce((s, [x, y], i) => s + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0);
  f.slab(kind, area > 0 ? pts : [...pts].reverse(), d, o);
};
// a spearhead with its two curled leaves
export function spear(f, [x, y, z], h, { tone = 1.7 } = {}) {
  plate(f, 'iron', [[0, 0], [0.11 * h, 0.3 * h], [0, h], [-0.11 * h, 0.3 * h]].map(([a, b]) => [x + a, y + b]), 0.035, { tone, z: z + 0.0175 });
  for (const k of [-1, 1]) f.sweep('iron', [[0, 0.08], [0.16 * k, 0.24], [0.22 * k, 0.12]].map(([a, b]) => [x + a * h, y + b * h, z]), 0.05 * h, 0.03, [0, 0, 1], { tone });
}

// a strap hinge across the leaf k from its hinge edge: tapered, riveted, branching into scrolls and ending in a leaf
function strap(f, k, y, long) {
  const x0 = (k * ARCH.w) / 2 - k * 0.1;
  const at = (t) => x0 - k * long * t;
  plate(f, 'iron', [[at(0), y - 0.17], [at(0.94), y - 0.07], [at(0.94), y + 0.07], [at(0), y + 0.17]], 0.05, { tone: 1.6 });
  for (const j of [-1, 1]) {
    for (const [t, rad] of [[0.3, 0.36], [0.62, 0.27]]) {
      f.tube('iron', [[at(t - 0.1), y + j * 0.08, 0.03], [at(t), y + j * 0.24, 0.03], [at(t + 0.075), y + j * (0.24 + rad * 0.72), 0.03]], [0.055, 0.05, 0.042], 6, { tone: 1.7, cap: false });
      scroll(f, [at(t + 0.075) + k * rad * 0.9, y + j * (0.24 + rad * 0.72), 0.03], rad, { from: k > 0 ? Math.PI : 0, way: -j * k * -1, turns: 1.2, thick: 0.045 });
    }
    f.sweep('iron', [[at(0.93), y], [at(0.965), y + j * 0.15], [at(0.99), y + j * 0.24], [at(0.985), y + j * 0.1]].map(([a, b]) => [a, b, 0.02]), 0.07, 0.045, [0, 0, 1], { tone: 1.7 });
  }
  plate(f, 'iron', [[at(0.93), y - 0.05], [at(1.02), y], [at(0.93), y + 0.05]], 0.05, { tone: 1.7 });
  for (let i = 0; i < 7; i++) f.stone('iron', [at(0.04 + i * 0.145), y, 0.05], [0.1, 0.1, 0.075], FLAT, { n: 2, round: 1, rough: 0, tone: 2 });
  // the knuckle it turns on
  f.tube('iron', [[x0 + k * 0.06, y - 0.3, 0.1], [x0 + k * 0.06, y + 0.3, 0.1]], 0.1, 10, { tone: 1.6 });
}


// one leaf, k -1 left or 1 right: oak boards over a frame, steel bands and a kick plate, blind arches, hinges and a ring
function leafSide(f, k) {
  const { jit } = f;
  const H = ARCH.w / 2;
  const n = 14;
  const wide = (H - 0.08) / n;
  for (let i = 0; i < n; i++) {
    const x = k * (0.05 + (i + 0.5) * wide);
    const top = topAt(Math.abs(x) + wide / 2) - 0.03;
    const tone = 0.66 + jit(0.12);
    // sawn off round the small door's frame, whole or down one side
    const [l, m] = [x - wide / 2, x + wide / 2];
    const cut = k > 0 && m > WICKET.x - WICKET.w / 2 && l < WICKET.x + WICKET.w / 2;
    for (const [a, b] of cut ? [[0.02, WICKET.y], [WICKET.y + WICKET.h, top]] : [[0.02, top]]) f.plank('leafwood', [x, a, -0.07], [x, b, -0.07], wide - 0.012, 0.15, { n: [0, 0, 1], tone, bevel: 0.012 });
    if (cut) for (const [p, q] of [[l + 0.006, WICKET.x - WICKET.w / 2], [WICKET.x + WICKET.w / 2, m - 0.006]]) if (q - p > 0.012) f.plank('leafwood', [(p + q) / 2, WICKET.y, -0.07], [(p + q) / 2, WICKET.y + WICKET.h, -0.07], q - p, 0.15, { n: [0, 0, 1], tone, bevel: 0.006 });
  }
  // the frame behind, dark in every joint
  for (let y = 0.02; y < ARCH.h - 0.3; y += 0.6) {
    const w = Math.min(half(y), half(y + 0.6)) - 0.05;
    if (w < 0.2) continue;
    const runs = k > 0 && y < WICKET.y + WICKET.h && y + 0.6 > WICKET.y ? [[0.04, WICKET.x - WICKET.w / 2 - 0.02], [WICKET.x + WICKET.w / 2 + 0.02, w]] : [[0.04, w]];
    for (const [a, b] of runs) f.block('dark', [(k * (a + b)) / 2, y + 0.3, -0.21], [b - a, 0.6, 0.12], FLAT, { bevel: 0.004, tone: 0.5 });
  }
  if (k > 0) f.block('dark', [WICKET.x, WICKET.y + WICKET.h + 0.36, -0.21], [WICKET.w + 0.1, 0.62, 0.12], FLAT, { bevel: 0.004, tone: 0.5 });
  // steel along the meeting edge, up the hinge side and round the head
  const band = (x0, x1, y0, y1, t = 0.05, tone = 1) => f.block('steel', [(x0 + x1) / 2, (y0 + y1) / 2, 0.005 + t / 2], [Math.abs(x1 - x0), Math.abs(y1 - y0), t], FLAT, { bevel: 0.012, tone: 0.85 * tone });
  band(k * 0.03, k * 0.4, 0.05, ARCH.h - 0.5);
  band(k * (H - 0.34), k * (H - 0.03), 0.05, ARCH.spring + 0.1);
  f.sweep('steel', outline(-0.18, 14).filter(([x, y]) => y > ARCH.spring - 0.01 && (k > 0 ? x > 0.05 : x < -0.05)).map(([x, y]) => [x, y, 0.03]), 0.32, 0.06, [0, 0, 1], { tone: 0.85 });
  // the kick plate, in panels, but for the small door's
  for (let i = 0; i < 4; i++) {
    const [a, b] = [mix(0.44, H - 0.38, i / 4) + 0.02, mix(0.44, H - 0.38, (i + 1) / 4) - 0.02];
    if (k > 0 && a < WICKET.x + WICKET.w / 2 + 0.08 && b > WICKET.x - WICKET.w / 2 - 0.08) continue;
    band(k * a, k * b, 0.08, 1.02, 0.04, 0.9);
    for (const [u, v] of [[a, 0.16], [b, 0.16], [a, 0.94], [b, 0.94]]) f.stone('iron', [k * (u + (u === a ? 0.09 : -0.09)), v, 0.055], [0.075, 0.075, 0.06], FLAT, { n: 2, round: 1, rough: 0, tone: 2 });
    f.within([(k * (a + b)) / 2, 0.55, 0.085], FLAT, () => plate(f, 'steel', [[-0.34, 0], [0, 0.3], [0.34, 0], [0, -0.3]], 0.05, { tone: 0.8 }));
  }
  // riveted bands across
  for (const y of [2.78, 5.12, 7.9]) {
    const w = Math.min(half(y - 0.14), half(y + 0.14)) - 0.36;
    band(k * 0.4, k * w, y - 0.14, y + 0.14, 0.05, 0.95);
    for (let x = 0.62; x < w - 0.1; x += 0.36) f.stone('iron', [k * x, y, 0.065], [0.085, 0.085, 0.07], FLAT, { n: 2, round: 1, rough: 0, tone: 2 });
  }
  // blind arches of steel between them, a spearhead in each
  for (let i = 0; i < 4; i++) {
    const x = k * (0.95 + i * 1.08);
    f.sweep('steel', archPts(0.86, 1.86, 6).map(([a, b]) => [a + x, b + 3.0, 0.02]), 0.09, 0.07, [0, 0, 1], { tone: 0.9 });
    f.within([0, 0, 0.03], FLAT, () => spear(f, [x, 3.2, 0], 1.1));
    const tall = Math.min(2.3, topAt(Math.abs(x) + 0.5) - 5.75);
    if (tall > 1.1) f.sweep('steel', archPts(0.86, tall, 6).map(([a, b]) => [a + x, b + 5.34, 0.02]), 0.09, 0.07, [0, 0, 1], { tone: 0.9 });
  }
  for (let y = 0.25; y < ARCH.h - 1; y += 0.42) for (const x of [0.12, 0.31]) f.stone('iron', [k * x, y, 0.065], [0.07, 0.07, 0.055], FLAT, { n: 2, round: 1, rough: 0, tone: 2 });
  // wheels of scrollwork in its head
  f.within([k * 1.45, 8.72, 0.03], FLAT, () => {
    f.sweep('iron', ring(0.62, 22).map(([x, y]) => [x, y, 0]), 0.075, 0.06, [0, 0, 1], { closed: true, back: true, tone: 1.6 });
    for (let i = 0; i < 6; i++) f.within(FLAT, [0, 0, (i / 6) * TAU], () => scroll(f, [0, 0.33, 0], 0.17, { turns: 1.1, thick: 0.03, from: -Math.PI / 2, way: i % 2 ? 1 : -1 }));
    f.stone('iron', [0, 0, 0.02], [0.2, 0.2, 0.14], FLAT, { n: 3, round: 1, rough: 0, tone: 1.9 });
  });
  for (const y of [1.34, 5.12, 7.28]) f.within([0, 0, 0.055], FLAT, () => strap(f, k, y, y > 7 ? 2.3 : k > 0 && y < 2 ? 1.36 : 3.7));
  // a ring to pull it by, on a pierced plate
  f.within([k * 0.86, 1.62, 0.02], FLAT, () => {
    plate(f, 'iron', ring(0.26, 10).slice(0, -1), 0.05, { tone: 1.5 });
    f.stone('iron', [0, 0.08, 0.07], [0.16, 0.16, 0.16], FLAT, { n: 3, round: 1, rough: 0, tone: 1.9 });
    f.tube('iron', ring(0.25, 18).map(([x, y]) => [x, y - 0.16, 0.12 + 0.02 * y]), 0.032, 7, { cap: false, tone: 1.8 });
  });
}

// the small door, shut and sound: boards of oak in a steel frame, two long hinges, a ring and a lock
function wicket(f) {
  const { jit } = f;
  const { x, y, w, h } = WICKET;
  f.block('dark', [x, y + h / 2, -0.12], [w + 0.1, h + 0.1, 0.06], FLAT, { bevel: 0.004, tone: 0.4 });
  for (const k of [-1, 1]) f.block('steel', [x + (k * (w + 0.14)) / 2, y + h / 2, -0.04], [0.14, h + 0.2, 0.34], FLAT, { bevel: 0.02, tone: 0.95 });
  f.block('steel', [x, y + h + 0.07, -0.04], [w + 0.28, 0.14, 0.34], FLAT, { bevel: 0.02, tone: 0.95 });
  f.block('steel', [x, y - 0.07, -0.02], [w + 0.28, 0.14, 0.4], FLAT, { bevel: 0.02, tone: 1.1 });
  f.within([x, y, 0.02], FLAT, () => {
    const n = 5;
    for (let i = 0; i < n; i++) f.plank('leafwood', [((i + 0.5) / n - 0.5) * w, 0.006, 0], [((i + 0.5) / n - 0.5) * w, h - 0.006, 0], w / n - 0.006, 0.09, { n: [0, 0, 1], tone: 0.72 + jit(0.09) });
    // its hinges run out into a leaf shape, studded
    for (const v of [0.34, h - 0.36]) {
      f.block('iron', [w / 2 - 0.02, v, 0.05], [0.1, 0.2, 0.06], FLAT, { bevel: 0.012, tone: 1.7 });
      f.tablet('iron', [[w / 2 - 0.02, v - 0.055], [w / 2 - 0.02, v + 0.055], [-w * 0.2, v + 0.04], [-w * 0.2, v - 0.04]], 0.026, { z: 0.056, bevel: 0.005, tone: 1.6 });
      f.tablet('iron', [[-w * 0.17, v], [-w * 0.27, v + 0.1], [-w * 0.42, v], [-w * 0.27, v - 0.1]], 0.026, { z: 0.056, bevel: 0.005, tone: 1.6 });
      for (let i = 0; i < 5; i++) f.stone('iron', [w / 2 - 0.12 - i * 0.17, v, 0.078], [0.045, 0.045, 0.035], FLAT, { n: 2, round: 1, rough: 0, tone: 2 });
    }
    f.block('steel', [0, h / 2 + 0.03, 0.05], [w - 0.03, 0.1, 0.022], FLAT, { bevel: 0.006, tone: 0.95 });
    // the lock's plate with its ring, and a little barred window with a lid shut behind it
    f.block('iron', [-w / 2 + 0.17, 1.0, 0.055], [0.17, 0.32, 0.03], FLAT, { bevel: 0.01, tone: 1.6 });
    f.stone('brass', [-w / 2 + 0.17, 1.08, 0.085], [0.07, 0.07, 0.06], FLAT, { n: 3, round: 1, rough: 0, tone: 0.8 });
    f.tube('brass', ring(0.085, 14).map(([a, b]) => [a - w / 2 + 0.17, b + 1.0, 0.095]), 0.014, 6, { cap: false, tone: 0.8 });
    f.block('dark', [-w / 2 + 0.17, 0.89, 0.071], [0.022, 0.05, 0.004], FLAT, { bevel: 0.001 });
    f.within([0, h - 0.62, 0.05], FLAT, () => {
      f.block('iron', FLAT, [0.3, 0.24, 0.03], FLAT, { bevel: 0.008, tone: 1.1 });
      for (const [a, b, c, d] of [[0, 0.13, 0.36, 0.04], [0, -0.13, 0.36, 0.04], [0.17, 0, 0.04, 0.3], [-0.17, 0, 0.04, 0.3]]) f.block('iron', [a, b, 0.02], [c, d, 0.03], FLAT, { bevel: 0.006, tone: 1.7 });
      for (const a of [-0.08, 0, 0.08]) f.tube('iron', [[a, -0.12, 0.035], [a, 0.12, 0.035]], 0.01, 6, { cap: false, tone: 1.8 });
    });
  });
}

// the two leaves shut in the great arch
export function manorGate(f) {
  f.within([0, 0, ARCH.z], FLAT, () => {
    for (const k of [-1, 1]) leafSide(f, k);
    wicket(f);
    f.tube('iron', [[0, 0.05, 0.05], [0, ARCH.h - 0.35, 0.05]], 0.055, 8, { tone: 1.6 });
    // the rebate they shut against, all round behind their edges
    f.sweep('dark', outline(0.05, 14).map(([x, y]) => [x, y, -0.34]), 0.66, 0.14, [0, 0, 1], { back: true, tone: 0.7 });
  });
}

// an iron basket of fire held out from a wall at p, turned ry
export function torch(f, p, ry = 0, { size = 0.72, long = 0.62 } = {}) {
  f.within(p, [0, ry, 0], () => {
    plate(f, 'iron', [[-0.12, -0.75], [0.12, -0.75], [0.16, 0], [0, 0.22], [-0.16, 0]], 0.06, { tone: 1.5 });
    f.tube('iron', [[0, -0.6, 0.03], [0, -0.52, long * 0.55], [0, -0.28, long], [0, 0, long]], [0.045, 0.045, 0.05, 0.06], 8, { tone: 1.6 });
    f.within([0, -0.2, long * 0.42], [0, Math.PI / 2, 0], () => scroll(f, [0, 0, 0], 0.17, { turns: 1.2, thick: 0.026 }));
    f.tube('iron', [[0, -0.02, long], [0, 0.04, long], [0, 0.12, long]], [0.09, 0.15, 0.2], 10, { tone: 1.6 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      f.tube('iron', [0.12, 0.3, 0.52].map((y, j) => [[0.2, 0.25, 0.23][j] * Math.cos(a), y, long + [0.2, 0.25, 0.23][j] * Math.sin(a)]), 0.018, 5, { tone: 1.7 });
    }
    for (const [y, rad] of [[0.3, 0.255], [0.5, 0.24]]) f.tube('iron', ring(rad, 14).map(([a, b]) => [a, y, long + b]), 0.018, 5, { cap: false, tone: 1.7 });
    for (let i = 0; i < 7; i++) f.stone('glow:ember', [f.jit(0.11), 0.2 + 0.07 * f.r(), long + f.jit(0.11)], [0.15, 0.11, 0.14], [f.r(), f.r() * 3, 0], { n: 2, rough: 0.3 });
    f.mark('fire', [0, 0.26, long], { size, wide: 0.24, wild: true });
  });
}

// an eight-sided stair turret on the wall's end: rough courses, a corbelled gallery and a steep lead cap
function turret(f, x, z, H) {
  const rad = 1.55;
  f.within([x, 0, z], FLAT, () => {
    f.tube('gothic', [[0, -0.6, 0], [0, H, 0]], rad * 0.96, 8, { tone: 0.75 });
    for (let s = 0; s < 8; s++) f.within(FLAT, [0, (s / 8) * TAU, 0], () => f.within([0, 0, rad * Math.cos(Math.PI / 8)], FLAT, () => {
      const w = rad * Math.sin(Math.PI / 8);
      if (s === 3 || s === 4 || s === 5) return;
      courses(f, 'gothic', H, [() => -w, () => w], [], { step: 0.5, len: 0.95, stones: true, seam: -0.004, y0: -0.5 });
      for (const [y, k, h] of [[0.35, 0.2, 0.9], [4.2, 0.09, 0.22], [8.2, 0.09, 0.22]]) f.block('stone', [0, y, 0.02], [2 * w + k * 1.2, h, 0.2 + k], FLAT, { bevel: 0.05, tone: 0.82 });
      // corbels under the gallery, and its pierced wall
      for (const c of [-0.3, 0.3]) f.block('stone', [c, H - 0.45, 0.14], [0.2, 0.55, 0.4], [0.3, 0, 0], { bevel: 0.05, tone: 0.85 });
      f.block('stone', [0, H, 0.2], [2 * w + 0.52, 0.28, 0.66], FLAT, { bevel: 0.06, tone: 0.85 });
      f.block('gothic', [0, H + 0.52, 0.32], [2 * w + 0.4, 0.8, 0.22], FLAT, { bevel: 0.03 });
      f.block('gothic', [0, H + 1.2, 0.32], [w * 0.95, 0.6, 0.24], FLAT, { bevel: 0.03 });
    }));
    f.within([0, H + 0.6, 0], [0, Math.PI / 8, 0], () => steeple(f, rad * 1.06, 6.4, 8, { kind: 'lead', step: 0.5 }));
    f.tube('iron', [[0, H + 6.6, 0], [0, H + 8.4, 0]], [0.05, 0.02], 6, { tone: 1.7 });
    f.stone('iron', [0, H + 7.2, 0], [0.24, 0.24, 0.24], FLAT, { n: 3, round: 1, rough: 0, tone: 1.8 });
    for (let i = 0; i < 4; i++) f.within([0, H + 7.55, 0], [0, (i / 4) * TAU, 0], () => scroll(f, [0.2, 0, 0], 0.15, { turns: 1, thick: 0.022, from: Math.PI }));
  });
}

// the gatehouse: its wall with the great arch, moulded stone round it, turrets, a corbelled walk, torches and flags
export function gatehouse(f) {
  const face = 0.6;
  const TOP = 14.4;
  f.within([0, 0, face], FLAT, () => {
    courses(f, 'gothic', TOP, [() => -12.8, () => 12.8], [[0, (y) => half(y, 0.45)], [-7.5, () => 1.2], [7.5, () => 1.2]], { step: 0.62, len: 1.5, stones: true, seam: -0.004, y0: -0.5 });
    // the arch's rings of cut stone, stepping in to the leaves
    [[0.62, 0.5, 0.42, 0.05], [0.26, 0.4, 0.5, -0.32], [-0.02, 0.32, 0.6, -0.72], [-0.02, 0.24, 0.7, -1.15]].forEach(([e, w, d, z], i) => f.sweep(i % 2 ? 'gothic' : 'stone', outline(e, 14).map(([x, y]) => [x, y, z]), w, d, [0, 0, 1], { tone: [0.86, 1.15, 0.74, 1][i] }));
    f.sweep('stone', outline(1.02, 14).filter(([, y]) => y > ARCH.spring - 0.6).map(([x, y]) => [x, y, 0.16]), 0.2, 0.4, [0, 0, 1], { tone: 0.95 });
    for (const k of [-1, 1]) f.stone('stone', [k * (ARCH.w / 2 + 1.05), ARCH.spring - 0.75, 0.25], [0.5, 0.55, 0.5], FLAT, { n: 3, round: 0.75, tone: 0.95 });
    f.block('stone', [0, ARCH.h + 0.85, 0.2], [0.72, 1.5, 0.62], FLAT, { bevel: 0.08, taper: -0.3, tone: 0.95 });
    // string courses, corbels, and a walk with merlons on top
    for (const y of [ARCH.h + 1.75, TOP]) for (const k of [-1, 1]) f.block('stone', [k * (y === TOP ? 4.6 : 3.55), y, 0.16], [y === TOP ? 9.2 : 4.7, 0.3, 0.6], FLAT, { bevel: 0.07, tone: 0.85 });
    for (let i = -11; i <= 11; i++) if (Math.abs(i * 1.08) < 5.7 || Math.abs(i * 1.08) > 9.3) f.block('stone', [i * 1.08, TOP - 0.42, 0.2], [0.34, 0.6, 0.5], [0.25, 0, 0], { bevel: 0.06, tone: 0.82 });
    for (const k of [-1, 1]) f.block('stone', [k * 11.1, TOP, 0.16], [3.6, 0.3, 0.6], FLAT, { bevel: 0.07, tone: 0.85 });
    for (let i = -8; i <= 8; i++) {
      const x = i * 1.5;
      if (Math.abs(Math.abs(x) - 7.5) < 1.6) continue;
      f.block('gothic', [x, TOP + 0.45, 0.02], [1.5, 0.66, 0.42], FLAT, { bevel: 0.04 });
      f.block('gothic', [x, TOP + 1.2, 0.02], [0.8, 0.9, 0.42], FLAT, { bevel: 0.05 });
      f.block('stone', [x, TOP + 1.7, 0.02], [0.96, 0.14, 0.6], FLAT, { bevel: 0.05, tone: 0.9 });
    }
    // long buttresses at the wall's ends
    for (const k of [-1, 1]) {
      for (const [h, d] of [[10.4, 0.9], [6.2, 1.5]]) f.block('gothic', [k * 12.75, h / 2 - 0.3, d / 2 - 0.1], [1.15, h, d], FLAT, { bevel: 0.08 });
      for (const [h, d] of [[10.4, 0.9], [6.2, 1.5]]) f.block('stone', [k * 12.75, h - 0.2, d / 2 - 0.05], [1.3, 0.3, d + 0.24], [0.35, 0, 0], { bevel: 0.06, tone: 0.85 });
    }
  });
  // the wall's own thickness, and its top
  for (const k of [-1, 1]) f.block('gothic', [k * 9.25, TOP / 2 - 0.3, -0.75], [7.1, TOP, 2.4], FLAT, { bevel: 0.05, tone: 0.7 });
  f.block('gothic', [0, (ARCH.h + TOP) / 2 + 0.35, -0.75], [11.6, TOP - ARCH.h - 0.5, 2.4], FLAT, { bevel: 0.05, tone: 0.7 });
  for (const k of [-1, 1]) turret(f, k * 7.5, 0.5, 16.4);
  manorGate(f);
  // fire on both turrets and by the road
  for (const k of [-1, 1]) {
    torch(f, [k * 7.5, 3.5, 2.02], 0, { size: 0.86 });
    f.within([k * 6.5, 0, 7.6], FLAT, () => {
      f.block('gothic', [0, 0.25, 0], [1.5, 0.9, 1.5], FLAT, { bevel: 0.08 });
      f.block('gothic', [0, 1.55, 0], [1.02, 1.9, 1.02], FLAT, { bevel: 0.06 });
      f.block('stone', [0, 2.58, 0], [1.4, 0.24, 1.4], FLAT, { bevel: 0.07, tone: 0.9 });
      for (let s = 0; s < 4; s++) f.within(FLAT, [0, (s / 4) * TAU, 0], () => f.sweep('stone', archPts(0.62, 1.4, 5).map(([a, b]) => [a, b + 0.8, 0.52]), 0.09, 0.07, [0, 0, 1], { tone: 0.95 }));
      f.tube('iron', [[0, 2.66, 0], [0, 2.8, 0], [0, 2.98, 0], [0, 3.2, 0]], [0.16, 0.2, 0.36, 0.44], 14, { tone: 1.5 });
      for (let i = 0; i < 10; i++) f.stone('glow:ember', [f.jit(0.24), 3.16 + 0.07 * f.r(), f.jit(0.24)], [0.2, 0.14, 0.18], [f.r(), f.r() * 3, 0], { n: 2, rough: 0.3 });
      f.mark('fire', [0, 3.2, 0], { size: 0.95, wide: 0.4, wild: true });
    });
    // a chain from each to the wall
    chain(f, [k * 6.5, 2.35, 7.05], [k * 7.2, 1.5, 2.2], 0.05);
  }

  // a lantern on its chain under the keystone
  f.within([0, 8.9, 0.2], FLAT, () => {
    chain(f, [0, 2, 0], [0, 0.62, 0], 0.03);
    f.tube('iron', [[0, 0.62, 0], [0, 0.5, 0], [0, 0.42, 0]], [0.03, 0.2, 0.26], 6, { tone: 1.6 });
    f.tube('glow:lamp', [[0, -0.12, 0], [0, 0.4, 0]], 0.17, 6, {});
    for (let i = 0; i < 6; i++) f.tube('iron', [[0.24 * Math.cos((i / 6) * TAU), 0.42, 0.24 * Math.sin((i / 6) * TAU)], [0.19 * Math.cos((i / 6) * TAU), -0.16, 0.19 * Math.sin((i / 6) * TAU)]], 0.016, 5, { tone: 1.7 });
    f.tube('iron', [[0, -0.14, 0], [0, -0.2, 0], [0, -0.38, 0]], [0.22, 0.14, 0.01], 6, { tone: 1.6 });
    f.mark('light', [0, 0.1, 0.2], { colour: 'amber', power: 14, reach: 15 });
  });
  f.mark('thaw', [0, 0, 1.4], { reach: 3.6 });
  // worn cobbles before the leaves
  for (let i = -11; i <= 11; i++) for (let j = 0; j < 8; j++) {
    const [x, z] = [i * 0.46 + (j % 2) * 0.23 + f.jit(0.05), 0.1 + j * 0.44 + f.jit(0.05)];
    if (Math.abs(x) < 5.2 && f.r() > 0.06) f.stone('stone', [x, -0.02 + f.jit(0.025), z], [0.43, 0.24, 0.41], [f.jit(0.08), f.r() * 3, f.jit(0.08)], { n: 2, round: 0.5, tone: 0.6 + f.jit(0.16) });
  }
}

// a wheel with turned spokes and an iron tyre, standing in the x–y plane
function wheel(f, p, rad, rot = FLAT) {
  f.within(p, rot, () => {
    f.sweep('dark', ring(rad - 0.06, 28).map(([x, y]) => [x, y, 0]), 0.09, 0.075, [0, 0, 1], { closed: true, back: true, tone: 0.9 });
    f.sweep('iron', ring(rad, 28).map(([x, y]) => [x, y, 0]), 0.022, 0.085, [0, 0, 1], { closed: true, back: true, tone: 1.5 });
    f.tube('dark', [[0, 0, -0.13], [0, 0, -0.08], [0, 0, 0.08], [0, 0, 0.13]], [0.06, 0.11, 0.11, 0.06], 12, { tone: 0.8 });
    f.tube('brass', [[0, 0, 0.12], [0, 0, 0.17]], [0.06, 0.045], 10, {});
    for (let i = 0; i < 12; i++) f.tube('dark', [0.09, 0.4, 0.94].map((t) => [t * rad * Math.cos((i / 12) * TAU), t * rad * Math.sin((i / 12) * TAU), 0]), [0.024, 0.032, 0.022], 6, { cap: false, tone: 0.9 });
  });
}
// a black coach left where its horses were let go: +z its front
export function coach(f, { lit = false } = {}) {
  const side = (y) => 0.62 + 0.12 * Math.sin(Math.min(1, (y - 0.75) / 1.5) * Math.PI);
  // dark within, so no light comes through it
  f.block('void', [0, 1.42, 0], [1.02, 1.3, 1.5], FLAT, { bevel: 0.02 });
  // its body, bellied and hollow at the windows
  for (const k of [-1, 1]) {
    f.sheet('lead', (u, v) => {
      const y = mix(0.72, 2.18, v);
      const l = 0.86 + 0.14 * Math.sin(v * Math.PI * 0.8);
      return [k * side(y), y, mix(-l, l, u)];
    }, 22, 18, { w: 1.9, d: 1.5, flip: k < 0, tone: 0.5, skip: (u, v) => v > 0.52 && v < 0.88 && (Math.abs(u - 0.5) < 0.17 || Math.abs(u - 0.16) < 0.085 || Math.abs(u - 0.84) < 0.085) });
    for (const [a, w] of [[0.5, 0.34], [0.16, 0.17], [0.84, 0.17]]) {
      const [z, h] = [mix(-0.95, 0.95, a), 0.54];
      f.within([k * (side(1.72) - 0.05), 1.48, z], [0, (k * Math.PI) / 2, 0], () => {
        f.pane(lit ? 'amber' : 'dead', [[-w * 0.98, 0], [w * 0.98, 0], [w * 0.98, h], [-w * 0.98, h]], 0);
        f.sweep('brass', [[-w, 0], [w, 0], [w, h], [-w, h]].map(([x, y]) => [x, y, 0.05]), 0.035, 0.03, [0, 0, 1], { closed: true });
        f.sheet('cloth', (u, v) => [mix(-w, -w * 0.3 * (1 - v * 0.4), u), h * v, -0.03 + 0.015 * Math.sin(u * 22)], 10, 4, { w: 0.4, d: 0.5, tone: [0.6, 0.06, 0.06] });
      });
    }
    f.sweep('brass', [[-0.36, 0.86], [0.36, 0.86], [0.36, 2.06], [-0.36, 2.06]].map(([z, y]) => [k * (side(y) + 0.012), y, z]), 0.022, 0.02, [k, 0, 0], { closed: true });
    f.stone('brass', [k * (side(1.3) + 0.05), 1.32, 0.27], [0.05, 0.05, 0.12], FLAT, { n: 2, round: 1, rough: 0 });
    // lamps by its front
    f.within([k * 0.78, 1.68, 0.92], FLAT, () => {
      f.tube(lit ? 'glow:lamp' : 'iron', [[0, -0.1, 0], [0, 0.12, 0]], 0.065, 8, {});
      f.tube('brass', [[0, 0.1, 0], [0, 0.17, 0], [0, 0.26, 0]], [0.09, 0.075, 0.03], 8, {});
      f.tube('brass', [[0, -0.1, 0], [0, -0.16, 0], [0, -0.32, 0]], [0.08, 0.06, 0.02], 8, {});
      f.tube('iron', [[0, 0, 0], [-k * 0.16, -0.04, -0.06]], 0.016, 5, { tone: 1.6 });
    });
    f.block('iron', [k * 0.78, 0.5, 0], [0.26, 0.03, 0.42], FLAT, { bevel: 0.01, tone: 1.5 });
    for (const z of [-0.16, 0.16]) f.tube('iron', [[k * 0.56, 0.78, z], [k * 0.63, 0.6, z], [k * 0.72, 0.49, z]], 0.014, 5, { tone: 1.5 });
    wheel(f, [k * 0.86, 0.62, -1.15], 0.64, [0, Math.PI / 2, 0]);
    wheel(f, [k * 0.8, 0.48, 1.25], 0.5, [0, Math.PI / 2, 0]);
    // springs under it
    f.sweep('iron', [[-1.15, 0.66], [-1.0, 1.12], [-0.8, 0.98], [-0.6, 0.72]].map(([z, y]) => [k * 0.5, y, z]), 0.05, 0.05, [1, 0, 0], { tone: 1.5 });
    f.sweep('iron', [[1.25, 0.52], [1.1, 1.0], [0.9, 0.95], [0.66, 0.72]].map(([z, y]) => [k * 0.5, y, z]), 0.05, 0.05, [1, 0, 0], { tone: 1.5 });
  }
  for (const k of [-1, 1]) f.sheet('lead', (u, v) => {
    const y = mix(0.72, 2.18, v);
    return [mix(-side(y), side(y), u), y, k * (0.86 + 0.14 * Math.sin(v * Math.PI * 0.8) + 0.03 * Math.sin(u * Math.PI))];
  }, 8, 10, { w: 1.4, d: 1.5, flip: k > 0, tone: 0.5 });
  f.sheet('lead', (u, v) => [mix(-0.76, 0.76, u), 2.18 + 0.14 * Math.sin(u * Math.PI) * Math.sin(Math.max(0.08, v) * Math.PI) ** 0.4, mix(-0.98, 0.98, v)], 10, 12, { w: 1.5, d: 2, tone: 0.42 });
  f.block('dark', [0, 2.165, 0], [1.46, 0.03, 1.9], FLAT, { bevel: 0.008, tone: 0.5 });
  f.sweep('brass', [[-0.75, -0.97], [0.75, -0.97], [0.75, 0.97], [-0.75, 0.97]].map(([x, z]) => [x, 2.19, z]), 0.05, 0.05, [0, 1, 0], { closed: true });
  f.block('dark', [0, 0.7, 0], [1.1, 0.1, 1.7], FLAT, { bevel: 0.03, tone: 0.8 });
  for (const [z, y] of [[-1.15, 0.62], [1.25, 0.48]]) f.tube('iron', [[-0.9, y, z], [0.9, y, z]], 0.04, 8, { tone: 1.5 });
  f.tube('dark', [[0, 0.6, -1.25], [0, 0.56, 0.6], [0, 0.5, 1.4], [0, 0.32, 3.5]], [0.06, 0.06, 0.05, 0.035], 8, { tone: 0.9 });
  // the driver's box
  f.block('dark', [0, 1.36, 1.32], [1.05, 0.1, 0.5], FLAT, { bevel: 0.03, tone: 0.8 });
  f.block('cloth', [0, 1.46, 1.32], [1, 0.12, 0.46], FLAT, { bevel: 0.05, tone: [0.4, 0.05, 0.05] });
  f.block('dark', [0, 0.98, 1.62], [1.05, 0.5, 0.05], [-0.5, 0, 0], { bevel: 0.02, tone: 0.8 });
  for (const k of [-1, 1]) f.tube('iron', [[k * 0.5, 1.36, 1.12], [k * 0.52, 1.72, 1.1], [k * 0.52, 1.72, 1.5]], 0.018, 6, { tone: 1.6 });
}
