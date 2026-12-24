// The tops of the mine's newer lifts: a steel-lined shaft, its frame and rails, and the lift house by the shelter's gate

import { SHAFTS } from './sites.js';
import { tubes, wire, lightproof } from './works.js';
import { stripes } from './blast.js';

const TAU = Math.PI * 2;
const H = Math.PI / 2;
const FLAT = [0, 0, 0];
const WARN = [0.62, 0.41, 0.07];
const ring = (rad, n = 24) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);
export const shaftOf = (id) => SHAFTS.find((s) => s.site === id);

// a shaft's mouth in its site's metres: plates down into the dark, a frame up to a hatch in the ceiling at y top, rails, a control post, a bell and a tube over the way in, or a red lamp
export function pithead(f, at, { top = 3.36, deep = 7, red = false } = {}) {
  const { r, jit } = f;
  const h = at.w / 2;
  const y0 = at.floor;
  f.within([at.x, 0, at.z], FLAT, () => {
    for (let s = 0; s < 4; s++) f.within(FLAT, [0, s * H, 0], () => {
      f.block('concrete', [0, y0 / 2 - 0.2, h + 0.09], [2 * h + 0.3, y0 + 0.4, 0.18], FLAT, { bevel: 0.02, tone: 0.75 });
      for (let y = -0.75; y > -deep; y -= 0.86) for (const k of [-1, 1]) f.block('steel', [(k * h) / 2, y, h + 0.06], [h - 0.02, 0.84, 0.08], FLAT, { bevel: 0.02, tone: 0.62 + jit(0.12) });
      for (let y = -0.32; y > -deep; y -= 1.72) f.block('armour', [0, y, h + 0.03], [2 * h, 0.14, 0.12], FLAT, { bevel: 0.02, tone: 0.8 });
    });
    lightproof(f, h, -0.05, -deep - 0.4);
    // the air from below keeps the snow off round it
    f.mark('open', [0, 0.1, 0], { reach: 2.3 });
    // guide rails, and the frame they run up into
    for (const k of [-1, 1]) f.block('iron', [k * (h - 0.05), (top - deep) / 2, 0], [0.07, top + deep, 0.1], FLAT, { bevel: 0.01, tone: 1.5 });
    const p = h + 0.1;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      f.block('rust', [a * p, top / 2, b * p], [0.14, top, 0.14], FLAT, { bevel: 0.015, tone: 0.75 });
      f.block('steel', [a * p, y0 + 0.02, b * p], [0.3, 0.04, 0.3], FLAT, { bevel: 0.01 });
    }
    for (const k of [-1, 1]) {
      f.block('rust', [0, top - 0.1, k * p], [2 * p + 0.14, 0.2, 0.13], FLAT, { bevel: 0.015, tone: 0.75 });
      f.block('rust', [k * p, top - 0.1, 0], [0.13, 0.2, 2 * p + 0.14], FLAT, { bevel: 0.015, tone: 0.75 });
      f.tube('iron', [[k * p, y0 + 1.1, -p], [k * p, top - 0.2, p]], 0.02, 6, { tone: 1.5 });
    }
    f.tube('iron', [[-p, y0 + 1.1, -p], [p, top - 0.2, -p]], 0.02, 6, { tone: 1.5 });
    f.tube('iron', [[p, y0 + 1.1, -p - 0.03], [-p, top - 0.2, -p - 0.03]], 0.02, 6, { tone: 1.5 });
    // the hatch the chain goes up through
    f.block('void', [0, top - 0.008, 0], [0.9, 0.016, 0.9], FLAT, { bevel: 0.002 });
    for (let s = 0; s < 4; s++) f.within(FLAT, [0, s * H, 0], () => f.block('steel', [0, top - 0.04, 0.5], [1.08, 0.1, 0.09], FLAT, { bevel: 0.015 }));
    // rails round three sides
    const q = h + 0.06;
    for (const [a, b] of [[[-q, q], [-q, -q]], [[-q, -q], [q, -q]], [[q, -q], [q, q]]]) for (const y of [0.52, 1.04]) f.tube('rust', [[a[0], y0 + y, a[1]], [b[0], y0 + y, b[1]]], 0.026, 7, { tone: 0.9 });
    for (const [a, b] of [[-q, 0], [0, -q], [q, 0]]) f.tube('rust', [[a, y0, b], [a, y0 + 1.07, b]], 0.03, 7, { tone: 0.85 });
    // paint on the sill
    f.within([0, y0 + 0.006, h + 0.5], [-H, 0, 0], () => stripes(f, 2 * h, 0.3, 0.3, WARN));
    // the control post and its bell
    f.within([h + 0.28, y0, h + 0.34], [0, -0.35, 0], () => {
      f.block('steel', [0, 0.52, 0], [0.09, 1.04, 0.09], FLAT, { bevel: 0.01 });
      f.block('armour', [0, 1.16, 0.02], [0.26, 0.38, 0.16], FLAT, { bevel: 0.03 });
      f.block('glow:red', [0, 1.26, 0.105], [0.06, 0.06, 0.02], FLAT, { bevel: 0.012 });
      f.tube('iron', [[0, 1.12, 0.1], [0, 1.12, 0.13]], 0.034, 10, { tone: 1.6 });
      f.tube('rubber', [[0, 1.34, 0], [0.02, 1.7, -0.02], [-0.06, 2.3, -0.1], [-0.16, top - 0.2, -0.2]], 0.014, 6);
    });
    f.tube('copper', [[-p, 2.42, p + 0.14], [-p, 2.34, p + 0.14], [-p, 2.2, p + 0.14], [-p, 2.17, p + 0.14]], [0.03, 0.085, 0.11, 0.13], 14);
    f.block('iron', [-p, 2.44, p + 0.09], [0.04, 0.05, 0.16], FLAT, { bevel: 0.008, tone: 1.5 });
    if (red) {
      f.block('steel', [0, top - 0.24, p + 0.1], [0.7, 0.14, 0.12], FLAT, { bevel: 0.02 });
      f.block('glow:red', [0, top - 0.26, p + 0.17], [0.56, 0.07, 0.04], FLAT, { bevel: 0.015 });
      f.mark('light', [0, top - 0.6, p + 0.5], { colour: 'red', power: 4, reach: 5 });
    } else tubes(f, [0, top - 0.3, p + 0.11], [0.5, 0, 0], 1.4, { power: 8, reach: 9 });
  });
}

