// What stands in the manor's grounds: the land and its mountains, hedges, the graves, the rose garden's gazebos, vegetables, the glass houses, the animals' house and the court before the door

import { RING, HEDGES, COURT, TOMB, GAZEBOS, GREENHOUSE, PALMS, BYRE, LODGE, WELL, MAZE, BEDS, GRAVES, TREES, GROVE, GLIMS, LAMPS, groundAt } from './gardenplan.js';
import { FLAT, GILT, TAU, mix, outline, mould, candle, headAt, reveal } from './manorkit.js';
import { statue, bowl, seat } from './manorgoods.js';
import { torch, scroll, spear, coach } from './oldgate.js';
import { cliff } from './manorcliff.js';
import { gibbet } from './manordread.js';
import { pinnacle } from './manorhouse.js';
import { figure } from './forecourt.js';
import { ring } from './halls.js';
import { chain } from './works.js';

const T = Math.PI / 2;
const ROCK = 0.62;

// ---- the land ----

export function land(f) {
  const N = 288;
  // rings close together where you walk and at the mountains' feet, wide apart far out
  const radii = [0, ...Array.from({ length: 42 }, (_, i) => 4 * (i + 1)), ...Array.from({ length: 58 }, (_, i) => 170 + 2.2 * i + 0.047 * i * i)];
  const M = radii.length - 1;
  f.sheet('heath', (u, v) => {
    const r = radii[Math.round(v * M)];
    // its seam runs under the house
    const [x, z] = [RING.x - r * Math.sin(u * TAU), RING.z - r * Math.cos(u * TAU)];
    return [x, groundAt(x, z), z];
  }, N, M, { w: 400, d: 400, loop: true, spread: 0 });
  cliff(f);
}

// ---- hedges ----

// a clipped hedge: its faces a little uneven, loose leaves at its edges
export function hedges(f) {
  for (const { x0, z0, x1, z1, w, h } of HEDGES) {
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const L = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) + w;
    const a0 = (along ? Math.min(x0, x1) : Math.min(z0, z1)) - w / 2;
    const c = along ? z0 : x0;
    const at = (s, p, y) => (along ? [s, y, c - p] : [c + p, y, s]);
    // round its section: up one side, over, down the other
    const n = [Math.max(2, Math.round(h / 0.42)), Math.max(2, Math.round(w / 0.4))];
    const path = [];
    for (let i = 0; i < n[0]; i++) path.push([-w / 2, mix(-0.3, h - 0.12, i / n[0])]);
    for (let i = 0; i <= n[1]; i++) path.push([mix(-w / 2 + 0.12, w / 2 - 0.12, i / n[1]), h]);
    for (let i = n[0] - 1; i >= 0; i--) path.push([w / 2, mix(-0.3, h - 0.12, i / n[0])]);
    const m = Math.max(2, Math.round(L / (h > 4 ? 0.8 : 0.5)));
    const K = path.length - 1;
    const bump = (s, p, y) => 0.18 * (f.lump(s * 0.62 + c, y * 0.8 + p) - 0.2) + 0.1 * (f.lump(s * 1.9 + p, y * 2.1 + c) - 0.3) + 0.05 * (f.lump(s * 0.21, c * 0.3) - 0.5);
    f.sheet('hedge', (u, v) => {
      const [p, y] = path[Math.round(v * K)];
      const s = a0 + u * L;
      const e = bump(s, p, y);
      return at(s, p + Math.sign(p) * e, y + (y > h - 0.05 ? e * 1.4 : 0));
    }, m, K, { w: L, d: 2 * h + w, tone: 1, spread: 0.08, flip: true });
    // its two ends, meeting the sides exactly
    for (const k of [0, 1]) f.sheet('hedge', (u, v) => {
      const s = a0 + k * L;
      const j = Math.round(v * n[0]);
      if (j === n[0]) { const p = mix(-w / 2 + 0.12, w / 2 - 0.12, u); const e = bump(s, p, h); return at(s, p + Math.sign(p) * e, h + e * 1.4); }
      const y = path[j][1];
      return at(s, mix(-w / 2 - bump(s, -w / 2, y), w / 2 + bump(s, w / 2, y), u), y);
    }, n[1], n[0], { w, d: h, spread: 0.08, flip: Boolean(k) });
    // sprays of leaves standing out of it, thickest along its top edges
    const count = Math.round(L * (h > 4 ? 5 : 9));
    for (let i = 0; i < count; i++) {
      const s = a0 + f.r() * L;
      const kind = f.r();
      const side = f.r() < 0.5 ? -1 : 1;
      const top = kind < 0.6;
      const p = kind < 0.4 ? side * (w / 2 - 0.1 * f.r()) : top ? (f.r() - 0.5) * w : side * (w / 2 + 0.02);
      const y = top ? h - (kind < 0.4 ? 0.1 * f.r() : 0) : 0.25 + f.r() * (h - 0.3);
      const e = bump(s, side * (w / 2), y);
      f.within(at(s, top ? p : p + side * e, y + (top ? e : 0)), along ? [top ? 0 : -side * 1.1, 0, 0] : [0, 0, top ? 0 : -side * 1.1], () => { for (let j = 0; j < 4; j++) { const l = 0.07 + 0.09 * f.r(); f.within(FLAT, [f.jit(1.3), f.r() * 6, 0.35 + f.r() * 0.7], () => f.sheet('vine', (u, v) => [(u - v) * l * 0.33, (u + v) * l * 0.5, u === v ? 0 : 0.02], 1, 1, { w: 0.1, d: 0.1, tone: 0.3 + 0.34 * f.r() })); } });
    }
  }
  // clipped yews: cones, spirals and balls by the ways
  const yew = (x, z, kind, s = 1) => f.within([x, 0, z], FLAT, () => {
    const body = (y, r, h, rows) => f.sheet('hedge', (u, v) => { const [a, q] = [u * TAU, r * (1 - v) ** 0.85 * (kind === 1 ? 0.72 + 0.28 * Math.sin(v * 26 - u * TAU) : 1) + 0.02]; const e = 1 + 0.07 * (f.lump(a * 3 + x, v * 9) - 0.5); return [q * e * Math.cos(a), y + v * h, -q * e * Math.sin(a)]; }, 16, rows, { w: 4, d: h, loop: true, spread: 0.06 });
    if (kind < 2) body(0, 0.95 * s, 3.4 * s, kind ? 34 : 12);
    else {
      f.tube('bark', [[0, 0, 0], [0.03, 0.8 * s, 0], [0, 1.5 * s, 0]], 0.09, 6, { tone: 0.6 });
      for (const [y, r] of [[1.5, 0.62], [2.5, 0.42], [3.2, 0.26]]) f.stone('hedge', [0, y * s, 0], [r * 2 * s, r * 1.9 * s, r * 2 * s], [0, y, 0], { n: 5, round: 1, rough: 0.05 });
    }
    f.mark('solid', FLAT, { w: 1.1 * s, d: 1.1 * s, high: 2 });
  });
  for (const k of [-1, 1]) {
    yew(k * 12.2, 83.6, 0, 1.05);
    for (const [i, x] of [23, 30, 37, 44, 51].entries()) yew(k * x, 27.5, i % 2, 0.9);
    for (const z of [39, 73]) yew(k * 24.5, z, 1, 1.1);
    yew(k * 77.6, 39.5, 2);
  }
  yew(61.2 - 2.6, 41.6, 2, 0.8);
  yew(67.4, 41.6, 2, 0.8);
}

// ---- trees ----

// an old tree of ill shape, forking and twisting, H high, a few dry leaves still on it; weep: its last twigs hang in long threads; k: some have hollows like a face
// hold: moves a bough's point to where it may be; thin: how thick it is for its height; returns points along its boughs
export function gnarl(f, H, weep = false, k = 1, { hold = null, thin = 1 } = {}) {
  const boughs = [];
  const leaf = ([x, y, z], tone) => { const l = 0.18 + 0.16 * f.r(); f.within([x, y, z], [f.jit(0.9), f.r() * 6, f.jit(0.9)], () => f.sheet('vine', (u, v) => [(u - v) * l * 0.32, -(u + v) * l * 0.5, u === v ? 0 : 0.03], 1, 1, { w: 0.1, d: 0.1, tone })); };
  const dry = () => { const t = (0.5 + 0.6 * f.r()) * (hold ? 0.55 : 1); return f.r() < 0.6 ? [1.5 * t, 0.36 * t, 0.1 * t] : [1.6 * t, 0.68 * t, 0.16 * t]; };
  const limb = (p, d, l, r, n) => {
    const pts = [p];
    let q = p;
    let way = d;
    const m0 = n > 3 ? 7 : n > 1 ? 6 : 4;
    for (let i = 0; i < m0; i++) {
      way = way.map((v, k) => v + f.jit(n > 3 ? 0.13 : 0.24) + (k === 1 ? (weep && n < 2 ? -0.22 : 0.05) : 0));
      const e = Math.hypot(...way);
      way = way.map((v) => v / e);
      q = q.map((v, k) => v + (way[k] * l) / m0);
      if (hold) q = hold(q);
      pts.push(q);
    }
    if (n === 1 || n === 2) boughs.push(pts[3]);
    f.tube('bark', pts, (t) => r * (1 - 0.42 * t) * (n > 2 ? 1 + 0.16 * Math.sin(t * 13 + r * 40) : 1), n > 3 ? 14 : n > 1 ? 7 : 4, { cap: false, rough: n > 2 ? 0.34 : 0.1, tone: 0.42 });
    // burls and the stumps of lost boughs
    if (n > 2) for (let i = 1; i < pts.length - 1; i++) if (f.r() < 0.55) { const a = f.r() * TAU; const [x, y, z] = pts[i]; const R = r * 0.8; f.tube('bark', [[x, y, z], [x + R * 1.1 * Math.cos(a), y + 0.1 * R, z + R * 1.1 * Math.sin(a)], [x + R * (1.4 + f.r()) * Math.cos(a), y + R * 0.7 * f.r(), z + R * (1.4 + f.r()) * Math.sin(a)]], [r * 0.55, r * 0.36, r * 0.2], 7, { rough: 0.3, tone: 0.4 }); }
    if (n === 0) {
      if (weep) for (let i = 1; i < 5; i++) { const s = pts[Math.min(i, pts.length - 1)]; const len = Math.min(s[1] - 0.8, 1.8 + 3.4 * f.r()); if (len > 0.4) { f.tube('bark', [s, [s[0] + 0.12, s[1] - len * 0.4, s[2] + 0.05], [s[0] + 0.16 + f.jit(0.15), s[1] - len, s[2] + f.jit(0.15)]], [0.014, 0.011, 0.003], 3, { cap: false, tone: 0.45 }); for (let j = 0; j < 4; j++) leaf([s[0] + 0.12, s[1] - len * (0.2 + 0.75 * f.r()), s[2] + 0.05], dry()); } }
      // each hangs by its stalk from somewhere along the twig, most near its end
      for (let i = 0; i < 20; i++) { const j = i < 9 ? pts.length - 2 : Math.floor(f.r() * (pts.length - 1)); const t = f.r(); leaf(pts[j].map((v, k) => mix(v, pts[j + 1][k], t)), dry()); }
      return;
    }
    const m = n > 2 ? 3 : 2 + (f.r() < 0.4 ? 1 : 0);
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU + f.r() * 1.2;
      const out = 0.55 + 0.5 * f.r();
      const b = [way[0] + out * Math.cos(a), way[1] * 0.75 + 0.1, way[2] + out * Math.sin(a)];
      const e = Math.hypot(...b);
      limb(q, b.map((v) => v / e), l * (0.62 + 0.16 * f.r()), r * 0.58, n - 1);
    }
  };
  const R = 0.05 * H * thin;
  limb([0, -0.2, 0], [0.05, 1, 0.03], H * 0.33, R, 4);
  // what a face might be if you look at it long enough
  if (k % 3 === 0) for (const [x, y, w, h, a] of [[-0.34, 2.3, 0.2, 0.34, 0.35], [0.32, 2.42, 0.24, 0.3, -0.45], [0.02, 1.62, 0.3, 0.8, 0.08]]) {
    const s = R / 0.6;
    const z = R * (0.92 - 0.12 * y) * Math.cos(x * 1.3);
    f.within([x * s, y * s, z], [0, x * 1.1, a], () => { f.tube('bark', ring(1, 16).map(([p, q]) => [p * w * 0.56 * s, q * h * 0.54 * s, 0.02]), 0.07 * s, 6, { cap: false, rough: 0.35, tone: 0.36 }); f.stone('void', [0, 0, -0.03], [w * 1.1 * s, h * 1.1 * s, 0.14 * s], FLAT, { n: 3, round: 1, rough: 0 }); });
  }
  // roots gripping the ground
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + f.jit(0.3); const l = R * (3 + 2.6 * f.r()) * (thin < 1 ? 0.5 : 1); f.tube('bark', [[R * 0.5 * Math.cos(a), R * 1.7, R * 0.5 * Math.sin(a)], [R * 1.3 * Math.cos(a), R * 0.55, R * 1.3 * Math.sin(a)], [0.6 * l * Math.cos(a + 0.12), 0.12 * R + 0.08, 0.6 * l * Math.sin(a + 0.12)], [l * Math.cos(a + 0.3), -0.08, l * Math.sin(a + 0.3)]], [R * 0.62, R * 0.36, R * 0.2, 0.03], 7, { cap: false, rough: 0.3, tone: 0.4 }); }
  f.mark('solid', FLAT, { w: 2.4 * R, d: 2.4 * R, high: 3 });
  return boughs;
}
export const trees = (f) => [...TREES, ...GROVE].forEach((t, i) => f.within([t.x, groundAt(t.x, t.z), t.z], [0, t.turn, 0], () => gnarl(f, t.h, t.weep, i)));

// ---- graves ----

