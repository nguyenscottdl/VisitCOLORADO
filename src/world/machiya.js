// The houses of the town, as they are built where the snow lies deep: farmhouses of plaster and dark timber, townhouses behind a covered walk, shops with a tall front, tin workshops, the old school that is its hall, and white storehouses; each sound, worn, in ruins or burnt out

import { core, dab, door, drift, roofSnow } from './works.js';
import { boards } from './roadside.js';
import { fairies } from './supplies.js';
import { FORM } from './fronts.js';
import { box, paperLamp, plaque, postBox, strawRope } from './street.js';
import { ALU, base, blade, BRONZE, chimney, faced, fanBox, gasBottles, GREY, hood, kanban, LIME, noren, oilTank, roofDeck, ROOFS, roofOf, shovel, timbers, tin, tint, uprights, windowed } from './yama.js';
import { write } from './kanji.js';

export { FORM };
const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const CEDAR = [0.95, 0.88, 0.82];
export const down = (q) => q.state === 'ruin' || q.state === 'burnt';


// what else of a standing house is in your way, [x, z, w, d]: the glass porch's sides, the walk's posts, the oil tank, what stands before a shop
const VEST = [1.25, 1.62];
const TANK = { cottage: [0.36, -1.65], tall: [0.36, 1.2] };
export function besides(q) {
  const F = FORM[q.shape];
  if (!F || down(q)) return [];
  const Z = F.d / 2;
  const out = [];
  if (q.shape === 'cottage') for (const k of [-1, 1]) out.push([F.way[0] + k * VEST[0], Z + VEST[1] / 2, 0.14, VEST[1]]);
  if (q.shape === 'cottage') out.push([F.way[0] - 0.92, Z + VEST[1], 0.7, 0.14]);
  if (q.shape === 'tall') for (const x of [-F.w / 2 + 0.05, 0.15, F.w / 2 - 0.05]) out.push([x, Z + 1.3, 0.18, 0.18]);
  if (q.shape === 'hall' || q.shape === 'halt') for (const x of [-1.55, 1.55]) out.push([x, Z + 1.75, 0.26, 0.26]);
  if (q.shape === 'kura') for (const k of [-1, 1]) out.push([k * 1.0, Z + 0.2, 0.8, 0.34]);
  if (q.post) out.push([F.w / 2 - 0.55, Z + 0.62, 0.55, 0.5]);
  if (TANK[q.shape]) out.push([F.w / 2 + 0.05 + TANK[q.shape][0], TANK[q.shape][1], 0.5, 1.2]);
  return out;
}

// a rope of straw with white paper and a bitter orange, hung on a door for the new year
function wreath(f, p) {
  f.within(p, FLAT, () => {
    f.tube('iron', [[0, 0.16, -0.09], [0, 0.17, 0.05]], 0.006, 5);
    f.tube('ochre', Array.from({ length: 25 }, (_, i) => [0.17 * Math.cos((i / 24) * TAU), 0.17 * Math.sin((i / 24) * TAU), 0.03 + 0.012 * Math.sin(i * 2.6)]), (t) => 0.03 + 0.014 * Math.sin(t * Math.PI), 7, { cap: false, tone: [1.15, 1.75, 2.7] });
    for (const k of [-1, 0, 1]) for (let j = 0; j < 3; j++) f.block('linen', [k * 0.09 + (j % 2 ? 0.02 : -0.02), -0.2 - j * 0.08, 0.05], [0.075, 0.085, 0.003], [0, 0, j % 2 ? 0.3 : -0.3], { bevel: 0.001, tone: 1.6 });
    f.stone('ochre', [0, 0.15, 0.06], [0.1, 0.1, 0.1], FLAT, { round: 1, rough: 0.04, n: 3, tone: [2.1, 1.1, 0.3] });
    for (const k of [-1, 1]) f.stone('vine', [k * 0.07, 0.19, 0.05], [0.11, 0.045, 0.015], [0, 0, k * 0.6], { round: 0.8, rough: 0.1, n: 1, tone: [0.3, 0.6, 0.3] });
  });
}

