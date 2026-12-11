// Singularity renderer: light traced per pixel, bloom, gloomy grade, ASCII filter

import { SHAPE, STEP, MAX_STEPS, SPIN } from './hole.js';

export const RAMP = ' .,:;-=+*oO#%@';
const CW = SHAPE.cells.font * SHAPE.cells.charW;
const CH = SHAPE.cells.font * SHAPE.cells.line;
const NCLUMP = 28;
const LEVELS = 5;
const BMAX = (() => {
  const r = (3 * 49) / 36;
  return (1 - Math.sqrt(3 / r)) / r ** 3;
})();
const f = (n) => n.toFixed(6);

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// one light ray per pixel, bent by the hole
const TRACE = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform vec2 uTan;
uniform vec3 uCamPos;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uFwd;
uniform float uTime;
uniform vec4 uClumps[${NCLUMP}];
uniform samplerCube tSky;
uniform float uSky;      // 0 none, 1 float, 2 stored as sqrt(c / 4)

#define PI 3.14159265
#define TAU 6.2831853
#define R_IN ${f(SHAPE.rIn)}
#define R_OUT ${f(SHAPE.rOut)}
#define R_ESC ${f(SHAPE.rEscape)}
#define DT_K ${f(STEP.k)}
#define DT_MIN ${f(STEP.min)}
#define DT_MAX ${f(STEP.max)}
#define SPIN ${f(SPIN)}
#define BMAX ${BMAX.toExponential(8)}
#define FLOW_T 6.0
#define EXPOSURE 1.5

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
  for (int i = 0; i < 5; i++) {
    s += a * noise3(p);
    p *= 2.03;
    a *= 0.5;
  }
  return s / 0.969;
}

// white-gold inner edge to deep orange outer edge
vec3 ramp(float t) {
  vec3 c0 = vec3(1.0, 0.93, 0.74);
  vec3 c1 = vec3(1.0, 0.76, 0.32);
  vec3 c2 = vec3(0.98, 0.5, 0.12);
  vec3 c3 = vec3(0.66, 0.22, 0.06);
  vec3 c4 = vec3(0.28, 0.07, 0.02);
  t = clamp(t, 0.0, 1.0) * 4.0;
  if (t < 1.0) return mix(c0, c1, t);
  if (t < 2.0) return mix(c1, c2, t - 1.0);
  if (t < 3.0) return mix(c2, c3, t - 2.0);
  return mix(c3, c4, t - 3.0);
}

// streaks along the orbit
float streak(float r, float a, float seed) {
  return fbm(vec3(r * 3.2 + seed, cos(a) * 2.2, sin(a) * 2.2 + seed));
}

// dust specks carried by the flow
float speck(float r, float a, float seed) {
  vec2 q = vec2(r * 9.0, fract(a / TAU) * 260.0);
  vec3 g = vec3(floor(q), seed);
  float dot = smoothstep(0.28, 0.05, length(fract(q) - 0.5));
  return step(0.965, hash3(g)) * dot * (0.3 + 0.7 * hash3(g + 3.0));
}

vec3 sky(vec3 d) {
  if (uSky < 0.5) return vec3(0.0);
  vec3 c = textureCube(tSky, d).rgb;
  return uSky > 1.5 ? c * c * 4.0 : c;
}

