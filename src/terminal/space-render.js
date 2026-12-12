// Singularity renderer: light traced per pixel, bloom, gloomy grade, ASCII filter

import { SHAPE, STEP, MAX_STEPS, SPIN } from './hole.js';
import { eraAt } from './eras.js';
import { layout } from './bodies.js';
import { cameraBasis } from './view-camera.js';
import { createDebris, ROCKS, DEPTH_SCALE } from './debris.js';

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
const PRESENT = eraAt(3);
const HOME = cameraBasis(SHAPE.camDist);
const LAYOUT = layout(HOME);
const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((x) => x / l);
};

// A body moved in along a spiral round the disk axis as it is swallowed (s 0 → 1)
export function spiral(c, s, turn, pow) {
  const r = Math.hypot(c[0], c[2]);
  const psi = Math.atan2(-c[2], c[0]) + turn * s;
  const k = (1 - s) ** pow;
  return [r * k * Math.cos(psi), c[1] * k, -r * k * Math.sin(psi)];
}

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
uniform float uMass;     // 0: no hole yet, rays fly straight
uniform float uInvM;     // world to hole units
uniform float uGlow;     // disk brightness
uniform float uSkyDim;
uniform float uFar;      // far planets
uniform float uNear;     // a near body is in the bent region
uniform float uBodies;   // 0: no bodies at all
uniform vec3 uSun;
uniform vec3 uFace;      // towards the home camera
uniform vec4 uEarth;     // centre, radius
uniform vec4 uE1;        // ice, clouds, crater, crack
uniform vec4 uE2;        // flash, planet, crater size, cloud drift
uniform vec3 uCrater;
uniform vec4 uMoon;      // centre, radius
uniform vec4 uMoonAx;    // stretch axis, stretch
uniform vec2 uMoonS;     // side scale, alpha
uniform vec4 uSat;       // centre, radius
uniform vec4 uSatAx;     // stretch axis, stretch
uniform vec4 uSatPole;   // pole, alpha
uniform vec4 uSatS;      // side scale, ring inner, ring outer, ring alpha
uniform vec4 uJup;
uniform vec4 uMars;
uniform sampler2D tEarth;
uniform sampler2D tClouds;
uniform sampler2D tMoon;
uniform sampler2D tRelief;
uniform sampler2D tJup;
uniform sampler2D tMars;
uniform sampler2D tSat;
uniform sampler2D tDebris;
uniform float uDebris;   // 0: no rock layer
uniform float uHoleZ;    // depth of the hole from the camera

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
#define DEPTH_SCALE ${DEPTH_SCALE.toFixed(1)}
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

#define BIG 1e9
#define SUN 3.0
#define EARTH_U0 0.2778

// nearest entry into a sphere within (0, tmax), else -1
float hitSphere(vec3 o, vec3 d, vec4 s, float tmax) {
  vec3 oc = o - s.xyz;
  float b = dot(oc, d);
  float h = b * b - dot(oc, oc) + s.w * s.w;
  if (h < 0.0) return -1.0;
  float t = -b - sqrt(h);
  return t > 0.0 && t < tmax ? t : -1.0;
}

// sphere stretched ax.w times along ax and sp times across; q = the hit on the unit sphere
float hitBlob(vec3 o, vec3 d, vec4 s, vec4 ax, float sp, float tmax, out vec3 q) {
  q = vec3(0.0, 0.0, 1.0);
  vec3 oc = o - s.xyz;
  vec3 o2 = (oc - ax.xyz * dot(oc, ax.xyz)) / (s.w * sp) + ax.xyz * dot(oc, ax.xyz) / (s.w * ax.w);
  vec3 d2 = (d - ax.xyz * dot(d, ax.xyz)) / (s.w * sp) + ax.xyz * dot(d, ax.xyz) / (s.w * ax.w);
  float a = dot(d2, d2);
  float b = dot(o2, d2);
  float h = b * b - a * (dot(o2, o2) - 1.0);
  if (h < 0.0) return -1.0;
  float t = (-b - sqrt(h)) / a;
  if (t <= 0.0 || t >= tmax) return -1.0;
  q = o2 + d2 * t;
  return t;
}

