import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { createWalker, WALK } from '../../src/world/walk.js';
import { siteSolids, siteToWorld, SITES, roofedAt, roomNear } from '../../src/world/sites.js';
import { FLATS, FLAT_FRONTS, HIGH, KIT, LIFT, doorway, inFlat, openFlats, storey, takes } from '../../src/world/highplan.js';
import { DOORS, INSIDES, doorAt } from '../../src/world/rooms.js';
import { FRONTS } from '../../src/world/fronts.js';
import { highrise, storeys } from '../../src/world/highrise.js';
import { createForge } from '../../src/world/forge.js';
import { pack } from '../../src/world/make.js';
import * as tiny from '../../src/world/tiny.js';
import { createHighrise } from '../../src/world/towerwalk.js';
import { LABCAMP } from '../../src/world/campplan.js';
import { planScenery } from '../../src/world/scenery.js';
import * as THREE from 'three';
import { LEAFZ, slideAt, towerCab, towerLeaf, towerSlide } from '../../src/world/towerlift.js';

const land = await loadLand('/Assets/World/land/');
const s = SITES.find((q) => q.id === 'stacks');
const tower = createHighrise(land);
const { n, floor, stair, w, d } = HIGH;
const newWalker = () => createWalker({ land, plan: { solids: siteSolids() }, under: tower });
// walks to (x, z) in the tower's own metres; whether it got there
const goTo = (walker, [x, z], run = false) => {
  const [wx, wz] = tower.at(x, z);
  for (let i = 0; i < 900; i++) {
    const [px, , pz] = walker.pose.pos;
    const [dx, dz] = [wx - px, wz - pz];
    if (Math.hypot(dx, dz) < 0.2) return true;
    walker.look((walker.pose.yaw - Math.atan2(-dx, -dz)) / WALK.look, 0);
    walker.step(1 / 60, { fwd: 1, run });
  }
  return false;
};
const heightOf = (walker) => walker.pose.pos[1] - WALK.eye - tower.base;
const [up, down] = [stair.x - stair.w / 4, stair.x + stair.w / 4];
const front = stair.z1 + 0.5;
// the middle of the corridor
const CORR = -0.85;
const back = stair.z0 + 0.65;

test('tower: from the camp you climb to the open top and come down', () => {
  const walker = newWalker();
  const [x, z] = tower.at(0, d / 2 + 4);
  walker.place(x, z, 0);
  ok(goTo(walker, [0, d / 2 - 1.2]), 'in at the door');
  ok(Math.abs(heightOf(walker)) < 0.06, `on the ground floor at ${heightOf(walker)}`);
  ok(goTo(walker, [stair.x, CORR]) && goTo(walker, [up, front]), 'to the stairs');
  for (let k = 0; k < n; k++) {
    ok(goTo(walker, [up, back]), `up from ${k}`);
    ok(Math.abs(heightOf(walker) - (k + 0.5) * floor) < 0.06, `half way at ${heightOf(walker)}`);
    ok(goTo(walker, [down, back]) && goTo(walker, [down, front]), `onto ${k + 1}`);
    ok(Math.abs(heightOf(walker) - (k + 1) * floor) < 0.06, `${heightOf(walker)} on ${k + 1}`);
    ok(goTo(walker, [stair.x, CORR]), `out onto ${k + 1}`);
    ok(goTo(walker, [up, front]), 'and back');
  }
  ok(n * floor > 34, `${n * floor} m up`);
  eq(tower.cover(walker.pose.pos), false);
  goTo(walker, [down, front]);
  for (let k = n; k > 0; k--) ok(goTo(walker, [down, back]) && goTo(walker, [up, back]) && goTo(walker, [up, front]) && goTo(walker, [down, front]), `down from ${k}`);
  ok(Math.abs(heightOf(walker)) < 0.06, `down at ${heightOf(walker)}`);
  ok(goTo(walker, [stair.x, CORR]) && goTo(walker, [0, d / 2 - 1]) && goTo(walker, [0, d / 2 + 3]), 'and out');
});

