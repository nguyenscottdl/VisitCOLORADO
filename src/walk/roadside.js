/* The drive (vehicle 'car' only): what a mountain highway has along it, built
   around the car like the road ribbon (trail.js) and rebuilt as it moves.

   - Paint: a double yellow line down the middle (no passing on a mountain
     road) and a white line along each edge.
   - Guardrails: galvanised W-beam on posts, where the ground falls away beside
     the road (more than a few metres within a few metres of the edge) and on
     the outside of the tight hairpins. Real ones run in long pieces, so short
     gaps are bridged and single posts dropped.
   - Delineators: a white post with an amber reflector every fifty metres or
     so on both sides, where there is no rail (on the rail, the reflector sits
     on its posts). The reflectors draw as lights, so they pick out the road
     at night.

   Everything goes through shading.js like the rest of the world (light,
   weather, snow settling, the land-cover class the walk pass reads). */

import * as THREE from 'three';
import { CLS } from './biome.js';
import { surfaced } from './shading.js';

const NEAR = 650; // built within this distance of the car (m)
const STEP = 4; // rail and paint sample spacing (m)
const DROP = 3.2; // a fall this deep beside the road gets a rail (m)
const HAIRPIN = 1 / 45; // tighter than a 45 m radius: rail on the outside
const DELIN = 48; // between delineators (m)
const RAIL_LO = 0.45; // the beam's bottom and top over the road (m)
const RAIL_HI = 0.78;

const sRGB = (rgb) => rgb.map((v) => v ** 2.2);
const YELLOW = sRGB([0.98, 0.78, 0.12]);
const WHITE = sRGB([0.94, 0.94, 0.9]);
const STEEL = sRGB([0.7, 0.72, 0.74]);
const STEEL_DK = sRGB([0.46, 0.48, 0.5]);
const AMBER = sRGB([1, 0.62, 0.1]);

function painted(g, rgb) {
  const n = g.index ? g.toNonIndexed() : g;
  if (n.attributes.uv) n.deleteAttribute('uv');
  const c = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < c.length; i += 3) c.set(rgb, i);
  n.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return n;
}

/**
 * @param {{scene: THREE.Scene, trail: any, ground: any, heights?: any, line?: number}} o
 *   line: the trail line (an index into trail.lines) that is the road;
 *   heights: the natural elevation, to find drops under the road's shelf
 */
