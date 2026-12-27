// The small works of people that others are made with: caps of snow, bolts, wires, linings, chains, piers, tubes of light, and the snow over a roof; what stands along the ways is in street.js, what houses are made of in yama.js

import { STATES } from './forge.js';

export { fence, gateway, mast, pylon, guardrail, marker, signboard } from './street.js';
export { windowed, door, roofDeck, chimney, cabin } from './yama.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

// a small cap of snow on a post, ledge or beam
export const dab = (f, p, w, d, t, rot = [0, 0, 0]) => f.mantle(p, w, d, t, rot, { nu: Math.min(14, Math.max(4, Math.round(w / 0.3))), nv: Math.min(10, Math.max(4, Math.round(d / 0.3))), over: 0.012, sharp: 4, lump: 3 });
// a drift banked along the foot of something
export const drift = (f, p, w, d, h, turn = 0) => f.mantle([p[0], p[1], p[2]], w * 1.12, d * 1.2, h * 1.15, [0, turn, 0], { over: 0, soft: true, lump: 0.9, nu: Math.min(26, Math.max(8, Math.round(w / 0.45))), nv: 9 });
// a bolt head on a face
export const bolt = (f, p, dir, s = 0.018) => f.tube('iron', [p, add(p, dir, s * 0.7)], s, 6);
// a heap of broken boulders about p, s metres across, each sunk in the ground g(x, z)
export function heap(f, [x, z], s, g = () => 0) {
  const { r, jit } = f;
  for (const [a, d, k, tall] of [[0, 0, 1, 0.95], [0.6, 0.62, 0.62, 0.8], [2.5, 0.6, 0.7, 0.7], [4.1, 0.58, 0.55, 0.9], [5.3, 0.72, 0.4, 0.7], [1.6, 0.85, 0.3, 0.7], [3.3, 0.92, 0.26, 0.8]]) {
    const [px, pz, w] = [x + d * s * Math.cos(a), z + d * s * Math.sin(a), k * s];
    f.crag('rock', [px, g(px, pz) + 0.16 * w, pz], [w * (1.05 + jit(0.15)), w * tall, w * (0.85 + jit(0.12))], [jit(0.3), r() * TAU, jit(0.3)], { n: k > 0.5 ? 10 : 6, planes: 12 });
  }
}
// a wire hanging between two points
export function wire(f, p, q, sag, rad = 0.012, kind = 'iron') {
  const n = Math.max(6, Math.round(Math.hypot(...add(p, q, -1)) / 2.2));
  f.tube(kind, Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const m = lerp(p, q, t);
    return [m[0], m[1] - 4 * sag * t * (1 - t), m[2]];
  }), rad, 4, { cap: false });
}
// black rock behind a shaft's lining and across its foot, so no daylight gets in: h half its width, from y a down to b about the frame's middle
export function lightproof(f, h, a, b) {
  for (let s = 0; s < 4; s++) f.within([0, 0, 0], [0, (s * Math.PI) / 2, 0], () => f.block('void', [0, (a + b) / 2, h + 0.24], [2 * h + 0.6, a - b, 0.1], [0, 0, 0], { bevel: 0.002 }));
  f.block('void', [0, b, 0], [2 * h + 0.6, 0.1, 2 * h + 0.6], [0, 0, 0], { bevel: 0.002 });
}
// how a board or plate k of side s differs from the next, the same wherever it is built
const unlike = (s, k) => {
  const v = Math.sin(s * 127.1 + k * 311.7) * 43758.5453;
  return 2 * (v - Math.floor(v)) - 1;
};
// what lines a shaft's four walls, h half its width, from depth a to b under y 0: boards, or steel plates with bands; keep(depth) says how much of it is still there
export function cribbing(f, h, a, b, keep = () => 1) {
  for (let s = 0; s < 4; s++) f.within([0, 0, 0], [0, (s * Math.PI) / 2, 0], () => {
    for (let k = Math.max(0, Math.ceil((a - 0.1) / 0.31)); 0.1 + 0.31 * k < b; k++) {
      const [y, left] = [-0.1 - 0.31 * k, keep(0.1 + 0.31 * k)];
      if (left < 1 && f.r() > left) continue;
      const broken = left < 1 && f.r() < 0.4 ? 0.3 + 0.9 * f.r() : 0;
      f.plank('lining', [-h - 0.1, y, h + 0.06], [h + 0.1 - broken, y - 0.12 * broken, h + 0.06], 0.325, 0.12, { n: [0, 0, 1], tone: 0.9 * (1 + 0.2 * unlike(s, k)), bevel: 0.02, snapB: broken ? 0.8 : 0 });
    }
  });
}
export function plating(f, h, a, b, keep = () => 1) {
  const flat = [0, 0, 0];
  for (let s = 0; s < 4; s++) f.within(flat, [0, (s * Math.PI) / 2, 0], () => {
    for (let k = Math.max(0, Math.ceil((a - 0.75) / 0.86)); 0.75 + 0.86 * k < b; k++) for (const e of [-1, 1]) {
      const left = keep(0.75 + 0.86 * k);
      if (left < 1 && f.r() > left) continue;
      f.block('steel', [(e * h) / 2, -0.75 - 0.86 * k, h + 0.06], [h - 0.02, 0.84, 0.08], [0, 0, left < 1 ? 0.12 * f.jit(1) : 0], { bevel: 0.02, tone: 0.62 + 0.12 * unlike(s, 2 * k + (e > 0)) });
    }
    for (let k = Math.max(0, Math.ceil((a - 0.32) / 1.72)); 0.32 + 1.72 * k < b; k++) if (f.r() < 0.35 + keep(0.32 + 1.72 * k)) f.block('armour', [0, -0.32 - 1.72 * k, h + 0.03], [2 * h, 0.14, 0.12], flat, { bevel: 0.02, tone: 0.8 });
  });
}
// a chain of links from p to q
export function chain(f, p, q, size = 0.035) {
  const n = Math.max(2, Math.round(Math.hypot(...add(p, q, -1)) / (size * 1.7)));
  const d = unit(add(q, p, -1));
  for (let i = 0; i < n; i++) {
    const c = lerp(p, q, (i + 0.5) / n);
    f.along(c, d, () => f.within([0, 0, 0], [0, i % 2 ? Math.PI / 2 : 0, 0], () => f.tube('iron', Array.from({ length: 9 }, (_, k) => [0.45 * size * Math.cos((k / 8) * TAU), size * Math.sin((k / 8) * TAU), 0]), size * 0.14, 4, { cap: false })));
  }
}

