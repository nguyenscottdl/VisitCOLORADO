// The cellar under the manor: an iron door in the hall, a cobbled stair down, and a vaulted room of old machines round a glowing model of the house

import { CELLAR, DESK, DOORS, HATCH, FLOORS, ROOMS } from './manorplan.js';
import { FLAT, GILT, TAU, ground, leaf, mix, mould, outline, skin, vault, wallsOf } from './manorkit.js';
import * as D from './manordread.js';
import * as G from './manorgoods.js';
import { crt, keys, rack } from './serverlab.js';
import { ring } from './halls.js';
import { chain } from './works.js';

const T = Math.PI / 2;
const GREEN = [0.3, 0.86, 0.56];
const PALE = [0.5, 0.8, 0.86];
const { way, z0: BACK, z1: FRONT, w: HALF, end: END, foot, head, top } = CELLAR;
const floorAt = (z) => top * Math.min(1, Math.max(0, (z - foot) / (head - foot)));
// a black cable through pts, r thick
const cable = (f, pts, r = 0.02) => f.tube('rubber', pts, r, 5, { cap: false, tone: 0.8 + 0.5 * f.r() });
// one that hangs from p to q, sag deep
const slung = (f, p, q, sag, r) => cable(f, Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [mix(p[0], q[0], t), mix(p[1], q[1], t) - 4 * sag * t * (1 - t), mix(p[2], q[2], t)]; }), r);

// a low iron-bound door shut in its frame, light under it; it faces +z
function ironDoor(f, o, lit) {
  for (const k of [-1, 1]) leaf(f, o, k, { turn: 0, z: 0.03, thick: 0.06, tone: 0.62 });
  for (const [e, w, d, t] of [[0.09, 0.2, 0.2, 0.5], [0.25, 0.14, 0.12, 0.62]]) mould(f, 'stone', { u: 0, y: 0, ...o }, e, w, d, { tone: t });
  // a bar across it, a lock as big as a hand
  f.plank('iron', [-o.w / 2 + 0.05, 1.28, 0.1], [o.w / 2 - 0.05, 1.28, 0.1], 0.1, 0.03, { n: [0, 0, 1], tone: 1.4 });
  f.block('iron', [0.12, 1.08, 0.1], [0.2, 0.26, 0.05], FLAT, { bevel: 0.015, tone: 1.6 });
  f.block('void', [0.12, 1.05, 0.128], [0.022, 0.06, 0.004], FLAT, { bevel: 0.001 });
  if (lit) {
    f.block('glow:console', [0, 0.012, 0.075], [o.w - 0.1, 0.014, 0.012], FLAT, { bevel: 0.001 });
    f.mark('lamp', [0, 0.16, 0.42], { power: 0.3, reach: 2, hue: GREEN });
  }
}
// that door as the hall sees it, and the cables that come out by it and climb into the house; its frame is the landing's front
export function hatch(f) {
  f.within([HATCH.x, FLOORS[0], HATCH.z], FLAT, () => {
    ironDoor(f, HATCH, true);
    for (let i = 0; i < 6; i++) {
      const x = 0.9 + 0.07 * i;
      cable(f, [[0.6 - 0.05 * i, 0.03 + 0.012 * i, 0.06], [0.72, 0.03 + 0.02 * i, 0.2], [x, 0.06, 0.16 + 0.02 * i], [x + 0.03, 0.5, 0.05], [x + f.jit(0.05), 1.9, 0.04], [x + 0.1 * Math.sin(i), 3.5, 0.05], [x + 0.1, 3.62, -0.1]], 0.014 + 0.006 * (i % 3));
    }
    for (const y of [0.8, 1.7, 2.7]) f.block('iron', [1.08, y, 0.075], [0.62, 0.05, 0.02], FLAT, { bevel: 0.005, tone: 1.3 });
    D.claws(f, -1.5, 1.1, 0.8);
    f.within([-1.3, 0, 0.35], FLAT, () => D.pool(f, FLAT, { n: 5, r: 0.18, skulls: 1, power: 0.2 }));
  });
}

