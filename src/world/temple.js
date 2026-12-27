// The Ridge temple: its great hall under a swept roof, the pagoda over its gate, and the hall from inside

import { core, dab } from './works.js';
import { curved, jizo, paperLamp } from './street.js';
import { LIME, tint } from './yama.js';
import { write } from './kanji.js';

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const RED = [0.56, 0.1, 0.06];
const OLD = [1.0, 0.86, 0.74];
const GREEN = [0.1, 0.24, 0.17];
const COPPER = [0.36, 0.56, 0.5];
const GOLD = 1.25;

// the way in: a plain opening, the same inside and out
export const PORTAL = { w: 1.9, h: 2.9, sill: 0.34 };

// a roof of four slopes swept up at its corners: from the eaves w (each way) and front, back out at height y, up h to a rectangle tw by tf, tb; wall: how far up the slope the wall under it stands
export function swept(f, { w, front, back = front, y, h, tw = 0.05, tf = 0.05, tb = tf, lift = 0.5, bend = 1.3, tone = COPPER, snow = 0.45, wall = 0.4, rafters = 0.55, open = [] }) {
  const out = [[[-w, front], [w, front]], [[w, front], [w, -back]], [[w, -back], [-w, -back]], [[-w, -back], [-w, front]]];
  const inn = [[[-tw, tf], [tw, tf]], [[tw, tf], [tw, -tb]], [[tw, -tb], [-tw, -tb]], [[-tw, -tb], [-tw, tf]]];
  const at = (k, s, v, up = 0) => {
    const [[a, b], [c, d]] = [out[k], inn[k]];
    const [ox, oz, ix, iz] = [mix(a[0], b[0], s), mix(a[1], b[1], s), mix(c[0], d[0], s), mix(c[1], d[1], s)];
    return [mix(ox, ix, v), y + h * v ** bend + lift * Math.abs(2 * s - 1) ** 5 * (1 - v) ** 2 + up, mix(oz, iz, v)];
  };
  for (let k = 0; k < 4; k++) {
    if (open.includes(k)) continue;
    const l = Math.hypot(out[k][1][0] - out[k][0][0], out[k][1][1] - out[k][0][1]);
    const deep = Math.hypot(Math.abs(k % 2 ? w - tw : (k ? back - tb : front - tf)), h);
    const n = Math.max(12, Math.round(l / 0.6));
    f.sheet('hull', (u, v) => at(k, u, v), n, 8, { w: l, d: deep, tone, flip: true, spread: 0 });
    // the boards under it, all the way up, so nobody sees into the roof between the brackets
    f.sheet('dark', (u, v) => at(k, u, v, -0.15), n, 7, { w: l, d: deep, tone: 1.1 });
    // the snow on it, thick to its very edge
    if (snow) f.sheet('snow', (u, v) => {
      const q = 0.012 + 0.988 * v;
      const p = at(k, 0.5 + (u - 0.5) * 0.992, q);
      const wave = 0.86 + 0.16 * Math.sin(p[0] * 0.9 + p[2] * 0.6) * Math.sin(p[2] * 1.1 - 1) + 0.05 * Math.sin(p[0] * 3.1 + p[2] * 2.3);
      return [p[0], p[1] + 0.012 + snow * wave * Math.min(1, (v * 9) ** 0.5), p[2]];
    }, n, 14, { w: l, d: deep, flip: true, spread: 0, tone: 1 });
    // the edge of the eaves in two bands, and its rafters
    for (let i = 0; i < n; i++) {
      const [a, b] = [at(k, i / n, 0, -0.06), at(k, (i + 1) / n, 0, -0.06)];
      const face = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][k];
      f.plank('dark', a, b, 0.17, 0.09, { n: face, bevel: 0.006, tone: 1.25 });
      f.plank('hull', a.map((q, j) => q + face[j] * 0.03 + (j === 1 ? 0.09 : 0)), b.map((q, j) => q + face[j] * 0.03 + (j === 1 ? 0.09 : 0)), 0.06, 0.12, { n: face, bevel: 0.004, tone: tint(tone, 0.8) });
    }
    if (rafters) for (let i = 1, m = Math.round(l / rafters); i < m; i++) {
      const [a, b] = [at(k, i / m, 0.02, -0.2), at(k, 0.5 + (i / m - 0.5) * 0.98, wall, -0.2)];
      f.plank('dark', a, b, 0.1, 0.1, { n: k % 2 ? [0, 0, 1] : [1, 0, 0], bevel: 0.004, tone: 1.3 });
      f.block('plaster', [a[0], a[1], a[2]], [0.105, 0.105, 0.105], FLAT, { bevel: 0.004, tone: LIME });
    }
  }
  // the hips, a turned-up tile at each foot
  for (let k = 0; k < 4; k++) {
    if (open.includes(k) || open.includes((k + 1) % 4)) continue;
    const pts = Array.from({ length: 9 }, (_, i) => at(k, 1, i / 8, 0.05));
    f.tube('hull', pts, 0.13, 7, { tone: tint(tone, 0.7) });
    f.tube('hull', pts.map((p) => [p[0], p[1] + snow * 0.72, p[2]]).slice(1), 0.09, 6, { tone: tint(tone, 0.6) });
    const [a, b] = [pts[0], pts[1]];
    const d = [a[0] - b[0], 0, a[2] - b[2]];
    const s = Math.hypot(d[0], d[2]);
    f.tube('hull', [a, [a[0] + (d[0] / s) * 0.16, a[1] + 0.14, a[2] + (d[2] / s) * 0.16], [a[0] + (d[0] / s) * 0.2, a[1] + 0.36, a[2] + (d[2] / s) * 0.2]], [0.13, 0.1, 0.03], 7, { tone: tint(tone, 0.7) });
    // a wind bell under the corner
    f.tube('iron', [[a[0], a[1] - 0.14, a[2]], [a[0], a[1] - 0.34, a[2]]], 0.008, 4);
    f.tube('brass', [[a[0], a[1] - 0.32, a[2]], [a[0], a[1] - 0.36, a[2]], [a[0], a[1] - 0.6, a[2]]], [0.03, 0.09, 0.12], 10, { tone: 0.8 });
  }
  return at;
}

