// What a Japanese house has inside: mats and plaster between posts, paper windows, the sunken hearth with its pot hook, a quilted table, futons, tansu, the shelf for the gods

import { insideSolids } from './rooms.js';
import { write } from './kanji.js';

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const tint = (t, k) => (Array.isArray(t) ? t.map((v) => v * k) : t * k);
// smoked timber, new timber, clay walls, straw
const SMOKED = 0.86;
const CLAY = [1.02, 0.92, 0.72];
const STRAW = [0.98, 0.9, 0.52];
const LACQUER = [0.5, 0.07, 0.05];
const front = { n: [0, 0, 1], bevel: 0.004 };

// ---- floors, walls and ceilings ----

// rush mats from x0, z0 to x1, z1, two to one or end to end, bound along their long sides
export function mats(f, x0, x1, z0, z1, { border = [0.1, 0.16, 0.12] } = {}) {
  const [w, d] = [x1 - x0, z1 - z0];
  const rows = Math.max(1, Math.round(d / 0.9));
  const deep = d / rows;
  for (let j = 0; j < rows; j++) {
    const n = Math.max(1, Math.round(w / 1.8));
    // every other row begins with half a mat
    const cuts = j % 2 && n > 1 ? [0, ...Array.from({ length: n }, (_, i) => (i + 0.5) / n), 1] : Array.from({ length: n + 1 }, (_, i) => i / n);
    for (let i = 1; i < cuts.length; i++) {
      const [a, b, p, q] = [x0 + w * cuts[i - 1] + 0.003, x0 + w * cuts[i] - 0.003, z0 + j * deep + 0.003, z0 + (j + 1) * deep - 0.003];
      const worn = 0.92 + 0.14 * f.r();
      const lines = Math.round((b - a) / 0.05);
      f.sheet('cloth', (u, v) => [mix(a, b, u), 0.006, mix(p, q, v)], lines, 6, { w: b - a, d: q - p, tone: tint(STRAW, worn), shade: (u, v) => (Math.round(u * lines) % 2 ? 0.955 : 1.03) * (0.93 + 0.12 * f.lump(u * 5 + i, v * 3 + j)) });
      for (const z of [p + 0.014, q - 0.014]) f.plank('cloth', [a, 0.0065, z], [b, 0.0065, z], 0.028, 0.004, { bevel: 0.001, tone: border });
    }
  }
}
// a floor of vinyl squares or poured concrete
export function hardFloor(f, w, d, kind = 'tile', tone = [1.0, 0.99, 0.94]) {
  f.block('dark', [0, -0.16, 0], [w + 0.7, 0.2, d + 0.7], FLAT, { bevel: 0.002, tone: 0.4 });
  if (kind === 'slab') return f.sheet('slab', (u, v) => [(u - 0.5) * (w + 0.1), 0.004 * f.lump(u * 9, v * 9), (v - 0.5) * (d + 0.1)], 22, 18, { w, d, tone: 1.1, shade: (u, v) => 0.75 + 0.4 * f.lump(u * 6 + 3, v * 6) });
  const [a, b] = [Math.round(w / 0.45), Math.round(d / 0.45)];
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) f.block('leafplastic', [-w / 2 + ((i + 0.5) * w) / a, -0.02, -d / 2 + ((j + 0.5) * d) / b], [w / a - 0.004, 0.044, d / b - 0.004], FLAT, { bevel: 0.002, tone: tint((i + j) % 2 ? tone : tint(tone, 0.8), 1 + f.jit(0.06)) });
}
// what of a rectangle [a, b] × [p, q] is left round the holes, as rectangles
function around(a, b, p, q, holes) {
  const xs = [...new Set([a, b, ...holes.flatMap(([u, , w]) => [u - w / 2, u + w / 2]).filter((x) => x > a && x < b)])].sort((m, n) => m - n);
  const out = [];
  for (let i = 1; i < xs.length; i++) {
    const m = (xs[i - 1] + xs[i]) / 2;
    let runs = [[p, q]];
    for (const [u, y, w, h] of holes) if (Math.abs(m - u) < w / 2) runs = runs.flatMap(([s, t]) => [[s, Math.min(t, y)], [Math.max(s, y + h), t]].filter(([k, l]) => l - k > 0.01));
    for (const [s, t] of runs) out.push([xs[i - 1], xs[i], s, t]);
  }
  return out;
}
// a clay wall between dark posts over a dado of boards, a rail over the doors; top(u): how high it goes at the ends of an open roof
export function clayWall(f, W, H, holes, { top = () => H, tone = CLAY, dado = 0.72, wood = SMOKED, step = 0.95, panels }) {
  const { lump, jit } = f;
  const seed = f.r() * 40;
  const shade = (u, v) => 0.84 + 0.3 * lump(seed + u * 2.1, v * 2.3);
  for (const [a, b, p, q] of around(-W / 2, W / 2, Math.max(0, dado - 0.02), H, holes))
    f.sheet('plaster', (u, v) => [mix(a, b, u), mix(p, q, v), 0.004 + 0.004 * lump(mix(a, b, u) * 6 + seed, mix(p, q, v) * 6)], Math.max(1, Math.round((b - a) / 0.22)), Math.max(1, Math.round((q - p) / 0.22)), { w: b - a, d: q - p, flip: true, tone, shade: (u, v) => shade(mix(a, b, u), mix(p, q, v)) * (0.86 + 0.14 * Math.min(1, (mix(p, q, v) - dado) / 0.5)) });
  if (dado > 0) {
    panels(f, W, 0, dado, holes, 'wood', tint([0.6, 0.5, 0.42], wood), 0.2, { vary: 0.12 });
    for (const [a, b] of around(-W / 2, W / 2, dado - 0.01, dado + 0.01, holes)) f.plank('dark', [a, dado, 0.028], [b, dado, 0.028], 0.06, 0.04, { ...front, tone: 1.5 * wood });
  }
  // the end walls up to the ridge
  if (top(0) > H + 0.2) {
    f.sheet('plaster', (u, v) => [(u - 0.5) * W, mix(H, top((u - 0.5) * W), v), 0.005], 22, 8, { w: W, d: top(0) - H, flip: true, tone: tint(tone, 0.8), shade: (u, v) => shade(u * W, 3 + v * 2) * (1 - 0.35 * v) });
    f.plank('dark', [-W / 2, H, 0.05], [W / 2, H, 0.05], 0.22, 0.13, { ...front, seg: 7, tone: 1.35 });
    f.plank('dark', [0, H, 0.045], [0, top(0), 0.045], 0.18, 0.11, { ...front, tone: 1.35 });
    for (const k of [-0.25, 0.25]) f.plank('dark', [k * W, H, 0.035], [k * W, top(k * W), 0.035], 0.11, 0.08, { ...front, tone: 1.35 });
  }
  const n = Math.max(1, Math.round(W / step));
  for (let i = 0; i <= n; i++) {
    const u = Math.max(-W / 2 + 0.05, Math.min(W / 2 - 0.05, -W / 2 + (i * W) / n));
    for (const [a, b, p, q] of around(u - 0.052, u + 0.052, 0, H, holes)) if (b - a > 0.05) f.plank('dark', [(a + b) / 2, p, 0.022], [(a + b) / 2, q, 0.022], b - a, 0.062, { ...front, seg: 3, tone: 1.5 * wood * (1 + jit(0.08)) });
  }
  // the rail at the height of the doors, and the one under the eaves
  for (const [y, t] of [[2.08, 0.09], [H - 0.05, 0.12]]) if (y < H) for (const [a, b] of around(-W / 2, W / 2, y - 0.03, y + 0.03, holes.filter(([, s, , h]) => s < y && s + h > y))) f.plank('dark', [a, y, 0.045], [b, y, 0.045], t, 0.07, { ...front, seg: 5, tone: 1.6 * wood });
}
// a window of two paper screens that slide past each other, daylight behind them; torn: holes poked in the paper
export function screens(f, [u, y, w, h], { tone = 1.5, torn = 0 } = {}) {
  f.within([u, y + h / 2, 0], FLAT, () => {
    f.pane('frost', [[-w / 2 - 0.02, -h / 2 - 0.02], [w / 2 + 0.02, -h / 2 - 0.02], [w / 2 + 0.02, h / 2 + 0.02], [-w / 2 - 0.02, h / 2 + 0.02]], -0.13);
    for (const k of [-1, 1]) {
      f.plank('dark', [k * (w / 2 + 0.005), -h / 2, -0.06], [k * (w / 2 + 0.005), h / 2, -0.06], 0.18, 0.03, { n: [-k, 0, 0], tone: tone * 0.8 });
      f.plank('dark', [k * (w / 2 + 0.045), -h / 2 - 0.08, 0.034], [k * (w / 2 + 0.045), h / 2 + 0.08, 0.034], 0.085, 0.05, { ...front, tone });
    }
    f.plank('dark', [-w / 2, h / 2 + 0.005, -0.06], [w / 2, h / 2 + 0.005, -0.06], 0.18, 0.03, { n: [0, -1, 0], tone: tone * 0.7 });
    f.plank('dark', [-w / 2 - 0.16, h / 2 + 0.05, 0.04], [w / 2 + 0.16, h / 2 + 0.05, 0.04], 0.1, 0.06, { ...front, tone });
    f.plank('dark', [-w / 2 - 0.12, -h / 2 - 0.02, 0], [w / 2 + 0.12, -h / 2 - 0.02, 0], 0.28, 0.045, { tone });
    const leaf = w / 2 + 0.03;
    for (const k of [-1, 1]) f.within([k * (w / 4 - 0.008), 0, k > 0 ? -0.045 : -0.085], FLAT, () => {
      const wood = { ...front, tone: [1.15, 0.92, 0.7] };
      for (const s of [-1, 1]) f.plank('wood', [s * (leaf / 2 - 0.018), -h / 2, 0], [s * (leaf / 2 - 0.018), h / 2, 0], 0.036, 0.028, wood);
      for (const s of [-1, 1]) f.plank('wood', [-leaf / 2, s * (h / 2 - 0.022), 0], [leaf / 2, s * (h / 2 - 0.022), 0], 0.044, 0.028, wood);
      const [n, m] = [Math.max(2, Math.round(leaf / 0.17)), Math.max(3, Math.round(h / 0.2))];
      for (let i = 1; i < n; i++) f.plank('wood', [-leaf / 2 + (i * leaf) / n, -h / 2, 0], [-leaf / 2 + (i * leaf) / n, h / 2, 0], 0.011, 0.016, { ...wood, bevel: 0.001 });
      for (let i = 1; i < m; i++) f.plank('wood', [-leaf / 2, -h / 2 + (i * h) / m, 0.002], [leaf / 2, -h / 2 + (i * h) / m, 0.002], 0.011, 0.016, { ...wood, bevel: 0.001 });
      for (let i = 0; i < torn; i++) {
        const [a, b, s] = [f.jit(leaf * 0.35), f.jit(h * 0.35), 0.03 + 0.05 * f.r()];
        f.slab('void', Array.from({ length: 7 }, (_, j) => { const t = (j / 7) * TAU; const q = s * (0.6 + 0.6 * f.r()); return [a + q * Math.cos(t), b + q * Math.sin(t)]; }), 0.002, { spread: 0 });
      }
    });
  });
}
// a ceiling of thin wide boards lying on battens
export function battenCeiling(f, w, d, h, tone = [0.9, 0.74, 0.56], back = true) {
  if (back) f.block('dark', [0, h + 0.22, 0], [w + 0.9, 0.2, d + 0.9], FLAT, { bevel: 0.002 });
  const n = Math.round(d / 0.42);
  for (let i = 0; i < n; i++) {
    const z = -d / 2 + ((i + 0.5) * d) / n;
    f.plank('wood', [-w / 2, h + 0.02, z], [w / 2, h + 0.02, z], d / n + 0.02, 0.02, { n: [0, -1, 0], face: true, bevel: 0.003, seg: Math.round(w / 0.6), tone: tint(tone, 0.9 + 0.14 * f.r()) });
  }
  const m = Math.round(w / 0.45);
  for (let i = 0; i <= m; i++) f.plank('dark', [-w / 2 + (i * w) / m, h - 0.012, -d / 2], [-w / 2 + (i * w) / m, h - 0.012, d / 2], 0.034, 0.044, { n: [1, 0, 0], seg: 4, tone: 1.5 });
}
// what stands inside the door: a floor of beaten earth, a step up, boots and clogs on whichever side of it is clear
export function entry(f, id, { door: x, w, d }) {
  const [a, b] = [Math.max(-w / 2, x - 0.75), Math.min(w / 2, x + 0.75)];
  f.sheet('concrete', (u, v) => [mix(a, b, u), 0.011 + 0.003 * f.lump(u * 5, v * 5), mix(d / 2 - 0.95, d / 2, v)], 10, 7, { w: b - a, d: 0.95, tone: [0.78, 0.7, 0.6], shade: (u, v) => 0.8 + 0.35 * f.lump(u * 6, v * 6 + 4) });
  f.plank('wood', [a - 0.02, 0.004, d / 2 - 0.99], [b + 0.02, 0.004, d / 2 - 0.99], 0.11, 0.036, { tone: 0.75, bevel: 0.008 });
  for (const q of [a, b]) if (Math.abs(q) < w / 2 - 0.05) f.plank('wood', [q, 0.004, d / 2 - 0.99], [q, 0.004, d / 2], 0.07, 0.034, { tone: 0.75, bevel: 0.008 });
  const things = insideSolids(id).slice(4);
  const side = [1, -1].find((k) => Math.abs(x + k * 0.98) < w / 2 - 0.45 && !things.some(([p, q, m, n, t = 0]) => { const [u, v] = [x + k * 1 - p, d / 2 - 0.25 - q]; const [c, s] = [Math.cos(t), Math.sin(t)]; return Math.abs(u * c - v * s) < m / 2 + 0.45 && Math.abs(u * s + v * c) < n / 2 + 0.25; }));
  if (!side) return;
  f.within([x + side * 1.02, 0, d / 2 - 0.2], [0, Math.PI, 0], () => {
    // a low rack for shoes
    for (const y of [0.06, 0.34]) for (const z of [-0.09, 0, 0.09]) f.plank('wood', [-0.4, y, z], [0.4, y, z], 0.075, 0.018, { tone: 0.95 });
    for (const k of [-1, 1]) f.plank('wood', [k * 0.4, 0, 0], [k * 0.4, 0.42, 0], 0.27, 0.024, { n: [1, 0, 0], tone: 0.8 });
    for (const [p, tone] of [[-0.24, 1.3], [0.14, [0.4, 0.3, 0.2]]]) for (const s of [0, 0.13]) f.within([p + s, 0.35, 0], [0, f.jit(0.08), 0], () => {
      f.tube(typeof tone === 'number' ? 'rubber' : 'cloth', [[0, 0, -0.05], [0, 0.1, -0.055], [0, 0.27, -0.05], [0, 0.29, -0.05]], [0.05, 0.048, 0.056, 0.05], 10, { tone, capTone: 0.2 });
      f.stone(typeof tone === 'number' ? 'rubber' : 'cloth', [0, 0.04, 0.035], [0.095, 0.085, 0.22], FLAT, { round: 0.9, n: 4, rough: 0.02, tone });
    });
    for (const s of [-0.13, 0.02]) f.within([s, 0.069, 0.01], [0, f.jit(0.1), 0], () => {
      f.block('wood', [0, 0.05, 0], [0.095, 0.02, 0.23], FLAT, { bevel: 0.008, tone: 1.2 });
      for (const z of [-0.05, 0.05]) f.block('wood', [0, 0.02, z], [0.09, 0.045, 0.02], FLAT, { bevel: 0.003, tone: 1.1 });
      f.tube('red', [[-0.035, 0.062, -0.03], [-0.02, 0.09, 0.02], [0, 0.064, 0.06], [0.02, 0.09, 0.02], [0.035, 0.062, -0.03]], 0.007, 5, { tone: 1.3 });
    });
  });
}

