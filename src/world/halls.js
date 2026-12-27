// The board church and the lantern-lit row

import { STATES } from './forge.js';
import { dab, drift, mast, fence, cabin, signboard, firewood, tubes } from './works.js';
import { FENCES } from './fences.js';
import { PANES } from './fronts.js';
import { ROW, BONFIRE, SEATS, HALL, ACROSS, FALLEN, WOODS, PARKED, FIRS_OUT, SITES } from './sites.js';
import { litFir, woodshed } from './houses.js';
import { logPath } from './supplies.js';
import { NAMES } from './kanji.js';
import { lanternLine, paperLamp, plaque } from './street.js';
import { noren } from './yama.js';
import { parked } from './vehicles.js';

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const at0 = (z) => ([x, y]) => [x, y, z];

// the outline of a pointed arch, w wide and h high, from its left foot over the point to its right foot
export function archPts(w, h, n = 7) {
  const s = h - 0.866 * w;
  const left = Array.from({ length: n + 1 }, (_, i) => {
    const a = Math.PI - (i / n) * (Math.PI / 3);
    return [w / 2 + w * Math.cos(a), s + w * Math.sin(a)];
  });
  return [[-w / 2, 0], ...left, ...left.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [w / 2, 0]];
}
// half the width of that arch at height y
export const archHalf = (w, h, y) => {
  const s = h - 0.866 * w;
  if (y < 0 || y > h) return 0;
  return y < s ? w / 2 : Math.sqrt(Math.max(0, w * w - (y - s) ** 2)) - w / 2;
};
// that half width for a course of stones up to s high with its middle at y, so that none of its corners stands in the arch
export const clearHalf = (w, h, y, s) => Math.max(archHalf(w, h, y), y > 0 ? archHalf(w, h, Math.max(0, y - s / 2)) : 0);
export const ring = (rad, n = 24) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);

// a pointed window at p (the middle of its sill) in a wall turned by ry: deep mouldings, tracery, leads and a glowing pane, or louvres
export function lancet(f, p, ry, w, h, { lit = true, kind = 'stone', state = 'normal', colour = 'amber', louvre = false, deep = 0.2, id = 0 } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const wreck = state === 'destroyed';
  f.within(p, [0, ry, 0], () => {
    f.within([0, 0, -0.06], [0, 0, 0], () => f.pane(louvre ? 'dark' : lit ? colour : 'dead', archPts(w, h), 0, [id, 0]));
    const c = 0.14 + 0.05 * w;
    const o = { tone: kind === 'stone' ? 1.12 : 1 };
    f.sweep(kind, archPts(w + c, h + c * 0.7).map(at0(-0.06)), c, deep + 0.06, [0, 0, 1], o);
    f.sweep(kind, archPts(w - 0.03, h - 0.02).map(at0(-0.06)), 0.07, 0.1, [0, 0, 1], o);
    // a hood over the point to throw off the wet
    const hood = archPts(w + c * 2.6, h + c * 1.9);
    f.sweep(kind, hood.slice(1, -1).map(at0(0)), 0.1, deep + 0.07, [0, 0, 1], o);
    const sill = [w + c * 2.6, 0.16, deep * 1.7];
    f.block(kind === 'stone' ? 'stone' : kind, [0, -0.1, deep * 0.5], sill, [0.16, 0, 0], { wear: 0.006, bevel: 0.03 });
    f.mantle([0, -0.02, deep * 0.55], sill[0] - 0.05, sill[2] - 0.04, 0.12 * S.snow, [0.1, 0, 0], { nu: 9, nv: 5, sharp: 3.5, over: 0.02 });
    if (S.snow > 1) f.icicles([-w / 2, -0.2, deep], [w / 2, -0.2, deep], 5, 0.4);
    if (louvre) {
      for (let y = 0.12; y < h - 0.1; y += 0.24) {
        const q = archHalf(w, h, y) - 0.03;
        if (q > 0.08 && r() > S.gone) f.plank('dark', [-q, y, 0.02], [q, y + jit(S.loose), 0.02], 0.2, 0.025, { n: [0, 0.75, 0.66], tone: 1.4 });
      }
      return;
    }
    // tracery: a mullion, two smaller arches and a ring in the head
    const s = h - 0.866 * w;
    if (w > 0.95) {
      f.plank(kind, [0, 0, -0.02], [0, s + w * 0.12, -0.02], 0.09, 0.1, { n: [0, 0, 1], ...o });
      for (const k of [-1, 1]) f.sweep(kind, archPts(w / 2 - 0.02, s + w * 0.36).slice(1, -1).map(([x, y]) => [x + (k * w) / 4, y, -0.05]), 0.06, 0.08, [0, 0, 1], o);
      f.within([0, s + w * 0.5, -0.05], [0, 0, 0], () => f.sweep(kind, ring(w * 0.15, 14).map(at0(0)), 0.05, 0.08, [0, 0, 1], { ...o, closed: true, back: true }));
    } else f.plank(kind, [0, 0, -0.03], [0, h - 0.05, -0.03], 0.05, 0.06, { n: [0, 0, 1], ...o });
    for (let y = 0.38; y < h - 0.15; y += 0.42) {
      const q = archHalf(w, h, y);
      if (q > 0.1 && !(wreck && r() < 0.5)) f.plank('iron', [-q, y, -0.045], [q, y, -0.045], 0.022, 0.02, { n: [0, 0, 1], bevel: 0.003 });
    }
    for (const k of [-1, 1]) f.plank('iron', [(k * w) / 4, 0, -0.045], [(k * w) / 4, s + w * 0.2, -0.045], 0.018, 0.018, { n: [0, 0, 1], bevel: 0.003 });
  });
}

