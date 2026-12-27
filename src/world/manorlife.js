// What lives in the manor's grounds: rose bushes live and dry, tufts of dead grass round your feet, crows

import { ROSES, PERCHES, GROUND, PLOTS, TOMB, groundAt, dice } from './gardenplan.js';

// how far off a bush is drawn whole, and how far at all
const NEAR = 12;
const FAR = 120;
const HUE = [[1.0, 0.02, 0.035], [1.5, 1.25, 1.1], [0.16, 0.006, 0.02], [0.2, 0.09, 0.045]];
// how high each kind of stone stands, times its size
const TOP = { round: 1.02, gothic: 1.27, cross: 1.62, celtic: 1.6, obelisk: 2.42, broken: 0.68, angel: 2.1, chest: 0.9 };
const CROWS = 30;
const TUFTS = 9000;
const PLOT = 38;

export function createLife(THREE, { fogged, keep, scene, U, small = false }) {
  const group = new THREE.Group();
  scene.add(group);
  const [m4, q4, v3, one, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(1, 1, 1), new THREE.Vector3(0, 1, 0)];
  const many = (stuff, parts, count) => stuff.fewer(parts).map(({ kinds, geometry, material }) => {
    const m = new THREE.InstancedMesh(keep(geometry), material, count);
    m.count = 0;
    m.frustumCulled = false;
    m.userData.kinds = kinds;
    group.add(m);
    return m;
  });

  // ---- grass ----
  const blades = [];
  for (let b = 0; b < 4; b++) {
    const a = b * 1.7;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [w, h, lean] = [0.014, 0.6 + 0.4 * ((b * 0.618) % 1), 0.24 + 0.1 * b];
    const p = (x, y, z) => [x * c + z * s, y, z * c - x * s];
    blades.push(...p(-w, 0, 0.02 * b), ...p(w, 0, 0.02 * b), ...p(0.006, h, lean));
  }
  const tuft = keep(new THREE.InstancedBufferGeometry());
  tuft.setAttribute('position', new THREE.BufferAttribute(new Float32Array(blades), 3));
  tuft.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(blades.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  const r = dice(5);
  tuft.setAttribute('aTuft', new THREE.InstancedBufferAttribute(Float32Array.from({ length: TUFTS * 4 }, () => r()), 4));
  tuft.instanceCount = small ? TUFTS / 3 : TUFTS;
  const P = PLOTS.tombs;
  const straw = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide });
  straw.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aTuft;