// light given off where a ray crosses the disk plane; rgb premultiplied, a = cover
vec4 disk(vec3 p, vec3 dir) {
  float r = length(p.xz);
  float psi = atan(-p.z, p.x);
  float k1 = mod(uTime, FLOW_T) / FLOW_T;
  float k2 = fract(k1 + 0.5);
  float w = SPIN * pow(3.0 / r, 1.5);
  float a1 = psi - w * k1 * FLOW_T;
  float a2 = psi - w * k2 * FLOW_T;
  float w1 = 1.0 - abs(2.0 * k1 - 1.0);
  vec3 emit = vec3(0.0);
  float alpha = 0.0;
  if (r >= R_IN && r <= R_OUT) {
    float b = (1.0 - sqrt(3.0 / r)) / (r * r * r) / BMAX;
    float edge = smoothstep(R_IN, R_IN + 0.35, r) * (1.0 - smoothstep(R_OUT - 2.5, R_OUT, r));
    float n = mix(streak(r, a2, 17.0), streak(r, a1, 0.0), w1);
    float dust = mix(speck(r, a2, 5.0), speck(r, a1, 0.0), w1);
    float beta = sqrt(0.5 / r);
    vec3 tang = vec3(-sin(psi), 0.0, -cos(psi));
    float dop = clamp(pow(1.0 + 0.5 * beta * dot(tang, -dir), 3.0), 0.25, 3.0);
    vec3 col = ramp((r - R_IN) / (R_OUT - R_IN));
    col = mix(col, vec3(1.0, 0.9, 0.7), clamp((dop - 1.0) * 0.25, 0.0, 0.3));
    emit = (col * b * EXPOSURE * (0.35 + 1.3 * n * n * 1.4) * dop + vec3(1.0, 0.85, 0.6) * dust * 0.45) * edge;
    alpha = 0.85 * edge;
  }
  for (int i = 0; i < ${NCLUMP}; i++) {
    vec4 c = uClumps[i];
    if (c.w < 0.01) continue;
    float heat = smoothstep(6.0, 1.6, c.x);
    float da = mod(psi - c.y + PI, TAU) - PI;
    vec2 q = vec2((r - c.x) * (1.0 + heat) / c.z, da * c.x / (c.z * (1.0 + 5.0 * heat)));
    float d2 = dot(q, q);
    if (d2 > 9.0) continue;
    float m = exp(-d2 * 1.6) * c.w;
    vec3 rock = mix(vec3(0.09, 0.065, 0.045), vec3(0.42, 0.08, 0.02), heat) * (0.2 + 0.8 * heat);
    float rim = exp(-d2 * 0.9) * clamp(-q.x, 0.0, 1.5) * c.w;
    emit = mix(emit, rock, clamp(m * 1.1, 0.0, 1.0)) + mix(vec3(1.0, 0.82, 0.48), vec3(1.0, 0.36, 0.12), heat) * rim * 1.5;
    alpha = max(alpha, clamp(m * 1.2, 0.0, 0.95));
  }
  return vec4(emit, alpha);
}

void main() {
  vec2 ndc = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec3 x = uCamPos;
  vec3 v = normalize(uFwd + ndc.x * uTan.x * uRight + ndc.y * uTan.y * uUp);
  // far out: fly straight to the edge of the bent region, or straight past it
  if (length(x) > R_ESC) {
    float b = dot(x, v);
    float disc = b * b - (dot(x, x) - R_ESC * R_ESC);
    if (disc <= 0.0 || b > 0.0) {
      gl_FragColor = vec4(sky(v), 1.0);
      return;
    }
    x += v * (-b - sqrt(disc)) * 0.999;
  }
  vec3 hv = cross(x, v);
  float h2 = dot(hv, hv);
  float r0 = length(x);
  vec3 a = -1.5 * h2 * x / (r0 * r0 * r0 * r0 * r0);
  vec3 col = vec3(0.0);
  float trans = 1.0;
  int end = 0;
  for (int i = 0; i < ${MAX_STEPS}; i++) {
    float r = length(x);
    if (r < 1.0) { end = 1; break; }
    if (r > R_ESC && dot(x, v) > 0.0) { end = 2; break; }
    float dt = clamp(DT_K * r, DT_MIN, DT_MAX);
    vec3 nx = x + v * dt + 0.5 * a * dt * dt;
    float nr = length(nx);
    vec3 na = -1.5 * h2 * nx / (nr * nr * nr * nr * nr);
    v += 0.5 * (a + na) * dt;
    if ((x.y > 0.0) != (nx.y > 0.0)) {
      vec3 p = mix(x, nx, x.y / (x.y - nx.y));
      float pr = length(p.xz);
      if (pr > 1.0 && pr <= R_OUT) {
        vec4 d = disk(p, normalize(v));
        col += trans * d.rgb;
        trans *= 1.0 - d.a;
        if (trans < 0.02) { end = 3; break; }
      }
    }
    x = nx;
    a = na;
  }
  if (end == 2 || (end == 0 && length(x) > 20.0)) col += trans * sky(normalize(v));
  gl_FragColor = vec4(col, 1.0);
}`;

// bloom: bright parts only, soft knee
const BRIGHT = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uOut;
uniform float uThr;
void main() {
  vec3 c = texture2D(tSrc, gl_FragCoord.xy / uOut).rgb;
  float L = max(c.r, max(c.g, c.b));
  float knee = uThr * 0.5;
  float s = clamp(L - uThr + knee, 0.0, 2.0 * knee);
  s = s * s / (4.0 * knee + 1e-4);
  gl_FragColor = vec4(c * max(s, L - uThr) / max(L, 1e-4), 1.0);
}`;