// a tall cabinet with two reels of tape behind glass
function tapes(f, spin) {
  f.block('hull', [0, 0.95, 0], [0.84, 1.9, 0.62], FLAT, { bevel: 0.025, tone: [0.24, 0.29, 0.28] });
  f.block('void', [0, 1.36, 0.312], [0.74, 0.9, 0.012], FLAT, { bevel: 0.004 });
  for (const [x, y, r, t] of [[-0.17, 1.55, 0.16, spin], [0.17, 1.2, 0.16, spin * 1.7]]) f.within([x, y, 0.325], [0, 0, t], () => {
    f.tube('dark', [[0, 0, 0], [0, 0, 0.02]], r * (0.62 + 0.3 * Math.abs(Math.sin(spin))), 20, { tone: 0.5 });
    f.sweep('steel', ring(r, 22).map(([a, b]) => [a, b, 0.024]), 0.014, 0.008, [0, 0, 1], { closed: true, back: true, tone: 1.5 });
    for (let i = 0; i < 3; i++) f.within(FLAT, [0, 0, (i * TAU) / 3], () => f.block('steel', [0, r / 2, 0.024], [0.045, r, 0.008], FLAT, { bevel: 0.002, tone: 1.4 }));
    f.tube('iron', [[0, 0, 0], [0, 0, 0.045]], 0.035, 10, { tone: 1.8 });
  });
  f.within([0, 0.62, 0.314], FLAT, () => f.pane('rack', [[-0.34, -0.2], [0.34, -0.2], [0.34, 0.2], [-0.34, 0.2]], 0, [Math.floor(f.r() * 40), Math.floor(f.r() * 40)]));
  for (let i = 0; i < 6; i++) f.plank('void', [-0.3, 0.12 + 0.045 * i, 0.314], [0.3, 0.12 + 0.045 * i, 0.314], 0.018, 0.006, { n: [0, 0, 1], face: true });
  f.mark('solid', FLAT, { w: 0.9, d: 0.7, high: 1.9 });
}
// a coffin stood on its foot against a wall, a machine's lights where its dead should be
function upright(f) {
  f.within([0, 0.02, -0.3], [T, 0, 0], () => f.within(FLAT, [0, Math.PI, 0], () => D.coffin(f, { l: 2.1, lid: 'open', tone: 0.5 })));
}