export function createRoadside(o) {
  const { scene, trail, ground } = o;
  const only = o.line ?? 0;
  const half = trail.width / 2;

  // road paint has glass beads in it: a little light of its own keeps it readable
  // in the mountain's shade and in the headlights (one material per colour)
  const paintMat = (glow, key) =>
    surfaced(
      new THREE.MeshLambertMaterial({ vertexColors: true, emissive: glow, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }),
      CLS.SIGN,
      { cover: 0.08, key }, // the road is ploughed
    );
  const yellowMat = paintMat(0x4a3604, 'road-paint-y');
  const whiteMat = paintMat(0x3a3a36, 'road-paint-w');
  const railMat = surfaced(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), CLS.SIGN, { cover: 0.25, key: 'road-rail' });
  const postMat = surfaced(new THREE.MeshLambertMaterial({ vertexColors: true }), CLS.SIGN, { cover: 0.5, key: 'road-post' });
  const reflMat = surfaced(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a2400 }), CLS.LIGHT, { cover: 0, key: 'road-refl' });

  // the switchbacks fold several kilometres of road within reach: room for all of their posts
  const posts = new THREE.InstancedMesh(painted(new THREE.BoxGeometry(1, 1, 1), [1, 1, 1]), postMat, 2600);
  const refl = new THREE.InstancedMesh(painted(new THREE.BoxGeometry(1, 1, 1), [1, 1, 1]), reflMat, 700);
  for (const m of [posts, refl]) {
    m.count = 0;
    m.frustumCulled = false;
    m.setColorAt(0, new THREE.Color(1, 1, 1));
    scene.add(m);
  }
  let yellowMesh = null;
  let whiteMesh = null;
  let railMesh = null;

  const mtx = new THREE.Matrix4();
  const qt = new THREE.Quaternion();
  const eu = new THREE.Euler();
  const pv = new THREE.Vector3();
  const sv = new THREE.Vector3();
  const cc = new THREE.Color();
  function put(mesh, x, y, z, yaw, sx, sy, sz, rgb) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    qt.setFromEuler(eu.set(0, yaw, 0));
    mtx.compose(pv.set(x, y, z), qt, sv.set(sx, sy, sz));
    mesh.setMatrixAt(mesh.count, mtx);
    cc.setRGB(rgb[0], rgb[1], rgb[2]);
    mesh.setColorAt(mesh.count, cc);
    mesh.count++;
  }

  const pa = {};
  const pb = {};
  // what paint, rails and posts stand on: the road's own surface m metres along
  // it (bench.js: level across, never under the ground), else the ground
  const H = (x, z, m) => (o.bench && m !== undefined ? o.bench.surface(x, z, ground, m) : ground.height(x, z));
  // the mountain as it was before the road's shelf was cut (bench.js): where it falls away
  const natural = (x, z) => {
    const v = o.heights ? o.heights.sample(x, z, 13) : NaN;
    return v === v ? v : H(x, z);
  };

  function mesh(prev, buf, mat) {
    if (prev) {
      scene.remove(prev);
      prev.geometry.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.nrm, 3));
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  }

  /** A quad strip piece: a→b at offsets o0..o1 across (left of travel positive). */
  function stripe(buf, a, b, o0, o1, lift, rgb) {
    const ax0 = a.x - a.tz * o0;
    const az0 = a.z + a.tx * o0;
    const ax1 = a.x - a.tz * o1;
    const az1 = a.z + a.tx * o1;
    const bx0 = b.x - b.tz * o0;
    const bz0 = b.z + b.tx * o0;
    const bx1 = b.x - b.tz * o1;
    const bz1 = b.z + b.tx * o1;
    const v = [
      [ax0, H(ax0, az0, a.m) + lift, az0],
      [ax1, H(ax1, az1, a.m) + lift, az1],
      [bx0, H(bx0, bz0, b.m) + lift, bz0],
      [bx1, H(bx1, bz1, b.m) + lift, bz1],
    ];
    // counter-clockwise seen from above, so the face points up
    for (const k of [0, 1, 2, 1, 3, 2]) {
      buf.pos.push(...v[k]);
      buf.col.push(...rgb);
      buf.nrm.push(0, 1, 0);
    }
  }

  /** A rail panel between two posts, facing the road. */
  function panel(buf, a, b, off, side) {
    const ax = a.x - a.tz * off;
    const az = a.z + a.tx * off;
    const bx = b.x - b.tz * off;
    const bz = b.z + b.tx * off;
    // on the verge itself, where the posts stand (the road ribbon's verge is drawn there too)
    const ya = H(ax, az, a.m);
    const yb = H(bx, bz, b.m);
    // two bands: the beam's bright face over its shadowed lower fold
    const mid = (RAIL_LO + RAIL_HI) / 2;
    const bands = [
      [RAIL_LO, mid, STEEL_DK],
      [mid, RAIL_HI, STEEL],
    ];
    const nx = a.tz * side; // facing the road
    const nz = -a.tx * side;
    for (const [lo, hi, rgb] of bands) {
      const v = [
        [ax, ya + lo, az],
        [ax, ya + hi, az],
        [bx, yb + lo, bz],
        [bx, yb + hi, bz],
      ];
      for (const k of [0, 2, 1, 1, 2, 3]) {
        buf.pos.push(...v[k]);
        buf.col.push(...rgb);
        buf.nrm.push(nx, 0, nz);
      }
    }
  }

  function build(px, pz) {
    const yellow = { pos: [], col: [], nrm: [] };
    const white = { pos: [], col: [], nrm: [] };
    const rail = { pos: [], col: [], nrm: [] };
    posts.count = 0;
    refl.count = 0;
    const L = trail.lines[only];
    if (L) {
      // the stretch of road within reach: metres along it
      let m0 = Infinity;
      let m1 = -Infinity;
      for (let i = 0; i < L.n; i++) {
        if (Math.hypot(L.xs[i] - px, L.zs[i] - pz) < NEAR) {
          m0 = Math.min(m0, L.ms[Math.max(0, i - 1)]);
          m1 = Math.max(m1, L.ms[Math.min(L.n - 1, i + 1)]);
        }
      }
      if (m0 <= m1) {
        const s0 = Math.floor(m0 / STEP);
        const s1 = Math.ceil(m1 / STEP);
        // samples along the road: centre, tangent, height, and which sides need a rail
        const S = [];
        for (let s = s0; s <= s1; s++) {
          const m = Math.min(L.length, s * STEP);
          const q = trail.pointAt(only, m, {});
          trail.pointAt(only, Math.min(L.length, m + 20), pa);
          trail.pointAt(only, Math.max(0, m - 20), pb);
          // how the road turns, per metre: + toward side +1, - toward side -1
          // (side +1 is offset (-tz, tx): the right of travel, x east and z south)
          const turn = Math.atan2(pa.tx * pb.tz - pa.tz * pb.tx, pa.tx * pb.tx + pa.tz * pb.tz) / 40;
          q.m = m;
          q.y = H(q.x, q.z, m);
          q.rail = [false, false]; // [side +1, side -1]
          for (const [k, side] of [
            [0, 1],
            [1, -1],
          ]) {
            const out = (d) => natural(q.x - q.tz * side * (half + d), q.z + q.tx * side * (half + d));
            const drop = q.y - Math.min(out(5), out(10));
            // the outside of a bend: turning right (turn < 0) puts side -1 outside
            const outside = turn * side > 0 && Math.abs(turn) > HAIRPIN;
            q.rail[k] = drop > DROP || outside;
          }
          S.push(q);
        }
        // long runs: bridge single gaps, drop lone pieces
        for (const k of [0, 1]) {
          for (let i = 1; i + 1 < S.length; i++) if (!S[i].rail[k] && S[i - 1].rail[k] && S[i + 1].rail[k]) S[i].rail[k] = true;
          for (let i = 0; i < S.length; i++) {
            const run = S[i].rail[k] && !(S[i - 1]?.rail[k]) && !(S[i + 1]?.rail[k]);
            if (run) S[i].rail[k] = false;
          }
        }
        for (let i = 0; i < S.length; i++) {
          const a = S[i];
          const b = S[i + 1];
          const near = Math.hypot(a.x - px, a.z - pz) < NEAR;
          if (b && near) {
            // paint, a little wider than life so it holds a character cell a
            // way down the road: two yellow lines down the middle, white edges
            stripe(yellow, a, b, 0.07, 0.25, 0.16, YELLOW);
            stripe(yellow, a, b, -0.25, -0.07, 0.16, YELLOW);
            stripe(white, a, b, half - 0.55, half - 0.3, 0.17, WHITE);
            stripe(white, a, b, -half + 0.3, -half + 0.55, 0.17, WHITE);
          }
          for (const [k, side] of [
            [0, 1],
            [1, -1],
          ]) {
            const off = side * (half + 0.55);
            const x = a.x - a.tz * off;
            const z = a.z + a.tx * off;
            const yaw = Math.atan2(a.tx, a.tz);
            if (a.rail[k]) {
              if (b?.rail[k] && near) panel(rail, a, b, off, side);
              // a post every sample, just behind the beam
              const po = side * (half + 0.72);
              const qx = a.x - a.tz * po;
              const qz = a.z + a.tx * po;
              put(posts, qx, H(qx, qz, a.m) + 0.35, qz, yaw, 0.12, 0.9, 0.12, STEEL_DK);
              if (Math.round(a.m) % DELIN < STEP) put(refl, qx, H(qx, qz, a.m) + 0.72, qz, yaw, 0.09, 0.1, 0.14, AMBER);
            } else if (Math.round(a.m + (side > 0 ? DELIN / 2 : 0)) % DELIN < STEP) {
              // a delineator, the two sides staggered
              put(posts, x, H(x, z, a.m) + 0.5, z, yaw, 0.09, 1.05, 0.06, WHITE);
              put(refl, x, H(x, z, a.m) + 0.92, z, yaw, 0.1, 0.12, 0.08, AMBER);
            }
          }
        }
      }
    }
    yellowMesh = mesh(yellowMesh, yellow, yellowMat);
    whiteMesh = mesh(whiteMesh, white, whiteMat);
    railMesh = mesh(railMesh, rail, railMat);
    for (const m of [posts, refl]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  let bx = NaN;
  let bz = NaN;
  return {
    /** Rebuild around the car once it has moved far enough (or forced). */
    update(px, pz, force = false) {
      if (!force && Math.hypot(px - bx, pz - bz) < 60) return;
      bx = px;
      bz = pz;
      build(px, pz);
    },
    dispose() {
      for (const m of [yellowMesh, whiteMesh, railMesh]) {
        if (!m) continue;
        scene.remove(m);
        m.geometry.dispose();
      }
      for (const m of [posts, refl]) {
        scene.remove(m);
        m.geometry.dispose();
        m.dispose();
      }
      for (const m of [yellowMat, whiteMat, railMat, postMat, reflMat]) m.dispose();
    },
  };
}
