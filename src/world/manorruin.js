// What the years did to the outside of the manor: dry creepers up its walls, slates gone from its roofs, boarded windows, and the stone beasts that lean from its edges

import { ROOMS, WINDOWS, SKIN } from './manorplan.js';
import { FLAT, TAU, mix } from './manorkit.js';
import { boards, raven } from './manordread.js';

// a dry creeper up a wall from (u, 0), high metres up and leaning towards lean
export function creeper(f, u, high, lean = 0, thick = 0.12) {
  const grow = (x, y, l, way, r, deep) => {
    const pts = [[x, y, 0.1]];
    const n = Math.max(3, Math.round(l / 0.75));
    for (let i = 1; i <= n; i++) {
      way += f.jit(0.5) - 0.12 * way;
      x += (l / n) * Math.sin(way + lean * 0.25);
      y += (l / n) * Math.cos(way);
      pts.push([x, y, 0.08 + 0.09 * f.r()]);
      if (deep < 2 && f.r() < (deep ? 0.34 : 0.6)) grow(x, y, l * (0.24 + 0.3 * f.r()) * (1 - (0.5 * i) / n), way + (f.r() < 0.5 ? -1 : 1) * (0.6 + 0.7 * f.r()), r * 0.5, deep + 1);
      // the few leaves it kept
      if (deep) for (let j = 0; j < 2; j++) if (f.r() < 0.6) f.within([x + f.jit(0.3), y + f.jit(0.3), 0.14], [f.jit(0.7), f.jit(0.9), f.r() * 6], () => { const s = 0.15 + 0.12 * f.r(); f.sheet('vine', (a, b) => [(a - 0.5) * s * Math.sin(Math.min(1, b + 0.2) * 2.6), b * s, 0.02 * Math.sin(b * 3)], 1, 2, { w: 0.1, d: 0.1, tone: [0.5, 0.24, 0.12] }); });
    }
    f.tube('bark', pts, pts.map((_, i) => r * (1 - (0.75 * i) / n)), deep ? 4 : 6, { tone: 0.75 });
  };
  for (let i = 0; i < 3; i++) grow(u + f.jit(0.5), -0.2, high * (0.6 + 0.4 * f.r()), f.jit(0.5), thick * (1 - 0.2 * i), 0);
}

// a winged beast of stone crouched on a corbel, leaning out along +z
export function gargoyle(f, s = 1) {
  const at = (p) => p.map((v) => v * s);
  const tone = 0.5;
  const lump = (p, d, r = FLAT, n = 3) => f.stone('stone', at(p), at(d), r, { n, round: 0.95, rough: 0.05, tone });
  f.block('stone', at([0, -0.14, 0.05]), at([0.5, 0.28, 0.8]), FLAT, { bevel: 0.05 * s, tone });
  lump([0, 0.24, -0.06], [0.52, 0.5, 0.62]);
  lump([0, 0.42, 0.24], [0.42, 0.44, 0.5], [0.5, 0, 0]);
  f.tube('stone', [[0, 0.5, 0.38], [0, 0.62, 0.58], [0, 0.7, 0.8]].map(at), [0.17 * s, 0.13 * s, 0.11 * s], 8, { tone });
  lump([0, 0.74, 0.92], [0.25, 0.23, 0.32]);
  lump([0, 0.7, 1.1], [0.17, 0.1, 0.24]);
  lump([0, 0.6, 1.05], [0.14, 0.05, 0.22], [0.32, 0, 0], 3);
  for (const k of [-1, 1]) {
    f.tube('stone', [[k * 0.08, 0.82, 0.86], [k * 0.17, 0.96, 0.78], [k * 0.2, 1.1, 0.62]].map(at), [0.045 * s, 0.035 * s, 0.008 * s], 5, { tone });
    f.tube('stone', [[k * 0.18, 0.44, 0.3], [k * 0.25, 0.22, 0.44], [k * 0.2, 0.02, 0.4]].map(at), [0.09 * s, 0.065 * s, 0.07 * s], 6, { tone });
    lump([k * 0.25, 0.18, 0.02], [0.2, 0.34, 0.46]);
    // folded wings: three fingers and the skin between them
    const tips = [[k * 0.62, 1.12, -0.12], [k * 0.72, 0.72, -0.44], [k * 0.5, 0.26, -0.56]];
    const root = [k * 0.14, 0.56, 0.06];
    for (const t of tips) f.tube('stone', [root, root.map((v, i) => mix(v, t[i], 0.5) + (i === 1 ? 0.12 : 0)), t].map(at), [0.05 * s, 0.035 * s, 0.012 * s], 5, { tone });
    for (const flip of [false, true]) f.sheet('stone', (u, v) => {
      const q = u * 2;
      const i = Math.min(1, Math.floor(q));
      const t = tips[i].map((c, j) => mix(c, tips[i + 1][j], q - i));
      const d = v * (1 - 0.2 * Math.sin((q - i) * Math.PI));
      return at(root.map((c, j) => mix(c, t[j], d) + (j === 1 ? 0.24 * d * (1 - d) * 2 : 0)));
    }, 8, 4, { w: 0.8 * s, d: 0.8 * s, tone: tone * 0.9, spread: 0.03, flip });
  }
}

