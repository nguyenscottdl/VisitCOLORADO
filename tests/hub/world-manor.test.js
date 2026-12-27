// Checks the way up to the manor: the rock round Shelter 12, its gate, the tunnel, the lift, the house and its grounds

import { test, ok, eq } from './run.js';
import * as THREE from 'three';
import { createForge } from '../../src/world/forge.js';
import { loadLand } from '../../src/world/land.js';
import { SITES } from '../../src/world/sites.js';

let kept = null;
const land = () => (kept ??= loadLand('/Assets/World/land/'));
const GATE = SITES.find((s) => s.id === 'gate');
// what a straight look at the gate from outside meets first at (x, y)
const hits = (f, z) => {
  const ray = new THREE.Raycaster();
  const all = f.build().map(({ kind, geometry }) => [kind, new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))]);
  return (x, y) => {
    ray.set(new THREE.Vector3(x, y, z + 1.6), new THREE.Vector3(0, 0, -1));
    let best = null;
    for (const [kind, mesh] of all) for (const h of ray.intersectObject(mesh)) if (!best || h.distance < best.d) best = { d: h.distance, kind };
    return best && best.d < 4 ? best.kind : null;
  };
};

test('gate: the small door is on the same side of the great one from inside', async () => {
  const { WICKET } = await import('../../src/world/oldgate.js');
  const { tunnel } = await import('../../src/world/manortunnel.js');
  const { TUNNEL } = await import('../../src/world/manorplan.js');
  const { createForge } = await import('../../src/world/forge.js');
  const { pack } = await import('../../src/world/make.js');
  const T3 = await import('three');
  const f = createForge(T3, 5, { dry: true });
  tunnel(f);
  // its brass ring
  const xs = pack(f).parts.filter((p) => p.kind === 'brass').flatMap((p) => Array.from({ length: p.position.length / 3 }, (_, i) => p.position.slice(3 * i, 3 * i + 3)).filter((q) => q[2] > 0.3).map((q) => q[0]));
  const mid = xs.reduce((a, b) => a + b, 0) / xs.length;
  ok(xs.length && Math.abs(mid - TUNNEL.x - WICKET.x) < 0.6, `${(mid - TUNNEL.x).toFixed(2)} from the middle, ${WICKET.x} outside`);
});

test('gate: the rock behind it and to its right runs on into the mountain', async () => {
  const L = await land();
  const h = (x, z) => L.height(GATE.x + x, GATE.z + z) - L.height(GATE.x, GATE.z);
  const map = [-20, -30, -40, -50, -60, -70, -80].map((z) => [-60, -45, -30, -15, 0, 15, 30, 40, 50, 60, 70, 80].map((x) => h(x, z).toFixed(0)).join(' ')).join(' | ');
  for (let x = -18; x <= 70; x += 4) {
    for (let z = -24; z >= -90; z -= 3) {
      const y = h(x, z);
      ok(y > 9, `(${x}, ${z}) lies at ${y.toFixed(1)}: ${map}`);
    }
  }
  for (let x = 30; x <= 84; x += 3) ok(h(x, -24) > 9, `right (${x}, -24) lies at ${h(x, -24).toFixed(1)}: ${map}`);
});

const built = async (build) => {
  const f = createForge(THREE, 5);
  build(f);
  return f;
};

test('gate: huge leaves of oak and steel over 9 m tall, with one small sound door shut in them', async () => {
  const { manorGate, ARCH, WICKET } = await import('../../src/world/oldgate.js');
  const f = await built((g) => manorGate(g));
  ok(ARCH.w >= 9 && ARCH.h >= 9, `${ARCH.w} × ${ARCH.h} m`);
  const met = hits(f, ARCH.z);
  const kinds = new Set();
  let holes = 0;
  for (let x = -ARCH.w / 2 + 0.4; x < ARCH.w / 2 - 0.3; x += 0.35)
    for (let y = 0.3; y < ARCH.h * 0.55; y += 0.35) {
      const q = met(x, y);
      if (!q) holes++;
      else kinds.add(q);
    }
  ok(!holes, `${holes} holes in the leaves`);
  ok(['leafwood', 'steel', 'iron'].filter((k) => kinds.has(k)).length >= 2, `made of ${[...kinds]}`);
  const seen = [];
  for (let a = -0.5; a <= 0.5; a += 0.1) for (let b = 0.1; b <= 2.1; b += 0.1) seen.push(met(WICKET.x + a, WICKET.y + b));
  ok(seen.every((k) => k && k !== 'void'), `gaps in the small door: ${seen.filter((k) => !k || k === 'void').length} of ${seen.length}`);
  ok(seen.filter((k) => k === 'leafwood').length > seen.length / 2, 'its boards');
  // no light between the leaves and the arch, nor round the small door
  const { gatehouse } = await import('../../src/world/oldgate.js');
  const whole = hits(await built((g) => gatehouse(g)), ARCH.z + 1.8);
  const through = [];
  for (let y = 0.3; y < 9; y += 0.21) for (const k of [-1, 1]) for (let x = ARCH.w / 2 - 0.5; x < ARCH.w / 2 + 0.08; x += 0.03) if (!whole(k * x, y)) through.push([(k * x).toFixed(2), y.toFixed(1)]);
  for (let y = 0.1; y < 2.8; y += 0.07) for (let x = 1.7; x < 3.6; x += 0.03) if (!whole(x, y)) through.push([x.toFixed(2), y.toFixed(1)]);
  eq(through.slice(0, 4).join(' '), '', `${through.length} gaps`);
});

test('gate: no lift there now, and a name of its own', async () => {
  const { SHAFTS } = await import('../../src/world/sites.js');
  const { ENDS } = await import('../../src/terminal/mine.js');
  const { gate } = await import('../../src/world/relics.js');
  eq(SHAFTS.map((s) => s.site).join(), 'tarn,lab,stacks');
  const f = await built((g) => gate(g, () => 0));
  ok(!f.marks.some((m) => m.name === 'to-mine'), 'a sign to the mine');
  eq(GATE.name, 'the Raven Gate');
  ok(/stable/.test(ENDS.gate), ENDS.gate);
});

test('manor grounds: furnished as for a whole court, no bare ground, every way clear', async () => {
  const G = await import('../../src/world/gardenplan.js');
  const { gardens, stable } = await import('../../src/world/manorgardens.js');
  const { houseSolids, furnitureOf } = await import('../../src/world/manorplan.js');
  const f = createForge(THREE, 5, { dry: true });
  gardens(f);
  stable(f);
  const { pack } = await import('../../src/world/make.js');
  const made = pack(f);
  const solids = furnitureOf(made.marks);
  ok(G.DECOR.length > 180, `${G.DECOR.length} things`);
  ok(G.DECOR.filter((q) => q.of === 'guest').length >= 40, 'a crowd of stone guests');
  ok(new Set(G.DECOR.map((q) => q.of)).size >= 24, `${new Set(G.DECOR.map((q) => q.of)).size} kinds of thing`);
  // no open spot far from anything
  const walls = [...houseSolids(), ...G.gardenSolids()];
  const things = [...G.DECOR, ...G.TREES, ...G.GRAVES, ...G.LAMPS.map(([x, z]) => ({ x, z })), ...G.BEDS, ...G.ROSES, G.COURT, G.TOMB, G.GREENHOUSE, G.PALMS, G.BYRE, ...G.GAZEBOS.map(([x, z]) => ({ x, z }))];
  const bare = [];
  for (let x = -114; x <= 114; x += 3) for (let z = -88; z <= 136; z += 3) {
    if (Math.abs(x) < 68 && z > -42 && z < 29 && !(Math.abs(x) > 12 && Math.abs(x) < 29 && z < -13)) continue;
    if (Math.abs(x) < 45 && (z < -51 || z > 118)) continue;
    if (Math.hypot(x - G.COURT.x, z - G.COURT.z) < G.COURT.r) continue;
    if ([G.PALMS, G.BYRE, G.GREENHOUSE, G.STABLE, G.COACHES].some((q) => Math.abs(x - q.x) < q.w / 2 && Math.abs(z - q.z) < q.d / 2)) continue;
    if (walls.some((s) => Math.abs(x - s.x) < s.w / 2 + 1 && Math.abs(z - s.z) < s.d / 2 + 1)) continue;
    const d = Math.min(...things.map((q) => Math.hypot(q.x - x, q.z - z)));
    if (d > 9.5) bare.push(`${x},${z}`);
  }
  ok(!bare.length, `${bare.length} bare spots: ${bare.slice(0, 12).join(' ')}`);
  // the middle of every way is free
  const shut = [];
  for (const [x0, z0, x1, z1] of G.WAYS) for (let n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5), i = 0; i <= n; i++) {
    const [x, z] = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n];
    for (const s of solids) { const [dx, dz, c, q] = [x - s.x, z - s.z, Math.cos(s.yaw), Math.sin(s.yaw)]; if (Math.abs(dx * c - dz * q) < s.w / 2 + 0.3 && Math.abs(dx * q + dz * c) < s.d / 2 + 0.3) shut.push(`${x.toFixed(0)},${z.toFixed(0)}`); }
  }
  ok(!shut.length, `${shut.length} spots shut: ${[...new Set(shut)].slice(0, 10).join(' ')}`);
  const tris = made.parts.reduce((n, p) => n + p.index.length / 3, 0);
  ok(tris < 520000, `${Math.round(tris / 1000)}k triangles`);
});

