import { test, ok, eq } from './run.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import * as tiny from '../../src/world/tiny.js';
import { createForge } from '../../src/world/forge.js';
import { pack } from '../../src/world/make.js';
import { loadLand } from '../../src/world/land.js';
import { HOMES } from '../../src/world/homes.js';
import { DOORS, INSIDES } from '../../src/world/rooms.js';
import { planScenery } from '../../src/world/scenery.js';
import { SITES } from '../../src/world/sites.js';
import { createWalker } from '../../src/world/walk.js';
import { chimeAt, createRites, FORTUNES, ritesOf } from '../../src/world/rites.js';
import { built, touching } from './touch.js';
import { createEye, insides } from './faces.js';
import * as customs from '../../src/world/customs.js';
import { terminus } from '../../src/world/halt.js';
import { shrine } from '../../src/world/jinja.js';

let land = null;
const valley = async () => (land ??= await loadLand('/Assets/World/land/'));
const PIECES = {
  shrine: (f, g) => shrine(f, g), halt: (f, g) => terminus(f, g), 'fire tower': (f, g) => customs.fireTower(f, g), 'bell tower': (f, g) => customs.bellTower(f, g),
  kamakura: (f, g) => { customs.kamakura(f, 0, 0, 0, g); customs.little(f, 2.6, 2, 0); }, 'ice camp': (f) => customs.iceCamp(f),
  stones: (f, g) => { customs.dosojin(f); f.within([3, 0, 0], [0, 0, 0], () => customs.koshin(f)); f.within([6, 0, 0], [0, 0, 0], () => customs.batoKannon(f, g)); },
  boxes: (f) => { customs.gritBox(f); f.within([3, 0, 0], [0, 0, 0], () => customs.instrumentScreen(f)); f.within([6, 0, 0], [0, 0, 0], () => customs.vegetableStand(f)); customs.kadomatsu(f, 8.4, 0, 0); },
  racks: (f, g) => ['persimmon', 'radish', 'salmon'].forEach((what, i) => customs.dryingRack(f, i * 4, 0, 0, what, g)),
};
const forge = (seed) => createForge(tiny, seed, { drape: false });

for (const [name, build] of Object.entries(PIECES)) test(`customs: ${name} holds together, and shows no face from behind`, () => {
  const flat = () => 0;
  const { f, wires } = built(() => forge(5), build, flat);
  const { parts } = pack(f);
  const { loose, free } = touching(parts, flat, wires, undefined, 0.03);
  ok(!loose.length, loose.slice(0, 4).map((b) => `${b.kind} ${b.lo.map((v) => v.toFixed(2))}…${b.hi.map((v) => v.toFixed(2))}`).join(' | '));
  // the black foot of a gate's post is no wire
  const ends = free.filter((w) => w.kind !== 'rubber');
  ok(!ends.length, ends.slice(0, 3).map((w) => `${w.kind} ends at ${w.end.map((v) => v.toFixed(2))}`).join(' | '));
  const got = insides(createEye(THREE), parts, { step: 1.6, out: 3, high: [1.1, 1.9], least: 260 });
  ok(!got.length, got.slice(0, 4).map((q) => `${q.kind} at ${q.at.map((v) => v.toFixed(1))} from ${q.from}`).join(' | '));
});

test('customs: the shrine, the watch and the halt lie level and clear, the snow huts, the ice camp and the bell too', async () => {
  const l = await valley();
  const plan = planScenery(l);
  for (const says of ['couple', 'monkeys', 'kannon', 'sand', 'stand']) ok(plan.tells.some((q) => q.says === says), `no room by the road for the ${says}`);
  for (const id of ['jinja', 'watch', 'halt', 'snowhuts', 'icefishing', 'bell', 'screen']) {
    const it = plan.items.find((q) => q.id === id);
    ok(it, `${id} is not there`);
    const r = { jinja: 6, watch: 9, halt: 15, snowhuts: 5, icefishing: 5, bell: 3, screen: 1 }[id];
    let [lo, hi] = [Infinity, -Infinity];
    for (let a = 0; a < 24; a++) for (const q of [0.3, 0.7, 1]) { const y = l.height(it.x + r * q * Math.cos((a / 24) * 6.283), it.z + r * q * Math.sin((a / 24) * 6.283)); [lo, hi] = [Math.min(lo, y), Math.max(hi, y)]; }
    ok(hi - lo < 1, `${id}: the ground rises ${(hi - lo).toFixed(2)} m`);
    const mine = plan.solids.filter((b) => b.of === id);
    const reach = (b, w) => 0.5 * (b.w * Math.abs(Math.cos((b.yaw ?? 0) - w)) + b.d * Math.abs(Math.sin((b.yaw ?? 0) - w)));
    const over = (a, b) => ![a.yaw ?? 0, (a.yaw ?? 0) + Math.PI / 2, b.yaw ?? 0, (b.yaw ?? 0) + Math.PI / 2].some((w) => Math.abs((a.x - b.x) * Math.cos(w) - (a.z - b.z) * Math.sin(w)) > reach(a, w) + reach(b, w) - 0.05);
    const hit = plan.solids.filter((b) => b.of !== id && mine.some((q) => over(q, b)));
    ok(!hit.length, `${id}: stands in ${hit.slice(0, 3).map((b) => `${b.of} ${b.x.toFixed(0)},${b.z.toFixed(0)}`).join(' | ')}`);
    if (id !== 'icefishing') ok(l.roads.every((q) => q.points.every(([x, z]) => mine.every((b) => Math.hypot(b.x - x, b.z - z) > 4.4 + Math.min(b.w, b.d) / 2))), `${id}: on a road`);
  }
});

