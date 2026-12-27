// Copper 9's land drawn as 256 m chunks whose detail falls off with distance, in snow that gives way to rock on the steeps
import { POOLED } from './glow.js';
import { PACK } from './snowpack.js';
import { behind } from './behind.js';
import { createMirror, MIRROR } from './mirror.js';
import { SITES, SHAFT, CELLAR, shaftNear, siteToWorld } from './sites.js';
import { CROSSINGS } from './cityplan.js';
import { waysOf, paves } from './ways.js';

const CHUNK = 64;
const LEVELS = [300, 700, 1500];
const HOLD = 24;
const SKIRT = 40;
const RIDGE_H = 0.06;
const DRIFT_H = 0.55;
// which roads are paved, how thick the snow lies on them, how much more on the trails, and how much less in the wheel tracks
const ROAD = { lies: '0.2', trail: '0.16', track: '0.3' };
// the crossings as lines for the shader, each in the world's metres
const ZEBRA = CROSSINGS.map(([x, z, turn, w]) => {
  const s = SITES.find((q) => q.id === 'stacks');
  const [a, b] = siteToWorld(s, x, z);
  const [c, n] = [Math.cos(s.yaw + turn), Math.sin(s.yaw + turn)].map((v) => v.toFixed(5));
  return `  { vec2 d = p - vec2(${a.toFixed(2)}, ${b.toFixed(2)}); vec2 q = vec2(${c} * d.x - (${n}) * d.y, (${n}) * d.x + ${c} * d.y); float on = step(abs(q.x), ${(w / 2).toFixed(2)}) * step(abs(q.y), 1.6); k = max(k, vec2(on * smoothstep(0.235, 0.21, abs(fract(q.x / 0.9) - 0.5) * 0.9), on)); }`;
}).join('\n');
const SNOW_TILE = 2.5;
const ROCK_TILE = 6;

// tileable value noise in 0..1, n² texels, for the textures used until the kit arrives
function noiseData(n, seed, rgb) {
  const out = new Uint8Array(n * n * 4);
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const grids = [4, 8, 16, 32].map((p) => ({ p, v: Float32Array.from({ length: p * p }, rand) }));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let v = 0;
      let amp = 0.5;
      for (const { p, v: g } of grids) {
        const fx = (x / n) * p;
        const fy = (y / n) * p;
        const i = Math.floor(fx);
        const j = Math.floor(fy);
        const u = (fx - i) ** 2 * (3 - 2 * (fx - i));
        const w = (fy - j) ** 2 * (3 - 2 * (fy - j));
        const at = (a, b) => g[((b + p) % p) * p + ((a + p) % p)];
        v += amp * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w);
        amp *= 0.5;
      }
      const k = (y * n + x) * 4;
      for (let q = 0; q < 3; q++) out[k + q] = Math.round(255 * Math.min(1, Math.max(0, rgb[q][0] + rgb[q][1] * v)));
      out[k + 3] = 255;
    }
  return out;
}