test('tower: you cannot walk off a floor', () => {
  const walker = newWalker();
  const out = [];
  for (let k = 0; k <= n; k++) for (let a = 0; a < 12; a++) {
    const [x, z] = tower.at(stair.x, CORR);
    walker.place(x, z, (a * Math.PI) / 6, tower.base + k * floor);
    for (let i = 0; i < 420; i++) walker.step(1 / 30, { fwd: 1, run: true, side: Math.sin(i / 40) });
    const [lx, lz] = tower.local(walker.pose.pos[0], walker.pose.pos[2]);
    const inside = Math.abs(lx) < w / 2 && Math.abs(lz) < d / 2;
    if (!inside && k) out.push(`${k}: ${lx.toFixed(1)},${lz.toFixed(1)}`);
  }
  eq(out.join(' | '), '');
});

const turned = ([what, x, z, t = 0, how]) => {
  const [a, b] = takes(what, how);
  return { x, z, w: a, d: b, yaw: t };
};
const clash = (a, b, slack = 0.03) => {
  const reach = (q, r) => 0.5 * (q.w * Math.abs(Math.cos(q.yaw - r)) + q.d * Math.abs(Math.sin(q.yaw - r)));
  return ![a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2].some((r) => Math.abs((a.x - b.x) * Math.cos(r) - (a.z - b.z) * Math.sin(r)) > reach(a, r) + reach(b, r) - slack);
};
test('tower: nothing stands in anything', () => {
  const bad = [];
  for (let k = 0; k <= n; k++) {
    const { things } = storey(k);
    ok(things.length > (k < n ? 2 : 14), `${things.length} things on ${k}`);
    const all = things.map((q) => ({ ...turned(q), what: q[0] }));
    all.forEach((a, i) => {
      ok(KIT[a.what], a.what);
      for (const b of all.slice(i + 1)) if (clash(a, b)) bad.push(`${k}: ${a.what} in ${b.what}`);
      for (const [x, z, bw, bd] of tower.fixed(k)) if (clash(a, { x, z, w: bw, d: bd, yaw: 0 })) bad.push(`${k}: ${a.what} in a wall`);
      for (const q of k && k < n ? FLATS : []) { const [x, z, out] = doorway(q); if (clash(a, { x, z: z + 0.45 * out, w: 0.9, d: 0.8, yaw: 0 })) bad.push(`${k}: ${a.what} before door ${q.n}`); }
    });
  }
  eq(bad.join(' | '), '');
});

test('tower: ten flats to go into, each behind its own door on its own floor', () => {
  const mine = DOORS.filter((q) => q.storey !== undefined);
  eq(mine.length, openFlats.length);
  ok(mine.length >= 10 && new Set(mine.map((q) => q.inside)).size === mine.length && new Set(mine.map((q) => q.storey)).size >= 9, `${mine.length} flats`);
  for (const q of mine) {
    const R = INSIDES[q.inside];
    const flat = FLATS.find((p) => p.n === q.n);
    eq(R.of, flat.of, q.id);
    ok(Math.abs(FRONTS[R.of].w - flat.w) < 0.01 && Math.abs(FRONTS[R.of].d - flat.d) < 0.01, `${q.id} is as big as its place`);
    for (const need of ['toilet', 'bathtub', 'sinklet|sink']) ok(R.things.some(([what]) => new RegExp(`^(${need})$`).test(what)), `${q.id} has no ${need}`);
    // from the corridor you get in at its own floor and at no other
    const walker = newWalker();
    const [dx, dz, out] = doorway(flat);
    const [x, z] = tower.at(dx, dz + 0.7 * out);
    walker.place(x, z, 0, tower.base + q.storey * floor);
    const yaw = Math.atan2(walker.pose.pos[0] - q.at[0], walker.pose.pos[2] - q.at[1]);
    const on = (k) => doorAt(x, z, yaw, (d) => d.storey === undefined || d.storey === k);
    eq(on(q.storey)?.q.id, q.id);
    ok(!tower.storeyWalls(q.storey).some((b) => { const [lx, lz] = tower.local(q.out.x, q.out.z); const [c, s2] = [Math.cos(b.yaw), Math.sin(b.yaw)]; const [u, v] = [(lx - b.x) * c - (lz - b.z) * s2, (lx - b.x) * s2 + (lz - b.z) * c]; return Math.abs(u) < b.w / 2 + 0.24 && Math.abs(v) < b.d / 2 + 0.24; }), `${q.id}: something stands where you come out`);
    eq(on(q.storey + 1)?.q.id ?? null, mine.find((p) => p.n === q.n && p.storey === q.storey + 1)?.id ?? null);
  }
});

