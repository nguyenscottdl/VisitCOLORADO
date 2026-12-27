// The rooms behind the doors as you see them from inside: one room at a time in a scene of its own, lit by its fire, its lamps and candles, and by the sun through its windows

import { createStuff } from './stuff.js';
import { createFires } from './fires.js';
import { createPiles } from './pile.js';
import { DOORS, INSIDES, levelsOf, partOf } from './rooms.js';
import { opening } from './homeshell.js';
import { createLeaves, createStacks, logsOf } from './joinery.js';
import { createHands } from './hands.js';
import { FLAME_VERT, FLAME_FRAG } from './below.js';
import { power, stirred } from './power.js';

// how many lamps burn at once, the first of them casting shadows, and one more for what you hold
const LAMPS = 8;
const CAST = 3;
// how many ways out of its room each may shine through, and how long one takes to come up, in seconds
const WAYS = 4;
const RISE = 0.3;
// how long a stove's doors take to swing, in seconds
const SWING = 0.6;
const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// sunlight standing in the air behind a window: how much of it the eye's ray passes through, worked out in the shaft's own box
const SHAFT_VERT = /* glsl */ `
varying vec3 vW;
void main() {
  vW = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;
const SHAFT_FRAG = /* glsl */ `
uniform mat4 uTo;
uniform vec3 uCol;
uniform vec3 uHalf;
uniform vec3 uAt;
uniform float uTime;
uniform sampler2D uBrush;
varying vec3 vW;
void main() {
  vec3 way = normalize(vW - cameraPosition);
  vec3 o = (uTo * vec4(cameraPosition, 1.0)).xyz;
  vec3 d = (uTo * vec4(way, 0.0)).xyz;
  d += vec3(1e-5);
  vec3 a = -o / d;
  vec3 b = (1.0 - o) / d;
  vec3 lo = min(a, b);
  vec3 hi = max(a, b);
  float from = max(max(max(lo.x, lo.y), lo.z), 0.0);
  float to = min(min(hi.x, hi.y), hi.z);
  // the room's walls and floor end it
  vec3 w = way + vec3(1e-5);
  vec3 q = (sign(w) * uHalf - (cameraPosition - uAt)) / w;
  to = min(to, min(min(q.x, q.y), q.z));
  if (to <= from) discard;
  vec3 p = o + d * 0.5 * (from + to);
  vec3 at = cameraPosition + way * 0.5 * (from + to);
  float edge = smoothstep(0.0, 0.16, p.x) * smoothstep(1.0, 0.84, p.x) * smoothstep(0.0, 0.16, p.y) * smoothstep(1.0, 0.84, p.y);
  float dust = 0.55 + 0.9 * texture2D(uBrush, vec2(at.x + at.z, at.y) * 0.21 + vec2(uTime * 0.006, -uTime * 0.004), 2.0).g;
  float k = (1.0 - exp(-0.5 * (to - from))) * edge * dust * (1.0 - 0.72 * p.z);
  gl_FragColor = vec4(uCol * k, 1.0);
}`;

// made: the rooms' pieces by what is inside; air: { fogged(material, tag), brush, setPaint(on) } from the town
export function createIndoors(THREE, { made, air, land = null }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020203);
  const owned = [];
  const keep = (x) => (owned.push(x), x);
  // where each lamp is and the room it is kept to, from corner to corner; its ways out as [the wall's line, from, to, how high, below 0 for a wall along z], and the room behind each
  const many = (n, make) => ({ value: Array.from({ length: n }, make) });
  const boxes = {
    uLampP: many(LAMPS + 1, () => new THREE.Vector3()),
    uLampA: many(LAMPS + 1, () => new THREE.Vector3(-1e6, -1e6, -1e6)),
    uLampB: many(LAMPS + 1, () => new THREE.Vector3(1e6, 1e6, 1e6)),
    uWayA: many((LAMPS + 1) * WAYS, () => new THREE.Vector4()),
    uWayB: many((LAMPS + 1) * WAYS, () => new THREE.Vector4()),
  };
  const IN_LAMP = `
