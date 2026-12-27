// The Redline lab from outside: a white three-storey hospital block with long balconies and rows of windows, a canopy over its glass front, an iron stair up its side and tanks and aerials on its flat roof; its front looks along +z

import { STATES } from './forge.js';
import { dab, door, drift, tubes, wire } from './works.js';
import { BLOCK } from './labplan.js';
import { airlock } from './airlock.js';
import { write } from './kanji.js';

export { BLOCK };

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const NONE = [0, 0, 0];
const TOP = BLOCK.storey * BLOCK.floors;
const PALE = [2.15, 2.12, 2.0];
const pale = (k) => PALE.map((v) => v * k);

// a window of two sliding sashes, w wide and h high about the frame's origin, the glass set back
function sashes(f, w, h, glow) {
  f.within([0, 0, -0.15], NONE, () => f.pane(glow, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]));
  const bar = (p, q, a, b) => f.plank('steel', p, q, a, b, { n: [0, 0, 1], bevel: 0.004, tone: 2 });
  for (const k of [-1, 1]) {
    bar([k * (w / 2 - 0.03), -h / 2, -0.08], [k * (w / 2 - 0.03), h / 2, -0.08], 0.06, 0.12);
    bar([-w / 2, k * (h / 2 - 0.03), -0.08], [w / 2, k * (h / 2 - 0.03), -0.08], 0.06, 0.12);
    bar([k * 0.022, -h / 2, -0.1 + k * 0.018], [k * 0.022, h / 2, -0.1 + k * 0.018], 0.05, 0.03);
  }
  f.block('steel', [0, -h / 2 - 0.035, 0.03], [w + 0.1, 0.04, 0.2], [0.1, 0, 0], { bevel: 0.008, tone: 1.8 });
  f.mantle([0, -h / 2 - 0.015, 0.05], w, 0.13, 0.05, NONE, { nu: 7, nv: 4, sharp: 3, over: 0.01 });
}
// one side of it, W wide in n bays: bands of cast wall between windows, a ledge under each storey, deep and railed where people can step out; gap(i, j) leaves bay i of storey j open, glow(i, j) is what its glass is
function side(f, p, ry, W, n, { deep = 0.3, gap = () => false, blind = () => false, glow = () => 'dead', name = 0 } = {}) {
  const { r, jit } = f;
  const { storey, floors } = BLOCK;
  const b = W / n;
  f.within(p, [0, ry, 0], () => {
    for (let j = 0; j < floors; j++) for (let i = 0; i < n; i++) {
      if (gap(i, j)) continue;
      const [x, y] = [-W / 2 + (i + 0.5) * b, j * storey];
      const o = () => ({ bevel: 0.012, wear: 0.004, tone: pale(1 + jit(0.05)) });
      if (blind(i, j)) {
        for (const [h, at] of [[0.9, 0.45], [1.6, 1.7], [1, 3]]) f.block('concrete', [x, y + at, -0.12], [b - 0.012, h - 0.008, 0.24], NONE, o());
        continue;
      }
      f.block('concrete', [x, y + 0.45, -0.12], [b - 0.012, 0.9, 0.24], NONE, o());
      f.block('concrete', [x, y + 3.0, -0.12], [b - 0.012, 1.0, 0.24], NONE, o());
      for (const k of [-1, 1]) f.block('concrete', [x + k * (b / 2 - 0.16), y + 1.7, -0.12], [0.31, 1.62, 0.24], NONE, o());
      f.within([x, y + 1.7, 0], NONE, () => sashes(f, b - 0.62, 1.6, glow(i, j)));
      // rain has run down from the sill
      if (r() < 0.5) f.plank('concrete', [x + jit(0.5), y + 0.08 + 0.3 * r(), 0.003], [x + jit(0.5), y + 0.86, 0.003], 0.1 + 0.16 * r(), 0.008, { n: [0, 0, 1], bevel: 0.003, tone: 0.95 });
    }
    // piers every other bay, to the roof
    for (let i = 0; i <= n; i += 2) if (!gap(Math.min(i, n - 1), 0) || !gap(Math.max(0, i - 1), 0)) f.block('concrete', [-W / 2 + i * b, TOP / 2, 0.05], [0.34, TOP, 0.3], NONE, { bevel: 0.03, wear: 0.01, tone: pale(0.94) });
    for (let j = 1; j <= floors; j++) {
      const y = j * storey;
      const out = j === floors ? 0.55 : deep;
      const m = Math.round(W / 3);
      for (let i = 0; i < m; i++) f.block('concrete', [-W / 2 + ((i + 0.5) * W) / m, y - 0.08, out / 2 - 0.05], [W / m - 0.01, 0.18, out + 0.1], NONE, { bevel: 0.02, wear: 0.01, tone: pale(1.02) });
      f.mantle([0, y + 0.01, out / 2], W, out, j === floors ? 0.1 : 0.16, NONE, { over: 0.05, sharp: 5, nu: Math.round(W * 2), nv: 6 });
      f.icicles([-W / 2, y - 0.17, out - 0.02], [W / 2, y - 0.17, out - 0.02], Math.round(W * (j === floors ? 1.3 : 0.6)), 0.55);
      if (j === 1) f.block('paint', [0, y - 0.08, out + 0.054], [W, 0.075, 0.012], NONE, { bevel: 0.003, tone: [0.95, 0.13, 0.1] });
      if (deep < 0.6 || j === floors) continue;
      // the balcony's rail
      const posts = Math.round(W / 1.2);
      for (const h of [0.45, 0.78, 1.1]) f.tube('steel', [[-W / 2, y + h, out - 0.06], [0, y + h, out - 0.06], [W / 2, y + h, out - 0.06]], h > 1 ? 0.028 : 0.014, 7, { tone: 1.7 });
      for (let i = 0; i <= posts; i++) f.tube('steel', [[-W / 2 + (i * W) / posts, y, out - 0.06], [-W / 2 + (i * W) / posts, y + 1.1, out - 0.06]], 0.018, 6, { tone: 1.7 });
      f.mantle([0, y + 1.12, out - 0.06], W, 0.07, 0.05, NONE, { nu: Math.round(W * 2), nv: 4, sharp: 3, over: 0.01 });
      // coolers standing on it, and what hangs from them
      for (let i = name + j; i < n; i += 3) if (!gap(i, j)) f.within([-W / 2 + (i + 0.22) * b, y + 0.05, 0.34], [0, jit(0.05), 0], () => cooler(f));
    }
  });
}
// the outdoor half of a cooler: its box, the fan behind its ring, and its feet
function cooler(f) {
  f.block('hull', [0, 0.36, 0], [0.8, 0.56, 0.3], NONE, { bevel: 0.03, tone: 0.95 });
  f.tube('void', [[-0.11, 0.36, 0.146], [-0.11, 0.36, 0.153]], 0.22, 22);
  for (const q of [0.22, 0.15, 0.08]) f.tube('hull', Array.from({ length: 21 }, (_, i) => [-0.11 + q * Math.cos((i / 20) * TAU), 0.36 + q * Math.sin((i / 20) * TAU), 0.162]), 0.007, 5, { cap: false });
  for (let i = 0; i < 4; i++) f.block('hull', [0.26, 0.24 + i * 0.08, 0.153], [0.18, 0.02, 0.012], NONE, { bevel: 0.003, tone: 0.75 });
  for (const k of [-0.3, 0.3]) f.block('steel', [k, 0.04, 0], [0.08, 0.08, 0.34], NONE, { bevel: 0.01 });
  dab(f, [0, 0.65, 0], 0.8, 0.3, 0.1);
}

