import { test, ok, eq } from './run.js';
import { createForge, STATES } from '../../src/world/forge.js';
import * as works from '../../src/world/works.js';
import { gate, lab, stacks, car, waterTower } from '../../src/world/relics.js';

const THREE = await import('three');
const forge = () => createForge(THREE, 7);
// every vertex of a forge's meshes, and its triangle count
const all = (f) => {
  const p = [];
  let tris = 0;
  for (const { geometry: g } of f.build()) {
    p.push(...g.attributes.position.array);
    tris += g.index.count / 3;
    ok(g.attributes.position.array.every(Number.isFinite) && g.attributes.normal.array.every(Number.isFinite), 'finite numbers');
    g.dispose();
  }
  return { p, tris };
};

test('works: a board has bevelled edges, and a snapped one splinters', () => {
  const sound = forge();
  sound.plank('wood', [0, 1, 0], [3, 1, 0], 0.2, 0.04, { snap: 0 });
  const [{ geometry: g }] = sound.build();
  const n = g.attributes.normal.array;
  const dirs = new Set();
  for (let i = 0; i < n.length; i += 3) dirs.add([n[i], n[i + 1], n[i + 2]].map((v) => v.toFixed(1)).join());
  ok(dirs.size >= 10, `${dirs.size} face directions`);
  const ends = (o) => {
    const f = forge();
    f.plank('wood', [0, 1, 0], [3, 1, 0], 0.2, 0.04, o);
    const { p } = all(f);
    const x = p.filter((_, i) => i % 3 === 0 && p[i] > 2);
    return Math.max(...x) - Math.min(...x);
  };
  ok(ends({ snap: 0 }) < 0.02 && ends({ snapB: 0.4 }) > 0.12, `end spread ${ends({ snap: 0 }).toFixed(3)} sound, ${ends({ snapB: 0.4 }).toFixed(3)} snapped`);
});

test('works: snow lies in a rounded lumpy mantle, thin at its edges', () => {
  const f = forge();
  f.mantle([0, 2, 0], 4, 3, 0.4);
  const { p, tris } = all(f);
  const y = (test) => Math.max(...p.filter((_, i) => i % 3 === 1 && test(p[i - 1], p[i + 1])));
  const mid = y((x, z) => Math.abs(x) < 1 && Math.abs(z) < 0.8);
  const rim = y((x) => Math.abs(x) > 1.97);
  ok(mid > 2.25 && rim < mid - 0.1, `middle ${mid.toFixed(2)}, rim ${rim.toFixed(2)}`);
  ok(tris > 120, `${tris} triangles`);
});

test('works: every structure stands normal, snowed, crooked and destroyed, each its own shape and finely built', () => {
  eq(Object.keys(STATES).join(), 'normal,snowed,crooked,destroyed');
  const KINDS = {
    boardFence: [(f, s) => works.fence(f, [[0, 0], [9, 0]], 'board', s), 900],
    ironFence: [(f, s) => works.fence(f, [[0, 0], [9, 0]], 'iron', s), 1500],
    wireFence: [(f, s) => works.fence(f, [[0, 0], [9, 0]], 'wire', s), 500],
    ironGate: [(f, s) => works.gateway(f, 0, 0, 0, s), 2500],
    mast: [(f, s) => works.mast(f, 0, 0, 0, s), 400],
    pylon: [(f, s) => works.pylon(f, 0, 0, 0, s), 700],
    guardrail: [(f, s) => works.guardrail(f, [[0, 0, 0], [4, 0, 0], [8, 0, 1]], s), 500],
    marker: [(f, s) => works.marker(f, 0, 0, 0, s), 150],
    cabin: [(f, s) => works.cabin(f, 0, 0, 0, s), 7000],
    sign: [(f, s) => works.signboard(f, 0, 0, 0, s), 900],
  };
  for (const [name, [make, least]] of Object.entries(KINDS)) {
    const seen = new Map();
    for (const s of Object.keys(STATES)) {
      const f = forge();
      make(f, s);
      const { p, tris } = all(f);
      ok(tris > least * (s === 'destroyed' ? 0.45 : 1), `${name} ${s}: ${tris} triangles`);
      let top = -Infinity;
      for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]);
      seen.set(`${tris}|${top.toFixed(2)}`, s);
    }
    eq(seen.size, 4, `${name}: four different shapes`);
  }
});