// the house as a model of glowing wire on a tomb, a hundredth and a half of its size
function model(f) {
  f.tube('stone', [[0, 0, 0], [0, 0.12, 0], [0, 0.16, 0], [0, 0.5, 0], [0, 0.56, 0], [0, 0.68, 0]], [1.62, 1.62, 1.42, 1.36, 1.6, 1.62], 8, { tone: 0.5 });
  for (let i = 0; i < 8; i++) f.within(FLAT, [0, ((i + 0.5) / 8) * TAU, 0], () => D.skull(f, [0, 0.24, 1.33], 0, { s: 0.2 }));
  f.tube('void', [[0, 0.681, 0], [0, 0.69, 0]], 1.5, 40, {});
  f.sweep('brass', ring(1.5, 44).map(([a, b]) => [a, 0.69, b]), 0.05, 0.02, [0, 1, 0], { closed: true, back: true, tone: GILT });
  const k = 1.36 / 68;
  const at = (x, y, z) => [x * k, 0.74 + y * k * 1.5, (z + 6) * k];
  const line = (a, b, c, r = 0.0042) => f.tube(`glow:${c}`, [a, b], r, 3, { cap: false });
  for (const q of ROOMS) {
    const c = q.kind === 'corridor' ? 'console' : 'frost';
    const box = [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]];
    const [lo, hi] = [q.y - 1.2, q.y - 1.2 + q.high];
    box.forEach(([x, z], i) => {
      const [u, w] = box[(i + 1) % 4];
      line(at(x, lo, z), at(u, lo, w), c, q.kind === 'corridor' ? 0.003 : 0.0042);
      if (q.floor === 2 || q.high > 8) line(at(x, hi, z), at(u, hi, w), c);
      if (q.floor === 2 || q.high > 8) line(at(x, 0, z), at(x, hi, z), c, 0.003);
    });
  }
  // its towers' and its roofs' points
  for (const [x, z, r, y0, y1] of [[-14, 24.5, 3.1, 20, 58], [14, 24.5, 3.1, 20, 58], [-61, 5.5, 5, 20, 40], [61, 5.5, 5, 20, 40]]) {
    const c = [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
    c.forEach(([a, b], i) => { line(at(a, 0, b), at(a, y0 + 8, b), 'frost', 0.003); line(at(a, y0 + 8, b), at(x, y1, z), 'frost', 0.003); line(at(a, y0 + 8, b), at(c[(i + 1) % 4][0], y0 + 8, c[(i + 1) % 4][1]), 'frost', 0.003); });
  }
  f.mark('lamp', [0, 1.5, 0], { power: 0.8, reach: 6.6, hue: PALE });
  f.mark('solid', FLAT, { w: 2.9, d: 2.9, high: 1.4 });
}
// the plan of the ground floor drawn in light on glass w wide and h high, its lines r thick, a ring where the cellar's door is
function plan(f, w, h, r) {
  const k = Math.min((w * 0.94) / 134, (h * 0.86) / 72);
  const at = (x, z) => [x * k, -(z + 6) * k, 0.004];
  const line = (a, b) => f.plank('glow:console', a, b, 2 * r, 0.004, { n: [0, 0, 1], face: true });
  for (const q of ROOMS) if (q.floor === 0) {
    const gap = (axis, line_, c) => DOORS.some((d) => d.floor === 0 && !d.look && d.axis === axis && d.at === line_ && Math.abs(d.c - c) < 0.1);
    for (const [axis, l, a, b] of [['x', q.z0, q.x0, q.x1], ['x', q.z1, q.x0, q.x1], ['z', q.x0, q.z0, q.z1], ['z', q.x1, q.z0, q.z1]]) {
      const cuts = DOORS.filter((d) => d.floor === 0 && !d.look && d.axis === axis && d.at === l && d.c > a && d.c < b && gap(axis, l, d.c)).sort((p, r) => p.c - r.c);
      let from = a;
      for (const d of [...cuts.map((d) => [d.c - d.w / 2, d.c + d.w / 2]), [b, b]]) { if (d[0] - from > 0.2) line(axis === 'x' ? at(from, l) : at(l, from), axis === 'x' ? at(d[0], l) : at(l, d[0])); from = d[1]; }
    }
  }
  const [x, y] = at(HATCH.x, HATCH.z);
  f.sweep('glow:screen', ring(8 * r, 12).map(([a, b]) => [x + a, y + b, 0.008]), 2.4 * r, 0.004, [0, 0, 1], { closed: true, back: true });
}
// the great screen over the desk, rows of figures under the plan on it
function screen(f, w, h) {
  f.block('hull', [0, 0, -0.1], [w + 0.24, h + 0.24, 0.2], FLAT, { bevel: 0.05, tone: [0.3, 0.33, 0.3] });
  f.block('void', [0, 0, 0.004], [w, h, 0.012], FLAT, { bevel: 0.004 });
  f.within([0, 0.05, 0.012], FLAT, () => plan(f, w, h, 0.0085));
  const line = (a, b, t) => f.plank('glow:console', a, b, t, 0.004, { n: [0, 0, 1], face: true });
  for (let i = 0; i < 26; i++) { const u = -w / 2 + 0.1 + i * 0.03; line([u, -h / 2 + 0.05, 0.016], [u, -h / 2 + 0.07 + 0.07 * f.r(), 0.016], 0.014); }
  for (let i = 0; i < 4; i++) line([w / 2 - 0.62, -h / 2 + 0.05 + i * 0.032, 0.016], [w / 2 - 0.42 + 0.32 * f.r(), -h / 2 + 0.05 + i * 0.032, 0.016], 0.01);
}
// somebody sitting bowed under a sheet, looking to +z
function sitter(f) {
  const at = [[1.21, 0, 0, 0.15], [1.19, 0.07, 0.08, 0.15], [1.11, 0.105, 0.125, 0.16], [1.0, 0.1, 0.115, 0.15], [0.94, 0.13, 0.115, 0.1], [0.88, 0.25, 0.15, 0.03], [0.76, 0.29, 0.19, 0], [0.56, 0.31, 0.3, 0.06], [0.47, 0.34, 0.41, 0.12], [0.25, 0.37, 0.43, 0.11], [0.012, 0.43, 0.49, 0.1]];
  const line = (v, k) => { const s = v * (at.length - 1); const i = Math.min(at.length - 2, Math.floor(s)); const t = s - i; const e = t * t * (3 - 2 * t); return mix(at[i][k], at[i + 1][k], 0.5 * (t + e)); };
  f.sheet('velvet', (u, v) => {
    const a = u * TAU;
    const fall = Math.max(0, (v - 0.42) / 0.58);
    const fold = 1 + fall * (0.09 * Math.sin(a * 9 + 3 * v) + 0.05 * Math.sin(a * 17 + 1)) + 0.03 * Math.sin(a * 5 + v * 9);
    return [line(v, 1) * fold * Math.cos(a), line(v, 0), line(v, 3) + line(v, 2) * fold * Math.sin(a)];
  }, 46, 34, { w: 2, d: 1.6, loop: true, flip: true, tone: [0.36, 0.35, 0.32], spread: 0.02 });
  // the chair's legs under it
  for (const x of [-0.16, 0.16]) for (const z of [-0.06, 0.26]) f.tube('dark', [[x, 0, z], [x, 0.4, z]], 0.02, 6, { tone: 0.6 });
}

