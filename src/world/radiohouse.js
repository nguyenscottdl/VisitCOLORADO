// The radio station's own building: charred cedar boards on a concrete foot under leaning tin roofs, a wide window to the control room, a glazed loft with aerials on it, a dish on the roof

import { core, dab, door, drift, tubes, windowed, wire } from './works.js';
import { PLANS } from './homes.js';
import { SIGNAL } from './fronts.js';
import { fanBox, kanban, oilTank, shovel } from './yama.js';
import { NAMES } from './kanji.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const LARCH = [1.0, 0.78, 0.6];
const COAL = [0.8, 0.8, 0.82];
const TAR = [0.62, 0.62, 0.64];

// upright slats over a wall W wide from y0 up to top(x), holes [x, w, y0, y1] left open
function slats(f, W, y0, top, holes, tone, step = 0.27, kind = 'char') {
  const n = Math.round(W / step);
  for (let i = 0; i < n; i++) {
    const u = -W / 2 + ((i + 0.5) * W) / n;
    let runs = [[y0, top(u)]];
    for (const [x, w, a, b] of holes) if (Math.abs(u - x) < w / 2) runs = runs.flatMap(([p, q]) => [[p, Math.min(q, a)], [Math.max(p, b), q]].filter(([s, t]) => t - s > 0.03));
    const t = 1 + f.jit(0.13);
    for (const [a, b] of runs) f.plank(kind, [u, a, 0.02 + 0.014 * (i % 2)], [u, b, 0.02 + 0.014 * (i % 2)], W / n + (i % 2 ? 0.02 : -0.008), 0.035, { n: [0, 0, 1], bevel: 0.004, tone: tone.map((c) => c * t) });
  }
}

