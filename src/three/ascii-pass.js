/* ASCII post-pass for three.js.
   The scene is rendered into a small target (2 texels per cell, so each cell
   averages 2×2 samples), then a full-screen shader turns every cell into a
   tinted block plus a glyph — the same mosaic rules as the 2D gallery
   (src/ascii/photo.js), so 2D and 3D art read as one style.

   Glyphs: occluding ridgelines (depth discontinuities) get slope strokes.
   Elevation meshes write a land-cover class into alpha (see route3d.js), which
   picks the same glyph families the 2D panorama uses: conifers, meadow
   grass, snow. Anything else (rock, photoreal meshes) uses a density ramp.
   The ramp has no '-' or '=': at this cell size they read as scan lines.

   Each cell reads its four texels exactly (texelFetch): colour is the mean of
   the covered ones and the land-cover class is their majority, so classes
   never blend into a wrong one at their borders.

   The route line (route3d.js) writes alpha ROUTE_ALPHA, its progress along
   the line (0..1) into red and the line's index (/ LINE_SCALE) into green. Any
   route texel turns the cell into a route cell: marching dashes in the
   season's accent, with a tracer head running the route. A marker (the
   elevation profile's scrubber) draws '◆' on the cells around one point.

   Snowfall (uSnow > 0) is drawn here too, in screen space: each column has
   its own fall speed and the whole field drifts with the wind, so flakes fall
   over the sky as well as in front of the terrain. */

import * as THREE from 'three';

export const ROUTE_ALPHA = 0.1;
export const LINE_SCALE = 32; // the route's line index rides in green as index / LINE_SCALE

const RAMP = ' .,:;+*xX#%@';
const EDGES = '-|/\\';
const TREES = 'A^YA';
const MEADOW = ",.'`";
const SNOW = ".'*+";
const ROUTE = 'o·@#◆'; // dash, gap, head, trail, marker
const ATLAS = RAMP + EDGES + TREES + MEADOW + SNOW + ROUTE;
const OFF = { edge: RAMP.length, tree: RAMP.length + 4, meadow: RAMP.length + 8, snow: RAMP.length + 12, route: RAMP.length + 16 };

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tDepth;
uniform sampler2D tGlyphs;
uniform vec2 uCells;     // cols, rows
uniform vec2 uCellPx;    // cell size in device px
uniform float uRamp;     // density-ramp glyphs (the atlas starts with them)
uniform float uAtlas;    // all glyphs in the atlas: ramp, edges, trees, meadow, snow
uniform float uNight;
uniform float uGap;      // block inset in device px
uniform float uNear;
uniform float uFar;
uniform float uSnow;     // 0 = none, 1 = heavy
uniform float uTime;
uniform vec3 uRoute;     // route accent, sRGB
uniform float uRouteT;   // tracer head position along the route, 0..1; < 0 = no tracer
uniform float uMark;     // marker position along line uMarkLine, 0..1; < 0 = no marker
uniform float uMarkLine;
uniform float uMarkW;    // marker half-length, in progress units

vec3 toSRGB(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
bool isRoute(float a) { return a > 0.05 && a < 0.15; }
// land cover from alpha: 1 snow, 2 rock, 3 meadow/tundra, 4 forest, 5 generic (no class)
float clsOf(float a) { return a > 0.93 ? 5.0 : floor(a * 5.0 + 0.5); }
vec4 texel(ivec2 p) { return texelFetch(tScene, clamp(p, ivec2(0), ivec2(uCells) * 2 - 1), 0); }
// luminance of a neighbouring cell's nearest texel, or -1 for sky / route
float nLum(ivec2 p) {
  vec4 t = texel(p);
  return t.a < 0.04 || isRoute(t.a) ? -1.0 : lum(toSRGB(t.rgb));
}
float dist(vec2 cell) {
  float z = texture2D(tDepth, (cell + 0.5) / uCells).x * 2.0 - 1.0;
  return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear));
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

