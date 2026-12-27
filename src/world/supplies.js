// What people gathered and left: cans of fuel, sandbags, crates under a cover, drums of water, a handcart, a vending machine, strings of lights and bold letters

import { chain, dab, drift } from './works.js';
import { crate } from './lakehouse.js';
import { write } from './kanji.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const tint = (t, k) => (Array.isArray(t) ? t.map((v) => v * k) : t * k);
const OLIVE = [0.5, 0.52, 0.34];

// a pressed steel fuel can with its three handles
export function jerrycan(f, p, ry, tone = [0.42, 0.46, 0.34]) {
  f.within(p, [0, ry, 0], () => {
    f.block('hull', [0, 0.215, 0], [0.34, 0.43, 0.165], [0, 0, 0], { bevel: 0.045, tone });
    for (const k of [-1, 1]) for (const t of [0.72, -0.72]) f.plank('hull', [-0.1, 0.215 - t * 0.14, k * 0.084], [0.1, 0.215 + t * 0.14, k * 0.084], 0.03, 0.012, { n: [0, 0, k], tone: tint(tone, 0.8) });
    for (const z of [-0.05, 0, 0.05]) f.tube('steel', [[-0.09, 0.42, z], [-0.08, 0.475, z], [0.05, 0.475, z], [0.06, 0.42, z]], 0.009, 6, { tone: 1.4 });
    f.tube('steel', [[0.115, 0.41, 0], [0.135, 0.465, 0]], [0.032, 0.036], 10, { tone: 1.6 });
  });
}

// sandbags in courses along pts [[x, z], …], each course set in by half a bag
export function sandbags(f, pts, rows = 3, g = () => 0) {
  const { r, jit } = f;
  for (let i = 1; i < pts.length; i++) {
    const [[ax, az], [bx, bz]] = [pts[i - 1], pts[i]];
    const l = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(l / 0.5));
    const turn = Math.atan2(-(bz - az), bx - ax);
    const up = n > 1 ? rows : 1;
    for (let j = 0; j < up; j++) for (let k = 0; k < n - (j % 2); k++) {
      const t = (k + 0.5 + 0.5 * (j % 2)) / n;
      const [x, z] = [mix(ax, bx, t), mix(az, bz, t)];
      f.stone('cloth', [x + jit(0.02), g(x, z) + 0.08 + j * 0.155, z + jit(0.03)], [0.54, 0.2, 0.36], [jit(0.06), turn + jit(0.09), jit(0.06)], { n: 4, round: 0.74, rough: 0.05, tone: [0.74 + jit(0.06), 0.66 + jit(0.05), 0.5] });
    }
    dab(f, [mix(ax, bx, 0.5), g((ax + bx) / 2, (az + bz) / 2) + 0.02 + up * 0.155, mix(az, bz, 0.5)], l - 0.3, 0.3, 0.09 + 0.02 * r(), [0, turn, 0]);
  }
}

// a wooden pallet
export function pallet(f, p, rot = [0, 0, 0]) {
  f.within(p, rot, () => {
    for (const z of [-0.36, 0, 0.36]) f.block('wood', [0, 0.05, z], [1.1, 0.08, 0.09], [0, 0, 0], { tone: 0.8 });
    for (let i = 0; i < 7; i++) f.plank('wood', [-0.52 + i * 0.173, 0.1, -0.42], [-0.52 + i * 0.173, 0.1, 0.42], 0.13, 0.02, { tone: 1 + f.jit(0.12), snap: 0.06 });
  });
}

