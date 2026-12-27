import { test, ok, eq } from './run.js';
import { planTown, createTown, meshHeight } from '../../src/world/town.js';
import { WEATHERS } from '../../src/world/weather.js';
import { skyAt, BODY_R } from '../../src/world/sky.js';
import { groundHeight } from '../../src/world/walk.js';
const townCamera = () => ({ pos: [0, 1.1, 0], pitch: -0.04 });
import { createClouds } from '../../src/world/clouds.js';
import { loadLand } from '../../src/world/land.js';
import { SITES, siteToWorld } from '../../src/world/sites.js';
import { planForest } from '../../src/world/forest.js';
import { townView, screenOf } from './view.js';
import { grassField } from '../../src/world/grass.js';
import { LENS, lensAt } from '../../src/world/lens.js';
import { DOORS } from '../../src/world/rooms.js';

const THREE = await import('three');
const W = 240;
const H = 150;
let landP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));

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
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
// one town frame at the surface
function shot(t, { still = false, small = false, land = null } = {}) {
  const g = gl();
  const town = createTown(THREE, g.renderer, { small, land });
  town.setSize(W, H);
  town.render({ ...townCamera(1), t, still });
  const d = pixels(g.canvas);
  const snow = town.stats.snow;
  town.dispose();
  g.done();
  return { d, snow };
}

test('town: the plan is the same for the same seed and different for another', () => {
  eq(JSON.stringify(planTown(3050)), JSON.stringify(planTown(3050)));
  ok(JSON.stringify(planTown(3050)) !== JSON.stringify(planTown(7)), 'another seed, another town');
});

test('town: no box blocks or rubble any more; the five places keep their walls', () => {
  const plan = planTown(3050);
  eq(plan.blocks.length, 0, 'blocks');
  eq(plan.rubble.length, 0, 'rubble');
  ok(plan.solids.length >= 5, `${plan.solids.length} walls from the places`);
});

test('town: the crater rim is far ahead and spans the view', () => {
  const { ridge } = planTown(3050);
  for (const p of ridge) ok(p.z < -700, `ridge point at z ${p.z}`);
  const xs = ridge.map((p) => p.x);
  ok(Math.min(...xs) <= -1200 && Math.max(...xs) >= 1200, `spans ${Math.min(...xs)}…${Math.max(...xs)}`);
});

// mean luminance and red and blue totals of a frame
function tone(d) {
  let L = 0;
  let r = 0;
  let b = 0;
  for (let i = 0; i < W * H; i++) {
    L += lum(d, i * 4);
    r += d[i * 4];
    b += d[i * 4 + 2];
  }
  return { L: L / (W * H), r, b };
}

test('town: the flat fallback is cold and grey', () => {
  const { L, r, b } = tone(shot(0).d);
  ok(L >= 0.25 && L <= 0.85, `mean luminance ${L.toFixed(3)}`);
  ok(b >= r, `blue ${b} vs red ${r}`);
});

test('town: on the land the landing frame is not empty: mountains darker than the sky above the horizon', async () => {
  const g = gl();
  const town = createTown(THREE, g.renderer, { land: await theLand() });
  town.setSize(W, H);
  town.render({ ...townCamera(1), t: 0, still: true });
  const d = pixels(g.canvas);
  const s = town.stats.sky;
  town.dispose();
  g.done();
  const { L } = tone(d);
  ok(L >= 0.25 && L <= 0.9, `mean luminance ${L.toFixed(3)}`);
  const skyL = (0.2126 * ((s >> 16) & 255) + 0.7152 * ((s >> 8) & 255) + 0.0722 * (s & 255)) / 255;
  let rock = 0;
  for (let y = 0; y < Math.floor(H * 0.5); y++) for (let x = 0; x < W; x++) if (lum(d, (y * W + x) * 4) < skyL - 0.12) rock++;
  ok(rock > W * 8, `mountain pixels above the horizon: ${rock}`);
});

test('town: snow falls between frames, and stands still when still', () => {
  const a = shot(0);
  const b = shot(400);
  ok(!same(a.d, b.d), 'frames 400 ms apart differ');
  ok(same(shot(0, { still: true }).d, shot(400, { still: true }).d), 'still frames match');
  ok(a.snow > 0, `${a.snow} flakes in calm air`);
  eq(shot(0, { small: true }).snow * 2, a.snow, 'a small screen draws half the flakes');
});

// the cloud layer drawn over a black frame
function overBlack(opts) {
  const g = gl();
  g.renderer.setClearColor(0x000000, 1);
  g.renderer.clear();
  const clouds = createClouds(THREE, g.renderer);
  clouds.render({ cloud: 0, white: 0, heat: 0, t: 0, ...opts });
  const d = pixels(g.canvas);
  clouds.dispose();
  g.done();
  return d;
}
// mean of (red − blue) over rows y0..y1 of a frame
function warmth(d, y0, y1) {
  let s = 0;
  for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) s += (d[(y * W + x) * 4] - d[(y * W + x) * 4 + 2]) / 255;
  return s / ((y1 - y0) * W);
}

test('clouds: white 1 covers the frame', () => {
  const d = overBlack({ white: 1 });
  let L = 0;
  for (let i = 0; i < W * H; i++) L += lum(d, i * 4);
  ok(L / (W * H) > 0.85, `mean luminance ${(L / (W * H)).toFixed(3)}`);
});

