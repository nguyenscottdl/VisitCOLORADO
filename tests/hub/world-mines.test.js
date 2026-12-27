import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { createWalker, WALK } from '../../src/world/walk.js';

const THREE = await import('three');
const { deepThing, pack } = await import('../../src/world/make.js');
const { createForge } = await import('../../src/world/forge.js');
const { DOORS, CHAMBER, STOPS, TUNNELS, WAY, at, near, size } = await import('../../src/world/drifts.js');
const { caveLand, caveSolids, caveDeck, FEET } = await import('../../src/world/cave.js');
const { SHAFTS, SITES, siteToWorld, worldToSite, siteSolids, deckAt, shaftNear } = await import('../../src/world/sites.js');

const land = caveLand();
const made = {};
const thing = (id) => (made[id] ??= deepThing(THREE, id));
// the first thing met from a point along a direction among built pieces
const caster = (parts, side = THREE.DoubleSide) => {
  const meshes = parts.map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
    g.setIndex(new THREE.BufferAttribute(p.index, 1));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side }));
    m.kind = p.kind;
    return m;
  });
  return (from, dir, far = 60) => {
    const [h] = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...dir).normalize(), 0, far).intersectObjects(meshes);
    return h ? { d: h.distance, kind: h.object.kind } : null;
  };
};
const rock = (t) => caster([...thing('cavern').parts, ...thing(`mine-${t.id}`).parts].filter((p) => p.layer === 'main'));
// a point side metres to the left of the way and up over its floor
const spot = (t, s, side = 0, up = 0) => {
  const p = at(t, s);
  const [x, z] = [p.x + side * Math.cos(p.yaw), p.z - side * Math.sin(p.yaw)];
  return [x, land.height(x, z) + up, z];
};

test('mines: four tunnels lead gently from the cave to the lab, the gate, the Stacks and the lake house, apart from each other', () => {
  eq(TUNNELS.map((t) => t.id).join(), 'lab,gate,stacks,tarn');
  for (const t of TUNNELS) {
    ok(t.long > (t.id === 'tarn' ? 55 : 100) && t.long < 190, `${t.id}: ${t.long.toFixed(0)} m`);
    for (let s = 4; s < t.long; s += 2) {
      const [a, b] = [spot(t, s - 2), spot(t, s)];
      ok(Math.abs(b[1] - a[1]) < 0.3, `${t.id} at ${s}: climbs ${(b[1] - a[1]).toFixed(2)} in 2 m`);
      if (s > 40) ok(land.rim(b[0], b[2]) > 1.05, `${t.id} at ${s}: clear of the cave`);
      for (const o of TUNNELS) if (o !== t) for (let q = 0; q < o.long; q += 4) ok(Math.hypot(at(o, q).x - b[0], at(o, q).z - b[2]) > 14, `${t.id} runs into ${o.id}`);
    }
  }
});

test('mines: near() finds how far along and to which side you are', () => {
  for (const t of TUNNELS) for (const [s, side] of [[12.3, 1.1], [60.7, -0.8], [t.long - 5, 0.4]]) {
    const [x, , z] = spot(t, s, side);
    const q = near(x, z);
    ok(q.t === t && Math.abs(q.s - s) < 0.1 && Math.abs(q.side - side) < 0.05, `${t.id}: ${q.s.toFixed(2)}, ${q.side.toFixed(2)} for ${s}, ${side}`);
  }
  eq(near(0, 90), null);
});

for (const t of TUNNELS)
  test(`mines: the ${t.id} tunnel is closed all round, roomy, floored and clear to its lift`, () => {
    const cast = rock(t);
    const bad = [];
    for (let s = 1.5; s < t.long - 2.2; s += 2.7) {
      const p = spot(t, s, 0.15, 1.1);
      const yaw = at(t, s).yaw;
      // in a doorway of the lab way the opening itself is the room there is
      const door = t.id === 'lab' && DOORS.some((d) => Math.abs(d.s - s) < 0.5);
      const say = (w, h) => bad.push(`${s.toFixed(1)}: ${w} ${h ? `${h.d.toFixed(2)} ${h.kind}` : 'open'}`);
      const up = cast(p, [0.01, 1, 0.02]);
      if (!up || up.d < (door ? WAY.h - 1.1 : 1.35) || up.d > 16) say('up', up);
      const down = cast(p, [0.01, -1, 0.02]);
      if (!down || down.d < 0.85 || (down.d > 1.35 && size(t, s).walk > 1.3)) say('down', down);
      for (const k of [-1, 1]) {
        const w = cast(p, [k * Math.cos(yaw), 0.02, -k * Math.sin(yaw)]);
        if (!w || w.d < (door ? WAY.w / 2 - 0.16 : 1)) say(k > 0 ? 'left' : 'right', w);
      }
      for (const side of [-0.6, 0, 0.6]) for (const h of [0.5, 1.1, 1.5]) {
        const [a, b] = [spot(t, s, side, h), spot(t, s + 2.7, side, h)];
        const hit = cast(a, b.map((v, i) => v - a[i]), 2.7);
        if (hit) say(`ahead at ${side}, ${h}`, hit);
      }
    }
    eq(bad.join(' | '), '');
  });