uniform vec3 uEye;
uniform float uTime;
uniform sampler2D uGround;
varying vec3 vStraw;
float ease(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float mound(vec2 p) {
  if (p.x < ${P.x0.toFixed(1)} || p.x > ${P.x1.toFixed(1)} || p.y < ${P.z0.toFixed(1)} || p.y > ${P.z1.toFixed(1)}) return 0.0;
  return 1.1 * ease(${(P.x0 + 1).toFixed(1)}, ${(P.x0 + 14).toFixed(1)}, p.x) * ease(${(P.x1 - 1).toFixed(1)}, ${(P.x1 - 14).toFixed(1)}, p.x) * ease(${(P.z0 + 1).toFixed(1)}, ${(P.z0 + 14).toFixed(1)}, p.y) * ease(${(P.z1 - 1).toFixed(1)}, ${(P.z1 - 14).toFixed(1)}, p.y) * (0.55 + 0.45 * sin(p.x * 0.17 + 1.0) * cos(p.y * 0.15)) * ease(9.0, 17.0, length(p - vec2(${TOMB.x.toFixed(1)}, ${TOMB.z.toFixed(1)})));
}`)
      .replace('#include <begin_vertex>', `vec2 tc = uEye.xz + mod(aTuft.xy * ${PLOT.toFixed(1)} - uEye.xz + ${(PLOT / 2).toFixed(1)}, ${PLOT.toFixed(1)}) - ${(PLOT / 2).toFixed(1)};
  vec4 tg = textureLod(uGround, (tc - vec2(${GROUND.x.toFixed(1)}, ${GROUND.z.toFixed(1)})) / ${GROUND.size.toFixed(1)} + 0.5, 0.0);
  float tk = (0.14 + 0.26 * aTuft.z * aTuft.z + 0.12 * tg.b) * (1.0 - smoothstep(0.36, 0.47, max(tg.r, tg.g))) * smoothstep(${(PLOT / 2).toFixed(1)}, ${(PLOT / 2 - 6).toFixed(1)}, length(tc - uEye.xz));
  float ta = aTuft.w * 6.2832;
  vec3 transformed = vec3(position.x * cos(ta) + position.z * sin(ta), position.y, position.z * cos(ta) - position.x * sin(ta)) * tk;
  transformed.x += 0.12 * tk * position.y * sin(uTime * 1.3 + tc.x * 0.4 + tc.y * 0.3);
  transformed += vec3(tc.x, mound(tc) - 0.01, tc.y);
  vStraw = mix(mix(vec3(0.1, 0.058, 0.026), vec3(0.15, 0.1, 0.042), aTuft.z), vec3(0.05, 0.075, 0.022), smoothstep(0.35, 0.8, tg.b)) * (0.35 + 0.8 * position.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vStraw;').replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= vStraw;');
  };
  const grass = new THREE.Mesh(tuft, keep(fogged(straw, 'tuft')));
  grass.frustumCulled = false;
  group.add(grass);

  // ---- roses ----
  let [bush, bushfar] = [null, null];
  let sorted = null;
  function plant(pos) {
    if (!bush || !bushfar || (sorted && Math.hypot(sorted[0] - pos[0], sorted[1] - pos[2]) < 2.5)) return;
    sorted = [pos[0], pos[2]];
    const n = [0, 0];
    for (const q of ROSES) {
      const d = Math.hypot(q.x - pos[0], q.z - pos[2]);
      if (d > FAR) continue;
      const k = d < NEAR ? 0 : 1;
      m4.compose(v3.set(q.x, groundAt(q.x, q.z) - 0.03 + (Math.abs(q.z - 80) < 60 && q.x > 28 ? 0.02 : 0), q.z), q4.setFromAxisAngle(up, q.turn), one.setScalar(q.k));
      for (const m of [bush, bushfar][k]) {
        m.setMatrixAt(n[k], m4);
        if (m.userData.petal) m.instanceColor.setXYZ(n[k], ...HUE[q.hue]);
        else if (m.userData.leaf) m.instanceColor.setXYZ(n[k], ...(q.hue === 3 ? [0.9, 0.42, 0.24] : [0.62, 0.85, 0.5]));
      }
      n[k]++;
    }
    one.setScalar(1);
    [bush, bushfar].forEach((list, k) => list.forEach((m) => { m.count = n[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }));
  }

  // ---- firs ----

  // ---- crows ----
  const perches = PERCHES.map(([x, y, z, g]) => [x, y ?? groundAt(x, z) + TOP[g.kind] * g.k, z]);
  const dr = dice(13);
  const birds = Array.from({ length: CROWS }, (_, i) => {
    const sits = i < Math.min(18, perches.length);
    const a = dr() * 6.28;
    return { at: sits ? [...perches[i]] : [40 * Math.cos(a), 34 + 20 * dr(), 40 * Math.sin(a)], v: [0, 0, 0], yaw: a, roll: 0, perch: sits ? i : -1, does: sits ? 'sit' : 'fly', open: sits ? 0 : 1, beat: dr() * 6, till: 20 + 60 * dr(), ring: [24 + 46 * dr(), 26 + 30 * dr(), dr() < 0.5 ? 1 : -1], n: i };
  });
  let [bodies, wings] = [null, null];
  let fly = null;
  let caws = 0;
  let last = null;
  function flock(s, pos) {
    const dt = last === null ? 0 : Math.min(0.1, Math.max(0, s - last));
    last = s;
    birds.forEach((b, i) => {
      const d = Math.hypot(b.at[0] - pos[0], b.at[1] - pos[1], b.at[2] - pos[2]);
      if (b.does === 'sit') {
        b.open += (0 - b.open) * Math.min(1, dt * 7);
        b.yaw += Math.sin(s * 0.7 + i * 3) * 0.12 * dt;
        // up and away as you come close, those near it too
        if (d < 6.5 || (b.scare && s > b.scare)) {
          if (!b.scare) for (const o of birds) if (o !== b && o.does === 'sit' && Math.hypot(o.at[0] - b.at[0], o.at[2] - b.at[2]) < 14) o.scare = s + 0.2 + 0.5 * dr();
          const a = Math.atan2(b.at[0] - pos[0], b.at[2] - pos[2]) + (dr() - 0.5);
          Object.assign(b, { does: 'fly', perch: -1, scare: 0, till: s + 14 + 22 * dr(), v: [3 * Math.sin(a), 4.2, 3 * Math.cos(a)] });
          caws++;
        }
      } else {
        b.open += (1 - b.open) * Math.min(1, dt * 9);
        let to;
        if (b.does === 'fly') {
          const a = Math.atan2(b.at[0], b.at[2] - 20) + 0.5 * b.ring[2];
          to = [b.ring[0] * Math.sin(a), b.ring[1] + 4 * Math.sin(s * 0.23 + i), 20 + b.ring[0] * Math.cos(a)];
          if (s > b.till && b.n < 24) {
            const free = perches.map((p, k) => k).filter((k) => !birds.some((o) => o.perch === k) && Math.hypot(perches[k][0] - pos[0], perches[k][2] - pos[2]) > 16);
            if (free.length) Object.assign(b, { does: 'land', perch: free[Math.floor(dr() * free.length)] });
            else b.till = s + 10;
          }
        } else to = perches[b.perch];
        const w = to.map((v, k) => v - b.at[k]);
        const l = Math.hypot(...w);
        if (b.does === 'land' && l < 0.5) { Object.assign(b, { does: 'sit', at: [...to], v: [0, 0, 0], roll: 0 }); return; }
        const speed = b.does === 'land' ? Math.min(7, 0.8 + 1.3 * l) : 7.4;
        const turn = Math.min(1, dt * (b.does === 'land' ? 2.6 : 1.1));
        const was = b.yaw;
        for (let k = 0; k < 3; k++) { b.v[k] += ((w[k] / l) * speed - b.v[k]) * turn; b.at[k] += b.v[k] * dt; }
        b.yaw = Math.atan2(b.v[0], b.v[2]);
        let bank = b.yaw - was;
        if (bank > Math.PI) bank -= 2 * Math.PI; else if (bank < -Math.PI) bank += 2 * Math.PI;
        if (dt) b.roll += (Math.max(-0.7, Math.min(0.7, (-bank / dt) * 0.5)) - b.roll) * Math.min(1, dt * 4);
      }
      // now and then it glides
      const glide = b.does === 'fly' && Math.sin(s * 0.5 + i * 1.7) > 0.3 && b.v[1] < 0.6;
      b.beat += dt * (glide ? 1.4 : 15);
      fly?.setXY(i, glide ? 0.12 + 0.05 * Math.sin(b.beat) : 0.68 * Math.sin(b.beat) + 0.1, b.open);
      const e = new THREE.Euler(b.does === 'sit' ? -0.35 + (Math.sin(s * 0.9 + i * 5) > 0.86 ? 0.5 : 0) : -Math.atan2(b.v[1], 7) * 0.6, b.yaw, b.roll, 'YXZ');
      m4.compose(v3.set(b.at[0], b.at[1] + (b.does === 'sit' ? 0.085 : 0) + (b.open > 0.5 && !glide ? -0.03 * Math.sin(b.beat) : 0), b.at[2]), q4.setFromEuler(e), one.setScalar(1.35));
      for (const m of [...(bodies ?? []), ...(wings ?? [])]) m.setMatrixAt(i, m4);
    });
    one.setScalar(1);
    for (const m of [...(bodies ?? []), ...(wings ?? [])]) (m.count = CROWS), (m.instanceMatrix.needsUpdate = true);
    if (fly) fly.needsUpdate = true;
  }

  return {
    group,
    birds,
    get caws() {
      return caws;
    },
    // takes one of the pieces drawn by the hundred
    take(id, parts, stuff) {
      if (id === 'bush' || id === 'bushfar') {
        const list = many(stuff, parts, ROSES.length);
        for (const m of list) {
          m.userData.petal = m.userData.kinds.includes('petal');
          m.userData.leaf = m.userData.kinds.includes('vine');
          if (m.userData.petal || m.userData.leaf) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ROSES.length * 3).fill(1), 3);
        }
        if (id === 'bush') bush = list;
        else bushfar = list;
        sorted = null;
      } else if (id === 'crow') {
        const parted = many(stuff, parts, CROWS);
        wings = parted.filter((m) => m.userData.kinds.includes('petal'));
        bodies = parted.filter((m) => !wings.includes(m));
        fly = new THREE.InstancedBufferAttribute(new Float32Array(CROWS * 2), 2);
        for (const m of wings) {
          m.geometry.setAttribute('aFly', fly);
          const feather = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
          feather.onBeforeCompile = (s) => {
            s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFly;').replace('#include <begin_vertex>', `float wd = abs(position.x) - 0.045;
  float ws = sign(position.x);
  float wa = aFly.x * (1.0 + 0.55 * smoothstep(0.12, 0.42, wd));
  vec3 wOpen = vec3(ws * (0.045 + wd * cos(wa)), position.y + wd * sin(wa), position.z);
  vec3 wShut = vec3(ws * (0.05 + 0.03 * (1.0 - wd)), 0.075 - 0.13 * (0.095 - position.z) - 0.05 * wd, 0.06 - 0.62 * wd - 0.3 * (0.095 - position.z));
  vec3 transformed = mix(wShut, wOpen, aFly.y);`);
          };
          m.material = keep(fogged(feather, 'feather'));
        }
      }
    },
    update({ s, still, pos, out, from }) {
      group.visible = out;
      if (!out) return;
      grass.visible = from === 'out';
      plant(pos);
      flock(still ? 5 : s, pos);
    },
    dispose() {
      for (const m of group.children) m.dispose?.();
    },
  };
}