test('clouds: all zero leaves the frame alone', () => {
  const d = overBlack({});
  let most = 0;
  for (let i = 0; i < W * H; i++) most = Math.max(most, d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  ok(most <= 2, `brightest channel ${most}`);
});

test('clouds: heat warms the lower edge', () => {
  const d = overBlack({ heat: 1 });
  const low = warmth(d, H - 12, H);
  const high = warmth(d, 0, 12);
  ok(low > 0.05, `bottom red − blue ${low.toFixed(3)}`);
  ok(high <= 0.01, `top red − blue ${high.toFixed(3)}`);
});

test('clouds: streaks move with time', () => {
  ok(!same(overBlack({ cloud: 0.8, t: 0 }), overBlack({ cloud: 0.8, t: 300 })), 'frames 300 ms apart differ');
});

const sky = (name, more = {}) => ({ ...WEATHERS.find((w) => w.name === name), gust: 0.5, dir: 0, ...more });
// one still town frame from the landing spot with yaw and weather, plus the town's stats
function look({ yaw = 0, weather = sky('calm'), pos = townCamera(1).pos, pitch = townCamera(1).pitch, land = null, lay = null } = {}) {
  const g = gl();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  if (lay !== null) town.lay(lay);
  town.render({ pos, pitch, yaw, t: 0, still: true, weather });
  const d = pixels(g.canvas);
  const stats = { ...town.stats };
  town.dispose();
  g.done();
  return { d, stats };
}
// mean and spread of a frame's luminance
function spread(d) {
  let s = 0;
  let s2 = 0;
  const n = W * H;
  for (let i = 0; i < n; i++) {
    const l = lum(d, i * 4);
    s += l;
    s2 += l * l;
  }
  const m = s / n;
  return { mean: m, sd: Math.sqrt(Math.max(0, s2 / n - m * m)) };
}

test('town: turning shows another side', () => {
  const a = look().d;
  const b = look({ yaw: Math.PI / 2 }).d;
  let diff = 0;
  for (let i = 0; i < a.length; i += 4) diff += Math.abs(a[i] - b[i]);
  ok(diff / (W * H) > 6, `mean difference ${(diff / (W * H)).toFixed(2)}`);
});

test('town: a whiteout is brighter and flatter than calm air', () => {
  const calm = spread(look().d);
  const white = spread(look({ weather: sky('whiteout') }).d);
  ok(white.mean > calm.mean + 0.05, `mean ${white.mean.toFixed(3)} vs ${calm.mean.toFixed(3)}`);
  ok(white.sd < 0.6 * calm.sd, `spread ${white.sd.toFixed(3)} vs ${calm.sd.toFixed(3)}`);
});

test('town: the weather sets the sky, the light and the crater rim', () => {
  const calm = look().stats;
  const storm = look({ weather: sky('storm') }).stats;
  const white = look({ weather: sky('whiteout') }).stats;
  const L = (hex) => ((hex >> 16) & 255) + ((hex >> 8) & 255) + (hex & 255);
  ok(L(white.sky) > L(calm.sky), `whiteout sky ${white.sky.toString(16)} vs calm ${calm.sky.toString(16)}`);
  ok(storm.light < calm.light, `storm light ${storm.light} vs calm ${calm.light}`);
  eq(calm.rim, 1, 'the rim stands clear in calm air');
  ok(white.rim < 0.1, `rim in a whiteout ${white.rim}`);
  ok(storm.fog > calm.fog && white.fog > storm.fog, `fog density ${calm.fog} < ${storm.fog} < ${white.fog}`);
});

test('town: the ground under you is where the walker stands', () => {
  const g = gl();
  const town = createTown(THREE, g.renderer, {});
  const r = (() => {
    let a = 7;
    return () => ((a = (a * 16807) % 2147483647) / 2147483647);
  })();
  for (let i = 0; i < 24; i++) {
    const x = (r() - 0.5) * 1200;
    const z = -700 + r() * 1000;
    const y = town.probe(x, z);
    ok(Math.abs(y - groundHeight(x, z)) < 0.08, `at ${x.toFixed(1)}, ${z.toFixed(1)}: mesh ${y.toFixed(3)} vs ${groundHeight(x, z).toFixed(3)}`);
    ok(Math.abs(y - meshHeight(x, z)) < 0.002, `meshHeight at ${x.toFixed(1)}, ${z.toFixed(1)}: ${meshHeight(x, z).toFixed(4)} vs mesh ${y.toFixed(4)}`);
  }
  town.dispose();
  g.done();
});

test('town: the snow, the big near flakes and the blowing snow follow the weather', () => {
  const calm = look().stats;
  const white = look({ weather: sky('whiteout') }).stats;
  const dead = look({ weather: sky('calm', { wind: 0 }) }).stats;
  const storm = look({ weather: sky('storm') }).stats;
  ok(white.snow > 2 * calm.snow, `flakes ${white.snow} vs ${calm.snow}`);
  ok(white.near > calm.near, `near flakes ${white.near} vs ${calm.near}`);
  eq(dead.blow, 0, 'no blowing snow in a dead calm');
  ok(storm.blow > 0, `blowing snow in a storm: ${storm.blow}`);
  ok(white.snow <= 10000 && white.near <= 400 && white.blow <= 3000, 'within the pools');
});

test('town: the air the snow rides never jumps when the wind changes', () => {
  const g = gl();
  const town = createTown(THREE, g.renderer, {});
  town.setSize(W, H);
  const cam = townCamera(1);
  const a = sky('calm', { wind: 2, dir: 0, gust: 0.5 });
  const b = sky('storm', { wind: 20, dir: Math.PI / 2, gust: 1 });
  let prev = null;
  let worst = 0;
  for (let i = 0; i < 40; i++) {
    town.render({ ...cam, t: i * 16, weather: i < 20 ? a : b });
    const air = town.stats.air;
    if (prev) worst = Math.max(worst, Math.hypot(air[0] - prev[0], air[1] - prev[1]));
    prev = [...air];
  }
  const last = town.stats.air;
  town.dispose();
  g.done();
  ok(worst <= 20 * 1.4 * 0.016 + 1e-6, `largest step ${worst.toFixed(4)} m`);
  ok(last[0] < -2, `an east wind blows the air west: x ${last[0].toFixed(2)}`);
});

test('town: snow glints near your feet, and each glint goes out as you step closer', () => {
  const clearSky = sky('clearing', { snow: 0, wind: 0 });
  const sunward = Math.atan2(0.4, 0.3);
  const band = Math.floor(H * 0.6);
  const glints = (d) => {
    const set = new Set();
    for (let y = band; y < H; y++) for (let x = 0; x < W; x++) if (lum(d, (y * W + x) * 4) > 0.85) set.add(y * W + x);
    return set;
  };
  const camAt = (p, yaw) => {
    return townView(THREE, p, yaw, -0.6, W / H);
  };
  // where on the ground pixel i of camera c looks
  const ray = new THREE.Raycaster();
  const groundUnder = (i, c) => {
    const [u, v0] = lensAt(((i % W) + 0.5) / W, 1 - (Math.floor(i / W) + 0.5) / H, W / H);
    ray.setFromCamera(new THREE.Vector2(2 * u - 1, 2 * v0 - 1), c);
    const o = ray.ray.origin;
    const v = ray.ray.direction;
    let lo = 0;
    let hi = 60;
    for (let k = 0; k < 50; k++) {
      const m = (lo + hi) / 2;
      if (o.y + v.y * m > groundHeight(o.x + v.x * m, o.z + v.z * m)) lo = m;
      else hi = m;
    }
    return new THREE.Vector3(o.x + v.x * lo, o.y + v.y * lo, o.z + v.z * lo);
  };
  let count = 0;
  let seen = 0;
  let kept = 0;
  for (const yaw of [sunward - 0.3, sunward, sunward + 0.3]) {
    const p0 = townCamera(1).pos;
    const p1 = [p0[0] - 0.3 * Math.sin(yaw), p0[1], p0[2] - 0.3 * Math.cos(yaw)];
    const a = glints(look({ yaw, pitch: -0.6, pos: p0, weather: clearSky }).d);
    const b = glints(look({ yaw, pitch: -0.6, pos: p1, weather: clearSky }).d);
    count += a.size;
    const ca = camAt(p0, yaw);
    const cb = camAt(p1, yaw);
    for (const i of a) {
      const [u, v] = screenOf(THREE, cb, groundUnder(i, ca).toArray());
      const x = Math.floor(u * W);
      const y = Math.floor((1 - v) * H);
      if (x < 1 || y <= band || x > W - 2 || y > H - 2) continue;
      seen++;
      let lit = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) lit ||= b.has((y + dy) * W + x + dx);
      if (lit) kept++;
    }
  }
  ok(count >= 6, `${count} sparkle pixels`);
  ok(seen >= 6, `${seen} glinting grains still in view a step later`);
  ok(kept / seen < 0.5, `${kept} of ${seen} grains still glint a step later: glints should follow the eye`);
  const dark = glints(look({ yaw: sunward, pitch: -0.6, weather: sky('whiteout', { snow: 0, wind: 0 }) }).d);
  ok(dark.size < count / 12, `no sun, few glints: ${dark.size} of ${count}`);
});

// mean luminance in a 5×5 window round where the ground point (x, z) lands from a camera at the landing spot looking down
const PRINT_AT = [0.3, -2.6];
const cleanAir = { snow: 0, wind: 0, gust: 0, fog: 0.62, light: 1, dir: 0 };
function under(town, g, t) {
  const pos = townCamera(1).pos;
  town.render({ pos, yaw: 0, pitch: -0.7, t, still: false, weather: cleanAir });
  const [u, v] = screenOf(THREE, townView(THREE, pos, 0, -0.7, W / H), [PRINT_AT[0], groundHeight(...PRINT_AT), PRINT_AT[1]]);
  const px = Math.round(u * W);
  const py = Math.round((1 - v) * H);
  const d = pixels(g.canvas);
  let s = 0;
  for (let y = py - 2; y <= py + 2; y++) for (let x = px - 2; x <= px + 2; x++) s += lum(d, (y * W + x) * 4);
  return s / 25;
}
// how much darker the ground is under a print made at the start, after `seconds` of weather w
function printAfter(seconds, w) {
  const g = gl();
  const town = createTown(THREE, g.renderer, {});
  town.setSize(W, H);
  const bare = under(town, g, 0);
  town.print(PRINT_AT[0], PRINT_AT[1], 0, 1);
  const fresh = bare - under(town, g, 16);
  let t = 16;
  for (; t < 16 + seconds * 1000; t += 100) town.render({ ...townCamera(1), t, still: false, weather: w });
  const left = bare - under(town, g, t + 16);
  town.dispose();
  g.done();
  return { fresh, left };
}

