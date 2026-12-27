// What light looks like from outside it: pools on the snow under far lamps, halos round the glass, and shafts in thick air

// how many points the map of the pools has a side, and how wide it is in metres
const MAP = 256;
const WIDE = 180;
const RINGS = 9;
const SPOKES = 20;
// how wide the parts of the valley are that pools are drawn by, in metres
const AREA = 150;
// the same falloff as a real point light on snow
const POOL_VERT = /* glsl */ `
attribute vec4 aLamp;
attribute vec4 aTint;
attribute float aTar;
uniform vec3 uPoolsO;
varying float vHigh;
uniform float uPool[COUNT];
uniform float uHaze;
uniform float uFresh;
varying vec3 vLight;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  int id = int(aLamp.w + 0.5);
  float level = uPool[id];
  vec3 d = aLamp.xyz - at.xyz;
  float l = length(d);
  float edge = clamp(1.0 - pow(l / aTint.w, 4.0), 0.0, 1.0);
  vec4 mv = viewMatrix * at;
  vLight = aTint.rgb * level * edge * edge * max(0.0, d.y / l) / max(l * l, 0.2) * 0.24 * mix(mix(0.12, 1.0, uFresh), 1.0, aTar);
  vHigh = at.y + 100.0;
#ifndef MAPPED
  // near you the map lays them instead
  vec2 sAt = abs(at.xz - uPoolsO.xy) / uPoolsO.z;
  vLight *= exp(uHaze * mv.z) * smoothstep(0.42, 0.48, max(sAt.x, sAt.y));
#endif
  gl_Position = level > 0.003 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}`;
