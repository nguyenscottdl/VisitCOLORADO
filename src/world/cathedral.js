// The black cathedral in the cave: nave, aisles, towers and buttresses, the round choir with its endless pit, and the machines grown up out of it; metres from its portal, +z going in

import { courses, lancet, archPts, archHalf, ring } from './halls.js';
import { chain } from './works.js';
import { serverLab, labSolids, TOWERS } from './serverlab.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const at0 = (z) => ([x, y]) => [x, y, z];

// where it stands in the cave, its floor over the ground outside, its pit and its clock tower
export const CHURCH = { z: 78, y: 17, floor: 0.12, nave: 6.7, aisle: 14.5, high: 30, from: 10, bay: 6, bays: 8, pit: { z: 72, r: 6 }, clock: { x: -47, z: -8, foot: -1.4 } };
const { nave: N, aisle: A, high: HIGH, from: FROM, bay: BAY, bays: BAYS, pit: PIT, floor: FLOOR } = CHURCH;
const END = FROM + BAY * BAYS;
// the round choir: its sides, how far each is from the middle, and those that open to the nave
const SIDES = 18;
const APSE = 14.5;
const side = (i) => (i / SIDES) * TAU;
const opens = (i) => Math.cos(side(i) - Math.PI) > Math.cos(0.4);
const STEP = 0.15;
const DAIS = [[7.6, 3], [9.5, 2], [11.5, 1]];
const HOLD = 6.55;
// how far round the choir the towers of servers stand
const TANKS = TOWERS.map(([a]) => a);

// the floor's height over the ground outside at (x, z)
export function churchDeck(x, z) {
  const d = Math.hypot(x, z - PIT.z);
  if (d < 14.7) return FLOOR + STEP * (DAIS.find(([r]) => d < r)?.[1] ?? 0);
  return z > 0.3 && z < 60 && Math.abs(x) < A + 0.3 ? FLOOR : 0;
}

// its walls and what stands in it, as turned blocks
export function churchSolids() {
  const out = [];
  const add = (x, z, w, d, yaw = 0) => out.push({ x, z, w, d, yaw });
  for (const k of [-1, 1]) {
    add(k * 5.1, 1, 4.9, 2.2);
    add(k * 13, 4.5, 11.2, 11);
    add(k * (A + 0.6), (FROM + END) / 2, 1.3, END - FROM + 2);
    add(k * 11.3, END + 0.8, 8.2, 1.4);
    for (let i = 0; i <= BAYS; i++) {
      add(k * 7.5, FROM + i * BAY, 2, 2);
      add(k * 19.5, FROM + i * BAY, 2.7, 1.9);
    }
  }
  for (let i = 0; i < SIDES; i++) {
    const a = side(i);
    if (!opens(i)) add((APSE + 0.7) * Math.sin(a), PIT.z + (APSE + 0.7) * Math.cos(a), 5.6, 1.4, a);
    const b = side(i) + TAU / SIDES / 2;
    add(HOLD * Math.sin(a), PIT.z + HOLD * Math.cos(a), 2.5, 0.55, a);
    if (!opens(i) || !opens(i + 1)) add((APSE + 2.4) * Math.sin(b), PIT.z + (APSE + 2.4) * Math.cos(b), 1.6, 2.8, b);
  }
  out.push(...labSolids(PIT.z));
  add(CHURCH.clock.x, CHURCH.clock.z, 10, 10);
  return out;
}

// one candle standing at p, h high, with runs of wax down it
export function candle(f, p, h, r = 0.028 + 0.02 * f.r()) {
  f.tube('wax', [p, [p[0], p[1] + 0.012, p[2]], [p[0], p[1] + h * 0.5, p[2]], [p[0], p[1] + h, p[2]]], [r * 1.9, r * 1.15, r, r * 0.86], 7, { rough: 0.18, capTone: 1.5 });
  f.mark('wick', [p[0], p[1] + h, p[2]], { size: 0.7 + 0.5 * f.r() });
}

// how high a pointed vault stands at t, 0 over its middle to 1 at its foot, as a part of its rise
const point = (t) => Math.sqrt(Math.max(0, 1 - (0.5 * Math.min(1, Math.abs(t)) + 0.5) ** 2)) / 0.8660254;
// old paint and gilding on the mouldings, as tints of the stone
const [RED, GOLD, TEAL, CREAM] = [[2.7, 0.62, 0.48], [3.1, 2.05, 0.66], [0.5, 1.55, 1.5], [2.5, 2.2, 1.65]];
// how high the ceiling is over (x, z), in the nave and its aisles
export function vaultAt(x, z) {
  const i = Math.floor((z - FROM) / BAY);
  const [a, b] = z < FROM ? [2, FROM] : [FROM + i * BAY, FROM + (i + 1) * BAY];
  const [c, h, foot, rise] = Math.abs(x) < N ? [0, N, 20, 10] : [(N + 1.7 + A) / 2, (A - N - 1.7) / 2, 8, 5.4];
  return foot + rise * Math.max(point((Math.abs(x) - c) / h), point((z - (a + b) / 2) / ((b - a) / 2)));
}
const STONE = { step: 0.62, len: 1.7, stones: true, seam: -0.004 };

// a stone wall in the frame's x, y with openings [x, y0, w, h] pointed at the top, each with its deep reveal
function wall(f, x0, x1, y0, y1, gaps = [], { thick = 0, o = {} } = {}) {
  courses(f, 'gothic', y1, [() => x0, () => x1], gaps.map(([x, b, w, h]) => [x, (y) => (y < b ? 0 : archHalf(w + (w > 1.2 ? 0.26 : 0.1), h + (w > 1.2 ? 0.26 : 0.1), y - b))]), { ...STONE, y0, ...o });
  if (thick) for (const [x, b, w, h] of gaps) reveal(f, x, b, w, h, thick);
}
// the inner faces of an arched opening
function reveal(f, x, b, w, h, thick) {
  // a hair wider than the frame set in it
  const pts = archPts(w + 0.014, h + 0.007, 9);
  f.sheet('gothic', (u, v) => {
    const s = u * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(s));
    const [p, q] = [pts[i], pts[i + 1]];
    return [x + mix(p[0], q[0], s - i), b + mix(p[1], q[1], s - i), -thick * v];
  }, (pts.length - 1) * 2, 3, { w: 2 * h, d: thick });
}
// a moulding round an arch: steps of stone going in
const orders = (f, x, b, w, h, n = 3, k = 0.2) => {
  for (let i = 0; i < n; i++) f.sweep('gothic', archPts(w + (n - i) * k * 1.6, h + (n - i) * k * 1.3, 9).map(([a, y]) => [a + x, y + b, 0.02]), k * 0.85, k * (0.5 + 0.55 * (n - i)), [0, 0, 1], { tone: [RED, CREAM, TEAL][(i + n) % 3] });
};

// a slim shaft up a wall or pier, with a base and a leafed capital at each height given
function shaft(f, x, z, y0, y1, rad, caps = [y1], tone = 1.1) {
  f.tube('gothic', [[x, y0, z], [x, y1, z]], rad, 7, { cap: false, tone });
  f.tube('gothic', [0, 0.18, 0.3, 0.42, 0.55].map((y) => [x, y0 + y, z]), [2.1, 2.1, 1.45, 1.7, 1].map((k) => k * rad), 9, { tone: 1.1 });
  // no two side by side with their heads at one height
  const own = 0.005 * ((f.shafts = (f.shafts ?? 0) + 1) % 7);
  for (const y of caps) f.tube('gothic', [-0.65, -0.55, -0.3, -0.05, 0, 0.16 + own].map((d) => [x, y + d, z]), [1, 1.5, 1.25, 2.1, 2.4, 2.4].map((k) => k * rad), 9, { tone: GOLD });
}
// a pinnacle: a square block, a steep crocketed spire and its finial
function pinnacle(f, [x, y, z], w, h, turn = 0) {
  f.within([x, y, z], [0, turn, 0], () => {
    const b = h * 0.32;
    f.block('gothic', [0, b / 2, 0], [w, b, w], [0, 0, 0], { bevel: 0.05 });
    for (let s = 0; s < 4; s++) f.within([0, 0, 0], [0, (s * Math.PI) / 2, 0], () => f.sweep('gothic', [[-w / 2, b * 0.92], [0, b * 0.92 + w * 0.9], [w / 2, b * 0.92]].map(at0(w / 2)), 0.1 * w, 0.12 * w, [0, 0, 1], { tone: 1.15 }));
    f.tube('gothic', [[0, b, 0], [0, h * 0.95, 0], [0, h, 0]], [w * 0.62, w * 0.09, 0.02], 4, { tone: 1.05 });
    for (let q = 0; q < 4; q++)
      for (let i = 0; i < 4; i++) {
        const t = (i + 0.6) / 4.4;
        const [a, k] = [(q * Math.PI) / 2, w * 0.62 * (1 - t) + 0.05];
        f.stone('gothic', [k * Math.cos(a), mix(b, h, t), k * Math.sin(a)], [0.24 * w, 0.18 * w, 0.24 * w], [0.4, a, 0], { n: 2, round: 0.7, tone: 1.15 });
      }
    f.stone('gothic', [0, h * 0.96, 0], [0.34 * w, 0.2 * w, 0.34 * w], [0, 0.6, 0], { n: 2, round: 0.6, tone: 1.2 });
  });
}

