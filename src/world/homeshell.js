// The inside of a house, room by room: floors, walls with their doors and windows, ceilings, stairs, and a lamp with its switch in each

import { HALF, LOW, UP, WAYS } from './houseplans.js';
import { LAMPS, SHINE, fusuma, glassDoor, next } from './fitted.js';
import { STAIR, footprint, levelsOf, sunken, wallsIn } from './rooms.js';
import { battenCeiling, clayWall, mats, screens } from './tatami.js';
import { noren } from './yama.js';

const T = Math.PI / 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const tint = (t, k) => (Array.isArray(t) ? t.map((v) => v * k) : t * k);
const front = { n: [0, 0, 1], bevel: 0.004 };
// each kind of room: its floor, its walls, its ceiling and its lamp
const STYLE = {
  entry: ['tiles', 'paper', 'board', 'bulb'], hall: ['boards', 'paper', 'board', 'bulb'], mats: ['mats', 'clay', 'batten', 'pendant'], room: ['boards', 'paper', 'board', 'round'], kitchen: ['vinyl', 'paper', 'board', 'tube'],
  wash: ['vinyl', 'paper', 'board', 'bulb'], bath: ['small', 'tiled', 'board', 'bulb'], loo: ['vinyl', 'halftiled', 'board', 'bulb'], unit: ['small', 'tiled', 'board', 'bulb'], stairs: ['boards', 'paper', 'board', null],
  changing: ['boards', 'dado', 'board', 'tube'], baths: ['small', 'tiled', 'board', 'tube'],
  shop: ['vinyl', 'dado', 'panel', 'tube'], office: ['vinyl', 'dado', 'panel', 'tube'], work: ['slab', 'dado', 'panel', 'tube'], works: ['slab', 'sheds', 'beams', 'tube'], grand: ['boards', 'dado', 'coffer', 'round'], bar: ['boards', 'dado', 'board', 'pendant'], studio: ['carpet', 'felt', 'panel', 'tube'],
};
const WHITE = [1.12, 1.1, 1.02];

