// A relief map of Hokkaido under glass: the sea, the land rising from its coast, the towns, and where this valley lies

import { write } from './kanji.js';

const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
// its coast, [east, north] in degrees, clockwise from its northern cape
const COAST = [[141.94, 45.52], [142.2, 45.33], [142.38, 45.15], [142.58, 44.94], [142.97, 44.58], [143.37, 44.35], [143.8, 44.17], [144.28, 44.02], [144.67, 43.92], [145.0, 44.08], [145.33, 44.34], [145.19, 44.02], [145.14, 43.66], [145.3, 43.57], [145.12, 43.4], [145.3, 43.3], [145.58, 43.34], [145.82, 43.385], [145.5, 43.17], [145.13, 43.07], [144.85, 43.02], [144.38, 42.97], [144.07, 42.95], [143.7, 42.72], [143.45, 42.42], [143.32, 42.28], [143.25, 41.93], [142.93, 42.12], [142.36, 42.33], [142.03, 42.5], [141.6, 42.62], [141.35, 42.54], [141.12, 42.4], [140.97, 42.31], [140.85, 42.46], [140.7, 42.57], [140.38, 42.5], [140.28, 42.26], [140.58, 42.11], [140.82, 42.04], [141.18, 41.81], [140.95, 41.73], [140.71, 41.76], [140.45, 41.67], [140.42, 41.53], [140.19, 41.4], [140.03, 41.5], [140.12, 41.87], [139.98, 42.13], [139.84, 42.45], [139.78, 42.62], [140.23, 42.8], [140.5, 42.98], [140.42, 43.13], [140.34, 43.33], [140.55, 43.33], [140.79, 43.2], [141.0, 43.2], [141.35, 43.26], [141.43, 43.4], [141.33, 43.72], [141.52, 43.86], [141.63, 43.95], [141.7, 44.36], [141.74, 44.88], [141.64, 45.45], [141.78, 45.41]];
// the small islands off it: [east, north, wide, long]
const ISLES = [[141.24, 45.18, 0.11, 0.08], [141.03, 45.37, 0.05, 0.1], [139.46, 42.16, 0.07, 0.13]];
// its high ground: [east, north, how wide, how high]
const HEIGHTS = [[142.86, 43.62, 0.42, 1], [142.75, 43.2, 0.32, 0.7], [142.82, 42.72, 0.24, 0.85], [142.95, 42.4, 0.18, 0.6], [142.3, 44.3, 0.42, 0.45], [142.5, 44.75, 0.3, 0.35], [144.1, 43.45, 0.3, 0.5], [145.1, 44.12, 0.14, 0.7], [140.81, 42.83, 0.13, 0.95], [141.25, 42.85, 0.25, 0.5], [141.6, 43.65, 0.2, 0.5], [140.2, 41.95, 0.22, 0.4], [143.3, 43.75, 0.3, 0.5], [140.68, 42.06, 0.08, 0.6], [141.24, 45.18, 0.05, 0.6]];
const TOWNS = [['札幌', 141.35, 43.06, 1], ['函館', 140.73, 41.8, 1], ['旭川', 142.37, 43.77, 1], ['釧路', 144.38, 43.0, -1], ['網走', 144.25, 43.98, 1], ['稚内', 141.72, 45.38, 1], ['帯広', 143.2, 42.92, -1], ['根室', 145.55, 43.32, -1]];
// the main lines of rail between them
const LINES = [[[140.73, 41.8], [140.35, 42.3], [140.75, 42.58], [141.0, 42.36], [141.6, 42.64], [141.35, 43.06], [141.9, 43.3], [142.37, 43.77], [142.45, 44.35], [141.95, 44.8], [141.72, 45.38]], [[141.6, 42.64], [142.4, 43.05], [143.2, 42.92], [144.38, 43.0], [145.55, 43.32]], [[142.37, 43.77], [143.1, 43.95], [143.7, 43.82], [144.25, 43.98], [144.38, 43.0]]];
const HERE = [142.62, 43.42];

const inside = (x, y) => { let on = false; for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) { const [[a, b], [c, d]] = [COAST[i], COAST[j]]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) on = !on; } return on; };
const shore = (x, y) => { let best = 9; for (let i = 0; i < COAST.length; i++) { const [[a, b], [c, d]] = [COAST[i], COAST[(i + 1) % COAST.length]]; const [p, q] = [c - a, d - b]; const t = Math.max(0, Math.min(1, ((x - a) * p + (y - b) * q) / (p * p + q * q))); best = Math.min(best, Math.hypot((x - a - p * t) * 0.73, y - b - q * t)); } return best; };
const isle = (x, y) => ISLES.some(([a, b, w, h]) => ((x - a) / w) ** 2 + ((y - b) / h) ** 2 < 1);

