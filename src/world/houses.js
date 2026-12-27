// The yards that houses share: which kinds of house there are, a hut standing open to the snow, masts, wood under its roof, lanterns strung over the way

import { cabin, dab, fence, firewood, mast, wire } from './works.js';
import { loneCabin } from './roadside.js';
import { besides, down, FORM, raise, range } from './machiya.js';
import { furnish } from './interiors.js';
import { duckboards, fairies, logPath } from './supplies.js';
import { parked, SIZES } from './vehicles.js';
import { fenceWalls } from './fences.js';
import { PLANS, ruinWalls } from './homes.js';
import { lanternLine, plaque } from './street.js';
import { oilLamp } from './pitcage.js';
import { dish, radioHouse } from './radiohouse.js';
import { dryingRack, fireTower, kadomatsu, tinSign, TOWER_SOLIDS } from './customs.js';
import { HALT_SOLIDS, terminus } from './halt.js';
import { write } from './kanji.js';
import { yardFir } from './firs.js';
import { SITES } from './sites.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;

// a camp cabin standing open: boards, a bunk, a stove with its pipe, a table to eat at, a shelf of tins and a lamp from the ridge
export function openCabin(f, x, z, turn, { paint = 0.8 } = {}) {
  cabin(f, x, z, turn, 'normal', { open: true, paint });
  f.within([x, 0.1, z], [0, turn, 0], () => {
    const { jit } = f;
    for (let i = 0; i < 17; i++) f.plank('wood', [-2.5, 0.02, -1.92 + i * 0.24], [2.5, 0.02, -1.92 + i * 0.24], 0.234, 0.04, { tone: 0.75 * (1 + jit(0.2)), seg: 2, bevel: 0.004 });
    const put = (what, a, b, t = 0, o = {}) => f.within([a, 0.04, b], [0, t, 0], () => furnish(f, what, o));
    put('bunk', -1.95, -0.9);
    range(f, -0.35, -1.55, 0, 0);
    f.tube('iron', [[-0.6, 0.86, -1.62], [-0.6, 2.2, -1.62], [-0.6, 2.36, -1.72], [-0.6, 2.36, -2.06]], 0.06, 12, { tone: 1.5 });
    put('wood', 0.72, -1.72);
    put('table', 1.5, -0.55, 0.06);
    put('zabuton', 0.72, -0.5, 0.1, { cloth: [0.24, 0.32, 0.5] });
    put('zabuton', 1.5, 0.38, 0.2, { cloth: [0.42, 0.34, 0.24] });
    put('crate', -2.1, 1.35, 0.12);
    // the shelf over the wood, tins and jars along it
    f.plank('wood', [0.2, 1.45, -1.92], [2.3, 1.45, -1.92], 0.24, 0.035, { n: [0, 1, 0], tone: 0.9 });
    for (const a of [0.35, 1.25, 2.15]) f.plank('dark', [a, 1.2, -2.02], [a, 1.43, -1.84], 0.04, 0.05, { tone: 1.2 });
    for (let i = 0; i < 13; i++) if (i % 5 !== 3) { const [a, q, l] = [0.36 + i * 0.145, 0.036 + 0.014 * ((i * 7) % 4) / 3, 0.09 + 0.02 * ((i * 5) % 4)]; f.tube(i % 3 ? 'paint' : 'china', [[a, 1.468, -1.92], [a, 1.468 + l, -1.92]], q, 14, { tone: [[1.05, 0.28, 0.2], [0.92, 0.74, 0.3], [0.24, 0.5, 0.54], [0.94, 0.9, 0.78]][i % 4] }); }
    f.within([1.1, 3.15, 0], [0, 0, 0], () => (f.tube('iron', [[0, 0.95, 0], [0, 0, 0]], 0.006, 5), oilLamp(f, { power: 8, reach: 7 })));
  });
}
// a radio mast: a lattice of iron on three legs with its rods and dish, a hut's cable down one of them
function aerial(f, x, z, h, g) {
  const y0 = g(x, z);
  const big = h > 16;
  const leg = (i, t) => { const [a, q] = [(i / 3) * TAU + 0.4, mix(big ? 1.2 : 0.95, big ? 0.24 : 0.16, t)]; return [x + q * Math.cos(a), y0 + t * h, z + q * Math.sin(a)]; };
  for (let i = 0; i < 3; i++) {
    const [lx, , lz] = leg(i, 0);
    f.block('concrete', [lx, y0 + 0.02, lz], [0.5, 0.44, 0.5], [0, i, 0], { bevel: 0.03, wear: 0.02 });
    f.tube('iron', [leg(i, 0), leg(i, 0.5), leg(i, 1)], 0.045, 7, { tone: 1.5 });
  }
  const n = big ? 20 : 11;
  for (let k = 0; k < n; k++) for (let i = 0; i < 3; i++) {
    const [t0, t1] = [k / n, (k + 1) / n];
    f.tube('iron', [leg(i, t1), leg(i + 1, t1)], 0.02, 5, { cap: false, tone: 1.4 });
    f.tube('iron', [leg(k % 2 ? i : i + 1, t0), leg(k % 2 ? i + 1 : i, t1)], 0.018, 5, { cap: false, tone: 1.4 });
  }
  const top = y0 + h;
  f.tube('iron', [[x, top - 0.7, z], [x, top + 1.2, z], [x, top + 3.2, z]], [0.05, 0.035, 0.012], 7, { tone: 1.6 });
  for (const [t, l] of [[0.5, 1.1], [1.05, 0.85], [1.6, 0.6]]) f.tube('iron', [[x - l, top + t, z], [x + l, top + t, z]], 0.018, 6, { tone: 1.6 });
  // the dish, its bowl full of snow
  const at = leg(0, 0.7);
  f.within(at, [0, 0.4, 0], () => {
    f.tube('iron', [[0, 0, 0], [0.4, 0.05, 0.1]], 0.04, 7, { tone: 1.5 });
    f.within([0.44, 0.05, 0.12], [0.2, 0, 0], () => {
      for (const flip of [false, true]) f.sheet('paint', (u, v) => { const [q, a] = [0.62 * v, u * TAU]; return [q * Math.cos(a), q * Math.sin(a), 0.26 * v * v]; }, 26, 7, { w: 3, d: 0.6, tone: 0.95, flip });
      f.tube('iron', [[0, 0, 0], [0, 0, 0.5]], 0.014, 5, { tone: 1.6 });
    });
  });
  for (let i = 0; i < 3; i++) dab(f, [leg(i, 0)[0], y0 + 0.24, leg(i, 0)[2]], 0.5, 0.5, 0.12);
  if (!big) return;
  // the tall kind is held by wires to three blocks in the ground, with red lamps and a second dish
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4;
    const [px, pz] = [x + 4.1 * Math.cos(a), z + 4.1 * Math.sin(a)];
    f.block('concrete', [px, g(px, pz) + 0.05, pz], [0.6, 0.5, 0.6], [0, -a, 0], { bevel: 0.04, wear: 0.03 });
    for (const t of [0.45, 0.93]) wire(f, leg(i, t), [px, g(px, pz) + 0.32, pz], 0.12, 0.011, 'steel');
    f.stone('glow:red', [leg(i, 0.5)[0] + 0.08 * Math.cos(a), y0 + h * 0.5, leg(i, 0.5)[2] + 0.08 * Math.sin(a)], [0.12, 0.15, 0.12], [0, 0, 0], { round: 1, rough: 0, n: 2 });
  }
  f.stone('glow:red', [x, top + 3.24, z], [0.15, 0.2, 0.15], [0, 0, 0], { round: 1, rough: 0, n: 2 });
  f.within(leg(1, 0.8), [0, 2.2, 0], () => f.within([0, 0, 0.35], [0, 0, 0], () => dish(f, 0.7, { snow: 0 })));
}