// what each kind of house is faced with on one of its walls W wide, up to the line peak
function clad(f, q, name, W, peak, holes, { gable, worn, metal }) {
  const F = FORM[q.shape];
  const { h, rise } = F;
  const tone = q.tone ?? [0.62, 0.68, 0.7];
  const seen = { gone: worn ? 0.02 : 0, vary: worn ? 0.24 : 0.15 };
  const lime = tint(LIME, worn ? 0.82 : 1);
  const up = gable ? rise : 0;
  if (q.shape === 'cottage') {
    faced(f, 'plaster', W, peak, holes, { from: 0.2, tone: lime });
    uprights(f, W, () => 0.92, holes, { from: 0.1, tone: CEDAR, z: 0.045, ...seen });
    timbers(f, W, h, holes, { from: 0.92, rails: [0.95, 2.26], rise: up });
  } else if (q.shape === 'tall') {
    if (name === 'front') {
      faced(f, 'plaster', W, peak, holes, { from: 0.2, tone: tint(lime, 1.02) });
      uprights(f, W, () => 2.72, holes, { from: 0.1, tone: [1.2, 0.78, 0.62], z: 0.045, ...seen });
      timbers(f, W, h, holes, { from: 2.72, rails: [2.78, 3.24, 4.72], rise: up, every: 1.5 });
      // the rail outside the upper windows
      for (const [x, w, y0] of holes.filter((o) => o[2] > 3)) {
        for (const y of [0.04, 0.46]) f.plank('dark', [x - w / 2 - 0.12, y0 + y, 0.3], [x + w / 2 + 0.12, y0 + y, 0.3], 0.06, 0.05, { n: [0, 0, 1], tone: 1.3 });
        for (let i = 0; i <= 7; i++) f.plank('dark', [mix(x - w / 2 - 0.08, x + w / 2 + 0.08, i / 7), y0 + 0.02, 0.3], [mix(x - w / 2 - 0.08, x + w / 2 + 0.08, i / 7), y0 + 0.46, 0.3], 0.035, 0.03, { n: [0, 0, 1], tone: 1.2 });
        for (const k of [-1, 1]) for (const y of [0.04, 0.46]) f.plank('dark', [x + k * (w / 2 + 0.1), y0 + y, 0.02], [x + k * (w / 2 + 0.1), y0 + y, 0.32], 0.05, 0.05, { n: [0, 1, 0], tone: 1.3 });
        dab(f, [x, y0 + 0.49, 0.3], w + 0.24, 0.06, 0.05);
      }
    } else {
      faced(f, 'plaster', W, () => 2.8, holes, { from: 0.1, tone: tint(lime, 0.9) });
      uprights(f, W, () => 2.72, holes, { from: 0.1, tone: GREY, z: 0.045, wide: 0.21, ...seen });
      tin(f, W, peak, holes, { from: 2.7, tone: tint(tone, 0.8), z: 0.03 });
      f.plank('hull', [-W / 2, 2.72, 0.06], [W / 2, 2.72, 0.06], 0.09, 0.05, { n: [0, 0, 1], tone: tint(tone, 0.5) });
    }
  } else if (q.shape === 'shop') {
    if (name === 'front') {
      faced(f, 'hull', W, peak, holes, { from: 2.45, tone, thick: 0.04 });
      faced(f, 'plaster', W, () => 2.5, holes, { from: 0.1, tone: tint(lime, 0.9) });
      uprights(f, W, () => 2.45, holes, { from: 0.1, tone: CEDAR, z: 0.045, wide: 0.15, ...seen });
      // the seams of the tall front's sheets
      for (let u = -W / 2 + 0.55; u < W / 2 - 0.2; u += 0.55) f.plank('hull', [u, 2.52, 0.012], [u, F.face - 0.12, 0.012], 0.03, 0.03, { n: [0, 0, 1], face: true, tone: tint(tone, 0.86) });
    } else tin(f, W, peak, holes, { from: 0.05, tone: tint([0.6, 0.62, 0.62], worn ? 0.8 : 1), z: 0.0 });
  } else if (q.shape === 'works') {
    tin(f, W, peak, holes, { from: 0.05, tone: tint(tone, 0.9), z: 0.0, rib: 0.2 });
  } else if (q.shape === 'hall') {
    const rake = gable ? (y) => (W / 2) * (1 - Math.max(0, y - h) / rise) : null;
    faced(f, 'dark', W, peak, holes, { from: 0.1, tone: 0.8, z: -0.03 });
    boards(f, W, gable ? h + rise : h, holes, tint([0.74, 0.86, 0.8], worn ? 0.85 : 1), { step: 0.2, top: (u) => peak(u) - 0.02, rake, long: 3.6, fade: worn ? 0.2 : 0.09, gone: worn ? 0.02 : 0 });
    for (let u = -W / 2 + 0.9; u < W / 2 - 0.3; u += 0.9) if (!holes.some(([x, w]) => Math.abs(u - x) < w / 2 + 0.1)) f.plank('paint', [u, 0.1, 0.055], [u, peak(u) - 0.06, 0.055], 0.05, 0.02, { n: [0, 0, 1], face: true, tone: tint([0.74, 0.86, 0.8], 0.86) });
  } else if (q.shape === 'halt') {
    // the station: boards painted long ago up to the windows, plaster between posts over them
    faced(f, 'plaster', W, peak, holes, { from: 0.2, tone: lime });
    uprights(f, W, () => 0.92, holes, { from: 0.1, tone: tint(tone, 1.1), z: 0.045, wide: 0.14, ...seen });
    timbers(f, W, h, holes, { from: 0.92, rails: [0.95, 2.32], rise: up });
  } else if (q.shape === 'kura') {
    // the fireproof kind: lime as thick as a hand, its foot in black tiles with white joints standing out across them
    faced(f, 'plaster', W, peak, holes, { from: 0.1, tone: tint(LIME, 1.12), thick: 0.08, z: 0.03 });
    namako(f, W, holes, 0.3, 1.42);
    for (const y of [2.62, h - 0.14]) f.plank('plaster', [-W / 2, y, 0.05], [W / 2, y, 0.05], 0.1, 0.07, { n: [0, 0, 1], tone: tint(LIME, 1.16) });
    if (gable) f.within([0, h + rise * 0.42, 0.045], FLAT, () => { f.tube('plaster', [[0, 0, 0], [0, 0, 0.03], [0, 0, 0.06]], [0.33, 0.33, 0.3], 26, { tone: [0.1, 0.11, 0.12] }); write(f, name === 'front' ? '蔵' : '水', [0, 0, 0.062], 0.36, { tone: tint(LIME, 1) }); });
  } else {
    // a storehouse: thick white walls, black boards nailed over their foot
    faced(f, 'plaster', W, peak, holes, { from: 0.1, tone: tint(LIME, 1.12), thick: 0.08, z: 0.03 });
    uprights(f, W, () => 1.05, holes, { from: 0.08, tone: tint(CEDAR, 0.75), z: 0.05, wide: 0.2, ...seen });
    f.plank('dark', [-W / 2, 1.08, 0.07], [W / 2, 1.08, 0.07], 0.07, 0.06, { n: [0, 0, 1], tone: 1.1 });
    if (gable) f.within([0, h + rise * 0.42, 0.045], FLAT, () => f.tube('plaster', [[0, 0, 0], [0, 0, 0.03], [0, 0, 0.05]], [0.2, 0.2, 0.17], 22, { tone: tint(LIME, 0.75) }));
  }
}

// black tiles set on their points, white lime standing out along every joint, clear of the holes [x, w, y0, y1]
function namako(f, W, holes, y0, y1) {
  const BLACK = [0.12, 0.13, 0.145];
  const cuts = holes.filter(([, , a, b]) => b > y0 && a < y1).map(([x, w]) => [x - w / 2 - 0.06, x + w / 2 + 0.06]).sort((a, b) => a[0] - b[0]);
  const runs = [];
  let from = -W / 2 + 0.06;
  for (const [a, b] of [...cuts, [W / 2 - 0.06, W / 2]]) (a - from > 0.2 && runs.push([from, a]), (from = b));
  for (const [a, b] of runs) {
    box(f, 'plaster', [a, b], [y0, y1], [0.03, 0.062], { tone: BLACK, bevel: 0.006 });
    for (const y of [y0, y1]) f.plank('plaster', [a, y, 0.07], [b, y, 0.07], 0.07, 0.05, { n: [0, 0, 1], bevel: 0.016, tone: tint(LIME, 1.12) });
    for (const x of [a + 0.02, b - 0.02]) f.plank('plaster', [x, y0, 0.07], [x, y1, 0.07], 0.06, 0.05, { n: [0, 0, 1], bevel: 0.016, tone: tint(LIME, 1.12) });
    // the joints, cut to the run by its edges
    const s = (y1 - y0) / 3;
    for (const k of [-1, 1]) for (let c = a - (y1 - y0); c < b + (y1 - y0); c += s) {
      const at = (y) => (k > 0 ? c + (y - y0) : c + (y1 - y));
      const [t0, t1] = k > 0 ? [Math.max(y0, y0 + a - c), Math.min(y1, y0 + b - c)] : [Math.max(y0, y1 + c - b), Math.min(y1, y1 + c - a)];
      if (t1 - t0 > 0.05) f.plank('plaster', [at(t0), t0, 0.064 + 0.002 * k], [at(t1), t1, 0.064 + 0.002 * k], 0.036, 0.034, { n: [0, 0, 1], bevel: 0.012, tone: tint(LIME, 1.1) });
    }
  }
}
// the storehouse's doors, as thick as its walls and stepped at their edges, folded back to each side; a stone sill, a little roof over them
function vault(f, Z, dw) {
  f.within([0, 0, Z], FLAT, () => {
    f.block('stone', [0, 0.02, 0.42], [2.2, 0.2, 0.78], FLAT, { bevel: 0.03, tone: 1.1 });
    for (const k of [-1, 1]) f.within([k * (dw / 2 + 0.08), 0.12, 0.13], [0, -k * 0.2, 0], () => {
      const W = 0.72;
      for (const [i, g] of [0, 0.045, 0.09].entries()) box(f, 'plaster', [k * g, k * (W - g)], [g, 2.24 - g], [0.0 + i * 0.05, 0.055 + i * 0.05], { tone: tint(LIME, 1.14 - i * 0.03), bevel: 0.01 });
      box(f, 'plaster', [k * 0.16, k * (W - 0.16)], [0.2, 2.04], [0.14, 0.17], { tone: [0.1, 0.11, 0.12], bevel: 0.006 });
      f.tube('iron', [[k * 0.36, 1.12, 0.17], [k * 0.36, 1.12, 0.2]], 0.06, 14, { tone: 1.2 }); f.tube('iron', Array.from({ length: 15 }, (_, i) => [k * 0.36 + 0.055 * Math.cos((i / 14) * TAU), 1.05 + 0.055 * Math.sin((i / 14) * TAU), 0.205]), 0.009, 6, { cap: false, tone: 1.4 });
      for (const y of [0.4, 1.86]) f.plank('iron', [k * -0.04, y, 0.02], [k * 0.2, y, 0.16], 0.09, 0.016, { n: [-k * 0.5, 0, 1], tone: 1.3 });
    });
  });
  hood(f, [0, 2.5, Z + 0.06], 2.2, 0.72, { tone: ROOFS.dark });
}

