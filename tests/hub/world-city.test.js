import { test, ok, eq } from './run.js';
import * as THREE from 'three';
import { loadLand } from '../../src/world/land.js';
import { SITES, TOWERS, OUTER, siteToWorld, siteSolids } from '../../src/world/sites.js';
import { HOUSES, QUARTERS, inHouse } from '../../src/world/cityplan.js';
import { HOMES } from '../../src/world/homes.js';
import { LABCAMP } from '../../src/world/campplan.js';
import { things, makeThing } from '../../src/world/make.js';
import { planForest } from '../../src/world/forest.js';

const land = await loadLand('/Assets/World/land/');
const s = SITES.find((q) => q.id === 'stacks');
const high = (x, z) => land.height(...siteToWorld(s, x, z));
const corners = ([x, z, w, d, , t], room = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * (w / 2 + room), b * (d / 2 + room)]).map(([a, b]) => [x + a * Math.cos(t) + b * Math.sin(t), z - a * Math.sin(t) + b * Math.cos(t)]);
// whether two turned blocks meet
const meet = (p, q) => [p, q].every((r) => [r[5], r[5] + Math.PI / 2].every((t) => {
  const on = (c) => c.map(([x, z]) => x * Math.cos(t) - z * Math.sin(t));
  const [a, b] = [on(corners(p)), on(corners(q))];
  return Math.max(...a) > Math.min(...b) + 0.02 && Math.max(...b) > Math.min(...a) + 0.02;
}));

test('city: small houses in streets, whole towers behind, none as tall as the monolith', () => {
  ok(QUARTERS.flat().length >= 14 && QUARTERS.flat().every((h) => h[4] <= 36), `${QUARTERS.flat().length} houses in the streets`);
  const tall = [...TOWERS, ...OUTER].map((t) => t[4]);
  ok(Math.max(...tall) < 160, `the tallest is ${Math.max(...tall)}`);
  ok(tall.reduce((a, b) => a + b, 0) / tall.length < 95, 'on the whole much lower');
});

test('city: nothing stands in anything, nor in the road', () => {
  const all = [...HOUSES, ...[...TOWERS, ...OUTER].map(([x, z, w, d, h, t]) => [x, z - 66, w, d, h, t])];
  HOUSES.forEach((h, i) => all.slice(i + 1).forEach((q) => ok(!meet(h, q), `${h.slice(0, 2).map(Math.round)} in ${q.slice(0, 2).map(Math.round)}`)));
  for (const h of HOUSES) for (const c of LABCAMP.solids) ok(!meet(h, [c[0], c[1], c[2], c[3], 1, c[4]]), `${h.slice(0, 2).map(Math.round)} in the camp's ${c[5]}`);
  const road = land.roads.find((r) => r.to === 'stacks').points;
  for (const [x, z] of road) for (const h of HOUSES) for (const [a, b] of [...corners(h, 0.4), [h[0], h[1]]]) ok(Math.hypot(siteToWorld(s, a, b)[0] - x, siteToWorld(s, a, b)[1] - z) > 4.4, `${h.slice(0, 2).map(Math.round)} in the road`);
});

test('city: no house of the town stands in another place', () => {
  for (const [x, z] of HOUSES) {
    const p = siteToWorld(s, x, z);
    const in_ = [...SITES, ...HOMES].find((q) => q.id !== 'stacks' && Math.hypot(q.x - p[0], q.z - p[1]) < q.r + 14);
    ok(!in_, `the house at ${Math.round(x)}, ${Math.round(z)} stands in ${in_?.id}`);
  }
});

