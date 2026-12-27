// The grounds of the manor, in its own metres: the lie of the land and the mountains round it, hedges, paths, beds, graves and what stands in the gardens

// the hedge round it all, the piece of ground its paths are painted on, and where the mountains start
export const YARD = { x0: -118, x1: 118, z0: -92, z1: 140 };
export const GROUND = { x: 0, z: 24, size: 256 };
export const RING = { x: 0, z: 24, r: 172, out: 440 };
// the gardens: the graves, the roses, the kitchen's, the glass house's and the maze
export const PLOTS = {
  tombs: { x0: -98, x1: -28, z0: 44, z1: 116 },
  roses: { x0: 28, x1: 98, z0: 44, z1: 116 },
  kitchen: { x0: -114, x1: -76, z0: -60, z1: 36 },
  glass: { x0: 76, x1: 114, z0: -60, z1: 36 },
  maze: { x0: -44, x1: 44, z0: -88, z1: -52 },
};
export const COURT = { x: 0, z: 56, r: 21, basin: 4.6 };
export const TOMB = { x: -88, z: 80, w: 8, d: 10 };
export const GAZEBOS = [[63, 80, 3.7], [93, 111, 2.8], [93, 49, 2.8]];
export const GREENHOUSE = { x: -98, z: 18, w: 14, d: 7 };
export const PALMS = { x: 96, z: 10, w: 16, d: 28 };
export const BYRE = { x: 96, z: -38, w: 10, d: 20 };
export const LODGE = { x0: -3.7, x1: 3.7, z0: 124, z1: 131.6, door: 2.8 };
export const WELL = [-82, 29];
// the stable by the avenue, its doors to the north, and the mine's lift at the end of its aisle; the coach house across from it
export const STABLE = { x: 18.7, z: 111, w: 13, d: 15, door: 3, high: 4.4, lift: { x: 18.7, z: 114.6, yaw: Math.PI, w: 2.7 } };
export const COACHES = { x: -18.7, z: 111, w: 13.6, d: 11 };

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, z) {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [x - i, z - j].map((f) => f * f * (3 - 2 * f));
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
// seeded random numbers in 0..1
export function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// how far out past the mountains' feet, metres: they stand close behind the lift, further off elsewhere
export const outAt = (x, z) => Math.max(Math.hypot(x - RING.x, z - RING.z) - RING.r, z - YARD.z1 - 5);

// the ground's height: level but for the old mounds among the graves, and the mountains all round
export function groundAt(x, z) {
  const p = PLOTS.tombs;
  let y = 0;
  if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) y = 1.1 * smooth(p.x0 + 1, p.x0 + 14, x) * smooth(p.x1 - 1, p.x1 - 14, x) * smooth(p.z0 + 1, p.z0 + 14, z) * smooth(p.z1 - 1, p.z1 - 14, z) * (0.55 + 0.45 * Math.sin(x * 0.17 + 1) * Math.cos(z * 0.15)) * smooth(9, 17, Math.hypot(x - TOMB.x, z - TOMB.z));
  const t = outAt(x, z);
  if (t > 0) y += heights(x, z, t);
  return y;
}
// the mountains, t metres out from their feet: a wall of ridges, higher where they turn their backs on the south
function heights(x, z, t) {
  const a = Math.atan2(x - RING.x, z - RING.z);
  const [wx, wz] = [x + 26 * noise(x * 0.012, z * 0.012 + 7), z + 26 * noise(x * 0.012 + 31, z * 0.012)];
  let [ridge, k, f] = [0, 0.56, 0.0125];
  for (let i = 0; i < 5; i++) {
    ridge += k * (1 - Math.abs(2 * noise(wx * f + 11 * i, wz * f - 5 * i) - 1)) ** 1.7;
    k *= 0.5;
    f *= 2.13;
  }
  const crest = 0.72 + 0.42 * noise(a * 2.1 + 40, 3.3) + 0.2 * Math.sin(a * 3 + 1);
  return smooth(0, 26, t) * (8 + 158 * crest * (1 - Math.exp(-t / 88)) * (0.34 + 0.78 * ridge)) * (1 - 0.35 * smooth(190, 268, t));
}

