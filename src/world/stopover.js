// Where the road stops: the all-night shop with its lit band, the petrol station under its canopy, now a store of what is left, and the inn's long row of rooms

import { chain, core, dab, door, drift, fence, firewood, roofSnow, tubes, windowed, wire } from './works.js';
import { crate } from './lakehouse.js';
import { covered, drumOf, duckboards, fish, handcart, jerrycan, litter, sandbags, vending } from './supplies.js';
import { MOTEL, STORE } from './homes.js';
import { fenceWalls } from './fences.js';
import { motelDoor } from './rooms.js';
import { box, PAINT, paperLamp, plaque } from './street.js';
import { shutter } from './machiya.js';
import { base, BRONZE, faced, fanBox, gasBottles, GREY, kanban, LIME, noren, oilTank, roofDeck, ROOFS, shovel, timbers, tint, uprights } from './yama.js';
import { write } from './kanji.js';

const FLAT = [0, 0, 0];
const WHITE = [1.1, 1.1, 1.04];
const mix = (a, b, t) => a + (b - a) * t;
// a flat patch of light or colour, w × h, its middle at [x, y, z]
const patch = (f, glow, [x, y, z], w, h) => f.within([x, y, z], FLAT, () => f.pane(glow, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]));
const strip = (f, tone, [x, y, z], w, h) => f.within([x, y, z], FLAT, () => f.slab('hull', [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], 0.004, { tone, spread: 0 }));

// the lit band round a shop's head on the frame's face, l long and h high about y: white between two lines of colour, a round badge and its name
function band(f, l, y, h, [top, low], name, { ink = [0.03, 0.2, 0.26], badge = null, text = true, size = 0.6 } = {}) {
  f.block('hull', [0, y, 0.11], [l, h + 0.1, 0.24], FLAT, { bevel: 0.02, tone: 0.55 });
  patch(f, 'neonsign', [0, y, 0.233], l - 0.06, h);
  strip(f, top, [0, y + h * 0.42, 0.238], l - 0.06, h * 0.13);
  strip(f, low, [0, y - h * 0.36, 0.238], l - 0.06, h * 0.24);
  if (!text) return;
  const long = write(f, name, [badge ? h * 0.45 : 0, y + h * 0.08, 0.243], h * size, { tone: ink, room: l * 0.7 });
  if (badge) f.within([-long / 2 - h * 0.2, y + h * 0.08, 0.24], FLAT, () => {
    f.tube('hull', [[0, 0, 0], [0, 0, 0.006]], h * 0.32, 30, { tone: low });
    write(f, badge, [0, 0, 0.011], h * 0.42, { tone: 1.4 });
  });
}

// what is behind the glass of a shop front w wide and h high, its middle at p: four panes in dark metal, a line of colour across them, bills stuck to them
function glazed(f, [x, y], w, h, { broken = false, colour = 'windowcold', line = null, bills = [] } = {}) {
  const { r, jit } = f;
  f.within([x, y, 0], FLAT, () => {
    const n = Math.max(2, Math.round(w / 0.95));
    const s = w / n;
    if (!broken) patch(f, colour, [0, 0, -0.05], w, h);
    else f.block('void', [0, 0, -0.12], [w, h, 0.02], FLAT, { bevel: 0.002 });
    for (let i = 0; i <= n; i++) f.plank('hull', [-w / 2 + i * s, -h / 2, 0], [-w / 2 + i * s, h / 2, 0], 0.055, 0.1, { n: [0, 0, 1], bevel: 0.006, tone: BRONZE });
    for (const v of [-h / 2, h / 2, h * 0.3]) f.plank('hull', [-w / 2, v, 0], [w / 2, v, 0], v === h * 0.3 ? 0.04 : 0.075, 0.1, { n: [0, 0, 1], bevel: 0.006, tone: BRONZE });
    if (line) strip(f, line, [0, -h * 0.13, -0.035], w, 0.1);
    if (broken) {
      // teeth of glass left in the frame, and boards over the worst of it
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
        const [a, e] = [-w / 2 + i * s + 0.04 + r() * (s - 0.3), r() < 0.5 ? -1 : 1];
        f.within([0, 0, -0.02], FLAT, () => f.slab('glasspane', e < 0 ? [[a, -h / 2 + 0.03], [a + 0.22, -h / 2 + 0.03], [a + 0.08 + jit(0.05), -h / 2 + 0.12 + 0.35 * r()]] : [[a + 0.08 + jit(0.05), h / 2 - 0.12 - 0.35 * r()], [a + 0.22, h / 2 - 0.03], [a, h / 2 - 0.03]], 0.006, { tone: 1, spread: 0 }));
      }
      for (const [v, t] of [[-0.52, 0.03], [-0.1, -0.05], [0.36, 0.04]]) f.plank('wood', [-w / 2 - 0.1, v, 0.075], [w * 0.36, v + t, 0.075], 0.24, 0.022, { n: [0, 0, 1], snapB: 0.3, tone: tint(GREY, 1 + jit(0.1)) });
    } else bills.forEach(([text, tone, ink, u, v, a = 0.34, b = 0.48], i) => f.within([u * w, v * h, -0.03], [0, 0, jit(0.02)], () => {
      f.block('hull', FLAT, [a, b, 0.004], FLAT, { bevel: 0.001, tone });
      write(f, text, [0, 0, 0.006], Math.min(a * 0.7, (b * 0.86) / [...text].length), { down: true, brush: i % 2 === 0, tone: ink });
    }));
    f.plank('concrete', [-w / 2 - 0.04, -h / 2 - 0.07, 0.03], [w / 2 + 0.04, -h / 2 - 0.07, 0.03], 0.1, 0.2, { n: [0, 0, 1], tone: 1.3 });
  });
}

