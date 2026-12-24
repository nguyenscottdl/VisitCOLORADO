// Servers, screens, hoses and cables hauled to the cathedral and never carried in: on carts, on a hoist, in stacks and banks

import { chain } from './works.js';
import { ring } from './halls.js';
import { cart } from './cave.js';
import { rack, crt, keys } from './serverlab.js';

const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const CASES = [[0.58, 0.47, 0.3], [0.5, 0.43, 0.3], [0.4, 0.4, 0.36], [0.15, 0.16, 0.17], [0.42, 0.45, 0.36]];
const COLOURS = ['screen', 'log', 'screen', 'log', 'rack'];

// one computer standing at p, its front to +z: bays, slots, perhaps lamps still lit, perhaps its side off
export function pc(f, p, rot, { w = 0.24, h = 0.52, d = 0.54, lit = f.r() < 0.5, open = f.r() < 0.22 } = {}) {
  const { r } = f;
  const tone = CASES[Math.floor(r() * CASES.length)];
  const flat = w > h;
  f.within(p, rot, () => {
    f.block('hull', [0, h / 2, 0], [w, h, d], FLAT, { bevel: 0.012, tone });
    const [a, b] = flat ? [w * 0.24, 0] : [0, h * 0.27];
    const [bw, bh] = flat ? [w * 0.4, h * 0.6] : [w * 0.8, h * 0.3];
    f.within([a, h / 2 + b, d / 2 + 0.003], FLAT, () => {
      f.block('void', [0, 0, 0], [bw, bh, 0.012], FLAT, { bevel: 0.003 });
      for (const k of [-1, 1]) f.plank('steel', [-bw * 0.44, k * bh * 0.2, 0.008], [bw * 0.44, k * bh * 0.2, 0.008], 0.02, 0.01, { n: [0, 0, 1], face: true });
    });
    const [lw, lh] = flat ? [w * 0.36, h * 0.5] : [w * 0.76, h * 0.34];
    f.within([flat ? -w * 0.24 : 0, h / 2 - (flat ? 0 : h * 0.2), d / 2 + 0.004], FLAT, () => {
      const box = [[-lw / 2, -lh / 2], [lw / 2, -lh / 2], [lw / 2, lh / 2], [-lw / 2, lh / 2]];
      if (lit) f.pane('rack', box, 0, [Math.floor(r() * 40), Math.floor(r() * 40)]);
      else f.flat('void', box);
    });
    if (!open) return;
    // what is in it
    f.within(flat ? [0, h + 0.003, 0] : [w / 2 + 0.003, h / 2, 0], flat ? [-Math.PI / 2, 0, 0] : [0, Math.PI / 2, 0], () => {
      const [ow, oh] = flat ? [w * 0.86, d * 0.8] : [d * 0.84, h * 0.84];
      f.block('void', [0, 0, 0], [ow, oh, 0.008], FLAT, { bevel: 0.002 });
      f.block('hull', [-ow * 0.12, 0, 0.006], [ow * 0.6, oh * 0.8, 0.008], FLAT, { bevel: 0.002, tone: [0.03, 0.13, 0.06] });
      for (let i = 0; i < 4; i++) f.block(i % 2 ? 'steel' : 'copper', [-ow * 0.3 + i * ow * 0.13, oh * (0.2 - 0.13 * (i % 3)), 0.016], [0.03 + 0.03 * r(), 0.05, 0.02], FLAT, { bevel: 0.004 });
    });
  });
}
// flat computers one on another up to high, askew, and what stands on them: a screen, or nothing
export function pile(f, x, z, high, top = null) {
  const { r, jit } = f;
  let y = -0.03;
  while (y < high) {
    const h = 0.15 + 0.1 * r();
    pc(f, [x + jit(0.025), y, z + jit(0.03)], [0, jit(0.13), 0], { w: 0.52, h, d: 0.56 });
    y += h - 0.002;
  }
  if (top) crt(f, [x, y - 0.012, z - 0.08], jit(0.35), 0.86, top);
  return y;
}
// two poles and a head with two work lamps, lit or dead
export function tripod(f, lit) {
  for (let i = 0; i < 3; i++) f.tube('steel', [[0.52 * Math.cos(i * 2.0944), -0.14, 0.52 * Math.sin(i * 2.0944)], [0, 1.15, 0]], 0.02, 6, { tone: 1.1 });
  f.tube('steel', [[0, 1, 0], [0, 2.05, 0]], 0.024, 7, { tone: 1.2 });
  f.within([0, 2.08, 0], [0.25, 0.3, 0], () => {
    f.block('steel', [0, 0.02, 0], [0.62, 0.05, 0.05], FLAT, { bevel: 0.01 });
    for (const k of [-1, 1]) {
      f.block('armour', [k * 0.26, 0.14, 0.02], [0.4, 0.26, 0.14], FLAT, { bevel: 0.03, tone: 0.5 });
      f.block(lit && k > 0 ? 'glow:tube' : 'void', [k * 0.26, 0.14, 0.095], [0.33, 0.2, 0.012], FLAT, { bevel: 0.004 });
    }
  });
}
// a ribbed hose along points
export function hose(f, pts, rad = 0.07, tone = 0.8) {
  const out = [];
  const step = rad * 0.62;
  for (let i = 1; i < pts.length; i++) {
    const n = Math.max(1, Math.round(Math.hypot(...pts[i].map((v, c) => v - pts[i - 1][c])) / step));
    for (let k = 0; k < n; k++) out.push(pts[i - 1].map((v, c) => mix(v, pts[i][c], k / n)));
  }
  out.push(pts.at(-1));
  f.tube('rubber', out, out.map((_, i) => rad * (i % 2 ? 0.8 : 1)), 8, { cap: false, tone: tone * 3 });
}
// from the first of stops down to the floor, winding over it past the others, and up to the last: wild metres to its sides, over floor(x, z)
export function lead(stops, wild, floor, rad, seed) {
  const [a, b] = [stops[0], stops.at(-1)];
  const run = [0];
  for (let i = 1; i < stops.length; i++) run.push(run[i - 1] + Math.hypot(stops[i][0] - stops[i - 1][0], stops[i].at(-1) - stops[i - 1].at(-1)));
  const l = run.at(-1);
  const n = Math.max(14, Math.round(l * 5));
  let pts = Array.from({ length: n + 1 }, (_, i) => {
    const s = (i / n) * l;
    let k = 1;
    while (k < stops.length - 1 && run[k] < s) k++;
    const [p, q, t] = [stops[k - 1], stops[k], (s - run[k - 1]) / (run[k] - run[k - 1])];
    return [mix(p[0], q[0], t), mix(p.at(-1), q.at(-1), t)];
  });
  // round its turns
  for (let j = 0; j < 14; j++) pts = pts.map((p, i) => (i && i < n ? p.map((v, c) => 0.5 * v + 0.25 * (pts[i - 1][c] + pts[i + 1][c])) : p));
  const up = (p) => p[1] - floor(p[0], p[2]);
  return pts.map(([x, z], i) => {
    const s = (i / n) * l;
    const [p, q] = [pts[Math.max(0, i - 1)], pts[Math.min(n, i + 1)]];
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    // straight at its ends and where it turns through a door
    const free = wild * Math.min(1, 0.5 * s, 0.5 * (l - s), ...run.slice(1, -1).map((r) => 0.12 + 0.6 * Math.abs(s - r)));
    const side = free * (Math.sin(s * 1.1 + seed) + 0.6 * Math.sin(s * 2.3 + seed * 2.7));
    const on = 0.6 * free * Math.sin(s * 1.9 + seed * 1.3);
    const [px, pz] = [x - ((q[1] - p[1]) / d) * side + ((q[0] - p[0]) / d) * on, z + ((q[0] - p[0]) / d) * side + ((q[1] - p[1]) / d) * on];
    const lift = Math.max(...[[a, s], [b, l - s]].map(([e, far]) => up(e) * Math.max(0, 1 - far / Math.max(0.35, 0.55 * up(e))) ** 1.8));
    return [px, floor(px, pz) + Math.max(rad * 0.8, lift), pz];
  });
}