// what of [a, b] × [p, q] is left round the holes, as rectangles
export function left(a, b, p, q, holes) {
  const xs = [...new Set([a, b, ...holes.flatMap(([u, , w]) => [u - w / 2, u + w / 2])].filter((v) => v >= a && v <= b))].sort((m, n) => m - n);
  const out = [];
  for (let i = 1; i < xs.length; i++) {
    const m = (xs[i - 1] + xs[i]) / 2;
    let runs = [[p, q]];
    for (const [u, y, w, h] of holes) if (Math.abs(m - u) < w / 2) runs = runs.flatMap(([s, t]) => [[s, Math.min(t, y)], [Math.max(s, y + h), t]].filter(([k, l]) => l - k > 0.004));
    for (const [s, t] of runs) if (xs[i] - xs[i - 1] > 0.004) out.push([xs[i - 1], xs[i], s, t]);
  }
  return out;
}
// a face of wallpaper, paint or tiles, close enough in its points to hold shadow
function face(f, kind, rects, { tone, z = 0, step = 0.34, stripe = 0, z1 = 0.003 }) {
  const seed = f.r() * 40;
  for (const [a, b, p, q] of rects) {
    const [n, m] = [Math.max(1, Math.round((b - a) / step)), Math.max(1, Math.round((q - p) / step))];
    f.sheet(kind, (u, v) => [mix(a, b, u), mix(p, q, v), z + z1 * f.lump(mix(a, b, u) * 5 + seed, mix(p, q, v) * 5)], n, m, { w: b - a, d: q - p, flip: true, spread: 0, tone, shade: (u, v) => 0.93 + 0.12 * f.lump(seed + mix(a, b, u) * 1.7, mix(p, q, v) * 1.7) });
  }
  if (stripe) for (const [a, b, p, q] of rects) for (let x = Math.ceil(a / stripe) * stripe; x < b; x += stripe) if (x - a > 0.02 && b - x > 0.02) f.block(kind, [x, (p + q) / 2, z + 0.0035], [0.012, q - p, 0.002], FLAT, { bevel: 0.0005, spread: 0, tone: tint(tone, 0.86) });
}
// a glaze of tone t for china, whose own colour is a dark green
const glaze = (t, k = 1) => [5.8, 2.55, 2.8].map((v, i) => v * k * t[i] ** 3);
// square tiles over a wall, their joints between them
function tiled(f, rects, size, tone, z = 0) {
  for (const [a, b, p, q] of rects) {
    f.sheet('plaster', (u, v) => [mix(a, b, u), mix(p, q, v), z], Math.max(1, Math.round((b - a) / 0.4)), Math.max(1, Math.round((q - p) / 0.4)), { w: b - a, d: q - p, flip: true, tone: tint(tone, 0.4) });
    const [n, m] = [Math.max(1, Math.round((b - a) / size)), Math.max(1, Math.round((q - p) / size))];
    const [w, h] = [(b - a) / n, (q - p) / m];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) f.sheet('china', (u, v) => [a + (i + 0.5) * w + (u - 0.5) * (w - 0.006), p + (j + 0.5) * h + (v - 0.5) * (h - 0.006), z + 0.006], 1, 1, { w, d: h, flip: true, tone: glaze(tone, 1 + 0.09 * f.r()) });
  }
}
// a floor from x0, z0 to x1, z1 at height y
function ground(f, kind, x0, z0, x1, z1, y, look, wood) {
  const [w, d] = [x1 - x0, z1 - z0];
  const { r, jit } = f;
  if (kind === 'mats') return f.within([0, y, 0], FLAT, () => mats(f, x0, x1, z0, z1, { border: look.mats ?? [0.1, 0.16, 0.12] }));
  if (kind === 'boards') {
    const tone = wood ?? look.wood ?? [0.78, 0.56, 0.38];
    const n = Math.max(2, Math.round(d / 0.12));
    for (let i = 0; i < n; i++) {
      const z = z0 + ((i + 0.5) * d) / n;
      let [x, l] = [x0, 0.5 + 1.3 * r()];
      while (x < x1 - 0.01) {
        const e = x1 - x - l < 0.45 ? x1 : x + l;
        f.plank('wood', [x + 0.0015, y - 0.02, z], [e - 0.0015, y - 0.02, z], d / n - 0.003, 0.04, { face: true, bevel: 0.0025, seg: Math.max(1, Math.round((e - x) / 0.4)), spread: 0, tone: tint(tone, 1 + jit(0.09)) });
        [x, l] = [e, 1.1 + 0.9 * r()];
      }
    }
    return null;
  }
  if (kind === 'slab') return f.sheet('slab', (u, v) => [mix(x0, x1, u), y + 0.003 * f.lump(u * 9, v * 9), mix(z0, z1, v)], Math.round(w / 0.3), Math.round(d / 0.3), { w, d, tone: 1.15, shade: (u, v) => 0.8 + 0.3 * f.lump(u * 6 + 3, v * 6) });
  if (kind === 'carpet') return f.sheet('cloth', (u, v) => [mix(x0, x1, u), y + 0.003, mix(z0, z1, v)], Math.round(w / 0.12), Math.round(d / 0.12), { w, d, tone: [0.36, 0.4, 0.42], shade: () => 0.9 + 0.2 * r() });
  const size = { tiles: 0.3, small: 0.15, vinyl: 0.45 }[kind];
  const [n, m] = [Math.max(1, Math.round(w / size)), Math.max(1, Math.round(d / size))];
  const gap = kind === 'vinyl' ? 0.002 : 0.007;
  f.sheet('plaster', (u, v) => [mix(x0, x1, u), y - 0.004, mix(z0, z1, v)], Math.max(1, Math.round(w / 0.5)), Math.max(1, Math.round(d / 0.5)), { w, d, tone: tint(look.tile, kind === 'vinyl' ? 0.5 : 0.4) });
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const [cx, cz] = [x0 + ((i + 0.5) * w) / n, z0 + ((j + 0.5) * d) / m];
    const t = kind === 'vinyl' ? tint(look.tile, (i + j) % 2 ? 1 : 0.88) : glaze(look.tile, 0.8 + 0.12 * r());
    f.sheet(kind === 'vinyl' ? 'leafplastic' : 'china', (u, v) => [cx + (u - 0.5) * (w / n - gap), y, cz + (v - 0.5) * (d / m - gap)], kind === 'vinyl' ? 2 : 1, kind === 'vinyl' ? 2 : 1, { w: size, d: size, spread: 0.02, tone: t });
  }
  return null;
}
// a ceiling at height h over the same, seen from below
function above(f, kind, x0, z0, x1, z1, h, look) {
  const [w, d] = [x1 - x0, z1 - z0];
  const c = [(x0 + x1) / 2, (z0 + z1) / 2];
  if (kind === 'batten') return f.within([c[0], 0, c[1]], FLAT, () => battenCeiling(f, w, d, h, undefined, false));
  const cover = (kind2, tone, step = 0.5) => f.sheet(kind2, (u, v) => [mix(x0, x1, u), h, mix(z0, z1, v)], Math.max(1, Math.round(w / step)), Math.max(1, Math.round(d / step)), { w, d, flip: true, tone, shade: (u, v) => 0.94 + 0.1 * f.lump(u * 5, v * 5) });
  if (kind === 'beams') {
    cover('wood', [0.62, 0.5, 0.4], 0.4);
    const n = Math.max(2, Math.round(d / 1.1));
    for (let i = 0; i <= n; i++) f.plank('dark', [x0, h - 0.11, mix(z0 + 0.06, z1 - 0.06, i / n)], [x1, h - 0.11, mix(z0 + 0.06, z1 - 0.06, i / n)], 0.12, 0.22, { n: [0, 0, 1], seg: Math.max(2, Math.round(w / 0.7)), tone: 1.6 });
    return null;
  }
  cover('plaster', kind === 'panel' ? [1.02, 1.02, 0.98] : [1.1, 1.06, 0.96]);
  if (kind === 'panel') {
    const [n, m] = [Math.max(1, Math.round(w / 0.9)), Math.max(1, Math.round(d / 0.45))];
    for (let i = 1; i < n; i++) f.block('leafplastic', [mix(x0, x1, i / n), h - 0.002, c[1]], [0.012, 0.004, d], FLAT, { bevel: 0.001, spread: 0, tone: 0.72 });
    for (let j = 1; j < m; j++) f.block('leafplastic', [c[0], h - 0.002, mix(z0, z1, j / m)], [w, 0.004, 0.012], FLAT, { bevel: 0.001, spread: 0, tone: 0.72 });
  }
  // wooden ribs over a hall
  if (kind === 'coffer') {
    const [n, m] = [Math.round(w / 1.7), Math.round(d / 1.7)];
    for (let i = 0; i <= n; i++) f.plank('wood', [mix(x0 + 0.05, x1 - 0.05, i / n), h - 0.06, z0], [mix(x0 + 0.05, x1 - 0.05, i / n), h - 0.06, z1], 0.1, 0.12, { n: [1, 0, 0], seg: 10, tone: tint(look.wood, 0.9) });
    for (let j = 0; j <= m; j++) f.plank('wood', [x0, h - 0.055, mix(z0 + 0.05, z1 - 0.05, j / m)], [x1, h - 0.055, mix(z0 + 0.05, z1 - 0.05, j / m)], 0.1, 0.11, { n: [0, 0, 1], seg: 10, tone: tint(look.wood, 0.9) });
  }
  return null;
}
// where a way's opening is along its wall: [middle, wide, high], the leaves' half included
export const opening = ([x, z, w, kind, o = {}], flat) => {
  const [high, more] = WAYS[kind];
  const u = flat ? x : z;
  return [u + (more * w * (o.side ?? 0)) / 2, w * (1 + more), high];
};

