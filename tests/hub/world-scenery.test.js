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
  const inside = items.filter((i) => !['graves', 'carpark', 'line', 'bell'].includes(i.id) && SITES.some((s) => Math.hypot(i.x - s.x, i.z - s.z) < s.r));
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
  // the great tree of the shrine is the only one that may
  const hit = items.flatMap((i) => i.keep.filter(([x, z, q]) => trunks.near(x, z, q - 0.5).length > (i.id === 'jinja' ? 1 : 0)).map(() => i.id));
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
  ok(rails.length >= 8, `${rails.length} rails`);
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
  const { items, posts } = planScenery(land);
  const lanterns = [...posts.map(([x, z]) => ({ x, z })), ...items].flatMap((i) => (i.id === 'lantern' || !i.id ? [i] : i.id === 'gateway' ? [i, i] : []));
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
  ok(p.kinds.includes('concrete') && p.kinds.includes('snow'), `made of ${p.kinds}`);
  // only those near you are drawn
  const wood = p.group.children.filter((m) => m.material === stuff.many('one'));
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

test('scenery: the chapel\'s backyard is crowded with gravestones, and you can still get through', async () => {
  const { STONES, PILES, PLOT, lane, YARD } = await import('../../src/world/graves.js');
  const { siteToWorld, SITES } = await import('../../src/world/sites.js');
  const { createWalker } = await import('../../src/world/walk.js');
  const land = await theLand();
  const s = SITES.find((q) => q.id === 'chapel');
  ok(STONES.length > 600, `${STONES.length} stones`);
  // no stone stands in another
  const half = (p) => PLOT[p.kind].map((v) => (v * p.k) / 2);
  const touch = STONES.filter((p, i) => STONES.slice(0, i).some((q) => Math.abs(p.x - q.x) < half(p)[0] + half(q)[0] && Math.abs(p.z - q.z) < half(p)[1] + half(q)[1]));
  eq(touch.length, 0, 'stones in one another');
  ok(STONES.every((p) => p.z < -18.6) && PILES.length > 2, 'all behind the back wall');
  ok(planScenery(land).items.filter((it) => it.id === 'graves').length === 2);
  const w = createWalker({ land });
  let [x, z] = siteToWorld(s, 9, -17);
  w.place(x, z, 0);
  for (const [a, b] of [[9, -19.2], ...Array.from({ length: 18 }, (_, i) => [lane(YARD.back - i * 2), YARD.back - i * 2])].slice(1)) {
    [x, z] = siteToWorld(s, a, b);
    ok(w.fits(x, z, 0.1), `the way is shut at ${a.toFixed(1)}, ${b.toFixed(1)}`);
  }
});

test('signs: each stands alone, none said twice, open to the road or to who drives by', async () => {
  const { planPoles } = await import('../../src/world/poles.js');
  const land = await theLand();
  const { items, tells, posts } = planScenery(land);
  const signs = items.filter((i) => i.id === 'sign' || i.id === 'to-lake');
  // everything on a post by the road: signs, lamps, arrow posts
  const up = [...signs.map((s) => [s.x, s.z, `${s.id} ${s.n ?? ''}`]), ...items.filter((i) => i.id === 'lantern').map((s) => [s.x, s.z, 'lantern']), ...posts.map(([x, z]) => [x, z, 'lamp']), ...planPoles(land).map(([x, , z]) => [x, z, 'arrow'])];
  const close = [];
  for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
    const d = Math.hypot(up[i][0] - up[j][0], up[i][1] - up[j][1]);
    if (d < 9.5) close.push(`${up[i][2]} ${d.toFixed(0)} m from ${up[j][2]} at ${up[i][0].toFixed(0)},${up[i][1].toFixed(0)}`);
  }
  eq(close.length, 0, `${close.length} crowded: ${close.slice(0, 5).join('; ')}`);
  ok(signs.length <= 24, `${signs.length} signs`);
  const twice = tells.filter((a, i) => tells.some((b, j) => j < i && a.says === b.says && Math.hypot(a.x - b.x, a.z - b.z) < 160));
  eq(twice.length, 0, `said twice: ${twice.map((t) => t.says)}`);
  const wrong = [];
  for (const { x, z, yaw, says, faces } of tells) {
    let near = [1e9];
    for (const { points: p } of land.roads) for (let i = 1; i < p.length - 1; i++) {
      const d = Math.hypot(p[i][0] - x, p[i][1] - z);
      if (d < near[0]) near = [d, p[i][0] - x, p[i][1] - z, p[i + 1][0] - p[i - 1][0], p[i + 1][1] - p[i - 1][1]];
    }
    const [d, dx, dz, tx, tz] = near;
    const front = [Math.sin(yaw), Math.cos(yaw)];
    // who drives by on the left has the sign on the left hand and its face before them
    if (faces === 'road' ? (front[0] * dx + front[1] * dz) / d < 0.9 : (() => { const l = Math.hypot(tx, tz); const go = [-front[0], -front[1]]; return Math.abs(go[0] * tx + go[1] * tz) / l < 0.85 || go[1] * -dx - go[0] * -dz < 0; })()) wrong.push(says);
  }
  eq(wrong.length, 0, `turned wrong: ${wrong}`);
});

test('scenery: a gate of two pillars stands over the camp’s road, and you walk through it', async () => {
  const land = await theLand();
  const { items, solids } = planScenery(land);
  const g = items.find((i) => i.id === 'gateway');
  ok(g && Math.hypot(g.x + 22.9, g.z - 68.8) < 3, `at ${g?.x},${g?.z}`);
  const pillars = solids.filter((b) => b.of === 'gateway');
  eq(pillars.length, 4);
  const way = land.roads.find((r) => r.to === 'camp').points;
  ok(way.every(([x, z]) => pillars.every((b) => Math.hypot(b.x - x, b.z - z) > 2.6)), 'a pillar in the road');
});

test('scenery: boards lead from the inn’s door all the way to the road', async () => {
  const { INN_WAY } = await import('../../src/world/stopover.js');
  const { HOMES } = await import('../../src/world/homes.js');
  const { siteToWorld } = await import('../../src/world/sites.js');
  const land = await theLand();
  const inn = HOMES.find((h) => h.id === 'motel');
  const way = INN_WAY.map(([a, b]) => siteToWorld(inn, a, b));
  const last = way.at(-1);
  const off = Math.min(...land.roads.flatMap((r) => r.points.map(([x, z]) => Math.hypot(x - last[0], z - last[1]))));
  ok(off < 5, `ends ${off.toFixed(1)} m from the road`);
  let steep = 0;
  for (let i = 1; i < way.length; i++) steep = Math.max(steep, Math.abs(land.height(...way[i]) - land.height(...way[i - 1])) / Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
  ok(steep < 0.42, `as steep as ${steep.toFixed(2)}`);
});
