// The scene over the mountain: the tunnel to its lift, the manor and its rooms by their own lamps, the grounds under a red sky; in the manor's metres

import { createStuff } from './stuff.js';
import { createFires } from './fires.js';
import { createPortals } from './portals.js';
import { createTracks } from './tracks.js';
import { FLAME_VERT, FLAME_FRAG } from './below.js';
import { CELLAR, ROOMS, openings, placeAt, inTunnel, shows } from './manorplan.js';
import { BYRE, COACHES, GREENHOUSE, GROUND, LODGE, PALMS, RING, STABLE, TOMB, FIRS, groundAt, groundData } from './gardenplan.js';
import { LEVER, lean } from './levers.js';
import { createForest, forestFrom } from './forest.js';
import { DOORS_OF, SIZES, leafAt } from './manordoors.js';
import { createLife } from './manorlife.js';

// how many lamps light one place, and the rows of the lamps' table: the open air, the tunnel, every room, then the cellar
const N = 24;
const ROW = new Map([['out', 0], ['tunnel', 1], ...ROOMS.map((q, i) => [q.id, i + 2]), ['cellar', ROOMS.length + 2]]);
// what the lamps burn: their colour, strongest first
const FLAME = [0.92, 0.52, 0.23];
// the sky, black going red to its foot: its glow low and high, the air's colour, and the light it throws
const SKY = { low: [0.17, 0.046, 0.042], high: [0.02, 0.0075, 0.013], air: [0.064, 0.027, 0.032], glow: [0.15, 0.094, 0.1], from: [-0.46, 0.62, 0.64] };
// where the moon hangs, over the house as you come to it
const MOON = [0.2, 0.52, -0.83];
// the kinds not drawn from far off
const TENDER = /^(vine|petal|wax|china|glasspane|bone)/;
// the least light there is indoors, by the room's kind
const DIM = { hall: 0.019, throne: 0.016, ballroom: 0.019, corridor: 0.013, stairs: 0.018, cellar: 0.017 };
const vec = (c) => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`;
const unit = (v) => v.map((c) => c / Math.hypot(...v));

const HEAD_GLSL = /* glsl */ `
varying vec3 vFogW;
varying float vRoom;
uniform sampler2D uLamps;
uniform sampler2D uDeep;
uniform mat4 uDeepM;
uniform vec4 uHand;
uniform vec3 uHandC;
uniform sampler2D uGround;
uniform float uFlash;
// how much snow lies on what is drawn, and whether the sky is open over it
float gSnow = 0.0;
float gOpen = 1.0;
float damp1(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f *= f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5453);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
}
// how much of the sky's glow reaches p past the house and the hedges
float reached(vec3 p, vec3 n) {
  vec3 q = (uDeepM * vec4(p + n * 0.22, 1.0)).xyz;
  if (abs(q.x - 0.5) > 0.49 || abs(q.y - 0.5) > 0.49) return 1.0;
  float s = 0.0;
  float a = 6.2832 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
  for (int i = 0; i < 6; i++) {
    float r = (0.35 + 0.33 * float(i)) / 3072.0 * 1.6;
    float t = a + 2.4 * float(i);
    s += step(q.z - 0.0003, textureLod(uDeep, q.xy + r * vec2(cos(t), sin(t)), 0.0).r);
  }
  return s / 6.0;
}`;
// what snow is painted with
const WHITE = [0.7, 0.725, 0.78];
// how high the snow lies at p, trodden 0..1: wide drifts, ripples the wind left across them, boot-worn ways
const DRIFT = /* glsl */ `
float drift1(vec2 p, float trod) {
  float r = damp1(vec2(p.x * 1.1 + p.y * 0.6, p.y * 0.34 - p.x * 0.2) * 1.7 + 1.4 * damp1(p * 0.5));
  return mix(0.34 * damp1(p * 0.31) + 0.11 * damp1(p * 1.27 + 5.0) + 0.05 * r, 0.035 * damp1(p * 3.7) + 0.02 * damp1(p * 8.3), trod) - 0.16 * trod;
}`;
// the ground's own colours: gravel, soil, dry grass, and rock and snow on the mountains round it
const EARTH = /* glsl */ `
#if defined(MASONRY) && MASONRY == 3
  {
    vec2 p = vFogW.xz;
    // the mouth of the lift's shaft
    if (vFogW.y < 1.0 && abs(p.x) < 1.74 && abs(p.y - 128.0) < 1.79) discard;
    if (abs(p.x - ${STABLE.lift.x.toFixed(1)}) < 1.44 && abs(p.y - ${STABLE.lift.z.toFixed(1)}) < 1.44) discard;
    float r = length(p - vec2(${RING.x.toFixed(1)}, ${RING.z.toFixed(1)}));
    vec4 g = textureLod(uGround, (p - vec2(${GROUND.x.toFixed(1)}, ${GROUND.z.toFixed(1)})) / ${GROUND.size.toFixed(1)} + 0.5, 0.0);
    g *= step(abs(p.x - ${GROUND.x.toFixed(1)}), ${(GROUND.size / 2).toFixed(1)}) * step(abs(p.y - ${GROUND.z.toFixed(1)}), ${(GROUND.size / 2).toFixed(1)});
    float n1 = damp1(p * 0.17);
    float n2 = damp1(p * 0.9 + 7.0);
    float n3 = damp1(p * 5.3);
    float n4 = damp1(p * 21.0);
    // short dead grass, red and brown, greener by the beds
    vec3 c = mix(vec3(0.055, 0.034, 0.018), vec3(0.082, 0.05, 0.02), n2) * (0.62 + 0.75 * n3);
    c = mix(c, vec3(0.034, 0.05, 0.016) * (0.6 + 0.8 * n3), smoothstep(0.35, 0.8, g.b + 0.35 * (n1 - 0.5)));
    // gravel, with ruts and fallen leaves
    float edge = g.r + 0.28 * (n3 - 0.5);
    float px = length(fwidth(p));
    float path = smoothstep(0.42, 0.58, edge);
    vec3 stones = vec3(0.138, 0.118, 0.1) * (0.8 + 0.4 * n1);
    // pebbles near by, their own greys, trodden into the dust
    float peb = path * (1.0 - smoothstep(0.012, 0.05, px));
    if (peb > 0.01) {
      vec2 q = p * 17.0 + 0.6 * vec2(n4, n3);
      float f1 = 9.0;
      vec2 who = vec2(0.0);
      vec2 to = vec2(0.0);
      for (int j = -1; j <= 1; j++)
        for (int i = -1; i <= 1; i++) {
          vec2 k = floor(q) + vec2(float(i), float(j));
          vec2 o = fract(sin(vec2(dot(k, vec2(127.1, 311.7)), dot(k, vec2(269.5, 183.3)))) * 43758.5453);
          vec2 d = q - k - 0.15 - 0.7 * o;
          float l = length(d) / (0.42 + 0.3 * o.y);
          if (l < f1) { f1 = l; who = o; to = d; }
        }
      float stone = smoothstep(1.05, 0.75, f1);
      stones = mix(stones, mix(stones * 0.42, mix(vec3(0.08, 0.072, 0.07), vec3(0.24, 0.2, 0.165), who.x) * (0.8 + 0.4 * n1), stone), peb);
      gN = normalize(gN + peb * stone * 0.75 * vec3(to.x, 0.0, to.y));
    }
    // further off only their grain
    stones *= mix(1.0, 0.55 + 0.45 * n4 + 0.35 * n3, (1.0 - peb) * path * (1.0 - smoothstep(0.1, 0.4, px)));
    c = mix(c, stones, path);
    c = mix(c, vec3(0.026, 0.017, 0.012) * (0.6 + 0.9 * mix(0.5, n4, 1.0 - smoothstep(0.02, 0.08, px))), smoothstep(0.42, 0.58, g.g + 0.2 * (n3 - 0.5)));
    // fallen leaves
    vec2 lq = p * 6.5;
    vec2 lk = floor(lq);
    vec2 lo = fract(sin(vec2(dot(lk, vec2(127.1, 311.7)), dot(lk, vec2(269.5, 183.3)))) * 43758.5453);
    vec2 ld = lq - lk - 0.25 - 0.5 * lo;
    float lt = 6.28 * lo.x;
    ld = vec2(ld.x * cos(lt) + ld.y * sin(lt), ld.y * cos(lt) - ld.x * sin(lt));
    float leaf = step(0.8 - 0.25 * n1, lo.y) * smoothstep(0.25, 0.2, length(ld * vec2(2.2, 1.0) + vec2(0.7 * ld.y * ld.y, 0.0))) * (1.0 - smoothstep(0.03, 0.09, px)) * step(vFogW.y, 14.0);
    c = mix(c, mix(vec3(0.16, 0.035, 0.01), vec3(0.2, 0.1, 0.025), fract(lo.y * 17.0)) * (0.6 + 0.8 * smoothstep(0.0, 0.04, abs(ld.x))), leaf);
    // the mountains: dark rock in ledges, snow only high up where it is flat enough to lie
    vec3 mN = inverseTransformDirection(normal, viewMatrix);
    float steep = 1.0 - smoothstep(0.62, 0.86, mN.y);
    float ledge = damp1(vec2(vFogW.y * 0.55 + 3.0 * n1, (p.x + p.y) * 0.05));
    vec3 rock = mix(vec3(0.03, 0.026, 0.028), vec3(0.09, 0.07, 0.066), ledge * 0.7 + 0.3 * n2);
    // the spur over the lift, darker where it has been wet
    float spur = smoothstep(1.4, 3.0, vFogW.y) * step(121.0, p.y);
    rock *= mix(1.0, 0.6 + 0.6 * damp1(vec2(p.x * 0.8 + 2.0 * n2, vFogW.y * 0.09)), spur);
    // close to, its layers and cracks
    if (spur > 0.01 && px < 0.12) {
      vec2 q = vec2(p.x * 0.8 + p.y * 0.6, vFogW.y);
      float sharp = spur * (1.0 - smoothstep(0.03, 0.12, px));
      vec2 w = q + 0.7 * vec2(damp1(q * 0.7), damp1(q * 0.7 + 5.0));
      float a1 = damp1(w * vec2(0.7, 2.6));
      float a2 = damp1(w * vec2(2.4, 7.0) + 11.0);
      float a3 = damp1(w * vec2(11.0, 19.0));
      float crack = smoothstep(0.05, 0.0, abs(a1 - 0.5)) * 0.7 + smoothstep(0.07, 0.0, abs(damp1(w * vec2(1.7, 0.5) + 3.0) - 0.48)) * 0.6;
      rock *= mix(1.0, (0.45 + 0.5 * a1 + 0.5 * a2 + 0.35 * a3) * (1.0 - 0.8 * min(1.0, crack)), sharp);
      gN = normalize(gN + sharp * vec3((a2 - 0.5) * 0.9, (a1 - 0.5) * 1.5 + (a3 - 0.5) * 0.7, (0.5 - a2) * 0.7));
    }
    c = mix(c, rock, max(max(steep, spur), smoothstep(168.0, 196.0, r)));
    float cap = smoothstep(0.35, 0.7, mN.y + 0.35 * (n1 - 0.5) + 0.02 * (vFogW.y - 92.0));
    c = mix(c, vec3(0.36, 0.36, 0.4), cap * smoothstep(62.0, 88.0, vFogW.y + 14.0 * n1));
    // snow over all of it but the steepest rock: worn thin on the ways, where gravel and leaves come through
    float lies = gOpen * (1.0 - smoothstep(0.0, 0.16, 0.66 + 0.24 * (n1 - 0.5) + 0.3 * (brushBanks(vec2(0.8 * p.x + 0.6 * p.y, 1.5 * vFogW.y), 11.0) - 0.45) + 0.2 * (n3 - 0.5) * (1.0 - smoothstep(0.04, 0.12, px)) - mN.y));
    float worn1 = path * smoothstep(0.42, 0.62, 0.5 * n1 + 0.34 * n2 + 0.3 * mix(0.5, n4, 1.0 - smoothstep(0.012, 0.045, px)) + 0.05);
    lies *= 1.0 - 0.85 * worn1;
    lies *= 1.0 - 0.8 * leaf * step(0.4, fract(lo.x * 7.0));
    vec2 e = vec2(0.14 + 1.5 * px, 0.0);
    float t1 = path * (1.0 - smoothstep(160.0, 170.0, r));
    float h0 = drift1(p, t1);
    vec3 lay = normalize(vec3(h0 - drift1(p + e.xy, t1), e.x, h0 - drift1(p + e.yx, t1)));
    float edge1 = textureLod(uGround, (p + 0.3 - vec2(${GROUND.x.toFixed(1)}, ${GROUND.z.toFixed(1)})) / ${GROUND.size.toFixed(1)} + 0.5, 0.0).r - g.r;
    lay = normalize(lay + vec3(1.0, 0.0, 1.0) * clamp(edge1 * 1.6, -0.5, 0.5) * (1.0 - smoothstep(0.05, 0.3, px)));
    gN = normalize(mix(gN, normalize(gN + vec3(lay.x, 0.0, lay.z) * 1.15), lies));
    vec3 white = ${vec(WHITE)} * (0.9 + 0.12 * n1 + 0.08 * (h0 - 0.2)) * mix(vec3(1.0), vec3(0.8, 0.79, 0.8), t1);
    c = mix(c, white, lies);
    gRough = mix(gRough, 0.75, lies);
    diffuseColor.rgb = c;
  }