// a many-sided spire h high, r0 wide at its foot, ribbed, crocketed and pierced
function spire(f, y, r0, h) {
  f.tube('gothic', Array.from({ length: 9 }, (_, i) => [0, y + (i / 8) * h, 0]), (t) => r0 * (1 - t) + 0.05, 8, {});
  for (let q = 0; q < 8; q++) {
    const a = (q / 8) * TAU;
    const at = (t, k = 1.01) => [(r0 * (1 - t) + 0.05) * k * Math.cos(a), y + t * h, -(r0 * (1 - t) + 0.05) * k * Math.sin(a)];
    f.tube('gothic', [0, 0.35, 0.7, 0.99].map((t) => at(t)), [0.17, 0.14, 0.1, 0.05], 5, { cap: false, tone: 1.2 });
    for (let i = 1; i < 15; i++) {
      const t = i / 15.5;
      const s = 0.5 * (1 - 0.6 * t);
      f.stone('gothic', at(t, 1.09), [s, s * 0.7, s], [0.3, a, 0], { n: 2, round: 0.7, tone: 1.2 });
    }
    // dormers with a light in every other one
    if (q % 2 === 0) for (const [t, w] of [[0.05, 1.05], [0.3, 0.7]]) {
      const m = a + TAU / 16;
      const out = (r0 * (1 - t) + 0.05) * Math.cos(TAU / 16);
      f.within([out * Math.cos(m) * 0.94, y + t * h, -out * Math.sin(m) * 0.94], [0, m + Math.PI / 2, 0], () => {
        f.pane('stained', archPts(w, w * 2.3), 0.12);
        orders(f, 0, 0, w, w * 2.3, 1, 0.16);
        f.sweep('gothic', [[-w * 0.95, w * 1.9], [0, w * 3.5], [w * 0.95, w * 1.9]].map(at0(0)), 0.2, 0.32, [0, 0, 1], { tone: 1.15 });
      });
    }
  }
  f.tube('iron', [[0, y + h, 0], [0, y + h + 2.6, 0]], [0.07, 0.03], 6, { tone: 1.6 });
  f.plank('iron', [-0.6, y + h + 1.7, 0], [0.6, y + h + 1.7, 0], 0.09, 0.05, { n: [0, 0, 1], tone: 1.6 });
}

// a square tower w wide standing on the frame's floor: stages of tall windows, stepped corner buttresses, a crown of pinnacles
function tower(f, w, H, stages, more = () => {}, shines = () => true) {
  const h = w / 2;
  for (let s = 0; s < 4; s++)
    f.within([0, 0, 0], [0, (s * Math.PI) / 2, 0], () => f.within([0, 0, h], [0, 0, 0], () => {
      const gaps = stages.flatMap((g) => g.xs.map((x) => [x, g.y, g.w, g.h, g]));
      wall(f, -h, h, -0.6, H, gaps);
      for (const [x, y, gw, gh, g] of gaps) {
        orders(f, x, y, gw, gh, 2, 0.2);
        lancet(f, [x, y, -0.32], 0, gw, gh, { kind: 'gothic', colour: 'stained', louvre: g.louvre, deep: 0.22 });
        reveal(f, x, y, gw, gh, 0.4);
        if (shines(s)) f.mark('ray', [x, y + gh * 0.5, 0.1], { w: gw * 0.8, h: gh * 0.85, long: 15, k: 0.8 });
      }
      for (const y of [...stages.map((g) => g.y - 0.9), H]) f.block('gothic', [0, y, 0.12], [w + 0.6, 0.34, 0.55], [0, 0, 0], { bevel: 0.09, tone: 1.15 });
      // a blind arcade under the crown
      for (let i = 0; i < 9; i++) f.sweep('gothic', archPts(w / 9 - 0.1, 1.6, 5).map(([x, y]) => [x + ((i - 4) * w) / 9, y + H - 2.1, 0.03]), 0.12, 0.16, [0, 0, 1], { tone: 1.15 });
      for (let i = -2; i <= 2; i++) f.block('gothic', [i * (w / 5), H + 0.8, 0], [w / 10, 1.3, 0.5], [0, 0, 0], { bevel: 0.06 });
      more(s);
    }));
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      for (const [y0, y1, k] of [[-0.6, H * 0.34, 2.5], [H * 0.34, H * 0.68, 2], [H * 0.68, H, 1.55]]) {
        f.block('gothic', [a * h, (y0 + y1) / 2, b * h], [k, y1 - y0, k], [0, 0, 0], { bevel: 0.07 });
        f.tube('gothic', [[a * h, y1 - 0.05, b * h], [a * h, y1 + 0.8, b * h]], [k * 0.72, k * 0.52], 4, {});
        for (const c of [0, 1]) f.sweep('gothic', archPts(k * 0.55, Math.min(6, (y1 - y0) * 0.6), 5).map(([x, y]) => (c ? [a * (h + k / 2), y + y0 + 1.4, b * h - a * x] : [a * h + b * x, y + y0 + 1.4, b * (h + k / 2)])), 0.13, 0.12, c ? [a, 0, 0] : [0, 0, b], { tone: 1.15 });
      }
      pinnacle(f, [a * h, H, b * h], 1.5, 8.5);
    }
}

// a rose window of radius R in the frame's z = 0
function rose(f, R) {
  f.pane('stained', ring(R, 40).slice(0, -1), -0.25);
  for (const [k, w, d] of [[1.1, 0.42, 0.5], [1.0, 0.24, 0.3], [0.62, 0.16, 0.2], [0.24, 0.2, 0.24]]) f.sweep('gothic', ring(R * k, 40).map(at0(-0.24)), w, d, [0, 0, 1], { closed: true, back: true, tone: 1.15 });
  for (let i = 0; i < 12; i++)
    f.within([0, 0, 0], [0, 0, (i / 12) * TAU], () => {
      f.plank('gothic', [0, R * 0.24, -0.18], [0, R * 0.98, -0.18], 0.14, 0.18, { n: [0, 0, 1], tone: 1.15 });
      f.sweep('gothic', ring(R * 0.115, 12).map(([x, y]) => [x, y + R * 0.82, -0.22]), 0.08, 0.16, [0, 0, 1], { closed: true, back: true, tone: 1.15 });
      f.within([0, 0, 0], [0, 0, TAU / 24], () => f.sweep('gothic', archPts(R * 0.25, R * 0.34, 5).map(([x, y]) => [x, y + R * 0.3, -0.22]), 0.08, 0.16, [0, 0, 1], { tone: 1.15 }));
    });
}

