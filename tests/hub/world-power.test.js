import { test, ok, eq } from './run.js';
import { WEATHERS } from '../../src/world/weather.js';
import { loadLand } from '../../src/world/land.js';
import { planScenery } from '../../src/world/scenery.js';
import { power, awake } from '../../src/world/power.js';
import { createGlow } from '../../src/world/glow.js';
import { createForge } from '../../src/world/forge.js';
import { pylon } from '../../src/world/works.js';
const THREE = await import('three');
const { createTown } = await import('../../src/world/town.js');

const [W, H] = [320, 200];
const night = { ...WEATHERS[0], snow: 0, wind: 0, gust: 0, dir: 0 };
const STORM = { aurora: 1, surge: 1, flash: 0, phase: 0 };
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
  return { land, town, canvas, renderer };
})());
const read = (canvas) => {
  const g = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height }).getContext('2d', { willReadFrequently: true });
  g.drawImage(canvas, 0, 0);
  return g.getImageData(0, 0, canvas.width, canvas.height).data;
};
// a car, and world points in its own metres
const carAt = (land, i) => {
  const it = planScenery(land).items.filter((c) => c.id === 'car')[i];
  const [c, s] = [Math.cos(it.yaw), Math.sin(it.yaw)];
  return { it, out: (x, z) => [it.x + x * c + z * s, it.z - x * s + z * c] };
};

test('power: steady in calm, restless as the aurora grows, each circuit its own way', () => {
  for (const s of [0, 3.3, 99]) eq(power(4, s, { aurora: 0, surge: 0, flash: 0 }), 1);
  const run = (seed) => Array.from({ length: 200 }, (_, i) => power(seed, i * 0.07, STORM));
  const [a, b] = [run(1), run(2)];
  ok(Math.max(...a) - Math.min(...a) > 0.5, 'it flickers');
  ok(a.every((v) => v >= 0 && v <= 1.8), 'within bounds');
  ok(a.filter((v, i) => Math.abs(v - b[i]) > 0.1).length > 60, 'two circuits differ');
});

test('power: dead things wake only when the aurora is strong', () => {
  eq(awake({ aurora: 0.2, surge: 0, flash: 0 }), 0);
  ok(awake(STORM) > 0.9, `${awake(STORM)}`);
});

test('power: no sparks on the poles', () => {
  const f = createForge(THREE, 3);
  for (const s of ['normal', 'crooked', 'destroyed']) pylon(f, 0, 0, 0, s);
  eq(f.marks.filter((m) => m.name === 'arc').length, 0);
});

test('glow: a lamp throws light on the snow under it, by its level, and leaves it to a real light', () => {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(64, 64, false);
  const owned = [];
  const lamp = { at: new THREE.Vector3(0, 5, 0), tint: new THREE.Color(1, 0.6, 0.2), power: 50, reach: 20, halo: 0, level: 1, share: 0 };
  const glow = createGlow(THREE, { lamps: [lamp], ground: () => 0, keep: (x) => (owned.push(x), x) });
  const scene = new THREE.Scene().add(glow.group);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 9, 9);
  camera.lookAt(0, 0, 0);
  const seen = () => (glow.update(1, 0), renderer.render(scene, camera), read(canvas).reduce((a, v, i) => a + (i % 4 === 0 ? v : 0), 0) / 4096);
  const full = seen();
  lamp.level = 0.3;
  const low = seen();
  Object.assign(lamp, { level: 1, share: 1 });
  const real = seen();
  Object.assign(lamp, { level: 0, share: 0 });
  const off = seen();
  ok(full > 12 && low < 0.8 * full && real < 0.05 * full && off < 0.05 * full, `${[full, low, real, off].map((v) => v.toFixed(1))}`);
  glow.dispose();
  owned.forEach((o) => o.dispose());
  renderer.dispose();
});

test('power: a car’s headlight lights the snow ahead of it at night', async () => {
  const { land, town, canvas } = await theTown();
  const { out } = carAt(land, 0);
  const over = (x, z) => {
    const p = out(x, z);
    for (const t of [0, 400, 800, 1200]) town.render({ pos: [p[0], land.height(...p) + 4, p[1]], yaw: 0, pitch: -1.5, t, weather: night, time: 0 });
    const d = read(canvas);
    let n = 0;
    for (let i = 0; i < d.length; i += 4) n += d[i];
    return n / (W * H);
  };
  const [ahead, behind] = [over(0.6, -8), over(0, 9)];
  ok(ahead > 1.6 * behind && ahead > 40, `ahead ${ahead.toFixed(0)}, behind ${behind.toFixed(0)}`);
});

test('power: a dead car’s lamps glow while the aurora storms', async () => {
  const { land, town, canvas } = await theTown();
  const { out } = carAt(land, 2);
  const look = (em) => {
    let most = 0;
    for (let k = 0; k < 6; k++) {
      const p = out(0, -5.5);
      const c = out(0, 0);
      town.render({ pos: [p[0], land.height(...p) + 1.1, p[1]], yaw: Math.atan2(p[0] - c[0], p[1] - c[1]), pitch: -0.1, t: k * 370, weather: night, time: 0, em });
      const d = read(canvas);
      let n = 0;
      // the car, not the lamps lit far off on the skyline
      for (let i = 4 * canvas.width * 45; i < d.length; i += 4) if (d[i] > 200 && d[i] > 1.15 * d[i + 2]) n++;
      most = Math.max(most, n);
    }
    return most;
  };
  const [calm, storm] = [look({ aurora: 0, surge: 0, flash: 0, phase: 0 }), look(STORM)];
  ok(calm < 12 && storm > 100, `calm ${calm}, storm ${storm} px`);
});