test('customs: you walk into the snow hut by its door and nowhere else, and up onto the platform by its slopes', async () => {
  const l = await valley();
  const plan = planScenery(l);
  const w = createWalker({ land: l, deck: plan.deck });
  const here = { x: 0, z: 0, yaw: 0 };
  const go = (it, from, to) => {
    const at = (a, b) => [it.x + a * Math.cos(it.yaw) + b * Math.sin(it.yaw), it.z - a * Math.sin(it.yaw) + b * Math.cos(it.yaw)];
    const [p, q] = [at(...from), at(...to)];
    const yaw = Math.atan2(p[0] - q[0], p[1] - q[1]);
    w.place(...p, yaw);
    for (let i = 0; i < 200; i++) w.step(0.05, { fwd: 1 });
    const [x, y, z] = w.pose.pos;
    return { at: [x, z], far: Math.hypot(x - p[0], z - p[1]), left: (q[0] - x) * (q[0] - p[0]) + (q[1] - z) * (q[1] - p[1]), up: y - l.height(x, z) - 1.1 };
  };
  const huts = plan.items.find((q) => q.id === 'snowhuts');
  const [hx, hz, t] = huts.hut;
  const by = (a, b) => [hx + a * Math.cos(t) + b * Math.sin(t), hz - a * Math.sin(t) + b * Math.cos(t)];
  ok(go(here, by(0, 4), by(0, 0.4)).left <= 0.4, 'the door is shut');
  for (const [a, b] of [[-4, 0], [4, 0], [0, -4], [3, -3]]) { const { at } = go(here, by(a, b), by(0, 0)); ok(Math.hypot(at[0] - hx, at[1] - hz) > 1.8, `through its wall from ${a}, ${b}`); }
  const halt = plan.items.find((q) => q.id === 'halt');
  ok(go(halt, [-14.5, -6.9], [-4, -6.9]).up > 0.4, 'not up the slope');
  ok(go(halt, [-3, -4.9], [-3, -8]).far < 1.2, 'through the side of the platform');
});

test('customs: you walk up the shrine\'s steps, round its floor and down again, and never through its walls', async () => {
  const l = await valley();
  const plan = planScenery(l);
  const it = plan.items.find((q) => q.id === 'jinja');
  const w = createWalker({ land: l, deck: plan.deck, plan: { solids: plan.solids } });
  const at = (a, b) => [it.x + a * Math.cos(it.yaw) + b * Math.sin(it.yaw), it.z - a * Math.sin(it.yaw) + b * Math.cos(it.yaw)];
  const from = (x, z) => [(x - it.x) * Math.cos(it.yaw) - (z - it.z) * Math.sin(it.yaw), (x - it.x) * Math.sin(it.yaw) + (z - it.z) * Math.cos(it.yaw)];
  const base = l.height(it.x, it.z);
  // walks through the points in turn; returns where that led, in the shrine's metres, and how high over its ground
  const go = (...pts) => {
    w.place(...at(...pts[0]), 0);
    for (const p of pts.slice(1)) for (let i = 0; i < 160; i++) {
      const [x, , z] = w.pose.pos;
      const [tx, tz] = at(...p);
      if (Math.hypot(tx - x, tz - z) < 0.12) break;
      w.look((Math.atan2(x - tx, z - tz) - w.pose.yaw) / -0.005, 0);
      w.step(0.05, { fwd: 1 });
    }
    const [x, y, z] = w.pose.pos;
    return [...from(x, z), y - 1.1 - base];
  };
  const up = go([0.84, 1.6], [0.84, -1.2], [0.84, -2.2]);
  ok(up[1] < -1.9 && Math.abs(up[2] - 0.72) < 0.08, `up the steps: ${up.map((v) => v.toFixed(2))}`);
  const round = go([0.84, 1.6], [0.84, -1.9], [0.86, -2.25], [3, -2.3], [3, -5.4]);
  ok(round[1] < -5.2 && Math.abs(round[2] - 0.72) < 0.08, `round its floor: ${round.map((v) => v.toFixed(2))}`);
  const back = go([0.84, -2.2], [0.84, 1.4]);
  ok(back[1] > 1.2 && back[2] < 0.3, `down: ${back.map((v) => v.toFixed(2))}`);
  const wall = go([0.84, -2.2], [0.84, -5]);
  ok(wall[1] > -2.7, `into the hall: ${wall.map((v) => v.toFixed(2))}`);
  const side = go([5.2, -4.4], [0, -4.4]);
  ok(side[0] > 3.3, `under the floor: ${side.map((v) => v.toFixed(2))}`);
});

