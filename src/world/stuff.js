// What the works are made of: one painted, snow-dusted material per kind, wearing the pack's textures when they arrive

import { POOLED } from './glow.js';
import { sunBy } from './terrain.js';
import { geometryOf, sharing, fused } from './geometry.js';
import { PACK } from './snowpack.js';
import { TYPED, consolePage } from './consolepage.js';
import { TERMINAL } from './forecourt.js';
import { COLS, ROWS } from './kanji.js';

const GLOW = { sodium: 0xffb84a, porch: 0xffb84a, porchtube: 0xdde8ff, frost: 0xffffff, saints: 0xffffff, dial: 0xffc06a, red: 0xff1a0d, amber: 0xffa63a, ember: 0xff6a1c, tube: 0xdde8ff, dull: 0x7d8c88, window: 0xffa63a, windowcold: 0xa9d0c4, violet: 0xd9c4ff, beam: 0xffe2ae, sleep: 0xffe2ae, sleepred: 0xff1a0d, sleepblue: 0x2a62ff, screen: 0x5dff9a, telly: 0xc8d8ff, gold: 0xffb024, console: 0xd4ece2, candle: 0xffc877, oil: 0xffb45e, circuit: 0xffa21c, vein: 0xff2412, log: 0xff3a22, ooze: 0xffa21c, cyan: 0x6ff0ff, stained: 0xffc65a, dial: 0xffd27a, rack: 0xffffff, wall: 0xffffff, vat: 0x2fbf8e, fairyred: 0xff3420, fairygold: 0xffb43c, fairygreen: 0x4dff74, fairyblue: 0x4a86ff, nightglass: 0xffffff, canvas: 0xffffff, lancet: 0xffffff, warmth: 0xffffff, lantern: 0xf23410, akari: 0xffd08a, neonsign: 0xf2f6ff };
// glass lit by electricity, dimmed by the circuit it hangs on; the last two are dark until the aurora wakes them
const WIRED = new Set(['lantern', 'neonsign', 'sodium', 'red', 'tube', 'dull', 'window', 'windowcold', 'porch', 'porchtube', 'beam', 'sleep', 'sleepred', 'sleepblue', 'screen', 'telly', 'fairyred', 'fairygold', 'fairygreen', 'fairyblue']);
const ASLEEP = 0x59625e;
// how much of the lights kept for the dark burn, under a sky of day
export const dusk = (day) => Math.min(1, Math.max(0, (0.62 - day) / 0.3));
// a glass with a number is the same glass, lit apart from the rest
const plainly = (name) => name.replace(/\d+$/, '');
// glass with no light behind it
const UNLIT = 0x11181c;
// kinds whose texture is one board of the pack's thirteen laid along the piece
const WOOD = 'weathered_plank_siding';
// each kind: plain colour first, then texture, tint, how much of the texture's contrast stays, and how much snow settles on what faces up
export const KINDS = {
  wood: { color: 0x7a6a5c, tex: WOOD, tint: [1.12, 1.02, 0.92], snow: 0.75 },
  paint: { color: 0xc4c1ba, tex: WOOD, tint: [2.5, 2.45, 2.38], contrast: 0.42, snow: 0.8 },
  red: { color: 0x7e2f28, tex: WOOD, tint: [2.3, 0.5, 0.42], contrast: 0.6, snow: 0.8 },
  dark: { color: 0x3d3632, tex: WOOD, tint: [0.56, 0.5, 0.47], snow: 0.8 },
  // the doors that swing, kept clear of snow by it
  leafwood: { color: 0x7a6450, tex: WOOD, tint: [1.3, 1.08, 0.88], snow: 0.12 },
  leafmetal: { color: 0x6a757b, tex: 'rusty_metal_02', tint: [0.95, 1.05, 1.1], contrast: 0.45, snow: 0.1 },
  leafplastic: { color: 0xb9bab4, snow: 0.08, rough: 0.55 },
  dirt: { color: 0x3a2c20, tex: 'dark_rock', tint: [1.02, 0.86, 0.7], contrast: 0.85, snow: 0 },
  lining: { color: 0x3d3632, tex: WOOD, tint: [0.72, 0.62, 0.54], snow: 0 },
  shingle: { color: 0x4c4543, tex: WOOD, tint: [0.72, 0.68, 0.68], snow: 0.9 },
  log: { color: 0x6b543f, tex: WOOD, tint: [1.12, 0.9, 0.7], snow: 0.55 },
  bark: { color: 0x4a413c, tex: WOOD, tint: [0.62, 0.56, 0.53], snow: 0.5 },
  ochre: { color: 0xa8602a, snow: 0.35 },
  vine: { color: 0x44703a, snow: 0.2, both: true },
  // coats, covers and upholstery, coloured by their tone
  cloth: { color: 0x9a948c, snow: 0.4 },
  stone: { color: 0x74767e, tex: 'concrete_layers_02', tint: [0.62, 0.62, 0.68], contrast: 0.8, snow: 0.9, lichen: 0.6 },
  rock: { color: 0x3d3841, tex: 'dark_rock', tint: [1.35, 1.2, 1.42], contrast: 0.75, snow: 0.95, lichen: 1 },
  concrete: { color: 0x8c9399, tex: 'concrete_layers_02', tint: [0.7, 0.73, 0.75], snow: 0.85 },
  slab: { color: 0x80868b, tex: 'concrete_floor_damaged_01', tint: [0.9, 0.92, 0.95], snow: 0.85 },
  brick: { color: 0x6b4a40, tex: 'concrete_layers_02', tint: [0.56, 0.36, 0.3], contrast: 0.7, snow: 0.8 },
  steel: { color: 0x565d63, tex: 'rusty_metal_02', tint: [0.5, 0.54, 0.6], contrast: 0.7, snow: 0.8 },
  iron: { color: 0x24262b, tex: 'rusty_metal_02', tint: [0.17, 0.17, 0.2], contrast: 0.8, snow: 0.6 },
  rust: { color: 0x6a4a3a, tex: 'rusty_metal_02', tint: [0.72, 0.56, 0.48], snow: 0.8 },
  armour: { color: 0x5a666e, tex: 'rusty_metal_02', tint: [0.72, 0.84, 0.94], contrast: 0.36, snow: 0.6 },
  hull: { color: 0x9da2a3, tex: 'rusty_metal_02', tint: [1.75, 1.78, 1.76], contrast: 0.34, snow: 0.8 },
  char: { color: 0x17161a, tex: 'rusty_metal_02', tint: [0.1, 0.095, 0.1], contrast: 0.9, snow: 0.35 },
  // crushed metal, burnt and heaped
  scrap: { color: 0x1d1a19, tex: 'rusty_metal_02', tint: [0.1, 0.085, 0.085], contrast: 0.9, snow: 0.1 },
  copper: { color: 0x7a4526, tex: 'rusty_metal_02', tint: [0.95, 0.5, 0.3], contrast: 0.5, snow: 0.2 },
  corr: { color: 0x7a5a48, tex: 'rusty_corrugated_iron', tint: [0.9, 0.9, 0.9], snow: 0.9 },
  container: { color: 0x5b6a70, tex: 'container_side', tint: [0.7, 0.72, 0.8], snow: 0.9 },
  car: { color: 0x5a3432, tex: 'rusty_metal_02', tint: [0.5, 0.27, 0.25], contrast: 0.5, snow: 0.9 },
  snow: { color: 0xe2e6eb, tex: 'snow_02', tint: [1.65, 1.7, 1.78], contrast: 0.4, snow: 0, noAo: true },
  // snow settled on the pieces, as deep as it has lately fallen
  blanket: { color: 0xe2e6eb, tex: 'snow_02', tint: [1.65, 1.7, 1.78], contrast: 0.4, snow: 0, noAo: true, grows: true },
  ice: { color: 0xb9dbea, snow: 0.3, rough: 0.25 },
  china: { color: 0x3c5a56, snow: 0.6, rough: 0.35 },
  obsidian: { color: 0x0b0b0f, tex: 'rusty_metal_02', tint: [0.055, 0.055, 0.075], contrast: 0.7, snow: 0.35, rough: 0.42 },
  rubber: { color: 0x17181a, snow: 0.7 },
  // the cave and the black cathedral
  cavern: { color: 0x4a5257, tex: 'dark_rock', tint: [1.5, 1.6, 1.68], contrast: 0.8, snow: 0.9 },
  gothic: { color: 0x2d2e34, tex: 'concrete_layers_02', tint: [0.27, 0.27, 0.31], contrast: 0.8, snow: 0.9, masonry: 1 },
  flag: { color: 0x33363b, tex: 'concrete_floor_damaged_01', tint: [0.4, 0.41, 0.45], contrast: 0.7, snow: 0.9, wet: 0.34, masonry: 2 },
  lead: { color: 0x2b2f35, tex: 'rusty_metal_02', tint: [0.3, 0.33, 0.38], contrast: 0.45, snow: 0.9, wet: 0.7 },
  brass: { color: 0x8a6a35, tex: 'rusty_metal_02', tint: [1.5, 1.05, 0.5], contrast: 0.45, snow: 0.3, wet: 0.6 },
  bone: { color: 0xa89a82, tex: 'concrete_layers_02', tint: [1.3, 1.16, 0.95], contrast: 0.5, snow: 0.5 },
  wax: { color: 0xe6d3a8, snow: 0.2 },
  // the manor's plaster, marble, hangings and clipped hedges
  plaster: { color: 0x9a948a, tex: 'concrete_layers_02', tint: [0.95, 0.92, 0.86], contrast: 0.35, snow: 0.6 },
  marble: { color: 0xa8a49c, tex: 'concrete_layers_02', tint: [1.1, 1.08, 1.04], contrast: 0.45, snow: 0.6, rough: 0.3, wet: 0.36 },
  velvet: { color: 0xb8b0b0, snow: 0 },
  hedge: { color: 0x49592c, snow: 0.9, masonry: 6 },
  // its ground, its tunnel's cobbles and its outer walls of laid stone
  heath: { color: 0x4a3a26, snow: 0, masonry: 3 },
  cobble: { color: 0x7d746a, snow: 0.8, masonry: 4 },
  ashlar: { color: 0x74767e, tex: 'concrete_layers_02', tint: [0.6, 0.57, 0.6], contrast: 0.8, snow: 0, masonry: 5 },
  // old wallpaper, and spiders' webs
  damask: { color: 0x9a948a, snow: 0, rough: 0.9, masonry: 7 },
  cobweb: { color: 0x8d8c88, snow: 0, both: true, masonry: 8 },
  // panes of a glass house, seen through
  glasspane: { color: 0x9fb0a8, snow: 0, rough: 0.12, both: true, clear: 0.17 },
  // petals, and feathers
  petal: { color: 0xffffff, snow: 0, both: true },
  // sheets on a line and the walls of tents, seen from both sides
  linen: { color: 0x9a948c, snow: 0, rough: 0.95, both: true },
  // clean brushed steel, in a lift and about a hospital
  brushed: { color: 0x9aa4ac, tex: 'rusty_metal_02', tint: [1.42, 1.5, 1.58], contrast: 0.12, snow: 0.8, rough: 0.4 },
  // still water in a dark place, and old mirror glass
  puddle: { color: 0x0a0e10, snow: 0, rough: 0.05 },
  void: { color: 0x0c0d0f, snow: 0 },
  // the altar candle in your hand
  tallow: { color: 0xd2b27c, snow: 0, rough: 0.5 },
  // a place from afar, every stuff in it a colour
  whole: { color: 0xffffff, snow: 0.8 },
  // metal in the lab's dark, lit by the red line and its machines
  bay: { color: 0x202428, tex: 'rusty_metal_02', tint: [0.2, 0.225, 0.25], contrast: 0.5, snow: 0, inside: true, lined: 0.2 },
  inside: { color: 0x0b0b0c, tex: 'concrete_floor_damaged_01', tint: [0.015, 0.015, 0.016], snow: 0, inside: true },
};
// the kinds seen from both sides
export const BOTH = new Set(Object.keys(KINDS).filter((k) => KINDS[k].both));
// each texture's own mean colour, and with it each kind's as it looks from afar, in linear light
const MEAN = { weathered_plank_siding: [0.073, 0.048, 0.033], dark_rock: [0.016, 0.012, 0.009], concrete_layers_02: [0.207, 0.196, 0.177], concrete_floor_damaged_01: [0.08, 0.058, 0.037], rusty_metal_02: [0.414, 0.289, 0.137], rusty_corrugated_iron: [0.096, 0.022, 0.01], container_side: [0.16, 0.331, 0.124], snow_02: [0.379, 0.378, 0.389] };
export const PLAIN = Object.fromEntries(Object.entries(KINDS).map(([name, { color, tex, tint, contrast = 1 }]) => [name, [16, 8, 0].map((at, i) => {
  const v = ((color >> at) & 255) / 255;
  return tex ? tint[i] * (0.42 + (MEAN[tex][i] - 0.42) * contrast) : v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
})]));
// how long the banks of paint are on each kind, in metres; 1 on the rest, none on snow, ice, water and holes
const BANKS = { cavern: 5, rock: 2.6, gothic: 1.8, flag: 1.8, lead: 2, stone: 1.6, concrete: 1.8, slab: 1.8, brick: 1.4, hull: 1.5, container: 1.6, cloth: 0.7, rubber: 0.5, copper: 0.5, brass: 0.4, wax: 0.2, bone: 0.7, vine: 0.2, petal: 0, hedge: 0.5, heath: 3, cobble: 0, damask: 0, cobweb: 0, ashlar: 1.6, velvet: 0.5, marble: 1.2, plaster: 1.4, snow: 0, blanket: 0, ice: 0, puddle: 0, void: 0, inside: 0, china: 0.3, tallow: 0.2 };
const WOODY = new Set(Object.keys(KINDS).filter((k) => KINDS[k].tex === WOOD));
// the kinds that go together in one mesh, each by its number, and the texture sets they wear
const ONE = Object.keys(KINDS).filter((k) => !['grows', 'inside', 'both', 'masonry'].some((q) => KINDS[k][q]) && k !== 'whole');
// corners from which a surface cut into squares stays by itself, so its squares can be left out one by one
const HUGE = 450000;
const NUMBER = Object.fromEntries(ONE.map((k, i) => [k, i]));
const SETS = [...new Set(ONE.map((k) => KINDS[k].tex).filter(Boolean))];
const METAL = new Set(['steel', 'iron', 'armour', 'rust', 'corr', 'car', 'hull', 'char', 'copper', 'leafmetal', 'brushed']);

