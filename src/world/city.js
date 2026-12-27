// The town centre at the Stacks as its people left it a day ago: whole towers of glass and stone, flats with balconies, brick houses over shops, and what was dropped in the street

import { dab, door, mast } from './works.js';
import { box, busStop, lanternLine, paperLamp } from './street.js';
import { blade, fanBox, kanban, noren } from './yama.js';
import { parked, PAINTS } from './vehicles.js';
import { vending } from './supplies.js';
import { QUARTERS, STREET, KERB, pavedAt } from './cityplan.js';
import { write } from './kanji.js';

const NONE = [0, 0, 0];
const T = Math.PI / 2;
const TAU = Math.PI * 2;
const ring = (r, n, y = 0) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((i / n) * TAU), r * Math.sin((i / n) * TAU) + y, 0]);
const mix = (a, b, t) => a + (b - a) * t;
// how high the street floor and the storeys over it are
const SHOP = 4.4;
const FLOOR = { glass: 3.9, stone: 3.8, flats: 3.1, brick: 3.4, shop: 3.3 };
// where each kind steps in on its way up, [share of its height, by how much]
const STEPS = { glass: [], stone: [[0.62, 0.13], [0.84, 0.15]], flats: [], brick: [], shop: [] };
// how wide one still is at height t, 0..1 up it
export const cityGirth = (style) => (t) => 1 - (STEPS[style] ?? []).reduce((s, [a, b]) => s + (t > a ? b : 0), 0);

const WALLS = {
  glass: { rib: 'armour', tones: [[0.75, 0.82, 0.86], [0.6, 0.66, 0.72], [0.8, 0.78, 0.72]], bay: 3, band: 0.9 },
  stone: { rib: 'slab', tones: [[1.3, 1.26, 1.16], [1.15, 1.12, 1.05], [1.05, 0.94, 0.8]], bay: 2.7, band: 1.35 },
  flats: { rib: 'concrete', tones: [[1.35, 1.3, 1.2], [1.2, 1.25, 1.25], [1.3, 1.12, 1]], bay: 3.3, band: 1.05 },
  brick: { rib: 'plaster', tones: [[1.12, 0.98, 0.8], [0.74, 0.5, 0.38], [1.1, 1.1, 1.06]], bay: 2.5, band: 1.45 },
  shop: { rib: 'hull', tones: [[0.72, 0.8, 0.74], [0.92, 0.8, 0.6], [0.6, 0.7, 0.82], [0.98, 0.94, 0.86]], bay: 2.4, band: 1.35 },
};
// how a building sits on its ground: its floor level with the highest of its street, its walls down past the lowest ground under it
export function footing(ground, x, z, w, d, turn) {
  const at = (a, b) => ground(x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn));
  const row = [-0.5, -0.25, 0, 0.25, 0.5];
  const y = Math.max(...row.map((k) => at(k * w, d / 2 + 0.6))) + KERB + 0.02;
  return { y, low: Math.max(3, y - Math.min(...row.flatMap((a) => row.map((b) => at(a * w, b * d)))) + 1.2), street: (a, out = 0.7) => at(a, d / 2 + out) + (out < 1.9 ? KERB : 0) - y };
}
// what hangs one over another on a house's corner
const STACK = [['歯科', '麻雀'], ['居酒屋', '会計'], ['喫茶', '貸室', '塾'], ['質', '医院'], ['寿司', '酒場', '麺']];

