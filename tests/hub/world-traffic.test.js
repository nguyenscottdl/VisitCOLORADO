import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { planScenery } from '../../src/world/scenery.js';
import { traffic } from '../../src/world/traffic.js';
import { siteSolids } from '../../src/world/sites.js';
import { SIZES, parked } from '../../src/world/vehicles.js';
import { createForge } from '../../src/world/forge.js';
import { pack, driftsIn } from '../../src/world/make.js';
import * as tiny from '../../src/world/tiny.js';
import { drape } from '../../src/world/drape.js';

let landP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));
const all = async () => traffic(await theLand()).flatMap((g) => g.cars);

test('traffic: some fifty left on the roads, police and army among them', async () => {
  const cars = await all();
  const of = (...types) => cars.filter((c) => types.includes(c.type)).length;
  ok(cars.length >= 45, `${cars.length} vehicles`);
  ok(of('police') >= 5, `${of('police')} police`);
  ok(of('lorry', 'carrier', 'jeep') >= 10, `${of('lorry', 'carrier', 'jeep')} army`);
  ok(new Set(cars.map((c) => c.type)).size >= 9, 'kinds');
  const plan = planScenery(await theLand());
  ok(plan.items.filter((i) => i.id === 'queue').length >= 8, 'built with the scenery');
});

test('traffic: they line the roads, none in another, and leave the middle free', async () => {
  const land = await theLand();
  const cars = await all();
  const corners = ({ type, x, z, turn }, more = 0) => {
    const [w, l] = SIZES[type].map((v) => v / 2 + more);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return [-1, -0.5, 0, 0.5, 1].flatMap((b) => [-1, 0, 1].map((a) => [x + a * w * c + b * l * s, z - a * w * s + b * l * c]));
  };
  const within = ({ type, x, z, turn }, [px, pz]) => {
    const [w, l] = SIZES[type];
    const [dx, dz, c, s] = [px - x, pz - z, Math.cos(turn), Math.sin(turn)];
    return Math.abs(dx * c - dz * s) < w / 2 && Math.abs(dx * s + dz * c) < l / 2;
  };
  const hit = cars.filter((a, i) => cars.some((b, j) => i !== j && corners(a, 0.1).some((p) => within(b, p))));
  ok(!hit.length, `${hit.map((c) => `${c.type} at ${Math.round(c.x)},${Math.round(c.z)}`)}`);
  const far = (c) => Math.min(...land.roads.flatMap((r) => r.points.map(([x, z]) => Math.hypot(x - c.x, z - c.z))));
  ok(cars.every((c) => c.town || far(c) < 9), 'by a road');
  const over = cars.filter((c) => land.roads.some((r) => r.points.some((p) => corners(c).some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 1.15))));
  ok(!over.length, `in the way: ${over.map((c) => `${c.type} at ${Math.round(c.x)},${Math.round(c.z)}`)}`);
});

test('traffic: the streets of the Stacks are full of cars, none in a house, a lamp or a root', async () => {
  const cars = (await all()).filter((c) => c.town);
  ok(cars.length >= 40, `${cars.length} cars`);
  const mine = new Set(cars.map((c) => `${c.x},${c.z}`));
  const solid = [...siteSolids(), ...planScenery(await theLand()).solids].filter((b) => !mine.has(`${b.x},${b.z}`));
  const bad = [];
  for (const c of cars) {
    const [w, l] = SIZES[c.type].map((v) => v / 2);
    const [cs, sn] = [Math.cos(c.turn), Math.sin(c.turn)];
    for (const a of [-1, 0, 1]) for (const b of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) {
      const [x, z] = [c.x + a * w * cs + b * l * sn, c.z - a * w * sn + b * l * cs];
      const hit = solid.find((q) => { const [dx, dz, k, n] = [x - q.x, z - q.z, Math.cos(q.yaw ?? 0), Math.sin(q.yaw ?? 0)]; return Math.abs(dx * k - dz * n) < q.w / 2 && Math.abs(dx * n + dz * k) < q.d / 2; });
      if (hit) { bad.push(`${c.type} ${Math.round(c.x)},${Math.round(c.z)} in ${hit.w.toFixed(1)}x${hit.d.toFixed(1)}`); break; }
    }
  }
  ok(!bad.length, bad.join('; '));
});

