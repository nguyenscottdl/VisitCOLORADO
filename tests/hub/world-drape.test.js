import { test, ok, eq } from './run.js';
import { drape } from '../../src/world/drape.js';
import { createForge } from '../../src/world/forge.js';
import { pack } from '../../src/world/make.js';
import { duckboards, logPath } from '../../src/world/supplies.js';

const THREE = await import('three');
const laid = (build, o = {}) => {
  const f = createForge(THREE, 3, { drape: true });
  build(f);
  return drape(pack(f).parts, { ground: () => 0, cell: 0.08, ...o });
};
// each vertex of the snow: where it lies, how deep, and the height of what is under it
const verts = (s) => Array.from({ length: s.deep.length }, (_, i) => ({ x: s.position[i * 3], y: s.position[i * 3 + 1], z: s.position[i * 3 + 2], deep: s.deep[i], base: s.position[i * 3 + 1] - s.deep[i] }));
const box = (f) => f.block('stone', [0, 0.6, 0], [2, 1.2, 2], [0, 0, 0], { bevel: 0.02 });

test('drape: snow lies on top of a block and thins to nothing at its edges', () => {
  const top = verts(laid(box)).filter((v) => v.y > 0.9);
  ok(top.length > 100, `${top.length} points`);
  ok(top.every((v) => Math.abs(v.base - 1.2) < 0.03), 'all of it touches the top');
  ok(top.every((v) => Math.abs(v.x) <= 1.01 && Math.abs(v.z) <= 1.01), 'none past the edge');
  ok(Math.max(...top.map((v) => v.deep)) > 0.1, 'deep in the middle');
  ok(top.filter((v) => Math.abs(v.x) > 0.93).every((v) => v.deep < 0.04), 'thin at the rim');
});

test('drape: a way of boards or half-logs lies in the snow and gathers no more of it than the ground beside it', () => {
  for (const [name, way] of [['boards', (f) => duckboards(f, [0, -3], [0, 3], 1.2)], ['logs', (f) => logPath(f, [[0, -3], [0, 3]], 1.4)]]) {
    const s = laid(way);
    const high = s ? Math.max(0, ...verts(s).map((v) => v.y)) : 0;
    ok(high < 0.03, `${name}: ${high.toFixed(2)} m of snow`);
    const f = createForge(THREE, 3);
    way(f);
    const top = Math.max(...pack(f).parts.filter((p) => p.layer === 'main').map((p) => p.position.reduce((m, y, i) => (i % 3 === 1 ? Math.max(m, y) : m), -9)));
    ok(top > 0.015 && top < 0.07, `${name} show ${top.toFixed(3)} m`);
  }
});

test('drape: it banks against the foot of a wall and runs out on the ground', () => {
  const low = verts(laid(box)).filter((v) => v.y < 0.8);
  const near = low.filter((v) => Math.abs(v.x) > 1 && Math.abs(v.x) < 1.15 && Math.abs(v.z) < 0.6);
  ok(near.length && Math.max(...near.map((v) => v.y)) > 0.08, 'a bank at the wall');
  ok(low.filter((v) => Math.abs(v.x) > 2.4).every((v) => v.y < 0.02), 'none far out');
});

test('drape: a drift asked for is one with the bank it joins, and runs down into the ground all round', () => {
  const s = verts(laid(box, { drifts: [[1.6, 0, 0, 1, 2.4, 3, 0.6]] })).filter((v) => v.y < 1.1);
  const beside = s.filter((v) => Math.abs(v.x - 1.3) < 0.25 && Math.abs(v.z) < 0.5);
  ok(Math.max(...beside.map((v) => v.y)) > 0.35, `${Math.max(...beside.map((v) => v.y)).toFixed(2)} m high at the wall`);
  const far = s.filter((v) => v.x > 2.95 || Math.abs(v.z) > 2.4);
  ok(far.every((v) => v.y < 0.01), 'nothing standing at its rim');
  const seen = new Set();
  ok(s.every((v) => { const k = `${v.x.toFixed(2)},${v.z.toFixed(2)}`; return !seen.has(k) && seen.add(k); }), 'one sheet, not two');
});

test('drape: none under a roof, none on a wire, none on a steep side', () => {
  const s = verts(laid((f) => {
    f.block('stone', [0, 3, 0], [3, 0.2, 3]);
    f.block('stone', [0, 0.5, 0], [0.6, 1, 0.6]);
    f.tube('iron', [[-4, 2, 5], [4, 2, 5]], 0.012, 5);
    f.plank('wood', [6, 0, 0], [7, 3, 0], 2, 0.1, { n: [-0.95, 0.3, 0] });
  }));
  ok(!s.some((v) => v.y > 0.95 && v.y < 1.4 && Math.hypot(v.x, v.z) < 0.5), 'the block under the roof stays bare');
  ok(!s.some((v) => v.y > 1.5 && Math.abs(v.z - 5) < 0.3), 'the wire stays bare');
  ok(!s.some((v) => v.x > 6.2 && v.y > 0.8 && v.deep > 0.03), 'the steep board stays bare');
});

