/* Walk mode: the ASCII post-pass for the first-person scene.

   A subclass of the site's AsciiPass (src/three/ascii-pass.js): same grid,
   same render target (2 texels a cell), same mosaic rules — a tinted block
   per cell with a glyph on top, the same density ramp, ridge strokes, tree,
   meadow and snow glyph families — with the classes a walk needs on top of
   the route view's: path, water, sky and clouds, sun/moon/stars, flowers,
   signs, falling rain and snow (precip.js: drops and flakes in the world,
   not a screen overlay), and the guide line as marching dashes in the
   season's route accent.

   Classes ride in alpha as twentieths (biome.js CLS). The scene uses a
   logarithmic depth buffer (centimetres at your feet, 50 km to the horizon),
   so depth is linearised with log2 here instead of the perspective formula. */

import * as THREE from 'three';
import { AsciiPass } from '../three/ascii-pass.js';
import { CLS } from './biome.js';

const RAMP = ' .,:;+*xX#%@';
const EDGES = '-|/\\';
const TREES = 'A^YA';
const MEADOW = ",.'`";
const SNOW = ".'*+";
const WATER = '~-~.';
const PATH = ':;,=';
const LIGHT = '.+*@';
const GUIDE = 'o·';
const GRASS = `'"!|`;
const ATLAS = RAMP + EDGES + TREES + MEADOW + SNOW + WATER + PATH + LIGHT + GUIDE + GRASS;
let o = RAMP.length;
const OFF = {};
for (const [k, s] of Object.entries({ edge: EDGES, tree: TREES, meadow: MEADOW, snow: SNOW, water: WATER, path: PATH, light: LIGHT, guide: GUIDE, grass: GRASS })) {
  OFF[k] = o;
  o += s.length;
}
const F = (v) => `${v}.0`;

const FRAG = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler2D tGlyphs;
uniform vec2 uCells;
uniform vec2 uCellPx;
uniform float uRamp;
uniform float uAtlas;
uniform float uNight;
uniform float uGap;
uniform float uLogFar;   // log2(far + 1)
uniform float uSnow;
uniform float uTime;
uniform float uMotion;   // 0 under reduced motion: water, dashes and flakes hold still
uniform vec3 uRoute;     // route accent, sRGB
uniform float uRain;     // 0..1
uniform float uWind;     // 0..1, with gusts
uniform float uLean;     // which way the wind leans things on screen: -1 left .. 1 right
uniform float uFlash;    // lightning, 0..1

