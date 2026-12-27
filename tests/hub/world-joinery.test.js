import { test, ok, eq } from './run.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { createLeaves, createStacks, logsOf, DOORKINDS } from '../../src/world/joinery.js';
import { createStuff } from '../../src/world/stuff.js';
import { createForge } from '../../src/world/forge.js';
import { garland, kneeler } from '../../src/world/chapel.js';
import { vending } from '../../src/world/supplies.js';

const stuff = () => createStuff(THREE, { fogged: (m) => m, keep: (x) => x, flick: { value: 1 }, insideGlow: (m) => m, dry: true });
// the box round all a group draws
function boxOf(group) {
  const box = new THREE.Box3();
  const m = new THREE.Matrix4();
  for (const mesh of group.children) {
    mesh.geometry.computeBoundingBox();
    for (let i = 0; i < mesh.count; i++) (mesh.getMatrixAt(i, m), box.union(mesh.geometry.boundingBox.clone().applyMatrix4(m)));
  }
  return box;
}

test('doors: they fill their frames; steel ones swing in, wood and glass ones slide into the wall', () => {
  for (const kind of DOORKINDS) {
    const leaves = createLeaves(THREE, { stuff: stuff(), doors: [{ matrix: new THREE.Matrix4().makeTranslation(3, 1, 5), kind, w: 1, h: 2.1, tone: 0.8 }] });
    leaves.update([3, 1, 8]);
    const shut = boxOf(leaves.group);
    ok(Math.abs(shut.min.x - 2.5) < 0.05 && Math.abs(shut.max.x - 3.5) < 0.05 && shut.max.y > 3.05 && shut.min.y > 0.98, `${kind}: ${JSON.stringify(shut)}`);
    ok(shut.max.z - shut.min.z < 0.2, `${kind} is flat`);
    leaves.swing(0, 1);
    leaves.update([3, 1, 8]);
    const open = boxOf(leaves.group);
    if (kind === 'metal') ok(open.min.z < 4.2 && open.max.z < 5.2 && open.max.x < 2.85, `${kind} open: ${JSON.stringify(open)}`);
    else ok(open.max.x < 2.75 && open.max.z - open.min.z < 0.2, `${kind} slid: ${JSON.stringify(open)}`);
  }
});

test('doors: one hung without a colour is drawn in its own, never black', () => {
  const l = createLeaves(THREE, { stuff: stuff(), doors: [undefined, 0.5, [1, 0.6, 0.4]].map((tone, i) => ({ matrix: new THREE.Matrix4().makeTranslation(i * 2, 0, 0), kind: 'board', w: 1, h: 2, tone })) });
  l.update([0, 0, 3]);
  for (const m of l.group.children.filter((q) => q.instanceColor)) eq([...m.instanceColor.array.slice(0, 9)].map((v) => v.toFixed(1)).join(), '1.0,1.0,1.0,0.5,0.5,0.5,1.0,0.6,0.4');
});

test('doors: the temple\'s two halves meet in the middle', () => {
  const half = (right) => {
    const l = createLeaves(THREE, { stuff: stuff(), doors: [{ matrix: new THREE.Matrix4().makeTranslation(right ? 0.475 : -0.475, 0, 0), kind: 'temple', w: 0.95, h: 2.9, right }] });
    l.update([0, 0, 3]);
    return l;
  };
  const [a, b] = [half(false), half(true)].map((l) => boxOf(l.group));
  ok(Math.abs(a.max.x) < 0.03 && Math.abs(b.min.x) < 0.03 && Math.abs(a.min.x + 0.95) < 0.03 && Math.abs(b.max.x - 0.95) < 0.03, JSON.stringify([a, b]));
  ok(Math.abs(a.max.y - b.max.y) < 0.01 && Math.abs(a.max.y - 2.9) < 0.06, `${a.max.y} ${b.max.y}`);
});