// how high and deep a step is, and how far out the top one reaches
export const STEP = { rise: 0.16, run: 0.3, top: 0.7 };
// how many steps lead down from a floor at 0 before the ground is a step away; low(out) is the ground out metres from the wall
export function flight(low) {
  let n = 0;
  while (n < 14 && (n ? (1 - n) * STEP.rise - low(STEP.top + (n - 1) * STEP.run + 0.1) : -low(0.5)) > 0.21) n++;
  return n;
}
// where each shop of a front w wide begins and ends, and which side its door is on: where the street comes up highest
export const shopsOf = (w, shops) => shops.map((q, i) => { const each = (w - 0.8) / shops.length; return [-w / 2 + 0.52 + i * each, -w / 2 + 0.28 + (i + 1) * each, q]; });
export function doorOf(u0, u1, name = '', street = null) {
  const [a, b] = [u0 + 0.85, u1 - 0.85];
  const lean = street ? street(a) - street(b) : 0;
  return lean > 0.05 || (lean > -0.05 && (name.length + Math.round(u1 - u0)) % 2) ? a : b;
}
// concrete steps from a door at u down to the pavement; low(out) is how the ground lies before it
function stoop(f, u, low) {
  const n = flight(low);
  if (n < 1) return;
  const rise = STEP.rise;
  const down = -Math.min(low(0.5), low(STEP.top + n * STEP.run));
  for (let i = 0; i < n; i++) {
    const [y, out] = [0.02 - i * rise, STEP.top + i * STEP.run - 0.08];
    f.block('concrete', [u, (y - down - 0.3) / 2, 0.08 + out / 2], [1.5 + 0.02 * i, y + down + 0.3, out], NONE, { bevel: 0.02, tone: 1.1 - 0.05 * (i % 2) });
    f.mantle([u + 0.52, y, 0.08 + out - 0.16], 0.4, 0.26, 0.07, NONE, { nu: 5, nv: 4, sharp: 3 });
  }
  if (n > 2) for (const k of [-0.7, 0.7]) { const end = STEP.top + (n - 1) * STEP.run - 0.05; f.tube('steel', [[u + k, -down, end], [u + k, 0.9 - (n - 1) * rise, end], [u + k, 0.92, 0.5], [u + k, 0, 0.5]], 0.022, 7, { tone: 1.3 }); }
}
// a board of tall letters on a steel frame over a roof w wide, lit from below, read from the street
function roofSign(f, text, w, y, z) {
  const long = Math.min(w - 1, [...text].length * 2.3);
  f.within([0, y, z], NONE, () => {
    for (const x of [-0.42, -0.14, 0.14, 0.42]) {
      f.tube('steel', [[x * long, 0, 0], [x * long, 4.4, 0]], 0.06, 6);
      f.tube('steel', [[x * long, 0, -2], [x * long, 3.6, 0]], 0.045, 5);
    }
    for (const v of [1.5, 4.1]) f.tube('steel', [[-long / 2, v, 0], [long / 2, v, 0]], 0.05, 6);
    f.within([0, 2.9, 0.16], NONE, () => kanban(f, text, long, 2.5, { lit: true, ink: [0.62, 0.05, 0.04], size: 0.74, deep: 0.18 }));
    f.mantle([0, 4.16, 0.08], long, 0.24, 0.14, NONE, { nu: 16, nv: 3, sharp: 3 });
    f.mark('lamp', [0, 2.6, 2], { colour: 'porch', power: 10, reach: 14, halo: 0 });
  });
}
// one shop between u0 and u1 on a face turned to +z: a low sill, its glass, a door, a board with its name and an awning
function shop(f, u0, u1, { name = '', tone = 1, lit = false, awning = null, dead = null, street = null } = {}) {
  const { r } = f;
  const w = u1 - u0;
  // its door at the end where the street comes up highest, steps down to the pavement from it
  const at = doorOf(u0, u1, name, street);
  if (street) stoop(f, at, (out) => street(at, out));
  const [a, b] = at < (u0 + u1) / 2 ? [at + 0.65, u1 - 0.14] : [u0 + 0.14, at - 0.65];
  f.block('paint', [(a + b) / 2, 0.3, 0.08], [b - a, 0.6, 0.2], NONE, { bevel: 0.02, tone });
  f.within([0, 0, 0.02], NONE, () => {
    const n = Math.max(1, Math.round((b - a) / 1.7));
    for (let i = 0; i < n; i++) f.pane(lit ? 'window' : 'dead', [[a + ((b - a) * i) / n + 0.05, 0.62], [a + ((b - a) * (i + 1)) / n - 0.05, 0.62], [a + ((b - a) * (i + 1)) / n - 0.05, 2.75], [a + ((b - a) * i) / n + 0.05, 2.75]], 0);
    for (let i = 0; i <= n; i++) f.block('paint', [a + ((b - a) * i) / n, 1.7, 0.05], [0.09, 2.2, 0.12], NONE, { bevel: 0.012, tone });
  });
  f.block('paint', [(u0 + u1) / 2, 2.86, 0.08], [w, 0.2, 0.2], NONE, { bevel: 0.02, tone });
  // what is still set out behind the glass
  f.fine(() => {
    for (const y of [1.05, 1.62]) f.plank('char', [a + 0.12, y, 0.06], [b - 0.12, y, 0.06], 0.03, 0.03, { n: [0, 0, 1], bevel: 0.004 });
    for (let x = a + 0.3; x < b - 0.25; x += 0.24 + 0.3 * r()) {
      const [y, h] = [r() < 0.5 ? 1.065 : 1.635, 0.14 + 0.26 * r()];
      f.block(r() < 0.5 ? 'paint' : 'cloth', [x, y + h / 2, 0.05], [0.1 + 0.12 * r(), h, 0.03], NONE, { bevel: 0.01, tone: [0.4 + 0.5 * r(), 0.3 + 0.3 * r(), 0.25 + 0.25 * r()] });
    }
  });
  door(f, [at, 0.04, 0.03], 0, 1, 2.35, 'normal', { kind: 'paint', tone, shallow: true });
  // its board and its name, lit from within while somebody keeps it
  f.fine(() => f.within([(u0 + u1) / 2, 3.38, 0.2], NONE, () => (name ? kanban(f, name, w - 0.1, 0.74, { lit: lit ? true : false, tone: [[1.05, 1.02, 0.94], [0.12, 0.2, 0.4], [0.62, 0.08, 0.06], [0.98, 0.78, 0.2]][name.length % 4], ink: lit || name.length % 4 === 0 ? [0.55, 0.04, 0.03] : name.length % 4 === 3 ? 0.05 : 1.2, size: 0.66 }) : f.block('hull', [0, 0, -0.05], [w - 0.1, 0.74, 0.1], NONE, { bevel: 0.012, tone }))));
  f.block('hull', [(u0 + u1) / 2, 3.38, 0.05], [w - 0.06, 0.8, 0.08], NONE, { bevel: 0.01, tone: 0.6 });
  if (name && r() < 0.6) f.fine(() => noren(f, [at, 2.42, 0.2], 1.1, 0.5, { tone: [[0.1, 0.16, 0.36], [0.4, 0.06, 0.05], [0.12, 0.26, 0.2]][name.length % 3] }));
  if (awning) {
    const out = 1.25;
    const [ax, bx] = [u0 + 0.12, u1 - 0.12];
    const m = Math.max(4, Math.round((bx - ax) / 0.42));
    for (let i = 0; i < m; i++) f.sheet('cloth', (u, v) => [mix(ax, bx, (i + u) / m), 3 - 0.62 * v - 0.05 * Math.sin(v * Math.PI) - (v > 0.98 ? 0.14 : 0), 0.14 + out * Math.min(1, v * 1.03)], 1, 4, { w: 0.4, d: 1.4, tone: i % 2 ? [1.05, 1, 0.9] : awning });
    for (const u of [ax, bx]) f.tube('iron', [[u, 2.4, 0.12], [u, 2.38, out + 0.1]], 0.018, 5);
    f.mantle([(ax + bx) / 2, 2.74, 0.14 + out * 0.44], bx - ax - 0.06, out * 0.94, 0.16, [0.46, 0, 0], { sharp: 7, over: 0.03, nu: 22, nv: 9, tone: [1, 1, 1] });
  }
  if (r() < 0.4) f.fine(() => f.within([u0 + 0.3, 2.95, 0.5], NONE, () => (f.block('paint', [0, 0, 0], [0.06, 0.6, 0.75], NONE, { bevel: 0.015, tone: [0.7, 0.62, 0.5] }), f.tube('iron', [[0, 0.36, -0.42], [0, 0.36, 0.42]], 0.016, 5))));
}

// a stair down the wall from storey a to b, at u
function escape(f, u, a, b, h) {
  const w = 2.3;
  for (let k = a; k < b; k++) {
    const y = SHOP + k * h;
    f.block('iron', [u, y, 0.62], [w + 0.7, 0.05, 1], NONE, { bevel: 0.008, tone: 1.5 });
    f.mantle([u, y + 0.03, 0.62], w + 0.6, 0.9, 0.08, NONE, { sharp: 4, nu: 8, nv: 4 });
    for (const [x0, x1, z0, z1] of [[-w / 2 - 0.35, w / 2 + 0.35, 1.1, 1.1], [-w / 2 - 0.35, -w / 2 - 0.35, 0.12, 1.1], [w / 2 + 0.35, w / 2 + 0.35, 0.12, 1.1]]) for (const q of [0.5, 1]) f.tube('iron', [[u + x0, y + q, z0], [u + x1, y + q, z1]], 0.016, 4, { tone: 1.5 });
    if (k + 1 < b) for (const z of [0.72, 1.02]) f.plank('iron', [u - (w / 2) * (k % 2 ? -1 : 1), y, z], [u + (w / 2) * (k % 2 ? -1 : 1), y + h, z], 0.14, 0.03, { tone: 1.5, bevel: 0.004 });
  }
}

