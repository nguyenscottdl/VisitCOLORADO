import { test, ok, eq } from './run.js';
import * as THREE from 'three';
import { createForge } from '../../src/world/forge.js';
import { PORTAL, church } from '../../src/world/chapel.js';
import { room } from '../../src/world/interiors.js';
import { INSIDES } from '../../src/world/rooms.js';
import { makeThing } from '../../src/world/make.js';
import { createEye, insides } from './faces.js';

const FRONT = 12.25;
const { w, h, sill } = PORTAL;
const meshes = (build, seed) => {
  const f = createForge(THREE, seed);
  build(f);
  return f.build().filter((q) => q.layer === 'main' && !/^(blanket|snow|lining|glow:.*)$/.test(q.kind)).map((q) => Object.assign(new THREE.Mesh(q.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), { name: q.kind }));
};
const ray = new THREE.Raycaster();
const look = (list, from, to, far) => {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  ray.set(a, b.sub(a).normalize());
  ray.far = far;
  return ray.intersectObjects(list)[0];
};

test('temple: from all round it no wall, roof or beam is seen from behind', () => {
  const eye = createEye(THREE);
  const { parts } = makeThing(THREE, { it: { id: 'chapel', x: 0, z: 0, yaw: 0, r: 26 }, build: (f) => church(f), n: 1 }, () => 0);
  // not from inside the gate's lowest roof
  const free = ([x, y, z]) => y < 4 || Math.max(Math.abs(x), Math.abs(z - 9)) > 3.3;
  const got = insides(eye, parts, { step: 5, out: 5, high: [1.1, 6], least: 110, free });
  eye.dispose();
  eq(got.slice(0, 8).map((q) => `${q.kind} ${q.n}px at ${q.at} from ${q.from}`).join(' | '), '');
});

test('temple: nothing stands in its doorway, from outside or in', () => {
  const [out, inside] = [meshes(church, 3050), meshes((f) => room(f, 'chapel'), 3051)];
  const bad = [];
  const front = INSIDES.chapel.d / 2;
  for (let x = -w / 2 + 0.08; x < w / 2; x += 0.17) for (let y = 0.25; y < h - 0.06; y += 0.2) {
    const a = look(out, [x, sill + y, FRONT + 1.5], [x, sill + y, FRONT], 1.46);
    if (a) bad.push(`out ${a.object.name} ${x.toFixed(2)},${y.toFixed(2)}`);
    const b = look(inside, [x, y, front - 1.2], [x, y, front], 1.15);
    if (b) bad.push(`in ${b.object.name} ${x.toFixed(2)},${y.toFixed(2)}`);
  }
  eq(bad.slice(0, 6).join(' | '), '', `${bad.length} looks stopped`);
});

test('temple: the ground goes on from the steps in under the door', () => {
  const out = meshes(church, 3050);
  const gaps = [];
  for (const x of [-0.7, 0, 0.7]) for (let z = FRONT + 1.3; z > FRONT - 0.7; z -= 0.05) {
    const q = look(out, [x, 1.6, z], [x, 0, z], 3);
    if (!q || q.point.y < 0.05 || q.point.y > sill + 0.08) gaps.push(`${x},${z.toFixed(2)}: ${q?.point.y.toFixed(2)}`);
  }
  eq(gaps.slice(0, 6).join(' | '), '');
});
