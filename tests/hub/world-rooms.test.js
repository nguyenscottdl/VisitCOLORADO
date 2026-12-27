import { test, ok, eq } from './run.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { loadLand } from '../../src/world/land.js';
import { createWalker, WALK } from '../../src/world/walk.js';
import { planScenery } from '../../src/world/scenery.js';
import { siteSolids, SITES } from '../../src/world/sites.js';
import { HOMES } from '../../src/world/homes.js';
import { createForge } from '../../src/world/forge.js';
import { room } from '../../src/world/interiors.js';
import { DOORS, INSIDES, FAR, floorIn, insideSolids, roomAt, comeIn, doorAt } from '../../src/world/rooms.js';
import { makeRoom } from '../../src/world/make.js';
import { KINDS } from '../../src/world/stuff.js';
import { createDoors } from '../../src/terminal/rooms.js';

let land = null;
const valley = async () => (land ??= await loadLand('/Assets/World/land/'));
const walkerOn = (l) => createWalker({ land: l, plan: { solids: siteSolids() } });
// whether two turned boxes overlap by more than slack
const clash = (a, b, slack = 0.05) => {
  const reach = (q, w) => 0.5 * (q.w * Math.abs(Math.cos((q.yaw ?? 0) - w)) + q.d * Math.abs(Math.sin((q.yaw ?? 0) - w)));
  const turns = [a.yaw ?? 0, (a.yaw ?? 0) + Math.PI / 2, b.yaw ?? 0, (b.yaw ?? 0) + Math.PI / 2];
  return !turns.some((w) => Math.abs((a.x - b.x) * Math.cos(w) - (a.z - b.z) * Math.sin(w)) > reach(a, w) + reach(b, w) - slack);
};
const walls = (w, d) => [[0, -d / 2 - 0.5, w, 1], [0, d / 2 + 0.5, w, 1], [-w / 2 - 0.5, 0, 1, d], [w / 2 + 0.5, 0, 1, d]].map(([x, z, a, b]) => ({ x, z, w: a, d: b }));

test('rooms: the sound cabins, the chapel, lone cabins, stores and a motel all have doors', () => {
  const of = (re) => DOORS.filter((q) => re.test(q.id)).length;
  eq([of(/^camp/), of(/^row/), of(/^chapel/)].join(), '3,5,1');
  const what = (w) => HOMES.filter((h) => h.what === w).length;
  ok(HOMES.filter((h) => h.houses).length >= 6 && what('store') >= 2 && what('motel') >= 1, HOMES.map((h) => h.what).join());
  ok(of(/^motel/) >= 3, 'motel rooms');
  eq(new Set(DOORS.map((q) => q.id)).size, DOORS.length, 'each its own');
});

test('rooms: the house nearest the chapel opens, and a priest lived in it', () => {
  const chapel = SITES.find((s) => s.id === 'chapel');
  const far = (q) => Math.hypot(q.at[0] - chapel.x, q.at[1] - chapel.z);
  const [first] = DOORS.filter((d) => !d.id.startsWith('chapel')).sort((a, b) => far(a) - far(b));
  eq(first.inside, 'priest', first.id);
  ok(['oratory', 'vestments', 'bed', 'desk'].every((k) => INSIDES.priest.things.some(([of]) => of.endsWith(k))), 'his altar, his robes, his bed and his desk');
});

test('rooms: what is behind a door never changes, and the lake cabins differ', () => {
  const now = DOORS.map((q) => `${q.id}:${q.inside}`).join(' ');
  eq(now, 'camp-1:radio camp-3:trapperless row-1:lane1 row-2:lane2 row-3:rowhall row-4:lane4 row-5:lane5 camp-4:bathhouse chapel-1:chapel shore:reader reeds:boatless bluff:radioless ridge:trapper bend:trapperless halfway-1:station halfway-2:bunks halfway-3:power far:readerless store:store fuel:fuel motel-1:motel motel-4:holed motel-5:lobby works-1:workshop square-1:home terrace-1:clinic bank-1:green turning-1:turning lastyard-1:priest lab-1:redline foundry-1:bakery works-2:family square-2:townhall square-3:post terrace-2:ochre bank-2:rose slope-1:slope flat-202:flatfamily flat-301:flatgran flat-405:flatstudent flat-503:flatmusic flat-604:flatnight flat-702:flatmoving flat-801:flatwatch flat-906:flatcomics flat-1003:flatnew flat-1202:flatchief watch-1:kura halt-1:station9');
  ok(new Set(DOORS.filter((q) => /^(row|shore|reeds|bluff)/.test(q.id)).map((q) => q.inside)).size >= 2);
});

