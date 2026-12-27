// The cave under the lake: its ground, its rock and what stands about in it; metres from the middle of its near end, y 0 its floor there, +z toward the cathedral

import { CHURCH, churchSolids, churchDeck, candle } from './cathedral.js';
import { RAISED, STAIR, TREADS, downhill, hill, hillSolids, stairAt } from './hill.js';
import { LEFT, WAYS, boulders, leavings, leftSolids } from './leavings.js';
import { courtSolids } from './forecourt.js';
import { tubes, chain } from './works.js';
import { NAMES } from './kanji.js';
import { plaque } from './street.js';
import { LIFT } from './lift.js';
import { SHAFT as PIT } from './sites.js';
import { WAY, DOORS, TUNNELS, STANDS, STOPS, at, near, size, climbed } from './drifts.js';

export { TUNNELS, RAISED, STAIR, TREADS, LEFT, WAYS, boulders };

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const CAVE = { x: 0, z: 95, rx: 96, rz: 128, top: 118, foot: -9 };
// where daylight falls in: over the courtyard, and over the pit; each hole's middle, how wide it is and how far up it goes
export const SKIES = [
  { x: 21, z: 46, r: 11, up: 22 },
  { x: 0, z: CHURCH.z + CHURCH.pit.z, r: 9, up: 22 },
];
const SHAFT = { r: 1.75 };
// the way from the lift's tunnel to the portal
const PATH = [[3, -9], [2, 1], [3, 12], [1, 20], [0, 27], [0, 46], [0, 64], [0, 76]];

// smooth noise in 0..1 through space
function hash(i, j, k) {
  let n = (i * 374761393 + j * 668265263 + k * 1274126177) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, y, z) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t));
  const row = (b, c) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}

