// The wreck of a lab in the cathedral: racks of servers with their lights still changing, batteries, a control base knocked together from pews under a great cracked screen, and the vines and fallen stone among it; metres from the portal, +z going in

import { chain } from './works.js';
import { ring } from './halls.js';
import { armLamp, centrifuge, flask, jar, meter, microscope, opened, recorder, specimen, still, tubesRack } from './instruments.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const FLAT = [0, 0, 0];

// the research tables at the front of the nave: [x, z, turned, what is on it]
export const BENCHES = [[-4.4, 13.5, 0.05, 'scopes'], [4.4, 13.6, -0.07, 'specimen'], [-4.4, 20, -0.05, 'glass'], [4.4, 19.9, 0.06, 'scan']];
// between them: a board of plans and a box of light with films on it, [x, z, turned, which]
export const STANDS = [[-4.7, 16.8, Math.PI - 0.55, 'plans'], [4.8, 16.8, Math.PI + 0.6, 'films']];
const about = ([x, z, turn], a, b) => [x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn)];
// the pews as they were left: [x, z, turned, how it lies]; 0 stands, 1 on its back, 2 up on its end, 3 broken in two
export const PEWS = [
  [-4.1, 10.3, 0.06, 0], [4.2, 10.2, -0.1, 3], [-4.3, 23.4, 0.16, 1],
  // two to a research table, their backs together
  ...BENCHES.flatMap((q) => [[...about(q, 0, -0.82), Math.PI + q[2], 0], [...about(q, 0, 0.82), q[2], 0]]),
  // the control base: two to a table, their backs together
  ...[-1, 1].flatMap((k) => [27, 34, 41].flatMap((z) => [[k * 4.4, z - 0.82, Math.PI, 0], [k * 4.4, z + 0.82, 0, 0]])),
  // thrown on a heap before the choir
  [5.3, 52.4, 0.9, 1], [5, 53.6, -0.5, 2], [5.9, 51, 1.7, 0], [-5.6, 56.2, 1.2, 1],
];
export const TABLES = [-1, 1].flatMap((k) => [27, 34, 41].map((z) => [k * 4.4, z]));
const PEW = 2.7;
// the racks along the aisles: [x, z, turned, tall, tilt, roll]
export const RACKS = [];
for (const k of [-1, 1])
  for (let i = 0; i < 8; i++) {
    const n = [5, 4, 5, 5, 4, 5, 5, 3][(i + (k > 0 ? 3 : 0)) % 8];
    for (let j = 0; j < n; j++) {
      const w = Math.sin(i * 7.7 + j * 3.1 + k);
      RACKS.push([k * (13.55 + 0.1 * w), 13 + 6 * i + (j - (n - 1) / 2) * 0.93, (-k * Math.PI) / 2 + 0.07 * w, 2.05 + 0.5 * Math.abs(Math.sin(i * 3 + j * 5.3)), i % 3 === 1 && j === 1 ? 0.16 : 0, 0.02 * w]);
    }
    // a second row, back to the nave, where the aisle is wide enough to walk between
    if (i > 1 && i < 6) for (let j = 0; j < 3; j++) RACKS.push([k * 10.5, 13 + 6 * i + (j - 1) * 0.93, (k * Math.PI) / 2, 2.2 + 0.3 * ((i + j) % 2), 0, i === 3 && j === 2 ? 0.12 * k : 0]);
  }
// the towers of them round the choir: how far round, and how many high
export const TOWERS = [1, 2, 3, 4, 5, -1, -2, -3, -4, -5].map((i) => [(i / 18) * TAU, 2 + ((i * i + 1) % 3 ? 1 : 0)]);
// banks of batteries: [x, z, turned]
export const BATTERIES = [[-10.6, 14.6, 0], [10.6, 20, 0], [-10.6, 50.4, 0], [10.6, 55.4, 0], [10.6, 13.6, 0]];
// stone come down from the vaults: [x, z, how wide]
export const FALLS = [[-10.7, 21.6, 1.9], [5.6, 23.2, 1.2], [-5.5, 47.6, 1.4], [11, 49.4, 2], [-11.2, 57, 1.5]];

// every tube screen: [x, z, turned, how big], none in another; three to a table one way, two the other, four on each wing of the desk
const DESK = { x: 4.1, z: 47.4, turn: 0.3 };
const ON = {
  scopes: [[-1.04, -0.48, Math.PI + 0.18, 0.92], [1.02, 0.5, -0.16, 0.96]],
  specimen: [[1.06, -0.5, Math.PI - 0.2, 0.86], [1.04, 0.5, -0.2, 0.98]],
  glass: [[-1.06, -0.5, Math.PI + 0.2, 0.86], [1.04, 0.5, -0.18, 0.9]],
  scan: [[-1.02, 0.5, 0.16, 1], [-1.02, -0.5, Math.PI + 0.1, 0.9], [-0.24, -0.52, Math.PI - 0.05, 0.86]],
};
export const SCREENS = [
  ...BENCHES.flatMap((q) => ON[q[3]].map(([a, b, yaw, s]) => [...about(q, a, b), q[2] + yaw, s])),
  ...TABLES.flatMap(([x, z], t) => [[-0.98, -0.5, Math.PI + 0.2, 0.92], [-0.06, -0.56, Math.PI - 0.06, 1.08], [0.92, -0.5, Math.PI - 0.24, 0.86], [-0.62, 0.52, 0.16, 1.02], [0.58, 0.5, -0.2, 0.9]].filter((_, i) => (i + t * 2) % 7 !== 6).map(([a, b, yaw, s]) => [x + a, z + b, yaw, s])),
  ...[-1, 1].flatMap((k) => [-1.42, -0.5, 0.48, 1.4].map((a, i) => {
    const yaw = Math.PI - k * DESK.turn;
    const [b, c, s] = [-0.36, Math.cos(yaw), Math.sin(yaw)];
    return [k * DESK.x + a * c + b * s, DESK.z - a * s + b * c, yaw + 0.05 * (i - 1.5), 1.05];
  })),
];