// a table of planks w wide and d deep on trestles, its top h up
function trestle(f, w, d, h) {
  for (let i = 0; i < 4; i++) f.plank('dark', [-w / 2 + f.jit(0.03), h - 0.03, -d / 2 + ((i + 0.5) * d) / 4], [w / 2 + f.jit(0.03), h - 0.03, -d / 2 + ((i + 0.5) * d) / 4], d / 4 - 0.008, 0.05, { tone: 0.8 });
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) {
    f.plank('dark', [x, h - 0.09, -d / 2 + 0.03], [x, h - 0.09, d / 2 - 0.03], 0.09, 0.07, { tone: 0.7 });
    for (const k of [-1, 1]) f.plank('dark', [x, h - 0.1, k * 0.08], [x, 0, k * (d / 2 - 0.08)], 0.07, 0.06, { n: [1, 0, 0], tone: 0.7 });
  }
  f.mark('solid', FLAT, { w, d, high: h + 0.4 });
}
const paper = (f, x, y, z, n) => { for (let i = 0; i < n; i++) f.within([x + f.jit(0.3), y + 0.002 * i, z + f.jit(0.15)], [-T, 0, f.r() * 6], () => f.flat('hull', [[-0.09, -0.125], [0.09, -0.125], [0.09, 0.125], [-0.09, 0.125]], { tone: [0.7, 0.62, 0.42] })); };

