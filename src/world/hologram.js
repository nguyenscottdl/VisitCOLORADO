// The snowy white hologram from your wrist, laid over the drawn view before the lens bends it: the wheel, the clock, and the map that grows out of its middle

import { LENS } from './lens.js';

// in parts of the view's height: the wheel's sheet, the open middle of it, the map as it stands there, and where the clock is on the screen: from the left, from the top, how wide, how tall at its near side, and how much shorter its far side is
export const HOLOGRAM = { wheel: 0.335, hole: 0.0556, map: 0.114, clock: [0.05, 0.05, 0.281, 0.158], taper: 0.2 };
const mix = (a, b, k) => a + (b - a) * k;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tMap;
uniform sampler2D tWheel;
uniform sampler2D tClock;
uniform float uAspect;
uniform float uUp;
uniform float uGrow;
uniform float uMenu;
uniform float uMap;
uniform float uTime;
uniform float uBend;
uniform vec2 uFrom;
uniform vec3 uMark;
uniform vec2 uSway;
varying vec2 vUv;
const vec3 FROST = vec3(0.8, 0.87, 0.92);
vec4 over(vec4 a, vec4 b) {
  return a + b * (1.0 - a.a);
}
// where on the bent screen this point will be seen, from the middle in parts of the height
vec2 seenAt(vec2 p) {
  vec2 s = p;
  for (int i = 0; i < 6; i++) {
    float r2 = 4.0 * dot(s, s) / (uAspect * uAspect + 1.0);
    s += p - s * (1.0 + uBend * r2) / (1.0 + uBend);
  }
  return s;
}
vec4 sheet(sampler2D t, vec2 uv) {
  vec4 c = texture2D(t, uv);
  return c * step(abs(uv.x - 0.5), 0.5) * step(abs(uv.y - 0.5), 0.5);
}
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  // it opens out of the wrist, and stands in the middle of the view
  float open = smoothstep(0.35, 1.0, uUp);
  vec2 sway = uSway * (1.0 - uGrow);
  vec2 mid = mix(uFrom, sway / (1.0 + uBend), open);
  float size = max(0.001, mix(0.04, 1.0, open));
  vec2 q = (p - mid) / size;
  float r = length(q);
  float wide = 0.5 * length(vec2(uAspect, 1.0)) + 0.06;
  float hole = mix(${HOLOGRAM.hole}, wide, uGrow);
  float flick = 1.0 - 0.05 * step(0.5, fract(uTime * 7.3)) * step(0.86, fract(sin(floor(uTime * 7.3)) * 43758.5));
  vec4 c = vec4(0.0);
  // the light it is thrown with: a thin cone from the wrist
  vec2 ray = mid - uFrom;
  float far = max(dot(ray, ray), 1e-5);
  float along = dot(p - uFrom, ray) / far;
  float across = abs(ray.x * (p.y - uFrom.y) - ray.y * (p.x - uFrom.x)) / sqrt(far);
  float cone = mix(0.012, 0.21 * size, clamp(along, 0.0, 1.0));
  float beam = smoothstep(cone, 0.55 * cone, across) * smoothstep(-0.02, 0.05, along) * smoothstep(1.0, 0.1, along) * (0.7 + 0.3 * sin(across / cone * 26.0));
  c.rgb += FROST * beam * 0.34 * open * (1.0 - smoothstep(0.0, 0.5, uGrow));
  c.rgb += FROST * 0.9 * exp(-dot(p - uFrom, p - uFrom) / 0.0009) * smoothstep(0.2, 0.6, uUp);
  // the wheel, opening like a shutter as the map grows
  float iris = hole / ${HOLOGRAM.hole};
  float menu = uMenu * open * (1.0 - smoothstep(0.02, 0.34, uGrow));
  c = over(sheet(tWheel, q / (${HOLOGRAM.wheel} * iris) + 0.5) * menu, c);
  // the valley
  vec3 land = texture2D(tMap, clamp(q / vec2(uAspect, 1.0) + 0.5, 0.0, 1.0)).rgb;
  float inside = smoothstep(hole, hole - 0.004, r) * uMap * open;
  c = over(vec4(land * mix(1.5, 1.0, uGrow), mix(0.95, 1.0, uGrow)) * inside, c);
  // its rim
  float rim = exp(-pow((r - hole) / 0.0022, 2.0)) + 0.35 * exp(-abs(r - hole) / 0.012);
  c.rgb += FROST * rim * open * max(uMap, uMenu) * (1.0 - smoothstep(0.75, 1.0, uGrow));
  // where the mouse is
  float m = length(p - sway / (1.0 + uBend) - uMark.xy);
  c = over(vec4(1.0) * uMark.z * menu * smoothstep(0.0075, 0.0055, m), c);
  c.rgb += FROST * uMark.z * menu * 0.5 * exp(-abs(m - 0.015) / 0.0016);
  // the clock is a plain trapezoid turned toward you: its side by the border near and tall, all its edges straight
  vec2 s = seenAt(p) - sway - vec2(-0.5 * uAspect + ${HOLOGRAM.clock[0]}, 0.5 - ${HOLOGRAM.clock[1]});
  float k = s.x / ${HOLOGRAM.clock[2]} - 0.35 * (1.0 - open);
  float slim = 1.0 - ${HOLOGRAM.taper} * k;
  vec2 on = vec2(k * (1.0 - ${HOLOGRAM.taper}) / max(slim, 0.1), 0.5 + (s.y + 0.5 * ${HOLOGRAM.clock[3]}) / (${HOLOGRAM.clock[3]} * max(slim, 0.1)));
  c = over(sheet(tClock, on) * open * uMenu * (1.0 - smoothstep(0.5, 0.9, uGrow)), c);
  gl_FragColor = c * flick;
}`;

export function createHologram(THREE, renderer) {
  const buf = new THREE.Vector2();
  const map = new THREE.FramebufferTexture(1, 1);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  const sheets = {};
  // a canvas as a texture, sent again when its version moves on
  const sent = (id, canvas, version) => {
    const s = (sheets[id] ??= Object.assign(new THREE.CanvasTexture(canvas), { premultiplyAlpha: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, version: 0 }));
    if (s.shown !== version || s.image !== canvas) ((s.image = canvas), (s.shown = version), (s.needsUpdate = true));
    return s;
  };
  const u = { tMap: { value: map }, tWheel: { value: null }, tClock: { value: null }, uAspect: { value: 1 }, uUp: { value: 0 }, uGrow: { value: 0 }, uMenu: { value: 0 }, uMap: { value: 0 }, uTime: { value: 0 }, uBend: { value: LENS.bend }, uFrom: { value: new THREE.Vector2() }, uMark: { value: new THREE.Vector3() }, uSway: { value: new THREE.Vector2() } };
  const mat = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv;\nvoid main() {\n  vUv = position.xy * 0.5 + 0.5;\n  gl_Position = vec4(position.xy, 0.0, 1.0);\n}', fragmentShader: FRAG, uniforms: u, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false });
  const geo = new THREE.PlaneGeometry(2, 2);
  const quad = new THREE.Mesh(geo, mat);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const cam = new THREE.Camera();
  return {
    scene,
    camera: cam,
    // draws the map as big as it is when grown so far, and keeps it
    take(draw, grow = 1) {
      renderer.getSize(buf);
      const k = mix(HOLOGRAM.map, 1, grow);
      renderer.setRenderTarget(null);
      renderer.setViewport(0.5 * buf.x * (1 - k), 0.5 * buf.y * (1 - k), buf.x * k, buf.y * k);
      draw();
      renderer.setViewport(0, 0, buf.x, buf.y);
      renderer.getDrawingBufferSize(buf);
      if (map.image.width !== buf.x || map.image.height !== buf.y) {
        [map.image.width, map.image.height] = [buf.x, buf.y];
        map.dispose();
      }
      renderer.state.activeTexture(renderer.getContext().TEXTURE0);
      renderer.copyFramebufferToTexture(map);
    },
    // up, grow and menu 0..1; map: whether one was kept; wheel and clock are canvases, redrawn when their versions change; mark, from: points from the middle of the view in parts of its height, up is positive; bend: how strongly the lens will bend it; sway: how far it is moved on the screen, right and up
    draw({ up, grow = 0, menu = 1, map: has = false, wheel, clock, versions = [0, 0], mark = null, from = [0, -0.4], t = 0, still = false, bend = LENS.bend, sway = [0, 0] }) {
      renderer.getDrawingBufferSize(buf);
      u.tWheel.value = sent('wheel', wheel, versions[0]);
      u.tClock.value = sent('clock', clock, versions[1]);
      u.uAspect.value = buf.x / buf.y;
      u.uBend.value = bend;
      [u.uUp.value, u.uGrow.value, u.uMenu.value, u.uMap.value] = [up, grow, menu, has ? 1 : 0];
      u.uTime.value = still ? 0 : (t / 1000) % 1000;
      u.uFrom.value.set(...from);
      u.uSway.value.set(...sway);
      u.uMark.value.set(...(mark ?? [0, 0]), mark ? 1 : 0);
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      renderer.render(scene, cam);
      renderer.autoClear = auto;
    },
    dispose() {
      map.dispose();
      for (const s of Object.values(sheets)) s.dispose();
      mat.dispose();
      geo.dispose();
    },
  };
}
