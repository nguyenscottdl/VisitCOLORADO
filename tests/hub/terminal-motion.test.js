import { test, ok, eq, near } from './run.js';
import { INTRO, introAt } from '../../src/terminal/intro.js';
import { bob, createZoom, createQuality } from '../../src/terminal/view-camera.js';
import { SHAPE } from '../../src/terminal/hole.js';

test('intro: phases in order', () => {
  eq([0.1, 0.9, 1.5, 3.0, 4].map((t) => introAt(t).phase).join(), 'pull,off,warp,arrive,done');
  eq(INTRO.end, 3.6);
});

test('intro: distance falls from far out to home', () => {
  eq(introAt(0).dist, 400);
  eq(introAt(1.2 - 1e-9).dist, 400);
  near(introAt(2.8).dist, 22, 0.5);
  eq(introAt(3.6).dist, 16);
  let prev = Infinity;
  for (let t = 1.2; t <= 3.6; t += 0.01) {
    const d = introAt(t).dist;
    ok(d <= prev + 1e-9, `rises at ${t}: ${d} > ${prev}`);
    prev = d;
  }
});

test('intro: CRT collapse and warp streak', () => {
  ok(introAt(1.05).sy <= 0.01, `sy ${introAt(1.05).sy}`);
  ok(introAt(1.2).sx <= 0.02, `sx ${introAt(1.2).sx}`);
  eq(introAt(0.5).sy, 1);
  ok(introAt(2.0).streak > 0.9);
  eq(introAt(0.5).streak, 0);
  eq(introAt(3.2).streak, 0);
  eq(introAt(0.5).snap, 1);
  eq(introAt(1.5).snap, 0);
  ok(introAt(1.05).flash > 0.9 && introAt(0.5).flash < 0.01);
});

test('intro: glass frame powers on at the end', () => {
  for (let t = 0; t < 2.79; t += 0.05) eq(introAt(t).power, 0, `t ${t}`);
  for (let t = 2.8; t < 3.6; t += 0.01) {
    const p = introAt(t).power;
    ok(p >= 0 && p <= 1, `t ${t}: ${p}`);
  }
  eq(introAt(3.6).power, 1);
  eq(introAt(9).power, 1);
});

test('intro: reduced motion skips straight to the end', () => {
  const s = introAt(0, { reduced: true });
  eq(s.phase, 'done');
  eq(s.dist, 16);
  eq(s.power, 1);
  eq(introAt(0, { home: 30 }).dist, 400);
  eq(introAt(5, { home: 30 }).dist, 30);
});

test('bob: bounded, moving, still when reduced', () => {
  const d = 16;
  const ups = new Set();
  for (let t = 0; t < 60; t += 0.037) {
    const b = bob(t, d);
    ok(Math.abs(b.up) <= 0.012 * d + 1e-9 && Math.abs(b.side) <= 0.008 * d + 1e-9);
    ok(Math.abs(b.roll) <= (0.5 * Math.PI) / 180 + 1e-9 && Math.abs(b.scale - 1) <= 0.01 + 1e-9);
    ups.add(b.up.toFixed(4));
  }
  ok(ups.size > 50, 'it moves');
  eq(JSON.stringify(bob(12.3, d, true)), JSON.stringify({ up: 0, side: 0, roll: 0, scale: 1 }));
});

test('zoom: wheel, keys, pinch, clamp, ease', () => {
  const z = createZoom();
  eq(z.target, 16);
  z.wheel(100);
  near(z.target, 16 * Math.exp(0.15), 1e-6);
  z.wheel(1e5);
  eq(z.target, 120);
  z.wheel(-1e5);
  eq(z.target, 6);
  ok(z.key('0'));
  eq(z.target, 16);
  ok(z.key('+'));
  near(z.target, 16 / 1.25, 1e-9);
  ok(z.key('_'));
  near(z.target, 16, 1e-9);
  eq(z.key('x'), false);
  z.pinch(2);
  near(z.target, 8, 1e-9);
  z.set(16);
  z.step(0.25);
  near(Math.log(z.dist), Math.log(16) + (Math.log(8) - Math.log(16)) * (1 - Math.exp(-1)), 1e-6);
  z.step(0.016, true);
  eq(z.dist, 8);
});

test('quality: steps down when slow, back up when fast', () => {
  const q = createQuality();
  eq(q.scale, 0.75);
  for (let ms = 0; ms < 1100; ms += 30) q.sample(30);
  near(q.scale, 0.6375, 1e-9);
  for (let i = 0; i < 1000; i++) q.sample(30);
  eq(q.scale, 0.35);
  for (let i = 0; i < 3000; i++) {
    q.sample(10);
    ok(q.scale <= 0.75 + 1e-12);
  }
  near(q.scale, 0.75, 1e-9);
});

test('hole: settles closer, same view angles', () => {
  eq(SHAPE.camDist, 16);
  near(SHAPE.tanX.wide, 14 / 30 / 0.55, 1e-12);
  near(SHAPE.tanX.tall, 14 / 30 / 0.92, 1e-12);
});

test('camera basis: v1 position, orthonormal, bob moves it', async () => {
  const { cameraBasis, bandNormal } = await import('../../src/terminal/view-camera.js');
  const inc = (16 * Math.PI) / 180;
  const c = cameraBasis(16);
  near(c.pos[0], 0, 1e-12);
  near(c.pos[1], 16 * Math.sin(inc), 1e-9);
  near(c.pos[2], -16 * Math.cos(inc), 1e-9);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (const v of [c.fwd, c.right, c.up]) near(dot(v, v), 1, 1e-9);
  near(dot(c.fwd, c.right), 0, 1e-9);
  near(dot(c.fwd, c.up), 0, 1e-9);
  near(dot(c.right, c.up), 0, 1e-9);
  near(dot(c.fwd, c.pos), -16, 1e-9);
  const b = cameraBasis(16, { up: 0.5, side: 0, roll: 0 });
  near(Math.hypot(b.pos[0] - c.pos[0], b.pos[1] - c.pos[1], b.pos[2] - c.pos[2]), 0.5, 1e-9);
  const n = bandNormal(c);
  near(dot(n, n), 1, 1e-9);
  ok(Math.abs(dot(n, c.fwd)) < 0.2, 'band runs behind the hole');
});
