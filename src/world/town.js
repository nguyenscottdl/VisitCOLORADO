// The frozen town below the clouds: a seeded plan and the three.js scene that draws it

import { fitLift } from './levers.js';
import { groundHeight, WALK } from './walk.js';
import { WEATHERS } from './weather.js';
import { loadKit } from './kit.js';
import { siteSolids, siteAt, indoors, roofedAt, deckAt, blownIn, worldToSite, SITES, SHAFTS, CELLAR, siteToWorld } from './sites.js';
import { createBelow } from './below.js';
import { createIndoors } from './indoors.js';
import { HIGH, LIFT } from './highplan.js';
import { BUTTONS, LEAFZ, slideAt } from './towerlift.js';
import { createLeaves } from './joinery.js';
import { valleySwings } from './swings.js';
import { DOORS, FAR, roomAt } from './rooms.js';
import { createHandheld, lightAt, WARMTH } from './handheld.js';
import { createHologram } from './hologram.js';
import { createMeteors, glowAt } from './meteors.js';
import { createShelf, SHELF, SHELF_GLSL } from './shelf.js';
import { planScenery, BRIDGE } from './scenery.js';
import { placesInSteps } from './places.js';
import { POD } from './descent.js';
import { makeHere, premake, finish } from './make.js';
import { bulk, trodden as boardsOf } from './bulk.js';
import { createBrush, BRUSH_GLSL } from './brush.js';
import { createTerrain, SUNLIT_SNOW } from './terrain.js';
import { planForest, createForest } from './forest.js';
import { createPoles } from './poles.js';
import { planScatter, createScatter } from './scatter.js';
import { createGrass } from './grass.js';
import { covered, createSnowpack, settle, softness, PACK } from './snowpack.js';
import { createTracks } from './tracks.js';
import { createDither } from './dither.js';
import { LENS, fovAt } from './lens.js';
import { createFlare } from './flare.js';
import { skyAt, NOON, SUN_R, BODY_R, SEED } from './sky.js';
import { roomSky } from './indoorsky.js';

const FOG = 0xa9b3be;
const FOG_WHITE = 0xdfe5ea;
const FOG_DENSITY = 0.0017;
const FOG_FALL = 1 / 60;
// the light: the flat fallback's soft grey day, and the valley's low warm sun under a cool sky
const FLAT_LIGHT = { sky: 0xc4ced8, ground: 0x30353c, hemi: 2.1, sun: 0xe2e8ef, sunI: 0.9 };
const LAND_LIGHT = { sky: 0x9db4d0, ground: 0x48505a, hemi: 2.8, sun: 0xffc890, sunI: 4.4 };
const HAZE = 0.0007;
const HAZE_FALL = 1 / 1200;
const ZENITH = 0x6f8bb0;
const SHADOW_MAP = 2048;
const SHADOW_SPAN = 160;
const CALM = { ...WEATHERS[0], gust: 0.5, dir: 0 };
const CEILING = 75;
const SNOW_BOX = 40;
const SNOW_TALL = 18;
const NEAR_BOX = 14;
const AIR_WRAP = 12600;
const GROUND = 2600;
const GROUND_SEG = 240;
const PRINTS = 600;
const FILL = 0.028;

// small seeded random numbers in [0, 1)
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// the crater rim of the flat fallback and the walls of the places; the box blocks and rubble are gone
export function planTown(seed = 3050) {
  const r = rng(seed);
  const between = (a, b) => a + (b - a) * r();
  const ridge = [];
  for (let x = -1500; x <= 1500; x += 30) ridge.push({ x, z: -775 - 55 * Math.sin(x * 0.0021 + 1.3) - between(0, 30), h: 22 + 22 * Math.abs(Math.sin(x * 0.004 + 0.7)) + between(0, 16) });
  return { blocks: [], rubble: [], ridge, solids: siteSolids() };
}

// a tileable grey noise texture, n×n, drawn in code
function noiseCanvas(n, seed, { cells = 8, octaves = 4, round = false, lo = 0 } = {}) {
  const r = rng(seed);
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  const img = g.createImageData(n, n);
  const layers = [];
  for (let o = 0; o < octaves; o++) {
    const m = cells << o;
    layers.push({ m, v: Float32Array.from({ length: m * m }, r) });
  }
  const at = ({ m, v }, x, y) => {
    const fx = (x / n) * m;
    const fy = (y / n) * m;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const p = (i, j) => v[((j % m) * m + (i % m)) % (m * m)];
    const a = p(x0, y0) + (p(x0 + 1, y0) - p(x0, y0)) * sx;
    const b = p(x0, y0 + 1) + (p(x0 + 1, y0 + 1) - p(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0;
      let amp = 0.5;
      for (const l of layers) {
        s += at(l, x, y) * amp;
        amp *= 0.5;
      }
      let a = 255;
      if (round) a = Math.max(0, 1 - Math.hypot(x / n - 0.5, (y / n - 0.5) * 1.6) * 2) ** 1.5 * 255 * Math.min(1, s * 1.6);
      const k = (y * n + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.round((lo + (1 - lo) * Math.min(1, s * 1.1)) * 255);
      img.data[k + 3] = Math.round(a);
    }
  g.putImageData(img, 0, 0);
  return c;
}

// the walker's ground height, in GLSL
const GROUND_GLSL = /* glsl */ `
float groundAt(vec2 p) {
  float fl = min(1.0, length(p) / 60.0);
  return fl * (1.6 * sin(p.x * 0.021 + 0.4) * sin(p.y * 0.017) + 0.8 * sin(p.x * 0.07 + p.y * 0.05));
}`;

// the land's height in GLSL: its heightmap texture, across each cell's two triangles as land.height
const LAND_GLSL = /* glsl */ `
uniform sampler2D uHeight;
uniform float uLandSize;
uniform float uLandRes;
float landAt(ivec2 c) {
  return texelFetch(uHeight, clamp(c, ivec2(0), ivec2(int(uLandRes) - 1)), 0).r;
}
float groundAt(vec2 p) {
  float cell = uLandSize / (uLandRes - 1.0);
  vec2 g = clamp((p + 0.5 * uLandSize) / cell, vec2(0.0), vec2(uLandRes - 1.0));
  ivec2 i = ivec2(min(floor(g), vec2(uLandRes - 2.0)));
  vec2 f = g - vec2(i);
  float a = landAt(i);
  float b = landAt(i + ivec2(0, 1));
  float c = landAt(i + ivec2(1, 1));
  float d = landAt(i + ivec2(1, 0));
  return f.x + f.y <= 1.0 ? a + f.x * (d - a) + f.y * (b - a) : c + (1.0 - f.x) * (b - c) + (1.0 - f.y) * (d - c);
}`;

// vertex side of a flake smeared along its motion over the shutter's time: sets the point size and the streak
const STREAK_VERT = /* glsl */ `
uniform vec2 uRes;
varying vec2 vDir;
varying float vHalf;
varying float vSize;
uniform float uShut;
float streak(vec3 p, vec3 vel, float px, float shut) {
  vec4 c0 = gl_Position;
  vec4 c1 = projectionMatrix * modelViewMatrix * vec4(p - vel * uShut * shut, 1.0);
  vec2 d = c1.w > 0.01 ? (c0.xy / c0.w - c1.xy / c1.w) * 0.5 * uRes : vec2(0.0);
  vHalf = min(max(px, 1.5) * 0.5, 40.0);
  float len = min(length(d), 96.0 - 2.0 * vHalf);
  vSize = 2.0 * vHalf + len;
  gl_PointSize = vSize;
  vDir = len > 0.01 ? normalize(d) * vec2(1.0, -1.0) * len * 0.5 : vec2(0.0);
  return sqrt(2.0 * vHalf / vSize);
}`;
// fragment side: where this fragment sits on the flake once the streak is taken out, -0.5..0.5 across
const STREAK_FRAG = /* glsl */ `
varying vec2 vDir;
varying float vHalf;
varying float vSize;
// how much is left of it here: a smeared flake thins and fades toward both ends
float smear = 1.0;
vec2 onFlake() {
  vec2 pc = (gl_PointCoord - 0.5) * vSize;
  vec2 ba = 2.0 * vDir;
  float bb = dot(ba, ba);
  float h = bb > 1e-4 ? clamp(dot(pc + vDir, ba) / bb, 0.0, 1.0) : 0.5;
  float hump = 4.0 * h * (1.0 - h);
  smear = mix(1.0, hump, clamp(vSize / (2.0 * vHalf) - 1.0, 0.0, 1.0));
  return (pc + vDir - ba * h) / (2.0 * vHalf * mix(0.35, 1.0, smear));
}`;

// a layer of falling flakes in a box that follows the camera and rides the air
function flakeShaders({ box, tall, low, alpha, near, bokeh, ground }) {
  const f = (x) => x.toFixed(2);
  const vertex = /* glsl */ `
uniform float uTime;
uniform vec3 uCam;
uniform vec2 uAir;
uniform vec2 uWind;
uniform float uPx;
uniform float uBig;
uniform float uSquall;
uniform float uFogD;
uniform vec3 uFogCol;
attribute vec4 aFlake;
varying float vA;
varying float vRot;
varying float vIrr;
varying vec3 vCol;
${STREAK_VERT}
${ground}
${SHELF_GLSL}
// keeps a point in the box round the camera
vec2 boxed(vec2 q) {
  return uCam.xz + mod(q - uCam.xz + ${f(box / 2)}, ${f(box)}) - ${f(box / 2)};
}
void main() {
  float t = uTime;
  float seed = aFlake.w;
  float ph = seed * 60.0;
  float w = 6.2832 * aFlake.z;
  // the harder it blows the more each flake is thrown about
  float toss = 0.25 * (1.0 + 2.4 * uSquall * fract(seed * 5.3));
  vec3 p = position;
  float floorY = uCam.y - ${f(low)};
  p.y = mod(p.y - t * aFlake.y - floorY, ${f(tall)}) + floorY;
  vec2 from = p.xz + uAir;
  p.xz = boxed(from + toss * vec2(sin(w * t + ph), cos(0.83 * w * t + ph * 1.7)));
  // once it is down it lies where it landed, then melts into the rest
  float age = (topAt(p.xz) + 0.012 - p.y) / aFlake.y;
  float lies = 1.0;
  if (age > 0.0) {
    vec2 q = p.xz;
    for (int i = 0; i < 2; i++) {
      float then = t - age;
      q = boxed(from - uWind * age + toss * vec2(sin(w * then + ph), cos(0.83 * w * then + ph * 1.7)));
      age = max(0.0, (topAt(q) + 0.012 - p.y) / aFlake.y);
    }
    if (age > 0.0) {
      float top = topAt(q) + 0.012;
      float stay = min(${bokeh ? '0.05' : 'mix(2.6, 0.5, uSquall)'}, (top - floorY) / aFlake.y);
      lies = 1.0 - smoothstep(0.55 * stay, stay, age);
      p = vec3(q.x, top, q.y);
    }
  }
  if (lies <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }
  vec2 rel = p.xz - uCam.xz;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = length(mv.xyz);
  float px = uPx * uBig * aFlake.x / max(dist, 0.05);
  vec3 vel = vec3(uWind.x + toss * w * cos(w * t + ph), -aFlake.y * (0.4 + 2.2 * uSquall * fract(seed * 9.1)), uWind.y - 0.83 * toss * w * sin(0.83 * w * t + ph * 1.7));
  if (age > 0.0) vel = vec3(0.0);
  float spread = streak(p, vel, px, 0.35 + 0.95 * fract(seed * 7.7));
  float fog = 1.0 - exp(-uFogD * dist);
  float edge = smoothstep(${f(box / 2)}, ${f(box / 2 - Math.min(4, box / 6))}, max(abs(rel.x), abs(rel.y)));
  vA = ${f(alpha)} * spread * min(1.0, 0.25 + px / 2.0) * edge * smoothstep(${f(near)}, ${f(near * 2)}, dist) * (1.0 - 0.75 * fog) * lies;
  // in a wind the flakes come in curtains that ride with it
  vA *= mix(1.0, 0.3 + 1.1 * (0.5 + 0.5 * sin(position.x * 0.21 + 2.0 * sin(position.z * 0.105))), uSquall);
  vCol = mix(min(uFogCol * 1.2 + 0.08, vec3(1.0)), uFogCol, fog);
  vRot = seed * 6.2832 + t * (seed - 0.5) * 5.0;
  vIrr = fract(seed * 13.7);
}`;
  const shape = bokeh
    ? 'float al = vA * smoothstep(1.0, 0.72, r) * (0.8 + 0.2 * smoothstep(0.45, 0.9, r));'
    : `float a = atan(c.y, c.x);
  float R = 0.58 + (0.14 + 0.12 * vIrr) * cos(6.0 * a + vIrr * 6.0) + 0.1 * cos(2.0 * a + vIrr * 20.0);
  float al = vA * smoothstep(R, R * 0.35, r);`;
  const fragment = /* glsl */ `
varying float vA;
varying float vRot;
varying float vIrr;
varying vec3 vCol;
${STREAK_FRAG}
void main() {
  vec2 c = onFlake();
  float cs = cos(vRot);
  float sn = sin(vRot);
  c = mat2(cs, -sn, sn, cs) * c;
  float r = length(c) * 2.0;
  ${shape}
  al *= smear;
  if (al < 0.004) discard;
  gl_FragColor = vec4(vCol, al);
}`;
  return { vertex, fragment };
}

// snow blown along the ground, up to a metre high, over the flat snow or the land
const blowVert = (ground) => /* glsl */ `
uniform float uTime;
uniform vec3 uCam;
uniform vec2 uAir;
uniform vec2 uWind;
uniform float uPx;
uniform float uBig;
uniform float uBlowA;
uniform float uFogD;
uniform vec3 uFogCol;
attribute vec4 aBlow;
varying float vA;
varying vec3 vCol;
${STREAK_VERT}
${ground}
void main() {
  float seed = aBlow.z;
  vec3 p = position;
  p.xz += uAir * aBlow.y + 0.3 * vec2(sin(uTime * 2.1 + seed * 40.0), cos(uTime * 1.7 + seed * 31.0));
  vec2 rel = mod(p.xz - uCam.xz + 20.0, 40.0) - 20.0;
  p.xz = uCam.xz + rel;
  p.y = groundAt(p.xz) + aBlow.x * (0.8 + 0.2 * sin(uTime * 3.0 + seed * 50.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = length(mv.xyz);
  float px = uPx * uBig * aBlow.w / max(dist, 0.05);
  float spread = streak(p, vec3(uWind.x * aBlow.y, 0.0, uWind.y * aBlow.y), px, 0.8 + 0.8 * fract(seed * 3.9));
  float fog = 1.0 - exp(-uFogD * dist);
  vA = uBlowA * spread * (0.35 + 0.65 * fract(seed * 7.3)) * min(1.0, px * px) * smoothstep(20.0, 14.0, max(abs(rel.x), abs(rel.y))) * smoothstep(0.3, 1.0, dist) * (1.0 - fog);
  vCol = mix(min(uFogCol * 1.2 + 0.08, vec3(1.0)), uFogCol, fog);
}`;
const BLOW_FRAG = /* glsl */ `
varying float vA;
varying vec3 vCol;
${STREAK_FRAG}
void main() {
  float al = vA * smoothstep(0.5, 0.1, length(onFlake()));
  al *= smear;
  if (al < 0.004) discard;
  gl_FragColor = vec4(vCol, al);
}`;

// sun glints off snow grains within 10 m, two grains to a 12 cm cell, each lit when its facet mirrors the sun to the eye
const GLINT = /* glsl */ `{
  vec3 toCam = cameraPosition - vGlW;
  float d = length(toCam);
  if (d < 10.0 && uGlint > 0.0) {
    vec2 q = vGlW.xz / 0.12;
    vec2 cell = floor(q);
    vec2 f = fract(q);
    vec3 hv = normalize(toCam / d + uSun);
    vec2 fw = max(0.7 * fwidth(q), vec2(0.12));
    float g = 0.0;
    for (int k = 0; k < 2; k++) {
      vec2 c = cell + float(k) * 17.31;
      vec4 h = fract(sin(vec4(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)), dot(c, vec2(113.5, 271.9)))) * 43758.5453);
      vec3 n = normalize(vec3(h.x * 2.0 - 1.0, 1.1, h.y * 2.0 - 1.0));
      float spec = pow(max(dot(n, hv), 0.0), 2000.0);
      g += spec * smoothstep(1.0, 0.4, length((f - 0.15 - 0.7 * h.zw) / fw));
    }
    gl_FragColor.rgb += vec3(6.0 * g * smoothstep(10.0, 4.0, d) * uGlint);
  }
}`;

// the ground mesh's own height at (x, z): the walker's formula at its cell's corners, across the cell's triangle
export function meshHeight(x, z) {
  const s = GROUND / GROUND_SEG;
  const u0 = (x + GROUND / 2) / s;
  const v0 = (z + GROUND / 2) / s;
  const ix = Math.min(GROUND_SEG - 1, Math.max(0, Math.floor(u0)));
  const iz = Math.min(GROUND_SEG - 1, Math.max(0, Math.floor(v0)));
  const u = u0 - ix;
  const v = v0 - iz;
  const x0 = ix * s - GROUND / 2;
  const z0 = iz * s - GROUND / 2;
  const ha = groundHeight(x0, z0);
  const hb = groundHeight(x0, z0 + s);
  const hc = groundHeight(x0 + s, z0 + s);
  const hd = groundHeight(x0 + s, z0);
  return u + v <= 1 ? ha + u * (hd - ha) + v * (hb - ha) : hc + (1 - u) * (hb - hc) + (1 - v) * (hd - hc);
}

// a boot print pressed into snow, right foot on the right half, left on the left: floor, treads, a shadowed and a lit wall
function printCanvas() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const g = c.getContext('2d');
  const boot = (ox, flip) => {
    const X = (x) => ox + (flip ? 64 - x : x);
    const p = new Path2D();
    p.moveTo(X(30), 6);
    p.bezierCurveTo(X(48), 4, X(56), 22, X(55), 44);
    p.bezierCurveTo(X(54), 64, X(48), 80, X(47), 94);
    p.bezierCurveTo(X(46), 100, X(44), 104, X(44), 108);
    p.bezierCurveTo(X(46), 118, X(48), 140, X(42), 152);
    p.bezierCurveTo(X(36), 158, X(24), 158, X(20), 150);
    p.bezierCurveTo(X(14), 138, X(16), 118, X(20), 108);
    p.bezierCurveTo(X(21), 100, X(18), 92, X(14), 80);
    p.bezierCurveTo(X(8), 62, X(8), 36, X(12), 22);
    p.bezierCurveTo(X(16), 10, X(22), 6, X(30), 6);
    g.save();
    g.lineWidth = 7;
    g.strokeStyle = 'rgba(236, 241, 246, 0.55)';
    g.stroke(p);
    g.fillStyle = 'rgba(138, 151, 170, 0.92)';
    g.fill(p);
    g.clip(p);
    g.fillStyle = 'rgba(112, 125, 145, 0.9)';
    for (let y = 12; y < 154; y += 10) if (y < 92 || y > 112) g.fillRect(ox, y, 64, 4);
    const wall = g.createLinearGradient(ox, 0, ox + 64, 160);
    wall.addColorStop(0, 'rgba(92, 104, 124, 0.95)');
    wall.addColorStop(1, 'rgba(226, 232, 240, 0.95)');
    g.lineWidth = 8;
    g.strokeStyle = wall;
    g.stroke(p);
    g.restore();
  };
  boot(0, true);
  boot(64, false);
  return c;
}

// fades each print by the snow that has fallen since it was made, and picks its foot from the texture
function addFade(material, uniforms) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBirth;\nattribute float aSide;\nuniform float uS;\nvarying float vFade;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n  vMapUv.x = vMapUv.x * 0.5 + aSide;\n  vFade = exp(-(uS - aBirth) * ${FILL});`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.a *= vFade;');
  };
  return material;
}

// adds sun glints to a ground material, scaled by a GLSL weight
function addGlints(material, uniforms, weight = '1.0') {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vGlW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlW;\nuniform vec3 uSun;\nuniform float uGlint;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${GLINT.replace('uGlint);', `uGlint * (${weight}));`)}`);
  };
  return material;
}

