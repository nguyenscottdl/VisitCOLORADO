/* Walk mode: the terrain, as four nested square grids centred on the walker
   (a light clipmap). Each level is 4× coarser than the one inside it and
   reads the matching elevation zoom:

     L0  16 m × 128 →  2 km   z13     L2  256 m × 128 → 33 km   z9
     L1  64 m × 128 →  8 km   z11     L3 1024 m ×  96 → 98 km   z7

   A level's centre snaps to the next level's spacing, so its edge always
   falls on the coarser level's vertices. The coarser level sinks the vertices
   inside that edge (in the vertex shader, so the finer level can move without
   rebuilding the coarser one) and takes the finer level's heights on the edge
   itself, so the seams meet; skirts hide T-junction slivers.

   Vertex colour and land-cover class come from biome.js. Near the walker,
   forest ground turns into forest floor (or snow in winter), because the
   real trees there are 3D (flora.js); further out it keeps the forest class,
   so the pass draws distant stands as tree glyphs, like the route view.

   Lakes: around each "lake" waypoint, the flat DEM surface at the lake's
   level is flood-filled on the 16 m lattice and covered with water (ice in
   winter). The mask doubles as the walker's shoreline and the sound map.

   Baked light: each vertex marches towards the sun (or the moon at night)
   over the grids, so a valley falls into the shadow of its ridge when the
   sun is low, and notes how much sky its hollow sees (ambient occlusion).
   Both ride in a vertex attribute and dim only the direct and the sky light
   respectively; the nearest grid's shadows also go into a small map
   (shading.js uSunMap) for the trees, grass and path standing on it. */

import * as THREE from 'three';
import { LATTICE, CURVE } from './geo.js';
import { biome, CLS } from './biome.js';
import { classed, lin } from './materials.js';
import { U, SHADE_PARS, shadeSun } from './shading.js';

const LEVELS = [
  { step: 16, n: 128, zoom: 13 },
  { step: 64, n: 128, zoom: 11 },
  { step: 256, n: 128, zoom: 9 },
  { step: 1024, n: 96, zoom: 7 },
];
export const NEAR_HALF = (LEVELS[0].step * LEVELS[0].n) / 2; // 1,024 m

function terrainMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const u = {
    uHole: { value: new THREE.Vector4(0, 0, 0, 0) },
    uCurve: { value: CURVE },
    uFloorDist: { value: 0 },
    // the outermost ring's half-width, less the snap it may be off centre by
    uEdge: { value: (LEVELS.at(-1).step * LEVELS.at(-1).n) / 2 - LEVELS.at(-1).step * 4 },
    uFloorCol: { value: new THREE.Vector3(0.1, 0.1, 0.1) },
    uFloorCls: { value: CLS.MEADOW },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, U);
    sh.vertexShader = `attribute float cls;
attribute float hFine;
attribute vec2 lit;
uniform vec4 uHole;
uniform float uCurve;
varying float vCls;
varying float vDist;
varying vec2 vXZ;
varying vec2 vLitT;
varying float vUpT;
${sh.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        // inside the finer level: sink out of the way; on its edge: meet its heights
        vec2 dh = abs(position.xz - uHole.xy);
        float m = max(dh.x, dh.y);
        if (uHole.z > 0.0 && m < uHole.z + 0.5) transformed.y = m < uHole.z - 0.5 ? hFine - uHole.w : hFine;
        vec2 dc = position.xz - cameraPosition.xz;
        vDist = length(dc);
        vXZ = position.xz;
        transformed.y -= dot(dc, dc) * uCurve;
        vCls = cls;
        vLitT = lit;
        vUpT = normal.y;
      }`,
    );
    sh.fragmentShader = `uniform float uFloorDist;
uniform float uEdge;
uniform vec3 uFloorCol;
uniform float uFloorCls;
varying float vCls;
varying float vDist;
varying vec2 vXZ;
varying vec2 vLitT;
varying float vUpT;
${SHADE_PARS}
${sh.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float rmC = floor(vCls + 0.5);
        if (rmC > 4.5 && rmC < 5.5) {
          // forest ground near the walker: the 3D trees stand on forest floor
          float jit = (fract(sin(dot(floor(vXZ / 12.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 90.0;
          if (vDist + jit < uFloorDist) {
            diffuseColor.rgb = uFloorCol;
            rmC = uFloorCls;
          }
        }
        // fresh snow settles on the flatter ground (the far forest only frosts); rain darkens it
        float rmSnowK = uCover * smoothstep(0.8, 0.94, vUpT) * (rmC == ${CLS.WATER}.0 ? 0.0 : rmC == ${CLS.FOREST}.0 ? 0.35 : 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb * (rmC == ${CLS.SNOW}.0 ? 1.0 : 1.0 - 0.3 * uWet), vec3(0.86, 0.89, 0.93), rmSnowK);
        if (rmSnowK > 0.5) rmC = ${CLS.SNOW}.0;
        // the baked shadow of the mountains, and the trees' near the walker
        float rmSun = mix(1.0, vLitT.x * rmMap(uCanopy, uCanopyBox, vXZ), uShadowK);`,
      )
      .replace(
        '#include <aomap_fragment>',
        `reflectedLight.indirectDiffuse *= vLitT.y;
        #include <aomap_fragment>`,
      )
      .replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
        // the haze, and a fade to it before the outermost ring ends, so that from
        // a summit the ground runs out into haze rather than at a hard rim
        float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        fogFactor = max(fogFactor, smoothstep(uEdge * 0.5, uEdge * 0.9, vDist));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
        if (fogFactor > 0.9) rmC = ${CLS.SKY}.0; // lost in the haze: drawn like sky, without glyphs
        #endif`,
      )
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a = rmC / 20.0;');
    sh.fragmentShader = shadeSun(sh.fragmentShader, 'rmSun');
  };
  m.customProgramCacheKey = () => 'walk-terrain';
  return m;
}

function gridIndex(n) {
  const N = n + 1;
  const idx = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * N + i;
      const b = a + 1;
      const c = a + N;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  // skirts: the perimeter, in order, then a copy hanging below it
  const ring = [];
  for (let i = 0; i <= n; i++) ring.push(i);
  for (let j = 1; j <= n; j++) ring.push(j * N + n);
  for (let i = n - 1; i >= 0; i--) ring.push(n * N + i);
  for (let j = n - 1; j >= 1; j--) ring.push(j * N);
  const base = N * N;
  for (let r = 0; r < ring.length; r++) {
    const p = ring[r];
    const q = ring[(r + 1) % ring.length];
    const p2 = base + r;
    const q2 = base + ((r + 1) % ring.length);
    idx.push(p, p2, q, q, p2, q2);
  }
  return { idx, ring };
}

/**
 * @param {{heights: any, ground: any, scene: THREE.Scene, env: any, fallbackH: number}} o
 */
