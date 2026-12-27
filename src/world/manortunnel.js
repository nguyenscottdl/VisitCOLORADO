// The way up to the manor: a long cobbled tunnel lit by torches, the shaft at its end, and the iron cage that climbs it

import { quadrant, LEVER } from './levers.js';
import { TUNNEL, SHAFT, FOOT } from './manorplan.js';
import { WICKET, torch, scroll, spear } from './oldgate.js';
import { chain } from './works.js';
import { ring } from './halls.js';
import { FLAT, GILT, TAU, mix, outline, mould, sconce } from './manorkit.js';

const T = Math.PI / 2;
const HALF = TUNNEL.w / 2;
const SPRING = 2.9;
// the tunnel's inner line from its left foot over to its right, t 0..1
const RISE = TUNNEL.h - SPRING;
function over(t) {
  const l = SPRING / (SPRING * 2 + 8.4);
  if (t < l) return [-HALF, (SPRING * t) / l];
  if (t > 1 - l) return [HALF, (SPRING * (1 - t)) / l];
  const a = Math.PI * (1 - (t - l) / (1 - 2 * l));
  return [HALF * Math.cos(a), SPRING + RISE * Math.sin(a) ** 0.92];
}
const OPEN = SHAFT.room + 0.12;

// the shaft from y0 to y1, a square of cobbles w wide round the cage's way, its front open up to gate
function shaft(f, y0, y1, gate = 0) {
  const w = OPEN + 0.12;
  const wall = (ry, lo) => f.within(FLAT, [0, ry, 0], () => f.sheet('cobble', (u, v) => [mix(-w, w, u), mix(lo, y1, v), -w], 3, Math.round((y1 - lo) / 1.6), { w: 2 * w, d: y1 - lo, flip: true, tone: 0.95, spread: 0.02 }));
  for (const ry of [0, T, -T]) wall(ry, y0);
  wall(Math.PI, y0 + gate);
  // the rails it climbs, and rings of iron round it
  for (const k of [-1, 1]) f.block('iron', [k * (w - 0.07), (y0 + y1) / 2, 0], [0.14, y1 - y0, 0.2], FLAT, { bevel: 0.02, tone: 1.6 });
  for (let y = Math.ceil((y0 + 4) / 6) * 6; y < y1 - 1; y += 6) for (let i = 0; i < 4; i++) if (i !== 2 || y > y0 + gate) f.within([0, y, 0], [0, i * T, 0], () => f.block('stone', [0, 0, -w + 0.06], [2 * w, 0.34, 0.2], FLAT, { bevel: 0.05, tone: 0.5 }));
}