// the west front between the towers: the deep portal with its doors thrown back, the rose, the gable
function front(f) {
  const rad = 4.3;
  const Y = 20.5;
  for (const inside of [false, true])
    f.within([0, 0, inside ? 2 : 0], [0, inside ? 0 : Math.PI, 0], () => {
      const W = inside ? N : 7.6;
      const [pw, ph] = inside ? [5.6, 8.6] : [8.8, 12.4];
      courses(f, 'gothic', inside ? HIGH : 33, [() => -W, () => W], [[0, (y) => archHalf(pw, ph, y)], [0, (y) => Math.sqrt(Math.max(0, (rad * 1.04) ** 2 - (y - Y) ** 2))]], STONE);
      f.within([0, Y, 0], [0, 0, 0], () => rose(f, rad));
      if (inside) return orders(f, 0, 0, pw, ph, 2, 0.24);
      f.mark('ray', [0, Y, 0], { w: rad * 1.7, h: rad * 1.7, long: 34, k: 1.4 });
      f.mark('ray', [0, 4.6, -0.6], { w: 5, h: 7.6, long: 30, k: 1.5 });
      // orders of the portal, each on its own slim shafts, going in to the doorway
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const [w, h] = [mix(8.6, 5.8, t), mix(12.2, 8.8, t)];
        f.sweep('gothic', archPts(w, h, 11).map(at0(-0.05 - i * 0.29)), 0.36, 0.34, [0, 0, 1], { tone: [RED, 1.35, TEAL, CREAM, GOLD, 0.95][i] });
        for (const k of [-1, 1]) shaft(f, k * (w / 2 + 0.08), 0.16 - i * 0.29, FLOOR, h - 0.866 * w, 0.11);
      }
      // a steep gable over it, and the front's own with a row of blind arches under it
      f.sweep('gothic', [[-6.2, 9.8], [0, 18.2], [6.2, 9.8]].map(at0(0)), 0.5, 0.75, [0, 0, 1], { tone: 1.2 });
      for (let i = 1; i < 8; i++) for (const k of [-1, 1]) f.stone('gothic', [k * 6.2 * (1 - i / 8), 9.9 + 8.4 * (i / 8) + 0.3, 0.45], [0.5, 0.42, 0.5], [0.4, i, 0], { n: 2, round: 0.7, tone: 1.2 });
      pinnacle(f, [0, 17.8, 0.4], 0.8, 3.6);
      for (let i = 0; i < 9; i++) f.sweep('gothic', archPts(1.35, 4, 6).map(([x, y]) => [x + (i - 4) * 1.6, y + 27.2, 0.02]), 0.16, 0.26, [0, 0, 1], { tone: 1.15 });
      f.block('gothic', [0, 26.6, 0.15], [15, 0.4, 0.7], [0, 0, 0], { bevel: 0.1, tone: 1.15 });
      f.within([0, 33, 0], [0, 0, 0], () => {
        courses(f, 'gothic', 12.6, [(y) => -7.6 * (1 - y / 12.8), (y) => 7.6 * (1 - y / 12.8)], [[0, (y) => archHalf(1.9, 5.6, y - 1.6)]], STONE);
        lancet(f, [0, 1.6, -0.2], 0, 1.9, 5.6, { kind: 'gothic', colour: 'stained' });
        f.sweep('gothic', [[-7.9, -0.1], [0, 13.2], [7.9, -0.1]].map(at0(-0.4)), 0.55, 1, [0, 0, 1], { tone: 1.2 });
      });
      pinnacle(f, [0, 45.4, 0], 0.9, 4.5);
    });
  f.within([0, 0, 2.02], [0, 0, 0], () => reveal(f, 0, 0, 5.66, 8.68, 0.75));
  // the wall's thickness round it, and the worn sill you step over
  for (const [z, w, h] of [[1.62, 5.75, 8.75], [1.9, 5.75, 8.75]]) f.sweep('gothic', archPts(w + 0.62, h + 0.42, 11).map(at0(z)), 0.72, 0.4, [0, 0, 1], { tone: 1 });
  for (const [x0, x1] of [[-3.1, -1.05], [-1.05, 0.9], [0.9, 3.1]]) f.block('flag', [(x0 + x1) / 2, FLOOR - 0.27 + f.jit(0.006), 0.72], [x1 - x0 - 0.012, 0.56, 2.7], [0, f.jit(0.002), 0], { bevel: 0.03, wear: 0.02, tone: 0.9 + f.jit(0.1) });
  // the door leaves stand open inwards, cross-boarded and strapped
  for (const k of [-1, 1])
    f.within([k * 2.85, FLOOR, 2.1], [0, (k * -Math.PI) / 2 + k * 0.16, 0], () => {
      const L = 2.75;
      const top = (x) => 3.75 + Math.sqrt(Math.max(0, 5.6 ** 2 - (x + 2.8) ** 2)) * 0.88;
      for (let i = 0; i < 7; i++) {
        const x = (i + 0.5) * (L / 7);
        f.plank('red', [-k * x, 0.03, 0], [-k * x, top(L - x) - 0.6, 0], L / 7 + 0.006, 0.12, { n: [0, 0, 1], tone: 0.42 + f.jit(0.08) });
      }
      for (const y of [1, 3, 5]) {
        f.plank('iron', [0, y, 0.07], [-k * L * 0.94, y, 0.07], 0.16, 0.03, { n: [0, 0, 1], tone: 1.6 });
        f.plank('iron', [0, y, -0.07], [-k * L * 0.94, y, -0.07], 0.16, 0.03, { n: [0, 0, 1], tone: 1.6 });
        for (let i = 1; i < 7; i++) f.stone('iron', [-k * i * 0.4, y, 0.1], [0.1, 0.1, 0.08], [0, 0, 0], { n: 2, round: 1, tone: 1.8 });
      }
      f.tube('rust', ring(0.2, 12).map(([x, y]) => [x - k * 2.2, y + 1.9, 0.14]), 0.025, 6, { cap: false });
    });
}

