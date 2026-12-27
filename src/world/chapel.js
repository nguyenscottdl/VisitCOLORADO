// The Ridge temple and what stands about it: its yard, the lit spruce, and those who kneel to the thing under the snow

import { temple } from './temple.js';
import { stoneLantern, torii } from './street.js';
import { mast, fence, heap } from './works.js';
import { FENCES } from './fences.js';
import { signed } from './monolith.js';
import { grave } from './graves.js';
import { GRAVES, HEAPS, KNEEL, YULE } from './sites.js';
import { reach } from './firs.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;

export { PORTAL } from './temple.js';

// the sign cut out of a plain stuff, its arrows' tips R metres from its middle, depth thick, one arrow up
export function emblem(f, R, kind = 'brass', { depth = 0.04, tone = 1 } = {}) {
  for (const pts of signed(R)) {
    const area = pts.reduce((s, [x, y], i) => { const [a, b] = pts[(i + 1) % pts.length]; return s + x * b - a * y; }, 0);
    f.slab(kind, area > 0 ? pts : [...pts].reverse(), depth, { tone });
  }
}

// a long plain cloth hung from a rod, frayed at its foot
export function pennant(f, w, l, { tone = [0.62, 0.07, 0.06], sway = 0.03, i = 0, back = 0 } = {}) {
  // the two irons that hold the rod, back metres to the wall
  if (back) for (const k of [-1, 1]) f.tube('iron', [[k * w * 0.42, 0, 0.04], [k * w * 0.42, 0.03, -back]], 0.016, 6);
  f.tube('iron', [[-w / 2 - 0.08, 0, 0.04], [w / 2 + 0.08, 0, 0.04]], 0.022, 7);
  const at = (u, v) => [(u - 0.5) * w * (1 - 0.06 * v), -l * v, 0.05 + sway * Math.sin(u * 9 + i) * (0.3 + v) + 0.02 * Math.sin(v * 5 + i)];
  f.sheet('cloth', at, 14, 30, { w, d: l, tone, skip: (u, v) => v > 0.84 + 0.1 * Math.sin(u * 7 + i * 2) + 0.05 * Math.sin(u * 23 + i) });
}

// one of the faithful on its knees in a hooded robe, facing +z, a little gold in its eyes
export function kneeler(f, { tone = [0.34, 0.05, 0.05], bow = 0.2, eyes = true } = {}) {
  const wide = [[0, 0.4], [0.18, 0.36], [0.5, 0.25], [0.74, 0.25], [0.86, 0.2], [1, 0.08]];
  const at = (v) => { const i = Math.max(1, wide.findIndex(([y]) => y >= v)); const [[a, p], [b, q]] = [wide[i - 1], wide[i]]; return mix(p, q, (v - a) / (b - a)); };
  const lean = (v) => bow * v * v;
  const H = 0.98;
  f.sheet('cloth', (u, v) => {
    const a = u * TAU;
    const q = at(v) * (1 + 0.06 * Math.sin(a * 6 + 2 * v) * (1 - v));
    return [q * Math.sin(a), v * (H + 0.22) - 0.22, q * (1 + 0.1 * (1 - v) * (1 - Math.cos(a))) * Math.cos(a) + lean(v)];
  }, 42, 16, { w: 2, d: 1, tone, flip: true, shade: (u, v) => 0.72 + 0.28 * Math.sin(u * TAU * 6 + 2 * v) });
  // sleeves folded before the breast
  for (const k of [-1, 1]) f.tube('cloth', [[k * 0.23, 0.74, lean(0.75)], [k * 0.27, 0.52, 0.16 + lean(0.6)], [k * 0.07, 0.58, 0.33 + lean(0.6)]], [0.085, 0.1, 0.085], 9, { tone });
  f.stone('steel', [0, 0.6, 0.37 + lean(0.6)], [0.13, 0.15, 0.08], [0.5, 0, 0], { round: 0.6, n: 3, tone: 0.8 });
  // the hood, and nothing in it but the dark
  f.within([0, H + 0.02, bow + 0.03], [0.32, 0, 0], () => {
    f.sheet('cloth', (u, v) => {
      const a = mix(-2.35, 2.35, u) + Math.PI;
      const b = mix(-0.75, 1.5, v);
      const q = 0.165 * Math.cos(b * 0.96);
      return [q * Math.sin(a), 0.03 + 0.2 * Math.sin(b), q * 1.12 * Math.cos(a) + (v > 0.6 ? 0.1 * (v - 0.6) : 0)];
    }, 20, 12, { w: 0.8, d: 0.5, tone, flip: true });
    // and its lining, sewn to it along the edge
    f.sheet('cloth', (u, v) => {
      const a = mix(-2.35, 2.35, u) + Math.PI;
      const b = mix(-0.75, 1.5, v);
      const off = Math.min(1, 14 * Math.min(u, 1 - u, v, 1 - v));
      const q = (0.165 - 0.007 * off) * Math.cos(b * 0.96);
      return [q * Math.sin(a), 0.03 + (0.2 - 0.007 * off) * Math.sin(b), q * 1.12 * Math.cos(a) + (v > 0.6 ? 0.1 * (v - 0.6) : 0)];
    }, 20, 12, { w: 0.8, d: 0.5, tone: Array.isArray(tone) ? tone.map((v) => v * 0.45) : tone * 0.45 });
    f.stone('void', [0, 0.02, 0.0], [0.22, 0.3, 0.2], [0, 0, 0], { round: 1, n: 4 });
    if (eyes) for (const k of [-1, 1]) f.stone('glow:gold', [k * 0.04, 0.03, 0.1], [0.018, 0.012, 0.012], [0, 0, 0], { round: 1, rough: 0, n: 2 });
  });

}