test('works: every piece faces outwards', () => {
  const arch = [[-1, 0], [-1, 1.4], [-0.6, 2], [0, 2.4], [0.6, 2], [1, 1.4], [1, 0]];
  const PIECES = {
    plank: (f) => f.plank('wood', [0, 0, 0], [2, 1, 0.4], 0.3, 0.1, { seg: 2, bow: 0.1 }),
    face: (f) => f.plank('wood', [-1, 0, 0], [1, 0, 0], 0.3, 0.1, { n: [0, 0, 1], face: true }),
    block: (f) => f.block('stone', [0, 1, 0], [1, 2, 0.6], [0.2, 0.4, 0.1], { taper: 0.4 }),
    tube: (f) => f.tube('log', [[0, 0, 0], [0.2, 1, 0], [0, 2, 0.3]], [0.3, 0.2, 0.1], 8),
    stone: (f) => f.stone('rock', [0, 0, 0], [1, 0.8, 1.2]),
    crag: (f) => f.crag('rock', [0, 0, 0], [2, 1.4, 1.6], [0.3, 0.2, 0], { snow: 0 }),
    slab: (f) => f.slab('stone', [[-1, 0], [1, 0], [0, 1]], 0.4),
    sweep: (f) => f.sweep('stone', arch.map(([x, y]) => [x, y, 0]), 0.2, 0.2),
    sweepBack: (f) => f.sweep('stone', arch.map(([x, y]) => [x, y, 0]).reverse(), 0.2, 0.2),
    mantle: (f) => f.mantle([0, 0, 0], 2, 1.4, 0.4),
  };
  const [a, b, c, n, e1, e2, x] = Array.from({ length: 7 }, () => new THREE.Vector3());
  for (const [name, make] of Object.entries(PIECES)) {
    const f = forge();
    make(f);
    let [agree, tris] = [0, 0];
    let volume = 0;
    for (const { geometry: g } of f.build()) {
      const [p, q, idx] = [g.attributes.position, g.attributes.normal, g.index.array];
      for (let i = 0; i < idx.length; i += 3) {
        a.fromBufferAttribute(p, idx[i]);
        b.fromBufferAttribute(p, idx[i + 1]);
        c.fromBufferAttribute(p, idx[i + 2]);
        x.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
        if (x.length() < 1e-9) continue;
        n.fromBufferAttribute(q, idx[i]).add(e1.fromBufferAttribute(q, idx[i + 1])).add(e1.fromBufferAttribute(q, idx[i + 2]));
        tris++;
        if (x.dot(n) > 0) agree++;
        volume += a.dot(b.clone().cross(c));
      }
    }
    ok(agree / tris > 0.97, `${name}: ${agree} of ${tris} faces agree with their shading`);
    if (!['face', 'mantle', 'sweep', 'sweepBack'].includes(name)) ok(volume > 0, `${name}: inside out`);
    if (['face', 'mantle', 'sweep', 'sweepBack'].includes(name)) {
      const f2 = forge();
      make(f2);
      const want = name === 'mantle' ? 1 : 2;
      const g = f2.build()[0].geometry;
      let up = 0;
      for (let i = want; i < g.attributes.normal.array.length; i += 3) up += g.attributes.normal.array[i];
      ok(up > 0, `${name}: faces away`);
    }
  }
});