function pathGap(x, z) {
  let best = Infinity;
  for (let i = 1; i < PATH.length; i++) {
    const [[ax, az], [bx, bz]] = [PATH[i - 1], PATH[i]];
    const [dx, dz] = [bx - ax, bz - az];
    const t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}
// how far out (x, z) is, 0 in the middle to 1 at the wall
export const rim = (x, z) => Math.hypot((x - CAVE.x) / CAVE.rx, (z - CAVE.z) / CAVE.rz);
function bed(x, z) {
  const level = Math.max(1 - smooth(8, 24, Math.hypot(x, z)), 1 - smooth(2, 9, pathGap(x, z)), ...TUNNELS.map((t) => 0.9 * (1 - smooth(5, 14, Math.hypot(x - t.x, z - t.z)))));
  const lumps = 3.4 * (noise(x / 21, 3, z / 21) - 0.5) + 1.1 * (noise(x / 7, 9, z / 7) - 0.5);
  // the ground falls away on both sides of the cathedral's ridge
  const sunk = -8 * smooth(22, 58, Math.abs(x)) * smooth(44, 92, z);
  return lumps * (1 - 0.92 * level) + sunk + 17 * smooth(0.86, 1.03, rim(x, z)) ** 1.3;
}
// the ground, heaped up as rock over the first metres of each tunnel
function ground(x, z) {
  const g = bed(x, z);
  const q = near(x, z);
  if (!q || q.s < 0.3 || q.s > 36) return g;
  return Math.max(g, g + (8.6 + 2 * (noise(x / 5, 1, z / 5) - 0.5) - Math.max(0, g)) * smooth(0.3, 2.4, q.s) * (1 - smooth(4.2, 11.5, Math.abs(q.side))));
}
// the floor of a tunnel where near() found you
export function wayFloor({ t, s }) {
  t.y0 ??= bed(t.x, t.z);
  return t.y0 + climbed(t, s);
}
// whether near() found you inside a tunnel's walls
export const within = (q) => Boolean(q) && q.s > 0 && Math.abs(q.side) < size(q.t, q.s).hw + 1.2;
function footing(x, z) {
  const q = near(x, z);
  return within(q) ? mix(bed(x, z), wayFloor(q), smooth(0, 3, q.s)) : ground(x, z);
}
// where each lift's cage comes to rest, which way its open side faces, and how deep its shaft is
export const FEET = TUNNELS.map((t) => {
  const p = at(t, t.long);
  return { id: t.id, x: p.x, y: wayFloor({ t, s: t.long }), z: p.z, yaw: p.yaw + Math.PI, deep: t.id === 'tarn' ? LIFT.depth : 96 };
});
// (x, z) in a foot's own metres, +z out of its cage
export const toFoot = (q, x, z) => [(x - q.x) * Math.cos(q.yaw) - (z - q.z) * Math.sin(q.yaw), (x - q.x) * Math.sin(q.yaw) + (z - q.z) * Math.cos(q.yaw)];

// the ground for a walker, like a land's
export function caveLand() {
  const slopeOf = (x, z) => [(footing(x + 0.5, z) - footing(x - 0.5, z)), (footing(x, z + 0.5) - footing(x, z - 0.5))];
  return {
    below: true,
    size: 1200,
    edge: { x: 215, zMin: -95, zMax: 235 },
    path: PATH,
    lake: null,
    height: footing,
    // keeps you between a tunnel's walls, and inside the cave's
    hold(x, z) {
      const q = near(x, z);
      if (q && q.s > 1.2 && Math.abs(q.side) < 9) {
        const s = Math.min(q.s, q.t.long + 2);
        const { walk } = size(q.t, s);
        if (s === q.s && Math.abs(q.side) <= walk) return [x, z];
        const p = at(q.t, s);
        const side = Math.min(walk, Math.max(-walk, q.side));
        return [p.x + side * Math.cos(p.yaw), p.z - side * Math.sin(p.yaw)];
      }
      const k = Math.max(1, rim(x, z));
      return [CAVE.x + (x - CAVE.x) / k, CAVE.z + (z - CAVE.z) / k];
    },
    rim,
    mask: () => [0, 1, 0, 1],
    slope: (x, z) => Math.atan(Math.hypot(...slopeOf(x, z))),
    normal(x, z) {
      const [gx, gz] = slopeOf(x, z);
      const l = Math.hypot(gx, 1, gz);
      return [-gx / l, 1 / l, -gz / l];
    },
  };
}

// how high the built floors are at (x, z); -Infinity where there are none
export function caveDeck(x, z) {
  if (Math.abs(x) < STAIR.x && z > STAIR.z0 && z <= STAIR.z1) return stairAt(z);
  if (Math.abs(x) < RAISED.x && z > RAISED.z0 && z < RAISED.z1) return CHURCH.y + churchDeck(x, z - CHURCH.z);
  return -Infinity;
}

// everything down here you bump into, as turned blocks
export function caveSolids() {
  const out = churchSolids().map((b) => ({ ...b, z: b.z + CHURCH.z }));
  const add = (x, z, w, d, yaw = 0) => out.push({ x, z, w, d, yaw });
  out.push(...hillSolids(), ...leftSolids(), ...courtSolids());
  // each lift's frame, and the rock to both sides of each tunnel's mouth
  for (const q of FEET) {
    const [c, n] = [Math.cos(q.yaw), Math.sin(q.yaw)];
    for (const k of [-1, 1]) add(q.x + k * 1.75 * c, q.z - k * 1.75 * n, 0.35, 3.6, q.yaw);
    add(q.x - 1.75 * n, q.z - 1.75 * c, 3.6, 0.35, q.yaw);
  }
  for (const t of TUNNELS) for (const k of [-1, 1]) add(t.x + k * 6.1 * Math.cos(t.yaw) - 2 * Math.sin(t.yaw), t.z - k * 6.1 * Math.sin(t.yaw) - 2 * Math.cos(t.yaw), 7.6, 7, t.yaw);
  for (const t of TUNNELS) for (const [s, side, turn, , w, d] of STANDS[t.id]) {
    const p = at(t, s);
    add(p.x + side * Math.cos(p.yaw), p.z - side * Math.sin(p.yaw), w, d, p.yaw + turn);
  }
  // the walls the lab's doors stand in
  const lab = TUNNELS.find((t) => t.id === 'lab');
  for (const { s } of DOORS) for (const k of [-1, 1]) {
    const p = at(lab, s);
    const w = size(lab, s).hw + 0.4 - WAY.w / 2;
    const side = k * (WAY.w / 2 + w / 2);
    add(p.x + side * Math.cos(p.yaw), p.z - side * Math.sin(p.yaw), w, 0.3, p.yaw);
  }
  for (const t of TUNNELS) for (const [s, side, way] of STOPS[t.id]) {
    const p = at(t, s + 0.3 * way);
    add(p.x + side * Math.cos(p.yaw), p.z - side * Math.sin(p.yaw), 1.5, 0.9, p.yaw);
  }
  for (const [x, z, r] of spikes()) add(x, z, 1.5 * r, 1.5 * r);
  return out;
}

// the stalagmites: [x, z, radius, height], clear of the way and the tunnels
let spiked = null;
export function spikes() {
  if (spiked) return spiked;
  const out = [];
  for (let i = 0; out.length < 78 && i < 900; i++) {
    const [x, z] = [mix(-88, 88, hash(i, 1, 7)), mix(-26, 210, hash(i, 2, 7))];
    const k = rim(x, z);
    if (k > 0.93 || Math.hypot(x, z) < 11 || pathGap(x, z) < 6.5) continue;
    if (downhill(x, z, 5) < 1 || boulders().some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.5 * q[2] + 1.6) || LEFT.some((q) => Math.hypot(q[1] - x, q[2] - z) < 4.6)) continue;
    if (TUNNELS.some((t) => Math.hypot(x - t.x, z - t.z) < 12) || Math.hypot(x - CHURCH.clock.x, z - CHURCH.z - CHURCH.clock.z) < 14) continue;
    if (out.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3.5)) continue;
    const big = hash(i, 3, 7) ** 3;
    out.push([x, z, 0.5 + 1.7 * big, 1.6 + 11 * big + 2 * hash(i, 4, 7)]);
  }
  return (spiked = out);
}

