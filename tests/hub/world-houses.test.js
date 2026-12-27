import { test, ok, eq } from './run.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { loadLand } from '../../src/world/land.js';
import { planScenery } from '../../src/world/scenery.js';
import { HOMES, PLANS } from '../../src/world/homes.js';
import { FALLEN, HALL, OPENED, SITES, siteSolids, siteToWorld } from '../../src/world/sites.js';
import { DOORS, INSIDES } from '../../src/world/rooms.js';
import { makeThing, things } from '../../src/world/make.js';
import { SHAPES } from '../../src/world/houses.js';
import { createForge } from '../../src/world/forge.js';
import { pack } from '../../src/world/make.js';
import * as tiny from '../../src/world/tiny.js';

let land = null;
const valley = async () => (land ??= await loadLand('/Assets/World/land/'));
const town = HOMES.filter((h) => h.town);
const spot = (h, q) => [h.x + q.x * Math.cos(h.yaw) + q.z * Math.sin(h.yaw), h.z - q.x * Math.sin(h.yaw) + q.z * Math.cos(h.yaw)];
const houses = town.flatMap((h) => h.houses.map((q) => ({ ...q, of: h, at: spot(h, q) })));

test('blackmore: houses fill the road from the lab to the chapel, some sound and some in ruins', async () => {
  const l = await valley();
  ok(houses.length >= 20, `${houses.length} houses`);
  const many = (re) => houses.filter((q) => re.test(q.state)).length;
  ok(many(/sound/) >= 6 && many(/worn/) >= 4 && many(/ruin|burnt/) >= 6, houses.map((q) => q.state).join());
  ok(new Set(houses.map((q) => q.shape)).size >= 5, 'five kinds of house');
  // no long stretch of it is empty
  const [lab, chapel] = ['lab', 'chapel'].map((id) => SITES.find((s) => s.id === id));
  const road = l.roads.find((r) => r.to === 'chapel').points;
  const near = (x, z) => road.reduce((a, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(road[a][0] - x, road[a][1] - z) ? i : a), 0);
  const [from, to] = [near(lab.x, lab.z), near(chapel.x, chapel.z)];
  const all = HOMES.flatMap((h) => (h.houses ? h.houses.map((q) => spot(h, q)) : [[h.x, h.z]]));
  let [gap, worst] = [0, 0];
  for (let i = from + 1; i < to; i++) {
    gap += Math.hypot(road[i][0] - road[i - 1][0], road[i][1] - road[i - 1][1]);
    if (all.some(([x, z]) => Math.hypot(x - road[i][0], z - road[i][1]) < 24)) gap = 0;
    worst = Math.max(worst, gap);
  }
  ok(worst < 50, `${worst.toFixed(0)} m without a house`);
});

test('yards: each house is on level ground, clear of the next, of the road and of all that stands there', async () => {
  const l = await valley();
  const plan = planScenery(l);
  const over = (a, b, slack = 0.05) => {
    const reach = (q, w) => 0.5 * (q.w * Math.abs(Math.cos(q.yaw - w)) + q.d * Math.abs(Math.sin(q.yaw - w)));
    return ![a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2].some((w) => Math.abs((a.x - b.x) * Math.cos(w) - (a.z - b.z) * Math.sin(w)) > reach(a, w) + reach(b, w) - slack);
  };
  const yards = HOMES.filter((h) => h.houses);
  for (const h of yards) {
    ok(SITES.every((s) => Math.hypot(s.x - h.x, s.z - h.z) > s.r + h.r), `${h.id}: in a place`);
    const boxes = h.houses.map((q) => ({ x: spot(h, q)[0], z: spot(h, q)[1], w: SHAPES[q.shape].w, d: SHAPES[q.shape].d, yaw: h.yaw + (q.yaw ?? 0) }));
    boxes.forEach((b, i) => {
      const name = `${h.id} ${h.houses[i].shape}`;
      let [lo, hi] = [Infinity, -Infinity];
      for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.25) {
        const y = l.height(b.x + (u * b.w * Math.cos(b.yaw) + v * b.d * Math.sin(b.yaw)) / 2, b.z + (-u * b.w * Math.sin(b.yaw) + v * b.d * Math.cos(b.yaw)) / 2);
        [lo, hi] = [Math.min(lo, y), Math.max(hi, y)];
      }
      ok(hi - lo < 0.5, `${name}: the ground rises ${(hi - lo).toFixed(2)} m`);
      ok(boxes.every((c, j) => j === i || !over(b, c)), `${name}: in the next house`);
      const in2 = plan.solids.filter((c) => c.of !== h.id && over(b, { ...c, yaw: c.yaw ?? 0 }));
      eq(in2.length, 0, `${name}: on something`);
      ok(l.roads.every((r) => r.points.every(([x, z]) => Math.hypot(x - b.x, z - b.z) > 8)), `${name}: on a road`);
    });
    // what is in the yard stands clear of the houses too
    for (const c of (h.cars ?? []).map(([, x, z, t]) => [x, z, 1.9, 4.6, t]).concat((h.woods ?? []).map(([x, z, t, n = 11]) => [x, z, n * 0.175 + 0.6, 0.95, t]))) {
      const [x, z] = spot(h, { x: c[0], z: c[1] });
      const hit = boxes.findIndex((b) => over(b, { x, z, w: c[2], d: c[3], yaw: h.yaw + c[4] }));
      eq(hit, -1, `${h.id}: a car or a stack in house ${hit}`);
    }
  }
});

