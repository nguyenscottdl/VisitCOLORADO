// The Redline lab away from the road: a loading dock, a generator, a cold tank in its cage, gas, bins and pipes up the walls, and the hall of the lift behind the hospital

import { dab, drift, door, tubes, chain } from './works.js';
import { drumOf, pallet, covered, handcart, jerrycan, litter } from './supplies.js';
import { write } from './kanji.js';
import { stripes } from './blast.js';
import { tripod } from './dump.js';
import { microscope, tubesRack, jar, centrifuge, meter } from './instruments.js';
import { DOCK } from './labplan.js';

const NONE = [0, 0, 0];
const T = Math.PI / 2;
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const ring = (rad, n, y) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), y, rad * Math.sin((i / n) * TAU)]);

// slats over a dark opening w × h in a wall
function louvre(f, x, y, z, w, h) {
  f.block('void', [x, y, z], [w, h, 0.02], NONE, { bevel: 0.003 });
  for (const [a, b, c, d] of [[0, h / 2, w + 0.1, 0.07], [0, -h / 2, w + 0.1, 0.07], [w / 2, 0, 0.07, h], [-w / 2, 0, 0.07, h]]) f.block('steel', [x + a, y + b, z + 0.03], [c, d, 0.09], NONE, { bevel: 0.01, tone: 1.4 });
  const n = Math.max(3, Math.round(h / 0.11));
  for (let i = 0; i < n; i++) f.block('steel', [x, y - h / 2 + ((i + 0.5) * h) / n, z + 0.04], [w, 0.015, 0.11], [0.65, 0, 0], { bevel: 0.003, tone: 1.35 });
}
// a square duct up a wall from y0 to y1, banded, held on brackets, bent into the wall at its foot
function duct(f, x, y0, y1, s = 0.62) {
  const z = s / 2 + 0.14;
  for (let y = y0; y < y1; y += 1.3) {
    const h = Math.min(1.3, y1 - y);
    f.block('hull', [x, y + h / 2, z], [s, h - 0.02, s], NONE, { bevel: 0.02, tone: 0.72 * (1 + f.jit(0.05)) });
    f.block('steel', [x, y + h, z], [s + 0.08, 0.05, s + 0.08], NONE, { bevel: 0.01, tone: 1.4 });
    f.block('iron', [x, y + h * 0.5, 0.07], [s + 0.2, 0.06, 0.16], NONE, { bevel: 0.01, tone: 1.5 });
  }
  f.block('hull', [x, y0 - s / 2 + 0.02, z - 0.06], [s + 0.04, s, s + 0.2], [0.02, 0, 0], { bevel: 0.05, tone: 0.7 });
  dab(f, [x, y0 + 0.06, z + s / 2 + 0.03], s, 0.12, 0.05);
}
// a wheeled bin with a lid
function bin(f, x, y, z, turn, tone, down = false) {
  f.within([x, y, z], down ? [-T + 0.06, turn, 0] : [0, turn, 0], () => {
    f.block('leafplastic', [0, 0.62, 0], [0.62, 0.98, 0.7], NONE, { bevel: 0.05, taper: -0.12, tone });
    f.block('leafplastic', [0, 1.14, 0.02], [0.7, 0.07, 0.8], [down ? -0.5 : 0.05, 0, 0], { bevel: 0.025, tone });
    f.tube('leafplastic', [[-0.3, 1.12, -0.42], [0.3, 1.12, -0.42]], 0.022, 6, { tone });
    for (const k of [-1, 1]) f.tube('rubber', [[k * 0.24, 0.12, -0.3], [k * 0.33, 0.12, -0.3]], 0.12, 14);
    if (!down) dab(f, [0, 1.17, 0], 0.62, 0.7, 0.09);
  });
}
// gas bottles chained in a rack
function bottles(f, n) {
  f.block('steel', [0, 0.05, 0], [n * 0.3 + 0.1, 0.1, 0.42], NONE, { bevel: 0.015, tone: 1.1 });
  for (const y of [0.62, 1.2]) f.tube('steel', [[-n * 0.15 - 0.05, y, -0.18], [n * 0.15 + 0.05, y, -0.18]], 0.022, 6, { tone: 1.2 });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.3;
    const tone = [[0.3, 0.42, 0.5], [0.7, 0.68, 0.6], [0.5, 0.16, 0.12]][i % 3];
    f.tube('paint', [[x, 0.1, 0], [x, 1.32, 0], [x, 1.46, 0], [x, 1.52, 0]], [0.12, 0.12, 0.06, 0.035], 14, { tone });
    f.tube('brass', [[x, 1.5, 0], [x, 1.6, 0]], 0.022, 6);
    f.tube('steel', [[x - 0.05, 1.6, 0], [x + 0.05, 1.6, 0]], 0.014, 6);
  }
  chain(f, [-n * 0.15, 0.95, 0.14], [n * 0.15, 0.95, 0.14], 0.03);
}
// a diesel generator in its housing, its stack bent over, its cable gone into the wall
function generator(f) {
  f.block('concrete', [0, 0.02, 0], [3.9, 0.3, 1.9], NONE, { bevel: 0.04, wear: 0.015 });
  for (const k of [-1, 1]) f.block('steel', [0, 0.25, k * 0.6], [3.5, 0.16, 0.12], NONE, { bevel: 0.015 });
  f.block('paint', [0, 1.12, 0], [3.4, 1.6, 1.4], NONE, { bevel: 0.05, tone: [0.62, 0.44, 0.1] });
  for (const k of [-1, 1]) f.within([0, 0, k * 0.705], [0, k > 0 ? 0 : Math.PI, 0], () => {
    for (const x of [-1.1, 0, 1.1]) {
      f.block('steel', [x, 1.1, 0.005], [1.02, 1.42, 0.025], NONE, { bevel: 0.012, tone: 1.15 });
      f.tube('steel', [[x + 0.38, 1.0, 0.03], [x + 0.38, 1.0, 0.06], [x + 0.38, 1.2, 0.06], [x + 0.38, 1.2, 0.03]], 0.012, 6, { tone: 1.6 });
    }
    louvre(f, -1.1, 1.35, 0.015, 0.7, 0.6);
    louvre(f, 1.1, 1.35, 0.015, 0.7, 0.6);
  });
  f.tube('rust', [[1.1, 1.9, 0.2], [1.1, 2.75, 0.2], [1.1, 2.95, 0.3], [1.1, 3, 0.55]], 0.09, 12, { tone: 0.8 });
  f.tube('iron', [[1.1, 1.92, 0.2], [1.1, 2.5, 0.2]], 0.16, 14, { tone: 1.4 });
  f.mantle([-0.3, 1.93, 0], 2.6, 1.36, 0.2, NONE, { sharp: 5, over: 0.05, nu: 16, nv: 10 });
  f.tube('rubber', [[-1.6, 0.6, -0.72], [-1.7, 0.2, -0.9], [-1.45, 0.08, -1.6], [-0.95, 0.1, -2.4], [-0.86, 0.45, -2.85], [-0.85, 0.6, -3.14]], 0.045, 8);
  f.tube('rubber', [[-1.4, 0.6, -0.72], [-1.45, 0.2, -1], [-1.2, 0.08, -1.7], [-0.8, 0.1, -2.4], [-0.73, 0.45, -2.85], [-0.73, 0.6, -3.14]], 0.045, 8);
  f.block('steel', [-0.79, 0.6, -3.07], [0.3, 0.2, 0.06], NONE, { bevel: 0.012, tone: 1.3 });
  f.block('glow:red', [1.52, 1.62, 0.725], [0.05, 0.05, 0.02], NONE, { bevel: 0.01 });
}
// a tall tank of something kept very cold: white, on three legs, its pipes furred with frost, coils of fins beside it
function cryo(f, h = 5.4) {
  f.block('concrete', [0.3, 0.02, 0], [4, 0.34, 2.9], NONE, { bevel: 0.05, wear: 0.02 });
  for (let i = 0; i < 3; i++) f.tube('steel', [[0.72 * Math.cos(i * 2.094 + 0.5), 0.1, 0.72 * Math.sin(i * 2.094 + 0.5)], [0.66 * Math.cos(i * 2.094 + 0.5), 1.05, 0.66 * Math.sin(i * 2.094 + 0.5)]], 0.09, 10, { tone: 1.2 });
  f.tube('hull', [[0, 0.78, 0], [0, 0.95, 0], [0, 1.2, 0], [0, h - 0.4, 0], [0, h - 0.12, 0], [0, h, 0]], [0.2, 0.7, 0.92, 0.92, 0.66, 0.12], 36, { tone: 0.98 });
  for (const y of [1.5, 2.9, 4.3]) f.tube('steel', ring(0.93, 36, y), 0.018, 5, { cap: false, tone: 1.6 });
  f.tube('paint', [[0, 3.4, 0], [0, 3.62, 0]], 0.927, 36, { cap: false, tone: [0.55, 0.1, 0.07] });
  f.mantle([0, h - 0.18, 0], 1.3, 1.3, 0.3, NONE, { sharp: 2, over: 0.05, nu: 14, nv: 14 });
  // its ladder
  for (const k of [-0.18, 0.18]) f.tube('steel', [[k, 0.3, 1.06], [k, h + 0.2, 1.06]], 0.018, 6, { tone: 1.5 });
  for (let y = 0.5; y < h; y += 0.3) f.tube('steel', [[-0.18, y, 1.06], [0.18, y, 1.06]], 0.011, 5, { tone: 1.5 });
  for (const k of [-0.18, 0.18]) for (const y of [1.4, h - 0.8]) f.tube('steel', [[k, y, 1.06], [k, y, 0.86]], 0.012, 5, { tone: 1.5 });
  // fins the cold runs through, white with frost
  for (let i = 0; i < 4; i++) {
    const x = 1.4 + i * 0.26;
    f.tube('ice', [[x, 0.4, -0.5], [x, 3.1, -0.5], [x, 3.2, -0.4], [x, 3.2, 0.4], [x, 3.1, 0.5], [x, 0.4, 0.5]], 0.045, 8);
    for (const z of [-0.5, 0.5]) for (let q = 0; q < 4; q++) f.within([x, 1.75, z], [0, (q * Math.PI) / 4, 0], () => f.block('hull', NONE, [0.2, 2.5, 0.008], NONE, { bevel: 0.002, tone: 1.25 }));
  }
  f.tube('ice', [[0, 0.8, 0], [0.4, 0.55, 0], [1.4, 0.45, -0.3], [2.2, 0.45, -0.5]], 0.06, 9);
  f.tube('ice', [[2.18, 0.5, 0.5], [2.4, 0.5, 0.2], [2.4, 0.42, -1.4]], 0.06, 9);
}
// wire mesh panels round a pad, along pts, on steel posts
function cage(f, pts, h = 2.3) {
  for (let i = 1; i < pts.length; i++) {
    const [[ax, az], [bx, bz]] = [pts[i - 1], pts[i]];
    const l = Math.hypot(bx - ax, bz - az);
    f.within([ax, 0, az], [0, Math.atan2(az - bz, bx - ax), 0], () => {
      const n = Math.max(1, Math.round(l / 1.9));
      for (let k = 0; k <= n; k++) f.tube('steel', [[(k * l) / n, 0, 0], [(k * l) / n, h + 0.12, 0]], 0.032, 7, { tone: 1.3 });
      for (const y of [0.12, h * 0.55, h]) f.tube('steel', [[0, y, 0], [l, y, 0]], 0.02, 6, { tone: 1.3 });
      f.fine(() => {
        const s = 0.13;
        for (let u = -h; u < l; u += s) for (const k of [0, 1]) {
          const [u0, u1] = [Math.max(0, u), Math.min(l, u + h)];
          if (u1 - u0 < 0.05) continue;
          const y = (v) => (k ? h - (v - u) : v - u);
          f.tube('steel', [[u0, y(u0), 0], [u1, y(u1), 0]], 0.0035, 3, { cap: false, tone: 1.5 });
        }
      });
    });
  }
}

