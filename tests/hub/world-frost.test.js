import { test, ok, eq } from './run.js';
import { WEATHERS } from '../../src/world/weather.js';
import { loadLand } from '../../src/world/land.js';
const THREE = await import('three');
const { createTown } = await import('../../src/world/town.js');

const [W, H] = [320, 200];
let made = null;
const theTown = () => (made ??= (async () => {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  const land = await loadLand('/Assets/World/land/');
  const town = createTown(THREE, renderer, { land });
  await town.ready;
  town.setSize(W, H);
  return { land, town, canvas };
})());
async function shot(more) {
  const { land, town, canvas } = await theTown();
  town.render({ pos: [0, land.height(0, 10) + 1.7, 10], yaw: 0.5, pitch: 0.05, t: 0, still: true, weather: { ...WEATHERS[0], snow: 0, wind: 0, gust: 0, dir: 0 }, time: 0.5, ...more });
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(canvas, 0, 0);
  return g.getImageData(0, 0, W, H).data;
}
// share of pixels in a box that differ, box as fractions of the frame
function changed(a, b, [x0, y0, x1, y1], by = 10) {
  let [n, all] = [0, 0];
  for (let y = Math.floor(y0 * H); y < y1 * H; y++)
    for (let x = Math.floor(x0 * W); x < x1 * W; x++) {
      const i = (y * W + x) * 4;
      all++;
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > by) n++;
    }
  return n / all;
}
const WHOLE = [0, 0, 1, 1];
const MIDDLE = [0.35, 0.35, 0.65, 0.65];
const mean = (d) => d.reduce((s, v, i) => s + (i % 4 < 3 ? v : 0), 0) / (W * H * 3);

test('frost: none leaves the picture as it was; it grows in from the borders and leaves the middle to see through', async () => {
  const plain = await shot();
  eq(changed(plain, await shot({ cold: { frost: 0, breath: 0, dark: 0 } }), WHOLE, 0), 0);
  const [some, much, full] = [await shot({ cold: { frost: 0.3 } }), await shot({ cold: { frost: 0.65 } }), await shot({ cold: { frost: 1 } })];
  const cover = [some, much, full].map((d) => changed(plain, d, WHOLE, 45));
  ok(cover[0] > 0.02 && cover[1] > 1.6 * cover[0] && cover[2] > 1.2 * cover[1], cover.map((v) => v.toFixed(3)).join());
  ok(changed(plain, some, [0, 0, 0.06, 0.1], 20) > 0.5, 'corners first');
  ok(changed(plain, much, MIDDLE, 60) < 0.05, 'the middle stays clear');
});

test('frost: dim at night, and drawn under the terminal look too', async () => {
  const [day, night] = [await shot({ cold: { frost: 0.8 } }), await shot({ time: 0, cold: { frost: 0.8 } })];
  ok(mean(night) < 0.45 * mean(day), `${mean(night).toFixed(1)} at night, ${mean(day).toFixed(1)} by day`);
  ok(changed(await shot({ ascii: true }), await shot({ ascii: true, cold: { frost: 0.8 } }), WHOLE, 45) > 0.08, 'dithered');
});

test('frost: breath clouds the air low in the middle, never with motion off; passing out goes black', async () => {
  const plain = await shot({ still: false, t: 90000 });
  let most = 0;
  let high = 0;
  for (let t = 0; t < 4000; t += 250) {
    const [a, b] = [await shot({ still: false, t: 90000 + t }), await shot({ still: false, t: 90000 + t, cold: { breath: 1 } })];
    most = Math.max(most, changed(a, b, [0.3, 0.6, 0.7, 1]));
    high = Math.max(high, changed(a, b, [0, 0, 1, 0.3]));
  }
  ok(plain && most > 0.25, `${most.toFixed(2)} clouded`);
  ok(high < 0.02, `${high.toFixed(2)} up high`);
  eq(changed(await shot(), await shot({ cold: { breath: 1 } }), WHOLE, 0), 0);
  ok(mean(await shot({ cold: { dark: 1 } })) < 1, 'black');
});
