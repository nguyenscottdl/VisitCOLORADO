import { test, ok, eq } from './run.js';
import { createSnowpack, softness, settle, PACK, covered } from '../../src/world/snowpack.js';
import { createTown } from '../../src/world/town.js';
import { loadLand } from '../../src/world/land.js';
import { planForest } from '../../src/world/forest.js';
import { WEATHERS } from '../../src/world/weather.js';

const THREE = await import('three');
const W = 240;
const H = 150;
let landP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));
const calm = { ...WEATHERS.find((w) => w.name === 'calm'), gust: 0.5, dir: 0, snow: 0, wind: 0 };
// a walk north along z from (x, z0): n steps, feet 0.2 m apart, each leg dragged from its last print
const walk = (press, x, z0, n = 9, drag = null) => {
  for (let k = 0; k < n; k++) {
    const [px, pz, side] = [x + (k % 2 ? 0.1 : -0.1), z0 - k * 0.55, k % 2 ? 1 : -1];
    if (drag && k > 1) for (let q = 1; q <= 20; q++) drag(side, px, pz + 1.1 * (1 - q / 20), 0.45);
    press(px, pz, 0, side);
  }
};

test('snow: steps plough a trench with berms', () => {
  const p = createSnowpack();
  walk(p.press, 0, 0, 9, p.tread);
  const [d] = p.at(0.1, -2.75);
  const b = Math.max(...Array.from({ length: 12 }, (_, k) => p.at(0.24, -2 - k * 0.05)[1]));
  const far = p.at(1.5, -2.2);
  ok(d > 0.2, `trench ${d.toFixed(3)} m`);
  ok(b > 0.03, `berm ${b.toFixed(3)} m`);
  ok(far[0] === 0 && far[1] === 0, `untouched ${far}`);
});

// litres dug and litres heaped over a patch
function volumes(p, x0, x1, z0, z1, e = 0.05) {
  const v = [0, 0];
  for (let x = x0; x < x1; x += e) for (let z = z0; z < z1; z += e) p.at(x, z).forEach((h, i) => (v[i] += h * e * e * 1000));
  return v;
}

test('snow: a foot presses its boot, longer than wide, the way it points, deeper under the lugs', () => {
  const p = createSnowpack();
  const deepest = (d) => Math.max(...d);
  for (const [x, yaw] of [[-3, 0], [3, Math.PI / 2]]) {
    p.press(x, 0, yaw, 1);
    const [ux, uz] = [-Math.sin(yaw), -Math.cos(yaw)];
    const reach = (vx, vz) => {
      let d = 0;
      while (p.at(x + vx * d, vz * d)[0] > 0.4 * PACK.deep) d += 0.004;
      return d;
    };
    const long = reach(ux, uz) + reach(-ux, -uz);
    const wide = reach(uz, -ux) + reach(-uz, ux);
    ok(long > 0.22 && long < 0.33, `${(100 * long).toFixed(0)} cm long`);
    ok(wide > 0.08 && wide < 0.17, `${(100 * wide).toFixed(0)} cm wide`);
    const row = (a) => deepest(Array.from({ length: 9 }, (_, k) => p.at(x + ux * a + uz * (k - 4) * 0.012, uz * a - ux * (k - 4) * 0.012)[0]));
    ok(row(0.095) > 1.05 * row(-0.02), `toe ${row(0.095).toFixed(3)}, arch ${row(-0.02).toFixed(3)}`);
  }
});

test('snow: the swinging leg only ploughs a shallow furrow between prints', () => {
  const p = createSnowpack();
  p.press(0, 0, 0, 1);
  for (let k = 1; k <= 24; k++) p.tread(1, 0, -0.05 * k, 0.45);
  p.press(0, -1.2, 0, 1);
  const mid = p.at(0, -0.6)[0];
  ok(mid > 0.05 && mid < 0.6 * PACK.deep, `furrow ${mid.toFixed(3)} m`);
  ok(p.at(0, 0)[0] > 0.7 * PACK.deep && p.at(0, -1.2)[0] > 0.7 * PACK.deep, 'deepest where it stands');
});