// the glass front under the canopy: two leaves shut between side lights
function entrance(f) {
  const [w, h] = [4.76, 3.1];
  const z = BLOCK.front - 0.3;
  f.within([0, h / 2, z], NONE, () => f.pane('windowcold1', [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]));
  const bar = (p, q, a = 0.07, b = 0.12) => f.plank('steel', p, q, a, b, { n: [0, 0, 1], bevel: 0.006, tone: 1.9 });
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) bar([x, 0, z + 0.07], [x, h, z + 0.07]);
  for (const y of [0.05, 2.3, h - 0.04]) bar([-w / 2, y, z + 0.07], [w / 2, y, z + 0.07], 0.09);
  for (const k of [-1, 1]) {
    bar([k * 1.7, 1.02, z + 0.07], [k * (w / 2), 1.02, z + 0.07], 0.05);
    f.block('concrete', [k * (w / 2 + 0.03), h / 2, z + 0.14], [0.14, h, 0.36], NONE, { bevel: 0.02, tone: pale(1) });
  }
  f.block('concrete', [0, 3.27, z + 0.12], [w + 0.2, 0.42, 0.44], NONE, { bevel: 0.02, tone: pale(1) });
  // the canopy on two round pillars, its lamp and its snow
  const [x, z0, z1] = [3.9, BLOCK.front, 11.3];
  const mid = (z0 + z1) / 2;
  f.block('concrete', [0, 3.24, mid], [2 * x, 0.3, z1 - z0], NONE, { bevel: 0.04, wear: 0.012, tone: pale(1.04) });
  f.block('concrete', [0, 3.42, z1 - 0.1], [2 * x + 0.06, 0.34, 0.2], NONE, { bevel: 0.03, wear: 0.01, tone: pale(1.04) });
  for (const k of [-1, 1]) f.block('concrete', [k * (x - 0.07), 3.42, mid], [0.2, 0.34, z1 - z0], NONE, { bevel: 0.03, wear: 0.01, tone: pale(1.04) });
  f.block('paint', [0, 3.2, z1 + 0.004], [2 * x, 0.075, 0.012], NONE, { bevel: 0.003, tone: [0.95, 0.13, 0.1] });
  f.mantle([0, 3.4, mid], 2 * x - 0.1, z1 - z0 - 0.1, 0.44, NONE, { over: 0.14, sharp: 6, nu: 26, nv: 16 });
  f.icicles([-x, 3.1, z1], [x, 3.1, z1], 16, 0.7);
  for (const k of [-1, 1]) {
    f.tube('concrete', [[k * 3.3, -0.2, 10.7], [k * 3.3, 0.16, 10.7], [k * 3.3, 0.2, 10.7], [k * 3.3, 3.1, 10.7]], [0.3, 0.3, 0.21, 0.21], 26, { tone: pale(1) });
    f.tube('paint', [[k * 3.3, 0.5, 10.7], [k * 3.3, 1.1, 10.7]], 0.215, 26, { tone: [0.95, 0.13, 0.1], cap: false });
    drift(f, [k * 3.3, -0.05, 10.8], 1.6, 1.4, 0.3, k);
  }
  tubes(f, [0, 3.08, 10.75], [T, 0, T], 1.6, { colour: 'tube', power: 6, reach: 9, guard: false });
  // the glass room you go in by
  f.within([0, 0.05, BLOCK.front], NONE, () => airlock(f, 'in'));
  // two red lamps by the door, as on every place they hold
  for (const k of [-1, 1]) {
    f.tube('steel', [[k * 2.75, 2.5, BLOCK.front], [k * 2.75, 2.5, BLOCK.front + 0.16], [k * 2.75, 2.46, BLOCK.front + 0.2]], 0.018, 7, { tone: 1.6 });
    f.stone('glow:red', [k * 2.75, 2.36, BLOCK.front + 0.2], [0.2, 0.26, 0.2], NONE, { round: 1, rough: 0, n: 4 });
    f.mark('lamp', [k * 2.75, 2.36, BLOCK.front + 0.24], { colour: 'red', power: 9, reach: 11, halo: 1.6 });
  }
  f.block('slab', [0, 0, 9.3], [7.2, 0.1, 4.1], NONE, { bevel: 0.02, tone: 0.9 });
}