export function tunnel(f) {
  const L = TUNNEL.long;
  f.within([TUNNEL.x, 0, 0], FLAT, () => {
    // walls and vault, a little uneven, and a floor worn down its middle
    const E = L + 0.95;
    for (let k = 0; k < 6; k++) {
      const [a, b] = [mix(1.2, -E, k / 6), mix(1.2, -E, (k + 1) / 6)];
      f.sheet('cobble', (u, v) => {
        const [x, y] = over(u);
        const z = mix(a, b, v);
        const e = 1 + 0.018 * Math.sin(z * 0.9 + x) + 0.014 * Math.sin(z * 2.3 + y * 2);
        return [x * e, y * (y > SPRING ? e : 1), z];
      }, 30, 14, { w: 14, d: L / 6, tone: 1, spread: 0.02 });
      f.sheet('cobble', (u, v) => { const x = mix(-HALF - 0.1, HALF + 0.1, u); return [x, -0.012 - 0.05 * Math.exp(-(x * x) / 1.4), mix(a, b, v)]; }, 10, 10, { w: 7, d: L / 6, tone: 0.86, spread: 0.02, flip: true });
    }
    // a kerb of worn stones along both walls
    for (const k of [-1, 1]) for (let i = 0, z = 0.8; z > -E; i++) {
      const l = 0.7 + 0.6 * f.r();
      f.block('stone', [k * (HALF - 0.2), 0.03, z - l / 2], [0.46, 0.14, l - 0.02], [0, 0, f.jit(0.03)], { bevel: 0.04, tone: 0.44 + 0.14 * f.r() });
      z -= l;
    }
    // pillars and ribs over them, torches between
    for (let i = 0; i < Math.floor((L - 3) / 6); i++) {
      const z = -6 - i * 6;
      f.sweep('stone', Array.from({ length: 29 }, (_, j) => { const [x, y] = over(j / 28); return [x * 0.985, y, z]; }), 0.62, 0.3, [0, 0, 1], { tone: 0.62 });
      f.sweep('stone', Array.from({ length: 29 }, (_, j) => { const [x, y] = over(j / 28); return [x * 0.95, y < SPRING ? y : SPRING + (y - SPRING) * 0.95, z + 0.05]; }), 0.24, 0.2, [0, 0, 1], { tone: 0.74 });
      for (const k of [-1, 1]) {
        const X = k * (HALF - 0.14);
        f.block('stone', [X, 0.3, z + 0.12], [0.66, 0.6, 0.86], FLAT, { bevel: 0.07, tone: 0.6 });
        f.tube('stone', [0.6, 0.7, 0.82, SPRING - 0.5, SPRING - 0.4, SPRING - 0.1, SPRING].map((y) => [X, y, z + 0.12]), [0.34, 0.34, 0.24, 0.23, 0.34, 0.42, 0.42], 10, { tone: 0.66 });

      }
      f.stone('stone', [0, TUNNEL.h - 0.24, z + 0.1], [0.5, 0.5, 0.56], [0, 0, 0.78], { n: 3, round: 0.5, rough: 0.05, tone: 0.8 });
    }
    for (let i = 0; i < 12; i++) for (const k of [-1, 1]) {
      const z = -3 - i * 8 - (k > 0 ? 0 : 4);
      if (z < -L + 2) continue;
      f.within([k * (HALF - 0.02), 2.0, z], [0, -k * T, 0], () => torch(f, [0, 0, 0], 0, { size: 0.62, long: 0.6 }));
      f.mark('lamp', [k * (HALF - 0.75), 2.75, z], { power: 0.5, reach: 5.4 });
    }
    // where you came in: the back of the great door, the small one shut in it
    f.within([0, 0, 0.9], [0, Math.PI, 0], () => {
      for (let i = 0; i < 14; i++) f.plank('dark', [mix(-HALF, HALF, (i + 0.5) / 14), -0.05, 0], [mix(-HALF, HALF, (i + 0.5) / 14), TUNNEL.h, 0], HALF / 7 - 0.012, 0.12, { n: [0, 0, 1], tone: 0.7 });
      // its bars, the lowest stopping at the small door, and steel where its two leaves meet
      const door = -WICKET.x;
      for (const [y, a, b] of [[0.7, -HALF, door - 0.7], [0.7, door + 0.7, HALF], [2.7, -HALF, HALF], [4.6, -HALF, HALF]]) f.block('iron', [(a + b) / 2, y, 0.09], [b - a, 0.2, 0.06], FLAT, { bevel: 0.015, tone: 1.6 });
      for (const k of [-1, 1]) f.block('steel', [k * 0.11, TUNNEL.h / 2, 0.075], [0.2, TUNNEL.h, 0.04], FLAT, { bevel: 0.01, tone: 0.7 });
      for (const y of [0.7, 2.7, 4.6]) for (let i = 0; i < 16; i++) if (y > 1 || Math.abs(mix(-HALF, HALF, (i + 0.5) / 16) - door) > 0.76) f.stone('iron', [mix(-HALF, HALF, (i + 0.5) / 16), y, 0.13], [0.09, 0.09, 0.07], FLAT, { n: 2, round: 1, rough: 0, tone: 1.8 });
      f.within([door, 0, 0.1], FLAT, () => {
        f.block('dark', [0, 1.14, 0], [1.16, 2.24, 0.02], FLAT, { bevel: 0.002, tone: 0.3 });
        for (const [x, w] of [[-0.62, 0.12], [0.62, 0.12]]) f.block('iron', [x, 1.15, 0.03], [w, 2.4, 0.09], FLAT, { bevel: 0.02, tone: 1.6 });
        f.block('iron', [0, 2.32, 0.03], [1.36, 0.12, 0.09], FLAT, { bevel: 0.02, tone: 1.6 });
        for (let i = 0; i < 5; i++) f.plank('dark', [-0.45 + i * 0.225, 0.03, 0.05], [-0.45 + i * 0.225, 2.24, 0.05], 0.219, 0.06, { n: [0, 0, 1], tone: 0.95 + f.jit(0.1) });
        // two bars across it, a long hinge on each, a bolt drawn back and its ring
        for (const y of [0.42, 1.86]) { f.plank('dark', [-0.54, y, 0.1], [0.54, y, 0.1], 0.18, 0.05, { n: [0, 0, 1], tone: 0.8 }); f.plank('iron', [-0.6, y, 0.135], [0.34, y, 0.135], 0.075, 0.022, { n: [0, 0, 1], tone: 1.7 }); for (let i = 0; i < 5; i++) f.stone('iron', [-0.46 + i * 0.18, y, 0.15], [0.045, 0.045, 0.035], FLAT, { n: 2, round: 1, rough: 0, tone: 2 }); }
        f.block('iron', [0.4, 1.16, 0.09], [0.24, 0.14, 0.03], FLAT, { bevel: 0.008, tone: 1.6 });
        f.tube('steel', [[0.22, 1.16, 0.12], [0.5, 1.16, 0.12]], 0.018, 8, { tone: 1.5 });
        f.tube('brass', ring(0.075, 14).map(([a, b]) => [a + 0.4, b + 0.98, 0.115]), 0.013, 6, { cap: false, tone: 0.8 });
      });
    });
    // the end wall round the shaft's mouth, with a gothic arch and spears over it
    f.within([0, 0, FOOT.z + OPEN + 0.12], FLAT, () => {
      const arch = { w: 2 * OPEN + 0.1, h: 4.4 };
      const pts = outline({ ...arch }, 0, 10);
      f.sheet('cobble', (u, v) => {
        const s = u * (pts.length - 1);
        const i = Math.min(pts.length - 2, Math.floor(s));
        const p = [mix(pts[i][0], pts[i + 1][0], s - i), mix(pts[i][1], pts[i + 1][1], s - i)];
        const q = over(u);
        return [mix(p[0], q[0] * 1.08, v), mix(p[1], q[1] * 1.08, v), 0];
      }, 44, 5, { w: 12, d: 3, tone: 0.95, flip: true });
      // the sill you step over into the cage
      f.block('stone', [0, -0.33, -0.02], [2 * OPEN + 0.5, 0.62, 0.3], FLAT, { bevel: 0.03, tone: 0.5 });
      for (const [e, w, d, t] of [[0.12, 0.34, 0.34, 0.7], [0.4, 0.2, 0.22, 0.82]]) mould(f, 'stone', { u: 0, y: 0, ...arch }, e, w, d, { tone: t });
      f.within([0, 5.15, 0.1], FLAT, () => { for (const k of [-1, 1]) scroll(f, [k * 0.5, 0.1, 0.04], 0.42, { way: k, from: k > 0 ? Math.PI : 0 }); spear(f, [0, -0.2, 0.05], 1.3); });
      for (const k of [-1, 1]) { f.within([k * 2.45, 2.2, 0.02], FLAT, () => torch(f, [0, 0, 0], 0, { size: 0.8, long: 0.7 })); f.mark('lamp', [k * 2.45, 3, 0.9], { power: 0.6, reach: 6.5 }); }
    });
    // rubbish of years: fallen cobbles, a broken barrel, puddles
    for (let i = 0; i < 46; i++) { const k = f.r() < 0.5 ? -1 : 1; f.stone('cobble', [k * (HALF - 0.5 - 0.5 * f.r()), 0.05, -2 - f.r() * (L - 6)], [0.2 + 0.16 * f.r(), 0.15, 0.2 + 0.14 * f.r()], [f.r(), f.r() * 6, 0], { n: 2, round: 0.75, rough: 0.12 }); }
    for (let i = 0; i < 9; i++) { const [x, z, a, b] = [f.jit(2.3), -6 - i * 10 - f.r() * 5, 0.4 + 0.7 * f.r(), 0.7 + f.r()]; f.sheet('puddle', (u, v) => { const t = u * TAU; const q = v * (0.8 + 0.2 * Math.sin(3 * t + i) + 0.1 * Math.sin(5 * t)); return [x + a * q * Math.cos(t), -0.004 + 0.004 * v, z + b * q * Math.sin(t)]; }, 18, 2, { w: 1, d: 1 }); }
  });
}
// the shaft over the lift's foot
export const tower = (f) => f.within([FOOT.x, 0, FOOT.z], FLAT, () => {
  shaft(f, -0.6, 42, 5);
  f.sheet('cobble', (u, v) => [mix(-OPEN, OPEN, u) * 1.1, -0.5, mix(-OPEN, OPEN, v) * 1.1], 2, 2, { w: 3, d: 3 });
  f.mark('lamp', [0, 5.4, 0.9], { power: 0.4, reach: 7 });
});
// and the top of it, under the lodge
export const well = (f) => f.within([0, 0, 128], FLAT, () => { shaft(f, -34, -0.02); });

