// The graveyard behind the Ridge chapel, laid out as they are in Japan: stepped stone pillars side by side in straight tight rows, name boards behind them, stone lanterns, little bibbed keepers, and stepped mounds for those nobody visits

import { fence } from './works.js';
import { fenceWalls } from './fences.js';
import { archPts } from './halls.js';


// a repeatable run of numbers 0..1
function dice(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// how far the yard runs, in the chapel's own metres, and where it is cut in two for drawing
export const YARD = { back: -20.6, front: -57, half: 31, cut: -37 };
// the way through it, winding from the chapel's back wall to the far fence
export const lane = (z) => 2.4 * Math.sin(z * 0.16 + 0.6);
// the floor each kind takes at size 1, [w, d]
export const PLOT = { pillar: [0.74, 0.74], boards: [0.74, 1.02], grand: [1.5, 1.5], lantern: [0.52, 0.52], jizo: [0.44, 0.44], round: [0.78, 0.42], arch: [0.78, 0.42], cross: [0.7, 0.42], broken: [0.76, 0.76] };
const KINDS = ['pillar', 'pillar', 'boards', 'pillar', 'boards', 'pillar', 'jizo', 'boards', 'lantern', 'round', 'pillar', 'arch', 'boards', 'jizo', 'pillar', 'cross', 'grand', 'broken'];
// where the bank of the slope bites into the yard
const holds = (x, z) => Math.abs(x) < YARD.half - 0.6 * Math.max(0, -44 - z) - 1.5 * Math.sin(z * 0.4) && Math.hypot(x - 10.5, z + 22.5) > 5;
// the mounds of stones with no grave left: x, z, half its width, steps
export const PILES = [[-22, -24.5, 2.5, 4], [19.5, -33, 2.9, 5], [-11.5, -46, 2.5, 4], [7.5, -52, 2.1, 3]];
// the gates over the way, z of each
export const GATES = [-23.4, -33.6, -44.2];
const post = (z, k) => [lane(z) + k * 1.32, z];

// every stone as { x, z, turn, kind, k }: k its size; none touches another
export const STONES = (() => {
  const r = dice(1911);
  const out = [];
  const half = ({ kind, k }) => PLOT[kind].map((v) => (v * k) / 2);
  const free = (p) => {
    const [w, d] = half(p);
    if (!holds(p.x, p.z) || Math.abs(p.x - lane(p.z)) < 1.05 + w) return false;
    if (PILES.some(([x, z, q]) => Math.abs(p.x - x) < q + w + 0.35 && Math.abs(p.z - z) < q + d + 0.35)) return false;
    if (GATES.some((z) => [-1, 1].some((k) => Math.hypot(p.x - post(z, k)[0], p.z - z) < 0.3 + Math.hypot(w, d)))) return false;
    return out.every((q) => { const [a, b] = half(q); return Math.abs(p.x - q.x) > w + a + 0.07 || Math.abs(p.z - q.z) > d + b + 0.07; });
  };
  let row = 0;
  for (let z = YARD.back; z > YARD.front; z -= 1.58, row++)
    for (let x = -YARD.half; x <= YARD.half; x += 0.96) {
      const [kind, k, gone, turn] = [KINDS[Math.floor(r() * KINDS.length)], 0.9 + 0.2 * r(), r() < 0.04, 0.05 * (r() - 0.5)];
      const p = { x: x + 0.05 * (r() - 0.5), z: z + 0.05 * (r() - 0.5), turn, kind, k };
      if (!gone && free(p)) out.push(p);
      else if (!gone && free({ ...p, kind: 'jizo', k: 0.9 })) out.push({ ...p, kind: 'jizo', k: 0.9 });
    }
  return out;
})();
export const RAILS = [
  [[[-20, 3], [-31, -12]], 'block', 'crooked'],
  [[[-32.5, -16], [-33, -44]], 'block', 'crooked'],
  [[[-33, -44], [-24, -57], [-9, -59.5]], 'wire', 'destroyed'],
  [[[20, 3], [31, -12]], 'block', 'normal'],
  [[[32.5, -16], [32.5, -36]], 'wire', 'crooked'],
];
// the keepers standing along the chapel's back wall, x of each
const KEEPERS = Array.from({ length: 17 }, (_, i) => -5.2 + i * 0.65);
// what of it stops you, in the chapel's own metres: [x, z, w, d, turn]
export const graveSolids = () => [
  ...STONES.filter((p) => p.kind !== 'broken').map(({ x, z, turn, kind, k }) => [x, z, PLOT[kind][0] * k, PLOT[kind][1] * k, turn]),
  ...PILES.map(([x, z, q]) => [x, z, 2 * q, 2 * q]),
  ...GATES.flatMap((z) => [-1, 1].map((k) => [...post(z, k), 0.3, 0.3])),
  [0, -18.95, 11.2, 0.5],
  ...RAILS.flatMap(fenceWalls),
];
// where no tree or bush may stand, [x, z, r]
export const graveKeep = () => {
  const out = [];
  for (let z = YARD.back; z > YARD.front - 3; z -= 6) for (let x = -YARD.half; x <= YARD.half; x += 6.2) out.push([x, z, 4.6]);
  return out;
};

const dome = (w, h, n = 6) => [[-w / 2, 0], ...Array.from({ length: n + 1 }, (_, i) => [-(w / 2) * Math.cos((i / n) * Math.PI), h * 0.7 + h * 0.3 * Math.sin((i / n) * Math.PI)]), [w / 2, 0]];

// one stone standing in the current frame, its foot a little under the snow, what lies on it lying flat to it
export function grave(f, kind, k = 1, near = false) {
  const { r } = f;
  const tone = 0.62 + 0.4 * r();
  // a plain cut block standing at y
  const cut = (y, w, h, d, { x = 0, z = 0, t = tone, top = w, of = 'stone' } = {}) => f.within([x, y, z + d / 2], [0, 0, 0], () => f.slab(of, [[w / 2, 0], [top / 2, h], [-top / 2, h], [-w / 2, 0]], d, { tone: t }));
  const snow = (y, w, d, h, more = {}) => cut(y, w, h, d, { of: 'snow', t: 1, top: w * 0.82, ...more });
  const deep = 0.6 + 0.7 * r();
  if (kind === 'pillar' || kind === 'boards' || kind === 'grand') {
    const g = kind === 'grand';
    if (g) {
      // its own kerb and paving
      cut(-0.1, 1.5 * k, 0.24, 1.5 * k, { t: tone * 0.9 });
      snow(0.14, 1.44 * k, 1.44 * k, 0.05 * deep);
      for (const a of [-1, 1]) for (const b of [-1, 1]) cut(0.1, 0.14, 0.34, 0.14, { x: a * 0.66 * k, z: b * 0.66 * k }), snow(0.44, 0.13, 0.13, 0.05, { x: a * 0.66 * k, z: b * 0.66 * k });
    }
    const [y0, q, back] = [g ? 0.12 : -0.1, g ? k * 1.15 : k, g ? -0.18 : 0];
    const H = (0.62 + 0.3 * r()) * q;
    f.within([0, 0, back], [0, 0, 0], () => {
      cut(y0, 0.72 * q, 0.24, 0.72 * q);
      snow(y0 + 0.24, 0.68 * q, 0.68 * q, 0.05 * deep);
      cut(y0 + 0.24, 0.52 * q, 0.2, 0.52 * q, { t: tone * 1.06 });
      snow(y0 + 0.44, 0.49 * q, 0.49 * q, 0.045 * deep);
      cut(y0 + 0.44, 0.38 * q, 0.07, 0.38 * q, { t: tone * 0.95 });
      cut(y0 + 0.51, 0.27 * q, H, 0.27 * q, { t: tone * 1.12 });
      cut(y0 + 0.51 + H, 0.27 * q, 0.06, 0.27 * q, { top: 0.17 * q });
      snow(y0 + 0.565 + H, 0.23 * q, 0.25 * q, 0.1 * deep, { top: 0.1 * q });
      // the name cut down its face, and two cups before it
      if (near) {
        for (let i = 0; i < 4; i++) cut(y0 + 0.58 + (i * H) / 4.6, 0.09 * q * (0.6 + 0.5 * r()), H / 7, 0.006, { z: 0.137 * q, t: 0.3 });
        for (const x of [-0.15, 0.15]) f.tube('stone', [[x * q, y0 + 0.44, 0.2 * q], [x * q, y0 + 0.57, 0.2 * q]], 0.032 * q, 6, { tone });
      }
    });
    // tall thin boards with their notched heads, stood in a row behind
    if (kind === 'boards') {
      const n = 3 + Math.floor(3 * r());
      for (let i = 0; i < n; i++) {
        const h = (1.35 + 0.5 * r()) * k;
        const [x, t] = [(i - (n - 1) / 2) * 0.115 * k, 0.6 + 0.6 * r()];
        f.within([x, -0.1, -0.44 * k], [0.02 * (r() - 0.5), 0, 0.03 * (r() - 0.5)], () => f.slab('wood', [[0.045, 0], [0.045, h], [0.028, h + 0.03], [0.045, h + 0.07], [0, h + 0.15], [-0.045, h + 0.07], [-0.028, h + 0.03], [-0.045, h], [-0.045, 0]].map(([a, b]) => [a * k, b]), 0.018, { tone: t }));
      }
    }
  } else if (kind === 'lantern') {
    cut(-0.1, 0.5 * k, 0.24, 0.5 * k);
    cut(0.14, 0.2 * k, 0.62 * k, 0.2 * k, { top: 0.16 * k });
    const y = 0.14 + 0.62 * k;
    cut(y, 0.42 * k, 0.09, 0.42 * k, { t: tone * 1.05 });
    const lit = r() < 0.4;
    for (const a of [-1, 1]) for (const b of [-1, 1]) cut(y + 0.09, 0.06, 0.27, 0.06, { x: a * 0.12 * k, z: b * 0.12 * k });
    cut(y + 0.09, 0.2 * k, 0.26, 0.2 * k, { of: lit ? 'glow:candle' : 'void', t: 1 });
    cut(y + 0.36, 0.56 * k, 0.16, 0.56 * k, { top: 0.2 * k, t: tone * 1.1 });
    snow(y + 0.4, 0.5 * k, 0.53 * k, 0.16, { top: 0.24 * k });
    f.stone('stone', [0, y + 0.62, 0], [0.1, 0.13, 0.1], [0, 0, 0], { round: 1, n: 2, tone });
  } else if (kind === 'jizo') {
    // a little round-headed keeper on a block, a red bib and a cap somebody knitted
    cut(-0.1, 0.42 * k, 0.24, 0.42 * k);
    snow(0.14, 0.4 * k, 0.4 * k, 0.04 * deep);
    const n = near ? 4 : 2;
    f.stone('stone', [0, 0.36 * k, 0], [0.26 * k, 0.5 * k, 0.24 * k], [0, 0, 0], { round: 0.9, rough: 0.02, n, tone: tone * 1.1 });
    f.stone('stone', [0, 0.68 * k, 0.01], [0.2 * k, 0.21 * k, 0.2 * k], [0, 0, 0], { round: 1, rough: 0.01, n, tone: tone * 1.2 });
    f.stone('cloth', [0, 0.5 * k, 0.05 * k], [0.25 * k, 0.2 * k, 0.2 * k], [0.2, 0, 0], { round: 0.8, rough: 0.02, n, tone: [0.72, 0.1, 0.08] });
    f.stone('snow', [0, 0.765 * k, 0], [0.19 * k, 0.11 * k, 0.19 * k], [0, 0, 0], { round: 1, rough: 0.02, n });
  } else if (kind === 'cross') {
    const H = 1.2 * k;
    cut(-0.1, 0.6 * k, 0.26, 0.38 * k);
    snow(0.16, 0.56 * k, 0.35 * k, 0.05 * deep);
    cut(0.16, 0.17 * k, H - 0.16, 0.14 * k);
    cut(H * 0.62, 0.62 * k, 0.16 * k, 0.13 * k);
    snow(H, 0.16 * k, 0.14 * k, 0.07);
    for (const s of [-1, 1]) snow(H * 0.62 + 0.16 * k, 0.21 * k, 0.13 * k, 0.05, { x: s * 0.2 * k });
  } else {
    // a slab with a round or a pointed head, or the stump of one with its top lying before it
    const [w, h] = [0.56 * k, (0.78 + 0.3 * r()) * k];
    cut(-0.1, 0.74 * k, 0.24, 0.36 * k, { t: tone * 0.92 });
    snow(0.14, 0.7 * k, 0.33 * k, 0.04 * deep);
    if (kind === 'broken') {
      f.within([0, 0.1, 0.07], [0, 0, 0], () => f.slab('stone', [[w / 2, 0], [w / 2, 0.36], [w * 0.12, 0.26], [-w * 0.2, 0.32], [-w / 2, 0.18], [-w / 2, 0]], 0.14, { tone }));
      return;
    }
    const shape = kind === 'arch' ? archPts(w, h, 4) : dome(w, h);
    f.within([0, 0.1, 0.07], [0, 0, 0], () => {
      f.slab('stone', [...shape].reverse(), 0.14, { tone });
      // the snow follows its head, thickest at the top
      const head = shape.slice(1, -1);
      for (let i = 1; i < head.length; i++) {
        const [[ax, ay], [bx, by]] = [head[i - 1], head[i]];
        const lift = (x) => 0.085 * deep * Math.max(0, 1 - (x / (w * 0.5)) ** 2);
        f.within([0, 0, 0.012], [0, 0, 0], () => f.slab('snow', [[ax, ay - 0.015], [bx, by - 0.015], [bx, by + lift(bx)], [ax, ay + lift(ax)]], 0.165, { tone: 1 }));
      }
    });
  }
}

// a red gate over the way: two posts, two beams, the sign hung between them
function gate(f, z, g) {
  const [[ax], [bx]] = [post(z, -1), post(z, 1)];
  const [ya, yb] = [g(ax, z), g(bx, z)];
  const y = Math.max(ya, yb) + 2.75;
  const mid = (ax + bx) / 2;
  const tone = [1.15, 0.34, 0.26];
  for (const [x, y0] of [[ax, ya], [bx, yb]]) {
    f.tube('wood', [[x, y0 - 0.3, z], [x + 0.03 * Math.sign(mid - x), y0 + 1.4, z], [x + 0.09 * Math.sign(mid - x), y, z]], [0.13, 0.125, 0.11], 10, { tone });
    f.tube('stone', [[x, y0 - 0.2, z], [x, y0 + 0.16, z]], [0.21, 0.19], 10, { tone: 0.8 });
  }
  f.block('wood', [mid, y - 0.42, z], [bx - ax + 0.5, 0.17, 0.12], [0, 0, 0], { bevel: 0.015, tone });
  f.sweep('wood', Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return [mid + u * 2, y + 0.06 + 0.16 * Math.abs(u) ** 2.4, z]; }), 0.2, 0.3, [0, 0, 1], { tone });
  f.sweep('dark', Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return [mid + u * 2.12, y + 0.21 + 0.17 * Math.abs(u) ** 2.4, z + 0.03]; }), 0.1, 0.4, [0, 0, 1], { tone: 0.9 });

  // a straw rope with paper strips
  f.tube('ochre', Array.from({ length: 11 }, (_, i) => { const u = i / 5 - 1; return [mid + u * 1.2, y - 0.62 - 0.16 * (1 - u * u), z + 0.05]; }), 0.035, 7, { tone: 0.9 });
  for (const u of [-0.66, -0.22, 0.22, 0.66]) f.within([mid + u * 1.2, y - 0.66 - 0.16 * (1 - u * u), z + 0.06], [0, 0, 0], () => f.slab('paint', [[0, 0], [-0.06, -0.1], [0, -0.1], [-0.06, -0.24], [0.05, -0.12], [0, -0.12], [0.06, 0]], 0.004, { tone: 1.1 }));
}