// the foot of the rock the lift comes out of, from the middle of its face round to the mountains: [x, z]
const SPUR = [[0, 123.75], [4.5, 123.8], [9, 124.4], [14, 126.4], [20, 130.4], [26, 136.4], [32, 145], [41, 164], [56, 196], [66, 222]];
const SPURS = SPUR.slice(1).reduce((l, p, i) => [...l, l[i] + Math.hypot(p[0] - SPUR[i][0], p[1] - SPUR[i][1])], [0]);
// its place at s, -1..1: the point, the way in from it, and how far along l it is
export function spurAt(s) {
  const l = Math.abs(s) * SPURS[SPURS.length - 1];
  let i = 0;
  while (i < SPUR.length - 2 && SPURS[i + 1] <= l) i++;
  const t = (l - SPURS[i]) / (SPURS[i + 1] - SPURS[i]);
  const p = (k) => SPUR[Math.min(SPUR.length - 1, Math.max(0, k))];
  const [a, b, c, d] = [i ? p(i - 1) : [-4.5, 123.8], p(i), p(i + 1), p(i + 2)];
  const at = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
  const way = (k) => 0.5 * (c[k] - a[k] + 2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t + 3 * (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t);
  const [side, wx, wz] = [s < 0 ? -1 : 1, way(0), way(1)];
  const w = Math.hypot(wx, wz) || 1;
  return { x: side * at(0), z: at(1), nx: (side * -wz) / w, nz: wx / w, l: side * l };
}

// ---- hedges ----

const H = 3.1;
// hedges as straight runs: { x0, z0, x1, z1, w, h }, broken where a way goes through: gaps as [middle, wide] along each side
function box({ x0, x1, z0, z1 }, w, h, gaps = {}) {
  const run = (side, a, b, at) => {
    let runs = [[a, b]];
    for (const [c, g] of gaps[side] ?? []) runs = runs.flatMap(([s, t]) => (c - g / 2 > s && c + g / 2 < t ? [[s, c - g / 2], [c + g / 2, t]] : [[s, t]]));
    return runs.map(([s, t]) => (side === 'n' || side === 's' ? { x0: s, z0: at, x1: t, z1: at, w, h } : { x0: at, z0: s, x1: at, z1: t, w, h }));
  };
  return [...run('n', x0, x1, z0), ...run('s', x0, x1, z1), ...run('w', z0, z1, x0), ...run('e', z0, z1, x1)];
}
// the maze: passages of 4 m in a grid, one way through each, a room in the middle
export const MAZE = (() => {
  const { x0, x1, z0, z1 } = PLOTS.maze;
  const [C, r] = [4, dice(1997)];
  const [n, m] = [(x1 - x0) / C, (z1 - z0) / C];
  const east = Array.from({ length: n * m }, () => true);
  const south = Array.from({ length: n * m }, () => true);
  const been = new Uint8Array(n * m);
  const mid = (i, j) => Math.abs(i - (n - 1) / 2) < 1.6 && Math.abs(j - (m - 1) / 2) < 1.1;
  const cut = (i, j, a, b) => { if (a > i) east[j * n + i] = false; else if (a < i) east[j * n + a] = false; else if (b > j) south[j * n + i] = false; else south[b * n + i] = false; };
  const way = [[Math.floor(n / 2), m - 1]];
  been[(m - 1) * n + Math.floor(n / 2)] = 1;
  while (way.length) {
    const [i, j] = way.at(-1);
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < m && !been[b * n + a]);
    if (!next.length) { way.pop(); continue; }
    const [a, b] = next[Math.floor(r() * next.length)];
    cut(i, j, a, b);
    been[b * n + a] = 1;
    way.push([a, b]);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) if (mid(i, j)) { if (mid(i + 1, j)) east[j * n + i] = false; if (mid(i, j + 1)) south[j * n + i] = false; }
  const runs = [];
  // joins neighbouring walls into one run
  const gather = (count, along, wall, make) => { for (let a = 0; a < count; a++) { let from = null; for (let b = 0; b <= along; b++) { const on = b < along && wall(a, b); if (on && from === null) from = b; if (!on && from !== null) (runs.push(make(a, from, b)), (from = null)); } } };
  gather(n - 1, m, (i, j) => east[j * n + i], (i, a, b) => ({ x0: x0 + (i + 1) * C, z0: z0 + a * C, x1: x0 + (i + 1) * C, z1: z0 + b * C, w: 1, h: 2.7 }));
  gather(m - 1, n, (j, i) => south[j * n + i], (j, a, b) => ({ x0: x0 + a * C, z0: z0 + (j + 1) * C, x1: x0 + b * C, z1: z0 + (j + 1) * C, w: 1, h: 2.7 }));
  const door = x0 + (Math.floor(n / 2) + 0.5) * C;
  return { runs: [...runs, ...box(PLOTS.maze, 1.2, 2.9, { s: [[door, 3]] })], door, mid: [(x0 + x1) / 2, (z0 + z1) / 2], open: { east, south, n, m, C } };
})();
export const HEDGES = [
  ...box(YARD, 2.4, 5.2),
  ...box(PLOTS.tombs, 1.4, H, { e: [[80, 4.4]] }),
  ...box(PLOTS.roses, 1.4, H, { w: [[80, 4.4]], n: [[63, 3.6]] }),
  ...box(PLOTS.kitchen, 1.4, H, { e: [[20, 3.4], [-30, 3.4]] }),
  ...box(PLOTS.glass, 1.4, H, { w: [[10, 3.4], [-38, 3.4]] }),
  ...MAZE.runs,
  // beside the avenue and from the hedge to the lodge
  ...[-1, 1].flatMap((k) => [{ x0: k * 9, z0: 80, x1: k * 9, z1: 98, w: 1.1, h: 1.5 }, { x0: k * 9, z0: 103, x1: k * 9, z1: 121, w: 1.1, h: 1.5 }]),
];

// ---- paths and beds ----

