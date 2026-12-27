// A meteor shower that comes once, on one night: hundreds of coloured streaks out of one point of the sky, and fireballs that break up and light the land
import { DAY } from './sky.js';

// long: seconds it lasts; watched: seconds out under it that count as having seen it
export const SHOWER = { long: 120, watched: 25 };
export const RADIANT = [0.35, 0.78, -0.52].map((v, _, a) => v / Math.hypot(...a));
const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
// a full colour of the wheel, h 0..1
const hue = (h) => [0, 2 / 3, 1 / 3].map((o) => Math.min(1, Math.max(0, Math.abs((((h + o) % 1) + 1) % 1 * 6 - 3) - 1)));

// how thick they fall t seconds in, 0..1
export const strengthAt = (t) => (t < 0 || t > SHOWER.long ? 0 : sm(0, 12, t) * (1 - sm(SHOWER.long - 16, SHOWER.long, t)));

// the fireballs: when each starts, how long it burns, the way it goes round the radiant, where from and how fast in radians, and its colour
export const FIREBALLS = Array.from({ length: 12 }, (_, i) => ({ t: 9 + 8.1 * i + 3.4 * hash(i + 3), life: 2.1 + 1.2 * hash(i + 41), way: 2.4 * i + 0.9 * hash(i + 7), from: 0.22 + 0.35 * hash(i + 13), pace: 0.24 + 0.12 * hash(i + 23), hue: (0.13 + 0.381966 * i) % 1 }));

// the light on the land t seconds in: how strong, and its colour
export function glowAt(t) {
  const all = strengthAt(t);
  if (!all) return { k: 0, colour: [0, 0, 0] };
  const sum = hue(t * 0.043).map((v) => 0.06 * all * (0.4 + 0.6 * v));
  let k = 0.06 * all;
  for (const b of FIREBALLS) {
    const a = t - b.t;
    if (a < 0 || a > b.life + 0.9) continue;
    // it swells as it falls, bursts and is gone
    const on = a < b.life ? 0.6 * sm(0, 0.8 * b.life, a) + 0.4 * sm(0.82 * b.life, b.life, a) : Math.exp(-(a - b.life) * 5) * (1 - sm(0.6, 0.9, a - b.life));
    k += 0.94 * on;
    hue(b.hue).forEach((v, i) => (sum[i] += on * (0.35 + 0.65 * v)));
  }
  const top = Math.max(1e-6, ...sum);
  return { k: Math.min(1, k), colour: sum.map((v) => v / top) };
}

// whose night it is: load and save keep the sky's second it begins at, 0 once it has been seen
export function createShower({ load, save, random = Math.random }) {
  let begins = load();
  let seen = 0;
  let last = null;
  const pick = (s, soonest) => {
    const today = Math.floor(s / DAY);
    let at = (today + soonest + Math.floor(random() * 4) + 0.86 + 0.05 * random()) * DAY;
    if (at < s + 60) at += DAY;
    save((begins = Math.round(at)));
  };
  return {
    // seconds into it at the sky's second s, or null; out: whether you stand under the open sky
    at(s, { out = true } = {}) {
      if (begins === 0) return null;
      if (!Number.isFinite(begins) || begins === null) pick(s, 0);
      const t = s - begins;
      if (t < 0) return void (last = null) ?? null;
      if (t > SHOWER.long) {
        if (seen >= SHOWER.watched) save((begins = 0));
        else pick(s, 1);
        seen = 0;
        return null;
      }
      if (out && last !== null) seen += Math.min(1.5, Math.max(0, s - last));
      last = s;
      return t;
    },
  };
}

const VERT = /* glsl */ `
attribute vec4 aSeed;
attribute vec4 aBall;
attribute vec4 aHow;
uniform float uT;
uniform float uK;
uniform vec3 uR;
uniform float uPx;
varying vec2 vAt;
varying vec4 vLook;
varying vec3 vHead;
varying vec3 vTail;
float h1(float n) {
  return fract(sin(n * 91.3458) * 47453.5453);
}
vec3 wheel(float h) {
  return clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
}
void main() {
  float age;
  float life;
  float way;
  float from;
  float pace;
  float tone;
  float wide;
  float tail;
  float on = 1.0;
  float kind = aHow.x;
  if (kind < 0.5) {
    // the many: each falls again and again, elsewhere every time
    float every = mix(3.4, 6.4, aSeed.x);
    float c = uT / every + aSeed.y;
    float n = floor(c) + aSeed.z * 311.0;
    age = fract(c) * every;
    life = mix(0.6, 1.5, h1(n + 1.7));
    way = 6.28318 * h1(n + 3.1);
    from = mix(0.06, 1.5, sqrt(h1(n + 5.3)));
    pace = mix(0.35, 0.95, h1(n + 7.9)) * (0.4 + 0.6 * smoothstep(0.0, 0.7, from));
    tone = h1(n + 11.3);
    float big = pow(h1(n + 13.7), 5.0);
    wide = mix(0.0085, 0.026, big);
    tail = mix(0.2, 0.62, h1(n + 17.1));
    on = smoothstep(0.0, 0.14, uK * 1.14 - h1(n + 19.9)) * mix(0.95, 1.9, big);
  } else {
    age = uT - aBall.x;
    way = aBall.y;
    from = aBall.z;
    tone = aBall.w;
    pace = aHow.y;
    life = aHow.z;
    wide = aHow.w;
    tail = kind < 1.5 ? 0.62 : kind < 2.5 ? 0.12 : 9.0;
    on = step(0.0, age) * (kind < 1.5 ? 2.2 : kind < 2.5 ? 1.3 : 0.42);
  }
  float burnt = max(0.0, age - life);
  float head = from + pace * min(age, life);
  float end = max(from, head - tail);
  // what a fireball leaves hangs for some seconds, spreading
  float lasts = kind > 2.5 ? 7.0 : kind > 1.5 ? 1.8 : kind > 0.5 ? 3.0 : 1.75;
  float left = max(0.0, 1.0 - burnt / lasts);
  on *= smoothstep(0.0, 0.12, age) * left * left * (1.0 + 2.0 * (1.0 - left));
  if (kind > 2.5) wide *= 0.35 + 0.5 * burnt;
  else wide *= 1.0 + 0.5 * burnt;
  vec3 side = normalize(cross(uR, vec3(0.31, 0.2, 0.93)));
  vec3 up = cross(side, uR);
  vec3 out_ = cos(way) * side + sin(way) * up;
  // it sinks into the haze, all of it at once
  on *= smoothstep(-0.05, 0.38, (cos(head) * uR + sin(head) * out_).y);
  float u = position.x * 0.5 + 0.5;
  float reach = wide * 1.6;
  float at = mix(end - 0.2 * reach, head + reach, u);
  vec3 d = cos(at) * uR + sin(at) * out_;
  vec3 across = cross(d, -sin(at) * uR + cos(at) * out_);
  wide = max(wide, 3.4 * uPx);
  vec3 p = normalize(d + across * position.y * wide) * 7000.0;
  vAt = vec2((at - end) / max(1e-4, head - end), position.y);
  vLook = vec4(on, (at - head) / reach, kind, burnt);
  vec3 hot = wheel(tone);
  vHead = mix(hot, vec3(1.0), kind > 2.5 ? 0.1 : 0.35);
  vTail = wheel(tone + 0.16);
  gl_Position = on > 0.002 ? projectionMatrix * modelViewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAG = /* glsl */ `
