/* 3D ASCII terrain for a route: three.js + 3d-tiles-renderer.

   Data: Google Photorealistic 3D Tiles when a Map Tiles API key is set
   (VITE_GOOGLE_MAPS_KEY at build time, or localStorage "rm-gmaps-key" for local
   testing). Without a key — or if Google refuses it — open elevation data
   (Mapzen Terrain Tiles on AWS), shaded by altitude and slope.

   Both sources are reoriented so the route's focus point sits at the origin
   with +Y up, then drawn through the ASCII post-pass. Loaded lazily, only when
   a route's detail view opens. */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { TilesRenderer } from '3d-tiles-renderer/three';
import {
  ReorientationPlugin,
  TerrariumMeshPlugin,
  GLTFExtensionsPlugin,
  TileCompressionPlugin,
  UnloadTilesPlugin,
} from '3d-tiles-renderer/three/plugins';
import { GoogleCloudAuthPlugin } from '3d-tiles-renderer/core/plugins';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { AsciiPass, ROUTE_ALPHA, LINE_SCALE } from './ascii-pass.js';
import { elev } from '../modules/units.js';
import { routeLines } from '../modules/routes.js';

const DEG = THREE.MathUtils.DEG2RAD;
const FT = 0.3048;
const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const DRACO = 'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/libs/draco/gltf/';
// Google requires its logo beside Photorealistic 3D Tiles. Put the official file here
// (Google Maps Platform attribution guidelines); until then a text mark is shown.
const GOOGLE_LOGO = 'Assets/Icons/google-maps-logo.png';
const GOOGLE_TIMEOUT = 15000;
// Bare elevation is drawn with a mild vertical exaggeration so peaks read at
// ASCII resolution. Labels keep true elevations; Google's meshes are not scaled.
const TERRAIN_EXAG = 1.25;
const CLEARANCE = 150; // metres the orbit camera keeps above the ground

/* The route itself: OSM geometry (Assets/Data/routes.json, via routes.js),
   densified so a straight stretch cannot cut through a ridge, then draped onto
   whatever surface is loaded, a few points per frame. */
const ROUTE_LIFT = 22; // metres above the drawn surface
const ROUTE_PERIOD = 9; // seconds for the tracer to run the route
const FLY_MS = 800; // focusPoint() camera move
// [day, night] accents per season: strong against green, rock and snow alike
const ROUTE_COLOURS = {
  autumn: ['#c2410c', '#fb923c'],
  winter: ['#1d4ed8', '#7dd3fc'],
  spring: ['#be185d', '#f9a8d4'],
  summer: ['#0369a1', '#38bdf8'],
};
// land cover per season (sRGB). snow: metres the snowline moves; treeSnow:
// how much snow the forest holds; aspen: share of the lower forest turned gold
const SEASON_TERRAIN = {
  summer: { meadow: [0.55, 0.72, 0.38], forest: [0.16, 0.4, 0.22], tundra: [0.52, 0.62, 0.38], snow: 250, treeSnow: 0, aspen: 0 },
  spring: { meadow: [0.68, 0.82, 0.5], forest: [0.2, 0.44, 0.26], tundra: [0.6, 0.6, 0.46], snow: -500, treeSnow: 0, aspen: 0 },
  autumn: { meadow: [0.8, 0.64, 0.34], forest: [0.22, 0.38, 0.22], tundra: [0.68, 0.5, 0.34], snow: 100, treeSnow: 0, aspen: 0.55 },
  winter: { meadow: [0.93, 0.95, 0.97], forest: [0.13, 0.27, 0.2], tundra: [0.9, 0.93, 0.96], snow: -1600, treeSnow: 0.35, aspen: 0 },
};
const season = () => document.documentElement.dataset.season || 'summer';

export function googleMapsKey() {
  let key = '';
  try {
    key = import.meta.env?.VITE_GOOGLE_MAPS_KEY || '';
  } catch {
    /* not built by Vite */
  }
  if (!key) {
    try {
      key = localStorage.getItem('rm-gmaps-key') || '';
    } catch {
      /* storage blocked */
    }
  }
  return key.trim();
}

/* Altitude/slope colouring for the elevation meshes. The terrain plugin
   raises its flat tiles in the vertex shader (displacementMap) and shades
   relief with a bumpMap of the same heights, so its material is patched in
   place rather than replaced. Steepness comes from the bump-perturbed normal,
   altitude from the displaced position. Colours are sRGB, linearised here;
   the ASCII pass converts back. Scene up is +Y (ReorientationPlugin). */
