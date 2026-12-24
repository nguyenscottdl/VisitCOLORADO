// Everything the valley is made of that needs no graphics card: each structure's pieces and the snow on them, the trees, grass and rocks; worked out in a worker, or here in short steps

import { SITES, SPIRE, PROPS, ROOFS, FLOORS, BLOWN, blownIn, deckAt, siteSolids } from './sites.js';
import { columns } from './bulk.js';
import { heaps } from './behind.js';
import { createForge } from './forge.js';
import { church, lanternRow } from './halls.js';
import { lakehouse, cage, oilLamp } from './lakehouse.js';
import { leaf } from './cellarwork.js';
import { spire, towers } from './spire.js';
import { gate, lab, camp, stacks, campfire } from './relics.js';
import { crash } from './wreck.js';
import { pod, hatch, bed } from './pod.js';
import { cavern } from './cave.js';
import { cathedral } from './cathedral.js';
import { mine } from './mines.js';
import { handlamp, handcandle, handflame } from './handwork.js';
import { planScenery } from './scenery.js';
import { growForest, seedForest } from './forest.js';
import { grassField } from './grass.js';
import { planScatter, seedScatter, KINDS, scatterShape } from './scatter.js';
import { terrainData } from './terrain.js';
import { strokeData } from './brush.js';
import { drape } from './drape.js';
import { sphereOf } from './tiny.js';
import * as tiny from './tiny.js';

const BUILD = { gate, lab, chapel: church, camp, crash, tarn: lakehouse, row: lanternRow, stacks };
// how many fires you can have built at once
export const PITS = 3;
const SEED = 3050;

// runs steps to the end at once
export function finish(steps) {
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}

// every structure: what it is, how it is built and its number; the places first, then what stands between them, then the fires you build and the pod you come in
export function things(land) {
  return [
    ...SITES.map((it, n) => ({ it, build: BUILD[it.id], n: it.n ?? n })),
    { it: SPIRE, build: spire, n: 9 },
    { it: { ...SPIRE, id: 'towers', coarse: 40 }, build: towers, n: 10 },
    ...planScenery(land).items.map((it, n) => ({ it, build: it.build, n: 40 + n })),
    ...Array.from({ length: PITS }, (_, n) => ({ it: { id: 'pit', x: 0, z: 0, yaw: n, r: 2, lies: true, pit: true }, build: (f) => campfire(f, 0, 0), n: 80 + n })),
    ...[pod, hatch, bed].map((build, n) => ({ it: { id: ['pod', 'hatch', 'bed'][n], x: 0, z: 0, yaw: 0, r: 3, craft: true }, build, n: 90 + n })),
  ];
}

// where a thing stands: on the ground, lying along its slope if it lies
export function standing(T, it, ground) {
  const Y = new T.Vector3(0, 1, 0);
  const turn = new T.Quaternion(0, Math.sin(it.yaw / 2), 0, Math.cos(it.yaw / 2));
  let y = ground(it.x, it.z);
  if (it.lies) {
    // down on its four wheels: tilted with the ground under them, and low enough that none hangs
    const [c, s] = [Math.cos(it.yaw), Math.sin(it.yaw)];
    const feet = [[-0.75, -1.4], [0.75, -1.4], [-0.75, 1.4], [0.75, 1.4]].map(([a, b]) => [a * c + b * s, b * c - a * s]).map(([a, b]) => [a, b, ground(it.x + a, it.z + b)]);
    const sum = (k) => feet.reduce((t, q) => t + k(q), 0);
    const [xx, zz, xz, xh, zh] = [sum((q) => q[0] ** 2), sum((q) => q[1] ** 2), sum((q) => q[0] * q[1]), sum((q) => q[0] * q[2]), sum((q) => q[1] * q[2])];
    const d = xx * zz - xz * xz;
    const [gx, gz] = [(xh * zz - zh * xz) / d, (zh * xx - xh * xz) / d];
    turn.premultiply(new T.Quaternion().setFromUnitVectors(Y, new T.Vector3(-gx, 1, -gz).normalize()));
    y = Math.min(...feet.map(([a, b, h]) => h - gx * a - gz * b));
  }
  return new T.Matrix4().compose(new T.Vector3(it.x, y, it.z), turn, new T.Vector3(1, 1, 1));
}

// a forge's pieces as plain arrays, ready to hand over
export function pack(f) {
  return {
    parts: f.build().map(({ layer, kind, geometry: g }) => ({ layer, kind, position: g.attributes.position.array, normal: g.attributes.normal.array, uv: g.attributes.uv.array, color: g.attributes.color.array, index: g.index.array, sphere: [...g.boundingSphere.center.toArray(), g.boundingSphere.radius] })),
    marks: f.marks.map(({ matrix, ...m }) => ({ ...m, at: [...matrix.elements] })),
    count: f.count,
  };
}