const cut = (f, y, w, h, d, { x = 0, z = 0, tone = ROCK, bevel = 0.025 } = {}) => f.block('stone', [x, y + h / 2, z], [w, h, d], FLAT, { bevel, tone, wear: 0.008 });
// one grave: its stone at the origin, the dead lying toward +z
function stoneOf(f, { kind, k, lit, mound }) {
  const tone = 0.42 + 0.3 * f.r();
  const slab = (pts, d, o = {}) => f.tablet('stone', pts, d, { bevel: 0.022, tone, ...o });
  const words = (y, w, n, z) => { for (let i = 0; i < n; i++) f.block('stone', [f.jit(0.02), y - i * 0.075, z], [w * (0.6 + 0.4 * f.r()), 0.02, 0.008], FLAT, { bevel: 0.002, tone: tone * 0.4 }); };
  const lean = [f.jit(0.09), f.jit(0.06), f.jit(0.07)];
  if (kind === 'table' || kind === 'chest') {
    const chest = kind === 'chest';
    f.within([0, 0, 1], [f.jit(0.02), 0, f.jit(0.03)], () => {
      cut(f, -0.15, 1.05, 0.28, 2.1, { tone: tone * 0.85 });
      if (chest) { cut(f, 0.13, 0.82, 0.62, 1.8, { tone }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) f.within([s * 0.415, 0.2, (i - 1) * 0.56], [0, s * T, 0], () => f.sweep('stone', outline({ w: 0.4, h: 0.48 }, 0, 5).map(([x, y]) => [x, y, 0]), 0.05, 0.03, [0, 0, 1], { tone: tone * 1.2 })); } else for (const a of [-1, 1]) for (const b of [-1, 0, 1]) f.tube('stone', [[a * 0.36, 0.13, b * 0.8], [a * 0.36, 0.35, b * 0.8], [a * 0.36, 0.55, b * 0.8], [a * 0.36, 0.75, b * 0.8]], [0.085, 0.05, 0.075, 0.09], 8, { tone });
      f.within([0, 0.8, 0], [f.jit(0.03), f.jit(0.06), 0], () => { f.block('stone', FLAT, [1.0, 0.13, 2.05], FLAT, { bevel: 0.035, tone: tone * 1.1, wear: 0.01 }); f.within([0, 0.07, 0], [-T, 0, 0], () => { f.block('stone', [0, 0, 0], [0.1, 1.5, 0.03], FLAT, { bevel: 0.01, tone: tone * 1.3 }); f.block('stone', [0, 0.42, 0], [0.5, 0.1, 0.03], FLAT, { bevel: 0.01, tone: tone * 1.3 }); }); });
    });
    f.mark('solid', [0, 0, 1], { w: 1.05, d: 2.1, high: 0.9 });
    return;
  }
  if (mound) f.sheet('dirt', (u, v) => { const [x, z] = [mix(-0.5, 0.5, u), mix(0.25, 2.05, v)]; const e = Math.sin(u * Math.PI) * Math.sin(v * Math.PI); return [x, -0.06 + 0.24 * Math.sqrt(Math.max(0, e)) + 0.03 * f.lump(x * 5, z * 5), z]; }, 7, 10, { w: 1, d: 2, tone: 0.55 });
  f.mark('solid', FLAT, { w: 0.8 * k, d: 0.4, high: 1.2 });
  f.within(FLAT, lean, () => {
    cut(f, -0.2, 0.86 * k, 0.36, 0.42 * k, { tone: tone * 0.88 });
    if (kind === 'round') { const w = 0.64 * k; slab([[-w / 2, 0.1], [w / 2, 0.1], [w / 2, 0.72 * k], ...Array.from({ length: 9 }, (_, i) => [(w / 2) * Math.cos((i / 8) * Math.PI), 0.72 * k + (w / 2) * Math.sin((i / 8) * Math.PI)]).slice(1, -1), [-w / 2, 0.72 * k]], 0.15, { z: 0.075 }); words(0.72 * k, 0.36, 4, 0.077); } else if (kind === 'gothic') {
      const o = { w: 0.68 * k, h: 1.18 * k };
      slab(outline(o, 0, 6).map(([x, y]) => [x, y + 0.1]), 0.16, { z: 0.08 });
      f.sweep('stone', outline(o, -0.07, 6).map(([x, y]) => [x, y + 0.12, 0.08]), 0.04, 0.03, [0, 0, 1], { tone: tone * 1.25 });
      f.sweep('stone', ring(0.1 * k, 10).map(([a, b]) => [a, b + 0.9 * k, 0.08]), 0.03, 0.03, [0, 0, 1], { closed: true, back: true, tone: tone * 1.25 });
      words(0.68 * k, 0.4, 4, 0.082);
    } else if (kind === 'cross' || kind === 'celtic') {
      const H = 1.55 * k;
      cut(f, 0.16, 0.56 * k, 0.18, 0.32 * k, { tone });
      f.tablet('stone', [[-0.13 * k, 0.3], [0.13 * k, 0.3], [0.085 * k, H], [-0.085 * k, H]], 0.15, { z: 0.075, tone });
      f.block('stone', [0, H * 0.72, 0], [0.74 * k, 0.17 * k, 0.14], FLAT, { bevel: 0.03, tone: tone * 1.05 });
      if (kind === 'celtic') f.sweep('stone', ring(0.24 * k, 20).map(([a, b]) => [a, b + H * 0.72, -0.05]), 0.08 * k, 0.1, [0, 0, 1], { closed: true, back: true, tone: tone * 1.15 });
      else for (const [x, y] of [[-0.38 * k, H * 0.72], [0.38 * k, H * 0.72], [0, H + 0.02]]) f.stone('stone', [x, y, 0], [0.16 * k, 0.16 * k, 0.15], FLAT, { n: 2, round: 0.9, rough: 0.03, tone: tone * 1.1 });
    } else if (kind === 'obelisk') {
      cut(f, 0.16, 0.6 * k, 0.4 * k, 0.6 * k, { tone });
      cut(f, 0.16 + 0.4 * k, 0.72 * k, 0.1, 0.72 * k, { tone: tone * 1.15 });
      const y = 0.26 + 0.4 * k;
      f.block('stone', [0, y + 0.85 * k, 0], [0.42 * k, 1.7 * k, 0.42 * k], FLAT, { bevel: 0.025, taper: 0.42, tone });
      f.cone('stone', [0, y + 1.7 * k, 0], 0.17 * k, 0.24 * k, 4, 0.004, { tone: tone * 1.1 });
      words(0.5 * k, 0.34, 3, 0.31 * k);
    } else if (kind === 'angel') f.within([0, 0.1, 0], FLAT, () => { cut(f, 0, 0.62 * k, 0.55 * k, 0.6 * k, { tone }); cut(f, 0.55 * k, 0.74 * k, 0.1, 0.72 * k, { tone: tone * 1.15 }); f.within([0, 0.64 * k, 0], FLAT, () => figure(f, 1.35 * k, { wings: true, holds: 'hands', tone: tone * 1.2 })); });
    else {
      // snapped across, its head fallen in the grass
      const w = 0.62 * k;
      slab([[-w / 2, 0.1], [w / 2, 0.1], [w / 2, 0.62 * k], [w * 0.1, 0.48 * k], [-w * 0.2, 0.55 * k], [-w / 2, 0.36 * k]], 0.15, { z: 0.075 });
    }
  });
  if (kind === 'broken') f.within([0.1, 0.08, 0.85], [-T + 0.12, 0, 0.5], () => slab([[-0.3 * k, 0], [0.3 * k, 0.12], [0.3 * k, 0.4], [0.14, 0.56], [-0.14, 0.56], [-0.3 * k, 0.4]], 0.14));
  if (lit) {
    f.within([0.42, 0.0, 0.5], [0, f.r(), 0], () => lantern(f, 0.34));
    f.mark('lamp', [0.42, 0.55, 0.6], { power: 0.4, reach: 5.5 });
  }
}
// a standing lantern of iron and glass, h high, a candle burning in it
export function lantern(f, h = 0.4) {
  const w = h * 0.52;
  f.block('iron', [0, h * 0.05, 0], [w * 1.1, h * 0.1, w * 1.1], FLAT, { bevel: 0.01, tone: 1.6 });
  f.block('glow:candle', [0, h * 0.4, 0], [w * 0.74, h * 0.56, w * 0.74], FLAT, { bevel: 0.01 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) f.block('iron', [a * w * 0.42, h * 0.4, b * w * 0.42], [w * 0.1, h * 0.62, w * 0.1], FLAT, { bevel: 0.003, tone: 1.6 });
  for (let i = 0; i < 4; i++) f.within(FLAT, [0, i * T, 0], () => f.block('iron', [0, h * 0.4, w * 0.42], [w * 0.05, h * 0.6, w * 0.05], FLAT, { bevel: 0.002, tone: 1.6 }));
  f.cone('iron', [0, h * 0.7, 0], w * 0.86, h * 0.24, 4, w * 0.1, { tone: 1.5 });
  f.tube('iron', ring(h * 0.09, 10).map(([a, b]) => [a, h * 1.0 + b, 0]), h * 0.018, 5, { cap: false, tone: 1.6 });
}
// iron railings with spear heads along a line of points on the ground
function rails(f, pts, h = 1.5) {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    f.within([a[0], 0, a[1]], [0, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0], () => {
      const g = (u) => groundAt(mix(a[0], b[0], u / L), mix(a[1], b[1], u / L));
      const n = Math.round(L / 0.17);
      for (let j = 0; j <= n; j++) { const u = (j / n) * L; const y = g(u); const big = j % 14 === 0; f.tube('iron', [[u, y - 0.05, 0], [u, y + h + (big ? 0.18 : 0), 0]], big ? 0.032 : 0.011, big ? 6 : 4, { cap: false, tone: 1.7 }); f.cone('iron', [u, y + h + (big ? 0.18 : 0) - 0.02, 0], big ? 0.05 : 0.026, big ? 0.24 : 0.14, 4, 0.002, { tone: 1.8 }); }
      for (const y of [0.18, h - 0.14, h - 0.42]) f.tube('iron', Array.from({ length: Math.ceil(L / 2) + 1 }, (_, j) => { const u = (j / Math.ceil(L / 2)) * L; return [u, g(u) + y, 0]; }), 0.018, 5, { cap: false, tone: 1.7 });
      f.mark('solid', [L / 2, g(L / 2), 0], { w: L, d: 0.12, high: h });
    });
  }
}
export function tombs(f) {
  for (const g of GRAVES) f.within([g.x, groundAt(g.x, g.z), g.z], [0, g.turn, 0], () => stoneOf(f, g));
  // the family tomb: a small gothic house of the dead at the end of the lane
  f.within([TOMB.x, 0, TOMB.z], [0, T, 0], () => {
    const [W, D, H] = [TOMB.d, TOMB.w, 4.6];
    f.block('stone', [0, 0.2, 0], [W + 0.8, 0.8, D + 0.8], FLAT, { bevel: 0.08, tone: 0.5 });
    for (let i = 0; i < 4; i++) f.block('stone', [0, 0.07 + i * 0.075, D / 2 + 1.1 - i * 0.26], [3.2, 0.16 + i * 0.15, 0.62], FLAT, { bevel: 0.03, tone: 0.55 });
    const door = { u: 0, y: 0, w: 1.9, h: 3 };
    const wall = (p, ry, w, hole) => f.within(p, [0, ry, 0], () => {
      for (const [x0, x1] of hole ? [[-w / 2, -0.95], [0.95, w / 2]] : [[-w / 2, w / 2]]) f.block('ashlar', [(x0 + x1) / 2, H / 2, -0.25], [x1 - x0, H, 0.5], FLAT, { bevel: 0.03, tone: 0.5 });
      if (hole) { f.block('ashlar', [0, (3 + H) / 2, -0.25], [1.9, H - 3, 0.5], FLAT, { bevel: 0.02, tone: 0.5 }); mould(f, 'stone', door, 0.14, 0.26, 0.2, { tone: 0.7 }); mould(f, 'stone', door, 0.4, 0.16, 0.34, { tone: 0.85 }); reveal(f, 'stone', door, 0.5, { tone: 0.5 }); for (const [z, k] of [[0.015, 1], [-0.505, -1]]) f.sheet('ashlar', (u, v) => { const x = (u - 0.5) * 1.9 * k; return [x, mix(headAt(door, x), 3.02, v), z]; }, 16, 1, { w: 1.9, d: 1, tone: 0.5, spread: 0, flip: true }); }
      f.block('stone', [0, H, 0], [w + 0.3, 0.3, 0.8], FLAT, { bevel: 0.08, tone: 0.75 });
      for (const k of hole ? [-1, 1] : [-1, 0, 1]) if (!hole) { f.pane('lancet', outline({ w: 0.6, h: 2 }).map(([x, y]) => [x + k * w * 0.29, y + 1.5]), 0.012, [k + 3, 0]); f.sweep('stone', outline({ w: 0.6, h: 2 }, 0.08).map(([x, y]) => [x + k * w * 0.29, y + 1.5, 0]), 0.14, 0.14, [0, 0, 1], { tone: 0.75 }); }
    });
    f.within([0, 0.6, 0], FLAT, () => {
      wall([0, 0, D / 2], 0, W, true);
      wall([0, 0, -D / 2], Math.PI, W, false);
      for (const k of [-1, 1]) wall([(k * W) / 2, 0, 0], k * T, D - 1, false);
      for (const a of [-1, 1]) for (const b of [-1, 1]) { f.block('stone', [a * (W / 2), H / 2, b * (D / 2)], [0.9, H, 0.9], FLAT, { bevel: 0.08, tone: 0.62 }); pinnacle(f, [a * (W / 2), H, b * (D / 2)], 2.8, 0.7, 0.6); }
      // its roof of stone, steep, a gable at each end
      for (const k of [-1, 1]) f.sheet('shingle', (u, v) => [k * (W / 2 + 0.2) * (1 - v), H + 0.1 + 3.6 * v, mix(-D / 2, D / 2, u)], 8, 9, { w: D, d: 5, tone: 0.5, flip: k < 0 });
      for (const k of [-1, 1]) f.within([0, H + 0.1, (k * D) / 2], [0, k > 0 ? 0 : Math.PI, 0], () => { f.tablet('stone', [[-W / 2, 0], [W / 2, 0], [0, 3.7]], 0.4, { z: 0.1, tone: 0.55 }); f.sweep('stone', ring(0.62, 18).map(([a, b]) => [a, 1.35 + b, 0.1]), 0.14, 0.14, [0, 0, 1], { closed: true, back: true, tone: 0.8 }); f.pane('lancet', ring(0.56, 18).slice(0, 18).map(([a, b]) => [a, 1.35 + b]), 0.115, [7, 0]); for (const s of [-1, 1]) f.along([(s * W) / 4, 1.9, 0.05], [-s * W * 0.5, 3.7, 0], () => f.block('stone', FLAT, [0.26, 5.4, 0.46], FLAT, { bevel: 0.05, tone: 0.75 })); });
      // seen from within: the underside of its slabs on ribs of stone, and the gables' backs
      for (const k of [-1, 1]) f.sheet('ashlar', (u, v) => [k * (W / 2 + 0.05) * (1 - v), H - 0.06 + 3.55 * v, mix(-D / 2, D / 2, u)], 4, 4, { w: D, d: 5, tone: 0.42, spread: 0, flip: k > 0 });
      for (let i = 0; i <= 4; i++) for (const k of [-1, 1]) f.plank('stone', [k * (W / 2 - 0.45), H - 0.5, mix(-D / 2 + 0.6, D / 2 - 0.6, i / 4)], [0, H + 3.3, mix(-D / 2 + 0.6, D / 2 - 0.6, i / 4)], 0.24, 0.26, { n: [k, 1, 0], bevel: 0.03, tone: 0.55 });
      for (const k of [-1, 1]) f.within([0, H - 0.2, k * (D / 2 - 0.5)], [0, k > 0 ? Math.PI : 0, 0], () => f.tablet('ashlar', [[-W / 2, 0], [W / 2, 0], [W / 2, 0.16], [0, 3.85], [-W / 2, 0.16]], 0.05, { tone: 0.42 }));
      f.tube('stone', [[0, H + 3.7, D / 2], [0, H + 4.9, D / 2]], [0.09, 0.07], 6, { tone: 0.8 });
      f.block('stone', [0, H + 4.45, D / 2], [0.8, 0.14, 0.14], FLAT, { bevel: 0.03, tone: 0.8 });
      // inside: three coffins on trestles, one with its lid slid aside, candles, dead roses
      f.sheet('slab', (u, v) => [mix(-W / 2, W / 2, u), 0.02, mix(-D / 2, D / 2, v)], 4, 4, { w: W, d: D, tone: 0.5 });
      for (const [i, x] of [-3, 0, 3].entries()) f.within([x, 0, -0.9], FLAT, () => {
        cut(f, 0, 1.15, 0.5, 2.5, { tone: 0.5 });
        const box = [[-0.3, -1.05], [0.3, -1.05], [0.44, -0.5], [0.26, 1.05], [-0.26, 1.05], [-0.44, -0.5]];
        f.within([0, 0.5, 0], [-T, 0, 0], () => f.tablet('dark', box.map(([a, b]) => [a, -b]), 0.5, { z: 0.5, tone: 0.45 }));
        f.within([i === 1 ? 0.24 : 0, 1.03, 0], [-T, 0, i === 1 ? 0.2 : 0], () => { f.tablet('dark', box.map(([a, b]) => [a * 1.06, -b * 1.03]), 0.07, { z: 0.07, tone: 0.6 }); f.block('brass', [0, 0.1, 0.08], [0.05, 1.2, 0.02], FLAT, { bevel: 0.006, tone: GILT }); f.block('brass', [0, 0.42, 0.08], [0.36, 0.05, 0.02], FLAT, { bevel: 0.006, tone: GILT }); });
        f.mark('solid', [0, 0.5, 0], { w: 1.15, d: 2.5, high: 1 });
        for (const s of [-1, 1]) candle(f, [s * 0.45, 0.5, 1.15], 0.2 + 0.1 * f.r(), 0.03);
      });
      f.mark('lamp', [0, 2.6, 0.6], { power: 0.8, reach: 9 });
      for (const k of [-1, 1]) f.within([k * 1.9, 1.9, D / 2 + 0.02], FLAT, () => torch(f, [0, 0, 0], 0, { size: 0.55, long: 0.5 }));
      f.mark('lamp', [0, 2.8, D / 2 + 1.6], { power: 0.9, reach: 12 });
    });
  });
  // an open grave, the spade still in the heap beside it
  f.within([-37, 0, 104], [0, 0.2, 0], () => {
    const y = groundAt(-37, 104);
    f.within([0, y, 0], FLAT, () => {
      f.block('void', [0, 0.015, 0], [0.9, 0.06, 2.1], FLAT, { bevel: 0.004 });
      for (const [x, z, w, d] of [[-0.5, 0, 0.16, 2.3], [0.5, 0, 0.16, 2.3], [0, -1.1, 1.1, 0.16], [0, 1.1, 1.1, 0.16]]) f.block('dirt', [x, 0.03, z], [w, 0.14, d], FLAT, { bevel: 0.05, wear: 0.03, tone: 0.5 });
      f.sheet('dirt', (u, v) => { const [a, r] = [u * TAU, 1 - v]; return [1.35 + 0.75 * r * Math.cos(a), 0.62 * (1 - r * r) - 0.05 + 0.08 * f.lump(r * 9 * Math.cos(a) + 5, r * 9 * Math.sin(a)), -1.25 * r * Math.sin(a)]; }, 18, 7, { w: 2, d: 1, loop: true, tone: 0.5 });
      f.within([1.2, 0.45, 0.3], [0.2, 0, 0.35], () => { f.tube('wood', [[0, 0, 0], [0, 1.15, 0]], 0.018, 6, { tone: 0.7 }); f.block('iron', [0, -0.12, 0], [0.22, 0.32, 0.025], FLAT, { bevel: 0.01, tone: 1.5 }); f.tube('wood', [[-0.09, 1.16, 0], [0.09, 1.16, 0]], 0.02, 6, { tone: 0.7 }); });
      f.mark('solid', FLAT, { w: 1.1, d: 2.3, high: 0.6 });
    });
  });
  // the gate to it, one leaf hanging open, and railings round the tomb
  f.within([-28, 0, 80], [0, T, 0], () => {
    for (const k of [-1, 1]) {
      f.block('stone', [k * 2.45, 1.7, 0], [0.8, 3.6, 0.8], FLAT, { bevel: 0.06, tone: 0.55 });
      f.block('stone', [k * 2.45, 3.55, 0], [1.05, 0.24, 1.05], FLAT, { bevel: 0.07, tone: 0.75 });
      pinnacle(f, [k * 2.45, 3.6, 0], 1.7, 0.56, 0.62);
      f.within([k * 2.0, 0.08, 0.1], [0, k > 0 ? 1.25 : -2.0, 0], () => { const W = 1.85; for (let i = 0; i <= 10; i++) { const x = -k * (i / 10) * W; f.tube('iron', [[x, 0, 0], [x, 2.1 + 0.5 * (1 - i / 10), 0]], 0.015, 5, { cap: false, tone: 1.7 }); f.cone('iron', [x, 2.08 + 0.5 * (1 - i / 10), 0], 0.03, 0.15, 4, 0.002, { tone: 1.7 }); } for (const y of [0.1, 1.1, 2]) f.tube('iron', [[0, y, 0], [-k * W, y, 0]], 0.022, 6, { tone: 1.7 }); for (const s of [0.3, 0.7]) scroll(f, [-k * W * s, 0.62, 0.02], 0.26, { way: s < 0.5 ? 1 : -1, from: s < 0.5 ? Math.PI : 0, thick: 0.03, n: 12 }); });
    }
    f.sweep('iron', Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [-2.45 * Math.cos(a), 3.9 + 1.3 * Math.sin(a), 0]; }), 0.09, 0.05, [0, 0, 1], { tone: 1.6 });
    for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; spear(f, [-2.45 * Math.cos(a), 3.9 + 1.3 * Math.sin(a), 0], 0.5); }
  });
  rails(f, [[-81, 73], [-95, 73], [-95, 87], [-81, 87]], 1.4);
}

