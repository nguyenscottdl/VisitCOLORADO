import { test, ok, eq } from './run.js';
import { WEATHERS } from '../../src/world/weather.js';
import { SITES, siteToWorld } from '../../src/world/sites.js';
import { loadLand } from '../../src/world/land.js';
const THREE = await import('three');
const { createTown } = await import('../../src/world/town.js');

const [W, H] = [320, 200];
const night = { ...WEATHERS[0], snow: 0, wind: 0, gust: 0, dir: 0 };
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
// flame-coloured pixels and the mean brightness of the snow, looking at (x, z) from d metres to its south
async function glow(x, z, d = 6) {
  const { land, town, canvas } = await theTown();
  for (const t of [0, 400, 800, 1200]) town.render({ pos: [x, land.height(x, z + d) + 1.6, z + d], yaw: 0, pitch: -0.2, t, weather: night, time: 0 });
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(canvas, 0, 0);
  const p = g.getImageData(0, 0, W, H).data;
  let [fire, sum] = [0, 0];
  for (let i = 0; i < W * H * 4; i += 4) {
    // flames only where the fire stands, not the street lamps beside it
    if (Math.abs(((i / 4) % W) / W - 0.5) < 0.12 && p[i] > 190 && p[i] > 1.6 * p[i + 2]) fire++;
    sum += p[i];
  }
  return { fire, light: sum / (W * H) };
}
// open level ground
const CLEAR = [6, 14];

test('fires: only the wreck and the row’s bonfire burn when you come; every hearth is out, three pits wait', async () => {
  const { town } = await theTown();
  const wild = town.hearths.filter((h) => h.wild);
  const at = (id) => wild.filter((h) => Math.hypot(h.x - SITES.find((s) => s.id === id).x, h.z - SITES.find((s) => s.id === id).z) < 26).length;
  ok(wild.length === 2 && at('crash') === 1 && at('row') === 1, `${wild.length} burning`);
  ok(town.stats.places.fires >= town.hearths.length + 6, 'and small ones round it');
  const fixed = town.hearths.filter((h) => !h.pit && !h.wild);
  ok(fixed.length >= 4 && fixed.every((h) => h.out), `${fixed.length} hearths`);
  eq(town.hearths.filter((h) => h.pit).length, 3);
  eq(town.stats.places.smokes, 0, 'chimneys that smoke');
  const [x, z] = siteToWorld(SITES.find((s) => s.id === 'camp'), 0.2, 1.6);
  ok(fixed.some((h) => Math.hypot(h.x - x, h.z - z) < 0.1), 'the camp’s stands where it is drawn');
  ok(town.wood.length >= 3, `${town.wood.length} stacks of firewood`);
});

test('fires: a campfire is small: stones under knee width round, flames knee high', async () => {
  const { createForge } = await import('../../src/world/forge.js');
  const { campfire } = await import('../../src/world/relics.js');
  const f = createForge(THREE, 5);
  campfire(f, 0, 0);
  const box = new THREE.Box3();
  for (const { geometry: g } of f.build()) (g.computeBoundingBox(), box.union(g.boundingBox));
  const s = box.getSize(new THREE.Vector3());
  ok(s.x < 1.25 && s.z < 1.25, `${s.x.toFixed(2)} by ${s.z.toFixed(2)} m`);
  ok(s.y < 0.6, `${s.y.toFixed(2)} m high`);
  ok(f.marks.find((m) => m.name === 'fire').size <= 0.55, 'and small flames');
});

test('fires: one built on open snow stands there lit, sinks to nothing, and lights again', async () => {
  const { town } = await theTown();
  const i = town.hearths.findIndex((h) => h.pit);
  const none = await glow(...CLEAR);
  town.fire(i, 1, CLEAR);
  const lit = await glow(...CLEAR);
  town.fire(i, 0.3);
  const low = await glow(...CLEAR);
  town.fire(i, 0);
  const out = await glow(...CLEAR);
  town.fire(i, 1);
  const again = await glow(...CLEAR);
  ok(lit.fire > none.fire + 60, `${none.fire}, then ${lit.fire}`);
  ok(low.fire < 0.6 * lit.fire && low.fire > 2, `low ${low.fire}`);
  ok(out.fire < none.fire + 4, `out ${out.fire}`);
  ok(again.fire > 0.7 * lit.fire, `again ${again.fire}`);
  ok(lit.light > none.light + 4 && out.light < none.light + 2, `snow ${none.light.toFixed(1)}, ${lit.light.toFixed(1)}, ${out.light.toFixed(1)}`);
});

test('fires: you walk round one, not through it', async () => {
  const { town } = await theTown();
  const i = town.hearths.findIndex((h) => h.pit);
  town.fire(i, 1, CLEAR);
  ok(town.trunks.near(...CLEAR, 0.3).some((q) => q.r > 0.5), 'solid');
  eq(town.trunks.near(CLEAR[0] + 3, CLEAR[1], 0.3).filter((q) => q.hearth).length, 0);
});

test('fires: no snow lies on a fire, and round a burning one it melts', async () => {
  const { premake, things } = await import('../../src/world/make.js');
  const land = await loadLand('/Assets/World/land/');
  const made = await premake(land);
  const bad = [];
  things(land).forEach(({ it }, i) => {
    if (it.pit) return;
    for (const m of made.things[i].marks.filter((q) => q.name === 'fire'))
      for (const p of made.things[i].parts.filter((q) => q.kind === 'blanket'))
        for (let k = 0; k < p.deep.length; k++) if (p.deep[k] > 0.02 && Math.hypot(p.position[k * 3] - m.at[12], p.position[k * 3 + 2] - m.at[14]) < 0.6 && Math.abs(p.position[k * 3 + 1] - m.at[13]) < 1) bad.push(it.id);
  });
  ok(!bad.length, `snow on the fires of ${[...new Set(bad)]}`);
  const { town } = await theTown();
  const i = town.hearths.findIndex((h) => h.pit);
  town.fire(i, 1, CLEAR);
  town.melt(600);
  ok(town.thaw(CLEAR[0], CLEAR[1]) > 0.9 && town.thaw(CLEAR[0] + 6, CLEAR[1]) === 0, 'bare ground by it, snow further off');
  town.fire(i, 0);
  town.melt(3600);
  ok(town.thaw(CLEAR[0], CLEAR[1]) < 0.05, 'the snow comes back');
});