// one side of the nave and its aisle, k -1 or 1, inside and out
function flank(f, k) {
  const ry = (-k * Math.PI) / 2;
  const L = BAY * BAYS;
  const mid = FROM + L / 2;
  // a bay's middle along a wall seen from its front, whichever way that runs
  const along = (i, face) => face * (FROM + (i + 0.5) * BAY - mid);
  const bays = Array.from({ length: BAYS }, (_, i) => i);
  // the nave's own wall: arcade, gallery and tall windows
  f.within([k * N, 0, mid], [0, ry, 0], () => {
    const u = (i) => along(i, k);
    const arcade = bays.map((i) => [u(i), 0, 4.1, 11]);
    const gallery = bays.flatMap((i) => [-1, 0, 1].map((q) => [u(i) + q * 1.25, 13.4, 1, 3.4]));
    const clear = bays.map((i) => [u(i), 19.2, 2.5, 8.6]);
    wall(f, -L / 2, L / 2, 0, HIGH, [...arcade, ...gallery, ...clear]);
    for (const [x, b, w, h] of arcade) {
      reveal(f, x, b, w, h, 1.7);
      orders(f, x, b, w, h, 2, 0.24);
    }
    for (const [x, b, w, h] of gallery) {
      f.within([x, b, -0.5], [0, 0, 0], () => f.pane('dark', archPts(w, h)));
      reveal(f, x, b, w, h, 0.5);
      f.sweep('gothic', archPts(w + 0.14, h + 0.1).map(([a, y]) => [a + x, y + b, 0]), 0.14, 0.18, [0, 0, 1], { tone: 1.2 });
    }
    for (const [x, b, w, h] of clear) {
      lancet(f, [x, b, -0.28], 0, w, h, { kind: 'gothic', colour: 'stained', deep: 0.26 });
      f.mark('ray', [x, b + h * 0.5, 0.1], { w: w * 0.8, h: h * 0.8, long: 15, k: 0.27 });
    }
    for (const y of [12.4, 18]) f.block('gothic', [0, y, 0.1], [L, 0.3, 0.45], [0, 0, 0], { bevel: 0.08, tone: 1.15 });
  });
  // toward the aisle
  f.within([k * (N + 1.7), 0, mid], [0, -ry, 0], () => {
    wall(f, -L / 2, L / 2, 0, 14, bays.map((i) => [along(i, -k), 0, 4.1, 11]));
    for (const i of bays) orders(f, along(i, -k), 0, 4.1, 11, 2, 0.24);
  });
  // the narrow walls by the towers
  f.within([k * N, 0, (2 + FROM) / 2], [0, ry, 0], () => {
    wall(f, -4, 4, 0, HIGH, []);
    f.sweep('gothic', archPts(5, 12, 9).map(at0(0.02)), 0.3, 0.3, [0, 0, 1], { tone: 1.2 });
    f.sweep('gothic', archPts(5, 9, 9).map(([x, y]) => [x, y + 15, 0.02]), 0.3, 0.3, [0, 0, 1], { tone: 1.2 });
  });
  // clustered piers, their inner shafts running up to the vault
  for (let i = 0; i <= BAYS; i++) {
    const z = FROM + i * BAY;
    const x = k * 7.55;
    f.tube('gothic', [[x, 0, z], [x, 0.5, z], [x, 0.7, z], [x, 7.5, z]], [1.32, 1.32, 0.98, 0.98], 12, { cap: false });
    for (let q = 0; q < 8; q++) {
      const a = (q / 8) * TAU + TAU / 16;
      shaft(f, x + 1.02 * Math.cos(a), z + 1.02 * Math.sin(a), 0.4, 7.5, 0.15, [7.5], [RED, 1.1, TEAL, 1.1][(q + i) % 4]);
    }
    for (const d of [-0.42, 0, 0.42]) shaft(f, k * (N - 0.12 - (d ? 0 : 0.12)), z + d, 0.4, 20, 0.15, [7.5, 20]);
    shaft(f, k * (A - 0.05), z, 0.2, 8, 0.2);
    f.block('gothic', [x, 7.72, z], [2.5, 0.26, 2.5], [0, 0, 0], { bevel: 0.07, tone: 1.2 });
  }
  // the aisle's outer wall, a window to each bay, seen from both sides
  for (const out of [false, true])
    f.within([k * (out ? A + 1.2 : A), 0, mid], [0, out ? -ry : ry, 0], () => {
      const u = (i) => along(i, out ? -k : k);
      const gaps = bays.map((i) => [u(i), 3, 2.3, 7.6]);
      wall(f, -L / 2, L / 2, out ? -0.6 : 0, 14, gaps);
      for (const [x, b, w, h] of gaps) {
        lancet(f, [x, b, -0.3], 0, w, h, { kind: 'gothic', colour: 'stained', deep: 0.28 });
        reveal(f, x, b, w, h, 0.32);
        if (out) orders(f, x, b, w, h, 1, 0.22);
        f.mark('ray', [x, b + h * 0.5, 0.1], { w: w * 0.85, h: h * 0.85, long: out ? 13 : 7, k: out ? 1 : 0.4 });
      }
      f.block('gothic', [0, 1.9, 0.12], [L, 0.32, 0.5], [0, 0, 0], { bevel: 0.1, tone: 1.15 });
      if (out) f.block('gothic', [0, 14, 0.16], [L, 0.5, 0.8], [0, 0, 0], { bevel: 0.12, tone: 1.15 });
    });
  // over the aisle outside: its roof, and the high wall with the windows' yellow in it
  f.sheet('lead', (u, v) => [k * mix(A + 1.4, N + 1.9, v), mix(14.2, 18.4, v), FROM - 0.2 + (L + 0.6) * u], 24, 4, { w: L, d: 7, flip: k > 0 });
  for (let i = 0; i <= L / 1.2; i++) f.plank('lead', [k * (A + 1.4), 14.26, FROM + i * 1.2], [k * (N + 1.9), 18.46, FROM + i * 1.2], 0.09, 0.09, { tone: 1.3 });
  f.within([k * (N + 1.9), 0, mid], [0, -ry, 0], () => {
    const u = (i) => along(i, -k);
    const gaps = bays.map((i) => [u(i), 19.2, 2.5, 8.6]);
    wall(f, -L / 2, L / 2, 17, HIGH + 0.6, gaps);
    for (const [x, b, w, h] of gaps) {
      lancet(f, [x, b, -0.3], 0, w, h, { kind: 'gothic', colour: 'stained', deep: 0.28 });
      orders(f, x, b, w, h, 1, 0.22);
      f.mark('ray', [x, b + h * 0.5, 0.1], { w: w * 0.9, h: h * 0.9, long: 20, k: 0.9 });
    }
    f.block('gothic', [0, HIGH + 0.6, 0.2], [L, 0.5, 0.9], [0, 0, 0], { bevel: 0.12, tone: 1.15 });
    for (let i = 0; i < L / 1.5; i++) f.block('gothic', [-L / 2 + (i + 0.5) * 1.5, HIGH + 1.4, 0.3], [0.75, 1.2, 0.35], [0, 0, 0], { bevel: 0.05 });
  });
  // flying buttresses, two arches to each pier
  for (let i = 0; i <= BAYS; i++) {
    const z = FROM + i * BAY;
    for (const [y0, y1, w, d] of [[-0.6, 9, 1.9, 2.9], [9, 17, 1.6, 2.4], [17, 23, 1.3, 1.9]]) {
      f.block('gothic', [k * 19.5, (y0 + y1) / 2, z], [d, y1 - y0, w], [0, 0, 0], { bevel: 0.08 });
      f.block('gothic', [k * 19.5, y1, z], [d + 0.3, 0.3, w + 0.3], [0, 0, 0], { bevel: 0.1, tone: 1.15 });
    }
    pinnacle(f, [k * 19.5, 23, z], 1.35, 8);
    for (const [a, b] of [[14.5, 21.4], [20.5, 28]]) {
      const arc = Array.from({ length: 11 }, (_, q) => {
        const t = q / 10;
        return [k * mix(18.4, 8.5, t), mix(a, b, Math.sin((t * Math.PI) / 2)), z - 0.42];
      });
      f.sweep('gothic', arc, 0.75, 0.84, [0, 0, 1], { tone: 1.05 });
      f.plank('gothic', [k * 18.6, a + 1.7, z], [k * 8.5, b + 1.2, z], 0.7, 0.35, { tone: 1.2 });
      for (let q = 1; q < 6; q++) {
        const t = q / 6.4;
        f.plank('gothic', [k * mix(18.4, 8.5, t), mix(a, b, Math.sin((t * Math.PI) / 2)), z], [k * mix(18.4, 8.5, t), mix(a + 1.7, b + 1.2, t), z], 0.24, 0.24, { n: [0, 0, 1] });
      }
    }
  }
  // the aisle's end wall, toward the choir
  for (const out of [false, true]) f.within([k * 11.6, 0, END + (out ? 1.4 : 0.1)], [0, out ? 0 : Math.PI, 0], () => wall(f, -4.1, 4.1, 0, 17, out ? [] : [[0, 2.8, 2.4, 7.4]]));
  f.within([k * 11.6, 0, END + 0.1], [0, Math.PI, 0], () => {
    lancet(f, [0, 2.8, -0.3], 0, 2.4, 7.4, { kind: 'gothic', colour: 'stained', deep: 0.28 });
    reveal(f, 0, 2.8, 2.4, 7.4, 0.34);
    orders(f, 0, 2.8, 2.4, 7.4, 1, 0.22);
  });
}

// the ceilings: ribbed vaults over nave and aisles, and the steep lead roof
function vaults(f) {
  const web = (x0, x1, z0, z1, foot, rise) => {
    const [cx, cz, hx, hz] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2];
    const at = (x, z) => foot + rise * Math.max(point((x - cx) / hx), point((z - cz) / hz));
    // four webs meeting along the ribs
    for (let s = 0; s < 4; s++) {
      const [c, q] = [Math.round(Math.cos((s * Math.PI) / 2)), Math.round(Math.sin((s * Math.PI) / 2))];
      f.sheet('gothic', (u, v) => {
        const [a, b] = [(2 * u - 1) * (1 - 0.998 * v), 1 - 0.998 * v];
        const [x, z] = [cx + hx * (a * c + b * q), cz + hz * (b * c - a * q)];
        return [x, at(x, z), z];
      }, 12, 9, { w: s % 2 ? 2 * hz : 2 * hx, d: s % 2 ? hx : hz, tone: 0.72, spread: 0.02 });
    }
    const rib = (pts, k) => f.tube('gothic', pts.map(([x, z]) => [x, at(x, z) - 0.07, z]), k, 6, { cap: false, tone: GOLD.map((v) => 0.8 * v) });
    const n = 14;
    const line = (a, b) => Array.from({ length: n + 1 }, (_, i) => [mix(a[0], b[0], i / n), mix(a[1], b[1], i / n)]);
    const w = 0.013 * (x1 - x0);
    rib(line([x0, z0], [x1, z1]), w + 0.07);
    rib(line([x1, z0], [x0, z1]), w + 0.07);
    rib(line([x0, z1 - 0.01], [x1, z1 - 0.01]), w + 0.12);
    f.stone('gothic', [cx, foot + rise - 0.25, cz], [0.9, 0.5, 0.9], [0, 0, 0], { n: 3, round: 0.8, tone: RED });
  };
  web(-N, N, 2, FROM, 20, 10);
  for (let i = 0; i < BAYS; i++) {
    const [z0, z1] = [FROM + i * BAY, FROM + (i + 1) * BAY];
    web(-N, N, z0, z1, 20, 10);
    for (const k of [-1, 1]) web(Math.min(k * (N + 1.7), k * A), Math.max(k * (N + 1.7), k * A), z0, z1, 8, 5.4);
  }
  const [y0, y1, z0, z1] = [HIGH + 0.8, 45, 0.3, END + 3];
  for (const k of [-1, 1]) {
    f.sheet('lead', (u, v) => [k * mix(9.3, 0, v), mix(y0, y1, v) - 0.7 * Math.sin(v * Math.PI) * (0.6 + 0.2 * Math.sin(u * 40)), mix(z0, z1, u)], 40, 8, { w: z1 - z0, d: 17, flip: k > 0 });
    for (let z = z0 + 0.4; z < z1; z += 1.3) f.plank('lead', [k * 9.32, y0, z], [0, y1 + 0.05, z], 0.1, 0.1, { bow: 0.7, seg: 6, tone: 1.3 });
  }
  for (let z = z0; z < z1; z += 1.3) f.stone('gothic', [0, y1 + 0.35, z], [0.22, 0.9, 0.5], [0, 0, 0], { n: 2, round: 0.5, tone: 1.2 });
}

