// What lies about in the cave: rock come down in heaps, and the mine's and the expedition's gear left where it stopped; in the cave's metres

import { TUNNELS, near, size } from './drifts.js';
import { CHURCH, churchDeck } from './cathedral.js';
import { chain, wire } from './works.js';
import { ring } from './halls.js';
import { RAISED, downhill } from './hill.js';
import { cart, noise, rim } from './cave.js';
import { DUMP, hose, lead, tripod } from './dump.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const rnd = (i, k) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// the ways that stay clear: from each tunnel's mouth to the foot of the steps
export const WAYS = [
  [[3, -9], [2, 1], [3, 12], [1, 20], [0, 27], [0, 64], [0, 75]],
  [[-44, 9], [-30, 13], [-14, 16], [0, 19], [0, 27]],
  [[42, 7], [28, 12], [14, 16], [1, 19], [0, 27]],
  [[-63, 58], [-54, 49], [-44, 37], [-28, 26], [-10, 21], [0, 27]],
];
const gapTo = (x, z) => {
  let best = Infinity;
  for (const way of WAYS) for (let i = 1; i < way.length; i++) {
    const [[ax, az], [bx, bz]] = [way[i - 1], way[i]];
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
};

// what was left behind: [what, x, z, turned]; those past the hill's brink stand on the paving before the church
export const LEFT = [
  ['spur', -7.2, 3.5, 0], ['tipped', -10.9, 6.6, 0.5], ['generator', 9.6, 2.6, 0.4], ['lamps', 7.4, 6.8, -0.5], ['derrick', -20.5, 5.4, 0.3], ['crates', 11.8, -4.6, 0.7], ['crates', -13.2, -6.5, -0.4],
  ['barrels', 8.6, -9.4, 0.2], ['barrels', -17.4, 11, 1.1], ['reel', 7.6, 12.6, 0.5], ['reel', -12.2, 24.4, -0.8], ['scaffold', -17.6, 25.4, 0.15], ['tent', 18.6, 4.4, -0.35], ['camp', 19.4, -3.6, 0.3],
  ['bench', 14.2, 8.6, -0.9], ['timber', -19.4, -3.4, 0.9], ['timber', 23.4, 24, -0.3], ['pump', 10.8, 24.4, 0.5], ['sledge', -5.4, 24.6, 0.25], ['girder', 33.6, 21.6, 0.7], ['cairns', 24.6, 18.8, 0.2], ['survey', 6.4, 24.8, 0.3],
  ['crates', -29.6, 7.4, 0.2], ['barrels', -35.4, 17.4, -0.6], ['tipped', -38.4, 5.2, -1.1], ['reel', 33.4, 5, 0.9], ['crates', 36.8, 15, -0.5], ['crates', -51.4, 42, 0.8], ['timber', -39.4, 26.8, -0.75], ['generator', -26, 18.6, -0.3],
  // the servers on their way up: at the foot of the steps
  ['haul', 3.9, 23.2, 0.35], ['haul', -3.2, 28.2, 1.4], ['hoist', -9.6, 26.6, Math.PI / 2], ['scaffold', 8.9, 27.6, 0.04], ['stacks', 6.9, 21.3, 2.7], ['stacks', 13.2, 20.6, 3.4], ['worklight', 5.6, 26.5, -1.3], ['worklight', 10, 20.4, 3.4], ['generator', 15.8, 23.4, 0.9],
  // before the church
  ['bank', 6.9, 75.2, 3.02], ['bank', -6.9, 75.2, 3.28], ['stacks', 5.2, 70.6, 3.6], ['stacks', -5.4, 71.2, 2.7], ['worklight', 10.4, 73.3, 3.9], ['junction', 2.5, 80.4, 0], ['junction', -2.5, 80.4, 0],
  ['crates', 9.8, 69.2, 0.35], ['generator', -10.4, 71.4, 1.2], ['reel', -13.3, 70.4, 0.1], ['barrels', 18.6, 72.6, 0.3], ['scaffold', -14.4, 74.9, 0], ['tent', 20, 68.8, 0.5], ['bench', -19.6, 68, 0.5],
];
// how much ground each takes, across and along
const SIZE = { tipped: [1.7, 2.2], generator: [2.1, 1.2], lamps: [1.6, 1.2], derrick: [3, 3], crates: [2.5, 1.9], barrels: [2.2, 1.5], reel: [1.1, 1.6], scaffold: [3.4, 1.7], tent: [3.8, 2.9], camp: [2.8, 2.4], bench: [2.1, 1.5], timber: [1.7, 3.9], pump: [1.9, 1.3], sledge: [1.2, 2.7], girder: [1.3, 8.6], cairns: [3, 1], survey: [0.7, 0.7], spur: [1.5, 5.6], haul: [1.35, 2.1], hoist: [2.5, 2.9], stacks: [2.3, 2.5], bank: [3.9, 2.4], worklight: [1.1, 1.1], junction: [0.62, 0.44] };
const reach = ([what]) => 0.5 * Math.hypot(...SIZE[what]);

// a point of the n-th thing of a kind, at the foot of the steps or high before the church: [x, y, z] in the cave's metres, y over the ground at the thing's middle, given last
const floorAt = (x, z, ground) => (z > RAISED.z0 ? CHURCH.y + churchDeck(x, z - CHURCH.z) : ground(x, z));
const port = (what, n, high, [x, y, z]) => {
  const [, px, pz, yaw] = LEFT.filter((q) => q[0] === what && q[2] > 64 === high)[n];
  return [px + x * Math.cos(yaw) + z * Math.sin(yaw), y, pz - x * Math.sin(yaw) + z * Math.cos(yaw), [px, pz]];
};
// the cables and hoses between them: [where from, where to, what they pass, how wildly, how thick, whether ribbed], heights as port gives them
const GEN = [0.62, 0.95, 0.1];
export const LEADS = [
  [port('haul', 0, false, [0.1, 1.1, -0.8]), port('stacks', 0, false, [-0.66, 0.35, 0.3]), [], 0.5, 0.03],
  [port('haul', 0, false, [-0.2, 0.9, -0.8]), port('stacks', 0, false, [0.6, 0.3, 0.3]), [], 0.7, 0.055, true],
  [port('worklight', 0, false, [0.2, 0.16, -0.28]), port('stacks', 0, false, [0.6, 0.3, -0.3]), [], 0.5, 0.018],
  [port('worklight', 1, false, [0.2, 0.16, -0.28]), port('stacks', 0, false, [-0.6, 0.3, -0.3]), [], 0.4, 0.018],
  [port('stacks', 0, false, [0.1, 0.4, -0.3]), port('stacks', 1, false, [0.1, 0.4, -0.3]), [], 0.6, 0.04],
  [port('stacks', 1, false, [-0.6, 0.35, -0.3]), port('generator', 0, false, GEN), [], 0.5, 0.045],
  [port('stacks', 1, false, [-0.6, 0.45, -0.2]), port('generator', 0, false, [0.62, 0.85, -0.1]), [], 0.6, 0.03],
  [port('haul', 1, false, [0.1, 1.1, -0.8]), port('hoist', 0, false, [1, 0.4, 0.4]), [], 0.4, 0.025],
  ...[0, 1].flatMap((n) => {
    const k = n ? -1 : 1;
    const into = (i) => port('junction', n, true, [k * (0.22 - 0.11 * i), 0.14, -0.22]);
    const foot = (i, y = 0.12) => port('bank', n, true, [-1.38 + 0.92 * i, y, -0.14]);
    const past = (i) => [[k * (3.1 - 0.16 * i), 73.6 - 0.1 * i], [k * (2.3 - 0.13 * i), 77.4]];
    return [
      ...[0, 1, 2, 3].map((i) => [foot(i), into(i), past(i), 0.5, 0.05, i % 2 === 0]),
      [port('stacks', n, true, [0.6, 0.3, 0.3]), into(4), past(4), 0.6, 0.035],
      [port('stacks', n, true, [-0.6, 0.4, 0.3]), into(2), past(2.6), 0.7, 0.022],
      [port('stacks', n, true, [0.1, 0.4, 0.3]), foot(n ? 0 : 3, 0.3), [], 0.8, 0.028],
      [port('stacks', n, true, [-0.6, 0.25, 0.3]), foot(1, 0.25), [], 0.9, 0.055, true],
      // slack thrown down before the racks
      [foot(0, 0.2), foot(2, 0.2), [[k * 6.4, 72.6 - 0.3 * n]], 0.9, 0.035],
      [foot(1, 0.35), foot(3, 0.15), [[k * 4.6, 73.1]], 1, 0.045],
      [foot(2, 0.3), port('stacks', n, true, [0.6, 0.45, 0.35]), [[k * 7.4, 72.4]], 0.8, 0.075, true],
      [foot(3, 0.4), port('stacks', n, true, [0, 0.3, 0.35]), [[k * 4.2, 74.1]], 0.7, 0.075, true],
    ];
  }),
  [port('generator', 0, true, GEN), port('bank', 1, true, [1.38, 0.4, -0.14]), [], 0.5, 0.05],
  [port('generator', 0, true, [0.62, 0.85, -0.1]), port('stacks', 1, true, [0.6, 0.3, -0.3]), [], 0.6, 0.03],
  [port('worklight', 0, true, [0.2, 0.16, -0.28]), port('bank', 0, true, [-1.05, 0.2, 0.62]), [], 0.4, 0.018],
];
// what light they give: where above the ground, how far it reaches, its colour, and how it burns
export const GLIMS = [
  [[-1.5, 3.7, 27.2], 11, [0.62, 0.38, 0.16], 'waver'],
  [[4.6, 1.9, 27], 12, [0.6, 0.72, 0.8], 'fault'],
  [[7.3, 1.1, 20], 6.5, [0.2, 0.6, 0.5], 'screen'],
  [[13.4, 1.1, 19.2], 6, [0.55, 0.3, 0.12], 'screen'],
  [[-8.6, 6.5, 25.6], 9, [0.9, 0.1, 0.05], 'blink'],
  [[6.6, 1.4, 73], 8, [0.2, 0.6, 0.45], 'screen'],
  [[-6.6, 1.4, 73], 8, [0.6, 0.32, 0.12], 'screen'],
  [[9.6, 1.9, 72.6], 10, [0.45, 0.55, 0.6], 'fault'],
  // the computer by the door, and what the two great figures hold
  [[3.9, 1.8, 75.7], 6.5, [0.75, 0.46, 0.12], 'screen'],
  ...[-1, 1].map((k) => [[k * 7.4, 5.8, 64.2], 15, [0.85, 0.45, 0.17], 'waver']),
  // the braziers down its sides
  ...[-1, 1].flatMap((k) => [106, 124].map((z) => [[k * 20.8, 3, z], 13, [0.8, 0.42, 0.16], 'waver'])),
].map(([at, ...more]) => [[at[0], at[1] + (at[2] > RAISED.z0 ? CHURCH.y : 0), at[2]], ...more]);

// a road of logs to the foot of the steps, no two alike: [x, z, turned, half its length, how thick]
export const LOGWAY = [];
for (let i = 0, way = [[3, 12], [1, 20], [0, 27], [0, 29.5]], k = 1, s = 0; k < way.length; i++, s += 0.27 + 0.13 * rnd(i, 61)) {
  const [a, b] = [way[k - 1], way[k]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (s > l) {
    s -= l;
    k++;
  }
  if (k === way.length || rnd(i, 62) < 0.05) continue;
  const [p, q] = [way[k - 1], way[k]];
  const [dx, dz] = [(q[0] - p[0]) / Math.hypot(q[0] - p[0], q[1] - p[1]), (q[1] - p[1]) / Math.hypot(q[0] - p[0], q[1] - p[1])];
  const off = 0.5 * (rnd(i, 63) - 0.5);
  LOGWAY.push([p[0] + dx * s + dz * off, p[1] + dz * s - dx * off, Math.atan2(dx, dz) + 0.36 * (rnd(i, 64) - 0.5), 0.78 + 0.5 * rnd(i, 65), 0.075 + 0.06 * rnd(i, 66)]);
}
// whether a step at (x, z) lands on it
export const onLogs = (x, z) => LOGWAY.some(([a, b, yaw, h]) => Math.abs((x - a) * Math.sin(yaw) + (z - b) * Math.cos(yaw)) < 0.2 && Math.abs((x - a) * Math.cos(yaw) - (z - b) * Math.sin(yaw)) < h);

const inTunnel = (x, z, w) => {
  const q = near(x, z);
  return Boolean(q) && q.s > 0 && Math.abs(q.side) < size(q.t, q.s).hw + 1 + 0.6 * w;
};
// the rock: [x, z, wide, high, turned], every heap round one great block, clear of the ways and of what was left
let strewn = null;
export function boulders() {
  if (strewn) return strewn;
  const out = [];
  const clock = { x: CHURCH.clock.x, z: CHURCH.z + CHURCH.clock.z };
  const clear = (x, z, w) =>
    rim(x, z) < 0.92 && gapTo(x, z) > 1.7 + 0.62 * w && downhill(x, z, 1 + 0.6 * w) > 1 && Math.hypot(x, z) > 5 + 0.5 * w && Math.hypot(x - clock.x, z - clock.z) > 14 + 0.5 * w &&
    TUNNELS.every((t) => Math.hypot(x - t.x, z - t.z) > 6.5 + 0.6 * w) && !inTunnel(x, z, w) && LEFT.every((q) => Math.hypot(x - q[1], z - q[2]) > reach(q) + 0.6 * w + 0.2);
  let heaps = 0;
  for (let i = 0; i < 2600 && heaps < 190; i++) {
    // two of three where you walk, before the hill
    const [x, z] = i % 3 ? [mix(-66, 66, rnd(i, 1)), mix(-24, 62, rnd(i, 2))] : [mix(-90, 90, rnd(i, 1)), mix(-28, 212, rnd(i, 2))];
    const big = 1.6 + 5.2 * rnd(i, 3) ** 1.7;
    if (!clear(x, z, big) || out.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.5 * (q[2] + big) + 0.45)) continue;
    heaps++;
    out.push([x, z, big, big * (0.78 + 0.6 * rnd(i, 4)), TAU * rnd(i, 5)]);
    for (let j = 0; j < 3 + 4 * rnd(i, 6); j++) {
      const [a, s] = [TAU * rnd(i, 10 + j), (0.3 + 0.32 * rnd(i, 20 + j)) * big];
      const d = 0.46 * big + 0.42 * s + 0.4 * rnd(i, 30 + j);
      const [px, pz] = [x + d * Math.cos(a), z + d * Math.sin(a)];
      if (clear(px, pz, s)) out.push([px, pz, s, s * (0.55 + 0.5 * rnd(i, 40 + j)), TAU * rnd(i, 50 + j)]);
    }
  }
  return (strewn = out);
}

// what of it all stops you, as turned blocks
export function leftSolids() {
  const out = LEFT.map(([what, x, z, yaw]) => ({ x, z, w: SIZE[what][0], d: SIZE[what][1], yaw }));
  for (const [x, z, w, h, yaw] of boulders()) if (h > 0.55) out.push({ x, z, w: 0.8 * w, d: 0.72 * w, yaw });
  return out;
}

const box = (f, kind, x, y, z, w, h, d, o = {}) => f.block(kind, [x, y + h / 2, z], [w, h, d], o.rot ?? FLAT, { bevel: 0.012, ...o });
// a boarded crate on its floor, lidless when open
function crate(f, p, [w, h, d], yaw, open = false) {
  f.within(p, [0, yaw, 0], () => {
    const tone = 1.1 + f.jit(0.25);
    if (open) {
      for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) box(f, 'dark', a * (w / 2 - 0.03), 0, b * (d / 2 - 0.03), a ? 0.05 : w - 0.04, h, b ? 0.05 : d - 0.04, { tone });
      box(f, 'dark', 0, 0, 0, w - 0.05, h * 0.45, d - 0.05, { tone: 0.7 });
      for (let i = 0; i < 5; i++) f.block(['steel', 'copper', 'armour'][i % 3], [f.jit(0.3 * w), h * (0.5 + 0.03 * i), f.jit(0.3 * d)], [0.3, 0.16, 0.22], [f.jit(0.5), f.r() * 6, f.jit(0.5)], { bevel: 0.02, tone: 0.8 });
    } else box(f, 'dark', 0, 0, 0, w - 0.05, h, d - 0.05, { tone });
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) f.plank('log', [a * (w / 2 - 0.02), 0, b * (d / 2 - 0.02)], [a * (w / 2 - 0.02), h + 0.01, b * (d / 2 - 0.02)], 0.09, 0.07, { n: [0, 0, 1], tone: 0.8 });
      for (const y of [0.06, h - 0.05]) (f.plank('log', [-w / 2, y, a * d * 0.5], [w / 2, y, a * d * 0.5], 0.1, 0.035, { n: [0, 0, 1], tone: 0.85 }), f.plank('log', [a * w * 0.5, y, -d / 2], [a * w * 0.5, y, d / 2], 0.1, 0.035, { n: [1, 0, 0], tone: 0.85 }));
      f.plank('log', [-w / 2 + 0.05, 0.1, a * d * 0.5], [w / 2 - 0.05, h - 0.09, a * d * 0.5], 0.09, 0.03, { n: [0, 0, 1], tone: 0.8 });
    }
  });
}
// a steel drum from its foot up its own y
function drum(f, p, rot, kind = 'rust', tone = 0.9) {
  f.within(p, rot, () => {
    f.tube(kind, [0, 0.02, 0.28, 0.3, 0.32, 0.57, 0.59, 0.61, 0.86, 0.88].map((y) => [0, y, 0]), [0.27, 0.29, 0.285, 0.305, 0.285, 0.285, 0.305, 0.285, 0.29, 0.27], 18, { tone });
    f.tube('iron', [[0.14, 0.87, 0], [0.14, 0.9, 0]], 0.035, 8, { tone: 1.5 });
  });
}