// a house of logs, the camp's kind
const logged = (f, q) => cabin(f, 0, 0, 0, { sound: 'snowed', worn: 'crooked', ruin: 'destroyed' }[q.state] ?? 'normal', { lit: Boolean(q.inside), door: q.inside ? q.n ?? 0 : -1, paint: q.paint ?? 1, stack: q.stack !== false, flue: q.flue !== false, rest: q.left });
const LOGS = [[0, 0, 5.9, 4.9]];
export const SHAPES = Object.fromEntries([['signal', { w: PLANS.signal.w, d: PLANS.signal.d, build: radioHouse }], ...Object.entries(FORM).map(([name, F]) => [name, { w: F.w, d: F.d, build: raise }]), ['cabin', { w: PLANS.cabin.w, d: PLANS.cabin.d, build: (f, q) => (logged(f, q), q.lights && [0, 1].forEach((k) => fairies(f, [k ? 0 : -2.9, 2.42, 2.72], [k ? 2.9 : 0, 2.42, 2.72], 0.12, { gap: 0.3, size: 0.075, from: k }))), solid: LOGS }], ['lone', { w: PLANS.lone.w, d: PLANS.lone.d, build: (f, q, g) => loneCabin(f, { state: q.look ?? 'normal', bulb: q.bulb, paint: q.paint, n: q.n ?? 0 }, g), solid: [...LOGS, [3.7, 2.5, 0.5, 0.5]] }]]);