// how much p is asphalt or ice, which no foot dents
const FIRM = /* glsl */ `
float tFirm(vec2 p) {
  vec4 w = textureLod(uWays, vec3(0.5 + p * uLandK, 0.0), 0.0);
  return max(w.a > 0.004 ? smoothstep(0.35, 0.7, w.r * (1.0 - w.g)) : 0.0, smoothstep(0.1, 0.4, w.g));
}`;
// how far the ground at p has melted open round a fire, 0..1, along the same ragged edge as its colour
const MELTED = /* glsl */ `
float tMelted(vec2 p) {
  float w = 0.0;
  for (int i = 0; i < 6; i++) if (uThaw[i].w > 0.0) w = max(w, 1.0 - distance(p, uThaw[i].xy) / (uThaw[i].z * (0.35 + 0.65 * uThaw[i].w)));
  return w <= 0.0 ? 0.0 : smoothstep(0.0, 0.07, w + 0.55 * (textureLod(uRelief, p / 2.6 + 0.3, 0.0).r - 0.5));
}`;
const VERT_HEAD = /* glsl */ `
varying vec3 vWorldT;
#ifdef T_PACK
uniform sampler2D uHeight;
uniform float uLandSize;
uniform float uLandRes;
uniform sampler2D uPack;
uniform vec4 uPackO;
uniform sampler2DArray uWays;
uniform float uLandK;
uniform sampler2D uRelief;
uniform vec4 uThaw[6];
${FIRM}
${MELTED}
float tTexel(ivec2 c) { return texelFetch(uHeight, clamp(c, ivec2(0), ivec2(int(uLandRes) - 1)), 0).r; }
// the land's height at p across the same triangles as the chunks
float tLandH(vec2 p) {
  float cell = uLandSize / (uLandRes - 1.0);
  vec2 g = clamp((p + 0.5 * uLandSize) / cell, vec2(0.0), vec2(uLandRes - 1.0));
  ivec2 i = ivec2(min(floor(g), vec2(uLandRes - 2.0)));
  vec2 f = g - vec2(i);
  float a = tTexel(i);
  float b = tTexel(i + ivec2(0, 1));
  float c = tTexel(i + ivec2(1, 1));
  float d = tTexel(i + ivec2(1, 0));
  return f.x + f.y <= 1.0 ? a + f.x * (d - a) + f.y * (b - a) : c + (1.0 - f.x) * (b - c) + (1.0 - f.y) * (d - c);
}
#endif`;
const VERT_BODY = /* glsl */ `
#ifdef T_PACK
{
  vec2 tW = (modelMatrix * vec4(position, 1.0)).xz;
  vec2 tPk = max(abs(tW.x - uPackO.x), abs(tW.y - uPackO.y)) > 0.47 * uPackO.z ? vec2(0.0) : textureLod(uPack, tW / uPackO.z, 0.0).rg * uPackO.w;
  tPk *= 1.0 - tMelted(tW);
  transformed.y = tLandH(tW) - tPk.r * (1.0 - tFirm(tW)) * ${PACK.deep.toFixed(3)} + tPk.g * ${PACK.berm.toFixed(3)};
}
#endif
vWorldT = (modelMatrix * vec4(transformed, 1.0)).xyz;`;
const FRAG_HEAD = /* glsl */ `
varying vec3 vWorldT;
uniform sampler2D uNorm;
uniform sampler2D uMask;
uniform float uLandK;
uniform sampler2D uSnowMap;
uniform sampler2D uSnowNor;
uniform sampler2D uRockMap;
uniform sampler2D uRockNor;
uniform float uFresh;
uniform float uBaked;
uniform sampler2D uMirror;
uniform vec3 uMirrorO;
uniform sampler2D uRelief;
uniform sampler2DArray uWays;
uniform sampler2D uPack;
uniform vec4 uPackO;
uniform int uLineN;
// point j of the painted lines, and whether a line goes on from it
vec3 tPoint(int j) {
  int w = textureSize(uWays, 0).x;
  vec4 a = floor(texelFetch(uWays, ivec3((2 * j) % w, (2 * j) / w, 2), 0) * 255.0 + 0.5);
  vec4 b = floor(texelFetch(uWays, ivec3((2 * j + 1) % w, (2 * j + 1) / w, 2), 0) * 255.0 + 0.5);
  return vec3((vec2(a.r * 65536.0 + a.g * 256.0 + a.b, b.r * 65536.0 + b.g * 256.0 + b.b) / 16777215.0 - 0.5) * float(w - 1) / (float(w) * uLandK), a.a);
}
// metres from the middle of the nearest painted road, along its own curve
// the white stripes where people cross in the town: how much of a stripe is at p, and whether p is in a crossing at all
vec2 tZebra(vec2 p) {
  vec2 k = vec2(0.0);
${ZEBRA}
  return k;
}
float tMiddle(vec2 p) {
  int w = textureSize(uWays, 0).x;
  vec2 n = floor(texelFetch(uWays, ivec3(clamp(ivec2(floor((0.5 + p * uLandK) * float(w))), 0, w - 1), 1), 0).rg * 255.0 + 0.5);
  int k = int(n.x * 256.0 + n.y) - 1;
  float best = 99.0;
  if (k < 0) return best;
  for (int j = max(k - 1, 0); j <= min(k + 1, uLineN - 2); j++) {
    vec3 a = tPoint(j);
    if (a.z < 0.5) continue;
    vec3 b = tPoint(j + 1);
    vec2 l = b.xy - a.xy;
    float t = dot(p - a.xy, l) / dot(l, l);
    // a line ends square
    if (t > 1.0 && b.z < 0.5) continue;
    if (t < 0.0 && (j == 0 || tPoint(j - 1).z < 0.5)) continue;
    best = min(best, distance(p, a.xy + l * clamp(t, 0.0, 1.0)));
  }
  return best;
}
uniform vec2 uLee;
uniform vec3 uFrom;
uniform float uRun;
uniform float uStream;
uniform vec4 uThaw[6];
uniform vec4 uWell;
uniform vec2 uWide;
uniform vec3 uLampTo;
// p measured across and along the steady wind
vec2 tLee(vec2 p) { return vec2(dot(p, vec2(uLee.y, -uLee.x)), dot(p, uLee)); }
#ifndef PAINT_U
#define PAINT_U
#ifdef PAINT
#define uPaint 1.0
#else
#define uPaint 0.0
#endif
#endif
// a texture read blurred by b mip levels when painted
#ifdef PAINT
#define tPaint(s, uv, b) texture2D(s, uv, b)
#define tSoft(b) exp2(b)
#else
#define tPaint(s, uv, b) texture2D(s, uv)
#define tSoft(b) 1.0
#endif
// reads that may sit inside a branch: how the ground moves from pixel to pixel is worked out once, before any
vec3 tDx;
vec3 tDy;
#define tLay(s, uv, k) textureGrad(s, uv, tDx.xz * (k), tDy.xz * (k))
#define tLayLee(s, uv, k) textureGrad(s, uv, tLee(tDx.xz) * (k), tLee(tDy.xz) * (k))
#define tFace(s, p, ax, size, b) textureGrad(s, (p).ax / (size), tDx.ax * (tSoft(b) / (size)), tDy.ax * (tSoft(b) / (size)))
${MELTED}
// the deep snow's trench and berm at p, as parts of their full depth and height; none outside the walker's window or where it has melted
vec2 tPackAt(vec2 p) {
  vec2 q = abs(p - uPackO.xy);
  if (uPackO.w <= 0.0 || max(q.x, q.y) > 0.47 * uPackO.z) return vec2(0.0);
  return textureLod(uPack, p / uPackO.z, 0.0).rg * uPackO.w * (1.0 - tMelted(p));
}
#ifdef PAINT
// painted like the clouds: at p metres across a face the banks rolling over it, and how lit each is on its side toward the light to, in three soft tones
vec2 tBanks(vec2 p, vec2 dx, vec2 dy, vec2 to) {
  // the banks lie along the slant of the rock, a good deal longer than they are high
  const mat2 lay = mat2(0.899, 0.438, -0.438, 0.899);
  vec2 k = vec2(1.0 / 420.0, 1.0 / 210.0);
  p = lay * p;
  dx = lay * dx * k;
  dy = lay * dy * k;
  to = lay * to;
  vec2 dab = textureGrad(uBrush, p / vec2(96.0, 52.0), dx * 4.0, dy * 3.0).rg - 0.5;
  vec2 q = (p + vec2(16.0, 7.0) * dab) * k;
  q += vec2(0.2, 0.55) * (textureGrad(uRelief, q * vec2(1.3, 0.45) + 0.31, dx, dy).rg - 0.5);
  float n = 0.62 * textureGrad(uRelief, q, dx, dy).r + 0.38 * textureGrad(uRelief, 2.7 * q + 0.57, 2.7 * dx, 2.7 * dy).g;
  vec2 e = q + vec2(0.03, 0.06) * to;
  float m = 0.62 * textureGrad(uRelief, e, dx, dy).r + 0.38 * textureGrad(uRelief, 2.7 * e + 0.57, 2.7 * dx, 2.7 * dy).g;
  float s = (n - m) * 6.5 + 0.45 - 0.6 * smoothstep(0.52, 0.8, n) + 0.34 * dab.x;
  return vec2(n, 0.45 * smoothstep(0.12, 0.26, s) + 0.55 * smoothstep(0.42, 0.62, s));
}
#endif
${FIRM}
// what feet have done to thin snow on firm ground: swept off below 0, heaped above it
float tSwept(vec2 p) {
  vec2 k = tPackAt(p);
  return 0.9 * smoothstep(0.06, 0.24, k.g) - 1.2 * smoothstep(0.066, 0.118, k.r);
}
// how much of the sun or the big body the lake's ice at p sees past the mountains
float tMirror(vec2 p) {
  vec2 q = (p - uMirrorO.xy) / max(uMirrorO.z, 1.0);
  return uMirrorO.z <= 0.0 || max(abs(q.x), abs(q.y)) > 1.0 ? 1.0 : textureLod(uMirror, (0.5 * q + 0.5) * ${((MIRROR - 1) / MIRROR).toFixed(5)} + ${(0.5 / MIRROR).toFixed(5)}, 0.0).r;
}
// whether p lies on trodden snow: dug or banked up
bool tTrod(vec2 p) {
  vec2 k = tPackAt(p);
  return k.r > 0.015 || k.g > 0.02;
}
// the deep snow's surface at p in metres, over ground so far firm
float tPackH(vec2 p, float firm) {
  vec2 k = tPackAt(p) * vec2(1.0 - firm, 1.0);
  // broken into clods where it has been turned over
  float clod = texture2D(uSnowMap, p * 1.7).g + texture2D(uSnowMap, p * 4.3 + 0.37).b - 1.6;
  return k.g * ${PACK.berm.toFixed(3)} - k.r * ${PACK.deep.toFixed(3)} + 0.09 * clod * min(1.0, 2.0 * k.g + 0.3 * k.r);
}
// wind-carved snow height in metres: sharp ridges a few metres long across the wind, near only, and soft drifts tens of metres wide
float tReliefAt(vec2 p, float near) {
  float ridge = 0.0;
  if (near > 0.0) ridge = 1.0 - abs(2.0 * tLayLee(uRelief, tLee(p) * vec2(1.0 / 7.0, 1.0 / 1.9), vec2(1.0 / 7.0, 1.0 / 1.9)).r - 1.0);
  return near * ${RIDGE_H.toFixed(3)} * ridge * ridge + ${DRIFT_H.toFixed(3)} * texture2D(uRelief, p / 37.0 + 0.41).g;
}`;
// snow and rock colour from the land's own normals; tNW, tMask, tRock_ and the detail normals carry on to the normal and light steps
const FRAG_COLOUR = /* glsl */ `
tDx = dFdx(vWorldT);
tDy = dFdy(vWorldT);
#if defined(T_HOLE) || defined(T_PACK)
// open over the old mine's shaft
{
  vec2 w = vWorldT.xz - uWell.xy;
  if (all(lessThan(abs(vec2(w.x * uWell.z - w.y * uWell.w, w.x * uWell.w + w.y * uWell.z)), uWide))) discard;
}
#endif
#ifdef T_HOLE
// open only where the snow is dug below it
{
  vec2 k = tPackAt(vWorldT.xz);
  if (k.r * ${PACK.deep.toFixed(3)} - k.g * ${PACK.berm.toFixed(3)} > 0.012) discard;
}
#endif
#ifdef T_PACK
if (!tTrod(vWorldT.xz)) discard;
#endif
vec2 tUv = 0.5 + vWorldT.xz * uLandK;
vec4 tMask = texture2D(uMask, tUv);
vec3 tNW = normalize(texture2D(uNorm, tUv).xyz * 2.0 - 1.0);
vec3 tP = vWorldT;
vec3 tBw = pow(abs(tNW), vec3(4.0));
tBw /= tBw.x + tBw.y + tBw.z;
// painted: texture reads bent along slow noise, like brush strokes
vec3 tPq = tP;
#ifdef PAINT
{
  vec2 tSw = texture2D(uRelief, tP.xz / 23.0 + 0.53).rg - 0.5;
  tPq += vec3(tSw.x, 0.6 * (tSw.x + tSw.y), tSw.y) * 2.4;
}
#endif
vec3 tSnowTex = tPaint(uSnowMap, tPq.xz / ${SNOW_TILE.toFixed(2)}, 3.0).rgb;
float tBreak = texture2D(uSnowMap, tP.xz / 17.0 + 0.31).g;
float tDrift = texture2D(uSnowMap, tP.xz / 83.0 + 0.67).b;
float tNear = 1.0 - smoothstep(0.15, 0.6, length(abs(tDx.xz) + abs(tDy.xz)));
float tH0 = tReliefAt(tP.xz, tNear);
vec3 tSnow = vec3(0.86, 0.89, 0.93) * (0.78 + 0.3 * dot(tSnowTex, vec3(0.3333))) * (0.92 + 0.12 * tDrift) * (0.97 + 0.06 * tH0 / ${(RIDGE_H + DRIFT_H).toFixed(3)});
vec4 tWays = texture(uWays, vec3(tUv, 0.0));
// packed snow on the road beds, and the lake's ice bare between blown snow streaked along the wind, with pale cracks
float tRoad = tWays.r * (1.0 - tWays.g);
float tRock_ = (1.0 - smoothstep(0.66, 0.73, tNW.y + 0.1 * (tBreak - 0.5) + 0.06 * dot(tNW.xz, uFrom.xy) * uFrom.z)) * (1.0 - 0.5 * tMask.r) * (1.0 - 0.4 * uFresh) * (1.0 - max(tRoad, tWays.g));
#ifdef PAINT
// the faces of the mountains from some way off: two ways of laying the banks on, run into each other where a face turns
float tFace_ = smoothstep(0.93, 0.82, tNW.y) * smoothstep(18.0, 110.0, distance(tP, cameraPosition));
vec2 tBank = vec2(0.5);
if (tFace_ > 0.0) {
  float tW = smoothstep(0.35, 0.65, tBw.x / (tBw.x + tBw.z + 1e-4));
  vec2 tLit = uLampTo.y * vec2(0.0, 1.0);
  if (tW < 1.0) tBank = tBanks(tP.xy + vec2(0.0, 0.3 * tP.z), tDx.xy, tDy.xy, tLit + vec2(uLampTo.x, 0.0));
  if (tW > 0.0) {
    vec2 tB2 = tBanks(tP.zy + vec2(170.0, 0.3 * tP.x), tDx.zy, tDy.zy, tLit + vec2(uLampTo.z, 0.0));
    tBank = tW < 1.0 ? mix(tBank, tB2, tW) : tB2;
  }
}
#endif
// rock only where it can show: its eight reads are skipped on open snow
vec3 tRock = vec3(0.0);
vec3 tNRock = tNW;
if (tRock_ > 0.0) {
  float tStrata = textureGrad(uRockMap, vec2(tP.y / 23.0, (tP.x + tP.z) / 400.0), vec2(tDx.y / 23.0, (tDx.x + tDx.z) / 400.0), vec2(tDy.y / 23.0, (tDy.x + tDy.z) / 400.0)).g;
  float tBands = textureGrad(uSnowMap, vec2(tP.y / 7.0, (tP.x - tP.z) / 260.0), vec2(tDx.y / 7.0, (tDx.x - tDx.z) / 260.0), vec2(tDy.y / 7.0, (tDy.x - tDy.z) / 260.0)).r;
  // far faces: a rock texture 41 m across on the face's main side, in place of the fine one
  float tFar = smoothstep(0.1, 0.25, length(abs(tDx.xz) + abs(tDy.xz)));
  bool tSide = tBw.x > tBw.z;
  vec2 tBu = (tSide ? tP.zy : tP.xy) / 41.0;
  vec2 tBx = (tSide ? tDx.zy : tDx.xy) / 41.0;
  vec2 tBy = (tSide ? tDy.zy : tDy.xy) / 41.0;
  vec3 tRockTex = vec3(0.0);
  vec3 tNd = vec3(0.0);
  if (tFar < 1.0) {
    tRockTex = tFace(uRockMap, tPq, zy, ${ROCK_TILE.toFixed(1)}, 2.0).rgb * tBw.x + tFace(uRockMap, tPq, xz, ${ROCK_TILE.toFixed(1)}, 2.0).rgb * tBw.y + tFace(uRockMap, tPq, xy, ${ROCK_TILE.toFixed(1)}, 2.0).rgb * tBw.z;
    // a dark texture lifted to painted stone up close
    tRockTex = (vec3(0.1, 0.098, 0.115) + 0.95 * tRockTex) * (0.75 + 0.5 * tStrata);
    vec2 tRx = tFace(uRockNor, tPq, zy, ${ROCK_TILE.toFixed(1)}, 2.0).xy * 2.0 - 1.0;
    vec2 tRy = tFace(uRockNor, tPq, xz, ${ROCK_TILE.toFixed(1)}, 2.0).xy * 2.0 - 1.0;
    vec2 tRz = tFace(uRockNor, tPq, xy, ${ROCK_TILE.toFixed(1)}, 2.0).xy * 2.0 - 1.0;
    tNd = (vec3(0.0, tRx.y, tRx.x) * tBw.x + vec3(tRy.x, 0.0, tRy.y) * tBw.y + vec3(tRz.x, tRz.y, 0.0) * tBw.z) * 0.8 * (1.0 - tFar);
  }
  if (tFar > 0.0) {
    vec3 tBig = textureGrad(uRockMap, tBu, tBx * tSoft(3.0), tBy * tSoft(3.0)).rgb;
    vec2 tBn = textureGrad(uRockNor, tBu, tBx * tSoft(1.0), tBy * tSoft(1.0)).xy * 2.0 - 1.0;
    tRockTex = mix(tRockTex, (tFar < 1.0 ? tRockTex : tBig) * 0.45 + tBig * 0.75, tFar);
    tNd += (tSide ? vec3(0.0, tBn.y, tBn.x) : vec3(tBn.x, tBn.y, 0.0)) * 1.3 * tFar;
  }
  tRock = pow(tRockTex, vec3(1.25)) * vec3(0.9, 0.94, 1.02) * (0.62 + 0.76 * tStrata);
  tNRock = normalize(tNW + tNd);
  tRock_ *= 1.0 - 0.85 * smoothstep(0.6, 0.85, tNRock.y + 0.35 * (tBands - 0.5));
  // painted: snow and rock meet in crisp shapes
#ifdef PAINT
  tRock_ = smoothstep(0.48, 0.62, tRock_ - 0.62 * tFace_ * smoothstep(60.0, 320.0, distance(tP, cameraPosition)) * smoothstep(0.55, 0.62, tBank.x));
  tRock = mix(tRock, mix(tRock * vec3(0.42, 0.5, 0.62), tRock * 1.7 + vec3(0.05, 0.06, 0.06), tBank.y), tFace_);
#endif
}
#ifdef PAINT
tSnow *= mix(vec3(1.0), mix(vec3(0.6, 0.7, 0.82), vec3(1.08), tBank.y), 0.8 * tFace_);
#endif
// the roads: wheel tracks and wind-swept patches show first as the snow thins, the crown and the edges last; the main ones paved, the trails frozen earth
float tTar = 0.0;
if (tWays.a > 0.004 && tRoad > 0.02) {
  float tX = (tWays.a * 255.0 - 128.0) / 127.0 * 13.0;
  float tW1 = tLay(uRelief, tP.xz / 31.0 + 0.7, 1.0 / 31.0).r;
  float tW2 = tLay(uRelief, tP.xz / 5.3 + 0.2, 1.0 / 5.3).g;
  float tTrk = exp(-pow((abs(tX + 0.5 * (tW1 - 0.5)) - 1.15) / 0.42, 2.0));
  float tW3 = tLay(uRelief, tP.xz / 13.0 + 0.33, 1.0 / 13.0).r;
  float tPaved = smoothstep(0.25, 0.6, tWays.b);
  vec2 tCross = tZebra(tP.xz);
  float tLies = ${ROAD.lies} + ${ROAD.trail} * (1.0 - tPaved) + 0.4 * tW1 + 0.5 * (tW3 - 0.5) + 0.3 * (tW2 - 0.5) - ${ROAD.track} * tTrk + 0.5 * smoothstep(3.0, 4.8, abs(tX)) + tSwept(tP.xz) - 0.22 * tCross.y;
  tTar = smoothstep(0.07, -0.02, tLies - 0.92 * (1.0 - smoothstep(0.0, 0.93, uFresh)) + 0.12) * smoothstep(0.35, 0.7, tRoad);
  if (tTar > 0.0) {
    float tGrit = tLay(uSnowMap, tP.xz * 3.7, 3.7).r;
    float tAge = tLay(uRelief, tP.xz / 11.0, 1.0 / 11.0).g;
    float tFine = tLay(uSnowMap, tP.xz * 1.1 + 0.4, 1.1).g;
    vec3 tRoadCol = vec3(0.05, 0.054, 0.06) * (0.1 + 1.8 * tGrit) * (0.55 + 0.9 * tAge) * (0.6 + 0.8 * tFine) * (1.0 + 0.35 * tTrk);
    // old repairs in darker tar
    tRoadCol *= mix(1.0, 0.55, smoothstep(0.6, 0.63, tLay(uRelief, tP.xz / vec2(17.0, 21.0) + 0.5, 1.0 / vec2(17.0, 21.0)).r));
    // cracks filled with old snow, and what is left of the paint
    vec2 tCk = tP.xz + 0.35 * (tLay(uSnowMap, tP.xz / 1.7, 1.0 / 1.7).rg - 0.5);
    float tCrackN = min(abs(tLay(uRelief, tCk / 4.1, 1.0 / 4.1).r - 0.5), abs(tLay(uRelief, tCk / 3.3 + 0.6, 1.0 / 3.3).g - 0.5));
    float tSplit = smoothstep(0.011, 0.002, tCrackN) * smoothstep(0.42, 0.6, tLay(uRelief, tP.xz / 23.0 + 0.2, 1.0 / 23.0).g);
    tRoadCol = mix(tRoadCol, mix(vec3(0.012), vec3(0.2, 0.225, 0.25), smoothstep(0.4, 0.75, uFresh + 0.6 * tFine)), 0.75 * tSplit);
    float tPaintK = smoothstep(0.2, 0.5, 0.5 * tFine + 0.75 * tLay(uRelief, tP.xz / 2.7, 1.0 / 2.7).r - 0.24);
    float tM = tMiddle(tP.xz);
    float tMid = smoothstep(0.1, 0.08, tM);
    // the edge lines stop short of a fork
    float tSide = smoothstep(0.08, 0.05, abs(tM - 3.55)) * smoothstep(0.85, 0.95, tWays.b);
    // rust from the pipes that wash the snow off, down the middle and out to both sides in tongues
    tRoadCol = mix(tRoadCol, vec3(0.115, 0.066, 0.04) * (0.4 + 1.1 * tGrit), 0.62 * exp(-pow(tM / (0.5 + 1.9 * smoothstep(0.35, 0.7, tFine * 0.4 + tW2 * 0.6)), 2.0)) * smoothstep(0.2, 0.6, tW3 + 0.3 * tAge));
    // frozen earth, stony, darker down its ruts, trodden snow and frost caught in its grain
    // read twice, the second time turned and at another size, one giving way to the other in ragged patches, so that no pattern comes back
    vec2 tQ = mat2(0.788, 0.616, -0.616, 0.788) * tP.xz + 3.1 * (vec2(tW1, tW3) - 0.5);
    float tWide = tLay(uRelief, tQ / 47.0 + 0.21, 1.0 / 47.0).g;
    float tSwap = smoothstep(0.42, 0.58, tLay(uRelief, tQ / 8.3 + 0.13, 1.0 / 8.3).r + 0.3 * (tW2 - 0.5));
    float tClod = mix(tLay(uSnowMap, tP.xz * 0.43 + 0.7, 0.43).r, tLay(uSnowMap, tQ * 0.29 + 0.11, 0.29).r, tSwap);
    float tStone = mix(tLay(uRelief, tP.xz * 0.31 + 0.3, 0.31).r, tLay(uRelief, tQ * 0.21 + 0.6, 0.21).r, tSwap);
    float tPebble = mix(tLay(uRelief, tP.xz * 1.9 + 0.3, 1.9).r, tLay(uRelief, tQ * 1.37 + 0.5, 1.37).r, tSwap);
    tStone = mix(tPebble, tStone, 0.3 + 0.7 * smoothstep(5.0, 13.0, distance(cameraPosition, vWorldT)));
    // wheels have pressed the ruts smooth and dark; stones and dead grass gather along the crown and the edges
    float tCrown = exp(-pow((tX + 0.7 * (tW1 - 0.5)) / 0.5, 2.0)) + smoothstep(1.9, 2.7, abs(tX));
    tClod = mix(tClod, 0.5, 0.65 * tTrk);
    vec3 tEarth = mix(vec3(0.2, 0.165, 0.135), vec3(0.36, 0.275, 0.185), smoothstep(0.3, 0.7, tWide + 0.5 * (tW3 - 0.5)));
    tEarth *= (0.3 + 1.0 * tGrit) * (0.55 + 0.75 * tAge) * (0.45 + 1.1 * tClod) * (1.0 - 0.42 * tTrk) * (0.72 + 0.56 * tW1);
    tEarth *= mix(0.62, 1.35, smoothstep(0.44, 0.58, tStone + 0.05 * tCrown - 0.07 * tTrk));
    tEarth = mix(tEarth, vec3(0.3, 0.26, 0.15) * (0.4 + 0.9 * tGrit), 0.6 * tCrown * smoothstep(0.5, 0.64, 0.6 * tPebble + 0.4 * tW2) * smoothstep(0.35, 0.6, tW3));
    float tFrost = 0.4 * tFine + 0.35 * tClod + 0.25 * mix(tLay(uRelief, tP.xz / 1.3, 1.0 / 1.3).g, tLay(uRelief, tQ / 1.9, 1.0 / 1.9).g, tSwap) + 0.1 * (tGrit - 0.5) + 0.16 * (1.0 - tTar) + 0.16 * (tWide - 0.5) + 0.05 * tCrown - 0.05 * tTrk;
    tEarth = mix(tEarth, vec3(0.45, 0.5, 0.53), 0.8 * smoothstep(0.5, 0.58, tFrost));
    // here and there a rut has frozen over, white where the ice lifted off its water
    float tPool = tTrk * smoothstep(0.5, 0.75, tTrk) * smoothstep(0.57, 0.66, tLay(uRelief, tQ / 14.7 + 0.4, 1.0 / 14.7).g + 0.14 * (tW2 - 0.5));
    tEarth = mix(tEarth, mix(vec3(0.1, 0.125, 0.14), vec3(0.42, 0.47, 0.5), smoothstep(0.45, 0.62, tStone + 0.35 * (1.0 - tPool))), tPool);
    tRoadCol = mix(tEarth, tRoadCol, tPaved);
    tRoadCol = mix(tRoadCol, vec3(0.52, 0.27, 0.05), 0.85 * tMid * (1.0 - tCross.y) * tPaintK);
    tRoadCol = mix(tRoadCol, vec3(0.56, 0.57, 0.56), 0.9 * tCross.x * (0.35 + 0.65 * tPaintK));
    tRoadCol = mix(tRoadCol, vec3(0.5, 0.51, 0.51), 0.8 * tSide * tPaintK * (1.0 - tCross.y));
    // slush where the snow has only just gone
    tRoadCol = mix(vec3(0.13, 0.15, 0.17), tRoadCol, smoothstep(0.25, 1.0, tTar));
    tSnow = mix(tSnow, tRoadCol, tTar);
  }
}
// ice only on the lake
float tBare_ = 0.0;
vec3 tIce = vec3(0.0);
if (tWays.g > 0.0) {
  float tPatch = smoothstep(0.62, 0.735, 0.03 * (tLay(uSnowMap, tP.xz / 1.9, 1.0 / 1.9).g - 0.5) + 0.22 * uFresh + 0.45 * tLay(uRelief, tP.xz / 29.0 + 0.17, 1.0 / 29.0).g + 0.55 * tLayLee(uRelief, tLee(tP.xz) * vec2(1.0 / 6.0, 1.0 / 70.0), vec2(1.0 / 6.0, 1.0 / 70.0)).r);
  tBare_ = tWays.g * (1.0 - tPatch);
  // a crack a few centimetres wide wherever the noise crosses its middle, by how steeply it does
  mat2 tTurn = mat2(0.6, 0.8, -0.8, 0.6);
  vec2 tVk = vec2(1.0 / 41.0, 1.0 / 13.0);
  vec2 tCx = tTurn * tDx.xz * tVk;
  vec2 tCy = tTurn * tDy.xz * tVk;
  vec2 tCq = tTurn * tP.xz * tVk + 0.6;
  float tC0 = textureGrad(uRelief, tCq, tCx, tCy).r;
  float tCs = max(length(vec2(textureGrad(uRelief, tCq + vec2(0.4 / 41.0, 0.0), tCx, tCy).r - tC0, textureGrad(uRelief, tCq + vec2(0.0, 0.4 / 13.0), tCx, tCy).r - tC0)) / 0.4, 0.012);
  float tCrack = smoothstep(0.075, 0.02, abs(tC0 - 0.5) / tCs);
  // dark blue depths, clearer in places; what hangs in them shifts as you move
  vec3 tEye = normalize(cameraPosition - vWorldT);
  vec2 tIn = -tEye.xz / (abs(tEye.y) + 0.45);
  float tDeep = tLay(uSnowMap, (tP.xz + 0.5 * tIn) / 9.0, 1.0 / 9.0).b;
  float tClear = tLay(uRelief, (tP.xz + 0.9 * tIn) / 53.0 + 0.27, 1.0 / 53.0).g;
  tIce = mix(vec3(0.0015, 0.007, 0.024), vec3(0.006, 0.045, 0.115), clamp(0.35 * tDeep + 1.5 * (tClear - 0.36), 0.0, 1.0));
  // plates of ice: cracks between cells, each with a pale veil hanging down into the ice beside it
  vec2 tCell = tP.xz / 7.5 + 0.55 * (tLay(uRelief, tP.xz / 19.0, 1.0 / 19.0).rg - 0.5);
  vec2 tCi = floor(tCell);
  float tF1 = 9.0;
  float tF2 = 9.0;
  for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      vec2 tN = vec2(float(i), float(j));
      vec2 tO = fract(sin(vec2(dot(tCi + tN, vec2(127.1, 311.7)), dot(tCi + tN, vec2(269.5, 183.3)))) * 43758.5453);
      float tD = length(tN + tO - fract(tCell));
      tF2 = tD < tF1 ? tF1 : min(tF2, tD);
      tF1 = min(tF1, tD);
    }
  float tGap = tF2 - tF1;
  float tLine = max(smoothstep(0.008, 0.001, tGap), 0.8 * tCrack);
  // the cracks go down: fainter and bluer the deeper they are seen
  for (int i = 1; i <= 3; i++) {
    float tDown = 0.16 * float(i);
    vec2 tQ = tP.xz + tIn * tDown;
    float tVein = abs(textureGrad(uRelief, tTurn * tQ * tVk + 0.6, tCx, tCy).r - 0.5);
    tVein = min(tVein, abs(tLay(uRelief, tQ / vec2(17.0, 23.0) + 0.13, 1.0 / vec2(17.0, 23.0)).g - 0.5));
    tIce += vec3(0.02, 0.085, 0.16) * smoothstep(0.02, 0.0, tVein) / float(i);
  }
  tIce = mix(tIce, vec3(0.045, 0.17, 0.3), 0.4 * smoothstep(0.16, 0.0, tGap) * tDeep);
  tIce = mix(tIce, vec3(0.42, 0.6, 0.72), 0.75 * tLine);
  // bubbles frozen in strings at three depths
  for (int i = 0; i < 3; i++) {
    vec2 tQ = (tP.xz + tIn * (0.1 + 0.2 * float(i))) * 3.4 + float(i) * 7.3;
    vec2 tB = floor(tQ);
    vec2 tR = fract(sin(vec2(dot(tB, vec2(127.1, 311.7)), dot(tB, vec2(269.5, 183.3)))) * 43758.5453);
    float tSize = 0.05 + 0.13 * tR.x * tR.y;
    float tD = length(fract(tQ) - 0.25 - 0.5 * tR);
    float tSome = smoothstep(0.52, 0.66, tLay(uRelief, tP.xz / 13.0 + 0.41, 1.0 / 13.0).r);
    tIce += vec3(0.1, 0.2, 0.29) * smoothstep(tSize, tSize * 0.6, tD) * (0.35 + 0.65 * smoothstep(tSize * 0.35, tSize, tD)) * tSome / (1.0 + float(i));
  }
}
diffuseColor.rgb = mix(tSnow, tRock, tRock_) * mix(1.0, 0.93, tRoad * (1.0 - uFresh));
diffuseColor.rgb = mix(diffuseColor.rgb, tIce, tBare_);
// round a fire the snow has gone: wet black earth, then a rim of ice
float tWarm = 0.0;
for (int i = 0; i < 6; i++) if (uThaw[i].w > 0.0) tWarm = max(tWarm, 1.0 - distance(tP.xz, uThaw[i].xy) / (uThaw[i].z * (0.35 + 0.65 * uThaw[i].w)));
if (tWarm > 0.0) {
  float tGr = tLay(uSnowMap, tP.xz * 2.3, 2.3).r;
  float tLu = tLay(uRelief, tP.xz / 2.6 + 0.3, 1.0 / 2.6).r;
  float tMelt = tWarm + 0.55 * (tLu - 0.5) + 0.12 * (tGr - 0.75);
  float tOpen = smoothstep(0.03, 0.09, tMelt);
  vec3 tMud = vec3(0.052, 0.046, 0.042) * (0.25 + 1.3 * tGr) * mix(1.0, 0.45, smoothstep(0.5, 0.6, tLu));
  vec3 tGlaze = vec3(0.13, 0.2, 0.235) * (0.6 + 0.6 * tGr);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(tGlaze, tMud, smoothstep(0.12, 0.26, tMelt)), tOpen);
  tBare_ = max(tBare_, tOpen * (0.62 - 0.35 * smoothstep(0.12, 0.3, tMelt) * smoothstep(0.62, 0.5, tLu)));
}
// loose snow smoking over the ground: torn, curling veils of powder that swell with the gusts and never line up
if (uStream > 0.0) {
  vec2 tGo = tLee(tP.xz);
  vec2 tCurl = textureLod(uRelief, vec2(tGo.x, tGo.y - 0.5 * uRun) / 52.0, 0.0).rg - 0.5;
  vec2 tEddy = textureLod(uRelief, vec2(tGo.x, tGo.y - 0.8 * uRun) / 17.0 + tCurl, 0.0).rg - 0.5;
  vec2 tAt = tGo + 11.0 * tCurl + 3.2 * tEddy;
  float tVeil = 0.6 * tLayLee(uRelief, vec2(tAt.x, 0.55 * (tAt.y - uRun)) / 11.0, 1.0 / 11.0).r + 0.4 * tLayLee(uRelief, vec2(tAt.x + 3.0, 0.6 * (tAt.y - 1.35 * uRun)) / 5.1, 1.0 / 5.1).g;
  float tSwell = smoothstep(0.36, 0.62, textureLod(uRelief, (vec2(tGo.x, tGo.y - 0.9 * uRun) + 9.0) / 97.0, 0.0).g + 0.3 * tEddy.x);
  float tBlow = smoothstep(0.42, 0.74, tVeil) * tSwell * uStream * (1.0 - 0.8 * tRock_);
  tBlow *= 0.7 + 0.5 * tLayLee(uRelief, vec2(tGo.x, tGo.y - 1.5 * uRun) / 0.9, 1.0 / 0.9).r;
  diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.1 * uStream * tSwell), vec3(1.05, 1.1, 1.16), min(0.75, 0.8 * tBlow));
  tBare_ *= 1.0 - 0.9 * min(1.0, tBlow);
}
float tDug = 0.0;
#ifdef T_PACK
float tFm = tFirm(tP.xz);
vec2 tMv = tPackAt(tP.xz);
tDug = min(1.0, tMv.r) * (1.0 - tFm);
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.81, 0.92), tDug) * (1.0 + 0.07 * min(1.0, tMv.g));
#endif`;
// the land's normal, roughened by the snow or rock normal maps and the wind-carved relief
const FRAG_NORMAL = /* glsl */ `
{
  vec2 sN = tPaint(uSnowNor, tPq.xz / ${SNOW_TILE.toFixed(2)}, 3.0).xy * 2.0 - 1.0;
  vec2 tG = vec2(tReliefAt(tP.xz + vec2(0.2, 0.0), tNear) - tH0, tReliefAt(tP.xz + vec2(0.0, 0.2), tNear) - tH0) / 0.2;
  tG *= 1.0 - max(0.85 * tRoad, max(tBare_, tTar));
  tG *= 1.0 - 0.5 * uFresh;
#ifdef T_PACK
  float tE = uPackO.z / ${PACK.n.toFixed(1)};
  float tS0 = tPackH(tP.xz, tFm);
  tG += vec2(tPackH(tP.xz + vec2(tE, 0.0), tFm) - tS0, tPackH(tP.xz + vec2(0.0, tE), tFm) - tS0) / tE;
#endif
  vec3 nSnow = normalize(tNW + vec3(sN.x, 0.0, -sN.y) * 0.35 * (1.0 - max(tBare_, 0.8 * tTar)) - vec3(tG.x, 0.0, tG.y));
  normal = normalize((viewMatrix * vec4(normalize(mix(nSnow, tNRock, tRock_)), 0.0)).xyz);
}`;
// three's lights with the sun alone dimmed by an expression, lamps left as they are
export const sunBy = (THREE, by) => `${THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `$& directLight.color *= ${by};`)}
#if defined( RE_IndirectDiffuse )
  irradiance *= mix(vec3(0.75, 0.8, 0.86), vec3(1.0), ${by});
#endif
`;
// the sun or the big body as the mountains let it through; its shine is kept apart from the lamps', so the lake can lose it
const LIT_BY = (lights) => `float tGets = tMirror(vWorldT.xz);
float tSun = mix(1.0, tMask.a, uBaked) * mix(1.0, tGets, tBare_);
vec3 tLampShine = vec3(0.0);
${lights.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', 'tLampShine = reflectedLight.directSpecular;\n$&')}`;
// sky light less in hollows
const FRAG_LIGHT = /* glsl */ `
{
  reflectedLight.directSpecular = mix(tLampShine, reflectedLight.directSpecular, tGets);
  float tSky = 0.35 + 0.65 * tMask.g;
  tSky *= 1.0 - 0.35 * tDug;
  reflectedLight.indirectDiffuse *= tSky;
  reflectedLight.indirectSpecular *= tSky * mix(vec3(1.0), vec3(0.16, 0.42, 0.85), tBare_);
}`;