test('town: a footprint darkens the snow under it', () => {
  const { fresh } = printAfter(0, cleanAir);
  ok(fresh > 0.03, `a fresh print is ${fresh.toFixed(3)} darker`);
});

test('town: a minute of whiteout nearly fills a footprint; a minute of calm leaves it clear', () => {
  const white = printAfter(60, sky('whiteout'));
  const calm = printAfter(60, sky('calm'));
  ok(white.left < 0.25 * white.fresh, `after whiteout ${white.left.toFixed(3)} of ${white.fresh.toFixed(3)}`);
  ok(calm.left > 0.6 * calm.fresh, `after calm ${calm.left.toFixed(3)} of ${calm.fresh.toFixed(3)}`);
});

test('town: the 601st footprint takes the oldest one’s place', () => {
  const g = gl();
  const town = createTown(THREE, g.renderer, {});
  town.setSize(W, H);
  const bare = under(town, g, 0);
  town.print(PRINT_AT[0], PRINT_AT[1], 0, 1);
  for (let i = 0; i < 599; i++) town.print(40 + (i % 30), -40 - Math.floor(i / 30), 0, i % 2 ? 1 : -1);
  eq(town.stats.prints, 600);
  ok(bare - under(town, g, 16) > 0.03, 'with 600 prints the first is still there');
  town.print(40, -80, 0, 1);
  eq(town.stats.prints, 600, 'still 600 after the 601st');
  ok(Math.abs(bare - under(town, g, 32)) < 0.01, 'the first print is gone');
  town.dispose();
  g.done();
});

test('town: on the land the terrain is drawn, with no rim or cloud ceiling', async () => {
  const land = await theLand();
  const g = gl();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  town.render({ ...townCamera(1), t: 0, still: true });
  eq(town.stats.terrain?.chunks, 256, 'terrain chunks');
  eq(town.stats.rim, null, 'no crater rim');
  eq(town.stats.ceiling, false, 'no cloud ceiling');
  town.dispose();
  const flat = createTown(THREE, g.renderer, {});
  eq(flat.stats.terrain, null, 'without the land, the flat snow');
  eq(flat.stats.ceiling, true, 'and its cloud ceiling');
  flat.dispose();
  g.done();
});

test('town: underfoot is ice on the lake, metal by the lifts, boards in the lake house, and only snow is ploughed', async () => {
  const land = await theLand();
  const g = gl();
  const town = createTown(THREE, g.renderer, { land });
  const by = (id, x, z) => siteToWorld(SITES.find((s) => s.id === id), x, z);
  eq(town.underfoot(land.lake.x, land.lake.z), 'ice');
  eq(town.underfoot(...by('tarn', 0, 1)), 'wood');
  eq(town.underfoot(...by('stacks', 0, -13.8)), 'metal');
  const ward = DOORS.find((q) => q.inside === 'redline');
  eq(town.underfoot(ward.x, ward.z), 'stone', 'tiles in the laboratory');
  const view = { pos: [land.lake.x, land.height(land.lake.x, land.lake.z) + 1.1, land.lake.z], yaw: 0, pitch: 0, t: 0, still: true, weather: sky('calm') };
  town.render(view);
  for (let k = 0; k < 12; k++) town.wade({ side: 1, x: land.lake.x, z: land.lake.z - 0.1 * k, yaw: 0, lift: 0 }, 2);
  town.render({ ...view, t: 16, still: false });
  eq(town.stats.powder, 0, 'no snow thrown on the ice');
  town.dispose();
  g.done();
});

test('town: bare asphalt takes no prints, and is only where the road looks bare', async () => {
  const land = await theLand();
  const g = gl();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  town.lay(0.35);
  const main = land.roads.find((r) => r.to === 'gate').points;
  const seen = { road: [], packed: [] };
  // a wreck on the road hides it, and the snow banked against it
  const { createWalker } = await import('../../src/world/walk.js');
  const walker = createWalker({ land });
  for (let i = 20; i < main.length - 12; i += Math.ceil(main.length / 90)) {
    const [[x, z], [a, b]] = [main[i], main[i + 1]];
    const l = Math.hypot(a - x, b - z);
    const off = ((i * 0.37) % 1) * 5 - 2.5;
    const [px, pz] = [x + ((b - z) / l) * off, z - ((a - x) / l) * off];
    if (!walker.fits(px, pz, 1.8)) continue;
    town.render({ pos: [px, land.height(px, pz) + 1.4, pz], yaw: 0, pitch: -Math.PI / 2, t: 0, still: true, weather: sky('calm'), time: 0.5 });
    const d = pixels(g.canvas);
    let k = 0;
    for (let y = -3; y <= 3; y++) for (let q = -3; q <= 3; q++) k += lum(d, ((H / 2 + y) * W + W / 2 + q) * 4) / 49;
    seen[town.underfoot(px, pz)]?.push(k);
  }
  const mean = (l) => l.reduce((t, v) => t + v, 0) / l.length;
  ok(seen.road.length > 8 && seen.packed.length > 4, `${seen.road.length} bare, ${seen.packed.length} snowy`);
  const cut = (mean(seen.road) + mean(seen.packed)) / 2;
  ok(mean(seen.road) < 0.6 * mean(seen.packed), `bare ${mean(seen.road).toFixed(3)}, snowy ${mean(seen.packed).toFixed(3)}`);
  ok(seen.road.filter((v) => v > cut).length <= 0.12 * seen.road.length, `bare but bright: ${seen.road.filter((v) => v > cut).length} of ${seen.road.length}`);
  const [x, z] = main.slice(20, -12).find(([a, b]) => town.underfoot(a, b) === 'road');
  for (let k = 0; k < 12; k++) town.wade({ side: 1, x, z: z - 0.05 * k, yaw: 0, lift: 0 }, 2);
  town.print(x, z, 0, 1);
  eq(town.stats.prints, 0, 'prints');
  town.lay(1);
  eq(main.slice(20, -12).filter(([a, b]) => town.underfoot(a, b) === 'road').length, 0, 'bare under fresh snow');
  town.dispose();
  g.done();
});

test('town: snow off your boots lies on a floor as prints that melt away', async () => {
  const g = gl();
  const town = createTown(THREE, g.renderer, {});
  town.setSize(W, H);
  town.track({ x: 0, y: 0, z: 0, yaw: 0, side: 1 }, 1);
  town.track({ x: 0.2, y: 0, z: -0.8, yaw: 0, side: -1 }, 0.7);
  const look = (t) => town.render({ pos: [0, 1.1, 3], yaw: 0, pitch: -0.4, t, weather: sky('calm') });
  look(0);
  eq(town.stats.tracks, 2);
  for (let t = 100; t <= 90000; t += 100) if (t % 6000 < 200 || t > 89000) look(t);
  const early = town.stats.tracks;
  for (let k = 0; k < 1200; k++) look(90000 + 100 * k);
  ok(early > 0 && town.stats.tracks === 0, `${early} then ${town.stats.tracks}`);
  town.dispose();
  g.done();
});