test('rooms: you can stand at every door, open it, and are let out facing away from it', async () => {
  const w = walkerOn(await valley());
  for (const q of DOORS) {
    w.place(q.out.x, q.out.z, q.out.yaw + Math.PI);
    const [x, , z] = w.pose.pos;
    ok(Math.hypot(x - q.out.x, z - q.out.z) < 0.25, `${q.id}: something stands before it, ${(x - q.out.x).toFixed(2)},${(z - q.out.z).toFixed(2)}`);
    const on = (d) => (d.storey ?? 0) === (q.storey ?? 0);
    const at = doorAt(x, z, q.out.yaw + Math.PI, on);
    ok(at?.q === q && at.go === 'in', `${q.id}: not offered`);
    eq(doorAt(x, z, q.out.yaw, on), null, `${q.id}: not with your back to it`);
    // and you can walk away from it
    let far = 0;
    for (let k = -3; k <= 3; k++) {
      w.place(q.out.x, q.out.z, q.out.yaw + k * 0.45);
      for (let i = 0; i < 260; i++) w.step(0.016, { fwd: 1 });
      far = Math.max(far, Math.hypot(w.pose.pos[0] - x, w.pose.pos[2] - z));
    }
    ok(far > 4, `${q.id}: shut in after ${far.toFixed(1)} m`);
  }
});

test('rooms: nothing in a room stands in anything else or before its door', () => {
  const bad = [];
  for (const [id, { w, d, door, things, kind }] of Object.entries(INSIDES)) {
    // the houses of several rooms are looked over in world-interiors
    if (kind === 'house') continue;
    const all = insideSolids(id).slice(4).map(([x, z, a, b, yaw], i) => ({ what: things[i]?.[0] ?? 'inner wall', x, z, w: a, d: b, yaw }));
    all.forEach((a, i) => {
      for (const b of all.slice(0, i)) if (!(a.what === 'inner wall' && b.what === a.what) && clash(a, b)) bad.push(`${id}: ${a.what} in ${b.what} at ${a.x},${a.z}`);
      if (a.what !== 'inner wall') for (const b of walls(w, d)) if (clash(a, b, 0.14)) bad.push(`${id}: ${a.what} in a wall at ${a.x},${a.z}`);
      if (clash(a, { x: door, z: d / 2 - 0.8, w: 0.95, d: 1.6 })) bad.push(`${id}: ${a.what} before the door`);
    });
  }
  eq(bad.join(' | '), '');
});

test('rooms: you walk about in every room, cannot leave through its walls, and find the door again', async () => {
  const w = walkerOn(await valley());
  for (const q of DOORS) {
    const at = comeIn(q);
    w.place(at.x, at.z, at.yaw);
    ok(Math.hypot(w.pose.pos[0] - at.x, w.pose.pos[2] - at.z) < 0.05 && Math.abs(w.pose.pos[1] - WALK.eye - (INSIDES[q.inside].kind === 'house' ? floorIn(INSIDES[q.inside], at.x - q.x, at.z - q.z) : 0)) < 0.01, `${q.id}: where you come in, ${w.pose.pos.map((v) => v.toFixed(2))}`);
    eq(doorAt(at.x, at.z, 0), null, `${q.id}: the room before you`);
    eq(doorAt(at.x, at.z, Math.PI)?.go, 'out', `${q.id}: the door behind you`);
    let far = 0;
    for (let k = 0; k < 16; k++) {
      w.place(at.x, at.z, (k * Math.PI) / 8);
      for (let i = 0; i < 700; i++) w.step(0.016, { fwd: 1, turn: 0.35 * Math.sin(i * 0.02 + k) });
      const [x, , z] = w.pose.pos;
      ok(roomAt(x, z) === q, `${q.id}: out through a wall at ${(x - q.x).toFixed(1)},${(z - q.z).toFixed(1)}`);
      far = Math.max(far, Math.hypot(x - at.x, z - at.z));
    }
    ok(far > 0.4 * INSIDES[q.inside].d, `${q.id}: ${far.toFixed(1)} m of room`);
    ok(!w.fits(q.x + INSIDES[q.inside].w / 2 + 3, q.z, 0.3), `${q.id}: no standing behind the wall`);
  }
  ok(Math.min(...DOORS.map((q) => q.x)) > FAR);
});