// ---- lamps, benches, urns ----

export { bench, urn };
export function lampPost(f, h = 3.5) {
  f.block('stone', [0, 0.1, 0], [0.62, 0.3, 0.62], FLAT, { bevel: 0.05, tone: 0.6 });
  f.tube('iron', [0.2, 0.5, 0.62, 0.75, 1.0, h - 0.9, h - 0.75, h - 0.6].map((y) => [0, y, 0]), [0.17, 0.13, 0.17, 0.09, 0.065, 0.05, 0.1, 0.05], 10, { tone: 1.6 });
  for (const k of [-1, 1]) f.within([0, h - 0.78, 0], [0, k > 0 ? 0 : Math.PI, 0], () => scroll(f, [0.2, 0.1, 0], 0.16, { way: 1, from: Math.PI, thick: 0.026, n: 12 }));
  f.within([0, h - 0.6, 0], FLAT, () => {
    f.tube('iron', [[0, 0, 0], [0, 0.05, 0]], [0.08, 0.15], 6, { tone: 1.6 });
    f.tube('glow:oil', [[0, 0.07, 0], [0, 0.42, 0]], [0.12, 0.2], 6);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; f.tube('iron', [[0.14 * Math.cos(a), 0.05, 0.14 * Math.sin(a)], [0.22 * Math.cos(a), 0.44, 0.22 * Math.sin(a)]], 0.013, 4, { cap: false, tone: 1.7 }); }
    f.cone('iron', [0, 0.43, 0], 0.29, 0.26, 6, 0.05, { tone: 1.5 });
    f.cone('iron', [0, 0.68, 0], 0.045, 0.22, 5, 0.003, { tone: 1.7 });
  });
  f.mark('lamp', [0, h - 0.3, 0], { power: 1.15, reach: 13 });
  f.mark('solid', FLAT, { w: 0.5, d: 0.5, high: 3 });
}
// a little light in the snow: a lantern, some candles in their own wax, or a jar with one in it
function glim(f, k) {
  if (k < 0.5) lantern(f, 0.3 + 0.1 * f.r());
  else if (k < 0.8) for (let i = 0; i < 4; i++) { const a = i * 1.7; candle(f, [0.11 * Math.cos(a) * (i ? 1 : 0), 0.05, 0.11 * Math.sin(a) * (i ? 1 : 0)], 0.16 + 0.18 * f.r(), 0.026, i === 3); }
  else { f.tube('glasspane', [[0, 0, 0], [0, 0.03, 0], [0, 0.2, 0], [0, 0.25, 0]], [0.08, 0.09, 0.09, 0.07], 12, { cap: false, tone: 1 }); candle(f, [0, 0.02, 0], 0.16, 0.03, false); }
  f.mark('lamp', [0, 0.36, 0], { power: 0.36, reach: 4.4 });
  // the snow has drawn back from it
  f.mark('thaw', FLAT, { reach: 0.42 });
}
function bench(f, w = 1.8) {
  for (const k of [-1, 1]) f.block('stone', [k * w * 0.36, 0.2, 0], [0.16, 0.44, 0.4], FLAT, { bevel: 0.04, tone: 0.55 });
  f.block('stone', [0, 0.47, 0], [w, 0.11, 0.52], FLAT, { bevel: 0.03, tone: 0.7, wear: 0.01 });
  f.mark('solid', FLAT, { w, d: 0.5, high: 0.5 });
}
// a stone urn on a foot, thorns and dead roses over its rim
function urn(f, k = 1) {
  f.block('stone', [0, 0.35 * k, 0], [0.62 * k, 0.7 * k, 0.62 * k], FLAT, { bevel: 0.05, tone: 0.55 });
  f.block('stone', [0, 0.72 * k, 0], [0.76 * k, 0.1 * k, 0.76 * k], FLAT, { bevel: 0.03, tone: 0.7 });
  f.tube('stone', [0.76, 0.82, 0.92, 1.1, 1.3, 1.42, 1.46].map((y) => [0, y * k, 0]), [0.2, 0.09, 0.12, 0.34, 0.4, 0.36, 0.46].map((r) => r * k), 14, { tone: 0.62 });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + f.jit(0.3); const l = 0.4 + 0.4 * f.r(); f.tube('vine', [[0.1 * Math.cos(a), 1.42 * k, 0.1 * Math.sin(a)], [0.34 * Math.cos(a), 1.62 * k, 0.34 * Math.sin(a)], [(0.4 + l * 0.35) * Math.cos(a), (1.5 - l * 0.6) * k, (0.4 + l * 0.35) * Math.sin(a)]], [0.012, 0.01, 0.004], 4, { cap: false, tone: 0.3 }); if (i % 2) rose(f, [0.34 * Math.cos(a), 1.65 * k, 0.34 * Math.sin(a)], 0.07, i % 4 === 1 ? DRY : RED); }
  f.mark('solid', FLAT, { w: 0.7 * k, d: 0.7 * k, high: 1.4 });
}
const RED = [0.36, 0.008, 0.014];
const DRY = [0.075, 0.034, 0.018];
// a rose head: petals curled round a bud
export function rose(f, p, s, tone) {
  f.within(p, [f.jit(0.5), f.r() * 6, f.jit(0.5)], () => {
    f.stone('petal', [0, 0, 0], [s * 0.9, s * 1.05, s * 0.9], FLAT, { n: 2, round: 1, rough: 0.1, tone: tone.map((v) => v * 0.55) });
    for (let i = 0; i < 6; i++) f.within([0, -s * 0.35, 0], [0, i * 2.4, 0], () => { const q = 0.62 + 0.09 * i; f.sheet('petal', (u, v) => [(u - 0.5) * s * 1.35 * Math.sin(Math.min(1, v + 0.3) * 2.1), v * s * (1.12 - 0.05 * i), s * q * (0.4 + 0.72 * v * v) - (u - 0.5) ** 2 * s * 1.1], 3, 2, { w: 0.1, d: 0.1, tone: tone.map((v) => v * (0.85 + 0.12 * i)) }); });
  });
}

// ---- the rose garden ----