// bloom: halve the size
const DOWN = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform vec2 uOut;
void main() {
  vec2 uv = gl_FragCoord.xy / uOut;
  vec3 s = texture2D(tSrc, uv).rgb * 4.0;
  s += texture2D(tSrc, uv + uTexel * vec2(-1.0, -1.0)).rgb;
  s += texture2D(tSrc, uv + uTexel * vec2(1.0, -1.0)).rgb;
  s += texture2D(tSrc, uv + uTexel * vec2(-1.0, 1.0)).rgb;
  s += texture2D(tSrc, uv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(s / 8.0, 1.0);
}`;

// bloom: double the size and add this level
const UP = /* glsl */ `
precision highp float;
uniform sampler2D tSrc;
uniform sampler2D tAdd;
uniform vec2 uTexel;
uniform vec2 uOut;
void main() {
  vec2 uv = gl_FragCoord.xy / uOut;
  vec3 s = texture2D(tSrc, uv + uTexel * vec2(-2.0, 0.0)).rgb;
  s += texture2D(tSrc, uv + uTexel * vec2(2.0, 0.0)).rgb;
  s += texture2D(tSrc, uv + uTexel * vec2(0.0, -2.0)).rgb;
  s += texture2D(tSrc, uv + uTexel * vec2(0.0, 2.0)).rgb;
  s += 2.0 * texture2D(tSrc, uv + uTexel * vec2(-1.0, -1.0)).rgb;
  s += 2.0 * texture2D(tSrc, uv + uTexel * vec2(1.0, -1.0)).rgb;
  s += 2.0 * texture2D(tSrc, uv + uTexel * vec2(-1.0, 1.0)).rgb;
  s += 2.0 * texture2D(tSrc, uv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(s / 12.0 + texture2D(tAdd, uv).rgb, 1.0);
}`;

// tone map, gloom, grain, and the opening's terminal, collapse and warp
const COMPOSITE = /* glsl */ `
precision highp float;
uniform sampler2D tTrace;
uniform sampler2D tBloom;
uniform sampler2D tSnap;
uniform vec2 uOut;
uniform float uAspect;
uniform float uTime;
uniform float uBloomK;
uniform float uExposure;
uniform float uBloomMix; // share of bloom in this picture
uniform float uSnapOn;
uniform vec4 uI1;        // pull, sx, sy, flash
uniform vec4 uI2;        // snap, scene, streak, grain

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

// ACES that keeps the gold instead of bleaching to white
vec3 tone(vec3 x) {
  float L = max(dot(x, vec3(0.2126, 0.7152, 0.0722)), 1e-5);
  float m = aces(vec3(L)).r;
  vec3 keep = min(x * (m / L), vec3(1.0));
  return mix(aces(x), keep, 0.6);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uOut;
  vec2 c = uv - 0.5;
  vec3 hdr = vec3(0.0);
  float streak = uI2.z;
  if (streak > 0.001) {
    float j = hash12(gl_FragCoord.xy);
    for (int k = 0; k < 16; k++) {
      vec2 q = 0.5 + c * (1.0 - streak * 0.45 * (float(k) + j) / 16.0);
      hdr += texture2D(tTrace, q).rgb + texture2D(tBloom, q).rgb * uBloomK * uBloomMix;
    }
    hdr *= (1.0 + streak * 0.8) / 16.0;
  } else {
    hdr = texture2D(tTrace, uv).rgb + texture2D(tBloom, uv).rgb * uBloomK * uBloomMix;
  }
  vec3 col = tone(hdr * uExposure);
  vec2 pc = c * vec2(uAspect, 1.0);
  float r = length(pc) / length(vec2(uAspect, 1.0) * 0.5);
  col *= 1.0 - 0.7 * smoothstep(0.25, 1.05, r);
  float L = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(L), col, mix(0.5, 1.0, smoothstep(0.0, 0.15, L)));
  col += vec3(0.043, 0.059, 0.086) * 0.05 * (1.0 - smoothstep(0.0, 0.25, L));
  col *= uI2.y;
  if (uI2.x > 0.5) {
    float pull = uI1.x;
    float shrink = max(0.02, 1.0 - 0.9 * pow(pull, 1.6));
    float ang = pull * pull * 6.0 / (length(pc) + 0.15);
    vec2 q = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * pc / (vec2(uI1.y, uI1.z) * shrink);
    vec2 suv = q / vec2(uAspect, 1.0) + 0.5;
    float inside = step(0.0, suv.x) * step(suv.x, 1.0) * step(0.0, suv.y) * step(suv.y, 1.0);
    float ink = uSnapOn > 0.5 ? dot(texture2D(tSnap, suv).rgb, vec3(0.3333)) : 0.12;
    vec3 crt = vec3(0.45, 1.0, 0.62) * (0.04 + ink) * inside * (1.0 + 3.0 * uI1.w);
    float glow = exp(-pow(pc.y / (uI1.z * 0.5 + 0.006), 2.0)) * exp(-pow(pc.x / (uI1.y * uAspect * 0.5 + 0.01), 2.0));
    col = crt + vec3(1.0, 0.95, 0.85) * uI1.w * glow * 1.4;
  }
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  col += (hash12(gl_FragCoord.xy + fract(uTime) * 97.0) - 0.5) * 0.05 * uI2.w;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

// per cell: average colour, and its brightest point in alpha
const CELLS = /* glsl */ `
precision highp float;
uniform sampler2D tGraded;
uniform vec2 uCells;
uniform vec2 uCellUv;
void main() {
  vec2 cell = vec2(floor(gl_FragCoord.x), uCells.y - 1.0 - floor(gl_FragCoord.y));
  vec3 sum = vec3(0.0);
  float hi = 0.0;
  for (int j = 0; j < 4; j++)
    for (int i = 0; i < 4; i++) {
      vec2 p = (cell + (vec2(float(i), float(j)) + 0.5) / 4.0) * uCellUv;
      vec3 c = texture2D(tGraded, vec2(p.x, 1.0 - p.y)).rgb;
      sum += c;
      hi = max(hi, dot(c, vec3(0.2126, 0.7152, 0.0722)));
    }
  gl_FragColor = vec4(sum / 16.0, hi);
}`;

// glyphs from each cell's average colour, with the bloom glowing through
const ASCII = /* glsl */ `
precision highp float;
uniform sampler2D tCells;
uniform sampler2D tBloom;
uniform sampler2D tAtlas;
uniform vec2 uCells;
uniform vec2 uCellPx;
uniform vec2 uViewPx;
uniform float uGlow;
uniform float uAspect;
uniform float uFloor; // darkest level that still gets a glyph
void main() {
  vec2 p = vec2(gl_FragCoord.x, uViewPx.y - gl_FragCoord.y) / uCellPx;
  vec2 cell = floor(p);
  vec2 inCell = fract(p);
  vec4 cc = texture2D(tCells, (vec2(cell.x, uCells.y - 1.0 - cell.y) + 0.5) / uCells);
  vec3 c = cc.rgb;
  float L = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), cc.a * 0.7);
  float g = pow(clamp((L - uFloor) / (1.0 - uFloor), 0.0, 1.0), 1.15);
  float idx = floor(g * ${RAMP.length - 1}.0 + 0.5);
  float ink = texture2D(tAtlas, vec2((idx + inCell.x) / ${RAMP.length}.0, 1.0 - inCell.y)).r;
  vec3 tint = c / max(max(c.r, max(c.g, c.b)), 1e-4);
  vec3 col = tint * ink * (0.6 + 0.9 * g);
  vec2 uv = gl_FragCoord.xy / uViewPx;
  float r = length((uv - 0.5) * vec2(uAspect, 1.0)) / length(vec2(uAspect, 1.0) * 0.5);
  col += (1.0 - exp(-texture2D(tBloom, uv).rgb * uGlow)) * (1.0 - 0.7 * smoothstep(0.25, 1.05, r));
  gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
}`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// White glyphs on black, one cell each, at twice the drawn size
export async function glyphAtlas(THREE, dpr) {
  try {
    await Promise.race([document.fonts?.load('16px "JetBrains Mono"'), wait(1500)]);
  } catch {
    // font stays the fallback monospace
  }
  const F = Math.round(16 * dpr);
  const gw = Math.ceil(F * SHAPE.cells.charW);
  const gh = Math.ceil(F * SHAPE.cells.line);
  const c = document.createElement('canvas');
  c.width = gw * RAMP.length;
  c.height = gh;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.font = `${F}px "JetBrains Mono", ui-monospace, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [...RAMP].forEach((ch, i) => g.fillText(ch, i * gw + gw / 2, gh / 2 + F * 0.04));
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

// Builds the passes; render(frame) draws one frame to the canvas
export function createSpaceRenderer(THREE, renderer, { sky = null, atlas = null, float = true } = {}) {
  const hdr = float && renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const ldr = hdr === THREE.UnsignedByteType;
  const rt = (type) =>
    new THREE.WebGLRenderTarget(1, 1, { type, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
  const trace = rt(hdr);
  const graded = rt(THREE.UnsignedByteType);
  const cells = new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
  const down = Array.from({ length: LEVELS }, () => rt(hdr));
  const up = Array.from({ length: LEVELS - 1 }, () => rt(hdr));
  const quad = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(quad);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const v2 = () => new THREE.Vector2();
  const v3 = () => new THREE.Vector3();
  const mat = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false });

  const uT = {
    uRes: { value: v2() },
    uTan: { value: v2() },
    uCamPos: { value: v3() },
    uRight: { value: v3() },
    uUp: { value: v3() },
    uFwd: { value: v3() },
    uTime: { value: 0 },
    uClumps: { value: Array.from({ length: NCLUMP }, () => new THREE.Vector4()) },
    tSky: { value: sky?.texture ?? null },
    uSky: { value: sky ? (sky.encoded ? 2 : 1) : 0 },
  };
  const uB = { tSrc: { value: null }, uOut: { value: v2() }, uThr: { value: ldr ? 0.6 : 1.2 } };
  const uD = { tSrc: { value: null }, uTexel: { value: v2() }, uOut: { value: v2() } };
  const uU = { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: v2() }, uOut: { value: v2() } };
  const uC = {
    tTrace: { value: trace.texture },
    tBloom: { value: up[0].texture },
    tSnap: { value: null },
    uOut: { value: v2() },
    uAspect: { value: 1 },
    uTime: { value: 0 },
    uBloomK: { value: ldr ? 0.22 : 0.1 },
    uExposure: { value: ldr ? 0.9 : 0.55 },
    uBloomMix: { value: 1 },
    uSnapOn: { value: 0 },
    uI1: { value: new THREE.Vector4() },
    uI2: { value: new THREE.Vector4() },
  };
  const uX = { tGraded: { value: graded.texture }, uCells: { value: v2() }, uCellUv: { value: v2() } };
  const uA = {
    tCells: { value: cells.texture },
    uCells: { value: v2() },
    tBloom: { value: up[0].texture },
    tAtlas: { value: atlas },
    uCellPx: { value: v2() },
    uViewPx: { value: v2() },
    uGlow: { value: 0.25 },
    uAspect: { value: 1 },
    uFloor: { value: 0.16 },
  };
  const mTrace = mat(TRACE, uT);
  const mBright = mat(BRIGHT, uB);
  const mDown = mat(DOWN, uD);
  const mUp = mat(UP, uU);
  const mComp = mat(COMPOSITE, uC);
  const mCells = mat(CELLS, uX);
  const mAscii = mat(ASCII, uA);
  const pass = (m, target) => {
    mesh.material = m;
    renderer.setRenderTarget(target);
    renderer.render(scene, ortho);
  };

  let W = 1;
  let H = 1;
  let dpr = 1;
  let scale = 0.75;
  let used = { w: 1, h: 1 };
  const buf = v2();

  // trace size for the view; ASCII needs at most 4×4 rays per cell
  function sizeFor(ascii) {
    const d = Math.min(dpr, 1.5);
    let w = Math.ceil(W * d * scale);
    let h = Math.ceil(H * d * scale);
    if (ascii) {
      w = Math.min(w, 4 * Math.ceil(W / CW));
      h = Math.min(h, 4 * Math.ceil(H / CH));
    }
    return { w: Math.max(1, w), h: Math.max(1, h) };
  }

  // resizes the trace and bloom targets
  function fit({ w, h }) {
    if (trace.width === w && trace.height === h) return;
    trace.setSize(w, h);
    graded.setSize(w, h);
    let bw = Math.max(1, Math.ceil(w / 2));
    let bh = Math.max(1, Math.ceil(h / 2));
    for (let i = 0; i < LEVELS; i++) {
      down[i].setSize(bw, bh);
      if (i < LEVELS - 1) up[i].setSize(bw, bh);
      bw = Math.max(1, Math.ceil(bw / 2));
      bh = Math.max(1, Math.ceil(bh / 2));
    }
  }

  function bloom() {
    uB.tSrc.value = trace.texture;
    uB.uOut.value.set(down[0].width, down[0].height);
    pass(mBright, down[0]);
    for (let i = 1; i < LEVELS; i++) {
      uD.tSrc.value = down[i - 1].texture;
      uD.uTexel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height);
      uD.uOut.value.set(down[i].width, down[i].height);
      pass(mDown, down[i]);
    }
    for (let i = LEVELS - 2; i >= 0; i--) {
      const src = i === LEVELS - 2 ? down[LEVELS - 1] : up[i + 1];
      uU.tSrc.value = src.texture;
      uU.tAdd.value = down[i].texture;
      uU.uTexel.value.set(1 / src.width, 1 / src.height);
      uU.uOut.value.set(up[i].width, up[i].height);
      pass(mUp, up[i]);
    }
  }

  function render({ t = 0, cam, tan, clumps, ascii = false, intro, snap = null }) {
    const glyphs = Boolean(ascii && atlas) && intro.phase !== 'pull' && intro.phase !== 'off';
    used = sizeFor(Boolean(ascii && atlas));
    fit(used);
    const prev = renderer.getRenderTarget();
    if (intro.scene > 0) {
      uT.uRes.value.set(used.w, used.h);
      uT.uTan.value.set(tan[0], tan[1]);
      uT.uCamPos.value.fromArray(cam.pos);
      uT.uRight.value.fromArray(cam.right);
      uT.uUp.value.fromArray(cam.up);
      uT.uFwd.value.fromArray(cam.fwd);
      uT.uTime.value = t / 1000;
      uT.uClumps.value.forEach((v, i) => v.fromArray(clumps, i * 4));
      pass(mTrace, trace);
      bloom();
    }
    renderer.getDrawingBufferSize(buf);
    uC.uOut.value.set(glyphs ? used.w : buf.x, glyphs ? used.h : buf.y);
    uC.uAspect.value = W / H;
    uC.uTime.value = t / 1000;
    uC.tSnap.value = snap;
    uC.uSnapOn.value = snap ? 1 : 0;
    uC.uI1.value.set(intro.pull, intro.sx, intro.sy, intro.flash);
    uC.uI2.value.set(intro.snap, intro.scene, intro.streak, glyphs ? 0 : 1);
    uC.uBloomMix.value = glyphs ? 0.35 : 1;
    if (glyphs) {
      pass(mComp, graded);
      const cols = Math.ceil(W / CW);
      const rows = Math.ceil(H / CH);
      if (cells.width !== cols || cells.height !== rows) cells.setSize(cols, rows);
      uX.uCells.value.set(cols, rows);
      uX.uCellUv.value.set(CW / W, CH / H);
      pass(mCells, cells);
      uA.uCells.value.set(cols, rows);
      const px = renderer.getPixelRatio();
      uA.uCellPx.value.set(CW * px, CH * px);
      uA.uViewPx.value.set(buf.x, buf.y);
      uA.uAspect.value = W / H;
      uA.uFloor.value = 0.16 + 0.3 * intro.streak;
      pass(mAscii, null);
    } else pass(mComp, null);
    renderer.setRenderTarget(prev);
  }

  // linear HDR of the last trace, top row first
  function readTrace() {
    const w = trace.width;
    const h = trace.height;
    const n = w * h * 4;
    let raw;
    if (ldr) {
      const b = new Uint8Array(n);
      renderer.readRenderTargetPixels(trace, 0, 0, w, h, b);
      raw = Float32Array.from(b, (x) => x / 255);
    } else {
      const half = new Uint16Array(n);
      renderer.readRenderTargetPixels(trace, 0, 0, w, h, half);
      raw = Float32Array.from(half, (x) => THREE.DataUtils.fromHalfFloat(x));
    }
    const data = new Float32Array(n);
    const line = w * 4;
    for (let r = 0; r < h; r++) data.set(raw.subarray((h - 1 - r) * line, (h - r) * line), r * line);
    return { w, h, data };
  }

  return {
    get traceSize() {
      return { ...used };
    },
    setSize(w, h, ratio = 1) {
      W = Math.max(1, w);
      H = Math.max(1, h);
      dpr = ratio;
      renderer.setPixelRatio(Math.min(ratio, 2));
      renderer.setSize(W, H, false);
    },
    setScale(s) {
      scale = s;
    },
    render,
    readTrace,
    dispose() {
      quad.dispose();
      [mTrace, mBright, mDown, mUp, mComp, mCells, mAscii].forEach((m) => m.dispose());
      [trace, graded, cells, ...down, ...up].forEach((t) => t.dispose());
    },
  };
}