test('rooms: each is closed all round, has a fire or a lamp, and nothing hangs in the air', () => {
  const ray = new THREE.Raycaster();
  for (const [id, { w, d, h }] of Object.entries(INSIDES)) {
    const made = makeRoom(THREE, id);
    const meshes = made.parts.map((p) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
      g.setIndex(new THREE.BufferAttribute(p.index, 1));
      return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    });
    const open = [];
    for (let i = 0; i < 260; i++) {
      const [y, a] = [1 - (2 * (i + 0.5)) / 260, i * 2.39996];
      const s = Math.sqrt(1 - y * y);
      for (const from of [[0, 1.5, 0], [0.3 * w, 1.3, 0.3 * d]]) {
        ray.set(new THREE.Vector3(...from), new THREE.Vector3(s * Math.cos(a), y, s * Math.sin(a)));
        if (!ray.intersectObjects(meshes).length) open.push(`${(s * Math.cos(a)).toFixed(2)},${y.toFixed(2)},${(s * Math.sin(a)).toFixed(2)}`);
      }
    }
    ok(!open.length, `${id}: open to ${open.length} ways: ${open.slice(0, 4).join(' ')}`);
    ok(made.marks.some((m) => m.name === 'fire' || m.name === 'light' || m.name === 'lamp'), `${id}: dark`);
    const tris = made.parts.reduce((n, p) => n + p.index.length / 3, 0);
    ok(tris > 9000 && tris < 420000, `${id}: ${tris} triangles`);
    for (const p of made.parts) for (let i = 1; i < p.position.length; i += 3) if (p.position[i] > h + 6.5 || p.position[i] < -0.6) return ok(false, `${id}: ${p.kind} at ${p.position[i]}`);
  }
});

test('rooms: the houses stand on level ground by a road, clear of each other and of everything else', async () => {
  const l = await valley();
  const plan = planScenery(l);
  const mine = new Set(HOMES.map((h) => h.id));
  const solid = plan.solids.filter((b) => !mine.has(b.of));
  for (const h of HOMES) {
    const it = plan.items.find((q) => q.id === h.id);
    ok(it, `${h.id} is not there`);
    if (h.houses || h.what === 'grounds') continue;
    const [hw, hd] = h.what === 'motel' ? [11.7, 4.4] : h.what === 'store' ? [4.8, 5] : [2.8, 3];
    let [lo, hi] = [Infinity, -Infinity];
    for (let a = -1; a <= 1; a += 0.25) for (let b = -1; b <= 1; b += 0.25) {
      const [x, z] = [h.x + a * hw * Math.cos(h.yaw) + b * hd * Math.sin(h.yaw), h.z - a * hw * Math.sin(h.yaw) + b * hd * Math.cos(h.yaw)];
      const y = l.height(x, z);
      [lo, hi] = [Math.min(lo, y), Math.max(hi, y)];
    }
    ok(hi - lo < 0.35, `${h.id}: the ground under it rises ${(hi - lo).toFixed(2)} m`);
    const box = { x: h.x, z: h.z, w: 2 * hw, d: 2 * hd, yaw: h.yaw };
    const in2 = solid.filter((b) => clash(box, b));
    ok(!in2.length, `${h.id}: on ${in2.length} things, ${in2.slice(0, 2).map((b) => `${b.x.toFixed(0)},${b.z.toFixed(0)}`)}`);
    ok(SITES.every((s) => Math.hypot(s.x - h.x, s.z - h.z) > s.r + h.r), `${h.id}: in a place`);
    const road = Math.min(...l.roads.flatMap((r) => r.points.map(([x, z]) => Math.hypot(x - h.x, z - h.z))));
    ok(road > 9 && road < 32, `${h.id}: ${road.toFixed(0)} m from a road`);
  }
});

