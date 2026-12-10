/* Walk mode: stock three.js materials taught to write a land-cover class into
   alpha, which the walk pass (walk-pass.js) reads to pick glyph families.
   Optional: drop vertices with the Earth's curvature (with refraction), so
   far lakes and trail sit on the curved terrain. Only for meshes whose model
   matrix is the identity (positions are world positions). */

import { CURVE } from './geo.js';

/**
 * @param {import('three').Material} m
 * @param {number} cls land-cover class (biome.js CLS)
 * @param {{curve?: boolean}} [o]
 */
export function classed(m, cls, o = {}) {
  const uCls = { value: cls / 20 };
  m.userData.uCls = uCls;
  const curve = Boolean(o.curve);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCls = uCls;
    if (curve) {
      sh.uniforms.uCurve = { value: CURVE };
      sh.vertexShader = `uniform float uCurve;\n${sh.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { vec2 dc = position.xz - cameraPosition.xz; transformed.y -= dot(dc, dc) * uCurve; }`,
      );
    }
    sh.fragmentShader = `uniform float uCls;\n${sh.fragmentShader}`.replace(
      '#include <dithering_fragment>',
      '#include <dithering_fragment>\n  gl_FragColor.a = uCls;',
    );
  };
  m.customProgramCacheKey = () => `walk-cls-${m.type}-${curve}`;
  return m;
}

/** Change the class a classed() material writes. */
export function setClass(m, cls) {
  if (m.userData.uCls) m.userData.uCls.value = cls / 20;
}

/** sRGB triple (0..1) to linear, into `out` (an array or a THREE.Color). */
export function lin(c, out = [0, 0, 0]) {
  const r = Math.pow(c[0], 2.2);
  const g = Math.pow(c[1], 2.2);
  const b = Math.pow(c[2], 2.2);
  if (out.isColor) out.setRGB(r, g, b);
  else {
    out[0] = r;
    out[1] = g;
    out[2] = b;
  }
  return out;
}
