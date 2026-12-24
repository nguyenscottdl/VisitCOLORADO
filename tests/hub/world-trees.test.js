import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { planForest, createForest } from '../../src/world/forest.js';
import { makeTrees, KIND, ATLAS } from '../../src/world/trees.js';

const THREE = await import('three');
let landP = null;
let planP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));
const thePlan = () => (planP ??= theLand().then((l) => planForest(l)));
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

test('trees: 12 models, each within its card, all in use', async () => {
  const { geometries, spans } = makeTrees(THREE);
  eq(geometries.length, 12);
  eq(new Set(geometries.map((g) => g.attributes.position.count)).size, 12, 'distinct models');
  geometries.forEach((g, k) => {
    g.computeBoundingBox();
    const b = g.boundingBox;
    ok(b.max.y > (k === KIND.wreck ? 0.4 : 0.85) && b.max.y < 1.02, `model ${k} is ${b.max.y.toFixed(2)} tall`);
    const wide = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z);
    ok(wide <= spans[k] * 1.15, `model ${k}: ${wide.toFixed(2)} wide, card ${spans[k]}`);
    g.dispose();
  });
  const p = await thePlan();
  const used = new Array(12).fill(0);
  for (let i = 0; i < p.count; i++) used[p.data[i * 6 + 5]]++;
  ok(used.slice(0, 10).every((n) => n > 0.005 * p.count), `per kind ${used}`);
  ok(used[KIND.giant] > 20 && used[KIND.giant] < 400, `${used[KIND.giant]} giants`);
  ok(used[KIND.wreck] > 40, `${used[KIND.wreck]} broken trunks`);
});

test('trees: tall spruces in the deep woods, birches in stands, giants in the open, none on a road', async () => {
  const land = await theLand();
  const p = await thePlan();
  const of = (k) => {
    const out = [];
    for (let i = 0; i < p.count; i++) if (p.data[i * 6 + 5] === k) out.push([p.data[i * 6], p.data[i * 6 + 2], p.data[i * 6 + 4]]);
    return out;
  };
  const cover = (list) => mean(list.map(([x, z]) => land.mask(x, z)[2]));
  const tall = of(KIND.tall);
  const birch = of(KIND.birch);
  const giant = of(KIND.giant);
  ok(cover(tall) > 0.6, `tall spruces in cover ${cover(tall).toFixed(2)}`);
  ok(mean(tall.map((t) => t[2])) > 18, `${mean(tall.map((t) => t[2])).toFixed(1)} m tall`);
  const near = birch.filter(([x, z], i) => birch.some(([a, b], j) => j !== i && Math.hypot(a - x, b - z) < 12)).length;
  ok(near > 0.75 * birch.length, `${near} of ${birch.length} birches in stands`);
  ok(cover(giant) < 0.35, `giants in cover ${cover(giant).toFixed(2)}`);
  let on = 0;
  for (const road of land.roads) for (const [x, z] of road.points) on += p.near(x, z, 3).length;
  eq(on, 0, 'trees on the roads');
});

test('trees: the trunk reaches up into the tip, no tuft hangs on its own', () => {
  const { geometries } = makeTrees(THREE);
  geometries.forEach((g, i) => {
    const [p, uv] = [g.attributes.position, g.attributes.uv];
    let [wood, needles] = [0, 0];
    for (let k = 0; k < p.count; k++) {
      if (uv.getY(k) < ATLAS.needles[0] - 0.005) wood = Math.max(wood, p.getY(k));
      else needles = Math.max(needles, p.getY(k));
    }
    ok(wood > needles - 0.02, `tree ${i}: wood to ${wood.toFixed(2)}, needles to ${needles.toFixed(2)}`);
  });
});

test('trees: a birch is white with dark bands', async () => {
  const W = 240;
  const H = 150;
  const land = await theLand();
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  const [x, z] = [200, 20];
  const y = land.height(x, z);
  const one = { count: 1, data: Float32Array.of(x, y - 0.3, z, 0.4, 12, KIND.birch), near: (a, b, r) => (Math.hypot(a - x, b - z) <= r ? [{ i: 0, x, z, r: 0.3 }] : []) };
  const forest = createForest(THREE, land, one, { renderer });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8a96a4);
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(0.3, 0.5, 0.8);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x808080, 2), sun, forest.group);
  const cam = new THREE.PerspectiveCamera(60, W / H, 0.1, 9000);
  cam.position.set(x, y + 3, z + 4);
  forest.update(cam.position.toArray());
  renderer.render(scene, cam);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.drawImage(canvas, 0, 0);
  const d = g.getImageData(0, 0, W, H).data;
  forest.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  let white = 0;
  let dark = 0;
  for (let i = 0; i < d.length; i += 4) {
    const l = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    if (l > 0.75) white++;
    if (l < 0.35) dark++;
  }
  ok(white > 300, `${white} white pixels`);
  ok(dark > 40, `${dark} dark pixels`);
});