// what stands in a way through an inner wall: its frame, its leaves; drawn along +x with the wall's middle at z = 0
function passage(f, way, R, low, high, [u, wide, h]) {
  const [, , w, kind, o = {}] = way;
  const wood = R.look.trim ?? (R.look.wood ? tint(R.look.wood, 0.92) : [0.86, 0.6, 0.4]);
  const top = Math.min(h, high);
  // two rooms in one: a flat frame of wood where the wall would be
  if (kind === 'whole') {
    f.block('wood', [u, low - 0.012, 0], [wide, 0.034, 2 * HALF + 0.012], FLAT, { bevel: 0.004, tone: wood });
    for (const k of [-1, 1]) f.block('wood', [u + k * (wide / 2 - 0.012), (high + low) / 2, 0], [0.03, high - low + 0.06, 2 * HALF + 0.03], FLAT, { bevel: 0.004, tone: wood });
    return f.block('wood', [u, high + 0.01, 0], [wide, 0.05, 2 * HALF + 0.03], FLAT, { bevel: 0.004, tone: wood });
  }
  // a step up is the beam its floor ends on
  f.block('wood', [u, (kind === 'step' || low < 0 ? low : 0) / 2 - 0.0165, 0], [wide, 0.036 - low, 2 * HALF + 0.05], FLAT, { bevel: 0.006, tone: tint(wood, 1.05) });
  for (const k of [-1, 1]) f.block('wood', [u + k * (wide / 2 + 0.018), (top + low) / 2, 0], [0.05, top - low, 2 * HALF + 0.052], FLAT, { bevel: 0.005, tone: wood });
  f.block('wood', [u, top + 0.022, 0], [wide + 0.086, 0.05, 2 * HALF + 0.056], FLAT, { bevel: 0.005, tone: wood });
  const side = o.side ?? 1;
  const mid = way.mid - u;
  if (kind === 'slide' || kind === 'glass') f.within([u + mid + side * (w - 0.08), low, 0], FLAT, () => {
    // the leaf, slid almost home into its wall
    if (kind === 'glass') return glassDoor(f, [0, (top - low) / 2, 0], w + 0.03, top - low - 0.01, { tone: wood, low: 0.5 });
    f.block('wood', [0, (top - low) / 2, 0], [w + 0.03, top - low - 0.012, 0.034], FLAT, { bevel: 0.004, tone: tint(o.tone ?? [1.02, 0.78, 0.54], 1) });
    return f.block('steel', [-side * (w / 2 - 0.03), 0.95, 0], [0.034, 0.13, 0.042], FLAT, { bevel: 0.006, tone: 0.8 });
  });
  if (kind === 'fusuma') {
    const stripe = R.look.fusuma ?? null;
    const y = (low + top) / 2;
    if (side) for (const [i, z] of [[0, -0.022], [1, 0.022]]) fusuma(f, [way.mid + side * w * (1 - 0.03 * i), y, z], w + 0.02, top - low - 0.008, { stripe, pull: i ? -side : side });
    else for (const k of [-1, 1]) for (const [i, z] of [[0, -0.022], [1, 0.022]]) fusuma(f, [u + k * (0.75 * w - 0.02 * i), y, z], w / 2 + 0.02, top - low - 0.008, { stripe, pull: -k });
  }
  if (kind === 'noren') f.within([u, top - 0.02, HALF + 0.05], FLAT, () => noren(f, FLAT, w * 0.96, 0.62, { text: o.text ?? null, tone: o.tone ?? R.look.noren ?? [0.16, 0.2, 0.42] }));
  // a folding door of milky panes, pushed together at one side
  if (kind === 'bath') for (const [i, a] of [[0, 1.25], [1, -1.25]]) f.within([u - wide / 2 + 0.045 + i * 0.05, low + (top - low) / 2, -0.02], [0, a, 0], () => {
    f.block('leafplastic', [0.13, 0, 0], [0.34, top - low - 0.03, 0.022], FLAT, { bevel: 0.004, tone: [1.05, 1.1, 1.12] });
    for (const y of [-0.62, 0, 0.62]) f.block('brushed', [0.13, y, 0], [0.35, 0.03, 0.028], FLAT, { bevel: 0.004, tone: 0.9 });
  });
}

