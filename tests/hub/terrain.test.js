import { test, ok, eq } from './run.js';
import { fillPits, flowAccumulation, classify, SNOWLINE, TREELINE } from '../../src/hub/terrain.js';
import { C, B } from '../../src/ascii/palettes.js';

test('fillPits raises a pit to its spill height', () => {
  // 5×5: edges 10 except (row 0, col 2) = 5, the outlet; centre 0, ring 8
  const e = new Float32Array(25).fill(10);
  e[2] = 5; e[12] = 0;
  [6, 7, 8, 11, 13, 16, 17, 18].forEach((i) => (e[i] = 8));
  const f = fillPits(e, 5, 5);
  ok(f[12] >= 8 && f[12] < 8.01, `centre filled to the ring, got ${f[12]}`);
  eq(f[0], 10);
  eq(f[2], 5);
});

test('flow on a plane runs straight down', () => {
  const cols = 4, rows = 6, e = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) e[r * cols + c] = (rows - r) * 10;
  const a = flowAccumulation(fillPits(e, cols, rows), cols, rows);
  for (let c = 1; c < cols - 1; c++) eq(a[(rows - 1) * cols + c], rows, `col ${c}`);
});

test('flow converges into a valley', () => {
  // V-shaped valley sloping south: the centre column collects everything.
  const cols = 7, rows = 8, e = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) e[r * cols + c] = Math.abs(c - 3) * 20 + (rows - r) * 2;
  const a = flowAccumulation(fillPits(e, cols, rows), cols, rows);
  ok(a[(rows - 1) * cols + 3] > 20, `outlet collects ${a[(rows - 1) * cols + 3]}`);
});

test('snow line follows the season', () => {
  const e = new Float32Array(9).fill(3000), a = new Float32Array(9).fill(1);
  eq(classify(e, a, 3, 3, { season: 'winter', cellKm: 1.2 }).fg[4], C.SNOW);
  eq(classify(e, a, 3, 3, { season: 'summer', cellKm: 1.2 }).fg[4], C.FOREST_DK);
  ok(SNOWLINE.winter < SNOWLINE.summer && TREELINE === 3500);
});

test('big flow becomes river', () => {
  const e = new Float32Array(9).fill(1500), a = new Float32Array(9).fill(1);
  a[4] = 3000;
  const k = classify(e, a, 3, 3, { season: 'summer', cellKm: 1.2 });
  eq(k.water[4], 2);
  eq(k.fg[4], C.WATER);
  eq(k.bg[4], B.WATER);
  eq(k.water[0], 0);
});

test('plains are meadow or lime with no background', () => {
  const k = classify(new Float32Array(9).fill(1500), new Float32Array(9).fill(1), 3, 3, { season: 'summer', cellKm: 1.2 });
  ok([C.MEADOW, C.LIME].includes(k.fg[0]));
  eq(k.bg[0], B.NONE);
});

test('above the tree line is rock', () => {
  const k = classify(new Float32Array(9).fill(3700), new Float32Array(9).fill(1), 3, 3, { season: 'summer', cellKm: 1.2 });
  eq(k.fg[4], C.ROCK);
});

test('a steep west face is darker than a lit north-west face', () => {
  // Plane rising to the east
  const cols = 5, rows = 5, east = new Float32Array(25), se = new Float32Array(25);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    east[r * cols + c] = 2000 + c * 600;
    se[r * cols + c] = 2000 + (c + r) * 400;
  }
  const one = new Float32Array(25).fill(1);
  const a = classify(east, one, cols, rows, { season: 'summer', cellKm: 1 }).dens[12];
  const b = classify(se, one, cols, rows, { season: 'summer', cellKm: 1 }).dens[12];
  ok(a >= 40 && a <= 255 && b >= 40 && b <= 255, 'range');
  ok(a > b, `the face turned from the light is denser (${a} vs ${b})`);
});

test('flat plains are sparse (about 60)', () => {
  const k = classify(new Float32Array(9).fill(1500), new Float32Array(9).fill(1), 3, 3, { season: 'summer', cellKm: 1 });
  ok(k.dens[4] >= 50 && k.dens[4] <= 70, `${k.dens[4]}`);
});

test('autumn turns some mid-slope forest to aspen gold', () => {
  const cols = 120, rows = 120, n = cols * rows;
  const k = classify(new Float32Array(n).fill(2900), new Float32Array(n).fill(1), cols, rows, { season: 'autumn', cellKm: 1 });
  let gold = 0;
  for (let i = 0; i < n; i++) if (k.fg[i] === C.ASPEN) gold++;
  ok(gold > n * 0.02 && gold < n * 0.6, `${gold} of ${n}`);
  const s = classify(new Float32Array(n).fill(2900), new Float32Array(n).fill(1), cols, rows, { season: 'summer', cellKm: 1 });
  ok(!s.fg.includes(C.ASPEN), 'no gold in summer');
});

test('fill and flow on a 625×367 grid take under 400 ms', () => {
  const cols = 625, rows = 367, e = new Float32Array(cols * rows);
  for (let i = 0; i < e.length; i++) e[i] = Math.random() * 3000;
  const t = performance.now();
  flowAccumulation(fillPits(e, cols, rows), cols, rows);
  const ms = performance.now() - t;
  ok(ms < 400, `${Math.round(ms)} ms`);
});

test('a creek of 150 km² drainage shows as water', () => {
  const e = new Float32Array(9).fill(1500), a = new Float32Array(9).fill(1);
  a[4] = 150;
  const k = classify(e, a, 3, 3, { season: 'summer', cellKm: 1 });
  eq(k.water[4], 1, 'a creek');
  eq(k.water[0], 0, 'dry ground');
});

test('shaded faces are denser than lit faces by a wider margin', () => {
  // Two 15 % slopes, one rising east (towards the north-west light's side) and one rising west
  const cols = 5, rows = 5, east = new Float32Array(25), west = new Float32Array(25);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    east[r * cols + c] = 2000 + c * 150;
    west[r * cols + c] = 2000 + (cols - c) * 150;
  }
  const one = new Float32Array(25).fill(1);
  const a = classify(east, one, cols, rows, { season: 'summer', cellKm: 1 }).dens[12];
  const b = classify(west, one, cols, rows, { season: 'summer', cellKm: 1 }).dens[12];
  ok(Math.abs(a - b) >= 60, `gap ${Math.abs(a - b)} (${a} vs ${b})`);
});