// the cage: oak panels to the hip on three sides with ironwork over them, a boarded ceiling under an iron dome, a folded gate; its open side faces +z
export function lift(f) {
  const h = SHAFT.room;
  const H = 2.5;
  const e = h - 0.06;
  // floor boards on their frame, a worn carpet
  for (let i = 0; i < 10; i++) f.plank('dark', [-h, -0.04, -h + (i + 0.5) * (h / 5)], [h, -0.04, -h + (i + 0.5) * (h / 5)], h / 5 - 0.008, 0.07, { tone: 0.9 });
  f.block('velvet', [0, 0.004, 0.05], [1.8, 0.014, 2.3], FLAT, { bevel: 0.004, tone: [0.16, 0.012, 0.02] });
  for (const k of [-1, 1]) f.block('velvet', [k * 0.82, 0.006, 0.05], [0.05, 0.016, 2.24], FLAT, { bevel: 0.004, tone: [0.42, 0.3, 0.12] });
  for (const k of [-1, 1]) for (const a of [0, T]) f.within(FLAT, [0, a, 0], () => f.block('iron', [0, -0.16, k * (h - 0.05)], [2 * h, 0.2, 0.12], FLAT, { bevel: 0.02, tone: 1.6 }));
  // turned posts at its corners
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const [x, z] = [a * e, b * e];
    f.tube('iron', [[x, -0.1, z], [x, 0.03, z], [x, 0.09, z], [x, 0.13, z], [x, H, z]], [0.1, 0.1, 0.085, 0.052, 0.05], 14, { tone: 1.7 });
    for (const y of [1.04, 1.9]) f.tube('brass', [y - 0.06, y - 0.03, y, y + 0.03, y + 0.06].map((q) => [x, q, z]), [0.052, 0.066, 0.078, 0.066, 0.052], 14, { tone: GILT });
    f.tube('iron', [[x, H, z], [x, H + 0.1, z], [x, H + 0.16, z], [x, H + 0.34, z]], [0.07, 0.05, 0.075, 0.01], 12, { tone: 1.7 });
  }
  for (const ry of [T, Math.PI, -T]) f.within(FLAT, [0, ry, 0], () => {
    const W = 2 * e - 0.08;
    // oak below: a board with raised panels on both its faces, a foot and a cap
    f.block('dark', [0, 0.52, e], [W, 1.0, 0.05], FLAT, { bevel: 0.006, tone: 0.72 });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const x = ((i - 1.5) * W) / 4;
      f.block('dark', [x, 0.54, e + s * 0.03], [W / 4 - 0.1, 0.72, 0.024], FLAT, { bevel: 0.012, tone: 0.95 });
      f.block('dark', [x, 0.54, e + s * 0.042], [W / 4 - 0.22, 0.6, 0.024], FLAT, { bevel: 0.012, tone: 0.82 });
    }
    f.block('dark', [0, 0.08, e], [W, 0.14, 0.09], FLAT, { bevel: 0.02, tone: 0.66 });
    f.block('dark', [0, 1.04, e], [W, 0.07, 0.13], FLAT, { bevel: 0.024, tone: 0.8 });
    f.block('brass', [0, 0.985, e - 0.052], [W, 0.022, 0.012], FLAT, { bevel: 0.004, tone: GILT });
    // iron over it: rails, bars with a collar on each, curls riveted to every other one, a row of rings
    for (const [y, q] of [[1.9, 0.024], [H - 0.02, 0.03]]) f.tube('iron', [[-W / 2, y, e], [W / 2, y, e]], q, 10, { tone: 1.7 });
    const n = 12;
    for (let i = 1; i < n; i++) {
      const x = mix(-e, e, i / n);
      f.tube('iron', [[x, 1.05, e], [x, 1.9, e]], 0.0135, 8, { cap: false, tone: 1.7 });
      f.tube('brass', [[x, 1.45, e], [x, 1.475, e], [x, 1.5, e]], [0.016, 0.026, 0.016], 10, { tone: GILT });
      if (i % 2) for (const [y, j] of [[1.22, 1], [1.73, -1]]) for (const k of [-1, 1]) f.tube('iron', [[x + k * 0.012, y - j * 0.11, e], [x + k * 0.012, y - j * 0.05, e], ...Array.from({ length: 20 }, (_, m) => { const t = m / 19; const a = Math.PI - j * t * 5; const q = 0.074 * (1 - 0.74 * t); return [x + k * (0.086 + q * Math.cos(a)), y + q * Math.sin(a), e]; })], (t) => 0.0125 * (1 - 0.3 * t), 7, { tone: 1.7 });
    }
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.56;
      f.sweep('iron', ring(0.27, 30).map(([a, b]) => [a + x, 2.19 + b, e]), 0.026, 0.03, [0, 0, 1], { closed: true, back: true, tone: 1.7 });
      f.sweep('iron', ring(0.12, 22).map(([a, b]) => [a + x, 2.19 + b, e]), 0.02, 0.026, [0, 0, 1], { closed: true, back: true, tone: 1.7 });
      for (let j = 0; j < 4; j++) { const a = (j * Math.PI) / 2 + Math.PI / 4; f.tube('iron', [[x + 0.12 * Math.cos(a), 2.19 + 0.12 * Math.sin(a), e], [x + 0.27 * Math.cos(a), 2.19 + 0.27 * Math.sin(a), e]], 0.011, 6, { cap: false, tone: 1.7 }); }
      f.stone('brass', [x, 2.19, e], [0.07, 0.07, 0.05], FLAT, { n: 4, round: 1, rough: 0, tone: GILT });
      for (let j = 0; j < 4; j++) { const a = (j * Math.PI) / 2 + Math.PI / 4; f.tube('iron', [[x, 2.19, e], [x + 0.12 * Math.cos(a), 2.19 + 0.12 * Math.sin(a), e]], 0.009, 6, { cap: false, tone: 1.7 }); }
    }
  });
  // over the way in: a carved board under the ceiling, its raven's shield bolted on
  f.block('dark', [0, H - 0.16, e], [2 * e - 0.06, 0.34, 0.07], FLAT, { bevel: 0.014, tone: 0.8 });
  for (const y of [H - 0.31, H - 0.02]) f.block('brass', [0, y, e], [2 * e - 0.06, 0.022, 0.09], FLAT, { bevel: 0.005, tone: GILT });
  for (const s of [-1, 1]) f.within([0, H - 0.165, e + s * 0.035], [0, s > 0 ? 0 : Math.PI, 0], () => {
    f.tablet('brass', [[-0.13, 0.12], [0.13, 0.12], [0.13, -0.02], [0, -0.14], [-0.13, -0.02]], 0.03, { z: 0.024, bevel: 0.012, tone: GILT });
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) f.tablet('dark', [[k * (0.3 + i * 0.34), 0.09], [k * (0.42 + i * 0.34), 0], [k * (0.3 + i * 0.34), -0.09], [k * (0.18 + i * 0.34), 0]], 0.02, { z: 0.016, bevel: 0.01, tone: 1.1 });
  });
  // its folding gate, pushed back against the left post
  for (let i = 0; i < 7; i++) f.block('iron', [-e + 0.1 + i * 0.052, 1.1, e - 0.07], [0.014, 2.08, 0.026], FLAT, { bevel: 0.004, tone: 1.6 });
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) for (const s of [-1, 1]) f.plank('iron', [-e + 0.1 + i * 0.052, 0.2 + j * 0.31 + (s > 0 ? 0 : 0.28), e - 0.07 + s * 0.016], [-e + 0.1 + (i + 1) * 0.052, 0.2 + j * 0.31 + (s > 0 ? 0.28 : 0), e - 0.07 + s * 0.016], 0.018, 0.006, { n: [0, 0, 1], tone: 1.5 });
  f.block('brass', [-e + 0.42, 1.1, e - 0.07], [0.034, 0.3, 0.07], FLAT, { bevel: 0.012, tone: GILT });
  f.block('iron', [0, 0.004, e - 0.07], [2 * e - 0.1, 0.016, 0.06], FLAT, { bevel: 0.004, tone: 1.4 });
  // the ceiling: boards between beams, and the dome of plates and ribs over them
  f.block('dark', [0, H + 0.05, 0], [2 * e, 0.05, 2 * e], FLAT, { bevel: 0.008, tone: 0.62 });
  for (const x of [-0.99, -0.33, 0.33, 0.99]) f.block('dark', [x, H + 0.005, 0], [0.09, 0.07, 2 * e], FLAT, { bevel: 0.014, tone: 0.82 });
  for (const z of [-0.99, -0.33, 0.33, 0.99]) f.block('dark', [0, H + 0.01, z], [2 * e, 0.06, 0.09], FLAT, { bevel: 0.014, tone: 0.82 });
  const dome = (a, t) => { const R = e / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); const q = R * Math.cos(t * T) ** 0.7; return [q * Math.cos(a), H + 0.06 + 0.9 * Math.sin(t * T), q * Math.sin(a)]; };
  f.sheet('lead', (u, v) => dome(-u * TAU, v * 0.97), 48, 10, { w: 8, d: 2, tone: 0.8 });
  for (let i = 0; i < 12; i++) f.tube('iron', Array.from({ length: 12 }, (_, j) => dome((i / 12) * TAU, j / 11)), 0.026, 8, { cap: false, tone: 1.7 });
  f.tube('brass', [[0, H + 0.86, 0], [0, H + 1.0, 0], [0, H + 1.12, 0]], [0.14, 0.2, 0.05], 18, { tone: GILT });
  f.tube('iron', ring(0.14, 22).map(([a, b]) => [a, H + 1.24 + b, 0]), 0.03, 9, { cap: false, tone: 1.6 });
  chain(f, [0, H + 1.36, 0], [0, H + 26, 0], 0.08);
  // a lantern screwed to the middle of the ceiling: rose, stem, a roof of brass, six panes round the flame
  f.within([0, H, 0], FLAT, () => {
    f.tube('brass', [[0, 0.03, 0], [0, 0.0, 0], [0, -0.03, 0], [0, -0.05, 0]], [0.17, 0.16, 0.09, 0.03], 24, { tone: GILT });
    f.tube('brass', [[0, -0.04, 0], [0, -0.2, 0]], 0.022, 12, { tone: GILT });
    f.tube('brass', [[0, -0.17, 0], [0, -0.22, 0], [0, -0.3, 0], [0, -0.32, 0]], [0.03, 0.08, 0.19, 0.19], 6, { tone: GILT });
    f.tube('brass', [[0, -0.63, 0], [0, -0.6, 0], [0, -0.58, 0]], [0.06, 0.15, 0.17], 6, { tone: GILT });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; f.tube('brass', [[0.165 * Math.cos(a), -0.59, 0.165 * Math.sin(a)], [0.18 * Math.cos(a), -0.31, 0.18 * Math.sin(a)]], 0.012, 6, { tone: GILT }); }
    f.tube('glow:candle', [[0, -0.57, 0], [0, -0.34, 0]], [0.07, 0.085], 12);
  });
  // two sconces on iron plates between the rails of its back
  for (const k of [-1, 1]) {
    f.block('iron', [k * 0.98, 1.48, -e + 0.02], [0.07, 0.88, 0.03], FLAT, { bevel: 0.01, tone: 1.6 });
    sconce(f, k * 0.98, 1.5, { z: -e + 0.03, power: 0.24, reach: 2.6 });
  }
  // the lever's post, bolted through to the oak beside it
  quadrant(f, LEVER.manor);
  for (const y of [0.16, 0.44]) f.block('iron', [LEVER.manor[0] + 0.13, y, LEVER.manor[2]], [0.16, 0.05, 0.16], FLAT, { bevel: 0.01, tone: 1.7 });
}