// a short candle run down on itself, its flame a bead of light
export function taper(f, [x, y, z], h) {
  f.tube('bone', [[x, y - 0.01, z], [x, y + h * 0.4, z], [x, y + h, z]], [0.045, 0.028, 0.024], 7, { tone: 1.1 });
  f.stone('glow:candle', [x, y + h + 0.035, z], [0.022, 0.06, 0.022], [0, 0, 0], { round: 1, rough: 0, n: 2 });
}


// what hangs on a spruce h high with its trunk at the origin: strings of lights thrown over its branches, their bulbs, and ornaments of all sorts
export function garland(r, h) {
  const jit = (k) => (r() * 2 - 1) * k;
  const wide = (y, a = 0) => h * reach(y / h, a);
  // a spot on its boughs, out metres clear of them
  const at = (y, a, out = 0.03) => { const q = Math.max(0.12, wide(y, a)) + out; return [q * Math.cos(a), y, q * Math.sin(a)]; };
  const strings = [];
  const N = 15;
  for (let k = 0; k < N; k++) {
    // each caught on a branch here and there, sagging between them, up one time and down the next
    const mid = h * (0.07 + 0.86 * (1 - Math.sqrt(1 - (k + 0.5 + jit(0.45)) / N)));
    const way = r() < 0.5 ? -1 : 1;
    let [y, a, left] = [mid + jit(0.8), r() * TAU, 8 + 9 * r()];
    const pts = [at(y, a)];
    while (left > 0) {
      const step = 0.7 + 1.7 * r() ** 1.5;
      const [y0, a0] = [y, a];
      a += (way * step) / Math.max(0.35, wide(y, a));
      y = Math.min(h * 0.93, Math.max(1.1, y + 0.3 * (mid - y) + jit(0.75)));
      const dip = Math.min(y - 0.7, step * (0.08 + 0.34 * r()));
      const n = Math.max(3, Math.round(step / 0.34));
      for (let i = 1; i <= n; i++) {
        const u = i / n;
        pts.push(at(Math.max(0.7, mix(y0, y, u) - 4 * u * (1 - u) * dip), mix(a0, a, u), 0.02 + 0.07 * r()));
      }
      left -= step;
    }
    // some have come down at the end
    if (r() < 0.4) for (let i = 1, l = 0.7 + 1.2 * r(); i <= 5; i++) pts.push(at(Math.max(0.7, y - (l * i) / 5), a + jit(0.03), 0.05));
    strings.push(pts);
  }
  const COLOURS = ['fairyred', 'fairygold', 'fairygreen', 'fairygold', 'fairyblue', 'fairyred'];
  const bulbs = strings.flatMap((pts) => pts.filter(() => r() > 0.13).map((p) => ({ at: [p[0] + jit(0.04), p[1] - 0.05 - 0.05 * r(), p[2] + jit(0.04)], colour: COLOURS[Math.floor(r() * 6)], size: 0.055 + 0.05 * r(), lean: [jit(0.9), r() * 3, jit(0.9)] })));
  const SORTS = [['red', 1.6], ['red', 1.1], ['brass', 1.5], ['steel', 2.2], ['paint', [0.12, 0.26, 0.5]], ['paint', [0.12, 0.34, 0.2]]];
  const hung = [];
  while (hung.length < 105) {
    // one alone, or two or three off the same branch
    const [y, a] = [h * (0.07 + 0.85 * (1 - Math.sqrt(1 - r()))), r() * TAU];
    for (let n = r() < 0.3 ? 2 + Math.floor(2 * r()) : 1; n > 0; n--) {
      const [kind, tone] = SORTS[Math.floor(r() * SORTS.length)];
      const size = 0.1 + 0.19 * r() ** 1.6;
      const cord = 0.06 + 0.22 * r();
      const top = at(Math.max(1.1, y + jit(0.3)), a + jit(0.45) / Math.max(0.3, wide(y, a)), 0.02 + 0.06 * r());
      hung.push({ kind, tone, size, top, at: [top[0], top[1] - cord - size / 2, top[2]], shape: ['ball', 'ball', 'drop', 'spire', 'bell'][Math.floor(r() * 5)], lean: [jit(0.25), r() * 3, jit(0.25)] });
    }
  }
  return { wide, strings, bulbs, hung };
}