// one half of the yard: part 0 by the chapel, part 1 beyond the cut; g is the ground under it
export function graveyard(f, part, g = () => 0) {
  const { r } = f;
  const mine = (z) => (z > YARD.cut) === (part === 0);
  STONES.forEach(({ x, z, turn, kind, k }) => {
    if (!mine(z)) return;
    // set into the slope as deep as its lowest corner
    const [w, d] = PLOT[kind].map((v) => (v * k) / 2);
    const y = Math.min(...[[-w, -d], [w, -d], [-w, d], [w, d]].map(([a, b]) => g(x + a, z + b)));
    f.within([x, y, z], [0, turn, 0], () => grave(f, kind, k, Math.abs(x - lane(z)) < 6 || z > -24));
  });
  // the mounds, step on step, small pillars shoulder to shoulder on each
  for (const [x, z, q, n] of PILES) {
    if (!mine(z)) continue;
    const y0 = Math.min(...[[-q, -q], [q, -q], [-q, q], [q, q]].map(([a, b]) => g(x + a, z + b)));
    const up = Math.max(...[[-q, -q], [q, -q], [-q, q], [q, q]].map(([a, b]) => g(x + a, z + b))) - y0;
    const step = q / n;
    for (let s = 0; s < n; s++) {
      const [e, y] = [q - s * step, y0 + up + s * 0.44];
      f.block('stone', [x, (y0 - 0.3 + y + 0.14) / 2, z], [2 * e, y + 0.14 - y0 + 0.3, 2 * e], [0, 0, 0], { bevel: 0.03, tone: 0.7 + 0.06 * s });
      f.block('snow', [x, y + 0.155, z], [2 * e - 0.06, 0.04, 2 * e - 0.06], [0, 0, 0], { bevel: 0.015 });
      const m = Math.max(1, Math.floor((2 * e - 0.1) / 0.37));
      const spots = s === n - 1 ? [[0, 0]] : [];
      if (s < n - 1) for (let i = 0; i < m; i++) { const u = -e + step / 2 + (i * (2 * e - step)) / Math.max(1, m - 1); spots.push([u, e - step / 2], [u, -e + step / 2]); if (i > 0 && i < m - 1) spots.push([e - step / 2, u], [-e + step / 2, u]); }
      for (const [a, b] of spots) {
        const [h, t] = [0.3 + 0.16 * r() + (s === n - 1 ? 0.6 : 0), 0.6 + 0.45 * r()];
        f.within([x + a, y + 0.13, z + b + 0.11], [0, 0, 0], () => (f.slab('stone', [[0.11, 0], [0.11, h], [-0.11, h], [-0.11, 0]], 0.22, { tone: t }), f.within([0, h, -0.01], [0, 0, 0], () => f.slab('snow', [[0.1, 0], [0.06, 0.05], [-0.06, 0.05], [-0.1, 0]], 0.2, { tone: 1 }))));
      }
    }
  }
  if (part === 0) for (const [i, x] of KEEPERS.entries()) f.within([x, 0, -18.95], [0, Math.PI, 0], () => grave(f, 'jizo', 0.95 + 0.12 * (i % 3), true));
  for (const z of GATES) if (mine(z)) gate(f, z, g);
  RAILS.forEach(([path, style, state], i) => (i === 2) === (part === 1) && fence(f, path, style, state, g, true));
}