export function createTerrain(o) {
  const { heights, ground, scene } = o;
  let env = o.env;
  const levels = LEVELS.map((cfg, k) => {
    const N = cfg.n + 1;
    const { idx, ring } = gridIndex(cfg.n);
    const count = N * N + ring.length;
    const geo = new THREE.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('cls', new THREE.BufferAttribute(new Float32Array(count), 1));
    geo.setAttribute('hFine', new THREE.BufferAttribute(new Float32Array(count), 1));
    geo.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(count * 2).fill(1), 2));
    const mat = terrainMaterial();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = -k; // near first: cheaper overdraw
    scene.add(mesh);
    return { k, cfg, N, ring, geo, mat, mesh, cx: NaN, cz: NaN, half: (cfg.step * cfg.n) / 2, dirty: true, builtAt: 0, H: null, x0: 0, z0: 0, litWith: 0 };
  });

  const B = {}; // biome scratch
  const fb = (v) => (v === v ? v : o.fallbackH);

  /* ---------- baked light ---------- */
  const light = { x: 0.5, z: 0.3, tan: 0.8, on: true }; // horizontal unit towards the light, tan(elevation)
  const sunMapData = new Uint8Array((LEVELS[0].n + 1) ** 2 * 4).fill(255);
  const sunMap = new THREE.DataTexture(sunMapData, LEVELS[0].n + 1, LEVELS[0].n + 1);
  sunMap.minFilter = THREE.LinearFilter;
  sunMap.magFilter = THREE.LinearFilter;
  sunMap.needsUpdate = true;
  U.uSunMap.value = sunMap;

  /** Height at x/z from the finest built level at or above kMin (NaN outside them all). */
  function hAt(x, z, kMin) {
    for (let k = kMin; k < levels.length; k++) {
      const L = levels[k];
      if (!L.H) continue;
      const s = L.cfg.step;
      const gx = (x - L.x0) / s;
      const gz = (z - L.z0) / s;
      const n = L.cfg.n;
      if (gx < 0 || gz < 0 || gx >= n || gz >= n) continue;
      const i = gx | 0;
      const j = gz | 0;
      const fx = gx - i;
      const fz = gz - j;
      const N = L.N;
      const H = L.H;
      const a = H[j * N + i];
      const b = H[j * N + i + 1];
      const c = H[(j + 1) * N + i];
      const d = H[(j + 1) * N + i + 1];
      return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz;
    }
    return NaN;
  }

  /** Sun (or moon) visibility and sky openness for every vertex of a level. */
  function bake(L) {
    const { cfg, N, k } = L;
    const { step, n } = cfg;
    const H = L.H;
    const lit = L.geo.attributes.lit.array;
    const nrm = L.geo.attributes.normal.array;
    const ss = (a, b, x) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const v = j * N + i;
        const x = L.x0 + i * step;
        const z = L.z0 + j * step;
        const h0 = H[v] + 2;
        // shadow: the steepest rise towards the light, out to 30 km
        let vis = 1;
        if (light.on) {
          let maxT = -Infinity;
          for (let d = step * 0.9; d < 30000; d *= 1.32) {
            const h = hAt(x + light.x * d, z + light.z * d, k);
            if (h !== h) break;
            const t = (h - d * d * CURVE - h0) / d;
            if (t > maxT) {
              maxT = t;
              if (maxT > light.tan + 0.06) break;
            }
          }
          vis = ss(-0.05, 0.05, light.tan - maxT);
        } else vis = 0;
        // sky openness: hollows see less sky, so their ambient light is dimmer
        let sum = 0;
        let cnt = 0;
        for (const [di, dj] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]]) {
          const a = i + di;
          const b = j + dj;
          if (a < 0 || b < 0 || a > n || b > n) continue;
          sum += H[b * N + a];
          cnt++;
        }
        const conc = cnt ? (sum / cnt - H[v]) / (2 * step) : 0;
        const ao = (1 - Math.min(0.42, Math.max(0, conc * 1.1))) * (0.8 + 0.2 * nrm[v * 3 + 1]);
        lit[v * 2] = vis;
        lit[v * 2 + 1] = ao;
      }
    }
    // skirts copy their edge
    const base = N * N;
    for (let r = 0; r < L.ring.length; r++) {
      const p = L.ring[r];
      lit[(base + r) * 2] = lit[p * 2];
      lit[(base + r) * 2 + 1] = lit[p * 2 + 1];
    }
    L.geo.attributes.lit.needsUpdate = true;
    L.litWith = levels.filter((q) => q.H).length;
    if (k === 0) {
      for (let v = 0; v < N * N; v++) sunMapData[v * 4] = Math.round(lit[v * 2] * 255);
      sunMap.needsUpdate = true;
      U.uSunBox.value.set(L.x0 - step / 2, L.z0 - step / 2, 1 / (N * step), 1);
    }
  }

  function build(L, cx, cz) {
    const { cfg, N, ring, geo, k } = L;
    const { step, n, zoom } = cfg;
    const pos = geo.attributes.position.array;
    const nrm = geo.attributes.normal.array;
    const col = geo.attributes.color.array;
    const cls = geo.attributes.cls.array;
    const hf = geo.attributes.hFine.array;
    const x0 = cx - (n / 2) * step;
    const z0 = cz - (n / 2) * step;
    const H = new Float32Array(N * N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const x = x0 + i * step;
        const z = z0 + j * step;
        let h;
        if (k === 0) h = ground.at(Math.round(x / LATTICE), Math.round(z / LATTICE));
        else h = fb(heights.sample(x, z, zoom));
        H[j * N + i] = h;
        const v = j * N + i;
        pos[v * 3] = x;
        pos[v * 3 + 1] = h;
        pos[v * 3 + 2] = z;
        if (k === 0) hf[v] = h;
        else if (k === 1) hf[v] = ground.at(Math.round(x / LATTICE), Math.round(z / LATTICE));
        else hf[v] = fb(heights.sample(x, z, LEVELS[k - 1].zoom));
      }
    }
    const tmp = [0, 0, 0];
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const v = j * N + i;
        const hx = (H[j * N + Math.min(n, i + 1)] - H[j * N + Math.max(0, i - 1)]) / ((Math.min(n, i + 1) - Math.max(0, i - 1)) * step);
        const hz = (H[Math.min(n, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i]) / ((Math.min(n, j + 1) - Math.max(0, j - 1)) * step);
        const inv = 1 / Math.hypot(hx, 1, hz);
        const nx = -hx * inv;
        const ny = inv;
        const nz = -hz * inv;
        nrm[v * 3] = nx;
        nrm[v * 3 + 1] = ny;
        nrm[v * 3 + 2] = nz;
        biome(H[v], nx, ny, nz, pos[v * 3], pos[v * 3 + 2], env, B);
        lin(B.col, tmp);
        col[v * 3] = tmp[0];
        col[v * 3 + 1] = tmp[1];
        col[v * 3 + 2] = tmp[2];
        cls[v] = B.cls;
      }
    }
    // skirts hang below the outer edge
    const base = N * N;
    const drop = step * 3;
    for (let r = 0; r < ring.length; r++) {
      const p = ring[r];
      const s = base + r;
      pos[s * 3] = pos[p * 3];
      pos[s * 3 + 1] = pos[p * 3 + 1] - drop;
      pos[s * 3 + 2] = pos[p * 3 + 2];
      hf[s] = pos[s * 3 + 1];
      for (let c = 0; c < 3; c++) {
        nrm[s * 3 + c] = nrm[p * 3 + c];
        col[s * 3 + c] = col[p * 3 + c];
      }
      cls[s] = cls[p];
    }
    for (const a of ['position', 'normal', 'color', 'cls', 'hFine']) geo.attributes[a].needsUpdate = true;
    L.cx = cx;
    L.cz = cz;
    L.H = H;
    L.x0 = x0;
    L.z0 = z0;
    bake(L);
    L.dirty = false;
    L.builtAt = performance.now();
    L.mesh.visible = true;
    L.relight = false;
    // finer levels baked before this one existed missed its ridges: bake them again soon
    const built = levels.filter((q) => q.H).length;
    for (const q of levels) if (q.k < k && q.litWith < built) q.relight = true;
    // the next level out makes room for this one
    const out = levels[k + 1];
    if (out) out.mat.userData.u.uHole.value.set(cx, cz, L.half, out.cfg.step * 3);
  }

  const snapOf = (k) => (LEVELS[k + 1] ? LEVELS[k + 1].step : LEVELS[k].step * 4);
  const snap = (v, s) => Math.round(v / s) * s;

  /* ---------- lakes ---------- */
  const lakes = []; // { poi, built, mesh, level, cells: Set, pts: [x,z][] }
  const waterMat = classed(new THREE.MeshBasicMaterial({ color: 0xffffff }), CLS.WATER, { curve: true });
  const lk = (i, j) => (i + 60000) * 131072 + (j + 60000);

  function addLake(poi) {
    lakes.push({ poi, built: false, mesh: null, cells: new Set(), pts: [], tries: 0 });
    heights.need(poi.x, poi.z, 1600, 13);
  }

  function buildLake(L) {
    const S = LATTICE;
    const ci = Math.round(L.poi.x / S);
    const cj = Math.round(L.poi.z / S);
    const R = 125; // lattice steps: 2 km
    const at = (i, j) => ground.at(i, j);
    const flat = (i, j) => {
      const h = at(i, j);
      return Math.abs(h - at(i + 1, j)) < 0.3 && Math.abs(h - at(i - 1, j)) < 0.3 && Math.abs(h - at(i, j + 1)) < 0.3 && Math.abs(h - at(i, j - 1)) < 0.3;
    };
    // seed: a flat node near the waypoint, at the published lake level when there is one
    const target = L.poi.ft ? L.poi.ft * 0.3048 : null;
    let seed = null;
    let best = Infinity;
    for (let dj = -16; dj <= 16; dj++) {
      for (let di = -16; di <= 16; di++) {
        if (di * di + dj * dj > 256 || !flat(ci + di, cj + dj)) continue;
        const h = at(ci + di, cj + dj);
        const score = target != null && Math.abs(h - target) < 15 ? Math.abs(h - target) * 4 + Math.hypot(di, dj) : Math.hypot(di, dj) + (target != null ? 60 : 0);
        if (score < best) [best, seed] = [score, [ci + di, cj + dj, h]];
      }
    }
    if (!seed) return false;
    const level = seed[2];
    const seen = new Set([lk(seed[0], seed[1])]);
    const stack = [[seed[0], seed[1]]];
    while (stack.length && seen.size < 60000) {
      const [i, j] = stack.pop();
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        if (Math.abs(a - ci) > R || Math.abs(b - cj) > R) continue;
        const key = lk(a, b);
        if (seen.has(key)) continue;
        if (Math.abs(at(a, b) - level) < 0.7) {
          seen.add(key);
          stack.push([a, b]);
        }
      }
    }
    if (seen.size < 6) return false; // a dry flat, not a lake
    // one quad per lattice square touching the water
    const quads = new Set();
    for (const key of seen) {
      const i = Math.floor(key / 131072) - 60000;
      const j = (key % 131072) - 60000;
      for (const [a, b] of [[i, j], [i - 1, j], [i, j - 1], [i - 1, j - 1]]) quads.add(lk(a, b));
      L.pts.push([i * S, j * S]);
    }
    const pos = [];
    const y = level + 0.35;
    for (const key of quads) {
      const i = Math.floor(key / 131072) - 60000;
      const j = (key % 131072) - 60000;
      const x0 = i * S;
      const z0 = j * S;
      pos.push(x0, y, z0, x0, y, z0 + S, x0 + S, y, z0, x0 + S, y, z0, x0, y, z0 + S, x0 + S, y, z0 + S);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    L.mesh = new THREE.Mesh(geo, waterMat);
    L.mesh.frustumCulled = false;
    scene.add(L.mesh);
    L.cells = seen;
    L.level = level;
    L.built = true;
    return true;
  }

  function paintWater() {
    lin(env.water, waterMat.color);
    waterMat.userData.uCls.value = (env.frozen ? CLS.SNOW : CLS.WATER) / 20;
  }
  paintWater();

  function paintFloor() {
    for (const L of levels) {
      const u = L.mat.userData.u;
      const c = lin(env.floor);
      u.uFloorCol.value.set(c[0], c[1], c[2]);
      u.uFloorCls.value = env.season === 'winter' ? CLS.SNOW : CLS.MEADOW;
    }
  }
  paintFloor();

  let lastLakeTry = 0;
  return {
    levels,
    lakes,
    addLake,
    /** Keep the grids around the walker; at most one level rebuilt per call. */
    update(px, pz, now, floorDist) {
      for (const L of levels) L.mat.userData.u.uFloorDist.value = floorDist;
      for (let k = 0; k < levels.length; k++) {
        const L = levels[k];
        const s = snapOf(k);
        const cx = snap(px, s);
        const cz = snap(pz, s);
        const moved = cx !== L.cx || cz !== L.cz;
        if (moved || (L.dirty && now - L.builtAt > 400)) {
          build(L, cx, cz);
          return k;
        }
      }
      // the light moved, or a coarser level arrived: bake one level again (no rebuild)
      for (const L of levels) {
        if (L.relight && L.H) {
          L.relight = false;
          bake(L);
          return L.k;
        }
      }
      if (now - lastLakeTry > 700) {
        lastLakeTry = now;
        for (const L of lakes) {
          if (L.built || L.tries > 3) continue;
          if (!heights.need(L.poi.x, L.poi.z, 1600, 13)) continue;
          L.tries++;
          buildLake(L);
          break;
        }
      }
      return -1;
    },
    /** A tile at zoom z arrived: levels that read it (or fell back past it) rebuild. */
    tileLoaded(z) {
      levels.forEach((L, k) => {
        if (L.cfg.zoom >= z || (k > 0 && LEVELS[k - 1].zoom === z)) L.dirty = true;
      });
      if (z === 13) for (const L of lakes) if (!L.built) L.tries = 0;
    },
    setEnv(e) {
      env = e;
      for (const L of levels) L.dirty = true;
      for (const L of levels) L.builtAt = 0;
      paintWater();
      paintFloor();
    },
    /** The light moved (theme, sun or moon): bake again, nearest level first. */
    setLight(dir) {
      const hl = Math.hypot(dir.x, dir.z) || 1e-4;
      const next = { x: dir.x / hl, z: dir.z / hl, tan: dir.y / hl, on: dir.y > 0.01 };
      if (Math.abs(next.x - light.x) + Math.abs(next.z - light.z) + Math.abs(next.tan - light.tan) < 1e-3 && next.on === light.on) return;
      Object.assign(light, next);
      for (const L of levels) L.relight = true;
    },
    /** Baked sun visibility (0..1) at x/z on the nearest grid, for things standing there. */
    sunAt(x, z) {
      const L = levels[0];
      if (!L.H) return 1;
      const s = L.cfg.step;
      const i = Math.round((x - L.x0) / s);
      const j = Math.round((z - L.z0) / s);
      if (i < 0 || j < 0 || i > L.cfg.n || j > L.cfg.n) return 1;
      return L.geo.attributes.lit.array[(j * L.N + i) * 2];
    },
    /** Is local x/z on open water? (frozen lakes are walkable) */
    isWater(x, z) {
      if (env.frozen) return false;
      const key = lk(Math.round(x / LATTICE), Math.round(z / LATTICE));
      return lakes.some((L) => L.built && L.cells.has(key));
    },
    /** Nearest lake water to x/z: { x, y, z, d } (d = Infinity when there is none). */
    waterNearest(x, z, out = {}) {
      out.d = Infinity;
      for (const L of lakes) {
        if (!L.built) continue;
        const pts = L.pts;
        const stepI = Math.max(1, Math.floor(pts.length / 400));
        for (let i = 0; i < pts.length; i += stepI) {
          const d = Math.hypot(pts[i][0] - x, pts[i][1] - z);
          if (d < out.d) Object.assign(out, { d, x: pts[i][0], z: pts[i][1], y: L.level });
        }
      }
      return out;
    },
    get ready() {
      return levels.every((L) => L.mesh.visible);
    },
    dispose() {
      for (const L of levels) {
        scene.remove(L.mesh);
        L.geo.dispose();
        L.mat.dispose();
      }
      for (const L of lakes) {
        if (!L.mesh) continue;
        scene.remove(L.mesh);
        L.mesh.geometry.dispose();
      }
      waterMat.dispose();
    },
  };
}