// an iron stair up the wall at x = 0 of the frame, climbing storey by storey back and forth along z, x its way out
function stair(f, l = 6.4) {
  const { storey, floors } = BLOCK;
  const w = 1.05;
  for (let j = 0; j < floors; j++) {
    const s = j % 2 ? -1 : 1;
    const x = 0.62;
    const [y0, y1] = [j * storey, (j + 1) * storey];
    const [z0, z1] = [-s * (l / 2 - 0.9), s * (l / 2 - 0.9)];
    for (const k of [-1, 1]) {
      f.plank('iron', [x + (k * w) / 2, y0, z0], [x + (k * w) / 2, y1, z1], 0.2, 0.03, { n: [1, 0, 0], bevel: 0.006, tone: 1.5 });
      if (k > 0) for (const h of [0.55, 1.05]) f.tube('iron', [[x + w / 2, y0 + h, z0], [x + w / 2, y1 + h, z1]], 0.018, 6, { tone: 1.5 });
    }
    const n = 17;
    for (let i = 1; i < n; i++) {
      const [y, z] = [y0 + (i * storey) / n, z0 + (i * (z1 - z0)) / n];
      f.block('iron', [x, y, z], [w, 0.03, 0.27], NONE, { bevel: 0.006, tone: 1.7 });
      if (i % 3 === 0) f.tube('iron', [[x + w / 2, y, z], [x + w / 2, y + 1.05, z]], 0.014, 6, { tone: 1.5 });
      if (i % 2) dab(f, [x, y + 0.02, z], w - 0.1, 0.24, 0.05);
    }
    // the landing at its head, a door behind it, and the posts that carry it
    f.block('iron', [x, y1 - 0.02, z1 + s * 0.5], [w + 0.1, 0.05, 1.1], NONE, { bevel: 0.008, tone: 1.6 });
    f.mantle([x, y1 + 0.01, z1 + s * 0.5], w, 1, 0.12, NONE, { nu: 8, nv: 8, sharp: 4, over: 0.02 });
    for (const h of [0.55, 1.05]) f.tube('iron', [[x - w / 2, y1 + h, z1 + s * 1.03], [x + w / 2, y1 + h, z1 + s * 1.03], [x + w / 2, y1 + h, z1]], 0.018, 6, { tone: 1.5 });
    // a post goes on from where the one two flights below ends
    const from = y0 > storey + 0.01 ? y0 - storey + 1.04 : 0;
    f.tube('iron', [[x + w / 2, from, z1 + s * 1.03], [x + w / 2, y1 + 1.05, z1 + s * 1.03]], 0.04, 8, { tone: 1.5 });
    f.tube('iron', [[x + w / 2, from, z1], [x + w / 2, y1 + 1.05, z1]], 0.032, 8, { tone: 1.5 });
  }
}