test('manor grounds: the stable has a shaft its cage fits down, and an open way to it', async () => {
  const { STABLE } = await import('../../src/world/gardenplan.js');
  const { stable, land } = await import('../../src/world/manorgardens.js').then(async (m) => ({ ...m, land: (await import('../../src/world/manorgrounds.js')).land }));
  const f = createForge(THREE, 5, { dry: true });
  stable(f);
  const all = f.build().filter(({ kind }) => !/^glow/.test(kind)).map(({ kind, geometry }) => Object.assign(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), { name: kind }));
  const ray = new THREE.Raycaster();
  const cast = (p, d, far = 40) => { ray.set(new THREE.Vector3(...p), new THREE.Vector3(...d).normalize()); ray.far = far; return ray.intersectObjects(all)[0]; };
  const { x, z, yaw } = STABLE.lift;
  const at = (a, b) => [x + a * Math.cos(yaw) + b * Math.sin(yaw), z - a * Math.sin(yaw) + b * Math.cos(yaw)];
  for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const [px, pz] = at(a, b);
    const down = cast([px, 1.4, pz], [0, -1, 0]);
    ok(!down || down.distance > 6, `down at ${a},${b}: ${down?.distance.toFixed(2)} ${down?.object.name}`);
    const up = cast([px * 0.98 + x * 0.02, 0.5, pz * 0.98 + z * 0.02], [0, 1, 0]);
    ok(!up || up.distance > 2.2, `up at ${a},${b}: ${up?.distance.toFixed(2)} ${up?.object.name}`);
  }
  // round the shaft below the floor it is closed
  let out = 0;
  for (const y of [-1.2, -2.6]) for (let i = 0; i < 24; i++) if (!cast([x, y, z], [Math.sin(i / 3.8), 0, Math.cos(i / 3.8)], 4)) out++;
  eq(out, 0, 'ways out of the shaft');
  // from its door to the cage
  for (const u of [-0.5, 0, 0.5]) for (const y of [0.4, 1.1, 1.7]) {
    const [px, pz] = [STABLE.x + u, STABLE.z - STABLE.d / 2 - 2];
    const h = cast([px, y, pz], [x + u - px, 0, z - 1.4 - pz], Math.hypot(x + u - px, z - 1.4 - pz));
    ok(!h, `the way in at ${u}, ${y}: ${h?.object.name}`);
  }
});

