// The scene under the lake: the cave and its cathedral in their own dim light, the tunnels and the cages at their ends, candles, fire, shafts of light and dripping water; in the cave's metres

import { fitLift } from './levers.js';
import { createStuff } from './stuff.js';
import { cells } from './geometry.js';
import { createFires } from './fires.js';
import { CHURCH } from './cathedral.js';
import { labLight } from './serverlab.js';
import { TUNNELS, FEET, STAIR, RAISED, wayFloor, within } from './cave.js';
import { CHAMBER, DOORS, WAY, at as alongWay, near } from './drifts.js';
import { GLIMS } from './leavings.js';
import { joined, mineFittings } from './fittings.js';
import { createTracks } from './tracks.js';

const { y: CY, z: CZ, pit: PIT } = CHURCH;
// lights inside the cathedral, then those out in the cave: where, how far they reach, and their colour times their strength
const FIRE = [1.0, 0.5, 0.19];
const GLASS = [0.92, 0.7, 0.44];
const SKY = [0.36, 0.82, 0.86];
const TUBE = [0.78, 0.9, 1.0];
const times = (c, k) => c.map((v) => v * k);
// a light that is the sky's: where, how far it reaches, how strong by day and by night
const byDay = (at, reach, day, night) => Object.assign([at, reach, times(SKY, night)], { day, night });
// how strong the fires over the nave are
const NAVE = 0.5;
const INSIDE = [
  ...[16, 28, 40, 52].map((z) => [[0, CY + 14, CZ + z], 27, times(FIRE, NAVE)]),
  ...[-1, 1].flatMap((k) => [22, 45].map((z) => [[k * 11.2, CY + 9, CZ + z], 19, times(GLASS, 0.5)])),
  [[0, CY + 8, CZ + 4], 17, times(GLASS, 0.4)],
  byDay([0, CY + 22, CZ + PIT.z], 36, 0.8, 0.22),
  // the lab's: over its tables, by the racks and before the great screen; the last number is how strong each is as it changes
  ...[-1, 1].map((k) => [[k * 9.4, CY + 4.5, CZ + PIT.z + 5], 17, times(TUBE, 0.6), 0.75]),
  ...[-1, 1].map((k) => [[k * 3.9, CY + 3.7, CZ + 34 + 3 * k], 12, times(TUBE, 0.6), 0.8]),
  ...[-1, 1].map((k) => [[k * 12, CY + 1.9, CZ + 31 - 9 * k], 13, times(TUBE, 0.5), 0.62]),
  // over the research tables
  ...[-1, 1].map((k) => [[k * 3.8, CY + 3.7, CZ + 16.8], 11, times(TUBE, 1.05)]),
  [[0, CY + 11, CZ + 49.5], 23, times(TUBE, 0.6), 0.9],
  [[0, CY - 3, CZ + PIT.z], 24, [1.5, 0.16, 0.06]],
  [[0, CY - 27, CZ + PIT.z], 34, [1.2, 0.1, 0.04]],
];
const OUTSIDE = [
  // what you hold in your hand, moved with you
  [[0, -999, 0], 1, [0, 0, 0]],
  ...TUNNELS.map((t) => [[t.x + 2.6 * Math.sin(t.yaw), 3.6, t.z + 2.6 * Math.cos(t.yaw)], 15, times(TUBE, 0.6)]),
  byDay([21, 14, 46], 46, 0.6, 0.02),
  [[0, CY + 7, CZ - 6], 30, times(GLASS, 0.8)],
  ...[-1, 1].map((k) => [[k * 17, CY + 24, CZ - 12], 34, times(GLASS, 0.34)]),
  ...[-1, 1].flatMap((k) => [24, 48].map((z) => [[k * 27, CY + 13, CZ + z], 32, times(GLASS, 0.42)])),
  [[0, CY + 16, CZ + PIT.z + 26], 32, times(GLASS, 0.25)],
  [[CHURCH.clock.x + 4, CHURCH.clock.foot + 40, CZ + CHURCH.clock.z - 12], 30, times(GLASS, 0.4)],
  byDay([0, CY + 50, CZ + PIT.z], 46, 0.7, 0.06),
  // the least cold light low on the crag, so its edge shows against the dark
  byDay([-50, 15, CZ - 34], 52, 0.24, 0.13),
  byDay([46, 13, CZ - 22], 52, 0.24, 0.13),
  // what the servers on their way up still give
  ...GLIMS.map(([at, reach, c, burns], i) => Object.assign([at, reach, c], { burns, own: i * 2.3 })),
];
// how strongly a lamp burns at s seconds: a waver, a fault that drops it out, a blink, or a screen's flicker
const BURNS = {
  waver: (s, i) => 0.88 + 0.12 * Math.sin(s * 5.1 + i) * Math.sin(s * 2.3 + i),
  fault: (s, i) => (Math.sin(s * 0.9 + i) * Math.sin(s * 0.37 + i * 2) > 0.62 ? 0.3 + 0.7 * Math.abs(Math.sin(s * 19)) : 1),
  blink: (s, i) => 0.06 + 0.94 * Math.max(0, Math.sin(s * 2.4 + i)) ** 3,
  screen: (s, i) => 0.85 + 0.15 * Math.sin(s * 8.3 + i) * Math.sin(s * 3.7 + 2 * i),
};
const ALL = [...INSIDE, ...OUTSIDE];
const LAMP = INSIDE.length;
// the cave's air, outside low, outside high and inside
const AIRS = { out: [0.003, 0.0095, 0.011], high: [0.0012, 0.004, 0.005], in: [0.013, 0.011, 0.01] };
// the sky through the roof's holes, by night and by day
const ABOVE = { night: [0.012, 0.045, 0.055], day: [0.56, 0.83, 0.8] };
// the tunnels: their lamps' colours, how many burn at once, how far in you no longer see the cave, and how far you see along
const LAMPS = { tube: [1.5, 1.92, 1.84], red: [2.1, 0.15, 0.07], circuit: [2.1, 1.2, 0.34], deep: [0.2, 0.86, 0.8] };
// the tunnels' metals are duller than the same ones above ground
const DULL = { cavern: [0.8, 0.88, 0.89], flag: 0.7, paint: 0.6, rust: [0.36, 0.29, 0.25], corr: [0.46, 0.45, 0.44], steel: 0.7 };
const NEAR = 8;
const LOST = 38;
const SEEN = 74;
const MINE = [0.0006, 0.0011, 0.0012];
// how much of its power and reach a tunnel's lamp still has
const WORN = { power: 0.5, reach: 0.64 };
const vec = (c) => `vec3(${c.map((v) => v.toFixed(3)).join(', ')})`;
// soft halos: where, how wide, their colour and strength
const HALOS = [
  [[0, CY + 6, CZ - 0.5], 15, GLASS, 0.12],
  [[0, CY + 20.5, CZ - 0.6], 17, GLASS, 0.13],
  [[CHURCH.clock.x, CHURCH.clock.foot + 38, CZ + CHURCH.clock.z - 5], 13, GLASS, 0.15],
  [[0, CY + 1, CZ + PIT.z], 17, [1, 0.16, 0.06], 0.3],
  ...TUNNELS.map((t) => [[t.x + 1.5 * Math.sin(t.yaw), 3.7, t.z + 1.5 * Math.cos(t.yaw)], 6, TUBE, 0.3]),
];