// a wall W wide from y0 to y1 on the frame's face: round posts, plaster between, rails across; gaps [x, w, y0, y1] are latticed windows, way the opening of a door
function bay(f, W, y0, y1, n, { gaps = [], way = null, wood = RED, kind = 'paint', post = 0.17, lit = 'amber', id = 0 } = {}) {
  const holes = [...gaps, ...(way ? [way] : [])];
  const cuts = [...new Set([-W / 2, W / 2, ...holes.flatMap(([x, w]) => [x - w / 2, x + w / 2])])].sort((a, b) => a - b);
  for (let i = 1; i < cuts.length; i++) {
    const m = (cuts[i] + cuts[i - 1]) / 2;
    let runs = [[y0, y1]];
    for (const [x, w, a, b] of holes) if (Math.abs(m - x) < w / 2) runs = runs.flatMap(([p, q]) => [[p, a], [b, q]].filter(([s, t]) => t - s > 0.02));
    for (const [p, q] of runs) f.block('plaster', [m, (p + q) / 2, -0.14], [cuts[i] - cuts[i - 1] + 0.004, q - p, 0.24], FLAT, { bevel: 0.002, tone: LIME });
  }
  for (let i = 0; i <= n; i++) {
    const x = -W / 2 + (i * W) / n;
    if (way && Math.abs(x - way[0]) < way[1] / 2 + 0.05) continue;
    // a post stands beside a window, never across it
    if (gaps.some(([g, w]) => Math.abs(x - g) < w / 2 + post + 0.03)) continue;
    // the last post is the first of the wall round the corner
    const last = i === n;
    if (!last) {
      f.tube(kind, [[x, y0 - 0.02, 0], [x, y1, 0]], post, 14, { tone: wood });
      f.block('stone', [x, y0 - 0.02, 0], [post * 2.9, 0.12, post * 2.9], FLAT, { bevel: 0.03 });
    }
    // brackets stepping out under the eaves
    for (const [q, a, b, c] of [[0.36, 0.42, 0.16, 0.34], [0.19, 0.7, 0.15, 0.6], [0.05, 0.98, 0.13, 0.86]]) f.block(kind, [x, y1 - q - (last ? 0.012 : 0), 0.06 + c * 0.2], [a, b, c], FLAT, { bevel: 0.03, tone: wood });
  }
  for (const [v, t] of [[y0 + 0.1, 0.2], [y1 - 0.52, 0.2], [y1 - 0.02, 0.18], ...(way ? [[way[3] + 0.14, 0.2]] : [[y0 + 0.3 * (y1 - y0), 0.15]])]) {
    const cut = [...(way && v < way[3] ? [way] : []), ...gaps.filter(([, , a, b]) => v > a - 0.1 && v < b + 0.1)].map(([g, w]) => [g - w / 2, g + w / 2]).sort((p, q) => p[0] - q[0]);
    const spans = [...cut, [W / 2]].map(([to], i) => [cut[i - 1]?.[1] ?? -W / 2, to]).filter(([a, b]) => b - a > 0.05);
    for (const [a, b] of spans) f.plank(kind, [a, v, 0.045], [b, v, 0.045], t, 0.17, { n: [0, 0, 1], bevel: 0.012, tone: wood, seg: Math.max(1, Math.round((b - a) / 3)) });
  }
  // the windows: a frame, upright green bars close together, paper lit from behind
  gaps.forEach(([x, w, a, b], i) => {
    f.within([x, (a + b) / 2, -0.12], FLAT, () => f.pane(lit, [[-w / 2, -(b - a) / 2], [w / 2, -(b - a) / 2], [w / 2, (b - a) / 2], [-w / 2, (b - a) / 2]], 0, [id + i, 0]));
    for (const k of [-1, 1]) (f.plank(kind, [x + (k * w) / 2, a - 0.08, 0.02], [x + (k * w) / 2, b + 0.08, 0.02], 0.12, 0.16, { n: [0, 0, 1], bevel: 0.01, tone: wood }), f.plank(kind, [x - w / 2 - 0.1, k > 0 ? b : a, 0.03], [x + w / 2 + 0.1, k > 0 ? b : a, 0.03], 0.13, 0.18, { n: [0, 0, 1], bevel: 0.01, tone: wood }));
    for (let j = 1, m = Math.round(w / 0.13); j < m; j++) f.plank('paint', [x - w / 2 + (j * w) / m, a, 0], [x - w / 2 + (j * w) / m, b, 0], 0.055, 0.06, { n: [0.7, 0, 0.7], bevel: 0.004, tone: GREEN });
    f.mantle([x, a + 0.07, 0.07], w + 0.1, 0.13, 0.07, FLAT, { nu: 10, nv: 4, sharp: 3, over: 0.02 });
  });
}
// a railing round a rectangle w by d (half sizes) at y, its ends run past the corners
function rail(f, w, d, y, { high = 0.7, tone = RED, open = null, sides = [0, 1, 2, 3], kind = 'paint' } = {}) {
  for (const k of sides) {
    const [L, O] = k % 2 ? [d, w] : [w, d];
    f.within([0, y, 0], [0, k * T, 0], () => {
      const spans = open && k === 0 ? [[-L, -open], [open, L]] : [[-L - 0.2, L + 0.2]];
      for (const [a, b] of spans) for (const [v, t] of [[0.1, 0.07], [high * 0.55, 0.05], [high, 0.08]]) f.plank(kind, [a, v, O], [b, v, O], t, t, { n: [0, 0, 1], bevel: 0.006, tone });
      const n = Math.round((2 * L) / 1.2);
      for (let i = 0; i <= n; i++) { const x = -L + (i * 2 * L) / n; if (open && k === 0 && Math.abs(x) < open) continue; f.plank(kind, [x, 0, O], [x, high + 0.02, O], 0.09, 0.09, { n: [0, 0, 1], bevel: 0.008, tone }); }
    });
  }
}

// ---- what you see through the open door: the gate's passage, its lamp, and the hall's candles beyond ----
function passage(f, taper) {
  const [X, D, top] = [1.62, 5.9, 3.5];
  f.within([0, PORTAL.sill, 0], FLAT, () => {
    for (let i = 0; i < 9; i++) f.plank('lining', [-X + 0.18 + i * 0.36, -0.06, -0.2], [-X + 0.18 + i * 0.36, -0.06, -D], 0.35, 0.08, { n: [0, 1, 0], tone: [1.3, 1.05, 0.85] });
    f.block('dark', [0, top + 0.1, -D / 2], [2 * X + 0.4, 0.2, D + 0.3], FLAT, { bevel: 0.004 });
    for (let i = 0; i < 5; i++) f.plank('paint', [-X, top - 0.1, -0.5 - i * 1.3], [X, top - 0.1, -0.5 - i * 1.3], 0.2, 0.22, { n: [0, 0, 1], tone: RED });
    for (const k of [-1, 1]) {
      f.block('lining', [k * X, top / 2, -D / 2 - 0.05], [0.12, top, D], FLAT, { bevel: 0.004, tone: [1.6, 1.4, 1.15] });
      for (let i = 0; i < 4; i++) f.tube('paint', [[k * (X - 0.12), 0, -0.6 - i * 1.6], [k * (X - 0.12), top, -0.6 - i * 1.6]], 0.13, 12, { tone: RED });
      for (let i = 0; i < 5; i++) taper(f, [k * (1.2 - 0.06 * i), 0, -0.9 - i * 1.0], 0.16 + 0.05 * (i % 3));
    }
    paperLamp(f, [0, 3.3, -1.9], { r: 0.42, h: 0.95, text: '嶺雪寺' });
    // the far wall: gold cloth, a dark shape before it, steps of candles
    f.block('dark', [0, 1.8, -D], [2 * X + 0.3, 3.9, 0.1], FLAT, { tone: 0.35 });
    f.within([0, 1.5, -D + 0.08], FLAT, () => f.pane('amber', [[-0.7, -0.9], [0.7, -0.9], [0.7, 0.9], [-0.7, 0.9]]));
    for (let i = -3; i <= 3; i++) f.plank('void', [i * 0.2, 0.6, -D + 0.1], [i * 0.2, 2.4, -D + 0.1], 0.03, 0.02, { n: [0, 0, 1] });
    for (let k = 0; k < 3; k++) f.block('dark', [0, 0.35 + 0.06 * k, -5.53 - 0.1 * k], [1.7, 0.7 + 0.12 * k, 0.1], FLAT, { bevel: 0.006, tone: 0.5 });
    for (let i = 0; i < 12; i++) taper(f, [-0.7 + i * 0.127, 0.7 + 0.12 * (i % 3), -5.53 - 0.1 * (i % 3)], 0.08);
  });
  f.mark('light', [0, 2.5, -1.4], { colour: 'candle', power: 5, reach: 7 });
}

