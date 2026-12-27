// The forest on the land: where every tree stands, the trunks near a point, and how it is drawn
import { makeTrees, KIND } from './trees.js';
import { inShade } from './stuff.js';
import { inSite, inTown, SITES, PLANTED, YULE, CROWNS, FIRS_OUT, siteToWorld } from './sites.js';
import { HOMES } from './homes.js';
import { OLD_ONE } from './jinja.js';
import { planScenery } from './scenery.js';

const CELL = 4.2;
const KEEP = 0.92;
const STEEP = (42 * Math.PI) / 180;
const SINK = 0.3;
const GRID = 32;
const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// a trunk's radius at the foot for a tree h metres tall
export const trunkRadius = (h) => Math.fround(0.1 + 0.02 * h);
const fr = (x) => x - Math.floor(x);
// how a tree stands, from its yaw and height: width over height, lean in radians, and the lean's heading
export const treeShape = (yaw, h) => [(0.84 + 0.34 * fr(yaw * 15.73)) * (h < 4 ? 1.15 : 1), 0.075 * fr(yaw * 41.17) ** 2, fr(yaw * 7.31) * 2 * Math.PI];

// n numbers in 0..1 for grid cell (i, j) and a seed
export function cellRandom(i, j, seed, n = 8) {
  let s = (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seed, 1274126177)) >>> 0;
  const out = [];
  for (let k = 0; k < n; k++) {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    out.push(((t ^ (t >>> 14)) >>> 0) / 4294967296);
  }
  return out;
}

// smooth noise in 0..1 with features about w metres wide
export function noiseAt(x, z, w, seed) {
  const [i, j] = [Math.floor(x / w), Math.floor(z / w)];
  const [u, v] = [x / w - i, z / w - j].map((f) => f * f * (3 - 2 * f));
  const h = (a, b) => cellRandom(i + a, j + b, seed, 1)[0];
  return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v;
}
// true within r metres of a road's middle, looked up on a 4 m grid
export function roadsNear(land, r) {
  const n = Math.ceil(land.size / 4);
  const hit = new Uint8Array(n * n);
  const half = land.size / 2;
  for (const road of land.roads ?? [])
    for (const [x, z] of road.points)
      for (let j = Math.floor((z + half - r) / 4); j <= Math.floor((z + half + r) / 4); j++)
        for (let i = Math.floor((x + half - r) / 4); i <= Math.floor((x + half + r) / 4); i++) if (i >= 0 && j >= 0 && i < n && j < n) hit[j * n + i] = 1;
  return (x, z) => hit[Math.min(n - 1, Math.max(0, Math.floor((z + half) / 4))) * n + Math.min(n - 1, Math.max(0, Math.floor((x + half) / 4)))] === 1;
}

