// The wood on a fire: sticks that fall from your hands, lie across one another, char, thin and sink, and leave glowing charcoal that goes cold

import { createBrush } from './brush.js';

// a stick's length and radius in metres, and the seconds it burns
export const STICK = { long: 0.46, r: 0.036, wood: 90 };
const STEP = 1 / 120;
const COALS = 18;
const G = 9.8;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rng = (seed) => {
  let s = (seed * 7919 + 13) % 2147483647;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
};

// where two segments come nearest: how far along each, and the gap between
function nearest(p, q) {
  const [ux, uy, uz] = [p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]];
  const [vx, vy, vz] = [q.b[0] - q.a[0], q.b[1] - q.a[1], q.b[2] - q.a[2]];
  const [wx, wy, wz] = [p.a[0] - q.a[0], p.a[1] - q.a[1], p.a[2] - q.a[2]];
  const [A, B, C] = [ux * ux + uy * uy + uz * uz, ux * vx + uy * vy + uz * vz, vx * vx + vy * vy + vz * vz];
  const [D, E] = [ux * wx + uy * wy + uz * wz, vx * wx + vy * wy + vz * wz];
  const d = A * C - B * B;
  let s = d > 1e-9 ? clamp01((B * E - C * D) / d) : 0.5;
  const t = clamp01((B * s + E) / C);
  s = clamp01((B * t - D) / A);
  const n = [wx + s * ux - t * vx, wy + s * uy - t * vy, wz + s * uz - t * vz];
  return { s, t, n, gap: Math.hypot(...n) };
}