// the rock shell at angle a, v from its foot (0) to the middle of the roof (1)
function shell(a, v) {
  const e = v * (Math.PI / 2);
  const k = Math.cos(e) ** 0.62;
  const p = [CAVE.x + CAVE.rx * k * Math.cos(a), CAVE.foot + (CAVE.top - CAVE.foot) * Math.sin(e) ** 1.08, CAVE.z + CAVE.rz * k * Math.sin(a)];
  const [ox, oy, oz] = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
  const ridge = 1 - Math.abs(2 * noise(p[0] / 17 + 5, p[1] / 34, p[2] / 17) - 1);
  const d = 15 * (noise(p[0] / 41, p[1] / 41 + 7, p[2] / 41) - 0.45) - 7 * ridge * ridge + 3.4 * (noise(p[0] / 8, p[1] / 11, p[2] / 8) - 0.5);
  return [p[0] + ox * d, p[1] + oy * d, p[2] + oz * d];
}
// the roof over (x, z): how high the shell is there
function roof(x, z) {
  const a = Math.atan2((z - CAVE.z) / CAVE.rz, (x - CAVE.x) / CAVE.rx);
  const want = Math.hypot(x - CAVE.x, z - CAVE.z);
  let [lo, hi] = [0.2, 1];
  for (let i = 0; i < 16; i++) {
    const m = (lo + hi) / 2;
    const p = shell(a, m);
    if (Math.hypot(p[0] - CAVE.x, p[2] - CAVE.z) > want) lo = m;
    else hi = m;
  }
  return shell(a, (lo + hi) / 2)[1];
}

// a spike of flowstone from p, h long, up or down, r thick at its root, bent and ringed
function spike(f, p, h, r, down, tone) {
  const { jit } = f;
  const [bx, bz] = [jit(0.05 * h), jit(0.05 * h)];
  const n = Math.max(6, Math.min(13, Math.round(h * 0.9)));
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [p[0] + bx * t * t, p[1] + (down ? -1 : 1) * h * t, p[2] + bz * t * t];
  });
  f.tube('cavern', pts, pts.map((_, i) => r * ((1 - i / n) ** 1.25 * 0.94 + (i === n ? 0.004 : 0.06)) * (1 + 0.16 * Math.sin(i * 2.4) + jit(0.1)) * (i === 0 ? 1.7 : i === 1 ? 1.2 : 1)), 9, { rough: 0.32, cap: false, tone });
}