// what of one house stands in your way, in the yard's metres
function wallsOf(q) {
  const { w, d, solid } = SHAPES[q.shape];
  const turn = q.yaw ?? 0;
  const out = (x, z, a, b) => [q.x + x * Math.cos(turn) + z * Math.sin(turn), q.z - x * Math.sin(turn) + z * Math.cos(turn), a, b, turn];
  if (q.shape === 'cabin' && down(q) && q.left !== 'hung') return ruinWalls().map((b) => out(...b));
  if (solid) return solid.map((b) => out(...b));
  if (q.shape === 'signal') return [out(0, 0, w + 0.3, d + 0.3), ...[-4.95, -1.5, 4.95].map((x) => out(x, d / 2 + 0.98, 0.16, 0.16)), out(-3.55, d / 2 + 0.55, 1.7, 0.36), out(-0.55, d / 2 + 0.62, 0.6, 0.8), out(4.35, d / 2 + 0.5, 0.7, 0.42)];
  if (!down(q)) return [out(0, 0, w + 0.3, d + 0.3), ...besides(q).map((b) => out(...b))];
  return [out(0, -d / 2, w, 0.3), out(-w / 2, -d * 0.2, 0.3, d * 0.6), out(w / 2, -d * 0.2, 0.3, d * 0.6)];
}
// red buckets of sand under a little roof, and the sign of the water kept under the ground
function buckets(f, x, z, turn, g) {
  const RED = [0.72, 0.07, 0.05];
  f.within([x, g(x, z), z], [0, turn, 0], () => {
    for (const k of [-1, 1]) f.plank('dark', [k * 0.95, -0.35, 0], [k * 0.95, 1.86, 0], 0.09, 0.09, { tone: 1.2 });
    for (const y of [0.56, 1.24]) f.plank('wood', [-1.02, y, 0.03], [1.02, y, 0.03], 0.32, 0.035, { tone: 0.95 });
    for (const y of [0.578, 1.258]) for (let i = 0; i < 4; i++) f.within([-0.66 + i * 0.44, y, 0.03], [0, f.jit(0.3), 0], () => {
      f.tube('hull', [[0, 0, 0], [0, 0.26, 0]], [0.1, 0.135], 20, { cap: false, tone: RED });
      f.tube('hull', [[0, 0.002, 0], [0, 0.2, 0]], [0.097, 0.124], 20, { tone: [0.4, 0.05, 0.04], capTone: [0.6, 0.5, 0.36] });
      f.tube('steel', Array.from({ length: 11 }, (_, j) => { const a = (j / 10) * Math.PI; return [0.134 * Math.cos(a), 0.25 - 0.1 * Math.sin(a), 0.03 + 0.1 * Math.sin(a)]; }), 0.005, 5, { cap: false, tone: 1.2 });
    });
    for (const s of [-1, 1]) f.plank('hull', [-1.14, 1.9 - 0.02, s * 0.17], [1.14, 1.9 - 0.02, s * 0.17], 0.4, 0.024, { n: [0, 0.92, s * 0.38], tone: [0.3, 0.09, 0.07] });
    f.mantle([0, 1.93, 0], 2.26, 0.72, 0.18, [0, 0, 0], { nu: 16, nv: 9, sharp: 3, over: 0.03 });
    f.within([0, 1.66, 0.062], [0, 0, 0], () => { f.block('hull', [0, 0, 0], [0.86, 0.24, 0.024], [0, 0, 0], { bevel: 0.006, tone: RED }); write(f, '消火', [0, 0, 0.0135], 0.18, { gap: 1.7, tone: [1.2, 1.18, 1.1] }); });
    dab(f, [0, -0.02, 0], 2.1, 0.7, 0.16);
  });
}
function tankSign(f, x, z, turn, g) {
  f.within([x, g(x, z), z], [0, turn, 0], () => {
    f.tube('steel', [[0, -0.3, 0], [0, 2.1, 0]], 0.032, 12, { tone: 1.2 });
    f.within([0, 1.86, 0.04], [0, 0, 0], () => {
      f.tube('hull', [[0, 0, -0.006], [0, 0, 0.006]], 0.3, 40, { tone: [0.72, 0.07, 0.05] });
      f.tube('hull', [[0, 0, 0.004], [0, 0, 0.0075]], 0.265, 40, { tone: [1.2, 1.18, 1.1] });
      f.tube('hull', [[0, 0, 0.006], [0, 0, 0.009]], 0.25, 40, { tone: [0.72, 0.07, 0.05] });
      write(f, '防火水槽', [0, 0, 0.0105], 0.112, { tone: [1.2, 1.18, 1.1], room: 0.44 });
    });
    dab(f, [0, 2.1, 0], 0.1, 0.1, 0.06);
    dab(f, [0, -0.02, 0], 0.5, 0.5, 0.12);
  });
}
// what stands in a yard besides its houses: how it is built, and what of it stops you
const MORE = {
  watch: {
    build(f, g) { f.within([3.0, 0, 1.0], [0, 0, 0], () => fireTower(f, (x, z) => g(x + 3.0, z + 1.0))); buckets(f, -7.2, 1.0, 0.9, g); tankSign(f, -1.4, 7.6, 0.1, g); },
    solids: [...TOWER_SOLIDS.map(([x, z, ...more]) => [x + 3.0, z + 1.0, ...more]), [-7.2, 1.0, 2.1, 0.5, 0.9], [-1.4, 7.6, 0.25, 0.25]],
  },
  halt: { build: terminus, solids: HALT_SOLIDS },
};
// a pair of pines to each side of a house's door, half apart and out from the middle of the house
const pinesOf = (h) => h.houses.filter((q) => q.pines).flatMap((q) => [-1, 1].map((k) => {
  const [a, b, t] = [PLANS[q.shape].door + k * q.pines[0], q.pines[1], q.yaw ?? 0];
  return [q.x + a * Math.cos(t) + b * Math.sin(t), q.z - a * Math.sin(t) + b * Math.cos(t)];
}));

