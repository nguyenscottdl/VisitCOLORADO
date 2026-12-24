// The passes over the drawn frame: the bent view alone, or the terminal's look, each dot's colour stepped per channel through an ordered dither, then CRT scanlines and a rolling refresh bar

import { frostMap } from './frost.js';
import { LENS, LENS_GLSL } from './lens.js';

// what the cold does to the view: ice ferns from the borders, colour draining away, your breath, and the dark closing in
const COLD_GLSL = /* glsl */ `
uniform sampler2D tFrost;
uniform float uFrost;
uniform vec2 uBreath;
uniform float uDark;
uniform vec3 uAirCol;
vec2 iceBend(vec2 seen) {
  if (uFrost <= 0.0) return vec2(0.0);
  float a = texture2D(tFrost, seen).r;
  float lim = 1.04 - 0.8 * uFrost;
  vec2 g = vec2(a - texture2D(tFrost, seen + vec2(0.0016, 0.0)).r, a - texture2D(tFrost, seen + vec2(0.0, 0.0028)).r);
  return 0.02 * g * smoothstep(lim - 0.1, lim, a);
}
vec3 iced(vec3 c, vec2 seen) {
  if (uBreath.y > 0.0) {
    vec2 p = (seen - vec2(0.5, 0.2 * uBreath.x - 0.04)) * vec2(uLens.x, 1.0) / (0.12 + 0.34 * uBreath.x);
    float n = texture2D(tFrost, seen * vec2(0.8, 0.6) - vec2(0.0, 0.22 * uBreath.x)).b;
    float puff = smoothstep(1.0, 0.0, length(p) + 0.9 * (n - 0.5)) * smoothstep(0.0, 0.12, uBreath.x) * (1.0 - uBreath.x) * uBreath.y;
    c = mix(c, uAirCol, 0.5 * puff);
  }
  if (uFrost > 0.0) {
    vec3 m = texture2D(tFrost, seen).rgb;
    float lim = 1.04 - 0.8 * uFrost;
    c = mix(c, dot(c, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.84, 0.99, 1.08), 0.5 * uFrost);
    float fern = smoothstep(lim - 0.03, lim + 0.05, m.r);
    float haze = smoothstep(lim - 0.12, lim + 0.4, m.g + 0.12 * (m.b - 0.5));
    float glint = clamp(m.r - texture2D(tFrost, seen + vec2(-0.0012, 0.002)).r, 0.0, 1.0) * fern;
    c = mix(c, uAirCol, clamp(0.55 * fern * (0.55 + 0.6 * m.b) + 0.6 * haze, 0.0, 0.9)) + uAirCol * 0.3 * glint;
  }
  if (uDark > 0.0) {
    float far = length((seen - 0.5) * vec2(1.0, 1.5));
    float open = 1.35 * (1.0 - uDark);
    c *= (1.0 - smoothstep(open - 0.45, open, far)) * (1.0 - uDark * uDark);
  }
  return c;
}`;

// how much closer the steps lie in the dark: 1 is even
const STEP = 1.6;
// per dot: its colour pushed to one of a few steps per channel by an 8 × 8 Bayer threshold; every other row of dots faintly dimmed, and a bright bar rolling down every 4.5 s
const DITHER = (levels) => /* glsl */ `
precision highp float;
uniform sampler2D tFrame;
uniform vec2 uViewPx;
uniform float uPx;
uniform float uFlat;
uniform float uTime;
uniform float uRoll;
${LENS_GLSL}
${COLD_GLSL}
float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}
float bayer8(vec2 a) {
  return bayer2(0.25 * a) * 0.0625 + bayer2(0.5 * a) * 0.25 + bayer2(a);
}
void main() {
  vec2 cell = floor(gl_FragCoord.xy / uPx);
  vec2 seen = (cell + 0.5) * uPx / uViewPx;
  vec3 c = iced(texture2D(tFrame, lensAt(seen) + iceBend(seen)).rgb, seen) * lensRim(seen);
  float t = bayer8(cell) + 0.5 / 64.0;
  // the steps lie closer together in the dark, and the dots still average to the colour under them
  vec3 k0 = min(floor(pow(clamp(c, 0.0, 1.0), vec3(${(1 / STEP).toFixed(4)})) * ${levels - 1}.0), ${levels - 2}.0);
  vec3 lo = pow(k0 / ${levels - 1}.0, vec3(${STEP.toFixed(1)}));
  vec3 hi = pow((k0 + 1.0) / ${levels - 1}.0, vec3(${STEP.toFixed(1)}));
  vec3 q = mix(lo, hi, step(1.0, (clamp(c, 0.0, 1.0) - lo) / (hi - lo) + t));
  // big blocks: each the mean of what lies in it, hardly dithered
  if (uFlat > 0.0) {
    vec2 k = 0.27 * uPx / uViewPx;
    vec3 m = c + texture2D(tFrame, seen + k).rgb + texture2D(tFrame, seen - k).rgb + texture2D(tFrame, seen + vec2(k.x, -k.y)).rgb + texture2D(tFrame, seen + vec2(-k.x, k.y)).rgb;
    q = mix(m * 0.24 + 0.012 * vec3(0.7, 1.0, 1.05), q, 0.12);
  }
  float scan = mod(cell.y, 2.0) < 0.5 ? 1.0 : 0.92;
  float dy = gl_FragCoord.y / uViewPx.y - (1.0 - fract(uTime / 4.5));
  dy -= floor(dy + 0.5);
  float bar = uRoll * exp(-dy * dy / 0.005);
  gl_FragColor = vec4(min(q * mix(scan, 1.0, 0.7 * bar) * (1.0 + 0.08 * bar), 1.0), 1.0);
}`;