// a hole where the slates came off: the dark under it, bare rafters, a few hanging on its rim; lies in the plane of the roof, up is up the slope
function hole(f, w, h) {
  const rim = (a) => 1 + 0.16 * Math.sin(a * 3 + w) + 0.12 * Math.sin(a * 7 + h) + 0.08 * Math.sin(a * 11);
  f.sheet('void', (u, v) => { const a = u * TAU; const r = v * rim(a); return [(w / 2) * r * Math.cos(a), (h / 2) * r * Math.sin(a), 0.12]; }, 26, 1, { w, d: h });
  for (let x = -w / 2 + 0.3; x < w / 2; x += 0.62) { const l = (h / 2) * Math.sqrt(Math.max(0.05, 1 - (2 * x / w) ** 2)); f.plank('dark', [x, -l, 0.14], [x + f.jit(0.06), l * (f.r() < 0.25 ? 0.2 : 1), 0.14], 0.12, 0.05, { n: [0, 0, 1], tone: 1.5 }); }
  for (let i = 0; i < 15; i++) { const a = f.r() * TAU; f.block('shingle', [(w / 2) * rim(a) * Math.cos(a), (h / 2) * rim(a) * Math.sin(a), 0.17], [0.34, 0.42, 0.025], [f.jit(0.3), f.jit(0.3), f.jit(0.9)], { bevel: 0.004, tone: 0.3 + 0.2 * f.r() }); }
}

export function ruin(f) {
  // creepers up the front of the wings, the towers and round the back
  const wall = (x, z, ry, build) => f.within([x, 0, z], [0, ry, 0], build);
  for (const [x, high, lean] of [[-51, 17, 0.6], [-40.5, 11, -0.5], [-27, 19, 0.4], [-20, 9, -0.8], [22.6, 14, 0.7], [34, 8, -0.4], [45.4, 18, 0.5], [54, 12, -0.7]]) wall(x, 20 + SKIN, 0, () => creeper(f, 0, high, lean));
  for (const [x, z, high, lean] of [[-7.6, 28 + SKIN, 15, 0.5], [8.3, 28 + SKIN, 10, -0.6]]) wall(x, z, 0, () => creeper(f, 0, high, lean));
  for (const [x, z, high] of [[-8, -41 - SKIN, 11], [5, -41 - SKIN, 8]]) wall(x, z, Math.PI, () => creeper(f, 0, high, 0.3));
  // beasts under the battlements
  for (const k of [-1, 1]) {
    for (const x of [19, 27.4, 35.6, 43.8, 52]) wall(k * x, 20 + SKIN, 0, () => f.within([0, 21.2, 0.25], FLAT, () => gargoyle(f, 1.35)));
    wall(k * 8.3, 28 + SKIN, 0, () => f.within([0, 21.6, 0.25], [0, k * 0.35, 0], () => gargoyle(f, 1.7)));
    wall(k * 4.1, 28 + SKIN, 0, () => f.within([0, 7.9, 0.2], [0, k * 0.2, 0], () => gargoyle(f, 0.9)));
  }
  // slates gone from the long roof and the hall's
  for (const [x, t, w, h] of [[-46, 0.42, 4.6, 3.4], [-31, 0.62, 2.6, 2.4], [-18.5, 0.3, 3.2, 2.2], [21, 0.55, 3.6, 3.6], [37.5, 0.35, 2.4, 2.8], [50.5, 0.6, 4.2, 2.6]]) f.within([x, 22.45 + 12.5 * t, 20.39 - 8.85 * t], [-0.616, 0, 0], () => hole(f, w, h));
  // boards over some of the lower windows
  for (const w of WINDOWS) {
    if (w.side !== 's' || w.open || w.great || (w.n * 7 + Math.round(w.c)) % 5) continue;
    const q = ROOMS.find((r) => r.id === w.room);
    f.within([w.c, w.y, q.z1 + SKIN + 0.1], FLAT, () => boards(f, { u: 0, y: 0, w: w.w, h: w.h }));
  }
  // ravens along the ridge
  for (const [x, ry] of [[-38, 0.4], [-36.9, -0.3], [16.6, 0.2], [41, 0.5], [42.1, 0.1], [43.4, -0.5]]) raven(f, [x, 35, 11.5], ry, 1.5);
}