// the back of the hospital, its frame's z 0 at the wall and +z away from it; g(u, d) is the ground
function behindIt(f, g) {
  const { r, jit } = f;
  const { u0, u1, d, h } = DOCK;
  const um = (u0 + u1) / 2;
  // the dock: cast concrete with a steel edge, rubber along it, steps up at one end
  f.block('concrete', [um, h / 2 - 0.4, d / 2], [u1 - u0, h + 0.8, d], NONE, { bevel: 0.03, wear: 0.012, tone: 1.02 });
  f.block('steel', [um, h - 0.06, d + 0.01], [u1 - u0 + 0.02, 0.14, 0.05], NONE, { bevel: 0.01, tone: 1.2 });
  f.within([um, h - 0.42, d + 0.012], NONE, () => stripes(f, u1 - u0 - 0.2, 0.24, 0.42));
  for (let i = 0; i < 5; i++) f.block('rubber', [mix(u0 + 0.5, u1 - 0.5, i / 4), h - 0.56, d + 0.1], [0.3, 0.5, 0.2], NONE, { bevel: 0.03 });
  for (let i = 0; i < 5; i++) f.block('concrete', [u1 + 0.17 + i * 0.3, (h * (5 - i)) / 12 - 0.4, 0.75], [0.32, (h * (5 - i)) / 6 + 0.8, 1.3], NONE, { bevel: 0.02, wear: 0.01, tone: 0.98 });
  f.tube('steel', [[u1 + 0.1, h, 1.36], [u1 + 0.1, h + 1, 1.36], [u1 + 1.5, 1.05, 1.36], [u1 + 1.5, 0, 1.36]], 0.026, 7, { tone: 1.4 });
  f.tube('steel', [[u1 - 0.05, h, d - 0.1], [u1 - 0.05, h + 1.02, d - 0.1], [u1 - 0.05, h + 1.02, 1.5], [u1 - 0.05, h, 1.5]], 0.026, 7, { tone: 1.4 });
  f.mantle([u0 + 1.4, h + 0.01, d - 0.75], 2.6, 1.4, 0.16, NONE, { sharp: 3, over: 0.03, nu: 14, nv: 10 });
  // its roller shutter, a hand's breadth up, and the canopy with its lights
  f.within([-4.8, h, 0.06], NONE, () => {
    f.block('void', [0, 1.4, 0.03], [3.3, 2.8, 0.02], NONE, { bevel: 0.003 });
    for (let i = 0; i < 25; i++) f.block('steel', [0, 0.2 + i * 0.105, 0.085 + (i % 2) * 0.012], [3.28, 0.1, 0.03], NONE, { bevel: 0.008, tone: 1.05 + jit(0.05) });
    f.block('iron', [0, 0.13, 0.1], [3.28, 0.09, 0.07], NONE, { bevel: 0.01, tone: 1.4 });
    for (const k of [-1, 1]) f.block('steel', [k * 1.71, 1.42, 0.09], [0.16, 2.86, 0.18], NONE, { bevel: 0.015, tone: 1.3 });
    f.block('steel', [0, 3, 0.2], [3.7, 0.42, 0.42], NONE, { bevel: 0.03, tone: 1.15 });
    f.within([-1.2, 2.05, 0.115], NONE, () => write(f, '第二', [0.3, 0.2, 0.004], 0.36, { gap: 1.2, tone: [0.75, 0.72, 0.6] }));
  });
  const y = h + 3.5;
  f.block('steel', [um, y, 1.35], [u1 - u0 + 0.5, 0.12, 2.7], [0.05, 0, 0], { bevel: 0.02, tone: 1 });
  for (const u of [u0 + 0.1, um, u1 - 0.1]) f.tube('steel', [[u, y + 1.1, 0.02], [u, y + 0.06, 2.5]], 0.03, 7, { tone: 1.3 });
  f.mantle([um, y + 0.06, 1.35], u1 - u0 + 0.4, 2.6, 0.3, [0.05, 0, 0], { sharp: 6, over: 0.06, nu: 30, nv: 12 });
  f.icicles([u0 - 0.1, y - 0.12, 2.7], [u1 + 0.1, y - 0.12, 2.7], 26, 0.42);
  tubes(f, [-6.2, y - 0.1, 1.5], [T, 0, 0], 1.6, { power: 9, reach: 10 });
  tubes(f, [-3.4, y - 0.1, 1.5], [T, 0, 0], 1.6, { dead: true });
  // what was left on it, half unloaded
  f.within([-7.15, h, 1.1], [0, 0.12, 0], () => (pallet(f, NONE), f.block('hull', [0, 0.46, 0], [0.9, 0.62, 0.8], [0, 0.1, 0], { bevel: 0.04, tone: 0.8 }), f.block('hull', [0.05, 0.98, 0], [0.7, 0.42, 0.62], [0, -0.2, 0], { bevel: 0.04, tone: 0.95 })));
  covered(f, [-2.75, h, 0.85], 0.2, [1.1, 0.95, 0.9]);
  handcart(f, [-4.4, g(-4.4, 4.6), 4.6], 0.6);
  // a steel door into the back rooms, its lamp over it
  f.block('concrete', [1.2, 0.02, 0.6], [1.9, 0.36, 1.2], NONE, { bevel: 0.03, wear: 0.012 });
  door(f, [1.2, 0.2, 0.05], 0, 1.05, 2.15, 'normal', { kind: 'steel', tone: 1.1, shallow: true });
  tubes(f, [1.2, 2.75, 0.03], [0.5, 0, 0], 0.8, { power: 5, reach: 7 });
  // pipes, vents and ducts up the wall
  duct(f, 4.8, 0.9, 10.3, 0.5);
  duct(f, 9.6, 0.9, 6.6, 0.5);
  louvre(f, 3.6, 0.46, 0.05, 1.4, 0.6);
  louvre(f, 8.4, 0.46, 0.05, 1.4, 0.6);
  for (const [i, u] of [2.29, 2.42, 2.53].entries()) f.tube(i === 1 ? 'copper' : 'steel', [[u, 0, 0.3], [u, 10 - 2.9 * i, 0.3], [u, 10.2 - 2.9 * i, 0.15]], 0.045 - 0.008 * i, 8, { tone: 1.3 });
  for (let v = 1.4; v < 4; v += 1.2) f.block('steel', [2.41, v, 0.24], [0.44, 0.05, 0.09], NONE, { bevel: 0.006, tone: 1.3 });
  f.tube('steel', [[-9.6, 10.4, 0.12], [-9.6, 0.4, 0.12], [-9.6, 0.2, 0.3]], 0.055, 9, { tone: 1.5 });
  for (const u of [-10.8, 6]) tubes(f, [u, 3.2, 0.14], [0.5, 0, 0], 1.3, { power: 7, reach: 10 });
  // the generator, its fuel, and the cold tank in its cage
  f.within([3.6, g(3.6, 3.1), 3.1], [0, 0.03, 0], () => generator(f));
  for (const [u, q, t, lying] of [[6.0, 3.9, 0.3, false], [6.55, 3.5, 1.2, false], [5.95, 4.75, 1.1, true], [6.65, 2.7, 0.2, false]]) f.within([u, g(u, q), q], [0, 0, 0], () => drumOf(f, NONE, t, { tone: [0.7, 0.42, 0.08], lying }));
  jerrycan(f, [5.55, g(5.55, 3.7), 3.7], 0.4);
  jerrycan(f, [5.4, g(5.4, 4.05), 4.05], 1.1, [0.5, 0.18, 0.12]);
  f.within([8.95, g(8.95, 2.6), 2.6], NONE, () => {
    cryo(f);
    cage(f, [[-1.75, -1.6], [-1.75, 1.7], [2.55, 1.7], [2.55, -1.6]]);
  });
  // bins for what the wards threw out
  for (const [u, q, t, tone, down] of [[-8.65, 0.72, 0.1, [0.72, 0.5, 0.06]], [-10.2, 0.74, -0.1, [0.72, 0.5, 0.06]], [-11, 0.76, 0.2, [0.55, 0.1, 0.07]], [-10.7, 2.6, 0.9, [0.72, 0.5, 0.06], true]]) bin(f, u, g(u, q), q, t, tone, down);
  litter(f, [-10.4, g(-10.4, 3.6), 3.6], 1.1, 6);
  // work lights set up in the snow, and the lead to them
  f.within([0.2, g(0.2, 5.6), 5.6], [0, Math.PI + 0.5, 0], () => tripod(f, true));
  f.mark('lamp', [0.2, g(0.2, 5.6) + 1.9, 5.3], { colour: 'tube', power: 8, reach: 11, halo: 1 });
  f.tube('rubber', [[0.2, 0.06, 5.6], [0.7, 0.05, 5.1], [1.2, 0.05, 4.1], [1.8, 0.2, 3.4]].map(([a, b, c]) => [a, b + g(a, c), c]), 0.018, 6);
  for (const [u, q, w, hh] of [[-6.3, 3.3, 6, 0.42], [3.6, 4.5, 4, 0.4], [9, 5, 4, 0.45], [-11, 1.6, 2.2, 0.35], [6.7, 0.6, 3, 0.5]]) drift(f, [u, g(u, q) - 0.06, q], w, 1.5, hh, r() * 0.2);
}
// what stands before a side wall; far is the one with no stair
function besideIt(f, g, far) {
  const { jit } = f;
  if (far) {
    f.within([-6.9, g(-6.9, 1), 1], NONE, () => {
      f.block('concrete', [0, 0.02, 0], [3.4, 0.3, 1.7], NONE, { bevel: 0.04, wear: 0.015 });
      f.within([-0.7, 0.17, -0.35], NONE, () => bottles(f, 5));
      f.within([0.95, 0.17, -0.35], NONE, () => bottles(f, 3));
      cage(f, [[-1.6, -0.9], [-1.6, 0.75], [1.6, 0.75], [1.6, -0.9]], 2.05);
    });
    f.block('concrete', [2.46, 0.02, 0.6], [1.9, 0.36, 1.2], NONE, { bevel: 0.03, wear: 0.012 });
    door(f, [2.46, 0.2, 0.05], 0, 1.05, 2.15, 'normal', { kind: 'steel', tone: 1.1, shallow: true });
    tubes(f, [2.46, 2.75, 0.06], [0.5, 0, 0], 0.8, { power: 5, reach: 7 });
    duct(f, 3.69, 0.9, 10.3, 0.5);
    louvre(f, 0, 0.46, 0.05, 1.4, 0.6);
    bin(f, 0.55, g(0.55, 0.78), 0.78, 0.06, [0.72, 0.5, 0.06]);
    covered(f, [5.6, g(5.6, 1.2), 1.2], 0.1, [1.3, 1, 1.1]);
    tubes(f, [-7.37, 3.2, 0.14], [0.5, 0, 0], 1.3, { power: 6, reach: 9 });
    for (const [u, w] of [[-1.6, 2.6], [4.6, 2], [7.4, 2.4]]) drift(f, [u, g(u, 0.8) - 0.06, 0.8], w, 1.5, 0.5, jit(0.1));
  } else {
    louvre(f, -4.91, 0.46, 0.05, 1.4, 0.6);
    duct(f, -6.14, 0.9, 10.3, 0.5);
    f.within([-6.1, g(-6.1, 1.7), 1.7], [0, 0.04, 0], () => {
      f.block('concrete', [0, 0.02, 0], [2.6, 0.3, 1.3], NONE, { bevel: 0.04, wear: 0.015 });
      for (const k of [-0.62, 0.62]) {
        f.block('hull', [k, 0.72, 0], [1.1, 1.1, 0.95], NONE, { bevel: 0.03, tone: 0.8 });
        louvre(f, k, 0.72, 0.48, 0.85, 0.8);
        f.tube('steel', ring(0.36, 26, 0).map(([a, , b]) => [k + a, 1.28, b]), 0.02, 6, { cap: false, tone: 1.4 });
        f.tube('void', [[k, 1.265, 0], [k, 1.275, 0]], 0.35, 26);
        dab(f, [k, 1.29, 0], 0.9, 0.8, 0.12);
      }
    });
    tubes(f, [7.37, 3.2, 0.14], [0.5, 0, 0], 1.3, { power: 6, reach: 9 });
    bin(f, 6.2, g(6.2, 0.78), 0.78, -0.06, [0.72, 0.5, 0.06]);
    bin(f, 7, g(7, 0.76), 0.76, 0.1, [0.55, 0.1, 0.07]);
    for (let i = 0; i < 2; i++) f.within([4.7, g(4.7, 0.9) + 0.02 + i * 0.11, 0.9], [0, 0.06 - i * 0.1, 0], () => pallet(f, NONE));
    for (const [u, w] of [[-3, 2.6], [5.6, 3.4]]) drift(f, [u, g(u, 0.9) - 0.06, 0.9], w, 1.4, 0.4, jit(0.1));
  }
}
// all of it, in the lab's own metres on the ground g(x, z), round a block x either side, from z back to front
export function labYard(f, g, { x: X, back, front }) {
  f.within([0, 0, back - 0.02], [0, Math.PI, 0], () => behindIt(f, (u, d) => g(-u, back - 0.02 - d)));
  const mid = (back + front) / 2;
  for (const k of [-1, 1]) f.within([k * (X + 0.02), 0, mid], [0, k * T, 0], () => besideIt(f, (u, d) => g(k * (X + 0.02 + d), mid - k * u), k < 0));
}

