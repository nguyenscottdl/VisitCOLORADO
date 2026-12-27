// Small things over the land: boulders at the feet of the cliffs, stones, stumps, fallen logs, birch stubs, red twigs, dry shrubs and brush

import { createForge } from './forge.js';
import { fallen } from './relics.js';
import { drift } from './works.js';
import { cellRandom, noiseAt, roadsNear, planForest } from './forest.js';
import { planScenery } from './scenery.js';
import { inSite, inTown } from './sites.js';

export const KINDS = ['crag', 'ledge', 'stones', 'stump', 'fallen', 'stub', 'twigs', 'shrub', 'brush'];
const CELL = 6;
const AREA = { x: 640, zMin: -760, zMax: 400 };
const GRID = 16;
// how far each kind is drawn, and up to where in full
const REACH = { crag: [280, 62], ledge: [280, 62], stones: [80, 0], stump: [110, 0], fallen: [130, 0], stub: [130, 0], twigs: [75, 0], shrub: [75, 0], brush: [85, 0] };
// how far a rock's foot reaches at size 1
const FOOT = { crag: 0.62, ledge: 0.92 };
const TAU = Math.PI * 2;
const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const plans = new WeakMap();
// where everything lies: { count(kind), each(fn), near(x, z, r), data } with x, y, z, yaw, size, kind and shape per thing
export function planScatter(land, { seed = 3050 } = {}) {
  if (plans.has(land)) return plans.get(land);
  const out = [];
  const { res, size, maskBytes, lake } = land;
  const half = size / 2;
  const k = (res - 1) / size;
  const onRoad = roadsNear(land, 5);
  const scenery = planScenery(land);
  const trunks = planForest(land);
  const wood = (x, z) => maskBytes[(Math.round((z + half) * k) * res + Math.round((x + half) * k)) * 4 + 2] / 255;
  const add = (kind, x, z, yaw, s, sink = 0) => {
    if (onRoad(x, z) || inSite(x, z, 1.5) || inTown(x, z, 1.5 + 1.2 * s) || Math.hypot(x, z) < 28 || !scenery.clear(x, z, 0.5 + s * 0.5)) return;
    if (lake && Math.hypot(x - lake.x, z - lake.z) < lake.r + 0.3) return;
    if (trunks.near(x, z, 0.35 + 0.45 * s).length) return;
    const lean = land.slope(x, z);
    if (lean > (s > 2 ? 0.62 : 0.88)) return;
    // a rock goes in as deep as its foot needs on the side where the ground falls away
    let y = land.height(x, z);
    if (sink) for (let q = 0; q < 48; q++) { const e = FOOT[kind] * s * [0.7, 1.05, 1.35, 1.6][q % 4]; y = Math.min(y, land.height(x + e * Math.cos(q * 0.262), z + e * Math.sin(q * 0.262))); }
    out.push(x, y - sink * s, z, yaw, s, KINDS.indexOf(kind), Math.floor(yaw * 977) % 3);
  };
  const [i0, i1] = [Math.max(-half + 40, -AREA.x), Math.min(half - 40, AREA.x)];
  for (let z0 = Math.max(-half + 40, AREA.zMin); z0 < Math.min(half - 40, AREA.zMax); z0 += CELL)
    for (let x0 = i0; x0 < i1; x0 += CELL) {
      const [jx, jz, yaw, what, big, a, b, c] = cellRandom(Math.round(x0 / CELL), Math.round(z0 / CELL), seed + 61, 8);
      const x = x0 + jx * CELL;
      const z = z0 + jz * CELL;
      const s = land.slope(x, z);
      if (s > 0.8) continue;
      const turn = yaw * TAU;
      const f = wood(x, z);
      const shore = lake ? Math.hypot(x - lake.x, z - lake.z) - lake.r : 1e9;
      // the steepest ground a few steps off: a cliff to fall from
      let cliff = 0;
      for (let q = 0; q < 6; q++) cliff = Math.max(cliff, land.slope(x + 11 * Math.cos(q * 1.047), z + 11 * Math.sin(q * 1.047)));
      const foot = sm(0.75, 1.15, cliff);
      const heap = noiseAt(x, z, 34, seed + 3);
      // boulders tumble in heaps under cliffs, stand about on slopes, and lie along the shore
      const rocky = 0.6 * foot * sm(0.35, 0.65, heap) + 0.05 * sm(0.25, 0.6, s) + 0.012 + (shore < 12 ? 0.45 * sm(0.4, 0.6, noiseAt(x, z, 17, seed + 9)) : 0);
      if (what < rocky) {
        const m = shore < 12 ? 0.6 + 1.2 * big ** 2 : 0.7 + (1.1 + 3.4 * foot) * big ** 2.2;
        if (a < 0.24 && m > 1) add('ledge', x, z, turn, m, 0.13);
        else add('crag', x, z, turn, m, 0.29);
        const n = Math.floor(3.4 * b);
        for (let q = 0; q < n; q++) {
          const t = turn + 2.1 * q + c;
          const d = m * (0.75 + 0.35 * a) + 0.4 * q;
          add('crag', x + d * Math.cos(t), z + d * Math.sin(t), t * 1.7, m * (0.32 + 0.16 * ((q * 0.37 + c) % 1)), 0.23);
        }
        if (c < 0.6) add('stones', x - m * Math.cos(turn), z - m * Math.sin(turn), turn, 0.9 + 0.7 * c, 0);
        continue;
      }
      if (s > 0.62) continue;
      const v = (what - rocky) / (1 - rocky);
      const wet = shore < 24 ? 1 - sm(8, 24, shore) : 0;
      const edge = sm(0.04, 0.15, f) * (1 - sm(0.55, 0.85, f));
      const tide = noiseAt(x, z, 26, seed + 21);
      const odds = [
        ['twigs', 0.5 * wet * sm(0.3, 0.5, tide) + 0.1 * edge * sm(0.55, 0.7, tide)],
        ['shrub', (0.14 * edge + 0.02 * (1 - f)) * sm(0.52, 0.68, noiseAt(x, z, 31, seed + 33))],
        ['brush', 0.13 * edge * sm(0.35, 0.6, heap) + 0.03 * f],
        ['stump', 0.035 * edge + 0.012 * f],
        ['fallen', 0.032 * f + 0.012 * edge],
        ['stub', 0.09 * edge * sm(0.5, 0.62, noiseAt(x, z, 85, seed + 5))],
        ['stones', 0.03 + 0.05 * s],
      ];
      let at = 0;
      for (const [kind, p] of odds) {
        if (v >= at && v < at + p) {
          add(kind, x, z, turn, { twigs: 0.75 + 0.6 * big, shrub: 0.6 + 0.5 * big, brush: 0.8 + 0.7 * big, stump: 0.8 + 0.6 * big, fallen: 0.75 + 0.45 * big, stub: 0.75 + 0.5 * big, stones: 0.7 + 0.8 * big }[kind]);
          // twigs and brush come in companies
          if (kind === 'twigs' || kind === 'brush' || kind === 'shrub') for (let q = 0; q < Math.floor(1 + 3 * a); q++) add(kind, x + 1.5 * Math.cos(turn + q * 2.3), z + 1.5 * Math.sin(turn + q * 2.3), turn + q, (0.6 + 0.4 * b) * (0.7 + 0.5 * big));
          break;
        }
        at += p;
      }
    }
  const plan = scatterFrom(Float32Array.from(out));
  plans.set(land, plan);
  return plan;
}
// takes things already laid out elsewhere
export const seedScatter = (land, data) => plans.has(land) || plans.set(land, scatterFrom(data));
// the plan over that array
function scatterFrom(data) {
  const n = data.length / 7;
  // what a body cannot walk through, by 8 m cell
  const cells = new Map();
  const wall = (x, z, r, of = -1) => {
    const key = `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push({ x, z, r, of });
  };
  const tally = new Array(KINDS.length).fill(0);
  for (let i = 0; i < n; i++) {
    const [x, , z, yaw, s, kind] = data.subarray(i * 7, i * 7 + 7);
    tally[kind]++;
    const name = KINDS[kind];
    if ((name === 'crag' || name === 'ledge') && s > 0.7) wall(x, z, s * (name === 'ledge' ? 0.52 : 0.42));
    else if (name === 'stump') wall(x, z, 0.3 * s);
    else if (name === 'stub') wall(x, z, 0.16 * s);
    else if (name === 'fallen') for (let q = -2.6; q <= 2.7; q += 0.65) wall(x + q * s * Math.cos(yaw), z - q * s * Math.sin(yaw), 0.3 * s, i);
  }
  // what has been taken for its wood
  const gone = new Set();
  return {
    data,
    gone,
    count: (kind) => tally[KINDS.indexOf(kind)],
    each(fn) {
      for (let i = 0; i < n; i++) fn({ x: data[i * 7], y: data[i * 7 + 1], z: data[i * 7 + 2], yaw: data[i * 7 + 3], size: data[i * 7 + 4], kind: KINDS[data[i * 7 + 5]] }, i);
    },
    near(x, z, r) {
      const hit = [];
      for (let j = Math.floor((z - r - 3) / 8); j <= Math.floor((z + r + 3) / 8); j++)
        for (let i = Math.floor((x - r - 3) / 8); i <= Math.floor((x + r + 3) / 8); i++) for (const q of cells.get(`${i},${j}`) ?? []) if (Math.hypot(q.x - x, q.z - z) < q.r + r && !gone.has(q.of)) hit.push(q);
      return hit;
    },
  };
}

// thin stems from a crown at the ground, bent outward, forked, with snow caught in the forks
function clump(f, kind, n, tall, spread, { fork = 2, rad = 0.011, tone = 1, leaves = 0, leaf = 'ochre', caught = 0 } = {}) {
  const { r, jit } = f;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + jit(0.5);
    const h = tall * (0.55 + 0.45 * r());
    const out = spread * (0.25 + 0.75 * r());
    const at = (t) => [out * t ** 1.5 * Math.cos(a + 0.3 * t) + 0.06 * Math.cos(a), h * t - 0.05, out * t ** 1.5 * Math.sin(a + 0.3 * t) + 0.06 * Math.sin(a)];
    f.tube(kind, [0, 0.3, 0.65, 1].map(at), [rad * 1.25, rad, rad * 0.7, 0.002], 4, { cap: false, tone: tone * (0.75 + 0.5 * r()) });
    // a ridge of snow lying along the upper side of the stem
    if (r() < caught) {
      const [t, l, fat] = [0.3 + 0.36 * r(), 0.07 + 0.07 * r(), 0.016 + 0.014 * r()];
      f.tube('snow', [-1, -0.8, -0.35, 0.2, 0.7, 1].map((q) => at(t + q * l).map((v, j) => (j === 1 ? v + 0.6 * fat : v))), [0.002, 0.55 * fat, 0.9 * fat, fat, 0.7 * fat, 0.002], 7, { rough: 0.25, cap: false });
    }
    for (let q = 0; q < fork; q++) {
      const t = 0.35 + 0.45 * r();
      const p = at(t);
      const b = a + jit(1.6);
      const l = h * (0.2 + 0.25 * r());
      f.tube(kind, [p, [p[0] + l * 0.4 * Math.cos(b), p[1] + l * 0.55, p[2] + l * 0.4 * Math.sin(b)], [p[0] + l * 0.75 * Math.cos(b), p[1] + l, p[2] + l * 0.75 * Math.sin(b)]], [rad * 0.6, rad * 0.45, 0.002], 3, { cap: false, tone: tone * (0.75 + 0.5 * r()) });
      for (let m = 0; m < leaves; m++) {
        const e = 0.3 + 0.7 * r();
        const c = [p[0] + l * 0.75 * e * Math.cos(b) + jit(0.04), p[1] + l * e, p[2] + l * 0.75 * e * Math.sin(b) + jit(0.04)];
        const [u, v] = [[0.055 * Math.cos(m * 2 + i), 0.02 * jit(1), 0.055 * Math.sin(m * 2 + i)], [jit(0.03), 0.06 + 0.03 * r(), jit(0.03)]];
        const shade = tone * (0.6 + 0.8 * r());
        for (const flip of [false, true]) f.sheet(leaf, (s, w) => c.map((x, j) => x + (s - 0.5) * u[j] * (1 - 0.7 * w) + w * v[j]), 1, 1, { w: 0.1, d: 0.1, flip, tone: shade });
      }
    }
  }
}

// what one of a kind looks like at size 1, in three shapes
export const SHAPES = {
  crag: (f, k, full) => {
    const { jit } = f;
    f.crag('rock', [0, [0.3, 0.34, 0.26][k], 0], [[1.15, 0.9, 1.3][k], [0.95, 1.25, 0.8][k], [1, 0.85, 1.05][k]], [jit(0.3), 0, jit(0.3)], { n: full ? 7 : 4, snow: [0.1, 0.07, 0.13][k], planes: 11 });
  },
  ledge: (f, k, full) => {
    const { r, jit } = f;
    // beds of rock lying one on another, each set back from the one below
    const n = [3, 4, 2][k];
    for (let i = 0; i < n; i++) f.crag('rock', [jit(0.14) - 0.09 * i, 0.12 + 0.24 * i, jit(0.1) - 0.1 * i], [1.7 - 0.32 * i, 0.34 + 0.06 * r(), 1.2 - 0.2 * i], [jit(0.06) + 0.05, jit(0.35), jit(0.06)], { n: full ? 6 : 4, snow: i === n - 1 ? 0.12 : 0.06, planes: 10 });
  },
  stones: (f) => {
    const { r, jit } = f;
    for (let i = 0; i < 6; i++) {
      const [t, d, s] = [r() * TAU, 0.1 + 0.6 * r(), 0.1 + 0.17 * r()];
      f.crag('rock', [d * Math.cos(t), s * 0.16, d * Math.sin(t)], [s * 1.3, s * 0.85, s], [jit(0.3), r() * 3, jit(0.3)], { n: 3, planes: 8, snow: i % 2 ? 0.04 : 0 });
    }
  },
  stump: (f, k) => {
    const { r, jit } = f;
    const h = [0.55, 0.9, 0.38][k];
    f.tube('bark', [[0, -0.15, 0], [0, 0.06, 0], [0, 0.22, 0], [0, h, 0]], [0.42, 0.33, 0.27, 0.25], 13, { rough: 0.12 });
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * TAU + jit(0.4);
      f.tube('bark', [[0.2 * Math.cos(t), 0.2, 0.2 * Math.sin(t)], [0.42 * Math.cos(t), 0.05, 0.42 * Math.sin(t)], [0.72 * Math.cos(t + 0.2), -0.08, 0.72 * Math.sin(t + 0.2)]], [0.1, 0.085, 0.03], 6);
    }
    if (k === 1)
      for (let i = 0; i < 22; i++) {
        const [t, q] = [r() * TAU, 0.22 * Math.sqrt(r())];
        f.plank('wood', [q * Math.cos(t), h - 0.08, q * Math.sin(t)], [q * 1.15 * Math.cos(t), h + 0.03 + 0.34 * r() ** 3, q * 1.15 * Math.sin(t)], 0.055, 0.03, { snapB: 0.25, tone: 1.4 });
      }
    else {
      // the sawn face with its rings, half under snow
      for (let i = 4; i > 0; i--) f.tube('wood', [[0, h - 0.01, 0], [0, h + 0.004 * (5 - i), 0]], 0.055 * i, 13, { tone: i % 2 ? 1.6 : 1.25 });
      f.mantle([-0.03, h + 0.02, 0.02], 0.44, 0.42, 0.16, [0, 0.4, 0], { nu: 8, nv: 8, sharp: 2.6 });
    }
    drift(f, [0.05, -0.05, 0.25], 1.3, 0.9, 0.22, 0.3);
  },
  fallen: (f, k) => fallen(f, 0, 0, 0, [5.4, 4.6, 5.8][k]),
  stub: (f, k) => {
    const { r, jit } = f;
    const h = [1.5, 2.5, 0.9][k];
    const l = [jit(0.12), jit(0.12)];
    const at = (t, q = 0) => [l[0] * h * t, h * t - (t ? 0 : 0.2) + q, l[1] * h * t];
    f.tube('paint', [at(0), at(0.5), at(1)], [0.13, 0.112, 0.1], 10, { rough: 0.09 });
    for (let i = 0; i < 7; i++) {
      const [t, a, w] = [0.08 + 0.85 * r(), r() * TAU, 0.4 + 0.9 * r()];
      const c = at(t);
      f.tube('dark', Array.from({ length: 5 }, (_, j) => [c[0] + 0.118 * Math.cos(a + (j / 4 - 0.5) * w), c[1] + 0.008 * Math.sin(j * 2), c[2] + 0.118 * Math.sin(a + (j / 4 - 0.5) * w)]), [0.002, 0.012, 0.016, 0.011, 0.002], 4, { cap: false });
    }
    for (let i = 0; i < 9; i++) f.plank(i % 2 ? 'wood' : 'paint', [l[0] * h + jit(0.07), h - 0.06, l[1] * h + jit(0.07)], [l[0] * h + jit(0.09), h + 0.08 + 0.22 * r(), l[1] * h + jit(0.09)], 0.05, 0.02, { snapB: 0.12, tone: i % 2 ? 1.7 : 1 });
    if (k === 1) for (let i = 0; i < 3; i++) f.tube('dark', [at(0.5 + i * 0.13), [at(0.5)[0] + 0.3 * Math.cos(i * 2.4), h * (0.62 + i * 0.13), 0.3 * Math.sin(i * 2.4)], [0.55 * Math.cos(i * 2.4 + 0.2), h * (0.72 + i * 0.13), 0.55 * Math.sin(i * 2.4 + 0.2)]], [0.022, 0.014, 0.003], 5, { cap: false });
    drift(f, [0, -0.04, 0.05], 0.95, 0.9, 0.16, k);
  },
  twigs: (f, k) => {
    clump(f, 'red', [15, 20, 12][k], [1.25, 0.95, 1.55][k], [0.5, 0.62, 0.42][k], { tone: 0.95 });
    drift(f, [0, -0.04, 0], 0.9, 0.8, 0.13, k);
  },
  shrub: (f, k) => {
    clump(f, 'dark', [9, 12, 8][k], [0.95, 0.7, 1.2][k], [0.55, 0.6, 0.45][k], { fork: 3, leaves: 4, rad: 0.012, caught: 0.3 });
    drift(f, [0, -0.04, 0], 0.9, 0.8, 0.12, k);
  },
  brush: (f, k) => {
    clump(f, 'dark', [16, 13, 19][k], [0.9, 1.2, 0.7][k], [0.85, 0.7, 1][k], { fork: 3, tone: 0.55, rad: 0.012, caught: 0.7 });
    drift(f, [0, -0.04, 0], 1.3, 1.1, 0.2, k);
  },
};

// draws the plan round the camera: boulders in full close by and plain further off, small things only near
// a kind's three shapes, each in full and plain where it is seen from afar
export function scatterShape(T, kind, seed = 3050) {
  const [far, full] = REACH[KINDS[kind]];
  return [0, 1, 2].flatMap((shape) =>
    (full ? [[1, 0, full], [0, full, far]] : [[1, 0, far]]).map(([lod, from, to]) => {
      const forge = createForge(T, seed + 100 * kind + 10 * shape);
      SHAPES[KINDS[kind]](forge, shape, lod === 1);
      return { shape, lod, from, to, forge };
    }),
  );
}

export function createScatter(THREE, plan, { stuff, seed = 3050, shapes = null }) {
  const group = new THREE.Group();
  const { data } = plan;
  const n = data.length / 7;
  // things by 16 m cell
  const cells = new Map();
  for (let i = 0; i < n; i++) {
    const key = Math.floor(data[i * 7] / GRID) * 4096 + Math.floor(data[i * 7 + 2] / GRID);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  }
  const sets = [];
  KINDS.forEach((name, kind) => {
    for (const { shape, lod, from, to, forge, parts: ready } of shapes?.[kind] ?? scatterShape(THREE, kind, seed)) {
        const parts = stuff.fewer(ready ?? forge.build()).map(({ material, geometry }) => {
          const mesh = new THREE.InstancedMesh(geometry, material, 64);
          mesh.count = 0;
          mesh.frustumCulled = false;
          mesh.castShadow = lod === 1 && !['stones', 'twigs', 'shrub'].includes(name);
          mesh.receiveShadow = true;
          group.add(mesh);
          return mesh;
        });
        const set = { kind, shape, from, to, parts, tris: parts.reduce((s, m) => s + m.geometry.index.count / 3, 0), list: [], seen: 0 };
        for (const m of parts) if (m.castShadow) (m.onBeforeShadow = () => (m.count = set.list.length)), (m.onBeforeRender = () => (m.count = set.seen));
        sets.push(set);
      }
  });
  const bySort = KINDS.map((_, kind) => [0, 1, 2].map((shape) => sets.filter((s) => s.kind === kind && s.shape === shape)));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const [at, big] = [new THREE.Vector3(), new THREE.Vector3()];
  const most = Math.max(...Object.values(REACH).map((v) => v[0]));
  let last = [Infinity, Infinity];
  let faced = null;
  // what lies this near always counts as in view, and the view is taken this much wider, in radians a side
  const [BY, WIDER] = [16, 0.24];
  // in view first, so the camera draws only those while all cast shadows
  function face([px, , pz], look) {
    faced = look && { ...look, x: px, z: pz };
    for (const s of sets) {
      const [seen, rest] = [[], []];
      for (const o of s.list) {
        const [dx, dz] = [data[o] - px, data[o + 2] - pz];
        const far = Math.hypot(dx, dz);
        const a = look ? Math.atan2(-dx, -dz) - look.yaw : 0;
        (far < BY || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < (look?.half ?? 9) + WIDER + (4 + 3 * data[o + 4]) / far ? seen : rest).push(o);
      }
      s.seen = seen.length;
      [...seen, ...rest].forEach((o, i) => {
        m4.compose(at.set(data[o], data[o + 1], data[o + 2]), q.setFromAxisAngle(up, data[o + 3]), big.setScalar(data[o + 4]));
        for (const m of s.parts) m.setMatrixAt(i, m4);
      });
      for (const m of s.parts) {
        m.count = m.castShadow ? s.list.length : s.seen;
        m.visible = m.count > 0;
        m.instanceMatrix.needsUpdate = true;
      }
    }
  }
  function fill(px, pz) {
    for (const s of sets) s.list.length = 0;
    for (let i = Math.floor((px - most) / GRID); i <= Math.floor((px + most) / GRID); i++)
      for (let j = Math.floor((pz - most) / GRID); j <= Math.floor((pz + most) / GRID); j++)
        for (const t of cells.get(i * 4096 + j) ?? []) {
          if (plan.gone?.has(t)) continue;
          const o = t * 7;
          const d = Math.hypot(data[o] - px, data[o + 2] - pz);
          for (const s of bySort[data[o + 5]][data[o + 6]]) if (d >= s.from && d < s.to * Math.min(1, 0.45 + 0.3 * data[o + 4])) s.list.push(o);
        }
    for (const s of sets)
      if (s.list.length > s.parts[0].instanceMatrix.count)
        for (const m of s.parts) {
          m.dispose();
          m.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(16 * Math.ceil(s.list.length * 1.5)), 16);
        }
  }
  return {
    group,
    get stats() {
      return { drawn: sets.reduce((a, s) => a + s.list.length, 0), seen: sets.reduce((a, s) => a + s.seen, 0), tris: sets.reduce((a, s) => a + s.list.length * s.tris, 0), things: n };
    },
    // takes thing i away, or has it lie there again
    hide(i, gone = true) {
      if (gone) plan.gone.add(i);
      else plan.gone.delete(i);
      last = [Infinity, Infinity];
    },
    // refills once the camera has moved a few steps, and sorts by what is in view once it has turned; look { yaw, half } is the way it goes
    update(pos, look = null) {
      const moved = Math.hypot(pos[0] - last[0], pos[2] - last[1]) >= 6;
      if (moved) (last = [pos[0], pos[2]]), fill(pos[0], pos[2]);
      const turned = !look !== !faced || (look && (Math.abs(Math.atan2(Math.sin(look.yaw - faced.yaw), Math.cos(look.yaw - faced.yaw))) > 0.14 || Math.abs(look.half - faced.half) > 0.02 || Math.hypot(pos[0] - faced.x, pos[2] - faced.z) > 3));
      if (moved || turned) face(pos, look);
    },
    dispose() {
      for (const s of sets) for (const m of s.parts) (m.geometry.dispose(), m.dispose());
    },
  };
}
