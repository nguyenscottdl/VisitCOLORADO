// The board church and the lantern-lit row

import { STATES } from './forge.js';
import { dab, drift, door, roofDeck, roofSnow, mast, fence, gateway, cabin, signboard, wire, firewood, heap } from './works.js';
import { FENCES } from './fences.js';
import { GRAVES, ROW, BONFIRE, SEATS, HEAPS } from './sites.js';

const TAU = Math.PI * 2;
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
export const ring = (rad, n = 24) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);

// a pointed window at p (the middle of its sill) in a wall turned by ry: deep mouldings, tracery, leads and a glowing pane, or louvres
export function lancet(f, p, ry, w, h, { lit = true, kind = 'stone', state = 'normal', colour = 'amber', louvre = false, deep = 0.2 } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const wreck = state === 'destroyed';
  f.within(p, [0, ry, 0], () => {
    f.within([0, 0, -0.06], [0, 0, 0], () => f.pane(louvre ? 'dark' : lit ? colour : 'dead', archPts(w, h)));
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
      f.within([0, s + w * 0.5, -0.05], [0, 0, 0], () => f.sweep(kind, ring(w * 0.15, 14).map(at0(0)), 0.05, 0.08, [0, 0, 1], { ...o, closed: true }));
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
      let u = a;
      let first = stones && c % 2 ? 0.5 : 0.35 + 0.65 * r();
      while (u < b - 0.01) {
        let l = len * (0.7 + 0.6 * r()) * first;
        first = 1;
        if (b - u - l < len * 0.25) l = b - u;
        if (r() >= S.gone * 0.35) {
          const e = Math.min(b, u + l);
          if (stones) f.plank(kind, [u + seam, m, 0.02 + jit(0.012 + S.loose * 0.5)], [e - seam, m, 0.02 + jit(0.012 + S.loose * 0.5)], s - 2 * seam, 0.09, { n: [0, 0, 1], face: true, bevel: 0.022, tone: tone * (1 + jit(vary)) });
          else f.plank(kind, [u, m + jit(S.loose * 0.4), 0.018], [e - 0.004, m + jit(S.loose), 0.018], s + 0.035, 0.02, { n: [0, 0.11, 1], face: true, bevel: 0.004, snapB: e < b - 0.1 && r() < S.snap * 0.4 ? 0.3 : 0, snapA: 0, tone: tone * (1 + jit(0.09)) });
        }
        u += l;
      }
    }
    y += s;
  }
}

