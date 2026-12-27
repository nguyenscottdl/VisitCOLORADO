// The manor's pieces, worked out off the page: each room, the house's outside, the grounds, the tunnel and what lives there

import { createForge } from './forge.js';
import { pack, coarser } from './make.js';
import { drape } from './drape.js';
import { BYRE, COACHES, GREENHOUSE, LODGE, PALMS, STABLE, TOMB, groundAt } from './gardenplan.js';
import { sphereOf } from './tiny.js';
import * as tiny from './tiny.js';
import { FACE, ROOMS } from './manorplan.js';
import { manorRoom } from './manorrooms.js';
import { manorHouse } from './manorhouse.js';
import { tunnel, tower, well, lift } from './manortunnel.js';
import { cellar } from './manorcellar.js';
import { land, hedges, trees, tombs, roses, kitchen, palms, byre, court, rose } from './manorgrounds.js';
import { gardens, stable } from './manorgardens.js';
import { cage as mineCage, oilLamp } from './pitcage.js';
import { lever } from './levers.js';
import { FLAT, TAU, doorstop, leaf } from './manorkit.js';
import { HUNG, SIZES } from './manordoors.js';

const RED = [0.4, 0.4, 0.4];
// a rose bush a metre high, near and far; its petals take their colour where it stands
const bush = (n, heads, leaves) => (f) => {
  for (let i = 0; i < n; i++) {
    const [a, h] = [(i / n) * TAU + f.jit(0.4), 0.6 + 0.45 * f.r()];
    const tip = [0.3 * Math.cos(a) * (0.5 + 0.6 * f.r()), h, 0.3 * Math.sin(a) * (0.5 + 0.6 * f.r())];
    const at = (t) => [tip[0] * t ** 0.7 + 0.03 * Math.sin(t * 7 + i), h * t, tip[2] * t ** 0.7 + 0.03 * Math.cos(t * 6 + i)];
    f.tube('bark', [0, 0.35, 0.7, 1].map(at), (t) => 0.016 * (1 - 0.7 * t), heads > 1 ? 5 : 3, { cap: false, tone: 0.55 });
    for (let j = 0; j < leaves; j++) {
      const p = at(0.25 + 0.72 * f.r());
      f.within([p[0] + f.jit(0.05), p[1], p[2] + f.jit(0.05)], [0.4 + f.r(), f.r() * TAU, 0], () => f.sheet('vine', (u, v) => [(u - 0.5) * 0.13 * Math.sin(Math.min(1, v + 0.12) * 2.8), 0.02 * Math.sin(v * 3), v * 0.17], heads > 1 ? 2 : 1, heads > 1 ? 3 : 1, { w: 0.1, d: 0.2, tone: 0.55 + 0.4 * f.r() }));
    }
    if (heads > 1) for (let j = 0; j < heads; j++) { const p = at(1 - 0.16 * j); rose(f, [p[0] + f.jit(0.05 * j), p[1] + 0.03, p[2] + f.jit(0.05 * j)], 0.075 + 0.025 * f.r(), RED); } else f.stone('petal', [tip[0], tip[1] + 0.03, tip[2]], [0.13, 0.12, 0.13], [0, a, 0.3], { n: 1, round: 0.6, rough: 0.2, tone: RED });
  }
};
// a crow with its wings held out flat: its body in one kind, its wings in another
const crow = (f) => {
  const k = [0.055, 0.055, 0.07];
  f.tube('char', [[0, 0.02, -0.17], [0, 0.03, -0.08], [0, 0.035, 0.02], [0, 0.05, 0.11], [0, 0.085, 0.16], [0, 0.09, 0.2]], [0.018, 0.058, 0.074, 0.056, 0.044, 0.024], 9, { tone: k.map((v) => v * 14) });
  f.tube('char', [[0, 0.09, 0.19], [0, 0.088, 0.235], [0, 0.07, 0.272]], [0.02, 0.014, 0.002], 5, { tone: 1.6 });
  for (const s of [-1, 1]) { f.stone('glow:ember', [s * 0.034, 0.1, 0.178], [0.011, 0.013, 0.013], [0, 0, 0], { n: 1, round: 1, rough: 0 }); f.tube('char', [[s * 0.022, -0.01, 0.0], [s * 0.026, -0.075, 0.02]], 0.007, 4, { tone: 1.8 }); f.tube('char', [[s * 0.026, -0.075, -0.015], [s * 0.028, -0.077, 0.055]], 0.006, 4, { tone: 1.8 }); }
  for (let i = 0; i < 5; i++) f.within([0, 0.024, -0.14], [0, (i - 2) * 0.13, 0], () => f.sheet('char', (u, v) => [(u - 0.5) * 0.04 * (1 + 0.6 * v), -0.012 * v, -0.17 * v], 1, 3, { w: 0.1, d: 0.2, tone: 0.8 }));
  for (const s of [-1, 1]) f.sheet('petal', (u, v) => {
    const d = 0.045 + 0.42 * u;
    // the hand's feathers spread like fingers at the end
    const long = (0.2 - 0.05 * u) * (u > 0.55 ? 0.62 + 0.38 * Math.abs(Math.sin(u * 34)) : 1);
    return [s * d, 0.045 + 0.02 * Math.sin(v * 3) * (1 - u), 0.095 - 0.03 * u * u - v * long - 0.1 * Math.max(0, u - 0.6)];
  }, 26, 4, { w: 0.4, d: 0.2, tone: [0.014, 0.014, 0.019], spread: 0.02, flip: s < 0 });
};

