import { test, ok, eq } from './run.js';
import { WEATHERS, weatherAt, seedOf, laidBy } from '../../src/world/weather.js';
import { loadLand } from '../../src/world/land.js';
import { planScenery } from '../../src/world/scenery.js';
const THREE = await import('three');
const { createTown } = await import('../../src/world/town.js');

const [W, H] = [420, 260];
const canvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
const land = await loadLand('/Assets/World/land/');
const town = createTown(THREE, renderer, { land });
town.setSize(W, H);
const heavy = { ...WEATHERS.find((w) => w.name === 'snowfall'), wind: 0, gust: 0, dir: 0, snow: 0.9, fog: 0.1 };
const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
const g = c.getContext('2d', { willReadFrequently: true });
function shot(view, t, weather) {
  town.lay(0.6);
  town.render({ ...view, t, still: false, weather });
  g.drawImage(canvas, 0, 0);
  const d = g.getImageData(0, 0, W, H).data;
  return Float32Array.from({ length: W * H }, (_, i) => (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255);
}
// the pixels a flake covers at t: brighter than the same view with no snow falling
const flakes = (view, t) => {
  const [on, off] = [shot(view, t, heavy), shot(view, t, { ...heavy, snow: 0 })];
  const set = new Set();
  for (let i = 0; i < W * H; i++) if (Math.abs(on[i] - off[i]) > 0.008) set.add(i);
  return set;
};

test('fall: under a roof no flake shows, and in the open they do', () => {
  const it = planScenery(land).items.find((q) => q.id === 'bridge');
  const at = (lx, lz) => [it.x + lx * Math.cos(it.yaw) + lz * Math.sin(it.yaw), it.z - lx * Math.sin(it.yaw) + lz * Math.cos(it.yaw)];
  const y = land.height(it.x, it.z) + 1.15;
  const [x, z] = at(0, -2.5);
  const inside = { pos: [x, y + 1.6, z], yaw: it.yaw, pitch: -1.35 };
  const [ox, oz] = at(0, 14);
  const open = { pos: [ox, land.height(ox, oz) + 1.6, oz], yaw: it.yaw + Math.PI, pitch: -0.5 };
  shot(inside, 0, heavy);
  const n = flakes(inside, 5000).size;
  const m = flakes(open, 5000).size;
  ok(m > 60, `${m} px of flakes outside`);
  ok(n < 0.04 * m, `${n} px of flakes under the bridge roof`);
});

test('fall: flakes come to rest on what is below and lie there a while', () => {
  const view = { pos: [0, land.height(0, 40) + 1.1, 40], yaw: 0, pitch: -0.9 };
  shot(view, 0, heavy);
  const [a, b] = [flakes(view, 6000), flakes(view, 6350)];
  let same = 0;
  for (const i of b) if (a.has(i)) same++;
  ok(b.size > 60, `${b.size} px`);
  ok(same > 0.18 * b.size, `${same} of ${b.size} px stayed put`);
});

test('fall: the snow you land in is what has been falling', () => {
  const seed = seedOf('Epitaph');
  const all = Array.from({ length: 60 }, (_, i) => laidBy(i * 700, seed));
  ok(Math.min(...all) >= 0 && Math.max(...all) <= 1);
  ok(Math.max(...all) - Math.min(...all) > 0.4, `${Math.min(...all).toFixed(2)}..${Math.max(...all).toFixed(2)}`);
  // deeper after a snowy half hour than after a dry one
  const mean = (t) => Array.from({ length: 30 }, (_, k) => weatherAt(t - k * 60, seed).snow).reduce((s, v) => s + v, 0) / 30;
  const by = all.map((v, i) => [mean(i * 700), v]).sort((p, q) => p[0] - q[0]);
  const third = (k) => by.slice(k * 20, k * 20 + 20).reduce((s, v) => s + v[1], 0) / 20;
  ok(third(2) > third(0) + 0.15, `${third(0).toFixed(2)} dry, ${third(2).toFixed(2)} snowy`);
  eq(laidBy(1234, seed), laidBy(1234, seed));
});

test('fall: the main road shows its asphalt when little snow lies, patches at half depth, none after a storm', () => {
  const road = land.roads.find((r) => r.to === 'gate').points;
  const seen = (i, cover) => {
    const [x, z] = road[i];
    const w = { ...WEATHERS[0], snow: 0, wind: 0, gust: 0, dir: 0, fog: 0 };
    for (const t of [i, i + 16]) town.lay(cover), town.render({ pos: [x, land.height(x, z) + 5, z], yaw: Math.atan2(road[i - 1][0] - road[i + 1][0], road[i - 1][1] - road[i + 1][1]), pitch: -1.45, t, weather: w });
    g.drawImage(canvas, 0, 0);
    const d = g.getImageData(W * 0.25, 0, W * 0.5, H).data;
    return Float32Array.from({ length: d.length / 4 }, (_, k) => d[k * 4] + d[k * 4 + 1] + d[k * 4 + 2]);
  };
  // the share of the road darker than the same road under two storms' snow
  const spots = [30, 60, 90, 120].map((i) => [i, seen(i, 2)]);
  const dark = (cover) => spots.reduce((s, [i, white]) => s + seen(i, cover).filter((v, k) => v < 0.6 * white[k]).length / white.length / 4, 0);
  const [bare, half, deep] = [dark(0), dark(0.5), dark(1)];
  ok(bare > 0.35, `bare ${bare.toFixed(2)}`);
  ok(half > 0.02 && half > 3 * deep && half < 0.8 * bare, `half ${half.toFixed(2)}`);
  ok(deep < 0.02, `after a storm ${deep.toFixed(2)}`);
});