// a pyramid roof of real shingle courses with n sides, r0 wide at its foot
function steeple(f, r0, h, n, { kind = 'shingle', step = 0.34, flare = 0.25, state = 'normal', tip = 0.02 } = {}) {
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

// a wind vane on a rod with a gilded ball
function vane(f, p, s = 1) {
  f.within(p, [0, 0.7, 0], () => {
    f.tube('iron', [[0, -0.3 * s, 0], [0, 1.9 * s, 0]], 0.035 * s, 7);
    f.stone('rust', [0, 0.35 * s, 0], [0.34 * s, 0.34 * s, 0.34 * s], [0, 0, 0], { round: 1, rough: 0.01, n: 4 });
    f.plank('iron', [-0.75 * s, 1.35 * s, 0], [0.75 * s, 1.35 * s, 0], 0.05 * s, 0.02 * s, { n: [0, 0, 1] });
    f.slab('iron', [[0.75 * s, 1.2 * s], [1.05 * s, 1.35 * s], [0.75 * s, 1.5 * s]], 0.02 * s);
    f.slab('iron', [[-1 * s, 1.15 * s], [-0.6 * s, 1.3 * s], [-0.6 * s, 1.4 * s], [-1 * s, 1.55 * s]], 0.02 * s);
    for (const a of [0, Math.PI / 2]) f.within([0, 0.85 * s, 0], [0, a, 0], () => f.plank('iron', [-0.35 * s, 0, 0], [0.35 * s, 0, 0], 0.035 * s, 0.02 * s, { n: [0, 0, 1] }));
  });
}

// a headstone with a rounded or pointed head, sunk a little and leaning
function headstone(f, x, z, turn, k) {
  const { r, jit } = f;
  f.within([x, 0, z], [jit(0.13), turn, jit(0.1)], () => {
    const [w, h] = [0.62 + 0.2 * r(), 0.75 + 0.45 * r()];
    const shape = k % 3 === 0 ? archPts(w, h, 4) : [[-w / 2, 0], [-w / 2, h * 0.72], ...Array.from({ length: 9 }, (_, i) => [-(w / 2) * Math.cos((i / 8) * Math.PI), h * 0.72 + h * 0.28 * Math.sin((i / 8) * Math.PI)]), [w / 2, h * 0.72], [w / 2, 0]];
    const pts = [...shape].reverse();
    f.within([0, -0.05, 0.08], [0, 0, 0], () => {
      f.slab('stone', pts, 0.16, { tone: 0.85 });
      f.sweep('stone', shape.map(([a, b]) => [a * 0.82, b * 0.9 + 0.03, 0]), 0.04, 0.02, [0, 0, 1], { tone: 0.95 });
    });
    f.block('stone', [0, 0.02, 0], [w + 0.2, 0.18, 0.36], [0, 0, 0], { wear: 0.02 });
    f.mantle([0, h - 0.08, 0], w * 0.8, 0.17, 0.13, [0, 0, 0], { nu: 8, nv: 5, sharp: 2.4, over: 0.03 });
    drift(f, [0, 0, 0], w + 1, 1.1, 0.3, jit(0.4));
  });
}

// the Ridge chapel: a white board church, its nave roof fallen in on one side, a belfry and a shingled spire, lit windows, a churchyard behind iron railings
export function church(f, g = () => 0) {
  const { r, jit } = f;
  const state = 'crooked';
  const [W, D, EAVE, RIDGE] = [12, 24, 9, 13.6];
  const zc = -6;
  // stone footing
  const foot = (x, z, w, d, turn) => f.block('stone', [x, 0.25, z], [w, 0.8, d], [0, turn, 0], { wear: 0.02, bevel: 0.04 });
  for (let i = 0; i < 26; i++) for (const k of [-1, 1]) foot(k * 6.02, zc - D / 2 + (i + 0.5) * (D / 26), D / 26 - 0.012, 0.42, Math.PI / 2);
  for (let i = 0; i < 13; i++) for (const z of [-18, 6]) if (z < 0 || Math.abs((i + 0.5) * (W / 13) - 6) > 3) foot((i + 0.5) * (W / 13) - 6, z, W / 13 - 0.012, 0.42, 0);
  const win = [[-14, 0], [-10, 1], [-6, 2], [-2, 3]];
  const hole = (w, h, y) => (m) => archHalf(w + 0.1, h + 0.08, m - y);
  for (const k of [-1, 1]) {
    f.block('dark', [k * 5.75, EAVE / 2 + 0.3, zc], [0.3, EAVE - 0.4, D - 0.4], [0, 0, 0], { tone: 1.3 });
    f.within([k * 6, 0, zc], [0, (k * Math.PI) / 2, 0], () => {
      courses(f, 'paint', EAVE, [() => -D / 2, () => D / 2], win.map(([z]) => [-k * (z - zc), hole(1.35, 3.7, 3.05)]), { state, y0: 0.62 });
      for (const [z, i] of win) lancet(f, [-k * (z - zc), 3.05, 0.03], 0, 1.35, 3.7, { kind: 'paint', state: i === 2 && k < 0 ? 'crooked' : 'normal', lit: !(i === 1 && k < 0), deep: 0.12 });
      for (const s of [-1, 1]) f.plank('paint', [s * (D / 2 - 0.12), 0.6, 0.06], [s * (D / 2 - 0.12), EAVE, 0.06], 0.3, 0.06, { n: [0, 0, 1], tone: 1.06 });
      f.plank('paint', [-D / 2, EAVE - 0.18, 0.07], [D / 2, EAVE - 0.18, 0.07], 0.42, 0.08, { n: [0, 0, 1], tone: 1.04, seg: 6 });
      for (let i = 0; i < 38; i++) f.block('paint', [-D / 2 + 0.4 + i * 0.63, EAVE - 0.45, 0.16], [0.14, 0.2, 0.2], [0, 0, 0], { bevel: 0.02 });
    });
    drift(f, [k * 7.4, -0.05, zc + jit(2)], 23, 3.6, 0.95 + 0.4 * r(), Math.PI / 2 + jit(0.03));
  }
  const gable = [(y) => (y < EAVE ? -W / 2 : (-W / 2) * (1 - (y - EAVE) / (RIDGE - EAVE))), (y) => (y < EAVE ? W / 2 : (W / 2) * (1 - (y - EAVE) / (RIDGE - EAVE)))];
  const tri = [[-W / 2, 0], [W / 2, 0], [W / 2, EAVE], [0, RIDGE - 0.1], [-W / 2, EAVE]];
  f.within([0, 0, 5.92], [0, 0, 0], () => f.slab('dark', tri, 0.3, { tone: 1.3 }));
  f.within([0, 0, -17.92], [0, Math.PI, 0], () => f.slab('dark', tri, 0.3, { tone: 1.3 }));
  f.within([0, 0, 6], [0, 0, 0], () => {
    courses(f, 'paint', RIDGE - 0.1, gable, [[0, (m) => (m < 16 ? 3.2 : 0)]], { state, y0: 0.62 });
    for (const k of [-1, 1]) {
      lancet(f, [4.6 * k, 3.6, 0.03], 0, 1.05, 3, { kind: 'paint', deep: 0.12 });
      f.plank('paint', [k * 5.88, 0.6, 0.06], [k * 5.88, EAVE, 0.06], 0.3, 0.06, { n: [0, 0, 1], tone: 1.06 });
    }
  });
  f.within([0, 0, -18], [0, Math.PI, 0], () => {
    courses(f, 'paint', RIDGE - 0.1, gable, [[0, hole(2.6, 5.6, 3)]], { state, y0: 0.62 });
    lancet(f, [0, 3, 0.03], 0, 2.6, 5.6, { kind: 'paint', deep: 0.16 });
    for (const k of [-1, 1]) f.plank('paint', [k * 5.88, 0.6, 0.06], [k * 5.88, EAVE, 0.06], 0.3, 0.06, { n: [0, 0, 1], tone: 1.06 });
  });
  f.block('dark', [0, 0.3, zc], [W - 0.6, 0.3, D - 0.6], [0, 0, 0], { tone: 0.9 });
  // the nave roof, broken open on the west side
  const a = Math.atan2(RIDGE - EAVE, W / 2);
  const L = (W / 2 + 0.75) / Math.cos(a);
  const open = (x, q) => Math.hypot((x - 1.4) / 4.2, (q + 4.4) / 3.1) < 1 + 0.16 * Math.sin(x * 2.7) + 0.1 * Math.sin(q * 5);
  f.within([0, RIDGE + 0.16, zc], [0, Math.PI / 2, 0], () => {
    roofDeck(f, D + 1, a, L, state, { hole: open, sag: 0.35, rows: 4 });
    roofSnow(f, D + 1, a, L, 0.55, { sag: 0.35, over: 0.2, bare: (x, q) => (open(x * 0.96 + 0.05, q * 1.02 + 0.1) ? 0 : Math.hypot(x + 7, q - 6) < 1.7 ? 0 : 1) });
    for (const k of [-1, 1]) f.icicles([-D / 2, -L * Math.sin(a) - 0.12, k * (L * Math.cos(a) + 0.08)], [D / 2, -L * Math.sin(a) - 0.12, k * (L * Math.cos(a) + 0.08)], 46, 0.8);
  });
  // what fell: rafters leaning from the wall's head down into a heap of snow and boards on the floor below
  for (let i = 0; i < 9; i++) f.plank('dark', [-5.66, 8.5 - 1.6 * r(), -11 + i * 1.05], [-2.4 + jit(1.4), 0.4, -11.4 + i * 1.05 + jit(1)], 0.16, 0.2, { n: [1, 0, 0], snapB: 0.6, tone: 1.2 });
  f.mantle([-2.6, 0.45, -7.4], 6, 8, 1.7, [0, 0, 0], { sharp: 2 });
  f.mark('light', [0, 3.5, -4], { colour: 'amber', power: 14, reach: 14 });

  // the tower
  const TW = 6.5;
  const TH = 17.2;
  const tz = 9;
  f.block('dark', [0, TH / 2, tz], [TW - 0.3, TH, TW - 0.3], [0, 0, 0], { tone: 1.2 });
  for (let side = 0; side < 4; side++) {
    f.within([0, 0, tz], [0, (side * Math.PI) / 2, 0], () => f.within([0, 0, TW / 2], [0, 0, 0], () => {
      const holes = [[0, hole(1.6, 2.9, 13.1)]];
      if (side === 0) holes.push([0, (m) => (m < 4.4 ? 1.35 : 0)], [0, hole(1.5, 4, 6.4)]);
      courses(f, 'paint', TH, [() => -TW / 2, () => TW / 2], holes, { state, y0: side === 2 ? 9 : 0.62, len: 2.6 });
      lancet(f, [0, 13.1, 0.03], 0, 1.6, 2.9, { kind: 'paint', louvre: true, state, deep: 0.12 });
      for (const k of [-1, 1]) f.plank('paint', [k * (TW / 2 - 0.12), 0.6, 0.06], [k * (TW / 2 - 0.12), TH, 0.06], 0.32, 0.07, { n: [0, 0, 1], tone: 1.06, seg: 3 });
      for (const y of [5.7, 12.2, TH - 0.1]) {
        f.plank('paint', [-TW / 2 - 0.12, y, 0.13], [TW / 2 + 0.12, y, 0.13], 0.3, 0.2, { n: [0, 0, 1], tone: 1.05 });
        f.mantle([0, y + 0.15, 0.13], TW + 0.2, 0.24, 0.16, [0, 0, 0], { nu: 18, nv: 5, sharp: 3, over: 0.03 });
      }
      for (let i = 0; i < 12; i++) f.block('paint', [-TW / 2 + 0.3 + i * 0.536, TH - 0.42, 0.14], [0.13, 0.22, 0.2], [0, 0, 0], { bevel: 0.02 });
      if (side === 0) lancet(f, [0, 6.4, 0.03], 0, 1.5, 4, { kind: 'paint', deep: 0.14 });
      f.icicles([-TW / 2, TH - 0.2, 0.2], [TW / 2, TH - 0.2, 0.2], 14, 0.9);
    }));
  }
  f.within([0, TH + 0.05, tz], [0, Math.PI / 8, 0], () => steeple(f, 3.55, 10.4, 8, { state: 'normal', flare: 0.42 }));
  f.mantle([0, TH - 0.02, tz], TW + 0.9, TW + 0.9, 0.34, [0, 0, 0], { sharp: 9, bare: (x, z) => (Math.hypot(x, z) < 3.2 ? 0 : 1), nu: 24, nv: 24 });
  vane(f, [0, TH + 10.4, tz], 1);
  // the door under its hood, stone steps, a lantern
  f.within([0, 0, tz + TW / 2], [0, 0, 0], () => {
    for (const [i, w] of [[0, 4.4], [1, 3.8], [2, 3.2]]) f.block('stone', [0, 0.08 + i * 0.17, 1.35 - i * 0.42], [w, 0.2, 1.1 + 0.2 * (2 - i)], [0, 0, 0], { wear: 0.015, bevel: 0.035 });
    f.mantle([0, 0.17, 1.6], 4.2, 0.5, 0.1, [0, 0, 0], { nu: 14, nv: 5 });
    for (const k of [-1, 1]) door(f, [k * 0.62, 0.5, 0.05], 0, 1.18, 3.7, 'normal', { ajar: k > 0 ? 0.3 : 0, kind: 'red', tone: 0.8 });
    const hw = 2.1;
    const ha = 0.72;
    f.within([0, 5.55, 0.75], [0, Math.PI / 2, 0], () => {
      roofDeck(f, 1.7, ha, hw / Math.cos(ha), 'normal', { rows: 3 });
      roofSnow(f, 1.7, ha, hw / Math.cos(ha), 0.34);
    });
    for (const k of [-1, 1]) {
      f.plank('paint', [k * 1.75, 3.1, 0.1], [k * 1.75, 3.1, 0.1 + 0.01], 0.01, 0.01, {});
      f.sweep('paint', Array.from({ length: 7 }, (_, i) => [0.12 + 1.15 * Math.sin((i / 6) * 1.3), 2.75 + 1.25 * (1 - Math.cos((i / 6) * 1.3)) * 1.05, 0]).map(([z, y]) => [k * 1.72, y, z]), 0.14, 0.14, [k, 0, 0]);
      f.plank('paint', [k * 1.72, 2.5, 0.08], [k * 1.72, 4.05, 0.08], 0.16, 0.14, { n: [0, 0, 1] });
    }
    f.tube('iron', [[1.95, 3.3, 0], [1.95, 3.42, 0.25], [1.95, 3.3, 0.45]], 0.02, 6);
    f.within([1.95, 2.8, 0.45], [0, 0, 0], () => {
      for (let i = 0; i < 4; i++) f.within([0, 0, 0], [0, (i * Math.PI) / 2, 0], () => {
        f.within([0, 0.2, 0.12], [0, 0, 0], () => f.pane('amber', [[-0.11, -0.18], [0.11, -0.18], [0.13, 0.2], [-0.13, 0.2]]));
        f.tube('iron', [[-0.12, 0.02, 0.12], [-0.14, 0.42, 0.14]], 0.012, 5);
      });
      f.block('iron', [0, 0, 0], [0.28, 0.04, 0.28]);
      f.block('iron', [0, 0.52, 0], [0.38, 0.2, 0.38], [0, 0, 0], { taper: 0.8 });
    });
    f.mark('light', [1.6, 3, 1.6], { colour: 'amber', power: 22, reach: 20 });
  });
  GRAVES.forEach(([x, z, t], i) => headstone(f, x, z, t, i));
  for (const q of FENCES.chapel) fence(f, ...q);
  gateway(f, 0, 22, 0, 'normal', { w: 4.4, h: 2.7 });
  mast(f, 5, 17, -0.6, 'crooked', { h: 5 });
  for (const [x, z, s] of HEAPS.chapel) heap(f, [x, z], s, g);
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

// Lantern Row: five small cabins shoulder to shoulder, coloured bulbs strung from eave to eave
export function lanternRow(f) {
  const { r, jit } = f;
  const states = ['crooked', 'normal', 'snowed', 'normal', 'snowed'];
  const bulbs = ['sodium', 'red', 'ember', 'tube', 'amber', 'violet'];
  const string = (p, q, sag) => {
    wire(f, p, q, sag, 0.008);
    const n = Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 0.42);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const c = [mix(p[0], q[0], t), mix(p[1], q[1], t) - 4 * sag * t * (1 - t) - 0.07, mix(p[2], q[2], t)];
      f.tube('iron', [[c[0], c[1] + 0.07, c[2]], [c[0], c[1] + 0.03, c[2]]], 0.016, 5);
      f.stone(`glow:${bulbs[(i + 60 + Math.floor(p[0])) % bulbs.length]}`, c, [0.07, 0.1, 0.07], [0, 0, 0], { round: 1, rough: 0, n: 2 });
    }
  };
  // how high the strings hang along the cabins' eaves
  const EAVE = 2.25 + 1.65 + 0.14 - ((3.9 / 2 + 0.62) / Math.cos(Math.atan2(1.65, 1.95))) * Math.sin(Math.atan2(1.65, 1.95)) - 0.12;
  ROW.forEach(([x, z, t], i) => {
    const o = { w: 4.4, d: 3.9, h: 2.25, rise: 1.65, stack: i % 2 === 0 };
    cabin(f, x, z, t, states[i], o);
    f.within([x, 0, z], [0, t, 0], () => {
      string([-2.6, EAVE, 2.62], [0, EAVE, 2.62], 0.14);
      string([0, EAVE, 2.62], [2.6, EAVE, 2.62], 0.14);
      // a porch lamp by the door
      f.tube('iron', [[1.75, 2, 2.05], [1.75, 2.12, 2.25], [1.75, 2.02, 2.34]], 0.014, 5);
      f.stone('glow:sodium', [1.75, 1.92, 2.34], [0.13, 0.17, 0.13], [0, 0, 0], { round: 1, rough: 0, n: 3 });
      f.tube('iron', [[1.75, 1.99, 2.34], [1.75, 2.04, 2.34], [1.75, 2.07, 2.34]], [0.13, 0.08, 0.01], 9);
      f.mark('light', [1.6, 1.35, 2.95], { colour: 'sodium', power: 6, reach: 9 });
    });
  });
  // posts out front carry the strings across the way, clear of the fire, and from each back to the nearest cabin's eave
  const posts = [[-17, 8.5], [-9.4, 7.2], [-4, 7], [4, 7], [9.4, 7.2], [17, 8.5]];
  for (const [x, z] of posts) {
    f.tube('bark', [[x, -0.3, z], [x + jit(0.1), 1.6, z], [x + jit(0.12), 3.3, z]], [0.08, 0.07, 0.06], 8, { rough: 0.15 });
    dab(f, [x, 3.3, z], 0.16, 0.16, 0.1);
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
  signboard(f, 0, 11, 0, 'snowed', { w: 5.4, h: 0.8, y: 3, name: 'row' });
  for (const q of FENCES.row) fence(f, ...q);
  mast(f, -10, 10.9, 2.9, 'normal', { h: 5 });
  mast(f, 10, 10.9, -2.9, 'snowed', { h: 5 });
}
