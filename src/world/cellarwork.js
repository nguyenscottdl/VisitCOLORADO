// The cellar under the lake house, built: a small hole dug in dirt and half fallen in, steep broken stairs, the old mine's lift set in its back wall, and the trapdoor's leaves

import { CELLAR, SHAFT } from './sites.js';
import { chain, dab, lightproof } from './works.js';
import { noise } from './cave.js';

const { x0, x1, z0, z1, floor: LOW, stair, posts } = CELLAR;
const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const SIDE = stair.w / 2;
const mix = (a, b, t) => a + (b - a) * t;
const ring = (rad, n = 24) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);
const EARTH = [1, 0.96, 0.9];

// a wall of dug dirt from a to b, [x, z] each, its face to the left of the way; it starts at height low
function dug(f, a, b, bank = 1, low = LOW) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dz);
  const [nx, nz] = [dz / l, -dx / l];
  const H = -low + 0.02;
  const nu = Math.max(3, Math.round(l / 0.17));
  const face = (u, v) => {
    const [x, y, z] = [mix(a[0], b[0], u), low - 0.05 + v * H, mix(a[1], b[1], u)];
    // spade cuts, lumps, and a bank of what has crumbled along its foot
    const cut = 0.05 * Math.abs(Math.sin(y * 7.5 + 2.6 * noise(x / 0.7, y / 0.9, z / 0.7)));
    const out = 0.2 * noise(x / 0.9, y / 0.7, z / 0.9) + 0.09 * noise(x / 0.24, y / 0.2 + 7, z / 0.24) + cut + 0.34 * bank * Math.max(0, 1 - v * (3.4 + 3 * noise(x, 3, z))) ** 1.6;
    return [x + nx * out, y, z + nz * out];
  };
  f.sheet('dirt', face, nu, 24, { w: l, d: H, tone: EARTH, spread: 0, shade: (u, v) => (0.72 + 0.5 * noise(u * l * 2.2, v * 9, 4)) * (v > 0.86 ? 0.66 : 1) });
  const { r, jit } = f;
  // stones in it, and roots hanging out of its top
  for (let i = 0; i < l * 4.5; i++) {
    const p = face(0.03 + 0.94 * r(), 0.06 + 0.86 * r());
    const s = 0.06 + 0.2 * r() ** 2;
    f.stone('rock', p, [s, s * 0.7, s * 0.8], [r() * 3, r() * 3, 0], { n: 2, round: 0.5, rough: 0.12, tone: [0.95, 0.86, 0.76] });
  }
  f.fine(() => {
    for (let i = 0; i < l * 5; i++) {
      const p = face(0.03 + 0.94 * r(), 0.8 + 0.18 * r());
      const long = 0.15 + 0.6 * r() ** 2;
      const [kx, kz] = [nx * 0.07 + jit(0.1), nz * 0.07 + jit(0.1)];
      f.tube('bark', [p, [p[0] + kx, p[1] - long * 0.35, p[2] + kz], [p[0] + kx * 1.3 + jit(0.05), p[1] - long, p[2] + kz * 1.2]], [0.012, 0.007, 0.002], 5, { cap: false, tone: 1.1 });
    }
  });
}