// the gate's front: steps, two leaves, the temple's name, lanterns and long cloths
function gate(f, { pennant, taper }) {
  const { w, h, sill } = PORTAL;
  for (const [i, a] of [[0, 4.6], [1, 3.9]]) f.block('stone', [0, 0.03 + i * 0.17, 0.95 - i * 0.42], [a, 0.18, 1.5 - 0.5 * i], FLAT, { wear: 0.015, bevel: 0.035, tone: 0.95 });
  f.block('stone', [0, sill - 0.09, 0.02], [w + 0.5, 0.19, 0.5], FLAT, { bevel: 0.02, wear: 0.006, tone: 1.02 });
  f.within([0, sill, 0], FLAT, () => {
    for (const k of [-1, 1]) {
      f.block('paint', [k * (w / 2 + 0.13), h / 2, 0.03], [0.26, h, 0.36], FLAT, { bevel: 0.02, tone: RED });
      f.within([(k * w) / 4, 0, -0.04], FLAT, () => f.mark('door', FLAT, { leaf: 'temple', w: w / 2, h, right: k > 0, tone: 1 }));
    }
    f.block('paint', [0, h + 0.14, 0.05], [w + 1.1, 0.28, 0.42], FLAT, { bevel: 0.02, tone: RED });
  });
  // the name in a gilded frame, tipped forward, on two irons from the wall
  for (const k of [-1, 1]) f.tube('iron', [[k * 0.7, 4.36, 0.64], [k * 0.7, 4.42, 0.05]], 0.02, 6);
  f.within([0, 4.06, 0.62], [0.16, 0, 0], () => { f.block('brass', [0, 0, -0.03], [1.9, 0.78, 0.05], FLAT, { bevel: 0.015, tone: GOLD }); f.block('void', FLAT, [1.72, 0.6, 0.05], FLAT, { bevel: 0.01, tone: 1.4 }); write(f, '嶺雪寺', [0, 0, 0.03], 0.46, { brush: true, tone: [1.1, 0.72, 0.24] }); });
  for (const k of [-1, 1]) {
    f.within([k * 2.72, 4.1, 0.24], FLAT, () => pennant(f, 0.62, 3.1, { i: k + 1, back: 0.26 }));
    f.within([k * 2.72, 3.0, 0.335], FLAT, () => write(f, k < 0 ? '鎮魂' : '奉納', FLAT, 0.36, { down: true, brush: true, tone: 0.95 }));
    paperLamp(f, [k * 1.72, 3.3, 0.72], { r: 0.3, h: 0.78, text: '献灯' });
    f.tube('iron', [[k * 1.72, 3.6, 0.1], [k * 1.72, 3.6, 0.72], [k * 1.72, 3.4, 0.72]], 0.02, 6);
  }
  f.mark('light', [0, 2.7, 1.7], { colour: 'amber', power: 13, reach: 15 });
  f.fine(() => f.within([0, 0, -0.12], FLAT, () => passage(f, taper)));
}

// the pagoda over the gate: three storeys, each smaller, a roof on every one, a spire of rings
function pagoda(f, z, parts) {
  const half = 3.25;
  f.within([0, 0, z], FLAT, () => {
    // the dark in it, clear of the passage
    for (const [x, y, w, h] of [[0, 9.2, 4, 9], [-2.5, 2.3, 1.2, 4.4], [2.5, 2.3, 1.2, 4.4]]) f.block('dark', [x, y, 0], [w, h, x ? 6.1 : 4], FLAT, { tone: 1.2 });
    for (let k = 0; k < 4; k++) f.within(FLAT, [0, k * T, 0], () => f.within([0, 0, half - 0.05], FLAT, () => (k === 2 ? null : bay(f, 2 * half - 0.2, 0.3, 4.75, 3, k ? { gaps: [[0, 1.5, 1.5, 3.2]] } : { way: [0, PORTAL.w, 0.3, PORTAL.sill + PORTAL.h] }))));
    f.block('stone', [0, 0.05, 0], [2 * half + 0.5, 0.5, 2 * half + 0.4], FLAT, { bevel: 0.04, wear: 0.012, tone: 0.95 });
    swept(f, { w: 5.1, front: 5.1, back: 3.25, y: 4.55, h: 1.75, tw: 2.7, tf: 2.7, tb: 2.7, lift: 0.5, wall: 0.72, open: [2] });
    for (const [w, y0, y1, out, gap] of [[2.35, 6.2, 9.1, 4.55, 1.3], [1.95, 10.75, 13.4, 4.05, 1.05]]) {
      const last = y1 > 12;
      // what carries its roof, out of sight under it
      f.block('dark', [0, y1 + (last ? 1.25 : 0.6), 0], [0.7, last ? 3.1 : 1.8, 0.7], FLAT, { bevel: 0.02, tone: 1.1 });
      f.block('dark', [0, y0 - 0.02, 0], [2 * w + 1.1, 0.14, 2 * w + 1.1], FLAT, { bevel: 0.02, tone: 1.3 });
      f.mantle([0, y0 + 0.06, 0], 2 * w + 1.05, 2 * w + 1.05, 0.12, FLAT, { nu: 18, nv: 18, sharp: 9, bare: (a, b) => (Math.max(Math.abs(a), Math.abs(b)) < w + 0.05 ? 0 : 1), tone: [1, 1, 1] });
      rail(f, w + 0.48, w + 0.48, y0 + 0.05, { high: 0.55 });
      for (let k = 0; k < 4; k++) f.within(FLAT, [0, k * T, 0], () => f.within([0, 0, w], FLAT, () => bay(f, 2 * w, y0, y1, 3, { gaps: [[0, gap, y0 + 0.95, y1 - 0.75]], post: 0.13 })));
      swept(f, { w: out, front: out, y: y1 - 0.1, h: last ? 3.1 : 1.7, tw: last ? 0.4 : 2.15, tf: last ? 0.4 : 2.15, lift: 0.48, bend: last ? 1.45 : 1.3, wall: last ? 0.5 : 0.75, snow: 0.42 });
    }
    // the spire: its box, a bowl, nine rings, a flame and a jewel
    const y = 16.3;
    f.block('brass', [0, y + 0.18, 0], [1.05, 0.5, 1.05], FLAT, { bevel: 0.04, tone: 0.8 });
    f.tube('brass', [0.4, 0.5, 0.72, 0.8].map((v) => [0, y + v, 0]), [0.46, 0.44, 0.28, 0.2], 18, { tone: 0.85 });
    f.tube('brass', [[0, y + 0.7, 0], [0, y + 4, 0], [0, y + 8.6, 0]], [0.08, 0.06, 0.03], 8, { tone: 0.8 });
    for (let i = 0; i < 9; i++) { const [v, q] = [y + 1.4 + i * 0.52, 0.56 - 0.03 * i]; f.tube('brass', Array.from({ length: 21 }, (_, j) => [q * Math.cos((j / 20) * TAU), v, q * Math.sin((j / 20) * TAU)]), 0.055, 6, { cap: false, tone: 0.9 }); for (let j = 0; j < 4; j++) f.tube('brass', [[0, v, 0], [q * Math.cos(j * T), v, q * Math.sin(j * T)]], 0.025, 4, { tone: 0.8 }); }
    for (let i = 0; i < 4; i++) f.within([0, y + 6.7, 0], [0, i * (T / 2), 0], () => f.slab('brass', [[-0.05, -0.5], [0.05, -0.5], [0.34, 0], [0.16, 0.42], [0.05, 0.8], [-0.05, 0.8], [-0.16, 0.42], [-0.34, 0]], 0.03, { tone: 0.95 }));
    f.stone('brass', [0, y + 8.0, 0], [0.26, 0.26, 0.26], FLAT, { round: 1, rough: 0, n: 3, tone: 1.1 });
    f.stone('brass', [0, y + 8.5, 0], [0.2, 0.3, 0.2], FLAT, { round: 1, rough: 0, n: 3, tone: 1.2 });
    dab(f, [0, y + 0.44, 0], 0.98, 0.98, 0.1);
  });
  f.within([0, 0, z + half], FLAT, () => gate(f, parts));
}

