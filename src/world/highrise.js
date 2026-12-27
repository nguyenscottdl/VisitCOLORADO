// The apartment house beside the Stacks: its walls and balconies, its corridors with a door to every flat, its stairs and lift front, its entrance hall and its roof; metres, its door toward +z

import { BALCONY, CORRIDOR, FLATS, FLAT_FRONTS, HALLWAY, HIGH, LIFT, PIPES, doorway, inFlat, isOpen, storey } from './highplan.js';
import { left } from './homeshell.js';
import { HALLTHINGS, LOOKOUT } from './lookout.js';
import { drift, tubes } from './works.js';
import { write } from './kanji.js';
import { LEAFZ } from './towerlift.js';

const { w: W, d: D, n: N, floor: F, base: B, stair, door } = HIGH;
const FLAT = [0, 0, 0];
const T = Math.PI / 2;
const mix = (a, b, t) => a + (b - a) * t;
const X = [-W / 2, W / 2];
const Z = [-D / 2, D / 2];
const FLIGHT = [stair.z1 - stair.land, stair.z0 + stair.land];
// how high a storey is under its ceiling, and where the rooms end and the balconies begin
const HEAD = F - 0.34;
const BACK = D / 2 - BALCONY;
const CREAM = [0.86, 0.79, 0.66];
const TILE = [0.62, 0.42, 0.32];
const BAND = [0.6, 0.56, 0.5];
const ALU = [0.78, 0.8, 0.8];
// the corridor's paint, storey by storey
const DADO = [[0.34, 0.46, 0.44], [0.5, 0.38, 0.3], [0.36, 0.44, 0.34], [0.36, 0.42, 0.52]];
const LEAVES = [[0.52, 0.6, 0.56], [0.62, 0.5, 0.42], [0.5, 0.58, 0.46], [0.5, 0.56, 0.64]];
const NAMES = ['佐藤', '高橋', '工藤', '鈴木', '伊藤', '田中', '吉田', '渡辺', '小林', '中村', '加藤', '山本', '阿部', '三浦', '木村', '佐々木'];

// the middle, size and turn of a wall's block between two corners
const slab = (f, kind, x0, x1, z0, z1, y0, y1, o = {}) => f.block(kind, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], FLAT, { bevel: 0.03, wear: 0.01, ...o });
// a wall w thick in its own frame, its outside at z = 0 toward +z, open at its holes [middle, sill, wide, high]
function outer(f, kind, a, b, y0, y1, holes, thick, tone) {
  for (const [p, q, lo, hi] of left(a, b, y0, y1, holes)) f.block(kind, [(p + q) / 2, (lo + hi) / 2, -thick / 2], [q - p + 0.004, hi - lo + 0.004, thick], FLAT, { bevel: 0.004, spread: 0.03, tone });
}
// a window of sliding panes in such a hole; lit: what is behind it
function sash(f, [u, y, w, h], n, lit, { deep = 0.09, tone = ALU } = {}) {
  const at = (k) => u - w / 2 + (k * w) / n;
  f.pane(lit, [[u - w / 2, y], [u + w / 2, y], [u + w / 2, y + h], [u - w / 2, y + h]], -deep);
  for (const v of [y + 0.02, y + h - 0.02]) f.block('hull', [u, v, -deep + 0.03], [w, 0.045, 0.09], FLAT, { bevel: 0.006, tone });
  for (let k = 0; k <= n; k++) f.block('hull', [at(k) + (k ? (k === n ? -0.02 : 0) : 0.02), y + h / 2, -deep + (k % 2 ? 0.045 : 0.03)], [k % n ? 0.055 : 0.045, h - 0.05, 0.05], FLAT, { bevel: 0.006, tone });
}

// boards of slab [x0, x1, z0, z1] that make up floor k round the stairs and the shaft
function slabs(k) {
  const [a, b] = [stair.x - stair.w / 2, stair.x + stair.w / 2];
  const [p, q, top] = [LIFT.x - 0.78, LIFT.x + 0.78, -5];
  const back = [[b, p, Z[0], FLIGHT[0]], [p, q, top, FLIGHT[0]], [p, q, Z[0], -6.72], [q, X[1], Z[0], FLIGHT[0]]];
  const over = k ? [[X[0], a, Z[0], FLIGHT[0]], [a, b, Z[0], stair.z0], ...back] : [[X[0], b, Z[0], FLIGHT[0]], ...back];
  return [...over, [X[0], X[1], FLIGHT[0], Z[1]]];
}
// what shows behind a window at night
const lights = (r, some = 0.2) => (r < some ? 'window' : r < some + 0.1 ? 'windowcold' : 'dead');