test('town: on the land the ground under you is the land', async () => {
  const land = await theLand();
  const g = gl();
  const town = createTown(THREE, g.renderer, { land });
  town.render({ ...townCamera(1), t: 0, still: true });
  let a = 11;
  const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 24; i++) {
    const x = (r() - 0.5) * 500;
    const z = (r() - 0.5) * 500;
    const y = town.probe(x, z);
    ok(Math.abs(y - land.height(x, z)) < 0.002, `at ${x.toFixed(1)}, ${z.toFixed(1)}: ground ${y.toFixed(3)} vs land ${land.height(x, z).toFixed(3)}`);
  }
  town.dispose();
  g.done();
});

test('town: on the land a footprint lies on the slope it was pressed into', async () => {
  const land = await theLand();
  let at = null;
  for (let d = 20; d < 700 && !at; d += 4)
    for (let k = 0; k < 64 && !at; k++) {
      const x = d * Math.cos((k * Math.PI) / 32);
      const z = d * Math.sin((k * Math.PI) / 32);
      if (land.slope(x, z) > 0.3 && land.slope(x, z) < 0.5) at = [x, z];
    }
  ok(at, 'a slope near the landing');
  const g = gl();
  const town = createTown(THREE, g.renderer, { land });
  const p = town.print(...at, 0.7, 1);
  const sunk = land.height(...at) - p.pos[1];
  ok(sunk > 0.02 && sunk < 0.36, `print at ${p.pos[1].toFixed(3)} on ground ${land.height(...at).toFixed(3)}`);
  const n = land.normal(...at);
  const along = p.up[0] * n[0] + p.up[1] * n[1] + p.up[2] * n[2];
  ok(along > 0.995, `the print faces along the slope's normal: ${along.toFixed(4)}`);
  town.dispose();
  g.done();
});

test('town: on the land the blowing snow rides the hillside', async () => {
  const land = await theLand();
  let at = null;
  for (let d = 200; d < 1200 && !at; d += 8)
    for (let k = 0; k < 64 && !at; k++) {
      const x = d * Math.cos((k * Math.PI) / 32);
      const z = d * Math.sin((k * Math.PI) / 32);
      if (land.height(x, z) > 60 && land.slope(x, z) < 0.3) at = [x, z];
    }
  ok(at, 'a gentle hillside over 60 m up');
  const pos = [at[0], land.height(...at) + 1.1, at[1]];
  const blowing = look({ land, pos, pitch: -0.35, weather: sky('storm', { snow: 0 }) }).d;
  const still = look({ land, pos, pitch: -0.35, weather: sky('storm', { snow: 0, wind: 0 }) }).d;
  let moved = 0;
  for (let i = (H / 2) * W * 4; i < blowing.length; i += 4) if (Math.abs(blowing[i] - still[i]) + Math.abs(blowing[i + 2] - still[i + 2]) > 8) moved++;
  ok(moved >= 30, `${moved} pixels of blowing snow over the hillside`);
});

test('town: mountains stand round the valley, soft in calm air, gone in a whiteout', async () => {
  const land = await theLand();
  const cam = townCamera(1);
  const eye = [cam.pos[0], land.height(cam.pos[0], cam.pos[2]) + 1.1, cam.pos[2]];
  // the peak that stands highest in the sky seen from the landing
  let best = { rise: -1 };
  for (let a = 0; a < 360; a += 2)
    for (let d = 400; d < 1900; d += 25) {
      const x = eye[0] + d * Math.sin((a * Math.PI) / 180);
      const z = eye[2] - d * Math.cos((a * Math.PI) / 180);
      const rise = (land.height(x, z) - eye[1]) / d;
      if (rise > best.rise) best = { rise, x, z, d, yaw: (-a * Math.PI) / 180 };
    }
  ok(best.rise > 0.3, `a peak ${(Math.atan(best.rise) * 57.3).toFixed(0)}° up`);
  const pitch = Math.atan(best.rise) - 0.12;
  // how far a window round the peak strays from the open sky in the same direction, seen from 5 km up where nothing stands in the way
  const band = (d, s) => {
    let m = 0;
    let n = 0;
    for (let y = Math.floor(H * 0.55); y < Math.floor(H * 0.85); y++)
      for (let x = Math.floor(W * 0.35); x < Math.floor(W * 0.65); x++) {
        const i = (y * W + x) * 4;
        m += (Math.abs(d[i] - s[i]) + Math.abs(d[i + 1] - s[i + 1]) + Math.abs(d[i + 2] - s[i + 2])) / 765;
        n++;
      }
    return m / n;
  };
  const high = [eye[0], 5000, eye[2]];
  const still = sky('calm', { snow: 0, wind: 0 });
  const white = sky('whiteout', { snow: 0, wind: 0 });
  const c = band(look({ land, pos: eye, yaw: best.yaw, pitch, weather: still }).d, look({ land, pos: high, yaw: best.yaw, pitch, weather: still }).d);
  const w = band(look({ land, pos: eye, yaw: best.yaw, pitch, weather: white }).d, look({ land, pos: high, yaw: best.yaw, pitch, weather: white }).d);
  ok(c > 0.025, `in calm air the mountain stands out from the sky by ${c.toFixed(3)}`);
  ok(w < 0.5 * c, `in a whiteout it is gone into the sky: ${w.toFixed(3)} vs ${c.toFixed(3)}`);
});

test('town: on the land each place stands on its level pad', async () => {
  const land = await theLand();
  const g = gl();
  const town = createTown(THREE, g.renderer, { land });
  const floor = town.stats.places.floor;
  SITES.forEach((s, i) => {
    ok(Math.abs(floor[i] - land.height(s.x, s.z)) < 0.002, `${s.id} stands at ${floor[i]} on ground ${land.height(s.x, s.z).toFixed(3)}`);
    for (let a = 0; a < 6.28; a += 0.4) for (const f of [0.5, 1]) {
      const [x, z] = [s.x + Math.cos(a) * s.r * f, s.z + Math.sin(a) * s.r * f];
      // the crater is a bowl, and a rim by the shore runs down to the ice
      if (s.id === 'crash') continue;
      if (Math.hypot(x - land.lake.x, z - land.lake.z) < land.lake.r + 14) continue;
      // the mountain comes down behind the gate, and the ground slopes at its rim
      if (s.id === 'gate' && Math.sin(a) < 0.1) continue;
      ok(Math.abs(land.height(x, z) - floor[i]) < ((s.lift || s.id === 'gate') && f === 1 ? 0.5 : 0.05), `${s.id}'s pad is level: ${(land.height(x, z) - floor[i]).toFixed(2)} at ${a.toFixed(1)}, ${f}`);
    }
  });
  town.dispose();
  g.done();
});

test('town: on the land the fog banks drift 8 to 22 m over the ground beneath them', async () => {
  const land = await theLand();
  const g = gl();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  for (const at of [[0, 0], [-533, 106], [300, -700]]) {
    town.render({ pos: [at[0], land.height(...at) + 1.1, at[1]], yaw: 0, pitch: 0, t: 0, still: false, weather: sky('calm') });
    const [lo, hi] = town.stats.banks;
    ok(lo >= 7.99 && hi <= 22.01, `at ${at}: banks ${lo.toFixed(2)}…${hi.toFixed(2)} m over the ground`);
  }
  town.dispose();
  g.done();
});

