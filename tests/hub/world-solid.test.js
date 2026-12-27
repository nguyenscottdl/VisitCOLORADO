import { test, ok, eq } from './run.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { KINDS, createStuff } from '../../src/world/stuff.js';
import { INSIDES } from '../../src/world/rooms.js';
import { makeRoom, makeThing, pack } from '../../src/world/make.js';
import { SIZES, parked } from '../../src/world/vehicles.js';
import { createEye, insides } from './faces.js';
import { createForge } from '../../src/world/forge.js';

const tell = (bad) => bad.slice(0, 6).map((q) => `${q.kind} ${q.n}px at ${q.at} from ${q.from}`).join(' | ');

test('solid: no material shows only one side, in the open, a room, the cave or the manor', () => {
  for (const o of [{}, { dry: true }, { dry: true, calm: true }]) {
    const s = createStuff(THREE, { fogged: (m) => m, keep: (x) => x, flick: { value: 1 }, insideGlow: (m) => m, ...o });
    const thin = Object.entries(s.mats).filter(([k, m]) => !KINDS[k]?.inside && m.side !== THREE.DoubleSide).map(([k]) => k);
    eq(thin.join(), '', JSON.stringify(o));
  }
});

test('solid: no wall, bed or table of a room is seen from behind', () => {
  const eye = createEye(THREE);
  const bad = [];
  for (const [id, { w, d, up }] of Object.entries(INSIDES)) {
    // hung cloth, bowls and the open boat are thin and rightly seen from both sides
    const { parts } = { parts: makeRoom(THREE, id).parts.filter((p) => !['cloth', 'brass', 'brushed'].includes(p.kind) && !id.startsWith('boat')) };
    const got = insides(eye, parts, { step: 1.6, only: [[-w / 2 + 0.5, -d / 2 + 0.5], [w / 2 - 0.5, d / 2 - 0.5]], high: up ? [1.1, 3.88] : [1.1], least: 400, free: (p) => !up || p[0] > 0 || Math.abs(p[2] - 0.17) > 0.5 });
    if (got.length) bad.push(`${id}: ${tell(got)}`);
  }
  eye.dispose();
  eq(bad.join('\n'), '');
});

for (const k of [0, 1, 2]) test(`solid: no two faces you see in a room share one plane, or they would flicker: ${k + 1} of 3`, async () => {
  const { fights, airFrom } = await import('./planes.js');
  const board = { kind: 'wood', position: new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), index: [0, 1, 2, 0, 2, 3] };
  ok(fights([board, board]).length > 0, 'two boards in one place are found');
  const bad = [];
  for (const id of Object.keys(INSIDES).filter((_, i) => i % 3 === k)) {
    const { parts } = makeRoom(THREE, id);
    const { w, d, door = 0 } = INSIDES[id];
    const airs = [[door, 1.1, d / 2 - 0.7], [-0.3 * w, 1.6, -0.3 * d], [0.3 * w, 1.6, 0.3 * d]].map((p) => airFrom(parts, p));
    const seen = (p, n) => Math.abs(p[0]) < w / 2 + 0.03 && Math.abs(p[2]) < d / 2 + 0.03 && p[1] > -0.01 && airs.some((a) => a(p, n));
    // glass is drawn through, whatever lies behind it
    for (const e of fights(parts.filter((q) => q.kind !== 'glasspane'), { seen, least: 0.01 })) if (e.kinds !== 'glow:ink + glow:ink') bad.push(`${id} ${e.kinds} ${e.at} ${e.area.toFixed(2)}`);
  }
  ok(!bad.length, `${bad.length}: ${bad.slice(0, 14).join(' | ')}`);
});