// the round choir over the pit, its roof broken open to the light
function choir(f) {
  const half = APSE * Math.tan(Math.PI / SIDES) + 0.02;
  f.within([0, 0, PIT.z], [0, 0, 0], () => {
    for (let i = 0; i < SIDES; i++) {
      const a = side(i);
      if (!opens(i)) {
        // from inside, facing the pit
        f.within([APSE * Math.sin(a), 0, APSE * Math.cos(a)], [0, a + Math.PI, 0], () => {
          wall(f, -half, half, 0, 25.5, [[0, 5.2, 2.7, 15.5]]);
          lancet(f, [0, 5.2, -0.32], 0, 2.7, 15.5, { kind: 'gothic', colour: 'stained', deep: 0.3 });
          reveal(f, 0, 5.2, 2.7, 15.5, 0.34);
          orders(f, 0, 5.2, 2.7, 15.5, 1, 0.24);
          f.mark('ray', [0, 13, 0.1], { w: 2.3, h: 13, long: 12, k: 0.4 });
          for (let q = -1; q <= 1; q++) f.sweep('gothic', archPts(1.5, 3.6, 6).map(([x, y]) => [x + q * 1.66, y + 0.5, 0.02]), 0.16, 0.2, [0, 0, 1], { tone: 1.2 });
          f.block('gothic', [0, 4.5, 0.12], [2 * half, 0.32, 0.5], [0, 0, 0], { bevel: 0.08, tone: 1.2 });
        });
        const k = (APSE + 1.4) / APSE;
        f.within([(APSE + 1.4) * Math.sin(a), 0, (APSE + 1.4) * Math.cos(a)], [0, a, 0], () => {
          wall(f, -half * k, half * k, -0.6, 27, [[0, 5.2, 2.7, 15.5]]);
          lancet(f, [0, 5.2, -0.32], 0, 2.7, 15.5, { kind: 'gothic', colour: 'stained', deep: 0.3 });
          orders(f, 0, 5.2, 2.7, 15.5, 2, 0.22);
          f.mark('ray', [0, 13, 0.1], { w: 2.4, h: 14, long: 18, k: 0.9 });
          f.sweep('gothic', [[-half * k, 24.5], [0, 30.5], [half * k, 24.5]].map(at0(0)), 0.35, 0.5, [0, 0, 1], { tone: 1.2 });
          f.block('gothic', [0, 27, 0.15], [2 * half * k, 0.5, 0.9], [0, 0, 0], { bevel: 0.1, tone: 1.2 });
        });
      }
      const b = a + Math.PI / SIDES;
      const [s, c] = [Math.sin(b), Math.cos(b)];
      if (!opens(i) || !opens(i + 1)) {
        const R = (APSE + 0.05) / Math.cos(Math.PI / SIDES);
        shaft(f, (R - 0.25) * s, (R - 0.25) * c, 0, 24, 0.2, [12, 24]);
        for (const q of [-0.02, 0.02]) shaft(f, (R - 0.08) * Math.sin(b + q), (R - 0.08) * Math.cos(b + q), 0, 24, 0.13, [24], q > 0 ? RED : TEAL);
        f.within([(APSE + 2.6) * s, 0, (APSE + 2.6) * c], [0, b, 0], () => {
          for (const [y0, y1, w, d] of [[-0.6, 10, 1.7, 3], [10, 20, 1.4, 2.5], [20, 28, 1.1, 2]]) {
            f.block('gothic', [0, (y0 + y1) / 2, 0], [w, y1 - y0, d], [0, 0, 0], { bevel: 0.08 });
            f.block('gothic', [0, y1, 0], [w + 0.3, 0.3, d + 0.3], [0, 0, 0], { bevel: 0.1, tone: 1.15 });
          }
        });
        pinnacle(f, [(APSE + 2.6) * s, 28, (APSE + 2.6) * c], 1.2, 7, b);
      }
      // a rib up to the open eye
      const rib = Array.from({ length: 13 }, (_, q) => {
        const e = (q / 12) * (Math.PI / 2);
        const d = 4.2 + (APSE - 4.2) * Math.cos(e);
        return [d * s, 24 + 11.6 * Math.sin(e), d * c];
      });
      f.tube('gothic', rib, 0.21, 7, { cap: false, tone: GOLD.map((v) => 0.8 * v) });
    }
    const dome = (u, v, out) => {
      const [a, e] = [u * TAU, v * (Math.PI / 2)];
      const d = 4.2 + (APSE + 0.15 + out - 4.2) * Math.cos(e);
      return [d * Math.sin(a), 24.1 + out * 0.6 + 11.6 * Math.sin(e), d * Math.cos(a)];
    };
    f.sheet('gothic', (u, v) => dome(u, v, 0), 72, 14, { w: 90, d: 18, loop: true, flip: false, tone: 0.72 });
    // the roof over it: a lead cone broken off round the light
    const cone = (u, v) => {
      const a = u * TAU;
      const d = mix(APSE + 2.2, 4.4 + 0.9 * Math.sin(a * 5) + 0.5 * Math.sin(a * 11), v);
      return [d * Math.sin(a), mix(27, 42, v) + (v > 0.99 ? 0.8 * Math.sin(a * 7) : 0), d * Math.cos(a)];
    };
    f.sheet('lead', cone, 90, 9, { w: 100, d: 20, loop: true, flip: true });
    f.sheet('gothic', (u, v) => cone(u, v).map((q, i) => (i === 1 ? q - 0.4 : q * 0.985)), 60, 5, { w: 100, d: 20, loop: true, tone: 0.6 });
    for (let i = 0; i < SIDES * 2; i++) {
      const u = i / (SIDES * 2);
      f.plank('lead', cone(u, 0), cone(u, 0.985), 0.13, 0.13, { tone: 1.3 });
    }
    f.tube('gothic', ring(4.2, 30).map(([x, z]) => [x, 35.6, z]), 0.42, 8, { cap: false, tone: 1.25 });
  });
  // the great arch between nave and choir
  for (const out of [false, true])
    f.within([0, 0, END + (out ? 1.7 : 0.4)], [0, out ? 0 : Math.PI, 0], () => {
      wall(f, -9, 9, 0, 36, [[0, 0, 12.7, 27.5]]);
      if (!out) (orders(f, 0, 0, 12.7, 27.5, 3, 0.26), reveal(f, 0, 0, 12.7, 27.5, 1.4));
    });
}