// one sample's normal, into out
function normalInto(land, i, j, out) {
  const { res, size, heights } = land;
  const h = (a, b) => heights[Math.min(res - 1, Math.max(0, b)) * res + Math.min(res - 1, Math.max(0, a))];
  const nx = h(i - 1, j) - h(i + 1, j);
  const nz = h(i, j - 1) - h(i, j + 1);
  const ny = (2 * size) / (res - 1);
  const l = Math.hypot(nx, ny, nz);
  out[0] = nx / l;
  out[1] = ny / l;
  out[2] = nz / l;
  return out;
}
// the paved roads' middles as they are painted: the longest first, each later one from where it is clear of those before
export function roadLines(land) {
  const roads = waysOf(land).filter((r) => paves(r)).sort((a, b) => b.points.length - a.points.length);
  const lines = [];
  const clear = ([x, z], d) => lines.every((q) => q.every((p) => Math.hypot(p[0] - x, p[1] - z) > d));
  for (const { points } of roads) {
    const own = [];
    for (const p of points) {
      if (clear(p, 6)) (own.at(-1)?.length && own.at(-1).at(-1) === points[points.indexOf(p) - 1] ? own.at(-1) : (own.push([]), own.at(-1))).push(p);
    }
    lines.push(...own.filter((q) => q.length > 2));
  }
  return lines;
}
// for the shader: the points of all lines in a row (x, z, whether the next belongs to it), and for each sample near a road which stretch it is nearest to
export function lineData(land) {
  const { res, size } = land;
  const cell = size / (res - 1);
  const pts = roadLines(land).flatMap((q) => q.map(([x, z], i) => [x, z, i < q.length - 1 ? 1 : 0, 0]));
  const at = new Uint8Array(res * res * 2);
  const near = new Float32Array(res * res).fill(12);
  pts.forEach(([ax, az, on], i) => {
    if (!on) return;
    const [bx, bz] = pts[i + 1];
    const l = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
    const lo = (v) => Math.max(0, Math.floor((v + size / 2 - 12) / cell));
    const hi = (v) => Math.min(res - 1, Math.ceil((v + size / 2 + 12) / cell));
    for (let j = lo(Math.min(az, bz)); j <= hi(Math.max(az, bz)); j++)
      for (let k = lo(Math.min(ax, bx)); k <= hi(Math.max(ax, bx)); k++) {
        const [x, z] = [-size / 2 + k * cell - ax, -size / 2 + j * cell - az];
        const t = Math.min(1, Math.max(0, (x * (bx - ax) + z * (bz - az)) / l));
        const d = Math.hypot(x - t * (bx - ax), z - t * (bz - az));
        const n = j * res + k;
        if (d >= near[n]) continue;
        near[n] = d;
        [at[n * 2], at[n * 2 + 1]] = [(i + 1) >> 8, (i + 1) & 255];
      }
  });
  return { points: Float32Array.from(pts.flat()), at };
}
// the ways, the nearest line of each sample and the lines' points in one, a sheet each; a point takes two texels, 24 bits for x and for z
export function wayLayers(ways, { points, at }, res, size) {
  const sheet = res * res * 4;
  const out = new Uint8Array(sheet * 3);
  out.set(ways);
  for (let i = 0; i < res * res; i++) (out[sheet + i * 4] = at[i * 2]), (out[sheet + i * 4 + 1] = at[i * 2 + 1]);
  for (let i = 0; i < points.length / 4; i++)
    for (const q of [0, 1]) {
      const v = Math.round((points[i * 4 + q] / size + 0.5) * 16777215);
      const k = sheet * 2 + (i * 2 + q) * 4;
      out[k] = v >> 16;
      out[k + 1] = (v >> 8) & 255;
      out[k + 2] = v & 255;
      out[k + 3] = q === 0 && points[i * 4 + 2] ? 255 : 0;
    }
  return out;
}
// the terrain's textures as plain bytes: its normals, its ways (road beds in red, the lake's ice in green), one texel per sample, and three tiling noises
export function terrainData(land) {
  const { res, size } = land;
  const cell = size / (res - 1);
  const normals = new Uint8Array(res * res * 4);
  const n3 = [0, 0, 0];
  for (let j = 0; j < res; j++)
    for (let i = 0; i < res; i++) {
      normalInto(land, i, j, n3);
      const k = (j * res + i) * 4;
      for (let q = 0; q < 3; q++) normals[k + q] = Math.round(127.5 + 127.5 * n3[q]);
      normals[k + 3] = 255;
    }
  const ways = new Uint8Array(res * res * 4);
  const lake = land.lake;
  if (lake)
    for (let j = 0; j < res; j++)
      for (let i = 0; i < res; i++) {
        const d = Math.hypot(-size / 2 + i * cell - lake.x, -size / 2 + j * cell - lake.z);
        ways[(j * res + i) * 4 + 1] = Math.round(255 * Math.min(1, Math.max(0, (lake.r + 1 - d) / 3)));
      }
  for (const road of waysOf(land))
    for (const [x, z] of road.points)
      for (let j = Math.floor((z + size / 2 - 7) / cell); j <= Math.ceil((z + size / 2 + 7) / cell); j++)
        for (let i = Math.floor((x + size / 2 - 7) / cell); i <= Math.ceil((x + size / 2 + 7) / cell); i++) {
          if (i < 0 || j < 0 || i >= res || j >= res) continue;
          const v = Math.round(255 * Math.min(1, Math.max(0, (6.5 - Math.hypot(-size / 2 + i * cell - x, -size / 2 + j * cell - z)) / 3)));
          const k = (j * res + i) * 4;
          if (v > ways[k]) ways[k] = v;
        }
  // the paved ones in blue
  for (const road of waysOf(land).filter((r) => paves(r)))
    for (const [x, z] of road.points)
      for (let j = Math.max(0, Math.floor((z + size / 2 - 7) / cell)); j <= Math.min(res - 1, Math.ceil((z + size / 2 + 7) / cell)); j++)
        for (let i = Math.max(0, Math.floor((x + size / 2 - 7) / cell)); i <= Math.min(res - 1, Math.ceil((x + size / 2 + 7) / cell)); i++) {
          const k = (j * res + i) * 4 + 2;
          ways[k] = Math.max(ways[k], Math.round(255 * Math.min(1, Math.max(0, (6.5 - Math.hypot(-size / 2 + i * cell - x, -size / 2 + j * cell - z)) / 3))));
        }
  // how far across the nearest road each sample lies, 1..255 for 13 m either side; 0 off it
  const near = new Float32Array(res * res).fill(1e9);
  for (const { points: main } of waysOf(land)) for (let q = 1; q < main.length; q++) {
    const [[ax, az], [bx, bz]] = [main[q - 1], main[q]];
    const l = Math.hypot(bx - ax, bz - az) || 1;
    const [dx, dz] = [(bx - ax) / l, (bz - az) / l];
    for (let j = Math.floor((Math.min(az, bz) + size / 2 - 13) / cell); j <= Math.ceil((Math.max(az, bz) + size / 2 + 13) / cell); j++)
      for (let i = Math.floor((Math.min(ax, bx) + size / 2 - 13) / cell); i <= Math.ceil((Math.max(ax, bx) + size / 2 + 13) / cell); i++) {
        if (i < 0 || j < 0 || i >= res || j >= res) continue;
        const [px, pz] = [-size / 2 + i * cell - ax, -size / 2 + j * cell - az];
        const t = Math.min(l, Math.max(0, px * dx + pz * dz));
        const d = Math.hypot(px - t * dx, pz - t * dz);
        const k = j * res + i;
        if (d > 13 || d >= near[k]) continue;
        near[k] = d;
        ways[k * 4 + 3] = Math.round(128 + (127 * Math.sign(pz * dx - px * dz) * d) / 13);
      }
  }
  // no paint where two of them part
  const paved = waysOf(land).filter((r) => paves(r)).map((r) => r.points);
  for (let k = 0; k < res * res; k++) {
    if (ways[k * 4 + 2] < 170) continue;
    const [x, z] = [-size / 2 + (k % res) * cell, -size / 2 + Math.floor(k / res) * cell];
    const at = paved.map((pts) => pts.reduce((m, p) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(m[0] - x, m[1] - z) ? p : m))).filter((p) => Math.hypot(p[0] - x, p[1] - z) < 11);
    if (at.some((p) => Math.hypot(p[0] - at[0][0], p[1] - at[0][1]) > 0.7)) ways[k * 4 + 2] = 165;
  }
  return {
    normals,
    ways,
    lines: lineData(land),
    snow: noiseData(128, 11, [[0.78, 0.22], [0.8, 0.2], [0.84, 0.16]]),
    rock: noiseData(128, 29, [[0.1, 0.28], [0.09, 0.26], [0.08, 0.22]]),
    relief: noiseData(256, 41, [[0, 1.07], [0, 1.07], [0, 1.07]]),
  };
}