test('town: on the land a forest grows: trees near you as meshes, the rest impostors, and its trunks for the walker', async () => {
  const land = await theLand();
  const g = gl();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  const pos = [-200, land.height(-200, -70) + 1.1, -70];
  town.render({ pos, pitch: 0, yaw: 0, t: 0, still: true, weather: sky('calm') });
  const s = town.stats.forest;
  const trunks = town.trunks;
  town.dispose();
  g.done();
  const plan = planForest(land);
  ok(s && s.near > 40, `${s?.near} trees as meshes`);
  eq(s.near + s.far, plan.count, 'every tree of the valley drawn');
  eq(trunks.count, plan.count, 'the walker gets the same trees');
  ok(trunks.near(pos[0], pos[2], 30).length > 0, 'trunks near you');
  const flat = createTown(THREE, gl().renderer, {});
  eq(flat.stats.forest, null, 'no forest on the flat fallback');
  eq(flat.trunks, null, 'no trunks on the flat fallback');
  flat.dispose();
});

test('town: on the land the far forest shows dark in calm air and is gone in a whiteout', async () => {
  const land = await theLand();
  const plan = planForest(land);
  const eye = [0, land.height(0, 0) + 1.1, 0];
  // the bearing with the most trees 300–900 m from the landing
  const bins = new Array(72).fill(0);
  for (let i = 0; i < plan.count; i++) {
    const dx = plan.data[i * 6];
    const dz = plan.data[i * 6 + 2];
    const dist = Math.hypot(dx, dz);
    if (dist > 300 && dist < 900) bins[Math.floor((((Math.atan2(-dx, -dz) + 2 * Math.PI) % (2 * Math.PI)) * 72) / (2 * Math.PI)) % 72]++;
  }
  const best = bins.indexOf(Math.max(...bins));
  const yaw = ((best + 0.5) * 2 * Math.PI) / 72;
  const dark = (d) => {
    let n = 0;
    for (let y = Math.floor(H * 0.3); y < Math.floor(H * 0.7); y++) for (let x = 0; x < W; x++) if (lum(d, (y * W + x) * 4) < 0.35) n++;
    return n;
  };
  const calm = dark(look({ land, pos: eye, yaw, pitch: 0, weather: sky('calm', { snow: 0, wind: 0 }) }).d);
  const white = dark(look({ land, lay: 1, pos: eye, yaw, pitch: 0, weather: sky('whiteout', { snow: 0, wind: 0 }) }).d);
  ok(calm > 300, `${calm} dark pixels of forest toward ${best * 5}° in calm air`);
  ok(white < 10, `${white} in a whiteout`);
});

test('town: on the land dry grass pokes through the snow in the meadows, fainter in a whiteout', async () => {
  const land = await theLand();
  const field = grassField(land);
  // the centre of the densest 24 m patch of grass on open ground under 14°, no tree or built thing before your eyes
  const { planForest } = await import('../../src/world/forest.js');
  const { planScenery } = await import('../../src/world/scenery.js');
  const built = planScenery(land);
  const trees = planForest(land);
  let m = { v: -1 };
  for (let z = -1800; z <= 1800; z += 16)
    for (let x = -1800; x <= 1800; x += 16) {
      let v = 0;
      for (let dz = -12; dz <= 12; dz += 6) for (let dx = -12; dx <= 12; dx += 6) v += field.at(x + dx, z + dz) / 25;
      if (v > m.v && land.slope(x, z) < 0.25 && !trees.near(x, z, 9).length && built.clear(x, z, 12)) m = { v, x, z };
    }
  // from 2.5 m over the meadow, looking along its grass 4 to 24 m out
  let run = -1;
  for (let a = 0; a < 6.28; a += 0.2) {
    let s = 0;
    for (let r = 4; r <= 24; r += 4) s += field.at(m.x + r * Math.cos(a), m.z + r * Math.sin(a));
    if (s > run) [run, m.yaw] = [s, Math.atan2(-Math.cos(a), -Math.sin(a))];
  }
  const pos = [m.x, land.height(m.x, m.z) + 2.5, m.z];
  // dry tufts below the far trees: warmer than any snow under the cyan light, and darker
  const straw = (d) => {
    let n = 0;
    for (let i = Math.floor(H * 0.4) * W; i < W * H; i++) if (d[i * 4] - d[i * 4 + 2] > 4 && lum(d, i * 4) < 0.6) n++;
    return n;
  };
  const calm = straw(look({ land, pos, yaw: m.yaw, pitch: -0.3, weather: sky('calm', { snow: 0, wind: 0 }) }).d);
  const white = straw(look({ land, lay: 1, pos, yaw: m.yaw, pitch: -0.3, weather: sky('whiteout', { snow: 0, wind: 0 }) }).d);
  const flat = straw(look({ pos: [0, 6, 0], yaw: 0, pitch: -0.3, weather: sky('calm', { snow: 0, wind: 0 }) }).d);
  ok(calm > 12, `${calm} straw pixels in the meadow at ${m.x}, ${m.z}`);
  ok(white < 0.8 * calm, `${white} in a whiteout, ${calm} in calm air`);
  ok(flat < 0.05 * calm, `${flat} straw pixels on the flat fallback`);
});

// mean colour of the middle of a frame
const middle = (d) => {
  const c = [0, 0, 0];
  let n = 0;
  for (let y = Math.floor(H * 0.2); y < H * 0.8; y++)
    for (let x = Math.floor(W * 0.2); x < W * 0.8; x++) {
      for (let k = 0; k < 3; k++) c[k] += d[(y * W + x) * 4 + k] / 255;
      n++;
    }
  return c.map((v) => v / n);
};

test('town: on the land the lake is ice under blown snow: darker and bluer than the snow round it', async () => {
  const land = await theLand();
  const k = land.lake;
  const frames = [];
  const down = (x, z) => {
    const { d } = look({ land, lay: 0, pos: [x, land.height(x, z) + 25, z], yaw: 0, pitch: -Math.PI / 2 + 0.01, weather: sky('calm', { snow: 0, wind: 0 }) });
    frames.push(d.slice());
    return middle(d);
  };
  // over several spots, as snow streaks cross the ice
  const spots = [0, 1.26, 2.51, 3.77, 5.03].map((a) => down(k.x + 0.45 * k.r * Math.cos(a), k.z + 0.45 * k.r * Math.sin(a)));
  const ice = [0, 1, 2].map((i) => spots.reduce((s, c) => s + c[i], 0) / spots.length);
  const L = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const snow = [0, 2.1, 4.2].map((a) => down(k.x + Math.cos(a) * (k.r + 60), k.z + Math.sin(a) * (k.r + 60)));
  // against the brightest, sunlit as the ice is
  const lit = snow.reduce((a, c) => (L(c) > L(a) ? c : a));
  ok(L(ice) < 0.85 * L(lit), `ice ${L(ice).toFixed(3)} against sunlit snow ${L(lit).toFixed(3)}`);
  ok(ice[2] / ice[0] > 1.12 * (lit[2] / lit[0]), `ice blue / red ${(ice[2] / ice[0]).toFixed(3)} against sunlit snow ${(lit[2] / lit[0]).toFixed(3)}`);
  // the bare ice alone: the darkest of what is seen
  let [n, all, g, b] = [0, 0, 0, 0];
  for (const d of frames.slice(0, 5)) for (let i = 0; i < d.length; i += 4, all++) if (lum(d, i) < 0.45 * L(lit)) (n++, (g += d[i + 1]), (b += d[i + 2]));
  ok(n / all > 0.3, `${((100 * n) / all).toFixed(0)} % is bare ice`);
  ok(b > 1.3 * g, `deep blue, not teal: ${(b / g).toFixed(2)}`);
});