// the floors: old uneven cobbles in the nave and aisles, rings of worn flags stepping up to the pit
function floors(f) {
  // trodden hollow along the way, heaved and sunk elsewhere; its stones are cut in the light
  const lie = (x, z) => FLOOR - 0.03 + 0.07 * (f.lump(x * 0.45 + 50, z * 0.45 + 50) - 0.5) - 0.02 * Math.exp(-x * x);
  const lay = (x0, x1, z0, z1) => f.sheet('flag', (u, v) => {
    const [x, z] = [mix(x0, x1, u), mix(z0, z1, v)];
    return [x, lie(x, z), z];
  }, Math.round((x1 - x0) / 0.7), Math.round((z1 - z0) / 0.7), { w: x1 - x0, d: z1 - z0 });
  lay(-7.6, 7.6, 1.9, END + 2.2);
  // what is left of a long red runner up the nave: rucked, burnt through and torn off short
  for (const [z0, z1, seed] of [[4.6, 21.5, 3], [24.4, 39.2, 17], [40.6, 56.5, 29]]) {
    const wide = 1.28;
    const at = (u, v) => [mix(-wide, wide, u), mix(z0, z1, v)];
    const holed = (u, v) => {
      const [x, z] = at(u, v);
      const e = Math.min(u, 1 - u) * 2 * wide;
      const n = f.lump(x * 1.1 + seed, z * 0.8 + seed) * 0.7 + f.lump(x * 3.7 + 9, z * 3.7 + 9) * 0.3;
      return n > 0.74 || e < 0.16 * f.lump(z * 2.3 + seed, 4) - 0.03 || Math.min(v, 1 - v) * (z1 - z0) < 1.3 * f.lump(x * 2.1 + 7, seed);
    };
    const [nu, nv] = [26, Math.round((z1 - z0) * 8)];
    f.sheet('cloth', (u, v) => {
      const [x, z] = at(u, v);
      const ruck = 0.07 * Math.max(0, f.lump(x * 0.7 + seed, z * 1.9 + seed) - 0.62) * 2.6;
      return [x + 0.05 * Math.sin(z * 0.9), Math.max(lie(x, z), FLOOR - 0.035) + 0.028 + ruck, z];
    }, nu, nv, { w: 2 * wide, d: z1 - z0, skip: holed, flip: false, tone: [0.24, 0.036, 0.03], shade: (u, v) => {
      // ash and boot-dirt ground into it, darkest up the middle, a paler border and a row of lozenges
      const [x, z] = at(u, v);
      const dirt = 0.35 + 0.9 * f.lump(x * 2.3 + 20, z * 1.7 + seed) * (0.6 + 0.8 * f.lump(x * 6 + 5, z * 5));
      const gem = Math.abs(x) / 0.34 + Math.abs((((z % 1.5) + 1.5) % 1.5) - 0.75) / 0.5;
      return dirt * (Math.abs(Math.abs(u - 0.5) - 0.4) < 0.035 ? 2.2 : gem > 0.72 && gem < 1 ? 1.9 : 1);
    } });
  }
  for (const k of [-1, 1]) lay(Math.min(k * 7.6, k * (A + 0.1)), Math.max(k * 7.6, k * (A + 0.1)), FROM - 0.2, END + 0.6);
  // setts heaved out of it and lying about
  for (let i = 0; i < 420; i++) {
    const [x, z] = [(f.r() * 2 - 1) * (A - 0.8), 2.5 + 56 * f.r()];
    if (Math.abs(x) < 1.2 || (z < 11 && Math.abs(x) > 6)) continue;
    const s = 0.2 + 0.2 * f.r();
    f.stone('flag', [x, FLOOR + 0.02 + 0.05 * f.r(), z], [s * 1.2, 0.16, s], [f.jit(0.35), f.r() * 6, f.jit(0.35)], { n: 3, round: 0.45, rough: 0.06, tone: 0.9 + f.jit(0.3) });
  }
  f.within([0, 0, PIT.z], [-Math.PI / 2, 0, 0], () => {
    const bands = [[PIT.r, 7.6, 3], [7.6, 9.5, 2], [9.5, 11.5, 1], [11.5, 13.1, 0], [13.1, 14.75, 0]];
    for (const [r0, r1, up] of bands) {
      const n = Math.round((TAU * r1) / 1.7);
      const turn = f.r();
      for (let i = 0; i < n; i++) {
        const [a, b] = [((i + turn + 0.006) / n) * TAU, ((i + turn + 0.994) / n) * TAU];
        const pts = [[r0 + 0.012, a], [r1 - 0.012, a], [r1 - 0.012, (a + b) / 2], [r1 - 0.012, b], [r0 + 0.012, b], [r0 + 0.012, (a + b) / 2]].map(([q, t]) => [q * Math.cos(t), q * Math.sin(t)]);
        // some of them sunk or cracked loose
        const loose = f.r() < 0.16 ? 0.035 : 0.004;
        f.within([0, 0, FLOOR + STEP * up - loose * f.r() + f.jit(0.006)], [f.jit(loose * 0.5), f.jit(loose * 0.5), 0], () => f.slab('flag', pts, 0.5, { tone: 1 + f.jit(0.22) }));
      }
      if (up) f.tube('brass', ring(r1 + 0.012, 64).map(([x, y]) => [x, y, FLOOR + STEP * up - 0.05]), 0.022, 5, { cap: false });
    }
  });
}