// the glass porch that keeps the snow out of a farmhouse's door, its own front slid open
function vestibule(f, x, Z, { metal, worn }) {
  const [X, D] = VEST;
  const [T, o] = [BRONZE, { n: [0, 0, 1], bevel: 0.005 }];
  f.within([x, 0, Z], FLAT, () => {
    box(f, 'concrete', [-X - 0.04, X + 0.04], [-0.3, 0.05], [0, D + 0.05], { bevel: 0.02, tone: 1.2 });
    const bar = (a, b, n, w = 0.055) => f.plank('hull', a, b, w, 0.055, { ...o, n, tone: T });
    for (const k of [-1, 1]) {
      // a side: tin below, panes over it
      box(f, 'hull', [k * (X - 0.012), k * (X + 0.012)], [0.05, 0.72], [0.03, D], { tone: tint(ALU, 0.7), bevel: 0.004 });
      const high = (z) => 2.72 - (z / D) * 0.36;
      for (const z of [0.04, D / 2, D - 0.03]) bar([k * X, 0.03, z], [k * X, high(z), z], [k, 0, 0]);
      for (const y of [0.74, 1.55]) bar([k * X, y, 0.03], [k * X, y, D], [k, 0, 0]);
      bar([k * X, high(0), 0.02], [k * X, high(D), D], [k, 0, 0], 0.07);
      for (const [a, b] of [[0.05, D / 2], [D / 2, D - 0.04]]) f.within([k * X, 0, 0], [0, Math.PI / 2, 0], () => f.slab('glasspane', [[-b, 0.76], [-a, 0.76], [-a, high(a) - 0.04], [-b, high(b) - 0.04]], 0.006, { tone: 1, spread: 0 }));
    }
    bar([-X, 2.36, D], [X, 2.36, D], [0, 0, 1], 0.09);
    bar([-X, 2.05, D], [X, 2.05, D], [0, 0, 1]);
    f.block('glasspane', [0, 2.2, D], [2 * X - 0.06, 0.24, 0.006], FLAT, { bevel: 0.001 });
    // both leaves pushed to one side
    for (const z of [D - 0.02, D + 0.025]) f.within([-X + 0.03, 0.05, z], FLAT, () => {
      const w = 0.62;
      for (const a of [0.02, w - 0.02]) bar([a, 0, 0], [a, 1.98, 0], [0, 0, 1], 0.045);
      for (const y of [0.03, 0.68, 1.95]) bar([0, y, 0], [w, y, 0], [0, 0, 1], 0.06);
      f.block('hull', [w / 2, 0.35, 0], [w - 0.06, 0.62, 0.012], FLAT, { bevel: 0.003, tone: tint(ALU, 0.7) });
      f.block('glasspane', [w / 2, 1.32, 0], [w - 0.06, 1.24, 0.006], FLAT, { bevel: 0.001 });
    });
    // its little roof
    const n = [0, D, 0.36];
    f.plank('dark', [-X - 0.16, 2.6, D / 2 + 0.08], [X + 0.16, 2.6, D / 2 + 0.08], D + 0.36, 0.035, { n, tone: 1 });
    f.plank('hull', [-X - 0.2, 2.63, D / 2 + 0.09], [X + 0.2, 2.63, D / 2 + 0.09], D + 0.42, 0.02, { n, tone: metal });
    f.mantle([0, 2.65, D / 2 + 0.08], 2 * X + 0.4, D + 0.36, 0.3, [Math.atan2(0.36, D), 0, 0], { nu: 18, nv: 12, sharp: 5, over: 0.05, tone: [1, 1, 1] });
    f.icicles([-X - 0.1, 2.38, D + 0.28], [X + 0.1, 2.38, D + 0.28], 11, 0.45);
    // what is always left there: boots, a broom, a crate
    if (!worn) {
      for (const a of [0.86, 1.06]) { f.tube('rubber', [[a, 0.06, 0.32], [a, 0.2, 0.33], [a, 0.36, 0.33]], [0.05, 0.05, 0.058], 10, { cap: false }); f.stone('rubber', [a, 0.1, 0.4], [0.1, 0.1, 0.25], FLAT, { round: 0.8, rough: 0.03, n: 3 }); }
      f.tube('wood', [[-1.1, 0.3, 0.2], [-1.13, 1.5, 0.1]], 0.014, 7, { tone: 1.3 });
      f.tube('ochre', [[-1.09, 0.06, 0.24], [-1.1, 0.3, 0.2], [-1.1, 0.42, 0.19]], [0.13, 0.06, 0.02], 10, { tone: [1, 1.1, 1] });
    }
  });
}

