import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { grassField, createGrass, GRASS } from '../../src/world/grass.js';
import { SITES } from '../../src/world/sites.js';

const THREE = await import('three');
let landP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));
let fieldP = null;
const theField = async () => (fieldP ??= grassField(await theLand()));
const PADS = [...SITES.map((s) => ({ x: s.x, z: s.z, r: s.r })), { x: 0, z: 0, r: 30 }];
const W = 240;
const H = 150;
const BG = [0x8a, 0x96, 0xa4];

function gl() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  return { canvas, renderer, done: () => (renderer.dispose(), renderer.forceContextLoss()) };
}
function pixels(canvas) {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(canvas, 0, 0);
  return g.getImageData(0, 0, c.width, c.height).data;
}
// pixels that are not the background
const tufts = (d) => {
  let n = 0;
  for (let i = 0; i < W * H; i++) if (Math.abs(d[i * 4] - BG[0]) > 2 || Math.abs(d[i * 4 + 1] - BG[1]) > 2 || Math.abs(d[i * 4 + 2] - BG[2]) > 2) n++;
  return n;
};
// the grass alone, lit by a low sun and the sky, from pos looking along yaw and pitch at time t
function frame(g, grass, { pos, yaw = 0, pitch = 0, t = 0, wind = 0, still = false, look = null }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8a96a4);
  scene.add(new THREE.HemisphereLight(0x9db4d0, 0x48505a, 2.8));
  const sun = new THREE.DirectionalLight(0xffc890, 4.4);
  sun.position.set(0.43, 0.39, 0.81);
  scene.add(sun, grass.group);
  const cam = new THREE.PerspectiveCamera(60, W / H, 0.05, 2000);
  cam.rotation.order = 'YXZ';
  cam.position.set(...pos);
  cam.rotation.set(pitch, yaw, 0);
  grass.update({ pos, t, wind, still, look });
  g.renderer.render(scene, cam);
  scene.remove(grass.group);
  return pixels(g.canvas);
}
// the centre of the densest 24 m patch of the field on open ground under 14° at least above metres high, on a 16 m lattice, and the way its grass runs
async function meadow(above = -1e9) {
  const land = await theLand();
  const f = await theField();
  let best = { v: -1 };
  for (let z = -1800; z <= 1800; z += 16)
    for (let x = -1800; x <= 1800; x += 16) {
      let v = 0;
      for (let dz = -12; dz <= 12; dz += 6) for (let dx = -12; dx <= 12; dx += 6) v += f.at(x + dx, z + dz) / 25;
      if (v > best.v && land.slope(x, z) < 0.25 && land.height(x, z) > above) best = { v, x, z };
    }
  let run = -1;
  for (let a = 0; a < 6.28; a += 0.2) {
    let s = 0;
    for (let r = 3; r <= 18; r += 3) s += f.at(best.x + r * Math.cos(a), best.z + r * Math.sin(a));
    if (s > run) [run, best.dx, best.dz] = [s, Math.cos(a), Math.sin(a)];
  }
  best.yaw = Math.atan2(-best.dx, -best.dz);
  return best;
}

