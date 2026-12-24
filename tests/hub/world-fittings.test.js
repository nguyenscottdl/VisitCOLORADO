import { test, ok, eq, near } from './run.js';
import { loadKit, kitFiles } from '../../src/world/kit.js';
import { fittings, joined } from '../../src/world/fittings.js';
import { createTown } from '../../src/world/town.js';
import { WEATHERS } from '../../src/world/weather.js';
import { SITES, siteToWorld } from '../../src/world/sites.js';
import { groundHeight, createWalker } from '../../src/world/walk.js';
import { planTown } from '../../src/world/town.js';

const THREE = await import('three');
const NEW = ['modular_industrial_pipes_01', 'modular_airduct_rectangular_01', 'modular_electric_cables', 'utility_box_02', 'power_box_01', 'industrial_microscope', 'chemistry_set', 'old_military_compressor'];
const FIT = fittings(THREE);
const canvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
const kit = await loadKit(THREE, renderer, { base: '/Assets/World/' });
// a fitting's box where it stands
const boxOf = (p) => {
  const [g] = joined(THREE, kit, [p]);
  g.geometry.computeBoundingBox();
  return joined(THREE, kit, [p]).reduce((b, q) => (q.geometry.computeBoundingBox(), b.union(q.geometry.boundingBox)), g.geometry.boundingBox.clone());
};

test('fittings: the eight models load', () => {
  eq(NEW.filter((id) => !kitFiles().some((f) => f.includes(`/${id}_1k.gltf`))).join(), '', 'not asked for');
  eq(NEW.filter((id) => !kit.model(id)).join(), '', 'not loaded');
  eq(NEW.filter((id) => !Object.values(FIT).flat().some((p) => p.model === id)).join(), '', 'not used');
});

test('fittings: every piece is in its model', () => {
  const lost = Object.values(FIT).flat().filter((p) => !joined(THREE, kit, [p]).length);
  eq(lost.map((p) => `${p.model}/${p.piece}`).join(), '', 'missing');
});

test('fittings: each piece of a pipe, duct or cable meets the next', () => {
  const runs = new Map();
  for (const [id, list] of Object.entries(FIT)) for (const p of list) if (p.run) runs.set(`${id} ${p.run}`, [...(runs.get(`${id} ${p.run}`) ?? []), p]);
  ok(runs.size >= 6, `${runs.size} runs`);
  for (const [name, list] of runs) for (let i = 1; i < list.length; i++) {
    const [a, b] = [boxOf(list[i - 1]), boxOf(list[i])];
    const gap = Math.max(...['x', 'y', 'z'].map((k) => Math.max(a.min[k] - b.max[k], b.min[k] - a.max[k])));
    ok(gap < 0.02, `${name} ${list[i - 1].piece} to ${list[i].piece}: ${gap.toFixed(3)} m apart`);
  }
});

test('fittings: the lab’s stay in its room, and what is on a desk stands on it', () => {
  for (const p of FIT.lab) {
    const b = boxOf(p);
    ok(b.min.x > -6.9 && b.max.x < 6.9 && b.min.z > -5.95 && b.max.z < 5.9 && b.min.y > -0.05 && b.max.y < 3.75, `${p.piece ?? p.model} at ${b.min.toArray().map((v) => v.toFixed(2))} to ${b.max.toArray().map((v) => v.toFixed(2))}`);
    if (p.desk) near(b.min.y, 0.79, 0.03, `${p.piece ?? p.model} on the desk`);
  }
  ok(FIT.lab.filter((p) => p.desk).length >= 12, 'things on the desks');
});

test('fittings: a mirrored piece still faces out', () => {
  const m = new THREE.Matrix4().makeScale(-1, 1, 1);
  const p = { model: 'utility_box_02', m: new THREE.Matrix4() };
  const [a, b] = [p, { ...p, m }].map((q) => joined(THREE, kit, [q])[0].geometry);
  const out = (g) => {
    const [P, N, I] = [g.attributes.position, g.attributes.normal, g.index];
    const v = [0, 1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(P, I.getX(i)));
    const n = new THREE.Vector3().fromBufferAttribute(N, I.getX(0));
    return v[1].sub(v[0]).cross(v[2].sub(v[0])).dot(n);
  };
  ok(out(a) > 0 && out(b) > 0, `${out(a)} ${out(b)}`);
});

test('fittings: drawn in a few calls, only from close by', async () => {
  const c = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas: c, antialias: false });
  r.setSize(200, 130, false);
  const town = createTown(THREE, r, { kit: '/Assets/World/' });
  await town.ready;
  town.setSize(200, 130);
  const at = (id, d) => {
    const s = SITES.find((q) => q.id === id);
    const [x, z] = siteToWorld(s, 0, d);
    town.render({ pos: [x, groundHeight(x, z) + 1.1, z], yaw: s.yaw, pitch: 0, t: 0, still: true, weather: { ...WEATHERS[0], snow: 0, wind: 0, gust: 0, dir: 0 } });
    return town.stats.places.fitted;
  };
  const [close, far, gate] = [at('lab', 3), at('lab', 70), at('gate', 20)];
  town.dispose();
  r.dispose();
  r.forceContextLoss();
  ok(close > 5 && close <= 16, `${close} draws in the lab`);
  eq(far, 0, 'from 70 m');
  ok(gate > 1 && gate <= 9, `${gate} draws at the gate`);
});

test('fittings: the compressor, the pipes and the utility box stop you', () => {
  const s = SITES.find((q) => q.id === 'lab');
  for (const [name, from, to] of [['compressor', [4.1, 3], [4.1, 5.3]], ['pipes', [-4.2, -3], [-6.4, -3]], ['utility box', [4.5, -0.5], [6.4, -0.5]]]) {
    const [a, b] = [siteToWorld(s, ...from), siteToWorld(s, ...to)];
    const w = createWalker({ plan: planTown(3050), x: a[0], z: a[1], yaw: Math.atan2(a[0] - b[0], a[1] - b[1]) });
    let p = w.pose;
    for (let i = 0; i < 180; i++) p = w.step(1 / 60, { fwd: 1 });
    const d = Math.hypot(p.pos[0] - b[0], p.pos[2] - b[1]);
    ok(d > 0.4 && d < 1.6, `${name}: ${d.toFixed(2)} m from its middle`);
  }
});
