/* Walk mode: light and weather shared by every surface.

   One set of uniforms (U) that the trees, grass, path, signs and terrain all
   read, so a gust, a shower or a snowfall reaches all of them at once:

   - wind: direction, strength and the time; trees bend with the square of
     their height, grass from the root, and both sway in travelling gusts;
   - fresh snow (uCover): settles on whatever faces up, flattens the grass;
   - wet (uWet): darkens everything after rain;
   - baked light: terrain.js bakes where the sun (or moon) is hidden behind
     the mountains into a small map around the walker (uSunMap), and flora.js
     paints every tree's shadow onto another (uCanopy); surfaces read both and
     dim only their direct light, so shade stays coloured by the sky.

   surfaced() teaches a stock Lambert material all of that, plus the
   land-cover class the walk pass reads from alpha (like materials.classed). */

import * as THREE from 'three';
import { CLS } from './biome.js';

export const U = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector4(1, 0, 0.25, 0) }, // dir x, dir z, strength 0..1
  uCover: { value: 0 },
  uWet: { value: 0 },
  uShadowK: { value: 1 }, // how hard cast shadows are (overcast skies soften them)
  uSunMap: { value: null },
  uSunBox: { value: new THREE.Vector4(0, 0, 1, 0) }, // x0, z0, 1/size, on
  uCanopy: { value: null },
  uCanopyBox: { value: new THREE.Vector4(0, 0, 1, 0) },
};

// a neutral 1×1 map until the first bake
const one = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
one.needsUpdate = true;
U.uSunMap.value = one;
U.uCanopy.value = one;

/** GLSL: lit share at a world x/z from both baked maps (1 = full sun). */
export const SHADE_PARS = /* glsl */ `
uniform float uTime;
uniform vec4 uWind;
uniform float uCover;
uniform float uWet;
uniform float uShadowK;
uniform sampler2D uSunMap;
uniform vec4 uSunBox;
uniform sampler2D uCanopy;
uniform vec4 uCanopyBox;
float rmMap(sampler2D t, vec4 box, vec2 xz) {
  if (box.w < 0.5) return 1.0;
  vec2 uv = (xz - box.xy) * box.z;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return 1.0;
  return texture2D(t, uv).r;
}
float rmLit(vec2 xz, float canopy) {
  float s = rmMap(uSunMap, uSunBox, xz);
  if (canopy > 0.0) s *= mix(1.0, rmMap(uCanopy, uCanopyBox, xz), canopy);
  return mix(1.0, s, uShadowK);
}`;

const SNOW_RGB = 'vec3(0.86, 0.89, 0.93)'; // linear

/** Three's light loop with the sun's (or moon's) direct light scaled by a GLSL
    expression: baked shadow dims the sun, never a lantern (point lights). */
const SUN_HOOK = 'getDirectionalLightInfo( directionalLight, directLight );';
export function lightsWithSun(expr) {
  const src = THREE.ShaderChunk.lights_fragment_begin;
  if (!src.includes(SUN_HOOK)) return null;
  return src.replace(SUN_HOOK, `${SUN_HOOK}\n\t\tdirectLight.color *= ${expr};`);
}
/** Apply the sun's shadow factor `expr` to a fragment shader (falls back to all direct light). */
export function shadeSun(frag, expr) {
  const loop = lightsWithSun(expr);
  if (loop) return frag.replace('#include <lights_fragment_begin>', loop);
  return frag.replace('#include <aomap_fragment>', `reflectedLight.directDiffuse *= ${expr};\n#include <aomap_fragment>`);
}

/**
 * @param {THREE.Material} m a MeshLambertMaterial
 * @param {number} cls land-cover class
 * @param {{wind?: 0|1|2, canopy?: number, cover?: number, coverCls?: boolean, flatten?: boolean, raw?: boolean, key?: string}} [o]
 *   wind 1 = a tree, 2 = grass; canopy: how much tree shadow falls on it (0..1);
 *   cover: how readily fresh snow settles on it; coverCls: snow-covered parts draw as snow;
 *   flatten: snow presses it down (grass); raw: vertices with aRaw = 1 keep their own
 *   colour instead of taking the instance's (bark under a tinted crown)
 */
