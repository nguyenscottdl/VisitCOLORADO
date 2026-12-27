// The manor from outside: dark walls with lit windows and open ones, buttresses, battlements, steep slate roofs, the two towers of its front, turrets and spires; in the manor's metres

import { FLOORS, ROOMS, WINDOWS, OUTER, FRONT, FACE, SKIN, TURRETS } from './manorplan.js';
import { ring } from './halls.js';
import { bowl, statue } from './manorgoods.js';
import { ruin } from './manorruin.js';
import { candle, FLAT, TAU, mix, outline, riseOf, reveal, threshold, mould, skin, casements, point } from './manorkit.js';

const T = Math.PI / 2;
const STONE = 0.5;
const BANDS = [[-1.6, 8.2], [8.2, 15.2], [15.2, 22.4]];
const SIDES = { s: 0, n: Math.PI, e: T, w: -T };

// how high a room's outer wall goes
const topOf = (q) => Math.min(q.kind === 'stairs' ? 30 : 99, q.y + q.high + (q.floor === 2 || q.high > 8 ? 1 : 0.8));
const stands = (q, f) => q.floor <= f && topOf(q) > BANDS[f][0] + 1.4;
// the open air's stretches of a room's side in a band of the house, as [a, b] along x or z
export function bare(q, side, f) {
  const x = side === 'n' || side === 's';
  const line = { n: q.z0, s: q.z1, w: q.x0, e: q.x1 }[side];
  const out = side === 's' || side === 'e' ? 1 : -1;
  let runs = [x ? [q.x0, q.x1] : [q.z0, q.z1]];
  const shut = ROOMS.filter((r) => r !== q && stands(r, f)).map((r) => [r.x0, r.x1, r.z0, r.z1]);
  for (const k of [-1, 1]) shut.push([Math.min(k * FACE.x0, k * FACE.x1) - 0.9, Math.max(k * FACE.x0, k * FACE.x1), 20, FACE.z1]);
  for (const [x0, x1, z0, z1] of shut) {
    const [a, b, p, r] = x ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
    if (!(line + out * 0.5 > p && line + out * 0.5 < r)) continue;
    runs = runs.flatMap(([s, t]) => (b <= s || a >= t ? [[s, t]] : [[s, a], [b, t]].filter(([u, v]) => v - u > 0.05)));
  }
  return runs;
}

