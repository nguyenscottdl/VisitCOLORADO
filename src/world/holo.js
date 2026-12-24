// The valley as a hologram: a net of gold wire over its relief, with its roads, lake, places, fires and you
import { SITES } from './sites.js';

// the ground it shows, in world metres
export const SPREAD = { x0: -640, x1: 640, z0: -790, z1: 410 };
const [CX, CZ] = [(SPREAD.x0 + SPREAD.x1) / 2, (SPREAD.z0 + SPREAD.z1) / 2];
const STEEP = 1.35;
const POST = 95;

// the net over a land, about step metres a mesh: its points in metres from the middle, with one index to fill it and one to draw its wires
export function valleyNet(THREE, land, step = 11) {
  const nx = Math.round((SPREAD.x1 - SPREAD.x0) / step);
  const nz = Math.round((SPREAD.z1 - SPREAD.z0) / step);
  const at = new Float32Array((nx + 1) * (nz + 1) * 3);
  let low = Infinity;
  for (let j = 0, k = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++, k += 3) {
      const [x, z] = [SPREAD.x0 + (i / nx) * (SPREAD.x1 - SPREAD.x0), SPREAD.z0 + (j / nz) * (SPREAD.z1 - SPREAD.z0)];
      const y = land.height(x, z) * STEEP;
      at.set([x - CX, y, z - CZ], k);
      low = Math.min(low, y);
    }
  const [fill, wire] = [[], []];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const a = j * (nx + 1) + i;
      if (i < nx) wire.push(a, a + 1);
      if (j < nz) wire.push(a, a + nx + 1);
      if (i < nx && j < nz) fill.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
    }
  const made = (index) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    g.setIndex(index);
    return g;
  };
  return { fill: made(fill), wire: made(wire), low };
}

const VERT = /* glsl */ `
varying vec3 vAt;
varying float vFar;
void main() {
  vAt = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFar = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform vec2 uYou;
uniform float uTime;
uniform float uGain;
uniform float uReach;
varying vec3 vAt;
varying float vFar;
void main() {
  // brighter up the slopes and at every 50 m of height, dying away at the edges
  float up = clamp(vAt.y / 330.0, 0.0, 1.0);
  float line = smoothstep(0.42, 0.5, abs(fract(vAt.y / 67.5) - 0.5));
  float edge = smoothstep(1.0, 0.8, max(abs(vAt.x) / 640.0, abs(vAt.z) / 600.0));
  // a ring sweeps out from where you stand
  float ring = mod(uTime * 0.16, 1.4) * uReach;
  float d = distance(vAt.xz, uYou);
  float sweep = exp(-pow((d - ring) / 26.0, 2.0)) + 0.5 * exp(-(ring - d) / 150.0) * step(d, ring);
  float a = (0.16 + 0.5 * up + 0.35 * line + 0.9 * sweep) * edge * uGain * mix(1.0, 0.45, smoothstep(700.0, 1900.0, vFar));
  gl_FragColor = vec4(mix(vec3(0.95, 0.52, 0.09), vec3(1.0, 0.86, 0.45), clamp(up + sweep * 0.6, 0.0, 1.0)) * a, 1.0);
}`;