// all of it that shows from outside
export function highrise(f) {
  const { r, jit } = f;
  slab(f, 'concrete', X[0] - 0.5, X[1] + 0.5, Z[0] - 0.5, Z[1] + 0.5, -2, B - 0.02, { tone: 0.75 });
  porch(f);
  for (let k = 0; k <= N; k++) {
    const y = B + k * F;
    for (const [x0, x1, z0, z1] of slabs(k)) {
      slab(f, 'slab', x0, x1, z0, z1, y - 0.1, y, { tone: 0.9, bevel: 0.004, wear: 0 });
      if (k) slab(f, 'concrete', x0, x1, z0, z1, y - 0.34, y - 0.1, { tone: 1.05, bevel: 0.004, wear: 0 });
    }
    // the bands along the floors, all round
    if (k) for (const [L, out, turn] of [[W + 0.44, Z[1], 0], [W + 0.44, Z[1], Math.PI], [D, X[1], T], [D, X[1], -T]]) f.within([0, y, 0], [0, turn, 0], () => f.plank('concrete', [-L / 2, -0.17, out + 0.12], [L / 2, -0.17, out + 0.12], 0.36, 0.24, { n: [0, 0, 1], bevel: 0.02, tone: BAND }));
    if (k === N) break;
    for (const s of [-1, 1]) f.within([s * (X[1] + 0.2), y, 0], [0, s * T, 0], () => gable(f, s, k));
    f.within([0, y, Z[0] - 0.2], [0, Math.PI, 0], () => rear(f, k));
    if (k) f.within([0, y, 0], FLAT, () => balconies(f, k));
    else ground(f, y);
  }
  // the stairs' own strip of the back wall, a window at every landing
  f.within([0, B, Z[0] - 0.2], [0, Math.PI, 0], () => {
    const holes = Array.from({ length: N }, (_, k) => [-stair.x, k * F + F / 2 + 0.8, 1.5, 1.1]);
    outer(f, 'plaster', -stair.x - 1.6, -stair.x + 1.6, 0, N * F, holes, 0.2, CREAM);
    for (const q of holes) sash(f, q, 2, 'frost');
  });
  // its name down the end that looks along the street, and its pipes
  f.within([X[1] + 0.2, B, 0], [0, T, 0], () => {
    write(f, HIGH.name, [-4.4, (N - 2.1) * F, 0.03], 1.35, { down: true, tone: [0.07, 0.16, 0.42] });
    for (const x of [-7, 6.8]) f.tube('leafplastic', [[x, 0, 0.09], [x, N * F, 0.09]], 0.055, 7, { tone: 0.75 });
  });
  roof(f, B + N * F);
}
// an end wall, the corridor's window in it
function gable(f, s, k) {
  const mid = -s * (CORRIDOR[0] + CORRIDOR[1]) / 2;
  const hole = [mid, 0.95, 1.05, 1.15];
  outer(f, 'brick', -D / 2 - 0.2, D / 2 + 0.2, 0, F, [hole], 0.2, TILE);
  sash(f, hole, 2, 'frost', { deep: 0.12 });
}
// the back: the small flats' windows with a rail before each, and what hangs under them
function rear(f, k) {
  const { r } = f;
  const holes = [];
  for (const q of FLATS.filter((p) => !p.turn)) for (const [wall, u, y, w, h] of FLAT_FRONTS[q.of].windows) if (wall === 'back' && k) holes.push([-inFlat(q, u, 0)[0], y, w, h]);
  const x = -stair.x;
  if (!k) for (const u of [-8.4, -4, 8.2]) holes.push([u, 1.5, 1.4, 0.7]);
  outer(f, 'plaster', X[0], x - 1.6, 0, F, holes, 0.2, CREAM);
  outer(f, 'plaster', x + 1.6, X[1], 0, F, holes, 0.2, CREAM);
  for (const q of holes) {
    sash(f, q, 2, k ? lights(r()) : 'dead');
    if (!k) continue;
    const [u, y, w] = q;
    f.fine(() => {
      for (const v of [0.12, 0.42]) f.tube('steel', [[u - w / 2 - 0.05, y + v, 0], [u - w / 2 - 0.05, y + v, 0.16], [u + w / 2 + 0.05, y + v, 0.16], [u + w / 2 + 0.05, y + v, 0]], 0.014, 6, { tone: 1.1 });
      for (let i = 1; i < 12; i++) f.tube('steel', [[u - w / 2 + (i * w) / 12, y + 0.12, 0.16], [u - w / 2 + (i * w) / 12, y + 0.42, 0.16]], 0.008, 5, { cap: false, tone: 1.1 });
      f.mantle([u, y - 0.01, 0.06], w, 0.16, 0.06, FLAT, { nu: 10, nv: 3, sharp: 3 });
      if (r() < 0.6) f.within([u + w / 2 + 0.75, 0.5, 0], FLAT, () => (airbox(f), f.block('steel', [0, -0.02, 0.2], [0.8, 0.03, 0.4], FLAT, { bevel: 0.006 })));
    });
  }
}
// what cools a room, outside it: its grille toward +z
function airbox(f) {
  f.block('hull', [0, 0.29, 0.2], [0.78, 0.54, 0.28], FLAT, { bevel: 0.02, tone: [0.82, 0.8, 0.72] });
  f.tube('void', [[-0.12, 0.29, 0.335], [-0.12, 0.29, 0.342]], 0.2, 18);
  for (let i = 0; i < 4; i++) f.tube('iron', Array.from({ length: 17 }, (_, j) => [-0.12 + (0.05 + i * 0.048) * Math.cos((j * Math.PI) / 8), 0.29 + (0.05 + i * 0.048) * Math.sin((j * Math.PI) / 8), 0.35]), 0.005, 4, { cap: false, tone: 1.6 });
  f.mantle([0, 0.55, 0.2], 0.76, 0.26, 0.1, FLAT, { nu: 6, nv: 4, sharp: 3 });
}
// the balconies of one storey: windows to the floor behind them, a board between neighbours, washing left out
function balconies(f, k) {
  const { r, jit } = f;
  for (const q of FLATS.filter((p) => p.turn)) {
    const holes = FLAT_FRONTS[q.of].windows.filter(([wall]) => wall === 'back').map(([, u, y, w, h]) => [inFlat(q, u, 0)[0], y, w, h]);
    const [a, b] = [q.x < -1 ? X[0] : q.x - 3.667, q.x > 1 ? X[1] : q.x + 3.667];
    f.within([0, 0, BACK + 0.1], FLAT, () => {
      outer(f, 'plaster', a, b, 0, HEAD, holes, 0.2, CREAM);
      const home = lights(r(), 0.24);
      for (const h of holes) sash(f, h, h[2] > 2 ? 4 : 2, r() < 0.7 ? home : 'dead');
    });
    // a low wall under a rail, or bars
    const bars = (k + q.n) % 3 === 0;
    if (bars) {
      f.plank('hull', [a, 0.09, Z[1] + 0.06], [b, 0.09, Z[1] + 0.06], 0.07, 0.05, { n: [0, 0, 1], bevel: 0.01, tone: ALU });
      const n = Math.round((b - a) / 0.16);
      for (let i = 1; i < n; i++) f.block('hull', [mix(a, b, i / n), 0.58, Z[1] + 0.06], [0.022, 0.94, 0.035], FLAT, { bevel: 0.003, tone: ALU });
    } else f.block('plaster', [(a + b) / 2, 0.45, Z[1] + 0.06], [b - a, 0.9, 0.12], FLAT, { bevel: 0.01, spread: 0.03, tone: CREAM });
    f.plank('hull', [a, 1.08, Z[1] + 0.06], [b, 1.08, Z[1] + 0.06], 0.06, 0.09, { n: [0, 0, 1], bevel: 0.012, tone: ALU });
    if (!bars) for (let i = 0; i <= 6; i++) f.block('hull', [mix(a + 0.04, b - 0.04, i / 6), 0.98, Z[1] + 0.06], [0.04, 0.17, 0.04], FLAT, { bevel: 0.004, tone: ALU });
    f.fine(() => {
      f.mantle([(a + b) / 2, 1.1, Z[1] + 0.06], b - a - 0.05, 0.1, 0.07, FLAT, { nu: 40, nv: 3, sharp: 3 });
      if (r() < 0.6) f.within([mix(a, b, 0.52), 0, BACK + 0.12], FLAT, () => airbox(f));
      if (r() < 0.6) f.icicles([a + 1, HEAD + 0.01, Z[1] + 0.2], [b - 1, HEAD + 0.01, Z[1] + 0.2], 9, 0.5);
      // two poles for washing on arms that hang from the ceiling
      const y = 1.86;
      for (const s of [0.16, 0.84]) {
        f.plank('steel', [mix(a, b, s), y - 0.03, BACK + 0.3], [mix(a, b, s), y - 0.03, BACK + 0.88], 0.03, 0.03, { tone: 1 });
        for (const z of [BACK + 0.36, BACK + 0.82]) f.block('steel', [mix(a, b, s), (y + HEAD) / 2, z], [0.03, HEAD - y + 0.04, 0.016], FLAT, { bevel: 0.003, tone: 1 });
      }
      for (const z of [BACK + 0.42, BACK + 0.76]) f.tube('brushed', [[mix(a, b, 0.1), y, z], [mix(a, b, 0.9), y, z]], 0.016, 7, { tone: 0.9 });
      if (r() < 0.34) for (let i = 0; i < 5; i++) {
        const [u, w, h] = [mix(a, b, 0.24 + i * 0.12), 0.4 + 0.2 * r(), 0.5 + 0.45 * r()];
        const tone = [[1.0, 0.96, 0.9], [0.34, 0.44, 0.6], [0.66, 0.3, 0.26], [0.8, 0.76, 0.6], [0.4, 0.46, 0.4]][Math.floor(r() * 5)];
        for (const flip of [false, true]) f.sheet('cloth', (s, v) => [u + (s - 0.5) * w * (1 - 0.1 * v), y - 0.01 - (1 - v) * h, BACK + 0.76 + 0.025 * Math.sin(s * 9 + i) * (1 - v) + (flip ? -0.006 : 0.006)], 8, 6, { w, d: h, flip: !flip, tone });
      } else if (r() < 0.4) {
        // bedding hung over the wall and forgotten
        const u = mix(a, b, 0.3 + 0.4 * r());
        const tone = [[0.86, 0.8, 0.72], [0.5, 0.56, 0.7], [0.72, 0.5, 0.5]][Math.floor(r() * 3)];
        f.sheet('cloth', (s, v) => { const t = v * Math.PI; return [u + (s - 0.5) * 1.1, 1.13 + 0.09 * Math.sin(t) - (v < 0.5 ? (0.5 - v) : (v - 0.5)) * 1.5, Z[1] + 0.06 - 0.11 * Math.cos(t) + (v > 0.5 ? 0.02 : -0.02)]; }, 10, 16, { w: 1.1, d: 1.6, flip: true, tone });
      }
    });
  }
  // a board to break through in a fire
  for (const x of [-3.667, 3.667]) {
    f.block('hull', [x, 1.16, (BACK + Z[1]) / 2 + 0.05], [0.04, 2.3, BALCONY - 0.14], FLAT, { bevel: 0.006, tone: [0.9, 0.9, 0.86] });
    f.block('steel', [x, HEAD / 2, Z[1] - 0.02], [0.05, HEAD, 0.05], FLAT, { bevel: 0.006, tone: 1.1 });
  }
  f.fine(() => { if (r() < 0.8) drift(f, [mix(-9, 9, r()), 0, Z[1] - 0.4], 2.4 + 2 * r(), 0.7, 0.2 + 0.2 * r(), jit(0.04)); });
}
// the street floor in front: the caretaker's window, the glass of the entrance and the bicycles' wall
function ground(f, y) {
  f.within([0, y, Z[1] + 0.1], FLAT, () => {
    const eye = [-7.3, 1, 2.8, 1.2];
    outer(f, 'brick', X[0], HALLWAY.left, 0, F, [eye], 0.2, TILE);
    sash(f, eye, 4, 'window');
    const slits = [5.2, 7.3, 9.4].map((x) => [x, 1.9, 1.5, 0.5]);
    outer(f, 'brick', HALLWAY.right, X[1], 0, F, slits, 0.2, TILE);
    for (const q of slits) sash(f, q, 2, 'dead');
    // the entrance: a deep frame, fixed panes at its sides, a rail for the doors that slide behind them and the eye that opens them
    const [a, b] = [HALLWAY.left, HALLWAY.right];
    outer(f, 'plaster', a, b, 2.42, F, [], 0.2, CREAM);
    for (const x of [a + 0.06, -door.w / 2, door.w / 2, b - 0.06]) f.block('hull', [x, 1.21, -0.1], [0.09, 2.42, 0.13], FLAT, { bevel: 0.01, tone: [0.34, 0.3, 0.26] });
    f.block('hull', [(a + b) / 2, 2.38, -0.1], [b - a, 0.1, 0.15], FLAT, { bevel: 0.01, tone: [0.34, 0.3, 0.26] });
    for (const [p, q] of [[a + 0.1, -door.w / 2 - 0.045], [door.w / 2 + 0.045, b - 0.1]]) {
      f.block('glasspane', [(p + q) / 2, 1.2, -0.08], [q - p, 2.24, 0.008], FLAT, { bevel: 0.001 });
      for (const v of [0.05, 0.98]) f.block('hull', [(p + q) / 2, v, -0.1], [q - p, v < 0.5 ? 0.1 : 0.045, 0.08], FLAT, { bevel: 0.006, tone: [0.34, 0.3, 0.26] });
    }
    f.block('brushed', [(a + b) / 2, 0.004, -0.17], [b - a - 0.1, 0.012, 0.07], FLAT, { bevel: 0.002, tone: 0.8 });
    f.block('hull', [(a + b) / 2, 2.42, -0.2], [b - a - 0.1, 0.16, 0.12], FLAT, { bevel: 0.01, tone: [0.34, 0.3, 0.26] });
    f.block('rubber', [0, 2.375, -0.005], [0.24, 0.06, 0.07], FLAT, { bevel: 0.01, tone: 0.6 });
  });
}
// the steps up to the door, a ramp's rail, the roof over them and the name on its edge
function porch(f) {
  const { jit } = f;
  for (let i = 0; i < 3; i++) f.block('concrete', [0, B - 0.2 - i * 0.165, Z[1] + 0.72 + i * 0.42], [4 + i * 0.1, 0.34, 0.5], [0, jit(0.004), 0], { bevel: 0.02, tone: 0.95 });
  for (const k of [-1, 1]) {
    f.block('brick', [k * 2.32, B - 0.06, Z[1] + 1.2], [0.36, 1.1, 1.7], FLAT, { bevel: 0.03, tone: TILE });
    f.block('slab', [k * 2.32, B + 0.5, Z[1] + 1.2], [0.44, 0.07, 1.78], FLAT, { bevel: 0.02, tone: 1 });
    f.mantle([k * 2.32, B + 0.53, Z[1] + 1.2], 0.42, 1.74, 0.14, FLAT, { nu: 5, nv: 12, sharp: 3 });
    f.tube('brushed', [[k * 2.05, B - 0.52, Z[1] + 1.98], [k * 2.05, B + 0.36, Z[1] + 1.98], [k * 2.05, B + 0.86, Z[1] + 0.5], [k * 2.05, B, Z[1] + 0.5]], 0.022, 8, { tone: 0.9 });
    f.block('plaster', [k * 2.62, B + 1.2, Z[1] + 1.7], [0.24, 3.4, 0.24], FLAT, { bevel: 0.02, tone: CREAM });
  }
  f.within([0, B + 2.92, Z[1] + 1.05], FLAT, () => {
    f.block('concrete', [0, 0, 0], [6.4, 0.26, 1.9], FLAT, { bevel: 0.03, tone: 0.95 });
    f.block('hull', [0, 0.02, 0.97], [6.44, 0.44, 0.06], FLAT, { bevel: 0.015, tone: [0.3, 0.24, 0.2] });
    write(f, HIGH.name, [0, 0.02, 1.01], 0.3, { gap: 1.24, tone: [1.05, 0.98, 0.8] });
    f.mantle([0, 0.13, 0], 6.3, 1.8, 0.32, FLAT, { nu: 30, nv: 10, sharp: 5 });
    f.icicles([-3, -0.18, 0.98], [3, -0.18, 0.98], 16, 0.5);
    for (const x of [-1.5, 1.5]) f.within([x, -0.15, 0], [T, 0, 0], () => tubes(f, FLAT, FLAT, 1.2, { guard: false, power: 7, reach: 9 }));
  });
}