// a load w by d by h under a tied-down cover on a pallet
export function covered(f, p, ry, [w, d, h] = [1.3, 1.05, 1], tone = OLIVE) {
  const { r, lump } = f;
  const [sx, sz] = [r() * 40, r() * 40];
  f.within(p, [0, ry, 0], () => {
    pallet(f, [0, 0, 0]);
    const run = (t) => [Math.min(1, Math.max(-1, (2 * t - 1) * 2)), Math.max(0, Math.abs(2 * t - 1) * 2 - 1)];
    // flat over the top, then down the sides in folds
    const over = (u, v) => {
      const [[a, da], [b, db]] = [run(u), run(v)];
      const down = Math.max(da, db);
      const out = 0.03 + 0.07 * down + 0.035 * Math.sin((da > db ? b * d : a * w) * 9 + sx) * down;
      const top = h - 0.12 * lump(sx + a * 2.2, sz + b * 2.2) - 0.05 * (a * a + b * b);
      return [a * (w / 2) + (da ? Math.sign(a) * out : 0), 0.1 + top * (1 - 0.94 * down), b * (d / 2) + (db ? Math.sign(b) * out : 0)];
    };
    f.sheet('cloth', over, 30, 26, { w: w + h, d: d + h, tone });
    // ropes drawn tight over it, made fast to the pallet
    for (const k of [-0.28, 0.28]) f.tube('ochre', [[k * w, 0.06, -0.4], ...Array.from({ length: 13 }, (_, i) => over(0.5 + k / 2, 0.02 + (i / 12) * 0.96)).map(([x, y, z]) => [x, y + 0.004, z]), [k * w, 0.06, 0.4]], 0.012, 5, { tone: 0.8 });
    dab(f, [0, 0.07 + h, 0], w * 0.94, d * 0.94, 0.13);
  });
}

// a drum: blue for water, or in any paint, standing or on its side
export function drumOf(f, p, ry, { tone = [0.3, 0.46, 0.74], lying = false } = {}) {
  f.within(p, lying ? [0, ry, Math.PI / 2] : [0, ry, 0], () => {
    const at = lying ? 0.43 : 0;
    f.within([lying ? 0.29 : 0, -at, 0], [0, 0, 0], () => {
      f.tube('hull', [0, 0.02, 0.27, 0.29, 0.31, 0.56, 0.58, 0.6, 0.84, 0.86].map((y) => [0, y, 0]), [0.27, 0.285, 0.285, 0.298, 0.285, 0.285, 0.298, 0.285, 0.285, 0.27], 20, { tone, capTone: 0.8 });
      f.tube('steel', [[0.14, 0.85, 0.06], [0.14, 0.885, 0.06]], 0.035, 9, { tone: 1.4 });
    });
    if (!lying) dab(f, [0, 0.855, 0], 0.5, 0.5, 0.07);
  });
}

// tins and boxes loose on the ground round p
export function litter(f, [x, y, z], spread, n) {
  const { r, jit } = f;
  const paints = [[1.05, 0.28, 0.2], [0.92, 0.74, 0.3], [0.24, 0.5, 0.54], [0.94, 0.9, 0.78], [0.78, 0.42, 0.2]];
  for (let i = 0; i < n; i++) {
    const [px, pz] = [x + jit(spread), z + jit(spread)];
    const tone = paints[Math.floor(r() * paints.length)];
    if (r() < 0.55) f.within([px, y + 0.036, pz], [0, r() * TAU, 0], () => f.tube('paint', [[-0.05, 0, 0], [-0.045, 0, 0], [0.045, 0, 0], [0.05, 0, 0]], [0.034, 0.037, 0.037, 0.034], 10, { tone, capTone: 1.2 }));
    else f.block('paint', [px, y + 0.05, pz], [0.15, 0.1, 0.2], [jit(0.08), r() * TAU, jit(0.08)], { bevel: 0.006, tone });
  }
}