// world normal of a stretched sphere at unit-sphere point q
vec3 blobNormal(vec3 q, vec4 ax, float sp) {
  float a = dot(q, ax.xyz);
  return normalize((q - ax.xyz * a) / sp + ax.xyz * a / ax.w);
}

// equirectangular map coordinates, longitude 0 facing the home camera
vec2 equi(vec3 n, vec3 pole, float u0) {
  vec3 f = normalize(uFace - pole * dot(uFace, pole));
  vec3 e = cross(pole, f);
  return vec2(u0 + atan(dot(n, e), dot(n, f)) / TAU, 0.5 + asin(clamp(dot(n, pole), -1.0, 1.0)) / PI);
}

// mip level for a map of texW texels round a body of radius r seen from t away
float lodFor(float texW, float t, float r) {
  float pa = 2.0 * uTan.y / uRes.y;
  return log2(max(t * pa * texW / (TAU * r), 1.0));
}

vec3 lit(vec3 alb, vec3 n) {
  return alb * (SUN * max(dot(n, uSun), 0.0) + 0.02);
}

float sdHex(vec2 p, float r) {
  const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}

float sdTri(vec2 p, vec2 q) {
  p.x = abs(p.x);
  vec2 a = p - q * clamp(dot(p, q) / dot(q, q), 0.0, 1.0);
  vec2 b = p - q * vec2(clamp(p.x / q.x, 0.0, 1.0), 1.0);
  float s = -sign(q.y);
  vec2 d = min(vec2(dot(a, a), s * (p.x * q.y - p.y * q.x)), vec2(dot(b, b), s * (p.y - q.y)));
  return -sqrt(d.x) * sign(d.y);
}

// crater outline: a hexagon with three arrow arms, in crater-size units
float sdCrater(vec2 p) {
  float d = sdHex(p, 0.36);
  for (int i = 0; i < 3; i++) {
    float a = PI * 0.5 + float(i) * TAU / 3.0;
    vec2 ax = vec2(cos(a), sin(a));
    vec2 l = vec2(dot(p, vec2(-ax.y, ax.x)), dot(p, ax));
    d = min(d, length(vec2(l.x, l.y - clamp(l.y, 0.0, 0.74))) - 0.07);
    d = min(d, sdTri(vec2(l.x, 1.0 - l.y), vec2(0.21, 0.32)));
  }
  return d;
}

// Earth, or the ice planet, at surface normal n
vec3 earthAt(vec3 n, vec3 d, float t) {
  float lod = lodFor(2048.0, t, uEarth.w);
  vec2 uv = equi(n, vec3(0.0, 1.0, 0.0), EARTH_U0);
  vec3 alb = textureLod(tEarth, uv, lod).rgb;
  float cl = textureLod(tClouds, uv + vec2(uE2.w, 0.0), lod).r;
  float ocean = smoothstep(0.02, 0.08, alb.b - alb.r);
  float front = smoothstep(1.0 - 1.25 * uE1.x, 1.08 - 1.25 * uE1.x, abs(n.y));
  alb = mix(alb, vec3(0.78, 0.87, 0.96), ocean * front);
  float L = dot(alb, vec3(0.2126, 0.7152, 0.0722));
  alb = mix(alb, vec3(0.62, 0.67, 0.74) * (0.45 + L), (1.0 - ocean) * front * 0.7);
  alb = mix(alb, vec3(0.95), clamp(cl * uE1.y, 0.0, 1.0));
  vec3 glow = vec3(0.0);
  float facing = dot(n, uCrater);
  if (uE1.z > 0.001 && facing > 0.0) {
    vec3 t1 = normalize(cross(vec3(0.0, 1.0, 0.0), uCrater));
    vec3 t2 = cross(uCrater, t1);
    float sd = sdCrater(vec2(dot(n, t1), dot(n, t2)) / (uE2.z * uE1.z));
    float fl = 1.0 - smoothstep(-0.02, 0.0, sd);
    float rim = smoothstep(-0.01, 0.02, sd) * (1.0 - smoothstep(0.03, 0.09, sd));
    alb = mix(alb, vec3(0.92, 0.95, 1.0), rim * 0.8);
    alb = mix(alb, vec3(0.018, 0.02, 0.024), fl);
    glow += (vec3(1.0, 0.32, 0.06) * fl * 1.4 + vec3(1.0, 0.6, 0.2) * rim * 2.0) * uE1.w;
  }
  if (uE1.w > 0.001) {
    float reach = uE1.w * 2.6;
    float ang = acos(clamp(facing, -1.0, 1.0));
    float lines = 1.0 - smoothstep(0.0, 0.03, abs(fbm(n * 5.0) - 0.5));
    lines += 0.6 * (1.0 - smoothstep(0.0, 0.025, abs(fbm(n * 11.0 + 7.0) - 0.5)));
    glow += vec3(1.0, 0.45, 0.12) * lines * smoothstep(reach, reach - 0.35, ang) * 3.0;
  }
  vec3 col = lit(alb, n) + glow;
  float rimL = pow(1.0 - max(dot(n, -d), 0.0), 3.0);
  col += mix(vec3(0.25, 0.5, 1.0), vec3(0.7, 0.88, 1.0), uE1.x) * rimL * (0.15 + max(dot(n, uSun) + 0.3, 0.0)) * 0.9;
  return col + vec3(1.0, 0.95, 0.9) * uE2.x * 6.0;
}

