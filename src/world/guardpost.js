// A guard tower an army puts up in a day: four legs of angle steel bolted to plates, crossed braces, a grating deck, a hut of ribbed sheet behind sandbags, a caged ladder and a searchlight

import { drift } from './works.js';
import { POST, lean } from './postplan.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const OLIVE = [0.3, 0.36, 0.27];

// angle steel from a to b: two flanges, one facing n and one facing m
function angle(f, a, b, n, m, w = 0.13, tone = 1) {
  const at = (p, q, s) => p.map((v, i) => v + q[i] * s);
  f.plank('steel', at(a, m, -w / 2), at(b, m, -w / 2), w, 0.014, { n, tone, bevel: 0.003 });
  f.plank('steel', at(a, n, -w / 2), at(b, n, -w / 2), w, 0.014, { n: m, tone: 0.9 * tone, bevel: 0.003 });
}
// a ribbed sheet, its middle at p, w by h in the frame's wall plane
function ribbed(f, [x, y, z], w, h, tone) {
  const m = Math.max(2, Math.round(w / 0.15));
  const line = [[0, 1], [0.42, 1], [0.52, 0], [0.9, 0]];
  f.sheet('hull', (u, v) => {
    const k = Math.min(m * 4, Math.round(u * m * 4));
    const [q, up] = k === m * 4 ? [0, 1] : line[k % 4];
    return [x + ((Math.floor(k / 4) + q) / m - 0.5) * w, y + (v - 0.5) * h, z + 0.024 * up];
  }, m * 4, 2, { flip: true, w, d: h, tone, spread: 0 });
}
// a plate with bolts where members meet, facing n
function gusset(f, p, turn, s = 0.3) {
  f.within(p, [0, turn, 0], () => {
    f.block('steel', FLAT, [s, s, 0.016], [0, 0, 0.785], { bevel: 0.003, tone: 1.1 });
    f.fine(() => {
      for (const [a, b] of [[0, 0.32], [0.32, 0], [0, -0.32], [-0.32, 0], [0, 0]]) f.stone('iron', [a * s, b * s, 0.014], [0.034, 0.034, 0.022], FLAT, { n: 2, round: 0.6, rough: 0, tone: 1.8 });
    });
  });
}
// a drum of light in a yoke at p, turned on aim, a point in the frame's metres
export function searchlight(f, p, aim, { sweep = 0.42 } = {}) {
  const d = aim.map((v, i) => v - p[i]);
  f.within(p, [0, Math.atan2(-d[0], -d[2]), 0], () => {
    f.tube('steel', [[0, -0.95, 0], [0, -0.68, 0], [0, -0.62, 0], [0, -0.55, 0]], [0.09, 0.09, 0.2, 0.2], 14);
    for (const k of [-1, 1]) f.sweep('steel', [[0, -0.56, 0], [k * 0.42, -0.52, 0], [k * 0.52, -0.28, 0], [k * 0.52, 0.06, 0]], 0.1, 0.045, [0, 0, 1], { back: true });
    f.within(FLAT, [Math.atan2(d[1], Math.hypot(d[0], d[2])), 0, 0], () => {
      f.tube('steel', [[0, 0, 0.42], [0, 0, 0.38], [0, 0, 0.25], [0, 0, -0.3], [0, 0, -0.33], [0, 0, -0.41], [0, 0, -0.42]], [0.08, 0.28, 0.38, 0.42, 0.46, 0.46, 0.42], 26);
      f.tube('steel', [[-0.55, 0, 0], [0.55, 0, 0]], 0.03, 8);
      f.tube('glow:tube', [[0, 0, -0.405], [0, 0, -0.43]], 0.395, 26);
      for (let i = 0; i < 5; i++) { const x = -0.26 + i * 0.13; const y = Math.sqrt(0.176 - x * x); f.tube('steel', [[x, -y, -0.44], [x, y, -0.44]], 0.01, 5); }
      for (let i = 0; i < 6; i++) f.tube('steel', [[0, 0.34 - i * 0.015, 0.2 - i * 0.08], [0, 0.47, 0.2 - i * 0.08]], 0.018, 5);
      f.mark('beam', [0, 0, -0.47], { colour: 'tube', strength: 1.5, aim: [0, 0, -1], long: 26, wide: 4.6, sweep });
    });
  });
}

