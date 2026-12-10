/* Walk mode: sky, sun, moon and stars, following the site's day/night theme
   (<html data-theme>), the season and the weather.

   Day: the sun where it really stands over the route right now when it is
   up (else a mid-afternoon sun). Its disc darkens towards the rim, a glow
   and a ring of ray glyphs surround it, and when it is low the horizon on its
   side turns gold and its light warms (the light colour comes from here).

   Night: the moon where it really is, when it is up (else high in the
   south-east of the sun's opposite side), lit from the real sun so its
   phase and the tilt of its terminator are right, with darker maria, faint
   earthshine and a halo. Its light is as strong as its phase: bright at full
   moon, faint at a new moon (when the lantern earns its keep). Stars, and
   the Milky Way on dark nights.

   Weather greys and covers the sky, hides the sun or moon behind thick
   cloud, and lightning lights it for a moment. Everything here writes the
   walk pass's SKY, CLOUD or LIGHT class. */

import * as THREE from 'three';
import { CLS } from './biome.js';
import { classed } from './materials.js';

const DEG = Math.PI / 180;
const DOME = 90000;

// [zenith, horizon] in sRGB, per season and time of day
const SKY = {
  summer: { day: [[0.55, 0.72, 0.88], [0.86, 0.92, 0.93]], night: [[0.02, 0.05, 0.07], [0.07, 0.12, 0.13]] },
  spring: { day: [[0.62, 0.76, 0.9], [0.92, 0.94, 0.93]], night: [[0.03, 0.05, 0.07], [0.08, 0.12, 0.12]] },
  autumn: { day: [[0.6, 0.7, 0.82], [0.95, 0.9, 0.84]], night: [[0.04, 0.03, 0.04], [0.12, 0.09, 0.08]] },
  winter: { day: [[0.64, 0.72, 0.82], [0.93, 0.94, 0.96]], night: [[0.02, 0.03, 0.06], [0.08, 0.1, 0.14]] },
};
const CLOUDS = { summer: 0.42, spring: 0.5, autumn: 0.34, winter: 0.55 };