// what the map of the pools adds to a surface near the ground, by how much of it that surface takes
export const POOLED = (take = '1.0') => /* glsl */ `
{
  vec2 sAt = (vFogW.xz - uPoolsO.xy) / uPoolsO.z;
  float sIn = smoothstep(0.48, 0.42, max(abs(sAt.x), abs(sAt.y)));
  if (sIn > 0.0) {
    vec4 sPool = texture2D(uPools, vec2(0.5 + sAt.x, 0.5 - sAt.y));
    float sOver = vFogW.y + 100.0 - sPool.a;
    gl_FragColor.rgb += linearToOutputTexel(vec4(sPool.rgb * ${take} * sIn * exp(-uHazeD * distance(vFogW, cameraPosition)), 1.0)).rgb;
  }
}`;
const POOL_FRAG = /* glsl */ `
uniform float uNight;
varying vec3 vLight;
varying float vHigh;
void main() {
  gl_FragColor = vec4(vLight * uNight, 1.0);
#ifdef MAPPED
  gl_FragColor.a = vHigh;
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const HALO_VERT = /* glsl */ `
attribute vec3 aAt;
attribute vec3 aTint;
attribute vec2 aSize;
uniform float uLevel[COUNT];
uniform float uHaze;
uniform float uThick;
uniform float uNight;
varying vec2 vP;
varying vec3 vCol;
void main() {
  int id = int(aSize.y + 0.5);
  vP = position.xy * 2.0;
  vec4 mv = viewMatrix * vec4(aAt, 1.0);
  float far = -mv.z;
  float level = uLevel[id];
  vCol = aTint * level * (0.22 + 0.55 * uThick) * mix(0.3, 1.0, uNight) * exp(-uHaze * far * 0.8) * smoothstep(0.6, 2.5, far);
  mv.xyz += normalize(-mv.xyz) * 0.35;
  mv.xy += position.xy * aSize.x * (1.0 + 0.9 * uThick) * (1.0 + 0.012 * far);
  gl_Position = level > 0.01 && far > 0.3 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const HALO_FRAG = /* glsl */ `
varying vec2 vP;
varying vec3 vCol;
void main() {
  float d = length(vP);
  float a = pow(max(0.0, 1.0 - d), 2.4) + 0.5 * exp(-d * d * 60.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(vCol * a, 1.0);
}`;
const SHAFT_VERT = /* glsl */ `
attribute vec3 aTint;
attribute float aId;
uniform float uLevel[COUNT];
uniform float uHaze;
uniform float uThick;
uniform float uNight;
varying float vT;
varying vec3 vCol;
varying vec3 vN;
varying vec3 vE;
void main() {
  mat3 m = mat3(instanceMatrix);
  vec4 at = instanceMatrix * vec4(position, 1.0);
  vT = -position.z;
  vN = m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])));
  vE = cameraPosition - at.xyz;
  vec4 mv = viewMatrix * at;
  float level = uLevel[int(aId + 0.5)];
  vCol = aTint * level * (0.015 + 0.2 * uThick) * uNight * exp(uHaze * mv.z);
  gl_Position = level * uNight > 0.01 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const SHAFT_FRAG = /* glsl */ `
varying float vT;
varying vec3 vCol;
varying vec3 vN;
varying vec3 vE;
void main() {
  float face = abs(dot(normalize(vN), normalize(vE)));
  float a = pow(face, 1.7) * pow(1.0 - vT, 1.6) * smoothstep(0.0, 0.03, vT) * smoothstep(0.5, 3.0, length(vE));
  gl_FragColor = vec4(vCol * a, 1.0);
}`;

// lamps: { at, tint, power, reach, halo metres wide, cone { dir, long, wide }, level now, share a real light already gives }
export function createGlow(THREE, { lamps, ground, keep, fogU = null, tar = null, shade = null }) {
  const colour = new THREE.Color();
  const group = new THREE.Group();
  const n = Math.max(1, lamps.length);
  // the map may be laid in uniforms that others already hold
  const map = shade?.uPools ? { uPools: shade.uPools, uPoolsO: shade.uPoolsO } : { uPools: { value: null }, uPoolsO: { value: new THREE.Vector3(0, 0, 1e-3) } };
  const u = { uPoolsO: map.uPoolsO, uPool: { value: new Float32Array(n) }, uLevel: { value: new Float32Array(n) }, uHaze: fogU?.uHazeD ?? { value: 0 }, uFresh: { value: 1 }, uNight: { value: 1 }, uThick: { value: 0.3 } };
  const material = (vertexShader, fragmentShader, more = {}) =>
    keep(new THREE.ShaderMaterial({ uniforms: u, defines: { COUNT: n }, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...more }));
  const add = (geometry, mat) => {
    const m = new THREE.Mesh(keep(geometry), mat);
    m.frustumCulled = false;
    m.renderOrder = 3;
    group.add(m);
    return m;
  };
  const above = new THREE.Scene();
  const target = keep(new THREE.WebGLRenderTarget(MAP, MAP, { type: THREE.HalfFloatType, depthBuffer: false }));
  const eye = new THREE.OrthographicCamera(-WIDE / 2, WIDE / 2, WIDE / 2, -WIDE / 2, 1, 3000);
  eye.rotation.x = -Math.PI / 2;
  map.uPools.value = target.texture;
  // the pools: a disc of rings laid on the ground under each lamp
  const [pos, lampA, tintA, tarA] = [[], [], [], []];
  // their triangles by the part of the valley they lie in, so that only those in view are drawn
  const areas = new Map();
  lamps.forEach((l, id) => {
    const high = l.at.y - ground(l.at.x, l.at.z);
    if (high < 0.15 || high > 9 || !l.power) return;
    const wide = Math.min(l.reach * 0.85, 4 + 2.4 * high);
    const base = pos.length / 3;
    const area = `${Math.floor(l.at.x / AREA)},${Math.floor(l.at.z / AREA)}`;
    const index = areas.get(area) ?? areas.set(area, []).get(area);
    for (let j = 0; j <= RINGS; j++)
      for (let i = 0; i < SPOKES; i++) {
        const q = wide * (j / RINGS) ** 1.4;
        const a = ((i + 0.5 * (j % 2)) / SPOKES) * Math.PI * 2;
        const [x, z] = [l.at.x + q * Math.cos(a), l.at.z + q * Math.sin(a)];
        pos.push(x, ground(x, z) + 0.03, z);
        lampA.push(l.at.x, l.at.y, l.at.z, id);
        tintA.push(l.tint.r * l.power, l.tint.g * l.power, l.tint.b * l.power, wide);
        tarA.push(tar ? 1 - tar(x, z) : 1);
        if (!j) continue;
        const [p, r] = [base + (j - 1) * SPOKES, base + j * SPOKES];
        const k = (i + 1) % SPOKES;
        index.push(p + i, r + k, r + i, p + i, p + k, r + k);
      }
  });
  if (areas.size) {
    const shared = { position: [pos, 3], aLamp: [lampA, 4], aTint: [tintA, 4], aTar: [tarA, 1] };
    for (const k of Object.keys(shared)) shared[k] = new THREE.Float32BufferAttribute(...shared[k]);
    const lit = material(POOL_VERT, POOL_FRAG, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
    // the same pools from straight above, for the snow that lies over the ground
    const mapped = keep(new THREE.ShaderMaterial({ uniforms: u, defines: { COUNT: n, MAPPED: '' }, vertexShader: POOL_VERT, fragmentShader: POOL_FRAG, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation }));
    for (const index of areas.values()) {
      const g = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(shared)) g.setAttribute(k, a);
      g.setIndex(index);
      const box = new THREE.Box3();
      const p = new THREE.Vector3();
      for (const i of index) box.expandByPoint(p.fromBufferAttribute(shared.position, i));
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      add(g, lit).frustumCulled = true;
      above.add(new THREE.Mesh(g, mapped));
    }
  }
  // the halos: a soft disc turned to the eye round each lamp's glass
  const halos = lamps.map((l, id) => [l, id]).filter(([l]) => l.halo > 0);
  if (halos.length) {
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(halos.flatMap(([l]) => (l.glass ?? l.at).toArray())), 3));
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(halos.flatMap(([l]) => l.tint.clone().convertLinearToSRGB().toArray())), 3));
    g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(halos.flatMap(([l, id]) => [l.halo, id])), 2));
    g.instanceCount = halos.length;
    add(g, material(HALO_VERT, HALO_FRAG));
  }
  let turn = null;
  // the shafts: a cone from the glass along its beam
  const cones = lamps.map((l, id) => [l, id]).filter(([l]) => l.cone);
  if (cones.length) {
    const g = keep(new THREE.CylinderGeometry(0.06, 1, 1, 24, 1, true).translate(0, -0.5, 0).rotateX(Math.PI / 2));
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(cones.flatMap(([l]) => l.tint.clone().convertLinearToSRGB().toArray())), 3));
    g.setAttribute('aId', new THREE.InstancedBufferAttribute(new Float32Array(cones.map(([, id]) => id)), 1));
    const mesh = new THREE.InstancedMesh(g, material(SHAFT_VERT, SHAFT_FRAG, { side: THREE.DoubleSide }), cones.length);
    const [m, q, ahead] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 0, -1)];
    const size = new THREE.Vector3();
    const lay = (l, i) => mesh.setMatrixAt(i, m.compose(l.glass ?? l.at, q.setFromUnitVectors(ahead, l.cone.dir), size.set(l.cone.wide, l.cone.wide, l.cone.long)));
    cones.forEach(([l], i) => lay(l, i));
    turn = () => cones.forEach(([l], i) => l.sweep && (lay(l, i), (mesh.instanceMatrix.needsUpdate = true)));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    group.add(mesh);
  }
  return {
    group,
    map,
    target,
    // maps the pools round pos
    draw(renderer, pos) {
      const [x, z] = [Math.round(pos[0] / 4) * 4, Math.round(pos[2] / 4) * 4];
      eye.position.set(x, 2000, z);
      map.uPoolsO.value.set(x, z, WIDE);
      const [was, clear] = [renderer.getRenderTarget(), renderer.getClearAlpha()];
      renderer.getClearColor(colour);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(above, eye);
      renderer.setRenderTarget(was);
      renderer.setClearColor(colour, clear);
    },
    // takes the lamps' levels; night 0..1, how thick the air is 0..1, and how much fresh snow lies
    update(night = 1, thick = 0.3, fresh = 1) {
      turn?.();
      lamps.forEach((l, i) => {
        u.uLevel.value[i] = l.level;
        u.uPool.value[i] = l.level * (1 - l.share);
      });
      u.uNight.value = night;
      u.uThick.value = thick;
      u.uFresh.value = fresh;
    },
    dispose() {
      group.traverse((m) => m.isInstancedMesh && m.dispose());
    },
  };
}