#endif`;
// laid cobbles over walls, floors and vaults alike: rounded stones, dark joints, each its own tone; it bends the way the face looks
const COBBLES = /* glsl */ `
#if defined(MASONRY) && MASONRY == 4
  {
    vec3 a = abs(gN);
    vec3 side = normalize(cross(gN, vec3(0.0, 0.0, 1.0)) + 1e-4);
    // along the tunnel and up over its vault, or across the face
    bool pit = vFogW.x > 400.0 && vFogW.x < 560.0;
    vec3 cp = vFogW - vec3(pit ? 520.0 : step(560.0, vFogW.x) * 600.0, 0.0, 0.0);
    bool vault = vFogW.x > 560.0 && cp.z > -97.0 && cp.y > 3.0 && a.z < 0.8;
    vec2 cg = gN.y > 0.8 || (pit && gN.y < -0.42) ? cp.zx : vault ? vec2(cp.z, 3.0 + 3.6 * atan(cp.y - 3.0, abs(cp.x)) + 90.0 * step(0.0, cp.x)) : a.z > a.x ? cp.xy : vec2(cp.z, cp.y + 90.0 * step(0.0, cp.x));
    cg *= gN.y > 0.8 ? vec2(3.3, 3.9) : vec2(2.6, 3.4);
    float cw = length(fwidth(cp)) * 5.0;
    float f1 = 9.0;
    float f2 = 9.0;
    vec2 to = vec2(0.0);
    vec2 who = vec2(0.0);
    for (int j = -1; j <= 1; j++)
      for (int i = -1; i <= 1; i++) {
        // every other row set half a stone along
        float cr = floor(cg.y) + float(j);
        float co = 0.5 * mod(cr, 2.0);
        vec2 c = vec2(floor(cg.x + co) + float(i), cr);
        vec2 o = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
        vec2 d = c + 0.5 - vec2(co, 0.0) + 0.42 * (o - 0.5) - cg;
        float l = sqrt(sqrt(dot(d * d, d * d)));
        if (l < f1) { f2 = f1; f1 = l; to = d; who = o; } else f2 = min(f2, l);
      }
    float fade = 1.0 - smoothstep(0.7, 2.4, cw);
    float crown = smoothstep(0.02, 0.36, f2 - f1);
    vec3 up = normalize(cross(gN, side));
    vec3 e1 = a.z > 0.8 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
    vec3 e2 = a.z > 0.8 ? vec3(0.0, 1.0, 0.0) : gN.y > 0.8 ? vec3(1.0, 0.0, 0.0) : side;
    gN = normalize(gN + fade * ((-to.x * e1 - to.y * e2) * 1.7 * (1.0 - 0.75 * crown) + (who.x - 0.5) * 0.22 * e1 + (who.y - 0.5) * 0.22 * e2 + 0.2 * (damp1(cg * 6.0) - 0.5) * e1));
    float moss = smoothstep(0.58, 0.75, damp1(cg * 0.21 + 5.0) + 0.16 * crown - 0.05 * vFogW.y);
    diffuseColor.rgb *= mix(0.62, mix(0.12, 0.62 + 0.8 * who.x, crown) * (0.75 + 0.5 * damp1(cg * 7.0)), fade);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.042, 0.016) * (0.5 + who.y), 0.6 * moss);
    float wet = smoothstep(0.55, 0.75, damp1(cg * 0.13 + 1.7)) * (gN.y > 0.5 ? 1.0 : 0.35);
    gRough = mix(gRough, 0.2, 0.7 * wet);
    diffuseColor.rgb *= 1.0 - 0.45 * wet;
  }
#endif`;
// laid stone: courses of long blocks, each its own tone, worn joints between; laid flat it is big worn slabs
const LAID = /* glsl */ `
#if defined(MASONRY) && MASONRY == 5
  {
    bool flat1 = abs(gN.y) > 0.75;
    vec3 side = !flat1 && abs(gN.x) > abs(gN.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    vec3 rise = flat1 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    float high = flat1 ? 0.92 : 0.46;
    float along = dot(vFogW, side);
    float ly = dot(vFogW, rise) / high;
    float row1 = floor(ly);
    float lw = (flat1 ? 1.5 : 1.0) * (0.75 + 0.65 * fract(sin(row1 * 91.7) * 4375.85));
    float lx = along / lw + 0.37 * row1;
    vec2 cell = vec2(floor(lx), row1);
    vec2 e = vec2(fract(lx) * lw, fract(ly) * high);
    vec2 to = min(e, vec2(lw, high) - e);
    float px = length(fwidth(vFogW)) * 0.7;
    float joint = smoothstep(0.004, 0.03 + px, min(to.x, to.y) + 0.006 * (damp1(vFogW.xz * 9.0 + vFogW.y * 7.0) - 0.5));
    float who = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    float near = 1.0 - smoothstep(0.08, 0.5, px);
    diffuseColor.rgb *= mix(1.0, mix(0.3, 0.78 + 0.5 * who, joint) * (0.86 + 0.3 * damp1(vec2(lx * 5.0, ly * 5.0))), near);
    // soot and damp run down from every ledge
    float run = flat1 ? 0.0 : damp1(vec2(along * 1.7, vFogW.y * 0.13)) * damp1(vec2(along * 0.31, vFogW.y * 0.06 + 4.0));
    diffuseColor.rgb *= 1.0 - 0.6 * smoothstep(0.2, 0.55, run);
    // indoors the dark gathers under the ceiling
    if (row > 1 && !flat1) diffuseColor.rgb *= mix(1.0, 0.4, smoothstep(2.2, 6.0, mod(vFogW.y - 1.2, 7.0)));
    gN = normalize(gN + near * ((step(e.x, lw * 0.5) * -2.0 + 1.0) * side * (1.0 - smoothstep(0.0, 0.05, to.x)) + rise * (step(e.y, 0.5 * high) * -2.0 + 1.0) * (1.0 - smoothstep(0.0, 0.05, to.y))) * 0.5 + near * (who - 0.5) * 0.16 * side);
  }
#endif`;
// old wallpaper: flowers in a net of long pointed cells, faded, with damp running down it and soot under the ceiling
const PAPER = /* glsl */ `
#if defined(MASONRY) && MASONRY == 7
  {
    vec3 side = abs(gN.x) > abs(gN.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    float along = dot(vFogW, side);
    float high = mod(vFogW.y - 1.2, 7.0);
    vec2 q = vec2(along / 0.62, high / 0.94);
    float col = floor(q.x + 0.5);
    q.y += 0.5 * mod(col, 2.0);
    vec2 c = vec2(q.x - col, fract(q.y) - 0.5);
    float px = length(fwidth(vFogW)) * 1.4;
    // the net, and in each cell a flower: petals, a heart and two curling leaves
    float bow = 0.5 * (0.5 + 0.5 * cos(6.2832 * c.y));
    float net = abs(abs(c.x) - 0.5 + bow * 0.92 - 0.02);
    vec2 f = c * vec2(1.15, 1.7);
    float a = atan(f.x, f.y);
    float r = length(f);
    float bloom = r - (0.2 + 0.075 * cos(6.0 * a) + 0.03 * cos(12.0 * a));
    float heart = abs(r - 0.085) - 0.018;
    vec2 g = vec2(abs(c.x) - 0.17, c.y + 0.3);
    float leaf = length(vec2(g.x * 1.1 + 0.6 * g.y, g.y * 1.6 - 0.5 * g.x)) - 0.1;
    float ink = max(1.0 - smoothstep(0.018, 0.034 + px, net), max((1.0 - smoothstep(-0.02, 0.012 + px, bloom)) * smoothstep(-0.006, 0.01 + px, heart), 1.0 - smoothstep(-0.015, 0.015 + px, leaf)));
    float near = 1.0 - smoothstep(0.05, 0.3, px);
    vec3 paper = diffuseColor.rgb;
    diffuseColor.rgb = paper * mix(1.0, mix(1.22, 0.5, ink), near);
    gRough = mix(gRough, 0.55, 0.6 * (1.0 - ink) * near);
    // seams between the lengths of it
    float seam = abs(fract(along / 0.62) - 0.5) * 0.62;
    diffuseColor.rgb *= 1.0 - 0.4 * near * (1.0 - smoothstep(0.0, 0.006 + px, abs(seam - 0.31)));
    float run = damp1(vec2(along * 2.3, high * 0.11 + 3.0)) * damp1(vec2(along * 0.5 + 9.0, 1.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.4, 0.36, 0.3), smoothstep(0.26, 0.6, run) * smoothstep(0.6, 3.6, high));
    diffuseColor.rgb *= mix(1.0, 0.34, smoothstep(2.4, 6.0, high));
  }
#endif`;
// a spider's web in a corner: threads out of it and threads across them, some of them torn
const WEB = /* glsl */ `
#if defined(MASONRY) && MASONRY == 8
  {
    // round its middle, and out from it
    float a = vGrain.x / 2.4;
    float r = vGrain.y / 2.4;
    float px = length(fwidth(vFogW));
    float ray = abs(fract(a * 7.0 + 0.5) - 0.5) / 7.0 * 1.5708 * r;
    float sag = r * (1.0 + 0.09 * sin(3.1416 * fract(a * 7.0)));
    float ringed = abs(fract(sag * 11.0 + 0.3 * sin(floor(a * 7.0) * 2.7)) - 0.5) / 11.0;
    float torn = step(0.24, damp1(vec2(floor(a * 7.0) * 3.7, floor(sag * 11.0) * 1.9)));
    float w = 0.0012 + 0.62 * px;
    float th = max(1.0 - smoothstep(0.5 * w, w, ray), (1.0 - smoothstep(0.5 * w, w, ringed)) * torn);
    if (th * smoothstep(1.0, 0.86, r + 0.12 * damp1(vec2(a * 9.0, 2.0))) * min(1.0, 0.0045 / max(px, 1e-4)) < 0.4) discard;
  }
#endif`;
// clipped leaves: small overlapping scales with dark between them, some dry
const LEAVES = /* glsl */ `
#if defined(MASONRY) && MASONRY == 6
  {
    // three layers of leaves one behind another, the near ones hiding and shading what is deeper in
    vec3 a = abs(gN);
    vec3 in1 = normalize(vFogW - cameraPosition);
    vec2 at0 = a.y > 0.7 ? vFogW.xz : a.x > a.z ? vFogW.zy : vFogW.xy;
    vec2 to0 = (a.y > 0.7 ? in1.xz : a.x > a.z ? in1.zy : in1.xy) / max(0.35, a.y > 0.7 ? a.y * abs(in1.y) : a.x > a.z ? abs(in1.x) : abs(in1.z));
    float px = 19.0 * (fwidth(at0.x) + fwidth(at0.y));
    // farther off, whole sprays are painted in place of single leaves
    float sc = exp2(-clamp(floor(log2(max(px, 0.001) / 0.42)) + 1.0, 0.0, 3.0));
    float fade = 1.0 - smoothstep(0.35, 1.5, px * sc);
    vec2 wide = at0 * 19.0;
    float clump = 0.6 * damp1(wide * 0.1 + 3.0) + 0.4 * damp1(wide * 0.33);
    vec3 c0 = diffuseColor.rgb;
    vec3 got = c0 * 0.03;
    vec2 who = vec2(0.5);
    float depth1 = 1.0;
    if (fade > 0.01) for (int l = 0; l < 3; l++) {
      float dl = float(l);
      vec2 q = (at0 + to0 * 0.075 * dl) * (19.0 - 3.0 * dl) * sc + dl * vec2(7.3, 3.1);
      q += 0.5 * vec2(damp1(q * 1.7), damp1(q * 1.7 + 9.0));
      float best = 9.0;
      vec2 is = vec2(0.0);
      vec2 way = vec2(0.0);
      for (int j = -1; j <= 1; j++)
        for (int i = -1; i <= 1; i++) {
          vec2 c = floor(q) + vec2(float(i), float(j));
          vec2 o = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
          // no leaf there: a hole to look deeper through
          if (l < 2 && fract(o.x * 17.0) < 0.42 - 0.3 * clump + 0.1 * dl) continue;
          vec2 d = q - c - 0.15 - 0.7 * o;
          float t = o.x * 6.28;
          d = vec2(d.x * cos(t) + d.y * sin(t), d.y * cos(t) - d.x * sin(t));
          float r1 = length(d * vec2(2.3, 0.85)) + 0.4 * o.y;
          if (r1 < best) { best = r1; is = o; way = d; }
        }
      if (best > 0.86) continue;
      float body = smoothstep(0.92, 0.3, best);
      got = c0 * (0.1 + 1.0 * body * (0.6 + 0.55 * is.y) * (1.0 - 0.35 * smoothstep(0.05, 0.0, abs(way.x)))) * (l == 0 ? 1.25 : l == 1 ? 0.55 : 0.22);
      who = is;
      depth1 = dl;
      break;
    }
    diffuseColor.rgb = mix(c0 * 0.5, got, fade) * (0.25 + 1.2 * clump) * 1.7;
    // dead patches, brown right through
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.g * vec3(1.5, 0.66, 0.3), max(0.75 * smoothstep(0.62, 0.66, damp1(wide * 0.03 + 8.0) + 0.34 * fade * (who.y - 0.5)), fade * 0.7 * step(0.95, who.x)));
    // snow caught on the leaves that stand out
    if (row == 0) gSnow = max(gSnow, fade * gOpen * step(depth1, 0.5) * step(0.86 - 0.5 * smoothstep(0.1, 0.6, gN.y), who.y) * 0.8);
    vec3 e1 = a.y > 0.7 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), gN));
    gN = normalize(gN + fade * ((who.x - 0.5) * 1.1 * e1 + (who.y - 0.4) * 0.9 * normalize(cross(gN, e1))));
    gRough = 0.85;
  }
#endif`;
// out in the open everything is streaked with soot, crusted, and green-black at its foot
const GRIME = /* glsl */ `
#if !defined(MASONRY) || (MASONRY != 3 && MASONRY != 6)
  if (row == 0 && vFogW.y > -0.4) {
    float h = vFogW.x + vFogW.z;
    float stands = 1.0 - smoothstep(0.6, 0.95, abs(gN.y));
    float run = damp1(vec2(h * 1.9, vFogW.y * 0.12)) * damp1(vec2(h * 0.43 + 7.0, vFogW.y * 0.05));
    float crust = 0.6 * damp1(vec2(h * 0.55, vFogW.y * 0.5) + 3.0 * gN.xz) + 0.4 * damp1(vec2(h * 2.7, vFogW.y * 2.3));
    diffuseColor.rgb *= (1.0 - 0.5 * stands * smoothstep(0.12, 0.42, run)) * (1.0 - 0.5 * smoothstep(0.42, 0.7, crust));
    float foot = smoothstep(3.2, 0.2, vFogW.y + 2.4 * damp1(vec2(h * 0.8, 3.0)));
    diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.5, 0.36), foot);
  }
#endif`;
const LIGHT = /* glsl */ `
{
  int row = int(vRoom + 0.5);
  vec3 gN = inverseTransformDirection(normal, viewMatrix);
  vec3 gV = normalize(cameraPosition - vFogW);
  vec3 gD = vec3(0.0);
  vec3 gS = vec3(0.0);
  float gRough = clamp(mix(max(roughnessFactor, 0.3), roughnessFactor, metalnessFactor), 0.08, 1.0);
${EARTH}
${COBBLES}
${LAID}
${LEAVES}
${PAPER}
${WEB}
${GRIME}
#if !defined(MASONRY) || MASONRY != 3
  if (gSnow > 0.001) {
    diffuseColor.rgb = mix(diffuseColor.rgb, ${vec(WHITE)} * (0.92 + 0.16 * damp1(vFogW.xz * 1.3 + vFogW.y)), gSnow);
    gN = normalize(mix(gN, inverseTransformDirection(normal, viewMatrix), gSnow));
    gRough = mix(gRough, 0.75, gSnow);
  }
#endif
  // dark wood indoors keeps enough of its colour to show its carving
  if (row > 0) diffuseColor.rgb *= 1.0 + 0.9 * (1.0 - smoothstep(0.01, 0.12, dot(diffuseColor.rgb, vec3(0.333))));
  // rooms are painted in softer steps, so no blotches show on their walls
  if (row > 0) paintStep *= 0.2;
  float gEx = mix(130.0, 5.0, sqrt(gRough));
  float gK = mix(1.5, 0.05, sqrt(gRough)) * smoothstep(1.0, 0.62, gRough);
  paintStep *= 1.0 - 0.7 * smoothstep(0.7, 0.95, abs(gN.y));
#if defined(MASONRY) && MASONRY == 3
  paintStep *= 0.3;
#endif
  for (int i = 0; i <= ${N}; i++) {
    vec4 P = i == ${N} ? uHand : texelFetch(uLamps, ivec2(2 * i, row), 0);
    // the last of them passed: only the one in your hand is left
    if (P.w <= 0.0) { if (i == ${N}) break; i = ${N - 1}; continue; }
    vec3 d = P.xyz - vFogW;
    float r2 = dot(d, d);
    float R2 = P.w * P.w;
    if (r2 > R2) continue;
    d *= inversesqrt(r2);
    float e = 1.0 - r2 * r2 / (R2 * R2);
    float n = max(0.0, (dot(gN, d) + 0.2) / 1.2);
    vec3 c = (i == ${N} ? uHandC : texelFetch(uLamps, ivec2(2 * i + 1, row), 0).rgb) * (e * e / (1.0 + 22.0 * r2 / R2));
    gD += c * paintLight(n);
    gS += c * gK * n * pow(max(0.0, dot(gN, normalize(d + gV))), gEx);
  }
  float up = 0.5 + 0.5 * gN.y;
  vec3 amb;
  if (row == 0) {
    float on = reached(vFogW, gN);
    vec3 from = ${vec(unit(SKY.from))};
    float n = max(0.0, dot(gN, from));
    vec3 c = ${vec(SKY.glow)} * (1.0 + 2.5 * uFlash);
    gD += c * paintLight(n) * on;
    gS += c * on * gK * 0.7 * pow(max(0.0, dot(gN, normalize(from + gV))), gEx);
    // the moon behind it all catches the edges
    vec3 moon = ${vec(unit(MOON))};
    gD += vec3(0.11, 0.098, 0.1) * pow(max(0.0, dot(gN, moon)), 1.5) * 0.55;
    gD += vec3(0.24, 0.2, 0.19) * pow(1.0 - max(0.0, dot(gN, gV)), 4.0) * max(0.0, dot(-gV, moon)) * 0.6;
    amb = mix(vec3(0.016, 0.0115, 0.014), vec3(0.036, 0.027, 0.033), up) * (0.62 + 0.38 * on);
    // down the lift's shaft the sky is soon gone
    float deepIn = smoothstep(-11.0, -0.8, vFogW.y);
    amb *= deepIn;
    gD *= max(deepIn, step(-0.8, vFogW.y));
  } else {
    amb = texelFetch(uLamps, ivec2(${2 * N}, row), 0).rgb * (0.7 + 0.5 * up);
    // a faint edge on whatever stands against the dark
    gS += vec3(0.011, 0.0082, 0.0066) * pow(1.0 - max(0.0, dot(gN, gV)), 3.0) * (1.0 - 0.85 * abs(gN.y)) * (0.5 + 0.5 * step(gRough, 0.99));
  }
  // settled snow from below, as on glass, lets little light through
  if (gSnow > 0.99 && !gl_FrontFacing) gD *= 0.1;
  reflectedLight.directDiffuse = gD * diffuseColor.rgb;
  reflectedLight.directSpecular = gS;
  reflectedLight.indirectDiffuse = amb * diffuseColor.rgb * 3.0;
  reflectedLight.indirectSpecular = vec3(0.0);
}`;
// the air: a red haze thicker low down and far off, smoke in the rooms, dark in the tunnel
const AIR = /* glsl */ `
  {
    vec3 ray = vFogW - cameraPosition;
    float al = length(ray);
    int row = int(vRoom + 0.5);
    if (row == 0) {
      float low = exp(-0.022 * max(0.0, 0.5 * (vFogW.y + cameraPosition.y)));
      float k = 1.0 - exp(-al * mix(0.0011, 0.0042, low));
      vec3 dir = ray / max(al, 0.01);
      vec3 ac = mix(${vec(SKY.air)}, ${vec(SKY.low)}, 0.55 * pow(max(0.0, dot(dir, ${vec(unit(MOON))})), 3.0)) * (1.0 + 0.6 * uFlash);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, ac, k);
    } else if (row == 1) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.006, 0.005, 0.004), 1.0 - exp(-al * 0.021));
    else gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.007, 0.0065, 0.008), 1.0 - exp(-al * 0.012));
  }`;

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const SKY_FRAG = /* glsl */ `
uniform float uTime;
uniform float uFlash;
varying vec3 vDir;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n1(vec2 p) { vec2 i = floor(p); vec2 f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + 1.0), f.x), f.y); }
float fbm(vec2 p) { return 0.52 * n1(p) + 0.26 * n1(p * 2.1 + 5.0) + 0.14 * n1(p * 4.3 + 9.0) + 0.08 * n1(p * 9.1 + 2.0); }
void main() {
  vec3 d = normalize(vDir);
  float up = max(0.0, d.y);
  vec3 c = mix(${vec(SKY.low)}, ${vec(SKY.high)}, pow(smoothstep(0.0, 0.75, up), 0.6));
  vec3 m = ${vec(unit(MOON))};
  float md = acos(clamp(dot(d, m), -1.0, 1.0));
  c += vec3(0.075, 0.03, 0.028) * exp(-md * 3.4) + vec3(0.13, 0.06, 0.048) * exp(-md * 11.0);
  // stars, fewer near the moon
  vec2 sq = vec2(atan(d.x, d.z) * 95.0, d.y * 150.0);
  float s = h1(floor(sq));
  c += vec3(0.42, 0.42, 0.46) * step(0.9975, s) * smoothstep(0.42, 0.1, length(fract(sq) - 0.5)) * smoothstep(0.1, 0.5, up) * (0.5 + 0.5 * sin(uTime * 2.0 + s * 900.0)) * smoothstep(0.2, 0.7, md);
  // the moon: old bone with a little rust in it, its seas and craters, half of it in shade
  float R = 0.105;
  if (md < R + 0.004) {
    vec3 ax = normalize(cross(m, vec3(0.0, 1.0, 0.0)));
    vec2 q = vec2(dot(d, ax), dot(d, cross(ax, m))) / sin(R);
    float z = sqrt(max(0.0, 1.0 - dot(q, q)));
    float sea = fbm(q * 2.6 + 3.0);
    // craters: a soft bowl, its rim lit on one side and shaded on the other
    float pock = 0.0;
    for (int i = 0; i < 16; i++) {
      float fi = float(i);
      float ca = 2.4 * fi;
      vec2 at = 0.86 * sqrt((fi + 0.5) / 16.0) * vec2(cos(ca), sin(ca)) + 0.1 * (vec2(h1(vec2(fi, 1.0)), h1(vec2(fi, 2.0))) - 0.5);
      vec2 o = (q - at) / (0.035 + 0.085 * h1(vec2(fi, 3.0)) * h1(vec2(fi, 4.0)));
      o /= 1.0 + 0.16 * (n1(q * 14.0 + fi) - 0.5);
      float l = length(o);
      pock += 0.3 * exp(-9.0 * (l - 0.92) * (l - 0.92)) * dot(o, normalize(vec2(0.5, -0.45))) - 0.1 * smoothstep(1.0, 0.4, l);
    }
    vec3 face = mix(vec3(0.24, 0.1, 0.07), vec3(0.62, 0.38, 0.28), smoothstep(0.32, 0.66, sea)) * (0.82 + pock + 0.22 * (fbm(q * 11.0) - 0.5)) * (0.12 + 0.88 * smoothstep(-0.35, 0.8, dot(vec3(q, z), normalize(vec3(-0.75, 0.45, 0.45)))));
    c = mix(c, face, smoothstep(R + 0.003, R - 0.003, md));
  }
  // long torn clouds drawn over it all
  vec2 cq = d.xz / (0.16 + up) * 1.15 + vec2(uTime * 0.004, uTime * 0.0016);
  float cl = fbm(cq * vec2(0.8, 1.9)) + 0.25 * (n1(cq * 0.35) - 0.5);
  float bank = smoothstep(0.46, 0.72, cl) * smoothstep(0.0, 0.1, up);
  vec3 under = mix(vec3(0.01, 0.0095, 0.013), vec3(0.15, 0.074, 0.068), exp(-md * 2.6) * 0.8 + 0.16 * smoothstep(0.6, 0.0, up));
  c = mix(c, under * (0.7 + 0.8 * smoothstep(0.75, 0.5, cl)), 0.82 * bank);
  c += vec3(0.6, 0.6, 0.72) * uFlash * (0.25 + bank * fbm(cq * 1.7));
  gl_FragColor = vec4(pow(c, vec3(0.92)), 1.0);
}`;
// ash and rose petals adrift round the eye
const MOTE_VERT = /* glsl */ `
attribute vec4 aAt;
uniform float uTime;
uniform float uPx;
uniform vec3 uEye;
uniform float uOut;
varying float vA;
varying float vPetal;
varying float vFlake;
void main() {
  vPetal = step(0.93, aAt.w) * uOut;
  vFlake = uOut;
  vec3 drift = vec3(0.42 * uTime + 0.6 * sin(uTime * 0.7 + aAt.w * 40.0), -mix(0.24, 0.62, uOut) * uTime * (0.6 + aAt.w), 0.3 * uTime + 0.5 * cos(uTime * 0.6 + aAt.w * 31.0)) * mix(0.12, 1.0, uOut);
  float box = mix(12.0, 26.0, uOut);
  vec3 p = uEye + mod(aAt.xyz * box + drift - uEye + 0.5 * box, box) - 0.5 * box;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((vPetal > 0.5 ? 0.075 : mix(0.018, 0.022 + 0.026 * fract(aAt.w * 13.0), uOut)) * uPx / -mv.z, 0.0, 15.0) * (vPetal > 0.5 ? 0.55 + 0.45 * abs(sin(uTime * 3.0 + aAt.w * 60.0)) : 1.0);
  vA = smoothstep(0.5 * box, 0.3 * box, -mv.z) * smoothstep(0.3, 1.2, -mv.z) * (vPetal > 0.5 ? 0.95 : 0.5);
}`;
const MOTE_FRAG = /* glsl */ `
varying float vA;
varying float vPetal;
varying float vFlake;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float a = vA * smoothstep(0.5, vPetal > 0.5 ? 0.42 : 0.1, length(q * vec2(1.0, vPetal > 0.5 ? 1.5 : 1.0)));
  if (a < 0.02) discard;
  gl_FragColor = vec4(vPetal > 0.5 ? vec3(0.09, 0.008, 0.012) * (0.7 + q.y) : mix(vec3(0.24, 0.21, 0.18), vec3(0.36, 0.32, 0.34), vFlake), a);
}`;