// how each is built, its middle at the origin on level ground
const BUILD = {
  ...DUMP,
  spur(f) {
    // a short line of rail with two carts standing on it and a loader run up against its stop
    for (let z = -6; z < 6.2; z += 0.84) f.plank('dark', [-0.85, -0.02, z], [0.85, f.jit(0.015), z + f.jit(0.05)], 0.22, 0.14, { tone: 0.85 + f.jit(0.2) });
    for (const k of [-0.42, 0.42]) (f.plank('steel', [k, 0.13, -6.4], [k, 0.13, 6.4], 0.06, 0.04, { tone: 0.8 }), f.plank('rust', [k, 0.075, -6.4], [k, 0.075, 6.4], 0.024, 0.1, { tone: 0.8 }));
    cart(f, [0, 0.13, -1.9], 0.02);
    cart(f, [0, 0.13, -0.05], -0.02);
    chain(f, [0, 0.52, -1.25], [0, 0.52, -0.7], 0.02);
    f.within([0, 0.13, 2.6], FLAT, () => {
      for (const x of [-0.42, 0.42]) for (const z of [-0.5, 0.5]) f.tube('iron', [[x - 0.05, 0.2, z], [x + 0.05, 0.2, z]], 0.2, 14, { tone: 1.6 });
      f.block('ochre', [0, 0.5, 0], [0.92, 0.5, 1.5], FLAT, { bevel: 0.05, tone: 0.42 });
      f.block('ochre', [0.05, 0.95, -0.35], [0.7, 0.44, 0.7], FLAT, { bevel: 0.06, tone: 0.36 });
      // its bucket, up on two rockers
      for (const k of [-1, 1]) {
        f.tube('steel', [[k * 0.4, 0.62, 0.55], [k * 0.42, 1.0, 0.72], [k * 0.42, 1.12, 0.35], [k * 0.4, 0.95, 0.02]], 0.06, 8, { tone: 0.8 });
        f.plank('rust', [k * 0.4, 0.6, 0.55], [k * 0.4, 0.28, 1.05], 0.12, 0.05, { n: [1, 0, 0] });
      }
      f.sheet('rust', (u, v) => [mix(-0.5, 0.5, u), 0.18 + 0.52 * v ** 2, 0.95 + 0.62 * Math.sin(Math.PI * (0.08 + 0.72 * v))], 8, 10, { w: 1, d: 1.1, tone: 0.9 });
      f.sheet('rust', (u, v) => [mix(-0.5, 0.5, u), 0.18 + 0.52 * v ** 2, 0.93 + 0.62 * Math.sin(Math.PI * (0.08 + 0.72 * v))], 8, 10, { w: 1, d: 1.1, tone: 0.7, flip: true });
      f.block('steel', [0.72, 0.36, -0.1], [0.5, 0.06, 0.9], FLAT, { bevel: 0.01, tone: 0.7 });
      for (const z of [0.1, 0.24]) f.tube('steel', [[0.5, 0.7, z], [0.58, 1.3, z + f.jit(0.1)]], 0.016, 6, { tone: 1.2 });
      f.tube('rubber', [[0, 0.9, -0.6], [0.1, 1.05, -0.95], [0.45, 0.4, -1.25], [0.75, -0.09, -1.5], [1.1, -0.1, -2.4]], 0.045, 7, { cap: false });
    });
    for (const k of [-0.42, 0.42]) f.plank('rust', [k, 0.02, 4.9], [k, 0.62, 5.4], 0.08, 0.1, { n: [1, 0, 0] });
    f.plank('log', [-0.8, 0.62, 5.4], [0.8, 0.62, 5.4], 0.24, 0.24, { tone: 0.8 });
  },
  tipped(f) {
    f.within([0.25, 0.42, 0], FLAT, () => cart(f, FLAT, 0, 1.42));
    for (let i = 0; i < 12; i++) f.crag('cavern', [-0.5 - 0.7 * f.r(), 0.08, f.jit(0.9)], [0.3 + 0.35 * f.r(), 0.3, 0.32], [f.jit(1), f.jit(3), 0], { n: 4 });
  },
  generator(f) {
    for (const k of [-0.42, 0.42]) f.block('steel', [0, 0.05, k], [2, 0.16, 0.12], FLAT, { bevel: 0.02, tone: 0.7 });
    box(f, 'iron', -0.35, 0.12, 0, 0.95, 0.6, 0.62, { tone: 1.5, bevel: 0.05 });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) f.block('iron', [-0.65 + i * 0.3, 0.76 + j * 0.05, 0], [0.24, 0.022, 0.34], FLAT, { bevel: 0.004, tone: 1.7 });
    for (let i = 0; i < 3; i++) f.tube('iron', [[-0.65 + i * 0.3, 0.7, 0], [-0.65 + i * 0.3, 1.02, 0]], 0.09, 10, { tone: 1.4 });
    f.tube('steel', [[0.2, 0.46, 0], [0.3, 0.46, 0]], 0.38, 22, { tone: 0.7 });
    f.tube('armour', [[0.28, 0.48, 0], [0.85, 0.48, 0]], 0.27, 18, { tone: 0.6 });
    box(f, 'armour', 0.62, 0.72, 0, 0.4, 0.5, 0.5, { tone: 0.62, bevel: 0.03 });
    for (const [y, z] of [[1.05, -0.12], [1.05, 0.12], [0.9, 0]]) f.tube('brass', [[0.81, y, z], [0.84, y, z]], 0.055, 12);
    f.tube('red', [[-0.75, 1.14, 0], [0.15, 1.14, 0]], 0.17, 14, { tone: 0.8 });
    for (const x of [-0.6, 0]) f.plank('steel', [x, 0.7, 0.2], [x, 1.02, 0.12], 0.04, 0.04, { tone: 0.8 });
    f.tube('rust', [[-0.7, 0.85, -0.12], [-0.85, 0.9, -0.3], [-0.9, 1.25, -0.34], [-0.92, 1.62, -0.36]], 0.05, 9);
    f.tube('rubber', [[0.7, 0.6, 0.24], [0.8, 0.25, 0.5], [1.1, -0.1, 0.8], [1.9, -0.45, 1.2]], 0.03, 6, { cap: false });
  },
  lamps(f) {
    // two work lamps on tripods, long dead, one fallen
    f.within([-0.4, 0, 0], [0, 0.4, 0.03], () => tripod(f, false));
    f.within([0.75, 0.12, 0.2], [0, 0.9, -1.5], () => tripod(f, false));
    f.tube('rubber', [[-0.4, 1.9, -0.03], [-0.45, 0.9, -0.12], [-0.5, -0.1, -0.4], [0.2, -0.1, -0.9], [1.2, -0.1, -1.1]], 0.018, 5, { cap: false });
  },
  derrick(f) {
    // a drill rig: four raking legs, a wheel at the top, its rod still down the hole
    const leg = (a, b, y) => [a * mix(1.3, 0.2, (y + 0.3) / 6.5), y, b * mix(1.3, 0.2, (y + 0.3) / 6.5)];
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('rust', leg(a, b, -0.3), leg(a, b, 6.2), 0.11, 0.11, { n: [0, 0, 1], tone: 0.9 });
    for (let i = 0; i < 4; i++) {
      const [y, up] = [0.9 + i * 1.3, 2.2 + i * 1.3];
      for (let s = 0; s < 4; s++) {
        const [[a, b], [c, d]] = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].slice(s, s + 2);
        f.plank('rust', leg(a, b, y), leg(c, d, y), 0.07, 0.05, { tone: 0.8 });
        if (up < 6.2 && (i + s) % 5) f.plank('rust', leg(a, b, y), leg(c, d, up), 0.05, 0.03, { tone: 0.9 });
      }
    }
    f.block('steel', [0, 6.25, 0], [0.62, 0.16, 0.62], FLAT, { bevel: 0.03, tone: 0.7 });
    f.tube('iron', [[-0.05, 6.5, 0], [0.05, 6.5, 0]], 0.24, 16, { tone: 1.6 });
    for (const k of [-1, 1]) f.block('steel', [k * 0.12, 6.42, 0], [0.04, 0.36, 0.14], FLAT, { bevel: 0.01 });
    f.tube('steel', [[0, -0.4, 0], [0, 6.2, 0]], 0.05, 9, { tone: 0.9 });
    f.block('iron', [0, 0.66, 0], [0.5, 0.36, 0.5], FLAT, { bevel: 0.05, tone: 1.6 });
    f.plank('rust', [-1.15, 0.52, 0], [1.15, 0.52, 0], 0.16, 0.12, { tone: 0.8 });
    // its winch, rods leant in a corner and the cable up over the wheel
    f.within([1.25, 0, 1.2], [0, 0.4, 0], () => {
      box(f, 'armour', 0, -0.1, 0, 0.9, 0.62, 0.6, { tone: 0.55, bevel: 0.04 });
      f.tube('iron', [[-0.36, 0.72, 0], [-0.34, 0.72, 0], [0.34, 0.72, 0], [0.36, 0.72, 0]], [0.3, 0.2, 0.2, 0.3], 16, { tone: 1.5 });
    });
    f.tube('rubber', [[1.2, 0.8, 1.15], [0.7, 3.4, 0.6], [0.2, 6.55, 0.05]], 0.02, 5, { cap: false });
    for (let i = 0; i < 5; i++) f.tube('steel', [[-1.5 + i * 0.13, -0.1, 1.5 - i * 0.06], [-0.55 + i * 0.08, 3.62, 0.58 + 0.02 * i]], 0.032, 7, { tone: 0.7 + 0.1 * (i % 3) });
  },
  crates(f) {
    crate(f, [-0.5, -0.08, 0], [1.15, 0.8, 0.85], 0.1);
    crate(f, [0.72, -0.08, 0.15], [0.9, 0.66, 0.8], -0.25, true);
    crate(f, [-0.42, 0.72, 0.02], [0.75, 0.55, 0.6], 0.42);
    f.within([0.62, 0.02, 0.86], [-1.15, 0.2, 0], () => { for (let i = 0; i < 4; i++) f.plank('dark', [-0.42, 0.05 + i * 0.2, 0], [0.42, 0.05 + i * 0.2, 0], 0.18, 0.03, { n: [0, 0, 1], tone: 1.2 }); for (const x of [-0.3, 0.3]) f.plank('log', [x, 0, 0.03], [x, 0.74, 0.03], 0.08, 0.03, { n: [0, 0, 1] }); });
  },
  barrels(f) {
    drum(f, [-0.65, -0.07, -0.25], [0.03, 0, 0.02]);
    drum(f, [-0.02, -0.07, -0.4], [0, 1, -0.03], 'armour', 0.55);
    drum(f, [-0.42, -0.07, 0.36], [0.02, 2, 0], 'red', 0.9);
    drum(f, [0.2, 0.22, 0.45], [0, 0.5, -Math.PI / 2], 'rust', 0.75);
    f.plank('dark', [-1, 0.83, -0.5], [0.4, 0.85, -0.42], 0.24, 0.05, { tone: 1.1 });
  },
  reel(f) {
    // a cable drum on edge, its end run out over the ground
    for (const k of [-1, 1]) {
      f.tube('dark', [[k * 0.4, 0.66, 0], [k * 0.46, 0.66, 0]], 0.74, 22, { tone: 1.15 });
      f.tube('iron', [[k * 0.45, 0.66, 0], [k * 0.49, 0.66, 0]], 0.13, 12, { tone: 1.5 });
      for (let i = 0; i < 3; i++) f.within([k * 0.475, 0.66, 0], [i * 1.047, 0, 0], () => f.plank('log', [0, -0.68, 0], [0, 0.68, 0], 0.12, 0.03, { n: [1, 0, 0], tone: 0.8 }));
    }
    for (let i = 0; i < 11; i++) f.tube('rubber', ring(0.5, 20).map(([a, b]) => [-0.36 + i * 0.072, 0.66 + a, b]), 0.042, 6, { cap: false });
    f.tube('rubber', [[0.1, 0.16, 0.02], [0.12, 0.0, 0.5], [0.3, -0.08, 0.95], [0.9, -0.09, 1.3], [1.1, -0.09, 2]], 0.042, 6, { cap: false });
  },
  scaffold(f) {
    // two lifts of tube and board, half its boards gone, a ladder up it
    f.within(FLAT, [0.02, 0, 0.035], () => {
      for (const x of [-1.5, 0, 1.5]) for (const z of [-0.6, 0.6]) f.tube('steel', [[x, -0.35, z], [x, 4.5 - 0.5 * f.r(), z]], 0.028, 7, { tone: 0.8 });
      for (const y of [1.75, 3.6]) {
        for (const z of [-0.6, 0.6]) for (const q of [0, 0.95]) if (y + q < 4.1) f.tube('steel', [[-1.65, y + q, z], [1.65, y + q, z]], 0.024, 7, { tone: 0.9 });
        for (const x of [-1.5, 0, 1.5]) f.tube('steel', [[x, y - 0.03, -0.75], [x, y - 0.03, 0.75]], 0.024, 7, { tone: 0.9 });
        for (let i = 0; i < 5; i++) if (f.r() < 0.72) f.plank('dark', [-1.72 + f.jit(0.1), y + 0.03, -0.48 + i * 0.24], [1.72 + f.jit(0.1), y + 0.03, -0.48 + i * 0.24], 0.22, 0.045, { tone: 1.2 + f.jit(0.2) });
      }
      for (const z of [-0.63, 0.63]) f.tube('steel', [[-1.5, 0.1, z], [1.5, 3.5, z]], 0.022, 6, { tone: 1 });
      for (const x of [0.55, 0.95]) f.plank('log', [x, -0.2, 1.25], [x, 2.6, 0.66], 0.06, 0.05, { n: [0, 0, 1], tone: 0.9 });
      for (let i = 0; i < 9; i++) f.tube('log', [[0.55, 0.12 + i * 0.27, 1.19 - i * 0.057], [0.95, 0.12 + i * 0.27, 1.19 - i * 0.057]], 0.018, 6);
    });
    for (let i = 0; i < 4; i++) f.plank('dark', [-1.4 + 0.3 * i, -0.02 + 0.035 * i, 0.9 + f.jit(0.2)], [0.5 + f.jit(0.5), 0.02 + 0.035 * i, 1.1 + f.jit(0.3)], 0.22, 0.045, { tone: 1.1 + f.jit(0.2) });
  },
  tent(f) {
    // an expedition tent come down over its poles
    const high = (x, z) => {
      const ridge = mix(1.75, 0.35, Math.min(1, Math.max(0, (x + 1.4) / 2.6))) * Math.exp(-((z / 0.75) ** 2));
      return Math.max(-0.12, ridge * Math.min(1, 1.6 * (1.95 - Math.abs(x))) + 0.16 * (f.lump(x * 2.1 + 9, z * 2.6 + 9) - 0.4) - 0.14 * Math.max(0, Math.abs(z) - 1.1) * 3);
    };
    for (const flip of [false, true]) f.sheet('cloth', (u, v) => [mix(-1.95, 1.95, u), high(mix(-1.95, 1.95, u), mix(-1.5, 1.5, v)) - (flip ? 0.02 : 0), mix(-1.5, 1.5, v)], 34, 26, { w: 3.9, d: 3, flip, tone: flip ? 0.3 : [0.42, 0.37, 0.24] });
    f.tube('steel', [[-1.38, -0.2, 0], [-1.36, high(-1.36, 0) + 0.12, 0]], 0.026, 7, { tone: 1.2 });
    f.tube('steel', [[1.5, 0.0, 0.5], [-0.3, 0.55, -0.35]], 0.026, 7, { tone: 1.2 });
    for (const k of [-1, 1]) (wire(f, [-1.36, high(-1.36, 0) + 0.08, 0], [-2.3, -0.05, k * 1.5], 0.02, 0.009, 'dark'), f.tube('iron', [[-2.3, -0.25, k * 1.5], [-2.36, 0.12, k * 1.56]], 0.014, 5, { tone: 1.5 }));
  },
  camp(f) {
    // a ring of stones round a cold fire, a pot on its tripod, beds and a tin box
    for (let i = 0; i < 11; i++) f.crag('cavern', [0.5 * Math.cos(i * 0.571), 0.03, 0.5 * Math.sin(i * 0.571)], [0.27, 0.24, 0.24], [f.jit(0.6), i, 0], { n: 4 });
    for (let i = 0; i < 6; i++) f.plank('char', [0.34 * Math.cos(i * 1.05), 0.05, 0.34 * Math.sin(i * 1.05)], [0.05 * Math.cos(i * 1.05 + 2), 0.14, 0.05 * Math.sin(i * 1.05 + 2)], 0.08, 0.08, { tone: 1.2 });
    for (let i = 0; i < 3; i++) f.tube('iron', [[0.62 * Math.cos(i * 2.09 + 0.4), -0.12, 0.62 * Math.sin(i * 2.09 + 0.4)], [0, 1.12, 0]], 0.014, 5, { tone: 1.6 });
    chain(f, [0, 1.12, 0], [0, 0.62, 0], 0.014);
    f.tube('iron', [[0, 0.38, 0], [0, 0.4, 0], [0, 0.6, 0], [0, 0.63, 0]], [0.12, 0.16, 0.17, 0.15], 14, { tone: 1.5 });
    for (const [a, tone] of [[0.9, [0.3, 0.2, 0.15]], [2.9, [0.2, 0.25, 0.24]], [4.6, [0.32, 0.28, 0.18]]]) f.within([1.35 * Math.cos(a), 0, 1.15 * Math.sin(a)], [0, -a + 1.4 + f.jit(0.3), 0], () => {
      f.sheet('cloth', (u, v) => [mix(-0.36, 0.36, u), 0.13 * Math.sin(Math.PI * u) ** 0.5 + 0.05 * f.lump(u * 5 + a, v * 9) - 0.05, mix(-0.9, 0.7, v)], 10, 18, { w: 0.7, d: 1.6, tone });
      f.tube('cloth', [[-0.3, 0.12, -0.92], [0.3, 0.12, -0.92]], 0.12, 10, { tone: 0.5 });
    });
    box(f, 'armour', 1.35, -0.05, -1.05, 0.5, 0.36, 0.34, { tone: 0.5, rot: [0, 0.4, 0] });
  },
  bench(f) {
    // a field table with a wireless, papers and mugs on it, its stool kicked over
    for (let i = 0; i < 4; i++) f.plank('dark', [-0.9, 0.76, -0.3 + i * 0.2], [0.9, 0.76, -0.3 + i * 0.2], 0.19, 0.035, { tone: 1.2 + f.jit(0.15) });
    for (const x of [-0.72, 0.72]) for (const k of [-1, 1]) f.plank('log', [x, -0.15, k * 0.36], [x, 0.75, -k * 0.24], 0.06, 0.045, { n: [1, 0, 0], tone: 0.9 });
    f.plank('log', [-0.72, 0.3, 0], [0.72, 0.3, 0], 0.05, 0.05, { tone: 0.9 });
    box(f, 'armour', -0.45, 0.775, -0.08, 0.5, 0.32, 0.3, { tone: 0.5, bevel: 0.02 });
    for (let i = 0; i < 4; i++) f.tube('brass', [[-0.6 + i * 0.1, 0.92, 0.065], [-0.6 + i * 0.1, 0.92, 0.09]], 0.026, 9);
    f.tube('steel', [[-0.66, 1.09, -0.15], [-0.7, 1.9, -0.2]], 0.006, 5, { tone: 1.4 });
    for (let i = 0; i < 5; i++) f.within([0.25 + f.jit(0.22), 0.781 + 0.002 * i, f.jit(0.18)], [-Math.PI / 2, 0, f.r() * 6], () => f.flat('hull', [[-0.1, -0.14], [0.1, -0.14], [0.1, 0.14], [-0.1, 0.14]]));
    for (const x of [0.62, 0.74]) f.tube('hull', [[x, 0.777, 0.12 + f.jit(0.1)], [x, 0.87, 0.12 + f.jit(0.001)]], 0.04, 10, { tone: 0.5 });
    f.within([0.5, 0.18, 0.75], [1.5, 0.4, 0], () => { f.tube('dark', [[0, 0.44, 0], [0, 0.48, 0]], 0.18, 14, { tone: 1.2 }); for (let q = 0; q < 3; q++) f.tube('log', [[0.1 * Math.cos(q * 2.09), 0.45, 0.1 * Math.sin(q * 2.09)], [0.17 * Math.cos(q * 2.09), 0, 0.17 * Math.sin(q * 2.09)]], 0.016, 6); });
  },
  timber(f) {
    for (const [n, y] of [[5, 0], [4, 0.27], [2, 0.54]]) for (let i = 0; i < n; i++) f.plank('log', [(i - (n - 1) / 2) * 0.32 + f.jit(0.02), y + 0.12, -1.85 + f.jit(0.12)], [(i - (n - 1) / 2) * 0.32 + f.jit(0.02), y + 0.12, 1.85 + f.jit(0.12)], 0.3, 0.29, { tone: 0.72 + f.jit(0.12) });
    for (const z of [-1.2, 1.2]) for (const k of [-1, 1]) f.plank('rust', [k * 0.83, -0.25, z], [k * 0.83, 0.62, z], 0.06, 0.06, { n: [0, 0, 1] });
  },
  pump(f) {
    f.block('dark', [0, 0.06, 0], [1.7, 0.18, 0.9], FLAT, { bevel: 0.02, tone: 1.1 });
    f.tube('armour', [[-0.7, 0.44, 0], [0.0, 0.44, 0]], 0.26, 16, { tone: 0.55 });
    for (let i = 0; i < 7; i++) f.tube('armour', [[-0.64 + i * 0.09, 0.44, 0], [-0.62 + i * 0.09, 0.44, 0]], 0.285, 16, { tone: 0.5 });
    for (const x of [-0.55, -0.12, 0.35]) f.block('iron', [x, 0.2, 0], [0.12, 0.16, 0.5], FLAT, { bevel: 0.02, tone: 1.5 });
    f.tube('steel', [[0, 0.44, 0], [0.25, 0.44, 0]], 0.04, 8);
    f.tube('rust', [[0.24, 0.46, 0], [0.26, 0.46, 0], [0.46, 0.46, 0], [0.48, 0.46, 0]], [0.28, 0.33, 0.33, 0.28], 18);
    f.tube('rust', [[0.36, 0.72, 0], [0.36, 1.12, 0], [0.4, 1.24, 0.08], [0.52, 1.3, 0.3], [0.6, 1.3, 0.5]], 0.085, 10);
    f.tube('rust', [[0.6, 1.3, 0.46], [0.6, 1.3, 0.52]], 0.14, 12);
    f.tube('rubber', [[0.6, 1.3, 0.5], [0.66, 1.15, 0.85], [0.72, 0.2, 1.05], [0.6, -0.04, 1.3], [-0.2, -0.05, 1.5], [-0.9, -0.05, 1.1], [-1.5, -0.06, 1.3]], 0.075, 9, { cap: false });
  },
  sledge(f) {
    for (const k of [-0.42, 0.42]) f.tube('log', [[k, 0.0, -1.2], [k, 0, 0.9], [k, 0.08, 1.15], [k, 0.3, 1.38]], 0.045, 7, { tone: 1 });
    for (const z of [-1, -0.35, 0.3, 0.95]) { f.plank('log', [-0.5, 0.2, z], [0.5, 0.2, z], 0.09, 0.05); for (const k of [-0.42, 0.42]) f.plank('log', [k, 0, z], [k, 0.2, z], 0.06, 0.05, { n: [0, 0, 1] }); }
    for (let i = 0; i < 4; i++) f.plank('dark', [-0.36 + i * 0.24, 0.24, -1.2], [-0.36 + i * 0.24, 0.24, 1.1], 0.21, 0.03, { tone: 1.2 });
    // its load still lashed under a cover
    f.sheet('cloth', (u, v) => {
      const [x, z] = [mix(-0.54, 0.54, u), mix(-1.1, 0.85, v)];
      const e = Math.min(1, 7 * Math.min(u, 1 - u)) * Math.min(1, 7 * Math.min(v, 1 - v));
      return [x, 0.22 + e * (0.5 + 0.16 * f.lump(x * 3 + 4, z * 2.2 + 4)), z];
    }, 20, 28, { w: 1.1, d: 1.95, tone: [0.3, 0.33, 0.28] });
    for (const z of [-0.7, -0.1, 0.5]) f.tube('dark', Array.from({ length: 15 }, (_, i) => { const u = i / 14; const x = mix(-0.55, 0.55, u); const e = Math.min(1, 7 * Math.min(u, 1 - u)); return [x, 0.225 + e * (0.51 + 0.16 * f.lump(x * 3 + 4, z * 2.2 + 4)), z]; }), 0.014, 5, { cap: false, tone: 1.6 });
    f.tube('dark', [[-0.42, 0.3, 1.36], [-0.2, 0.02, 1.9], [0.15, 0.0, 2.1], [0.42, 0.3, 1.36]], 0.014, 5, { cap: false, tone: 1.6 });
  },
  girder(f) {
    // a length of a crane's boom, fallen, its hook and chain with it
    f.within([0, 0.52, 0], [0.02, 0, 0.12], () => {
      const h = 0.46;
      for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('rust', [a * h, b * h, -4.2], [a * h, b * h, 4.1], 0.1, 0.1, { n: [0, 1, 0], tone: 0.9 });
      for (let i = 0; i < 9; i++) {
        const [z, e, s] = [-4.1 + i * 0.92, 0.92, i % 2 ? 1 : -1];
        for (const k of [-1, 1]) (f.plank('rust', [k * h, -s * h, z], [k * h, s * h, z + e], 0.06, 0.04, { n: [1, 0, 0] }), f.plank('rust', [-s * h, k * h, z], [s * h, k * h, z + e], 0.06, 0.04, { n: [0, 1, 0] }));
        if (i % 2 === 0) for (const k of [-1, 1]) (f.plank('rust', [k * h, -h, z], [k * h, h, z], 0.06, 0.05, { n: [0, 0, 1] }), f.plank('rust', [-h, k * h, z], [h, k * h, z], 0.06, 0.05, { n: [0, 0, 1] }));
      }
      f.block('steel', [0, 0, 4.15], [1.05, 1.05, 0.14], FLAT, { bevel: 0.03, tone: 0.7 });
      f.tube('iron', [[-0.09, 0.1, 4.45], [0.09, 0.1, 4.45]], 0.3, 18, { tone: 1.5 });
      for (const k of [-1, 1]) f.block('steel', [k * 0.14, 0.08, 4.35], [0.05, 0.3, 0.5], FLAT, { bevel: 0.01 });
    });
    f.within([0.1, 0.2, 4.75], [0, 0.4, 0], () => { chain(f, [0, 0.25, -0.1], [0.4, -0.1, 0.7], 0.05); f.block('iron', [0.5, 0, 0.85], [0.3, 0.32, 0.22], [0.2, 0.3, 0], { bevel: 0.05, tone: 1.5 }); });
  },
  cairns(f) {
    // three graves of piled stone, a board and a helmet on each
    for (const x of [-1.1, 0, 1.1]) f.within([x, 0, f.jit(0.1)], [0, f.jit(0.12), 0], () => {
      for (let i = 0; i < 26; i++) {
        const [a, q] = [i * 2.4, Math.sqrt(i / 26)];
        f.crag('cavern', [0.36 * q * Math.cos(a), 0.3 * (1 - q) + 0.02, 0.52 * q * Math.sin(a)], [0.3, 0.24, 0.27], [f.jit(0.5), a, f.jit(0.5)], { n: 3 });
      }
      f.plank('dark', [0, -0.1, -0.58], [f.jit(0.05), 0.95, -0.62], 0.13, 0.035, { n: [0, 0, 1], tone: 1.3 });
      f.plank('dark', [-0.27, 0.66, -0.585], [0.27, 0.68 + f.jit(0.03), -0.585], 0.12, 0.035, { n: [0, 0, 1], tone: 1.3 });
      f.within([0, 0.86, -0.62], [0.3, f.jit(0.5), 0], () => f.tube('ochre', [[0, 0, 0], [0, 0.015, 0], [0, 0.06, 0], [0, 0.13, 0], [0, 0.17, 0]], [0.18, 0.16, 0.14, 0.1, 0.02], 16, { tone: 0.45 }));
    });
  },
  survey(f) {
    for (let i = 0; i < 3; i++) f.plank('log', [0.38 * Math.cos(i * 2.09), -0.15, 0.38 * Math.sin(i * 2.09)], [0.04 * Math.cos(i * 2.09), 1.3, 0.04 * Math.sin(i * 2.09)], 0.05, 0.035, { n: [0, 0, 1], tone: 1.1 });
    f.tube('brass', [[0, 1.28, 0], [0, 1.33, 0], [0, 1.4, 0]], [0.1, 0.1, 0.05], 14, { tone: 0.8 });
    f.within([0, 1.5, 0], [0.12, 0.6, 0], () => { f.tube('brass', [[0, 0, -0.16], [0, 0, 0.18]], 0.035, 10); f.tube('void', [[0, 0, 0.18], [0, 0, 0.185]], 0.03, 10); for (const k of [-1, 1]) f.block('brass', [k * 0.05, -0.05, 0], [0.018, 0.16, 0.05], FLAT, { bevel: 0.004 }); });
  },
};