// one fire's wood, in metres from the fire's own middle: bed is how high the ground in it lies, ring how far out its stones stand, wall how far out an iron side does
export function createPile({ bed = -0.05, ring = 0.36, wall = 0, seed = 1 } = {}) {
  const r = rng(seed);
  const logs = [];
  let queue = [];
  let coals = 0;
  let due = 0;
  let calm = 0;
  let awake = false;
  let hits = [];
  let thrown = 0;
  // where each coal lies, how big it is and when it goes cold
  const spots = Array.from({ length: COALS }, (_, i) => {
    const [d, t] = [0.25 * Math.sqrt((i + 0.4) / COALS), i * 2.4 + r()];
    return { x: d * Math.cos(t), z: d * Math.sin(t), y: bed + 0.012 + 0.02 * r(), turn: r() * 3.1, tip: (r() - 0.5) * 0.5, long: 0.05 + 0.055 * r(), r: 0.02 + 0.016 * r(), last: r() };
  });
  // the ground: level inside, a hump where the stones stand
  const ground = (x, z) => (wall ? bed : bed + 0.1 * Math.exp(-(((Math.hypot(x, z) - ring - 0.07) / 0.06) ** 2)));
  const wake = () => ((awake = true), (calm = 0));
  // u: how much of it has burnt, 0..1
  function shape(l) {
    const u = 1 - l.left / l.full;
    l.char = sm(0, 0.55, u);
    l.ash = 0.5 * sm(0.45, 1, u);
    const [thick, long] = [l.thick * (1 - 0.5 * u) * l.fade, l.whole * (1 - 0.22 * u) * (0.4 + 0.6 * l.fade)];
    if (Math.abs(thick - l.r) > 0.0008 || Math.abs(long - l.long) > 0.006) wake();
    [l.r, l.long] = [thick, long];
  }
  function add(mid, turn, tip, push, wood) {
    const whole = Math.min(STICK.long, wall ? 1.5 * wall : STICK.long) * (0.86 + 0.26 * r());
    const half = whole / 2;
    const d = [half * Math.cos(turn) * Math.cos(tip), half * Math.sin(tip), half * Math.sin(turn) * Math.cos(tip)];
    const l = { a: mid.map((v, k) => v - d[k]), b: mid.map((v, k) => v + d[k]), left: wood, full: STICK.wood, whole, thick: STICK.r * (0.8 + 0.45 * r()), fade: 1, dead: 0, seed: r(), landed: false, r: 0, long: whole };
    l.left = Math.min(l.left, l.full = Math.max(wood, 1));
    // each end starts with its own speed, so it turns as it flies
    const spin = push ? 1.6 * (r() - 0.5) : 0;
    l.va = [push?.[0] ?? 0, (push?.[1] ?? 0) + spin, push?.[2] ?? 0];
    l.vb = [push?.[0] ?? 0, (push?.[1] ?? 0) - spin, push?.[2] ?? 0];
    l.r = l.thick;
    logs.push(l);
    shape(l);
    wake();
    return l;
  }
  function tick() {
    for (const l of logs)
      for (const [p, v] of [[l.a, l.va], [l.b, l.vb]]) {
        v[1] -= G * STEP;
        for (let k = 0; k < 3; k++) p[k] += v[k] * STEP;
      }
    const was = logs.map((l) => [l.a, l.b, l.va, l.vb].map((v) => [...v]));
    const touch = new Set();
    for (let it = 0; it < 6; it++) {
      for (const [i, p] of logs.entries())
        for (let j = i + 1; j < logs.length; j++) {
          const q = logs[j];
          const { s, t, n, gap } = nearest(p, q);
          const deep = p.r + q.r - gap;
          if (deep <= 0) continue;
          const u = gap > 1e-5 ? n.map((v) => v / gap) : [0, 1, 0];
          const [wa, wb, wc, wd] = [1 - s, s, 1 - t, t];
          const k = (0.9 * deep) / (wa * wa + wb * wb + wc * wc + wd * wd);
          for (let e = 0; e < 3; e++) {
            p.a[e] += u[e] * k * wa;
            p.b[e] += u[e] * k * wb;
            q.a[e] -= u[e] * k * wc;
            q.b[e] -= u[e] * k * wd;
          }
          touch.add(p).add(q);
        }
      for (const l of logs) {
        for (const p of [l.a, l.b]) {
          const y = ground(p[0], p[2]) + l.r;
          if (p[1] < y) (p[1] = y), touch.add(l);
          const far = Math.hypot(p[0], p[2]) + l.r;
          if (wall && far > wall) {
            const k = Math.max(0, wall - l.r) / (far - l.r);
            (p[0] *= k), (p[2] *= k), touch.add(l);
          }
        }
        const d = [0, 1, 2].map((e) => l.b[e] - l.a[e]);
        const now = Math.hypot(...d) || 1e-6;
        const k = (0.5 * (now - l.long)) / now;
        for (let e = 0; e < 3; e++) (l.a[e] += d[e] * k), (l.b[e] -= d[e] * k);
      }
    }
    let most = 0;
    logs.forEach((l, i) => {
      const [a, b, va, vb] = was[i];
      for (const [p, o, v, v0] of [[l.a, a, l.va, va], [l.b, b, l.vb, vb]]) {
        if (touch.has(l)) for (const e of [0, 2]) p[e] = o[e] + 0.6 * (p[e] - o[e]);
        for (let e = 0; e < 3; e++) v[e] = v0[e] + (p[e] - o[e]) / STEP;
        if (touch.has(l)) {
          // wood on wood hardly bounces and soon grips
          const hard = Math.hypot(v0[0] - v[0], v0[1] - v[1], v0[2] - v[2]);
          if (!l.landed && hard > 0.8) (l.landed = true), hits.push({ at: [...p], hard: Math.min(4, hard) });
          v[1] = Math.min(v[1], 0.25);
          v[0] *= 0.8;
          v[1] *= 0.96;
          v[2] *= 0.8;
          const [fast, before] = [Math.hypot(...v), 0.7 * Math.hypot(...v0) + 0.02];
          if (fast > before) for (let e = 0; e < 3; e++) v[e] *= before / fast;
        }
        most = Math.max(most, Math.hypot(...v));
      }
      // none rolls out of the ring
      const out = Math.hypot((l.a[0] + l.b[0]) / 2, (l.a[2] + l.b[2]) / 2);
      if (touch.has(l) && out > 0.5 * ring) for (const v of [l.va, l.vb]) (v[0] -= (0.05 * (l.a[0] + l.b[0])) / 2 / out), (v[2] -= (0.05 * (l.a[2] + l.b[2])) / 2 / out);
    });
    calm = most < 0.12 ? calm + STEP : 0;
    if (calm > 0.35) {
      awake = false;
      for (const l of logs) for (const v of [l.va, l.vb]) v.fill(0);
    }
  }
  // lets everything come to rest at once
  function settle() {
    for (const q of queue) q.go();
    queue = [];
    for (let i = 0; i < 700 && awake; i++) tick();
    hits = [];
  }
  function lay(n, wood) {
    for (let i = 0; i < n; i++) {
      add([(r() - 0.5) * 0.12, bed + 0.12 + 0.07 * i, (r() - 0.5) * 0.12], logs.length * 1.25 + r(), (r() - 0.5) * 0.2, null, wood);
      for (let k = 0; k < 60; k++) tick();
    }
    settle();
  }
  const total = () => logs.reduce((s, l) => s + l.left, 0) + queue.reduce((s, q) => s + q.wood, 0);
  // takes so many seconds of wood off the logs, most of it off the oldest
  function burn(much) {
    for (let k = 0; k < 40 && much > 1e-6; k++) {
      const on = logs.filter((l) => l.left > 0);
      if (!on.length) break;
      const whole = on.reduce((sum, _, i) => sum + 0.62 ** i, 0);
      let left = 0;
      on.forEach((l, i) => {
        const share = (much * 0.62 ** i) / whole;
        const took = Math.min(l.left, share);
        l.left -= took;
        left += share - took;
      });
      much = left;
    }
    logs.forEach(shape);
  }
  return {
    bed,
    logs,
    get awake() {
      return awake || queue.length > 0;
    },
    get coals() {
      return Math.floor(coals);
    },
    // throws n sticks from a point, one after another; from null they lie there at once
    toss(n, from, wood = STICK.wood) {
      if (!from) return lay(n, wood);
      for (let i = 0; i < n; i++) {
        const to = [(r() - 0.5) * 0.09, bed + 0.16, (r() - 0.5) * 0.09];
        const start = from.map((v, k) => v + (k === 1 ? 0 : (r() - 0.5) * 0.12));
        const fly = 0.42 + 0.06 * r();
        const push = [(to[0] - start[0]) / fly, (to[1] - start[1]) / fly + (G * fly) / 2, (to[2] - start[2]) / fly];
        // each across the one before
        const turn = 1.9 * thrown++ + (r() - 0.5) * 0.5;
        queue.push({ at: due + i * 0.26, wood, go: () => add(start, turn, (r() - 0.5) * 0.5, push, wood) });
      }
    },
    // makes the wood that is left match so many seconds of burning
    hold(wood) {
      const have = total();
      if (wood < have) burn(have - wood);
      else if (wood > have + 2) {
        const n = Math.min(5, Math.max(1, Math.round((wood - have) / STICK.wood)));
        if (wood - have > STICK.wood * 0.7 || !logs.some((l) => l.left)) lay(n, (wood - have) / n);
        else logs.findLast((l) => l.left).left += wood - have;
      }
    },
    // an old fire: charred ends on cold charcoal
    old() {
      lay(3, 1);
      for (const l of logs) l.full = STICK.wood;
      burn(1e3);
      coals = 13;
      settle();
    },
    step(dt) {
      due += dt;
      for (const q of queue.filter((k) => k.at <= due)) q.go();
      queue = queue.filter((k) => k.at > due);
      // burnt-out logs crumble to charcoal, all but the last three
      const spent = logs.filter((l) => l.left <= 0);
      spent.forEach((l, i) => {
        l.dead += dt;
        if (i < spent.length - 3 || (l.dead > 14 && i < spent.length - 2)) {
          l.fade = Math.max(0, l.fade - dt / 5);
          coals = Math.min(COALS, coals + (dt / 5) * 4);
          shape(l);
        }
      });
      for (let i = logs.length - 1; i >= 0; i--) if (logs[i].fade <= 0) logs.splice(i, 1), wake();
      // and bits fall off the ones that burn
      const want = logs.reduce((s, l) => s + 3.2 * (1 - l.left / l.full) * l.fade, 0);
      if (coals < want) coals = Math.min(COALS, want, coals + dt);
      let n = Math.min(10, Math.round(dt / STEP));
      while (n-- > 0 && awake) tick();
    },
    settle,
    // what has just struck something
    struck: () => hits.splice(0),
    // the coals as they look with the embers at heat 0..1, each going cold in its own time
    look: (heat) => spots.slice(0, Math.floor(coals)).map((c) => ({ ...c, heat: clamp01(1.4 * heat - 0.9 * c.last) * sm(0, 0.12, heat) })),
    clear() {
      logs.length = 0;
      queue = [];
      coals = 0;
      awake = false;
    },
  };
}