// jars, tins and boxes on two boards along the left wall
function shelves(f) {
  const { r, jit } = f;
  const x = x0 + 0.42;
  const [a, b] = [-0.8, 0.9];
  for (const z of [a + 0.1, (a + b) / 2, b - 0.1]) for (const k of [-1, 1]) f.plank('dark', [x + k * 0.16, LOW, z], [x + k * 0.16, LOW + 1.75, z], 0.06, 0.05, { n: [1, 0, 0], tone: 1 });
  for (const y of [0.35, 0.95]) for (const k of [-1, 1]) f.plank('dark', [x + k * 0.09, LOW + y, a], [x + k * 0.09, LOW + y + jit(0.02), b], 0.17, 0.03, { tone: 1.25, snap: 0.08 });
  // the top one has come down at one end
  for (const k of [-1, 1]) f.plank('dark', [x + k * 0.09, LOW + 1.6, a], [x + k * 0.09 + 0.06, LOW + 1.02, b + 0.1], 0.17, 0.03, { tone: 1.2, snapB: 0.4 });
  f.fine(() => {
    for (const y of [0.35, 0.95]) for (let z = a + 0.12; z < b - 0.1; z += 0.13 + 0.2 * r()) {
      const [p, q] = [LOW + y + 0.016, x + jit(0.08)];
      const k = r();
      if (k < 0.45) (f.tube('china', [[q, p, z], [q, p + 0.13, z], [q, p + 0.16, z]], [0.05, 0.05, 0.034], 9, { tone: [0.8 + r(), 1.1, 0.7 + 0.5 * r()] }), f.tube('rust', [[q, p + 0.16, z], [q, p + 0.18, z]], 0.038, 9));
      else if (k < 0.75) f.tube('steel', [[q, p, z], [q, p + 0.11, z]], 0.045, 9, { tone: [1.1, 0.8, 0.7] });
      else f.block('dark', [q, p + 0.07, z], [0.2, 0.14, 0.12], [0, jit(0.3), 0], { tone: 1.4, bevel: 0.006 });
    }
  });
}