// a buttress standing out from the wall, stepping back as it climbs to y1, a pinnacle over it
function buttress(f, u, y1, { w = 0.95, d = 1.5, y0 = -1.6, pin = true } = {}) {
  const steps = Math.max(2, Math.round((y1 - y0) / 7));
  for (let i = 0; i < steps; i++) {
    const [a, b] = [mix(y0, y1, i / steps), mix(y0, y1, (i + 1) / steps)];
    const deep = d * (1 - 0.24 * i);
    f.block('stone', [u, (a + b) / 2, deep / 2], [w - 0.07 * i, b - a, deep], FLAT, { bevel: 0.05, tone: STONE * (1 + 0.08 * f.jit(1)) });
    // a sloping weathering with a little gable
    f.within([u, b, 0], FLAT, () => {
      f.within([0, 0, deep], [0, 0, 0], () => f.tablet('stone', [[-w / 2, -0.1], [w / 2, -0.1], [w / 2, 0.1], [0, 0.75], [-w / 2, 0.1]], 0.22, { z: 0.05, bevel: 0.03, tone: STONE * 1.15 }));
      f.block('stone', [0, 0.06, deep / 2], [w + 0.1, 0.16, deep + 0.12], FLAT, { bevel: 0.05, tone: STONE * 1.1 });
    });
  }
  f.within([0, 0, 0], FLAT, () => f.within([u, y0 + 1.7, d * 0.5], FLAT, () => f.mark('solid', FLAT, { w, d, high: 3 })));
  if (pin) pinnacle(f, [u, y1, d * (1 - 0.24 * (steps - 1)) * 0.55], 3.2, 0.62);
}
// a crocketed pinnacle h high on p
export function pinnacle(f, [x, y, z], h, w, tone = STONE * 1.1) {
  f.block('stone', [x, y + h * 0.17, z], [w, h * 0.34, w], FLAT, { bevel: 0.05, tone });
  for (let i = 0; i < 4; i++) f.within([x, y + h * 0.3, z], [0, i * T, 0], () => f.tablet('stone', [[-w / 2, 0], [w / 2, 0], [0, w * 0.9]], 0.1, { z: w / 2 + 0.05, bevel: 0.02, tone: tone * 1.1 }));
  f.tube('stone', [[x, y + h * 0.33, z], [x, y + h, z]], [w * 0.52, 0.02], 4, { tone });
  for (let j = 1; j < 5; j++) { const r = w * 0.52 * (1 - j / 5); for (let i = 0; i < 4; i++) f.stone('stone', [x + r * Math.cos(i * T + T / 2 + 0.785), y + h * (0.33 + (0.67 * j) / 5), z + r * Math.sin(i * T + T / 2 + 0.785)], [0.11 * w + 0.05, 0.13 * w + 0.05, 0.11 * w + 0.05], [0.4, i, 0], { n: 1, round: 0.5, rough: 0.1, tone: tone * 1.15 }); }
  f.stone('stone', [x, y + h, z], [w * 0.3, w * 0.36, w * 0.3], FLAT, { n: 2, round: 0.7, rough: 0.12, tone: tone * 1.1 });
}
// battlements along a wall's top, w wide
function battle(f, u, y, w, { deep = 0.5, z = 0 } = {}) {
  f.block('stone', [u, y + 0.1, z - deep / 2 + 0.16], [w, 0.34, deep + 0.34], FLAT, { bevel: 0.08, tone: STONE * 1.15 });
  f.block('stone', [u, y + 0.55, z - deep / 2], [w, 0.66, deep], FLAT, { bevel: 0.03, tone: STONE });
  const n = Math.max(1, Math.round(w / 1.5));
  for (let i = 0; i < n; i++) {
    const x = u + ((i + 0.5) / n - 0.5) * w;
    f.block('stone', [x, y + 1.2, z - deep / 2], [0.82, 0.72, deep], FLAT, { bevel: 0.03, tone: STONE * (0.95 + 0.1 * f.r()) });
    f.block('stone', [x, y + 1.6, z - deep / 2], [0.96, 0.14, deep + 0.16], FLAT, { bevel: 0.05, tone: STONE * 1.2 });
  }
}
// a window seen from outside, its glass alight behind stone tracery, a hood over it
export function lit(f, h, { deep = 0.62, colour = 'lancet', hood = true } = {}) {
  const rise = riseOf(h);
  const spring = h.h - rise;
  reveal(f, 'stone', h, deep, { tone: STONE * 1.1, sill: true });
  f.within([h.u, h.y, -deep + 0.02], FLAT, () => {
    f.pane(colour, outline({ w: h.w, h: h.h }), 0, [h.n ?? 0, 0]);
    const wide = h.w > 3;
    const n = wide ? 4 : h.w > 1.8 ? 2 : 2;
    const lw = h.w / n;
    for (let i = 1; i < n; i++) f.block('stone', [(i - n / 2) * lw, (spring + rise * 0.25) / 2, 0.1], [0.13, spring + rise * 0.25, 0.2], FLAT, { bevel: 0.04, tone: STONE });
    for (let i = 0; i < n; i++) f.sweep('stone', outline({ w: lw, h: spring + rise * (wide ? 0.05 : 0.3) }, -0.03, 6).map(([x, y]) => [x + (i + 0.5 - n / 2) * lw, y, 0.03]), 0.08, 0.13, [0, 0, 1], { tone: STONE });
    for (const [x, y, r] of wide ? [[0, 0.62, 0.17], [-0.24, 0.2, 0.12], [0.24, 0.2, 0.12]] : [[0, 0.55, 0.17]]) {
      f.sweep('stone', ring(h.w * r, 14).map(([a, b]) => [x * h.w + a, spring + rise * y + b, 0.03]), 0.09, 0.13, [0, 0, 1], { closed: true, back: true, tone: STONE });
      for (let i = 0; i < 4; i++) f.within([x * h.w, spring + rise * y, 0.05], [0, 0, i * T + 0.785], () => f.cone('stone', [0, h.w * r * 0.98, 0], 0.07, -h.w * r * 0.5, 4, 0.01, { tone: STONE }));
    }
    for (let y = 0.9; y < spring; y += 0.95) f.block('iron', [0, y, 0.03], [h.w - 0.1, 0.03, 0.04], FLAT, { bevel: 0.006, tone: 1.2 });
  });
  frame(f, h, hood);
}
const frame = (f, h, hood = true) => {
  mould(f, 'stone', h, 0.1, 0.2, 0.12, { tone: STONE * 1.15 });
  if (hood) f.sweep('stone', outline(h, 0.3).slice(1, -1).map(([x, y]) => [h.u + x, h.y + y, 0]), 0.14, 0.26, [0, 0, 1], { tone: STONE * 1.3 });
  f.block('stone', [h.u, h.y - 0.1, 0.12], [h.w + 0.5, 0.2, 0.42], FLAT, { bevel: 0.06, tone: STONE * 1.25 });
};

// ---- roofs ----