// the lamps and glass on a yard's own spruce, turned as the great one's outline was measured
export const litFir = (f, yaw, [x, z, h], g) => yardFir(f, [x, g(x, z), z], h, SITES.find((s) => s.id === 'chapel').yaw - yaw);
// a yard: its houses, what fences it, the ways between them, the cars and the wood left in it, poles hung with lanterns
export function yard(f, h, g) {
  for (const q of h.houses) f.within([q.x, g(q.x, q.z), q.z], [0, q.yaw ?? 0, 0], () => SHAPES[q.shape].build(f, { state: 'sound', ...q }, g));
  // old enamelled signs on their side walls
  for (const q of h.houses) for (const [side, u, y, text, tone] of q.tins ?? []) f.within([q.x, g(q.x, q.z), q.z], [0, q.yaw ?? 0, 0], () => f.within([(side === 'left' ? -0.5 : 0.5) * PLANS[q.shape].w, 0, 0], [0, side === 'left' ? -Math.PI / 2 : Math.PI / 2, 0], () => {
    tinSign(f, [u, y, 0.13], 0, text, 1.05, 0.46, tone, [1.24, 1.2, 1.08]);
    for (const k of [-1, 1]) f.block('dark', [u + k * 0.4, y, 0.07], [0.05, 0.4, 0.1], [0, 0, 0], { bevel: 0.006, tone: 1.2 });
  }));
  for (const [style, state, pts] of h.fences ?? []) fence(f, pts, style, state, g);
  for (const [kind, ...pts] of h.paths ?? []) for (let i = 1; i < pts.length; i++) kind === 'logs' ? logPath(f, [pts[i - 1], pts[i]], 1.4, g) : duckboards(f, pts[i - 1], pts[i], 1.2, g);
  for (const [type, x, z, turn, look] of h.cars ?? []) parked(f, type, x, z, turn, g, look);
  for (const [x, z, turn, n = 11, rows = 5] of h.woods ?? []) woodshed(f, x, z, turn, n, rows, g);
  for (const line of h.strings ?? []) {
    const tops = line.map(([x, z, high = 5.6]) => {
      const y = g(x, z);
      f.tube('log', [[x, y - 0.4, z], [x + f.jit(0.05), y + high * 0.5, z], [x, y + high, z]], [0.1, 0.085, 0.07], 10, { rough: 0.08, capTone: 1.6 });
      dab(f, [x, y + high, z], 0.17, 0.17, 0.07);
      return [x, y + high - 0.14, z];
    });
    for (let i = 1; i < tops.length; i++) lanternLine(f, tops[i - 1], tops[i], 0.55 + 0.03 * Math.hypot(tops[i][0] - tops[i - 1][0], tops[i][2] - tops[i - 1][2]), { from: i });
    for (let i = 1; i < tops.length; i++) f.mark('light', [0, 1, 2].map((k) => (tops[i - 1][k] + tops[i][k]) / 2 - (k === 1 ? 1.1 : 0)), { colour: 'fairygold', power: 6.5, reach: 15, night: true });
  }

  for (const [x, z, high] of h.aerials ?? []) aerial(f, x, z, high, g);
  for (const fir of h.firs ?? []) litFir(f, h.yaw, fir, g);
  for (const [x, z] of pinesOf(h)) kadomatsu(f, x, g(x, z), z, 1.05);
  for (const [x, z, turn, what] of h.racks ?? []) dryingRack(f, x, z, turn, what, g);
  MORE[h.more]?.build(f, g);
  for (const [text, x, z, turn] of h.boards ?? []) f.within([x, g(x, z), z], [0, turn, 0], () => {
    const w = text.length * 0.46 + 0.4;
    for (const k of [-1, 1]) f.plank('dark', [k * (w / 2 - 0.16), -0.4, -0.1], [k * (w / 2 - 0.16), 1.86, -0.1], 0.12, 0.12, { tone: 1.3 });
    f.within([0, 1.36, 0], [0, 0, 0], () => plaque(f, text, w, 0.72, { tone: [0.95, 0.8, 0.6] }));
  });
  for (const [x, z, turn, state = 'normal'] of h.lamps ?? []) mast(f, x, z, turn, state, { h: 4.6, y: g(x, z), low: (a, b) => g(x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn)) - g(x, z) });
}
// split wood under a little lean-to roof
export function woodshed(f, x, z, turn, n, rows, g) {
  f.within([x, g(x, z), z], [0, turn, 0], () => {
    const X = n * 0.0875 + 0.22;
    firewood(f, [0, 0.06, 0], 0, n, rows);
    for (const [a, b, y] of [[-X, 0.42, 1.55], [X, 0.42, 1.55], [-X, -0.36, 1.25], [X, -0.36, 1.25]]) f.plank('wood', [a, -0.3, b], [a, y, b], 0.09, 0.09, { tone: 0.75 });
    for (let i = 0; i < 6; i++) f.plank('dark', [-X - 0.2, 1.2 + i * 0.075, -0.52 + i * 0.22], [X + 0.2, 1.2 + i * 0.075, -0.52 + i * 0.22], 0.235, 0.03, { n: [0, 1, -0.33] });
    f.mantle([0, 1.42, 0.03], 2 * X + 0.4, 1.3, 0.3, [-0.33, 0, 0], { nu: 16, nv: 9, sharp: 5, over: 0.05 });
  });
}
export const yardSolids = (h) => [
  ...h.houses.flatMap(wallsOf),
  ...(h.fences ?? []).flatMap(([style, state, pts]) => fenceWalls([pts, style, state])),
  ...(h.cars ?? []).map(([type, x, z, turn]) => [x, z, SIZES[type][0], SIZES[type][1], turn]),
  ...(h.woods ?? []).map(([x, z, turn, n = 11]) => [x, z, n * 0.175 + 0.6, 0.95, turn]),
  ...(h.strings ?? []).flat().map(([x, z]) => [x, z, 0.24, 0.24]),
  ...(h.lamps ?? []).map(([x, z]) => [x, z, 0.5, 0.5]),
  ...(h.aerials ?? []).map(([x, z]) => [x, z, 2, 2]),
  ...pinesOf(h).map(([x, z]) => [x, z, 0.4, 0.4]),
  ...(h.firs ?? []).map(([x, z]) => [x, z, 0.5, 0.5]),
  ...(h.racks ?? []).map(([x, z, turn]) => [x, z, 3, 1, turn]),
  ...(MORE[h.more]?.solids ?? []),
  ...(h.boards ?? []).map(([text, x, z, turn]) => [x, z, text.length * 0.23 + 0.3, 0.2, turn]),
];


