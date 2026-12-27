import { test, ok, eq } from './run.js';
import { createTown } from '../../src/world/town.js';
import { WEATHERS } from '../../src/world/weather.js';
import { groundHeight } from '../../src/world/walk.js';
const townCamera = () => ({ pos: [0, 1.1, 0], pitch: -0.04 });
import { loadLand } from '../../src/world/land.js';

import { townView, screenOf } from './view.js';

const THREE = await import('three');
const W = 240;
const H = 150;
const KIT = '/Assets/World/';

test('materials: what is drawn by the hundred has a twin that follows its original', async () => {
  const { createStuff } = await import('../../src/world/stuff.js');
  const s = createStuff(THREE, { fogged: (m) => m, keep: (x) => x, flick: { value: 1 }, insideGlow() {} });
  const [one, two] = [s.mats.wood, s.many('wood')];
  ok(two !== one && two === s.many('wood') && two.id !== one.id);
  one.map = new THREE.Texture();
  one.needsUpdate = true;
  ok(two.map === one.map && two.version === one.version && two.isMeshStandardMaterial);
  let gone = 0;
  two.addEventListener('dispose', () => gone++);
  one.dispose();
  eq(gone, 1, 'goes with it');
});

// a renderer on its own canvas that keeps its pixels
function gl() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  return { canvas, renderer, done: () => (renderer.dispose(), renderer.forceContextLoss()) };
}
// RGBA bytes of a canvas, top row first
function pixels(canvas) {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(canvas, 0, 0);
  return g.getImageData(0, 0, c.width, c.height).data;
}
const lum = (d, i) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
const sky = (name, more = {}) => ({ ...WEATHERS.find((w) => w.name === name), gust: 0.5, dir: 0, ...more });
const still = sky('calm', { snow: 0, wind: 0 });

// a town, with the kit when kit is a base path, ready to draw
async function town(kit, land = null, paint = true) {
  const g = gl();
  const t = createTown(THREE, g.renderer, { ...(kit ? { kit } : {}), land, paint });
  await t.ready;
  t.setSize(W, H);
  return { g, t, done: () => (t.dispose(), g.done()) };
}
// one still frame and the town's stats
async function frame({ kit, land = null, paint = true, yaw = 0, pitch = townCamera(1).pitch, pos = townCamera(1).pos, weather = still } = {}) {
  const { g, t, done } = await town(kit, land, paint);
  t.render({ pos, yaw, pitch, t: 0, still: true, weather });
  const d = pixels(g.canvas);
  const stats = JSON.parse(JSON.stringify(t.stats));
  done();
  return { d, stats };
}
// how much fine detail rows y0..y1 hold: the mean size of the luminance's second difference
function detail(d, y0 = Math.floor(H * 0.55), y1 = H - 2) {
  let s = 0;
  let n = 0;
  for (let y = y0; y <= y1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = (y * W + x) * 4;
      s += Math.abs(4 * lum(d, i) - lum(d, i - 4) - lum(d, i + 4) - lum(d, i - W * 4) - lum(d, i + W * 4));
      n++;
    }
  return s / n;
}
// mean and spread of a frame's luminance
function spread(d) {
  let s = 0;
  let s2 = 0;
  for (let i = 0; i < W * H; i++) {
    const l = lum(d, i * 4);
    s += l;
    s2 += l * l;
  }
  const m = s / (W * H);
  return { mean: m, sd: Math.sqrt(Math.max(0, s2 / (W * H) - m * m)) };
}

test('materials: a building of every kind is drawn at one stroke, and looks as it did in pieces', async () => {
  const [{ createStuff }, { createForge }, { pack }, { loadKit }] = await Promise.all(['stuff', 'forge', 'make', 'kit'].map((n) => import(`../../src/world/${n}.js`)));
  const { canvas, renderer, done } = gl();
  const kit = await loadKit(THREE, renderer, { base: KIT });
  // each kind's place in the air, for the shaders that ask
  const fogged = (m) => {
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      before.call(m, s, r);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFogW;').replace('#include <fog_vertex>', '#include <fog_vertex>\n  vFogW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFogW;');
    };
    return m;
  };
  const kinds = ['wood', 'paint', 'red', 'dark', 'shingle', 'log', 'stone', 'rock', 'concrete', 'brick', 'steel', 'iron', 'rust', 'hull', 'char', 'copper', 'corr', 'container', 'car', 'snow', 'ice', 'cloth', 'rubber', 'ochre'];
  const forge = createForge(THREE, 5, {});
  kinds.forEach((k, i) => forge.block(k, [((i % 8) - 3.5) * 1.1, 1.2 - 1.1 * Math.floor(i / 8), -7], [1, 1, 0.5], [0.3, 0.4, 0], { tone: 0.9 }));
  const { parts } = pack(forge);
  const seen = [false, true].map((fuse) => {
    const scene = new THREE.Scene();
    scene.environment = kit.env;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(1, 2, 3);
    const stuff = createStuff(THREE, { fogged, keep: (x) => x, flick: { value: 1 }, insideGlow: (m) => m, fuse });
    stuff.upgrade(kit);
    scene.add(sun, stuff.make({ parts }).main);
    renderer.render(scene, new THREE.PerspectiveCamera(45, W / H, 0.1, 50));
    return { d: pixels(canvas), calls: renderer.info.render.calls };
  });
  const [apart, one] = seen;
  let [far, sum, lit] = [0, 0, 0];
  for (let i = 0; i < apart.d.length; i += 4) {
    if (apart.d[i] + apart.d[i + 1] + apart.d[i + 2] < 6) continue;
    lit++;
    const d = Math.max(...[0, 1, 2].map((c) => Math.abs(apart.d[i + c] - one.d[i + c])));
    sum += d;
    if (d > 24) far++;
  }
  kit.dispose();
  done();
  ok(lit > 0.15 * W * H, `${lit} pixels drawn`);
  ok(one.calls === 1 && apart.calls === kinds.length, `${apart.calls} draws are now ${one.calls}`);
  ok(sum / lit < 3 && far < 0.01 * lit, `${(sum / lit).toFixed(2)} levels apart on average, ${far} of ${lit} pixels far off`);
});

