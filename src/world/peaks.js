// Peaks raised between the big areas, so each lies out of the others' sight: jagged crests that keep off every road, trail, pad and the ice

// each crest by its points: [x, z, metres high, metres to its foot]
export const PEAKS = [
  // between the gate and the Stacks, north of the trail, and a crag across it
  [[-70, -624, 56, 36], [-34, -648, 72, 46], [10, -686, 56, 46], [62, -716, 30, 42]],
  [[-116, -592, 46, 32], [-150, -578, 48, 44]],
  // the pass on the road between the landing and the lab
  [[-76, -40, 34, 30], [-106, -16, 34, 40]],
  [[-18, -80, 38, 28], [10, -100, 34, 34], [42, -112, 36, 38]],
  // across the deep valley between the chapel and the crater
  [[116, -158, 34, 52], [166, -150, 74, 64], [216, -138, 82, 64], [264, -120, 58, 58], [314, -104, 28, 52]],
];

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (i, j) => {
  const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
function noise(x, z) {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [ease(0, 1, x - i), ease(0, 1, z - j)];
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
const ridged = (x, z) => 1 - Math.abs(2 * noise(x, z) - 1);

// the rock the shelter's gate is cut in, in the gate's own metres: where its face runs, and how high it stands over the yard at (x, z)
export const cliffAt = (x) => -15 + 10 * ease(24, 70, x);
export function gateRock(x, z) {
  const up = ease(-46, -24, x) * (1 - ease(84, 116, x)) * ease(0, 15, cliffAt(x) - z) * (1 - ease(100, 128, -z));
  return up * (14 + 9 * ridged(x / 31 + 3, z / 31) + 5 * ridged(x / 12, z / 12 + 5));
}
// fills the hollow behind the gate with it, up to the mountain
function closeRock({ heights, res }, at, gate, raised) {
  const base = gate.h;
  for (let j = 0; j < res; j++) {
    const z = at(j) - gate.z;
    if (z > 0 || z < -130) continue;
    for (let i = 0; i < res; i++) {
      const x = at(i) - gate.x;
      if (x < -46 || x > 116) continue;
      const rock = gateRock(x, z);
      if (rock <= 0) continue;
      const over = base + rock - heights[j * res + i];
      // the two run into each other without a crease
      const up = Math.min(rock, over > 3 ? over : over < -3 ? 0 : (over + 3) ** 2 / 12);
      if (up > 0.05) raised.set(j * res + i, up);
    }
  }
}

// land: the open land { heights, mask, res, cell, size, height, lake, sun }; roads: every laid road; pads: [{ x, z, r }]
export function raisePeaks({ heights, mask, res, cell, size, lake, sun }, roads, pads) {
  const at = (i) => -size / 2 + i * cell;
  const idx = (x) => Math.min(res - 1, Math.max(0, Math.round((x + size / 2) / cell)));
  const ways = roads.flatMap((r) => r.points);
  const raised = new Map();
  for (const line of PEAKS) {
    const foot = Math.max(...line.map((p) => p[3])) + 10;
    const [xs, zs] = [line.map((p) => p[0]), line.map((p) => p[1])];
    const box = [Math.min(...xs) - foot, Math.max(...xs) + foot, Math.min(...zs) - foot, Math.max(...zs) + foot];
    const close = ways.filter(([x, z]) => x > box[0] - 46 && x < box[1] + 46 && z > box[2] - 46 && z < box[3] + 46);
    for (let j = idx(box[2]); j <= idx(box[3]); j++)
      for (let i = idx(box[0]); i <= idx(box[1]); i++) {
        const [x, z] = [at(i), at(j)];
        let best = 0;
        for (let q = 0; q < line.length - 1; q++) {
          const [a, b] = [line[q], line[q + 1]];
          const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
          const t = clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz));
          const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) + 16 * (noise(x / 27, z / 27) - 0.5);
          const f = 1 - Math.max(0, d) / (a[3] + (b[3] - a[3]) * t);
          if (f > 0) best = Math.max(best, (a[2] + (b[2] - a[2]) * t) * f ** 1.25);
        }
        if (best <= 0) continue;
        // summits and saddles along it, buttresses and gullies down its sides
        let up = best * (0.74 + 0.3 * ridged(x / 38, z / 38) + 0.24 * ridged(x / 15 + 7, z / 15) - 0.08);
        for (const p of pads) up *= ease(1.15 * p.r + 8, 1.15 * p.r + 42, Math.hypot(x - p.x, z - p.z));
        if (lake) up *= ease(lake.r + 10, lake.r + 40, Math.hypot(x - lake.x, z - lake.z));
        let way = Infinity;
        for (const [wx, wz] of close) way = Math.min(way, Math.hypot(x - wx, z - wz));
        up *= ease(10, 32, way);
        if (up > 0.05) raised.set(j * res + i, Math.max(raised.get(j * res + i) ?? 0, up));
      }
  }
  for (const [k, up] of raised) heights[k] += up;
  const gate = pads.find((p) => p.id === 'gate');
  if (gate) {
    const rock = new Map();
    closeRock({ heights, res }, at, { ...gate, h: heights[idx(gate.z) * res + idx(gate.x)] }, rock);
    for (const [k, up] of rock) (heights[k] += up), raised.set(k, up);
  }
  relight({ heights, mask, res, cell, sun }, raised);
  return raised.size;
}