test('works: shutters and roofs show their faces', () => {
  // the first face toward the eye along a ray, by kind and depth
  const seen = (build, from, dir) => {
    const f = forge();
    build(f, () => 0);
    const ray = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...dir).normalize());
    let best = { distance: Infinity };
    for (const { kind, geometry } of f.build()) {
      const [h] = ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
      if (h && h.distance < best.distance) best = { distance: h.distance, kind, point: h.point };
    }
    return best;
  };
  const g = seen(gate, [3.6, 3.3, 20], [0, 0, -1]);
  ok(['steel', 'armour', 'iron'].includes(g.kind) && g.point.z > -0.5, `gate: ${g.kind} at ${g.point?.z}`);
  // wound up over the way in to the mine lift
  const [s, room] = [2.75, 1.7].map((y) => seen(stacks, [0.3, y, -6], [0, 0, -1]));
  ok(s.kind === 'steel' && s.point.z > -13, `stacks: ${s.kind} at ${s.point?.z}`);
  ok(room.point.z < -14, `the room behind it: ${room.kind} at ${room.point?.z}`);
  const l = seen(lab, [0.4, 2.2, 14], [0, 0, -1]);
  ok(['steel', 'armour', 'iron'].includes(l.kind) && l.point.z > 6, `lab: ${l.kind} at ${l.point?.z}`);
  const c = seen((f) => car(f, 0, 0, 0, 'normal'), [0.1, 9, -1.6], [0, -1, 0]);
  ok(['car', 'snow'].includes(c.kind) && c.point.y > 0.8, `bonnet: ${c.kind} at ${c.point?.y}`);
  const roof = seen((f) => car(f, 0, 0, 0, 'destroyed'), [0.55, 9, 0.9], [0, -1, 0]);
  ok(['car', 'snow'].includes(roof.kind) && roof.point.y > 1.2, `car roof: ${roof.kind} at ${roof.point?.y}`);
  for (const [state, sink] of [['normal', 0], ['snowed', -0.34], ['crooked', -0.14], ['destroyed', -0.2]]) {
    // its roof is there from above and from inside, and nothing lies across the cabin of an open one
    const bareCar = (f) => { f.mantle = () => {}; car(f, 0, 0, 0, state); };
    const [over, under] = [seen(bareCar, [0.2, 9, 0.35], [0, -1, 0]), seen(bareCar, [0.2, 1.12 + sink, 0.35], [0, 1, 0])];
    ok(over.point.y - sink > 1.2 && under.point?.y - sink > 1.15, `${state} roof: ${over.point?.y} from above, ${under.point?.y} from inside`);
    if (state === 'crooked' || state === 'destroyed') {
      const floor = seen(bareCar, [0, 1.15, -0.05], [0, -1, 0]);
      ok(floor.point.y < 0.6, `${state}: ${floor.kind} lies across the cabin at ${floor.point.y.toFixed(2)}`);
    }
  }
  const w = seen((f) => waterTower(f, 'snowed'), [2, 60, 0], [0, -1, 0]);
  ok(w.kind === 'snow', `tank roof: ${w.kind}`);
  const box = seen(gate, [-40, 2.1, 10.4], [1, 0, 0]);
  ok(box.kind === 'container', `container side: ${box.kind} at ${box.point?.x}`);
});

// what a builder shows toward +z over a grid of points: { kind, z } each, seen from z = from
function facing(build, xs, ys, from) {
  const f = forge();
  build(f, () => 0);
  const box = new THREE.Box3();
  const parts = f.build().map(({ kind, geometry }) => ({ kind, mesh: new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()) }));
  parts.forEach((p) => box.expandByObject(p.mesh));
  const ray = new THREE.Raycaster();
  return ys.map((y) => xs.map((x) => {
    ray.set(new THREE.Vector3(x, y, from), new THREE.Vector3(0, 0, -1));
    let best = { kind: null, z: -Infinity };
    for (const { kind, mesh } of parts) {
      const [h] = ray.intersectObject(mesh);
      if (h && h.point.z > best.z) best = { kind, z: h.point.z };
    }
    return best;
  }));
}
const span = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n);

