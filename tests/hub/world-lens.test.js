import { test, ok, eq } from './run.js';
import { createTown } from '../../src/world/town.js';
import { LENS, lensAt, createSteady } from '../../src/world/lens.js';
import { WEATHERS } from '../../src/world/weather.js';
import { skyAt, BODY_R } from '../../src/world/sky.js';
import { skySeen } from '../../src/world/flare.js';
import { loadLand } from '../../src/world/land.js';

const THREE = await import('three');

test('lens: straight in the middle, bent at the borders, corners stay put', () => {
  for (const aspect of [1.33, 1.78, 2.3]) {
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) {
      const [a, b] = lensAt(u, v, aspect);
      ok(Math.hypot(a - u, b - v) < 1e-6, `${u},${v} → ${a},${b}`);
    }
    for (let i = 0; i <= 20; i++)
      for (let j = 0; j <= 20; j++) {
        const [a, b] = lensAt(i / 20, j / 20, aspect);
        ok(a >= -1e-9 && a <= 1 + 1e-9 && b >= -1e-9 && b <= 1 + 1e-9, `inside at ${i},${j}: ${a},${b}`);
      }
    // how much of the scene one step of screen covers, mid-screen and at the side
    const mid = lensAt(0.51, 0.5, aspect)[0] - lensAt(0.5, 0.5, aspect)[0];
    const side = lensAt(1, 0.5, aspect)[0] - lensAt(0.99, 0.5, aspect)[0];
    ok(side > 1.35 * mid, `side ${side.toFixed(4)} vs middle ${mid.toFixed(4)}`);
  }
  ok(LENS.fov > 68 && LENS.fov < 85, `fov ${LENS.fov}`);
});

test('lens: the town shows more at the sides, and its corners dim', async () => {
  const W = 240;
  const H = 150;
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  const land = await loadLand('/Assets/World/land/');
  const town = createTown(THREE, renderer, { land });
  town.setSize(W, H);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  const b = skyAt(0.22, { noon: land.sun }).body;
  // the brightest pixel in the rightmost eighth with the big body turned this far to the right
  const edge = (deg, ascii) => {
    town.render({ pos: [0, 2400, 0], yaw: Math.atan2(-b[0], -b[2]) + (deg * Math.PI) / 180, pitch: 0.3, t: 0, still: true, time: 0.22, ascii, weather: { ...WEATHERS[0], snow: 0, gust: 0, dir: 0 } });
    g.drawImage(canvas, 0, 0);
    const d = g.getImageData((W * 7) / 8, 0, W / 8, H).data;
    let top = 0;
    for (let i = 0; i < d.length; i += 4) top = Math.max(top, d[i + 1]);
    return top;
  };
  const seen = [false, true].map((a) => [edge(46, a), edge(75, a)]);
  // an even sky in a whiteout: the corners against the middle
  town.render({ pos: [0, 2400, 0], yaw: 0, pitch: 0.6, t: 0, still: true, weather: { ...WEATHERS.find((w) => w.name === 'whiteout'), snow: 0, gust: 0, dir: 0 } });
  g.drawImage(canvas, 0, 0);
  const at = (x, y) => g.getImageData(x, y, 6, 6).data.reduce((s, v, i) => s + (i % 4 < 3 ? v : 0), 0);
  const corner = at(1, 1) / at(W / 2, H / 2);
  town.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  for (const [on, off] of seen) ok(on > off + 40, `body at 46° ${on}, turned away ${off}`);
  ok(corner > 0.6 && corner < 0.92, `corner ${corner.toFixed(2)} of the middle`);
});

test('lens: how much of the big body shows past a ridge', () => {
  // a wall 100 m high, 200 m to the north
  const wall = { max: 100, height: (x, z) => (z < -200 && z > -260 ? 100 : 0) };
  const up = (el) => [0, Math.sin(el), -Math.cos(el)];
  const edge = Math.atan2(100 - 1.7, 200);
  eq(skySeen(wall, [0, 1.7, 0], up(edge + 0.2), BODY_R).seen, 1);
  eq(skySeen(wall, [0, 1.7, 0], up(edge - 0.2), BODY_R).seen, 0);
  const half = skySeen(wall, [0, 1.7, 0], up(edge), BODY_R);
  ok(half.seen > 0.25 && half.seen < 0.75, `${half.seen}`);
  ok(half.at[1] > Math.sin(edge) + 0.02, 'its middle is over the ridge');
});

test('lens: the big body does not shine through a mountain, and flares where it clears one', async () => {
  const [W, H] = [240, 150];
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  const land = await loadLand('/Assets/World/land/');
  const town = createTown(THREE, renderer, { land });
  town.setSize(W, H);
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d', { willReadFrequently: true });
  const time = 0.2;
  const b = skyAt(time, { noon: land.sun }).body;
  const [yaw, el] = [Math.atan2(-b[0], -b[2]), Math.asin(b[1])];
  const eye = [0, land.height(0, 20) + 1.7, 20];
  town.setPaint(false);
  // looking straight at it, d radians to the right
  const mid = (pos, d = 0) => {
    town.render({ pos, yaw: yaw - d, pitch: el, t: 0, still: true, time, weather: { ...WEATHERS[1], gust: 0, dir: 0 } });
    g.drawImage(canvas, 0, 0);
    return g.getImageData(W / 2 - 7, H / 2 - 7, 14, 14).data.reduce((s, v, i) => s + (i % 4 < 3 ? v : 0), 0) / 588;
  };
  eq(skySeen(land, eye, b, BODY_R).seen, 0, 'hidden here');
  const [on, off] = [mid(eye), mid(eye, 0.3)];
  const high = [0, 2400, 0];
  // the card is asked only about light that clears the land, in view
  const asked = [eye, high, high].map((p, i) => (mid(p, i === 2 ? Math.PI : 0), town.stats.asking));
  let flare = 0;
  for (let i = 0; i < 4; i++) {
    mid(high);
    await new Promise((r) => setTimeout(r, 30));
    flare = town.stats.flare;
  }
  town.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  ok(Math.abs(on - off) < 15, `where it hides ${on.toFixed(1)}, beside it ${off.toFixed(1)}`);
  ok(flare > 0.3, `flare ${flare}`);
  eq(asked.join(), '0,17,0', 'asked behind a mountain, in sight, behind you');
});

test('lens: one wild jump of the mouse is dropped, a real flick is not', () => {
  const s = createSteady();
  for (let i = 0; i < 20; i++) s(3, 1, i * 8);
  eq(s(12, -640, 168).join(), '0,0', 'a lone jump');
  eq(s(3, 1, 176).join(), '3,1', 'and on as before');
  let sum = 0;
  for (const [i, d] of [8, 30, 90, 170, 200, 160, 60].entries()) sum += s(d, 0, 200 + i * 8)[0];
  ok(sum > 600, `a flick of 718 turns ${sum}`);
  const q = createSteady();
  ok(q(300, 0, 0)[0] + q(320, 0, 8)[0] + q(310, 0, 16)[0] >= 600, 'a flick from rest');
});
