// Tufts of dry grass poking through the snow: where they grow on the land, and drawn round the camera on the GPU
import { SITES, SPIRE } from './sites.js';
import { waysOf } from './ways.js';

// how far from the camera tufts are drawn, and the spacing of the lattice they stand on
export const GRASS = { reach: 45, spacing: 1.0 };
const GRID = Math.ceil((2 * GRASS.reach) / GRASS.spacing);
const PADS = [...[...SITES, SPIRE].map((s) => ({ x: s.x, z: s.z, r: s.r })), { x: 0, z: 0, r: 30 }];
const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// a smooth noise in 0..1 over the plane, period-free
function valueNoise(seed) {
  const hash = (i, j) => {
    let h = (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 982451653)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (x, z) => {
    const i = Math.floor(x);
    const j = Math.floor(z);
    const fx = x - i;
    const fz = z - j;
    const u = fx * fx * (3 - 2 * fx);
    const v = fz * fz * (3 - 2 * fz);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  };
}

// where grass grows, 0..1 per land sample: along the forest edges and round the places, on gentle ground low down, in patches; sedge round the lake; none on the places themselves
export function grassField(land, ready = null) {
  const { res, size, heights, maskBytes } = land;
  if (ready) return fieldOver(land, ready);
  const cell = size / (res - 1);
  const half = size / 2;
  const data = new Uint8Array(res * res);
  const big = valueNoise(17);
  const fine = valueNoise(29);
  const H = (i, j) => heights[Math.min(res - 1, Math.max(0, j)) * res + Math.min(res - 1, Math.max(0, i))];
  // the steepest of the triangles round sample (i, j), as rise per metre
  const steep = (i, j) => {
    let m = 0;
    for (const [di, dj] of [
      [-1, -1],
      [0, -1],
      [-1, 0],
      [0, 0],
    ]) {
      const a = H(i + di, j + dj);
      const b = H(i + di, j + dj + 1);
      const c = H(i + di + 1, j + dj + 1);
      const d = H(i + di + 1, j + dj);
      m = Math.max(m, Math.hypot(d - a, b - a) / cell, Math.hypot(c - b, c - d) / cell);
    }
    return m;
  };
  const LIMIT = Math.tan((32 * Math.PI) / 180);
  const SOFT = Math.tan((20 * Math.PI) / 180);
  // packed road beds stay bare: samples within 6.5 m of a road point
  const bare = new Uint8Array(res * res);
  for (const road of waysOf(land))
    for (const [x, z] of road.points)
      for (let j = Math.floor((z + half - 6.5) / cell); j <= Math.ceil((z + half + 6.5) / cell); j++)
        for (let i = Math.floor((x + half - 6.5) / cell); i <= Math.ceil((x + half + 6.5) / cell); i++)
          if (i >= 0 && j >= 0 && i < res && j < res && Math.hypot(-half + i * cell - x, -half + j * cell - z) < 6.5) bare[j * res + i] = 1;
  const lake = land.lake;
  for (let j = 0; j < res; j++)
    for (let i = 0; i < res; i++) {
      const x = -half + i * cell;
      const z = -half + j * cell;
      if (bare[j * res + i] || PADS.some((p) => Math.hypot(x - p.x, z - p.z) < 1.15 * p.r + 1.5 * cell)) continue;
      const shore = lake ? Math.hypot(x - lake.x, z - lake.z) - lake.r : Infinity;
      if (shore < 1.5 * cell) continue;
      const s = steep(i, j);
      if (s > LIMIT) continue;
      const k = (j * res + i) * 4;
      const gully = maskBytes[k] / 255;
      const forest = maskBytes[k + 2] / 255;
      const edge = sm(0.05, 0.2, forest) * (1 - sm(0.45, 0.8, forest));
      const ring = 1 - sm(15, 40, Math.min(...PADS.map((p) => Math.hypot(x - p.x, z - p.z) - 1.15 * p.r)));
      const patch = sm(0.3, 0.6, 0.7 * big(x / 46, z / 46) + 0.3 * fine(x / 11, z / 11));
      const v = (1 - sm(SOFT, LIMIT, s)) * (1 - 0.6 * sm(0.4, 0.8, gully)) * (1 - sm(350, 650, heights[j * res + i])) * Math.max(edge, ring) * (0.4 + 0.6 * patch);
      // sedge ringing the lake just above the ice
      const sedge = sm(4, 9, shore) * (1 - sm(18, 32, shore)) * (0.45 + 0.55 * sm(0.3, 0.6, fine(x / 7, z / 7)));
      data[j * res + i] = Math.round(255 * Math.max(v, sedge));
    }
  return fieldOver(land, data);
}
// the field over its samples
function fieldOver({ res, size }, data) {
  const cell = size / (res - 1);
  const half = size / 2;
  return {
    res,
    data,
    // the field at (x, z), across the same triangles as the land
    at(x, z) {
      const gx = Math.min(res - 1, Math.max(0, (x + half) / cell));
      const gz = Math.min(res - 1, Math.max(0, (z + half) / cell));
      const i = Math.min(res - 2, Math.floor(gx));
      const j = Math.min(res - 2, Math.floor(gz));
      const fx = gx - i;
      const fz = gz - j;
      const F = (a, b) => data[(j + b) * res + i + a] / 255;
      return fx + fz <= 1 ? F(0, 0) + fx * (F(1, 0) - F(0, 0)) + fz * (F(0, 1) - F(0, 0)) : F(1, 1) + (1 - fx) * (F(0, 1) - F(1, 1)) + (1 - fz) * (F(1, 0) - F(1, 1));
    },
  };
}

// one blade rising from y0 at foot out along angle a: tall, leaning out by lean, w wide at the foot, dark below and pale at the tip, tinted
function blade(g, a, foot, tall, lean, w, tint = [1, 1, 1], y0 = 0) {
  const out = [Math.cos(a), Math.sin(a)];
  const side = [-out[1], out[0]];
  const first = g.p.length / 3;
  for (const [y, f, l, shade] of [
    [0, 1, 0, 0.4],
    [0.5 * tall, 0.6, lean * 0.3, 0.75],
    [tall, 0, lean, 1.1],
  ])
    for (const s of f ? [-1, 1] : [0]) {
      g.p.push(out[0] * (foot + l) + side[0] * 1.8 * w * f * s, y0 + y, out[1] * (foot + l) + side[1] * 1.8 * w * f * s);
      g.nm.push(out[0] * 0.5, 1, out[1] * 0.5);
      g.col.push(shade * tint[0], shade * tint[1], shade * tint[2]);
    }
  g.idx.push(first, first + 1, first + 2, first + 1, first + 3, first + 2, first + 2, first + 3, first + 4);
}

// a seed head: a pale narrow diamond hanging at the top of a stalk
function head(g, a, x, y, z) {
  const side = [-Math.sin(a), Math.cos(a)];
  const first = g.p.length / 3;
  for (const [dy, f] of [[0.01, 0], [-0.035, 1], [-0.035, -1], [-0.09, 0]]) {
    g.p.push(x + side[0] * 0.012 * f, y + dy, z + side[1] * 0.012 * f);
    g.nm.push(0, 1, 0);
    g.col.push(1.45, 1.3, 1.0);
  }
  g.idx.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
}

// the four tufts, about a unit tall: a grass tuft, a tall sedge, grass with seed heads, and a twiggy red-stemmed shrub
const TUFTS = [
  (g, r) => {
    for (let k = 0; k < 7; k++) {
      const tall = 0.5 + 0.5 * r();
      blade(g, (k / 7) * Math.PI * 2 + r() * 0.9, 0.03 * r(), tall, (0.08 + 0.3 * r()) * tall, 0.012 + 0.008 * r());
    }
  },
  (g, r) => {
    for (let k = 0; k < 11; k++) {
      const tall = 1.0 + 0.4 * r();
      blade(g, (k / 11) * Math.PI * 2 + r() * 0.6, 0.02 * r(), tall, (0.04 + 0.16 * r()) * tall, 0.008 + 0.004 * r(), [0.95, 0.98, 0.9]);
    }
  },
  (g, r) => {
    for (let k = 0; k < 5; k++) {
      const tall = 0.35 + 0.25 * r();
      blade(g, (k / 5) * Math.PI * 2 + r(), 0.03 * r(), tall, (0.1 + 0.3 * r()) * tall, 0.012 + 0.006 * r());
    }
    for (let k = 0; k < 3; k++) {
      const a = r() * Math.PI * 2;
      const tall = 0.9 + 0.25 * r();
      const lean = 0.06 + 0.12 * r();
      blade(g, a, 0.01, tall, lean, 0.004, [1.05, 1, 0.85]);
      head(g, a, Math.cos(a) * (0.01 + lean), tall, Math.sin(a) * (0.01 + lean));
    }
  },
  (g, r) => {
    const red = [1.25, 0.6, 0.5];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + r() * 0.7;
      const tall = 1.2 + 0.5 * r();
      const lean = 0.15 + 0.3 * r();
      blade(g, a, 0.04 * r(), tall, lean, 0.009, red);
      const t = 0.45 + 0.2 * r();
      blade(g, a + (r() < 0.5 ? -0.5 : 0.5), lean * t * 0.6, 0.35 + 0.15 * r(), 0.15 + 0.1 * r(), 0.006, red, tall * t * 0.5);
    }
  },
];
// how often each tuft grows, in order
const SHARE = [0.36, 0.24, 0.25, 0.15];

