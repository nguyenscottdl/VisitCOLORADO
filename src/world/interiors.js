// The rooms behind the doors, from inside: farmhouses under smoked rafters, stores, an inn's rooms and the temple's hall, each with its own things in it

import { INSIDES, LOW, SIZE, fallen, levelsOf, sunken } from './rooms.js';
import { MORE, next, ravage } from './furniture.js';
import { chain, door, firewood, tubes } from './works.js';
import { books, bookcase, chair, crate } from './lakehouse.js';
import { oilLamp as hungLamp } from './pitcage.js';
import { kneeler, pennant } from './chapel.js';
import { TEMPLE, templeHangings, templeShell } from './temple.js';
import { candle } from './cathedral.js';
import { WARD, wardDress, wardShell } from './ward.js';
import { HOME, battenCeiling, calendar, clayWall, entry, galley, godShelf, hardFloor, mats, paperLantern, screens, scroll } from './tatami.js';
import { PRIEST, dressPriest } from './priest.js';
import { FITTED, HUNG } from './fitted.js';
import { HEATERS } from './heaters.js';
import { FIRS, topFir } from './firs.js';
import { ODDS, WALLS } from './oddments.js';
import { FOLK, FOLK_WALLS } from './folk.js';
import { BATHS, BATH_WALLS } from './sento.js';
import { houseShell } from './homeshell.js';

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const mix = (a, b, t) => a + (b - a) * t;
const tint = (t, k) => (Array.isArray(t) ? t.map((v) => v * k) : t * k);
const ring = (rad, n = 16) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);

const oilLamp = (f, burn) => hungLamp(f, { ...burn, lamp: next(f) });

// ---- the shell ----

// the four walls of a room as frames: where, which way they look in, how wide, and which way along them runs
const wallsOf = ({ w, d }) => ({ front: [[0, 0, d / 2], Math.PI, w, -1], back: [[0, 0, -d / 2], 0, w, 1], left: [[-w / 2, 0, 0], T, d, -1], right: [[w / 2, 0, 0], -T, d, 1] });

// the thick dark of a wall behind its face, open where its windows are
function backing(f, W, H, top, holes) {
  const cuts = [...new Set([-W / 2 - 0.4, W / 2 + 0.4, ...holes.flatMap(([u, , a]) => [u - a / 2, u + a / 2])])].sort((a, b) => a - b);
  for (let i = 1; i < cuts.length; i++) {
    const [a, b] = [cuts[i - 1], cuts[i]];
    if (b - a < 0.005) continue;
    const m = (a + b) / 2;
    let runs = [[-0.2, H + 0.12]];
    for (const [u, y, wide, high] of holes) if (Math.abs(m - u) < wide / 2) runs = runs.flatMap(([p, q]) => [[p, y], [y + high, q]].filter(([s, t]) => t - s > 0.01));
    for (const [p, q] of runs) f.block('dark', [m, (p + q) / 2, -0.32], [b - a + 0.004, q - p, 0.32], [0, 0, 0], { bevel: 0.002, tone: 0.8 });
  }
  if (top(0) > H + 0.2) f.within([0, 0, -0.17], [0, 0, 0], () => f.flat('dark', [[-W / 2 - 0.4, H], [W / 2 + 0.4, H], [0, top(0) + 0.4]]));
}
// the parts of a row at height y left between holes, on a wall from -half to half
const between = (half, holes, y, least = 0.05) => {
  let runs = [[-half, half]];
  for (const [u, y0, wide, high] of holes) if (y > y0 && y < y0 + high) runs = runs.flatMap(([a, b]) => (u + wide / 2 <= a || u - wide / 2 >= b ? [[a, b]] : [[a, u - wide / 2], [u + wide / 2, b]].filter(([p, q]) => q - p > least)));
  return runs;
};
// upright boards from y0 to y1, or up to the slope, round the holes
function panels(f, W, y0, y1, holes, kind, tone, step, { top = null, thick = 0.02, vary = 0.1, stripe = 0 } = {}) {
  const { jit } = f;
  const n = Math.round(W / step);
  for (let i = 0; i < n; i++) {
    const u = -W / 2 + ((i + 0.5) * W) / n;
    const end = top ? Math.min(y1, top(u) + 0.04) : y1;
    let runs = [[y0, end]];
    for (const [c, y, wide, high] of holes) if (Math.abs(u - c) < wide / 2 + step * 0.2) runs = runs.flatMap(([a, b]) => (y + high <= a || y >= b ? [[a, b]] : [[a, y], [y + high, b]].filter(([p, q]) => q - p > 0.03)));
    for (const [a, b] of runs) f.plank(kind, [u, a, thick / 2], [u, b, thick / 2], W / n - (stripe ? 0 : 0.004), thick, { n: [0, 0, 1], face: true, bevel: 0.004, seg: Math.max(1, Math.round((b - a) / 0.5)), tone: tint(tone, (1 + jit(vary)) * (stripe && i % 2 ? 1 - stripe : 1)) });
  }
}
// a window seen from inside: its deep reveal, bars, frosted glass and a sill
function window(f, [u, y, w, h, smashed], { tone = 0.9, bars = [2, 2], kind = 'wood' } = {}) {
  f.within([u, y + h / 2, 0], [0, 0, 0], () => {
    if (smashed) {
      // teeth of glass left in the frame, and boards somebody nailed over it
      for (let i = 0; i < 9; i++) {
        const [a, b] = [f.jit(w / 2 - 0.05), i % 2 ? 1 : -1];
        const [q, l] = [0.05 + 0.08 * f.r(), 0.08 + 0.2 * f.r()];
        f.within([0, 0, -0.3], [0, 0, 0], () => f.pane('dead', [[a - q, (b * h) / 2], [a + q, (b * h) / 2], [a + f.jit(q), (b * h) / 2 - b * l]]));
      }
      for (const [v, t] of [[-0.24, 0.1], [0.1, -0.07]]) f.plank('wood', [-w / 2 - 0.18, v * h, 0.075], [w / 2 + 0.18, v * h + t, 0.075], 0.17, 0.026, { n: [0, 0, 1], snap: 0.2, tone: 1 });
    }
    f.pane('frost', [[-w / 2 - 0.02, -h / 2 - 0.02], [w / 2 + 0.02, -h / 2 - 0.02], [w / 2 + 0.02, h / 2 + 0.02], [-w / 2 - 0.02, h / 2 + 0.02]], -0.36);
    for (const k of [-1, 1]) {
      f.plank(kind, [k * (w / 2 + 0.005), -h / 2, -0.17], [k * (w / 2 + 0.005), h / 2, -0.17], 0.36, 0.03, { n: [-k, 0, 0], tone: tint(tone, 0.8) });
      f.plank(kind, [k * (w / 2 + 0.06), -h / 2 - 0.1, 0.03], [k * (w / 2 + 0.06), h / 2 + 0.1, 0.03], 0.11, 0.035, { n: [0, 0, 1], tone });
    }
    f.plank(kind, [-w / 2, h / 2 + 0.005, -0.17], [w / 2, h / 2 + 0.005, -0.17], 0.36, 0.03, { n: [0, -1, 0], tone: tint(tone, 0.7) });
    f.plank(kind, [-w / 2 - 0.14, h / 2 + 0.1, 0.035], [w / 2 + 0.14, h / 2 + 0.1, 0.035], 0.12, 0.045, { n: [0, 0, 1], tone });
    f.plank(kind, [-w / 2 - 0.15, -h / 2 - 0.02, -0.1], [w / 2 + 0.15, -h / 2 - 0.02, -0.1], 0.46, 0.04, { tone });
    if (smashed) return;
    for (let i = 1; i < bars[0]; i++) f.plank(kind, [-w / 2 + (i * w) / bars[0], -h / 2, -0.32], [-w / 2 + (i * w) / bars[0], h / 2, -0.32], 0.035, 0.04, { n: [0, 0, 1], tone });
    for (let i = 1; i < bars[1]; i++) f.plank(kind, [-w / 2, -h / 2 + (i * h) / bars[1], -0.32], [w / 2, -h / 2 + (i * h) / bars[1], -0.32], 0.035, 0.04, { n: [0, 0, 1], tone });
  });
}
// two curtains on a rod, drawn back to a share of the window
function curtains(f, [u, y, w, h], tone, shut = 0.3) {
  f.tube('iron', [[u - w / 2 - 0.25, y + h + 0.13, 0.1], [u + w / 2 + 0.25, y + h + 0.13, 0.1]], 0.011, 6);
  for (const k of [-1, 1]) {
    const wide = 0.2 + (w / 2) * shut;
    f.sheet('cloth', (a, b) => {
      return [u + k * (w / 2 + 0.2) - k * (k > 0 ? 1 - a : a) * wide * (1 - 0.24 * Math.sin(b * Math.PI)), y + h + 0.13 - (1 - b) * (h + 0.36), 0.1 + 0.03 * Math.sin(a * wide * 62) + 0.01 * Math.sin(b * 7 + a * 9)];
    }, 30, 8, { w: wide, d: h, tone, flip: true, shade: (a) => 0.72 + 0.28 * Math.abs(Math.sin(a * wide * 31 + 0.8)) });
  }
}
// floor boards along x, each course in lengths
function boardsUnder(f, w, d, tone, step = 0.17) {
  const { r, jit } = f;
  f.block('dark', [0, -0.16, 0], [w + 0.7, 0.2, d + 0.7], [0, 0, 0], { bevel: 0.002, tone: 0.4 });
  const n = Math.round(d / step);
  for (let i = 0; i < n; i++) {
    const z = -d / 2 + ((i + 0.5) * d) / n;
    let x = -w / 2;
    let l = 1 + 2 * r();
    while (x < w / 2 - 0.01) {
      const e = w / 2 - x - l < 0.6 ? w / 2 : x + l;
      f.plank('wood', [x + 0.003, -0.02, z], [e - 0.003, -0.02 + jit(0.0015), z], d / n - 0.006, 0.04, { face: true, bevel: 0.005, seg: Math.max(1, Math.round((e - x) / 0.32)), tone: tint(tone, 1 + jit(0.17)) });
      x = e;
      l = 1.4 + 1.8 * r();
    }
  }
}
// a flat ceiling of boards on beams, w across and d deep at height h
function ceiling(f, w, d, h, tone, beams, kind = 'paint') {
  const { jit } = f;
  f.block('dark', [0, h + 0.22, 0], [w + 0.9, 0.2, d + 0.9], [0, 0, 0], { bevel: 0.002 });
  const n = Math.round(w / 0.3);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n;
    f.plank(kind, [x, h + 0.02, -d / 2], [x, h + 0.02, d / 2], w / n - 0.004, 0.03, { n: [0, -1, 0], face: true, bevel: 0.005, seg: Math.round(d / 0.5), tone: tint(tone, 1 + jit(0.08)) });
  }
  for (let i = 0; i < beams; i++) {
    const z = -d / 2 + ((i + 0.5) * d) / beams;
    f.plank(kind === 'paint' ? 'paint' : 'dark', [-w / 2, h - 0.08, z], [w / 2, h - 0.08, z], 0.14, 0.2, { n: [0, 0, 1], seg: 6, tone: tint(tone, 0.75) });
  }
}