// a timbered tunnel mouth in a heap of rock, rails running into it, its board above
function tunnel(f, t) {
  const { r, jit } = f;
  f.within([t.x, ground(t.x, t.z), t.z], [0, t.yaw, 0], () => {
    // the rock round it
    for (let i = 0; i < 9; i++) {
      const a = (i / 8) * Math.PI;
      f.crag('cavern', [Math.cos(a) * 6.8 + jit(0.4), Math.sin(a) * 6.9 + 0.4, -3 + jit(0.8)], [6 + 2 * r(), 5.4 + 1.6 * r(), 7], [jit(0.25), jit(1), jit(0.25)], { n: 8 });
    }
    for (const z of [1.2, 0, -1.3]) {
      const lean = jit(0.06);
      for (const k of [-1, 1]) f.plank('log', [k * 2.7, -0.2, z], [k * 2.35 + lean, 3.9, z], 0.34, 0.34, { n: [0, 0, 1], tone: 0.7 });
      f.plank('log', [-3 + lean, 4.05, z], [3 + lean, 4.05 + jit(0.1), z], 0.36, 0.36, { tone: 0.65 });
      for (const k of [-1, 1]) f.plank('log', [k * 2.45, 3, z], [k * 1.6, 3.9, z], 0.18, 0.18, { n: [0, 0, 1], tone: 0.7 });
    }
    for (let i = 0; i < 13; i++) f.plank('dark', [-2.8 + i * 0.47, 4.3, -1.7], [-2.8 + i * 0.47 + jit(0.05), 4.3, 1.6], 0.42, 0.06, { tone: 1.1, snapB: 0.5 * r() });
    // what was cleared out of it, heaped to both sides
    for (let i = 0; i < 22; i++) {
      const [y, k] = [1.3 * r() ** 1.5, i % 2 ? 1 : -1];
      const w = 0.6 + 0.9 * r();
      f.crag('cavern', [k * (3.9 + jit(0.8) + 0.4 * y), y + 0.1, 1.6 + 3.4 * r() * (1 - y / 2)], [w, w * 0.8, w], [jit(1), jit(3), jit(1)], { n: 5 });
    }
    // rails, sleepers and a board
    for (let i = 0; i < 9; i++) f.plank('dark', [-0.85, 0.03, 1.6 + i * 0.85], [0.85, 0.03 + jit(0.02), 1.6 + i * 0.85 + jit(0.06)], 0.22, 0.12, { tone: 0.9 });
    for (const k of [-1, 1]) f.plank('rust', [k * 0.42, 0.14, 1], [k * 0.42 + jit(0.05), 0.14, 8.8], 0.06, 0.11, { snapB: 0.6 });
    f.within([0, 4.85, 1.45], [0.06, 0, jit(0.05)], () => plaque(f, NAMES[t.name], 3.6, 1.05, { snow: 0 }));
    tubes(f, [0, 3.7, 1.45], [0.9, 0, 0], 1.3, { power: 10, reach: 16 });
  });
}

// an ore cart on its wheels, tipped by lean, with ore in it or what load() puts there
export function cart(f, p, yaw, lean = 0, load = null) {
  f.within(p, [0, yaw, lean], () => {
    f.sheet('rust', (u, v) => {
      const a = u * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const q = Math.max(Math.abs(c), Math.abs(s));
      const w = mix(0.42, 0.62, v);
      return [(c / q) * w, 0.42 + 0.75 * v, (s / q) * w * 1.5];
    }, 32, 4, { w: 4, d: 0.8, flip: true });
    f.sheet('rust', (u, v) => {
      const a = u * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const q = Math.max(Math.abs(c), Math.abs(s));
      const w = mix(0.4, 0.59, v);
      return [(c / q) * w, 0.45 + 0.72 * v, (s / q) * w * 1.5];
    }, 32, 4, { w: 4, d: 0.8, tone: 0.6 });
    f.block('iron', [0, 0.38, 0], [0.8, 0.12, 1.2], [0, 0, 0], { tone: 1.6 });
    for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) f.tube('iron', [[x - 0.05, 0.22, z], [x + 0.05, 0.22, z]], 0.2, 14, { tone: 1.7 });
    if (load) return load();
    for (let i = 0; i < 9; i++) f.crag('cavern', [f.jit(0.35), 0.95 + 0.2 * f.r(), f.jit(0.6)], [0.4, 0.35, 0.4], [f.jit(1), f.jit(3), 0], { n: 4 });
  });
}

