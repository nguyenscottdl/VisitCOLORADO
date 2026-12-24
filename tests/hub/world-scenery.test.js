import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { SITES } from '../../src/world/sites.js';
import { planScenery } from '../../src/world/scenery.js';
import { planForest } from '../../src/world/forest.js';
import { createPoles } from '../../src/world/poles.js';
import { createStuff } from '../../src/world/stuff.js';

const THREE = await import('three');
let landP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));

test('scenery: leaves the roads open', async () => {
  const land = await theLand();
  const { solids, items } = planScenery(land);
  ok(items.length >= 20, `${items.length} items`);
  const shut = solids.filter((b) => land.roads.some((r) => r.points.some(([x, z]) => {
    const [dx, dz, c, s] = [x - b.x, z - b.z, Math.cos(b.yaw), Math.sin(b.yaw)];
    return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - b.w / 2), Math.max(0, Math.abs(dx * s + dz * c) - b.d / 2)) < 1.2;
  })));
  ok(!shut.length, `${shut.length} on a road: ${shut.map((b) => [b.x, b.z].map(Math.round))}`);
  const inside = items.filter((i) => SITES.some((s) => Math.hypot(i.x - s.x, i.z - s.z) < s.r));
  ok(!inside.length, `in a place: ${inside.map((i) => i.id)}`);
});

