// Planets and Moon for the year compass: where they sit, and their NASA maps

import { cameraBasis } from './view-camera.js';

export const TEXTURES = {
  earth: 'land_ocean_ice_2048.jpg',
  clouds: 'cloud_combined_2048.jpg',
  moon: 'lroc_color_2k.jpg',
  moonRelief: 'ldem_3_8bit.jpg',
  jupiter: 'PIA07782.jpg',
  mars: 'Mars.jpg',
  saturn: 'Saturn.jpg',
};

export const FALLBACK = {
  earth: '#2b4f7a',
  clouds: '#000000',
  moon: '#8a8580',
  moonRelief: '#808080',
  jupiter: '#c8a77e',
  mars: '#b5552f',
  saturn: '#d9c08a',
};

const DATA = new Set(['clouds', 'moonRelief']);
const norm = (v) => {
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
};
// a·A + b·B + c·C for three axis vectors
const combo = (a, A, b, B, c, C) => A.map((_, i) => a * A[i] + b * B[i] + c * C[i]);
const deg = (r) => (r * 180) / Math.PI;

// World layout, staged around the home camera; the hole is at the origin
export function layout(home = cameraBasis(16)) {
  const { pos: P, fwd: F, right: R, up: U } = home;
  const toCam = norm(P);
  // crater: 15° north, turned a little to the viewer's left
  const lon0 = Math.atan2(toCam[2], toCam[0]);
  const left = norm(combo(1, toCam, -0.25, R, 0, U));
  const turn = Math.sign(Math.atan2(left[2], left[0]) - lon0) || 1;
  const lat = (15 * Math.PI) / 180;
  const lon = lon0 + turn * ((14 * Math.PI) / 180);
  const crater = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
  const tilt = (22 * Math.PI) / 180;
  return {
    sun: norm(combo(0.8, R, 0.45, U, -0.35, F)),
    earth: { c: [0, 0, 0], r: 4.4, pole: [0, 1, 0], crater: { dir: crater, lat: 15, lon: deg(lon), size: 0.55 } },
    moon: { c: combo(1, P, 9, F, 0, U).map((x, i) => x - 2.6 * R[i] - 2.0 * U[i]), r: 1.1 },
    saturn: { c: combo(45, F, -30, R, 14, U), r: 7, ring: [1.24, 2.27], tilt: 22, pole: norm(combo(Math.cos(tilt), U, Math.sin(tilt), F, 0.18, R)) },
    jupiter: { c: combo(300, F, 120, R, 60, U), r: 9 },
    mars: { c: combo(260, F, -150, R, -40, U), r: 3 },
  };
}

// One texture per map: a 1×1 colour at once, the NASA image when it arrives
export function loadBodies(THREE, { base = 'Assets/Space/', load } = {}) {
  const get = load ?? ((url) => new THREE.ImageLoader().loadAsync(url));
  const tex = {};
  for (const key of Object.keys(TEXTURES)) {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    const g = c.getContext('2d');
    g.fillStyle = FALLBACK[key];
    g.fillRect(0, 0, 1, 1);
    const t = new THREE.Texture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.colorSpace = DATA.has(key) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    tex[key] = t;
  }
  let gone = false;
  const ready = Promise.all(
    Object.entries(TEXTURES).map(([key, file]) =>
      Promise.resolve()
        .then(() => get(base + file))
        .then(
          (img) => {
            if (gone || !img) return null;
            tex[key].image = img;
            tex[key].needsUpdate = true;
            return key;
          },
          () => null,
        ),
    ),
  ).then((keys) => keys.filter(Boolean));
  return {
    tex,
    ready,
    dispose() {
      gone = true;
      Object.values(tex).forEach((t) => t.dispose());
    },
  };
}
