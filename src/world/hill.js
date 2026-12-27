// The hill of rock the cathedral stands on, and the long stone steps up its front; in the cave's metres

import { CHURCH, candle } from './cathedral.js';
import { courses, archPts } from './halls.js';
import { noise } from './cave.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const H = CHURCH.y;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// its flat top, and how far its foot reaches out at the sides and in front
export const RAISED = { x: 26, z0: 64, z1: 176, side: 14, front: 35 };
export const STAIR = { x: 4.6, z0: 30, z1: 64, flights: 3, steps: 28, rest: 2.6 };
const COUNT = STAIR.flights * STAIR.steps;
const RUN = (STAIR.z1 - STAIR.z0 - (STAIR.flights - 1) * STAIR.rest) / COUNT;
const RISE = H / COUNT;
// the treads from the foot up: [where each starts, how deep it is, how high its top]; each flight ends in a rest
export const TREADS = [];
for (let i = 0, z = STAIR.z0; i < COUNT; i++) {
  const d = RUN + ((i + 1) % STAIR.steps === 0 && i < COUNT - 1 ? STAIR.rest : 0);
  TREADS.push([z, d, RISE * (i + 1)]);
  z += d;
}
// how high the stair is at z, as a slope you walk up
export function stairAt(z) {
  if (z <= STAIR.z0) return 0;
  let i = TREADS.length - 1;
  while (i && TREADS[i][0] > z) i--;
  return TREADS[i][2] - RISE * (1 - Math.min(1, (z - TREADS[i][0]) / RUN));
}
// how far down the hill (x, z) is: 0 on its top, 1 at its foot, that foot room metres further out
export function downhill(x, z, room = 0) {
  const dx = Math.max(Math.abs(x) - RAISED.x, 0) / (RAISED.side + room);
  const dz = z < RAISED.z0 ? (RAISED.z0 - z) / (RAISED.front + room) : Math.max(z - RAISED.z1, 0) / (RAISED.side + room);
  return Math.hypot(dx, dz);
}

// its slopes as blocks, open where the steps are
export function hillSolids() {
  const out = [];
  const { x: X, z0, z1, side, front } = RAISED;
  const wide = 0.92 * side + 0.7;
  for (const k of [-1, 1]) out.push({ x: k * (X - 0.7 + wide / 2), z: (z0 + z1) / 2, w: wide, d: z1 - z0, yaw: 0 });
  out.push({ x: 0, z: z1 - 0.7 + wide / 2, w: 2 * X, d: wide, yaw: 0 });
  const d = 2.4;
  for (let z = z0 + 0.7; z > z0 - 0.93 * front; z -= d) {
    const v = Math.min(1, Math.max(0, (z0 - z + d / 2) / front));
    const w = X + 0.94 * side * Math.sqrt(1 - v * v) - STAIR.x - 0.02;
    for (const k of [-1, 1]) out.push({ x: k * (STAIR.x + 0.02 + w / 2), z: z - d / 2, w, d, yaw: 0 });
  }
  return out;
}

// a square pier at the steps' edge, with a bowl of fire or a few candles on it
function pier(f, k, z, fire) {
  const { r, jit } = f;
  f.within([k * (STAIR.x + 0.68), stairAt(z), z], [jit(0.025), jit(0.05), jit(0.025)], () => {
    f.block('gothic', [0, -1.5, 0], [1.5, 3.6, 1.5], FLAT, { bevel: 0.09, wear: 0.03 });
    f.block('gothic', [0, 1.2, 0], [1.08, 1.9, 1.08], FLAT, { bevel: 0.06, wear: 0.02, tone: 1.05 });
    f.block('gothic', [0, 2.2, 0], [1.46, 0.3, 1.46], FLAT, { bevel: 0.1, wear: 0.03, tone: 1.15 });
    for (let s = 0; s < 4; s++) f.within(FLAT, [0, (s * Math.PI) / 2, 0], () => f.sweep('gothic', archPts(0.62, 1.35, 5).map(([x, y]) => [x, y + 0.45, 0.55]), 0.09, 0.1, [0, 0, 1], { tone: 1.15 }));
    if (!fire) return [0, 1, 2].forEach(() => candle(f, [jit(0.45), 2.34, jit(0.45)], 0.14 + 0.24 * r()));
    f.tube('iron', [[0, 2.33, 0], [0, 2.42, 0], [0, 2.46, 0], [0, 2.7, 0], [0, 2.86, 0]], [0.3, 0.26, 0.4, 0.6, 0.66], 16, { tone: 1.5 });
    for (let i = 0; i < 9; i++) f.stone('glow:ember', [jit(0.34), 2.88 + 0.12 * r(), jit(0.34)], [0.3, 0.22, 0.26], [r(), r() * 3, 0], { n: 2, rough: 0.3 });
    f.mark('fire', [0, 2.94, 0], { size: 0.95, wide: 0.56, wild: true });
  });
}