test('mines: you run from the cave to each lift without a jolt, and the walls hold you', () => {
  for (const t of TUNNELS) {
    const w = createWalker({ land, plan: { solids: caveSolids() }, deck: caveDeck, ...(([x, , z]) => ({ x, z }))(spot(t, -3)), yaw: 0 });
    let p = w.pose;
    let jump = 0;
    const go = (x, z, most) => {
      for (let i = 0; i < most && Math.hypot(x - p.pos[0], z - p.pos[2]) > 0.6; i++) {
        const want = Math.atan2(-(x - p.pos[0]), -(z - p.pos[2]));
        w.look(-(((want - p.yaw + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) / WALK.look, 0);
        const y = p.pos[1];
        p = w.step(1 / 60, { fwd: 1, run: true });
        jump = Math.max(jump, Math.abs(p.pos[1] - y));
      }
    };
    // round the stop at the end of the rails
    const by = (s) => (STOPS[t.id].some(([q, side]) => !side && s > q - 3.4 && s < q + 2) ? 1.7 : 0);
    for (let s = 0; s <= t.long; s += 1.5) go(...[0, 2].map((k) => spot(t, s, by(s))[k]), 120);
    const foot = FEET.find((q) => q.id === t.id);
    go(foot.x, foot.z, 200);
    ok(Math.hypot(foot.x - p.pos[0], foot.z - p.pos[2]) < 0.7, `${t.id}: got to ${near(p.pos[0], p.pos[2])?.s.toFixed(1)} of ${t.long.toFixed(1)}`);
    ok(jump < 0.3, `${t.id}: jolt of ${jump.toFixed(2)}`);
    for (const s of [6, 30, 85, t.long - 14].filter((q) => q < t.long - 5)) for (const k of [-1, 1]) {
      const [x, , z] = spot(t, s);
      const yaw = at(t, s).yaw;
      w.place(x, z, Math.atan2(-k * Math.cos(yaw), k * Math.sin(yaw)));
      for (let i = 0; i < 240; i++) p = w.step(1 / 60, { fwd: 1, run: true });
      const q = near(p.pos[0], p.pos[2]);
      ok(q && Math.abs(q.side) <= size(t, q.s).walk + 0.02, `${t.id} at ${s}: out through the wall`);
    }
  }
});

test('mines: the stops at the ends of the rails hold you, with room to walk round them', async () => {
  ok(TUNNELS.every((t) => STOPS[t.id].length), 'one in every tunnel');
  for (const t of TUNNELS) for (const [s, side] of STOPS[t.id]) {
    const { x, z, yaw } = at(t, s);
    const [px, pz] = [x + side * Math.cos(yaw), z - side * Math.sin(yaw)];
    const w = createWalker({ land, plan: { solids: caveSolids() }, deck: caveDeck, x: px - 2 * Math.sin(yaw), z: pz - 2 * Math.cos(yaw), yaw: yaw + Math.PI });
    let p = w.pose;
    for (let i = 0; i < 150; i++) p = w.step(1 / 60, { fwd: 1, run: true });
    const gone = (p.pos[0] - px) * Math.sin(yaw) + (p.pos[2] - pz) * Math.cos(yaw);
    ok(gone < -0.2, `${t.id}: ${gone.toFixed(2)} m past its stop at ${s.toFixed(0)}`);
  }
});

// the lab's way in: white walls and doors that slide, with nothing of a mine left past the first of them
test('lab way: contamination doors stand across it, a chamber between the first two, and you can walk through', async () => {
  const t = TUNNELS.find((q) => q.id === 'lab');
  ok(DOORS.length >= 3 && DOORS[0].s < 20 && CHAMBER[1] - CHAMBER[0] > 3.5, 'doors and a chamber by the cave');
  for (const { s } of DOORS) {
    const { x, z, yaw } = at(t, s - 2);
    const w = createWalker({ land, plan: { solids: caveSolids() }, deck: caveDeck, x, z, yaw: yaw + Math.PI });
    let p = w.pose;
    for (let i = 0; i < 90; i++) p = w.step(1 / 60, { fwd: 1, run: true });
    ok(near(p.pos[0], p.pos[2]).s > s + 0.8, `through the doors at ${s}`);
    // beside the way the wall stops you
    const [ax, , az] = spot(t, s - 1.6, WAY.w / 2 + 0.45);
    w.place(ax, az, yaw + Math.PI);
    for (let i = 0; i < 90; i++) p = w.step(1 / 60, { fwd: 1, run: true });
    ok(near(p.pos[0], p.pos[2]).s < s, `the wall beside the doors at ${s} holds`);
  }
  const kinds = new Set(thing('mine-lab').parts.map((q) => q.kind));
  ok(kinds.has('hull') && kinds.has('leafplastic') && kinds.has('glasspane'), 'white boards, a clean floor and glass');
});

// drawn square on from its middle to both sides, up and down, not one dot of the bare background may show
test('lab way: no gap anywhere in its walls, floor or ceiling', async () => {
  const t = TUNNELS.find((q) => q.id === 'lab');
  const scene = new THREE.Scene();
  const plain = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  for (const q of thing('mine-lab').parts.filter((q) => q.kind !== 'glasspane')) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(q.position, 3));
    g.setIndex(new THREE.BufferAttribute(q.index, 1));
    scene.add(new THREE.Mesh(g, plain));
  }
  const N = 192;
  const r = new THREE.WebGLRenderer();
  r.setSize(N, N);
  r.setClearColor(0xffffff, 1);
  const to = new THREE.WebGLRenderTarget(N, N);
  const cam = new THREE.PerspectiveCamera(80, 1, 0.05, 60);
  const px = new Uint8Array(4 * N * N);
  const bad = [];
  r.setRenderTarget(to);
  for (let s = DOORS[0].s + 2; s < t.long - 2.6; s += 1.4) {
    const yaw = at(t, s).yaw;
    cam.position.set(...spot(t, s, 0, 1.5));
    for (const [name, x, y] of [['left', 1, 0], ['right', -1, 0], ['up', 0, 1], ['down', 0, -1]]) {
      cam.up.set(y ? Math.sin(yaw) : 0, y ? 0 : 1, y ? Math.cos(yaw) : 0);
      cam.lookAt(cam.position.x + x * Math.cos(yaw), cam.position.y + y, cam.position.z - x * Math.sin(yaw));
      r.render(scene, cam);
      r.readRenderTargetPixels(to, 0, 0, N, N, px);
      let [n, u, v] = [0, 0, 0];
      for (let i = 0; i < px.length; i += 4) if (px[i] > 40) (n++, (u += (i / 4) % N), (v += Math.floor(i / 4 / N)));
      if (n) bad.push(`${s.toFixed(1)} ${name} ${n} about ${(u / n / N).toFixed(2)},${(v / n / N).toFixed(2)}`);
    }
  }
  r.dispose();
  r.forceContextLoss();
  ok(!bad.length, `${bad.length}: ${bad.slice(0, 10).join(', ')}`);
});