// an open roof, its ridge along x: rafters, boards over them, a ridge pole and tie beams of whole logs
function openRoof(f, w, d, h, rise, ties) {
  const { r, jit } = f;
  const a = Math.atan2(rise, d / 2);
  const L = d / 2 / Math.cos(a);
  for (const k of [-1, 1]) {
    const on = (x, q, up = 0) => [x, h + rise - q * Math.sin(a) + up * Math.cos(a), k * (q * Math.cos(a) + up * Math.sin(a))];
    const n = [0, -Math.cos(a), -k * Math.sin(a)];
    const m = Math.round((L + 0.12) / 0.19);
    for (let i = 0; i < m; i++) f.plank('wood', on(-w / 2 - 0.05, ((i + 0.5) * (L + 0.12)) / m, 0.08), on(w / 2 + 0.05, ((i + 0.5) * (L + 0.12)) / m, 0.08), (L + 0.12) / m - 0.004, 0.03, { n, face: true, bevel: 0.005, seg: Math.round(w / 0.5), tone: 0.62 * 0.6 * (1 + jit(0.16)) });
    f.within(on(0, (L + 0.2) / 2, 0.2), [k * a, 0, 0], () => f.block('dark', [0, 0, 0], [w + 0.9, 0.16, L + 0.6], [0, 0, 0], { bevel: 0.002 }));
    const c = Math.round(w / 1.05);
    for (let i = 0; i <= c; i++) f.tube('log', [0, 0.35, 0.7, 1].map((t) => on(mix(-w / 2 + 0.1, w / 2 - 0.1, i / c), t * (L + 0.05), 0)), 0.062 + 0.012 * r(), 8, { rough: 0.06, tone: 0.42 });
  }
  f.tube('log', Array.from({ length: 6 }, (_, i) => [mix(-w / 2 - 0.05, w / 2 + 0.05, i / 5), h + rise - 0.13, 0]), 0.13, 10, { rough: 0.06, tone: 0.42 });
  for (const x of ties) {
    f.tube('log', Array.from({ length: 7 }, (_, i) => [x, h + 0.02, mix(-d / 2 - 0.05, d / 2 + 0.05, i / 6)]), 0.125, 10, { rough: 0.07, tone: 0.44 });
    f.tube('log', [[x, h + 0.05, 0], [x, h + rise - 0.15, 0]], 0.08, 8, { rough: 0.05, tone: 0.42 });
  }
}

// the openings of a wall in its own frame: [u, sill, wide, high, smashed]
const holesOf = (R, name, s) => R.windows.flatMap(([wall, u, y, a, b], i) => (wall === name ? [[u * s, y, a, b, Boolean(R.smashed?.includes(i))]] : []));
// a farmhouse: clay walls between smoked posts, mats on the boards, open to the ridge
function cabinShell(f, R) {
  const { w, d, h, rise, door: at } = R;
  boardsUnder(f, w, d, [0.56, 0.43, 0.33], 0.21);
  if (R.mats) mats(f, ...R.mats);
  for (const [name, [p, ry, W, s]] of Object.entries(wallsOf(R))) f.within(p, [0, ry, 0], () => {
    const holes = holesOf(R, name, s);
    const way = name === 'front' ? [[at * s, 0, 0.98, 2.04]] : [];
    const gable = name === 'left' || name === 'right';
    const top = (u) => (gable ? h + rise * (1 - Math.abs(u) / (W / 2)) : h);
    backing(f, W, h, top, [...holes, ...way]);
    clayWall(f, W, h, [...holes, ...way], { top, panels, dado: 0.76 });
    for (const q of holes) if (q[4]) window(f, q, { tone: 0.5 }); else screens(f, q, { torn: R.ravaged ? 4 : 0 });
    for (const q of way) inward(f, q[0], R, 'wood', 0.62);
  });
  openRoof(f, w, d, h, rise, [-w / 4, w / 4]);
}
// the doorway from inside: its frame, the daylight at the end of its passage, a mat before it; its leaf is drawn apart
function inward(f, u, { leaf = 'wood', paint = 1 }, kind = 'wood', tone = 0.8) {
  const [w, h] = [0.92, 2];
  f.within([u, 0, 0], [0, 0, 0], () => {
    f.within([0, h / 2, -0.5], [0, 0, 0], () => f.pane('frost', [[-w / 2 - 0.05, -h / 2 - 0.05], [w / 2 + 0.05, -h / 2 - 0.05], [w / 2 + 0.05, h / 2 + 0.05], [-w / 2 - 0.05, h / 2 + 0.05]]));
    for (const k of [-1, 1]) {
      f.block('lining', [k * (w / 2 + 0.035), h / 2, -0.27], [0.06, h + 0.1, 0.5], [0, 0, 0], { bevel: 0.002, tone: 0.9 });
      f.plank(kind, [k * (w / 2 + 0.07), -0.02, 0.02], [k * (w / 2 + 0.07), h + 0.02, 0.02], 0.15, 0.1, { n: [0, 0, 1], tone: tint(tone, 1.15) });
    }
    for (const y of [-0.025, h + 0.035]) f.block('lining', [0, y, -0.27], [w + 0.14, 0.06, 0.5], [0, 0, 0], { bevel: 0.002, tone: 0.8 });
    f.plank(kind, [-w / 2 - 0.2, h + 0.09, 0.03], [w / 2 + 0.2, h + 0.09, 0.03], 0.18, 0.12, { n: [0, 0, 1], tone: tint(tone, 1.15) });
    f.within([0, 0, leaf === 'metal' ? -0.03 : -0.06], [0, Math.PI, 0], () => f.mark('door', [0, 0, 0], { leaf, w, h, tone: paint }));
  });
  for (let i = 0; i < 9; i++) f.block('cloth', [u, 0.014, 0.3 + i * 0.055], [0.74, 0.024, 0.05], [0, 0, 0], { bevel: 0.01, tone: i % 4 === 1 ? [0.62, 0.3, 0.2] : [0.5, 0.44, 0.36] });
}

// a store's shell: painted boards under a flat ceiling
function shopShell(f, R) {
  const { w, d, h, tone, door: at } = R;
  if (R.floor) hardFloor(f, w, d, R.floor);
  else boardsUnder(f, w, d, [0.66, 0.62, 0.58], 0.2);
  for (const [name, [p, ry, W, s]] of Object.entries(wallsOf(R))) f.within(p, [0, ry, 0], () => {
    const holes = holesOf(R, name, s);
    const way = name === 'front' ? [[at * s, 0, 1.06, 2.1]] : [];
    backing(f, W, h, () => h, [...holes, ...way]);
    panels(f, W, 1.02, h, [...holes, ...way], R.wood ? 'wood' : 'paint', R.wood ?? [0.92, 0.87, 0.74], 0.16);
    panels(f, W, 0, 1.02, [...holes, ...way], 'paint', tone, 0.16);
    for (const [a, b] of between(W / 2, [...holes, ...way], 1.02)) f.plank('paint', [a, 1.02, 0.035], [b, 1.02, 0.035], 0.09, 0.04, { n: [0, 0, 1], tone: tint(tone, 0.8), seg: 6 });
    for (const [a, b] of between(W / 2, way, 0.07)) f.plank('paint', [a, 0.07, 0.03], [b, 0.07, 0.03], 0.15, 0.03, { n: [0, 0, 1], tone: tint(tone, 0.6), seg: 6 });
    f.plank('paint', [-W / 2, h - 0.06, 0.04], [W / 2, h - 0.06, 0.04], 0.13, 0.05, { n: [0, 0, 1], tone: tint(tone, 0.8), seg: 8 });
    for (const q of holes) window(f, q, { tone: tint(tone, 1.1), bars: [4, 2], kind: 'paint' });
    for (const q of way) inward(f, q[0], { leaf: 'plastic', ...R }, 'paint', tint(tone, 0.9));
  });
  ceiling(f, w, d, h, [0.7, 0.68, 0.62], 4);
}
// a room of an inn or a house: mats wall to wall, clay between posts, paper windows, a ceiling on battens
function motelShell(f, R) {
  const { w, d, h, tone, door: at } = R;
  if (R.floor) boardsUnder(f, w, d, [0.72, 0.54, 0.38], 0.16);
  else {
    f.block('dark', [0, -0.14, 0], [w + 0.7, 0.28, d + 0.7], [0, 0, 0], { bevel: 0.002, tone: 0.8 });
    mats(f, -w / 2, w / 2, -d / 2, d / 2);
  }
  for (const [name, [p, ry, W, s]] of Object.entries(wallsOf(R))) f.within(p, [0, ry, 0], () => {
    const holes = holesOf(R, name, s);
    const way = name === 'front' ? [[at * s, 0, 0.98, 2.04]] : [];
    backing(f, W, h, () => h, [...holes, ...way]);
    clayWall(f, W, h, [...holes, ...way], { tone, panels, dado: R.floor ? 0.7 : 0.09, wood: 1.15, step: 1.3 });
    for (const q of holes) if (q[4]) window(f, q, { tone: 0.75, bars: [3, 1] }); else screens(f, q, { torn: R.ravaged ? 5 : 0 });
    for (const q of way) inward(f, q[0], { leaf: 'metal', ...R }, 'wood', 0.7);
  });
  battenCeiling(f, w, d, h);
}

// ---- what stands in them ----