test('solid: a bowl, a cup and a bucket are open, with an inside you look into', () => {
  for (const line of [[[0, 0.1], [0.13, 0.12], [0.13, 0.11], [0.02, 0.09]], [[0.02, 0.09], [0.13, 0.11], [0.13, 0.12], [0, 0.1]]]) {
    const f = createForge(THREE, 3, { dry: true });
    f.tube('wood', line.map(([h]) => [0, h, 0]), line.map(([, r]) => r), 24);
    const [{ position: p, index }] = pack(f).parts;
    let [vol, top] = [0, -1];
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((i) => [0, 1, 2].map((q) => p[index[k + i] * 3 + q]));
      vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      const [x, z] = [0.031, 0.017];
      const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
      if (Math.abs(d) < 1e-9) continue;
      const [s, t] = [((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d, ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d];
      if (s >= 0 && t >= 0 && s + t <= 1) top = Math.max(top, a[1] + s * (b[1] - a[1]) + t * (c[1] - a[1]));
    }
    ok(Math.abs(top - 0.02) < 0.002, `from above you see its floor, not ${top.toFixed(3)}`);
    ok(vol > 0.0012 && vol < 0.0022, `its wall is solid: ${vol.toFixed(5)}`);
  }
});

test('solid: a flat shape with a notch keeps its notch, front and back', () => {
  const outline = [[0, 0], [1, 0], [1, 1], [0.5, 0.2], [0, 1]];
  for (const pts of [outline, [...outline.slice(3), ...outline.slice(0, 3)]]) for (const make of ['slab', 'tablet']) {
    const f = createForge(THREE, 3, { dry: true });
    f[make]('steel', pts, 0.001, { bevel: 0.0001 });
    const [{ position: p, index }] = pack(f).parts;
    const got = [0, 0];
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((i) => index[k + i] * 3);
      const s = ((p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[c] - p[a]) * (p[b + 1] - p[a + 1])) / 2;
      const flat = Math.max(p[a + 2], p[b + 2], p[c + 2]) - Math.min(p[a + 2], p[b + 2], p[c + 2]) < 1e-6;
      if (flat) got[p[a + 2] > -0.0005 ? 0 : 1] += Math.abs(s);
    }
    ok(got.every((v) => Math.abs(v - 0.6) < 0.01), `${make}: ${got.map((v) => v.toFixed(3))}`);
  }
});

test('solid: no car shows its inside', () => {
  const eye = createEye(THREE);
  const bad = [];
  for (const [type, [wide, long]] of Object.entries(SIZES)) {
    const { parts } = makeThing(THREE, { it: { id: 'look', x: 0, z: 0, yaw: 0, r: 8 }, build: (f) => parked(f, type, 0, 0, 0, () => 0, {}), n: 1 }, () => 0);
    const got = insides(eye, parts, { step: 2, out: 3, high: [1.1, 2.2], least: 300, free: (p) => Math.abs(p[0]) > wide / 2 + 0.25 || Math.abs(p[2]) > long / 2 + 0.25 });
    if (got.length) bad.push(`${type}: ${tell(got)}`);
  }
  eye.dispose();
  eq(bad.join('\n'), '');
});

test('solid: the eye these checks look with does see a box turned inside out', () => {
  const eye = createEye(THREE);
  const g = new THREE.BoxGeometry(3, 3, 3);
  const part = (index) => [{ kind: 'dark', position: g.attributes.position.array, index }];
  const out = Uint16Array.from(g.index.array);
  const turned = out.map((_, i) => out[i - (i % 3) + [1, 0, 2][i % 3]]);
  const seen = (index) => (eye.show(part(index)), eye.back([0, 0, 5], [0, 0, 0]).share);
  ok(seen(out) === 0 && seen(turned) > 0.1, `${seen(out)}, turned ${seen(turned)}`);
  eye.dispose();
});