// a slope of slates between two level lines: from (x0, z0)-(x1, z1) at y0 up to (x2, z2)-(x3, z3) at y1, seen from outside
function slope(f, [a, b], [c, d], rows, tone = 0.42) {
  const at = (p, q, t) => p.map((v, i) => mix(v, q[i], t));
  const up = [0, 1, 2].map((i) => (c[i] + d[i] - a[i] - b[i]) / 2);
  const run = [0, 1, 2].map((i) => b[i] - a[i]);
  // out of the slope
  let n = [run[1] * up[2] - run[2] * up[1], run[2] * up[0] - run[0] * up[2], run[0] * up[1] - run[1] * up[0]];
  const l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1);
  n = n.map((v) => v / l);
  const flip = l > 0;
  const wide = Math.hypot(...run);
  for (let i = 0; i < rows; i++) {
    const [t0, t1] = [i / rows, Math.min(1, (i + 1.12) / rows)];
    const [p, q, r, s] = [at(a, c, t0), at(b, d, t0), at(a, c, t1), at(b, d, t1)];
    const shade = tone * (0.82 + 0.36 * f.r());
    const m = Math.max(1, Math.round(wide / 5));
    const lift = (v, k) => v.map((c1, j) => c1 + n[j] * k);
    f.sheet('shingle', (u, v) => { const e = mix(mix(0, 1, u), u, 1); return lift(at(at(p, q, e), at(r, s, e), v), mix(0.09, 0.01, v)); }, m, 1, { w: wide, d: 0.5, tone: shade, spread: 0.02, flip });
    f.sheet('shingle', (u, v) => lift(at(p, q, u), 0.09 * v - 0.02), m, 1, { w: wide, d: 0.1, tone: shade * 0.6, spread: 0, flip });
  }
}
// an iron cresting along a ridge
function crest(f, p, q, step = 0.62) {
  const l = Math.hypot(...p.map((v, i) => q[i] - v));
  const n = Math.round(l / step);
  f.tube('lead', [p, q], 0.16, 6, { tone: 0.8 });
  for (let i = 0; i <= n; i++) {
    const at = p.map((v, k) => mix(v, q[k], i / n));
    f.cone('iron', at, 0.05, i % 4 ? 0.5 : 0.95, 4, 0.004, { tone: 1.5 });
    if (i % 4 === 2) f.stone('iron', [at[0], at[1] + 0.4, at[2]], [0.16, 0.2, 0.16], FLAT, { n: 1, round: 0.8, rough: 0, tone: 1.5 });
  }
}
// a pitched roof over a rectangle, its ridge along x or z; hips: whether each end slopes too, or is a stone gable
function roof(f, [x0, x1, z0, z1], y, h, along, [endA, endB] = ['hip', 'hip'], o = {}) {
  const e = 0.35;
  const X = along === 'x';
  // in its own axes: s along the ridge, t across
  const [s0, s1, t0, t1] = X ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
  const P = (s, y1, t) => (X ? [s, y1, t] : [t, y1, s]);
  const mid = (t0 + t1) / 2;
  const hip = Math.min((s1 - s0) / 2 - 0.2, (t1 - t0) * 0.34);
  const [r0, r1] = [endA === 'hip' ? s0 + hip : s0, endB === 'hip' ? s1 - hip : s1];
  const rows = Math.round(Math.hypot(h, (t1 - t0) / 2) / 0.52);
  slope(f, [P(s0, y, t0 - e), P(s1, y, t0 - e)], [P(r0, y + h, mid), P(r1, y + h, mid)], rows, o.tone);
  slope(f, [P(s0, y, t1 + e), P(s1, y, t1 + e)], [P(r0, y + h, mid), P(r1, y + h, mid)], rows, o.tone);
  if (endA === 'hip') slope(f, [P(s0 - e, y, t0), P(s0 - e, y, t1)], [P(r0, y + h, mid), P(r0, y + h, mid)], rows, o.tone);
  if (endB === 'hip') slope(f, [P(s1 + e, y, t0), P(s1 + e, y, t1)], [P(r1, y + h, mid), P(r1, y + h, mid)], rows, o.tone);
  crest(f, P(r0, y + h + 0.05, mid), P(r1, y + h + 0.05, mid));
  for (const s of [r0, r1]) f.within(P(s, y + h, mid), FLAT, () => finial(f, 2.4));
}
// an iron finial with a ball and a star of points
function finial(f, h, s = 1) {
  f.tube('iron', [[0, -0.2, 0], [0, h * 0.3, 0], [0, h, 0]], [0.12 * s, 0.06 * s, 0.006], 6, { tone: 1.6 });
  f.stone('iron', [0, h * 0.32, 0], [0.36 * s, 0.36 * s, 0.36 * s], FLAT, { n: 3, round: 1, rough: 0, tone: 1.2 });
  for (let i = 0; i < 4; i++) f.within([0, h * 0.55, 0], [0, 0, i * T], () => f.cone('iron', [0, 0.05, 0], 0.05 * s, 0.42 * s, 4, 0.004, { tone: 1.6 }));
}
// a gable of stone w wide over a wall, its slopes stepped with crockets, facing z
function gable(f, w, y, h, { window = null, tone = STONE } = {}) {
  const n = 24;
  f.within([0, y, 0], FLAT, () => {
    const o = window && { u: 0, ...window };
    // up to its slopes, a hole left for its window
    const cut = o ? [o] : [];
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n - 0.5) * w, ((i + 1) / n - 0.5) * w];
      const top = (x) => h * (1 - Math.abs((2 * x) / w));
      const hole = cut.length && Math.abs((a + b) / 2) < o.w / 2;
      const strip = (lo, hi) => f.sheet('stone', (s, t) => { const x = mix(a, b, s); return [x, mix(lo(x), hi(x), t), 0]; }, 1, 3, { w: b - a, d: 4, tone, flip: true, spread: 0 });
      if (!hole) strip(() => 0, top);
      else {
        strip(() => 0, () => o.y);
        strip((x) => Math.min(top(x), o.y + o.h - riseOf(o) * (1 - point((2 * x) / o.w))), top);
      }
    }
    for (const k of [-1, 1]) {
      f.along([(k * w) / 4, h / 2 + 0.1, -0.2], [-k * w * 0.5, h, 0], () => f.block('stone', FLAT, [0.42, Math.hypot(w / 2, h) + 0.3, 0.9], FLAT, { bevel: 0.08, tone: tone * 1.25 }));
      for (let i = 1; i < 9; i++) { const t = i / 9; f.stone('stone', [k * (w / 2) * (1 - t), h * t + 0.35, -0.15], [0.42, 0.48, 0.42], [0.3, i, 0.2], { n: 2, round: 0.7, rough: 0.12, tone: tone * 1.25 }); }
      pinnacle(f, [k * (w / 2 - 0.1), -0.6, -0.2], 4.4, 0.9);
    }
    f.within([0, h + 0.2, -0.2], FLAT, () => finial(f, 2.8, 1.3));
  });
}
// a chimney stack of tall twisted shafts
function stack(f, x, y, z, n, h, ry = 0) {
  f.within([x, y, z], [0, ry, 0], () => {
    f.block('brick', [0, h * 0.25, 0], [n * 0.72 + 0.3, h * 0.5, 1], FLAT, { bevel: 0.06, tone: 0.55 });
    f.block('stone', [0, h * 0.5, 0], [n * 0.72 + 0.5, 0.24, 1.2], FLAT, { bevel: 0.08, tone: STONE * 1.2 });
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 0.72;
      f.tube('brick', [[u, h * 0.5, 0], [u, h * 0.92, 0]], 0.26, 8, { tone: 0.6 });
      f.tube('brick', [[u, h * 0.9, 0], [u, h * 0.96, 0], [u, h, 0]], [0.3, 0.37, 0.33], 8, { tone: 0.7, capTone: 0.1 });
      if (i % 2 === 0) f.mark('reek', [u, h, 0], { k: i });
    }
  });
}
// a dormer in a slope: a small lit window under its own gable, facing z
function dormer(f, n) {
  const o = { u: 0, y: 0.35, w: 1.1, h: 2, n };
  f.block('stone', [0, 0.05, -1.4], [2.1, 0.4, 3], FLAT, { bevel: 0.05, tone: STONE });
  for (const k of [-1, 1]) f.block('stone', [k * 0.85, 1.2, -1.3], [0.4, 2.4, 2.7], FLAT, { bevel: 0.04, tone: STONE });
  f.within([0, 0, 0.05], FLAT, () => { lit(f, o, { deep: 0.3, hood: false }); gable(f, 2.2, 2.3, 1.9); f.sheet('stone', (s, t) => [(s - 0.5) * 1.35, 2.05 + 0.35 * t, -0.02], 1, 1, { w: 1, d: 0.3, tone: STONE, flip: true }); });
  for (const k of [-1, 1]) slope(f, [[k * 1.25, 2.25, 0.2], [k * 1.25, 2.25, -3.6]], [[0, 4.2, 0.2], [0, 4.2, -3.6]], 4);
}