// ways of gravel: [x0, z0, x1, z1, wide]
export const WAYS = [
  [0, 121, 0, 34, 6.4], [-71, 35, 71, 35, 3.6], [0, 31, 0, 36, 10], [0, 80, 28, 80, 3.4], [0, 80, -28, 80, 3.4],
  ...[-1, 1].flatMap((k) => [[k * 61, 13, k * 61, 35, 2.6], [k * 71, 35, k * 71, -46, 3.2]]),
  [-71, -46, 71, -46, 3.2], [MAZE.door, -46, MAZE.door, -54, 2.8],
  // among the graves
  [-28, 80, -82, 80, 2.8], [-60, 50, -60, 110, 2.2], [-44, 62, -76, 62, 1.6], [-44, 98, -76, 98, 1.6],
  // the rose garden's cross, and the walk round it
  [28, 80, 94, 80, 2.6], [63, 35, 63, 111, 2.6], [33, 49, 93, 49, 2.2], [33, 111, 93, 111, 2.2], [33, 49, 33, 111, 2.2], [93, 49, 93, 111, 2.2],
  // the kitchen garden and the glass house's
  [-71, 20, -91, 20, 2.4], [-71, -30, -80, -30, 2.4], [-79.5, 30, -79.5, -55, 1.8], [-95.5, 13, -95.5, -55, 1.6], [-79.5, 9.5, -111, 9.5, 1.8], [-79.5, -55, -111, -55, 1.6],
  [71, 10, 88, 10, 2.8], [71, -38, 91, -38, 2.8], [82, 10, 82, -38, 2],
  // to the stable and the coach house, the two yards behind the house, the far corners, and round behind the gardens
  ...[-1, 1].flatMap((k) => [
    [0, 100.5, k * 18.7, 100.5, 2.8], [k * 18.7, 100.5, k * 18.7, 104.5, 3], [k * 20.5, -46, k * 20.5, k > 0 ? -17 : -34, 2.4], [k * 71, -46, k * 77, -70, 2.2],
    [k * 71, 35, k * 104, 39, 2.2], [k * 104, 39, k * 102.5, 118, 2], [k * 102.5, 118, k * 97, 127, 2], [k * 97, 127, k * 34, 127, 2.2], [k * 34, 127, k * 27, 122.6, 2.2], [k * 27, 122.6, k * 12, 122.2, 2], [k * 12, 122.2, 0, 122, 2],
  ]),
];
const RINGS = [[63, 80, 14, 2.6]];
const DISCS = [[COURT.x, COURT.z, COURT.r], [63, 80, 5], [0, 122, 6], [MAZE.mid[0], MAZE.mid[1], 4.5], [TOMB.x + 6, TOMB.z, 4.5], [WELL[0], WELL[1], 3]];
// the kitchen garden's beds, and what grows in each
export const BEDS = [4, -5, -14, -23, -32, -41, -49.6].flatMap((z, i) => [[-103.6, z], [-87.4, z]].map(([x, b], j) => ({ x, z: b, w: 12.4, d: 5.2, of: ['pumpkins', 'cabbages', 'beans', 'corn', 'leeks', 'tomatoes', 'carrots', 'cabbages', 'sunflowers', 'pumpkins', 'beetroots', 'beans', 'corn', 'leeks'][i * 2 + j] })));
// the rose garden's four quarters
const QUARTERS = [-1, 1].flatMap((a) => [-1, 1].map((b) => ({ x: 63 + a * 18, z: 80 + b * 18.4, w: 18, d: 18 })));
const inRect = (q, x, z) => Math.max(Math.abs(x - q.x) - q.w / 2, Math.abs(z - q.z) - q.d / 2);
const capsule = ([x0, z0, x1, z1, w], x, z) => {
  const [dx, dz] = [x1 - x0, z1 - z0];
  const t = clamp(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - x0 - t * dx, z - z0 - t * dz) - w / 2;
};
// every path and every bed: how far (x, z) is from it, and the box it lies in, x0, z0, x1, z1
const boxOf = (q, more = 0) => [q.x - q.w / 2 - more, q.z - q.d / 2 - more, q.x + q.w / 2 + more, q.z + q.d / 2 + more];
let [paths, beds] = [null, null];
const pathsOf = () => (paths ??= [
  ...WAYS.map((w) => [(x, z) => capsule(w, x, z), [Math.min(w[0], w[2]) - w[4] / 2, Math.min(w[1], w[3]) - w[4] / 2, Math.max(w[0], w[2]) + w[4] / 2, Math.max(w[1], w[3]) + w[4] / 2]]),
  ...RINGS.map(([a, b, r, w]) => [(x, z) => Math.abs(Math.hypot(x - a, z - b) - r) - w / 2, boxOf({ x: a, z: b, w: 2 * r + w, d: 2 * r + w })]),
  ...DISCS.map(([a, b, r]) => [(x, z) => Math.hypot(x - a, z - b) - r, boxOf({ x: a, z: b, w: 2 * r, d: 2 * r })]),
  // no grass grows through the floors of the small houses
  ...[GREENHOUSE, PALMS, BYRE, STABLE, COACHES, { ...TOMB, w: TOMB.d, d: TOMB.w }, { x: 0, z: 127.8, w: 8, d: 8 }].map((q) => [(x, z) => inRect(q, x, z) - 0.2, boxOf(q, 0.2)]),
  // the maze's floor is all gravel
  [(x, z) => Math.max(PLOTS.maze.x0 - x, x - PLOTS.maze.x1, PLOTS.maze.z0 - z, z - PLOTS.maze.z1), [PLOTS.maze.x0, PLOTS.maze.z0, PLOTS.maze.x1, PLOTS.maze.z1]],
]);
const bedsOf = () => (beds ??= [
  ...BEDS.map((q) => [(x, z) => inRect(q, x, z), boxOf(q)]),
  ...QUARTERS.map((q) => [(x, z) => Math.max(inRect(q, x, z), 16.2 - Math.hypot(x - 63, z - 80)), boxOf(q)]),
  // a border at the foot of the house and of the hedge walls of the roses
  [(x, z) => (z > 20 && z < 24 && Math.abs(x) > 19 && Math.abs(x) < 55 ? Math.max(21.2 - z, z - 23.4) : 99), [-55, 20, 55, 24]],
]);
const least = (list, x, z) => { let d = 99; for (const [far] of list) d = Math.min(d, far(x, z)); return d; };
// how far (x, z) is from the nearest path and from the nearest bed, metres, less than 0 on them
export const pathAt = (x, z) => least(pathsOf(), x, z);
export const bedAt = (x, z) => least(bedsOf(), x, z);
// the painted ground: gravel, soil, and where grass stays green, by how far their edges are
export function groundData(n = 512) {
  const data = new Uint8Array(n * n * 4);
  const at = (d) => clamp(0.5 - d / 4) * 255;
  // the distances, felt only round each path and bed: further off they paint nothing
  const field = (list, reach) => {
    const out = new Float32Array(n * n).fill(99);
    const cell = (v, mid) => ((v - mid) / GROUND.size + 0.5) * n - 0.5;
    for (const [far, [x0, z0, x1, z1]] of list) {
      const [i0, i1, j0, j1] = [Math.floor(cell(x0 - reach, GROUND.x)), Math.ceil(cell(x1 + reach, GROUND.x)), Math.floor(cell(z0 - reach, GROUND.z)), Math.ceil(cell(z1 + reach, GROUND.z))];
      for (let j = Math.max(0, j0); j <= Math.min(n - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(n - 1, i1); i++) {
        const d = far(GROUND.x + ((i + 0.5) / n - 0.5) * GROUND.size, GROUND.z + ((j + 0.5) / n - 0.5) * GROUND.size);
        if (d < out[j * n + i]) out[j * n + i] = d;
      }
    }
    return out;
  };
  const [ways, soil] = [field(pathsOf(), 2), field(bedsOf(), 5)];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [x, z] = [GROUND.x + ((i + 0.5) / n - 0.5) * GROUND.size, GROUND.z + ((j + 0.5) / n - 0.5) * GROUND.size];
    const [p, b] = [ways[j * n + i], soil[j * n + i]];
    const r = PLOTS.roses;
    const lush = Math.max(clamp(1 - b / 5), x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 ? 0.6 : 0);
    data.set([at(p), at(b), lush * 255, 255], (j * n + i) * 4);
  }
  return { n, data };
}