// the Moon, with relief shading
vec3 moonAt(vec3 q, vec3 n, float t) {
  float lod = lodFor(2048.0, t, uMoon.w);
  vec2 uv = equi(q, vec3(0.0, 1.0, 0.0), 0.5);
  vec3 alb = textureLod(tMoon, uv, lod).rgb;
  float e = exp2(lod) / 1024.0;
  float h0 = textureLod(tRelief, uv, lod).r;
  float hx = textureLod(tRelief, uv + vec2(e, 0.0), lod).r;
  float hy = textureLod(tRelief, uv + vec2(0.0, e), lod).r;
  vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5, 0.0, 0.0));
  vec3 north = cross(n, east);
  n = normalize(n - (east * (hx - h0) + north * (hy - h0)) * 4.0);
  return lit(alb, n);
}

// Saturn's globe, its map toned toward pale gold
vec3 saturnAt(vec3 q, vec3 n, float t) {
  vec3 alb = textureLod(tSat, equi(q, uSatPole.xyz, 0.0), lodFor(720.0, t, uSat.w)).rgb;
  float L = dot(alb, vec3(0.2126, 0.7152, 0.0722));
  return lit(mix(alb, vec3(1.0, 0.9, 0.7) * L * 1.1, 0.6), n);
}

// a far planet's lit disc
vec3 farAt(sampler2D map, float texW, vec4 s, vec3 o, vec3 d, float t, float u0) {
  vec3 n = normalize(o + d * t - s.xyz);
  return lit(textureLod(map, equi(n, vec3(0.0, 1.0, 0.0), u0), lodFor(texW, t, s.w)).rgb, n);
}

// Saturn's rings: density by radius in planet radii
float ringDensity(float r) {
  float c = smoothstep(uSatS.y, uSatS.y + 0.03, r) * (1.0 - smoothstep(1.53, 1.55, r)) * 0.18;
  float b = smoothstep(1.53, 1.56, r) * (1.0 - smoothstep(1.93, 1.95, r)) * 0.85;
  float a = smoothstep(2.03, 2.05, r) * (1.0 - smoothstep(uSatS.z - 0.03, uSatS.z, r)) * 0.6;
  return (c + b + a) * (0.8 + 0.2 * sin(r * 180.0));
}

// nearest body along a straight ray up to tmax: premultiplied colour, cover; z = its depth
// true if a short step from o along d can reach within r of c
bool nearStep(vec3 o, vec3 d, float tmax, vec3 c, float r) {
  vec3 m = o + d * (0.5 * tmax) - c;
  float k = r + 0.5 * tmax;
  return dot(m, m) < k * k;
}

