// What a whole court left standing about the manor's grounds: its guests in stone, supper on the lawns, a game of chess, tents, the guard's yard, the masons' and the wood yard

import { DECOR } from './gardenplan.js';
import { FLAT, GILT, TAU, mix, candle, headAt, outline } from './manorkit.js';
import { place, dish } from './manorgoods.js';
import { pool, skull, coffin, raven, web } from './manordread.js';
import { bench, lantern, urn } from './manorgrounds.js';
import { coach } from './oldgate.js';
import { ring, archPts } from './halls.js';
import { chain } from './works.js';

export { stable } from './manorstable.js';

const T = Math.PI / 2;
const STONE = 0.62;
const pick = (list, t) => { let i = 1; while (i < list.length - 1 && list[i][0] < t) i++; const [[a, p], [b, q]] = [list[i - 1], list[i]]; const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return mix(p, q, k * k * (3 - 2 * k)); };
const solid = (f, w, d, high) => f.mark('solid', FLAT, { w, d, high });
const turned = (f, kind, rad, o = {}) => f.tube(kind, rad.map(([y]) => [0, y, 0]), rad.map(([, r]) => r), o.n ?? 12, { tone: o.tone ?? STONE });
const lamp = (f, y, power, reach) => f.mark('lamp', [0, y, 0], { power, reach });

// one of the guests: a gown or a long coat of stone in folds, a hat, a hood or hair up, and no face
const GOWN = [[0, 0.5], [0.06, 0.48], [0.3, 0.3], [0.54, 0.14], [0.6, 0.13], [0.72, 0.19], [0.8, 0.17], [0.86, 0.065], [1, 0.055]];
const COAT = [[0, 0.24], [0.05, 0.23], [0.36, 0.22], [0.58, 0.165], [0.72, 0.215], [0.8, 0.2], [0.86, 0.075], [1, 0.06]];
export function guest(f, k = 0) {
  const lady = k % 2 === 1;
  const small = k === 6 ? 0.68 : 1;
  const H = (lady ? 1.62 : 1.74) * small * (1 + f.jit(0.03));
  const seed = 20 * f.r();
  const tone = STONE * (0.8 + 0.35 * f.r());
  const wide = lady ? GOWN : COAT;
  f.block('stone', [0, 0.03, 0], [lady ? 0.98 : 0.72, 0.16, 0.72], FLAT, { bevel: 0.03, tone: tone * 0.8 });
  f.within([0, 0.1, 0], [f.jit(0.025), 0, f.jit(0.025)], () => {
    f.sheet('gothic', (u, v) => {
      const a = u * TAU;
      const q = small * pick(wide, v) * (1 + (lady ? 0.13 : 0.06) * (1 - v) * Math.cos(8 * a + seed + 2 * v));
      return [q * Math.cos(a), v * H * 0.87, q * (lady ? 0.92 : 0.72) * Math.sin(a)];
    }, 24, 13, { w: 2, d: 1.6, loop: true, tone: tone * 1.5, shade: (u, v) => 0.8 + 0.3 * Math.cos(8 * u * TAU + seed + 2 * v) * (1 - v) });
    // some have lost their heads
    if (k !== 7) {
      f.stone('gothic', [0, H * 0.925, 0.012], [0.165 * small, 0.235 * small, 0.2 * small], [0.12, 0, 0], { n: 3, round: 1, rough: 0.02, tone: tone * 1.5 });
      if (k === 2 || k === 4) turned(f, 'gothic', [[H * 0.965, 0.19], [H * 0.975, 0.19], [H * 0.98, 0.1], [H * 1.1, 0.105], [H * 1.105, 0.02]], { n: 14, tone: tone * 1.3 });
      else if (lady) f.stone('gothic', [0, H * 1.0, -0.06], [0.15, 0.16, 0.17], FLAT, { n: 3, round: 1, rough: 0.05, tone: tone * 1.35 });
      else f.sheet('gothic', (u, v) => { const [a, e] = [mix(-2.5, 2.5, u) - T, mix(-1.1, T, v)]; return [0.135 * small * Math.cos(e) * Math.cos(a), H * 0.93 + 0.16 * small * Math.sin(e), 0.15 * small * Math.cos(e) * Math.sin(a) - 0.005]; }, 12, 7, { w: 0.6, d: 0.4, tone: tone * 1.2 });
    } else f.stone('gothic', [0.5, 0.02, 0.35], [0.17, 0.2, 0.22], [1.4, 0.6, 0], { n: 3, round: 1, rough: 0.02, tone: tone * 1.5 });
    const y = H * 0.7;
    const arm = (s, elbow, hand) => { f.tube('gothic', [[s * 0.17 * small, y, 0], elbow, hand], [0.062 * small, 0.055 * small, 0.032 * small], 7, { tone: tone * 1.45 }); f.stone('gothic', hand, [0.075 * small, 0.06 * small, 0.09 * small], FLAT, { n: 2, round: 1, rough: 0.05, tone: tone * 1.5 }); };
    if (k >= 8) { arm(-1, [-0.36, H * 0.6, 0.16], [-0.34, H * 0.66, 0.42]); arm(1, [0.3, H * 0.56, 0.16], [0.16, H * 0.58, 0.42]); }
    else if (k === 5) { arm(-1, [-0.32, H * 0.55, 0.2], [-0.02, H * 0.62, 0.32]); arm(1, [0.36, H * 0.52, 0.14], [0.3, H * 0.44, 0.34]); f.within([-0.08, H * 0.66, 0.24], [0.5, 0.5, 0.9], () => { f.stone('dark', FLAT, [0.2, 0.34, 0.07], FLAT, { n: 3, round: 0.8, rough: 0, tone: 0.8 }); f.plank('dark', [0, 0.1, 0], [0, 0.48, 0], 0.03, 0.03, { tone: 0.7 }); }); }
    else if (k === 3) { arm(-1, [-0.3, H * 0.54, 0.1], [-0.14, H * 0.52, 0.27]); arm(1, [0.3, H * 0.54, 0.1], [0.14, H * 0.52, 0.27]); skull(f, [0, H * 0.53, 0.32], 0, { s: 0.17 }); }
    else if (k === 2) { arm(-1, [-0.28, H * 0.5, 0.02], [-0.3, H * 0.4, 0.14]); arm(1, [0.32, H * 0.52, 0.1], [0.34, H * 0.44, 0.3]); f.tube('iron', [[0.34, 0, 0.32], [0.34, H * 0.46, 0.3]], 0.014, 6, { tone: 1.6 }); }
    else { arm(-1, [-0.27, H * 0.52, 0.02], [-0.12, H * 0.45, 0.24]); arm(1, [0.27, H * 0.52, 0.02], [0.12, H * 0.45, 0.24]); }
  });
  solid(f, lady ? 0.9 : 0.6, 0.6, 1.6);
}