// a cover lying over a bed w wide and l long, its top at y, hanging down drop at the sides and the foot
function quilt(f, w, l, y, tone, { drop = 0.24, from = 0.2, patch = 0 } = {}) {
  const { lump, r } = f;
  const [sx, sz] = [r() * 40, r() * 40];
  const W = w / 2 + drop;
  f.sheet('cloth', (u, v) => {
    const s = (u - 0.5) * 2 * W;
    const q = from * l + v * (l * (1 - from) + drop);
    const [ox, oz] = [Math.max(0, Math.abs(s) - w / 2), Math.max(0, q - l)];
    const wave = 0.05 * (lump(sx + s * 5, sz + q * 4) - 0.4);
    return [Math.sign(s) * Math.min(Math.abs(s), w / 2 + 0.02 + 0.35 * wave), y + 0.05 + wave * (ox || oz ? 0.3 : 1) - Math.max(ox, oz) + 0.03 * Math.cos((s / w) * Math.PI), -l / 2 + Math.min(q, l + 0.02 + 0.3 * wave)];
  }, 34, 38, { w, d: l, tone, shade: (u, v) => (patch ? 0.62 + 0.62 * Math.abs(Math.sin((Math.floor(u * 9) * 12.9 + Math.floor(v * 11) * 78.2) * 3.1)) : 0.86 + 0.24 * lump(u * 9, v * 9)) });
}
const pillow = (f, x, y, z, w = 0.55, tone = [1.25, 1.2, 1.08]) => f.stone('cloth', [x, y, z], [w, 0.17, 0.36], [0.16, f.jit(0.08), 0], { round: 0.62, rough: 0.05, n: 5, tone });
// jars, tins and bottles in a row, wide long, on a board at y
const BRANDS = [[1.05, 0.28, 0.2], [0.92, 0.74, 0.3], [0.24, 0.5, 0.54], [0.4, 0.56, 0.3], [0.94, 0.9, 0.78], [0.78, 0.42, 0.2], [0.3, 0.32, 0.5]];
function goods(f, wide, y, z, { full = 0.8, deep = 1 } = {}) {
  const { r, jit } = f;
  if (full <= 0) return;
  let x = -wide / 2 + 0.08;
  while (x < wide / 2 - 0.07) {
    const [what, tone] = [r(), BRANDS[Math.floor(r() * BRANDS.length)]];
    const n = 1 + Math.floor(r() * 4);
    const s = what < 0.5 ? 0.088 : what < 0.72 ? 0.082 : 0.16;
    for (let i = 0; i < n && x < wide / 2 - 0.07; i++, x += s) {
      for (let j = 0; j < deep; j++) {
        if (r() > full) continue;
        const p = [x + jit(0.006), y, z - j * 0.11 + jit(0.012)];
        if (what < 0.5) {
          f.tube('steel', [p, [p[0], y + 0.11, p[2]]], 0.037, 9, { capTone: 1.8, tone: 1.5 });
          f.tube('paint', [[p[0], y + 0.012, p[2]], [p[0], y + 0.098, p[2]]], 0.0385, 9, { cap: false, tone });
        } else if (what < 0.72) {
          f.tube('china', [p, [p[0], y + 0.12, p[2]], [p[0], y + 0.16, p[2]], [p[0], y + 0.22, p[2]]], [0.034, 0.034, 0.014, 0.013], 8, { tone: tint(tone, 1.3) });
        } else f.block('paint', [p[0], y + 0.1, p[2]], [0.145, 0.2, 0.07], [0, jit(0.1), 0], { bevel: 0.004, tone });
      }
    }
    x += 0.02 + (r() < 0.2 ? 0.25 * r() : 0);
  }
}
// a coat on a peg
function coat(f, x, tone) {
  f.within([x, 1.62, 0.06], [0, 0, 0], () => {
    f.tube('wood', [[0, 0, -0.04], [0, 0.03, 0.05]], 0.014, 6);
    f.sheet('cloth', (u, v) => {
      const a = (u - 0.5) * Math.PI * 1.1;
      const wide = 0.07 + 0.17 * Math.min(1, v * 3.2) + 0.05 * v;
      return [wide * Math.sin(a), 0.03 - 0.95 * v, 0.02 + (0.05 + 0.05 * v) * Math.cos(a) + 0.014 * Math.sin(u * 23) * v];
    }, 26, 14, { w: 0.6, d: 1, tone, shade: (u) => 0.75 + 0.3 * Math.abs(Math.sin(u * 14)) });
    for (const k of [-1, 1]) f.tube('cloth', [[k * 0.2, -0.24, 0.03], [k * 0.26, -0.5, 0.05], [k * 0.25, -0.8, 0.07]], [0.075, 0.062, 0.055], 8, { tone, rough: 0.12 });
  });
}
// the wind-up of a burning thing: its light, seen only as it burns
const flame = (f, p, size, { bed = 0.02, ring = 0.27, wall = 0, power = 13, reach = 10, up = 0.55, out = 0, wide = ring, high = 0 } = {}) => {
  f.mark('fire', p, { size, bed, ring, wall, wide, ...(high ? { high } : {}) });
  f.mark('light', [p[0], p[1] + up, p[2] + out], { colour: 'ember', power, reach, fire: true });
};
// the inside of something open, from its rim down: [radius, height] by turns
const hollow = (f, kind, pts, n, o = {}) => f.sheet(kind, (u, v) => {
  const [q, y] = pts[Math.round(v * (pts.length - 1))];
  return [q * Math.cos(u * TAU), y, q * Math.sin(u * TAU)];
}, n, pts.length - 1, { w: 1.6, d: 0.6, loop: true, ...o });
// a candle in a saucer that you can light; without power it is only wax
function lone(f, p, h = 0.12, { power = 2.6, reach = 6 } = {}) {
  f.tube('china', [p, [p[0], p[1] + 0.008, p[2]], [p[0], p[1] + 0.018, p[2]]], [0.05, 0.065, 0.07], 12, { tone: 2 });
  const y = p[1] + 0.012;
  f.tube('wax', [[p[0], y, p[2]], [p[0], y + 0.012, p[2]], [p[0], y + h * 0.5, p[2]], [p[0], y + h, p[2]]], [0.042, 0.025, 0.022, 0.019], 7, { rough: 0.18, capTone: 1.5 });
  f.tube('char', [[p[0], y + h, p[2]], [p[0] + 0.002, y + h + 0.012, p[2]]], 0.0022, 4);
  if (!power) return;
  const lamp = next(f);
  f.mark('wick', [p[0], y + h, p[2]], { size: 0.95, lamp });
  f.mark('light', [p[0], p[1] + h + 0.2, p[2]], { colour: 'candle', power, reach, lamp, what: 'candle' });
}