// whether a point is within the cathedral's walls, or down its pit
const ZONE = /* glsl */ `
bool inChurch(vec3 p) {
  p -= vec3(0.0, ${CY.toFixed(1)}, ${CZ.toFixed(1)});
  vec2 q = p.xz - vec2(0.0, ${PIT.z.toFixed(1)});
  if (length(q) < 15.2) return p.y < 36.4;
  return p.z > 1.0 && p.z < 60.0 && abs(p.x) < 15.1 && p.y < (abs(p.x) < 7.5 ? 30.4 : 14.0);
}
// how much of the light at p is the cathedral's own: none outside, all of it within, easing in past the open door
float churchly(vec3 p) {
  if (!inChurch(p)) return 0.0;
  p -= vec3(0.0, ${CY.toFixed(1)}, ${CZ.toFixed(1)});
  return max(smoothstep(1.0, 8.0, p.z), max(smoothstep(2.4, 5.6, abs(p.x)), smoothstep(5.5, 9.5, p.y)));
}`;
const HEAD = /* glsl */ `
varying vec3 vFogW;
uniform vec4 uHole[2];
uniform float uDay;
uniform vec4 uGlP[${ALL.length}];
uniform vec3 uGlC[${ALL.length}];
uniform float uBreathe;
float damp1(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f *= f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
${ZONE}`;
// the old stone's colour: what is left of its paint inside, and stains, rust, soot and moss everywhere
const COLOUR = /* glsl */ `
#ifdef MASONRY
  const bool COBBLED = MASONRY == 2;
  {
    vec3 cp = vFogW - vec3(0.0, ${(CY + CHURCH.floor).toFixed(2)}, ${CZ.toFixed(1)});
    vec2 cq = cp.xz - vec2(0.0, ${PIT.z.toFixed(1)});
    bool cr = length(cq) < 15.2;
    // along the face and up it
    vec2 cw2 = cr ? vec2(atan(cq.x, cq.y) * 14.5, cp.y) : abs(gN.x) > abs(gN.z) ? vec2(cp.z, cp.y) : vec2(cp.x, cp.y);
    if (abs(gN.y) > 0.75) cw2 = cp.xz;
    float c1 = damp1(cw2 * vec2(0.53, 0.41) + 3.0);
    float c2 = damp1(cw2 * vec2(1.9, 1.5) + 11.0);
    float c3 = damp1(cw2 * vec2(8.3, 7.1));
    vec3 ct = vColor.rgb;
    float cl = dot(ct, vec3(0.34, 0.45, 0.21));
    float dyed = smoothstep(0.12, 0.3, max(abs(ct.r - ct.g), abs(ct.b - ct.g)) / max(cl, 0.05));
#if MASONRY == 1
    // it has flaked away in patches, most where it is low and out of doors
    float flake = c1 * 0.5 + c2 * 0.32 + c3 * 0.18;
    float kept = smoothstep(0.012, -0.012, flake - (gIn ? 0.57 - 0.1 * exp(-0.5 * max(0.0, cp.y)) : 0.42));
    diffuseColor.rgb = mix(diffuseColor.rgb / max(ct, vec3(0.05)) * cl * vec3(1.12, 1.02, 0.88), diffuseColor.rgb, mix(1.0, kept * (0.72 + 0.4 * c3), dyed));
    if (gIn && dyed < 0.5) {
      float bare = dot(diffuseColor.rgb, vec3(0.3333)) * 9.0;
      vec4 dye = vec4(0.0);
      if (gN.y < -0.12 && cp.y > 7.6) {
        // night blue between the ribs, with gilt stars
        vec2 sg = cp.xz * 1.35;
        vec2 sf = fract(sg) - 0.5;
        float sa = atan(sf.y, sf.x) * 5.0;
        float star = smoothstep(0.02, -0.02, length(sf) - 0.13 - 0.06 * cos(sa)) * step(0.3, fract(sin(dot(floor(sg), vec2(12.9898, 78.233))) * 43758.5453));
        dye = vec4(mix(vec3(0.022, 0.045, 0.13), vec3(0.6, 0.4, 0.11), star), 0.92);
      } else if (abs(gN.y) < 0.5) {
        float low = cr ? 4.2 : 3.5;
        // dark red to shoulder height and over, a lattice on it, a gilt border along its top
        vec2 di = fract(vec2(cw2.x + cw2.y, cw2.x - cw2.y) * 0.95) - 0.5;
        float lat = smoothstep(0.05, 0.03, min(abs(di.x), abs(di.y))) + smoothstep(0.1, 0.08, length(abs(di) - 0.5));
        vec3 under = mix(cr ? vec3(0.018, 0.072, 0.075) : vec3(0.125, 0.02, 0.017), vec3(0.4, 0.25, 0.07), clamp(lat, 0.0, 1.0) * 0.75);
        float rim = step(low, cp.y) * step(cp.y, low + 0.42);
        under = mix(under, mix(vec3(0.42, 0.27, 0.08), vec3(0.02, 0.09, 0.1), step(0.5, fract(cw2.x * 1.2)) * step(low + 0.08, cp.y) * step(cp.y, low + 0.34)), rim);
        // pale plaster above, ruled with red joints
        vec2 jo = vec2(cw2.x / 1.15 + 0.5 * mod(floor(cp.y / 0.62), 2.0), cp.y / 0.62);
        jo = abs(fract(jo) - 0.5);
        float rule = smoothstep(0.475, 0.485, jo.x) + smoothstep(0.455, 0.47, jo.y);
        vec3 over = mix(vec3(0.21, 0.165, 0.105), vec3(0.24, 0.05, 0.035), clamp(rule, 0.0, 1.0));
        dye = vec4(mix(under, over, step(low + 0.42, cp.y)), cp.y < low + 0.42 ? 0.95 : 0.72);
      }
      float edge = smoothstep(0.03, 0.0, abs(flake - (0.57 - 0.1 * exp(-0.5 * max(0.0, cp.y)))));
      diffuseColor.rgb = mix(diffuseColor.rgb, dye.rgb * (0.55 + 0.45 * min(bare, 1.6)) * (0.7 + 0.6 * c2), dye.a * kept) * (1.0 + 0.35 * edge * step(0.01, dye.a));
    }
#endif
    // water runs down walls and leaves black, rust and green; damp and moss low down and on ledges out of doors
    if (abs(gN.y) < 0.6) {
      float run = damp1(vec2(cw2.x * 2.7, cw2.y * 0.13)) * 0.6 + damp1(vec2(cw2.x * 9.0, cw2.y * 0.31 + 5.0)) * 0.4;
      diffuseColor.rgb *= mix(1.0, 0.34, smoothstep(0.55, 0.75, run) * (0.5 + 0.5 * c1));
      float rusty = smoothstep(0.66, 0.8, damp1(vec2(cw2.x * 1.3 + 31.0, cw2.y * 0.07)) * 0.55 + run * 0.45);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.075, 0.022) * (0.5 + c3), 0.6 * rusty);
      diffuseColor.rgb *= mix(0.42, 1.0, smoothstep(-0.2, 1.7, cp.y + 1.1 * c2 + (gIn ? 0.0 : 3.0)));
    }
    float moss = smoothstep(0.5, 0.66, c1 * 0.45 + c2 * 0.4 + c3 * 0.15 + (gIn ? 0.13 * exp(-0.9 * max(0.0, cp.y)) - 0.09 : 0.04 * gN.y - 0.02)) * smoothstep(0.3, 0.62, damp1(cw2 * 23.0) * 0.55 + c3 * 0.45);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.022, 0.036, 0.014), vec3(0.06, 0.078, 0.027), c3), (gIn ? 0.5 : 0.72) * moss);
    diffuseColor.rgb *= 0.78 + 0.44 * c2;
  }
#else
  const bool COBBLED = false;
#endif`;
const lamps = (from, to, k) => /* glsl */ `for (int i = ${from}; i < ${to}; i++) {
      vec3 d = uGlP[i].xyz - vFogW;
      float r2 = dot(d, d);
      float R2 = uGlP[i].w * uGlP[i].w;
      if (r2 > R2) continue;
      d *= inversesqrt(r2);
      float e = 1.0 - r2 * r2 / (R2 * R2);
      float n = max(0.0, (dot(gN, d) + 0.18) / 1.18);
      vec3 c = uGlC[i] * (${k} * e * e / (1.0 + 14.0 * r2 / R2));
      gD += c * paintLight(n);
      gS += c * gK * n * pow(max(0.0, dot(gN, normalize(d + gV))), gEx);
    }`;