// the temple, its front toward +z, its middle where the hall and the gate meet
export function temple(f, parts) {
  const [W, D, zc] = [12, 24, -6];
  const [LOW, EAVE] = [0.7, 6.5];
  // its platform of cut stone and the boards round the hall
  for (let i = 0; i < 16; i++) for (const k of [-1, 1]) f.block('stone', [k * 6.86, 0.24, zc - D / 2 + (i + 0.5) * 1.5], [0.3, 0.92, 1.485], FLAT, { bevel: 0.03, wear: 0.012, tone: 0.95 * (1 + f.jit(0.1)) });
  for (let i = 0; i < 9; i++) for (const z of [-18.1, 6.1]) f.block('stone', [-6.2 + i * 1.55, 0.24, z], [1.535, 0.92, 0.3], FLAT, { bevel: 0.03, wear: 0.012, tone: 0.95 * (1 + f.jit(0.1)) });
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) f.plank('wood', [k * (6.1 + i * 0.24), LOW + 0.02, zc - 12], [k * (6.1 + i * 0.24), LOW + 0.02, zc + 12], 0.23, 0.06, { n: [0, 1, 0], seg: 8, tone: 0.8 });
  for (const k of [-1, 1]) f.within([0, 0, zc], FLAT, () => rail(f, 6.86, 12, LOW + 0.05, { high: 0.72, tone: OLD, kind: 'dark', sides: [k > 0 ? 1 : 3] }));
  core(f, 'dark', [0, LOW, zc], [W - 0.5, EAVE - LOW, D - 0.5], []);
  const o = { wood: OLD, kind: 'dark', post: 0.21 };
  for (const k of [-1, 1]) f.within([k * 5.95, 0, zc], [0, k * T, 0], () => bay(f, D, LOW, EAVE, 11, { ...o, gaps: [-7, -3, 1, 5].map((z) => [-k * z, 2.4, 1.9, 4.4]), id: 0 }));
  f.within([0, 0, 5.95], FLAT, () => bay(f, W, LOW, EAVE, 4, { ...o, gaps: [[-4.55, 1.6, 1.9, 4.4], [4.55, 1.6, 1.9, 4.4]] }));
  f.within([0, 0, -17.95], [0, Math.PI, 0], () => bay(f, W, LOW, EAVE, 8, { ...o, gaps: [[-3, 1.8, 1.9, 4.4], [3, 1.8, 1.9, 4.4]] }));
  // the great roof: four swept slopes, then a gabled one on them with its ridge along the hall
  const [tw, tz, up, top] = [3.9, 9.4, 3.3, 13.9];
  f.within([0, 0, zc], FLAT, () => {
    swept(f, { w: 8.4, front: 13.3, back: 14.2, y: EAVE - 0.05, h: up, tw, tf: tz, tb: tz, lift: 0.7, wall: 0.5, snow: 0.6, rafters: 0.6 });
    const y0 = EAVE - 0.05 + up;
    const L = tz + 1;
    const line = (v) => [tw * (1 - v) + 0.0, y0 + (top - y0) * v ** 1.16];
    for (const k of [-1, 1]) {
      f.sheet('hull', (u, v) => { const [x, y] = line(v); return [k * x, y, k * mix(L, -L, u)]; }, 26, 8, { w: 2 * L, d: 5.6, tone: COPPER, flip: true, spread: 0 });
      f.sheet('dark', (u, v) => { const [x, y] = line(v); return [k * x, y - 0.16, k * mix(L, -L, u)]; }, 10, 4, { w: 2 * L, d: 5.6, tone: 1.1 });
      f.sheet('snow', (u, v) => { const [x, y] = line(v); const z = k * mix(L, -L, 0.004 + 0.992 * u); const e = Math.min(1, (Math.min(u, 1 - u) * 40) ** 0.5); return [k * (x + 0.02), y + 0.01 + 0.62 * e * (0.86 + 0.16 * Math.sin(z * 0.7 + k) * Math.sin(v * 4)), z]; }, 44, 12, { w: 2 * L, d: 5.6, flip: true, spread: 0, tone: 1 });
      // the gable's end: dark boards, a lattice, barge boards and a hanging fish of wood
      f.within([0, 0, k * (tz - 0.05)], [0, k > 0 ? 0 : Math.PI, 0], () => {
        f.slab('dark', [[-tw + 0.1, y0 - 0.2], [tw - 0.1, y0 - 0.2], [0.02, top - 0.1], [-0.02, top - 0.1]], 0.2, { tone: 1.05 });
        for (let i = -9; i <= 9; i++) { const x = i * 0.36; const t = y0 + (top - y0) * (1 - Math.abs(x) / tw) ** 1.16 - 0.3; if (t > y0 + 0.1) f.plank('dark', [x, y0 - 0.1, 0.13], [x, t, 0.13], 0.08, 0.06, { n: [0, 0, 1], tone: 1.5 }); }
        for (let i = 1; i < 9; i++) { const y = y0 + i * 0.4; const x = tw * (1 - ((y - y0) / (top - y0)) ** (1 / 1.16)) - 0.25; if (x > 0.15) f.plank('dark', [-x, y, 0.12], [x, y, 0.12], 0.08, 0.05, { n: [0, 0, 1], tone: 1.5 }); }
        for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const [a, b] = [line(i / 8), line((i + 1) / 8)]; f.plank('dark', [s * a[0], a[1] - 0.17, 1.0], [s * b[0], b[1] - 0.17, 1.0], 0.34, 0.09, { n: [0, 0, 1], bevel: 0.01, tone: 1.35 }); }
        f.within([0, top - 0.75, 1.08], FLAT, () => f.slab('dark', [[0, -0.75], [0.2, -0.45], [0.42, -0.5], [0.34, -0.1], [0.16, 0.25], [-0.16, 0.25], [-0.34, -0.1], [-0.42, -0.5], [-0.2, -0.45]], 0.07, { tone: 1.5 }));
        f.tube('brass', [[0, top - 0.62, 1.1], [0, top - 0.62, 1.16]], [0.09, 0.05], 10, { tone: 0.9 });
      });
    }
    // the ridge, its end tiles
    f.within([0, 0, 0], [0, T, 0], () => curved(f, 'hull', L + 0.15, (t) => top + 0.36 + 0.24 * Math.abs(t) ** 4, 0.42, 0.62, { tone: tint(COPPER, 0.8) }, 14));
    for (const k of [-1, 1]) f.within([0, top + 0.75, k * (L + 0.18)], [0, k > 0 ? 0 : Math.PI, 0], () => f.slab('hull', [[-0.42, -0.55], [0.42, -0.55], [0.5, -0.1], [0.36, 0.3], [0.14, 0.5], [0, 0.72], [-0.14, 0.5], [-0.36, 0.3], [-0.5, -0.1]], 0.16, { tone: tint(COPPER, 0.65) }));
    f.mantle([0, top + 0.68, 0], 0.4, 2 * L, 0.24, FLAT, { nu: 6, nv: 40, sharp: 3, over: 0.05, tone: [1, 1, 1] });
    for (const k of [-1, 1]) f.icicles([k * 8.34, EAVE - 0.12, -10.2], [k * 8.34, EAVE - 0.12, 9.6], 52, 0.9);
  });
  pagoda(f, 9, parts);
}

