import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { createWalker, WALK } from '../../src/world/walk.js';
import * as THREE from 'three';
import { createStuff } from '../../src/world/stuff.js';
import { TERMINAL } from '../../src/world/forecourt.js';

// ---- the lift ----

test('below: the lift eases off, runs down its chain and sets down, and comes back up', async () => {
  const { createLift, LIFT } = await import('../../src/world/lift.js');
  const lift = createLift();
  eq(lift.side, 'top');
  eq(lift.depth, 0);
  for (const [way, end, to] of [['bottom', LIFT.depth, 1], ['top', 0, -1]]) {
    ok(lift.ride(), 'it sets off');
    ok(!lift.ride(), 'once');
    let [t, was, fastest, first] = [0, lift.depth, 0, 0];
    while (lift.moving && t < 60) {
      lift.step(1 / 60);
      t += 1 / 60;
      const v = ((lift.depth - was) * 60) * to;
      ok(v >= -1e-6, `never back at ${t.toFixed(2)}`);
      if (t < 0.3) first = Math.max(first, v);
      fastest = Math.max(fastest, v);
      was = lift.depth;
    }
    eq(lift.side, way);
    ok(Math.abs(lift.depth - end) < 1e-6, `ends at ${lift.depth}`);
    ok(t > 14 && t < 30, `took ${t.toFixed(1)} s`);
    ok(first < 1.2 && fastest < 9, `gently: ${first.toFixed(2)} then ${fastest.toFixed(1)} m/s`);
  }
});

test('below: the lamp swings while the cage runs and settles after', async () => {
  const { createLift } = await import('../../src/world/lift.js');
  const lift = createLift();
  lift.ride();
  let most = 0;
  while (lift.moving) (lift.step(1 / 60), (most = Math.max(most, Math.hypot(...lift.swing))));
  ok(most > 0.05 && most < 0.5, `swings to ${most.toFixed(2)}`);
  for (let i = 0; i < 60 * 25; i++) lift.step(1 / 60);
  ok(Math.hypot(...lift.swing) < 0.03, 'and hangs still');
  const calm = createLift();
  calm.ride({ still: true });
  calm.step(1 / 60);
  ok(!calm.moving && calm.side === 'bottom' && Math.hypot(...calm.swing) === 0, 'still: there at once');
});

test('below: the lever goes over and the doors shut before the cage moves, and they open at the end', async () => {
  const { createLift } = await import('../../src/world/lift.js');
  const lift = createLift();
  eq(`${lift.arm} ${lift.gate}`, '0 0');
  lift.ride();
  while (lift.depth === 0) lift.step(1 / 60);
  ok(lift.arm === 1 && lift.gate === 1, `off with the lever at ${lift.arm}, the doors at ${lift.gate}`);
  while (lift.moving) (lift.step(1 / 60), ok(lift.depth === lift.deep || lift.gate === 1, 'shut all the way'));
  for (let i = 0; i < 80; i++) lift.step(1 / 60);
  eq(`${lift.arm} ${lift.gate}`, '1 0');
});

test('below: the lab lift is a closed cabin of steel with buttons, its doors as wide as the way in', async () => {
  const { deepThing } = await import('../../src/world/make.js');
  const THREE = await import('three');
  const mesh = (id, x = 0, z = 0) => deepThing(THREE, id).parts.map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
    g.setIndex(new THREE.BufferAttribute(p.index, 1));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.position.set(x, 0, z);
    m.updateMatrixWorld();
    return Object.assign(m, { name: p.kind });
  });
  const cabin = mesh('cabin');
  const ray = new THREE.Raycaster();
  const cast = (list, d, y = 1.1) => (ray.set(new THREE.Vector3(0, y, 0), new THREE.Vector3(...d).normalize()), ray.intersectObjects(list)[0]);
  let open = 0;
  for (let a = 0; a < 6.28; a += 0.05) for (const y of [0.2, 1.1, 2]) {
    const d = [Math.sin(a), 0, Math.cos(a)];
    const front = d[2] > 0 && Math.abs(d[0] / d[2]) < 0.82;
    const hit = cast(cabin, d, y);
    if (!front) ok(hit?.distance < 1.6, `a gap at ${a.toFixed(2)}, ${y} m up`);
    else if (!hit || hit.distance > 1.7) open++;
  }
  ok(open > 40, 'open in front');
  ok(cast(cabin, [0, 1, 0]).distance < 1.4 && cast(cabin, [0, -1, 0]).distance < 1.12, 'a ceiling and a floor');
  ok(cabin.some((m) => m.name === 'glow:tube'), 'lit from its ceiling');
  const { panes } = await import('../../src/world/levers.js');
  ok(panes(0).every(([x]) => Math.abs(x) > 0.82 + 0.19), 'out of the way when open');
  const shut = panes(1).flatMap(([x, z, , inner]) => mesh(inner ? 'cabinpane' : 'cabindoor', x, z));
  for (const x of [-0.7, -0.4, -0.05, 0.05, 0.4, 0.7]) for (const y of [-0.8, -0.3, 0.9]) ok(ray.set(new THREE.Vector3(x, 1.1 + y, 0), new THREE.Vector3(0, 0, 1)) ?? ray.intersectObjects(shut)[0], `the doors shut at ${x}, ${y}`);
});