// a dish R wide looking along +z from its back, on a yoke
export function dish(f, R, { snow = 1 } = {}) {
  const bowl = (q) => 0.34 * R * (q / R) ** 2;
  for (const flip of [false, true]) f.sheet('paint', (u, v) => [R * v * Math.cos(u * TAU), R * v * Math.sin(u * TAU), bowl(R * v) - (flip ? 0.02 : 0)], 40, 9, { w: TAU * R, d: R, tone: flip ? 0.7 : 0.98, flip });
  f.tube('steel', Array.from({ length: 41 }, (_, i) => [R * Math.cos((i / 40) * TAU), R * Math.sin((i / 40) * TAU), bowl(R)]), 0.022, 6, { cap: false, tone: 1.5 });
  for (let i = 0; i < 10; i++) f.tube('steel', [0.12, 0.4, 0.7, 0.98].map((q) => [q * R * Math.cos((i / 10) * TAU), q * R * Math.sin((i / 10) * TAU), bowl(q * R) - 0.045 * (1.1 - q) * R - 0.02]), 0.018, 5, { cap: false, tone: 1.3 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; f.tube('steel', [[0.96 * R * Math.cos(a), 0.96 * R * Math.sin(a), bowl(R)], [0, 0, 0.86 * R]], 0.014, 6, { tone: 1.6 }); }
  f.tube('steel', [[0, 0, 0.74 * R], [0, 0, 0.8 * R], [0, 0, 0.98 * R]], [0.07, 0.05, 0.05], 12, { tone: 1.7 });
  f.tube('steel', [[0, 0, -0.42 * R], [0, 0, -0.02]], 0.12, 14, { tone: 1.1 });
  if (snow) f.within([0, -0.8 * R, bowl(0.8 * R) + 0.05], [0.55, 0, 0], () => f.mantle([0, 0, 0], 1.05 * R, 0.4 * R, 0.16 * snow, [0, 0, 0], { nu: 14, nv: 7, sharp: 2.2 }));
}
// a beam aerial l long along x on its boom, its rods shorter toward the end
export function yagi(f, l, n = 9) {
  f.tube('steel', [[-l / 2, 0, 0], [l / 2, 0, 0]], 0.018, 7, { tone: 1.6 });
  for (let i = 0; i < n; i++) f.tube('steel', [[-l / 2 + (i * l) / (n - 1), 0.015, -0.42 + i * 0.022], [-l / 2 + (i * l) / (n - 1), 0.015, 0.42 - i * 0.022]], 0.008, 5, { tone: 1.7 });
}

export function radioHouse(f, q) {
  const { w, d, door: at } = PLANS.signal;
  const { jit } = f;
  const colour = `window${q.n || ''}`;
  const [F, B] = [3.75, 2.85];
  const roofAt = (z) => mix(B, F, (z + d / 2) / d);
  // the loft at its left: across, deep, where its middle is, its foot and its two eaves
  const L = { w: 4.1, d: 3.9, x: -w / 2 + 2.05, z: -d / 2 + 2.35, y: 2.9, hi: 6.5, lo: 5.85 };
  const loftAt = (x) => mix(L.hi, L.lo, (x + L.w / 2) / L.w);
  const way = [at, 1.16, 0, 2.3];
  core(f, 'void', [0, 0, 0], [w - 0.24, B - 0.04, d - 0.24], [[way[0], way[1] + 0.02, way[3] - 0.05]]);
  for (let i = 0; i < 4; i++) { const [a, b] = [i, i + 1].map((k) => mix(-d / 2 + 0.12, d / 2 - 0.12, k / 4)); f.block('void', [0, (B - 0.05 + roofAt(a)) / 2, (a + b) / 2], [w - 0.24, roofAt(a) - B + 0.05, b - a], [0, 0, 0]); }
  f.block('void', [L.x, (L.y + L.lo) / 2 - 0.2, L.z], [L.w - 0.24, L.lo - L.y + 0.4, L.d - 0.24], [0, 0, 0]);
  // its foot
  for (const [x, z, a, b] of [[(at - 0.62 - w / 2) / 2, d / 2 - 0.02, at - 0.62 + w / 2, 0.3], [(at + 0.62 + w / 2) / 2, d / 2 - 0.02, w / 2 - at - 0.62, 0.3], [0, -d / 2 + 0.02, w, 0.3], [-w / 2 + 0.02, 0, 0.3, d - 0.3], [w / 2 - 0.02, 0, 0.3, d - 0.3]]) f.block('concrete', [x, 0.06, z], [a + 0.1, 0.72, b], [0, 0, 0], { bevel: 0.025, tone: 0.9 });

  const holes = SIGNAL;
  for (const [name, [p, ry, W, top]] of Object.entries({
    front: [[0, 0, d / 2], 0, w, () => F], back: [[0, 0, -d / 2], Math.PI, w, () => B], left: [[-w / 2, 0, 0], -Math.PI / 2, d, (u) => roofAt(u)], right: [[w / 2, 0, 0], Math.PI / 2, d, (u) => roofAt(-u)],
  })) f.within(p, [0, ry, 0], () => {
    slats(f, W, 0.4, top, [...holes[name], ...(name === 'front' ? [way] : [])], name === 'front' ? LARCH : COAL, 0.27, name === 'front' ? 'wood' : 'char');
    for (const [x, a, y0, y1] of holes[name]) {
      const n = Math.max(1, Math.round(a / 1.15));
      for (let i = 0; i < n; i++) windowed(f, [x - a / 2 + ((i + 0.5) * a) / n, (y0 + y1) / 2, 0.08], 0, a / n - 0.13, y1 - y0 - 0.14, { state: 'snowed', bars: [1, 1], kind: 'steel', hooded: name !== 'front', colour });
      if (name === 'front') f.mark('window', [x, 1.5, 0.8], { colour: 'window', door: q.n ?? 0 });
    }
    for (const k of [-1, 1]) f.plank('steel', [k * (W / 2 - 0.02), 0.38, 0.045], [k * (W / 2 - 0.02), top(k * W * 0.49), 0.045], 0.12, 0.06, { n: [0, 0, 1], tone: 0.8 });
  });
  // the loft: dark slats up to a band of glass all round it
  for (const [p, ry, W, top, ks] of [
    [[L.x, 0, L.z + L.d / 2], 0, L.w, (u) => loftAt(u)], [[L.x, 0, L.z - L.d / 2], Math.PI, L.w, (u) => loftAt(-u)], [[L.x - L.w / 2, 0, L.z], -Math.PI / 2, L.d, () => L.hi], [[L.x + L.w / 2, 0, L.z], Math.PI / 2, L.d, () => L.lo],
  ].map((q, i) => [...q, i === 3 ? [-0.5] : [-0.5, 0.5]])) f.within(p, [0, ry, 0], () => {
    // the side with the ladder has one pane less
    const pane = (W - 0.3) / 2;
    slats(f, W, 2.6, top, [[((ks.length - 2) * pane) / 2, ks.length * pane, 4.25, 5.6]], TAR);
    for (const k of ks) windowed(f, [k * pane, 4.925, 0.08], 0, pane - 0.13, 1.21, { state: 'snowed', bars: [1, 1], kind: 'steel', hooded: false, colour });
    for (const k of [-1, 1]) f.plank('steel', [k * (W / 2 - 0.02), 2.6, 0.045], [k * (W / 2 - 0.02), top(k * W * 0.49), 0.045], 0.12, 0.06, { n: [0, 0, 1], tone: 0.7 });
  });

  // the roofs: a deck, a timber edge and the snow on it
  const roof = (mid, rot, W, D, over) => f.within(mid, rot, () => {
    f.block('steel', [0, 0.02, 0], [W, 0.13, D], [0, 0, 0], { bevel: 0.015, tone: 0.7 });
    for (const k of [-1, 1]) {
      f.plank('wood', [-W / 2, 0.02, (k * D) / 2], [W / 2, 0.02, (k * D) / 2], 0.27, 0.05, { n: [0, 0, 1], tone: LARCH.map((c) => c * 0.8), seg: 6 });
      f.plank('wood', [(k * W) / 2, 0.02, -D / 2], [(k * W) / 2, 0.02, D / 2], 0.27, 0.05, { n: [1, 0, 0], tone: LARCH.map((c) => c * 0.8), seg: 4 });
    }
    for (let i = 0; i < Math.round(W / 0.8); i++) f.plank('dark', [-W / 2 + 0.4 + i * 0.8, -0.1, -D / 2 + 0.08], [-W / 2 + 0.4 + i * 0.8, -0.1, D / 2 - 0.08], 0.08, 0.12, { n: [1, 0, 0], tone: 1.1 });
    f.mantle([0, 0.08, 0], W + 0.1, D + 0.1, over, [0, 0, 0], { nu: Math.round(W * 2.4), nv: Math.round(D * 2.4), sharp: 7, over: 0.09, tone: [1, 1, 1] });
  });
  const lean = Math.atan2(F - B, d);
  roof([0.1, (F + B) / 2 + 0.12, 0.35], [-lean, 0, 0], w + 1.1, d / Math.cos(lean) + 1.7, 0.52);
  f.icicles([-w / 2 - 0.3, F + 0.05, d / 2 + 1.14], [w / 2 + 0.5, F + 0.05, d / 2 + 1.14], 26, 0.55);
  const tilt = Math.atan2(L.hi - L.lo, L.w);
  roof([L.x, (L.hi + L.lo) / 2 + 0.1, L.z], [0, 0, -tilt], L.w / Math.cos(tilt) + 0.9, L.d + 0.9, 0.48);

  // the way in: a deck, two posts and a small roof, a lamp, a door of steel
  f.within([0, 0, d / 2], [0, 0, 0], () => {
    door(f, [at, 0.05, 0.08], 0, 1.06, 2.15, 'normal', { kind: 'steel', tone: 0.9, leaf: 'metal', paint: q.paint ?? [0.72, 0.3, 0.2] });
    for (let i = 0; i < 9; i++) f.plank('wood', [-w / 2 + 0.1, 0.02, 0.24 + i * 0.21], [w / 2 - 0.1, 0.02, 0.24 + i * 0.21], 0.2, 0.05, { n: [0, 1, 0], seg: 3, tone: 0.72 + jit(0.08) });
    f.mantle([-3.2, 0.03, 1.15], 3.4, 1.7, 0.16, [0, 0, 0], { nu: 18, nv: 10, sharp: 2.4 });
    for (const x of [-w / 2 + 0.25, -1.5, w / 2 - 0.25]) f.tube('steel', [[x, -0.2, 0.98], [x, F + 0.12, 0.98]], 0.05, 9, { tone: 1 });
    tubes(f, [at, 2.66, 0.1], [0.35, 0, 0], 1.1, { colour: 'sodium', power: 5, reach: 9 });
    // a bench, a coil of cable and a drum of it under the window
    f.plank('wood', [-4.4, 0.46, 0.55], [-2.7, 0.46, 0.55], 0.36, 0.05, { tone: 0.95 });
    for (const x of [-4.15, -2.95]) f.block('concrete', [x, 0.23, 0.55], [0.22, 0.42, 0.3], [0, 0, 0], { bevel: 0.02 });
    f.within([-0.55, 0.42, 0.62], [0, 0.35, 0], () => {
      for (const k of [-1, 1]) f.tube('wood', [[k * 0.22, 0, 0], [k * 0.27, 0, 0]], 0.4, 24, { tone: 0.9, capTone: 0.9 });
      f.tube('rubber', [[-0.22, 0, 0], [0.22, 0, 0]], 0.29, 20, { tone: 1.6 });
    });
    oilTank(f, 4.4, 0.42, 0);
    fanBox(f, 0.6, 0.06, 0);
    shovel(f, [1.62, 0.05, 0.34], 0);
    // its name over the window
    f.within([-2.92, 3.02, 0.14], [0, 0, 0], () => kanban(f, NAMES.radio, 2.5, 0.52, { tone: [1.12, 1.12, 1.08], ink: [0.55, 0.05, 0.04] }));
  });

  // what stands on the roofs
  const up = (x, z) => [x, roofAt(z) + 0.16, z];
  f.within(up(3.1, -0.9), [0, 0, 0], () => {
    for (const [a, b] of [[-0.55, -0.5], [0.55, -0.5], [0, 0.6]]) f.tube('steel', [[a, -0.1, b], [0, 1.0, 0]], 0.04, 7, { tone: 1.1 });
    f.tube('steel', [[0, 0.95, 0], [0, 1.45, 0]], 0.075, 10, { tone: 1.2 });
    f.within([0, 1.55, 0.1], [-0.62, 0.55, 0, 'YXZ'], () => f.within([0, 0, 0.55], [0, 0, 0], () => dish(f, 1.45)));
  });
  f.within(up(0.35, -2.3), [0, 0, 0], () => { f.block('hull', [0, 0.32, 0], [1.1, 0.72, 0.8], [0, 0, 0], { bevel: 0.03, tone: 0.9 }); f.tube('void', [[0, 0.69, 0], [0, 0.7, 0]], 0.3, 20); dab(f, [0, 0.7, 0], 1, 0.7, 0.12); });
  for (const [x, l] of [[1.5, 3.4], [2.2, 2.6], [4.7, 4]]) f.tube('steel', [up(x, -3.1), [x, roofAt(-3.1) + 0.5, -3.1], [x + 0.03, roofAt(-3.1) + l, -3.1]], [0.03, 0.022, 0.007], 7, { tone: 1.6 });
  const top = [L.x - 0.6, mix(L.hi, L.lo, 0.35) + 0.1, L.z];
  f.within(top, [0, 0, 0], () => {
    f.tube('steel', [[0, 0, 0], [0, 3.1, 0]], [0.055, 0.04], 9, { tone: 1.4 });
    f.within([0.35, 1.5, 0], [0, 0.5, 0], () => yagi(f, 2.3));
    f.within([-0.1, 2.35, 0], [0, -0.9, 0.06], () => yagi(f, 1.8, 8));
    f.stone('glow:red', [0, 3.16, 0], [0.11, 0.14, 0.11], [0, 0, 0], { round: 1, rough: 0, n: 2 });
  });
  for (const [a, b] of [[1.6, 1.4], [1.6, -1.4], [-1.05, 1.5], [-1.05, -1.5]]) wire(f, [top[0], top[1] + 2.6, top[2]], [top[0] + a, loftAt(top[0] + a - L.x) + 0.16, top[2] + b], 0.02, 0.007, 'steel');
  // a ladder up to them, and the cables down the back wall in their tray
  f.within([L.x + L.w / 2 + 0.16, 0, L.z - 1.25], [0, 0, 0], () => {
    for (const k of [-1, 1]) f.tube('steel', [[0, 3.05, k * 0.2], [0, 6.3, k * 0.2]], 0.02, 6, { tone: 1.4 });
    for (let i = 0; i < 11; i++) f.tube('steel', [[0, 3.25 + i * 0.27, -0.2], [0, 3.25 + i * 0.27, 0.2]], 0.013, 6, { tone: 1.4 });
  });
  f.block('steel', [0.6, 1.7, -d / 2 - 0.09], [0.36, 2.5, 0.05], [0, 0, 0], { bevel: 0.01, tone: 1.1 });
  for (let i = 0; i < 5; i++) f.tube('rubber', [[0.48 + i * 0.06, 0.1, -d / 2 - 0.14], [0.48 + i * 0.06, 2.8, -d / 2 - 0.14], [0.48 + i * 0.06, 3.0, -d / 2 + 0.1]], 0.02, 6, { tone: i % 2 ? 1 : 2.4 });

  drift(f, [-1.2, -0.04, -d / 2 - 0.7], w * 0.8, 2.2, 0.8, jit(0.05));
  drift(f, [-w / 2 - 0.65, -0.04, 0.4], d * 0.8, 1.7, 0.7, Math.PI / 2 + jit(0.06));
  drift(f, [w / 2 + 0.6, -0.04, -0.8], d * 0.7, 1.6, 0.5, Math.PI / 2 + jit(0.06));
}