test('rooms: most you can enter are sound and lived in, a few laid waste', () => {
  const mine = DOORS.filter((q) => town.some((h) => q.id.startsWith(`${h.id}-`)));
  ok(mine.length >= 5, `${mine.length} doors in the town`);
  const homes = DOORS.filter((q) => !['redline', 'priest'].includes(q.inside));
  const sound = homes.filter((q) => !INSIDES[q.inside].ravaged).length / homes.length;
  ok(sound >= 0.75 && sound < 1, `${sound.toFixed(2)} of ${homes.length}`);
});

test('camp: you can walk into the crooked cabin through its open door, and not through its walls', async () => {
  const l = await valley();
  const camp = SITES.find((s) => s.id === 'camp');
  const walls = siteSolids().filter((b) => Math.hypot(b.x - camp.x, b.z - camp.z) < 40);
  const [cx, cz, t] = OPENED;
  const at = (a, b) => siteToWorld(camp, cx + a * Math.cos(t) + b * Math.sin(t), cz - a * Math.sin(t) + b * Math.cos(t));
  const hit = ([x, z], rad) => walls.some((b) => {
    const [dx, dz, c, s] = [x - b.x, z - b.z, Math.cos(b.yaw), Math.sin(b.yaw)];
    return Math.abs(dx * c - dz * s) < b.w / 2 + rad && Math.abs(dx * s + dz * c) < b.d / 2 + rad;
  });
  for (let z = 4; z > 0.4; z -= 0.1) ok(!hit(at(1.1, z), 0.4), `shut at ${z.toFixed(1)}`);
  for (const [a, b] of [[0, 2.1], [0, -2.1], [-2.6, 0], [2.6, 0]]) ok(hit(at(a, b), 0), `no wall at ${a}, ${b}`);
  ok(!DOORS.some((q) => q.name === 'the crooked cabin'), 'it still has a door into another room');
  ok(l.height(...at(0, 0)) > -Infinity);
});

test('groups: cabins stand with others, with fences, ways and wood; the row has a bigger one; the radio station has three and a mast', () => {
  const groups = HOMES.filter((h) => h.houses);
  for (const h of groups) ok(h.houses.length >= 2 && h.fences.length && h.paths.length && h.woods.length, h.id);
  const radio = HOMES.find((h) => h.id === 'halfway');
  ok(radio.houses.length === 3 && radio.aerials.length && radio.paths.every((p) => p[0] === 'logs'), 'the radio station');
  ok(HALL.w * HALL.d > 2 * 4.4 * 3.9, 'the hall is no bigger');
});

test('radio station: a big modern building with a glazed loft, a dish on its roof and a tall mast held by wires', () => {
  const h = HOMES.find((q) => q.id === 'halfway');
  const main = h.houses.find((q) => q.shape === 'signal');
  ok(main && SHAPES.signal.w * SHAPES.signal.d > 2.5 * PLANS.cabin.w * PLANS.cabin.d, 'no bigger than a cabin');
  const made = makeThing(THREE, { it: { id: 'try', x: 0, z: 0, yaw: 0, r: 12 }, n: 1, build: (f) => SHAPES.signal.build(f, { ...main, x: 0, z: 0, yaw: 0 }, () => 0) });
  let top = 0;
  for (const p of made.parts) for (let i = 1; i < p.position.length; i += 3) top = Math.max(top, p.position[i]);
  ok(top > 7, `${top.toFixed(1)} m high`);
  const tris = made.parts.reduce((n, p) => n + p.index.length / 3, 0);
  ok(tris > 9000 && tris < 90000, `${tris} triangles`);
  ok(h.aerials[0][2] >= 22, 'the mast');
  const R = INSIDES[main.inside];
  ok(R.w * R.d > 48 && R.kind !== 'log' && R.things.some(([w]) => w === 'console'), 'its room');
});