// tuft k as instanced geometry over its share of the lattice cells
function tuftGeometry(THREE, k) {
  const g = { p: [], nm: [], col: [], idx: [] };
  let seed = 7 + k * 101;
  TUFTS[k](g, () => ((seed = (seed * 16807) % 2147483647) / 2147483647));
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(g.col, 3));
  geo.setIndex(g.idx);
  const cells = [];
  const lo = SHARE.slice(0, k).reduce((a, b) => a + b, 0);
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const h = Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1;
      if (h >= lo && (h < lo + SHARE[k] || k === TUFTS.length - 1)) cells.push(i, j);
    }
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(Float32Array.from(cells), 2).setUsage(THREE.DynamicDrawUsage));
  geo.userData.cells = Uint8Array.from(cells);
  geo.instanceCount = cells.length / 2;
  return geo;
}

const GRASS_HEAD = /* glsl */ `
attribute vec2 aCell;
uniform sampler2D uHeight;
uniform sampler2D uField;
uniform float uLandSize;
uniform float uLandRes;
uniform vec3 uCam;
uniform float uTime;
uniform float uWind;
uniform vec2 uWindDir;
uniform sampler2D uPack;
uniform vec4 uPackO;
uniform vec3 uLake;
varying vec3 vTint;
float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// a texel of a land-sized texture, clamped to the land
float gTexel(sampler2D t, ivec2 c) { return texelFetch(t, clamp(c, ivec2(0), ivec2(int(uLandRes) - 1)), 0).r; }
// a land-sized texture at p, across the same triangles as the land
float gAt(sampler2D t, vec2 p) {
  float cell = uLandSize / (uLandRes - 1.0);
  vec2 g = clamp((p + 0.5 * uLandSize) / cell, vec2(0.0), vec2(uLandRes - 1.0));
  ivec2 i = ivec2(min(floor(g), vec2(uLandRes - 2.0)));
  vec2 f = g - vec2(i);
  float a = gTexel(t, i);
  float b = gTexel(t, i + ivec2(0, 1));
  float c = gTexel(t, i + ivec2(1, 1));
  float d = gTexel(t, i + ivec2(1, 0));
  return f.x + f.y <= 1.0 ? a + f.x * (d - a) + f.y * (b - a) : c + (1.0 - f.x) * (b - c) + (1.0 - f.y) * (d - c);
}`;