vec4 bodies(vec3 o, vec3 d, float tmax, out float z, bool step) {
  z = BIG;
  float best = tmax;
  int id = 0;
  vec3 qm = vec3(0.0);
  vec3 qs = vec3(0.0);
  vec3 q;
  float t;
  // a bending step only meets the Moon and Saturn, and only close by
  bool moonNear = !step || nearStep(o, d, tmax, uMoon.xyz, uMoon.w * max(uMoonS.x, uMoonAx.w));
  bool satNear = !step || nearStep(o, d, tmax, uSat.xyz, uSat.w * max(max(uSatS.x, uSatAx.w), uSatS.z));
  if (uE2.y > 0.5 && !step) {
    t = hitSphere(o, d, uEarth, best);
    if (t > 0.0) { best = t; id = 1; }
  }
  if (uMoonS.y > 0.001 && moonNear) {
    t = hitBlob(o, d, uMoon, uMoonAx, uMoonS.x, best, q);
    if (t > 0.0) { best = t; id = 2; qm = q; }
  }
  if (uSatPole.w > 0.001 && satNear) {
    t = hitBlob(o, d, uSat, uSatAx, uSatS.x, best, q);
    if (t > 0.0) { best = t; id = 3; qs = q; }
  }
  if (uFar > 0.001 && !step) {
    t = hitSphere(o, d, uJup, best);
    if (t > 0.0) { best = t; id = 4; }
    t = hitSphere(o, d, uMars, best);
    if (t > 0.0) { best = t; id = 5; }
  }
  vec4 col = vec4(0.0);
  if (id == 1) col = vec4(earthAt(normalize(o + d * best - uEarth.xyz), d, best), 1.0);
  else if (id == 2) col = vec4(moonAt(qm, blobNormal(qm, uMoonAx, uMoonS.x), best), 1.0) * uMoonS.y;
  else if (id == 3) col = vec4(saturnAt(qs, blobNormal(qs, uSatAx, uSatS.x), best), 1.0) * uSatPole.w;
  else if (id == 4) col = vec4(farAt(tJup, 3601.0, uJup, o, d, best, 0.3) * uSkyDim, 1.0) * uFar;
  else if (id == 5) col = vec4(farAt(tMars, 1440.0, uMars, o, d, best, 0.6) * uSkyDim, 1.0) * uFar;
  if (uSatPole.w > 0.001 && uSatS.w > 0.001 && satNear) {
    float dn = dot(d, uSatPole.xyz);
    float tr = abs(dn) > 1e-6 ? dot(uSat.xyz - o, uSatPole.xyz) / dn : -1.0;
    if (tr > 0.0 && tr < best) {
      vec3 p = o + d * tr;
      float a = ringDensity(length(p - uSat.xyz) / uSat.w) * uSatS.w * uSatPole.w;
      if (a > 0.001) {
        float shade = hitSphere(p, uSun, uSat, BIG) > 0.0 ? 0.08 : 1.0;
        vec3 rc = vec3(0.86, 0.78, 0.64) * (SUN * 0.8 * abs(dot(uSatPole.xyz, uSun)) * shade + 0.02);
        col = vec4(rc, 1.0) * a + col * (1.0 - a);
        best = tr;
      }
    }
  }
  if (col.a > 0.0) z = dot((o + d * best) / uInvM - uCamPos, uFwd);
  return col;
}

// nearest body or thick disk this ray has met, as a depth
float gNearZ = BIG;

// the rock seen along direction d from the camera: colour, depth (0: none)
vec4 rockAlong(vec3 d) {
  float z = dot(d, uFwd);
  if (uDebris < 0.5 || z <= 1e-4) return vec4(0.0);
  vec2 uv = vec2(dot(d, uRight) / (z * uTan.x), dot(d, uUp) / (z * uTan.y)) * 0.5 + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
  vec4 r = textureLod(tDebris, uv, 0.0);
  return vec4(r.rgb, r.a * DEPTH_SCALE);
}