// what of it stops you, as turned blocks
export function labSolids(pit) {
  const out = [];
  const add = (x, z, w, d, yaw = 0) => out.push({ x, z, w, d, yaw });
  for (const [x, z, turn] of BENCHES) add(x, z, 2.9, 2.7, turn);
  for (const [x, z, turn] of STANDS) add(x, z, 1.8, 0.6, turn);
  for (const [x, z, yaw, how] of PEWS) if (![...TABLES, ...BENCHES].some(([a, b]) => Math.hypot(a - x, b - z) < 1)) how === 2 ? add(x, z, 0.8, 0.8) : add(x, z, PEW, how ? 1.1 : 0.7, yaw);
  for (const [x, z] of TABLES) add(x, z, 2.9, 2.7);
  for (const k of [-1, 1]) for (let i = 0; i < 8; i++) add(k * 13.6, 13 + 6 * i, 1.3, 4.9);
  for (const k of [-1, 1]) for (let i = 2; i < 6; i++) add(k * 10.5, 13 + 6 * i, 1.1, 2.9);
  for (const [a] of TOWERS) add(12.7 * Math.sin(a), pit + 12.7 * Math.cos(a), 2.6, 1.5, a);
  for (const [x, z, yaw] of BATTERIES) add(x, z, 1.5, 2.5, yaw);
  for (const [x, z, w] of FALLS) add(x, z, 1.5 * w, 1.5 * w, 0.5);
  for (const k of [-1, 1]) add(k * 4.1, 47.4, 4.3, 1, -k * 0.3);
  return out;
}

// what the lamp of colour cycle i gives at s seconds: it holds a colour, slides to the next, and now and then drops out
const HUES = [[1.0, 0.16, 0.07], [1.0, 0.6, 0.2], [0.2, 0.86, 0.78], [1.0, 0.2, 0.1], [0.34, 0.95, 0.42], [0.55, 0.72, 1.0]];
export function labLight(i, s) {
  const t = s / (9 + 2.3 * (i % 4)) + i * 1.7;
  const [n, k] = [Math.floor(t), Math.min(1, (t - Math.floor(t)) * 5)];
  const [a, b] = [HUES[(n * 5 + i) % 6], HUES[((n + 1) * 5 + i) % 6]];
  const drop = Math.sin(s * 1.3 + i * 2.1) * Math.sin(s * 0.47 + i) > 0.86 ? 0.25 + 0.75 * Math.abs(Math.sin(s * 23)) : 1;
  return a.map((v, c) => mix(v, b[c], k * k * (3 - 2 * k)) * drop);
}

// one rack: a dark steel case, its front all lights, some units gone, a mesh door perhaps hanging open
export function rack(f, p, rot, h, { door = f.r() < 0.28, dead = f.r() < 0.12 } = {}) {
  const { r, jit } = f;
  f.within(p, rot, () => {
    // most bare, some in what is left of their paint
    const coat = [1.7, 1.7, [3.4, 1.5, 0.8], 1.7, [1, 2.2, 2.2], 1.6, [3.2, 1, 0.8], [2.9, 2.3, 1.1]][Math.floor(r() * 8)];
    f.block('iron', [0, h / 2, -0.03], [0.86, h, 0.94], FLAT, { bevel: 0.02, tone: coat });
    if (dead) f.within([0, h / 2, 0.445], FLAT, () => f.flat('void', [[-0.36, -h * 0.45], [0.36, -h * 0.45], [0.36, h * 0.45], [-0.36, h * 0.45]]));
    else f.within([0, h / 2, 0.446], FLAT, () => f.pane('rack', [[-0.36, -h * 0.46], [0.36, -h * 0.46], [0.36, h * 0.46], [-0.36, h * 0.46]], 0, [Math.floor(r() * 40), Math.floor(r() * 40)]));
    for (const x of [-0.4, 0.4]) f.plank('steel', [x, 0.02, 0.47], [x, h - 0.02, 0.47], 0.07, 0.05, { n: [0, 0, 1], face: true, tone: 0.7 });
    for (let i = 0; i < 6; i++) {
      const y = (h * (i + 0.6)) / 6.2 + jit(0.05);
      if (r() < 0.2) f.block(r() < 0.5 ? 'void' : 'steel', [jit(0.1), y, 0.46 + 0.14 * r()], [0.7, 0.1 + 0.12 * r(), 0.12], [jit(0.1), 0, jit(0.12)], { bevel: 0.012, tone: 0.7 });
      else f.plank('steel', [-0.38, y, 0.462], [0.38, y, 0.462], 0.028, 0.03, { n: [0, 0, 1], face: true, tone: 0.8 });
    }
    // slots and a plate on its back
    f.block('steel', [0, h * 0.34, -0.505], [0.62, h * 0.4, 0.02], FLAT, { bevel: 0.006, tone: 0.6 });
    for (let i = 0; i < 4; i++) f.plank('void', [-0.3, h * (0.66 + 0.06 * i), -0.505], [0.3, h * (0.66 + 0.06 * i), -0.505], 0.05, 0.01, { n: [0, 0, -1], face: true });
    if (door) f.within([0.42, 0, 0.48], [jit(0.05), -1.5 - 0.8 * r(), 0], () => {
      for (const x of [0.03, 0.78]) f.plank('steel', [-x, 0.05, 0], [-x, h - 0.05, 0], 0.05, 0.025, { n: [0, 0, 1], tone: 0.75 });
      for (let i = 0; i < 7; i++) f.plank('steel', [-0.03, 0.08 + (i * (h - 0.16)) / 6, 0], [-0.78, 0.08 + (i * (h - 0.16)) / 6, 0], 0.03, 0.015, { n: [0, 0, 1], tone: 0.75 });
    });
    for (let i = 0; i < 2; i++) f.tube(r() < 0.8 ? 'rubber' : 'copper', [[jit(0.3), h - 0.02, jit(0.3)], [jit(0.36), h + 0.08 + 0.12 * r(), jit(0.2) - 0.2], [jit(0.36), h + 0.03, -0.56], [jit(0.36), h * 0.7, -0.6], [jit(0.36), h * 0.5, -0.46]], 0.025 + 0.02 * r(), 5, { cap: false });
  });
}

// a pew, w wide, its seat toward +z
function pew(f, x, y, z, yaw, how) {
  const { jit, r } = f;
  const lie = [[0, 0, 0], [-1.42, 0.24, 0], [0.1, 1.3, 1.36], [0, 0, 0]][how];
  f.within([x, y + lie[1], z], [lie[0], yaw + jit(0.03), lie[2]], () => {
    const part = (a, b, snap) => {
      f.plank('dark', [a, 0.45, 0.02], [b, 0.45, 0.02], 0.42, 0.05, { tone: 0.75, snapA: snap < 0 ? 0.4 : 0, snapB: snap > 0 ? 0.4 : 0 });
      for (const q of [0.62, 0.8, 0.98]) if (r() > 0.12) f.plank('dark', [a, q, -0.22 - 0.05 * (q - 0.6)], [b, q, -0.22 - 0.05 * (q - 0.6)], 0.17, 0.035, { n: [0, 0, 1], tone: 0.7, snapA: snap < 0 ? 0.4 : 0, snapB: snap > 0 ? 0.4 : 0 });
      f.plank('dark', [a, 1.1, -0.25], [b, 1.1, -0.25], 0.09, 0.06, { tone: 0.8 });
    };
    const end = (e) => f.within([e * (PEW / 2 + 0.03), 0, 0], [0, Math.PI / 2, 0], () => f.slab('dark', [[-0.24, 0], [0.32, 0], [0.32, 1.12], [0.2, 1.3], [0.08, 1.12], [-0.02, 0.66], [-0.24, 0.6]], 0.06, { tone: 0.65 }));
    if (how === 3) for (const e of [-1, 1]) f.within([e * PEW / 2, 0, 0], [0, e * 0.12, e * 0.31], () => f.within([(-e * PEW) / 2, 0, 0], FLAT, () => (part(e > 0 ? 0.1 : -PEW / 2, e > 0 ? PEW / 2 : -0.1, -e), end(e))));
    else (part(-PEW / 2, PEW / 2, 0), end(-1), end(1));
  });
}

