import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { planForest, trunkRadius } from '../../src/world/forest.js';
import { SITES, PLANTED, YULE, FIRS_OUT, siteToWorld } from '../../src/world/sites.js';
import { HOMES } from '../../src/world/homes.js';

let landP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));
let planP = null;
const thePlan = async () => (planP ??= planForest(await theLand()));
const STEEP = (42 * Math.PI) / 180;
const PADS = [...SITES.map((s) => ({ x: s.x, z: s.z, r: s.r })), { x: 0, z: 0, r: 30 }];

test('forest: the same seed grows the same forest, and another seed another', async () => {
  const land = await theLand();
  const a = await thePlan();
  const b = planForest(land);
  const c = planForest(land, { seed: 7 });
  eq(a.count, b.count);
  ok(a.data.every((v, i) => v === b.data[i]), 'the same trees');
  ok(c.count !== a.count || c.data.some((v, i) => v !== a.data[i]), 'another seed, another forest');
});

test('forest: between 65k and 90k trees, a few of them dead', async () => {
  const p = await thePlan();
  ok(p.count >= 65000 && p.count <= 90000, `${p.count} trees`);
  let dead = 0;
  for (let i = 0; i < p.count; i++) if ([6, 7, 11].includes(p.data[i * 6 + 5])) dead++;
  ok(dead / p.count > 0.02 && dead / p.count < 0.15, `${dead} dead of ${p.count}`);
  for (let i = 0; i < p.count; i++) ok(p.data[i * 6 + 4] >= 1.2 && p.data[i * 6 + 4] <= 30, `a tree ${p.data[i * 6 + 4]} m tall`);
});

test('forest: trees crowd where the mask is dense and thin out where it is sparse', async () => {
  const land = await theLand();
  const p = await thePlan();
  const C = 20;
  const n = Math.ceil(land.size / C);
  const cnt = new Uint16Array(n * n);
  for (let i = 0; i < p.count; i++) cnt[Math.floor((p.data[i * 6 + 2] + land.size / 2) / C) * n + Math.floor((p.data[i * 6] + land.size / 2) / C)]++;
  const dense = [0, 0];
  const sparse = [0, 0];
  for (let cz = 0; cz < n; cz++)
    for (let cx = 0; cx < n; cx++) {
      const b = land.mask(-land.size / 2 + (cx + 0.5) * C, -land.size / 2 + (cz + 0.5) * C)[2];
      const into = b > 0.8 ? dense : b > 0.1 && b < 0.3 ? sparse : null;
      if (into) (into[0] += cnt[cz * n + cx]), into[1]++;
    }
  const d = dense[0] / dense[1];
  const s = sparse[0] / sparse[1];
  ok(d > 6, `${d.toFixed(2)} trees to 400 m² in dense forest`);
  ok(d >= 4 * s, `dense ${d.toFixed(2)} vs sparse ${s.toFixed(2)}`);
});

test('forest: no tree on steep ground, on a place or on the landing', async () => {
  const land = await theLand();
  const p = await thePlan();
  const planted = [...SITES.flatMap((s) => (PLANTED[s.id] ?? []).map(([a, b]) => siteToWorld(s, a, b))), siteToWorld(SITES.find((s) => s.id === 'chapel'), YULE[0], YULE[1]), ...[...SITES, ...HOMES].flatMap((s) => (FIRS_OUT[s.id] ?? s.firs ?? []).map(([a, b]) => siteToWorld(s, a, b)))];
  let steep = 0;
  let padded = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.data[i * 6];
    const z = p.data[i * 6 + 2];
    if (land.slope(x, z) > STEEP) steep++;
    if (PADS.some((q) => Math.hypot(x - q.x, z - q.z) < 1.15 * q.r) && !planted.some(([a, b]) => Math.hypot(a - x, b - z) < 0.1)) padded++;
  }
  eq(steep, 0, 'trees on steep ground');
  eq(padded, 0, 'trees on a pad');
});