// fog density for weather fog 0..1: 0.0012 in clear air (about 3 km) to 0.04 in a whiteout (about 100 m)
export const fogDensity = (fog) => 0.0012 * (0.04 / 0.0012) ** Math.min(1, Math.max(0, (fog - 0.2) / 0.75));

// the painted look: light in soft steps, and colour graded warm in the light and blue in the shade
export const PAINT_HEAD = /* glsl */ `
#ifndef PAINT_U
#define PAINT_U
#ifdef PAINT
#define uPaint 1.0
#else
#define uPaint 0.0
#endif
#endif
float paintStep = 0.7;
float paintLight(float d) {
#ifdef PAINT
  float q = d * 4.0;
  return mix(d, (floor(q) + smoothstep(0.35, 0.65, fract(q))) / 4.0, paintStep);
#else
  return d;
#endif
}
#if defined(PAINT) && !defined(NO_BRUSH)
${BRUSH_GLSL}
#ifdef BRUSH_GRAIN
varying vec2 vGrain;
#endif
#endif`;
// how strongly strokes show: in tone, on bright snow, as raised paint, and in hue
const STROKE = { tone: '0.11', snow: '0.04', ridge: '0.13', hue: '0.05' };
// what a bank does to the colour under it, in its own shade and on its lit side
const BANK = { shade: 'vec3(0.83, 0.86, 0.92)', light: 'vec3(1.12, 1.09, 1.04)' };
export const PAINT_GRADE = /* glsl */ `
#ifdef PAINT
{
  vec3 pc = gl_FragColor.rgb;
#ifndef NO_BRUSH
  // each stroke a touch lighter or darker, warmer or cooler, its raised paint catching the light
  float bd = length(vFogW - cameraPosition);
#ifdef BRUSH_GRAIN
  vec4 bk = brushOn(vGrain, bd);
#else
  vec4 bk = brushAt(vFogW, normalize(cross(dFdx(vFogW), dFdy(vFogW))), bd);
#endif
  float bw = smoothstep(0.55, 0.95, dot(pc, vec3(0.2126, 0.7152, 0.0722)));
  vec3 bs = (1.0 + mix(${STROKE.tone}, ${STROKE.snow}, bw) * (bk.r - 0.5) + ${STROKE.ridge} * (bk.b - 0.5)) * (1.0 + ${STROKE.hue} * (bk.g - 0.5) * vec3(1.0, 0.1, -1.0));
#ifdef BANKED
  // what is built is painted in the same banks of tone as the clouds and the mountains
#ifdef BRUSH_GRAIN
  float bt = brushBanks(vGrain, BANKED);
#else
  vec3 bn = abs(normalize(cross(dFdx(vFogW), dFdy(vFogW))));
  float bt = brushBanks(bn.y > 0.7 ? vFogW.xz : (bn.x > bn.z ? vFogW.zy : vFogW.xy), BANKED);
#endif
  // fainter on what is pale or strongly lit, where a bank shows most
  pc *= mix(mix(${BANK.shade}, ${BANK.light}, bt), vec3(1.0), max(0.5 * bw, 0.66 * smoothstep(0.16, 0.45, dot(pc, vec3(0.2126, 0.7152, 0.0722)))));
#endif
#endif
  float pl = dot(pc, vec3(0.2126, 0.7152, 0.0722));
  // shade blue and mid-tones warm and richer; the brightest snow stays as it is
  float ph = smoothstep(0.72, 0.9, pl);
  pc = mix(mix(vec3(pl), pc, 1.25) * mix(vec3(0.84, 0.93, 1.12), vec3(1.02, 1.0, 0.965), smoothstep(0.25, 0.75, pl)), pc, ph);
  // far off, everything leans blue
  float pd = smoothstep(150.0, 1500.0, length(vFogW - cameraPosition));
  pc = mix(pc, pc * vec3(0.74, 0.86, 1.06) + vec3(0.02, 0.05, 0.1), 0.75 * pd);
  float pq = pl * 5.0;
  // the darkest step is a wide one, so lamplight fades out over snow
  float pw = 0.3 * step(1.0, pq);
  pc *= mix(1.0, (floor(pq) + smoothstep(pw, 1.0 - pw, fract(pq))) / 5.0 / max(pl, 1e-3), 0.6 * (1.0 - ph));
#ifndef NO_BRUSH
  // laid on last, so the stepped light never hardens a stroke's edge
  pc *= bs;
#endif
  gl_FragColor.rgb = clamp(pc, 0.0, 1.0);
}
#endif`;

// ground fog thick near the ground, then a thin haze that thickens with distance, thins slowly with height and glows toward the sun
const HEIGHT_FOG = /* glsl */ `{
${PAINT_GRADE}
  vec3 ray = vFogW - cameraPosition;
  float k = uFogFall;
  float dy = ray.y;
  float lift = abs(k * dy) > 1e-4 ? (1.0 - exp(-k * dy)) / (k * dy) : 1.0;
  float tau = uFogD * length(ray) * exp(-k * max(cameraPosition.y, 0.0)) * lift;
  float k2 = uHazeFall;
  float lift2 = abs(k2 * dy) > 1e-4 ? (1.0 - exp(-k2 * dy)) / (k2 * dy) : 1.0;
  float tau2 = uHazeD * length(ray) * exp(-k2 * max(cameraPosition.y, 0.0)) * lift2;
  float toSun = pow(max(dot(normalize(ray), uSunDir), 0.0), 6.0);
  vec3 fogC = mix(uFogCol, uFogCol * vec3(0.8, 0.9, 1.06), uPaint);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogC, uSunCol, 0.35 * toSun), 1.0 - exp(-tau2));
  // the glow of the sun or the big body in the air before far things, spilling only from what clears the land
  if (uGlare.w > 0.001) {
    float ga = acos(clamp(dot(normalize(ray), uGlare.xyz), -1.0, 1.0));
    gl_FragColor.rgb += (uSunGlow + uBodyGlow) * uGlare.w * (0.3 * exp(-ga / 0.05) + 0.2 * exp(-ga / 0.2)) * (1.0 - exp(-2.0 * tau2));
  }
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogC, 1.0 - exp(-tau));
}`;