// a heavy old tube screen on p, its body's middle there and its face to +z
export function crt(f, p, yaw, s, colour) {
  const { r } = f;
  f.within(p, [0, yaw, 0], () => f.within([0, 0, 0.18 * s], FLAT, () => {
    const case_ = [[0.52, 0.42, 0.26], [0.4, 0.4, 0.38], [0.3, 0.36, 0.33], [0.5, 0.36, 0.2]][Math.floor(r() * 4)];
    f.block('hull', [0, 0.3 * s, -0.02], [0.66 * s, 0.56 * s, 0.2], FLAT, { bevel: 0.03, tone: case_ });
    f.block('hull', [0, 0.23 * s, -0.27 * s], [0.5 * s, 0.44 * s, 0.4 * s], FLAT, { bevel: 0.06, tone: case_.map((v) => 0.85 * v) });
    f.tube('rubber', [[0.1 * s, 0.24 * s, -0.46 * s], [0.12 * s, 0.1, -0.52 * s], [0.16 * s, 0.015, -0.44 * s]], 0.014, 5, { cap: false });
    f.block('void', [0, 0.32 * s, 0.075], [0.56 * s, 0.44 * s, 0.03], FLAT, { bevel: 0.01 });
    f.within([0, 0.32 * s, 0.094], FLAT, () => f.pane(colour, [[-0.25, -0.19], [0.25, -0.19], [0.25, 0.19], [-0.25, 0.19]].map((q) => q.map((v) => v * s))));
  }));
}
// a keyboard, some keys gone
export function keys(f, p, yaw) {
  f.within(p, [0.06, yaw, 0], () => {
    f.block('hull', [0, 0.02, 0], [0.5, 0.035, 0.18], FLAT, { bevel: 0.008, tone: 0.4 });
    for (let i = 0; i < 4; i++) f.block('iron', [0.01 * i, 0.045, -0.057 + i * 0.038], [0.45, 0.02, 0.028], FLAT, { bevel: 0.006, tone: 2 });
  });
}