// a gazebo of wrought iron, eight-sided, its roof bare ribs and lead with roses climbing it
function gazebo(f, r) {
  const H = 2.9;
  const s = r / 3.7;
  for (const [y, q] of [[0.12, r + 0.62], [0.28, r + 0.32], [0.4, r]]) f.tube('stone', [[0, -0.2, 0], [0, y, 0], [0, y + 0.08, 0]], [q, q, q - 0.06], 8, { tone: 0.55 });
  f.within([0, 0.481, 0], FLAT, () => f.sheet('flag', (u, v) => [r * 0.96 * (1 - v) * Math.cos(u * TAU), 0, -r * 0.96 * (1 - v) * Math.sin(u * TAU)], 24, 5, { w: 8, d: 3, loop: true, tone: 0.8, pole: [0, 1, 0] }));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    const p = (q, y, da = 0) => [q * Math.sin(a + da), y, q * Math.cos(a + da)];
    f.tube('iron', [p(r - 0.2, 0.46), p(r - 0.2, 0.7), p(r - 0.2, 0.8), p(r - 0.2, H - 0.3), p(r - 0.2, H)], [0.12, 0.1, 0.055, 0.05, 0.1], 8, { tone: 1.6 });
    f.tube('iron', [p(r - 0.2, H), p(r * 0.86, H + 0.5 * s + 0.2), p(r * 0.55, H + 1.25 * s), p(r * 0.18, H + 1.9 * s), p(0.05, H + 2.5 * s)], 0.045, 6, { cap: false, tone: 1.6 });
    f.mark('solid', p(r - 0.2, 0.5), { w: 0.24, d: 0.24, high: 2.6 });
    const b = a + TAU / 8;
    const side = (y, t) => [mix(p(r - 0.2, y)[0], (r - 0.2) * Math.sin(b), t), y, mix(p(r - 0.2, y)[2], (r - 0.2) * Math.cos(b), t)];
    f.tube('iron', [side(H, 0), side(H, 1)], 0.05, 6, { tone: 1.6 });
    f.sweep('iron', Array.from({ length: 9 }, (_, j) => side(H - 0.42 * (1 - Math.sin((j / 8) * Math.PI)) - 0.02, j / 8)), 0.05, 0.03, [Math.sin(a + TAU / 16), 0, Math.cos(a + TAU / 16)], { tone: 1.7 });
    // railings but for the ways in, at the four winds
    const way = (i + 1) % 2 === 0;
    if (!way) {
      for (const y of [0.62, 1.32]) f.tube('iron', [side(y, 0), side(y, 1)], 0.026, 6, { tone: 1.7 });
      for (let j = 1; j < 9; j++) f.tube('iron', [side(0.62, j / 9), side(1.32, j / 9)], 0.012, 4, { cap: false, tone: 1.7 });
      const m = side(0.5, 0.5);
      f.within(m, [0, a + TAU / 16, 0], () => { f.mark('solid', FLAT, { w: r * 0.72, d: 0.14, high: 1 }); f.within([0, 0, -0.34], FLAT, () => { for (let j = 0; j < 4; j++) f.plank('dark', [-r * 0.3, 0.42, -0.14 + j * 0.095], [r * 0.3, 0.42, -0.14 + j * 0.095], 0.08, 0.03, { tone: 0.7 }); for (const k of [-1, 1]) f.tube('iron', [[k * r * 0.25, 0, 0], [k * r * 0.25, 0.41, 0]], 0.02, 5, { tone: 1.6 }); }); });
    }
    // the lead between the ribs, two of its leaves gone
    if (i !== 3 && !(i === 6 && r > 3)) f.sheet('lead', (u, v) => { const t = mix(a, b, u); const q = [r - 0.1, r * 0.86, r * 0.55, r * 0.18, 0.05]; const h = [H + 0.02, H + 0.5 * s + 0.24, H + 1.25 * s + 0.04, H + 1.9 * s + 0.04, H + 2.5 * s + 0.04]; const k = Math.min(3.999, v * 4); const n = Math.floor(k); const w = Math.cos(TAU / 16) / Math.cos(t - (a + b) / 2); return [mix(q[n], q[n + 1], k - n) * w * Math.sin(t), mix(h[n], h[n + 1], k - n), mix(q[n], q[n + 1], k - n) * w * Math.cos(t)]; }, 3, 8, { w: 2, d: 4, tone: 0.55 });
    // a rose climbing every other post
    if (i % 2) {
      const pts = Array.from({ length: 12 }, (_, j) => { const y = 0.5 + j * 0.3; const t = j * 0.9; const q = r - 0.2 - (y > H ? (y - H) * 0.9 : 0); return [q * Math.sin(a) + 0.1 * Math.cos(t), y, q * Math.cos(a) + 0.1 * Math.sin(t)]; });
      f.tube('bark', pts, (t) => 0.034 * (1 - 0.7 * t), 5, { cap: false, tone: 0.5 });
      for (let j = 1; j < 12; j++) for (let q = 0; q < 3; q++) { const [x, y, z] = pts[j]; const g = [x + f.jit(0.2), y + f.jit(0.18), z + f.jit(0.2)]; if (q === 0) rose(f, g, 0.075 + 0.02 * f.r(), f.r() < 0.3 ? DRY : RED); else f.within(g, [f.r() * 6, f.r() * 6, 0], () => f.sheet('vine', (u, v) => [(u - 0.5) * 0.09 * Math.sin(Math.min(1, v + 0.15) * 2.7), v * 0.13, 0], 2, 2, { w: 0.1, d: 0.1, tone: 0.4 })); }
    }
  }
  f.within([0, H + 2.5 * s, 0], FLAT, () => { f.stone('brass', [0, 0.1, 0], [0.24, 0.24, 0.24], FLAT, { n: 3, round: 1, rough: 0, tone: GILT }); spear(f, [0, 0.1, 0], 0.9); });
  // a lantern hung in the middle over a round table laid for two who never came back
  chain(f, [0, H + 2.4 * s, 0], [0, H - 0.05, 0], 0.03);
  f.within([0, H - 0.6, 0], FLAT, () => lantern(f, 0.52));
  f.mark('lamp', [0, H - 0.5, 0], { power: 1.2, reach: 12 });
  f.within([0, 0.48, 0], FLAT, () => {
    f.tube('iron', [[0, 0, 0], [0, 0.06, 0], [0, 0.7, 0]], [0.3, 0.05, 0.05], 8, { tone: 1.6 });
    f.tube('marble', [[0, 0.7, 0], [0, 0.75, 0]], 0.52, 18, { tone: 0.8 });
    for (const k of [-1, 1]) { f.within([k * 0.95, 0, 0.1 * k], [0, -k * T + 0.2, 0], () => seat(f, [0.3, 0.02, 0.03], { high: 1.05, w: 0.44 })); f.tube('china', [[k * 0.26, 0.76, 0.05], [k * 0.26, 0.77, 0.05], [k * 0.26, 0.83, 0.05]], [0.075, 0.03, 0.045], 10, { cap: false, tone: [2.2, 1.6, 1.6] }); }
    f.tube('china', [[0, 0.75, -0.12], [0, 0.8, -0.12], [0, 0.88, -0.12], [0, 0.93, -0.12]], [0.05, 0.1, 0.09, 0.03], 12, { tone: [2.2, 1.6, 1.6] });
    f.mark('solid', FLAT, { w: 1, d: 1, high: 0.8 });
  });
}
export function roses(f) {
  for (const [x, z, r] of GAZEBOS) f.within([x, 0, z], FLAT, () => gazebo(f, r));
  // low clipped edges round the beds
  const edge = (pts) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); f.within([(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], [0, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0], () => f.sheet('hedge', (u, v) => { const q = [[-0.2, -0.05], [-0.2, 0.34], [-0.14, 0.42], [0.14, 0.42], [0.2, 0.34], [0.2, -0.05]][Math.round(v * 5)]; const s = (u - 0.5) * (L + 0.3); return [s, q[1] + 0.04 * f.lump(s * 2 + a[0], 3), -q[0] * (1 + 0.2 * f.lump(s * 3, a[1]))]; }, Math.max(2, Math.round(L / 0.6)), 5, { w: L, d: 1.2, spread: 0.06 })); } };
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const P = (x, z) => [63 + a * x, 80 + b * z];
    const arc = Array.from({ length: 9 }, (_, i) => { const t = mix(Math.asin(9.4 / 16.4), Math.acos(9 / 16.4), i / 8); return P(16.4 * Math.cos(t), 16.4 * Math.sin(t)); });
    const line = [P(27, 9.4), P(27, 27.4), P(9, 27.4), arc.at(-1)];
    edge([...line, ...[...arc].reverse()]);
    edge([arc[0], P(27, 9.4)]);
    // a statue in the middle of each quarter, no two alike
    f.within([63 + a * 18, 0, 80 + b * 18.4], [0, Math.atan2(-a, -b), 0], () => { statue(f, 1.9, { wings: a * b > 0, holds: a > 0 ? 'hands' : 'sword', foot: 1, kind: 'stone', tone: 0.62 }); f.mark('solid', FLAT, { w: 1, d: 1, high: 2.4 }); });
  }
  // rose arches over the ways in, benches and urns by the round walk, a sundial that has no sun
  const arch = (x, z, ry, w, h) => f.within([x, 0, z], [0, ry, 0], () => {
    for (const d of [-0.45, 0.45]) f.tube('iron', Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * Math.PI; return i === 0 ? [-w / 2, 0, d] : i === 18 ? [w / 2, 0, d] : [(-w / 2) * Math.cos(a), h - w / 2 + (w / 2) * Math.sin(a), d]; }), 0.03, 6, { cap: false, tone: 1.6 });
    for (let i = 0; i < 26; i++) { const t = i / 25; const [px, py] = t < 0.3 ? [-w / 2, (t / 0.3) * (h - w / 2)] : t > 0.7 ? [w / 2, ((1 - t) / 0.3) * (h - w / 2)] : [(-w / 2) * Math.cos(((t - 0.3) / 0.4) * Math.PI), h - w / 2 + (w / 2) * Math.sin(((t - 0.3) / 0.4) * Math.PI)]; if (i % 3 === 0) f.tube('iron', [[px, py, -0.45], [px, py, 0.45]], 0.014, 4, { cap: false, tone: 1.6 }); for (let j = 0; j < 7; j++) { const g = [px + f.jit(0.22), py + f.jit(0.2), f.jit(0.55)]; if (j < 2) rose(f, g, 0.08 + 0.03 * f.r(), f.r() < 0.28 ? DRY : RED); else f.within(g, [f.r() * 6, f.r() * 6, 0], () => f.sheet('vine', (u, v) => [(u - 0.5) * 0.11 * Math.sin(Math.min(1, v + 0.15) * 2.7), v * 0.16, 0.02 * v], 2, 2, { w: 0.1, d: 0.1, tone: 0.3 + 0.2 * f.r() })); } }
  });
  arch(28, 80, T, 4, 3.6);
  arch(63, 44, 0, 3.4, 3.4);
  arch(63, 64.5, 0, 3, 3.1);
  arch(63, 95.5, 0, 3, 3.1);
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; f.within([63 + 11.8 * Math.sin(a), 0, 80 + 11.8 * Math.cos(a)], [0, a + Math.PI, 0], () => (i % 2 ? bench(f) : urn(f, 0.95))); }
  for (const z of [111, 49]) f.within([33, 0, z], FLAT, () => { f.tube('stone', [[0, 0, 0], [0, 0.1, 0], [0, 0.2, 0], [0, 0.95, 0], [0, 1.05, 0]], [0.45, 0.42, 0.18, 0.14, 0.34], 12, { tone: 0.6 }); f.tube('brass', [[0, 1.05, 0], [0, 1.08, 0]], 0.28, 18, { tone: GILT }); f.tablet('brass', [[0, 0], [0.24, 0], [0, 0.2]], 0.015, { z: 0.007, tone: GILT }); f.mark('solid', FLAT, { w: 0.6, d: 0.6, high: 1 }); });
}

// ---- the kitchen garden ----

