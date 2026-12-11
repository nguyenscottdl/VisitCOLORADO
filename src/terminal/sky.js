// Galaxy sky baked once into a cube map: Milky Way, dust, nebulae, stars, galaxies

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform vec3 uBand;      // galaxy plane normal
uniform vec3 uCore;      // bulge direction, in the plane
uniform vec3 uNebDir[4];
uniform vec3 uNebCol[4];
uniform float uNebSize[4];
uniform float uSize;     // face size in texels
uniform float uEncode;   // 1 = 8-bit target, stored as sqrt(c / 4)

float hash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y);
  float b = mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y);
  return mix(a, b, f.z);
}

float fbm(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 6; i++) {
    s += a * noise3(p);
    p = p * 2.07 + 1.7;
    a *= 0.5;
  }
  return s / 0.984;
}

// star colour from cool orange to hot blue-white
vec3 starCol(float k) {
  vec3 cool = vec3(1.0, 0.58, 0.32);
  vec3 mid = vec3(1.0, 0.94, 0.84);
  vec3 hot = vec3(0.66, 0.78, 1.0);
  return k < 0.5 ? mix(cool, mid, k * 2.0) : mix(mid, hot, k * 2.0 - 1.0);
}

// one layer of point stars on a 3D grid
vec3 stars(vec3 d, float s, float density, float lo, float hi, float seed) {
  vec3 p = d * s;
  vec3 base = floor(p - 0.5);
  float sigma = 1.6 / uSize;
  vec3 col = vec3(0.0);
  for (int z = 0; z < 2; z++)
    for (int y = 0; y < 2; y++)
      for (int x = 0; x < 2; x++) {
        vec3 id = base + vec3(float(x), float(y), float(z)) + seed;
        if (hash3(id) > density) continue;
        vec3 c = normalize((id - seed + 0.2 + 0.6 * vec3(hash3(id + 1.7), hash3(id + 3.1), hash3(id + 5.3))) / s);
        vec3 q = d - c;
        float k = exp(-dot(q, q) / (sigma * sigma));
        float b = mix(lo, hi, pow(hash3(id + 7.9), 7.0));
        col += starCol(hash3(id + 9.4)) * b * k;
      }
  return col;
}

// faint distant galaxies: small tilted smudges
vec3 galaxies(vec3 d) {
  vec3 p = d * 7.0;
  vec3 id = floor(p);
  if (hash3(id + 41.0) > 0.18) return vec3(0.0);
  vec3 c = normalize((id + 0.3 + 0.4 * vec3(hash3(id + 2.0), hash3(id + 4.0), hash3(id + 6.0))) / 7.0);
  vec3 t1 = normalize(cross(c, vec3(0.31, 0.95, 0.17)));
  vec3 t2 = cross(c, t1);
  float a = hash3(id + 8.0) * 3.1416;
  vec3 q = d - c;
  float x = dot(q, t1) * cos(a) + dot(q, t2) * sin(a);
  float y = -dot(q, t1) * sin(a) + dot(q, t2) * cos(a);
  float e = exp(-(x * x / 3.6e-5 + y * y / 4.0e-6));
  float core = exp(-(x * x + y * y) / 2.5e-6);
  return vec3(1.0, 0.9, 0.78) * (0.05 * e + 0.25 * core) * (0.3 + hash3(id + 10.0));
}

