/* Walk mode: rain and snow as things in the world, not a screen effect.

   Drops are short line segments and flakes are points, scattered through a
   box that travels with the walker (each wraps around inside it, so the
   weather never runs out). They fall at their own speeds, the wind slants
   and carries them, the ground and trees hide the ones behind them, and the
   near ones look bigger and faster than the far ones, because they are.

   Everything moves in the vertex shader; the CPU only adds up how far the
   wind has carried the weather. The walk pass draws them as glyphs: a drop
   as a streak ('|', '/' or '\', the way it slants on screen), a flake as '*',
   '+', a tick or a dot by how near it is. They write the RAIN / FLAKE class,
   in red how near they are and, for rain, in green its slant on screen; they
   don't write depth, so they never draw outlines in the mosaic. A drop is a
   texel wide (half a cell) and a far flake one texel, so what is behind
   still colours the cell; a near flake can fill a cell or two. Under reduced
   motion they hang still. */

import * as THREE from 'three';
import { CLS } from './biome.js';

const N_RAIN = 7000;
const N_SNOW = 16000;
// metres around the walker, mostly above (from a quarter of the height below the eyes);
// snow drifts slowly and is seen nearer, so its box is smaller and denser
const RAIN_BOX = new THREE.Vector3(48, 24, 48);
const SNOW_BOX = new THREE.Vector3(40, 20, 40);

const COMMON = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec3 uCam;
uniform vec3 uBox;
uniform float uTime;
uniform float uAmount;
uniform vec3 uCarry;   // how far the wind has carried everything so far, m
attribute vec4 seed;   // xyz: where in the box, w: which share of the weather it belongs to
varying float vNear;
varying float vSlant;
// a point falling at 'fall' m/s through the box around the walker, wrapping round it
vec3 place(float fall) {
  vec3 p = seed.xyz * uBox + uCarry - vec3(0.0, fall * uTime, 0.0);
  vec3 c = uCam + vec3(0.0, uBox.y * 0.25, 0.0); // what falls below your feet is out of sight anyway
  return c + mod(p - c + uBox * 0.5, uBox) - uBox * 0.5;
}`;

const FRAG = (cls) => /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying float vNear;
varying float vSlant;
void main() {
  #include <logdepthbuf_fragment>
  gl_FragColor = vec4(vNear, vSlant, 0.0, ${cls}.0 / 20.0);
}`;