// the pit: a wall of cut stone going down into raw rock, ribbed with old bone, and red haze where it should end
function pit(f) {
  const { r, jit } = f;
  const top = FLOOR + 3 * STEP;
  f.within([0, 0, PIT.z], [0, 0, 0], () => {
    // the kerb you stand at
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU;
      f.block('gothic', [HOLD * Math.sin(a), top + 0.27, HOLD * Math.cos(a)], [(TAU * HOLD) / n - 0.03, 0.55, 0.5], [0, a, 0], { bevel: 0.06, wear: 0.03, tone: 1.1 });
    }
    f.sheet('gothic', (u, v) => {
      const [a, y] = [u * TAU, -12 * v];
      const q = PIT.r - 0.02 + 0.09 * Math.sign(Math.sin(y * 5.2)) * (v > 0.02 ? 1 : 0) + 0.2 * v;
      return [q * Math.sin(a), top + y, q * Math.cos(a)];
    }, 72, 40, { w: 38, d: 12, loop: true, flip: true });
    f.sheet('cavern', (u, v) => {
      const [a, y] = [u * TAU, -11.6 - 118 * v];
      const q = 6.36 + 1.4 * v + (0.9 * Math.min(1, v * 14) + v) * (f.lump(20 + 5 * Math.cos(a) + 5, 20 + y * 0.16 + 5 * Math.sin(a)) - 0.45) + 0.6 * Math.min(1, v * 14) * (f.lump(9 + 13 * Math.cos(a), y * 0.4 + 13 * Math.sin(a)) - 0.5);
      return [q * Math.sin(a), top + y, q * Math.cos(a)];
    }, 48, 90, { w: 40, d: 118, loop: true, flip: true, tone: 0.8 });
    f.within([0, top - 129, 0], [-Math.PI / 2, 0, 0], () => f.slab('void', ring(9, 24).slice(0, -1), 0.2));
    // ribs bent in from the walls, pair under pair, along a spine down the far side
    for (let i = 0; i < 17; i++) {
      const y = top - 4 - i * 2.6;
      const long = 4.6 + 1.1 * Math.sin(i * 0.8);
      for (const k of [-1, 1]) {
        const pts = Array.from({ length: 9 }, (_, q) => {
          const t = q / 8;
          const a = k * (0.12 + 1.95 * t);
          const d = 5.9 - 1.6 * Math.sin(t * Math.PI) - 1.3 * t;
          return [d * Math.sin(a), y - 1.1 * long * t * t + jit(0.06), d * Math.cos(a)];
        });
        f.tube('bone', pts, pts.map((_, q) => 0.24 * (1 - q / 8) ** 0.7 + 0.035), 8, { rough: 0.2 });
      }
      f.stone('bone', [0, y + 0.1, 5.7], [0.9, 0.75, 0.8], [jit(0.2), 0, 0], { n: 3, round: 0.6, rough: 0.14 });
      f.block('bone', [0, y, 5.05], [0.16, 0.34, 0.9], [0.5, 0, 0], { bevel: 0.05 });
    }
    // iron rungs and broken brackets where men once worked
    for (let i = 0; i < 26; i++) f.tube('rust', [[-6.3, top - 0.6 - i * 0.42, 0.24], [-5.6, top - 0.6 - i * 0.42, 0.24], [-5.6, top - 0.6 - i * 0.42 + jit(0.02), -0.24], [-6.3, top - 0.6 - i * 0.42, -0.24]], 0.022, 5);
    // a machine arm: jointed segments climbing out of the dark and bending in over the pit
    const arm = (a, H, reach, k) => {
      const bend = Array.from({ length: 12 }, (_, q) => {
        const t = q / 11;
        const d = 5.1 + 1.0 * Math.sin(t * Math.PI * 0.9) - reach * t ** 2.4;
        const b = a + 0.24 * k * Math.sin(t * 4);
        return [d * Math.sin(b), mix(top - 9, H, t), d * Math.cos(b)];
      });
      // bolted to the wall where it starts
      f.within([5.55 * Math.sin(a), top - 9, 5.55 * Math.cos(a)], [0, a, 0], () => {
        f.block('iron', [0, 0, 0.1], [1.1, 1.3, 1.5], [0, 0, 0], { bevel: 0.08, tone: 1.5 });
        for (const u of [-0.42, 0.42]) for (const v of [-0.5, 0.5]) f.tube('steel', [[u, v, -0.72], [u, v, -0.62]], 0.07, 6, { tone: 1.2 });
      });
      for (let q = 0; q < 11; q++) {
        const [p, n1] = [bend[q], bend[q + 1]];
        const w = mix(0.46, 0.17, q / 11);
        const l = Math.hypot(n1[0] - p[0], n1[1] - p[1], n1[2] - p[2]);
        const go = p.map((v, i) => n1[i] - v);
        f.along(p, go, () => {
          f.tube('obsidian', [[0, 0.06, 0], [0, 0.2, 0], [0, l * 0.5, 0], [0, l * 0.82, 0], [0, l * 0.9, 0]], [w * 0.7, w, w * 0.82, w * 0.95, w * 0.6], 10, { tone: 1.5 });
          f.tube('steel', [[-w * 1.06, 0, 0], [w * 1.06, 0, 0]], w * 0.62, 12, {});
          for (const s of [-1, 1]) f.tube('brass', [[s * w * 0.75, l * 0.15, w * 0.6], [s * w * 0.62, l * 0.85, w * 0.5]], 0.035, 5, { cap: false });
        });
      }
      const tip = bend[11];
      const go = tip.map((v, i) => v - bend[10][i]);
      f.along(tip, go, () => {
        f.stone('obsidian', [0, 0.1, 0], [0.5, 0.42, 0.5], [0, 0, 0], { n: 4, round: 0.9, rough: 0.02, tone: 1.5 });
        for (let c = 0; c < 3; c++) {
          const b = (c / 3) * TAU + a;
          f.tube('steel', [[0.16 * Math.cos(b), 0.2, 0.16 * Math.sin(b)], [0.42 * Math.cos(b), 0.6, 0.42 * Math.sin(b)], [0.34 * Math.cos(b), 1.05, 0.34 * Math.sin(b)], [0.06 * Math.cos(b), 1.5, 0.06 * Math.sin(b)]], [0.09, 0.08, 0.055, 0.008], 6, { tone: 1.3 });
        }
        f.stone('glow:cyan', [0, 0.34, 0], [0.2, 0.16, 0.2], [0, 0, 0], { n: 3, round: 1, rough: 0 });
      });
      // hoses strapped along it
      for (const s of [-1, 1]) f.tube('rubber', bend.map((p, q) => [p[0] + 0.4 * s * Math.cos(a) * (1 - q / 14) + jit(0.08), p[1] + jit(0.1), p[2] - 0.4 * s * Math.sin(a) * (1 - q / 14) + jit(0.08)]), 0.07, 6, { cap: false });
    };
    for (const [a, H, reach, k] of [[0.35, 15.5, 4.4, 1], [1.25, 11, 2.9, -1], [2.0, 17.5, 4.9, 1], [-0.55, 12.5, 3.5, -1], [-1.35, 18.5, 4.8, 1], [-2.1, 10, 2.2, -1], [2.72, 7.5, 0.8, 1], [-2.75, 8.5, 1.2, -1]]) arm(a, H, reach, k);
    // cables out of the dark, twisted round each other, up to the broken eye and lashed over its rim
    for (let i = 0; i < 13; i++) {
      const [a, q, turn] = [(i / 13) * TAU, 0.5 + 0.9 * r(), 0.6 + 0.8 * r()];
      f.tube(i % 4 ? 'rubber' : 'copper', [...Array.from({ length: 30 }, (_, n1) => {
        const t = n1 / 29;
        const y = mix(-64, 34.6, t);
        const wide = Math.max(0, (y - 20) / 14.6);
        const d = mix(q * (1 + 0.4 * Math.max(0, -y / 30)), 3.7, wide * wide);
        const b = a + turn * (1 - t) * 9;
        return [d * Math.sin(b), y, d * Math.cos(b)];
      }), [3.95 * Math.sin(a), 35.9, 3.95 * Math.cos(a)], [4.5 * Math.sin(a), 35.95, 4.5 * Math.cos(a)], [4.75 * Math.sin(a), 35.3, 4.75 * Math.cos(a)]], 0.05 + 0.07 * r(), 6, { cap: false });
    }
    // and out over the kerb, across the floor to the tanks and the consoles
    for (let i = 0; i < 44; i++) {
      const a = r() * TAU;
      const near = i < 30 ? TANKS[i % TANKS.length] : Math.PI + jit(0.4);
      const [r0, r1] = [5.7, i < 30 ? 12.4 : 14 + 10 * r()];
      const wig = jit(0.35);
      // out of a hole in the pit's wall, up it and over
      const b0 = i < 30 ? near + 0.5 * (a / TAU - 0.5) : near;
      const out = [[6.5, top - 3.4], [5.8, top - 3.3]].map(([d, y]) => [d * Math.sin(b0), y + 0.03 * (i % 3), d * Math.cos(b0)]);
      f.tube('rubber', [...out, ...Array.from({ length: 13 }, (_, q) => {
        const t = q / 12;
        const b = i < 30 ? mix(near + jit(0.02) + 0.5 * (a / TAU - 0.5), near, t) + wig * Math.sin(t * Math.PI) : near + wig * Math.sin(t * 5);
        const d = mix(r0, r1, t);
        const lift = d < 6.2 ? top - 3 * (1 - t * 12) : d < 7 ? top + 0.62 : churchDeck(d, PIT.z) + 0.05;
        return [d * Math.sin(b), lift + 0.03 * (i % 3), d * Math.cos(b)];
      })], 0.045 + 0.06 * r(), 6, { cap: false });
    }
  });
}

// a console with a green screen on an iron stand
function console_(f, p, yaw, s = 1) {
  f.within(p, [0, yaw, 0], () => {
    f.block('obsidian', [0, 0.42 * s, 0], [0.74 * s, 0.84 * s, 0.5 * s], [0, 0, 0], { bevel: 0.03, taper: 0.12, tone: 1.7 });
    f.within([0, 0.98 * s, 0.06 * s], [-0.95, 0, 0], () => {
      f.block('obsidian', [0, 0, 0], [0.8 * s, 0.46 * s, 0.08], [0, 0, 0], { bevel: 0.02, tone: 1.6 });
      for (let i = 0; i < 24; i++) f.block(i % 7 ? 'steel' : 'copper', [((i % 8) - 3.5) * 0.085 * s, (Math.floor(i / 8) - 1) * 0.11 * s, 0.05], [0.055 * s, 0.05 * s, 0.03], [0, 0, 0], { bevel: 0.006, tone: 1.2 });
    });
    f.within([0, 1.4 * s, -0.12 * s], [-0.16, 0, 0], () => {
      f.block('obsidian', [0, 0, -0.1], [0.82 * s, 0.6 * s, 0.26], [0, 0, 0], { bevel: 0.05, tone: 1.6 });
      f.pane('screen', [[-0.33, -0.22], [0.33, -0.22], [0.33, 0.22], [-0.33, 0.22]].map((q) => q.map((v) => v * s)), 0.035);
    });
    f.tube('rubber', [[0, 1.2 * s, -0.24], [0.1, 0.6, -0.42], [0.25, 0.06, -0.5], [0.9, 0.04, -0.4]], 0.03, 5, { cap: false });
  });
}

