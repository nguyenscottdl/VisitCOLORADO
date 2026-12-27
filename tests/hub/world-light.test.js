import { test, ok, eq } from './run.js';
import { createTown } from '../../src/world/town.js';
import { WEATHERS } from '../../src/world/weather.js';
import { loadLand } from '../../src/world/land.js';
import { SITES, SPIRE, siteToWorld } from '../../src/world/sites.js';
import { HIGH } from '../../src/world/highplan.js';
import { HOMES } from '../../src/world/homes.js';
import { planForest } from '../../src/world/forest.js';
import { townView, screenOf } from './view.js';

const THREE = await import('three');
const W = 240;
const H = 150;
const DEG = Math.PI / 180;
let landP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));
const sky = (name, more = {}) => ({ ...WEATHERS.find((w) => w.name === name), gust: 0.5, dir: 0, snow: 0, wind: 0, ...more });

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
// one still frame on the land, its sky colour, and a reader for the mean colour of a 5×5 window
async function frame({ pos, yaw = 0, pitch = 0, weather = sky('calm') }) {
  const land = await theLand();
  const g = gl();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  town.render({ pos, yaw, pitch, t: 0, still: true, weather });
  const d = pixels(g.canvas);
  const s = town.stats.sky;
  town.dispose();
  g.done();
  const at = (px = W / 2, py = H / 2) => {
    const c = [0, 0, 0];
    for (let y = Math.round(py) - 2; y <= Math.round(py) + 2; y++) for (let x = Math.round(px) - 2; x <= Math.round(px) + 2; x++) for (let k = 0; k < 3; k++) c[k] += d[(y * W + x) * 4 + k] / 255 / 25;
    return c;
  };
  return { d, at, sky: [((s >> 16) & 255) / 255, ((s >> 8) & 255) / 255, (s & 255) / 255] };
}
const L = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const f3 = (c) => c.map((n) => n.toFixed(3)).join(',');
// the first three level snow spots on a 4 m lattice, level for 8 m round with no forest, no building and off the lake ice:
// in a mountain's full shadow, and in full sun out of every tree's shadow with no place 40 m toward the sun, shadows the bake does not know
let spotsP = null;
const spots = () =>
  (spotsP ??= theLand().then((land) => {
    const plan = planForest(land);
    const [hx, hz] = siteToWorld(SITES.find((s) => s.id === HIGH.site), HIGH.x, HIGH.z);
    const pads = [...SITES, ...HOMES, { x: 0, z: 0, r: 30 }, { x: hx, z: hz, r: 22 }, { x: SPIRE.x, z: SPIRE.z, r: 170 }];
    const round = [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]];
    const ux = land.sun[0] / Math.hypot(land.sun[0], land.sun[2]);
    const uz = land.sun[2] / Math.hypot(land.sun[0], land.sun[2]);
    // a tree shades (px, pz) when that lies within 2.5 heights of it away from the sun and within its crown's width of that line
    const shaded = (px, pz) =>
      plan.near(px, pz, 70).some((t) => {
        const h = plan.data[t.i * 6 + 4];
        const along = -((px - t.x) * ux + (pz - t.z) * uz);
        return along > -2 && along < 2.5 * h && Math.abs((px - t.x) * uz - (pz - t.z) * ux) < 0.25 * h + 2;
      });
    // the Stacks and their monolith throw shadows a kilometre long
    const towered = (x, z) => {
      const along = (SPIRE.x - x) * ux + (SPIRE.z - z) * uz;
      return along > -160 && along < 1600 && Math.abs((SPIRE.x - x) * uz - (SPIRE.z - z) * ux) < 160;
    };
    const clear = (x, z) => !towered(x, z) && !round.some(([dx, dz]) => shaded(x + dx, z + dz)) && ![0, 8, 16, 24, 32, 40].some((t) => pads.some((s) => Math.hypot(x + ux * t - s.x, z + uz * t - s.z) < s.r + 24));
    const lit = [];
    const shade = [];
    for (let z = -1200; z <= 1200 && (lit.length < 3 || shade.length < 3); z += 4)
      for (let x = -1200; x <= 1200; x += 4) {
        if (pads.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 2) || Math.hypot(x - land.lake.x, z - land.lake.z) < land.lake.r + 4 || land.mask(x, z)[2] > 0.05) continue;
        if (round.some(([dx, dz]) => land.slope(x + dx, z + dz) > 0.06)) continue;
        const sun = round.map(([dx, dz]) => land.mask(x + dx, z + dz)[3]);
        if (lit.length < 3 && Math.min(...sun) > 0.98 && clear(x, z)) lit.push([x, z]);
        if (shade.length < 3 && Math.max(...sun) < 0.03) shade.push([x, z]);
      }
    return { lit, shade };
  }));