// the roof: a wall round it, the house over the stairs and the lift, the water tank, and snow over all of it
function roof(f, y) {
  const [px0, px1, pz1] = [stair.x - stair.w / 2 - 0.2, 1.2, stair.z1];
  for (const [L, out, turn] of [[W + 0.4, Z[1], 0], [W + 0.4, Z[1], Math.PI], [D + 0.4, X[1], T], [D + 0.4, X[1], -T]]) f.within([0, y, 0], [0, turn, 0], () => {
    f.plank('plaster', [-L / 2, 0.5, out + 0.1], [L / 2, 0.5, out + 0.1], 1, 0.2, { n: [0, 0, 1], face: true, bevel: 0.01, tone: CREAM });
    f.plank('slab', [-L / 2 - 0.03, 1.02, out + 0.1], [L / 2 + 0.03, 1.02, out + 0.1], 0.07, 0.3, { n: [0, 0, 1], bevel: 0.015, tone: 0.95 });
    f.mantle([0, 1.045, out + 0.1], L - 0.1, 0.28, 0.12, FLAT, { nu: 60, nv: 4, sharp: 3 });
    for (let i = 0; i <= 9; i++) f.block('hull', [mix(-L / 2 + 0.2, L / 2 - 0.2, i / 9), 1.22, out + 0.1], [0.045, 0.4, 0.045], FLAT, { bevel: 0.005, tone: ALU });
    f.tube('hull', [[-L / 2 + 0.15, 1.42, out + 0.1], [L / 2 - 0.15, 1.42, out + 0.1]], 0.028, 8, { tone: ALU });
  });
  // the house over the stairs
  f.within([0, y, 0], FLAT, () => {
    const mid = (Z[0] + pz1) / 2;
    const deep = pz1 - Z[0];
    f.within([0, 0, pz1], FLAT, () => outer(f, 'plaster', px0, px1, 0, HEAD, [[stair.x, 0, 2.1, 2.2], [-0.85, 0, 2.5, 2.2]], 0.2, CREAM));
    f.within([px0, 0, mid], [0, -T, 0], () => outer(f, 'plaster', -deep / 2, deep / 2, 0, HEAD, [], 0.2, CREAM));
    f.within([px1, 0, mid], [0, T, 0], () => outer(f, 'plaster', -deep / 2, deep / 2, 0, HEAD, [], 0.2, CREAM));
    f.within([0, 0, Z[0] - 0.2], [0, Math.PI, 0], () => outer(f, 'plaster', -px1, -px0, 0, HEAD, [], 0.2, CREAM));
    slab(f, 'concrete', px0 - 0.25, px1 + 0.25, Z[0] - 0.3, pz1 + 0.55, HEAD, HEAD + 0.26, { tone: 0.95 });
    f.mantle([(px0 + px1) / 2, HEAD + 0.25, mid + 0.1], px1 - px0 + 0.4, deep + 0.7, 0.3, FLAT, { nu: 24, nv: 20, sharp: 6 });
    f.icicles([px0, HEAD, pz1 + 0.54], [px1, HEAD, pz1 + 0.54], 18, 0.5);
    f.fine(() => write(f, '屋上', [-2.52, 2.4, pz1 + 0.012], 0.24, { tone: [0.5, 0.09, 0.07] }));
    // the lift's machine room, and the tank of panels on its frame
    slab(f, 'plaster', -2.3, 0, -7.4, -4.6, HEAD + 0.2, HEAD + 2.2, { tone: [0.8, 0.74, 0.62] });
    for (let i = 0; i < 7; i++) f.block('steel', [-1.15, HEAD + 1.0 + i * 0.1, -4.585], [1, 0.05, 0.03], [0.5, 0, 0], { bevel: 0.006, tone: 0.8 });
    f.mantle([-1.15, HEAD + 2.18, -6], 2.3, 2.8, 0.3, FLAT, { nu: 10, nv: 12, sharp: 5 });
    f.within([-4.05, HEAD + 0.25, -5.2], FLAT, () => tank(f));
  });
  f.mantle([0, y - 0.01, 3], 21.6, 9, 0.16, FLAT, { nu: 60, nv: 26, lump: 0.7 });
  f.mantle([-8.4, y - 0.01, -4.5], 5, 5.9, 0.2, FLAT, { nu: 16, nv: 18, lump: 0.8 });
  f.mantle([6.2, y - 0.01, -4.5], 9.4, 5.9, 0.2, FLAT, { nu: 28, nv: 18, lump: 0.8 });
  drift(f, [9.6, y - 0.02, 6.2], 3.6, 2.2, 0.5, 0.8);
  drift(f, [-10, y - 0.02, -1.6], 1.8, 3, 0.45, 0);
}
function tank(f) {
  for (const x of [-1.05, 1.05]) f.plank('steel', [x, 0.12, -1.5], [x, 0.12, 1.5], 0.12, 0.24, { bevel: 0.01, tone: 0.7 });
  for (let i = 0; i < 2; i++) for (const [p, w, turn] of [[[0, 0, 1.25], 2.4, 0], [[0, 0, -1.25], 2.4, Math.PI], [[1.2, 0, 0], 2.5, T], [[-1.2, 0, 0], 2.5, -T]]) for (const s of [-1, 1]) f.within([p[0], 0.75 + i, p[2]], [0, turn, 0], () => {
    f.block('leafplastic', [(s * w) / 4, 0, 0], [w / 2 - 0.02, 0.98, 0.06], FLAT, { bevel: 0.015, tone: [0.8, 0.86, 0.84] });
    f.block('leafplastic', [(s * w) / 4, 0, 0.02], [w / 2 - 0.3, 0.7, 0.07], FLAT, { bevel: 0.05, tone: [0.76, 0.82, 0.8] });
  });
  f.block('leafplastic', [0, 2.27, 0], [2.46, 0.08, 2.56], FLAT, { bevel: 0.02, tone: [0.78, 0.84, 0.82] });
  f.mantle([0, 2.3, 0], 2.4, 2.5, 0.28, FLAT, { nu: 10, nv: 10, sharp: 5 });
  for (const s of [-0.2, 0.2]) f.tube('steel', [[1.36, 0, s], [1.36, 2.6, s]], 0.018, 6, { tone: 1.1 });
  for (let i = 0; i < 9; i++) f.tube('steel', [[1.36, 0.2 + i * 0.28, -0.2], [1.36, 0.2 + i * 0.28, 0.2]], 0.012, 5, { cap: false, tone: 1.1 });
  f.tube('hull', [[-1.24, 0.4, 0.8], [-1.42, 0.4, 0.8], [-1.42, 0.05, 0.8], [-1.42, 0.02, 1.4]], 0.045, 7, { tone: 0.7 });
}