export function island(f, { w = 1.3, h = 1.05 } = {}) {
  const deg = Math.min((w - 0.12) / (6.7 * 0.73), (h - 0.12) / 4.5);
  const at = (e, n) => [(e - 142.62) * 0.73 * deg, (n - 43.46) * deg];
  const frame = [0.62, 0.38, 0.24];
  f.block('paint', [0, 0, 0.009], [w - 0.04, h - 0.04, 0.016], FLAT, { bevel: 0.002, tone: [0.16, 0.34, 0.38] });
  for (const k of [-1, 1]) { f.block('wood', [k * (w / 2 - 0.02), 0, 0.022], [0.04, h, 0.044], FLAT, { bevel: 0.006, tone: frame }); f.block('wood', [0, k * (h / 2 - 0.02), 0.022], [w - 0.08, 0.04, 0.044], FLAT, { bevel: 0.006, tone: frame }); }
  // its grid of sea lines
  f.fine(() => {
    for (let e = 140; e <= 145; e++) f.block('paint', [at(e, 43)[0], 0, 0.0163], [0.0016, h - 0.1, 0.0008], FLAT, { bevel: 0.0002, spread: 0, tone: [0.3, 0.5, 0.52] });
    for (let n = 42; n <= 45; n++) f.block('paint', [0, at(142, n)[1], 0.0163], [w - 0.1, 0.0016, 0.0008], FLAT, { bevel: 0.0002, spread: 0, tone: [0.3, 0.5, 0.52] });
  });
  const seed = 11;
  const high = (e, n) => {
    const low = inside(e, n) ? Math.min(1, shore(e, n) / 0.16) : isle(e, n) ? 0.6 : 0;
    const peak = HEIGHTS.reduce((s, [a, b, r, k]) => Math.max(s, k * Math.exp(-(((e - a) * 0.73) ** 2 + (n - b) ** 2) / (r * r))), 0);
    return low * (0.12 + peak * (0.55 + 0.75 * f.lump(seed + e * 9, n * 9)));
  };
  const [E0, E1, N0, N1] = [139.2, 146, 41.3, 45.6];
  const [nu, nv] = [120, 100];
  const point = (u, v) => { const [e, n] = [mix(E0, E1, u), mix(N0, N1, v)]; const [x, y] = at(e, n); return [x, y, 0.0168 + 0.02 * high(e, n)]; };
  const land = (u, v) => { const [e, n] = [mix(E0, E1, u), mix(N0, N1, v)]; return inside(e, n) || isle(e, n) ? high(e, n) : -1; };
  // lowland, forest and snow, each where the ground is so high
  for (const [lo, hi, tone] of [[0, 0.26, [0.92, 0.9, 0.74]], [0.26, 0.52, [0.5, 0.62, 0.5]], [0.52, 9, [1.22, 1.26, 1.3]]]) f.sheet('paint', point, nu, nv, { w: 1, d: 1, flip: true, spread: 0, tone, skip: (u, v) => { const q = land(u, v); return q < lo || q >= hi || q < 0; }, shade: (u, v) => 0.86 + 0.3 * f.lump(u * 60, v * 60) });
  const lift = (e, n, up) => { const [x, y] = at(e, n); return [x, y, 0.0168 + 0.02 * high(e, n) + up]; };
  for (const line of LINES) f.tube('void', line.flatMap((p, i) => (i ? Array.from({ length: 5 }, (_, k) => lift(mix(line[i - 1][0], p[0], (k + 1) / 5), mix(line[i - 1][1], p[1], (k + 1) / 5), 0.003)) : [lift(...p, 0.003)])), 0.0022, 5, { cap: false, tone: 3 });
  for (const [name, e, n, side] of TOWNS) { f.stone('brass', lift(e, n, 0.004), [0.016, 0.016, 0.012], FLAT, { round: 1, n: 3, tone: 1.4 }); const [x, y] = at(e, n); write(f, name, [x + 0.004, y + side * 0.036, 0.041], 0.036, { tone: 0.04 }); }
  // this valley, ringed in red
  const [x, y, z] = lift(...HERE, 0.006);
  f.tube('red', Array.from({ length: 25 }, (_, i) => [x + 0.03 * Math.cos((i / 24) * 6.2832), y + 0.03 * Math.sin((i / 24) * 6.2832), z + 0.008]), 0.0034, 5, { cap: false, tone: 1.8 });
  f.stone('red', [x, y, z + 0.004], [0.018, 0.018, 0.018], FLAT, { round: 1, n: 3, tone: 1.8 });
  write(f, '黒野', [x + 0.075, y - 0.02, 0.043], 0.045, { tone: [0.6, 0.05, 0.03] });
  // its title in the open sea, a rose and a scale under it
  write(f, '北海道', [-w / 2 + 0.24, h / 2 - 0.12, 0.018], 0.085, { brush: true, tone: [1.3, 1.24, 1.05] });
  f.fine(() => {
    f.within([w / 2 - 0.15, -h / 2 + 0.17, 0.017], FLAT, () => { for (let i = 0; i < 4; i++) f.within([0, 0, 0], [0, 0, (i * Math.PI) / 2], () => { f.slab('paint', [[0, 0], [0.014, 0.014], [0, 0.07]], 0.001, { spread: 0, tone: i ? 0.9 : [1.2, 0.3, 0.2] }); f.slab('paint', [[0, 0], [0, 0.07], [-0.014, 0.014]], 0.001, { spread: 0, tone: i ? 1.3 : [0.8, 0.16, 0.1] }); }); });
    for (let i = 0; i < 4; i++) f.block('paint', [-w / 2 + 0.12 + i * 0.05, -h / 2 + 0.09, 0.0168], [0.05, 0.01, 0.001], FLAT, { bevel: 0.0002, spread: 0, tone: i % 2 ? 0.2 : 1.3 });
  });
}
