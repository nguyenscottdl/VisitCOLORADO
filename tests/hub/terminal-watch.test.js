import { test, ok, eq, near } from './run.js';
import { createWrist } from '../../src/terminal/wristwatch.js';
import { createWheel } from '../../src/terminal/wheel.js';
import { paintWheel, paintClock } from '../../src/terminal/goldwheel.js';
import { lensAt, unlens, LENS } from '../../src/world/lens.js';

const run = (w, s, each = () => {}) => { for (let t = 0; t < s; t += 1 / 60) (w.step(1 / 60), each(w)); };

test('watch: Tab raises the wrist; choosing the map only grows it, the hand does not go down and up again', () => {
  const w = createWrist();
  ok(w.up === 0 && w.grow === 0 && !w.open, 'down');
  w.want('menu');
  run(w, 0.15);
  ok(w.up > 0 && w.up < 0.12, `softly at first: ${w.up}`);
  run(w, 0.45);
  ok(w.up > 0.3 && w.up < 0.95, `unhurried: ${w.up}`);
  run(w, 0.8);
  ok(w.up === 1 && w.grow === 0, 'up, and the hologram small');
  w.want('map');
  let low = 1;
  run(w, 0.5, () => (low = Math.min(low, w.up)));
  ok(low === 1 && w.grow > 0.1 && w.grow < 1, `up all the while, growing: ${w.grow}`);
  run(w, 1);
  ok(w.grow === 1 && w.full, 'over the whole view');
  w.want(null);
  run(w, 0.15);
  ok(w.grow < 1 && w.up === 1, 'first it shrinks back to the wrist');
  run(w, 1.8);
  ok(w.up === 0 && w.grow === 0 && !w.open, 'then the hand goes');
});

test('watch: straight to the map it is one movement, and without motion it is there at once', () => {
  const w = createWrist();
  w.want('map');
  let seen = 0;
  run(w, 2.6, () => (seen = Math.max(seen, w.grow > 0 && w.up < 0.5 ? 1 : 0)));
  ok(w.full && !seen, 'the hand first');
  const s = createWrist({ still: true });
  s.want('map');
  s.step(0.001);
  ok(s.full, 'at once');
  s.want(null);
  s.step(0.001);
  ok(!s.open);
});

const mean = (c, x0, y0, x1, y1) => {
  const d = c.getContext('2d').getImageData(x0, y0, x1 - x0, y1 - y0).data;
  let [n, r, b] = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] > 120) (n++, (r += d[i]), (b += d[i + 2]));
  return { n, r: r / Math.max(1, n), b: b / Math.max(1, n) };
};
test('watch: the wheel is drawn in snowy white wire, and the lit part stands out', () => {
  const wheel = createWheel(document);
  wheel.show(true);
  const c = Object.assign(document.createElement('canvas'), { width: 640, height: 640 });
  paintWheel(c, wheel.view);
  const all = mean(c, 0, 0, 640, 640);
  ok(all.n > 4000 && all.r > 170 && all.b >= all.r && all.b < 1.15 * all.r, `${all.n} px, red ${all.r.toFixed(0)} blue ${all.b.toFixed(0)}`);
  const left = mean(c, 0, 220, 200, 420).n;
  wheel.glide(-120, 0);
  paintWheel(c, wheel.view);
  ok(mean(c, 0, 220, 200, 420).n > 1.25 * left, 'nine o’clock lit');
  // open ground between the wires shows the world through it
  const a = c.getContext('2d').getImageData(320, 4, 1, 1).data[3];
  ok(a < 40, 'clear outside it');
});

test('watch: put away at once when you pause', () => {
  const w = createWrist();
  w.want('menu');
  for (let i = 0; i < 90; i++) w.step(1 / 60);
  w.drop();
  w.step(0);
  eq(`${w.up} ${w.grow} ${w.goal} ${w.open}`, '0 0 null false');
});

test('watch: the clock tells the time and the day', () => {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 224 });
  const told = paintClock(c, { time: 0.25, day: 3, word: 'clear' });
  eq(told, '06:00 DAY 3 CLEAR');
  eq(paintClock(c, { time: 0.9993, day: 3, word: '' }), '23:58 DAY 3');
  ok(mean(c, 0, 0, 512, 224).n > 900);
});

test('watch: names over the map stand where the bent screen shows their point', () => {
  for (const [u, v] of [[0.2, 0.3], [0.5, 0.5], [0.9, 0.12], [0.03, 0.97]]) {
    const at = unlens(u, v, 4 / 3, LENS.bend * 0.9);
    const back = lensAt(at[0], at[1], 4 / 3, LENS.bend * 0.9);
    near(back[0], u, 1e-4);
    near(back[1], v, 1e-4);
  }
});