// what hangs and stands in it whatever was moved: baskets of fire on chains, consoles at the pit, candles in their hundreds
function furnish(f) {
  const { r, jit } = f;
  for (const k of [-1, 1]) {
    // fire baskets down the nave
    for (let i = 0; i < 4; i++) {
      const z = FROM + BAY * (1 + i * 2);
      const y = 8.2 + 0.9 * (i % 2);
      f.within([k * 4.4, y, z], [0, i, 0], () => {
        for (const [q, h] of [[0.36, 0], [0.55, 0.42], [0.66, 0.8]]) f.tube('iron', ring(q, 18).map(([x, w]) => [x, h, w]), 0.035, 6, { cap: false, tone: 1.6 });
        for (let q = 0; q < 12; q++) {
          const t = (q / 12) * TAU;
          f.tube('iron', [[0.1 * Math.cos(t), -0.12, 0.1 * Math.sin(t)], [0.36 * Math.cos(t), 0, 0.36 * Math.sin(t)], [0.55 * Math.cos(t), 0.42, 0.55 * Math.sin(t)], [0.66 * Math.cos(t), 0.8, 0.66 * Math.sin(t)], [0.74 * Math.cos(t), 1.0, 0.74 * Math.sin(t)]], [0.022, 0.024, 0.024, 0.024, 0.006], 5, { cap: false, tone: 1.6 });
        }
        for (let q = 0; q < 11; q++) f.stone('glow:ember', [jit(0.32), 0.16 + 0.3 * r(), jit(0.32)], [0.28, 0.2, 0.26], [r(), r() * 3, 0], { n: 2, rough: 0.3 });
        for (let q = 0; q < 3; q++) {
          const t = (q / 3) * TAU;
          chain(f, [0.64 * Math.cos(t), 0.82, 0.64 * Math.sin(t)], [0, 2.5, 0], 0.06);
        }
        chain(f, [0, 2.5, 0], [0, vaultAt(4.4, z) - y + 0.05, 0], 0.16);
        f.mark('fire', [0, 0.35, 0], { size: 0.8, wide: 0.46, wild: true });
      });
    }
  }
  // long banners let down from the gallery between the bays, faded, some torn away
  for (const k of [-1, 1]) for (let i = 0; i <= BAYS; i++) {
    if ((i * 5 + (k > 0 ? 2 : 0)) % 7 === 3) continue;
    const [z, l, w] = [FROM + i * BAY, 3 + 2.9 * r(), 0.62];
    const [x, seed] = [k * 6.08, 5 + i * 3.1 + k];
    const dye = [[0.34, 0.045, 0.04], [0.05, 0.17, 0.18], [0.42, 0.25, 0.06], [0.2, 0.05, 0.13]][(i + (k > 0 ? 1 : 0)) % 4];
    f.tube('iron', [[x, 12.02, z - w - 0.16], [x, 12.02, z + w + 0.16]], 0.03, 7, { tone: 1.6 });
    for (const e of [-1, 1]) f.tube('iron', [[x, 12.02, z + e * (w + 0.08)], [k * 6.5, 12.3, z + e * (w + 0.08)]], 0.022, 5, { tone: 1.6 });
    const torn = (u, v) => v > 0.8 + 0.2 * f.lump(u * 5 + seed, 3) - 0.32 * Math.max(0, f.lump(u * 2 + seed, 8) - 0.55) || f.lump(u * 3 + seed, v * 9 + seed) > 0.8;
    const trim = (u, v) => (Math.min(u, 1 - u) < 0.09 || (v > 0.1 && v < 0.13) ? 2.6 : Math.abs(Math.hypot((u - 0.5) * 2 * w, (v - 0.34) * l) - 0.34) < 0.05 || (Math.abs(u - 0.5) < 0.03 && Math.abs(v - 0.34) * l < 0.7) || (Math.abs((v - 0.34) * l) < 0.04 && Math.abs(u - 0.5) * 2 * w < 0.5) ? 3 : 1) * (0.75 + 0.5 * f.lump(u * 6 + seed, v * 12));
    for (const flip of [false, true]) f.sheet('cloth', (u, v) => [x + k * (flip ? 0.012 : 0) + 0.06 * Math.sin(u * 9 + seed) * v + 0.1 * Math.sin(v * 2.4 + seed) * v, 12.03 - l * v, z + (u - 0.5) * 2 * w * (1 - 0.06 * v)], 22, Math.round(l * 9), { w: 2 * w, d: l, flip: flip === k > 0, skip: torn, whole: true, tone: dye, shade: trim });
  }
  for (const [a, d] of [[2.62, 9.0], [-2.62, 9.0], [0.17, 10.6], [-0.17, 10.6]]) console_(f, [d * Math.sin(a), churchDeck(d * Math.sin(a), PIT.z + d * Math.cos(a)), PIT.z + d * Math.cos(a)], a, 1.1);
  // candles: banks down both sides of the way, round the steps, on the kerb, by every pier
  const floor = (x, z) => churchDeck(x, z) + (Math.hypot(x, z - PIT.z) < 14 ? 0 : -0.02);
  for (const k of [-1, 1]) {
    for (let i = 0; i < 118; i++) {
      const z = 5 + (i / 118) * 52 + jit(0.25);
      // some stretches burnt out or kicked over
      if (f.lump(z * 0.5 + 30, k * 9 + 30) < 0.4) continue;
      candle(f, [k * (1.75 + 0.55 * r()), floor(k * 2, z), z], 0.07 + 0.3 * r() ** 2);
    }
    for (let i = 0; i <= BAYS; i++)
      for (let c = 0; c < 4; c++) {
        const [x, z] = [k * (6.1 + jit(0.12)), FROM + i * BAY + jit(0.9)];
        candle(f, [x, floor(x, z), z], 0.12 + 0.4 * r());
      }
  }
  for (const [d, n] of [[7.2, 34], [9.2, 50], [11.2, 58], [13.4, 24]])
    for (let i = 0; i < n; i++) {
      const a = ((i + r() * 0.7) / n) * TAU;
      if (Math.abs(Math.sin(a) * d) < 1.7 && Math.cos(a) < 0) continue;
      const q = d + jit(0.2);
      const [x, z] = [q * Math.sin(a), PIT.z + q * Math.cos(a)];
      candle(f, [x, floor(x, z), z], 0.08 + 0.34 * r() ** 2);
    }
  for (let i = 0; i < 40; i++) {
    const a = r() * TAU;
    candle(f, [(HOLD + jit(0.12)) * Math.sin(a), FLOOR + 3 * STEP + 0.545, PIT.z + (HOLD + jit(0.12)) * Math.cos(a)], 0.06 + 0.22 * r());
  }
}

// the clock tower on its own rock beside the front
function clock(f) {
  const { x, z, foot } = CHURCH.clock;
  f.within([x, foot - CHURCH.y, z], [0, 0.12, 0], () => {
    tower(f, 8, 47, [{ y: 4, w: 1.7, h: 8, xs: [0] }, { y: 18, w: 1.5, h: 9, xs: [-1.5, 1.5] }], () => {
      f.within([0, 38, 0.12], [0, 0, 0], () => {
        const R = 2.9;
        f.pane('dial', ring(R, 40).slice(0, -1), 0.02);
        for (const [k, w, d] of [[1.09, 0.4, 0.42], [0.99, 0.12, 0.2], [0.72, 0.06, 0.1]]) f.sweep('gothic', ring(R * k, 40).map(at0(0.01)), w, d, [0, 0, 1], { closed: true, back: true, tone: 1.2 });
        for (let i = 0; i < 60; i++) f.within([0, 0, 0.05], [0, 0, (i / 60) * TAU], () => f.plank('iron', [0, R * (i % 5 ? 0.9 : 0.76), 0], [0, R * 0.96, 0], i % 5 ? 0.03 : 0.12, 0.03, { n: [0, 0, 1] }));
        for (const [a, l, w] of [[-2.13, 1.6, 0.17], [-0.78, 2.35, 0.11]]) f.within([0, 0, 0.12], [0, 0, a], () => {
          f.plank('iron', [0, -0.5, 0], [0, l * 0.8, 0], w, 0.04, { n: [0, 0, 1] });
          f.slab('iron', [[-w * 1.1, l * 0.78], [w * 1.1, l * 0.78], [0, l]], 0.04);
        });
        f.tube('iron', [[0, 0, 0.05], [0, 0, 0.22]], 0.18, 12);
      });
    });
    spire(f, 47.4, 4.6, 24);
  });
}

// the whole of it, standing in the cave
export function cathedral(f) {
  f.within([0, CHURCH.y, CHURCH.z], [0, 0, 0], () => {
    front(f);
    for (const k of [-1, 1]) {
      f.within([k * 13, 0, 4.5], [0, 0, 0], () => {
        tower(f, 11, 52, [{ y: 3.4, w: 2.2, h: 9, xs: [0] }, { y: 17.5, w: 2, h: 12, xs: [-2.1, 2.1] }, { y: 34.5, w: 2.2, h: 13, xs: [-2.4, 2.4] }], undefined, (s) => s === 2 || s === (k > 0 ? 1 : 3));
        spire(f, 52.4, 6, 30);
      });
      flank(f, k);
    }
    vaults(f);
    choir(f);
    floors(f);
    pit(f);
    furnish(f);
    serverLab(f, { deck: churchDeck, wicks: (p, h) => candle(f, p, h), pit: PIT.z, vault: vaultAt });
    clock(f);
  });
}
