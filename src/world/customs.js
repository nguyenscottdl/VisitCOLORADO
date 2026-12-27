// What the people of the valley put up: the fire tower with its bell and loudspeakers, the temple's great bell, huts of snow with a candle in them, tents on the ice, and the old stones that watch the roads

import { pointed, slope, swept } from './eaves.js';
import { dab, drift } from './works.js';
import { box } from './street.js';
import { kanban, tint } from './yama.js';
import { write } from './kanji.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const RED = [0.62, 0.105, 0.06];
const CLOTH = [1.25, 0.12, 0.09];
const PATINA = [0.34, 1.35, 1.75];
const WHITE = [1.22, 1.2, 1.12];
const CUP = [1.1, 1.12, 1.1];
const STRAW = [1.15, 1.75, 2.7];
const ring = (r, y, n = 24, from = 0) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(from + (i / n) * TAU), y, r * Math.sin(from + (i / n) * TAU)]);

// ---- the fire tower ----

const TALL = 9.6;
// a tower of angle iron on four feet, its ladder, its floor under a hood, the long bell, a red lamp, and the horns the town speaks through
export function fireTower(f, g = () => 0) {
  const { r } = f;
  const half = (y) => mix(1.15, 0.52, y / TALL);
  const at = (a, b, y) => [a * half(y), y, b * half(y)];
  const o = { bevel: 0.004, tone: 1.35 };
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const low = g(a * 1.15, b * 1.15);
    f.block('concrete', [a * 1.17, low + 0.04, b * 1.17], [0.44, 0.44, 0.44], FLAT, { bevel: 0.03 });
    f.plank('steel', at(a, b, low + 0.2), at(a, b, TALL), 0.09, 0.014, { ...o, n: [a, 0, 0] });
    f.plank('steel', at(a, b, low + 0.2), at(a, b, TALL), 0.09, 0.014, { ...o, n: [0, 0, b] });
  }
  const rows = 6;
  for (let i = 0; i <= rows; i++) {
    const y = mix(0.5, TALL - 0.1, i / rows);
    for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const p = (s, v) => [a * half(v) + b * s * half(v), v, b * half(v) + a * s * half(v)];
      f.plank('steel', p(-1, y), p(1, y), 0.07, 0.012, { ...o, n: [a, 0, b] });
      if (i < rows) { const v = mix(0.5, TALL - 0.1, (i + 1) / rows); f.tube('steel', [p(-1, y), p(1, v)], 0.013, 6, { tone: 1.3 }); f.tube('steel', [p(1, y), p(-1, v)], 0.013, 6, { tone: 1.3 }); }
      if (i) dab(f, [a * half(y), y + 0.035, b * half(y)], a ? 0.05 : 1.6 * half(y), a ? 1.6 * half(y) : 0.05, 0.04);
    }
  }
  // the ladder up its front
  const step = (y) => [0, y, half(y) + 0.14];
  for (const k of [-1, 1]) f.tube('steel', [[k * 0.2, 0.15, half(0.15) + 0.14], [k * 0.2, TALL + 1.0, half(TALL) + 0.14]], 0.018, 8, { tone: 1.5 });
  for (let y = 0.45; y < TALL + 0.2; y += 0.32) f.tube('steel', [[-0.2, y, step(y)[2]], [0.2, y, step(y)[2]]], 0.012, 7, { tone: 1.6 });
  for (let y = 1.2; y < TALL; y += 2.1) for (const k of [-1, 1]) f.tube('steel', [[k * 0.2, y, step(y)[2]], [k * 0.2, y, half(y)]], 0.011, 6, { tone: 1.4 });
  // the round floor, its rail, the hood on four posts, a point on it
  f.tube('steel', [[0, TALL - 0.06, 0], [0, TALL, 0]], 1.02, 24, { tone: 1.0, capTone: 0.9 });
  for (const [y, q] of [[0.98, 0.02], [0.62, 0.013], [0.3, 0.013]]) { const list = ring(0.97, TALL + y, 28, Math.PI / 2 + 0.3).filter((_, i) => i <= 25); f.tube('steel', list, q, 7, { tone: 1.5 }); }
  for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 + 0.3 + (i / 12) * TAU * (25 / 28); f.tube('steel', [[0.97 * Math.cos(a), TALL - 0.02, 0.97 * Math.sin(a)], [0.97 * Math.cos(a), TALL + 0.98, 0.97 * Math.sin(a)]], 0.013, 6, { tone: 1.4 }); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) f.tube('steel', [[a * 0.62, TALL - 0.02, b * 0.62], [a * 0.62, TALL + 2.26, b * 0.62]], 0.03, 9, { tone: 1.4 });
  for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) f.tube('steel', [[a * 0.62 - b * 0.62, TALL + 2.2, b * 0.62 - a * 0.62], [a * 0.62 + b * 0.62, TALL + 2.2, b * 0.62 + a * 0.62]], 0.026, 8, { tone: 1.4 });
  const roof = [2.16, 2.2, 2.26, 2.5, 2.8, 3.1, 3.3].map((y) => [0, TALL + y, 0]);
  f.tube('hull', roof, [1.16, 1.18, 1.14, 0.78, 0.4, 0.12, 0.05], 28, { tone: RED, capTone: 0.6 });
  f.tube('snow', [2.27, 2.36, 2.62, 2.92, 3.16].map((y) => [0, TALL + y, 0]), [1.12, 1.1, 0.72, 0.33, 0.1], 24, { rough: 0.06 });
  // the bell: long and narrow, its mallet on a cord
  f.tube('iron', [[0, TALL + 2.6, 0], [0, TALL + 1.95, 0]], 0.014, 6);
  f.tube('brass', [1.98, 1.95, 1.88, 1.6, 1.36, 1.3].map((y) => [0, TALL + y, 0]), [0.03, 0.1, 0.17, 0.195, 0.215, 0.23], 22, { tone: 0.75 });
  f.tube('brass', ring(0.205, TALL + 1.52), 0.01, 6, { cap: false, tone: 0.9 });
  f.tube('ochre', [[0.62, TALL + 2.18, 0.1], [0.5, TALL + 1.6, 0.14], [0.36, TALL + 1.42, 0.06]], 0.008, 5, { cap: false, tone: [1.4, 1.6, 1.8] });
  f.tube('wood', [[0.44, TALL + 1.36, 0.06], [0.25, TALL + 1.4, 0.02]], 0.028, 9, { tone: 1.2 });
  // a red lamp under the hood's edge, and four horns on a pole above
  f.tube('iron', [[0, TALL + 2.18, 1.05], [0, TALL + 2.06, 1.05]], 0.02, 7);
  f.tube('glow:red', [[0, TALL + 2.08, 1.05], [0, TALL + 1.96, 1.05]], 0.055, 12);
  f.mark('light', [0, TALL + 1.7, 1.3], { colour: 'red', power: 3, reach: 9, night: true });
  f.tube('steel', [[0, TALL + 3.24, 0], [0, TALL + 4.7, 0]], 0.04, 10, { tone: 1.5 });
  for (let i = 0; i < 4; i++) {
    const a = 0.4 + (i / 4) * TAU;
    f.within([0, TALL + 4.0 + (i % 2) * 0.42, 0], [0, a, 0], () => {
      f.tube('steel', [[0, 0, 0], [0, 0, 0.16]], 0.02, 7, { tone: 1.4 });
      f.tube('hull', [[0, 0, 0.12], [0, 0, 0.3]], 0.075, 14, { tone: [0.7, 0.72, 0.72] });
      f.tube('hull', [[0, 0, 0.28], [0, 0, 0.42], [0, 0, 0.56], [0, 0, 0.62], [0, 0, 0.6], [0, 0, 0.44], [0, 0, 0.32]], [0.05, 0.085, 0.17, 0.24, 0.225, 0.075, 0.03], 18, { cap: false, tone: [0.92, 0.93, 0.9] });
      f.block('void', [0, 0, 0.33], [0.05, 0.05, 0.02], FLAT, { bevel: 0.004 });
      dab(f, [0, 0.15, 0.46], 0.2, 0.22, 0.05);
    });
  }
  // the grey box they are driven from, the cable up to them
  f.block('steel', [0, 1.55, -half(1.5) - 0.1], [0.42, 0.6, 0.2], FLAT, { bevel: 0.015, tone: 1.6 });
  for (const y of [1.36, 1.74]) f.plank('steel', [-half(y), y, -half(y) - 0.01], [half(y), y, -half(y) - 0.01], 0.05, 0.02, { ...o, n: [0, 0, 1] });
  write(f, '防災', [0, 1.6, -half(1.5) - 0.206], 0.001, {});
  f.tube('rubber', [[0.1, 1.84, -half(1.8) - 0.06], [0.1, 5, -half(5) - 0.02], [0.1, TALL - 0.1, -half(TALL) - 0.02]], 0.014, 6);
  for (const k of [-1, 1]) drift(f, [k * 1.1, g(k, 0.6) - 0.05, 0.2], 1.6, 2.4, 0.34, 0.1 * k + 0.1 * r());
}
export const TOWER_SOLIDS = [[-1.17, -1.17, 0.46, 0.46], [1.17, -1.17, 0.46, 0.46], [-1.17, 1.17, 0.46, 0.46], [1.17, 1.17, 0.46, 0.46], [0, 1.3, 0.5, 0.12], [0, -1.18, 0.5, 0.3]];
// where you stand to strike it from the ground: by a cord that hangs down
export const TOWER_HIGH = TALL + 5;