export function surfaced(m, cls, o = {}) {
  const uCls = { value: cls / 20 };
  m.userData.uCls = uCls;
  const wind = o.wind || 0;
  const canopy = o.canopy ?? 0;
  const cover = o.cover ?? 1;
  const flat = Boolean(o.flat);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uCls });
    sh.vertexShader = `${SHADE_PARS}
${o.raw || flat ? 'attribute float aRaw;' : ''}
varying float vLit;
varying float vUp;
${flat ? 'varying float vRaw;' : ''}
${sh.vertexShader}`
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        ${o.raw ? 'vColor.xyz = mix(vColor.xyz, color.xyz, aRaw);' : ''}
        ${flat ? 'vRaw = aRaw;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        ${o.flatten ? 'transformed.y *= 1.0 - 0.65 * uCover;' : ''}`,
      )
      .replace(
        '#include <project_vertex>',
        `vec4 wp = vec4(transformed, 1.0);
        vec3 nW = objectNormal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          nW = mat3(instanceMatrix) * nW;
          vec3 base = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
        #else
          vec3 base = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        wp = modelMatrix * wp;
        vUp = normalize(mat3(modelMatrix) * nW).y;
        ${
          wind === 1
            ? `{ // a tree: the crown bends downwind, more the higher it is, in travelling gusts
          float hh = max(position.y, 0.0);
          float wave = 0.5 + 0.5 * sin(dot(base.xz, uWind.xy) * 0.045 - uTime * (1.1 + 1.6 * uWind.z));
          float sway = sin(uTime * 1.05 + base.x * 0.31 + base.z * 0.17);
          float k = hh * hh * 0.0042;
          wp.xz += uWind.xy * k * (uWind.z * (0.4 + 1.3 * wave) + sway * (0.08 + 0.32 * uWind.z));
        }`
            : wind === 2
              ? `{ // grass: bends from the root, flutters across the wind
          float k = pow(clamp(position.y / 0.5, 0.0, 1.0), 1.5);
          float wave = 0.5 + 0.5 * sin(dot(base.xz, uWind.xy) * 0.09 - uTime * (1.6 + 2.4 * uWind.z));
          float g = uWind.z * (0.65 + 0.35 * wave); // mostly a steady lean; gusts only nudge it
          float flutter = sin(uTime * (3.0 + 2.5 * uWind.z) + base.x * 1.7 + base.z * 1.3);
          wp.xz += (uWind.xy * (0.03 + 0.2 * g) + vec2(-uWind.y, uWind.x) * flutter * 0.02 * (0.25 + uWind.z)) * k;
          wp.y -= 0.06 * g * k;
        }`
              : ''
        }
        vLit = rmLit(${wind === 1 ? 'base.xz' : 'wp.xz'}, ${canopy.toFixed(2)});
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    sh.fragmentShader = shadeSun(
      `uniform float uCls;
uniform float uCover;
uniform float uWet;
varying float vLit;
varying float vUp;
${flat ? 'varying float vRaw;' : ''}
${sh.fragmentShader}`
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        ${
          flat
            ? // a crown frosts evenly, not white tiers on dark ones
              `float rmSnow = uCover * ${cover.toFixed(2)} * (vRaw > 0.5 ? smoothstep(0.1, 0.55, vUp) : 0.5);`
            : `float rmSnow = uCover * ${cover.toFixed(2)} * smoothstep(0.1, 0.55, vUp);`
        }
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.32 * uWet), ${SNOW_RGB}, rmSnow);`,
        )
        .replace(
          '#include <normal_fragment_begin>',
          flat
            ? `#include <normal_fragment_begin>
        // a crown is lit as one piece: every face takes the light as if it faced up
        if (vRaw < 0.5) normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`
            : '#include <normal_fragment_begin>',
        ),
      'vLit',
    ).replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        gl_FragColor.a = ${o.coverCls ? `rmSnow > 0.5 ? ${CLS.SNOW}.0 / 20.0 : uCls` : 'uCls'};`,
      );
  };
  m.customProgramCacheKey = () => `walk-surf-${m.type}-${wind}-${canopy}-${cover}-${o.coverCls ? 1 : 0}-${o.flatten ? 1 : 0}-${o.raw ? 1 : 0}-${flat ? 1 : 0}-${o.key || ''}`;
  return m;
}
