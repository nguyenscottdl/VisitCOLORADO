// The glass room between the yard and the lab's lobby, the same seen from either side: its own floor and lights, a pair of sliding doors at each end

import { tubes } from './works.js';

const T = Math.PI / 2;
const NONE = [0, 0, 0];
// how wide, deep and high it is, and its ways through
export const LOCK = { w: 3.4, d: 2.8, h: 2.6, way: 1.7, door: 2.2 };

// a sheet of clear glass from (x0, y0) to (x1, y1)
export const glass = (f, x0, y0, x1, y1) => f.sheet('glasspane', (u, v) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, 0], 1, 1, { w: 1, d: 1, tone: 0.8 + 0.3 * f.r(), spread: 0 });

// a glazed leaf w wide about its own middle, its handle towards side k
function leaf(f, w, h, k) {
  glass(f, -w / 2 + 0.05, 0.22, w / 2 - 0.05, h - 0.09);
  for (const s of [-1, 1]) f.block('brushed', [s * (w / 2 - 0.03), h / 2, 0], [0.06, h - 0.02, 0.045], NONE, { bevel: 0.005, tone: 0.76 });
  for (const [y, b] of [[0.12, 0.22], [h - 0.06, 0.09]]) f.block('brushed', [0, y, 0], [w - 0.1, b, 0.045], NONE, { bevel: 0.005, tone: 0.76 });
  for (const z of [-1, 1]) f.tube('brushed', [[k * (w / 2 - 0.05), 0.8, z * 0.02], [k * (w / 2 - 0.05), 0.82, z * 0.07], [k * (w / 2 - 0.05), 1.4, z * 0.07], [k * (w / 2 - 0.05), 1.42, z * 0.02]], 0.013, 8, { tone: 0.92 });
  for (let i = 0; i < 5; i++) f.block('paint', [-w / 2 + 0.13 + (i * (w - 0.26)) / 4, 1.55, 0], [0.05, 0.05, 0.006], NONE, { bevel: 0.001, tone: [0.95, 0.13, 0.1] });
}
// one end: side lights, a glazed head, a rail with its motor, and two leaves open or shut
function end(f, shut) {
  const { w, h, way, door } = LOCK;
  const side = (w - way) / 2;
  for (const k of [-1, 1]) {
    f.within([k * (way + side) / 2, 0, 0], NONE, () => { glass(f, -side / 2, 0.12, side / 2, door); f.block('brushed', [0, 0.06, 0], [side, 0.12, 0.07], NONE, { bevel: 0.008, tone: 0.67 }); });
    f.block('brushed', [k * (way / 2 + 0.02), h / 2, 0], [0.05, h, 0.09], NONE, { bevel: 0.006, tone: 0.76 });
    f.within([k * (shut ? way / 4 : way * 0.735), 0.015, 0.065], NONE, () => leaf(f, way / 2 + 0.01, door, -k));
  }
  glass(f, -w / 2, door + 0.14, w / 2, h - 0.06);
  f.block('brushed', [0, door + 0.07, 0.03], [w, 0.14, 0.14], NONE, { bevel: 0.01, tone: 0.76 });
  f.block('rubber', [0, door + 0.07, 0.102], [0.16, 0.05, 0.012], NONE, { bevel: 0.004, tone: 0.6 });
  f.block(shut ? 'glow:red' : 'glow:tube', [0.05, door + 0.07, 0.11], [0.018, 0.018, 0.006], NONE, { bevel: 0.003 });
  f.block('brushed', [0, h - 0.03, 0], [w + 0.08, 0.07, 0.1], NONE, { bevel: 0.008, tone: 0.76 });
  f.block('brushed', [0, 0.006, 0.05], [w, 0.014, 0.12], NONE, { bevel: 0.003, tone: 0.59 });
}