// a building w × d and h high in its own frame, its foot at y 0 and its street side toward +z; low is how far its walls go down into the ground
export function building(f, { w, d, h, style = 'brick', look = 0, shops = [], lit = 0.05, low = 3, mast = 0, sign = null, climb = false, shy = 0, plain = false, street = null, roof = null, danchi = 0 } = {}) {
  const { r, jit } = f;
  const S = WALLS[style];
  const FL = FLOOR[style];
  const tone = S.tones[look % S.tones.length];
  const n = Math.max(1, Math.round((h - SHOP) / FL));
  const top = SHOP + n * FL;
  const girth = cityGirth(style);
  const far = h > 60;
  const mul = (t, k) => (typeof t === 'number' ? t * k : t.map((v) => v * k));
  const at = (k) => girth((SHOP + k * FL + 0.5) / top);
  // how far its corner piers stand out, not as far as its neighbour's
  const proud = 0.02 + 0.014 * ((f.house = (f.house ?? 0) + 1) % 4);
  // the dark inside
  for (const [a, b] of (STEPS[style].length ? [0, ...STEPS[style].map(([t]) => t), 1] : [0, 1]).slice(0, -1).map((t, i, all) => [t, all[i + 1] ?? 1])) {
    const s = girth(a + 0.01);
    const [y0, y1] = [a ? a * top - FL : -low, b * top];
    f.block('void', [0, (y0 + y1) / 2, 0], [w * s - 0.5, y1 - y0, d * s - 0.5], NONE, { bevel: 0.02 });
  }
  for (let side = 0; side < 4; side++) {
    const [L, O] = side % 2 ? [d, w] : [w, d];
    // the flats' blank ends, their number high up on them
    if (danchi && side % 2) {
      f.within(NONE, [0, side * T, 0], () => {
        for (let k = -1; k < n; k++) {
          const [a, b] = [k < 0 ? -low : SHOP + k * FL, k < 0 ? SHOP : SHOP + (k + 1) * FL];
          f.plank(S.rib, [-L / 2, (a + b) / 2, O / 2 - 0.1], [L / 2, (a + b) / 2, O / 2 - 0.1], b - a, 0.36, { n: [0, 0, 1], face: true, bevel: 0.02, tone: mul(tone, 1 + jit(0.03)) });
        }
        f.fine(() => write(f, `${danchi}号棟`, [0, top - 3, O / 2 + 0.085], 1.7, { tone: [0.05, 0.13, 0.4] }));
        f.tube('leafplastic', [[L / 2 - 0.5, 0, O / 2 + 0.14], [L / 2 - 0.5, top, O / 2 + 0.14]], 0.06, 7, { tone: 0.7 });
      });
      continue;
    }
    f.within(NONE, [0, side * T, 0], () => {
      const m = Math.max(2, Math.round(L / S.bay));
      // the foot of the wall, into the ground
      f.plank(style === 'glass' ? 'slab' : S.rib === 'paint' ? 'concrete' : S.rib, [-L / 2, 0.1 - low / 2, O / 2 - 0.16], [L / 2, 0.1 - low / 2, O / 2 - 0.16], low + 0.3, 0.44, { n: [0, 0, 1], face: true, endA: true, endB: true, bevel: 0.03, tone: mul(tone, 0.8) });
      // the street floor: shops in front, a plain wall with a few openings elsewhere
      const front = side === 0 && shops.length;
      const cuts = Array.from({ length: m }, (_, i) => [-L / 2 + (i * L) / m, -L / 2 + ((i + 1) * L) / m]);
      if (front) {
        const each = (L - 0.8) / shops.length;
        shopsOf(L, shops).forEach(([u0, u1, q]) => f.within([0, 0.06, O / 2 - 0.14], NONE, () => shop(f, u0, u1, { ...q, street: street && ((u, out) => street(u, out) - 0.08) })));
        for (let i = 0; i <= shops.length; i++) f.plank(S.rib, [-L / 2 + 0.4 + i * each, 0, O / 2 - 0.02], [-L / 2 + 0.4 + i * each, SHOP, O / 2 - 0.02], i % shops.length ? 0.34 : 0.7, 0.4, { n: [0, 0, 1], bevel: 0.03, tone });
        f.plank(S.rib, [-L / 2, SHOP - 0.32, O / 2 - 0.04], [L / 2, SHOP - 0.32, O / 2 - 0.04], 0.64, 0.4, { n: [0, 0, 1], face: true, endA: true, endB: true, bevel: 0.03, tone });
      } else {
        for (const [a, b] of cuts) {
          const open = r() < (style === 'glass' ? 1 : 0.55);
          if (open) f.pane('dead', [[a + 0.3, 0.9], [b - 0.3, 0.9], [b - 0.3, 3.3], [a + 0.3, 3.3]], O / 2 - 0.12);
          for (const [y, q] of open ? [[0.45, 0.9], [3.86, 1.1]] : [[SHOP / 2, SHOP]]) f.plank(S.rib, [a, y, O / 2 - 0.1], [b, y, O / 2 - 0.1], q, 0.32, { n: [0, 0, 1], face: true, bevel: 0.02, tone: mul(tone, 0.95 + jit(0.03)) });
        }
        for (let i = 0; i <= m; i++) f.plank(S.rib, [-L / 2 + (i * L) / m, 0, O / 2 - 0.06], [-L / 2 + (i * L) / m, SHOP, O / 2 - 0.06], 0.6, 0.36, { n: [0, 0, 1], face: true, bevel: 0.03, tone });
      }
      for (let k = 0; k < n; k++) {
        const s = at(k);
        const [l, o] = [L * s, O * s];
        const y0 = SHOP + k * FL;
        const bays = Math.max(2, Math.round(l / S.bay));
        // glass the whole way along, and the few windows somebody left a light in
        const [g0, g1] = [y0 + S.band * 0.72, y0 + FL - (style === 'glass' ? 0.12 : 0.42)];
        f.pane('dead', [[-l / 2 + 0.2, g0], [l / 2 - 0.2, g0], [l / 2 - 0.2, g1], [-l / 2 + 0.2, g1]], o / 2 - 0.2);
        for (let i = 0; i < bays; i++) if (r() < lit * (k > n * 0.75 ? 0.5 : 1)) {
          const [a, b] = [-l / 2 + (i * l) / bays + 0.26, -l / 2 + ((i + 1) * l) / bays - 0.26];
          f.pane(plain || shy || r() < 0.75 ? 'window' : 'windowcold', [[a, g0], [b, g0], [b, g1], [a, g1]], o / 2 - 0.17);
        }
        // the window somebody still sits behind
        if (shy && side === 0 && k === Math.min(n - 1, 1 + (shy % 2))) {
          const i = shy % bays;
          const [a, b] = [-l / 2 + (i * l) / bays + 0.26, -l / 2 + ((i + 1) * l) / bays - 0.26];
          f.pane(`window${shy}`, [[a, g0], [b, g0], [b, g1], [a, g1]], o / 2 - 0.16);
        }
        f.plank(S.rib, [-l / 2, y0 + S.band * 0.22, o / 2 - 0.02], [l / 2, y0 + S.band * 0.22, o / 2 - 0.02], S.band, 0.34, { n: [0, 0, 1], face: true, bevel: 0.03, tone: mul(tone, (style === 'glass' ? 0.7 : 1) * (1 + jit(0.03))) });
        if (style !== 'glass') f.plank(S.rib, [-l / 2, y0 + FL - 0.22, o / 2 - 0.04], [l / 2, y0 + FL - 0.22, o / 2 - 0.04], 0.44, 0.28, { n: [0, 0, 1], face: true, bevel: 0.02, tone: mul(tone, 0.96) });
        // sills under the windows of the houses near you
        if (!far && !plain && ['brick', 'shop'].includes(style)) f.plank('slab', [-l / 2 + 0.25, y0 + S.band * 0.72, o / 2 + 0.05], [l / 2 - 0.25, y0 + S.band * 0.72, o / 2 + 0.05], 0.12, 0.36, { n: [0, 0, 1], bevel: 0.02, tone: 1.1 });
        // balconies on the flats' long sides, some with washing still out
        if (style === 'flats' && !(side % 2)) for (let i = 0; i < bays; i += 2) {
          const c = -l / 2 + ((i + 0.5) * l) / bays;
          const wide = l / bays - 0.3;
          const front = [[0.42, 0.5, 0.52], [0.6, 0.44, 0.34]][(k + i) % 2];
          if (plain) {
            f.plank('concrete', [c - wide / 2, y0 + 0.02, o / 2 + 0.6], [c + wide / 2, y0 + 0.02, o / 2 + 0.6], 1.3, 0.16, { bevel: 0.02, tone: mul(tone, 0.95) });
            f.plank('paint', [c - wide / 2, y0 + 0.56, o / 2 + 1.22], [c + wide / 2, y0 + 0.56, o / 2 + 1.22], 0.86, 0.05, { n: [0, 0, 1], bevel: 0.01, tone: front });
            continue;
          }
          f.block('concrete', [c, y0 + 0.02, o / 2 + 0.6], [wide, 0.16, 1.3], NONE, { bevel: 0.02, tone: mul(tone, 0.95) });
          f.block(i % 4 ? 'paint' : 'steel', [c, y0 + 0.56, o / 2 + 1.22], [wide, 0.86, 0.05], NONE, { bevel: 0.01, tone: front });
          for (const q of [-1, 1]) f.block('steel', [c + q * (wide / 2 - 0.03), y0 + 0.56, o / 2 + 0.6], [0.04, 0.86, 1.2], NONE, { bevel: 0.01, tone: 1.2 });
          if (!far) f.mantle([c, y0 + 1.0, o / 2 + 1.22], wide, 0.14, 0.06, NONE, { nu: 6, nv: 3, sharp: 3 });
          if (!far && r() < 0.2) f.fine(() => { for (let q = 0; q < 4; q++) f.block('cloth', [c - wide / 2 + 0.4 + q * 0.5, y0 + 1.5, o / 2 + 0.75], [0.36, 0.6, 0.015], [jit(0.1), 0, jit(0.06)], { bevel: 0.004, tone: [[1.1, 1, 0.9], [0.5, 0.2, 0.2], [0.3, 0.4, 0.6], [0.8, 0.8, 0.75]][q] }); f.tube('iron', [[c - wide / 2, y0 + 1.82, o / 2 - 0.05], [c - wide / 2, y0 + 1.82, o / 2 + 0.75], [c + wide / 2, y0 + 1.82, o / 2 + 0.75], [c + wide / 2, y0 + 1.82, o / 2 - 0.05]], 0.008, 4); });
        }
      }
      // piers from the street floor to the crown, each stretch as far in as its storeys
      for (const [a, b] of [0, ...STEPS[style].map(([t]) => t)].map((t, i, all) => [t, all[i + 1] ?? 1])) {
        const s = girth(a + 0.01);
        const [l, o] = [L * s, O * s];
        const [y0, y1] = [a ? Math.floor((a * top - SHOP) / FL) * FL + SHOP : SHOP - 0.3, b === 1 ? top + 0.2 : Math.floor((b * top - SHOP) / FL) * FL + SHOP];
        const bays = Math.max(2, Math.round(l / S.bay));
        for (let i = 0; i <= bays; i++) {
          const big = i === 0 || i === bays;
          if (style === 'flats' && !big && i % 2) continue;
          const wide = big ? 0.8 : { glass: 0.13, stone: 0.62, flats: 0.34, brick: 0.66, shop: 0.62 }[style];
          f.plank(style === 'glass' && !big ? 'steel' : S.rib, [-l / 2 + (i * l) / bays, y0, o / 2 + (big ? proud : 0)], [-l / 2 + (i * l) / bays, y1, o / 2 + (big ? proud : 0)], wide, big ? 0.5 : 0.4, { n: [0, 0, 1], face: true, bevel: 0.03, tone: style === 'glass' && !big ? 1.4 : tone });
        }
        // the ledge where it steps in
        if (b < 1) f.within([0, y1, 0], NONE, () => (f.block(S.rib, [0, 0.1, o / 2 - 0.8], [l + 0.5, 0.6, 2.2], NONE, { bevel: 0.05, tone }), f.mantle([0, 0.42, o / 2 - 0.9], l, 2, 0.45, NONE, { nu: 12, nv: 5, sharp: 4 })));
      }
    });
  }
  // the crown: a cornice, a parapet and the roof under snow
  const s = girth(0.99);
  const [W, D] = [w * s, d * s];
  const wide = { glass: 0.2, stone: 0.7, flats: 0.3, brick: 0.7, shop: 0.6 }[style];
  f.block(S.rib === 'paint' ? 'paint' : S.rib, [0, top + 0.18, 0], [W + wide, 0.42, D + wide], NONE, { bevel: 0.05, tone: mul(tone, 1.05) });
  for (const [side, L, O] of [[0, W, D], [1, D, W], [2, W, D], [3, D, W]]) f.within([0, top + 0.3, 0], [0, side * T, 0], () => (f.block(S.rib, [0, 0.5, O / 2 - 0.16], [L, 1, 0.28], NONE, { bevel: 0.03, tone }), f.mantle([0, 1.0, O / 2 - 0.16], L + 0.1, 0.4, 0.16, NONE, { nu: plain ? 8 : Math.max(6, Math.round(L)), nv: 3, sharp: 4 })));
  f.mantle([0, top + 0.4, 0], W - 0.6, D - 0.6, 0.5, NONE, { nu: 14, nv: 12, sharp: 9, over: 0 });
  // the lift's house, coolers, a tank and an aerial
  const [hx, hz] = [jit(W * 0.2), -D * 0.16];
  f.block(S.rib, [hx, top + 1.7, hz], [Math.min(5, W * 0.32), 2.7, Math.min(4.4, D * 0.34)], NONE, { bevel: 0.05, tone: mul(tone, 0.85) });
  f.mantle([hx, top + 3.05, hz], Math.min(5, W * 0.32), Math.min(4.4, D * 0.34), 0.35, NONE, { nu: 8, nv: 8, sharp: 5 });
  for (let i = 0; i < 3; i++) f.block('hull', [-W * 0.3 + i * 1.7, top + 0.9, D * 0.24], [1.3, 1.1, 1.1], [0, jit(0.06), 0], { bevel: 0.05, tone: 0.8 });
  if (['brick', 'shop'].includes(style) && r() < 0.6) f.within([W * 0.27, top + 0.4, -D * 0.2], NONE, () => {
    for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) f.tube('steel', [[a, 0, b], [a * 0.9, 1.7, b * 0.9]], 0.05, 5);
    // a tank of white panels, a ladder up it
    f.block('hull', [0, 2.7, 0], [2.1, 2, 2.1], NONE, { bevel: 0.04, tone: [1.05, 1.06, 1] });
    for (const a of [0, 1, 2, 3]) f.within([0, 2.7, 0], [0, a * T, 0], () => { for (const q of [-0.5, 0, 0.5]) (f.plank('hull', [q * 1.04, -1, 1.055], [q * 1.04, 1, 1.055], 0.04, 0.02, { n: [0, 0, 1], tone: 0.8 }), f.plank('hull', [-1.04, q, 1.055], [1.04, q, 1.055], 0.04, 0.02, { n: [0, 0, 1], tone: 0.8 })); });
    for (const k of [-0.2, 0.2]) f.tube('steel', [[1.14, 0, k], [1.14, 3.8, k]], 0.02, 5, { tone: 1.4 });
    f.mantle([0, 3.7, 0], 2.2, 2.2, 0.7, NONE, { nu: 10, nv: 10, sharp: 2 });
  });
  if (mast) {
    f.tube('steel', [[hx, top + 3, hz], [hx, top + 3 + mast * 0.5, hz], [hx, top + 3 + mast, hz]], [0.4, 0.2, 0.04], 6);
    for (let i = 1; i < 5; i++) f.tube('steel', [[hx - 1.1 + 0.16 * i, top + 3 + (mast * i) / 6, hz], [hx + 1.1 - 0.16 * i, top + 3 + (mast * i) / 6, hz]], 0.05, 4);
    f.stone('glow:red', [hx, top + 3 + mast, hz], [0.5, 0.6, 0.5], NONE, { round: 1, rough: 0, n: 3 });
    f.mark('lamp', [hx, top + 3 + mast, hz], { colour: 'red', power: 6, reach: 14, halo: 3.4 });
  }
  if (roof) roofSign(f, roof, w, top + 0.4, d / 2 - 1.6);
  if (climb) f.within([0, 0, 0], [0, -T, 0], () => f.within([0, 0, w / 2], NONE, () => escape(f, 0, 0, n, FL)));
  // boards hung out over the street one above another, the nearest houses' coolers on their walls
  if (shops.length && !far) f.fine(() => {
    const words = STACK[(look + shops.length * 3 + Math.round(w)) % STACK.length];
    words.forEach((q, i) => blade(f, [w / 2 - 0.45, SHOP + 1.2 + i * 1.75, d / 2 + 0.12], q, { w: 0.62, h: 1.62, lit: lit > 0 && i % 2 === 0, tone: [[1.05, 1.02, 0.95], [0.95, 0.75, 0.16], [0.14, 0.26, 0.5]][(i + look) % 3], ink: i % 2 === 0 ? [0.55, 0.04, 0.03] : (i + look) % 3 === 2 ? 1.2 : 0.05 }));
    for (let k = 0; k < Math.min(n, 4); k++) if (r() < 0.6) f.within([-w / 2 + 0.75 + 0.2 * r(), SHOP + k * FL + S.band * 0.3 - 0.36, d / 2 + 0.12], NONE, () => fanBox(f, 0, 0, 0, 0, true));
  });
  // the inn's name down its corner
  if (sign) f.within([w / 2 - 0.5, 0, d / 2 + 0.1], NONE, () => {
    const tall = sign.length * 1.15 + 0.5;
    const y = SHOP + 1.2 + tall / 2 + 5;
    f.fine(() => blade(f, [0, y, 0], sign, { w: 1.15, h: tall, lit: true, ink: [0.5, 0.03, 0.03] }));
    f.mark('lamp', [0.4, y, 0.9], { colour: 'red', power: 7, reach: 12, halo: 1.6 });
  });
  return { top };
}