// ---- the hall from inside ----
// its shell: dark boards, round posts, plaster and paper windows, a coffered ceiling
export function templeShell(f, R, { wallsOf, holesOf, backing }) {
  const { w, d, h } = R;
  const { jit } = f;
  f.block('dark', [0, -0.2, 0], [w + 1, 0.2, d + 1], FLAT, { bevel: 0.002, tone: 0.4 });
  const n = Math.round(w / 0.3);
  for (let i = 0; i < n; i++) f.plank('wood', [-w / 2 + ((i + 0.5) * w) / n, -0.03, -d / 2], [-w / 2 + ((i + 0.5) * w) / n, -0.03, d / 2], w / n - 0.005, 0.06, { n: [0, 1, 0], face: true, bevel: 0.004, seg: 22, tone: tint([0.62, 0.42, 0.3], 1 + jit(0.12)) });
  for (const [name, [p, ry, W, s]] of Object.entries(wallsOf(R))) f.within(p, [0, ry, 0], () => {
    const holes = holesOf(R, name, s);
    const way = name === 'front' ? [[0, 0, PORTAL.w, PORTAL.h]] : [];
    backing(f, W, h, () => h, [...holes, ...way]);
    f.within([0, 0, 0.02], FLAT, () => {
      bay(f, W, 0, h, name === 'left' || name === 'right' ? 11 : name === 'back' ? 8 : 4, { gaps: holes.map(([u, y, a, b]) => [u, a, y, y + b]), way: way[0], wood: [0.9, 0.62, 0.46], kind: 'dark', post: 0.16, lit: 'frost' });
    });
    for (const [u, , a, b] of way) {
      f.within([u, b / 2, -0.62], FLAT, () => f.pane('frost', [[-1.1, -1.55], [1.1, -1.55], [1.1, 1.55], [-1.1, 1.55]]));
      for (const k of [-1, 1]) { f.block('lining', [k * 1.05, b / 2, -0.42], [0.1, b + 0.2, 0.42], FLAT, { bevel: 0.002, tone: 0.7 }); f.block('dark', [k * (a / 2 + 0.1), b / 2, 0.03], [0.2, b, 0.3], FLAT, { bevel: 0.015, tone: [0.9, 0.62, 0.46] }); }
      f.block('lining', [0, b + 0.06, -0.42], [2.2, 0.1, 0.42], FLAT, { bevel: 0.002, tone: 0.6 });
      f.within(FLAT, [0, Math.PI, 0], () => { for (const k of [-1, 1]) f.within([(k * a) / 4, 0, 0], FLAT, () => f.mark('door', FLAT, { leaf: 'temple', w: a / 2, h: b, right: k > 0, tone: 1 })); });
    }
  });
  // the ceiling: deep beams over a field of small panels
  f.block('dark', [0, h + 0.22, 0], [w + 0.8, 0.16, d + 0.8], FLAT, { bevel: 0.002, tone: 0.7 });
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 14) f.plank('dark', [x, h + 0.08, -d / 2], [x, h + 0.08, d / 2], 0.07, 0.12, { n: [0, -1, 0], seg: 10, tone: 1.5 });
  for (let z = -d / 2; z <= d / 2 + 0.01; z += d / 28) f.plank('dark', [-w / 2, h + 0.08, z], [w / 2, h + 0.08, z], 0.07, 0.12, { n: [0, -1, 0], seg: 6, tone: 1.5 });
  for (let z = -d / 2 + 2; z < d / 2; z += 4) {
    curvedBeam(f, w, h - 0.16, z);
    for (const k of [-1, 1]) f.tube('dark', [[k * (w / 2 - 0.12), 0, z], [k * (w / 2 - 0.12), h - 0.1, z]], 0.21, 16, { tone: [1.1, 0.76, 0.56] });
  }
  // the inner room before the altar: a carved beam, a gold curtain drawn up
  f.plank('dark', [-w / 2, h - 0.95, -8], [w / 2, h - 0.95, -8], 0.36, 0.26, { n: [0, 0, 1], seg: 6, tone: [1.1, 0.7, 0.5] });
  for (let i = 0; i < 22; i++) f.plank('brass', [-w / 2 + 0.25 + (i * (w - 0.5)) / 21, h - 0.76, -8], [-w / 2 + 0.25 + (i * (w - 0.5)) / 21, h - 0.05, -8], 0.05, 0.05, { n: [0, 0, 1], tone: 0.7 });
  for (const k of [-1, 1]) f.sheet('cloth', (u, v) => { const s = u; const x = k * mix(0.15, 3.05, s); const top = h - 1.12; const drop = 0.25 + 2.3 * s ** 2.4; return [x, top - drop * v, -7.86 + 0.05 * Math.sin(s * 40) * (0.3 + v)]; }, 60, 14, { w: 3, d: 2, tone: [0.62, 0.36, 0.07], flip: k < 0 });
  // straw mats with cloth edges down the middle
  for (let i = 0; i < 9; i++) for (const k of [-1, 1]) {
    f.block('ochre', [k * 0.46, 0.02, 7 - i * 1.84], [0.9, 0.04, 1.82], FLAT, { bevel: 0.004, tone: [1.1, 1.25, 0.95] });
    for (const q of [-1, 1]) f.block('cloth', [k * 0.46 + q * 0.435, 0.022, 7 - i * 1.84], [0.032, 0.042, 1.82], FLAT, { bevel: 0.003, tone: [0.1, 0.12, 0.09] });
  }
}
const curvedBeam = (f, w, y, z) => f.within([0, 0, z], FLAT, () => curved(f, 'dark', w / 2, (t) => y - 0.12 * t * t, 0.34, 0.26, { tone: [1.1, 0.76, 0.56] }, 8));