vec3 toSRGB(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float clsOf(float a) { return a < 0.025 ? 0.0 : floor(a * 20.0 + 0.5); }
vec4 texel(ivec2 p) { return texelFetch(tScene, clamp(p, ivec2(0), ivec2(uCells) * 2 - 1), 0); }
bool flatCls(float c) { return c == ${F(CLS.SKY)} || c == ${F(CLS.CLOUD)} || c == ${F(CLS.LIGHT)} || c == ${F(CLS.WATER)}; }
bool fallCls(float c) { return c == ${F(CLS.RAIN)} || c == ${F(CLS.FLAKE)}; }
// luminance of a neighbouring cell's nearest texel, or -1 for sky, light, water, rain, snow or guide
float nLum(ivec2 p) {
  vec4 t = texel(p);
  float c = clsOf(t.a);
  return c < 0.5 || c == ${F(CLS.GUIDE)} || flatCls(c) || fallCls(c) ? -1.0 : lum(toSRGB(t.rgb));
}
float dist(vec2 cell) {
  float z = texture2D(tDepth, (cell + 0.5) / uCells).x;
  return exp2(z * uLogFar) - 1.0;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float glyph(float gi, vec2 inCell) { return texture2D(tGlyphs, vec2((gi + inCell.x) / uAtlas, inCell.y)).a; }

// falling snow and rain are things in the scene (precip.js); their ink shows on what is
// behind them: pale over ground, trees and the night, slate over a bright sky
vec3 fallInk(vec3 bg, bool flake) {
  if (lum(bg) > 0.6) return flake ? vec3(0.4, 0.48, 0.55) : vec3(0.27, 0.35, 0.45);
  return flake ? vec3(0.95, 0.97, 0.97) : vec3(0.72, 0.8, 0.88);
}

void main() {
  vec2 cell = floor(gl_FragCoord.xy / uCellPx);
  vec2 inCell = fract(gl_FragCoord.xy / uCellPx);
  vec2 dEdge = min(inCell, 1.0 - inCell) * uCellPx;
  float inBlock = step(uGap, min(dEdge.x, dEdge.y));
  float t = uTime * uMotion;

  ivec2 b = ivec2(cell) * 2;
  vec4 tx[4];
  tx[0] = texel(b);
  tx[1] = texel(b + ivec2(1, 0));
  tx[2] = texel(b + ivec2(0, 1));
  tx[3] = texel(b + ivec2(1, 1));
  float guide = -1.0;
  float k[4];
  float n = 0.0;
  // a drop or a flake in the cell: how near the nearest is (red), and a drop's slant (green)
  float rainNear = -1.0;
  float rainSlant = 0.5;
  float flakeNear = -1.0;
  float nFall = 0.0;
  for (int i = 0; i < 4; i++) {
    float c = clsOf(tx[i].a);
    k[i] = 0.0;
    if (c == ${F(CLS.GUIDE)}) guide = max(guide, tx[i].r);
    else if (c == ${F(CLS.RAIN)}) {
      nFall += 1.0;
      if (tx[i].r > rainNear) { rainNear = tx[i].r; rainSlant = tx[i].g; }
    } else if (c == ${F(CLS.FLAKE)}) { nFall += 1.0; flakeNear = max(flakeNear, tx[i].r); }
    else if (c > 0.5) { k[i] = c; n += 1.0; }
  }

  if (guide >= 0.0) {
    // the route: marching dashes in the season's accent
    float dash = step(0.5, fract(guide * 2.0 - t * 0.45));
    float g = glyph(${F(OFF.guide)} + (dash > 0.5 ? 0.0 : 1.0), inCell);
    vec3 hot = mix(uRoute, vec3(1.0), 0.45);
    vec3 block = mix(uRoute, hot, dash * 0.5);
    float aBlock = (0.66 + 0.3 * dash) * inBlock;
    vec3 ink = uNight > 0.5 ? vec3(0.04, 0.05, 0.05) : vec3(1.0);
    gl_FragColor = vec4(ink * g + block * aBlock * (1.0 - g), g + aBlock * (1.0 - g));
    return;
  }

  // the glyph for what is falling here, or -1: a flake * + ' . by how near it is,
  // a drop | / \\ by how it slants on screen
  // (never '.': the ground's own ramp is full of dots, and far flakes would vanish into it)
  float fl = flakeNear < 0.0 ? -1.0 : ${F(OFF.snow)} + (flakeNear > 0.5 ? 2.0 : flakeNear > 0.2 ? 3.0 : 1.0);
  float sl = rainSlant * 2.0 - 1.0;
  float rd = rainNear < 0.0 ? -1.0 : uRamp + (sl > 0.3 ? 3.0 : sl < -0.3 ? 2.0 : 1.0);
  if (n < 0.5) {
    if (fl < 0.0 && rd < 0.0) { gl_FragColor = vec4(0.0); return; }
    // a near flake or drop filling the whole cell: its own block, its glyph on top
    vec3 ink = fallInk(vec3(uNight > 0.5 ? 0.0 : 1.0), fl >= 0.0);
    float gs = glyph(fl >= 0.0 ? fl : rd, inCell);
    float ab = 0.45 * inBlock * min(1.0, nFall * 0.25);
    vec3 blockCol = uNight > 0.5 ? ink * 0.55 : mix(ink, vec3(1.0), 0.55);
    gl_FragColor = vec4(ink * gs + blockCol * ab * (1.0 - gs), gs + ab * (1.0 - gs));
    return;
  }

  // majority class; the colour is the mean of that class's texels
  float cls = 0.0;
  float best = 0.0;
  for (int i = 0; i < 4; i++) {
    if (k[i] < 0.5) continue;
    float m = 0.0;
    for (int j = 0; j < 4; j++) m += k[j] == k[i] ? 1.0 : 0.0;
    if (m > best) { best = m; cls = k[i]; }
  }
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 4; i++) if (k[i] == cls) sum += tx[i].rgb;
  vec3 rgb = toSRGB(sum / best);
  rgb = min(vec3(1.0), rgb + uFlash * 0.28 * (vec3(0.9, 0.93, 1.0) - rgb * 0.4)); // lightning lights everything for a moment
  float L = lum(rgb);
  float Lc = clamp((L - 0.12) / 0.72, 0.0, 1.0);
  float lL = nLum(b + ivec2(-1, 0));
  float lU = nLum(b + ivec2(0, 2));
  float edge = (lL < 0.0 ? 0.0 : abs(L - lL) * 2.0) + (lU < 0.0 ? 0.0 : abs(L - lU));
  float dens = clamp((uNight > 0.5 ? Lc * 0.75 : (1.0 - Lc) * 0.62) + edge, 0.0, 1.0);
  float gi = min(uRamp - 1.0, floor(dens * uRamp));
  float h = hash(cell);
  bool isFlat = flatCls(cls);
  float aK = uNight > 0.5 ? 0.5 : 0.62; // block strength

  if (cls == ${F(CLS.FOREST)}) gi = ${F(OFF.tree)} + floor(h * 4.0);
  else if (cls == ${F(CLS.MEADOW)}) gi = dens < 0.12 && h < 0.5 ? 0.0 : ${F(OFF.meadow)} + floor(h * 4.0);
  // snow and the path fill most of the view up close: keep them speckled, not flat
  else if (cls == ${F(CLS.SNOW)}) gi = ${F(OFF.snow)} + min(3.0, floor((uNight > 0.5 ? Lc : 1.0 - Lc) * 3.0 + h * 2.4));
  else if (cls == ${F(CLS.PATH)}) gi = h < 0.12 ? 0.0 : ${F(OFF.path)} + floor(fract(h * 7.0) * 4.0);
  else if (cls == ${F(CLS.WATER)}) {
    // ripples drift along the rows
    float w = hash(vec2(floor(cell.x * 0.34 + t * 1.1 + h * 1.7), cell.y));
    gi = w < 0.3 ? 0.0 : ${F(OFF.water)} + floor(fract(w * 5.0) * 4.0);
    aK = uNight > 0.5 ? 0.55 : 0.7;
  } else if (cls == ${F(CLS.SKY)}) {
    gi = 0.0;
    aK = uNight > 0.5 ? 0.42 : 0.55;
  } else if (cls == ${F(CLS.CLOUD)}) {
    gi = 1.0 + floor(h * 3.0); // . , :
    aK = uNight > 0.5 ? 0.45 : 0.62;
  } else if (cls == ${F(CLS.LIGHT)}) {
    gi = ${F(OFF.light)} + (L > 0.8 ? 3.0 : L > 0.6 ? 2.0 : L > 0.4 ? 1.0 : 0.0);
    aK = 0.85;
  } else if (cls == ${F(CLS.FLOWER)}) gi = ${F(OFF.light)} + 2.0;
  else if (cls == ${F(CLS.GRASS)}) gi = ${F(OFF.grass)} + floor(h * 4.0); // tufts: upright strokes

  // (wind shows in the 3D grass and trees themselves, not as glyph waves across the field)
  // rain splashing on the ground and rings on water
  if (uRain > 0.05 && !isFlat || (uRain > 0.05 && cls == ${F(CLS.WATER)})) {
    float sp = hash(cell + floor(t * 9.0 + h * 5.0) * 0.37);
    if (sp > 1.0 - 0.035 * uRain) gi = cls == ${F(CLS.WATER)} ? ${F(OFF.light)} : 1.0;
  }

  bool ridge = false;
  if (!isFlat) {
    // occluding edges: the depth jumps where a ridge, a trunk or a boulder hides what is behind it
    float d0 = dist(cell);
    float dl = dist(cell + vec2(-1.0, 0.0));
    float dr = dist(cell + vec2(1.0, 0.0));
    float du = dist(cell + vec2(0.0, 1.0));
    float dd = dist(cell + vec2(0.0, -1.0));
    float jump = max(dl + dr - 2.0 * d0, du + dd - 2.0 * d0);
    ridge = jump > d0 * 0.3 && cls != ${F(CLS.FLOWER)} && cls != ${F(CLS.PATH)} && cls != ${F(CLS.GRASS)};
    if (ridge) {
      float gx = dr - dl;
      float gy = du - dd;
      float kk = abs(gy) > 2.2 * abs(gx) ? 0.0 : abs(gx) > 2.2 * abs(gy) ? 1.0 : (gx * gy < 0.0 ? 2.0 : 3.0);
      gi = uRamp + kk;
    }
  }
  if (fl >= 0.0) gi = fl;
  else if (rd >= 0.0) gi = rd;
  float g = glyph(gi, inCell);

  vec3 gcol = uNight > 0.5 ? min(vec3(1.0), rgb * 1.25 + 0.12) : rgb * (L > 0.55 ? 0.55 : 1.35);
  if (ridge) gcol = uNight > 0.5 ? min(vec3(1.0), rgb * 1.5 + 0.25) : rgb * 0.38;
  if (cls == ${F(CLS.FLOWER)}) gcol = uNight > 0.5 ? min(vec3(1.0), rgb * 1.4 + 0.1) : rgb;
  if (cls == ${F(CLS.GRASS)}) gcol = uNight > 0.5 ? min(vec3(1.0), rgb * 1.45 + 0.08) : rgb * 0.5;
  if (cls == ${F(CLS.LIGHT)}) gcol = uNight > 0.5 ? min(vec3(1.0), rgb * 1.3 + 0.2) : mix(rgb, vec3(0.55, 0.42, 0.1), 0.55);
  if (cls == ${F(CLS.WATER)}) gcol = uNight > 0.5 ? min(vec3(1.0), rgb * 1.6 + 0.18) : mix(rgb, vec3(1.0), 0.55);
  if (fl >= 0.0 || rd >= 0.0) {
    // the drop or flake's glyph, and the cell's block leaning its way (more the nearer it is)
    float nr = fl >= 0.0 ? flakeNear : rainNear;
    vec3 ink = fallInk(rgb, fl >= 0.0);
    gcol = fl >= 0.0 ? ink : mix(rgb, ink, 0.6 + 0.4 * nr);
    rgb = mix(rgb, ink, 0.14 + 0.3 * nr);
  }
  float cov = (n + nFall) * 0.25; // a drop doesn't punch a hole in the block behind it
  float aBlock = aK * inBlock * cov;
  float a = g + aBlock * (1.0 - g);
  vec3 col = min(gcol, vec3(1.0)) * g + rgb * aBlock * (1.0 - g);
  gl_FragColor = vec4(col, a);
}`;

export class WalkPass extends AsciiPass {
  constructor(renderer, o2 = {}) {
    super(renderer, o2);
    const u = this.material.uniforms;
    u.uAtlas.value = ATLAS.length;
    u.uRamp.value = RAMP.length;
    u.uLogFar = { value: 16 };
    u.uMotion = { value: o2.reduced ? 0 : 1 };
    u.uRain = { value: 0 };
    u.uWind = { value: 0 };
    u.uLean = { value: 1 };
    u.uFlash = { value: 0 };
    this.material.fragmentShader = FRAG;
    this.material.needsUpdate = true;
  }

  /** Weather for the mosaic: rain 0..1, wind 0..1, lean -1..1 (screen), lightning 0..1. */
  setWeather(rain, wind, lean, flash) {
    const u = this.material.uniforms;
    u.uRain.value = rain;
    u.uWind.value = wind;
    u.uLean.value = lean;
    u.uFlash.value = flash;
  }

  buildAtlas(cwPx, chPx, fontPx) {
    this.atlas?.dispose();
    const c = document.createElement('canvas');
    c.width = cwPx * ATLAS.length;
    c.height = chPx;
    const ctx = c.getContext('2d');
    ctx.font = `${fontPx}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    for (let i = 0; i < ATLAS.length; i++) ctx.fillText(ATLAS[i], i * cwPx + cwPx / 2, chPx / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    this.atlas = tex;
    this.material.uniforms.tGlyphs.value = tex;
  }

  render(scene, camera) {
    this.material.uniforms.uLogFar.value = Math.log2(camera.far + 1);
    super.render(scene, camera);
  }
}