// a bicycle leaning at p
export function bicycle(f, p, ry, tone, snow = true) {
  f.within(p, [0, ry, 0], () => f.within(NONE, [0.16, 0, 0], () => {
    for (const x of [-0.52, 0.52]) f.within([x, 0.34, 0], NONE, () => {
      f.tube('rubber', ring(0.33, 16), 0.018, 5, { cap: false });
      for (let i = 0; i < 4; i++) f.tube('steel', [ring(0.32, 8)[i], ring(0.32, 8)[i + 4]], 0.004, 3, { cap: false, tone: 1.5 });
    });
    for (const [a, b] of [[[-0.52, 0.34], [-0.08, 0.3]], [[-0.08, 0.3], [-0.2, 0.86]], [[-0.52, 0.34], [-0.18, 0.78]], [[-0.08, 0.3], [0.38, 0.78]], [[-0.18, 0.78], [0.38, 0.82]], [[0.52, 0.34], [0.36, 0.92]]]) f.tube('paint', [[...a, 0], [...b, 0]], 0.017, 6, { tone });
    f.tube('steel', [[0.36, 0.92, 0], [0.34, 1, 0]], 0.014, 5);
    f.tube('steel', [[0.26, 1.02, 0.24], [0.36, 1, 0.1], [0.36, 1, -0.1], [0.26, 1.02, -0.24]], 0.013, 5);
    f.block('rubber', [-0.21, 0.9, 0], [0.25, 0.06, 0.13], NONE, { bevel: 0.025 });
    if (snow) dab(f, [-0.21, 0.93, 0], 0.24, 0.12, 0.05);
  }));
}