test('surface: with the kit the snow wears real textures, lit by the sky', async () => {
  const { stats } = await frame({ kit: KIT });
  eq(stats.kit.failed, 0, 'nothing failed');
  const { kitFiles } = await import('../../src/world/kit.js');
  eq(stats.kit.loaded, kitFiles().length, 'files');
  eq(JSON.stringify(stats.materials), JSON.stringify({ ground: 'snow_02' }));
  ok(stats.env, 'the sky light is on');
});

test('surface: on the land the kit dresses the terrain in real snow and rock, with finer detail up close', async () => {
  const land = await loadLand('/Assets/World/land/');
  // open, level snow in full sun, where its relief shows
  let at = null;
  for (let r = 0; r < 300 && !at; r += 4) for (let a = 0; a < 6.28 && !at; a += 0.2) {
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    if (land.mask(x, z)[3] > 0.98 && land.slope(x, z) < 0.15) at = [x, z];
  }
  const look = { land, pos: [at[0], land.height(...at) + 1.1, at[1]], pitch: -0.9, paint: false };
  const drawn = await frame(look);
  const real = await frame({ ...look, kit: KIT });
  eq(JSON.stringify(drawn.stats.materials), JSON.stringify({ ground: 'drawn', rock: 'drawn' }));
  eq(JSON.stringify(real.stats.materials), JSON.stringify({ ground: 'snow_02', rock: 'dark_rock' }));
  const a = detail(drawn.d);
  const b = detail(real.d);
  ok(b > 1.3 * a, `detail ${b.toFixed(4)} vs drawn ${a.toFixed(4)}`);
});

test('surface: up close the real snow holds far more fine detail than the drawn snow', async () => {
  const look = { pitch: -0.9, paint: false };
  const drawn = detail((await frame(look)).d);
  const real = detail((await frame({ ...look, kit: KIT })).d);
  ok(real > 1.8 * drawn, `detail ${real.toFixed(4)} vs drawn ${drawn.toFixed(4)}`);
});

test('surface: with the kit a footprint still darkens the snow', async () => {
  const { g, t, done } = await town(KIT);
  const at = [0.3, -2.6];
  const pos = townCamera(1).pos;
  const [u, v] = screenOf(THREE, townView(THREE, pos, 0, -0.7, W / H), [at[0], groundHeight(...at), at[1]]);
  const px = Math.round(u * W);
  const py = Math.round((1 - v) * H);
  const under = (ms) => {
    t.render({ pos, yaw: 0, pitch: -0.7, t: ms, still: false, weather: { snow: 0, wind: 0, gust: 0, fog: 0.62, light: 1, dir: 0 } });
    const d = pixels(g.canvas);
    let s = 0;
    for (let y = py - 2; y <= py + 2; y++) for (let x = px - 2; x <= px + 2; x++) s += lum(d, (y * W + x) * 4);
    return s / 25;
  };
  const bare = under(0);
  t.print(at[0], at[1], 0, 1);
  const dark = bare - under(16);
  done();
  ok(dark > 0.03, `a fresh print is ${dark.toFixed(3)} darker`);
});

test('surface: with the kit the snow still glints in sun, and not in a whiteout', async () => {
  const sunward = Math.atan2(0.4, 0.3);
  const glints = (d) => {
    let n = 0;
    for (let y = Math.floor(H * 0.6); y < H; y++) for (let x = 0; x < W; x++) if (lum(d, (y * W + x) * 4) > 0.95) n++;
    return n;
  };
  let sun = 0;
  for (const yaw of [sunward - 0.3, sunward, sunward + 0.3]) sun += glints((await frame({ kit: KIT, yaw, pitch: -0.6, weather: sky('clearing', { snow: 0, wind: 0 }) })).d);
  const white = glints((await frame({ kit: KIT, yaw: sunward, pitch: -0.6, weather: sky('whiteout', { snow: 0, wind: 0 }) })).d);
  ok(sun >= 6, `${sun} sparkle pixels in sun`);
  ok(white < sun / 12, `${white} in a whiteout`);
});

test('surface: with the kit a whiteout is still brighter and flatter than calm air', async () => {
  const calm = spread((await frame({ kit: KIT, weather: sky('calm') })).d);
  const white = spread((await frame({ kit: KIT, weather: sky('whiteout') })).d);
  ok(white.mean > calm.mean + 0.05, `mean ${white.mean.toFixed(3)} vs ${calm.mean.toFixed(3)}`);
  ok(white.sd < 0.6 * calm.sd, `spread ${white.sd.toFixed(3)} vs ${calm.sd.toFixed(3)}`);
});

test('surface: with the pack missing the town still draws its own snow, and says what failed', async () => {
  const { d, stats } = await frame({ kit: '/no-such-pack/' });
  ok(stats.kit.failed > 0, `${stats.kit.failed} failed`);
  eq(stats.materials.ground, 'drawn', 'drawn snow');
  ok(spread(d).mean > 0.3, `the frame is lit: ${spread(d).mean.toFixed(3)}`);
});

test('surface: closing the town while the kit loads is safe', async () => {
  const g = gl();
  const t = createTown(THREE, g.renderer, { kit: KIT });
  t.dispose();
  await t.ready;
  eq(t.stats.materials.ground, 'drawn', 'never upgraded after closing');
  g.done();
});
