// Fires and smoke: flat painted tongues of flame that turn to the eye and lean with the wind, and soft puffs drifting off chimneys

import { createBrush } from './brush.js';

const PUFFS = 11;
// how wide and high the flames' card is: as big as the fire burns, but within what holds it (wide: half its width, high: the room under its lid)
export function flameSize({ size, wide = Infinity, high = Infinity }, level = 1) {
  const s = size * level ** 0.6;
  const w = Math.min(1.15 * s, wide / 0.57);
  return [w, Math.min(1.5 * s, high + 0.06, wide < Infinity ? 2.4 * w : Infinity)];
}

export function createFires(THREE, { fires, smokes, keep, fogU }) {
  const group = new THREE.Group();
  const uTime = { value: 0 };
  const uBrush = fogU?.uBrush ?? { value: keep(createBrush(THREE)) };
  const uFogCol = fogU?.uFogCol ?? { value: new THREE.Color(0x9aa4ae) };
  const uHaze = fogU?.uHazeD ?? { value: 0 };
  const uGo = { value: new THREE.Vector2(1.5, 0.7) };
  const plane = keep(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0));
  const add = (count, set, material) => {
    const mesh = new THREE.InstancedMesh(plane, keep(material), Math.max(1, count));
    mesh.count = count;
    mesh.frustumCulled = false;
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, set(m, i));
    group.add(mesh);
    return mesh;
  };
  // each flame is three planes at slightly different depths and phases
  const flames = fires.flatMap((f) => [0, 1, 2].map((k) => ({ fire: f, k })));
  const flameAt = (m, i) => {
    const { fire, k } = flames[i];
    const [w, h] = flameSize(fire, fire.level);
    m.makeScale(fire.wide ? 1 : 0, fire.lean ?? 1, k).setPosition(fire.at);
    [m.elements[1], m.elements[2]] = [w, h];
    return m;
  };
  const flame = add(
    flames.length,
    flameAt,
    new THREE.ShaderMaterial({
      uniforms: { uTime, uBrush, uHaze, uGo },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
uniform vec2 uGo;
varying vec2 vP;
varying float vSeed;
varying float vFar;
void main() {
  vec3 at = instanceMatrix[3].xyz;
  float held = instanceMatrix[0].x;
  float wide = instanceMatrix[0].y;
  float high = instanceMatrix[0].z;
  vSeed = at.x * 0.37 + instanceMatrix[2].z * 3.1;
  vP = position.xy;
  vec3 to = normalize(vec3(cameraPosition.x - at.x, 0.0, cameraPosition.z - at.z));
  vec3 right = vec3(to.z, 0.0, -to.x);
  float turn = (instanceMatrix[2].z - 1.0) * mix(0.2, 0.1, held) * min(1.0, wide);
  vec3 p = at + right * (position.x * wide + turn) + vec3(0.0, position.y * high * (1.0 - 0.2 * abs(instanceMatrix[2].z - 1.0)) - 0.08, 0.0) + to * turn;
  // the wind bends the tongues over
  p.xz += uGo * instanceMatrix[1].y * 0.05 * high * position.y * position.y * (1.0 - 0.6 * held);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vFar = -mv.z;
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: /* glsl */ `
uniform float uTime;
uniform float uHaze;
uniform sampler2D uBrush;
varying vec2 vP;
varying float vSeed;
varying float vFar;
void main() {
  float y = vP.y;
  float n = texture2D(uBrush, vec2(y * 0.5 - uTime * 0.85, vP.x * 0.45 + vSeed)).r;
  float n2 = texture2D(uBrush, vec2(y * 0.9 - uTime * 1.4 + 0.4, vP.x * 0.8 + vSeed * 1.7)).r;
  float x = vP.x + 0.16 * y * sin(uTime * 3.1 + vSeed * 5.0 + y * 4.0);
  // a body narrowing upward, its edge torn into tongues
  float body = 1.0 - abs(x) * 2.5 / (0.35 + 0.75 * sqrt(max(0.0, 1.0 - y))) - y * 0.62;
  // it dies out before the edges of its card
  float f = body + 0.62 * (n - 0.5) + 0.3 * (n2 - 0.5) - 0.12 * y - 0.95 * smoothstep(0.62, 0.98, y) - 0.6 * smoothstep(0.36, 0.49, abs(vP.x));
  if (f < 0.08) discard;
  vec3 c = mix(vec3(1.0, 0.24, 0.05), vec3(1.0, 0.62, 0.14), smoothstep(0.12, 0.26, f));
  c = mix(c, vec3(1.0, 0.93, 0.6), smoothstep(0.38, 0.52, f));
  gl_FragColor = vec4(c, smoothstep(0.08, 0.13, f) * exp(-uHaze * vFar));
}`,
    }),
  );
  // a flue draws from its fire: k may be a function that says how much; what goes up one does not also hang over the fire
  const sources = [...smokes.map((s) => ({ of: s, at: s.at, dark: s.dark ?? 0 })), ...fires.filter((f) => !f.flued).map((fire) => ({ fire, at: new THREE.Vector3(), k: 0.75 }))];
  const puffAt = (m, i) => {
    const s = sources[Math.floor(i / PUFFS)];
    if (s.fire) s.at.copy(s.fire.at).y += 0.9;
    return m.makeScale(s.of ? (typeof s.of.k === 'function' ? s.of.k() : s.of.k ?? 1) : s.k * (s.fire.smoke ?? s.fire.level) * (s.fire.decor ? 0.6 : 1), 1 + (s.dark ?? 0), (i % PUFFS) / PUFFS + 0.013 * Math.floor(i / PUFFS)).setPosition(s.at);
  };
  const puff = add(
    sources.length * PUFFS,
    puffAt,
    new THREE.ShaderMaterial({
      uniforms: { uTime, uBrush, uHaze, uFogCol, uGo },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
uniform float uTime;
uniform vec2 uGo;
varying vec2 vP;
varying float vAge;
varying float vSeed;
varying float vFar;
varying float vDark;
void main() {
  vec3 at = instanceMatrix[3].xyz;
  float k = instanceMatrix[0].x;
  vDark = instanceMatrix[1].y - 1.0;
  float age = fract(uTime * 0.055 + instanceMatrix[2].z);
  vAge = age;
  vSeed = instanceMatrix[2].z * 7.0;
  vP = position.xy - vec2(0.0, 0.5);
  float drift = age * age;
  vec3 c = at + vec3(3.5 * uGo.x * drift + 0.5 * sin(vSeed * 3.0) * age, (8.5 * age - 2.0 * drift) / (1.0 + 0.12 * length(uGo)), 3.5 * uGo.y * drift + 0.5 * cos(vSeed * 5.0) * age) * k;
  float size = (0.45 + 3.6 * age) * k;
  vec4 mv = viewMatrix * vec4(c, 1.0);
  float a = vSeed + age * 1.5;
  mv.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * vP * size;
  vFar = -mv.z;
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: /* glsl */ `
uniform sampler2D uBrush;
uniform vec3 uFogCol;
uniform float uHaze;
varying vec2 vP;
varying float vAge;
varying float vSeed;
varying float vFar;
varying float vDark;
void main() {
  float n = texture2D(uBrush, vP * 0.35 + vSeed, 1.5).r;
  float d = length(vP) * 2.0 + 0.5 * (n - 0.5);
  float a = smoothstep(1.0, 0.35, d) * smoothstep(0.0, 0.08, vAge) * pow(1.0 - vAge, 1.4) * (0.5 + 0.35 * vDark);
  if (a < 0.01) discard;
  vec3 c = mix(uFogCol * 1.15 + 0.03, uFogCol, vAge) * (0.9 + 0.25 * n);
  // oil smoke: black, lit from below by its fire while young
  c = mix(c, uFogCol * (0.16 + 0.5 * vAge) * (0.6 + 0.8 * n) + vec3(0.5, 0.16, 0.03) * smoothstep(0.16, 0.0, vAge), max(0.0, vDark));
  // steam over hot water: pale and thin
  if (vDark < 0.0) c = vec3(0.6, 0.68, 0.7) * (0.8 + 0.3 * n);
  gl_FragColor = vec4(c, a * exp(-uHaze * vFar * 0.6));
}`,
    }),
  );
  const m4 = new THREE.Matrix4();
  return {
    group,
    // redraws flames and smoke after a fire's level or place has changed
    refresh() {
      for (const [mesh, set] of [[flame, flameAt], [puff, puffAt]]) {
        for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, set(m4, i));
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    update(s, still, go) {
      if (go) uGo.value.set(go[0], go[1]);
      uTime.value = still ? 2.4 : s;
    },
  };
}