// lays courses over the wall z = 0, x0(y)..x1(y) wide and H high, round its holes [x, half width at y → number, y0, y1]; boards overlap, stones sit in staggered blocks
export function courses(f, kind, H, [x0, x1], holes, { step = 0.19, len = 3.4, state = 'normal', y0 = 0, stones = false, tone = 1, seam = 0.008, vary = 0.14 } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  for (let y = y0, c = 0; y < H - 0.02; c++) {
    const s = stones ? Math.min(step * (0.85 + 0.35 * r()), H - y) : step;
    const m = y + s / 2;
    let runs = [[x0(m), x1(m)]];
    for (const [x, half] of holes) {
      const q = half(m);
      if (q > 0) runs = runs.flatMap(([a, b]) => (x + q <= a || x - q >= b ? [[a, b]] : [[a, x - q], [x + q, b]].filter(([u, v]) => v - u > 0.05)));
    }
    for (const [a, b] of runs) {
      // the mortar behind the stones, just short of their faces
      if (stones && seam > 0) f.block(kind, [(a + b) / 2, m, -0.045], [b - a, s, 0.17], [0, 0, 0], { bevel: 0.002, tone: 0.5 * tone });
      let u = a;
      let first = stones && c % 2 ? 0.5 : 0.35 + 0.65 * r();
      while (u < b - 0.01) {
        let l = len * (0.7 + 0.6 * r()) * first;
        first = 1;
        if (b - u - l < len * 0.25) l = b - u;
        if (r() >= S.gone * 0.35) {
          const e = Math.min(b, u + l);
          if (stones) f.plank(kind, [u + seam, m, 0.02 + jit(0.012 + S.loose * 0.5)], [e - seam, m, 0.02 + jit(0.012 + S.loose * 0.5)], s - 2 * seam, 0.09, { n: [0, 0, 1], face: true, bevel: 0.022, endA: u === a, endB: e >= b - 0.01, tone: tone * (1 + jit(vary)) });
          else f.plank(kind, [u, m + jit(S.loose * 0.4), 0.018], [e - 0.004, m + jit(S.loose), 0.018], s + 0.035, 0.02, { n: [0, 0.11, 1], face: true, bevel: 0.004, snapB: e < b - 0.1 && r() < S.snap * 0.4 ? 0.3 : 0, snapA: 0, tone: tone * (1 + jit(0.09)) });
        }
        u += l;
      }
    }
    y += s;
  }
}