// A flake in this cell? Returns its random id (0..1) or -1. Flake identity is
// (drifted column, row slot), so a flake falls smoothly and steps sideways.
float flake(vec2 cell) {
  if (uSnow < 0.01) return -1.0;
  float x = cell.x - floor(uTime * 0.7);
  float speed = 3.0 + 4.0 * hash(vec2(x, 7.0)); // cells per second
  float slot = floor(cell.y + uTime * speed);
  float r = hash(vec2(x, slot));
  return r > 1.0 - 0.045 * uSnow ? fract(r * 97.0) : -1.0;
}

vec3 flakeColor() { return uNight > 0.5 ? vec3(0.94, 0.97, 0.96) : vec3(0.36, 0.47, 0.53); }

void main() {
  vec2 cell = floor(gl_FragCoord.xy / uCellPx);
  vec2 inCell = fract(gl_FragCoord.xy / uCellPx);
  vec2 dEdge = min(inCell, 1.0 - inCell) * uCellPx;
  float inBlock = step(uGap, min(dEdge.x, dEdge.y));

  // the cell's four texels: route progress, mean colour of the covered ones, majority class
  ivec2 b = ivec2(cell) * 2;
  vec4 t[4];
  t[0] = texel(b);
  t[1] = texel(b + ivec2(1, 0));
  t[2] = texel(b + ivec2(0, 1));
  t[3] = texel(b + ivec2(1, 1));
  float route = -1.0;
  float rLine = -1.0;
  vec3 sum = vec3(0.0);
  float n = 0.0;
  float k[4];
  for (int i = 0; i < 4; i++) {
    float a = t[i].a;
    k[i] = 0.0;
    if (isRoute(a)) {
      if (t[i].r > route) {
        route = t[i].r;
        rLine = floor(t[i].g * ${LINE_SCALE}.0 + 0.5);
      }
    } else if (a >= 0.04) {
      sum += t[i].rgb;
      n += 1.0;
      k[i] = clsOf(a);
    }
  }

  if (route >= 0.0 && uMark >= 0.0 && abs(rLine - uMarkLine) < 0.5 && abs(route - uMark) <= uMarkW) {
    // the profile's marker: a solid block in the page's ink, '◆' in the route accent
    float g = texture2D(tGlyphs, vec2((${OFF.route}.0 + 4.0 + inCell.x) / uAtlas, inCell.y)).a;
    vec3 block = uNight > 0.5 ? vec3(0.96, 0.97, 0.96) : vec3(0.075, 0.125, 0.1);
    vec3 glyph = uNight > 0.5 ? uRoute * 0.7 : mix(uRoute, vec3(1.0), 0.35);
    float aBlock = inBlock;
    gl_FragColor = vec4(glyph * g + block * aBlock * (1.0 - g), g + aBlock * (1.0 - g));
    return;
  }

  if (route >= 0.0) {
    // marching dashes; the tracer head runs the route with a fading trail behind it
    float behind = uRouteT < 0.0 ? 1.0 : fract(uRouteT - route);
    float trail = 1.0 - smoothstep(0.0, 0.07, behind);
    float dash = step(0.45, fract(route * 42.0 - uTime * 0.9));
    float rg = behind < 0.012 ? 2.0 : trail > 0.4 ? 3.0 : dash > 0.5 ? 0.0 : 1.0;
    float g = texture2D(tGlyphs, vec2((${OFF.route}.0 + rg + inCell.x) / uAtlas, inCell.y)).a;
    vec3 hot = mix(uRoute, vec3(1.0), 0.6);
    vec3 block = mix(uRoute, hot, trail);
    float aBlock = (0.62 + 0.33 * max(dash, trail)) * inBlock;
    vec3 ink = uNight > 0.5 ? vec3(0.04, 0.05, 0.05) : vec3(1.0);
    gl_FragColor = vec4(ink * g + block * aBlock * (1.0 - g), g + aBlock * (1.0 - g));
    return;
  }

  float fl = flake(cell);
  float flGlyph = ${OFF.snow}.0 + floor(fl * 4.0);
  if (n < 0.5) {
    if (fl < 0.0) { gl_FragColor = vec4(0.0); return; }
    float gs = texture2D(tGlyphs, vec2((flGlyph + inCell.x) / uAtlas, inCell.y)).a;
    gl_FragColor = vec4(flakeColor() * gs, gs);
    return;
  }

  float cls = 0.0;
  float best = 0.0;
  for (int i = 0; i < 4; i++) {
    if (k[i] < 0.5) continue;
    float m = 0.0;
    for (int j = 0; j < 4; j++) m += k[j] == k[i] ? 1.0 : 0.0;
    if (m > best) {
      best = m;
      cls = k[i];
    }
  }
  if (cls > 4.5) cls = 0.0; // generic

  vec3 rgb = toSRGB(sum / n);
  float L = lum(rgb);
  float Lc = clamp((L - 0.12) / 0.72, 0.0, 1.0); // stretch: lit vs shaded slopes spread over the ramp
  // tone edges; sky and route neighbours are skipped: the skyline is drawn by the ridge test below
  float lL = nLum(b + ivec2(-1, 0));
  float lU = nLum(b + ivec2(0, 2));
  float edge = (lL < 0.0 ? 0.0 : abs(L - lL) * 2.0) + (lU < 0.0 ? 0.0 : abs(L - lU));
  float dens = clamp((uNight > 0.5 ? Lc * 0.75 : (1.0 - Lc) * 0.62) + edge, 0.0, 1.0);
  float gi = min(uRamp - 1.0, floor(dens * uRamp));
  float h = hash(cell);
  if (cls > 3.5) gi = ${OFF.tree}.0 + floor(h * 4.0);
  else if (cls > 2.5) gi = dens < 0.12 && h < 0.5 ? 0.0 : ${OFF.meadow}.0 + floor(h * 4.0);
  else if (cls > 0.5 && cls < 1.5) gi = ${OFF.snow}.0 + min(3.0, floor((uNight > 0.5 ? Lc : 1.0 - Lc) * 3.0 + h * 1.2));

  // occluding ridgelines: on a continuous surface depth changes smoothly from
  // cell to cell, so the second difference stays near zero; where a ridge hides
  // the terrain (or sky) behind it the depth jumps and the second difference spikes
  float d0 = dist(cell);
  float dl = dist(cell + vec2(-1.0, 0.0));
  float dr = dist(cell + vec2(1.0, 0.0));
  float du = dist(cell + vec2(0.0, 1.0));
  float dd = dist(cell + vec2(0.0, -1.0));
  float jump = max(dl + dr - 2.0 * d0, du + dd - 2.0 * d0);
  bool ridge = jump > d0 * 0.3;
  if (ridge) {
    float gx = dr - dl;
    float gy = du - dd;
    float k = abs(gy) > 2.2 * abs(gx) ? 0.0 : abs(gx) > 2.2 * abs(gy) ? 1.0 : (gx * gy < 0.0 ? 2.0 : 3.0);
    gi = uRamp + k;
  }
  if (fl >= 0.0) gi = flGlyph;
  float g = texture2D(tGlyphs, vec2((gi + inCell.x) / uAtlas, inCell.y)).a;

  vec3 glyph = uNight > 0.5 ? min(vec3(1.0), rgb * 1.25 + 0.12) : rgb * (L > 0.55 ? 0.55 : 1.35);
  if (ridge) glyph = uNight > 0.5 ? min(vec3(1.0), rgb * 1.5 + 0.25) : rgb * 0.38;
  if (fl >= 0.0) glyph = flakeColor();
  float cov = n * 0.25; // share of the cell's texels the scene covers
  float aBlock = (uNight > 0.5 ? 0.5 : 0.62) * inBlock * cov;

  // premultiplied "glyph over block"
  float a = g + aBlock * (1.0 - g);
  vec3 col = min(glyph, vec3(1.0)) * g + rgb * aBlock * (1.0 - g);
  gl_FragColor = vec4(col, a);
}`;

export class AsciiPass {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {{fontSize?: number}} [o]
   */
  constructor(renderer, o = {}) {
    this.renderer = renderer;
    // 4.4px glyphs on a 1.2 line: tiny glyphs read as texture, which is the
    // point; the block mosaic carries the shapes (cells stay ≥ 3 device px wide).
    this.fontSize = o.fontSize ?? 4.4;
    this.lineHeight = o.lineHeight ?? 1.2;
    this.rt = null;
    this.atlas = null;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        tScene: { value: null },
        tDepth: { value: null },
        tGlyphs: { value: null },
        uCells: { value: new THREE.Vector2(1, 1) },
        uCellPx: { value: new THREE.Vector2(4, 9) },
        uRamp: { value: RAMP.length },
        uAtlas: { value: ATLAS.length },
        uNight: { value: 0 },
        uGap: { value: 0.5 },
        uNear: { value: 1 },
        uFar: { value: 1000 },
        uSnow: { value: 0 },
        uTime: { value: 0 },
        uRoute: { value: new THREE.Vector3(0.8, 0.3, 0.1) },
        uRouteT: { value: -1 },
        uMark: { value: -1 },
        uMarkLine: { value: 0 },
        uMarkW: { value: 0.01 },
      },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  set night(v) {
    this.material.uniforms.uNight.value = v ? 1 : 0;
  }

  /** Snowfall density, 0..1. */
  get snow() {
    return this.material.uniforms.uSnow.value;
  }

  set snow(v) {
    this.material.uniforms.uSnow.value = v;
  }

  /** Seconds; drives the snowfall and the route's marching dashes. */
  set time(t) {
    this.material.uniforms.uTime.value = t;
  }

  /** Route accent as '#rrggbb' (sRGB, used as is). */
  set routeColor(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16) || 0;
    this.material.uniforms.uRoute.value.set(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }

  /** Tracer head position along the route, 0..1; negative hides the tracer. */
  set routeT(v) {
    this.material.uniforms.uRouteT.value = v;
  }

  /** Marker on line `line` at share p (0..1) of it, `w` its half-length in the same units; null hides it. */
  setMarker(line, p, w) {
    const u = this.material.uniforms;
    if (line == null || p == null) {
      u.uMark.value = -1;
      return;
    }
    u.uMark.value = Math.max(0, Math.min(1, p));
    u.uMarkLine.value = line;
    // red holds 8 bits of progress: never narrower than one step of it
    if (w != null) u.uMarkW.value = Math.max(1.2 / 255, w);
  }

  /** Size the grid for a canvas of W×H CSS px at the given pixel ratio. */
  setSize(W, H, dpr) {
    const fs = W < 640 ? this.fontSize - 0.4 : this.fontSize;
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
    const cw = probe.measureText('MMMMMMMMMM').width / 10;
    const cwPx = Math.max(3, Math.round(cw * dpr));
    const chPx = Math.max(5, Math.round(fs * this.lineHeight * dpr));
    this.cols = Math.ceil((W * dpr) / cwPx);
    this.rows = Math.ceil((H * dpr) / chPx);
    this.cellPx = [cwPx, chPx];
    this.dpr = dpr;
    // the grid can overhang the canvas by < 1 cell; this is its true extent in CSS px
    this.gridW = (this.cols * cwPx) / dpr;
    this.gridH = (this.rows * chPx) / dpr;

    const u = this.material.uniforms;
    u.uCells.value.set(this.cols, this.rows);
    u.uCellPx.value.set(cwPx, chPx);
    u.uGap.value = Math.min(0.75 * dpr, cwPx * 0.09);

    const rw = this.cols * 2;
    const rh = this.rows * 2;
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(rw, rh, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
        depthTexture: new THREE.DepthTexture(rw, rh),
      });
    } else this.rt.setSize(rw, rh);
    u.tScene.value = this.rt.texture;
    u.tDepth.value = this.rt.depthTexture;

    const key = `${cwPx}x${chPx}@${fs * dpr}`;
    if (this.atlasKey !== key) {
      this.buildAtlas(cwPx, chPx, fs * dpr);
      this.atlasKey = key;
    }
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
    const r = this.renderer;
    this.material.uniforms.uNear.value = camera.near;
    this.material.uniforms.uFar.value = camera.far;
    r.setRenderTarget(this.rt);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(scene, camera);
    r.setRenderTarget(null);
    r.clear();
    r.render(this.quadScene, this.quadCam);
  }

  dispose() {
    this.rt?.dispose();
    this.atlas?.dispose();
    this.material.dispose();
    this.quad.geometry.dispose();
  }
}