// whether anything built hangs over (x, z) above y
function overhead(parts, x, z, y) {
  for (const { layer, kind, position: p, index } of parts) {
    if (layer !== 'main' || kind.startsWith('glow:')) continue;
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      if (p[a + 1] < y && p[b + 1] < y && p[c + 1] < y) continue;
      const side = (i, j) => (p[j] - p[i]) * (z - p[i + 2]) - (p[j + 2] - p[i + 2]) * (x - p[i]);
      const [q, r, s] = [side(a, b), side(b, c), side(c, a)];
      if ((q > 0 && r > 0 && s > 0) || (q < 0 && r < 0 && s < 0)) return true;
    }
  }
  return false;
}

// kinds whose long thin pieces, legs and masts and limbs, are kept as they are
const THIN = new Set(['steel', 'iron', 'bark', 'log']);
// fewer triangles over the same points: every point goes to the first of its cell, apart by the way it faces when sided; null when little is saved
function coarser({ kind, position: p, normal: q, index }, cell, sided, keep = 2.2) {
  const long = (a, b) => (p[a * 3] - p[b * 3]) ** 2 + (p[a * 3 + 1] - p[b * 3 + 1]) ** 2 + (p[a * 3 + 2] - p[b * 3 + 2]) ** 2 > keep;
  const n = p.length / 3;
  const first = new Map();
  const to = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const [a, b, c] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]].map((v) => Math.round(v / cell) + 2048);
    let face = 0;
    if (sided) {
      const [x, y, z] = [q[i * 3], q[i * 3 + 1], q[i * 3 + 2]];
      const [ax, ay, az] = [Math.abs(x), Math.abs(y), Math.abs(z)];
      face = ax > ay && ax > az ? (x > 0 ? 1 : 2) : ay > az ? (y > 0 ? 3 : 4) : z > 0 ? 5 : 6;
    }
    const key = ((a * 8192 + b) * 8192 + c) * 8 + face;
    const k = first.get(key);
    if (k === undefined) first.set(key, (to[i] = i));
    else to[i] = k;
  }
  const out = [];
  const seen = new Set();
  for (let t = 0; t < index.length; t += 3) {
    const [i, j, k] = [index[t], index[t + 1], index[t + 2]];
    const [a, b, c] = [to[i], to[j], to[k]];
    if (a === b || b === c || c === a) {
      if (THIN.has(kind) && (long(i, j) || long(j, k) || long(k, i))) out.push(i, j, k);
      continue;
    }
    const low = Math.min(a, b, c);
    const key = low === a ? (a * n + b) * n + c : low === b ? (b * n + c) * n + a : (c * n + a) * n + b;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a, b, c);
  }
  return out.length < 0.75 * index.length ? (n > 65535 ? Uint32Array : Uint16Array).from(out) : null;
}
// how coarse, in metres
const MID = 0.17;
const COARSE = 0.68;
const AWAY = 1.9;

// one structure where it stands, with the snow that settles on it
export function makeThing(T, { it, build, n }, ground = () => 0, seed = SEED, { floor = ground, walls = [] } = {}) {
  const f = createForge(T, seed + 101 * (n + 1), { drape: !it.pit && !it.craft && !it.tall && !it.plain });
  const at = standing(T, it, ground);
  const under = (a, b) => {
    const p = new T.Vector3(a, 0, b).applyMatrix4(at);
    return ground(p.x, p.z) - p.y;
  };
  build?.(f, under);
  const made = pack(f);
  made.bulk = it.pit || it.craft || it.id === 'towers' ? null : columns(made.parts, at.elements, floor, walls.filter((q) => Math.hypot(q.x - it.x, q.z - it.z) < it.r + 40));
  made.heaps = it.pit || it.craft ? null : heaps(made.parts, at.elements, it);
  made.roofed = (PROPS[it.id] ?? []).map(([, x, z, , , y = 0]) => overhead(made.parts, x, z, y + 1.6));
  const bare = made.marks.filter((m) => m.name === 'fire' || m.name === 'thaw' || m.name === 'open').map((m) => [m.at[12], m.at[13], m.at[14], m.reach ?? Math.max(0.75, 0.9 * m.size)]);
  const snow = it.pit || it.craft || it.coarse || it.plain ? null : drape(made.parts, { ...(it.tall && { reach: 27, cell: 0.24 }), ground: under, seed: n, bare, rooms: ROOFS[it.id], blown: BLOWN[it.id] && { floor: FLOORS[it.id][0][4], at: (x, z) => blownIn(it.id, x, z) } });
  if (snow) made.parts.push({ layer: 'main', kind: 'blanket', ...snow, sphere: (({ center, radius }) => [center.x, center.y, center.z, radius])(sphereOf(snow.position)) });
  for (const p of made.parts) if (p.layer === 'main' && p.index.length > 6000 && (!p.kind.startsWith('glow:') || p.kind === 'glow:ooze')) {
    const cell = p.kind === 'blanket' || it.coarse ? 1.6 * MID : MID;
    // rock and the like, already in big faces, need a coarser cut
    p.mid = coarser(p, cell, p.kind !== 'blanket') ?? coarser(p, 2.2 * cell, false);
    p.far = coarser(p, p.kind === 'rock' || it.coarse ? 1.4 * COARSE : COARSE, false);
  }
  // and across a valley, where a metre is a pixel or two
  for (const p of made.parts) if (p.far?.length > 6000) p.away = coarser(p, it.coarse ? 1.6 * AWAY : AWAY, false, 26);
  return made;
}