test('snow: what is scooped is pushed ahead and aside, not lost', () => {
  const p = createSnowpack();
  let [dug, up, ahead, behind] = [0, 0, 0, 0];
  for (let x = -8; x <= 8; x += 2) {
    p.tread(1, x, 0);
    for (let k = 1; k <= 16; k++) p.tread(1, x, -0.05 * k);
    const v = volumes(p, x - 0.8, x + 0.8, -1.7, 0.8);
    (dug += v[0]), (up += v[1]);
    ahead += volumes(p, x - 0.3, x + 0.3, -1.4, -0.95)[1];
    behind += volumes(p, x - 0.3, x + 0.3, 0.15, 0.6)[1];
    p.tread(1, 60, 60);
    p.follow(0, 0);
  }
  ok(up > 0.3 * dug && up < 1.1 * dug, `${dug.toFixed(1)} l dug, ${up.toFixed(1)} l heaped`);
  ok(ahead > 1.2 * behind, `${ahead.toFixed(2)} l ahead, ${behind.toFixed(2)} l behind`);
});

test('snow: a scoop follows the foot as it moves, a little each time', () => {
  const p = createSnowpack();
  p.press(0, 0, 0, 1);
  let [last] = volumes(p, -0.4, 0.4, -1, 0.4);
  for (let k = 1; k <= 20; k++) {
    p.tread(1, 0, -0.03 * k, 0.45);
    const [dug] = volumes(p, -0.4, 0.4, -1, 0.4);
    ok(dug >= last && dug - last < 4, `${(dug - last).toFixed(2)} l more`);
    last = dug;
  }
  ok(p.at(0, -0.6)[0] > 0.1 && p.at(0, -1)[0] === 0, 'dug to the foot and no further');
});

test('snow: the scoop is rough: no two stretches of its edge alike', () => {
  const p = createSnowpack();
  p.press(0, 0, 0, 1);
  const edge = [];
  for (let k = 1; k <= 40; k++) p.tread(1, 0, -0.05 * k);
  for (let z = -0.3; z > -1.7; z -= 0.0625) {
    let x = 0;
    while (p.at(x, z)[0] > 0.05) x += 0.01;
    edge.push(x);
  }
  const mean = edge.reduce((s, v) => s + v, 0) / edge.length;
  const sd = Math.sqrt(edge.reduce((s, v) => s + (v - mean) ** 2, 0) / edge.length);
  ok(sd > 0.008, `edge wanders ${(sd * 100).toFixed(1)} cm`);
});

test('snow: falling snow fills a trench, calm keeps it', () => {
  const p = createSnowpack();
  walk(p.press, 0, 0);
  const d0 = p.at(0.1, -2.75)[0];
  p.fill(0.05 * 60);
  const calmLeft = p.at(0.1, -2.75)[0];
  p.fill(60);
  const whiteLeft = p.at(0.1, -2.75)[0];
  ok(calmLeft > 0.8 * d0, `calm ${calmLeft.toFixed(3)} of ${d0.toFixed(3)}`);
  ok(whiteLeft < 0.3 * d0, `whiteout ${whiteLeft.toFixed(3)} of ${d0.toFixed(3)}`);
});

test('snow: marks fill slowly even in calm, until none can be seen; sooner in wind and snow', () => {
  const left = (weather, sec) => {
    const p = createSnowpack();
    walk(p.press, 0, 0);
    const d0 = p.at(0.1, -2.75)[0];
    for (let s = 0; s < sec; s++) p.fill(covered(weather, 1));
    return p.at(0.1, -2.75)[0] / d0;
  };
  const calm = { snow: 0.05, wind: 1 };
  ok(left(calm, 30) > 0.6, `half a minute on ${left(calm, 30).toFixed(2)}`);
  ok(left(calm, 360) < 0.04, `six minutes on ${left(calm, 360).toFixed(3)}`);
  ok(left({ snow: 0.9, wind: 12 }, 90) < 0.04, 'in a storm');
});