const LIGHT = /* glsl */ `
{
  vec3 gN = inverseTransformDirection(normal, viewMatrix);
  vec3 gV = normalize(cameraPosition - vFogW);
  bool gIn = inChurch(vFogW);
  float gW = churchly(vFogW);
  vec3 gD = vec3(0.0);
  vec3 gS = vec3(0.0);
  // stone and wood lie dull; only metal shines
  float gRough = clamp(mix(max(roughnessFactor, 0.84), roughnessFactor, metalnessFactor), 0.08, 1.0);
  float gUp = gN.y;
  // level ground takes its light smoothly, with no edge where one step meets the next
  paintStep *= 1.0 - smoothstep(0.7, 0.95, gUp);
${COLOUR}
  float pool = 0.0;
  vec2 cg = vFogW.xz * vec2(2.5, 3.1);
  float cw = fwidth(cg.x) + fwidth(cg.y);
  if (gUp > 0.75) {
    float wet = damp1(vFogW.xz * 0.23) * 0.62 + damp1(vFogW.xz * 0.71 + 7.0) * 0.26 + damp1(vFogW.xz * 2.3) * 0.12;
    float level = vFogW.y - ${(CY + CHURCH.floor).toFixed(2)};
    if (COBBLED && gIn && level < 0.045 && level > -0.2 && length(vFogW.xz - vec2(0.0, ${(CZ + PIT.z).toFixed(1)})) > 11.6) {
      // old cobbles: rounded stones each leaning its own way, dark gaps between, a few gone; water stands in the gaps first and over the stones where it is deep
      cg.x += 0.5 * mod(floor(cg.y), 2.0);
      float f1 = 9.0;
      float f2 = 9.0;
      vec2 to = vec2(0.0);
      vec2 who = vec2(0.0);
      for (int j = -1; j <= 1; j++)
        for (int i = -1; i <= 1; i++) {
          vec2 c = floor(cg) + vec2(float(i), float(j));
          vec2 o = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
          vec2 d = c + 0.5 + 0.36 * (o - 0.5) - cg;
          float l = sqrt(sqrt(dot(d * d, d * d)));
          if (l < f1) { f2 = f1; f1 = l; to = d; who = o; }
          else f2 = min(f2, l);
        }
      float fade = 1.0 - smoothstep(0.7, 2.2, cw);
      float crown = smoothstep(0.02, 0.34, f2 - f1) * (1.0 - 0.8 * step(0.95, who.y));
      gN = normalize(gN + fade * (vec3(-to.x, 0.0, -to.y) * 1.5 * (1.0 - crown) + vec3(who.x - 0.5, 0.0, who.y - 0.5) * 0.24 + 0.16 * vec3(damp1(vFogW.xz * 21.0) - 0.5, 0.0, damp1(vFogW.zx * 23.0) - 0.5)));
      diffuseColor.rgb *= mix(0.62, mix(0.16, 0.66 + 0.85 * who.x, crown) * (0.8 + 0.4 * damp1(vFogW.xz * 17.0)), fade);
      pool = smoothstep(-0.05, 0.07, (wet - 0.62) * 1.7 - 0.36 * mix(0.7, crown, fade));
    } else pool = smoothstep(0.72, 0.86, wet);
    pool *= smoothstep(0.75, 0.96, gUp) * smoothstep(0.5, 4.0, abs(vFogW.z - ${(CZ + 1).toFixed(1)}));
    gN = normalize(mix(gN, vec3(0.0, 1.0, 0.0), 0.88 * pool));
    gRough = mix(gRough, 0.13, 0.8 * pool);
  }
  float gEx = mix(110.0, 5.0, sqrt(gRough));
  float gK = mix(1.5, 0.05, sqrt(gRough));
  if (gW > 0.0) {
    ${lamps(0, INSIDE.length, 'gW')}
  }
  if (gW < 1.0) {
    ${lamps(INSIDE.length, ALL.length, '(1.0 - gW)')}
  }
  // daylight straight down through the roof's holes, a pool of it on what lies under them
  for (int i = 0; i < 2; i++) {
    float fall = uHole[i].w - vFogW.y;
    if (fall < 0.0 || uDay < 0.01) continue;
    float wide = min(uHole[i].z + 0.05 * fall, gIn ? 6.4 : 99.0);
    float in1 = 1.0 - smoothstep(0.62 * wide, 1.12 * wide, length(vFogW.xz - uHole[i].xy) + 1.6 * (damp1(vFogW.xz * 0.45) - 0.5));
    vec3 c = vec3(${SKY.map((v) => (0.35 + 0.65 * v).toFixed(2)).join(', ')}) * (3.4 * uDay * in1 * exp(-0.006 * fall));
    gD += c * paintLight(max(0.0, (gN.y + 0.12) / 1.12));
    gS += c * gK * 0.5 * max(0.0, gN.y) * pow(max(0.0, dot(gN, normalize(vec3(0.0, 1.0, 0.0) + gV))), gEx);
  }
  // the candles: two long rows down the nave, and rings round the steps
  if (gW > 0.0) {
    vec3 p = vFogW - vec3(0.0, ${(CY + CHURCH.floor + 0.3).toFixed(2)}, ${CZ.toFixed(1)});
    vec3 near[3];
    near[0] = vec3(-2.0, 0.0, clamp(p.z, 5.0, 57.0)) - p;
    near[2] = vec3(2.0, 0.0, clamp(p.z, 5.0, 57.0)) - p;
    vec2 q = p.xz - vec2(0.0, ${PIT.z.toFixed(1)});
    float ql = max(0.01, length(q));
    vec2 on = q / ql * clamp(ql, 7.2, 11.2);
    near[1] = vec3(on.x, 0.45, on.y + ${PIT.z.toFixed(1)}) - p;
    for (int i = 0; i < 3; i++) {
      float r2 = dot(near[i], near[i]) + 0.02;
      vec3 d = near[i] * inversesqrt(r2);
      float n = max(0.0, (dot(gN, d) + 0.35) / 1.35);
      vec3 c = vec3(1.0, 0.62, 0.3) * uBreathe * gW * 0.56 / (1.0 + 0.8 * r2);
      gD += c * paintLight(n);
      gS += c * gK * 0.6 * n * pow(max(0.0, dot(gN, normalize(d + gV))), gEx * 0.6);
    }
  }
  // the candles up the steps' two sides, and the bowls of fire at their foot and head
  if (gW < 1.0 && abs(vFogW.x) < 22.0 && vFogW.z > ${(STAIR.z0 - 18).toFixed(1)} && vFogW.z < ${(STAIR.z1 + 16).toFixed(1)}) {
    vec3 p = vFogW - vec3(0.0, 0.35, ${STAIR.z0.toFixed(1)});
    vec2 go = vec2(${CY.toFixed(1)}, ${(STAIR.z1 - STAIR.z0).toFixed(1)});
    vec2 on = go * clamp(dot(p.yz, go) / dot(go, go), 0.0, 1.0);
    for (int i = 0; i < 6; i++) {
      float k = mod(float(i), 2.0) * 2.0 - 1.0;
      bool fire = i > 1;
      vec3 d = (fire ? vec3(k * ${(STAIR.x + 0.68).toFixed(2)}, i > 3 ? ${(CY + 2.9).toFixed(1)} : 3.0, i > 3 ? go.y - 0.6 : 0.5) : vec3(k * ${(STAIR.x - 0.4).toFixed(1)}, on)) - p;
      float r2 = dot(d, d) + 0.02;
      d *= inversesqrt(r2);
      float e = max(0.0, 1.0 - r2 / (fire ? 240.0 : 40.0));
      vec3 c = (fire ? vec3(1.0, 0.47, 0.16) * 1.5 / (1.0 + 0.16 * r2) : vec3(1.0, 0.62, 0.3) * 0.4 / (1.0 + 0.8 * r2)) * uBreathe * e * e * (1.0 - gW);
      gD += c * paintLight(max(0.0, (dot(gN, d) + 0.2) / 1.2));
    }
  }
  // standing wet on level stone, and what it mirrors: candles and windows inside, the lit front and the shafts outside
  if (gUp > 0.75) {
    vec3 R = reflect(-gV, normalize(mix(gN, vec3(0.0, 1.0, 0.0), 0.75 * pool)));
    float glint = pool * (0.06 + 0.6 * pow(1.0 - max(0.0, dot(gN, gV)), 3.0));
    vec3 seen = vec3(0.0);
    if (gIn) {
      vec3 p = vFogW - vec3(0.0, ${(CY + CHURCH.floor).toFixed(2)}, ${CZ.toFixed(1)});
      float sx = R.x < 0.0 ? -1.0 : 1.0;
      for (int i = 0; i < 2; i++) {
        float t = ((i == 0 ? sx : -sx) * 2.0 - p.x) / R.x;
        vec3 h = p + R * t;
        if (t > 0.0) seen += vec3(0.95, 0.64, 0.34) * smoothstep(0.02, 0.26, h.y) * smoothstep(0.85, 0.42, h.y) * smoothstep(4.0, 8.0, h.z) * smoothstep(57.0, 52.0, h.z) * (0.45 + 0.55 * sin(h.z * 7.0) * sin(h.z * 2.9)) / (1.0 + 0.1 * t);
      }
      float t = (sx * 14.5 - p.x) / R.x;
      vec3 h = p + R * t;
      seen += vec3(0.5, 0.38, 0.24) * smoothstep(9.0, 12.0, h.z) * smoothstep(59.0, 56.0, h.z) * smoothstep(1.6, 1.0, abs(mod(h.z - 10.0, 6.0) - 3.0)) * smoothstep(2.6, 3.4, h.y) * smoothstep(11.0, 9.5, h.y);
      t = (${(PIT.z + 14).toFixed(1)} - p.z) / R.z;
      h = p + R * t;
      if (t > 0.0) seen += vec3(0.5, 0.38, 0.24) * smoothstep(9.5, 7.5, abs(h.x)) * smoothstep(1.7, 1.0, abs(mod(h.x + 2.6, 5.2) - 2.6)) * smoothstep(4.6, 5.6, h.y) * smoothstep(21.0, 18.0, h.y);
    } else {
      seen = ${vec(AIRS.out)} * (0.2 + 0.75 * R.y);
      vec3 h = vFogW + R * ((${CZ.toFixed(1)} - vFogW.z) / max(0.001, R.z)) - vec3(0.0, ${CY.toFixed(1)}, 0.0);
      if (R.z > 0.02 && vFogW.z < ${CZ.toFixed(1)}) seen += vec3(0.42, 0.31, 0.19) * (smoothstep(4.0, 1.5, abs(h.x)) * smoothstep(9.5, 6.5, h.y) + smoothstep(5.0, 3.4, length(h.xy - vec2(0.0, 20.5))));
    }
    gS += seen * glint * uBreathe;
    gD *= 1.0 - 0.45 * pool;
  }
  float up = 0.5 + 0.5 * gN.y;
  vec3 amb = mix(mix(vec3(0.0005, 0.001, 0.0012), vec3(0.0014, 0.0032, 0.0037), up), mix(vec3(0.014, 0.009, 0.007), vec3(0.007, 0.0085, 0.011), up), gW);
  reflectedLight.directDiffuse += gD * diffuseColor.rgb;
  reflectedLight.directSpecular += gS;
  reflectedLight.indirectDiffuse += amb * (1.0 - 0.6 * pool) * (1.0 - (1.0 - gW) * 0.45 * smoothstep(0.6, 1.0, gN.y)) * diffuseColor.rgb;
}`;
// the cave's air: teal and thick outside, brown smoke in the nave, red haze down the pit
const AIR = /* glsl */ `
  {
    float al = length(vFogW - cameraPosition);
    bool ai = inChurch(vFogW);
    float high = clamp((vFogW.y - 4.0) / 80.0, 0.0, 1.0);
    float aw = churchly(vFogW);
    vec3 ac = mix(mix(${vec(AIRS.out)}, ${vec(AIRS.high)}, high), ${vec(AIRS.in)}, aw);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, ac, 1.0 - exp(-al * mix(0.0108, 0.0062, aw)));
    float deep = ${(CY + CHURCH.floor).toFixed(2)} - vFogW.y;
    if (ai && deep > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.42, 0.045, 0.03) * (0.72 + 0.28 * uBreathe), 1.0 - exp(-deep / 21.0));
  }`;