// how many dots of the bare background show from p towards q among parts, the dots across a picture N
function leaks(groups, views, N = 256, fov = 80) {
  const scene = new THREE.Scene();
  const plain = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  for (const [f, at = [0, 0, 0], ry = 0] of groups) for (const q of pack(f).parts.filter((k) => k.kind !== 'glasspane')) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(q.position, 3));
    g.setIndex(new THREE.BufferAttribute(q.index, 1));
    const m = new THREE.Mesh(g, plain);
    m.position.set(...at);
    m.rotation.y = ry;
    scene.add(m);
  }
  const r = new THREE.WebGLRenderer();
  r.setSize(N, N);
  r.setClearColor(0xffffff, 1);
  const to = new THREE.WebGLRenderTarget(N, N);
  r.setRenderTarget(to);
  const cam = new THREE.PerspectiveCamera(fov, 1, 0.02, 60);
  const px = new Uint8Array(4 * N * N);
  const out = views.map(([p, q]) => {
    cam.position.set(...p);
    cam.lookAt(...q);
    r.render(scene, cam);
    r.readRenderTargetPixels(to, 0, 0, N, N, px);
    let n = 0;
    for (let i = 0; i < px.length; i += 4) n += px[i] > 40;
    return n;
  });
  r.dispose();
  r.forceContextLoss();
  return out;
}

test('lab lift: shut, its doors let no light through; open, no slot shows between the cabin and its landing', async () => {
  const { cabin, cabinDoor, liftFront } = await import('../../src/world/cabin.js');
  const { panes } = await import('../../src/world/levers.js');
  const of = (fn) => { const f = createForge(THREE, 3, { dry: true }); fn(f); return f; };
  const doors = (gate) => panes(gate).map(([x, z, k, inner]) => [of((f) => { cabinDoor(f, inner); if (inner) f.block('void', [0, 1.33, 0], [0.12, 0.9, 0.01]); }), [x, 0, z], k > 0 ? Math.PI : 0]);
  const spots = [[0, 1.1, 0], [0.7, 1.1, 0.3], [-0.7, 1.1, 0.3], [0.9, 1.5, 0.9], [-0.9, 0.6, 0.9], [0, 0.4, 0.7]];
  const shut = leaks([[of((f) => cabin(f, 0.3))], ...doors(1)], spots.flatMap((p) => [[p, [0, 1.1, 1.1]], [p, [0.6, 0.1, 1.1]], [p, [-0.6, 2.1, 1.1]]]));
  ok(shut.every((n) => !n), `shut, dots of daylight: ${shut}`);
  // open: the landing's white front goes on where the cabin ends, all round the way out
  const wall = of((f) => { liftFront(f, { x: 0, z: 0, w: 2.6, floor: 0 }, { top: 3.1 }); f.block('void', [0, 1.5, 6], [30, 30, 0.1]); f.block('void', [0, -0.1, 3.9], [30, 0.1, 5]); });
  const meshes = [];
  for (const [f, at = [0, 0, 0], ry = 0] of [[of((f) => cabin(f, 0.3))], ...doors(0), [wall]]) for (const q of pack(f).parts) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(q.position, 3));
    g.setIndex(new THREE.BufferAttribute(q.index, 1));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    m.position.set(...at);
    m.rotation.y = ry;
    m.updateMatrixWorld();
    meshes.push(m);
  }
  const ray = new THREE.Raycaster();
  const bad = [];
  const look = (p, q, most) => { ray.set(new THREE.Vector3(...p), new THREE.Vector3(...q).sub(new THREE.Vector3(...p)).normalize()); const d = ray.intersectObjects(meshes)[0]?.distance ?? 99; if (d > most) bad.push(`${q.map((v) => v.toFixed(2))}: ${d.toFixed(1)}`); };
  for (const k of [-1, 1]) for (const z of [1.15, 1.19, 1.23, 1.27]) for (const y of [0.3, 1, 1.8]) look([-k * 0.5, y, 0.6], [k * 0.86, y, z], 1.75);
  for (const x of [-0.6, 0, 0.6]) for (const z of [1.15, 1.18, 1.21, 1.25, 1.28]) (look([x, 1.1, 0.7], [x, -0.02, z], 1.4), look([x, 1.1, 0.7], [x, 2.16, z], 1.45));
  ok(!bad.length, `into the shaft at ${bad.slice(0, 6).join('; ')}`);
});