// a pyramid roof of real shingle courses with n sides, r0 wide at its foot
export function steeple(f, r0, h, n, { kind = 'shingle', step = 0.34, flare = 0.25, state = 'normal', tip = 0.02 } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const rad = (y) => (r0 * (1 - y / h) + tip) * (1 + flare * Math.max(0, 1 - y / (h * 0.16)) ** 2);
  f.tube('dark', Array.from({ length: 9 }, (_, i) => [0, (i / 8) ** 1.5 * h, 0]), (t) => rad(t ** 1.5 * h) * 0.965, n, { cap: false });
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU];
    const m = (a + b) / 2;
    const out = [Math.cos(m), 0, -Math.sin(m)];
    for (let y = 0; y < h - 0.2; y += step) {
      const [r1, r2] = [rad(y), rad(Math.min(h, y + step * 1.25))];
      const edge = (q, v, t) => [mix(q * Math.cos(a), q * Math.cos(b), t), v, -mix(q * Math.sin(a), q * Math.sin(b), t)];
      const width = 2 * r1 * Math.sin(Math.PI / n);
      const c = Math.max(1, Math.round(width / 0.34));
      for (let j = 0; j < c; j++) {
        if (r() < S.gone * 0.3) continue;
        const t = (j + 0.5) / c;
        const [p, q] = [edge(r1 * 1.012, y + jit(0.02), t), edge(r2, Math.min(h, y + step * 1.25), t)];
        f.plank(kind, p, q, width / c - 0.012, 0.03, { n: [out[0], (r1 - r2) / step, out[2]], face: true, snapA: 0.03, bevel: 0.006, tone: 1 + jit(0.25) });
      }
    }
    f.tube(kind, [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const q = rad(t * h * 0.99) * 1.01;
      return [q * Math.cos(a), t * h * 0.99, -q * Math.sin(a)];
    }), 0.05, 5, { cap: false, tone: 0.8 });
  }
}

// a big fire of whole logs leaning together over a bed of coals, stones round it, that burns for ever
export function bonfire(f, x, z) {
  const { r, jit } = f;
  f.within([x, 0, z], [0, 0, 0], () => {
    for (let i = 0; i < 17; i++) {
      const t = (i / 17) * Math.PI * 2 + jit(0.08);
      const s = 0.3 + 0.16 * r();
      f.stone('rock', [1.12 * Math.sin(t), 0.06, 1.12 * Math.cos(t)], [s, s * 0.72, s * 0.8], [jit(0.4), t, jit(0.4)], { n: 4, round: 0.55, rough: 0.12 });
    }
    f.mantle([0, 0.02, 0], 2, 2, 0.13, [0, 0, 0], { sharp: 2, tone: [0.13, 0.12, 0.115] });
    // logs burnt through at the top, and the ones laid across the coals
    for (let i = 0; i < 9; i++) {
      const t = (i / 9) * Math.PI * 2 + jit(0.2);
      const h = 1.25 + 0.45 * r();
      const lean = 0.1 + 0.14 * r();
      f.tube('bark', [[0.82 * Math.cos(t), 0.02, 0.82 * Math.sin(t)], [0.45 * Math.cos(t + 0.05), h * 0.5, 0.45 * Math.sin(t + 0.05)], [-lean * Math.cos(t), h, -lean * Math.sin(t)]], [0.105 + 0.03 * r(), 0.1, 0.055], 9, { rough: 0.16, tone: 0.42, capTone: 0.5 });
    }
    for (let i = 0; i < 5; i++) {
      const t = r() * Math.PI;
      f.tube('char', [[-0.7 * Math.cos(t), 0.16 + 0.05 * i, -0.7 * Math.sin(t)], [0.7 * Math.cos(t), 0.14 + 0.05 * i, 0.7 * Math.sin(t)]], 0.09, 8, { rough: 0.2, tone: 1.3 });
    }
    for (let i = 0; i < 26; i++) {
      const [t, d] = [r() * Math.PI * 2, 0.75 * Math.sqrt(r())];
      f.stone('glow:ember', [d * Math.cos(t), 0.1 + 0.12 * (1 - d) * r(), d * Math.sin(t)], [0.14, 0.08, 0.12], [0, r() * 3, 0], { n: 2, rough: 0.25 });
    }
    f.mark('fire', [0, 0.15, 0], { size: 1.7, wild: true });
    f.mark('light', [0, 1.5, 0], { colour: 'ember', power: 46, reach: 30, fire: true });
    f.mark('thaw', [0, 0, 0], { reach: 3.1 });
  });
}