// ---- what grows and stands ----

// rose bushes: { x, z, k, turn, live, hue }: k their size, hue 0 red, 1 white, 2 black red, 3 dry
export const ROSES = (() => {
  const [out, r] = [[], dice(66)];
  const put = (x, z, k = 1) => { const dry = r(); out.push({ x: x + 0.24 * (r() - 0.5), z: z + 0.24 * (r() - 0.5), k: k * (0.8 + 0.45 * r()), turn: r() * 6.28, hue: dry < 0.3 ? 3 : dry < 0.72 ? 0 : dry < 0.86 ? 2 : 1 }); };
  for (const q of QUARTERS) for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
    const [x, z] = [q.x - 8 + i * 2, q.z - 8 + j * 2];
    if (Math.hypot(x - 63, z - 80) > 17.4) put(x, z);
  }
  // along the hedges, the front of the house, the forecourt and here and there among the graves
  for (let x = 34; x < 96; x += 2.3) for (const z of [45.9, 114.2]) if (Math.abs(x - 63) > 3) put(x, z, 1.15);
  for (const k of [-1, 1]) for (let x = 20.5; x < 54; x += 2.1) put(k * x, 22.4, 1.05);
  for (const k of [-1, 1]) for (let z = 82; z < 120; z += 2.4) if (Math.abs(z - 100.5) > 3) put(k * 7.4, z, 0.8);
  for (let i = 0; i < 26; i++) { const [x, z] = [-94 + r() * 60, 48 + r() * 64]; if (pathAt(x, z) > 1 && Math.hypot(x - TOMB.x, z - TOMB.z) > 9) put(x, z, 0.8); }
  return out;
})();

// old dead trees: { x, z, h, turn, weep }
export const TREES = [[-70, 70, 11, true], [-46, 91, 9.5, false], [-74, 104, 8.6, false], [-38, 53, 8, false], [-25, 97, 9, false], [25, 97, 9.6, false], [-22, 62, 8.4, false], [24, 66, 8.8, false], [-108, 60, 10, false], [108, 66, 11, true], [-68, -70, 10, false], [66, -74, 11, true], [106, 128, 9, false], [-106, 128, 10, false], [70, 124, 8, false], [-60, 130, 9.4, true], [40, 31, 7.4, false]].map(([x, z, h, weep], i) => ({ x, z, h: 1.5 * h, weep, turn: i * 2.4 }));

// the graves: { x, z, turn, kind, k }
export const GRAVES = (() => {
  const [out, r] = [[], dice(1313)];
  const kinds = ['round', 'gothic', 'cross', 'gothic', 'celtic', 'round', 'obelisk', 'broken', 'gothic', 'table', 'cross', 'angel', 'round', 'chest'];
  for (let i = 0; i < 12; i++) for (let j = 0; j < 17; j++) {
    const [x, z] = [-93 + i * 5.2 + (j % 2) * 0.7 + 1.1 * (r() - 0.5), 49.5 + j * 3.75 + 0.9 * (r() - 0.5)];
    const [pick, skip, k] = [r(), r(), 0.85 + 0.35 * r()];
    if (pathAt(x, z) < 1.1 || pathAt(x + 1.6, z) < 0.6 || Math.hypot(x - TOMB.x, z - TOMB.z) < 9.5 || skip < 0.13 || z > 113 || x > -31) continue;
    if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 2.6)) continue;
    out.push({ x, z, turn: Math.PI / 2 + 0.2 * (r() - 0.5), kind: kinds[Math.floor(pick * kinds.length)], k, lit: r() < 0.24, mound: r() < 0.5 });
  }
  return out;
})();