test('forest: each tree stands on the land, its foot sunk 0.3 m', async () => {
  const land = await theLand();
  const p = await thePlan();
  let worst = 0;
  for (let i = 0; i < p.count; i += 7) worst = Math.max(worst, Math.abs(p.data[i * 6 + 1] - (land.height(p.data[i * 6], p.data[i * 6 + 2]) - 0.3)));
  ok(worst < 1e-3, `worst ${worst.toFixed(5)} m`);
});

test('forest: trees on sharp crests are kept, and each far one stands on the ground as it is drawn from where you are', async () => {
  const { createTerrain } = await import('../../src/world/terrain.js');
  const land = await theLand();
  const p = await thePlan();
  // the ground as drawn from afar: a height every step metres, flat between
  const drawn = (x, z, step) => {
    const [i, j] = [x, z].map((v) => Math.floor((v + land.size / 2) / step) * step - land.size / 2);
    const [fx, fz] = [(x - i) / step, (z - j) / step];
    const [a, b, c, d] = [[i, j], [i, j + step], [i + step, j + step], [i + step, j]].map((q) => land.height(...q));
    return fx + fz <= 1 ? a + fx * (d - a) + fz * (b - a) : c + (1 - fx) * (b - c) + (1 - fz) * (d - c);
  };
  let crests = 0;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = p.data.subarray(i * 6, i * 6 + 3);
    if (y + 0.3 - drawn(x, z, 32) > 6) crests++;
  }
  ok(crests > 300, `${crests} trees on crests the far ground cuts off`);
  const g = gl();
  const t = createTerrain(THREE, land);
  const forest = createForest(THREE, land, p, { renderer: g.renderer, ground: t.drawn });
  const card = forest.group.children.find((m) => m.geometry.getAttribute('aTree')).geometry;
  // one place after another, so ground turns finer and coarser again
  for (const [x, z] of [[0, 0], [1200, -900], [-300, 200]]) {
    t.update({ x, z });
    forest.update([x, land.height(x, z) + 1.1, z]);
    const [tree, up] = [card.getAttribute('aTree'), card.getAttribute('aUp')];
    let [off, moved] = [0, 0];
    for (let i = 0; i < p.count; i++) {
      const [a, b] = [tree.getX(i), tree.getZ(i)];
      off = Math.max(off, Math.abs(tree.getY(i) + (up?.getX(i) ?? 0) + 0.3 - drawn(a, b, t.spacingAt(a, b))));
      if (Math.abs(up?.getX(i) ?? 0) > 1) moved++;
    }
    ok(off < 0.05, `from ${x}, ${z} the worst stands ${off.toFixed(2)} m off`);
    ok(moved > 300, `${moved} moved with their ground`);
  }
  forest.dispose();
  t.dispose();
  g.done();
});

test('forest: near(x, z, r) lists exactly the trunks within r, with their radius', async () => {
  const p = await thePlan();
  let a = 5;
  const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  const spots = [[-235, -86], ...Array.from({ length: 19 }, () => [(rnd() - 0.5) * 4000, (rnd() - 0.5) * 4000])];
  for (let k = 0; k < p.count && spots.length < 30; k += 997) spots.push([p.data[k * 6] + 1, p.data[k * 6 + 2] - 2]);
  let seen = 0;
  for (const [x, z] of spots)
    for (const r of [2, 7, 40]) {
      const want = [];
      for (let i = 0; i < p.count; i++) if (Math.hypot(p.data[i * 6] - x, p.data[i * 6 + 2] - z) <= r) want.push(`${p.data[i * 6]},${p.data[i * 6 + 2]}`);
      const got = p.near(x, z, r);
      eq(got.map((t) => `${t.x},${t.z}`).sort().join(' '), want.sort().join(' '), `near ${x.toFixed(0)}, ${z.toFixed(0)} within ${r} m`);
      for (const t of got) eq(t.r, trunkRadius(p.data[t.i * 6 + 4]), 'the trunk radius');
      seen += got.length;
    }
  ok(seen > 20, `${seen} trunks found`);
});