export function createPrecip(scene, { reduced = false } = {}) {
  // shared: the walker and the time; each has its own box, amount and wind drift
  const u = {
    uCam: { value: new THREE.Vector3() },
    uTime: { value: 0 },
  };
  const own = (box) => ({ uBox: { value: box }, uAmount: { value: 0 }, uDrift: { value: new THREE.Vector3() }, uCarry: { value: new THREE.Vector3() } });
  const ru = { ...u, ...own(RAIN_BOX) };
  const su = { ...u, ...own(SNOW_BOX) };

  // rain: each drop a line, its top and bottom one vertex each
  const rp = new Float32Array(N_RAIN * 2 * 3);
  const rs = new Float32Array(N_RAIN * 2 * 4);
  const re = new Float32Array(N_RAIN * 2);
  for (let i = 0; i < N_RAIN; i++) {
    const s = [Math.random(), Math.random(), Math.random(), Math.random()];
    for (let k = 0; k < 2; k++) {
      rs.set(s, (i * 2 + k) * 4);
      re[i * 2 + k] = k;
    }
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rainGeo.setAttribute('seed', new THREE.BufferAttribute(rs, 4));
  rainGeo.setAttribute('aEnd', new THREE.BufferAttribute(re, 1));
  const rainMat = new THREE.ShaderMaterial({
    uniforms: ru,
    depthWrite: false,
    vertexShader: `${COMMON}
uniform vec3 uDrift;   // the wind now, m/s
attribute float aEnd;
void main() {
  // falling at 7-10 m/s, carried by the wind
  float fall = 7.0 + 3.0 * fract(seed.w * 13.7);
  vec3 p0 = place(fall);
  vec3 dir = normalize(vec3(uDrift.x, -fall, uDrift.z));
  // a streak about as long as the drop falls in a tenth of a second
  vec3 p = p0 + dir * aEnd * 0.7;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vNear = clamp(1.0 - length(p - uCam) / 28.0, 0.0, 1.0);
  // which way it slants on screen: pixels across per pixel down (the projection's
  // own scales turn clip space into square pixels)
  vec4 c0 = projectionMatrix * modelViewMatrix * vec4(p0, 1.0);
  vec4 c1 = projectionMatrix * modelViewMatrix * vec4(p0 + dir * 0.7, 1.0);
  vec2 d = c1.xy / max(c1.w, 0.01) - c0.xy / max(c0.w, 0.01);
  float k = d.x * projectionMatrix[1][1] / projectionMatrix[0][0] / max(-d.y, 1e-4);
  vSlant = 0.5 + 0.5 * clamp(k, -1.0, 1.0);
  gl_Position = projectionMatrix * mv;
  if (seed.w > uAmount) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // not part of this shower
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: FRAG(CLS.RAIN),
  });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.renderOrder = 20; // after the sky dome (10): writing no depth, they'd be painted over

  // snow: points that drift down, swaying as they go
  const sp = new Float32Array(N_SNOW * 3);
  const ss = new Float32Array(N_SNOW * 4);
  for (let i = 0; i < N_SNOW; i++) ss.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  snowGeo.setAttribute('seed', new THREE.BufferAttribute(ss, 4));
  const snowMat = new THREE.ShaderMaterial({
    uniforms: su,
    depthWrite: false,
    vertexShader: `${COMMON}
void main() {
  float f = fract(seed.w * 29.3);
  vec3 p = place(0.8 + 0.9 * f);
  // each flake sways on its own
  float ph = seed.x * 40.0 + seed.z * 23.0;
  p.x += sin(uTime * (0.7 + f) + ph) * 0.45;
  p.z += cos(uTime * (0.5 + f * 0.8) + ph * 1.3) * 0.45;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float d = -mv.z;
  vNear = clamp(1.0 - d / 22.0, 0.0, 1.0);
  vSlant = 0.5;
  // in texels of the pass's target (two a cell): the near ones cover a cell or more
  gl_PointSize = clamp(14.0 / max(d, 0.5), 1.0, 3.0);
  gl_Position = projectionMatrix * mv;
  if (seed.w > uAmount) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: FRAG(CLS.FLAKE),
  });
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.frustumCulled = false;
  snow.renderOrder = 20;

  scene.add(rain, snow);

  // the wind carries drops less than flakes, relative to their weight; the
  // offset wraps (the box does too), so it never grows past float precision
  let t0 = null;
  const carry = (o, d, dt) => {
    const c = o.uCarry.value;
    c.addScaledVector(d, dt);
    c.x %= o.uBox.value.x;
    c.z %= o.uBox.value.z;
  };

  return {
    /**
     * @param {THREE.Camera} camera
     * @param {number} dt seconds since the last frame
     * @param {number} t seconds
     * @param {{rain: number, snow: number, gust: number, dirX: number, dirZ: number}} s the weather
     */
    update(camera, dt, t, s) {
      u.uCam.value.copy(camera.position);
      ru.uAmount.value = s.rain;
      su.uAmount.value = s.snow;
      rain.visible = s.rain > 0.01;
      snow.visible = s.snow > 0.01;
      ru.uDrift.value.set(s.dirX * s.gust * 6, 0, s.dirZ * s.gust * 6);
      su.uDrift.value.set(s.dirX * s.gust * 3.2, 0, s.dirZ * s.gust * 3.2);
      if (reduced) return;
      t0 ??= t;
      u.uTime.value = t - t0; // from the start of the walk: small numbers, sharp falls
      carry(ru, ru.uDrift.value, dt);
      carry(su, su.uDrift.value, dt);
    },
    dispose() {
      scene.remove(rain, snow);
      rainGeo.dispose();
      rainMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
    },
  };
}