test('grass: the field grows tufts in patches over part of the open slopes, never on a cliff, a place, the lake ice or a road bed', async () => {
  const land = await theLand();
  const f = await theField();
  let grown = 0;
  let open = 0;
  let cliff = 0;
  let padded = 0;
  let ice = 0;
  for (let z = -2000; z <= 2000; z += 8)
    for (let x = -2000; x <= 2000; x += 8) {
      const v = f.at(x, z);
      const s = land.slope(x, z);
      if (s > (34 * Math.PI) / 180 && v > 0) cliff++;
      if (PADS.some((p) => Math.hypot(x - p.x, z - p.z) < 1.15 * p.r) && v > 0) padded++;
      if (Math.hypot(x - land.lake.x, z - land.lake.z) < land.lake.r && v > 0) ice++;
      if (s < (30 * Math.PI) / 180) {
        open++;
        if (v > 0.05) grown++;
      }
    }
  let road = 0;
  for (const r of land.roads) for (const [x, z] of r.points) if (f.at(x, z) > 0) road++;
  eq(cliff, 0, 'grass on a cliff');
  eq(padded, 0, 'grass on a place');
  eq(ice, 0, 'grass on the lake ice');
  eq(road, 0, 'grass in a road bed');
  ok(grown / open > 0.02 && grown / open < 0.6, `grass on ${((100 * grown) / open).toFixed(1)} % of the open slopes`);
  // sedge all along the shore but where a place or a road comes down to it
  let [shore, free] = [0, 0];
  for (let a = 0; a < 6.28; a += 0.05) {
    const [x, z] = [land.lake.x + Math.cos(a) * (land.lake.r + 12), land.lake.z + Math.sin(a) * (land.lake.r + 12)];
    if (PADS.some((p) => Math.hypot(x - p.x, z - p.z) < 1.3 * p.r) || land.roads.some((r) => r.points.some(([px, pz]) => Math.hypot(px - x, pz - z) < 11))) continue;
    free++;
    if (f.at(x, z) > 0.3) shore++;
  }
  ok(free > 50 && shore > 0.8 * free, `sedge on ${shore} of ${free} free points of the shore`);
});

test('grass: tufts stand on the land where the field grows them, and none on a cliff', async () => {
  const land = await theLand();
  // a meadow well above height 0, so tufts left at 0 would not show
  const m = await meadow(20);
  ok(m.v > 0.3, `the best meadow patch ${m.v.toFixed(2)} at ${m.x}, ${m.z}`);
  const g = gl();
  const grass = createGrass(THREE, land);
  const here = tufts(frame(g, grass, { pos: [m.x, land.height(m.x, m.z) + 0.3, m.z], yaw: m.yaw, pitch: -0.1 }));
  // a steep face, looked at from 6 m out
  let c = null;
  for (let z = -1600; z <= 1600 && !c; z += 24)
    for (let x = -1600; x <= 1600 && !c; x += 24)
      if (land.slope(x, z) > 0.9 && land.slope(x + 6, z) > 0.9) c = { x, z };
  const [nx, , nz] = land.normal(c.x, c.z);
  const ex = c.x + nx * 6;
  const ez = c.z + nz * 6;
  const cliff = tufts(frame(g, grass, { pos: [ex, land.height(c.x, c.z) + 1, ez], yaw: Math.atan2(nx, nz), pitch: -0.3 }));
  grass.dispose();
  g.done();
  ok(here > 150, `${here} grass pixels in the meadow`);
  eq(cliff, 0, 'grass pixels on the cliff face');
});

test('grass: sways in the wind, stands still in calm air and when still', async () => {
  const land = await theLand();
  const m = await meadow();
  const g = gl();
  const grass = createGrass(THREE, land);
  const pos = [m.x, land.height(m.x, m.z) + 0.3, m.z];
  const diff = (a, b) => {
    let n = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
    return n;
  };
  const windy = diff(frame(g, grass, { pos, yaw: m.yaw, pitch: -0.1, t: 0, wind: 1 }), frame(g, grass, { pos, yaw: m.yaw, pitch: -0.1, t: 1.3, wind: 1 }));
  const calm = diff(frame(g, grass, { pos, yaw: m.yaw, pitch: -0.1, t: 0, wind: 0 }), frame(g, grass, { pos, yaw: m.yaw, pitch: -0.1, t: 1.3, wind: 0 }));
  const still = diff(frame(g, grass, { pos, yaw: m.yaw, pitch: -0.1, t: 0, wind: 1, still: true }), frame(g, grass, { pos, yaw: m.yaw, pitch: -0.1, t: 1.3, wind: 1, still: true }));
  grass.dispose();
  g.done();
  ok(windy > 60, `${windy} pixels moved in the wind`);
  eq(calm, 0, 'pixels moved in calm air');
  eq(still, 0, 'pixels moved when still');
});