vec3 sky(vec3 d) {
  float lat = dot(d, uBand);
  float toCore = dot(d, uCore);
  float band = exp(-lat * lat * 30.0);
  float bulge = exp(-(1.0 - toCore) * 5.0) * exp(-lat * lat * 14.0);
  float clouds = fbm(d * 3.5 + 1.3);
  float knots = fbm(d * 11.0 + 7.7);
  vec3 warp = d * 2.6 + 0.9 * vec3(fbm(d * 2.2 + 5.1), fbm(d * 2.2 + 9.7), fbm(d * 2.2 + 1.9));
  float lanes = smoothstep(0.42, 0.68, fbm(warp * 2.4)) * exp(-lat * lat * 140.0);
  vec3 arms = vec3(0.55, 0.62, 0.8) * band * (0.2 + 0.8 * clouds) * (0.35 + knots);
  vec3 core = vec3(1.0, 0.76, 0.44) * bulge * (0.6 + 0.8 * clouds);
  vec3 col = (arms * 0.07 + core * 0.22) * (1.0 - 0.88 * lanes);
  col += vec3(0.9, 0.85, 0.8) * pow(knots, 6.0) * band * 0.1 * (1.0 - lanes);
  for (int i = 0; i < 4; i++) {
    float k = exp(-(1.0 - dot(d, uNebDir[i])) * uNebSize[i]);
    if (k < 0.002) continue;
    vec3 w = d * 5.0 + float(i) * 7.3 + 0.7 * vec3(fbm(d * 4.0 + float(i)), fbm(d * 4.0 + 3.3), fbm(d * 4.0 + 6.6));
    float n = fbm(w);
    col += uNebCol[i] * k * smoothstep(0.38, 0.82, n) * 0.14 * (1.0 - 0.6 * lanes);
  }
  float dense = 1.0 + 2.5 * band;
  col += stars(d, uSize * 0.25, 0.45 * dense, 0.015, 0.12, 0.0) * (1.0 - 0.7 * lanes);
  col += stars(d, uSize * 0.09, 0.30 * dense, 0.08, 0.7, 13.0) * (1.0 - 0.5 * lanes);
  col += stars(d, uSize * 0.03, 0.22, 0.6, 7.0, 29.0);
  col += galaxies(d);
  col += vec3(0.0018, 0.0022, 0.0035) * (0.6 + 0.8 * fbm(d * 2.0 + 4.0));
  return col;
}

void main() {
  vec3 c = sky(normalize(vDir));
  if (uEncode > 0.5) c = sqrt(min(c, vec3(4.0)) / 4.0);
  gl_FragColor = vec4(c, 1.0);
}`;

// Bakes the sky; 8-bit targets store sqrt(c / 4)
export function bakeSky(THREE, renderer, { size = 1024, band, core = null, float = true } = {}) {
  const n = (band ?? new THREE.Vector3(0, 1, 0)).clone().normalize();
  let c = core ? core.clone() : new THREE.Vector3(1, 0, 0);
  c.addScaledVector(n, -c.dot(n));
  if (c.lengthSq() < 1e-6) c.set(0, 0, 1).addScaledVector(n, -n.z);
  c.normalize();
  const side = new THREE.Vector3().crossVectors(n, c).normalize();
  // nebulae along the band
  const neb = [
    [0.55, 0.08, [0.95, 0.28, 0.42], 9],
    [-0.9, -0.05, [0.22, 0.7, 0.78], 14],
    [2.3, 0.12, [0.9, 0.35, 0.55], 18],
    [3.6, -0.1, [0.3, 0.62, 0.85], 11],
  ];
  const nebDir = neb.map(([a, h]) => c.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).addScaledVector(n, h).normalize());
  const target = new THREE.WebGLCubeRenderTarget(size, {
    type: float ? THREE.HalfFloatType : THREE.UnsignedByteType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  });
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uBand: { value: n },
      uCore: { value: c },
      uNebDir: { value: nebDir },
      uNebCol: { value: neb.map(([, , col]) => new THREE.Vector3(...col)) },
      uNebSize: { value: neb.map(([, , , s]) => s) },
      uSize: { value: size },
      uEncode: { value: float ? 0 : 1 },
    },
  });
  const geo = new THREE.BoxGeometry(2, 2, 2);
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geo, mat));
  const cam = new THREE.CubeCamera(0.1, 10, target);
  const prev = renderer.getRenderTarget();
  cam.update(renderer, scene);
  renderer.setRenderTarget(prev);
  geo.dispose();
  mat.dispose();
  return { texture: target.texture, target, encoded: !float, dispose: () => target.dispose() };
}