test('snow: it knows which ground is trodden', () => {
  const p = createSnowpack({ soft: () => 1 });
  p.follow(0, 0);
  const none = p.trodden(-12, 12, -12, 12);
  for (let z = 0; z >= -3; z -= 0.1) p.tread(1, 2, z);
  const at = [p.trodden(1.5, 2.5, -2, -1), p.trodden(-8, -4, -2, -1), p.trodden(1, 3, 3, 6)];
  p.fill(1e5);
  const buried = p.trodden(-12, 12, -12, 12);
  for (let z = 0; z >= -3; z -= 0.1) p.tread(1, 2, z);
  p.follow(200, 0);
  eq([none, ...at, buried, p.trodden(188, 212, -12, 12)].join(), 'false,true,false,false,false,false');
});

test('snow: the field follows the walker, forgets far trails', () => {
  const p = createSnowpack();
  walk(p.press, 0, 0, 3);
  p.press(10, 0, 0, 1);
  ok(p.at(0.1, -0.55)[0] > 0.1, 'kept 10 m back');
  p.press(60, 0, 0, 1);
  ok(p.at(0.1, -0.55)[0] === 0, 'gone 60 m back');
  ok(p.at(60, 0)[0] > 0.1, 'new step pressed');
});

test('snow: deep off the ways, packed on roads and places, thin on ice', async () => {
  const land = await theLand();
  const soft = softness(land);
  const road = land.roads[0].points[Math.floor(land.roads[0].points.length / 2)];
  ok(soft(road[0], road[1]) < 0.4, `road ${soft(road[0], road[1])}`);
  ok(soft(-70, 150) < 0.4, `camp ${soft(-70, 150)}`);
  ok(soft(land.lake.x, land.lake.z) < 0.15, `ice ${soft(land.lake.x, land.lake.z)}`);
  ok(soft(300, 300) === 1 || soft(-400, 200) === 1, 'open snow');
});

// an open, level spot of deep snow with no tree within 8 m
async function openSpot() {
  const land = await theLand();
  const { HOMES } = await import('../../src/world/homes.js');
  const { SITES } = await import('../../src/world/sites.js');
  const free = (x, z) => ![...HOMES, ...SITES].some((h) => Math.hypot(h.x - x, h.z - z) < (h.r ?? 40) + 16);
  const soft = softness(land);
  const plan = planForest(land);
  for (let r = 60; r < 600; r += 12)
    for (let a = 0; a < 6.28; a += 0.3) {
      const x = Math.round(r * Math.cos(a));
      const z = Math.round(r * Math.sin(a));
      if (free(x, z) && soft(x, z) === 1 && land.slope(x, z) < 0.08 && !plan.near(x, z, 8).length && land.mask(x, z)[3] > 0.8) return { land, x, z, soft };
    }
  throw new Error('no open spot');
}
// mean luminance of the frame's columns c0..c1 over its middle rows
const band = (d, c0, c1) => {
  let s = 0;
  let n = 0;
  for (let y = 40; y < 110; y++)
    for (let x = c0; x < c1; x++) (s += (0.2126 * d[(y * W + x) * 4] + 0.7152 * d[(y * W + x) * 4 + 1] + 0.0722 * d[(y * W + x) * 4 + 2]) / 255), n++;
  return s / n;
};
function pixels(canvas) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(canvas, 0, 0);
  return g.getImageData(0, 0, W, H).data;
}