test('scenery: you walk up a log road onto the bridge, and stop at the break; its piers still hold you on the ice', async () => {
  const { createWalker } = await import('../../src/world/walk.js');
  const land = await theLand();
  const { deck } = planScenery(land);
  const shore = land.height(-196, 178.5);
  const w = createWalker({ land, deck, x: -196, z: 162.5, yaw: Math.PI });
  let most = 0;
  let was = w.pose.pos[1];
  for (let i = 0; i < 1600; i++) {
    w.step(0.016, { fwd: 1 });
    most = Math.max(most, w.pose.pos[1] - was);
    was = w.pose.pos[1];
  }
  const [x, y, z] = w.pose.pos;
  ok(z > 186 && z < 191.5 && Math.abs(x + 196) < 2.2, `stopped at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  ok(y - 1.1 > shore + 1.1, `${(y - 1.1 - shore).toFixed(2)} m over the shore`);
  ok(most < 0.05, `a step of ${most.toFixed(2)} m`);
  const low = createWalker({ land, deck, x: -190, z: 189.5, yaw: Math.PI / 2 });
  for (let i = 0; i < 600; i++) low.step(0.016, { fwd: 1 });
  ok(low.pose.pos[0] > -194, `stopped by the pier at ${low.pose.pos[0].toFixed(1)}`);
});

test('scenery: Lantern Row has a big fire in its middle that never dies, and a wood close round it', async () => {
  const { createForge } = await import('../../src/world/forge.js');
  const { things } = await import('../../src/world/make.js');
  const { createWalker } = await import('../../src/world/walk.js');
  const { siteToWorld, worldToSite, siteSolids, ROW } = await import('../../src/world/sites.js');
  const land = await theLand();
  const row = SITES.find((s) => s.id === 'row');
  const f = createForge(THREE, 3);
  things(land).find((q) => q.it.id === 'row').build(f, () => 0);
  const fire = f.marks.find((m) => m.name === 'fire');
  const [fx, , fz] = fire.matrix.elements.slice(12);
  ok(fire.wild && fire.size >= 1.4 && Math.hypot(fx, fz - 2) < 3, `fire of ${fire.size} at ${fx.toFixed(1)}, ${fz.toFixed(1)}`);
  const trunks = planForest(land);
  const [n, near] = [60, 30].map((r) => trunks.near(row.x, row.z, r).length);
  ok(n > 90 && near > 24, `${n} trees within 60 m, ${near} within 30 m`);
  for (const t of trunks.near(row.x, row.z, 30)) {
    const [a, b] = worldToSite(row, t.x, t.z);
    ok(ROW.every(([x, z]) => Math.hypot(a - x, b - z) > 5), `a tree against a cabin at ${a.toFixed(1)}, ${b.toFixed(1)}`);
  }
  // from the trail's end to the fire
  const [sx, sz] = land.roads.find((r) => r.to === 'row').points.at(-1);
  const [tx, tz] = siteToWorld(row, fx, fz);
  const w = createWalker({ plan: { solids: siteSolids() }, land, trunks, x: sx, z: sz, yaw: Math.atan2(-(tx - sx), -(tz - sz)) });
  for (let i = 0; i < 1200; i++) w.step(0.016, { fwd: 1 });
  const d = Math.hypot(w.pose.pos[0] - tx, w.pose.pos[2] - tz);
  ok(d < 3.6 && d > 1, `${d.toFixed(1)} m from the fire`);
});

test('scenery: no tree grows through it', async () => {
  const land = await theLand();
  const { items } = planScenery(land);
  const trunks = planForest(land);
  const hit = items.flatMap((i) => i.keep.filter(([x, z, q]) => trunks.near(x, z, q - 0.5).length).map(() => i.id));
  ok(!hit.length, `trees in ${hit}`);
});

test('scenery: the main road has guardrails and street lamps all the way', async () => {
  const { createForge } = await import('../../src/world/forge.js');
  const land = await theLand();
  const { items, solids } = planScenery(land);
  const sides = items.filter((i) => i.id === 'road');
  const lamps = [];
  for (const it of sides) {
    const f = createForge(THREE, 3);
    it.build(f, (a, b) => land.height(it.x + a, it.z + b) - land.height(it.x, it.z));
    for (const m of f.marks) if (m.name === 'lamp') lamps.push([it.x + m.matrix.elements[12], it.z + m.matrix.elements[14]]);
  }
  ok(lamps.length >= 12, `${lamps.length} lamps`);
  const road = land.roads.find((r) => r.to === 'gate').points.slice(8, -9);
  const far = Math.max(...road.map(([x, z]) => Math.min(...lamps.map((l) => Math.hypot(l[0] - x, l[1] - z)))));
  ok(far < 62, `a stretch ${far.toFixed(0)} m from any lamp`);
  const railed = road.filter(([x, z]) => solids.some((b) => b.rail && Math.hypot(b.x - x, b.z - z) < 7)).length / road.length;
  ok(railed > 0.45, `${(railed * 100).toFixed(0)} % railed`);
});

test('scenery: every guardrail turns its pressed face to the road', async () => {
  const land = await theLand();
  const road = land.roads.find((r) => r.to === 'gate').points;
  const rails = planScenery(land).rails;
  ok(rails.length > 12, `${rails.length} rails`);
  const away = rails.filter(([a, b]) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const face = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const near = road.reduce((q, p) => (Math.hypot(p[0] - mx, p[1] - mz) < Math.hypot(q[0] - mx, q[1] - mz) ? p : q));
    return (near[0] - mx) * face[0] + (near[1] - mz) * face[1] < 0;
  });
  eq(away.length, 0, 'rails showing their backs');
});

test('scenery: lanterns stand along the trails to the camp, the lab, the lake and the chapel', async () => {
  const land = await theLand();
  const lanterns = planScenery(land).items.filter((i) => i.id === 'lantern');
  for (const to of ['camp', 'lab', 'lake', 'chapel']) {
    const road = land.roads.find((r) => r.to === to).points;
    const n = lanterns.filter((l) => road.some(([x, z]) => Math.hypot(x - l.x, z - l.z) < 9)).length;
    ok(n >= 2, `${n} to the ${to}`);
  }
});

test('scenery: marker poles in four states', async () => {
  const land = await theLand();
  const owned = [];
  const stuff = createStuff(THREE, { fogged: (m) => m, keep: (x) => (owned.push(x), x), flick: { value: 1 }, insideGlow() {} });
  const p = createPoles(THREE, land, { stuff });
  ok(p.states.length === 4 && p.states.every((n) => n > 0), `poles by state ${p.states}`);
  ok(p.kinds.includes('wood') && p.kinds.includes('snow'), `made of ${p.kinds}`);
  // only those near you are drawn
  const wood = p.group.children.filter((m) => m.material === stuff.mats.wood);
  const shown = (x, z) => (p.update([x, 0, z]), wood.reduce((n, m) => n + (m.visible ? m.count : 0), 0));
  const [near, none] = [shown(0, 0), shown(1900, 1900)];
  ok(near > 3 && near < 0.6 * p.count && none === 0, `${near} near the landing, ${none} in the far corner, of ${p.count}`);
  p.dispose();
  owned.forEach((o) => o.dispose());
});


test('scenery: a log road’s snow lies on its logs and the ground, boots do not dig it, and you walk on the logs', async () => {
  const land = await theLand();
  const { things, makeThing } = await import('../../src/world/make.js');
  const { softness } = await import('../../src/world/snowpack.js');
  const plan = planScenery(land);
  const all = things(land).filter((t) => t.it.id === 'corduroy');
  eq(all.length, 2);
  const soft = softness(land, plan.logs);
  for (const t of all) {
    const made = makeThing(THREE, t, (x, z) => land.height(x, z));
    const h = land.height(t.it.x, t.it.z);
    const under = (x, z) => land.height(x + t.it.x, z + t.it.z) - h;
    // how high the logs reach over each hand's breadth
    const top = new Map();
    const key = (x, z) => `${Math.round(x / 0.12)},${Math.round(z / 0.12)}`;
    for (const q of made.parts.filter((q) => q.layer === 'main' && /log|bark/.test(q.kind))) {
      const { position: p, index } = q;
      for (let i = 0; i < index.length; i += 3) for (let a = 0; a <= 6; a++) for (let b = 0; a + b <= 6; b++) {
        const [x, y, z] = [0, 1, 2].map((c) => (p[index[i] * 3 + c] * a + p[index[i + 1] * 3 + c] * b + p[index[i + 2] * 3 + c] * (6 - a - b)) / 6);
        top.set(key(x, z), Math.max(top.get(key(x, z)) ?? -9, y));
      }
    }
    let [n, over, most] = [0, 0, 0];
    for (const q of made.parts.filter((q) => /snow|blanket/.test(q.kind))) for (let i = 0; i < q.position.length; i += 3) {
      const [x, y, z] = q.position.slice(i, i + 3);
      const gap = y - Math.max(under(x, z), top.get(key(x, z)) ?? -9);
      n++, (most = Math.max(most, gap));
      if (gap > 0.24) over++;
    }
    ok(n > 1000, `${n} points of snow`);
    eq(over, 0, `points hanging, the worst by ${most.toFixed(2)} m`);
    const mid = t.it.keep[Math.floor(t.it.keep.length / 2)];
    ok(soft(mid[0], mid[1]) < 0.05, `soft ${soft(mid[0], mid[1]).toFixed(2)}`);
    const up = plan.deck(mid[0], mid[1]) - land.height(mid[0], mid[1]);
    ok(up > 0.12 && up < 0.24, `you stand ${up.toFixed(2)} m up`);
  }
});

test('scenery: no fence lets you through where it stands', async () => {
  const { createWalker } = await import('../../src/world/walk.js');
  const { siteSolids, siteToWorld } = await import('../../src/world/sites.js');
  const { FENCES, posts, fallen } = await import('../../src/world/fences.js');
  const land = await theLand();
  const w = createWalker({ land, plan: { solids: siteSolids() } });
  let [n, open] = [0, []];
  const look = (pts, state, place, name) => {
    for (let i = 1; i < pts.length; i++) {
      if (fallen(pts[i - 1], pts[i], state)) continue;
      const [x, z] = place((pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2);
      n++;
      if (w.fits(x, z, 0.1)) open.push(`${name} at ${x.toFixed(0)},${z.toFixed(0)}`);
    }
  };
  for (const s of SITES) for (const [path, style, state] of FENCES[s.id] ?? []) look(posts(path, style), state, (x, z) => siteToWorld(s, x, z), s.id);
  for (const it of planScenery(land).items.filter((q) => q.fence)) look(posts(it.fence[0], it.fence[1]), it.fence[2], (x, z) => [it.x + x, it.z + z], 'roadside');
  ok(n > 50, `${n} spans`);
  const across = planScenery(land).items.filter((q) => q.fence).flatMap((it) => posts(it.fence[0], it.fence[1]).map(([x, z]) => [it.x + x, it.z + z])).filter(([x, z]) => land.roads.some((r) => r.points.some(([a, b]) => Math.hypot(a - x, b - z) < 5)));
  ok(!across.length, `${across.length} posts in a road`);
  ok(!open.length, `${open.length} of ${n} open: ${open.slice(0, 6).join(' | ')}`);
});
