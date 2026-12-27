// What makes the manor feel wrong: webs, wax and skulls, coffins, covered chairs, clawed walls, torn paper, boarded windows and dead ravens; each stands or hangs in its own frame, z out from the wall

import { FLAT, TAU, mix, candle, headAt } from './manorkit.js';
import { ring } from './halls.js';
import { chain } from './works.js';

const WAX = [0.62, 0.52, 0.36];
const BONE = [0.62, 0.55, 0.42];

// webs under a corner of the ceiling at (x, y, z), spun from one wall to the other; sx, sz: which way the room lies
export function web(f, [x, y, z], sx, sz, size = 1) {
  for (const [drop, s] of [[0.42, 1], [0.95, 0.72]]) f.sheet('cobweb', (u, v) => {
    const r = v * size * s;
    const a = u * 1.5708;
    const bow = 0.82 + 0.18 * Math.abs(Math.cos(2 * a));
    return [x + sx * r * Math.cos(a) * bow, y - r * drop - 0.16 * r * Math.sin(2 * a), z + sz * r * Math.sin(a) * bow];
  }, 8, 5, { w: 2, d: 2, at: [0, 0], tone: 0.55, spread: 0 });
  f.mark('web', [x, y, z]);
}
// a skull s high; a stub of candle on it if lit
export function skull(f, [x, y, z], ry = 0, { s = 0.2, lit = false, tone = 1 } = {}) {
  const c = BONE.map((v) => v * tone);
  f.within([x, y, z], [0, ry, 0], () => {
    f.stone('bone', [0, 0.62 * s, -0.04 * s], [0.78 * s, 0.76 * s, 0.98 * s], FLAT, { n: 5, round: 1, rough: 0.03, tone: c });
    f.stone('bone', [0, 0.27 * s, 0.24 * s], [0.52 * s, 0.4 * s, 0.42 * s], FLAT, { n: 3, round: 0.75, rough: 0.03, tone: c });
    f.stone('bone', [0, 0.08 * s, 0.22 * s], [0.46 * s, 0.16 * s, 0.44 * s], FLAT, { n: 3, round: 0.7, rough: 0.03, tone: c });
    for (const k of [-1, 1]) f.stone('char', [k * 0.17 * s, 0.53 * s, 0.4 * s], [0.21 * s, 0.2 * s, 0.14 * s], [0, 0, k * 0.3], { n: 3, round: 1, rough: 0, tone: 0.3 });
    f.stone('char', [0, 0.36 * s, 0.45 * s], [0.09 * s, 0.13 * s, 0.05 * s], FLAT, { n: 2, round: 0.6, rough: 0, tone: 0.3 });
    for (let i = 0; i < 6; i++) f.block('char', [(i - 2.5) * 0.07 * s, 0.17 * s, 0.45 * s], [0.012 * s, 0.13 * s, 0.03 * s], FLAT, { bevel: 0.001, tone: 0.4 });
    if (lit) candle(f, [0, 0.95 * s, -0.04 * s], 0.13, 0.02, false);
  });
}
// candles of many heights standing in their own wax on whatever is at p
export function pool(f, [x, y, z], { n = 5, r = 0.2, power = 0.24, reach = 2.4, skulls = 0 } = {}) {
  for (let i = 0; i < 3; i++) { const [a, d] = [f.r() * TAU, r * 0.5 * f.r()]; f.stone('wax', [x + d * Math.cos(a), y + 0.004, z + d * Math.sin(a)], [r * (0.9 + 0.7 * f.r()), 0.018, r * (0.8 + 0.6 * f.r())], [0, a, 0], { n: 3, round: 1, rough: 0.08, tone: WAX }); }
  for (let i = 0; i < n; i++) { const [a, d] = [(i / n) * TAU + f.jit(0.4), r * (0.35 + 0.65 * f.r())]; candle(f, [x + d * Math.cos(a), y + 0.005, z + d * Math.sin(a)], 0.1 + 0.3 * f.r(), 0.022 + 0.014 * f.r(), i > 0 && f.r() < 0.35); }
  for (let i = 0; i < skulls; i++) { const a = 0.7 + i * 2.1; skull(f, [x + r * 1.35 * Math.cos(a), y, z + r * 1.35 * Math.sin(a)], Math.PI / 2 - a + f.jit(0.5)); }
  if (power) f.mark('lamp', [x, y + 0.42, z], { power, reach });
}
// a coffin l long; lid: 'shut', 'ajar' or 'open'
export function coffin(f, { l = 2.1, lid = 'ajar', tone = 0.42, lined = [0.14, 0.012, 0.018] } = {}) {
  const pts = [[-0.24, 0], [0.24, 0], [0.4, l * 0.72], [0.22, l], [-0.22, l], [-0.4, l * 0.72]];
  const [H, t] = [0.44, 0.035];
  const lie = (z, build) => f.within([0, z, l / 2], [-Math.PI / 2, 0, 0], build);
  lie(0.05, () => f.tablet('dark', pts, 0.05, { z: 0, bevel: 0.01, tone }));
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % 6];
    const [mx, my, d] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.hypot(q[0] - p[0], q[1] - p[1])];
    lie(0, () => f.within([mx, my, 0.05 + H / 2], [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])], () => { f.block('dark', FLAT, [d + 0.02, t, H], FLAT, { bevel: 0.008, tone }); f.block('dark', [0, 0, H / 2 - 0.03], [d + 0.05, t + 0.03, 0.05], FLAT, { bevel: 0.012, tone: tone * 1.2 }); }));
  });
  if (lid !== 'shut') lie(0.09, () => f.tablet('velvet', pts.map(([x, y]) => [x * 0.9, l / 2 + (y - l / 2) * 0.97]), 0.02, { z: 0.02, bevel: 0.01, tone: lined }));
  const top = () => { f.tablet('dark', pts.map(([x, y]) => [x * 1.08, l / 2 + (y - l / 2) * 1.03]), 0.05, { z: 0.05, bevel: 0.02, tone: tone * 1.1 }); for (const [w, h, y] of [[0.05, 0.62, l * 0.66], [0.3, 0.05, l * 0.74]]) f.block('iron', [0, y, 0.058], [w, h, 0.018], FLAT, { bevel: 0.005, tone: 0.9 }); };
  if (lid === 'shut') lie(H + 0.05, top);
  else if (lid === 'ajar') f.within([0.2, H + 0.05, l / 2 + 0.06], [0, -0.22, 0], () => f.within(FLAT, [-Math.PI / 2, 0, 0], top));
  else f.within([0.62, 0.06, l / 2], [0, 0, -1.22], () => f.within(FLAT, [-Math.PI / 2, 0, 0], top));
  for (const k of [-1, 1]) for (const z of [-0.5, 0.35]) f.within([k * 0.4, 0.28, z * l * 0.5], [0, k * 1.5708, 0], () => f.sweep('iron', ring(0.07, 10).map(([a, b]) => [a, b, 0.008]), 0.016, 0.016, [0, 0, 1], { closed: true, back: true, tone: 1.1 }));
}
// a sheet thrown over a chair or a settee w wide, d deep and high, long since grey
export function shroud(f, w, d, high, { back = 0.55, tone = 0.34 } = {}) {
  const [n, m] = [22, 14];
  const base = f.r() * 40;
  f.sheet('velvet', (u, v) => {
    const a = u * TAU;
    // a rounded square, falling from the back's top over the seat to the floor in folds
    const q = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const [ex, ez] = [(Math.cos(a) / q) * (w / 2), (Math.sin(a) / q) * (d / 2)];
    const out = Math.min(1, v / 0.42);
    const fall = Math.max(0, (v - 0.42) / 0.58);
    const [x, z] = [ex * out, ez * out];
    const seat = mix(high * back, high, Math.min(1, Math.max(0, (-z / (d / 2) - 0.15) * 1.6)));
    const y = seat * (1 - fall ** 1.15);
    const fold = 1 + fall * (0.1 + 0.075 * Math.sin(a * 11 + base) + 0.04 * Math.sin(a * 23));
    return [x * fold, Math.max(0.012, y + 0.02 * f.lump(x * 4 + base, z * 4)), z * fold];
  }, n * 2, m, { w: 2, d: 1.5, tone: [tone, tone * 0.97, tone * 0.9], loop: true, spread: 0.02 });
}
// four long gouges raked down a wall or a door, s long
export function claws(f, u, y, s = 0.8, k = 1) {
  for (let i = 0; i < 4; i++) {
    const x = u + (i - 1.5) * 0.085 * s ** 0.5;
    const l = s * [0.78, 1, 0.94, 0.7][i];
    f.tube('char', Array.from({ length: 7 }, (_, j) => { const t = j / 6; return [x + k * 0.22 * s * t * t + 0.008 * Math.sin(t * 9 + i), y + l * (0.5 - t), 0.002]; }), (t) => 0.003 + 0.0125 * Math.sin(Math.PI * Math.min(1, t * 1.15)) * s ** 0.5, 5, { cap: false, tone: 0.25 });
  }
}
// a length of wallpaper come away from the top, hanging curled over the bare wall behind it
export function peel(f, u, y1, w, l, tone) {
  f.sheet('char', (s, t) => [u + (s - 0.5) * w * (1 - 0.1 * t) + 0.02 * Math.sin(t * 13), y1 - t * l * 0.94, 0.004], 2, 6, { w, d: l, tone: [1.2, 1.05, 0.85], spread: 0, flip: true });
  for (const flip of [false, true]) f.sheet('velvet', (s, t) => { const c = t ** 1.4 * 2.6; return [u + (s - 0.5) * w + 0.05 * Math.sin(t * 5) * t, y1 - l + 0.32 * l * t * 0.6 * Math.cos(c * 0.5) - (1 - Math.cos(c)) * 0.09, 0.012 + 0.24 * l * Math.sin(c * 0.6) * t]; }, 3, 9, { w, d: l * 0.4, tone, spread: 0, flip });
}
// planks nailed over a window h from inside
export function boards(f, h) {
  const n = Math.max(3, Math.round(h.h / 0.85));
  for (let i = 0; i < n; i++) {
    const y = h.y + 0.35 + ((i + 0.3 * f.r()) * (h.h - 0.7)) / n;
    const half = h.w / 2 + 0.2 + 0.12 * f.r();
    const lean = f.jit(0.09);
    f.plank('dark', [h.u - half, y - lean * half, 0.05 + 0.012 * (i % 2)], [h.u + half, y + lean * half, 0.05 + 0.012 * (i % 2)], 0.17 + 0.07 * f.r(), 0.03, { n: [0, 0, 1], tone: 0.62 + 0.4 * f.r() });
    for (const k of [-1, 1]) f.stone('iron', [h.u + k * (half - 0.07), y + k * lean * half, 0.088], [0.025, 0.025, 0.014], FLAT, { n: 2, round: 1, rough: 0, tone: 1.5 });
  }
}
// a stuffed raven, wings shut, on whatever is at p
export function raven(f, [x, y, z], ry = 0, s = 1) {
  f.within([x, y, z], [0, ry, 0], () => {
    const T = [0.5, 0.5, 0.62];
    f.tube('char', [[0, 0.1, -0.2], [0, 0.16, -0.1], [0, 0.22, 0], [0, 0.31, 0.07], [0, 0.375, 0.1]].map((p) => p.map((v) => v * s)), [0.02, 0.055, 0.078, 0.05, 0.05].map((v) => v * s), 9, { tone: T });
    f.stone('char', [0, 0.39 * s, 0.11 * s], [0.095 * s, 0.09 * s, 0.11 * s], FLAT, { n: 3, round: 1, rough: 0.02, tone: T });
    f.tube('char', [[0, 0.385, 0.15], [0, 0.38, 0.21], [0, 0.352, 0.252]].map((p) => p.map((v) => v * s)), [0.024 * s, 0.016 * s, 0.003], 6, { tone: 1.6 });
    for (const k of [-1, 1]) {
      f.stone('glow:sleepred', [k * 0.04 * s, 0.4 * s, 0.14 * s], [0.013 * s, 0.013 * s, 0.013 * s], FLAT, { n: 1, round: 1, rough: 0 });
      f.stone('char', [k * 0.062 * s, 0.2 * s, -0.05 * s], [0.045 * s, 0.13 * s, 0.32 * s], [0.42, k * 0.12, 0], { n: 3, round: 0.9, rough: 0.04, tone: T });
      f.tube('char', [[k * 0.03, 0.14, 0], [k * 0.035, 0, 0.01]].map((p) => p.map((v) => v * s)), 0.007 * s, 4, { tone: 1.4 });
    }
    f.block('char', [0, 0.085 * s, -0.27 * s], [0.07 * s, 0.018 * s, 0.2 * s], [0.35, 0, 0], { bevel: 0.004, tone: T });
  });
}
// a cage of iron hung on a chain l long from y1, somebody's bones at the bottom of it
export function gibbet(f, y1, h = 1.9, l = 1.1) {
  const y0 = y1 - l - h;
  chain(f, [0, (f.over([0, y0 + h + 0.4, 0]) ?? y1) + 0.02, 0], [0, y0 + h + 0.05, 0], 0.03);
  for (const [y, r] of [[0, 0.3], [h * 0.35, 0.4], [h * 0.7, 0.38], [h * 0.93, 0.2]]) f.sweep('iron', ring(r, 16).map(([a, b]) => [a, y0 + y, b]), 0.035, 0.02, [0, 1, 0], { closed: true, back: true, tone: 0.9 });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; f.tube('iron', [[0, 0.3], [h * 0.35, 0.4], [h * 0.7, 0.38], [h * 0.93, 0.2], [h + 0.06, 0.01]].map(([y, r]) => [r * Math.cos(a), y0 + y, r * Math.sin(a)]), 0.013, 5, { cap: false, tone: 0.9 }); }
  f.tube('iron', [[0, y0 - 0.02, 0], [0, y0 + 0.02, 0]], 0.3, 14, { tone: 0.7 });
  skull(f, [0.05, y0 + 0.03, 0.08], 0.6);
  for (let i = 0; i < 5; i++) { const a = i * 1.3; f.tube('bone', [[0.2 * Math.cos(a), y0 + 0.045, 0.2 * Math.sin(a)], [-0.14 * Math.cos(a + 0.4), y0 + 0.05 + 0.02 * i, -0.16 * Math.sin(a + 0.4)]], [0.018, 0.015], 5, { tone: BONE }); }
}
// a long torn cloth hung on a wall from a rod at (u, y1), w wide and l long, all but black
export function pall(f, u, y1, w, l, tone) {
  f.tube('iron', [[u - w / 2 - 0.08, y1, 0.07], [u + w / 2 + 0.08, y1, 0.07]], 0.016, 6, { tone: 1.1 });
  for (const k of [-1, 1]) f.tube('iron', [[u + (k * w) / 2, y1, 0.0], [u + (k * w) / 2, y1, 0.07]], 0.014, 5, { tone: 1.1 });
  const cut = Array.from({ length: 13 }, (_, i) => 0.78 + 0.22 * f.r() - (i % 4 === 1 ? 0.14 * f.r() : 0));
  for (const flip of [false, true]) f.sheet('velvet', (s, t) => { const c = cut[Math.round(s * 12)]; return [u + (s - 0.5) * w * (1 - 0.06 * t), y1 - t * l * c, 0.07 + 0.022 * Math.sin(s * 19 + u) * (0.4 + t)]; }, 24, 8, { w, d: l, tone, spread: 0.02, flip });
}
// a tall mirror gone black, cracked across from one blow
export function mirror(f, h) {
  const cx = h.w * 0.12;
  const cy = h.h * 0.56;
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + f.jit(0.2); const l = (0.3 + 0.5 * f.r()) * h.w; let p = [cx, cy]; const pts = [[...p, 0.075]]; for (let j = 0; j < 3; j++) { const b = a + f.jit(0.3); p = [p[0] + (l / 3) * Math.cos(b), p[1] + (l / 3) * Math.sin(b)]; if (Math.abs(p[0]) > h.w / 2 - 0.04 || p[1] > headAt(h, p[0]) - 0.04) break; pts.push([...p, 0.075]); } if (pts.length > 1) f.tube('steel', pts, 0.0028, 3, { cap: false, tone: 1.4 }); }
}