// a flat roof behind its edge, x and z half its size, at y
function flatRoof(f, X, Z, y, tone) {
  box(f, 'concrete', [-X + 0.05, X - 0.05], [y - 0.1, y + 0.02], [-Z + 0.05, Z - 0.05], { bevel: 0.01, tone: 0.8 });
  for (const k of [-1, 1]) {
    box(f, 'hull', [-X - 0.04, X + 0.04], [y - 0.1, y + 0.34], [k * Z - 0.05, k * Z + 0.05], { bevel: 0.015, tone });
    box(f, 'hull', [k * X - 0.05, k * X + 0.05], [y - 0.1, y + 0.34], [-Z + 0.05, Z - 0.05], { bevel: 0.015, tone });
  }
  f.mantle([0, y + 0.02, 0], 2 * X - 0.1, 2 * Z - 0.1, 0.62, FLAT, { nu: 40, nv: 32, sharp: 14, over: 0.02, tone: [1, 1, 1] });
  for (const k of [-1, 1]) f.mantle([0, y + 0.34, k * Z], 2 * X + 0.1, 0.12, 0.09, FLAT, { nu: 40, nv: 5, sharp: 4, over: 0.03, tone: [1, 1, 1] });
  for (const k of [-1, 1]) f.mantle([k * X, y + 0.34, 0], 0.12, 2 * Z, 0.09, FLAT, { nu: 5, nv: 32, sharp: 4, over: 0.03, tone: [1, 1, 1] });
}
// tall things on the ground before a shop, lit both sides: a panel on one steel post, its lines [text, figure]
function poleSign(f, [x, z], { w = 1.35, y = 3.9, h = 1.5, name, badge, low, top, lines = [] }) {
  f.within([x, 0, z], [0, 0.22, 0], () => {
    f.block('concrete', [0, 0.04, 0], [0.8, 0.4, 0.8], FLAT, { bevel: 0.05, tone: 1.1 });
    for (const k of lines.length ? [-1, 1] : [0]) f.tube('hull', [[k * w * 0.36, 0, 0], [k * w * 0.36, y + h / 2, 0]], lines.length ? 0.07 : 0.1, 14, { tone: 0.85 });
    f.block('hull', [0, y, 0], [w + 0.08, h + 0.08, 0.3], FLAT, { bevel: 0.03, tone: 0.55 });
    f.mantle([0, y + h / 2 + 0.04, 0], w + 0.06, 0.28, 0.22, FLAT, { nu: 12, nv: 7, sharp: 4, over: 0.03, tone: [1, 1, 1] });
    for (const s of [0, Math.PI]) f.within(FLAT, [0, s, 0], () => {
      patch(f, 'neonsign', [0, y, 0.153], w, h);
      strip(f, top, [0, y + h * 0.45, 0.157], w, h * 0.08);
      strip(f, low, [0, y - h * 0.42, 0.157], w, h * 0.14);
      f.within([0, y + h * 0.14, 0.158], FLAT, () => { f.tube('hull', [[0, 0, 0], [0, 0, 0.006]], h * 0.2, 34, { tone: low }); write(f, badge, [0, 0, 0.011], h * 0.28, { tone: 1.4 }); });
      write(f, name, [0, y - h * 0.2, 0.163], h * 0.17, { tone: [0.03, 0.2, 0.26], room: w * 0.9 });
      lines.forEach(([what, cost, tone], i) => {
        const at = y - h / 2 - 0.28 - i * 0.42;
        f.block('hull', [0, at, 0.05], [w, 0.36, 0.1], FLAT, { bevel: 0.01, tone: [0.08, 0.09, 0.1] });
        strip(f, tone, [-w * 0.24, at, 0.103], w * 0.5, 0.3);
        write(f, what, [-w * 0.24, at, 0.11], 0.15, { tone: 1.4, room: w * 0.46 });
        write(f, cost, [w * 0.26, at, 0.107], 0.27, { lit: true, tone: [1.3, 0.75, 0.25], room: w * 0.42 });
      });
    });
    for (const [i] of lines.entries()) f.block('hull', [0, y - h / 2 - 0.28 - i * 0.42, 0], [w + 0.03, 0.38, 0.09], FLAT, { bevel: 0.01, tone: 0.5 });
    drift(f, [0.1, -0.04, 0.1], 1.9, 1.6, 0.4, 0.2);
  });
}

