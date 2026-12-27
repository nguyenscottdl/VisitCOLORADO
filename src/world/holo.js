// The valley as a hologram: a net of white wire over its relief, with its roads, lake, places, fires and you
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
uniform vec4 uSpan;
varying vec3 vAt;
varying float vFar;
void main() {
  // brighter up the slopes and at every step of height, dying away at the edges; the span is how far out x and z go, how high it is, and a step
  float up = clamp(vAt.y / uSpan.z, 0.0, 1.0);
  float line = smoothstep(0.42, 0.5, abs(fract(vAt.y / uSpan.w) - 0.5));
  float edge = smoothstep(1.0, 0.8, max(abs(vAt.x) / uSpan.x, abs(vAt.z) / uSpan.y));
  // a ring sweeps out from where you stand
  float ring = mod(uTime * 0.16, 1.4) * uReach;
  float d = distance(vAt.xz, uYou);
  float sweep = exp(-pow((d - ring) / 26.0, 2.0)) + 0.5 * exp(-(ring - d) / 150.0) * step(d, ring);
  float a = (0.16 + 0.5 * up + 0.35 * line + 0.9 * sweep) * edge * uGain * mix(1.0, 0.45, smoothstep(700.0, 1900.0, vFar));
  gl_FragColor = vec4(mix(vec3(0.46, 0.53, 0.58), vec3(0.93, 0.97, 1.0), clamp(up + sweep * 0.6, 0.0, 1.0)) * a, 1.0);
}`;

// what a hologram is drawn with: its net, its wires, you on it, and the eye that goes round it, over the whole canvas; tall is where you stand on the net, given metres from its middle
export function holoOf(THREE, renderer, net, { span, tall }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x030405);
  const camera = new THREE.PerspectiveCamera(38, 1, 5, 6000);
  const bin = [];
  const keep = (x) => (bin.push(x), x);
  keep(net.fill);
  keep(net.wire);
  const U = { uYou: { value: new THREE.Vector2() }, uTime: { value: 0 }, uGain: { value: 1 }, uReach: { value: 900 }, uSpan: { value: new THREE.Vector4(...span) } };
  scene.add(new THREE.Mesh(net.fill, keep(new THREE.MeshBasicMaterial({ color: 0x06080a, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }))));
  scene.add(new THREE.LineSegments(net.wire, keep(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: U }))));
  const wire = (hex, o = {}) => keep(new THREE.LineBasicMaterial({ color: hex, toneMapped: false, ...o }));
  const [bright, mid, warm] = [wire(0xf2f8fc), wire(0xa4b2bc), wire(0xff6a3a)];
  const pairs = (list, mat) => {
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3));
    const l = new THREE.LineSegments(g, mat);
    scene.add(l);
    return l;
  };
  const chain = (pts) => pts.slice(1).flatMap((p, i) => [pts[i], p]);
  const gem = keep(new THREE.EdgesGeometry(keep(new THREE.OctahedronGeometry(9))));
  const mark = (mat, size) => {
    const m = new THREE.LineSegments(gem, mat);
    m.scale.setScalar(size);
    m.visible = false;
    scene.add(m);
    return m;
  };
  // the crystals that turn over the places
  const gems = [];
  const crystal = (at) => {
    const m = mark(bright, 1);
    m.visible = true;
    m.position.set(...at);
    gems.push(m);
  };
  // you: a dart lying the way you face, under a tall thin beam
  const you = pairs([[-9, 0, 9], [0, 0, -15], [0, 0, -15], [9, 0, 9], [9, 0, 9], [0, 0, 4], [0, 0, 4], [-9, 0, 9], [0, 0, 0], [0, 190, 0]], wire(0xffffff));
  const v = new THREE.Vector3();
  return {
    pairs, chain, mark, crystal, bright, mid, warm,
    // me: { x, z, yaw } from its middle; names: [{ id, at, hidden }]; returns where each stands, as parts of the view, or null behind you
    draw(names, { t = 0, turn = 0, tilt = 0.62, far = 1, still = false, aspect = 1, me }) {
      U.uYou.value.set(me.x, me.z);
      U.uTime.value = still ? 3.1 : t / 1000;
      you.position.set(me.x, (me.y ?? tall(me.x, me.z)) + 9, me.z);
      you.rotation.y = me.yaw;
      gems.forEach((m, i) => (m.rotation.y = still ? 0.4 : t / 1400 + i));
      camera.aspect = aspect;
      const d = 1320 * far * Math.max(1, 1.25 / aspect);
      camera.position.set(d * Math.sin(turn) * Math.cos(tilt), 40 + d * Math.sin(tilt), d * Math.cos(turn) * Math.cos(tilt));
      camera.lookAt(0, 40, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return [...names, { id: 'you', at: you.position.clone().setY(you.position.y + 191) }].map(({ id, at, hidden }) => {
        v.copy(at).project(camera);
        return { id, at: hidden || v.z > 1 ? null : [0.5 + v.x / 2, 0.5 - v.y / 2] };
      });
    },
    dispose() {
      for (const x of bin) x.dispose();
    },
  };
}

// the hologram of the valley
export function createHolo(THREE, renderer, land) {
  const y = (x, z) => land.height(x, z) * STEEP;
  const h = holoOf(THREE, renderer, valleyNet(THREE, land), { span: [640, 600, 330, 67.5], tall: (x, z) => y(x + CX, z + CZ) });
  const { pairs, chain, mark, crystal, bright, mid, warm } = h;
  const over = (x, z, up = 2.5) => [x - CX, y(x, z) + up, z - CZ];
  const circle = (x, z, r, n = 48) => Array.from({ length: n + 1 }, (_, i) => over(x + r * Math.cos((i / n) * 2 * Math.PI), z + r * Math.sin((i / n) * 2 * Math.PI)));
  for (const way of land.roads ?? []) pairs(chain(way.points.flatMap(([x, z], i, all) => {
    const [nx, nz] = all[i + 1] ?? [x, z];
    return [0, 0.5].map((t) => over(x + (nx - x) * t, z + (nz - z) * t, 3.5));
  })), bright);
  if (land.lake) for (const k of [1, 0.72, 0.44, 0.16]) pairs(chain(circle(land.lake.x, land.lake.z, land.lake.r * k)), k === 1 ? bright : mid);
  // every place: its ground ringed, a post, and a small turning crystal on top
  const names = SITES.map((s) => {
    pairs([...chain(circle(s.x, s.z, s.r)), over(s.x, s.z, 0), over(s.x, s.z, POST)], mid);
    crystal(over(s.x, s.z, POST + 9));
    return { id: s.id, at: new THREE.Vector3(...over(s.x, s.z, POST + 26)) };
  });
  const craft = { id: 'pod', at: new THREE.Vector3() };
  names.push(craft);
  const pod = mark(bright, 0.7);
  const embers = Array.from({ length: 12 }, () => mark(warm, 0.55));
  return {
    // t in ms; turn, tilt and far steer the eye; you { pos, yaw }; fires and pod are { x, z }; returns where each name stands, as parts of the view, or null behind you
    render({ you: me, fires = [], pod: down = null, ...o }) {
      const { t = 0, still = false } = o;
      const [mx, mz] = [me.pos[0], me.pos[2]];
      pod.visible = Boolean(down);
      craft.hidden = !down || Math.hypot(down.x - mx, down.z - mz) < 40;
      if (down) (pod.position.set(...over(down.x, down.z, 12)), craft.at.set(...over(down.x, down.z, 30)));
      embers.forEach((m, i) => {
        m.visible = Boolean(fires[i]);
        if (fires[i]) (m.position.set(...over(fires[i].x, fires[i].z, 9)), (m.scale.y = still ? 0.6 : 0.6 + 0.2 * Math.sin(t / 90 + i * 2)));
      });
      return h.draw(names, { ...o, me: { x: mx - CX, z: mz - CZ, yaw: me.yaw } });
    },
    dispose: h.dispose,
  };
}
