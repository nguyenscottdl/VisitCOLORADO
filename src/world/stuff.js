// What the works are made of: one painted, snow-dusted material per kind, wearing the pack's textures when they arrive

import { sunBy } from './terrain.js';
import { geometryOf, sharing } from './geometry.js';
import { PACK } from './snowpack.js';

const GLOW = { sodium: 0xffb84a, red: 0xff1a0d, amber: 0xffa63a, ember: 0xff6a1c, tube: 0xdde8ff, dull: 0x7d8c88, window: 0xffa63a, violet: 0xd9c4ff, beam: 0xffe2ae, sleep: 0xffe2ae, sleepred: 0xff1a0d, screen: 0x5dff9a, gold: 0xffb024, candle: 0xffc877, oil: 0xffb45e, circuit: 0xffa21c, vein: 0xff2412, log: 0xff3a22, ooze: 0xffa21c, cyan: 0x6ff0ff, stained: 0xffc65a, dial: 0xffd27a, rack: 0xffffff, wall: 0xffffff, vat: 0x2fbf8e };
// glass lit by electricity, dimmed by the circuit it hangs on; the last two are dark until the aurora wakes them
const WIRED = new Set(['sodium', 'red', 'tube', 'dull', 'window', 'beam', 'sleep', 'sleepred', 'screen']);
const ASLEEP = 0x1c2428;
// kinds whose texture is one board of the pack's thirteen laid along the piece
const WOOD = 'weathered_plank_siding';
// each kind: plain colour first, then texture, tint, how much of the texture's contrast stays, and how much snow settles on what faces up
const KINDS = {
  wood: { color: 0x7a6a5c, tex: WOOD, tint: [1.12, 1.02, 0.92], snow: 0.75 },
  paint: { color: 0xc4c1ba, tex: WOOD, tint: [2.5, 2.45, 2.38], contrast: 0.42, snow: 0.8 },
  red: { color: 0x7e2f28, tex: WOOD, tint: [2.3, 0.5, 0.42], contrast: 0.6, snow: 0.8 },
  dark: { color: 0x3d3632, tex: WOOD, tint: [0.56, 0.5, 0.47], snow: 0.8 },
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
  // still water in a dark place, and old mirror glass
  puddle: { color: 0x0a0e10, snow: 0, rough: 0.05 },
  void: { color: 0x0c0d0f, snow: 0 },
  // the altar candle in your hand
  tallow: { color: 0xd2b27c, snow: 0, rough: 0.5 },
  // metal in the lab's dark, lit by the red line and its machines
  bay: { color: 0x202428, tex: 'rusty_metal_02', tint: [0.2, 0.225, 0.25], contrast: 0.5, snow: 0, inside: true, lined: 0.2 },
  inside: { color: 0x0b0b0c, tex: 'concrete_floor_damaged_01', tint: [0.015, 0.015, 0.016], snow: 0, inside: true },
};
// how long the banks of paint are on each kind, in metres; 1 on the rest, none on snow, ice, water and holes
const BANKS = { cavern: 5, rock: 2.6, gothic: 1.8, flag: 1.8, lead: 2, stone: 1.6, concrete: 1.8, slab: 1.8, brick: 1.4, hull: 1.5, container: 1.6, cloth: 0.7, rubber: 0.5, copper: 0.5, brass: 0.4, wax: 0.2, bone: 0.7, vine: 0.2, snow: 0, blanket: 0, ice: 0, puddle: 0, void: 0, inside: 0, china: 0.3, tallow: 0.2 };
const WOODY = new Set(Object.keys(KINDS).filter((k) => KINDS[k].tex === WOOD));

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
      .replace('#include <common>', '#include <common>\nuniform sampler2D uSunMask;\nuniform float uBaked;\nuniform float uLandK;\nvarying float vFoot;')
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
      .replace('#include <common>', '#include <common>\nuniform float uBank;\nuniform float uSettle;\nuniform float uFall;\nuniform float uKeep;\nuniform float uLichen;\nuniform vec4 uRoom;\nuniform vec3 uRoomTo;\nuniform vec4 uLid;\nuniform vec3 uLidTo;\nuniform float uRoomDim;\nfloat wSunIn = 1.0;\nvarying float vUp;\nvarying float vWard;\n#ifndef PAINT\nvarying vec2 vGrain;\n#endif')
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
  vec2 lq = vFogW.xz - uLid.xy;
  lq = smoothstep(0.0, 0.3, uLidTo.xy - abs(vec2(lq.x * uLid.z - lq.y * uLid.w, lq.x * uLid.w + lq.y * uLid.z)));
  float wLid = 1.0 - lq.x * lq.y * step(vFogW.y, uLidTo.z);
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
  // on the ground its edge sinks away whole, so no gap shows what is buried behind it
  vDeep = aDeep + 0.06 * step(0.75, aLow);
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
// the same figures in red
ALIVE.log = ALIVE.screen;
// a lit pane: brightest low in the middle, dim at its edges and behind the hangings at each side
function pane(material, name, pulse) {
  const before = material.onBeforeCompile;
  if (ALIVE[name]) {
    material.onBeforeCompile = (s, r) => {
      before?.call(material, s, r);
      s.uniforms.uPulse = pulse;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;').replace('#include <begin_vertex>', `#include <begin_vertex>\n  vPane = uv;${name === 'ooze' ? '\n  transformed += normal * 0.022 * sin(uv.x * 7.0 - uPulse * 0.9 + uv.y * 3.0);' : ''}`);
      if (name === 'ooze') s.vertexShader = s.vertexShader.replace('varying vec2 vPane;', 'varying vec2 vPane;\nuniform float uPulse;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;\nuniform float uPulse;').replace('#include <color_fragment>', `#include <color_fragment>\n${ALIVE[name]}`);
    };
    return material;
  }
  const hung = name === 'window';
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
export function createStuff(THREE, { fogged, keep, flick, insideGlow, shade = null, dry = false, small = 1 }) {
  const mats = {};
  const room = { uRoom: { value: new THREE.Vector4(0, 0, 1, 0) }, uRoomTo: { value: new THREE.Vector3(0, 0, -1e6) }, uRoomDim: { value: 1 }, uLid: { value: new THREE.Vector4(0, 0, 1, 0) }, uLidTo: { value: new THREE.Vector3(0, 0, -1e6) } };
  for (const [name, k] of Object.entries(KINDS)) {
    const m = new THREE.MeshStandardMaterial({ color: k.color, roughness: k.rough ?? 0.92, vertexColors: !k.grows, envMapIntensity: k.inside ? 0 : 1 });
    const grain = WOODY.has(name) ? new THREE.Vector2(2.2, 2.4) : new THREE.Vector2(1, 1).multiplyScalar(2.4);
    if (k.grows) growing(THREE, m);
    worn(THREE, m, dry ? { ...k, snow: 0 } : k, grain, room, (BANKS[name] ?? 1) * small);
    if (k.inside) insideGlow(m, flick, k.lined);
    else inShade(THREE, m, shade);
    if (k.grows && shade) skyLit(m);
    if (k.both) m.side = THREE.DoubleSide;
    mats[name] = keep(fogged(m, k.inside ? (k.lined ? 'work-bay' : 'work-inside') : k.grows ? 'work-grows' : 'work'));
  }
  // the seconds that circuits and screens live by
  const pulse = { value: 0 };
  const glassOf = (name) => keep(fogged(pane(new THREE.MeshBasicMaterial({ color: name.startsWith('sleep') ? ASLEEP : GLOW[name] }), name, pulse), ALIVE[name] ? `pane-${name}` : name === 'window' ? 'pane-hung' : 'pane'));
  const glows = {};
  for (const name of Object.keys(GLOW)) glows[name] = glassOf(name);
  const [bright, dull] = [new THREE.Color(), new THREE.Color(ASLEEP)];
  const dead = keep(fogged(new THREE.MeshStandardMaterial({ color: 0x141b22, roughness: 0.55 }), 'pane-dead'));
  const dark = keep(fogged(new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 1 }), 'pane-dead'));
  const count = {};
  return {
    mats,
    glows,
    GLOW,
    pulse,
    count,
    // the roofed room no snow settles in: w × d round (x, z), turned by yaw, up to height top, letting in dim of the sky's light; or none
    shelter(at = null) {
      if (at?.lid) (room.uLid.value.set(at.lid.x, at.lid.z, Math.cos(at.lid.yaw), Math.sin(at.lid.yaw)), room.uLidTo.value.set(at.lid.w / 2, at.lid.d / 2, at.lid.top));
      else room.uLidTo.value.z = -1e6;
      if (at) room.uRoom.value.set(at.x, at.z, Math.cos(at.yaw), Math.sin(at.yaw));
      room.uRoomDim.value = at?.dim ?? 1;
      room.uRoomTo.value.set(at ? at.w / 2 : 0, at ? at.d / 2 : 0, at ? at.top : -1e6);
    },
    // sets a circuit's glass to its level, and its sleeping glass to how far it has woken
    glaze(circuit, level, woken) {
      for (const [name, m] of circuit.glass) {
        bright.setHex(GLOW[name]);
        if (name.startsWith('sleep')) m.color.copy(dull).lerp(bright, Math.min(1, level * woken));
        else m.color.copy(bright).multiplyScalar(name === 'window' ? 0.55 + 0.45 * level : Math.min(1.25, 0.12 + 0.88 * level));
      }
    },
    // a structure's packed pieces as two groups: what always shows, and small things for close by; its electric glass goes on the circuit
    make({ parts, count: tally = {} }, circuit = null) {
      const main = new THREE.Group();
      const fine = new THREE.Group();
      for (const p of parts) {
        const { layer, kind } = p;
        const geometry = keep(geometryOf(THREE, p));
        const glow = kind.startsWith('glow:') ? kind.slice(5) : null;
        const mat = glow === 'dead' ? dead : glow === 'dark' ? dark : glow && circuit && WIRED.has(glow) ? (circuit.glass.get(glow) ?? circuit.glass.set(glow, glassOf(glow)).get(glow)) : glow ? glows[glow] : mats[kind];
        const mesh = new THREE.Mesh(geometry, mat);
        if (p.far) mesh.userData.lod = [geometry, ...[p.mid ?? p.far, p.far, p.away ?? p.far].map((index) => keep(sharing(THREE, geometry, index)))];
        mesh.castShadow = !glow && layer === 'main' && kind !== 'inside' && kind !== 'blanket';
        mesh.receiveShadow = !glow;
        mesh.userData.unlit = glow === 'dead' || glow === 'dark';
        (layer === 'fine' ? fine : main).add(mesh);
      }
      for (const [k, n] of Object.entries(tally)) count[k] = (count[k] ?? 0) + n;
      return { main, fine };
    },
    upgrade(kit) {
      for (const [name, k] of Object.entries(KINDS)) {
        const set = k.tex && kit.tex(k.tex);
        if (!set) continue;
        const m = mats[name];
        const metal = ['steel', 'iron', 'armour', 'rust', 'corr', 'car', 'hull', 'char', 'copper'].includes(name);
        Object.assign(m, { map: set.map, normalMap: set.normalMap, roughnessMap: set.arm, metalnessMap: metal ? set.arm : null, aoMap: k.noAo ? null : set.arm, aoMapIntensity: 0.6, roughness: k.wet ?? 1, metalness: metal ? 0.6 : 0 });
        m.color.setRGB(...k.tint);
        m.normalScale.setScalar(k.grows ? 0.25 : name === 'snow' ? 1 : 0.6);
        m.needsUpdate = true;
      }
    },
  };
}