// the all-night shop, or with pumps the petrol station: glass along its front, a lit band over it, a flat roof under snow
export function store(f, { id, pumps = false }) {
  const { w: W, d: D, h: H } = STORE;
  const [X, Z] = [W / 2, D / 2];
  const [top, low] = pumps ? [[0.08, 0.2, 0.5], [1.05, 0.34, 0.05]] : [[1.1, 0.62, 0.08], [0.72, 0.06, 0.12]];
  const name = pumps ? '半道給油所' : '北線ストア';
  const badge = pumps ? '油' : '北';
  base(f, W, D, [[0, 1.2]], 0.16);
  core(f, 'void', [0, 0, 0], [W - 0.2, H, D - 0.2], [[0, 1.12, 2.2]]);
  const [gx, gw, g0, g1] = [2.78, 3.6, 0.34, 2.4];
  const gate = [2.85, 3.1, 2.42];
  const holes = [[-gx, gw, g0, g1], pumps ? [gate[0], gate[1], 0, gate[2]] : [gx, gw, g0, g1], [0, 1.15, 0, 2.3]];
  f.within([0, 0, Z], FLAT, () => {
    faced(f, 'hull', W, () => H, holes, { from: 0.1, tone: WHITE, thick: 0.04 });
    for (const k of [-1, 1]) f.plank('hull', [k * (X - 0.05), 0.05, 0.03], [k * (X - 0.05), 2.6, 0.03], 0.16, 0.1, { n: [0, 0, 1], tone: tint(WHITE, 0.8) });
    band(f, W + 0.5, 2.98, 0.68, [top, low], name, { badge });
    glazed(f, [-gx, (g0 + g1) / 2], gw - 0.06, g1 - g0, {
      line: low, bills: pumps
        ? [['灯油', [1.1, 0.9, 0.2], [0.6, 0.03, 0.02], -0.38, 0.1, 0.4, 0.62], ['洗車', [0.2, 0.4, 0.95], 1.2, -0.12, 0.08, 0.36, 0.56], ['火気厳禁', [0.95, 0.1, 0.06], 1.3, 0.38, 0.06, 0.26, 0.8]]
        : [['おでん', [1.1, 0.86, 0.24], [0.5, 0.04, 0.02], -0.4, 0.08, 0.36, 0.72], ['中華まん', [0.9, 0.14, 0.08], 1.3, -0.14, 0.1, 0.34, 0.86], ['弁当', [0.95, 1.0, 0.85], [0.05, 0.25, 0.1], 0.12, -0.32, 0.5, 0.4], ['新聞', [0.9, 0.9, 0.86], 0.05, 0.38, 0.1, 0.3, 0.5]],
    });
    f.mark('window', [-gx, 1.3, 0.9], { colour: 'windowcold', door: 0 });
    if (pumps) shutter(f, gate, { state: 'worn', word: '整備' });
    else glazed(f, [gx, (g0 + g1) / 2], gw - 0.06, g1 - g0, { broken: true });
    door(f, [0, 0.06, 0.08], 0, 1.0, 2.1, 'normal', { kind: 'steel', tone: tint(BRONZE, 5), leaf: 'plastic', paint: 1, step: false });
    // a strip of light under the band, over the step
    f.mark('lamp', [0, 2.62, 0.9], { colour: 'tube', power: 9, reach: 9, halo: 0.6, up: 0.1 });
    tubes(f, [-2.6, 2.56, 0.3], [Math.PI / 2, 0, 0], 1.3, { colour: 'tube', power: 4, reach: 7, glow: 0.45 });
    f.within([2.6, 2.5, 0.3], [0, 0, 0.14], () => tubes(f, FLAT, [Math.PI / 2, 0, 0], 1.3, { dead: true }));
    // the step along it, blocks to stop a wheel, white lines for the cars
    box(f, 'concrete', [-X - 0.1, X + 0.1], [-0.3, 0.045], [0.02, 1.85], { bevel: 0.03, tone: 1.1 });
    for (const x of pumps ? [] : [-3.6, -2.4, 2.4, 3.6]) f.block('concrete', [x, -0.07, 2.35], [0.62, 0.4, 0.17], [0, f.jit(0.05), 0], { bevel: 0.04, tone: 1.35 });
    f.within([0, 2.47, 0.26], FLAT, () => (pumps ? plaque(f, '配給所', 1.5, 0.3, { thick: 0.03, back: false, snow: 0 }) : null));
    if (pumps) reserve(f);
    else looted(f);
  });
  // the other walls: panels, the band run a little way round, a back door, the heaters' fans
  f.within([0, 0, -Z], [0, Math.PI, 0], () => {
    faced(f, 'hull', W, () => H, [[-2.4, 1, 0, 2.1], [2.2, 0.94, 1.33, 2.07]], { from: 0.1, tone: tint(WHITE, 0.78) });
    door(f, [-2.4, 0.04, 0.06], 0, 0.92, 2, 'normal', { kind: 'steel', tone: 1 });
    windowed(f, [2.2, 1.7, 0.08], 0, 0.8, 0.6, { lit: false, kind: 'paint' });
    fanBox(f, 0, 0.04, 0);
    fanBox(f, 1.05, 0.04, 0);
  });
  for (const k of [-1, 1]) f.within([k * X, 0, 0], [0, (k * Math.PI) / 2, 0], () => {
    faced(f, 'hull', D, () => H, k > 0 ? [] : [[0, 1, 1.25, 2]], { from: 0.1, tone: tint(WHITE, 0.86) });
    f.within([-k * (D / 2 - 1.1), 0, 0], FLAT, () => band(f, 2.2, 2.98, 0.68, [top, low], name, { text: false }));
    strip(f, low, [0, 1.02, 0.012], D - 0.1, 0.16);
    if (k < 0) {
      windowed(f, [0, 1.62, 0.08], 0, 0.86, 0.66, { lit: true, kind: 'paint', paper: false });
      f.mark('window', [0, 1.4, 0.7], { colour: 'window', door: 0 });
    }
    for (let u = -D / 2 + 1.25; u < D / 2 - 0.3; u += 1.25) f.plank('hull', [u, 0.12, 0.004], [u, H, 0.004], 0.03, 0.012, { n: [0, 0, 1], face: true, tone: tint(WHITE, 0.7) });
  });
  flatRoof(f, X, Z, H + 0.06, tint(WHITE, 0.7));
  f.icicles([-X - 0.2, 2.6, Z + 0.25], [X + 0.2, 2.6, Z + 0.25], 30, 0.45);
  f.within([X, 0, 0], [0, Math.PI / 2, 0], () => { for (const u of [-1.2, -0.2]) fanBox(f, u, 0.04, 0); gasBottles(f, 1.6, 0.04, 0); });
  drift(f, [-X - 0.7, -0.05, 0.4], 6.6, 2.4, 0.9, Math.PI / 2);
  drift(f, [0.8, -0.05, -Z - 0.8], 8, 2.6, 0.95, 0);
  drift(f, [-3.7, -0.05, Z + 2.6], 3.2, 1.5, 0.35, 0.1);
  if (pumps) canopy(f, Z + 5.6, { top, low, name, badge });
  poleSign(f, POLE, pumps ? { name, badge, top, low, h: 1.3, y: 4.2, lines: [['レギュラー', '168', [0.75, 0.05, 0.04]], ['ハイオク', '179', [0.9, 0.55, 0.05]], ['軽油', '147', [0.05, 0.36, 0.18]]] } : { name, badge, top, low });
  void id;
}
const POLE = [-5.5, STORE.d / 2 + 3.3];