test('mines: lamps burn far apart with the dark between them, one always in sight', () => {
  for (const t of TUNNELS) {
    const lit = thing(`mine-${t.id}`).marks.filter((m) => m.name === 'lamp').map((m) => m.at.slice(12, 15));
    let dark = 0;
    for (let s = 6; s < t.long; s += 2) {
      const p = spot(t, s, 0, 1.5);
      const d = Math.min(...lit.map((q) => Math.hypot(...q.map((v, i) => v - p[i]))));
      ok(d < 30, `${t.id} at ${s}: ${d.toFixed(1)} m to the nearest`);
      if (d > 7.5) dark++;
    }
    if (t.id !== 'lab') ok(dark > (t.id === 'tarn' ? 3 : 8), `${t.id}: ${2 * dark} m of dark`);
  }
});

// ---- the lake house's cellar ----

const { createCellar, CELLAR } = await import('../../src/world/cellar.js');
const tarn = SITES.find((q) => q.id === 'tarn');
// a walker at the lake house with its cellar, and where it stands in the house's own metres
async function atTarn(lx, lz, yaw) {
  const valley = await loadLand('/Assets/World/land/');
  const cellar = createCellar(valley);
  const [x, z] = siteToWorld(tarn, lx, lz);
  const w = createWalker({ land: valley, plan: { solids: siteSolids() }, deck: (a, b) => deckAt(a, b, valley.height), under: cellar, x, z, yaw: tarn.yaw + yaw });
  const local = () => [...worldToSite(tarn, w.pose.pos[0], w.pose.pos[2]), w.pose.pos[1] - WALK.eye - valley.height(tarn.x, tarn.z)];
  const go = (s, ask = { fwd: 1 }) => {
    for (let i = 0; i < 60 * s; i++) (cellar.step(1 / 60), w.step(1 / 60, ask));
    return local();
  };
  return { valley, cellar, w, local, go };
}

test('mines: a trapdoor in the lake house opens on stairs down to the cellar, and back up', async () => {
  const { stair, floor } = CELLAR;
  const { cellar, w, local, go } = await atTarn(stair.x, stair.top + 0.55, 0);
  // shut, it is only floor
  ok(cellar.offer(w.pose)?.act, 'to be lifted');
  let p = go(1.3);
  ok(p[1] < stair.top - 0.6 && Math.abs(p[2] - 0.1) < 0.05, `over it: ${p.map((v) => v.toFixed(2))}`);
  ok(!cellar.offer(w.pose)?.act, 'not while you stand on it');
  w.place(...siteToWorld(tarn, stair.x, stair.top + 0.55), tarn.yaw);
  cellar.offer(w.pose).act();
  go(2, {});
  ok(cellar.open > 0.99, `open: ${cellar.open}`);
  p = go(6);
  ok(Math.abs(p[2] - floor) < 0.05 && p[1] < stair.foot, `down: ${p.map((v) => v.toFixed(2))}`);
  ok(cellar.holds(w.pose.pos), 'below');
  // its walls hold you, whatever stands in the room above
  for (const yaw of [1.57, 3.14, -1.57, 0]) {
    w.look(0, 0);
    w.place(...siteToWorld(tarn, -1.4, 0.4), tarn.yaw + yaw, w.pose.pos[1] - WALK.eye);
    p = go(5);
    ok(p[0] > CELLAR.x0 && p[0] < CELLAR.x1 && p[1] > CELLAR.z0 && p[1] < CELLAR.z1 && p[2] < floor + 3, `inside: ${p.map((v) => v.toFixed(2))}`);
  }
  w.place(...siteToWorld(tarn, stair.x, stair.foot - 0.4), tarn.yaw + Math.PI, w.pose.pos[1] - WALK.eye);
  p = go(7);
  ok(p[1] > stair.top && Math.abs(p[2] - 0.1) < 0.05, `up again: ${p.map((v) => v.toFixed(2))}`);
});

