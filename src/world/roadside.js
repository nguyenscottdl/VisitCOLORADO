// The houses that stand alone by the roads, from outside: a cabin and its yard, a store behind a tall false front, a fuel stop's canopy and pumps, and a motel under one long roof

import { cabin } from './works.js';
import { CABIN } from './homes.js';

const TAU = Math.PI * 2;
const tint = (t, k) => (Array.isArray(t) ? t.map((v) => v * k) : t * k);

// overlapping boards over a wall W wide in the frame's x, y, up to top(x), holes [x, w, y0, y1]
export function boards(f, W, H, holes, tone, { step = 0.2, y0 = 0.1, top = () => H, kind = 'paint', seg = 1, fade = 0.12, long = 2.6, gone = 0, rake = null, back = false } = {}) {
  const { r, jit } = f;
  for (let y = y0; y < H; y += step) {
    const m = y + step / 2;
    const half = rake ? Math.min(W / 2, rake(m)) : W / 2;
    if (half < 0.06) continue;
    let runs = [[-half, half]];
    for (const [x, w, a, b] of holes) if (m > a && m < b) runs = runs.flatMap(([p, q]) => (x + w / 2 <= p || x - w / 2 >= q ? [[p, q]] : [[p, x - w / 2], [x + w / 2, q]].filter(([u, v]) => v - u > 0.04)));
    for (const [a, b] of runs) for (let u = a; u < b - 0.01; ) {
      const l = b - u < long ? b - u : long * (0.6 + 0.6 * r());
      const e = Math.min(b, u + l);
      const c = (u + e) / 2;
      if (m < top(c) && (!gone || r() > gone)) f.plank(kind, [u, m, 0.02], [e - 0.004, m + jit(0.004), 0.02], step + 0.03, 0.022, { n: [0, 0.11, 1], face: !back, bevel: 0.004, seg, tone: tint(tone, 1 + jit(fade)) });
      u = e;
    }
  }
}
// a row of field stones under a wall's foot, going down into the ground
export function footing(f, w, d, n3 = 3) {
  const { jit } = f;
  const round = 2 * (w + d);
  const n = Math.round(round / 0.62);
  for (let i = 0; i < n; i++) {
    const q = (i / n) * round;
    const [x, z] = q < w ? [q - w / 2, d / 2] : q < w + d ? [w / 2, d / 2 - (q - w)] : q < 2 * w + d ? [w / 2 - (q - w - d), -d / 2] : [-w / 2, -d / 2 + (q - 2 * w - d)];
    f.stone('rock', [x, -0.1, z], [0.68, 0.56, 0.56], [jit(0.2), jit(0.5), jit(0.2)], { n: n3, round: 0.6, rough: 0.1 });
  }
}

// a cabin by itself: the camp's kind, on stones, with a lamp by its door, a chopping block, a sledge and a rail
export function loneCabin(f, { state, bulb = true, paint = 1, n = 0 }, ground = () => 0) {
  const { r, jit } = f;
  footing(f, CABIN.w + 0.2, CABIN.d + 0.2);
  cabin(f, 0, 0, 0, state, { lit: true, paint, door: n });
  const z = CABIN.d / 2;
  if (bulb) {
    f.tube('iron', [[1.95, 2, z + 0.1], [1.95, 2.14, z + 0.3], [1.95, 2.04, z + 0.4]], 0.014, 5);
    f.stone(`glow:porch${n || ''}`, [1.95, 1.94, z + 0.4], [0.13, 0.17, 0.13], [0, 0, 0], { round: 1, rough: 0, n: 3 });
    f.tube('iron', [[1.95, 2.01, z + 0.4], [1.95, 2.06, z + 0.4], [1.95, 2.09, z + 0.4]], [0.13, 0.08, 0.01], 9);
    f.mark('light', [1.8, 1.4, z + 1], { colour: 'sodium', power: 6, reach: 9, door: n });
  }
  // the block, its axe left in it, and what was split
  f.within([3.7, 0, 2.5], [0, 0.4, 0], () => {
    f.tube('log', [[0, -0.15, 0], [0, 0.46, 0]], [0.27, 0.25], 13, { rough: 0.08, capTone: 1.8 });
    f.within([0.04, 0.5, 0], [0, 0.6, 0.75], () => {
      f.tube('wood', [[0, 0, 0], [0.02, 0.4, 0], [0, 0.78, 0]], [0.018, 0.016, 0.02], 6, { tone: 1.4 });
      f.block('iron', [0.02, 0, 0], [0.2, 0.09, 0.035], [0, 0, 0], { bevel: 0.01, tone: 1.8 });
    });
    for (let i = 0; i < 6; i++) {
      const [a, d] = [r() * TAU, 0.5 + 0.35 * r()];
      const lie = (x, z) => {
        const [u, v, w] = f.out([x, 0, z]);
        return [x, ground(u, w) - v + 0.05, z];
      };
      f.tube('log', [lie(d * Math.cos(a) - 0.2, d * Math.sin(a)), lie(d * Math.cos(a) + 0.2, d * Math.sin(a) + jit(0.2))], 0.07, 5, { rough: 0.3, capTone: 1.9 });
    }
  });
  // a sledge stood on end against the wall
  f.within([-2.1, 0, z + 0.42], [-0.2, 0.1, 0.04], () => {
    for (const k of [-1, 1]) f.sweep('wood', [[k * 0.24, 0, 0], [k * 0.24, 1.25, 0], [k * 0.24, 1.48, 0.08], [k * 0.24, 1.56, 0.24]], 0.05, 0.07, [1, 0, 0], { tone: 0.9 });
    for (let i = 0; i < 6; i++) f.plank('wood', [-0.27, 0.16 + i * 0.2, 0.06], [0.27, 0.16 + i * 0.2, 0.06], 0.11, 0.02, { n: [0, 0, 1], tone: 1.1 });
  });
}
export const cabinSolids = [[0, 0, 5.9, 4.9], [3.7, 2.5, 0.5, 0.5]];