// the sky dome: horizon to zenith, with the sun's glow
const DOME_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const DOME_FRAG = /* glsl */ `
uniform vec3 uFogCol;
uniform vec3 uZenith;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uBodyDir;
uniform vec3 uBodyCol;
uniform float uStars;
uniform float uClear;
uniform float uAurora;
uniform float uFlash;
uniform float uTime;
uniform vec3 uShow;
uniform vec3 uSunGlow;
uniform vec3 uBodyGlow;
uniform vec3 uLamp;
uniform vec3 uLampCol;
uniform vec4 uCloud;
uniform sampler2D uBrush;
varying vec3 vDir;
float aHash(vec2 p) {
  vec3 q = fract(p.xyx * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// smooth noise over the plane
float aNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(aHash(i), aHash(i + vec2(1.0, 0.0)), f.x), mix(aHash(i + vec2(0.0, 1.0)), aHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// rolling noise in 0..1, coarse to fine
float aRoll(vec2 p, int n) {
  float s = 0.0;
  float k = 0.5;
  float all = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= n) break;
    s += k * aNoise(p);
    all += k;
    p = mat2(1.62, 1.18, -1.18, 1.62) * p + 5.7;
    k *= 0.48;
  }
  return s / all;
}
void main() {
  vec3 d = normalize(vDir);
  vec3 c = mix(uFogCol, uZenith, smoothstep(0.0, 0.65, d.y));
#ifdef PAINT
  c *= vec3(0.8, 0.9, 1.06);
#endif
  float s = max(dot(d, uSunDir), 0.0);
  c = mix(c, uSunCol, 0.35 * pow(s, 6.0) + 0.5 * pow(s, 64.0));
  // stars where the air is clear and the sun is down
  vec3 sg = floor(d * 260.0);
  float sh = fract(sin(dot(sg, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  c += uStars * uClear * smoothstep(0.0, 0.2, d.y) * step(0.9975, sh) * (sh - 0.9975) * 360.0 * vec3(0.8, 0.86, 1.0);
  // the aurora: curtains from noise round the sky at four depths; near, strong ones green, far, weak ones pinkish-orange
  if (uAurora > 0.001) {
    float az = atan(d.x, d.z);
    float el = asin(clamp(d.y, -1.0, 1.0));
    vec2 ring = vec2(cos(az), sin(az));
    vec3 au = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      vec2 o = vec2(${SEED.toFixed(1)} * 13.7 + fi * 37.1, fi * 19.3 - ${SEED.toFixed(1)} * 7.1);
      float lane = smoothstep(0.35, 0.7, aNoise(ring * 1.1 + o * 1.7 + vec2(0.0, uTime * 0.006)));
      if (lane <= 0.0) continue;
      float base = 0.22 + 0.12 * fi + 0.1 * (aNoise(ring * 1.6 + o + vec2(uTime * 0.004, 0.0)) - 0.5) + 0.04 * (aNoise(ring * 5.0 + o + vec2(0.0, uTime * 0.02)) - 0.5);
      float h = el - base;
      float fold = aNoise(ring * 7.0 + o.yx + vec2(uTime * 0.03, 0.0));
      float rays = 0.55 + 0.45 * aNoise(ring * 45.0 + o + vec2(uTime * 0.15, 0.0));
      float near = smoothstep(0.2, 0.6, base);
      float tall = (0.05 + 0.04 * fi) * (0.5 + 1.2 * fold);
      float curtain = (smoothstep(-0.015, 0.0, h) * exp(-max(h, 0.0) / tall) * rays * mix(0.25, 1.0, fold) + 0.1 * exp(-abs(h) / 0.08)) * lane * (0.55 + 0.45 * near);
      float k = smoothstep(0.4, 0.85, 0.4 * near + 0.75 * min(uAurora, 1.0) * (0.5 + 0.5 * fold)) * (1.0 - 0.3 * smoothstep(0.05, 0.3, h));
      vec3 hue = mix(vec3(1.0, 0.55, 0.48), vec3(0.2, 1.0, 0.55), k);
      // strong curtains run to violet at their tips
      hue = mix(hue, vec3(1.0, 0.55, 1.9), k * smoothstep(0.5, 2.2, h / tall) * smoothstep(0.45, 0.8, uAurora));
      au += curtain * hue;
    }
    // in a strong one a curtain coils overhead, frilled green along its lower edge and violet at the ends of its rays
    float coil = smoothstep(0.5, 0.95, uAurora);
    if (coil > 0.0 && d.y > 0.1) {
      vec2 p = d.xz / (d.y + 0.22) - vec2(0.35 * sin(${SEED.toFixed(1)} + uTime * 0.004), 0.35 * cos(${SEED.toFixed(1)} * 1.7 + uTime * 0.003));
      float wide = aNoise(p * 1.6 + vec2(${SEED.toFixed(1)}, uTime * 0.012)) - 0.5;
      p += 0.5 * wide;
      float r = length(p);
      float a = atan(p.y, p.x);
      vec2 spoke = vec2(cos(a), sin(a));
      float frill = 0.05 * (aNoise(spoke * 9.0 + r * 3.0 + vec2(uTime * 0.05, 0.0)) - 0.5) + 0.03 * (aNoise(spoke * 26.0 + vec2(0.0, uTime * 0.12)) - 0.5);
      float e = fract(-a / 6.28318 - 0.75 * log(r + 0.06) + uTime * 0.0015 + frill);
      float streak = 0.35 + 0.65 * aNoise(spoke * 34.0 + vec2(uTime * 0.18, r));
      float arm = smoothstep(0.0, 0.03, e) * smoothstep(1.0, 0.94, e) * (exp(-e / 0.16) + 0.25 * exp(-e / 0.42));
      float body = smoothstep(1.9, 0.9, r) * smoothstep(0.03, 0.35, r) * smoothstep(0.25, 0.6, aNoise(p * 0.9 + vec2(uTime * 0.01, ${SEED.toFixed(1)} * 3.0)) + 0.2);
      vec3 tint = mix(vec3(0.16, 1.0, 0.62), vec3(1.0, 0.5, 2.0), smoothstep(0.08, 0.36, e));
      au += coil * 0.95 * arm * streak * body * tint;
    }
    c += au * sqrt(uAurora) * 0.9 * uClear * smoothstep(0.0, 0.1, d.y);
  }
  // the sun's small disc
  c = mix(c, uSunCol * 1.3 + 0.15, uClear * smoothstep(${Math.cos(SUN_R * 1.2).toFixed(6)}, ${Math.cos(SUN_R).toFixed(6)}, s));
  // the big body: a banded sphere lit on the side toward the sun, its night side faint
  float cb = dot(d, uBodyDir);
  vec3 q = (d - uBodyDir * cb) / ${Math.sin(BODY_R).toFixed(6)};
  float r2 = dot(q, q);
  if (cb > 0.0 && r2 < 1.0) {
    vec3 n = q - uBodyDir * sqrt(1.0 - r2);
    float lit = smoothstep(-0.08, 0.3, dot(n, uSunDir));
    float band = 0.5 + 0.5 * sin(dot(n, vec3(0.24, 0.95, 0.2)) * 17.0 + 1.6 * sin(dot(n, vec3(0.9, -0.2, 0.4)) * 5.0));
    vec3 surf = uBodyCol * mix(0.72, 1.0, band);
    vec3 bc = surf * (0.07 + 0.95 * lit) + 0.25 * uBodyCol * lit * smoothstep(0.75, 1.0, r2);
    c = mix(c, bc, uClear * smoothstep(1.0, 0.97, r2) * smoothstep(-0.02, 0.03, d.y));
  }
  // the clouds: brushed streaks high up, and under them heaped banks lit on the side toward the light, heavier in bad weather
  if (uCloud.w > 0.0 && d.y > 0.0) {
    float thick = smoothstep(0.45, 0.95, uCloud.z);
    vec3 air = uFogCol;
#ifdef PAINT
    air *= vec3(0.8, 0.9, 1.06);
#endif
    float low = smoothstep(0.015, mix(0.16, 0.6, thick), d.y);
    vec2 flat_ = d.xz / (d.y + 0.16);
    vec2 to = uLamp.xz / (abs(uLamp.y) + 0.35);
    // the edges broken up by the brush
    vec4 dab = textureLod(uBrush, flat_ * vec2(0.42, 0.55) + uCloud.xy * 0.35, 1.5);
    vec2 q = flat_ + 0.17 * (dab.rg - 0.5);
    vec2 hi = mat2(0.8, 0.6, -0.6, 0.8) * (q * 0.8 + uCloud.xy * 0.4);
    hi.y += 0.9 * aNoise(hi * vec2(0.7, 0.5));
    float wisp = smoothstep(0.48, 0.86, aRoll(hi * vec2(0.9, 5.2), 2)) * smoothstep(0.35, 0.75, aNoise(hi * 0.8 + 7.0));
    vec3 pale = mix(c, air * 1.15 + 0.35 * uLampCol * pow(max(dot(d, uLamp), 0.0), 2.0) + 0.03, 0.75);
    c = mix(c, pale, 0.5 * wisp * low * uCloud.w);
    vec2 p = q * 1.25 + uCloud.xy;
    p += 0.55 * vec2(aNoise(p * 0.9 + 3.1), aNoise(p * 0.9 + 17.3));
    float n = aRoll(p, 4);
    float edge = mix(0.64, 0.33, uCloud.z);
    float heap = smoothstep(edge, edge + 0.13, n);
    if (heap > 0.0) {
      // thinner toward the light means lit, thicker means in its own shade; painted in three soft tones
      float slope = (n - aRoll(p + 0.24 * normalize(to - 0.35 * flat_ + vec2(1e-3, 0.0)), 3)) * 5.5 + 0.42 - 0.75 * smoothstep(edge + 0.08, edge + 0.4, n) + 0.22 * (dab.r - 0.5);
      float tone = 0.45 * smoothstep(0.12, 0.26, slope) + 0.55 * smoothstep(0.42, 0.62, slope);
      float toward = pow(max(dot(d, uLamp), 0.0), 3.0);
      vec3 shade = mix(mix(air, uZenith, 0.5) * 0.8, air * 0.8, thick);
      vec3 bright = air * mix(1.32, 1.08, uCloud.z) + uLampCol * (0.1 + 0.4 * toward) * mix(1.0, 0.35, uCloud.z);
      vec3 cloud = mix(shade, bright, tone);
      cloud += uAurora * mix(vec3(0.11, 0.06, 0.055), vec3(0.02, 0.12, 0.07), smoothstep(0.12, 0.6, d.y)) * (1.0 - tone);
      // the rim glows where the light stands behind it
      cloud += uLampCol * 0.55 * toward * toward * heap * (1.0 - smoothstep(edge + 0.1, edge + 0.24, n));
      c = mix(c, cloud, heap * mix(0.8, 0.94, uCloud.z) * low * uCloud.w);
    }
  }
  // bloom round the sun and the big body
  float as = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
  float ob = max(acos(clamp(cb, -1.0, 1.0)) - ${BODY_R.toFixed(4)}, 0.0);
  c += uClear * smoothstep(-0.05, 0.05, d.y) * (uSunGlow * (0.7 * exp(-as / 0.02) + 0.25 * exp(-as / 0.14)) + uBodyGlow * (0.5 * exp(-ob / 0.03) + 0.2 * exp(-ob / 0.2)));
  // a fireball lights it in its own colour
  c += uShow * (0.3 + 0.7 * smoothstep(-0.1, 0.8, d.y));
  // an electromagnetic flash lights the whole sky green
  c += uFlash * vec3(0.12, 0.45, 0.3) * (0.4 + 0.6 * smoothstep(0.0, 0.6, d.y));
  gl_FragColor = vec4(c, 1.0);
}`;

// swaps a material's fog for fog that is thick near the ground and thins with height
function heightFog(material, uniforms, tag = '', chunks = null) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFogW;').replace('#include <fog_vertex>', '#include <fog_vertex>\n  vFogW = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFogW;\nuniform vec3 uFogCol;\nuniform float uFogD;\nuniform float uFogFall;\nuniform float uHazeD;\nuniform float uHazeFall;\nuniform vec3 uSunDir;\nuniform vec3 uSunCol;\nuniform vec4 uGlare;\nuniform vec3 uSunGlow;\nuniform vec3 uBodyGlow;')
      .replace('#include <common>', `#include <common>\n${PAINT_HEAD}`)
      .replace('#include <fog_fragment>', HEIGHT_FOG);
    // a lamp costs nothing where it does not reach
    if (chunks) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', chunks.begin).replace(/(?<!\) )RE_Direct\( directLight/g, 'if (directLight.visible) RE_Direct( directLight');
    if (chunks) s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', chunks.lambert).replace('#include <lights_physical_pars_fragment>', chunks.physical);
  };
  material.customProgramCacheKey = () => `heightfog:${material.type}:${tag}`;
  return material;
}

// no electromagnetic weather
const QUIET = { aurora: 0, surge: 0, flash: 0 };

const SNOW_WHITE = /* glsl */ `vec3(0.86, 0.89, 0.93)`;

// lays a material's textures out in metres (tile m per repeat): 'world' across the ground, 'box' on each face; snow settles on what faces up
export function metreUv(material, tile, mode, snow = 0, contrast = 1) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    s.uniforms.uTile = { value: tile };
    s.uniforms.uSnowCover = { value: snow };
    s.uniforms.uContrast = { value: contrast };
    const scale = mode === 'world' ? 'vec3 mL = (modelMatrix * vec4(position, 1.0)).xyz;' : '#ifdef USE_INSTANCING\n  vec3 mL = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));\n#else\n  vec3 mL = position;\n#endif';
    const up = '#ifdef USE_INSTANCING\n  vSnowUp = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)))).y;\n#else\n  vSnowUp = normalize(mat3(modelMatrix) * normal).y;\n#endif';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTile;\nvarying float vSnowUp;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
{
  ${scale}
  vec3 mN = abs(normal);
  vec2 mUv = ${mode === 'world' ? 'mL.xz' : '(mN.y > mN.x && mN.y > mN.z ? mL.xz : (mN.x > mN.z ? mL.zy : mL.xy))'} / uTile;
#ifdef USE_MAP
  vMapUv = mUv;
#endif
#ifdef USE_NORMALMAP
  vNormalMapUv = mUv;
#endif
#ifdef USE_AOMAP
  vAoMapUv = mUv;
#endif
#ifdef USE_ROUGHNESSMAP
  vRoughnessMapUv = mUv;
#endif
#ifdef USE_METALNESSMAP
  vMetalnessMapUv = mUv;
#endif
  ${up}
}`,
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnowCover;\nuniform float uContrast;\nvarying float vSnowUp;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n  diffuseColor.rgb = mix(diffuse * 0.42, diffuseColor.rgb, uContrast);\n  diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW_WHITE}, uSnowCover * smoothstep(0.45, 0.8, vSnowUp));`);
  };
  return material;
}

const SNOW_TILE = 2.5;
const SNOW_LIFT = [1.25, 1.29, 1.37];
const SNOW_CONTRAST = 0.45;

// a lit material wearing a kit texture set: colour, normal, and occlusion, roughness, metalness from the ARM map
export function kitMaterial(THREE, set, more = {}) {
  return new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, aoMap: set.arm, roughnessMap: set.arm, metalnessMap: set.arm, ...more });
}

// The town scene, all at once
export const createTown = (...a) => finish(townInSteps(...a));

// how many steps are left on the page, about
const STEPS = 68;
// the same grown a little at a time, resting after each step, its heavy sums done by workers; more.tell hears how far it is, 0..1
export async function growTown(THREE, renderer, more = {}, rest = () => new Promise((go) => setTimeout(go, 0))) {
  const tell = more.tell ?? (() => {});
  if (more.land) await premake(more.land, (k) => tell(0.9 * k));
  const steps = townInSteps(THREE, renderer, more);
  for (let n = 1; ; n++) {
    const s = steps.next();
    if (s.done) return s.value;
    tell(0.9 + 0.1 * Math.min(1, n / STEPS));
    await rest();
  }
}