test('mines: no way out of the cellar is left open, look where you will', async () => {
  const { things, makeThing } = await import('../../src/world/make.js');
  const made = makeThing(THREE, things(null).find((q) => q.it.id === 'tarn'));
  // only what is near and below the house's floor, seen from its front as it is drawn
  const cast = caster(made.parts.filter((p) => p.layer === 'main').map(({ kind, position: p, index }) => {
    const keep = [];
    for (let i = 0; i < index.length; i += 3) if ([0, 1, 2].some((k) => p[index[i + k] * 3 + 1] < 0.4) && Math.abs(p[index[i] * 3]) < 9 && Math.abs(p[index[i] * 3 + 2]) < 9) keep.push(index[i], index[i + 1], index[i + 2]);
    return { kind, position: p, index: Uint32Array.from(keep) };
  }), THREE.FrontSide);
  const s = SHAFTS.find((q) => q.site === 'tarn');
  const out = [];
  for (const [x, y, z] of [[0, 1.2, 0.6], [s.x, 1.1, s.z], [s.x + 0.7, 1.4, s.z + 0.8], [s.x - 0.7, 0.7, s.z + 0.8], [-1.2, 1.1, -1], [1.7, 1.3, -1.2]])
    for (let i = 0; i < 90; i++) for (const up of [-0.35, -0.12, 0, 0.12, 0.3, 0.5]) {
      const [a, c] = [i * 0.0698, Math.cos(up)];
      const p = [x, CELLAR.floor + y, z];
      const d = [c * Math.cos(a), Math.sin(up), c * Math.sin(a)];
      const hit = cast(p, d, 14);
      const [ux, uz] = [0, 2].map((c) => p[c] - (d[c] * p[1]) / d[1]);
      if (!hit && d[1] > 0 && Math.abs(ux - CELLAR.stair.x) < 0.7 && Math.abs(uz - CELLAR.stair.top + 1) < 1.2) continue;
      // through the open trapdoor you see the house
      if (!hit || (hit.d > 7.2 && p[1] + d[1] * hit.d < -0.1)) out.push(`${p.map((v) => v.toFixed(1))} toward ${(a * 57.3).toFixed(0)}, ${up}: ${hit ? `${hit.kind} ${hit.d.toFixed(1)}` : 'nothing'}`);
    }
  eq(out.length, 0, `${out.length} ways out: ${out.slice(0, 6).join(' | ')}`);
});

test('mines: the air duct and the pipes by the lab run on from length to length, each end closed off', async () => {
  const { mineFittings } = await import('../../src/world/fittings.js');
  const { labRuns } = await import('../../src/world/mines.js');
  const { list } = mineFittings(THREE);
  const ends = (p, long, axis) => [0, 1].map((k) => new THREE.Vector3(...(axis === 'z' ? [0, 0, k * long] : [0, (k - 0.5) * long, 0])).applyMatrix4(p.m));
  const runs = labRuns(TUNNELS.find((q) => q.id === 'lab'));
  for (const [piece, long, axis, name] of [['tripple_01', 1.8, 'z', 'duct'], ['pipe02', 1.954, 'y', 'pipes']]) {
    const pieces = list.filter((p) => p.piece === piece).map((p) => ends(p, long, axis));
    ok(pieces.length > 12, `${pieces.length} lengths of ${name}`);
    let loose = 0;
    for (const [i, [a, b]] of pieces.entries()) for (const q of [a, b]) {
      const joined = pieces.some((o, j) => j !== i && o.some((e) => e.distanceTo(q) < 0.02));
      const closed = runs.some((r) => [r.pts[0], r.pts.at(-1)].some((e) => q.distanceTo(new THREE.Vector3(...e)) < 0.02));
      if (!joined && !closed) loose++;
    }
    eq(loose, 0, `loose ends of ${name}`);
  }
});

test('mines: nobody falls into the open trapdoor from its sides', async () => {
  const { stair } = CELLAR;
  for (const [dx, dz, yaw] of [[-1.3, -1, -Math.PI / 2], [1.3, -1, Math.PI / 2], [0, -3.2, Math.PI]]) {
    const { cellar, go, w } = await atTarn(stair.x + dx, stair.top + dz, yaw);
    cellar.put(true);
    const p = go(3, { fwd: 1, run: true });
    ok(p[2] > 0.05 && !cellar.holds(w.pose.pos), `from ${dx}, ${dz}: ${p.map((v) => v.toFixed(2))}`);
  }
});