test('works: the gate and the lab have blast doors: thick stepped armour, with even hazard stripes along the foot', async () => {
  const { gateDoors, labDoor } = await import('../../src/world/blast.js');
  for (const [name, build, w, h] of [['gate', (f) => gateDoors(f, 10.4, 5.75), 10.4, 5.75], ['lab', (f) => labDoor(f, 5, 2.1), 5, 2.1]]) {
    const all = facing(build, span(-w / 2 + 0.1, w / 2 - 0.1, 40), span(0.1, h - 0.1, 24), 6).flat();
    ok(all.every((q) => q.kind), `${name}: ${all.filter((q) => !q.kind).length} holes`);
    const z = all.map((q) => q.z).sort((a, b) => a - b);
    ok(z.at(-20) - z[20] > 0.2, `${name}: ${(z.at(-20) - z[20]).toFixed(2)} m of relief`);
    ok(new Set(z.map((v) => v.toFixed(2))).size >= 8, `${name}: ${new Set(z.map((v) => v.toFixed(2))).size} depths`);
    // the stripes: as much paint as steel, in at least 8 runs of about one width
    const [row] = facing(build, span(-w / 2 + 0.3, w / 2 - 0.3, 260), [0.26], 6);
    const runs = [];
    row.forEach((q, i) => (i && (q.kind === 'paint') === runs.at(-1)[0] ? runs.at(-1)[1]++ : runs.push([q.kind === 'paint', 1])));
    const paint = runs.slice(1, -1).filter(([p]) => p).map(([, n]) => n);
    ok(paint.length >= 8 && Math.max(...paint) <= Math.min(...paint) + 3, `${name} stripes: ${paint}`);
  }
});

test('works: a car door hangs open once, its doorway empty', () => {
  const f = forge();
  car(f, 0, 0, 0, 'crooked');
  const ray = new THREE.Raycaster(new THREE.Vector3(-4, 0.62, 0.12), new THREE.Vector3(1, 0, 0));
  let best = { distance: Infinity };
  for (const { kind, geometry } of f.build()) for (const h of ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))) if (h.distance < best.distance) best = { distance: h.distance, kind, x: h.point.x };
  ok(best.kind !== 'car' && best.x > -0.7, `met ${best.kind} at ${best.x?.toFixed(2)}`);
});

test('works: a water tower stands on sloping ground, every leg in the snow', () => {
  const f = forge();
  const g = (x, z) => 0.22 * x - 0.1 * z;
  waterTower(f, 'snowed', { g });
  const { p } = all(f);
  for (let i = 0; i < 6; i++) {
    const [x, z] = [4.6 * Math.cos((i / 6) * Math.PI * 2), 4.6 * Math.sin((i / 6) * Math.PI * 2)];
    let low = Infinity;
    for (let k = 0; k < p.length; k += 3) if (Math.hypot(p[k] - x, p[k + 2] - z) < 0.6) low = Math.min(low, p[k + 1]);
    ok(low < g(x, z) - 0.1, `leg ${i}: ${(low - g(x, z)).toFixed(2)} m over the snow`);
  }
});

test('works: tubes glow in a steel channel', () => {
  const f = forge();
  works.tubes(f, [0, 2, 0], [0, 0, 0], 1.6);
  const kinds = f.build().map((q) => q.kind);
  ok(kinds.includes('glow:tube') && kinds.includes('steel') && f.marks.some((m) => m.name === 'lamp' && m.colour === 'tube'), kinds.join());
});

test('works: the pod stands tall and slim', async () => {
  const { pod } = await import('../../src/world/pod.js');
  const f = forge();
  pod(f);
  const g = f.build().find((m) => m.kind === 'hull').geometry;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  ok(max.y > 3.4 && max.y - min.y > 1.25 * (max.x - min.x), `${(max.x - min.x).toFixed(2)} wide, ${(max.y - min.y).toFixed(2)} tall`);
  const h = forge();
  pod(h);
  let wide = 0;
  for (const q of h.build()) {
    const p = q.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) wide = Math.max(wide, Math.hypot(p[i], p[i + 2]));
  }
  ok(wide < 1.45, `no legs: nothing past ${wide.toFixed(2)} m`);
});

test('works: the ground heaped round the rammed pod is open at its hatch', async () => {
  const { bed } = await import('../../src/world/pod.js');
  const f = forge();
  bed(f);
  const { p } = all(f);
  let [high, front] = [0, 0];
  for (let i = 0; i < p.length; i += 3) {
    high = Math.max(high, p[i + 1]);
    if (Math.abs(p[i]) < 0.35 && p[i + 2] < 0) front = Math.max(front, p[i + 1]);
  }
  ok(high > 0.3 && front < 0.14, `${high.toFixed(2)} m of it, ${front.toFixed(2)} at the hatch`);
});