// a bench of slats on iron legs
export function bench(f) {
    for (const x of [-0.75, 0.75]) f.tube('iron', [[x, 0, 0.24], [x, 0.42, 0.24], [x, 0.44, -0.16], [x, 0.9, -0.28]], 0.026, 6);
    for (const x of [-0.75, 0.75]) f.tube('iron', [[x, 0, -0.2], [x, 0.44, -0.16]], 0.026, 6);
    for (let i = 0; i < 4; i++) f.plank('wood', [-0.94, 0.46, 0.22 - i * 0.12], [0.94, 0.46, 0.22 - i * 0.12], 0.1, 0.035, { tone: 0.8 });
    for (let i = 0; i < 2; i++) f.plank('wood', [-0.94, 0.66 + i * 0.16, -0.21 - i * 0.04], [0.94, 0.66 + i * 0.16, -0.21 - i * 0.04], 0.11, 0.03, { n: [0, 0.2, 1], tone: 0.8 });
    f.mantle([0, 0.48, 0.03], 1.86, 0.42, 0.13, NONE, { nu: 14, nv: 5, sharp: 3 });
}
// what stands or was left in the streets, each about its own foot
const LEFT = {
  lamp: (f) => mast(f, 0, 0, 0, 'normal', { h: 5.6 }),
  // a stand for papers and tobacco with its shutter half down
  kiosk(f) {
    const tone = [0.16, 0.3, 0.26];
    f.block('concrete', [0, 0, 0], [2.7, 0.24, 2.1], NONE, { bevel: 0.03 });
    for (const [x, w, z, d] of [[0, 2.4, -0.86, 0.08], [-1.16, 0.08, 0, 1.7], [1.16, 0.08, 0, 1.7]]) f.block('paint', [x, 1.25, z], [w, 2.3, d], NONE, { bevel: 0.01, tone });
    f.block('paint', [0, 0.6, 0.82], [2.4, 0.95, 0.1], NONE, { bevel: 0.015, tone });
    f.block('void', [0, 1.55, -0.1], [2.24, 1, 1.4], NONE, { bevel: 0.002 });
    f.block('wood', [0, 1.1, 0.95], [2.44, 0.05, 0.42], NONE, { bevel: 0.01 });
    for (let i = 0; i < 6; i++) f.block('steel', [0, 2.36 - i * 0.075, 0.84], [2.24, 0.07, 0.03], NONE, { bevel: 0.01, tone: 1.2 });
    f.block('paint', [0, 2.5, 0.1], [2.9, 0.16, 2.3], NONE, { bevel: 0.04, tone: 0.8 });
    f.block('paint', [0, 3.12, 0.98], [2.3, 0.36, 0.08], NONE, { bevel: 0.015, tone });
    for (const k of [-1, 1]) f.block('steel', [k * 0.9, 2.8, 0.94], [0.05, 0.6, 0.05], NONE, { bevel: 0.01 });
    f.fine(() => {
      f.within([0, 3.12, 1.024], NONE, () => kanban(f, 'たばこ 新聞', 2.28, 0.34, { deep: 0.02, tone: [0.62, 0.06, 0.05], ink: 1.2, size: 0.7 }));
      for (let i = 0; i < 9; i++) f.block('paint', [-1 + i * 0.25, 1.15 + 0.02 * (i % 3), 0.98], [0.2, 0.05 + 0.03 * (i % 3), 0.28], [0, f.jit(0.2), 0], { bevel: 0.004, tone: [[1.1, 1.05, 0.9], [0.6, 0.2, 0.16], [0.3, 0.4, 0.5]][i % 3] });
    });
    f.mantle([0, 2.58, 0.05], 2.9, 2.3, 0.34, NONE, { sharp: 5, nu: 12, nv: 10 });
  },
  // a public telephone's glass box, its green telephone on the back wall, the receiver hanging by its cord
  phone(f) {
    const tone = [0.62, 0.6, 0.56];
    f.block('concrete', [0, 0, 0], [1, 0.2, 1], NONE, { bevel: 0.02 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.block('hull', [a * 0.42, 1.2, b * 0.42], [0.07, 2.3, 0.07], NONE, { bevel: 0.01, tone });
    for (const [ry, back] of [[0, 0], [T, 0], [-T, 0], [Math.PI, 1]]) f.within(NONE, [0, ry, 0], () => {
      f.within([0, 1.18, 0.42], NONE, () => f.slab('glasspane', [[-0.39, -1.02], [0.39, -1.02], [0.39, 1.02], [-0.39, 1.02]], 0.006, { tone: 1, spread: 0 }));
      for (const y of [0.14, 0.95, 2.2]) f.block('hull', [0, y, 0.42], [0.78, y === 0.95 ? 0.05 : 0.09, 0.045], NONE, { bevel: 0.006, tone });
      f.fine(() => f.within([0, 2.38, 0.452], NONE, () => kanban(f, '公衆電話', 0.9, 0.2, { lit: 'porch', deep: 0.02, ink: [0.03, 0.3, 0.12], size: 0.72 })));
      if (!back) return;
      f.block('hull', [0, 1.0, 0.24], [0.62, 0.05, 0.3], NONE, { bevel: 0.01, tone });
    });
    f.within([0, 1.03, -0.26], NONE, () => {
      f.block('hull', [0, 0.23, 0], [0.36, 0.44, 0.2], [-0.12, 0, 0], { bevel: 0.03, tone: [0.16, 0.62, 0.3] });
      f.block('void', [0.06, 0.38, 0.09], [0.14, 0.05, 0.03], [-0.12, 0, 0], { bevel: 0.004 });
      for (let i = 0; i < 12; i++) f.block('hull', [0.01 + (i % 3) * 0.05, 0.28 - Math.floor(i / 3) * 0.045, 0.112 - 0.005 * Math.floor(i / 3)], [0.036, 0.03, 0.014], [-0.12, 0, 0], { bevel: 0.004, tone: 1.1 });
      f.tube('rubber', [[-0.12, 0.05, 0.09], [-0.15, -0.2, 0.2], [-0.12, -0.42, 0.22], [-0.1, -0.5, 0.2]], 0.008, 5, { cap: false });
      f.tube('hull', [[-0.1, -0.48, 0.2], [-0.09, -0.52, 0.23], [-0.09, -0.66, 0.23], [-0.1, -0.7, 0.2]], [0.03, 0.02, 0.02, 0.03], 8, { tone: [0.16, 0.62, 0.3] });
    });
    f.block('hull', [0, 2.52, 0], [1, 0.08, 1], NONE, { bevel: 0.02, tone });
    f.mantle([0, 2.56, 0], 0.96, 0.96, 0.24, NONE, { nu: 8, nv: 8, sharp: 2.8 });
    f.mark('lamp', [0, 2.3, 0.6], { colour: 'porch', power: 5, reach: 7, halo: 0.7 });
  },
  // a pole with three lamps one over another, a hood over each, and the little lamps for those on foot
  signal(f) {
    const lamp = (y, colour, on) => {
      f.within([0, y, 0.12], NONE, () => {
        f.tube(on ? `glow:${colour}` : 'glasspane', [[0, 0, -0.01], [0, 0, 0.012]], 0.115, 18, { tone: 1 });
        f.sheet('hull', (u, v) => { const a = Math.PI * (0.06 + 0.88 * u); return [0.14 * Math.cos(a), 0.14 * Math.sin(a), v * (0.1 + 0.12 * Math.sin(a))]; }, 12, 2, { w: 0.4, d: 0.2, tone: 0.5, both: true });
      });
      if (on) f.mark('lamp', [0, y, 0.5], { colour, power: 5, reach: 9, halo: 0.7 });
    };
    f.tube('concrete', [[0, -0.1, 0], [0, 0.12, 0]], 0.3, 14);
    f.tube('hull', [[0, 0, 0], [0, 1, 0], [0, 5.4, 0]], [0.1, 0.09, 0.07], 12, { tone: 0.85 });
    f.tube('hull', [[0, 5.0, 0], [0, 5.3, 0.6], [0, 5.36, 2.6]], [0.05, 0.045, 0.035], 9, { tone: 0.85 });
    f.within([0, 4.86, 2.5], [0, 0, 0], () => {
      for (const back of [0, Math.PI]) f.within(NONE, [0, back, 0], () => {
        f.block('hull', [0, 0, 0.03], [0.36, 1.16, 0.12], NONE, { bevel: 0.05, tone: 0.8 });
        for (const [y, c] of [[0.36, 'red'], [0, 'sodium'], [-0.36, 'green']]) lamp(y, c, c === 'sodium');
      });
      f.mantle([0, 0.58, 0], 0.34, 0.28, 0.16, NONE, { nu: 6, nv: 5, sharp: 3 });
    });
    f.within([0.16, 2.6, 0.06], [0, 0, 0], () => {
      f.block('hull', NONE, [0.26, 0.56, 0.16], NONE, { bevel: 0.03, tone: 0.8 });
      for (const [y, on] of [[0.13, true], [-0.13, false]]) f.block(on ? 'glow:red' : 'void', [0, y, 0.083], [0.2, 0.2, 0.01], NONE, { bevel: 0.003 });
    });
    f.block('hull', [0, 1.15, 0.11], [0.13, 0.2, 0.08], NONE, { bevel: 0.015, tone: [1.1, 0.8, 0.08] });
    f.tube('glow:red', [[0, 1.17, 0.145], [0, 1.17, 0.16]], 0.03, 12);
    f.fine(() => write(f, '夜間点滅', [0, 1.9, 0.1], 0.07, { down: true }));
  },
  // the police box on the corner: one room with a counter, its glass front dark, the red lamp over the door still lit
  koban(f) {
    const tone = [1.16, 1.12, 1.02];
    f.block('concrete', [0, 0.02, 0], [3.1, 0.3, 2.3], NONE, { bevel: 0.02 });
    for (const [x, w, z, d] of [[-1.44, 0.12, 0, 2.1], [1.44, 0.12, 0, 2.1], [0, 3, -1.0, 0.12]]) f.block('plaster', [x, 1.4, z], [w, 2.5, d], NONE, { bevel: 0.015, tone });
    f.block('void', [0, 1.3, -0.1], [2.76, 2.2, 1.6], NONE, { bevel: 0.002 });
    f.block('plaster', [0, 2.5, 1.0], [3, 0.42, 0.12], NONE, { bevel: 0.015, tone });
    f.block('plaster', [-0.98, 0.55, 1.0], [0.9, 0.8, 0.12], NONE, { bevel: 0.015, tone });
    f.within([-0.98, 1.62, 1.0], NONE, () => { f.pane('windowcold', [[-0.42, -0.66], [0.42, -0.66], [0.42, 0.66], [-0.42, 0.66]], 0.02); for (const x of [-0.44, 0, 0.44]) f.block('steel', [x, 0, 0.03], [0.05, 1.34, 0.06], NONE, { bevel: 0.006 }); for (const y of [-0.67, 0.67]) f.block('steel', [0, y, 0.03], [0.92, 0.05, 0.06], NONE, { bevel: 0.006 }); });
    door(f, [0.12, 0.17, 1.0], 0, 0.9, 2.1, 'normal', { kind: 'steel', tone: 1, shallow: true });
    f.block('plaster', [1.02, 1.28, 1.0], [0.8, 2.3, 0.12], NONE, { bevel: 0.015, tone });
    f.fine(() => f.within([1.02, 1.55, 1.07], NONE, () => { f.block('wood', NONE, [0.6, 0.8, 0.03], NONE, { bevel: 0.006 }); for (let i = 0; i < 4; i++) f.block('paint', [(i % 2 ? 1 : -1) * 0.14, i < 2 ? 0.19 : -0.17, 0.02], [0.22, 0.3, 0.004], [0, 0, f.jit(0.03)], { bevel: 0.001, tone: [1.1, 1.06, 0.94] }); }));
    f.block('hull', [0, 2.78, 0], [3.3, 0.14, 2.5], NONE, { bevel: 0.03, tone: [0.2, 0.26, 0.36] });
    f.mantle([0, 2.85, 0], 3.3, 2.5, 0.32, NONE, { nu: 14, nv: 11, sharp: 5 });
    f.fine(() => { f.within([0, 2.5, 1.065], NONE, () => { f.block('leafplastic', NONE, [1.5, 0.34, 0.03], NONE, { bevel: 0.006, tone: [1.2, 1.18, 1.1] }); write(f, '交番', [0, 0, 0.018], 0.26, { gap: 1.7, brush: false, tone: [0.05, 0.08, 0.32] }); }); });
    f.within([1.24, 2.42, 1.3], NONE, () => { f.tube('iron', [[0, 0.1, -0.24], [0, 0.1, 0], [0, 0.02, 0]], 0.02, 6); f.stone('glow:red', [0, -0.08, 0], [0.2, 0.22, 0.2], NONE, { round: 1, rough: 0, n: 5 }); });
    f.mark('lamp', [1.24, 2.3, 1.6], { colour: 'red', power: 9, reach: 10, halo: 0.9 });
  },
  bench(f) { bench(f); },
  vend: (f) => vending(f, NONE, 0, { broken: false, tone: [0.14, 0.24, 0.6], line: [1.1, 1.1, 1.06] }),
  stop: (f) => busStop(f, -1.75, -0.1, 0, 0, '塔ヶ原'),
  // a noodle stall on wheels: its roof, a red lantern, a split curtain, bowls and a pot still out, two stools
  stall(f) {
    const { jit } = f;
    for (const k of [-1, 1]) for (const q of [-1, 1]) f.plank('dark', [k * 1.0, 0.25, q * 0.42], [k * 1.0, 2.15, q * 0.42], 0.07, 0.07, { n: [0, 0, 1], tone: 1.4 });
    box(f, 'wood', [-1.05, 1.05], [0.34, 0.9], [-0.46, 0.3], { bevel: 0.01, tone: [0.9, 0.62, 0.42] });
    f.plank('wood', [-1.12, 0.94, 0.36], [1.12, 0.94, 0.36], 0.44, 0.045, { tone: [1.15, 0.86, 0.6] });
    f.plank('wood', [-1.08, 0.92, -0.14], [1.08, 0.92, -0.14], 0.6, 0.03, { tone: 0.9 });
    for (const k of [-1, 1]) f.within([k * 1.13, 0.34, -0.05], [0, T, 0], () => { f.tube('rubber', ring(0.33, 20), 0.03, 6, { cap: false }); for (let i = 0; i < 4; i++) f.tube('steel', [[0.32 * Math.cos(i * 0.785), 0.32 * Math.sin(i * 0.785), 0], [-0.32 * Math.cos(i * 0.785), -0.32 * Math.sin(i * 0.785), 0]], 0.007, 4, { cap: false, tone: 1.4 }); });
    for (const k of [-1, 1]) f.within([0, 2.3, k * 0.4], [k * 0.36, 0, 0], () => { f.block('hull', NONE, [2.5, 0.035, 0.92], NONE, { bevel: 0.008, tone: [0.5, 0.12, 0.09] }); f.mantle([0, 0.02, 0], 2.46, 0.9, 0.26, NONE, { nu: 14, nv: 8, sharp: 4, over: 0.04 }); });
    f.tube('dark', [[-1.27, 2.45, 0], [1.27, 2.45, 0]], 0.045, 8, { tone: 1.3 });
    f.fine(() => {
      noren(f, [0, 2.12, 0.62], 1.9, 0.46, { text: 'ラーメン', tone: [0.55, 0.06, 0.05] });
      paperLamp(f, [1.02, 2.1, 0.7], { r: 0.17, h: 0.44, text: '麺' });
      f.tube('steel', [[-0.55, 0.94, -0.12], [-0.55, 1.26, -0.12]], 0.2, 18, { tone: 1.6 });
      f.tube('steel', [[-0.55, 1.26, -0.12], [-0.55, 1.3, -0.12], [-0.55, 1.34, -0.12]], [0.205, 0.12, 0.02], 18, { tone: 1.5 });
      for (const [x, z] of [[-0.1, 0.38], [0.42, 0.33], [0.1, -0.2], [0.34, -0.22]]) f.tube('hull', [[x, 0.965, z], [x, 0.98, z], [x, 1.04, z]], [0.04, 0.05, 0.095], 14, { tone: [1.05, 0.96, 0.86] });
      for (let i = 0; i < 5; i++) f.tube('wood', [[0.72 + 0.01 * i, 0.97, 0.36 + jit(0.02)], [0.72 + jit(0.03), 1.2, 0.34 + jit(0.04)]], 0.004, 4, { tone: 1.5 });
      f.tube('hull', [[0.73, 0.965, 0.35], [0.73, 1.08, 0.35]], 0.035, 10, { tone: [0.2, 0.3, 0.5] });
    });
    for (const [x, z] of [[-0.5, 1.0], [0.45, 0.94]]) { f.tube('hull', [[x, 0.46, z], [x, 0.5, z]], 0.16, 16, { tone: [0.65, 0.08, 0.06] }); for (let i = 0; i < 4; i++) f.tube('steel', [[x + 0.1 * Math.cos(i * T), 0.46, z + 0.1 * Math.sin(i * T)], [x + 0.17 * Math.cos(i * T), 0, z + 0.17 * Math.sin(i * T)]], 0.011, 5, { tone: 1.4 }); dab(f, [x, 0.505, z], 0.3, 0.3, 0.09); }
    f.mark('lamp', [0, 1.9, 0.5], { colour: 'lantern', power: 6, reach: 8, halo: 0.6 });
  },
  bicycles(f) {
    bicycle(f, [-0.6, 0, 0], 0.1, [0.5, 0.12, 0.1]);
    bicycle(f, [1.1, 0, 0.16], -0.06, [0.14, 0.26, 0.36]);
  },
  // luggage set down by the stop and never taken on
  cases(f) {
    for (const [x, z, ry, w, h, tone] of [[0, 0, 0.3, 0.68, 0.46, [0.38, 0.22, 0.12]], [0.5, 0.4, -0.5, 0.52, 0.36, [0.14, 0.24, 0.2]], [-0.55, 0.28, 1.1, 0.6, 0.42, [0.44, 0.34, 0.2]]]) f.within([x, 0, z], [0, ry, 0], () => {
      f.block('leafplastic', [0, h / 2, 0], [w, h, 0.2], NONE, { bevel: 0.03, tone });
      for (const k of [-1, 1]) f.block('brass', [k * w * 0.3, h / 2, 0], [0.03, h + 0.012, 0.212], NONE, { bevel: 0.004, tone: 0.7 });
      f.tube('rubber', [[-0.08, h, 0], [-0.07, h + 0.06, 0], [0.07, h + 0.06, 0], [0.08, h, 0]], 0.011, 5);
      dab(f, [0, h, 0], w, 0.18, 0.05);
    });
  },
  // shopping dropped on the pavement
  bags(f) {
    for (const [x, z, ry] of [[0, 0, 0.4], [0.5, 0.35, 2]]) f.within([x, 0, z], [0, ry, 0], () => {
      f.block('cloth', [0, 0.16, 0], [0.3, 0.34, 0.2], [0.1, 0, 0.2], { bevel: 0.04, tone: [0.9, 0.76, 0.5] });
      for (let i = 0; i < 4; i++) f.stone('paint', [0.3 + 0.12 * i, 0.05, f.jit(0.2)], [0.09, 0.09, 0.09], NONE, { round: 1, n: 3, tone: i % 2 ? [0.6, 0.12, 0.08] : [0.75, 0.42, 0.1] });
    });
  },
};
const BULBS = [[[-38.29, 7.1, 67.19], [-28.47, 6.72, 73.31]], [[-44.51, 7.3, 79.93], [-34.49, 6.9, 85.65]]];

// one side of the town about (mx, mz): its houses, and what is in the streets on that side; ground(x, z) is about the same middle
export const quarter = (n, [mx, mz]) => (f, ground) => {
  for (const [x, z, w, d, h, turn, o] of QUARTERS[n]) {
    const { y, low, street } = footing(ground, x - mx, z - mz, w, d, turn);
    f.within([x - mx, y, z - mz], [0, turn, 0], () => building(f, { w, d, h, low, street, ...o }));
  }
  const mine = ([, x, z]) => n < 2 && (n ? x > -20 || (z > 50 && x > -38) : x <= -20 && !(z > 50 && x > -38));
  for (const q of STREET) {
    const [what, x, z, turn, , , more] = q;
    // an iron eye in the wall for each end of the bulb strings
    if (what === 'bulbs' && n < 2) for (const ends of BULBS) {
      const [p, q] = n ? [ends[1], ends[0]] : ends;
      const [dx, dz] = [q[0] - p[0], q[2] - p[2]].map((v) => v / Math.hypot(q[0] - p[0], q[2] - p[2]));
      const [ex, ez] = [p[0] - mx, p[2] - mz];
      const ey = p[1] + ground(ex, ez);
      f.tube('iron', [[ex - 0.7 * dx, ey + 0.02, ez - 0.7 * dz], [ex + 0.04 * dx, ey, ez + 0.04 * dz]], 0.025, 6, { tone: 1.4 });
    }
    if (what === 'bulbs') { if (n === 1) for (const [i, [a, b]] of BULBS.entries()) f.fine(() => lanternLine(f, [a[0] - mx, a[1] + ground(a[0] - mx, a[2] - mz), a[2] - mz], [b[0] - mx, b[1] + ground(b[0] - mx, b[2] - mz), b[2] - mz], 1.1, { gap: 1.2, r: 0.16, from: i })); continue; }
    if (!mine(q)) continue;
    const [a, b] = [x - mx, z - mz];
    if (what === 'taxi') parked(f, 'taxi', a, b, turn, ground, { flat: [] });
    else if (more) parked(f, what, a, b, turn, ground, { ...more, tone: PAINTS[more.tone] });
    else f.within([a, ground(a, b) + KERB * pavedAt(x, z) - (what === 'stall' ? 0.17 : 0), b], [0, turn, 0], () => LEFT[what](f));
  }
};
