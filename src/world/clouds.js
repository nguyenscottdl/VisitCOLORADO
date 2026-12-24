// The entry layer drawn over the frame: heat glow, cloud streaks rushing past, the inside of the storm, the whiteout and the picture switching on

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform float uCloud;
uniform float uWhite;
uniform float uThick;
uniform float uLids;
uniform float uHeat;
uniform float uTime;
uniform vec2 uAspect;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return s;
}

void main() {
  vec2 uv = vUv;
  uv.x += uHeat * 0.004 * sin(uv.y * 60.0 + uTime * 9.0);
  vec2 p = (uv - 0.5) * uAspect;
  float r = max(length(p), 0.02);
  float ang = atan(p.y, p.x);

  // streaks rushing outward, wrapped seamlessly round the circle
  float z = 0.35 / r + uTime * 1.8;
  vec2 q = vec2(cos(ang), sin(ang)) * 3.0;
  float streak = fbm(vec2(q.x * 2.0 + z * 0.15, q.y * 2.0 + z));
  streak = smoothstep(0.35, 0.8, streak);
  float haze = 0.55 + 0.45 * fbm(p * 3.0 + vec2(0.0, uTime * 0.4));
  float cloudA = uCloud * clamp(0.45 * haze + 0.75 * streak * smoothstep(0.05, 0.5, r), 0.0, 1.0);
  vec3 cloudC = mix(vec3(0.62, 0.66, 0.71), vec3(0.93, 0.95, 0.97), streak);

  // heat: an orange glow rising from the bottom edge
  float glow = uHeat * smoothstep(0.45, 0.0, uv.y) * (0.75 + 0.25 * fbm(vec2(uv.x * 6.0, uTime * 2.0)));
  vec3 heatC = vec3(1.0, 0.45, 0.12);

  vec3 c = mix(heatC, cloudC, (cloudA + 1e-4) / (cloudA + glow + 1e-4));
  float a = 1.0 - (1.0 - cloudA) * (1.0 - glow * 0.85);
  // deep in the storm: dark rolling cloud all round, torn by the fall, lit from within now and then
  if (uThick > 0.0) {
    float roll = fbm(p * 1.7 + vec2(0.13 * uTime, -0.9 * uTime)) * 0.6 + 0.4 * fbm(vec2(q.x * 1.3 + z * 0.35, q.y * 1.3 + z * 0.7));
    float beat = floor(uTime * 0.83);
    float flash = step(0.62, hash(vec2(beat, 3.1))) * exp(-9.0 * fract(uTime * 0.83)) * (0.6 + 0.4 * step(0.5, fract(uTime * 0.83 * 11.0)));
    vec2 at = 0.7 * vec2(hash(vec2(beat, 1.0)) - 0.5, hash(vec2(beat, 2.0)) - 0.5) * uAspect;
    vec3 storm = mix(vec3(0.07, 0.11, 0.125), vec3(0.42, 0.53, 0.55), smoothstep(0.25, 0.8, roll)) + vec3(0.35, 0.4, 0.4) * smoothstep(0.5, 0.85, streak) * smoothstep(0.05, 0.6, r);
    storm += vec3(0.55, 0.85, 0.8) * flash * exp(-3.0 * length(p - at)) * (0.4 + roll);
    storm *= 1.0 - 0.45 * smoothstep(0.3, 1.0, r);
    c = mix(c, storm, uThick);
    a = 1.0 - (1.0 - a) * (1.0 - uThick);
  }
  c = mix(c, vec3(0.94, 0.96, 0.98), uWhite);
  a = 1.0 - (1.0 - a) * (1.0 - uWhite);
  // the picture switching on like a tube: a bright line across the middle grows wide, then opens up and down
  if (uLids > 0.0) {
    float open = 1.0 - uLids;
    float wide = smoothstep(0.0, 0.2, open) * 1.02;
    float tall = 0.004 + 1.1 * pow(smoothstep(0.2, 1.0, open), 1.6);
    vec2 d = vec2(abs(vUv.x - 0.5), abs(vUv.y - 0.5)) * 2.0;
    float off = max(step(wide, d.x), step(tall, d.y));
    vec3 lit = vec3(0.8, 0.97, 1.0);
    float edge = exp(-abs(d.y - tall) * 60.0) * step(d.x, wide) * smoothstep(0.0, 0.06, open);
    float flash = (1.0 - off) * (1.0 - smoothstep(0.2, 0.85, open));
    vec3 dead = vec3(0.012, 0.016, 0.018) + lit * 0.9 * edge;
    vec3 on = mix(c * a, lit, flash);
    float la = 1.0 - (1.0 - a) * (1.0 - flash);
    c = mix(on / max(la, 1e-4), dead, off);
    a = mix(la, 1.0, off);
  }
  gl_FragColor = vec4(c, a);
}`;

// The layer: render({ cloud, thick, white, heat, lids, t }) draws over whatever the canvas already shows
export function createClouds(THREE, renderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { uCloud: { value: 0 }, uWhite: { value: 0 }, uThick: { value: 0 }, uLids: { value: 0 }, uHeat: { value: 0 }, uTime: { value: 0 }, uAspect: { value: new THREE.Vector2(1, 1) } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(geo, mat);
  quad.frustumCulled = false;
  scene.add(quad);
  const size = new THREE.Vector2();
  return {
    // cloud, thick (the storm's dark inside), white, heat and lids, how far the picture is off, all 0…1; t in ms
    render({ cloud = 0, thick = 0, white = 0, heat = 0, lids = 0, t = 0 }) {
      if (cloud <= 0 && white <= 0 && heat <= 0 && thick <= 0 && lids <= 0) return;
      renderer.getDrawingBufferSize(size);
      const u = mat.uniforms;
      u.uCloud.value = cloud;
      u.uWhite.value = white;
      u.uThick.value = thick;
      u.uLids.value = lids;
      u.uHeat.value = heat;
      u.uTime.value = t / 1000;
      u.uAspect.value.set(size.x / Math.max(1, size.y), 1);
      const was = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      renderer.autoClear = was;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