// drawing the forest: a renderer that keeps its pixels, and a lit scene round the forest's group
const THREE = await import('three');
const { createForest } = await import('../../src/world/forest.js');
const W = 240;
const H = 150;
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
const lum = (d, i) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
// one tree of a kind, h metres tall, standing at (x, z) on the land
const oneTree = (land, x, z, h, kind) => ({ count: 1, data: Float32Array.of(x, land.height(x, z) - 0.3, z, 0.4, h, kind), near: (px, pz, r) => (Math.hypot(px - x, pz - z) <= r ? [{ i: 0, x, z, r: trunkRadius(h) }] : []) });
// a still frame of the forest alone, lit by a low warm sun and a blue sky, against a grey sky
function shot(g, forest, pos, yaw, pitch) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8a96a4);
  scene.add(new THREE.HemisphereLight(0x9db4d0, 0x48505a, 2.8));
  const sun = new THREE.DirectionalLight(0xffc890, 4.4);
  sun.position.set(0.43, 0.39, 0.81);
  scene.add(sun, forest.group);
  const cam = new THREE.PerspectiveCamera(60, W / H, 0.1, 9000);
  cam.rotation.order = 'YXZ';
  cam.position.set(...pos);
  cam.rotation.set(pitch, yaw, 0);
  forest.update(pos);
  g.renderer.render(scene, cam);
  scene.remove(forest.group);
  return pixels(g.canvas);
}

test('forest: a living tree shows dark green needles with snow on its upper boughs and a trunk below', async () => {
  const land = await theLand();
  for (const kind of [0, 1, 2, 3, 4, 5]) {
    const g = gl();
    const forest = createForest(THREE, land, oneTree(land, 200, 20, 16, kind), { renderer: g.renderer });
    const y = land.height(200, 20);
    const d = shot(g, forest, [200, y + 8, 34], 0, 0);
    forest.dispose();
    g.done();
    let needles = 0;
    let snow = 0;
    let sky = 0;
    for (let i = 0; i < W * H; i++) {
      const r = d[i * 4] / 255;
      const gg = d[i * 4 + 1] / 255;
      const b = d[i * 4 + 2] / 255;
      const l = lum(d, i * 4);
      if (Math.abs(r - 0x8a / 255) < 0.01 && Math.abs(gg - 0x96 / 255) < 0.01 && Math.abs(b - 0xa4 / 255) < 0.01) sky++;
      else if (l < 0.3 && gg >= r && gg >= b - 0.02) needles++;
      else if (l > 0.7) snow++;
    }
    const tree = W * H - sky;
    ok(tree > 0.045 * W * H, `kind ${kind}: the tree fills ${(tree / (W * H)).toFixed(3)} of the frame`);
    ok(needles > 0.3 * tree, `kind ${kind}: ${needles} needle pixels of ${tree}`);
    ok(snow > 0.06 * tree && snow < 0.5 * tree, `kind ${kind}: ${snow} snowy pixels of ${tree}`);
  }
});

test('forest: a dead snag is bare grey wood, no needles', async () => {
  const land = await theLand();
  for (const dead of [0, 1]) {
    const g = gl();
    const forest = createForest(THREE, land, oneTree(land, 200, 20, 16, 6 + dead), { renderer: g.renderer });
    const d = shot(g, forest, [200, land.height(200, 20) + 8, 34], 0, 0);
    forest.dispose();
    g.done();
    let wood = 0;
    let green = 0;
    for (let i = 0; i < W * H; i++) {
      const r = d[i * 4] / 255;
      const gg = d[i * 4 + 1] / 255;
      const b = d[i * 4 + 2] / 255;
      if (Math.abs(r - 0x8a / 255) < 0.01 && Math.abs(gg - 0x96 / 255) < 0.01 && Math.abs(b - 0xa4 / 255) < 0.01) continue;
      if (gg > r + 0.03 && gg > b) green++;
      else wood++;
    }
    ok(wood > 150, `${wood} wood pixels`);
    ok(green < 0.05 * wood, `${green} green pixels`);
  }
});