const leafy = (f, p, n, l, tone, { out = 0.6, wide = 0.5 } = {}) => { for (let i = 0; i < n; i++) f.within(p, [0, (i / n) * TAU + f.jit(0.3), 0], () => { const k = l * (0.75 + 0.5 * f.r()); f.sheet('vine', (u, v) => { const t = v * out * 2; return [(u - 0.5) * k * wide * Math.sin(Math.min(1, v + 0.12) * 2.8), k * Math.sin(Math.min(1.7, t * 1.1)) * 0.9, k * v * out + 0.05 * k * Math.sin(u * 9)]; }, 3, 4, { w: 0.2, d: 0.3, tone: tone.map((c) => c * (0.8 + 0.4 * f.r())) }); }); };
const GROW = {
  pumpkins(f, x, z, i) {
    if (i % 3) { leafy(f, [x, 0.05, z], 4, 0.36, [0.5, 0.42, 0.3], { out: 0.8, wide: 1 }); return; }
    const k = 0.32 + 0.26 * f.r();
    f.within([x, k * 0.36, z], [f.jit(0.2), f.r() * 6, f.jit(0.2)], () => {
      f.sheet('petal', (u, v) => { const [a, b] = [u * TAU, (v - 0.5) * Math.PI]; const q = k * (0.92 + 0.1 * Math.abs(Math.cos(a * 5))) * Math.cos(b) ** 0.7; return [q * 0.62 * Math.cos(a), k * 0.46 * Math.sin(b) * (1 - 0.22 * Math.exp(-((Math.abs(v - 0.5) * 2 - 1) ** 2) * 12)), -q * 0.62 * Math.sin(a)]; }, 30, 9, { w: 1, d: 1, loop: true, tone: f.r() < 0.2 ? [0.16, 0.08, 0.03] : [0.62, 0.17, 0.015] });
      f.tube('bark', [[0, k * 0.38, 0], [0.02, k * 0.5, 0.01], [0.07, k * 0.58, 0.03]], [0.035, 0.025, 0.03], 5, { tone: 0.7 });
    });
  },
  cabbages(f, x, z) { const k = 0.2 + 0.08 * f.r(); const t = f.r() < 0.35 ? [0.5, 0.14, 0.34] : [0.7, 1.0, 0.7]; f.stone('vine', [x, 0.03 + k * 0.7, z], [k * 1.3, k * 1.2, k * 1.3], FLAT, { n: 3, round: 1, rough: 0.12, tone: t.map((c) => c * 0.8) }); leafy(f, [x, 0.02, z], 7, k * 1.5, t, { out: 0.9, wide: 1.2 }); },
  leeks(f, x, z) { f.tube('wax', [[x, 0, z], [x, 0.16, z]], 0.02, 6, { tone: [0.6, 0.7, 0.5] }); leafy(f, [x, 0.14, z], 5, 0.42, [0.5, 0.8, 0.7], { out: 0.35, wide: 0.16 }); },
  beetroots(f, x, z) { f.stone('petal', [x, 0.03, z], [0.12, 0.12, 0.12], FLAT, { n: 2, round: 1, tone: [0.12, 0.005, 0.03] }); leafy(f, [x, 0.06, z], 5, 0.26, [0.6, 0.34, 0.3], { out: 0.5, wide: 0.45 }); },
  carrots(f, x, z) { f.tube('petal', [[x, -0.02, z], [x, 0.06, z]], [0.028, 0.034], 6, { tone: [0.75, 0.18, 0.02] }); leafy(f, [x, 0.05, z], 6, 0.3, [0.6, 0.9, 0.5], { out: 0.45, wide: 0.12 }); },
  corn(f, x, z) { const h = 1.5 + 0.5 * f.r(); const l = f.jit(0.12); f.tube('vine', [[x, 0, z], [x + l * 0.5, h * 0.5, z], [x + l, h, z + 0.05]], [0.022, 0.018, 0.008], 5, { cap: false, tone: [1.4, 1.0, 0.7] }); for (let i = 0; i < 5; i++) leafy(f, [x + l * 0.5, 0.25 + (i * h) / 6, z], 1, 0.7, [1.3, 0.95, 0.6], { out: 0.75, wide: 0.12 }); f.stone('petal', [x + l * 0.6 + 0.05, h * 0.6, z], [0.07, 0.22, 0.07], [0, 0, -0.3], { n: 2, round: 0.9, tone: [0.7, 0.42, 0.08] }); },
  sunflowers(f, x, z) { const h = 1.6 + 0.6 * f.r(); f.tube('vine', [[x, 0, z], [x, h * 0.7, z], [x + 0.05, h, z + 0.05], [x + 0.08, h - 0.12, z + 0.22]], [0.028, 0.024, 0.02, 0.018], 5, { cap: false, tone: [0.9, 0.62, 0.4] }); f.within([x + 0.08, h - 0.16, z + 0.24], [0.9, f.jit(0.4), 0], () => { f.tube('char', [[0, 0, 0], [0, 0, 0.04]], [0.15, 0.13], 10, { tone: 2 }); for (let i = 0; i < 13; i++) f.within(FLAT, [0, 0, (i / 13) * TAU], () => f.sheet('petal', (u, v) => [(u - 0.5) * 0.07 * Math.sin(v * 2.9 + 0.2), 0.12 + v * 0.13, 0.02 - 0.05 * v * v], 2, 2, { w: 0.1, d: 0.1, tone: [0.42, 0.2, 0.02] })); }); leafy(f, [x, h * 0.35, z], 2, 0.4, [0.7, 0.5, 0.35], { out: 0.9, wide: 0.7 }); },
  tomatoes(f, x, z) { f.tube('wood', [[x, 0, z], [x, 1.25, z]], 0.014, 5, { tone: 0.8 }); for (let i = 0; i < 4; i++) leafy(f, [x, 0.2 + i * 0.26, z], 3, 0.28, [0.7, 0.9, 0.5], { out: 0.8, wide: 0.6 }); for (let i = 0; i < 5; i++) f.stone('petal', [x + f.jit(0.13), 0.3 + 0.7 * f.r(), z + f.jit(0.13)], [0.075, 0.07, 0.075], FLAT, { n: 2, round: 1, rough: 0, tone: f.r() < 0.3 ? [0.3, 0.2, 0.02] : [0.6, 0.02, 0.01] }); },
  beans(f, x, z, i) { const k = i % 2 ? 1 : -1; f.tube('wood', [[x, 0, z], [x, 1.9, z + k * 0.3]], 0.013, 5, { tone: 0.8 }); f.tube('vine', Array.from({ length: 12 }, (_, j) => { const y = j * 0.15; return [x + 0.04 * Math.cos(j * 1.4), y, z + (k * 0.3 * y) / 1.9 + 0.04 * Math.sin(j * 1.4)]; }), 0.008, 4, { cap: false, tone: 0.7 }); for (let j = 0; j < 5; j++) leafy(f, [x, 0.3 + j * 0.32, z + (k * 0.3 * (0.3 + j * 0.32)) / 1.9], 2, 0.16, [0.7, 0.9, 0.5], { out: 1, wide: 0.8 }); },
};
const STEP = { pumpkins: [1.05, 1.2], cabbages: [0.8, 0.85], leeks: [0.4, 0.75], beetroots: [0.45, 0.75], carrots: [0.38, 0.7], corn: [0.7, 0.95], sunflowers: [0.85, 1.2], tomatoes: [0.85, 1.2], beans: [0.55, 1.2] };
// a house of glass panes in an iron frame: a barrel roof over straight sides, w across x and d along z, wall high
function glazing(f, w, d, wall, rise, { gap = 1.1, bays = 6, out = [], broken = 0.06 } = {}) {
  const P = (t) => { const s = wall / (wall * 2 + w * 1.25); return t < s ? [-w / 2, (wall * t) / s] : t > 1 - s ? [w / 2, (wall * (1 - t)) / s] : [(-w / 2) * Math.cos(((t - s) / (1 - 2 * s)) * Math.PI), wall + rise * Math.sin(((t - s) / (1 - 2 * s)) * Math.PI)]; };
  const n = Math.max(3, Math.round(d / gap));
  const m = 2 * Math.round(bays);
  const sill = 0.55;
  const open = (x, y, z) => out.some((q) => (q.side === 'w' ? x < -w / 2 + 0.2 : x > w / 2 - 0.2) && Math.abs(z - q.c) < q.w / 2 && y < q.h);
  const T0 = Array.from({ length: m + 1 }, (_, j) => j / m);
  for (let i = 0; i <= n; i++) { const z = mix(-d / 2, d / 2, i / n); const big = i % 4 === 0; const pts = Array.from({ length: 29 }, (_, j) => { const [x, y] = P(j / 28); return [x, y, z]; }); f.sweep('iron', pts, big ? 0.12 : 0.05, big ? 0.14 : 0.06, [0, 0, 1], { tone: big ? 1.5 : 1.7 }); }
  for (const t of T0) { const [x, y] = P(t); if (y < sill) continue; f.tube('iron', [[x, y, -d / 2], [x, y, d / 2]], 0.022, 5, { cap: false, tone: 1.7 }); }
  // the panes, dusty, some gone
  for (let i = 0; i < n; i++) for (let j = 0; j < 14; j++) {
    const [t0, t1] = [j / 14, (j + 1) / 14];
    const [z0, z1] = [mix(-d / 2, d / 2, i / n), mix(-d / 2, d / 2, (i + 1) / n)];
    const [a, b] = [P(t0), P(t1)];
    if (Math.max(a[1], b[1]) < sill || open((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (z0 + z1) / 2) || f.r() < broken) continue;
    f.sheet('glasspane', (u, v) => [mix(a[0], b[0], u), Math.max(sill, mix(a[1], b[1], u)), mix(z0, z1, v)], 1, 1, { w: 1, d: 1, tone: 0.7 + 0.5 * f.r(), spread: 0 });
  }
  for (const k of [-1, 1]) {
    let runs = [[-d / 2, d / 2]];
    for (const q of out) if ((q.side === 'e') === (k > 0) && q.side !== 'n') runs = runs.flatMap(([p, r]) => [[p, q.c - q.w / 2], [q.c + q.w / 2, r]]);
    for (const [p, r] of runs) f.block('brick', [(k * w) / 2, sill / 2 - 0.05, (p + r) / 2], [0.3, sill + 0.1, r - p], FLAT, { bevel: 0.03, tone: 0.6 });
  }
  // its two ends, filled with panes round a door if there is one
  for (const k of [-1, 1]) {
    const door = k < 0 && out.some((q) => q.side === 'n');
    f.within([0, 0, (k * d) / 2], [0, k > 0 ? 0 : Math.PI, 0], () => {
      for (const s of [-1, 1]) f.block('brick', [s * (w / 4 + (door ? 0.5 : 0)), sill / 2 - 0.05, 0], [w / 2 - (door ? 1 : 0), sill + 0.1, 0.3], FLAT, { bevel: 0.03, tone: 0.6 });
      const top = (x) => wall + rise * Math.sqrt(Math.max(0, 1 - ((2 * x) / w) ** 2));
      const c = Math.round(w / 0.9);
      for (let i = 0; i <= c; i++) { const x = mix(-w / 2, w / 2, i / c); if (door && Math.abs(x) < 0.95) continue; f.tube('iron', [[x, sill, 0], [x, top(x), 0]], i % 3 ? 0.018 : 0.035, 5, { cap: false, tone: 1.7 }); }
      for (let y = sill + 1; y < wall + rise - 0.3; y += 1) { const e = y < wall ? w / 2 : (w / 2) * Math.sqrt(Math.max(0, 1 - ((y - wall) / rise) ** 2)); for (const [a, b] of door && y < 2.7 ? [[-e, -1], [1, e]] : [[-e, e]]) f.tube('iron', [[a, y, 0], [b, y, 0]], 0.02, 5, { cap: false, tone: 1.7 }); }
      for (let i = 0; i < c; i++) { const [a, b] = [mix(-w / 2, w / 2, i / c), mix(-w / 2, w / 2, (i + 1) / c)]; const lo = door && Math.abs((a + b) / 2) < 1 ? 2.8 : sill; f.sheet('glasspane', (u, v) => { const x = mix(a, b, u); return [x, mix(lo, top(x), v), 0]; }, 1, 3, { w: 1, d: 2, tone: 0.8, flip: true, spread: 0.2 }); }
      if (door) for (const s of [-1, 1]) f.block('iron', [s * 1, 1.4, 0], [0.12, 2.8, 0.16], FLAT, { bevel: 0.02, tone: 1.6 });
    });
  }
}
export function kitchen(f) {
  for (const b of BEDS) {
    // boards round the bed, and the soil heaped in it
    for (const k of [-1, 1]) { f.plank('dark', [b.x - b.w / 2, 0.1, b.z + (k * b.d) / 2], [b.x + b.w / 2, 0.1, b.z + (k * b.d) / 2], 0.05, 0.3, { n: [0, 1, 0], tone: 0.8 }); f.plank('dark', [b.x + (k * b.w) / 2, 0.1, b.z - b.d / 2], [b.x + (k * b.w) / 2, 0.1, b.z + b.d / 2], 0.05, 0.3, { n: [0, 1, 0], tone: 0.8 }); }
    const [sx, sz] = STEP[b.of];
    const rows = Math.floor((b.d - 0.5) / sz);
    f.sheet('dirt', (u, v) => { const [x, z] = [(u - 0.5) * b.w, (v - 0.5) * b.d]; const e = Math.min(1, Math.min(b.w / 2 - Math.abs(x), b.d / 2 - Math.abs(z)) / 0.25); return [b.x + x, 0.05 + e * (0.1 + 0.07 * Math.cos(((z / sz) * TAU)) + 0.05 * f.lump(x * 3, z * 3)), b.z + z]; }, 26, rows * 6, { w: b.w, d: b.d, tone: 0.42 });
    f.within([b.x, 0.16, b.z], FLAT, () => {
      let i = 0;
      for (let r = 0; r < rows; r++) for (let x = -b.w / 2 + 0.5; x < b.w / 2 - 0.3; x += sx) { i++; if (f.r() < 0.12) continue; GROW[b.of](f, x + f.jit(0.06), (r - (rows - 1) / 2) * sz + f.jit(0.05), i); }
      // its name on a stake
      f.within([-b.w / 2 + 0.25, 0, b.d / 2 - 0.2], [-0.2, 0.3, 0.05], () => { f.plank('wood', [0, 0, 0], [0, 0.4, 0], 0.03, 0.02, { n: [0, 0, 1] }); f.plank('wood', [-0.12, 0.42, 0.01], [0.12, 0.42, 0.01], 0.12, 0.015, { n: [0, 0, 1], tone: 1.1 }); });
      if (['corn', 'beans', 'tomatoes', 'sunflowers'].includes(b.of)) f.mark('solid', FLAT, { w: b.w - 0.4, d: b.d - 0.4, high: 1 });
    });
  }
  // the greenhouse
  f.within([GREENHOUSE.x, 0, GREENHOUSE.z], [0, T, 0], () => {
    // turned: its long way runs along x
    const [w, d] = [GREENHOUSE.d, GREENHOUSE.w];
    f.sheet('slab', (u, v) => [mix(-w / 2, w / 2, u), 0.08, mix(-d / 2, d / 2, v)], 4, 8, { w, d, tone: 0.55 });
    glazing(f, w, d, 1.9, 1.7, { gap: 0.78, bays: 6, out: [] });
    // a door frame in its east end
    for (const k of [-1, 1]) { f.within([k * (w / 2 - 0.95), 0, -0.2], FLAT, () => { f.mark('solid', [0, 0.4, 0], { w: 1.3, d: d - 2.4, high: 0.9 }); for (const y of [0.45, 0.88]) for (let i = 0; i < 6; i++) f.plank('wood', [-0.55 + i * 0.22, y, -d / 2 + 1.2], [-0.55 + i * 0.22, y, d / 2 - 1.2], 0.2, 0.03, { tone: 0.8 }); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) f.plank('wood', [s * 0.52, 0, mix(-d / 2 + 1.4, d / 2 - 1.4, i / 5)], [s * 0.52, 0.88, mix(-d / 2 + 1.4, d / 2 - 1.4, i / 5)], 0.06, 0.06, { n: [1, 0, 0], tone: 0.7 }); for (let i = 0; i < 22; i++) { const [x, z, y] = [f.jit(0.45), mix(-d / 2 + 1.4, d / 2 - 1.4, (i + 0.5) / 22), i % 5 === 4 ? 0.46 : 0.9]; const r = 0.08 + 0.05 * f.r(); f.tube('brick', [[x, y, z], [x, y + r * 1.8, z], [x, y + r * 2.1, z]], [r * 0.7, r, r * 1.12], 9, { tone: [1.5, 0.95, 0.75], capTone: 0.25 }); const dead = f.r() < 0.4; leafy(f, [x, y + r * 2, z], 5, 0.2 + 0.2 * f.r(), dead ? [0.9, 0.55, 0.35] : [0.7, 1, 0.55], { out: 0.6, wide: 0.5 }); if (!dead && i % 3 === 0) rose(f, [x + f.jit(0.06), y + r * 2 + 0.26, z], 0.06, RED); } }); }
    for (const z of [-4, 0, 4]) { chain(f, [0, 3.5, z], [0, 2.75, z], 0.02); f.within([0, 2.3, z], FLAT, () => lantern(f, 0.4)); }
    f.mark('lamp', [0, 2.2, 0], { power: 1.3, reach: 11 });
    for (let i = 0; i < 8; i++) { const [x, z] = [(i % 2 ? 1 : -1) * 1.3, mix(-5.4, 5.4, i / 7)]; chain(f, [x, 3.0, z], [x, 2.45, z], 0.014); f.tube('vine', [[x, 2.28, z], [x, 2.36, z], [x, 2.46, z]], [0.08, 0.17, 0.19], 9, { tone: [0.6, 0.45, 0.25] }); leafy(f, [x, 2.42, z], 9, 0.42, f.r() < 0.5 ? [0.9, 0.55, 0.35] : [0.6, 0.95, 0.5], { out: 1.2, wide: 0.3 }); }
  });
  // a scarecrow in rags with a pumpkin for a head, lit from within
  f.within([-95.5, 0, -23], [0, 0.4, 0.05], () => {
    f.tube('wood', [[0, 0, 0], [0, 1.95, 0]], 0.04, 6, { tone: 0.7 });
    f.tube('wood', [[-0.85, 1.45, 0], [0.85, 1.5, 0]], 0.03, 6, { tone: 0.7 });
    f.sheet('cloth', (u, v) => { const a = u * TAU; const r = mix(0.2, 0.42 + 0.06 * Math.sin(a * 5), v); return [r * 1.2 * Math.cos(a), 1.58 - 1.05 * v - 0.12 * Math.abs(Math.sin(a * 4)) * v, -r * 0.7 * Math.sin(a)]; }, 26, 8, { w: 2, d: 1, loop: true, tone: [0.2, 0.14, 0.12] });
    for (const k of [-1, 1]) f.sheet('cloth', (u, v) => { const a = u * TAU; const r = mix(0.12, 0.17, v); return [k * (0.16 + 0.62 * v), 1.47 + r * Math.sin(a) - 0.14 * v * (Math.sin(a) < 0 ? 1.6 : 0), r * Math.cos(a) * k]; }, 12, 5, { w: 1, d: 1, loop: true, tone: [0.2, 0.14, 0.12] });
    for (const k of [-1, 1]) for (let i = 0; i < 7; i++) f.tube('wood', [[k * 0.78, 1.48, f.jit(0.04)], [k * (0.92 + 0.12 * f.r()), 1.4 + f.jit(0.12), f.jit(0.14)]], [0.008, 0.003], 3, { tone: 1.5 });
    f.within([0, 1.9, 0.02], [0.12, 0, 0.1], () => {
      f.sheet('petal', (u, v) => { const [a, b] = [u * TAU, (v - 0.5) * Math.PI]; const q = 0.24 * (0.93 + 0.08 * Math.abs(Math.cos(a * 5))) * Math.cos(b) ** 0.7; return [q * Math.cos(a), 0.2 * Math.sin(b), -q * Math.sin(a)]; }, 30, 12, { w: 1, d: 1, loop: true, tone: [0.55, 0.15, 0.015] });
      for (const [pts] of [[[[-0.12, 0.03], [-0.03, 0.02], [-0.07, 0.09]]], [[[0.03, 0.02], [0.12, 0.03], [0.07, 0.09]]], [[[-0.12, -0.05], [-0.04, -0.03], [0.04, -0.03], [0.12, -0.05], [0.05, -0.1], [-0.05, -0.1]]]]) f.pane('candle', pts, 0.236);
      f.tube('char', [[0, 0.17, 0], [0, 0.19, 0], [0, 0.2, 0], [0.03, 0.5, -0.05]], [0.36, 0.34, 0.2, 0.03], 12, { tone: 2.2 });
    });
    f.mark('lamp', [0, 1.95, 0.5], { power: 0.4, reach: 6 });
    f.mark('solid', FLAT, { w: 0.4, d: 0.4, high: 2 });
  });
  // the well, its bucket down, and a barrow
  f.within([WELL[0], 0, WELL[1]], FLAT, () => {
    f.tube('cobble', [[0, -0.2, 0], [0, 0.82, 0]], 1.05, 20, { cap: false, tone: 0.9 });
    f.tube('stone', ring(0.93, 22).map(([a, b]) => [a, 0.86, b]), 0.17, 7, { cap: false, tone: 0.65 });
    f.tube('void', [[0, 0.3, 0], [0, 0.32, 0]], 0.8, 18);
    f.sheet('cobble', (u, v) => [0.78 * Math.cos(u * TAU), mix(0.84, 0.3, v), 0.78 * Math.sin(u * TAU)], 20, 2, { w: 5, d: 1, loop: true, flip: true, tone: 0.5 });
    for (const k of [-1, 1]) f.plank('dark', [k * 0.95, 0.6, 0], [k * 0.95, 2.3, 0], 0.14, 0.14, { n: [0, 0, 1], tone: 0.7 });
    f.tube('log', [[-0.95, 1.75, 0], [0.95, 1.75, 0]], 0.09, 9, { tone: 0.8 });
    f.tube('iron', [[0.95, 1.75, 0], [1.2, 1.75, 0], [1.2, 1.5, 0], [1.4, 1.5, 0]], 0.02, 6, { tone: 1.6 });
    chain(f, [0.1, 1.66, 0.05], [0.1, 0.5, 0.05], 0.03);
    for (const k of [-1, 1]) f.sheet('shingle', (u, v) => [mix(-1.25, 1.25, u), 2.9 - 0.75 * v, k * 0.95 * v], 7, 4, { w: 2.5, d: 1.2, flip: k > 0, tone: 0.55 });
    f.mark('solid', FLAT, { w: 2, d: 2, high: 0.9 });
  });
  f.within([-92.6, 0, -9.6], [0, 0.7, 0], () => { f.tube('wood', [[-0.28, 0.5, 0.75], [-0.2, 0.32, -0.55]], 0.025, 6, { tone: 0.8 }); f.tube('wood', [[0.28, 0.5, 0.75], [0.2, 0.32, -0.55]], 0.025, 6, { tone: 0.8 }); for (const flip of [false, true]) f.sheet('wood', (u, v) => [mix(-0.32, 0.32, u) * (1 + 0.3 * v), 0.34 + 0.32 * v * Math.abs(2 * u - 1) ** 2 + (flip ? 0 : 0.03) + 0.05, mix(-0.55, 0.3, v)], 8, 5, { w: 0.8, d: 0.9, tone: 0.8, flip }); f.tube('iron', ring(0.2, 16).map(([a, b]) => [0, 0.2 + a, -0.62 + b]), 0.025, 6, { cap: false, tone: 1.6 }); for (const k of [-1, 1]) f.plank('wood', [k * 0.22, 0, 0.2], [k * 0.24, 0.42, 0.2], 0.05, 0.04, { tone: 0.8 }); for (let i = 0; i < 4; i++) GROW.pumpkins(f, f.jit(0.15), f.jit(0.2), 0); f.mark('solid', FLAT, { w: 0.8, d: 1.5, high: 0.6 }); });
}