// ---- small things ----

const pillow = (f, x, y, z, w = 0.42) => {
  f.stone('cloth', [x, y, z], [w, 0.13, 0.25], [0, f.jit(0.06), 0], { round: 0.66, rough: 0.03, n: 5, tone: [1.3, 1.26, 1.14] });
  f.stone('cloth', [x, y + 0.012, z], [w * 0.7, 0.128, 0.258], [0, 0, 0], { round: 0.66, rough: 0.02, n: 4, tone: [0.4, 0.5, 0.72] });
};
export function cushion(f, x, z, turn = 0, tone = [0.3, 0.16, 0.34], y = 0) {
  f.within([x, y, z], [0, turn, 0], () => {
    const at = (u, v, s) => { const [a, b] = [2 * u - 1, 2 * v - 1]; return [a * 0.28 * (1 - 0.05 * b * b), 0.048 + s * 0.046 * Math.sqrt(Math.max(0, (1 - a ** 4) * (1 - b ** 4))) - (s > 0 ? 0.016 * Math.exp(-(a * a + b * b) * 22) : 0), b * 0.28 * (1 - 0.05 * a * a)]; };
    for (const s of [1, -1]) f.sheet('cloth', (u, v) => at(u, v, s), 12, 12, { w: 0.56, d: 0.56, flip: s < 0, tone, shade: (u, v) => (Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) > 0.44 ? 0.72 : 1) * (0.9 + 0.2 * f.lump(u * 6, v * 6)) });
    f.stone('cloth', [0, 0.082, 0], [0.03, 0.016, 0.03], FLAT, { round: 1, n: 2, tone: [1, 0.8, 0.4] });
  });
}
const cup = (f, x, y, z, tone = [0.7, 0.9, 1.0]) => f.tube('china', [[x, y, z], [x, y + 0.012, z], [x, y + 0.07, z]], [0.022, 0.032, 0.036], 12, { tone: tint(tone, 1.6), capTone: 0.35 });
// an iron kettle, its foot at the origin
const kettle = (f, k = 1) => {
  f.tube('iron', [0, 0.015, 0.06, 0.1, 0.13, 0.145].map((y) => [0, y * k, 0]), [0.06, 0.095, 0.115, 0.1, 0.06, 0.05].map((v) => v * k), 16, { tone: 1.35 });
  f.tube('iron', [0.143, 0.156, 0.17, 0.182].map((y) => [0, y * k, 0]), [0.053, 0.045, 0.012, 0.014].map((v) => v * k), 12, { tone: 1.5 });
  f.tube('iron', [[0.09, 0.07, 0], [0.14, 0.1, 0], [0.16, 0.135, 0]].map((p) => p.map((v) => v * k)), [0.022, 0.016, 0.011], 7, { tone: 1.35 });
  f.tube('iron', Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [0.085 * k * Math.cos(a), (0.125 + 0.13 * Math.sin(a)) * k, 0]; }), 0.007, 6, { cap: false, tone: 1.2 });
};
export function daruma(f, [x, y, z], k = 1, turn = 0) {
  f.within([x, y, z], [0, turn, 0], () => {
    f.stone('red', [0, 0.095 * k, 0], [0.18 * k, 0.2 * k, 0.17 * k], FLAT, { round: 1, rough: 0.01, n: 6, tone: 1.35 });
    f.within([0, 0.118 * k, 0.071 * k], [-0.22, 0, 0], () => {
      f.slab('china', Array.from({ length: 14 }, (_, i) => [0.055 * k * Math.cos((i / 14) * TAU), 0.042 * k * Math.sin((i / 14) * TAU)]), 0.012 * k, { tone: [3, 2.6, 2.1] });
      for (const s of [-1, 1]) f.stone('void', [s * 0.022 * k, 0.008 * k, 0.013 * k], [0.013 * k, 0.015 * k, 0.006 * k], FLAT, { round: 1, n: 2 });
      for (const s of [-1, 1]) f.tube('void', [[s * 0.008 * k, 0.024 * k, 0.014 * k], [s * 0.03 * k, 0.032 * k, 0.012 * k], [s * 0.044 * k, 0.018 * k, 0.008 * k]], 0.004 * k, 5);
    });
    f.stone('brass', [0, 0.045 * k, 0.078 * k], [0.05 * k, 0.05 * k, 0.012 * k], [0.3, 0, 0], { round: 0.8, n: 3, tone: 1.4 });
  });
}
// a written scroll on the wall, its rod under it
export function scroll(f, [x, y, z = 0.02], text, { w = 0.36, h = 1.05, tone = [0.36, 0.42, 0.34], tilt = 0 } = {}) {
  f.within([x, y, z], [0, 0, tilt], () => {
    f.block('cloth', [0, 0, 0], [w, h, 0.004], FLAT, { bevel: 0.001, tone });
    f.block('paint', [0, 0.02, 0.0035], [w * 0.76, h * 0.7, 0.003], FLAT, { bevel: 0.001, tone: [1.06, 1.0, 0.84] });
    for (const [s, r] of [[1, 0.009], [-1, 0.015]]) f.tube('wood', [[-w / 2 - 0.03, (s * h) / 2, 0.004], [w / 2 + 0.03, (s * h) / 2, 0.004]], r, 9, { tone: 0.7 });
    f.tube('ochre', [[-w * 0.3, h / 2, 0.004], [0, h / 2 + 0.09, 0.004], [w * 0.3, h / 2, 0.004]], 0.003, 4, { tone: 0.7 });
    write(f, text, [0, 0.03, 0.0058], Math.min(w * 0.6, (h * 0.62) / [...text].length), { down: true, brush: true, tone: 0.05 });
    f.block('red', [w * 0.24, -h * 0.26, 0.0055], [0.03, 0.03, 0.002], FLAT, { bevel: 0.0005, tone: 1.5 });
  });
}
// a month torn off a pad on the wall
export function calendar(f, [x, y, z = 0.02], month = '十二月') {
  f.within([x, y, z], [0, 0, f.jit(0.02)], () => {
    f.block('paint', [0, 0, 0], [0.34, 0.5, 0.01], FLAT, { bevel: 0.002, tone: [1.06, 1.05, 1] });
    f.block('paint', [0, 0.14, 0.006], [0.31, 0.19, 0.003], FLAT, { bevel: 0.001, tone: [0.34, 0.5, 0.62] });
    f.slab('paint', [[-0.15, 0.06], [0.15, 0.06], [0.06, 0.17], [0.01, 0.12], [-0.05, 0.2]], 0.002, { z: 0.0085, spread: 0, tone: [1.05, 1.08, 1.1] });
    write(f, month, [0, 0.0, 0.0065], 0.055, { tone: [0.5, 0.04, 0.03] });
    f.fine(() => { for (let i = 0; i < 31; i++) f.plank('void', [-0.135 + (i % 7) * 0.042, -0.05 - Math.floor(i / 7) * 0.037, 0.0058], [-0.12 + (i % 7) * 0.042, -0.05 - Math.floor(i / 7) * 0.037, 0.0058], 0.015, 0.0008, { n: [0, 0, 1], bevel: 0.0002, tone: i % 7 ? 1 : 1 }); });
  });
}
// the shelf for the gods, high on a wall: a small shrine with a rope before it, sprigs and cups
export function godShelf(f, [x, y, z = 0]) {
  f.within([x, y, z], FLAT, () => {
    f.plank('wood', [-0.45, 0, 0.17], [0.45, 0, 0.17], 0.32, 0.026, { tone: [1.3, 1.08, 0.82] });
    for (const k of [-0.34, 0.34]) f.plank('wood', [k, -0.18, 0.03], [k, -0.012, 0.25], 0.03, 0.04, { n: [1, 0, 0], tone: 1.1 });
    const pale = [1.5, 1.24, 0.92];
    for (const [cx, w, h] of [[0, 0.2, 0.17], [-0.19, 0.13, 0.13], [0.19, 0.13, 0.13]]) {
      f.block('wood', [cx, 0.013 + h / 2, 0.14], [w, h, 0.12], FLAT, { bevel: 0.004, tone: pale });
      f.block('dark', [cx, 0.02 + h * 0.42, 0.2035], [w * 0.5, h * 0.66, 0.004], FLAT, { bevel: 0.001, tone: 0.9 });
      for (const k of [-1, 1]) f.within([cx, 0.013 + h + 0.03, 0.14], [k * 0.62, 0, 0], () => f.block('wood', [0, 0, k * 0.05], [w + 0.07, 0.012, 0.14], FLAT, { bevel: 0.002, tone: tint(pale, 0.86) }));
      f.block('paint', [cx, 0.02 + h * 0.42, 0.207], [w * 0.2, h * 0.5, 0.002], FLAT, { bevel: 0.0005, tone: [1.08, 1.05, 0.95] });
    }
    for (const k of [-1, 1]) {
      f.tube('china', [[k * 0.33, 0.013, 0.24], [k * 0.33, 0.05, 0.24], [k * 0.33, 0.09, 0.24], [k * 0.33, 0.1, 0.24]], [0.02, 0.028, 0.014, 0.018], 10, { tone: 3 });
      for (let i = 0; i < 7; i++) f.tube('vine', [[k * 0.33, 0.09, 0.24], [k * 0.33 + f.jit(0.03), 0.16, 0.24 + f.jit(0.03)], [k * 0.33 + f.jit(0.07), 0.2 + 0.06 * f.r(), 0.24 + f.jit(0.05)]], [0.003, 0.018, 0.002], 5, { tone: 0.7 });
      cup(f, k * 0.09, 0.013, 0.27, [2, 2, 1.9]);
    }
    // the rope and its paper
    const at = (t) => [mix(-0.43, 0.43, t), 0.31 - 0.03 * Math.sin(t * Math.PI), 0.3];
    for (const o of [0, Math.PI]) f.tube('ochre', Array.from({ length: 31 }, (_, i) => { const [a, b, c] = at(i / 30); const q = 0.016 * Math.sin((i / 30) * Math.PI) + 0.004; return [a, b + q * Math.sin(i * 1.1 + o), c + q * Math.cos(i * 1.1 + o)]; }), Array.from({ length: 31 }, (_, i) => 0.005 + 0.013 * Math.sin((i / 30) * Math.PI)), 6, { tone: [1.1, 0.95, 0.55] });
    for (const k of [-1, 1]) f.plank('wood', [k * 0.43, 0.013, 0.3], [k * 0.43, 0.33, 0.3], 0.016, 0.016, { n: [0, 0, 1], tone: 1.1 });
    for (const t of [0.25, 0.5, 0.75]) { const [a, b, c] = at(t); [0, 1, 2].forEach((i) => f.block('paint', [a + (i % 2 ? 0.012 : -0.004), b - 0.045 - i * 0.034, c + 0.006], [0.026, 0.036, 0.0015], [0, 0, i % 2 ? 0.25 : -0.25], { bevel: 0.0004, tone: 1.15 })); }
  });
}
// the altar to the dead of a house, its doors open: gold inside, a tablet, a bell, an incense bowl
export function butsudan(f) {
  const o = { bevel: 0.008, tone: [0.36, 0.3, 0.28] };
  f.block('dark', [0, 0.3, 0], [0.72, 0.6, 0.46], FLAT, { ...o, tone: 0.9 });
  for (let i = 0; i < 2; i++) (f.block('dark', [0, 0.16 + i * 0.26, 0.235], [0.64, 0.22, 0.014], FLAT, { bevel: 0.004, tone: 1.3 }), f.stone('brass', [0, 0.16 + i * 0.26, 0.248], [0.04, 0.02, 0.02], FLAT, { round: 1, n: 2 }));
  f.block('brass', [0, 1.02, -0.2], [0.62, 0.8, 0.02], FLAT, { bevel: 0.002, tone: 1.3 });
  for (const k of [-1, 1]) f.block('dark', [k * 0.33, 1.02, 0], [0.04, 0.84, 0.44], FLAT, { ...o, tone: 0.9 });
  for (const y of [0.61, 1.45]) f.block('dark', [0, y, 0], [0.76, 0.05, 0.48], FLAT, { ...o, tone: 1.1 });
  f.block('dark', [0, 0.72, -0.08], [0.6, 0.16, 0.22], FLAT, { ...o, tone: 1.4 });
  for (const k of [-1, 1]) f.within([k * 0.35, 1.03, 0.22], [0, k * 1.15, 0], () => { f.block('dark', [k * -0.0 + k * 0.16, 0, 0], [0.32, 0.8, 0.022], FLAT, { ...o, tone: 1 }); f.block('brass', [k * 0.16, 0, -0.013], [0.26, 0.72, 0.004], FLAT, { bevel: 0.001, tone: 1.1 }); });
  for (const [x, h] of [[-0.12, 0.17], [0.1, 0.2]]) { f.block('brass', [x, 0.815, -0.08], [0.09, 0.025, 0.06], FLAT, { bevel: 0.004 }); f.block('dark', [x, 0.82 + h / 2, -0.08], [0.06, h, 0.016], FLAT, { bevel: 0.004, tone: 0.5 }); f.plank('brass', [x, 0.85, -0.0715], [x, 0.8 + h, -0.0715], 0.02, 0.001, { n: [0, 0, 1], bevel: 0.0003 }); }
  f.block('red', [0, 0.65, 0.1], [0.56, 0.02, 0.2], FLAT, { bevel: 0.006, tone: 0.9 });
  f.tube('brass', [[-0.17, 0.665, 0.1], [-0.17, 0.68, 0.1], [-0.17, 0.72, 0.1]], [0.025, 0.045, 0.05], 14, { capTone: 0.4 });
  f.tube('china', [[0.02, 0.66, 0.12], [0.02, 0.68, 0.12], [0.02, 0.72, 0.12]], [0.03, 0.045, 0.042], 14, { tone: 2, capTone: 1.2 });
  for (const k of [-0.01, 0.03]) f.tube('vine', [[0.02 + k, 0.71, 0.12], [0.02 + k * 1.4, 0.82, 0.12]], 0.0022, 4, { tone: 0.6 });
  for (const s of [0.16, 0.2, 0.24]) f.stone('ochre', [s, 0.69 + (s === 0.2 ? 0.045 : 0), 0.1], [0.055, 0.05, 0.055], FLAT, { round: 1, n: 3, tone: [2, 0.95, 0.24] });
}
// a chest of drawers w × h × d with iron corners and rings, its foot at 0
function drawers(f, w, h, d, rows, tone = [0.72, 0.42, 0.28]) {
  f.block('wood', [0, h / 2, 0], [w, h, d], FLAT, { bevel: 0.008, tone: tint(tone, 0.8) });
  rows.forEach((n, j) => {
    const [a, b] = [(j * h) / rows.length, ((j + 1) * h) / rows.length];
    for (let i = 0; i < n; i++) {
      const [cx, cy, ww, hh] = [-w / 2 + ((i + 0.5) * w) / n, (a + b) / 2, w / n - 0.03, b - a - 0.026];
      f.block('wood', [cx, cy, d / 2 + 0.004], [ww, hh, 0.014], FLAT, { bevel: 0.004, tone: tint(tone, 1 + f.jit(0.1)) });
      f.block('iron', [cx, cy, d / 2 + 0.013], [0.085, 0.065, 0.004], FLAT, { bevel: 0.002, tone: 1.3 });
      f.tube('iron', Array.from({ length: 7 }, (_, k) => { const t = Math.PI + (k / 6) * Math.PI; return [cx + 0.032 * Math.cos(t), cy + 0.005 + 0.03 * Math.sin(t), d / 2 + 0.021]; }), 0.004, 5, { tone: 1.6 });
      for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) f.block('iron', [cx + p * (ww / 2 - 0.02), cy + q * (hh / 2 - 0.02), d / 2 + 0.0125], [0.04, 0.04, 0.003], FLAT, { bevel: 0.001, tone: 1.3 });
    }
  });
  for (const k of [-1, 1]) for (const y of [0.03, h - 0.03]) f.block('iron', [k * (w / 2 - 0.012), y, 0], [0.032, 0.062, d + 0.012], FLAT, { bevel: 0.002, tone: 1.2 });
}