// yew clipped long ago and let go: a cone, balls on a stem, a spiral or a great bird
function topiary(f, k) {
  const s = 0.9 + 0.25 * f.r();
  const seed = f.r() * 9;
  const body = (y, h, r, n, m) => f.sheet('hedge', (u, v) => { const a = u * TAU; const q = r(v, a) * (1 + 0.16 * (f.lump(a * 2.4 + seed, v * 7) - 0.5)); return [q * Math.cos(a), y + h * v, q * Math.sin(a)]; }, n, m, { w: 5, d: h, loop: true, spread: 0.08 });
  if (k % 4 === 0) body(0, 2.9 * s, (v) => 0.78 * s * (1 - v) ** 0.8 + 0.02, 18, 14);
  else if (k % 4 === 1) { f.tube('bark', [[0, 0, 0], [0.04, 0.5, 0], [0, 2.6 * s, 0]], 0.07, 6, { tone: 0.6 }); for (const [y, r] of [[0.8, 0.62], [1.8, 0.46], [2.6, 0.3]]) f.stone('hedge', [0, y * s, 0], [r * 2 * s, r * 1.8 * s, r * 2 * s], [0, y, 0], { n: 5, round: 1, rough: 0.05 }); }
  else if (k % 4 === 2) body(0, 3.1 * s, (v, a) => (1 - v) ** 0.8 * 0.85 * s * (0.68 + 0.32 * Math.sin(v * 24 - a)) + 0.02, 20, 30);
  else {
    // a bird on a drum
    body(0, 1.1 * s, (v) => 0.72 * s * (v > 0.93 ? 0.4 : 1), 16, 8);
    f.stone('hedge', [0, 1.5 * s, 0], [0.72 * s, 0.75 * s, 1.3 * s], [0.25, 0, 0], { n: 5, round: 1, rough: 0.05 });
    f.tube('hedge', [[0, 1.65 * s, 0.4 * s], [0, 2.1 * s, 0.62 * s], [0, 2.4 * s, 0.6 * s], [0, 2.42 * s, 0.86 * s]], [0.27 * s, 0.17 * s, 0.17 * s, 0.03], 8, {});
    f.tube('hedge', [[0, 1.6 * s, -0.5 * s], [0, 2.0 * s, -0.95 * s], [0, 2.5 * s, -1.15 * s]], [0.3 * s, 0.25 * s, 0.05], 8, {});
  }
  solid(f, 1.2 * s, 1.2 * s, 2);
}

// ---- the supper and the game ----

// a long table laid in the open, candles burnt down on it, some chairs' benches fallen
function table(f, k) {
  const W = 8.6;
  for (let i = 0; i < 4; i++) f.plank('dark', [-W / 2, 0.8, -0.42 + i * 0.28], [W / 2, 0.8, -0.42 + i * 0.28], 0.27, 0.06, { n: [0, 1, 0], tone: 0.62 });
  for (const x of [-3.5, 0, 3.5]) { for (const s of [-1, 1]) f.plank('dark', [x, 0, s * 0.46], [x, 0.8, s * 0.12], 0.12, 0.1, { n: [1, 0, 0], tone: 0.6 }); f.plank('dark', [x, 0.42, -0.34], [x, 0.42, 0.34], 0.1, 0.07, { n: [0, 1, 0], tone: 0.6 }); }
  // a cloth down its middle, hanging in rags at both ends
  f.sheet('linen', (u, v) => { const x = mix(-W / 2 - 0.5, W / 2 + 0.5, u); const over = Math.max(0, Math.abs(x) - W / 2 - 0.02); return [Math.sign(x) * Math.min(Math.abs(x), W / 2 + 0.03 + over * 0.12), 0.84 - over * (1 + 0.35 * Math.sin(v * 21 + k)), mix(-0.36, 0.36, v) * (1 - 0.1 * over)]; }, 26, 8, { w: W, d: 0.8, tone: [0.3, 0.05, 0.05] });
  for (const s of [-1, 1]) f.within([0, 0, s * 1.0], [0, f.jit(0.03), 0], () => {
    f.plank('dark', [-W / 2 + 0.2, 0.46, 0], [W / 2 - 0.2, 0.46, 0], 0.32, 0.06, { n: [0, 1, 0], tone: 0.6 });
    for (const x of [-3.4, 0, 3.4]) f.plank('dark', [x, 0, 0], [x, 0.44, 0], 0.26, 0.08, { n: [1, 0, 0], tone: 0.55 });
    f.mark('solid', FLAT, { w: W - 0.4, d: 0.34, high: 0.5 });
  });
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.92; for (const s of [-1, 1]) if (f.r() < 0.8) place(f, x + f.jit(0.05), 0.832, s * 0.4, s > 0 ? 0 : Math.PI); }
  for (const [i, x] of [-3.1, -1.1, 1.3, 3.3].entries()) i % 2 ? dish(f, x, 0.85, 0, i + (k > 0 ? 0 : 1)) : pool(f, [x, 0.845, 0], { n: 5, r: 0.17, skulls: i ? 0 : 1, power: 0.5, reach: 4.2 });
  solid(f, W, 1.1, 0.8);
}
// a board of flags on which men of stone as tall as you were left in the middle of a game
function board(f) {
  f.block('stone', [0, -0.02, 0], [12.9, 0.12, 12.9], FLAT, { bevel: 0.03, tone: 0.42 });
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) f.block('stone', [(i - 3.5) * 1.5, 0.035, (j - 3.5) * 1.5], [1.47, 0.07, 1.47], [f.jit(0.006), 0, f.jit(0.006)], { bevel: 0.015, tone: (i + j) % 2 ? 0.95 + f.jit(0.1) : 0.2 + f.jit(0.04) });
}
const MEN = {
  0: [[0, 0.42], [0.1, 0.4], [0.2, 0.27], [0.9, 0.2], [1.05, 0.3], [1.12, 0.3], [1.3, 0.3], [1.32, 0.2]],
  2: [[0, 0.4], [0.1, 0.38], [0.2, 0.24], [0.9, 0.13], [0.98, 0.22], [1.05, 0.15], [1.25, 0.2], [1.45, 0.1], [1.55, 0.02]],
  3: [[0, 0.44], [0.12, 0.42], [0.25, 0.26], [1.15, 0.14], [1.25, 0.25], [1.32, 0.16], [1.6, 0.25], [1.62, 0.12], [1.72, 0.07], [1.76, 0.01]],
  4: [[0, 0.44], [0.12, 0.42], [0.25, 0.27], [1.25, 0.15], [1.35, 0.26], [1.42, 0.17], [1.72, 0.24], [1.74, 0.05]],
  5: [[0, 0.33], [0.1, 0.31], [0.18, 0.2], [0.6, 0.1], [0.66, 0.18], [0.72, 0.1], [0.82, 0.17], [0.94, 0.17], [1.02, 0.02]],
};
function man(f, k) {
  const [of, dark] = [k % 10, k >= 10];
  const tone = dark ? 0.24 : 1.0;
  const fell = !dark && of === 5 && f.r() < 0.3;
  f.within([0, fell ? 0.26 : 0.07, 0], fell ? [1.45, 0, 0] : FLAT, () => {
    if (of !== 1) turned(f, 'stone', MEN[of], { n: 16, tone });
    if (of === 0) for (let i = 0; i < 5; i++) f.within(FLAT, [0, (i / 5) * TAU, 0], () => f.block('stone', [0, 1.38, 0.24], [0.2, 0.16, 0.12], FLAT, { bevel: 0.02, tone }));
    if (of === 4) { f.block('stone', [0, 1.92, 0], [0.09, 0.36, 0.09], FLAT, { bevel: 0.02, tone }); f.block('stone', [0, 1.95, 0], [0.26, 0.09, 0.09], FLAT, { bevel: 0.02, tone }); }
    // a horse's head on a foot
    if (of === 1) {
      turned(f, 'stone', [[0, 0.4], [0.1, 0.38], [0.2, 0.26], [0.4, 0.23]], { n: 16, tone });
      f.tube('stone', [[0, 0.32, -0.04], [0, 0.72, -0.14], [0, 1.08, -0.08], [0, 1.26, 0.06]], [0.23, 0.21, 0.17, 0.13], 10, { tone });
      f.tube('stone', [[0, 1.27, 0.0], [0, 1.18, 0.2], [0, 1.0, 0.4]], [0.15, 0.13, 0.08], 9, { tone });
      for (const s of [-1, 1]) f.tube('stone', [[s * 0.07, 1.34, -0.02], [s * 0.09, 1.52, -0.02]], [0.05, 0.005], 5, { tone });
      for (let i = 0; i < 6; i++) f.block('stone', [0, 0.6 + i * 0.13, -0.3 + 0.02 * i], [0.07, 0.12, 0.12], [0.3, 0, 0], { bevel: 0.02, tone: tone * 0.9 });
    }
  });
  solid(f, 0.7, 0.7, fell ? 0.5 : 1.4);
}

// ---- the household's things ----