// the steps themselves: three flights of worn stones between broken walls
function steps(f) {
  const { r, jit } = f;
  for (const [z, d, y] of TREADS) {
    // three stones to a tread, their joints never over each other, some sunk or chipped
    const cut = [-STAIR.x, -1.6 + jit(0.9), 1.6 + jit(0.9), STAIR.x];
    for (let i = 0; i < 3; i++) {
      const [a, b] = [cut[i], cut[i + 1]];
      f.block('flag', [(a + b) / 2, y - 0.3 - 0.022 * r(), z + d / 2 + 0.03], [b - a + 0.01, 0.6, d + 0.14], [jit(0.006), jit(0.003), jit(0.005)], { bevel: 0.035, wear: 0.022, tone: 0.8 + jit(0.16) });
    }
  }
  const slope = Math.atan(RISE / RUN);
  const rests = TREADS.filter(([, d]) => d > 1).map(([z, d]) => z + d / 2 + 0.2);
  for (const k of [-1, 1]) {
    for (let z = STAIR.z0 + 0.65, i = 0; z < STAIR.z1 - 0.5; z += 1.24, i++) {
      if ([STAIR.z0 + 0.5, STAIR.z1 - 0.6, ...rests].some((q) => Math.abs(q - z) < 0.9)) continue;
      const whole = noise(i / 2.6, k * 7, 3) > 0.4;
      const [y, flat] = [stairAt(z), Math.abs(stairAt(z + 0.3) - stairAt(z - 0.3)) < 0.1];
      const top = y + (whole ? 0.6 : 0.1 + 0.4 * r());
      const low = Math.max(-0.9, y - 3.8);
      f.block('gothic', [k * (STAIR.x + 0.3), (top + low) / 2, z], [0.62, top - low, 1.25], [0, jit(0.01), 0], { bevel: 0.05, wear: whole ? 0.02 : 0.06, tone: 0.95 + jit(0.12) });
      if (whole) f.block('gothic', [k * (STAIR.x + 0.3), top + 0.13, z], [0.84, 0.24, flat ? 1.26 : 1.46], [flat ? 0 : -slope, 0, 0], { bevel: 0.06, wear: 0.02, tone: 1.15 });
      else f.block('gothic', [k * (STAIR.x - 0.35 - 0.4 * r()), y + 0.16, z + jit(0.3)], [0.4 + 0.2 * r(), 0.3, 0.42], [0.2 + jit(0.3), r() * 6, jit(0.3)], { bevel: 0.05, wear: 0.05 });
    }
    pier(f, k, STAIR.z0 + 0.5, true);
    pier(f, k, STAIR.z1 - 0.6, true);
    for (const z of rests) pier(f, k, z, false);
    // candles left at their ends
    TREADS.forEach(([z, , y], i) => {
      if (i % 5 !== 2) return;
      for (let c = 0; c < 3; c++) candle(f, [k * (STAIR.x - 0.42) + jit(0.24), y - 0.015, z + RUN / 2 + jit(0.09)], 0.09 + 0.2 * r());
    });
  }
}