// where a camera at pos looking along yaw and pitch first meets the land
function hit(land, pos, yaw, pitch) {
  const dir = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  for (let t = 1; t < 4000; t += 0.5) {
    const p = pos.map((v, i) => v + dir[i] * t);
    if (p[1] < land.height(p[0], p[2])) return { t, p, dir };
  }
  return null;
}

test('light: on the land sunlit snow is brighter and warmer than snow in a mountain’s shadow', async () => {
  const land = await theLand();
  const p = await spots();
  const lit = p.lit[0];
  const shade = p.shade[0];
  ok(lit && land.mask(...lit)[3] > 0.97 && land.slope(...lit) < 0.08, 'the sunlit spot is level and in full sun');
  ok(land.mask(...shade)[3] < 0.05 && land.slope(...shade) < 0.08, 'the shaded spot is level and in the mountain’s shadow');
  const down = (p) => frame({ pos: [p[0], land.height(...p) + 1.1, p[1]], pitch: -Math.PI / 2 + 0.01 });
  const wide = (f) => [[0, 0], [-30, -20], [30, -20], [-30, 20], [30, 20]].map(([x, y]) => f.at(W / 2 + x, H / 2 + y)).reduce((s, c) => s.map((v, i) => v + c[i] / 5), [0, 0, 0]);
  const a = wide(await down(lit));
  const b = wide(await down(shade));
  ok(L(a) > L(b) + 0.15, `sunlit ${L(a).toFixed(3)} vs shade ${L(b).toFixed(3)}`);
  ok(a[0] - a[2] > b[0] - b[2] + 0.04, `red − blue: sunlit ${(a[0] - a[2]).toFixed(3)} vs shade ${(b[0] - b[2]).toFixed(3)}`);
  ok(a[1] > a[0] + 0.03 && a[1] > a[2], `the sunlit snow leans green: ${f3(a)}`);
  ok(b[2] > b[0] + 0.03, `the shadow is blue: ${f3(b)}`);
  ok(Math.max(...a) < 0.97, `the sunlit snow keeps its detail: ${f3(a)}`);
});

test('light: in calm air a peak 1.7 km away is paler and bluer than the same rock from 340 m, and gone into the sky in a whiteout', async () => {
  const land = await theLand();
  const eye = [0, land.height(0, 0) + 1.1, 0];
  const yaw = 3 * DEG;
  const pitch = 37 * DEG;
  const h = hit(land, eye, yaw, pitch);
  ok(h && h.t > 1600 && h.t < 1850, `the far rock is ${h?.t} m away`);
  ok(land.slope(h.p[0], h.p[2]) > 0.85 && land.mask(h.p[0], h.p[2])[3] > 0.95, 'steep sunlit rock');
  const close = h.p.map((v, i) => v - h.dir[i] * 340);
  const far = (await frame({ pos: eye, yaw, pitch })).at();
  const near = (await frame({ pos: close, yaw, pitch })).at();
  ok(L(far) > L(near) + 0.06, `paler far away: ${L(far).toFixed(3)} vs ${L(near).toFixed(3)} near`);
  ok(far[2] - far[0] > near[2] - near[0] + 0.02, `bluer far away: blue − red ${(far[2] - far[0]).toFixed(3)} vs ${(near[2] - near[0]).toFixed(3)}`);
  const white = await frame({ pos: eye, yaw, pitch, weather: sky('whiteout') });
  const c = white.at();
  const off = c.reduce((s, v, i) => s + Math.abs(v - white.at(W / 2, 6)[i]), 0) / 3;
  ok(off < 0.04, `in a whiteout the peak matches the sky above it within ${off.toFixed(3)}`);
});