// a stone pier of coursed blocks, h high, with a moulded cap; broken ones end ragged with their stones at the foot
export function pier(f, x, z, w, h, state = 'normal', cap = true) {
  const S = STATES[state];
  const { r, jit } = f;
  const broken = state === 'destroyed' && r() < 0.75;
  const top = broken ? h * (0.45 + 0.2 * r()) : h;
  const lean = [jit(S.lean * 0.5), jit(0.02), jit(S.lean * 0.5)];
  f.within([x, 0, z], lean, () => {
    f.block('stone', [0, 0.1, 0], [w + 0.2, 0.5, w + 0.2], [0, 0, 0], { wear: 0.02, bevel: 0.05 });
    let y = 0.35;
    for (let c = 0; y < top - 0.05; c++) {
      const s = Math.min(0.26 + 0.12 * r(), top - y);
      const cut = 0.38 + 0.24 * r();
      for (const [m, len] of [[-w / 2 + (w * cut) / 2, w * cut], [w / 2 - (w * (1 - cut)) / 2, w * (1 - cut)]]) {
        if (broken && y > top - 0.4 && r() < 0.45) continue;
        const p = c % 2 ? [m, y + s / 2, jit(0.006)] : [jit(0.006), y + s / 2, m];
        const size = c % 2 ? [len - 0.012, s - 0.012, w] : [w, s - 0.012, len - 0.012];
        f.block('stone', p, size, [0, jit(S.loose), 0], { wear: 0.012, bevel: 0.025 });
      }
      y += s;
    }
    if (broken) {
      dab(f, [0, y - 0.02, 0], w * 0.9, w * 0.9, 0.14 * S.snow);
      return;
    }
    if (!cap) return;
    f.block('stone', [0, y + 0.06, 0], [w + 0.14, 0.12, w + 0.14], [0, 0, 0], { wear: 0.008 });
    f.block('stone', [0, y + 0.19, 0], [w + 0.28, 0.14, w + 0.28], [0, 0, 0], { wear: 0.01, bevel: 0.045 });
    f.block('stone', [0, y + 0.42, 0], [w + 0.1, 0.32, w + 0.1], [0, 0, 0], { taper: 0.72, wear: 0.006, bevel: 0.02 });
    f.stone('stone', [0, y + 0.7, 0], [0.3, 0.32, 0.3], [0, 0, 0], { round: 1, rough: 0.03, n: 4 });
    f.mantle([0, y + 0.25, 0], w + 0.24, w + 0.24, 0.15 * S.snow, [0, 0, 0], { over: 0.03, sharp: 5, nu: 7, nv: 7, bare: (a, b) => (Math.hypot(a, b) < 0.13 ? 0.6 : 1) });
    dab(f, [0, y + 0.83, 0], 0.22, 0.22, 0.08 * S.snow);
    if (S.snow > 1) for (const k of [-1, 1]) f.icicles([-w / 2, y + 0.13, k * (w / 2 + 0.12)], [w / 2, y + 0.13, k * (w / 2 + 0.12)], 5, 0.35);
  });
  if (broken) for (let i = 0; i < 9; i++) f.block('stone', [x + jit(1.3), 0.08 + 0.05 * r(), z + jit(1.3)], [0.2 + 0.3 * r(), 0.18 + 0.12 * r(), 0.2 + 0.2 * r()], [jit(0.6), r() * 3, jit(0.6)], { wear: 0.03, bevel: 0.035 });
  drift(f, [x, -0.02, z], w * 2.6, w * 2.4, 0.2 + 0.16 * S.snow, jit(1));
}