// the desk the map is at: an altar's slab, the great screen over it, small ones either side, wax over everything
function desk(f) {
  f.within([0, 0, DESK.z], FLAT, () => {
    f.block('stone', [0, 0.66, 0], [3.7, 0.12, 0.98], FLAT, { bevel: 0.03, tone: 0.55 });
    for (const x of [-1.5, 1.5]) f.block('stone', [x, 0.3, -0.04], [0.5, 0.6, 0.76], FLAT, { bevel: 0.05, tone: 0.42 });
    f.block('stone', [0, 0.3, -0.3], [2.6, 0.6, 0.14], FLAT, { bevel: 0.02, tone: 0.36 });
    f.mark('solid', FLAT, { w: 3.7, d: 1, high: 1.2 });
    const y = 0.72;
    for (const [x, z, yaw, s, c] of [[-1.42, -0.12, 0.42, 0.86, 'rack'], [-0.8, -0.24, 0.16, 0.92, 'screen'], [0.82, -0.24, -0.16, 0.92, 'screen'], [1.44, -0.1, -0.42, 0.86, 'rack']]) crt(f, [x, y, z], yaw, s, c);
    // the one with the map: a deck of keys, a wheel to turn it and a lamp
    f.within([0, y, 0.12], [0.14, 0, 0], () => {
      f.block('hull', [0, 0.05, 0], [0.9, 0.1, 0.42], FLAT, { bevel: 0.02, tone: [0.26, 0.3, 0.28] });
      for (let j = 0; j < 4; j++) for (let i = 0; i < 11; i++) f.block('iron', [-0.34 + i * 0.048, 0.106, -0.1 + j * 0.052], [0.038, 0.016, 0.04], FLAT, { bevel: 0.005, tone: (i * 7 + j * 3) % 13 ? 2.2 : [4, 0.7, 0.5] });
      f.stone('red', [0.31, 0.115, 0], [0.1, 0.09, 0.1], FLAT, { n: 3, round: 1, rough: 0, tone: 1.1 });
      for (let i = 0; i < 3; i++) f.block('glow:console', [0.24 + i * 0.07, 0.103, -0.14], [0.026, 0.008, 0.026], FLAT, { bevel: 0.002 });
    });
    f.within([0, y, -0.34], [-0.1, 0, 0], () => f.within([0, 0.4, 0], FLAT, () => { f.block('hull', [0, 0, -0.14], [0.86, 0.66, 0.3], FLAT, { bevel: 0.05, tone: [0.3, 0.33, 0.29] }); f.within([0, 0.02, 0.012], FLAT, () => { f.block('void', FLAT, [0.7, 0.5, 0.01], FLAT, { bevel: 0.003 }); f.within([0, 0, 0.004], FLAT, () => plan(f, 0.68, 0.48, 0.0024)); }); }));
    D.pool(f, [-1.12, y, 0.28], { n: 6, r: 0.13, power: 0.2 });
    D.pool(f, [1.14, y, 0.3], { n: 5, r: 0.12, power: 0.18 });
    D.skull(f, [1.62, y, 0.3], -0.4, { s: 0.2, lit: true });
    paper(f, -0.72, y + 0.002, 0.3, 5);
    // the great screen, hung from the vault on chains
    f.within([0, 2.28, -1.05], [0.1, 0, 0], () => screen(f, 3.3, 1.78));
    for (const x of [-1.4, 1.4]) chain(f, [x, 3.25, -1.1], [x, 4.6, -1.1], 0.045);
    f.mark('lamp', [0, 1.95, -0.2], { power: 0.74, reach: 6.4, hue: GREEN });
    f.mark('lamp', [0, 1.1, 0.35], { power: 0.3, reach: 3, hue: GREEN });
    for (let i = 0; i < 7; i++) slung(f, [-1.5 + i * 0.5, 0.74, -0.5], [f.jit(1.6), 3.1, -1.24], -0.1, 0.014);
  });
}