test('snow: on the land a trail shows as a trench, darker than the snow beside', async () => {
  const { land, x, z } = await openSpot();
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  const town = createTown(THREE, renderer, { land });
  town.setSize(W, H);
  const view = { pos: [x, land.height(x, z) + 6, z], yaw: 0, pitch: -Math.PI / 2 + 0.01, t: 0, still: true, weather: calm };
  const gap = (d) => (band(d, 60, 80) + band(d, 160, 180)) / 2 - band(d, 116, 124);
  town.render(view);
  const before = gap(pixels(canvas));
  walk(town.print, x, z + 3, 12, (side, px, pz) => town.wade({ side, x: px, z: pz, yaw: 0, lift: 0.4 }, 1.4));
  town.render(view);
  const after = gap(pixels(canvas));
  town.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  ok(after - before > 0.04, `trench darker by ${(after - before).toFixed(3)}`);
});

test('snow: where the road is bare nothing is dug or heaped, and what lies beside it is only moved', () => {
  const p = createSnowpack({ soft: () => 0.25, bare: (x) => (x < 0 ? 1 : 0) });
  for (const x of [-1, 0.02]) walk(p.press, x, 0, 9, p.tread);
  const [dug, heaped] = volumes(p, -1.8, -0.5, -5, 0.4);
  ok(dug === 0 && heaped === 0, `bare asphalt: ${dug} l dug, ${heaped} l heaped`);
  ok(volumes(p, -0.4, -0.02, -5, 0.4)[0] === 0, 'none dug across its edge');
  ok(volumes(p, 0.02, 0.6, -5, 0.4)[0] > 1, 'the snow beside it is');
});

test('snow: walking the road never marks its asphalt; the snow on it is swept aside', async () => {
  const land = await theLand();
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  const road = land.roads.find((r) => r.to === 'gate').points;
  const light = (d, i) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
  const seen = (snow) => {
    const town = createTown(THREE, renderer, { land });
    town.setSize(W, H);
    const view = (x, z) => ({ pos: [x, land.height(x, z) + 6, z], yaw: 0, pitch: -Math.PI / 2 + 0.01, t: 0, still: true, weather: { ...calm, snow } });
    town.render(view(...road[14]));
    // the barest stretch, or the whitest
    const tarred = ([a, b]) => Array.from({ length: 81 }, (_, i) => town.underfoot(a - 2 + 0.5 * (i % 9), b - 2 + 0.5 * Math.floor(i / 9)) === 'road').filter(Boolean).length;
    const [x, z] = road.slice(10, -10).map((q) => [q, tarred(q)]).sort((a, b) => (snow < 0.5 ? b[1] - a[1] : a[1] - b[1]))[0][0];
    town.render(view(x, z));
    const before = pixels(canvas);
    let sunk = 0;
    walk((px, pz, yaw, side) => (sunk = Math.max(sunk, land.height(px, pz) - town.print(px, pz, yaw, side).pos[1])), x, z + 3, 12, (side, px, pz) => town.wade({ side, x: px, z: pz, yaw: 0, lift: 0.4 }, 1.4));
    town.render(view(x, z));
    const after = pixels(canvas);
    town.dispose();
    return { before, after, sunk };
  };
  const bare = seen(0);
  let [tar, marked] = [0, 0];
  for (let i = 0; i < bare.before.length; i += 4) if (light(bare.before, i) < 0.26) (tar++, Math.abs(light(bare.after, i) - light(bare.before, i)) > 0.02 && marked++);
  const white = seen(1);
  let swept = 0;
  for (let i = 0; i < white.before.length; i += 4) if (light(white.before, i) - light(white.after, i) > 0.12) swept++;
  renderer.dispose();
  renderer.forceContextLoss();
  ok(tar > 4000 && marked < 0.004 * tar, `${marked} of ${tar} asphalt pixels marked`);
  ok(swept > 250, `${swept} pixels swept clear`);
  ok(bare.sunk === 0 && white.sunk === 0, `boots sank ${bare.sunk}, ${white.sunk}`);
});