// ---- the temple's bell ----

// four posts leaning in on a stone terrace, a roof that sweeps up at its corners, the bronze bell and the log that strikes it
export function bellTower(f, g = () => 0) {
  const { jit } = f;
  const low = Math.min(g(-2, -2), g(2, -2), g(-2, 2), g(2, 2), 0);
  // the floor of its terrace, and its eaves over that
  const [F, ROOF] = [0.78, 2.7];
  box(f, 'stone', [-2.05, 2.05], [low - 0.3, F - 0.14], [-2.05, 2.05], { bevel: 0.04, tone: 1.0 });
  // the terrace is laid of cut stones, a course over the edge
  for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) for (let i = 0; i < 5; i++) for (const [j, y] of [0.12, 0.42].entries()) { const u = -1.66 + i * 0.83 + (j ? 0 : 0.02); f.within([a * 2.06, y, b * 2.06], [0, Math.atan2(a, b), 0], () => f.block('stone', [u, 0, 0], [0.8, 0.28, 0.1], [0, 0, jit(0.008)], { bevel: 0.025, wear: 0.012, tone: 1 + jit(0.14) })); }
  f.block('slab', [0, F - 0.07, 0], [4.5, 0.16, 4.5], FLAT, { bevel: 0.03, tone: 1.1 });
  for (let i = 0; i < 3; i++) f.block('stone', [0, F - 0.3 - i * 0.24 + 0.05, 2.36 + i * 0.32], [1.7, 0.24, 0.42], FLAT, { bevel: 0.03, wear: 0.012, tone: 1.1 });
  const lean = (y) => mix(1.42, 1.12, (y - F) / 2.9);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    f.tube('stone', [[a * 1.42, F - 0.02, b * 1.42], [a * 1.42, F + 0.1, b * 1.42], [a * 1.41, F + 0.2, b * 1.41]], [0.27, 0.27, 0.2], 16, { tone: 1.15 });
    f.tube('dark', [F + 0.18, F + 1.5, F + 2.95].map((y) => [a * lean(y), y, b * lean(y)]), [0.15, 0.145, 0.135], 14, { tone: 1.5 });
  }
  for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) f.within(FLAT, [0, Math.atan2(a, b), 0], () => {
    for (const [y, w, more] of [[F + 0.62, 0.16, 0.02], [F + 2.3, 0.2, 0.3], [F + 2.92, 0.24, 0.42]]) f.plank('dark', [-lean(y) - more, y, lean(y)], [lean(y) + more, y, lean(y)], w, 0.12, { n: [0, 0, 1], tone: 1.45 });
    // the carved blocks between its beams
    for (const x of [-0.95, 0, 0.95]) { f.block('dark', [x, F + 2.62, lean(F + 2.6)], [0.16, 0.4, 0.13], FLAT, { bevel: 0.02, tone: 1.4 }); f.block('dark', [x, F + 2.76, lean(F + 2.6) + 0.03], [0.42, 0.12, 0.2], FLAT, { bevel: 0.03, tone: 1.5 }); }
    // rafters along the underside of the roof, out from the plate it rests on
    for (let i = 0; i < 12; i++) {
      const x = -2.035 + i * 0.37;
      const from = Math.max(1.3, Math.abs(x) + 0.08);
      const p = Array.from({ length: 4 }, (_, j) => { const d = mix(from, 2.42, j / 3); const v = 1 - (d - 0.12) / 2.38; return [x, F + ROOF + 1.9 * v ** 1.4 - 0.185 + 0.3 * Math.abs(x / d) ** 3 * (1 - v) ** 2, d]; });
      for (let j = 1; j < 4 && from < 2.25; j++) f.plank('dark', p[j - 1], p[j], 0.07, 0.09, { bevel: 0.01, tone: 1.3 });
    }
  });
  f.plank('dark', [-1.2, F + 2.86, 0], [1.2, F + 2.86, 0], 0.24, 0.26, { n: [0, 0, 1], tone: 1.45 });
  f.block('dark', [0, F + 3.09, 0], [2.9, 0.2, 2.9], FLAT, { bevel: 0.01, tone: 1.0 });
  f.within([0, F + ROOF, 0], FLAT, () => {
    pointed(f, 2.5, 1.9, { tone: PATINA, t: 0.14, lift: 0.3, snow: 0.36, ribs: 7, ice: 0.5, top: 0.12 });
    f.tube('copper', [1.78, 1.9, 1.98, 2.06, 2.16, 2.3, 2.42, 2.62].map((y) => [0, y, 0]), [0.24, 0.24, 0.12, 0.1, 0.17, 0.17, 0.08, 0.01], 16, { tone: PATINA });
  });
  // the bell: bands crossing on its side, rows of studs under its shoulder, two lotus flowers where it is struck
  f.within([0, F + 0.95, 0], FLAT, () => {
    const B = { tone: [0.2, 0.42, 0.52] };
    f.tube('iron', [[0, 1.8, 0], [0, 1.56, 0]], 0.03, 8);
    f.tube('brass', [[-0.09, 1.44, 0], [-0.1, 1.56, 0], [0, 1.64, 0], [0.1, 1.56, 0], [0.09, 1.44, 0]], 0.035, 9, B);
    const wall = [[1.46, 0.02], [1.45, 0.2], [1.4, 0.31], [1.28, 0.375], [0.9, 0.41], [0.5, 0.43], [0.16, 0.455], [0.05, 0.48], [0, 0.485], [0, 0.42], [0.1, 0.4], [0.6, 0.37], [1.1, 0.33], [1.3, 0.2]];
    f.tube('brass', wall.map(([y]) => [0, y, 0]).map((p, i) => [0, p[1] - (i === 9 ? 0.0005 : 0), 0]), wall.map(([, q]) => q), 34, { ...B, cap: false });
    f.sheet('brass', (u, v) => { const q = 0.21 * v; return [q * Math.cos(u * TAU), 1.45 - 0.0005 - 0.004 * v, q * Math.sin(u * TAU)]; }, 24, 2, { ...B, loop: true, flip: true });
    for (const y of [1.2, 0.92, 0.62, 0.34, 0.12]) f.tube('brass', ring(mix(0.462, 0.388, y / 1.2) - (y > 1 ? 0.004 : 0.004), y, 34), 0.012, 6, { ...B, cap: false });
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i / 4) * TAU; f.tube('brass', [0.12, 0.62, 1.2].map((y) => [(mix(0.462, 0.388, y / 1.2) - 0.004) * Math.sin(a), y, (mix(0.462, 0.388, y / 1.2) - 0.004) * Math.cos(a)]), 0.02, 6, B); }
    for (let i = 0; i < 28; i++) if (i % 7 < 5) for (const y of [1.14, 1.06, 0.98]) { const a = ((i + 1) / 28) * TAU + 0.02; f.stone('brass', [0.405 * Math.sin(a), y, 0.405 * Math.cos(a)], [0.045, 0.045, 0.045], [0, a, 0], { ...B, round: 1, rough: 0, n: 2 }); }
    for (const a of [Math.PI / 2, -Math.PI / 2]) f.within([Math.sin(a) * 0.45, 0.24, Math.cos(a) * 0.45], [0, a, 0], () => { f.tube('brass', [[0, 0, -0.03], [0, 0, 0.012]], 0.085, 16, B); f.tube('brass', [[0, 0, 0], [0, 0, 0.022]], 0.04, 12, B); });
  });
  // the log on its two pairs of ropes, and the cord to swing it by
  f.tube('log', [[0.78, F + 1.19, 0], [1.4, F + 1.19, 0], [2.0, F + 1.19, 0]], [0.085, 0.09, 0.085], 14, { rough: 0.03, capTone: 1.7 });
  for (const x of [0.98, 1.72]) {
    f.tube('ochre', ring(0.096, 0, 14).map(([a, , b]) => [x, F + 1.19 + a, b]), 0.014, 6, { cap: false, tone: STRAW });
    for (const k of [-1, 1]) f.tube('ochre', [[x, F + 1.27, k * 0.05], [Math.min(x, 1.13), F + 2.3, k * 0.1], [Math.min(x, 1.1), F + 2.98, k * 0.12]], 0.013, 6, { tone: STRAW });
  }
  f.tube('ochre', [[1.35, F + 1.1, 0], [1.36, F + 0.8, 0.02], [1.35, F + 0.45, 0]], [0.016, 0.016, 0.03], 7, { tone: STRAW });
  f.within([0, F + 2.62, lean(F + 2.6) + 0.14], [0.12, 0, 0], () => { f.block('dark', [0, 0, 0], [0.86, 0.36, 0.05], FLAT, { bevel: 0.015, tone: 1 }); write(f, '梵鐘', [0, 0, 0.03], 0.25, { gap: 1.25, tone: [0.95, 0.72, 0.28] }); });
  for (const [x, z, w, d] of [[-2.7, 0, 1.2, 4], [2.7, 0, 1.2, 4], [0, -2.7, 4.4, 1.2]]) drift(f, [x, low - 0.03, z], w, d, 0.5, jit(0.05));
}
export const BELL_SOLIDS = [[0, 0, 4.4, 4.3], [0, 2.7, 1.7, 0.9]];
// where you stand to swing the log
export const STRIKE = [1.0, 3.5];