// a drinks machine: cans and bottles on three lit shelves, a price and a button under each, coins on the right, a flap below; broken: somebody took a bar to it
export function vending(f, p, ry, { broken = true, tone = [1.1, 1.1, 1.06], line = [0.7, 0.05, 0.05] } = {}) {
  const { r, jit } = f;
  const NONE = [0, 0, 0];
  f.within(p, [0, ry, broken ? 0.035 : 0], () => {
    const [w, h, d] = [1, 1.83, 0.74];
    const F = d / 2;
    // its shell: sides, back, foot and head, and the dark well behind the glass
    for (const k of [-1, 1]) f.block('hull', [k * (w / 2 - 0.025), h / 2 + 0.03, 0], [0.05, h - 0.06, d], NONE, { bevel: 0.012, tone });
    f.block('hull', [0, h / 2 + 0.03, -F + 0.02], [w - 0.06, h - 0.06, 0.04], NONE, { bevel: 0.006, tone: 0.6 });
    f.block('hull', [0, h - 0.02, 0], [w - 0.02, 0.05, d - 0.01], NONE, { bevel: 0.012, tone });
    f.block('steel', [0, 0.05, 0], [w - 0.08, 0.1, d - 0.08], NONE, { bevel: 0.01, tone: 0.8 });
    f.block('void', [0, 0.95, -0.1], [w - 0.08, 1.66, 0.5], NONE, { bevel: 0.002 });
    // the front: a head with its word, the frame round the shelves, the panel under them
    f.block('hull', [0, 1.725, F - 0.05], [w - 0.06, 0.17, 0.1], NONE, { bevel: 0.01, tone: broken ? tone : line });
    if (!broken) f.within([0, 1.725, F + 0.002], NONE, () => f.pane('neonsign', [[-0.44, -0.06], [0.44, -0.06], [0.44, 0.06], [-0.44, 0.06]]));
    write(f, 'つめたい', [-0.2, 1.725, F + 0.006], 0.085, { tone: [0.03, 0.16, 0.6] });
    write(f, 'あたたかい', [0.24, 1.725, F + 0.006], 0.075, { tone: [0.6, 0.05, 0.03] });
    f.block('hull', [0, 0.4, F - 0.05], [w - 0.06, 0.66, 0.1], NONE, { bevel: 0.01, tone });
    f.block('hull', [0.36, 1.18, F - 0.05], [0.22, 0.94, 0.1], NONE, { bevel: 0.01, tone });
    f.block('hull', [-0.44, 1.18, F - 0.05], [0.07, 0.94, 0.1], NONE, { bevel: 0.01, tone });
    f.block('hull', [0, 0.7, F + 0.004], [w - 0.06, 0.045, 0.012], NONE, { bevel: 0.003, tone: line });
    // three shelves of samples, each with its strip of buttons, blue for cold and red for hot
    const kinds = [[0.75, 0.08, 0.06], [0.08, 0.25, 0.62], [0.1, 0.42, 0.18], [0.95, 0.72, 0.12], [0.3, 0.16, 0.08], [1.05, 1.02, 0.95]];
    if (!broken) f.within([-0.08, 1.2, 0.17], NONE, () => f.pane('neonsign', [[-0.33, -0.43], [0.33, -0.43], [0.33, 0.43], [-0.33, 0.43]]));
    for (let i = 0; i < 3; i++) {
      const y = 0.79 + i * 0.3;
      const tilt = broken ? 0.05 * i * (i % 2) : 0;
      f.plank('hull', [-0.4, y, 0.25], [0.25, y - tilt, 0.25], 0.16, 0.02, { n: [0, 1, 0], tone: 0.95 });
      f.plank('hull', [-0.4, y - 0.022, 0.335], [0.25, y - 0.022 - tilt, 0.335], 0.05, 0.012, { n: [0, 0, 1], tone: i === 2 ? [0.62, 0.05, 0.04] : [0.05, 0.2, 0.6] });
      for (let j = 0; j < 8; j++) {
        const [x, c] = [-0.365 + j * 0.081, kinds[(j * 5 + i * 3) % 6]];
        f.block(broken ? 'void' : 'glow:tube', [x, y - 0.022 - (tilt * j) / 8, 0.343], [0.034, 0.016, 0.005], NONE, { bevel: 0.002 });
        if (broken && r() < 0.62) continue;
        const [q, z] = [y + 0.011 - (tilt * j) / 8, 0.27];
        if (i === 0) f.tube('hull', [[x, q, z], [x, q + 0.13, z], [x, q + 0.165, z], [x, q + 0.19, z], [x, q + 0.2, z]], [0.028, 0.028, 0.013, 0.013, 0.013], 9, { tone: c });
        else f.tube('hull', [[x, q, z], [x, q + 0.008, z], [x, q + 0.115, z], [x, q + 0.122, z]], [0.023, 0.027, 0.027, 0.023], 9, { tone: c });
      }
    }
    // coins, notes, the lever, the lock and the flap
    f.block('steel', [0.36, 1.3, F + 0.003], [0.15, 0.24, 0.014], NONE, { bevel: 0.004, tone: 1.5 });
    f.block('void', [0.36, 1.36, F + 0.011], [0.08, 0.012, 0.005], NONE, { bevel: 0.001 });
    f.block('void', [0.33, 1.27, F + 0.011], [0.022, 0.05, 0.005], NONE, { bevel: 0.001 });
    f.block(broken ? 'void' : 'glow:sodium', [0.38, 1.27, F + 0.011], [0.06, 0.03, 0.004], NONE, { bevel: 0.001 });
    f.tube('steel', [[0.36, 1.08, F], [0.36, 1.08, F + 0.02]], 0.026, 12, { tone: 1.7 });
    f.block('steel', [0.36, 0.86, F + 0.004], [0.11, 0.1, 0.016], NONE, { bevel: 0.005, tone: 1.3 });
    f.block('void', [0.36, 0.86, F + 0.012], [0.08, 0.06, 0.005], NONE, { bevel: 0.002 });
    f.block('steel', [-0.06, 0.3, F + 0.006], [0.66, 0.25, 0.022], NONE, { bevel: 0.006, tone: 0.9 });
    f.block('glasspane', [-0.06, 0.3, F + 0.02], [0.58, 0.17, 0.008], [0.12, 0, 0], { bevel: 0.002 });
    f.block('void', [-0.06, 0.3, F + 0.014], [0.58, 0.17, 0.008], NONE, { bevel: 0.002 });
    const pane = [[-0.325, -0.47], [0.325, -0.47], [0.325, 0.47], [-0.325, 0.47]];
    if (!broken) f.within([-0.08, 1.18, F - 0.01], NONE, () => f.slab('glasspane', pane, 0.006, { tone: 1, spread: 0 }));
    else {
      f.within([-0.08, 1.18, F - 0.01], NONE, () => {
        for (const pts of [[[-0.325, -0.47], [-0.05, -0.47], [-0.17, -0.3], [-0.24, -0.02], [-0.325, 0.1]], [[0.325, 0.47], [-0.1, 0.47], [0.1, 0.33], [0.18, 0.08], [0.325, -0.05]]]) f.slab('glasspane', pts, 0.006, { tone: 1, spread: 0 });
      });
      // a corner of its panel bent out by the bar
      f.within([0.47, 0.2, F], [0, -0.5, 0.03], () => f.block('hull', [-0.1, 0.18, 0.02], [0.2, 0.36, 0.012], NONE, { bevel: 0.003, tone: tint(tone, 0.8) }));
    }
    dab(f, [0, h + 0.006, 0], w - 0.03, d - 0.03, 0.14);
  });
  if (!broken) return;
  const [c, s] = [Math.cos(ry), Math.sin(ry)];
  litter(f, [p[0] + 0.75 * s, p[1], p[2] + 0.75 * c], 0.42, 9);
  for (let i = 0; i < 12; i++) f.stone('ice', [p[0] + 0.65 * s + jit(0.45), p[1] + 0.006, p[2] + 0.65 * c + jit(0.35)], [0.05 + 0.05 * r(), 0.008, 0.03 + 0.04 * r()], [0, r() * 3, 0], { n: 1, round: 0 });
}