const barrel = (f, p, rot = FLAT, k = 1) => f.within(p, rot, () => {
  f.tube('log', [0, 0.12, 0.42, 0.72, 0.84].map((y) => [0, y * k, 0]), [0.25, 0.28, 0.33, 0.28, 0.25].map((r) => r * k), 14, { tone: 0.55 });
  for (const [y, r] of [[0.1, 0.282], [0.28, 0.318], [0.56, 0.318], [0.74, 0.282]]) f.tube('iron', [[0, y * k, 0], [0, (y + 0.05) * k, 0]], r * k + 0.006, 14, { cap: false, tone: 1.5 });
});
function barrels(f) {
  barrel(f, [-0.42, 0, 0.1]), barrel(f, [0.34, 0, -0.16]), barrel(f, [-0.1, 0, -0.62], FLAT, 0.9);
  barrel(f, [0.55, 0.32, 0.62], [T, 0, 0.9]);
  solid(f, 1.5, 1.5, 0.9);
}
const crate = (f, p, s, ry) => f.within(p, [0, ry, 0], () => {
  f.block('dark', [0, s / 2, 0], [s * 0.94, s * 0.94, s * 0.94], FLAT, { bevel: 0.01, tone: 0.4 });
  for (const a of [0, T, Math.PI, -T]) f.within(FLAT, [0, a, 0], () => { for (const y of [0.09, 0.5, 0.91]) f.plank('dark', [-s / 2, y * s, s / 2 - 0.01], [s / 2, y * s, s / 2 - 0.01], 0.17 * s, 0.03, { n: [0, 0, 1], tone: 0.75 }); for (const x of [-0.42, 0.42]) f.plank('dark', [x * s, 0, s / 2 + 0.01], [x * s, s, s / 2 + 0.01], 0.12 * s, 0.03, { n: [0, 0, 1], tone: 0.7 }); });
});
function crates(f) {
  crate(f, [-0.4, 0, 0], 0.8, 0.1), crate(f, [0.5, 0, 0.16], 0.66, -0.3), crate(f, [-0.28, 0.8, 0.02], 0.6, 0.5);
  solid(f, 1.8, 1, 1.3);
}
// split logs stacked between posts
function wood(f) {
  for (let j = 0; j < 6; j++) for (let i = 0; i < 13 - (j > 4 ? 5 : 0); i++) f.tube('log', [[-1.5 + i * 0.25 + (j % 2) * 0.12, 0.13 + j * 0.21, -0.34 + f.jit(0.05)], [-1.5 + i * 0.25 + (j % 2) * 0.12, 0.13 + j * 0.21, 0.34 + f.jit(0.05)]], 0.105 + 0.02 * f.r(), 6, { tone: 0.45 + 0.3 * f.r() });
  for (const x of [-1.72, 1.82]) f.plank('dark', [x, -0.2, 0], [x, 1.45, 0], 0.12, 0.12, { n: [0, 0, 1], tone: 0.6 });
  solid(f, 3.6, 0.8, 1.3);
}
const wheel = (f, p, r, rot = [0, T, 0]) => f.within(p, rot, () => {
  f.sweep('dark', ring(r - 0.05, 20).map(([x, y]) => [x, y, 0]), 0.08, 0.07, [0, 0, 1], { closed: true, back: true, tone: 0.7 });
  f.sweep('iron', ring(r, 20).map(([x, y]) => [x, y, 0]), 0.02, 0.075, [0, 0, 1], { closed: true, back: true, tone: 1.4 });
  f.tube('dark', [[0, 0, -0.12], [0, 0, 0.12]], 0.09, 10, { tone: 0.7 });
  for (let i = 0; i < 8; i++) f.tube('dark', [[0, 0, 0], [(r - 0.06) * Math.cos((i / 8) * TAU), (r - 0.06) * Math.sin((i / 8) * TAU), 0]], 0.028, 5, { cap: false, tone: 0.7 });
});
// a farm cart tipped on its shafts, with straw, with stores or with coffins
function cart(f, k) {
  f.within([0, 0.72, 0], [0.13, 0, 0], () => {
    for (let i = 0; i < 6; i++) f.plank('dark', [-0.6 + i * 0.24, 0, -1.4], [-0.6 + i * 0.24, 0, 1.2], 0.23, 0.05, { n: [0, 1, 0], tone: 0.6 + f.jit(0.1) });
    for (const s of [-1, 1]) { for (const y of [0.18, 0.42]) f.plank('dark', [s * 0.74, y, -1.4], [s * 0.74, y, 1.2], 0.2, 0.04, { n: [1, 0, 0], tone: 0.65 }); for (const z of [-1.3, -0.1, 1.1]) f.plank('dark', [s * 0.77, -0.08, z], [s * 0.8, 0.62, z], 0.08, 0.06, { n: [1, 0, 0], tone: 0.55 }); f.plank('dark', [s * 0.5, -0.06, 1.2], [s * 0.42, -0.1, 3.3], 0.09, 0.09, { n: [0, 1, 0], tone: 0.6 }); }
    if (k === 2) for (const [x, y, z, a] of [[-0.34, 0.03, -1.3, 0.02], [0.34, 0.03, -1.25, -0.04], [0.02, 0.5, -1.2, 0.12]]) f.within([x, y, z], [0, a, 0], () => coffin(f, { lid: 'shut' }));
    else { barrel(f, [-0.3, 0.03, 0.7]), barrel(f, [0.32, 0.03, 0.4], FLAT, 0.92); crate(f, [0.1, 0.03, -0.7], 0.66, 0.3); }
  });
  for (const s of [-1, 1]) wheel(f, [s * 0.92, 0.68, -0.1], 0.68);
  f.tube('dark', [[-0.95, 0.68, -0.1], [0.95, 0.68, -0.1]], 0.05, 8, { tone: 0.6 });
  solid(f, 2, 3, 1.3);
}
function barrow(f) {
  for (let i = 0; i < 4; i++) f.plank('dark', [-0.24 + i * 0.16, 0.36, -0.45], [-0.24 + i * 0.16, 0.42, 0.4], 0.155, 0.03, { n: [0, 1, 0], tone: 0.6 });
  for (const s of [-1, 1]) { f.plank('dark', [s * 0.3, 0.34, -1.1], [s * 0.18, 0.4, 0.85], 0.06, 0.06, { n: [0, 1, 0], tone: 0.65 }); f.plank('dark', [s * 0.36, 0.52, -0.45], [s * 0.36, 0.56, 0.4], 0.24, 0.03, { n: [1, 0, 0], tone: 0.6 }); f.plank('dark', [s * 0.27, 0, -0.4], [s * 0.27, 0.36, -0.4], 0.05, 0.05, { n: [0, 0, 1], tone: 0.6 }); }
  wheel(f, [0, 0.27, 0.82], 0.27);
  for (let i = 0; i < 7; i++) f.stone('heath', [f.jit(0.2), 0.48 + 0.1 * f.r(), f.jit(0.3)], [0.3, 0.2, 0.3], [0, i, 0], { n: 2, rough: 0.2, tone: 0.5 });
  solid(f, 0.8, 1.8, 0.6);
}
// a line of sheets nobody took in
function washing(f) {
  for (const s of [-1, 1]) { f.plank('dark', [s * 3.6, -0.2, 0], [s * 3.6, 2.25, 0], 0.11, 0.11, { n: [0, 0, 1], tone: 0.6 }); f.plank('dark', [s * 3.6, 2.15, -0.35], [s * 3.6, 2.15, 0.35], 0.08, 0.06, { n: [0, 1, 0], tone: 0.6 }); f.within([s * 3.6, 0, 0], FLAT, () => f.mark('solid', FLAT, { w: 0.2, d: 0.2, high: 2 })); }
  const line = (x) => 2.14 - 0.22 * (1 - (x / 3.6) ** 2);
  f.tube('iron', Array.from({ length: 13 }, (_, i) => { const x = -3.6 + i * 0.6; return [x, line(x), 0]; }), 0.007, 4, { cap: false, tone: 1 });
  for (let i = 0, x = -3.2; x < 2.6; i++) {
    const [w, l] = [1.1 + 0.7 * f.r(), 1.2 + 0.45 * f.r()];
    if (f.r() < 0.82) { const [seed, torn] = [f.r() * 9, 0.25 * f.r()]; f.sheet('linen', (u, v) => { const q = x + u * w; const drop = l * v * (1 - torn * f.lump(u * 6 + seed, 1)); return [q, line(q) - drop, 0.09 * v * Math.sin(u * 9 + seed) + 0.16 * v * v]; }, 14, 9, { w, d: l, tone: [0.95, 0.92, 0.86].map((c) => c * (0.6 + 0.3 * f.r())) }); }
    x += w + 0.18;
  }
}
function tub(f) {
  turned(f, 'log', [[0, 0.42], [0.42, 0.5], [0.44, 0.5]], { n: 18, tone: 0.55 });
  for (const y of [0.08, 0.32]) f.tube('iron', [[0, y, 0], [0, y + 0.04, 0]], 0.44 + y * 0.2, 18, { cap: false, tone: 1.4 });
  f.tube('puddle', [[0, 0.3, 0], [0, 0.4, 0]], 0.45, 18);
  f.plank('dark', [0.1, 0.2, 0.2], [0.3, 0.95, 0.42], 0.3, 0.03, { n: [0.3, 0.2, 1], tone: 0.7 });
  solid(f, 1, 1, 0.5);
}
function basket(f) {
  turned(f, 'log', [[0, 0.24], [0.2, 0.32], [0.36, 0.34], [0.38, 0.36]], { n: 14, tone: 0.75 });
  for (let i = 0; i < 6; i++) f.stone('linen', [f.jit(0.16), 0.38 + 0.08 * f.r(), f.jit(0.16)], [0.3, 0.16, 0.26], [f.jit(0.5), i, 0], { n: 3, round: 0.8, rough: 0.1, tone: 0.55 });
  solid(f, 0.6, 0.6, 0.4);
}
const hive = (f) => {
  for (const [x, z] of [[-0.3, -0.24], [0.3, -0.24], [-0.3, 0.24], [0.3, 0.24]]) f.plank('dark', [x, 0, z], [x, 0.45, z], 0.07, 0.07, { n: [0, 0, 1], tone: 0.6 });
  f.block('dark', [0, 0.47, 0], [0.86, 0.06, 0.72], FLAT, { bevel: 0.01, tone: 0.65 });
  for (let i = 0; i < 9; i++) f.tube('wood', ring(0.34 * Math.sqrt(1 - (i / 9.4) ** 2.4) - 0.03, 14).map(([a, b]) => [a, 0.54 + i * 0.065, b]), 0.04, 6, { cap: false, tone: [1.0, 0.76, 0.4] });
  f.block('void', [0, 0.55, 0.33], [0.12, 0.05, 0.05], FLAT, { bevel: 0.01 });
  solid(f, 0.8, 0.7, 1);
};