// the room itself, in the house's metres; lamp hangs one burning
export function cellar(f, { lamp }) {
  const { r, jit } = f;
  dug(f, [x0, z0], [x0, z1]);
  dug(f, [x0, z1], [x1, z1]);
  dug(f, [x1, z1], [x1, z0]);
  // the back wall, and the hole in it the lift stands in
  const h = SHAFT.w / 2;
  const [l0, l1, back] = [SHAFT.x - h - 0.12, SHAFT.x + h + 0.12, SHAFT.z - h - 0.2];
  const HEAD = LOW + 2.86;
  dug(f, [x1, z0], [l1, z0], 0.4);
  dug(f, [l0, z0], [x0, z0], 0.4);
  dug(f, [l1, z0 + 0.06], [l0, z0 + 0.06], 0, HEAD);
  dug(f, [l1 + 0.12, z0], [l1 + 0.12, back], 0);
  dug(f, [l1 + 0.12, back], [l0 - 0.12, back], 0);
  dug(f, [l0 - 0.12, back], [l0 - 0.12, z0], 0);
  // rock behind all of it, so nothing outside shows where two walls do not meet
  const round = [[x0, z1], [x1, z1], [x1, z0], [l1 + 0.12, z0], [l1 + 0.12, back], [l0 - 0.12, back], [l0 - 0.12, z0], [x0, z0]];
  for (const [i, a] of round.entries()) {
    const b = round[(i + 1) % round.length];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    f.block('void', [(a[0] + b[0]) / 2 - uz * 0.14, (LOW - 0.3) / 2, (a[1] + b[1]) / 2 + ux * 0.14], [l + 0.36, 0.3 - LOW, 0.08], [0, -Math.atan2(uz, ux), 0], { bevel: 0.002 });
  }
  // the frame that holds it open, its head split under the load, a prop jammed beside it
  for (const x of [l0, l1]) f.plank('log', [x, LOW - 0.02, z0 + 0.06], [x + jit(0.02), HEAD + 0.02, z0 + 0.06], 0.26, 0.24, { n: [0, 0, 1], tone: 0.62, bevel: 0.03 });
  f.plank('log', [l0 - 0.22, HEAD + 0.12, z0 + 0.08], [SHAFT.x + 0.35, HEAD + 0.05, z0 + 0.08], 0.27, 0.25, { n: [0, 0, 1], tone: 0.6, bevel: 0.03, snapB: 0.6 });
  f.plank('log', [SHAFT.x + 0.2, HEAD + 0.04, z0 + 0.1], [l1 + 0.24, HEAD + 0.13, z0 + 0.08], 0.26, 0.24, { n: [0, 0, 1], tone: 0.58, bevel: 0.03, snapA: 0.6 });
  f.plank('log', [l1 + 0.42, LOW, z0 + 0.42], [l1 + 0.05, HEAD - 0.02, z0 + 0.16], 0.15, 0.14, { n: [0, 0, 1], tone: 0.75 });
  // the trodden floor
  const [w, d] = [x1 - x0, z1 - z0];
  f.sheet('dirt', (u, v) => {
    const [x, z] = [x0 + u * w, z0 + v * d];
    return [x, LOW - 0.035 + 0.05 * noise(x / 0.6, 5, z / 0.6), z];
  }, 40, 36, { w, d, tone: EARTH, spread: 0, shade: (u, v) => 0.62 + 0.4 * noise(u * 9, 2, v * 11) });
  // water standing in it, seeping from under the fallen wall and off the lift
  for (const [px, pz, a, b, k] of [[-0.35, 0.95, 0.95, 0.6, 0.3], [-1.05, -1.25, 0.8, 0.42, 2], [0.45, -1.2, 0.45, 0.35, 5]]) f.sheet('puddle', (u, v) => {
    const t = u * TAU;
    const q = v * (1 + 0.24 * Math.sin(t * 2 + k) + 0.13 * Math.sin(t * 5 + 2 * k));
    return [px + a * q * Math.cos(t), LOW + 0.006, pz + b * q * Math.sin(t)];
  }, 30, 3, { w: 1, d: 1, flip: true, spread: 0 });
  // posts on flat stones, caps along them, joists across, the ones over the stairs cut short
  for (const [x, z] of posts) {
    const lean = jit(0.025);
    f.stone('rock', [x, LOW + 0.01, z], [0.42, 0.12, 0.4], [0, r() * 3, 0], { n: 3, round: 0.4, rough: 0.08 });
    f.plank('log', [x, LOW + 0.03, z], [x + lean, -0.38, z + jit(0.02)], 0.19, 0.19, { n: [0, 0, 1], tone: 0.62 * (1 + jit(0.2)), bevel: 0.03 });
    for (const k of [-1, 1]) f.plank('log', [x, -0.95, z + k * 0.06], [x, -0.44, z + k * 0.52], 0.1, 0.09, { n: [1, 0, 0], tone: 0.6 });
  }
  const [px0, px1] = [posts[2][0], posts[0][0]];
  f.plank('log', [px1, -0.28, z0 + 0.3], [px1, -0.28, z1 - 0.1], 0.2, 0.2, { tone: 0.58, bevel: 0.03 });
  // the other beam has broken where its post went, and hangs into the room over the fallen wall
  f.plank('log', [px0, -0.28, z0 + 0.3], [px0, -0.3, 0.95], 0.2, 0.2, { tone: 0.58, bevel: 0.03, snapB: 0.7 });
  f.plank('log', [px0 + 0.05, -0.62, 0.9], [px0 - 0.35, LOW + 1.25, 2.15], 0.2, 0.2, { tone: 0.55, bevel: 0.03, snapA: 0.7 });
  f.plank('log', [px0 + 0.5, LOW + 0.1, 0.75], [px0 - 0.5, LOW + 0.62, 1.75], 0.19, 0.18, { n: [0, 1, 0], tone: 0.62, bevel: 0.03, snapA: 0.7 });
  // where the wall has come in: earth and stones up to the joists, boards and roots in it
  f.sheet('dirt', (u, v) => {
    const [x, z] = [x0 - 0.15 + u * 1.75, z1 + 0.15 - v * 1.85];
    const k = Math.max(0, 1 - Math.hypot(u * 1.02, v * 0.98)) ** 1.15;
    return [x, LOW - 0.06 + 2.5 * k * (0.78 + 0.45 * noise(x / 0.4, 2, z / 0.4)) + 0.05 * noise(x / 0.12, 8, z / 0.12), z];
  }, 26, 26, { w: 1.75, d: 1.85, tone: EARTH, spread: 0, shade: (u, v) => 0.5 + 0.6 * noise(u * 9, 6, v * 9) });
  for (let i = 0; i < 34; i++) {
    const [u, v] = [r() ** 1.2, r() ** 1.2];
    const k = Math.max(0, 1 - Math.hypot(u, v)) ** 1.15;
    const s = 0.09 + 0.26 * r() ** 2;
    f.stone('rock', [x0 - 0.1 + u * 1.9, LOW + 0.02 + 2.3 * k, z1 + 0.1 - v * 1.95], [s, s * 0.7, s * 0.8], [r() * 3, r() * 3, 0], { n: 2, round: 0.4, rough: 0.12, tone: [0.95, 0.86, 0.76] });
  }
  for (const [a, b] of [[[-2.3, LOW + 1.7, 1.1], [-1.2, LOW + 0.1, 1.2]], [[-1.9, LOW + 1.5, 1.9], [-0.9, LOW + 0.12, 1.55]], [[-2.4, LOW + 0.9, 0.75], [-1.5, LOW + 0.3, 2.1]]]) f.plank('dark', a, b, 0.22, 0.035, { snap: 0.7, tone: 1.1 });
  for (let z = z0 + 0.2; z < z1; z += 0.5) {
    const cut = z > stair.top - stair.mouth - 0.06 && z < stair.top + 0.06;
    for (const [a, b] of cut ? [[x0 - 0.1, stair.x - SIDE - 0.06], [stair.x + SIDE + 0.06, x1 + 0.1]] : [[x0 - 0.1, x1 + 0.1]]) f.plank('dark', [a, -0.06, z], [b, -0.06 + jit(0.015), z], 0.09, 0.2, { tone: 1 * (1 + jit(0.15)) });
  }
  for (const k of [-1, 1]) f.plank('dark', [stair.x + k * (SIDE + 0.03), -0.06, stair.top - stair.mouth - 0.08], [stair.x + k * (SIDE + 0.03), -0.06, stair.top + 0.08], 0.06, 0.22, { tone: 0.95 });
  for (const z of [stair.top - stair.mouth - 0.04, stair.top + 0.04]) f.plank('dark', [stair.x - SIDE - 0.06, -0.06, z], [stair.x + SIDE + 0.06, -0.06, z], 0.07, 0.22, { tone: 0.95 });
  for (const [a, b] of [[[x0, z0], [x0, z1]], [[x1, z0], [x1, z1]], [[x0, z0], [x1, z0]], [[x0, z1], [x1, z1]]]) f.plank('log', [a[0], -0.06, a[1]], [b[0], -0.06, b[1]], 0.3, 0.24, { tone: 0.5 });
  // boards shoring the dirt where it has come away, some of them split
  for (const [x, za, zb, n, k] of [[x1 - 0.2, -0.9, 1.9, 7, 1]]) for (let i = 0; i < n; i++) if (r() > 0.15) f.plank('dark', [x + jit(0.02), LOW + 0.2 + i * 0.27, za + 0.3 * r()], [x + jit(0.02), LOW + 0.2 + i * 0.27 + jit(0.04), zb - 0.4 * r()], 0.22, 0.035, { n: [-k, 0, 0], snap: 0.5, tone: 1.1 * (1 + jit(0.2)) });
  // the stairs: two strings, open treads worn in the middle, a rail to hold
  const run = stair.top - stair.foot;
  const n = Math.round((0.1 - LOW) / 0.235);
  for (const k of [-1, 1]) f.plank('dark', [stair.x + k * (SIDE - 0.03), LOW - 0.08, stair.foot - 0.04], [stair.x + k * (SIDE - 0.03), -0.02, stair.top - 0.02], 0.26, 0.06, { n: [k, 0, 0], tone: 1.15 });
  // some of its treads are gone, or half gone
  for (let i = 1; i < n; i++) if (i === 4) for (const [k, a] of [[-1, 0.42], [1, 0.3]]) f.plank('wood', [stair.x + k * (SIDE - 0.03), LOW + (i * (0.1 - LOW)) / n - 0.02, stair.foot + (i * run) / n], [stair.x + k * (SIDE - a), LOW + (i * (0.1 - LOW)) / n - 0.1, stair.foot + (i * run) / n + 0.03], 0.26, 0.042, { tone: 0.6, snapB: 0.7 });
  else f.plank('wood', [stair.x - SIDE + 0.03, LOW + (i * (0.1 - LOW)) / n - 0.02, stair.foot + (i * run) / n], [stair.x + SIDE - 0.03, LOW + (i * (0.1 - LOW)) / n - 0.02 + jit(0.01), stair.foot + (i * run) / n], 0.27, 0.042, { tone: 0.6 * (1 + jit(0.2)), bevel: 0.012 });
  const rail = (t) => [stair.x - SIDE - 0.02, LOW + 0.88 + t * (0.1 - LOW), stair.foot + t * run];
  f.plank('log', rail(0.25), rail(0.62), 0.07, 0.07, { n: [1, 0, 0], tone: 0.7, snapA: 0.8 });
  for (const t of [0.02, 0.31, 0.6]) f.plank('log', [rail(t)[0], LOW + t * (0.1 - LOW) - 0.1, rail(t)[2]], rail(t), 0.07, 0.07, { n: [1, 0, 0], tone: 0.65 });
  // the shaft: timber cribbing down into the dark, a collar round it, guide irons and rails
  f.within([SHAFT.x, LOW, SHAFT.z], FLAT, () => {
    for (let s = 0; s < 4; s++) f.within(FLAT, [0, (s * Math.PI) / 2, 0], () => {
      for (let y = -0.1; y > -7; y -= 0.31) f.plank('lining', [-h - 0.1, y, h + 0.06], [h + 0.1, y, h + 0.06], 0.325, 0.12, { n: [0, 0, 1], tone: 0.9 * (1 + jit(0.2)), bevel: 0.02 });
      f.plank('log', [-h - 0.22, 0.02, h + 0.12], [h + 0.22, 0.02, h + 0.12], 0.22, 0.12, { tone: 0.62 });
    });
    for (const k of [-1, 1]) f.plank('iron', [k * (h - 0.05), -LOW - 0.5, 0], [k * (h - 0.05), -7, 0], 0.1, 0.07, { n: [k, 0, 0], tone: 1.5 });
    lightproof(f, h, -0.12, -7.3);
    // iron props and chains across where the rock wants to come in
    for (const k of [-1, 1]) for (const z of [-0.95, 0.95]) f.plank('log', [k * (h + 0.05), -0.1, z], [k * (h + 0.05), -LOW - 0.1, z], 0.16, 0.14, { n: [k, 0, 0], tone: 0.55 });
    for (let y = 0.3; y < 3.3; y += 0.34) if (r() > 0.22) f.plank('lining', [-h - 0.05, y, -h - 0.02], [h + 0.05, y + jit(0.06), -h - 0.02], 0.27, 0.05, { n: [0, 0, 1], tone: 0.8 * (1 + jit(0.2)), snap: 0.2 });
    // the wheel its chain runs over, up between the joists
    f.tube('rust', ring(0.15, 16).map(([a, b]) => [a, -LOW - 0.2 + b, 0]), 0.028, 7, { cap: false, tone: 0.9 });
    f.tube('iron', [[0, -LOW - 0.2, -0.2], [0, -LOW - 0.2, 0.2]], 0.026, 8, { tone: 1.6 });
  });
  shelves(f);
  // split logs stacked under the stairs
  for (let row = 0; row < 4; row++) for (let i = 0; i < 6 - (row % 2); i++) f.tube('log', [[stair.x - 0.4 + jit(0.05), LOW + 0.09 + row * 0.15, 0.85 + (i + (row % 2) / 2) * 0.18], [stair.x + 0.4 + jit(0.05), LOW + 0.09 + row * 0.15, 0.85 + (i + (row % 2) / 2) * 0.18]], 0.085 + jit(0.012), 7, { tone: 0.8 * (1 + jit(0.25)), capTone: 1.7 });
  // a barrel with its staves sprung, a broken box, a coil of chain, a pick
  f.within([0.12, LOW, 2], [0, 0.4, 0.04], () => {
    for (let i = 0; i < 13; i++) {
      const t = (i / 13) * TAU;
      const [c, s, k] = [Math.cos(t), Math.sin(t), i > 9 ? 0.16 : 0];
      f.plank('dark', [0.24 * c, 0, 0.24 * s], [(0.27 + k) * c, i % 5 === 3 ? 0.5 : 0.82, (0.27 + k) * s], 0.115, 0.022, { n: [c, 0, s], tone: 1.1 * (1 + jit(0.2)), snapB: 0.4 });
    }
    for (const y of [0.14, 0.5]) f.tube('rust', ring(0.29, 20).map(([a, b]) => [a, y + 0.04 * a, b]), 0.014, 5, { cap: false });
  });
  f.within([-0.35, LOW, 2.02], [0, 0.3, 0], () => {
    for (const [x, z, a] of [[-0.2, 0, 0.1], [0.2, 0.02, -0.5]]) for (let i = 0; i < 3; i++) f.plank('dark', [x, 0.07 + i * 0.13, -0.2 + z], [x + a * 0.2, 0.07 + i * 0.13 + jit(0.03), 0.2 + z], 0.12, 0.018, { n: [1, 0, 0], tone: 1.2, snap: 0.3 });
    f.plank('dark', [-0.2, 0.02, 0], [0.2, 0.02, 0], 0.36, 0.02, { tone: 1 });
  });
  for (let i = 0; i < 4; i++) f.tube('iron', ring(0.17 - 0.015 * i, 16).map(([a, b]) => [0.95 + a, LOW + 0.03 + i * 0.035, -1.45 + b]), 0.02, 5, { cap: false, tone: 1.6 });
  f.plank('log', [x0 + 0.72, LOW, -1.2], [x0 + 0.3, LOW + 1.05, -1.45], 0.035, 0.035, { tone: 0.9 });
  f.tube('iron', [[x0 + 0.34, LOW + 0.86, -1.72], [x0 + 0.3, LOW + 1.04, -1.42], [x0 + 0.32, LOW + 0.9, -1.12]], [0.01, 0.032, 0.01], 6, { tone: 1.7 });
  // splinters and shards trodden into the floor
  f.fine(() => {
    for (let i = 0; i < 46; i++) {
      const [x, z] = [mix(x0 + 0.5, x1 - 0.4, r()), mix(z0 + 0.4, z1 - 0.3, r())];
      if (r() < 0.35) f.stone('china', [x, LOW + 0.012, z], [0.1, 0.025, 0.07], [0, r() * 3, 0], { n: 1, tone: 2.2 });
      else f.plank('dark', [x, LOW + 0.015, z], [x + jit(0.4), LOW + 0.03, z + jit(0.4)], 0.04 + 0.06 * r(), 0.014, { snap: 1, tone: 1.3 });
    }
  });
  // snow that has come down the open stairs
  dab(f, [stair.x + 0.05, LOW + 0.0, stair.foot - 0.18], 0.95, 0.6, 0.06);
  // one small lamp on the post nearest the stairs
  const [px, pz] = posts[0];
  f.tube('iron', [[px, -0.86, pz + 0.08], [px, -0.86, pz + 0.3], [px, -0.9, pz + 0.32]], 0.012, 6, { tone: 1.6 });
  f.within([px, -0.9, pz + 0.3], FLAT, () => lamp(f, { power: 0.9, reach: 4.6, cellar: true }));
}

// one leaf of the trapdoor, shut: hinged along its left edge, its top level with the floor
export function leaf(f) {
  const [w, l] = [SIDE - 0.006, stair.mouth - 0.02];
  for (let i = 0; i < 3; i++) f.plank('wood', [((i + 0.5) * w) / 3, -0.024, -l / 2], [((i + 0.5) * w) / 3, -0.024, l / 2], w / 3 + 0.004, 0.044, { tone: 0.56 * (1 + f.jit(0.14)) });
  for (const z of [-0.68, 0, 0.68]) f.plank('dark', [0.03, -0.066, z], [w - 0.02, -0.066, z], 0.11, 0.04, { tone: 1.1 });
  for (const z of [-0.68, 0.68]) f.plank('iron', [0, 0.004, z], [w * 0.78, 0.004, z], 0.055, 0.009, { tone: 1.8 });
  f.tube('iron', ring(0.055, 14).map(([a, b]) => [w - 0.1 + a, 0.008, b]), 0.008, 5, { cap: false, tone: 1.9 });
}