// a two-wheeled handcart with sacks and boxes on it
export function handcart(f, p, ry) {
  const { jit } = f;
  f.within(p, [0, ry, 0], () => f.within([0, 0.42, 0], [0.13, 0, 0], () => {
    for (let i = 0; i < 6; i++) f.plank('wood', [-0.36 + i * 0.145, 0, -0.75], [-0.36 + i * 0.145, 0, 0.7], 0.135, 0.03, { tone: 0.95 + jit(0.12) });
    for (const k of [-1, 1]) {
      f.plank('wood', [k * 0.44, 0.13, -0.78], [k * 0.44, 0.13, 0.72], 0.22, 0.03, { n: [1, 0, 0], tone: 0.8 });
      f.tube('wood', [[k * 0.4, -0.03, 0.5], [k * 0.4, -0.02, 1.2], [k * 0.36, 0.05, 1.75]], [0.03, 0.026, 0.022], 7, { tone: 1 });
      f.within([k * 0.55, -0.12, -0.1], [0, 0, 0], () => {
        f.tube('rubber', Array.from({ length: 21 }, (_, i) => [0, 0.32 * Math.cos((i / 20) * TAU), 0.32 * Math.sin((i / 20) * TAU)]), 0.03, 7, { cap: false });
        for (let i = 0; i < 8; i++) f.tube('steel', [[0, 0, 0], [0, 0.31 * Math.cos((i / 8) * TAU), 0.31 * Math.sin((i / 8) * TAU)]], 0.006, 4, { cap: false });
        f.tube('steel', [[-0.05, 0, 0], [0.05, 0, 0]], 0.03, 8);
      });
    }
    f.tube('steel', [[-0.55, -0.12, -0.1], [0.55, -0.12, -0.1]], 0.018, 6);
    crate(f, [-0.14, 0.02, -0.42], [0, 0.1, 0], 0.5, 1);
    f.stone('cloth', [0.16, 0.16, 0.12], [0.52, 0.3, 0.42], [0.05, 0.3, 0.02], { n: 4, round: 0.7, tone: [0.8, 0.7, 0.52] });
    f.stone('cloth', [-0.17, 0.15, 0.3], [0.46, 0.26, 0.4], [0, -0.3, 0], { n: 4, round: 0.7, tone: [0.7, 0.62, 0.48] });
    dab(f, [0, 0.36, 0.1], 0.6, 0.7, 0.1);
  }));
}

