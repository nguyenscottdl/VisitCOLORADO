import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { createTerrain } from '../../src/world/terrain.js';
import { skyAt, SUN_R, BODY_R } from '../../src/world/sky.js';

const THREE = await import('three');
const W = 240;
const H = 150;
let landP = null;
const land = () => (landP ??= loadLand('/Assets/World/land/'));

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
// the terrain lit by its own sun, seen from pos toward target
function view(L, t, pos, target, background = 0x9aa6b2) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);
  scene.add(t.group);
  scene.add(new THREE.HemisphereLight(0xc4ced8, 0x30353c, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1de, 2.2);
  sun.position.set(...L.sun);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(60, W / H, 0.1, 6000);
  camera.position.set(...pos);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  return { scene, camera };
}

test('terrain: the lake mirrors the sun or the big body only while it clears the mountains', async () => {
  const L = await land();
  const g = gl();
  const t = createTerrain(THREE, L);
  const { x, z, h } = L.lake;
  // the brightest of the ice, looking over it toward the light
  const glint = (time) => {
    const k = skyAt(time, { noon: L.sun });
    const [d, disc] = k.bodyI > k.sunI ? [k.body, BODY_R] : [k.sun, SUN_R];
    const flat = Math.hypot(d[0], d[2]);
    const [ux, uz] = [d[0] / flat, d[2] / flat];
    const eye = [x - 42 * ux, h + 1.7, z - 42 * uz];
    const v = view(L, t, eye, [eye[0] + 60 * ux, h - 6, eye[2] + 60 * uz]);
    const sun = v.scene.children.find((o) => o.isDirectionalLight);
    sun.position.set(...d).multiplyScalar(100);
    v.scene.children.find((o) => o.isHemisphereLight).intensity = 0.2;
    t.update({ x: eye[0], z: eye[2] });
    t.setLook({ baked: 0, lamp: new THREE.Vector3(...d).normalize(), disc });
    g.renderer.render(v.scene, v.camera);
    const p = pixels(g.canvas);
    let most = 0;
    for (let i = (W * H * 2) | 0; i < p.length; i += 4) most = Math.max(most, p[i + 1]);
    return most;
  };
  const [seen, sunBehind, bodyBehind, again] = [glint(0.45), glint(0.62), glint(0.75), glint(0.45)];
  t.dispose();
  g.done();
  ok(seen > 200 && again === seen, `in sight ${seen}, then ${again}`);
  ok(sunBehind < 0.75 * seen && bodyBehind < 0.75 * seen, `the sun behind a mountain ${sunBehind}, the body ${bodyBehind}`);
});

