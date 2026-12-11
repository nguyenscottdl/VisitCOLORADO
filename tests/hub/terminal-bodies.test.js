import { test, ok, eq } from './run.js';
import { TEXTURES, layout, loadBodies } from '../../src/terminal/bodies.js';
import { cameraBasis } from '../../src/terminal/view-camera.js';

const THREE = await import('three');
const BASE = '/Assets/Space/';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => a.map((x, i) => x - b[i]);
const dist = (a, b) => Math.hypot(...sub(a, b));
const home = cameraBasis(16);
const L = layout(home);
// Body centre in the home camera's frame: x right, y up, z ahead
const view = (c) => {
  const r = sub(c, home.pos);
  return { x: dot(r, home.right), y: dot(r, home.up), z: dot(r, home.fwd) };
};

test('bodies: Earth at the hole, Moon lower-left in front, Saturn upper-left behind', () => {
  eq(L.earth.c.join(), '0,0,0');
  eq(L.earth.r, 4.4);
  const m = view(L.moon.c);
  ok(m.x < 0 && m.y < 0 && m.z > 0 && m.z < 16, `moon ${JSON.stringify(m)}`);
  const s = view(L.saturn.c);
  ok(s.x < 0 && s.y > 0 && s.z > 16, `saturn ${JSON.stringify(s)}`);
  for (const b of ['jupiter', 'mars']) ok(view(L[b].c).z > 200, `${b} far`);
  ok(Math.abs(Math.hypot(...L.sun) - 1) < 1e-9, 'sun is a direction');
  ok(dot(L.sun, home.right) > 0 && dot(L.sun, home.up) > 0, 'sun upper right');
});

test('bodies: every body is on screen at the home view', () => {
  const tx = 14 / 30 / 0.55;
  const ty = (tx * 800) / 1280;
  for (const b of ['moon', 'saturn', 'jupiter', 'mars']) {
    const v = view(L[b].c);
    ok(Math.abs(v.x / v.z) < tx * 0.95 && Math.abs(v.y / v.z) < ty * 0.95, `${b} on screen ${(v.x / v.z / tx).toFixed(2)},${(v.y / v.z / ty).toFixed(2)}`);
  }
});

test('bodies: zooming 6..120 never puts the camera inside a body', () => {
  for (let d = 6; d <= 120; d += 0.5) {
    const p = cameraBasis(d).pos;
    for (const b of ['earth', 'moon', 'saturn']) {
      const reach = L[b].r * (b === 'saturn' ? L.saturn.ring[1] : 1) + 0.5;
      ok(dist(p, L[b].c) > reach, `${b} at d=${d}`);
    }
  }
});

test('bodies: missing images fall back, and the rest still load', async () => {
  const real = (u) => new THREE.ImageLoader().loadAsync(u);
  const k = loadBodies(THREE, { base: BASE, load: (u) => (u.includes('Mars') ? Promise.reject(new Error('404')) : real(u)) });
  try {
    eq(Object.keys(k.tex).sort().join(), Object.keys(TEXTURES).sort().join());
    ok(k.tex.mars.image.width === 1 && k.tex.earth.image.width === 1, 'usable at once');
    const got = await k.ready;
    ok(!got.includes('mars') && got.includes('earth') && got.includes('saturn'), got.join());
    eq(k.tex.mars.image.width, 1, 'mars kept its fallback');
    eq(k.tex.earth.image.width, 2048, 'earth swapped in');
    eq(k.tex.earth.wrapS, THREE.RepeatWrapping);
    eq(k.tex.earth.colorSpace, THREE.SRGBColorSpace);
    eq(k.tex.moonRelief.colorSpace, THREE.NoColorSpace);
  } finally {
    k.dispose();
  }
});

test('bodies: every NASA file is credited', async () => {
  const txt = await (await fetch(`${BASE}CREDITS.txt`, { cache: 'no-store' })).text();
  for (const f of Object.values(TEXTURES)) ok(txt.includes(f), `credit for ${f}`);
  ok(/NASA/.test(txt));
  const readme = await (await fetch('/Assets/Terminal/readme.txt', { cache: 'no-store' })).text();
  ok(/NASA/.test(readme), 'readme credits NASA');
});