uniform vec3 uLampP[${LAMPS + 1}];
uniform vec3 uLampA[${LAMPS + 1}];
uniform vec3 uLampB[${LAMPS + 1}];
uniform vec4 uWayA[${(LAMPS + 1) * WAYS}];
uniform vec4 uWayB[${(LAMPS + 1) * WAYS}];
float inLamp(vec3 p, int i) {
  vec3 q = step(uLampA[i], p) * step(p, uLampB[i]);
  if (q.x * q.y * q.z > 0.5) return 1.0;
  if (q.y < 0.5) return 0.0;
  vec3 l = uLampP[i];
  float lit = 0.0;
  for (int j = 0; j < ${WAYS}; j++) {
    vec4 d = uWayA[i * ${WAYS} + j];
    vec4 r = uWayB[i * ${WAYS} + j];
    vec2 n = step(r.xy, p.xz) * step(p.xz, r.zw);
    if (d.w == 0.0 || n.x * n.y < 0.5) continue;
    bool along = d.w > 0.0;
    vec3 way = p - l;
    vec3 h = l + way * (along ? (d.x - l.z) / way.z : (d.x - l.x) / way.x);
    float u = along ? h.x : h.z;
    lit = max(lit, smoothstep(d.y - 0.03, d.y + 0.05, u) * smoothstep(d.z + 0.03, d.z - 0.05, u) * smoothstep(abs(d.w) + 0.03, abs(d.w) - 0.05, h.y));
  }
  return lit;
}`;
  const fogged = (m, tag) => {
    const out = air.fogged(m, tag);
    const before = out.onBeforeCompile;
    const key = out.customProgramCacheKey;
    const at = 'getPointLightInfo( pointLight, geometryPosition, directLight );';
    out.onBeforeCompile = (s, r) => {
      before?.call(out, s, r);
      if (!s.fragmentShader.includes(at)) return;
      Object.assign(s.uniforms, boxes);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${IN_LAMP}`).replace(at, `${at}\n    directLight.color *= inLamp( vFogW, UNROLLED_LOOP_INDEX );`);
    };
    out.customProgramCacheKey = () => `${key ? key.call(out) : ''}:lamps`;
    return out;
  };
  const stuff = createStuff(THREE, { fogged, keep, flick: { value: 1 }, insideGlow: (m) => m, dry: true });
  const { glows, GLOW } = stuff;
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.autoUpdate = false;
  scene.add(sun, sun.target);
  const lights = Array.from({ length: LAMPS + 1 }, (_, i) => {
    const l = new THREE.PointLight(0xffffff, 0, 8, 2);
    if (i < CAST) {
      l.castShadow = true;
      l.shadow.mapSize.set(512, 512);
      l.shadow.camera.near = 0.06;
      l.shadow.bias = -0.004;
      l.shadow.normalBias = 0.03;
      l.shadow.radius = 2.5;
      l.shadow.autoUpdate = false;
    }
    scene.add(l);
    return l;
  });
  const held = lights[LAMPS];

  // every door's fires and firewood, where its room stands
  const place = new THREE.Vector3();
  const spots = (inside, name) => made[inside].marks.filter((m) => m.name === name).map((m) => ({ ...m, p: place.setFromMatrixPosition(new THREE.Matrix4().fromArray(m.at)).toArray() }));
  const fires = DOORS.flatMap((q) => spots(q.inside, 'fire').map((m) => ({ door: q, at: new THREE.Vector3(q.x + m.p[0], m.p[1], q.z + m.p[2]), size: m.size, bed: m.bed, ring: m.ring, wall: m.wall, wide: m.wide, high: m.high, flued: Boolean(m.high), level: 0, full: 0, smoke: 0, lean: 0, old: true, decor: true, shut: false, gate: 1, stove: spots(q.inside, 'flap').some((u) => Math.hypot(u.p[0] - m.p[0], u.p[2] - m.p[2]) < 0.6) })));
  const wood = DOORS.flatMap((q) => spots(q.inside, 'wood').map((m, j) => ({ x: q.x + m.p[0], z: q.z + m.p[2], yaw: Math.atan2(-m.at[2], m.at[0]), logs: m.n ? logsOf(m.n, m.rows).length : 24, door: q, j })));
  // the logs left of each, and the lights that burn behind each door
  const left = wood.map((w) => w.logs);
  const lampsOf = (inside) => [...spots(inside, 'light'), ...spots(inside, 'lamp')];
  // the rooms of a house left dark: where nobody is
  const DARK = new Set(['toilet', 'bath', 'wash room', 'study', 'bedroom', 'back room', 'stock room', 'store room', 'records', 'guest room', 'washroom', 'dispensary', 'equipment']);
  const burning = new Map(DOORS.map((q) => [q, new Set(q.lit === 'home' ? lampsOf(q.inside).filter((m) => m.lamp && !DARK.has(m.zone) && !['candle'].includes(m.what)).map((m) => m.lamp) : q.lit ? lampsOf(q.inside).filter((m) => m.lamp).slice(0, q.lit === true ? 9 : q.lit).map((m) => m.lamp) : [])]));
  // what heats by a wire is left on
  for (const [q, on] of burning) for (const m of lampsOf(q.inside)) if (m.hot) on.add(m.lamp);

  const fogU = { uBrush: air.brush, uHazeD: { value: 0 }, uFogCol: { value: new THREE.Color(0x101010) } };
  const blaze = createFires(THREE, { fires, smokes: DOORS.flatMap((q) => spots(q.inside, 'steam').flatMap((m) => [-0.32, 0, 0.3].map((k, i) => ({ at: new THREE.Vector3(q.x + m.p[0] + k * m.w, m.p[1], q.z + m.p[2] + 0.2 * (i % 2 ? -1 : 1) * m.d), k: 0.3, dark: -0.9 })))), keep, fogU });
  const piles = createPiles(THREE, { fires, keep, fogged: air.fogged, fogU, ember: GLOW.ember });
  scene.add(blaze.group, piles.group);

  const U = { uTime: { value: 0 } };
  const quad = keep(new THREE.PlaneGeometry(1, 1));
  const box = keep(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5));
  // the same turned inside out, for one who stands in it
  const around = keep(box.clone());
  around.setIndex([...box.index.array].reverse());
  // each kind of room, raised as it is first gone into
  const raised = new Map();
  function raise(inside) {
    if (raised.has(inside)) return raised.get(inside);
    const R = INSIDES[inside];
    const circuit = { glass: new Map() };
    const { main, fine } = stuff.make(made[inside], circuit);
    const group = new THREE.Group();
    group.add(main, fine);
    fine.traverse((m) => (m.receiveShadow = true));
    // its door, the two doors of its stove, and its stacks of wood
    const hung = [...spots(inside, 'door'), ...spots(inside, 'flap')].map((m) => ({ ...m, kind: m.leaf, matrix: new THREE.Matrix4().fromArray(m.at) }));
    const leaves = createLeaves(THREE, { stuff, doors: hung });
    const stacks = createStacks(THREE, { stuff, stacks: spots(inside, 'wood').filter((m) => m.n).map((m) => ({ matrix: new THREE.Matrix4().fromArray(m.at), n: m.n, rows: m.rows })) });
    group.add(leaves.group, stacks.group);
    owned.push(leaves, stacks);
    // its candles' flames
    const flamed = spots(inside, 'wick');
    let flames = null;
    const wicks = flamed.map((m) => [...m.p, m.size]);
    if (wicks.length) {
      const g = keep(new THREE.InstancedBufferGeometry());
      g.index = quad.index;
      for (const [k, a] of Object.entries(quad.attributes)) g.setAttribute(k, a);
      g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(wicks.flat()), 4));
      g.instanceCount = wicks.length;
      flames = new THREE.Mesh(g, keep(new THREE.ShaderMaterial({ uniforms: U, vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
      flames.frustumCulled = false;
      flames.renderOrder = 3;
      group.add(flames);
    }
    // its clocks' hands
    const faces = spots(inside, 'clock').map((m) => ({ r: m.r, matrix: new THREE.Matrix4().fromArray(m.at) }));
    const hands = faces.length ? createHands(THREE, { faces, material: stuff.mats.void, keep }) : null;
    if (hands) group.add(hands.mesh);
    // its lamps, the steadiest and strongest first; the fire's light comes and goes with the fire
    const lamps = lampsOf(inside).map((m) => ({ lamp: m.lamp ?? 0, zone: m.zone ?? null, floor: m.floor ?? 0, p: m.p, tint: new THREE.Color(GLOW[m.colour] ?? 0xffffff), power: m.power ?? 8, reach: m.reach ?? 9, fire: Boolean(m.fire), wired: Boolean(m.zone) || Boolean(m.hot) || ['tube', 'sodium', 'screen', 'telly', 'dial', 'red'].includes(m.colour), flame: m.colour === 'candle' }));
    lamps.sort((a, b) => (b.fire ? 1e3 : 0) + b.power - (a.fire ? 1e3 : 0) - a.power);
    // the rooms of a house: where each lies, how big it is and how much glass it has
    const zones = R.kind !== 'house' ? null : levelsOf(R).flatMap((L, k) => L.rooms.map(([name, x0, z0, x1, z1]) => {
      const glass = L.windows.reduce((n, [wall, u, , w, h]) => n + ((wall === 'front' ? z1 > R.d / 2 - 0.02 : wall === 'back' ? z0 < 0.02 - R.d / 2 : wall === 'left' ? x0 < 0.02 - R.w / 2 : x1 > R.w / 2 - 0.02) && (wall === 'front' || wall === 'back' ? u > x0 && u < x1 : u > z0 && u < z1) ? w * h : 0), 0);
      const out = L.ways.flatMap((way) => [true, false].flatMap((along) => {
        const c = along ? way[1] : way[0];
        const [u, wide, high] = opening(way, along);
        const [lo, hi, from, to] = along ? [z0, z1, x0, x1] : [x0, x1, z0, z1];
        if ((Math.abs(c - lo) > 0.02 && Math.abs(c - hi) > 0.02) || u < from || u > to) return [];
        const s = Math.abs(c - lo) < 0.02 ? -0.2 : 0.2;
        const next = L.rooms.find(([, a, b, p, q]) => (along ? u > a && u < p && c + s > b && c + s < q : u > b && u < q && c + s > a && c + s < p));
        return next ? [{ way: [c, u - wide / 2, u + wide / 2, (along ? 1 : -1) * (L.y + high)], room: next.slice(1, 5) }] : [];
      })).slice(0, WAYS);
      return { name, out, floor: k, a: [x0, L.y - 0.2, z0], b: [x1, L.y + (k || !R.up ? R.h + 0.3 : 2.75), z1], area: (x1 - x0) * (z1 - z0), glass };
    }));
    // a lamp that stands in a room and is not of the house belongs to where it stands
    if (zones) for (const m of lamps) { const z = zones.find((q) => m.p[0] >= q.a[0] && m.p[0] <= q.b[0] && m.p[2] >= q.a[2] && m.p[2] <= q.b[2] && m.p[1] >= q.a[1] && m.p[1] <= q.b[1]); m.in = z ?? zones[0]; }
    // the sun's way in through each window: [middle of the opening, half its width along, its height, the way along the wall]
    const holes = levelsOf(R).flatMap((L) => L.windows.map(([wall, u, y0, w, h]) => {
      const y = y0 + (L.y ?? 0);
      const side = wall === 'left' || wall === 'right';
      const k = wall === 'front' || wall === 'right' ? 1 : -1;
      const inn = side ? [k * (R.w / 2 - 0.3), y + 0.1, u] : [u, y + 0.1, k * (R.d / 2 - 0.3)];
      const zone = zones?.find((q) => inn.every((v, e) => v >= q.a[e] && v <= q.b[e]));
      const mat = keep(new THREE.ShaderMaterial({ uniforms: { uTo: { value: new THREE.Matrix4() }, uCol: { value: new THREE.Color(0) }, uHalf: { value: new THREE.Vector3(...(zone ? [0, 1, 2].map((e) => (zone.b[e] - zone.a[e]) / 2) : [R.w / 2, R.h + R.rise, R.d / 2])) }, uAt: { value: new THREE.Vector3() }, uTime: U.uTime, uBrush: air.brush }, vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      const mesh = new THREE.Mesh(box, mat);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      group.add(mesh);
      return { mesh, out: side ? [k, 0, 0] : [0, 0, k], at: side ? [k * R.w / 2, y, u] : [u, y, k * R.d / 2], along: side ? [0, 0, w] : [w, 0, 0], h, tint: [1, 1, 1], mid: zone ? [0, 1, 2].map((e) => (zone.a[e] + zone.b[e]) / 2) : [0, 0, 0] };
    }));
    group.visible = false;
    scene.add(group);
    const glass = R.windows.reduce((n, [, , , w, h]) => n + w * h, 0) / (R.w * R.d);
    // lights only the candles that burn
    const wick = (on) => {
      if (!flames) return;
      const a = flames.geometry.attributes.aAt;
      flamed.forEach((m, i) => a.setW(i, !m.lamp || on.has(m.lamp) ? m.size : 0));
      a.needsUpdate = true;
    };
    const it = { R, inside, group, circuit, lamps, holes, glass, wick, leaves, stacks, hung, zones, hands };
    raised.set(inside, it);
    return it;
  }

  const stats = { room: null, sun: 0, lights: 0 };
  let now = null;
  const sunWas = new THREE.Vector3();
  const [to, side, up, tint] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Color()];
  // whether hills stand between a door and the light
  let seen = { door: null, dir: new THREE.Vector3(), clear: 1 };
  function clearTo(q, dir) {
    if (!land) return 1;
    if (seen.door === q && seen.dir.distanceTo(dir) < 0.01) return seen.clear;
    const y = land.height(...q.at) + 2;
    let clear = dir.y > 0.02 ? 1 : 0;
    for (let d = 20; d < 1600 && clear; d *= 1.12) if (land.height(q.at[0] + dir.x * d, q.at[1] + dir.z * d) > y + dir.y * d) clear = 0;
    seen = { door: q, dir: dir.clone(), clear };
    return clear;
  }

  // how bright the room behind door q is, 0..1, from outside
  function shine(q) {
    let k = 0;
    for (const m of lampsOf(q.inside)) if (!m.fire && (!m.lamp || burning.get(q).has(m.lamp))) k += (m.power ?? 8) / 9;
    for (const f of fires) if (f.door === q) k += (f.shut ? 0.22 : 1) * f.full;
    return Math.min(1, k);
  }
  const smokeOf = (q) => Math.min(1, fires.reduce((n, f) => n + (f.door === q ? Math.max(f.full, 0.4 * (f.heat ?? 0)) : 0), 0));
  // what is to be drawn again in the room you are in
  let fresher = false;
  let clock = 0;
  const turned = (q) => ((fresher = true), tell?.(q, shine(q), smokeOf(q)));
  let tell = null;
  // the flames you see of a fire: little of them through a shut stove's slots
  function drawFire(i) {
    const f = fires[i];
    f.level = f.full * (0.5 + 0.5 * f.gate);
    f.shine = Math.max(f.full, 0.16 * (f.heat ?? 0)) * (0.2 + 0.8 * f.gate);
    blaze.refresh();
  }

  return {
    scene,
    stats,
    fires,
    wood,
    // hears of every room's light and smoke as they change: fn(door, light 0..1, smoke 0..1)
    onChange(fn) {
      tell = fn;
      for (const q of DOORS) fn(q, shine(q), smokeOf(q));
    },
    shine,
    // what in the room of door q can be switched, lit or shut: { id, what, on, x, y, z, flip() }
    // how warm an electric heater that is on makes it at (x, z) of the room behind door q, 0..1
    heat(q, x, z) {
      return Math.max(0, ...lampsOf(q.inside).filter((m) => m.hot && burning.get(q).has(m.lamp)).map((m) => Math.min(1, Math.max(0.3, 1.25 - Math.hypot(q.x + m.p[0] - x, q.z + m.p[2] - z) / m.hot))));
    },
    fittings(q, eye = null) {
      const on = burning.get(q);
      const R = INSIDES[q.inside];
      const mine = eye && partOf(R, eye[0] - q.x, eye[1] - 0.4, eye[2] - q.z);
      const near = (it) => !eye || partOf(R, it.x - q.x, it.y, it.z - q.z) === mine;
      const strips = lampsOf(q.inside).filter((m) => m.lamp && m.what === 'strip light').map((m) => m.lamp);
      return [
        // a room's own switch
        ...spots(q.inside, 'switch').filter((m) => m.lamps).map((m) => ({
          id: `switch-${m.lamps[0]}`,
          what: 'light',
          on: on.has(m.lamps[0]),
          x: q.x + m.p[0],
          y: m.p[1],
          z: q.z + m.p[2],
          flip() {
            const lit = on.has(m.lamps[0]);
            for (const n of m.lamps) lit ? on.delete(n) : on.add(n);
            turned(q);
          },
        })),
        // the string of a hanging lamp
        ...spots(q.inside, 'cord').map((m, i) => ({
          id: `cord-${m.lamp}-${i}`,
          what: 'light',
          on: on.has(m.lamp),
          x: q.x + m.p[0],
          y: m.p[1],
          z: q.z + m.p[2],
          flip() {
            if (!on.delete(m.lamp)) on.add(m.lamp);
            turned(q);
          },
        })),
        // the switch by the door, for all the strip lights at once
        ...spots(q.inside, 'switch').filter((m) => !m.lamps).map((m) => ({
          id: 'switch',
          what: 'lights',
          on: strips.some((n) => on.has(n)),
          x: q.x + m.p[0],
          y: m.p[1],
          z: q.z + m.p[2],
          flip() {
            const lit = strips.some((n) => on.has(n));
            for (const n of strips) lit ? on.delete(n) : on.add(n);
            raised.get(q.inside)?.wick(on);
            turned(q);
          },
        })),
        ...lampsOf(q.inside).filter((m) => m.lamp && !m.zone && !m.fixed && m.what !== 'strip light').map((m) => ({
          id: `lamp-${m.lamp}`,
          what: m.what ?? 'lamp',
          on: on.has(m.lamp),
          x: q.x + m.p[0],
          y: m.p[1],
          z: q.z + m.p[2],
          flip() {
            if (!on.delete(m.lamp)) on.add(m.lamp);
            raised.get(q.inside)?.wick(on);
            turned(q);
          },
        })),
        ...fires.flatMap((f, i) => (f.door === q && f.stove ? [{
          id: `stove-${i}`,
          what: 'stove',
          on: !f.shut,
          x: f.at.x,
          y: f.at.y,
          z: f.at.z,
          flip() {
            f.shut = !f.shut;
            turned(q);
          },
        }] : [])),
      ].filter(near);
    },
    // whether fire i is behind a shut stove door
    shut: (i) => fires[i].shut,
    // how many logs are left of stack i
    stack(i, n) {
      left[i] = n;
      fresher = true;
    },

    // the fires as the town lists them, out until you light them
    hearths: fires.map((f) => ({ x: f.at.x, z: f.at.z, wild: false, out: true, pit: false, door: f.door.id })),
    upgrade(kit) {
      stuff.upgrade(kit);
      scene.environment = kit.env;
      now = null;
    },
    raise,
    // a few doors whose rooms, raised, cast shadows of every sort there is
    samples() {
      const sort = (o) => { const { alphaMap, alphaTest, map, side, shadowSide } = o.material; return [alphaMap, alphaTest > 0, alphaTest > 0 && map, side, shadowSide, o.isInstancedMesh, o.instanceColor].map(Number).map((v) => v || 0).join(); };
      const sorts = [...raised.values()].map((it) => {
        const all = new Set();
        it.group.traverse((o) => o.isMesh && o.castShadow && all.add(sort(o)));
        return [it, all];
      }).sort((a, b) => b[1].size - a[1].size);
      const [had, out] = [new Set(), []];
      for (const [it, all] of sorts) {
        if ([...all].every((k) => had.has(k))) continue;
        all.forEach((k) => had.add(k));
        out.push(DOORS.find((q) => q.inside === it.inside));
      }
      return out;
    },
    toss: (i, n, from, still) => piles.toss(i, n, from, still),
    // sets how high fire i burns, as the town's own
    fire(i, level, to, gone, more) {
      const f = fires[i];
      piles.set(i, { wood: more?.wood ?? (level > 0 ? 240 : 0), heat: more?.heat ?? level, level, gone: 0 });
      f.heat = more?.heat ?? level;
      const smoke = Math.max(level, 0.4 * f.heat);
      if (Math.abs(level - f.full) < 0.004 && level > 0 === f.full > 0 && Math.abs(smoke - (f.told ?? 0)) < 0.02) return;
      Object.assign(f, { full: level, told: smoke });
      drawFire(i);
      tell?.(f.door, shine(f.door), smokeOf(f.door));
    },
    // sets the moment in the room of door q: seconds s, the eye, and sky { dir, colour, strength of the sun or moon; day 0..1, glow the sky's own colour, flash }; em the magnetic weather, hand the light you hold { at, colour, reach, power }; returns whether its shadows must be drawn again
    update({ door: q, pos, s, still, sky, em, hand = null, time = 0.5 }) {
      const it = raise(q.inside);
      const fresh = now !== q;
      if (fresh) {
        for (const x of raised.values()) x.group.visible = x === it;
        it.group.position.set(q.x, 0, q.z);
        it.group.updateMatrixWorld(true);
        now = q;
        stats.room = q.id;
        it.wick(burning.get(q));
        fresher = true;
      }
      const on = burning.get(q);
      // a stove's doors on their way
      const step = Math.min(0.1, Math.max(0, s - clock)) / SWING;
      clock = s;
      fires.forEach((f, i) => {
        const to = f.shut ? 0 : 1;
        if (f.door !== q || !f.stove || f.gate === to) return;
        f.gate = fresh || still ? to : to ? Math.min(1, f.gate + step) : Math.max(0, f.gate - step);
        drawFire(i);
        fresher = true;
      });
      const again = fresher;
      if (fresher) {
        fresher = false;
        it.hung.forEach((m, i) => {
          if (m.stays) return it.leaves.swing(i, m.stays);
          if (m.kind !== 'flap') return it.leaves.swing(i, 0);
          const g = fires.find((f) => f.door === q && f.stove)?.gate ?? 1;
          it.leaves.swing(i, g * g * (3 - 2 * g));
        });
        wood.forEach((w, i) => w.door === q && it.stacks.set(w.j, left[i]));
      }
      const here = [pos[0] - q.x, pos[1], pos[2] - q.z];
      it.leaves.update(here);
      it.stacks.update(here);
      it.hands?.set(time);
      const { R } = it;
      U.uTime.value = still ? 0 : s % 6283;
      stuff.pulse.value = still ? 0.9 : s % 6283;
      const level = still ? 1 : power(q.k + 41, s, stirred(em));
      stuff.glaze(it.circuit, level, 0, (name) => {
        const no = Number(name.match(/\d*$/)[0]);
        return no ? (on.has(no) ? level : 0) : name.startsWith('fairy') ? level : null;
      }, Math.min(1, sky.level));
      const mine = fires.filter((f) => f.door === q);
      // its lamps
      let warm = 0;
      // the room of the house you are in, and the lamps on nearest to you, your own room's first
      const zone = it.zones && (it.zones.find((z) => here[0] >= z.a[0] && here[0] <= z.b[0] && here[2] >= z.a[2] && here[2] <= z.b[2] && here[1] >= z.a[1] && here[1] <= z.b[1]) ?? it.zone ?? it.zones[0]);
      const over = zone && zone !== it.zone;
      if (zone) it.zone = zone;
      const lives = (m) => !m.lamp || on.has(m.lamp);
      if (fresh || over || again) {
        const far = (m) => (m.in === zone ? 0 : 1 + Math.hypot(m.p[0] - here[0], m.p[2] - here[2]) + (m.in.floor === zone.floor ? 0 : 6)) - 0.01 * m.power;
        it.lit = (zone ? it.lamps.filter(lives).sort((a, b) => far(a) - far(b)) : it.lamps).slice(0, LAMPS - 1);
      }
      const lit = it.lit;
      if (fresh) it.held = lights.slice(0, LAMPS).map(() => ({ m: null, k: 0 }));
      // each lamp keeps its light as long as it can; one that changes lights goes over from the old to the new, so nothing jumps
      let recast = false;
      const { held: slots } = it;
      const first = (i) => (i < CAST ? [0, CAST] : [CAST, LAMPS]);
      const wanted = (i) => (i < CAST ? lit.slice(0, CAST) : lit.slice(CAST));
      const other = (i, m) => slots.find((q, j) => q.m === m && j < CAST !== i < CAST);
      const give = (i, m, k) => {
        const l = lights[i];
        Object.assign(slots[i], { m, k });
        l.position.set(q.x + m.p[0], m.p[1], q.z + m.p[2]);
        l.color.copy(m.tint);
        l.distance = m.reach;
        boxes.uLampP.value[i].copy(l.position);
        boxes.uLampA.value[i].set(...(m.in ? [q.x + m.in.a[0], m.in.a[1], q.z + m.in.a[2]] : [-1e6, -1e6, -1e6]));
        boxes.uLampB.value[i].set(...(m.in ? [q.x + m.in.b[0], m.in.b[1], q.z + m.in.b[2]] : [1e6, 1e6, 1e6]));
        for (let j = 0; j < WAYS; j++) {
          const o = m.in?.out[j];
          const [dx, du] = !o ? [0, 0] : o.way[3] > 0 ? [q.z, q.x] : [q.x, q.z];
          boxes.uWayA.value[i * WAYS + j].set(...(o ? [o.way[0] + dx, o.way[1] + du, o.way[2] + du, o.way[3]] : [0, 0, 0, 0]));
          boxes.uWayB.value[i * WAYS + j].set(...(o ? [q.x + o.room[0], q.z + o.room[1], q.x + o.room[2], q.z + o.room[3]] : [0, 0, 0, 0]));
        }
        if (!l.castShadow) return;
        l.shadow.camera.far = l.distance;
        l.shadow.camera.updateProjectionMatrix();
        recast = l.shadow.needsUpdate = true;
      };
      // one just switched on burns at once
      const quick = fresh || still || (again && !over);
      for (const s of slots) if (s.m && !lives(s.m)) s.k = 0;
      for (let i = 0; i < LAMPS; i++) {
        const s = slots[i];
        const stays = s.m && wanted(i).includes(s.m);
        const goes = s.m && !stays && lit.includes(s.m) ? other(i, s.m) ?? { k: 0 } : null;
        s.k = stays ? Math.min(1, s.k + (step * SWING) / RISE) : goes ? Math.min(s.k, 1 - goes.k) : Math.max(0, s.k - (step * SWING) / RISE);
        if (s.k <= 0 && !stays) s.m = null;
        if (s.m) continue;
        const [a, b] = first(i);
        const next = wanted(i).find((m) => !slots.slice(a, b).some((o) => o.m === m));
        if (next) give(i, next, quick && !other(i, next) ? 1 : 0);
      }
      let near2 = 0;
      lights.forEach((l, i) => {
        if (l === held) return;
        const { m, k: part } = slots[i];
        if (!m) return void (l.intensity = 0);
        const f = m.fire && mine.reduce((a, b) => (a && a.at.distanceTo(l.position) < b.at.distanceTo(l.position) ? a : b), null);
        const waver = still || m.wired ? 1 : m.fire ? 0.82 + 0.1 * Math.sin(s * 11 + i) + 0.08 * Math.sin(s * 17.3 + 2 * i) : 0.94 + 0.04 * Math.sin(s * 7.1 + 3 * i) * Math.sin(s * 2.3 + i) + 0.02 * Math.sin(s * 23 + i);
        const k = part * (lives(m) ? (f ? f.shine ?? f.level : 1) : 0) * (m.wired ? level : 1);
        l.intensity = m.power * k * waver;
        warm += m.power * k;
        if (zone && m.in === zone) near2 += m.power * k;
      });
      held.intensity = hand ? hand.power : 0;
      if (hand) (held.position.set(...hand.at), held.color.setRGB(...hand.colour), (held.distance = hand.reach));
      // the sun or moon, turned the way the house stands
      const [c, n] = [Math.cos(q.turn), Math.sin(q.turn)];
      to.set(sky.dir.x * c - sky.dir.z * n, sky.dir.y, sky.dir.x * n + sky.dir.z * c).normalize();
      const strong = sky.strength * clearTo(q, sky.dir);
      sun.color.copy(sky.colour);
      sun.intensity = strong;
      const size = 0.5 * Math.hypot(R.w, R.d, R.h + R.rise) + 0.6;
      const cam = sun.shadow.camera;
      if (fresh) {
        Object.assign(cam, { left: -size, right: size, bottom: -size, top: size, near: 1, far: 60 });
        cam.updateProjectionMatrix();
      }
      if (again) for (const l of lights) if (l.castShadow) l.shadow.needsUpdate = true;
      const moved = fresh || again || sunWas.distanceTo(to) > 0.004;
      if (moved) {
        sunWas.copy(to);
        sun.target.position.set(q.x, 0.5 * (R.h + R.rise), q.z);
        sun.position.copy(sun.target.position).addScaledVector(to, 30);
        sun.target.updateMatrixWorld();
        sun.shadow.needsUpdate = true;
      }
      // the light standing in the air behind each window
      for (const w of it.holes) {
        const face = to.x * w.out[0] + to.z * w.out[2];
        const k = strong * sm(0.05, 0.35, face);
        w.mesh.visible = k > 0.004;
        if (!w.mesh.visible) continue;
        const long = Math.min(14, (w.at[1] + w.h) / Math.max(0.08, to.y) + 0.5);
        side.set(...w.along);
        up.set(0, w.h, 0);
        const m = w.mesh.matrix.makeBasis(side, up, to.clone().multiplyScalar(-long));
        m.setPosition(q.x + w.at[0] - side.x / 2, w.at[1], q.z + w.at[2] - side.z / 2);
        w.mesh.matrixWorld.copy(m);
        const u = w.mesh.material.uniforms;
        u.uTo.value.copy(m).invert();
        u.uAt.value.set(q.x + w.mid[0], w.mid[1], q.z + w.mid[2]);
        u.uCol.value.setRGB(...w.tint).multiply(sun.color).multiplyScalar(0.085 * k);
        // from inside it only its far side can be drawn
        place.set(...pos).applyMatrix4(u.uTo.value);
        const within = [place.x, place.y, place.z].every((v) => v > -0.12 && v < 1.12);
        w.mesh.geometry = within ? around : box;
        w.mesh.material.depthTest = !within;
      }
      // the sky at the panes, and what of it and of the lamps the walls throw back
      const bright = sky.level;
      glows.frost.color.copy(sky.glow).multiplyScalar(0.24 * bright);
      glows.saints.color.copy(sky.glow).lerp(sun.color, 0.35).multiplyScalar(1.5 * bright + 0.05);
      // eased from room to room of a house
      const ease = fresh || still ? 1 : Math.min(1, 6 * step * SWING);
      it.day = zone ? (it.day ?? 0) + (Math.min(1.2, 9 * (0.7 * zone.glass / zone.area + 0.3 * it.glass) * bright) - (it.day ?? 0)) * ease : Math.min(1.2, 9 * it.glass * bright);
      it.fire = zone ? (it.fire ?? 0) + (0.8 * near2 / (3.2 * zone.area + 6) + 0.15 * warm / (3.2 * R.w * R.d) - (it.fire ?? 0)) * ease : warm / (3.2 * R.w * R.d);
      const [day, fire] = [it.day, it.fire];
      hemi.color.copy(sky.glow).multiplyScalar(0.55 * day).add(zone ? tint.setRGB(0.6 * fire, 0.58 * fire, 0.46 * fire) : tint.setRGB(0.62 * fire, 0.35 * fire, 0.16 * fire));
      hemi.groundColor.copy(hemi.color).multiplyScalar(0.62).add(tint.setRGB(0.012, 0.012, 0.014));
      hemi.intensity = 1;
      scene.environmentIntensity = 0.03 + 0.1 * day;
      glows.ember?.color.setHex(GLOW.ember);
      blaze.update(s, still, [0, 0]);
      piles.update(pos, s, still, [0, 0]);
      Object.assign(stats, { sun: strong, lights: lit.length, warm });
      return moved || recast;
    },
    // what lights the hand you hold up in a room
    airOf: () => ({ sky: hemi.color, ground: hemi.groundColor }),
    dispose() {
      owned.forEach((x) => x.dispose());
      sun.shadow.dispose();
      lights.forEach((l) => l.castShadow && l.shadow.dispose());
    },
  };
}