// all of it, on the ground ground(x, z)
export function leavings(f, ground) {
  const { r, jit } = f;
  const floor = (x, z) => floorAt(x, z, ground);
  for (const [what, x, z, yaw] of LEFT) f.within([x, floor(x, z), z], [0, yaw, 0], () => BUILD[what](f));
  for (const [i, [a, b, past, wild, rad, ribbed]] of LEADS.entries()) {
    const over = ([x, y, z, on]) => [x, y + floor(...on), z];
    const pts = lead([over(a), ...past, over(b)], wild, floor, rad, i * 1.7);
    if (ribbed) hose(f, pts, rad);
    else f.tube('rubber', pts, rad, 6, { cap: false });
  }
  for (const [x, z, yaw, h, rad] of LOGWAY) {
    const end = (k) => [x + k * h * Math.cos(yaw), ground(x + k * h * Math.cos(yaw), z - k * h * Math.sin(yaw)) - 0.1 * rad, z - k * h * Math.sin(yaw)];
    const [p, q] = [end(-1), end(1)];
    f.tube('log', [p, p.map((v, c) => 0.5 * (v + q[c]) + (c === 1 ? jit(0.01) : 0)), q], [rad * 1.08, rad, rad * 0.9], 9, { rough: 0.12, tone: 0.65 + 0.4 * r() });
  }
  // bulbs on a wire from the scaffold over the way to the hoist, some out
  const [from, to] = [port('scaffold', 1, false, [-1.5, 3.58, -0.6]), port('hoist', 0, false, [-1, 4.76, 1])].map(([x, y, z, on]) => [x, y + ground(...on), z]);
  wire(f, from, to, 0.9, 0.012, 'rubber');
  for (let i = 1; i < 12; i++) {
    const t = i / 12 + 0.02 * (rnd(i, 71) - 0.5);
    f.within([mix(from[0], to[0], t), mix(from[1], to[1], t) - 3.6 * t * (1 - t), mix(from[2], to[2], t)], [jit(0.2), 0, jit(0.2)], () => {
      f.tube('iron', [[0, 0.012, 0], [0, -0.07, 0]], 0.022, 7, { tone: 1.5 });
      f.tube(['glow:sodium', 'glow:tube', 'glow:sodium', 'hull', 'glow:red'][Math.floor(5 * rnd(i, 72))], [[0, -0.06, 0], [0, -0.09, 0], [0, -0.14, 0], [0, -0.18, 0]], [0.022, 0.045, 0.05, 0.012], 9);
    });
  }
  for (const [x, z, w, h, yaw] of boulders()) f.crag('cavern', [x, ground(x, z) + 0.16 * h, z], [w, h, 0.88 * w], [jit(0.3), yaw, jit(0.3)], { n: w > 2.6 ? 11 : w > 1.1 ? 7 : 5, sharp: 42, planes: 14, tone: 0.95 + jit(0.1) });
  // chips and gravel, thick round the heaps and thin on the ways
  const big = boulders();
  for (let i = 0; i < 1500; i++) {
    const b = big[Math.floor(r() * big.length)];
    const [a, d] = [r() * TAU, 0.5 * b[2] + 2.6 * r() ** 1.6];
    const [x, z] = i % 4 ? [b[0] + d * Math.cos(a), b[1] + d * Math.sin(a)] : [jit(40), mix(-16, 30, r())];
    const near = gapTo(x, z);
    if (downhill(x, z, 0.6) < 1 || near < 1 || rim(x, z) > 0.95 || Math.hypot(x, z) < 3 || (i % 4 === 0 && noise(x / 5, 2, z / 5) < 0.4)) continue;
    const w = (0.1 + 0.5 * r() ** 2) * (near < 2.4 ? 0.4 : 1);
    f.crag('cavern', [x, ground(x, z) + 0.16 * w, z], [w * 1.3, w * 0.8, w], [jit(0.4), r() * TAU, jit(0.4)], { n: 3, sharp: 20 });
  }
}