// ---- huts of snow ----

const HUT = { R: 1.95, H: 2.5, r: 1.36, h: 1.86, w: 0.84, y: 1.42 };
// the arch of the way in: [x, y] for s 0..1 from its left foot over its top to its right
const arch = (s, more = 0) => { const q = HUT.w / 2 + more; const up = HUT.y - q; const l = 2 * up + Math.PI * q; let d = s * l; if (d < up) return [-q, d]; d -= up; if (d < Math.PI * q) return [-q * Math.cos(d / q), up + q * Math.sin(d / q)]; return [q, up - (d - Math.PI * q)]; };
const inDoor = (x, y, z) => z > 0 && y < HUT.y && Math.abs(x) < HUT.w / 2 && (y < HUT.y - HUT.w / 2 || Math.hypot(x, y - HUT.y + HUT.w / 2) < HUT.w / 2);
// a round hut of packed snow you can go into: a shelf in its back wall for the god of water, a charcoal burner, mats and cushions
export function kamakura(f, x, z, turn, g = () => 0) {
  f.within([x, g(x, z), z], [0, turn, 0], () => {
    const { R, H, r, h } = HUT;
    const seed = f.r() * 40;
    const skin = (Q, T, bump, base = -0.35) => (u, v) => {
      const a = u * TAU;
      const e = mix(Math.asin(base / T), Math.PI / 2, v);
      const p = [Q * Math.cos(e) * Math.sin(a), T * Math.sin(e), Q * Math.cos(e) * Math.cos(a)];
      const far = p[2] > 0 ? sm(0.05, 0.6, Math.hypot(Math.max(0, Math.abs(p[0]) - HUT.w / 2), Math.max(0, p[1] - HUT.y))) : 1;
      const k = 1 + bump * far * (f.lump(seed + p[0] * 2.2 + p[1], p[2] * 2.2 + 9) - 0.4) * Math.cos(e) ** 0.3;
      return p.map((c, i) => (i === 1 ? c * (1 + (k - 1) * 0.5) : c * k));
    };
    const [out, inn] = [skin(R, H, 0.1), skin(r, h, 0.05)];
    const o = { loop: true, w: TAU * R, d: 3.4 };
    f.sheet('snow', out, 72, 34, { ...o, flip: true, skip: (u, v) => inDoor(...out(u, v)) });
    f.sheet('snow', inn, 60, 26, { ...o, w: TAU * r, d: 2.4, tone: [0.98, 0.94, 0.88], skip: (u, v) => inDoor(...inn(u, v)) });
    // the way in through the wall, as thick as it is
    const on = (Q, T, px, py) => Q * Math.sqrt(Math.max(0, 1 - (py / T) ** 2 - (px / Q) ** 2));
    f.sheet('snow', (u, v) => { const [px, py] = arch(u); return [px, py - (u === 0 || u === 1 ? 0.3 : 0), mix(on(r, h, px, py), on(R, H, px, py), v)]; }, 40, 6, { w: 3.4, d: 0.7, flip: true, tone: [1, 0.98, 0.95] });
    // the shelf cut for the god of water: his paper, two candles, oranges and rice cakes
    f.within([0, 0, -r + 0.24], FLAT, () => {
      f.block('snow', [0, 0.44, 0], [1.02, 1.0, 0.44], FLAT, { bevel: 0.05, wear: 0.012 });
      f.block('wood', [0, 0.95, 0.03], [0.9, 0.03, 0.34], FLAT, { bevel: 0.006, tone: [1.3, 1.05, 0.76] });
      f.within([0, 1.22, -0.1], [-0.06, 0, 0], () => { f.block('linen', [0, 0, 0], [0.24, 0.5, 0.006], FLAT, { bevel: 0.002, tone: 1.5 }); write(f, '水神様', [0, 0.0, 0.005], 0.13, { down: true, brush: true, tone: 0.04 }); });
      for (const k of [-1, 1]) { f.tube('brass', [[k * 0.33, 0.96, 0], [k * 0.33, 0.985, 0], [k * 0.33, 1.02, 0]], [0.05, 0.03, 0.02], 12); f.tube('wax', [[k * 0.33, 1.0, 0], [k * 0.33, 1.13, 0]], 0.014, 9, { tone: 1.7 }); f.tube('glow:ember', [1.135, 1.15, 1.17, 1.195].map((y) => [k * 0.33, y, 0]), [0.005, 0.011, 0.008, 0.001], 8); f.stone('ochre', [k * 0.19, 0.99, 0.09], [0.075, 0.066, 0.075], FLAT, { round: 1, rough: 0.03, n: 4, tone: [2.2, 1.1, 0.25] }); }
      for (const [y, q] of [[0.985, 0.07], [1.03, 0.05]]) f.stone('leafplastic', [0, y, 0.09], [q * 2, 0.05, q * 2], FLAT, { round: 1, rough: 0.01, n: 5, tone: WHITE });
    });
    // straw mats, two cushions, the burner with rice cakes on its wire and a kettle
    for (const k of [-1, 1]) f.sheet('ochre', (u, v) => [k * 0.44 + (u - 0.5) * 0.84, 0.05 + 0.006 * Math.sin(u * 90) + 0.012 * f.lump(u * 3 + k, v * 4), 0.02 + (v - 0.5) * 1.3], 40, 10, { w: 0.84, d: 1.3, tone: [1.0, 1.35, 1.7] });
    for (const [a, b, t] of [[-0.68, 0.1, 0.2], [0.7, -0.16, -0.3]]) f.within([a, 0.1, b], [0, t, 0], () => f.stone('cloth', FLAT, [0.46, 0.11, 0.46], FLAT, { round: 0.5, rough: 0.03, n: 6, tone: t > 0 ? [0.5, 0.12, 0.12] : [0.12, 0.2, 0.42] }));
    f.within([0.04, 0.04, -0.28], FLAT, () => {
      f.tube('china', [0, 0.04, 0.16, 0.26, 0.28, 0.27, 0.18].map((y) => [0, y, 0]), [0.13, 0.17, 0.2, 0.195, 0.19, 0.165, 0.16], 22, { cap: false, tone: [0.3, 0.5, 0.8] });
      f.tube('ash', [[0, 0.17, 0], [0, 0.185, 0]], 0.165, 18, { tone: 1 });
      for (let i = 0; i < 6; i++) f.stone('glow:ember', [0.07 * Math.cos(i * 1.7), 0.195, 0.07 * Math.sin(i * 1.7)], [0.06, 0.045, 0.05], [i, i, 0], { round: 0.5, n: 2 });
      for (let i = -3; i <= 3; i++) for (const t of [0, 1]) f.tube('iron', t ? [[-0.17, 0.29, i * 0.045], [0.17, 0.29, i * 0.045]] : [[i * 0.045, 0.292, -0.17], [i * 0.045, 0.292, 0.17]], 0.003, 4, { tone: 1.6 });
      for (const [a, b] of [[-0.08, 0.06], [-0.07, -0.07]]) f.block('leafplastic', [a, 0.305, b], [0.075, 0.028, 0.055], [0, a * 9, 0], { bevel: 0.01, tone: [1.2, 1.08, 0.84] });
      f.tube('iron', [0.296, 0.31, 0.37, 0.41, 0.425].map((y) => [0.075, y, 0]), [0.06, 0.082, 0.082, 0.045, 0.012], 16, { tone: 1.3 });
      f.tube('iron', [[0.0, 0.4, 0], [0.02, 0.48, 0], [0.075, 0.51, 0], [0.13, 0.48, 0], [0.15, 0.4, 0]], 0.006, 5, { tone: 1.3 });
      f.mark('light', [0, 0.75, 0.1], { colour: 'candle', power: 5, reach: 5.5, kamakura: true });
    });
    drift(f, [R * 0.75, -0.05, -R * 0.75], 2.4, 1.2, 0.4, 0.8);
    drift(f, [-R * 0.8, -0.05, -R * 0.7], 2.4, 1.2, 0.36, -0.8);
  });
}
// its wall as boxes round it, the way in left open
export const hutSolids = (x, z, turn) => Array.from({ length: 14 }, (_, i) => (i + 0.5) / 14).flatMap((t) => { const a = 0.36 + t * (TAU - 0.72); const m = 1.68; const [px, pz] = [m * Math.sin(a), m * Math.cos(a)]; return [[x + px * Math.cos(turn) + pz * Math.sin(turn), z - px * Math.sin(turn) + pz * Math.cos(turn), 0.78, 0.5, turn + a]]; }).concat([[0.62 * 0, -1.05]].map(([a, b]) => [x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn), 1.0, 0.5, turn]));