// a fluorescent light: a steel channel l long with two bare tubes in it behind a wire guard, facing the frame's +z; dead ones stay dark
export function tubes(f, p, rot, l = 1.6, { colour = 'tube', power = 9, reach = 11, dead = false, guard = true, glow = 1, lamp = '', what = 'light', mark = true } = {}) {
  f.within(p, rot, () => {
    f.block('steel', [0, 0, 0.02], [l, 0.19, 0.07], [0, 0, 0], { bevel: 0.015 });
    for (const k of [-1, 1]) {
      f.tube(dead ? 'glow:dead' : `glow:${colour}${lamp}`, [[-l / 2 + 0.07, k * 0.045, 0.085], [l / 2 - 0.07, k * 0.045, 0.085]], 0.02, 8);
      f.block('iron', [k * (l / 2 - 0.035), 0, 0.08], [0.06, 0.18, 0.08], [0, 0, 0], { bevel: 0.012 });
      f.block('iron', [k * l * 0.3, 0, -0.05], [0.05, 0.1, 0.12], [0, 0, 0], { bevel: 0.008 });
    }
    if (guard) f.fine(() => {
      const n = Math.max(3, Math.round(l / 0.22));
      for (let i = 1; i < n; i++) f.tube('iron', [[-l / 2 + (i * l) / n, -0.09, 0.05], [-l / 2 + (i * l) / n, -0.07, 0.13], [-l / 2 + (i * l) / n, 0.07, 0.13], [-l / 2 + (i * l) / n, 0.09, 0.05]], 0.005, 4, { cap: false });
      for (const y of [-0.05, 0.05]) f.tube('iron', [[-l / 2 + 0.05, y, 0.135], [l / 2 - 0.05, y, 0.135]], 0.005, 4, { cap: false });
    });
    if (!dead && mark) f.mark('lamp', [0, 0, 0.4], { colour, power: power * Math.min(1.6, l), reach, halo: (0.5 + 0.45 * l) * glow, up: 0, ...(lamp && { lamp, what }) });
  });
}

// a solid w × h × d at p, its foot at y 0, cut back deep behind each doorway [x, wide, high] in the face toward +z
export function core(f, kind, [x, y, z], [w, h, d], ways, o = {}, deep = 1.12) {
  const cuts = [...new Set([-w / 2, w / 2, ...ways.flatMap(([u, a]) => [u - a / 2, u + a / 2])])].sort((a, b) => a - b);
  for (let i = 1; i < cuts.length; i++) {
    const [a, b] = [cuts[i - 1], cuts[i]];
    if (b - a < 0.01) continue;
    const way = ways.find(([u, wide]) => Math.abs((a + b) / 2 - u) < wide / 2);
    f.block(kind, [x + (a + b) / 2, y + h / 2, z - (way ? deep / 2 : 0)], [b - a, h, d - (way ? deep : 0)], [0, 0, 0], o);
    if (way && h - way[2] > 0.02) f.block(kind, [x + (a + b) / 2, y + (h + way[2]) / 2, z + d / 2 - deep / 2], [b - a, h - way[2], deep], [0, 0, 0], o);
  }
}