// a round or eight-sided turret from y0 to y1 with slits of light and a tall cone over it
export function turret(f, [x, y0, z], y1, r, cone, { sides = 12, slits = 3, turn = 0 } = {}) {
  f.within([x, 0, z], [0, turn, 0], () => {
    f.tube('ashlar', [y0, y0 + 0.9, y0 + 1.2, ...Array.from({ length: 5 }, (_, i) => mix(y0 + 1.3, y1 - 1.6, i / 4)), y1 - 0.9, y1 - 0.5, y1].map((y) => [0, y, 0]), [r * 1.2, r * 1.16, r * 1.02, r, r, r, r, r, r * 1.03, r * 1.2, r * 1.22], sides, { tone: STONE });
    for (const y of [0.36, 0.7]) f.tube('stone', [[0, mix(y0, y1, y) - 0.14, 0], [0, mix(y0, y1, y), 0], [0, mix(y0, y1, y) + 0.14, 0]], [r, r * 1.1, r], sides, { cap: false, tone: STONE * 1.25 });
    for (let i = 0; i < sides; i++) { const a = ((i + 0.5) / sides) * TAU; f.within([r * 1.12 * Math.cos(a), y1 + 0.4, r * 1.12 * Math.sin(a)], [0, T - a, 0], () => i % 2 && f.block('stone', FLAT, [(r * TAU) / sides, 0.95, 0.34], FLAT, { bevel: 0.05, tone: STONE * 1.15 })); }
    // slits
    for (let j = 0; j < slits; j++) for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + j * 0.7 + 0.4;
      f.within([r * Math.cos(a), mix(y0 + 5, y1 - 4.5, slits > 1 ? j / (slits - 1) : 0.5), r * Math.sin(a)], [0, T - a, 0], () => { const o = { u: 0, y: 0, w: 0.56, h: 2.1, n: i + j }; f.pane('lancet', outline(o), 0.05, [i + j, 0]); f.sweep('stone', outline(o, 0.07).map(([a1, b1]) => [a1, b1, -0.05]), 0.18, 0.24, [0, 0, 1], { tone: STONE * 1.25 }); });
    }
    if (cone) {
      const rows = Math.round(cone / 0.55);
      const rad = (t) => r * 1.3 * (1 - t) ** 1.08 + 0.05;
      for (let i = 0; i < rows; i++) f.tube('shingle', [[0, y1 + 0.75 + cone * (i / rows), 0], [0, y1 + 0.75 + cone * ((i + 1.1) / rows), 0]], [rad(i / rows) + 0.05, rad(Math.min(1, (i + 1.1) / rows))], sides, { cap: i === 0, tone: 0.42 * (0.82 + 0.36 * f.r()) });
      f.within([0, y1 + 0.75 + cone, 0], FLAT, () => finial(f, 2.6));
    }
  });
}