test('forest: near trees are meshes and far ones impostors, each tree drawn once, within a triangle budget', async () => {
  const land = await theLand();
  const plan = await thePlan();
  const g = gl();
  const forest = createForest(THREE, land, plan, { renderer: g.renderer });
  const pos = [-200, land.height(-200, -70) + 1.1, -70];
  forest.update(pos);
  const s = forest.stats;
  ok(s.near > 40, `${s.near} near trees`);
  eq(s.near + s.far, plan.count, 'every tree drawn once');
  const within = plan.near(pos[0], pos[2], 70).length;
  ok(s.near >= within, `${s.near} meshes cover the ${within} trees within 70 m`);
  ok(s.tris < 600000, `${s.tris} triangles`);
  shot(g, forest, pos, 0, 0);
  forest.dispose();
  ok(g.renderer.info.memory.geometries === 0, `${g.renderer.info.memory.geometries} geometries left`);
  ok(g.renderer.info.memory.textures <= 1, `${g.renderer.info.memory.textures} textures left`);
  g.done();
});

test('forest: trees behind you are not drawn, but still cast their shadows', async () => {
  const land = await theLand();
  const g = gl();
  const forest = createForest(THREE, land, await thePlan(), { renderer: g.renderer });
  const pos = [-200, land.height(-200, -70) + 1.1, -70];
  const meshes = () => forest.group.children.filter((m) => m.isInstancedMesh);
  const n = (pass) => meshes().reduce((a, m) => (m[pass](), a + m.count), 0);
  for (const yaw of [0, 1.6, 3.1]) {
    forest.update(pos, { yaw, half: 0.9 });
    const [seen, cast] = [n('onBeforeRender'), n('onBeforeShadow')];
    eq(cast, forest.stats.near, 'all cast');
    ok(seen < 0.75 * cast && seen > 0.1 * cast, `${seen} of ${cast} drawn at ${yaw}`);
    // every tree left out stands outside the view or is all picture by then, and none of those is drawn
    for (const m of meshes()) {
      m.onBeforeRender();
      for (let i = 0; i < m.count; i++) ok(Math.hypot(m.instanceMatrix.array[i * 16 + 12] - pos[0], m.instanceMatrix.array[i * 16 + 14] - pos[2]) < 72, 'a tree drawn that nobody sees');
      for (let i = m.count; i < forest.stats.near && i < m.userData.all; i++) {
        const [dx, dz] = [m.instanceMatrix.array[i * 16 + 12] - pos[0], m.instanceMatrix.array[i * 16 + 14] - pos[2]];
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(-dx, -dz) - yaw), Math.cos(Math.atan2(-dx, -dz) - yaw)));
        if (off < 0.9 && Math.hypot(dx, dz) < 70) throw new Error(`a tree at ${off.toFixed(2)} rad left out`);
      }
    }
  }
  forest.dispose();
  g.done();
});

test('forest: a far wooded slope shows through calm air as dark trees', async () => {
  const land = await theLand();
  const plan = await thePlan();
  const g = gl();
  const forest = createForest(THREE, land, plan, { renderer: g.renderer });
  const pos = [-200, land.height(-200, -70) + 1.1, -70];
  const near = new Set(plan.near(pos[0], pos[2], 130).map((t) => t.i));
  // the densest far patch: trees 300–900 m away, the direction most of them lie in
  const bins = new Array(72).fill(0);
  for (let i = 0; i < plan.count; i++) {
    if (near.has(i)) continue;
    const dx = plan.data[i * 6] - pos[0];
    const dz = plan.data[i * 6 + 2] - pos[2];
    const dist = Math.hypot(dx, dz);
    if (dist > 300 && dist < 900) bins[(Math.floor(((Math.atan2(-dx, -dz) + 2 * Math.PI) % (2 * Math.PI)) / ((5 * Math.PI) / 180)) + 72) % 72]++;
  }
  const best = bins.indexOf(Math.max(...bins));
  // the impostors alone, with the trees near the camera hidden
  forest.update(pos);
  forest.group.children.filter((c) => c.isInstancedMesh).forEach((m) => (m.visible = false));
  const d = shot(g, forest, pos, ((best + 0.5) * 5 * Math.PI) / 180, 0.05);
  forest.dispose();
  g.done();
  let dark = 0;
  for (let i = 0; i < W * H; i++) if (lum(d, i * 4) < 0.35) dark++;
  ok(dark > 200, `${dark} dark impostor pixels toward ${best * 5}°`);
});