// lamp posts, by where they stand
export const LAMPS = [
  ...[-1, 1].flatMap((k) => [84, 96, 108, 119].map((z) => [k * 4.4, z])),
  ...Array.from({ length: 8 }, (_, i) => ((i + 0.5) / 8) * Math.PI * 2).map((a) => [COURT.r * 1.03 * Math.sin(a), COURT.z + COURT.r * 1.03 * Math.cos(a)]),
  [-31.4, 77.2], [-31.4, 82.8], [-60, 83], [-61.8, 98], [-61.8, 62], [31.4, 77.2], [31.4, 82.8], [47, 82.2], [79, 82.2], [61, 97], [61, 63], [61, 41.4],
  [-71, 37.6], [71, 37.6], [-73.2, 18], [73.2, 8], [-73.2, -28], [73.2, -36], [-73.2, -48], [73.2, -48], [MAZE.door - 2.6, -48.6], [MAZE.door + 2.6, -48.6], [-81.4, 11.4], [-81.4, -20], [-97, -20], [-81.4, -52.5], [83.8, -14],
];
// where crows like to sit: [x, y, z], some of them on graves
export const PERCHES = [
  ...GRAVES.filter((g, i) => i % 7 === 2 && g.kind !== 'table').map((g) => [g.x, null, g.z, g]),
  ...HEDGES.filter((h, i) => i % 9 === 4).map((h) => [(h.x0 + h.x1) / 2, h.h + 0.05, (h.z0 + h.z1) / 2]),
];