// the bent view with no dither
const BENT = /* glsl */ `
precision highp float;
uniform sampler2D tFrame;
uniform vec2 uViewPx;
${LENS_GLSL}
${COLD_GLSL}
void main() {
  vec2 seen = gl_FragCoord.xy / uViewPx;
  // read near texel centres, so the magnified middle stays crisp
  vec2 p = (lensAt(seen) + iceBend(seen)) * uViewPx - 0.5;
  vec2 f = clamp((fract(p) - 0.5) * 2.5 + 0.5, 0.0, 1.0);
  gl_FragColor = vec4(iced(texture2D(tFrame, (floor(p) + f + 0.5) / uViewPx).rgb, seen) * lensRim(seen), 1.0);
}`;

// px: block size in CSS px, levels: steps per colour channel
export function createDither(THREE, renderer, { px = 2, levels = 5 } = {}) {
  const buf = new THREE.Vector2();
  const frame = new THREE.FramebufferTexture(1, 1);
  frame.minFilter = frame.magFilter = THREE.LinearFilter;
  const uniforms = { tFrame: { value: frame }, uViewPx: { value: new THREE.Vector2() }, uPx: { value: 1 }, uFlat: { value: 0 }, uTime: { value: 0 }, uRoll: { value: 0 }, uLens: { value: new THREE.Vector3(1, 0, 0) }, tFrost: { value: null }, uFrost: { value: 0 }, uBreath: { value: new THREE.Vector2() }, uDark: { value: 0 }, uAirCol: { value: new THREE.Vector3(0.8, 0.86, 0.9) } };
  // the ferns, drawn once
  const ferns = () => {
    if (uniforms.tFrost.value) return;
    const tex = new THREE.CanvasTexture(frostMap());
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
    uniforms.tFrost.value = tex;
  };
  const pass = (fragmentShader) => new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const dotted = pass(DITHER(levels));
  const bent = pass(BENT);
  const geo = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(geo, dotted);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const cam = new THREE.Camera();
  return {
    // builds both passes now, so neither stutters at its first draw
    async compile() {
      ferns();
      for (const m of [dotted, bent]) {
        quad.material = m;
        await renderer.compileAsync(scene, cam);
      }
    },
    // redraws what is on the canvas now: as dither dots unless dots is off, bent by as much of the lens as lens says, 0..1; t in ms, still holds the refresh bar off; cold: { frost, breath, dark } 0..1 each, air the colour ice and breath take; grain: bigger dots, in CSS px
    over({ t = 0, still = false, dots = true, lens = 0, cold = null, air = null, grain = 0 } = {}) {
      const { frost = 0, breath = 0, dark = 0 } = cold ?? {};
      if (frost > 0 || breath > 0) ferns();
      uniforms.uFrost.value = frost;
      uniforms.uDark.value = dark;
      const age = ((t / 3600) % 1) / 0.6;
      uniforms.uBreath.value.set(age, still || age >= 1 ? 0 : breath);
      if (air) uniforms.uAirCol.value.set(...air);
      quad.material = dots ? dotted : bent;
      renderer.getDrawingBufferSize(buf);
      if (frame.image.width !== buf.x || frame.image.height !== buf.y) {
        frame.image.width = buf.x;
        frame.image.height = buf.y;
        frame.dispose();
      }
      // three copies into whichever texture unit was used last, so go back to the frame's own
      renderer.state.activeTexture(renderer.getContext().TEXTURE0);
      renderer.copyFramebufferToTexture(frame);
      uniforms.uViewPx.value.copy(buf);
      uniforms.uPx.value = Math.max(1, Math.round((grain || px) * renderer.getPixelRatio()));
      uniforms.uFlat.value = grain ? 1 : 0;
      uniforms.uTime.value = t / 1000;
      uniforms.uRoll.value = still ? 0 : 1;
      uniforms.uLens.value.set(buf.x / buf.y, LENS.bend * lens, LENS.rim * lens);
      const auto = renderer.autoClear;
      renderer.autoClear = true;
      renderer.setRenderTarget(null);
      renderer.render(scene, cam);
      renderer.autoClear = auto;
    },
    dispose() {
      frame.dispose();
      uniforms.tFrost.value?.dispose();
      dotted.dispose();
      bent.dispose();
      geo.dispose();
    },
  };
}