test('forest: a tree drawn as a mesh has no impostor standing in it, and one stands in from 150 m', async () => {
  const land = await theLand();
  const g = gl();
  const forest = createForest(THREE, land, oneTree(land, 200, 20, 16, 0), { renderer: g.renderer });
  const pos = [200, land.height(200, 20) + 8, 34];
  const solid = (d) => {
    let n = 0;
    for (let i = 0; i < W * H; i++) if (Math.abs(d[i * 4] - 0x8a) > 2 || Math.abs(d[i * 4 + 1] - 0x96) > 2 || Math.abs(d[i * 4 + 2] - 0xa4) > 2) n++;
    return n;
  };
  const meshes = forest.group.children.filter((c) => c.isInstancedMesh);
  forest.update(pos);
  meshes.forEach((m) => (m.visible = false));
  const hidden = solid(shot(g, forest, pos, 0, 0));
  // from 150 m away the tree is left to its impostor
  const away = [200, land.height(200, 170) + 8, 170];
  forest.update(away);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8a96a4);
  scene.add(new THREE.HemisphereLight(0x9db4d0, 0x48505a, 2.8), forest.group);
  const eye = new THREE.PerspectiveCamera(60, W / H, 0.1, 9000);
  eye.position.set(...away);
  g.renderer.render(scene, eye);
  const stand = solid(pixels(g.canvas));
  forest.dispose();
  g.done();
  eq(hidden, 0, 'impostor pixels under a mesh tree');
  ok(stand > 20, `${stand} impostor pixels from 150 m`);
});

test('forest: saplings, squash, lean', async () => {
  const land = await theLand();
  const p = await thePlan();
  let young = 0;
  for (let i = 0; i < p.count; i++) if (p.data[i * 6 + 4] < 4) young++;
  ok(young > 0.06 * p.count && young < 0.25 * p.count, `${young} saplings of ${p.count}`);
  const g = gl();
  const forest = createForest(THREE, land, p, { renderer: g.renderer });
  forest.update([-200, land.height(-200, -70) + 1.1, -70]);
  const m4 = new THREE.Matrix4();
  const wide = [];
  const tilt = [];
  for (const m of forest.group.children)
    if (m.isInstancedMesh)
      for (let n = 0; n < m.count; n++) {
        const e = m.getMatrixAt(n, m4).elements;
        const up = Math.hypot(e[4], e[5], e[6]);
        wide.push(Math.hypot(e[0], e[1], e[2]) / up);
        tilt.push(Math.acos(e[5] / up));
      }
  forest.dispose();
  g.done();
  const lo = Math.min(...wide);
  const hi = Math.max(...wide);
  ok(hi - lo > 0.3, `width/height ${lo.toFixed(2)}..${hi.toFixed(2)}`);
  ok(Math.max(...tilt) > 0.04 && Math.max(...tilt) < 0.1, `lean to ${Math.max(...tilt).toFixed(3)} rad`);
});

test('forest: mesh and card crossfade', async () => {
  const land = await theLand();
  const g = gl();
  const forest = createForest(THREE, land, oneTree(land, 200, 20, 16, 0), { renderer: g.renderer });
  const pos = [200, land.height(200, 80) + 8, 80];
  forest.update(pos);
  const px = (d) => {
    let n = 0;
    for (let i = 0; i < W * H; i++) if (Math.abs(d[i * 4] - 0x8a) > 2 || Math.abs(d[i * 4 + 1] - 0x96) > 2 || Math.abs(d[i * 4 + 2] - 0xa4) > 2) n++;
    return n;
  };
  const show = (mesh) => forest.group.children.forEach((c) => (c.visible = Boolean(c.isInstancedMesh) === mesh));
  show(false);
  const card = px(shot(g, forest, pos, 0, 0));
  show(true);
  const mesh = px(shot(g, forest, pos, 0, 0));
  forest.dispose();
  g.done();
  ok(card > 5 && mesh > 5, `at 60 m: card ${card} px, mesh ${mesh} px`);
});