// the walls, roof and front of one house in its own frame, its door toward +z
export function raise(f, q) {
  const F = FORM[q.shape];
  const { w, d, h, rise } = F;
  const { r, jit, lump } = f;
  const wreck = down(q);
  const [burnt, worn] = [q.state === 'burnt', q.state === 'worn'];
  const S = { sound: 'snowed', worn: 'crooked', ruin: 'destroyed', burnt: 'destroyed' }[q.state];
  const tone = q.tone ?? [0.62, 0.68, 0.7];
  const metal = q.roof ? ROOFS[q.roof] : roofOf(Math.round((tone[0] * 7 + tone[2] * 13) * 10) + q.shape.length);
  const open = Boolean(q.inside);
  const across = F.ridge === 'x';
  const seed = r() * 90;
  const Z = d / 2;
  // ruined, it stands lower the nearer to the corner that gave way
  const side = r() < 0.5 ? -1 : 1;
  const gave = [(side * w) / 2, Z];
  const stands = (x, z) => (wreck ? (burnt ? 0.5 : 0.7) + ((Math.hypot(x - gave[0], z - gave[1]) / Math.max(w, d)) * (burnt ? 1.45 : 1.9)) ** 2 * h * (burnt ? 0.62 : 0.85) + 0.9 * (lump(seed + x * 1.4, z * 1.4) - 0.5) : 99);
  if (!wreck) core(f, 'void', [0, 0, 0], [w - 0.24, h, d - 0.24], open ? [[F.way[0], F.way[1] + 0.02, F.way[3] - 0.05]] : []);
  const ways = [[F.way[0], F.way[1]], ...(F.gate ? [[F.gate[0], F.gate[1]]] : [])].sort((a, b) => a[0] - b[0]);
  base(f, w, d, ways, q.shape === 'works' ? 0.5 : 0.26);
  const at = { front: [[0, 0, Z], 0, w], right: [[w / 2, 0, 0], Math.PI / 2, d], back: [[0, 0, -Z], Math.PI, w], left: [[-w / 2, 0, 0], -Math.PI / 2, d] };
  for (const [name, [p, ry, W]] of Object.entries(at)) {
    const gable = across === (name === 'left' || name === 'right') && !(name === 'front' && F.face);
    const floor = (u) => [p[0] + u * Math.cos(ry), p[2] - u * Math.sin(ry)];
    const peak = name === 'front' && F.face ? () => F.face : gable ? (u) => h + rise * (1 - Math.abs(u) / (W / 2)) : () => h;
    const top = (u) => Math.min(peak(u) - 0.02, stands(...floor(u)));
    const holes = [...F[name], ...(name === 'front' ? [F.way, ...(F.gate ? [[F.gate[0], F.gate[1], 0, F.gate[2]]] : [])] : [])];
    f.within(p, [0, ry, 0], () => {
      if (!wreck) clad(f, q, name, W, peak, holes, { gable, worn, metal });
      else {
        // what is left of the boards, seen from both sides, the studs behind them, and the bamboo the plaster hung on
        uprights(f, W, top, holes, { kind: burnt ? 'char' : 'wood', tone: burnt ? 0.8 : tint(GREY, 0.95), from: 0.2, z: 0.02, both: true, gone: 0.05, snap: 0.6, vary: 0.24, batten: !burnt });
        for (let u = -W / 2 + 0.1; u <= W / 2; u += 0.62) {
          const t = top(u) + 0.1 + 0.5 * r();
          if (holes.some(([x, a]) => Math.abs(u - x) < a / 2)) continue;
          f.plank(burnt ? 'char' : 'dark', [u, 0, -0.09], [u + jit(0.04), Math.min(t, peak(u) - 0.1), -0.09], 0.09, 0.13, { n: [0, 0, 1], snapB: 0.4, tone: burnt ? 0.8 : 1.4 });
        }
        if (!burnt) for (let y = 0.5; y < h; y += 0.24) {
          let from = null;
          for (let u = -W / 2 + 0.1; u <= W / 2; u += 0.31) {
            const here = top(u) > y + 0.15 && !holes.some(([x, a, y0]) => Math.abs(u - x) < a / 2 + 0.1 && y > y0 - 0.1);
            if (here && from === null) from = u;
            if ((!here || u + 0.31 > W / 2) && from !== null) { if (u - from > 0.4) f.tube('ochre', [[from, y, -0.02], [here ? u : u - 0.31, y + jit(0.02), -0.02]], 0.011, 5, { tone: [1.2, 1.35, 1.2] }); from = null; }
          }
        }
      }
      for (const [i, [x, a, y0, y1]] of F[name].entries()) {
        const y = (y0 + y1) / 2;
        if (top(x) < y1 + 0.1) continue;
        // in a broken wall nothing is left to carry a window over another opening
        if (wreck && holes.some(([u, b, , q]) => q < y0 && Math.abs(u - x) < (a + b) / 2)) continue;
        const broken = worn && r() < 0.45;
        const glazed = q.shape === 'hall' ? 'paint' : q.shape === 'shop' || q.shape === 'works' || (i + name.length) % 3 ? 'paint' : 'wood';
        windowed(f, [x, y, 0.08], 0, a - 0.14, y1 - y0 - 0.14, {
          glass: !wreck, lit: open && (y0 < 2.5 || Boolean(q.up)), state: S, hooded: !(name === 'front' && (F.face || (q.shape === 'tall' && y0 < 2.5))) && q.shape !== 'hall',
          shutters: !F.face && y0 < 3 && a < 1.5 && !burnt && !/shed|works|hall|halt|kura/.test(q.shape) && (i + name.length) % 2 === 0, bars: a > 2.2 ? [4, 2] : q.shape === 'hall' ? [2, 4] : [2, 2],
          kind: burnt ? 'char' : glazed, tone: q.shape === 'hall' ? [1.02, 1.02, 0.96] : q.shape === 'shop' ? BRONZE : ALU, boarded: F.face || y0 < 0.6 || q.shape === 'hall' ? false : null,
        });
        // a townhouse's lattice before its lower window
        if (q.shape === 'tall' && name === 'front' && y0 < 2.5 && !wreck) for (let k = 0; k <= 15; k++) f.plank('dark', [x - a / 2 + (k * a) / 15, y0 - 0.02, 0.24], [x - a / 2 + (k * a) / 15, y1 + 0.02, 0.24], 0.035, 0.035, { n: [0, 0, 1], tone: 1.25 });
        if (q.shape === 'tall' && name === 'front' && y0 < 2.5 && !wreck) for (const v of [y0 - 0.03, (y0 + y1) / 2 + 0.2, y1 + 0.03]) f.plank('dark', [x - a / 2 - 0.06, v, 0.21], [x + a / 2 + 0.06, v, 0.21], 0.07, 0.1, { n: [0, 0, 1], tone: 1.3 });
        if (broken && !open) for (const [v, t] of [[-0.2, 0.09], [0.18, -0.07]]) f.plank('wood', [x - a / 2 - 0.12, y + v, 0.182], [x + a / 2 + 0.12, y + v + t, 0.182], 0.18, 0.03, { n: [0, 0, 1], snap: 0.15, tone: tint(GREY, 1.1) });
        if (open && name === 'front') f.mark('window', [x, 1.3, 0.8], { colour: 'window', door: q.n ?? 0 });
      }
      // the corners
      const sheet = q.shape === 'works' || (q.shape === 'shop' && name !== 'front') || q.shape === 'tall';
      for (const k of [-1, 1]) f.plank(burnt ? 'char' : sheet ? 'hull' : q.shape === 'hall' ? 'paint' : 'dark', [k * (W / 2 - 0.03), 0, 0.05], [k * (W / 2 - 0.03), Math.min(gable ? h : peak(0), stands(...floor(k * W * 0.49))), 0.05], 0.17, 0.08, { n: [0, 0, 1], tone: burnt ? 0.8 : sheet ? tint(tone, 0.55) : q.shape === 'hall' ? [1, 1, 0.94] : 1.2, snapB: wreck ? 0.4 : 0 });
    });
  }
  const [dx, dw, , dh] = F.way;
  const steel = q.shape === 'works';
  // the door: one you can open, one nailed shut, or its empty frame
  if (!wreck) f.within([0, 0, Z], FLAT, () => {
    if (open) door(f, [dx, 0.05, 0.08], 0, dw - 0.1, dh - 0.15, 'normal', { kind: steel ? 'steel' : 'wood', leaf: steel ? 'metal' : 'wood', paint: q.paint ?? 1 });
    else {
      door(f, [dx, 0.05, 0.08], 0, dw - 0.1, dh - 0.15, 'normal', { kind: steel ? 'steel' : 'wood', tone: steel ? 1.1 : [0.72, 0.58, 0.48] });
      for (const [y, t] of worn ? [[0.62, 0.13], [1.12, -0.1], [1.66, 0.08]] : [[1.05, 0.05]]) f.plank('wood', [dx - dw * 0.66, y, 0.24], [dx + dw * 0.66, y + t, 0.24], 0.17, 0.03, { n: [0, 0, 1], snap: 0.12, tone: tint(GREY, 1.1) });
      drift(f, [dx, -0.02, 0.62], dw + 1.1, 1.2, 0.42, jit(0.1));
    }
    if (F.gate) shutter(f, F.gate, q);
    if (F.face) front(f, q, F, { tone, worn, metal, seed });
  });
  if (!wreck && q.shape === 'cottage') vestibule(f, dx, Z, { metal, worn });
  if (!wreck && q.shape === 'tall') walk(f, w, Z, q, { metal, worn });
  if (!wreck && q.shape === 'hall') portico(f, Z, metal);
  if (!wreck && q.shape === 'halt') portico(f, Z, metal, true);
  if (!wreck && q.shape === 'kura') vault(f, Z, F.way[1]);
  if (!wreck && q.shape === 'shed') hood(f, [0, 2.12, Z + 0.06], 1.5, 0.5, { tone: ROOFS.dark });
  // what a house in the cold needs outside: oil, gas, a heater's fan, a shovel
  if (!wreck && TANK[q.shape]) {
    oilTank(f, w / 2 + 0.05 + TANK[q.shape][0], TANK[q.shape][1], Math.PI / 2);
    gasBottles(f, -1.0, -Z - 0.06, Math.PI);
    fanBox(f, 1.9, -Z - 0.06, Math.PI);
  }
  if (!wreck && !worn && q.shape !== 'cottage' && q.shape !== 'kura') shovel(f, [dx + dw * 0.5 + 0.42, 0, Z + 0.34]);
  // roof, open over the corner that fell
  const [span, long] = across ? [d, w] : [w, d];
  const a = Math.atan2(rise, span / 2);
  const L = (span / 2 + 0.5) / Math.cos(a);
  const W = long + 0.9;
  const hole = wreck ? (x, v) => { const g = v * Math.cos(a); const [px, pz] = across ? [x, g] : [g, -x]; return Math.hypot(px - gave[0], pz - gave[1]) < Math.max(w, d) * 0.72 + 1.6 * (lump(seed + x, v) - 0.5); } : () => false;
  if (!burnt) f.within([0, h + rise + 0.1, F.face ? -0.45 : 0], [0, across ? 0 : Math.PI / 2, wreck ? 0.02 * side : worn ? 0.008 : 0], () => {
    const lw = F.face ? W - 0.6 : W;
    const sag = worn ? 0.12 : wreck ? 0.3 : 0.03;
    roofDeck(f, lw, a, L, S, { hole, sag, clean: true, tone: metal, tiles: q.shape === 'shed' && !wreck });
    roofSnow(f, lw, a, L, wreck ? 0.3 : 0.6, { sag, bare: wreck ? (x, v) => (hole(x + 0.3, v) || hole(x - 0.3, v) ? 0 : 1) : undefined, over: 0.14 });
    const e = [L * Math.cos(a) + 0.04, -L * Math.sin(a) - 0.03];
    if (!wreck) for (const k of [-1, 1]) f.icicles([-lw / 2 + 0.2, e[1], k * e[0]], [lw / 2 - 0.2, e[1], k * e[0]], Math.round(lw * 2.1), 0.75);
  });
  if (F.stack && (!open || q.fire)) chimney(f, F.stack[0], F.stack[1], -0.1, h + (across ? rise + 0.9 : rise * 0.75 + 0.9), 0.7, S === 'destroyed' ? 'normal' : S, open ? q.n ?? 0 : -1, across ? h + 0.9 : h);
  if (q.shape === 'hall' && !wreck) hallTop(f, h + rise, d, metal);
  if (wreck) ruined(f, q, F, gave, stands);
  // strings of lights along the edge of the roof, a straw rope on the door
  if (q.lights && !wreck) {
    const y = h + rise + 0.02;
    const [ex, ez] = [span / 2 + 0.5, Z + (F.face ? 0.34 : 0.5)];
    const e = h + rise - (span / 2 + 0.5) * Math.tan(a) - 0.02;
    if (F.face) { fairies(f, [-w / 2, F.face - 0.12, ez], [0, F.face - 0.12, ez], 0.16, { gap: 0.3, size: 0.075 }); fairies(f, [0, F.face - 0.12, ez], [w / 2, F.face - 0.12, ez], 0.16, { gap: 0.3, size: 0.075, from: 1 }); }
    else if (across) for (const k of [0, 1, 2]) fairies(f, [mix(-w / 2 - 0.3, w / 2 + 0.3, k / 3), e, ex], [mix(-w / 2 - 0.3, w / 2 + 0.3, (k + 1) / 3), e, ex], 0.12, { gap: 0.3, size: 0.075, from: k });
    else for (const k of [-1, 1]) fairies(f, [0, y, ez], [k * ex, e, ez], 0.06, { gap: 0.3, size: 0.075, from: k + 1 });
    f.mark('light', [0, Math.min(3, e), Z + 1.9], { colour: 'fairygold', power: 9, reach: 11, night: true });
    wreath(f, open || q.shape === 'hall' ? [dx + dw / 2 + 0.42, 1.62, Z + 0.07] : [dx, 1.72, Z + 0.12]);
  }
  // snow against the walls
  drift(f, [0, -0.04, -Z - 0.6], w + 1.4, 2.2, 0.85, jit(0.05));
  for (const k of [-1, 1]) drift(f, [k * (w / 2 + 0.6), -0.04, jit(1)], d * 0.8, 1.7, 0.4 + 0.35 * r(), Math.PI / 2 + jit(0.08));
}

