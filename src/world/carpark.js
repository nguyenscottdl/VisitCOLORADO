// The small car park where the road to the chapel ends: old tar cleared of snow, a row of cars left with their noses to the fence, banks of ploughed snow round it, and slabs laid from its wicket to the chapel's path; in its own metres, +x toward the fence

import { drift, fence, gateway, mast } from './works.js';
import { SIZES, parked } from './vehicles.js';

// its middle in the chapel's metres, and half its size
export const LOT = { x: -28.6, z: 7.4, w: 6.8, d: 10 };
// the wicket in the churchyard's fence, in the chapel's metres
export const WICKET = { x: -20, z: 16.3, w: 1.9 };
// the cars left in it: [type, x, z, turn, look]
export const LEFT = [
  ['saloon', 2.6, -7.5, Math.PI / 2 + 0.03, { tone: [0.13, 0.2, 0.27], flat: [], snow: 0.34 }],

  ['hatch', 3.7, 0.9, Math.PI / 2 + 0.08, { tone: [0.34, 0.12, 0.1], flat: [], snow: 0.38 }],
  ['van', -5.1, -5.6, 0.05, { tone: [0.6, 0.62, 0.62], flat: [2], snow: 0.32 }],
];
const RAIL = [[-6.9, 1.4], [-6.9, -9.4], [4.6, -9.4]];
const BANKS = [[-6.1, -8.3, 3.2, 3, 1.15, 0.6], [0.2, -9.0, 5.4, 1.9, 0.75, 0.05], [-6.3, 0.2, 1.9, 3.6, 0.85, 0.1], [6.7, -2, 1.5, 7.5, 0.5, 0], [6.6, 5.6, 1.6, 3.4, 0.7, 0.1], [2.4, 10.4, 6.2, 1.9, 0.8, -0.08], [-3.6, 10.9, 3.4, 1.8, 0.6, 0.2]];

export const carparkSolids = () => [
  ...LEFT.map(([type, x, z, turn]) => [x, z, SIZES[type][0], SIZES[type][1], turn]),
  ...RAIL.slice(1).map(([x, z], i) => [(x + RAIL[i][0]) / 2, (z + RAIL[i][1]) / 2, Math.abs(x - RAIL[i][0]) + 0.2, Math.abs(z - RAIL[i][1]) + 0.2]),
  [-6.2, 3.4, 0.5, 0.5],
  ...[-1, 1].map((k) => [WICKET.x - LOT.x, WICKET.z - LOT.z + k * (WICKET.w / 2 + 0.42), 0.8, 0.8]),
];
// where nothing grows, [x, z, r]
export const carparkKeep = () => [[0, -6, 8], [0, 0, 8], [0, 6, 8], [9, 9, 3], [14, 9, 2.5], [19, 9, 2.5]];

export function carpark(f, g = () => 0) {
  const { r, jit } = f;
  const { w, d } = LOT;
  // the tar, its edge crumbled away under the snow
  const lump = (a) => 0.35 * Math.sin(a * 5.1 + 1) + 0.22 * Math.sin(a * 11.3) + 0.12 * Math.sin(a * 23.9 + 2);
  f.sheet('slab', (u, v) => {
    const [a, b] = [2 * u - 1, 2 * v - 1];
    const rim = Math.max(Math.abs(a), Math.abs(b));
    const [x, z] = [a * (w + 0.8 * rim ** 4 * lump(b * 2.2 + a)), b * (d + 0.8 * rim ** 4 * lump(a * 2.2 + b + 4))];
    return [x, g(x, z) + 0.045 - 0.16 * Math.max(0, rim - 0.93) / 0.07, z];
  }, 22, 30, { w: 2 * w, d: 2 * d, tone: [0.23, 0.24, 0.26] });
  // what is left of the lines between the bays, and logs for the wheels to stop at
  for (let i = 0; i < 6; i++) {
    const z = -9 + i * 2.85;
    for (let k = 0; k < 5; k++) if (r() < 0.72) f.block('paint', [1.4 + k * 0.92 + jit(0.03), g(1.4 + k * 0.92, z) + 0.049, z + jit(0.01)], [0.8 - 0.3 * r(), 0.006, 0.1], [0, jit(0.02), 0], { bevel: 0.002, tone: 1.1 });
    const stop = i ? 6.05 : 5.05;
    if (i < 5) f.within([stop, g(stop, z + 1.42) + 0.13, z + 1.42], [0, jit(0.06), 0], () => f.tube('log', [[0, 0, -0.85], [0.01, 0.01, 0], [0, 0, 0.85]], [0.12, 0.125, 0.115], 10, { tone: 0.8 }));
  }
  for (const [type, x, z, turn, look] of LEFT) parked(f, type, x, z, turn, g, look);
  // what the plough pushed aside
  for (const [x, z, a, b, h, turn] of BANKS) drift(f, [x, g(x, z) - 0.05, z], a, b, h, turn);
  fence(f, RAIL, 'board', 'snowed', g);
  mast(f, -6.2, 3.4, 1.2, 'normal', { h: 4.6, y: g(-6.2, 3.4), low: (a, b) => g(-6.2 + a, 3.4 + b) - g(-6.2, 3.4) });
  // the wicket, and slabs from it to the path before the door
  const [gx, gz] = [WICKET.x - LOT.x, WICKET.z - LOT.z];
  f.within([gx, g(gx, gz), gz], [0, 0, 0], () => gateway(f, 0, 0, Math.PI / 2, 'normal', { w: WICKET.w, h: 2.1, open: 1.05 }));
  for (let x = w - 0.4, i = 0; x < 26.6; x += 0.92, i++) {
    const [a, z] = [x + jit(0.05), gz - 0.1 * Math.sin(x * 0.5) + jit(0.09)];
    f.block('stone', [a, g(a, z) + 0.015, z], [0.7 + jit(0.08), 0.13, 1.02 + jit(0.12)], [jit(0.02), jit(0.09), jit(0.02)], { bevel: 0.03, tone: 0.95 + jit(0.1) });
  }
}
