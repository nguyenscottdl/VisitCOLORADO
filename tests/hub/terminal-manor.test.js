// Checks the way up to the manor on foot: in by the small door, along the tunnel, up in the lift, and about the house

import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { createWalker, WALK } from '../../src/world/walk.js';
import { FLOORS, HALLS, roomBy, placeAt } from '../../src/world/manorplan.js';
import { createManor, manorStops } from '../../src/terminal/manor.js';

let kept = null;
const land = () => (kept ??= loadLand('/Assets/World/land/'));
// a manor whose fades take no time
async function made(more = {}) {
  const L = await land();
  const top = createWalker({ land: L });
  return { top, manor: createManor({ land: L, top, slip: ({ go }) => go(), ...more }) };
}
const DT = 1 / 30;
// walks to each spot in turn, looking where it goes; says how far it got
function walk(manor, spots) {
  for (const [x, z] of spots) {
    let n = 0;
    for (; n < 2600; n++) {
      const { pos, yaw } = manor.walker.pose;
      const [dx, dz] = [x - pos[0], z - pos[2]];
      if (Math.hypot(dx, dz) < 0.3) break;
      const turn = Math.atan2(-dx, -dz) - yaw;
      manor.walker.look(-Math.atan2(Math.sin(turn), Math.cos(turn)) / WALK.look, 0);
      manor.step(DT, { fwd: 1, run: Math.hypot(dx, dz) > 2 });
    }
    const { pos } = manor.walker.pose;
    ok(n < 2600, `stuck at (${pos[0].toFixed(1)}, ${pos[2].toFixed(1)}) on the way to (${x}, ${z})`);
  }
}

test('manor: it is made on the way to its gate, never while you walk the Stacks', async () => {
  const { manor } = await made();
  const { SITES, siteToWorld } = await import('../../src/world/sites.js');
  const { pavedAt } = await import('../../src/world/cityplan.js');
  const [gate, stacks] = ['gate', 'stacks'].map((id) => SITES.find((s) => s.id === id));
  let n = 0;
  for (let x = -130; x <= 130; x += 4) for (let z = -130; z <= 130; z += 4) if (pavedAt(x, z)) {
    n++;
    ok(!manor.near(...siteToWorld(stacks, x, z)), `made as you walk by ${x}, ${z}`);
  }
  ok(n > 100, n);
  ok(manor.near(...siteToWorld(gate, 0, 40)), 'not made as you come up to the gate');
});

test('manor: down the mine from the stable, and up into it again', async () => {
  const { createMine } = await import('../../src/terminal/mine.js');
  const { eitherWay } = await import('../../src/terminal/manor.js');
  const { STABLE } = await import('../../src/world/gardenplan.js');
  const { FEET } = await import('../../src/world/cave.js');
  let ready = false;
  const { top, manor } = await made({ there: () => ready });
  const mine = eitherWay(createMine({ land: await land(), top, manor }), manor);
  mine.enter({ x: STABLE.x, z: STABLE.z - STABLE.d / 2 - 1.2, yaw: Math.PI, pitch: 0, manor: true });
  walk(mine, [[STABLE.lift.x, STABLE.lift.z]]);
  ok(/down/.test(mine.offer()?.text) && mine.offer().act, JSON.stringify(mine.offer()));
  const ride = (from, to, jumps) => {
    mine.offer().act();
    eq(mine.where, 'cage');
    let [last, n, t] = [mine.view(), 0, 0];
    eq(last.scene, from);
    for (; mine.where === 'cage' && t < 60; t += DT) {
      const v = mine.step(DT);
      if (v.scene !== last.scene) n++;
      else ok(Math.hypot(...v.pos.map((q, i) => q - last.pos[i])) < 0.45, `a jump at ${v.depth.toFixed(1)}`);
      last = v;
    }
    eq(n, jumps);
    eq(mine.view().scene, to);
  };
  ride('manor', 'cave', 1);
  const foot = FEET.find((q) => q.id === 'gate');
  ok(!manor.away && Math.hypot(mine.walker.pose.pos[0] - foot.x, mine.walker.pose.pos[2] - foot.z) < 0.5, 'at the foot of its shaft');
  ok(mine.offer()?.text && !mine.offer().act, 'it waits until the manor is there');
  ready = true;
  ok(/up to .*stable/.test(mine.offer().text), mine.offer().text);
  ride('cave', 'manor', 1);
  ok(manor.away, 'in the manor again');
  const { pos } = mine.walker.pose;
  ok(Math.hypot(pos[0] - STABLE.lift.x, pos[2] - STABLE.lift.z) < 0.5, `up at ${pos.map((q) => q.toFixed(1))}`);
  ok(mine.kept.manor, 'kept as the manor');
});