test('blackmore: a ruin is open to walk into, a sound house is not', async () => {
  const l = await valley();
  const plan = planScenery(l);
  const inWall = (x, z, h) => plan.solids.some((b) => {
    if (b.of !== h.id) return false;
    const [dx, dz, c, s] = [x - b.x, z - b.z, Math.cos(b.yaw), Math.sin(b.yaw)];
    return Math.abs(dx * c - dz * s) < b.w / 2 && Math.abs(dx * s + dz * c) < b.d / 2;
  });
  for (const q of houses) eq(inWall(...q.at, q.of), !/ruin|burnt/.test(q.state), `${q.of.id} ${q.shape} ${q.state}`);
});

test('blackmore: every kind of house is whole, its lights burn only at night, and nothing hangs in the air', () => {
  for (const shape of Object.keys(SHAPES).filter((q) => q !== 'lone')) for (const state of ['sound', 'ruin']) {
    const it = { id: 'try', x: 0, z: 0, yaw: 0, r: 12 };
    const made = makeThing(THREE, { it, n: 1, build: (f) => SHAPES[shape].build(f, { shape, state, x: 0, z: 0, yaw: 0, lights: true }) });
    const tris = made.parts.reduce((n, p) => n + p.index.length / 3, 0);
    ok(tris > 3000 && tris < (shape === 'signal' ? 90000 : 60000), `${shape} ${state}: ${tris} triangles`);
    for (const p of made.parts) for (const v of p.position) if (!Number.isFinite(v)) return ok(false, `${shape} ${state}: ${p.kind}`);
    const lit = made.parts.filter((p) => /^glow:(window|sodium|porch)$/.test(p.kind));
    // the radio station runs by itself
    if (shape !== 'signal') eq(lit.length, 0, `${shape} ${state}: lit with nobody in`);
    if (state === 'sound' && !/shed|signal|kura/.test(shape)) ok(made.parts.some((p) => /^glow:fairy/.test(p.kind)), `${shape}: no lights`);
  }
});

test('flags: none is left anywhere', async () => {
  const l = await valley();
  const at = things(l).filter((t) => t.build && ['gate', 'camp', 'chapel', 'lab', 'stacks', ...town.map((h) => h.id)].includes(t.it.id)).filter((t) => makeThing(THREE, t, l.height).marks.some((m) => m.name === 'flag'));
  eq(at.map((t) => t.it.id).join(), '');
});

// the area of what stands in a wall, facing out and facing in, in m²
function faced(parts, [ax, az], off) {
  const sum = [0, 0];
  const [p, q, r] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const { kind, position, index } of parts) {
    if (!['wood', 'dark', 'hull', 'plaster', 'char'].includes(kind)) continue;
    for (let t = 0; t < index.length; t += 3) {
      [p, q, r].forEach((v, k) => v.fromArray(position, index[t + k] * 3));
      if ([p, q, r].some((v) => v.y < 0.2 || Math.abs(v.x * ax + v.z * az - off - 0.02) > 0.04)) continue;
      const n = q.sub(p).cross(r.sub(p));
      const out = n.x * ax + n.z * az;
      if (Math.abs(out) > 0.8 * n.length()) sum[out > 0 ? 0 : 1] += n.length() / 2;
    }
  }
  return sum;
}
// a thing's parts as meshes a look can hit from either side
const solidOf = (parts) => parts.filter((p) => p.layer === 'main' && !p.kind.startsWith('glow:')).map((p) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
  g.setIndex(new THREE.BufferAttribute(p.index, 1));
  return Object.assign(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), { name: p.kind });
});