// the cave itself
export function cavern(f) {
  const { r, jit } = f;
  const holes = SKIES;
  const at = (u, v) => shell(u * TAU, v);
  f.sheet('cavern', at, 210, 58, { w: 700, d: 150, spread: 0, flip: true, skip: (u, v) => {
    const p = at(u, v);
    if (v < 0.25) {
      const q = p[1] < 8 && near(p[0], p[2]);
      return Boolean(q) && q.s > 0 && Math.abs(q.side) < size(q.t, q.s).hw + 1.6;
    }
    return holes.some((h) => Math.hypot(p[0] - h.x, p[2] - h.z) < h.r);
  } });
  // the ground, open over the pit
  f.sheet('cavern', (u, v) => {
    const [x, z] = [mix(-104, 104, u), mix(-42, 230, v)];
    const built = Math.min(smooth(RAISED.x, RAISED.x - 3, Math.abs(x)), smooth(RAISED.z0, RAISED.z0 + 3, z), smooth(RAISED.z1, RAISED.z1 - 3, z));
    return [x, ground(x, z) - 3 * built, z];
  }, 104, 136, { w: 208, d: 272, spread: 0, skip: (u, v) => {
    const [x, z] = [mix(-104, 104, u), mix(-42, 230, v)];
    if (Math.hypot(x, z - CHURCH.z - CHURCH.pit.z) < CHURCH.pit.r + 2.6) return true;
    const q = near(x, z);
    return Boolean(q) && q.s > 0 && q.s < 4.6 && Math.abs(q.side) < 3;
  } });
  // up from each hole: rock closing in to the light
  for (const h of SKIES) {
    const y0 = roof(h.x, h.z);
    f.sheet('cavern', (u, v) => {
      const a = u * TAU;
      const q = mix(h.r + 2.5, h.r * 0.74, smooth(0, 0.7, v)) * (1 + 0.24 * (noise(Math.cos(a) * 2 + 9, v * 5, Math.sin(a) * 2 + h.x) - 0.5));
      return [h.x + q * Math.cos(a), y0 - 3 + (h.up + 3) * v, h.z + q * Math.sin(a)];
    }, 30, 12, { w: 40, d: h.up, loop: true, flip: true, spread: 0 });
    f.mark('sky', [h.x, y0 + h.up - 1, h.z], { r: h.r * 0.74, down: y0 + h.up });
  }
  // spikes hanging from the roof, thick where water has run longest, and those grown up under them
  for (let i = 0; i < 210; i++) {
    const [a, v] = [r() * TAU, 0.34 + 0.62 * r()];
    const p = shell(a, v);
    if (holes.some((h) => Math.hypot(p[0] - h.x, p[2] - h.z) < h.r + 3) || p[1] < 34) continue;
    const big = r() ** 2.4;
    const over = Math.abs(p[0]) < 30 && p[2] > 60 && p[2] < 178;
    const h = (3 + 26 * big) * (over ? 0.5 : 1);
    spike(f, [p[0], p[1] + 2, p[2]], h, 0.5 + 0.085 * h, true, 0.9);
    for (let k = 0; k < 3; k++) spike(f, [p[0] + jit(3.4), p[1] + 1.5, p[2] + jit(3.4)], h * (0.2 + 0.4 * r()), 0.25 + 0.04 * h, true, 0.85);
    if (big > 0.12 && i % 3 === 0) f.mark('drip', [p[0], p[1] + 2 - h, p[2]], {});
  }
  for (const [x, z, q, h] of spikes()) {
    spike(f, [x, ground(x, z) - 0.5, z], h, q, false, 1);
    for (let k = 0; k < 2; k++) {
      const [sx, sz] = [x + jit(1.6 * q + 0.5), z + jit(1.6 * q + 0.5)];
      spike(f, [sx, ground(sx, sz) - 0.4, sz], h * (0.2 + 0.35 * r()), q * 0.6, false, 0.95);
    }
  }
  // fallen rock along the walls
  for (let i = 0; i < 84; i++) {
    const a = r() * TAU;
    const k = 0.84 + 0.13 * r();
    const [x, z] = [CAVE.x + CAVE.rx * k * Math.cos(a), CAVE.z + CAVE.rz * k * Math.sin(a)];
    if (Math.hypot(x, z) < 9 || pathGap(x, z) < 5) continue;
    if (TUNNELS.some((t) => Math.hypot(x - t.x, z - t.z) < 8)) continue;
    const w = 3 + 6 * r() ** 2;
    f.crag('cavern', [x, ground(x, z) + 0.12 * w, z], [w, w * (0.6 + 0.4 * r()), w * 0.9], [jit(0.5), r() * TAU, jit(0.5)], { n: 9 });
  }
  hill(f, ground);
  leavings(f, ground);
  for (const t of TUNNELS) tunnel(f, t);
  // a signpost where the way bends, and candles left along it
  f.within([4.2, ground(4.2, 16), 16], [0, -0.5, 0], () => {
    f.plank('log', [0, -0.4, 0], [0.06, 2.5, 0.03], 0.15, 0.15, { n: [0, 0, 1], tone: 0.8 });
    for (const [y, k, l] of [[2.15, 0.12, 1.25], [1.75, -0.35, 1.0]]) f.within([0.04, y, 0.09], [0, k, jit(0.08)], () => f.slab('dark', [[-0.35, -0.13], [l - 0.2, -0.13], [l, 0], [l - 0.2, 0.13], [-0.35, 0.13]], 0.035, { tone: 1.4 }));
  });
  for (let i = 0; i < PATH.length - 4; i++)
    for (let q = 0; q < 2; q++) {
      const t = (q + 0.5) / 2;
      const [x, z] = [mix(PATH[i][0], PATH[i + 1][0], t) + (q ? 2.3 : -2.3) + jit(0.4), mix(PATH[i][1], PATH[i + 1][1], t)];
      f.crag('cavern', [x, ground(x, z) + 0.05, z], [0.9, 0.5, 0.8], [0, r() * 3, 0], { n: 5 });
      for (let c = 0; c < 5; c++) {
        const [cx, cz] = [x + jit(0.65), z + jit(0.6)];
        const on = Math.hypot(cx - x, cz - z) < 0.3;
        candle(f, [cx, ground(cx, cz) + (on ? 0.24 : -0.02), cz], 0.08 + 0.2 * r());
      }
    }
}