// the porch along the hall's front: posts, a lean-to roof under the eave, a bench, its name
function verandah(f, w, z) {
  const { jit } = f;
  for (let i = 0; i < 7; i++) f.plank('wood', [-w / 2, 0.0, z + 0.32 + i * 0.2], [w / 2, jit(0.006), z + 0.32 + i * 0.2], 0.19, 0.05, { tone: 0.8 * (1 + jit(0.12)), seg: 2 });
  for (const x of [-3.7, -1.3, 1.95, 3.7]) {
    f.plank('dark', [x, -0.3, z + 1.45], [x, 2.14, z + 1.45], 0.15, 0.15, { n: [0, 0, 1], tone: 1.3 });
    f.block('stone', [x, 0, z + 1.45], [0.34, 0.2, 0.34], [0, 0, 0], { bevel: 0.04 });
    for (const k of [-1, 1]) if (Math.abs(x + k * 0.42) < w / 2) f.plank('dark', [x, 1.74, z + 1.45], [x + k * 0.36, 2.12, z + 1.45], 0.07, 0.08, { n: [0, 0, 1], tone: 1.3 });
  }
  f.plank('dark', [-w / 2 - 0.3, 2.2, z + 1.45], [w / 2 + 0.3, 2.2, z + 1.45], 0.17, 0.15, { n: [0, 0, 1], tone: 1.3, seg: 4 });
  for (let i = 0; i < 8; i++) f.plank('dark', [-w / 2 - 0.35, 2.52 - i * 0.035, z + 0.18 + i * 0.2], [w / 2 + 0.35, 2.52 - i * 0.035, z + 0.18 + i * 0.2], 0.215, 0.03, { n: [0, 1, 0.17] });
  f.mantle([0, 2.42, z + 0.9], w + 0.7, 1.55, 0.3, [0.17, 0, 0], { nu: 30, nv: 10, sharp: 5, over: 0.06 });
  f.icicles([-w / 2 - 0.2, 2.26, z + 1.68], [w / 2 + 0.2, 2.26, z + 1.68], 20, 0.45);
  f.plank('wood', [-3.3, 0.46, z + 0.5], [-1.7, 0.46, z + 0.5], 0.36, 0.05, { tone: 0.9 });
  for (const x of [-3.1, -1.9]) f.plank('wood', [x, 0, z + 0.5], [x, 0.44, z + 0.5], 0.3, 0.06, { n: [1, 0, 0], tone: 0.8 });
  f.within([0.33, 2.0, z + 1.57], [0, 0, 0], () => plaque(f, NAMES.hall, 1.9, 0.56, { thick: 0.05, tone: [0.95, 0.8, 0.58] }));
  noren(f, [1.05, 2.1, z + 0.22], 1.2, 0.52, { text: '御休処', tone: [0.36, 0.06, 0.05] });
}