test('switch: strip lights have one by the way out, on the wall and in sight', () => {
  let n = 0;
  for (const [id, R] of Object.entries(INSIDES)) {
    if (R.kind === 'house') continue;
    const made = makeRoom(THREE, id);
    const strips = made.marks.filter((m) => m.what === 'strip light');
    const all = made.marks.filter((m) => m.name === 'switch');
    eq(all.length, strips.length ? 1 : 0, `${id}: switches`);
    if (!strips.length) continue;
    n++;
    const [x, y, z] = all[0].at.slice(12, 15);
    ok(Math.abs(x - R.door) < 1.1 && Math.abs(x - R.door) > 0.6 && y > 1 && y < 1.4 && R.d / 2 - z < 0.1, `${id}: at ${[x, y, z].map((v) => v.toFixed(2))}`);
    ok(!R.windows.some(([wall, u, , w]) => wall === 'front' && Math.abs(u - x) < w / 2 + 0.1), `${id}: in a window`);
    const eye = new THREE.Vector3(R.door, 1.1, R.d / 2 - 1.2);
    const to = new THREE.Vector3(x, y, z);
    const ray = new THREE.Raycaster(eye, to.clone().sub(eye).normalize());
    const near = Math.min(...made.parts.map((p) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
      g.setIndex(new THREE.BufferAttribute(p.index, 1));
      return ray.intersectObject(new THREE.Mesh(g, new THREE.MeshBasicMaterial()))[0]?.distance ?? Infinity;
    }));
    ok(Math.abs(near - eye.distanceTo(to)) < 0.08, `${id}: hidden, ${near.toFixed(2)} of ${eye.distanceTo(to).toFixed(2)} m`);
  }
  ok(n >= 4, `${n} rooms with strip lights`);
});

test('rooms: the snow blown in faces up', () => {
  for (const [id, R] of Object.entries(INSIDES)) {
    if (!R.snow) continue;
    const f = createForge(THREE, 5, { dry: true });
    room(f, id);
    const { geometry: g } = f.build().find((p) => p.kind === 'snow');
    const at = (i) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, i);
    let [up, down] = [0, 0];
    for (let t = 0; t < g.index.count; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => at(g.index.getX(t + k)));
      const n = b.sub(a).cross(c.sub(a)).y;
      n > 0 ? (up += n) : (down -= n);
    }
    ok(up > 5 * down, `${id}: ${up.toFixed(1)} up, ${down.toFixed(1)} down`);
  }
});

test('rooms: each house has tiles of its own colour in its bath', () => {
  const seen = (id) => {
    const f = createForge(THREE, 5, { dry: true });
    room(f, id);
    const { geometry: g } = f.build().find((p) => p.kind === 'china');
    const base = new THREE.Color(KINDS.china.color).toArray();
    const sum = [0, 0, 0];
    for (let i = 0; i < g.attributes.color.count; i++) for (const c of [0, 1, 2]) sum[c] += g.attributes.color.array[i * g.attributes.color.itemSize + c] * base[c];
    return sum.map((v) => v / g.attributes.color.count);
  };
  const [motel, slope, rose] = ['motel', 'slope', 'rose'].map(seen);
  ok(motel[0] > 1.1 * motel[2], `the motel's are cream: ${motel.map((v) => v.toFixed(2))}`);
  ok(slope[2] > 1.4 * slope[0], `the house on the slope has blue: ${slope.map((v) => v.toFixed(2))}`);
  ok(rose[0] > 1.2 * rose[1], `the rose house has rose: ${rose.map((v) => v.toFixed(2))}`);
});