test('forest: cards as bright as meshes', async () => {
  const land = await theLand();
  const g = gl();
  const [x, z] = [200, 20];
  const y = land.height(x, z);
  const forest = createForest(THREE, land, oneTree(land, x, z, 16, 0), { renderer: g.renderer });
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffc890, 4.4);
  sun.position.set(x, y + 60, z + 100);
  sun.target.position.set(x, y, z);
  // near trees shade themselves in the shadow map
  g.renderer.shadowMap.enabled = true;
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 60, far: 180 });
  scene.add(new THREE.HemisphereLight(0x9db4d0, 0x48505a, 2.8), sun, sun.target, forest.group);
  const eye = new THREE.PerspectiveCamera(12, W / H, 0.1, 9000);
  const lum = (mesh) => {
    const d0 = mesh ? 70 : 110;
    eye.fov = 12 * 70 / d0;
    eye.updateProjectionMatrix();
    eye.position.set(x, y + 6, z + d0);
    eye.lookAt(x, y + 8, z);
    forest.update(eye.position.toArray());
    g.renderer.render(scene, eye);
    const d = pixels(g.canvas);
    let n = 0, s = 0;
    for (let i = 0; i < W * H; i++) if (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2] > 0) (n++, (s += d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]));
    return s / Math.max(n, 1) / 3;
  };
  const mesh = lum(true);
  const card = lum(false);
  forest.dispose();
  g.done();
  ok(Math.abs(card / mesh - 1) < 0.2, `card ${card.toFixed(0)} vs mesh ${mesh.toFixed(0)}`);
});

test('forest: round trunks', async () => {
  const { makeTrees } = await import('../../src/world/trees.js');
  const { geometries } = makeTrees(THREE);
  const sides = geometries.map((g) => {
    // the trunk is built first: its foot ring is the first run of vertices at one height
    const p = g.attributes.position;
    let n = 0;
    while (Math.abs(p.getY(n) - p.getY(0)) < 1e-4) n++;
    return n - 1;
  });
  const tris = geometries.map((g) => g.index.count / 3);
  geometries.forEach((g) => g.dispose());
  ok(sides.every((s) => s >= 8), `trunk sides ${sides}`);
  ok(tris.every((t) => t < 2400), `triangles ${tris}`);
});

test('forest: trees are drawn after what is solid, so the hidden ones cost nothing', async () => {
  const land = await loadLand('/Assets/World/land/');
  const g = gl();
  const forest = createForest(THREE, land, planForest(land), { renderer: g.renderer });
  forest.update([-60, 0, 185]);
  const orders = [];
  forest.group.traverse((m) => m.isMesh && orders.push(m.renderOrder));
  forest.dispose();
  g.done();
  ok(orders.length > 3 && orders.every((v) => v > 0 && v < 0.5), `orders ${[...new Set(orders)]}`);
});

test('forest: a dense wood of tall trees stands close round the chapel, none in its path, walls or graves', async () => {
  const { SITES, worldToSite, GRAVES } = await import('../../src/world/sites.js');
  const { YARD, lane } = await import('../../src/world/graves.js');
  const land = await theLand();
  const { data: f, count } = await thePlan();
  const s = SITES.find((q) => q.id === 'chapel');
  let [close, round] = [0, 0];
  const bad = [];
  for (let i = 0; i < count * 6; i += 6) {
    const [a, b] = worldToSite(s, f[i], f[i + 2]);
    const d = Math.hypot(a, b);
    if (d < 32 && f[i + 4] > 10) close++;
    if (d >= 32 && d < 70 && f[i + 4] > 6) round++;
    if (d > 40) continue;
    if (Math.abs(a) < 7.6 && b > -19 && b < 7 || (Math.abs(a) < 3 && b > 6 && b < 40) || (a > -30 && a < 3 && Math.abs(b - 16.3) < 1.5) || GRAVES.some(([x, z]) => Math.hypot(x - a, z - b) < 1.1)) bad.push(`${a.toFixed(1)},${b.toFixed(1)}`);
  }
  ok(close >= 28 && round > 170, `${close} by it, ${round} round it`);
  eq(bad.length, 0, `in the way: ${bad}`);
});