test('snow: the eye sinks in deep snow, not on a road; steps kick up powder that settles', async () => {
  const { land, x, z } = await openSpot();
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas });
  renderer.setSize(W, H, false);
  const town = createTown(THREE, renderer, { land });
  const at = (px, pz, t, still = true) => town.render({ pos: [px, land.height(px, pz) + 1.1, pz], yaw: 0, pitch: 0, t, still, weather: calm });
  at(x, z, 0);
  const deep = town.stats.sink;
  const road = land.roads[0].points[Math.floor(land.roads[0].points.length / 2)];
  at(road[0], road[1], 0);
  const packed = town.stats.sink;
  at(x, z, 0);
  town.print(x, z, 0, 1);
  at(x, z, 16, false);
  at(x, z, 120, false);
  const puff = town.stats.powder;
  for (let t = 136; t < 2500; t += 100) at(x, z, t, false);
  const settled = town.stats.powder;
  town.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  ok(Math.abs(deep - PACK.sink) < 0.02, `deep ${deep}`);
  ok(packed < 0.08, `road ${packed}`);
  ok(puff > 0, `${puff} grains up`);
  ok(settled === 0, `${settled} grains still up`);
});

test('snow: snowfall builds fresh cover, calm air lets it settle', () => {
  const run = (c, snow, s) => {
    for (let i = 0; i < s * 10; i++) c = settle(c, snow, 0.1);
    return c;
  };
  ok(run(0, 0.85, 120) > 0.7 && run(0, 0.85, 60) < 0.5, `two minutes of storm: ${run(0, 0.85, 120)}`);
  const fall = run(0, 0.55, 120);
  ok(fall > 0.25 && fall < 0.5, `two minutes of snowfall: ${fall}`);
  const calm = run(1, 0.15, 300);
  ok(calm > 0.35 && calm < 0.6, `five calm minutes: ${calm}`);
  ok(run(1, 0.25, 60) < 1, 'clearing settles too');
  eq(run(1, 1, 60), 1);
  eq(run(0, 0, 60), 0);
});

test('snow: the town keeps its cover, starting from the sky it lands in', async () => {
  const { land, x, z } = await openSpot();
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas });
  renderer.setSize(W, H, false);
  const town = createTown(THREE, renderer, { land });
  const storm = { ...calm, snow: 0.85 };
  const at = (t, weather) => town.render({ pos: [x, land.height(x, z) + 1.1, z], yaw: 0, pitch: 0, t, still: false, weather });
  at(0, storm);
  const first = town.stats.cover;
  for (let t = 100; t <= 5000; t += 100) at(t, storm);
  const after = town.stats.cover;
  town.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  ok(Math.abs(first - (0.85 - 0.3) / 0.6) < 1e-6, `lands at ${first}`);
  ok(after > first + 0.03, `a storm builds it: ${first} → ${after}`);
});

test('snow: boots neither dig nor heap any on a path of planks', async () => {
  const { treads, trodden } = await import('../../src/world/bulk.js');
  const { pack: packed } = await import('../../src/world/make.js');
  const { createForge } = await import('../../src/world/forge.js');
  const tiny = await import('../../src/world/tiny.js');
  // planks a metre and a half wide across the way
  const f = createForge(tiny, 3, { dry: true });
  for (let i = 0; i < 12; i++) f.block('wood', [i * 0.2, 0.05, 0], [0.19, 0.06, 1.5], [0, 0, 0], { bevel: 0.004 });
  const on = trodden([treads(packed(f).parts, new tiny.Matrix4().elements, () => 0)]);
  eq(on(1, 0), 'wood', 'on them');
  eq(on(1, 1.2), null, 'beside them');
  const pack = createSnowpack({ bare: (x, z) => (on(x, z) ? 1 : 0) });
  for (let z = -1.6; z <= 1.6; z += 0.04) pack.tread(1, 1, z);
  let most = 0;
  for (let x = 0.3; x < 1.9; x += 0.05) for (let z = -0.6; z <= 0.6; z += 0.05) most = Math.max(most, ...pack.at(x, z));
  ok(most < 0.004, `${(100 * most).toFixed(1)} cm on the planks`);
  ok(pack.at(1, 1.2)[0] > 0.1, 'and a trench beside them');
});