// the flight of stairs, closed under, its rail along the wall
function flight(f, [, x0, z0, x1, z1], look) {
  const wood = look.wood ?? [0.8, 0.56, 0.37];
  const [a, b] = [z0 + HALF, z1 - HALF];
  const n = 13;
  const [go, up] = [(x1 - HALF - STAIR) / n, UP / n];
  for (let i = 0; i < n; i++) {
    const [x, y] = [STAIR + i * go, i * up];
    f.sheet('paint', (u, v) => [x + 0.012, mix(y, y + up, v), mix(a, b, u)], 3, 1, { w: b - a, d: up, flip: true, tone: [1.0, 0.94, 0.82] });
    f.plank('wood', [x + go / 2, y + up - 0.018, a], [x + go / 2, y + up - 0.018, b], go + 0.036, 0.036, { seg: 3, bevel: 0.008, spread: 0.04, tone: wood });
    f.block('rubber', [x + 0.004, y + up + 0.001, (a + b) / 2], [0.03, 0.006, b - a - 0.06], FLAT, { bevel: 0.002, tone: 2.6 });
  }
  const rail = [[STAIR - 0.1, 0.86, a + 0.055], [x1 - 0.2, UP + 0.72, a + 0.055]];
  f.tube('wood', rail, 0.019, 10, { tone: tint(wood, 1.1) });
  for (const t of [0.05, 0.5, 0.95]) f.tube('brushed', [[mix(rail[0][0], rail[1][0], t), mix(rail[0][1], rail[1][1], t) - 0.015, a], [mix(rail[0][0], rail[1][0], t), mix(rail[0][1], rail[1][1], t) - 0.015, a + 0.055]], 0.007, 6, { tone: 0.9 });
}

