// CRT screen: Three.js pass that curves the text canvas and adds the tube effects

import * as THREE from 'three';
import { showFlat, hideFlat } from './flat.js';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D tex;
uniform vec2 px;       // one texel
uniform float time;    // ms
uniform float flicker; // 0 with reduced motion
uniform float power;   // power-on, 0..1
uniform vec2 aspect;   // screen shape
uniform float scale;   // device px per CSS px
varying vec2 vUv;

// barrel curve
vec2 curve(vec2 uv) {
  vec2 c = (uv * 2.0 - 1.0) * aspect;
  c.x *= 1.0 + 0.12 * c.y * c.y;
  c.y *= 1.0 + 0.12 * c.x * c.x;
  c = c / aspect * 1.02;
  return c * 0.5 + 0.5;
}

void main() {
  vec2 uv = curve(vUv);
  vec2 e = smoothstep(vec2(0.0), px * 3.0, uv) * smoothstep(vec2(0.0), px * 3.0, 1.0 - uv);
  float inside = e.x * e.y;

  // red/blue fringe toward the edges
  vec2 fringe = (uv - 0.5) * 0.002;
  vec3 col = vec3(texture2D(tex, uv + fringe).r, texture2D(tex, uv).g, texture2D(tex, uv - fringe).b);

  // glow around the letters
  vec3 near = texture2D(tex, uv + vec2(px.x * 2.0, 0.0)).rgb
            + texture2D(tex, uv - vec2(px.x * 2.0, 0.0)).rgb
            + texture2D(tex, uv + vec2(0.0, px.y * 2.0)).rgb
            + texture2D(tex, uv - vec2(0.0, px.y * 2.0)).rgb;
  vec2 d = px * 5.0;
  vec2 q = px * 3.54;
  vec3 far = texture2D(tex, uv + vec2(d.x, 0.0)).rgb + texture2D(tex, uv - vec2(d.x, 0.0)).rgb
           + texture2D(tex, uv + vec2(0.0, d.y)).rgb + texture2D(tex, uv - vec2(0.0, d.y)).rgb
           + texture2D(tex, uv + q).rgb + texture2D(tex, uv - q).rgb
           + texture2D(tex, uv + vec2(q.x, -q.y)).rgb + texture2D(tex, uv - vec2(q.x, -q.y)).rgb;
  col += near * 0.05 + far * 0.03;

  // lit green glass behind the text
  float r = length((vUv - 0.5) * 2.0 * aspect);
  col += mix(vec3(0.008, 0.020, 0.013), vec3(0.024, 0.070, 0.042), 1.0 - smoothstep(0.0, 1.3, r));

  vec2 v = uv * (1.0 - uv);
  col *= 0.8 + 0.2 * clamp(pow(16.0 * v.x * v.y, 0.25), 0.0, 1.0);

  // grain
  float n = fract(sin(dot(floor(gl_FragCoord.xy / scale) + floor(time * 0.03 * flicker), vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - 0.5) * 0.018;

  // light flicker
  col *= 1.0 + flicker * 0.03 * sin(time * 0.06);
  col = clamp(col, 0.0, 1.0);

  // refresh bar rolling down every 2.6 s: a dark band behind a bright edge
  float k = fract(time / 2600.0 - (1.0 - uv.y));
  float dark = smoothstep(0.0, 0.02, k) * (1.0 - smoothstep(0.08, 0.14, k));
  float edge = exp(-pow(min(k, 1.0 - k) * 120.0, 2.0));
  col *= (1.0 - 0.25 * flicker * dark) * (1.0 + 0.06 * flicker * edge);

  // scanlines every 3 CSS px
  col *= mod(gl_FragCoord.y / scale, 3.0) < 2.0 ? 1.0 : 0.42;

  // glass reflection, top left
  float sheen = pow(clamp(1.0 - length((vUv - vec2(0.2, 0.84)) * vec2(1.5, 2.6)), 0.0, 1.0), 2.0);
  col += vec3(0.62, 0.8, 0.7) * 0.02 * sheen;

  float open = max(power * power, 0.004) * 0.5;
  float lit = 1.0 - smoothstep(open, open + 0.004, abs(vUv.y - 0.5));
  col = (col + (1.0 - power) * 0.6) * lit;

  // bezel outside the curve
  gl_FragColor = vec4(mix(vec3(0.028, 0.032, 0.03), clamp(col, 0.0, 1.0), inside), 1.0);
}`;

// Creates the CRT, or the flat screen if WebGL fails
export function createCrt(canvas, source, { reduced = false, gl = true, preserve = false } = {}) {
  let mode = 'flat';
  let renderer = null;
  let tex = null;
  let mat = null;
  let mesh = null;
  let scene = null;
  let cam = null;

  function toFlat() {
    mode = 'flat';
    showFlat(canvas, source);
  }

  function onLost(e) {
    e.preventDefault();
    toFlat();
  }

  if (gl) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: preserve, powerPreference: 'low-power' });
      tex = new THREE.CanvasTexture(source);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      mat = new THREE.ShaderMaterial({
        uniforms: {
          tex: { value: tex },
          px: { value: new THREE.Vector2(1 / Math.max(1, source.width), 1 / Math.max(1, source.height)) },
          time: { value: 0 },
          flicker: { value: reduced ? 0 : 1 },
          power: { value: 1 },
          aspect: { value: new THREE.Vector2(1, 1) },
          scale: { value: 1 },
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        depthTest: false,
        depthWrite: false,
      });
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      scene = new THREE.Scene();
      scene.add(mesh);
      cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      canvas.addEventListener('webglcontextlost', onLost);
      mode = 'gl';
    } catch {
      renderer = null;
      toFlat();
    }
  } else {
    toFlat();
  }

  const api = {
    get mode() {
      return mode;
    },
    // power-on, 0..1
    power: 1,
    // re-upload the text canvas
    update() {
      if (tex) tex.needsUpdate = true;
    },
    // resize to w×h CSS px at dpr
    resize(w, h, dpr = 1) {
      if (mode !== 'gl') return;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      tex.dispose();
      tex.needsUpdate = true;
      mat.uniforms.px.value.set(1 / Math.max(1, source.width), 1 / Math.max(1, source.height));
      const m = Math.max(1, w, h);
      mat.uniforms.aspect.value.set(w / m, h / m);
      mat.uniforms.scale.value = dpr;
    },
    draw(t) {
      if (mode !== 'gl') return;
      mat.uniforms.time.value = t;
      mat.uniforms.power.value = api.power;
      renderer.render(scene, cam);
    },
    destroy() {
      canvas.removeEventListener('webglcontextlost', onLost);
      mesh?.geometry.dispose();
      mat?.dispose();
      tex?.dispose();
      renderer?.dispose();
      hideFlat(canvas, source);
    },
  };
  return api;
}