test('drape: a bank buries what lies as low as it, cracks and all, dry or deep', () => {
  // boards fallen flat at the foot of a wall, a finger apart
  const build = (f) => {
    f.block('stone', [0, 1, -1.2], [4, 2, 0.4]);
    for (let i = 0; i < 6; i++) f.plank('wood', [-0.5 + i * 0.2, 0.1, -0.8], [-0.5 + i * 0.2, 0.06, 0], 0.17, 0.04);
  };
  const s = laid(build);
  const v = verts(s);
  // the snow's lowest face over (x, z) in dry weather, a third of its depth
  const tri = (x, z) => {
    let best = -Infinity;
    for (let t = 0; t < s.index.length; t += 3) {
      const [a, b, c] = [v[s.index[t]], v[s.index[t + 1]], v[s.index[t + 2]]];
      const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
      if (Math.abs(area) < 1e-9) continue;
      const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area;
      const w = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
      if (u < 0 || w < 0 || u + w > 1) continue;
      best = Math.max(best, [a, b, c].reduce((q, p, i) => q + [1 - u - w, u, w][i] * (p.base + 0.35 * p.deep), 0));
    }
    return best;
  };
  let bare = 0;
  for (let x = -0.55; x < 0.55; x += 0.05) for (let z = -0.7; z < -0.05; z += 0.05) if (!(tri(x, z) > 0.12 - 0.05 * (z + 0.8))) bare++;
  ok(bare === 0, `${bare} spots of board show`);
});

test('drape: snow blown in lies on a floor under a roof and thins out into the room', () => {
  const room = (f) => (f.block('wood', [0, 0.05, 0], [6, 0.1, 6]), f.block('wood', [0, 3, 0], [6, 0.2, 6]));
  const s = laid(room, { rooms: [[0, 0, 6, 6]], blown: { floor: 0.1, at: (x, z) => Math.max(0, 1 - Math.hypot(x + 3, z - 3) / 3) } });
  const on = verts(s).filter((v) => Math.abs(v.x) < 2.8 && Math.abs(v.z) < 2.8 && v.y < 1);
  ok(on.length > 60, `${on.length} points`);
  ok(on.every((v) => Math.abs(v.base - 0.1) < 0.025), 'on the boards');
  ok(!on.some((v) => v.deep > 0.02 && Math.hypot(v.x + 3, v.z - 3) > 3.2), 'none far in');
});

test('drape: what boots can press knows it: the ground, then low things, never a roof', () => {
  const s = laid((f) => (f.block('stone', [0, 1.6, 0], [2, 0.2, 2]), f.block('stone', [0, 0.8, 0], [0.4, 1.6, 0.4]), f.block('stone', [5, 0.15, 0], [2, 0.3, 2])));
  const v = verts(s).map((q, i) => ({ ...q, low: s.low[i] }));
  ok(v.filter((q) => q.base > 1.5).every((q) => q.low === 0), 'the roof');
  ok(v.some((q) => q.base > 0.25 && q.base < 0.35 && q.low === 0.5), 'a low slab');
  ok(v.filter((q) => q.base < 0.02 && Math.abs(q.x) < 2 && q.deep > 0.02).every((q) => q.low === 1), 'the ground');
});

test('drape: the banks follow sloping ground', () => {
  const slope = (x) => 0.3 * x;
  const s = verts(laid((f) => f.block('stone', [0, 0.6, 0], [2, 2.4, 2]), { ground: slope }));
  const banks = s.filter((v) => v.y < 1.2 && Math.abs(v.z) > 1.05);
  ok(banks.length > 40, `${banks.length} points`);
  ok(banks.every((v) => v.base - slope(v.x) < 0.02), 'on the ground, never over it');
});

test('drape: no snow banks up inside a room, only against its outer walls', async () => {
  const { makeThing, things } = await import('../../src/world/make.js');
  const { loadLand } = await import('../../src/world/land.js');
  const { ROOFS } = await import('../../src/world/sites.js');
  const THREE = await import('three');
  const land = await loadLand('/Assets/World/land/');
  for (const id of ['lab', 'camp']) {
  const made = makeThing(THREE, things(land).find((t) => t.it.id === id), (x, z) => land.height(x, z));
  const [[x, z, w, d, t = 0]] = ROOFS[id];
  const [c, n] = [Math.cos(t), Math.sin(t)];
  let [inside, outside] = [0, 0];
  for (const { position: p, deep } of made.parts.filter((q) => q.kind === 'blanket'))
    for (let i = 0; i < deep.length; i++) if (deep[i] > 0.02 && p[i * 3 + 1] < 1.2) { const [a, b] = [p[i * 3] - x, p[i * 3 + 2] - z]; Math.abs(a * c - b * n) < w / 2 - 0.1 && Math.abs(a * n + b * c) < d / 2 - 0.1 ? inside++ : outside++; }
  ok(inside === 0 && outside > 200, `${id}: ${inside} in, ${outside} out`);
  }
});