// how deep a shaft is lined, whole down to the first and in tatters to the second, metres
export const LINED = [26, 44];
// a shaft from the roof at y0 up to its top, timbered, with its guide ropes, and the landing under it; mouth is how wide the roof opens and rise how far up it narrows; lined: what its top is lined with, and where that starts from
export function shaft(f, { y0, mouth, top, rise = 11, lined }) {
  const { r, jit } = f;
  f.sheet('cavern', (u, v) => {
    const a = u * TAU;
    const q = mix(1.42 * mouth, SHAFT.r + 0.5, smooth(0, 1, v) ** 0.6) * (1 + 0.22 * (noise(Math.cos(a) * 2, v * 4, Math.sin(a) * 2) - 0.5));
    return [q * Math.cos(a), y0 - 0.27 * rise + 1.27 * rise * v, q * Math.sin(a)];
  }, 28, 9, { w: 20, d: 1.27 * rise, loop: true, flip: true, spread: 0 });
  f.sheet('cavern', (u, v) => {
    const a = u * TAU;
    const y = mix(y0 + 0.91 * rise, top, v);
    // a square hole hacked through rock
    const q = (SHAFT.r + 0.1) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.8 * (1 + 0.2 * noise(Math.cos(a) * 3, y / 1.3, Math.sin(a) * 3));
    return [q * Math.cos(a), y, q * Math.sin(a)];
  }, 28, Math.round((top - y0) / 0.9), { w: 12, d: top - y0, loop: true, flip: true, spread: 0 });
  const h = 1.42;
  f.within([0, lined.y, 0], [0, 0, 0], () => {
    lined.make(f, PIT.w / 2, 0.6, LINED[1], (d) => 1 - smooth(LINED[0], LINED[1], d));
    // the rails above run on as far
    for (const k of [-1, 1]) f.plank('iron', [k * (PIT.w / 2 - 0.05), -0.6, 0], [k * (PIT.w / 2 - 0.05), -LINED[1] - 3 * k, 0], 0.1, 0.07, { n: [k, 0, 0], tone: 1.5 });
  });
  for (let y = y0 + 0.55 * rise; y < lined.y - LINED[0]; y += 2.6) {
    for (let s = 0; s < 4; s++) f.within([0, y, 0], [0, (s * Math.PI) / 2, 0], () => f.plank('log', [-h - 0.25, 0, h + 0.06], [h + 0.25, jit(0.03), h + 0.06], 0.22, 0.2, { tone: 0.75 }));
    if (y + 2.6 < lined.y - LINED[0]) for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('log', [a * h, y, b * h], [a * h + jit(0.03), y + 2.6, b * h], 0.17, 0.17, { n: [0, 0, 1], tone: 0.7 });
    if (r() < 0.6) f.within([0, y + 0.2, 0], [0, Math.floor(r() * 4) * (Math.PI / 2), 0], () => {
      for (let i = 0; i < 6; i++) if (r() < 0.75) f.plank('dark', [-h, 0.2 + i * 0.38, h + 0.12], [h, 0.2 + i * 0.38 + jit(0.03), h + 0.12], 0.34, 0.05, { n: [0, 0, 1], tone: 1.1, snap: 0.2 });
    });
  }
  for (const [x, z] of [[-1.22, 0], [1.22, 0], [0.4, -1.24], [-0.4, -1.24]]) f.tube('iron', [[x, -0.1, z], [x, top / 2, z], [x, top, z]], 0.017, 5, { cap: false, tone: 1.8 });
  // the landing: a heavy frame round where the cage comes down, stops for it to rest on, a bell and a light
  for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('log', [a * 1.75, -0.4, b * 1.75], [a * 1.6, 4.6, b * 1.6], 0.32, 0.32, { n: [0, 0, 1], tone: 0.75 });
  for (let s = 0; s < 4; s++) f.within([0, 0, 0], [0, (s * Math.PI) / 2, 0], () => {
    f.plank('log', [-2.2, 4.6, 1.6], [2.2, 4.6, 1.6], 0.3, 0.3, { tone: 0.7 });
    if (s) {
      f.plank('dark', [-1.7, 1, 1.72], [1.7, 1, 1.72], 0.18, 0.07, { n: [0, 0, 1] });
      f.plank('log', [-1.68, 0.2, 1.7], [1.62, 4.4, 1.62], 0.16, 0.14, { n: [0, 0, 1], tone: 0.75 });
    }
  });
  for (const k of [-1, 1]) f.plank('log', [-1.7, -0.27, k * 0.8], [1.7, -0.27, k * 0.8], 0.3, 0.26, { tone: 0.6 });
  for (let i = 0; i < 9; i++) f.plank('dark', [-1.8, 0.0, 1.32 + i * 0.29], [1.8, 0.0 + jit(0.01), 1.32 + i * 0.29], 0.28, 0.06, { tone: 1.1, snapA: 0.1, snapB: 0.1 });
  f.within([1.6, 2.3, 1.85], [0, 0, 0], () => f.tube('copper', [[0, 0.3, 0], [0, 0.26, 0], [0, 0.1, 0], [0, 0, 0]], [0.03, 0.12, 0.15, 0.21], 14));
  chain(f, [1.6, 3.2, 1.85], [1.6, 2.6, 1.85], 0.03);
  tubes(f, [0, 4.35, 1.85], [0.9, 0, 0], 1.4, { power: 7, reach: 18 });
}