test('rooms: no candle or lamp is left on what has fallen over', () => {
  for (const [id, R] of Object.entries(INSIDES)) {
    const down = R.things.filter((q) => q[4]?.fall && ['table', 'stand', 'desk'].includes(q[0]));
    if (!down.length) continue;
    const { marks } = makeRoom(THREE, id);
    const lit = marks.filter((m) => m.name === 'light').map((m) => [m.what, ...m.at.slice(12, 15)]);
    for (const [what, x, z] of down) for (const [name, a, y, b] of lit) if (y < 1.4) ok(Math.hypot(a - x, b - z) > 1.2, `${id}: a ${name ?? 'light'} on the fallen ${what}`);
  }
});

test('rooms: the lab is a hospital you go through to its lift: every room of it can be walked into, and its two doors lead out and down', async () => {
  const l = await valley();
  const w = walkerOn(l);
  const q = DOORS.find((d) => d.id === 'lab-1');
  const s = SITES.find((p) => p.id === 'lab');
  const doors = createDoors({ walker: w });
  const pass = () => {
    const { pos, yaw } = w.pose;
    const o = doors.offer(pos[0], pos[2], yaw);
    ok(o, `nothing to open at ${pos.map((v) => v.toFixed(1))}`);
    o.act();
    for (let i = 0; i < 90; i++) doors.step(1 / 60);
    return o.text;
  };
  // everywhere you get to from the front door
  const at = comeIn(q);
  const seen = new Set();
  const queue = [[Math.round(at.x / 0.2), Math.round(at.z / 0.2)]];
  while (queue.length) {
    const [i, j] = queue.pop();
    const k = `${i},${j}`;
    if (seen.has(k) || !w.fits(i * 0.2, j * 0.2, 0.3)) continue;
    seen.add(k);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) queue.push([i + a, j + b]);
  }
  for (const [name, x, z] of [['lobby', 0.4, 4.4], ['surgery', -8, 3], ['ward', 8, 4.2], ['laboratory', -5.4, -2.6], ['theatre', 5.4, -2.4], ['lift door', 0, -6.6], ['corridor', -9, 0.1]])
    ok([0, 1, -1, 2, -2].some((a) => [0, 1, -1, 2, -2].some((b) => seen.has(`${Math.round((q.x + x) / 0.2) + a},${Math.round((q.z + z) / 0.2) + b}`))), `${name}: shut off`);
  // in by the front, down by the back, up again and out
  w.place(q.out.x, q.out.z, q.out.yaw + Math.PI);
  ok(/Redline/.test(pass()) && doors.room === q, 'in');
  w.place(q.x, q.z - INSIDES.redline.d / 2 + 0.9, 0);
  ok(/lift/.test(pass()) && !doors.room, 'down');
  const [dx, dz] = [w.pose.pos[0] - s.x, w.pose.pos[2] - s.z];
  const [x, z] = [dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw), dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)];
  ok(Math.abs(x) < 1 && z > 3.5 && z < 5.5, `in the hall of the lift: ${x.toFixed(1)},${z.toFixed(1)}`);
  let near = 9;
  const LEAN = 0.31;
  for (let i = 0; i < 400; i++) { w.step(1 / 60, { fwd: i > 60 ? 1 : 0, turn: i < 60 ? LEAN : 0 }); const p = w.pose.pos; const [a, b] = [p[0] - s.x, p[2] - s.z]; near = Math.min(near, Math.hypot(a * Math.cos(s.yaw) - b * Math.sin(s.yaw) - 3.9, a * Math.sin(s.yaw) + b * Math.cos(s.yaw) + 1.6)); }
  ok(near < 3.5, `you can walk to the lift, ${near.toFixed(1)} m`);
  w.place(q.back.out.x, q.back.out.z, q.back.out.yaw + Math.PI);
  ok(/back/.test(pass()) && doors.room === q, 'up');
  w.place(q.x, q.z + INSIDES.redline.d / 2 - 0.9, Math.PI);
  pass();
  ok(Math.hypot(w.pose.pos[0] - q.out.x, w.pose.pos[2] - q.out.z) < 0.4, 'and out by the front door');
});