// before the shop nobody keeps any more: its bins, a magazine rack dragged out, a drinks machine somebody took a bar to, what was dropped
function looted(f) {
  const { r, jit } = f;
  [[0.2, 0.42, 0.85], [0.75, 0.62, 0.1], [0.12, 0.5, 0.25]].forEach((tone, i) => f.within([-4.0 + i * 0.56, 0.045, 0.52], [0, jit(0.05), 0], () => {
    f.block('steel', [0, 0.45, 0], [0.5, 0.86, 0.5], FLAT, { bevel: 0.03, tone: 1.9 });
    f.block('hull', [0, 0.93, 0], [0.53, 0.12, 0.53], FLAT, { bevel: 0.03, tone });
    f.block('void', [0, 0.72, 0.252], [0.3, 0.13, 0.006], FLAT, { bevel: 0.003 });
    f.block('hull', [0, 0.4, 0.253], [0.34, 0.3, 0.004], FLAT, { bevel: 0.001, tone });
    dab(f, [0, 0.99, 0], 0.5, 0.5, 0.16);
  }));
  // the rack, its papers slid out
  f.within([2.75, 0.045, 0.95], [-1.2, 0.16, 0.05], () => {
    for (const k of [-1, 1]) f.block('steel', [k * 0.55, 0.7, 0], [0.04, 1.4, 0.3], FLAT, { bevel: 0.006, tone: 1.4 });
    for (let i = 0; i < 4; i++) { f.plank('steel', [-0.55, 0.16 + i * 0.34, 0.05], [0.55, 0.16 + i * 0.34, 0.05], 0.24, 0.016, { n: [0, 1, 0.6], tone: 1.3 }); f.tube('steel', [[-0.55, 0.24 + i * 0.34, 0.17], [0.55, 0.24 + i * 0.34, 0.17]], 0.007, 5, { tone: 1.8 }); }
  });
  for (let i = 0; i < 9; i++) f.block('hull', [2.4 + 1.2 * r(), 0.052 + 0.004 * i, 1.2 + 0.5 * r()], [0.21, 0.006, 0.29], [0, r() * 3, 0], { bevel: 0.002, tone: [[1, 0.3, 0.2], [0.2, 0.5, 0.9], [1, 0.9, 0.3], [1, 1, 0.95]][i % 4] });
  vending(f, [3.98, 0.045, 0.52], -0.04);
  // a tower of baskets, two of them spilled
  const basket = (p, rot, tone) => f.within(p, rot, () => {
    const at = (u, v, w) => [(u - 0.5) * (0.36 + 0.08 * v), 0.24 * v, (w - 0.5) * (0.25 + 0.07 * v)];
    for (let i = 0; i <= 7; i++) for (const w of [0, 1]) f.plank('hull', at(i / 7, 0, w), at(i / 7, 1, w), 0.024, 0.006, { n: [0, 0, 1], tone });
    for (let i = 0; i <= 5; i++) for (const u of [0, 1]) f.plank('hull', at(u, 0, i / 5), at(u, 1, i / 5), 0.024, 0.006, { n: [1, 0, 0], tone });
    for (const v of [0.02, 0.5, 1]) for (const [a, b] of [[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 1]], [[0, 1], [0, 0]]]) f.tube('hull', [at(a[0], v, a[1]), at(b[0], v, b[1])], v === 1 ? 0.012 : 0.007, 6, { tone });
    f.block('hull', [0, 0.01, 0], [0.35, 0.01, 0.25], FLAT, { bevel: 0.003, tone });
  });
  for (let i = 0; i < 4; i++) basket([-2.05, 0.05 + i * 0.07, 0.55], [0, 0.1 + jit(0.08), 0], [0.78, 0.07, 0.12]);
  basket([-1.75, 0.2, 1.2], [1.5, 0.6, 0], [0.78, 0.07, 0.12]);
  litter(f, [2.2, 0.045, 1.0], 0.5, 10);
  litter(f, [-1.1, 0.045, 1.25], 0.4, 5);
  for (let i = 0; i < 16; i++) f.stone('ice', [2.6 + jit(1.1), 0.052, 0.3 + 0.5 * r()], [0.05 + 0.07 * r(), 0.008, 0.03 + 0.05 * r()], [0, r() * 3, 0], { n: 1, round: 0 });
}
// what people brought together at the petrol station: sandbags by the door, water, fuel, a list of who took what
function reserve(f) {
  const { jit } = f;
  sandbags(f, [[-1.05, 1.25], [-1.75, 1.3], [-2.3, 1.2]], 4, () => 0.045);
  sandbags(f, [[1.05, 1.25], [1.75, 1.3], [2.3, 1.2]], 4, () => 0.045);
  // kerosene goes in red cans of plastic
  for (let i = 0; i < 5; i++) jerrycan(f, [-3.9 + i * 0.24, 0.045, 0.34 + jit(0.03)], Math.PI / 2 + jit(0.1), i % 2 ? [0.42, 0.46, 0.34] : [0.95, 0.16, 0.1]);
  for (let i = 0; i < 3; i++) jerrycan(f, [-3.78 + i * 0.25, 0.485, 0.35 + jit(0.03)], Math.PI / 2 + jit(0.12), [0.95, 0.16, 0.1]);
  drumOf(f, [3.85, 0.045, 0.5], 0.3);
  drumOf(f, [4.4, 0.045, 0.62], 1.2);
  drumOf(f, [4.1, 0.045, 1.12], 2, { tone: [0.86, 0.84, 0.78] });
  crate(f, [3.2, 0.05, 0.45], [0, -0.1, 0], 0.56, 1.1);
  f.within([0.98, 1.5, 0.07], FLAT, () => {
    f.block('wood', FLAT, [0.44, 0.72, 0.03], FLAT, { tone: 0.8 });
    f.block('linen', [0, -0.03, 0.019], [0.36, 0.56, 0.004], FLAT, { bevel: 0.001, tone: 1.5 });
    write(f, '名簿', [0, 0.18, 0.024], 0.09, { brush: true, tone: 0.05 });
    for (let i = 0; i < 6; i++) f.plank('void', [-0.14, 0.08 - i * 0.065, 0.023], [-0.14 + 0.13 + 0.05 * ((i * 7) % 4), 0.08 - i * 0.065, 0.023], 0.012, 0.002, { n: [0, 0, 1] });
  });
}
export const storeSolids = (h) => {
  const Z = STORE.d / 2;
  return [
    [0, 0, STORE.w + 0.2, STORE.d + 0.3], [...POLE, h.pumps ? 1.3 : 0.6, 0.6],
    ...(h.pumps
      ? [[-1.7, Z + 1.25, 1.4, 0.4], [1.7, Z + 1.25, 1.4, 0.4], [-3.4, Z + 0.36, 1.3, 0.4], [3.9, Z + 0.7, 1.7, 1], [-2.9, Z + 5.6, 0.5, 0.5], [2.9, Z + 5.6, 0.5, 0.5], [-1.05, Z + 5.6, 0.8, 0.6], [1.05, Z + 5.6, 0.8, 0.6],
        [-6.4, 2.2, 1.6, 1.4], [-6.5, 0.4, 1.6, 1.4], [-6.2, 4.2, 1.2, 1.5], [6.7, 3.9, 1.1, 2.6]]
      : [[3.35, Z + 0.7, 2.2, 1], [-3.45, Z + 0.52, 1.7, 0.6], [-2.05, Z + 0.55, 0.5, 0.4]]),
  ];
};

