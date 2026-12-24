import { test, ok, eq } from './run.js';
import { WEATHERS, weatherAt, seedOf } from '../../src/world/weather.js';
import { SITES, siteToWorld } from '../../src/world/sites.js';
import { loadLand } from '../../src/world/land.js';
const THREE = await import('three');
const { createTown } = await import('../../src/world/town.js');

const [W, H] = [480, 300];
const sky = (name, more = {}) => ({ ...WEATHERS.find((w) => w.name === name), gust: 0.5, dir: 0, ...more });
const canvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
let made = null;
const theTown = () => (made ??= (async () => {
  const land = await loadLand('/Assets/World/land/');
  const town = createTown(THREE, renderer, { land });
  await town.ready;
  town.setSize(W, H);
  return { land, town };
})());
// brightness of each pixel of a frame, after a second of that weather
async function frame(view, weather) {
  const { land, town } = await theTown();
  const [x, z] = view.at;
  for (const t of [0, 500, 1000]) town.render({ pos: [x, land.height(x, z) + (view.up ?? 1.1), z], yaw: view.yaw ?? 0, pitch: view.pitch ?? 0, t, weather });
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(canvas, 0, 0);
  const d = g.getImageData(0, 0, W, H).data;
  return { stats: town.stats, l: Float32Array.from({ length: W * H }, (_, i) => (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255) };
}
// how much a picture changes going across against going down
function across(l, x0 = 60, x1 = W - 60, y0 = 40, y1 = H - 40) {
  let [a, b] = [0, 0];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    a += Math.abs(l[y * W + x + 1] - l[y * W + x - 1]);
    b += Math.abs(l[(y + 1) * W + x] - l[(y - 1) * W + x]);
  }
  return a / b;
}
const OPEN = { at: [0, 0] };

test('wind: each server has a steady wind its gusts wander round', () => {
  const [a, b] = ['epitaph', 'holy-diver'].map(seedOf);
  const from = weatherAt(0, a).prevail;
  ok(Number.isFinite(from) && from !== weatherAt(0, b).prevail, 'one per server');
  for (let s = 0; s < 9000; s += 111) {
    const w = weatherAt(s, a);
    eq(w.prevail, from);
    ok(Math.abs(w.dir - from) < 0.9, `${w.dir} strays from ${from}`);
  }
});

test('wind: colder air brings bigger flakes', async () => {
  const size = async (temp) => {
    const w = sky('snowfall', { wind: 0, temp });
    const [on, off] = [await frame(OPEN, w), await frame(OPEN, { ...w, snow: 0 })];
    let n = 0;
    for (let i = 0; i < W * H; i++) if (Math.abs(on.l[i] - off.l[i]) > 0.03) n++;
    return n / on.stats.snow;
  };
  const [mild, cold] = [await size(-33), await size(-48)];
  ok(cold > 1.8 * mild, `${mild.toFixed(3)} px a flake, ${cold.toFixed(3)} in deep cold`);
});

test('wind: flakes streak sideways in a cross wind, longer the harder it blows', async () => {
  const lean = async (wind) => {
    const w = sky('snowfall', { wind, dir: Math.PI / 2, prevail: 0 });
    const [on, off] = [await frame({ at: [0, 0], pitch: 1.15 }, w), await frame({ at: [0, 0], pitch: 1.15 }, { ...w, snow: 0 })];
    return across(on.l.map((v, i) => v - off.l[i]));
  };
  const [none, some, hard] = [await lean(0), await lean(8), await lean(18)];
  ok(some < 1.05 * none && hard < 0.9 * some, `${[none, some, hard].map((v) => v.toFixed(2))}`);
});

test('wind: the ripples on the snow lie across the steady wind', async () => {
  const { land } = await theTown();
  // open, level snow in full sun
  let at = null;
  for (let r = 10; r < 300 && !at; r += 4) for (let a = 0; a < 6.28 && !at; a += 0.2) {
    const p = [Math.cos(a) * r, Math.sin(a) * r];
    if ([[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]].every(([i, j]) => land.mask(p[0] + i, p[1] + j)[3] > 0.98) && land.slope(...p) < 0.12) at = p;
  }
  const over = { at, up: 6, pitch: -1.2 };
  const w = sky('calm', { snow: 0, wind: 0 });
  const [north, east] = [across((await frame(over, { ...w, prevail: 0 })).l), across((await frame(over, { ...w, prevail: Math.PI / 2 })).l)];
  ok(east > 1.25 * north, `north ${north.toFixed(2)}, east ${east.toFixed(2)}`);
});