// cast concrete w × h × d about p, in panels
function cast(f, [x, y, z], [w, h, d], tone = 0.95) {
  const long = w > d;
  const [m, n] = [Math.max(1, Math.round((long ? w : d) / 1.75)), Math.max(1, Math.round(h / 1.15))];
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
    const a = ((i + 0.5) / m - 0.5) * (long ? w : d);
    f.block('concrete', [x + (long ? a : 0), y - h / 2 + ((j + 0.5) * h) / n, z + (long ? 0 : a)], [long ? w / m - 0.018 : w, h / n - 0.018, long ? d : d / m - 0.018], FLAT, { bevel: 0.03, wear: 0.012, tone: tone * (1 + f.jit(0.1)) });
  }
}

// the lift house beside the shelter's gate: a low cast block with buttresses, a slab roof under snow and the winding gear on it
export function lifthouse(f) {
  const { r, jit } = f;
  const at = shaftOf('gate');
  const TOP = 3.7;
  f.within([at.x, 0, 8], FLAT, () => {
    for (const k of [-1, 1]) {
      cast(f, [k * 2.5, TOP / 2 - 0.1, 0], [0.7, TOP + 0.2, 5.2]);
      cast(f, [k * 2.05, TOP / 2 - 0.1, 2.3], [1.1, TOP + 0.2, 0.6], 0.9);
      for (const z of [-1.7, 0.3]) f.block('concrete', [k * 3.02, 1.3, z], [0.62, 2.9, 0.55], FLAT, { bevel: 0.06, taper: 0.4, wear: 0.02 });
      // tubes and a painted band at each side of the way in
      f.within([k * 2.05, 0.55, 2.612], FLAT, () => stripes(f, 0.86, 0.62, 0.34, WARN));
      tubes(f, [k * 2.05, 2.15, 2.68], [0, 0, H], 1.4, { power: 9, reach: 11 });
    }
    cast(f, [0, TOP / 2 - 0.1, -2.3], [5.7, TOP + 0.2, 0.6]);
    f.block('concrete', [0, TOP - 0.42, 2.34], [3.1, 0.84, 0.62], FLAT, { bevel: 0.06, wear: 0.02 });
    // the floor, open over the shaft
    const hole = at.w / 2 + 0.17;
    const mid = at.z - 8;
    for (const [x, z, w, d] of [[0, (2.5 + mid + hole) / 2, 4.4, 2.5 - mid - hole], [0, (mid - hole - 2.05) / 2, 4.4, mid - hole + 2.05], [-(hole + 2.2) / 2, mid, 2.2 - hole, 2 * hole], [(hole + 2.2) / 2, mid, 2.2 - hole, 2 * hole]]) if (w > 0.02 && d > 0.02) f.block('slab', [x, -0.1, z], [w, 0.4, d], FLAT, { bevel: 0.01, tone: 0.8 });
    // the ceiling and the roof over it
    f.block('concrete', [0, TOP + 0.2, 0], [6.3, 0.4, 5.8], FLAT, { bevel: 0.08, wear: 0.03 });
    f.mantle([0, TOP + 0.4, 0], 6.2, 5.7, 0.62, FLAT, { over: 0.2, sharp: 6, nu: 26, nv: 24 });
    f.icicles([-3, TOP + 0.02, 2.88], [3, TOP + 0.02, 2.88], 17, 0.8);
    // the winding gear: a steel hut, its louvres, and a wheel standing out of it
    f.within([0, TOP + 0.4, mid], FLAT, () => {
      f.block('armour', [0, 0.75, -0.2], [2.5, 1.9, 1.9], FLAT, { bevel: 0.07 });
      for (const k of [-1, 1]) for (let i = 0; i < 5; i++) f.block('steel', [k * 1.27, 0.62 + i * 0.17, -0.2], [0.05, 0.1, 1.2], [0, 0, k * 0.5], { bevel: 0.01 });
      f.mantle([0, 1.7, -0.2], 2.5, 1.9, 0.34, FLAT, { over: 0.1, sharp: 6, nu: 16, nv: 14 });
      f.within([0, 1.5, 0.98], [0, H, 0], () => {
        for (const [q, w] of [[0.86, 0.07], [0.76, 0.045]]) f.tube('rust', ring(q, 30).map(([a, b]) => [a, b, 0]), w, 7, { cap: false, tone: 0.9 });
        for (let i = 0; i < 8; i++) f.tube('rust', [[0.1 * Math.cos((i / 8) * TAU), 0.1 * Math.sin((i / 8) * TAU), 0], [0.78 * Math.cos((i / 8) * TAU), 0.78 * Math.sin((i / 8) * TAU), 0]], 0.024, 6, { cap: false, tone: 0.8 });
        f.tube('iron', [[0, 0, -0.5], [0, 0, 0.5]], 0.06, 9, { tone: 1.6 });
      });
      for (const k of [-0.42, 0.42]) f.plank('rust', [k, -0.1, 1.3], [k, 1.5, 0.98], 0.13, 0.1, { n: [1, 0, 0] });
      f.block('glow:red', [1.05, 1.78, 0.6], [0.12, 0.14, 0.12], FLAT, { bevel: 0.03 });
    });
    // its cable from the pylon, and a pipe up one corner
    f.tube('rust', [[2.4, TOP + 0.2, 2.3], [2.4, TOP + 1.35, 2.3], [2.4, TOP + 1.47, 2.36], [2.4, TOP + 1.44, 2.48]], 0.045, 8);
    f.stone('china', [2.4, TOP + 1.36, 2.38], [0.1, 0.1, 0.1], FLAT, { round: 1, rough: 0, n: 3 });
    wire(f, [2.4, TOP + 1.44, 2.48], [2, 7.4, 6], 0.5, 0.018, 'rubber');
    f.tube('rust', [[-3.02, -0.3, 1.6], [-3.02, 2.9, 1.6], [-3.02, 3.4, 1.4], [-2.7, 3.5, 1.2]], 0.075, 9);
    f.mark('to-mine', [0, TOP - 0.42, 2.67], { w: 3.3, h: 0.6 });
    for (let i = 0; i < 5; i++) f.stone('concrete', [2.9 + 0.5 * r(), 0.1, 2.9 + jit(0.5)], [0.3 + 0.2 * r(), 0.22, 0.3], [jit(0.4), r() * 3, 0], { n: 2, rough: 0.16 });
    f.mantle([-3.6, -0.05, -0.2], 1.6, 5, 0.9, FLAT, { sharp: 2.2 });
    f.mantle([3.75, -0.05, -0.6], 1.6, 4.4, 1.1, FLAT, { sharp: 2.2 });
  });
  pithead(f, at, { top: TOP });
}