test('tower: the flats have their windows and doors outside where their plans say', () => {
  const at = (fn) => { const f = createForge(tiny, 7, { drape: true }); fn(f); return pack(f); };
  const [out, up] = [at(highrise), at(storeys(1, 2))];
  const glass = /^glow:(window|windowcold|dead|frost)$/;
  const corners = ({ parts }) => parts.filter((p) => glass.test(p.kind)).flatMap((p) => { const q = p.position; const list = []; for (let i = 0; i < q.length; i += 3) list.push([q[i], q[i + 1], q[i + 2]]); return list; });
  const [a, b] = [corners(out), corners(up)];
  const missing = [];
  for (const k of [1, 2]) for (const q of FLATS) for (const [wall, u, y, w, h] of FLAT_FRONTS[q.of].windows) for (const [du, dv] of [[-w / 2, 0], [w / 2, h]]) {
    const [x, z] = inFlat(q, u + du, (wall === 'back' ? -1 : 1) * q.d / 2);
    const Y = HIGH.base + k * floor + y + dv;
    if (!(wall === 'back' ? a : b).some((p) => Math.abs(p[0] - x) < 0.1 && Math.abs(p[1] - Y) < 0.1 && Math.abs(p[2] - z) < 0.35)) missing.push(`${k + 1}0${q.n} ${wall} ${u}`);
  }
  eq(missing.join(), '');
  const doors = up.marks.filter((m) => m.name === 'door' && m.flat).map((m) => m.flat).sort();
  eq(doors.join(), openFlats.filter(([k]) => k < 3).map(([k, n]) => `flat-${k + 1}0${n}`).sort().join());
});

test('tower: the lift goes from the hall to any floor and the roof, and its shaft is shut while it is away', () => {
  const lift = tower.lift;
  const walker = newWalker();
  const before = [LIFT.x, LIFT.sill + 0.6];
  const [[ax, az], [bx, bz]] = [tower.at(...before), tower.at(LIFT.x, LIFT.sill)];
  const stand = (k) => walker.place(ax, az, Math.atan2(ax - bx, az - bz), tower.base + k * floor);
  const wait = (s) => { for (let i = 0; i < s * 60; i++) (tower.step(1 / 60, walker.pose.pos, WALK.eye), walker.step(1 / 60, {})); };
  // away: nobody walks into the shaft
  lift.put(7);
  stand(3);
  goTo(walker, [LIFT.x, LIFT.z]);
  ok(tower.local(walker.pose.pos[0], walker.pose.pos[2])[1] > LIFT.sill, 'shut out');
  // called, it comes and opens
  stand(3);
  const call = tower.offer(walker.pose);
  ok(call?.length === 1 && /call/.test(call[0].text), JSON.stringify(call));
  call[0].act();
  wait(14);
  eq(`${lift.at} ${lift.gate}`, '3 0');
  for (const to of [n, 1, 0]) {
    ok(goTo(walker, [LIFT.x, LIFT.z]), 'in');
    const rows = tower.offer(walker.pose);
    ok(rows.length >= 2 && rows.every((o) => o.act), rows.map((o) => o.text).join());
    lift.go(to);
    wait(0.5 * n + 12);
    ok(Math.abs(heightOf(walker) - to * floor) < 0.05 && lift.gate === 0, `at ${heightOf(walker)} for ${to}`);
    ok(goTo(walker, before), `out on ${to}`);
    ok(Math.abs(heightOf(walker) - to * floor) < 0.05, `stands at ${heightOf(walker)}`);
  }
  // it waits for whoever stands in its door
  goTo(walker, [LIFT.x, LIFT.sill - 0.1]);
  lift.go(4);
  wait(3);
  eq(`${lift.at} ${lift.gate}`, '0 0', 'waits');
});