// Lantern Row: small cabins shoulder to shoulder about a bigger hall, two more across the way, coloured bulbs strung from eave to eave
export function lanternRow(f, g = () => 0) {
  const { r, jit } = f;
  const states = ['crooked', 'normal', 'snowed', 'normal', 'snowed'];
  const string = (p, q, sag) => lanternLine(f, p, q, sag, { gap: 1.05, r: 0.13, from: Math.abs(Math.floor(p[0])), burns: true });
  // how high the strings hang along the cabins' eaves
  const EAVE = 2.25 + 1.65 + 0.14 - ((3.9 / 2 + 0.62) / Math.cos(Math.atan2(1.65, 1.95))) * Math.sin(Math.atan2(1.65, 1.95)) - 0.12;
  for (const [x, z, t, state] of ACROSS) cabin(f, x, z, t, state, { w: 4.4, d: 3.9, h: 2.25, rise: 1.65, door: -1, paint: 0.8, rest: FALLEN.row[3] });
  for (const [x, z, t, n] of WOODS.row) woodshed(f, x, z, t, n, 5, g);
  for (const fir of FIRS_OUT.row) litFir(f, SITES.find((s) => s.id === 'row').yaw, fir, g);
  for (const [type, x, z, t, look] of PARKED.row) parked(f, type, x, z, t, g, look);
  logPath(f, [[0, 21], [0.2, 13.5], [0, 6.2]], 1.3, g);
  for (const [i, end] of [[0, [-3.6, 3.4]], [1, [-2.9, 1]], [3, [3.4, 1.2]], [4, [3.6, 3.6]]]) {
    const [x, z, t] = ROW[i];
    logPath(f, [[x + 1.1 * Math.cos(t) + 2.9 * Math.sin(t), z - 1.1 * Math.sin(t) + 2.9 * Math.cos(t)], end], 1.05, g);
  }
  ROW.forEach(([x, z, t], i) => {
    if (i === 2) {
      cabin(f, x, z, t, 'normal', { ...HALL, door: 3, paint: 0.72, panes: PANES.hall, flue: false });
      f.within([x, 0, z], [0, t, 0], () => {
        verandah(f, HALL.w, HALL.d / 2);
        for (const k of [-1, 0]) string([k * 3.9, 2.12, HALL.d / 2 + 1.72], [(k + 1) * 3.9, 2.12, HALL.d / 2 + 1.72], 0.12);
        const out = HALL.d / 2 + 1;
        paperLamp(f, [2.35, 2.22, out], { r: 0.2, h: 0.5, text: '酒', kind: 'glow:porch3' });
        for (const u of [-2.4, 0.2]) tubes(f, [u, 2.3, HALL.d / 2 + 0.75], [T / 2 + 0.35, 0, 0], 1.25, { colour: 'porchtube', lamp: 3, guard: false, mark: false });
        f.mark('light', [0.4, 1.7, 4.2], { colour: 'tube', power: 9, reach: 12, door: 3 });
      });
      return;
    }
    const o = { w: 4.4, d: 3.9, h: 2.25, rise: 1.65, stack: i % 2 === 0, flue: false };
    cabin(f, x, z, t, states[i], { ...o, door: i + 1, paint: [1, 0.86, 0.72, 1.05, 0.9][i] });
    f.within([x, 0, z], [0, t, 0], () => {
      string([-2.6, EAVE, 2.62], [0, EAVE, 2.62], 0.14);
      string([0, EAVE, 2.62], [2.6, EAVE, 2.62], 0.14);
      // a bare fluorescent tube over the door under its tin shade, a paper lantern unlit beside it
      f.within([1.1, 2.2, 2.06], [0.5, 0, 0], () => { tubes(f, [0, 0, 0.03], FLAT, 0.95, { colour: 'porchtube', lamp: i + 1, guard: false, mark: false }); f.block('hull', [0, 0.13, 0.06], [1.05, 0.02, 0.24], FLAT, { bevel: 0.006, tone: [0.5, 0.56, 0.54] }); });
      f.tube('iron', [[1.84, 2.02, 2.0], [1.84, 2.16, 2.2], [1.84, 2.06, 2.36]], 0.014, 5);
      paperLamp(f, [1.84, 1.96, 2.36], { r: 0.15, h: 0.38, text: ['湯', '酒', null, '麺', '宿'][i], on: false });
      f.mark('light', [1.4, 1.6, 2.95], { colour: 'tube', power: 6.5, reach: 9, door: i + 1 });
    });
  });
  // posts out front carry the strings across the way, clear of the fire, and from each back to the nearest cabin's eave
  const posts = [[-17, 8.5], [-9.4, 7.2], [-4, 7], [4, 7], [9.4, 7.2], [17, 8.5]];
  for (const [x, z] of posts) {
    f.plank('dark', [x, -0.3, z], [x, 3.36, z], 0.13, 0.13, { n: [0, 0, 1], tone: 1.3, snapB: 0 });
    f.plank('dark', [x - 0.32, 3.2, z], [x + 0.32, 3.2, z], 0.08, 0.08, { n: [0, 0, 1], tone: 1.2 });
    f.block('stone', [x, 0.02, z], [0.36, 0.24, 0.36], [0, jit(0.2), 0], { bevel: 0.04 });
    dab(f, [x, 3.37, z], 0.17, 0.17, 0.1);
    drift(f, [x, -0.03, z], 1.1, 1, 0.25, jit(2));
  }
  for (let i = 0; i < posts.length - 1; i++) string([posts[i][0], 3.2, posts[i][1]], [posts[i + 1][0], 3.2, posts[i + 1][1]], 0.5);
  for (const [p, i, k] of [[0, 0, -1], [1, 1, -1], [2, 1, 1], [3, 3, -1], [4, 3, 1], [5, 4, 1]]) {
    const [x, z, t] = ROW[i];
    const [c, s] = [Math.cos(t), Math.sin(t)];
    string([posts[p][0], 3.2, posts[p][1]], [x + k * 2.6 * c + 2.62 * s, EAVE, z - k * 2.6 * s + 2.62 * c], 0.25);
  }
  // the fire in the middle, hewn log seats round it, and the wood for it under a lean-to
  bonfire(f, BONFIRE.x, BONFIRE.z);
  for (const [x, z, t] of SEATS) f.within([x, 0, z], [0, t, 0], () => {
    for (const k of [-0.68, 0.68]) f.tube('log', [[k, 0.1, -0.28], [k, 0.1, 0.28]], 0.13, 9, { rough: 0.08, tone: 0.75 });
    f.tube('log', [[-1, 0.36, 0], [0, 0.35, 0], [1, 0.36, 0]], 0.21, 12, { rough: 0.07, capTone: 1.7 });
    f.plank('log', [-0.94, 0.53, 0], [0.94, 0.53, 0], 0.32, 0.05, { bevel: 0.012, tone: 1.25 });
    dab(f, [jit(0.5), 0.55, 0.02], 0.7 + 0.4 * r(), 0.28, 0.07);
  });
  f.within([-5.4, 0, 0.6], [0, 0.5, 0], () => {
    for (const k of [-1, 1]) for (const [q, h] of [[-0.42, 1.5], [0.42, 1.85]]) f.tube('bark', [[k * 1.2, -0.25, q], [k * 1.2, h, q]], 0.055, 8, { rough: 0.12 });
    for (const [q, h] of [[-0.42, 1.5], [0.42, 1.85]]) f.tube('bark', [[-1.3, h, q], [1.3, h, q]], 0.05, 8, { rough: 0.1 });
    for (let i = 0; i < 12; i++) f.plank('wood', [-1.3 + (i + 0.5) * 0.217, 1.46, -0.62], [-1.3 + (i + 0.5) * 0.217 + jit(0.01), 1.98, 0.66], 0.2, 0.024, { bevel: 0.005, tone: 0.75 + jit(0.12) });
    f.mantle([0, 1.76, 0.02], 2.6, 1.36, 0.2, [-0.386, 0, 0], { nu: 18, nv: 10, sharp: 4 });
    firewood(f, [-0.56, 0, 0], 0, 6, 7, 0);
    firewood(f, [0.56, 0, 0], 0, 6, 6, 0);
  });
  signboard(f, 0, 11, 0, 'snowed', { w: 5.4, h: 1.35, y: 3.1, text: NAMES.row, lit: true });
  for (const q of FENCES.row) fence(f, ...q);
  mast(f, -10, 10.9, 2.9, 'normal', { h: 5, colour: 'tube' });
  mast(f, 10, 10.9, -2.9, 'snowed', { h: 5, colour: 'tube' });
}