test('mines: the cellar is dirt on wooden posts, dark, with nothing of the lift showing above it', async () => {
  const { createForge } = await import('../../src/world/forge.js');
  const { lakehouse } = await import('../../src/world/lakehouse.js');
  const f = createForge(THREE, 11);
  lakehouse(f, () => 0);
  const parts = f.build().filter((b) => b.layer === 'main').map(({ kind, geometry: g }) => ({ kind, position: g.attributes.position.array, index: g.index.array }));
  const cast = caster(parts);
  const s = SHAFTS.find((q) => q.site === 'tarn');
  const mid = [(CELLAR.x0 + CELLAR.x1) / 2, CELLAR.floor + 1.2, 0.6];
  for (const d of [[-1, 0, 0], [0, 0, 1]]) eq(cast([mid[0], mid[1], mid[2]], d).kind, 'dirt');
  const down = cast([mid[0], mid[1], mid[2]], [0, -1, 0]);
  ok(/dirt|puddle/.test(down.kind) && Math.abs(down.d - 1.2) < 0.12, `${down.kind} ${down.d.toFixed(2)}`);
  const posts = parts.filter((p) => p.kind === 'log').flatMap((p) => Array.from({ length: p.position.length / 3 }, (_, i) => p.position[3 * i + 1])).filter((y) => y < CELLAR.floor + 0.2);
  ok(posts.length > 60, `${posts.length} points of post on its floor`);
  // over the shaft: whole boards, and no headframe through the roof
  const over = cast([s.x, 1.4, s.z], [0, -1, 0]);
  ok(over && over.d < 1.4, `the floor over it: ${over?.d}`);
  let top = -Infinity;
  for (const p of parts) for (let i = 0; i < p.position.length; i += 3) if (Math.hypot(p.position[i], p.position[i + 2] + 2.8) < 2.5) top = Math.max(top, p.position[i + 1]);
  ok(top < 9.8, `highest over the back room: ${top.toFixed(1)} m`);
  const lamps = f.marks.filter((m) => (m.name === 'light' || m.name === 'lamp') && !m.fire && m.matrix.elements[12] < 7.4);
  ok(lamps.length && lamps.every((m) => m.power <= 3), `lamps of ${lamps.map((m) => m.power)}`);
});

test('mines: nothing but the stairs is seen through the open trapdoor', async () => {
  const { things, makeThing } = await import('../../src/world/make.js');
  const { stair } = CELLAR;
  const made = makeThing(THREE, things(null).find((q) => q.it.id === 'tarn'));
  const [bad, h] = [[], stair.w / 2];
  // every triangle that crosses the opening between the boards and the joists' foot
  for (const p of made.parts.filter((q) => q.kind === 'blanket' || q.kind === 'snow')) for (let i = 0; i < p.index.length; i += 3) {
    const v = [0, 1, 2].map((k) => [0, 1, 2].map((c) => p.position[3 * p.index[i + k] + c]));
    const [lo, hi] = [0, 1, 2].map((c) => v.map((q) => q[c])).map((q) => [Math.min(...q), Math.max(...q)]).reduce(([a, b], [m, n]) => [[...a, m], [...b, n]], [[], []]);
    if (hi[0] > stair.x - h + 0.03 && lo[0] < stair.x + h - 0.03 && hi[2] > stair.top - stair.mouth + 0.03 && lo[2] < stair.top - 0.03 && hi[1] > -1 && lo[1] < 0.4) bad.push(`${p.kind} ${v[0].map((n) => n.toFixed(2))}`);
  }
  eq(bad.length, 0, `${bad.length}: ${bad.slice(0, 3).join(' | ')}`);
});

test('mines: the cellar is small and broken, and its lift stands in the wall', async () => {
  const s = SHAFTS.find((q) => q.site === 'tarn');
  ok((CELLAR.x1 - CELLAR.x0) * (CELLAR.z1 - CELLAR.z0) < 24, 'small');
  ok(s.z + s.w / 2 <= CELLAR.z0 + 0.05, 'the shaft is behind its back wall');
  // from the room you walk into the cage, and nowhere else past that wall
  const { go, w } = await atTarn(CELLAR.stair.x, 3.2, 0);
  const feet = w.pose.pos[1] - WALK.eye - 0.1 + CELLAR.floor;
  w.place(...siteToWorld(tarn, s.x, CELLAR.z0 + 0.9), tarn.yaw, feet);
  let p = go(3);
  ok(p[1] < s.z && p[1] > s.z - s.w / 2, `in the cage: ${p.map((v) => v.toFixed(2))}`);
  w.place(...siteToWorld(tarn, s.x + s.w / 2 + 0.75, CELLAR.z0 + 0.5), tarn.yaw, feet);
  p = go(2);
  ok(p[1] > CELLAR.z0, `held by the wall beside it: ${p.map((v) => v.toFixed(2))}`);
});