// what a ray sees once it leaves: a rock beyond the hole, a body, or the sky
vec3 beyond(vec3 o, vec3 d) {
  float z = BIG;
  vec4 b = uBodies > 0.5 ? bodies(o, d, BIG, z, false) : vec4(0.0);
  gNearZ = min(gNearZ, z);
  vec4 r = rockAlong(d);
  if (r.w >= uHoleZ && r.w < z) return r.rgb;
  return b.rgb + (1.0 - b.a) * sky(d) * uSkyDim;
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

// world depth of a point in hole units
float depthOf(vec3 p) {
  return dot(p / uInvM - uCamPos, uFwd);
}

// colour seen along one camera ray
vec3 traceRay(vec3 v) {
  vec3 x = uCamPos * uInvM;
  // no hole yet: straight rays
  if (uMass <= 0.0) return beyond(x, v);
  vec3 col = vec3(0.0);
  float trans = 1.0;
  // far out: fly straight to the edge of the bent region, or straight past it
  if (length(x) > R_ESC) {
    float b = dot(x, v);
    float disc = b * b - (dot(x, x) - R_ESC * R_ESC);
    if (disc <= 0.0 || b > 0.0) return beyond(x, v);
    float tin = (-b - sqrt(disc)) * 0.999;
    if (uBodies > 0.5) {
      float z;
      vec4 bb = bodies(x, v, tin, z, false);
      gNearZ = min(gNearZ, z);
      col = bb.rgb;
      trans = 1.0 - bb.a;
      if (trans < 0.02) return col;
    }
    x += v * tin;
  }
  vec3 hv = cross(x, v);
  float h2 = dot(hv, hv);
  float r0 = length(x);
  vec3 a = -1.5 * h2 * x / (r0 * r0 * r0 * r0 * r0);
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
    if (uNear > 0.5) {
      vec3 seg = nx - x;
      float sl = length(seg);
      float z;
      vec4 bb = bodies(x, seg / sl, sl, z, true);
      gNearZ = min(gNearZ, z);
      if (bb.a > 0.0) {
        col += trans * bb.rgb;
        trans *= 1.0 - bb.a;
        if (trans < 0.02) { end = 3; break; }
      }
    }
    if ((x.y > 0.0) != (nx.y > 0.0)) {
      vec3 p = mix(x, nx, x.y / (x.y - nx.y));
      float pr = length(p.xz);
      if (pr > 1.0 && pr <= R_OUT) {
        vec4 d = disk(p, normalize(v)) * uGlow;
        if (d.a > 0.5) gNearZ = min(gNearZ, depthOf(p));
        col += trans * d.rgb;
        trans *= 1.0 - d.a;
        if (trans < 0.02) { end = 3; break; }
      }
    }
    x = nx;
    a = na;
  }
  if (end == 2 || (end == 0 && length(x) > 20.0)) col += trans * beyond(x, normalize(v));
  return col;
}