// the tunnels' light and air: the lamps nearest you, wet stone, and a dusk that closes in
const MINE_HEAD = /* glsl */ `
varying vec3 vFogW;
uniform vec4 uMlP[${NEAR + 1}];
uniform vec3 uMlC[${NEAR + 1}];
uniform float uBreathe;
float damp1(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f *= f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}`;
const MINE_LIGHT = /* glsl */ `
{
  vec3 gN = inverseTransformDirection(normal, viewMatrix);
  vec3 gV = normalize(cameraPosition - vFogW);
  float pool = gN.y > 0.75 ? smoothstep(0.75, 0.96, gN.y) * smoothstep(0.71, 0.84, damp1(vFogW.xz * 0.31) * 0.62 + damp1(vFogW.xz * 0.83 + 7.0) * 0.26 + damp1(vFogW.xz * 2.6) * 0.12) : 0.0;
  gN = normalize(mix(gN, vec3(0.0, 1.0, 0.0), 0.8 * pool));
  float gRough = mix(clamp(mix(max(roughnessFactor, 0.84), roughnessFactor, metalnessFactor), 0.08, 1.0), 0.16, pool);
  float gEx = mix(120.0, 5.0, sqrt(gRough));
  float gK = mix(1.6, 0.06, sqrt(gRough)) * (1.0 + pool * 1.5 * pow(1.0 - max(0.0, dot(gN, gV)), 3.0));
  vec3 gD = vec3(0.0);
  vec3 gS = vec3(0.0);
  for (int i = 0; i < ${NEAR + 1}; i++) {
    vec3 d = uMlP[i].xyz - vFogW;
    float r2 = dot(d, d);
    float R2 = uMlP[i].w * uMlP[i].w;
    if (r2 > R2) continue;
    d *= inversesqrt(r2);
    float e = 1.0 - r2 * r2 / (R2 * R2);
    float n = max(0.0, (dot(gN, d) + 0.16) / 1.16);
    vec3 c = uMlC[i] * (e * e / (1.0 + 64.0 * r2 / R2));
    gD += c * paintLight(n);
    gS += c * gK * n * pow(max(0.0, dot(gN, normalize(d + gV))), gEx);
  }
  reflectedLight.directDiffuse += gD * (1.0 - 0.5 * pool) * diffuseColor.rgb;
  reflectedLight.directSpecular += gS;
  // no light but the lamps': the rock itself gives none
  reflectedLight.indirectDiffuse = vec3(0.0005, 0.0008, 0.0009) * diffuseColor.rgb;
  reflectedLight.indirectSpecular = vec3(0.0);
}`;
const MINE_AIR = /* glsl */ `
  gl_FragColor.rgb = mix(gl_FragColor.rgb, ${vec(MINE)}, 1.0 - exp(-length(vFogW - cameraPosition) * 0.032));`;

export const FLAME_VERT = /* glsl */ `
attribute vec4 aAt;
uniform float uTime;
varying vec2 vP;
varying float vSeed;
varying float vDim;
void main() {
  vSeed = fract(aAt.x * 7.13 + aAt.z * 3.71) * 6.28;
  vP = position.xy * 2.0;
  vec4 mv = modelViewMatrix * vec4(aAt.xyz + vec3(0.0, 0.055 * aAt.w, 0.0), 1.0);
  float far = -mv.z;
  float size = aAt.w * max(0.62, 0.021 * far);
  vDim = exp(-0.006 * far) * min(1.0, 0.62 * aAt.w / size * 1.6 + 0.25);
  mv.xy += position.xy * size;
  mv.z += 0.03;
  gl_Position = projectionMatrix * mv;
}`;
export const FLAME_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vP;
varying float vSeed;
varying float vDim;
void main() {
  float t = uTime * 5.0 + vSeed * 9.0;
  vec2 p = vP * vec2(7.5, 4.2);
  p.x += 0.16 * p.y * sin(t * 1.3) * smoothstep(-0.5, 1.2, p.y);
  float y = p.y + 0.35;
  float w = 0.42 * sqrt(max(0.0, 1.0 - pow(abs(y - 0.18) / 1.0, 2.0))) * (1.0 - 0.55 * smoothstep(0.0, 1.1, y));
  float core = smoothstep(w + 0.08, w - 0.12, abs(p.x)) * step(0.02, w);
  float d = length(vP);
  float waver = 0.9 + 0.1 * sin(t * 2.1) * sin(t * 3.3);
  vec3 c = vec3(1.0, 0.86, 0.5) * core * 1.2 + vec3(1.0, 0.5, 0.15) * waver * (0.2 * pow(max(0.0, 1.0 - d), 2.2) + 0.35 * exp(-d * d * 34.0));
  gl_FragColor = vec4(c * vDim, 1.0);
}`;
// a shaft of light from an opening, w × h across, falling as it goes, its silhouette soft
const RAY_VERT = /* glsl */ `
uniform float uDay;
varying float vSky;
attribute vec4 aSize;
attribute vec4 aTint;
varying float vT;
varying float vK;
varying vec4 vQ;
varying vec3 vW;
varying vec3 vTint;
varying vec3 vAxis;
void main() {
  float t = position.z;
  float sky = aTint.w == 0.0 ? 1.0 : 0.0;
  vSky = sky;
  float open = 1.0 + mix(0.55, 0.3, sky) * t;
  vec3 p = vec3(position.x * aSize.x * 0.5 * open, position.y * aSize.y * 0.5 * open - aTint.w * aSize.z * t, aSize.z * t);
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vQ = vec4(position.xy, (transpose(mat3(instanceMatrix)) * (cameraPosition - w.xyz)).xy / aSize.xy);
  vW = w.xyz;
  vAxis = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vec3(0.0, -aTint.w, 1.0));
  vT = t;
  vK = aSize.w * mix(1.0, uDay, sky);
  vTint = aTint.rgb;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const RAY_FRAG = /* glsl */ `
uniform float uTime;
uniform sampler2D uBrush;
varying float vSky;
varying float vT;
varying float vK;
varying vec4 vQ;
varying vec3 vW;
varying vec3 vTint;
varying vec3 vAxis;
${ZONE}
void main() {
  vec3 v = cameraPosition - vW;
  float far = length(v);
  v /= far;
  float down = dot(v, normalize(vAxis));
  float edge = pow(abs(dot(normalize(vQ.xy), normalize(vQ.zw + 1e-4))), mix(3.0, 1.6, vSky)) * smoothstep(0.98, 0.6, abs(down)) * smoothstep(0.0, 0.16, vT);
  float dust = 0.72 + 0.5 * texture2D(uBrush, vec2(vW.x + vW.z, vW.y * mix(1.0, 0.35, vSky)) * vec2(0.03, 0.03) + vec2(0.0, -uTime * 0.008), 4.0).g;
  float a = vK * edge * pow(1.0 - vT, mix(1.5, 0.45, vSky)) * dust * smoothstep(0.5, 5.0, far) * exp(-0.0045 * far);
  // gone before it meets a floor, so none is cut off in a line there
  float under = abs(vW.x) < ${(RAISED.x + 1).toFixed(1)} && vW.z > ${RAISED.z0.toFixed(1)} && vW.z < ${RAISED.z1.toFixed(1)} ? ${(CY + 0.4).toFixed(1)} : 0.4;
  a *= smoothstep(under, under + 4.0, vW.y);
  if (a < 0.002) discard;
  gl_FragColor = vec4(vTint * a, 1.0);
}`;
const HALO_VERT = /* glsl */ `
attribute vec4 aAt;
attribute vec4 aTint;
varying vec2 vP;
varying vec3 vC;
void main() {
  vP = position.xy * 2.0;
  vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0);
  float far = -mv.z;
  vC = aTint.rgb * aTint.a * exp(-0.0045 * far) * smoothstep(1.0, 9.0, far);
  mv.xyz += normalize(-mv.xyz) * 0.6;
  mv.xy += position.xy * aAt.w;
  gl_Position = far > 0.5 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const HALO_FRAG = /* glsl */ `