test('city: every front stands level with its street, every roof clear of the hill', () => {
  for (const h of HOUSES) {
    const [bl, br, fr, fl] = corners(h);
    const at = high((fl[0] + fr[0]) / 2, (fl[1] + fr[1]) / 2);
    for (const c of [fl, fr]) ok(Math.abs(high(...c) - at) < 1.5, `${h.slice(0, 2).map(Math.round)}: its street falls ${(high(...c) - at).toFixed(1)}`);
    for (const c of [bl, br]) ok(high(...c) < at + h[4] - 2, `${h.slice(0, 2).map(Math.round)}: hill ${(high(...c) - at).toFixed(1)} of ${h[4]}`);
  }
});

test('city: you cannot walk through a house, no tree grows in one', () => {
  const solid = siteSolids();
  for (const h of HOUSES) {
    const [x, z] = siteToWorld(s, h[0], h[1]);
    ok(solid.some((b) => Math.hypot(b.x - x, b.z - z) < 0.5 && b.w >= h[2]), `${h.slice(0, 2).map(Math.round)}`);
  }
  const { data } = planForest(land);
  let n = 0;
  for (let i = 0; i < data.length; i += 6) {
    const [dx, dz] = [data[i] - s.x, data[i + 2] - s.z];
    if (Math.hypot(dx, dz) < 200 && inHouse(dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw), dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw), 1)) n++;
  }
  ok(!n, `${n} trees in houses`);
});

test('city: it costs no more than the broken towers did', () => {
  const ground = (x, z) => land.height(x, z);
  const made = things(land).filter((q) => ['quarter', 'towers'].includes(q.it.id)).map((q) => makeThing(THREE, q, ground));
  const count = (key) => made.reduce((a, m) => a + (key === 'away' && m.whole ? m.whole.away.length / 3 : m.parts.reduce((t, p) => t + (p[key] ?? p.index).length / 3, 0)), 0);
  ok(made.length === 4, `${made.length} pieces`);
  ok(count('index') < 520000 && count('away') < 40000, `${count('index')} triangles, ${count('away')} from afar`);
});

test('city: no building hangs over its ground', async () => {
  const { footing } = await import('../../src/world/city.js');
  const bad = [];
  const all = [...HOUSES.map((h) => [...h, 0]), ...[...TOWERS, ...OUTER].map((t) => [t[0], t[1] - 66, ...t.slice(2), 1])];
  for (const [x, z, w, d, , t, , far] of all) {
    const { y, low } = footing(high, x, z, w, d, t);
    const c = corners([x, z, w, d, 0, t]).map(([a, b]) => high(a, b) - y);
    const front = Math.max(...c.slice(2)) - Math.min(...c.slice(2));
    if (Math.min(...c) < 0.3 - low || Math.min(...c) < (far ? -6 : -4.5) || front > (far ? 5 : 2.4)) bad.push(`${x.toFixed(0)},${z.toFixed(0)}: ${c.map((v) => v.toFixed(1))}`);
  }
  ok(!bad.length, bad.join(' | '));
});

test('city: steps to every shop door that stands above its street', async () => {
  const { doorsteps, cityDeck } = await import('../../src/world/cityfloor.js');
  const all = doorsteps(land);
  ok(all.length > 20, `${all.length} doors`);
  const bad = [];
  for (const q of all) {
    // up from the street to the door in steps no higher than a stair's
    const at = (o) => { const [x, z] = siteToWorld(s, q.x + o * Math.sin(q.turn), q.z + o * Math.cos(q.turn)); return Math.max(land.height(x, z), cityDeck(land, x, z)); };
    if (Math.abs(at(0.35) - q.y) > 0.24) bad.push(`${q.name}: ${(q.y - at(0.35)).toFixed(2)} below its door`);
    for (let o = 0.35; o < 4; o += 0.1) if (at(o) - at(o + 0.1) > 0.24) bad.push(`${q.name}: a step of ${(at(o) - at(o + 0.1)).toFixed(2)}`);
  }
  ok(!bad.length, bad.join(' | '));
});

