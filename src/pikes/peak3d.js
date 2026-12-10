/* "Explore the peak", in 3D: the real mountain under its real aerial photo,
   drawn through the site's ASCII pass (src/three/ascii-pass.js), so every
   cell is a coloured block and a glyph like the rest of the art.

   Two views:
   - The road: an angled look at the Pikes Peak Highway, as if from a plane
     to the north-east. The highway is the route line (OSM), the race course
     (Mile 7 to the top) has a runner going up it at about record pace (eight
     seconds for 7:57), and the mile flags are buttons standing on the road.
   - From the summit: stand on top and look around. The mountains run out to
     about 170 km, lowered for the curve of the Earth (with the usual
     refraction), and distant peaks and towns are named with their distance
     when the terrain leaves them in sight.

   Data, all open: heights from the Mapzen Terrain Tiles on AWS (shared with
   the walk engine's loader, src/walk/geo.js), imagery from the USGS National
   Map (public domain, loaded as tiles into one texture per area), and the
   road from OpenStreetMap (routes.json). Nothing is drawn until the section
   is near the screen, and nothing animates when it is off screen. */

import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { AsciiPass, ROUTE_ALPHA } from '../three/ascii-pass.js';
import { makeFrame, createHeights, CURVE } from '../walk/geo.js';
import { routeLines, pointAt } from '../modules/routes.js';
import { elev, isMetric } from '../modules/units.js';
import { esc } from '../modules/util.js';

const DEG = Math.PI / 180;
const SUMMIT = { lat: 38.8405, lon: -105.0442 };
const IMAGERY = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}';
// three squares of ground, each with a hole where the finer one lies
const NEAR = { half: 11500, n: 400, img: 14, hz: 13 }; // around the road: 58 m mesh, about 3 m of photo per pixel
const MID = { half: 48000, n: 360, img: 11, hz: 9 }; // the mountains around it, out to 48 km
const FAR = { half: 172000, n: 320, img: 9, hz: 7 }; // the ranges to the horizon
const LIFT = 14; // the road line rides this far over the drawn ground (m)
const EYE_UP = 40; // the summit view's eye over the drawn ground (m)
const SNOW_M = { winter: 2950, spring: 3450, summer: 99999, autumn: 3800 };
const RUN_MS = 8000; // the runner: 7:57 up the course, one second a minute
const HOLD_MS = 1600;
// named in the summit view, when the terrain leaves them in sight
const PLACES = [
  ['Longs Peak', 40.255, -105.6151, 'peak'],
  ['Mount Blue Sky', 39.5883, -105.6438, 'peak'],
  ['Mount Elbert', 39.1178, -106.4453, 'peak'],
  ['Mount Princeton', 38.7492, -106.2422, 'peak'],
  ['Blanca Peak', 37.5775, -105.4856, 'peak'],
  ['West Spanish Peak', 37.3758, -104.9933, 'peak'],
  ['Denver', 39.7392, -104.9903, 'town'],
  ['Colorado Springs', 38.8339, -104.8214, 'town'],
  ['Manitou Springs', 38.8597, -104.9172, 'town'],
  ['Pueblo', 38.2544, -104.6091, 'town'],
];
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

const mercX = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const mercY = (lat, z) => {
  const s = Math.sin(lat * DEG);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z;
};