// draw it with render({ pos, yaw, pitch, t, still, weather }) after setSize; kit (a base path or true) loads the real textures, and ready says when; land sets it in the mountain valley, start is where you will stand
function* townInSteps(THREE, renderer, { small = false, seed = 3050, kit = null, land = null, paint = true, start = { x: 0, z: 0, yaw: 0 } } = {}) {
  const stock = yield* makeHere(land);
  const plan = planTown(seed);
  const r = rng(seed + 1);
  const owned = [];
  const keep = (x) => (owned.push(x), x);
  const scene = new THREE.Scene();
  // it stays put itself, so still things are placed only once
  scene.matrixAutoUpdate = false;
  scene.background = new THREE.Color(FOG);
  scene.fog = new THREE.FogExp2(FOG, FOG_DENSITY);
  const camera = new THREE.PerspectiveCamera(LENS.fov, 1, 0.1, land ? 9000 : 3000);
  camera.rotation.order = 'YXZ';
  const groundAt = land ? (x, z) => land.height(x, z) : meshHeight;

  const fogU = { uBrush: { value: keep(createBrush(THREE, stock.brush)) }, uFogCol: { value: new THREE.Color(FOG) }, uFogD: { value: fogDensity(CALM.fog) }, uFogFall: { value: FOG_FALL }, uHazeD: { value: 0 }, uHazeFall: { value: HAZE_FALL }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(FOG) }, uBodyDir: { value: new THREE.Vector3(0, -1, 0) }, uSunGlow: { value: new THREE.Color(0, 0, 0) }, uBodyGlow: { value: new THREE.Color(0, 0, 0) }, uGlare: { value: new THREE.Vector4(0, 1, 0, 0) }, uFrom: { value: new THREE.Vector3() }, uFall: { value: 0 } };
  yield;
  // three's direct light with its angle to the surface stepped when painted
  const dotNL = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  const stepped = (chunk) => chunk.replace(dotNL, 'float dotNL = paintLight( saturate( dot( geometryNormal, directLight.direction ) ) );');
  // lamps low over the snow step far less, or every ripple draws a blade
  const lampsOf = '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )';
  const sunsOf = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
  const chunks = { begin: THREE.ShaderChunk.lights_fragment_begin.replace(lampsOf, `paintStep = 0.12;\n${lampsOf}`).replace(sunsOf, `paintStep = 0.7;\n${sunsOf}`), lambert: stepped(THREE.ShaderChunk.lights_lambert_pars_fragment), physical: stepped(THREE.ShaderChunk.lights_physical_pars_fragment) };
  const painted = new Set();
  let paintOn = paint;
  // every outdoor material, painted while the paint switch is on
  const fogged = (m, tag) => {
    painted.add(m);
    if (m.isSpriteMaterial || m.isPointsMaterial) m.defines = { ...m.defines, NO_BRUSH: '' };
    if (paintOn) m.defines = { ...m.defines, PAINT: '' };
    return heightFog(m, fogU, tag, chunks);
  };
  const sunDir = land ? land.sun : [-0.4, 1, -0.3];
  fogU.uSunDir.value.set(...sunDir).normalize();
  const glintU = { uSun: { value: new THREE.Vector3(...sunDir).normalize() }, uGlint: { value: 0 } };
  const look = land ? LAND_LIGHT : FLAT_LIGHT;
  const srgb = (h) => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
  // the flat ground keeps one fixed light
  const fixed = !land && { sun: sunDir, sunCol: srgb(look.sun), sunI: 1, body: [0, -1, 0], bodyCol: [0, 0, 0], bodyI: 0, hemiSky: srgb(look.sky), hemiGround: srgb(look.ground), hemiI: 0.5, fog: srgb(FOG), zenith: srgb(ZENITH), stars: 0, day: 1, baked: 1 };
  const hemi = new THREE.HemisphereLight(look.sky, look.ground, look.hemi);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(look.sun, look.sunI);
  sun.position.set(...sunDir);
  scene.add(sun);
  // on the land the brighter of the sun and the big body casts shadows over the ground round the player, snapped to whole texels so they hold still
  const lightDir = fogU.uSunDir.value.clone();
  const lightRight = new THREE.Vector3(0, 1, 0).cross(lightDir).normalize();
  const lightUp = lightDir.clone().cross(lightRight);
  // the snapping axes turn with the sun
  const aimLight = () => {
    lightRight.set(0, 1, 0).cross(lightDir).normalize();
    lightUp.copy(lightDir).cross(lightRight);
  };
  const centre = new THREE.Vector3();
  if (land) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.castShadow = true;
    sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
    const c = sun.shadow.camera;
    c.left = c.bottom = -SHADOW_SPAN / 2;
    c.right = c.top = SHADOW_SPAN / 2;
    c.near = 1;
    c.far = 800;
    c.updateProjectionMatrix();
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.05;
    scene.add(sun.target);
  }
  // where, when and in what light the shadows were last drawn; they are redrawn after a few steps, a turn of the sun or a second
  const drawnAt = { at: new THREE.Vector3(Infinity, 0, 0), dir: new THREE.Vector3(), s: 0, count: 0 };
  if (land) renderer.shadowMap.autoUpdate = false;
  function redrawShadows(s) {
    if (drawnAt.at.distanceTo(centre) < 4 && drawnAt.dir.dot(lightDir) > 0.99999 && Math.abs(s - drawnAt.s) < 1) return;
    drawnAt.at.copy(centre);
    drawnAt.dir.copy(lightDir);
    drawnAt.s = s;
    drawnAt.count++;
    renderer.shadowMap.needsUpdate = true;
  }
  function followSun(x, z) {
    const texel = SHADOW_SPAN / SHADOW_MAP;
    centre.set(x, groundAt(x, z), z);
    const u = Math.round(centre.dot(lightRight) / texel) * texel;
    const v = Math.round(centre.dot(lightUp) / texel) * texel;
    const w = centre.dot(lightDir);
    centre.copy(lightRight).multiplyScalar(u).addScaledVector(lightUp, v).addScaledVector(lightDir, w);
    sun.target.position.copy(centre);
    sun.position.copy(centre).addScaledVector(lightDir, 400);
    sun.target.updateMatrixWorld();
  }

  // on the land a sky dome: deeper blue overhead, glowing toward the sun, one even colour in a whiteout
  let dome = null;
  const domeU = { uShow: { value: new THREE.Color(0) }, uFogCol: fogU.uFogCol, uZenith: { value: new THREE.Color(ZENITH) }, uSunDir: fogU.uSunDir, uSunCol: fogU.uSunCol, uBodyDir: fogU.uBodyDir, uSunGlow: fogU.uSunGlow, uBodyGlow: fogU.uBodyGlow, uLamp: { value: lightDir }, uLampCol: { value: new THREE.Color() }, uCloud: { value: new THREE.Vector4() }, uBrush: fogU.uBrush, uAurora: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uBodyCol: { value: new THREE.Color() }, uStars: { value: 0 }, uClear: { value: 1 } };
  if (land) {
    dome = new THREE.Mesh(keep(new THREE.SphereGeometry(8000, 32, 16)), keep(new THREE.ShaderMaterial({ vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, uniforms: domeU, side: THREE.BackSide, depthWrite: false })));
    dome.renderOrder = 1;
    painted.add(dome.material);
    if (paintOn) dome.material.defines = { ...dome.material.defines, PAINT: '' };
    dome.frustumCulled = false;
    scene.add(dome);
  }
  const meteors = land ? createMeteors(THREE) : null;
  if (meteors) scene.add(meteors.mesh);
  const flare = land ? createFlare(THREE, renderer) : null;
  if (flare) scene.add(flare.specks), camera.layers.enable(flare.layer);

  // the ground: the baked land as terrain with its forest and grass, or snow-covered flat ground with soft drifts, flat where the player stands
  let terrain = null;
  let trunks = null;
  let forest = null;
  let grass = null;
  let poles = null;
  let scatter = null;
  let groundMesh = null;
  if (land) {
    terrain = createTerrain(THREE, land, { fogged: (m, tag) => fogged(addGlints(m, glintU, SUNLIT_SNOW), tag), ready: stock.terrain });
    scene.add(Object.assign(terrain.group, { name: 'land' }));
    yield;
    trunks = planForest(land);
    yield;
    forest = createForest(THREE, land, trunks, { fogged, renderer, shade: terrain.shade, ground: terrain.drawn });
    scene.add(Object.assign(forest.group, { name: 'trees' }));
    yield;
    grass = createGrass(THREE, land, { fogged, height: terrain.heightTexture, ready: stock.grass });
    scene.add(Object.assign(grass.group, { name: 'grass' }));
    yield;
  } else {
    const ground = keep(new THREE.PlaneGeometry(GROUND, GROUND, GROUND_SEG, GROUND_SEG));
    ground.rotateX(-Math.PI / 2);
    const gp = ground.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      const x = gp.getX(i);
      const z = gp.getZ(i);
      gp.setY(i, groundHeight(x, z));
    }
    ground.computeVertexNormals();
    const snowTex = keep(new THREE.CanvasTexture(noiseCanvas(128, seed + 4, { cells: 16, lo: 0.8 })));
    snowTex.wrapS = snowTex.wrapT = THREE.RepeatWrapping;
    snowTex.repeat.set(60, 60);
    snowTex.colorSpace = THREE.SRGBColorSpace;
    groundMesh = new THREE.Mesh(ground, keep(fogged(addGlints(new THREE.MeshLambertMaterial({ color: 0xc3ccd6, map: snowTex }), glintU), 'glints')));
    scene.add(groundMesh);
  }
  const landU = land ? { uHeight: { value: terrain.heightTexture }, uLandSize: { value: land.size }, uLandRes: { value: land.res } } : {};
  const dummy = new THREE.Object3D();
  const Y_UP = new THREE.Vector3(0, 1, 0);
  const tilt = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  dummy.rotation.order = 'YXZ';

  // over the flat snow only: the crater rim, a jagged ridge far ahead with a paler crest, and the underside of the cloud layer
  let rimMat = null;
  if (!land) {
    const rv = [];
    const rc = [];
    const ri = [];
    const dark = new THREE.Color(0x76808b);
    const crest = new THREE.Color(0x8f99a4);
    plan.ridge.forEach((p, i) => {
      rv.push(p.x, -8, p.z, p.x, p.h, p.z);
      rc.push(dark.r, dark.g, dark.b, crest.r, crest.g, crest.b);
      if (i) {
        const a = (i - 1) * 2;
        ri.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    });
    const ridge = keep(new THREE.BufferGeometry());
    ridge.setAttribute('position', new THREE.Float32BufferAttribute(rv, 3));
    ridge.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
    ridge.setIndex(ri);
    ridge.computeVertexNormals();
    rimMat = keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, transparent: true }));
    scene.add(new THREE.Mesh(ridge, rimMat));
    const cloudTex = keep(new THREE.CanvasTexture(noiseCanvas(128, seed + 2)));
    cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
    cloudTex.repeat.set(10, 10);
    cloudTex.colorSpace = THREE.SRGBColorSpace;
    const ceiling = keep(new THREE.PlaneGeometry(5000, 5000));
    ceiling.rotateX(Math.PI / 2);
    ceiling.translate(0, CEILING, 0);
    scene.add(new THREE.Mesh(ceiling, keep(fogged(new THREE.MeshBasicMaterial({ map: cloudTex, color: 0x9aa4ae, side: THREE.DoubleSide })))));
  }

  // fog banks drifting low over the town
  const bankTex = keep(new THREE.CanvasTexture(noiseCanvas(128, seed + 3, { cells: 4, round: true })));
  bankTex.colorSpace = THREE.SRGBColorSpace;
  const bankMat = keep(fogged(new THREE.SpriteMaterial({ map: bankTex, color: 0xc0c9d2, transparent: true, opacity: 0.45, depthWrite: false })));
  const banks = Array.from({ length: 10 }, () => {
    const sprite = new THREE.Sprite(bankMat);
    sprite.scale.set(220 + 120 * r(), 40 + 20 * r(), 1);
    sprite.position.set(-450 + 900 * r(), 8 + 14 * r(), -520 + 480 * r());
    scene.add(sprite);
    return { sprite, x0: sprite.position.x, z0: sprite.position.z, y0: sprite.position.y, v: 0.6 + 0.5 * r() };
  });
  // the lowest and highest a bank floats over the ground beneath it
  const bankSpan = () => banks.reduce(([lo, hi], b) => { const h = b.sprite.position.y - groundAt(b.sprite.position.x, b.sprite.position.z); return [Math.min(lo, h), Math.max(hi, h)]; }, [Infinity, -Infinity]);

  // falling snow in three layers, moved on the GPU and kept round the camera
  const normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const layer = ({ count, box, tall, low, size, spread, alpha, near, bokeh, order }) => {
    const geo = keep(new THREE.BufferGeometry());
    const pos = new Float32Array(count * 3);
    const fl = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      pos.set([(r() - 0.5) * box, r() * tall, (r() - 0.5) * box], i * 3);
      fl.set([Math.min(size * 4, Math.max(size / 4, size * Math.exp(spread * normal()))), 0.6 + 0.8 * r(), 0.4 + 0.9 * r(), r()], i * 4);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aFlake', new THREE.BufferAttribute(fl, 4));
    const { vertex, fragment } = flakeShaders({ box, tall, low, alpha, near, bokeh, ground: land ? LAND_GLSL : GROUND_GLSL });
    const mat = keep(new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: { ...fogU, ...flakeU, ...landU, ...shelf.uniforms }, transparent: true, depthWrite: false }));
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = order;
    scene.add(points);
    return { geo, count };
  };
  const shelf = keep(createShelf(THREE, renderer, scene));
  const flakeU = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uAir: { value: new THREE.Vector2() }, uWind: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2(1, 1) }, uPx: { value: 100 }, uBig: { value: 1 }, uShut: { value: 0.02 }, uSquall: { value: 0 } };
  const far = layer({ count: small ? 5000 : 10000, box: SNOW_BOX, tall: SNOW_TALL, low: 4, size: 0.025, spread: 0.45, alpha: 0.9, near: 0.3, order: 1 });
  const close = layer({ count: 400, box: NEAR_BOX, tall: NEAR_BOX, low: 5, size: 0.035, spread: 0.3, alpha: 0.3, near: 0.35, bokeh: true, order: 3 });
  const blowGeo = keep(new THREE.BufferGeometry());
  const bp = new Float32Array(3000 * 3);
  const bl = new Float32Array(3000 * 4);
  for (let i = 0; i < 3000; i++) {
    bp.set([(r() - 0.5) * 40, 0, (r() - 0.5) * 40], i * 3);
    bl.set([r() ** 2, 0.8 + 0.5 * r(), r(), 0.01 + 0.012 * r()], i * 4);
  }
  blowGeo.setAttribute('position', new THREE.BufferAttribute(bp, 3));
  blowGeo.setAttribute('aBlow', new THREE.BufferAttribute(bl, 4));
  const blowU = { uBlowA: { value: 0 } };
  const blow = new THREE.Points(blowGeo, keep(new THREE.ShaderMaterial({ vertexShader: blowVert(land ? LAND_GLSL : GROUND_GLSL), fragmentShader: BLOW_FRAG, uniforms: { ...fogU, ...flakeU, ...blowU, ...landU }, transparent: true, depthWrite: false })));
  blow.frustumCulled = false;
  blow.renderOrder = 2;
  scene.add(blow);
  const active = { snow: 0, near: 0, blow: 0, stream: 0 };
  // how far the wind has run, in metres
  let run = 0;

  // footprints: a ring of decals on the snow that the falling snow fills in
  const printGeo = keep(new THREE.PlaneGeometry(...WALK.foot));
  printGeo.rotateX(-Math.PI / 2);
  const birth = new Float32Array(PRINTS).fill(-1e6);
  const side = new Float32Array(PRINTS);
  const birthAttr = new THREE.InstancedBufferAttribute(birth, 1);
  const sideAttr = new THREE.InstancedBufferAttribute(side, 1);
  printGeo.setAttribute('aBirth', birthAttr);
  printGeo.setAttribute('aSide', sideAttr);
  const printTex = keep(new THREE.CanvasTexture(printCanvas()));
  printTex.colorSpace = THREE.SRGBColorSpace;
  const printU = { uS: { value: 0 } };
  const printMat = new THREE.MeshLambertMaterial({ map: printTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const prints = new THREE.InstancedMesh(printGeo, keep(fogged(addFade(printMat, printU), 'prints')), PRINTS);
  prints.receiveShadow = true;
  prints.count = 0;
  prints.frustumCulled = false;
  scene.add(prints);
  // snow off your boots on the floors up here
  const tracks = createTracks(THREE, { coat: fogged });
  scene.add(tracks.mesh);
  let made = 0;
  let fallen = 0;
  let cover = null;

  // on the land the steps plough the deep snow instead: its field, the field as a texture, how soft the snow lies, and the last footfalls
  const lain = land ? softness(land, planScenery(land).logs) : null;
  // paths of boards, doorsteps, plates and slabs, once they are built
  let boards = () => null;
  // none lies where a fire has melted it
  const melted = (x, z) => terrain?.melted?.(x, z) ?? 0;
  const soft = land ? (x, z) => lain(x, z) * (1 - melted(x, z)) : null;
  const snowpack = land ? createSnowpack({ soft, bare: (x, z) => (boards(x, z) ? 1 : Math.max(terrain?.bare(x, z, cover ?? 0.4) ?? 0, melted(x, z))) }) : null;
  const packTex = land ? keep(new THREE.DataTexture(snowpack.bytes, PACK.n, PACK.n, THREE.RGBAFormat, THREE.UnsignedByteType)) : null;
  if (packTex) {
    packTex.magFilter = packTex.minFilter = THREE.LinearFilter;
    packTex.wrapS = packTex.wrapT = THREE.RepeatWrapping;
    packTex.needsUpdate = true;
  }
  let sinkNow = 0;
  const trodden = [];
  // powder kicked up at each footfall: grains thrown up and out that fall back into the snow
  const POWDER = 240;
  const grainAt = new Float32Array(POWDER * 3);
  const grainGo = new Float32Array(POWDER * 4).fill(-1e6);
  const grainLife = new Float32Array(POWDER);
  const powderGeo = keep(new THREE.BufferGeometry());
  powderGeo.setAttribute('position', new THREE.BufferAttribute(grainAt, 3));
  powderGeo.setAttribute('aGrain', new THREE.BufferAttribute(grainGo, 4));
  powderGeo.setAttribute('aLife', new THREE.BufferAttribute(grainLife, 1));
  const powderU = { uClock: { value: 0 }, uPx: flakeU.uPx };
  const powder = new THREE.Points(
    powderGeo,
    keep(
      new THREE.ShaderMaterial({
        uniforms: powderU,
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
attribute vec4 aGrain;
attribute float aLife;
uniform float uClock;
uniform float uPx;
varying float vA;
void main() {
  float age = uClock - aGrain.w;
  float on = step(0.0, age) * step(age, aLife);
  vec4 mv = modelViewMatrix * vec4(position + aGrain.xyz * age - vec3(0.0, 2.2 * age * age, 0.0), 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = on * uPx * (0.018 + 0.05 * fract(aLife * 91.7)) / max(0.1, -mv.z);
  vA = on * (1.0 - age / aLife);
}`,
        fragmentShader: /* glsl */ `
varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5);
  gl_FragColor = vec4(0.93, 0.95, 0.98, 0.8 * vA * smoothstep(0.5, 0.15, r));
}`,
      })
    )
  );
  powder.frustumCulled = false;
  powder.renderOrder = 2;
  scene.add(powder);
  let clock = 0;
  let thrown = 0;
  let spill = 0;
  // where boards lie under the snow: the log roads and the covered bridge
  const planks = land
    ? [(x, z) => planScenery(land).logs(x, z) > 0.5, ...planScenery(land).items.flatMap((it) => {
        if (it.id !== 'bridge') return [];
        const [c, s] = [Math.cos(it.yaw), Math.sin(it.yaw)];
        return [(x, z) => {
          const [dx, dz] = [x - it.x, z - it.z];
          const [lx, lz] = [c * dx - s * dz, s * dx + c * dz];
          return Math.abs(lx) < 2.4 && lz > -13 && lz < BRIDGE.foot;
        }];
      })]
    : [];
  // n clods from the foot at (x, z), thrown mostly ahead along yaw
  function kick(x, z, yaw, n = 10, hard = 1) {
    const y = groundAt(x, z) + 0.05;
    for (let q = 0; q < n; q++) {
      const g = thrown++ % POWDER;
      const a = yaw + (r() - 0.5) * 2.2;
      const out = (0.3 + 0.5 * r()) * hard;
      grainAt.set([x - 0.1 * Math.sin(a), y, z - 0.1 * Math.cos(a)], g * 3);
      grainGo.set([-Math.sin(a) * out, 0.6 + 0.9 * r(), -Math.cos(a) * out, clock], g * 4);
      grainLife[g] = 0.6 + 0.5 * r();
    }
    for (const n of ['position', 'aGrain', 'aLife']) powderGeo.attributes[n].needsUpdate = true;
  }

  const buf = new THREE.Vector2();
  const wrap = (x) => ((((x + 450) % 900) + 900) % 900) - 450;
  const clear = new THREE.Color(FOG);
  const white = new THREE.Color(FOG_WHITE);
  const sky = new THREE.Color(FOG);
  const tint = new THREE.Color();
  const auroraGreen = new THREE.Color().setRGB(0.2, 1, 0.55, THREE.SRGBColorSpace);
  const auroraPink = new THREE.Color().setRGB(1, 0.55, 0.48, THREE.SRGBColorSpace);
  const auroraTint = new THREE.Color();
  const zen = new THREE.Color();
  const sm = (a, b, x) => {
    const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  const air = [0, 0];
  let lastT = null;
  const down = new THREE.Raycaster();

  // the pod where it stands: its hull as a ring of posts open at the hatch, and its floor and step
  let landed = null;
  let hullRound = [];
  const podDeck = (x, z) => {
    if (!landed) return -Infinity;
    const [dx, dz, c, s] = [x - landed.x, z - landed.z, Math.cos(landed.yaw), Math.sin(landed.yaw)];
    const [a, b] = [dx * c - dz * s, dx * s + dz * c];
    const floor = landed.y + POD.floor + a * Math.sin(landed.roll) + b * Math.sin(landed.lean);
    if (Math.hypot(a, b) < 1.18) return floor;
    if (Math.abs(a) < 0.5 && b < 0 && b > -2.6) return Math.max(groundAt(x, z), floor + (groundAt(x, z) - floor) * sm(1.18, 2.6, -b));
    return -Infinity;
  };
  // the landmarks
  yield;
  const places = yield* placesInSteps(THREE, scene, { fogged, keep, seed, ground: groundAt, land, fogU, shade: terrain?.shade });
  places.tops(SHELF.layer);
  // it sees the lights too, so the shadows drawn next need no shaders of their own
  scene.traverse((o) => o.isLight && o.layers.enable(SHELF.layer));
  if (land) {
    poles = createPoles(THREE, land, { stuff: places.stuff, seed });
    scene.add(Object.assign(poles.group, { name: 'poles' }));
    yield;
    const plan = planScatter(land);
    yield;
    scatter = createScatter(THREE, plan, { stuff: places.stuff, seed, shapes: stock.shapes });
    scene.add(Object.assign(scatter.group, { name: 'litter' }));
    yield;
    const trees = trunks;
    boards = boardsOf((stock.things ?? []).map((t) => t.treads).filter(Boolean));
    const built = bulk((stock.things ?? []).map((t) => t.bulk).filter(Boolean));
    const rings = places.hearths.map((hearth) => ({ hearth, r: 0.8 }));
    trunks = { ...trees, near: (x, z, d) => [...(landed ? hullRound.filter((q) => Math.hypot(q.x - x, q.z - z) < q.r + d) : []), ...trees.near(x, z, d), ...plan.near(x, z, d), ...built.near(x, z, d), ...rings.filter((q) => (!q.hearth.pit || q.hearth.built) && Math.hypot(q.hearth.x - x, q.hearth.z - z) < q.r + d).map((q) => ({ ...q, x: q.hearth.x, z: q.hearth.z }))] };
  }

  // on the flat fallback there is no mine: each shaft is only dark
  if (!land) {
    const [lid, dark] = [keep(new THREE.PlaneGeometry(SHAFTS[0].w, SHAFTS[0].w).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: 0x050607, fog: false }))];
    for (const shaft of SHAFTS) {
      const at = SITES.find((s) => s.id === shaft.site);
      const [x, z] = siteToWorld(at, shaft.x, shaft.z);
      const m = new THREE.Mesh(lid, dark);
      m.position.set(x, groundAt(x, z) + Math.min(shaft.floor, 0) + 0.02, z);
      m.rotation.y = at.yaw;
      scene.add(m);
    }
  }
  // the old mine: a cage and its lamp at the top of every shaft, and the cave under them
  const cagesUp = new Map();
  const CABIN = ['cabin-up', 'cabinpane', 'cabindoor', 'key-up', 'key-down'];
  let under = null;
  // the trapdoor over the lake house's cellar: two leaves on their hinges
  let hatch = null;
  let cellarOpen = 0;
  let hoist = null;
  let entrance = null;
  if (land && stock.deep) {
    const made = Object.fromEntries(['hoist', 'lamp', 'leaf', 'lever', ...CABIN].map((id) => [id, places.stuff.make(stock.deep[id])]));
    const copy = (id) => { const g = new THREE.Group(); g.add(made[id].main.clone(), made[id].fine.clone()); return g; };
    for (const shaft of SHAFTS) {
      const at = SITES.find((s) => s.id === shaft.site);
      const [cx, cz] = siteToWorld(at, shaft.x, shaft.z);
      const group = new THREE.Group();
      const hook = shaft.site === 'lab' ? new THREE.Group() : copy('lamp');
      hook.position.y = 2.28;
      group.add(copy(shaft.site === 'lab' ? 'cabin-up' : 'hoist'));
      const works = fitLift(group, copy, shaft.site === 'lab');
      works();
      group.add(hook);
      group.position.set(cx, groundAt(at.x, at.z) + shaft.floor, cz);
      group.rotation.y = at.yaw;
      scene.add(group);
      cagesUp.set(shaft.site, { group, hook, works, y: group.position.y });
    }
    {
      const { stair } = CELLAR;
      const at = SITES.find((s) => s.id === CELLAR.site);
      const lid = new THREE.Group();
      lid.position.set(at.x, groundAt(at.x, at.z) + 0.1, at.z);
      lid.rotation.y = at.yaw;
      hatch = [0, 1].map((k) => {
        const [hinge, swing] = [new THREE.Group(), new THREE.Group()];
        hinge.position.set(stair.x + (k ? 1 : -1) * (stair.w / 2), 0, stair.top - stair.mouth / 2);
        hinge.rotation.y = k * Math.PI;
        swing.add(made.leaf.main.clone(), made.leaf.fine.clone());
        hinge.add(swing);
        lid.add(hinge);
        return swing;
      });
      scene.add(lid);
    }
    // the lift of the apartment house: its cab, its two leaves and the hall's two on your floor, and what lights up
    {
      const at = SITES.find((s) => s.id === HIGH.site);
      const [cx, cz] = siteToWorld(at, HIGH.x, HIGH.z);
      const names = ['towercab', 'towerleaf', 'towerring', 'towerdot', 'towerslide'];
      Object.assign(made, Object.fromEntries(names.map((id) => [id, places.stuff.make(stock.deep[id])])));
      const group = new THREE.Group();
      group.position.set(cx, groundAt(cx, cz) + HIGH.base, cz);
      group.rotation.y = at.yaw + HIGH.turn;
      const put = (id, into, x = 0, y = 0, z = 0, turn = 0) => { const g = copy(id); g.position.set(x, y, z); g.rotation.y = turn; into.add(g); return g; };
      const [cab, hall] = [new THREE.Group(), new THREE.Group()];
      group.add(cab, hall);
      put('towercab', cab, LIFT.x, 0, LIFT.z);
      const leaves = [[cab, LIFT.z + LEAFZ.cab], [hall, LIFT.z + LEAFZ.hall]].map(([into, z]) => [1, -1].map((k) => put('towerleaf', into, LIFT.x, 0, z, k > 0 ? 0 : Math.PI)));
      const ring = put('towerring', hall, LIFT.x + LIFT.door / 2 + 0.24, 1.14, LIFT.sill + 0.0215);
      const dots = [put('towerdot', hall, 0, 2.283, LIFT.sill + 0.024), put('towerdot', cab, 0, 2.138, LIFT.z + LIFT.d / 2 - 0.036)];
      const pushed = put('towerring', cab, 0, 0, 0, -Math.PI / 2);
      scene.add(group);
      hoist = { group, cab, hall, leaves, ring, dots, pushed, lamp: new THREE.Vector3() };
      // the glass doors of its entrance
      const way = new THREE.Group();
      way.position.copy(group.position);
      way.rotation.y = group.rotation.y;
      entrance = { way, halves: slideAt(0).map(([x, z, turn]) => put('towerslide', way, x, 0, z, turn)) };
      scene.add(way);
    }
    yield;
    under = createBelow(THREE, { deep: stock.deep, paint: { head: PAINT_HEAD, grade: PAINT_GRADE }, brush: fogU.uBrush, painted: paint });
    yield;
  }
  // the doors in the open that swing
  const swung = land ? createLeaves(THREE, { stuff: places.stuff, seen: 90, doors: valleySwings(land).map((q) => ({ ...q, matrix: new THREE.Matrix4().makeRotationY(q.yaw).setPosition(q.x, q.y, q.z) })) }) : null;
  if (swung) scene.add(swung.group);
  // the rooms behind the doors, in air of their own
  const airIn = { ...Object.fromEntries(Object.entries(fogU).map(([k, v]) => [k, { value: v.value?.clone ? v.value.clone() : v.value }])), uBrush: fogU.uBrush, uFogD: { value: 0 }, uHazeD: { value: 0 }, uFall: { value: 0 } };
  const coatIn = (m, tag) => {
    painted.add(m);
    if (paintOn) m.defines = { ...m.defines, PAINT: '' };
    return heightFog(m, airIn, tag, chunks);
  };
  const rooms = land && stock.rooms ? createIndoors(THREE, { made: stock.rooms, air: { fogged: coatIn, brush: fogU.uBrush }, land }) : null;
  // a room's light shows in its windows, and its fire's smoke over its chimney
  rooms?.onChange((q, level, smoke) => places.lit(q, level, smoke));
  const stillThere = land ? planScenery(land).solids.filter((b) => b.of === 'log') : [];
  const near = new THREE.PerspectiveCamera(LENS.fov, 1, 0.05, 90);
  near.rotation.order = 'YXZ';
  const skyIn = { dir: new THREE.Vector3(), colour: new THREE.Color(), glow: new THREE.Color(), strength: 0, level: 0 };
  const FIRES = places.hearths.length;
  // draws the room you are in, under the sky of that time and weather
  function drawRoom({ pos, yaw, pitch, roll, t, s, still, weather, time, em, cold, zoom, hand, wrist, ascii, dry }) {
    const door = roomAt(pos[0], pos[2]);
    if (!door) return;
    near.fov = fovAt(zoom);
    near.aspect = camera.aspect;
    near.updateProjectionMatrix();
    near.position.set(...pos);
    near.rotation.set(pitch + 0.003 * Math.sin(s * 0.9), yaw + 0.004 * Math.sin(s * 0.37), roll);
    if (cold?.shiver && !still) near.rotation.x += 0.0035 * cold.shiver * Math.max(0, Math.sin(s * 1.3) + 0.4) * Math.sin(s * 47);
    const k = skyAt(time, { noon: sunDir });
    const murk = weather.fog + 0.3 * (1 - weather.fog);
    const byBody = k.bodyI > k.sunI;
    const flash = em.flash * (1 - sm(0.45, 0.9, murk));
    skyIn.dir.set(...(byBody ? k.body : k.sun)).normalize();
    const inside = roomSky(k, { ...em, flash });
    skyIn.colour.setRGB(...inside.colour);
    skyIn.strength = 1.5 * look.sunI * Math.max(k.sunI, k.bodyI) * weather.light * (1 - 0.95 * sm(0.35, 0.95, murk));
    skyIn.glow.setRGB(...inside.glow);
    skyIn.level = Math.min(1.1, (0.02 + 1.15 * k.day) * (0.55 + 0.45 * weather.light) + inside.more);
    const light = hand?.light;
    const beam = light && { at: lightAt(pos, yaw, pitch, hand.item), reach: 0.8 * light.reach, power: 0.5 * light.power * light.level, colour: WARMTH[hand.item] };
    if (rooms.update({ door, pos, s, still, sky: skyIn, em: inside.em, hand: beam, time })) renderer.shadowMap.needsUpdate = true;
    if (dry) return;
    project(wrist);
    renderer.setRenderTarget(null);
    renderer.render(rooms.scene, near);
    if (hand || wrist?.up > 0) {
      const { sky: over, ground: floor } = rooms.airOf();
      handAir.sky.copy(over);
      handAir.ground.copy(floor);
      Object.assign(handAir, { level: 1.2, strength: 0 });
      cast(wrist, handy?.draw(renderer, { hand, wrist: wrist?.up, mark: wrist?.mark, aspect: near.aspect, fov: near.fov, yaw, pitch, s, still, air: handAir }), t, still);
    }
    (dither ??= createDither(THREE, renderer)).over({ t, still, dots: ascii, lens: 1 - 0.8 * zoom, cold, air: cold && [0.16, 0.24, 0.26] });
  }
  const handy = stock.deep?.handlamp ? createHandheld(THREE, { deep: stock.deep, paint: { head: PAINT_HEAD, grade: PAINT_GRADE }, brush: fogU.uBrush, painted: paint }) : null;
  const handAir = { sky: new THREE.Color(), ground: new THREE.Color(), level: 1, sun: new THREE.Color(), from: new THREE.Vector3(), strength: 0 };
  const oilAt = new THREE.Vector3();
  const deep = new THREE.PerspectiveCamera(LENS.fov, 1, 0.06, 420);
  deep.rotation.order = 'YXZ';

  // the real textures: swapped in once the kit arrives, unless the town has closed
  const used = land ? { ground: 'drawn', rock: 'drawn' } : { ground: 'drawn' };
  const kitStats = { loaded: 0, failed: 0 };
  let closed = false;
  let dither = null;
  let hologram = null;
  // the map your wrist shows is drawn first and kept; then, over the finished view, all of the hologram
  function project(wrist) {
    if (!(wrist?.up > 0) || !wrist.map) return;
    (hologram ??= createHologram(THREE, renderer)).take(wrist.map, wrist.grow);
  }
  function cast(wrist, from, t, still) {
    if (from) (hologram ??= createHologram(THREE, renderer)).draw({ ...wrist, map: Boolean(wrist.map), from, t, still });
  }
  let pack = null;
  function upgrade(k) {
    drawnAt.at.x = Infinity;
    const swap = (mesh, part, id, make) => {
      const set = k.tex(id);
      if (!set) return;
      mesh.material = keep(make(set));
      used[part] = id;
    };
    if (terrain) {
      terrain.upgrade(k);
      used.ground = terrain.stats.worn.snow;
      used.rock = terrain.stats.worn.rock;
    } else swap(groundMesh, 'ground', 'snow_02', (set) => fogged(metreUv(addGlints(snowy(kitMaterial(THREE, set)), glintU), SNOW_TILE, 'world', 0, SNOW_CONTRAST), 'kit-ground'));
    scene.environment = k.env;
    places.upgrade(k);
    under?.upgrade(k);
    rooms?.upgrade(k);
    handy?.upgrade(k);
    manor?.upgrade(k);
  }
  // the manor up behind the mountains: nothing of it is made until somebody comes near its gate
  let manor = null;
  let raising = null;
  const stood = new Set();
  const high = new THREE.PerspectiveCamera(LENS.fov, 1, 0.05, 1200);
  high.rotation.order = 'YXZ';
  const nothing = new THREE.Scene();
  nothing.background = new THREE.Color(0);
  function raise() {
    return (raising ??= (async () => {
      const [{ createAbove }, { raiseManor }] = await Promise.all([import('./above.js'), import('./manormake.js')]);
      if (closed) return;
      manor = createAbove(THREE, { paint: { head: PAINT_HEAD, grade: PAINT_GRADE }, brush: fogU.uBrush, painted: paintOn, small });
      if (pack) manor.upgrade(pack);
      await renderer.compileAsync(manor.plant(renderer, forest?.made), high, manor.scene);
      // each piece is put in, its shaders made and its corners sent before it counts as there
      let line = Promise.resolve();
      const put = async (made) => {
        if (closed) return;
        let it = null;
        for (const steps = manor.adding(made.id, made); !closed; ) {
          const s = steps.next();
          it = s.value;
          await new Promise((go) => setTimeout(go, 4));
          if (s.done) break;
        }
        for (const g of [it?.group, made.id === 'cage' && manor.group('cage2')]) if (g && !closed) {
          await renderer.compileAsync(g, high, manor.scene);
          await warm(manor.scene, high, g);
        }
        stood.add(made.id);
      };
      await raiseManor((made) => (line = line.then(() => put(made)).catch(() => stood.add(made.id))));
      await line;
      if (!closed) await warm(manor.scene, high);
    })());
  }
  // real snow: no ambient occlusion speckle, lifted to fresh-snow brightness
  function snowy(m) {
    m.aoMap = null;
    m.color.setRGB(...SNOW_LIFT);
    return m;
  }
  // the layer they are made ready on
  const WARM = 5;
  // sends every piece to the graphics card a few at a time, drawn into one pixel, so nothing stutters when first seen
  async function warm(scene, camera, only = scene) {
    const eye = camera.clone();
    eye.layers.set(WARM);
    const pieces = [];
    const folds = [];
    only.traverse((o) => {
      if (o.isLight) o.layers.enable(WARM);
      else if (o.geometry) pieces.push(o);
      else folds.push(o);
    });
    const old = new THREE.Vector4();

    // while you play, only a little of it in each frame
    const [most, heavy, rest] = dressed < 1 ? [48, 50000, 8] : [8, 9000, 20];
    // corners many pieces share are sent once, and count once
    const sent = new Set();
    const weigh = ({ geometry: g }) => {
      const at = g.attributes.position;
      const fresh = at && !sent.has(at);
      if (fresh) sent.add(at);
      return (fresh ? at.count : 0) + (g.index?.count ?? 0) / 6;
    };
    while (pieces.length && !closed) {
      const now = [];
      for (let n = 0; pieces.length && now.length < most && n < heavy; ) {
        now.push(pieces.pop());
        n += weigh(now.at(-1));
      }
      const was = [...folds, ...now].map((o) => [o, o.visible, o.frustumCulled]);
      for (const [o] of was) (o.visible = true), (o.frustumCulled = false);
      for (const o of now) o.layers.enable(WARM);
      // their shadows' shaders too
      if (scene.children.includes(sun) && now.some((o) => o.castShadow)) renderer.shadowMap.needsUpdate = true;
      renderer.getViewport(old);
      renderer.setRenderTarget(null);
      renderer.setViewport(0, 0, 1, 1);
      renderer.setScissor(0, 0, 1, 1);
      renderer.setScissorTest(true);
      renderer.render(scene, eye);
      renderer.setScissorTest(false);
      renderer.setViewport(old);
      for (const o of now) o.layers.disable(WARM);
      for (const [o, v, c] of was) (o.visible = v), (o.frustumCulled = c);
      await new Promise((go) => setTimeout(go, rest));
    }
  }
  async function shadeFirst() {
    if (closed || !land) return;
    // the first shadows
    const eye = camera.clone();
    const old = new THREE.Vector4();
    renderer.getViewport(old);
    renderer.shadowMap.needsUpdate = true;
    // it sees the lights alone, or the next shadows' shaders are made for none
    eye.layers.set(WARM);
    renderer.setViewport(0, 0, 1, 1);
    renderer.setScissorTest(true);
    renderer.render(scene, eye);
    renderer.setScissorTest(false);
    renderer.setViewport(old);
    shelf.stale();
    shelf.follow([camera.position.x, camera.position.y, camera.position.z]);
    shelf.warm();
  }
  // one whole frame from where you will stand, into a single pixel, so that the first you see of it costs no more than any other; dry only sets everything in its place for it
  function rehearse({ x, z, y = null, yaw = 0 }, dry = false) {
    if (closed) return;
    const was = [cover, fallen, clock, sinkNow];
    const old = renderer.getViewport(new THREE.Vector4());
    renderer.setViewport(0, 0, 1, 1);
    renderer.setScissor(0, 0, 1, 1);
    renderer.setScissorTest(true);
    self.render({ pos: [x, y ?? groundAt(x, z) + 1.7, z], yaw, pitch: 0, still: true, dry, inside: y !== null });
    renderer.setScissorTest(false);
    renderer.setViewport(old);
    [cover, fallen, clock, sinkNow] = was;
    lastT = null;
    drawnAt.at.x = Infinity;
  }
  // how far the kit is on, 0..1
  let dressed = kit ? 0 : 1;
  // puts the kit on a little at a time: its textures, its props, then every shader, hidden places included
  async function dress(k) {
    kitStats.loaded = k.loaded;
    kitStats.failed = k.failed.length;
    if (closed) return k.dispose();
    pack = k;
    const breath = () => new Promise((go) => setTimeout(go, 4));
    const skins = [...k.textures()];
    for (const [i, t] of skins.entries()) {
      if (closed) return;
      renderer.initTexture(t);
      dressed = 0.1 + (0.15 * i) / skins.length;
      await breath();
    }
    if (closed) return;
    upgrade(k);
    // snow on the props, a few at a time
    for (const _ of places.settleOnProps()) {
      await breath();
      if (closed) return;
    }
    places.tops(SHELF.layer);
    shelf.stale();
    dither ??= createDither(THREE, renderer);
    try {
      rehearse(start, true);
      // the snow that boots dig, so its shaders are made with the rest
      if (snowpack) terrain.setPack(packTex, snowpack.window(), [start.x, 0, start.z]);
      await breath();
      const all = [...scene.children];
      for (const [i, o] of all.entries()) {
        if (closed) return;
        dressed = 0.35 + (0.35 * i) / all.length;
        await renderer.compileAsync(o, camera, scene);
        await breath();
      }
      await dither.compile();
      await flare?.compile();
      dressed = 0.75;
      await warm(scene, camera);
      await shadeFirst();
      dressed = 0.9;
      if (under) {
        await renderer.compileAsync(under.scene, deep);
        await warm(under.scene, deep);
      }
      if (manor) await renderer.compileAsync(manor.scene, high);
      // every room is raised and its shaders made, then a few are drawn once for their shadows
      if (rooms) {
        for (const inside of new Set(DOORS.map((q) => q.inside))) {
          rooms.raise(inside);
          await breath();
          if (closed) return;
        }
        await renderer.compileAsync(rooms.scene, near);
        for (const q of rooms.samples()) {
          rehearse({ x: q.x, z: q.z, y: 1.1 });
          await breath();
        }
      }
      if (handy) await renderer.compileAsync(handy.scene, handy.camera);
      if (land) await renderer.compileAsync((hologram ??= createHologram(THREE, renderer)).scene, hologram.camera);
      rehearse(start);
    } catch {
      // what is not ready now is made ready when first drawn
    }
    dressed = 1;
  }
  // sets the pod down, or moves it as it falls; null puts it away
  function setPod(o) {
    if (!places.pod) return;
    if (!o) {
      landed = null;
      places.pod(null);
      const k = thaws.findIndex((q) => q.pod);
      if (k >= 0) thaws.splice(k, 1);
      return;
    }
    const { lean = POD.tip[0], roll = POD.tip[1] } = o;
    const y = o.y ?? groundAt(o.x, o.z) - POD.sunk;
    places.pod({ ...o, y, lean, roll });
    if ((o.fall ?? 0) > 0) return void (landed = null);
    if (landed) return void Object.assign(landed, { lean, roll });
    landed = { x: o.x, z: o.z, yaw: o.yaw, y, lean, roll };
    hullRound = Array.from({ length: 11 }, (_, i) => {
      const a = o.yaw + 0.68 + (i / 10) * (2 * Math.PI - 1.36);
      return { x: o.x - 1.38 * Math.sin(a), z: o.z - 1.38 * Math.cos(a), r: 0.35 };
    });
    thaws.push({ x: o.x, z: o.z, r: 4, k: 0.9, pod: true });
    // the blast throws the snow out all round
    for (let i = 0; i < 18; i++) kick(o.x + 1.9 * Math.sin(i * 0.35), o.z + 1.9 * Math.cos(i * 0.35), Math.PI + i * 0.35, 12, 2.4);
    shelf.stale();
    drawnAt.at.x = Infinity;
  }
  // ground bared by fires: k 0..1 grows in minutes while one burns and snows over slowly after
  const THAW = { reach: 2.1, up: 60, down: 600, cover: 25 };
  const thaws = [...places.hearths.filter((h) => !h.wild).map((h) => ({ hearth: h, i: places.hearths.indexOf(h), x: h.x, z: h.z, r: THAW.reach, k: 0 })), ...(places.bare ?? []).map((b) => ({ ...b, k: 1 }))];
  const burns = places.hearths.map(() => 0);
  function melt(dt) {
    for (const q of thaws) {
      if (!q.hearth || (!q.k && !burns[q.i])) continue;
      const want = Math.min(1, burns[q.i] * 1.2);
      q.k += (want - q.k) * (1 - Math.exp(-dt / (want > q.k ? THAW.up : q.hearth.pit ? THAW.cover : THAW.down)));
      if (q.k < 0.004 && !want) q.k = 0;
    }
  }
  // how far the ground at (x, z) has thawed, 0..1
  const thaw = (x, z) => thaws.reduce((m, q) => (q.k ? Math.max(m, q.k * (1 - sm(0.55, 0.95, Math.hypot(q.x - x, q.z - z) / q.r))) : m), 0);
  function bareGround(pos) {
    if (!terrain?.setThaw) return;
    const from = (q) => Math.hypot(q.x - pos[0], q.z - pos[2]) - q.r;
    terrain.setThaw(thaws.filter((q) => q.k > 0 && from(q) < 90).sort((a, b) => from(a) - from(b)));
  }
  const ready = kit ? loadKit(THREE, renderer, { base: kit === true ? undefined : kit, small }).then(dress) : Promise.resolve();

  // what is under your boots at (x, z)
  function underfoot(x, z) {
    if (!land) return 'packed';
    if (x > FAR) return ['chapel', 'redline'].includes(roomAt(x, z)?.inside) ? 'stone' : 'wood';
    if (podDeck(x, z) > -Infinity) return 'metal';
    if (deckAt(x, z) > -Infinity) {
      const s = siteAt(x, z);
      if (indoors(x, z) && blownIn(s.id, ...worldToSite(s, x, z)) > 0.25) return 'packed';
      return s?.id === CELLAR.site ? 'wood' : 'metal';
    }
    if (indoors(x, z) || roofedAt(x, -Infinity, z)) return 'stone';
    if (planks.some((q) => q(x, z))) return 'wood';
    if (boards(x, z)) return boards(x, z);
    if (land.lake && Math.hypot(x - land.lake.x, z - land.lake.z) < land.lake.r) return 'ice';
    if ((terrain?.bare(x, z, cover ?? 0.4) ?? 0) > 0.4) return 'road';
    if (melted(x, z) > 0.5) return 'earth';
    return soft(x, z) * (1 - thaw(x, z)) > 0.45 ? 'deep' : 'packed';
  }


  const self = {
    ready,
    get progress() {
      return dressed;
    },
    // the valley's trees, for the walker to bump into; null on the flat
    trunks,
    // the fires and the stacks of firewood
    hearths: [...places.hearths, ...(rooms?.hearths ?? [])],
    wood: [...places.wood, ...(rooms?.wood ?? [])],
    rooms,
    places,
    // wood taken from ref, with so much of it left: a fallen tree or a bush is gone, a stack is lower
    wooded(ref, left) {
      if (ref.scatter !== undefined) scatter?.hide(ref.scatter, !left);
      else if (ref.stack >= places.wood.length) rooms?.stack(ref.stack - places.wood.length, left);
      else if (ref.stack !== undefined) places.stack(ref.stack, left);
      else {
        places.log(ref.log, !left);
        // you walk over where it lay
        if (stillThere[ref.log]) stillThere[ref.log].hi = left ? undefined : -1e9;
      }
    },

    // what can be lit, switched or shut behind door q; eye: only in the room you stand in
    fittings: (q, eye) => rooms?.fittings(q, eye) ?? [],
    // the warmth of an electric heater at (x, z), 0..1
    heat: (x, z) => { const q = roomAt(x, z); return (q && rooms?.heat(q, x, z)) || 0; },
    // whether fire i burns behind a stove's shut door
    shut: (i) => i >= FIRES && rooms.shut(i - FIRES),
    // throws n sticks from a point onto fire i, or lays them there
    toss: (i, n, from, still) => (i < FIRES ? places.toss(i, n, from, still) : rooms.toss(i - FIRES, n, from, still)),
    // sets how high fire i burns, 0..1; to stands it at a new [x, z]; gone 0..1: how far a burnt-out one is snowed under
    fire(i, level, to = null, gone = 0, more = null) {
      if (i >= FIRES) return rooms.fire(i - FIRES, level, to, gone, more);
      places.fire(i, level, to, gone, more);
      burns[i] = level;
      if (gone === 1 && places.hearths[i].built) (places.hearths[i].built = false), (drawnAt.at.x = Infinity);
      shelf.stale();
      if (!to) return;
      Object.assign(places.hearths[i], { x: to[0], z: to[1], built: true });
      const mine = thaws.find((q) => q.i === i);
      if (mine) Object.assign(mine, { x: to[0], z: to[1], k: 0 });
      drawnAt.at.x = Infinity;
    },
    // how often the laboratory's doors have begun to move, and its sprays come on
    get glides() {
      return under ? [under.shown.slides, under.shown.sprays] : [0, 0];
    },
    get stats() {
      let visible = 0;
      for (let i = 0; i < prints.count; i++) if (Math.exp(-(fallen - birth[i]) * FILL) > 0.03) visible++;
      let up = 0;
      for (let g = 0; g < POWDER; g++) if (clock - grainGo[g * 4 + 3] >= 0 && clock - grainGo[g * 4 + 3] <= grainLife[g]) up++;
      if (snowpack) visible = trodden.filter(([x, z]) => snowpack.at(x, z)[0] > 0.03).length;
      const texel = SHADOW_SPAN / SHADOW_MAP;
      const offGrid = (v) => Math.abs(v / texel - Math.round(v / texel));
      return { ...active, cover, shadows: drawnAt.count, grid: land ? [offGrid(sun.position.dot(lightRight)), offGrid(sun.position.dot(lightUp))] : null, prints: visible, tracks: tracks.count + (under?.tracks.count ?? 0), sink: sinkNow, powder: up, air: [...air], sky: sky.getHex(), light: hemi.intensity, rim: rimMat ? rimMat.opacity : null, ceiling: !land, terrain: terrain ? terrain.stats : null, forest: forest ? { ...forest.stats } : null, banks: bankSpan(), fog: fogU.uFogD.value, kit: { ...kitStats }, materials: { ...used }, env: Boolean(scene.environment), places: places.stats, flare: flare?.level ?? 0, asking: flare?.asking ?? 0 };
    },
    setSize(w, h) {
      camera.aspect = Math.max(1, w) / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.getDrawingBufferSize(buf);
      flakeU.uRes.value.copy(buf);
      flakeU.uPx.value = buf.y / (2 * Math.tan((camera.fov * Math.PI) / 360));
    },
    // presses a footprint into the snow at (x, z), toes towards yaw, lying on the slope; side -1 is the left foot; returns where it lies and which way it faces
    print(x, z, yaw, foot) {
      if (snowpack) {
        if ((terrain?.firm(x, z) ?? 0) > 0.25 || melted(x, z) > 0.5) return { pos: [x, groundAt(x, z), z], up: land.normal(x, z) };
        snowpack.press(x, z, yaw, foot);
        trodden.push([x, z]);
        if (trodden.length > PRINTS) trodden.shift();
        kick(x, z, yaw, 6);
        return { pos: [x, groundAt(x, z) - snowpack.at(x, z)[0], z], up: land.normal(x, z) };
      }
      const i = made % PRINTS;
      made++;
      const up = [0, 1, 0];
      const y = groundAt(x, z);
      dummy.position.set(x, y + 0.02, z);
      dummy.quaternion.setFromUnitVectors(Y_UP, tilt.set(...up)).multiply(turn.setFromAxisAngle(Y_UP, yaw));
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      prints.setMatrixAt(i, dummy.matrix);
      prints.instanceMatrix.needsUpdate = true;
      birth[i] = fallen;
      side[i] = foot < 0 ? 0 : 0.5;
      birthAttr.needsUpdate = true;
      sideAttr.needsUpdate = true;
      prints.count = Math.min(made, PRINTS);
      return { pos: [dummy.position.x, y + 0.02 * up[1], dummy.position.z], up: [...up] };
    },
    // presses a boot into the snow of the manor's grounds at footfall s, deep 0..1
    press(s, deep) {
      manor?.prints.add(s, deep);
    },
    // leaves snow off a boot on the floor at footfall s, thick 0..1; below: down in the mine
    track(s, thick, below = false) {
      (below === 'manor' ? manor?.tracks : below ? under?.tracks : tracks)?.add(s, thick);
    },
    // moves the free foot to where it has swung, scooping the snow in its way and throwing some of it ahead; speed in m/s
    wade({ side, x, z, yaw, lift }, speed) {
      if (!snowpack || !['deep', 'packed', 'road'].includes(underfoot(x, z))) return;
      spill += snowpack.tread(side, x, z, 0.45 - 0.2 * lift);
      const n = Math.min(4, Math.floor(spill / 0.35));
      if (!n) return;
      spill -= n * 0.35;
      kick(x, z, yaw, n, 0.5 + 0.55 * speed);
    },
    melt,
    thaw,
    pod: setPod,
    // how high you stand on what is built at (x, z); -Infinity where that is only the ground
    deck: (x, z) => Math.max(podDeck(x, z), land ? Math.max(deckAt(x, z, groundAt), planScenery(land).deck(x, z)) : -Infinity),
    // how far the glass doors of the apartment house stand open, 0..1
    entrance(open) {
      if (!entrance || entrance.open === open) return;
      entrance.open = open;
      slideAt(open * open * (3 - 2 * open)).forEach(([x], i) => (entrance.halves[i].position.x = x));
      entrance.way.updateMatrixWorld();
    },
    // hangs the cage of lift id depth metres down its shaft, its lamp swung by [across, along]; the others are out of sight indoors
    // the apartment house's lift as it stands: { y, gate, at, to }, on the floor you are on, and whether that is where it is
    hoist(lift, floor, near) {
      if (!hoist) return;
      hoist.group.visible = near;
      if (!near) return places.cab();
      hoist.cab.position.y = lift.y;
      hoist.hall.position.y = floor * HIGH.floor;
      const here = lift.at === floor && !lift.moving;
      hoist.leaves.forEach((pair, i) => pair.forEach((g, j) => (g.position.x = LIFT.x + (j ? -1 : 1) * (LIFT.door / 2 - 0.02) * (1 - (i && !here ? 1 : lift.gate)))));
      hoist.ring.visible = lift.to === floor && !here;
      hoist.ring.position.y = floor === HIGH.n ? 1.06 : 1.14;
      const by = Math.round(lift.y / HIGH.floor);
      hoist.dots[0].position.x = LIFT.x - 0.54 + by * 0.09;
      hoist.dots[1].position.x = LIFT.x + 0.42 - by * 0.07;
      const key = BUTTONS[lift.to ?? -1];
      hoist.pushed.visible = Boolean(key);
      if (key) hoist.pushed.position.set(LIFT.x + key.x, key.y, LIFT.z + key.z);
      hoist.group.updateMatrixWorld();
      places.cab(hoist.cab.localToWorld(hoist.lamp.set(LIFT.x, 2.0, LIFT.z)), 1);
    },
    cage(depth, swing = [0, 0], id = 'tarn', now = undefined) {
      for (const [k, up] of cagesUp) up.group.visible = k === id && depth < 12;
      const up = cagesUp.get(id);
      if (!up) return;
      up.group.position.y = up.y - depth;
      up.hook.rotation.set(swing[1], 0, swing[0]);
      up.works(now);
      up.group.updateMatrixWorld();
      places.oil(depth < 12 ? up.hook.localToWorld(oilAt.set(0, id === 'lab' ? -0.3 : -0.57, 0)) : null, id === CELLAR.site ? 0.4 * Math.max(cellarOpen, Math.min(1, depth)) : 0.45, id === 'lab' ? 'tube' : 'candle');
    },
    // swings the lake house's trapdoor to open, 0..1; below: you are in the cellar
    hatch(open, below = false) {
      if (!hatch) return;
      const u = open * open * (3 - 2 * open);
      for (const [i, q] of hatch.entries()) q.rotation.z = (1.78 + 0.07 * i) * u;
      cellarOpen = below ? 1 : 0.6 * u;
      places.cellar(cellarOpen);
    },
    // stands each door in the open as far open as swings says
    swings(swings) {
      swings.doors.forEach((_, i) => swung?.swing(i, swings.open(i)));
    },
    // draws the cave from pos in its own metres, the cage of a lift hanging depth down, under the sky of that time and weather
    below({ pos, yaw = 0, pitch = 0, roll = 0, t = 0, still = false, lift = 'tarn', depth = null, swing = [0, 0], works = undefined, ascii = false, cold = null, zoom = 0, hand = null, wrist = null, time = NOON, weather = null }) {
      if (!under) return;
      project(wrist);
      const s = still ? 0 : t / 1000;
      deep.fov = fovAt(zoom);
      deep.aspect = camera.aspect;
      deep.updateProjectionMatrix();
      deep.position.set(...pos);
      deep.rotation.set(pitch + 0.003 * Math.sin(s * 0.9), yaw + 0.004 * Math.sin(s * 0.37), roll);
      renderer.getDrawingBufferSize(buf);
      const light = hand?.light;
      const beam = light && { at: lightAt(pos, yaw, pitch, hand.item), reach: 0.78 * light.reach, colour: WARMTH[hand.item].map((v) => 0.85 * v * light.level) };
      const day = skyAt(time, { noon: sunDir }).day * (1 - 0.45 * (weather?.fog ?? 0));
      under.update({ s, still, pos, lift, depth, swing, works, day, snow: weather?.snow ?? 0, hand: beam, px: buf.y / (2 * Math.tan((deep.fov * Math.PI) / 360)) });
      renderer.setRenderTarget(null);
      renderer.render(under.scene, deep);
      if (hand || wrist?.up > 0) {
        handAir.sky.setRGB(0.1, 0.12, 0.13);
        handAir.ground.setRGB(0.04, 0.04, 0.04);
        Object.assign(handAir, { level: 0.12, strength: 0 });
        cast(wrist, handy?.draw(renderer, { hand, wrist: wrist?.up, mark: wrist?.mark, aspect: deep.aspect, fov: deep.fov, yaw, pitch, s, still, air: handAir }), t, still);
      }
      (dither ??= createDither(THREE, renderer)).over({ t, still, dots: ascii, lens: 1 - 0.8 * zoom, cold, air: cold && [0.1, 0.36, 0.38] });
    },
    // makes the manor, once; resolves when all of it is there
    raise,
    // whether that piece of the manor is ready to be seen, and what in it is bumped into
    raised: (id) => stood.has(id),
    manorMarks: () => manor?.solids ?? [],
    // what the manor's birds and fires do, for its sounds: { caws, fires }, and things to be used there
    get manorLife() {
      return { caws: manor?.life.caws ?? 0, fires: manor?.fires ?? [], things: manor?.things ?? [] };
    },
    // draws the manor or the tunnel to it from pos in its own metres, the lift's cage at cage, flash the lightning, 0..1
    above({ pos, yaw = 0, pitch = 0, roll = 0, t = 0, still = false, cage = null, doors = null, flash = 0, ascii = false, cold = null, zoom = 0, hand = null, wrist = null }) {
      renderer.setRenderTarget(null);
      if (!manor) return void renderer.render(nothing, high);
      project(wrist);
      const s = still ? 0 : t / 1000;
      high.fov = fovAt(zoom);
      high.aspect = camera.aspect;
      high.updateProjectionMatrix();
      high.position.set(...pos);
      high.rotation.set(pitch + 0.003 * Math.sin(s * 0.9), yaw + 0.004 * Math.sin(s * 0.37), roll);
      renderer.getDrawingBufferSize(buf);
      const light = hand?.light;
      const beam = light && { at: lightAt(pos, yaw, pitch, hand.item), reach: 0.78 * light.reach, colour: WARMTH[hand.item].map((v) => 0.85 * v * light.level) };
      manor.update(renderer, high, { s, still, px: buf.y / (2 * Math.tan((high.fov * Math.PI) / 360)), hand: beam, cage, doors, flash: still ? 0 : flash });
      renderer.setRenderTarget(null);
      renderer.render(manor.scene, high);
      if (hand || wrist?.up > 0) {
        const open = manor.shown.from === 'out' ? 1 : 0.6;
        handAir.sky.setRGB(0.3 * open, 0.11 * open, 0.09 * open);
        handAir.ground.setRGB(0.16, 0.07, 0.035);
        Object.assign(handAir, { level: 0.5, strength: 0 });
        cast(wrist, handy?.draw(renderer, { hand, wrist: wrist?.up, mark: wrist?.mark, aspect: high.aspect, fov: high.fov, yaw, pitch, s, still, air: handAir }), t, still);
      }
      (dither ??= createDither(THREE, renderer)).over({ t, still, dots: ascii, lens: 1 - 0.8 * zoom, cold, air: cold && [0.3, 0.1, 0.07] });
    },
    // whether (x, z) is in the landed pod
    inside: (x, z, y = Infinity) => (Boolean(landed) && Math.hypot(x - landed.x, z - landed.z) < 1.16) || (Boolean(land) && roofedAt(x, y, z, groundAt)),
    // the pod's map terminal, or null
    get console() {
      return landed && { x: landed.x + 0.76 * Math.cos(landed.yaw) + 0.26 * -Math.sin(landed.yaw), z: landed.z - 0.76 * Math.sin(landed.yaw) + 0.26 * -Math.cos(landed.yaw) };
    },
    // how near (x, z) is to the lake's ice, 1 on it to 0 at 50 m off
    byLake: (x, z) => (land?.lake ? Math.min(1, Math.max(0, 1 - (Math.hypot(x - land.lake.x, z - land.lake.z) - land.lake.r) / 50)) : 0),
    underfoot,
    // how much the snow at (x, z) holds you back, 0..1: deep untrodden snow the most
    mire(x, z) {
      return snowpack ? (1 - thaw(x, z)) * soft(x, z) * (1 - Math.min(1, snowpack.at(x, z)[0] / (0.5 * PACK.deep * Math.max(0.1, soft(x, z))))) : 0;
    },
    // sets how much snow lies, 0..1
    lay(depth) {
      cover = depth;
    },
    // the ground mesh's height under (x, z)
    probe(x, z) {
      down.set(new THREE.Vector3(x, 100, z), new THREE.Vector3(0, -1, 0));
      return down.intersectObject(terrain ? terrain.group : groundMesh, true)[0]?.point.y ?? NaN;
    },
    // draws the town from pos, turned by yaw and pitched by pitch; t in ms; still freezes snow, fog and sway; weather sets fog, light and wind
    // the painted look on or off: stepped light, warm and blue grading, and soft brushed textures on the land and trees
    setPaint(on) {
      paintOn = on;
      for (const m of painted) {
        m.defines ??= {};
        if (on) m.defines.PAINT = '';
        else delete m.defines.PAINT;
        m.needsUpdate = true;
      }
      under?.setPaint(on);
      handy?.setPaint(on);
      manor?.setPaint(on);
    },
    // draws what is on the canvas now through the ascii look's coloured dither, or only through the lens; t in ms, still holds its refresh bar, grain makes its dots that many px
    dither({ t = 0, still = false, grain = 0, dots = true, lens = 0 } = {}) {
      (dither ??= createDither(THREE, renderer)).over({ t, still, grain, dots, lens });
    },
    // ascii: the terminal look, drawn on the ground as a coloured dither
    // time: the time of day, 0 midnight to 1, noon by default
    // cold: { frost, shiver, dark }, 0..1 each, what freezing does to the view
    // zoom: 0..1, how closely you look
    // inside: no snow falls round the eye
    // dry: sets everything in its place and draws nothing
    // hand: what you hold up { item, up, level, winding, since, speed, light }
    // wrist: the hologram from your wrist { up, grow, menu, wheel, clock, versions, mark, map() draws the map it shows }
    // shower: seconds into the meteor shower, or null
    render({ pos, yaw = 0, pitch, roll = 0, t = 0, still = false, weather = CALM, shower = null, shelter = 1, ascii = false, time = NOON, em = QUIET, cold = null, zoom = 0, inside = false, hand = null, wrist = null, dry = false }) {
      const s = still ? 0 : t / 1000;
      const dt = still || lastT == null ? 0 : Math.min(0.1, Math.max(0, (t - lastT) / 1000));
      lastT = t;
      fallen += weather.snow * dt;
      cover = cover === null ? Math.min(1, Math.max(land ? 0.4 : 0, (weather.snow - 0.3) / 0.6)) : settle(cover, weather.snow, dt);
      fogU.uFall.value = cover;
      clock += dt;
      powderU.uClock.value = clock;
      tracks.at(clock);
      const room = pos[0] > FAR;
      if (snowpack && room) snowpack.fill(covered(weather, dt));
      else if (snowpack) {
        snowpack.fill(covered(weather, dt));
        snowpack.follow(pos[0], pos[2]);
        // only the cells the feet have changed are sent
        const rows = snowpack.changed();
        if (rows) {
          if (rows !== 'all') for (const [start, count] of rows) packTex.addUpdateRange(start, count);
          packTex.needsUpdate = true;
        }
        terrain.setPack(packTex, snowpack.window(), pos, snowpack.trodden);
        grass?.setPack(packTex, snowpack.window());
        const want = PACK.sink * soft(pos[0], pos[2]) * (1 - sm(1.6, 3, pos[1] - land.height(pos[0], pos[2])));
        sinkNow = dt === 0 ? want : sinkNow + (want - sinkNow) * (1 - Math.exp(-6 * dt));
      }
      printU.uS.value = fallen;
      const speed = weather.wind * (0.6 + 0.8 * weather.gust) * shelter;
      air[0] += -Math.sin(weather.dir) * speed * dt;
      air[1] += Math.cos(weather.dir) * speed * dt;
      run = (run + speed * dt) % AIR_WRAP;
      if (room) {
        melt(dt);
        return drawRoom({ pos, yaw, pitch, roll, t, s, still, weather, time, em, cold, zoom, hand, wrist, ascii, dry });
      }
      if (weather.prevail !== undefined) fogU.uFrom.value.set(Math.sin(weather.prevail), -Math.cos(weather.prevail), 1);
      if (camera.fov !== fovAt(zoom)) {
        camera.fov = fovAt(zoom);
        camera.updateProjectionMatrix();
        flakeU.uPx.value = flakeU.uRes.value.y / (2 * Math.tan((camera.fov * Math.PI) / 360));
      }
      camera.position.set(pos[0], pos[1] - sinkNow, pos[2]);
      camera.rotation.set(pitch + 0.004 * Math.sin(s * 0.9), yaw + 0.006 * Math.sin(s * 0.37), roll);
      if (cold?.shiver && !still) {
        const shake = 0.0035 * cold.shiver * Math.max(0, Math.sin(s * 1.3) + 0.4);
        camera.rotation.x += shake * Math.sin(s * 47);
        camera.rotation.y += shake * Math.sin(s * 39 + 1);
      }
      // the sky by the time of day, then the weather over it; the air is never quite clear
      const k = fixed || skyAt(time, { noon: sunDir });
      const murk = land ? weather.fog + 0.3 * (1 - weather.fog) : weather.fog;
      const skyK = 2 * k.hemiI;
      const SRGB = THREE.SRGBColorSpace;
      const byBody = k.bodyI > k.sunI;
      let glare = null;
      fogU.uSunDir.value.set(...k.sun).normalize();
      lightDir.set(...(byBody ? k.body : k.sun)).normalize();
      aimLight();
      glintU.uSun.value.copy(lightDir);
      sun.color.setRGB(...(byBody ? k.bodyCol : k.sunCol), SRGB);
      clear.setRGB(...k.fog, SRGB);
      white.set(FOG_WHITE).multiplyScalar(Math.min(1, skyK) ** 1.5);
      if (land) (white.r *= 0.86), (white.b *= 0.95);
      sky.copy(clear).lerp(white, sm(0.55, 1, murk)).multiplyScalar(0.8 + 0.2 * weather.light);
      scene.background = sky;
      sky.getRGB(fogU.uFogCol.value, renderer.outputColorSpace);
      fogU.uFogD.value = fogDensity(murk);
      hemi.color.setRGB(...k.hemiSky, SRGB);
      // in a whiteout the ground takes the colour of the air
      if (land) hemi.color.lerp(tint.copy(sky).multiplyScalar(0.42 / Math.max(0.05, sky.g)), 0.75 * sm(0.55, 0.95, murk) * Math.min(1, skyK)), (hemi.color.r *= 1 - 0.3 * sm(0.55, 0.95, murk));
      hemi.groundColor.setRGB(...k.hemiGround, SRGB);
      hemi.intensity = look.hemi * skyK * (0.55 + 0.45 * weather.light) * (1 + (land ? 2.7 : 1.7) * sm(0.75, 1, murk));
      // the aurora and its flashes light the snow green, more at night and in clear air
      const clearK = 1 - sm(0.45, 0.9, murk);
      const au = fixed ? 0 : Math.min(1, 0.7 * em.aurora + 0.6 * em.surge) * (0.25 + 0.75 * (1 - k.day)) * clearK;
      const flash = fixed ? 0 : em.flash * clearK;
      auroraTint.copy(auroraPink).lerp(auroraGreen, Math.max(sm(0.3, 0.8, au), Math.min(1, 3 * flash)));
      hemi.color.lerp(auroraTint, Math.min(0.5, 0.45 * au + 0.35 * flash));
      hemi.intensity *= 1 + 0.8 * au + 2.2 * flash;
      if (meteors) {
        meteors.update({ t: shower, pos: camera.position.toArray(), px: (2 * Math.tan((camera.fov * Math.PI) / 360)) / flakeU.uRes.value.y });
        const { k: lit, colour } = glowAt(shower ?? -1);
        domeU.uShow.value.setRGB(...colour).multiplyScalar(0.2 * lit);
        if (lit) hemi.color.lerp(auroraTint.setRGB(...colour), Math.min(0.85, 0.3 + lit)), (hemi.intensity *= 1 + 7 * lit), (hemi.intensity += 0.12 * lit);
      }
      scene.environmentIntensity = 0.45 * skyK * skyK * weather.light * (1 - 0.6 * sm(0.5, 1, murk));
      const through = land ? 1 - 0.95 * sm(0.25, 0.9, murk) : 1 - 0.7 * murk;
      sun.intensity = look.sunI * Math.max(k.sunI, k.bodyI) * weather.light * through;
      if (land) {
        fogU.uHazeD.value = HAZE * (1 + 0.8 * murk);
        tint.copy(sky).lerp(sun.color, weather.light * k.day * (1 - sm(0.35, 0.85, murk))).getRGB(fogU.uSunCol.value, renderer.outputColorSpace);
        zen.setRGB(...k.zenith, SRGB).multiplyScalar(0.8 + 0.2 * weather.light).lerp(sky, sm(0.55, 0.95, murk)).getRGB(domeU.uZenith.value, renderer.outputColorSpace);
        domeU.uBodyDir.value.set(...k.body).normalize();
        tint.setRGB(...k.bodyCol, SRGB).getRGB(domeU.uBodyCol.value, renderer.outputColorSpace);
        domeU.uStars.value = k.stars;
        domeU.uAurora.value = au;
        domeU.uFlash.value = flash;
        domeU.uTime.value = em.phase ?? s;
        tint.setRGB(...k.sunCol, SRGB).multiplyScalar(0.45 * k.day * clearK).getRGB(fogU.uSunGlow.value, renderer.outputColorSpace);
        tint.setRGB(...k.bodyCol, SRGB).multiplyScalar(0.45 * k.bodyUp * clearK * (1 + 0.5 * au)).getRGB(fogU.uBodyGlow.value, renderer.outputColorSpace);
        domeU.uClear.value = 1 - sm(0.45, 0.9, murk);
        // the clouds drift with the wind, close over in bad weather and drown in a whiteout
        tint.setRGB(...(byBody ? k.bodyCol : k.sunCol), SRGB).multiplyScalar(0.75 * Math.max(k.sunI, k.bodyI) * weather.light).getRGB(domeU.uLampCol.value, renderer.outputColorSpace);
        const cloud = weather.cloud ?? Math.min(1, 0.12 + 1.1 * weather.fog + 0.25 * weather.snow);
        domeU.uCloud.value.set((air[0] / 420) % 4096, (air[1] / 420) % 4096, cloud, (1 - sm(0.78, 0.97, murk)) * sm(0, 0.25, cloud));
        // the glare of whichever light is brighter, as much of it as clears the land
        const g = flare.look({ land, camera, dir: byBody ? k.body : k.sun, R: byBody ? BODY_R : SUN_R, dt });
        const clean = clearK * (1 - 0.8 * sm(0.3, 0.9, cloud));
        fogU.uGlare.value.set(...g.at, g.seen);
        glare = { at: g.at, k: g.seen ** 0.6 * clean * (byBody ? k.bodyUp : 0.45 * k.day), tint: byBody ? k.bodyCol : k.sunCol };
        dome.position.copy(camera.position);
        followSun(pos[0], pos[2]);
        redrawShadows(t * 0.001);
      }
      if (rimMat) rimMat.opacity = 1 - sm(0.55, 0.95, weather.fog);
      melt(dt);
      bareGround(pos);
      terrain?.update({ x: pos[0], y: pos[1], z: pos[2] });
      // looking steeply up or down the view takes in more to its sides
      const wide = { yaw, half: Math.min(Math.PI, Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) / Math.max(0.2, Math.cos(pitch)) + 0.25 * Math.abs(pitch)) };
      forest?.update(pos, wide);
      forest?.blow({ s, speed: weather.wind * (0.6 + 0.8 * weather.gust), dir: weather.dir, still });
      grass?.update({ pos, t: s, wind: Math.min(1, speed / 10), dir: weather.dir, still, look: wide });
      active.stream = sm(3, 13, speed);
      terrain?.setLook({ ...weather, fresh: cover, baked: k.baked, run, stream: active.stream, lamp: lightDir, disc: byBody ? BODY_R : SUN_R });
      bankMat.opacity = 0.2 + 0.5 * weather.fog;
      flakeU.uTime.value = s;
      flakeU.uCam.value.set(pos[0], pos[1], pos[2]);
      flakeU.uAir.value.set(air[0] % AIR_WRAP, air[1] % AIR_WRAP);
      if (weather.snow > 0.02) shelf.follow(pos, renderer.shadowMap.needsUpdate);
      const open = inside || roofedAt(...pos, groundAt) || (landed && Math.hypot(pos[0] - landed.x, pos[2] - landed.z) < 1.4) ? 0 : 1;
      // the colder it is, the bigger and fewer the flakes; the harder it blows, the longer they streak
      const big = 1.1 + 2.1 * sm(-35, -48, weather.temp ?? CALM.temp);
      flakeU.uBig.value = big;
      flakeU.uShut.value = 0.015 * (1 + 0.5 * Math.min(1, speed / 16));
      flakeU.uSquall.value = Math.min(1, speed / 12);
      active.snow = Math.round((far.count * weather.snow * open) / big ** 0.65);
      active.near = Math.round((close.count * weather.snow * open) / big ** 0.65);
      far.geo.setDrawRange(0, active.snow);
      close.geo.setDrawRange(0, active.near);
      const blowing = (weather.gust * weather.wind * shelter * open) / 20;
      active.blow = blowing < 0.01 ? 0 : Math.round(3000 * Math.min(1, 2 * blowing));
      blowGeo.setDrawRange(0, active.blow);
      blowU.uBlowA.value = Math.min(1, 1.5 * blowing);
      glintU.uGlint.value = weather.light * k.day * sm(0.6, 0.25, weather.fog);
      flakeU.uWind.value.set(-Math.sin(weather.dir) * speed, Math.cos(weather.dir) * speed);
      for (const b of banks) {
        b.sprite.position.x = pos[0] + wrap(b.x0 + air[0] * b.v - pos[0]);
        b.sprite.position.z = pos[2] + wrap(b.z0 + air[1] * b.v - pos[2]);
        b.sprite.position.y = groundAt(b.sprite.position.x, b.sprite.position.z) + b.y0;
      }
      places.hold(hand?.light, hand?.light && lightAt(camera.position.toArray(), yaw, pitch, hand.item));
      swung?.update(pos);
      places.update(pos, s, still, em, [-Math.sin(weather.dir) * (0.4 + 0.45 * weather.wind), Math.cos(weather.dir) * (0.4 + 0.45 * weather.wind)], { night: 1 - 0.8 * k.day, thick: Math.min(1, 0.12 + 0.6 * weather.fog + 0.35 * weather.snow), fresh: fogU.uFall.value, closer: LENS.fov / camera.fov, air: [fogU.uFogD.value, fogU.uFogFall.value, fogU.uHazeD.value, fogU.uHazeFall.value], time });
      scatter?.update(pos, wide);
      poles?.update(pos);
      if (dry) return;
      project(wrist);
      if (!inside) places.lay(renderer, pos);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      if (glare && !inside) flare.draw({ camera, ...glare, s });
      if (hand || wrist?.up > 0) {
        handAir.sky.copy(hemi.color);
        handAir.ground.copy(hemi.groundColor);
        handAir.sun.copy(sun.color);
        handAir.from.copy(lightDir);
        Object.assign(handAir, { level: hemi.intensity * (open ? 1 : 0.5), strength: open ? 0.6 * sun.intensity : 0 });
        cast(wrist, handy?.draw(renderer, { hand, wrist: wrist?.up, mark: wrist?.mark, aspect: camera.aspect, fov: camera.fov, yaw, pitch, s, still, air: handAir }), t, still);
      }
      (dither ??= createDither(THREE, renderer)).over({ t, still, dots: ascii, lens: 1 - 0.8 * zoom, cold, air: cold && fogU.uFogCol.value.toArray().map((v) => Math.min(1, 1.45 * v + 0.05)) });
    },
    dispose() {
      closed = true;
      dither?.dispose();
      hologram?.dispose();
      meteors?.dispose();
      pack?.dispose();
      places.dispose();
      prints.dispose();
      tracks.dispose();
      terrain?.dispose();
      forest?.dispose();
      poles?.dispose();
      scatter?.dispose();
      grass?.dispose();
      under?.dispose();
      rooms?.dispose();
      handy?.dispose();
      manor?.dispose();
      flare?.dispose();
      owned.forEach((x) => x.dispose());
    },
  };
  return self;
}