test('ruins: the boards show from inside too', () => {
  // only shapes that stand ruined somewhere, and any that never stands at all
  const only = (shape) => { const all = HOMES.flatMap((h) => h.houses ?? []).filter((q) => q.shape === shape); return all.length > 0 && all.every((q) => q.state === 'sound'); };
  for (const shape of Object.keys(SHAPES).filter((q) => !['lone', 'cabin', 'signal'].includes(q) && !(q === 'kura' && only(q)))) for (const state of ['ruin', 'burnt']) {
    const { w, d, build } = SHAPES[shape];
    // three of them, for one alone may have lost nearly all of a wall
    const parts = [1, 2, 3].flatMap((n) => makeThing(THREE, { it: { id: 'try', x: 0, z: 0, yaw: 0, r: 12 }, n, build: (f) => build(f, { shape, state, x: 0, z: 0, yaw: 0 }) }).parts);
    for (const [a, off] of [[[0, 1], d / 2], [[0, -1], d / 2], [[1, 0], w / 2], [[-1, 0], w / 2]]) {
      const [out, back] = faced(parts, a, off);
      // a shop's front is nearly all window
      ok(out > 0.5 && back > 0.6 * out, `${shape} ${state} ${a}: ${out.toFixed(1)} out, ${back.toFixed(1)} in`);
    }
  }
});

test('ruins: a broken cabin has a hung door or an open doorway, never a black one', () => {
  const { d, build } = SHAPES.cabin;
  let hung = 0;
  for (let n = 1; n <= 12; n++) {
    const { parts } = makeThing(THREE, { it: { id: 'try', x: 0, z: 0, yaw: 0, r: 12 }, n, build: (f) => build(f, { shape: 'cabin', state: 'ruin', x: 0, z: 0, yaw: 0 }) });
    ok(!parts.some((p) => /^glow:(dark|dead)/.test(p.kind)), 'a black sheet');
    const ray = new THREE.Raycaster(new THREE.Vector3(0.9, 1.25, d / 2 + 1), new THREE.Vector3(0, 0, -1), 0, 1.25);
    hung += ray.intersectObjects(solidOf(parts)).length > 0;
  }
  ok(hung >= 3 && hung <= 9, `${hung} of 12 with a door`);
});

test('ruins: you can walk in where a cabin has lost its door, and the town has no name board', async () => {
  const l = await valley();
  const plan = planScenery(l);
  const camp = SITES.find((s) => s.id === 'camp');
  const across = SITES.find((s) => s.id === 'row');
  const cabins = [
    ...HOMES.flatMap((h) => (h.houses ?? []).filter((q) => q.shape === 'cabin' && q.state === 'ruin').map((q) => { const [x, z] = spot(h, q); return { x, z, yaw: h.yaw + (q.yaw ?? 0), left: q.left, d: 4.2 }; })),
    ...[[camp, FALLEN.camp, 4.2], [across, FALLEN.row, 3.9]].map(([s, [a, b, t, left], d]) => { const [x, z] = siteToWorld(s, a, b); return { x, z, yaw: s.yaw + t, left, d }; }),
  ];
  const walls = [...siteSolids(), ...plan.solids];
  const hit = (x, z, rad) => walls.some((b) => {
    const [dx, dz, c, s] = [x - b.x, z - b.z, Math.cos(b.yaw), Math.sin(b.yaw)];
    return Math.abs(dx * c - dz * s) < b.w / 2 + rad && Math.abs(dx * s + dz * c) < b.d / 2 + rad;
  });
  for (const q of cabins) {
    const shut = [q.d / 2 + 0.6, q.d / 2, 0.8].some((v) => hit(q.x + 1.1 * Math.cos(q.yaw) + v * Math.sin(q.yaw), q.z - 1.1 * Math.sin(q.yaw) + v * Math.cos(q.yaw), 0.35));
    eq(shut, q.left === 'hung', `the ${q.left} one at ${q.x.toFixed()}, ${q.z.toFixed()}`);
  }
  eq(cabins.filter((q) => q.left === 'hung').length, 2, 'doors still hung');
  ok(cabins.length === 4 && !plan.items.some((q) => q.id === 'town-sign'), 'a name board');
});