// ---- stone about the grounds ----

function basin(f) {
  f.tube('stone', [[0, -0.1, 0], [0, 0.46, 0]], 1.75, 20, { cap: false, tone: 0.5 });
  f.tube('stone', ring(1.66, 24).map(([a, b]) => [a, 0.47, b]), 0.16, 7, { cap: false, tone: 0.62 });
  f.tube('puddle', [[0, 0.2, 0], [0, 0.4, 0]], 1.6, 24);
  turned(f, 'stone', [[0, 0.5], [0.4, 0.34], [0.9, 0.18], [1.0, 0.3], [1.12, 0.72], [1.24, 0.86], [1.28, 0.8], [1.2, 0.5]], { n: 18, tone: 0.6 });
  raven(f, [0.75, 1.28, 0.2], 1.1);
  for (const a of [0, 1.05, 2.1]) f.within(FLAT, [0, a, 0], () => solid(f, 3.5, 2, 1));
}
function obelisk(f) {
  for (const [y, w] of [[0.15, 1.7], [0.45, 1.3], [0.9, 1.0]]) f.block('stone', [0, y, 0], [w, 0.34 + (y > 0.8 ? 0.4 : 0), w], FLAT, { bevel: 0.04, tone: 0.55 });
  f.block('stone', [0, 3.6, 0], [0.74, 4.9, 0.74], FLAT, { bevel: 0.03, taper: 0.36, tone: 0.6 });
  f.cone('stone', [0, 6.05, 0], 0.36, 0.5, 4, 0.01, { tone: 0.6 });
  solid(f, 1.7, 1.7, 3);
}
// a column of the folly, whole, snapped off or lying in its drums
function column(f, k) {
  const h = [4.4, 1.7, 4.4, 2.9, 0.9, 4.4, 1.3, 3.6, 4.4][k % 9];
  f.block('stone', [0, 0.12, 0], [1, 0.34, 1], FLAT, { bevel: 0.04, tone: 0.55 });
  for (let y = 0.3, i = 0; y < h; y += 0.72, i++) f.within([f.jit(0.02), y, f.jit(0.02)], [0, i, 0], () => f.tube('stone', [[0, 0, 0], [0, Math.min(0.7, h - y), 0]], 0.36 - 0.012 * i, 12, { tone: 0.55 + 0.12 * f.r() }));
  if (h > 4) { turned(f, 'stone', [[h - 0.02, 0.3], [h + 0.14, 0.4], [h + 0.2, 0.46]], { n: 14, tone: 0.6 }); f.block('stone', [0, h + 0.3, 0], [1, 0.22, 1], FLAT, { bevel: 0.03, tone: 0.62 }); }
  else for (let i = 0; i < 3; i++) f.within([0.9 + i * 0.75, 0.33, 0.5 + 0.35 * i], [0, 0.5 + f.jit(0.3), T], () => f.tube('stone', [[0, -0.3, 0], [0, 0.3, 0]], 0.34, 12, { tone: 0.5 }));
  for (let i = 0; i < 4; i++) f.stone('stone', [f.jit(1.1), 0.05, f.jit(1.1)], [0.3, 0.2, 0.25], [0, i, 0.2], { n: 2, rough: 0.2, tone: 0.5 });
  solid(f, 0.9, 0.9, Math.min(3, h));
}
function arch(f) {
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) f.block('stone', [s * 1.75, 0.3 + i * 0.6, 0], [0.86 + f.jit(0.04), 0.58, 0.8], FLAT, { bevel: 0.04, tone: 0.52 + 0.14 * f.r() }); f.within([s * 1.75, 0, 0], FLAT, () => solid(f, 1, 1, 3)); }
  f.sweep('stone', archPts(2.9, 2.6, 8).slice(1, 13).map(([x, y]) => [x, y + 3.2, 0]), 0.62, 0.6, [0, 0, 1], { tone: 0.58 });
  for (let i = 0; i < 6; i++) f.stone('stone', [f.jit(2.2), 0.1, f.jit(1.4)], [0.5, 0.34, 0.4], [0.2, i, 0.2], { n: 2, rough: 0.15, tone: 0.5 });
}
function altar(f) {
  for (let i = 0; i < 3; i++) f.tube('stone', [[0, i * 0.16 - 0.1, 0], [0, i * 0.16 + 0.08, 0]], 3.6 - i * 0.7, 20, { tone: 0.5 });
  f.within([0, 0.38, 0], FLAT, () => {
    f.block('stone', [0, 0.45, 0], [2.1, 0.8, 0.9], FLAT, { bevel: 0.05, taper: 0.06, tone: 0.5 });
    f.block('stone', [0, 0.92, 0], [2.5, 0.16, 1.2], FLAT, { bevel: 0.04, tone: 0.62 });
    for (const x of [-0.8, 0.75]) pool(f, [x, 1.0, 0], { n: 5, r: 0.16, skulls: 1, power: 0.55, reach: 5 });
    solid(f, 2.5, 1.2, 1);
  });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; candle(f, [2.4 * Math.cos(a), 0.4, 2.4 * Math.sin(a)], 0.1 + 0.16 * f.r(), 0.024, i % 3 === 0); }
}
function dovecote(f) {
  f.tube('cobble', [0, 2, 4, 5.6].map((y) => [0, y - 0.2, 0]), [1.95, 1.85, 1.8, 1.8], 22, { cap: false, tone: 0.8 });
  f.tube('stone', [[0, 5.3, 0], [0, 5.5, 0]], 1.98, 22, { cap: false, tone: 0.6 });
  f.cone('shingle', [0, 5.4, 0], 2.25, 2.9, 18, 0.24, { tone: 0.5 });
  turned(f, 'dark', [[8.1, 0.3], [8.7, 0.3]], { n: 8, tone: 0.5 });
  f.cone('lead', [0, 8.7, 0], 0.46, 0.8, 8, 0.01, { tone: 0.6 });
  for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) { const a = ((i + j * 0.5) / 9) * TAU + 0.2; f.within([0, 3.1 + j * 0.78, 0], [0, a, 0], () => { f.block('void', [0, 0, 1.8], [0.2, 0.26, 0.1], FLAT, { bevel: 0.01 }); f.block('stone', [0, -0.18, 1.88], [0.36, 0.06, 0.24], FLAT, { bevel: 0.01, tone: 0.6 }); }); }
  f.within([0, 0, 1.86], FLAT, () => { f.tablet('dark', outline({ w: 0.95, h: 2.05 }), 0.12, { z: 0, bevel: 0.01, tone: 0.45 }); f.sweep('stone', archPts(1.15, 2.2, 6).map(([x, y]) => [x, y, 0.06]), 0.2, 0.18, [0, 0, 1], { tone: 0.6 }); });
  for (const [a, y] of [[0.6, 5.62], [2.4, 5.62], [4.2, 5.62]]) raven(f, [1.9 * Math.sin(a), y, 1.9 * Math.cos(a)], a);
  for (const a of [0, T / 2]) f.within(FLAT, [0, a, 0], () => solid(f, 3.6, 3.6, 5));
}
// what the masons left: a rough block with its wedges, gravestones leant in a row, and an open grave
function block(f) {
  f.crag('stone', [0, 0.45, 0], [1.6, 1.1, 1.1], [0, f.jit(0.2), 0.03], { n: 8, planes: 8, tone: 0.6 });
  for (let i = 0; i < 4; i++) f.plank('iron', [-0.45 + i * 0.3, 0.9, 0.1], [-0.45 + i * 0.3, 1.1, 0.12], 0.05, 0.04, { tone: 1.6 });
  for (const s of [-1, 1]) f.plank('dark', [-1, 0.03, s * 0.4], [1, 0.03, s * 0.4], 0.16, 0.12, { n: [0, 1, 0], tone: 0.55 });
  solid(f, 1.7, 1.2, 1);
}
function slabs(f) {
  f.plank('dark', [-1.7, 0.95, -0.32], [1.7, 0.95, -0.32], 0.1, 0.1, { tone: 0.55 });
  for (const x of [-1.6, 1.6]) f.plank('dark', [x, 0, -0.32], [x, 1, -0.32], 0.1, 0.1, { n: [0, 0, 1], tone: 0.55 });
  for (let i = 0; i < 5; i++) f.within([-1.3 + i * 0.64, 0, 0.12 + f.jit(0.05)], [-0.3, f.jit(0.08), 0], () => f.tablet('stone', i % 2 ? [[-0.26, 0], [0.26, 0], [0.26, 0.8], [0.13, 1.02], [-0.13, 1.02], [-0.26, 0.8]] : outline({ w: 0.54, h: 1.1 }), 0.12, { z: 0, bevel: 0.02, tone: 0.55 + 0.25 * f.r() }));
  solid(f, 3.4, 0.9, 1);
}
function pit(f) {
  const [w, l] = [0.55, 1.2];
  f.block('void', [0, 0.012, 0], [2 * w, 0.02, 2 * l], FLAT, { bevel: 0.002 });
  for (const [x, z, a, n] of [[-w, 0, T, l], [w, 0, T, l], [0, -l, 0, w], [0, l, 0, w]]) f.within([x, 0, z], [0, a, 0], () => { for (let i = 0; i < Math.round(n * 5); i++) f.stone('heath', [mix(-n, n, (i + 0.5) / Math.round(n * 5)), 0.03, f.jit(0.06)], [0.3, 0.16, 0.24], [0, i, 0], { n: 2, rough: 0.2, tone: 0.42 }); });
  f.sheet('heath', (u, v) => { const [x, z] = [mix(-0.7, 0.7, u), mix(-1.4, 1.4, v)]; return [w + 1 + x, Math.max(-0.05, 0.6 * (1 - (x / 0.7) ** 2) * (1 - (z / 1.4) ** 2) + 0.1 * (f.lump(x * 5, z * 5) - 0.5)), z]; }, 9, 14, { w: 1.4, d: 2.8, tone: 0.45 });
  f.within([w + 0.9, 0.35, 0.9], [0.2, 0.4, 0.25], () => { f.tube('log', [[0, 0, 0], [0, 1.15, 0]], 0.02, 6, { tone: 0.8 }); f.block('iron', [0, -0.12, 0], [0.22, 0.32, 0.03], FLAT, { bevel: 0.01, tone: 1.6 }); });
  if (f.r() < 0.6) f.within([-w - 0.6, 0, -1], [0, 0.1, 0], () => coffin(f, { lid: f.r() < 0.5 ? 'open' : 'shut' }));
  solid(f, 1.3, 2.6, 0.4);
  f.within([w + 1, 0, 0], FLAT, () => solid(f, 1, 2.4, 0.5));
}