export const DUMP = {
  // an ore cart with a rack and a pile of computers roped on it
  haul(f) {
    cart(f, FLAT, 0, 0, () => {
      for (const z of [-0.5, 0, 0.5]) f.plank('dark', [-0.46, 0.6, z], [0.46, 0.6, z], 0.3, 0.05, { tone: 1.1 });
      rack(f, [0, 0.62, -0.34], [0, f.jit(0.06), 0], 1.42, { door: false, dead: false });
      f.within([0, 0.65, 0.42], FLAT, () => pile(f, 0, 0, 0.62, 'log'));
      for (const y of [1.12, 1.72]) f.tube('dark', [[-0.47, y - 0.14, -0.86], [0.47, y - 0.14, -0.86], [0.49, y, -0.3], [0.47, y - 0.03, 0.17], [-0.47, y - 0.03, 0.17], [-0.49, y, -0.3], [-0.47, y - 0.14, -0.86]], 0.014, 5, { cap: false, tone: 1.7 });
    });
    for (const k of [-1, 1]) f.plank('log', [k * 0.42, 0.06, 0.78], [k * 0.42 + 0.02, 0.02, 0.6], 0.2, 0.14, { tone: 0.9 });
  },
  // a tower of scaffold with a beam out over the way, a rack half way up on its chain
  hoist(f) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) f.tube('steel', [[x, -0.3, z], [x, 6.3, z]], 0.03, 8, { tone: 0.85 });
    for (const y of [0.35, 2, 3.8, 4.8, 5.7]) for (const k of [-1, 1]) (f.tube('steel', [[-1.15, y, k], [1.15, y, k]], 0.024, 7, { tone: 0.9 }), f.tube('steel', [[k, y + 0.05, -1.15], [k, y + 0.05, 1.15]], 0.024, 7, { tone: 0.9 }));
    for (const k of [-1, 1]) (f.tube('steel', [[-1, 0.4, k * 1.03], [1, 3.7, k * 1.03]], 0.022, 6), f.tube('steel', [[k * 1.03, 3.8, -1], [k * 1.03, 5.7, 1]], 0.022, 6));
    for (let i = 0; i < 8; i++) if (i !== 5) f.plank('dark', [-1.2 + f.jit(0.08), 3.9, -0.9 + i * 0.26], [1.2 + f.jit(0.08), 3.9, -0.9 + i * 0.26], 0.23, 0.045, { tone: 1.2 + f.jit(0.2) });
    for (const x of [0.4, 0.8]) f.plank('log', [x, -0.15, -1.75], [x, 4.6, -1.05], 0.06, 0.05, { n: [0, 0, 1], tone: 0.9 });
    for (let i = 0; i < 15; i++) f.tube('log', [[0.4, 0.12 + i * 0.3, -1.71 + i * 0.0442], [0.8, 0.12 + i * 0.3, -1.71 + i * 0.0442]], 0.018, 6);
    f.block('rust', [0, 5.86, 0.6], [0.16, 0.26, 4], FLAT, { bevel: 0.02, tone: 0.9 });
    f.tube('iron', [[-0.06, 5.55, 2.2], [0.06, 5.55, 2.2]], 0.17, 16, { tone: 1.5 });
    for (const k of [-1, 1]) f.block('steel', [k * 0.09, 5.64, 2.2], [0.03, 0.34, 0.12], FLAT, { bevel: 0.006 });
    chain(f, [0, 5.42, 2.2], [0, 3.98, 2.2], 0.045);
    f.tube('iron', ring(0.09, 12).map(([a, b]) => [a, 3.92 + b, 2.2]), 0.02, 6, { cap: false, tone: 1.6 });
    for (const x of [-0.38, 0.38]) for (const z of [-0.36, 0.36]) f.tube('dark', [[x, 3.2, 2.2 + z], [0, 3.86, 2.2]], 0.014, 5, { tone: 1.7 });
    rack(f, [0, 1.75, 2.2], [0.02, 0.05, 0.03], 1.5, { door: true, dead: false });
    // its winch, and the rope up over the beam
    f.block('steel', [-0.7, 4.12, 0.2], [0.5, 0.36, 0.5], FLAT, { bevel: 0.03, tone: 0.7 });
    f.tube('iron', [[-0.46, 4.2, 0.2], [-0.4, 4.2, 0.2], [0, 4.2, 0.2], [0.06, 4.2, 0.2]], [0.2, 0.12, 0.12, 0.2], 14, { tone: 1.5 });
    f.tube('dark', [[-0.2, 4.3, 0.24], [-0.06, 5.2, 1.5], [0, 5.71, 2.15]], 0.014, 5, { cap: false, tone: 1.7 });
    f.block('glow:red', [1, 6.34, 1], [0.08, 0.09, 0.08], FLAT, { bevel: 0.02 });
  },
  // piles of computers and screens on a pallet, a few more dropped beside it
  stacks(f) {
    const { r, jit } = f;
    for (let i = 0; i < 6; i++) f.plank('dark', [-1.05, 0.06, -0.62 + i * 0.25], [1.05, 0.06, -0.62 + i * 0.25], 0.2, 0.04, { tone: 1.1 + jit(0.15) });
    for (const x of [-0.9, 0, 0.9]) f.plank('log', [x, -0.02, -0.7], [x, -0.02, 0.7], 0.1, 0.12, { tone: 0.8 });
    f.within([0, 0.12, 0], FLAT, () => {
      const tall = [0.9, 0.35, 1.2, 0.5, 0.3, 0.75];
      for (let i = 0; i < 6; i++) pile(f, -0.68 + 0.68 * (i % 3), i < 3 ? -0.33 : 0.35, tall[i] * (0.8 + 0.4 * r()), i === 1 || r() < 0.55 ? COLOURS[Math.floor(r() * 5)] : null);
    });
    crt(f, [-0.75, -0.04, 1.02], 0.5 + jit(0.3), 0.8, 'screen');
    keys(f, [0.1, -0.03, 1.15], jit(0.6));
    pc(f, [0.75, 0.09, 1.02], [0, 0.4, Math.PI / 2], { open: true });
  },
  // racks side by side, crates of computers before them, a fan, hoses out of their feet
  bank(f) {
    const { r, jit } = f;
    for (let i = 0; i < 4; i++) rack(f, [-1.38 + i * 0.92, -0.02, -0.5], [i === 3 ? 0.06 : 0, jit(0.05), i === 0 ? 0.05 : 0], 1.7 + 0.6 * r(), { dead: i === 2, door: i === 0 });
    pile(f, -1.05, 0.62, 0.6, 'log');
    pile(f, 0.02, 0.78, 0.25, 'screen');
    pile(f, 0.62, 0.66, 0.95, 'screen');
    for (let i = 0; i < 3; i++) pc(f, [1.1 + 0.27 * i, -0.02, 0.62 + jit(0.06)], [0, jit(0.08), 0], { lit: i !== 1, open: i === 2 });
    keys(f, [-0.5, -0.01, 1.02], jit(0.5));
    // the fan, its cage bent
    f.within([-1.72, 0, 1.12], [0, 0.35, 0], () => {
      f.tube('iron', [[0, 0, 0], [0, 0.04, 0]], 0.2, 14, { tone: 1.5 });
      f.tube('steel', [[0, 0.02, 0], [0, 0.72, 0]], 0.022, 7);
      f.within([0, 0.72, 0.02], [0.1, 0, 0.12], () => {
        f.tube('armour', [[0, 0, -0.14], [0, 0, 0.02]], 0.075, 12, { tone: 0.6 });
        for (const [q, z] of [[0.3, 0], [0.3, 0.1], [0.2, 0.12], [0.1, 0.13]]) f.tube('steel', ring(q, 18).map(([a, b]) => [a, b, z]), 0.007, 4, { cap: false });
        for (let i = 0; i < 12; i++) f.tube('steel', [[0.02 * Math.cos(i * 0.5236), 0.02 * Math.sin(i * 0.5236), 0.135], [0.2 * Math.cos(i * 0.5236), 0.2 * Math.sin(i * 0.5236), 0.12], [0.3 * Math.cos(i * 0.5236), 0.3 * Math.sin(i * 0.5236), 0.1], [0.3 * Math.cos(i * 0.5236), 0.3 * Math.sin(i * 0.5236), 0]], 0.005, 4);
        for (let i = 0; i < 4; i++) f.within([0, 0, 0.04], [0, 0, i * 1.571], () => f.plank('steel', [0.03, 0, 0], [0.26, 0.03, 0.02], 0.13, 0.008, { n: [0.3, 0, 1], tone: 0.8 }));
      });
    });
  },
  worklight(f) {
    tripod(f, true);
    f.block('hull', [0.2, 0.1, -0.28], [0.36, 0.26, 0.3], [0, 0.3, 0], { bevel: 0.03, tone: [1.4, 0.9, 0.3] });
    f.tube('rubber', [[0, 1.98, -0.03], [0.06, 1.1, -0.1], [0.16, 0.45, -0.24], [0.2, 0.2, -0.28]], 0.014, 5, { cap: false });
  },
  // where the cables go into the church
  junction(f) {
    f.block('steel', [0, 0.16, 0], [0.62, 0.36, 0.44], FLAT, { bevel: 0.03, tone: 0.6 });
    f.block('hull', [0, 0.36, 0], [0.5, 0.05, 0.34], FLAT, { bevel: 0.01, tone: [1.4, 0.9, 0.3] });
    for (let i = 0; i < 5; i++) f.tube('iron', [[-0.22 + 0.11 * i, 0.14, -0.2], [-0.22 + 0.11 * i, 0.14, -0.27]], 0.045, 9, { tone: 1.4 });
  },
};