// draws the hologram with a view's renderer over the whole canvas
export function createHolo(THREE, renderer, land) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050301);
  const camera = new THREE.PerspectiveCamera(38, 1, 5, 6000);
  const bin = [];
  const keep = (x) => (bin.push(x), x);
  const net = valleyNet(THREE, land);
  keep(net.fill);
  keep(net.wire);
  const U = { uYou: { value: new THREE.Vector2() }, uTime: { value: 0 }, uGain: { value: 1 }, uReach: { value: 900 } };
  scene.add(new THREE.Mesh(net.fill, keep(new THREE.MeshBasicMaterial({ color: 0x090501, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }))));
  scene.add(new THREE.LineSegments(net.wire, keep(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: U }))));
  const y = (x, z) => land.height(x, z) * STEEP;
  const gold = (hex, o = {}) => keep(new THREE.LineBasicMaterial({ color: hex, toneMapped: false, ...o }));
  const [bright, mid, warm] = [gold(0xffe2a0), gold(0xffae2e), gold(0xff5a1f)];
  const pairs = (list, mat) => {
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3));
    const l = new THREE.LineSegments(g, mat);
    scene.add(l);
    return l;
  };
  const chain = (pts) => pts.slice(1).flatMap((p, i) => [pts[i], p]);
  const over = (x, z, up = 2.5) => [x - CX, y(x, z) + up, z - CZ];
  const circle = (x, z, r, n = 48) => Array.from({ length: n + 1 }, (_, i) => over(x + r * Math.cos((i / n) * 2 * Math.PI), z + r * Math.sin((i / n) * 2 * Math.PI)));
  for (const way of land.roads ?? []) pairs(chain(way.points.flatMap(([x, z], i, all) => {
    const [nx, nz] = all[i + 1] ?? [x, z];
    return [0, 0.5].map((t) => over(x + (nx - x) * t, z + (nz - z) * t, 3.5));
  })), bright);
  if (land.lake) for (const k of [1, 0.72, 0.44, 0.16]) pairs(chain(circle(land.lake.x, land.lake.z, land.lake.r * k)), k === 1 ? bright : mid);
  // every place: its ground ringed, a post, and a small turning crystal on top
  const gem = keep(new THREE.EdgesGeometry(keep(new THREE.OctahedronGeometry(9))));
  const names = [];
  const gems = SITES.map((s) => {
    pairs([...chain(circle(s.x, s.z, s.r)), over(s.x, s.z, 0), over(s.x, s.z, POST)], mid);
    const m = new THREE.LineSegments(gem, bright);
    m.position.set(...over(s.x, s.z, POST + 9));
    scene.add(m);
    names.push({ id: s.id, at: new THREE.Vector3(...over(s.x, s.z, POST + 26)) });
    return m;
  });
  const mark = (mat, size) => {
    const m = new THREE.LineSegments(gem, mat);
    m.scale.setScalar(size);
    m.visible = false;
    scene.add(m);
    return m;
  };
  // you: a dart lying the way you face, under a tall thin beam
  const you = pairs([[-9, 0, 9], [0, 0, -15], [0, 0, -15], [9, 0, 9], [9, 0, 9], [0, 0, 4], [0, 0, 4], [-9, 0, 9], [0, 0, 0], [0, 190, 0]], gold(0xffffff));
  const pod = mark(bright, 0.7);
  const embers = Array.from({ length: 12 }, () => mark(warm, 0.55));
  const v = new THREE.Vector3();
  names.push({ id: 'you', at: new THREE.Vector3() }, { id: 'pod', at: new THREE.Vector3() });
  return {
    // t in ms; turn, tilt and far steer the eye; you { pos, yaw }; fires and pod are { x, z }; returns where each name stands, as parts of the view, or null behind you
    render({ t = 0, turn = 0, tilt = 0.62, far = 1, you: me, fires = [], pod: craft = null, still = false, aspect = 1 }) {
      const [mx, mz] = [me.pos[0], me.pos[2]];
      U.uYou.value.set(mx - CX, mz - CZ);
      U.uTime.value = still ? 3.1 : t / 1000;
      you.position.set(...over(mx, mz, 9));
      you.rotation.y = me.yaw;
      names.at(-2).at.set(...over(mx, mz, 200));
      gems.forEach((m, i) => (m.rotation.y = still ? 0.4 : t / 1400 + i));
      pod.visible = Boolean(craft);
      names.at(-1).hidden = !craft || Math.hypot(craft.x - mx, craft.z - mz) < 40;
      if (craft) (pod.position.set(...over(craft.x, craft.z, 12)), names.at(-1).at.set(...over(craft.x, craft.z, 30)));
      embers.forEach((m, i) => {
        m.visible = Boolean(fires[i]);
        if (fires[i]) (m.position.set(...over(fires[i].x, fires[i].z, 9)), (m.scale.y = still ? 0.6 : 0.6 + 0.2 * Math.sin(t / 90 + i * 2)));
      });
      camera.aspect = aspect;
      const d = 1320 * far * Math.max(1, 1.25 / aspect);
      camera.position.set(d * Math.sin(turn) * Math.cos(tilt), 40 + d * Math.sin(tilt), d * Math.cos(turn) * Math.cos(tilt));
      camera.lookAt(0, 40, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return names.map(({ id, at, hidden }) => {
        v.copy(at).project(camera);
        return { id, at: hidden || v.z > 1 ? null : [0.5 + v.x / 2, 0.5 - v.y / 2] };
      });
    },
    dispose() {
      for (const x of bin) x.dispose();
    },
  };
}