// where every tree stands: a jittered 4 m grid kept by the mask's forest density (nil on the places), off steep ground and off the roads; tall spruces fill the deep woods, birches stand together low down, a few giants stand in the open; data holds x, y, z, yaw, height, model (6, 7 and 11 are dead)
const plans = new WeakMap();
export function planForest(land, { seed = 3050 } = {}) {
  if (seed === 3050 && plans.has(land)) return plans.get(land);
  const plan = forestFrom(land, growForest(land, seed));
  if (seed === 3050) plans.set(land, plan);
  return plan;
}
// takes trees already worked out elsewhere
export const seedForest = (land, data) => plans.has(land) || plans.set(land, forestFrom(land, data));
// the trees as one array
export function growForest(land, seed) {
  const half = land.size / 2;
  const n = Math.floor(land.size / CELL);
  const res = land.res;
  const k = (res - 1) / land.size;
  const trees = [];
  const onRoad = roadsNear(land, 4);
  const scenery = planScenery(land);
  const lake = land.lake;
  // the wood round a place with trees of its own
  const groves = land.lake ? SITES.filter((s) => PLANTED[s.id]) : [];
  // how thick the wood round each stands, and how far out
  const WOOD = { row: [0.45, 48, 80], chapel: [0.66, 54, 96] };
  const grove = (x, z) => groves.reduce((m, s) => {
    const d = Math.hypot(x - s.x, z - s.z);
    const [thick, from, to] = WOOD[s.id];
    return d > to || Math.hypot(x - lake.x, z - lake.z) < lake.r + 5 ? m : Math.max(m, (1 - sm(from, to, d)) * (thick + 0.5 * noiseAt(x, z, 17, seed + 9)));
  }, 0);
  for (const s of groves)
    for (const [k, [a, b, h, model]] of PLANTED[s.id].entries()) {
      const [x, z] = siteToWorld(s, a, b);
      if (!scenery.clear(x, z, 0.8)) continue;
      trees.push(x, land.height(x, z) - SINK, z, k * 2.39, h, model);
    }
  // the great spruce by the chapel, two crowns on one trunk to fill it
  const chapel = land.lake && SITES.find((s) => s.id === 'chapel');
  if (chapel) for (const [yaw, model] of CROWNS) {
    const [x, z] = siteToWorld(chapel, YULE[0], YULE[1]);
    trees.push(x, land.height(x, z) - SINK, z, yaw, YULE[2] + SINK, model);
  }
  // the small ones in the yards and on the places, hung with lamps like it
  if (chapel) for (const s of [...SITES, ...HOMES]) for (const [a, b, h] of FIRS_OUT[s.id] ?? s.firs ?? []) for (const [yaw, model] of CROWNS) {
    const [x, z] = siteToWorld(s, a, b);
    trees.push(x, land.height(x, z) - SINK, z, yaw, h + SINK, model);
  }
  // the god's own tree behind the shrine's hall
  const jinja = scenery.items.find((q) => q.id === 'jinja');
  if (jinja) {
    const { x, z } = OLD_ONE;
    const [a, b] = [jinja.x + x * Math.cos(jinja.yaw) + z * Math.sin(jinja.yaw), jinja.z - x * Math.sin(jinja.yaw) + z * Math.cos(jinja.yaw)];
    trees.push(a, land.height(a, b) - SINK, b, OLD_ONE.yaw, OLD_ONE.h, KIND.tall);
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [keep, jx, jz, yaw, tall, kind, cut, young, other] = cellRandom(i, j, seed, 9);
      const x = -half + (i + 0.15 + 0.7 * jx) * CELL;
      const z = -half + (j + 0.15 + 0.7 * jz) * CELL;
      const b = Math.max(grove(x, z), land.maskBytes[(Math.round((z + half) * k) * res + Math.round((x + half) * k)) * 4 + 2] / 255);
      const stand = b > 0.04 && b < 0.75 && noiseAt(x, z, 85, seed + 5) > 0.63 ? 1 : 0;
      const lone = b < 0.3 && other < 0.0016;
      if (!lone && keep >= Math.max(KEEP * b ** 1.5, 0.42 * stand)) continue;
      if (land.slope(x, z) > (lone ? 0.35 : STEEP) || onRoad(x, z) || inSite(x, z, 5.2) || inTown(x, z, 3.2) || !scenery.clear(x, z, 1.5)) continue;
      if (lone && (inSite(x, z, 8) || Math.hypot(x, z) < 34 || (lake && Math.hypot(x - lake.x, z - lake.z) < lake.r + 6))) continue;
      const ground = land.height(x, z);
      const low = ground < 260;
      if (lone && !low) continue;
      if (lone) {
        trees.push(x, ground - SINK, z, yaw * 2 * Math.PI, 11 + 6 * tall, KIND.giant);
        continue;
      }
      if (stand && low && other < 0.9) {
        trees.push(x, ground - SINK, z, yaw * 2 * Math.PI, young < 0.12 ? 2 + 2 * tall : 7.5 + 5 * tall, KIND.birch);
        continue;
      }
      const dead = kind < 0.05 + 0.1 * sm(350, 800, ground);
      const sapling = !dead && young < 0.06 + 0.14 * (1 - b);
      const h = sapling ? 1.3 + 2.4 * tall : (9 + 11 * b) * (0.75 + 0.4 * tall) * (1 - 0.4 * sm(300, 800, ground));
      const two = cut < 0.5 ? 0 : 1;
      if (dead && other < 0.3) {
        trees.push(x, ground - SINK, z, yaw * 2 * Math.PI, 9 + 5 * tall, KIND.wreck);
        continue;
      }
      if (!dead && !sapling && b > 0.5 && other < 0.45 * sm(0.5, 0.8, b)) {
        trees.push(x, ground - SINK, z, yaw * 2 * Math.PI, Math.min(30, h * 1.35), KIND.tall);
        continue;
      }
      trees.push(x, ground - SINK, z, yaw * 2 * Math.PI, h, dead ? 6 + two : Math.floor((kind * 3 * 7) % 3) * 2 + two);
    }
  return Float32Array.from(trees);
}
// the plan over that array
export function forestFrom(land, data) {
  const half = land.size / 2;
  const count = data.length / 6;
  // the trees by 32 m cell, for near()
  const g = Math.ceil(land.size / GRID);
  const start = new Int32Array(g * g + 1);
  const cellOf = (x, z) => Math.min(g - 1, Math.max(0, Math.floor((z + half) / GRID))) * g + Math.min(g - 1, Math.max(0, Math.floor((x + half) / GRID)));
  for (let t = 0; t < count; t++) start[cellOf(data[t * 6], data[t * 6 + 2]) + 1]++;
  for (let c = 0; c < g * g; c++) start[c + 1] += start[c];
  const fill = start.slice(0, g * g);
  const order = new Int32Array(count);
  for (let t = 0; t < count; t++) order[fill[cellOf(data[t * 6], data[t * 6 + 2])]++] = t;
  return {
    count,
    data,
    // the trunks whose centres lie within r of (x, z): { i, x, z, r }
    near(x, z, r) {
      const out = [];
      const c0 = Math.max(0, Math.floor((x - r + half) / GRID));
      const c1 = Math.min(g - 1, Math.floor((x + r + half) / GRID));
      const r0 = Math.max(0, Math.floor((z - r + half) / GRID));
      const r1 = Math.min(g - 1, Math.floor((z + r + half) / GRID));
      for (let row = r0; row <= r1; row++)
        for (let col = c0; col <= c1; col++)
          for (let q = start[row * g + col]; q < start[row * g + col + 1]; q++) {
            const t = order[q];
            const tx = data[t * 6];
            const tz = data[t * 6 + 2];
            if (Math.hypot(tx - x, tz - z) <= r) out.push({ i: t, x: tx, z: tz, r: trunkRadius(data[t * 6 + 4]) });
          }
      return out;
    },
  };
}

