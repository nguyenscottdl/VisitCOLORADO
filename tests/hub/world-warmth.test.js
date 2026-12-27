import { test, ok, eq, near } from './run.js';
import { WARM, felt, createWarmth, createHearths, createWoods, woodsOf } from '../../src/world/warmth.js';
import { WEATHERS } from '../../src/world/weather.js';
import { createWalker, WALK } from '../../src/world/walk.js';
import { loadLand } from '../../src/world/land.js';

const sky = (name) => ({ ...WEATHERS.find((w) => w.name === name), gust: 0.5 });
// minutes from warm to frozen
function lasts(w, shelter = 1, more = {}) {
  const b = createWarmth();
  let s = 0;
  for (; b.heat > 0 && s < 7200; s++) b.step(1, { felt: felt(w, shelter), ...more });
  return s / 60;
}

test('warmth: half an hour in the calm, ten minutes in a whiteout, longer in the lee or on the run', () => {
  const [calm, white] = [lasts(sky('calm')), lasts(sky('whiteout'))];
  ok(calm > 24 && calm < 36, `calm ${calm}`);
  ok(white > 9 && white < 14, `whiteout ${white}`);
  ok(lasts(sky('whiteout'), 0.35) > 1.4 * white, 'the lee helps');
  ok(lasts(sky('calm'), 1, { run: true }) > 1.2 * calm, 'running helps');
});

test('warmth: a fire warms you through in under a minute, even in a whiteout', () => {
  const b = createWarmth({ heat: 0.05 });
  let s = 0;
  while (b.heat < 1 && s < 600) (b.step(1, { felt: felt(sky('whiteout'), 1), fire: 1 }), s++);
  ok(s > 15 && s < 60, `${s} s`);
});

test('warmth: cold slows your step and frosts the view, warmth does neither', () => {
  const [w, c] = [createWarmth({ heat: 0.8 }), createWarmth({ heat: 0.05 })];
  eq(w.pace, 1);
  eq(w.frost, 0);
  ok(c.pace < 0.75 && c.pace >= 0.6, `pace ${c.pace}`);
  ok(c.frost > 0.8, `frost ${c.frost}`);
  eq([1, 0.5, 0.25, 0.05].map((heat) => createWarmth({ heat }).word).join(), 'warm,chilly,cold,freezing');
});

const spots = [{ x: 0, z: 0 }, { x: 50, z: 0, out: true }, { x: 0, z: 0, pit: true }, { x: 0, z: 0, pit: true }];
const burnFor = (h, s, gale) => { for (let i = 0; i < s; i++) h.burn(1, gale); };

test('hearths: a fire burns down without wood, faster in wind, and its heat ends nine metres off', () => {
  const [a, b] = [createHearths(spots), createHearths(spots)];
  eq(a.fires.map((f) => f.level > 0).join(), 'true,false,false,false', 'one lit, one out, two spare');
  near(a.glow(1, 0), 1, 1e-6);
  ok(a.glow(6.5, 0) > 0.1 && a.glow(6.5, 0) < 0.9, 'fades');
  eq(a.glow(WARM.edge, 0), 0);
  burnFor(a, 60, 0);
  burnFor(b, 60, 20);
  ok(b.fires[0].fuel < a.fires[0].fuel, 'wind');
  burnFor(a, WARM.start - 20, 0);
  eq(a.fires[0].level, 0, 'out');
  ok(a.glow(1, 0) > 0.05 && a.glow(1, 0) < 0.35, `embers ${a.glow(1, 0)}`);
  burnFor(a, WARM.glow, 0);
  eq(a.glow(1, 0), 0, 'cold');
});

test('hearths: a stick feeds a fire, a dead one takes two to light, a full one takes none', () => {
  const h = createHearths(spots);
  const [f, dead] = h.fires;
  const was = f.fuel;
  eq(h.feed(f, 5), 1);
  near(f.fuel, was + WARM.stick, 1e-9);
  f.fuel = WARM.most;
  eq(h.feed(f, 5), null, 'full');
  eq(h.feed(dead, 1), null, 'one stick will not light');
  eq(h.feed(dead, 4), WARM.kindle);
  burnFor(h, 4, 0);
  ok(dead.level > 0.5, `caught: ${dead.level}`);
  eq(h.near(50.5, 0), dead);
  eq(h.near(25, 0), null);
});

test('hearths: in the calm a fire catches, in a breeze slowly, in open wind it is blown out and its wood stays', () => {
  const lights = (wind) => {
    const h = createHearths(spots);
    const f = h.build(20, 20);
    let s = 0;
    while (s < 60 && f.catching < 1 && f.fuel) (h.burn(0.25, () => wind), (s += 0.25));
    return { f, h, s };
  };
  const [calm, breeze, gale] = [lights(1), lights(5), lights(14)];
  ok(calm.f.fuel && calm.s < 4, `calm ${calm.s} s`);
  ok(breeze.f.fuel && breeze.s > 1.6 * calm.s, `breeze ${breeze.s} s`);
  ok(!gale.f.fuel && gale.f.blown && gale.f.laid > WARM.stick, 'blown out');
  eq(gale.h.needs(gale.f), 0, 'its sticks still lie there');
  eq(gale.h.feed(gale.f, 0), 0);
  burnFor(gale.h, 6, 0);
  ok(gale.f.catching === 1 && gale.f.level > 0.4, 'in the lull it catches');
  gale.f.fuel = 20;
  burnFor(gale.h, 3, 20);
  eq(gale.f.fuel, 0, 'a low fire goes out in a storm');
});