// a workshop's rolling shutter, let down to the ground or stuck a hand over it, its box above and its name
export function shutter(f, [x, a, y], q) {
  const { jit } = f;
  const gap = q.state === 'worn' ? 0.16 : 0.02;
  f.within([x, 0, 0], FLAT, () => {
    const n = Math.round((y - gap) / 0.085);
    const s = (y - gap) / n;
    f.sheet('hull', (u, v) => { const k = Math.min(n * 3, Math.round(v * n * 3)); const m = k % 3; return [(u - 0.5) * a, gap + (Math.floor(k / 3) + (m === 1 ? 0.35 : m === 2 ? 0.65 : 0)) * s, 0.02 + (m ? 0.022 : 0)]; }, 2, n * 3, { flip: true, w: a, d: y, tone: tint([0.62, 0.68, 0.7], 1 + jit(0.06)), spread: 0 });
    f.block('steel', [0, gap + 0.03, 0.03], [a, 0.07, 0.05], FLAT, { bevel: 0.01, tone: 1.6 });
    for (const k of [-0.5, 0.5]) f.block('iron', [k * 0.5, gap + 0.08, 0.06], [0.14, 0.03, 0.03], FLAT, { bevel: 0.006, tone: 1.6 });
    if (gap > 0.05) f.block('void', [0, gap / 2, -0.1], [a, gap, 0.04], FLAT, { bevel: 0.002 });
    for (const k of [-1, 1]) f.block('steel', [k * (a / 2 + 0.04), y / 2, 0.05], [0.09, y, 0.1], FLAT, { bevel: 0.01, tone: 1.3 });
    f.block('hull', [0, y + 0.16, 0.13], [a + 0.22, 0.34, 0.28], FLAT, { bevel: 0.03, tone: [0.55, 0.58, 0.58] });
    dab(f, [0, y + 0.335, 0.13], a + 0.18, 0.26, 0.12);
    write(f, q.word ?? '車庫', [-a * 0.32, 1.5, 0.05], 0.42, { tone: [0.3, 0.04, 0.03] });
    drift(f, [0, -0.03, 0.7], a + 0.8, 1.4, 0.5, 0);
  });
  if (!q.word) f.within([0, 3.62, 0.09], FLAT, () => kanban(f, q.sign ?? '自動車整備', 4.6, 0.62, { tone: [0.98, 0.96, 0.86], ink: [0.05, 0.12, 0.5], deep: 0.06 }));
}