test('manor: E at the small door, down the tunnel, up in the lift, and into the house', async () => {
  const { top, manor } = await made();
  top.place(2.62, -557.6, 0);
  ok(!manor.away && manor.offer()?.act, `at the small door: ${JSON.stringify(manor.offer())}`);
  top.place(-3, -557.6, 0);
  ok(!manor.offer(), 'nothing at the great leaves');
  top.place(2.62, -557.6, 0);
  manor.offer().act();
  eq(manor.where, 'tunnel');
  eq(manor.view().scene, 'manor');
  ok(!manor.offer(), 'facing away from the door');
  walk(manor, [[600, -98.4]]);
  const up = manor.offer();
  ok(up?.act, 'the lift takes you');
  up.act();
  eq(manor.where, 'cage');
  let [t, last, jumps] = [0, manor.view(), 0];
  while (manor.where === 'cage' && t < 60) {
    const v = manor.step(DT);
    t += DT;
    if (Math.abs(v.pos[1] - last.pos[1]) > 0.5) jumps++;
    last = v;
  }
  eq(jumps, 1, 'one unseen change of shaft');
  eq(manor.where, 'manor');
  ok(t > 6 && t < 25, `${t.toFixed(1)} s up`);
  const { pos, yaw } = manor.walker.pose;
  ok(Math.hypot(pos[0], pos[2] - 128) < 0.5 && Math.cos(yaw) < -0.99, `out at ${pos.map((q) => q.toFixed(1))}, the back of the cage before you: ${yaw.toFixed(2)}`);
  walk(manor, [[0, 118], [0, 88], [9, 64], [9, 48], [0, 38], [0, 24]]);
  eq(placeAt(...manor.walker.pose.pos), 'hall1');
  ok(Math.abs(manor.walker.pose.pos[1] - FLOORS[0] - WALK.eye) < 0.05, `stands at ${manor.walker.pose.pos[1].toFixed(2)}`);
  eq(manor.place, 'The great stair hall');
});

test('manor: back down in the lift and out by the door you came in at', async () => {
  const { top, manor } = await made();
  manor.enter({ x: 0, z: 128, yaw: 0, pitch: 0 });
  eq(manor.where, 'manor');
  manor.offer().act();
  for (let t = 0; manor.where === 'cage' && t < 60; t += DT) manor.step(DT);
  eq(manor.where, 'tunnel');
  walk(manor, [[600, -90], [602.6, -4], [602.6, -1.1]]);
  const out = manor.offer();
  ok(out?.act, 'the small door from within');
  out.act();
  ok(!manor.away, 'out in the valley');
  const { pos, yaw } = top.pose;
  ok(Math.hypot(pos[0] - 2.62, pos[2] + 558) < 1.6 && Math.cos(yaw) < -0.9, `out at ${pos.map((q) => q.toFixed(1))}, ${yaw.toFixed(2)}`);
});