// ---- inside ----

// the face of a corridor's wall toward +z from a to b: paint below, plaster above, open at its holes
function painted(f, a, b, holes, tone, high = HEAD) {
  const face = (kind, p, q, t, z = 0) => { for (const [c, d, lo, hi] of left(a, b, p, q, holes)) f.sheet(kind, (u, v) => [mix(c, d, u), mix(lo, hi, v), z], Math.max(1, Math.round((d - c) / 0.45)), Math.max(1, Math.round((hi - lo) / 0.45)), { w: d - c, d: hi - lo, flip: true, spread: 0, tone: t, shade: (u, v) => 0.92 + 0.13 * f.lump(mix(c, d, u) * 1.7 + a, mix(lo, hi, v) * 1.7) }); };
  face('plaster', 1.1, high, [0.98, 0.94, 0.84]);
  face('plaster', 0, 1.1, tone);
  for (const [c, d] of left(a, b, 1.08, 1.12, holes)) f.block('paint', [(c + d) / 2, 1.1, 0.004], [d - c, 0.03, 0.012], FLAT, { bevel: 0.002, spread: 0, tone: tone.map((v) => 0.6 * v) });
  for (const [c, d] of left(a, b, 0, 0.09, holes)) f.block('rubber', [(c + d) / 2, 0.045, 0.006], [d - c, 0.09, 0.014], FLAT, { bevel: 0.003, spread: 0, tone: 1.4 });
}
// what stands in a flat's doorway: its steel frame, its bell, its number, whose it is, its meters
function entry(f, u, k, q) {
  const { r } = f;
  const open = isOpen(k, q.n);
  const tone = LEAVES[k % 4];
  const no = `${k + 1}0${q.n}`;
  const dark = tone.map((v) => 0.55 * v);
  for (const s of [-1, 1]) f.block('paint', [u + s * 0.475, 1.02, -0.05], [0.05, 2.04, 0.16], FLAT, { bevel: 0.006, tone: dark });
  f.block('paint', [u, 2.045, -0.05], [1, 0.05, 0.16], FLAT, { bevel: 0.006, tone: dark });
  f.block('steel', [u, 0.006, -0.05], [0.9, 0.014, 0.17], FLAT, { bevel: 0.003, tone: 0.9 });
  f.block('void', [u, 1.02, -0.13], [0.94, 2.04, 0.02], FLAT, { bevel: 0.002 });
  f.within([u, 0.012, -0.055], FLAT, () => f.mark('door', FLAT, { leaf: 'metal', w: 0.9, h: 2, tone, right: q.of === 'flatr', ...(open && { flat: `flat-${no}` }) }));
  const s = q.of === 'flatr' ? -1 : 1;
  const at = u + s * 0.68;
  f.block('hull', [at, 1.62, 0.008], [0.17, 0.12, 0.012], FLAT, { bevel: 0.003, tone: 1.05 });
  write(f, no, [at, 1.62, 0.016], 0.075, { tone: 0.06 });
  const name = q.n === 5 && k % 3 === 0 ? null : NAMES[Math.floor(r() * NAMES.length)];
  f.block('steel', [at, 1.47, 0.007], [0.17, 0.08, 0.01], FLAT, { bevel: 0.002, tone: 0.9 });
  f.block('linen', [at, 1.47, 0.012], [0.15, 0.06, 0.003], FLAT, { bevel: 0.001, tone: 0.95 });
  if (name) write(f, name, [at, 1.47, 0.0145], 0.05, { tone: 0.08 });
  f.block('leafplastic', [at, 1.27, 0.012], [0.07, 0.11, 0.022], FLAT, { bevel: 0.006, tone: [0.86, 0.82, 0.72] });
  f.tube('leafplastic', [[at, 1.27, 0.022], [at, 1.27, 0.029]], 0.014, 10, { tone: 0.3 });
  // the door of its meters
  const m = u - s * 0.86;
  if (q.of !== 'single') {
    f.block('paint', [m, 0.92, 0.006], [0.5, 1.5, 0.02], FLAT, { bevel: 0.005, tone: dark.map((v) => 1.4 * v) });
    for (let i = 0; i < 5; i++) f.block('void', [m, 0.3 + i * 0.05, 0.0165], [0.34, 0.02, 0.002], FLAT, { bevel: 0.0005 });
    f.tube('glasspane', [[m, 1.42, 0.012], [m, 1.42, 0.022]], 0.075, 14);
    f.tube('steel', [[m, 1.42, 0.01], [m, 1.42, 0.019]], 0.085, 14, { cap: false, tone: 1 });
  }
  // a newspaper nobody took in
  if (!open && r() < 0.35) for (let i = 0; i < 1 + Math.floor(3 * r()); i++) f.within([u - s * 0.2, 0.02 + i * 0.022, 0.14], [0, 0.4 * r(), 0], () => f.block('linen', FLAT, [0.36, 0.02, 0.24], FLAT, { bevel: 0.006, tone: 0.8 }));
}
// a window on the corridor: frosted, with bars before it
function barred(f, [u, y, w, h], lit) {
  f.pane(lit, [[u - w / 2, y], [u + w / 2, y], [u + w / 2, y + h], [u - w / 2, y + h]], -0.07);
  for (const v of [y, y + h]) f.block('hull', [u, v, -0.02], [w + 0.05, 0.05, 0.12], FLAT, { bevel: 0.006, tone: ALU });
  for (const x of [-w / 2, 0, w / 2]) f.block('hull', [u + x, y + h / 2, -0.03], [0.05, h, x ? 0.12 : 0.07], FLAT, { bevel: 0.006, tone: ALU });
  const n = Math.round(w / 0.13);
  for (let i = 0; i <= n; i++) f.block('hull', [u - w / 2 + (i * w) / n, y + h / 2, 0.055], [0.018, h + 0.1, 0.018], FLAT, { bevel: 0.003, tone: ALU });
  for (const v of [y + 0.05, y + h - 0.05]) f.block('hull', [u, v, 0.05], [w + 0.06, 0.025, 0.022], FLAT, { bevel: 0.003, tone: ALU });
}
// linoleum from x0, z0 to x1, z1, or the ceiling over it
const lay = (f, x0, x1, z0, z1, y, kind, tone, down = false) => f.sheet(kind, (u, v) => [mix(x0, x1, u), y, mix(z0, z1, v)], Math.round((x1 - x0) / 0.5), Math.max(2, Math.round((z1 - z0) / 0.5)), { w: x1 - x0, d: z1 - z0, flip: down, spread: 0, tone, shade: (u, v) => 0.9 + 0.16 * f.lump(mix(x0, x1, u) * 1.3, mix(z0, z1, v) * 1.3 + 7) });