// one leaf of a pair w by h, shut, about the middle of its doorway
const thickOf = (w) => (w > 3 ? 0.11 : 0.07);
const leafOf = (f, w, h, k) => leaf(f, { w, h }, k, { turn: 0, z: 0, thick: thickOf(w), lap: k > 0 });

// what each piece is built by; out in the open they are cut into squares
export const MANOR = {
  cage: lift, tunnel, shaft: tower, well, land, court, house: manorHouse, hedges, trees, tombs, roses, kitchen, palms, byre, gardens, stable, cellar,
  // the mine's cage in the stable, the lamp on its hook, and the arm of every lift's lever
  hoist: (f) => mineCage(f, 0.3), hooklamp: (f) => oilLamp(f), lever,
  bush: bush(7, 3, 7), bushfar: bush(5, 1, 5), crow,
  ...Object.fromEntries(ROOMS.map((q) => [q.id, manorRoom(q.id)])),
  // a pair of leaves of every size, side by side
  leaves: (f) => SIZES.forEach(([w, h], i) => f.within([i * 6, 0, 0], FLAT, () => { for (const k of [-1, 1]) leafOf(f, w, h, k); })),
};
const WIDE = { land: 130, house: 38, hedges: 60, trees: 46, tombs: 30, roses: 30, kitchen: 30, palms: 60, byre: 60, court: 80, tunnel: 34, gardens: 62 };
// a bit of the house's front, of what its front hides from the court, or neither
const sideOf = (x, y, z) => (z > 17.5 && y < 23.5 && Math.abs(x) < 59 ? 's' : z < 2.5 && y < 20.5 && Math.abs(x) < 54 ? 'n' : '');