// a shop's tall front: its cap, the board with its name, an awning over its window, a lamp, a flap sign on the ground
function front(f, q, F, { tone, worn, metal, seed }) {
  const { lump } = f;
  const { w } = F;
  f.plank('hull', [-w / 2 - 0.08, F.face, 0.04], [w / 2 + 0.08, F.face, 0.04], 0.14, 0.24, { n: [0, 0, 1], tone: tint(tone, 0.6) });
  f.plank('hull', [-w / 2 - 0.1, F.face + 0.08, 0.05], [w / 2 + 0.1, F.face + 0.08, 0.05], 0.04, 0.36, { n: [0, 0, 1], tone: tint(tone, 0.5) });
  f.mantle([0, F.face + 0.1, 0.05], w + 0.22, 0.38, 0.28, FLAT, { nu: 40, nv: 7, sharp: 6, over: 0.03, tone: [1, 1, 1] });
  // the back of the tall front, over the roof
  f.within([0, 0, -0.1], [0, Math.PI, 0], () => faced(f, 'hull', w - 0.04, () => F.face, [], { from: F.h, tone: 0.5, thick: 0.02 }));
  const name = q.sign ?? '本日休業';
  const mail = name.includes('郵便');
  f.within([0, 3.72, 0.13], FLAT, () => kanban(f, mail ? `〒 ${name}` : name, w - 1, 0.95, { tone: mail ? [0.92, 0.9, 0.86] : [0.95, 0.92, 0.82], ink: mail ? [0.72, 0.04, 0.03] : name.includes('診') ? [0.03, 0.26, 0.16] : [0.16, 0.05, 0.03], brush: !mail, size: 0.7 }));
  for (const x of [-2.4, 0, 2.4]) {
    f.tube('iron', [[x, 4.36, 0.05], [x, 4.5, 0.2], [x, 4.48, 0.5], [x, 4.4, 0.56]], 0.016, 6, { tone: 1.4 });
    f.tube('hull', [[x, 4.42, 0.56], [x, 4.36, 0.565], [x, 4.27, 0.58]], [0.03, 0.07, 0.15], 14, { cap: false, tone: PAINTED });
  }
  // the awning on its arms, striped, in rags where the shop is given up
  const [a, b] = [-3.4, 0.4];
  for (const x of [a, b]) f.tube('iron', [[x, 2.82, 0.06], [x, 2.62, 0.7], [x, 2.46, 1.1]], 0.016, 6);
  f.tube('iron', [[a, 2.46, 1.1], [b, 2.46, 1.1]], 0.016, 6);
  const n = 12;
  for (let i = 0; i < n; i++) f.sheet('linen', (u, v) => { const k = (i + u) / n; return [mix(a, b, k), (v < 0.85 ? mix(2.86, 2.47, v / 0.85) : 2.47 - (v - 0.85) * 1.1) - 0.06 * Math.sin(Math.min(1, v / 0.85) * Math.PI) + 0.012 * Math.sin(k * 40), v < 0.85 ? 0.08 + (1.03 * v) / 0.85 : 1.11 + 0.02 * Math.sin(k * 60)]; }, 3, 9, { w: 0.4, d: 1.2, tone: i % 2 ? [1.1, 1.08, 1] : tint(tone, 0.72), spread: 0.02, skip: (u, v) => worn && v > 0.35 + 0.6 * lump(((i + u) / n) * 7 + seed, 3) });
  hood(f, [1.75, 2.72, 0.05], 1.7, 0.6, { tone: metal });
  if (!worn && !mail) noren(f, [1.75, 2.12, 0.24], 0.98, 0.52, { text: name.includes('パン') ? 'パン' : '営業中', tone: tint(tone, 0.6) });
  if (q.post) postBox(f, w / 2 - 0.55, 0.62, 0);
  if (!worn) f.within([w / 2 - 0.42, 1.5, 0.08], FLAT, () => plaque(f, worn ? '本日休業' : '営業中', 0.24, 0.8, { down: true, thick: 0.03, back: false, frame: false, snow: 0.5 }));
}
const PAINTED = [0.2, 0.42, 0.36];