test('grass: only within reach of the camera, within a triangle budget, and it lets go of its GPU memory', async () => {
  const land = await theLand();
  const m = await meadow();
  const g = gl();
  const grass = createGrass(THREE, land);
  ok(GRASS.reach >= 35 && GRASS.reach <= 60, `reach ${GRASS.reach} m`);
  ok(grass.stats.tris < 250000, `${grass.stats.tris} triangles`);
  // from 12 m over the higher of the meadow and the ground below the camera its tufts show; from far away above it, none
  const cx = m.x - 14 * m.dx;
  const cz = m.z - 14 * m.dz;
  const cy = Math.max(land.height(m.x, m.z), land.height(cx, cz)) + 12;
  const close = tufts(frame(g, grass, { pos: [cx, cy, cz], yaw: m.yaw, pitch: -0.7 }));
  const away = [m.x + 400, land.height(m.x, m.z) + 12, m.z + 14];
  grass.update({ pos: away, t: 0, wind: 0 });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8a96a4);
  scene.add(new THREE.HemisphereLight(0x9db4d0, 0x48505a, 2.8), grass.group);
  const cam = new THREE.PerspectiveCamera(60, W / H, 0.05, 2000);
  cam.rotation.order = 'YXZ';
  cam.position.set(cx, cy, cz);
  cam.rotation.set(-0.7, m.yaw, 0);
  g.renderer.render(scene, cam);
  const left = tufts(pixels(g.canvas));
  grass.dispose();
  ok(g.renderer.info.memory.geometries === 0, `${g.renderer.info.memory.geometries} geometries left`);
  ok(g.renderer.info.memory.textures === 0, `${g.renderer.info.memory.textures} textures left`);
  g.done();
  ok(close > 150, `${close} grass pixels seen from above`);
  eq(left, 0, 'grass pixels when the camera is 400 m away');
});

test('grass: tufts out of view or where none grows are left out, and the picture is the same', async () => {
  const land = await theLand();
  const m = await meadow();
  const g = gl();
  const grass = createGrass(THREE, land);
  const all = () => grass.group.children.reduce((a, q) => a + q.geometry.instanceCount, 0);
  const pos = [m.x, land.height(m.x, m.z) + 0.3, m.z];
  const worst = [];
  for (const turn of [0, 0.13, 2, 4]) {
    const yaw = m.yaw + turn;
    const whole = frame(g, grass, { pos, yaw, pitch: -0.1 });
    const n = all();
    const part = frame(g, grass, { pos, yaw, pitch: -0.1, look: { yaw, half: 0.75 } });
    let off = 0;
    for (let i = 0; i < whole.length; i += 4) if (Math.abs(whole[i] - part[i]) > 2) off++;
    worst.push([off, all(), n]);
  }
  grass.dispose();
  g.done();
  ok(worst.every(([off, few, n]) => off === 0 && few < 0.45 * 8100 && few <= n), worst.join(' | '));
});

test('grass: 4 tuft models', async () => {
  const grass = createGrass(THREE, await theLand());
  const ms = grass.group.children;
  eq(ms.length, 4);
  eq(new Set(ms.map((m) => m.geometry.attributes.position.count)).size, 4, 'distinct models');
  const grid = Math.ceil((2 * GRASS.reach) / GRASS.spacing);
  eq(ms.reduce((a, m) => a + m.geometry.instanceCount, 0), grid * grid, 'one lattice between them');
  const redness = ms.map((m) => {
    const c = m.geometry.attributes.color.array;
    let r = 0;
    let b = 0;
    for (let i = 0; i < c.length; i += 3) (r += c[i]), (b += c[i + 2]);
    return r / b;
  });
  ok(Math.max(...redness) > 1.3, `a red-stemmed shrub: ${redness.map((v) => v.toFixed(2))}`);
  grass.dispose();
});