export function cellar(f) {
  f.within([CELLAR.x, 0, 0], FLAT, () => {
    // the stair's cobbled way, pointed all along
    const pts = outline(way, 0, 9);
    const line = (u) => { const s = u * (pts.length - 1); const i = Math.min(pts.length - 2, Math.floor(s)); return [mix(pts[i][0], pts[i + 1][0], s - i), mix(pts[i][1], pts[i + 1][1], s - i)]; };
    const long = END - FRONT + 0.3;
    f.sheet('cobble', (u, v) => { const [x, y] = line(u); const z = mix(END, FRONT - 0.3, v); return [x, y + floorAt(z) - (y < 0.01 ? 0.3 : 0), z]; }, 40, 30, { w: 7.4, d: long, tone: 0.86, spread: 0.02 });
    const n = 25;
    for (let i = 0; i < n; i++) { const z = mix(foot, head, (i + 0.5) / n); f.block('stone', [f.jit(0.01), ((i + 1) * top) / n - 0.2, z], [way.w + 0.1, 0.4, (head - foot) / n + 0.05], [f.jit(0.008), 0, f.jit(0.008)], { bevel: 0.025, tone: 0.42 + 0.14 * f.r() }); }
    ground(f, 'cobble', [-way.w / 2 - 0.1, way.w / 2 + 0.1, head - 0.05, END + 0.1], top - 0.004, { tone: 0.8 });
    ground(f, 'cobble', [-way.w / 2 - 0.1, way.w / 2 + 0.1, FRONT - 0.4, foot + 0.05], 0, { tone: 0.8 });
    for (const z of [END - 0.5, head - 0.6, 14.6, foot + 0.2]) f.sweep('stone', outline(way, -0.05, 9).map(([x, y]) => [x, y + floorAt(z), z]), 0.3, 0.14, [0, 0, 1], { tone: 0.6 });
    // the door you came in by
    f.within([0, top, END - 0.02], [0, Math.PI, 0], () => {
      f.block('cobble', [0, 1.5, -0.2], [3.2, 3.4, 0.3], FLAT, { bevel: 0.01, tone: 0.8 });
      f.within([0, 0, -0.03], FLAT, () => ironDoor(f, HATCH, false));
    });
    f.within([-0.98, top, END - 1.1], FLAT, () => D.pool(f, FLAT, { n: 5, r: 0.15, power: 0.34, reach: 4 }));
    f.within([0.98, floorAt(14.2) + 0.02, 14.2], FLAT, () => D.pool(f, FLAT, { n: 4, r: 0.12, power: 0.26, reach: 3.4 }));
    // cables run up the wall beside the steps
    const smooth = (z) => 0.2 * [-0.8, -0.4, 0, 0.4, 0.8].reduce((s, d) => s + floorAt(z + d), 0);
    for (let i = 0; i < 7; i++) cable(f, Array.from({ length: 44 }, (_, j) => { const z = mix(FRONT - 1.4, END - 0.1, j / 43); return [way.w / 2 - 0.05 - 0.01 * (i % 2), smooth(z) + 0.34 + 0.07 * i + 0.022 * Math.sin(z * 1.7 + i * 2), z]; }), 0.016 + 0.008 * (i % 3));
    for (const z of [foot + 1.2, 14.8, head - 0.2, END - 1.6]) f.block('iron', [way.w / 2 - 0.07, floorAt(z) + 0.55, z], [0.06, 0.62, 0.05], FLAT, { bevel: 0.01, tone: 1.4 });

    // the room: walls, floor, piers, vaults
    const q = { x0: -HALF, x1: HALF, z0: BACK, z1: FRONT, y: 0, high: CELLAR.high };
    const walls = wallsOf(q);
    for (const side of ['n', 's', 'e', 'w']) f.within(walls[side].p, [0, walls[side].ry, 0], () => {
      skin(f, 'cobble', walls[side].W, -0.1, CELLAR.high, side === 's' ? [{ u: 0, y: 0, ...way }] : [], { tone: 0.8 });
      if (side === 's') for (const [e, w, d, t] of [[0.1, 0.26, 0.24, 0.6], [0.3, 0.16, 0.14, 0.7]]) mould(f, 'stone', { u: 0, y: 0, ...way }, e, w, d, { tone: t });
    });
    ground(f, 'cobble', [-HALF, HALF, BACK, FRONT], -0.004, { tone: 0.7 });
    for (let i = 0; i < 8; i++) for (const k of [-1, 1]) f.block('stone', [k * 0.62 + f.jit(0.03), -0.03, FRONT - 0.9 - i * 0.92], [1.2, 0.08, 0.89], [f.jit(0.006), f.jit(0.02), 0], { bevel: 0.015, tone: 0.4 + 0.12 * f.r() });
    const lines = [-HALF, -3.33, 3.33, HALF];
    const cross = [BACK, -5.33, 1.33, FRONT];
    for (let i = 0; i < 3; i++) vault(f, { x0: lines[i] - 0.3, x1: lines[i + 1] + 0.3, z0: BACK - 0.3, z1: FRONT + 0.3 }, 2.2, 2.6, { bays: 3, along: 'z', kind: 'cobble', tone: 0.5, boss: false, joined: i > 0 });
    const pier = (x, z, r) => {
      f.block('stone', [x, 0.14, z], [2.3 * r, 0.32, 2.3 * r], FLAT, { bevel: 0.05, tone: 0.44 });
      f.tube('stone', [0.28, 0.36, 0.44, 1.9, 1.98, 2.06, 2.3, 2.5].map((y) => [x, y, z]), [1.1, 1.12, 0.84, 0.8, 0.92, 0.84, 1.1, 1.16].map((v) => v * r), 12, { tone: 0.5 });
      for (let i = 0; i < 4; i++) f.tube('stone', [[x + 0.82 * r * Math.cos(i * T + T / 2), 0.3, z + 0.82 * r * Math.sin(i * T + T / 2)], [x + 0.82 * r * Math.cos(i * T + T / 2), 2.3, z + 0.82 * r * Math.sin(i * T + T / 2)]], 0.24 * r, 8, { cap: false, tone: 0.56 });
    };
    const inward = (v, a, b) => Math.min(b - 0.42, Math.max(a + 0.42, v));
    for (const x of lines) for (const z of cross) pier(inward(x, -HALF, HALF), inward(z, BACK, FRONT), Math.abs(x) > 4 || z === BACK || z === FRONT ? 0.36 : 0.42);

    f.within([0, 0, -2], FLAT, () => model(f));
    desk(f);
    f.within([1.95, 0, DESK.z + 1.35], [0, 2.5, 0], () => { G.wing(f, [0.1, 0.012, 0.016]); f.mark('solid', FLAT, { w: 0.8, d: 0.8, high: 1.2 }); });

    // racks along both sides, some of them in coffins, tape machines across from those
    const bay = (k, z, n, step, build) => { for (let i = 0; i < n; i++) f.within([k * (HALF - 0.86), 0, z + (i - (n - 1) / 2) * step], [0, -k * T, 0], () => build(i)); };
    const racks = (k, z) => bay(k, z, 5, 0.94, (i) => { rack(f, FLAT, [0, f.jit(0.03), 0], 2.05 + 0.12 * (i % 2)); f.mark('solid', FLAT, { w: 0.94, d: 1.05, high: 2.1 }); });
    for (const [k, z] of [[-1, -8.66], [1, -8.66], [1, 4.7]]) racks(k, z);
    bay(-1, -2, 3, 1.75, () => {
      f.within([0, 0, -0.12], FLAT, () => upright(f));
      f.within([0, 1.08, -0.27], FLAT, () => f.pane('rack', [[-0.2, -0.95], [0.2, -0.95], [0.32, 0.42], [0.18, 0.92], [-0.18, 0.92], [-0.32, 0.42]], 0, [Math.floor(f.r() * 40), Math.floor(f.r() * 40)]));
      f.mark('solid', [0, 0, -0.1], { w: 1, d: 0.8, high: 2 });
    });
    bay(1, -2, 5, 0.92, (i) => f.within([0, 0, -0.18], FLAT, () => tapes(f, 0.7 + i * 1.3)));
    // somebody sits yet at the bench by the stair, a sheet thrown over them, the screens still on
    f.within([-HALF + 1.05, 0, 4.7], [0, T, 0], () => {
      trestle(f, 3.6, 0.9, 0.66);
      for (const [x, yaw, s, c] of [[-1.25, 0.24, 0.9, 'screen'], [-0.42, 0.06, 1, 'rack'], [0.5, -0.1, 0.94, 'screen'], [1.3, -0.26, 0.84, 'log']]) { crt(f, [x, 0.66, -0.12], yaw, s, c); if (x < 1) keys(f, [x, 0.66, 0.3], yaw * 0.6); }
      D.pool(f, [0.05, 0.66, 0.24], { n: 4, r: 0.1, power: 0.18 });
      paper(f, 0.9, 0.665, 0.25, 4);
      f.within([0.5, 0, 0.98], [0, Math.PI, 0], () => { sitter(f); f.mark('solid', FLAT, { w: 0.7, d: 0.7, high: 1.2 }); });
      f.mark('lamp', [0, 1.3, 0.35], { power: 0.44, reach: 4.6, hue: GREEN });
    });
    for (const [k, z] of [[-1, -8.66], [1, -8.66], [1, 4.7]]) f.mark('lamp', [k * (HALF - 2), 1.4, z], { power: 0.46, reach: 4.4, hue: PALE });
    f.mark('lamp', [-HALF + 2, 1.3, -2], { power: 0.3, reach: 3.8, hue: [0.86, 0.36, 0.2] });
    f.mark('lamp', [HALF - 2, 1.5, -2], { power: 0.46, reach: 4.4, hue: PALE });

    // everything is wired to everything: over the floor to the model, up the piers and away into the house
    const mid = [0, 0.05, -2];
    for (let i = 0; i < 16; i++) {
      const [k, z] = [i % 2 ? 1 : -1, -10.4 + (i >> 1) * 2.1];
      const x = k * (HALF - 1.45);
      // from an iron box on the floor
      f.block('iron', [x + k * 0.1, 0.09, z], [0.34, 0.2, 0.26], FLAT, { bevel: 0.02, tone: 0.8 });
      cable(f, [[x, 0.12, z], [x - k * 0.25, 0.03, z + f.jit(0.2)], [k * (5.4 + f.jit(0.5)), 0.025, mix(z, mid[2], 0.35) + f.jit(0.6)], [k * (3.4 + f.jit(0.4)), 0.025, mix(z, mid[2], 0.72) + f.jit(0.5)], [k * 1.6, 0.03, mid[2] + f.jit(0.8)]], 0.016 + 0.008 * (i % 3));
    }
    for (const [x, z] of CELLAR.piers) for (let i = 0; i < 5; i++) {
      const a = f.r() * TAU;
      const end = [x + 2 * Math.cos(a + 0.8), 3.6, z + 2 * Math.sin(a + 0.8)];
      end[1] = (f.over(end) ?? 4.4) + 0.03;
      cable(f, [[x + 0.9 * Math.cos(a), 0.03, z + 0.9 * Math.sin(a)], [x + 0.5 * Math.cos(a), 0.2, z + 0.5 * Math.sin(a)], [x + 0.42 * Math.cos(a + 0.3), 1.1, z + 0.42 * Math.sin(a + 0.3)], [x + 0.42 * Math.cos(a + 0.7), 2.1, z + 0.42 * Math.sin(a + 0.7)], [x + 0.9 * Math.cos(a + 0.8), 3.3, z + 0.9 * Math.sin(a + 0.8)], end], 0.02 + 0.01 * (i % 2));
    }
    for (const [p, q2, s] of [[[-8.6, 2.1, -8], [-3.4, 3.2, -5.2], 0.5], [[8.6, 2.1, -7.4], [3.4, 3.3, -5.2], 0.6], [[8.6, 2.1, 4], [3.4, 3.1, 1.4], 0.5], [[-3.3, 3.3, 1.3], [-0.2, 4.7, -2], 0.4], [[3.3, 3.3, 1.3], [0.2, 4.7, -2], 0.5], [[-3.3, 3.3, -5.3], [0, 4.7, -2.2], 0.4], [[3.3, 3.2, -5.3], [0.1, 4.7, -1.8], 0.3]]) for (let i = 0; i < 3; i++) slung(f, p.map((v) => v + f.jit(0.12)), q2.map((v) => v + f.jit(0.1)), s * (0.7 + 0.5 * f.r()), 0.014 + 0.006 * i);
    // wax and skulls at the piers' feet, webs in the corners, water on the floor
    CELLAR.piers.forEach(([x, z], i) => f.within([x - Math.sign(x) * 0.68, 0, z + (i % 2 ? 0.5 : -0.5)], FLAT, () => D.pool(f, FLAT, { n: 5, r: 0.17, skulls: i % 3 ? 1 : 0, power: 0.22, reach: 2.6 })));
    for (const a of [-1, 1]) for (const b of [-1, 1]) D.web(f, [a * (HALF - 0.32), 3.4, b > 0 ? FRONT - 0.32 : BACK + 0.32], -a, -b, 1.3);
    for (const [x, z, r] of [[-5.6, 0.4, 0.7], [4.9, -6.4, 0.9], [-1.9, 5.6, 0.6], [5.8, 2, 0.5]]) f.sheet('puddle', (u, v) => { const a = u * TAU; const d = v * r * (0.8 + 0.2 * Math.sin(3 * a + x)); return [x + d * Math.cos(a), 0.004, z - 0.7 * d * Math.sin(a)]; }, 24, 3, { w: 2, d: 1, loop: true, tone: 0.5, spread: 0 });
    D.raven(f, [1.5, 3.22, DESK.z - 1.05], 0.3, 1);
  });
}