// ---- the hall of the lift, behind the hospital's rooms ----
const [HX, HZ, HH] = [6.74, 5.74, 3.4];
// its walls, floor and ceiling, open over the shaft pit { x, z, w }: washed concrete over a painted dado, a red line round it all, lights in rows
export function labShell(f, pit) {
  const { r, jit, lump } = f;
  const wall = (W, holes = []) => {
    const n = Math.round(W / 1.5);
    for (let i = 0; i < n; i++) {
      const u = -W / 2 + ((i + 0.5) * W) / n;
      if (holes.some(([a, b]) => u > a && u < b)) continue;
      f.block('concrete', [u, HH / 2, -0.02], [W / n - 0.008, HH, 0.08], NONE, { bevel: 0.006, tone: (0.86 + jit(0.04)) * (0.96 + 0.1 * lump(u, W)) });
      f.block('paint', [u, 0.47, 0.024], [W / n - 0.006, 0.94, 0.012], NONE, { bevel: 0.003, tone: [0.26, 0.33, 0.32] });

    }
    f.block('rubber', [0, 0.06, 0.03], [W, 0.12, 0.02], NONE, { bevel: 0.005, tone: 1.6 });
    // the red line
    if (!holes.length) f.block('glow:red', [0, 1, 0.034], [W, 0.09, 0.02], NONE, { bevel: 0.004 });
    else for (const k of [-1, 1]) f.block('glow:red', [(k * (W / 2 + holes[0][1])) / 2, 1, 0.034], [W / 2 - holes[0][1], 0.09, 0.02], NONE, { bevel: 0.004 });
  };
  for (const k of [-1, 1]) f.within([k * HX, 0, 0], [0, -k * T, 0], () => wall(2 * HZ));
  f.within([0, 0, -HZ], NONE, () => wall(2 * HX));
  f.within([0, 0, HZ], [0, Math.PI, 0], () => { wall(2 * HX, [[-1.0, 1.0]]); f.block('concrete', [0, (2.4 + HH) / 2, -0.02], [2, HH - 2.4, 0.08], NONE, { bevel: 0.006, tone: 0.86 }); });
  // floor plates, scuffed, with a yellow way from the door to the lift
  const [px, pz, ph] = [pit.x, pit.z, pit.w / 2 + 0.02];
  const tile = 1.12;
  for (let i = 0; i < 12; i++) for (let j = 0; j < 10; j++) {
    const [x0, z0] = [-6.75 + i * (13.5 / 12), -5.75 + j * (11.5 / 10)];
    const [x1, z1] = [x0 + 13.5 / 12, z0 + 11.5 / 10];
    for (const [a, b, c, d] of cut([x0, x1, z0, z1], [px - ph, px + ph, pz - ph, pz + ph])) f.block('slab', [(a + b) / 2, 0.006, (c + d) / 2], [b - a - 0.006, 0.02, d - c - 0.006], NONE, { bevel: 0.002, tone: (0.62 + jit(0.05)) * (0.9 + 0.16 * lump(x0 * tile, z0)) });
  }
  // the dark under its joints, and the sill under the blast door
  for (const [a, b, c, d] of cut([-6.75, 6.75, -5.75, 5.75], [px - ph, px + ph, pz - ph, pz + ph])) f.block('dark', [(a + b) / 2, -0.012, (c + d) / 2], [b - a, 0.02, d - c], NONE, { bevel: 0.002, tone: 0.25 });
  f.block('steel', [0, 0, 5.9], [2, 0.035, 0.4], NONE, { bevel: 0.006, tone: 0.7 });
  for (const [ax, az, bx, bz] of [[-1.35, 5.5, -1.35, -1.4], [1.35, 5.5, 1.35, -0.2], [1.35, -0.2, 2.2, -1.4]]) {
    const l = Math.hypot(bx - ax, bz - az);
    const n = Math.round(l / 0.6);
    for (let i = 0; i < n; i++) if (r() < 0.9) f.block('paint', [mix(ax, bx, (i + 0.5) / n), 0.019, mix(az, bz, (i + 0.5) / n)], [0.09, 0.004, l / n - 0.03], [0, Math.atan2(bx - ax, bz - az), 0], { bevel: 0.001, tone: [0.75, 0.52, 0.07] });
  }
  // the ceiling and its lights: two rows, one gone and one hanging by an end
  for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) f.block('concrete', [-6 + i * 1.5, HH - 0.005, -4.8 + j * 1.92], [1.49, 0.04, 1.91], NONE, { bevel: 0.006, tone: 0.72 + jit(0.03) });
  for (const [i, x] of [-3.6, 1.1].entries()) for (const [j, z] of [-3.7, 0, 3.6].entries()) {
    const n = i * 3 + j;
    if (n === 4) f.within([x, HH - 0.42, z], [0, 0, 0.42], () => tubes(f, NONE, [T, 0, 0], 1.7, { dead: true }));
    else tubes(f, [x, HH - 0.12, z], [T, 0, 0], 1.7, { colour: 'tube', power: 0.8, reach: 5, glow: 0.35 });
  }
  // the kit's lamp over the middle, and what they all throw together
  f.block('glow:tube', [0, 3.31, -1.5], [1.1, 0.04, 0.06]);
  f.mark('light', [-2.3, 2.75, 1.4], { colour: 'tube', power: 44, reach: 15 });
  f.mark('light', [1.6, 2.75, -1.8], { colour: 'tube', power: 36, reach: 15 });
}
// what is left of a rectangle [x0, x1, z0, z1] with another cut out of it
function cut([x0, x1, z0, z1], [a0, a1, b0, b1]) {
  if (x1 <= a0 || x0 >= a1 || z1 <= b0 || z0 >= b1) return [[x0, x1, z0, z1]];
  const [m0, m1] = [Math.max(z0, b0), Math.min(z1, b1)];
  return [[x0, x1, z0, m0], [x0, x1, m1, z1], [x0, Math.max(x0, a0), m0, m1], [Math.min(x1, a1), x1, m0, m1]].filter(([a, b, c, d]) => b - a > 0.01 && d - c > 0.01);
}
// what they were working at when they left: a long bench of glass, suits on hooks, lockers, a trolley
export function labWork(f) {
  const { r, jit } = f;
  // the bench by the door, against the front wall
  f.within([-4.55, 0, 5.28], [0, Math.PI, 0], () => {
    f.block('hull', [0, 0.92, 0], [3, 0.06, 0.74], NONE, { bevel: 0.012, tone: 1.05 });
    for (const x of [-1.42, 0, 1.42]) f.block('steel', [x, 0.45, 0], [0.05, 0.9, 0.66], NONE, { bevel: 0.01, tone: 1.2 });
    f.block('hull', [-0.72, 0.62, 0.02], [1.32, 0.5, 0.62], NONE, { bevel: 0.015, tone: 0.8 });
    for (const x of [-1.05, -0.4]) f.tube('steel', [[x - 0.1, 0.72, 0.34], [x - 0.1, 0.72, 0.37], [x + 0.1, 0.72, 0.37], [x + 0.1, 0.72, 0.34]], 0.008, 5, { tone: 1.6 });
    f.within([-1.1, 0.95, 0], [0, 0.3, 0], () => microscope(f));
    f.within([-0.45, 0.95, 0.05], [0, -0.2, 0], () => centrifuge(f));
    f.within([0.25, 0.95, 0.1], [0, 0.2, 0], () => tubesRack(f));
    f.within([0.62, 0.95, -0.12], NONE, () => jar(f));
    f.within([0.84, 0.95, 0.02], NONE, () => jar(f, { full: false }));
    f.within([1.22, 0.95, -0.02], [0, -0.35, 0], () => meter(f));
  });
  // suits on hooks on the right wall, past the cabinets
  f.within([6.68, 0, 5.46], [0, -T, 0], () => {
    f.block('steel', [-0.26, 1.92, 0.03], [0.98, 0.08, 0.05], NONE, { bevel: 0.01, tone: 1.3 });
    for (let i = 0; i < 2; i++) {
      const x = -i * 0.5;
      const tone = [0.78, 0.6, 0.1].map((v) => v * (0.85 + 0.2 * r()));
      f.tube('steel', [[x, 1.92, 0.05], [x, 1.9, 0.14], [x, 1.98, 0.15]], 0.01, 5, { tone: 1.6 });
      f.tube('cloth', [[x, 1.84, 0.13], [x, 1.7, 0.15], [x + jit(0.01), 1.2, 0.14], [x, 0.98, 0.14]], [0.06, 0.17, 0.15, 0.16], 14, { tone, rough: 0.05 });
      f.stone('cloth', [x, 1.8, 0.17], [0.27, 0.32, 0.26], NONE, { round: 0.9, rough: 0.05, n: 4, tone });
      f.within([x, 1.79, 0.29], [-0.1, 0, 0], () => f.pane('dark', [[-0.09, -0.06], [0.09, -0.06], [0.1, 0.06], [-0.1, 0.06]]));
      for (const k of [-1, 1]) {
        f.tube('cloth', [[x + k * 0.15, 1.62, 0.14], [x + k * 0.21, 1.3, 0.16], [x + k * 0.2, 1.02, 0.2]], [0.075, 0.06, 0.05], 9, { tone, rough: 0.05 });
        f.stone('rubber', [x + k * 0.2, 0.96, 0.21], [0.09, 0.15, 0.08], NONE, { round: 0.8, rough: 0.06, n: 3 });
        f.tube('cloth', [[x + k * 0.075, 1.02, 0.14], [x + k * 0.085, 0.6, 0.15], [x + k * 0.085, 0.24, 0.14]], [0.085, 0.075, 0.07], 9, { tone, rough: 0.05 });
        f.block('rubber', [x + k * 0.085, 0.16, 0.18], [0.12, 0.16, 0.28], NONE, { bevel: 0.04 });
      }
    }
  });
  // a trolley left on the way, its sheet thrown back
  f.within([-2.5, 0, 1.9], [0, 0.35, 0], () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) (f.tube('steel', [[a * 0.3, 0.1, b * 0.8], [a * 0.3, 0.8, b * 0.8]], 0.016, 6, { tone: 1.6 }), f.tube('rubber', [[a * 0.3 - 0.015, 0.06, b * 0.8], [a * 0.3 + 0.015, 0.06, b * 0.8]], 0.06, 12));
    f.block('hull', [0, 0.82, 0], [0.7, 0.05, 1.9], NONE, { bevel: 0.015, tone: 1.05 });
    f.block('cloth', [0, 0.89, 0], [0.66, 0.1, 1.84], NONE, { bevel: 0.035, tone: [0.75, 0.8, 0.8] });
    f.sheet('cloth', (u, v) => [(u - 0.5) * (0.74 + 0.2 * v), 0.955 - 0.5 * Math.max(0, Math.abs(u - 0.5) * 2 - 0.86) * 3 * v + 0.02 * Math.sin(u * 19 + v * 5), mix(0.1, 0.95, v)], 20, 12, { w: 0.8, d: 0.9, tone: [0.8, 0.84, 0.86] });
  });
}