// what the household and its many guests left standing about: { of, x, z, turn, k }
export const DECOR = (() => {
  const [out, r] = [[], dice(808)];
  const put = (of, x, z, turn = 0, k = Math.floor(r() * 8)) => out.push({ of, x, z, turn, k });
  const Q = Math.PI / 2;
  // two guests of stone, hand in hand
  const couple = (x, z, a) => { for (const s of [0, 1]) put('guest', x + (s ? -1 : 1) * 0.42 * Math.sin(a), z + (s ? -1 : 1) * 0.42 * Math.cos(a), a + (s ? 0 : Math.PI), s + 8); };
  // a ball in stone in the yard by the throne room, its players at the end of it
  for (let i = 0; i < 7; i++) for (const x of [15.4, 25.8]) couple(x + (r() - 0.5) * 1.4, -41 + i * 3.9 + (r() - 0.5), r() * 6);
  for (const [x, a] of [[18.4, 0.3], [20.5, 0], [22.6, -0.3]]) put('guest', x, -14.4, Math.PI + a, 5);
  // a game of chess as tall as you across the yard from it
  put('board', -20.5, -26.5);
  const men = [[0, 0, 0], [1, 0, 1], [3, 0, 3], [4, 0, 4], [6, 0, 1], [7, 0, 0], [0, 1, 5], [2, 2, 5], [3, 1, 5], [5, 1, 5], [6, 3, 5], [0, 7, 10], [2, 7, 12], [4, 6, 14], [5, 7, 12], [7, 7, 10], [1, 6, 15], [3, 4, 15], [4, 4, 15], [6, 6, 15], [7, 5, 15], [5, 3, 11]];
  for (const [i, j, k] of men) put('man', -20.5 + (i - 3.5) * 1.5, -26.5 + (j - 3.5) * 1.5, r() * 6, k);
  for (const x of [-28, -13]) for (const z of [-42, -36.5]) put('topiary', x, z, 0, 3);
  for (const x of [-28, -13]) put('guest', x, -30, x < -20 ? Q : -Q, 2);
  for (const x of [-25, -16]) put('bench', x, -16.2);
  put('urn', -28, -20), put('urn', -13, -20);
  // washing never taken in on one side of the house, stores for a siege on the other
  for (const z of [-41, -34, -27, -20]) put('washing', -62.4, z, 0.06 * (r() - 0.5));
  put('tub', -59, -13), put('tub', -60.6, -11), put('wood', -58.4, -5, Q), put('barrow', -65, -7, 1.9), put('barrels', -66, -14), put('basket', -63, -15.4);
  put('barrels', 59, -6), put('crates', 63.5, -4, 0.3), put('cart', 62.5, -13, 0.2, 1), put('barrels', 66, -21), put('crates', 59.4, -23, 0.7), put('wood', 58.6, -31, Q), put('barrow', 65, -30, 0.5), put('crates', 62, -39, 1.1), put('barrels', 67, -38);
  // behind the great halls
  for (const k of [-1, 1]) { put('basin', k * 43, -41.4); for (const x of [34.5, 51.5]) put('topiary', k * x, -41, 0, 2); }
  // along the way by the maze
  for (let x = -42; x <= 42; x += 7) if (Math.abs(x - MAZE.door) > 5) put(Math.abs(x) % 14 ? 'bench' : 'topiary', x, -49.7, Math.PI, 0);
  // a folly in ruins in one corner, the wood yard and the doves' tower in the other
  put('altar', 82, -76);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.35; put('column', 82 + 8 * Math.sin(a), -76 + 8 * Math.cos(a), a, i); }
  put('arch', 100, -82, -0.6), put('arch', 58, -82, 0.5);
  for (const [of, x, z, a, k] of [['guest', 104, -70, 3, 6], ['urn', 95, -66], ['bench', 70, -84, 0.4], ['guest', 50, -72, 1.2, 3], ['column', 56, -63, 0, 4], ['column', 108, -86, 0, 1], ['basin', 111, -77], ['obelisk', 60, -56, 0], ['bench', 50, -84, 0.2], ['topiary', 66, -62, 0, 1], ['bench', 92, -88, 0], ['urn', 48, -58], ['urn', 78, -89]]) put(of, x, z, a, k);
  put('dovecote', -86, -78);
  for (const [of, x, z, a, k] of [['wood', -60, -86, 0], ['wood', -52, -84, 0.1], ['wood', -56, -76, 0.5], ['block', -62, -79, 0.4], ['cart', -50, -70, 0.9, 1], ['barrow', -66, -84, 1.2], ['hive', -98, -66], ['hive', -101, -66.4], ['hive', -104, -66], ['hive', -107, -66.5], ['hive', -110, -66], ['barrels', -76, -86, 0], ['wood', -98, -86, 0.2], ['crates', -108, -84, 0.6], ['tub', -112, -76], ['wood', -48, -58, 0], ['barrels', -58, -62], ['basket', -80, -66], ['bench', -97, -77, 1.3], ['tub', -72, -61]]) put(of, x, z, a, k);
  // a supper laid out on both lawns before the house, its guests still at it
  for (const k of [-1, 1]) for (const z of [86.6, 91.6]) {
    put('table', k * 18.6, z, 0, k * z);
    for (const [u, w] of [[-3.6, 1.7], [0.6, -1.7], [3.2, 1.7]]) if (r() < 0.85) put('guest', k * 18.6 + u, z + w, w > 0 ? Math.PI : 0);
  }
  // round the court
  for (const k of [-1, 1]) for (const [z, of, i] of [[46.6, 'guest', 1], [52, 'topiary', 3], [57.4, 'guest', 2], [68, 'topiary', 0]]) put(of, k * 25.4, z, -k * Q, i);
  // before the walls of the gardens, all the way along
  for (const k of [-1, 1]) for (let x = 29, i = 0; x < 98; x += 5.4, i++) if (Math.abs(x - 63) > 4 && Math.abs(x - 71) > 2.2 && Math.abs(x - 77.6) > 2) put(['topiary', 'guest', 'urn', 'bench'][i % 4], k * x, 41.6, i % 4 === 3 ? 0 : Math.PI, i);
  // to the east where the guard was drilled
  for (const z of [48, 54, 60]) put('butt', 113.4, z, -Q);
  for (const [of, x, z, a, k] of [['rack', 100.4, 50, Q], ['rack', 100.4, 58, Q], ['dummy', 109, 75], ['dummy', 113, 79], ['dummy', 109.6, 84], ['barrels', 114, 70], ['stocks', 110, 92, -Q], ['kennel', 113.6, 98, -Q], ['kennel', 113.6, 102.6, -Q], ['kennel', 113.6, 107.2, -Q], ['cannon', 110, 114, -1.2], ['cannon', 111, 118, -1.4], ['crates', 114.4, 88, 0.4], ['bench', 99.8, 68, Q], ['bench', 99.8, 80, Q], ['rack', 99.6, 92, Q], ['crates', 99.8, 102, 0.3], ['barrels', 99.8, 111], ['butt', 112, 41, -2.4]]) put(of, x, z, a, k);
  // to the west where the graves' stones were cut, and dug
  for (const [of, x, z, a, k] of [['block', -112, 44, 0.3], ['block', -108, 49, 1], ['slabs', -100.2, 50, Q], ['guest', -112.6, 54, 1.4, 7], ['slabs', -113.6, 69, -Q], ['guest', -109, 74, 1.6, 6], ['guest', -112.4, 78, 1.8, 7], ['block', -114, 84, 0.2], ['cart', -110, 90, 0.4, 2], ['pit', -109, 98, 0.1], ['pit', -112.6, 103, -0.1], ['pit', -108.6, 107, 0.05], ['barrow', -114, 97, 0.8], ['slabs', -99.8, 66, Q], ['guest', -99.8, 78, Q, 4], ['urn', -99.8, 88], ['slabs', -99.8, 99, Q], ['pit', -112.6, 112, 0.1], ['cart', -109, 118, -0.6, 2], ['urn', -99.6, 110], ['block', -114, 60, 0.9]]) put(of, x, z, a, k);
  // a camp for those the house had no beds for, and one for their coachmen
  for (const k of [-1, 1]) {
    for (const [i, x] of [44, 54, 78, 88].entries()) put('tent', k * x, 133.6, Math.PI + (r() - 0.5) * 0.3, i + (k > 0 ? 0 : 4));
    put('campfire', k * 48, 121.6), put('campfire', k * 84, 121.4);
    for (const x of [48, 84]) for (const [u, a] of [[-2.3, Q], [2.3, -Q]]) put('bench', k * x + u, 121.5, a);
    for (const [of, x, z, a, i] of [['barrels', 60, 121], ['crates', 36, 121.4, 0.5], ['wood', 66, 121.4, 0], ['cart', 74, 121.6, 1.4, 1], ['stocks', 36, 133.6, Math.PI], ['barrels', 98, 134.5], ['crates', 48.8, 136], ['tub', 83, 135.6], ['guest', 93, 121.6, Math.PI, 3], ['guest', 56, 121, Math.PI], ['basket', 62, 134], ['crates', 112, 134, 0.2], ['barrels', 112, 126]]) put(of, k * x, z, a, i);
  }
  put('shed', COACHES.x, COACHES.z);
  // on the terrace before the house and down both its sides
  for (const k of [-1, 1]) {
    for (let x = 13, i = 0; x < 67; x += 6.6, i++) put(['topiary', 'urn', 'guest', 'topiary', 'bench'][i % 5], k * x, 31.4, 0, i);
    for (const [z, of, a] of [[24, 'topiary'], [15.5, 'guest', k * Q], [-1.5, 'urn'], [-10, 'topiary']]) put(of, k * 68, z, a, 1);
    put('topiary', k * 16.4, 38.6, 0, 2), put('urn', k * 14, 75.4), put('bench', k * 88, 82.8, Math.PI);
  }
  // twelve guests stand for the hours round a needle of stone, the thirteenth has come too near
  put('obelisk', 98, -16);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + 0.13; put('guest', 98 + 6.8 * Math.sin(a), -16 + 6.8 * Math.cos(a), a + Math.PI, i % 5); }
  put('guest', 99.6, -14.2, -2.4, 7);
  // about the palms' house and the animals'
  for (const [of, x, z, a, k] of [['basin', 82, 29], ['topiary', 90, 30.4, 0, 0], ['guest', 98, 31, Math.PI, 3], ['arch', 107, 30, -0.7], ['bench', 111.6, 22, -Q], ['guest', 109.6, 13, -Q, 0], ['urn', 111, 4], ['topiary', 109.4, -4, 0, 3], ['column', 111.6, -13, 0, 2], ['guest', 111, -22, -1.4, 6], ['hive', 111, -31], ['hive', 111.2, -33.6], ['barrels', 106, -37], ['cart', 110, -43, 1.2, 1], ['crates', 111, -51, 0.6], ['wood', 105, -55.5, 0], ['barrow', 98, -52.4, 1], ['tub', 91, -53], ['basket', 88, -47], ['barrels', 86, -56], ['guest', 78, -56, 0.6, 1], ['tub', 87, -29.4], ['topiary', 78, -28, 0, 1], ['urn', 78, -20], ['guest', 78, -11, -Q, 4], ['topiary', 78, -2, 0, 2], ['urn', 78, 5], ['guest', 78.4, 17.4, -Q, 2], ['topiary', 78, 24, 0, 0], ['guest', 78, -46, 0.9, 5], ['urn', 86, -20]]) put(of, x, z, a, k);
  // and about the glass house and the well
  for (const [of, x, z, a, k] of [['barrels', -110, 17], ['guest', -111, 25.4, Q, 1], ['hive', -104, 31.6], ['hive', -101.4, 32], ['basket', -95.6, 26.2], ['barrow', -89, 25, 0.7], ['guest', -78, 26, Q, 3], ['topiary', -88, 33, 0, 1], ['crates', -110.6, 33, 0.4], ['guest', -60, -53, Q, 0], ['urn', -66, -56], ['topiary', 54, -52.6, 0, 1], ['column', -98, -86, 0, 3], ['urn', -77, -37], ['guest', -76.6, -8, Q, 4], ['urn', -77, 1.4], ['topiary', -88, -87, 0, 2], ['column', 112.6, -65.4, 0, 0]]) put(of, x, z, a, k);
  return out.map((q) => ({ ...q, turn: q.turn ?? 0, k: q.k ?? 0 }));
})();

