import { test, ok, eq, near } from './run.js';
import { kitFiles, loadKit } from '../../src/world/kit.js';

const THREE = await import('three');
const BASE = '/Assets/World/';

// a renderer on its own canvas
function gl() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.setSize(64, 64, false);
  return { renderer, done: () => (renderer.dispose(), renderer.forceContextLoss()) };
}

test('kit: every file the kit needs is in Assets/World', async () => {
  const files = kitFiles();
  ok(files.length >= 8 * 3 + 9 + 1, `${files.length} files`);
  const missing = [];
  for (const f of files) {
    const r = await fetch(BASE + f);
    if (!r.ok) missing.push(f);
    await r.body?.cancel();
  }
  eq(missing.join(), '', 'missing');
});

test('kit: the snow comes at 2048 px with its normal and ARM maps, models are real meshes at their real size, and there is a sky light', async () => {
  const g = gl();
  const kit = await loadKit(THREE, g.renderer, { base: BASE });
  try {
    eq(kit.failed.join(), '', 'nothing failed');
    const snow = kit.tex('snow_02');
    eq(snow.map.image.width, 2048, 'snow map width');
    eq(snow.map.colorSpace, THREE.SRGBColorSpace, 'colour map is sRGB');
    eq(snow.normalMap.colorSpace, THREE.NoColorSpace, 'normal map is data');
    ok(snow.arm.isTexture, 'ARM map');
    eq(snow.map.wrapS, THREE.RepeatWrapping, 'tiles');
    eq(kit.tex('concrete_layers_02').map.image.width, 1024, 'walls at 1k');
    const barrel = kit.model('barrel_03');
    let meshes = 0;
    barrel.traverse((o) => o.isMesh && meshes++);
    ok(meshes >= 1, `${meshes} meshes`);
    ok(kit.model('barrel_03') !== barrel, 'each call gives its own copy');
    const box = new THREE.Box3().setFromObject(barrel);
    near(box.max.y - box.min.y, 0.93, 0.05, 'a barrel is 93 cm tall');
    ok(kit.env?.isTexture, 'a sky light for the materials');
    eq(kit.loaded, kitFiles().length, 'all files loaded');
  } finally {
    kit.dispose();
    g.done();
  }
});

test('kit: a second load reuses what the first one fetched', async () => {
  const g = gl();
  const a = await loadKit(THREE, g.renderer, { base: BASE });
  const t0 = performance.now();
  const b = await loadKit(THREE, g.renderer, { base: BASE });
  const ms = performance.now() - t0;
  ok(a.tex('snow_02').map.image === b.tex('snow_02').map.image, 'same image');
  ok(ms < 400, `second load ${ms.toFixed(0)} ms`);
  a.dispose();
  b.dispose();
  g.done();
});

test('kit: phones load fewer, lighter models', async () => {
  const g = gl();
  const kit = await loadKit(THREE, g.renderer, { base: BASE, small: true });
  ok(kit.model('barrel_03'), 'the barrel');
  eq(kit.model('mounted_fluorescent_lights'), null, 'no heavy lights');
  ok(kitFiles({ small: true }).length < kitFiles().length, 'fewer files');
  kit.dispose();
  g.done();
});

test('kit: with the pack missing it resolves with every file failed, and never throws', async () => {
  const g = gl();
  const kit = await loadKit(THREE, g.renderer, { base: '/no-such-pack/' });
  eq(kit.failed.length, kitFiles().length, 'all failed');
  eq(kit.tex('snow_02'), null, 'no snow');
  eq(kit.model('barrel_03'), null, 'no barrel');
  eq(kit.env, null, 'no sky light');
  kit.dispose();
  g.done();
});