// a petrol pump: a tall plain box in two colours, its figures lit, three nozzles in their holsters, red, yellow and green
function pump(f, tone, on) {
  f.block('concrete', [0, 0.05, 0], [0.86, 0.12, 0.66], FLAT, { bevel: 0.02 });
  f.block('hull', [0, 0.72, 0], [0.74, 1.24, 0.46], FLAT, { bevel: 0.02, tone: WHITE });
  f.block('hull', [0, 0.36, 0], [0.752, 0.5, 0.472], FLAT, { bevel: 0.02, tone });
  f.block('hull', [0, 1.58, 0], [0.8, 0.5, 0.5], FLAT, { bevel: 0.03, tone: [0.12, 0.13, 0.15] });
  for (const k of [-1, 1]) f.block('hull', [k * 0.34, 1.4, 0], [0.07, 0.3, 0.44], FLAT, { bevel: 0.01, tone: 0.7 });
  for (const s of [0, Math.PI]) f.within(FLAT, [0, s, 0], () => {
    patch(f, on ? 'dull' : 'dead', [0, 1.6, 0.252], 0.66, 0.36);
    for (const [y, n, v] of [[1.69, '1204', 0.14], [1.54, '07．31', 0.12]]) write(f, n, [0.1, y, 0.256], v, { lit: on, tone: on ? [0.1, 1.1, 0.8] : 0.1 });
    write(f, '円', [-0.25, 1.69, 0.256], 0.07, { tone: on ? 0.05 : 0.3 });
    // three nozzles with their hoses
    [[0.8, 0.05, 0.04], [1.1, 0.72, 0.05], [0.05, 0.42, 0.2]].forEach((c, i) => {
      const x = -0.23 + i * 0.23;
      f.block('hull', [x, 1.02, 0.235], [0.17, 0.44, 0.03], FLAT, { bevel: 0.01, tone: c });
      f.block('void', [x, 1.06, 0.248], [0.09, 0.26, 0.02], FLAT, { bevel: 0.004 });
      f.tube('hull', [[x, 0.96, 0.28], [x, 1.08, 0.3], [x, 1.17, 0.35], [x, 1.18, 0.4]], [0.014, 0.024, 0.026, 0.02], 9, { tone: c });
      f.tube('iron', [[x, 1.13, 0.37], [x, 1.03, 0.37], [x, 1.02, 0.31]], 0.009, 5, { tone: 1.6 });
      f.tube('rubber', [[x, 1.18, 0.4], [x + 0.02, 1.0, 0.47], [x + 0.03, 0.5, 0.42], [x + 0.02, 0.3, 0.36], [x - 0.01, 0.42, 0.3], [x - 0.02, 0.72, 0.25]], 0.017, 8, { cap: false });
      write(f, ['レギュラー', 'ハイオク', '軽油'][i], [x, 0.76, 0.254], 0.045, { tone: 0.06, room: 0.18 });
    });
    write(f, '火気厳禁', [0, 0.36, 0.241], 0.13, { tone: 1.3 });
  });
  dab(f, [0, 1.835, 0], 0.74, 0.44, 0.14);
}
// two pumps on their island under a flat roof on two legs, hoses on reels under it, one tube of its light still burning
function canopy(f, z, { top, low, name, badge }) {
  const { jit } = f;
  f.within([0, 0, z], FLAT, () => {
    f.block('concrete', [0, 0.02, 0], [7, 0.24, 1.1], FLAT, { bevel: 0.05, wear: 0.02 });
    for (const k of [-1, 1]) {
      f.block('hull', [k * 2.9, 1.9, 0], [0.32, 3.9, 0.32], FLAT, { bevel: 0.03, tone: WHITE });
      for (let i = 0; i < 4; i++) f.block('hull', [k * 2.9, 0.35 + i * 0.22, 0], [0.33, 0.11, 0.33], FLAT, { bevel: 0.01, tone: i % 2 ? PAINT.black : PAINT.yellow });
      f.within([k * 2.9, 1.8, 0.165], FLAT, () => { f.block('hull', FLAT, [0.26, 0.9, 0.01], FLAT, { bevel: 0.002, tone: PAINT.red }); write(f, '火気厳禁', [0, 0, 0.009], 0.19, { down: true, tone: 1.3 }); });
      f.tube('steel', [[k * 3.4, 0.1, 0.3], [k * 3.4, 0.85, 0.3], [k * 3.4, 0.95, 0.2], [k * 3.4, 0.95, -0.2], [k * 3.4, 0.85, -0.3], [k * 3.4, 0.1, -0.3]], 0.045, 9, { tone: 1.6 });
      f.within([k * 1.05, 0.14, 0], FLAT, () => pump(f, k > 0 ? low : top, k < 0));
      // a reel under the roof, its hose looped up out of the way
      f.within([k * 2.0, 3.72, 1.15], FLAT, () => {
        f.block('hull', [0, 0, 0], [0.62, 0.34, 0.5], FLAT, { bevel: 0.05, tone: WHITE });
        write(f, k > 0 ? '軽油' : 'レギュラー', [0, 0, 0.254], 0.13, { tone: k > 0 ? [0.03, 0.3, 0.12] : [0.7, 0.04, 0.03], room: 0.5 });
        f.tube('rubber', [[0, -0.16, 0], [0.02, -0.9, 0.02], [0.1, -1.5, 0.05], [0.22, -1.6, 0.05], [0.28, -1.3, 0.04]], 0.02, 8, { cap: false });
        f.tube('hull', [[0.28, -1.3, 0.04], [0.29, -1.16, 0.04], [0.31, -1.06, 0.1]], [0.02, 0.03, 0.022], 9, { tone: k > 0 ? [0.05, 0.42, 0.2] : [0.8, 0.05, 0.04] });
        f.tube('iron', [[0.25, -0.16, 0], [0.29, -1.16, 0.04]], 0.004, 4, { cap: false });
      });
    }
    f.mark('light', [-1.05, 2.2, 1], { colour: 'tube', power: 5, reach: 8 });
    // the roof: a white tray, its edge in the colours, snow on it
    f.block('hull', [0, 3.97, 0], [7.6, 0.14, 4.4], FLAT, { bevel: 0.03, tone: WHITE });
    for (let i = -3; i <= 3; i++) f.plank('hull', [i, 3.897, -2.15], [i, 3.897, 2.15], 0.03, 0.01, { n: [0, -1, 0], tone: 0.7 });
    f.within([0, 0, 2.02], FLAT, () => band(f, 7.8, 4.22, 0.62, [top, low], name, { badge, size: 0.62 }));
    f.within([0, 0, -2.02], [0, Math.PI, 0], () => band(f, 7.8, 4.22, 0.62, [top, low], name, { badge, size: 0.62 }));
    for (const k of [-1, 1]) f.within([k * 3.7, 0, 0], [0, (k * Math.PI) / 2, 0], () => band(f, 4.2, 4.22, 0.62, [top, low], name, { text: false }));
    f.mantle([0, 4.04, 0], 7.4, 4.0, 0.8, FLAT, { nu: 30, nv: 20, sharp: 12, over: 0.04, tone: [1, 1, 1] });
    for (const k of [-1, 1]) f.mantle([0, 4.58, k * 2.13], 7.8, 0.24, 0.13, FLAT, { nu: 36, nv: 5, sharp: 4, over: 0.03, tone: [1, 1, 1] });
    f.icicles([-3.8, 3.86, 2.25], [3.8, 3.86, 2.25], 26, 0.7);
    tubes(f, [-1.7, 3.85, 0], [Math.PI / 2, 0, 0], 1.6, { colour: 'tube', power: 7, reach: 11, glow: 0.7 });
    tubes(f, [1.7, 3.85, 0], [Math.PI / 2, 0, jit(0.02)], 1.6, { dead: true });
    drift(f, [2.6, -0.04, 1.2], 2.6, 1.4, 0.4, 0.3);
    drift(f, [-3.2, -0.04, -0.9], 2.4, 1.3, 0.35, -0.4);
  });
  // stores under covers beside the house, a handcart, more water
  covered(f, [-6.4, -0.02, 2.2], 0.1, [1.35, 1.1, 1.15]);
  covered(f, [-6.5, -0.02, 0.4], -0.06, [1.35, 1.1, 0.85], [0.18, 0.34, 0.62]);
  handcart(f, [-6.2, -0.02, 4.2], 0.5);
  for (const [x, zz, i] of [[6.6, 2.9, 0], [6.62, 3.55, 1], [6.55, 4.2, 2], [6.6, 4.85, 3]]) drumOf(f, [x, -0.02, zz], i, { tone: i === 2 ? [0.7, 0.3, 0.22] : [0.3, 0.46, 0.74] });
}