test('snow: seen from above every sound roof lies under snow, and only a broken one shows bare', async () => {
  const [{ things }, { loadLand }] = await Promise.all([import('../../src/world/make.js'), import('../../src/world/land.js')]);
  const land = await loadLand('/Assets/World/land/');
  const N = 200;
  const gl = new THREE.WebGLRenderer({ antialias: false });
  const target = new THREE.WebGLRenderTarget(N, N, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
  const mat = (k) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { k: { value: k } }, vertexShader: 'varying float y; void main() { y = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float y; uniform float k; void main() { gl_FragColor = vec4(k, clamp(y / 25.0, 0.0, 1.0), 0.0, 1.0); }' });
  const px = new Uint8Array(N * N * 4);
  const thin = [];
  const of = ['store', 'fuel', 'motel', 'square', 'bend', 'reeds', 'row', 'camp', 'tarn', 'works', 'lab'];
  for (const t of things(land).filter((q) => of.includes(q.it.id))) {
    const scene = new THREE.Scene();
    const box = new THREE.Box3();
    for (const p of makeThing(THREE, t, (x, z) => land.height(x, z)).parts) {
      if (p.kind.startsWith('glow:')) continue;
      const white = p.kind === 'blanket' || p.kind === 'snow';
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p.position, 3)).setIndex(new THREE.BufferAttribute(p.index, 1));
      const m = new THREE.Mesh(g, mat(white ? 1 : 0.4));
      m.frustumCulled = false;
      scene.add(m);
      if (!white) box.expandByObject(m);
    }
    const s = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
    const cam = new THREE.OrthographicCamera(-s, s, s, -s, 0.1, 200);
    cam.position.set((box.min.x + box.max.x) / 2, 100, (box.min.z + box.max.z) / 2);
    cam.up.set(0, 0, -1);
    cam.lookAt(cam.position.x, 0, cam.position.z);
    gl.setClearColor(0, 0);
    gl.setRenderTarget(target);
    gl.render(scene, cam);
    gl.readRenderTargetPixels(target, 0, 0, N, N, px);
    let [snow, bare] = [0, 0];
    for (let i = 0; i < N * N; i++) if (px[i * 4] && px[i * 4 + 1] > 24) px[i * 4] > 200 ? snow++ : bare++;
    // the thin steel and wall tops round the lab hold none
    if (snow / (snow + bare) < (t.it.id === 'lab' ? 0.75 : 0.8) || snow + bare < 200) thin.push(`${t.it.id} ${Math.round((100 * snow) / (snow + bare))}%`);
    for (const m of scene.children) (m.geometry.dispose(), m.material.dispose());
  }
  target.dispose();
  gl.dispose();
  gl.forceContextLoss();
  eq(thin.join(', '), '');
});

test('solid: neither the carriage nor the hearse shows its inside, from any side', async () => {
  const [{ coach }, { hearse }] = await Promise.all([import('../../src/world/oldgate.js'), import('../../src/world/manorgardens.js')]);
  const eye = createEye(THREE);
  const bad = [];
  for (const [name, build] of Object.entries({ coach, hearse })) {
    const { parts } = makeThing(THREE, { it: { id: 'look', x: 0, z: 0, yaw: 0, r: 8 }, build: (f) => build(f), n: 1 }, () => 0);
    const got = insides(eye, parts.filter((p) => !['cloth', 'velvet', 'blanket'].includes(p.kind)), { step: 1.2, out: 2.5, high: [1.1, 2.2], least: 450, free: (p) => Math.abs(p[0]) > 1.2 || Math.abs(p[2]) > 2.6 });
    if (got.length) bad.push(`${name}: ${tell(got)}`);
  }
  eye.dispose();
  eq(bad.join('\n'), '');
});

test('raven gate: no window anywhere in its stone', async () => {
  const [{ gatehouse }, tiny] = await Promise.all([import('../../src/world/oldgate.js'), import('../../src/world/tiny.js')]);
  const f = createForge(tiny, 7, { dry: true });
  gatehouse(f);
  const { parts } = pack(f);
  const glass = parts.filter((p) => p.kind === 'void' || p.kind === 'glow:dead' || p.kind === 'glow:dark').map((p) => p.kind);
  eq(glass.join(), '', 'dark openings');
  // looking straight at the wall and the turrets you meet cut stone, never a hole
  const meshes = parts.map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.position), 3));
    g.setIndex([...p.index]);
    return Object.assign(new THREE.Mesh(g, new THREE.MeshBasicMaterial()), { kind: p.kind });
  });
  const ray = new THREE.Raycaster();
  const holes = [];
  for (const [x, z] of [[-11.05, 0.6], [11.05, 0.6], [-7.5, 2], [7.5, 2]]) for (let y = 4.8; y < 13.6; y += 0.23) for (const u of [-0.37, 0, 0.21]) {
    ray.set(new THREE.Vector3(x + u, y, z + 9), new THREE.Vector3(0, 0, -1));
    const hit = ray.intersectObjects(meshes)[0];
    if (!hit || hit.point.z < z - 0.35 || !['gothic', 'stone', 'snow'].includes(hit.object.kind)) holes.push(`${x + u},${y.toFixed(1)}: ${hit?.object.kind} ${(hit?.point.z ?? 0).toFixed(2)}`);
  }
  eq(holes.length, 0, holes.slice(0, 5).join(' | '));
});