/** WebGL2 here? (the ASCII pass reads its depth texture) */
export function canRun3D() {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

/**
 * @param {HTMLElement} root  .pk-map--3d
 * @param {{stops: any[], roadMiles: number, onDrive?: (stop: any, btn: HTMLElement) => void}} o
 */
export function initPeak3D(root, o) {
  const canvas = root.querySelector('.pk-map__gl');
  const flagsEl = root.querySelector('[data-flags]');
  const labelsEl = root.querySelector('[data-labels]');
  const cardEl = root.querySelector('[data-card]');
  const listEl = root.querySelector('[data-list]');
  const allBtn = root.querySelector('[data-all]');
  const statusEl = root.querySelector('[data-status]');
  const hintEl = root.querySelector('[data-hint]');
  const live = root.parentElement.querySelector('[data-map-live]');
  const html = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const miLabel = (mi) => (Number.isInteger(mi) ? String(mi) : String(mi).replace('.5', '½'));

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const pass = new AsciiPass(renderer, { fontSize: 4.2 });
  pass.night = true; // the page is dark in both themes: glyphs lighter than their blocks
  // 'photo' draws the aerial photo straight; 'ascii' draws it through the character pass
  let look = root.dataset.look === 'ascii' ? 'ascii' : 'photo';
  const runnerEl = document.createElement('span');
  runnerEl.className = 'pk-map__runner';
  runnerEl.setAttribute('aria-hidden', 'true');
  runnerEl.hidden = true;
  flagsEl.after(runnerEl);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 2, 60, 480000);
  const frame = makeFrame(SUMMIT.lat, SUMMIT.lon);
  let hw = null; // the highway line
  let stopPos = []; // THREE.Vector3 per stop, on the road
  let sel = -1;
  let view = 'road';
  let visible = false;
  let raf = 0;
  let dirty = true;
  let W = 0;
  let H = 0;
  let near = null;
  let mid = null;
  let far = null;
  let road = null;
  let rebuildT = 0;
  let loaded = 0;
  let places = [];

  /* ---------- light, haze, snow ---------- */
  // physical light units: Lambert divides by π, so flat ground in sun comes to about the photo's own colour
  const hemi = new THREE.HemisphereLight(0xdfe8f5, 0x3a3226, 1.9);
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
  sun.position.set(-0.75, 1.1, -0.35); // high in the west-north-west: the north-east faces stand out in relief
  scene.add(hemi, sun);
  scene.fog = new THREE.Fog(0x9fb2c6, 30000, 260000);
  const snowU = { uSnowLine: { value: 99999 }, uSnowAmt: { value: 0 } };

  function terrainMaterial(tex) {
    const m = new THREE.MeshLambertMaterial({ map: tex });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, snowU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aElev;\nvarying float vElev;\nvarying float vUp;\nvarying vec2 vXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvElev = aElev;\nvUp = normal.y;\nvXZ = position.xz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uSnowLine;\nuniform float uSnowAmt;\nvarying float vElev;\nvarying float vUp;\nvarying vec2 vXZ;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            // snow lies on open, gentle ground above the line; the forest (dark in
            // the photo) stays dark, and the photo's own shading shows through
            float jit = fract(sin(dot(floor(vXZ / 90.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
            float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            float open = smoothstep(0.05, 0.16, lum);
            float sn = smoothstep(uSnowLine - 140.0, uSnowLine + 140.0, vElev + jit * 220.0) * smoothstep(0.55, 0.85, vUp) * open;
            vec3 snow = vec3(0.9, 0.93, 0.97) * (0.72 + 0.9 * lum);
            diffuseColor.rgb = mix(diffuseColor.rgb, min(snow, vec3(1.0)), sn * uSnowAmt);
          }`,
        );
    };
    return m;
  }

  function applyLook() {
    const night = html.dataset.theme === 'night';
    const season = html.dataset.season || 'summer';
    snowU.uSnowLine.value = SNOW_M[season] ?? 99999;
    snowU.uSnowAmt.value = season === 'summer' ? 0 : 0.8;
    // night is a late dusk: the photo stays readable, cooler and darker
    hemi.intensity = night ? 1.35 : 1.9;
    sun.intensity = night ? 0.85 : 1.6;
    hemi.color.set(night ? 0xb4c2e0 : 0xdfe8f5);
    sun.color.set(night ? 0xffb48a : 0xfff4e0);
    scene.fog.color.set(night ? 0x1c2436 : 0x9fb2c6);
    for (const m of [near?.mat, mid?.mat, far?.mat]) m?.color.set(night ? 0xa4acc4 : 0xffffff);
    pass.routeColor = '#ff5a1f';
    root.dataset.sky = night ? 'night' : 'day';
    kick();
  }

  /* ---------- heights, shared loader ---------- */
  const heights = createHeights(frame, {
    onLoad: () => {
      loaded++;
      clearTimeout(rebuildT);
      rebuildT = setTimeout(rebuild, 220);
    },
  });

  /* ---------- imagery: one canvas texture per area ---------- */
  function imagery(lat0, lat1, lon0, lon1, z) {
    const x0 = Math.floor(mercX(lon0, z));
    const x1 = Math.floor(mercX(lon1, z));
    const y0 = Math.floor(mercY(lat1, z));
    const y1 = Math.floor(mercY(lat0, z));
    const nx = x1 - x0 + 1;
    const ny = y1 - y0 + 1;
    const cv = document.createElement('canvas');
    cv.width = nx * 256;
    cv.height = ny * 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#4a4a46';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const jobs = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) jobs.push([x, y]);
    // middle first
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2;
    jobs.sort((a, b) => Math.hypot(a[0] - mx, a[1] - my) - Math.hypot(b[0] - mx, b[1] - my));
    let inflight = 0;
    let upd = 0;
    const next = () => {
      while (inflight < 6 && jobs.length) {
        const [tx, ty] = jobs.shift();
        inflight++;
        fetch(IMAGERY.replace('{z}', z).replace('{y}', ty).replace('{x}', tx), { mode: 'cors' })
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`HTTP ${r.status}`))))
          .then((b) => createImageBitmap(b))
          .then((bmp) => {
            ctx.drawImage(bmp, (tx - x0) * 256, (ty - y0) * 256);
            bmp.close?.();
            clearTimeout(upd);
            upd = setTimeout(() => {
              tex.needsUpdate = true;
              kick();
            }, 300);
          })
          .catch(() => {})
          .finally(() => {
            inflight--;
            next();
          });
      }
    };
    next();
    return { tex, z, x0, y0, nx, ny };
  }

  /* ---------- a square of terrain ---------- */
  // inner: the finer square inside this one. Its middle is left out (a hole a
  // couple of cells smaller than it), and the overlap ring is lowered a little,
  // so the finer ground always wins where both are drawn.
  function grid(cx, cz, half, n, img, maxZoom, inner) {
    const N = n + 1;
    const pos = new Float32Array(N * N * 3);
    const uv = new Float32Array(N * N * 2);
    const el = new Float32Array(N * N);
    const step = (2 * half) / n;
    const inHole = (x, z) => inner && Math.abs(x - inner.cx) < inner.half - 2 * step && Math.abs(z - inner.cz) < inner.half - 2 * step;
    const quads = [];
    for (let j = 0, k = 0; j < N; j++) {
      for (let i = 0; i < N; i++, k++) {
        const x = cx - half + step * i;
        const z = cz - half + step * j;
        pos[k * 3] = x;
        pos[k * 3 + 2] = z;
        const lat = frame.lat(z);
        const lon = frame.lon(x);
        uv[k * 2] = (mercX(lon, img.z) - img.x0) / img.nx;
        uv[k * 2 + 1] = 1 - (mercY(lat, img.z) - img.y0) / img.ny;
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = j * N + i;
        const x = cx - half + step * (i + 0.5);
        const z = cz - half + step * (j + 0.5);
        if (inHole(x - step / 2, z - step / 2) && inHole(x + step / 2, z + step / 2)) continue;
        quads.push(a, a + N, a + 1, a + 1, a + N, a + N + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('aElev', new THREE.BufferAttribute(el, 1));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(quads), 1));
    const mat = terrainMaterial(img.tex);
    if (inner) {
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = 2;
      mat.polygonOffsetUnits = 4;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const sink = inner && { cx: inner.cx, cz: inner.cz, half: inner.half, drop: Math.max(90, step * 0.25) };
    return { mesh, geo, mat, pos, el, N, maxZoom, sink };
  }

  function fill(t) {
    const { pos, el, N, maxZoom, sink } = t;
    let fallback = 1900;
    for (let k = 0; k < N * N; k++) {
      const x = pos[k * 3];
      const z = pos[k * 3 + 2];
      let h = heights.sample(x, z, maxZoom);
      if (!(h === h)) h = fallback;
      else fallback = h;
      el[k] = h;
      let y = h - (x * x + z * z) * CURVE;
      if (sink && Math.abs(x - sink.cx) <= sink.half && Math.abs(z - sink.cz) <= sink.half) y -= sink.drop;
      pos[k * 3 + 1] = y;
    }
    t.geo.attributes.position.needsUpdate = true;
    t.geo.attributes.aElev.needsUpdate = true;
    t.geo.computeVertexNormals();
  }

  /** Height of the drawn ground at a local point (m, curvature included). */
  function groundY(x, z) {
    const h = heights.sample(x, z, 13);
    return (h === h ? h : 2500) - (x * x + z * z) * CURVE;
  }

  /* ---------- the road ---------- */
  function buildRoad() {
    const pts = hw.pts;
    const n = pts.length;
    const segPos = new Float32Array((n - 1) * 6);
    const segCol = new Float32Array((n - 1) * 6);
    for (let i = 1; i < n; i++) {
      segCol[(i - 1) * 6] = pts[i - 1].p;
      segCol[(i - 1) * 6 + 3] = pts[i].p;
    }
    const geo = new LineSegmentsGeometry();
    geo.setPositions(segPos);
    geo.setColors(segCol);
    const mat = new LineMaterial({
      color: 0xffffff,
      vertexColors: true,
      linewidth: 3,
      opacity: ROUTE_ALPHA, // the ASCII pass reads this alpha as "route"
      transparent: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    const obj = new LineSegments2(geo, mat);
    obj.frustumCulled = false;
    scene.add(obj);
    // the same road for the photo: chalk below the start line, signal orange on the course
    const start = 7 / o.roadMiles;
    const chalk = new THREE.Color('#efe9df');
    const orange = new THREE.Color('#ff5a1f');
    const pCol = new Float32Array((n - 1) * 6);
    for (let i = 1; i < n; i++) {
      const c = pts[i].p > start ? orange : chalk;
      pCol.set([c.r, c.g, c.b, c.r, c.g, c.b], (i - 1) * 6);
    }
    const pGeo = new LineSegmentsGeometry();
    pGeo.setPositions(segPos);
    pGeo.setColors(pCol);
    const pMat = new LineMaterial({ color: 0xffffff, vertexColors: true, linewidth: 3.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const pObj = new LineSegments2(pGeo, pMat);
    pObj.frustumCulled = false;
    scene.add(pObj);
    road = { geo, mat, obj, segPos, pGeo, pMat, pObj };
    setLook(look);
  }

  function drapeRoad() {
    if (!road) return;
    const pts = hw.pts;
    const p = road.segPos;
    const at = (q, o) => {
      const x = frame.x(q.lon);
      const z = frame.z(q.lat);
      p[o] = x;
      p[o + 1] = groundY(x, z) + LIFT;
      p[o + 2] = z;
    };
    for (let i = 1; i < pts.length; i++) {
      at(pts[i - 1], (i - 1) * 6);
      at(pts[i], (i - 1) * 6 + 3);
    }
    road.geo.setPositions(p);
    road.pGeo.setPositions(p);
    stopPos = o.stops.map((s) => {
      const q = pointAt(hw, s.mi / o.roadMiles);
      const x = frame.x(q.lon);
      const z = frame.z(q.lat);
      return new THREE.Vector3(x, groundY(x, z) + LIFT, z);
    });
  }

  function rebuild() {
    if (near) fill(near);
    if (mid) fill(mid);
    if (far) fill(far);
    drapeRoad();
    placesInSight();
    kick();
    const busy = heights.busy;
    if (statusEl) {
      statusEl.hidden = busy === 0 && loaded > 0;
      if (busy) statusEl.textContent = `Loading the mountain… ${busy} tile${busy === 1 ? '' : 's'} to go`;
    }
  }

  /* ---------- camera: orbit over the road, or look around from the top ---------- */
  const cam = {
    target: new THREE.Vector3(),
    goal: { az: 28 * DEG, el: 27 * DEG, dist: 21000, x: 0, z: 0 },
    cur: { az: 28 * DEG, el: 27 * DEG, dist: 21000, x: 0, z: 0 },
    look: { yaw: 284 * DEG, pitch: -4 * DEG, fov: 42 },
    lookCur: { yaw: 284 * DEG, pitch: -4 * DEG, fov: 42 },
    home: { x: 0, z: 0 },
  };
  const eye = new THREE.Vector3();

  function updateCamera(k) {
    if (view === 'road') {
      const c = cam.cur;
      const g = cam.goal;
      let daz = g.az - c.az;
      daz = Math.atan2(Math.sin(daz), Math.cos(daz));
      c.az += daz * k;
      c.el += (g.el - c.el) * k;
      c.dist += (g.dist - c.dist) * k;
      c.x += (g.x - c.x) * k;
      c.z += (g.z - c.z) * k;
      cam.target.set(c.x, groundY(c.x, c.z) + 300, c.z);
      const h = Math.cos(c.el) * c.dist;
      camera.position.set(cam.target.x + Math.sin(c.az) * h, cam.target.y + Math.sin(c.el) * c.dist, cam.target.z - Math.cos(c.az) * h);
      camera.near = 60;
      if (camera.fov !== 34) camera.fov = 34;
      camera.lookAt(cam.target);
      return Math.abs(daz) + Math.abs(g.el - c.el) + Math.abs(g.dist - c.dist) / 1e4 + (Math.abs(g.x - c.x) + Math.abs(g.z - c.z)) / 1e4 > 1e-4;
    }
    const l = cam.lookCur;
    const g = cam.look;
    let dy = g.yaw - l.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    l.yaw += dy * k;
    l.pitch += (g.pitch - l.pitch) * k;
    l.fov += (g.fov - l.fov) * k;
    // the drawn summit is the 58 m mesh, rounder than the real one: stand a little
    // above it (about the height of the summit house roof plus the drop to its edge)
    eye.set(0, groundY(0, 0) + EYE_UP, 0);
    camera.position.copy(eye);
    camera.near = 10;
    camera.fov = l.fov;
    const cp = Math.cos(l.pitch);
    camera.lookAt(eye.x + Math.sin(l.yaw) * cp, eye.y + Math.sin(l.pitch), eye.z - Math.cos(l.yaw) * cp);
    return Math.abs(dy) + Math.abs(g.pitch - l.pitch) + Math.abs(g.fov - l.fov) / 50 > 1e-4;
  }

  function turn(dx, dy) {
    if (view === 'road') {
      cam.goal.az -= dx * 0.0055;
      cam.goal.el = Math.min(1.3, Math.max(0.14, cam.goal.el + dy * 0.004));
    } else {
      const k = cam.look.fov / 42;
      cam.look.yaw -= dx * 0.0042 * k;
      cam.look.pitch = Math.min(0.35, Math.max(-0.45, cam.look.pitch + dy * 0.0032 * k));
    }
    kick();
  }

  function zoom(f) {
    if (view === 'road') cam.goal.dist = Math.min(42000, Math.max(3500, cam.goal.dist * f));
    else cam.look.fov = Math.min(70, Math.max(12, cam.look.fov * f));
    kick();
  }

  /* pointer: drag turns (on touch, sideways swipes turn and the page still scrolls
     up and down); two pointers pinch to zoom; Ctrl/⌘ + wheel zooms */
  const ptrs = new Map();
  let pinch = 0;
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', (e) => {
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    canvas.setPointerCapture?.(e.pointerId);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
    root.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p[0];
    const dy = e.clientY - p[1];
    ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom(pinch / d);
      pinch = d;
      return;
    }
    turn(dx, e.pointerType === 'touch' ? 0 : dy);
  });
  const up = (e) => {
    ptrs.delete(e.pointerId);
    pinch = 0;
    if (!ptrs.size) root.classList.remove('is-dragging');
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!(e.ctrlKey || e.metaKey)) {
        hintEl?.classList.add('is-loud');
        clearTimeout(hintEl?._t);
        if (hintEl) hintEl._t = setTimeout(() => hintEl.classList.remove('is-loud'), 1400);
        return;
      }
      e.preventDefault();
      zoom(Math.exp(e.deltaY * 0.0016));
    },
    { passive: false },
  );
  canvas.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-28, 0], ArrowRight: [28, 0], ArrowUp: [0, -22], ArrowDown: [0, 22] }[e.key];
    if (k) {
      e.preventDefault();
      turn(-k[0], k[1]);
    } else if (e.key === '+' || e.key === '=') zoom(0.85);
    else if (e.key === '-' || e.key === '_') zoom(1.18);
    else return;
    e.preventDefault();
  });
  if (hintEl) hintEl.textContent = coarse ? 'Swipe sideways to turn · pinch to zoom' : 'Drag to turn · Ctrl + scroll to zoom · arrow keys';

  /* ---------- views ---------- */
  function setView(v) {
    view = v;
    root.dataset.view = v;
    for (const b of root.querySelectorAll('[data-view-btn]')) b.setAttribute('aria-pressed', String(b.dataset.viewBtn === v));
    for (const l of root.querySelectorAll('[data-legend]')) l.hidden = l.dataset.legend !== v;
    flagsEl.hidden = v !== 'road';
    labelsEl.hidden = v !== 'summit';
    syncRoad();
    if (v === 'summit') {
      select(-1);
      scene.fog.near = 45000;
      scene.fog.far = 340000;
      Object.assign(cam.lookCur, cam.look);
    } else {
      scene.fog.near = 30000;
      scene.fog.far = 260000;
      Object.assign(cam.cur, cam.goal);
    }
    canvas.setAttribute(
      'aria-label',
      v === 'road'
        ? 'Pikes Peak in 3D from the north-east, with the highway and its mile flags. Arrow keys turn the view, plus and minus zoom.'
        : 'The view from the summit of Pikes Peak. Arrow keys look around, plus and minus zoom.',
    );
    if (live) live.textContent = v === 'road' ? 'Showing the road from the north-east.' : 'Showing the view from the summit, facing west-north-west.';
    frameCamera();
    kick();
  }
  for (const g of root.querySelectorAll('.pk-views')) {
    g.addEventListener('click', (e) => {
      const b = e.target.closest('[data-view-btn]');
      if (b && b.dataset.viewBtn !== view) setView(b.dataset.viewBtn);
      const l = e.target.closest('[data-look-btn]');
      if (l && l.dataset.lookBtn !== look) setLook(l.dataset.lookBtn);
    });
  }

  /* ---------- photo or characters ---------- */
  function setLook(v) {
    look = v;
    root.dataset.look = v;
    for (const b of root.querySelectorAll('[data-look-btn]')) b.setAttribute('aria-pressed', String(b.dataset.lookBtn === v));
    syncRoad();
    if (v === 'ascii') runnerEl.hidden = true;
    if (live && road) live.textContent = v === 'photo' ? 'Showing the aerial photo.' : 'Showing the view in characters.';
    if (W) resize();
  }
  // the road line shows over the road view only: from the top it would float at eye level
  function syncRoad() {
    if (!road) return;
    road.obj.visible = look === 'ascii' && view === 'road';
    road.pObj.visible = look === 'photo' && view === 'road';
  }
  // the grid the camera fills: the whole box for the photo, the character grid otherwise
  const gw = () => (look === 'photo' ? W : pass.gridW);
  const gh = () => (look === 'photo' ? H : pass.gridH);

  /* ---------- the list, the flags and the card ---------- */
  listEl.innerHTML = o.stops
    .map(
      (s, i) => `<li><button type="button" data-stop="${i}"><span class="pk-flag" aria-hidden="true">${miLabel(s.mi)}</span>
        <span class="pk-map__li-name">${esc(s.name)}</span><span class="pk-map__li-mi mono">Mile ${miLabel(s.mi)}${s.ft ? ` · <span data-ft="${s.ft}">${elev(s.ft)}</span>` : ''}</span></button></li>`,
    )
    .join('');
  flagsEl.innerHTML = o.stops
    .map(
      (s, i) =>
        `<button class="pk-flag pk-map__flag${s.mi === 7 || s.mi === o.roadMiles ? ' pk-map__flag--chk' : ''}" type="button" data-stop="${i}" aria-pressed="false" aria-label="Mile ${miLabel(s.mi)}: ${esc(s.name)}">${miLabel(s.mi)}</button>`,
    )
    .join('');
  allBtn.addEventListener('click', () => {
    const open = allBtn.getAttribute('aria-expanded') !== 'true';
    allBtn.setAttribute('aria-expanded', String(open));
    listEl.hidden = !open;
    allBtn.querySelector('[data-all-label]').textContent = open ? 'Hide the list' : 'View all locations';
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-stop]');
    if (b) {
      if (view !== 'road') setView('road');
      select(+b.dataset.stop, true);
    }
    if (e.target.closest('[data-drive]') && sel >= 0) o.onDrive?.(o.stops[sel], e.target.closest('[data-drive]'));
    if (e.target.closest('[data-card-close]')) select(-1);
  });

  function select(i, focusCard = false) {
    sel = i;
    for (const f of flagsEl.children) f.setAttribute('aria-pressed', String(+f.dataset.stop === i));
    if (i < 0) {
      cardEl.hidden = true;
      pass.setMarker(null);
      cam.goal.x = cam.home.x;
      cam.goal.z = cam.home.z;
      kick();
      return;
    }
    const s = o.stops[i];
    cardEl.hidden = false;
    cardEl.innerHTML = `
      <p class="kicker">/ mile ${miLabel(s.mi)}${s.race ? ' · race course' : ''}</p>
      <h3 class="pk-map__card-title" tabindex="-1">${esc(s.name)}</h3>
      ${s.ft ? `<p class="mono pk-map__card-ft" data-ft="${s.ft}">${elev(s.ft)}</p>` : ''}
      <p class="pk-map__card-note">${esc(s.note)}</p>
      <div class="pk-map__card-acts">
        <button class="pill pill--dark" type="button" data-drive>Drive from here <span aria-hidden="true">→</span></button>
        <button class="pill" type="button" data-card-close>Close <span aria-hidden="true">✕</span></button>
      </div>`;
    if (focusCard) cardEl.querySelector('.pk-map__card-title').focus({ preventScroll: true });
    pass.setMarker(0, s.mi / o.roadMiles, 0.006);
    // swing the view toward the stop
    const p = stopPos[i];
    if (p) {
      cam.goal.x = cam.home.x + (p.x - cam.home.x) * 0.7;
      cam.goal.z = cam.home.z + (p.z - cam.home.z) * 0.7;
      cam.goal.dist = Math.min(cam.goal.dist, 15000);
    }
    kick();
  }

  /* ---------- labels in the summit view ---------- */
  function placesInSight() {
    if (!labelsEl) return;
    const eyeY = groundY(0, 0) + EYE_UP;
    places = PLACES.map(([name, lat, lon, kind]) => {
      const x = frame.x(lon);
      const z = frame.z(lat);
      const d = Math.hypot(x, z);
      const h0 = heights.sample(x, z, 9);
      if (!(h0 === h0)) return null;
      const top = h0 - d * d * CURVE + (kind === 'peak' ? 5 : 30);
      // walk the line of sight over the far heights: hidden if the ground rises above it
      let seen = true;
      for (let k = 1; k < 90; k++) {
        const t = k / 90;
        const gx = x * t;
        const gz = z * t;
        const g = heights.sample(gx, gz, 9);
        if (!(g === g)) continue;
        const gd = d * t;
        if (g - gd * gd * CURVE > eyeY + (top - eyeY) * t + 25) {
          seen = false;
          break;
        }
      }
      return { name, kind, d, seen, v: new THREE.Vector3(x, top + (kind === 'peak' ? 40 : 0), z) };
    }).filter(Boolean);
    labelsEl.innerHTML = places
      .filter((p) => p.seen)
      .map((p) => `<span class="pk-label pk-label--${p.kind}"><b>${esc(p.name)}</b> <i class="mono" data-km="${(p.d / 1000).toFixed(1)}">${dist(p.d)}</i></span>`)
      .join('');
    places = places.filter((p) => p.seen);
    places.forEach((p, i) => (p.el = labelsEl.children[i]));
  }
  const dist = (m) => (isMetric() ? `${Math.round(m / 1000)} km` : `${Math.round(m / 1609.344)} mi`);

  /* ---------- projection of flags and labels ---------- */
  const v3 = new THREE.Vector3();
  function project(v) {
    v3.copy(v).project(camera);
    if (v3.z < -1 || v3.z > 1) return null;
    return [(v3.x * 0.5 + 0.5) * gw(), H - (v3.y * 0.5 + 0.5) * gh()];
  }
  const runV = new THREE.Vector3();
  function placeRunner(t) {
    if (look !== 'photo' || view !== 'road' || !hw || t < 0) {
      runnerEl.hidden = true;
      return;
    }
    const q = pointAt(hw, t);
    const x = frame.x(q.lon);
    const z = frame.z(q.lat);
    runV.set(x, groundY(x, z) + LIFT, z);
    const p = project(runV);
    runnerEl.hidden = !p;
    if (p) runnerEl.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`;
    runnerEl.classList.toggle('is-home', t >= 1);
  }
  function placeDom() {
    if (view === 'road') {
      for (const f of flagsEl.children) {
        const p = stopPos[+f.dataset.stop] && project(stopPos[+f.dataset.stop]);
        const show = p && p[0] > 8 && p[0] < W - 8 && p[1] > 30 && p[1] < H - 8;
        f.hidden = !show;
        if (show) f.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`;
      }
    } else {
      const boxes = [];
      for (const pl of places) {
        const p = project(pl.v);
        let show = p && p[0] > 4 && p[0] < W - 60 && p[1] > 40 && p[1] < H - 40;
        if (show) {
          const w = pl.el.offsetWidth || 120;
          const r = [p[0] - w / 2, p[1] - 34, w, 30];
          if (boxes.some((b) => r[0] < b[0] + b[2] && b[0] < r[0] + r[2] && r[1] < b[1] + b[3] && b[1] < r[1] + r[3])) show = false;
          else boxes.push(r);
        }
        pl.el.hidden = !show;
        if (show) pl.el.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`;
      }
      const deg = ((cam.lookCur.yaw / DEG) % 360 + 360) % 360;
      if (statusEl && !heights.busy) {
        statusEl.hidden = false;
        statusEl.textContent = `Facing ${COMPASS[Math.round(deg / 22.5) % 16]} · ${Math.round(deg)}° · ${elev(14115)}`;
      }
    }
  }

  /* ---------- size and loop ---------- */
  // On a phone the title and buttons cover the top of the box: over the road,
  // draw the top part of a taller picture, so the mountain sits lower, under them
  function frameCamera() {
    if (!W) return;
    const lift = W < 700 && view === 'road' ? 0.3 : 0;
    camera.aspect = gw() / (gh() * (1 + lift));
    if (lift) camera.setViewOffset(gw(), gh() * (1 + lift), 0, 0, gw(), gh());
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    W = r.width;
    H = r.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    pass.setSize(W, H, dpr);
    frameCamera();
    road?.mat.resolution.set(pass.cols * 2, pass.rows * 2);
    road?.pMat.resolution.set(W, H);
    // on a wide box the mountain keeps right of the title; on a narrow one, below it
    cam.goal.el = W < 700 ? 31 * DEG : cam.goal.el;
    kick();
  }

  let last = 0;
  let t0 = performance.now();
  function loop(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
    const moving = updateCamera(1 - Math.exp(-dt * 7));
    const anim = !reduced && view === 'road';
    if (anim && now - last < 30 && !moving && !dirty) {
      raf = requestAnimationFrame(loop);
      return;
    }
    last = now;
    let runT = -1; // the pass only takes routeT, it does not give it back
    if (anim) {
      const cyc = (now - t0) % (RUN_MS + HOLD_MS);
      const start = 7 / o.roadMiles;
      runT = cyc < RUN_MS ? start + (1 - start) * (cyc / RUN_MS) : 1;
      pass.time = (now - t0) / 1000;
    }
    pass.routeT = runT;
    camera.updateProjectionMatrix();
    if (look === 'photo') {
      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
    } else pass.render(scene, camera);
    placeRunner(runT);
    placeDom();
    dirty = false;
    if (anim || moving) raf = requestAnimationFrame(loop);
  }
  function kick() {
    dirty = true;
    if (!raf && visible) raf = requestAnimationFrame(loop);
  }

  /* ---------- start when near the screen ---------- */
  function start(r) {
    hw = r.lines.find((l) => l.index === 0);
    if (!hw) {
      if (statusEl) statusEl.textContent = 'The road line is not available.';
      return;
    }
    // the near square: around the road
    let la0 = Infinity;
    let la1 = -Infinity;
    let lo0 = Infinity;
    let lo1 = -Infinity;
    for (const q of hw.pts) {
      la0 = Math.min(la0, q.lat);
      la1 = Math.max(la1, q.lat);
      lo0 = Math.min(lo0, q.lon);
      lo1 = Math.max(lo1, q.lon);
    }
    const cx = frame.x((lo0 + lo1) / 2);
    const cz = frame.z((la0 + la1) / 2);
    cam.home = { x: cx, z: cz };
    Object.assign(cam.goal, { x: cx, z: cz });
    Object.assign(cam.cur, { x: cx, z: cz });
    const span = (half, x, z) => [frame.lat(z + half), frame.lat(z - half), frame.lon(x - half), frame.lon(x + half)];
    const square = (q, x, z, inner) => grid(x, z, q.half, q.n, imagery(...span(q.half, x, z), q.img), q.hz, inner);
    // phones get the near photo one level coarser (a quarter of the texture memory)
    near = square(coarse ? { ...NEAR, img: 13 } : NEAR, cx, cz, null);
    mid = square(MID, 0, 0, { cx, cz, half: NEAR.half });
    far = square(FAR, 0, 0, { cx: 0, cz: 0, half: MID.half });
    buildRoad();
    applyLook();
    // coarse first, so something stands up quickly; the shared loader orders by zoom
    heights.need(0, 0, FAR.half, 7);
    heights.need(0, 0, MID.half + 22000, 9);
    heights.need(cx, cz, NEAR.half, 11);
    heights.need(cx, cz, Math.max(frame.x(lo1) - frame.x(lo0), frame.z(la0) - frame.z(la1)) / 2 + 1500, 13);
    rebuild();
    resize();
    new ResizeObserver(resize).observe(canvas);
    new MutationObserver(applyLook).observe(html, { attributes: true, attributeFilter: ['data-theme', 'data-season'] });
    document.addEventListener('rm:units', () => {
      for (const el of root.querySelectorAll('[data-ft]')) el.textContent = elev(+el.dataset.ft);
      for (const el of root.querySelectorAll('[data-km]')) el.textContent = dist(+el.dataset.km * 1000);
    });
    document.addEventListener('visibilitychange', () => !document.hidden && kick());
    const seen = new IntersectionObserver((es) => {
      visible = es.some((e) => e.isIntersecting);
      if (visible) kick();
    });
    seen.observe(root);
    canvas.tabIndex = 0;
    canvas.removeAttribute('aria-hidden');
    canvas.setAttribute('role', 'img');
    setView('road');
    warm();
  }

  /* Compile the shaders and upload the textures while the view is still below
     the fold: done on its first frame in view, they stalled the scroll for a
     third of a second. The compile runs off the main thread where the browser
     can (parallel shader compile); the textures go up one per idle moment. */
  function warm() {
    try {
      renderer.setRenderTarget(pass.rt);
      const a = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      Promise.all([a, renderer.compileAsync(pass.quadScene, pass.quadCam)]).catch(() => {});
    } catch {
      renderer.setRenderTarget(null);
    }
    const texs = new Set();
    const add = (v) => v?.isTexture && texs.add(v);
    scene.traverseVisible((ob) => {
      for (const m of [].concat(ob.material || [])) {
        for (const k in m) add(m[k]);
        if (m.uniforms) for (const u of Object.values(m.uniforms)) add(u.value);
      }
    });
    add(pass.atlas);
    const list = [...texs];
    const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1500 }) : (f) => setTimeout(f, 60);
    const next = () => {
      const t = list.shift();
      if (!t) return;
      try {
        renderer.initTexture(t);
      } catch {
        /* drawn on its first frame instead */
      }
      idle(next);
    };
    idle(next);
  }

  const io = new IntersectionObserver(
    (es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      routeLines('pikes-peak')
        .then(start)
        .catch((err) => {
          console.warn('[pikes] 3D view failed:', err);
          if (statusEl) statusEl.textContent = 'The 3D view could not load here.';
        });
    },
    { rootMargin: '700px 0px' },
  );
  io.observe(root);
  return { select, setView };
}