// cuts made pieces into squares of ground, each with its own points; by: sorts them first by which side they are on
export function squares(parts, size, side = () => '') {
  const by = new Map();
  for (const p of parts) {
    const { position: P, index: I } = p;
    const mine = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const [x, y, z] = [0, 1, 2].map((k) => (P[3 * I[t] + k] + P[3 * I[t + 1] + k] + P[3 * I[t + 2] + k]) / 3);
      const key = `${side(x, y, z)}:${Math.floor(x / size)},${Math.floor(z / size)}`;
      const q = mine.get(key) ?? mine.set(key, { ids: new Map(), index: [] }).get(key);
      for (let k = 0; k < 3; k++) { const v = I[t + k]; let to = q.ids.get(v); if (to === undefined) q.ids.set(v, (to = q.ids.size)); q.index.push(to); }
    }
    for (const [key, { ids, index }] of mine) {
      const take = (a, n) => { const out = new Float32Array(ids.size * n); for (const [from, to] of ids) for (let k = 0; k < n; k++) out[to * n + k] = a[from * n + k]; return out; };
      const position = take(P, 3);
      const { center: c, radius } = sphereOf(position);
      const part = { layer: p.layer, kind: p.kind, position, normal: take(p.normal, 3), uv: take(p.uv, 2), ...(p.color && { color: take(p.color, 3) }), ...(p.deep && { deep: take(p.deep, 1), low: take(p.low, 1) }), index: new (ids.size > 65535 ? Uint32Array : Uint16Array)(index), sphere: [c.x, c.y, c.z, radius] };
      (by.get(key) ?? by.set(key, []).get(key)).push(part);
    }
  }
  return { pieces: [...by.values()], sides: [...by.keys()].map((k) => k.split(':')[0]) };
}
// the pieces snow settles on, how far apart its points are there in metres, and the floors under roofs it never drifts in on: [x, z, w, d]
const SNOWED = { house: 0.2, hedges: 0.2, tombs: 0.1, kitchen: 0.14, palms: 0.18, byre: 0.16, court: 0.16, gardens: 0.13, stable: 0.13 };
const UNDER = [
  ...[STABLE, COACHES, GREENHOUSE, PALMS, BYRE, TOMB].map(({ x, z, w, d }) => [x, z, w, d]),
  [(LODGE.x0 + LODGE.x1) / 2, (LODGE.z0 + LODGE.z1) / 2, LODGE.x1 - LODGE.x0, LODGE.z1 - LODGE.z0],
  ...ROOMS.filter((q) => q.y < 2).map((q) => [(q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2, q.x1 - q.x0 + 2, q.z1 - q.z0 + 2]),
  [(FACE.x0 + FACE.x1) / 2, (FACE.z0 + FACE.z1) / 2, FACE.x1 - FACE.x0, FACE.z1 - FACE.z0],
];
function settle(id, parts, marks) {
  const bare = marks.filter((m) => m.name === 'fire' || m.name === 'thaw').map((m) => [m.at[12], m.at[13], m.at[14], m.reach ?? Math.max(0.75, 0.9 * (m.size ?? 1))]);
  const snow = drape(parts, { cell: SNOWED[id], ground: groundAt, seed: Object.keys(MANOR).indexOf(id), bare, rooms: UNDER });
  if (!snow) return [];
  // none on the floor under a roof, whatever fell in
  const P = snow.position;
  const inside = (i) => UNDER.some(([x, z, w, d]) => Math.abs(P[i * 3] - x) < w / 2 - 0.4 && Math.abs(P[i * 3 + 2] - z) < d / 2 - 0.4) && P[i * 3 + 1] < groundAt(P[i * 3], P[i * 3 + 2]) + 2.4;
  const roofed = Uint8Array.from({ length: P.length / 3 }, (_, i) => inside(i));
  const I = [];
  for (let i = 0; i < snow.index.length; i += 3) if (!roofed[snow.index[i]] || !roofed[snow.index[i + 1]] || !roofed[snow.index[i + 2]]) I.push(snow.index[i], snow.index[i + 1], snow.index[i + 2]);
  if (!I.length) return [];
  snow.index = Uint32Array.from(I);
  const { center: c, radius } = sphereOf(snow.position);
  return [{ layer: 'main', kind: 'blanket', ...snow, sphere: [c.x, c.y, c.z, radius] }];
}
// one piece, ready to hand over: { id, pieces: [parts], marks }
export function manorThing(T, id, seed = 1866) {
  // each leaf by itself about its hinge, then the frame of every size about the middle of its sill
  if (id === 'leaves') return { id, pieces: [...SIZES.flatMap(([w, h], i) => [-1, 1].map((k) => { const f = createForge(T, seed + 13 * i + k, { dry: true }); f.within([-k * (w / 2 - HUNG.side), 0, 0], FLAT, () => leafOf(f, w, h, k)); return pack(f).parts; })), ...SIZES.map(([w, h], i) => { const f = createForge(T, seed + 700 + i, { dry: true }); doorstop(f, { w, h }, thickOf(w)); return pack(f).parts; })], marks: [] };
  const f = createForge(T, seed + 97 * Object.keys(MANOR).indexOf(id), { dry: true });
  MANOR[id](f);
  const { parts, marks } = pack(f);
  const wide = id === 'house' || id === 'hedges' || id === 'court' || id === 'stable';
  if (SNOWED[id] && wide) parts.push(...settle(id, parts, marks));
  if (!WIDE[id]) {
    // a room seen through the front door from down the drive
    for (const p of parts) if (p.index.length > 4500 && !p.kind.startsWith('glow:')) {
      p.far = coarser(p, 0.3, true);
      if (p.far) p.mid = p.index;
      else delete p.far;
    }
    return { id, pieces: [parts], sides: [''], marks };
  }
  const cut = squares(parts, WIDE[id], id === 'house' ? sideOf : undefined);
  if (SNOWED[id] && !wide) for (const piece of cut.pieces) piece.push(...settle(id, piece, marks));
  // fewer triangles for further off
  if (id !== 'land' && id !== 'tunnel') for (const p of cut.pieces.flat()) if (p.index.length > 6000 && !p.kind.startsWith('glow:')) {
    const snow = p.kind === 'blanket';
    const [near, off] = snow ? [0.4, 1.1] : p.kind === 'hedge' ? [0.8, 1.7] : id === 'trees' ? [0.2, 0.5] : [0.13, 0.42];
    p.mid = coarser(p, near, !snow && id !== 'trees');
    p.far = coarser(p, off, !snow && id !== 'trees') ?? p.mid;
    if (!p.far) delete p.far;
    if (!p.mid) delete p.mid;
  }
  return { id, ...cut, marks };
}

const FIRST = ['lever', 'cage', 'tunnel', 'shaft', 'well', 'court', 'land', 'house', 'hedges'];
// makes it all in workers, or here if there are none, handing each piece over as it comes: got(made), told how far 0..1; resolves when all are made
export function raiseManor(got, { hands = 4 } = {}) {
  const ids = [...FIRST, ...Object.keys(MANOR).filter((id) => !FIRST.includes(id))];
  const all = ids.length;
  let did = 0;
  return new Promise((done) => {
    const team = [];
    const here = async () => {
      while (ids.length) {
        got(manorThing(tiny, ids.shift()), ++did / all);
        await new Promise((r) => setTimeout(r, 0));
      }
      done();
    };
    try {
      const next = (w) => (ids.length ? w.postMessage(ids.shift()) : (w.terminate(), 0));
      for (let n = Math.max(1, Math.min(hands, (navigator.hardwareConcurrency || 4) - 2)); n > 0; n--) {
        const w = new Worker(new URL('./manor.worker.js', import.meta.url), { type: 'module' });
        team.push(w);
        w.onmessage = ({ data }) => {
          got(data, ++did / all);
          next(w);
          if (did === all) done();
        };
        w.onerror = (e) => { console.warn('manor', e.message); for (const q of team) q.terminate(); here(); };
        next(w);
      }
    } catch {
      here();
    }
  });
}