// the covered walk along a townhouse's front: a tin roof on posts, a lantern at its door, a word on a tall sign
function walk(f, w, Z, q, { metal, worn }) {
  const { jit } = f;
  f.within([0, 0, Z], FLAT, () => {
    const [X, D] = [w / 2 + 0.12, 1.42];
    const n = [0, D, 0.42];
    for (const x of [-w / 2 + 0.05, 0.15, w / 2 - 0.05]) {
      f.block('stone', [x, -0.02, 1.3], [0.28, 0.24, 0.28], [0, jit(0.1), 0], { bevel: 0.03 });
      f.plank('dark', [x, 0.05, 1.3], [x + jit(worn ? 0.05 : 0.01), 2.42, 1.3], 0.12, 0.12, { n: [0, 0, 1], tone: 1.3 });
      f.plank('dark', [x, 2.54, 1.36], [x, 2.76, 0.02], 0.08, 0.11, { n: [0, 1, 0], tone: 1.25 });
      f.plank('dark', [x, 2.05, 1.27], [x, 2.44, 0.92], 0.06, 0.06, { n: [1, 0, 0], tone: 1.25 });
    }
    f.plank('dark', [-X + 0.05, 2.46, 1.3], [X - 0.05, 2.46, 1.3], 0.15, 0.12, { n: [0, 0, 1], tone: 1.3 });
    f.plank('dark', [-X, 2.66, D / 2 + 0.05], [X, 2.66, D / 2 + 0.05], D + 0.26, 0.03, { n, tone: 1 });
    f.plank('hull', [-X - 0.04, 2.69, D / 2 + 0.06], [X + 0.04, 2.69, D / 2 + 0.06], D + 0.32, 0.02, { n, tone: metal });
    for (let x = -X; x <= X + 0.01; x += X / 7) f.plank('hull', [x, 2.91, -0.02], [x, 2.44, D + 0.18], 0.03, 0.045, { n: [0, 1, 0.3], tone: tint(metal, 0.92) });
    f.mantle([0, 2.71, D / 2 + 0.05], 2 * X + 0.06, D + 0.26, 0.42, [Math.atan2(0.42, D), 0, 0], { nu: 36, nv: 12, sharp: 6, over: 0.06, tone: [1, 1, 1] });
    f.icicles([-X + 0.1, 2.42, D + 0.24], [X - 0.1, 2.42, D + 0.24], 22, 0.5);
    f.block('stone', [-1.7, -0.02, 0.5], [1.5, 0.16, 0.8], FLAT, { bevel: 0.03 });
    paperLamp(f, [-0.92, 2.34, 0.6], { r: 0.17, h: 0.44, text: null, red: true, on: false, arm: [0, 0.17, 0] });
    if (q.board) blade(f, [w / 2 - 0.3, 3.95, 0.02], q.board, { lit: false });
  });
}

// the hall's own porch: a little gable on two posts before its door, straw rope across it, its name beside the door
function portico(f, Z, metal, station = false) {
  f.within([0, 0, Z], FLAT, () => {
    const W = 1.95;
    f.block('stone', [0, -0.02, 1.0], [3.7, 0.22, 2.0], FLAT, { bevel: 0.03 });
    f.block('stone', [0, -0.12, 2.15], [3.3, 0.2, 0.6], FLAT, { bevel: 0.03 });
    for (const k of [-1, 1]) {
      f.block('stone', [k * 1.55, 0.14, 1.75], [0.36, 0.16, 0.36], FLAT, { bevel: 0.03, tone: 1.2 });
      f.plank('dark', [k * 1.55, 0.2, 1.75], [k * 1.55, 3.04, 1.75], 0.2, 0.2, { tone: 1.35 });
      f.plank('dark', [k * 1.55, 3.1, -0.05], [k * 1.55, 3.1, 2.15], 0.18, 0.2, { n: [0, 1, 0], tone: 1.35 });
      f.plank('dark', [k * 1.2, 3.02, 1.75], [k * 1.52, 2.62, 1.75], 0.1, 0.12, { n: [0, 0, 1], tone: 1.35 });
    }
    f.plank('dark', [-W, 3.16, 1.8], [W, 3.16, 1.8], 0.24, 0.2, { n: [0, 0, 1], tone: 1.35 });
    f.slab('plaster', [[-W + 0.1, 3.26], [W - 0.1, 3.26], [0, 4.2]], 0.06, { tone: LIME, spread: 0 });
    f.within([0, 0, 1.78], FLAT, () => f.slab('plaster', [[-W + 0.1, 3.26], [W - 0.1, 3.26], [0, 4.2]], 0.06, { tone: LIME, spread: 0 }));
    f.plank('dark', [0, 3.2, 1.84], [0, 4.2, 1.84], 0.14, 0.08, { n: [0, 0, 1], tone: 1.3 });
    f.plank('dark', [-0.8, 3.7, 1.84], [0.8, 3.7, 1.84], 0.1, 0.07, { n: [0, 0, 1], tone: 1.3 });
    const a = Math.atan2(1.1, W + 0.15);
    const L = (W + 0.32) / Math.cos(a);
    const long = station ? 4.3 : 2.5;
    f.within([0, 4.42, 2.27 - long / 2], [0, Math.PI / 2, 0], () => {
      roofDeck(f, long, a, L, 'normal', { tone: metal, clean: true });
      roofSnow(f, long, a, L, 0.42, { over: 0.08 });
    });
    if (station) return void f.within([0, 3.6, 1.95], [0.06, 0, 0], () => plaque(f, '黒野駅', 1.7, 0.56, { thick: 0.06, back: false, snow: 0.6, tone: [1.0, 0.94, 0.8] }));
    strawRope(f, [-1.4, 2.94, 1.86], [1.4, 2.94, 1.86], 0.16, 0.06);
    f.within([1.24, 1.72, 0.12], FLAT, () => plaque(f, '黒野公民館', 0.34, 1.75, { down: true, thick: 0.05, back: false, snow: 0.6, tone: [0.75, 0.62, 0.46] }));
  });
}