// a hut a hand high, made in a bucket, a candle in it
export function little(f, x, z, turn, y = 0) {
  f.within([x, y, z], [0, turn, 0], () => {
    const [R, H] = [0.25 + f.jit(0.02), 0.44 + f.jit(0.03)];
    const s0 = f.r() * 9;
    const hole = (p) => p[2] > 0 && Math.abs(p[0]) < 0.085 && p[1] < 0.24 && (p[1] < 0.155 || Math.hypot(p[0], p[1] - 0.155) < 0.085);
    const skin = (k) => (u, v) => { const a = u * TAU; const e = v ** 0.8 * (Math.PI / 2); return [k * R * Math.cos(e) ** 0.62 * Math.sin(a) * (1 + 0.05 * f.lump(s0 + u * 5, v * 3)), k * H * Math.sin(e) - 0.03, k * R * Math.cos(e) ** 0.62 * Math.cos(a)]; };
    f.sheet('snow', skin(1), 30, 14, { loop: true, flip: true, w: 1.5, d: 0.7, skip: (u, v) => hole(skin(1)(u, v)) });
    f.sheet('snow', skin(0.72), 20, 9, { loop: true, w: 1.1, d: 0.5, tone: [1.5, 1.05, 0.62], skip: (u, v) => hole(skin(0.72)(u, v)) });
    f.tube('wax', [[0, 0, 0], [0, 0.09, 0]], 0.02, 9, { tone: 1.7 });
    f.tube('glow:ember', [0.092, 0.107, 0.127, 0.155].map((q) => [0, q, 0]), [0.005, 0.013, 0.01, 0.001], 8);
  });
}

// ---- on the ice ----