// what stands in it, each about its own foot
export const TEMPLE = {
  // the altar: a black stage with gold edges, and on it, where others keep a figure, the black thing they found, gold rays behind it
  altar(f, { candle }) {
    const { r, jit } = f;
    for (const [y, w, d] of [[0.09, 3.6, 1.7], [0.27, 3.1, 1.35]]) f.block('wood', [0, y, 0.05], [w, 0.18, d], FLAT, { bevel: 0.02, tone: [0.5, 0.32, 0.22] });
    f.block('void', [0, 0.76, -0.05], [2.4, 0.8, 0.8], FLAT, { bevel: 0.02, tone: 2.2 });
    for (const y of [0.4, 1.1]) f.block('brass', [0, y, -0.05], [2.5, 0.07, 0.9], FLAT, { bevel: 0.012, tone: 1.1 });
    for (let i = 0; i < 5; i++) f.block('brass', [-0.94 + i * 0.47, 0.75, 0.356], [0.36, 0.44, 0.012], FLAT, { bevel: 0.004, tone: 0.75 });
    f.block('void', [0, 1.25, -0.05], [2.62, 0.13, 0.98], FLAT, { bevel: 0.03, tone: 2 });
    // rays, and the shard of black in its cup
    for (let i = 0; i < 26; i++) { const a = -2.2 + (4.4 * i) / 25; f.plank('brass', [0.2 * Math.sin(a), 2.15 + 0.2 * Math.cos(a), -0.36], [(0.66 + 0.1 * (i % 2)) * Math.sin(a), 2.15 + (0.8 + 0.12 * (i % 2)) * Math.cos(a), -0.36], 0.035, 0.012, { n: [0, 0, 1], tone: 1.1 }); }
    f.tube('brass', Array.from({ length: 41 }, (_, i) => [0.62 * Math.cos((i / 40) * TAU), 2.15 + 0.76 * Math.sin((i / 40) * TAU), -0.34]), 0.022, 6, { cap: false, tone: 1.2 });
    f.tube('brass', [[0, 1.32, -0.22], [0, 1.38, -0.22], [0, 1.44, -0.22], [0, 1.56, -0.22]], [0.3, 0.32, 0.14, 0.26], 16, { cap: false, tone: 1 });
    f.tube('void', [[0, 1.48, -0.22], [0, 1.72, -0.22], [0, 2.5, -0.22], [0, 2.72, -0.22]], [0.1, 0.19, 0.13, 0.01], 6, { tone: 3 });
    for (let i = 0; i < 46; i++) {
      const [x, z] = [jit(1.18), -0.36 + 0.68 * r()];
      if (Math.abs(x) < 0.34 && z < 0.12) continue;
      candle(f, [x, 1.316, z], 0.08 + 0.3 * r() * (z < 0 ? 1.2 : 0.7));
    }
    for (let i = 0; i < 26; i++) candle(f, [(r() < 0.5 ? -1 : 1) * (0.35 + 1.1 * r()), 0.36, 0.46 + 0.2 * r()], 0.06 + 0.22 * r());
    // a bowl of ash with sticks of incense, tablets with names
    f.tube('china', [[0, 1.316, 0.24], [0, 1.33, 0.24], [0, 1.42, 0.24]], [0.05, 0.07, 0.1], 16, { cap: false, tone: [0.5, 0.7, 0.62] });
    f.tube('sand', [[0, 1.38, 0.24], [0, 1.405, 0.24]], 0.09, 14, { tone: 1 });
    for (const [x, a] of [[-0.02, 0.05], [0.015, -0.08], [0.03, 0.12]]) f.tube('bone', [[x, 1.4, 0.24], [x + a * 0.3, 1.56, 0.25]], 0.003, 4, { tone: 0.6 });
    for (const [x, t] of [[-0.98, '黒野'], [-0.7, '鎮魂'], [0.72, '南無'], [1.0, '雪']]) { f.block('void', [x, 1.35, -0.4], [0.16, 0.06, 0.1], FLAT, { bevel: 0.008, tone: 2.4 }); f.block('void', [x, 1.56, -0.4], [0.12, 0.4, 0.03], FLAT, { bevel: 0.008, tone: 2.4 }); write(f, t, [x, 1.57, -0.382], 0.085, { down: true, brush: true, tone: [1.2, 0.8, 0.28] }); }
    for (const k of [-1, 1]) {
      f.tube('brass', [[k * 1.62, 0, 0.5], [k * 1.62, 0.06, 0.5], [k * 1.62, 1.5, 0.5], [k * 1.62, 1.56, 0.5]], [0.16, 0.05, 0.035, 0.1], 12, { tone: 1 });
      candle(f, [k * 1.62, 1.56, 0.5], 0.24);
    }
    f.mark('light', [-0.7, 1.95, 0.6], { colour: 'candle', power: 17, reach: 13 });
    f.mark('light', [0.75, 1.9, 0.6], { colour: 'candle', power: 17, reach: 13 });
  },
  // the wooden fish they beat the time on, on its cushion, and a great bowl of bronze that rings
  pulpit(f) {
    f.stone('cloth', [-0.22, 0.14, 0], [0.72, 0.24, 0.62], FLAT, { round: 0.7, rough: 0.03, n: 5, tone: [0.5, 0.07, 0.06] });
    f.stone('wood', [-0.22, 0.47, 0], [0.56, 0.46, 0.5], [0, 0, -0.1], { round: 0.95, rough: 0.02, n: 6, tone: [0.9, 0.34, 0.2] });
    f.block('void', [-0.22, 0.4, 0.16], [0.44, 0.05, 0.24], [0.2, 0, -0.1], { bevel: 0.02 });
    for (const k of [-1, 1]) f.stone('brass', [-0.22 + k * 0.15, 0.58, 0.2], [0.05, 0.05, 0.03], FLAT, { round: 1, n: 2, tone: 1 });
    f.tube('wood', [[-0.5, 0.05, 0.42], [0.02, 0.09, 0.5]], 0.014, 7, { tone: 1.2 });
    f.stone('cloth', [0.04, 0.09, 0.5], [0.09, 0.09, 0.09], FLAT, { round: 1, n: 3, tone: [0.8, 0.7, 0.5] });
    f.tube('wood', [[0.38, 0, -0.1], [0.38, 0.3, -0.1]], [0.26, 0.24], 16, { tone: [0.5, 0.3, 0.2] });
    f.stone('cloth', [0.38, 0.35, -0.1], [0.5, 0.13, 0.5], FLAT, { round: 0.8, rough: 0.02, n: 4, tone: [0.62, 0.36, 0.07] });
    f.tube('brass', [[0.38, 0.4, -0.1], [0.38, 0.44, -0.1], [0.38, 0.6, -0.1], [0.38, 0.78, -0.1]], [0.06, 0.16, 0.22, 0.225], 24, { cap: false, tone: 0.9 });
    f.tube('brass', [[0.38, 0.775, -0.1], [0.38, 0.6, -0.1], [0.38, 0.47, -0.1], [0.38, 0.46, -0.1]], [0.21, 0.205, 0.14, 0.01], 24, { cap: false, tone: 0.5 });
  },
  // a drum as tall as a man on its frame, its skins studded round
  organ(f) {
    for (const k of [-1, 1]) {
      for (const z of [-0.42, 0.42]) f.plank('wood', [k * 0.62, 0, z], [k * 0.52, 1.25, z * 0.6], 0.12, 0.12, { n: [0, 0, 1], tone: [0.7, 0.42, 0.28] });
      f.plank('wood', [k * 0.62, 0.12, -0.5], [k * 0.62, 0.12, 0.5], 0.13, 0.11, { n: [0, 1, 0], tone: [0.7, 0.42, 0.28] });
    }
    for (const y of [0.42]) for (const z of [-0.34, 0.34]) f.plank('wood', [-0.62, y, z], [0.62, y, z], 0.12, 0.09, { n: [0, 0, 1], tone: [0.7, 0.42, 0.28] });
    f.tube('wood', [[0, 1.5, -0.62], [0, 1.5, -0.35], [0, 1.5, 0], [0, 1.5, 0.35], [0, 1.5, 0.62]], [0.74, 0.86, 0.9, 0.86, 0.74], 34, { cap: false, tone: [0.86, 0.2, 0.12] });
    for (const k of [-1, 1]) {
      f.within([0, 1.5, k * 0.62], [0, k > 0 ? 0 : Math.PI, 0], () => {
        f.tube('bone', [[0, 0, -0.02], [0, 0, 0.012]], 0.735, 34, { tone: [1.05, 0.96, 0.78], capTone: 1 });
        for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; f.tube('void', Array.from({ length: 13 }, (_, j) => { const t = j / 12; const q = 0.09 + 0.2 * t; return [q * Math.cos(a + 1.8 * t), q * Math.sin(a + 1.8 * t), 0.014]; }), (t) => 0.07 * (1 - t) + 0.008, 6, { tone: 1.6 }); }
      });
      for (let i = 0; i < 40; i++) f.stone('iron', [0.765 * Math.cos((i / 40) * TAU), 1.5 + 0.765 * Math.sin((i / 40) * TAU), k * 0.57], [0.045, 0.045, 0.045], FLAT, { round: 1, n: 2, tone: 1.7 });
    }
    for (const [x, t] of [[0.5, 0.2], [0.62, -0.1]]) f.tube('wood', [[x, 0.52, 0.4], [x + t, 0.56, 0.86]], 0.02, 7, { tone: 1.3 });
  },
  // a low desk with folded sutras and three cushions before it
  pew(f, { n = 0, candle }) {
    const { jit } = f;
    f.block('wood', [0, 0.36, -0.12], [3.6, 0.04, 0.3], FLAT, { bevel: 0.01, tone: [0.7, 0.36, 0.24] });
    for (const x of [-1.72, 0, 1.72]) f.block('wood', [x, 0.17, -0.12], [0.05, 0.34, 0.26], FLAT, { bevel: 0.01, tone: [0.6, 0.32, 0.22] });
    for (let i = 0; i < 3; i++) {
      const x = -1.2 + i * 1.2;
      if ((n * 5 + i * 3) % 7 !== 2) f.stone('cloth', [x + jit(0.08), 0.045, 0.2 + jit(0.04)], [0.6, 0.12, 0.52], [0, jit(0.2), 0], { round: 0.55, rough: 0.03, n: 5, tone: [[0.42, 0.06, 0.06], [0.3, 0.1, 0.26], [0.12, 0.14, 0.24]][(n + i) % 3] });
      if ((n + i) % 3 !== 1) for (let k = 0; k < 3; k++) f.block('paint', [x + jit(0.05), 0.385 + k * 0.01, -0.12], [0.26 - k * 0.05, 0.01, 0.12], [0, jit(0.1), 0], { bevel: 0.002, tone: k ? [1.1, 1.02, 0.82] : [0.2, 0.24, 0.4] });
    }
    for (const k of [-1, 1]) if ((n + k) % 4 === 0) candle(f, [k * 1.7, 0.38, -0.1], 0.1);
  },
  // a bronze bowl on three legs full of ash, incense burning down in it
  font(f) {
    f.tube('stone', [[0, 0, 0], [0, 0.3, 0]], [0.4, 0.36], 8, { tone: 1 });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; f.tube('brass', [[0.27 * Math.cos(a), 0.3, 0.27 * Math.sin(a)], [0.24 * Math.cos(a), 0.44, 0.24 * Math.sin(a)], [0.2 * Math.cos(a), 0.56, 0.2 * Math.sin(a)]], [0.05, 0.05, 0.08], 8, { tone: 0.6 }); }
    f.tube('brass', [[0, 0.5, 0], [0, 0.55, 0], [0, 0.72, 0], [0, 0.9, 0], [0, 0.95, 0]], [0.1, 0.28, 0.38, 0.33, 0.38], 26, { cap: false, tone: 0.62 });
    f.tube('sand', [[0, 0.8, 0], [0, 0.88, 0]], 0.33, 24, { tone: 1.2 });
    for (const k of [-1, 1]) f.tube('brass', [[k * 0.36, 0.72, 0], [k * 0.47, 0.8, 0], [k * 0.46, 0.98, 0], [k * 0.38, 1.0, 0]], 0.025, 8, { tone: 0.7 });
    for (let i = 0; i < 9; i++) f.tube('bone', [[0.2 * Math.cos(i * 2.4), 0.87, 0.2 * Math.sin(i * 2.4)], [0.2 * Math.cos(i * 2.4) + f.jit(0.02), 0.98 + 0.12 * f.r(), 0.2 * Math.sin(i * 2.4)]], 0.004, 4, { tone: [0.5, 0.62, 0.36] });
  },
  // one of the two great posts before the altar
  post: (f, { roof }) => { f.tube('dark', [[0, 0, 0], [0, roof, 0]], 0.24, 18, { tone: [1.1, 0.7, 0.5] }); f.tube('stone', [[0, -0.02, 0], [0, 0.05, 0], [0, 0.1, 0]], [0.36, 0.35, 0.28], 18, { tone: 0.9 }); },
  // small stone children in red bibs on steps, a candle for each of some
  tomb(f, { candle }) {
    for (let i = 0; i < 4; i++) {
      f.block('wood', [-0.42 + i * 0.28, 0.12 + 0.14 * i, 0], [0.3, 0.24 + 0.28 * i, 2.2], FLAT, { bevel: 0.012, tone: [0.42, 0.26, 0.18] });
      for (let j = 0; j < 6; j++) f.within([-0.44 + i * 0.28, 0.24 + 0.28 * i, -0.9 + j * 0.36 + f.jit(0.02)], [0, T + f.jit(0.2), 0], () => jizo(f, FLAT, 0, 0.62));
    }
    for (let j = 0; j < 5; j++) candle(f, [-0.53, 0.24, -0.72 + j * 0.36], 0.05 + 0.06 * f.r());
  },
  // a stand of candles for the dead, two rows on iron spikes under a little roof of brass
  candles(f, { candle }) {
    for (const k of [-1, 1]) f.tube('iron', [[k * 0.27, 0, 0], [k * 0.27, 1.45, 0]], 0.016, 7, { tone: 1.5 });
    f.block('iron', [0, 0.02, 0], [0.6, 0.04, 0.34], FLAT, { bevel: 0.008, tone: 1.4 });
    for (const [y, z] of [[0.78, 0.09], [1.0, -0.08]]) {
      f.block('iron', [0, y, z], [0.56, 0.025, 0.13], FLAT, { bevel: 0.005, tone: 1.5 });
      for (let i = 0; i < 6; i++) if (f.r() > 0.14) candle(f, [-0.22 + i * 0.088, y + 0.012, z], 0.06 + 0.13 * f.r(), 0.016);
    }
    for (const k of [-1, 1]) f.plank('brass', [k * 0.02, 1.52, 0], [k * 0.36, 1.42, 0], 0.4, 0.015, { n: [k * 0.28, 0.96, 0], tone: 0.7 });
    f.mark('light', [0, 1.75, 0.1], { colour: 'candle', power: 6, reach: 8 });
  },
  // half of the screen that cuts the outer room off: posts, sliding panels painted with pines on gold, carved boards over them
  narthex(f, { side: k, pennant, candle }) {
    const [mid, out, top] = [-k * 3.4, k * 2.25, 3.0];
    const w = 1.35;
    const span = [mid + k * w, out];
    const L = Math.abs(span[1] - span[0]);
    for (const x of [span[0], (span[0] + span[1]) / 2, span[1]]) f.plank('dark', [x, 0, 0], [x, 5.4, 0], 0.17, 0.17, { n: [0, 0, 1], tone: [1.1, 0.76, 0.56] });
    for (const [y, t] of [[0.03, 0.06], [top + 0.06, 0.14], [top + 1.0, 0.12], [5.3, 0.2]]) f.plank('dark', [mid, y, 0], [out, y, 0], t, 0.19, { n: [0, 0, 1], seg: 4, tone: [1.1, 0.76, 0.56] });
    f.block('plaster', [(mid + out) / 2, (top + 6.3) / 2 + 0.2, 0], [Math.abs(out - mid), 5.3 - top - 1.1, 0.07], FLAT, { bevel: 0.002, tone: LIME });
    const n = Math.max(2, Math.round(L / 1.1));
    for (let i = 0; i < n; i++) {
      const x = span[0] + (k * (i + 0.5) * L) / n;
      const z = i % 2 ? 0.03 : -0.03;
      f.block('ochre', [x, top / 2 + 0.02, z], [L / n + 0.02, top - 0.06, 0.03], FLAT, { bevel: 0.003, tone: [1.25, 0.98, 0.42] });
      for (const s of [-1, 1]) {
        for (const q of [-1, 1]) f.plank('void', [x + (q * L) / n / 2, 0.04, z + s * 0.017], [x + (q * L) / n / 2, top, z + s * 0.017], 0.05, 0.012, { n: [0, 0, s], tone: 2 });
        f.tube('brass', [[x - k * (L / n / 2 - 0.12), 0.95, z + s * 0.014], [x - k * (L / n / 2 - 0.12), 0.95, z + s * 0.02]], 0.045, 14, { tone: 0.6 });
        // a pine bent by snow, drawn across the panels
        f.tube('void', [[x - L / n / 2.2, 0.8 + 0.35 * (i % 2), z + s * 0.018], [x, 1.3 + 0.2 * (i % 3), z + s * 0.018], [x + L / n / 2.2, 1.55 + 0.15 * (i % 2), z + s * 0.018]], [0.05, 0.035, 0.02], 5, { tone: 2.4 });
        for (let j = 0; j < 4; j++) f.within([x + (j - 1.5) * 0.24, 1.42 + 0.22 * ((i * 3 + j * 2) % 4), z + s * 0.018], FLAT, () => f.stone('void', FLAT, [0.36, 0.13, 0.006], [0, 0, f.jit(0.2)], { round: 0.9, rough: 0.2, n: 3, tone: [2.2, 5, 3.4] }));
      }
    }
    // the carved boards over them, bars and a wave
    for (let i = 0; i < 26; i++) { const x = mix(mid, out, (i + 0.5) / 26); f.plank('dark', [x, top + 0.12, 0], [x, top + 0.94, 0], 0.035, 0.05, { n: [0, 0, 1], tone: 1.5 }); }
    f.within([mid + k * 2.9, top + 2.1, -0.12], [0, Math.PI, 0], () => pennant(f, 0.8, 2.0, { i: k + 2 }));
    for (let i = 0; i < 5; i++) candle(f, [mid + k * (1.4 + i * 0.13), 0, 0.5 + 0.12 * f.r()], 0.08 + 0.2 * f.r());
  },
};
// what hangs in it: bronze lanterns in two rows, a gold canopy over the altar, five-coloured cloths, robes on their pegs, shelves of candles under the windows
export function templeHangings(f, R, { candle, pennant, coat, oilLamp }) {
  for (const z of [-4.6, 0.4, 5.2]) for (const k of [-1, 1]) f.within([k * 1.75, R.h - 2.3, z], [0, 0.4 * z, 0], () => {
    f.tube('iron', [[0, 0.62, 0], [0, 2.25, 0]], 0.012, 5, { tone: 1.6 });
    f.tube('brass', [[0, 0.62, 0], [0, 0.56, 0], [0, 0.42, 0], [0, 0.34, 0], [0, 0.33, 0]], [0.02, 0.07, 0.2, 0.36, 0.34], 6, { tone: 0.72 });
    f.tube('brass', [[0, -0.1, 0], [0, -0.06, 0], [0, 0, 0]], [0.08, 0.24, 0.26], 6, { tone: 0.72 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; f.tube('brass', [[0.22 * Math.cos(a), 0, 0.22 * Math.sin(a)], [0.22 * Math.cos(a), 0.34, 0.22 * Math.sin(a)]], 0.014, 5, { tone: 0.8 }); f.within([0.17 * Math.cos(a + TAU / 12), 0.17, 0.17 * Math.sin(a + TAU / 12)], [0, T - a - TAU / 12, 0], () => f.pane('candle', [[-0.09, -0.14], [0.09, -0.14], [0.09, 0.14], [-0.09, 0.14]])); }
    if (k > 0) f.mark('light', [-1.75, -0.2, 0], { colour: 'candle', power: 15, reach: 13 });
  });
  // the canopy: a gold frame of eight sides hung with strings of beads
  f.within([0, R.h - 1.5, -9.3], FLAT, () => {
    const eight = (q, y) => Array.from({ length: 9 }, (_, i) => [q * Math.cos((i / 8) * TAU + TAU / 16), y, q * Math.sin((i / 8) * TAU + TAU / 16)]);
    f.tube('iron', [[0, 0.6, 0], [0, 1.45, 0]], 0.016, 5, { tone: 1.5 });
    f.tube('brass', [[0, 0.62, 0], [0, 0.5, 0], [0, 0.26, 0], [0, 0.2, 0]], [0.06, 0.2, 0.62, 0.66], 8, { tone: 0.95 });
    for (const [q, y, r] of [[0.66, 0.2, 0.03], [0.62, 0.02, 0.022]]) f.tube('brass', eight(q, y), r, 6, { cap: false, tone: 1.1 });
    for (let i = 0; i < 8; i++) { const [x, , z] = eight(0.62, 0)[i]; f.plank('brass', [x, 0.02, z], [x, 0.2, z], 0.04, 0.02, { tone: 1 }); for (let j = 0; j < 7; j++) f.stone(j % 3 ? 'brass' : 'void', [x, -0.03 - j * 0.055, z], [0.032, 0.04, 0.032], FLAT, { round: 1, n: 2, tone: j % 3 ? 1.2 : 2.4 }); }
  });
  // the outer room: robes on their pegs, a lamp
  f.within([0, 3.6, 9.3], FLAT, () => (oilLamp(f, { power: 7, reach: 9 }), f.tube('iron', [[0, 0.3, 0], [0, R.h - 3.6, 0]], 0.01, 5)));
  f.within([0, 0, R.d / 2], [0, Math.PI, 0], () => [-3.3, -2.3, -1.75, 1.75, 2.3, 3.3].forEach((x, i) => coat(f, x, [[0.32, 0.045, 0.045], [0.09, 0.085, 0.09], [0.32, 0.045, 0.045]][i % 3])));
  // cloths of five colours from the posts, and two red ones by the altar
  for (const k of [-1, 1]) {
    for (const z of [-5, -1, 3]) f.within([k * (R.w / 2 - 0.42), R.h - 0.75, z], [0, -k * T, 0], () => {
      f.tube('dark', [[-0.3, 0.02, 0], [0.3, 0.02, 0]], 0.02, 6);
      [[0.1, 0.3, 0.16], [0.72, 0.5, 0.1], [0.66, 0.08, 0.06], [0.9, 0.86, 0.76], [0.26, 0.1, 0.34]].forEach((tone, i) => f.sheet('cloth', (u, v) => [-0.25 + 0.1 * i + (u - 0.5) * 0.094, -2.6 * v, 0.02 * Math.sin(v * 7 + i + z) * v], 2, 18, { w: 0.09, d: 2.6, tone, skip: (u, v) => v > 0.9 + 0.08 * Math.sin(i * 2.1 + z) }));
    });
    f.within([k * 4.1, R.h - 0.9, -R.d / 2 + 0.3], FLAT, () => pennant(f, 0.6, 2.4, { i: k }));
  }
  for (const k of [-1, 1]) for (const z of [-7, -3, 1, 5]) {
    f.plank('dark', [k * (R.w / 2 - 0.2), 1.02, z - 1.05], [k * (R.w / 2 - 0.2), 1.02, z + 1.05], 0.2, 0.035, { n: [0, 1, 0], tone: 1.4 });
    for (const q of [-0.8, 0.8]) f.plank('dark', [k * (R.w / 2 - 0.08), 0.84, z + q], [k * (R.w / 2 - 0.24), 1.0, z + q], 0.05, 0.04, { n: [0, 0, 1], tone: 1.4 });
    for (let i = 0; i < 6; i++) candle(f, [k * (R.w / 2 - 0.2), 1.037, z - 0.75 + i * 0.3], 0.07 + 0.16 * f.r());
  }
  for (let i = 0; i < 14; i++) candle(f, [(i % 2 ? 1 : -1) * (1.12 + 0.08 * f.r()), 0, 8.4 - Math.floor(i / 2) * 2.25], 0.1 + 0.14 * f.r());
}
// half of the gate's double door: heavy planks, iron studs in rows, an iron ring
export function gateLeaf(f, { w, h }) {
  for (let i = 0; i < 4; i++) f.plank('leafwood', [((i + 0.5) * w) / 4, 0.01, 0], [((i + 0.5) * w) / 4, h - 0.01, 0], w / 4 - 0.004, 0.05, { n: [0, 0, 1], seg: 3, bevel: 0.006, tone: tint([1.15, 0.22, 0.13], 1 + f.jit(0.1)) });
  for (const k of [-1, 1]) {
    for (const v of [0.08, 0.36, 0.64, 0.92]) {
      f.plank('leafwood', [0.02, v * h, k * 0.034], [w - 0.02, v * h, k * 0.034], 0.11, 0.024, { n: [0, 0, k], bevel: 0.006, tone: [0.92, 0.17, 0.1] });
      for (let i = 0; i < 5; i++) f.stone('iron', [0.09 + (i * (w - 0.18)) / 4, v * h, k * 0.05], [0.05, 0.05, 0.03], FLAT, { round: 1, n: 2, tone: 1.8 });
    }
    f.tube('iron', Array.from({ length: 15 }, (_, j) => [w - 0.12 + 0.05 * Math.sin((j / 14) * TAU), 0.5 * h - 0.05 + 0.05 * Math.cos((j / 14) * TAU), k * 0.062]), 0.009, 6, { cap: false, tone: 2 });
    f.stone('iron', [w - 0.12, 0.5 * h, k * 0.05], [0.09, 0.09, 0.03], FLAT, { round: 1, n: 3, tone: 1.8 });
  }
}