test('gate: torches, no flag, and not a word written on it', async () => {
  const { gate } = await import('../../src/world/relics.js');
  const f = await built((g) => gate(g, () => 0));
  const n = (name) => f.marks.filter((m) => m.name === name).length;
  ok(n('fire') >= 4, `${n('fire')} torches`);
  eq(n('flag'), 0, 'flags hung on it');
  ok(!n('decal') && !f.marks.some((m) => m.text), 'something is written there');
  const places = await (await fetch('/src/world/places.js')).text();
  ok(!/SHELTER 12/.test(places) && !/decal\('gate'/.test(places), 'the old lettering is still painted');
});

const ASKED = { throne: 1, banquet: 3, dining: 4, ballroom: 2, audience: 5, reception: 8, meeting: 4, council: 2, ceremony: 3, music: 4, theatre: 1, gallery: 4, trophy: 3 };
test('manor: every room asked for, each apart from the rest, all reached through doors', async () => {
  const { ROOMS, HALLS, DOORS, WINDOWS } = await import('../../src/world/manorplan.js');
  const n = {};
  for (const q of HALLS) n[q.kind] = (n[q.kind] ?? 0) + 1;
  for (const [kind, k] of Object.entries(ASKED)) ok(n[kind] === k, `${kind}: ${n[kind]} of ${k}`);
  ROOMS.forEach((p, i) => ROOMS.slice(i + 1).forEach((q) => {
    const over = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 0.01;
    ok(!(over(p.x0, p.x1, q.x0, q.x1) && over(p.z0, p.z1, q.z0, q.z1) && over(p.y, p.y + p.high, q.y, q.y + q.high)), `${p.id} runs into ${q.id}`);
  }));
  const seen = new Set(['hall1']);
  for (let more = true; more; ) {
    more = false;
    for (const d of DOORS) if (!d.look && seen.has(d.a) !== seen.has(d.b)) (seen.add(d.a), seen.add(d.b), (more = true));
  }
  ok(seen.size === ROOMS.length, `cut off: ${ROOMS.filter((q) => !seen.has(q.id)).map((q) => q.id)}`);
  const open = WINDOWS.filter((w) => w.open).length;
  ok(open >= 12 && open < WINDOWS.length / 3, `${open} of ${WINDOWS.length} windows open`);
  for (const q of HALLS) ok(WINDOWS.some((w) => w.room === q.id) || q.kind === 'gallery' || q.kind === 'theatre', `${q.id} has no window`);
});

test('manor: you can walk from the front door into every room on all three floors', async () => {
  const { ROOMS, HALLS, DOORS, FLOORS, FRONT, houseSolids, floorUnder } = await import('../../src/world/manorplan.js');
  const solids = houseSolids();
  const STEP = 0.5;
  const free = (x, z, y) => !solids.some((b) => Math.abs(x - b.x) < b.w / 2 + 0.3 && Math.abs(z - b.z) < b.d / 2 + 0.3 && y >= b.lo && y < b.hi);
  const seen = new Set();
  const todo = [[0, FRONT.z + 2, 0.6]];
  const been = new Set();
  while (todo.length) {
    const [x, z, y] = todo.pop();
    const key = `${Math.round(x / STEP)},${Math.round(z / STEP)},${Math.round(y)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const q of ROOMS) if (x > q.x0 + 1 && x < q.x1 - 1 && z > q.z0 + 1 && z < q.z1 - 1 && Math.abs(y - q.y) < 0.2) been.add(q.id);
    for (const [a, b] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      const h = floorUnder(x + a, z + b, y);
      if (h !== null && Math.abs(h - y) < 0.75 && free(x + a, z + b, h) && free(x + a / 2, z + b / 2, h)) todo.push([x + a, z + b, h]);
    }
  }
  const lost = HALLS.filter((q) => !been.has(q.id)).map((q) => q.id);
  ok(!lost.length, `never reached: ${lost.join(' ')} (${seen.size} steps, ${DOORS.length} doors, floors ${FLOORS})`);
});

test('tunnel: closed all round, with no gap to look out through', async () => {
  const { tunnel, tower } = await import('../../src/world/manortunnel.js');
  const { TUNNEL, FOOT } = await import('../../src/world/manorplan.js');
  const f = createForge(THREE, 5, { dry: true });
  tunnel(f);
  tower(f);
  const all = f.build().filter(({ kind }) => !kind.startsWith('glow')).map(({ geometry }) => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
  const ray = new THREE.Raycaster();
  const gaps = [];
  let n = 0;
  for (const [x, z] of [[0, -1], [1.6, -30], [-1.6, -60], [0, -88], [2.2, -93], [-2.2, -94.5]]) for (let i = 0; i < 340; i++) {
    // even directions over the whole ball
    const y = 1 - (2 * i + 1) / 340;
    const a = i * 2.39996;
    const d = new THREE.Vector3(Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a));
    ray.set(new THREE.Vector3(TUNNEL.x + x, 1.1, z), d);
    n++;
    let best = null;
    for (const h of ray.intersectObjects(all)) if (!best || h.distance < best.distance) best = h;
    if (!best || best.distance > 110) gaps.push(`from ${x},${z} to ${d.toArray().map((v) => v.toFixed(2))}`);
    else if (Math.abs(best.point.x - TUNNEL.x) > 3.9 || (best.point.z < FOOT.z + 1.4 && Math.abs(best.point.x - TUNNEL.x) > 1.95)) gaps.push(`from ${x},${z} out to ${best.point.toArray().map((v) => v.toFixed(1))}`);
  }
  ok(!gaps.length, `${gaps.length} of ${n}: ${gaps.slice(0, 6).join('; ')}`);
});

test('cellar: closed all round, dark, its way clear from the stair to the desk', async () => {
  const { cellar } = await import('../../src/world/manorcellar.js');
  const { CELLAR, DESK, cellarFloor, cellarSolids, furnitureOf } = await import('../../src/world/manorplan.js');
  const f = createForge(THREE, 9, { dry: true });
  cellar(f);
  const built = f.build();
  const all = built.filter(({ kind }) => !kind.startsWith('glow')).map(({ geometry }) => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
  const ray = new THREE.Raycaster();
  const gaps = [];
  for (const [x, z] of [[0, 19.6], [0.5, 14], [0, 9.4], [-6, 5], [6.4, -2], [-7, -8.6], [0, 4]]) for (let i = 0; i < 300; i++) {
    const y = 1 - (2 * i + 1) / 300;
    const a = i * 2.39996;
    const d = new THREE.Vector3(Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a));
    ray.set(new THREE.Vector3(CELLAR.x + x, cellarFloor(CELLAR.x + x, z) + 1.1, z), d);
    let best = null;
    for (const h of ray.intersectObjects(all)) if (!best || h.distance < best.distance) best = h;
    if (!best || best.distance > 34) gaps.push(`from ${x},${z} to ${d.toArray().map((v) => v.toFixed(2))}`);
  }
  ok(!gaps.length, `${gaps.length}: ${gaps.slice(0, 5).join('; ')}`);
  const lamps = f.marks.filter((m) => m.name === 'lamp' && m.power > 0);
  ok(lamps.length > 9 && lamps.every((m) => m.power <= 0.8 && m.reach <= 7), `${lamps.length} small lamps`);
  ok(built.some(({ kind }) => /^glow:rack/.test(kind)) && built.some(({ kind }) => /^glow:screen/.test(kind)), 'machines and screens');
  const things = [...cellarSolids(), ...furnitureOf(f.marks.map((m) => ({ ...m, at: [...m.matrix.elements] })))];
  const free = (x, z) => !things.some((b) => { const [c, s] = [Math.cos(b.yaw ?? 0), Math.sin(b.yaw ?? 0)]; const [dx, dz] = [x - b.x, z - b.z]; return Math.abs(dx * c - dz * s) < b.w / 2 + 0.3 && Math.abs(dx * s + dz * c) < b.d / 2 + 0.3; });
  const [seen, todo] = [new Set(), [[CELLAR.x, 20]]];
  while (todo.length) {
    const [x, z] = todo.pop();
    const k = `${x.toFixed(1)},${z.toFixed(1)}`;
    if (seen.has(k) || !free(x, z) || Math.abs(x - CELLAR.x) > 12 || z < -14 || z > 22) continue;
    seen.add(k);
    for (const [a, b] of [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) todo.push([+(x + a).toFixed(1), +(z + b).toFixed(1)]);
  }
  ok([...seen].some((k) => { const [x, z] = k.split(',').map(Number); return Math.hypot(x - DESK.x, z - DESK.z) < 1.3; }), 'to the desk');
  ok(seen.size * 0.04 > 90 && ![...seen].some((k) => +k.split(',')[1] < CELLAR.z0), `${Math.round(seen.size * 0.04)} m² to walk`);
});

test('lodge: the lift comes out of a mountain, its door open and rock all round it', async () => {
  const { court, land } = await import('../../src/world/manorgrounds.js');
  const { gardenSolids } = await import('../../src/world/gardenplan.js');
  const f = createForge(THREE, 5, { dry: true });
  land(f);
  court(f);
  const all = f.build().filter(({ kind }) => !/glow|vine|rose|petal/.test(kind)).map(({ kind, geometry }) => Object.assign(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()), { name: kind }));
  const ray = new THREE.Raycaster();
  const first = (from, to) => { const d = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)); ray.set(new THREE.Vector3(...from), d.normalize()); return ray.intersectObjects(all)[0]; };
  const open = [];
  let rock = 0;
  for (const from of [[0, 1.1, 114], [-14, 1.1, 112], [14, 1.1, 112], [-3, 1.1, 96], [22, 1.1, 118]]) for (let x = -13; x <= 13; x += 1.3) for (let y = 0.6; y <= 13; y += 1.03) {
    const h = first(from, [x, y, 132]);
    if (!h || h.point.z > 139) open.push(`${from} to ${x.toFixed(0)},${y.toFixed(0)}`);
    else if (h.object.name === 'heath') rock++;
  }
  ok(!open.length, `${open.length} looks past it: ${open.slice(0, 5).join('; ')}`);
  ok(rock > 500, `${rock} looks at rock`);
  const h = first([0, 1.1, 118], [0, 1.4, 125.5]);
  ok(!h || h.point.z > 125.5, `the way in is shut by ${h?.object.name}`);
  // no way round or into the rock
  const solids = gardenSolids();
  for (const x of [-16, -10, -6, 6, 10, 16]) { const p = first([x, 1.1, 112], [x, 1.1, 140]); ok(solids.some((s) => Math.abs(x - s.x) < s.w / 2 && Math.abs(p.point.z + 0.4 - s.z) < s.d / 2), `you walk into the rock at ${x},${p.point.z.toFixed(1)}`); }
});

test('manor: a floor lies under every place you can stand', async () => {
  const { MANOR } = await import('../../src/world/manormake.js');
  const { floorUnder, houseSolids, furnitureOf, ROOMS } = await import('../../src/world/manorplan.js');
  const down = new THREE.Vector3(0, -1, 0);
  // the up-facing faces of the whole house, by squares of 1 m
  const cells = new Map();
  const [A, B, C, N] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  for (const [id, build] of Object.entries(MANOR)) {
    if (id !== 'house' && !ROOMS.some((q) => q.id === id)) continue;
    const f = createForge(THREE, 5, { dry: true });
    build(f);
    for (const { kind, geometry } of f.build()) {
      if (/glow|vine|cobweb|canvas|velvet/.test(kind)) continue;
      const p = geometry.attributes.position.array;
      const ix = geometry.index?.array;
      const n = ix ? ix.length : p.length / 3;
      for (let i = 0; i < n; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => 3 * (ix ? ix[i + k] : i + k));
        A.fromArray(p, a); B.fromArray(p, b); C.fromArray(p, c);
        N.subVectors(B, A).cross(C.clone().sub(A));
        if (N.y < 0.35 * N.length()) continue;
        if (Math.max(A.x, B.x, C.x) - Math.min(A.x, B.x, C.x) < 0.02) continue;
        const t = [A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z];
        for (let x = Math.floor(Math.min(A.x, B.x, C.x)); x <= Math.floor(Math.max(A.x, B.x, C.x)); x++) for (let z = Math.floor(Math.min(A.z, B.z, C.z)); z <= Math.floor(Math.max(A.z, B.z, C.z)); z++) {
          const key = x * 1000 + z;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(t);
        }
      }
    }
  }
  const ray = new THREE.Ray(new THREE.Vector3(), down);
  const hit = new THREE.Vector3();
  const holes = [];
  let n = 0;
  for (const q of ROOMS) for (let x = q.x0 + 0.61; x < q.x1 - 0.6; x += 0.47) for (let z = q.z0 + 0.61; z < q.z1 - 0.6; z += 0.47) {
    const y = floorUnder(x, z, q.y + 1.6);
    if (y === null || y < q.y - 0.2) continue;
    n++;
    ray.origin.set(x, y + 0.5, z);
    let best = -Infinity;
    for (const t of cells.get(Math.floor(x) * 1000 + Math.floor(z)) ?? []) {
      A.fromArray(t, 0); B.fromArray(t, 3); C.fromArray(t, 6);
      if (ray.intersectTriangle(A, B, C, true, hit) && hit.y > best) best = hit.y;
    }
    if (best < y - 0.16) holes.push(`${q.id} ${x.toFixed(1)},${z.toFixed(1)} floor ${y.toFixed(2)} seen ${best.toFixed(2)}`);
  }
  ok(n > 8000, `${n} places`);
  ok(!holes.length, `${holes.length} of ${n}: ${holes.slice(0, 12).join('; ')}`);
});

test('maze: no hedge can be seen into or through', async () => {
  const { hedges } = await import('../../src/world/manorgrounds.js');
  const { HEDGES, MAZE } = await import('../../src/world/gardenplan.js');
  const f = createForge(THREE, 5, { dry: true });
  hedges(f);
  // the faces near the maze, by squares of 4 m
  const geo = f.build().find(({ kind }) => kind === 'hedge').geometry;
  const [p, ix] = [geo.attributes.position.array, geo.index.array];
  const cells = new Map();
  const V = (i) => new THREE.Vector3(p[3 * i], p[3 * i + 1], p[3 * i + 2]);
  for (let i = 0; i < ix.length; i += 3) {
    const t = [V(ix[i]), V(ix[i + 1]), V(ix[i + 2])];
    if (t[0].z > -44 || Math.abs(t[0].x) > 50) continue;
    const seen = new Set(t.map((v) => `${Math.floor(v.x / 4)},${Math.floor(v.z / 4)}`));
    for (const c of seen) cells.set(c, [...(cells.get(c) ?? []), t]);
  }
  const inside = (x, z) => HEDGES.some((h) => Math.abs(x - (h.x0 + h.x1) / 2) < (Math.abs(h.x1 - h.x0) + h.w) / 2 + 0.25 && Math.abs(z - (h.z0 + h.z1) / 2) < (Math.abs(h.z1 - h.z0) + h.w) / 2 + 0.25);
  const ray = new THREE.Ray();
  const at = new THREE.Vector3();
  const holes = [];
  let n = 0;
  for (let i = 0; i < 260; i++) {
    const [x, z] = [-43 + 86 * ((i * 0.7548777) % 1), -87 + 34 * ((i * 0.5698403) % 1)];
    if (inside(x, z)) continue;
    for (let j = 0; j < 48; j++) {
      const a = ((j + (i % 7) / 7) / 48) * Math.PI * 2;
      ray.set(new THREE.Vector3(x, 1.1, z), new THREE.Vector3(Math.cos(a), 0.05, Math.sin(a)).normalize());
      n++;
      let best = null;
      const done = new Set();
      for (let l = 0; l < 40 && !best; l += 0.12) {
        const c = `${Math.floor((x + Math.cos(a) * l) / 4)},${Math.floor((z + Math.sin(a) * l) / 4)}`;
        if (done.has(c)) continue;
        done.add(c);
        for (const t of cells.get(c) ?? []) if (ray.intersectTriangle(...t, false, at)) {
          const d = at.distanceTo(ray.origin);
          if (!best || d < best.d) best = { d, back: new THREE.Vector3().crossVectors(t[1].clone().sub(t[0]), t[2].clone().sub(t[0])).dot(ray.direction) > 0, at: at.toArray() };
        }
      }
      if (best?.back) holes.push(best.at.map((v) => v.toFixed(2)).join(','));
    }
  }
  ok(MAZE.runs.length > 10 && n > 5000, `${n} looks`);
  ok(!holes.length, `${holes.length} of ${n} looks go into a hedge: ${holes.slice(0, 8).join('; ')}`);
});

// every room made once, for the checks below
let rooms = null;
async function furnished() {
  if (rooms) return rooms;
  const { createForge } = await import('../../src/world/forge.js');
  const { manorRoom, ROOM_IDS } = await import('../../src/world/manorrooms.js');
  const tiny = await import('../../src/world/tiny.js');
  return (rooms = ROOM_IDS.map((id, i) => {
    const f = createForge(tiny, 900 + i, { dry: true });
    manorRoom(id)(f);
    const pieces = f.build();
    // what stands before each picture, and how far out
    const cut = f.marks.filter((m) => m.name === 'picture').map((m) => {
      const e = new THREE.Matrix4().fromArray([...m.matrix.elements]).invert().elements;
      const by = {};
      for (const { kind, geometry } of pieces) {
        const a = geometry.attributes.position.array;
        for (let j = 0; j < a.length; j += 3) {
          const [x, y, z] = [0, 1, 2].map((c) => e[c] * a[j] + e[4 + c] * a[j + 1] + e[8 + c] * a[j + 2] + e[12 + c]);
          if (Math.abs(x) < m.w / 2 && Math.abs(y) < m.h / 2 && z > 0.15 && z < 0.7) by[kind] = [x, y, z].map((v) => v.toFixed(2)).join(' ');
        }
      }
      return Object.entries(by).map((p) => p.join(' ')).join(', ');
    });
    return { id, tris: pieces.reduce((n, p) => n + p.geometry.index.count / 3, 0), marks: f.marks, cut };
  }));
}
test('manor: every room is furnished, dark, lit by many small lamps and not too heavy', async () => {
  const list = await furnished();
  const bad = list.map(({ id, tris, marks }) => { const l = marks.filter((m) => m.name === 'lamp' && m.power > 0); return { id, tris: Math.round(tris / 1000), lamps: l.length, big: Math.max(...l.map((m) => m.power)), far: Math.max(...l.map((m) => m.reach)) }; }).filter((q) => q.tris < 6 || q.tris > 220 || q.lamps < 4 || q.big > 0.75 || q.far > 8);
  const all = list.reduce((n, q) => n + q.tris, 0);
  ok(!bad.length, bad.map((q) => `${q.id}: ${q.tris}k, ${q.lamps} lamps to ${q.big} and ${q.far} m`).join('; '));
  ok(all < 5.4e6, `${Math.round(all / 1000)}k triangles in all`);
});
test('manor: no picture is cut by anything, no candle bracket hangs over a picture or an opening', async () => {
  const { holesOf, wallsOf } = await import('../../src/world/manorkit.js');
  const { roomBy } = await import('../../src/world/manorplan.js');
  const bad = [];
  let many = 0;
  for (const { id, marks, cut } of await furnished()) {
    const q = roomBy(id);
    const [walls, holes] = [wallsOf(q), holesOf(q)];
    cut.forEach((n, i) => n && bad.push(`${id} picture ${i} cut by ${n}`));
    // each one as a box on its wall: which, u, y, w, h
    const boxes = marks.filter((m) => m.name === 'picture' || m.name === 'bracket').map((m) => {
      many++;
      const e = m.matrix.elements;
      const [x, y, z] = [e[12], e[13] - q.y, e[14]];
      const side = Object.keys(walls).map((k) => { const { p, ry } = walls[k]; return [k, Math.abs((x - p[0]) * Math.sin(ry) + (z - p[2]) * Math.cos(ry)), (x - p[0]) * Math.cos(ry) - (z - p[2]) * Math.sin(ry)]; }).sort((a, b) => a[1] - b[1])[0];
      return { name: m.name, side: side[0], off: side[1], u: side[2], y, w: m.w, h: m.h };
    });
    boxes.forEach((a, i) => {
      if (a.off > 0.2) bad.push(`${id} ${a.name} ${a.off.toFixed(2)} m off its wall`);
      for (const b of boxes.slice(i + 1)) if (a.side === b.side && Math.abs(a.u - b.u) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2) bad.push(`${id} ${a.name} on a ${b.name}`);
      for (const o of holes[a.side]) if (Math.abs(a.u - o.u) < (a.w + o.w) / 2 && a.y + a.h / 2 > o.y && a.y - a.h / 2 < o.y + o.h) bad.push(`${id} ${a.name} over a ${o.what}`);
    });
  }
  ok(many > 250, `only ${many} hung`);
  ok(!bad.length, `${bad.length}: ${bad.slice(0, 12).join('; ')}`);
});

test('manor: the furniture leaves the way open from every door of a room to the others', async () => {
  const { roomBy, DOORS, OUTER, houseSolids, floorUnder, furnitureOf } = await import('../../src/world/manorplan.js');
  const walls = houseSolids();
  const shut = [];
  for (const { id, marks } of await furnished()) {
    const q = roomBy(id);
    if (q.kind === 'stairs' || q.kind === 'hall') continue;
    const things = [...walls, ...furnitureOf(marks.map((m) => ({ ...m, at: [...m.matrix.elements] })))];
    const free = (x, z, y) => !things.some((b) => { const [c, s] = [Math.cos(b.yaw ?? 0), Math.sin(b.yaw ?? 0)]; const [dx, dz] = [x - b.x, z - b.z]; return Math.abs(dx * c - dz * s) < b.w / 2 + 0.28 && Math.abs(dx * s + dz * c) < b.d / 2 + 0.28 && y >= b.lo && y < b.hi; });
    const ends = [...DOORS.filter((d) => !d.look && (d.a === id || d.b === id) && d.floor === q.floor).map((d) => (d.axis === 'x' ? [d.c, d.at + (d.at === q.z0 ? 0.9 : -0.9)] : [d.at + (d.at === q.x0 ? 0.9 : -0.9), d.c])), ...OUTER.filter((d) => d.room === id).map((d) => [d.c, q.z1 - 0.9])];
    const seen = new Set();
    const todo = [ends[0]];
    const key = (x, z) => `${Math.round((x - ends[0][0]) * 5)},${Math.round((z - ends[0][1]) * 5)}`;
    while (todo.length) {
      const [x, z] = todo.pop();
      if (seen.has(key(x, z)) || x < q.x0 || x > q.x1 || z < q.z0 || z > q.z1) continue;
      seen.add(key(x, z));
      for (const [a, b] of [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) if (free(x + a, z + b, floorUnder(x + a, z + b, q.y + 0.1) ?? q.y)) todo.push([x + a, z + b]);
    }
    const area = (seen.size * 0.04) / ((q.x1 - q.x0) * (q.z1 - q.z0));
    ends.forEach(([x, z], i) => { if (![0, 1, -1].some((a) => [0, 1, -1].some((b) => seen.has(key(x + a * 0.2, z + b * 0.2))))) shut.push(`${id} door ${i}`); });
    if (area < 0.3) shut.push(`${id} only ${Math.round(area * 100)}% walkable`);
  }
  ok(!shut.length, shut.join('; '));
});

test('manor: the floor runs on through every doorway', async () => {
  const { createForge } = await import('../../src/world/forge.js');
  const { manorHouse } = await import('../../src/world/manorhouse.js');
  const { manorRoom } = await import('../../src/world/manorrooms.js');
  const { court } = await import('../../src/world/manorgrounds.js');
  const { DOORS, OUTER, SKIN, roomBy } = await import('../../src/world/manorplan.js');
  const tiny = await import('../../src/world/tiny.js');
  const made = new Map();
  const partsOf = (id, build) => made.get(id) ?? made.set(id, (() => { const f = createForge(tiny, 5, { dry: true }); build(f); return f.build().map((p) => [p.geometry.attributes.position.array, p.geometry.index.array]); })()).get(id);
  // each doorway: its rooms, its middle, and how far to either side of the wall's line the floor must reach
  const ways = [
    ...DOORS.map((d) => ({ name: `${d.a}-${d.b}`, d, y: d.y, from: -0.3, to: 0.3, parts: [d.a, d.b].flatMap((id) => partsOf(id, manorRoom(id))) })),
    ...OUTER.map((d) => ({ name: `${d.room} out`, d: { ...d, axis: 'x', at: roomBy(d.room).z1 }, y: roomBy(d.room).y, from: -0.3, to: SKIN + 0.3, parts: [...partsOf(d.room, manorRoom(d.room)), ...partsOf('house', manorHouse), ...partsOf('court', court)] })),
  ];
  const holes = [];
  for (const { name, d, y, from, to, parts } of ways) {
    // what faces up at the floor's height round the doorway, as (along, across) corners
    const tris = [];
    for (const [P, I] of parts) for (let t = 0; t < I.length; t += 3) {
      const v = [0, 1, 2].map((k) => 3 * I[t + k]);
      if (v.some((i) => Math.abs(P[i + 1] - y) > 0.06)) continue;
      const [a, b, c] = v.map((i) => (d.axis === 'x' ? [P[i] - d.c, P[i + 2] - d.at] : [P[i + 2] - d.c, P[i] - d.at]));
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if ((d.axis === 'x' ? -area : area) > 1e-7 && Math.min(a[1], b[1], c[1]) < to && Math.max(a[1], b[1], c[1]) > from) tris.push([a, b, c]);
    }
    const on = (u, v) => tris.some(([a, b, c]) => { const s = (p, q) => (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (u - p[0]); const [i, j, k] = [s(a, b), s(b, c), s(c, a)]; return (i >= -1e-6 && j >= -1e-6 && k >= -1e-6) || (i <= 1e-6 && j <= 1e-6 && k <= 1e-6); });
    let gap = 0;
    for (const u of [-0.47, -0.31, -0.07, 0.13, 0.38, 0.47]) { let n = 0; for (let v = from; v <= to; v += 0.005) if (!on(u * d.w, v)) n++; gap = Math.max(gap, n * 0.5); }
    if (gap) holes.push(`${name} ${gap.toFixed(1)} cm`);
  }
  ok(!holes.length, `${holes.length} of ${ways.length}: ${holes.reverse().join('; ')}`);
});

test('manor: a gothic house from outside, over 60 m to its highest point, most windows lit and some open', async () => {
  const { createForge } = await import('../../src/world/forge.js');
  const { manorHouse } = await import('../../src/world/manorhouse.js');
  const { WINDOWS } = await import('../../src/world/manorplan.js');
  const f = createForge(await import('../../src/world/tiny.js'), 77, { dry: true });
  manorHouse(f);
  const parts = f.build();
  const tris = parts.reduce((n, p) => n + p.geometry.index.count / 3, 0);
  let top = 0;
  for (const p of parts) for (let i = 1; i < p.geometry.attributes.position.array.length; i += 3) top = Math.max(top, p.geometry.attributes.position.array[i]);
  ok(top > 60, `only ${top} m high`);
  ok(tris < 620e3, `${Math.round(tris / 1000)}k triangles`);
  ok(parts.some((p) => p.kind === 'glow:lancet'), 'no light in its windows');
  for (const kind of ['bark', 'void', 'vine']) ok(parts.some((p) => p.kind === kind), `nothing of ${kind}: it looks new`);
  const cards = f.marks.filter((m) => m.name === 'card').map((m) => m.room);
  for (const w of WINDOWS.filter((q) => q.open)) ok(cards.includes(w.room) && cards.splice(cards.indexOf(w.room), 1), `open window ${w.room} ${w.side} ${w.c} is walled up`);
  const flags = f.marks.filter((m) => m.name === 'flag').length;
  eq(flags, 0, 'flags');
  // none of it stands in a room
  const { ROOMS } = await import('../../src/world/manorplan.js');
  const into = {};
  for (const p of parts) for (let i = 0, a = p.geometry.attributes.position.array; i < a.length; i += 3) { const q = ROOMS.find((r) => a[i] > r.x0 + 0.8 && a[i] < r.x1 - 0.8 && a[i + 2] > r.z0 + 0.8 && a[i + 2] < r.z1 - 0.8 && a[i + 1] > r.y + 0.3 && a[i + 1] < r.y + 5); if (q) into[q.id] = (into[q.id] ?? 0) + 1; }
  eq(JSON.stringify(into), '{}');
});

test('manor grounds: mountains all round, a way to every garden, the maze has a way in to its middle', async () => {
  const G = await import('../../src/world/gardenplan.js');
  for (let a = 0; a < 6.28; a += 0.1) {
    let top = 0;
    for (let r = 180; r < 430; r += 10) top = Math.max(top, G.groundAt(G.RING.x + r * Math.sin(a), G.RING.z + r * Math.cos(a)));
    ok(top > 55, `only ${Math.round(top)} m high at ${a.toFixed(1)}`);
  }

  const { houseSolids } = await import('../../src/world/manorplan.js');
  const solids = [...G.gardenSolids(), ...houseSolids()];
  // flood the ground on foot, half a metre at a time
  const [n, step, x0, z0] = [480, 0.5, -120, -95];
  const shut = new Uint8Array(n * n);
  for (const s of solids) if ((s.lo ?? 0) < 1 && (s.hi ?? 9) > 0.5) for (let i = Math.ceil((s.x - s.w / 2 - 0.35 - x0) / step); i <= (s.x + s.w / 2 + 0.35 - x0) / step; i++) for (let j = Math.ceil((s.z - s.d / 2 - 0.35 - z0) / step); j <= (s.z + s.d / 2 + 0.35 - z0) / step; j++) if (i >= 0 && j >= 0 && i < n && j < n) shut[j * n + i] = 1;
  const at = (x, z) => Math.round((z - z0) / step) * n + Math.round((x - x0) / step);
  const list = [at(0, 126)];
  const seen = new Uint8Array(n * n);
  seen[list[0]] = 1;
  while (list.length) { const c = list.pop(); for (const d of [1, -1, n, -n]) if (c + d >= 0 && c + d < n * n && !seen[c + d] && !shut[c + d]) (seen[c + d] = 1), list.push(c + d); }
  for (const [name, x, z] of [['front door', 0, 32], ['graves', -50, 80], ['tomb', -88, 80], ['roses', 63, 90], ['kitchen garden', -80, 0], ['greenhouse', -98, 20], ['glass house', 96, 10], ['animal house', 96, -38], ['maze', ...G.MAZE.mid], ['side door', -61, 14]]) ok(seen[at(x, z)], `no way to the ${name}`);
  ok(!seen[at(-119.5, 0)], 'out through the hedge');
  ok(G.GRAVES.length > 70 && G.ROSES.length > 300, `${G.GRAVES.length} graves, ${G.ROSES.length} roses`);

});

test('manor: what is near is drawn before what it hides: your room, the rooms past it, the house, the ground last', async () => {
  const { createAbove } = await import('../../src/world/above.js');
  const { manorThing } = await import('../../src/world/manormake.js');
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') });
  const above = createAbove(THREE, { paint: { head: '', grade: '' }, brush: { value: null } });
  try {
    for (const id of ['land', 'hall1', 'throne1']) above.add(id, manorThing(THREE, id));
    const cam = new THREE.PerspectiveCamera(76, 4 / 3, 0.05, 1200);
    const order = (id) => above.scene.children.find((g) => g.name === id).children.filter((m) => m.isMesh && !m.material.transparent).map((m) => m.renderOrder);
    const at = (z, yaw) => {
      cam.position.set(0, 2.3, z);
      cam.rotation.set(0, yaw, 0);
      cam.updateProjectionMatrix();
      above.update(renderer, cam, { s: 1, px: 500 });
    };
    at(26, 0);
    ok(Math.max(...order('hall1')) < Math.min(...order('throne1')) && Math.max(...order('throne1')) < Math.min(...order('land')), 'in the hall');
    at(62, 0);
    ok(Math.max(...order('land')) < 2, 'the ground still before the sky');
  } finally {
    above.dispose();
    renderer.dispose();
  }
});

test('manor: a lift you stand in is drawn at its finest', async () => {
  const { createAbove } = await import('../../src/world/above.js');
  const { manorThing } = await import('../../src/world/manormake.js');
  const { FOOT } = await import('../../src/world/manorplan.js');
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') });
  const above = createAbove(THREE, { paint: { head: '', grade: '' }, brush: { value: null } });
  try {
    above.add('cage', manorThing(THREE, 'cage'));
    const cam = new THREE.PerspectiveCamera(76, 4 / 3, 0.05, 1200);
    for (const [x, z, id] of [[FOOT.x, FOOT.z, 'cage'], [0, 128, 'cage2']]) {
      cam.position.set(x, 1.1, z + 1);
      for (const s of [1, 2]) above.update(renderer, cam, { s, px: 500, cage: { x, y: 0, z, yaw: 0 } });
      const all = above.group(id).children.filter((m) => m.userData.lod);
      ok(all.length && all.every((m) => m.geometry === m.userData.lod[0]), `${id}: ${all.filter((m) => m.geometry !== m.userData.lod[0]).map((m) => m.name)}`);
    }
  } finally {
    above.dispose();
    renderer.dispose();
  }
});

test('manor: snow lies out of doors, on roofs, hedges and graves, and on no floor', async () => {
  const { manorThing } = await import('../../src/world/manormake.js');
  const { STABLE, COACHES, PALMS } = await import('../../src/world/gardenplan.js');
  const blankets = (id) => manorThing(THREE, id).pieces.flat().filter((p) => p.kind === 'blanket');
  const floors = { stable: [STABLE], gardens: [COACHES], palms: [PALMS] };
  for (const id of ['stable', 'gardens', 'palms', 'hedges', 'tombs']) {
    const all = blankets(id);
    ok(all.length, `no snow on ${id}`);
    for (const p of all) {
      eq(p.deep?.length, p.position.length / 3, `${id}: how deep each point lies`);
      eq(p.low?.length, p.position.length / 3, `${id}: which of it boots reach`);
      for (const { x, z, w, d } of floors[id] ?? [])
        for (let i = 0; i < p.index.length; i++) {
          const [a, y, b] = [0, 1, 2].map((c) => p.position[p.index[i] * 3 + c]);
          if (y < 0.6 && Math.abs(a - x) < w / 2 - 0.5 && Math.abs(b - z) < d / 2 - 0.5) throw new Error(`${id}: snow on its floor at ${a.toFixed(1)}, ${b.toFixed(1)}`);
        }
    }
  }
  for (const id of ['hall1', 'cellar']) eq(blankets(id).length, 0, `snow in ${id}`);
});

test('manor: the ground outside is white and the sky low down red; the hall has no snow on its floor', async () => {
  const [{ createAbove }, { manorThing }, { PAINT_HEAD, PAINT_GRADE }, { createBrush }] = await Promise.all(['above', 'manormake', 'town', 'brush'].map((n) => import(`../../src/world/${n}.js`)));
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), preserveDrawingBuffer: true });
  renderer.setSize(48, 32, false);
  const above = createAbove(THREE, { paint: { head: PAINT_HEAD, grade: PAINT_GRADE }, brush: { value: createBrush(THREE) } });
  try {
    for (const id of ['land', 'hall1']) above.add(id, manorThing(THREE, id));
    const cam = new THREE.PerspectiveCamera(60, 1.5, 0.05, 1200);
    const seen = (pos, pitch) => {
      cam.position.set(...pos);
      cam.rotation.set(pitch, 0, 0, 'YXZ');
      above.update(renderer, cam, { s: 1, px: 500, still: true });
      renderer.render(above.scene, cam);
      const px = new Uint8Array(48 * 32 * 4);
      const gl = renderer.getContext();
      gl.readPixels(0, 0, 48, 32, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return [0, 1, 2].map((c) => px.reduce((t, v, i) => t + (i % 4 === c ? v : 0), 0) / (48 * 32));
    };
    const [ground, sky, floor] = [seen([-30, 1.6, 100], -1.2), seen([0, 30, 60], 0.45), seen([0, 2.3, 18], -1.2)].map((c) => c.map(Math.round));
    ok(ground[2] > 0.75 * ground[0] && ground[1] > 45, `ground ${ground}`);
    ok(sky[0] > 1.35 * sky[2] && sky[0] > 18 && sky[0] < 90, `sky ${sky}`);
    ok(Math.max(...floor) < 50, `hall floor ${floor}`);
  } finally {
    above.dispose();
    renderer.dispose();
  }
});

// how many of a grid of looks straight through a leaf w by h, hung at x 0 toward way, find no wood; top(x): how high it should be there
function through(build, way, w, h, top = () => h) {
  const f = createForge(THREE, 9, { dry: true });
  build(f);
  const all = f.build().filter(({ kind }) => /dark|leafwood/.test(kind)).map(({ geometry }) => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
  const ray = new THREE.Raycaster();
  const miss = [];
  for (let i = 0; i < 41; i++) for (let j = 0; j < 24; j++) {
    const [x, y] = [0.04 + ((w - 0.09) * i) / 40, 0.2 + ((h - 0.3) * j) / 23];
    if (y > top(x) - 0.12) continue;
    for (const s of [1, -1]) {
      ray.set(new THREE.Vector3(way * x, y, s), new THREE.Vector3(0, 0, -s));
      const hit = ray.intersectObjects(all)[0];
      if (!hit || hit.distance > 1.03 || hit.face.normal.z * s < 0) miss.push(`${x.toFixed(2)},${y.toFixed(2)},${s}`);
    }
  }
  return miss;
}
test('stable: empty of animals, its doors solid from both sides, half open or broken, and wide enough to go in', async () => {
  const M = await import('../../src/world/manorstable.js');
  const { STABLE } = await import('../../src/world/gardenplan.js');
  const { headAt } = await import('../../src/world/manorkit.js');
  const { MANOR } = await import('../../src/world/manormake.js');
  ok(!M.horse && !MANOR.sheep && !MANOR.hen, 'animals');
  const o = { w: STABLE.door + 0.1, h: 3.7 };
  const w = STABLE.door / 2;
  for (const way of [-1, 1]) eq(through((f) => M.barnLeaf(f, way), way, w, 3.7, (x) => headAt(o, w - x)).length, 0, `great leaf ${way}: looks through it`);
  eq(through((f) => M.stallGate(f), 1, 1.62, 1.24).length, 0, 'half gate: looks through it');
  // between the great leaves
  const f = createForge(THREE, 5, { dry: true });
  M.stable(f);
  const all = f.build().filter(({ kind }) => /leafwood/.test(kind)).map(({ geometry }) => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
  const ray = new THREE.Raycaster();
  let open = 0;
  for (let i = 0; i < 60; i++) {
    const x = STABLE.x - STABLE.door / 2 + (STABLE.door * (i + 0.5)) / 60;
    ray.set(new THREE.Vector3(x, 1.1, STABLE.z - STABLE.d / 2 - 3), new THREE.Vector3(0, 0, 1));
    ray.far = 4;
    if (!ray.intersectObjects(all).length) open++;
  }
  const wide = (open * STABLE.door) / 60;
  ok(wide > 1.2 && wide < 2.4, `${wide.toFixed(2)} m between its leaves`);
});

test('manor: the leaves of every door fill it to its arch when shut', async () => {
  const { leaf, headAt } = await import('../../src/world/manorkit.js');
  const { FRONT, DOORS } = await import('../../src/world/manorplan.js');
  for (const o of [{ u: 0, y: 0, w: FRONT.w, h: FRONT.h }, ...(DOORS ?? []).slice(0, 6).map((d) => ({ u: 0, y: 0, w: d.w, h: d.h, flat: d.flat }))]) {
    const f = createForge(THREE, 9, { dry: true });
    for (const k of [-1, 1]) leaf(f, o, k, { turn: 0 });
    const all = f.build().filter(({ kind }) => kind === 'dark').map(({ geometry }) => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    const ray = new THREE.Raycaster();
    let [n, gone] = [0, 0];
    for (let i = 0; i < 48; i++) for (let j = 0; j < 30; j++) {
      const [x, y] = [((i + 0.5) / 48 - 0.5) * (o.w - 0.16), 0.05 + ((o.h - 0.1) * j) / 29];
      if (y > (o.flat ? o.h : headAt(o, x)) - 0.08) continue;
      ray.set(new THREE.Vector3(x, y, 2), new THREE.Vector3(0, 0, -1));
      n++;
      if (!ray.intersectObjects(all).length) gone++;
    }
    ok(gone < 0.02 * n, `${o.w} x ${o.h}: ${gone} of ${n} looks past it`);
  }
});

test('manor grounds: many small lights and big trees, none of them on a way or in a hedge', async () => {
  const G = await import('../../src/world/gardenplan.js');
  ok(G.GLIMS.length >= 60 && G.LAMPS.length >= 40, `${G.GLIMS.length} little lights, ${G.LAMPS.length} posts`);
  ok(G.GROVE.length >= 12 && [...G.TREES, ...G.GROVE].every((t) => t.h > 10), `${G.GROVE.length} more trees`);
  const wrong = [...G.GLIMS, ...G.GROVE].filter((q) => G.pathAt(q.x, q.z) < 0.2 || G.HEDGES.some((h) => Math.abs(q.x - (h.x0 + h.x1) / 2) < (Math.abs(h.x1 - h.x0) + h.w) / 2 && Math.abs(q.z - (h.z0 + h.z1) / 2) < (Math.abs(h.z1 - h.z0) + h.w) / 2));
  eq(wrong.length, 0, 'in the way');
});

test('manor grounds: steps sound and look like snow, trodden on the ways, deep beside them, none under a roof', async () => {
  const { soundOf } = await import('../../src/terminal/manor.js');
  const { STABLE, PALMS } = await import('../../src/world/gardenplan.js');
  eq([soundOf(0, 0, 90), soundOf(-40, 0, 88), soundOf(STABLE.x, 0, STABLE.z - 2), soundOf(PALMS.x, 0, PALMS.z)].join(), 'packed,deep,stone,stone');
  const { createTracks } = await import('../../src/world/tracks.js');
  const t = createTracks(THREE, { coat: (m) => m, pressed: true, most: 200 });
  for (let i = 0; i < 120; i++) t.add({ x: i, y: 0, z: 0, yaw: 0, side: i % 2 ? 1 : -1 }, 1);
  t.at(600);
  eq(t.count, 120, 'prints left after ten minutes');
  t.dispose();
});

test('manor: things lie fallen in every room, clear of its doors, and webs hang thick', async () => {
  const { roomBy } = await import('../../src/world/manorplan.js');
  const { holesOf, wallsOf } = await import('../../src/world/manorkit.js');
  const few = [];
  const shut = [];
  for (const { id, marks } of await furnished()) {
    const q = roomBy(id);
    if (q.kind === 'stairs') continue;
    const lie = marks.filter((m) => m.name === 'fallen').map((m) => ({ x: m.matrix.elements[12], z: m.matrix.elements[14], r: m.r }));
    const webs = marks.filter((m) => m.name === 'web').length;
    if (lie.length < (q.kind === 'corridor' ? 2 : 3) || webs < 5) few.push(`${id} ${lie.length} things ${webs} webs`);
    const [walls, holes] = [wallsOf(q), holesOf(q)];
    for (const side of 'nsew') for (const h of holes[side]) if (['door', 'arch', 'out'].includes(h.what) && h.y < 0.3) {
      const { p, ry } = walls[side];
      const [c, s] = [Math.cos(ry), Math.sin(ry)];
      for (const o of lie) { const [dx, dz] = [o.x - p[0], o.z - p[2]]; const [u, d] = [dx * c - dz * s, dx * s + dz * c]; if (Math.abs(u - h.u) < h.w / 2 + o.r * 0.5 && d < 1.6) shut.push(`${id} ${side}`); }
    }
  }
  eq(few.join(', '), '', 'bare rooms');
  eq(shut.join(', '), '', 'in a doorway');
});

// what a straight way through made pieces meets first, from their fronts only: from, way → { d, kind } or null
const meets = (parts) => {
  const ray = new THREE.Raycaster();
  const all = parts.map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
    g.setIndex(new THREE.BufferAttribute(p.index, 1));
    return [p.kind, new THREE.Mesh(g, new THREE.MeshBasicMaterial())];
  });
  return (from, way, far = 200) => {
    ray.set(new THREE.Vector3(...from), new THREE.Vector3(...way).normalize());
    ray.far = far;
    let best = null;
    for (const [kind, mesh] of all) for (const h of ray.intersectObject(mesh)) if (!best || h.distance < best.d) best = { d: h.distance, kind };
    return best;
  };
};
const pieceOf = async (id) => {
  const [{ manorThing }, tiny] = await Promise.all([import('../../src/world/manormake.js'), import('../../src/world/tiny.js')]);
  return manorThing(tiny, id);
};

test('manor: no gap over any opening of a vaulted corridor, seen from the room beside it', async () => {
  const { ROOMS } = await import('../../src/world/manorplan.js');
  const { holesOf, wallsOf, headAt } = await import('../../src/world/manorkit.js');
  const gaps = [];
  for (const id of ['corridor5', 'corridor2']) {
    const q = ROOMS.find((r) => r.id === id);
    const met = meets((await pieceOf(id)).pieces[0]);
    const [walls, holes] = [wallsOf(q), holesOf(q)];
    for (const side of 'nsew') for (const h of holes[side]) if (h.what !== 'door' && h.what !== 'window') {
      const { p, ry } = walls[side];
      const at = (u, y, z) => [p[0] + u * Math.cos(ry) + z * Math.sin(ry), p[1] + y, p[2] - u * Math.sin(ry) + z * Math.cos(ry)];
      for (let u = -h.w / 2 + 0.15; u < h.w / 2 - 0.1; u += 0.12) {
        const y = h.y + headAt(h, u) - 0.07;
        if (y < 3.9) continue;
        if (!met(at(h.u + u, y, -0.1), [Math.sin(ry), 0.36, Math.cos(ry)], 12)) gaps.push(`${id} ${side} ${(h.u + u).toFixed(1)}`);
      }
    }
  }
  ok(!gaps.length, `${gaps.length} open: ${gaps.slice(0, 6).join(' | ')}`);
});

test('manor: on the left of the hall a passage leads under the landing, and nowhere else', async () => {
  const { houseSolids, floorUnder, FLOORS } = await import('../../src/world/manorplan.js');
  const { createWalker, WALK } = await import('../../src/world/walk.js');
  const solids = houseSolids();
  const under = { height: floorUnder, walls: () => solids, rim: [] };
  const flat = { below: true, size: 1400, edge: { x: 640, zMin: -104, zMax: 141 }, height: () => 0, slope: () => 0 };
  const through = (x) => {
    const w = createWalker({ land: flat, under, x, z: 19, yaw: 0 });
    w.place(x, 19, 0, FLOORS[0]);
    for (let i = 0; i < 60 * 7; i++) w.step(1 / 60, { fwd: 1 });
    return w.pose.pos[2];
  };
  ok(through(-6.2) < 9 && Math.abs(floorUnder(-6.2, 14, FLOORS[0]) - FLOORS[0]) < 0.01, `the way under ends at ${through(-6.2).toFixed(1)}`);
  for (const x of [-9, -4, 3.6, 6.2, 8.8]) ok(through(x) > 15, `a wall at ${x}: came to ${through(x).toFixed(1)}`);
  ok(WALK.eye > 0);
  // built so: open there, stone beside it, and not one plain grey block
  const parts = (await pieceOf('hall1')).pieces[0];
  const met = meets(parts);
  const look = (x, y) => met([x, FLOORS[0] + y, 17], [0, 0, -1], 5);
  ok(!look(-6.2, 1.2), 'open');
  for (const x of [-8.6, -3.4, 3.2, 8.6]) eq(look(x, 1.6)?.kind, 'ashlar', `at ${x}`);
});

test('manor: no stone band or neighbouring wall runs across a window', async () => {
  const { WINDOWS, ROOMS, SKIN } = await import('../../src/world/manorplan.js');
  const { pieces } = await pieceOf('house');
  const OUT = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
  const rows = WINDOWS.map((w) => {
    const q = ROOMS.find((r) => r.id === w.room);
    const [nx, nz] = OUT[w.side];
    const face = { n: q.z0 - SKIN, s: q.z1 + SKIN, w: q.x0 - SKIN, e: q.x1 + SKIN }[w.side];
    const at = (u, y, o) => (nx ? [face + nx * o, y, w.c + u] : [w.c + u, y, face + nz * o]);
    return { w, q, n: [nx, 0, nz], at, box: new THREE.Box3().setFromPoints([at(-w.w / 2, w.y, 1.3), at(w.w / 2, w.y + w.h, 0)].map((p) => new THREE.Vector3(...p))), tris: [] };
  });
  const t = new THREE.Box3();
  for (const p of pieces.flat()) {
    if (!p.index || p.kind !== 'stone') continue;
    for (let i = 0; i < p.index.length; i += 3) {
      const v = [0, 1, 2].map((j) => new THREE.Vector3().fromArray(p.position, 3 * p.index[i + j]));
      t.setFromPoints(v);
      for (const r of rows) if (t.intersectsBox(r.box)) r.tris.push(v);
    }
  }
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const bad = [];
  for (const { w, at, n, tris } of rows) {
    // the gable of the front door stands before the great window
    if (w.open || w.great) continue;
    let k = 0;
    for (const u of [-0.4, -0.2, 0.2, 0.4]) for (let y = w.y + 0.3; y < w.y + w.h * 0.7; y += 0.15) {
      ray.origin.set(...at(u * w.w, y, 1.2));
      ray.direction.set(-n[0], 0, -n[2]);
      if (tris.some((v) => ray.intersectTriangle(...v, false, hit) && hit.distanceTo(ray.origin) < 1.15)) k++;
    }
    if (k) bad.push(`${w.room} ${w.side} ${w.c.toFixed(1)}`);
    // its frame has room at both sides
    for (const s of [-1, 1]) {
      const [x, , z] = at(s * (w.w / 2 + 0.5), w.y, 0.6);
      const r = ROOMS.find((o) => x > o.x0 - SKIN && x < o.x1 + SKIN && z > o.z0 - SKIN && z < o.z1 + SKIN && w.y < o.y + o.high && w.y + w.h > o.y - 1);
      if (r) bad.push(`${w.room} ${w.side} ${w.c.toFixed(1)} against ${r.id}`);
    }
  }
  ok(!bad.length, `${bad.length}: ${bad.slice(0, 12).join(' | ')}`);
});

test('manor doors: shut, no look goes past a leaf, straight, aslant or under it, from before or behind', async () => {
  const { SIZES, leafAt } = await import('../../src/world/manordoors.js');
  const { headAt } = await import('../../src/world/manorkit.js');
  const { pieces } = await pieceOf('leaves');
  const solid = new THREE.MeshBasicMaterial();
  const meshes = (parts, at = { x: 0, z: 0, yaw: 0 }) => (parts ?? []).filter((p) => p.index).map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p.position), 3));
    g.setIndex(Array.from(p.index));
    const m = new THREE.Mesh(g, solid);
    m.position.set(at.x, 0, at.z);
    m.rotation.y = at.yaw;
    m.updateMatrixWorld();
    return m;
  });
  const ray = new THREE.Raycaster();
  SIZES.forEach(([w, h], i) => {
    const d = { x: 0, y: 0, z: 0, yaw: 0, w, h };
    const all = [...[-1, 1].flatMap((k, j) => meshes(pieces[2 * i + j], leafAt(d, k, 0))), ...meshes(pieces[2 * SIZES.length + i])];
    const within = (x, y) => Math.abs(x) < w / 2 - 0.004 && y > 0.004 && y < headAt({ w, h }, x) - 0.01;
    let [n, gone] = [0, 0];
    for (const [a, b] of [[0, 0], [0.6, 0], [-0.6, 0], [0, -0.5], [0, 0.5]])
      for (let u = 0; u < 60; u++) for (let v = 0; v < 24; v++) {
        // near the edges more than in the middle
        const x = (w / 2) * Math.sin(((u + 0.5) / 60 - 0.5) * Math.PI);
        const y = h * (0.5 - 0.5 * Math.cos(((v + 0.5) / 24) * Math.PI));
        if (!within(x, y) || !within(x - 0.15 * a, y - 0.15 * b) || !within(x + 0.15 * a, y + 0.15 * b)) continue;
        ray.set(new THREE.Vector3(x - 1.15 * a, y - 1.15 * b, 1), new THREE.Vector3(a, b, -1).normalize());
        n++;
        if (!ray.intersectObjects(all).length) gone++;
      }
    // from behind, past the end of that room's own stone 0.3 m in
    for (const [a, b] of [[0, 0], [1.5, 0], [-1.5, 0], [0.5, 0], [-0.5, 0], [0, 1.5], [1, 1]])
      for (let u = 0; u < 60; u++) for (let v = 0; v < 24; v++) {
        const x = (w / 2) * Math.sin(((u + 0.5) / 60 - 0.5) * Math.PI);
        const y = h * (0.5 - 0.5 * Math.cos(((v + 0.5) / 24) * Math.PI));
        if (!within(x, y) || y < 0.02) continue;
        ray.set(new THREE.Vector3(x, y, -0.291), new THREE.Vector3(a, b, 1).normalize());
        n++;
        if (!ray.intersectObjects(all).length) gone++;
      }
    ok(n > 1000 && gone === 0, `${w} x ${h}: ${gone} of ${n} looks past it`);
  });
});

test('manor doors: two pointed leaves in every doorway, opening into a room clear of walls and things; shut they hide it', async () => {
  const { DOORS_OF, SIZES, leafAt } = await import('../../src/world/manordoors.js');
  const { DOORS, OUTER, houseSolids, furnitureOf, openings, roomBy } = await import('../../src/world/manorplan.js');
  const { createSwings } = await import('../../src/world/swings.js');
  const { createPortals } = await import('../../src/world/portals.js');
  const plain = DOORS.filter((d) => !d.look && !d.arch && !d.rail && !d.plain);
  eq(DOORS_OF.length, plain.length + OUTER.length);
  const made = await pieceOf('leaves');
  eq(made.pieces.length, 3 * SIZES.length, 'two leaves and a frame of every size');
  const swings = createSwings(DOORS_OF);
  // open, no leaf stands in a wall or a piece of furniture
  const marks = new Map();
  for (const id of new Set(DOORS_OF.flatMap((d) => [d.a, d.b]))) if (id !== 'out') marks.set(id, furnitureOf((await pieceOf(id)).marks));
  const walls = houseSolids().filter((w) => !w.wall);
  const lines = houseSolids().filter((w) => w.wall);
  const bad = [];
  const inside = (b, x, z, y, room = 0) => {
    const [dx, dz, c, s] = [x - b.x, z - b.z, Math.cos(b.yaw ?? 0), Math.sin(b.yaw ?? 0)];
    return Math.abs(dx * c - dz * s) < b.w / 2 + room && Math.abs(dx * s + dz * c) < b.d / 2 + room && y > b.lo && y < b.hi;
  };
  DOORS_OF.forEach((d) => {
    for (const k of [-1, 1]) {
      const { x, z, yaw, w } = leafAt(d, k, 1);
      for (const t of [0.35, 0.6, 0.8, 1]) {
        const [px, pz] = [x - k * w * t * Math.cos(yaw), z + k * w * t * Math.sin(yaw)];
        const y = d.y + 0.9;
        const hit = [...walls, ...lines, ...(marks.get(d.into) ?? [])].find((b) => inside(b, px, pz, y));
        if (hit) bad.push(`${d.id} into ${d.into}`);
      }
    }
  });
  ok(!bad.length, [...new Set(bad)].join(' | '));
  // shut, it stops you and nothing behind it is drawn
  const links = openings();
  eq(links.filter((l) => l.door !== undefined).length, DOORS_OF.length);
  const portals = createPortals(links);
  const cam = new THREE.PerspectiveCamera(70, 1.3, 0.05, 500);
  const i = DOORS_OF.findIndex((d) => d.a === 'throne1');
  const q = DOORS_OF[i];
  cam.position.set(0, roomBy(q.a).y + 1.1, -12);
  cam.rotation.set(0, Math.PI, 0);
  cam.updateMatrixWorld();
  const view = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
  const sees = (on) => (swings.put(i, on), links.forEach((l) => l.door !== undefined && (l.shut = !swings.open(l.door))), portals.seen('throne1', cam.position.toArray(), view));
  ok(sees(true).has('corridor2') && !sees(false).has('corridor2') && sees(false).has('corridor5'), 'shut it hides the corridor, the windows over it do not');
  ok(swings.rim.some((b) => inside(b, q.x, q.z, q.y + 1)), 'and stands in the way');
});

test('manor grounds: the mountain stands close behind the lift, and thick woods round the hedges', async () => {
  const { groundAt, YARD, FIRS, TREES, GROVE, HEDGES, pathAt } = await import('../../src/world/gardenplan.js');
  for (const x of [-90, -50, 0, 50, 90]) ok(groundAt(x, YARD.z1 + 32) > 13, `(${x}, ${YARD.z1 + 32}) lies at ${groundAt(x, YARD.z1 + 32).toFixed(1)}`);
  for (const x of [-60, 0, 60]) ok(groundAt(x, YARD.z1 + 70) > 34, `${groundAt(x, YARD.z1 + 70).toFixed(1)} further up`);
  for (const x of [-100, 0, 100]) ok(Math.abs(groundAt(x, YARD.z1 - 3)) < 0.01, 'the garden stays level');
  ok(FIRS.length > 1500 && TREES.length + GROVE.length > 48, `${FIRS.length} firs, ${TREES.length + GROVE.length} old trees`);
  const inside = FIRS.filter((t) => t.x > YARD.x0 && t.x < YARD.x1 && t.z > YARD.z0 && t.z < YARD.z1);
  ok(inside.length > 30, `${inside.length} within the hedges`);
  for (const t of inside) {
    ok(pathAt(t.x, t.z) > 1.4, `one on a way at (${t.x.toFixed(0)}, ${t.z.toFixed(0)})`);
    ok(!HEDGES.some((h) => Math.abs(t.x - (h.x0 + h.x1) / 2) < Math.abs(h.x1 - h.x0) / 2 + 0.6 && Math.abs(t.z - (h.z0 + h.z1) / 2) < Math.abs(h.z1 - h.z0) / 2 + 0.6), 'or in a hedge');
  }
});

test('manor grounds: the tomb is closed all round from inside, its roof two-sided', async () => {
  const { TOMB } = await import('../../src/world/gardenplan.js');
  const met = meets((await pieceOf('tombs')).pieces.flat());
  let open = 0;
  const from = [TOMB.x, 1.9, TOMB.z];
  for (let i = 0; i < 900; i++) {
    const y = 1 - (2 * (i + 0.5)) / 900;
    const a = i * 2.39996;
    const r = Math.sqrt(1 - y * y);
    const way = [r * Math.cos(a), y, r * Math.sin(a)];
    // out by its door
    if (way[0] > 0 && Math.abs(way[2] / way[0]) < 0.32 && way[1] / way[0] < 0.6) continue;
    if (!met(from, way, 14)) open++;
  }
  eq(open, 0, 'ways out through the stone');
});

for (let part = 0; part < 6; part++)
  test(`manor: nothing hangs in the air in any room, nor any cable's end: ${part + 1} of 6`, async () => {
    const [{ built, touching }, { pack }, { MANOR }, tiny, { ROOMS }] = await Promise.all([import('./touch.js'), import('../../src/world/make.js'), import('../../src/world/manormake.js'), import('../../src/world/tiny.js'), import('../../src/world/manorplan.js')]);
    const bad = [];
    for (const [i, q] of [{ id: 'cellar', y: 0 }, ...ROOMS].entries()) {
      if (i % 6 !== part) continue;
      const { f, wires } = built(() => createForge(tiny, 5, { dry: true }), MANOR[q.id], null);
      const { loose, free } = touching(pack(f).parts, () => q.y - 0.02, wires);
      for (const b of loose) bad.push(`${q.id} ${b.kind} ${b.lo.map((v) => v.toFixed(1))} to ${b.hi.map((v) => v.toFixed(1))}`);
      for (const w of free) bad.push(`${q.id} ${w.kind} ends at ${w.end.map((v) => v.toFixed(1))}`);
    }
    ok(!bad.length, `${bad.length}: ${bad.slice(0, 30).join(' | ')}`);
  });

test('manor: from no place round the house is a bit of its walls left out that you would see', async () => {
  const [{ manorThing }, { shows, ROOMS }, tiny] = await Promise.all([import('../../src/world/manormake.js'), import('../../src/world/manorplan.js'), import('../../src/world/tiny.js')]);
  const { pieces, sides } = manorThing(tiny, 'house');
  const C = 4;
  const grid = new Map();
  const some = { s: [], n: [] };
  let n = 0;
  pieces.forEach((piece, i) => {
    for (const { kind, position: p, index } of piece) for (let t = 0; t < index.length; t += 3) {
      const v = [0, 1, 2].map((k) => [0, 1, 2].map((c) => p[3 * index[t + k] + c]));
      const [lo, hi] = [Math.min, Math.max].map((m) => [0, 1, 2].map((c) => Math.floor(m(v[0][c], v[1][c], v[2][c]) / C)));
      for (let a = lo[0]; a <= hi[0]; a++) for (let b = lo[1]; b <= hi[1]; b++) for (let c = lo[2]; c <= hi[2]; c++) { const key = `${a},${b},${c}`; (grid.get(key) ?? grid.set(key, []).get(key)).push(v); }
      const e = [0, 1, 2].map((c) => [v[1][c] - v[0][c], v[2][c] - v[0][c]]);
      const area = Math.hypot(e[1][0] * e[2][1] - e[2][0] * e[1][1], e[2][0] * e[0][1] - e[0][0] * e[2][1], e[0][0] * e[1][1] - e[1][0] * e[0][1]);
      if (sides[i] && kind === 'ashlar' && area > 1 && n++ % 3 === 0) some[sides[i]].push([0, 1, 2].map((c) => (v[0][c] + v[1][c] + v[2][c]) / 3).concat([[e[1][0] * e[2][1] - e[2][0] * e[1][1], e[2][0] * e[0][1] - e[0][0] * e[2][1], e[0][0] * e[1][1] - e[1][0] * e[0][1]]]));
    }
  });
  const ray = new THREE.Ray();
  const [A, B, D, hit] = Array.from({ length: 4 }, () => new THREE.Vector3());
  // whether nothing lies between o and q
  const open = (o, q) => {
    const l = Math.hypot(...q.map((v, c) => v - o[c]));
    ray.origin.set(...o);
    ray.direction.set(...q.map((v, c) => (v - o[c]) / l));
    const done = new Set();
    for (let t = 0; t < l; t += 0.8) {
      const [x, y, z] = o.map((v, c) => v + (q[c] - v) * (t / l));
      if (ROOMS.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && y > r.y && y < r.y + r.high)) return false;
      const key = o.map((v, c) => Math.floor((v + (q[c] - v) * (t / l)) / C)).join();
      if (done.has(key)) continue;
      done.add(key);
      for (const v of grid.get(key) ?? []) if (ray.intersectTriangle(A.set(...v[0]), B.set(...v[1]), D.set(...v[2]), false, hit) && Math.hypot(hit.x - o[0], hit.y - o[1], hit.z - o[2]) < l - 0.05) return false;
    }
    return true;
  };
  const bad = [];
  for (const [x, z] of [[-75, 16], [75, 16], [-70, 0], [70, 0], [-64, 18], [64, 14], [-30, -50], [0, -60], [30, -45], [0, 60], [-40, 30], [58, 30]]) for (const s of ['s', 'n']) if (!shows(s, [x, 1.1, z]))
    for (const [a, b, c, m] of some[s]) if (m[0] * (x - a) + m[1] * (1.1 - b) + m[2] * (z - c) > 0 && open([x, 1.1, z], [a, b, c])) bad.push(`from ${x},${z}: ${s} ${[a, b, c].map((v) => v.toFixed(1))}`);
  ok(some.s.length > 100 && some.n.length > 100, `looked at ${some.s.length} and ${some.n.length}`);
  ok(!bad.length, `${bad.length} left out: ${bad.slice(0, 12).join(' | ')}`);
});

test('manor: its painted ground is worked out in a blink, every way and bed where it is', async () => {
  const { GROUND, PLOTS, bedAt, groundData, pathAt } = await import('../../src/world/gardenplan.js');
  const t = performance.now();
  const { n, data } = groundData();
  const took = performance.now() - t;
  const near = (d) => Math.min(1, Math.max(0, 0.5 - d / 4)) * 255;
  const r = PLOTS.roses;
  const wrong = [];
  for (let k = 0; k < n * n; k += 37) {
    const [x, z] = [GROUND.x + (((k % n) + 0.5) / n - 0.5) * GROUND.size, GROUND.z + ((Math.floor(k / n) + 0.5) / n - 0.5) * GROUND.size];
    const lush = Math.max(Math.min(1, Math.max(0, 1 - bedAt(x, z) / 5)), x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 ? 0.6 : 0);
    [near(pathAt(x, z)), near(bedAt(x, z)), lush * 255].forEach((v, c) => Math.abs(data[k * 4 + c] - v) > 1.01 && wrong.push(`${x.toFixed(1)},${z.toFixed(1)}: ${data[k * 4 + c]} for ${v.toFixed(0)}`));
  }
  eq(wrong.slice(0, 5).join(' | '), '');
  ok(took < 500, `${took.toFixed(0)} ms`);
});