/** Greenwich sidereal angle, hour angle and so on: shared by the sun and the moon. */
function horizontal(ra, dec, d, lat, lon) {
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = (gmst * 15 + lon) * DEG - ra;
  const phi = lat * DEG;
  const el = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(ha));
  return { el, az: (az + Math.PI * 2) % (Math.PI * 2) };
}
const daysJ2000 = (date) => (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 864e5;

/** Sun elevation/azimuth (radians; azimuth clockwise from north) for a date and place. */
export function sunPosition(date, lat, lon) {
  const d = daysJ2000(date);
  const g = (357.529 + 0.98560028 * d) * DEG;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  const e = (23.439 - 0.00000036 * d) * DEG;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  return horizontal(ra, dec, d, lat, lon);
}

/** Moon elevation/azimuth (low precision, about a degree: plenty for a sky). */
export function moonPosition(date, lat, lon) {
  const d = daysJ2000(date);
  const L = (218.316 + 13.176396 * d) * DEG;
  const M = (134.963 + 13.064993 * d) * DEG;
  const F = (93.272 + 13.22935 * d) * DEG;
  const lam = L + 6.289 * DEG * Math.sin(M);
  const bet = 5.128 * DEG * Math.sin(F);
  const e = 23.439 * DEG;
  const ra = Math.atan2(Math.sin(lam) * Math.cos(e) - Math.tan(bet) * Math.sin(e), Math.cos(lam));
  const dec = Math.asin(Math.sin(bet) * Math.cos(e) + Math.cos(bet) * Math.sin(e) * Math.sin(lam));
  return horizontal(ra, dec, d, lat, lon);
}

/** Moon phase today: 0 new, 0.5 full (synodic month from a known new moon). */
export function moonPhase(date = new Date()) {
  const days = (date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5;
  return (((days / 29.530588853) % 1) + 1) % 1;
}

/** Unit vector for an elevation/azimuth in the walk frame (+x east, -z north). */
export function dirOf(el, az, out = new THREE.Vector3()) {
  return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}

const LOGDEPTH_VERT = `#include <common>
#include <logdepthbuf_pars_vertex>`;
const DISC_VERT = `${LOGDEPTH_VERT}
varying vec2 vUv;
void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}`;
const NOISE = /* glsl */ `
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.0;
  float w = 0.55;
  for (int k = 0; k < 4; k++) { a += w * vn(p); p = p * 2.03 + 7.1; w *= 0.5; }
  return a;
}`;

export function createSky(scene, { lat, lon, reduced }) {
  const u = {
    uZenith: { value: new THREE.Vector3() },
    uHorizon: { value: new THREE.Vector3() },
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uMoon: { value: new THREE.Vector3(0, 1, 0) },
    uCloud: { value: 0.4 },
    uCloudCol: { value: new THREE.Vector3(1, 1, 1) },
    uTime: { value: 0 },
    uNight: { value: 0 },
    uOvercast: { value: 0 },
    uMoonLit: { value: 0.5 },
    uFlash: { value: 0 },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 24),
    new THREE.ShaderMaterial({
      uniforms: u,
      side: THREE.BackSide,
      depthWrite: true,
      vertexShader: `${LOGDEPTH_VERT}
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}`,
      fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSun;
uniform vec3 uMoon;
uniform float uCloud;
uniform vec3 uCloudCol;
uniform float uTime;
uniform float uNight;
uniform float uOvercast;
uniform float uMoonLit;
uniform float uFlash;
varying vec3 vDir;
${NOISE}
void main() {
  #include <logdepthbuf_fragment>
  vec3 d = normalize(vDir);
  float e = d.y;
  vec3 col = mix(uHorizon, uZenith, smoothstep(-0.02, 0.55, e));
  col = mix(col, uHorizon * 0.92, smoothstep(0.0, -0.15, e)); // below the horizon: haze
  float cls = ${CLS.SKY}.0;
  float clear = 1.0 - uOvercast;
  if (uNight < 0.5) {
    float sd = max(0.0, dot(d, uSun));
    // a low sun gilds the horizon on its own side
    float low = 1.0 - smoothstep(0.03, 0.4, uSun.y);
    float side = pow(max(0.0, dot(normalize(d.xz + 1e-4), normalize(uSun.xz + 1e-4))), 2.0);
    col = mix(col, vec3(1.0, 0.63, 0.4), low * side * (1.0 - smoothstep(0.0, 0.4, e)) * 0.6 * clear);
    // the glow round the sun (forward scattering)
    col += vec3(1.0, 0.9, 0.72) * (pow(sd, 6.0) * 0.12 + pow(sd, 40.0) * 0.35) * (0.3 + 0.7 * clear);
    // a ring of ray glyphs: brighter spokes that turn very slowly
    vec3 ax = normalize(cross(uSun, vec3(0.0, 1.0, 0.001)));
    vec3 ay = cross(uSun, ax);
    float ang = atan(dot(d, ay), dot(d, ax));
    float r = acos(clamp(dot(d, uSun), -1.0, 1.0));
    float spokes = pow(abs(sin(ang * 6.0 + uTime * 0.015)), 18.0);
    float ray = spokes * smoothstep(0.32, 0.07, r) * step(0.05, r) * clear;
    col = mix(col, vec3(1.0, 0.95, 0.8), ray * 0.35);
    if (ray > 0.3 || (r < 0.075 && clear > 0.35)) cls = ${CLS.LIGHT}.0;
  } else {
    float md = max(0.0, dot(d, uMoon));
    // moonlight: a halo, and a lighter, bluer sky when the moon is bright
    col += vec3(0.7, 0.78, 0.92) * (pow(md, 14.0) * 0.1 + pow(md, 90.0) * 0.22) * uMoonLit * (0.35 + 0.65 * clear);
    col += vec3(0.02, 0.035, 0.06) * uMoonLit * smoothstep(0.0, 0.6, e) * clear;
    if (acos(clamp(md, -1.0, 1.0)) < 0.06 && clear > 0.35 && uMoonLit > 0.25) cls = ${CLS.LIGHT}.0;
    // the Milky Way: a faint grainy band, washed out by a bright moon
    vec3 mwN = normalize(vec3(0.42, 0.5, -0.76));
    float band = exp(-pow(dot(d, mwN) / 0.15, 2.0)) * smoothstep(0.0, 0.2, e);
    float grain = fbm(vec2(atan(d.z, d.x) * 7.0, d.y * 14.0));
    col += vec3(0.055, 0.06, 0.075) * band * smoothstep(0.35, 0.8, grain) * (1.0 - 0.75 * uMoonLit) * clear;
  }
  // overcast: the colour drains to grey
  float g = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(col, vec3(g) * vec3(0.96, 0.98, 1.02), uOvercast * 0.7);
  if (e > 0.0) {
    vec2 p = d.xz / (e + 0.12) * 1.6 + vec2(uTime * 0.006, uTime * 0.0025);
    float c = fbm(p);
    float amt = smoothstep(1.0 - uCloud, 1.0 - uCloud + 0.22, c) * smoothstep(0.0, 0.1, e);
    col = mix(col, uCloudCol * (0.85 + 0.15 * c), amt * 0.85);
    if (amt > 0.38) cls = ${CLS.CLOUD}.0;
  }
  col += uFlash * vec3(0.32, 0.34, 0.4);
  gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)), cls / 20.0);
}`,
    }),
  );
  dome.scale.setScalar(DOME);
  dome.frustumCulled = false;
  dome.renderOrder = 10; // after the terrain: most of it is hidden
  scene.add(dome);

  // the sun: a disc darker at its rim, redder when low
  const sunMat = new THREE.ShaderMaterial({
    uniforms: { uLow: { value: 0 } },
    vertexShader: DISC_VERT,
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uLow;
varying vec2 vUv;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vUv);
  if (r > 1.0) discard;
  float limb = 0.72 + 0.28 * sqrt(1.0 - r * r);
  vec3 col = mix(vec3(1.0, 0.97, 0.88), vec3(1.0, 0.6, 0.32), uLow) * limb;
  gl_FragColor = vec4(pow(col, vec3(2.2)), ${CLS.LIGHT}.0 / 20.0);
}`,
  });
  const sun = new THREE.Mesh(new THREE.CircleGeometry(1, 28), sunMat);
  sun.frustumCulled = false;

  // the moon: lit from the real sun, with maria and earthshine
  const moonMat = new THREE.ShaderMaterial({
    uniforms: { uL: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: DISC_VERT,
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uL; // towards the sun, in the disc's own frame (x right, y up, z towards the viewer)
varying vec2 vUv;
${NOISE}
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vUv);
  if (r > 1.0) discard;
  vec3 n = vec3(vUv, sqrt(max(0.0, 1.0 - r * r)));
  float lit = smoothstep(-0.04, 0.1, dot(n, normalize(uL)));
  float maria = smoothstep(0.45, 0.75, fbm(vUv * 2.2 + 3.7));
  vec3 day = vec3(0.94, 0.94, 0.9) * (1.0 - 0.28 * maria) * (0.82 + 0.18 * n.z);
  vec3 col = mix(vec3(0.09, 0.1, 0.13), day, lit);
  gl_FragColor = vec4(pow(col, vec3(2.2)), ${CLS.LIGHT}.0 / 20.0);
}`,
  });
  const moon = new THREE.Mesh(new THREE.CircleGeometry(1, 28), moonMat);
  moon.frustumCulled = false;

  // stars: fixed random directions, a little brighter towards the zenith band
  const N = 1400;
  const sp = new Float32Array(N * 3);
  const sc = new Float32Array(N * 3);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < N; i++) {
    const y = 0.03 + rnd() * 0.97;
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    sp.set([Math.cos(a) * r * DOME * 0.94, y * DOME * 0.94, Math.sin(a) * r * DOME * 0.94], i * 3);
    const b = 0.35 + 0.65 * rnd() ** 3;
    const tint = rnd();
    sc.set([b * (tint < 0.2 ? 0.85 : 1), b * 0.97, b * (tint > 0.8 ? 0.85 : 1)], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const starMat = classed(new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, fog: false, transparent: false }), CLS.LIGHT);
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(sun, moon, stars);

  const sunDir = new THREE.Vector3();
  const realSun = new THREE.Vector3();
  const moonDir = new THREE.Vector3();
  const litFrom = new THREE.Vector3(); // where the moon's light comes from
  const perp = new THREE.Vector3();
  let night = false;
  let season = 'summer';
  let moonLit = 0.5;
  let sunEl = 0.6;
  const weather = { overcast: 0, cloud: 0, grey: 0, flash: 0 };
  const painted = { overcast: 0, cloud: 0, grey: 0 };
  const lightColor = [1, 1, 1];

  function paint() {
    const c = (SKY[season] || SKY.summer)[night ? 'night' : 'day'];
    const o = weather.overcast;
    painted.overcast = o;
    painted.cloud = weather.cloud;
    painted.grey = weather.grey;
    // rain and snow skies: lower and greyer
    const dim = night ? 1 - 0.35 * o : 1 - 0.3 * o;
    u.uZenith.value.set(c[0][0] * dim, c[0][1] * dim, c[0][2] * dim);
    u.uHorizon.value.set(c[1][0] * dim, c[1][1] * dim, c[1][2] * dim);
    const base = night ? CLOUDS[season] * 0.6 : CLOUDS[season] || 0.4;
    u.uCloud.value = Math.min(0.98, Math.max(base * (1 - 0.6 * (1 - weather.cloud)), weather.cloud));
    const grey = weather.grey;
    u.uCloudCol.value.fromArray(night ? [0.16 - 0.05 * grey, 0.18 - 0.05 * grey, 0.2 - 0.05 * grey] : [0.98 - 0.4 * grey, 0.98 - 0.38 * grey, 0.97 - 0.34 * grey]);
    u.uOvercast.value = o;
    sun.visible = !night && o < 0.72;
    moon.visible = night && o < 0.72;
    // the stars fade as the cloud thickens, and are gone before the rain or snow comes
    stars.visible = night && o < 0.62;
    starMat.color.setScalar(1 - THREE.MathUtils.smoothstep(o, 0.25, 0.62));
  }

  function apply(s, isNight) {
    night = isNight;
    season = s;
    u.uNight.value = night ? 1 : 0;
    const now = new Date();
    // the sun where it stands over the route now, if it is up; else mid-afternoon
    const real = sunPosition(now, lat, lon);
    dirOf(real.el, real.az, realSun);
    const up = real.el > 4 * DEG;
    sunEl = up ? real.el : 34 * DEG;
    dirOf(sunEl, up ? real.az : 225 * DEG, sunDir);
    // the moon where it is, if it is up; else high on the far side of the sky from the sun
    const m = moonPosition(now, lat, lon);
    const ph = moonPhase(now);
    moonLit = (1 - Math.cos(ph * Math.PI * 2)) / 2;
    if (m.el > 8 * DEG) {
      dirOf(m.el, m.az, moonDir);
      litFrom.copy(realSun);
    } else {
      dirOf(38 * DEG, ((up ? real.az : 225 * DEG) + Math.PI) % (Math.PI * 2), moonDir);
      // a stand-in moon: light it from a sun at today's elongation, on the real sun's side
      const E = (ph < 0.5 ? ph : 1 - ph) * Math.PI * 2;
      perp.copy(realSun).addScaledVector(moonDir, -realSun.dot(moonDir));
      if (perp.lengthSq() < 1e-6) perp.set(1, 0, 0);
      perp.normalize();
      litFrom.copy(moonDir).multiplyScalar(Math.cos(E)).addScaledVector(perp, Math.sin(E));
    }
    u.uMoonLit.value = moonLit;
    u.uSun.value.copy(sunDir);
    u.uMoon.value.copy(moonDir);
    // the sunlight's colour: warm and low near the horizon, white when high
    const warm = 1 - Math.min(1, Math.max(0, (sunEl - 3 * DEG) / (25 * DEG)));
    sunMat.uniforms.uLow.value = warm;
    lightColor[0] = 1;
    lightColor[1] = 0.95 - 0.3 * warm;
    lightColor[2] = 0.86 - 0.45 * warm;
    paint();
  }

  const right = new THREE.Vector3();
  const upV = new THREE.Vector3();
  const toward = new THREE.Vector3();

  return {
    sunDir,
    moonDir,
    /** Direction the light comes from now (sun by day, moon by night). */
    get lightDir() {
      return night ? moonDir : sunDir;
    },
    /** Sunlight colour (by day), linear-ish RGB 0..1. */
    get sunColor() {
      return lightColor;
    },
    /** The moon's lit share tonight, 0 new .. 1 full. */
    get moonLit() {
      return moonLit;
    },
    get sunEl() {
      return sunEl;
    },
    /** Horizon colour, sRGB array, for the fog. */
    get horizon() {
      return u.uHorizon.value.toArray();
    },
    apply,
    /** overcast 0..1 (dims and greys), cloud cover 0..1, grey: rain clouds, flash: lightning. */
    setWeather(w) {
      // against what was last painted, so a slow change still repaints as it goes
      const changed = Math.abs(w.overcast - painted.overcast) > 0.01 || Math.abs(w.cloud - painted.cloud) > 0.01 || Math.abs(w.grey - painted.grey) > 0.01;
      Object.assign(weather, w);
      u.uFlash.value = w.flash || 0;
      if (changed) paint();
    },
    update(camera, t) {
      dome.position.copy(camera.position);
      stars.position.copy(camera.position);
      if (!reduced) u.uTime.value = t;
      const R = DOME * 0.92;
      sun.position.copy(camera.position).addScaledVector(sunDir, R);
      sun.scale.setScalar(R * Math.tan(2.4 * DEG));
      sun.lookAt(camera.position);
      moon.position.copy(camera.position).addScaledVector(moonDir, R);
      moon.scale.setScalar(R * Math.tan(2.1 * DEG));
      moon.lookAt(camera.position);
      if (moon.visible) {
        moon.updateMatrixWorld();
        const e = moon.matrixWorld.elements;
        right.set(e[0], e[1], e[2]).normalize();
        upV.set(e[4], e[5], e[6]).normalize();
        toward.set(e[8], e[9], e[10]).normalize(); // towards the viewer
        moonMat.uniforms.uL.value.set(litFrom.dot(right), litFrom.dot(upV), litFrom.dot(toward));
      }
    },
    dispose() {
      scene.remove(dome, sun, moon, stars);
      dome.geometry.dispose();
      dome.material.dispose();
      sun.geometry.dispose();
      sunMat.dispose();
      moon.geometry.dispose();
      moonMat.dispose();
      starGeo.dispose();
      starMat.dispose();
    },
  };
}