test('grass: small dark tufts in bunches by the trees and round the places, none out in the open', async () => {
  const land = await theLand();
  const f = await theField();
  const pad = (x, z) => Math.min(...PADS.map((p) => Math.hypot(x - p.x, z - p.z) - 1.15 * p.r));
  const sum = { open: [0, 0], edge: [0, 0], ring: [0, 0] };
  for (let z = -1800; z <= 1800; z += 10)
    for (let x = -1800; x <= 1800; x += 10) {
      if (land.slope(x, z) > 0.4 || land.height(x, z) > 300) continue;
      const forest = land.mask(x, z)[2];
      const d = pad(x, z);
      const shore = Math.hypot(x - land.lake.x, z - land.lake.z) - land.lake.r;
      const k = forest < 0.02 && d > 80 && shore > 40 ? 'open' : forest > 0.15 && forest < 0.5 ? 'edge' : d > 5 && d < 25 ? 'ring' : null;
      if (k) sum[k] = [sum[k][0] + f.at(x, z), sum[k][1] + 1];
    }
  const mean = (k) => sum[k][0] / sum[k][1];
  ok(mean('open') < 0.01, `open ground ${mean('open').toFixed(3)}`);
  ok(mean('edge') > 0.08, `forest edges ${mean('edge').toFixed(3)}`);
  ok(mean('ring') > 0.08, `round the places ${mean('ring').toFixed(3)}`);
  // on flat ground, from 0.5 m, looking level along the grass: no tuft reaches the eye
  const m = await meadow(20);
  const flat = new THREE.DataTexture(new Float32Array(land.res * land.res), land.res, land.res, THREE.RedFormat, THREE.FloatType);
  flat.needsUpdate = true;
  const g = gl();
  const grass = createGrass(THREE, land, { height: flat });
  const d = frame(g, grass, { pos: [m.x, 0.5, m.z], yaw: m.yaw });
  grass.dispose();
  flat.dispose();
  g.done();
  let above = 0;
  let below = 0;
  let L = 0;
  for (let y = 0; y < H; y++)
    for (let x = W / 2 - 30; x < W / 2 + 30; x++) {
      const i = (y * W + x) * 4;
      if (Math.abs(d[i] - BG[0]) + Math.abs(d[i + 1] - BG[1]) + Math.abs(d[i + 2] - BG[2]) <= 6) continue;
      if (y < H / 2 - 2) above++;
      else if (y > H / 2 + 2) {
        below++;
        L += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      }
    }
  ok(below > 50 && above < 0.03 * below, `${above} tuft pixels above the eye, ${below} below`);
  ok(L / below < 0.42, `dark: ${(L / below).toFixed(3)}`);
});

test('grass: frosted, pale and taller beds round the lake', async () => {
  const land = await theLand();
  const f = await theField();
  const k = land.lake;
  // the thickest sedge on the shore
  let best = { v: -1 };
  for (let a = 0; a < 6.28; a += 0.05) {
    const [x, z] = [k.x + (k.r + 14) * Math.cos(a), k.z + (k.r + 14) * Math.sin(a)];
    const v = [-6, 0, 6].reduce((s, q) => s + f.at(x + q, z) + f.at(x, z + q), 0);
    if (v > best.v) best = { v, x, z, a };
  }
  const g = gl();
  const grass = createGrass(THREE, land);
  const look = ({ x, z, yaw }) => {
    const d = frame(g, grass, { pos: [x, land.height(x, z) + 1.6, z], yaw, pitch: -0.35 });
    let [n, L] = [0, 0];
    for (let i = 0; i < d.length; i += 4) {
      if (Math.abs(d[i] - BG[0]) + Math.abs(d[i + 1] - BG[1]) + Math.abs(d[i + 2] - BG[2]) <= 6) continue;
      n++;
      L += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    }
    return { n, L: L / Math.max(1, n) };
  };
  const shore = look({ x: best.x, z: best.z, yaw: -best.a });
  const field = look(await meadow(20));
  grass.dispose();
  g.done();
  ok(shore.n > 200, `${shore.n} px of shore grass`);
  ok(shore.L > 1.5 * field.L, `frost ${shore.L.toFixed(3)} against ${field.L.toFixed(3)} in the meadow`);
});