// snow lying over a gable roof from eave to eave: W along the ridge, each slope L long at angle a, the ridge at the frame's origin; bare(x, q) thins it, sag dips the ridge
export function roofSnow(f, W, a, L, thick, { bare = () => 1, sag = 0, from = -W / 2, to = W / 2, over = 0.12 } = {}) {
  const { r, lump } = f;
  const [sx, sz] = [r() * 60, r() * 60];
  const len = to - from;
  const nu = Math.min(64, Math.max(10, Math.round(len / 0.4)));
  const nv = Math.min(40, Math.max(14, Math.round((2 * L) / 0.36)));
  const run = (t) => {
    const s = 2 * t - 1;
    return Math.sign(s) * (1 - (1 - Math.abs(s)) ** 1.35);
  };
  const edge = (s) => Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 9));
  // how much lies there: it thins out before it comes to a hole, and over the hole there is none
  const holed = nu * nv > 0 && Array.from({ length: 200 }, (_, i) => bare(from + ((i % 20) + 0.5) * (len / 20), ((Math.floor(i / 20) + 0.5) / 5 - 1) * L)).some((b) => b < 0.5);
  const lies = (x, q) => {
    if (!holed) return 1;
    let sum = 0;
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) sum += bare(x + i * 0.32, q + j * 0.32);
    const m = Math.min(1, Math.max(0, (sum / 9 - 0.5) / 0.5));
    return bare(x, q) < 0.5 ? 0 : m * m * (3 - 2 * m);
  };
  const place = (u, v) => [(from + to) / 2 + run(u) * (len / 2 + over * 0.6), run(v) * (L + over)];
  const top = (u, v) => {
    const [s, t] = [run(u), run(v)];
    const wob = 0.09 * (lump(sx + s * len, sz + 7) - 0.5) * 2;
    const x = (from + to) / 2 + s * (len / 2 + over * 0.6);
    const q = t * (L + over + wob);
    const m = Math.sqrt(q * q + 0.09) - 0.12;
    const n = q / Math.sqrt(q * q + 0.16);
    const dip = sag * Math.max(0, 1 - ((2 * x) / W) ** 2);
    const e = edge(s) * edge(t);
    const b = lies(x, q);
    const k = 0.7 + 0.8 * (lump(sx + x * 0.9, sz + q * 0.9) - 0.35) + 0.22 * (lump(sx + x * 2.6, sz + 19 + q * 2.6) - 0.5);
    // it slides thicker toward the eave
    const d = b * e * thick * Math.max(0.3, k) * (0.8 + 0.4 * Math.abs(t)) - (1 - b) * 0.12 - (1 - e) * 0.06;
    return [x, -m * Math.sin(a) - dip * (1 - Math.abs(t) * 0.4) + d * Math.cos(a) * 1.06, q * Math.cos(a) + n * d * Math.sin(a)];
  };
  f.sheet('snow', top, nu, nv, { w: len, d: 2 * L, spread: 0.02, ...(holed && { skip: (u, v) => bare(...place(u, v)) < 0.5 }) });
  // its underside where it hangs over the eaves and the gables
  const on = (x, q) => [x, -(Math.sqrt(q * q + 0.09) - 0.12) * Math.sin(a) - sag * Math.max(0, 1 - ((2 * x) / W) ** 2) * (1 - 0.4 * Math.min(1, Math.abs(q) / L)) + 0.01, q * Math.cos(a)];
  const mid = (from + to) / 2;
  const band = (list, flip) => {
    let part = [];
    const end = () => (part.length > 1 && f.strip('snow', part.map((p) => p[flip ? 1 : 0]), part.map((p) => p[flip ? 0 : 1]), 0.8), (part = []));
    for (const [out, x, q] of list) bare(x, q) > 0.5 ? part.push([out, on(x, q)]) : end();
    end();
  };
  for (const k of [-1, 1]) {
    band(Array.from({ length: nu + 1 }, (_, i) => [top(i / nu, k > 0 ? 1 : 0), mid + run(i / nu) * (len / 2 - 0.2), k * (L - 0.3)]), k > 0);
    band(Array.from({ length: nv + 1 }, (_, j) => [top(k > 0 ? 1 : 0, j / nv), mid + k * (len / 2 - 0.2), run(j / nv) * (L - 0.3)]), k < 0);
  }
}

// where split logs lie stacked n long and rows high at p, turned by ry, between two posts on two bearers; the logs are drawn apart, as many as are left
export function firewood(f, p, ry, n, rows) {
  f.within(p, [0, ry, 0], () => {
    f.mark('wood', [0, 0, 0], { n, rows });
    for (const k of [-1, 1]) {
      f.plank('bark', [k * (n * 0.0875 + 0.06), -0.2, 0], [k * (n * 0.0875 + 0.08), rows * 0.15 + 0.2, 0], 0.07, 0.07, {});
      f.plank('bark', [-n * 0.0875 - 0.1, -0.03, k * 0.14], [n * 0.0875 + 0.1, -0.03, k * 0.14], 0.07, 0.05, {});
    }
  });
}