test('tower: you can get about every storey', () => {
  const D = 0.2;
  for (let k = 0; k <= n; k++) {
    const list = tower.storeyWalls(k);
    const free = (x, z) => Math.abs(x) < w / 2 - 0.3 && Math.abs(z) < d / 2 - 0.3 && !list.some((b) => clash({ x, z, w: 0.5, d: 0.5, yaw: 0 }, b, 0));
    const key = (i, j) => i * 1000 + j;
    const [seen, queue] = [new Set(), [[Math.round(stair.x / D), Math.round(CORR / D)]]];
    for (let q = 0; q < queue.length; q++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [i, j] = [queue[q][0] + a, queue[q][1] + b];
      if (seen.has(key(i, j)) || !free(i * D, j * D)) continue;
      seen.add(key(i, j));
      queue.push([i, j]);
    }
    let all = 0;
    for (let x = -w / 2; x < w / 2; x += D) for (let j = Math.ceil(-1.6 / D); j * D < d / 2; j++) if (free(Math.round(x / D) * D, j * D)) all++;
    let got = 0;
    for (const [i, j] of queue) if (j >= Math.ceil(-1.6 / D)) got++;
    ok(got > 0.85 * all, `${k}: ${got} of ${all}`);
  }
});

test('tower: dry and dim inside, open sky on top', () => {
  const [x, z] = tower.at(6, CORR);
  const g = (a, b) => land.height(a, b);
  ok(roofedAt(x, tower.base + 2 * floor + 1.1, z, g), 'under a floor');
  ok(!roofedAt(x, tower.base + n * floor + 1.1, z, g), 'on top');
  const room = roomNear(x, z, g);
  ok(Math.abs(room.top - tower.base - n * floor) < 0.3 && room.dim < 1 && room.w > w - 1, JSON.stringify(room));
  const [bx, bz] = siteToWorld(s, 0, -13.8);
  const bunker = roomNear(bx, bz, g);
  ok(bunker.w < 8 && bunker.lids.some((q) => q.top > tower.base + 20), 'no snow settles in the tower while you are at the lift');
  const [tx, tz] = siteToWorld(s, -16, 4.5);
  const tent = roomNear(tx, tz, g);
  ok(tent.w < 7 && tent.lids.length === 5, 'nor in the tent you are in');
});

test('camp: tents, labs, lamps and a way through', () => {
  const kinds = LABCAMP.things.map(([what]) => what);
  for (const [what, many] of [['tent', 2], ['lab', 2], ['tunnel', 1], ['flood', 2], ['drums', 2], ['generator', 1], ['lorry', 1], ['sandbags', 2]]) ok(kinds.filter((q) => q === what).length >= many, what);
  const walker = newWalker();
  const go = (pts) => {
    walker.place(...siteToWorld(s, ...pts[0]), 0);
    return pts.slice(1).find(([x, z]) => {
      const [wx, wz] = siteToWorld(s, x, z);
      for (let i = 0; i < 1500; i++) {
        const [px, , pz] = walker.pose.pos;
        const [dx, dz] = [wx - px, wz - pz];
        if (Math.hypot(dx, dz) < 0.35) return false;
        walker.look((walker.pose.yaw - Math.atan2(-dx, -dz)) / WALK.look, 0);
        walker.step(1 / 60, { fwd: 1 });
      }
      return true;
    });
  };
  for (const [name, pts] of Object.entries(LABCAMP.ways)) eq(go(pts)?.join() ?? 'there', 'there', name);
});

test('camp: nothing stands in anything', () => {
  const all = [...LABCAMP.solids.map((b) => ({ x: b[0], z: b[1], w: b[2], d: b[3], yaw: b[4] ?? 0, of: b[5] }))];
  const bad = [];
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => a.of !== b.of && clash(a, b) && bad.push(`${a.of} in ${b.of} at ${a.x.toFixed(1)},${a.z.toFixed(1)}`)));
  eq(bad.join(' | '), '');
  ok(planScenery(land).items.every((it) => !['yard', 'store'].includes(it.id) || Math.hypot(it.x - s.x, it.z - s.z) > 60), 'away from the town');
});