const FAIRY = ['fairyred', 'fairygold', 'fairygreen', 'fairyblue'];
// coloured bulbs on a wire from p to q, sagging by sag; they burn only at night
export function fairies(f, p, q, sag = 0.4, { gap = 0.36, size = 0.055, from = 0 } = {}) {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const n = Math.max(2, Math.round(l / gap));
  const at = (t) => [mix(p[0], q[0], t), mix(p[1], q[1], t) - 4 * sag * t * (1 - t), mix(p[2], q[2], t)];
  f.tube('iron', Array.from({ length: Math.max(4, Math.ceil(n / 2)) + 1 }, (_, i, a) => at(i / Math.max(4, Math.ceil(n / 2)))), 0.007, 4, { cap: false });
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at((i + 0.5) / n);
    f.stone(`glow:${FAIRY[(i + from) % 4]}`, [x, y - 0.045, z], [size, size * 1.5, size], [0, 0, 0], { round: 1, rough: 0, n: 2 });
  }
}

// a leaping fish l long with a hook over it, on a round-cornered board facing +z, its outline in lit glass
export function fish(f, p, l, { colour = 'cyan', board = [0.16, 0.3, 0.34] } = {}) {
  f.within(p, [0, 0, 0], () => {
    const h = l * 0.62;
    f.block('hull', [0, 0, -0.05], [l * 1.28, h * 1.25, 0.16], [0, 0, 0], { bevel: 0.08, tone: board });
    // its back and belly, nose to the left and bent as it leaps
    const bend = (x) => 0.16 * l * (1 - ((x / l) * 1.9) ** 2) - 0.09 * l;
    const fat = (t) => 0.155 * l * Math.sin(Math.PI * t ** 0.72) ** 0.8 + 0.02 * l * t;
    const at = (t, s) => [mix(-0.47, 0.3, t) * l, bend(mix(-0.47, 0.3, t) * l) + s * fat(t), 0.055];
    f.sheet('hull', (u, v) => { const q = at(0.02 + 0.98 * u, 2 * v - 1); return [q[0], q[1], 0.045 + 0.05 * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)) * Math.min(1, 6 * u + 0.2)]; }, 26, 10, { w: l, d: h * 0.4, tone: [0.74, 0.95, 0.98] });
    const tail = [at(1, 0), [0.47 * l, bend(0.3 * l) + 0.13 * l, 0.055], [0.4 * l, bend(0.3 * l) - 0.02 * l, 0.055], [0.46 * l, bend(0.3 * l) - 0.19 * l, 0.055], at(1, 0)];
    const glass = (pts) => f.tube(`glow:${colour}`, pts, 0.016 * l ** 0.5, 6);
    glass(Array.from({ length: 19 }, (_, i) => { const q = at(i / 18, 1); return [q[0], q[1], 0.09]; }));
    glass(Array.from({ length: 19 }, (_, i) => { const q = at(i / 18, -1); return [q[0], q[1], 0.09]; }));
    glass(tail.map(([x, y]) => [x, y, 0.09]));
    // the gill, the fins and the eye
    glass(Array.from({ length: 7 }, (_, i) => { const q = at(0.22 + 0.05 * Math.sin((i / 6) * Math.PI), 0.8 - 1.6 * (i / 6)); return [q[0], q[1], 0.1]; }));
    glass([at(0.42, 1), [at(0.55, 1)[0], at(0.55, 1)[1] + 0.09 * l, 0], at(0.74, 1)].map(([x, y]) => [x, y, 0.09]));
    glass([at(0.5, -1), [at(0.66, -1)[0], at(0.66, -1)[1] - 0.06 * l, 0], at(0.68, -1)].map(([x, y]) => [x, y, 0.09]));
    f.stone('glow:sodium', [at(0.1, 0.3)[0], at(0.1, 0.3)[1], 0.09], [0.04 * l, 0.04 * l, 0.03], [0, 0, 0], { round: 1, rough: 0, n: 3 });
    // the line and its hook before the mouth
    const x = -0.55 * l;
    f.tube('steel', [[x, h * 0.6, 0.07], [x, 0.02 * l, 0.07], [x - 0.012 * l, -0.05 * l, 0.07], [x + 0.03 * l, -0.095 * l, 0.07], [x + 0.075 * l, -0.06 * l, 0.07], [x + 0.07 * l, -0.02 * l, 0.07]], 0.01, 6, { tone: 2 });
  });
}

