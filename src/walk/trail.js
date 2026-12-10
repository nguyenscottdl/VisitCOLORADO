/* Walk mode: the route on the ground.

   The OSM line (routes.js) becomes two things around the walker:
   - a trodden path (a road on drives): a ribbon a metre and a half wide,
     laid on the drawn ground, class PATH;
   - the guide: the route line itself, a thin line just above the path that
     the walk pass draws as marching dashes in the season's route accent,
     reaching out to the horizon (lifted a little with distance so the coarser
     far terrain can't swallow it).
   Plus the queries the walker needs: nearest point on the route, a point at
   a distance along a line, and "is this spot on the trail" for the flora.

   The path itself is built like a real one: a worn tread that narrows and
   widens, loose edges fading into the ground beside it, patches of gravel,
   mud in the dips and roots across it in the forest, rockier above the tree
   line. After rain, puddles stand in the tread (drawn as water); on snow,
   footprints run along it. Near the walker the trail crew's work shows:
   stones along the edges, log water bars across steep pitches (a row of
   stones above the trees), timber steps on the steepest, and cairns marking
   the way across the tundra. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { CLS, biome, vnoise, hash2 } from './biome.js';
import { lin } from './materials.js';
import { CURVE } from './geo.js';
import { surfaced } from './shading.js';
import { smoothRoad } from './bench.js';

const GRID = 120; // spatial index cell, metres
const NEAR = 700; // ribbon and fine guide within this distance
const DETAIL = 300; // stones, bars, steps and cairns within this distance

const PATH_NOISE = /* glsl */ `
float rmH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rmVn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rmH(i), rmH(i + vec2(1, 0)), f.x), mix(rmH(i + vec2(0, 1)), rmH(i + vec2(1, 1)), f.x), f.y);
}`;

/** The path's material: shading.js's light and weather, plus puddles and footprints. */
function pathMaterial(uSnowPath, cover = 1) {
  const m = surfaced(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), CLS.PATH, { canopy: 1, cover, key: 'path' });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.uniforms.uSnowPath = uSnowPath;
    sh.vertexShader = `attribute float aAlong;
attribute float aAcross;
varying float vAlong;
varying float vAcross;
varying vec2 vXZp;
${sh.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vAlong = aAlong;
      vAcross = aAcross;
      vXZp = position.xz;`,
    );
    sh.fragmentShader = `uniform float uSnowPath;
varying float vAlong;
varying float vAcross;
varying vec2 vXZp;
${PATH_NOISE}
${sh.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // footprints in snow: left, right, left, along the tread
        float rmSnowy = max(uSnowPath, smoothstep(0.3, 0.6, uCover));
        float rmS = vAlong / 0.72;
        float rmSide = mod(floor(rmS), 2.0) * 2.0 - 1.0;
        vec2 rmQ = vec2((fract(rmS) - 0.5) * 0.72 / 0.15, (vAcross - rmSide * 0.17) / 0.065);
        float rmPrint = 1.0 - smoothstep(0.6, 1.0, length(rmQ));
        diffuseColor.rgb *= 1.0 - 0.3 * rmPrint * rmSnowy;
        // puddles in the tread after rain
        float rmPud = rmVn(vXZp * 0.55) * 0.7 + rmVn(vXZp * 1.9) * 0.3;
        float rmPuddle = step(0.35, uWet) * step(0.8 - 0.2 * uWet, rmPud) * step(abs(vAcross), 0.55) * (1.0 - rmSnowy);
        #ifdef USE_FOG
        if (rmPuddle > 0.5) diffuseColor.rgb = fogColor * 0.8;
        #endif`,
      )
      .replace('gl_FragColor.a = uCls;', `gl_FragColor.a = rmPuddle > 0.5 ? ${CLS.WATER}.0 / 20.0 : uCls;`);
  };
  m.customProgramCacheKey = () => 'walk-path';
  return m;
}