// how far (x, z) is from anything that stands in the grounds, metres
function roomAt(x, z) {
  let d = Math.min(inRect({ x: 0, z: -4, w: 130, d: 78 }, x, z), inRect({ x: 0, z: 128, w: 13, d: 13 }, x, z), bedAt(x, z));
  for (const q of [GREENHOUSE, PALMS, BYRE, STABLE, COACHES, { ...TOMB, w: TOMB.d, d: TOMB.w }]) d = Math.min(d, inRect(q, x, z));
  for (const h of HEDGES) d = Math.min(d, inRect({ x: (h.x0 + h.x1) / 2, z: (h.z0 + h.z1) / 2, w: Math.abs(h.x1 - h.x0) + h.w, d: Math.abs(h.z1 - h.z0) + h.w }, x, z));
  for (const g of GRAVES) d = Math.min(d, Math.hypot(g.x - x, g.z - z) - 1.2);
  for (const t of TREES) d = Math.min(d, Math.hypot(t.x - x, t.z - z) - 1.6);
  for (const q of DECOR) d = Math.min(d, Math.hypot(q.x - x, q.z - z) - (/shed|board|tent|table/.test(q.of) ? 6 : 1.8));
  for (const [a, b] of LAMPS) d = Math.min(d, Math.hypot(a - x, b - z) - 0.4);
  for (const [a, b, r] of GAZEBOS) d = Math.min(d, Math.hypot(a - x, b - z) - r - 0.6);
  return d;
}
// picks free places one after another, each at least apart from the rest: fits(way, room, x, z)
function scattered(seed, step, most, apart, fits) {
  const [out, r] = [[], dice(seed)];
  const spots = [];
  for (let x = -112; x <= 112; x += step) for (let z = -90; z <= 134; z += step) spots.push([x + (r() - 0.5) * step, z + (r() - 0.5) * step, r()]);
  spots.sort((a, b) => a[2] - b[2]);
  for (const [x, z] of spots) {
    if (out.length >= most) break;
    if (out.some((o) => Math.hypot(o[0] - x, o[1] - z) < apart)) continue;
    const way = pathAt(x, z);
    if (way < 0.2 || way > 16) continue;
    if (fits(way, roomAt(x, z), x, z)) out.push([x, z, r()]);
  }
  return out;
}
// more old trees wherever there is room for one
export const GROVE = scattered(77, 4.5, 40, 8.5, (way, room) => way > 2.4 && room > 2.6).map(([x, z, k], i) => ({ x, z, h: 10.5 + 7 * k, weep: i % 4 === 1, turn: i * 1.9 }));
// dark firs, thick behind the hedges and up the mountains' feet, a few in every corner within: { x, z, h, turn }
export const FIRS = (() => {
  const [out, r] = [[], dice(4242)];
  const STEP = 4.3;
  // clear of the rock round the lift
  const rock = (x, z) => { for (let s = 0; s <= 1; s += 0.04) { const p = spurAt(s); if (z > p.z - 3 && Math.abs(x) < p.x + 4 && z < 200) return true; } return false; };
  for (let x = -176; x <= 176; x += STEP) for (let z = -150; z <= 172; z += STEP) {
    const [a, b, k] = [x + (r() - 0.5) * 3.4, z + (r() - 0.5) * 3.4, r()];
    const past = Math.max(YARD.x0 - a, a - YARD.x1, YARD.z0 - b, b - YARD.z1);
    if (past > -2.2) {
      const t = outAt(a, b);
      if (past < 2.6 || t > 44 || k > (past < 26 ? 0.94 : 0.62) || rock(a, b)) continue;
      out.push({ x: a, z: b, h: 9 + 10 * r(), turn: r() * 6.28 });
    }
  }
  // a wood within the hedges too, wherever nothing stands: small ones by the ways, tall behind
  const IN = 3.1;
  const inner = [];
  for (let x = YARD.x0 + 3; x <= YARD.x1 - 3; x += IN) for (let z = YARD.z0 + 3; z <= YARD.z1 - 3; z += IN) {
    const [a, b, k] = [x + (r() - 0.5) * 2.2, z + (r() - 0.5) * 2.2, r()];
    const way = pathAt(a, b);
    if (k > 0.86 || way < 1.7 || roomAt(a, b) < 1.25 || rock(a, b)) continue;
    if (GROVE.some((t) => Math.hypot(t.x - a, t.z - b) < 2.7) || inner.some((t) => Math.hypot(t.x - a, t.z - b) < 2.3)) continue;
    inner.push({ x: a, z: b, h: Math.min(15, 3.2 + 1.5 * way) * (0.75 + 0.5 * r()), turn: r() * 6.28 });
  }
  return [...out, ...inner];
})();
// little lights left burning in the snow beside the ways: { x, z, k }
export const GLIMS = scattered(31, 2.2, 110, 6, (way, room) => way > 0.2 && way < 0.9 && room > 0.5).map(([x, z, k]) => ({ x, z, k }));