const GRASS_PLACE = /* glsl */ `
  vec2 gSpan = vec2(${(GRID * GRASS.spacing).toFixed(4)});
  vec2 gBase = aCell * ${GRASS.spacing.toFixed(4)};
  vec2 gCell = gBase + floor((uCam.xz - gBase) / gSpan + 0.5) * gSpan;
  vec2 gP = gCell + (vec2(gHash(gCell), gHash(gCell + 17.3)) - 0.5) * ${(GRASS.spacing * 0.95).toFixed(4)};
  vec2 gC = floor(gP / 5.0);
  vec2 gMid = (gC + 0.25 + 0.5 * vec2(gHash(gC + 41.3), gHash(gC + 57.9))) * 5.0;
  gP = gMid + (gP - gMid) * 0.3;
  float gDense = gAt(uField, gP);
  float gFade = 1.0 - smoothstep(${(GRASS.reach * 0.7).toFixed(1)}, ${GRASS.reach.toFixed(1)}, distance(gP, uCam.xz));
  float gKeep = step(gHash(gC + 23.1), gDense * 1.4) * step(gHash(gCell + 5.1), 0.4) * step(0.02, gDense) * gFade;
  float gHue = gHash(gCell + 11.9);
  vTint = gHue < 0.5 ? mix(vec3(0.8), vec3(0.95, 0.9, 0.82), gHue * 2.0) : mix(vec3(0.6, 0.56, 0.52), vec3(0.78, 0.64, 0.5), gHue * 2.0 - 1.0);
  float gTall = (0.18 + 0.12 * gHash(gCell + 9.7)) * mix(0.8, 1.0, gDense) * gFade;
  // frost: whole beds of it round the lake, one bunch in six elsewhere
  float gShore = uLake.z > 0.0 ? 1.0 - smoothstep(22.0, 34.0, distance(gP, uLake.xy) - uLake.z) : 0.0;
  float gFrost = max(gShore, step(gHash(gC + 71.7), 0.16)) * (0.55 + 0.45 * gHash(gCell + 29.3));
  gTall *= 1.0 + 1.1 * gFrost;
  vTint = mix(vTint, mix(vec3(2.6, 4.4, 8.6), vec3(7.4, 12.4, 23.0), clamp(position.y, 0.0, 1.0)), gFrost);
  float gTurn = gHash(gCell + 3.3) * 6.2832;
  mat2 gR = mat2(cos(gTurn), -sin(gTurn), sin(gTurn), cos(gTurn));
  vec3 transformed = position;
  transformed.xz = gR * transformed.xz;
  transformed *= vec3(1.0 + gTall, gTall, 1.0 + gTall);
  transformed.xz += uWindDir * uWind * 0.18 * gTall * position.y * position.y * (0.6 + 0.4 * sin(uTime * 2.3 + gP.x * 0.35 + gP.y * 0.27));
  transformed += vec3(gP.x, gAt(uHeight, gP) - 0.05, gP.y);
  vec2 gQ = abs(gP - uPackO.xy);
  if (uPackO.w > 0.0 && max(gQ.x, gQ.y) < 0.47 * uPackO.z && textureLod(uPack, gP / uPackO.z, 0.0).r * uPackO.w > 0.3) gKeep = 0.0;
  if (gKeep < 0.5) transformed = vec3(0.0, -1e5, 0.0);`;