// the tower at (x, z) on ground y, its deck h up, its light turned on aim; the ladder is at its back
export function guardpost(f, x, z, y, h, aim) {
  const { r, jit } = f;
  const H = POST.half;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const sides = [[[-1, 1], [1, 1], 0], [[1, 1], [1, -1], Math.PI / 2], [[1, -1], [-1, -1], Math.PI], [[-1, -1], [-1, 1], -Math.PI / 2]];
  const at = ([i, k], v) => [i * lean(v, h), v, k * lean(v, h)];
  f.within([x, y, z], FLAT, () => {
    // feet: sleepers under a steel plate, pinned to the ground, and sandbags on them
    for (const c of corners) {
      const [a, , b] = at(c, 0);
      f.within([a, 0, b], FLAT, () => {
        for (const k of [-0.26, 0, 0.26]) f.block('dark', [k, -0.12, 0], [0.24, 0.5, 1], [0, jit(0.04), 0], { bevel: 0.02, tone: 1.1 });
        f.block('steel', [0, 0.145, 0], [0.5, 0.03, 0.5], FLAT, { bevel: 0.006 });
        for (const [p, q] of corners) f.tube('iron', [[p * 0.19, -0.1, q * 0.19], [p * 0.19, 0.24, q * 0.19]], 0.02, 6, { tone: 1.7 });
        for (let i = 0; i < 3; i++) f.stone('stone', [c[0] * 0.46 + jit(0.03), 0.18 + (i === 2 ? 0.15 : 0), (i - 0.5) * (i === 2 ? 0 : 0.5)], [0.34, 0.19, 0.52], [jit(0.08), jit(0.12), jit(0.06)], { n: 4, round: 0.72, rough: 0.05, tone: [1.12, 1.0, 0.78] });
      });
      angle(f, at(c, 0.14), at(c, h + 0.02), [0, 0, c[1]], [c[0], 0, 0], 0.16);
      gusset(f, at(c, h * 0.5).map((v, i) => v + (i === 2 ? c[1] * 0.012 : 0)), c[1] > 0 ? 0 : Math.PI, 0.26);
    }
    // braces: girts at each stage, and crossed angles between them
    const stage = 3;
    const up = (i) => mix(0.55, h - 0.16, i / stage);
    for (const [a, b, turn] of sides) {
      const n = [Math.round(Math.sin(turn)), 0, Math.round(Math.cos(turn))];
      const out = (p, s) => p.map((v, i) => v + n[i] * s);
      for (let i = 0; i <= stage; i++) angle(f, out(at(a, up(i)), 0.012), out(at(b, up(i)), 0.012), n, [0, 1, 0], 0.1);
      for (let i = 0; i < stage; i++) {
        f.plank('steel', out(at(a, up(i)), 0.03), out(at(b, up(i + 1)), 0.03), 0.075, 0.012, { n, bevel: 0.003, tone: 0.95 });
        f.plank('steel', out(at(b, up(i)), 0.044), out(at(a, up(i + 1)), 0.044), 0.075, 0.012, { n, bevel: 0.003, tone: 0.95 });
        const mid = at(a, (up(i) + up(i + 1)) / 2).map((v, j) => (v + at(b, (up(i) + up(i + 1)) / 2)[j]) / 2);
        gusset(f, out(mid, 0.056), turn, 0.17);
      }
    }
    // the deck: two beams, joists, a plate with a grid of treads, and a kerb
    const D = H + 0.42;
    for (const k of [-1, 1]) {
      f.block('steel', [0, h + 0.09, k * (H - 0.1)], [2 * D, 0.16, 0.022], FLAT, { bevel: 0.003 });
      for (const v of [0.01, 0.17]) f.block('steel', [0, h + v, k * (H - 0.1)], [2 * D, 0.016, 0.11], FLAT, { bevel: 0.003 });
    }
    for (let i = 0; i < 7; i++) f.block('steel', [mix(-D + 0.06, D - 0.06, i / 6), h + 0.22, 0], [0.05, 0.09, 2 * D], FLAT, { bevel: 0.004, tone: 0.9 });
    f.block('steel', [0, h + 0.275, 0.06], [2 * D, 0.02, 2 * D - 0.12], FLAT, { bevel: 0.004, tone: 0.85 });
    f.fine(() => { for (let i = 0; i < 34; i++) f.block('steel', [0, h + 0.29, mix(-D + 0.2, D - 0.08, i / 33)], [2 * D - 0.1, 0.01, 0.014], FLAT, { bevel: 0.002, tone: 1.2 }); });
    const top = h + 0.285;
    for (const [, , turn] of sides) f.within([0, top, 0], [0, turn, 0], () => {
      f.block('steel', [0, 0.06, D], [2 * D, 0.13, 0.014], FLAT, { bevel: 0.003 });
      // the rail outside the hut
      for (const v of [0.55, 1.05]) f.tube('steel', [[-D, v, D], [D, v, D]], 0.02, 7);
      for (let i = 0; i < 5; i++) f.tube('steel', [[mix(-D, D, i / 4), 0, D], [mix(-D, D, i / 4), 1.06, D]], 0.022, 7);
    });
    // the hut: ribbed sheets to the breast, sandbags inside them, a slot to look out of, and sheets under the eaves
    const W = H - 0.16;
    for (const [i, k] of corners) f.block('steel', [i * W, top + 1.1, k * W], [0.09, 2.22, 0.09], FLAT, { bevel: 0.008 });
    for (const [s, [, , turn]] of sides.entries()) f.within([0, top, 0], [0, turn, 0], () => f.within([0, 0, W], FLAT, () => {
      const back = s === 2;
      const runs = back ? [[-W, -0.36], [0.36, W]] : [[-W, W]];
      for (const [a, b] of runs) {
        ribbed(f, [(a + b) / 2, 0.53, 0.02], b - a, 1.04, OLIVE);
        f.block('steel', [(a + b) / 2, 1.06, 0.02], [b - a, 0.05, 0.1], FLAT, { bevel: 0.008 });
        const n = Math.max(1, Math.round((b - a) / 0.5));
        for (let i = 0; i < n; i++) f.stone('stone', [mix(a, b, (i + 0.5) / n), 1.16, 0.02], [(b - a) / n + 0.04, 0.19, 0.32], [jit(0.06), jit(0.08), jit(0.05)], { n: 4, round: 0.7, rough: 0.05, tone: [1.12 + jit(0.1), 1.0, 0.78] });
      }
      ribbed(f, [0, 2.05, 0.02], 2 * W, 0.34, OLIVE);
      if (!back) {
        // an armoured shutter propped open over the slot, and a pane behind it
        for (const e of [-0.68, 0.68]) f.within([e, 1.86, 0.06], [-0.95, 0, 0], () => f.block('armour', [0, -0.2, 0], [1.16, 0.4, 0.02], FLAT, { bevel: 0.005, tone: 0.9 }));
        for (const e of [-1.16, -0.2, 0.2, 1.16]) f.tube('iron', [[e, 1.3, 0.05], [e, 1.63, 0.34]], 0.01, 5, { tone: 1.6 });
      }
    }));
    // dark inside, with a red lamp for the night watch and a radio on its shelf
    f.block('void', [0, top + 0.55, 0], [2 * W - 0.3, 1.06, 2 * W - 0.3], FLAT, { bevel: 0.004 });
    f.block('void', [0, top + 2.1, 0], [2 * W - 0.1, 0.16, 2 * W - 0.1], FLAT, { bevel: 0.004 });
    f.tube('glow:red', [[-0.3, top + 1.98, 0], [0.3, top + 1.98, 0]], 0.03, 8);
    f.mark('slit', [0, top + 1.5, W]);
    // its roof: one slope of ribbed sheet on bearers, snow on it, icicles at the low edge
    const R = W + 0.42;
    f.within([0, top + 2.36, 0], [0.12, 0, 0], () => {
      for (const k of [-1, 0, 1]) f.block('steel', [k * W, -0.08, 0], [0.07, 0.12, 2 * R], FLAT, { bevel: 0.006 });
      f.within(FLAT, [-Math.PI / 2, 0, 0], () => ribbed(f, [0, 0, 0.02], 2 * R, 2 * R, OLIVE));
      f.block('steel', [0, -0.012, 0], [2 * R - 0.04, 0.016, 2 * R - 0.04], FLAT, { bevel: 0.003 });
      f.mantle([0, 0.05, 0], 2 * R, 2 * R, 0.34, FLAT, { over: 0.1, sharp: 3, nu: 20, nv: 20, bare: (a, b) => (Math.hypot(a - 0.95, b - 0.95) < 0.36 ? 0 : 1) });
      f.icicles([-R, -0.04, R], [R, -0.04, R], 16, 0.5);
    });
    // the light on a post by the hut's front corner, a horn, a whip aerial
    const eye = [0.95, top + 3.42, 0.95];
    f.tube('steel', [[0.95, top + 1.9, 0.95], [0.95, top + 2.56, 0.95]], 0.075, 12);
    searchlight(f, eye, [aim[0] - x, aim[1] - y, aim[2] - z]);
    f.tube('steel', [[-W, top + 2.2, W + 0.05], [-W, top + 2.9, W + 0.05]], 0.028, 7);
    f.within([-W, top + 2.86, W + 0.08], [-0.15, -0.4, 0], () => f.tube('paint', [[0, 0, -0.1], [0, 0, 0.02], [0, 0, 0.3], [0, 0, 0.36]], [0.07, 0.07, 0.17, 0.2], 14, { tone: [0.5, 0.53, 0.5] }));
    f.tube('steel', [[-W, top + 2.1, -W - 0.05], [-W - 0.02, top + 3.4, -W - 0.06], [-W - 0.12, top + 4.9, -W - 0.12]], [0.018, 0.011, 0.005], 5);
    // the ladder up its back in a cage of hoops, from the ground to the gap in the rail
    const foot = [0, 0.02, -lean(0, h) - 0.14];
    const head = [0, top + 1.05, -D - 0.12];
    const on = (v) => foot.map((p, i) => mix(p, head[i], v));
    for (const k of [-0.24, 0.24]) f.tube('steel', [foot, head].map((p) => [k, p[1], p[2]]), 0.026, 7);
    const rungs = Math.round((head[1] - 0.3) / 0.3);
    for (let i = 1; i < rungs; i++) { const p = on(i / rungs); f.tube('steel', [[-0.24, p[1], p[2]], [0.24, p[1], p[2]]], 0.015, 6); }
    const hoop = (v) => { const p = on(v); return Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (i / 10); return [0.36 * Math.cos(a), p[1], p[2] - 0.62 * Math.sin(a)]; }); };
    const from = 2.3 / head[1];
    for (let i = 0; i < 6; i++) { const q = hoop(mix(from, 1, i / 5)); f.tube('steel', [[0.24, q[0][1], q[0][2]], ...q, [-0.24, q[10][1], q[10][2]]], 0.013, 5); }
    for (const j of [2, 5, 8]) f.tube('steel', [hoop(from)[j], hoop(1)[j]], 0.012, 5);
    for (const v of [0.3, 0.62]) { const p = on(v); for (const k of [-0.24, 0.24]) f.tube('steel', [[k, p[1], p[2]], [k, p[1], -lean(p[1], h) - 0.01]], 0.014, 5); }
    // a camouflage net thrown over the front rail and laced to it
    f.sheet('linen', (u, v) => [mix(-D, D, u), mix(top + 1.05, top - 1.35 - 0.4 * Math.sin(u * 7 + 1), v), D + 0.035 + 0.05 * v * (1 + Math.sin(u * 17 + v * 6))], 30, 12, { w: 3.4, d: 2.4, tone: OLIVE, skip: (u, v) => Math.sin(u * 23 + v * 31) * Math.sin(u * 41 - v * 19) > 0.72 });
    for (let i = 0; i < 9; i++) f.tube('cloth', Array.from({ length: 9 }, (_, j) => [mix(-D, D, (i + 0.5) / 9) + 0.03 * Math.cos((j / 8) * TAU), top + 1.05 + 0.034 * Math.sin((j / 8) * TAU), D + 0.02 * Math.cos((j / 8) * TAU)]), 0.01, 4, { cap: false, tone: 0.5 });
  });
  for (const c of corners) drift(f, [x + c[0] * (lean(0, h) + 0.2), y - 0.05, z + c[1] * (lean(0, h) + 0.2)], 1.7, 1.4, 0.26 + 0.1 * r(), r() * TAU);
}