// the screens standing on the table at (x, z)
function onTable(f, x, z, top, some = 0.7) {
  const { r } = f;
  for (const [a, b, w, s] of SCREENS) {
    if (Math.abs(a - x) > 1.4 || Math.abs(b - z) > 1.2) continue;
    crt(f, [a, top - 0.012, b], w, s, ['screen', 'log', 'screen', 'log', 'rack'][Math.floor(r() * 5)]);
    if (r() < some) keys(f, [a, top, b + 0.44 * Math.sign(b - z)], w);
  }
}
// what stands on each research table, in its own metres with its top at 0
const KIT = {
  scopes(f, put) {
    for (const [a, b, w, s] of [[-0.42, 0.46, 0.2, 1.15], [0.1, 0.5, -0.3, 1], [0.34, -0.5, Math.PI + 0.2, 1.1]]) put(a, b, w, () => microscope(f, s));
    put(-0.36, -0.55, 0.1, () => tubesRack(f));
    for (let i = 0; i < 6; i++) put(0.76 + 0.15 * (i % 3), -0.36 - 0.17 * Math.floor(i / 3), 0, () => jar(f, { full: i !== 4 }));
    put(-0.1, 0, 0, () => armLamp(f, [-0.22, 0.4], 0.72));
    // slides in their tray
    put(-0.95, 0.52, 0.12, () => {
      f.block('steel', [0, 0.012, 0], [0.4, 0.024, 0.28], FLAT, { bevel: 0.006, tone: 1.1 });
      for (let i = 0; i < 8; i++) f.block('ice', [-0.15 + (i % 4) * 0.1, 0.027, i < 4 ? -0.06 : 0.06], [0.03, 0.005, 0.09], [0, f.jit(0.1), 0], { bevel: 0.001 });
    });
  },
  specimen(f, put) {
    put(-0.35, -0.24, 0.03, () => specimen(f, 1.55));
    put(-1.08, 0.5, 0.25, () => meter(f));
    put(0.5, 0.62, 0, () => jar(f));
    put(0.62, -0.24, 0, () => armLamp(f, [-0.42, 0.1], 0.78));
  },
  glass(f, put) {
    put(-0.1, 0.44, 0.04, () => still(f));
    put(-0.05, -0.5, Math.PI, () => centrifuge(f));
    put(0.62, -0.5, Math.PI + 0.1, () => tubesRack(f));
    for (let i = 0; i < 5; i++) put(-0.98 + 0.17 * i, i % 2 ? 0.02 : -0.06, 0, () => (i === 2 ? flask(f, 1.2, [0.2, 0.44, 0.5]) : jar(f, { h: 0.16 + 0.03 * i })));
    put(-0.98, 0.52, 0.2, () => flask(f, 1.5, [0.5, 0.16, 0.1]));
    put(1.1, -0.42, 0, () => armLamp(f, [-0.42, -0.06], 0.66, false));
  },
  scan(f, put) {
    put(-0.36, 0.48, 0.08, () => recorder(f));
    put(0.5, 0.42, -0.12, () => meter(f));
    put(0.86, 0.45, 0.06, () => meter(f, true));
    put(0.68, -0.5, Math.PI - 0.08, () => opened(f));
    put(0.1, 0.02, 0, () => armLamp(f, [0.44, -0.42], 0.7));
  },
};
function research(f, [x, z, turn, what], y, wicks) {
  const { r, jit } = f;
  const top = y + 1.2;
  f.within([x, top, z], [0, turn, 0], () => {
    for (let i = 0; i < 6; i++) f.plank(i % 3 ? 'dark' : 'steel', [-1.45 + jit(0.05), -0.03, -0.85 + i * 0.34], [1.45 + jit(0.05), -0.03, -0.85 + i * 0.34], 0.33, 0.05, { tone: 0.95 });
    f.fine(() => KIT[what](f, (a, b, w, build) => f.within([a, 0, b], [0, w, 0], build)));
    for (let i = 0; i < 7; i++) f.within([jit(1.2), 0.003 + 0.0015 * i, jit(0.85)], [-Math.PI / 2, 0, r() * 6], () => f.flat('hull', [[-0.1, -0.14], [0.1, -0.14], [0.1, 0.14], [-0.1, 0.14]], { tone: 0.9 }));
  });
  onTable(f, x, z, top, 1);
  wicks([...about([x, z, turn], 1.3, -0.05)].toSpliced(1, 0, top), 0.12);
  // stools drawn up to it
  for (const s of [-1, 1]) {
    const [a, b] = about([x, z, turn], -0.35 * s + jit(0.2), s * 1.62);
    f.within([a, y, b], [0, r() * 6, 0], () => {
      f.tube('steel', [[0, 0.62, 0], [0, 0.66, 0]], 0.18, 14, { tone: 0.9 });
      for (let q = 0; q < 4; q++) f.tube('steel', [[0.12 * Math.cos(q * 1.571), 0.62, 0.12 * Math.sin(q * 1.571)], [0.19 * Math.cos(q * 1.571), 0, 0.19 * Math.sin(q * 1.571)]], 0.014, 5);
    });
  }
  bundle(f, x, z, y, top, 4);
}
// a board on wheels with the plan of it all, or a box of light with films clipped to it
function stand(f, [x, z, turn, what], y) {
  const { jit } = f;
  f.within([x, y, z], [0, turn, 0], () => {
    for (const s of [-1, 1]) {
      f.plank('steel', [s * 0.82, 0.08, -0.02], [s * 0.82, what === 'plans' ? 2.02 : 1.2, -0.02], 0.05, 0.03, { n: [0, 0, 1], tone: 1 });
      f.plank('steel', [s * 0.82, 0.08, -0.28], [s * 0.82, 0.08, 0.28], 0.05, 0.04, { tone: 1 });
      for (const e of [-0.25, 0.25]) f.tube('rubber', [[s * 0.82 - 0.015, 0.032, e], [s * 0.82 + 0.015, 0.032, e]], 0.032, 9);
    }
    if (what === 'plans') {
      f.block('hull', [0, 1.36, 0], [1.6, 1.12, 0.03], FLAT, { bevel: 0.006, tone: [0.98, 0.98, 0.92] });
      const pen = (kind, pts, tone) => f.fine(() => f.tube(kind, pts.map(([a, b]) => [a, b, 0.0165]), 0.0045, 4, { cap: false, tone }));
      // the church from above, its pit, and the way down it goes
      pen('void', [[-0.7, 1.12], [-0.7, 1.62], [0.1, 1.62], [0.32, 1.56], [0.42, 1.37], [0.32, 1.18], [0.1, 1.12], [-0.7, 1.12]]);
      for (const h of [0.09, 0.05]) pen('red', Array.from({ length: 17 }, (_, i) => [0.18 + h * Math.cos(i * 0.3927), 1.37 + h * Math.sin(i * 0.3927)]));
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) pen('void', [[-0.6 + i * 0.1, 1.37 + s * 0.13], [-0.585 + i * 0.1, 1.37 + s * 0.13]]);
      pen('red', [[0.27, 1.4], [0.5, 1.56], [0.72, 1.56]]);
      pen('void', Array.from({ length: 24 }, (_, i) => [-0.66 + i * 0.032, 0.94 + 0.05 * Math.sin(i * 1.1) * Math.exp(-(((i - 14) / 6) ** 2))]));
      for (let i = 0; i < 5; i++) pen('void', [[0.5, 1.42 - i * 0.075], [0.6 + 0.1 * Math.abs(Math.sin(i * 3)), 1.42 - i * 0.075]]);
      for (const [a, b, t] of [[-0.56, 1.77, 0.1], [0.5, 0.96, -0.12], [0.3, 0.98, 0.06]]) f.within([a, b, 0.018], [0, 0, t], () => f.flat('hull', [[-0.08, -0.1], [0.08, -0.1], [0.08, 0.1], [-0.08, 0.1]], { tone: [0.86, 0.78, 0.5] }));
      f.plank('steel', [-0.7, 0.79, 0.04], [0.7, 0.79, 0.04], 0.07, 0.012, { tone: 1.2 });
    } else {
      f.block('hull', [0, 1.52, -0.04], [1.7, 0.74, 0.12], FLAT, { bevel: 0.02, tone: [0.5, 0.52, 0.48] });
      f.within([0, 1.52, 0.0215], FLAT, () => f.pane('tube', [[-0.78, -0.3], [0.78, -0.3], [0.78, 0.3], [-0.78, 0.3]]));
      const bone = (pts, w = 0.007) => f.fine(() => f.tube('hull', pts.map(([a, b]) => [a, b, 0.03]), w, 4, { cap: false, tone: 1.5 }));
      for (const [i, a] of [-0.53, 0, 0.53].entries()) f.within([a, 1.52 + jit(0.02), 0], [0, 0, jit(0.03)], () => {
        f.block('void', [0, 0, 0.0255], [0.42, 0.52, 0.004], FLAT, { bevel: 0.001 });
        if (i === 0) {
          bone([[0, 0.2], [0, -0.2]], 0.012);
          for (let k = 0; k < 7; k++) for (const s of [-1, 1]) bone([[0, 0.17 - k * 0.045], [s * 0.1, 0.18 - k * 0.045], [s * (0.13 + 0.004 * k), 0.12 - k * 0.045], [s * 0.05, 0.09 - k * 0.045]]);
        } else if (i === 1) {
          bone([[-0.02, -0.21], [-0.01, -0.09]], 0.014), bone([[0.03, -0.21], [0.025, -0.09]], 0.012);
          for (let k = 0; k < 5; k++) bone([[-0.05 + k * 0.026, -0.05], [-0.08 + k * 0.04, 0.04], [-0.1 + k * 0.05, 0.13 + 0.035 * Math.sin(k * 0.8)]], 0.009);
        } else {
          bone([[-0.09, -0.19], [-0.02, -0.03], [0.02, 0.1], [0.08, 0.2]], 0.026);
          for (let k = 0; k < 5; k++) bone([[-0.07 + k * 0.035, -0.13 + k * 0.075], [0.06 + k * 0.02, -0.15 + k * 0.07]], 0.004);
        }
      });
      f.tube('rubber', [[0.6, 1.17, -0.08], [0.66, 0.6, -0.12], [0.7, 0.03, -0.24], [0.9, 0.02, -0.5]], 0.012, 5);
    }
  });
}