varying vec2 vAt;
varying vec4 vLook;
varying vec3 vHead;
varying vec3 vTail;
void main() {
  float u = clamp(vAt.x, 0.0, 1.0);
  float v = abs(vAt.y);
  // narrow at its end, white-hot and round at its head
  // once it has burnt out the glow it left goes from its tail on
  float gone = smoothstep(0.0, 0.35, u - 0.55 * min(1.0, vLook.w) + 0.35 * (1.0 - smoothstep(0.0, 0.4, vLook.w)));
  float body = pow(u, 1.5) * gone * smoothstep(0.06, 0.0, vLook.y);
  float thin = mix(0.05, 0.3, u);
  float core = exp(-v * v / (thin * thin));
  float air = exp(-v * 5.0) * 0.28 * (1.0 - v);
  float r = length(vec2(vLook.y * (vLook.y > 0.0 ? 1.6 : 0.8), v));
  float ball = exp(-r * r / 0.055) * 1.6 + 0.4 * exp(-r * 5.0) * max(0.0, 1.0 - r);
  ball *= step(-2.0, vLook.y) * exp(-vLook.w * 3.2) * step(vLook.z, 2.5);
  vec3 c = mix(vTail, vHead, u * u) * body * (core * 1.25 + air) + mix(vHead, vec3(1.0), 0.6 * exp(-r * r / 0.02)) * ball;
  if (vLook.z > 2.5) c = mix(vTail, vHead, u) * exp(-v * v * 5.0) * (1.0 - v) * smoothstep(0.0, 0.25, u);
  gl_FragColor = vec4(c * vLook.x, 1.0);
}`;

const MANY = 760;
export function createMeteors(THREE) {
  const rows = Array.from({ length: MANY }, (_, i) => ({ seed: [hash(i + 1), hash(i + 101), hash(i + 201), hash(i + 301)], ball: [0, 0, 0, 0], how: [0, 0, 0, 0] }));
  for (const b of FIREBALLS) {
    const seed = [0, 0, 0, 0];
    rows.push({ seed, ball: [b.t, b.way, b.from, b.hue], how: [3, b.pace, b.life, 0.05] });
    rows.push({ seed, ball: [b.t, b.way, b.from, b.hue], how: [1, b.pace, b.life, 0.05] });
    // it breaks up near its end
    for (let i = 0; i < 9; i++) {
      const at = 0.72 + 0.28 * hash(i + 97 * b.t);
      rows.push({ seed, ball: [b.t + at * b.life, b.way + 0.16 * (hash(i + 5 * b.t) - 0.5), b.from + b.pace * b.life * at, (b.hue + 0.25 * (hash(i + b.t) - 0.5) + 1) % 1], how: [2, b.pace * (0.35 + 0.9 * hash(i + 11 * b.t)), 0.5 + 0.8 * hash(i + 3 * b.t), 0.012 + 0.01 * hash(i + 2 * b.t)] });
    }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, key] of [['aSeed', 'seed'], ['aBall', 'ball'], ['aHow', 'how']]) geo.setAttribute(name, new THREE.InstancedBufferAttribute(Float32Array.from(rows.flatMap((r) => r[key])), 4));
  geo.instanceCount = rows.length;
  const uniforms = { uT: { value: 0 }, uK: { value: 0 }, uR: { value: new THREE.Vector3(...RADIANT) }, uPx: { value: 0.0017 } };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.visible = false;
  return {
    mesh,
    // t: seconds into it, or null; pos: the eye; px: a pixel's angle
    update({ t, pos, px = 0.0017 }) {
      const k = t === null ? 0 : strengthAt(t);
      mesh.visible = k > 0;
      if (!mesh.visible) return;
      uniforms.uT.value = t;
      uniforms.uK.value = k;
      uniforms.uPx.value = px;
      mesh.position.set(...pos);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