// the masks as the bake made them, worked out again on the peaks and where their shade and bulk reach: G open sky, B forest, A sunlight
function relight({ heights, mask, res, cell, sun }, raised) {
  const read = (u, v) => {
    const [i, j] = [Math.min(res - 2, Math.max(0, u | 0)), Math.min(res - 2, Math.max(0, v | 0))];
    const [fx, fz] = [clamp01(u - i), clamp01(v - j)];
    const k = j * res + i;
    return (heights[k] * (1 - fx) + heights[k + 1] * fx) * (1 - fz) + (heights[k + res] * (1 - fx) + heights[k + res + 1] * fx) * fz;
  };
  const flat = Math.hypot(sun[0], sun[2]);
  const [sx, sz, rise] = [sun[0] / flat, sun[2] / flat, sun[1] / flat];
  // the samples a peak can shade or crowd
  const near = new Set();
  for (const k of raised.keys()) {
    const [i, j] = [k % res, (k / res) | 0];
    if ((i | j) & 1) continue;
    const reach = Math.min(48, Math.ceil(raised.get(k) / rise / cell));
    for (let t = 0; t <= reach; t += 2) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) near.add((Math.round(j - sz * t) + b) * res + Math.round(i - sx * t) + a);
  }
  for (const k of new Set([...raised.keys(), ...near])) {
    const [i, j] = [k % res, (k / res) | 0];
    if (i < 1 || j < 1 || i > res - 2 || j > res - 2) continue;
    const h = heights[k];
    const own = raised.has(k);
    let lit = 1;
    for (let t = 1; t < (own ? 500 : 60) && lit > 0; t *= own ? 1.09 : 1.14) lit = Math.min(lit, (10 * (h + 1.5 + t * cell * rise - read(i + sx * t, j + sz * t))) / (t * cell));
    lit = Math.round(255 * clamp01(lit));
    mask[k * 4 + 3] = own ? lit : Math.min(mask[k * 4 + 3], lit);
    if (!own) continue;
    let sky = 0;
    for (let d = 0; d < 8; d++) {
      const [dx, dz] = [Math.cos((d * Math.PI) / 4), Math.sin((d * Math.PI) / 4)];
      let worst = 0;
      for (let t = 1; t < 160; t *= 1.7) worst = Math.max(worst, (read(i + dx * t, j + dz * t) - h) / (t * cell));
      sky += (1 - worst / Math.hypot(1, worst)) / 8;
    }
    mask[k * 4 + 1] = Math.round(255 * sky);
    const slope = Math.atan(Math.hypot(heights[k + 1] - heights[k - 1], heights[k + res] - heights[k - res]) / (2 * cell));
    mask[k * 4 + 2] = Math.round(mask[k * 4 + 2] * (1 - ease(0.5, 0.72, slope)));
    mask[k * 4] = Math.round(mask[k * 4] * (1 - 0.8 * clamp01(raised.get(k) / 12)));
  }
}