const BUILD = {
  ...MORE,
  ...HOME,
  // an electric heater: three glowing bars before a bright reflector behind a wire guard, a dial, and its lead to the wall
  barfire(f) {
    const lamp = next(f);
    const [w, h] = [0.86, 0.58];
    f.within([0, 0.07, 0.02], [0, 0, 0], () => {
      f.block('leafplastic', [0, h / 2, -0.07], [w, h, 0.05], [0, 0, 0], { bevel: 0.015, tone: [0.98, 0.95, 0.86] });
      for (const k of [-1, 1]) f.block('leafplastic', [k * (w / 2 - 0.02), h / 2, 0], [0.045, h, 0.18], [0, 0, 0], { bevel: 0.014, tone: [0.98, 0.95, 0.86] });
      for (const y of [0.03, h - 0.02]) f.block('leafplastic', [0, y, 0], [w, 0.05, 0.18], [0, 0, 0], { bevel: 0.014, tone: [0.98, 0.95, 0.86] });
      f.sheet('brushed', (u, v) => [mix(-w / 2 + 0.05, w / 2 - 0.16, u), mix(0.06, h - 0.05, v), -0.035 - 0.0 * u + 0.05 * (2 * v - 1) ** 2], 2, 10, { w: 0.7, d: 0.5, flip: true, tone: 0.75 });
      for (const y of [0.16, 0.29, 0.42]) {
        f.tube(`glow:ember${lamp}`, [[-w / 2 + 0.08, y, 0.012], [w / 2 - 0.19, y, 0.012]], 0.0125, 10, { cap: false });
        for (const x of [-w / 2 + 0.07, w / 2 - 0.18]) f.tube('china', [[x - 0.02, y, 0.012], [x + 0.02, y, 0.012]], 0.019, 10, { tone: 3 });
      }
      for (let i = 0; i < 15; i++) f.tube('brushed', [[-w / 2 + 0.05, 0.055 + i * 0.034, 0.082], [w / 2 - 0.16, 0.055 + i * 0.034, 0.082]], 0.0032, 5, { cap: false, tone: 0.8 });
      for (const x of [-0.24, 0, 0.13]) f.tube('brushed', [[x, 0.05, 0.079], [x, h - 0.04, 0.079]], 0.004, 5, { cap: false, tone: 0.8 });
      // its panel: a dial, two switches, a vent
      f.block('rubber', [w / 2 - 0.095, h / 2, 0.075], [0.11, h - 0.1, 0.02], [0, 0, 0], { bevel: 0.006, tone: 1.1 });
      f.tube('leafplastic', [[w / 2 - 0.095, 0.42, 0.084], [w / 2 - 0.095, 0.42, 0.108]], [0.036, 0.031], 20, { tone: [0.98, 0.95, 0.86] });
      f.block('red', [w / 2 - 0.095, 0.44, 0.109], [0.006, 0.03, 0.004], [0, 0, 0], { bevel: 0.001, tone: 1.6 });
      for (const y of [0.24, 0.31]) f.block('leafplastic', [w / 2 - 0.095, y, 0.088], [0.05, 0.028, 0.014], [0.18, 0, 0], { bevel: 0.004, tone: [0.98, 0.95, 0.86] });
      f.block(`glow:ember${lamp}`, [w / 2 - 0.095, 0.17, 0.086], [0.012, 0.012, 0.006], [0, 0, 0], { bevel: 0.003 });
      f.tube('leafplastic', [[-0.12, h, 0], [-0.12, h + 0.05, 0], [0.12, h + 0.05, 0], [0.12, h, 0]], 0.012, 8, { tone: [0.7, 0.68, 0.62] });
    });
    for (const k of [-1, 1]) { f.block('rubber', [k * 0.34, 0.03, 0.01], [0.07, 0.06, 0.3], [0, 0, 0], { bevel: 0.015, tone: 1.3 }); f.block('steel', [k * 0.34, 0.07, 0.01], [0.04, 0.04, 0.2], [0, 0, 0], { bevel: 0.008, tone: 1.3 }); }
    f.tube('rubber', [[0.4, 0.14, -0.08], [0.52, 0.03, -0.06], [0.66, 0.012, 0.03], [0.82, 0.015, -0.06], [0.88, 0.1, -0.16], [0.88, 0.26, -0.19]], 0.008, 6, { tone: 1.2 });
    f.block('leafplastic', [0.88, 0.3, -0.2], [0.09, 0.12, 0.025], [0, 0, 0], { bevel: 0.006, tone: [0.95, 0.94, 0.88] });
    f.mark('light', [-0.05, 0.42, 0.34], { colour: 'ember', power: 5, reach: 6, lamp, what: 'electric heater', hot: 3.4 });
  },
  // an iron stove open in front, its pipe going up through the roof
  stove(f, { roof }) {
    f.block('brick', [0, 0.025, 0], [0.92, 0.05, 0.82], [0, 0, 0], { bevel: 0.015 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.tube('iron', [[a * 0.3, 0.26, b * 0.2], [a * 0.36, 0.13, b * 0.25], [a * 0.35, 0.05, b * 0.26]], [0.05, 0.03, 0.045], 7);
    f.block('iron', [0, 0.28, 0], [0.8, 0.06, 0.62], [0, 0, 0], { bevel: 0.02, tone: 1.5 });
    f.block('iron', [0, 0.62, -0.29], [0.74, 0.66, 0.05], [0, 0, 0], { bevel: 0.01, tone: 0.8 });
    for (const k of [-1, 1]) {
      f.block('iron', [k * 0.37, 0.6, 0], [0.05, 0.62, 0.58], [0, 0, 0], { bevel: 0.015, tone: 1.4 });
      for (let i = 0; i < 4; i++) f.tube('iron', [[k * 0.4, 0.4, -0.2 + i * 0.13], [k * 0.4, 0.8, -0.2 + i * 0.13]], 0.012, 6, { tone: 1.7 });
      // one of its two doors, drawn apart
      f.mark('flap', [k * 0.1775, 0.325, 0.305], { leaf: 'flap', w: 0.355, h: 0.56, right: k > 0 });
    }
    f.block('iron', [0, 0.94, 0], [0.88, 0.055, 0.7], [0, 0, 0], { bevel: 0.022, tone: 1.6 });
    for (const x of [-0.2, 0.2]) f.tube('iron', [[x, 0.965, 0.1], [x, 0.975, 0.1]], 0.12, 16, { tone: 1.9 });
    f.tube('iron', [[0, 0.94, -0.16], [0, roof + 0.2, -0.16]], 0.075, 12, { cap: false, tone: 1.3 });
    for (let y = 1.4; y < roof; y += 0.62) f.tube('iron', [[0, y, -0.16], [0, y + 0.045, -0.16]], 0.085, 12, { tone: 1.7 });
    f.within([0.2, 0.975, 0.1], [0, 0.7, 0], () => {
      f.tube('steel', [[0, 0, 0], [0, 0.03, 0], [0, 0.13, 0], [0, 0.17, 0]], [0.09, 0.1, 0.085, 0.04], 14, { tone: 1.5 });
      f.tube('steel', [[0.09, 0.06, 0], [0.15, 0.1, 0], [0.18, 0.15, 0]], [0.018, 0.014, 0.011], 7, { tone: 1.5 });
      f.tube('iron', ring(0.085, 12).slice(0, 7).map(([a, b]) => [a, 0.15 + b, 0]), 0.007, 5, { cap: false });
    });
    flame(f, [0, 0.33, 0.02], 0.42, { ring: 0.25, wall: 0.24, wide: 0.23, high: 0.52, power: 12, reach: 9, up: 0.35, out: 0.4 });
  },
  // a fire drum with holes punched in it, under a hood of tin
  drum(f, { roof }) {
    f.tube('rust', [[0, 0.02, 0], [0, 0.3, 0], [0, 0.6, 0]], [0.29, 0.29, 0.29], 22, { cap: false, tone: 1.1 });
    hollow(f, 'char', [[0.285, 0.6], [0.28, 0.3], [0.01, 0.29]], 22);
    for (const y of [0.04, 0.3, 0.6]) f.tube('rust', ring(0.292, 22).map(([a, b]) => [a, y, b]), 0.014, 6, { cap: false, tone: 0.8 });
    for (let i = 0; i < 9; i++) f.within([0.292 * Math.cos((i / 9) * TAU), 0.16, 0.292 * Math.sin((i / 9) * TAU)], [0, -(i / 9) * TAU + T, 0], () => f.block('void', [0, 0, 0], [0.05, 0.08, 0.012], [0, 0, 0], { bevel: 0.002 }));
    f.tube('steel', [[0, 1.75, 0], [0, 2.05, 0], [0, roof + 0.2, 0]], [0.42, 0.12, 0.1], 18, { cap: false, tone: 0.9 });
    f.sheet('steel', (u, v) => [mix(0.415, 0.02, v) * Math.cos(u * TAU), 1.75 + 0.27 * v, mix(0.415, 0.02, v) * Math.sin(u * TAU)], 18, 2, { w: 1.6, d: 0.6, loop: true, flip: true, tone: 0.6 });
    for (let i = 0; i < 3; i++) f.tube('iron', [[0.4 * Math.cos(i * 2.1), 1.76, 0.4 * Math.sin(i * 2.1)], [0.22 * Math.cos(i * 2.1), roof, 0.22 * Math.sin(i * 2.1)]], 0.006, 4);
    for (const k of [-1, 1]) for (const z of [-0.2, 0.2]) f.block('brick', [k * 0.28, 0.035, z], [0.11, 0.07, 0.22], [0, 0, 0], { bevel: 0.01 });
    f.block('steel', [0, 0.012, 0], [0.8, 0.02, 0.8], [0, 0.05, 0], { bevel: 0.004, tone: 0.7 });
    flame(f, [0, 0.36, 0], 0.5, { ring: 0.24, wall: 0.25, power: 14, reach: 10, up: 0.7 });
  },
  // an iron fire basket on three legs
  brazier(f) {
    for (let i = 0; i < 3; i++) f.tube('iron', [[0.4 * Math.cos(i * 2.094), 0, 0.4 * Math.sin(i * 2.094)], [0.2 * Math.cos(i * 2.094), 0.42, 0.2 * Math.sin(i * 2.094)], [0.36 * Math.cos(i * 2.094), 0.86, 0.36 * Math.sin(i * 2.094)]], [0.024, 0.02, 0.018], 7);
    f.tube('iron', [[0, 0.44, 0], [0, 0.48, 0]], 0.2, 16);
    for (const [y, q] of [[0.46, 0.22], [0.62, 0.3], [0.8, 0.36]]) f.tube('iron', ring(q, 22).map(([a, b]) => [a, y, b]), 0.013, 6, { cap: false });
    for (let i = 0; i < 16; i++) f.tube('iron', [[0.22 * Math.cos((i / 16) * TAU), 0.46, 0.22 * Math.sin((i / 16) * TAU)], [0.36 * Math.cos((i / 16) * TAU), 0.8, 0.36 * Math.sin((i / 16) * TAU)]], 0.009, 5);
    flame(f, [0, 0.52, 0], 0.62, { ring: 0.24, wall: 0.25, power: 20, reach: 12, up: 0.6 });
  },
  wood(f) {
    firewood(f, [0, 0, 0], 0, 6, 4);
  },
  // two bunks, a ladder between them
  bunk(f) {
    for (const x of [-0.48, 0.48]) for (const z of [-1, 1]) f.plank('dark', [x, 0, z], [x, 1.86, z], 0.09, 0.09, { n: [0, 0, 1], bevel: 0.008, tone: 1.6 });
    for (const [y, tone] of [[0.42, [0.28, 0.4, 0.34]], [1.34, [0.58, 0.24, 0.16]]]) {
      for (const k of [-1, 1]) f.plank('wood', [k * 0.47, y - 0.08, -1], [k * 0.47, y - 0.08, 1], 0.17, 0.035, { n: [1, 0, 0], tone: 0.85 });
      for (let i = 0; i < 9; i++) f.plank('wood', [-0.46, y - 0.12, -0.92 + i * 0.23], [0.46, y - 0.12, -0.92 + i * 0.23], 0.12, 0.02, { tone: 0.7 });
      f.block('cloth', [0, y - 0.02, 0], [0.88, 0.16, 1.92], [0, 0, 0], { bevel: 0.05, wear: 0.012, tone: [1, 0.94, 0.8] });
      pillow(f, 0, y + 0.12, -0.74, 0.5);
      quilt(f, 0.86, 1.92, y + 0.02, tone, { drop: 0.16, from: 0.26 });
    }
    for (let i = 0; i < 6; i++) f.tube('wood', [[0.52, 0.24 + i * 0.27, 0.42], [0.52, 0.24 + i * 0.27, 0.8]], 0.017, 6);
    for (const z of [0.42, 0.8]) f.plank('wood', [0.52, 0, z], [0.52, 1.7, z], 0.06, 0.04, { n: [1, 0, 0], tone: 0.95 });
  },
  // a folding cot with a sleeping bag thrown open on it
  cot(f, { white }) {
    for (const x of [-0.36, 0.36]) f.tube('steel', [[x, 0.38, -0.96], [x, 0.38, 0.96]], 0.018, 7, { tone: 1.3 });
    for (const z of [-0.8, 0, 0.8]) for (const k of [-1, 1]) f.tube('steel', [[k * 0.36, 0.38, z], [-k * 0.3, 0.01, z + 0.03 * k]], 0.014, 6, { tone: 1.2 });
    f.sheet('cloth', (u, v) => [(u - 0.5) * 0.72, 0.38 - 0.05 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), (v - 0.5) * 1.92], 10, 16, { w: 0.7, d: 1.9, tone: [0.36, 0.42, 0.3] });
    quilt(f, 0.66, 1.78, 0.39, white ? [0.98, 1, 0.98] : [0.7, 0.32, 0.12], { drop: 0.1, from: 0.12 });
    pillow(f, 0.02, 0.45, -0.78, 0.42, [0.5, 0.54, 0.52]);
  },
  chair(f) {
    chair(f, [0, 0, 0], [0, 0, 0]);
  },
  desk(f) {
    const { jit } = f;
    f.plank('wood', [-0.7, 0.76, 0], [0.7, 0.76, 0], 0.68, 0.045, { seg: 5, tone: 0.7 });
    for (const k of [-1, 1]) {
      f.block('wood', [k * 0.48, 0.37, 0], [0.38, 0.72, 0.62], [0, 0, 0], { bevel: 0.012, tone: 0.62 });
      for (let i = 0; i < 3; i++) (f.block('wood', [k * 0.48, 0.16 + i * 0.22, 0.315], [0.33, 0.19, 0.02], [0, 0, 0], { bevel: 0.008, tone: 0.8 }), f.stone('brass', [k * 0.48, 0.16 + i * 0.22, 0.335], [0.03, 0.03, 0.03], [0, 0, 0], { round: 1, n: 2 }));
    }
    for (let i = 0; i < 5; i++) f.block('paint', [-0.12 + jit(0.14), 0.786 + i * 0.002, 0.06 + jit(0.08)], [0.21, 0.0016, 0.29], [0, jit(0.5), 0], { bevel: 0.0005, tone: [1.05, 1, 0.88] });
    f.within([0.38, 0.785, -0.1], [0, -0.3, 0], () => {
      for (let i = 0; i < 4; i++) f.block('ochre', [jit(0.01), 0.02 + i * 0.042, 0], [0.17, 0.038, 0.24], [0, jit(0.2), 0], { bevel: 0.004, tone: BRANDS[(i * 3) % 7] });
    });
    f.within([-0.48, 0.785, -0.12], [0, 0.5, 0], () => {
      // an oil lamp with a glass chimney
      f.tube('brass', [[0, 0, 0], [0, 0.02, 0], [0, 0.05, 0], [0, 0.11, 0], [0, 0.14, 0]], [0.08, 0.06, 0.08, 0.07, 0.03], 14);
      const lamp = next(f);
      f.tube(`glow:candle${lamp}`, [[0, 0.14, 0], [0, 0.18, 0], [0, 0.24, 0], [0, 0.31, 0]], [0.03, 0.045, 0.026, 0.02], 12);
      f.mark('light', [0, 0.34, 0.1], { colour: 'candle', power: 5, reach: 8, lamp, what: 'oil lamp' });
    });
  },
  // a small table by a bed or chair
  stand(f, { lamp, fall }) {
    f.plank('wood', [-0.23, 0.52, 0], [0.23, 0.52, 0], 0.46, 0.03, { tone: 0.8 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.tube('wood', [[a * 0.18, 0.51, b * 0.18], [a * 0.2, 0, b * 0.2]], [0.02, 0.014], 7, { tone: 0.8 });
    f.block('wood', [0, 0.43, 0], [0.38, 0.13, 0.38], [0, 0, 0], { bevel: 0.01, tone: 0.75 });
    f.stone('brass', [0, 0.43, 0.2], [0.025, 0.025, 0.025], [0, 0, 0], { round: 1, n: 2 });
    if (fall) return;
    if (lamp) {
      const no = next(f);
      f.within([0, 0.535, 0], [0, 0.2, 0], () => paperLantern(f, no));
      f.mark('light', [0, 1.12, 0.06], { colour: 'sodium', power: 5, reach: 7, lamp: no, what: 'lamp' });
    } else {
      f.block('ochre', [-0.05, 0.555, 0.04], [0.15, 0.035, 0.21], [0, 0.4, 0], { bevel: 0.004, tone: [0.3, 0.42, 0.62] });
      f.tube('china', [[0.12, 0.535, -0.08], [0.12, 0.62, -0.08]], [0.035, 0.04], 12, { tone: 2, capTone: 0.4 });
    }
  },
  bookcase(f) {
    bookcase(f, [0, 0, 0], [0, 0, 0], 0.86);
  },
  kitchen(f) {
    galley(f, goods);
  },
  // a radio operator's bench: sets with glowing dials, a mast lead, a headset, a map over it
  radio(f, { lead = true } = {}) {
    const { jit } = f;
    const no = next(f);
    f.plank('wood', [-0.7, 0.74, 0], [0.7, 0.74, 0], 0.62, 0.045, { seg: 4, tone: 0.75 });
    for (const a of [-0.62, 0.62]) for (const b of [-0.24, 0.24]) f.plank('wood', [a, 0, b], [a, 0.72, b], 0.07, 0.07, { n: [0, 0, 1], tone: 0.7 });
    for (const [x, w, h, k] of [[-0.36, 0.52, 0.34, 0], [0.24, 0.46, 0.42, 1]]) f.within([x, 0.765, -0.08], [0, 0, 0], () => {
      f.block('armour', [0, h / 2, 0], [w, h, 0.34], [0, 0, 0], { bevel: 0.02, tone: k ? 0.6 : 0.8 });
      f.within([-w * 0.16, h * 0.62, 0.176], [0, 0, 0], () => f.pane(`dial${no}`, [[-0.12, -0.07], [0.12, -0.07], [0.12, 0.07], [-0.12, 0.07]]));
      for (let i = 0; i < 4; i++) f.tube('iron', [[-w * 0.36 + i * w * 0.24, h * 0.2, 0.17], [-w * 0.36 + i * w * 0.24, h * 0.2, 0.2]], 0.026 - 0.004 * (i % 2), 12, { tone: 1.8 });
      f.tube('iron', [[w * 0.33, h * 0.64, 0.17], [w * 0.33, h * 0.64, 0.205]], 0.048, 14, { tone: 1.6 });
      f.stone(`${k ? 'glow:red' : 'glow:screen'}${no}`, [w * 0.34, h * 0.86, 0.18], [0.02, 0.02, 0.02], [0, 0, 0], { round: 1, n: 2 });
    });
    f.within([0.58, 0.77, 0.12], [0, -0.4, 0], () => {
      f.tube('iron', [[0, 0, 0], [0, 0.02, 0]], 0.06, 12);
      f.tube('iron', [[0, 0.02, 0], [0, 0.2, 0], [0, 0.24, 0.04]], 0.01, 6);
      f.tube('steel', [[0, 0.25, 0.03], [0, 0.25, 0.09]], 0.032, 12, { tone: 1.6 });
    });
    for (let i = 0; i < 3; i++) f.block('paint', [-0.1 + jit(0.16), 0.768 + i * 0.002, 0.2], [0.18, 0.0016, 0.13], [0, jit(0.4), 0], { bevel: 0.0005, tone: [1.05, 1, 0.86] });
    f.tube('rubber', lead ? [[-0.5, 1.08, -0.2], [-0.6, 1.5, -0.27], [-0.55, 2.1, -0.29], [-0.62, 2.5, -0.3]] : [[-0.5, 1.08, -0.2], [-0.66, 0.95, -0.3], [-0.78, 0.4, -0.33], [-0.8, 0.02, -0.2]], 0.011, 6);
    f.mark('light', [0, 1.15, 0.5], { colour: 'dial', power: 1.6, reach: 4, lamp: no, what: 'radio' });
  },
  // a brass telescope on its legs
  scope(f) {
    for (let i = 0; i < 3; i++) f.tube('wood', [[0.04 * Math.cos(i * 2.094), 1.1, 0.04 * Math.sin(i * 2.094)], [0.28 * Math.cos(i * 2.094), 0, 0.28 * Math.sin(i * 2.094)]], [0.018, 0.015], 7, { tone: 0.9 });
    f.stone('brass', [0, 1.14, 0], [0.09, 0.09, 0.09], [0, 0, 0], { round: 1, n: 3 });
    f.within([0, 1.2, 0], [-0.45, 0, 0], () => f.tube('brass', [[0, 0, -0.42], [0, 0, -0.3], [0, 0, -0.29], [0, 0, 0.05], [0, 0, 0.06], [0, 0, 0.42], [0, 0, 0.44], [0, 0, 0.5]], [0.022, 0.022, 0.034, 0.034, 0.045, 0.045, 0.055, 0.055], 14));
  },
  // a workbench under racks of tools as wide as wall leaves, a vice at one end
  bench(f, { wall = 2.4 }) {
    const { r, jit } = f;
    f.plank('wood', [-1.28, 0.86, 0], [1.28, 0.86, 0], 0.7, 0.08, { seg: 8, tone: 0.95 });
    for (const a of [-1.16, 0, 1.16]) for (const b of [-0.27, 0.27]) f.plank('wood', [a, 0, b], [a, 0.82, b], 0.1, 0.1, { n: [0, 0, 1], tone: 0.75 });
    f.plank('wood', [-1.2, 0.24, 0], [1.2, 0.24, 0], 0.6, 0.03, { seg: 4, tone: 0.7 });
    for (let i = 0; i < 4; i++) f.block(i % 2 ? 'paint' : 'steel', [-0.95 + i * 0.6, 0.36, jit(0.08)], [0.36, 0.22, 0.3], [0, jit(0.2), 0], { bevel: 0.02, tone: i % 2 ? BRANDS[i] : 1 });
    f.within([0.95, 0.9, 0.22], [0, 0.2, 0], () => {
      f.block('iron', [0, 0.06, 0], [0.14, 0.12, 0.16], [0, 0, 0], { bevel: 0.02, tone: 1.6 });
      for (const z of [-0.06, 0.09]) f.block('iron', [0, 0.17, z], [0.16, 0.12, 0.05], [0, 0, 0], { bevel: 0.012, tone: 1.8 });
      f.tube('steel', [[0, 0.12, 0.1], [0, 0.12, 0.26]], 0.012, 7), f.tube('steel', [[-0.1, 0.12, 0.25], [0.1, 0.12, 0.25]], 0.008, 6);
    });
    f.block('wood', [0, 1.62, -0.33], [wall, 0.9, 0.03], [0, 0, 0], { bevel: 0.006, tone: 0.6 });
    for (let i = 0; i < 11; i++) {
      const [x, l] = [-1.05 + i * 0.21, 0.24 + 0.26 * r()];
      if (Math.abs(x) > wall / 2 - 0.1) continue;
      f.within([x, 1.92, -0.3], [0, 0, jit(0.05)], () => {
        f.tube('wood', [[0, 0, 0], [0, -l, 0]], [0.016, 0.02], 7, { tone: 1.2 });
        if (i % 3 === 0) f.block('iron', [0, 0.01, 0], [0.14, 0.05, 0.04], [0, 0, 0], { bevel: 0.01, tone: 1.8 });
        else if (i % 3 === 1) f.plank('steel', [0, -l, 0], [0, -l - 0.22, 0], 0.07, 0.006, { n: [0, 0, 1], tone: 1.5 });
        else f.tube('steel', [[0, -l, 0], [0, -l - 0.18, 0]], 0.01, 6, { tone: 1.6 });
      });
    }
    for (let i = 0; i < 26; i++) f.stone('wood', [jit(1.1), 0.905, jit(0.28)], [0.04, 0.008, 0.02], [jit(0.6), r() * 3, jit(0.6)], { n: 1, tone: 1.7 });
  },
  // a rowing boat on trestles, half its planks new
  boat(f) {
    for (const z of [-0.95, 0.95]) {
      f.plank('wood', [-0.5, 0.44, z], [0.5, 0.44, z], 0.1, 0.1, { tone: 0.8 });
      for (const k of [-1, 1]) for (const s of [-1, 1]) f.plank('wood', [k * 0.36, 0.42, z], [k * 0.46, 0, z + s * 0.2], 0.07, 0.05, { n: [0, 0, 1], tone: 0.75 });
    }
    const hull = (u, v, inside) => {
      const t = 2 * v - 1;
      const wide = 0.54 * Math.max(0.02, 1 - Math.abs(t) ** 2.8) - inside;
      const q = (u - 0.5) * Math.PI;
      return [wide * Math.sin(q), 0.52 + inside + (0.4 + 0.14 * t * t) * (1 - Math.abs(Math.cos(q)) ** 0.75), t * (1.8 - inside)];
    };
    for (let i = 0; i < 9; i++) f.sheet('paint', (u, v) => {
      const p = hull((i + u * 1.05) / 9, v, 0);
      const k = 0.012 * (1 - u);
      return [p[0] * (1 + k), p[1], p[2]];
    }, 2, 26, { w: 0.18, d: 3.6, flip: true, tone: [2, 5, 6].includes(i) ? [0.95, 0.78, 0.55] : tint([0.2, 0.44, 0.5], 1 + f.jit(0.16)) });
    f.sheet('wood', (u, v) => hull(u, v, 0.022), 16, 26, { w: 1.2, d: 3.6, tone: 0.95 });
    for (let i = 0; i < 9; i++) f.sweep('wood', Array.from({ length: 9 }, (_, j) => hull(0.04 + (j / 8) * 0.92, 0.1 + i * 0.1, 0.03)), 0.04, 0.02, [0, 0, 1], { tone: 0.8 });
    for (const k of [0.01, 0.99]) f.sweep('wood', Array.from({ length: 15 }, (_, j) => { const p = hull(k, 0.02 + (j / 14) * 0.96, 0); return [p[0], p[1] + 0.005, p[2]]; }), 0.05, 0.035, [0, 1, 0], { tone: 1.1 });
    for (const z of [-0.7, 0.5]) f.plank('wood', [-0.46, 0.8, z], [0.46, 0.8, z], 0.22, 0.03, { tone: 1.1 });
    f.tube('wood', [[-0.3, 0.84, -1.2], [0.1, 0.86, 0.9]], [0.022, 0.018], 7, { tone: 1.2 });
    f.plank('wood', [0.1, 0.86, 0.85], [0.2, 0.87, 1.35], 0.14, 0.02, { tone: 1.2 });
  },
  crate(f) {
    crate(f, [0, 0, 0], [0, 0, 0], 0.56, 1);
  },
  barrel(f) {
    f.tube('wood', [0, 0.12, 0.42, 0.72, 0.84].map((y) => [0, y, 0]), [0.24, 0.27, 0.3, 0.27, 0.24], 20, { tone: 0.8 });
    for (const [y, q] of [[0.08, 0.262], [0.26, 0.296], [0.58, 0.296], [0.76, 0.262]]) f.tube('iron', [[0, y - 0.022, 0], [0, y + 0.022, 0]], q, 20, { cap: false, tone: 1.4 });
  },
  // the shop's counter: a till, scales, a jar, a bell, a lit strip under its glass
  counter(f, { desk }) {
    const { jit } = f;
    f.block('wood', [0, 0.46, -0.02], [2.7, 0.92, 0.6], [0, 0, 0], { bevel: 0.012, tone: 0.55 });
    for (let i = 0; i < 6; i++) f.block('wood', [-1.12 + i * 0.448, 0.48, 0.29], [0.4, 0.7, 0.03], [0, 0, 0], { bevel: 0.02, tone: 0.85 });
    f.plank('wood', [-1.4, 0.95, 0], [1.4, 0.95, 0], 0.74, 0.055, { seg: 8, tone: 1 });
    if (desk) {
      // a guest book, a telephone off its hook, leaflets, a candle
      f.within([-0.35, 0.985, 0.08], [0, 0.12, 0], () => {
        for (const k of [-1, 1]) f.block('paint', [k * 0.16, 0.012, 0], [0.31, 0.022, 0.42], [0, 0, -k * 0.05], { bevel: 0.006, tone: [1.04, 0.99, 0.86] });
        f.block('red', [0, 0.001, 0], [0.68, 0.01, 0.46], [0, 0, 0], { bevel: 0.004 });
        for (let i = 0; i < 9; i++) f.plank('void', [-0.28, 0.0245, -0.16 + i * 0.035], [-0.28 + 0.1 + 0.02 * ((i * 5) % 7), 0.0245, -0.16 + i * 0.035], 0.004, 0.001, { n: [0, 1, 0] });
      });
      f.within([0.55, 0.98, -0.02], [0, -0.3, 0], () => {
        f.block('rubber', [0, 0.05, 0], [0.24, 0.1, 0.2], [-0.12, 0, 0], { bevel: 0.03, tone: 1.6 });
        f.tube('steel', [[0, 0.1, 0.04], [0, 0.115, 0.045]], 0.06, 16, { tone: 1.6 });
        f.sweep('rubber', [[0.3, 0.02, 0.16], [0.34, 0.05, 0.08], [0.34, 0.05, -0.02], [0.3, 0.02, -0.1]], 0.045, 0.03, [0, 1, 0], { tone: 1.6 });
      });
      for (let i = 0; i < 3; i++) f.block('paint', [0.05 + i * 0.12, 0.985 + 0.004 * i, 0.22], [0.1, 0.012, 0.2], [0, jit(0.3), 0], { bevel: 0.001, tone: BRANDS[i * 2] });
      lone(f, [1.12, 0.98, 0.16], 0.12, { power: 2.4, reach: 6 });
      return;
    }
    f.within([0.75, 0.98, -0.04], [0, 0, 0], () => {
      f.block('copper', [0, 0.09, 0], [0.42, 0.18, 0.4], [0, 0, 0], { bevel: 0.03, tone: 1.2 });
      f.block('copper', [0, 0.3, -0.1], [0.4, 0.28, 0.2], [0, 0, 0], { bevel: 0.05, tone: 1.2 });
      f.block('paint', [0, 0.38, 0.002], [0.3, 0.09, 0.012], [0, 0, 0], { bevel: 0.004 });
      for (let i = 0; i < 12; i++) f.tube('iron', [[-0.15 + (i % 4) * 0.1, 0.17, 0.02 + Math.floor(i / 4) * 0.06], [-0.15 + (i % 4) * 0.1, 0.21 - Math.floor(i / 4) * 0.015, 0.03 + Math.floor(i / 4) * 0.06]], [0.008, 0.018], 7, { capTone: 2.4 });
      f.tube('iron', [[0.22, 0.2, 0], [0.27, 0.2, 0], [0.27, 0.32, 0.03]], 0.01, 6);
    });
    f.within([-0.2, 0.98, 0.02], [0, 0.1, 0], () => {
      f.tube('iron', [[0, 0, 0], [0, 0.03, 0], [0, 0.05, 0]], [0.13, 0.12, 0.03], 14, { tone: 1.4 });
      f.tube('brass', [[0, 0.04, 0], [0, 0.3, 0]], 0.012, 7), f.tube('brass', [[-0.2, 0.28, 0], [0, 0.31, 0], [0.2, 0.3, 0]], 0.008, 6);
      for (const [k, y] of [[-1, 0.13], [1, 0.15]]) {
        for (const a of [0, 2.1, 4.2]) f.tube('brass', [[k * 0.2, y + 0.15, 0], [k * 0.2 + 0.08 * Math.cos(a), y, 0.08 * Math.sin(a)]], 0.003, 4);
        f.tube('brass', [[k * 0.2, y - 0.02, 0], [k * 0.2, y, 0]], [0.05, 0.095], 16);
      }
    });
    for (const [x, t] of [[-0.75, [1, 0.3, 0.24]], [-0.95, [0.9, 0.75, 0.3]]]) {
      f.tube('china', [[x, 0.98, -0.1], [x, 1, -0.1], [x, 1.15, -0.1], [x, 1.19, -0.1]], [0.07, 0.08, 0.08, 0.05], 14, { tone: tint(t, 1.7) });
      f.stone('brass', [x, 1.215, -0.1], [0.11, 0.05, 0.11], [0, 0, 0], { round: 0.9, n: 3 });
    }
    for (let i = 0; i < 4; i++) f.block('paint', [0.25 + jit(0.1), 0.982 + i * 0.0015, 0.2 + jit(0.04)], [0.1, 0.0012, 0.2], [0, jit(0.6), 0], { bevel: 0.0004, tone: [1.05, 1, 0.88] });
    lone(f, [1.12, 0.98, 0.16], 0.12, { power: 2.4, reach: 6 });
  },
  // a double-sided rack of goods, loot: how much is left on it
  aisle(f, { loot = 0.5 }) {
    f.block('steel', [0, 0.92, 0], [3.3, 1.7, 0.03], [0, 0, 0], { bevel: 0.006, tone: 1.4 });
    for (const x of [-1.66, 0, 1.66]) f.block('steel', [x, 0.92, 0], [0.05, 1.84, 0.09], [0, 0, 0], { bevel: 0.01, tone: 1.2 });
    f.block('steel', [0, 0.07, 0], [3.34, 0.14, 0.9], [0, 0, 0], { bevel: 0.015, tone: 1 });
    for (const k of [0, Math.PI]) f.within([0, 0, 0], [0, k, 0], () => {
      for (const [y, d] of [[0.14, 0.42], [0.6, 0.38], [1.02, 0.34], [1.42, 0.3]]) {
        f.block('steel', [0, y, 0.02 + d / 2], [3.3, 0.025, d], [0, 0, 0], { bevel: 0.006, tone: 1.5 });
        f.block('paint', [0, y + 0.002, 0.025 + d], [3.3, 0.05, 0.012], [0, 0, 0], { bevel: 0.003, tone: [0.9, 0.86, 0.7] });
        goods(f, 3.2, y + 0.013, d - 0.05, { full: (y > 1.2 ? 0.62 : 1) * loot, deep: 2 });
      }
    });
  },
  // shelves against a wall, up to the hand's reach
  shelves(f, { loot = 0.6 }) {
    for (const x of [-1.68, -0.56, 0.56, 1.68]) f.plank('wood', [x, 0, 0], [x, 2.25, 0], 0.4, 0.035, { n: [1, 0, 0], seg: 4, tone: 0.75 });
    for (const y of [0.1, 0.55, 1, 1.45, 1.88]) {
      f.plank('wood', [-1.7, y, 0], [1.7, y, 0], 0.4, 0.03, { seg: 7, tone: 0.85 });
      for (const x of [-1.12, 0, 1.12]) f.within([x, 0, 0], [0, 0, 0], () => goods(f, 1.04, y + 0.016, 0.08, { full: (y > 1.7 ? 0.55 : 1) * loot, deep: 2 }));
    }
    f.plank('wood', [-1.72, 2.26, 0], [1.72, 2.26, 0], 0.42, 0.04, { seg: 5, tone: 0.7 });
  },
  // three cold cabinets with glass doors; cracked: the glass broken, one door hanging open
  fridge(f, { cracked }) {
    for (let i = 0; i < 3; i++) f.within([-1.02 + i * 1.02, 0, 0], [0, 0, 0], () => {
      f.block('hull', [0, 1.05, -0.33], [1, 2.1, 0.08], [0, 0, 0], { bevel: 0.01, tone: 0.6 });
      for (const k of [-1, 1]) f.block('hull', [k * 0.48, 1.05, 0], [0.05, 2.1, 0.74], [0, 0, 0], { bevel: 0.015, tone: 0.75 });
      f.block('hull', [0, 2.02, 0], [1, 0.22, 0.76], [0, 0, 0], { bevel: 0.02, tone: [0.4, 0.66, 0.7] });
      f.block('hull', [0, 0.12, 0], [1, 0.24, 0.74], [0, 0, 0], { bevel: 0.02, tone: 0.55 });
      for (const y of [0.3, 0.72, 1.14, 1.54]) {
        f.block('steel', [0, y, -0.05], [0.9, 0.012, 0.5], [0, 0, 0], { bevel: 0.003, tone: 1.6 });
        goods(f, 0.86, y + 0.008, 0.1, { full: cracked ? 0.16 : 0.55, deep: 2 });
      }
      if (cracked) f.within([0, 1.08, 0.366], [0, 0, 0], () => {
        // the pane, starred from where it was struck, with a hole in it
        const c = [0.12 - 0.1 * i, 0.25 - 0.3 * i];
        const rim = [[-0.42, -0.8], [0, -0.8], [0.42, -0.8], [0.42, -0.2], [0.42, 0.45], [0.42, 0.8], [0, 0.8], [-0.42, 0.8], [-0.42, 0.3], [-0.42, -0.35]];
        const inner = rim.map(([a, b]) => { const l = Math.hypot(a - c[0], b - c[1]); const q = (0.1 + 0.16 * f.r()) / l; return [c[0] + (a - c[0]) * q, c[1] + (b - c[1]) * q]; });
        rim.forEach((a, k) => {
          const m = (k + 1) % rim.length;
          if ((k + i) % 4 !== 3) f.pane('dead', [a, rim[m], inner[m], inner[k]], 0.001 * (k % 2));
          f.tube('ice', [[...inner[k], 0.004], [...a, 0.004]], 0.0022, 4, { cap: false });
        });
      });
      f.tube('glow:dead', [[-0.42, 0.3, 0.27], [-0.42, 1.84, 0.27]], 0.016, 8);
      for (const k of [-1, 1]) f.block('steel', [k * 0.45, 1.08, 0.36], [0.05, 1.66, 0.03], [0, 0, 0], { bevel: 0.008, tone: 1.5 });
      for (const y of [0.26, 1.89]) f.block('steel', [0, y, 0.36], [0.94, 0.05, 0.03], [0, 0, 0], { bevel: 0.008, tone: 1.5 });
      f.tube('steel', [[0.38, 0.86, 0.38], [0.38, 0.88, 0.42], [0.38, 1.28, 0.42], [0.38, 1.3, 0.38]], 0.011, 6, { tone: 1.7 });

    });
  },
  papers(f) {
    const { jit } = f;
    for (let i = 0; i < 4; i++) f.plank('wood', [-0.52, 0.32 + i * 0.3, 0.16 - i * 0.09], [0.52, 0.32 + i * 0.3, 0.16 - i * 0.09], 0.05, 0.02, { n: [0, 0, 1], tone: 0.9 });
    for (const k of [-1, 1]) f.plank('wood', [k * 0.53, 0, 0.2], [k * 0.53, 1.5, -0.18], 0.06, 0.05, { n: [0, 0, 1], tone: 0.8 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i * 3 + j) % 5) f.within([-0.38 + j * 0.25, 0.46 + i * 0.3, 0.155 - i * 0.09], [-0.24, 0, jit(0.04)], () => {
      f.block('paint', [0, 0, 0], [0.2, 0.27, 0.012], [0, 0, 0], { bevel: 0.002, tone: BRANDS[(i * 2 + j * 3) % 7] });
      f.block('paint', [0, 0.09, 0.007], [0.17, 0.05, 0.002], [0, 0, 0], { bevel: 0.0005, tone: 1.1 });
    });
  },
  tyres(f) {
    for (let i = 0; i < 4; i++) f.within([f.jit(0.03), 0.1 + i * 0.2, f.jit(0.03)], [0, i, 0], () => {
      f.tube('rubber', ring(0.265, 26).map(([a, b]) => [a, 0, b]), 0.098, 10, { cap: false, tone: 1.4 });
      for (let j = 0; j < 26; j++) f.block('rubber', [0.355 * Math.cos((j / 26) * TAU), 0, 0.355 * Math.sin((j / 26) * TAU)], [0.02, 0.15, 0.05], [0, -(j / 26) * TAU, 0], { bevel: 0.006, tone: 1.8 });
    });
  },
  sacks(f) {
    const { jit } = f;
    for (const [x, y, z, t] of [[-0.28, 0.13, 0, 0.1], [0.28, 0.13, 0.03, -0.2], [0, 0.36, 0, 0.3]]) {
      f.stone('cloth', [x, y, z], [0.58, 0.27, 0.72], [jit(0.05), t, jit(0.05)], { round: 0.55, rough: 0.08, n: 6, tone: [0.92, 0.76, 0.52] });
      f.within([x, y, z], [0, t, 0], () => f.tube('cloth', [[0, 0.02, 0.33], [0.01, 0.03, 0.4]], [0.05, 0.08], 8, { tone: [0.92, 0.76, 0.52] }));
    }
  },
  // drawers with an old television on them; tipped: shoved over against the window
  dresser(f, { screen, tipped }) {
    f.within([0, 0, 0], [tipped ? 0.09 : 0, 0, 0], () => {
      f.block('wood', [0, 0.42, 0], [1.36, 0.74, 0.46], [0, 0, 0], { bevel: 0.015, tone: 0.62 });
      f.plank('wood', [-0.7, 0.81, 0], [0.7, 0.81, 0], 0.5, 0.035, { seg: 4, tone: 0.8 });
      for (let i = 0; i < 6; i++) f.within([-0.34 + (i % 2) * 0.68, 0.2 + Math.floor(i / 2) * 0.23, 0.235 + (tipped && i === 3 ? 0.16 : 0)], [0, 0, 0], () => {
        f.block('wood', [0, 0, 0], [0.63, 0.2, 0.025], [0, 0, 0], { bevel: 0.01, tone: 0.85 });
        f.tube('brass', [[-0.06, 0, 0.012], [-0.05, 0, 0.035], [0.05, 0, 0.035], [0.06, 0, 0.012]], 0.007, 6);
      });
    });
    if (!screen) return;
    const no = screen === 'smashed' ? 0 : next(f);
    f.within([-0.05, 0.83, -0.02], [0, 0.12, 0], () => {
      f.block('wood', [0, 0.25, 0], [0.68, 0.48, 0.4], [0, 0, 0], { bevel: 0.03, tone: 0.75 });
      f.block('iron', [-0.07, 0.26, 0.195], [0.48, 0.38, 0.03], [0, 0, 0], { bevel: 0.03, tone: 1.4 });
      f.within([-0.07, 0.26, 0.214], [0, 0, 0], () => f.pane(screen === 'smashed' ? 'dark' : `telly${no}`, [[-0.2, -0.15], [0.2, -0.15], [0.215, 0], [0.2, 0.15], [-0.2, 0.15], [-0.215, 0]]));
      for (const y of [0.36, 0.27]) f.tube('iron', [[0.25, y, 0.19], [0.25, y, 0.225]], 0.028, 12, { tone: 2 });
      for (const k of [-1, 1]) f.tube('steel', [[0, 0.49, 0], [k * 0.24, 0.85, -0.05]], 0.004, 5, { tone: 1.8 });
      if (screen !== 'smashed') f.mark('light', [-0.07, 0.3, 0.75], { colour: 'telly', power: 2.2, reach: 5, lamp: no, what: 'television' });
    });
  },
  heater(f) {
    f.block('hull', [0, 0.32, 0], [1.26, 0.5, 0.18], [0, 0, 0], { bevel: 0.025, tone: 0.72 });
    for (let i = 0; i < 9; i++) f.plank('iron', [-0.54, 0.16 + i * 0.035, 0.094], [0.3, 0.16 + i * 0.035, 0.094], 0.016, 0.008, { n: [0, 0, 1], tone: 1.5 });
    for (const x of [0.42, 0.53]) f.tube('iron', [[x, 0.46, 0.085], [x, 0.46, 0.115]], 0.022, 10, { tone: 1.8 });
  },
  // a bag left open, a coat and boots by it
  bags(f) {
    const tone = [0.4, 0.3, 0.22];
    f.sheet('cloth', (u, v) => {
      const a = u * TAU;
      const q = 0.16 + 0.03 * Math.sin(a * 3) + 0.03 * Math.sin(v * Math.PI);
      return [q * 1.9 * Math.cos(a), 0.3 * v, q * Math.sin(a)];
    }, 30, 8, { w: 1.6, d: 0.3, loop: true, tone });
    f.stone('cloth', [0, 0.26, 0], [0.54, 0.12, 0.26], [0, 0, 0], { round: 0.7, rough: 0.2, n: 5, tone: [0.3, 0.42, 0.48] });
    for (const z of [-0.15, 0.15]) f.tube('cloth', [[-0.13, 0.27, z], [-0.1, 0.4, z * 0.8], [0.1, 0.4, z * 0.8], [0.13, 0.27, z]], 0.014, 6, { tone: tint(tone, 0.7) });
  },
  // a tin bath with a fire of chair legs in it
  tub(f) {
    f.tube('steel', [[0, 0.02, 0], [0, 0.1, 0], [0, 0.3, 0]], [0.24, 0.29, 0.34], 24, { cap: false, tone: 1.1 });
    hollow(f, 'char', [[0.335, 0.3], [0.27, 0.12], [0.01, 0.1]], 24);
    f.tube('steel', ring(0.342, 26).map(([a, b]) => [a, 0.3, b]), 0.014, 6, { cap: false, tone: 1.5 });
    for (let i = 0; i < 6; i++) f.block('brick', [0.27 * Math.cos(i * 1.047), 0.03, 0.27 * Math.sin(i * 1.047)], [0.2, 0.06, 0.1], [0, -i * 1.047, 0], { bevel: 0.01 });
    flame(f, [0, 0.14, 0], 0.5, { ring: 0.24, wall: 0.27, power: 14, reach: 10, up: 0.6 });
  },

  // ---- the temple ----
  kneeler: (f, { bow = 0.2, black = false }) => kneeler(f, { bow, tone: black ? [0.09, 0.085, 0.09] : [0.32, 0.045, 0.045] }),

};

// what hangs on the walls and from the roof of each room; on(wall, fn) works in that wall's frame, x along it the way the plan runs
// what hangs in the cabins: their front window is left of the door, one more in the back and one in the left gable
const lampOver = (f, x, z, power = 6) => f.within([x, 2.52, z], [0, 0, 0], () => oilLamp(f, { power, reach: 8 }));
const DRESS = {
  trapper(f, { on }) {
    lampOver(f, 0.75, 0.05);
    on('front', (s) => [1.95, 2.2].forEach((x, i) => coat(f, x * s, [[0.34, 0.26, 0.18], [0.28, 0.36, 0.3]][i])));
    // snowshoes crossed over the bed, and traps
    on('right', (s) => {
      for (const k of [-1, 1]) f.within([-0.95 * s, 1.72, 0.07], [0, 0, k * 0.42], () => {
        f.tube('wood', Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [0.13 * Math.sin(a) * (1 + 0.25 * Math.cos(a)), 0.42 * Math.cos(a) + (Math.cos(a) < -0.9 ? -0.08 : 0), k * 0.012]; }), 0.012, 6, { cap: false, tone: 1.1 });
        for (let i = -3; i <= 3; i++) for (const q of [-1, 1]) f.tube('bone', [[-0.12, i * 0.1 - q * 0.05, k * 0.012], [0.12, i * 0.1 + q * 0.05, k * 0.012]], 0.0035, 4);
      });
      for (let i = 0; i < 3; i++) (chain(f, [(0.1 + i * 0.2) * s, 1.95, 0.08], [(0.1 + i * 0.2) * s, 1.6, 0.08], 0.016), f.tube('iron', ring(0.09).map(([a, b]) => [(0.1 + i * 0.2) * s + a, 1.5 + b, 0.08]), 0.01, 5, { cap: false, tone: 1.7 }));
    });
    on('back', (s) => (scroll(f, [1.2 * s, 1.5, 0.03], '山', { w: 0.42, h: 0.9 }), godShelf(f, [-1.12 * s, 1.72, 0.04])));
    // herbs and onions drying on a tie beam
    hanging(f, -1.5, 2.42, [-0.7, 1.5]);
    books(f, [-0.1, 0, -0.72], 0.3, 2);
  },
  reader(f, { on }) {
    lampOver(f, -0.75, 0.05);
    on('front', (s) => coat(f, 2.05 * s, [0.24, 0.3, 0.42]));
    on('back', (s) => scroll(f, [-1.05 * s, 1.5, 0.03], '静', { w: 0.42, h: 0.95 }));
    on('left', (s) => calendar(f, [1.12 * s, 1.6, 0.03]));
    books(f, [0.05, 0, -1.58], 0.75, 14);
    for (const [x, z, n] of [[1.2, -1.62, 7], [0.55, 0.35, 9], [-0.35, -0.6, 5]]) for (let i = 0; i < n; i++) f.block('ochre', [x + f.jit(0.015), 0.022 + i * 0.042, z + f.jit(0.015)], [0.17, 0.038, 0.24], [0, f.jit(0.35), 0], { bevel: 0.004, tone: BRANDS[(i * 3 + n) % 7] });
  },
  // the leader's: a wire to the camp's own generator, a strip light and its switch
  radio(f, { on }) {
    hung(f, 0.45, 0.35, 2.62, false);
    on('front', (s) => [1.9, 2.2].forEach((x, i) => coat(f, x * s, [[0.7, 0.34, 0.12], [0.3, 0.34, 0.26]][i])));
    // the valley pinned up over the sets, pins and thread on it
    on('right', (s) => f.within([-0.2 * s, 1.72, 0.057], [0, 0, 0.015], () => {
      f.block('paint', [0, 0, 0], [1.15, 0.78, 0.006], [0, 0, 0], { bevel: 0.002, tone: [0.98, 0.9, 0.7] });
      for (let i = 0; i < 9; i++) f.tube('ochre', Array.from({ length: 9 }, (_, j) => [-0.5 + j * 0.125, -0.3 + i * 0.07 + 0.05 * Math.sin(j * 0.9 + i * 1.3) * (1 - i / 12), 0.006]), 0.0016, 4, { cap: false, tone: [0.6, 0.42, 0.26] });
      const pins = [[-0.35, 0.1], [0.1, 0.24], [0.38, -0.12], [-0.05, -0.2]];
      pins.forEach(([x, y], i) => (f.stone('red', [x, y, 0.02], [0.022, 0.022, 0.022], [0, 0, 0], { round: 1, n: 2, tone: 2 }), i && f.tube('red', [[...pins[i - 1], 0.02], [x, y, 0.02]], 0.0018, 4, { tone: 2 })));
    }));
    on('left', (s) => (calendar(f, [1.12 * s, 1.6, 0.03]), godShelf(f, [-0.82 * s, 1.95, 0.04])));
  },
  hut(f, { on }) {
    lampOver(f, 0.45, 0.35);
    on('front', (s) => coat(f, 2.1 * s, [0.3, 0.34, 0.26]));
    on('back', (s) => scroll(f, [-1.05 * s, 1.5, 0.03], '雪', { w: 0.42, h: 0.9 }));
    on('left', (s) => calendar(f, [1.12 * s, 1.6, 0.03]));
  },
  boat(f, { on }) {
    lampOver(f, 1.35, 0.55, 8);
    on('front', (s) => coat(f, 2.05 * s, [0.72, 0.6, 0.16]));
    // oars on pegs, a ring, coils of rope, a net slung under the roof
    on('right', (s) => {
      for (const y of [1.5, 1.72]) (f.tube('wood', [[-1.5 * s, y, 0.1], [0.2 * s, y + 0.02, 0.1]], [0.022, 0.026], 8, { tone: 1.1 }), f.plank('wood', [0.15 * s, y + 0.02, 0.1], [0.75 * s, y + 0.03, 0.1], 0.15, 0.02, { n: [0, 0, 1], tone: 1.1 }));
      f.tube('paint', ring(0.27, 28).map(([a, b]) => [1.35 * s + a, 1.6 + b, 0.1]), 0.062, 12, { cap: false, tone: [1, 0.36, 0.24] });
      for (let i = 0; i < 4; i++) f.within([1.35 * s + 0.27 * Math.cos(i * T + 0.78), 1.6 + 0.27 * Math.sin(i * T + 0.78), 0.1], [0, 0, i * T + 0.78], () => f.tube('paint', [[0, -0.05, 0], [0, 0.05, 0]], 0.068, 12, { cap: false }));
    });
    on('back', (s) => {
      for (const [x, q] of [[1.2, 0.16], [1.6, 0.13], [-1.15, 0.17]]) for (let i = 0; i < 6; i++) f.tube('ochre', ring(q - i * 0.008, 18).map(([a, b]) => [x * s + a * 0.8, 1.52 + b * 1.25, 0.08 + i * 0.012]), 0.011, 5, { cap: false, tone: [1, 0.84, 0.6] });
    });
    const { lump } = f;
    const net = (u, v) => [mix(-1.5, 2.1, u), 2.5 - 0.26 * Math.sin(u * Math.PI * 3 % Math.PI) * Math.sin(v * Math.PI) - 0.05 * lump(u * 6, v * 4), mix(0.1, -1.2, v)];
    for (let i = 0; i <= 18; i++) f.tube('ochre', Array.from({ length: 11 }, (_, j) => net(i / 18, j / 10)), 0.004, 4, { cap: false, tone: [0.7, 0.62, 0.46] });
    for (let i = 0; i <= 10; i++) f.tube('ochre', Array.from({ length: 19 }, (_, j) => net(j / 18, i / 10)), 0.004, 4, { cap: false, tone: [0.7, 0.62, 0.46] });
    for (let i = 0; i < 7; i++) f.stone('paint', net(0.08 + i * 0.14, 0.02), [0.1, 0.1, 0.1], [0, 0, 0], { round: 1, n: 3, tone: i % 2 ? [0.9, 0.36, 0.2] : 1 });
    // shavings under the boat
    for (let i = 0; i < 70; i++) f.stone('wood', [0.3 + f.jit(1), 0.008, -0.3 + f.jit(0.9)], [0.06, 0.01, 0.025], [f.jit(0.5), f.r() * 3, f.jit(0.5)], { n: 1, tone: 1.8 });
  },
  bunks(f, { on }) {
    hung(f, 0.35, 0.35, 2.62, false);
    on('front', (s) => [1.95, 2.2].forEach((x, i) => coat(f, x * s, [[0.28, 0.36, 0.3], [0.34, 0.26, 0.18]][i])));
    on('left', (s) => calendar(f, [0.95 * s, 1.7, 0.03]));
    on('back', (s) => godShelf(f, [0.85 * s, 1.95, 0.04]));
  },
  power(f, { on }) {
    hung(f, 0.3, 0.45, 2.62, false);
    // the switchboard: dead dials and pulled-out wires
    on('back', (s) => {
      f.block('steel', [1.45 * s, 1.55, 0.09], [0.9, 1.0, 0.12], [0, 0, 0], { bevel: 0.015, tone: 1 });
      for (let i = 0; i < 6; i++) f.tube('steel', [[(1.15 + (i % 3) * 0.3) * s, 1.8 - Math.floor(i / 3) * 0.3, 0.15], [(1.15 + (i % 3) * 0.3) * s, 1.8 - Math.floor(i / 3) * 0.3, 0.165]], 0.09, 18, { tone: 1.8, capTone: 1.8 });
      for (let i = 0; i < 5; i++) f.tube('rubber', [[(1.1 + i * 0.16) * s, 1.12, 0.12], [(1.05 + i * 0.17) * s, 0.8 - 0.1 * (i % 2), 0.22 + 0.05 * i], [(0.9 + i * 0.2) * s, 0.35 + 0.1 * (i % 3), 0.2]], 0.009, 5, { tone: i % 2 ? 1 : 3 });
    });
  },
  chapel: (f, { R }) => templeHangings(f, R, { candle, pennant, coat, oilLamp }),
};
// a strip light on two chains under a ceiling at h
function hung(f, x, z, h, dead) {
  for (const k of [-0.5, 0.5]) chain(f, [x + k, h - 0.02, z], [x + k, h - 0.42, z], 0.018);
  tubes(f, [x, h - 0.44, z], [T, 0, dead ? 0.05 : 0], 1.5, dead ? { dead: true, guard: false } : { colour: 'tube', power: 9, reach: 11, guard: false, lamp: next(f), what: 'strip light' });
}
// a switch on the wall by the way out, a pipe running up from it, for all the strip lights of a room
function wallSwitch(f, R) {
  f.within([R.door + (R.door > 0 ? -1 : 1) * (0.78 + (R.wide ?? 0)), 1.2, R.d / 2 - 0.02], [0, Math.PI, 0], () => {
    f.block('steel', [0, 0, 0.014], [0.1, 0.15, 0.03], [0, 0, 0], { bevel: 0.006, tone: 1.3 });
    f.block('china', [0, 0, 0.031], [0.045, 0.07, 0.012], [0.16, 0, 0], { bevel: 0.003 });
    f.tube('steel', [[0, 0.07, 0.012], [0, R.h - 1.2, 0.012]], 0.009, 7, { tone: 1.1 });
    f.mark('switch', [0, 0, 0.03]);
  });
}
// bunches of herbs, a pan and onions hung in a row from a beam at x (along z), or at z along x
function hanging(f, at, y, [a, b], along = 'z') {
  const { r, jit } = f;
  const n = Math.round((b - a) / 0.32);
  for (let i = 0; i <= n; i++) {
    const s = mix(a, b, i / n) + jit(0.05);
    const p = along === 'z' ? [at, y, s] : [at + (s - (a + b) / 2), y, (a + b) / 2];
    f.within(p, [0, r() * 3, 0], () => {
      const l = 0.12 + 0.1 * r();
      f.tube('ochre', [[0, 0.1, 0], [0, -l, 0]], 0.004, 4, { tone: 0.7 });
      if (i % 3 === 2) for (let j = 0; j < 6; j++) f.stone('ochre', [jit(0.035), -l - 0.03 - j * 0.045, jit(0.035)], [0.065, 0.06, 0.065], [0, 0, 0], { round: 1, n: 3, tone: [1.1, 0.72, 0.44] });
      else for (let j = 0; j < 9; j++) f.tube(i % 2 ? 'vine' : 'ochre', [[0, -l + 0.02, 0], [jit(0.03), -l - 0.1, jit(0.03)], [jit(0.08), -l - 0.2 - 0.08 * r(), jit(0.08)]], [0.004, 0.012, 0.002], 4, { tone: i % 2 ? 0.6 : [0.7, 0.6, 0.36] });
    });
  }
}

// one thing of a room by itself, without its lamps or fires
export function furnish(f, what, o = {}) {
  const n = f.marks.length;
  BUILD[what](f, { roof: 2.5, n: 0, goods, ...KIT, ...o });
  f.marks.length = n;
}
// what the things of a house borrow from here
const KIT = { SIZE, flame, lone, quilt };
const SHELLS = { house: (f, R) => houseShell(f, R, { backing, panels, window, inward, curtains }), log: cabinShell, shop: shopShell, motel: motelShell, nave: (f, R) => templeShell(f, R, { wallsOf, holesOf, backing }), ward: (f, R) => wardShell(f, R, { wallsOf, holesOf, backing, window }) };
Object.assign(BUILD, FITTED, HEATERS, FIRS, ODDS, FOLK, BATHS, WARD, PRIEST, Object.fromEntries(Object.entries(TEMPLE).map(([k, fn]) => [k, (f, o) => fn(f, { ...o, candle, pennant })])));
DRESS.priest = (f, o) => dressPriest(f, o, { coat, oilLamp, lone });
DRESS.redline = wardDress;
// the window in the wall behind something at x along the back, in its own frame
const winBehind = (list, x) => { const q = list.find(([n, u, , w]) => n === 'back' && Math.abs(u - x) < w / 2 + 1); return q ? [q[1] - x - q[3] / 2, q[1] - x + q[3] / 2, q[2]] : null; };
// one thing of a plan, and the little tree on it if it has one: fir [x, y, z, how it is]
function put(f, what, o) {
  BUILD[what](f, o);
  if (o.fir) f.within(o.fir.slice(0, 3), [0, 0, 0], () => topFir(f, o.fir[3]));
}
// puts the things of a house where its plan says, on their floor, and on its walls what hangs there
function furnished(f, R) {
  for (const L of levelsOf(R)) {
    const roomAt = (x, z) => L.rooms.find(([, x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
    const low = (r) => (L.y === 0 && r && sunken(R, r) ? -LOW : 0);
    L.things.forEach(([what, x, z, turn, more = {}], n) => {
      if (!BUILD[what]) throw new Error(`nothing called ${what}`);
      f.within([x, L.y + low(roomAt(x, z)), z], [0, turn, 0], () => put(f, what, { roof: R.look.high ?? 2.42, n, goods, ...KIT, lone: () => {}, coat, scroll, ...(what === 'sink' && { win: winBehind(L.windows, x) }), ...more }));
    });
    for (const [what, p, turn, more] of L.hung) f.within([p[0], p[1] + low(L.rooms.find((r) => r[0] === more.room)), p[2]], [0, turn, 0], () => (WALLS[what] ?? HUNG[what] ?? BATH_WALLS[what] ?? FOLK_WALLS[what])(f, { goods, coat, ...Object.fromEntries(Object.entries(more).filter(([, v]) => v !== undefined)) }));
  }
}
// builds one room, its floor's middle at the origin and its door in the wall toward +z
export function room(f, id) {
  const R = INSIDES[id];
  f.lampNo = 0;
  SHELLS[R.kind](f, R);
  if (R.kind === 'house') return void furnished(f, R);
  R.things.forEach(([what, x, z, turn, more = {}], n) => {
    const roof = R.kind === 'log' ? R.h + R.rise * (1 - Math.min(1, Math.abs(z) / (R.d / 2))) : R.h;
    // one that fell has turned over the edge of its foot
    const [tx, tz, ex, ez] = fallen(what, more.fall);
    f.within([x, 0, z], [0, turn, 0], () => f.within([ex, 0, ez], [tx, 0, tz], () => f.within([-ex, 0, -ez], [0, 0, 0], () => put(f, what, { roof, n, goods, ...KIT, ...(what === 'sink' && { win: winBehind(R.windows, x) }), ...more }))));
  });
  const walls = wallsOf(R);
  DRESS[R.like ?? id](f, { R, on: (name, fn) => f.within(walls[name][0], [0, walls[name][1], 0], () => fn(walls[name][3])) });
  if ((R.kind === 'log' || R.kind === 'motel') && !R.floor) entry(f, id, R);
  if (R.ravaged) {
    ravage(f, R);
    // of its lamps only the first and the strip lights still work
    for (let i = f.marks.length - 1; i >= 0; i--) if (f.marks[i].lamp > 1 && f.marks[i].what !== 'strip light') f.marks.splice(i, 1);
  }
  if (f.marks.some((m) => m.what === 'strip light')) wallSwitch(f, R);
}

// darkens every point by how much stands close round it, so corners, shelves and the undersides of things hold shadow
export function nooks(parts, { cell = 0.09, far = 0.85, much = 0.78 } = {}) {
  const solid = parts.filter((p) => !p.kind.startsWith('glow:'));
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const { position: p } of solid) for (let i = 0; i < p.length; i++) (lo[i % 3] = Math.min(lo[i % 3], p[i])), (hi[i % 3] = Math.max(hi[i % 3], p[i]));
  const n = lo.map((v, k) => Math.ceil((hi[k] - v) / cell) + 2);
  const full = new Uint8Array(n[0] * n[1] * n[2]);
  const at = (x, y, z) => {
    const [i, j, k] = [Math.floor((x - lo[0]) / cell), Math.floor((y - lo[1]) / cell), Math.floor((z - lo[2]) / cell)];
    return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : (j * n[2] + k) * n[0] + i;
  };
  for (const { position: p, index } of solid) for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
    const long = Math.max(Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]), Math.hypot(p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]), Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2]));
    const m = Math.min(200, Math.ceil(long / (cell * 0.8)));
    for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) {
      const [u, v] = [i / m, j / m];
      const q = at(p[a] + (p[b] - p[a]) * u + (p[c] - p[a]) * v, p[a + 1] + (p[b + 1] - p[a + 1]) * u + (p[c + 1] - p[a + 1]) * v, p[a + 2] + (p[b + 2] - p[a + 2]) * u + (p[c + 2] - p[a + 2]) * v);
      if (q >= 0) full[q] = 1;
    }
  }
  const dirs = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (i || j || k) dirs.push([i, j, k].map((v) => v / Math.hypot(i, j, k)));
  const steps = Math.floor(far / cell);
  for (const { position: p, normal: q, color: c } of solid) for (let i = 0; i < p.length; i += 3) {
    let [shut, all] = [0, 0];
    const from = [0, 1, 2].map((k) => p[i + k] + q[i + k] * cell * 1.3);
    for (const d of dirs) {
      const w = d[0] * q[i] + d[1] * q[i + 1] + d[2] * q[i + 2];
      if (w < 0.25) continue;
      all += w;
      for (let s = 1; s <= steps; s++) {
        const k = at(from[0] + d[0] * s * cell, from[1] + d[1] * s * cell, from[2] + d[2] * s * cell);
        if (k >= 0 && full[k]) {
          shut += w * (1 - (s - 1) / steps);
          break;
        }
      }
    }
    const k = 1 - much * (all ? shut / all : 0);
    for (let e = 0; e < 3; e++) c[i + e] *= k;
  }
  return parts;
}