// a rough round stick, one metre long and thick, along x: bark round it, pale wood at its ends
function stickGeometry(THREE) {
  const [SIDES, RINGS] = [9, 6];
  const [position, color, index] = [[], [], []];
  const put = (x, y, z, c) => (position.push(x, y, z), color.push(...c), position.length / 3 - 1);
  const wild = (i, j) => Math.sin(i * 12.9898 + j * 78.233) * 43758.5453 % 1;
  const ring = (i, k, c) => Array.from({ length: SIDES }, (_, j) => {
    const t = (j / SIDES) * Math.PI * 2;
    const x = i / (RINGS - 1) - 0.5;
    const w = k * (1 + 0.16 * wild(i, j) + 0.1 * Math.sin(t * 2 + i));
    return put(x + (i === 0 || i === RINGS - 1 ? 0.012 * wild(j, i) : 0), w * Math.cos(t) + 0.35 * Math.sin(x * 4), w * Math.sin(t) + 0.2 * Math.cos(x * 5), c);
  });
  const rings = Array.from({ length: RINGS }, (_, i) => ring(i, 1, [0.105, 0.078, 0.06]));
  for (let i = 0; i + 1 < RINGS; i++) for (let j = 0; j < SIDES; j++) {
    const [a, b, c, d] = [rings[i][j], rings[i][(j + 1) % SIDES], rings[i + 1][j], rings[i + 1][(j + 1) % SIDES]];
    index.push(a, b, c, b, d, c);
  }
  for (const i of [0, RINGS - 1]) {
    const edge = ring(i, 0.97, [0.4, 0.27, 0.16]);
    const x = i / (RINGS - 1) - 0.5;
    const m = put(x, 0.35 * Math.sin(x * 4), 0.2 * Math.cos(x * 5), [0.3, 0.19, 0.11]);
    for (let j = 0; j < SIDES; j++) index.push(...(i ? [m, edge[j], edge[(j + 1) % SIDES]] : [m, edge[(j + 1) % SIDES], edge[j]]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// chars, cracks and lights a stick by its own burning: x charred, y glowing, z ashen, w its own seed
function burning(material, uniforms) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aBurn;\nvarying vec4 vBurn;\nvarying vec3 vOn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBurn = aBurn;\n  vOn = vec3(position.x * length(instanceMatrix[0].xyz), position.yz * length(instanceMatrix[1].xyz));');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vBurn;\nvarying vec3 vOn;\nuniform sampler2D uGrit;\nuniform float uBurnT;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  vec2 bAt = vec2(vOn.x * 5.0 + vBurn.w * 7.0, atan(vOn.y, vOn.z) * 0.32 + vBurn.w * 3.0);
  float bN = texture2D(uGrit, bAt).r;
  float bM = texture2D(uGrit, bAt.yx * 1.9 + 0.31).r;
  diffuseColor.rgb *= 0.7 + 0.6 * bN;
  float bChar = smoothstep(0.0, 0.3, vBurn.x * 1.3 - bM);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.011, 0.0115) * (0.6 + bN), bChar);
  // grey ash flakes over what burnt longest
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.19, 0.185) * (0.6 + 0.7 * bN), smoothstep(0.42, 0.7, bM + vBurn.z * 0.55 - 0.2) * step(0.01, vBurn.z));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
  // it glows in its cracks, and breathes
  float bGlow = smoothstep(0.62, 0.3, bM * 0.7 + bN * 0.3) * bChar * vBurn.y * (0.75 + 0.25 * sin(uBurnT * 1.7 + vBurn.w * 40.0 + vOn.x * 14.0));
  totalEmissiveRadiance += mix(vec3(0.75, 0.05, 0.005), vec3(1.5, 0.42, 0.06), bGlow) * bGlow * 1.5;`,
      );
  };
  return material;
}

const EACH = 12 + COALS;
const SPARKS = 70;

// the wood of every fire, drawn in one go: fires are { at, bed, ring, old }
export function createPiles(THREE, { fires, keep, fogged = (m) => m, fogU = null, ember = 0xff7a2a }) {
  const group = new THREE.Group();
  const uTime = { value: 0 };
  const uBrush = fogU?.uBrush ?? { value: keep(createBrush(THREE)) };
  const all = fires.map((f, i) => ({ f, pile: createPile({ bed: f.bed, ring: f.ring, wall: f.wall, seed: i + 3 }), heat: 0, wood: 0, on: 0, gone: 0 }));
  for (const q of all) if (q.f.old) q.pile.old();
  const geometry = keep(stickGeometry(THREE));
  const burn = new THREE.InstancedBufferAttribute(new Float32Array(all.length * EACH * 4), 4);
  geometry.setAttribute('aBurn', burn);
  const mesh = new THREE.InstancedMesh(geometry, keep(fogged(burning(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { uGrit: uBrush, uBurnT: uTime }), 'pile')), Math.max(1, all.length * EACH));
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.count = 0;
  const pts = keep(new THREE.BufferGeometry());
  const at3 = new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3);
  pts.setAttribute('position', at3);
  const sparks = new THREE.Points(pts, keep(fogged(new THREE.PointsMaterial({ color: ember, size: 0.022 }), 'place-sparks')));
  sparks.frustumCulled = sparks.visible = false;
  group.add(mesh, sparks);
  const live = [];
  const spark = (p, up, wide, of) => {
    if (live.length < SPARKS) live.push({ of, p: [...p], v: [(Math.random() - 0.5) * wide, up * (0.5 + Math.random()), (Math.random() - 0.5) * wide], left: 0.5 + 0.9 * Math.random() });
  };
  const [X, u, v, w, m] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4()];
  const q4 = new THREE.Quaternion();
  let last = null;
  return {
    group,
    piles: all.map((q) => q.pile),
    // throws n sticks from a point in the world onto fire i; still lays them there
    toss(i, n, from, still = false) {
      const q = all[i];
      const { x, y, z } = q.f.at;
      q.pile.toss(n, still || !from ? null : [from[0] - x, from[1] - y, from[2] - z]);
    },
    // a fire's wood in seconds, the heat of its embers, how high it burns and how far the snow has it
    set(i, { wood = 0, heat = 0, level = 0, gone = 0 }) {
      const q = all[i];
      if (Math.abs(wood - q.wood) > 0.25 || !wood !== !q.wood) q.pile.hold((q.wood = wood));
      Object.assign(q, { heat, level, gone });
    },
    clear: (i) => (all[i].pile.clear(), Object.assign(all[i], { wood: 0, heat: 0, gone: 0 })),
    update(pos, s, still, go = null) {
      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, s - last));
      last = s;
      uTime.value = still ? 1.2 : s % 6283;
      let n = 0;
      const put = (at, a, b, r, x, y, z, seed) => {
        u.fromArray(a).add(at);
        v.fromArray(b).add(at);
        const long = w.subVectors(v, u).length() || 1e-6;
        q4.setFromUnitVectors(X, w.divideScalar(long));
        mesh.setMatrixAt(n, m.compose(u.add(v).multiplyScalar(0.5), q4, v.set(long + r * 0.8, r, r)));
        burn.setXYZW(n++, x, y, z, seed);
      };
      for (const { f, pile, heat, level = 0, gone } of all) {
        if (Math.hypot(f.at.x - pos[0], f.at.z - pos[2]) > 70 || gone >= 1 || (!pile.logs.length && !pile.coals && !pile.awake)) continue;
        if (still) pile.settle();
        else pile.step(dt);
        const at = gone ? f.at.clone().setY(f.at.y - 0.3 * gone) : f.at;
        for (const l of pile.logs.slice(-12)) if (l.fade > 0) put(at, l.a, l.b, l.r, l.char, Math.max(heat, 0.9 * level) * (l.left > 0 ? 1 : 0.8), l.ash, l.seed);
        for (const c of pile.look(Math.max(heat, 0.8 * level))) {
          const h = c.long / 2;
          const d = [h * Math.cos(c.turn) * Math.cos(c.tip), h * Math.sin(c.tip), h * Math.sin(c.turn) * Math.cos(c.tip)];
          put(at, [c.x - d[0], c.y - d[1], c.z - d[2]], [c.x + d[0], c.y + d[1], c.z + d[2]], c.r, 1, c.heat, 0.3 * (1 - c.heat) + 0.05, c.last);
        }
        // a stick that strikes the fire throws sparks up, and now and then one snaps
        const hot = Math.max(level, 0.6 * heat);
        for (const { at: p, hard } of pile.struck()) if (hot > 0.12 && !still) for (let k = 0; k < 5 + 4 * hard; k++) spark([at.x + p[0], at.y + p[1], at.z + p[2]], 0.9 + 0.5 * hard, f.high ? 0.3 : 1.3, f);
        if (!still && level > 0.35 && Math.random() < dt * 1.6) for (let k = 0; k < 1 + 4 * Math.random(); k++) spark([at.x + 0.1 * (Math.random() - 0.5), at.y + 0.15, at.z + 0.1 * (Math.random() - 0.5)], 1.2, f.high ? 0.2 : 0.5, f);
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) mesh.instanceMatrix.needsUpdate = burn.needsUpdate = true;
      const [gx, gz] = go ?? [0, 0];
      for (let i = live.length - 1; i >= 0; i--) {
        const k = live[i];
        k.left -= dt;
        if (k.left <= 0) {
          live.splice(i, 1);
          continue;
        }
        k.v[0] += (gx * 0.35 - k.v[0]) * dt * 1.5 + (Math.random() - 0.5) * dt * 9;
        k.v[2] += (gz * 0.35 - k.v[2]) * dt * 1.5 + (Math.random() - 0.5) * dt * 9;
        k.v[1] += (0.9 - k.v[1]) * dt * 1.6;
        for (let e = 0; e < 3; e++) k.p[e] += k.v[e] * dt;
        // under a lid it dies where the iron is
        const { at, wide, high } = k.of;
        if (high && (k.p[1] > at.y + high || Math.hypot(k.p[0] - at.x, k.p[2] - at.z) > wide)) live.splice(i, 1);
      }
      live.forEach((k, i) => at3.setXYZ(i, ...k.p));
      sparks.visible = live.length > 0;
      pts.setDrawRange(0, live.length);
      if (live.length) at3.needsUpdate = true;
    },
    dispose: () => mesh.dispose(),
  };
}