test('traffic: each is snowed in: snow lies on its roof and bonnet, and banks against its sides', async () => {
  for (const type of Object.keys(SIZES)) {
    const f = createForge(tiny, 7, { drape: true });
    parked(f, type, 0, 0, 0);
    const { parts, marks } = pack(f);
    const fell = drape(parts, { seed: 3, drifts: driftsIn(marks) });
    const snow = [...parts.filter((p) => p.kind === 'snow'), { position: fell.position }];
    const tops = (list) => list.reduce((m, p) => { for (let i = 1; i < p.position.length; i += 3) m = Math.max(m, p.position[i]); return m; }, -9);
    ok(tops(snow) > (type === 'jeep' ? 0.7 : 1), `${type}: snow up to ${tops(snow).toFixed(2)}`);
    const [w, l] = SIZES[type];
    let beside = 0;
    for (const p of snow) for (let i = 0; i < p.position.length; i += 3) if (Math.abs(p.position[i]) > w / 2 + 0.1 && Math.abs(p.position[i + 2]) < l / 2 && p.position[i + 1] > 0.08) beside++;
    ok(beside > 10, `${type}: ${beside} points of a bank beside it`);
    // its body is as big as it says
    const at = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of parts.filter((q) => ['hull', 'rubber'].includes(q.kind))) for (let i = 0; i < p.position.length; i += 3) (at[0] = Math.min(at[0], p.position[i]), at[1] = Math.max(at[1], p.position[i]), at[2] = Math.min(at[2], p.position[i + 2]), at[3] = Math.max(at[3], p.position[i + 2]));
    ok(at[1] - at[0] < w + 0.35 && at[3] - at[2] < l + 0.35 && at[3] - at[2] > l - 1.2, `${type}: ${(at[1] - at[0]).toFixed(2)} by ${(at[3] - at[2]).toFixed(2)}, not ${w} by ${l}`);
    const tris = parts.reduce((n, p) => n + p.index.length / 3, 0);
    ok(tris < 20000, `${type}: ${tris} triangles`);
  }
});

test('traffic: no car can be seen through: metal all round it, a grille in its nose and a wheel in every arch', async () => {
  const three = await import('https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js');
  const ray = new three.Raycaster();
  for (const type of ['saloon', 'estate', 'hatch', 'pickup', 'police', 'van', 'coach']) {
    const f = createForge(tiny, 7);
    parked(f, type, 0, 0, 0, () => 0, { sink: 0 });
    const made = pack(f);
    const meshes = made.parts.filter((p) => p.kind !== 'snow').map((p) => {
      const g = new three.BufferGeometry();
      g.setAttribute('position', new three.BufferAttribute(p.position, 3));
      g.setIndex(new three.BufferAttribute(p.index, 1));
      return Object.assign(new three.Mesh(g, new three.MeshBasicMaterial()), { name: p.kind });
    });
    const [w, l] = SIZES[type];
    const hit = (from, dir) => (ray.set(new three.Vector3(...from), new three.Vector3(...dir).normalize()), ray.intersectObjects(meshes)[0]);
    const bad = [];
    // from the front, the back, both sides and above, what it meets first is near its own outside
    for (let i = 0; i < 9; i++) for (const y of [0.5, 0.65, 0.78]) for (const k of [-1, 1]) {
      const a = -0.8 + 0.2 * i;
      const end = hit([a * w * 0.42, y, k * 9], [0, 0, -k]);
      if (!end || Math.abs(end.point.z) < l / 2 - 0.55) bad.push(`end ${k} at ${(a * w * 0.42).toFixed(2)},${y}`);
      const flank = hit([k * 9, y, a * l * 0.45], [-k, 0, 0]);
      if (!flank || Math.abs(flank.point.x) < w / 2 - (type === 'coach' ? 0.75 : 0.5)) bad.push(`side ${k} at ${(a * l * 0.45).toFixed(2)},${y}`);
    }
    for (let i = 0; i < 9; i++) for (const x of [-0.3, 0, 0.3]) {
      const top = hit([x, 9, (-0.8 + 0.2 * i) * l * 0.5], [0, -1, 0]);
      if (!top || top.point.y < 0.55) bad.push(`from above at ${x},${((-0.8 + 0.2 * i) * l * 0.5).toFixed(2)}`);
    }
    ok(!bad.length, `${type}: ${bad.slice(0, 5).join('; ')}`);
  }
});