test('fences: nobody gets to the monolith but one at a time, through the gap behind a panel', async () => {
  const { worldToSite } = await import('../../src/world/sites.js');
  const [G, X0, Z0, nx, nz] = [0.5, -130, -112, 520, 350];
  const h = (x, z) => land.height(...siteToWorld(s, x, z));
  const [H, shut, steep] = [new Float32Array(nx * nz), new Uint8Array(nx * nz), new Uint8Array(nx * nz)];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const [x, z, k] = [X0 + i * G, Z0 + j * G, j * nx + i];
    H[k] = h(x, z);
    steep[k] = Math.hypot(h(x + 0.1, z) - h(x - 0.1, z), h(x, z + 0.1) - h(x, z - 0.1)) / 0.2 > Math.tan((38 * Math.PI) / 180) ? 1 : 0;
  }
  const { gap } = LABCAMP;
  const plug = { x: siteToWorld(s, ...gap.at)[0], z: siteToWorld(s, ...gap.at)[1], w: 2.4, d: 2.4, yaw: s.yaw };
  for (const b of [...siteSolids(), plug]) {
    const [bx, bz] = worldToSite(s, b.x, b.z);
    const t = b.yaw - s.yaw;
    const [c, q, r] = [Math.cos(t), Math.sin(t), Math.hypot(b.w, b.d) / 2 + 0.4];
    for (let j = Math.max(0, Math.floor((bz - r - Z0) / G)); j <= Math.min(nz - 1, (bz + r - Z0) / G); j++) for (let i = Math.max(0, Math.floor((bx - r - X0) / G)); i <= Math.min(nx - 1, (bx + r - X0) / G); i++) {
      const [dx, dz] = [X0 + i * G - bx, Z0 + j * G - bz];
      if (Math.abs(dx * c - dz * q) < b.w / 2 + 0.3 && Math.abs(dx * q + dz * c) < b.d / 2 + 0.3) shut[j * nx + i] = 1;
    }
  }
  const at = (x, z) => Math.round((z - Z0) / G) * nx + Math.round((x - X0) / G);
  const seen = new Uint8Array(nx * nz);
  const line = [at(0, 22)];
  seen[line[0]] = 1;
  while (line.length) {
    const k = line.pop();
    const [i, j] = [k % nx, Math.floor(k / nx)];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const m = (j + b) * nx + i + a;
      if (i + a < 0 || i + a >= nx || j + b < 0 || j + b >= nz || seen[m] || shut[m] || (steep[m] && H[m] > H[k])) continue;
      seen[m] = 1;
      line.push(m);
    }
  }
  ok(seen[at(22, -4)] === 1, 'the camp is open');
  const round = [];
  for (let z = -108; z < -30; z += 2) for (let x = -60; x < 60; x += 2) if (seen[at(x, z)]) round.push([x, z]);
  ok(!round.length, `a way round: ${round.length} spots, first ${round[0]}`);
  // one person gets through, two abreast do not
  const w = newWalker();
  const [a, ...way] = gap.way;
  w.place(...siteToWorld(s, ...a), 0);
  for (const p of way) {
    const [wx, wz] = siteToWorld(s, ...p);
    let i = 0;
    for (; i < 900; i++) {
      const [px, , pz] = w.pose.pos;
      if (Math.hypot(wx - px, wz - pz) < 0.25) break;
      w.look((w.pose.yaw - Math.atan2(px - wx, pz - wz)) / WALK.look, 0);
      w.step(1 / 60, { fwd: 1 });
    }
    ok(i < 900, `stuck before ${p}`);
  }
  ok(!w.fits(...siteToWorld(s, ...gap.at), 0.5), 'the gap is as wide as one');
});

// what a tower's pieces are made of as things a ray meets from in front, each [parts, x, y, z, turn]
const solid = (list) => list.flatMap(([parts, x = 0, y = 0, z = 0, turn = 0]) => parts.map((p) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.position), 3));
  g.setIndex([...p.index]);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  m.position.set(x, y, z);
  m.rotation.y = turn;
  m.updateMatrixWorld();
  return m;
}));
const piece = (fn) => { const f = createForge(tiny, 7, { dry: true }); fn(f); return pack(f).parts; };