// the way in through the Stacks' bunker, in its wall's own metres (z 0 at its face): the shutter wound up, a room behind it
export function bunkerway(f) {
  const { r, jit } = f;
  const back = -4.9;
  // jambs, runners and the wound-up shutter, its last slats hanging
  for (const k of [-1, 1]) {
    f.block('concrete', [k * 2.38, 1.8, -0.55], [0.5, 3.7, 0.7], FLAT, { bevel: 0.05, wear: 0.015, tone: 0.9 });
    f.block('steel', [k * 2.05, 1.75, -0.46], [0.24, 3.6, 0.26], FLAT, { bevel: 0.03 });
  }
  f.tube('steel', [[-1.9, 3.27, -0.55], [1.9, 3.27, -0.55]], 0.27, 16);
  for (let i = 0; i < 3; i++) f.block('steel', [0, 2.92 - i * 0.18, -0.3 + jit(0.01)], [3.8, 0.165, 0.045], [0, 0, i === 2 ? 0.02 : 0], { bevel: 0.015, tone: 0.95 });
  f.icicles([-1.7, 2.42, -0.3], [1.7, 2.42, -0.3], 9, 0.35);
  cast(f, [0, 1.8, back], [5.4, 3.7, 0.4], 0.75);
  f.block('concrete', [0, 3.66, -2.5], [5.4, 0.14, 4.6], FLAT, { bevel: 0.02, tone: 0.7 });
  const at = shaftOf('stacks');
  const mid = at.z + 11.5;
  const hole = at.w / 2 + 0.17;
  for (const [x, z, w, d] of [[0, (mid + hole) / 2, 5.2, -mid - hole], [0, (mid - hole + back) / 2, 5.2, mid - hole - back], [-(hole + 2.6) / 2, mid, 2.6 - hole, 2 * hole], [(hole + 2.6) / 2, mid, 2.6 - hole, 2 * hole]]) if (w > 0.02 && d > 0.02) f.block('slab', [x, -0.1, z], [w, 0.4, d], FLAT, { bevel: 0.01, tone: 0.75 });
  // cable down the wall to the control post
  for (let i = 0; i < 3; i++) f.tube('rubber', [[2.55, 3.4, -0.9 - i * 0.05], [2.55, 1.9, -0.95 - i * 0.05 + jit(0.03)], [2.55, 0.3, -0.9 - i * 0.05]], 0.016, 6);
  f.within([0, 0, 11.5], FLAT, () => pithead(f, at, { top: 3.58 }));
  f.mark('to-mine', [0, 3.92, 0.83], { w: 3.8, h: 0.6 });
}