test('town: ascii is a coloured dither in 2 px dots, with faint scanlines', async () => {
  const g = gl();
  const town = createTown(THREE, g.renderer, {});
  town.setSize(W, H);
  const pos = [0, groundHeight(0, 20) + 1.7, 20];
  town.render({ pos, yaw: 0, pitch: 0, t: 0, still: true });
  const plain = pixels(g.canvas);
  town.render({ pos, yaw: 0, pitch: 0, t: 0, still: true, ascii: true });
  const d = pixels(g.canvas);
  town.dispose();
  g.done();
  const rowLum = (y) => {
    let s = 0;
    for (let x = 0; x < W; x++) s += lum(d, (y * W + x) * 4);
    return s / W;
  };
  let even = 0;
  let odd = 0;
  const from = H % 4;
  for (let y = from; y + 3 < H; y += 4) {
    even += rowLum(y) + rowLum(y + 1);
    odd += rowLum(y + 2) + rowLum(y + 3);
  }
  // the lit rows of each scanline pair
  const lit = from + (even > odd ? 0 : 2);
  const steps = new Set();
  let pairs = 0;
  let whole = 0;
  let same = 0;
  for (let y = lit; y < H; y += 4)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) steps.add(d[i + c]);
      if (x % 4 === 0 && x + 3 < W) {
        const like = (k) => d[i] === d[i + 4 * k] && d[i + 1] === d[i + 4 * k + 1] && d[i + 2] === d[i + 4 * k + 2];
        pairs++;
        if (like(1)) whole++;
        if (like(2)) same++;
      }
    }
  // the picture kept: 24 px blocks of lit dots average to the plain frame
  let err = 0;
  let n = 0;
  for (let by = lit; by + 24 <= H; by += 24)
    for (let bx = 0; bx + 24 <= W; bx += 24)
      for (let c = 0; c < 3; c++) {
        let a = 0;
        for (let y = by; y < by + 24; y += 4) for (let x = bx; x < bx + 24; x += 2) a += d[(y * W + x) * 4 + c] - plain[(y * W + x) * 4 + c];
        err += Math.abs(a) / 72;
        n++;
      }
  const dim = Math.min(even, odd) / Math.max(even, odd);
  ok(dim > 0.85 && dim < 0.97, `scanlines: dark rows at ${dim.toFixed(3)} of the lit ones`);
  eq(whole, pairs, 'each dot 2 px wide');
  ok(same / pairs < 0.9, `2 px dots: ${(same / pairs).toFixed(3)} match the next`);
  ok(steps.size <= 5, `channel steps ${steps.size}`);
  ok(err / n < 12, `block error ${(err / n).toFixed(1)}`);
});

test('town: the ascii refresh bar rolls down, and stands still for reduced motion', async () => {
  const g = gl();
  const town = createTown(THREE, g.renderer, {});
  town.setSize(W, H);
  const pos = [0, groundHeight(0, 20) + 1.7, 20];
  const clear = { ...WEATHERS[0], snow: 0, gust: 0, dir: 0 };
  // each 10-row band's brightness
  const bands = (t, still) => {
    town.render({ pos, yaw: 0, pitch: 0, t, still, weather: clear, ascii: true });
    const d = pixels(g.canvas);
    const out = [];
    for (let b = 0; b + 10 <= H; b += 10) {
      let s = 0;
      for (let y = b; y < b + 10; y++) for (let x = 0; x < W; x++) s += lum(d, (y * W + x) * 4);
      out.push(s);
    }
    return out;
  };
  const brightest = (a, b) => {
    const r = a.map((v, i) => v / b[i]);
    return r.indexOf(Math.max(...r));
  };
  const a = bands(1000, false);
  const b = bands(2500, false);
  const c = bands(4000, false);
  const s1 = bands(1000, true);
  const s2 = bands(4000, true);
  town.dispose();
  g.done();
  const lift = (p, q) => Math.max(...p.map((v, i) => v / q[i]));
  ok(lift(a, b) > 1.04 && lift(c, b) > 1.04, `a bright bar: ${lift(a, b).toFixed(3)}, ${lift(c, b).toFixed(3)}`);
  ok(brightest(a, b) !== brightest(c, b), `the bar moves: band ${brightest(a, b)} then ${brightest(c, b)}`);
  eq(s1.join(), s2.join(), 'still frames match');
});

test('town: ascii keeps the shapes in a storm', async () => {
  const g = gl();
  const land = await theLand();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  const pos = [0, land.height(0, 20) + 1.7, 20];
  // how much the view varies between 16 px blocks: shapes, not one even texture
  const storm = { ...WEATHERS.find((w) => w.name === 'storm'), gust: 0, dir: 0 };
  const shapes = (ascii) => {
    town.render({ pos, yaw: (320 * Math.PI) / 180, pitch: 0.07, t: 0, still: true, weather: storm, ascii });
    const d = pixels(g.canvas);
    const B = 16;
    const m = [];
    for (let by = 0; by + B <= H; by += B)
      for (let bx = 0; bx + B <= W; bx += B) {
        let s = 0;
        for (let y = by; y < by + B; y++) for (let x = bx; x < bx + B; x++) s += lum(d, (y * W + x) * 4);
        m.push(s / (B * B));
      }
    const mean = m.reduce((a, b) => a + b, 0) / m.length;
    return Math.sqrt(m.reduce((a, b) => a + (b - mean) ** 2, 0) / m.length);
  };
  const plain = shapes(false);
  const dither = shapes(true);
  town.dispose();
  g.done();
  ok(dither > 0.9 * plain, `block spread ${plain.toFixed(3)} plain, ${dither.toFixed(3)} dither`);
});

test('town: shadows are redrawn only once you or the sun have moved', async () => {
  const g = gl();
  const land = await theLand();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  const calm = { ...WEATHERS[0], snow: 0, gust: 0, dir: 0 };
  const go = (z, t, time = 0.5) => (town.render({ pos: [0, land.height(0, z) + 1.7, z], yaw: 0, pitch: 0, t, still: true, weather: calm, time }), town.stats.shadows);
  const first = go(20, 0);
  for (let i = 0; i < 40; i++) go(20 - i * 0.03, i * 16);
  const strolled = town.stats.shadows - first;
  const far = go(0, 700) - first - strolled;
  const later = go(0, 700, 0.6) - first - strolled - far;
  const waited = go(0, 2700, 0.6) - first - strolled - far - later;
  town.dispose();
  g.done();
  eq([first, strolled, far, later, waited].join(), '1,0,1,1,1');
});

test('town: once ready, looking round loads nothing new', async () => {
  const g = gl();
  const land = await theLand();
  const town = createTown(THREE, g.renderer, { land, kit: '/Assets/World/', start: { x: 0, z: 20, yaw: 0 } });
  town.setSize(W, H);
  const calm = { ...WEATHERS[0], snow: 0, gust: 0, dir: 0 };
  const go = (yaw) => town.render({ pos: [0, land.height(0, 20) + 1.7, 20], yaw, pitch: 0, t: 0, still: true, weather: calm });
  let steps = 0;
  const draw = g.renderer.render;
  g.renderer.render = (...a) => (steps++, draw.apply(g.renderer, a));
  const far = [town.progress];
  const watch = setInterval(() => far.push(town.progress), 100);
  await town.ready;
  clearInterval(watch);
  g.renderer.render = draw;
  const { memory, programs } = g.renderer.info;
  const built = programs.length;
  go(0);
  const late = programs.slice(built).map((p) => p.type).join();
  const had = [memory.geometries, memory.textures, programs.length];
  for (let q = 1; q < 8; q++) go((q * Math.PI) / 4);
  const more = [memory.geometries, memory.textures, programs.length].map((v, i) => v - had[i]);
  const whole = town.progress;
  town.dispose();
  g.done();
  ok(whole === 1 && far[0] < 0.1 && far.every((p, i) => !i || p >= far[i - 1]) && new Set(far).size > 8, `it says how far it is: ${far.map((p) => p.toFixed(2))}`);
  ok(Math.max(...more) <= 4, `${more[0]} geometries, ${more[1]} textures and ${more[2]} shaders loaded while turning, of ${had}`);
  eq(late, '', 'shaders built at the first sight of it');
  ok(steps > 10 && steps < 400, `made ready in ${steps} steps`);
});