test('light: the sky is bluer and deeper overhead than at the horizon in calm air, and even in a whiteout', async () => {
  const land = await theLand();
  const pos = [0, land.height(0, 0) + 1.1, 0];
  const calm = await frame({ pos, yaw: Math.PI, pitch: 1.2 });
  const top = calm.at(W / 2, 6);
  const low = calm.at(W / 2, H - 6);
  ok(top[2] - top[0] > low[2] - low[0] + 0.04, `blue − red overhead ${(top[2] - top[0]).toFixed(3)} vs lower ${(low[2] - low[0]).toFixed(3)}`);
  ok(L(top) < L(low) - 0.04, `deeper overhead: ${L(top).toFixed(3)} vs ${L(low).toFixed(3)}`);
  const white = await frame({ pos, yaw: Math.PI, pitch: 1.2, weather: sky('whiteout') });
  const a = white.at(W / 2, 6);
  const b = white.at(W / 2, H - 6);
  ok(a.every((v, i) => Math.abs(v - b[i]) < 0.03), `an even whiteout: ${f3(a)} vs ${f3(b)}`);
});

test('light: on the land the chapel tower throws its shadow on the snow away from the sun', async () => {
  const land = await theLand();
  const s = SITES.find((x) => x.id === 'chapel');
  const tower = [s.x + 9 * Math.sin(s.yaw), s.z + 9 * Math.cos(s.yaw)];
  const away = [-land.sun[0], -land.sun[2]];
  const n = Math.hypot(...away);
  const side = (k) => [tower[0] + (k * 20 * away[0]) / n, tower[1] + (k * 20 * away[1]) / n];
  const y = land.height(...tower);
  const top = await frame({ pos: [tower[0], y + 70, tower[1]], pitch: -Math.PI / 2 + 0.001 });
  const cam = townView(THREE, [tower[0], y + 70, tower[1]], 0, -Math.PI / 2 + 0.001, W / H);
  const screen = (p) => {
    const [u, v] = screenOf(THREE, cam, [p[0], land.height(...p), p[1]]);
    return [u * W, (1 - v) * H];
  };
  const dark = top.at(...screen(side(1)));
  // past the churchyard railings
  const lit = top.at(...screen(side(-1.3)));
  ok(L(dark) < L(lit) - 0.1, `snow in the tower’s shadow ${L(dark).toFixed(3)} vs in the sun ${L(lit).toFixed(3)}`);
  eq(dark.length, 3);
});

// the lower half of a frame: luminance spread, and sparkle pixels 0.1 over their four neighbours (sunlit snow at about 0.83 leaves a glint little headroom)
function floorLook(d) {
  const lum = (i) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
  // snow only: not dark like needles and bark, not golden like straw, so grass tufts and trees in view do not count
  const all = Array.from({ length: (W * H) / 2 }, (_, i) => lum(((H / 2) * W + i) * 4)).sort((a, b) => a - b);
  const dark = 0.6 * all[all.length >> 1];
  const snow = (i) => lum(i) > dark && d[i] - d[i + 2] < 0.3 * d[i];
  let s = 0;
  let s2 = 0;
  let n = 0;
  let spark = 0;
  for (let y = H / 2; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = (y * W + x) * 4;
      const around = [i + 4, i - 4, i + W * 4, i - W * 4];
      if (!snow(i) || !around.every(snow)) continue;
      const l = lum(i);
      s += l;
      s2 += l * l;
      n++;
      const m = around.reduce((a, q) => a + lum(q), 0) / 4;
      if (l > m + 0.1) spark++;
    }
  const mean = s / n;
  return { sd: Math.sqrt(Math.max(0, s2 / n - mean * mean)), spark, n };
}