test('manor: the iron door under the great stair leads down to the computers, and back up', async () => {
  const { DESK, HATCH } = await import('../../src/world/manorplan.js');
  const { createForge } = await import('../../src/world/forge.js');
  const { cellar } = await import('../../src/world/manorcellar.js');
  const { pack } = await import('../../src/world/make.js');
  const f = createForge(await import('three'), 9, { dry: true });
  cellar(f);
  const { marks } = pack(f);
  const { manor } = await made({ marks: () => marks });
  manor.enter({ x: 0, z: 24, yaw: 0, pitch: 0, feet: FLOORS[0] });
  ok(!manor.offer(), 'nothing from the front door');
  walk(manor, [[HATCH.x, HATCH.z + 1.3]]);
  manor.walker.look((manor.walker.pose.yaw - 0) / WALK.look, 0);
  const down = manor.offer();
  ok(down?.act && down.hand, JSON.stringify(down));
  down.act();
  eq(manor.where, 'cellar');
  const from = manor.walker.pose.pos[1];
  walk(manor, [[520, 9.5]]);
  ok(from - manor.walker.pose.pos[1] > 3.5, 'down a stair');
  walk(manor, [[522.2, 4], [522.3, -5.6], [DESK.x, DESK.z + 1.2]]);
  ok(Math.hypot(manor.walker.pose.pos[0] - manor.computer.x, manor.walker.pose.pos[2] - manor.computer.z) < 1.8, 'at the desk');
  const k = manor.kept;
  manor.enter(k);
  eq(manor.where, 'cellar', 'kept down there');
  walk(manor, [[522.3, -5.6], [522.2, 4], [520, 9.5], [520, 20]]);
  manor.walker.look((manor.walker.pose.yaw - Math.PI) / WALK.look, 0);
  const up = manor.offer();
  ok(up?.act, JSON.stringify(up));
  up.act();
  eq(placeAt(...manor.walker.pose.pos), 'hall1');
  ok(Math.abs(manor.walker.pose.pos[1] - FLOORS[0] - WALK.eye) < 0.05);
});

test('manor: every stop stands free in the right room, and is kept with its floor', async () => {
  const { manor } = await made();
  const stops = manorStops();
  for (const kind of new Set(HALLS.map((q) => q.kind))) ok(stops.some((s) => s.room && roomBy(s.room).kind === kind), `none in a ${kind}`);
  for (const s of stops) {
    manor.enter(s);
    const { pos } = manor.walker.pose;
    ok(Math.hypot(pos[0] - s.x, pos[2] - s.z) < 0.6, `${s.id} is pushed to ${pos.map((q) => q.toFixed(1))}`);
    if (s.room) eq(placeAt(...pos), s.room);
    const k = manor.kept;
    ok(k.manor, `${s.id} is kept as the manor's`);
    manor.enter({ x: 0, z: 100, yaw: 0, pitch: 0 });
    manor.enter(k);
    ok(Math.hypot(...manor.walker.pose.pos.map((q, i) => q - pos[i])) < 0.05, `${s.id} comes back`);
  }
});

test('manor: E at an instrument plays it, from its keys and not across the room', async () => {
  const heard = [];
  const { manor } = await made({ things: () => [{ x: 30, y: 9, z: 14, of: 'piano' }], play: (of) => heard.push(of) });
  const at = (x, z, yaw) => (manor.enter({ x, z, yaw, feet: 8.2 }), manor.offer());
  const keys = at(30, 15.1, 0);
  ok(keys?.act && /piano/.test(keys.text), JSON.stringify(keys));
  keys.act();
  eq(heard.join(), 'piano');
  ok(!at(30, 15.1, Math.PI), 'not behind you');
  ok(!at(30, 18.5, 0), 'not from afar');
});

test('manor: lightning now and then, the thunder after it', async () => {
  const { lightning } = await import('../../src/terminal/manor.js');
  let [lit, dark, strokes] = [0, 0, new Set()];
  for (let s = 0; s < 600; s += 0.03) {
    const { flash, n, late } = lightning(s);
    if (flash > 0.3) (lit++, strokes.add(n), ok(late < 0, 'you see it first'));
    else if (flash < 0.02) dark++;
  }
  ok(strokes.size > 6 && strokes.size < 24, `${strokes.size} in ten minutes`);
  ok(dark > 40 * lit, `${lit} lit, ${dark} dark`);
});

test('manor: the lift waits until the manor is there', async () => {
  let ready = false;
  const { manor } = await made({ there: () => ready });
  manor.enter({ x: 600, z: -98.4, yaw: 0, pitch: 0 });
  ok(manor.offer()?.text && !manor.offer().act, 'a word and no ride');
  ready = true;
  ok(manor.offer().act, 'now it goes');
});