varying vec2 vP;
varying vec3 vC;
void main() {
  float a = pow(max(0.0, 1.0 - length(vP)), 2.4);
  if (a < 0.004) discard;
  gl_FragColor = vec4(vC * a, 1.0);
}`;
// snow blown in at the roof's holes, turning down through the light: aAt = its bearing, how far out, how far down and how fast
const FLAKE_VERT = /* glsl */ `
attribute vec4 aAt;
uniform float uTime;
uniform float uPx;
uniform float uDay;
uniform float uSnow;
uniform vec4 uHole[2];
varying float vA;
void main() {
  vec4 h = uHole[aAt.w > 0.5 ? 1 : 0];
  float t = fract(aAt.z + uTime * (0.9 + 0.8 * fract(aAt.w * 7.3)) / h.w);
  float a = aAt.x * 6.2832 + 0.25 * uTime * (aAt.y - 0.4) + 3.0 * t;
  float r = h.z * sqrt(aAt.y) * (0.75 + 0.5 * t);
  vec4 mv = viewMatrix * vec4(h.x + r * cos(a) + 0.4 * sin(uTime * 0.9 + aAt.z * 40.0), h.w * (1.0 - t), h.y + r * sin(a), 1.0);
  gl_Position = aAt.z < uSnow ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = clamp(0.05 * uPx / -mv.z, 0.0, 7.0);
  vA = (0.06 + 0.5 * uDay) * smoothstep(0.0, 0.08, t) * smoothstep(0.4, 2.0, -mv.z) * exp(0.012 * mv.z);
}`;
// drops falling from the spikes, and dust hanging in the air round the eye
const DROP_VERT = /* glsl */ `
attribute vec4 aAt;
uniform float uTime;
uniform float uPx;
varying float vA;
void main() {
  float wait = 3.0 + 5.0 * aAt.w;
  float t = mod(uTime + aAt.w * 37.0, wait);
  vec3 p = aAt.xyz - vec3(0.0, 4.9 * t * t, 0.0);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = p.y > -6.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = clamp(0.055 * uPx / -mv.z, 1.0, 9.0);
  vA = exp(0.012 * mv.z);
}`;
const MOTE_VERT = /* glsl */ `
attribute vec4 aAt;
uniform float uTime;
uniform float uPx;
uniform vec3 uEye;
varying float vA;
void main() {
  vec3 p = aAt.xyz * 22.0 + vec3(0.25 * sin(uTime * 0.21 + aAt.w * 20.0), -0.07 * uTime, 0.2 * cos(uTime * 0.17 + aAt.w * 31.0));
  p = uEye + mod(p - uEye + 11.0, 22.0) - 11.0;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((0.012 + 0.018 * aAt.w) * uPx / -mv.z, 0.0, 6.0);
  vA = 0.5 * smoothstep(11.0, 6.0, -mv.z) * smoothstep(0.4, 1.4, -mv.z) * (0.5 + 0.5 * sin(uTime * 0.7 + aAt.w * 60.0));
}`;
const DOT_FRAG = (c) => /* glsl */ `
varying float vA;
void main() {
  float a = vA * smoothstep(0.5, 0.15, length(gl_PointCoord - 0.5));
  if (a < 0.01) discard;
  gl_FragColor = vec4(${c} * a, 1.0);
}`;

// the spray in the lab's chamber: soft puffs that blow out of the walls and sink; uMat puts the chamber's own metres into the world
const SPRAY_VERT = /* glsl */ `
attribute vec4 aAt;
uniform float uTime;
uniform float uPx;
uniform float uSpray;
uniform vec3 uRoom;
uniform mat4 uMat;
varying float vA;
void main() {
  float t = fract(uTime * (0.22 + 0.2 * aAt.w) + aAt.w * 7.0);
  float side = aAt.x < 0.5 ? -1.0 : 1.0;
  vec3 p = vec3(side * uRoom.x * (1.0 - 1.25 * t * (0.4 + 0.6 * aAt.x)), 0.3 + aAt.y * uRoom.y - 0.5 * t * t, (aAt.z - 0.5) * uRoom.z);
  p.xz += 0.16 * vec2(sin(uTime * 1.3 + aAt.w * 40.0), cos(uTime * 1.1 + aAt.y * 30.0)) * t;
  vec4 mv = viewMatrix * uMat * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((0.16 + 1.0 * t) * uPx / -mv.z, 0.0, 420.0);
  vA = 0.055 * uSpray * smoothstep(0.0, 0.1, t) * (1.0 - t) * smoothstep(0.25, 0.9, -mv.z);
}`;

// how near a square of rock or church is drawn fine, in metres
const FINE = 24;
// and how near small things have to be to be drawn at all
const SMALL = 20;
// where the church is open to the cave: its door and its broken roof, the corners of each in turn
const MOUTHS = [
  [[-3.4, -0.6], [3.4, -0.6], [3.4, 9.6], [-3.4, 9.6]].map(([x, y]) => [x, CY + y, CHURCH.z + 0.4]),
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [6.5 * a, CY + 40, CHURCH.z + CHURCH.pit.z + 6.5 * b]),
];
// whether an eye at p is inside the church, past its doorway
const inChurch = ([x, y, z]) => Math.abs(x) < 16 && y > CY - 12 && y < CY + 34 && z > CHURCH.z + 0.4 && z < CHURCH.z + CHURCH.pit.z + 16;
// whether any of a box can be seen from p through a mouth
function showsThrough(mouth, p, box) {
  const [a, b, c, d] = mouth.map((q) => q.map((v, k) => v - p[k]));
  const mid = [0, 1, 2].map((k) => a[k] + c[k]);
  return [[a, b], [b, c], [c, d], [d, a]].every(([u, v]) => {
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const way = Math.sign(n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2]);
    // its corner furthest to the inner side
    const far = ['x', 'y', 'z'].reduce((s, k, i) => s + way * n[i] * ((way * n[i] > 0 ? box.max[k] : box.min[k]) - p[i]), 0);
    return far >= 0;
  });
}
// builds it from the made pieces { id: { parts, marks } }; paint: the town's stroke shaders { head, grade }, brush: its stroke texture
export function createBelow(THREE, { deep, paint, brush, painted = true }) {
  const scene = new THREE.Scene();
  const back = new THREE.Color().setRGB(...AIRS.high, THREE.SRGBColorSpace);
  scene.background = back;
  // the scene itself stays put, so still things are placed only once
  scene.matrixAutoUpdate = false;
  const owned = [];
  const keep = (x) => (owned.push(x), x);
  const U = {
    uBrush: brush,
    uFall: { value: 0 },
    uFrom: { value: new THREE.Vector3() },
    uMlP: { value: Array.from({ length: NEAR + 1 }, () => new THREE.Vector4(0, -999, 0, 1)) },
    uMlC: { value: Array.from({ length: NEAR + 1 }, () => new THREE.Vector3()) },
    uGlP: { value: ALL.map(([p, reach]) => new THREE.Vector4(...p, reach)) },
    uGlC: { value: ALL.map(([, , c]) => new THREE.Vector3(...c)) },
    uBreathe: { value: 1 },
    uDay: { value: 0 },
    uSnow: { value: 0 },
    uHole: { value: [new THREE.Vector4(0, 0, 1, -999), new THREE.Vector4(0, 0, 1, -999)] },
    uTime: { value: 0 },
    uPx: { value: 600 },
    uEye: { value: new THREE.Vector3() },
    uFogCol: { value: new THREE.Color(0.05, 0.07, 0.075) },
    uHazeD: { value: 0.004 },
  };
  const coats = new Set();
  // a material in the cave's own light and air, or in the tunnels'
  const coat = (HEAD, LIGHT, AIR, zone) => (m, tag) => {
    coats.add(m);
    if (painted) m.defines = { ...m.defines, PAINT: '' };
    m.fog = false;
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      before?.call(m, s, r);
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFogW;').replace('#include <fog_vertex>', '#include <fog_vertex>\n  vFogW = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${HEAD}\n${paint.head}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIGHT}`)
        .replace('#include <fog_fragment>', `${paint.grade}\n${AIR}`);
    };
    m.customProgramCacheKey = () => `${zone}:${m.type}:${tag}`;
    return m;
  };
  const fogged = coat(HEAD, LIGHT, AIR, 'cave');
  const dug = coat(MINE_HEAD, MINE_LIGHT, MINE_AIR, 'mine');
  const [stuff, digs] = [fogged, dug].map((air) => createStuff(THREE, { fogged: air, keep, flick: { value: 1 }, insideGlow: (m) => m, dry: true }));
  const blind = keep(new THREE.MeshBasicMaterial({ colorWrite: false }));

  const wicks = [];
  const rays = [];
  const skies = [];
  const fires = [];
  const drips = [];
  const place = new THREE.Vector3();
  // a big piece as its squares of ground, sharing one set of corners
  // the room inside the church: what stands wholly in it is not seen from the cave but through its mouths
  const nave = new THREE.Box3(new THREE.Vector3(-15, CY - 1, CHURCH.z + 1), new THREE.Vector3(15, CY + 26, CHURCH.z + CHURCH.pit.z + 13));
  const cut = (mesh, part) => {
    if (mesh.name === 'one' && mesh.geometry.index.count > 90000) {
      // what stands in the church apart from the rest, then each by squares
      const [I, P] = [mesh.geometry.index.array, mesh.geometry.attributes.position.array];
      const [inner, outer] = [[], []];
      const at = new THREE.Vector3();
      for (let i = 0; i < I.length; i += 3) (nave.containsPoint(at.fromArray(P, 3 * I[i])) && nave.containsPoint(at.fromArray(P, 3 * I[i + 1])) && nave.containsPoint(at.fromArray(P, 3 * I[i + 2])) ? inner : outer).push(I[i], I[i + 1], I[i + 2]);
      part = { cells: [inner, outer].flatMap((list) => cells({ index: new I.constructor(list), position: P })) };
    }
    if (!part?.cells) return [mesh];
    const square = (index, box, grade) => {
      const g = keep(new THREE.BufferGeometry());
      for (const [name, a] of Object.entries(mesh.geometry.attributes)) g.setAttribute(name, a);
      g.setIndex(new THREE.BufferAttribute(index, 1));
      g.boundingBox = new THREE.Box3(new THREE.Vector3(...box.slice(0, 3)), new THREE.Vector3(...box.slice(3)));
      g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
      return Object.assign(new THREE.Mesh(g, mesh.material), { userData: { grade } });
    };
    return part.cells.flatMap(({ index, box, far }) => (far ? [square(index, box, 'near'), square(far, box, 'far')] : [square(index, box)]));
  };
  const HIDES = new Set(['cavern', 'gothic', 'flag', 'lead'].map((k) => stuff.mats[k]));
  const raise = (id, lib = stuff) => {
    const group = new THREE.Group();
    const { main, fine } = lib.make(deep[id]);
    for (const part of [main, fine]) for (const mesh of [...part.children]) {
      const squares = cut(mesh, deep[id].parts.find((p) => p.index === mesh.geometry.index.array));
      group.add(...(part === main || id !== 'cathedral' ? squares : squares.filter((m) => m.userData.grade !== 'far').map((m) => Object.assign(m, { userData: { grade: 'small' } }))));
    }
    group.traverse((m) => (m.castShadow = m.receiveShadow = false));
    for (const m of group.children) (m.matrixAutoUpdate = false), (m.matrixWorldNeedsUpdate = true);
    // the big things' depth first, so nothing behind them is ever lit
    for (const mesh of [...group.children]) {
      if (!mesh.material?.isMeshStandardMaterial || mesh.material.transparent || (lib === stuff && !HIDES.has(mesh.material))) continue;
      const first = new THREE.Mesh(mesh.geometry, blind);
      first.renderOrder = -1;
      mesh.add(first);
    }
    scene.add(group);
    return group;
  };
  // the windows only smoulder down here
  stuff.glows.stained?.color.setRGB(0.62, 0.42, 0.22).multiplyScalar(0.72);
  const cavern = raise('cavern');
  const cathedral = raise('cathedral');
  const court = deep.forecourt ? raise('forecourt') : new THREE.Group();
  for (const m of [...cavern.children, ...cathedral.children, ...court.children]) if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
  for (const m of cathedral.children) m.userData = { ...m.userData, indoors: nave.containsBox(m.geometry.boundingBox) };
  // a square of rock or church as it is drawn from eye p: fine near by, rough further off
  const graded = (m, p) => !m.userData.grade || (m.geometry.boundingBox.distanceToPoint(p) < (m.userData.grade === 'small' ? SMALL : FINE)) === (m.userData.grade !== 'far');
  const shown = { cave: true, rock: 0, pieces: 0, of: 0, lamps: [], slides: 0, sprays: 0, wet: false };
  let mist = null;
  // a cage at the foot of every shaft, its lamp hung from the hood
  const [once, taken] = [new Map(), new Set()];
  const part = (id) => {
    if (!once.has(id)) once.set(id, raise(id, digs));
    const q = taken.has(id) ? once.get(id).clone() : once.get(id);
    taken.add(id);
    return q;
  };
  const cages = FEET.map((foot) => {
    const [group, lamp, hook] = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
    hook.position.set(0, 2.28, 0);
    hook.add(lamp);
    group.add(hook);
    group.position.set(foot.x, foot.y, foot.z);
    group.rotation.y = foot.yaw;
    const lab = foot.id === 'lab';
    group.add(part(lab ? 'cabin' : 'cage'));
    const works = fitLift(group, part, lab, 1);
    if (!lab) lamp.add(part('lamp'));
    scene.add(group);
    return { foot, group, hook, works };
  });
  // the lab's contamination doors, two leaves each that slide apart as you come near, and the spray between the first two
  const deepLab = TUNNELS.find((q) => q.id === 'lab');
  const doors = deep['lock-steel'] ? DOORS.map(({ s, leaf, off }) => {
    const { x, z, yaw } = alongWay(deepLab, s);
    const group = new THREE.Group();
    group.position.set(x, wayFloor({ t: deepLab, s }) + 0.024, z);
    group.rotation.y = yaw;
    const leaves = [-1, 1].map((k) => { const g = new THREE.Group(); g.add(part(leaf)); g.position.set((k * WAY.w) / 4, 0, off); group.add(g); return g; });
    scene.add(group);
    return { s, at: group.position, group, leaves, open: 0 };
  }) : [];
  const spray = { value: 0 };
  let clock = null;
  // slides them for an eye at p; true while one of them starts to move
  function pass(p, s, still, inside) {
    const dt = clock === null || still ? 9 : Math.min(0.1, Math.max(0, s - clock));
    clock = s;
    const here = inside?.t === deepLab;
    for (const d of doors) {
      d.group.visible = here && Math.abs(inside.s - d.s) < SEEN;
      const want = here && Math.hypot(d.at.x - p[0], d.at.z - p[2]) < 3.7 ? 1 : 0;
      if (want !== d.want) (d.want !== undefined && d.group.visible && shown.slides++, (d.want = want));
      d.open += Math.sign(want - d.open) * Math.min(Math.abs(want - d.open), 2.6 * dt);
      const o = d.open * d.open * (3 - 2 * d.open);
      d.leaves.forEach((g, i) => (g.position.x = (i ? 1 : -1) * (WAY.w / 4 + 0.92 * o)));
    }
    const wet = here && inside.s > CHAMBER[0] - 0.2 && inside.s < CHAMBER[1] + 0.2;
    if (wet !== shown.wet) (wet && shown.sprays++, (shown.wet = wet));
    spray.value += Math.sign((wet ? 1 : 0) - spray.value) * Math.min(Math.abs((wet ? 1 : 0) - spray.value), (wet ? 1.8 : 0.5) * dt);
    if (still) spray.value = 0;
    if (mist) mist.visible = spray.value > 0.01;
  }
  // the tunnels, by the pieces they are cut into: where each is, and in which tunnel how far along
  const pieces = [];
  const [away, there] = [new THREE.Box3(), new THREE.Vector3()];
  const watch = (mesh, id) => {
    away.setFromBufferAttribute(mesh.geometry.attributes.position);
    if (mesh.geometry.boundingBox) away.copy(mesh.geometry.boundingBox);
    away.getCenter(there);
    pieces.push({ mesh, id, at: there.clone(), r: 0.5 * away.getSize(new THREE.Vector3()).length(), s: near(there.x, there.z)?.s ?? 0 });
  };
  const lit = TUNNELS.map((t) => ({ at: new THREE.Vector3(t.x + 2.6 * Math.sin(t.yaw), 3.6, t.z + 2.6 * Math.cos(t.yaw)), reach: 15, c: times(TUBE, 0.95), waver: false }));
  const halos = [...HALOS];
  for (const t of TUNNELS) {
    const id = `mine-${t.id}`;
    if (!deep[id]) continue;
    const group = raise(id, digs);
    for (const m of group.children) watch(m, t.id);
    for (const m of deep[id].marks) {
      const p = place.setFromMatrixPosition(new THREE.Matrix4().fromArray(m.at)).toArray();
      if (m.name === 'drip') drips.push([...p, (drips.length * 0.618) % 1]);
      else if (m.name === 'lamp') {
        lit.push({ at: new THREE.Vector3(...p), reach: 1.3 * WORN.reach * m.reach, c: times(LAMPS[m.colour], (WORN.power * m.power) / 11), waver: m.colour === 'tube' && lit.length % 7 === 4, beat: m.colour === 'circuit' });
        if (m.halo) halos.push([p, 2.6 * m.halo, LAMPS[m.colour], m.colour === 'deep' ? 0.1 : 0.17]);
      }
    }
  }
  for (const id of ['cavern', 'cathedral', 'forecourt', ...TUNNELS.map((t) => `mine-${t.id}`)].filter((q) => deep[q]))
    for (const m of deep[id].marks) {
      const at = new THREE.Matrix4().fromArray(m.at);
      const p = place.setFromMatrixPosition(at).toArray();
      if (id.startsWith('mine')) continue;
      if (m.name === 'wick') wicks.push([...p, m.size]);
      else if (m.name === 'drip') drips.push([...p, (wicks.length * 0.37 + drips.length * 0.618) % 1]);
      else if (m.name === 'fire') fires.push({ at: new THREE.Vector3(...p), size: m.size, wide: m.wide, level: 1, wild: true, embers: [] });
      else if (m.name === 'ray') rays.push({ at, size: [m.w, m.h, m.long, 0.15 * m.k], tint: [...GLASS, 0.42] });
      else if (m.name === 'sky') {
        U.uHole.value[skies.length].set(p[0], p[2], m.r, p[1]);
        skies.push(new THREE.CircleGeometry(1.5 * m.r, 28).rotateX(Math.PI / 2).translate(p[0], p[1] - 0.4, p[2]));
        rays.push({ at: at.multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), size: [2 * m.r, 2 * m.r, m.down + 3, 0.5], tint: [...SKY, 0] });
      }

    }
  // the sky itself, over each hole
  const open = keep(new THREE.MeshBasicMaterial({ toneMapped: false }));
  const above = skies.map((g) => scene.add(new THREE.Mesh(keep(g), open)).children.at(-1));
  // many copies of one flat shape, each with its own vec4s
  const many = (geometry, count, names, uniforms, vert, frag, more = {}) => {
    const g = keep(new THREE.InstancedBufferGeometry());
    g.index = geometry.index;
    for (const [k, a] of Object.entries(geometry.attributes)) g.setAttribute(k, a);
    for (const [name, list] of Object.entries(names)) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
    g.instanceCount = count;
    const m = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...more })));
    m.frustumCulled = false;
    m.renderOrder = 3;
    scene.add(m);
    return m;
  };
  const quad = keep(new THREE.PlaneGeometry(1, 1));
  const flames = many(quad, wicks.length, { aAt: wicks }, U, FLAME_VERT, FLAME_FRAG);
  const glow = many(quad, halos.length, { aAt: halos.map(([p, w]) => [...p, w]), aTint: halos.map(([, , c, k]) => [...c, k]) }, U, HALO_VERT, HALO_FRAG);
  const tube = keep(new THREE.CylinderGeometry(1, 1, 1, 20, 6, true).rotateX(Math.PI / 2).translate(0, 0, 0.5));
  const beams = new THREE.InstancedMesh(keep(tube.clone()), keep(new THREE.ShaderMaterial({ uniforms: U, vertexShader: RAY_VERT, fragmentShader: RAY_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })), rays.length);
  rays.forEach((q, i) => beams.setMatrixAt(i, q.at));
  beams.geometry.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(rays.flatMap((q) => q.size)), 4));
  beams.geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(rays.flatMap((q) => q.tint)), 4));
  beams.frustumCulled = false;
  beams.renderOrder = 4;
  scene.add(beams);
  const dots = (list, vert, frag, uniforms = U) => {
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(list.length * 3), 3));
    g.setAttribute('aAt', new THREE.BufferAttribute(new Float32Array(list.flat()), 4));
    const m = new THREE.Points(g, keep(new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    m.frustumCulled = false;
    m.renderOrder = 5;
    scene.add(m);
    return m;
  };
  dots(Array.from({ length: 520 }, (_, i) => [(i * 0.7548776) % 1, (i * 0.5698402) % 1, (i * 0.4381) % 1, (i * 0.6180339) % 1]), FLAKE_VERT, DOT_FRAG('vec3(0.8, 0.95, 0.95)'));
  dots(drips, DROP_VERT, DOT_FRAG('vec3(0.4, 0.62, 0.66)'));
  dots(Array.from({ length: 420 }, (_, i) => [(i * 0.7548776) % 1, (i * 0.5698402) % 1, (i * 0.4381) % 1, (i * 0.6180339) % 1]), MOTE_VERT, DOT_FRAG('vec3(0.42, 0.4, 0.34)'));
  const blaze = createFires(THREE, { fires, smokes: [], keep, fogU: { uBrush: brush, uFogCol: U.uFogCol, uHazeD: U.uHazeD } });
  scene.add(blaze.group);
  const tracks = createTracks(THREE, { coat: dug });
  scene.add(tracks.mesh);
  const lampAt = new THREE.Vector3();
  Object.assign(shown, { of: pieces.length });
  if (doors.length) {
    const [a, b] = CHAMBER;
    const m = (a + b) / 2;
    const { x, z, yaw } = alongWay(deepLab, m);
    const uMat = { value: new THREE.Matrix4().makeRotationY(yaw).setPosition(x, wayFloor({ t: deepLab, s: m }), z) };
    mist = dots(Array.from({ length: 130 }, (_, i) => [(i * 0.7548776) % 1, (i * 0.5698402) % 1, (i * 0.4381) % 1, (i * 0.6180339) % 1]), SPRAY_VERT, DOT_FRAG('vec3(0.72, 0.95, 0.92)'), { ...U, uMat, uSpray: spray, uRoom: { value: new THREE.Vector3(1.85, 2.3, b - a) } });
    mist.visible = false;
  }
  // the pack's machines and pipes in the tunnels, a few metres of tunnel to a mesh
  const tones = new Map();
  function furnish(kit) {
    const { list, tone } = mineFittings(THREE);
    const by = new Map();
    for (const p of list) by.set(`${p.id}|${Math.floor(p.s / 16)}`, [...(by.get(`${p.id}|${Math.floor(p.s / 16)}`) ?? []), p]);
    for (const [key, group] of by)
      for (const { model, material, geometry } of joined(THREE, kit, group)) {
        if (!tones.has(material.uuid)) {
          const m = keep(dug(material.clone(), 'prop'));
          m.color.multiplyScalar(tone[model] ?? tone.all);
          tones.set(material.uuid, m);
        }
        geometry.computeBoundingBox();
        const mesh = new THREE.Mesh(keep(geometry), tones.get(material.uuid));
        scene.add(mesh);
        watch(mesh, key.split('|')[0]);
        shown.of = pieces.length;
      }
  }
  // the lamps that burn for an eye at p: the nearest ones, the last of them fading out before another takes its place
  function light(p, s, still, own) {
    for (const q of lit) q.d = q.at.distanceTo(p);
    lit.sort((a, b) => a.d - b.d);
    const last = lit[NEAR - 1]?.d ?? Infinity;
    shown.lamps = [];
    for (let i = 0; i < NEAR; i++) {
      const q = i === NEAR - 1 ? own : lit[i];
      if (!q) continue;
      const fade = q === own ? 1 : 1 - THREE.MathUtils.smoothstep(q.d, 0.82 * last, last);
      const waver = still ? 1 : q.waver ? 0.35 + 0.65 * Math.min(1, Math.max(0, 1.4 + 1.6 * Math.sin(s * 2.3 + q.at.x) + Math.sin(s * 17 + q.at.z) + 0.8 * Math.sin(s * 31))) : q.beat ? 0.78 + 0.22 * Math.sin(s * 1.9 - 0.6 * q.at.y) : 1;
      U.uMlP.value[i].set(q.at.x, q.at.y, q.at.z, q.reach);
      U.uMlC.value[i].set(...q.c).multiplyScalar(fade * waver);
      shown.lamps.push(q.at);
    }
  }

  return {
    scene,
    shown,
    tracks,
    stats: { candles: wicks.length, rays: rays.length, fires: fires.length, lights: ALL.length + lit.length },
    upgrade(kit) {
      stuff.upgrade(kit);
      digs.upgrade(kit);
      digs.mats.paint.color.setScalar(1);
      for (const [kind, c] of Object.entries(DULL)) typeof c === 'number' ? digs.mats[kind].color.multiplyScalar(c) : digs.mats[kind].color.setRGB(...c);
      if (TUNNELS.some((t) => deep[`mine-${t.id}`])) furnish(kit);
      scene.environment = kit.env;
      scene.environmentIntensity = 0.05;
    },
    setPaint(on) {
      for (const m of coats) {
        m.defines ??= {};
        if (on) m.defines.PAINT = '';
        else delete m.defines.PAINT;
        m.needsUpdate = true;
      }
    },
    // sets the moment: seconds s, the eye, which lift's cage hangs how far down and how its lamp swings, px per metre a metre off, the light in your hand { at, colour, reach }, and how much daylight and snow there is up above, 0..1
    update({ s, still, pos, lift = 'tarn', depth = null, swing = [0, 0], works = undefined, px = 600, hand = null, day = 0, snow = 0 }) {
      U.uTime.value = s;
      U.uDay.value = 0.05 + 0.95 * day;
      U.uSnow.value = snow;
      open.color.setRGB(...ABOVE.night.map((v, i) => v + (ABOVE.day[i] - v) * day), THREE.SRGBColorSpace);
      ALL.forEach((q, i) => q.day && U.uGlC.value[i].set(...SKY).multiplyScalar(q.night + (q.day - q.night) * day));
      tracks.at(s);
      U.uPx.value = px;
      U.uEye.value.set(...pos);
      U.uBreathe.value = still ? 1 : 0.9 + 0.07 * Math.sin(s * 2.7) * Math.sin(s * 4.1 + 1) + 0.05 * Math.sin(s * 0.7);
      stuff.pulse.value = digs.pulse.value = still ? 0.9 : s % 6283;
      let own = null;
      for (const { foot, group, hook, works: fit } of cages) {
        const mine = foot.id === lift;
        fit(mine ? works : undefined);
        group.position.y = foot.y + (mine && depth !== null ? foot.deep - depth : 0);
        hook.rotation.set(mine ? swing[1] : 0, 0, mine ? swing[0] : 0);
        if (mine) (group.updateMatrixWorld(true), (own = hook));
      }
      lampAt.set(0, -0.57, 0).applyMatrix4(own.matrixWorld);
      const flick = still ? 1 : 0.92 + 0.08 * Math.sin(s * 9.1) * Math.sin(s * 5.3);
      const oil = lift === 'lab' ? [1.0, 1.08, 1.2] : [1.5 * flick, 0.86 * flick, 0.36 * flick];
      for (const [P, C] of [[U.uGlP.value[LAMP], U.uGlC.value[LAMP]], [U.uMlP.value[NEAR], U.uMlC.value[NEAR]]]) {
        P.set(...(hand?.at ?? [0, -999, 0]), hand?.reach ?? 1);
        C.set(...(hand?.colour ?? [0, 0, 0]));
      }
      light(U.uEye.value, s, still, { at: lampAt, reach: 8, c: times(oil, 0.5) });
      // only what can be seen from here: the cave and the tunnels' mouths, or the stretch of tunnel round you
      const q = near(pos[0], pos[2]);
      const inside = within(q) ? q : null;
      pass(pos, s, still, inside);
      shown.cave = !inside || inside.s < LOST;
      for (const o of [cavern, cathedral, court, flames, beams, blaze.group, ...above]) o.visible = shown.cave;
      if (shown.cave) {
        const eye = U.uEye.value;
        const church = inChurch(pos);
        shown.rock = 0;
        for (const m of cavern.children) if ((m.visible = graded(m, eye) && (!church || MOUTHS.some((q) => showsThrough(q, pos, m.geometry.boundingBox))))) shown.rock++;
        for (const m of cathedral.children) m.visible = graded(m, eye) && (church || !m.userData.indoors || MOUTHS.some((q) => showsThrough(q, pos, m.geometry.boundingBox)));
        for (const m of court.children) m.visible = graded(m, eye) && (!church || showsThrough(MOUTHS[0], pos, m.geometry.boundingBox));
      }
      shown.pieces = 0;
      for (const p of pieces) {
        p.mesh.visible = inside ? p.id === inside.t.id && Math.hypot(p.at.x - pos[0], p.at.z - pos[2]) - p.r < SEEN && Math.abs(p.s - inside.s) < SEEN + 20 : p.s < LOST;
        if (p.mesh.visible) shown.pieces++;
      }
      for (const { foot, group } of cages) group.visible = Boolean(inside) && inside.t.id === foot.id && inside.s > inside.t.long - SEEN;
      for (let i = 0; i < 4; i++) {
        const k = still ? 1 : 0.88 + 0.12 * Math.sin(s * (7 + i) + i * 2) * Math.sin(s * 3.1 + i);
        U.uGlC.value[i].set(...FIRE).multiplyScalar(NAVE * k);
      }
      ALL.forEach((q, i) => q.burns && U.uGlC.value[i].set(...q[2]).multiplyScalar(still ? 1 : BURNS[q.burns](s, q.own)));
      INSIDE.forEach(([, , , k], i) => k && U.uGlC.value[i].set(...labLight(i, still ? 0 : s)).multiplyScalar(k));
      blaze.update(s, still, [0.12, 0.05]);
    },
    // everything drawn, for warming up
    pieces: () => {
      const out = [];
      scene.traverse((o) => o.geometry && out.push(o));
      return out;
    },
    flames,
    glow,
    dispose() {
      beams.dispose();
      tracks.dispose();
      owned.forEach((x) => x.dispose());
    },
  };
}