// about its inner doors' middle, +z out to the yard; shut: which of its ends is closed, 'in' or 'out'
export function airlock(f, shut) {
  const { w, d, h } = LOCK;
  f.within(NONE, [0, Math.PI, 0], () => end(f, shut === 'in'));
  f.within([0, 0, d], NONE, () => end(f, shut === 'out'));
  for (const k of [-1, 1]) f.within([(k * w) / 2, 0, d / 2], [0, T, 0], () => {
    const n = 3;
    for (let i = 0; i <= n; i++) f.block('brushed', [-d / 2 + (i * d) / n, h / 2, 0], [0.06, h, 0.08], NONE, { bevel: 0.006, tone: 0.76 });
    for (let i = 0; i < n; i++) {
      const u = -d / 2 + ((i + 0.5) * d) / n;
      f.within([u, 0, 0], NONE, () => { glass(f, -d / n / 2, 0.12, d / n / 2, 1.0); glass(f, -d / n / 2, 1.04, d / n / 2, h - 0.06); });
      for (let j = 0; j < 6; j++) f.block('paint', [u - 0.38 + j * 0.152, 1.55, 0], [0.05, 0.05, 0.008], NONE, { bevel: 0.001, tone: [0.95, 0.13, 0.1] });
    }
    for (const [y, b] of [[0.06, 0.12], [1.02, 0.045], [h - 0.03, 0.07]]) f.block('brushed', [0, y, 0], [d, b, 0.075], NONE, { bevel: 0.006, tone: 0.71 });
  });
  // its floor, a ribbed mat in a steel tray, and a ceiling with its lights
  f.block('leafplastic', [0, 0.0, d / 2], [w - 0.05, 0.02, d - 0.04], NONE, { bevel: 0.002, tone: [0.7, 0.76, 0.72] });
  f.block('brushed', [0, 0.006, d / 2], [2.02, 0.016, 2.12], NONE, { bevel: 0.003, tone: 0.63 });
  for (let i = 0; i < 27; i++) f.block('rubber', [0, 0.014, d / 2 - 1.0 + i * 0.077], [1.94, 0.014, 0.05], NONE, { bevel: 0.004, tone: i % 9 ? 1.5 : [1.2, 0.3, 0.24] });
  f.block('leafplastic', [0, h + 0.03, d / 2], [w + 0.06, 0.06, d + 0.06], NONE, { bevel: 0.01, tone: [1.0, 1.0, 0.97] });
  for (const x of [-0.85, 0.85]) tubes(f, [x, h - 0.03, d / 2], [T, 0, T], 1.3, { colour: 'tube', power: 5, reach: 6, guard: false });
  for (const [x, z] of [[0, d / 2]]) { f.tube('brushed', [[x, h, z], [x, h - 0.04, z]], 0.07, 16, { tone: 0.76 }); f.stone('rubber', [x, h - 0.05, z], [0.1, 0.09, 0.1], NONE, { n: 4, round: 1, rough: 0, tone: 0.5 }); }
  // what stands in it: a bench of pierced steel, a post with hand wash, a caller by the inner doors, a yellow bin
  f.within([-w / 2 + 0.28, 0, d / 2 + 0.1], NONE, () => {
    f.block('brushed', [0, 0.45, 0], [0.34, 0.035, 1.5], NONE, { bevel: 0.01, tone: 0.76 });
    for (let i = 0; i < 9; i++) f.block('void', [0, 0.469, -0.6 + i * 0.15], [0.22, 0.002, 0.05], NONE, { bevel: 0.0005 });
    for (const z of [-0.62, 0.62]) for (const x of [-0.12, 0.12]) f.tube('brushed', [[x, 0.02, z], [x, 0.44, z]], 0.016, 8, { tone: 0.67 });
  });
  f.within([w / 2 - 0.26, 0, 0.55], [0, -0.5, 0], () => {
    f.tube('brushed', [[0, 0.02, 0], [0, 0.04, 0]], [0.15, 0.14], 20, { tone: 0.71 });
    f.tube('brushed', [[0, 0.03, 0], [0, 1.15, 0]], 0.02, 10, { tone: 0.80 });
    f.block('leafplastic', [0, 1.1, 0.06], [0.12, 0.24, 0.1], NONE, { bevel: 0.02, tone: [1, 1, 0.97] });
    f.block('rubber', [0, 0.98, 0.08], [0.05, 0.03, 0.05], NONE, { bevel: 0.008, tone: 0.7 });
    f.block('brushed', [0, 0.84, 0.07], [0.14, 0.012, 0.12], NONE, { bevel: 0.004, tone: 0.76 });
  });
  f.within([w / 2 - 0.3, 0, d - 0.5], NONE, () => {
    f.tube('paint', [[0, 0.03, 0], [0, 0.08, 0], [0, 0.52, 0], [0, 0.54, 0]], [0.15, 0.16, 0.18, 0.17], 18, { tone: [0.85, 0.62, 0.1] });
    f.tube('rubber', [[0, 0.53, 0], [0, 0.57, 0], [0, 0.6, 0]], [0.185, 0.18, 0.12], 18, { tone: 1.2 });
  });
}