/* ---------- the trail crew's work: shapes ---------- */
const fr = (a) => a - Math.floor(a);
function stoneGeo(seed) {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.78 + 0.35 * fr(Math.sin(p.getX(i) * 5.1 + p.getY(i) * 7.7 + p.getZ(i) * 3.3 + seed) * 4375.85);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.6, p.getZ(i) * k);
  }
  const n = g.toNonIndexed();
  n.computeVertexNormals();
  n.deleteAttribute('uv');
  return n;
}
function paintGeo(g, rgb) {
  const n = g.index ? g.toNonIndexed() : g;
  if (n.attributes.uv) n.deleteAttribute('uv');
  const c = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < c.length; i += 3) c.set(rgb.map((v) => v ** 2.2), i);
  n.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return n;
}

/**
 * @param {{scene: THREE.Scene, frame: any, lines: any[], ground: any, heights: any, env: any, drive: boolean}} o
 */
export function createTrail(o) {
  const { scene, frame, ground, heights } = o;
  let env = o.env;
  const width = o.drive ? 7.5 : 1.5;

  const lines = o.lines.map((ln) => {
    const n = ln.pts.length;
    const xs = new Float64Array(n);
    const zs = new Float64Array(n);
    const ms = new Float64Array(n);
    ln.pts.forEach((q, i) => {
      xs[i] = frame.x(q.lon);
      zs[i] = frame.z(q.lat);
      ms[i] = q.m;
    });
    // a drive: the hairpins the simplified line lost put back, every bend a curve (bench.js)
    if (o.drive) return { index: ln.index, name: ln.name, ...smoothRoad(xs, zs) };
    return { index: ln.index, name: ln.name, length: ln.length, n, xs, zs, ms };
  });
  // a drive: a road's own height by metres along it (bench.js), per line; the
  // tread is drawn there, never under the ground, so it lies level across
  const roadH = [];

  const grid = new Map();
  const gk = (i, j) => (i + 50000) * 100003 + (j + 50000);
  lines.forEach((L, li) => {
    for (let i = 0; i < L.n; i++) {
      const k = gk(Math.floor(L.xs[i] / GRID), Math.floor(L.zs[i] / GRID));
      let a = grid.get(k);
      if (!a) grid.set(k, (a = []));
      a.push(li, i);
    }
  });

  /** Nearest point on any line to x/z: { li, line, i, t, x, z, m, d, tx, tz } (t: unit tangent). */
  function nearest(x, z, out = {}) {
    let best = Infinity;
    const ci = Math.floor(x / GRID);
    const cj = Math.floor(z / GRID);
    const tryPt = (li, i) => {
      const L = lines[li];
      for (const s of [i - 1, i]) {
        if (s < 0 || s + 1 >= L.n) continue;
        const ax = L.xs[s];
        const az = L.zs[s];
        const dx = L.xs[s + 1] - ax;
        const dz = L.zs[s + 1] - az;
        const len2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
        const px = ax + dx * t;
        const pz = az + dz * t;
        const d = Math.hypot(x - px, z - pz);
        if (d < best) {
          best = d;
          const len = Math.sqrt(len2);
          Object.assign(out, { li, line: L.index, i: s, t, x: px, z: pz, m: L.ms[s] + (L.ms[s + 1] - L.ms[s]) * t, d, tx: dx / len, tz: dz / len });
        }
      }
    };
    for (let r = 0; r <= 3 && best === Infinity; r++) {
      for (let j = cj - r; j <= cj + r; j++) {
        for (let i = ci - r; i <= ci + r; i++) {
          if (r && Math.abs(i - ci) < r && Math.abs(j - cj) < r) continue;
          const a = grid.get(gk(i, j));
          if (a) for (let k = 0; k < a.length; k += 2) tryPt(a[k], a[k + 1]);
        }
      }
      if (best !== Infinity && r === 0) {
        // the nearest segment may sit in a neighbouring cell
        for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
          const a = grid.get(gk(i, j));
          if (a) for (let k = 0; k < a.length; k += 2) tryPt(a[k], a[k + 1]);
        }
      }
    }
    if (best === Infinity) lines.forEach((L, li) => {
      for (let i = 0; i < L.n; i++) tryPt(li, i);
    });
    return out;
  }

  /** Point at m metres along line li: { x, z, tx, tz }. */
  function pointAt(li, m, out = {}) {
    const L = lines[li];
    m = Math.max(0, Math.min(L.length, m));
    let lo = 0;
    let hi = L.n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (L.ms[mid] <= m) lo = mid;
      else hi = mid;
    }
    const span = L.ms[hi] - L.ms[lo] || 1;
    const t = (m - L.ms[lo]) / span;
    const dx = L.xs[hi] - L.xs[lo];
    const dz = L.zs[hi] - L.zs[lo];
    const len = Math.hypot(dx, dz) || 1;
    out.x = L.xs[lo] + dx * t;
    out.z = L.zs[lo] + dz * t;
    out.tx = dx / len;
    out.tz = dz / len;
    return out;
  }

  const probe = {};
  /** Is x/z on the path itself (or a road's shoulder)? */
  function onTrail(x, z, pad = 0.6) {
    const ci = Math.floor(x / GRID);
    const cj = Math.floor(z / GRID);
    let any = false;
    for (let j = cj - 1; j <= cj + 1 && !any; j++) for (let i = ci - 1; i <= ci + 1 && !any; i++) any = grid.has(gk(i, j));
    if (!any) return false;
    return nearest(x, z, probe).d < width / 2 + pad;
  }

  /* ---------- the path ribbon ---------- */
  const uSnowPath = { value: 0 };
  // a road is ploughed: fresh snow barely settles on it
  const pathMat = pathMaterial(uSnowPath, o.drive ? 0.12 : 1);
  let pathMesh = null;
  const B = {};

  // the tread across: verge, edge, centre, edge, verge (offsets in half-widths, the verge beyond)
  const COLS = [-1, -0.5, 0, 0.5, 1];
  function buildPath(px, pz) {
    const pos = [];
    const col = [];
    const nrm = [];
    const along = [];
    const across = [];
    const base = lin(o.drive ? env.road : env.path);
    const rockC = lin(env.rock);
    const G = {};
    const gc = [0, 0, 0];
    const lift = o.drive ? 0.14 : 0.09;
    const verge = o.drive ? 0.6 : 0.4;
    const winter = env.season === 'winter';
    uSnowPath.value = winter && !o.drive ? 1 : 0;
    lines.forEach((L, li) => {
      let prev = null; // the last cross-section in this run: [[x, y, z, r, g, b, across] × 5]
      for (let s = 0; s + 1 < L.n; s++) {
        const ax = L.xs[s];
        const az = L.zs[s];
        const bx = L.xs[s + 1];
        const bz = L.zs[s + 1];
        const near = Math.min(Math.hypot(ax - px, az - pz), Math.hypot(bx - px, bz - pz));
        if (near > NEAR) {
          prev = null;
          continue;
        }
        const len = Math.hypot(bx - ax, bz - az) || 1;
        const k = Math.max(1, Math.ceil(len / (near < 220 ? 1.5 : 3)));
        const nx = -(bz - az) / len; // left of travel
        const nz = (bx - ax) / len;
        for (let q = prev ? 1 : 0; q <= k; q++) {
          const cx = ax + ((bx - ax) * q) / k;
          const cz = az + ((bz - az) * q) / k;
          const m = L.ms[s] + ((L.ms[s + 1] - L.ms[s]) * q) / k;
          // the tread narrows and widens, and wanders a little
          const wv = vnoise(m / 23 + li * 7.1, 0.5);
          const half = (width / 2) * (o.drive ? 1 : 0.8 + 0.45 * wv);
          const sway = o.drive ? 0 : (vnoise(m / 17 + 3.3, li + 1.7) - 0.5) * 0.35;
          ground.ground(cx, cz, G);
          biome(G.h, G.nx, G.ny, G.nz, cx, cz, env, B);
          lin(B.col, gc);
          // what the tread is made of here
          const n1 = vnoise(m / 7 + li * 13.7, 2.2);
          const rocky = Math.min(1, Math.max(0, (G.h - (B.T - 40)) / 160)) * 0.45;
          let r = base[0];
          let g = base[1];
          let b = base[2];
          r += (rockC[0] - r) * rocky;
          g += (rockC[1] - g) * rocky;
          b += (rockC[2] - b) * rocky;
          let tone = 0.94 + 0.12 * Math.abs(Math.sin(cx * 0.37 + cz * 0.23));
          if (!winter && !o.drive) {
            if (n1 > 0.68) tone *= 1.14; // gravel: paler
            else if (n1 < 0.24) tone *= 0.8; // mud in the dips
            // roots across the tread in the forest
            if (B.fW > 0.4 && hash2(Math.floor(m / 2.6), li * 31 + 7) < 0.22) tone *= 0.66;
          }
          const hr = roadH[li] ? roadH[li](m) : NaN;
          const cur = COLS.map((c) => {
            const off = c === -1 || c === 1 ? c * (half + verge) : c * 2 * half;
            const x = cx + nx * (off + sway);
            const z = cz + nz * (off + sway);
            const isVerge = c === -1 || c === 1;
            const gh = ground.ground(x, z, G).h;
            const y = (isVerge || hr !== hr ? gh : Math.max(gh, hr)) + (isVerge ? 0.025 : c === 0 ? lift - 0.03 : lift);
            // the verge fades into the ground; the centre is worn darker
            const k2 = isVerge ? 0.7 : 0;
            const t = (isVerge ? 1 : c === 0 ? 0.9 : 1.02) * tone;
            return [x, y, z, (r * t) * (1 - k2) + gc[0] * k2, (g * t) * (1 - k2) + gc[1] * k2, (b * t) * (1 - k2) + gc[2] * k2, off, m];
          });
          if (prev) {
            for (let c = 0; c < 4; c++) {
              const A = prev[c];
              const Bq = prev[c + 1];
              const C = cur[c];
              const D = cur[c + 1];
              // wound to face up (counter-clockwise seen from above): the other way
              // round the ribbon was culled as a back face and never drawn
              for (const V of [A, Bq, C, Bq, D, C]) {
                pos.push(V[0], V[1], V[2]);
                col.push(V[3], V[4], V[5]);
                nrm.push(G.nx, G.ny, G.nz);
                across.push(-V[6]);
                along.push(V[7]);
              }
            }
          }
          prev = cur;
        }
      }
    });
    if (pathMesh) {
      scene.remove(pathMesh);
      pathMesh.geometry.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1));
    geo.setAttribute('aAcross', new THREE.Float32BufferAttribute(across, 1));
    pathMesh = new THREE.Mesh(geo, pathMat);
    pathMesh.frustumCulled = false;
    scene.add(pathMesh);
    if (!o.drive) buildDetails(px, pz);
  }

  /* ---------- stones, water bars, steps and cairns ---------- */
  const DET = {
    stone: { geo: paintGeo(stoneGeo(1.7), [1, 1, 1]), cls: CLS.ROCK, n: 1400, sh: { cover: 0.9, canopy: 0.6 } },
    log: { geo: paintGeo(new THREE.CylinderGeometry(1, 1, 1, 6).rotateZ(Math.PI / 2), [0.46, 0.34, 0.24]), cls: CLS.SIGN, n: 260, sh: { cover: 0.9, canopy: 0.8 } },
    step: { geo: paintGeo(new THREE.BoxGeometry(1, 1, 1), [0.5, 0.38, 0.27]), cls: CLS.SIGN, n: 400, sh: { cover: 0.9, canopy: 0.8 } },
    cairn: {
      geo: mergeGeometries([
        paintGeo(stoneGeo(2.1).scale(0.7, 0.7, 0.65).translate(0, 0.25, 0), [0.62, 0.6, 0.57]),
        paintGeo(stoneGeo(3.3).scale(0.5, 0.55, 0.48).translate(0.04, 0.68, 0), [0.56, 0.54, 0.51]),
        paintGeo(stoneGeo(4.9).scale(0.34, 0.42, 0.32).translate(-0.03, 1.02, 0.02), [0.64, 0.62, 0.59]),
      ]),
      cls: CLS.ROCK,
      n: 80,
      sh: { cover: 0.9, canopy: 0.5 },
    },
  };
  for (const d of Object.values(DET)) {
    d.mesh = new THREE.InstancedMesh(d.geo, surfaced(new THREE.MeshLambertMaterial({ vertexColors: true }), d.cls, { ...d.sh, key: `trail-${d.cls}` }), d.n);
    d.mesh.count = 0;
    d.mesh.frustumCulled = false;
    d.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    scene.add(d.mesh);
  }
  const mtx = new THREE.Matrix4();
  const qt = new THREE.Quaternion();
  const eu = new THREE.Euler();
  const pv = new THREE.Vector3();
  const sv = new THREE.Vector3();
  const cc = new THREE.Color();
  const pa = {};
  const pb = {};
  function add(kind, x, y, z, yaw, sx, sy, sz, tilt = 0, rgb = null) {
    const d = DET[kind];
    if (d.mesh.count >= d.n) return;
    qt.setFromEuler(eu.set(tilt, yaw, tilt * 0.6, 'YXZ'));
    mtx.compose(pv.set(x, y, z), qt, sv.set(sx, sy, sz));
    d.mesh.setMatrixAt(d.mesh.count, mtx);
    cc.setRGB(...(rgb || [1, 1, 1]));
    d.mesh.setColorAt(d.mesh.count, cc);
    d.mesh.count++;
  }

  function buildDetails(px, pz) {
    for (const d of Object.values(DET)) d.mesh.count = 0;
    const rock = lin(env.rock);
    const T = env.tree;
    lines.forEach((L, li) => {
      // the stretch of this line within reach: metres along it
      let m0 = Infinity;
      let m1 = -Infinity;
      for (let i = 0; i < L.n; i++) {
        if (Math.hypot(L.xs[i] - px, L.zs[i] - pz) < DETAIL) {
          m0 = Math.min(m0, L.ms[Math.max(0, i - 1)]);
          m1 = Math.max(m1, L.ms[Math.min(L.n - 1, i + 1)]);
        }
      }
      if (m0 > m1) return;
      const grade = (m) => {
        pointAt(li, m - 2, pa);
        pointAt(li, m + 2, pb);
        return Math.abs(ground.height(pb.x, pb.z) - ground.height(pa.x, pa.z)) / 4;
      };
      const side = (m, off, out) => {
        pointAt(li, m, out);
        out.x += -out.tz * off;
        out.z += out.tx * off;
        return out;
      };
      // edge stones, now and then; more of them above the trees
      for (let s = Math.ceil(m0 / 1.6); s * 1.6 < m1; s++) {
        const m = s * 1.6;
        const h1 = hash2(s, li * 17 + 1);
        pointAt(li, m, pa);
        const h = ground.height(pa.x, pa.z);
        if (Math.hypot(pa.x - px, pa.z - pz) > DETAIL) continue;
        const above = h > T + 20;
        if (h1 > (above ? 0.45 : 0.16)) continue;
        const h2 = hash2(s, li * 17 + 2);
        const sgn = h2 < 0.5 ? -1 : 1;
        side(m, sgn * (width / 2 + 0.15 + 0.3 * hash2(s, li * 17 + 3)), pa);
        const sz = 0.12 + 0.24 * hash2(s, li * 17 + 4) ** 2 * (above ? 1.6 : 1);
        const v = 0.85 + 0.3 * h2;
        add('stone', pa.x, ground.height(pa.x, pa.z) - sz * 0.25, pa.z, h1 * 6.3, sz * 1.3, sz, sz * 1.1, 0, [rock[0] * v, rock[1] * v, rock[2] * v]);
      }
      // water bars across steep pitches; timber steps on the steepest
      for (let s = Math.ceil(m0 / 21); s * 21 < m1; s++) {
        const m = s * 21 + 6 * hash2(s, li + 40);
        pointAt(li, m, pa);
        if (Math.hypot(pa.x - px, pa.z - pz) > DETAIL) continue;
        const gr = grade(m);
        if (gr < 0.1 || hash2(s, li + 41) > 0.7) continue;
        const h = ground.height(pa.x, pa.z);
        // a shape's local x axis turned by yaw points along (cos, -sin): atan2(tx, tz) lays it across the tread
        const yaw = Math.atan2(pa.tx, pa.tz) + 0.6; // diagonal, to shed the water off the side
        if (h < T - 20) add('log', pa.x, h + 0.04, pa.z, yaw, width + 0.9, 0.11, 0.11);
        else {
          for (let k = -2; k <= 2; k++) {
            const off = k * (width / 4.2);
            const x = pa.x + Math.cos(yaw) * off;
            const z = pa.z - Math.sin(yaw) * off;
            const sz = 0.16 + 0.08 * hash2(s * 5 + k, li + 43);
            add('stone', x, ground.height(x, z) - 0.02, z, k * 1.7, sz * 1.4, sz * 0.8, sz, 0, [rock[0] * 0.95, rock[1] * 0.95, rock[2] * 0.95]);
          }
        }
      }
      for (let s = Math.ceil(m0 / 1.3); s * 1.3 < m1; s++) {
        const m = s * 1.3;
        pointAt(li, m, pa);
        if (Math.hypot(pa.x - px, pa.z - pz) > DETAIL * 0.7) continue;
        if (grade(m) < 0.24) continue;
        const h = ground.height(pa.x, pa.z);
        const yaw = Math.atan2(pa.tx, pa.tz);
        if (h < T - 20) add('step', pa.x, h + 0.02, pa.z, yaw, width * 0.95, 0.13, 0.22);
        else add('stone', pa.x, h - 0.04, pa.z, yaw, width * 0.42, 0.12, 0.3, 0, [rock[0], rock[1], rock[2]]);
      }
      // cairns across the tundra, every hundred metres or so
      for (let s = Math.ceil(m0 / 95); s * 95 < m1; s++) {
        const m = s * 95 + 20 * hash2(s, li + 60);
        pointAt(li, m, pa);
        if (Math.hypot(pa.x - px, pa.z - pz) > DETAIL) continue;
        if (ground.height(pa.x, pa.z) < T + 30 || hash2(s, li + 61) > 0.75) continue;
        side(m, (hash2(s, li + 62) < 0.5 ? -1 : 1) * (width / 2 + 1.3), pa);
        const sc = 0.85 + 0.4 * hash2(s, li + 63);
        add('cairn', pa.x, ground.height(pa.x, pa.z) - 0.12, pa.z, s * 2.1, sc, sc, sc, 0, [rock[0] * 1.05, rock[1] * 1.05, rock[2] * 1.05]);
      }
    });
    for (const d of Object.values(DET)) {
      d.mesh.instanceMatrix.needsUpdate = true;
      d.mesh.instanceColor.needsUpdate = true;
    }
  }

  /* ---------- the guide line ---------- */
  const guideGeo = new LineSegmentsGeometry();
  const guideMat = new LineMaterial({
    color: 0xffffff,
    vertexColors: true,
    linewidth: 2.2, // render-target px: about one cell
    opacity: CLS.GUIDE / 20, // the walk pass reads this alpha as "guide"
    transparent: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6,
  });
  const guide = new LineSegments2(guideGeo, guideMat);
  guide.frustumCulled = false;
  scene.add(guide);

  function surface(x, z, d) {
    let h = NaN;
    if (d < 950) return ground.height(x, z);
    if (d < 3900) h = heights.sample(x, z, 11);
    else if (d < 15500) h = heights.sample(x, z, 9);
    else h = heights.sample(x, z, 7);
    return h === h ? h : ground.height(x, z);
  }

  function buildGuide(px, pz) {
    const seg = [];
    const colr = [];
    const add = (x1, y1, z1, x2, y2, z2, m) => {
      seg.push(x1, y1, z1, x2, y2, z2);
      const ph = (m / 26) % 1; // dash phase rides in red
      colr.push(ph, 0, 0, ph, 0, 0);
    };
    for (const L of lines) {
      for (let s = 0; s + 1 < L.n; s++) {
        const ax = L.xs[s];
        const az = L.zs[s];
        const bx = L.xs[s + 1];
        const bz = L.zs[s + 1];
        const da = Math.hypot(ax - px, az - pz);
        const db = Math.hypot(bx - px, bz - pz);
        if (Math.min(da, db) > 30000) continue;
        if (Math.min(da, db) < NEAR) {
          const len = Math.hypot(bx - ax, bz - az) || 1;
          const k = Math.max(1, Math.ceil(len / 5));
          let lx = ax;
          let lz = az;
          let ly = ground.height(ax, az) + 0.3;
          for (let q = 1; q <= k; q++) {
            const x = ax + ((bx - ax) * q) / k;
            const z = az + ((bz - az) * q) / k;
            const y = ground.height(x, z) + 0.3;
            add(lx, ly, lz, x, y, z, L.ms[s] + ((L.ms[s + 1] - L.ms[s]) * (q - 0.5)) / k);
            [lx, ly, lz] = [x, y, z];
          }
        } else {
          const ya = surface(ax, az, da) + 0.6 + da * 0.0035 - da * da * CURVE;
          const yb = surface(bx, bz, db) + 0.6 + db * 0.0035 - db * db * CURVE;
          add(ax, ya, az, bx, yb, bz, (L.ms[s] + L.ms[s + 1]) / 2);
        }
      }
    }
    guideGeo.setPositions(seg.length ? seg : [0, -1e5, 0, 0, -1e5, 0]);
    guideGeo.setColors(colr.length ? colr : [0, 0, 0, 0, 0, 0]);
  }

  let bx = NaN;
  let bz = NaN;
  return {
    lines,
    nearest,
    pointAt,
    onTrail,
    width,
    /** Rebuild path and guide around the walker once it has moved far enough (or forced). */
    update(px, pz, force = false) {
      if (!force && Math.hypot(px - bx, pz - bz) < 30) return false;
      bx = px;
      bz = pz;
      buildPath(px, pz);
      buildGuide(px, pz);
      return true;
    },
    setResolution(w, h) {
      guideMat.resolution.set(w, h);
    },
    /** A drive: line li's road is drawn at fn(m), its own height (bench.js). */
    setRoadHeight(li, fn) {
      roadH[li] = fn;
      bx = NaN;
    },
    setEnv(e) {
      env = e;
      bx = NaN;
    },
    dispose() {
      if (pathMesh) {
        scene.remove(pathMesh);
        pathMesh.geometry.dispose();
      }
      pathMat.dispose();
      for (const d of Object.values(DET)) {
        scene.remove(d.mesh);
        d.mesh.material.dispose();
        d.mesh.dispose();
        d.geo.dispose();
      }
      scene.remove(guide);
      guideGeo.dispose();
      guideMat.dispose();
    },
  };
}