test('park: it stands on its ground, hangs together and costs little', async () => {
  const [{ createForge }, { pack }, { touching, built }, tiny, { CORNERS, parkPart, arcade }, { PARK }] = await Promise.all(['../../src/world/forge.js', '../../src/world/make.js', './touch.js', '../../src/world/tiny.js', '../../src/world/citypark.js', '../../src/world/cityplan.js'].map((p) => import(p)));
  for (const n of [0, 1, 2, 3]) {
    const [a, b] = n < 3 ? CORNERS[n] : [PARK.arch.x, PARK.arch.z];
    const h = high(a, b);
    const under = (x, z) => high(a + x, b + z) - h;
    const { f, wires } = built(() => createForge(tiny, 7 + n, { dry: true }), n < 3 ? parkPart(n) : (g) => arcade(g, PARK.arch.w, (x, z) => high(a + x * Math.cos(PARK.arch.turn), b - x * Math.sin(PARK.arch.turn)) - h), under);
    const parts = pack(f).parts;
    const tris = parts.reduce((t, p) => t + p.index.length / 3, 0);
    ok(tris < 190000, `part ${n}: ${tris} triangles`);
    const { loose } = touching(parts.filter((p) => !p.kind.startsWith('glow:fairy')), under, wires);
    ok(!loose.length, `part ${n}: ${loose.slice(0, 12).map((q) => JSON.stringify(q)).join(' | ')}`);
  }
});

test('city: no tree or rock in its streets', async () => {
  const { inTown } = await import('../../src/world/sites.js');
  const { data } = planForest(land);
  let n = 0;
  for (let i = 0; i < data.length; i += 6) if (inTown(data[i], data[i + 2], 0)) n++;
  ok(!n, `${n} trees`);
});

test('arch: it stands square across the street up through the shops', async () => {
  const { PARK, PAVED } = await import('../../src/world/cityplan.js');
  const [[a, b]] = PAVED;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const { x, z, turn, w } = PARK.arch;
  const along = (Math.cos(turn) * (b[0] - a[0]) - Math.sin(turn) * (b[1] - a[1])) / l;
  ok(Math.abs(along) < 0.03, `its beam runs ${along.toFixed(2)} along the street`);
  // a foot on either pavement
  const { pavedAt } = await import('../../src/world/cityplan.js');
  for (const k of [-1, 1]) ok(pavedAt(x + k * (w / 2) * Math.cos(turn), z - k * (w / 2) * Math.sin(turn)) > 0.9, `foot ${k}`);
});

test('pavements: of their own stone, and no road comes up through them', async () => {
  const [{ createForge }, { pack }, tiny, { pavements }, { PAVED }] = await Promise.all(['forge.js', 'make.js', 'tiny.js', 'citypark.js', 'cityplan.js'].map((p) => import(`../../src/world/${p}`)));
  const h = high(0, 0);
  const f = createForge(tiny, 7, { dry: true });
  pavements([0, 0])(f, (x, z) => high(x, z) - h);
  const { parts } = pack(f);
  ok(!parts.some((p) => p.kind === 'slab'), 'paved in the cracked stuff of the road');
  const meshes = parts.map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.position), 3));
    g.setIndex([...p.index]);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
    m.updateMatrixWorld();
    return m;
  });
  const ray = new THREE.Raycaster();
  const low = [];
  for (const [a, b, n, w] of PAVED) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0.7; s < l - 0.5; s += 1.7) for (const v of [0.13, 0.41, 0.77]) {
      const [x, z] = [a[0] + ((b[0] - a[0]) * s) / l + n[0] * v * w, a[1] + ((b[1] - a[1]) * s) / l + n[1] * v * w];
      ray.set(new THREE.Vector3(x, 60, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(meshes)[0];
      const over = (hit ? hit.point.y : -99) - (high(x, z) - h);
      if (over < 0.06) low.push(`${x.toFixed(1)},${z.toFixed(1)}: ${over.toFixed(2)}`);
    }
  }
  eq(low.length, 0, low.slice(0, 8).join(' | '));
});
