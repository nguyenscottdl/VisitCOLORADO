import { test, ok, eq } from './run.js';
import * as tiny from '../../src/world/tiny.js';
import { createForge } from '../../src/world/forge.js';
import { pack } from '../../src/world/make.js';
import { loadLand } from '../../src/world/land.js';
import { planScenery } from '../../src/world/scenery.js';
import { buildings, mainsPole } from '../../src/world/mains.js';

let made = null;
const plan = () => (made ??= (async () => { const land = await loadLand('/Assets/World/land/'); return { land, P: planScenery(land) }; })());

test('mains: every house with electricity has its cable, and all of it hangs together', async () => {
  const { P } = await plan();
  const { poles, houses, missing } = P.mains;
  eq(missing.map((b) => b.id).join(), '', 'no cable');
  ok(houses.length >= 24, `${houses.length} houses`);
  for (const id of ['motel', 'store', 'fuel', 'square-hall2', 'row-3', 'camp-bath', 'halfway-signal1']) eq(poles.flatMap((p) => p.drops).filter((d) => d.house.id === id).length, 1, id);
  const seen = new Set([0]);
  for (let more = true; more; ) { more = false; poles.forEach((p, i) => p.to.forEach((j) => { if (seen.has(i) !== seen.has(j)) (seen.add(i), seen.add(j), (more = true)); })); }
  eq(poles.map((p, i) => (seen.has(i) ? '' : `${p.line} ${p.x.toFixed(0)},${p.z.toFixed(0)}`)).filter(Boolean).join('; '), '', 'on their own');
});

test('mains: no pole on a road or in a house, no wire in a roof or low over the ground', async () => {
  const { land, P } = await plan();
  const all = buildings();
  const bad = [];
  for (const p of P.mains.poles) {
    if (land.roads.some((r) => r.points.some(([a, b]) => Math.hypot(a - p.x, b - p.z) < 3.6))) bad.push(`road ${p.line} ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
    for (const b of all) { const [dx, dz, c, s] = [p.x - b.x, p.z - b.z, Math.cos(b.yaw), Math.sin(b.yaw)]; if (Math.abs(dx * c - dz * s) < b.w / 2 + 0.4 && Math.abs(dx * s + dz * c) < b.d / 2 + 0.4) bad.push(`in ${b.id}`); }
    for (const { from, at, sag, house } of p.drops) for (let t = 0.05; t < 1; t += 0.05) {
      const [x, y, z] = [0, 1, 2].map((k) => from[k] + (at[k] - from[k]) * t - (k === 1 ? 4 * sag * t * (1 - t) : 0));
      if (y - land.height(x, z) < 2) bad.push(`${house.id} ${(y - land.height(x, z)).toFixed(1)} m up`);
      for (const b of all) if (b !== house && b.id !== house.id) { const [dx, dz, c, s] = [x - b.x, z - b.z, Math.cos(b.yaw), Math.sin(b.yaw)]; if (Math.abs(dx * c - dz * s) < b.w / 2 && Math.abs(dx * s + dz * c) < b.d / 2 && y < land.height(b.x, b.z) + b.h + 0.5 * b.rise) bad.push(`${house.id} through ${b.id}`); }
    }
  }
  eq([...new Set(bad)].join('; '), '');
});

test('mains: a pole with its wires is light, and its cables end on arms at the walls', async () => {
  const { P } = await plan();
  const i = P.mains.poles.findIndex((p) => p.drops.length && p.to.length);
  const f = createForge(tiny, 5, { drape: true });
  mainsPole(f, P.mains, i);
  const parts = pack(f).parts;
  const tris = parts.reduce((n, p) => n + p.index.length / 3, 0);
  ok(tris < 16000, `${tris}`);
  const p = P.mains.poles[i];
  for (const { at } of p.drops) {
    const q = [at[0] - p.x, at[1] - p.y, at[2] - p.z];
    ok(parts.some((m) => m.kind === 'china' && Array.from({ length: m.position.length / 3 }, (_, k) => Math.hypot(m.position[k * 3] - q[0], m.position[k * 3 + 1] - q[1], m.position[k * 3 + 2] - q[2])).some((d) => d < 0.15)), 'an insulator where it ends');
  }
});