// makes a worn material many kinds at once: a table holds each kind's tint, contrast, snow, lichen, bank, roughness, metalness, grain, sheet, bumps and shade
function manifold(material, table, stack) {
  const before = material.onBeforeCompile;
  const swap = (text, pairs) => pairs.reduce((s, [a, b]) => {
    if (!s.includes(a)) throw new Error(`no ${a.slice(0, 40)} to swap`);
    return s.replaceAll(a, b);
  }, text);
  material.onBeforeCompile = (s, r) => {
    before.call(material, s, r);
    Object.assign(s.uniforms, { uKinds: table, uMaps: stack.map, uNorms: stack.normalMap, uArms: stack.arm });
    s.vertexShader = swap(s.vertexShader, [
      ['uniform vec2 uGrain;', `attribute float aKind;\nvarying float vKind;\nuniform mat4 uKinds[${ONE.length}];`],
      ['vGrain = uv * uGrain;', 'vKind = aKind;\n  vGrain = uv * vec2(uKinds[int(aKind + 0.5)][2].z, 2.4);'],
    ]);
    const sheet = (of, bias = '') => `texture(${of}, vec3(vMapUv, max(0.0, kK[2].w))${bias})`;
    s.fragmentShader = swap(s.fragmentShader, [
      ['uniform float uBank;\nuniform float uSettle;', `varying float vKind;\nuniform mat4 uKinds[${ONE.length}];\nuniform sampler2DArray uMaps;\nuniform sampler2DArray uNorms;\nuniform sampler2DArray uArms;\nmat4 kK;\nfloat kOn = 0.0;\nvec3 kArm = vec3(1.0);\n#define uBank kK[1].z\n#define uSettle kK[1].x`],
      ['uniform float uKeep;\nuniform float uLichen;', '#define uKeep kK[0].w\n#define uLichen kK[1].y'],
      ['void main() {', 'void main() {\n  kK = uKinds[int(vKind + 0.5)];\n  kOn = step(0.0, kK[2].w);'],
      ['vec4( diffuse, opacity )', 'vec4( diffuse * kK[0].rgb, opacity )'],
      ['texture2D(map, vMapUv, 1.7)', sheet('uMaps', ', 1.7')],
      ['texture2D(map, vMapUv)', sheet('uMaps')],
      ['mix(vec3(0.42), wMap.rgb, uKeep)', 'mix(vec3(1.0), mix(vec3(0.42), wMap.rgb, uKeep), kOn)'],
      ['#include <roughnessmap_fragment>', `#ifdef USE_MAP\n  kArm = mix(vec3(1.0), ${sheet('uArms')}.rgb, kOn);\n#endif\n  float roughnessFactor = kK[2].x * kArm.g;`],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor = kK[2].y * kArm.b;'],
      ['#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP_TANGENTSPACE\n  vec3 mapN = mix(vec3(0.0, 0.0, 1.0), ${sheet('uNorms')}.xyz * 2.0 - 1.0, kOn);\n  mapN.xy *= kK[3].x;\n  normal = normalize(tbn * mapN);\n#endif`],
      ['#include <aomap_fragment>', stack.shade],
    ]);
  };
  return material;
}

// dims the sun on a material where the mountains shade the ground under it, less high above it
export function inShade(THREE, material, shade, foot = null) {
  if (!shade) return material;
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  material.customProgramCacheKey = () => `${key.call(material)}:shaded`;
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    Object.assign(s.uniforms, shade);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFoot;').replace('#include <project_vertex>', `#include <project_vertex>\n#ifdef USE_INSTANCING\n  vFoot = (modelMatrix * instanceMatrix[3]).y;\n#else\n  vFoot = ${foot ?? 'modelMatrix[3].y'};\n#endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uPools;\nuniform vec3 uPoolsO;\nuniform sampler2D uSunMask;\nuniform float uBaked;\nuniform float uLandK;\nvarying float vFoot;')
      // the lamps' light on the ground reaches a little way up what stands on it
      .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>${POOLED(material.userData.lies ? 'smoothstep(2.0, 0.6, abs(sOver))' : 'min(vec3(1.0), 1.15 * diffuseColor.rgb) * smoothstep(2.2, 0.3, abs(sOver)) * (0.45 + 0.55 * max(0.0, dot(normal, viewMatrix[1].xyz)))')}`)
      .replace('#include <lights_fragment_begin>', sunBy(THREE, 'mix(1.0, mix(texture2D(uSunMask, 0.5 + vFogW.xz * uLandK).a, 1.0, smoothstep(14.0, 70.0, vFogW.y - vFoot)), uBaked)' + (material.defines?.ROOMED ? ' * wSunIn' : '')));
  };
  return material;
}

// a kind's shader: strokes along the grain, snow on top and on the windward side with a dry-brush edge, lichen on stone
function worn(THREE, material, { snow = 0, contrast = 1, lichen = 0, masonry = 0 }, grain, room, bank) {
  material.defines = { ...material.defines, BRUSH_GRAIN: '', ROOMED: 1, ...(masonry && { MASONRY: masonry }), ...(bank && { BANKED: 'uBank' }) };
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    s.uniforms.uSettle = { value: snow };
    s.uniforms.uKeep = { value: contrast };
    s.uniforms.uLichen = { value: lichen };
    s.uniforms.uGrain = { value: grain };
    s.uniforms.uBank = { value: bank };
    Object.assign(s.uniforms, room);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uGrain;\nvarying vec2 vGrain;\nvarying float vUp;\nvarying float vWard;\nuniform vec3 uFrom;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGrain = uv * uGrain;\n#ifdef USE_INSTANCING\n  vec3 wN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);\n#else\n  vec3 wN = normalize(mat3(modelMatrix) * normal);\n#endif\n  vUp = wN.y;\n  vWard = max(0.0, dot(wN.xz, uFrom.xy)) * uFrom.z;');
    s.fragmentShader = s.fragmentShader
      // a lamp held against a wall does not burn it white
      .replace('#include <lights_pars_begin>', THREE.ShaderChunk.lights_pars_begin.replace('1.0 / max( pow( lightDistance, decayExponent ), 0.01 )', '1.0 / ( pow( lightDistance, decayExponent ) + 0.8 )'))
      .replace('#include <common>', '#include <common>\nuniform float uBank;\nuniform float uSettle;\nuniform float uFall;\nuniform float uKeep;\nuniform float uLichen;\nuniform vec4 uRoom;\nuniform vec3 uRoomTo;\nuniform vec4 uLid[6];\nuniform vec3 uLidTo[6];\nuniform float uRoomDim;\nfloat wSunIn = 1.0;\nvarying float vUp;\nvarying float vWard;\n#ifndef PAINT\nvarying vec2 vGrain;\n#endif')
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
#ifdef PAINT
  // blurred, so the paint shows and not the photograph
  vec4 wMap = texture2D(map, vMapUv, 1.7);
#else
  vec4 wMap = texture2D(map, vMapUv);
#endif
  diffuseColor.rgb *= mix(vec3(0.42), wMap.rgb, uKeep);
#endif`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
#ifdef PAINT
  vec4 wBr = brushOn(vGrain * 0.8, length(vFogW - cameraPosition));
  if (uLichen > 0.0) {
    // pale green crusts in clusters
    float wide = texture2D(uBrush, vGrain * 0.11, 3.0).g;
    float spot = texture2D(uBrush, vGrain.yx * 0.62, 1.0).g;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.26, 0.2) * (0.7 + 0.6 * wBr.r), uLichen * 0.7 * smoothstep(0.52, 0.62, wide) * smoothstep(0.55, 0.7, spot));
  }
  float wEdge = vUp + 0.34 * (wBr.a - 0.5) + 0.16 * (wBr.r - 0.5);
  // driven snow sticks in patches to what faces the wind
  if (vWard > 0.2) {
    float wPatch = texture2D(uBrush, vec2(vFogW.x + vFogW.z, vFogW.y * 1.3) * 0.045, 2.0).g;
    wEdge = max(wEdge, vWard * (0.08 + 0.98 * wPatch) + 0.1 * (wBr.a - 0.5));
  }