// draws the tufts on a lattice that follows the camera, each standing on the land where the field grows it, swaying with the wind
export function createGrass(THREE, land, { fogged = (m) => m, height = null, ready = null } = {}) {
  const field = grassField(land, ready);
  const fieldTex = new THREE.DataTexture(field.data, field.res, field.res, THREE.RedFormat, THREE.UnsignedByteType);
  fieldTex.needsUpdate = true;
  const ownHeight = height ? null : new THREE.DataTexture(land.heights, land.res, land.res, THREE.RedFormat, THREE.FloatType);
  if (ownHeight) ownHeight.needsUpdate = true;
  const U = {
    uHeight: { value: height ?? ownHeight },
    uField: { value: fieldTex },
    uLandSize: { value: land.size },
    uLandRes: { value: land.res },
    uCam: { value: new THREE.Vector3() },
    uTime: { value: 0 },
    uWind: { value: 0 },
    uWindDir: { value: new THREE.Vector2(1, 0) },
    uPack: { value: null },
    uPackO: { value: new THREE.Vector4(0, 0, 1, 0) },
    uLake: { value: new THREE.Vector3(land.lake?.x ?? 0, land.lake?.z ?? 0, land.lake?.r ?? 0) },
  };
  const material = new THREE.MeshLambertMaterial({ color: 0x4f4130, vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GRASS_HEAD}`).replace('#include <begin_vertex>', GRASS_PLACE);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vTint;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);');
  };
  material.customProgramCacheKey = () => 'grass';
  fogged(material, 'grass');
  const geometries = TUFTS.map((_, k) => tuftGeometry(THREE, k));
  const group = new THREE.Group();
  for (const geometry of geometries) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  // whether any grass grows within some 8 m of (x, z)
  const cell = land.size / (land.res - 1);
  const grows = (x, z) => {
    const [i, j] = [Math.round((x + land.size / 2) / cell), Math.round((z + land.size / 2) / cell)];
    for (let b = Math.max(0, j - 2); b <= Math.min(land.res - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(land.res - 1, i + 2); a++) if (field.data[b * land.res + a]) return true;
    return false;
  };
  // keeps only the tufts that can show, wide enough for a step or a small turn; look { yaw, half } leaves out what lies outside the view
  const [STEP, TURN] = [1.2, 0.14];
  const span = GRID * GRASS.spacing;
  let picked = null;
  function pick([x, , z], look) {
    const turned = picked && (!look !== !picked.look || (look && (Math.abs(Math.atan2(Math.sin(look.yaw - picked.look.yaw), Math.cos(look.yaw - picked.look.yaw))) > TURN || Math.abs(look.half - picked.look.half) > 0.02)));
    if (picked && !turned && Math.hypot(x - picked.x, z - picked.z) < STEP) return;
    picked = { x, z, look: look && { ...look } };
    const kept = new Map();
    for (const g of geometries) {
      const { array } = g.attributes.aCell;
      const { cells } = g.userData;
      let n = 0;
      for (let k = 0; k < cells.length; k += 2) {
        const [bx, bz] = [cells[k] * GRASS.spacing, cells[k + 1] * GRASS.spacing];
        const [px, pz] = [bx + Math.floor((x - bx) / span + 0.5) * span, bz + Math.floor((z - bz) / span + 0.5) * span];
        const [dx, dz] = [px - x, pz - z];
        const far = Math.hypot(dx, dz);
        if (far > GRASS.reach + 4 + STEP) continue;
        if (look && far > 9) {
          const a = Math.atan2(-dx, -dz) - look.yaw;
          if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > look.half + TURN + 7 / far) continue;
        }
        const key = Math.floor(px / 4) * 65536 + Math.floor(pz / 4);
        if (!kept.has(key)) kept.set(key, grows(px, pz));
        if (!kept.get(key)) continue;
        array[n++] = cells[k];
        array[n++] = cells[k + 1];
      }
      g.instanceCount = n / 2;
      g.attributes.aCell.clearUpdateRanges();
      g.attributes.aCell.addUpdateRange(0, n);
      g.attributes.aCell.needsUpdate = true;
    }
  }
  return {
    group,
    field,
    get stats() {
      return { tris: geometries.reduce((a, g) => a + (g.index.count / 3) * g.instanceCount, 0) };
    },
    // follows pos; t in seconds, wind 0..1 toward dir; still holds the blades; look { yaw, half } is the way the view goes
    // hides the tufts where the deep snow is dug: its RG texture over the window from (x0, z0), w metres wide
    setPack(texture, around) {
      U.uPack.value = texture;
      U.uPackO.value.set(...around);
    },
    update({ pos, t = 0, wind = 0, dir = 0, still = false, look = null }) {
      pick(pos, look);
      U.uCam.value.set(pos[0], pos[1], pos[2]);
      U.uTime.value = t;
      U.uWind.value = still ? 0 : wind;
      U.uWindDir.value.set(-Math.sin(dir), Math.cos(dir));
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      material.dispose();
      fieldTex.dispose();
      ownHeight?.dispose();
    },
  };
}