function patchTerrainMaterial(m, uniforms) {
  if (m.userData.rmTerrain) return;
  m.userData.rmTerrain = true;
  const inner = m.onBeforeCompile;
  m.color.set(0xffffff);
  if ('roughness' in m) m.roughness = 1;
  if ('metalness' in m) m.metalness = 0;
  m.onBeforeCompile = (sh, r) => {
    inner?.call(m, sh, r);
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = `varying vec3 vRmPos;\n${sh.vertexShader}`.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vRmPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    );
    sh.fragmentShader = `uniform float uBase;
uniform float uTree;
uniform float uExag;
uniform vec3 uMeadow;
uniform vec3 uForest;
uniform vec3 uTundra;
uniform float uSnowShift;
uniform float uTreeSnow;
uniform float uAspen;
varying vec3 vRmPos;
${sh.fragmentShader}`
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float rmClass;
        {
          float alt = (vRmPos.y + uBase) / uExag;
          vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float steep = 1.0 - clamp(dot(normal, upV), 0.0, 1.0);
          vec3 rock = vec3(0.55, 0.52, 0.49);
          vec3 snow = vec3(0.97, 0.98, 0.99);
          float fW = smoothstep(uTree - 1250.0, uTree - 1050.0, alt) * (1.0 - smoothstep(uTree - 60.0, uTree + 60.0, alt));
          float rW = max(smoothstep(uTree + 160.0, uTree + 320.0, alt), smoothstep(0.45, 0.65, steep));
          vec3 col = mix(uMeadow, uForest, smoothstep(uTree - 1250.0, uTree - 1050.0, alt));
          // autumn: aspen stands turn the lower forest gold, in patches a couple of hundred metres across
          float stand = fract(sin(dot(floor(vRmPos.xz / 220.0), vec2(12.9898, 78.233))) * 43758.5453);
          col = mix(col, vec3(0.86, 0.6, 0.16), uAspen * step(0.5, stand) * fW * (1.0 - smoothstep(uTree - 700.0, uTree - 400.0, alt)));
          col = mix(col, uTundra, smoothstep(uTree - 60.0, uTree + 60.0, alt));
          col = mix(col, rock, smoothstep(uTree + 160.0, uTree + 320.0, alt));
          col = mix(col, rock * 0.78, smoothstep(0.45, 0.65, steep));
          float snowAt = uTree + uSnowShift;
          float snowAmt = smoothstep(snowAt + 380.0, snowAt + 560.0, alt) * (1.0 - smoothstep(0.35, 0.55, steep));
          snowAmt *= 1.0 - fW * (1.0 - uTreeSnow); // forest stays dark under snow, frosted at most
          col = mix(col, snow, snowAmt);
          diffuseColor.rgb *= pow(col, vec3(2.2));
          // land cover for the ASCII pass, in fifths: 1 snow, 2 rock, 3 meadow/tundra, 4 forest
          rmClass = snowAmt > 0.5 ? 0.2 : rW > 0.5 ? 0.4 : fW > 0.5 && steep < 0.45 ? 0.8 : 0.6;
        }`,
      )
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n        gl_FragColor.a = rmClass;');
  };
  m.customProgramCacheKey = () => `rm-terrain-${m.type}`;
  m.needsUpdate = true;
}

/**
 * @param {HTMLElement} host positioned container to fill
 * @param {object} route tours.json entry with a `view3d` block
 * @param {{onReady?: (mode: string) => void, onFail?: (err: unknown) => void,
 *          onPick?: (at: {line: number, p: number, lat: number, lon: number}) => void}} [cb]
 *        onPick: a click (not a drag) on or near the route line
 */
export function createRoute3D(host, route, cb = {}) {
  const v = route.view3d;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const key = googleMapsKey();

  const root = document.createElement('div');
  root.className = 'route3d';
  root.innerHTML = `
    <canvas class="route3d__canvas" data-cursor="Drag"></canvas>
    <div class="route3d__marks" aria-hidden="true"></div>
    <p class="route3d__status mono" role="status">3D · loading terrain…</p>
    <p class="route3d__credit mono"></p>`;
  host.appendChild(root);
  const canvas = root.querySelector('canvas');
  const marksEl = root.querySelector('.route3d__marks');
  const statusEl = root.querySelector('.route3d__status');
  const creditEl = root.querySelector('.route3d__credit');
  canvas.setAttribute('aria-label', `3D view of ${route.title}`);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  const pass = new AsciiPass(renderer);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 2, 30, v.distance * 5);
  const paper = () => getComputedStyle(document.documentElement).getPropertyValue('--paper').trim() || '#eef2ec';
  scene.fog = new THREE.Fog(paper(), v.distance * 0.85, v.distance * 3.2);
  // low ambient + strong low sun = hard hillshade, which the ASCII ramp needs
  const hemi = new THREE.HemisphereLight(0xffffff, 0x3a4a3f, 0.55);
  const sun = new THREE.DirectionalLight(0xfff3dc, 3.2);
  scene.add(hemi, sun, sun.target);

  const terrainUniforms = {
    uBase: { value: v.height },
    uTree: { value: v.treeline ?? 3500 },
    uExag: { value: 1 },
    uMeadow: { value: new THREE.Vector3() },
    uForest: { value: new THREE.Vector3() },
    uTundra: { value: new THREE.Vector3() },
    uSnowShift: { value: 0 },
    uTreeSnow: { value: 0 },
    uAspen: { value: 0 },
  };

  let tiles = null;
  let mode = '';
  let models = 0;
  let ready = false;
  let failed = false;
  let disposed = false;
  let startedAt = 0;
  let firstModelAt = 0;
  let marks = [];
  let creditKey = '';
  let exag = 1;
  let routeData = null; // routeLines(): { from, to, lines: [{ index, name, pts }] } once routes.json arrives
  let trace = null; // the draped line, rebuilt with the tiles
  let terrainPlugin = null; // elevation mode only
  const up = new THREE.Vector3(0, 1, 0);

  /** Local scene position of a lat/lon/height (true metres; exaggeration applied here). */
  const local = (lat, lon, h, out = new THREE.Vector3()) => {
    tiles.ellipsoid.getCartographicToPosition(lat * DEG, lon * DEG, h * exag, out);
    return out.applyMatrix4(tiles.group.matrixWorld);
  };

  /* Scene position of the ground as drawn at lat/lon, or null where nothing is
     loaded yet. Elevation tiles are raised on the GPU (a displacement map), so
     their geometry is flat and a ray would miss them: read their height grids
     instead. Google's meshes are real geometry, so a ray finds those. */
  const rayFrom = new THREE.Vector3();
  function groundAt(lat, lon, out) {
    if (terrainPlugin) {
      const h = terrainPlugin.sampleCartographicElevation(lat * DEG, lon * DEG); // metres × exaggeration
      return h == null ? null : local(lat, lon, h / exag, out);
    }
    local(lat, lon, 0, rayFrom).addScaledVector(up, 20000);
    ray.set(rayFrom, down.copy(up).negate());
    ray.far = 40000;
    const hit = ray.intersectObject(tiles.group, true)[0];
    return hit ? out.copy(hit.point) : null;
  }

  function build(useGoogle) {
    if (tiles) {
      scene.remove(tiles.group);
      tiles.dispose();
    }
    models = 0;
    firstModelAt = 0;
    startedAt = performance.now();
    mode = useGoogle ? 'google' : 'terrain';
    exag = useGoogle ? 1 : TERRAIN_EXAG;
    terrainPlugin = null;
    terrainUniforms.uBase.value = v.height * exag;
    terrainUniforms.uExag.value = exag;
    tiles = new TilesRenderer();

    if (useGoogle) {
      tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: key, autoRefreshToken: true, logoUrl: GOOGLE_LOGO }));
      tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: new DRACOLoader().setDecoderPath(DRACO) }));
      tiles.registerPlugin(new TileCompressionPlugin());
      tiles.registerPlugin(new UnloadTilesPlugin());
      // the ASCII grid is coarse, so coarse tiles are enough (fewer downloads)
      tiles.errorTarget = 12;
    } else {
      terrainPlugin = new TerrariumMeshPlugin({ url: TERRARIUM, maxZoom: 13, heightScale: exag, useRecommendedSettings: false });
      tiles.registerPlugin(terrainPlugin);
      // resolution below is the ASCII target (2 px per cell), so ~1 cell of error
      tiles.errorTarget = 2;
      tiles.addEventListener('load-model', ({ scene: s }) => {
        s.traverse((o) => {
          if (o.isMesh && o.material) patchTerrainMaterial(o.material, terrainUniforms);
        });
      });
    }

    const h0 = v.height * exag;
    const re = new ReorientationPlugin({ lat: v.lat * DEG, lon: v.lon * DEG, height: h0, recenter: true });
    tiles.registerPlugin(re);
    re.transformLatLonHeightToOrigin(v.lat * DEG, v.lon * DEG, h0);

    tiles.addEventListener('load-model', () => {
      models++;
      if (!firstModelAt) firstModelAt = performance.now();
      if (trace) {
        // finer ground streamed in: drape again
        trace.stale = true;
        trace.loads++;
      }
    });
    tiles.addEventListener('load-error', () => {
      if (mode === 'google' && models === 0) fallback('Google 3D Tiles refused the request');
    });
    tiles.setCamera(camera);
    tiles.setResolution(camera, pass.cols * 2 || 400, pass.rows * 2 || 120);
    scene.add(tiles.group);

    placeCamera();
    placeMarks();
    buildTrace();
    statusEl.textContent = `3D · loading ${useGoogle ? 'Google 3D Tiles' : 'elevation'}…`;
  }

  /* ---------- the route line ---------- */
  function disposeTrace() {
    if (!trace) return;
    scene.remove(trace.obj);
    trace.geo.dispose();
    trace.mat.dispose();
    trace = null;
  }

  function buildTrace() {
    disposeTrace();
    if (!routeData || !tiles) return;
    const pts = [];
    const segs = []; // point index pairs
    const lines = []; // [first, last] point index per line
    const lineRange = new Map(); // routes.json line index -> [first, last]
    for (const ln of routeData.lines || []) {
      const base = pts.length;
      for (const q of ln.pts) pts.push({ lat: q.lat, lon: q.lon, p: q.p, line: ln.index });
      for (let i = 1; i < ln.pts.length; i++) segs.push(base + i - 1, base + i);
      lines.push([base, pts.length - 1]);
      lineRange.set(ln.index, [base, pts.length - 1]);
    }
    if (!segs.length) return;
    const n = pts.length;
    const pos = new Float32Array(n * 3);
    const tmp = new THREE.Vector3();
    for (let i = 0; i < n; i++) local(pts[i].lat, pts[i].lon, v.height, tmp).toArray(pos, i * 3);
    const segPos = new Float32Array(segs.length * 3);
    const segCol = new Float32Array(segs.length * 3);
    for (let e = 0; e < segs.length; e++) {
      const q = pts[segs[e]];
      segCol[e * 3] = q.p; // progress rides in red,
      segCol[e * 3 + 1] = Math.min(q.line, LINE_SCALE - 1) / LINE_SCALE; // the line's index in green
    }
    const geo = new LineSegmentsGeometry();
    trace = { pts, segs, lines, lineRange, pos, hit: new Uint8Array(n), segPos, geo, cursor: 0, swept: false, stale: true, loads: 0 };
    writeSegments();
    geo.setPositions(segPos);
    geo.setColors(segCol);
    const mat = new LineMaterial({
      color: 0xffffff,
      vertexColors: true,
      linewidth: 3, // render-target px: about one and a half cells
      opacity: ROUTE_ALPHA, // the ASCII pass reads this alpha as "route"
      transparent: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    mat.resolution.set(pass.cols * 2, pass.rows * 2);
    const obj = new LineSegments2(geo, mat);
    obj.frustumCulled = false;
    obj.visible = false; // until draped
    Object.assign(trace, { mat, obj });
    scene.add(obj);
  }

  function writeSegments() {
    const { segs, pos, segPos } = trace;
    for (let e = 0; e < segs.length; e++) {
      const i = segs[e] * 3;
      segPos[e * 3] = pos[i];
      segPos[e * 3 + 1] = pos[i + 1];
      segPos[e * 3 + 2] = pos[i + 2];
    }
  }

  /** Cast down onto the loaded ground for a few points; a full sweep updates the line. */
  function drapeStep(budget) {
    if (!trace?.stale) return;
    const { pts, pos, hit } = trace;
    const n = pts.length;
    for (let k = 0; k < budget; k++) {
      const i = trace.cursor;
      if (groundAt(pts[i].lat, pts[i].lon, probe)) {
        probe.addScaledVector(up, ROUTE_LIFT).toArray(pos, i * 3);
        hit[i] = 1;
      }
      trace.cursor = (i + 1) % n;
      if (trace.cursor === 0) {
        finishSweep();
        return;
      }
    }
  }

  function finishSweep() {
    const { lines, pos, hit } = trace;
    // points [j0, j1) take positions interpolated between points `from` and `to`
    const fill = (j0, j1, from, to) => {
      for (let j = j0; j < j1; j++) {
        const t = to === from ? 0 : (j - from) / (to - from);
        for (let c = 0; c < 3; c++) pos[j * 3 + c] = pos[from * 3 + c] + (pos[to * 3 + c] - pos[from * 3 + c]) * t;
      }
    };
    let got = 0;
    for (const [a, b] of lines) {
      // points with no ground under them yet (tiles still loading, or off screen)
      // follow the nearest draped neighbours on the same line
      let prev = -1;
      for (let i = a; i <= b; i++) {
        if (!hit[i]) continue;
        got++;
        if (prev < 0) fill(a, i, i, i);
        else fill(prev + 1, i, prev, i);
        prev = i;
      }
      if (prev >= 0) fill(prev + 1, b + 1, prev, prev);
    }
    writeSegments();
    trace.geo.attributes.instanceStart.data.needsUpdate = true;
    trace.obj.visible = got >= trace.pts.length * 0.4;
    trace.swept = true;
    trace.stale = trace.loads > 0;
    trace.loads = 0;
    if (!trace.framed && trace.obj.visible) {
      trace.framed = true;
      frameRoute();
    }
  }

  /* The authored views are low, horizon views of the peaks: a route on the
     valley floor would sit behind the nearer ridges or off the edge. Aim at the
     route's middle, keep the authored heading, and pick the lowest pitch from
     which most of the route can be seen over the loaded ground; then back off
     just enough that the whole route fits at every heading the auto-orbit
     passes through (a long road: at the opening heading only), with the
     labelled summits in the opening view, never closer than authored. */
  let userMoved = false;
  const sightQ = new THREE.Vector3();
  const sightC = {};
  /** No loaded ground rises above the sight line from a to b (scene points). */
  function clearSight(a, b) {
    if (!terrainPlugin) return true; // Google meshes: no cheap test; the pitch floor has to do
    toTiles.copy(tiles.group.matrixWorld).invert();
    for (let s = 1; s < 24; s++) {
      sightQ.lerpVectors(a, b, (s / 24) * 0.97).applyMatrix4(toTiles);
      tiles.ellipsoid.getPositionToCartographic(sightQ, sightC);
      const h = terrainPlugin.sampleCartographicElevation(sightC.lat, sightC.lon);
      if (h != null && h > sightC.height + 5) return false;
    }
    return true;
  }

  function frameRoute() {
    if (userMoved) return;
    const pts = [];
    const { pos } = trace;
    const step = Math.max(1, Math.floor(pos.length / 3 / 400)) * 3; // a few hundred points are plenty
    for (let i = 0; i < pos.length; i += step) pts.push(new THREE.Vector3(pos[i], pos[i + 1], pos[i + 2]));
    const box = new THREE.Box3().setFromPoints(pts);
    const target = box.getCenter(new THREE.Vector3());
    const look = bearing(frame(), v.heading);
    const cam = camera.clone();
    const p = new THREE.Vector3();
    const peaks = marks.map((m) => m.pos);
    // every orbit heading (8 samples), or only the opening one for routes too long for that
    const fits = (dir0, d, headings) => {
      for (let k = 0; k < headings; k++) {
        cam.position.copy(target).addScaledVector(dir0.clone().applyAxisAngle(up, (k * Math.PI) / 4), d);
        cam.lookAt(target);
        cam.updateMatrixWorld();
        for (const q of pts) {
          p.copy(q).project(cam);
          if (!(p.z < 1 && Math.abs(p.x) < 0.86 && Math.abs(p.y) < 0.72)) return false;
        }
        // the labelled summits only need to fit the opening view
        if (k === 0) {
          for (const q of peaks) {
            p.copy(q).project(cam);
            if (!(p.z < 1 && Math.abs(p.x) < 0.95 && p.y < 0.84)) return false;
          }
        }
      }
      return true;
    };
    const most = Math.max(v.distance * 2.2, box.getSize(p).length() * 1.1);
    const search = (dir0, headings) => {
      if (!fits(dir0, most, headings)) return null;
      let lo = v.distance * 0.4;
      let hi = most;
      for (let k = 0; k < 14; k++) {
        const mid = (lo + hi) / 2;
        if (fits(dir0, mid, headings)) hi = mid;
        else lo = mid;
      }
      return Math.max(hi, v.distance * 0.9);
    };
    const fitDistance = (dir0) => search(dir0, 8) ?? search(dir0, 1) ?? most;
    const probes = pts.filter((_, i) => i % Math.max(1, Math.floor(pts.length / 40)) === 0);
    let dir;
    let d;
    for (const pitch of [Math.max(v.pitch, 20), 28, 36, 44, 52]) {
      dir = look.clone().multiplyScalar(-Math.cos(pitch * DEG)).addScaledVector(up, Math.sin(pitch * DEG)).normalize();
      d = fitDistance(dir);
      const eye = target.clone().addScaledVector(dir, d);
      if (probes.filter((q) => clearSight(eye, q)).length >= probes.length * 0.85) break;
    }
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(dir, d);
    camera.lookAt(target);
    controls.maxDistance = Math.max(controls.maxDistance, d * 1.4);
    camera.far = Math.max(camera.far, d * 5);
    camera.updateProjectionMatrix();
    scene.fog.near = Math.max(scene.fog.near, d * 0.85);
    scene.fog.far = Math.max(scene.fog.far, d * 3.2);
    controls.update();
  }

  function fallback(reason) {
    if (mode !== 'google' || disposed) return;
    console.warn(`[route3d] ${reason}; using open elevation data instead.`);
    build(false);
  }

  /** Frame vectors in the reoriented scene: derived, not assumed. */
  function frame() {
    const o = local(v.lat, v.lon, v.height);
    const north = local(v.lat + 0.01, v.lon, v.height).sub(o);
    const east = local(v.lat, v.lon + 0.01, v.height).sub(o);
    up.copy(local(v.lat, v.lon, v.height + 1000).sub(o)).normalize();
    north.addScaledVector(up, -north.dot(up)).normalize();
    east.addScaledVector(up, -east.dot(up)).normalize();
    return { north, east };
  }

  const bearing = (f, deg) => f.north.clone().multiplyScalar(Math.cos(deg * DEG)).addScaledVector(f.east, Math.sin(deg * DEG));

  function placeCamera() {
    const f = frame();
    const look = bearing(f, v.heading);
    const p = v.pitch * DEG;
    camera.up.copy(up);
    camera.position.copy(look).multiplyScalar(-v.distance * Math.cos(p)).addScaledVector(up, v.distance * Math.sin(p));
    camera.lookAt(0, 0, 0);
    // classic cartographic hillshade light: from the north-west, 40° up
    sun.position.copy(bearing(f, 315)).multiplyScalar(Math.cos(40 * DEG)).addScaledVector(up, Math.sin(40 * DEG)).multiplyScalar(10000);
    controls.target.set(0, 0, 0);
    controls.update();
  }

  // "+" marker and text are separate so a label near the right edge can flip
  // to the marker's left (CSS .is-flipped) instead of being clipped
  function placeMarks() {
    marksEl.textContent = '';
    marks = (v.points || []).map((p) => {
      const el = document.createElement('span');
      el.className = 'route3d__mark mono';
      const plus = document.createElement('b');
      plus.textContent = '+';
      const text = document.createElement('span');
      text.textContent = `${p.name} · ${elev(p.ft)}`;
      el.append(plus, text);
      marksEl.appendChild(el);
      return { el, text, p, lat: p.lat, lon: p.lon, pos: local(p.lat, p.lon, p.ft * FT) };
    });
  }

  function relabelMarks() {
    for (const m of marks) {
      m.text.textContent = `${m.p.name} · ${elev(m.p.ft)}`;
      m.w = 0; // re-measure for the collision pass
    }
  }

  /* Elevation tiles smooth sharp summits (a 33×33 grid per tile), so the drawn
     peak can sit a few hundred metres under the true one. Pin each "+" to the
     surface actually rendered; the label text keeps the true elevation. */
  function snapMarks() {
    for (const m of marks) groundAt(m.lat, m.lon, m.pos);
  }

  const ndc = new THREE.Vector3();
  const placed = [];
  const hits = (x, y, w, h) => placed.some((b) => x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y);
  /* Project the summit labels. Points are listed by priority: a label that
     would collide with one already placed steps below/above it, else hides. */
  const herePos = new THREE.Vector3();
  function updateHere(H) {
    if (!marker) {
      if (hereEl) hereEl.style.opacity = '0';
      return;
    }
    if (!hereEl) {
      hereEl = document.createElement('span');
      hereEl.className = 'route3d__mark route3d__mark--here mono';
      hereEl.innerHTML = '<b>◆</b><span></span>';
    }
    if (!hereEl.isConnected) marksEl.appendChild(hereEl);
    const text = hereEl.lastChild;
    if (text.textContent !== (marker.label || '')) {
      text.textContent = marker.label || '';
      hereEl.w = 0;
    }
    if (!markerPos(herePos)) {
      hereEl.style.opacity = '0';
      return;
    }
    ndc.copy(herePos).project(camera);
    const show = ndc.z > -1 && ndc.z < 1 && Math.abs(ndc.x) < 1.02 && Math.abs(ndc.y) < 1.02;
    hereEl.style.opacity = show ? '' : '0';
    if (!show) return;
    if (!hereEl.w) [hereEl.w, hereEl.h] = [hereEl.offsetWidth, hereEl.offsetHeight + 2];
    const px = (ndc.x * 0.5 + 0.5) * pass.gridW;
    const flip = px + hereEl.w > root.clientWidth - 6;
    const x = flip ? px - hereEl.w + 6 : px;
    const y = H - (ndc.y * 0.5 + 0.5) * pass.gridH;
    hereEl.classList.toggle('is-flipped', flip);
    hereEl.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    placed.push({ x, y, w: hereEl.w, h: hereEl.h }); // summit labels step around it
  }

  function updateMarks() {
    const H = root.clientHeight;
    placed.length = 0;
    updateHere(H);
    for (const m of marks) {
      ndc.copy(m.pos).project(camera);
      let show = ndc.z > -1 && ndc.z < 1 && Math.abs(ndc.x) < 1.02 && Math.abs(ndc.y) < 1.02;
      if (show) {
        if (!m.w) [m.w, m.h] = [m.el.offsetWidth, m.el.offsetHeight + 2];
        const px = (ndc.x * 0.5 + 0.5) * pass.gridW;
        const flip = px + m.w > root.clientWidth - 6;
        // flipped: the box ends at the marker, so "+" (now last) stays on the point
        const x = flip ? px - m.w + 6 : px;
        let y = H - (ndc.y * 0.5 + 0.5) * pass.gridH;
        const step = [0, m.h, -m.h, 2 * m.h].find((dy) => !hits(x, y + dy, m.w, m.h));
        if (step === undefined) show = false;
        else {
          y += step;
          placed.push({ x, y, w: m.w, h: m.h });
          m.el.classList.toggle('is-flipped', flip);
          m.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        }
      }
      m.el.style.opacity = show ? '' : '0';
    }
  }

  function updateStatus() {
    if (!ready) return;
    const how = `drag to orbit · ${coarse ? 'pinch' : 'Ctrl + scroll'} to zoom`;
    statusEl.textContent = routeData?.from
      ? `Route · ${routeData.from} → ${routeData.to} · ${how}`
      : `${mode === 'google' ? 'Google 3D Tiles' : 'Open elevation'} · ${how}`;
  }

  function osmCredit() {
    const a = document.createElement('a');
    a.href = 'https://www.openstreetmap.org/copyright';
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = '© OpenStreetMap contributors';
    return a;
  }

  function updateCredit() {
    let parts;
    if (mode === 'google') {
      const list = [];
      tiles.getAttributions(list);
      parts = list.map((a) => (a.type === 'image' ? '\u0000logo' : a.value)).filter(Boolean);
    } else parts = ['terrain'];
    if (trace) parts.push('osm');
    const k = parts.join('|');
    if (k === creditKey) return;
    creditKey = k;
    creditEl.textContent = '';
    if (mode === 'google') {
      for (const part of parts) {
        if (part === 'osm') creditEl.append('· Route ', osmCredit());
        else if (part === '\u0000logo') {
          const img = new Image();
          img.alt = 'Google';
          img.className = 'route3d__logo';
          img.src = GOOGLE_LOGO;
          img.addEventListener('error', () => img.replaceWith(Object.assign(document.createElement('b'), { textContent: 'Google' })));
          creditEl.append(img, ' ');
        } else creditEl.append(part, ' ');
      }
    } else {
      const a = document.createElement('a');
      a.href = 'https://registry.opendata.aws/terrain-tiles/';
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'Mapzen Terrain Tiles on AWS';
      creditEl.append('Elevation: ', a, ' · USGS 3DEP, SRTM, GMTED2010');
      if (trace) creditEl.append(' · Route ', osmCredit());
    }
  }

  /* ---------- controls ---------- */
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableZoom = coarse; // touch: pinch. Desktop: Ctrl/⌘ + wheel (below), so the dialog still scrolls
  controls.rotateSpeed = 0.55;
  controls.minPolarAngle = 12 * DEG;
  controls.maxPolarAngle = 84 * DEG;
  controls.minDistance = v.distance * 0.35;
  controls.maxDistance = v.distance * 2.2;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 0.35;
  controls.addEventListener('start', () => {
    controls.autoRotate = false;
    userMoved = true; // the route framing never moves a view someone has taken hold of
  });
  const onWheel = (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    controls.autoRotate = false;
    userMoved = true;
    const off = camera.position.clone().sub(controls.target);
    off.setLength(THREE.MathUtils.clamp(off.length() * Math.exp(e.deltaY * 0.0015), controls.minDistance, controls.maxDistance));
    camera.position.copy(controls.target).add(off);
  };
  canvas.addEventListener('wheel', onWheel, { passive: false });

  /* ---------- marker, fly-to and picking (the panels below the view use these) ---------- */
  let marker = null; // { line, p, label }
  let hereEl = null; // the marker's DOM label: "◆ 4.0 km · 3,084 m"
  /** Scene position of the marker on the draped line, or null before the line is there. */
  function markerPos(out) {
    const range = trace?.obj.visible && trace.lineRange.get(marker.line);
    if (!range) return null;
    let [lo, hi] = range;
    const { pts, pos } = trace;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].p <= marker.p) lo = mid;
      else hi = mid;
    }
    const span = pts[hi].p - pts[lo].p;
    const k = span > 0 ? Math.min(1, Math.max(0, (marker.p - pts[lo].p) / span)) : 0;
    return out.fromArray(pos, lo * 3).lerp(pickV.fromArray(pos, hi * 3), k);
  }
  function markerWidth() {
    // about one and a half cells of ground at the orbit distance, as a share of the line
    const ln = routeData?.lines.find((l) => l.index === marker.line);
    if (!ln?.length) return 0.01;
    const span = 2 * camera.position.distanceTo(controls.target) * Math.tan((camera.fov * DEG) / 2);
    return (1.5 * span) / Math.max(1, pass.rows) / ln.length;
  }

  let fly = null; // { t0, from: [target, camera], to: [target, camera] }
  const flyTo = new THREE.Vector3();
  function focusPoint(lat, lon, ft) {
    if (!tiles) return;
    if (!groundAt(lat, lon, flyTo)) local(lat, lon, ft ? ft * FT : v.height, flyTo);
    controls.autoRotate = false;
    userMoved = true;
    const off = camera.position.clone().sub(controls.target);
    off.setLength(THREE.MathUtils.clamp(Math.min(off.length(), v.distance * 0.7), controls.minDistance, controls.maxDistance));
    const camTo = flyTo.clone().add(off);
    if (reduced) {
      controls.target.copy(flyTo);
      camera.position.copy(camTo);
      fly = null;
    } else fly = { t0: performance.now(), from: [controls.target.clone(), camera.position.clone()], to: [flyTo.clone(), camTo] };
    kick();
  }
  function stepFly(now) {
    if (!fly) return;
    const k = Math.min(1, (now - fly.t0) / FLY_MS);
    const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
    controls.target.lerpVectors(fly.from[0], fly.to[0], e);
    camera.position.lerpVectors(fly.from[1], fly.to[1], e);
    if (k >= 1) fly = null;
  }

  // a click is a press that hardly moved; it picks the nearest route point within 18 px
  let downAt = null;
  const pickV = new THREE.Vector3();
  const onDown = (e) => (downAt = [e.clientX, e.clientY]);
  const onUp = (e) => {
    if (!downAt || !trace?.obj.visible || !cb.onPick) return;
    const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
    downAt = null;
    if (moved > 5) return;
    fly = null; // a press stops a fly-to
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    let best = -1;
    let bestD = 18;
    for (let i = 0; i < trace.pts.length; i++) {
      pickV.fromArray(trace.pos, i * 3).project(camera);
      if (pickV.z < -1 || pickV.z > 1) continue;
      const px = (pickV.x * 0.5 + 0.5) * pass.gridW;
      const py = root.clientHeight - (pickV.y * 0.5 + 0.5) * pass.gridH;
      const d = Math.hypot(px - x, py - y);
      if (d < bestD) [best, bestD] = [i, d];
    }
    if (best < 0) return;
    const q = trace.pts[best];
    cb.onPick({ line: q.line, p: q.p, lat: q.lat, lon: q.lon });
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);

  /* ---------- sizing, theme, loop ---------- */
  function resize() {
    const W = Math.max(1, root.clientWidth);
    const H = Math.max(1, root.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    pass.setSize(W, H, dpr);
    camera.aspect = pass.gridW / pass.gridH;
    camera.updateProjectionMatrix();
    tiles?.setResolution(camera, pass.cols * 2, pass.rows * 2);
    trace?.mat.resolution.set(pass.cols * 2, pass.rows * 2);
  }

  function applyTheme() {
    const night = document.documentElement.dataset.theme === 'night';
    pass.night = night;
    scene.fog.color.set(paper());
    hemi.intensity = night ? 0.45 : 0.55;
    pass.routeColor = (ROUTE_COLOURS[season()] || ROUTE_COLOURS.summer)[night ? 1 : 0];
  }

  function applySeason() {
    const s = SEASON_TERRAIN[season()] || SEASON_TERRAIN.summer;
    const u = terrainUniforms;
    u.uMeadow.value.fromArray(s.meadow);
    u.uForest.value.fromArray(s.forest);
    u.uTundra.value.fromArray(s.tundra);
    u.uSnowShift.value = s.snow;
    u.uTreeSnow.value = s.treeSnow;
    u.uAspen.value = s.aspen;
    applyTheme(); // route accent follows the season too
  }

  /* Low orbits can swing the camera into a neighbouring peak: every few frames
     cast down onto the loaded terrain and lift the camera clear of it. */
  const ray = new THREE.Raycaster();
  ray.firstHitOnly = true;
  const down = new THREE.Vector3();
  const probe = new THREE.Vector3();
  const toTiles = new THREE.Matrix4();
  const carto = {};
  function keepAboveGround() {
    toTiles.copy(tiles.group.matrixWorld).invert();
    tiles.ellipsoid.getPositionToCartographic(probe.copy(camera.position).applyMatrix4(toTiles), carto);
    if (!groundAt(carto.lat / DEG, carto.lon / DEG, probe)) return;
    const lift = probe.dot(up) + CLEARANCE - camera.position.dot(up);
    if (lift > 0) camera.position.addScaledVector(up, lift);
  }

  // snowfall follows the page (snow.js writes <html data-snow-rate>); 16 ≈ heavy
  const snowTarget = () => Math.min(1, Number(document.documentElement.dataset.snowRate || 0) / 16);
  pass.snow = snowTarget();

  let raf = 0;
  let visible = true;
  let paused = false; // pause(true): another view covers this one (the walk, src/walk/)
  let lastCredit = 0;
  let frameNo = 0;
  let lastNow = 0;
  function loop(now) {
    raf = 0;
    if (disposed || paused || !visible || document.hidden) {
      lastNow = 0;
      return;
    }
    const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0;
    lastNow = now;
    pass.snow += (snowTarget() - pass.snow) * Math.min(1, dt * 1.5);
    if (!reduced) {
      pass.time = now / 1000;
      pass.routeT = (now / 1000 / ROUTE_PERIOD) % 1;
    }
    if (models) {
      const f = frameNo++;
      if (f % 6 === 0) keepAboveGround();
      if (f % 24 === 3) snapMarks(); // finer tiles keep streaming in
      // height-grid samples are cheap; rays into Google meshes are not
      drapeStep(terrainPlugin ? 400 : trace?.swept ? 10 : 40);
    }
    stepFly(now);
    if (marker) pass.setMarker(marker.line, marker.p, markerWidth());
    controls.update();
    camera.updateMatrixWorld();
    tiles.update();
    pass.render(scene, camera);
    updateMarks();
    if (now - lastCredit > 1000) {
      lastCredit = now;
      updateCredit();
    }
    if (!ready && !failed) checkReady(now);
    raf = requestAnimationFrame(loop);
  }
  const kick = () => {
    if (!raf && !disposed) raf = requestAnimationFrame(loop);
  };

  function checkReady(now) {
    const s = tiles.stats || {};
    const settled = models > 0 && !s.downloading && !s.parsing;
    if (settled || (firstModelAt && now - firstModelAt > 6000)) {
      ready = true;
      root.classList.add('is-ready');
      updateStatus();
      cb.onReady?.(mode);
    } else if (mode === 'google' && !models && now - startedAt > GOOGLE_TIMEOUT) {
      fallback('Google 3D Tiles timed out');
    } else if (mode === 'terrain' && !models && now - startedAt > 20000) {
      failed = true;
      statusEl.textContent = '3D terrain unavailable right now';
      cb.onFail?.(new Error('terrain timeout'));
    }
  }

  const io = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    kick();
  });
  io.observe(root);
  const ro = new ResizeObserver(() => resize());
  ro.observe(root);
  const onTheme = () => applyTheme();
  document.addEventListener('rm:theme', onTheme);
  document.addEventListener('rm:season', applySeason);
  document.addEventListener('rm:unit', relabelMarks);
  document.addEventListener('visibilitychange', kick);

  resize();
  applySeason();
  build(Boolean(key));
  kick();
  routeLines(route.id).then((r) => {
    if (disposed || !r.lines.length) return;
    routeData = r;
    buildTrace();
    updateStatus();
  });
  // the glyph atlas needs the real font
  document.fonts?.load('10px "JetBrains Mono"').then(() => {
    if (disposed) return;
    pass.atlasKey = '';
    for (const m of marks) m.w = 0;
    resize();
  });

  return {
    get mode() {
      return mode;
    },
    /** Show the marker on line `line` (routes.json index) at share p of it, with an optional label. */
    setMarker(line, p, label = '') {
      marker = { line, p, label };
      pass.setMarker(line, p, markerWidth());
      kick();
    },
    clearMarker() {
      marker = null;
      pass.setMarker(null);
      kick();
    },
    /** Ease the orbit over to a point on the ground (a jump under reduced motion). */
    focusPoint,
    /** Stop drawing while something covers the view (true); carry on (false). */
    pause(on) {
      paused = Boolean(on);
      kick();
    },
    destroy() {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointerup', onUp);
      document.removeEventListener('rm:theme', onTheme);
      document.removeEventListener('rm:season', applySeason);
      document.removeEventListener('rm:unit', relabelMarks);
      disposeTrace();
      document.removeEventListener('visibilitychange', kick);
      canvas.removeEventListener('wheel', onWheel);
      controls.dispose();
      tiles?.dispose();
      pass.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      root.remove();
    },
  };
}