// what a shaft of the mine opens in the ground, the lake house's by its whole cellar: its middle, the cosine and sine of the way it is turned, and half its size
function wellAt(shaft) {
  const s = SITES.find((q) => q.id === shaft.site);
  const { x0, x1, z1 } = CELLAR;
  const z0 = SHAFT.z - SHAFT.w / 2;
  const [x, z, w, d] = shaft.site === CELLAR.site ? [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 + 0.1, z1 - z0 + 0.1] : [shaft.x, shaft.z, shaft.w, shaft.w];
  return { well: [...siteToWorld(s, x, z), Math.cos(s.yaw), Math.sin(s.yaw)], wide: [w / 2, d / 2] };
}

// The terrain: call update(pos) as the player moves; fogged wraps its material in the town's fog; upgrade(kit) swaps in the real snow and rock
export function createTerrain(THREE, land, { fogged = null, kit = null, ready = null } = {}) {
  const bytes = ready ?? terrainData(land);
  const { res, size, heights } = land;
  const cell = size / (res - 1);
  const per = (res - 1) / CHUNK;
  const owned = [];
  const keep = (x) => (owned.push(x), x);
  const tex = (data, n, colour) => {
    const t = keep(new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    if (colour) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const h = (i, j) => heights[Math.min(res - 1, Math.max(0, j)) * res + Math.min(res - 1, Math.max(0, i))];

  // the land's normals and masks as textures, one texel per sample
  const nAt = (i, j, out) => normalInto(land, i, j, out);
  const n3 = [0, 0, 0];
  const normTex = tex(bytes.normals, res, false);
  const maskTex = tex(land.maskBytes, res, false);
  normTex.wrapS = normTex.wrapT = maskTex.wrapS = maskTex.wrapT = THREE.ClampToEdgeWrapping;
  const heightTexture = keep(new THREE.DataTexture(heights, res, res, THREE.RedFormat, THREE.FloatType));
  heightTexture.needsUpdate = true;
  const flat = tex(new Uint8Array(4 * 4 * 4).map((_, i) => [128, 128, 255, 255][i % 4]), 4, false);
  const snowNoise = tex(bytes.snow, 128, true);
  const rockNoise = tex(bytes.rock, 128, true);
  const relief = tex(bytes.relief, 256, false);
  // the ways, which painted stretch is nearest, and the stretches' points, as three sheets of one texture: the graphics card allows sixteen
  const waysTex = keep(new THREE.DataArrayTexture(wayLayers(bytes.ways, bytes.lines, res, size), res, res, 3));
  waysTex.format = THREE.RGBAFormat;
  waysTex.magFilter = THREE.LinearFilter;
  waysTex.minFilter = THREE.LinearMipmapLinearFilter;
  waysTex.generateMipmaps = true;
  waysTex.needsUpdate = true;

  const mirror = land.lake ? createMirror(land) : null;
  const mirrorTex = new THREE.DataTexture(mirror?.data ?? new Uint8Array([255]), mirror ? MIRROR : 1, mirror ? MIRROR : 1, THREE.RedFormat);
  mirrorTex.magFilter = mirrorTex.minFilter = THREE.LinearFilter;
  mirrorTex.needsUpdate = true;
  owned.push(mirrorTex);

  const U = {
    uNorm: { value: normTex },
    uMask: { value: maskTex },
    uLandK: { value: (res - 1) / (size * res) },
    uSnowMap: { value: snowNoise },
    uSnowNor: { value: flat },
    uRockMap: { value: rockNoise },
    uRockNor: { value: flat },
    uFresh: { value: 0 },
    uLee: { value: new THREE.Vector2(-0.6, 0.8) },
    uFrom: { value: new THREE.Vector3() },
    uRun: { value: 0 },
    uStream: { value: 0 },
    uBaked: { value: 1 },
    uMirror: { value: mirrorTex },
    uMirrorO: { value: new THREE.Vector3(...(mirror?.at ?? [0, 0, 0])) },
    uRelief: { value: relief },
    uWays: { value: waysTex },
    uLineN: { value: bytes.lines.points.length / 4 },
    uPools: { value: null },
    uPoolsO: { value: new THREE.Vector3(0, 0, 1e-3) },
    uPack: { value: flat },
    uPackO: { value: new THREE.Vector4(0, 0, 1, 0) },
    uWell: { value: new THREE.Vector4(...wellAt(SHAFT).well) },
    uWide: { value: new THREE.Vector2(...wellAt(SHAFT).wide) },
    uLampTo: { value: new THREE.Vector3(0.5, 0.6, 0.6) },
    uThaw: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uHeight: { value: heightTexture },
    uLandSize: { value: size },
    uLandRes: { value: res },
  };
  // the terrain's material; T_HOLE opens the chunks where the deep snow is dug, T_PACK draws the deep snow's own surface
  const makeMaterial = (variant = '') => {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, polygonOffset: variant === 'T_PACK', polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    const def = variant ? `#define ${variant}\n` : '';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = def + s.vertexShader.replace('#include <common>', `#include <common>${VERT_HEAD}`).replace('#include <begin_vertex>', `#include <begin_vertex>${VERT_BODY}`);
      s.fragmentShader = def + s.fragmentShader
        .replace('#include <common>', `#include <common>${FRAG_HEAD}`)
        .replace('#include <map_fragment>', FRAG_COLOUR)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.8, 0.93, tRock_), 0.09, tBare_);')
        .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
        .replace('#include <lights_fragment_begin>', LIT_BY(sunBy(THREE, 'tSun')))
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${FRAG_LIGHT}`);
      if (fogged) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPools;\nuniform vec3 uPoolsO;').replace('#include <colorspace_fragment>', `#include <colorspace_fragment>${POOLED()}`);
    };
    m.customProgramCacheKey = () => `terrain${variant}`;
    return fogged ? fogged(m, `terrain${variant}`) : m;
  };
  const material = makeMaterial();
  let hole = null;
  let pack = null;

  // one chunk's mesh at a level: its samples every 2^level, the triangles split as land.height splits them, and skirts hiding the seams
  function build(ci, cj, level) {
    const step = 1 << level;
    const n = CHUNK / step + 1;
    const i0 = ci * CHUNK;
    const j0 = cj * CHUNK;
    const count = n * n + 4 * n;
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const put = (v, i, j, drop) => {
      pos[v * 3] = -size / 2 + i * cell;
      pos[v * 3 + 1] = h(i, j) - drop;
      pos[v * 3 + 2] = -size / 2 + j * cell;
      nAt(i, j, n3);
      nor.set(n3, v * 3);
    };
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) put(b * n + a, i0 + a * step, j0 + b * step, 0);
    const edges = [
      (t) => [t, 0],
      (t) => [n - 1, t],
      (t) => [n - 1 - t, n - 1],
      (t) => [0, n - 1 - t],
    ];
    edges.forEach((e, k) => {
      for (let t = 0; t < n; t++) {
        const [a, b] = e(t);
        put(n * n + k * n + t, i0 + a * step, j0 + b * step, SKIRT);
      }
    });
    const idx = [];
    for (let b = 0; b < n - 1; b++)
      for (let a = 0; a < n - 1; a++) {
        const va = b * n + a;
        const vb = (b + 1) * n + a;
        const vc = (b + 1) * n + a + 1;
        const vd = b * n + a + 1;
        idx.push(va, vb, vd, vb, vc, vd);
      }
    edges.forEach((e, k) => {
      for (let t = 0; t < n - 1; t++) {
        const [a0, b0] = e(t);
        const [a1, b1] = e(t + 1);
        const top0 = b0 * n + a0;
        const top1 = b1 * n + a1;
        const low0 = n * n + k * n + t;
        const low1 = low0 + 1;
        idx.push(top0, low0, top1, top1, low0, low1, top0, top1, low0, top1, low1, low0);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }

  const group = new THREE.Group();
  const chunks = [];
  for (let cj = 0; cj < per; cj++)
    for (let ci = 0; ci < per; ci++) {
      const mesh = new THREE.Mesh(build(ci, cj, LEVELS.length), material);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = 0.5;
      group.add(mesh);
      chunks.push({ ci, cj, level: LEVELS.length, mesh, seen: true, x0: -size / 2 + ci * CHUNK * cell, z0: -size / 2 + cj * CHUNK * cell });
    }
  const span = CHUNK * cell;
  // two by two pieces that are all some way off are drawn as one
  const fours = [];
  for (const c of chunks) if (!(c.ci % 2) && !(c.cj % 2)) fours.push({ of: chunks.filter((q) => q.ci >> 1 === c.ci >> 1 && q.cj >> 1 === c.cj >> 1), mesh: null, x: c.x0 + span, z: c.z0 + span });
  function fourOf(q) {
    const parts = q.of.map((c) => c.mesh.geometry);
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) {
      const all = new Float32Array(parts.reduce((n, p) => n + p.getAttribute(name).array.length, 0));
      parts.reduce((at, p) => (all.set(p.getAttribute(name).array, at), at + p.getAttribute(name).array.length), 0);
      g.setAttribute(name, new THREE.BufferAttribute(all, 3));
    }
    const idx = [];
    parts.reduce((at, p) => (p.index.array.forEach((i) => idx.push(i + at)), at + p.getAttribute('position').count), 0);
    g.setIndex(idx);
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
  function gather() {
    for (const q of fours) {
      const whole = q.of.every((c) => c.level > 0 && c.mesh.material === material);
      const seen = q.of.some((c) => c.seen);
      if (whole) {
        const levels = q.of.reduce((n, c) => 4 * n + c.level, 0);
        if (q.levels !== levels) {
          if (q.mesh) (q.mesh.geometry.dispose(), group.remove(q.mesh));
          q.mesh = fourOf(q);
          q.levels = levels;
        }
        if (!q.mesh.parent) group.add(q.mesh);
        q.mesh.visible = seen;
        q.mesh.renderOrder = q.of.reduce((m, c) => Math.min(m, c.mesh.renderOrder), Infinity);
      } else if (q.mesh?.parent) group.remove(q.mesh);
      for (const c of q.of) c.mesh.visible = !whole && c.seen;
    }
  }
  gather();
  const pieceAt = (x, z) => {
    const ci = Math.min(per - 1, Math.max(0, Math.floor((x + size / 2) / span)));
    const cj = Math.min(per - 1, Math.max(0, Math.floor((z + size / 2) / span)));
    return cj * per + ci;
  };
  const chunkAt = (x, z) => chunks[pieceAt(x, z)];
  // the ground as it is drawn now: how coarse each piece is, which one (x, z) is on, and its height there
  const drawn = {
    levels: Uint8Array.from(chunks, (c) => c.level),
    piece: pieceAt,
    height(x, z) {
      const s = 1 << drawn.levels[pieceAt(x, z)];
      const [u, v] = [(x + size / 2) / cell / s, (z + size / 2) / cell / s];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [fx, fz] = [u - i, v - j];
      const [a, b, c, d] = [h(i * s, j * s), h(i * s, (j + 1) * s), h((i + 1) * s, (j + 1) * s), h((i + 1) * s, j * s)];
      return fx + fz <= 1 ? a + fx * (d - a) + fz * (b - a) : c + (1 - fx) * (b - c) + (1 - fz) * (d - c);
    },
  };

  // the nearest pieces are drawn first, so they hide the rest cheaply; with your eye's height y, those behind a mountain are left out, a few looked at each time and all after a jump
  const looked = { turn: 0, at: null };
  function sight({ x, y, z }) {
    for (const c of chunks) {
      const b = c.mesh.geometry.boundingSphere;
      c.mesh.renderOrder = 0.5 + 1e-5 * Math.hypot(c.x0 + span / 2 - x, c.z0 + span / 2 - z);
      c.top ??= b.center.y + Math.sqrt(Math.max(0, b.radius ** 2 - span ** 2 / 2));
    }
    if (y === undefined) return;
    const all = !looked.at || Math.hypot(x - looked.at[0], z - looked.at[1]) > 12;
    looked.at = [x, z];
    for (let n = all ? chunks.length : 4; n > 0; n--) {
      const c = chunks[looked.turn++ % chunks.length];
      c.seen = !behind(land.height, [x, y, z], { x: c.x0 + span / 2, z: c.z0 + span / 2, r: span * 0.71, top: c.top }, { lift: 5, gap: 14 });
    }
  }
  // finer chunks near pos, coarser far off; a chunk keeps its finer level until it is HOLD metres past the line
  function update(p) {
    sight(p);
    const { well, wide } = wellAt(shaftNear(p.x, p.z));
    U.uWell.value.set(...well);
    U.uWide.value.set(...wide);
    for (const c of chunks) {
      const dx = Math.max(c.x0 - p.x, 0, p.x - (c.x0 + span));
      const dz = Math.max(c.z0 - p.z, 0, p.z - (c.z0 + span));
      const d = Math.hypot(dx, dz);
      let want = LEVELS.findIndex((r) => d < r);
      if (want < 0) want = LEVELS.length;
      if (want > c.level && c.level < LEVELS.length && d < LEVELS[c.level] + HOLD) want = c.level;
      if (want === c.level) continue;
      c.mesh.geometry.dispose();
      c.mesh.geometry = build(c.ci, c.cj, want);
      c.level = want;
      drawn.levels[c.cj * per + c.ci] = want;
    }
    gather();
  }

  // fresh snow plasters the rock while it falls
  function setLook(w) {
    U.uFresh.value = Math.min(1, Math.max(0, w?.fresh ?? ((w?.snow ?? 0) - 0.3) / 0.6));
    if (w?.baked !== undefined) U.uBaked.value = w.baked;
    if (w?.prevail !== undefined) {
      U.uLee.value.set(-Math.sin(w.prevail), Math.cos(w.prevail));
      U.uFrom.value.set(Math.sin(w.prevail), -Math.cos(w.prevail), 1);
    }
    if (w?.lamp) {
      U.uLampTo.value.copy(w.lamp);
      if (mirror?.turn(w.lamp.toArray(), w.disc)) mirrorTex.needsUpdate = true;
    }
    U.uRun.value = w?.run ?? 0;
    U.uStream.value = w?.stream ?? 0;
  }

  // the real snow and rock textures from the kit; worn says which it wears
  const worn = { snow: 'drawn', rock: 'drawn' };
  function upgrade(k) {
    const snow = k?.tex?.('snow_02');
    const rock = k?.tex?.('dark_rock');
    if (snow) (U.uSnowMap.value = snow.map), (U.uSnowNor.value = snow.normalMap), (worn.snow = 'snow_02');
    if (rock) (U.uRockMap.value = rock.map), (U.uRockNor.value = rock.normalMap), (worn.rock = 'dark_rock');
  }
  if (kit) upgrade(kit);

  // the walker's deep snow: its RG texture over the window from (x0, z0), span metres wide, drawn as a fine surface where trodden(x0, x1, z0, z1); the chunks under the window open where it is dug
  function setPack(texture, [cx, cz, w, thin], pos, trodden = () => true) {
    if (!pack) {
      hole = makeMaterial('T_HOLE');
      // a grid as fine as the field near you, coarser further off
      const e = w / texture.image.width;
      const line = [];
      for (let u = -0.47 * w; u < -4.5; u += 4 * e) line.push(u);
      const fine = Math.round(-line.at(-1) / e);
      for (let i = 1 - fine; i < fine; i++) line.push(i * e);
      line.push(...line.filter((u) => u < -(fine - 0.5) * e).map((u) => -u).reverse());
      const g = new THREE.PlaneGeometry(1, 1, line.length - 1, line.length - 1).rotateX(-Math.PI / 2);
      const at = g.attributes.position;
      for (let v = 0; v < at.count; v++) at.setXYZ(v, line[v % line.length], 0, line[Math.floor(v / line.length)]);
      // cut into pieces, so what lies behind you is not drawn
      pack = new THREE.Group();
      pack.material = makeMaterial('T_PACK');
      const [quads, cuts] = [line.length - 1, 6];
      const edge = (i) => Math.round((i / cuts) * quads);
      for (let j = 0; j < cuts; j++)
        for (let i = 0; i < cuts; i++) {
          const own = [];
          for (let v = edge(j); v < edge(j + 1); v++) for (let k = (v * quads + edge(i)) * 6; k < (v * quads + edge(i + 1)) * 6; k++) own.push(g.index.array[k]);
          const piece = new THREE.BufferGeometry();
          for (const [name, a] of Object.entries(g.attributes)) piece.setAttribute(name, a);
          piece.setIndex(new THREE.BufferAttribute(Uint32Array.from(own), 1));
          const [x0, x1, z0, z1] = [line[edge(i)], line[edge(i + 1)], line[edge(j)], line[edge(j + 1)]];
          piece.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2), 1);
          const mesh = new THREE.Mesh(piece, pack.material);
          mesh.receiveShadow = true;
          mesh.userData.box = [x0, x1, z0, z1];
          pack.add(mesh);
        }
      group.add(pack);
    }
    const e4 = (4 * w) / texture.image.width;
    const [px, pz] = [Math.round(pos[0] / e4) * e4, Math.round(pos[2] / e4) * e4];
    if (px !== pack.position.x || pz !== pack.position.z || !pack.userData.set) {
      pack.userData.set = true;
      pack.position.set(px, 0, pz);
      for (const m of pack.children) {
        const [x0, x1, z0, z1] = m.userData.box;
        const hs = [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]].map(([a, b]) => land.height(px + a, pz + b));
        const [lo, hi] = [Math.min(...hs), Math.max(...hs)];
        const ball = m.geometry.boundingSphere;
        ball.center.y = (lo + hi) / 2;
        ball.radius = Math.hypot((x1 - x0) / 2, (z1 - z0) / 2, (hi - lo) / 2) + 0.8;
      }
    }
    for (const m of pack.children) {
      const [x0, x1, z0, z1] = m.userData.box;
      m.visible = trodden(px + x0 - 0.1, px + x1 + 0.1, pz + z0 - 0.1, pz + z1 + 0.1);
    }
    const O = U.uPackO.value;
    const moved = O.x !== cx || O.y !== cz || U.uPack.value !== texture;
    U.uPack.value = texture;
    O.set(cx, cz, w, thin);
    if (!moved) return;
    const near = (a, b) => a < b + w / 2 && a + span > b - w / 2;
    for (const c of chunks) c.mesh.material = near(c.x0, cx) && near(c.z0, cz) ? hole : material;
    gather();
  }

  return {
    setPack,
    // the thawed spots to draw, the nearest first: [{ x, z, r, k }]
    setThaw(list) {
      U.uThaw.value.forEach((v, i) => (list[i] ? v.set(list[i].x, list[i].z, list[i].r, list[i].k) : v.set(0, 0, 1, 0)));
    },
    group,
    // where the bake saw the sun, for whatever else stands on the land
    shade: { uSunMask: U.uMask, uBaked: U.uBaked, uLandK: U.uLandK, uPack: U.uPack, uPackO: U.uPackO, uPools: U.uPools, uPoolsO: U.uPoolsO },
    heightTexture,
    update,
    setLook,
    upgrade,
    drawn,
    spacingAt: (x, z) => cell * (1 << chunkAt(x, z).level),
    // the open shaft: its middle, and the cosine and sine of its turn
    get well() {
      return U.uWell.value;
    },
    get wide() {
      return U.uWide.value;
    },
    // how far the ground at (x, z) has melted open round a fire, 0..1, as the shader draws it
    melted(x, z) {
      let w = 0;
      for (const q of U.uThaw.value) if (q.w > 0) w = Math.max(w, 1 - Math.hypot(x - q.x, z - q.y) / (q.z * (0.35 + 0.65 * q.w)));
      if (w <= 0) return 0;
      const [a, b] = [(x / 2.6 + 0.3) * 256 - 0.5, (z / 2.6 + 0.3) * 256 - 0.5];
      const [i, j] = [Math.floor(a), Math.floor(b)];
      const at = (k, l) => bytes.relief[((l & 255) * 256 + (k & 255)) * 4] / 255;
      const lump = (at(i, j) * (1 - a + i) + at(i + 1, j) * (a - i)) * (1 - b + j) + (at(i, j + 1) * (1 - a + i) + at(i + 1, j + 1) * (a - i)) * (b - j);
      const t = Math.min(1, Math.max(0, (w + 0.55 * (lump - 0.5)) / 0.07));
      return t * t * (3 - 2 * t);
    },
    // how much of the main road's asphalt or the lake's ice is under (x, z), snow on it or not, 0..1
    firm(x, z) {
      if (Math.max(Math.abs(x), Math.abs(z)) > size / 2 - 2) return 0;
      const sm = (a, b, v) => ((v = Math.min(1, Math.max(0, (v - a) / (b - a)))), v * v * (3 - 2 * v));
      const [a, b] = [(0.5 + x * U.uLandK.value) * res - 0.5, (0.5 + z * U.uLandK.value) * res - 0.5];
      const [i, j] = [Math.floor(a), Math.floor(b)];
      const at = (q) => [[0, 0], [1, 0], [0, 1], [1, 1]].reduce((v, [k, l]) => v + bytes.ways[(Math.min(res - 1, j + l) * res + Math.min(res - 1, i + k)) * 4 + q] * (k ? a - i : 1 - a + i) * (l ? b - j : 1 - b + j), 0) / 255;
      return Math.max(at(3) > 0.004 ? sm(0.35, 0.7, at(0) * (1 - at(1))) : 0, sm(0.1, 0.4, at(1)));
    },
    // how bare of snow the main road is at (x, z) while fresh of it lies, 0..1, as the shader draws it
    bare(x, z, fresh) {
      const sm = (a, b, v) => ((v = Math.min(1, Math.max(0, (v - a) / (b - a)))), v * v * (3 - 2 * v));
      const read = (data, n, u, v, q) => {
        const [a, b] = [u * n - 0.5, v * n - 0.5];
        const [i, j] = [Math.floor(a), Math.floor(b)];
        const at = (k, l) => data[((((l % n) + n) % n) * n + (((k % n) + n) % n)) * 4 + q] / 255;
        return (at(i, j) * (1 - a + i) + at(i + 1, j) * (a - i)) * (1 - b + j) + (at(i, j + 1) * (1 - a + i) + at(i + 1, j + 1) * (a - i)) * (b - j);
      };
      if (Math.max(Math.abs(x), Math.abs(z)) > size / 2 - 2) return 0;
      const [u, v] = [0.5 + x * U.uLandK.value, 0.5 + z * U.uLandK.value];
      const across = read(bytes.ways, res, u, v, 3);
      const road = read(bytes.ways, res, u, v, 0);
      if (across < 0.004 || road < 0.35) return 0;
      const far = ((across * 255 - 128) / 127) * 13;
      const w1 = read(bytes.relief, 256, x / 31 + 0.7, z / 31 + 0.7, 0);
      const w3 = read(bytes.relief, 256, x / 13 + 0.33, z / 13 + 0.33, 0);
      const track = Math.exp(-(((Math.abs(far + 0.5 * (w1 - 0.5)) - 1.15) / 0.42) ** 2));
      const w2 = read(bytes.relief, 256, x / 5.3 + 0.2, z / 5.3 + 0.2, 1);
      const paved = sm(0.25, 0.6, read(bytes.ways, res, u, v, 2));
      const lies = +ROAD.lies + ROAD.trail * (1 - paved) + 0.4 * w1 + 0.5 * (w3 - 0.5) + 0.3 * (w2 - 0.5) - ROAD.track * track + 0.5 * sm(3, 4.8, Math.abs(far));
      return (1 - sm(-0.02, 0.07, lies - 0.92 * (1 - sm(0, 0.93, fresh)) + 0.12)) * sm(0.35, 0.7, road);
    },
    get stats() {
      let tris = 0;
      for (const c of chunks) tris += c.mesh.geometry.index.count / 3;
      return { chunks: chunks.length, tris, worn: { ...worn } };
    },
    dispose() {
      for (const c of chunks) (c.mesh.geometry.dispose(), group.remove(c.mesh));
      for (const q of fours) if (q.mesh) (q.mesh.geometry.dispose(), group.remove(q.mesh));
      material.dispose();
      hole?.dispose();
      if (pack) (pack.children.forEach((m) => m.geometry.dispose()), pack.material.dispose(), group.remove(pack));
      for (const t of owned) t.dispose();
    },
  };
}

// the GLSL weight of glints on the terrain: snow, not rock, where the bake saw the sun
export const SUNLIT_SNOW = '(1.0 - tRock_) * mix(1.0, tMask.a, uBaked) * (1.0 - tBare_)';