// what stands on the roof: the parapet, the lift's house, a water tank on legs, vents, and an aerial mast with a red light
function onRoof(f) {
  const { x: X, back, front } = BLOCK;
  const { jit } = f;
  const mid = (back + front) / 2;
  const deep = front - back;
  f.block('slab', [0, TOP + 0.02, mid], [2 * X - 0.1, 0.3, deep - 0.1], NONE, { bevel: 0.05 });
  const wall = (x, z, turn, l) => f.within([x, TOP, z], [0, turn, 0], () => {
    const n = Math.round(l / 3);
    for (let i = 0; i < n; i++) f.block('concrete', [-l / 2 + ((i + 0.5) * l) / n, 0.5, 0], [l / n - 0.01, 0.94, 0.22], NONE, { bevel: 0.02, wear: 0.008, tone: pale(1 + jit(0.04)) });
    f.block('steel', [0, 0.99, 0], [l + 0.2, 0.05, 0.3], NONE, { bevel: 0.01, tone: 1.6 });
    f.mantle([0, 1.0, 0], l + 0.1, 0.28, 0.14, NONE, { nu: Math.round(l * 2), nv: 5, sharp: 4, over: 0.03 });
  });
  wall(0, front - 0.1, 0, 2 * X);
  wall(0, back + 0.1, Math.PI, 2 * X);
  for (const k of [-1, 1]) wall(k * (X - 0.1), mid, k * T, deep);
  const [hx, hz, hw, hd, hh] = [-8.6, -6.4, 5, 4.6, 3.1];
  const [tx, tz] = [7.8, -6.2];
  f.mantle([0, TOP + 0.17, mid], 2 * X - 0.5, deep - 0.5, 0.42, NONE, { over: 0, sharp: 14, nu: 46, nv: 34, bare: (x, z) => (Math.abs(x - hx) < hw / 2 && Math.abs(z + mid - hz) < hd / 2 ? 0 : 1) });
  // the name along the parapet
  write(f, '第九研究所', [0, TOP + 0.52, front + 0.034], 0.66, { tone: [0.34, 0.02, 0.02], gap: 1.3 });
  // the lift's house: cast walls, a steel door, louvres
  f.within([hx, TOP, hz], NONE, () => {
    for (const [x, z, a, b] of [[0, hd / 2, hw, 0.24], [0, -hd / 2, hw, 0.24], [hw / 2, 0, 0.24, hd], [-hw / 2, 0, 0.24, hd]]) f.block('concrete', [x, hh / 2, z], [a, hh, b], NONE, { bevel: 0.025, wear: 0.008, tone: pale(0.98) });
    f.block('slab', [0, hh + 0.08, 0], [hw + 0.5, 0.22, hd + 0.5], NONE, { bevel: 0.03, wear: 0.012 });
    f.mantle([0, hh + 0.19, 0], hw + 0.4, hd + 0.4, 0.46, NONE, { over: 0.14, sharp: 6, nu: 18, nv: 16 });
    f.icicles([-hw / 2, hh, hd / 2 + 0.24], [hw / 2, hh, hd / 2 + 0.24], 12, 0.6);
    door(f, [1.1, 0.1, hd / 2 + 0.12], 0, 0.95, 2.05, 'normal', { kind: 'steel', tone: 1.1 });
    f.block('void', [-1.0, 1.6, hd / 2 + 0.115], [1.5, 1.1, 0.02], NONE, { bevel: 0.004 });
    for (let i = 0; i < 8; i++) f.block('steel', [-1.0, 1.12 + i * 0.137, hd / 2 + 0.15], [1.5, 0.02, 0.13], [0.6, 0, 0], { bevel: 0.004, tone: 1.5 });
  });
  // the tank: a banded drum under a cone of snow, on braced legs
  f.within([tx, TOP + 0.1, tz], NONE, () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.tube('steel', [[a * 1.05, 0, b * 1.05], [a * 1.0, 1.6, b * 1.0]], 0.06, 8, { tone: 1.3 });
    for (const [p, q] of [[[-1.05, 0.1, 1.05], [1.0, 1.5, 1.0]], [[1.05, 0.1, 1.05], [-1.0, 1.5, 1.0]], [[1.05, 0.1, -1.05], [1.0, 1.5, 1.0]], [[-1.05, 0.1, -1.05], [-1.0, 1.5, 1.0]]]) f.tube('steel', [p, q], 0.022, 6, { tone: 1.3 });
    f.block('steel', [0, 1.62, 0], [2.4, 0.12, 2.4], NONE, { bevel: 0.02, tone: 1.2 });
    f.tube('hull', [[0, 1.68, 0], [0, 1.74, 0], [0, 3.7, 0], [0, 3.76, 0], [0, 4.1, 0]], [1.3, 1.36, 1.36, 1.4, 0.05], 34, { tone: [0.98, 0.95, 0.84] });
    for (const y of [2.1, 2.7, 3.3]) f.tube('steel', [[0, y - 0.03, 0], [0, y + 0.03, 0]], 1.385, 34, { cap: false, tone: 1.4 });
    f.mantle([0, 3.84, 0], 2.7, 2.7, 0.4, NONE, { over: 0.06, sharp: 2, nu: 20, nv: 20 });
    for (const k of [-0.2, 0.2]) f.tube('steel', [[k, 0, 1.48], [k, 3.9, 1.48]], 0.018, 6, { tone: 1.5 });
    for (let y = 0.3; y < 3.8; y += 0.32) f.tube('steel', [[-0.2, y, 1.48], [0.2, y, 1.48]], 0.012, 5, { tone: 1.5 });
    f.tube('rust', [[0.8, 1.6, 0.9], [0.8, 0.3, 0.9], [0.8, 0.22, 1.1], [0.8, 0.2, 4]], 0.06, 9, { cap: false });
  });
  // the mast: three braced legs, aerials, a dish and a red beacon
  const [mx, mz] = [1.6, -5.4];
  f.within([mx, TOP + 0.1, mz], [0, 0.3, 0], () => {
    const leg = (i, v) => [(0.62 - 0.055 * v) * Math.sin((i / 3) * TAU), v, (0.62 - 0.055 * v) * Math.cos((i / 3) * TAU)];
    f.block('concrete', [0, 0.05, 0], [1.7, 0.4, 1.7], NONE, { bevel: 0.06, wear: 0.02 });
    for (let i = 0; i < 3; i++) f.tube('steel', [leg(i, 0), leg(i, 4), leg(i, 8)], 0.045, 7);
    for (let v = 0.3; v < 7.8; v += 0.75) for (let i = 0; i < 3; i++) {
      f.tube('steel', [leg(i, v), leg((i + 1) % 3, v)], 0.018, 5);
      f.tube('steel', [leg(i, v), leg((i + 1) % 3, Math.min(7.9, v + 0.75))], 0.014, 5);
    }
    f.tube('steel', [[0, 7.8, 0], [0, 10.6, 0]], [0.045, 0.012], 6);
    f.block('steel', [0, 7.95, 0], [0.5, 0.06, 0.5], NONE, { bevel: 0.01 });
    for (const [v, l] of [[8.5, 0.9], [8.9, 0.75], [9.3, 0.6], [9.7, 0.45]]) f.tube('steel', [[-l, v, 0], [l, v, 0]], 0.012, 5);
    f.stone('glow:red', [0.2, 8.12, 0.2], [0.24, 0.26, 0.24], NONE, { round: 1, rough: 0, n: 4 });
    f.mark('lamp', [0.2, 8.12, 0.2], { colour: 'red', power: 12, reach: 14, halo: 2.4 });
    f.within([-0.1, 4.6, 0.7], [-0.5, 0.4, 0], () => {
      for (const flip of [false, true]) f.sheet('steel', (u, v) => [v * 0.95 * Math.cos(u * TAU), v * 0.95 * Math.sin(u * TAU), 0.34 * v * v - (flip ? 0.012 : 0)], 28, 7, { w: 4, d: 1, flip });
      for (let i = 0; i < 3; i++) f.tube('steel', [[0.8 * Math.cos(i * 2.1), 0.8 * Math.sin(i * 2.1), 0.25], [0, 0, 0.86]], 0.012, 5);
      f.stone('steel', [0, 0, 0.88], [0.14, 0.14, 0.2], NONE, { round: 1, rough: 0, n: 3 });
      f.tube('steel', [[0, 0, 0], [0, -0.1, -0.5]], 0.06, 8);
    });
  });
  for (const [x, z] of [[-5.6, 5.9], [8.6, 5.9], [9.5, -1]]) {
    f.block('concrete', [x, TOP + 0.25, z], [0.5, 0.36, 0.5], [0, jit(0.4), 0], { bevel: 0.03, wear: 0.01 });
    wire(f, [mx, TOP + 7.3, mz], [x, TOP + 0.4, z], 0.12, 0.008);
  }
  // cowled vents, and coolers in a row
  for (const [x, z, h] of [[-2.6, 0.8, 1.1], [-1.4, 1.6, 0.8], [4.6, 2.4, 1.2]]) {
    f.tube('steel', [[x, TOP, z], [x, TOP + h, z], [x, TOP + h + 0.05, z], [x, TOP + h + 0.2, z], [x, TOP + h + 0.38, z]], [0.24, 0.24, 0.4, 0.4, 0.03], 18, { tone: 1.2 });
    dab(f, [x, TOP + h + 0.3, z], 0.7, 0.7, 0.14);
  }
  for (let i = 0; i < 4; i++) f.within([5.2 + i * 1.15, TOP + 0.15, 0.2], [0, jit(0.04), 0], () => cooler(f));
  for (const k of [-1, 1]) f.tube('steel', [[k * (X - 0.5), TOP - 0.1, front + 0.14], [k * (X - 0.5), 0.4, front + 0.14], [k * (X - 0.5), 0.2, front + 0.3]], 0.055, 9, { tone: 1.5 });
}