// builds it empty; add(id, made) puts each piece in as it comes; paint: the town's stroke shaders { head, grade }, brush: its stroke texture
export function createAbove(THREE, { paint, brush, painted = true, small = false }) {
  const scene = new THREE.Scene();
  scene.matrixAutoUpdate = false;
  const owned = [];
  const keep = (x) => (owned.push(x), x);
  const table = new Float32Array((2 * N + 1) * ROW.size * 4);
  const lampsTex = keep(new THREE.DataTexture(table, 2 * N + 1, ROW.size, THREE.RGBAFormat, THREE.FloatType));
  lampsTex.needsUpdate = true;
  const g = groundData();
  const groundTex = keep(new THREE.DataTexture(g.data, g.n, g.n, THREE.RGBAFormat, THREE.UnsignedByteType));
  groundTex.magFilter = groundTex.minFilter = THREE.LinearFilter;
  groundTex.needsUpdate = true;
  const U = {
    uBrush: brush,
    uFall: { value: 0.62 },
    uFrom: { value: new THREE.Vector3() },
    uLamps: { value: lampsTex },
    uGround: { value: groundTex },
    uDeep: { value: null },
    uDeepM: { value: new THREE.Matrix4() },
    uHand: { value: new THREE.Vector4() },
    uHandC: { value: new THREE.Vector3() },
    uFlash: { value: 0 },
    uTime: { value: 0 },
    uPx: { value: 600 },
    uOut: { value: 1 },
    uEye: { value: new THREE.Vector3() },
    uFogCol: { value: new THREE.Color(0.017, 0.015, 0.02) },
    uHazeD: { value: 0.002 },
  };
  const coats = new Set();
  // the valley's own paint, its steps of light set closer for the dark, its banks of tone held back indoors
  const grade = paint.grade
    .replace('max(0.5 * bw,', 'max(vRoom > 0.5 ? 0.6 : 0.5 * bw,')
    .replace('smoothstep(0.25, 0.75, pl)', 'smoothstep(0.06, 0.42, pl)')
    .replace('float pq = pl * 5.0;', 'float pq = pl * 11.0;')
    .replace('/ 5.0 /', '/ 11.0 /');
  const fogged = (m, tag) => {
    coats.add(m);
    if (painted) m.defines = { ...m.defines, PAINT: '' };
    m.fog = false;
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      before?.call(m, s, r);
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFogW;\nvarying float vRoom;\nattribute float aRoom;').replace('#include <fog_vertex>', '#include <fog_vertex>\n  vFogW = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;\n  vRoom = aRoom;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${HEAD_GLSL}\n${DRIFT}\n${paint.head}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIGHT}`)
        .replace('#include <fog_fragment>', `${grade}\n${AIR}`)
        // settled snow is as white as the ground's
        .replace('float gSnow = 0.0;', `float gSnow = ${tag === 'work-grows' ? '1.0' : '0.0'};`)
        // no snow in the rooms, the tunnel or under the roofs of the small houses
        .replace('float wLid = 1.0;', 'float wLid = vRoom > 0.5 ? 0.0 : 1.0;')
        .replace(/diffuseColor\.rgb = mix\(diffuseColor\.rgb, vec3\(0\.86, 0\.89, 0\.93\), (.*)\);/, 'gOpen = wOut * wLid;\n  gSnow = max(gSnow, $1);\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.93), gSnow);');
    };
    m.customProgramCacheKey = () => `manor:${m.type}:${tag}`;
    return m;
  };
  const stuff = createStuff(THREE, { fogged, keep, flick: { value: 1 }, insideGlow: (m) => m, calm: true });
  // the roofs out in the grounds that keep the snow off what is under them
  const lid = ({ x, z, w, d }, top) => ({ x, z, w: w - 0.5, d: d - 0.5, yaw: 0, top });
  stuff.shelter({ ...lid(PALMS, 7.5), dim: 1, lids: [lid(STABLE, STABLE.high), lid(COACHES, 4.2), lid({ x: (LODGE.x0 + LODGE.x1) / 2, z: (LODGE.z0 + LODGE.z1) / 2, w: LODGE.x1 - LODGE.x0, d: LODGE.z1 - LODGE.z0 }, 5), lid(GREENHOUSE, 3.4), lid(BYRE, 4), lid(TOMB, 4.6)] });
  const links = openings();
  const portals = createPortals(links);

  // the sky, always behind everything
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 40, 24)), keep(new THREE.ShaderMaterial({ uniforms: U, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false })));
  sky.frustumCulled = false;
  sky.renderOrder = 2;
  scene.add(sky);
  const quad = keep(new THREE.PlaneGeometry(1, 1));
  const wickMat = keep(new THREE.ShaderMaterial({ uniforms: U, vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const motes = new THREE.Points(keep(new THREE.BufferGeometry()), keep(new THREE.ShaderMaterial({ uniforms: U, vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, transparent: true, depthWrite: false })));
  const M = small ? 260 : 900;
  motes.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(M * 3), 3));
  motes.geometry.setAttribute('aAt', new THREE.BufferAttribute(Float32Array.from({ length: M * 4 }, (_, i) => ((Math.floor(i / 4) + 1) * [0.7548776, 0.5698402, 0.4381, 0.6180339][i % 4]) % 1), 4));
  motes.frustumCulled = false;
  motes.renderOrder = 5;
  scene.add(motes);

  // what has come so far: id → { group, place, lamps, blaze, wicks }
  const here = new Map();
  // the lamps of the open air and of the tunnel, the nearest of which burn
  const open = { out: [], tunnel: [] };
  const [drapes, cards, solids, reeks, burning, things] = [[], [], [], [], [], []];
  const [v3, box] = [new THREE.Vector3(), new THREE.Box3()];
  let hung = null;
  let casting = true;

  // its normals and colours in fewer bytes, and nothing kept of it here once it is on the card
  const halves = Uint16Array.from({ length: 4096 }, (_, k) => THREE.DataUtils.toHalfFloat(k / 512));
  const gone = function () { this.array = null; };
  function slim(g) {
    const { normal, color } = g.attributes;
    const n = normal.count;
    const [a, b, N3, C3] = [new Int8Array(n * 4), new Uint16Array(n * 4), normal.array, color?.array ?? new Float32Array(n * 3).fill(1)];
    for (let i = 0, p = 0, q = 0; i < n; i++, p += 3, q += 4) for (let k = 0; k < 3; k++) (a[q + k] = 127.5 * N3[p + k]), (b[q + k] = halves[Math.min(4095, Math.max(0, (512 * C3[p + k] + 0.5) | 0))]);
    g.setAttribute('normal', new THREE.BufferAttribute(a, 4, true));
    g.setAttribute('color', new THREE.Float16BufferAttribute(b, 4));
    for (const q of [...Object.values(g.attributes), g.index]) q.onUpload(gone);
  }

  // the cage's lantern, one of the lamps wherever it is
  const lantern = { at: [0, -99, 0], reach: 7, power: 0.7, wave: 3 };
  open.out.push(lantern);
  open.tunnel.push(lantern);
  // the lamp in the mine's cage in the stable, and where that cage waits
  const REST = { x: STABLE.lift.x, y: 0.1, z: STABLE.lift.z, yaw: STABLE.lift.yaw, swing: [0, 0], arm: 0 };
  const lamp3 = { at: [REST.x, 1.8, REST.z], reach: 7, power: 0.7, wave: 5 };
  open.out.push(lamp3);
  // what moves with a cage: its lamp's hook and its lever's pivot, in the cage's own metres
  const PARTS = { cage: 'manor', cage2: 'manor', hoist: 'mine' };
  const placeOf = (id) => (ROW.has(id) ? id : ['tunnel', 'shaft', 'cage', 'lever'].includes(id) ? 'tunnel' : 'out');
  function add(id, made) {
    for (const s = adding(id, made); ; ) {
      const { done, value } = s.next();
      if (done) return value;
    }
  }
  // whether the house stands between your eyes and a ball round c
  const CAGE = { x: 0, y: 1, z: 128 };
  const OFF = { cage: CAGE, cage2: CAGE, lever: CAGE, lever2: CAGE, hoist: REST, hooklamp: REST, lever3: REST };
  function hidden([x, y, z], c, r) {
    if (!(z < 2 && c.z - r > 20) && !(z > 21 && c.z + r < 2)) return false;
    const t = (11.5 - z) / (c.z - z);
    return Math.abs(x + (c.x - x) * t) + r * t < 52 && y + (c.y + r - y) * t < 19;
  }
  // puts a piece in a little at a time
  function* adding(id, made) {
    if (here.has(id)) return here.get(id);
    if (['bush', 'bushfar', 'crow'].includes(id)) return void (life.take(id, made.pieces[0], stuff), here.set(id, { id, place: 'none', group: new THREE.Group(), lamps: [] }));
    if (id === 'leaves') return yield* hang(made);
    // the cage is there twice: at the tunnel's end by its light, and up in the lodge by the garden's
    if (id === 'cage' && !here.has('cage2')) yield* adding('cage2', made);
    if (id === 'lever') for (const other of ['lever2', 'lever3']) yield* adding(other, made);
    const place = placeOf(id);
    const row = ROW.get(place);
    const group = new THREE.Group();
    group.name = id;
    const whole = [];
    for (const [i, parts] of made.pieces.entries()) {
      whole.push({ ...stuff.make({ parts }), side: made.sides?.[i] ?? '' });
      yield;
    }
    const small1 = new Set(whole.flatMap(({ fine }) => fine.children));
    for (const { main, fine, side } of whole) for (const m of [...main.children, ...fine.children]) m.userData.side = side;
    for (const m of whole.flatMap(({ main, fine }) => [...main.children, ...fine.children])) {
      const n = m.geometry.attributes.position.count;
      if (row) m.geometry.setAttribute('aRoom', new THREE.BufferAttribute(new Float32Array(n).fill(row), 1));
      slim(m.geometry);
      for (const g of m.userData.lod ?? []) for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, a);
      m.castShadow = m.receiveShadow = false;
      m.matrixAutoUpdate = false;
      m.userData.casts = place === 'out' && !(id in OFF) && !m.name.startsWith('glow:') && !/^(heath|blanket|snow)$/.test(m.name);
      m.userData.small = small1.has(m);
      if (place === 'out' && id !== 'trees' && TENDER.test(m.name)) m.userData.near = id === 'hedges' ? 26 : 62;
      // far off the tops of things are white by themselves
      if (m.name === 'blanket') m.userData.near = 46;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      group.add(m);
      if (n > 9000) yield;
    }
    const it = { id, place, group, lamps: [], blaze: null, q: ROOMS.find((q) => q.id === id) ?? { kind: id, y: 0, high: CELLAR.high, x0: CELLAR.x - CELLAR.w, x1: CELLAR.x + CELLAR.w, z0: CELLAR.z0, z1: CELLAR.end } };
    const [wicks, fires] = [[], []];
    for (const m of made.marks) {
      const at = new THREE.Matrix4().fromArray(m.at);
      const p = v3.setFromMatrixPosition(at).toArray();
      const k = Math.hypot(m.at[0], m.at[1], m.at[2]);
      if (m.name === 'wick') wicks.push([...p, m.size * k]);
      else if (m.name === 'lamp') m.power > 0 && it.lamps.push({ at: p, reach: m.reach * 1.5, power: (place === 'out' ? 1.3 : 3.3) * m.power, wave: it.lamps.length * 1.7, hue: m.hue });
      else if (m.name === 'fire') fires.push({ at: new THREE.Vector3(...p), size: m.size * k, wide: m.wide * k, level: 1, wild: true, flued: place !== 'out', embers: [] });
      else if (m.name === 'drape') drapes.push({ ...m, matrix: at });
      else if (m.name === 'card') cards.push({ ...m, matrix: at });
      else if (m.name === 'reek') reeks.push({ at: new THREE.Vector3(...p) });
      else if (m.name === 'solid') solids.push(m);
      else if (m.name === 'keys') things.push({ x: p[0], y: p[1], z: p[2], of: m.of });
    }
    if (wicks.length) {
      const geo = keep(new THREE.InstancedBufferGeometry());
      geo.index = quad.index;
      for (const [k, a] of Object.entries(quad.attributes)) geo.setAttribute(k, a);
      geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(wicks.flat()), 4));
      geo.instanceCount = wicks.length;
      const m = new THREE.Mesh(geo, wickMat);
      m.frustumCulled = false;
      m.renderOrder = 4;
      group.add(m);
    }
    for (const q of fires) burning.push({ x: q.at.x, y: q.at.y, z: q.at.z, size: q.size });
    if (fires.length || (id === 'house' && reeks.length)) {
      it.blaze = createFires(THREE, { fires, smokes: id === 'house' ? reeks.map((q) => ({ ...q, k: () => 0.7, dark: 1 })) : [], keep, fogU: { uBrush: brush, uFogCol: U.uFogCol, uHazeD: U.uHazeD } });
      group.add(it.blaze.group);
    }
    if (id === 'tunnel') table.set([0.013, 0.008, 0.0055, 1], ((row + 1) * (2 * N + 1) - 1) * 4);
    if (place === 'out' || place === 'tunnel') open[place].push(...it.lamps);
    else {
      // a room's own lamps, and the little light that is left between them
      const dim = DIM[it.q.kind] ?? 0.016;
      table.set([dim * 0.86, dim * 0.92, dim * 1.16, 1], ((row + 1) * (2 * N + 1) - 1) * 4);
      box.min.set(it.q.x0 - 1, it.q.y - 0.5, it.q.z0 - 1);
      box.max.set(it.q.x1 + 1, it.q.y + it.q.high, it.q.z1 + 1);
    }
    group.visible = false;
    scene.add(group);
    here.set(id, it);
    if (id === 'house') dressHouse();
    if (place === 'out') casting = true;
    return it;
  }

  // the leaves of every door, two to a doorway, and the frame they shut against: each has its light from the room you see it from
  let leaves = null;
  function* hang(made) {
    const group = new THREE.Group();
    group.name = 'leaves';
    const cuts = made.pieces.map((parts) => { const { main, fine } = stuff.make({ parts }); return [...main.children, ...fine.children]; });
    for (const m of cuts.flat()) { slim(m.geometry); if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); }
    const rows = new Map();
    const dressed = (m, row) => {
      const key = `${m.geometry.uuid}:${row}`;
      if (rows.has(key)) return rows.get(key);
      const g = keep(new THREE.BufferGeometry());
      for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, a);
      g.setIndex(m.geometry.index);
      g.boundingSphere = m.geometry.boundingSphere;
      g.setAttribute('aRoom', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(row), 1));
      return rows.set(key, g).get(key);
    };
    yield;
    leaves = DOORS_OF.map((d, i) => {
      const size = SIZES.findIndex(([w, h]) => `${w}x${h}` === d.size);
      const [near, off] = [d.into, d.into === d.a ? d.b : d.a].map((id2) => ROW.get(id2) ?? 0);
      const pair = [-1, 1, 0].map((k, j) => cuts[k ? 2 * size + j : 2 * SIZES.length + size].map((m) => {
        const q = new THREE.Mesh(dressed(m, near), m.material);
        q.name = m.name;
        q.matrixAutoUpdate = q.castShadow = q.receiveShadow = false;
        q.userData = { k, near: q.geometry, off: dressed(m, off) };
        group.add(q);
        return q;
      }));
      return { d, i, meshes: pair.flat(), was: -1 };
    });
    scene.add(group);
    const it = { id: 'leaves', place: 'doors', group, lamps: [], blaze: null, q: null };
    here.set('leaves', it);
    return it;
  }
  const upright = new THREE.Vector3(0, 1, 0);
  // stands them as far open as swings says, those you could see
  function stand(swings, seen, pos, from) {
    if (!leaves) return;
    here.get('leaves').group.visible = true;
    for (const { d, i, meshes } of leaves) {
      const on = seen.has(d.a) || seen.has(d.b);
      for (const m of meshes) m.visible = on;
      if (!on) continue;
      const open = swings ? swings.open(i) : Number(d.open);
      const front = open > 0.4 || (pos[0] - d.x) * Math.sin(d.yaw) + (pos[2] - d.z) * Math.cos(d.yaw) > 0;
      for (const m of meshes) {
        const { x, z, yaw } = m.userData.k ? leafAt(d, m.userData.k, open) : d;
        m.geometry = front ? m.userData.near : m.userData.off;
        m.matrix.makeRotationAxis(upright, yaw).setPosition(x, d.y, z);
        m.matrixWorldNeedsUpdate = true;
        m.renderOrder = from === 'out' ? 0.8 : 0.1 * Math.min(seen.get(d.a) ?? 9, seen.get(d.b) ?? 9);
      }
    }
  }

  // the cloths: curtains blown out of the open windows, and a glow in each till its room is drawn
  const CU = 9;
  const CV = 16;
  const linen = keep(fogged(new THREE.MeshStandardMaterial({ color: 0x37322e, roughness: 0.95, side: THREE.DoubleSide }), 'linen'));
  let glowCards = [];
  function dressHouse() {
    const geometry = keep(new THREE.PlaneGeometry(1, 1, CU, CV));
    hung = new THREE.InstancedMesh(geometry, linen, drapes.length);
    const s = new THREE.Matrix4();
    drapes.forEach((d, i) => hung.setMatrixAt(i, d.matrix.clone().multiply(s.makeScale(-d.side * d.w, d.h, 1.5))));
    hung.frustumCulled = false;
    scene.add(hung);
    glowCards = cards.map((c, i) => {
      const m = new THREE.Mesh(quad, stuff.glows.warmth);
      m.matrixAutoUpdate = false;
      m.matrix.copy(c.matrix).multiply(new THREE.Matrix4().makeTranslation(0, c.h / 2, 0)).multiply(s.makeScale(c.w, c.h, 1));
      m.userData = { room: c.room, i };
      scene.add(m);
      return m;
    });
  }
  // a curtain pinned at its top corner by the wall, streaming out on the draught
  function blow(s) {
    if (!hung) return;
    const at = hung.geometry.attributes.position;
    const gust = 0.62 + 0.25 * Math.sin(s * 0.8) + 0.13 * Math.sin(s * 2.1 + 1);
    for (let j = 0; j <= CV; j++) for (let i = 0; i <= CU; i++) {
      const [u, v] = [i / CU, j / CV];
      const out = v ** 1.5 * gust * (0.75 + 0.35 * Math.sin(u * 3 + s * 1.7));
      at.setXYZ(j * (CU + 1) + i, u * (1 - 0.35 * v) + 0.12 * v * Math.sin(s * 1.3 + v * 4), -v * (1 - 0.3 * gust * v), out + (0.05 + 0.05 * v) * Math.sin(u * 19 + v * 3 - s * 3.2 * v));
    }
    at.needsUpdate = true;
    hung.geometry.computeVertexNormals();
  }

  const life = createLife(THREE, { fogged, keep, scene, U, small });
  const tracks = createTracks(THREE, { coat: fogged });
  scene.add(tracks.mesh);
  const prints = createTracks(THREE, { coat: fogged, pressed: true, most: 260 });
  scene.add(prints.mesh);

  // the firs round the gardens, grown from the valley's own trees where it has some
  let [firs, boughs] = [null, null];
  function plant(renderer, grown = null) {
    const land = { size: 1400, height: groundAt };
    const data = new Float32Array(FIRS.flatMap((t, i) => [t.x, groundAt(t.x, t.z) - 0.25, t.z, t.turn, t.h, i % 5 === 3 ? 8 : i % 6]));
    const matt = (m, tag) => {
      fogged(m, tag);
      const coat = m.onBeforeCompile;
      m.onBeforeCompile = (s, r) => (coat(s, r), (s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() {\n  float roughnessFactor = 0.95, metalnessFactor = 0.0, wOut = 1.0, wLid = 1.0;')));
      return m;
    };
    firs = createForest(THREE, land, forestFrom(land, data), { fogged: matt, renderer, made: grown });
    firs.group.name = 'firs';
    firs.group.traverse((o) => (o.castShadow = o.receiveShadow = false));
    scene.add(firs.group);
    // at their simplest, only to keep the sky's glow off what is under them
    const cone = keep(new THREE.ConeGeometry(0.2, 0.9, 7).translate(0, 0.55, 0));
    boughs = new THREE.InstancedMesh(cone, blind, FIRS.length);
    const m4 = new THREE.Matrix4();
    FIRS.forEach((t, i) => boughs.setMatrixAt(i, m4.makeScale(t.h, t.h, t.h).setPosition(t.x, groundAt(t.x, t.z), t.z)));
    boughs.frustumCulled = boughs.visible = false;
    scene.add(boughs);
    casting = true;
    return firs.group;
  }

  // what the house and the hedges keep the sky's glow from, drawn once each time something new stands out there
  const deepCam = new THREE.OrthographicCamera(-128, 128, 128, -128, 20, 420);
  const blind = keep(new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
  let deepAt = null;
  function cast(renderer) {
    casting = false;
    if (!deepAt) {
      deepAt = keep(new THREE.WebGLRenderTarget(3072, 3072, { depthBuffer: true, stencilBuffer: false }));
      deepAt.depthTexture = keep(new THREE.DepthTexture(3072, 3072, THREE.UnsignedIntType));
      deepAt.depthTexture.minFilter = deepAt.depthTexture.magFilter = THREE.NearestFilter;
    }
    U.uDeep.value = null;
    const way = new THREE.Vector3(...unit(SKY.from));
    deepCam.position.set(0, 14, 34).addScaledVector(way, 220);
    deepCam.lookAt(0, 14, 34);
    deepCam.updateMatrixWorld(true);
    U.uDeepM.value.makeTranslation(0.5, 0.5, 0.5).multiply(new THREE.Matrix4().makeScale(0.5, 0.5, 0.5)).multiply(deepCam.projectionMatrix).multiply(deepCam.matrixWorldInverse);
    const was = [];
    scene.traverse((o) => { if (o !== scene) was.push([o, o.visible]); });
    for (const [o] of was) o.visible = false;
    for (const it of here.values()) if (it.place === 'out') { it.group.visible = true; for (const m of it.group.children) m.visible = Boolean(m.userData.casts); }
    if (boughs) boughs.visible = true;
    const target = renderer.getRenderTarget();
    scene.overrideMaterial = blind;
    renderer.setRenderTarget(deepAt);
    renderer.clear();
    renderer.render(scene, deepCam);
    renderer.setRenderTarget(target);
    scene.overrideMaterial = null;
    for (const [o, v] of was) o.visible = v;
    U.uDeep.value = deepAt.depthTexture;
  }

  const view = new THREE.Matrix4();
  const shown = { rooms: [], out: true, from: 'out' };
  // writes one place's lamps into the table
  function light(row, list, s, still) {
    const at = row * (2 * N + 1) * 4;
    for (let i = 0; i < N; i++) {
      const q = list[i];
      if (!q) { table[at + i * 8 + 3] = 0; continue; }
      const w = (q.fade ?? 1) * q.power * (still ? 1 : 0.92 + 0.08 * Math.sin(s * 8.3 + q.wave) * Math.sin(s * 3.7 + 2 * q.wave));
      table[at + i * 8] = q.at[0];
      table[at + i * 8 + 1] = q.at[1];
      table[at + i * 8 + 2] = q.at[2];
      table[at + i * 8 + 3] = q.reach;
      for (let c = 0; c < 3; c++) table[at + i * 8 + 4 + c] = (q.hue ?? FLAME)[c] * w;
    }
  }
  // the lamps nearest an eye, the last of them fading before another takes its place
  function nearest(list, pos) {
    for (const q of list) q.d = Math.max(0, Math.hypot(q.at[0] - pos[0], q.at[1] - pos[1], q.at[2] - pos[2]) - 0.6 * q.reach);
    list.sort((a, b) => a.d - b.d);
    const last = list[N]?.d ?? Infinity;
    for (let i = 0; i < Math.min(N, list.length); i++) list[i].fade = last === Infinity ? 1 : 1 - THREE.MathUtils.smoothstep(list[i].d, 0.8 * last, last);
    return list;
  }

  return {
    scene,
    shown,
    tracks,
    prints,
    solids,
    life,
    add,
    adding,
    plant,
    has: (id) => here.has(id),
    group: (id) => here.get(id)?.group,
    fires: burning,
    things,
    upgrade(kit) {
      stuff.upgrade(kit);
      scene.environment = null;
    },
    setPaint(on) {
      for (const m of coats) {
        m.defines ??= {};
        if (on) m.defines.PAINT = '';
        else delete m.defines.PAINT;
        m.needsUpdate = true;
      }
    },
    // sets the moment: seconds s, the camera, what you hold { at, colour, reach }, the cage's place { x, y, z, yaw, swing }, how the doors stand and the thunder's flash 0..1
    update(renderer, camera, { s, still = false, px = 600, hand = null, cage = null, doors = null, flash = 0 }) {
      const pos = camera.position.toArray();
      U.uTime.value = s % 3600;
      U.uPx.value = px;
      U.uFlash.value = flash;
      U.uEye.value.copy(camera.position);
      stuff.pulse.value = still ? 0.9 : s % 6283;
      U.uHand.value.set(...(hand?.at ?? [0, 0, 0]), hand?.reach ?? 0);
      U.uHandC.value.set(...(hand?.colour ?? [0, 0, 0]));
      camera.updateMatrixWorld();
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const from = placeAt(...pos);
      for (const l of links) if (l.door !== undefined) l.shut = doors ? !doors.open(l.door) : !DOORS_OF[l.door].open;
      const seen = from === 'tunnel' || from === 'cellar' ? new Map([[from, 0]]) : portals.seen(from, pos, view.elements);
      Object.assign(shown, { from, out: seen.has('out'), rooms: [...seen.keys()].filter((id) => here.has(id)) });
      stand(doors, seen, pos, from);
      for (const it of here.values()) {
        if (it.id === 'leaves') continue;
        it.group.visible = seen.has(it.place);
        if (!it.group.visible) continue;
        if (it.place !== 'out' && it.place !== 'tunnel') light(ROW.get(it.place), it.lamps.length > N ? nearest(it.lamps, pos) : it.lamps, s, still);
        // small things only near by
        const steps = seen.get(it.place) ?? 0;
        const far = steps > 2;
        for (const m of it.group.children) {
          const { small: fine, side, near, lod } = m.userData;
          // what is near before what it hides, the ground last
          if (m.isMesh && !m.material.transparent) m.renderOrder = it.id === 'land' ? 1.6 : it.place !== 'out' ? (from === 'out' ? 0.8 : 0) + 0.1 * steps : from !== 'out' ? 0.8 : m.geometry.boundingSphere ? 0.7 * Math.min(1, Math.max(0, m.geometry.boundingSphere.center.distanceTo(camera.position) - m.geometry.boundingSphere.radius) / 250) : 0.7;
          if (fine) m.visible = !far;
          const behind = from === 'out' && it.place === 'out' && it.id !== 'house' && it.id !== 'land' && Boolean(m.geometry?.boundingSphere);
          if (!side && !near && !lod && !behind) continue;
          const { center: c, radius } = m.geometry.boundingSphere;
          const { x: gx, z: gz } = it.group.position;
          const d = Math.hypot(c.x + gx - pos[0], c.z + gz - pos[2]) - radius;
          if (lod) m.geometry = lod[d > 62 || (d > 13 && from === 'out' && it.place !== 'out') ? 2 : d > 22 ? 1 : 0];
          // the far sides of the house, what the whole of it hides, and greens too far off to make out
          m.visible = (!near || d < near) && !(behind && hidden(pos, OFF[it.id] ?? c, it.id in OFF ? 3 : radius)) && (!side || (from === 'out' ? shows(side, pos) : d < 16));
        }
        it.blaze?.update(s, still, it.place === 'out' ? [1.4, 0.7] : [0.05, 0.02]);
      }
      const out = shown.out;
      const [ride, mine] = [cage?.mine ? null : cage, cage?.mine ? cage : REST];
      if (ride) lantern.at = [ride.x, ride.y + 2.25, ride.z];
      lamp3.at = [mine.x, mine.y + 1.7, mine.z];
      if (from === 'tunnel') light(1, nearest(open.tunnel, pos), s, still);
      if (out) light(0, nearest(open.out, pos), s, still);
      for (const [id, at, there, arm, hook] of [['cage', ride, ride && inTunnel(ride.x), 'lever'], ['cage2', ride, ride && !inTunnel(ride.x), 'lever2'], ['hoist', mine, true, 'lever3', 'hooklamp']]) {
        const [c, a, l] = [here.get(id), here.get(arm), hook && here.get(hook)];
        const seen1 = Boolean(c?.group.visible && there);
        for (const q of [c, a, l]) if (q) q.group.visible &&= seen1;
        if (!seen1) continue;
        c.group.position.set(at.x, at.y, at.z);
        if (hook) c.group.rotation.set(0, at.yaw, 0);
        else c.group.rotation.set(0.035 * (at.swing?.[1] ?? 0), at.yaw, 0.035 * (at.swing?.[0] ?? 0));
        c.group.updateMatrixWorld(true);
        if (a) (a.group.matrixAutoUpdate = false), a.group.matrix.multiplyMatrices(c.group.matrixWorld, new THREE.Matrix4().makeRotationX(lean(at.arm ?? 0)).setPosition(...LEVER[PARTS[id]])), a.group.updateMatrixWorld(true);
        if (l) (l.group.matrixAutoUpdate = false), l.group.matrix.multiplyMatrices(c.group.matrixWorld, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(at.swing?.[1] ?? 0, 0, at.swing?.[0] ?? 0)).setPosition(0, 2.28, 0)), l.group.updateMatrixWorld(true);
      }
      lampsTex.needsUpdate = true;
      sky.visible = out;
      if (!out) prints.mesh.visible = false;
      else if (prints.count) prints.mesh.visible = true;
      U.uOut.value = out && from === 'out' ? 1 : 0;
      for (const m of glowCards) m.visible = out && !(seen.has(m.userData.room) && here.has(m.userData.room));
      if (hung && (hung.visible = out)) blow(still ? 2 : s);
      life.update({ s, still, pos, out, from });
      if (firs) {
        firs.group.visible = out;
        const e = camera.matrixWorld.elements;
        if (out) (firs.update(pos, { yaw: Math.atan2(e[8], e[10]), half: Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) }), firs.blow({ s, speed: 5, dir: 2.2, still }));
      }
      tracks.at(s);
      if (casting && out) cast(renderer);
    },
    pieces: () => {
      const all = [];
      scene.traverse((o) => o.geometry && all.push(o));
      return all;
    },
    dispose() {
      hung?.dispose();
      life.dispose();
      firs?.dispose();
      boughs?.dispose();
      tracks.dispose();
      prints.dispose();
      owned.forEach((x) => x.dispose());
    },
  };
}