test('terrain: no cracks: straight down at 200 points within 300 m, on the floor and up a mountainside, the ground sits on land.height', async () => {
  const L = await land();
  const t = createTerrain(THREE, L);
  const ray = new THREE.Raycaster();
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // the landing, and the steepest ground within 900 m of it
  let steep = [0, 0];
  for (let x = -900; x <= 900; x += 20) for (let z = -900; z <= 900; z += 20) if (L.slope(x, z) > L.slope(...steep)) steep = [x, z];
  ok(L.slope(...steep) > 0.7, `a mountainside at ${steep}`);
  for (const [cx, cz] of [[0, 0], steep]) {
    t.update({ x: cx, z: cz });
    t.group.updateMatrixWorld(true);
    const pts = [[cx, cz], [cx + 0.5, cz - 0.5]];
    for (let k = -2; k <= 2; k++) pts.push([cx + k * 64, Math.round(cz / 256) * 256], [Math.round(cx / 256) * 256, cz + k * 64]);
    while (pts.length < 100) {
      const a = r() * Math.PI * 2;
      const d = 300 * Math.sqrt(r());
      pts.push([cx + d * Math.cos(a), cz + d * Math.sin(a)]);
    }
    let worst = 0;
    let at = null;
    for (const [x, z] of pts) {
      ray.set(new THREE.Vector3(x, 5000, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(t.group, true)[0];
      ok(hit, `the ray at ${x.toFixed(1)}, ${z.toFixed(1)} hits ground`);
      const e = Math.abs(hit.point.y - L.height(x, z));
      if (e > worst) (worst = e), (at = [x, z]);
    }
    ok(worst < 0.002, `round ${cx}, ${cz}: worst gap ${worst.toFixed(4)} m at ${at?.map((v) => v.toFixed(1))}`);
  }
  t.dispose();
});

test('terrain: the finest spacing within 300 m of you, coarser far off, under 900k triangles in all', async () => {
  const L = await land();
  const t = createTerrain(THREE, L);
  t.update({ x: 0, z: 0 });
  for (const [x, z] of [[0, 0], [250, 120], [-200, -200], [0, -299]]) eq(t.spacingAt(x, z), 4, `spacing at ${x}, ${z}`);
  ok(t.spacingAt(1900, 1900) >= 16, `far corner spacing ${t.spacingAt(1900, 1900)}`);
  ok(t.stats.tris < 900000, `${t.stats.tris} triangles`);
  eq(t.stats.chunks, 256, 'chunks');
  t.update({ x: 1500, z: 1500 });
  eq(t.spacingAt(1500, 1500), 4, 'the finest spacing follows you');
  ok(t.spacingAt(0, 0) > 4, 'and leaves the landing coarser');
  t.dispose();
});

test('terrain: the deep snow is drawn only where it is trodden', async () => {
  const L = await land();
  const t = createTerrain(THREE, L);
  const [x, z] = [6, -30];
  const texture = new THREE.DataTexture(new Uint8Array(1024 * 1024 * 2), 1024, 1024, THREE.RGFormat);
  const before = new Set(t.group.children);
  const seen = () => {
    const out = [];
    for (const o of t.group.children) if (!before.has(o)) o.traverseVisible((m) => m.isMesh && out.push(m));
    return out;
  };
  const pos = [x, L.height(x, z), z];
  t.setPack(texture, [x, z, 24, 0], pos, () => false);
  const none = seen().length;
  // a patch of trail just ahead
  const trail = (x0, x1, z0, z1) => x0 < x + 1 && x1 > x - 1 && z0 < z - 2 && z1 > z - 4;
  t.setPack(texture, [x, z, 24, 0], pos, trail);
  const some = seen();
  t.dispose();
  ok(none === 0 && some.length > 0 && some.length < 9, `${none} pieces without tracks, ${some.length} with`);
});

test('terrain: the deep snow round you is drawn only where you look, and all of that', async () => {
  const L = await land();
  const t = createTerrain(THREE, L);
  const [x, z] = [6, -30];
  const texture = new THREE.DataTexture(new Uint8Array(1024 * 1024 * 2), 1024, 1024, THREE.RGFormat);
  const before = new Set(t.group.children);
  t.setPack(texture, [x, z, 24, 0], [x, L.height(x, z), z]);
  const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 500);
  t.group.updateMatrixWorld(true);
  const pieces = [];
  for (const o of t.group.children) if (!before.has(o)) o.traverse((m) => m.isMesh && pieces.push(m));
  const n = (m) => m.geometry.index.count / 3;
  const all = pieces.reduce((a, m) => a + n(m), 0);
  ok(all > 400000, `${all} triangles in all`);
  const at = new THREE.Vector3();
  for (const yaw of [0, 1.1, 2.6, 4.4]) {
    cam.position.set(x, L.height(x, z) + 1.6, z);
    cam.rotation.set(-0.1, yaw, 0, 'YXZ');
    cam.updateMatrixWorld();
    const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const drawn = pieces.filter((m) => !m.frustumCulled || f.intersectsObject(m));
    ok(drawn.reduce((a, m) => a + n(m), 0) < 0.65 * all, `${drawn.length} of ${pieces.length} pieces drawn at ${yaw}`);
    // whatever is left out is wholly out of view
    for (const m of pieces.filter((q) => !drawn.includes(q))) {
      const { index, attributes: { position } } = m.geometry;
      for (let i = 0; i < index.count; i += 97) {
        at.fromBufferAttribute(position, index.getX(i)).applyMatrix4(m.matrixWorld);
        at.y = L.height(at.x, at.z);
        ok(!f.containsPoint(at), 'snow in view left out');
      }
    }
  }
  t.dispose();
});

test('terrain: looking across the worst seam between fine and coarse ground, from either side, there is no gap', async () => {
  const L = await land();
  const g = gl();
  const t = createTerrain(THREE, L);
  t.update({ x: 0, z: 0 });
  // along every border between a 4 m and an 8 m chunk, where the fine row strays furthest from the coarse one
  const cell = L.size / (L.res - 1);
  let worst = { miss: 0 };
  for (let b = -L.size / 2 + 256; b < L.size / 2; b += 256)
    for (let s = -L.size / 2 + cell; s < L.size / 2; s += 2 * cell)
      for (const [x, z, nx, nz] of [[b, s, 1, 0], [s, b, 0, 1]]) {
        const a = t.spacingAt(x - nx, z - nz);
        const c = t.spacingAt(x + nx, z + nz);
        if (Math.min(a, c) !== 4 || Math.max(a, c) !== 8) continue;
        const miss = Math.abs(L.height(x, z) - (L.height(x - nz * cell, z - nx * cell) + L.height(x + nz * cell, z + nx * cell)) / 2);
        if (miss > worst.miss) worst = { miss, x, z, nx, nz };
      }
  ok(worst.miss > 0.3, `the worst seam strays ${worst.miss.toFixed(2)} m at ${worst.x}, ${worst.z}`);
  const { x, z, nx, nz } = worst;
  for (const side of [-1, 1]) {
    const ex = x + side * nx * 25;
    const ez = z + side * nz * 25;
    const { scene, camera } = view(L, t, [ex, L.height(ex, ez) + 18, ez], [x, L.height(x, z), z], 0xff00ff);
    g.renderer.render(scene, camera);
    const d = pixels(g.canvas);
    let holes = 0;
    for (let py = H / 2 - 40; py < H / 2 + 40; py++)
      for (let px = W / 2 - 60; px < W / 2 + 60; px++) {
        const i = (py * W + px) * 4;
        if (d[i] > 240 && d[i + 1] < 15 && d[i + 2] > 240) holes++;
      }
    eq(holes, 0, `background pixels showing through the seam, seen from side ${side}`);
  }
  t.dispose();
  g.done();
});

test('terrain: cliffs read as bare rock, darker and less blue than the snow round them', async () => {
  const L = await land();
  const g = gl();
  const t = createTerrain(THREE, L);
  t.update({ x: 0, z: 0 });
  // the nearest cliff in clear sight of someone standing at the landing
  const eye = [0, L.height(0, 0) + 1.1, 0];
  let target = null;
  for (let d = 150; d < 1500 && !target; d += 8)
    for (let a = 0; a < 360 && !target; a += 3) {
      const x = d * Math.cos((a * Math.PI) / 180);
      const z = d * Math.sin((a * Math.PI) / 180);
      if (L.slope(x, z) < 1.0) continue;
      const y = L.height(x, z);
      let seen = true;
      for (let s = 0.05; s < 0.97 && seen; s += 0.02) seen = L.height(x * s, z * s) < eye[1] + (y - eye[1]) * s - 0.5;
      if (seen) target = [x, y, z];
    }
  ok(target, 'a cliff in sight of the landing');
  const { scene, camera } = view(L, t, eye, target);
  g.renderer.render(scene, camera);
  const look = pixels(g.canvas);
  // which pixels are steep: the same frame drawn with each pixel's up-facing share as grey
  scene.overrideMaterial = new THREE.ShaderMaterial({
    vertexShader: 'varying float vUp; void main() { vUp = normalize(mat3(modelMatrix) * normal).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float vUp; void main() { gl_FragColor = vec4(vUp, vUp, vUp, 1.0); }',
  });
  scene.background = new THREE.Color(1, 0, 0);
  g.renderer.render(scene, camera);
  const up = pixels(g.canvas);
  const sum = { cliff: [0, 0, 0], snow: [0, 0, 0] };
  for (let i = 0; i < up.length; i += 4) {
    if (up[i] !== up[i + 1]) continue;
    const u = up[i] / 255;
    const kind = u < 0.6 ? 'cliff' : u > 0.93 ? 'snow' : null;
    if (!kind) continue;
    const luma = (0.2126 * look[i] + 0.7152 * look[i + 1] + 0.0722 * look[i + 2]) / 255;
    sum[kind][0]++;
    sum[kind][1] += luma;
    sum[kind][2] += (look[i + 2] - look[i]) / 255;
  }
  const [nc, lc, bc] = sum.cliff;
  const [ns, ls, bs] = sum.snow;
  ok(nc > 200 && ns > 200, `cliff pixels ${nc}, snow pixels ${ns}`);
  ok(lc / nc < 0.75 * (ls / ns), `cliff luma ${(lc / nc).toFixed(3)} vs snow ${(ls / ns).toFixed(3)}`);
  ok(bs / ns > bc / nc + 0.01, `blue over red: snow ${(bs / ns).toFixed(3)} vs cliff ${(bc / nc).toFixed(3)}`);
  t.dispose();
  g.done();
});

test('terrain: rock, asphalt, ice and ridges are skipped where there are none', async () => {
  const t = createTerrain(THREE, await land());
  const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  t.group.children[0].material.onBeforeCompile(s);
  const f = s.fragmentShader;
  for (const head of ['if (tRock_ > 0.0) {', 'if (tWays.a > 0.004 && tRoad > 0.02) {', 'if (tWays.g > 0.0) {', 'float tReliefAt(vec2 p, float near) {', 'vec2 tPackAt(vec2 p) {']) {
    const i = f.indexOf(head);
    ok(i > 0, `${head} is there`);
    let [d, j] = [1, i + head.length];
    for (; d; j++) d += f[j] === '{' ? 1 : f[j] === '}' ? -1 : 0;
    // a plain read inside makes the graphics card run the block everywhere
    const plain = f.slice(i, j).match(/texture2D\([^\n]*|tPaint\([^\n]*/g) ?? [];
    ok(plain.every((q) => head.startsWith('float tRelief') && q.includes('/ 37.0')), `${head} ${plain[0]}`);
  }
  t.dispose();
});

test('terrain: pieces nearest you are drawn first, and those a mountain hides not at all, with no change to the view', async () => {
  const L = await land();
  const g = gl();
  const t = createTerrain(THREE, L);
  const [x, z] = [-222, -84];
  const eye = [x, L.height(x, z) + 1.1, z];
  const pieces = () => t.group.children.filter((m) => m.renderOrder >= 0.5);
  t.update({ x, z });
  const shots = [0, 1, 2, 3].map((q) => [Math.sin(q * 1.57) * 100, 6, Math.cos(q * 1.57) * 100]);
  const look = (to) => {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xff00ff);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x99aabb, 3), t.group);
    const cam = new THREE.PerspectiveCamera(76, W / H, 0.1, 6000);
    cam.position.set(...eye);
    cam.lookAt(eye[0] + to[0], eye[1] + to[1], eye[2] + to[2]);
    g.renderer.render(scene, cam);
    return pixels(g.canvas);
  };
  const before = shots.map(look);
  const drawn = () => pieces().filter((m) => m.visible).length;
  const all = drawn();
  ok(all < 110, `${all} pieces for the whole land`);
  t.update({ x, y: eye[1], z });
  ok(drawn() < all - 8, `${drawn()} drawn of ${all}`);
  const far = (m) => m.geometry.boundingSphere.center.distanceTo(new THREE.Vector3(...eye));
  const order = [...pieces()].sort((a, b) => a.renderOrder - b.renderOrder).map(far);
  ok(order.slice(0, 4).every((d) => d < 400) && order.at(-1) > 1800, order.slice(0, 4).map(Math.round).join());
  shots.map(look).forEach((now, q) => {
    let off = 0;
    for (let i = 0; i < now.length; i += 4) off += Math.abs(now[i] - before[q][i]) + Math.abs(now[i + 1] - before[q][i + 1]) > 24;
    ok(off < 0.002 * W * H, `${off} pixels differ looking ${q}`);
  });
  t.dispose();
  g.done();
});