// one of the front's two towers, about its own middle
function face(f, k) {
  const [w, d] = [FACE.x1 - FACE.x0, FACE.z1 - FACE.z0];
  const H = FACE.high;
  const stages = [[-1.6, 13], [13, 26.5], [26.5, H]];
  for (let i = 0; i < 4; i++) f.within(FLAT, [0, i * T, 0], () => {
    const [W, z] = i % 2 ? [d, w / 2] : [w, d / 2];
    f.within([0, 0, z], FLAT, () => {
      const holes = [];
      // tall lights in pairs, higher and taller up the tower; the back is hidden low down
      if (i === 0) holes.push({ u: 0, y: 4.2, w: 1.7, h: 6.4, n: 1 });
      if (i !== 2) for (const u of [-1.1, 1.1]) holes.push({ u, y: 15.2, w: 1.35, h: 8.6, n: 2 + i });
      for (const u of [-1.25, 1.25]) holes.push({ u, y: 28.4, w: 1.7, h: 9.4, n: 5 + i, louvre: true });
      skin(f, 'ashlar', W, -1.6, H, holes, { tone: STONE * 0.95, cell: 3.4 });
      for (const h of holes) lit(f, h, { deep: h.louvre ? 0.9 : 0.6 });
      for (const [, y] of stages) { f.block('stone', [0, y, 0.16], [W + 0.5, 0.42, 0.6], FLAT, { bevel: 0.12, tone: STONE * 1.25 }); f.block('stone', [0, y - 0.4, 0.06], [W + 0.2, 0.3, 0.36], FLAT, { bevel: 0.08, tone: STONE * 1.1 }); }
      // rows of blind arches between the stages
      for (const y of [12.2 - 1.6, 25.6 - 1.4]) { const n = Math.round(W / 0.72); if (i !== 2 || y > 20) for (let j = 0; j < n; j++) f.sweep('stone', outline({ w: W / n - 0.1, h: 1.5 }, 0, 5).map(([x, v]) => [x + ((j + 0.5) / n - 0.5) * W, y + v, -0.01]), 0.09, 0.13, [0, 0, 1], { tone: STONE * 1.15 }); }
      // an open parapet with a gable in its middle
      battle(f, 0, H + 0.1, W + 0.3, { z: 0.25 });
      if (i !== 2) f.within([0, 0, 0.3], FLAT, () => gable(f, 3.2, H - 0.4, 4.4, { tone: STONE }));
    });
  });
  // clustered corner buttresses with great pinnacles
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    if (b < 0) { f.block('stone', [a * (w / 2), (24 + H) / 2, b * (d / 2)], [1.3, H - 24, 1.3], FLAT, { bevel: 0.08, tone: STONE }); }
    else for (const [i, [y0, y1, s]] of [[-1.6, 13, 1.95], [13, 26.5, 1.6], [26.5, H, 1.3]].entries()) { f.block('stone', [a * (w / 2 + 0.1), (y0 + y1) / 2, b * (d / 2 + 0.1)], [s, y1 - y0, s], FLAT, { bevel: 0.1, tone: STONE * (1 + 0.04 * i) }); f.block('stone', [a * (w / 2 + 0.1), y1 - 0.05, b * (d / 2 + 0.1)], [s + 0.3, 0.4, s + 0.3], FLAT, { bevel: 0.12, tone: STONE * 1.25 }); }
    pinnacle(f, [a * (w / 2 + 0.05), H + 0.2, b * (d / 2 + 0.05)], 7.4, 1.35);
  }
  // the spire, eight-sided, ribbed and banded, with small lights in it
  const [sy, sh, sr] = [H + 0.6, 21, 2.75];
  f.tube('stone', [[0, sy - 1, 0], [0, sy, 0], [0, sy + 0.2, 0]], [sr + 0.35, sr + 0.35, sr], 8, { tone: STONE * 1.15 });
  const rows = 34;
  for (let i = 0; i < rows; i++) f.tube('shingle', [[0, sy + (sh * i) / rows, 0], [0, sy + (sh * (i + 1.1)) / rows, 0]], [sr * (1 - i / rows) + 0.09, sr * (1 - Math.min(1, (i + 1.1) / rows)) + 0.02], 8, { cap: false, tone: 0.42 * (0.8 + 0.4 * f.r()) });
  for (let i = 0; i < 8; i++) f.tube('stone', [[sr * Math.cos((i * TAU) / 8), sy, sr * Math.sin((i * TAU) / 8)], [0, sy + sh, 0]], [0.13, 0.04], 5, { cap: false, tone: STONE * 1.3 });
  for (let i = 0; i < 4; i++) f.within([0, sy + 2.2, 0], [0, i * T + TAU / 16, 0], () => f.within([0, 0, sr * 0.93], FLAT, () => { const o = { u: 0, y: 0, w: 0.8, h: 2.2, n: i }; f.pane('lancet', outline(o), 0.12, [i, 0]); f.sweep('stone', outline(o, 0.08).map(([a, b]) => [a, b, -0.3]), 0.2, 0.62, [0, 0, 1], { tone: STONE * 1.2 }); }));
  f.within([0, sy + sh, 0], FLAT, () => finial(f, 4, 1.8));
}
// the lantern over the middle of the house, eight-sided, all windows, and the highest spire
function lantern(f) {
  const [y0, y1, r] = [27, 45, 4.4];
  f.tube('stone', [[0, y0, 0], [0, y1, 0]], r - 0.65, 8, { tone: STONE * 0.5 });
  for (let i = 0; i < 8; i++) f.within(FLAT, [0, (i * TAU) / 8, 0], () => {
    const z = r * Math.cos(TAU / 16);
    const W = 2 * r * Math.sin(TAU / 16);
    f.within([0, 0, z], FLAT, () => {
      const holes = [{ u: 0, y: 35.4, w: 1.7, h: 7.2, n: i }];
      skin(f, 'ashlar', W, y0, y1, holes, { tone: STONE, cell: 4 });
      for (const h of holes) lit(f, h, { deep: 0.5 });
      f.block('stone', [0, 34.4, 0.1], [W + 0.1, 0.4, 0.5], FLAT, { bevel: 0.1, tone: STONE * 1.25 });
      f.block('stone', [0, y1, 0.14], [W + 0.2, 0.5, 0.6], FLAT, { bevel: 0.12, tone: STONE * 1.25 });
      gable(f, W * 0.92, y1 + 0.1, 3.2);
    });
    f.within([W / 2, 0, z], [0, TAU / 16, 0], () => { f.block('stone', [0, (y0 + y1) / 2, 0.1], [0.75, y1 - y0, 0.9], FLAT, { bevel: 0.08, tone: STONE * 1.05 }); pinnacle(f, [0, y1, 0.15], 5, 0.8); });
  });
  const [sy, sh, sr] = [y1 + 0.3, 27, 3.9];
  const rows = 42;
  for (let i = 0; i < rows; i++) f.tube('shingle', [[0, sy + (sh * i) / rows, 0], [0, sy + (sh * (i + 1.1)) / rows, 0]], [sr * (1 - i / rows) + 0.1, sr * (1 - Math.min(1, (i + 1.1) / rows)) + 0.02], 8, { cap: false, tone: 0.42 * (0.8 + 0.4 * f.r()) });
  for (let i = 0; i < 8; i++) f.tube('stone', [[sr * Math.cos((i * TAU) / 8), sy, sr * Math.sin((i * TAU) / 8)], [0, sy + sh, 0]], [0.15, 0.05], 5, { cap: false, tone: STONE * 1.3 });
  f.within([0, sy + sh, 0], FLAT, () => { finial(f, 5.4, 2.2); });
}
// the great door: orders of moulding, statues, the steps, torches and the door's leaves thrown open
function portal(f) {
  const h = { u: 0, y: 0, w: FRONT.w, h: FRONT.h };
  f.within([0, FLOORS[0], 28 + SKIN], FLAT, () => {
    for (let i = 0; i < 6; i++) { const o = outline(h, 0.18 + i * 0.3, 9); f.sweep(i % 2 ? 'stone' : 'stone', o.map(([x, y]) => [x, y, 0.05 + i * 0.16]), i % 2 ? 0.2 : 0.3, i % 2 ? 0.3 : 0.24, [0, 0, 1], { tone: STONE * (i % 2 ? 1.5 : 1.0) }); }
    for (const k of [-1, 1]) {
      for (let i = 0; i < 3; i++) f.tube('stone', [0, 0.25, 0.4, 2.9, 3.1, 3.3].map((y) => [k * (1.98 + i * 0.6), y, 0.36 + i * 0.32]), [0.24, 0.24, 0.13, 0.13, 0.22, 0.24], 9, { tone: STONE * 1.35 });

      f.within([k * 4.75, -FLOORS[0], 1.5], [0, 0, 0], () => { f.block('stone', [0, 0.6, 0], [1.5, 1.4, 1.5], FLAT, { bevel: 0.06, tone: STONE }); f.within([0, 1.3, 0], FLAT, () => bowl(f, 1.5, { power: 0.95, r: 0.5 })); f.mark('solid', FLAT, { w: 1.6, d: 1.6, high: 3 }); });
      f.within([k * 7.0, -FLOORS[0], 0.75], FLAT, () => { statue(f, 2.7, { wings: true, foot: 1.7, kind: 'stone', tone: 0.6 }); f.mark('solid', FLAT, { w: 1.1, d: 1.1, high: 3 }); });

      // candles up the steps, thickest at the top
      for (let i = 0; i < 6; i++) f.within([k * (3.9 - 0.12 * i), -FLOORS[0] + ((i + 1) * FLOORS[0]) / 7, 31.6 - 28 - SKIN - i * 0.34 - 0.02], FLAT, () => { for (let j = 0; j < 3; j++) candle(f, [f.jit(0.16), 0.0, f.jit(0.06)], 0.14 + 0.2 * f.r(), 0.026, f.r() < 0.2); if (i % 2) f.mark('lamp', [0, 0.45, 0.1], { power: 0.4, reach: 4 }); f.mark('thaw', FLAT, { reach: 0.35 }); });
      // the sides of the steps
      f.block('stone', [k * 4.75, -0.65, 2.9], [0.8, 1.5, 1.7], FLAT, { bevel: 0.08, tone: STONE * 1.1 });
    }
    f.within([0, FRONT.h + 0.9, 0.9], FLAT, () => gable(f, 7.6, -0.4, 4.6, { tone: STONE * 1.05 }));
    for (let i = 0; i < 7; i++) f.block('stone', [0, -FLOORS[0] + ((i + 1) * FLOORS[0]) / 14, (31.6 - 28 - SKIN) / 2 - (i * 0.34) / 2 + 0.1], [8.8, ((i + 1) * FLOORS[0]) / 7, 31.6 - 28 - SKIN - i * 0.34 + 0.2], FLAT, { bevel: 0.03, tone: STONE * (0.95 + 0.1 * f.r()) });
  });
}