// the rolling gate from inside: its slats, its rails and the drum it winds on
function gate(f, [x, w, h], d, R) {
  f.within([x, -LOW, d / 2], [0, Math.PI, 0], () => {
    const n = Math.round(h / 0.085);
    for (let i = 0; i < n; i++) f.block('hull', [0, ((i + 0.5) * h) / n, 0.045], [w, h / n - 0.006, 0.02 + 0.012 * (i % 2)], FLAT, { bevel: 0.006, spread: 0.04, tone: [0.86, 0.9, 0.92] });
    f.block('hull', [0, 0.05, 0.05], [w, 0.1, 0.05], FLAT, { bevel: 0.01, tone: 0.7 });
    for (const k of [-1, 1]) f.block('steel', [k * (w / 2 + 0.03), h / 2, 0.06], [0.09, h, 0.12], FLAT, { bevel: 0.008, tone: 1.2 });
    f.block('hull', [0, h + 0.17, 0.2], [w + 0.2, 0.36, 0.38], FLAT, { bevel: 0.02, tone: [0.8, 0.84, 0.86] });
    chainPull(f, [w / 2 - 0.12, h + 0.02, 0.42], h - 0.9);
  });
}
const chainPull = (f, p, l) => { for (const k of [-1, 1]) f.tube('steel', [p, [p[0] + k * 0.03, p[1] - l * 0.5, p[2]], [p[0], p[1] - l, p[2]]], 0.007, 5, { cap: false, tone: 1.4 }); };