// everything under the ground, each in the cave's own metres
export const DEEP = { cavern, cathedral, cage, lamp: (f) => oilLamp(f), hoist: (f) => cage(f, 0.3), 'mine-lab': mine('lab'), 'mine-gate': mine('gate'), 'mine-stacks': mine('stacks'), leaf, 'mine-tarn': mine('tarn'), handlamp, handcandle, handflame };
// cuts a big piece into squares of ground, so only those in view are drawn and near ones come first
function cells({ index: I, position: P }, size = 22) {
  const by = new Map();
  for (let i = 0; i < I.length; i += 3) {
    const [x, z] = [0, 2].map((k) => Math.floor((P[3 * I[i] + k] + P[3 * I[i + 1] + k] + P[3 * I[i + 2] + k]) / 3 / size));
    const k = x * 4096 + z;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(I[i], I[i + 1], I[i + 2]);
  }
  return [...by].map(([key, list]) => {
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const v of list) for (let k = 0; k < 3; k++) (box[k] = Math.min(box[k], P[3 * v + k])), (box[k + 3] = Math.max(box[k + 3], P[3 * v + k]));
    return { index: new I.constructor(list), box, key };
  });
}
// how coarse each kind is cut for further off down there, in metres
const ROUGH = { cavern: 0.5, gothic: 0.2 };
export const deepThing = (T, id, seed = SEED) => {
  const f = createForge(T, seed + 7001 + 101 * Object.keys(DEEP).indexOf(id), { dry: true });
  DEEP[id](f);
  const made = { id, ...pack(f) };
  const mine = id.startsWith('mine');
  for (const p of made.parts) {
    if (p.index.length <= (mine ? 1500 : 45000)) continue;
    p.cells = cells(p);
    const rough = mine ? null : coarser(p, ROUGH[p.kind] ?? 0.12, p.kind !== 'cavern');
    if (!rough) continue;
    const by = new Map(cells({ index: rough, position: p.position }).map((q) => [q.key, q.index]));
    for (const q of p.cells) q.far = by.get(q.key) ?? null;
  }
  return made;
};
export const deepThings = (T, seed = SEED) => Object.keys(DEEP).map((id) => deepThing(T, id, seed));

// makes it all, resting after each step; T is three, or the small maths that stands in for it
export function* makeValley(T, land, seed = SEED) {
  const ground = land ? (x, z) => land.height(x, z) : () => 0;
  const out = { things: [], trees: null, grass: null, scatter: null, shapes: null };
  const plan = land && planScenery(land);
  const stand = { floor: land ? (x, z) => Math.max(ground(x, z), deckAt(x, z, ground), plan.deck(x, z)) : ground, walls: [...siteSolids(), ...(plan?.solids ?? [])] };
  for (const t of things(land)) {
    out.things.push(makeThing(T, t, ground, seed, stand));
    yield;
  }
  out.shapes = [];
  for (let kind = 0; kind < KINDS.length; kind++) {
    out.shapes.push(scatterShape(T, kind, seed).map((s) => ({ ...s, parts: pack(s.forge).parts, forge: undefined })));
    yield;
  }
  if (!land) return out;
  out.trees = growForest(land, seed);
  seedForest(land, out.trees);
  yield;
  out.scatter = planScatter(land).data;
  yield;
  out.grass = grassField(land).data;
  yield;
  out.terrain = terrainData(land);
  yield;
  out.deep = {};
  for (const id of Object.keys(DEEP)) {
    out.deep[id] = deepThing(T, id, seed);
    yield;
  }
  out.brush = strokeData();
  return out;
}

const FLAT = {};
const made = new WeakMap();
// what has been made for this land, or null
export const madeFor = (land) => made.get(land ?? FLAT) ?? null;
// takes what was made for this land, so the page need not make it again
function take(land, m) {
  if (land && m.trees) seedForest(land, m.trees);
  if (land && m.scatter) seedScatter(land, m.scatter);
  made.set(land ?? FLAT, m);
  return m;
}
// makes it here, in steps, unless it is made already
export function* makeHere(land) {
  return madeFor(land) ?? take(land, yield* makeValley(tiny, land));
}

const asked = new WeakMap();
// has a worker make it; resolves to null if there is no worker
export function premake(land) {
  if (madeFor(land)) return Promise.resolve(madeFor(land));
  if (asked.has(land)) return asked.get(land);
  const p = new Promise((done) => {
    let w = null;
    const end = (m) => {
      w?.terminate();
      asked.delete(land);
      done(m && !madeFor(land) ? take(land, m) : madeFor(land));
    };
    try {
      w = new Worker(new URL('./make.worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => end(e.data);
      w.onerror = w.onmessageerror = () => end(null);
      const { size, res, cell, lake, roads, sun, min, max, heights, maskBytes } = land;
      w.postMessage({ size, res, cell, lake, roads, sun, min, max, heights, maskBytes });
    } catch {
      end(null);
    }
  });
  asked.set(land, p);
  return p;
}