// the walls of the house, each stretch of them open to the air
function walls(f) {
  for (const q of ROOMS) for (const side of ['n', 's', 'e', 'w']) {
    for (let b = 0; b < 3; b++) {
      if (!stands(q, b)) continue;
      const top = b === 2 ? topOf(q) : Math.min(BANDS[b][1], topOf(q));
      const last = topOf(q) <= BANDS[b][1] + 0.01 || b === 2;
      const over = (a, c) => { const m = (a + c) / 2; const [x, z] = { n: [m, q.z0 + 1], s: [m, q.z1 - 1], w: [q.x0 + 1, m], e: [q.x1 - 1, m] }[side]; return ROOMS.some((r) => r !== q && r.y > q.y + 1 && r.y < top + 1.2 && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1); };
      for (const [a0, b0] of bare(q, side, b)) {
        const x = side === 'n' || side === 's';
        // how far it runs on at an end: round an outer corner, up to the next room's wall, or short of a wing standing out there
        const on = (c, k) => { const line = { n: q.z0, s: q.z1, w: q.x0, e: q.x1 }[side]; const o = side === 's' || side === 'e' ? 0.5 : -0.5; const met = (d) => ROOMS.some((r) => { const [m, n] = x ? [c + 0.5 * k, line + d] : [line + d, c + 0.5 * k]; return r !== q && stands(r, b) && m > r.x0 && m < r.x1 && n > r.z0 && n < r.z1; }); return met(o) ? -SKIN : met(-o) ? 0 : SKIN; };
        const [ea, eb] = [on(a0, -1), on(b0, 1)];
        const mid = (a0 - ea + b0 + eb) / 2;
        const W = b0 + eb - a0 + ea;
        if (W < 0.1) continue;
        const p = { n: [mid, 0, q.z0 - SKIN], s: [mid, 0, q.z1 + SKIN], w: [q.x0 - SKIN, 0, mid], e: [q.x1 + SKIN, 0, mid] }[side];
        const u = (c) => ({ s: c - mid, n: mid - c, e: mid - c, w: c - mid })[side];
        const holes = [];
        for (const w of WINDOWS) if (w.room === q.id && w.side === side && w.c > a0 && w.c < b0 && w.y + w.h > BANDS[b][0] && w.y < top) holes.push({ u: u(w.c), y: w.y, w: w.w, h: w.h, n: w.n, open: w.open, great: w.great, from: b });
        if (b === 0) for (const d of OUTER) if (d.room === q.id && d.side === side && d.c > a0 && d.c < b0) holes.push({ u: u(d.c), y: q.y, w: d.w, h: d.h, door: true });
        f.within(p, [0, SIDES[side], 0], () => {
          skin(f, 'ashlar', W, BANDS[b][0], top, holes, { tone: STONE * (q.kind === 'stairs' ? 0.95 : 0.9), cell: 2.6 });
          for (const h of holes) {
            // a tall window is drawn once, from the band its sill is in
            if (h.y < BANDS[b][0]) continue;
            if (h.door) { reveal(f, 'stone', h, 0.95, { tone: STONE }); threshold(f, h, 0.92, { lift: 0.017, tone: STONE }); frame(f, h); } else if (h.open) { reveal(f, 'stone', h, 1.0, { tone: STONE * 1.1, sill: true }); frame(f, h); casements(f, h); f.mark('card', [h.u, h.y, -0.55], { w: h.w, h: h.h, room: q.id }); } else lit(f, h);
          }
          if (b === 0) {
            f.block('stone', [0, -0.35, 0.14], [W + 0.28, 1.9, 0.34], FLAT, { bevel: 0.1, tone: STONE * 0.85 });
            f.block('stone', [0, 0.72, 0.1], [W + 0.2, 0.26, 0.3], FLAT, { bevel: 0.1, tone: STONE * 1.2 });
            // what you bump into, but for the doors
            let runs = [[-W / 2, W / 2]];
            for (const h of holes) if (h.door) runs = runs.flatMap(([s, t]) => (h.u - h.w / 2 > s && h.u + h.w / 2 < t ? [[s, h.u - h.w / 2], [h.u + h.w / 2, t]] : [[s, t]]));
            for (const [s, t] of runs) f.within([(s + t) / 2, 0.3, -SKIN / 2 + 0.2], FLAT, () => f.mark('solid', FLAT, { w: t - s, d: SKIN + 0.3, high: 3.4 }));
          } else {
            // a stone band, stopping at the frames of the tall windows
            let runs = [[-W / 2 - 0.12, W / 2 + 0.12]];
            for (const h of holes) if (h.y - 0.3 < BANDS[b][0] + 0.15) runs = runs.flatMap(([s, t]) => [[s, Math.min(t, h.u - h.w / 2 - 0.16)], [Math.max(s, h.u + h.w / 2 + 0.16), t]].filter(([s1, t1]) => t1 - s1 > 0.06));
            for (const [s, t] of runs) f.block('stone', [(s + t) / 2, BANDS[b][0] - 0.02, 0.12], [t - s, 0.34, 0.36], FLAT, { bevel: Math.min(0.12, (t - s) / 3), tone: STONE * 1.2 });
          }
          if (last && !over(a0, b0)) {
            battle(f, 0, top, W + 0.1, { z: 0.1 });
            // a carved frieze under it
            const n = Math.round(W / 0.8);
            for (let i = 0; i < n; i++) f.stone('stone', [((i + 0.5) / n - 0.5) * W, top - 0.28, 0.1], [0.34, 0.3, 0.26], [0, 0, 0.78], { n: 2, round: 0.6, rough: 0.08, tone: STONE * 1.2 });
          }
          // buttresses at its ends and between its windows
          if (b === 0) {
            const at = [[a0 - ea + 0.5, ea], [b0 + eb - 0.5, eb]].filter(([, e]) => e >= 0).map(([c]) => u(c));
            const gaps = [...holes].sort((s, t) => s.u - t.u);
            for (let i = 1; i < gaps.length; i++) if (gaps[i].u - gaps[i - 1].u - gaps[i].w / 2 - gaps[i - 1].w / 2 > 1.5 && (i % 2 || W < 16)) at.push((gaps[i].u + gaps[i - 1].u) / 2);
            // the windows of every floor in this wall: a buttress steps aside for them, or ends under them
            const line = (r) => ({ n: r.z0, s: r.z1, w: r.x0, e: r.x1 })[side];
            const above = WINDOWS.filter((w) => w.side === side && w.c > a0 - 1 && w.c < b0 + 1 && line(ROOMS.find((r) => r.id === w.room)) === line(q)).map((w) => ({ u: u(w.c), y: w.y, half: w.w / 2 + 0.8 }));
            const stood = at.map((c) => { const by = [0, -0.35, 0.35, -0.7, 0.7, -1, 1].map((s) => c + s).find((v) => Math.abs(v) < W / 2 - 0.4 && above.every((w) => Math.abs(v - w.u) > w.half)); const under = above.filter((w) => Math.abs(c - w.u) <= w.half); return by !== undefined ? [by, 99] : [c, Math.min(99, ...under.map((w) => w.y - 1.1))]; });
            const roomTop = Math.max(...ROOMS.filter((r) => Math.min(r.x1, x ? b0 : q.x1) - Math.max(r.x0, x ? a0 : q.x0) > 0.5 && Math.min(r.z1, x ? q.z1 : b0) - Math.max(r.z0, x ? q.z0 : a0) > 0.5).map(topOf));
            if (q.kind !== 'hall') for (const [c, most] of stood) if (W > 3 && most > 4) buttress(f, c, Math.min(21.6, roomTop - 0.6, most), { w: 0.9, pin: most > 90 });
          }
        });
      }
    }
  }
}