// ---- what stands on the floor, each at the origin ----

export const HOME = {
  // the hearth: a pit of ash in a raised floor of old boards by the wall, a kettle on the hook that comes down from the roof, fish on sticks round the fire
  hearth(f, { roof, flame, SIZE, lone }) {
    const { r, jit } = f;
    const [W, D] = SIZE.hearth;
    const h = 0.3;
    const [px, pz] = [0.4, 0.36];
    const old = [0.62, 0.46, 0.34];
    // the raised floor round the pit
    for (const [a, b, c, d] of [[-W / 2, -px, -D / 2, D / 2], [px, W / 2, -D / 2, D / 2], [-px, px, -D / 2, -pz], [-px, px, pz, D / 2]]) {
      const n = Math.max(1, Math.round((d - c) / 0.16));
      for (let i = 0; i < n; i++) f.plank('wood', [a, h - 0.016, c + ((i + 0.5) * (d - c)) / n], [b, h - 0.016, c + ((i + 0.5) * (d - c)) / n], (d - c) / n - 0.003, 0.032, { face: true, bevel: 0.004, seg: 3, tone: tint(old, 1 + jit(0.12)) });
    }
    f.block('dark', [0, h / 2 - 0.02, D / 2 - 0.03], [W, h - 0.04, 0.05], FLAT, { bevel: 0.006, tone: 1.3 });
    for (const k of [-1, 1]) f.block('dark', [k * (W / 2 - 0.03), h / 2 - 0.02, 0], [0.05, h - 0.04, D - 0.02], FLAT, { bevel: 0.006, tone: 1.3 });
    f.plank('dark', [-W / 2, h - 0.03, D / 2 + 0.005], [W / 2, h - 0.03, D / 2 + 0.005], 0.09, 0.07, { ...front, seg: 5, tone: 1.8 });
    // its polished frame, clay sides and ash raked in lines
    for (const [a, b, c, d] of [[-px - 0.045, px + 0.045, -pz - 0.025, 0], [-px - 0.045, px + 0.045, pz + 0.025, 0]]) f.plank('dark', [a, h + 0.012, c], [b, h + 0.012, c], 0.1, 0.05, { bevel: 0.01, tone: 2 + 0 * d });
    for (const k of [-1, 1]) f.plank('dark', [k * (px + 0.025), h + 0.012, -pz], [k * (px + 0.025), h + 0.012, pz], 0.1, 0.05, { bevel: 0.01, tone: 2 });
    for (const k of [-1, 1]) { f.block('plaster', [k * (px - 0.005), h - 0.1, 0], [0.03, 0.2, 2 * pz], FLAT, { bevel: 0.003, tone: [0.5, 0.42, 0.34] }); f.block('plaster', [0, h - 0.1, k * (pz - 0.005)], [2 * px, 0.2, 0.03], FLAT, { bevel: 0.003, tone: [0.5, 0.42, 0.34] }); }
    f.sheet('concrete', (u, v) => { const [x, z] = [(u - 0.5) * 2 * px, (v - 0.5) * 2 * pz]; const q = Math.hypot(x, z); return [x, h - 0.115 + 0.05 * Math.exp(-((q / 0.2) ** 2)) + 0.008 * Math.sin(q * 90) * (q > 0.24 ? 1 : 0), z]; }, 34, 32, { w: 0.8, d: 0.7, tone: [1.7, 1.66, 1.6] });
    flame(f, [0, h - 0.07, 0], 0.46, { ring: 0.24, wall: 0.33, wide: 0.24, power: 15, reach: 11, up: 0.6, out: 0.1 });
    // the pot hook: bamboo from the roof, a carved fish across it, an iron rod and the kettle
    f.tube('ochre', [[0, 1.2, 0], [0, 1.7, 0], [0, roof + 0.05, 0]], 0.027, 10, { tone: [0.62, 0.46, 0.26] });
    for (let y = 1.4; y < roof; y += 0.31) f.tube('ochre', [[0, y, 0], [0, y + 0.012, 0]], 0.031, 10, { tone: [0.5, 0.36, 0.2] });
    f.tube('iron', [[0.012, 1.5, 0.034], [0.012, 0.9, 0.034], [0.012, 0.84, 0.03], [0, 0.81, 0], [-0.02, 0.83, 0]], 0.009, 7, { tone: 1.3 });
    f.within([0.02, 1.16, 0.036], [0, 0, -0.16], () => {
      f.stone('dark', [0, 0, 0], [0.34, 0.1, 0.05], FLAT, { round: 0.95, rough: 0.02, n: 6, tone: 1.6 });
      f.slab('dark', [[0.15, 0], [0.25, 0.07], [0.225, 0], [0.25, -0.07]].reverse(), 0.02, { tone: 1.6 });
      f.slab('dark', [[-0.04, 0.04], [0.06, 0.04], [0.04, 0.09]], 0.014, { tone: 1.6 });
      f.stone('bone', [-0.12, 0.015, 0.02], [0.014, 0.014, 0.014], FLAT, { round: 1, n: 2 });
    });
    f.within([0, 0.56, 0], [0, 0.5, 0], () => kettle(f, 1.02));
    // a rack under the roof where things dry in the smoke
    const ry = Math.min(2.02, roof - 0.35);
    for (const k of [-1, 0, 1]) f.plank('dark', [-0.52, ry, k * 0.3], [0.52, ry, k * 0.3], 0.05, 0.05, { ...front, tone: 1.4 });
    for (let i = 0; i < 6; i++) if (Math.abs(-0.5 + i * 0.2) > 0.05) f.plank('dark', [-0.5 + i * 0.2, ry + 0.045, -0.36], [-0.5 + i * 0.2, ry + 0.045, 0.36], 0.04, 0.035, { tone: 1.4 });
    for (const a of [-0.5, 0.5]) for (const b of [-0.3, 0.3]) f.tube('ochre', [[a, ry, b], [a, roof + 0.05, b]], 0.007, 5, { tone: 0.6 });
    for (let i = 0; i < 5; i++) { const x = -0.42 + i * 0.21; f.tube('ochre', [[x, ry, 0.3], [x, ry - 0.09, 0.3]], 0.003, 4, { tone: 0.6 }); for (let j = 0; j < 3; j++) f.stone('ochre', [x + jit(0.01), ry - 0.12 - j * 0.06, 0.3], [0.055, 0.052, 0.055], FLAT, { round: 0.9, rough: 0.06, n: 3, tone: [1.5, 0.55, 0.16] }); }
    // fish on skewers leaning to the fire
    for (const a of [0.5, 1.05, 2.1, 2.65]) f.within([0.27 * Math.cos(a), h - 0.1, 0.27 * Math.sin(a) * 0.98], [0, -a + T, 0], () => f.within(FLAT, [-0.3, 0, 0], () => {
      f.tube('wood', [[0, 0, 0], [0, 0.32, 0]], 0.0045, 5, { tone: 1.4 });
      f.stone('steel', [0, 0.18, 0], [0.034, 0.17, 0.052], [0, 0, 0.05], { round: 0.95, rough: 0.02, n: 4, tone: [1.5, 1.2, 0.85] });
      f.slab('steel', [[-0.022, 0.07], [0, 0.1], [0.022, 0.07], [0, 0.085]].reverse(), 0.006, { tone: [1.3, 1, 0.7] });
    }));
    // tea things at one end, tongs and a rake at the other, a dark board on the wall behind
    f.within([0.78, h, 0.1], [0, 0.2, 0], () => {
      f.block('red', [0, 0.012, 0], [0.32, 0.022, 0.4], FLAT, { bevel: 0.008, tone: LACQUER.map((c) => c * 1.6) });
      f.tube('china', [0, 0.02, 0.07, 0.1, 0.112].map((y) => [-0.04, 0.024 + y, -0.08]), [0.04, 0.062, 0.07, 0.045, 0.012], 14, { tone: [1.1, 0.7, 0.5] });
      f.tube('china', [[0.02, 0.07, -0.08], [0.07, 0.1, -0.08], [0.085, 0.125, -0.08]], [0.018, 0.012, 0.009], 7, { tone: [1.1, 0.7, 0.5] });
      cup(f, 0.05, 0.024, 0.08); cup(f, -0.06, 0.024, 0.11, [1.2, 0.8, 0.5]);
    });
    for (const k of [0, 0.022]) f.tube('iron', [[-0.62, h + 0.012, 0.3 - k], [-0.95, h + 0.012, 0.32 + k]], 0.005, 5, { tone: 1.6 });
    f.stone('cloth', [-0.8, h + 0.045, -0.1], [0.42, 0.09, 0.4], [0, 0.1, 0], { round: 0.5, rough: 0.03, n: 5, tone: [0.2, 0.26, 0.42] });
    for (let i = 0; i < 12; i++) f.plank('dark', [-W / 2 + ((i + 0.5) * W) / 12, h - 0.02, -D / 2 + 0.014], [-W / 2 + ((i + 0.5) * W) / 12, 1.34, -D / 2 + 0.014], W / 12 - 0.003, 0.02, { ...front, tone: 0.9 + 0.4 * r() });
    f.plank('dark', [-W / 2, 1.37, -D / 2 + 0.09], [W / 2, 1.37, -D / 2 + 0.09], 0.2, 0.032, { tone: 1.6, seg: 4 });
    lone(f, [-0.72, 1.386, -D / 2 + 0.1], 0.14, { power: 0 });
    daruma(f, [-0.4, 1.386, -D / 2 + 0.1], 0.9, 0.2);
    for (const [x, c] of [[0.3, [0.7, 0.9, 1]], [0.42, [1.2, 0.8, 0.5]], [0.56, [0.6, 0.8, 0.7]]]) cup(f, x, 1.386, -D / 2 + 0.1, c);
    f.tube('china', [0, 0.03, 0.14, 0.2, 0.25].map((y) => [0.78, 1.386 + y, -D / 2 + 0.1]), [0.045, 0.055, 0.05, 0.018, 0.022], 12, { tone: [1.4, 1.3, 1.1] });
  },
  // a futon laid out on the floor, its quilt turned back; bare: only what you lie on, half rolled
  bed(f, { cloth = [0.3, 0.4, 0.6], bare, quilt }) {
    futon(f, 0, cloth, bare, quilt);
  },
  double(f, { cloth = [0.3, 0.4, 0.6], bare, quilt }) {
    futon(f, -0.42, cloth, bare, quilt, 0.8);
    futon(f, 0.42, tint(cloth.slice().reverse(), 0.9), bare, quilt, 0.8);
  },
  // a low tansu, a folded blanket and a daruma on it
  chest(f) {
    drawers(f, 0.92, 0.56, 0.44, [2, 1, 1]);
    f.within([0.2, 0.56, -0.01], [0, 0.08, 0], () => { for (let i = 0; i < 3; i++) f.block('cloth', [0, 0.026 + i * 0.05, 0], [0.42 - i * 0.01, 0.052, 0.34], [0, f.jit(0.04), 0], { bevel: 0.022, tone: [[0.44, 0.24, 0.2], [0.9, 0.86, 0.74], [0.24, 0.32, 0.44]][i] }); });
    daruma(f, [-0.28, 0.56, 0.03], 1.1, 0.25);
  },
  // a seat without legs on a cushion, a rest for the arm beside it, a short coat over its back
  armchair(f, { cloth }) {
    cushion(f, 0, 0.12, 0, tint(cloth, 1.15), 0.03);
    f.block('wood', [0, 0.018, 0.05], [0.56, 0.026, 0.62], FLAT, { bevel: 0.008, tone: 0.9 });
    f.within([0, 0.03, -0.24], [-0.24, 0, 0], () => {
      f.block('wood', [0, 0.29, -0.03], [0.46, 0.56, 0.022], FLAT, { bevel: 0.01, tone: 0.9 });
      f.block('cloth', [0, 0.32, 0.018], [0.4, 0.46, 0.07], FLAT, { bevel: 0.032, wear: 0.01, tone: cloth });
      f.sheet('cloth', (u, v) => { const s = v * 0.9; const [y, z] = s < 0.3 ? [0.3 + s, -0.05] : s < 0.42 ? [0.6 + 0.012 * Math.sin(((s - 0.3) / 0.12) * Math.PI), -0.05 + (s - 0.3) * 0.95] : [0.6 - (s - 0.42), 0.068]; return [-0.25 + 0.5 * u + 0.012 * Math.sin(v * 9), y + 0.006, z + 0.01 * Math.sin(u * 17 + v * 5)]; }, 14, 22, { w: 0.5, d: 0.9, tone: [0.16, 0.2, 0.34], shade: (u, v) => (Math.abs(u - 0.5) > 0.4 ? 1.8 : 0.9 + 0.2 * Math.sin(v * 20)) });
    });
    f.within([0.42, 0, 0.1], FLAT, () => {
      f.block('red', [0, 0.012, 0], [0.13, 0.022, 0.36], FLAT, { bevel: 0.006, tone: LACQUER.map((c) => c * 1.5) });
      for (const k of [-0.12, 0.12]) f.plank('red', [0, 0.02, k], [0, 0.24, k], 0.07, 0.03, { n: [0, 0, 1], tone: LACQUER.map((c) => c * 1.5) });
      f.stone('cloth', [0, 0.27, 0], [0.15, 0.08, 0.44], FLAT, { round: 0.75, rough: 0.02, n: 5, tone: tint(cloth, 1.2) });
    });
  },
  zabuton(f, { cloth = [0.3, 0.16, 0.34] }) {
    cushion(f, 0, 0, 0, cloth);
  },
  // the heated table under its quilt: tea, a bowl of tangerines, cards, a lit candle; one that was thrown over has lost all that
  table(f, { fall, lone } = {}) {
    const { r, jit } = f;
    const [w, d, top] = [0.98, 0.74, 0.37];
    const wood = [0.8, 0.5, 0.32];
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('wood', [a * (w / 2 - 0.09), 0, b * (d / 2 - 0.09)], [a * (w / 2 - 0.09), top - 0.03, b * (d / 2 - 0.09)], 0.055, 0.055, { n: [0, 0, 1], tone: 0.8 });
    for (const k of [-1, 1]) f.plank('wood', [-w / 2 + 0.1, top - 0.07, k * (d / 2 - 0.09)], [w / 2 - 0.1, top - 0.07, k * (d / 2 - 0.09)], 0.06, 0.024, { ...front, tone: 0.8 });
    f.block('wood', [0, top - 0.012, 0], [w, 0.03, d], FLAT, { bevel: 0.012, tone: wood });
    if (fall) return;
    // the quilt hangs from under the top out over the mats
    const [cols, rows] = [44, 9];
    f.sheet('cloth', (u, v) => {
      const a = u * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const q = 1 / Math.max(Math.abs(c), Math.abs(s));
      const out = v < 0.12 ? -0.02 : 0.2 * ((v - 0.12) / 0.88) ** 1.5 + 0.02 * Math.sin(a * 9) * v;
      const cut = 1 - 0.24 * (1 - Math.min(1, Math.abs(Math.abs(c) - Math.abs(s)) * 2.6)) * v;
      return [c * q * cut * (w / 2 + out), Math.max(0.012, (top - 0.03) * (1 - v ** 0.8) + 0.012), s * q * cut * (d / 2 + out)];
    }, cols, rows, { w: 3.6, d: 0.5, loop: true, flip: true, tone: [0.56, 0.16, 0.14], shade: (u, v) => ((Math.floor(u * 22) + Math.floor(v * 4)) % 2 ? 0.8 : 1.1) * (v > 0.9 ? 1.5 : 1) });
    for (const [x, z] of [[-0.34, 0.18], [0.3, -0.2]]) { cup(f, x, top + 0.004, z); f.tube('wood', [[x - 0.07, top + 0.004, z], [x - 0.07, top + 0.007, z]], 0.001, 4); }
    f.within([0.24, top + 0.003, 0.12], FLAT, () => {
      f.tube('dark', [[0, 0, 0], [0, 0.012, 0], [0, 0.05, 0]], [0.05, 0.09, 0.115], 18, { tone: 1.5, capTone: 0.5 });
      for (let i = 0; i < 6; i++) f.stone('ochre', [0.05 * Math.cos(i * 1.26) * (i < 5 ? 1 : 0), i < 5 ? 0.062 : 0.1, 0.05 * Math.sin(i * 1.26) * (i < 5 ? 1 : 0)], [0.056, 0.048, 0.056], FLAT, { round: 1, n: 3, tone: [2.1, 0.95, 0.22] });
    });
    f.within([-0.12, top + 0.003, -0.17], [0, 0.4, 0], () => { f.tube('china', [0, 0.018, 0.06, 0.085, 0.096].map((y) => [0, y, 0]), [0.035, 0.055, 0.06, 0.04, 0.01], 14, { tone: [0.9, 1.1, 1.0] }); f.tube('china', [[0.05, 0.05, 0], [0.09, 0.075, 0], [0.1, 0.095, 0]], [0.015, 0.01, 0.008], 6, { tone: [0.9, 1.1, 1.0] }); });
    for (let i = 0; i < 8; i++) f.block('paint', [0.02 + jit(0.12), top + 0.005 + i * 0.0011, 0.2 + jit(0.07)], [0.038, 0.001, 0.06], [0, r() * 3, 0], { bevel: 0.0003, tone: i % 3 ? [0.7, 0.2, 0.16] : [1.1, 1.05, 0.9] });
    lone(f, [-0.06, top + 0.003, 0.02], 0.12, { power: 3.4, reach: 7 });
  },
  // a clock with a pendulum on the wall over a narrow chest
  clock(f) {
    drawers(f, 0.5, 0.8, 0.32, [1, 1, 1, 1]);
    f.tube('china', [0, 0.05, 0.13, 0.19, 0.2].map((y) => [0.1, 0.8 + y, 0]), [0.04, 0.065, 0.055, 0.025, 0.03], 14, { tone: [0.6, 0.85, 1.2] });
    f.within([0, 1.62, -0.11], FLAT, () => {
      const oct = (s, y = 0) => Array.from({ length: 8 }, (_, i) => [s * Math.cos(((i + 0.5) / 8) * TAU), y + s * Math.sin(((i + 0.5) / 8) * TAU)]);
      f.slab('dark', oct(0.2, 0.1), 0.1, { tone: 1.7 });
      f.slab('dark', [[-0.12, -0.36], [0.12, -0.36], [0.12, 0], [-0.12, 0]], 0.09, { tone: 1.5 });
      f.within([0, 0.1, 0.056], FLAT, () => {
        f.tube('paint', [[0, 0, 0], [0, 0, 0.008]], 0.145, 26, { tone: 1.1, capTone: 1.05 });
        f.tube('brass', Array.from({ length: 27 }, (_, i) => [0.15 * Math.cos((i / 26) * TAU), 0.15 * Math.sin((i / 26) * TAU), 0.006]), 0.008, 6, { cap: false });
        for (let i = 0; i < 12; i++) f.plank('void', [0.115 * Math.cos((i / 12) * TAU), 0.115 * Math.sin((i / 12) * TAU), 0.0095], [0.135 * Math.cos((i / 12) * TAU), 0.135 * Math.sin((i / 12) * TAU), 0.0095], i % 3 ? 0.006 : 0.012, 0.001, { n: [0, 0, 1], bevel: 0.0002 });
        for (const [t, l] of [[0.5, 0.11], [2.4, 0.075]]) f.plank('void', [0, 0, 0.013], [l * Math.cos(t), l * Math.sin(t), 0.013], 0.011, 0.004, { n: [0, 0, 1], bevel: 0.001 });
      });
      f.block('void', [0, -0.2, 0.0475], [0.17, 0.26, 0.004], FLAT, { bevel: 0.001 });
      f.tube('brass', [[0, -0.09, 0.053], [0.02, -0.25, 0.053]], 0.004, 5);
      f.tube('brass', [[0.02, -0.26, 0.05], [0.02, -0.26, 0.058]], 0.035, 16, { tone: 1.3 });
    });
  },
  butsudan,
};
// one futon at x: a mattress, a quilt and a pillow
function futon(f, x, cloth, bare, quilt, w = 1) {
  f.within([x, 0, 0], FLAT, () => {
    f.block('cloth', [0, 0.055, bare ? 0.15 : 0], [w, 0.1, bare ? 1.65 : 1.98], [0, bare ? 0.03 : 0, 0], { bevel: 0.045, wear: 0.012, tone: [1.12, 1.1, 1.02] });
    if (bare) {
      f.within([0, 0.17, -0.72], [0, 0.04, 0], () => f.tube('cloth', [[-w / 2, 0, 0], [0, 0.006, 0.01], [w / 2, 0, 0]], [0.13, 0.14, 0.13], 14, { rough: 0.05, tone: cloth }));
      return;
    }
    quilt(f, w * 0.97, 1.96, 0.1, cloth, { drop: 0.09, from: 0.24 });
    f.block('cloth', [0, 0.17, -0.44], [w * 1.0, 0.045, 0.2], [0.05, 0, 0], { bevel: 0.02, wear: 0.01, tone: [1.25, 1.22, 1.12] });
    pillow(f, 0, 0.16, -0.78);
  });
}
// a paper lamp on a frame of dark wood, its foot at the origin; no: the lamp it is
export function paperLantern(f, no, k = 1) {
  f.block('dark', [0, 0.02 * k, 0], [0.24 * k, 0.035 * k, 0.24 * k], FLAT, { bevel: 0.006, tone: 1.5 });
  f.block(`glow:sodium${no}`, [0, 0.24 * k, 0], [0.17 * k, 0.36 * k, 0.17 * k], FLAT, { bevel: 0.004 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('dark', [a * 0.094 * k, 0.03 * k, b * 0.094 * k], [a * 0.094 * k, 0.45 * k, b * 0.094 * k], 0.016 * k, 0.016 * k, { n: [0, 0, 1], tone: 1.4 });
  for (const y of [0.06, 0.24, 0.42]) for (const s of [-1, 1]) { f.plank('dark', [-0.09 * k, y * k, s * 0.092 * k], [0.09 * k, y * k, s * 0.092 * k], 0.01 * k, 0.012 * k, { n: [0, 0, 1], tone: 1.4 }); f.plank('dark', [s * 0.092 * k, y * k, -0.09 * k], [s * 0.092 * k, y * k, 0.09 * k], 0.01 * k, 0.012 * k, { n: [1, 0, 0], tone: 1.4 }); }
  f.tube('dark', [[-0.09 * k, 0.45 * k, 0], [-0.05 * k, 0.53 * k, 0], [0.05 * k, 0.53 * k, 0], [0.09 * k, 0.45 * k, 0]], 0.007 * k, 6, { tone: 1.6 });
}
// a kitchen along a wall: a steel top with its sink, two gas rings, a rice pot, white tiles behind
export function galley(f, goods) {
  const { jit } = f;
  const W = 3.4;
  f.block('dark', [0, 0.4, -0.05], [W, 0.74, 0.5], FLAT, { bevel: 0.004, tone: 0.5 });
  for (let i = 0; i < 6; i++) {
    const [x, ajar] = [-W / 2 + ((i + 0.5) * W) / 6, [0, 0, 0.7, 0, 0, 0][i]];
    f.within([x - W / 12 + 0.01, 0.44, 0.21], [0, -ajar, 0], () => { f.block('paint', [W / 12 - 0.01, 0, 0], [W / 6 - 0.02, 0.62, 0.024], FLAT, { bevel: 0.006, tone: [1.06, 0.98, 0.78] }); f.block('steel', [W / 6 - 0.07, 0.24, 0.016], [0.07, 0.016, 0.02], FLAT, { bevel: 0.004, tone: 1.8 }); });
  }
  f.block('dark', [0, 0.05, 0.12], [W, 0.1, 0.12], FLAT, { bevel: 0.004, tone: 0.4 });
  f.block('brushed', [0, 0.815, 0], [W + 0.04, 0.05, 0.64], FLAT, { bevel: 0.012, tone: 0.8 });
  f.block('brushed', [0, 0.87, -0.3], [W + 0.04, 0.07, 0.03], FLAT, { bevel: 0.006, tone: 0.8 });
  // the sink and its tap
  f.block('void', [0.5, 0.8385, 0.02], [0.62, 0.006, 0.4], FLAT, { bevel: 0.002, tone: 3 });
  f.tube('brushed', Array.from({ length: 5 }, (_, i) => [[0.18, -0.19], [0.82, -0.19], [0.82, 0.23], [0.18, 0.23], [0.18, -0.19]][i]).map(([a, b]) => [a, 0.842, b]), 0.012, 6, { cap: false, tone: 0.9 });
  f.tube('brushed', [[0.5, 0.84, -0.24], [0.5, 1.08, -0.24], [0.5, 1.12, -0.18], [0.5, 1.04, -0.08]], 0.014, 8, { tone: 0.9 });
  for (const k of [-1, 1]) f.stone('brushed', [0.5 + k * 0.08, 0.9, -0.24], [0.05, 0.03, 0.05], FLAT, { round: 0.8, n: 3 });
  // two rings on their own plate, a pan on one
  f.within([-0.95, 0.84, 0.02], FLAT, () => {
    f.block('steel', [0, 0.04, 0], [0.64, 0.08, 0.42], FLAT, { bevel: 0.012, tone: 1.2 });
    for (const k of [-1, 1]) { f.tube('iron', [[k * 0.16, 0.08, -0.02], [k * 0.16, 0.095, -0.02]], [0.06, 0.05], 16, { tone: 1.2 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; f.plank('iron', [k * 0.16 + 0.05 * Math.cos(a), 0.108, -0.02 + 0.05 * Math.sin(a)], [k * 0.16 + 0.12 * Math.cos(a), 0.108, -0.02 + 0.12 * Math.sin(a)], 0.012, 0.014, {}); } f.tube('rubber', [[k * 0.16, 0.04, 0.21], [k * 0.16, 0.04, 0.235]], 0.024, 12, { tone: 1.4 }); }
    f.within([0.16, 0.115, -0.02], [0, 0.4, 0], () => { f.tube('brushed', [0, 0.01, 0.1, 0.11].map((y) => [0, y, 0]), [0.09, 0.1, 0.11, 0.112], 18, { tone: 0.8, capTone: 0.3 }); f.tube('brushed', [[0, 0.112, 0], [0, 0.125, 0], [0, 0.15, 0]], [0.11, 0.06, 0.012], 16, { tone: 0.9 }); f.tube('wood', [[0.11, 0.09, 0], [0.26, 0.11, 0]], 0.012, 7, { tone: 0.8 }); });
    f.within([-0.16, 0.115, -0.02], FLAT, () => kettle(f, 0.95));
  });
  // the rice pot, bowls upside down in a rack, bottles
  f.within([-0.35, 0.84, -0.04], FLAT, () => { f.tube('leafplastic', [0, 0.02, 0.16, 0.2].map((y) => [0, y, 0]), [0.12, 0.13, 0.135, 0.13], 20, { tone: [1.05, 1, 0.9] }); f.tube('brushed', [0.2, 0.225, 0.25].map((y) => [0, y, 0]), [0.132, 0.09, 0.03], 20, { tone: 0.9 }); f.block('red', [0, 0.06, 0.135], [0.05, 0.04, 0.012], FLAT, { bevel: 0.004, tone: 1.5 }); });
  for (let i = 0; i < 6; i++) f.tube('china', [[1.02 + (i % 3) * 0.13, 0.842, -0.1 + Math.floor(i / 3) * 0.14], [1.02 + (i % 3) * 0.13, 0.87, -0.1 + Math.floor(i / 3) * 0.14], [1.02 + (i % 3) * 0.13, 0.9, -0.1 + Math.floor(i / 3) * 0.14]], [0.058, 0.05, 0.026], 12, { tone: i % 2 ? [2.2, 2.2, 2.1] : [0.8, 1.1, 1.8] });
  for (let i = 0; i < 4; i++) f.tube('china', [0, 0.14, 0.18, 0.25].map((y) => [1.5 + jit(0.02) - (i % 2) * 0.09, 0.842 + y, -0.18 + Math.floor(i / 2) * 0.1]), [0.034, 0.034, 0.014, 0.014], 9, { tone: [[0.5, 0.3, 0.2], [0.4, 0.6, 0.4], [1.5, 1.4, 1.1], [0.3, 0.2, 0.2]][i] });
  // tiles
  f.sheet('china', (u, v) => [(u - 0.5) * W, 0.9 + 0.48 * v, -0.326], 1, 1, { w: W, d: 0.5, flip: true, tone: [2.3, 2.4, 2.3] });
  for (let i = 1; i < 28; i++) f.plank('plaster', [-W / 2 + (i * W) / 28, 0.9, -0.3245], [-W / 2 + (i * W) / 28, 1.38, -0.3245], 0.005, 0.002, { ...front, bevel: 0.0005, tone: 0.7 });
  for (let i = 1; i < 4; i++) f.plank('plaster', [-W / 2, 0.9 + i * 0.12, -0.3245], [W / 2, 0.9 + i * 0.12, -0.3245], 0.005, 0.002, { ...front, bevel: 0.0005, tone: 0.7 });
  for (const [y, full] of [[1.5, 0.9], [1.86, 0.6]]) { f.plank('wood', [-1.64, y, -0.2], [-0.54, y, -0.2], 0.24, 0.03, { tone: 1 }); f.within([-1.09, 0, 0], FLAT, () => goods(f, 1.06, y + 0.016, -0.18, { full })); }
  f.tube('steel', [[0.2, 1.62, -0.28], [1.55, 1.62, -0.28]], 0.009, 7, { tone: 1.7 });
  for (let i = 0; i < 5; i++) { const x = 0.3 + i * 0.26; f.tube('steel', [[x, 1.63, -0.27], [x, 1.56, -0.265]], 0.004, 5, { tone: 1.8 }); f.tube(i % 2 ? 'wood' : 'steel', [[x, 1.57, -0.262], [x, 1.42, -0.262]], 0.008, 6, { tone: 1.5 }); if (i % 2) f.block('wood', [x, 1.38, -0.262], [0.06, 0.1, 0.008], FLAT, { bevel: 0.003, tone: 1.4 }); else f.tube('steel', [[x, 1.36, -0.27], [x, 1.36, -0.25]], [0.05, 0.07 - i * 0.006], 14, { tone: 1.8, capTone: 0.8 }); }
}