test('works: snow on a rail lies along it, down a slope too', () => {
  for (const state of ['normal', 'snowed', 'crooked', 'destroyed']) {
    const f = createForge(THREE, 5, { drape: true });
    works.guardrail(f, Array.from({ length: 9 }, (_, i) => [0.4 * i, -0.9 * i, 3 * i]), state);
    const snow = f.build().filter((m) => m.kind === 'snow').map((m) => m.geometry.attributes.position.array);
    ok(snow.length, `${state}: some snow`);
    let off = 0;
    for (const p of snow) for (let i = 0; i < p.length; i += 3) off = Math.max(off, Math.abs(p[i + 1] + 0.3 * p[i + 2] - 0.78));
    ok(off < 0.75, `${state}: snow ${off.toFixed(2)} m off the rail`);
  }
});

test('works: a piece set down lies on sloping ground', () => {
  const f = forge();
  const g = (x, z) => 0.3 * x - 0.1 * z;
  f.settle(() => f.block('steel', [3, 5, 1], [1.4, 0.1, 1.2], [0.1, 0.4, 0.3]), g);
  f.settle(() => f.block('steel', [-3, -2, 1], [1, 1, 1], [0.4, 0, 0.3]), g);
  for (const [a, b] of [[0, 9], [-9, 0]]) {
    const { p } = all(f);
    const gaps = [];
    for (let i = 0; i < p.length; i += 3) if (p[i] > a && p[i] < b) gaps.push(p[i + 1] - g(p[i], p[i + 2]));
    ok(Math.min(...gaps) < 0 && Math.min(...gaps) > -0.3, `lowest ${Math.min(...gaps).toFixed(2)}`);
  }
});

test('works: the pod and the wreck show their plates outside', async () => {
  const { pod } = await import('../../src/world/pod.js');
  const { crash, PIECES } = await import('../../src/world/wreck.js');
  // how much of what a ring of rays from outside meets is plate, not lining
  const share = (build, [x, y, z], far) => {
    const f = forge();
    build(f, () => 0);
    const meshes = f.build().map(({ kind, geometry }) => Object.assign(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()), { kind }));
    let [hull, lining] = [0, 0];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const from = new THREE.Vector3(x + far * Math.cos(a), y, z + far * Math.sin(a));
      const [h] = new THREE.Raycaster(from, new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a))).intersectObjects(meshes);
      if (h?.object.kind === 'hull') hull++;
      if (h?.object.kind === 'char') lining++;
    }
    return hull / Math.max(1, hull + lining);
  };
  const a = share(pod, [0, 1.3, 0], 6);
  const b = share(crash, [PIECES.hull[0], 1.5, PIECES.hull[1]], 3.3);
  ok(a > 0.8 && b > 0.6, `pod ${a.toFixed(2)}, wreck ${b.toFixed(2)}`);
});

test('works: a hole torn in a sheet has a smooth edge, not stairs', () => {
  const f = forge();
  f.sheet('steel', (u, v) => [u * 4, 0, v * 4], 16, 16, { skip: (u, v) => Math.hypot(u - 0.5, v - 0.5) < 0.3 });
  const g = f.build()[0].geometry;
  const [p, idx] = [g.attributes.position.array, g.index.array];
  const edges = new Map();
  for (let t = 0; t < idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const at = (i) => [0, 2].map((k) => p[idx[t + i] * 3 + k].toFixed(3)).join();
    const key = [at(a), at(b)].sort().join('|');
    edges.set(key, (edges.get(key) ?? 0) + 1);
  }
  let [n, off] = [0, 0];
  for (const [key, count] of edges) for (const q of count === 1 ? key.split('|') : []) {
    const [x, z] = q.split(',').map(Number);
    if (Math.min(x, z, 4 - x, 4 - z) < 0.01) continue;
    n++;
    off = Math.max(off, Math.abs(Math.hypot(x - 2, z - 2) - 1.2));
  }
  ok(n > 20 && off < 0.03, `${n} edge points, up to ${off.toFixed(3)} m off the circle`);
});