// all of the house from outside
export function manorHouse(f) {
  walls(f);
  portal(f);
  for (const k of [-1, 1]) {
    f.within([(k * (FACE.x0 + FACE.x1)) / 2, 0, (FACE.z0 + FACE.z1) / 2], FLAT, () => { face(f, k); f.mark('solid', [0, 1, 0], { w: FACE.x1 - FACE.x0 + 1.4, d: FACE.z1 - FACE.z0 + 1.6, high: 4 }); });
    // the stair towers' tops and spires
    f.within([k * 61, 0, 5.5], FLAT, () => {
      for (const a of [-1, 1]) for (const b of [-1, 1]) turret(f, [a * 5.6, 21.7, b * 5.6], 32, 0.95, 5.4, { sides: 8, slits: 1 });
      roofPoint(f, 30.2, 11.4, 15);
    });
    for (const [x, z, h, c, r] of TURRETS) { turret(f, [k * x, -1.6, z], h, r, c, { turn: k }); f.within([k * x, 1, z], FLAT, () => f.mark('solid', FLAT, { w: x < 30 ? 2.6 : 4, d: x < 30 ? 2.6 : 4, high: 3 })); }
    turret(f, [k * 12.2, -1.6, -42], 21, 1.7, 8, { turn: k });
    f.within([k * 12.2, 1, -42], FLAT, () => f.mark('solid', FLAT, { w: 3.4, d: 3.4, high: 3 }));
    // the wings' roofs
    roof(f, [...(k > 0 ? [30, 56] : [-56, -30]), -19, 4], 22.4, 12, 'z');
    roof(f, [...(k > 0 ? [11, 30] : [-30, -11]), -11, 4], 22.4, 9.5, 'z');
    roof(f, k > 0 ? [30, 56, -33, -19] : [-56, -30, -37, -19], k > 0 ? 11.6 : 13.6, k > 0 ? 8 : 9.5, 'x');
    for (const [x, z, n] of [[24, 11.5, 3], [40, 11.5, 4], [52, 11.5, 3]]) stack(f, k * x, 29, z, n, 9.4);
    stack(f, k * 43, 30, -8, 4, 8, T);
    stack(f, k * 11.4, 27, -16, 3, 8, T);
    for (const x of [23.5, 31.5, 39.5, 47.5]) f.within([k * x, 24.4, 19.3], FLAT, () => dormer(f, Math.round(x)));
  }
  roof(f, [-56, 56, 3, 20], 22.4, 12.5, 'x');
  roof(f, [-10, 10, 8, 28.3], 22.4, 14.5, 'z', ['hip', 'gable']);
  roof(f, [-11, 11, -27, 4], 22.4, 12, 'z', ['hip', 'gable']);
  roof(f, [-11, 11, -41, -27], 15.4, 10, 'z', ['hip', 'gable']);
  // the front gable with its rose of light
  f.within([0, 0, 28 + SKIN], FLAT, () => {
    gable(f, 20.4, 22.2, 15.2);
    f.within([0, 28.4, 0.05], FLAT, () => {
      f.pane('lancet', ring(2.35, 24).slice(0, 24), 0.04, [3, 0]);
      for (const [r, w, d] of [[2.5, 0.4, 0.5], [2.05, 0.14, 0.24], [0.62, 0.18, 0.3]]) f.sweep('stone', ring(r, 28).map(([a, b]) => [a, b, 0]), w, d, [0, 0, 1], { closed: true, back: true, tone: STONE * 1.3 });
      for (let i = 0; i < 12; i++) f.within(FLAT, [0, 0, (i * TAU) / 12], () => { f.block('stone', [0, 1.35, 0.1], [0.12, 1.5, 0.2], FLAT, { bevel: 0.03, tone: STONE * 1.2 }); f.sweep('stone', outline({ w: 0.86, h: 0.6 }, 0, 4).map(([x, y]) => [x, y + 1.45, 0]), 0.08, 0.18, [0, 0, 1], { tone: STONE * 1.2 }); });
    });
  });
  f.within([0, 0, 5.5], FLAT, () => lantern(f));
  f.mark('lamp', [0, 7.4, 32], { power: 0.5, reach: 11 });
  ruin(f);
}
// a steep four-sided roof coming to a point
function roofPoint(f, y, w, h) {
  const rows = Math.round(h / 0.55);
  for (let i = 0; i < rows; i++) { const at = (t) => ((w / 2) * (1 - t) + 0.06) * Math.SQRT2; f.within(FLAT, [0, T / 2, 0], () => f.tube('shingle', [[0, y + (h * i) / rows, 0], [0, y + (h * (i + 1.1)) / rows, 0]], [at(i / rows) + 0.1, at(Math.min(1, (i + 1.1) / rows))], 4, { cap: i === 0, tone: 0.42 * (0.82 + 0.36 * f.r()) })); }
  f.within([0, y + h, 0], FLAT, () => finial(f, 4, 1.6));
}