test('light: the low sun rakes wind-carved ridges and drifts across level snow', async () => {
  const land = await theLand();
  const at = (p) => [p[0], land.height(...p) + 1.7, p[1]];
  const p = await spots();
  const lit = floorLook((await frame({ pos: at(p.lit[0]), pitch: -0.7 })).d);
  const shade = floorLook((await frame({ pos: at(p.shade[0]), pitch: -0.7 })).d);
  ok(lit.sd > 0.012, `relief in the sun: spread ${lit.sd.toFixed(4)}`);
  ok(lit.sd > 2 * shade.sd, `the sun shows it, the shade softens it: ${lit.sd.toFixed(4)} vs ${shade.sd.toFixed(4)}`);
});

test('light: on the land the snow glints near your feet toward the sun, and not in a mountain’s shadow, over nine views of each', async () => {
  const land = await theLand();
  const at = (p) => [p[0], land.height(...p) + 1.7, p[1]];
  const sunward = Math.atan2(-land.sun[0], -land.sun[2]);
  const p = await spots();
  eq(p.lit.length + p.shade.length, 6, 'three level spots in sun and three in shadow');
  const g = gl();
  const town = createTown(THREE, g.renderer, { land });
  town.setSize(W, H);
  // glints over three spots, each looked at toward the sun and 15° either side
  const count = (list) => {
    let n = 0;
    for (const q of list)
      for (const turn of [-15, 0, 15]) {
        town.render({ pos: at(q), yaw: sunward + turn * DEG, pitch: -0.6, t: 0, still: true, weather: sky('clearing') });
        n += floorLook(pixels(g.canvas)).spark;
      }
    return n;
  };
  const lit = count(p.lit);
  const shade = count(p.shade);
  town.dispose();
  g.done();
  ok(lit >= 18, `${lit} glints in the sun over nine views`);
  ok(shade < 5, `${shade} glints in the shadow over nine views`);
});

test('light: strokes on the snow are faint, and gone a few metres off', async () => {
  const land = await theLand();
  const p = await spots();
  const grain = async (at, up) => {
    const f = await frame({ pos: [at[0], land.height(...at) + up, at[1]], pitch: -Math.PI / 2 + 0.01 });
    const v = [];
    for (let y = 30; y < H - 30; y += 2)
      for (let x = 40; x < W - 40; x += 2) {
        const c = L(f.at(x, y));
        const round = (L(f.at(x - 3, y)) + L(f.at(x + 3, y)) + L(f.at(x, y - 3)) + L(f.at(x, y + 3))) / 4;
        v.push(Math.abs(c - round) / Math.max(0.05, round));
      }
    return v.sort((a, b) => a - b)[v.length >> 1];
  };
  const close = [await grain(p.lit[0], 1.2), await grain(p.shade[0], 1.2)];
  const off = [await grain(p.shade[0], 8)];
  const say = [...close, ...off].map((v) => (100 * v).toFixed(2)).join(' ');
  ok(Math.max(...close) < 0.012 && Math.min(...close) > 0.001 && Math.max(...off) < 0.005, `grain close in sun, in shade, then 8 m off, in %: ${say}`);
});

test('light: snow at the foot of a tree is as dark as the ground in a mountain’s shade', async () => {
  const land = await theLand();
  const { data, count, near } = planForest(land);
  const off = [];
  for (let i = 0; i < count && off.length < 5; i += 7) {
    const [x, , z, , h, kind] = data.subarray(i * 6, i * 6 + 6);
    // the tall bare-trunked spruces, alone in level full shade
    if (kind < 8 || h < 15 || land.mask(x, z)[3] > 0.02 || land.slope(x, z) > 0.2 || Math.abs(land.height(x, z + 5) - land.height(x, z)) > 0.8 || near(x, z + 3, 3.4).length > 1 || off.some((o) => Math.hypot(o.x - x, o.z - z) < 40)) continue;
    const eye = [x, land.height(x, z + 5) + 1.8, z + 5];
    const f = await frame({ pos: eye, pitch: -0.32 });
    const cam = townView(THREE, eye, 0, -0.32, W / H);
    const px = (p) => {
      const [u, v] = screenOf(THREE, cam, p);
      return [u * W, (1 - v) * H];
    };
    const [fx, fy] = px([x, land.height(x, z) + 0.2, z]);
    let top = 0;
    for (let dy = -8; dy <= 8; dy += 2) for (let dx = -14; dx <= 14; dx += 2) top = Math.max(top, L(f.at(fx + dx, fy + dy)));
    // the ground before it, past any twig that stands there
    const ground = [-0.8, -0.4, 0, 0.4, 0.8].map((q) => L(f.at(...px([x + q, land.height(x + q, z + 2), z + 2])))).sort((a, b) => a - b)[2];
    off.push({ x, z, k: top / ground });
  }
  ok(off.length >= 3 && Math.max(...off.map((o) => o.k)) < 1.35, `foot against ground: ${off.map((o) => o.k.toFixed(2))}`);
});