test('army: solid from every side, and no piece of it hangs loose', async () => {
  const three = await import('https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js');
  const ray = new three.Raycaster();
  for (const type of ['lorry', 'carrier', 'jeep']) {
    const f = createForge(tiny, 7);
    parked(f, type, 0, 0, 0, () => 0, { sink: 0 });
    const parts = pack(f).parts.filter((p) => p.kind !== 'snow');
    const meshes = parts.map((p) => {
      const g = new three.BufferGeometry();
      g.setAttribute('position', new three.BufferAttribute(p.position, 3));
      g.setIndex(new three.BufferAttribute(p.index, 1));
      return new three.Mesh(g, new three.MeshBasicMaterial());
    });
    const [w, l] = SIZES[type];
    const hit = (from, dir) => (ray.set(new three.Vector3(...from), new three.Vector3(...dir)), ray.intersectObjects(meshes)[0]);
    const bad = [];
    const ys = { lorry: [0.9, 1.2, 1.44, 1.64, 1.7, 2.1, 2.4], carrier: [1.02, 1.1, 1.18, 1.3, 1.7, 2], jeep: [0.52, 0.6, 0.68] }[type];
    for (let i = 0; i <= 24; i++) for (const y of ys) for (const k of [-1, 1]) {
      const z = (-0.44 + (0.88 * i) / 24) * l;
      // the bonnet and the back of the hull are lower than the rest
      if ((type === 'lorry' && y > 1.6 && (z < -2.1 || (y > 2.2 && Math.abs(z + 0.75) < 0.14))) || (type === 'carrier' && y > 1.25 && z < -1.9)) continue;
      const q = hit([k * 9, y, z], [-k, 0, 0]);
      if (!q || Math.abs(q.point.x) < w / 2 - 0.8) bad.push(`side ${k} at ${z.toFixed(2)},${y}`);
    }
    for (let i = -4; i <= 4; i++) for (const y of ys.slice(0, 6)) for (const k of [-1, 1]) {
      if (y > 1.25 && k < 0) continue;
      const q = hit([i * 0.08 * w, y, k * 9], [0, 0, -k]);
      if (!q || Math.abs(q.point.z) < l / 2 - 0.9) bad.push(`end ${k} at ${(i * 0.09 * w).toFixed(2)},${y}`);
    }
    // pieces that meet: joined corners make a piece, pieces whose boxes touch make one body
    const boxes = parts.flatMap((p) => {
      const at = new Map();
      const root = Int32Array.from({ length: p.position.length / 3 }, (_, i) => i);
      const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
      for (let i = 0; i < root.length; i++) { const k = [0, 1, 2].map((j) => Math.round(p.position[i * 3 + j] * 2000)).join(); at.has(k) ? (root[find(i)] = find(at.get(k))) : at.set(k, i); }
      for (let i = 0; i < p.index.length; i += 3) for (const j of [1, 2]) root[find(p.index[i + j])] = find(p.index[i]);
      const out = new Map();
      for (const i of p.index) { const b = out.get(find(i)) ?? out.set(find(i), [9, 9, 9, -9, -9, -9]).get(find(i)); for (const j of [0, 1, 2]) (b[j] = Math.min(b[j], p.position[i * 3 + j]), b[j + 3] = Math.max(b[j + 3], p.position[i * 3 + j])); }
      return [...out.values()];
    });
    const body = [boxes.reduce((a, b) => ((b[3] - b[0]) * (b[5] - b[2]) > (a[3] - a[0]) * (a[5] - a[2]) ? b : a))];
    let left = boxes.filter((b) => b !== body[0]);
    for (let grew = true; grew; ) {
      grew = false;
      left = left.filter((b) => { const on = body.some((a) => [0, 1, 2].every((j) => a[j] <= b[j + 3] + 0.012 && b[j] <= a[j + 3] + 0.012)); if (on) (body.push(b), (grew = true)); return !on; });
    }
    for (const b of left.slice(0, 4)) bad.push(`loose at ${b.map((v) => v.toFixed(2))}`);
    ok(!bad.length, `${type}: ${bad.length} ${bad.slice(0, 6).join('; ')}`);
  }
});