test('mines: at the lab and the Stacks the shaft is open and the cage has room', async () => {
  const { createForge } = await import('../../src/world/forge.js');
  const relics = await import('../../src/world/relics.js');
  const { lakehouse } = await import('../../src/world/lakehouse.js');
  for (const id of ['lab', 'stacks', 'tarn']) {
    const f = createForge(THREE, 11);
    (relics[id] ?? lakehouse)(f, () => 0);
    // the lake house's is down in its cellar
    const y0 = id === 'tarn' ? CELLAR.floor : 0;
    const cast = caster(f.build().filter((b) => b.layer === 'main').map(({ kind, geometry: g }) => ({ kind, position: g.attributes.position.array, index: g.index.array })));
    const s = SHAFTS.find((q) => q.site === id);
    const say = (h) => (h ? `${h.d.toFixed(2)} ${h.kind}` : 'open');
    for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const down = cast([s.x + a, y0 + 1.4, s.z + b], [0, -1, 0]);
      ok(!down || down.d > 6, `${id}: down at ${a},${b}: ${say(down)}`);
      const up = cast([s.x + a * 0.95, y0 + 0.5, s.z + b * 0.95], [0, 1, 0]);
      ok(!up || up.d > (a ? 1.95 : 2.75), `${id}: up at ${a},${b}: ${say(up)}`);
    }
    for (const y of [0.4, 1.2, 2]) for (let k = 0; k < 8; k++) {
      const h = cast([s.x, y0 + y, s.z], [Math.sin((k * Math.PI) / 4), 0, Math.cos((k * Math.PI) / 4)]);
      ok(!h || h.d > 1.12, `${id}: beside the cage at ${y}, ${k}: ${say(h)}`);
    }
    for (const x of [-0.7, 0, 0.7]) for (const y of [0.4, 1.1, 1.6]) {
      const h = cast([s.x + x, y0 + y, s.z], [0, 0, 1], id === 'tarn' ? 2.2 : 3);
      ok(!h, `${id}: the way in at ${x}, ${y}: ${say(h)}`);
    }
  }
});

test('mines: no daylight gets in round a shaft', async () => {
  const { createForge } = await import('../../src/world/forge.js');
  const relics = await import('../../src/world/relics.js');
  const { lakehouse } = await import('../../src/world/lakehouse.js');
  for (const id of ['lab', 'stacks', 'tarn']) {
    const f = createForge(THREE, 11);
    (relics[id] ?? lakehouse)(f, () => 0);
    const s = SHAFTS.find((q) => q.site === id);
    const y0 = id === 'tarn' ? CELLAR.floor : 0;
    // only what is round the shaft
    const parts = f.build().filter((b) => b.layer === 'main').map(({ kind, geometry: g }) => {
      const [p, all] = [g.attributes.position.array, g.index.array];
      const index = [];
      for (let i = 0; i < all.length; i += 3) if ([0, 1, 2].some((k) => Math.abs(p[3 * all[i + k]] - s.x) < 2.6 && Math.abs(p[3 * all[i + k] + 2] - s.z) < 2.6 && p[3 * all[i + k] + 1] < y0 + 0.3)) index.push(all[i], all[i + 1], all[i + 2]);
      return { kind, position: p, index: Uint32Array.from(index) };
    }).filter((p) => p.index.length);
    const cast = caster(parts);
    let out = 0;
    for (const y of [-1.3, -2.4]) for (let i = 0; i < 700; i++) {
      const [up, a] = [0.1 - (1.1 * (i + 0.5)) / 700, i * 2.39996];
      const c = Math.sqrt(1 - up * up);
      if (!cast([s.x, y0 + y, s.z], [c * Math.cos(a), up, c * Math.sin(a)], 12)) out++;
    }
    eq(out, 0, `${id}: ways out`);
  }
});

test('mines: what lines the top of a shaft runs on far below where the cave takes over, then thins out to rock, but for the lab', async () => {
  const { SEAM } = await import('../../src/terminal/mine.js');
  for (const q of FEET) {
    const cast = caster(thing(`mine-${q.id}`).parts.filter((p) => p.layer === 'main'));
    const kind = ['tarn', 'gate'].includes(q.id) ? ['lining'] : ['steel', 'armour'];
    const share = (a, b) => {
      let [hit, all] = [0, 0];
      for (let d = a; d < b; d += 0.37) for (let s = 0; s < 4; s++) for (const off of [-0.7, 0.5]) {
        const t = q.yaw + (s * Math.PI) / 2;
        const h = cast([q.x + off * Math.cos(t), q.y + q.deep - d, q.z - off * Math.sin(t)], [Math.sin(t), 0, Math.cos(t)], 5);
        all++;
        if (h && kind.includes(h.kind) && Math.abs(h.d - 1.38) < 0.1) hit++;
      }
      return hit / all;
    };
    const [top, mid, low] = [share(SEAM - 1.5, 24), share(27, 38), share(48, 70)];
    // the lab's is steel to the foot
    ok(top > 0.9 && (q.id === 'lab' ? mid > 0.9 && low > 0.9 : mid > 0.15 && mid < 0.85 && low === 0), `${q.id}: ${[top, mid, low].map((v) => v.toFixed(2))}`);
  }
});