test('town: going into any house or on to the park in the Stacks makes nothing ready late', async () => {
  const g = gl();
  const land = await theLand();
  const town = createTown(THREE, g.renderer, { land, kit: '/Assets/World/', start: { x: 0, z: 20, yaw: 0 } });
  town.setSize(W, H);
  await town.ready;
  const { SITES, siteToWorld } = await import('../../src/world/sites.js');
  const { DOORS, INSIDES } = await import('../../src/world/rooms.js');
  const weather = { ...WEATHERS[0], snow: 0.15, gust: 0, dir: 0 };
  const known = new Set(g.renderer.info.programs);
  const late = [];
  let t = 0;
  const go = (name, pos, yaw, more = {}) => {
    town.render({ pos, yaw, pitch: 0, t: (t += 17), still: true, weather, time: 0.42, ...more });
    for (const p of g.renderer.info.programs) if (!known.has(p)) (known.add(p), late.push(`${name}: ${p.type}`));
  };
  const stacks = SITES.find((s) => s.id === 'stacks');
  for (const [lx, lz] of [[-46, 95], [-34, 71], [-26, 55], [-20, 44], [-15, 33], [-12, 25], [-8, 16], [-3, 8]]) {
    const [x, z] = siteToWorld(stacks, lx, lz);
    for (const turn of [-0.45, 0.6]) go(`Stacks ${lx},${lz}`, [x, land.height(x, z) + 1.1, z], stacks.yaw + turn);
  }
  const seen = new Set();
  for (const q of DOORS) if (!seen.has(q.inside)) {
    seen.add(q.inside);
    const R = INSIDES[q.inside];
    go(q.id, [q.x + R.door, 1.1, q.z + R.d / 2 - 0.75], 0, { inside: true });
  }
  town.dispose();
  g.done();
  eq(late.length, 0, late.slice(0, 12).join(' | '));
});

test('town: shadows snap to texels', async () => {
  const g = gl();
  const land = await theLand();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  let worst = 0;
  for (const d of [0, 0.013, 0.031, 0.047, 0.29]) {
    town.render({ pos: [d, land.height(d, 20 + d) + 1.7, 20 + d], yaw: 0, t: 0, still: true });
    worst = Math.max(worst, ...town.stats.grid);
  }
  town.dispose();
  g.done();
  ok(worst < 1e-3, `off the texel grid by ${worst.toFixed(4)}`);
});

test('town: painted look', async () => {
  const g = gl();
  const land = await theLand();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  town.lay(0);
  const pos = [0, land.height(0, 20) + 1.7, 20];
  const calm = { ...WEATHERS[0], gust: 0.5, dir: 0, snow: 0, wind: 0 };
  // fine texture as the mean of the small steps between neighbouring pixels, and how blue the darker half is
  const look = (paint) => {
    if (paint !== undefined) town.setPaint(paint);
    town.render({ pos, yaw: 0, pitch: 0.1, t: 0, still: true, weather: calm });
    const d = pixels(g.canvas);
    const steps = [];
    const L = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) L.push(lum(d, (y * W + x) * 4));
    for (let y = 0; y < H; y++) for (let x = 1; x < W; x++) steps.push(Math.abs(L[y * W + x] - L[y * W + x - 1]));
    const mid = [...L].sort((a, b) => a - b)[L.length >> 1];
    let blue = 0, n = 0;
    for (let i = 0; i < L.length; i++) if (L[i] < mid) (blue += (d[i * 4 + 2] - d[i * 4]) / 255), n++;
    const small = steps.filter((v) => v < 0.03);
    return { step: small.reduce((a, b) => a + b, 0) / small.length, blue: blue / n };
  };
  const first = look();
  const plain = look(false);
  const paint = look(true);
  town.dispose();
  g.done();
  ok(first.step === paint.step && first.blue === paint.blue, `painted from the start: ${first.blue.toFixed(3)} vs ${paint.blue.toFixed(3)}`);
  ok(paint.step < 0.93 * plain.step, `detail ${plain.step.toFixed(4)} → ${paint.step.toFixed(4)}`);
  ok(paint.blue > plain.blue + 0.02, `shade blue ${plain.blue.toFixed(3)} → ${paint.blue.toFixed(3)}`);
});

test('town: noon is dim and green-grey, midnight dark with the big body up', async () => {
  const g = gl();
  const land = await theLand();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  const calm = { ...WEATHERS[0], snow: 0, gust: 0, dir: 0 };
  const pos = [0, land.height(0, 20) + 1.7, 20];
  const mean = (d) => {
    const m = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) m[c] += d[i + c] / 255;
    return m.map((v) => v / (d.length / 4));
  };
  const L = (m) => 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
  town.render({ pos, yaw: (320 * Math.PI) / 180, pitch: 0.07, t: 0, still: true, weather: calm });
  const noon = mean(pixels(g.canvas));
  town.render({ pos, yaw: (320 * Math.PI) / 180, pitch: 0.07, t: 0, still: true, weather: calm, time: 0 });
  const night = mean(pixels(g.canvas));
  // looking at the body, and just beside it
  const b = skyAt(0, { noon: land.sun }).body;
  const at = (dy) => {
    town.render({ pos, yaw: Math.atan2(-b[0], -b[2]), pitch: Math.asin(b[1]) + dy, t: 0, still: true, weather: calm, time: 0 });
    const d = pixels(g.canvas);
    let s = 0;
    for (let y = H / 2 - 3; y < H / 2 + 3; y++) for (let x = W / 2 - 3; x < W / 2 + 3; x++) s += lum(d, (y * W + x) * 4);
    return s / 36;
  };
  const disc = at(0);
  const beside = at(0.5);
  town.dispose();
  g.done();
  ok(L(noon) < 0.5, `noon is dim: ${L(noon).toFixed(3)}`);
  ok(noon[1] >= noon[0], `noon leans green: ${noon.map((v) => v.toFixed(3))}`);
  ok(L(night) < 0.4 * L(noon), `night ${L(night).toFixed(3)} vs noon ${L(noon).toFixed(3)}`);
  ok(disc > beside + 0.15, `the body stands out: ${disc.toFixed(3)} vs ${beside.toFixed(3)}`);
});