// every tree within 70 m of the camera, from anywhere in its 32 m cell
const NEAR = 93;
// the impostor sheet's cells, one per model
const CELLS = 12;
// trees cross from mesh to impostor between these camera distances, each pixel one or the other by the same dither
const FADE = '50.0, 70.0';
const IGN = 'float fIgn(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';
const SNOW = 'vec3(0.86, 0.89, 0.93)';
// how much sun a tree takes where its own crown shades it but no shadow map reaches
const SELF = '0.42';
// the paint switch, and the map read blurred by b mip levels when painted
const PAINT = (b) => `
#ifndef PAINT_U
#define PAINT_U
#ifdef PAINT
#define uPaint 1.0
#else
#define uPaint 0.0
#endif
#endif
#if defined(USE_MAP) && defined(PAINT)
#define PAINT_MAP vec4 sampledDiffuseColor = texture2D(map, vMapUv, ${b}); diffuseColor *= sampledDiffuseColor;
#elif defined(USE_MAP)
#define PAINT_MAP vec4 sampledDiffuseColor = texture2D(map, vMapUv); diffuseColor *= sampledDiffuseColor;
#endif`;

// bends a tree standing at at with the wind: p is the point in metres from its foot; gusts run through the wood, and the boughs flutter
const SWAY = `
uniform vec4 uSway;
vec3 fSway(vec3 at, vec3 p, float flutter) {
  if (uSway.z <= 0.0) return vec3(0.0);
  float own = fract(sin(dot(at.xz, vec2(12.9898, 78.233))) * 43758.5453);
  float t = uSway.w;
  float gust = 0.5 + 0.5 * sin(0.8 * t - 0.055 * dot(at.xz, uSway.xy) + 1.4 * sin(0.021 * at.x - 0.017 * at.z + 0.13 * t));
  float swing = 0.3 + 0.75 * gust + (0.18 + 0.3 * gust) * sin((1.5 + 0.7 * own) * t + 6.28 * own);
  float h = max(p.y, 0.0) / 17.0;
  float bend = 1.15 * uSway.z * swing * h * sqrt(h + 0.02);
  vec3 go = vec3(uSway.x, -0.35 * bend * h, uSway.y) * bend;
  go += vec3(-uSway.y, 0.0, uSway.x) * 0.22 * bend * sin(1.1 * t + 9.0 * own);
  float out_ = length(p.xz);
  float shake = flutter * uSway.z * (0.3 + 0.7 * gust) * 0.075 * min(out_, 3.0);
  return go + shake * vec3(0.4 * sin(6.1 * t + 2.3 * p.x + 7.0 * own), sin(5.2 * t + 1.7 * p.y + 1.9 * (p.x + p.z) + 6.28 * own), 0.4 * sin(6.7 * t + 2.1 * p.z));
}`;