void main() {
  vec2 ndc = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec3 col = traceRay(normalize(uFwd + ndc.x * uTan.x * uRight + ndc.y * uTan.y * uUp));
  // rocks in front of the hole and of everything met, unbent
  if (uDebris > 0.5) {
    vec4 r = textureLod(tDebris, gl_FragCoord.xy / uRes, 0.0);
    float rz = r.a * DEPTH_SCALE;
    if (r.a > 0.0 && rz < uHoleZ && rz < gNearZ) col = r.rgb;
  }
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
export function createSpaceRenderer(THREE, renderer, { sky = null, atlas = null, float = true, bodies = null, rocks = ROCKS } = {}) {
  const debris = bodies ? createDebris(THREE, renderer, { count: rocks, float }) : null;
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
    uMass: { value: 1 },
    uInvM: { value: 1 },
    uGlow: { value: 1 },
    uSkyDim: { value: 1 },
    uFar: { value: 0 },
    uNear: { value: 0 },
    uBodies: { value: bodies ? 1 : 0 },
    uSun: { value: v3().fromArray(LAYOUT.sun) },
    uFace: { value: v3().fromArray(HOME.fwd).negate() },
    uEarth: { value: new THREE.Vector4() },
    uE1: { value: new THREE.Vector4() },
    uE2: { value: new THREE.Vector4() },
    uCrater: { value: v3().fromArray(LAYOUT.earth.crater.dir) },
    uMoon: { value: new THREE.Vector4() },
    uMoonAx: { value: new THREE.Vector4() },
    uMoonS: { value: v2() },
    uSat: { value: new THREE.Vector4() },
    uSatAx: { value: new THREE.Vector4() },
    uSatPole: { value: new THREE.Vector4() },
    uSatS: { value: new THREE.Vector4() },
    uJup: { value: new THREE.Vector4() },
    uMars: { value: new THREE.Vector4() },
    tEarth: { value: bodies?.tex.earth ?? null },
    tClouds: { value: bodies?.tex.clouds ?? null },
    tMoon: { value: bodies?.tex.moon ?? null },
    tRelief: { value: bodies?.tex.moonRelief ?? null },
    tJup: { value: bodies?.tex.jupiter ?? null },
    tMars: { value: bodies?.tex.mars ?? null },
    tSat: { value: bodies?.tex.saturn ?? null },
    tDebris: { value: debris?.texture ?? null },
    uDebris: { value: 0 },
    uHoleZ: { value: SHAPE.camDist },
  };
  // A body in hole units: centre, radius; stretched along its fall when swallowed
  const place = (c, r, sw, turn, pow, inv, vc, vax) => {
    const p = sw > 0 ? spiral(c, sw, turn, pow) : c;
    vc.set(p[0] * inv, p[1] * inv, p[2] * inv, r * inv);
    const ax = unit(p);
    vax.set(ax[0], ax[1], ax[2], Math.min(1 + 3 * sw, (0.6 * Math.hypot(...p)) / r));
  };
  // Era to trace uniforms
  function setEra(era, t) {
    const m = era.mass;
    const inv = m > 0 ? 1 / m : 1;
    uT.uMass.value = m;
    uT.uInvM.value = inv;
    uT.uGlow.value = era.glow;
    uT.uSkyDim.value = era.sky;
    uT.uFar.value = era.far;
    const L = LAYOUT;
    uT.uEarth.value.set(0, 0, 0, L.earth.r * inv);
    uT.uE1.value.set(era.ice, era.clouds, era.crater, era.crack);
    uT.uE2.value.set(era.flash, era.planet, L.earth.crater.size, t / 360000);
    place(L.moon.c, L.moon.r, era.moon.swallow, 2.2, 1.2, inv, uT.uMoon.value, uT.uMoonAx.value);
    uT.uMoonS.value.set(1 - 0.5 * era.moon.swallow, era.moon.alpha);
    place(L.saturn.c, L.saturn.r, era.saturn.swallow, -0.6, 1.3, inv, uT.uSat.value, uT.uSatAx.value);
    uT.uSatPole.value.set(...L.saturn.pole, era.saturn.alpha);
    uT.uSatS.value.set(1 - 0.85 * era.saturn.swallow, L.saturn.ring[0], L.saturn.ring[1], (1 - era.saturn.swallow) ** 3);
    uT.uJup.value.set(...L.jupiter.c.map((x) => x * inv), L.jupiter.r * inv);
    uT.uMars.value.set(...L.mars.c.map((x) => x * inv), L.mars.r * inv);
    uT.uNear.value = bodies && m > 0 && (era.moon.alpha > 0.001 || era.saturn.alpha > 0.001) ? 1 : 0;
  }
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

  function render({ t = 0, cam, tan, clumps, ascii = false, intro, snap = null, era = PRESENT }) {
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
      uT.uClumps.value.forEach((v, i) => {
        v.fromArray(clumps, i * 4);
        v.w *= era.clumps;
      });
      setEra(era, t);
      const rocksOn = Boolean(debris && era.debris > 0);
      if (rocksOn) debris.draw(cam, tan, era, t, used.w, used.h);
      uT.uDebris.value = rocksOn ? 1 : 0;
      uT.uHoleZ.value = -(cam.pos[0] * cam.fwd[0] + cam.pos[1] * cam.fwd[1] + cam.pos[2] * cam.fwd[2]);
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
      debris?.dispose();
    },
  };
}