test('roofs: from below you never see the back of the snow at the edge', () => {
  for (const [shape, state] of [['cottage', 'sound'], ['tall', 'worn'], ['cabin', 'sound'], ['shed', 'sound']]) {
    const { w, d, build } = SHAPES[shape];
    const { parts } = makeThing(THREE, { it: { id: 'try', x: 0, z: 0, yaw: 0, r: 12 }, n: 1, build: (f) => build(f, { shape, state, x: 0, z: 0, yaw: 0 }) });
    const meshes = solidOf(parts);
    const ray = new THREE.Raycaster();
    const bad = [];
    let n = 0;
    for (let q = 0.1; q < 1.15; q += 0.07) for (let k = -0.45; k <= 0.451; k += 0.15) for (const [x, z] of [[k * w, d / 2 + q], [k * w, -d / 2 - q], [w / 2 + q, k * d], [-w / 2 - q, k * d]]) {
      ray.set(new THREE.Vector3(x + 0.013, 1.2, z + 0.017), new THREE.Vector3(0, 1, 0));
      const [hit] = ray.intersectObjects(meshes);
      if (!hit || hit.distance < 0.15 || !/snow|blanket/.test(hit.object.name)) continue;
      n++;
      if (hit.face.normal.y > 0) bad.push(`${hit.object.name} ${x.toFixed(1)},${hit.point.y.toFixed(1)},${z.toFixed(1)}`);
    }
    eq(bad.length, 0, `${shape}: ${bad.length} of ${n}: ${bad.slice(0, 4).join(' ')}`);
  }
});

test('houses: the camp cabin that stands open is whole, with no snow in it', async () => {
  const { openCabin } = await import('../../src/world/houses.js');
  const f = createForge(tiny, 7, { drape: true });
  openCabin(f, 0, 0, 0);
  const inside = [];
  const over = new Set();
  for (const { kind, position: p } of pack(f).parts) for (let i = 0; i < p.length; i += 3) {
    const [x, y, z] = [p[i], p[i + 1], p[i + 2]];
    if (/snow|blanket/.test(kind) && Math.abs(x) < 2.4 && Math.abs(z) < 1.9 && y < 2.4) inside.push(`${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`);
    if (/snow|blanket/.test(kind) && y > 2.5) over.add(`${Math.round(x / 0.6)},${Math.round(z / 0.6)}`);
  }
  eq(inside.length, 0, `snow at ${inside.slice(0, 5).join(' ')}`);
  const bare = [];
  for (let x = -4; x <= 4; x++) for (let z = -3; z <= 3; z++) if (!over.has(`${x},${z}`)) bare.push(`${x},${z}`);
  ok(bare.length < 3, `roof bare at ${bare.join(' ')}`);
});

test('houses: snow on a fence follows its top down a slope', async () => {
  const { fence } = await import('../../src/world/street.js');
  for (const [style, under] of [['board', /dark|wood/], ['iron', /stone/]]) for (const [k, turn] of [[0.3, 0], [-0.22, 2.1]]) {
    const f = createForge(tiny, 7, { drape: style === 'board' });
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    fence(f, [[-4 * c, -4 * s], [4 * c, 4 * s]], style, 'normal', (x, z) => k * (x * c + z * s));
    const { parts } = pack(f);
    // the top of what is solid, and the snow over it, every 20 cm along
    const tops = {};
    const snow = {};
    for (const { kind, position: p } of parts) for (let i = 0; i < p.length; i += 3) {
      const at = Math.round((p[i] * c + p[i + 2] * s) / 0.2);
      if (Math.abs(at) > 18) continue;
      const to = /snow|blanket/.test(kind) ? snow : under.test(kind) ? tops : null;
      if (!to) continue;
      to[at] = Math.max(to[at] ?? -9, p[i + 1] - k * at * 0.2);
    }
    // the caps on the iron posts are left out
    const off = Object.keys(snow).filter((at) => tops[at] > -9).map((at) => snow[at] - Math.max(tops[at], tops[at - 1] ?? -9, tops[+at + 1] ?? -9)).filter((v) => v < 1);
    ok(off.length > 6, `${style}: no snow`);
    ok(off.every((v) => v < 0.12), `${style} ${k}: ${off.map((v) => (100 * v).toFixed(0)).join(' ')} cm`);
  }
});

test('houses: snow on a board fence lies no deeper than its cap is wide', async () => {
  const { fence } = await import('../../src/world/street.js');
  for (const state of ['normal', 'snowed', 'crooked']) {
    const f = createForge(tiny, 7, { drape: true });
    fence(f, [[-4, 0], [4, 0]], 'board', state);
    let top = 0;
    for (const { kind, position: p } of pack(f).parts) if (/snow|blanket/.test(kind)) for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i] - 1.337);
    ok(top < 0.09, `${state}: ${(100 * top).toFixed(0)} cm`);
  }
});