#else
  float wEdge = vUp;
#endif
  // none falls under the roof you are nearest to
  vec2 wq = vFogW.xz - uRoom.xy;
  wq = smoothstep(0.0, 0.4, uRoomTo.xy - abs(vec2(wq.x * uRoom.z - wq.y * uRoom.w, wq.x * uRoom.w + wq.y * uRoom.z)));
  float wOut = 1.0 - wq.x * wq.y * step(vFogW.y, uRoomTo.z);
  float wLid = 1.0;
  for (int i = 0; i < 6; i++) {
    vec2 lq = vFogW.xz - uLid[i].xy;
    lq = smoothstep(0.0, 0.3, uLidTo[i].xy - abs(vec2(lq.x * uLid[i].z - lq.y * uLid[i].w, lq.x * uLid[i].w + lq.y * uLid[i].z)));
    wLid *= 1.0 - lq.x * lq.y * step(vFogW.y, uLidTo[i].z);
  }
  // no sun at all where the sky's light is kept out
  wSunIn = mix(step(0.99, uRoomDim), 1.0, wOut);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.93), wOut * wLid * uSettle * smoothstep(0.0, 0.12, wEdge - mix(0.88, 0.5, smoothstep(0.0, 0.55, uFall))));`,
      )
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= mix(uRoomDim, 1.0, wOut);\n  reflectedLight.indirectSpecular *= mix(uRoomDim, 1.0, wOut);');
  };
  return material;
}

// lifts settled snow by how much lies: a third of its depth when it has long been dry, past its depth after a long storm
function growing(THREE, material) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDeep;\nattribute float aLow;\nuniform float uFall;\nuniform sampler2D uPack;\nuniform vec4 uPackO;\nvarying float vDeep;').replace('#include <begin_vertex>', `#include <begin_vertex>
  float bLies = aDeep * (0.35 + 0.95 * uFall);
  transformed.y -= aDeep - bLies;
  // on the ground it thins to grains only where it is about to sink away
  vDeep = aDeep * (aLow > 0.75 ? 1.0 : 2.4) + 0.06 * smoothstep(0.03, 0.075, aDeep) * step(0.75, aLow);
  // boots press it flat, and what lies on the ground goes down with the ground
  vec2 bAt = (modelMatrix * vec4(transformed, 1.0)).xz;
  if (aLow > 0.25 && max(abs(bAt.x - uPackO.x), abs(bAt.y - uPackO.y)) < 0.47 * uPackO.z) {
    vec2 bDug = textureLod(uPack, bAt / uPackO.z, 0.0).rg * uPackO.w * vec2(${PACK.deep.toFixed(3)}, ${PACK.berm.toFixed(3)});
    float bPress = min(0.92 * bLies, 3.2 * bDug.x);
    transformed.y -= bPress + (aLow > 0.75 ? bDug.x - bDug.y : 0.0);
    vDeep *= 1.0 - bPress / max(bLies, 0.001) * step(aLow, 0.75);
  }`);
    s.uniforms.uPack ??= { value: null };
    s.uniforms.uPackO ??= { value: new THREE.Vector4(0, 0, 1, 0) };
    // its edge runs out in loose grains
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDeep;').replace('#include <map_fragment>', 'if (vDeep < 0.06 * fract(sin(dot(floor(vFogW.xz * 70.0), vec2(12.9898, 78.233))) * 43758.5453)) discard;\n#include <map_fragment>').replace('#include <roughnessmap_fragment>', '#ifdef USE_MAP\n  diffuseColor.rgb = vec3(0.835, 0.864, 0.902) * (0.78 + 0.3 * dot(texture2D(map, vMapUv).rgb, vec3(0.3333)));\n#endif\n#include <roughnessmap_fragment>');
  };
  return material;
}

// lights settled snow by as much sky as the ground under it sees
function skyLit(material) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (s, r) => {
    before.call(material, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  float sSky = 0.35 + 0.65 * texture2D(uSunMask, 0.5 + vFogW.xz * uLandK).g;\n  reflectedLight.indirectDiffuse *= sSky;\n  reflectedLight.indirectSpecular *= sSky;');
  };
}

// links: each wakes and sleeps by its own clock while packets of light jerk along it; screens: rows of figures that change
const linked = (hot) => `  float lid = vPane.y;
  float beatOf = uPulse * (0.35 + 1.7 * fract(lid * 7.31));
  float turn = floor(beatOf);
  float wake = smoothstep(0.0, 0.12, fract(beatOf)) * step(0.34, fract(sin(turn * 12.9898 + lid * 78.233) * 43758.5453));
  float slot = floor(vPane.x * 0.85 - uPulse * (2.0 + 7.0 * fract(lid * 3.17)));
  float packet = step(0.8, fract(sin(slot * 7.717 + lid * 31.7) * 43758.5453));
  float jitter = 0.75 + 0.25 * step(0.5, fract(sin(floor(uPulse * 9.0 + lid * 50.0) * 3.7) * 4375.85));
  diffuseColor.rgb = diffuseColor.rgb * (0.13 + 0.62 * wake * jitter) + vec3(${hot}) * packet * (0.12 + 0.85 * wake);`;
const ALIVE = {
  circuit: linked('1.0, 0.74, 0.36'),
  vein: linked('1.0, 0.34, 0.2'),
  // black as oil, creeping, gold showing where it stretches
  ooze: `  float ox = vPane.x * 5.0 - uPulse * 0.42;
  float oy = vPane.y * 6.2832;
  float o1 = sin(ox + 1.9 * sin(oy + ox * 0.37));
  float o2 = sin(ox * 2.3 + oy * 3.0 + 1.6 * sin(ox * 0.83 - oy));
  float vein = 0.75 * smoothstep(0.86, 1.04, 0.62 * o1 + 0.46 * o2);
  float shine = pow(0.5 + 0.5 * sin(oy * 2.0 + 0.9 * o1 + ox * 0.21), 22.0) * smoothstep(-0.2, 0.8, o2);
  diffuseColor.rgb = vec3(0.006, 0.006, 0.008) + vec3(0.05, 0.075, 0.075) * shine + diffuseColor.rgb * vein * (0.5 + 0.4 * sin(uPulse * 1.5 - vPane.x * 0.6));`,
  screen: `  vec2 sq = vPane * vec2(30.0, 13.0);
  float sr = floor(sq.y);
  float sh = fract(sin(sr * 12.9 + floor(uPulse * 0.7 + sr * 0.31) * 78.2) * 43758.5);
  float sg = fract(sin(dot(floor(sq), vec2(12.9898, 78.233)) + floor(uPulse * 0.7 + sr * 0.31)) * 43758.5);
  float on = step(0.32, fract(sq.y)) * step(1.5, sq.x) * step(sq.x, 5.0 + 23.0 * sh) * step(0.3, sg) * step(0.18, fract(sq.x));
  diffuseColor.rgb *= 0.07 + 0.95 * on;`,
  // the evening's television: the weather over an island, the news, a train through snow, and a test card, by turns
  telly: `  float tn = floor(uPulse / 11.0);
  float tl = fract(uPulse / 11.0) * 11.0;
  float th = mod(tn, 4.0);
  vec2 tq = floor(vPane * vec2(150.0, 112.0)) / vec2(150.0, 112.0);
  vec3 tc;
  if (th < 0.5) {
    vec2 m = tq - vec2(0.5, 0.52);
    float coast = 0.045 * sin(atan(m.y, m.x) * 5.0 + 0.7) + 0.03 * sin(atan(m.y, m.x) * 9.0 + 2.0);
    float land = step(length(m * vec2(0.92, 1.25)), 0.27 + coast) + step(length((m - vec2(-0.21, -0.27)) * vec2(1.5, 1.0)), 0.085);
    tc = mix(vec3(0.05, 0.16, 0.42), vec3(0.2, 0.42, 0.2), min(land, 1.0));
    float cl = sin(m.x * 17.0 - uPulse * 0.5 + 2.0 * sin(m.y * 9.0)) * sin(m.y * 21.0 + 1.5 * sin(m.x * 11.0 + uPulse * 0.3));
    tc = mix(tc, vec3(0.86, 0.9, 0.95), 0.72 * smoothstep(0.35, 0.6, cl));
    for (int i = 0; i < 4; i++) { float fi = float(i); vec2 c = vec2(-0.2 + 0.14 * fi, 0.1 * sin(fi * 2.4)); vec2 d = abs(m - c); tc = mix(tc, vec3(0.95), step(max(d.x, d.y), 0.034)); tc = mix(tc, vec3(0.12, 0.3, 0.85), step(length(m - c), 0.021)); }
    tc = mix(tc, vec3(0.75, 0.1, 0.08), step(0.9, tq.y));
  } else if (th < 1.5) {
    tc = mix(vec3(0.05, 0.13, 0.3), vec3(0.16, 0.34, 0.5), tq.y) * (0.9 + 0.1 * step(0.5, fract(tq.x * 6.0 + tq.y * 2.0)));
    vec2 h = tq - vec2(0.42, 0.56 + 0.004 * sin(uPulse * 3.1));
    tc = mix(tc, vec3(0.1, 0.1, 0.16), step(length((h + vec2(0.0, 0.36)) * vec2(0.85, 1.0)), 0.25));
    tc = mix(tc, vec3(0.92), step(abs(h.x), 0.045) * step(h.y, -0.12) * step(-0.27, h.y));
    tc = mix(tc, vec3(0.6, 0.12, 0.1), step(abs(h.x), 0.012) * step(h.y, -0.14) * step(-0.28, h.y));
    tc = mix(tc, vec3(0.05, 0.045, 0.05), step(length((h - vec2(0.0, 0.03)) * vec2(1.15, 1.0)), 0.135));
    tc = mix(tc, vec3(0.86, 0.64, 0.5), step(length((h + vec2(0.0, 0.01)) * vec2(1.25, 1.0)), 0.112) * step(h.y, 0.062));
    tc = mix(tc, vec3(0.08, 0.04, 0.04), step(length(vec2(abs(h.x) - 0.04, (h.y - 0.012) * 1.6)), 0.011) + step(abs(h.x), 0.024) * step(abs(h.y + 0.062), 0.004 + 0.008 * step(0.4, fract(uPulse * 3.3 + 0.4 * sin(uPulse)))));
    tc = mix(tc, vec3(0.2, 0.3, 0.42), step(0.7, tq.x) * step(0.45, tq.y) * step(tq.x, 0.95) * step(tq.y, 0.85));
    tc = mix(tc, vec3(0.8, 0.86, 0.95), step(0.7, tq.x) * step(tq.x, 0.95) * step(0.45, tq.y) * step(tq.y, 0.55 + 0.09 * abs(fract(tq.x * 9.0) - 0.5) * 4.0));
    float cap = step(0.08, tq.y) * step(tq.y, 0.2);
    tc = mix(tc, vec3(0.93, 0.93, 0.9), cap);
    vec2 g = vec2(tq.x * 17.0, (tq.y - 0.08) / 0.12);
    float gl = step(0.2, fract(g.x)) * step(0.2, g.y) * step(g.y, 0.8) * step(0.42, fract(sin(dot(floor(vec2(g.x * 4.0, g.y * 5.0)), vec2(12.9898, 78.233)) + tn) * 43758.5)) * step(1.0, g.x) * step(g.x, 13.0);
    tc = mix(tc, vec3(0.08, 0.08, 0.2), cap * gl);
  } else if (th < 2.5) {
    float hill = 0.55 + 0.1 * sin(tq.x * 6.0 + 1.0) + 0.05 * sin(tq.x * 15.0);
    tc = mix(vec3(0.74, 0.8, 0.9), vec3(0.5, 0.64, 0.86), tq.y);
    tc = mix(tc, vec3(0.42, 0.5, 0.62), step(tq.y, hill + 0.1));
    tc = mix(tc, vec3(0.9, 0.93, 0.98), step(tq.y, 0.42 + 0.03 * sin(tq.x * 5.0 + 2.0)));
    float tx = tq.x - (tl * 0.19 - 0.75);
    float car = step(0.0, tx) * step(tx, 0.62) * step(0.3, tq.y) * step(tq.y, 0.41) * step(0.03, fract(tx / 0.31));
    tc = mix(tc, mix(vec3(0.78, 0.14, 0.1), vec3(0.95, 0.9, 0.78), step(0.345, tq.y)), car);
    tc = mix(tc, vec3(0.1, 0.13, 0.18), car * step(0.36, tq.y) * step(tq.y, 0.395) * step(0.3, fract(tx * 24.0)));
    tc = mix(tc, vec3(0.2, 0.2, 0.24), step(0.287, tq.y) * step(tq.y, 0.3));
    vec2 fl = vec2(tq.x * 26.0 + uPulse * 0.8, tq.y * 20.0 + uPulse * 2.6);
    tc = mix(tc, vec3(1.0), step(0.93, fract(sin(dot(floor(fl), vec2(41.3, 289.1))) * 43758.5)) * step(length(fract(fl) - 0.5), 0.32));
  } else {
    float b = floor(tq.x * 7.0);
    tc = vec3(step(mod(b, 4.0), 1.5), step(b, 3.5), step(mod(b, 2.0), 0.5)) * 0.72 + 0.04;
    tc = mix(tc, vec3(tq.x), step(tq.y, 0.25));
    float rr = length((tq - vec2(0.5, 0.56)) * vec2(1.32, 1.0));
    tc = mix(tc, vec3(0.92), step(abs(rr - 0.36), 0.008));
  }
  float tz = step(tl, 0.35) + 0.06;
  tc = mix(tc, vec3(fract(sin(dot(floor(vPane * vec2(150.0, 112.0)) + floor(uPulse * 24.0) * 7.0, vec2(12.9898, 78.233))) * 43758.5)), min(tz, 0.9));
  float tr = 0.84 + 0.16 * step(0.5, fract(vPane.y * 56.0));
  diffuseColor.rgb = dot(diffuseColor.rgb, vec3(0.4)) * tc * tr * (0.95 + 0.1 * sin(vPane.y * 6.0 - uPulse * 4.0));`,
  // the front of a rack: rows of small lamps, each blinking by a clock of its own, whole units changing colour, and now and then all of it red; its place in the grid of racks is the whole part of its uv
  rack: `  vec2 rk = floor(vPane);
  vec2 rg = fract(vPane) * vec2(13.0, 40.0);
  vec2 ri = floor(rg);
  vec2 rc = abs(fract(rg) - 0.5);
  float ru = fract(sin(dot(vec2(floor(ri.y / 4.0), rk.x * 7.0 + rk.y), vec2(12.9898, 78.233))) * 43758.5453);
  float rh = fract(sin(dot(ri + rk * 17.0, vec2(127.1, 311.7))) * 43758.5453);
  float lit = step(0.52 - 0.34 * ru, rh) * step(mod(ri.y, 4.0), 1.5) * step(0.16, ru);
  lit *= step(0.42, fract(sin(floor(uPulse * (0.5 + 5.0 * fract(rh * 7.3))) * 12.9 + rh * 391.0) * 43758.5453));
  float hue = fract(ru * 3.0 + 0.37 * floor(uPulse * 0.08 + ru * 5.0));
  vec3 rl = hue < 0.3 ? vec3(1.0, 0.13, 0.06) : hue < 0.55 ? vec3(1.0, 0.56, 0.14) : hue < 0.8 ? vec3(0.2, 1.0, 0.5) : vec3(0.45, 0.8, 1.0);
  rl = mix(rl, vec3(1.0, 0.1, 0.05), step(0.84, fract(sin(floor(uPulse * 0.17 + rk.x * 0.31) * 91.7 + rk.y) * 43758.5453)));
  float near = 1.0 - smoothstep(0.35, 1.3, fwidth(rg.y));
  float dot1 = mix(0.13, smoothstep(0.4, 0.2, rc.x) * smoothstep(0.42, 0.24, rc.y), near);
  diffuseColor.rgb = vec3(0.003, 0.0035, 0.0045) + rl * lit * dot1 * 1.25 * diffuseColor.rgb;`,
  // the great screen: three pictures by turns, logs, a turning sign and bars, a wave along its foot, torn by glitches and cracks
  wall: `  vec2 wq = vPane;
  float wn = mod(floor(uPulse / 11.0), 3.0);
  vec3 ink = wn < 0.5 ? vec3(1.0, 0.16, 0.08) : wn < 1.5 ? vec3(0.3, 0.95, 0.88) : vec3(1.0, 0.6, 0.16);
  float torn = step(0.93, fract(sin(floor(wq.y * 26.0) + floor(uPulse * 5.0) * 3.7) * 4375.85));
  wq.x += torn * 0.05 * sin(uPulse * 37.0);
  float on = 0.0;
  vec2 tq = vec2(wq.x * 64.0, wq.y * 34.0 + floor(uPulse * 2.0));
  vec2 ti = floor(tq);
  float len = 3.0 + 14.0 * fract(sin(ti.y * 12.9) * 43758.5);
  on += step(1.5, ti.x) * step(ti.x, len) * step(0.25, fract(sin(dot(ti, vec2(12.9898, 78.233))) * 43758.5)) * step(0.35, fract(tq.y)) * step(0.2, fract(tq.x)) * step(0.27, wq.y) * step(wq.y, 0.93);
  vec2 cq = (wq - vec2(0.52, 0.6)) * vec2(1.67, 1.0);
  float ca = atan(cq.x, cq.y);
  float cr = length(cq) * cos(mod(ca + 0.5236, 1.0472) - 0.5236);
  on += smoothstep(0.012, 0.004, abs(cr - 0.13)) + smoothstep(0.008, 0.003, abs(cr - 0.105));
  float arm = abs(mod(ca + 1.0472 + 0.25 * uPulse * step(0.5, wn), 2.0944) - 1.0472) * length(cq);
  on += smoothstep(0.012, 0.004, arm) * step(0.13, length(cq)) * step(length(cq), 0.29);
  on += 0.5 * smoothstep(0.006, 0.002, abs(length(cq) - 0.31)) * step(0.3, fract(ca * 6.0 + uPulse * 0.4));
  vec2 bq = vec2((wq.x - 0.76) * 60.0, wq.y);
  float bar = 0.3 + 0.6 * fract(sin(floor(bq.x) * 7.13 + floor(uPulse * 1.5 + floor(bq.x) * 0.37) * 3.1) * 4375.8);
  on += step(0.0, bq.x) * step(bq.x, 12.0) * step(0.3, fract(bq.x)) * step(0.29, bq.y) * step(bq.y, bar) * step(0.3, fract(bq.y * 40.0)) * 0.8;
  float wv = 0.14 + 0.05 * sin(wq.x * 40.0 - uPulse * 5.0) * sin(wq.x * 7.0 + uPulse * 0.7) + 0.02 * sin(wq.x * 140.0 + uPulse * 9.0);
  on += smoothstep(0.012, 0.003, abs(wq.y - wv));
  float lines = 0.8 + 0.2 * step(0.5, fract(vPane.y * 120.0));
  float crack = min(abs(vPane.y - 0.35 - 0.9 * (vPane.x - 0.8) - 0.03 * sin(vPane.x * 31.0)), min(abs(vPane.y - 0.35 + 1.4 * (vPane.x - 0.8) - 0.02 * sin(vPane.x * 47.0)), abs(vPane.x - 0.8 - 0.12 * (vPane.y - 0.35) + 0.015 * sin(vPane.y * 29.0))));
  float dead = step(0.88, fract(sin(floor(vPane.x * 9.0) * 5.1) * 43758.5)) * 0.8;
  float beat = 0.88 + 0.12 * sin(uPulse * 3.0) * sin(uPulse * 7.3);
  diffuseColor.rgb = (ink * (0.055 + 0.95 * min(1.0, on)) * lines * (1.0 - dead) * beat + vec3(0.25) * torn * ink) * (0.25 + 0.75 * smoothstep(0.0, 0.006, crack)) * diffuseColor.rgb;`,
  // pieces of coloured glass between dark leads, brighter toward the middle
  stained: `  vec2 gq = vPane * vec2(5.0, 17.0);
  float g1 = 9.0;
  float g2 = 9.0;
  vec2 gid = vec2(0.0);
  for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      vec2 c = floor(gq) + vec2(float(i), float(j));
      vec2 o = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
      float d = length((c + 0.15 + 0.7 * o - gq) * vec2(1.0, 0.8));
      g2 = d < g1 ? g1 : min(g2, d);
      gid = d < g1 ? o : gid;
      g1 = min(g1, d);
    }
  vec3 gc = mix(vec3(1.0, 0.8, 0.42), vec3(1.0, 0.5, 0.14), gid.x);
  gc = mix(gc, vec3(0.95, 0.2, 0.06), step(0.9, gid.y));
  gc = mix(gc, vec3(1.0, 0.95, 0.7), step(gid.y, 0.12));
  vec2 gm = vPane - vec2(0.5, 0.46);
  diffuseColor.rgb = gc * (0.62 + 0.62 * exp(-dot(gm, gm) * 3.5)) * (0.12 + 0.88 * smoothstep(0.03, 0.09, g2 - g1));`,
};
// ferns of ice creeping in from the edges of a pane, the sky pale through the rest
ALIVE.frost = `  vec2 fe = min(vPane, 1.0 - vPane);
  vec2 fq = vPane * vec2(9.0, 8.0);
  float fr = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 fp = fq * (1.0 + 0.9 * fi) + 3.1 * fi;
    fr += abs(sin(fp.x * 1.3 + 2.1 * sin(fp.y * 0.9 + fi)) * sin(fp.y * 1.7 + 1.7 * sin(fp.x * 0.8 - fi))) / (1.0 + fi);
  }
  float ice = smoothstep(0.36, 0.02, min(fe.x, fe.y) * 1.25 + 0.13 * (fr - 0.9)) + 0.35 * smoothstep(0.55, 0.0, vPane.y);
  diffuseColor.rgb *= mix(0.42 + 0.3 * vPane.y, 0.8 + 0.4 * fr, min(1.0, ice));`;
// the chapel's glass: a red sun, its rays over a blue night, the faithful bowed under it, leads between; only the altar's has the sign, small, in the sun
ALIVE.saints = `  float sid = floor(vPane.x + 0.0001);
  vec2 sp = vec2(vPane.x - sid, vPane.y);
  vec2 gq = sp * vec2(6.0, 16.0) + sid * 13.0;
  float g1 = 9.0;
  float g2 = 9.0;
  vec2 gid = vec2(0.0);
  for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      vec2 c = floor(gq) + vec2(float(i), float(j));
      vec2 o = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
      float d = length(c + 0.15 + 0.7 * o - gq);
      g2 = d < g1 ? g1 : min(g2, d);
      gid = d < g1 ? o : gid;
      g1 = min(g1, d);
    }
  float tall = abs(sid - 8.0) < 0.5 ? 2.13 : 2.8;
  float rim = abs(sp.x - 0.5);
  vec2 sq = vec2(sp.x - 0.5, (sp.y - 0.53) * tall);
  float sr = length(sq);
  float sa = atan(sq.x, sq.y);
  float ray = abs(fract(sa / 6.2831853 * 15.0) - 0.5);
  // the sign, folded onto one of its arrows, in hexagon radii of a fifteenth of the window
  float so = mod(sa + 1.0471976, 2.0943951) - 1.0471976;
  vec2 sf = sr / 0.066 * vec2(abs(sin(so)), cos(so));
  float hx = sf.x * 0.57735 + sf.y;
  float sd = min(min(max(hx - 1.0, 0.83 - hx), hx - 0.7), min(max(sf.x - 0.12, max(0.95 - sf.y, sf.y - 2.3)), max(sf.x - 0.4 * (3.67 - sf.y), 2.25 - sf.y))) * 0.066 + step(0.5, abs(sid - 8.0));
  // two of the faithful bowed at its foot
  vec2 bp = vec2(abs(sp.x - 0.5) - 0.2, sp.y * tall);
  float by = min(max(abs(bp.x + 0.05 * bp.y) - 0.15 * (1.0 - bp.y / 0.62), bp.y - 0.42), length(bp - vec2(-0.05, 0.42)) - 0.062);
  float halo = length(bp - vec2(-0.05, 0.42)) - 0.11;
  vec3 gc = mix(vec3(0.03, 0.08, 0.5), vec3(0.03, 0.26, 0.4), step(0.55, gid.x));
  gc = mix(gc, vec3(0.16, 0.05, 0.4), step(0.8, gid.y));
  gc = mix(gc, vec3(0.75, 0.3, 0.05), step(0.25, ray) * step(sr, 0.74) * step(0.52, sp.y * tall));
  gc = mix(gc, vec3(0.05, 0.3, 0.14), step(sp.y * tall, 0.16));
  gc = mix(gc, vec3(1.0, 0.66, 0.2), step(halo, 0.0));
  gc = mix(gc, vec3(0.3, 0.02, 0.03), step(by, 0.0));
  gc = mix(gc, vec3(0.72, 0.045, 0.03) * (0.7 + 0.5 * gid.x), step(sr, 0.425));
  gc = mix(gc, vec3(0.95, 0.42, 0.1), step(sd, 0.0));
  gc = mix(gc, vec3(0.6, 0.07, 0.04), step(0.44, rim));
  float cells = smoothstep(0.02, 0.09, g2 - g1);
  float lead = mix(cells, 1.0, step(sd, 0.0)) * smoothstep(0.002, 0.012, abs(sd)) * smoothstep(0.002, 0.014, abs(sr - 0.425)) * smoothstep(0.002, 0.012, abs(by)) * smoothstep(0.002, 0.01, abs(rim - 0.44));
  diffuseColor.rgb *= gc * (0.75 + 0.5 * gid.y) * (0.04 + 0.96 * lead);`;
// the manor's windows from inside: the red night through old leaded panes, its number the whole part of its uv
ALIVE.nightglass = `  float nid = floor(vPane.x + 0.0001);
  vec2 np = vec2(vPane.x - nid, vPane.y);
  vec2 nq = vec2(np.x * 6.0 + np.y * 11.0, np.x * 6.0 - np.y * 11.0);
  vec2 nc = floor(nq);
  vec2 ne = abs(fract(nq) - 0.5);
  float nh = fract(sin(dot(nc, vec2(127.1, 311.7)) + nid * 7.7) * 43758.5453);
  float nw = fwidth(nq.x);
  float lead = mix(1.0, smoothstep(0.5, 0.46 - nw, max(ne.x, ne.y)), 1.0 - smoothstep(0.25, 0.7, nw));
  vec3 night = mix(vec3(0.022, 0.024, 0.034), vec3(0.006, 0.006, 0.011), smoothstep(0.1, 0.85, np.y + 0.06 * sin(np.x * 9.0 + nid)));
  // a branch before it, the odd coloured pane, a little of the room's own light in the glass
  night *= 1.0 - 0.75 * smoothstep(0.03, 0.0, abs(np.x - 0.3 - 0.3 * fract(nid * 0.37) - 0.24 * sin(np.y * 5.0 + nid)) - 0.03 * (1.0 - np.y));
  night = mix(night, night.r * vec3(1.9, 0.3, 0.22), step(0.9, nh)) * (0.8 + 0.45 * nh);
  night += vec3(0.014, 0.01, 0.007) * exp(-5.0 * dot(np - vec2(0.5, 0.1), np - vec2(0.5, 0.1))) * (0.5 + 0.5 * nh);
  diffuseColor.rgb = night * (0.1 + 0.9 * lead);`;
// the same from outside: dark, or in one of five a low sick light that wavers behind the leads
ALIVE.lancet = `  float lid = floor(vPane.x + 0.0001);
  vec2 lp = vec2(vPane.x - lid, vPane.y);
  vec2 lq = vec2(lp.x * 6.0 + lp.y * 13.0, lp.x * 6.0 - lp.y * 13.0);
  vec2 le = abs(fract(lq) - 0.5);
  float lh = fract(sin(dot(floor(lq), vec2(127.1, 311.7)) + lid * 5.1) * 43758.5453);
  float lw = fwidth(lq.x);
  float leads = mix(0.86, smoothstep(0.5, 0.44 - lw, max(le.x, le.y)), 1.0 - smoothstep(0.2, 0.6, lw));
  float flow = 0.5 + 0.25 * sin(lp.y * 7.0 - uPulse * 0.8 + 2.0 * sin(lp.x * 4.0 + uPulse * 0.31 + lid)) + 0.25 * sin(lp.y * 13.0 - uPulse * 1.7 + 3.0 * lp.x + lid * 1.7);
  float low = exp(-2.2 * dot((lp - vec2(0.5, 0.3)) * vec2(1.2, 0.9), (lp - vec2(0.5, 0.3)) * vec2(1.2, 0.9)));
  float awake = step(0.8, fract(sin(lid * 91.7 + 3.1) * 4375.85));
  vec3 lc = mix(vec3(0.05, 0.03, 0.012), vec3(0.46, 0.33, 0.12), clamp(0.72 * low + 0.36 * flow, 0.0, 1.0) * low);
  lc = mix(vec3(0.0075, 0.0078, 0.0115) * (0.7 + 0.8 * lp.y), lc, awake);
  float drape = smoothstep(0.31, 0.4, abs(lp.x - 0.5) + 0.05 * sin(lp.y * 5.0 + lid));
  diffuseColor.rgb = lc * (0.7 + 0.42 * lh) * (0.06 + 0.94 * leads) * (1.0 - 0.6 * drape) * (0.93 + 0.07 * sin(uPulse * 6.1 + lid * 2.3));`;
// a room's glow in an open window seen from far off
ALIVE.warmth = `  vec2 wp = vPane - vec2(0.5, 0.3);
  diffuseColor.rgb = mix(vec3(0.012, 0.009, 0.007), vec3(0.17, 0.1, 0.036), exp(-5.0 * dot(wp, wp))) * (0.94 + 0.06 * sin(uPulse * 5.3));`;
// the manor's paintings, by the whole part of their uv: a moon over peaks, a storm at sea, a house at night, two sitters whose eyes go with you, and somebody in a dead wood
ALIVE.canvas = `  float cid = floor(vPane.x + 0.0001);
  vec2 cp = vec2(vPane.x - cid, vPane.y);
  float ck = mod(cid, 6.0);
  float cv = floor(cid / 6.0);
  vec2 cb = cp + 0.012 * vec2(damp1(cp * 60.0 + cid), damp1(cp.yx * 60.0 + cid)) - 0.006;
  float c1 = damp1(cb * vec2(5.0, 9.0) + cid * 3.0);
  float c2 = damp1(cb * vec2(17.0, 40.0) + cid);
  vec3 cc;
  if (ck < 0.5) {
    cc = mix(vec3(0.2, 0.2, 0.22), vec3(0.035, 0.035, 0.05), cb.y + 0.2 * c1);
    float cm = length((cb - vec2(0.64 - 0.3 * cv, 0.72)) * vec2(1.35, 1.0));
    cc = mix(cc, vec3(0.6, 0.56, 0.46) * (0.75 + 0.4 * c2), smoothstep(0.1, 0.095, cm)) + vec3(0.09, 0.085, 0.08) * exp(-cm * 7.0);
    for (int i = 0; i < 4; i++) { float fi = float(i); float ridge = 0.62 - 0.14 * fi + 0.2 * abs(damp1(vec2(cb.x * (3.0 + 2.0 * fi) + fi * 7.0 + cid, fi)) - 0.5) * 2.0 - 0.06; cc = mix(cc, mix(vec3(0.11, 0.11, 0.13), vec3(0.015, 0.012, 0.02), fi / 3.0) * (0.7 + 0.6 * c2), step(cb.y, ridge)); }
  } else if (ck < 1.5) {
    cc = mix(vec3(0.1, 0.11, 0.12), vec3(0.32, 0.24, 0.17), smoothstep(0.4, 0.9, cb.y + 0.35 * (c1 - 0.5)));
    for (int i = 0; i < 6; i++) { float fi = float(i); float sea = 0.44 - 0.085 * fi + 0.045 * sin(cb.x * (9.0 - fi) + fi * 2.3 + cid + 2.0 * c1); cc = mix(cc, mix(vec3(0.05, 0.085, 0.09), vec3(0.012, 0.022, 0.028), fi / 4.0) + vec3(0.4, 0.38, 0.32) * smoothstep(0.02, 0.0, sea - cb.y) * c2, step(cb.y, sea)); }
    vec2 cs = cb - vec2(0.42 + 0.2 * cv, 0.42); cs = vec2(cs.x * 0.96 - cs.y * 0.2, cs.y * 0.96 + cs.x * 0.2);
    cc = mix(cc, vec3(0.02, 0.014, 0.012), step(abs(cs.x), 0.13 - 0.05 * step(cs.y, 0.0) + cs.y * 0.3) * step(abs(cs.y), 0.028));
    for (int i = -1; i < 2; i++) { vec2 cq = cs - vec2(0.075 * float(i), 0.03); cc = mix(cc, vec3(0.5, 0.4, 0.27) * (0.5 + 0.6 * c2), step(0.0, cq.y) * step(cq.y, 0.24 - 0.05 * abs(float(i))) * step(abs(cq.x - 0.014), 0.032 * (1.0 - cq.y * 1.6))); }
  } else if (ck < 2.5) {
    cc = mix(vec3(0.05, 0.075, 0.07), vec3(0.012, 0.018, 0.03), cb.y) + vec3(0.16, 0.18, 0.13) * smoothstep(0.5, 0.75, c1) * step(0.5, cb.y) * 0.6;
    float cx = abs(cb.x - 0.52);
    float roofs = max(step(cx, 0.27) * step(cb.y, 0.5 + 0.02 * step(0.5, fract(cb.x * 24.0))), max(step(abs(cx - 0.2), 0.045) * step(cb.y, 0.66 + 0.9 * (0.045 - abs(cx - 0.2)) * 3.0), step(cx, 0.06) * step(cb.y, 0.7 + (0.06 - cx) * 3.0)));
    cc = mix(cc, vec3(0.01, 0.009, 0.013), roofs * step(0.24, cb.y));
    vec2 wg = vec2(fract(cb.x * 17.0) - 0.5, fract(cb.y * 11.0) - 0.5);
    cc += vec3(0.55, 0.4, 0.14) * roofs * step(abs(wg.x), 0.16) * step(abs(wg.y), 0.3) * step(0.28, cb.y) * step(0.86, fract(sin(dot(floor(cb * vec2(17.0, 11.0)), vec2(12.98, 78.2)) + cid) * 43758.5)) * 0.8;
    cc = mix(cc, vec3(0.018, 0.022, 0.014) * (0.6 + c2), step(cb.y, 0.25 + 0.05 * c1));
  } else if (ck < 3.5 || ck > 4.5) {
    float lady = step(4.5, ck);
    float px = cb.x - 0.5;
    cc = mix(vec3(0.07, 0.06, 0.045), vec3(0.17, 0.14, 0.1), c1) * (1.2 - 1.1 * length(cb - vec2(0.5, 0.62)));
    float hair = min(length(vec2(px / 0.165, (cb.y - 0.63) / 0.215)), mix(9.0, max(abs(px) / (0.15 + 0.02 * c1), step(0.64, cb.y) * 9.0 + step(cb.y, 0.3) * 9.0), lady));
    cc = mix(cc, vec3(0.03, 0.024, 0.024) * (0.6 + 1.1 * c2), smoothstep(1.03, 0.97, hair));
    float coat = cb.y - (0.37 - mix(1.0, 1.7, lady) * px * px - 0.12 * smoothstep(0.2, 0.42, abs(px)));
    cc = mix(cc, mix(vec3(0.025, 0.022, 0.028), vec3(0.05, 0.02, 0.026), lady) * (0.7 + c2), smoothstep(0.008, -0.008, coat));
    cc = mix(cc, vec3(0.46, 0.43, 0.36) * (0.6 + 0.5 * c2), smoothstep(0.006, 0.0, abs(cb.y - 0.385 - 0.8 * px * px - 0.012 * sin(px * 260.0)) - 0.017) * step(abs(px), 0.115));
    vec2 fp = vec2(px, cb.y - 0.585) / vec2(mix(0.106, 0.092, lady) * mix(0.62, 1.0, smoothstep(-0.17, 0.03, cb.y - 0.585)), 0.168);
    float inFace = smoothstep(1.04, 0.95, length(fp));
    vec3 skin = vec3(0.6, 0.56, 0.47) * (0.8 + 0.28 * c2) * (0.42 + 0.62 * smoothstep(0.75, -0.5, fp.x)) * (0.8 + 0.25 * smoothstep(-0.9, 0.3, fp.y));
    vec2 ep = vec2(px - sign(px) * 0.041, cb.y - 0.607);
    skin *= mix(0.14, 1.0, smoothstep(0.5, 1.35, length(ep / vec2(0.03, 0.026))));
    skin *= 1.0 - 0.4 * smoothstep(0.012, 0.002, abs(px - 0.011)) * step(abs(cb.y - 0.565), 0.035);
    skin *= 1.0 - 0.45 * smoothstep(0.03, 0.0, abs(abs(px) - 0.052)) * smoothstep(0.575, 0.53, cb.y);
    vec3 toEye = normalize(cameraPosition - vFogW);
    vec3 out1 = normalize(cross(dFdx(vFogW), dFdy(vFogW)));
    out1 *= sign(dot(out1, toEye));
    vec2 gaze = vec2(dot(toEye, normalize(cross(vec3(0.0, 1.0, 0.0), out1))), toEye.y) * vec2(0.0105, 0.005);
    float ball = length(ep / vec2(0.0165, 0.0095));
    skin = mix(skin, vec3(0.66, 0.64, 0.55), smoothstep(1.12, 0.88, ball));
    skin = mix(skin, vec3(0.008), smoothstep(0.0072, 0.0052, length(ep - gaze)) * step(ball, 1.05));
    skin = mix(skin, vec3(0.13, 0.035, 0.035), smoothstep(0.0035, 0.0, abs(cb.y - 0.498 + 1.6 * px * px) - 0.0025) * step(abs(px), 0.036));
    cc = mix(cc, skin, inFace);
  } else {
    cc = mix(vec3(0.3, 0.3, 0.27), vec3(0.06, 0.062, 0.07), smoothstep(0.1, 0.95, cb.y + 0.3 * (c1 - 0.5)));
    for (int i = 0; i < 9; i++) { float fi = float(i); float tx = fract(fi * 0.618 + 0.1 * cid) + 0.03 * sin(cb.y * 7.0 + fi * 3.0); float tw = 0.012 + 0.016 * fract(fi * 0.37); cc = mix(cc, vec3(0.02, 0.012, 0.012) * (0.6 + c2), smoothstep(tw, tw * 0.7, abs(cb.x - tx) * (1.0 + 0.5 * cb.y))); }
    cc = mix(cc, vec3(0.045, 0.043, 0.038) * (0.6 + c2), step(cb.y, 0.16 + 0.06 * c1));
    // somebody very tall stands among the trees
    vec2 fg = cb - vec2(0.44 + 0.2 * cv, 0.15);
    cc = mix(cc, vec3(0.012, 0.011, 0.014), max(step(abs(fg.x), mix(0.022, 0.011, fg.y * 2.6)) * step(0.0, fg.y) * step(fg.y, 0.36), step(length((fg - vec2(0.0, 0.385)) * vec2(1.5, 1.0)), 0.021)));
  }
  // old varnish, darker at its edges, and the strokes it was laid on with
  cc *= (0.86 + 0.28 * damp1(vec2(cp.x * 140.0, cp.y * 36.0) + cid * 9.0)) * vec3(1.0, 0.93, 0.8);
  cc *= smoothstep(0.0, 0.16, min(cp.x, 1.0 - cp.x)) * 0.35 + 0.65;
  diffuseColor.rgb = cc * 0.92;`;
// the same figures in red
ALIVE.log = ALIVE.screen;
ALIVE.console = TYPED;
// the sheet every sign is printed from, and how its paint goes on: ink is the plain hand, brush the old one, lit ones shine
let sheet = null;
function inked(THREE, name) {
  sheet ??= new THREE.TextureLoader().load(new URL('../../Assets/World/kanji.webp', import.meta.url).href);
  sheet.anisotropy = 4;
  const lit = name.startsWith('lit');
  const m = lit ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  m.customProgramCacheKey = () => name;
  Object.assign(m, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uSheet = { value: sheet };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vInk;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vInk = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vInk;\nuniform sampler2D uSheet;').replace('#include <color_fragment>', `#include <color_fragment>
  vec2 ink = texture2D(uSheet, vInk, -0.6).rg;
  float edge = ${name.endsWith('brush') ? 'ink.g' : 'ink.r'};
  vec2 cell = vInk * vec2(${(COLS * 34).toFixed(1)}, ${(ROWS * 34).toFixed(1)});
  float worn = fract(sin(dot(floor(cell), vec2(127.1, 311.7))) * 43758.5);
  float soft = clamp(fwidth(edge) * 0.8, 0.02, 0.45);
  diffuseColor.a *= smoothstep(0.5 - soft, 0.5 + soft, edge)${lit ? '' : ' * (0.9 - 0.32 * step(0.93, worn))'};
  if (diffuseColor.a < 0.02) discard;`);
  };
  return m;
}
const INKS = new Set(['ink', 'brush', 'litink', 'litbrush']);
// a lit pane: brightest low in the middle, dim at its edges and behind the hangings at each side
function pane(material, name, pulse, page) {
  const before = material.onBeforeCompile;
  if (ALIVE[name]) {
    material.onBeforeCompile = (s, r) => {
      before?.call(material, s, r);
      s.uniforms.uPulse = pulse;
      if (name === 'console') s.uniforms.uPage = { value: page() };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;').replace('#include <begin_vertex>', `#include <begin_vertex>\n  vPane = uv;${name === 'ooze' ? '\n  transformed += normal * 0.022 * sin(uv.x * 7.0 - uPulse * 0.9 + uv.y * 3.0);' : ''}`);
      if (name === 'ooze') s.vertexShader = s.vertexShader.replace('varying vec2 vPane;', 'varying vec2 vPane;\nuniform float uPulse;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vPane;\nuniform float uPulse;${name === 'console' ? '\nuniform sampler2D uPage;' : ''}`).replace('#include <color_fragment>', `#include <color_fragment>\n${ALIVE[name]}`);
    };
    return material;
  }
  const hung = name.startsWith('window');
  material.onBeforeCompile = (s, r) => {
    before?.call(material, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPane = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
  vec2 pq = vPane - vec2(0.5, 0.42);
  float lamp = exp(-dot(pq, pq) * 4.5);
  diffuseColor.rgb *= 0.62 + 0.55 * lamp;
  diffuseColor.g *= 0.86 + 0.16 * lamp;
${hung ? '  float side = abs(vPane.x - 0.5) + 0.05 * sin(vPane.y * 5.0);\n  diffuseColor.rgb *= mix(1.0, 0.45 + 0.12 * sin(vPane.x * 90.0), smoothstep(0.33, 0.36, side));' : ''}`,
    );
  };
  return material;
}

// the materials, by kind; make(forge) turns a forge's pieces into meshes, upgrade(kit) puts the textures on
// how much darker each kind is in a house of shadows
const SOMBRE = { marble: 0.6, plaster: 0.55, stone: 0.62, bone: 0.75, steel: 0.5, iron: 0.8, dark: 0.9, china: 0.6, ice: 0.6, velvet: 1, ashlar: 0.85, damask: 0.85, brass: 0.8 };
// calm: a house of shadows, its worn stone without lichen and its photographs' streaks held back
export function createStuff(THREE, { fogged, keep, flick, insideGlow, shade = null, dry = false, small = 1, fuse = true, calm = false }) {
  const kept = (k, name) => (calm ? { ...k, tint: k.tint?.map((v) => v * (SOMBRE[name] ?? 1)), lichen: 0, contrast: k.tex?.startsWith('concrete') ? 0.3 * (k.contrast ?? 1) : k.contrast } : k);
  const mats = {};
  const solid = (m) => Object.assign(m, { side: THREE.DoubleSide, shadowSide: THREE.BackSide });
  const room = { uRoom: { value: new THREE.Vector4(0, 0, 1, 0) }, uRoomTo: { value: new THREE.Vector3(0, 0, -1e6) }, uRoomDim: { value: 1 }, uLid: { value: new Float32Array(24) }, uLidTo: { value: Float32Array.from({ length: 18 }, (_, i) => (i % 3 === 2 ? -1e6 : 0)) } };
  for (const [name, k] of Object.entries(KINDS)) {
    const m = new THREE.MeshStandardMaterial({ color: k.color, roughness: k.rough ?? 0.92, vertexColors: !k.grows, envMapIntensity: k.inside ? 0 : 1 });
    const grain = WOODY.has(name) ? new THREE.Vector2(2.2, 2.4) : new THREE.Vector2(1, 1).multiplyScalar(2.4);
    m.userData.lies = k.grows;
    if (k.grows) growing(THREE, m);
    if (calm) m.color.multiplyScalar(SOMBRE[name] ?? 1);
    worn(THREE, m, dry ? { ...kept(k, name), snow: 0 } : kept(k, name), grain, room, (BANKS[name] ?? 1) * small);
    if (k.inside) insideGlow(m, flick, k.lined);
    else inShade(THREE, m, shade);
    if (k.grows && shade) skyLit(m);

    if (k.both) m.side = THREE.DoubleSide;
    if (k.clear) Object.assign(m, { transparent: true, opacity: k.clear, depthWrite: false });
    // nothing is hollow, whichever side it is seen from
    else if (!k.inside) solid(m);
    mats[name] = keep(fogged(m, k.inside ? (k.lined ? 'work-bay' : 'work-inside') : k.grows ? 'work-grows' : 'work'));
  }
  // all the solid kinds in one
  const table = { value: new Float32Array(16 * ONE.length) };
  const stack = { map: { value: null }, normalMap: { value: null }, arm: { value: null }, shade: THREE.ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv ).r', 'mix(1.0, kArm.r, kK[3].y)') };
  // fills the table: plain colours, or the textures' tints once they are worn
  const tabulate = (worn) => ONE.forEach((name, i) => {
    const k = kept(KINDS[name], name);
    const on = Boolean(worn && k.tex);
    const { r, g, b } = mats[name].color;
    table.value.set([r, g, b, k.contrast ?? 1, dry ? 0 : (k.snow ?? 0), k.lichen ?? 0, (BANKS[name] ?? 1) * small, 0, on ? (k.wet ?? 1) : (k.rough ?? 0.92), on && METAL.has(name) ? 0.6 : 0, WOODY.has(name) ? 2.2 : 2.4, on ? SETS.indexOf(k.tex) : -1, name === 'snow' ? 1 : 0.6, k.noAo ? 0 : 1, 0, 0], 16 * i);
  });
  if (fuse) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true });
    solid(m);
    worn(THREE, m, {}, new THREE.Vector2(2.4, 2.4), room, 1);
    manifold(m, table, stack);
    inShade(THREE, m, shade);
    mats.one = keep(fogged(m, 'work-one'));
    tabulate(false);
  }
  // the seconds that circuits and screens live by
  const pulse = { value: 0 };
  let printed = null;
  const page = () => (printed ??= keep(consolePage(THREE, [TERMINAL.x, TERMINAL.z])));
  const signs = {};
  for (const name of INKS) signs[name] = keep(fogged(inked(THREE, name), `pane-${name}`));
  for (const name of ['ink', 'brush']) inShade(THREE, signs[name], shade);
  const glassOf = (called, name = plainly(called)) => keep(fogged(pane(name === 'canvas' ? new THREE.MeshStandardMaterial({ roughness: 0.6 }) : new THREE.MeshBasicMaterial({ color: name.startsWith('sleep') ? ASLEEP : GLOW[name] }), name, pulse, page), ALIVE[name] ? `pane-${name}` : name.startsWith('window') ? 'pane-hung' : 'pane'));
  const glows = {};
  for (const name of Object.keys(GLOW)) glows[name] = glassOf(name);
  const [was, bright, dull, unlit] = [new THREE.Color(), new THREE.Color(), new THREE.Color(ASLEEP), new THREE.Color(UNLIT)];
  const dead = keep(fogged(new THREE.MeshStandardMaterial({ color: 0x141b22, roughness: 0.55 }), 'pane-dead'));
  const dark = keep(fogged(new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 1 }), 'pane-dead'));
  const count = {};
  // for things drawn by the hundred: the same material seen through a twin, so the renderer keeps one shader ready for each use
  const twins = {};
  const many = (kind) => {
    if (twins[kind] || !mats[kind]) return twins[kind];
    const twin = (twins[kind] = Object.create(mats[kind], { id: { value: 1e6 + mats[kind].id }, _listeners: { value: undefined, writable: true } }));
    mats[kind].addEventListener('dispose', () => twin.dispose());
    return twin;
  };
  // a built piece's numbers as plain arrays
  const plain = ({ kind, geometry: g, ...p }) => (g ? { kind, position: g.attributes.position.array, normal: g.attributes.normal.array, uv: g.attributes.uv.array, color: g.attributes.color?.array, index: g.index.array, sphere: (g.boundingSphere ?? g.computeBoundingSphere() ?? g.boundingSphere).center.toArray().concat(g.boundingSphere.radius) } : { kind, ...p });
  return {
    mats,
    many,
    // pieces to draw by the hundred, as few as they can be: [{ kind, kinds, geometry, material }]; apart(kind) keeps one by itself
    fewer(pieces, apart = () => false) {
      const list = pieces.map(plain);
      const joins = fuse ? list.filter((p) => NUMBER[p.kind] !== undefined && !apart(p.kind)) : [];
      const alone = joins.length > 1 ? list.filter((p) => !joins.includes(p)) : list;
      return [
        ...(joins.length > 1 ? [{ kind: 'one', kinds: joins.map((p) => p.kind), material: many('one'), geometry: geometryOf(THREE, fused(joins, NUMBER)) }] : []),
        ...alone.map((p) => ({ kind: p.kind, kinds: [p.kind], material: many(p.kind), geometry: geometryOf(THREE, p) })),
      ];
    },
    glows,
    GLOW,
    pulse,
    count,
    // the roofed room no snow settles in: w × d round (x, z), turned by yaw, up to height top, letting in dim of the sky's light; or none
    shelter(at = null) {
      for (let i = 0; i < 6; i++) {
        const q = at?.lids?.[i];
        if (q) (room.uLid.value.set([q.x, q.z, Math.cos(q.yaw), Math.sin(q.yaw)], 4 * i), room.uLidTo.value.set([q.w / 2, q.d / 2, q.top], 3 * i));
        else room.uLidTo.value[3 * i + 2] = -1e6;
      }
      if (at) room.uRoom.value.set(at.x, at.z, Math.cos(at.yaw), Math.sin(at.yaw));
      room.uRoomDim.value = at?.dim ?? 1;
      room.uRoomTo.value.set(at ? at.w / 2 : 0, at ? at.d / 2 : 0, at ? at.top : -1e6);
    },
    // sets a circuit's glass to its level, its sleeping glass to how far it has woken, and glass a room is lit behind to on(name), 0..1, under a sky of day
    glaze(circuit, level, woken, on = null, day = 1) {
      for (const [called, m] of circuit.glass) {
        const name = plainly(called);
        bright.setHex(GLOW[name]);
        const behind = on?.(called);
        if (name.startsWith('window')) bright.multiplyScalar(0.5);
        if (behind !== undefined && behind !== null) m.color.copy(unlit).multiplyScalar(0.25 + 0.75 * day).lerp(bright, Math.min(1, behind));
        // little coloured bulbs burn only after dark
        else if (name.startsWith('fairy')) m.color.copy(bright).multiplyScalar(0.1 + 1.15 * level * dusk(day));
        // dead glass keeps a little of its own colour, and greys with the daylight
        else if (name.startsWith('sleep')) m.color.copy(name === 'sleep' ? dull : was.copy(bright).multiplyScalar(0.3)).multiplyScalar(0.16 + 0.84 * day).lerp(bright, Math.min(1, level * woken));
        else m.color.copy(bright).multiplyScalar(name.startsWith('window') ? 0.55 + 0.45 * level : Math.min(1.25, 0.12 + 0.88 * level));
      }
    },
    // a structure's packed pieces as two groups: what always shows, and small things for close by; its electric glass goes on the circuit
    make({ parts, whole = null, count: tally = {} }, circuit = null) {
      const main = new THREE.Group();
      const fine = new THREE.Group();
      const together = fuse ? ['main', 'fine'].map((layer) => parts.filter((p) => (p.layer === 'fine') === (layer === 'fine') && NUMBER[p.kind] !== undefined && !(p.cells && p.index.length > HUGE))).filter((list) => list.length > 1) : [];
      for (const list of together) {
        const p = fused(list, NUMBER);
        const geometry = keep(geometryOf(THREE, p));
        const mesh = new THREE.Mesh(geometry, mats.one);
        if (p.far) mesh.userData.lod = [geometry, ...[p.mid, p.far, p.away].map((index) => keep(sharing(THREE, geometry, index)))];
        mesh.name = 'one';
        mesh.userData.kinds = list.map((q) => q.kind);
        mesh.castShadow = list[0].layer === 'main';
        mesh.receiveShadow = true;
        (list[0].layer === 'fine' ? fine : main).add(mesh);
      }
      const done = new Set(together.flat());
      for (const p of parts) {
        if (done.has(p)) continue;
        const { layer, kind } = p;
        const geometry = keep(geometryOf(THREE, p));
        const glow = kind.startsWith('glow:') ? kind.slice(5) : null;
        const mat = glow === 'dead' ? dead : glow === 'dark' ? dark : glow && circuit && (WIRED.has(glow) || glow !== plainly(glow)) ? (circuit.glass.get(glow) ?? circuit.glass.set(glow, glassOf(glow)).get(glow)) : glow ? signs[glow] ?? glows[plainly(glow)] : mats[kind];
        const mesh = new THREE.Mesh(geometry, mat);
        mesh.name = kind;
        if (p.far) mesh.userData.lod = [geometry, ...[p.mid ?? p.far, p.far, p.away ?? p.far].map((index) => keep(sharing(THREE, geometry, index)))];
        mesh.castShadow = !glow && layer === 'main' && kind !== 'inside' && kind !== 'blanket';
        mesh.receiveShadow = !glow;
        mesh.userData.unlit = glow === 'dead' || glow === 'dark';
        mesh.userData.apart = Boolean(glow) || kind === 'blanket';
        (layer === 'fine' ? fine : main).add(mesh);
      }
      // all of it in one, for far off
      if (whole) {
        const geometry = keep(geometryOf(THREE, whole));
        const mesh = new THREE.Mesh(geometry, mats.whole);
        Object.assign(mesh.userData, { whole: true, lod: [geometry, geometry, geometry, whole.away ? keep(sharing(THREE, geometry, whole.away)) : geometry] });
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.visible = false;
        main.add(mesh);
        main.userData.whole = mesh;
      }
      for (const [k, n] of Object.entries(tally)) count[k] = (count[k] ?? 0) + n;
      return { main, fine };
    },
    upgrade(kit) {
      for (const [name, k] of Object.entries(KINDS)) {
        const set = k.tex && kit.tex(k.tex);
        if (!set) continue;
        const m = mats[name];
        const metal = METAL.has(name);
        Object.assign(m, { map: set.map, normalMap: set.normalMap, roughnessMap: set.arm, metalnessMap: metal ? set.arm : null, aoMap: k.noAo ? null : set.arm, aoMapIntensity: 0.6, roughness: k.wet ?? 1, metalness: metal ? 0.6 : 0 });
        m.color.setRGB(...kept(k, name).tint);
        m.normalScale.setScalar(k.grows ? 0.25 : name === 'snow' ? 1 : 0.6);
        m.needsUpdate = true;
      }
      const sheets = mats.one && kit.stack?.(SETS);
      if (!sheets) return;
      for (const [name, t] of Object.entries(sheets)) stack[name].value = t;
      // its own maps only say that there are maps
      const any = kit.tex(SETS[0]);
      Object.assign(mats.one, { map: any.map, normalMap: any.normalMap, aoMap: any.arm, aoMapIntensity: 0.6 });
      tabulate(true);
      mats.one.needsUpdate = true;
    },
  };
}