// a table laid over two pews, crowded with screens, papers and wax
function table(f, x, z, y, wicks) {
  const { r, jit } = f;
  const top = y + 1.2;
  for (let i = 0; i < 6; i++) f.plank(i % 3 ? 'dark' : 'rust', [x - 1.45 + jit(0.06), top - 0.03, z - 0.85 + i * 0.34], [x + 1.45 + jit(0.06), top - 0.03 + jit(0.015), z - 0.85 + i * 0.34], 0.32, 0.05, { tone: 0.9 });
  onTable(f, x, z, top);
  for (let i = 0; i < 9; i++) f.within([x + jit(1.3), top + 0.004 + 0.002 * i, z + jit(0.8)], [-Math.PI / 2, 0, r() * 6], () => f.flat('hull', [[-0.1, -0.14], [0.1, -0.14], [0.1, 0.14], [-0.1, 0.14]]));
  for (let i = 0; i < 5; i++) wicks([x + jit(1.3), top, z + jit(0.75)], 0.07 + 0.16 * r());
  bundle(f, x, z, y, top, 6);
}
// a bundle of n down off a table's edge, away over the floor and into the racks along the wall
function bundle(f, x, z, y, top, n) {
  const { r, jit } = f;
  const row = 13 + 6 * Math.round((z - 13) / 6);
  for (let i = 0; i < n; i++) {
    const s = Math.sign(x);
    f.tube('rubber', [[x + jit(1), top + 0.01, z + jit(0.1)], [x + s * 1.5, top + 0.02, z + jit(0.6)], [x + s * 1.75, y + 0.5, z + jit(0.7)], [x + s * 2.2, y + 0.05, z + jit(0.8)], [x + s * 4.4, y + 0.04, mix(z, row, 0.5) + jit(0.6)], [x + s * 6.4, y + 0.04, row + jit(1.2)], [s * 13.4, y + 0.12, row + jit(1.3)]], 0.03 + 0.03 * r(), 5, { cap: false });
  }
}

// a rack of big cells joined by copper bars, a gauge on each
function batteries(f, x, z, yaw, y) {
  const { r, jit } = f;
  f.within([x, y, z], [0, yaw, 0], () => {
    for (const h of [0.1, 1.12]) {
      f.block('steel', [0, h, 0], [1.3, 0.08, 2.4], FLAT, { bevel: 0.015, tone: 0.8 });
      for (let i = 0; i < 4; i++) for (const s of [-0.32, 0.32]) {
        const [cz, tilt] = [-0.87 + i * 0.58, r() < 0.1 ? 0.2 : 0];
        f.within([s, h + 0.04, cz], [tilt, 0, jit(0.03)], () => {
          f.tube(i % 3 === 2 ? 'rust' : 'armour', [[0, 0, 0], [0, 0.03, 0], [0, 0.66, 0], [0, 0.72, 0]], [0.23, 0.25, 0.25, 0.2], 16, { tone: 0.6 });
          f.tube('copper', [[0, 0.7, 0], [0, 0.82, 0]], 0.055, 8, { tone: 1.3 });
          f.tube('brass', ring(0.253, 16).map(([a, b]) => [a, 0.5, b]), 0.014, 4, { cap: false });
        });
        f.within([s + Math.sign(s) * 0.262, h + 0.34, cz], [0, (Math.sign(s) * Math.PI) / 2, 0], () => f.pane('rack', [[-0.07, -0.13], [0.07, -0.13], [0.07, 0.13], [-0.07, 0.13]], 0, [Math.floor(r() * 40), Math.floor(r() * 40)]));
        if (i < 3) f.plank('copper', [s, h + 0.85, cz], [s, h + 0.85, cz + 0.58], 0.06, 0.02, { tone: 1.3 });
      }
    }
    for (const a of [-0.62, 0.62]) for (const b of [-1.16, 1.16]) f.plank('steel', [a, 0, b], [a, 2.05, b], 0.07, 0.07, { n: [0, 0, 1], tone: 0.8 });
    // up over the cells and down to the trunks at the piers' feet
    const s = -Math.sign(x);
    for (let i = 0; i < 5; i++) {
      const [a, b] = [-0.87 + 0.58 * (i % 4), jit(0.9)];
      f.tube('rubber', [[s * 0.32, 1.95, a], [s * 0.45, 2.2 + 0.2 * r(), a + 0.05], [s * 0.78, 1.7, mix(a, b, 0.4)], [s * 0.84, 0.5, b], [s * 0.95, 0.07, b + 0.1], [s * 1.28, 0.1, b + 0.35]], 0.045, 6, { cap: false });
    }
  });
}

// a heap of what fell: cut blocks, a drum of a pier, a bent rib of the vault, reinforcing dust
function fall(f, x, z, w, y) {
  const { r, jit } = f;
  f.within([x, y, z], [0, r() * 6, 0], () => {
    f.sheet('gothic', (u, v) => {
      const [a, q] = [u * TAU, v * w * 1.15];
      const [px, pz] = [q * Math.sin(a), q * Math.cos(a)];
      return [px, w * 0.3 * (1 - v) ** 1.3 * (0.5 + f.lump(px * 1.9 + 30, pz * 1.9 + 30)) - 0.03 * v, pz];
    }, 26, 8, { w: 7, d: w, tone: 0.8 });
    for (let i = 0; i < 34 * w; i++) {
      const [a, q] = [r() * TAU, w * 1.25 * Math.sqrt(r())];
      const s = (0.2 + 0.55 * r() ** 2) * (1.2 - 0.4 * (q / w));
      f.block('gothic', [q * Math.sin(a), 0.1 + w * 0.36 * Math.max(0, 1 - q / w) + s * 0.2, q * Math.cos(a)], [s * (1 + 0.7 * r()), s * 0.7, s], [jit(0.7), r() * 6, jit(0.7)], { bevel: 0.03, wear: 0.05, tone: 1 + jit(0.25) });
    }
    f.within([w * 0.35, w * 0.32, 0], [1.3, 0.4, 0.3], () => f.tube('gothic', [[0, -0.5, 0], [0, -0.46, 0], [0, 0.46, 0], [0, 0.5, 0]], [0.66, 0.72, 0.72, 0.66], 14, { tone: 1.1 }));
    f.tube('gothic', Array.from({ length: 7 }, (_, i) => [-w * 0.8 + i * w * 0.24, 0.25 + 1.1 * Math.sin(i * 0.42) * w * 0.55, 0.3 * w + 0.05 * i]), 0.17, 7, { tone: 1.2 });
  });
}

// a vine along pts: a woody stem, and leaves both ways that thin toward its end
function vine(f, pts, rad, { thick = 11, big = 0.24 } = {}) {
  const { r, jit } = f;
  f.tube('bark', pts, (t) => rad * (1 - 0.8 * t), 5, { cap: false, tone: 0.8 });
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const n = Math.round(Math.hypot(...a.map((v, c) => v - b[c])) * thick * (1 - (0.5 * i) / pts.length));
    for (let j = 0; j < n; j++) {
      const t = (j + r()) / n;
      const s = big * (0.6 + 0.8 * r());
      f.within(a.map((v, c) => mix(v, b[c], t) + jit(0.012)), [0.5 + jit(0.9), r() * TAU, jit(0.6)], () => {
        // folded along its middle, a point at its end
        for (const k of [-1, 1]) f.within(FLAT, [0, k * 0.4, 0], () => f.flat('vine', [[0, 0], [k * 0.42 * s, -0.12 * s], [k * 0.5 * s, -0.5 * s], [0, -1.15 * s]], { z: 0 }));
      });
    }
  }
}