// floors that stand above the ground: { x, z, r } or { x0, x1, z0, z1 }, y
export function gardenFloor(x, z) {
  for (const [a, b, r] of GAZEBOS) { const d = Math.hypot(x - a, z - b); if (d < r + 0.7) return Math.min(0.48, (r + 0.7 - d) * 0.8); }
  for (const q of [PALMS, GREENHOUSE, BYRE, STABLE]) if (Math.abs(x - q.x) < q.w / 2 + 0.2 && Math.abs(z - q.z) < q.d / 2 + 0.2) return 0.08;
  if (Math.abs(x - TOMB.x) < TOMB.w / 2 + 1.2 && Math.abs(z - TOMB.z) < TOMB.d / 2 + 0.6) return x > TOMB.x + TOMB.w / 2 ? Math.min(0.6, (TOMB.x + TOMB.w / 2 + 1.2 - x) * 0.6) : 0.6;
  return null;
}
// what is bumped into out here that is part of the plan: hedges, and the walls of the small houses with their doors left open
export function gardenSolids() {
  const out = [];
  for (const h of HEDGES) out.push({ x: (h.x0 + h.x1) / 2, z: (h.z0 + h.z1) / 2, w: Math.abs(h.x1 - h.x0) + h.w, d: Math.abs(h.z1 - h.z0) + h.w, lo: -5, hi: h.h });
  // four walls, open in side at c for g metres
  const house = (q, doors, t = 0.4) => {
    const x = [q.x - q.w / 2, q.x + q.w / 2];
    const z = [q.z - q.d / 2, q.z + q.d / 2];
    const line = (side, a, b, at) => {
      let runs = [[a, b]];
      for (const [s, c, g] of doors) if (s === side) runs = runs.flatMap(([p, r]) => [[p, c - g / 2], [c + g / 2, r]]);
      for (const [p, r] of runs) if (r > p) out.push(side === 'n' || side === 's' ? { x: (p + r) / 2, z: at, w: r - p, d: t, lo: -2, hi: 4 } : { x: at, z: (p + r) / 2, w: t, d: r - p, lo: -2, hi: 4 });
    };
    line('n', x[0], x[1], z[0]);
    line('s', x[0], x[1], z[1]);
    line('w', z[0], z[1], x[0]);
    line('e', z[0], z[1], x[1]);
  };
  house(GREENHOUSE, [['e', 20, 1.8]], 0.2);
  house(PALMS, [['w', 10, 2.6], ['n', 96, 2]], 0.3);
  house(BYRE, [['w', -38, 2.6]]);
  house(STABLE, [['n', STABLE.x, STABLE.door]], 0.5);
  // the sides and back of the shaft in it
  for (const k of [-1, 1]) out.push({ x: STABLE.lift.x + k * 1.42, z: STABLE.lift.z, w: 0.14, d: 2.9, lo: -5, hi: 4 });
  out.push({ x: STABLE.lift.x, z: STABLE.lift.z + 1.42, w: 2.9, d: 0.14, lo: -5, hi: 4 });
  house(TOMB, [['e', 80, 1.9]], 0.6);
  for (const t of FIRS) if (Math.max(YARD.x0 - t.x, t.x - YARD.x1, YARD.z0 - t.z, t.z - YARD.z1) < 0) out.push({ x: t.x, z: t.z, w: 0.7, d: 0.7, lo: -2, hi: 4 });
  house({ x: 0, z: (LODGE.z0 + LODGE.z1) / 2, w: LODGE.x1 - LODGE.x0, d: LODGE.z1 - LODGE.z0 }, [['n', 0, LODGE.door]], 0.6);
  // the rock round it
  for (const side of [-1, 1]) for (let s = 0.03; s < 0.36; s += 0.012) {
    const { x, z, nx, nz } = spurAt(side * s);
    if (Math.abs(x) > LODGE.x1 + 0.9) out.push({ x: x + nx * 1.1, z: z + nz * 1.1, w: 2.3, d: 2.3, lo: -5, hi: 20 });
  }
  // the lift's sides in the lodge
  for (const k of [-1, 1]) out.push({ x: k * 2.6, z: 128, w: 1.8, d: 3.4, lo: -80, hi: 4 });
  out.push({ x: 0, z: 129.8, w: 3.6, d: 0.14, lo: -80, hi: 4 });
  return out;
}