// a tent of bright cloth over a hole in the ice, its front rolled up: a stool, a short rod on its stand, a bucket, a lamp
export function iceTent(f, x, z, turn, tone, { shut = false } = {}) {
  f.within([x, 0, z], [0, turn, 0], () => {
    const [W, D, H] = [1.1, 0.95, 1.72];
    const b = { both: true, tone, spread: 0 };
    // four walls bowed out by their poles, drawn in to a point above
    const wall = (u, v, s) => { const q = 1 + 0.12 * Math.sin(v * Math.PI) * Math.sin(u * Math.PI); return [(u - 0.5) * 2, v, q * s]; };
    const side = (a, wide, deep, skip) => f.within(FLAT, [0, a, 0], () => f.sheet('cloth', (u, v) => { const [p, y, q] = wall(u, v, deep); const k = 1 - 0.1 * v; return [p * wide * k, y * (H - 0.34), q * k + 0.008 * Math.sin(u * 31 + v * 7)]; }, 18, 12, { ...b, w: 2 * wide, d: H, skip }));
    side(0, W, D, shut ? undefined : (u, v) => Math.abs(u - 0.5) < 0.3 && v < 0.88); side(Math.PI, W, D); side(Math.PI / 2, D, W); side(-Math.PI / 2, D, W);
    const at = (u, v) => { const k = Math.min(3, Math.floor(u * 4)); const s = 2 * (u * 4 - k) - 1; const q = (1 - v) * 0.9 + 0.01; const [px, pz] = [[s, 1], [1, -s], [-s, -1], [-1, s]][k]; return [px * W * q, H - 0.34 + 0.36 * v ** 0.8, pz * D * q]; };
    for (let k = 0; k < 4; k++) f.sheet('cloth', (u, v) => at((k + 0.0001 + 0.9998 * u) / 4, v), 8, 6, { ...b, w: 2, d: 1, tone: tint(tone, 0.85) });
    for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { f.tube('leafmetal', [[a * W * 1.02, 0, c * D * 1.02], [a * W * 0.98, 0.8, c * D * 0.98], [a * W * 0.9, H - 0.34, c * D * 0.9], [0, H + 0.03, 0]], 0.012, 6, { tone: 1.2 }); f.tube('ochre', [[a * W * 0.95, H - 0.5, c * D * 0.95], [a * (W + 0.6), 0.03, c * (D + 0.6)]], 0.006, 5, { tone: STRAW }); f.tube('iron', [[a * (W + 0.62), -0.06, c * (D + 0.62)], [a * (W + 0.58), 0.12, c * (D + 0.58)]], 0.012, 6, { tone: 1.4 }); }
    if (!shut) f.tube('cloth', [[-W * 0.56, H * 0.72, D * 0.97], [0, H * 0.71, D * 1.03], [W * 0.56, H * 0.72, D * 0.97]], [0.05, 0.06, 0.05], 10, { tone });
    f.mantle([0, H - 0.1, 0], 1.3, 1.1, 0.12, FLAT, { nu: 10, nv: 10, sharp: 2, over: 0.02 });
    if (!shut) {
      hole(f, 0.05, 0.1);
      rod(f, 0.05, 0.1, 0.24, 2.6);
      f.block('cloth', [-0.42, 0.34, -0.36], [0.36, 0.03, 0.3], FLAT, { bevel: 0.01, tone: [0.14, 0.18, 0.3] });
      for (const k of [-1, 1]) for (const q of [-1, 1]) f.tube('leafmetal', [[-0.42 + k * 0.16, 0, -0.36 + q * 0.13], [-0.42 - k * 0.16, 0.34, -0.36 + q * 0.13]], 0.009, 6, { tone: 1 });
      bucket(f, 0.6, -0.3);
      f.tube('leafmetal', [[0, H - 0.02, 0], [0, H - 0.34, 0]], 0.006, 5);
      f.tube('leafmetal', [[0, H - 0.34, 0], [0, H - 0.4, 0]], 0.06, 12, { tone: 1 }); f.tube('glow:akari', [[0, H - 0.4, 0], [0, H - 0.54, 0]], 0.05, 12);
      f.mark('light', [0, 1.0, 0.3], { colour: 'candle', power: 3, reach: 5 });
    }
  });
}
// a hole cut round in the ice, black water with slush at its rim
export function hole(f, x, z, y = 0) {
  f.tube('puddle', [[x, y + 0.012, z], [x, y + 0.02, z]], 0.13, 20, { tone: 0.6, capTone: 1 });
  f.sheet('ice', (u, v) => { const a = u * TAU; const q = mix(0.125, 0.3, v); return [x + q * Math.cos(a), y + 0.005 + 0.055 * Math.sin(Math.min(1, v * 1.2) * Math.PI) * (0.6 + 0.8 * f.lump(u * 9 + x, v * 2)), z + q * Math.sin(a)]; }, 28, 6, { loop: true, flip: true, w: 1.4, d: 0.2, tone: 1.1 });
}
export function rod(f, x, z, off, turn) {
  f.within([x + off * Math.cos(turn), 0, z + off * Math.sin(turn)], [0, -turn + Math.PI, 0], () => {
    for (const k of [-1, 1]) f.tube('wood', [[0.1, 0, k * 0.05], [0.08, 0.17, 0]], 0.008, 6, { tone: 1.2 });
    f.tube('wood', [[-0.14, 0.12, 0], [0.12, 0.185, 0]], [0.012, 0.008], 8, { tone: [1.4, 0.6, 0.4] });
    f.tube('leafplastic', [[0.12, 0.185, 0], [0.24, 0.2, 0], [off, 0.175, 0]], [0.005, 0.004, 0.002], 5, { tone: 1.6 });
    f.tube('leafmetal', [[-0.02, 0.17, -0.02], [-0.02, 0.17, 0.02]], 0.03, 12, { tone: 1.2 });
    f.tube('leafplastic', [[off, 0.175, 0], [off, 0.02, 0]], 0.0016, 4, { tone: 1.8 });
  });
}
export function bucket(f, x, z) {
  f.tube('leafplastic', [0, 0.02, 0.24, 0.25, 0.24, 0.05].map((y) => [x, y, z]), [0.1, 0.11, 0.135, 0.14, 0.128, 0.1], 18, { cap: false, tone: [0.2, 0.4, 0.8] });
  f.tube('puddle', [[x, 0.13, z], [x, 0.15, z]], 0.115, 16, { tone: 1 });
  for (let i = 0; i < 6; i++) f.within([x + 0.07 * Math.cos(i * 2.1), 0.157, z + 0.07 * Math.sin(i * 2.1)], [0, i * 1.3, 0], () => f.stone('steel', FLAT, [0.09, 0.016, 0.02], FLAT, { round: 1, rough: 0, n: 3, tone: 2.2 }));
}
// the whole fishing place: two tents, holes in the open with a rod left standing, a sledge with its boxes, a drill stuck in the ice, a board with the day's thickness
export function iceCamp(f) {
  iceTent(f, -2.6, -0.8, 0.5, [0.85, 0.34, 0.08]);
  iceTent(f, 2.9, -1.6, -0.5, [0.12, 0.32, 0.46], { shut: true });
  for (const [x, z, t] of [[0.3, 1.7, 0.4], [1.9, 1.5, 2.4], [-0.9, 2.9, 1.2]]) { hole(f, x, z); if (t !== 1.2) rod(f, x, z, 0.24, t); }
  bucket(f, 0.95, 1.95);
  f.block('wood', [0.3, 0.16, 2.45], [0.4, 0.05, 0.28], [0, 0.2, 0], { bevel: 0.01, tone: 1.2 });
  for (const k of [-1, 1]) f.block('wood', [0.3 + k * 0.14, 0.07, 2.45 - k * 0.03], [0.04, 0.15, 0.24], [0, 0.2, 0], { bevel: 0.008, tone: 1.1 });
  // the sledge
  f.within([-0.3, 0, -1.9], [0, 0.9, 0], () => {
    for (const k of [-1, 1]) { f.tube('wood', [[k * 0.26, 0.05, 0.62], [k * 0.26, 0.022, 0.3], [k * 0.26, 0.022, -0.5], [k * 0.26, 0.14, -0.72]], 0.022, 8, { tone: 1.2 }); for (const z of [-0.4, 0.05, 0.5]) f.plank('wood', [k * 0.26, 0.03, z], [k * 0.26, 0.19, z], 0.05, 0.03, { tone: 1.2 }); }
    for (let i = 0; i < 6; i++) f.plank('wood', [-0.32, 0.205, -0.5 + i * 0.21], [0.32, 0.205, -0.5 + i * 0.21], 0.12, 0.025, { tone: 1.15 });
    f.block('leafplastic', [0, 0.38, -0.2], [0.5, 0.32, 0.36], [0, 0.05, 0], { bevel: 0.03, tone: [0.7, 0.72, 0.7] }); f.block('leafplastic', [0, 0.555, -0.2], [0.52, 0.05, 0.38], [0, 0.05, 0], { bevel: 0.015, tone: [0.75, 0.12, 0.08] });
    f.block('wood', [0, 0.32, 0.32], [0.44, 0.2, 0.32], [0, -0.08, 0], { bevel: 0.01, tone: 1.1 });
    f.mantle([0, 0.42, 0.32], 0.42, 0.3, 0.07, FLAT, { nu: 7, nv: 6, sharp: 3, over: 0.01 });
    f.tube('ochre', [[-0.26, 0.12, -0.7], [-0.1, 0.05, -1.0], [0.2, 0.02, -1.25], [0.26, 0.12, -0.7]], 0.01, 5, { tone: STRAW });
  });
  // the hand drill, its screw in the ice
  f.within([1.5, 0, 0.35], [0.1, 0.4, 0.06], () => {
    f.tube('steel', [[0, -0.1, 0], [0, 0.95, 0]], 0.012, 7, { tone: 1.6 });
    f.sheet('steel', (u, v) => { const a = u * 22; const q = 0.012 + 0.063 * v; return [q * Math.cos(a), -0.05 + u * 0.46, q * Math.sin(a)]; }, 90, 1, { w: 3, d: 0.07, tone: 1.7, both: true });
    f.tube('steel', [[0, 0.95, 0], [0.16, 0.97, 0], [0.16, 1.12, 0], [0, 1.14, 0], [0, 1.26, 0]], 0.011, 7, { tone: 1.6 });
    f.stone('wood', [0, 1.28, 0], [0.09, 0.05, 0.09], FLAT, { round: 0.8, n: 4, tone: 1.3 }); f.tube('wood', [[0.16, 0.99, 0], [0.16, 1.1, 0]], 0.02, 8, { tone: 1.3 });
  });
  // the board: fishing on the ice, how thick it is today
  f.within([-4.6, 0, 1.9], [0, 0.5, 0], () => {
    for (const k of [-1, 1]) f.plank('dark', [k * 0.5, -0.1, -0.03], [k * 0.5, 1.5, -0.03], 0.07, 0.06, { tone: 1.3 });
    f.within([0, 1.1, 0], FLAT, () => { f.block('plaster', FLAT, [1.2, 0.78, 0.035], FLAT, { bevel: 0.006, tone: [1.2, 1.18, 1.08] }); write(f, '氷上釣', [0, 0.19, 0.02], 0.27, { tone: [0.06, 0.12, 0.42] }); write(f, '氷厚 38', [0, -0.1, 0.02], 0.15, { tone: 0.06 }); write(f, 'わかさぎ・貸竿 百円', [0, -0.28, 0.02], 0.105, { tone: [0.55, 0.05, 0.04] }); });
    dab(f, [0, 1.5, 0], 1.2, 0.06, 0.06);
  });
}
export const ICE_SOLIDS = [[-2.6, -0.8, 2.3, 2.0, 0.5, { hut: true }], [2.9, -1.6, 2.4, 2.1, -0.5], [-0.3, -1.9, 0.7, 1.4, 0.9], [1.5, 0.35, 0.2, 0.2], [-4.6, 1.9, 1.2, 0.2, 0.5]];

// ---- the stones by the road ----