// ---- the glass house ----

// a palm: a ringed trunk leaning, its fronds arching; dead ones hang brown
function palm(f, h, dead = 0.3) {
  const lean = f.jit(0.35);
  const at = (t) => [lean * t * t * h * 0.4, h * t, 0.12 * Math.sin(t * 3)];
  f.tube('bark', Array.from({ length: 13 }, (_, i) => at(i / 12)), (t) => 0.19 * (1 - 0.35 * t) * (1 + 0.12 * (Math.round(t * 12) % 2)), 9, { rough: 0.1, tone: 0.7 });
  const top = at(1);
  for (let i = 0; i < 15; i++) {
    const [a, l, drop] = [i * 2.4, 1.7 + 0.8 * f.r(), f.r() < dead ? 1.6 : 0.65 + 0.4 * f.r()];
    const tone = drop > 1.2 ? [0.8, 0.5, 0.3] : [0.5, 0.85, 0.4];
    const rib = (t) => [l * t * Math.cos(t * drop * 0.55), 0.5 * Math.sin(t * 1.5) * (drop > 1.2 ? 0 : 1) - drop * t * t * l * 0.55, 0];
    f.within(top, [0, a, 0], () => {
      f.tube('vine', Array.from({ length: 7 }, (_, j) => rib(j / 6)), (t) => 0.022 * (1 - 0.8 * t), 4, { cap: false, tone });
      for (const k of [-1, 1]) f.sheet('vine', (u, v) => { const p = rib(0.12 + 0.88 * u); const w = 0.44 * Math.sin(Math.min(1, u * 1.15 + 0.08) * 3.0) * v; return [p[0] + 0.24 * v * w, p[1] - 0.5 * w * w - 0.1 * w, k * w]; }, 26, 2, { w: 1, d: 0.4, tone, flip: k > 0, spread: 0.1, skip: (u, v) => v > 0.12 && ((u * 26) % 1) > 0.62 });
    });
  }
}
export function palms(f) {
  f.within([PALMS.x, 0, PALMS.z], FLAT, () => {
    const { w, d } = PALMS;
    f.sheet('flag', (u, v) => [mix(-w / 2, w / 2, u), 0.08, mix(-d / 2, d / 2, v)], 8, 14, { w, d, tone: 0.75 });
    glazing(f, w, d, 3.6, 4.4, { gap: 1.17, bays: 8, out: [{ side: 'w', c: 0, w: 2.6, h: 3.4 }, { side: 'n', c: 0, w: 2, h: 2.8 }], broken: 0.04 });
    // the dome over its middle, on a drum of glass
    const R = 3.4;
    f.within([0, 7.7, 0], FLAT, () => {
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; f.tube('iron', [[R, 0, 0], [R, 1.3, 0], ...Array.from({ length: 8 }, (_, j) => { const t = ((j + 1) / 8) * T; return [R * Math.cos(t), 1.3 + 2.9 * Math.sin(t), 0]; })].map(([x, y]) => [x * Math.cos(a), y, x * Math.sin(a)]), i % 4 ? 0.035 : 0.06, 5, { cap: false, tone: 1.6 }); }
      for (const [y, r] of [[0, R], [1.3, R], [2.8, R * 0.86], [3.75, R * 0.54]]) f.tube('iron', ring(r, 28).map(([a, b]) => [a, y, b]), 0.05, 6, { cap: false, tone: 1.6 });
      f.sheet('glasspane', (u, v) => { const a = u * TAU; const [r, y] = v < 0.3 ? [R, (1.3 * v) / 0.3] : [R * Math.cos(((v - 0.3) / 0.7) * T), 1.3 + 2.9 * Math.sin(((v - 0.3) / 0.7) * T)]; return [r * Math.cos(a), y, -r * Math.sin(a)]; }, 32, 10, { w: 20, d: 6, loop: true, tone: 0.9, spread: 0 });
      f.within([0, 4.2, 0], FLAT, () => { f.stone('brass', [0, 0.14, 0], [0.36, 0.36, 0.36], FLAT, { n: 3, round: 1, rough: 0, tone: GILT }); spear(f, [0, 0.2, 0], 1.3); });
    });
    // beds down both sides kerbed in stone, a round pool under the dome
    for (const k of [-1, 1]) for (const b of [-1, 1]) {
      const [x, z] = [k * 5.6, b * 7.6];
      f.block('stone', [x, 0.2, z], [3.6, 0.4, 9.6], FLAT, { bevel: 0.05, tone: 0.55 });
      f.sheet('dirt', (u, v) => [x + mix(-1.65, 1.65, u), 0.42 + 0.12 * f.lump(u * 6 + k * 9, v * 14 + b * 5), z + mix(-4.65, 4.65, v)], 7, 16, { w: 3.4, d: 9.4, tone: 0.4 });
      f.mark('solid', [x, 0.2, z], { w: 3.6, d: 9.6, high: 0.5 });
      for (let i = 0; i < 3; i++) f.within([x + f.jit(0.7), 0.42, z + (i - 1) * 3.1 + f.jit(0.5)], [0, f.r() * 6, 0], () => palm(f, 2.6 + 2.4 * f.r(), i === 1 ? 0.7 : 0.25));
      for (let i = 0; i < 26; i++) { const p = [x + f.jit(1.5), 0.45, z + f.jit(4.4)]; const dry = f.r() < 0.4; leafy(f, p, 7, 0.45 + 0.4 * f.r(), dry ? [0.85, 0.5, 0.3] : [0.45, 0.85, 0.45], { out: 0.7, wide: 0.3 + 0.35 * f.r() }); if (i % 3 === 0) rose(f, [p[0], 0.95 + 0.2 * f.r(), p[2]], 0.09, dry ? DRY : [[0.4, 0.01, 0.02], [0.55, 0.16, 0.02], [0.3, 0.02, 0.2]][i % 9 / 3]); }
    }
    f.tube('stone', ring(2.1, 28).map(([a, b]) => [a, 0.3, b]), 0.24, 7, { cap: false, tone: 0.65 });
    f.tube('puddle', [[0, 0.2, 0], [0, 0.3, 0]], 2.05, 24);
    f.mark('solid', FLAT, { w: 3.8, d: 3.8, high: 0.6 });
    for (let i = 0; i < 9; i++) { const [a, r] = [i * 2.4, 0.6 + 1.1 * f.r()]; f.sheet('vine', (u, v) => [r * Math.cos(a) + 0.26 * (1 - v) * Math.cos(u * TAU * 0.92), 0.315, r * Math.sin(a) - 0.26 * (1 - v) * Math.sin(u * TAU * 0.92)], 12, 2, { w: 0.5, d: 0.3, tone: 0.45 }); if (i % 3 === 0) rose(f, [r * Math.cos(a), 0.4, r * Math.sin(a)], 0.12, [0.6, 0.35, 0.3]); }
    f.within([0, 0.2, 0], FLAT, () => statue(f, 1.7, { holds: 'hands', wings: true, foot: 0.8, kind: 'marble' }));
    // hanging lanterns and baskets, iron benches
    for (const [x, z] of [[0, -9.5], [0, 9.5], [-5.6, 0], [5.6, 0]]) { chain(f, [x, x ? 6.4 : 7.9, z], [x, 3.6, z], 0.03); f.within([x, 2.95, z], FLAT, () => lantern(f, 0.6)); f.mark('lamp', [x, 3, z], { power: 1.35, reach: 12 }); }
    for (const z of [-5.5, 5.5]) for (const x of [-2, 2]) { chain(f, [x, 7.7, z], [x, 4.2, z], 0.018); f.tube('vine', [[x, 3.9, z], [x, 4.05, z], [x, 4.2, z]], [0.12, 0.3, 0.33], 10, { tone: [0.6, 0.45, 0.25] }); leafy(f, [x, 4.15, z], 12, 0.8, [0.5, 0.8, 0.42], { out: 1.3, wide: 0.25 }); }
    for (const k of [-1, 1]) f.within([k * 2.9, 0.08, 11.2], [0, -k * T, 0], () => bench(f, 1.6));
  });
}