test('terrain: dispose frees its meshes and textures', async () => {
  const L = await land();
  const g = gl();
  const t = createTerrain(THREE, L);
  t.update({ x: 0, z: 0 });
  const { scene, camera } = view(L, t, [0, 200, 300], [0, 0, 0]);
  g.renderer.render(scene, camera);
  const before = { ...g.renderer.info.memory };
  ok(before.geometries >= 10 && before.textures >= 3, `drawn: ${JSON.stringify(before)}`);
  t.dispose();
  eq(t.group.children.length, 0, 'meshes left in the group');
  // the one texture left is three's own lighting lookup table, there for any lit material
  ok(g.renderer.info.memory.geometries === 0 && g.renderer.info.memory.textures <= 1, `left: ${JSON.stringify(g.renderer.info.memory)}`);
  g.done();
});

test('terrain: with no fire burning nothing has melted, in the very middle too', async () => {
  const t = createTerrain(THREE, await land());
  eq(t.melted(0, 0), 0);
  t.dispose();
});

test('roads: one orange line runs straight down the middle, through every fork', async () => {
  const L = await land();
  const g = gl();
  g.renderer.setSize(480, 480, false);
  const t = createTerrain(THREE, L);
  const paved = L.roads.filter((r) => ['gate', 'lab', 'camp', 'chapel', 'stacks'].includes(r.to)).map((r) => r.points);
  const off = (x, z) => Math.min(...paved.map((pts) => {
    let least = 99;
    for (let i = 1; i < pts.length; i++) {
      const [[a, b], [c, d]] = [pts[i - 1], pts[i]];
      const k = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)));
      least = Math.min(least, Math.hypot(x - a - k * (c - a), z - b - k * (d - b)));
    }
    return least;
  }));
  // the forks: to the laboratory, the chapel, the Stacks and the camp, and a plain bend
  for (const [name, cx, cz] of [['laboratory', -79, -97], ['chapel', 34, -291], ['stacks', 32, -541], ['camp', -4, 6], ['bend', 103, -431]]) {
    t.update({ x: cx, z: cz }, { fresh: 0, snow: 0 });
    const { scene } = view(L, t, [0, 0, 0], [0, 0, 1]);
    const camera = new THREE.OrthographicCamera(-20, 20, 20, -20, 1, 900);
    camera.position.set(cx, L.height(cx, cz) + 300, cz);
    camera.up.set(0, 0, -1);
    camera.lookAt(cx, 0, cz);
    g.renderer.render(scene, camera);
    const d = pixels(g.canvas);
    let [n, wrong, far] = [0, 0, 0];
    for (let j = 0; j < 480; j++) for (let i = 0; i < 480; i++) {
      const k = (j * 480 + i) * 4;
      if (!(d[k] > 1.9 * d[k + 2] && d[k] > d[k + 1] && d[k] > 60)) continue;
      const o = off(cx - 20 + ((i + 0.5) * 40) / 480, cz - 20 + ((j + 0.5) * 40) / 480);
      n++;
      if (o > 0.3) (wrong++, (far = Math.max(far, o)));
    }
    ok(n > 60, `${name}: ${n} yellow`);
    ok(wrong <= 0.01 * n, `${name}: ${wrong} of ${n} off the middle, up to ${far.toFixed(2)} m`);
  }
  t.dispose();
  g.done();
});