// a man and a woman hand in hand in one round-topped stone, set where the town begins
export function dosojin(f, k = 1) {
  f.within(FLAT, FLAT, () => {
    f.block('stone', [0, 0.02, 0], [1.0, 0.34, 0.66], [0, 0.03, 0], { bevel: 0.05, wear: 0.04 });
    const top = (x) => 0.74 + 0.34 * Math.sqrt(Math.max(0, 1 - (x / 0.42) ** 2));
    f.slab('stone', Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI; return [0.42 * Math.cos(a), 0.72 + 0.4 * Math.sin(a)]; }).concat([[-0.44, 0.17], [0.44, 0.17]]), 0.24, { tone: 1.02, z: 0.02 });
    const o = { round: 1, rough: 0.03, n: 6, tone: 1.22 };
    for (const s of [-1, 1]) f.within([s * 0.165, 0.2, 0.06], FLAT, () => {
      f.tube('stone', [[0, 0, 0], [0, 0.2, 0.012], [0, 0.42, 0.02], [0, 0.5, 0.015]], [0.13, 0.125, 0.11, 0.05], 14, { tone: 1.2 });
      f.stone('stone', [-s * 0.012, 0.6, 0.05], [0.16, 0.18, 0.15], [0, 0, s * 0.1], o);
      if (s > 0) f.stone('stone', [0, 0.67, 0.02], [0.2, 0.12, 0.16], FLAT, o); else { f.tube('stone', [[0, 0.66, 0.03], [0, 0.75, 0.03], [0, 0.79, 0.02]], [0.08, 0.07, 0.03], 10, { tone: 1.2 }); }
      f.tube('stone', [[s * 0.1, 0.4, 0.07], [s * 0.02, 0.27, 0.13], [-s * 0.15, 0.25, 0.145]], [0.045, 0.045, 0.035], 9, { tone: 1.25 });
      f.fine(() => { for (const q of [-1, 1]) f.tube('void', [[q * 0.045 - s * 0.012, 0.612, 0.118], [q * 0.028 - s * 0.012, 0.606, 0.125], [q * 0.012 - s * 0.012, 0.611, 0.127]], 0.003, 4); });
    });
    f.stone('stone', [0, 0.45, 0.21], [0.09, 0.08, 0.06], FLAT, { ...o, tone: 1.28 });
    write(f, '道祖神', [0, 0.02, 0.336], 0.13, { gap: 1.2, tone: 0.03 });
    f.mantle([0, top(0) - 0.0, -0.02], 0.7, 0.3, 0.15, FLAT, { nu: 12, nv: 8, sharp: 2.2, over: 0.05 });
    drift(f, [0, -0.05, -0.1], 1.7, 1.3, 0.28, 0);
  }, k);
}
// the stone of the sixtieth night: sun and moon, the blue-faced god, and three monkeys who see, hear and speak no evil
export function koshin(f, k = 1) {
  f.within(FLAT, FLAT, () => {
    f.block('stone', [0, 0.02, 0], [0.86, 0.36, 0.6], [0, -0.03, 0], { bevel: 0.05, wear: 0.03 });
    f.slab('stone', [[-0.3, 0.18], [0.3, 0.18], [0.31, 1.28], [0, 1.5], [-0.31, 1.28]], 0.26, { tone: 1.05, z: 0.03 });
    f.slab('stone', [[-0.4, 1.26], [0.4, 1.26], [0.43, 1.32], [0, 1.6], [-0.43, 1.32]], 0.4, { tone: 1.12, z: 0.09 });
    const o = { round: 1, rough: 0.04, n: 5, tone: 1.25 };
    for (const s of [-1, 1]) f.tube('stone', [[s * 0.2, 1.17, 0.02], [s * 0.2, 1.17, 0.052]], s < 0 ? 0.055 : 0.048, 14, { tone: 1.3 });
    write(f, '庚申', [0, 0.96, 0.034], 0.25, { down: true, tone: 0.03 });
    for (const [i, x] of [-0.19, 0, 0.19].entries()) f.within([x, 0.2, 0.06], FLAT, () => {
      f.stone('stone', [0, 0.09, 0], [0.15, 0.19, 0.12], FLAT, o); f.stone('stone', [0, 0.225, 0.015], [0.115, 0.12, 0.11], FLAT, o);
      for (const s of [-1, 1]) { f.stone('stone', [s * 0.05, 0.03, 0.05], [0.07, 0.06, 0.09], FLAT, o); const to = i === 0 ? [s * 0.022, 0.24, 0.075] : i === 1 ? [s * 0.062, 0.23, 0.02] : [s * 0.014, 0.195, 0.078]; f.tube('stone', [[s * 0.065, 0.14, 0.02], [s * 0.085, 0.16, 0.05], to], [0.024, 0.024, 0.02], 7, { tone: 1.3 }); }
    });
    f.mantle([0, 1.5, 0], 0.7, 0.36, 0.2, FLAT, { nu: 12, nv: 8, sharp: 2, over: 0.04 });
    drift(f, [0, -0.05, -0.1], 1.5, 1.2, 0.26, 0);
  }, k);
}
// a small roof on posts over the horse-headed one who looks after beasts and drivers on bad roads
export function batoKannon(f, g = () => 0) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) { f.block('stone', [a * 0.72, g(a * 0.7, b * 0.5) + 0.02, b * 0.5], [0.26, 0.2, 0.26], FLAT, { bevel: 0.03 }); f.plank('dark', [a * 0.72, g(a * 0.7, b * 0.5) + 0.08, b * 0.5], [a * 0.7, 1.72, b * 0.48], 0.1, 0.1, { tone: 1.3 }); }
  for (const b of [-0.48, 0.48]) f.plank('dark', [-0.92, 1.72, b], [0.92, 1.72, b], 0.11, 0.09, { n: [0, 0, 1], tone: 1.3 });
  for (const a of [-1, 1]) { f.plank('dark', [a * 0.7, 1.74, -0.66], [a * 0.7, 1.74, 0.66], 0.1, 0.09, { n: [1, 0, 0], tone: 1.3 }); f.plank('dark', [a * 0.7, 1.74, 0], [a * 0.7, 2.16, 0], 0.09, 0.08, { n: [1, 0, 0], tone: 1.3 }); }
  for (let i = 0; i < 7; i++) f.plank('wood', [-0.7, 0.3 + i * 0.2, -0.52], [0.7, 0.3 + i * 0.2, -0.52], 0.17, 0.025, { n: [0, 0, 1], tone: [0.74, 0.76, 0.8], snap: 0.08 });
  swept(f, 2.1, slope([1.76, -0.9], [2.32, 0], [1.76, 0.9]), { kind: 'shingle', t: 0.07, tone: 0.8, lift: 0.04, snow: 0.3, ribs: 0, rafters: 0.3, ice: 0.3, n: 14 });
  f.block('stone', [0, 0.1, -0.1], [0.86, 0.3, 0.6], FLAT, { bevel: 0.04, wear: 0.02 });
  f.within([0, 0.24, -0.14], FLAT, () => {
    const o = { round: 1, rough: 0.03, n: 6, tone: 1.2 };
    f.slab('stone', Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [0.33 * Math.cos(a), 0.74 + 0.42 * Math.sin(a)]; }).concat([[-0.33, 0], [0.33, 0]]), 0.16, { tone: 1.02 });
    f.tube('stone', [[0, 0, 0.03], [0, 0.25, 0.04], [0, 0.5, 0.05], [0, 0.6, 0.04]], [0.2, 0.16, 0.14, 0.06], 14, { tone: 1.2 });
    f.stone('stone', [0, 0.72, 0.07], [0.2, 0.23, 0.19], FLAT, o);
    // the horse's head over his brow
    f.tube('stone', [[0, 0.82, 0.03], [0, 0.93, 0.08], [0, 0.92, 0.18]], [0.075, 0.055, 0.032], 10, { tone: 1.25 }); for (const s of [-1, 1]) f.tube('stone', [[s * 0.03, 0.95, 0.055], [s * 0.04, 1.01, 0.05]], [0.02, 0.003], 6, { tone: 1.25 });
    for (const s of [-1, 1]) f.tube('stone', [[s * 0.13, 0.48, 0.07], [s * 0.14, 0.36, 0.14], [s * 0.012, 0.42, 0.2]], [0.045, 0.045, 0.03], 9, { tone: 1.25 });
    f.fine(() => { for (const q of [-1, 1]) f.tube('void', [[q * 0.055, 0.735, 0.152], [q * 0.036, 0.728, 0.16], [q * 0.016, 0.733, 0.163]], 0.0035, 4); });
    f.sheet('cloth', (u, v) => { const a = -1.15 + 2.3 * u; const q = 0.1 + 0.055 * v; return [q * Math.sin(a), 0.62 - 0.17 * v * (1 - 0.4 * (2 * u - 1) ** 2), 0.05 + q * Math.cos(a) + 0.02]; }, 14, 5, { w: 0.3, d: 0.2, tone: CLOTH, both: true });
  });
  // a cup, a bitter orange, sticks of incense, a horseshoe on the post
  f.tube('leafplastic', [[-0.26, 0.25, 0.1], [-0.26, 0.31, 0.1]], [0.024, 0.036], 12, { tone: CUP });
  f.stone('ochre', [0.26, 0.285, 0.1], [0.08, 0.072, 0.08], FLAT, { round: 1, rough: 0.03, n: 4, tone: [2.2, 1.1, 0.25] });
  f.tube('china', [[0.05, 0.25, 0.12], [0.05, 0.32, 0.12]], 0.045, 14, { tone: [0.4, 0.6, 1.0], capTone: 0.6 }); for (const [x, t] of [[0.04, 0.1], [0.055, -0.06], [0.062, 0.03]]) f.tube('wood', [[x, 0.31, 0.12], [x + t * 0.15, 0.45, 0.12]], 0.0025, 4, { tone: [0.6, 1.0, 0.4] });
  f.within([0.72, 1.25, 0.552], FLAT, () => f.tube('iron', Array.from({ length: 15 }, (_, i) => { const a = -0.5 + (i / 14) * (Math.PI + 1); return [0.06 * Math.cos(a), 0.075 * Math.sin(a), 0]; }), 0.011, 6, { tone: 1.5 }));
  f.within([-0.72, 1.12, 0.556], FLAT, () => { f.block('wood', FLAT, [0.17, 0.92, 0.02], FLAT, { bevel: 0.005, tone: [1.2, 1.0, 0.76] }); write(f, '馬頭観世音', [0, 0, 0.011], 0.15, { down: true, tone: 0.04 }); });
  drift(f, [0, -0.05, -0.8], 2.2, 1.0, 0.4, 0);
}
export const KANNON_SOLIDS = [[0, -0.1, 1.7, 1.2]];
// sand for the hill, in a green box with a sloping lid, a shovel in its clips
export function gritBox(f) {
  const G = [0.1, 0.3, 0.2];
  for (const k of [-1, 1]) f.block('concrete', [k * 0.42, 0.02, 0], [0.2, 0.2, 0.62], FLAT, { bevel: 0.02 });
  box(f, 'hull', [-0.62, 0.62], [0.1, 0.72], [-0.34, 0.34], { tone: G, bevel: 0.03 });
  f.slab('hull', [[-0.34, 0.7], [0.34, 0.7], [-0.34, 0.92]], 0.01, { tone: G });
  f.plank('hull', [-0.66, 0.84, 0.0], [0.66, 0.84, 0.0], 0.8, 0.05, { n: [0, 0.95, 0.3], tone: tint(G, 1.15) });
  box(f, 'hull', [-0.61, 0.61], [0.7, 0.8], [-0.33, 0.2], { tone: G, bevel: 0.01 });
  f.plank('steel', [-0.14, 0.7, 0.37], [0.14, 0.7, 0.37], 0.03, 0.03, { n: [0, 0, 1], tone: 1.6 });
  f.block('hull', [0, 0.44, 0.344], [0.8, 0.32, 0.01], FLAT, { bevel: 0.003, tone: [0.95, 0.94, 0.86] });
  write(f, '砂箱', [0, 0.44, 0.351], 0.25, { gap: 1.3, tone: [0.08, 0.26, 0.16] });
  f.within([0, 0.87, 0], [0.3, 0, 0], () => f.mantle(FLAT, 1.3, 0.78, 0.2, FLAT, { nu: 14, nv: 9, sharp: 3, over: 0.02 }));
  drift(f, [0, -0.05, -0.2], 2, 1.3, 0.3, 0);
}
// a white louvred box on legs that keeps the thermometers out of the sun, its door to the north
export function instrumentScreen(f, turn = 0) {
  const W = [1.02, 1.02, 0.98];
  f.within(FLAT, [0, turn, 0], () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) { f.plank('dark', [a * 0.34, -0.3, b * 0.3], [a * 0.28, 1.1, b * 0.24], 0.08, 0.08, { tone: [2.6, 2.5, 2.3] }); }
    for (const b of [-1, 1]) f.plank('dark', [-0.32, 0.5, b * 0.275], [0.32, 0.5, b * 0.275], 0.06, 0.03, { n: [0, 0, 1], tone: [2.6, 2.5, 2.3] });
    f.block('plaster', [0, 1.12, 0], [0.8, 0.05, 0.7], FLAT, { bevel: 0.008, tone: W });
    f.block('void', [0, 1.46, 0], [0.62, 0.6, 0.52], FLAT, { bevel: 0.002 });
    for (const [a, b, w] of [[0, 1, 0.76], [0, -1, 0.76], [1, 0, 0.66], [-1, 0, 0.66]]) f.within([a * 0.37, 1.14, b * 0.32], [0, Math.atan2(a, b), 0], () => {
      for (const k of [-1, 1]) f.block('plaster', [k * (w / 2 - 0.03), 0.34, 0], [0.07, 0.68, 0.06], FLAT, { bevel: 0.006, tone: W });
      for (const y of [0.03, 0.65]) f.block('plaster', [0, y, 0], [w, 0.07, 0.06], FLAT, { bevel: 0.006, tone: W });
      for (let i = 0; i < 12; i++) f.block('plaster', [0, 0.085 + i * 0.045, 0], [w - 0.1, 0.012, 0.07], [0.7, 0, 0], { bevel: 0.002, tone: W });
    });
    for (const k of [-1, 1]) f.plank('plaster', [k * 0.225, 1.92, -0.44], [k * 0.225, 1.92, 0.44], 0.5, 0.03, { n: [k * 0.28, 1, 0], tone: W });
    f.slab('plaster', [[-0.38, 1.82], [0.38, 1.82], [0, 1.96]], 0.64, { tone: W, z: 0.32 });
    f.mantle([0, 1.95, 0], 0.86, 0.84, 0.18, FLAT, { nu: 12, nv: 10, sharp: 2.6, over: 0.03 });
    f.block('steel', [0.2, 1.46, -0.36], [0.03, 0.09, 0.03], FLAT, { bevel: 0.006, tone: 1.6 });
    drift(f, [0, -0.05, 0], 1.4, 1.3, 0.2, 0);
  });
}
// three bamboos cut at a slant in a tub of straw, pine and red berries round them, in pairs at a door for the new year
export function kadomatsu(f, x, y, z, k = 1) {
  f.within([x, y, z], [0, f.jit(0.2), 0], () => {
    f.tube('ochre', [0, 0.05, 0.3, 0.38, 0.4].map((v) => [0, v, 0]), [0.17, 0.185, 0.175, 0.19, 0.16], 22, { rough: 0.05, tone: STRAW });
    for (const v of [0.1, 0.27]) f.tube('ochre', ring(0.19, v, 22), 0.014, 6, { cap: false, tone: tint(STRAW, 0.72) });
    // each stalk: its joints, and its mouth cut across at a slant, pale inside
    for (const [a, h] of [[0.4, 1.02], [2.5, 0.88], [4.6, 0.76]]) {
      const [px, pz] = [0.062 * Math.cos(a), 0.062 * Math.sin(a)];
      f.sheet('leafplastic', (u, v) => { const t = u * TAU; const top = h - 0.13 * Math.cos(t); const s = v * top; const q = 0.05 + 0.004 * Math.exp(-(((s % 0.26) - 0.13) ** 2) / 0.0002); return [px + q * Math.sin(t), 0.3 + s * 0.98, pz + q * Math.cos(t)]; }, 16, 22, { loop: true, flip: true, w: 0.32, d: h, tone: [0.34, 0.5, 0.2] });
      f.sheet('leafplastic', (u, v) => { const t = u * TAU; const q = 0.0505 * (1 - v); return [px + q * Math.sin(t), 0.3 + (h - 0.13 * Math.cos(t) * (1 - v)) * 0.98 - 0.001, pz + q * Math.cos(t)]; }, 16, 2, { loop: true, flip: true, tone: [1.2, 1.12, 0.78] });
    }
    for (let i = 0; i < 26; i++) { const a = i * 2.39996; const q = 0.1 + 0.05 * f.r(); const l = 0.2 + 0.16 * f.r(); for (let j = -2; j <= 2; j++) f.tube('vine', [[q * Math.cos(a), 0.38, q * Math.sin(a)], [(q + l * 0.55) * Math.cos(a + j * 0.13), 0.46 + l * 0.45, (q + l * 0.55) * Math.sin(a + j * 0.13)]], [0.004, 0.0015], 4, { cap: false, tone: [0.24, 0.5, 0.26] }); }
    for (let i = 0; i < 12; i++) { const a = i * 1.9 + 0.4; f.stone('ochre', [0.17 * Math.cos(a), 0.44 + 0.07 * f.r(), 0.17 * Math.sin(a)], [0.026, 0.026, 0.026], FLAT, { round: 1, rough: 0, n: 2, tone: [2.0, 0.2, 0.12] }); }
    f.mantle([0, 0.42, 0], 0.34, 0.34, 0.06, FLAT, { nu: 8, nv: 8, sharp: 2, over: 0.01 });
  }, k);
}
// poles between two trestles hung with what the wind dries: 'persimmon', 'radish' or 'salmon'
export function dryingRack(f, x, z, turn, what, g = () => 0) {
  const { r, jit } = f;
  f.within([x, g(x, z), z], [0, turn, 0], () => {
    const W = 1.35;
    for (const k of [-1, 1]) { for (const s of [-1, 1]) f.tube('log', [[k * W, -0.25, s * 0.5], [k * W, 1.95, -s * 0.05]], [0.045, 0.036], 9, { rough: 0.06, tone: 0.9 }); f.tube('ochre', ring(0.07, 0, 10).map(([a, , b]) => [k * W, 1.78 + a, b]), 0.014, 5, { cap: false, tone: STRAW }); f.tube('log', [[k * W, 0.7, 0.33], [k * W, 0.7, -0.33]], 0.028, 8, { tone: 0.9 }); }
    f.tube('log', [[-W - 0.25, 1.84, 0], [0, 1.82, 0], [W + 0.25, 1.84, 0]], 0.036, 9, { rough: 0.06, tone: 0.95 });
    dab(f, [0, 1.87, 0], 2 * W + 0.3, 0.07, 0.07);
    const n = { persimmon: 15, radish: 12, salmon: 6 }[what];
    for (let i = 0; i < n; i++) f.within([mix(-W + 0.16, W - 0.16, (i + 0.5) / n) + jit(0.015), 1.8, 0.0], [jit(0.03), jit(0.3), 0], () => {
      if (what === 'persimmon') { f.tube('ochre', [[0, 0.03, 0], [0, -1.02, 0]], 0.005, 4, { tone: STRAW }); for (let j = 0; j < 6; j++) { const y = -0.2 - j * 0.155 + jit(0.012); f.stone('ochre', [0.012 * (j % 2 ? 1 : -1), y, 0], [0.068, 0.085, 0.066], [0, r() * 6, 0], { round: 1, rough: 0.09, n: 4, tone: [1.7, 0.62, 0.16] }); f.block('ochre', [0.012 * (j % 2 ? 1 : -1), y + 0.043, 0], [0.034, 0.012, 0.034], [0, r(), 0], { bevel: 0.003, tone: [0.5, 0.44, 0.3] }); } }
      else if (what === 'radish') { for (const s of [-1, 1]) f.within([0, 0, s * 0.045], [s * 0.05, 0, jit(0.03)], () => { f.tube('leafplastic', [0, -0.12, -0.26, -0.5, -0.64, -0.74].map((y) => [0, y - 0.26, 0]), [0.03, 0.045, 0.047, 0.036, 0.018, 0.003], 10, { tone: [1.12, 1.04, 0.82], rough: 0.05 }); for (const q of [-1, 0, 1]) f.tube('vine', [[0, 0.04, -s * 0.03], [q * 0.02, -0.1, 0], [q * 0.01, -0.27, 0]], [0.007, 0.011, 0.008], 5, { tone: [0.6, 0.62, 0.3] }); }); }
      else { f.tube('ochre', [[0, 0.03, 0], [0, -0.14, 0]], 0.007, 5, { tone: STRAW }); f.stone('steel', [0, -0.5, 0], [0.19, 0.72, 0.075], FLAT, { round: 0.9, rough: 0.02, n: 8, tone: [1.5, 1.35, 1.3] }); f.stone('ochre', [0, -0.52, 0.02], [0.07, 0.5, 0.05], FLAT, { round: 0.9, n: 5, tone: [0.9, 0.24, 0.16] }); f.slab('steel', [[-0.03, -0.17], [0.03, -0.17], [0.1, -0.03], [-0.1, -0.03]], 0.014, { tone: 1.2 }); f.stone('steel', [0, -0.9, 0], [0.13, 0.17, 0.07], FLAT, { round: 0.9, n: 5, tone: 1.1 }); }
    });
    drift(f, [0, -0.05, 0], 2.6, 1.1, 0.18, 0);
  });
}
// a stand nobody minds: shelves of turnips and potatoes, a tin for the coins
export function vegetableStand(f) {
  const { jit } = f;
  for (const a of [-1, 1]) { f.plank('dark', [a * 0.85, -0.3, -0.36], [a * 0.85, 2.02, -0.36], 0.08, 0.08, { tone: 1.3 }); f.plank('dark', [a * 0.85, -0.3, 0.36], [a * 0.85, 1.76, 0.36], 0.08, 0.08, { tone: 1.3 }); f.plank('dark', [a * 0.85, 2.02, -0.42], [a * 0.85, 1.74, 0.62], 0.07, 0.07, { n: [0, 1, 0], tone: 1.3 }); }
  for (let i = 0; i < 9; i++) f.plank('wood', [-0.87, 0.2 + i * 0.2, -0.41], [0.87, 0.2 + i * 0.2, -0.41], 0.185, 0.024, { n: [0, 0, 1], tone: [0.8, 0.8, 0.82] });
  const n = [0, 1.06, 0.28];
  f.plank('hull', [-1.05, 1.92, 0.08], [1.05, 1.92, 0.08], 1.24, 0.03, { n, tone: [0.24, 0.13, 0.09] });
  f.within([0, 1.94, 0.08], [Math.atan2(0.28, 1.06), 0, 0], () => f.mantle(FLAT, 2.1, 1.22, 0.24, FLAT, { nu: 18, nv: 12, sharp: 4, over: 0.03 }));
  f.icicles([-0.98, 1.74, 0.68], [0.98, 1.74, 0.68], 9, 0.24);
  for (const [y, z, d] of [[0.42, 0.06, 0.66], [0.92, -0.06, 0.5]]) { f.plank('wood', [-0.84, y, z], [0.84, y, z], d, 0.04, { tone: 1.1 }); f.plank('wood', [-0.84, y + 0.05, z + d / 2], [0.84, y + 0.05, z + d / 2], 0.09, 0.025, { n: [0, 0, 1], tone: 1.2 }); }
  for (let i = 0; i < 7; i++) f.within([-0.68 + i * 0.105, 1.0, -0.05], [1.35, jit(0.1), 0], () => f.tube('leafplastic', [0.2, 0.1, -0.05, -0.16].map((v) => [0, v, 0]), [0.03, 0.045, 0.034, 0.004], 9, { tone: WHITE }));
  for (const [x, t] of [[0.28, [1.5, 0.95, 0.42]], [0.62, [1.9, 0.62, 0.16]]]) { f.tube('ochre', [0.94, 0.96, 1.08].map((y) => [x, y, -0.06]), [0.1, 0.12, 0.15], 16, { cap: false, tone: tint(STRAW, 0.8) }); f.tube('ochre', [[x, 0.95, -0.06], [x, 1.02, -0.06]], 0.12, 14, { tone: tint(STRAW, 0.5) }); for (let i = 0; i < 9; i++) f.stone('ochre', [x + 0.075 * Math.cos(i * 2.4) * (i ? 1 : 0), 1.06 + (i ? 0 : 0.04), -0.06 + 0.075 * Math.sin(i * 2.4) * (i ? 1 : 0)], [0.075, 0.06, 0.07], [i, i, 0], { round: 1, rough: 0.08, n: 3, tone: t }); }
  for (let i = 0; i < 5; i++) f.stone('vine', [-0.62 + i * 0.27, 0.53, 0.05 + jit(0.05)], [0.23, 0.19, 0.23], [0, i, 0], { round: 1, rough: 0.12, n: 5, tone: [0.62, 0.95, 0.55] });
  f.tube('hull', [[0.72, 0.94, 0.12], [0.72, 1.1, 0.12]], 0.05, 14, { tone: [0.7, 0.14, 0.1], capTone: 1.2 }); f.block('void', [0.72, 1.105, 0.12], [0.045, 0.006, 0.008], FLAT, { bevel: 0.001 });
  f.within([0, 1.5, -0.38], FLAT, () => { f.block('plaster', FLAT, [1.1, 0.34, 0.02], FLAT, { bevel: 0.005, tone: [1.15, 1.1, 0.96] }); write(f, '無人市 百円', [0, 0, 0.012], 0.17, { brush: true, tone: 0.05 }); });
  drift(f, [0, -0.05, -0.5], 2.4, 1.1, 0.4, 0);
}
// an old enamelled tin sign, w across and h high, words down it
export const tinSign = (f, p, turn, text, w, h, tone, ink) => f.within(p, [0, turn, 0], () => kanban(f, text, w, h, { tone, ink, deep: 0.012 }));
