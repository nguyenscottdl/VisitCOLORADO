// Everything the valley is made of that needs no graphics card: each structure's pieces and the snow on them, the trees, grass and rocks; worked out in a worker, or here in short steps

import { SITES, SPIRE, OUTER, PROPS, ROOFS, FLOORS, BLOWN, blownIn, deckAt, siteSolids, siteToWorld } from './sites.js';
import { columns, treads } from './bulk.js';
import { heaps } from './behind.js';
import { cells } from './geometry.js';
import { createForge } from './forge.js';
import { lanternRow } from './halls.js';
import { church } from './chapel.js';
import { lakehouse } from './lakehouse.js';
import { cage, oilLamp } from './pitcage.js';
import { leaf } from './cellarwork.js';
import { cabin, cabinDoor, cabinKey } from './cabin.js';
import { lever } from './levers.js';
import { spire, towers } from './spire.js';
import { tentacles } from './tentacles.js';
import { highrise, storeys, SPAN } from './highrise.js';
import { towerCab, towerDot, towerLeaf, towerRing, towerSlide } from './towerlift.js';
import { HIGH } from './highplan.js';
import { gate, lab, camp, stacks, campfire } from './relics.js';
import { building, footing, quarter } from './city.js';
import { CORNERS, parkPart, pavements, arcade } from './citypark.js';
import { QUARTERS, PARK } from './cityplan.js';
import { crash } from './wreck.js';
import { pod, hatch, bed } from './pod.js';
import { cavern } from './cave.js';
import { cathedral } from './cathedral.js';
import { forecourt } from './forecourt.js';
import { mine } from './mines.js';
import { lockGlass, lockSteel } from './cleanway.js';
import { handlamp, handcandle, handflame } from './handwork.js';
import { planScenery } from './scenery.js';
import { growForest, seedForest } from './forest.js';
import { grassField } from './grass.js';
import { planScatter, seedScatter, KINDS, scatterShape } from './scatter.js';
import { terrainData } from './terrain.js';
import { room, nooks } from './interiors.js';
import { INSIDES } from './rooms.js';
import { strokeData } from './brush.js';
import { PLAIN } from './stuff.js';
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

// the tower you can climb: its frame, and its storeys a few at a time, each seen only from about its own height
function climbable() {
  const s = SITES.find((q) => q.id === HIGH.site);
  const [x, z] = siteToWorld(s, HIGH.x, HIGH.z);
  const at = { x, z, yaw: s.yaw + HIGH.turn, r: 14, tall: true, plain: true };
  return [
    { it: { ...at, id: 'highrise' }, build: highrise, n: 200 },
    ...SPAN.map(([a, b], i) => ({ it: { ...at, id: 'storeys', within: [HIGH.base + a * HIGH.floor - 1.6, HIGH.base + (b + 1) * HIGH.floor + 1.6] }, build: storeys(a, b), n: 201 + i })),
  ];
}

// one side of the town by the Stacks, about its own middle
function quarterThing(n) {
  const s = SITES.find((q) => q.id === 'stacks');
  const mid = [[-45, 35], [6, 54], [-86, 106]][n];
  const [x, z] = siteToWorld(s, ...mid);
  const shy = Object.fromEntries(QUARTERS[n].filter((h) => h[6].shy).map((h) => [h[6].shy, siteToWorld(s, h[0], h[1])]));
  return { it: { id: 'quarter', x, z, yaw: s.yaw, r: 62, tall: true, plain: true, shy }, build: quarter(n, mid), n: 240 + n };
}

// the park in the middle of it, its pavements and the arch over the way up through the shops
function parkThings() {
  const s = SITES.find((q) => q.id === 'stacks');
  const thing = (id, x, z, r, build, n, more = {}) => { const [a, b] = siteToWorld(s, x, z); return { it: { id, x: a, z: b, yaw: s.yaw, r, ...more }, build, n }; };
  const { x, z, turn, w } = PARK.arch;
  return [
    ...CORNERS.map(([a, b, r], n) => thing('park', a, b, r, parkPart(n), 260 + n)),
    thing('pavement', 0, 0, 120, pavements([0, 0]), 263, { plain: true }),
    thing('arcade', x, z, 8, (f, g) => arcade(f, w, g), 264, { yaw: s.yaw + turn }),
  ];
}