// the whole wreck; deck(x, z) is the floor's height, wicks(p, h) stands a candle, pit where the choir's middle is
export function serverLab(f, { deck, wicks, pit, vault }) {
  const { r, jit } = f;
  const Y = deck(0, 20);
  for (const [x, z, yaw, how] of PEWS) pew(f, x, Y, z, yaw, how);
  for (const [x, z] of TABLES) table(f, x, z, Y, wicks);
  for (const q of BENCHES) research(f, q, Y, wicks);
  for (const q of STANDS) stand(f, q, Y);
  for (const [x, z, yaw, h, tilt, roll] of RACKS) rack(f, [x, Y, z], [tilt, yaw, roll], h);
  for (const [x, z, yaw] of BATTERIES) batteries(f, x, z, yaw, Y);
  for (const [x, z, w] of FALLS) fall(f, x, z, w, Y);
  // towers of racks round the choir, stacked by hand and lashed
  for (const [a, n] of TOWERS)
    f.within([12.7 * Math.sin(a), Y, pit + 12.7 * Math.cos(a)], [0, a + Math.PI, 0], () => {
      let y = 0;
      let tops = [];
      for (let i = 0; i < n; i++) {
        const h = 2.1 + 0.3 * r();
        const [lean, off] = [i ? jit(0.02) : 0, i ? jit(0.12) : 0];
        const on = tops;
        tops = [];
        for (const k of [-1, 0, 1]) if (!i || i === 1 || r() < 0.62) {
          if (i && !on.includes(k)) continue;
          tops.push(k);
          rack(f, [k * 0.915 + off, y, i ? jit(0.08) : 0], [0, 0, lean], h, { dead: r() < 0.08 });
        }
        if (!tops.length) { tops = on; break; }
        if (i) f.plank('steel', [-1.4, y - 0.02, 0.4], [1.4, y - 0.02, 0.4], 0.16, 0.08, { tone: 0.8 });
        y += h + 0.03;
      }
      // up to the stone shafts on both sides and along them into a box, clear of the windows
      const box = y + 2.6 + 1.2 * r();
      for (const s of [-1, 1]) {
        f.block('armour', [s * 2.46, box, -1.36], [0.46, 0.7, 0.26], FLAT, { bevel: 0.03, tone: 0.6 });
        f.within([s * 2.46, box + 0.05, -1.222], FLAT, () => f.pane('rack', [[-0.13, -0.16], [0.13, -0.16], [0.13, 0.16], [-0.13, 0.16]], 0, [Math.floor(r() * 40), Math.floor(r() * 40)]));
        for (let i = 0; i < 4; i++) {
          const k = tops[i % tops.length] * 0.915;
          const at = s * (2.3 + 0.1 * i);
          f.tube(i ? 'rubber' : 'copper', [[k + jit(0.2), y - 0.05, jit(0.2)], [mix(k, at, 0.3), y + 0.6 + 0.3 * r(), -0.3], [mix(k, at, 0.8), y + 1 + 0.4 * r(), -1.05], [at, box - 0.9, -1.3], [at, box - 0.2, -1.32]], 0.04 + 0.03 * r(), 6, { cap: false });
        }
        for (let i = 0; i < 3; i++) f.tube(i ? 'rubber' : 'copper', [[s * (2.34 + 0.11 * i), box + 0.2, -1.36], ...[0.25, 0.5, 0.75].map((t) => [s * (2.34 + 0.11 * i) + jit(0.03), mix(box, 23.4, t), -1.37]), [s * (2.34 + 0.11 * i), 23.5, -1.45]], 0.045, 6, { cap: false });
        for (let q = box + 2.5; q < 23; q += 3.1) f.block('iron', [s * 2.45, q, -1.42], [0.46, 0.09, 0.2], FLAT, { bevel: 0.015, tone: 1.5 });
      }
      for (let i = 0; i < 4; i++) f.tube('rubber', [[jit(1.2), 0.5 + 1.1 * r(), 0.42], [jit(1.4), 0.6, 0.8 + 0.2 * r()], [jit(1.6), 0.05, 1.1], [jit(1.3), 0.04, 0.4]], 0.04, 5, { cap: false });
    });
  // two wings of a long desk under the screen
  for (const k of [-1, 1])
    f.within([k * DESK.x, Y, DESK.z], [0, Math.PI - k * DESK.turn, 0], () => {
      f.block('iron', [0, 0.46, -0.1], [4, 0.92, 0.62], FLAT, { bevel: 0.03, tone: 1.6 });
      f.within([0, 1.0, 0.2], [-1.1, 0, 0], () => {
        f.block('steel', [0, 0, 0], [4.1, 0.7, 0.07], FLAT, { bevel: 0.02, tone: 0.6 });
        for (let i = 0; i < 6; i++) f.within([-1.7 + i * 0.68, 0.05, 0.04], FLAT, () => f.pane(i % 3 === 1 ? 'log' : 'rack', [[-0.28, -0.2], [0.28, -0.2], [0.28, 0.2], [-0.28, 0.2]], 0, i % 3 === 1 ? FLAT : [i + 3, 7 + k]));
        for (let i = 0; i < 26; i++) f.tube(i % 5 ? 'steel' : 'copper', [[-1.9 + i * 0.15, -0.28, 0.03], [-1.9 + i * 0.15 + jit(0.02), -0.28 + jit(0.03), 0.09]], 0.018, 5, { tone: 1.2 });
      });
      f.plank('steel', [-2, 1.1, -0.3], [2, 1.1, -0.3], 0.66, 0.06, { tone: 0.6 });
      for (const x of [-1.9, 0, 1.9]) f.block('iron', [x, 1, -0.36], [0.1, 0.2, 0.4], FLAT, { bevel: 0.01, tone: 1.4 });
    });
  SCREENS.filter(([, z]) => Math.abs(z - DESK.z) < 1.6).forEach(([x, z, yaw, s], i) => {
    crt(f, [x, Y + 1.12, z], yaw, s, i % 2 ? 'log' : 'screen');
    if (i % 4 < 3) wicks([x + 0.46 * Math.cos(yaw), Y + 1.13, z - 0.46 * Math.sin(yaw)], 0.1 + 0.12 * r());
  });
  // the great screen: a frame of girders hung crooked across the nave, its glass cracked, the cables it feeds on
  f.within([0.25, 13.2, 53], [0.13, Math.PI, 0.045], () => {
    const [W, H] = [5.5, 3.3];
    f.block('iron', [0, 0, -0.35], [2 * W + 0.3, 2 * H + 0.3, 0.5], FLAT, { bevel: 0.06, tone: 1.4 });
    f.pane('wall', [[-W, -H], [W, -H], [W, H], [-W, H]], -0.09);
    for (const x of [-W, -W / 3, W / 3, W]) f.plank('steel', [x, -H - 0.2, 0], [x, H + 0.2, 0], Math.abs(x) === W ? 0.34 : 0.07, Math.abs(x) === W ? 0.3 : 0.06, { n: [0, 0, 1], tone: 0.7 });
    for (const y of [-H, 0, H]) f.plank('steel', [-W - 0.2, y, 0], [W + 0.2, y, 0], y ? 0.34 : 0.07, y ? 0.3 : 0.06, { n: [0, 0, 1], tone: 0.7 });
    // the corner that was hit: a panel gone, its wires out
    f.block('void', [W * 0.67, -H * 0.5, -0.02], [W * 0.62, H * 0.9, 0.12], [0, 0, 0.03], { bevel: 0.02 });
    for (let i = 0; i < 9; i++) {
      const [x, y] = [W * 0.67 + jit(1.5), -H * 0.5 + jit(1.2)];
      f.tube(i % 3 ? 'rubber' : 'copper', [[x, y, 0], [x + jit(0.2), y - 0.3, 0.3], [x + jit(0.3), y - 0.9 - 0.8 * r(), 0.24]], 0.02 + 0.015 * r(), 5);
    }
    for (let i = 0; i < 5; i++) f.block('iron', [-W * 0.8 + i * W * 0.4, H + 0.5, -0.4], [0.9, 0.6, 0.5], [0, jit(0.1), jit(0.1)], { bevel: 0.05, tone: 1.4 });
  });
  for (const k of [-1, 1]) for (const x of [2, 5.2]) chain(f, [k * x + 0.25, 16.5, 53.4], [k * (x + 0.4), vault(x + 0.4, 53.6) + 0.05, 53.6], 0.16);
  // what feeds it: a sheaf from its underside down into both wings of the desk, and torn ends fallen over the other one
  for (let i = 0; i < 10; i++) {
    const [k, u] = [i % 2 ? 1 : -1, jit(1.5)];
    const ax = k * (0.8 + 0.42 * i) + 0.25;
    const [a, b] = [[ax, 9.85 - 0.045 * ax, 53.75], [k * (DESK.x + u * Math.cos(DESK.turn)), Y + 0.7, DESK.z + 0.42 + u * Math.sin(DESK.turn)]];
    f.tube('rubber', Array.from({ length: 12 }, (_, j) => {
      const t = j / 11;
      return [mix(a[0], b[0], t ** 1.6), mix(a[1], b[1], t) - 1.5 * Math.sin(Math.PI * t) * (1 - 0.5 * t), mix(a[2], b[2], t ** 1.6)];
    }), 0.035 + 0.02 * r(), 5, { cap: false });
  }
  for (let i = 0; i < 5; i++) f.tube(i % 2 ? 'copper' : 'rubber', [[-3.6 + jit(1), 10.01, 53.75], [-4.2 + jit(0.6), 7 + r(), 52.2], [-5 + jit(0.4), 3.6, 51.4], [-5.6 + jit(0.8), Y + 1.6, 50.72]], 0.03, 5, { cap: false });
  // a second one that came down, propped on a pier
  f.within([-5.7, Y + 1.25, 50.6], [-0.32, 2.35, 0.12], () => {
    f.block('iron', [0, 0, -0.14], [3.7, 2.4, 0.22], FLAT, { bevel: 0.05, tone: 1.4 });
    f.pane('wall', [[-1.7, -1.05], [1.7, -1.05], [1.7, 1.05], [-1.7, 1.05]], -0.02);
  });
  // cables slung between the piers and down to the tables, some with a dead or burning lamp on them
  const hang = (a, b, sag, rad, kind = 'rubber') => f.tube(kind, Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    return [mix(a[0], b[0], t), mix(a[1], b[1], t) - 4 * sag * t * (1 - t), mix(a[2], b[2], t)];
  }), rad, 5, { cap: false });
  // an iron band round a pier's shaft where a cable is made fast
  const fast = (x, y, z, rad = 0.2) => {
    f.tube('iron', [[x, y - 0.07, z], [x, y + 0.07, z]], rad, 9, { tone: 1.6 });
    return [x, y, z];
  };
  const pier = (i) => 10 + 6 * Math.min(8, Math.max(0, i));
  for (let i = 0; i < 46; i++) {
    const [k, n] = [i % 2 ? 1 : -1, Math.floor(9 * r())];
    const t = i % 4;
    if (t === 0) hang(fast(k * 6.46, 10.4 + 1.3 * r(), pier(n)), fast(-k * 6.46, 10.4 + 1.3 * r(), pier(n + Math.round(jit(1.4)))), 1.6 + 1.6 * r(), 0.05);
    else if (t === 1) {
      const to = n > 7 ? n - 1 : n + 1 + (r() < 0.4 && n < 7 ? 1 : 0);
      hang(fast(k * 6.46, 8.6 + 2.6 * r(), pier(n)), fast(k * 6.46, 8.6 + 2.6 * r(), pier(to)), 0.8 + 1.1 * r(), 0.055);
    } else if (t === 2) {
      const [x, tz] = TABLES[(i >> 2) % TABLES.length];
      hang(fast(Math.sign(x) * 6.46, 8.6 + 2.6 * r(), pier(Math.round((tz - 10) / 6))), [x + Math.sign(x) * 0.3 + jit(0.4), Y + 1.18, tz + jit(0.06)], 0.6, 0.04);
    } else hang(fast(k * 8.72, 5.4 + 1.4 * r(), pier(n) + 0.02, 0.24), fast(k * 14.4, 5 + 2.4 * r(), pier(n), 0.26), 0.5 + 0.7 * r(), 0.055, r() < 0.3 ? 'copper' : 'rubber');
  }
  // conduit and trunks along the foot of the piers
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) f.tube(i ? 'rubber' : 'steel', Array.from({ length: 25 }, (_, j) => [k * (9.15 + 0.17 * i + 0.09 * Math.sin(j * 1.3 + i)), j ? Y + 0.08 + 0.03 * Math.sin(j + i) : Y - 0.2, 10 + j * 2.03]), i ? 0.06 + 0.02 * i : 0.11, 7, { cap: false });
  // lamps let down over the tables, swung crooked
  for (const [x, z] of [...TABLES, ...BENCHES]) f.within([x * 0.9, 4.24, z], [jit(0.03), jit(0.5), jit(0.04)], () => {
    f.block('iron', [0, 0.05, 0], [1.9, 0.1, 0.34], FLAT, { bevel: 0.02, tone: 1.5 });
    for (const q of [-0.08, 0.08]) f.within([0, -0.012, q], [Math.PI / 2, 0, 0], () => f.pane('rack', [[-0.86, -0.05], [0.86, -0.05], [0.86, 0.05], [-0.86, 0.05]], 0, [Math.floor(r() * 40), 3]));
    for (const q of [-0.8, 0.8]) f.tube('iron', [[q, 0.08, 0], [q * 0.5, 1.5, 0]], 0.014, 4, { cap: false });
    f.tube('iron', [[0, 1.42, 0], [0, 1.62, 0]], 0.05, 8, { tone: 1.5 });
    f.plank('iron', [-0.46, 1.5, 0], [0.46, 1.5, 0], 0.05, 0.05, { tone: 1.5 });
  });
  // each on one wire from the vault
  for (const [x, z] of [...TABLES, ...BENCHES]) f.tube('iron', [[x * 0.9, 5.7, z], [x * 0.9, vault(x * 0.9, z) + 0.04, z]], 0.02, 4, { cap: false });
  // stools, crates and drawers pulled out among it
  for (let i = 0; i < 26; i++) {
    const [x, z] = [(r() < 0.5 ? -1 : 1) * (2.75 + 9.4 * r()), 11 + 46 * r()];
    if ([...PEWS, ...FALLS, ...STANDS].some(([a, b]) => Math.hypot(a - x, b - z) < 1.7) || [...TABLES, ...BENCHES].some(([a, b]) => Math.abs(a - x) < 2 && Math.abs(b - z) < 1.9) || (Math.abs(x) > 6 && Math.abs(x) < 9.2) || Math.abs(z - 47.4) < 1.6) continue;
    if (i % 3) f.block(i % 2 ? 'steel' : 'hull', [x, Y + 0.17, z], [0.5 + 0.3 * r(), 0.34, 0.42], [i % 5 ? 0 : 1.2, r() * 6, 0], { bevel: 0.03, tone: 0.55 });
    else f.within([x, Y, z], [i % 2 ? 0 : 1.5, r() * 6, 0], () => {
      f.tube('steel', [[0, 0.46, 0], [0, 0.5, 0]], 0.19, 14, { tone: 0.8 });
      for (let q = 0; q < 4; q++) f.tube('steel', [[0.12 * Math.cos(q * 1.571), 0.46, 0.12 * Math.sin(q * 1.571)], [0.2 * Math.cos(q * 1.571), 0, 0.2 * Math.sin(q * 1.571)]], 0.014, 5);
    });
  }
  // wax run together where the candles have stood for years
  for (let i = 0; i < 54; i++) {
    const k = i % 2 ? 1 : -1;
    const [x, z] = i < 40 ? [k * (1.95 + jit(0.3)), 5.5 + (i / 40) * 51] : [(8.4 + jit(2)) * Math.sin(i * 1.7), pit + (8.4 + jit(2)) * Math.cos(i * 1.7)];
    if (i >= 40 && Math.abs(x) < 1.8 && z < pit) continue;
    f.stone('wax', [x, deck(x, z) + 0.005, z], [0.4 + 0.5 * r(), 0.07 + 0.06 * r(), 0.35 + 0.4 * r()], [0, r() * 6, 0], { n: 5, round: 0.95, rough: 0.12, tone: 0.8 });
    for (let j = 0; j < 3; j++) wicks([x + jit(0.18), deck(x, z) + 0.03, z + jit(0.18)], 0.06 + 0.2 * r());
  }
  // vines: up the piers, along the galleries, down from the broken eye of the choir and over the screen
  for (let i = 0; i < 15; i++) {
    const [k, z, h] = [i % 2 ? 1 : -1, 10 + 6 * ((i * 5) % 9), 4 + 3.3 * r()];
    // round the pier, ending on its nave side, and some on up the shaft to the gallery
    const [on, turns] = [k > 0 ? Math.PI : 0, 0.9 + 1.1 * r()];
    const climb = h > 5 ? [[k * 6.36, 8.1, z + 0.12], [k * 6.27, 9.2, z + 0.16], [k * 6.28, 10.6, z - 0.1], [k * 6.27, 11.8, z + 0.12], [k * 6.3, 12.5, z + 0.3]] : [];
    vine(f, [...Array.from({ length: 20 }, (_, j) => {
      const t = j / 19;
      const a = on + turns * (1 - t) * TAU * 0.6;
      const q = 1.17 + 0.04 * Math.sin(j * 2);
      return [k * 7.55 + q * Math.cos(a), Y + t * (climb.length ? 7.3 : h), z + q * Math.sin(a)];
    }), ...climb], 0.05, { thick: 8 });
  }
  for (let i = 0; i < 16; i++) {
    const [k, z, l] = [i % 2 ? 1 : -1, 12 + 44 * r(), 1.5 + 4.5 * r()];
    vine(f, [[k * 6.45, 12.6, z], [k * 6.2, 12.4, z + 0.2], ...Array.from({ length: 6 }, (_, j) => [k * (6.25 + 0.08 * Math.sin(j * 2 + i)), 12.2 - (l * (j + 1)) / 6, z + 0.3 + 0.12 * Math.sin(j + i)])], 0.025, { thick: 9 });
  }
  for (let i = 0; i < 13; i++) {
    const [a, l] = [(i / 13) * TAU + jit(0.2), 7 + 13 * r()];
    vine(f, Array.from({ length: 10 }, (_, j) => [(4.1 + 0.25 * Math.sin(j * 0.9 + i)) * Math.sin(a + 0.03 * j), 35.4 - (l * j) / 9, pit + (4.1 + 0.25 * Math.cos(j + i)) * Math.cos(a + 0.03 * j)]), 0.05, { thick: 5, big: 0.3 });
  }
  // from the pier along the great screen's top, and strands of it down over the glass
  f.within([0.25, 13.2, 53], [0.13, Math.PI, 0.045], () => {
    vine(f, [[6.72, 5.1, 1], [6.5, 4.3, 0.75], [6.1, 3.7, 0.2], ...Array.from({ length: 13 }, (_, j) => [5.5 - j * 0.66, 3.52 + 0.06 * Math.sin(j * 1.4), 0.02 - 0.1 * Math.sin(j)])], 0.05, { thick: 12, big: 0.22 });
    for (let i = 0; i < 7; i++) vine(f, [[5 - i * 1.1, 3.5, 0.05], [5 - i * 1.1, 3.46, 0.2], ...Array.from({ length: 4 }, (_, j) => [5 - i * 1.1 + 0.1 * Math.sin(j + i), 3.1 - j * (0.3 + 0.25 * (i % 3)), 0.21])], 0.018, { thick: 10 });
  });
}