// a room nobody is to open: boards across its door, and what was pushed against it
function shutUp(f, x) {
  door(f, [x, 0.05, 0.08], 0, 0.9, 2.05, 'normal', { kind: 'wood', tone: [0.72, 0.58, 0.48], step: false });
  for (const [y, t] of [[0.62, 0.13], [1.12, -0.1], [1.66, 0.08]]) f.plank('wood', [x - 0.66, y, 0.24], [x + 0.66, y + t, 0.24], 0.17, 0.03, { n: [0, 0, 1], snap: 0.12, tone: tint(GREY, 1.1) });
}
// the low fence along the inn's front, open for cars and for the way to the entrance
const MOTEL_FENCES = [[[[-11.6, 13], [-5.8, 13.9]], 'wire', 'normal'], [[[-1, 14], [6, 14]], 'wire', 'snowed'], [[[9.4, 14], [12.8, 12.4]], 'wire', 'crooked']];
const NUMBERS = ['一', '二', '三', '四'];
// the way of boards from its entrance up to the road, in its own metres
export const INN_WAY = [[motelDoor(MOTEL.rooms), MOTEL.d / 2 + 1.95], [motelDoor(MOTEL.rooms) - 0.4, MOTEL.d / 2 + 8], [motelDoor(MOTEL.rooms) - 0.9, MOTEL.d / 2 + 11.5], [motelDoor(MOTEL.rooms) - 1.7, MOTEL.d / 2 + 16.8]];
// an inn: rooms in a row under one long roof, each with its own sliding door on a covered walk of boards, the entrance at the end behind its curtain, a tall lit sign out by the road
export function motel(f, g = () => 0) {
  const { jit } = f;
  for (const q of MOTEL_FENCES) fence(f, ...q, g);
  const W = MOTEL.rooms * MOTEL.unit + MOTEL.office;
  const { d: D, h: H } = MOTEL;
  const [X, Z] = [W / 2, D / 2];
  const WALK = 1.7;
  const rise = 1.75;
  const doors = Array.from({ length: MOTEL.rooms }, (_, i) => motelDoor(i));
  const office = X - MOTEL.office / 2;
  const desk = motelDoor(MOTEL.rooms);
  const shut = (i) => MOTEL.blocked.includes(i + 1);
  base(f, W, D, [...doors, desk].map((x) => [x, 1]).sort((p, q) => p[0] - q[0]), 0.3);
  core(f, 'void', [0, 0, 0], [W - 0.2, H, D - 0.2], [...doors.filter((_, i) => !shut(i)), desk].map((x) => [x, 1.02, 2.15]));
  const holes = [...doors.flatMap((x) => [[x, 1, 0, 2.2], [x + 2.25, 1.6, 0.92, 2.1]]), [desk, 1, 0, 2.2], [office + 0.85, 1.9, 0.72, 2.1]];
  f.within([0, 0, Z], FLAT, () => {
    faced(f, 'plaster', W, () => H, holes, { from: 0.2, tone: LIME });
    uprights(f, W, () => 0.88, holes, { from: 0.1, tone: [0.95, 0.88, 0.82], z: 0.045 });
    timbers(f, W, H, holes, { from: 0.88, rails: [0.9, 2.28], every: 1.2 });
    doors.forEach((x, i) => {
      if (shut(i)) shutUp(f, x);
      else door(f, [x, 0.05, 0.08], 0, 0.9, 2.05, 'normal', { kind: 'wood', leaf: 'wood', paint: 1, step: false });
      f.within([x + 0.74, 1.62, 0.1], FLAT, () => plaque(f, NUMBERS[i], 0.2, 0.3, { down: true, thick: 0.025, back: false, frame: false, snow: 0, tone: [0.95, 0.8, 0.58] }));
      windowed(f, [x + 2.25, 1.51, 0.08], 0, 1.44, 1.02, { lit: !shut(i), kind: 'wood', colour: `window${i + 1}`, hooded: false, boarded: false });
      if (!shut(i)) f.mark('window', [x + 2.25, 1.3, 0.8], { colour: 'window', door: i + 1 });
      else for (const [y, t] of [[1.24, 0.1], [1.66, -0.08]]) f.plank('wood', [x + 1.4, y, 0.2], [x + 3.1, y + t, 0.2], 0.18, 0.03, { n: [0, 0, 1], snap: 0.12, tone: tint(GREY, 1.1) });
      paperLamp(f, [x + 0.74, 2.42, 0.42], { r: 0.13, h: 0.36, text: null, red: false, on: !shut(i), arm: [0, 0, -0.38] });
      if (!shut(i)) f.mark('light', [x + 0.74, 1.9, 0.8], { colour: 'sodium', power: 3.6, reach: 6 });
      if (i % 2 === 0) fanBox(f, x + 2.3, 0.04, 0, 0.06);
    });
    // the entrance: a split curtain over its door, a red lantern, the word that it is open
    door(f, [desk, 0.05, 0.08], 0, 0.9, 2.05, 'normal', { kind: 'wood', leaf: 'wood', paint: [1.1, 0.8, 0.66], step: false });
    noren(f, [desk, 2.14, 0.24], 1.0, 0.5, { text: '雪見', tone: [0.1, 0.16, 0.36] });
    windowed(f, [office + 0.85, 1.41, 0.08], 0, 1.74, 1.24, { lit: true, bars: [4, 2], kind: 'wood', colour: `window${MOTEL.rooms + 1}`, hooded: false });
    f.mark('window', [office + 0.85, 1.3, 0.8], { colour: 'window', door: MOTEL.rooms + 1 });
    paperLamp(f, [desk + 0.82, 2.5, 0.5], { r: 0.24, h: 0.62, text: '旅館' });
    f.within([desk - 0.76, 1.62, 0.09], FLAT, () => kanban(f, '営業中', 0.62, 0.24, { lit: true, deep: 0.05, ink: [0.65, 0.04, 0.03] }));
    // the walk: boards on a stone edge, posts and rail under the eaves
    f.block('concrete', [0, -0.06, WALK / 2 + 0.1], [W + 0.3, 0.16, WALK + 0.2], FLAT, { bevel: 0.03, wear: 0.012 });
    for (let i = 0; i < 8; i++) f.plank('wood', [-X - 0.1, 0.035, 0.16 + i * 0.215], [X + 0.1, 0.035, 0.16 + i * 0.215], 0.208, 0.05, { n: [0, 1, 0], seg: 6, tone: tint([0.95, 0.85, 0.75], 1 + jit(0.1)) });
    for (let i = 0; i <= 8; i++) {
      const x = mix(-X + 0.1, X - 0.1, i / 8);
      f.plank('dark', [x, -0.3, WALK], [x, H - 0.16, WALK], 0.13, 0.13, { n: [0, 0, 1], tone: 1.3 });
      for (const k of [-1, 1]) if (Math.abs(x + k * 0.4) < X) f.plank('dark', [x, H - 0.55, WALK], [x + k * 0.34, H - 0.2, WALK], 0.06, 0.07, { n: [0, 0, 1], tone: 1.3 });
      f.plank('dark', [x, H - 0.1, 0], [x, H - 0.1, WALK + 0.1], 0.09, 0.12, { n: [0, 1, 0], tone: 1.2 });
    }
    f.plank('dark', [-X - 0.1, H - 0.1, WALK], [X + 0.1, H - 0.1, WALK], 0.18, 0.14, { n: [0, 0, 1], tone: 1.3, seg: 6 });
    f.within([desk, H - 0.42, WALK + 0.09], FLAT, () => plaque(f, '雪見旅館', 1.7, 0.4, { thick: 0.05, tone: [0.95, 0.8, 0.58], snow: 0 }));
    // an ice chest, and the drinks machine somebody took a bar to
    f.block('hull', [desk - 1.35, 0.55, 0.42], [0.95, 1, 0.62], FLAT, { bevel: 0.04, tone: WHITE });
    f.block('hull', [desk - 1.35, 1.08, 0.42], [0.99, 0.08, 0.66], FLAT, { bevel: 0.03, tone: 0.8 });
    write(f, '氷', [desk - 1.35, 0.6, 0.735], 0.5, { brush: true, tone: [0.05, 0.2, 0.62] });
    vending(f, [doors[2] + 1.02, 0.06, 0.48], 0.06);
    // snow lies against the rooms nobody opens
    doors.forEach((x, i) => shut(i) && drift(f, [x + 0.2, 0.02, 0.5], 2, 1, 0.42, 0.05));
  });
  const backs = doors.map((x) => [-(x + 1.4), 0.8, 1.35, 2.05]);
  f.within([0, 0, -Z], [0, Math.PI, 0], () => {
    faced(f, 'plaster', W, () => H, backs, { from: 0.8, tone: tint(LIME, 0.9) });
    uprights(f, W, () => 0.88, [], { from: 0.1, tone: GREY, z: 0.045, wide: 0.22 });
    timbers(f, W, H, backs, { from: 0.88, rails: [0.9], every: 1.9 });
    for (const [x] of backs) windowed(f, [x, 1.7, 0.08], 0, 0.66, 0.56, { lit: false, kind: 'paint', boarded: true });
  });
  const a = Math.atan2(rise, Z + WALK + 0.3);
  for (const k of [-1, 1]) f.within([k * X, 0, 0], [0, (k * Math.PI) / 2, 0], () => {
    const line = (u) => H + rise * (1 - Math.abs(u) / (Z + WALK + 0.3));
    faced(f, 'plaster', D, line, [], { from: 0.8, tone: tint(LIME, 0.94) });
    uprights(f, D, () => 0.88, [], { from: 0.1, tone: GREY, z: 0.045, wide: 0.22 });
    timbers(f, D, H, [], { from: 0.88, rails: [0.9, 2.2, H] });
    for (const u of [-2, -1, 0, 1, 2]) f.plank('dark', [u, H, 0.022], [u, line(u) - 0.08, 0.022], 0.1, 0.05, { n: [0, 0, 1], face: true, tone: 1.15 });
    // the ends of the walk's roof, closed in with boards
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const u = s * (Z + 0.1 + i * 0.19); f.plank('dark', [u, H - 0.02, -0.02], [u, line(u) - 0.06, -0.02], 0.186, 0.03, { n: [0, 0, 1], tone: 1.1 }); }
  });
  const L = (Z + WALK + 0.35) / Math.cos(a);
  f.within([0, H + rise + 0.06, 0], FLAT, () => {
    roofDeck(f, W + 1, a, L, 'snowed', { sag: 0.06, tone: ROOFS.blue });
    roofSnow(f, W + 1, a, L, 0.66, { sag: 0.06, over: 0.16 });
    for (const k of [-1, 1]) f.icicles([-X - 0.2, -L * Math.sin(a) - 0.07, k * (L * Math.cos(a) + 0.03)], [X + 0.2, -L * Math.sin(a) - 0.07, k * (L * Math.cos(a) + 0.03)], 62, 0.8);
  });
  // a pipe through the roof over every room you can light a fire in
  doors.forEach((x, i) => {
    if (shut(i)) return;
    const y = H + rise - 0.5;
    f.tube('hull', [[x + 0.2, y, -1.4], [x + 0.2, y + 1.55, -1.4]], 0.09, 14, { tone: [0.62, 0.66, 0.68] });
    f.tube('hull', [[x + 0.2, y + 1.52, -1.4], [x + 0.2, y + 1.56, -1.4], [x + 0.2, y + 1.7, -1.4]], [0.17, 0.17, 0.02], 14, { tone: 0.5 });
    f.mark('flue', [x + 0.2, y + 1.7, -1.4], { door: i + 1 });
  });
  // the sign: two posts, a tall panel, the inn's name down it in lit letters, a leaping carp on top, an arrow of bulbs
  f.within([-X + 2.2, 0, Z + 9], [0, 0.35, 0], () => {
    f.block('concrete', [0, 0.05, 0], [1.1, 0.5, 1.1], FLAT, { bevel: 0.06 });
    for (const k of [-1, 1]) f.block('steel', [k * 0.38, 3.4, 0], [0.16, 6.8, 0.2], FLAT, { bevel: 0.02 });
    f.block('hull', [0, 4.72, 0], [1.3, 4.3, 0.34], FLAT, { bevel: 0.08, tone: [0.07, 0.1, 0.2] });
    f.mantle([0, 6.88, 0.02], 1.24, 0.3, 0.2, FLAT, { nu: 12, nv: 7, sharp: 4, over: 0.03, tone: [1, 1, 1] });
    for (const s of [0, Math.PI]) f.within(FLAT, [0, s, 0], () => {
      for (const [p, q] of [[[-0.58, 2.66], [-0.58, 6.78]], [[0.58, 2.66], [0.58, 6.78]], [[-0.58, 6.78], [0.58, 6.78]], [[-0.58, 2.66], [0.58, 2.66]]]) f.tube('glow:red', [[...p, 0.19], [...q, 0.19]], 0.014, 6);
      write(f, '雪見旅館', [0, 4.96, 0.18], 0.8, { down: true, lit: true, tone: [2, 0.42, 0.2], gap: 1.06 });
      write(f, '♨', [0, 2.99, 0.18], 0.5, { lit: true, tone: [1.6, 1.2, 0.5] });
      fish(f, [0, 7.62, 0.12], 1.9);
      const n = 13;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const side = s ? -1 : 1;
        const p = t < 0.6 ? [side * 0.98, 6.6 - t * 5.7, 0.05] : [side * (0.98 - (t - 0.6) * 0.2), 3.18 - (t - 0.6) * 1.9, 0.05];
        f.stone(i % 5 === 3 ? 'glow:dead' : 'glow:sodium', p, [0.09, 0.09, 0.09], FLAT, { round: 1, rough: 0, n: 2 });
      }
      f.within([0, 2.28, 0.12], FLAT, () => kanban(f, '空室', 0.72, 0.3, { lit: true, deep: 0.08, ink: [0.03, 0.3, 0.16] }));
    });
    for (const y of [6.3, 4.9, 3.5]) f.tube('iron', [[0.55, y, 0], [0.98, y, 0]], 0.028, 6);
    f.plank('hull', [0.98, 6.7, 0], [0.98, 3.1, 0], 0.16, 0.07, { n: [0, 0, 1], tone: [1.08, 0.86, 0.5], seg: 2 });
    f.plank('hull', [0.98, 3.14, 0], [0.89, 2.36, 0], 0.16, 0.07, { n: [0, 0, 1], tone: [1.08, 0.86, 0.5] });
    f.mantle([0, 8.36, 0], 2.3, 0.34, 0.2, FLAT, { nu: 12, nv: 6, sharp: 4, over: 0.03 });
    f.mark('light', [0, 5, 1.2], { colour: 'red', power: 12, reach: 13 });
    drift(f, [0.2, -0.04, 0.3], 2.4, 2, 0.5, 0.2);
  });
  // a way of boards from the entrance out to the road
  for (let i = 1; i < INN_WAY.length; i++) duckboards(f, INN_WAY[i - 1], INN_WAY[i], 1.5, g);
  // a low rail of rope and posts beside the climb, a lantern where it leaves the road
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const [x, z] = [mix(INN_WAY[1][0], INN_WAY[3][0], t) + k * 1.05, mix(INN_WAY[1][1], INN_WAY[3][1], t)];
    f.plank('dark', [x, g(x, z) - 0.3, z], [x, g(x, z) + 0.85, z], 0.09, 0.09, { n: [0, 0, 1], tone: 1.2 });
    dab(f, [x, g(x, z) + 0.86, z], 0.12, 0.12, 0.05);
    if (i) { const [a, b] = [mix(INN_WAY[1][0], INN_WAY[3][0], t - 1 / 3) + k * 1.05, mix(INN_WAY[1][1], INN_WAY[3][1], t - 1 / 3)]; wire(f, [a, g(a, b) + 0.74, b], [x, g(x, z) + 0.74, z], 0.14, 0.018, 'ochre'); }
  }
  for (const [x, z] of [[-4.4, Z + 4.4], [3.4, Z + 5]]) drift(f, [x, -0.05, z], 3, 1.6, 0.3, 0.3);
  drift(f, [-X - 0.8, -0.05, -0.4], 6, 2.6, 0.95, Math.PI / 2);
  drift(f, [X + 0.8, -0.05, 0.6], 5.4, 2.4, 0.8, Math.PI / 2);
  drift(f, [-3, -0.05, -Z - 0.9], 13, 2.8, 1.05, 0.02);
  drift(f, [7, -0.05, -Z - 0.8], 8, 2.4, 0.9, -0.03);
  firewood(f, [X + 0.62, 0, -1.4], Math.PI / 2, 10, 5);
  oilTank(f, -X - 0.42, -1.2, -Math.PI / 2);
  shovel(f, [desk - 0.72, 0.06, Z + 0.32]);
  f.tube('iron', [[office + 0.85, H - 0.1, Z + 0.82], [office + 0.85, H - 0.1, Z - 0.02]], 0.02, 6);
  chain(f, [office + 0.85, H - 0.1, Z + 0.8], [office + 0.85, 2.36, Z + 0.8], 0.02);
  tubes(f, [office + 0.85, 2.34, Z + 0.8], [Math.PI / 2, 0, 0.04], 1.2, { colour: 'tube', power: 4, reach: 7, glow: 0.45 });
}
export const motelSolids = () => {
  const W = MOTEL.rooms * MOTEL.unit + MOTEL.office;
  const [X, Z] = [W / 2, MOTEL.d / 2];
  return [...MOTEL_FENCES.flatMap(fenceWalls), [0, 0, W + 0.2, MOTEL.d + 0.2], ...Array.from({ length: 9 }, (_, i) => [mix(-X + 0.1, X - 0.1, i / 8), Z + 1.7, 0.18, 0.18]), [motelDoor(MOTEL.rooms) - 1.35, Z + 0.42, 1, 0.7], [motelDoor(2) + 1.02, Z + 0.48, 1.05, 0.85], [-X + 2.2, Z + 9, 1.2, 1.2], [-X - 0.42, -1.2, 0.5, 1.2]];
};