// every structure: what it is, how it is built and its number; the places first, then what stands between them, then the fires you build and the pod you come in
export function things(land) {
  return [
    ...SITES.map((it, n) => ({ it, build: BUILD[it.id], n: it.n ?? n })),
    { it: SPIRE, build: spire, n: 9 },
    { it: { ...SPIRE, id: 'towers', coarse: 40 }, build: towers, n: 10 },
    { it: { ...SPIRE, id: 'tentacles', plain: true }, build: tentacles, n: 11 },
    ...OUTER.map(([x, z, w, d, h, turn, o], n) => { const [a, b] = siteToWorld(SPIRE, x, z); return { it: { id: 'stack', x: a, z: b, yaw: SPIRE.yaw + turn, r: 0.7 * w, tall: true, plain: true }, build: (f, g) => { const { y, low } = footing(g, 0, 0, w, d, 0); f.within([0, y, 0], [0, 0, 0], () => building(f, { w, d, h, low, plain: true, ...o })); }, n: 120 + n }; }),
    ...QUARTERS.map((_, n) => quarterThing(n)),
    ...parkThings(),
    ...climbable(),
    ...planScenery(land).items.map((it, n) => ({ it, build: it.build, n: it.n ?? 40 + n })),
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
export function coarser({ kind, position: p, normal: q, index }, cell, sided, keep = 2.2) {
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

// what a structure's solid pieces come to from afar: one piece over the points they still use, each its own colour
function wholeOf(parts, blunt = 0) {
  const solid = parts.filter((p) => p.layer === 'main' && p.kind !== 'blanket' && !p.kind.startsWith('glow:'));
  if (solid.length < 3) return null;
  const far = solid.map((p) => p.far ?? p.index);
  const away = solid.map((p, i) => p.away ?? far[i]);
  const used = solid.map((p, i) => {
    const at = new Int32Array(p.position.length / 3).fill(-1);
    for (const list of [far[i], away[i]]) for (const v of list) at[v] = 0;
    return at;
  });
  let n = 0;
  for (const at of used) for (let v = 0; v < at.length; v++) if (at[v] === 0) at[v] = n++;
  const [position, normal, color] = [0, 1, 2].map(() => new Float32Array(n * 3));
  solid.forEach((p, i) => {
    const tint = PLAIN[p.kind] ?? PLAIN.steel;
    used[i].forEach((to, v) => {
      if (to < 0) return;
      for (let c = 0; c < 3; c++) (position[to * 3 + c] = p.position[v * 3 + c]), (normal[to * 3 + c] = p.normal[v * 3 + c]), (color[to * 3 + c] = Math.min(1, p.color[v * 3 + c] * tint[c]));
    });
  });
  const join = (lists) => {
    const out = new (n > 65535 ? Uint32Array : Uint16Array)(lists.reduce((q, l) => q + l.length, 0));
    let k = 0;
    lists.forEach((l, i) => l.forEach((v) => (out[k++] = used[i][v])));
    return out;
  };
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) (uv[i * 2] = (position[i * 3] + position[i * 3 + 2]) / 2.4), (uv[i * 2 + 1] = position[i * 3 + 1] / 2.4);
  const { center: c, radius } = sphereOf(position);
  const last = join(away);
  return { position, normal, color, uv, index: join(far), away: (blunt && coarser({ kind: '', position, normal, index: last }, blunt, false)) || last, sphere: [c.x, c.y, c.z, radius] };
}

// the drifts marked on a thing, as the settling snow wants them
export const driftsIn = (marks) => marks.filter((m) => m.name === 'drift').map(({ at, wide, long, high }) => [at[12], at[14], at[8], at[10], wide, long, high]);
// how finely the snow on the broadest places is cut, in metres
const CELLS = { lab: 0.2 };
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
  made.bulk = it.pit || it.craft || ['towers', 'quarter', 'log', 'highrise', 'storeys'].includes(it.id) ? null : columns(made.parts, at.elements, floor, walls.filter((q) => Math.hypot(q.x - it.x, q.z - it.z) < it.r + 40));
  made.treads = it.pit || it.craft || it.tall ? null : treads(made.parts, at.elements, ground);
  made.heaps = it.pit || it.craft ? null : heaps(made.parts, at.elements, it);
  made.roofed = (PROPS[it.id] ?? []).map(([, x, z, , , y = 0]) => overhead(made.parts, x, z, y + 1.6));
  const bare = made.marks.filter((m) => m.name === 'fire' || m.name === 'thaw' || m.name === 'open').map((m) => [m.at[12], m.at[13], m.at[14], m.reach ?? Math.max(0.75, 0.9 * m.size)]);
  const snow = it.pit || it.craft || it.coarse || it.plain ? null : drape(made.parts, { ...(it.tall ? { reach: 27, cell: 0.24 } : CELLS[it.id] && { cell: CELLS[it.id] }), ground: under, seed: n, bare, drifts: driftsIn(made.marks), rooms: ROOFS[it.id], blown: BLOWN[it.id] && { floor: FLOORS[it.id][0][4], at: (x, z) => blownIn(it.id, x, z) } });
  if (snow) made.parts.push({ layer: 'main', kind: 'blanket', ...snow, sphere: (({ center, radius }) => [center.x, center.y, center.z, radius])(sphereOf(snow.position)) });
  for (const p of made.parts) if (p.layer === 'main' && p.index.length > 6000 && (!p.kind.startsWith('glow:') || p.kind === 'glow:ooze')) {
    const cell = p.kind === 'blanket' ? 1.9 * MID : it.coarse ? 1.6 * MID : MID;
    // rock and the like, already in big faces, need a coarser cut
    p.mid = coarser(p, cell, p.kind !== 'blanket') ?? coarser(p, 2.2 * cell, false);
    p.far = coarser(p, p.kind === 'rock' || it.coarse ? 1.4 * COARSE : COARSE, false);
  }
  // and across a valley, where a metre is a pixel or two
  for (const p of made.parts) if (p.far?.length > 6000) p.away = coarser(p, it.coarse ? 1.6 * AWAY : AWAY, false, 26);
  if (!it.pit && !it.craft && !['spire', 'tentacles'].includes(it.id)) made.whole = wholeOf(made.parts, it.tall ? 1.5 : 0);
  return made;
}

// everything under the ground, each in the cave's own metres
export const DEEP = { cavern, cathedral, cage, lamp: (f) => oilLamp(f), hoist: (f) => cage(f, 0.3), 'mine-lab': mine('lab'), 'mine-gate': mine('gate'), 'mine-stacks': mine('stacks'), leaf, 'mine-tarn': mine('tarn'), towercab: towerCab, towerleaf: towerLeaf, towerring: towerRing, towerdot: towerDot, handlamp, handcandle, handflame, forecourt, lever, cabin: (f) => cabin(f), 'cabin-up': (f) => cabin(f, 0.3), cabinpane: (f) => cabinDoor(f, true), cabindoor: (f) => cabinDoor(f), 'key-up': (f) => cabinKey(f, true), 'key-down': (f) => cabinKey(f, false), 'lock-steel': lockSteel, 'lock-glass': lockGlass, towerslide: towerSlide };

// how coarse each kind is cut for further off down there, in metres
const ROUGH = { cavern: 0.62, gothic: 0.2 };
export const deepThing = (T, id, seed = SEED) => {
  const f = createForge(T, seed + 7001 + 101 * Object.keys(DEEP).indexOf(id), { dry: true });
  DEEP[id](f);
  const made = { id, ...pack(f) };
  const mine = id.startsWith('mine');
  for (const p of made.parts) {
    if (p.index.length <= (mine ? 1500 : id === 'forecourt' ? 12000 : 45000)) continue;
    p.cells = cells(p);
    const rough = mine ? null : coarser(p, ROUGH[p.kind] ?? 0.12, p.kind !== 'cavern');
    if (!rough) continue;
    const by = new Map(cells({ index: rough, position: p.position }).map((q) => [q.key, q.index]));
    for (const q of p.cells) q.far = by.get(q.key) ?? null;
  }
  return made;
};
export const deepThings = (T, seed = SEED) => Object.keys(DEEP).map((id) => deepThing(T, id, seed));

// one room behind a door, in its own metres, its corners in shadow
export const makeRoom = (T, id, seed = SEED) => {
  const f = createForge(T, seed + 9001 + 101 * Object.keys(INSIDES).indexOf(id), { dry: true });
  room(f, id);
  const made = { id, ...pack(f) };
  nooks(made.parts);
  return made;
};

// what is slow to make, in seconds or so; the rest take a moment
const SLOW = { cavern: 8.1, spire: 7.8, gate: 7.5, lab: 6.2, cathedral: 5.3, scatter: 4.2, chapel: 3.7, trees: 3.7, camp: 3.4, graves: 3.3, tarn: 3, square: 2.8, stacks: 2.8, 'in-redline': 2.7, row: 2.7, park: 2.5, foundry: 2.4, slope: 2.2, turning: 2.1, 'in-station': 2.1, 'in-chapel': 2, 'in-flatchief': 2, 'in-flatwatch': 2, crash: 2, works: 1.9, shore: 1.8, 'in-townhall': 1.7, halfway: 1.7, grass: 1.7, 'in-rose': 1.5, 'in-bathhouse': 1.5, quarter: 1.4, halt: 1.4, 'in-ochre': 1.4, lastyard: 1.4, bank: 1.4, 'in-priest': 1.4, bridge: 1.4, motel: 1.3, terrace: 1.2, tentacles: 1.2, forecourt: 1.2, 'in-store': 1.2, 'in-flatmoving': 1.1, ridge: 1.1, bluff: 1.1 };
const weigh = (q) => SLOW[q.name] ?? (q.to[0] === 'rooms' ? 0.6 : 0.3);
// everything there is to make, each apart from the rest: its name, where it goes in what is made, and how; T is three, or the small maths that stands in for it
export function jobs(T, land, seed = SEED) {
  const ground = land ? (x, z) => land.height(x, z) : () => 0;
  let stand = null;
  const round = () => {
    const plan = land && planScenery(land);
    return (stand ??= { floor: land ? (x, z) => Math.max(ground(x, z), deckAt(x, z, ground), plan.deck(x, z)) : ground, walls: [...siteSolids(), ...(plan?.solids ?? [])] });
  };
  const all = [
    ...things(land).map((t, i) => ({ name: t.it.id, to: ['things', i], make: () => makeThing(T, t, ground, seed, round()) })),
    ...KINDS.map((_, kind) => ({ name: 'shape', to: ['shapes', kind], make: () => scatterShape(T, kind, seed).map((s) => ({ ...s, parts: pack(s.forge).parts, forge: undefined })) })),
  ];
  if (!land) return all;
  return [
    ...all,
    { name: 'trees', to: ['trees'], make: () => growForest(land, seed) },
    { name: 'scatter', to: ['scatter'], make: () => planScatter(land).data },
    { name: 'grass', to: ['grass'], make: () => grassField(land).data },
    { name: 'terrain', to: ['terrain'], make: () => terrainData(land) },
    ...Object.keys(DEEP).map((id) => ({ name: id, to: ['deep', id], make: () => deepThing(T, id, seed) })),
    ...Object.keys(INSIDES).map((id) => ({ name: `in-${id}`, to: ['rooms', id], make: () => makeRoom(T, id, seed) })),
    { name: 'brush', to: ['brush'], make: () => strokeData() },
  ];
}
const blank = (land) => ({ things: [], trees: null, grass: null, scatter: null, shapes: [], ...(land && { deep: {}, rooms: {} }) });
const put = (out, [key, at], v) => (at === undefined ? (out[key] = v) : (out[key][at] = v));

// makes it all here, resting after each step
export function* makeValley(T, land, seed = SEED) {
  const out = blank(land);
  for (const q of jobs(T, land, seed)) {
    put(out, q.to, q.make());
    if (q.name === 'trees') seedForest(land, out.trees);
    yield;
  }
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
// how many workers share it, leaving the page and the browser room
const HANDS = 6;
// has workers make it, the slowest first, telling how far they are, 0..1; resolves to null if there are none
export function premake(land, tell = () => {}) {
  if (madeFor(land)) return Promise.resolve(madeFor(land));
  if (asked.has(land)) return asked.get(land);
  const p = new Promise((done) => {
    const hands = [];
    const end = (m) => {
      for (const w of hands) w.terminate();
      asked.delete(land);
      done(m && !madeFor(land) ? take(land, m) : madeFor(land));
    };
    try {
      const all = jobs(tiny, land);
      const queue = all.map((_, i) => i).sort((a, b) => weigh(all[a]) - weigh(all[b]));
      const whole = all.reduce((n, q) => n + weigh(q), 0);
      const out = blank(land);
      let [left, did] = [all.length, 0];
      const { size, res, cell, lake, roads, sun, min, max, heights, maskBytes } = land;
      const next = (w) => queue.length && w.postMessage(queue.pop());
      for (let n = Math.max(1, Math.min(HANDS, (navigator.hardwareConcurrency || 4) - 2)); n > 0; n--) {
        const w = new Worker(new URL('./make.worker.js', import.meta.url), { type: 'module' });
        hands.push(w);
        w.onmessage = ({ data: [i, made] }) => {
          put(out, all[i].to, made);
          did += weigh(all[i]);
          tell(--left ? did / whole : 1);
          if (left) next(w);
          else end(out);
        };
        w.onerror = w.onmessageerror = () => end(null);
        w.postMessage({ size, res, cell, lake, roads, sun, min, max, heights, maskBytes });
        next(w);
      }
    } catch {
      end(null);
    }
  });
  asked.set(land, p);
  return p;
}