export function hospital(f) {
  const { x: X, back, front } = BLOCK;
  const mid = (back + front) / 2;
  const deep = front - back;
  // the dark behind its walls, open where the lift hall stands
  for (const [x, z, a, b] of [[0, front - 0.62, 2 * X - 0.5, 0.1], [0, back + 0.35, 2 * X - 0.5, 0.1], [X - 0.35, mid, 0.1, deep - 0.6], [0.35 - X, mid, 0.1, deep - 0.6]]) f.block('void', [x, TOP / 2, z], [a, TOP, b], NONE, { bevel: 0.004 });
  // a few rooms upstairs are lit, the ground floor with the lamps inside
  const lit = new Set(['1,1', '6,2', '7,1', '2,2']);
  side(f, [0, 0, front], 0, 2 * X, 10, { deep: 1, gap: (i, j) => j === 0 && (i === 4 || i === 5), glow: (i, j) => (j === 0 ? 'windowcold1' : lit.has(`${i},${j}`) ? 'windowcold' : 'dead') });
  side(f, [0, 0, back], Math.PI, 2 * X, 10, { glow: (i, j) => ((i === 3 && j === 1) || (i === 7 && j === 0) ? 'windowcold' : 'dead'), blind: (i, j) => j === 0 && [2, 3, 5].includes(i), name: 1 });
  for (const k of [-1, 1]) side(f, [k * X, 0, mid], k * T, deep, 7, { blind: (i, j) => k < 0 && j === 0 && i === 4, glow: (i, j) => (i === 5 && j === 2 ? 'windowcold' : 'dead'), name: 2 });
  for (const k of [-1, 1]) for (const z of [back, front]) f.block('concrete', [k * X, TOP / 2, z], [0.5, TOP, 0.5], NONE, { bevel: 0.04, wear: 0.012, tone: pale(0.96) });
  entrance(f);
  f.within([X + 0.3, 0, -2.4], NONE, () => stair(f));
  onRoof(f);
  // snow blown against its foot
  for (const [x, z, a, turn] of [[-7.6, front + 0.4, 7.4, 0], [7.6, front + 0.4, 7.4, 0], [-6, back - 0.4, 11, 0], [6, back - 0.4, 11, 0], [-X - 0.4, -4, 10, T], [X + 0.3, 4, 5, T]]) drift(f, [x, -0.06, z], a, 1.9, 0.4 + 0.3 * STATES.normal.snow * f.r(), turn);
}