test('wind: snow sticks to the side of a wall the wind blows on', async () => {
  const s = SITES.find((q) => q.id === 'chapel');
  const at = siteToWorld(s, 0, 24);
  const view = { at, yaw: s.yaw, pitch: 0.25 };
  const w = sky('calm', { snow: 0, wind: 0 });
  // the wind comes out of the south when dir is π, so along the chapel's own front it is its turn plus π
  const [front, back] = [(await frame(view, { ...w, prevail: Math.PI - s.yaw })).l, (await frame(view, { ...w, prevail: -s.yaw })).l];
  let [more, n] = [0, 0];
  for (let y = 60; y < 200; y++) for (let x = 180; x < 300; x++) (n++, front[y * W + x] - back[y * W + x] > 0.04 && more++);
  ok(more / n > 0.05, `${((100 * more) / n).toFixed(1)} % of the tower is whiter`);
});

test('wind: loose snow smokes over the ground in torn veils, not combed lines', async () => {
  const w = sky('storm', { snow: 0, dir: Math.PI / 2, prevail: Math.PI / 2 });
  const [a, b] = [await frame({ at: [0, 0], pitch: -1.3 }, w), await frame({ at: [0, 0], pitch: -1.3 }, { ...w, wind: 0 })];
  const lean = across(a.l.map((v, i) => v - b.l[i]));
  ok(lean > 0.3 && lean < 0.9, `${lean.toFixed(2)}`);
  ok(a.stats.stream > 0.3 && b.stats.stream === 0, 'only when it blows');
});

const B = 6;
const [BW, BH] = [W / B, H / B];
// two pictures of a view some time apart, each the mean of B × B pixel blocks so the film's grain drops out
async function twice(view, weather, { from = 1000, to = 5500, still = false } = {}) {
  const { land, town } = await theTown();
  const [x, z] = view.at;
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d', { willReadFrequently: true });
  const draw = (t) => town.render({ pos: [x, land.height(x, z) + 1.1, z], yaw: view.yaw ?? 0, pitch: view.pitch ?? 0, t, still, weather, time: 0.5, em: { aurora: 0, surge: 0, flash: 0 } });
  const shot = () => {
    g.drawImage(canvas, 0, 0);
    const d = g.getImageData(0, 0, W, H).data;
    const out = new Float32Array(BW * BH);
    for (let i = 0; i < W * H; i++) out[Math.floor(i / W / B) * BW + Math.floor((i % W) / B)] += (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255 / (B * B);
    return out;
  };
  draw(from);
  const a = shot();
  for (let t = from + 100; t < to; t += 100) draw(t);
  draw(to);
  const b = shot();
  return { a, b };
}
// how many blocks move between w's two pictures beyond what they do in calm's
const stirred = (w, calm, some, pick = () => true) => w.a.reduce((n, v, i) => n + (pick(Math.min(v, w.b[i])) && Math.abs(w.b[i] - calm.b[i] - (v - calm.a[i])) > some), 0);

test('wind: trees sway, more in a harder wind, and not at all when still', async () => {
  const trees = { at: [-60, 185], yaw: 3.5, pitch: 0.12 };
  const at = (wind, still) => twice(trees, sky('calm', { snow: 0, wind, gust: 0.8, fog: 0.1 }), { still });
  const [none, calm] = [await at(0), await at(0, true)];
  // how many patches of tree move, and how much they change in all
  const n = (w) => stirred(w, none, 0.02, (v) => v < 0.2);
  const much = (w) => w.a.reduce((k, v, i) => k + (Math.min(v, w.b[i]) < 0.2 ? Math.max(0, Math.abs(w.b[i] - v - (none.b[i] - none.a[i])) - 0.01) : 0), 0);
  const [soft, strong] = [await at(5), await at(18)];
  const held = stirred(await at(18, true), calm, 0.02);
  ok(n(soft) > 40 && held < 5, `${[n(soft), held]} patches move`);
  ok(much(strong) > 1.5 * much(soft), `${[much(soft), much(strong)].map((v) => v.toFixed(1))} in all`);
});

test('wind: clouds with light and dark sides drift over', async () => {
  const up = { at: [0, 20], yaw: 1, pitch: 0.8 };
  const calm = await twice(up, sky('calm', { snow: 0, wind: 0 }), { to: 10000 });
  const windy = await twice(up, sky('calm', { snow: 0, wind: 10 }), { to: 10000 });
  let shapes = 0;
  for (let y = 0; y < BH; y++) for (let x = 5; x < BW - 5; x++) if (Math.abs(calm.a[y * BW + x] - (calm.a[y * BW + x - 5] + calm.a[y * BW + x + 5]) / 2) > 0.012) shapes++;
  ok(shapes > 0.12 * BW * BH, `${shapes} of ${BW * BH} blocks stand out`);
  ok(stirred(windy, calm, 0.02) > 0.1 * BW * BH, `${stirred(windy, calm, 0.02)} moved`);
});