test('coach: its door is shut', async () => {
  const three = await import('https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js');
  const f = createForge(tiny, 7);
  parked(f, 'coach', 0, 0, 0, () => 0, { sink: 0 });
  const meshes = pack(f).parts.filter((p) => p.kind !== 'snow').map((p) => {
    const g = new three.BufferGeometry();
    g.setAttribute('position', new three.BufferAttribute(p.position, 3));
    g.setIndex(new three.BufferAttribute(p.index, 1));
    return new three.Mesh(g, new three.MeshBasicMaterial());
  });
  const ray = new three.Raycaster();
  const bad = [];
  for (let z = -4.95; z < -3.82; z += 0.05) for (let y = 0.6; y < 2.45; y += 0.1) {
    ray.set(new three.Vector3(9, y, z), new three.Vector3(-1, 0, 0));
    const [hit] = ray.intersectObjects(meshes);
    if (!hit || hit.point.x < 1.02 || hit.point.x > 1.36) bad.push(`${z.toFixed(2)},${y.toFixed(1)}: ${hit?.point.x.toFixed(2)}`);
  }
  eq(bad.length, 0, bad.slice(0, 5).join(' '));
});

test('traffic: no slot between any body and the cab on it', async () => {
  const THREE = await import('three');
  const bad = [];
  for (const type of ['saloon', 'estate', 'hatch', 'pickup', 'police', 'van']) {
    const f = createForge(THREE, 3, { dry: true });
    parked(f, type, 0, 0, 0, () => 0, { sink: 0 });
    const all = f.build().filter(({ kind }) => !/^(blanket|snow|iron|void|rubber)$/.test(kind)).map(({ geometry }) => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
    const box = new THREE.Box3();
    for (const m of all) box.expandByObject(m);
    const ray = new THREE.Raycaster();
    const depth = (o, d) => { ray.set(new THREE.Vector3(...o), new THREE.Vector3(...d)); return ray.intersectObjects(all)[0]?.distance ?? 99; };
    const looks = [];
    // the bed of the pickup and what lies in it are open
    const open = type === 'pickup' ? -0.5 : 9;
    for (let t = 0.04; t < 0.97; t += 0.04) {
      const z = box.min.z + t * (box.max.z - box.min.z);
      if (z < open) looks.push([(y) => [3, y, z], [-1, 0, 0], `right z ${z.toFixed(1)}`], [(y) => [-3, y, z], [1, 0, 0], `left z ${z.toFixed(1)}`]);
      const x = (2 * t - 1) * 0.7 * SIZES[type][0] * 0.5;
      looks.push([(y) => [x, y, box.min.z - 1], [0, 0, 1], `front x ${x.toFixed(1)}`]);
      if (open > 0) looks.push([(y) => [x, y, box.max.z + 1], [0, 0, -1], `back x ${x.toFixed(1)}`]);
    }
    for (const [from, way, say] of looks) {
      const d = Array.from({ length: 42 }, (_, i) => depth(from(0.86 + i * 0.012), way));
      for (let i = 1; i < 41; i++) {
        const [under, over] = [Math.min(...d.slice(Math.max(0, i - 8), i)), Math.min(...d.slice(i + 1, i + 9))];
        if (d[i] > Math.max(under, over) + 0.13 && under < 90 && over < 90 && !(from(0)[0] ** 2 === 9 && over < depth(from(0.7), way) + 0.02)) { bad.push(`${type} ${say} y ${(0.86 + i * 0.012).toFixed(2)} ${(d[i] - Math.max(under, over)).toFixed(2)} deep`); break; }
      }
    }
  }
  ok(!bad.length, `${bad.length}: ${bad.slice(0, 40).join(' | ')}`);
});