test('customs: the station and the storehouse open, and hold what they should', () => {
  const by = (id) => DOORS.find((q) => q.id === id);
  ok(by('halt-1') && by('watch-1'), DOORS.map((q) => q.id).join());
  const has = (id, ...all) => ok(all.every((k) => [...INSIDES[id].things, ...INSIDES[id].hung].some(([of]) => of === k)), `${id}: ${all}`);
  has('station9', 'ticketwin', 'timetable', 'faretable', 'msgboard', 'leverframe', 'tokenbox', 'depotbench', 'toilet');
  has('kura', 'mikoshi', 'taiko', 'nagamochi', 'matoi', 'hanten');
});

test('customs: you ring, draw and strike where you stand before it, and hear nothing twice at once', async () => {
  const l = await valley();
  const all = ritesOf(l);
  eq(all.map((q) => q.id).sort().join(), 'bell,drum,lots,strike');
  const heard = [];
  const rites = createRites(all, { sound: (name) => heard.push(name), tell: (q) => heard.push(q) });
  for (const q of all.filter((k) => !k.room)) {
    const o = rites.offer(q.x, q.z, q.yaw, 0);
    eq(o?.id, `rite-${q.id}`);
    eq(rites.offer(q.x, q.z, q.yaw + Math.PI, 0), null, `${q.id}: behind you`);
    o.act();
    eq(rites.offer(q.x, q.z, q.yaw, 0.5), null, `${q.id}: at once again`);
    ok(rites.offer(q.x, q.z, q.yaw, 60), `${q.id}: never again`);
  }
  ok(heard.length >= 3 && FORTUNES.length >= 7 && FORTUNES.every(([ja, en]) => /[぀-鿿]/.test(ja) && /^[ -~’]+$/.test(en)), 'its fortunes');
});

test('customs: the horns play once at seven and once at five, and not when the clock jumps', () => {
  eq(chimeAt(6.99 / 24, 7.01 / 24), 'morning');
  eq(chimeAt(16.99 / 24, 17.001 / 24), 'evening');
  for (const [a, b] of [[12, 12.1], [7.01, 7.02], [3, 9], [17.02, 16.9], [23.9, 0.1]]) eq(chimeAt(a / 24, b / 24), null, `${a} to ${b}`);
});

test('customs: pines stand in pairs at the lit doors, and what hangs to dry hangs clear of the houses', () => {
  const racks = HOMES.flatMap((h) => (h.racks ?? []).map((q) => [h.id, q]));
  ok(racks.length >= 3 && new Set(racks.map(([, q]) => q[3])).size === 3, 'three kinds');
  ok(HOMES.flatMap((h) => h.houses ?? []).filter((q) => q.pines).length >= 4, 'the pines');
  ok(SITES.length > 5);
});
test('customs: no guard rail runs across the front of a yard', async () => {
  const plan = planScenery(await valley());
  const across = ['jinja', 'watch', 'halt'].flatMap((id) => {
    const h = HOMES.find((q) => q.id === id);
    const [c, s] = [Math.cos(h.yaw), Math.sin(h.yaw)];
    return plan.rails.flat().filter(([x, z]) => { const [dx, dz] = [x - h.x, z - h.z]; return Math.abs(dx * c - dz * s) < 4 && dx * s + dz * c > 0 && dx * s + dz * c < 24; }).map(([x, z]) => `${id} ${x.toFixed(0)},${z.toFixed(0)}`);
  });
  eq(across.join(' '), '');
});