test('lift: shut or open, no look goes past its doors into the shaft', () => {
  const [cab, leaf, hall] = [towerCab, towerLeaf, storeys(1, 1)].map(piece);
  const Y = HIGH.base + floor;
  const bad = [];
  for (const shut of [1, 0]) {
    const off = (LIFT.door / 2 - 0.02) * (1 - shut);
    const leaves = (z) => [1, -1].map((k) => [leaf, LIFT.x + k * off, Y, z, k > 0 ? 0 : Math.PI]);
    const all = solid([[hall], [cab, LIFT.x, Y, LIFT.z], ...leaves(LIFT.z + LEAFZ.cab), ...leaves(LIFT.z + LEAFZ.hall)]);
    const ray = new THREE.Raycaster();
    // from the hall into it and from the cab out, through every part of the way
    for (const [from, name] of [[LIFT.sill + 0.7, 'hall'], [LIFT.z - 0.1, 'cab']]) for (const x of [-0.6, -0.2, 0.3, 0.6]) for (const y of [0.5, 1.1, 1.7]) for (let i = 0; i <= 30; i++) for (let j = 0; j <= 14; j++) {
      const eye = new THREE.Vector3(LIFT.x + x, Y + y, from);
      const to = new THREE.Vector3(LIFT.x - 0.449 + (0.898 * i) / 30, Y + 0.016 + (2.06 * j) / 14, LIFT.sill - 0.19);
      ray.set(eye, to.clone().sub(eye).normalize());
      const hit = ray.intersectObjects(all)[0];
      // between the cab's front and the hall's frame there is nothing to see but the doors
      const p = hit?.point;
      const [px, py] = p ? [Math.abs(p.x - LIFT.x), p.y - Y] : [];
      if (!p || (p.z > LIFT.z + LIFT.d / 2 + 0.03 && p.z < LIFT.sill - 0.21 && (px > 0.6 || py < -0.03 || py > 2.2))) bad.push(`${shut ? 'shut' : 'open'} from the ${name}, ${i},${j}`);
      else if (shut && (name === 'hall' ? p.z < LIFT.z + LEAFZ.hall - 0.03 : p.z > LIFT.z + LEAFZ.cab + 0.03)) bad.push(`past the ${name}'s doors, ${i},${j}`);
    }
  }
  eq(bad.length, 0, [...new Set(bad)].slice(0, 6).join(' | '));
});

test('tower: glass doors stand across its entrance and slide aside for whoever comes', () => {
  const slide = piece(towerSlide);
  const { door } = HIGH;
  const across = (open) => {
    const all = solid(slideAt(open).map(([x, z, turn]) => [slide, x, 0, z, turn]));
    const ray = new THREE.Raycaster();
    let n = 0;
    for (let i = 0; i <= 40; i++) for (const y of [0.3, 1.1, 2]) {
      ray.set(new THREE.Vector3(door.x - door.w / 2 + 0.05 + ((door.w - 0.1) * i) / 40, y, d / 2 + 2), new THREE.Vector3(0, 0, -1));
      if (!ray.intersectObjects(all).length) n++;
    }
    return n / 123;
  };
  eq(across(0), 0, 'shut');
  ok(across(1) > 0.85, `open: ${across(1)}`);
  // they know you from either side, and shut behind you
  const t = createHighrise(land);
  const at = (z) => { const [x, y] = t.at(0, z); return [x, t.base + WALK.eye, y]; };
  const wait = (z, sec) => { for (let i = 0; i < sec * 60; i++) t.step(1 / 60, at(z), WALK.eye); return t.front; };
  eq(wait(d / 2 + 12, 2), 0);
  eq(wait(d / 2 + 2, 1.2), 1);
  eq(wait(d / 2 + 9, 3), 0);
  eq(wait(d / 2 - 2, 1.2), 1);
  eq(wait(-1, 3), 0);
});