test('below: at each lift you are told of its lever, in the lab of its button, within reach', async () => {
  const { createMine } = await import('../../src/terminal/mine.js');
  const { SHAFTS, SITES, siteToWorld } = await import('../../src/world/sites.js');
  const land = await loadLand('/Assets/World/land/');
  const top = createWalker({ land, x: 0, z: 0 });
  const mine = createMine({ land, top });
  for (const s of SHAFTS.filter((q) => q.site !== 'tarn')) {
    const at = SITES.find((q) => q.id === s.site);
    const [x, z] = siteToWorld(at, s.x, s.z);
    top.place(x, z, at.yaw, land.height(at.x, at.z) + s.floor);
    const { text, hand } = mine.offer();
    ok((s.site === 'lab' ? /button/ : /lever/).test(text), `${s.site}: ${text}`);
    ok(Math.hypot(hand.x - x, hand.z - z) < 1.45 && Math.abs(hand.y - top.pose.pos[1]) < 0.7, `${s.site}: at hand`);
  }
});

// ---- the cave ----

const rays = async (made, box = null) => {
  const THREE = await import('three');
  const meshes = made.flatMap((m) => m.parts).filter((p) => p.layer === 'main').map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
    const near = !box ? p.index : p.index.filter((_, i) => {
      const t = i - (i % 3);
      return [0, 1, 2].every((c) => {
        const v = [0, 1, 2].map((k) => p.position[p.index[t + k] * 3 + c]);
        return Math.min(...v) < box[c * 2 + 1] && Math.max(...v) > box[c * 2];
      });
    });
    g.setIndex(new THREE.BufferAttribute(near, 1));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.kind = p.kind;
    return m;
  });
  // the first thing met from a point along a direction: how far, and its kind
  return (from, dir, far = 400) => {
    const [h] = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...dir).normalize(), 0, far).intersectObjects(meshes);
    return h ? { d: h.distance, kind: h.object.kind } : null;
  };
};
let below = null;
const theDeep = () => (below ??= (async () => {
  const THREE = await import('three');
  const { deepThings } = await import('../../src/world/make.js');
  return deepThings(THREE);
})());

test('below: the cave is huge and closed: rock overhead and all round, open only at the light', async () => {
  const { CAVE, caveLand } = await import('../../src/world/cave.js');
  const at = await rays((await theDeep()).filter((m) => m.id === 'cavern'));
  const land = caveLand();
  const holes = [];
  let high = 0;
  for (let x = -70; x <= 70; x += 20)
    for (let z = -10; z <= 190; z += 20) {
      const y = land.height(x, z);
      if (land.rim(x, z) > 0.8) continue;
      const up = at([x, y + 1.5, z], [0.001, 1, 0.001]);
      if (!up) holes.push(`${x},${z}`);
      else high = Math.max(high, up.d);
    }
  ok(high > 80, `${high.toFixed(0)} m high`);
  ok(holes.length <= 2, `open at ${holes.join(' ')}`);
  let wide = 1e9;
  for (let a = 0; a < 6.28; a += 0.4) {
    const h = at([CAVE.x, 30, CAVE.z], [Math.cos(a), 0, Math.sin(a)]);
    ok(h, `walled at ${a.toFixed(1)}`);
    wide = Math.min(wide, h.d);
  }
  ok(wide > 70, `${wide.toFixed(0)} m to the nearest wall`);
});

test('below: the lake house lift sets down in rock at the end of a small mining tunnel, far from the cathedral', async () => {
  const { FEET, caveLand } = await import('../../src/world/cave.js');
  const { CHURCH } = await import('../../src/world/cathedral.js');
  const { TUNNELS } = await import('../../src/world/drifts.js');
  const foot = FEET.find((q) => q.id === 'tarn');
  const t = TUNNELS.find((q) => q.id === 'tarn');
  ok(caveLand().rim(foot.x, foot.z) > 1.2, 'outside the cave');
  ok(Math.hypot(foot.x, foot.z - CHURCH.z) > 130, `${Math.hypot(foot.x, foot.z - CHURCH.z).toFixed(0)} m from the portal`);
  ok(t.long > 55 && t.long < 95, `${t.long.toFixed(0)} m of tunnel`);
});

test('below: the cathedral stands on a crag, not on walls', async () => {
  const { RAISED, STAIR } = await import('../../src/world/cave.js');
  const { CHURCH } = await import('../../src/world/cathedral.js');
  const at = await rays((await theDeep()).filter((m) => m.id === 'cavern'));
  const [seen, reach] = [[], []];
  // level looks at its foot from both sides and the front
  for (const y of [1.5, 3.5, 5.5]) {
    for (let z = RAISED.z0 + 6; z < RAISED.z1 - 4; z += 7) for (const k of [-1, 1]) {
      const h = at([k * (RAISED.x + 26), y, z], [-k, 0, 0], 60);
      seen.push(h?.kind ?? 'open');
      if (h) reach.push(h.d);
    }
    for (let x = STAIR.x + 8; x < RAISED.x; x += 4) for (const k of [-1, 1]) seen.push(at([k * x, y, STAIR.z0 - 9], [0, 0, 1], 60)?.kind ?? 'open');
  }
  const rock = seen.filter((q) => q === 'cavern').length;
  ok(rock > 0.95 * seen.length, `${rock} of ${seen.length} are rock: ${[...new Set(seen)]}`);
  ok(Math.max(...reach) - Math.min(...reach) > 4, 'and rough');
  ok(CHURCH.y > 14, 'high over the cave');
});

test('below: long stone steps climb the hill, with no rock standing in them', async () => {
  const { STAIR, TREADS, caveDeck } = await import('../../src/world/cave.js');
  const { CHURCH } = await import('../../src/world/cathedral.js');
  ok(TREADS.length > 70 && STAIR.z1 - STAIR.z0 > 28, `${TREADS.length} steps over ${(STAIR.z1 - STAIR.z0).toFixed(0)} m`);
  ok(Math.abs(caveDeck(0, STAIR.z1 - 0.01) - CHURCH.y) < 0.2, 'up to the top');
  const at = await rays((await theDeep()).filter((m) => m.id === 'cavern'));
  const odd = [];
  for (let z = STAIR.z0 + 0.4; z < STAIR.z1; z += 0.9) for (let x = -STAIR.x + 0.9; x < STAIR.x - 0.8; x += 1.1) {
    const h = at([x, caveDeck(x, z) + 2.5, z], [0.001, -1, 0], 6);
    if (!h || h.kind === 'cavern' || (h.kind === 'flag' && Math.abs(h.d - 2.5) > 0.32)) odd.push(`${x.toFixed(1)},${z.toFixed(1)} ${h?.kind} ${h?.d.toFixed(2)}`);
  }
  ok(!odd.length, `${odd.length}: ${odd.slice(0, 8).join(' | ')}`);
});

