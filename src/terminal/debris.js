// Shattered planet: thousands of rocks, drawn into their own layer with depth

import { layout } from './bodies.js';

export const ROCKS = 2000;
export const DEPTH_SCALE = 256;
const BIG = 12;
const R = layout().earth.r;
const SUN = layout().sun;

// Rock count for a view size
export const rocksFor = (w, h) => (Math.min(w, h) < 700 ? 1200 : ROCKS);

// Seeded number in [0, 1) for rock i, channel k
function rnd(i, k) {
  const x = Math.sin(i * 127.1 + k * 311.7 + 0.5) * 43758.5453;
  return x - Math.floor(x);
}

const sm = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// Unit vector v turned by angle a round unit axis k
function turn(v, k, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
  const x = [k[1] * v[2] - k[2] * v[1], k[2] * v[0] - k[0] * v[2], k[0] * v[1] - k[1] * v[0]];
  return v.map((vi, j) => vi * c + x[j] * s + k[j] * d * (1 - c));
}

// Unit vector from two seeded numbers
function sphere(u, v) {
  const z = 2 * u - 1;
  const r = Math.sqrt(1 - z * z);
  const p = 2 * Math.PI * v;
  return [r * Math.cos(p), z, r * Math.sin(p)];
}

// Rock size: 12 big chunks, the rest mostly small
export const rockSize = (i) => (i < BIG ? 0.5 + 0.4 * rnd(i, 1) : 0.03 + 0.32 * rnd(i, 1) ** 2.5);

// Rock colour: ice, grey rock or dark crater rock
export function rockColor(i) {
  const k = rnd(i, 12);
  const v = 0.85 + 0.3 * rnd(i, 13);
  if (k < 0.7) return [0.8 * v, 0.87 * v, 0.95 * v];
  if (k < 0.9) return [0.36 * v, 0.34 * v, 0.32 * v];
  return [0.05, 0.05, 0.06];
}

// One rock at an era and time t in seconds: world position, size, spin, heat
export function debrisAt(i, era, t = 0) {
  const spin = [rnd(i, 14) * 6.283 + t * (rnd(i, 15) - 0.5), rnd(i, 16) * 6.283 + t * (rnd(i, 17) - 0.5), rnd(i, 18) * 6.283];
  if (!(era.debris > 0)) return { pos: [0, 0, 0], scale: 0, spin, heat: 0 };
  const eb = 1 - (1 - era.burst) ** 3;
  const rest = R * (1.15 + 1.45 * rnd(i, 3));
  const start = R * (0.15 + 0.6 * rnd(i, 4));
  const r = (start + (rest - start) * eb) * (1 + 0.03 * eb * Math.sin(0.4 * t * (0.5 + rnd(i, 5)) + 6.283 * rnd(i, 6)));
  const dir = turn(sphere(rnd(i, 7), rnd(i, 8)), sphere(rnd(i, 9), rnd(i, 10)), 0.02 * t * (0.5 + rnd(i, 11)));
  let pos = dir.map((x) => x * r);
  // feeding: after its delay, spiral into the disk plane down to the horizon
  const delay = 0.7 * rnd(i, 2);
  const g = clamp01((era.feed - delay) / (1 - delay));
  const e = sm(g);
  if (g > 0) {
    const psi = Math.atan2(-pos[2], pos[0]) + 2.5 * e;
    const xz = Math.hypot(pos[0], pos[2]);
    const v = [xz * Math.cos(psi), pos[1] * (1 - e), -xz * Math.sin(psi)];
    const l = Math.hypot(...v) || 1;
    const to = r + (1 - r) * e;
    pos = v.map((x) => (x / l) * to);
  }
  return { pos, scale: rockSize(i) * (1 - g), spin, heat: Math.max(e, 0.6 * (1 - era.burst)) };
}

const VERT = /* glsl */ `
attribute vec3 aColor;
attribute float aHeat;
varying vec3 vN;
varying vec3 vC;
varying float vH;
varying float vZ;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vN = normalize(mat3(m) * normal);
  vC = aColor;
  vH = aHeat;
  vec4 vp = viewMatrix * m * vec4(position, 1.0);
  vZ = -vp.z;
  gl_Position = projectionMatrix * vp;
}`;

// lit rock colour; alpha carries its depth
const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uSun;
varying vec3 vN;
varying vec3 vC;
varying float vH;
varying float vZ;
void main() {
  vec3 n = normalize(vN);
  vec3 c = vC * (3.0 * max(dot(n, uSun), 0.0) + 0.03) + vec3(1.0, 0.45, 0.12) * vH * 3.0;
  gl_FragColor = vec4(c, max(vZ / ${DEPTH_SCALE.toFixed(1)}, 1e-4));
}`;

// Rock shape: an icosahedron with its corners pushed in and out
function rockGeometry(THREE) {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 0.75 + 0.5 * rnd(Math.round(x * 97 + y * 131 + z * 173), 19);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

// Draws the rocks seen from the trace camera into a colour + depth layer
export function createDebris(THREE, renderer, { count = ROCKS, float = true } = {}) {
  const geo = rockGeometry(THREE);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set(rockColor(i), i * 3);
  geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
  const heat = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  heat.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aHeat', heat);
  const mat = new THREE.ShaderMaterial({ uniforms: { uSun: { value: new THREE.Vector3(...SUN) } }, vertexShader: VERT, fragmentShader: FRAG });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 2000);
  const type = float && renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const target = new THREE.WebGLRenderTarget(1, 1, { type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
  const m = new THREE.Matrix4();
  const basis = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eu = new THREE.Euler();
  const pv = new THREE.Vector3();
  const sv = new THREE.Vector3();
  const vx = new THREE.Vector3();
  const vy = new THREE.Vector3();
  const vz = new THREE.Vector3();
  const clear = new THREE.Color();
  return {
    texture: target.texture,
    // draws the rocks for this frame (t in ms) into a w×h layer
    draw(cam, tan, era, t, w, h) {
      if (target.width !== w || target.height !== h) target.setSize(w, h);
      camera.fov = (2 * Math.atan(tan[1]) * 180) / Math.PI;
      camera.aspect = tan[0] / tan[1];
      camera.updateProjectionMatrix();
      basis.makeBasis(vx.fromArray(cam.right), vy.fromArray(cam.up), vz.fromArray(cam.fwd).negate());
      camera.quaternion.setFromRotationMatrix(basis);
      camera.position.fromArray(cam.pos);
      camera.updateMatrixWorld();
      for (let i = 0; i < count; i++) {
        const d = debrisAt(i, era, t / 1000);
        m.compose(pv.fromArray(d.pos), q.setFromEuler(eu.set(d.spin[0], d.spin[1], d.spin[2])), sv.setScalar(Math.max(d.scale, 1e-6)));
        mesh.setMatrixAt(i, m);
        heat.array[i] = d.heat;
      }
      mesh.instanceMatrix.needsUpdate = true;
      heat.needsUpdate = true;
      const prev = renderer.getRenderTarget();
      renderer.getClearColor(clear);
      const alpha = renderer.getClearAlpha();
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);
      renderer.setClearColor(clear, alpha);
      renderer.setRenderTarget(prev);
      return target.texture;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      mesh.dispose();
      target.dispose();
    },
  };
}