// the hall's fire bell in its little open tower, and its clock
function hallTop(f, y, d, metal) {
  const z = d / 2 - 1.5;
  f.block('dark', [0, y - 0.25, z], [1.9, 1.3, 1.9], FLAT, { bevel: 0.02, tone: 1.1 });
  for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) f.within([a * 0.95, y + 0.05, z + b * 0.95], [0, Math.atan2(a, b), 0], () => { for (let i = 0; i < 9; i++) f.plank('dark', [-0.86 + i * 0.215, -0.5, 0.02], [-0.86 + i * 0.215, 0.32, 0.02], 0.1, 0.03, { n: [0, 0, 1], tone: 1.4 }); f.plank('dark', [-1, 0.36, 0.02], [1, 0.36, 0.02], 0.1, 0.12, { n: [0, 0, 1], tone: 1.3 }); });
  for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('dark', [a * 0.8, y + 0.4, z + b * 0.8], [a * 0.8, y + 2, z + b * 0.8], 0.15, 0.15, { tone: 1.35 });
  for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { f.plank('dark', [a * 0.8 - b * 0.8, y + 0.95, z + b * 0.8 + a * 0.8], [a * 0.8 + b * 0.8, y + 0.95, z + b * 0.8 - a * 0.8], 0.08, 0.07, { n: [0, 1, 0], tone: 1.3 }); }
  f.block('dark', [0, y + 2.05, z], [2.1, 0.16, 2.1], FLAT, { bevel: 0.02, tone: 1.3 });
  // a four-sided roof, its edges swept up at the corners
  const eave = (t) => 1.42 + 0.14 * Math.abs(2 * ((t * 4) % 1) - 1) ** 3;
  const skin = (off, o) => f.sheet(o.kind, (u, v) => {
    const k = Math.floor(Math.min(3.9999, u * 4));
    const s = 2 * (u * 4 - k) - 1;
    const q = ((1 - v) ** 0.82 * eave(u) + 0.03) * (o.small ?? 1);
    const [px, pz] = [[s * q, q], [q, -s * q], [-s * q, -q], [-q, s * q]][k];
    return [px, y + 2.12 + off * (o.small ? Math.min(1, 14 * v) * (1 - 0.7 * v) * (0.8 + 0.5 * Math.sin(u * 19) * Math.sin(v * 5)) : 1) + 1.25 * v ** 1.35 + 0.16 * Math.abs(s) ** 3 * (1 - v), z + pz];
  }, 32, 10, { w: 8, d: 1.8, spread: 0, ...o });
  f.tube('dark', [[0, y + 2, z], [0, y + 3.36, z]], 0.07, 8, { tone: 1.3 });
  skin(0, { kind: 'hull', tone: metal, both: true });
  skin(-0.05, { kind: 'dark', tone: 0.9, flip: true });
  skin(0.16, { kind: 'snow', tone: 1, small: 0.93 });
  f.tube('hull', [[0, y + 3.3, z], [0, y + 3.42, z], [0, y + 3.5, z], [0, y + 3.64, z], [0, y + 3.8, z]], [0.1, 0.1, 0.05, 0.09, 0.01], 12, { tone: tint(metal, 0.8) });
  // the bell, long and narrow, a knotted rope to its mallet
  f.tube('brass', [[0, y + 1.86, z], [0, y + 1.8, z], [0, y + 1.72, z], [0, y + 1.4, z], [0, y + 1.08, z], [0, y + 1.02, z]], [0.04, 0.12, 0.2, 0.225, 0.25, 0.265], 20, { tone: 0.75 });
  for (const v of [1.66, 1.2]) f.tube('brass', Array.from({ length: 23 }, (_, i) => [0.232 * Math.cos((i / 22) * TAU), y + v, z + 0.232 * Math.sin((i / 22) * TAU)]), 0.012, 5, { cap: false, tone: 0.9 });
  f.tube('iron', [[0, y + 1.85, z], [0, y + 1.98, z]], 0.02, 6, { tone: 1.5 });
  f.tube('wood', [[0.36, y + 1.18, z], [0.62, y + 1.2, z]], 0.035, 8, { tone: 1.2 });
  f.tube('ochre', [[0.5, y + 1.2, z], [0.5, y + 1.6, z], [0.5, y + 1.98, z]], 0.01, 5, { tone: [1.2, 1.4, 1.5] });
  // the clock, its hands turned by the time of day
  f.within([0, y - 1.35, d / 2 + 0.09], FLAT, () => {
    f.tube('paint', [[0, 0, 0], [0, 0, 0.1]], 0.56, 30, { tone: [1, 0.96, 0.84], capTone: 1 });
    f.tube('dark', Array.from({ length: 33 }, (_, i) => [0.56 * Math.cos((i / 32) * TAU), 0.56 * Math.sin((i / 32) * TAU), 0.1]), 0.045, 7, { cap: false, tone: 1.3 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; f.plank('void', [0.42 * Math.sin(a), 0.42 * Math.cos(a), 0.108], [0.5 * Math.sin(a), 0.5 * Math.cos(a), 0.108], i % 3 ? 0.02 : 0.045, 0.006, { n: [0, 0, 1] }); }
    f.mark('clock', [0, 0, 0.112], { r: 0.5 });
    f.tube('brass', [[0, 0, 0.1], [0, 0, 0.135]], 0.03, 12, { capTone: 0.8 });
  });
}

// what lies inside a house that came down: its floor, beams, a bath or stove that outlived it, snow over all of it
export function ruined(f, q, F, gave, stands) {
  const { r, jit } = f;
  const { w, d, h } = F;
  const wood = q.state === 'burnt' ? 'char' : 'wood';
  for (let i = 0; i < d / 0.24; i++) { const z = -d / 2 + 0.12 + i * 0.24; if (r() > 0.12) f.plank(wood, [-w / 2 + 0.15, 0.02, z], [w / 2 - 0.15, 0.02 + jit(0.02), z], 0.225, 0.04, { tone: 0.5 * (1 + jit(0.3)), seg: 2 }); }
  // half a wall between its rooms
  for (let i = 0; i < 7; i++) { const x = -Math.sign(gave[0]) * (0.4 + i * 0.5); const t = Math.min(h, stands(x, -0.6) + jit(0.3)); f.plank(q.state === 'burnt' ? 'char' : 'dark', [x, 0, -0.6], [x + jit(0.05), t, -0.6 + jit(0.05)], 0.09, 0.11, { n: [0, 0, 1], snapB: 0.4, tone: 1.3 }); }
  for (let i = 0; i < 16; i++) {
    const k = r() ** 0.7;
    const p = [mix(gave[0], -gave[0] * 0.5, k * 0.8) + jit(0.9), 0.05 + 0.03 * r(), mix(gave[1], -gave[1] * 0.5, k * 0.8) + jit(0.9)];
    const [t, l] = [r() * TAU, 0.9 + 2.1 * r()];
    const e = [p[0] + Math.cos(t) * l, 0.03 + r() * 0.9 * (i % 3 ? 0.3 : 1), p[2] + Math.sin(t) * l];
    p[1] -= 0.03;
    const [mx, mz] = [w / 2 + 0.9, d / 2 + 1.1];
    f.plank(i % 3 ? wood : q.state === 'burnt' ? 'char' : 'dark', p, [Math.max(-mx, Math.min(mx, e[0])), e[1], Math.max(-mz, Math.min(mz, e[2]))], i % 3 ? 0.18 : 0.11, i % 3 ? 0.035 : 0.13, { snap: 0.35, tone: 1 + jit(0.3) });
  }
  if (q.shape !== 'shed') range(f, -Math.sign(gave[0]) * (w / 2 - 0.75), -d / 2 + 0.55, 0);
  f.mantle([gave[0] * 0.55, 0.05, gave[1] * 0.5], w * 0.55, d * 0.6, 0.62, [0, 0.3, 0], { sharp: 2.2, over: 0.05, nu: 20, nv: 18 });
  f.mantle([-gave[0] * 0.2, 0.05, -0.4], w - 0.7, d - 0.7, 0.2, [0, 0, 0], { sharp: 3.5, over: 0.02, nu: 22, nv: 20 });
}
// a kitchen range, so much snow on its plates
export function range(f, x, z, turn, snow = 0.14) {
  f.within([x, 0, z], [0, turn, 0], () => {
    f.block('iron', [0, 0.48, 0], [1, 0.72, 0.62], [0, 0, 0], { bevel: 0.03, tone: 1.3 });
    f.block('iron', [0, 0.87, 0], [1.08, 0.06, 0.7], [0, 0, 0], { bevel: 0.015, tone: 1.6 });
    for (const [x, y] of [[-0.24, 0.55], [0.24, 0.55]]) f.block('iron', [x, y, 0.32], [0.4, 0.34, 0.03], [0, 0, 0], { bevel: 0.02, tone: 1.8 });
    for (const x of [-0.42, 0.42]) f.block('iron', [x, 0.06, 0], [0.09, 0.14, 0.5], [0, 0, 0], { bevel: 0.01 });
    if (snow) f.mantle([0, 0.9, 0], 1, 0.62, snow, [0, 0, 0], { nu: 9, nv: 7, sharp: 4, over: 0.02 });
  });
}