// ---- the guard's yard, and the camps ----

// a butt of straw on its easel, old arrows in it
function butt(f) {
  for (const x of [-0.5, 0.5]) f.plank('dark', [x, 0, 0.25], [x * 0.5, 1.8, -0.1], 0.08, 0.08, { n: [0, 0, 1], tone: 0.6 });
  f.plank('dark', [0, 0, -0.8], [0, 1.7, -0.12], 0.08, 0.08, { n: [0, 0, 1], tone: 0.6 });
  f.within([0, 1.12, 0.06], [-0.16, 0, 0], () => {
    f.tube('wood', [[0, 0, -0.1], [0, 0, 0.1]], 0.62, 20, { tone: [0.9, 0.68, 0.36] });
    for (const [r, tone] of [[0.52, 0.5], [0.34, [0.3, 0.03, 0.03]], [0.15, 0.12]]) f.tube('cloth', [[0, 0, 0.09], [0, 0, 0.106 + (0.52 - r) * 0.045]], r, 20, { tone });
    for (let i = 0; i < 5; i++) { const [x, y] = [f.jit(0.36), f.jit(0.36)]; f.tube('log', [[x, y, 0.05], [x + f.jit(0.08), y + 0.06, 0.72]], 0.009, 4, { tone: 0.9 }); f.block('petal', [x, y + 0.055, 0.68], [0.05, 0.05, 0.1], [0, 0, 0.7], { bevel: 0.002, tone: 0.12 }); }
  });
  solid(f, 1.2, 1, 1.7);
}
function dummy(f) {
  f.plank('dark', [0, -0.2, 0], [0, 1.75, 0], 0.11, 0.11, { n: [0, 0, 1], tone: 0.6 });
  f.plank('dark', [-0.72, 1.32, 0], [0.72, 1.36, 0], 0.08, 0.08, { n: [0, 0, 1], tone: 0.6 });
  f.tube('linen', [0.62, 0.78, 1.0, 1.3, 1.46, 1.5].map((y) => [0, y, 0]), [0.14, 0.24, 0.22, 0.25, 0.14, 0.05], 12, { tone: [0.62, 0.52, 0.4] });
  f.stone('linen', [0, 1.72, 0], [0.26, 0.32, 0.27], FLAT, { n: 4, round: 1, rough: 0.05, tone: [0.55, 0.48, 0.38] });
  for (const y of [0.92, 1.44]) f.tube('iron', ring(y > 1 ? 0.11 : 0.235, 12).map(([a, b]) => [a, y, b]), 0.014, 4, { cap: false, tone: 1.2 });
  f.plank('steel', [0.1, 1.1, 0.5], [-0.02, 1.18, -0.42], 0.05, 0.015, { n: [1, 0, 0], tone: 1.4 });
  for (let i = 0; i < 9; i++) f.plank('wood', [f.jit(0.5), 0.02, f.jit(0.5)], [f.jit(0.8), 0.03, f.jit(0.8)], 0.02, 0.01, { n: [0, 1, 0], tone: [1, 0.76, 0.4] });
  solid(f, 0.6, 0.6, 1.7);
}
function rack(f) {
  for (const y of [0.5, 1.25]) f.plank('dark', [-1.1, y, 0], [1.1, y, 0], 0.1, 0.08, { n: [0, 0, 1], tone: 0.6 });
  for (const x of [-1.1, 1.1]) for (const s of [-1, 1]) f.plank('dark', [x, 0, s * 0.35], [x, 1.35, 0], 0.09, 0.08, { n: [1, 0, 0], tone: 0.6 });
  for (let i = 0; i < 6; i++) { const x = -0.85 + i * 0.34; if (f.r() < 0.2) continue; f.tube('log', [[x, 0, 0.24], [x + f.jit(0.05), 2.1, -0.05]], 0.018, 5, { tone: 0.7 }); f.cone('steel', [x, 2.08, -0.05], 0.05, 0.34, 4, 0.003, { tone: 1.3 }); }
  solid(f, 2.4, 0.7, 1.4);
}
// a dog's house with its chain run out, and something still in it
function kennel(f) {
  for (const s of [-1, 1]) { f.block('dark', [s * 0.62, 0.42, 0], [0.07, 0.84, 1.5], FLAT, { bevel: 0.01, tone: 0.5 }); for (let i = 0; i < 6; i++) f.plank('dark', [s * 0.76, 0.76 - 0.01 * i, -0.72 + i * 0.29], [0, 1.36 + 0.005 * i, -0.72 + i * 0.29], 0.3, 0.05, { n: [s * 0.6, 0.8, 0], tone: 0.5 + f.jit(0.1) }); }
  f.tablet('dark', [[-0.62, 0], [0.62, 0], [0.62, 0.84], [0, 1.3], [-0.62, 0.84]], 0.06, { z: -0.72, bevel: 0.01, tone: 0.45 });
  f.tablet('dark', [[-0.62, 0], [-0.3, 0], [-0.3, 0.66], [-0.17, 0.82], [0, 0.88], [0, 1.3], [-0.62, 0.84]], 0.06, { z: 0.72, bevel: 0.01, tone: 0.55 });
  f.tablet('dark', [[0.62, 0], [0.62, 0.84], [0, 1.3], [0, 0.88], [0.17, 0.82], [0.3, 0.66], [0.3, 0]], 0.06, { z: 0.72, bevel: 0.01, tone: 0.55 });
  f.block('void', [0, 0.45, 0.3], [1.16, 0.86, 0.05], FLAT, { bevel: 0.002 });
  for (const x of [-0.07, 0.07]) f.stone('glow:ember', [x, 0.42, 0.335], [0.03, 0.022, 0.01], FLAT, { n: 1, round: 1, rough: 0 });
  f.tube('iron', Array.from({ length: 14 }, (_, i) => [0.4 + 0.24 * Math.sin(i * 1.1), 0.03, 0.8 + i * 0.13]), 0.022, 5, { cap: false, tone: 1.4 });
  f.within([-0.5, 0, 1.2], FLAT, () => { turned(f, 'iron', [[0, 0.16], [0.1, 0.19], [0.05, 0.13]], { n: 12, tone: 1.3 }); f.tube('bone', [[-0.1, 0.1, 0.05], [0.14, 0.13, -0.04]], [0.03, 0.022], 5, { tone: 0.8 }); });
  solid(f, 1.5, 1.6, 1.2);
}
function stocks(f) {
  for (const s of [-1, 1]) f.plank('dark', [s * 0.86, -0.2, 0], [s * 0.86, 1.6, 0], 0.16, 0.16, { n: [0, 0, 1], tone: 0.55 });
  for (const y of [1.12, 1.4]) f.plank('dark', [-0.86, y, 0], [0.86, y, 0], 0.27, 0.09, { n: [0, 0, 1], tone: 0.62 });
  for (const [x, r] of [[0, 0.11], [-0.46, 0.055], [0.46, 0.055]]) f.tube('void', [[x, 1.26, -0.06], [x, 1.26, 0.06]], r, 12);
  f.block('iron', [0.93, 1.26, 0.06], [0.1, 0.2, 0.08], FLAT, { bevel: 0.02, tone: 1.6 });
  f.block('dark', [0, 0.08, 0.1], [2.2, 0.16, 1.5], FLAT, { bevel: 0.02, tone: 0.45 });
  solid(f, 2, 0.5, 1.5);
}
function cannon(f) {
  for (const s of [-1, 1]) { f.block('dark', [s * 0.26, 0.5, -0.1], [0.1, 0.34, 1.5], [0.14, 0, 0], { bevel: 0.02, tone: 0.5 }); wheel(f, [s * 0.42, 0.5, 0.15], 0.5); }
  f.within([0, 0.78, 0.1], [T - 0.1, 0, 0], () => { turned(f, 'iron', [[-0.85, 0.1], [-0.8, 0.2], [-0.2, 0.17], [0.7, 0.125], [0.78, 0.16], [0.88, 0.15]], { n: 14, tone: 1.5 }); f.tube('void', [[0, 0.8, 0], [0, 0.885, 0]], 0.075, 12); });
  for (const [x, y, z] of [[1.0, 0.09, -0.3], [1.18, 0.09, -0.3], [1.09, 0.09, -0.46], [1.09, 0.23, -0.36]]) f.stone('iron', [x, y, z], [0.18, 0.18, 0.18], FLAT, { n: 3, round: 1, rough: 0, tone: 1.4 });
  solid(f, 1.2, 2, 1);
}
// a round tent on its pole, one side of its door tied back, a pallet and a lantern in it
function tent(f, k) {
  const [R, H] = [2.35, 1.75];
  const dye = [[0.16, 0.02, 0.025], [0.09, 0.085, 0.09], [0.2, 0.17, 0.13], [0.05, 0.06, 0.055]][k % 4];
  const pale = [0.42, 0.38, 0.33];
  const strips = 16;
  const wall = (a, v) => { const q = R * (1 + 0.03 * Math.sin(a * 16) - 0.05 * Math.sin(v * Math.PI)); return [q * Math.sin(a), H * v - 0.03, q * Math.cos(a)]; };
  for (let i = 0; i < strips; i++) {
    const [a, b] = [(i / strips) * TAU - TAU / 32, ((i + 1) / strips) * TAU - TAU / 32];
    const tone = i % 2 ? dye : pale;
    if (i !== 0) f.sheet('cloth', (u, v) => wall(mix(a, b, u), v), 4, 5, { w: 1, d: H, tone });
    f.sheet('cloth', (u, v) => { const [t, q] = [mix(a, b, u), (R + 0.16) * (1 - v) + 0.05]; const y = H - 0.1 + (3.5 - H) * v - 0.22 * Math.sin(v * Math.PI); return [q * Math.sin(t), y, q * Math.cos(t)]; }, 4, 7, { w: 1, d: 2.6, tone });
    // the scalloped edge
    f.sheet('cloth', (u, v) => { const t = mix(a, b, u); return [(R + 0.18) * Math.sin(t), H - 0.08 - v * (0.1 + 0.2 * Math.sin(u * Math.PI)), (R + 0.18) * Math.cos(t)]; }, 6, 2, { w: 1, d: 0.3, tone: i % 2 ? pale : dye });
    if (i % 2) { const t = (a + b) / 2; f.tube('iron', [[(R + 0.15) * Math.sin(t), H - 0.1, (R + 0.15) * Math.cos(t)], [(R + 1.15) * Math.sin(t), 0, (R + 1.15) * Math.cos(t)]], 0.009, 4, { cap: false, tone: 0.9 }); }
  }
  // the flap
  f.sheet('cloth', (u, v) => { const q = wall(TAU / 32 + 0.08 + 0.1 * u, v); return [q[0] - 0.1 * u, q[1], q[2] + 0.42 * u * (1 - 0.6 * v)]; }, 4, 5, { w: 0.6, d: H, tone: pale });
  f.tube('dark', [[0, 0, 0], [0, 3.75, 0]], 0.05, 7, { tone: 0.6 });
  f.stone('brass', [0, 3.82, 0], [0.14, 0.16, 0.14], FLAT, { n: 3, round: 1, rough: 0, tone: GILT });
  f.sheet('dirt', (u, v) => { const [a, q] = [u * TAU, R * (1 - v)]; return [q * Math.sin(a), 0.02, q * Math.cos(a)]; }, 14, 2, { w: 6, d: 2, tone: 0.45, loop: true, flip: true });
  f.within([-1.2, 0, -0.7], [0, 0.6, 0], () => { f.block('dark', [0, 0.2, 0], [0.8, 0.1, 1.9], FLAT, { bevel: 0.02, tone: 0.5 }); for (const z of [-0.8, 0.8]) f.block('dark', [0, 0.09, z], [0.7, 0.16, 0.08], FLAT, { bevel: 0.01, tone: 0.5 }); f.stone('linen', [0, 0.31, 0.1], [0.78, 0.16, 1.6], FLAT, { n: 4, round: 0.5, rough: 0.03, tone: 0.4 }); f.stone('linen', [0, 0.36, -0.74], [0.6, 0.16, 0.34], FLAT, { n: 3, round: 0.7, rough: 0.03, tone: 0.5 }); });
  f.within([1.1, 0, -0.9], [0, 0.4, 0], () => { crate(f, FLAT, 0.5, 0); pool(f, [0, 0.5, 0], { n: 3, r: 0.1, skulls: k % 3 ? 0 : 1, power: 0.45, reach: 3.6 }); });
  for (const a of [T, Math.PI, -T, Math.PI * 0.75, -Math.PI * 0.75, 0.75, -0.75]) f.within([0.88 * R * Math.sin(a), 0, 0.88 * R * Math.cos(a)], [0, a, 0], () => solid(f, 1.5, 0.5, 1.6));
}
function campfire(f) {
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; f.stone('stone', [0.6 * Math.cos(a), 0.08, 0.6 * Math.sin(a)], [0.3, 0.24, 0.26], [0, a, 0.1], { n: 3, rough: 0.12, round: 0.4, tone: 0.45 }); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; f.tube('char', [[0.42 * Math.cos(a), 0.05, 0.42 * Math.sin(a)], [0.05 * Math.cos(a), 0.34, 0.05 * Math.sin(a)]], [0.06, 0.045], 6, { tone: 1.2 }); }
  for (const s of [-1, 1]) { f.tube('iron', [[s * 0.8, 0, 0], [s * 0.8, 1.3, 0]], 0.022, 6, { tone: 1.5 }); }
  f.tube('iron', [[-0.9, 1.28, 0], [0.9, 1.28, 0]], 0.02, 6, { tone: 1.5 });
  chain(f, [0, 1.28, 0], [0, 0.95, 0], 0.016);
  turned(f, 'char', [[0.55, 0.08], [0.6, 0.2], [0.78, 0.25], [0.92, 0.2], [0.95, 0.23]], { n: 14, tone: 1.3 });
  f.mark('fire', [0, 0.14, 0], { size: 0.5, wide: 0.24 });
  lamp(f, 0.75, 0.75, 7);
  solid(f, 1.3, 1.3, 0.9);
}
// a hearse, +z its front: a closed body of black boards, pointed windows with their curtains drawn, plumes at its corners, a lamp each side; all of it solid
export function hearse(f) {
  const [L, W2] = [1.5, 0.66];
  const tone = 0.34;
  f.block('dark', [0, 0.95, 0], [2 * W2 + 0.12, 0.16, 2 * L + 0.14], FLAT, { bevel: 0.03, tone });
  // sides, front and back, each a wall of boards with a moulding round it
  for (const [p, ry, w, n] of [[[W2, 0, 0], T, 2 * L, 3], [[-W2, 0, 0], -T, 2 * L, 3], [[0, 0, L], 0, 2 * W2, 1], [[0, 0, -L], Math.PI, 2 * W2, 1]]) f.within(p, [0, ry, 0], () => {
    f.block('dark', [0, 1.72, -0.035], [w, 1.42, 0.08], FLAT, { bevel: 0.012, tone });
    for (const [y, h] of [[1.1, 0.14], [2.38, 0.16]]) f.block('dark', [0, y, 0.022], [w + 0.05, h, 0.06], FLAT, { bevel: 0.02, tone: tone * 1.25 });
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * (w / n);
      const o = { w: Math.min(0.66, w / n - 0.26), h: 0.98 };
      f.within([u, 1.22, 0.01], FLAT, () => {
        // the curtain in folds, close behind the glass
        f.tablet('void', outline(o), 0.02, { z: 0.004, bevel: 0.002 });
        f.sheet('velvet', (a, b) => { const x = mix(-o.w / 2 + 0.01, o.w / 2 - 0.01, a); return [x, 0.02 + b * (headAt(o, x) - 0.05), 0.012 + 0.008 * Math.sin(a * 40)]; }, 40, 5, { w: 0.5, d: 1, flip: true, tone: [0.24, 0.016, 0.022] });
        f.sweep('brass', outline(o, 0.02).map(([x, y]) => [x, y, 0.03]), 0.045, 0.045, [0, 0, 1], { closed: true, tone: GILT });
      });
    }
    if (n === 3) for (const u of [-w / 2 + 0.05, -w / 6, w / 6, w / 2 - 0.05]) f.tube('dark', [1.16, 1.24, 1.3, 2.18, 2.24, 2.31].map((y) => [u, y, 0.05]), [0.06, 0.06, 0.036, 0.036, 0.06, 0.06], 10, { tone: tone * 1.3 });
  });
  // its roof, bellied, a rail of points round it
  f.block('dark', [0, 2.49, 0], [2 * W2 + 0.3, 0.09, 2 * L + 0.3], FLAT, { bevel: 0.03, tone: tone * 1.2 });
  f.sheet('lead', (u, v) => { const [x, z] = [mix(-1, 1, u), mix(-1, 1, v)]; return [x * (W2 + 0.12), 2.52 + 0.22 * Math.sqrt(Math.max(0, (1 - x ** 4) * (1 - z ** 6))), z * (L + 0.12)]; }, 14, 20, { w: 1.6, d: 3.2, flip: false, tone: 0.45 });
  for (const s of [-1, 1]) for (let i = 0; i <= 10; i++) f.cone('iron', [s * (W2 + 0.1), 2.52, mix(-L, L, i / 10)], 0.022, i % 5 ? 0.12 : 0.2, 5, 0.002, { tone: 1.5 });
  for (const x of [-0.66, 0.66]) for (const z of [-1.5, 1.5]) turned2(f, [x, 2.53, z]);
  // wheels, axles, a shaft; the driver's box in front, a lamp each side of it
  for (const s of [-1, 1]) { wheel(f, [s * 0.92, 0.66, -0.95], 0.66); wheel(f, [s * 0.86, 0.5, 1.15], 0.5); }
  for (const [z, y] of [[-0.95, 0.66], [1.15, 0.5]]) { f.tube('iron', [[-0.94, y, z], [0.94, y, z]], 0.04, 8, { tone: 1.5 }); for (const s of [-1, 1]) f.sweep('iron', [[-0.42, 0.06], [-0.2, 0.0], [0.2, 0.0], [0.42, 0.06]].map(([a, b]) => [s * 0.5, 0.82 + b, z + a]), 0.06, 0.05, [1, 0, 0], { tone: 1.5 }); f.block('dark', [0, (y + 0.86) / 2 + 0.02, z], [1.0, 0.86 - y, 0.12], FLAT, { bevel: 0.02, tone }); }
  f.tube('dark', [[0, 0.62, 1.2], [0, 0.52, 1.9], [0, 0.2, 4.0]], [0.06, 0.05, 0.035], 8, { tone: 0.6 });
  f.block('dark', [0, 1.46, 1.92], [1.15, 0.1, 0.5], FLAT, { bevel: 0.03, tone });
  f.block('velvet', [0, 1.55, 1.92], [1.05, 0.12, 0.44], FLAT, { bevel: 0.05, tone: [0.2, 0.015, 0.02] });
  f.block('dark', [0, 1.18, 1.72], [1.1, 0.5, 0.12], FLAT, { bevel: 0.03, tone });
  f.block('dark', [0, 1.02, 2.1], [1.1, 0.07, 0.72], [0.2, 0, 0], { bevel: 0.02, tone });
  for (const s of [-1, 1]) f.within([s * 0.82, 1.75, 1.62], FLAT, () => { f.plank('iron', [-s * 0.18, -0.12, 0], [0, -0.12, 0], 0.03, 0.03, { tone: 1.6 }); f.within([0, -0.12, 0], FLAT, () => lantern(f, 0.3)); });
  f.mark('lamp', [0, 1.9, 2.2], { power: 0.55, reach: 6 });
  // its doors at the back a hand's breadth open, the coffin's foot in the dark behind them
  f.within([0, 1.02, -L - 0.62], [0, 0, 0], () => coffin(f, { l: 1.1, lid: 'shut' }));
}
// the coach house: an open front of three arches, a coach for the dead, a sledge and tack in it
function shed(f) {
  const [w, d, H] = [13.6, 11, 3.5];
  f.block('cobble', [0, H / 2 - 0.1, d / 2 - 0.2], [w, H + 0.2, 0.44], FLAT, { bevel: 0.03, tone: 0.8 });
  for (const s of [-1, 1]) {
    f.block('cobble', [s * (w / 2 - 0.2), H / 2 - 0.1, 0], [0.44, H + 0.2, d], FLAT, { bevel: 0.03, tone: 0.8 });
  }
  for (const x of [-w / 2 + 0.3, -w / 6, w / 6, w / 2 - 0.3]) { f.block('dark', [x, H / 2, -d / 2 + 0.2], [0.3, H, 0.3], FLAT, { bevel: 0.03, tone: 0.55 }); f.block('stone', [x, 0.16, -d / 2 + 0.2], [0.5, 0.36, 0.5], FLAT, { bevel: 0.03, tone: 0.55 }); f.within([x, 0, -d / 2 + 0.2], FLAT, () => solid(f, 0.5, 0.5, 3)); }
  f.block('dark', [0, H, -d / 2 + 0.2], [w + 0.4, 0.3, 0.32], FLAT, { bevel: 0.03, tone: 0.55 });
  for (const x of [-w / 3, 0, w / 3]) for (const s of [-1, 1]) f.plank('dark', [x + s * 2.05, H - 0.9, -d / 2 + 0.2], [x + s * 1.1, H - 0.1, -d / 2 + 0.2], 0.16, 0.14, { n: [0, 0, 1], tone: 0.55 });
  // the roof inside and out, and its trusses
  const slope = (k, v, lift) => [H - 0.15 + 3.0 * v + lift, k * (d / 2 + 0.55) * (1 - v)];
  for (const k of [-1, 1]) for (const [kind, lift, flip] of [['shingle', 0.16, k > 0], ['dark', 0, k < 0]]) f.sheet(kind, (u, v) => { const [y, z] = slope(k, v, lift + (kind === 'shingle' ? 0.05 * ((v * 14) % 1) : 0)); return [mix(-w / 2 - 0.4, w / 2 + 0.4, u), y, z]; }, 12, kind === 'shingle' ? 28 : 6, { w: w + 0.8, d: 6.6, flip, tone: kind === 'shingle' ? 0.42 : 0.4 });
  f.block('lead', [0, H + 3.02, 0], [w + 0.9, 0.16, 0.5], FLAT, { bevel: 0.05, tone: 0.5 });
  for (const x of [-w / 3, 0, w / 3]) { f.plank('dark', [x, H - 0.05, -d / 2], [x, H - 0.05, d / 2], 0.2, 0.2, { tone: 0.5 }); f.plank('dark', [x, H, 0], [x, H + 2.8, 0], 0.16, 0.16, { n: [0, 0, 1], tone: 0.5 }); web(f, [x, H - 0.2, 1.4], 1, 1, 0.8); }
  for (const s of [-1, 1]) f.within([s * (w / 2 - 0.2), H, 0], [0, T, 0], () => f.tablet('cobble', [[-d / 2, -0.02], [d / 2, -0.02], [0, 2.95]], 0.44, { z: 0.22, bevel: 0.01, tone: 0.8 }));
  f.sheet('dirt', (u, v) => [mix(-w / 2, w / 2, u), 0.03 + 0.03 * f.lump(u * 18, v * 14), mix(-d / 2, d / 2, v)], 14, 12, { w, d, tone: 0.42, flip: false });
  f.within([-4.5, 0, 0.4], [0, Math.PI, 0], () => { coach(f); solid(f, 1.8, 3.8, 2); });
  f.within([0, 0, 0.6], [0, Math.PI, 0], () => { hearse(f); solid(f, 1.9, 4.2, 2); });
  f.within([4.4, 0, 0.8], [0, Math.PI - 0.1, 0], () => cart(f, 2));
  for (const [x, n] of [[-6.2, 0], [6.2, 1]]) f.within([x, 1.7, 3.4 - n], [0, x < 0 ? T : -T, 0], () => { for (let i = 0; i < 3; i++) { f.block('iron', [i * 0.6, 0, 0], [0.05, 0.05, 0.2], FLAT, { bevel: 0.01, tone: 1.5 }); f.tube('rubber', ring(0.28, 14).map(([a, b]) => [i * 0.6 + a * 0.6, b - 0.26, 0.05]), 0.03, 5, { cap: false }); } });
  f.within([-2.25, 0, 4.7], FLAT, () => { f.within([0, 1.9, 0], FLAT, () => candle(f, [0, 0, 0.1], 0.2)); lamp(f, 2.2, 0.55, 7); });
  for (const x of [-w / 6, w / 6]) f.within([x, 2.35, -d / 2 + 0.42], FLAT, () => { f.plank('iron', [0, 0.52, -0.1], [0, 0.52, 0.16], 0.035, 0.035, { tone: 1.6 }); chain(f, [0, 0.5, 0.14], [0, 0.36, 0.14], 0.012); f.within([0, 0, 0.14], FLAT, () => lantern(f, 0.34)); f.mark('lamp', [0, 0.1, 0.35], { power: 0.8, reach: 9 }); });
  f.within([0, 0, d / 2 - 0.2], FLAT, () => solid(f, w, 0.5, 3));
  for (const s of [-1, 1]) f.within([s * (w / 2 - 0.2), 0, 0], FLAT, () => solid(f, 0.5, d, 3));
}
// a plume of black iron feathers
const turned2 = (f, [x, y, z]) => { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; f.tube('iron', [[x, y, z], [x + 0.05 * Math.cos(a), y + 0.3, z + 0.05 * Math.sin(a)], [x + 0.17 * Math.cos(a), y + 0.4, z + 0.17 * Math.sin(a)]], [0.02, 0.03, 0.006], 4, { tone: 1.1 }); } };

const OF = { guest, topiary, bench: (f) => bench(f, 1.8), urn: (f) => urn(f, 0.95), table, board, man, washing, tub, basket, wood, barrow, barrels, crates, cart, basin, obelisk, altar, column, arch, dovecote, hive, block, slabs, pit, butt, dummy, rack, kennel, stocks, cannon, tent, campfire, shed };
export function gardens(f) {
  for (const { of, x, z, turn, k } of DECOR) f.within([x, 0, z], [0, turn, 0], () => OF[of](f, k));
}
