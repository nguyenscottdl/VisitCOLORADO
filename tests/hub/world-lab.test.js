import { test, ok } from './run.js';
import * as THREE from 'three';
import { createForge } from '../../src/world/forge.js';
import { lab } from '../../src/world/relics.js';
import { BLOCK } from '../../src/world/hospital.js';
import { SITES, siteSolids, worldToSite } from '../../src/world/sites.js';

const f = createForge(THREE, 3040);
lab(f, () => 0);
const parts = f.build().filter((q) => q.layer === 'main');
const spots = parts.flatMap(({ kind, geometry: g }) => (/snow|blanket|void/.test(kind) ? [] : Array.from({ length: g.attributes.position.count }, (_, i) => [g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)])));

test('lab: its back and its sides have a yard of things before them, no bare wall', () => {
  const { x: X, back, front } = BLOCK;
  for (const [name, out, along, a, b] of [['back', (p) => back - p[2], (p) => p[0], -X, X], ['left', (p) => -X - p[0], (p) => p[2], back, front], ['right', (p) => p[0] - X, (p) => p[2], back, front]]) {
    const n = Math.round((b - a) / 0.5);
    const full = Array(n).fill(0);
    for (const p of spots) if (along(p) > a && along(p) < b && out(p) > 0.35 && out(p) < 5 && p[1] > 0.15 && p[1] < 3.4) full[Math.floor(((along(p) - a) / (b - a)) * n)]++;
    let [gap, worst] = [0, 0];
    for (const v of full) worst = Math.max(worst, (gap = v > 4 ? 0 : gap + 0.5));
    ok(worst < 4.6, `${name}: ${worst} m of it stands bare`);
  }
});

test('lab: the hall of the lift is light, and its walls are more than black', () => {
  const inside = (m) => {
    const [x, y, z] = [12, 13, 14].map((i) => (m.at ?? m.matrix.elements)[i]);
    return Math.abs(x) < 6.8 && Math.abs(z) < 5.9 && y < 3.6 && y > 0;
  };
  const lights = f.marks.filter((m) => inside(m) && ['light', 'lamp'].includes(m.name) && m.colour === 'tube');
  ok(lights.length >= 4, `${lights.length} white lights`);
  ok(!parts.some((q) => q.kind === 'inside'), 'no black sheets for walls');
});

test('lab: you can walk all round it, and its yard stops you', () => {
  const s = SITES.find((q) => q.id === 'lab');
  const solids = siteSolids().map((b) => ({ ...b, at: worldToSite(s, b.x, b.z), turn: b.yaw - s.yaw })).filter((b) => Math.hypot(...b.at) < 40);
  const free = (x, z) => solids.every((b) => {
    const [dx, dz] = [x - b.at[0], z - b.at[1]];
    const [c, q] = [Math.cos(b.turn), Math.sin(b.turn)];
    return Math.abs(dx * c - dz * q) > b.w / 2 + 0.3 || Math.abs(dx * q + dz * c) > b.d / 2 + 0.3;
  });
  ok(!free(5, -11.4) && !free(-3.6, -13), 'the dock and the generator stand in the way');
  // a way from one side to the other round the back, in half metres
  const seen = new Set(['-32,-10']);
  const line = [[-16, -5]];
  let round = false;
  while (line.length && !round) {
    const [x, z] = line.shift();
    if (x > 15.5 && z > -8) round = true;
    for (const [a, b] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
      const [nx, nz] = [x + a, z + b];
      const k = `${nx * 2},${nz * 2}`;
      if (Math.hypot(nx, nz) > 21 || nz > 3 || seen.has(k) || !free(nx, nz)) continue;
      seen.add(k);
      line.push([nx, nz]);
    }
  }
  ok(round, `no way round, ${seen.size} spots reached`);
});