test('town: an aurora hangs green curtains over the night; a flash lights the snow green', async () => {
  const g = gl();
  const land = await theLand();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  const calm = { ...WEATHERS[0], snow: 0, gust: 0, dir: 0 };
  const pos = [0, land.height(0, 20) + 1.7, 20];
  const mean = (yaw, pitch, em) => {
    town.render({ pos, yaw, pitch, t: 0, still: true, weather: calm, time: 0, em });
    const d = pixels(g.canvas);
    const m = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) m[c] += d[i + c] / 255 / (d.length / 4);
    return m;
  };
  // the share of the view that is bright green curtain, looking round the sky
  const sky = (em) => {
    let n = 0;
    for (let q = 0; q < 4; q++) {
      town.render({ pos, yaw: (q * Math.PI) / 2, pitch: 0.6, t: 0, still: true, weather: calm, time: 0, em });
      const d = pixels(g.canvas);
      for (let i = 0; i < d.length; i += 4) if (d[i + 1] - d[i] > 50 && d[i + 1] > 90) n++;
    }
    return n / (4 * W * H);
  };
  // the share of the view that leans violet: the curtains' tips
  const violet = (em) => {
    let n = 0;
    for (let q = 0; q < 4; q++) {
      town.render({ pos, yaw: (q * Math.PI) / 2, pitch: 0.9, t: 0, still: true, weather: calm, time: 0, em });
      const d = pixels(g.canvas);
      for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 45 && d[i] > 0.75 * d[i + 1] && d[i + 2] > 1.25 * d[i + 1]) n++;
    }
    return n / (4 * W * H);
  };
  const tips = violet({ aurora: 1, surge: 1, flash: 0 }) - violet({ aurora: 0, surge: 0, flash: 0 });
  const quiet = sky({ aurora: 0, surge: 0, flash: 0 });
  const aurora = sky({ aurora: 1, surge: 0, flash: 0 });
  const dark = mean(0, -0.5, { aurora: 0, surge: 0, flash: 0 });
  const flash = mean(0, -0.5, { aurora: 1, surge: 1, flash: 1 });
  town.dispose();
  g.done();
  const f3 = (m) => m.map((v) => v.toFixed(3)).join(',');
  // the big body glows green in a quiet sky too
  ok(aurora - quiet > 0.015 && aurora > 2 * quiet, `green curtain: ${(100 * aurora).toFixed(1)} % of the view, ${(100 * quiet).toFixed(1)} % when quiet`);
  ok(tips > 0.01, `violet tips: ${(100 * tips).toFixed(1)} % of the view`);
  ok(flash[1] - dark[1] > 0.05 && flash[1] - dark[1] > flash[0] - dark[0], `flash ${f3(flash)} vs ${f3(dark)}`);
});

test('town: near, strong aurora is green; far, weak aurora turns pinkish-orange, in the sky and on the snow', async () => {
  const g = gl();
  const land = await theLand();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  const calm = { ...WEATHERS[0], snow: 0, gust: 0, dir: 0 };
  const QUIET = { aurora: 0, surge: 0, flash: 0 };
  const shot = (pos, yaw, pitch, em) => (town.render({ pos, yaw, pitch, t: 0, still: true, weather: calm, time: 0, em }), pixels(g.canvas));
  // the light the aurora adds, looking round the sky from high above the peaks, in the rows from el0 to el1
  const high = [0, 2400, 0];
  const tan = Math.tan((LENS.fov * Math.PI) / 360);
  const added = (em, pitch, el0, el1) => {
    const sum = [0, 0, 0];
    for (let q = 0; q < 4; q++) {
      const a = shot(high, (q * Math.PI) / 2, pitch, em);
      const b = shot(high, (q * Math.PI) / 2, pitch, QUIET);
      for (let y = 0; y < H; y++) {
        const el = pitch + Math.atan((2 * lensAt(0.5, 1 - y / H, W / H)[1] - 1) * tan);
        if (el < el0 || el > el1) continue;
        for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) sum[c] += Math.max(0, a[(y * W + x) * 4 + c] - b[(y * W + x) * 4 + c]);
      }
    }
    return sum;
  };
  const strong = { aurora: 1, surge: 1, flash: 0 };
  const weak = { aurora: 0.4, surge: 0, flash: 0 };
  const sNear = added(strong, 0.7, 0.45, 1.2);
  const sFar = added(strong, 0.2, 0.05, 0.3);
  const wAll = added(weak, 0.5, 0.05, 1.2);
  const ground = [0, land.height(0, 20) + 1.7, 20];
  const tint = (em) => {
    const a = shot(ground, 0, -0.5, em);
    const b = shot(ground, 0, -0.5, QUIET);
    let rg = 0;
    for (let i = 0; i < a.length; i += 4) rg += a[i] - b[i] - (a[i + 1] - b[i + 1]);
    return rg / (W * H);
  };
  const wTint = tint(weak);
  const sTint = tint({ aurora: 1, surge: 0.6, flash: 0 });
  town.dispose();
  g.done();
  const hue = (s) => `${s.map((v) => Math.round(v / 1000)).join(',')}k`;
  ok(sNear[1] > 1.8 * sNear[0], `strong overhead ${hue(sNear)}`);
  ok(sFar[0] / sFar[1] > 1.5 * (sNear[0] / sNear[1]), `strong low ${hue(sFar)} vs overhead ${hue(sNear)}`);
  ok(wAll[0] > wAll[1], `weak ${hue(wAll)}`);
  ok(wTint > sTint, `snow red-green lift: weak ${wTint.toFixed(2)}, strong ${sTint.toFixed(2)}`);
});

test('town: the big body glows, a halo round its disc', async () => {
  const g = gl();
  const land = await theLand();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  const calm = { ...WEATHERS[0], snow: 0, gust: 0, dir: 0 };
  const pos = [0, land.height(0, 20) + 1.7, 20];
  const b = skyAt(0, { noon: land.sun }).body;
  const at = (dy) => {
    town.render({ pos, yaw: Math.atan2(-b[0], -b[2]), pitch: Math.asin(b[1]) + dy, t: 0, still: true, weather: calm, time: 0 });
    const d = pixels(g.canvas);
    let s = 0;
    for (let y = H / 2 - 2; y < H / 2 + 2; y++) for (let x = W / 2 - 2; x < W / 2 + 2; x++) s += lum(d, (y * W + x) * 4);
    return s / 16;
  };
  const near = at(BODY_R + 0.05);
  const far = at(BODY_R + 0.5);
  town.dispose();
  g.done();
  ok(near > far + 0.03, `halo ${near.toFixed(3)} vs open sky ${far.toFixed(3)}`);
});

test('town: the mine is all but black between its lamps, and the lamp in your hand opens it', async () => {
  const { TUNNELS, at } = await import('../../src/world/drifts.js');
  const { wayFloor } = await import('../../src/world/cave.js');
  const g = gl();
  const town = createTown(THREE, g.renderer, { land: await theLand() });
  await town.ready;
  town.setSize(W, H);
  const hand = { item: 'lamp', up: 1, on: true, oil: 1, level: 1, filling: 0, since: 9, speed: 0, light: { colour: 'oil', power: 8, reach: 17, level: 1 } };
  const seen = (t, s, hold = null) => {
    const p = at(t, s);
    town.below({ pos: [p.x, wayFloor({ t, s }) + 1.1, p.z], yaw: p.yaw + Math.PI, t: 1000, still: true, lift: t.id, hand: hold });
    const d = pixels(g.canvas);
    let sum = 0;
    // the left two thirds, clear of the hand
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W * 0.6; x += 2) sum += lum(d, (y * W + x) * 4);
    return sum / ((H / 2) * (W * 0.3));
  };
  // the lab's own way is lit throughout
  for (const id of ['gate', 'stacks']) {
    const t = TUNNELS.find((q) => q.id === id);
    const all = Array.from({ length: 12 }, (_, i) => 24 + (i * (t.long - 44)) / 11).map((s) => [seen(t, s), s]).sort((a, b) => a[0] - b[0]);
    ok(all[2][0] < 0.012, `${id}: the darker stretches ${all.slice(0, 4).map((q) => q[0].toFixed(3))}`);
    ok(all.at(-1)[0] > 0.02, `${id}: a lamp still burns somewhere ${all.at(-1)[0].toFixed(3)}`);
    // the lamp in the three blackest spots
    const lit = all.slice(0, 3).map(([, s]) => seen(t, s, hand));
    const mean = lit.reduce((n, k) => n + k, 0) / 3;
    ok(mean > 0.05 && Math.min(...lit) > 0.03 && mean > 5 * all[2][0], `${id}: with the lamp ${lit.map((k) => k.toFixed(3))} from ${all.slice(0, 3).map((q) => q[0].toFixed(3))}`);
  }
  town.dispose();
  g.done();
});
