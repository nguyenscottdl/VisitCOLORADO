import { test, ok, eq, near } from './run.js';
import { STOPS, SEG, HOME_STOP, M_YOUNG, BURST_U, DIM, eraAt, crossed, createTimeline } from '../../src/terminal/eras.js';
import { tremor } from '../../src/terminal/view-camera.js';

// Every numeric field of an era, flattened
const fields = (e) => ({ ...e, moon: undefined, saturn: undefined, moonA: e.moon.alpha, moonS: e.moon.swallow, satA: e.saturn.alpha, satS: e.saturn.swallow });

test('eras: four stops, landing on 3050', () => {
  eq(STOPS.map((s) => s.label).join(), '1990,3050,3090,Present');
  eq(STOPS[HOME_STOP].id, '3050');
  eq(SEG.join(), '4,6,7');
});

test('eras: exact stops', () => {
  const at = [0, 1, 2, 3].map(eraAt);
  eq(at.map((e) => e.planet).join(), '1,1,0,0');
  eq(at.map((e) => e.ice).join(), '0,1,1,1');
  eq(at.map((e) => e.crater).join(), '0,1,1,1');
  eq(at.map((e) => e.clouds).join(), '1,0.25,0.25,0.25');
  eq(at.map((e) => e.mass).join(), `0,0,${M_YOUNG},1`);
  eq(at.map((e) => e.glow).join(), '0,0,1,1');
  eq(at.map((e) => e.sky).join(), `1,${DIM},${DIM},1`);
  eq(at.map((e) => e.debris).join(), '0,0,1,0');
  eq(at.map((e) => e.moon.alpha + e.saturn.alpha).join(), '2,2,2,0');
  eq(at.map((e) => e.clumps).join(), '0,0,0,1');
  eq(at.map((e) => e.far).join(), '1,1,1,0');
  eq(at.map((e) => e.flash + e.shake).join(), '0,0,0,0');
});

test('eras: the glow appears only after the hole has formed', () => {
  for (let s = 1; s <= 2; s += 0.001) {
    const e = eraAt(s);
    if (e.glow > 0) near(e.mass, M_YOUNG, 1e-9, `mass at ${s}`);
  }
});

test('eras: the tremor is only at the burst', () => {
  let peak = 0;
  for (let s = 0; s <= 3; s += 0.002) {
    const e = eraAt(s);
    const inside = s > 1 + BURST_U && s < 1 + BURST_U + 0.1;
    ok(inside || e.shake === 0, `shake at ${s}`);
    peak = Math.max(peak, e.shake);
  }
  ok(peak > 0.95, `peak ${peak}`);
});

test('eras: every field moves smoothly except the burst switch', () => {
  let prev = fields(eraAt(0));
  for (let i = 1; i <= 3000; i++) {
    const s = i / 1000;
    const cur = fields(eraAt(s));
    for (const k of Object.keys(cur)) {
      if (typeof cur[k] !== 'number' || k === 's') continue;
      const jump = Math.abs(cur[k] - prev[k]);
      const atBurst = (k === 'planet' || k === 'debris') && Math.abs(s - (1 + BURST_U)) < 0.002;
      ok(atBurst || jump < 0.05, `${k} jumps ${jump} at ${s}`);
    }
    prev = cur;
  }
});

test('eras: crossed() reports the burst both ways and feed forwards', () => {
  eq(crossed(1.3, 1.5).join(), 'burst');
  eq(crossed(1.5, 1.3).join(), 'burst');
  eq(crossed(1.9, 2.1).join(), 'feed');
  eq(crossed(2.1, 1.9).join(), '');
  eq(crossed(1, 3).join(), 'burst,feed');
  eq(crossed(0.2, 0.9).join(), '');
});

// Steps the timeline at 60 fps until it stops; returns seconds taken
function run(tl, max = 30) {
  let t = 0;
  while (tl.moving && t < max) {
    tl.step(1 / 60);
    t += 1 / 60;
  }
  return t;
}

test('timeline: one stop takes its segment time', () => {
  const tl = createTimeline();
  eq(tl.s, 1);
  tl.go(0);
  near(run(tl), 4, 2 / 60);
  eq(tl.s, 0);
  tl.go(1);
  near(run(tl), 4, 2 / 60);
  tl.go(2);
  near(run(tl), 6, 2 / 60);
  eq(tl.s, 2);
});

test('timeline: a jump across stops plays every segment at double speed', () => {
  const tl = createTimeline();
  tl.go(3);
  eq(tl.speed, 2);
  near(run(tl), (6 + 7) / 2, 2 / 60);
  eq(tl.s, 3);
  tl.go(0);
  near(run(tl), (4 + 6 + 7) / 2, 2 / 60);
});

test('timeline: turning around mid-way has no jump', () => {
  const tl = createTimeline();
  tl.go(3);
  for (let i = 0; i < 60; i++) tl.step(1 / 60);
  const mid = tl.s;
  ok(mid > 1.2 && mid < 1.4, `after 1 s ${mid}`);
  tl.go(1);
  eq(tl.speed, 1);
  tl.step(1 / 60);
  ok(tl.s < mid && mid - tl.s < 0.01, `turned ${mid} → ${tl.s}`);
  run(tl);
  eq(tl.s, 1);
});

test('timeline: out-of-range stops clamp, reduced motion snaps', () => {
  const tl = createTimeline({ start: 2 });
  tl.go(9);
  eq(tl.target, 3);
  tl.step(0.016, true);
  eq(tl.s, 3);
  eq(tl.moving, false);
  tl.go(-4);
  eq(tl.target, 0);
});

test('tremor: zero envelope or reduced gives zeros; bounded by 0.006·d', () => {
  eq(JSON.stringify(tremor(0.3, 0, 16)), JSON.stringify({ up: 0, side: 0, roll: 0 }));
  eq(JSON.stringify(tremor(0.3, 1, 16, true)), JSON.stringify({ up: 0, side: 0, roll: 0 }));
  let big = 0;
  for (let t = 0; t < 1; t += 0.003) {
    const q = tremor(t, 1, 16);
    ok(Math.abs(q.up) <= 0.006 * 16 + 1e-12 && Math.abs(q.side) <= 0.006 * 16 + 1e-12, `at ${t}`);
    ok(Math.abs(q.roll) <= (0.25 * Math.PI) / 180 + 1e-12);
    big = Math.max(big, Math.abs(q.up));
  }
  ok(big > 0.006 * 16 * 0.8, `reaches ${big}`);
});