test('mines: each lift takes you up into its place, out of the cage, and back down', async () => {
  const { createMine } = await import('../../src/terminal/mine.js');
  const valley = await loadLand('/Assets/World/land/');
  const top = createWalker({ land: valley, plan: { solids: siteSolids() }, deck: (x, z) => deckAt(x, z, valley.height), x: 0, z: 0 });
  const mine = createMine({ land: valley, top });
  // the lake house's own ride is in world-below
  for (const id of ['lab', 'stacks']) {
    const foot = FEET.find((q) => q.id === id);
    const s = SHAFTS.find((q) => q.site === id);
    const site = SITES.find((q) => q.id === id);
    const ride = (end) => {
      ok(mine.offer()?.act, `${id}: ${mine.offer()?.text}`);
      mine.offer().act();
      let was = mine.view();
      for (let i = 0; i < 60 * 40 && mine.where !== end; i++) {
        const v = mine.step(1 / 60, {});
        if (v.scene === was.scene) ok(Math.hypot(...v.pos.map((q, k) => q - was.pos[k])) < 0.2, `${id}: a jump at ${v.depth.toFixed(1)}`);
        was = v;
      }
      eq(mine.where, end);
    };
    mine.enter({ x: foot.x, z: foot.z, yaw: foot.yaw, pitch: 0 });
    eq(mine.at, id);
    ok(/up/.test(mine.offer().text), mine.offer().text);
    ride('above');
    const local = () => worldToSite(site, top.pose.pos[0], top.pose.pos[2]);
    ok(Math.hypot(local()[0] - s.x, local()[1] - s.z) < 0.3, `${id}: up at ${local().map((v) => v.toFixed(1))}`);
    ok(Math.abs(top.pose.pos[1] - valley.height(site.x, site.z) - s.floor - WALK.eye) < 0.02, `${id}: on its floor`);
    top.place(...siteToWorld(site, s.x, s.z), site.yaw + Math.PI);
    for (let i = 0; i < 130; i++) mine.step(1 / 60, { fwd: 1 });
    ok(local()[1] > s.z + 2.4, `${id}: walked out to ${local().map((v) => v.toFixed(1))}`);
    ok(!mine.offer()?.act, 'nothing to ride out here');
    top.place(...siteToWorld(site, s.x, s.z), site.yaw);
    ok(/down/.test(mine.offer().text), mine.offer().text);
    ride('below');
    const p = mine.view().pos;
    ok(Math.hypot(p[0] - foot.x, p[1] - foot.y - WALK.eye, p[2] - foot.z) < 0.4, `${id}: down at ${p.map((v) => v.toFixed(1))}`);
  }
});

test('mines: the ground is opened over the nearest shaft', async () => {
  const { createTerrain } = await import('../../src/world/terrain.js');
  const t = createTerrain(THREE, await loadLand('/Assets/World/land/'));
  for (const s of SHAFTS) {
    const site = SITES.find((q) => q.id === s.site);
    const [x, z] = siteToWorld(site, s.x + 4, s.z + 3);
    eq(shaftNear(x, z).site, s.site);
    t.update({ x, z });
    const [wx, wz] = siteToWorld(site, s.x, s.z);
    // over the lake house's the whole cellar is open
    if (s.site === 'tarn') ok(Math.abs(t.wide.x - (CELLAR.x1 - CELLAR.x0) / 2) < 0.2 && Math.abs(t.wide.y - (CELLAR.z1 - (s.z - s.w / 2)) / 2) < 0.2, `${t.wide.toArray()}`);
    else ok(Math.hypot(t.well.x - wx, t.well.y - wz) < 0.01 && Math.abs(t.wide.x - s.w / 2) < 0.01, `${s.site}: ${t.well.toArray()}`);
    ok(Math.abs(t.well.z - Math.cos(site.yaw)) < 1e-6);
  }
});

test('mines: deep in a tunnel only what is near is drawn, and its own lights are lit', async () => {
  const { createBelow } = await import('../../src/world/below.js');
  const deep = Object.fromEntries(['cavern', 'cathedral', 'cage', 'lamp', 'lever', 'cabin', 'cabindoor', 'cabinpane', 'key-up', 'key-down', ...TUNNELS.map((t) => `mine-${t.id}`)].map((id) => [id, thing(id)]));
  const b = createBelow(THREE, { deep, paint: { head: '', grade: '' }, brush: { value: null } });
  const t = TUNNELS[0];
  const [mouth, mid] = [spot(t, 3, 0, 1.1), spot(t, 70, 0, 1.1)];
  b.update({ s: 0, still: true, pos: [0, 1.1, 4] });
  ok(b.shown.cave && b.shown.pieces > 0, 'from the cave: the cave and the mouths');
  let hides = 0;
  b.scene.traverse((m) => m.material?.transparent && m.children.some((c) => c.renderOrder === -1) && hides++);
  eq(hides, 0, 'clear glass that hides what is behind it');
  const all = b.shown.of;
  b.update({ s: 0, still: true, pos: mouth });
  ok(b.shown.cave, 'from the mouth: the cave');
  b.update({ s: 0, still: true, pos: mid });
  ok(!b.shown.cave && b.shown.pieces > 0 && b.shown.pieces < all / 2, `${b.shown.pieces} of ${all}`);
  ok(b.shown.lamps.length === 8 && b.shown.lamps.some((q) => Math.hypot(q.x - mid[0], q.z - mid[2]) < 11), 'lit round you');
  b.dispose();
});