test('hearths: on hot embers one stick is enough, on cold ones it is not', () => {
  const h = createHearths(spots);
  const f = h.build(20, 20);
  burnFor(h, WARM.build * WARM.stick + 20, 0);
  ok(!f.fuel && f.heat > 0.5, `embers ${f.heat}`);
  eq(h.feed(f, 1), 1);
  burnFor(h, 3, 0);
  ok(f.level > 0.3, 'it catches');
  burnFor(h, WARM.stick + 5 + WARM.glow, 0);
  eq(f.heat, 0);
  eq(h.feed(f, 1), null);
});

test('hearths: a fire you built turns to ash and goes; a camp’s own hearth stays to be lit again', () => {
  const h = createHearths(spots);
  const f = h.build(20, 20);
  burnFor(h, WARM.build * WARM.stick + 20, 0);
  eq(f.level, 0, 'out');
  eq(h.near(20, 20), f, 'its ashes can still be lit');
  burnFor(h, WARM.glow + WARM.ash + WARM.bury, 0);
  eq(f.gone, 1, 'gone');
  eq(h.near(20, 20), null, 'nothing there');
  burnFor(h, WARM.start, 0);
  eq(h.near(0, 0), h.fires[0], 'the camp’s');
  const again = h.build(9, 9);
  ok(again.on && !again.gone, 'its pit is free again');
});

test('hearths: building takes the spare pits, then the one burnt lowest', () => {
  const h = createHearths(spots);
  const a = h.build(20, 20);
  const b = h.build(-20, 20);
  ok(a.pit && b.pit && a !== b && a.x === 20 && b.x === -20, 'two pits');
  a.fuel = 5;
  eq(h.build(0, 40), a, 'reused');
  eq(h.haven(-19, 19), b, 'you wake by the nearest one burning');
});

test('woods: dead trees give wood once, a stack fills your arms, and there is plenty in the valley', async () => {
  const w = createWoods([{ x: 0, z: 0, yaw: 0, half: 3, n: 3 }], [{ x: 30, z: 0, logs: 12 }]);
  const log = w.near(2.8, 1, 0);
  eq(log.n, 3, 'reached at its end');
  eq(w.near(2.8, 3, 0), null, 'not from afar');
  eq(w.take(log, 0, 0), 3);
  eq(w.near(2.8, 1, 10), null, 'used');
  w.due(WARM.regrow + 1, 200, 0);
  ok(w.near(2.8, 1), 'more has blown down later');
  const pile = w.near(30, 1);
  eq(w.take(pile, 5, 0), WARM.carry - 5);
  ok(w.near(30, 1), 'a stack lasts');
  while (w.near(30, 1)) w.take(w.near(30, 1), 0, 1);
  eq(pile.n, 0, 'until its last log');
  eq(w.due(WARM.regrow + 2, 30, 4).length, 0, 'not filled up while you look');
  ok(w.due(WARM.regrow + 2, 300, 0).includes(pile) && pile.n === 12 && w.near(30, 1) === pile, 'but once you are away');
  const land = await loadLand('/Assets/World/land/');
  const all = woodsOf(land);
  const by = (r) => all.filter((t) => Math.hypot(t.x, t.z) < r).reduce((s, t) => s + t.n, 0);
  ok(by(90) >= 6 && by(300) > 60, `${by(90)} near the landing, ${by(300)} within 300 m`);
});

test('walk: a slower pace, a place to stand, and room for a fire', () => {
  const plan = { blocks: [{ x: 5, z: 0, w: 2, d: 2, h: 3, yaw: 0 }], rubble: [] };
  const w = createWalker({ plan });
  for (let i = 0; i < 60; i++) w.step(1 / 60, { fwd: 1, pace: 0.5 });
  near(w.pose.speed, WALK.walk * 0.5, 0.02);
  w.place(-3, 4, 1);
  eq(JSON.stringify([w.pose.pos[0], w.pose.pos[2], w.pose.yaw, w.pose.speed]), '[-3,4,1,0]');
  ok(w.fits(0, 0, 0.9) && !w.fits(3.5, 0, 0.9) && w.fits(3.5, 0, 0.3), 'room');
});

test('warmth: a wreck fire burns for ever, warms you and takes no wood', () => {
  const h = createHearths([{ x: 0, z: 0, wild: true }, { x: 9, z: 0, out: true }]);
  h.burn(1e5, 1);
  ok(h.fires[0].level > 0.99 && h.glow(1, 0) > 0.9, 'burns');
  eq(h.near(0, 0), null, 'nothing to do there');
  eq(h.haven(8, 0), h.fires[0], 'you wake by it before a dead hearth');
});