// all of it: broken rock falling away round the top and down to the cave's floor ground(x, z), the paving, and the steps up the front
export function hill(f, ground) {
  const { r, jit } = f;
  const { x: X, z0, z1, side, front } = RAISED;
  // round the brink from the front's left corner: where, and which way is out
  const [w, d, turn] = [2 * X, z1 - z0, 5];
  const legs = [[[-X, z0], [1, 0], w, [0, -1]], [[X, z0], [0, 1], d, [1, 0]], [[X, z1], [-1, 0], w, [0, 1]], [[-X, z1], [0, -1], d, [-1, 0]]];
  const long = 2 * (w + d);
  const brink = (u) => {
    let q = (((u % 1) + 1) % 1) * long;
    const i = legs.findIndex(([, , l], k) => (q <= l || k === 3 ? true : ((q -= l), false)));
    const [p, on, l, n] = legs[i];
    const [near, other] = q < l / 2 ? [q, legs[(i + 3) % 4][3]] : [l - q, legs[(i + 1) % 4][3]];
    const k = 0.5 * (1 - smooth(0, turn, near));
    const o = [mix(n[0], other[0], k), mix(n[1], other[1], k)];
    const m = Math.hypot(...o);
    const [nx, nz] = [o[0] / m, o[1] / m];
    // the way down from it, longer in front
    const [ex, ez] = [nx * side, nz * (nz < 0 ? front : side)];
    const far = Math.hypot(ex, ez);
    return { x: p[0] + on[0] * q, z: p[1] + on[1] * q, nx: ex / far, nz: ez / far, far, fore: Math.max(0, -nz) ** 2 };
  };
  const face = (u, v) => {
    const b = brink(u);
    const low = ground(b.x + b.nx * b.far * v, b.z + b.nz * b.far * v) - 2;
    const ax = Math.abs(b.x);
    // it rises over the steps on both sides and runs under them
    const by = b.fore * smooth(STAIR.x + 7, STAIR.x + 1, ax);
    const under = b.fore * smooth(STAIR.x + 1.5, STAIR.x + 0.4, ax);
    const y = mix(H + 0.12, low, v ** mix(0.92, 1, b.fore)) + b.fore * Math.sin(Math.PI * Math.min(1, v * 1.02)) * (1 - by) * (0.6 + 3.4 * noise(b.x / 6, v * 6, 4)) - 2.6 * under * smooth(0, 0.05, v);
    // tall buttresses with clefts between them, ledges across, and a rough skin
    const cleft = 1 - Math.abs(2 * noise(b.x / 9 + 3, y / 26, b.z / 9) - 1);
    const lie = y * 0.62 + 2.4 * noise(b.x / 11, 2, b.z / 11);
    const ledge = 1.1 * ((lie % 1) + 1) % 1 - 0.5;
    const wild = smooth(0, 0.16, v) * (1 - 0.8 * by);
    const out = -1.2 * (1 - b.fore) + b.far * v ** mix(1.5, 1, b.fore) + wild * (3 * (noise(b.x / 8, y / 9, b.z / 8) - 0.35) - 3.2 * cleft ** 3 + ledge + 1.5 * (noise(b.x / 2.3, y / 2.1, b.z / 2.3) - 0.5));
    return [b.x + b.nx * out, y + 0.6 * smooth(0, 0.1, v) * (noise(b.x / 1.9, 7 + v * 14, b.z / 1.9) - 0.5), b.z + b.nz * out];
  };
  f.sheet('cavern', face, 330, 36, { w: long, d: 26, loop: true, flip: true, spread: 0, tone: 0.86, shade: (u, v) => 0.7 + 0.5 * noise(u * 70, v * 9, 5) });
  const steep = (b) => b.fore > 0.5;
  // boulders along the brink, in heaps with bare rock between them
  for (let q = 0; q < long; q += 0.8 + 1.2 * r()) {
    const b = brink(q / long);
    if (steep(b) && Math.abs(b.x) < STAIR.x + 2.6) continue;
    const heap = smooth(0.36, 0.66, noise(q / 6.5, 11, 3));
    if (r() > 0.18 + 0.82 * heap) continue;
    const s = (0.5 + 0.5 * r()) * (1 + 2.6 * heap * r() ** 1.4);
    const at = face(q / long, 0.012 + 0.045 * r());
    f.crag('cavern', [at[0], at[1] + 0.06 * s, at[2]], [s * (1 + 0.7 * r()), s * (0.45 + 0.6 * r()), s], [jit(0.4), r() * TAU, jit(0.4)], { n: 7, sharp: 60, planes: 14, tone: 0.9 });
  }
  // crags standing out of its slopes, thickest in front
  for (let q = 0; q < long; q += 1.5 + 1.6 * r()) {
    const b = brink(q / long);
    if (!steep(b) && r() < 0.5) continue;
    const v = steep(b) ? 0.06 + 0.9 * r() : 0.5 + 0.45 * r();
    const [k, h] = [1.8 + 3 * r(), 2 + 4.6 * r() ** 1.5];
    const [x, y, z] = face(q / long, v);
    if (steep(b) && Math.abs(x) < STAIR.x + 1.7 + 0.6 * k) continue;
    f.crag('cavern', [x, y + 0.12 * h, z], [k, h, k * 0.85], [0.16 * b.nz + jit(0.2), r() * TAU, -0.16 * b.nx + jit(0.2)], { n: 9, sharp: 64, planes: 16, tone: 0.92 });
    for (let c = 0; c < 2; c++) {
      const s = 0.5 + 0.9 * r();
      const at = face(q / long + jit(2.6) / long, Math.min(1, v + 0.05 * r()));
      if (steep(b) && Math.abs(at[0]) < STAIR.x + 1.5 + 0.6 * s) continue;
      f.crag('cavern', [at[0], at[1] - 0.05 * s, at[2]], [s * 1.2, s * 0.8, s], [jit(0.5), r() * TAU, jit(0.5)], { n: 5, sharp: 30 });
    }
  }
  // the clock tower's own rock, heaped against its foot
  const T = { x: CHURCH.clock.x, z: CHURCH.z + CHURCH.clock.z };
  for (const [ring, count, low, high] of [[7.6, 13, 5, 8.5], [10.4, 17, 2.6, 4.6], [13.4, 15, 1.1, 2.2]]) for (let i = 0; i < count; i++) {
    const a = ((i + 0.3 * r()) / count) * TAU;
    const q = ring + jit(0.6);
    const [x, z] = [T.x + q * Math.cos(a), T.z + q * Math.sin(a)];
    const h = mix(low, high, r());
    f.crag('cavern', [x, ground(x, z) + 0.2 * h, z], [0.75 * h + 1.6 * r(), h, 0.7 * h + 1.6 * r()], [-0.2 * Math.sin(a) + jit(0.16), r() * TAU, 0.2 * Math.cos(a) + jit(0.16)], { n: 9, sharp: 60, planes: 15, tone: 0.92 });
  }
  // the paving, open where the cathedral itself stands, on a dark bed that shuts its joints
  const l = z1 - z0 - 0.4;
  const under = (y) => {
    const lz = z1 - 0.4 - y - CHURCH.z;
    return lz > 1 && lz < 60 ? 15.2 : Math.abs(lz - CHURCH.pit.z) < 15 ? Math.sqrt(15.4 ** 2 - (lz - CHURCH.pit.z) ** 2) : 0;
  };
  f.within([0, H, z1 - 0.4], [-Math.PI / 2, 0, 0], () => courses(f, 'flag', l, [() => -X, () => X], [[0, under]], { step: 1.6, len: 2.2, stones: true, tone: 0.8 }));
  f.sheet('flag', (u, v) => [mix(-X, X, u), H - 0.07, mix(z0 + 0.3, z1 - 0.4, v)], 52, 111, { w: 2 * X, d: l, spread: 0, tone: 0.3, skip: (u, v) => Math.abs(mix(-X, X, u)) < under((1 - v) * l) - 1.6 });
  steps(f);
}