// settles snow in drifts on the top faces of the boughs, as much as each vertex holds, lit as if it faced the sky
function snowOnBoughs(material, wind) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    Object.assign(s.uniforms, wind);
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
  vec4 fAt = instanceMatrix * vec4(transformed, 1.0);
  fAt.xyz += fSway(instanceMatrix[3].xyz, fAt.xyz - instanceMatrix[3].xyz, 1.0);
  mvPosition = modelViewMatrix * fAt;
  gl_Position = projectionMatrix * mvPosition;
#endif`).replace('#include <common>', `#include <common>\n${SWAY}`).replace('#include <common>', '#include <common>\nattribute float aSnow;\nvarying float vSnow;\nvarying float vFade;\nvarying float vWard;\nvarying vec3 vStand;\nuniform vec3 uFrom;').replace('#include <begin_vertex>', `#include <begin_vertex>
  vSnow = aSnow;
  vWard = 0.0;
  vStand = position;
#ifdef USE_INSTANCING
  vStand = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
  vWard = max(0.0, dot(normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal).xz, uFrom.xy)) * uFrom.z;
  vFade = smoothstep(${FADE}, distance((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz, cameraPosition.xz));
#else
  vFade = 0.0;
#endif`);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vSnow;
varying float vFade;
varying float vWard;
varying vec3 vStand;
${IGN}
${PAINT('2.5')}
float fHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fHash(i), fHash(i + vec2(1.0, 0.0)), f.x), mix(fHash(i + vec2(0.0, 1.0)), fHash(i + 1.0), f.x), f.y);
}`
      )
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (fIgn(gl_FragCoord.xy) < vFade) discard;')
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n  PAINT_MAP\n#endif')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.directDiffuse *= mix(1.0, ${SELF}, smoothstep(72.0, 88.0, length(vViewPosition)));`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{
  vec3 skyV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float drift = fNoise(vMapUv * vec2(9.0, 5.0)) * 0.65 + fNoise(vMapUv * 31.0) * 0.35;
  float white = (gl_FrontFacing ? vSnow : 0.0) * smoothstep(mix(0.47, 0.52, uPaint), mix(0.6, 0.545, uPaint), drift);
  // driven snow on the windward side of trunks and boughs
  if (vWard > 0.3) {
    float cake = 0.6 * fNoise(vec2((vStand.x + vStand.z) * 2.3, vStand.y * 0.8)) + 0.4 * fNoise(vec2((vStand.x - vStand.z) * 11.0, vStand.y * 5.0));
    white = max(white, 0.85 * smoothstep(0.0, 0.05, vWard * 0.55 + 0.9 * cake - 0.98));
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW}, white);
  normal = normalize(mix(normal, skyV, 0.7 * white));
}`
      );
  };
  material.customProgramCacheKey = () => `boughs:${material.type}`;
  return material;
}

// stands each impostor upright at its tree, turned to face the camera, faded in where the meshes fade out
function standImpostors(material, uniforms) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aTree;\nattribute float aUp;\nattribute float aKind;\nattribute float aWide;\nvarying float vFade;' + SWAY)
      .replace(
        '#include <beginnormal_vertex>',
        `vec2 fFace = normalize(cameraPosition.xz - aTree.xz + vec2(1e-4, 0.0));