test('lab: a glass room joins the yard to the lobby, the same from both sides, free to walk through', async () => {
  const { deepThing, makeRoom } = await import('../../src/world/make.js');
  const { INSIDES, insideSolids } = await import('../../src/world/rooms.js');
  const { LOCK } = await import('../../src/world/airlock.js');
  const glassOf = (list, z0, y0 = 0) => {
    const box = [1, 1, 1].flatMap(() => [Infinity, -Infinity]);
    for (const { kind, at } of list) if (kind === 'glasspane') for (let i = 0; i < at.length; i += 3) if (Math.abs(at[i]) < LOCK.w / 2 + 0.1) [at[i], at[i + 1] - y0, at[i + 2] - z0].forEach((v, k) => { box[2 * k] = Math.min(box[2 * k], v); box[2 * k + 1] = Math.max(box[2 * k + 1], v); });
    return box.map((v) => v.toFixed(1)).join(' ');
  };
  const out = glassOf(parts.map((q) => ({ kind: q.kind, at: q.geometry.attributes.position.array })), BLOCK.front, 0.05);
  const room = makeRoom(THREE, 'redline');
  const inn = glassOf(room.parts.map((p) => ({ kind: p.kind, at: p.position })), INSIDES.redline.d / 2 - LOCK.d);
  ok(out === inn && !/Inf/.test(out), `${out} outside, ${inn} inside`);
  const s = SITES.find((q) => q.id === 'lab');
  const yard = siteSolids().map((b) => ({ at: worldToSite(s, b.x, b.z), turn: b.yaw - s.yaw, w: b.w, d: b.d })).filter((b) => Math.hypot(...b.at) < 40);
  const walls = insideSolids('redline').map(([x, z, w, d, turn = 0]) => ({ at: [x, z], turn, w, d }));
  const free = (list, x, z) => list.every((b) => { const [dx, dz, c, q] = [x - b.at[0], z - b.at[1], Math.cos(b.turn), Math.sin(b.turn)]; return Math.abs(dx * c - dz * q) > b.w / 2 + 0.3 || Math.abs(dx * q + dz * c) > b.d / 2 + 0.3; });
  for (let z = BLOCK.front + 0.35; z < 12; z += 0.2) ok(free(yard, 0, z), `outside, shut at ${z.toFixed(1)}`);
  for (let z = 3.6; z < INSIDES.redline.d / 2 - 0.35; z += 0.2) ok(free(walls, 0, z), `inside, shut at ${z.toFixed(1)}`);
  ok(!free(yard, 1.7, BLOCK.front + 1.4) && !free(walls, 1.7, 6.1), 'its glass stops you');
});

test('lab: no snow lies in the hall of the lift, under its door or in the glass room, and that door is the one you came through', async () => {
  const { makeThing, things } = await import('../../src/world/make.js');
  const { loadLand } = await import('../../src/world/land.js');
  const land = await loadLand('/Assets/World/land/');
  const made = makeThing(THREE, things(land).find((t) => t.it.id === 'lab' && !t.it.pit), (x, z) => land.height(x, z));
  const [snow, bad] = [made.parts.filter((p) => /snow|blanket/.test(p.kind)), []];
  for (const p of snow) for (let i = 0; i < p.position.length; i += 3) { const [x, y, z] = p.position.slice(i, i + 3); if (y < 2.6 && y > -0.3 && ((Math.abs(x) < 6.5 && z > -5.6 && z < 5.8) || (Math.abs(x) < 2.4 && z > 5 && z < 6.2) || (Math.abs(x) < 1.6 && z > 7.4 && z < 10))) bad.push(`${x.toFixed(1)},${z.toFixed(1)}`); }
  ok(!bad.length, `${bad.length} corners of snow at ${bad.slice(0, 5).join(' ')}`);
  const ray = new THREE.Raycaster();
  const meshes = parts.map((q) => Object.assign(new THREE.Mesh(q.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), { name: q.kind }));
  const at = (x, y) => (ray.set(new THREE.Vector3(x, y, 4), new THREE.Vector3(0, 0, 1)), ray.intersectObjects(meshes)[0]);
  for (const x of [-0.5, 0.5]) for (const y of [0.7, 1.5]) ok(at(x, y)?.object.name === 'armour' && at(x, y).distance < 2, `${at(x, y)?.object.name} at ${x}, ${y}`);
  for (const x of [-2, -1.3, 1.3, 2]) for (const y of [0.4, 1.6, 2.9]) ok(at(x, y)?.distance < 1.95, `open beside the door at ${x}, ${y}`);
});