// ---- the byre, long empty ----

export function byre(f) {
  f.within([BYRE.x, 0, BYRE.z], FLAT, () => {
    const { w, d } = BYRE;
    const H = 3.1;
    const wall = (p, ry, W, holes, gabled) => f.within(p, [0, ry, 0], () => {
      let runs = [[-W / 2, W / 2]];
      for (const h of holes.filter((q) => q.door)) runs = runs.flatMap(([a, b]) => (h.u - h.w / 2 > a && h.u + h.w / 2 < b ? [[a, h.u - h.w / 2], [h.u + h.w / 2, b]] : [[a, b]]));
      for (const [a, b] of runs) f.block('cobble', [(a + b) / 2, H / 2 - 0.1, -0.22], [b - a, H + 0.2, 0.44], FLAT, { bevel: 0.03, tone: 0.85 });
      for (const h of holes) if (h.door) f.block('dark', [h.u, h.h + 0.15, -0.2], [h.w + 0.5, 0.3, 0.54], FLAT, { bevel: 0.03, tone: 0.6 }), f.block('cobble', [h.u, (h.h + 0.3 + H) / 2, -0.22], [h.w, H - h.h - 0.3, 0.44], FLAT, { bevel: 0.02, tone: 0.85 });
      else { f.pane('lancet', outline({ w: 0.7, h: 1.1 }).map(([x, y]) => [x + h.u, y + 1.2]), 0.012, [h.u, 0]); f.sweep('dark', outline({ w: 0.7, h: 1.1 }, 0.05).map(([x, y]) => [x + h.u, y + 1.2, 0]), 0.12, 0.09, [0, 0, 1], { tone: 0.7 }); }
      if (gabled) { f.tablet('cobble', [[-W / 2, 0], [W / 2, 0], [0, 3.5]].map(([x, y]) => [x, y + H - 0.02]), 0.44, { z: 0, bevel: 0.01, tone: 0.85 }); for (let i = 0; i < 3; i++) f.block('dark', [0, H + 0.1 + i * 1.05, 0.03], [W * (1 - i * 0.3), 0.2, 0.1], FLAT, { bevel: 0.02, tone: 0.6 }); f.block('dark', [0, H + 1.7, 0.03], [0.2, 3.3, 0.1], FLAT, { bevel: 0.02, tone: 0.6 }); }
    });
    wall([-w / 2, 0, 0], -T, d, [{ u: 0, w: 2.6, h: 2.6, door: true }, { u: 6 }, { u: -6 }]);
    wall([w / 2, 0, 0], T, d, [{ u: 0 }, { u: 5 }, { u: -5 }]);
    wall([0, 0, d / 2], 0, w - 0.8, [{ u: 0 }], true);
    wall([0, 0, -d / 2], Math.PI, w - 0.8, [{ u: 0 }], true);
    // roof inside and out, on trusses
    for (const k of [-1, 1]) for (const [kind, y, flip] of [['shingle', 0.16, k < 0], ['dark', 0, k > 0]]) f.sheet(kind, (u, v) => [k * (w / 2 + 0.5) * (1 - v), H - 0.3 + y + 3.95 * v + (kind === 'shingle' ? 0.05 * ((v * 16) % 1) : 0), mix(-d / 2 - 0.4, d / 2 + 0.4, u)], 14, kind === 'shingle' ? 32 : 4, { w: d, d: 6, flip, tone: kind === 'shingle' ? 0.5 : 0.6 });
    f.block('dark', [0, H + 3.72, 0], [0.4, 0.2, d + 0.9], FLAT, { bevel: 0.04, tone: 0.6 });
    for (let i = 0; i < 5; i++) { const z = mix(-8, 8, i / 4); f.plank('dark', [-w / 2, H - 0.1, z], [w / 2, H - 0.1, z], 0.22, 0.2, { tone: 0.7 }); f.plank('dark', [0, H, z], [0, H + 3.5, z], 0.18, 0.16, { n: [0, 0, 1], tone: 0.7 }); for (const k of [-1, 1]) f.plank('dark', [k * 0.1, H + 0.6, z], [k * 2.4, H + 1.8, z], 0.14, 0.12, { n: [0, 0, 1], tone: 0.7 }); }
    f.sheet('dirt', (u, v) => [mix(-w / 2, w / 2, u), 0.06 + 0.04 * f.lump(u * 20, v * 40), mix(-d / 2, d / 2, v)], 14, 28, { w, d, tone: 0.45 });
    // stalls down the far side: straw and mangers, nothing left in them
    for (let i = 0; i < 4; i++) {
      const z = -3.2 + i * 3.1;
      f.within([1.5, 0, z - 1.55], FLAT, () => { for (const y of [0.35, 0.8, 1.2]) f.plank('dark', [0, y, 0], [3.2, y, 0], 0.26, 0.05, { n: [0, 0, 1], tone: 0.8 }); f.plank('dark', [0, 0, 0], [0, 1.6, 0], 0.16, 0.16, { n: [0, 0, 1], tone: 0.7 }); f.mark('solid', [1.6, 0.4, 0], { w: 3.2, d: 0.14, high: 1.2 }); });
      f.within([4.3, 0, z], FLAT, () => { f.block('dark', [0, 0.62, 0], [0.6, 0.12, 2.6], FLAT, { bevel: 0.02, tone: 0.8 }); for (const k of [-1, 1]) f.plank('dark', [k * 0.3, 0.55, -1.3], [k * 0.3, 0.55, 1.3], 0.04, 0.4, { n: [0, 1, 0], tone: 0.8 }); for (let j = 0; j < 40; j++) f.tube('wood', [[f.jit(0.28), 0.68, f.jit(1.2)], [f.jit(0.34), 0.8 + 0.12 * f.r(), f.jit(1.28)]], [0.006, 0.003], 3, { cap: false, tone: [2.2, 1.7, 0.8] }); f.mark('solid', [0, 0.4, 0], { w: 0.7, d: 2.6, high: 0.8 }); });
      f.sheet('wood', (u, v) => [mix(1.7, 4, u), 0.1 + 0.1 * f.lump(u * 9 + i, v * 9) * Math.sin(u * 3.1) * Math.sin(v * 3.1), z + mix(-1.3, 1.3, v)], 9, 9, { w: 2.3, d: 2.6, tone: [0.95, 0.72, 0.36] });
    }
    // hay stacked to the beams, a ladder
    for (let i = 0; i < 9; i++) f.within([-3.3 + (i % 3) * 1.15, 0.3 + Math.floor(i / 3) * 0.5, 8.5], [0, f.jit(0.05), 0], () => { f.block('wood', FLAT, [1.1, 0.48, 0.75], FLAT, { bevel: 0.06, wear: 0.02, tone: [2.0, 1.5, 0.72] }); for (const x of [-0.28, 0.28]) f.block('dark', [x, 0, 0], [0.025, 0.5, 0.77], FLAT, { bevel: 0.004 }); });
    f.mark('solid', [-2.2, 0.4, 8.5], { w: 3.6, d: 0.8, high: 1.5 });
    // the pantry behind a half wall at its north end: shelves of jars, hams and sausages, cheeses, sacks and barrels, bread
    f.within([0, 0, -7.1], FLAT, () => {
      for (const [a, b] of [[-4.6, -1], [1, 4.6]]) { f.block('cobble', [(a + b) / 2, 1.2, 1.7], [b - a, 2.4, 0.3], FLAT, { bevel: 0.03, tone: 0.9 }); f.mark('solid', [(a + b) / 2, 0.6, 1.7], { w: b - a, d: 0.34, high: 1.6 }); }
      f.block('dark', [0, 2.5, 1.7], [9.3, 0.24, 0.36], FLAT, { bevel: 0.03, tone: 0.7 });
      f.sheet('flag', (u, v) => [mix(-4.6, 4.6, u), 0.11, mix(-2.5, 1.5, v)], 6, 3, { w: 9, d: 4, tone: 0.7 });
      for (const y of [0.5, 1.05, 1.6, 2.15]) { f.plank('dark', [-4.4, y, -2.25], [4.4, y, -2.25], 0.44, 0.05, { tone: 0.8 }); for (let x = -4.2; x < 4.2; x += 0.24 + 0.16 * f.r()) { const k = f.r(); if (k < 0.62) { const h = 0.16 + 0.12 * f.r(); f.tube(k < 0.3 ? 'petal' : 'china', [0, 0.02, h * 0.75, h * 0.82, h].map((q) => [x, y + 0.03 + q, -2.22]), [0.07, 0.08, 0.08, 0.055, 0.06], 8, { tone: k < 0.1 ? [0.3, 0.01, 0.02] : k < 0.2 ? [0.5, 0.2, 0.02] : k < 0.3 ? [0.12, 0.2, 0.05] : [1.4, 1.2, 1.0], capTone: 0.8 }); } else if (k < 0.8) { f.tube('wax', [[x, y + 0.03, -2.22], [x, y + 0.13, -2.22]], 0.12, 12, { tone: [0.9, 0.62, 0.25], capTone: 1 }); x += 0.1; } else { f.stone('wood', [x, y + 0.09, -2.22], [0.2, 0.13, 0.3], [0, f.jit(0.4), 0], { n: 3, round: 0.9, rough: 0.05, tone: [1.6, 0.9, 0.45] }); } } }
      f.mark('solid', [0, 0.5, -2.25], { w: 9, d: 0.5, high: 1.6 });
      f.plank('iron', [-4.4, 2.72, -0.6], [4.4, 2.72, -0.6], 0.04, 0.04, { tone: 1.6 });
      for (let i = 0; i < 11; i++) { const x = -4 + i * 0.8; f.tube('iron', [[x, 2.72, -0.6], [x, 2.5, -0.6]], 0.008, 4, { tone: 1.6 }); if (i % 3 === 2) for (let j = 0; j < 5; j++) f.stone('petal', [x + 0.03 * Math.sin(j * 2), 2.42 - j * 0.14, -0.6], [0.07, 0.15, 0.07], [0, 0, f.jit(0.2)], { n: 2, round: 1, rough: 0.05, tone: [0.24, 0.05, 0.03] }); else if (i % 3 === 0) { f.tube('petal', [0, 0.08, 0.26, 0.44, 0.58, 0.64].map((q) => [x, 2.5 - q, -0.6]), [0.02, 0.035, 0.11, 0.14, 0.09, 0.02], 9, { tone: [0.32, 0.09, 0.05] }); } else for (let j = 0; j < 6; j++) f.stone('wax', [x + f.jit(0.07), 2.4 - j * 0.08, -0.6 + f.jit(0.06)], [0.08, 0.075, 0.08], FLAT, { n: 2, round: 1, tone: [1, 0.8, 0.65] }); }
      for (const [x, z, k] of [[-3.7, 0.6, 1], [-2.9, 0.9, 0.9], [3.8, 0.7, 1]]) { f.tube('log', [0, 0.1, 0.42, 0.75, 0.85].map((y) => [x, 0.1 + y * k, z]), [0.27, 0.3, 0.35, 0.3, 0.27].map((r) => r * k), 14, { tone: 0.8 }); for (const y of [0.16, 0.6]) f.tube('iron', ring((y < 0.3 ? 0.315 : 0.335) * k, 16).map(([a, b]) => [x + a, 0.12 + y * k, z + b]), 0.018, 4, { cap: false, tone: 1.6 }); f.mark('solid', [x, 0.4, z], { w: 0.7, d: 0.7, high: 0.8 }); }
      for (const [x, z] of [[2.8, 0.9], [3.1, 0.35], [2.4, 0.5]]) f.stone('cloth', [x, 0.36, z], [0.46, 0.58, 0.4], [f.jit(0.1), f.r() * 3, f.jit(0.1)], { n: 5, round: 0.62, rough: 0.07, tone: [0.6, 0.48, 0.32] });
      f.within([0, 2.1, -0.4], FLAT, () => lantern(f, 0.4));
      chain(f, [0, 3.1, -0.4], [0, 2.5, -0.4], 0.02);
      f.mark('lamp', [0, 2.0, -0.2], { power: 0.95, reach: 8 });
    });
    for (const z of [-1, 5.2]) { chain(f, [-0.4, H - 0.2, z], [-0.4, 2.65, z], 0.02); f.within([-0.4, 2.2, z], FLAT, () => lantern(f, 0.42)); f.mark('lamp', [-0.4, 2.2, z], { power: 1, reach: 9 }); }
    f.within([-w / 2 - 0.02, 2.2, 1.9], [0, -T, 0], () => torch(f, [0, 0, 0], 0, { size: 0.5, long: 0.45 }));
    f.mark('lamp', [-w / 2 - 0.9, 2.8, 1.9], { power: 0.9, reach: 11 });
    // the leaves of its door, half shut
    for (const k of [-1, 1]) f.within([-w / 2 - 0.05, 0.06, k * 1.32], [0, -T + k * 1.9, 0], () => { for (const y of [0.4, 2.1]) f.block('dark', [k * 0.63, y, -0.04], [1.22, 0.16, 0.05], FLAT, { bevel: 0.01, tone: 0.7 }); for (let i = 0; i < 5; i++) f.plank('dark', [k * (0.13 + i * 0.25), 0, 0], [k * (0.13 + i * 0.25), 2.5, 0], 0.256, 0.05 + 0.006 * (i % 2), { n: [0, 0, 1], tone: 0.8 }); for (const y of [0.4, 2.1]) f.block('iron', [k * 0.6, y, 0.04], [1.2, 0.1, 0.03], FLAT, { bevel: 0.01, tone: 1.6 }); });
  });
  rails(f, [[88.6, -48], [79.4, -48], [79.4, -40.6]], 1.2);
  rails(f, [[79.4, -35.4], [79.4, -28], [88.6, -28]], 1.2);
}