vec3 objectNormal = normalize(vec3(fFace.x, 0.45, fFace.y));`
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 fFoot = aTree.xyz + vec3(0.0, aUp, 0.0);
vec3 transformed = fFoot + vec3(fFace.y, 0.0, -fFace.x) * position.x * aTree.w * aWide + vec3(0.0, position.y * aTree.w, 0.0);
transformed += fSway(aTree.xyz, transformed - fFoot, 0.0);
vFade = smoothstep(${FADE}, distance(aTree.xz, cameraPosition.xz));
if (vFade <= 0.0) transformed = vec3(0.0, -1e5, 0.0);`
      )
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n  vMapUv.x = (vMapUv.x + aKind) / ${CELLS}.0;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vFade;
${IGN}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (fIgn(gl_FragCoord.xy) >= vFade) discard;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  reflectedLight.directDiffuse *= ${SELF};`);
  };
  material.customProgramCacheKey = () => `impostors:${material.type}`;
  return material;
}

// the forest drawn round the camera: trees within 93 m of its 32 m cell as meshes, the rest as camera-facing impostors baked from them; ground: the terrain as drawn, for the far ones to stand on
// made: another wood's own trees, to draw this one with
export function createForest(THREE, land, plan, { fogged = (m) => m, renderer, shade = null, ground = null, made = null } = {}) {
  const { geometries, spans, atlas } = made ?? makeTrees(THREE);
  // where the wind goes, how hard it blows and the seconds it has blown
  const wind = { uSway: { value: new THREE.Vector4(0, 1, 0, 0) } };
  const map = made?.map ?? new THREE.CanvasTexture(atlas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const bough = fogged(inShade(THREE, snowOnBoughs(new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true }), wind), shade), 'boughs');
  const group = new THREE.Group();
  // drawn after what is solid, before the sky, so hidden trees are never painted
  const LATE = 0.3;
  const tris = geometries.map((g) => g.index.count / 3);
  const near = geometries.map((g) => {
    const m = new THREE.InstancedMesh(g, bough, 16);
    m.count = 0;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.renderOrder = LATE;
    group.add(m);
    return m;
  });
  // the impostors: each model drawn once, lit only by an even light, into a strip of cells, each as wide as its model needs
  const CW = 128;
  const sheet = made?.sheet ?? new THREE.WebGLRenderTarget(CW * CELLS, CW * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  if (renderer && !made) {
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xffffff, Math.PI));
    const cam = new THREE.OrthographicCamera(-0.25, 0.25, 1.0, -0.02, -5, 5);
    const was = { target: renderer.getRenderTarget(), clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
    renderer.setRenderTarget(sheet);
    renderer.setClearColor(0x1c2a22, 0);
    renderer.clear();
    sheet.scissorTest = true;
    for (let k = 0; k < CELLS; k++) {
      cam.left = -spans[k];
      cam.right = spans[k];
      cam.updateProjectionMatrix();
      const one = new THREE.Mesh(geometries[k], bough);
      scene.add(one);
      sheet.viewport.set(k * CW, 0, CW, CW * 2);
      sheet.scissor.set(k * CW, 0, CW, CW * 2);
      renderer.setRenderTarget(sheet);
      renderer.render(scene, cam);
      scene.remove(one);
    }
    sheet.scissorTest = false;
    sheet.viewport.set(0, 0, CW * CELLS, CW * 2);
    renderer.setRenderTarget(was.target);
    renderer.setClearColor(was.clear, was.alpha);
  }
  const quad = new THREE.PlaneGeometry(0.5, 1.02).translate(0, 0.49, 0);
  const far = new THREE.InstancedBufferGeometry();
  far.index = quad.index;
  far.setAttribute('position', quad.getAttribute('position'));
  far.setAttribute('normal', quad.getAttribute('normal'));
  far.setAttribute('uv', quad.getAttribute('uv'));
  const tree = new Float32Array(plan.count * 4);
  const kind = new Float32Array(plan.count);
  const wide = new Float32Array(plan.count);
  for (let i = 0; i < plan.count; i++) {
    tree.set([plan.data[i * 6], plan.data[i * 6 + 1], plan.data[i * 6 + 2], plan.data[i * 6 + 4]], i * 4);
    kind[i] = plan.data[i * 6 + 5];
    wide[i] = treeShape(plan.data[i * 6 + 3], plan.data[i * 6 + 4])[0] * (spans[kind[i]] / 0.25);
  }
  far.setAttribute('aTree', new THREE.InstancedBufferAttribute(tree, 4));
  far.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 1));
  far.setAttribute('aWide', new THREE.InstancedBufferAttribute(wide, 1));
  far.instanceCount = plan.count;
  quad.dispose();
  // how far each far tree is moved up or down to stand on its piece of ground as drawn
  const ups = new THREE.InstancedBufferAttribute(new Float32Array(plan.count), 1);
  far.setAttribute('aUp', ups);
  const settled = ground?.levels.map(() => 255);
  const on = ground ? Array.from(ground.levels, () => []) : [];
  if (ground) for (let i = 0; i < plan.count; i++) on[ground.piece(tree[i * 4], tree[i * 4 + 2])].push(i);
  function settle() {
    ground?.levels.forEach((level, k) => {
      if (level === settled[k]) return;
      settled[k] = level;
      for (const i of on[k]) {
        const [x, z] = [tree[i * 4], tree[i * 4 + 2]];
        ups.array[i] = level ? ground.height(x, z) - land.height(x, z) : 0;
      }
      if (on[k].length) ups.needsUpdate = true;
    });
  }
  const standin = fogged(inShade(THREE, standImpostors(new THREE.MeshLambertMaterial({ map: sheet.texture, alphaTest: 0.4 }), wind), shade, 'aTree.y'), 'impostors');
  const impostors = new THREE.Mesh(far, standin);
  impostors.frustumCulled = false;
  impostors.renderOrder = LATE;
  group.add(impostors);
  const stats = { near: 0, far: plan.count, tris: plan.count * 2 };
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const tip = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  let cell = null;
  let list = [];
  // trees this near always count as in view, and the view is taken this much wider, in radians a side
  const [BY, WIDER] = [14, 0.24];
  // from here on, with 1.5 m to walk before the next look, a tree is its picture alone
  const GONE = 71.6;
  // in view first, so the camera draws only those while all cast shadows
  function face(pos, look) {
    const by = geometries.map(() => [[], []]);
    for (const t of list) {
      const d = plan.data;
      const [dx, dz] = [d[t.i * 6] - pos[0], d[t.i * 6 + 2] - pos[2]];
      const far = Math.hypot(dx, dz);
      const a = look ? Math.atan2(-dx, -dz) - look.yaw : 0;
      const off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      by[d[t.i * 6 + 5]][far < BY || (off < (look?.half ?? 9) + WIDER + 4 / far && !(look && far > GONE)) ? 0 : 1].push([far, t.i]);
    }
    by.forEach(([seen, rest], k) => {
      let m = near[k];
      const all = seen.length + rest.length;
      if (all > m.instanceMatrix.count) {
        group.remove(m);
        m.dispose();
        m = near[k] = new THREE.InstancedMesh(geometries[k], bough, Math.ceil(all * 1.5));
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        m.renderOrder = LATE;
        group.add(m);
      }
      seen.sort((p, q) => p[0] - q[0]);
      [...seen, ...rest].forEach(([, i], n) => m.instanceMatrix.array.set(shapes.get(i), n * 16));
      Object.assign(m.userData, { all, seen: seen.length });
      m.count = all;
      m.onBeforeShadow = () => (m.count = all);
      m.onBeforeRender = () => (m.count = seen.length);
      m.instanceMatrix.needsUpdate = true;
    });
  }
  let shapes = new Map();
  let faced = null;
  return {
    group,
    stats,
    made: { geometries, spans, atlas, map, sheet },
    // the wind at s seconds: speed in m/s from dir; still trees hold still
    blow({ s = 0, speed = 0, dir = 0, still = false }) {
      const k = Math.min(1, Math.max(0, (speed - 0.4) / 19));
      wind.uSway.value.set(-Math.sin(dir), Math.cos(dir), still ? 0 : k ** 0.8, s % 7200);
    },
    // swaps the meshes in and out as the camera crosses 32 m cells; look { yaw, half } leaves out those far outside the view
    update(pos, look = null) {
      settle();
      const cx = (Math.floor(pos[0] / 32) + 0.5) * 32;
      const cz = (Math.floor(pos[2] / 32) + 0.5) * 32;
      const key = `${cx},${cz}`;
      const turned = look && faced ? Math.abs(Math.atan2(Math.sin(look.yaw - faced.yaw), Math.cos(look.yaw - faced.yaw))) > 0.14 || Math.abs(look.half - faced.half) > 0.02 || Math.hypot(pos[0] - faced.x, pos[2] - faced.z) > 1.5 : Boolean(look) !== Boolean(faced);
      if (key === cell && !turned) return;
      faced = look && { ...look, x: pos[0], z: pos[2] };
      if (key === cell) return void face(pos, look);
      cell = key;
      list = plan.near(cx, cz, NEAR);
      const was = shapes;
      shapes = new Map();
      const d = plan.data;
      for (const { i } of list) {
        if (was.has(i)) {
          shapes.set(i, was.get(i));
          continue;
        }
        at.set(d[i * 6], d[i * 6 + 1], d[i * 6 + 2]);
        const [w, lean, dir] = treeShape(d[i * 6 + 3], d[i * 6 + 4]);
        size.set(d[i * 6 + 4] * w, d[i * 6 + 4], d[i * 6 + 4] * w);
        q.setFromAxisAngle(up, d[i * 6 + 3]).premultiply(tip.setFromAxisAngle(axis.set(Math.cos(dir), 0, Math.sin(dir)), lean));
        shapes.set(i, new Float32Array(m4.compose(at, q, size).elements));
      }
      face(pos, look);
      stats.near = list.length;
      stats.far = plan.count - list.length;
      stats.tris = near.reduce((a, m, k) => a + m.count * tris[k], 0) + stats.far * 2;
    },
    dispose() {
      near.forEach((m) => m.dispose());
      far.dispose();
      bough.dispose();
      standin.dispose();
      if (made) return;
      geometries.forEach((g) => g.dispose());
      map.dispose();
      sheet.dispose();
    },
  };
}