// duckboards laid from [ax, az] to [bx, bz], w wide, pressed into the ground g
export function duckboards(f, [ax, az], [bx, bz], w = 1.3, g = () => 0) {
  const { jit } = f;
  const l = Math.hypot(bx - ax, bz - az);
  const [dx, dz] = [(bx - ax) / l, (bz - az) / l];
  const n = Math.round(l / 0.27);
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) * (l / n);
    const [x, z] = [ax + dx * s, az + dz * s];
    const [px, pz] = [(-dz * w) / 2, (dx * w) / 2];
    const k = 1 + jit(0.06);
    f.plank('wood', [x - px * k, g(x - px, z - pz) + 0.008 + jit(0.006), z - pz * k], [x + px * k, g(x + px, z + pz) + 0.008 + jit(0.006), z + pz * k], 0.235, 0.05, { tone: 1 + jit(0.16), snap: 0.05 });
  }
}

// logs laid across a path along pts and trodden into it, as a log road in little
export function logPath(f, pts, w = 1.5, g = () => 0) {
  const { r, jit } = f;
  for (let i = 1; i < pts.length; i++) {
    const [[ax, az], [bx, bz]] = [pts[i - 1], pts[i]];
    const l = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = [(bx - ax) / l, (bz - az) / l];
    for (let s = 0.12; s < l; s += 0.25) {
      const [x, z] = [ax + dx * s, az + dz * s];
      const q = (w / 2) * (1 + jit(0.12));
      const u = 0.1 + 0.02 * r();
      f.tube('log', [[x + dz * q, g(x + dz * q, z - dx * q) + 0.036 - u, z - dx * q], [x - dz * q, g(x - dz * q, z + dx * q) + 0.036 - u, z + dx * q]], u, 8, { rough: 0.12, capTone: 1.7 });
    }
  }
}

// a pole with a lantern hung on a short chain, its glass called name
export function lampPost(f, [x, y, z], h = 2.5, name = 'porch', mark = {}) {
  f.tube('log', [[x, y - 0.4, z], [x, y + h, z]], [0.07, 0.055], 9, { rough: 0.1, capTone: 1.7 });
  f.tube('wood', [[x, y + h - 0.12, z], [x + 0.5, y + h - 0.02, z]], 0.032, 7);
  chain(f, [x + 0.44, y + h - 0.03, z], [x + 0.44, y + h - 0.24, z], 0.016);
  f.tube('iron', [[x + 0.44, y + h - 0.24, z], [x + 0.44, y + h - 0.29, z], [x + 0.44, y + h - 0.33, z]], [0.02, 0.1, 0.11], 10);
  f.tube(`glow:${name}`, [[x + 0.44, y + h - 0.33, z], [x + 0.44, y + h - 0.43, z], [x + 0.44, y + h - 0.54, z]], [0.06, 0.075, 0.055], 10);
  f.tube('iron', [[x + 0.44, y + h - 0.54, z], [x + 0.44, y + h - 0.58, z]], 0.08, 10);
  f.mark('light', [x + 0.44, y + h - 0.6, z + 0.2], { colour: 'sodium', power: 6, reach: 9, ...mark });
  dab(f, [x, y + h + 0.01, z], 0.14, 0.14, 0.05);
}

// a drift that only lies against something: thin at its open side
export const against = (f, x, z, w, turn = 0, h = 0.5) => drift(f, [x, -0.06, z], w, 1.3, h, turn);