// ---- the court ----

export function court(f) {
  // the fountain, dry of music: a black still pool, three basins, a robed figure at the top
  f.within([COURT.x, 0, COURT.z], FLAT, () => {
    const R = COURT.basin;
    f.tube('stone', ring(R, 40).map(([a, b]) => [a, 0.42, b]), 0.3, 8, { cap: false, tone: 0.62 });
    f.tube('stone', [[0, -0.2, 0], [0, 0.42, 0]], R + 0.16, 32, { cap: false, tone: 0.5 });
    f.tube('puddle', [[0, 0.1, 0], [0, 0.4, 0]], R - 0.1, 40);
    for (let i = 0; i < 16; i++) f.within(FLAT, [0, (i / 16) * TAU, 0], () => f.block('stone', [0, 0.2, R + 0.2], [0.34, 0.66, 0.24], FLAT, { bevel: 0.05, tone: 0.6 }));
    f.tube('stone', [0.2, 0.5, 0.7, 1.2, 1.3, 1.36].map((y) => [0, y, 0]), [1.0, 0.8, 0.42, 0.36, 0.5, 0.6], 14, { tone: 0.6 });
    for (const [y, r] of [[1.3, 2.1], [2.6, 1.25]]) { f.tube('stone', [y, y + 0.08, y + 0.24, y + 0.42, y + 0.46].map((q) => [0, q, 0]), [0.5, r * 0.62, r * 0.9, r, r * 1.05], 24, { cap: false, tone: 0.65 }); f.tube('puddle', [[0, y + 0.3, 0], [0, y + 0.38, 0]], r * 0.93, 24); }
    f.tube('stone', [[0, 1.6, 0], [0, 2.0, 0], [0, 2.65, 0]], [0.32, 0.24, 0.3], 10, { tone: 0.6 });
    f.within([0, 2.9, 0], [0, 0, 0], () => figure(f, 1.9, { wings: true, holds: 'hands', tone: 0.62 }));
    // threads of water, and roses floating
    for (const [r, y0, y1, n] of [[1.3, 3.02, 1.74, 9], [2.18, 1.74, 0.42, 14]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.2; f.tube('ice', [[r * Math.cos(a), y0, r * Math.sin(a)], [(r + 0.14) * Math.cos(a), mix(y0, y1, 0.4), (r + 0.14) * Math.sin(a)], [(r + 0.17) * Math.cos(a), y1, (r + 0.17) * Math.sin(a)]], [0.022, 0.013, 0.008], 5, { cap: false, tone: [0.5, 0.3, 0.3] }); }
    for (let i = 0; i < 16; i++) { const [a, r] = [i * 2.4, 2.5 + 1.8 * f.r()]; rose(f, [r * Math.cos(a), 0.43, r * Math.sin(a)], 0.09, i % 4 ? RED : DRY); }
    f.mark('solid', FLAT, { w: 2 * R + 0.3, d: R + 1, high: 1 });
    f.within(FLAT, [0, T, 0], () => f.mark('solid', FLAT, { w: 2 * R + 0.3, d: R + 1, high: 1 }));
    f.within(FLAT, [0, T / 2, 0], () => f.mark('solid', FLAT, { w: 1.9 * R, d: R * 1.4, high: 1 }));
    f.within(FLAT, [0, -T / 2, 0], () => f.mark('solid', FLAT, { w: 1.9 * R, d: R * 1.4, high: 1 }));
    for (let i = 0; i < 4; i++) f.within([0, 0, 0], [0, i * T + T / 2, 0], () => f.within([0, 0, 9.4], FLAT, () => { bowl(f, 1.4, { power: 0.8, r: 0.44 }); f.mark('solid', FLAT, { w: 0.8, d: 0.8, high: 1.4 }); }));
  });
  for (const [x, z] of LAMPS) f.within([x, groundAt(x, z), z], [0, x + z, 0], () => lampPost(f));
  for (const { x, z, k } of GLIMS) f.within([x, groundAt(x, z), z], [0, 9 * k, 0], () => glim(f, k));
  // the coach that brought the last guests
  f.within([-10.6, 0, 47.4], [0, 2.3, 0], () => { coach(f, { lit: true }); f.mark('solid', FLAT, { w: 1.7, d: 3.6, high: 2 }); });
  f.mark('lamp', [-10.6, 1.8, 46], { power: 0.6, reach: 6 });
  // statues and urns down the avenue and along the front
  for (const k of [-1, 1]) {
    for (const [i, z] of [97.8].entries()) f.within([k * 10.7, 0, z], [0, -k * 0.7, 0], () => { statue(f, 2.3, { wings: true, holds: 'sword', foot: 1.4, kind: 'stone', tone: 0.6 }); f.mark('solid', FLAT, { w: 1, d: 1, high: 3 + i }); });
    for (const x of [19.4, 34, 49]) f.within([k * x, 0, 31.6], FLAT, () => urn(f, 1.05));
    for (const x of [26, 42]) f.within([k * x, 0, 32.2], [0, 0, 0], () => bench(f, 2));

    // cages hung from posts, long empty
    f.within([k * 17.6, 0, 72.4], [0, -k * 0.7, 0], () => {
      f.plank('dark', [0, -0.4, 0], [0, 4.5, 0], 0.2, 0.2, { tone: 0.6 });
      f.plank('dark', [-0.2, 4.3, 0], [1.5, 4.3, 0], 0.16, 0.16, { tone: 0.6 });
      f.plank('dark', [0.05, 3.4, 0], [0.85, 4.25, 0], 0.11, 0.11, { tone: 0.6 });
      f.within([1.3, 0, 0], [0, 0.5, 0.05], () => gibbet(f, 4.25, 1.8, 0.75));
      f.mark('solid', FLAT, { w: 0.5, d: 0.5, high: 3 });
    });
    // the garden doors' lamps
    f.within([k * 59.4, 2.6, 11.42], FLAT, () => torch(f, [0, 0, 0], 0, { size: 0.5, long: 0.45 }));
    f.mark('lamp', [k * 60, 3.4, 13], { power: 0.9, reach: 10 });
    for (let i = 0; i < 5; i++) f.block('stone', [k * 61, 0.12 + i * 0.12 - 0.3, 13.2 - i * 0.42], [2.8, 0.6 + i * 0.24, 0.8 + (i === 4 ? 1.8 : 0)], FLAT, { bevel: 0.03, tone: 0.55 });
  }
  // the maze's middle: a figure on a high foot with four benches, a bowl of fire each side of the way in
  f.within([MAZE.mid[0], 0, MAZE.mid[1]], FLAT, () => { statue(f, 2.4, { wings: true, holds: 'hands', foot: 1.2, kind: 'stone', tone: 0.62 }); f.mark('solid', FLAT, { w: 1, d: 1, high: 3 }); for (const k of [-1, 1]) { f.within([k * 3.4, 0, 0], [0, k * T, 0], () => bench(f, 1.6)); f.within([k * 3, 0, -2.4], FLAT, () => lampPost(f, 2.9)); } });
  for (const k of [-1, 1]) f.within([MAZE.door + k * 2.4, 0, -50.4], FLAT, () => { bowl(f, 1.5, { power: 0.75, r: 0.42 }); f.mark('solid', FLAT, { w: 0.7, d: 0.7, high: 1.4 }); });
  lodge(f);
}
// the lift's house: a small gothic lodge, its door open to the avenue
function lodge(f) {
  const { x0, x1, z0, z1, door } = LODGE;
  const H = 4.6;
  const [W, D, cz] = [x1 - x0, z1 - z0, (z0 + z1) / 2];
  const hole = { u: 0, y: 0, w: door, h: 3.7 };
  const front = (p, ry, w, open, inward) => f.within(p, [0, ry, 0], () => {
    const e = open ? door / 2 : 0;
    for (const [a, b] of open ? [[-w / 2, -e], [e, w / 2]] : [[-w / 2, w / 2]]) f.sheet('ashlar', (u, v) => [mix(a, b, u), mix(-0.6, H, v), 0], Math.max(1, Math.round((b - a) / 1.5)), 4, { w: b - a, d: H, tone: inward ? 0.42 : 0.5, flip: true, spread: 0 });
    if (open) {
      for (const k of [-1, 1]) f.sheet('ashlar', (u, v) => { const x = k * e * u; const y = 3.7 - 2.18 * (1 - Math.sqrt(Math.max(0, 1 - (0.5 * u + 0.5) ** 2)) / 0.8660254); return [x, mix(y, H, v), 0]; }, 9, 2, { w: e, d: 2, tone: inward ? 0.42 : 0.5, flip: k > 0, spread: 0 });
      if (!inward) for (const [a, b, c, t] of [[0.14, 0.26, 0.24, 0.62], [0.42, 0.22, 0.42, 0.75], [0.68, 0.16, 0.2, 0.62]]) mould(f, 'stone', hole, a, b, c, { tone: t });
    }
  });
  const t = 0.55;
  front([0, 0, z0], Math.PI, W, true, false);

  front([0, 0, z0 + t], 0, W - 2 * t, true, true);
  front([0, 0, z1 - t], Math.PI, W - 2 * t, false, true);
  front([x0 + t, 0, cz], T, D - 2 * t, false, true);
  front([x1 - t, 0, cz], -T, D - 2 * t, false, true);
  // the arch's own depth
  const pts = outline({ w: door, h: 3.7 });
  f.sheet('stone', (s, v) => { const k = s * (pts.length - 1); const i = Math.min(pts.length - 2, Math.floor(k)); return [mix(pts[i][0], pts[i + 1][0], k - i), mix(pts[i][1], pts[i + 1][1], k - i), z0 + t * v]; }, pts.length - 1, 1, { w: 8, d: t, tone: 0.55, flip: true });
  // floor round the shaft
  for (const [a, b, c, d] of [[x0, x1, z0 - 0.4, 126.2], [x0, x1, 129.8, z1], [x0, -1.75, 126.2, 129.8], [1.75, x1, 126.2, 129.8]]) f.sheet('flag', (u, v) => [mix(a, b, u), 0.04, mix(c, d, v)], 3, 2, { w: b - a, d: d - c, tone: 0.8 });
  for (const k of [-1, 1]) { f.block('stone', [k * (W / 2), H / 2 - 0.2, z0], [0.95, H + 0.4, 0.95], FLAT, { bevel: 0.09, tone: 0.58 }); pinnacle(f, [k * (W / 2), H, z0], 3.4, 0.76, 0.6); }
  for (const [p, ry, w] of [[[0, H, z0], Math.PI, W]]) f.within(p, [0, ry, 0], () => f.block('stone', [0, 0.05, 0], [w, 0.34, 0.5], FLAT, { bevel: 0.1, tone: 0.72 }));
  // its roof under the rock, the gable over the door
  for (const k of [-1, 1]) f.sheet('dark', (u, v) => [k * (W / 2 + 0.05) * (1 - v), H + 5 * v, mix(z0, z1 + 0.1, u)], 8, 12, { w: D, d: 6, flip: k > 0, tone: 0.4 });
  for (const [z, ry] of [[z0, Math.PI]]) f.within([0, H + 0.1, z], [0, ry, 0], () => {
    f.tablet('ashlar', [[-W / 2, 0], [W / 2, 0], [0, 5.1]], 0.5, { z: 0.02, bevel: 0.01, tone: 0.5 });
    for (const s of [-1, 1]) f.along([(s * W) / 4, 2.65, 0], [-s * W * 0.5, 5.1, 0], () => f.block('stone', FLAT, [0.3, 6.4, 0.7], FLAT, { bevel: 0.07, tone: 0.72 }));
    f.pane('lancet', ring(0.72, 20).slice(0, 20).map(([a, b]) => [a, 1.7 + b]), 0.035, [5, 0]);
    f.sweep('stone', ring(0.78, 20).map(([a, b]) => [a, 1.7 + b, 0.02]), 0.18, 0.2, [0, 0, 1], { closed: true, back: true, tone: 0.75 });
    for (let i = 0; i < 6; i++) f.within([0, 1.7, 0.04], [0, 0, (i / 6) * TAU], () => f.block('stone', [0, 0.36, 0], [0.07, 0.72, 0.1], FLAT, { bevel: 0.02, tone: 0.75 }));
    spear(f, [0, 5.1, 0], 1.3);
  });

  // the winding gear over the shaft: a great spoked wheel on oak beams
  for (const k of [-1, 1]) f.plank('dark', [k * 0.5, H - 0.2, z0 + t], [k * 0.5, H - 0.2, z1 - t], 0.24, 0.26, { tone: 0.7 });
  f.within([0, H + 0.6, 128], [0, 0, 0], () => { f.tube('iron', ring(0.95, 28).map(([a, b]) => [0, a, b]), 0.07, 7, { cap: false, tone: 1.6 }); for (let i = 0; i < 6; i++) f.within(FLAT, [(i / 6) * TAU, 0, 0], () => f.tube('iron', [[0, 0, 0], [0, 0.95, 0]], [0.05, 0.03], 6, { tone: 1.6 })); f.tube('iron', [[-0.62, 0, 0], [0.62, 0, 0]], 0.07, 8, { tone: 1.7 }); });
  // torches and banners by the door, candles within
  for (const k of [-1, 1]) {
    f.within([k * 2.35, 2.35, z0 - 0.02], [0, Math.PI, 0], () => torch(f, [0, 0, 0], 0, { size: 0.72, long: 0.6 }));
    f.mark('lamp', [k * 2.35, 3.1, z0 - 0.9], { power: 0.7, reach: 7.5 });
    f.within([k * (W / 2 - t - 0.03), 2.2, 125.6], [0, -k * T, 0], () => torch(f, [0, 0, 0], 0, { size: 0.5, long: 0.4 }));

  }
  f.mark('lamp', [0, 3.2, 125.7], { power: 0.5, reach: 5.5 });
}