export function houseShell(f, R, { backing, panels, window, inward, curtains }) {
  const [X, Z] = [R.w / 2, R.d / 2];
  const { look } = R;
  const levels = levelsOf(R);
  f.zones = {};
  levels.forEach((L, k) => f.within([0, L.y, 0], FLAT, () => {
    const walls = wallsIn(R, L);
    for (const way of L.ways) way.mid = 0;
    const tall = (r) => Math.min(r[6]?.high ?? look.high ?? 2.42, k ? 2.42 : R.up ? 2.42 : R.h);
    const H = R.up ? (k ? 2.42 : UP) : R.h;
    // the dark behind the outer walls
    const outer = { front: [[0, 0, Z], Math.PI, R.w, -1], back: [[0, 0, -Z], 0, R.w, 1], left: [[-X, 0, 0], T, R.d, -1], right: [[X, 0, 0], -T, R.d, 1] };
    const holesIn = (name, s) => L.windows.filter((q) => q[0] === name).map(([, u, ...q]) => [u * s, ...q]);
    const doorway = k ? [] : [[-R.door, -LOW - 0.2, 1.0, 2.24]];
    for (const [name, [p, ry, W, s]] of Object.entries(outer)) f.within(p, [0, ry, 0], () => backing(f, W, H + (k ? 0 : 0.02), () => H, [...holesIn(name, s), ...(name === 'front' ? doorway : [])]));
    // the ground under it, and the dark over it
    if (!k) f.block('dark', [0, -LOW - 0.14, 0], [R.w + 0.7, 0.2, R.d + 0.7], FLAT, { bevel: 0.002, tone: 0.4 });
    if (k || !R.up) f.block('dark', [0, H + 0.12, 0], [R.w + 0.9, 0.16, R.d + 0.9], FLAT, { bevel: 0.002, tone: 0.4 });
    const roomBy = (x, z) => L.rooms.find(([, x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
    const lowAt = (r) => (!k && r && sunken(R, r) ? -LOW : 0);
    // the inner walls: a dark core between the faces, open at the ways
    for (const [flat, c, a, b, ways] of walls) {
      const at = (u, y, v) => (flat ? [u, y, c + v] : [c + v, y, u]);
      const holes = ways.map((q) => { const o = opening(q, flat); return [o[0], -9, o[1], 9 + o[2]]; });
      for (const [p, q, lo, hi] of left(a, b, -LOW, H, holes)) if (q - p > 0.03) f.block('dark', at((p + q) / 2, (lo + hi) / 2, 0), flat ? [q - p, hi - lo - 0.006, 2 * HALF - 0.012 - 0.004 * k] : [2 * HALF - 0.012 - 0.004 * k, hi - lo - 0.006, q - p], FLAT, { bevel: 0.002, tone: 1.1 });
      for (const way of ways) {
        way.mid = flat ? way[0] : way[1];
        const near = [-0.2, 0.2].map((s) => roomBy(...(flat ? [way[0], c + s] : [c + s, way[1]])));
        const o = opening(way, flat);
        // seen from the side its curtain hangs on: toward the door for ways across the house
        f.within(flat ? [0, 0, c] : [c, 0, 0], [0, flat ? 0 : -T, 0], () => passage(f, way, R, Math.min(...near.map(lowAt)), Math.min(...near.map(tall)) - 0.03, o));
      }
    }
    for (const r of L.rooms) {
      const [name, x0, z0, x1, z1, style, o = {}] = r;
      const [base, wall, lid, lamp] = STYLE[style];
      const inner = (v, end, s) => (Math.abs(Math.abs(v) - end) < 0.02 ? v : v + s * HALF);
      const [a, b, p, q] = [inner(x0, X, 1), inner(x1, X, -1), inner(z0, Z, 1), inner(z1, Z, -1)];
      const y = lowAt(r);
      const stairs = name === 'stairs';
      const h = stairs ? (k ? 2.42 : UP) : tall(r);
      // boards under the upper floor, so nothing below shows between its own
      if (k && !stairs) f.block('dark', [(x0 + x1) / 2, -0.075, (z0 + z1) / 2], [x1 - x0, 0.06, z1 - z0], FLAT, { bevel: 0.002, tone: 0.5 });
      if (!stairs || !k) ground(f, o.floor ?? base, a, p, b, q, y, look, o.wood ? look.wood : null);
      if (!stairs || k) above(f, o.lid ?? lid, a, p, b, q, h, look);
      if (stairs && !k) flight(f, r, look);
      const sides = { back: [[(a + b) / 2, 0, p], 0, b - a, 1, z0, true], front: [[(a + b) / 2, 0, q], Math.PI, b - a, -1, z1, true], left: [[a, 0, (p + q) / 2], T, q - p, -1, x0, false], right: [[b, 0, (p + q) / 2], -T, q - p, 1, x1, false] };
      for (const [side, [at, ry, W, s, line, flat]] of Object.entries(sides)) {
        const mid = flat ? at[0] : at[2];
        const own = Math.abs(Math.abs(line) - (flat ? Z : X)) < 0.02;
        const within = (u, wide) => Math.abs(u - mid) < W / 2 + wide / 2 - 0.02;
        const panes = own ? L.windows.filter(([wn, u, , wide]) => wn === side && within(u, wide)).map(([, u, ...q]) => [(u - mid) * s, ...q]) : [];
        const door = !k && side === 'front' && own && within(R.door, 0.9) ? [[(R.door - mid) * s, y, 1.0, 2.04]] : [];
        const shutter = !k && side === 'front' && own && R.gate && within(R.gate[0], R.gate[1]);
        const ways = own ? [] : L.ways.filter(([wx, wz, w]) => Math.abs((flat ? wz : wx) - line) < 0.02 && within(flat ? wx : wz, w)).map((way) => { const [c, wide, high] = opening(way, flat); return [(c - mid) * s, -9, wide, 9 + high]; });
        const holes = [...panes, ...door, ...ways];
        f.within(at, [0, ry, 0], () => {
          dress(f, o.wall ?? wall, W, y, h, holes, look, panels);
          for (const w of panes) {
            const [u, yy, wide, high] = w;
            if (wall === 'clay') screens(f, w);
            else {
              window(f, w, { tone: tint(WHITE, 0.95), bars: [wide > 2 ? 4 : 2, 1], kind: 'paint' });
              if ((style === 'room' || style === 'kitchen') && !o.bare && W / 2 - Math.abs(u) - wide / 2 > 0.22 && yy + high + 0.2 < h) curtains(f, w, look.curtain ?? [0.86, 0.78, 0.62], 0.42);
            }
          }
          for (const w of door) f.within([0, y, 0], FLAT, () => inward(f, w[0], { leaf: 'wood', ...R }, 'wood', tint(look.trim ?? look.wood ?? [0.86, 0.6, 0.4], 0.95)));
        });
        if (shutter) gate(f, R.gate, R.d, R);
      }
      // its lamp over its middle, or where the plan puts it
      const kind = o.lamp === undefined ? (stairs && k ? null : lamp) : o.lamp;
      if (!kind) continue;
      const many = o.lamps ?? (style === 'grand' || (b - a) * (q - p) > 17 ? (b - a > q - p ? [[-0.25, 0], [0.25, 0]] : [[0, -0.25], [0, 0.25]]) : [[0, 0]]);
      const no = next(f);
      many.forEach(([dx, dz], i) => f.within([(a + b) / 2 + dx * (b - a), 0, (p + q) / 2 + dz * (q - p)], FLAT, () => {
        const place = LAMPS[kind](f, h, no, { along: b - a < q - p, l: Math.min(1.2, 0.72 * Math.max(b - a, q - p)) });
        const [colour, power, reach] = SHINE[kind];
        if (!i || many.length < 3) f.mark('light', place, { colour, power: power * (o.bright ?? 1), reach, lamp: no, what: 'light', zone: name, floor: k });
      }));
      f.zones[`${k}${name}`] = no;
      switchFor(f, R, L, r, [a, b, p, q], y, no, name, o.wall ?? wall);
    }
  }));
}
// the wall of a room as it is papered, tiled or boarded, between its floor and its ceiling
function dress(f, wall, W, y, h, holes, look, panels) {
  const rest = (p, q) => left(-W / 2, W / 2, p, q, holes);
  const skirt = (high, tone) => { for (const [a, b] of left(-W / 2, W / 2, y, y + high, holes)) f.block('wood', [(a + b) / 2, y + high / 2, 0.009], [b - a, high, 0.018], FLAT, { bevel: 0.004, tone }); };
  const crown = (tone) => { for (const [a, b] of left(-W / 2, W / 2, h - 0.05, h, holes)) f.block('wood', [(a + b) / 2, h - 0.02, 0.012], [b - a, 0.04, 0.026], FLAT, { bevel: 0.004, tone }); };
  const wood = look.wood ?? [0.8, 0.58, 0.4];
  if (wall === 'clay') return clayWall(f, W, h, holes, { tone: look.clay ?? tint(look.paper, 0.98), panels, dado: 0.09, wood: 1.5, step: bays(W) });
  if (wall === 'paper') { face(f, 'plaster', rest(y, h), { tone: look.paper }); skirt(0.07, wood); crown(tint(wood, 1.05)); }
  if (wall === 'tiled') { tiled(f, rest(y, h), 0.2, look.tile); }
  if (wall === 'halftiled') { tiled(f, rest(y, y + 1.2), 0.2, look.tile); face(f, 'plaster', rest(y + 1.2, h), { tone: WHITE }); for (const [a, b] of left(-W / 2, W / 2, y + 1.19, y + 1.21, holes)) f.block('china', [(a + b) / 2, y + 1.205, 0.01], [b - a, 0.03, 0.018], FLAT, { bevel: 0.005, tone: tint(look.tile, 1.5) }); }
  if (wall === 'dado') {
    const dado = look.dado ?? tint(wood, 0.9);
    face(f, 'plaster', rest(y + 1.0, h), { tone: look.paper });
    face(f, 'paint', rest(y, y + 1.0), { tone: dado, stripe: 0.3 });
    for (const [a, b] of left(-W / 2, W / 2, y + 0.99, y + 1.01, holes)) f.block('wood', [(a + b) / 2, y + 1.0, 0.014], [b - a, 0.06, 0.028], FLAT, { bevel: 0.005, tone: tint(dado, 0.8) });
    skirt(0.09, tint(dado, 0.6));
    crown(tint(dado, 0.8));
  }
  // bare studs and boards in a garage, painted to the height of a hand
  if (wall === 'sheds') {
    face(f, 'paint', rest(y + 1.4, h), { tone: look.paper, stripe: 0.45 });
    face(f, 'paint', rest(y, y + 1.4), { tone: look.dado, stripe: 0.45 });
    skirt(0.12, [0.3, 0.3, 0.3]);
  }
  // squares of soft board against the echo
  if (wall === 'felt') {
    face(f, 'plaster', rest(y, h), { tone: look.paper });
    const n = Math.max(1, Math.round(W / 0.6));
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
      const [u, v, w, d] = [-W / 2 + ((i + 0.5) * W) / n, y + 0.92 + (j + 0.5) * 0.48, W / n - 0.02, 0.46];
      if (left(u - w / 2, u + w / 2, v - d / 2, v + d / 2, holes).reduce((s, [a, b, p, q]) => s + (b - a) * (q - p), 0) < w * d * 0.98) continue;
      f.block('cloth', [u, v, 0.018], [w, d, 0.034], FLAT, { bevel: 0.01, seg: 2, spread: 0.05, tone: (i + j) % 2 ? tint(look.dado, 1.25) : look.dado });
    }
    skirt(0.09, [0.3, 0.32, 0.32]);
  }
  return null;
}
// how far apart the posts of a clay wall W wide stand
const bays = (W) => Math.max(1.3, W / Math.max(1, Math.round(W / 1.8)));
// tall things a switch would hide behind
const TALL = new Set(['cupboard', 'icebox', 'closet', 'wardrobe', 'bookcase', 'files', 'poboxes', 'tinshelf', 'cabinet', 'rack19', 'lockers', 'pigeon', 'drinkfridge', 'breadrack', 'shelves', 'aisle', 'fridge', 'vending', 'alcove', 'bottleshelf', 'keyrack', 'oven', 'lockbox', 'bunk', 'safe', 'clock', 'getabako', 'toolchest']);
// the switch of a room, on the wall beside a way into it where nothing stands before it
function switchFor(f, R, L, [, x0, z0, x1, z1], [a, b, p, q], y, no, name, wall) {
  // the ways in as [along x?, the wall's line, from, to]
  const gaps = L.y === 0 && z1 > R.d / 2 - 0.02 && R.door > x0 && R.door < x1 ? [[true, z1, R.door - 0.56, R.door + 0.56]] : [];
  for (const way of L.ways) for (const [flat, line, lo, hi] of [[true, z0, x0, x1], [true, z1, x0, x1], [false, x0, z0, z1], [false, x1, z0, z1]]) {
    if (Math.abs((flat ? way[1] : way[0]) - line) > 0.02) continue;
    const [c, w] = opening(way, flat);
    if (c > lo && c < hi) gaps.push([flat, line, c - w / 2 - 0.05, c + w / 2 + 0.05]);
  }
  const inGap = (flat, line, at, room) => gaps.some(([f2, l2, s, t]) => f2 === flat && l2 === line && at > s - room && at < t + room);
  const free = (flat, line, at, tight = false) => {
    const [lo, hi] = flat ? [a, b] : [p, q];
    const edge = tight ? 0.06 : 0.2;
    if (at < lo + edge || at > hi - edge || inGap(flat, line, at, tight ? 0.08 : 0.1)) return null;
    // nor over a post
    const n = wall === 'clay' ? Math.max(1, Math.round((hi - lo) / bays(hi - lo))) : 0;
    if (n && Math.abs(((at - lo) / (hi - lo)) * n - Math.round(((at - lo) / (hi - lo)) * n)) * ((hi - lo) / n) < 0.11) return null;
    const near = flat ? line === z0 : line === x0;
    const plane = flat ? (near ? p : q) : near ? a : b;
    const side = flat ? (near ? 'back' : 'front') : near ? 'left' : 'right';
    if (Math.abs(line) > (flat ? R.d : R.w) / 2 - 0.02 && (L.windows.some(([n, u, , w]) => n === side && Math.abs(u - at) < w / 2 + 0.18) || (side === 'front' && R.gate && Math.abs(R.gate[0] - at) < R.gate[1] / 2 + 0.2))) return null;
    const [px, pz] = flat ? [at, plane] : [plane, at];
    if (L.things.some((it) => { const [cx, cz, wide, deep, turn = 0] = taken(it); const [dx, dz] = [px - cx, pz - cz]; const u = dx * Math.cos(turn) - dz * Math.sin(turn); return (tight && it[0] === 'getabako' ? Math.abs(u - 0.26) < 0.16 : it[0] === 'washstand' ? Math.abs(u) < wide / 2 + 0.06 : TALL.has(it[0]) && Math.abs(u) < wide / 2 + 0.16) && Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)) < deep / 2 + 0.2; })) return null;
    // nor under what hangs there
    if (L.hung.some(([what, [hx, hy, hz], , { room = name } = {}]) => room === name && Math.hypot(hx - px, hz - pz) < (what === 'coats' ? 0.72 : 0.34) && hy < 1.95 && hy > 0.6)) return null;
    return [px, pz, flat ? (near ? 0 : Math.PI) : near ? T : -T];
  };
  let spot = null;
  for (const more of [0.12, 0.2, 0.3, 0.45, 0.6]) for (const [flat, line, s, t] of gaps) spot ??= free(flat, line, t + more) ?? free(flat, line, s - more);
  for (const [flat, line] of [[true, z0], [true, z1], [false, x0], [false, x1]]) for (let i = 1; i < 12; i++) spot ??= free(flat, line, mix(flat ? a : p, flat ? b : q, i / 12));
  for (const [flat, line] of [[true, z0], [true, z1], [false, x0], [false, x1]]) for (let i = 1; i < 40; i++) spot ??= free(flat, line, mix(flat ? a : p, flat ? b : q, i / 40), true);
  const [px, pz, ry] = spot ?? [a, (p + q) / 2, T];
  // over the rail of a tiled wall, and out on the boards of a padded one
  const [high, out] = [wall === 'halftiled' ? 1.32 : 1.18, wall === 'felt' ? 0.036 : 0];
  f.within([px + out * Math.sin(ry), y + high, pz + out * Math.cos(ry)], [0, ry, 0], () => {
    f.block('leafplastic', [0, 0, 0.006], [0.072, 0.118, 0.012], FLAT, { bevel: 0.003, tone: [1.2, 1.16, 1.02] });
    f.block('leafplastic', [0, 0.004, 0.014], [0.034, 0.05, 0.01], [0.12, 0, 0], { bevel: 0.003, tone: [1.3, 1.28, 1.2] });
    f.mark('switch', [0, 0, 0.02], { lamps: [no], zone: name });
  });
}
const taken = (it) => { const [, x, z, turn] = it; const [a, b, w, d] = footprint(it); return [x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn), w, d, turn]; };