test('below: broken rock and what was left behind crowd the cave, clear of the ways through it', async () => {
  const { LEFT, WAYS, boulders, caveLand, caveSolids, caveDeck } = await import('../../src/world/cave.js');
  ok(LEFT.length > 16 && new Set(LEFT.map(([what]) => what)).size > 9, `${LEFT.length} things left behind`);
  ok(boulders().filter(([, , w]) => w > 1.5).length > 90, `${boulders().length} rocks`);
  const at = await rays((await theDeep()).filter((m) => m.id === 'cavern'));
  const land = caveLand();
  // level looks round you from the open ground in front of the hill
  let [far, all] = [0, 0];
  for (let x = -40; x <= 40; x += 10) for (let z = -8; z <= 24; z += 8) for (let a = 0; a < 6.28; a += 0.524) {
    const h = at([x, land.height(x, z) + 1.1, z], [Math.cos(a), 0, Math.sin(a)], 60);
    all++;
    if (!h || h.d > 24) far++;
  }
  ok(far < 0.3 * all, `${far} of ${all} looks run on past 24 m`);
  for (const way of WAYS) {
    const w = createWalker({ land, plan: { solids: caveSolids() }, deck: caveDeck, x: way[0][0], z: way[0][1] });
    let [k, p] = [1, w.pose];
    for (let i = 0; i < 6000 && k < way.length; i++) {
      const [dx, dz] = [way[k][0] - p.pos[0], way[k][1] - p.pos[2]];
      if (Math.hypot(dx, dz) < 1.3) k++;
      const want = Math.atan2(-dx, -dz);
      w.look(-(((want - p.yaw + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) / WALK.look, 0);
      p = w.step(1 / 60, { fwd: 1, run: true });
    }
    ok(k === way.length, `stuck at ${p.pos.map((v) => v.toFixed(1))} on the way from ${way[0]}`);
  }
});

test('below: servers on carts, scaffolds, a road of logs and odd lights at the foot of the steps; computers and cables crowd the church’s door', async () => {
  const { LEFT, LEADS, LOGWAY, GLIMS, leftSolids } = await import('../../src/world/leavings.js');
  const there = ([x0, x1, z0, z1], of) => LEFT.filter(([w, x, z]) => of.includes(w) && x > x0 && x < x1 && z > z0 && z < z1).length;
  const [foot, door] = [[-14, 14, 16, 30], [-12, 12, 65, 78]];
  ok(there(foot, ['haul']) > 1 && there(foot, ['scaffold', 'hoist']) > 1 && there(foot, ['stacks', 'worklight']) > 2, 'the foot');
  ok(there(door, ['bank']) > 1 && there(door, ['stacks']) > 1, 'the door');
  const parts = (await theDeep()).find((m) => m.id === 'cavern').parts;
  const lit = ([x0, x1, z0, z1]) => parts.filter((p) => /^glow:(screen|log|rack)/.test(p.kind)).reduce((n, { position: p }) => {
    for (let i = 0; i < p.length; i += 12) if (p[i] > x0 && p[i] < x1 && p[i + 2] > z0 && p[i + 2] < z1) n++;
    return n;
  }, 0);
  ok(lit(foot) > 16 && lit(door) > 20, `${lit(foot)} and ${lit(door)} lit fronts and screens`);
  ok(LEADS.filter(([, b]) => b[2] > 64).length > 14 && LEADS.filter(([, b]) => b[2] < 32).length > 5, 'cables');
  ok(LOGWAY.length > 40 && LOGWAY.every(([x, z]) => Math.abs(x) < 3.6 && z > 11 && z < 30), `${LOGWAY.length} logs`);
  ok(GLIMS.filter(([at]) => at[2] < 32).length > 3 && GLIMS.filter(([at]) => at[2] > 64).length > 1, 'lights');
  // none stands in another
  const all = leftSolids().slice(0, LEFT.length);
  const reach = (b, w) => 0.5 * (b.w * Math.abs(Math.cos(b.yaw - w)) + b.d * Math.abs(Math.sin(b.yaw - w)));
  const bad = [];
  all.forEach((a, i) => all.slice(0, i).forEach((b, j) => {
    if (![a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2].some((w) => Math.abs((a.x - b.x) * Math.cos(w) - (a.z - b.z) * Math.sin(w)) > reach(a, w) + reach(b, w))) bad.push(`${LEFT[i]} in ${LEFT[j]}`);
  }));
  ok(!bad.length, bad.join(' | '));
});

// what of a deep thing hangs in the air, and which of its wires and vines end in it, within a box [x0, x1, y0, y1, z0, z1]
async function afloat(build, under, [x0, x1, y0, y1, z0, z1], seed, wide = 0) {
  const THREE = await import('three');
  const { createForge } = await import('../../src/world/forge.js');
  const { built, touching } = await import('./touch.js');
  const { f, wires } = built(() => createForge(THREE, seed, { dry: true }), (g) => {
    const sheet = g.sheet;
    if (wide) g.sheet = (kind, fn, nu, nv, o) => (nu * nv > wide ? null : sheet(kind, fn, nu, nv, o));
    return build(g);
  }, null, ['rubber', 'copper', 'bark']);
  const { pack } = await import('../../src/world/make.js');
  const parts = pack(f).parts.filter((p) => !p.kind.startsWith('glow:wick')).map(({ kind, position: p, index }) => {
    const keep = [];
    for (let k = 0; k < index.length; k += 3) {
      const [x, y, z] = [0, 1, 2].map((c) => (p[index[k] * 3 + c] + p[index[k + 1] * 3 + c] + p[index[k + 2] * 3 + c]) / 3);
      if (x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1) keep.push(index[k], index[k + 1], index[k + 2]);
    }
    return { kind, position: p, index: Uint32Array.from(keep) };
  });
  const inside = ([x, y, z]) => x > x0 + 0.5 && x < x1 - 0.5 && y > y0 + 0.5 && y < y1 - 0.5 && z > z0 + 0.5 && z < z1 - 0.5;
  const { loose, free } = touching(parts, under, wires.filter((w) => w.ends.every(inside)));
  const far = (b) => b.lo.every((v, c) => v > [x0, y0, z0][c] + 1) && b.hi.every((v, c) => v < [x1, y1, z1][c] - 1);
  return [
    ...loose.filter(far).map((b) => `${b.kind} at ${b.lo.map((v, c) => ((v + b.hi[c]) / 2).toFixed(1))} ${b.hi.map((v, c) => (v - b.lo[c]).toFixed(1)).join('x')}`),
    ...free.map((w) => `${w.kind} ends at ${w.end.map((v) => v.toFixed(1))}`),
  ];
}
test('below: nothing in the nave hangs on nothing, and every cable and vine ends on something', async () => {
  const { cathedral, CHURCH, churchDeck } = await import('../../src/world/cathedral.js');
  const [Y, Z] = [CHURCH.y, CHURCH.z];
  const list = await afloat(cathedral, (x, z) => Y + churchDeck(x, z - Z), [-15.2, 15.2, Y - 1, Y + 31, Z - 3, Z + 57], 9001);
  ok(!list.length, `${list.length}: ${list.slice(0, 40).join(' | ')}`);
});
test('below: nothing in the choir hangs on nothing, and every cable and vine ends on something', async () => {
  const { cathedral, CHURCH, churchDeck } = await import('../../src/world/cathedral.js');
  const [Y, Z] = [CHURCH.y, CHURCH.z];
  const list = await afloat(cathedral, (x, z) => (Math.hypot(x, z - Z - CHURCH.pit.z) < CHURCH.pit.r ? -999 : Y + churchDeck(x, z - Z)), [-16.5, 16.5, Y - 40, Y + 37, Z + 53, Z + 90], 9001);
  ok(!list.length, `${list.length}: ${list.slice(0, 40).join(' | ')}`);
});
test('below: nothing in the cave hangs on nothing', async () => {
  const { cavern, caveLand, caveDeck, rim, TUNNELS } = await import('../../src/world/cave.js');
  const land = caveLand();
  // the rock round the walls and the tunnels' mouths leans on the cave's own shell, too big to be looked at here
  const list = (await afloat(cavern, (x, z) => Math.max(land.height(x, z), caveDeck(x, z)), [-45, 45, -20, 30, -20, 84], 9000, 12000)).filter((t) => {
    const [x, , z] = t.match(/at (\S+)/)[1].split(',').map(Number);
    return rim(x, z) < 0.85 && !TUNNELS.some((q) => Math.hypot(x - q.x, z - q.z) < 9);
  });
  ok(!list.length, `${list.length}: ${list.slice(0, 40).join(' | ')}`);
});

test('below: no two computers stand in each other', async () => {
  const { SCREENS } = await import('../../src/world/serverlab.js');
  ok(SCREENS.length > 20, `${SCREENS.length} of them`);
  const bad = [];
  SCREENS.forEach(([x, z, yaw, s], i) => SCREENS.slice(0, i).forEach(([a, b, turn, t]) => {
    // apart along one of the four sides
    const apart = [yaw, yaw + Math.PI / 2, turn, turn + Math.PI / 2].some((w) => {
      const reach = (q, k) => k * (0.34 * Math.abs(Math.cos(q - w)) + 0.3 * Math.abs(Math.sin(q - w)));
      return Math.abs((x - a) * Math.cos(w) - (z - b) * Math.sin(w)) > reach(yaw, s) + reach(turn, t) - 0.02;
    });
    if (!apart) bad.push(`${x.toFixed(1)},${z.toFixed(1)}`);
  }));
  ok(!bad.length, `${bad.length} overlap: ${bad.slice(0, 5).join(' | ')}`);
});

test('below: no gap shows round the cathedral’s door, nor under it', async () => {
  const { CHURCH } = await import('../../src/world/cathedral.js');
  const { deepThing } = await import('../../src/world/make.js');
  const THREE = await import('three');
  const [Y, Z] = [CHURCH.y, CHURCH.z];
  const at = await rays(['cathedral', 'cavern'].map((id) => deepThing(THREE, id)), [-8, 8, Y - 1, Y + 14, Z - 9, Z + 7]);
  const open = [];
  // from in the nave and from the terrace at the stone round the opening
  for (const [z, dir] of [[6, -1], [-8, 1]]) for (let y = 0.2; y < 11; y += 0.45) for (const k of [-1, 1]) for (const out of [0.1, 0.35, 0.6, 0.9, 1.3]) {
    const half = y < 3.76 ? 2.85 : Math.max(0, Math.sqrt(Math.max(0, 5.7 ** 2 - (y - 3.76) ** 2)) - 2.85);
    const to = [k * (half + out), Y + y, Z + 1.7];
    const from = [0.2 * k, Y + 1.4, Z + z];
    const h = at(from, to.map((v, i) => v - from[i]), 60);
    if (!h || Math.abs(from[2] + ((to[2] - from[2]) * h.d) / Math.hypot(...to.map((v, i) => v - from[i])) - Z - 1) > 3.4) open.push(`${dir > 0 ? 'out' : 'in'} ${to[0].toFixed(1)},${y.toFixed(1)}`);
  }
  ok(!open.length, `${open.length} looks go through: ${open.slice(0, 8).join(' | ')}`);
  // the floor over the sill
  const holes = [];
  for (let x = -2.6; x <= 2.6; x += 0.13) for (let z = -5; z < 4; z += 0.11) {
    // the box the cables run into stands there
    if (Math.abs(x) > 2.1 && z > 1.9) continue;
    // from under the straps of the open doors
    const h = at([x, Y + 0.9, Z + z], [0, -1, 0], 6);
    if (!h || h.d > 0.99 || h.d < 0.5) holes.push(`${x.toFixed(1)},${z.toFixed(1)} ${h?.d.toFixed(2)} ${h?.kind}`);
  }
  ok(!holes.length, `${holes.length} holes: ${holes.slice(0, 6).join(' | ')}`);
});

test('below: you walk from the lift to the cathedral, in at its door and up the nave, and stop short of the pit', async () => {
  const { caveLand, caveSolids, caveDeck } = await import('../../src/world/cave.js');
  const { CHURCH } = await import('../../src/world/cathedral.js');
  const land = caveLand();
  const { TUNNELS, at: way } = await import('../../src/world/drifts.js');
  const from = way(TUNNELS.find((q) => q.id === 'tarn'), 8);
  const w = createWalker({ land, plan: { solids: caveSolids() }, deck: caveDeck, x: from.x, z: from.z, yaw: Math.PI });
  const { path } = land;
  let p = w.pose;
  let k = 0;
  let jump = 0;
  // follows the path's own bends, then straight in
  const goals = [...path, [0, CHURCH.z + 4], [0, CHURCH.z + CHURCH.pit.z - 4]];
  for (let i = 0; i < 60 * 200 && k < goals.length; i++) {
    const [gx, gz] = goals[k];
    const [dx, dz] = [gx - p.pos[0], gz - p.pos[2]];
    if (Math.hypot(dx, dz) < 1.2) k++;
    const want = Math.atan2(-dx, -dz);
    w.look(-(((want - p.yaw + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) / WALK.look, 0);
    const y = p.pos[1];
    p = w.step(1 / 60, { fwd: 1, run: true });
    jump = Math.max(jump, Math.abs(p.pos[1] - y));
    if (k === goals.length - 1 && p.speed < 0.05 && i > 600) break;
  }
  const inz = p.pos[2] - CHURCH.z;
  ok(k >= goals.length - 1, `got to goal ${k} of ${goals.length}: ${p.pos.map((v) => v.toFixed(1))}`);
  ok(inz > CHURCH.pit.z - CHURCH.pit.r - 5 && inz < CHURCH.pit.z - CHURCH.pit.r + 0.2, `stopped ${(CHURCH.pit.z - CHURCH.pit.r - inz).toFixed(1)} m from the edge`);
  ok(jump < 0.4, `no jolts: ${jump.toFixed(2)}`);
});

test('below: the cathedral is big inside, its pit has no bottom, and its windows glow yellow in and out', async () => {
  const { CHURCH } = await import('../../src/world/cathedral.js');
  const at = await rays((await theDeep()).filter((m) => m.id === 'cathedral'));
  const [y, z] = [CHURCH.y + CHURCH.floor + 1.1, CHURCH.z];
  const roof = at([0.3, y, z + 30], [0, 1, 0]);
  ok(roof && roof.d > 24, `the vault is ${roof?.d.toFixed(1)} m up`);
  // cables hang in it, so the longest of several looks down
  const down = Math.max(...Array.from({ length: 16 }, (_, i) => at([2.6 * Math.sin(i * 2.4), y, z + CHURCH.pit.z + 2.6 * Math.cos(i * 2.4)], [0.001, -1, 0.001])?.d ?? 999));
  ok(down > 110, `the pit ends after ${down}`);
  ok(at([0.2, y, z - 30], [0, 0.02, 1], 40) === null, 'the portal stands open');
  // round the walls from the aisle, and from outside
  const count = (from, y0) => {
    let n = 0;
    for (let i = 0; i < 180; i++) for (const up of y0) if (/stained|amber/.test(at(from, [Math.cos(i / 28.6), up, Math.sin(i / 28.6)])?.kind ?? '')) n++;
    return n;
  };
  ok(count([0, y + 3, z + 34], [0.05, 0.3, 0.7]) > 25, 'glass seen from the nave');
  ok(count([-60, y + 6, z + 30], [0, 0.1, 0.2]) > 8, 'glass seen from outside');
});

test('below: the cathedral is the wreck of a server lab: racks, batteries, a great screen, pews dragged to tables, vines', async () => {
  const lab = await import('../../src/world/serverlab.js');
  const church = (await theDeep()).find((m) => m.id === 'cathedral');
  const of = (kind) => church.parts.filter((p) => p.kind === kind);
  eq(of('glow:vat').length, 0, 'no tanks');
  ok(lab.RACKS.length > 80 && lab.TOWERS.length === 10 && lab.BATTERIES.length > 3, 'racks along the aisles and in towers round the choir, and batteries');
  const uv = of('glow:rack')[0].uv;
  const own = new Set();
  for (let i = 0; i < uv.length; i += 2) own.add(`${Math.floor(uv[i])},${Math.floor(uv[i + 1])}`);
  ok(own.size > 100, `${own.size} fronts with lights of their own`);
  const wall = of('glow:wall')[0].position;
  const xs = Array.from({ length: wall.length / 3 }, (_, i) => wall[i * 3]);
  ok(Math.max(...xs) - Math.min(...xs) > 10, 'a screen across the nave');
  ok(of('vine')[0].index.length / 3 > 6000, 'leaves');
  const turned = lab.PEWS.filter(([, , yaw, how]) => how || Math.abs(Math.sin(yaw)) > 0.3 || Math.cos(yaw) < 0).length;
  ok(turned > lab.PEWS.length / 2, `${turned} of ${lab.PEWS.length} pews moved`);
  const flag = of('flag').flatMap((p) => Array.from({ length: p.position.length / 3 }, (_, i) => [...p.position.slice(i * 3, i * 3 + 3)]));
  const nave = flag.filter(([x, , z]) => Math.abs(x) < 6 && z > 90 && z < 130).map((q) => q[1]);
  ok(Math.max(...nave) - Math.min(...nave) > 0.03, 'a floor worn uneven');
  const at = await rays([church]);
  const { CHURCH } = await import('../../src/world/cathedral.js');
  const facing = of('flag')[0];
  let up = 0;
  for (let i = 0; i < facing.normal.length; i += 3) up += facing.normal[i + 1] > 0.7 ? 1 : 0;
  ok(up > facing.normal.length / 10, 'and turned up to be seen');
  for (let q = 6; q < 60; q += 6) ok(Math.abs((at([0.3, CHURCH.y + 1.5, CHURCH.z + q], [0, -1, 0], 3)?.d ?? 9) - 1.38) < 0.15, `the way is clear at ${q} m`);
});

test('below: the pews at the front are research tables too, with instruments and computers, and you can get round them', async () => {
  const { BENCHES, PEWS, SCREENS, labSolids } = await import('../../src/world/serverlab.js');
  ok(new Set(BENCHES.map((q) => q[3])).size > 3, `${BENCHES.map((q) => q[3])}`);
  for (const [x, z, , what] of BENCHES) {
    eq(PEWS.filter(([a, b]) => Math.hypot(a - x, b - z) < 1).length, 2, `${what}: laid over two pews`);
    ok(SCREENS.filter(([a, b]) => Math.hypot(a - x, b - z) < 1.6).length > 1, `${what}: screens on it`);
  }
  const { CHURCH } = await import('../../src/world/cathedral.js');
  const solids = labSolids(CHURCH.pit.z);
  // corners and sides of each block, a hand's width apart
  const edge = ({ x, z, w, d, yaw }) => Array.from({ length: 40 }, (_, i) => {
    const [u, s] = [((i % 10) / 9 - 0.5), i / 10 | 0];
    const [a, b] = [[u * w, d / 2], [u * w, -d / 2], [w / 2, u * d], [-w / 2, u * d]][s];
    return [x + a * Math.cos(yaw) + b * Math.sin(yaw), z - a * Math.sin(yaw) + b * Math.cos(yaw)];
  });
  const shut = solids.filter((q) => q.z < 44 && edge(q).some(([x]) => Math.abs(x) < 2.1));
  ok(!shut.length, `the way up the middle is clear: ${shut.map((q) => `${q.x},${q.z}`)}`);
  const front = solids.filter((q) => q.z < 25 && Math.abs(q.x) < 7);
  const bad = front.flatMap((a, i) => front.slice(0, i).filter((b) => edge(a).some(([x, z]) => {
    const [dx, dz] = [x - b.x, z - b.z];
    return Math.abs(dx * Math.cos(b.yaw) - dz * Math.sin(b.yaw)) < b.w / 2 - 0.02 && Math.abs(dx * Math.sin(b.yaw) + dz * Math.cos(b.yaw)) < b.d / 2 - 0.02;
  })).map((b) => `${a.x},${a.z} in ${b.x},${b.z}`));
  ok(!bad.length, bad.join(' | '));
  const church = (await theDeep()).find((m) => m.id === 'cathedral');
  const near = (kind) => church.parts.filter((p) => p.kind === kind).reduce((n, p) => {
    for (let i = 0; i < p.position.length; i += 3) if (p.position[i + 2] < CHURCH.z + 24 && p.position[i + 2] > CHURCH.z + 10) n++;
    return n;
  }, 0);
  ok(near('obsidian') > 60 && near('ice') > 300, `black stone ${near('obsidian')}, glass ${near('ice')}`);
});

test('below: the lab’s light keeps changing, each lamp by its own clock', async () => {
  const { labLight } = await import('../../src/world/serverlab.js');
  const hue = (c) => c.map((v) => Math.round((3 * v) / Math.max(...c))).join();
  for (let i = 0; i < 6; i++) ok(new Set(Array.from({ length: 90 }, (_, s) => hue(labLight(i, s)))).size >= 3, `lamp ${i} changes colour`);
  let same = 0;
  for (let s = 0; s < 60; s++) if (hue(labLight(0, s)) === hue(labLight(1, s))) same++;
  ok(same < 40, 'not in step');
});

// ---- the ride ----

test('below: you ride down from the lake house, step out facing the cathedral, and ride back up to where you stood', async () => {
  const { createMine } = await import('../../src/terminal/mine.js');
  const { SHAFT, SITES, siteToWorld, siteSolids, deckAt } = await import('../../src/world/sites.js');
  const { LIFT } = await import('../../src/world/lift.js');
  const land = await loadLand('/Assets/World/land/');
  const s = SITES.find((q) => q.id === SHAFT.site);
  const [dx, dz] = siteToWorld(s, SHAFT.x + 0.2, SHAFT.z + 2.4);
  const { createCellar } = await import('../../src/world/cellar.js');
  const cellar = createCellar(land);
  const top = createWalker({ land, plan: { solids: siteSolids() }, deck: (x, z) => deckAt(x, z, land.height), under: cellar, x: dx, z: dz, yaw: s.yaw });
  const mine = createMine({ land, top });
  top.place(...siteToWorld(s, SHAFT.x, SHAFT.z), s.yaw);
  eq(mine.offer(), null, 'nothing to ride from the room over it');
  top.place(dx, dz, s.yaw, land.height(s.x, s.z) + SHAFT.floor);
  eq(mine.offer()?.key ?? null, null, 'nothing to ride from outside the cage');
  for (let i = 0; i < 200 && !mine.offer()?.act; i++) mine.step(1 / 60, { fwd: 1 });
  ok(/down/.test(mine.offer()?.text ?? ''), `in the cage: ${mine.offer()?.text}`);
  const from = top.pose.pos;
  mine.offer().act();
  eq(mine.offer(), null, 'nothing more on the way');
  let was = mine.view();
  let seen = '';
  for (let i = 0; i < 60 * 40 && mine.where !== 'below'; i++) {
    const v = mine.step(1 / 60, { fwd: 1, side: 1, run: true });
    if (!seen.endsWith(v.scene)) seen += ` ${v.scene}`;
    ok(v.scene !== was.scene || Math.abs(v.pos[1] - was.pos[1]) < 0.2, `smooth at ${mine.lift.depth.toFixed(1)}`);
    was = v;
  }
  eq(seen.trim(), 'valley cave');
  eq(mine.where, 'below');
  const { FEET, toFoot } = await import('../../src/world/cave.js');
  const foot = FEET.find((q) => q.id === 'tarn');
  const inCage = () => toFoot(foot, mine.view().pos[0], mine.view().pos[2]);
  ok(Math.hypot(...inCage()) < 1.3, 'still in the cage');
  for (let i = 0; i < 240; i++) mine.step(1 / 60, { fwd: -1 });
  ok(inCage()[1] > 2, `out of its open side: ${inCage().map((v) => v.toFixed(1))}`);
  eq(mine.tunnel, 'tarn');
  eq(mine.offer()?.act ?? null, null, 'no ride from out here');
  // back in and up
  mine.enter({ x: foot.x, z: foot.z, yaw: foot.yaw, pitch: 0 });
  ok(/up/.test(mine.offer()?.text ?? ''), mine.offer()?.text);
  mine.offer().act();
  let up = null;
  for (let i = 0; i < 60 * 40 && mine.where !== 'above'; i++) {
    const v = mine.step(1 / 60, {});
    if (up?.scene === 'valley') ok(Math.hypot(v.pos[0] - up.pos[0], v.pos[1] - up.pos[1], v.pos[2] - up.pos[2]) < 0.2 && Math.abs(v.yaw - up.yaw) < 0.05, `no jump at ${mine.lift.depth.toFixed(2)} m: ${v.pos.map((q) => q.toFixed(1))} from ${up.pos.map((q) => q.toFixed(1))}`);
    up = v;
  }
  eq(mine.where, 'above');
  const to = top.pose.pos;
  ok(Math.hypot(to[0] - from[0], to[2] - from[2]) < 2.2 && Math.abs(to[1] - from[1]) < 0.05, `back at ${to.map((v) => v.toFixed(1))} from ${from.map((v) => v.toFixed(1))}`);
  eq(mine.lift.depth, 0);
  ok(LIFT.depth > 100);
});

test('below: from inside the church the cave is drawn only where a door or the broken roof shows it, and far rock is coarse', async () => {
  const { createBelow } = await import('../../src/world/below.js');
  const { CHURCH } = await import('../../src/world/cathedral.js');
  const { caveDeck } = await import('../../src/world/cave.js');
  const THREE = await import('three');
  const deep = Object.fromEntries((await theDeep()).map((m) => [m.id, m]));
  const b = createBelow(THREE, { deep, paint: { head: '', grade: '' }, brush: { value: null }, board: () => new THREE.Texture() });
  const cam = new THREE.PerspectiveCamera(62, 4 / 3, 0.05, 400);
  // the triangles drawn from there, looking that way
  const drawn = (x, y, z, yaw) => {
    cam.position.set(x, y, z);
    cam.rotation.set(0, yaw, 0);
    cam.updateMatrixWorld();
    b.update({ s: 0, still: true, pos: [x, y, z] });
    b.scene.updateMatrixWorld();
    const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let n = 0;
    b.scene.traverseVisible((o) => (n += o.isMesh && o.geometry.index && !o.isInstancedMesh && (!o.frustumCulled || view.intersectsObject(o)) ? o.geometry.index.count / 3 : 0));
    return { n: Math.round(n), rock: b.shown.rock };
  };
  const [Y, Z] = [CHURCH.y + 1.2, CHURCH.z];
  const nave = drawn(0.5, Y, Z + 24, Math.PI);
  const back = drawn(0.5, Y, Z + 24, 0);
  const cave = drawn(-14, 1.2, 8, Math.PI);
  const step = drawn(0, caveDeck(0, Z - 4) + 1.1, Z - 4, 0);
  b.dispose();
  ok(nave.rock < 0.45 * cave.rock && back.rock === nave.rock, `cave squares: ${nave.rock} from the nave, ${cave.rock} from the cave`);
  ok(back.rock > 0 && step.rock === cave.rock, 'some through the door, all from the step');
  for (const [name, q] of Object.entries({ nave, back, cave, step })) ok(q.n < 2.7e6, `${name}: ${(q.n / 1e6).toFixed(3)} M triangles`);
});

test('below: every step in at the church’s door shows the nave ahead', async () => {
  const { createBelow } = await import('../../src/world/below.js');
  const { CHURCH } = await import('../../src/world/cathedral.js');
  const THREE = await import('three');
  const deep = Object.fromEntries((await theDeep()).map((m) => [m.id, m]));
  const b = createBelow(THREE, { deep, paint: { head: '', grade: '' }, brush: { value: null }, board: () => new THREE.Texture() });
  const seen = [];
  for (let z = CHURCH.z - 6; z <= CHURCH.z + 9; z += 0.25) {
    b.update({ s: 0, still: true, pos: [0, CHURCH.y + 1.2, z] });
    let n = 0;
    b.scene.traverse((o) => o.isMesh && o.userData.indoors && o.visible && n++);
    seen.push([+(z - CHURCH.z).toFixed(2), n]);
  }
  const most = Math.max(...seen.map(([, n]) => n));
  const gone = seen.filter(([z, n]) => z > -1 && n < 0.8 * most);
  ok(most > 3 && !gone.length, `of ${most} parts: ${gone.map((q) => q.join(' m: ')).join(', ')}`);
  b.dispose?.();
});

test('below: the cave is black away from its lamps; by day light falls through the roof onto the ground under the hole, by night none', async () => {
  const [{ createBelow }, { SKIES }, { PAINT_HEAD, PAINT_GRADE }, THREE] = await Promise.all([import('../../src/world/below.js'), import('../../src/world/cave.js'), import('../../src/world/town.js'), import('three')]);
  const deep = Object.fromEntries((await theDeep()).map((m) => [m.id, m]));
  const white = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  white.needsUpdate = true;
  const b = createBelow(THREE, { deep, paint: { head: PAINT_HEAD, grade: PAINT_GRADE }, brush: { value: white } });
  const [W, H] = [64, 48];
  const r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(W, H, false);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const cam = new THREE.PerspectiveCamera(62, W / H, 0.05, 400);
  const px = new Uint8Array(W * H * 4);
  // how bright the picture from there is, 0..255, or its middle when you look up
  const seen = (pos, yaw, pitch, day) => {
    cam.position.set(...pos);
    cam.rotation.set(pitch, yaw, 0, 'YXZ');
    b.update({ s: 0, still: true, pos, day });
    r.render(b.scene, cam);
    const gl = r.getContext();
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const all = [];
    for (let i = 0; i < px.length; i += 4) if (pitch < 1 || Math.hypot((i / 4) % W - W / 2, Math.floor(i / 4 / W) - H / 2) < 3) all.push(0.21 * px[i] + 0.72 * px[i + 1] + 0.07 * px[i + 2]);
    return all.reduce((a, c) => a + c, 0) / all.length;
  };
  const h = SKIES[0];
  const [day, night] = [1, 0].map((k) => ({
    under: seen([h.x, 3, h.z], 0, -1.2, k), aside: seen([h.x + 16, 3, h.z - 15], 0, -1.2, k), up: seen([h.x, 60, h.z], 0, Math.PI / 2, k),
    ground: seen([-24, 3, 18], 0, -1.2, k), far: seen([-14, 1.2, 8], 0, -0.1, k),
  }));
  b.dispose();
  r.dispose();
  r.forceContextLoss();
  const say = JSON.stringify({ day, night }, (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v));
  ok(night.ground < 6 && day.ground < 8 && night.far < 8, `dark: ${say}`);
  ok(day.under > 40 && day.under > 5 * day.aside && night.under < 8, `under the hole: ${say}`);
  ok(day.up > 150 && night.up < 0.35 * day.up, `the hole itself: ${say}`);
});

test('below: the computer by the church types out the map of the caves', async () => {
  const { pageLines, COLS, ROWS } = await import('../../src/world/consolepage.js');
  const lines = pageLines([TERMINAL.x, TERMINAL.z]);
  ok(lines.length === ROWS && lines.every((l) => l.length === COLS), `${lines.length} lines`);
  const text = lines.join('\n');
  for (const c of ['1', '2', '3', '4', '@', '#', '=', '.']) ok(text.includes(c), `no ${c} on it`);
  const stuff = createStuff(THREE, { fogged: (m) => m, keep: (x) => x, flick: { value: 1 }, insideGlow: (m) => m, dry: true });
  const canvas = Object.assign(document.createElement('canvas'), { width: 392, height: 288 });
  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), stuff.glows.console));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  const gl = renderer.getContext();
  const lit = (at) => {
    stuff.pulse.value = at;
    renderer.render(scene, cam);
    const px = new Uint8Array(392 * 288 * 4);
    gl.readPixels(0, 0, 392, 288, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let n = 0;
    for (let i = 0; i < px.length; i += 4) n += px[i + 1] > 120;
    return n;
  };
  const [typing, printing, whole] = [lit(14.4), lit(20), lit(0.9)];
  renderer.dispose();
  renderer.forceContextLoss();
  ok(typing > 20 && printing > 3 * typing && whole > 1.3 * printing, `${typing}, ${printing}, ${whole} dots lit`);
});

test('below: the cage is one piece, with its lamp hung on it and its lever bolted down', async () => {
  const [{ cage, oilLamp }, { lever, LEVER, lean }, { createForge }, { pack }, { touching }, tiny] = await Promise.all(['../../src/world/pitcage.js', '../../src/world/levers.js', '../../src/world/forge.js', '../../src/world/make.js', './touch.js', '../../src/world/tiny.js'].map((n) => import(n)));
  const f = createForge(tiny, 4, { dry: true });
  cage(f, 0.3);
  f.within([0, 2.28, 0], [0, 0, 0], () => oilLamp(f));
  f.within(LEVER.mine, [lean(0), 0, 0], () => lever(f));
  const { loose } = touching(pack(f).parts, () => -0.16, [], undefined, 0.012);
  ok(!loose.length, `${loose.length}: ${loose.slice(0, 12).map((b) => `${b.kind} ${b.lo.map((v) => v.toFixed(2))} to ${b.hi.map((v) => v.toFixed(2))}`).join(' | ')}`);
});