// the lights thrown over the great spruce by the chapel, and the sign at its top, all dark until night
function yule(f) {
  const [x, z, h] = YULE;
  const { jit } = f;
  const wide = (t) => h * 0.18 * ((1 - t) * 0.98 + 0.05);
  const at = (t, a) => { const q = wide(t); return [x + q * Math.cos(a), h * (0.045 + 0.9 * t), z + q * Math.sin(a)]; };
  f.within([x, 0, z], [0, 0, 0], () => {
    const { strings, bulbs, hung } = garland(f.r, h);
    for (const pts of strings) f.tube('iron', pts, 0.007, 4, { cap: false });
    for (const { at: p, colour, size: s, lean } of bulbs) f.stone(`glow:${colour}`, p, [s, 1.5 * s, s], lean, { round: 1, rough: 0, n: 2 });
    for (const { kind, tone, size: s, top, at: p, shape, lean } of hung) {
      f.tube('iron', [top, [p[0], p[1] + s * 0.4, p[2]]], 0.004, 4, { cap: false });
      if (shape === 'ball') f.stone(kind, p, [s, s, s], lean, { round: 1, rough: 0, n: 3, tone });
      else f.within(p, lean, () => {
        const line = { drop: [[0.55, 0.02], [0.3, 0.16], [0, 0.4], [-0.25, 0.38], [-0.45, 0.02]], spire: [[0.6, 0.02], [0.35, 0.2], [0.1, 0.26], [-0.2, 0.12], [-1.1, 0.01]], bell: [[0.5, 0.06], [0.4, 0.22], [0, 0.3], [-0.3, 0.48], [-0.36, 0.42]] }[shape];
        f.tube(kind, line.map(([y]) => [0, y * s, 0]), line.map(([, q]) => q * s), 10, { tone });
      });
    }
  });
  // a plain star on top
  const star = (R) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; const q = i % 2 ? R * 0.42 : R; return [-q * Math.sin(a), q * Math.cos(a)]; });
  for (const a of [0, Math.PI / 2]) f.within([x, h + 0.55, z], [0, a, 0], () => (f.slab('brass', star(0.7), 0.05, { tone: 1.3 }), f.slab('glow:fairygold', star(0.6), 0.07)));
  f.tube('iron', [[x, h - 0.7, z], [x, h + 0.6, z]], 0.03, 6);
  for (const [t, a] of [[0.12, 1.2], [0.3, 3.4], [0.12, 5.2]]) { const p = at(t, a); f.mark('light', [mix(x, p[0], 1.35), p[1], mix(z, p[2], 1.35)], { colour: 'fairygold', power: 24, reach: 18, night: true }); }
  // boxes under it, tied with cord, and snowed on for years
  for (const [dx, dz, s, tone] of [[2.4, 2.2, 0.62, [0.7, 0.1, 0.09]], [1.7, 3.1, 0.44, [0.16, 0.36, 0.24]], [3.2, 1.2, 0.5, [0.66, 0.5, 0.2]], [-1.9, 3.0, 0.56, [0.6, 0.12, 0.1]], [-2.7, 2.2, 0.4, [0.2, 0.3, 0.42]]]) f.within([x + dx, s * 0.32, z + dz], [0, dx * 2, jit(0.06)], () => {
    f.block('paint', [0, 0, 0], [s, s * 0.8, s], [0, 0, 0], { bevel: 0.015, tone });
    for (const a of [0, Math.PI / 2]) f.within([0, 0, 0], [0, a, 0], () => f.block('brass', [0, 0, 0], [0.05, s * 0.8 + 0.02, s + 0.02], [0, 0, 0], { bevel: 0.004, tone: 1.2 }));
  });
}

// the whole of it, its front toward +z; g is the ground under it
export function church(f, g = () => 0) {
  temple(f, { pennant, taper });
  // the faithful, on their knees either side of the path, candles stuck in the snow before them
  KNEEL.forEach(([x, z, turn], i) => f.within([x, g(x, z), z], [0, turn, 0], () => {
    kneeler(f, { bow: 0.16 + 0.05 * (i % 3), tone: i % 2 ? [0.3, 0.045, 0.045] : [0.09, 0.085, 0.09] });
    for (const [a, b, h] of [[-0.24, 0.72, 0.16], [0.05, 0.8, 0.24], [0.27, 0.7, 0.12]]) taper(f, [a, 0, b], h);
  }));
  yule(f);
  GRAVES.forEach(([x, z, t], i) => f.within([x, g(x, z), z], [0, t, 0], () => grave(f, ['pillar', 'jizo', 'pillar', 'lantern', 'pillar', 'round', 'pillar', 'jizo'][i], 1.05, true)));
  for (const q of FENCES.chapel) fence(f, ...q);
  torii(f, 0, 22, 0, { w: 5, h: 4.3, name: '霊山' });
  for (const k of [-1, 1]) stoneLantern(f, [k * 3.1, g(k * 3.1, 20.4), 20.4], 0, { lit: true });
  mast(f, 5, 17, -0.6, 'crooked', { h: 5 });
  for (const [x, z, s] of HEAPS.chapel) heap(f, [x, z], s, g);
}