// one storey inside: the corridor from end to end, the hall before the lift, the stairs
function onStorey(f, k) {
  const { r } = f;
  const tone = DADO[k % 4];
  const [z0, z1] = CORRIDOR;
  const [hl, hr] = [stair.x + stair.w / 2 + 0.2, PIPES[0] + PIPES[2] / 2];
  if (k < N) {
    lay(f, X[0], X[1], z0, z1, 0.004, 'leafplastic', [0.36, 0.42, 0.38]);
    lay(f, hl, hr, LIFT.sill, z0, 0.004, 'leafplastic', [0.36, 0.42, 0.38]);
    lay(f, X[0], X[1], z0, z1, HEAD - 0.006, 'plaster', [0.96, 0.94, 0.86], true);
    for (const z of [z0 + 0.06, z1 - 0.06]) f.block('leafplastic', [z < -1 ? (hr + X[1]) / 2 : 0, 0.007, z], [z < -1 ? X[1] - hr : W, 0.006, 0.09], FLAT, { bevel: 0.001, spread: 0, tone: [0.24, 0.28, 0.26] });
  }
  lay(f, hl, hr, LIFT.sill, z0, HEAD - 0.006, 'plaster', [0.96, 0.94, 0.86], true);
  if (k && k < N) {
    // the flats' doors and windows along both sides
    const along = (list, side) => list.map((q) => {
      const [dx] = doorway(q);
      return { q, u: side * dx, panes: FLAT_FRONTS[q.of].windows.filter(([wall]) => wall === 'front').map(([, u, y, w, h]) => [side * inFlat(q, u, 0)[0], y, w, h]) };
    });
    const wall = (list, a, b) => {
      painted(f, a, b, list.flatMap(({ u, panes }) => [[u, -0.1, 1, 2.17], ...panes]), tone);
      for (const { q, u, panes } of list) {
        entry(f, u, k, q);
        const lit = isOpen(k, q.n) ? 'window' : lights(r(), 0.2);
        for (const h of panes) barred(f, h, h[2] < 1 ? 'frost' : lit);
      }
    };
    f.within([0, 0, z1], [0, Math.PI, 0], () => wall(along(FLATS.filter((q) => q.turn), -1), X[0], X[1]));
    f.within([0, 0, z0], FLAT, () => { wall(along(FLATS.filter((q) => q.n === 4), 1), X[0], stair.x - stair.w / 2 - 0.2); wall(along(FLATS.filter((q) => q.n > 4), 1), hr, X[1]); });
  }
  if (!k) hall(f, tone, hr);
  // the sides of the lift's hall and its front
  const deep = z0 - LIFT.sill;
  f.within([hr, 0, (z0 + LIFT.sill) / 2], [0, -T, 0], () => { painted(f, -deep / 2, deep / 2, [], tone); board(f, [-0.35, 1.5, 0.01], k); });
  f.within([hl, 0, (z0 + LIFT.sill) / 2], [0, T, 0], () => { painted(f, -deep / 2, deep / 2, [], tone); if (k < N) hydrant(f, [-0.55, 0, 0]); });
  f.within([0, 0, LIFT.sill], FLAT, () => landing(f, k, hl, hr, tone));
  stairs(f, k, tone);
  // tubes along the ceiling, some of them dead
  const lamp = (x, z, turn, dead, power = 8) => f.within([x, HEAD - 0.01, z], [T, 0, turn], () => tubes(f, FLAT, FLAT, 1.2, { guard: false, dead, power, reach: 9 }));
  if (k < N) for (const [i, x] of [-8.6, 4.4, 9].entries()) lamp(x, (z0 + z1) / 2, 0, (k * 3 + i) % 5 === 3);
  lamp((hl + hr) / 2, -3.1, T, false);
  if (k % 2 === 0 && k < N) f.within([stair.x, F / 2 + 2.1, Z[0] + 0.1], FLAT, () => tubes(f, FLAT, FLAT, 0.9, { guard: false, power: 5, reach: 7 }));
}
// the wall the lift's doors stand in: a steel frame, a call button, the storey's number and a row of numbers over the door
function landing(f, k, a, b, tone) {
  const { x, door: w } = LIFT;
  const no = k === N ? '屋上' : `${k + 1}階`;
  painted(f, a, b, [[x, -0.1, w, 2.2]], tone);
  for (const s of [-1, 1]) f.block('brushed', [x + s * (w / 2 + 0.05), 1.06, -0.09], [0.1, 2.12, 0.22], FLAT, { bevel: 0.008, tone: 0.8 });
  f.block('brushed', [x, 2.13, -0.09], [w + 0.2, 0.1, 0.22], FLAT, { bevel: 0.008, tone: 0.8 });
  // its sill reaches the cab's, and between the two pairs of leaves the way is lined
  f.block('steel', [x, 0.004, -0.144], [w + 0.2, 0.016, 0.32], FLAT, { bevel: 0.002, tone: 1.1 });
  const [c0, c1] = [LIFT.z + LEAFZ.cab + 0.018 - LIFT.sill, LIFT.z + LEAFZ.hall - 0.018 - LIFT.sill];
  for (const s of [-1, 1]) f.block('brushed', [x + s * (w / 2 + 0.056), 1.06, (c0 + c1) / 2], [0.108, 2.12, c1 - c0], FLAT, { bevel: 0.003, tone: 0.7 });
  f.block('brushed', [x, 2.12, (c0 + c1) / 2], [w + 0.22, 0.08, c1 - c0], FLAT, { bevel: 0.003, tone: 0.7 });
  f.block('rubber', [x, 2.32, 0.012], [1.26, 0.13, 0.02], FLAT, { bevel: 0.006, tone: 0.6 });
  for (let i = 0; i <= N; i++) write(f, i === N ? 'R' : String(i + 1), [x - 0.54 + i * 0.09, 2.34, 0.024], i > 8 && i < N ? 0.042 : 0.055, { tone: [0.9, 0.86, 0.74] });
  f.block('brushed', [x + w / 2 + 0.24, 1.1, 0.008], [0.1, 0.22, 0.012], FLAT, { bevel: 0.004, tone: 0.86 });
  for (const [i, up] of [[0, true], [1, false]]) if ((up && k < N) || (!up && k)) {
    f.tube('leafplastic', [[x + w / 2 + 0.24, 1.14 - i * 0.08, 0.012], [x + w / 2 + 0.24, 1.14 - i * 0.08, 0.02]], 0.022, 14, { tone: [1.05, 0.9, 0.6] });
    write(f, up ? '上' : '下', [x + w / 2 + 0.24, 1.14 - i * 0.08, 0.022], 0.022, { tone: 0.1 });
  }
  write(f, no, [b - 0.62, 1.62, 0.006], k === N ? 0.3 : 0.4, { tone: [0.44, 0.08, 0.06] });
  if (k < N) f.within([b - 0.62, 1.2, 0.008], FLAT, () => { f.block('hull', FLAT, [0.42, 0.16, 0.01], FLAT, { bevel: 0.003, tone: 1 }); write(f, '禁煙', [0, 0, 0.007], 0.1, { tone: [0.6, 0.06, 0.05] }); });
}
// the residents' notices on a green board
function board(f, [x, y, z], k) {
  const { r, jit } = f;
  if (k === N) return;
  f.block('cloth', [x, y, z], [1.3, 0.8, 0.02], FLAT, { bevel: 0.006, tone: [0.2, 0.36, 0.26] });
  for (const s of [-1, 1]) (f.block('hull', [x + s * 0.65, y, z + 0.006], [0.03, 0.83, 0.03], FLAT, { bevel: 0.005, tone: ALU }), f.block('hull', [x, y + s * 0.4, z + 0.006], [1.33, 0.03, 0.03], FLAT, { bevel: 0.005, tone: ALU }));
  const words = ['お知らせ', '断水', '回覧', '雪かき', '火の用心', '避難'];
  for (let i = 0; i < 4; i++) if (r() < 0.86) f.within([x - 0.46 + i * 0.3, y + jit(0.07), z + 0.014], [0, 0, jit(0.05)], () => {
    f.block('linen', FLAT, [0.23, 0.32, 0.003], FLAT, { bevel: 0.0008, tone: [[0.98, 0.96, 0.88], [0.96, 0.86, 0.6], [0.8, 0.9, 0.92]][i % 3] });
    write(f, words[(k + i) % words.length], [0, 0.11, 0.003], 0.05, { room: 0.2, tone: [0.1, 0.1, 0.12] });
    for (let j = 0; j < 5; j++) f.block('paint', [0, 0.05 - j * 0.04, 0.002], [0.17 - (j === 4 ? 0.07 : 0), 0.008, 0.001], FLAT, { bevel: 0.0003, tone: 0.3 });
    f.stone('red', [0, 0.145, 0.006], [0.016, 0.016, 0.01], FLAT, { round: 1, n: 1 });
  });
}
// a red box with a hose in it, a red lamp over it
function hydrant(f, [x, y, z]) {
  f.within([x, y, z], FLAT, () => {
    f.block('paint', [0, 1.02, 0.07], [0.72, 1.16, 0.14], FLAT, { bevel: 0.012, tone: [0.62, 0.08, 0.06] });
    f.block('paint', [0, 0.98, 0.146], [0.62, 0.98, 0.012], FLAT, { bevel: 0.004, tone: [0.7, 0.1, 0.07] });
    write(f, '消火栓', [0, 1.36, 0.155], 0.13, { tone: [1.1, 1.05, 0.98] });
    f.tube('brushed', [[0.24, 0.9, 0.15], [0.24, 0.9, 0.18], [0.24, 1.02, 0.18], [0.24, 1.02, 0.15]], 0.008, 6, { tone: 1 });
    f.stone('glow:red', [0, 1.7, 0.03], [0.1, 0.1, 0.09], FLAT, { round: 1, n: 3 });
    f.tube('steel', [[0, 1.7, 0], [0, 1.7, 0.02]], 0.065, 14, { tone: 1 });
  });
}
// the stairs from storey k to the next: walls either side, two flights, a rail up the middle
function stairs(f, k, tone) {
  const [za, zb] = FLIGHT;
  const half = stair.w / 2;
  const [xl, xr, deep] = [stair.x - half, stair.x + half, stair.z1 - stair.z0];
  // the ends of the walls beside them
  for (const x of [xl - 0.1, xr + 0.1]) f.block('plaster', [x, HEAD / 2, stair.z1 - 0.012], [0.2, HEAD, 0.03], FLAT, { bevel: 0.006, tone: [0.98, 0.94, 0.84] });
  const tall = k < N ? F : HEAD;
  for (const [x, turn] of [[xl + 0.015, T], [xr - 0.015, -T]]) f.within([x, 0, (stair.z0 + stair.z1) / 2], [0, turn, 0], () => painted(f, -deep / 2 - 0.2, deep / 2, [], tone, tall));
  if (k === N) {
    lay(f, xl, xr, Z[0], stair.z1, HEAD - 0.006, 'plaster', [0.96, 0.94, 0.86], true);
    f.within([0, 0, Z[0] + 0.015], FLAT, () => painted(f, xl, xr, [], tone));
    // the way on up is barred
    for (const h of [0.45, 0.95]) f.tube('steel', [[xl, h, za - 0.1], [stair.x, h, za - 0.1]], 0.022, 7, { tone: 0.9 });
    f.tube('steel', [[stair.x, 0, za - 0.1], [stair.x, 0.97, za - 0.1]], 0.025, 7, { tone: 0.9 });
    return;
  }
  const n = 10;
  const tilt = Math.atan2(F / 2, za - zb);
  const slope = Math.hypot(za - zb, F / 2);
  f.block('slab', [stair.x, F / 2 - 0.09, (Z[0] + zb) / 2], [stair.w, 0.18, zb - Z[0]], FLAT, { bevel: 0.01, tone: 0.85 });
  for (const [x, up] of [[stair.x - half / 2, 1], [stair.x + half / 2, -1]]) {
    f.within([x, up > 0 ? F / 4 : (3 * F) / 4, (za + zb) / 2], [up * tilt, 0, 0], () => f.block('plaster', [0, -0.17, 0], [half - 0.02, 0.14, slope + 0.06], FLAT, { bevel: 0.01, tone: [0.94, 0.9, 0.82] }));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const h = up > 0 ? ((i + 1) / n) * (F / 2) : F - (i / n) * (F / 2);
      f.block('slab', [x, h - 0.085, mix(za, zb, t)], [half - 0.04, 0.17, (za - zb) / n + 0.02], FLAT, { bevel: 0.008, tone: 0.86 + f.jit(0.03) });
      f.block('rubber', [x, h + 0.001, mix(za, zb, t) + 0.12], [half - 0.1, 0.006, 0.035], FLAT, { bevel: 0.002, tone: 2.2 });
    }
    if (!k && up < 0) for (const h of [0.45, 0.95]) f.tube('steel', [[stair.x, h, za - 0.1], [xr, h, za - 0.1]], 0.022, 7, { tone: 0.9 });
  }
  const at = (t, side) => [stair.x + side * 0.05, side < 0 ? (t * F) / 2 : F - (t * F) / 2, mix(za, zb, t)];
  for (const side of [-1, 1]) {
    const [p, q] = [at(0, side), at(1, side)];
    f.tube('steel', [p, [p[0], p[1] + 0.95, p[2]], [q[0], q[1] + 0.95, q[2]], q], 0.022, 7, { tone: 0.95 });
    for (let i = 1; i < 12; i++) { const c = at(i / 12, side); f.tube('steel', [c, [c[0], c[1] + 0.95, c[2]]], 0.009, 5, { cap: false, tone: 0.95 }); }
  }
}
// the entrance hall: tiles, the caretaker's window, letterboxes, the bicycles' room, and doors nobody opens
function hall(f, tone, hr) {
  const { left: xl, right: xr, way, glass } = HALLWAY;
  const [z0, z1] = [0, Z[1] - 0.1];
  // stone tiles underfoot
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
    const [a, b] = [mix(xl, xr, i / 12), mix(z0, z1, j / 12)];
    f.sheet('slab', (u, v) => [a + 0.004 + u * ((xr - xl) / 12 - 0.008), 0.006, b + 0.004 + v * ((z1 - z0) / 12 - 0.008)], 1, 1, { w: 0.6, d: 0.6, spread: 0.02, tone: (i + j) % 2 ? [0.8, 0.72, 0.62] : [0.62, 0.52, 0.44] });
  }
  lay(f, xl, xr, z0, z1, HEAD - 0.006, 'plaster', [0.98, 0.95, 0.88], true);
  lay(f, xr, X[1], z0, z1, 0.003, 'slab', 0.8);
  lay(f, xr, X[1], z0, z1, HEAD - 0.006, 'plaster', [0.8, 0.8, 0.76], true);
  // the caretaker behind the glass
  const eye = [-5.9, 1.05, 1.5, 0.9];
  f.within([xl, 0, 0], [0, T, 0], () => {
    painted(f, -z1, -z0, [eye], tone);
    f.pane('window', [[eye[0] - 0.75, 1.05], [eye[0] + 0.75, 1.05], [eye[0] + 0.75, 1.95], [eye[0] - 0.75, 1.95]], -0.12);
    for (const v of [1.05, 1.95]) f.block('wood', [eye[0], v, 0], [1.6, 0.06, v < 1.5 ? 0.34 : 0.1], FLAT, { bevel: 0.008, tone: [0.7, 0.5, 0.34] });
    for (const x of [-0.75, 0, 0.75]) f.block('wood', [eye[0] + x, 1.5, -0.03], [0.05, 0.86, 0.06], FLAT, { bevel: 0.006, tone: [0.7, 0.5, 0.34] });
    f.block('hull', [eye[0], 2.12, 0.02], [0.8, 0.2, 0.02], FLAT, { bevel: 0.005, tone: 1.05 });
    write(f, '管理人室', [eye[0], 2.12, 0.034], 0.14, { tone: 0.08 });
    f.within([eye[0] + 0.35, 1.4, 0.012], [0, 0, -0.03], () => { f.block('linen', FLAT, [0.42, 0.2, 0.004], FLAT, { bevel: 0.001, tone: 1 }); write(f, '巡回中', [0, 0, 0.004], 0.11, { tone: [0.6, 0.06, 0.05] }); });
  });
  // the wall to the bicycles, both its faces and its ends
  const cut = [[(way[0] + way[1]) / 2, -0.1, way[1] - way[0], 2.3]];
  f.within([xr - 0.08, 0, 0], [0, -T, 0], () => painted(f, z0, z1, cut, tone));
  f.within([xr + 0.08, 0, 0], [0, T, 0], () => painted(f, -z1, -z0, cut.map(([u, ...q]) => [-u, ...q]), [0.5, 0.52, 0.5]));
  for (const z of way) f.block('plaster', [xr, 1.1, z], [0.17, 2.2, 0.03], FLAT, { bevel: 0.004, tone: 0.95 });
  f.block('plaster', [xr, 2.2, (way[0] + way[1]) / 2], [0.17, 0.03, way[1] - way[0]], FLAT, { bevel: 0.004, tone: 0.95 });
  f.within([xr - 0.09, 2.4, (way[0] + way[1]) / 2], [0, -T, 0], () => { f.block('hull', [0, 0, 0.012], [0.9, 0.22, 0.02], FLAT, { bevel: 0.005, tone: 1 }); write(f, '駐輪場', [0, 0, 0.026], 0.16, { tone: [0.06, 0.2, 0.44] }); });
  f.within([X[1] - 0.015, 0, 0], [0, -T, 0], () => painted(f, z0, z1, [], [0.5, 0.52, 0.5]));
  f.within([0, 0, z1 - 0.015], [0, Math.PI, 0], () => { painted(f, -X[1], -xr - 0.08, [5.2, 7.3, 9.4].map((x) => [-x, 1.9, 1.5, 0.5]), [0.5, 0.52, 0.5]); });
  f.within([0, 0, 0.1], FLAT, () => painted(f, xr + 0.08, X[1], [], [0.5, 0.52, 0.5]));
  // the corridor behind: blank in front, doors to the pumps, the meters and the rubbish
  f.within([0, 0, -0.06], [0, Math.PI, 0], () => painted(f, -X[1], -xr + 0.08, [], tone));
  f.within([0, 0, 0], [0, Math.PI, 0], () => painted(f, -xl, -X[0], [], tone));
  for (const [x, zz] of [[xl, 0], [xr, -0.02]]) f.block('plaster', [x + (x < 0 ? -0.012 : 0), HEAD / 2, zz + (x < 0 ? 0.012 : 0.02)], [x < 0 ? 0.03 : 0.18, HEAD, x < 0 ? 0.03 : 0.1], FLAT, { bevel: 0.006, tone: [0.98, 0.94, 0.84] });
  const doors = [[-8, '機械室'], [4.2, '電気室'], [8.4, '物置']];
  f.within([0, 0, CORRIDOR[0]], FLAT, () => {
    for (const [a, b] of [[X[0], stair.x - stair.w / 2 - 0.2], [hr, X[1]]]) painted(f, a, b, doors.map(([x]) => [x, -0.1, 1, 2.17]), tone);
    for (const [x, word] of doors) {
      for (const s of [-1, 1]) f.block('paint', [x + s * 0.475, 1.02, -0.05], [0.05, 2.04, 0.16], FLAT, { bevel: 0.006, tone: 0.3 });
      f.block('paint', [x, 2.045, -0.05], [1, 0.05, 0.16], FLAT, { bevel: 0.006, tone: 0.3 });
      f.block('void', [x, 1.02, -0.13], [0.94, 2.04, 0.02], FLAT, { bevel: 0.002 });
      f.within([x, 0.012, -0.055], FLAT, () => f.mark('door', FLAT, { leaf: 'metal', w: 0.9, h: 2, tone: [0.5, 0.54, 0.54] }));
      f.block('hull', [x + 0.78, 1.6, 0.008], [0.4, 0.14, 0.012], FLAT, { bevel: 0.003, tone: 1.05 });
      write(f, word, [x + 0.78, 1.6, 0.016], 0.095, { tone: 0.08 });
    }
  });
  // glass against the draught, and mats between it and the street
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [xl + 0.02, -1.3] : [1.3, xr - 0.1];
    f.block('glasspane', [(a + b) / 2, 1.2, glass], [b - a, 2.3, 0.01], FLAT, { bevel: 0.001 });
    for (const x of [a + 0.03, b - 0.03]) f.block('hull', [x, 1.22, glass], [0.06, 2.44, 0.07], FLAT, { bevel: 0.008, tone: [0.34, 0.3, 0.26] });
    for (const v of [0.05, 0.98, 2.42]) f.block('hull', [(a + b) / 2, v, glass], [b - a, 0.06, 0.06], FLAT, { bevel: 0.008, tone: [0.34, 0.3, 0.26] });
  }
  f.block('hull', [(xl + xr) / 2, 2.52, glass], [xr - xl - 0.1, 0.24, 0.08], FLAT, { bevel: 0.01, tone: [0.34, 0.3, 0.26] });
  for (let i = 0; i < 26; i++) f.block('rubber', [0, 0.012, glass + 0.4 + i * 0.05], [2.3, 0.014, 0.034], FLAT, { bevel: 0.004, spread: 0.1, tone: 1.8 });
  drift(f, [1.5, 0, Z[1] - 0.7], 1.6, 0.9, 0.16, 0.2);
  for (const [x, z] of [[-1.9, 1.6], [1.9, 3.6], [0, 6.4], [7.3, 2], [7.3, 5.6]]) f.within([x, HEAD - 0.01, z], [T, 0, x === 0 ? 0 : T], () => tubes(f, FLAT, FLAT, 1.2, { guard: false, dead: x === 7.3 && z > 5, power: 8, reach: 9 }));
}

// storeys a to b inside, their things on them
export const SPAN = [[0, 2], [3, 5], [6, 8], [9, 12]];
export const storeys = (a, b) => (f) => f.fine(() => {
  for (let k = a; k <= b; k++) f.within([0, B + k * F, 0], FLAT, () => {
    onStorey(f, k);
    for (const [what, x, z, turn] of storey(k).things) f.within([x, 0, z], [0, turn, 0], () => (LOOKOUT[what] ?? HALLTHINGS[what])(f));
  });
});