test('stacks: the logs you take are gone from the top', () => {
  const all = logsOf(6, 4).length;
  eq(all, 22);
  const s = createStacks(THREE, { stuff: stuff(), stacks: [{ matrix: new THREE.Matrix4(), n: 6, rows: 4 }] });
  s.update([0, 0, 2]);
  const high = boxOf(s.group).max.y;
  s.set(0, 11);
  s.update([0, 0, 2]);
  eq(s.group.children[0].count, 11);
  ok(boxOf(s.group).max.y < high - 0.2, 'lower');
  s.set(0, 0);
  s.update([0, 0, 2]);
  eq(s.group.children[0].visible, false);
});

test('vending: the front of a drinks machine has no holes in it', () => {
  const f = createForge(THREE, 5, { dry: true });
  vending(f, [0, 0, 0], 0, { broken: false });
  const meshes = f.build().map(({ geometry }) => new THREE.Mesh(geometry));
  const ray = new THREE.Raycaster();
  const holes = [];
  for (let x = -0.44; x <= 0.441; x += 0.04) for (let y = 0.05; y < 1.85; y += 0.04) {
    ray.set(new THREE.Vector3(x, y, 2), new THREE.Vector3(0, 0, -1));
    const [hit] = ray.intersectObjects(meshes);
    if (!hit || hit.point.z < 0.3) holes.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  eq(holes.length, 0, holes.slice(0, 6).join(' '));
});

test('kneelers: their robes and hoods face out', () => {
  const f = createForge(THREE, 5, { dry: true });
  kneeler(f);
  const { position: p, index } = Object.fromEntries(f.build().filter((q) => q.kind === 'cloth').map(({ geometry: g }) => ['g', { position: g.attributes.position.array, index: g.index.array }])).g;
  const at = (i) => new THREE.Vector3().fromArray(p, i * 3);
  let [out, back] = [0, 0];
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [at(index[t]), at(index[t + 1]), at(index[t + 2])];
    const m = a.clone().add(b).add(c).divideScalar(3);
    if (m.y > 0.45) continue;
    const n = b.sub(a).cross(c.sub(a));
    n.x * m.x + n.z * (m.z - 0.03) > 0 ? (out += n.length()) : (back += n.length());
  }
  ok(out > 20 * back, `${out.toFixed(2)} out, ${back.toFixed(2)} in`);
});

test('christmas tree: the lights and ornaments hang every which way', () => {
  const f = createForge(THREE, 5, { dry: true });
  const { wide, strings, bulbs, hung } = garland(f.r, 21);
  const spread = (a) => { const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length) / m; };
  const cone = (y) => 3.78 * ((1 - Math.min(1, Math.max(0, y / 21))) * 0.98 + 0.05);
  const out = (p) => Math.hypot(p[0], p[2]) / cone(p[1]);
  const over = strings.flat().map((p) => Math.hypot(p[0], p[2]) - wide(p[1], Math.atan2(p[2], p[0])));
  ok(over.filter((d) => d > 0 && d < 0.25).length > 0.95 * over.length, 'the wire lies on the boughs, not in them');
  ok(bulbs.length > 380 && bulbs.length < 700, `${bulbs.length} bulbs`);
  ok(spread(bulbs.map((b) => out(b.at))) > 0.07, `in and out ${spread(bulbs.map((b) => out(b.at))).toFixed(3)}`);
  const up = strings.flatMap((s) => s.slice(1).map((p, i) => p[1] > s[i][1]));
  const share = up.filter(Boolean).length / up.length;
  ok(share > 0.25 && share < 0.75, `${share.toFixed(2)} of the wire climbs`);
  ok(spread(hung.map((q) => q.size)) > 0.25 && new Set(hung.map((q) => q.kind + q.shape)).size >= 6, 'ornaments differ');
  const near = hung.map((q) => Math.min(...hung.filter((o) => o !== q).map((o) => Math.hypot(...o.at.map((v, i) => v - q.at[i])))));
  ok(spread(near) > 0.35, `gaps ${spread(near).toFixed(2)}`);
  for (const p of [...bulbs, ...hung]) ok(p.at[1] > 0.5 && p.at[1] < 21 && Math.hypot(p.at[0], p.at[2]) - Math.max(...[0, 0.4, 0.8].map((up) => wide(p.at[1] + up, Math.atan2(p.at[2], p.at[0])))) < 0.3, `on the tree ${p.at.map((v) => v.toFixed(1))}`);
});