test('light: a pool under a lamp is seen from above, never from below', async () => {
  const { createGlow } = await import('../../src/world/glow.js');
  const glow = createGlow(THREE, { lamps: [{ at: new THREE.Vector3(0, 2, 0), tint: new THREE.Color(1, 1, 1), power: 5, reach: 9, halo: 0, level: 1, share: 0 }], ground: () => 0, keep: (x) => x });
  glow.group.updateMatrixWorld(true);
  const hits = (y, d) => new THREE.Raycaster(new THREE.Vector3(0.7, y, 0.4), new THREE.Vector3(0, d, 0)).intersectObjects(glow.group.children).length;
  ok(hits(3, -1) > 0, 'from above');
  eq(hits(-3, 1), 0, 'from below');
});

test('light: what a far lamp lights is mapped from above, for the snow that lies over the ground', async () => {
  const { createGlow } = await import('../../src/world/glow.js');
  const r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') });
  const lamp = { at: new THREE.Vector3(12, 4, -7), tint: new THREE.Color(1, 0.6, 0.2), power: 20, reach: 14, halo: 0, level: 1, share: 0 };
  const glow = createGlow(THREE, { lamps: [lamp], ground: () => 0, keep: (x) => x });
  glow.update(1, 0.3, 1);
  const { uPools, uPoolsO } = glow.map;
  const at = (x, z) => {
    glow.draw(r, [3, 1.6, 2]);
    const { x: ox, y: oz, z: wide } = uPoolsO.value;
    const n = uPools.value.image.width;
    const px = new Uint16Array(4);
    r.readRenderTargetPixels(glow.target, Math.floor((0.5 + (x - ox) / wide) * n), Math.floor((0.5 - (z - oz) / wide) * n), 1, 1, px);
    return THREE.DataUtils.fromHalfFloat(px[0]);
  };
  ok(at(12, -7) > 0.05, `under it ${at(12, -7)}`);
  eq(at(-20, 20), 0, 'far from it');
  lamp.level = 0;
  glow.update(1, 0.3, 1);
  eq(at(12, -7), 0, 'when it is out');
  r.dispose();
});

test('light: no flame is cut off by the edge of its card', async () => {
  const { createFires } = await import('../../src/world/fires.js');
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(200, 200, false);
  const fires = createFires(THREE, { fires: [{ at: new THREE.Vector3(), size: 1, level: 1 }], smokes: [], keep: (x) => x });
  fires.group.children[1].visible = false;
  const scene = new THREE.Scene().add(fires.group);
  const cam = new THREE.OrthographicCamera(-0.75, 0.75, 1.42, -0.08, 0.1, 9);
  cam.position.z = 3;
  const px = new Uint8Array(200 * 200 * 4);
  let [cut, high] = [0, 0];
  for (let t = 0; t < 40; t++) {
    fires.update(t * 0.37, false, [0, 0]);
    r.render(scene, cam);
    const gl = r.getContext();
    gl.readPixels(0, 0, 200, 200, gl.RGBA, gl.UNSIGNED_BYTE, px);
    for (let y = 199; y > 8; y--) {
      let n = 0;
      for (let x = 0; x < 200; x++) if (px[(y * 200 + x) * 4] > 60) n++;
      if (!n) continue;
      if (n > 9) cut++;
      high = Math.max(high, y);
      break;
    }
  }
  eq(cut, 0, 'flat tops');
  ok(high > 120, `still tall: ${high}`);
  r.dispose();
  r.forceContextLoss();
});
