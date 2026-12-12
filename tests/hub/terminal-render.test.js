import { test, ok, eq } from './run.js';
import { createSpaceRenderer, glyphAtlas } from '../../src/terminal/space-render.js';
import { bakeSky } from '../../src/terminal/sky.js';
import { SHAPE, clumps } from '../../src/terminal/hole.js';
import { introAt, INTRO } from '../../src/terminal/intro.js';
import { cameraBasis, bandNormal } from '../../src/terminal/view-camera.js';
import { eraAt } from '../../src/terminal/eras.js';
import { layout, loadBodies } from '../../src/terminal/bodies.js';

const THREE = await import('three');
const W = 240;
const H = 150;

// A renderer on its own canvas, with a small sky
async function rig({ float = true, sky = true, custom = null, bodies = null } = {}) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  const baked = custom ? custom(renderer) : sky ? bakeSky(THREE, renderer, { size: 32, band: new THREE.Vector3(...bandNormal(cameraBasis(16))), float }) : null;
  const atlas = await glyphAtlas(THREE, 1);
  const r = createSpaceRenderer(THREE, renderer, { sky: baked, atlas, float, bodies });
  r.setSize(W, H, 1);
  return {
    r,
    canvas,
    dispose() {
      r.dispose();
      baked?.dispose();
      atlas.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
const frame = (d, more = {}) => ({
  t: 0,
  cam: cameraBasis(d),
  tan: [SHAPE.tanX.wide, (SHAPE.tanX.wide * H) / W],
  clumps: clumps(0, 28),
  ascii: false,
  intro: introAt(99),
  snap: null,
  ...more,
});
const lum = (d, i) => 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
// The canvas as RGBA bytes, top row first
function screen(canvas) {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(canvas, 0, 0);
  return { w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
}

test('render: dark shadow, bright arc above it, brighter approaching side', async () => {
  const k = await rig({ sky: false });
  try {
    k.r.render(frame(16));
    const { w, h, data } = k.r.readTrace();
    const cx = Math.floor(w / 2);
    const cy = Math.floor(h / 2);
    ok(lum(data, cy * w + cx) < 0.02, `centre ${lum(data, cy * w + cx)}`);
    const ty = (SHAPE.tanX.wide * H) / W;
    const sr = Math.round((0.159 / ty) * (h / 2));
    let best = 0;
    for (let r = cy - sr - 8; r <= cy - sr + 1; r++) for (let c = cx - 2; c <= cx + 2; c++) best = Math.max(best, lum(data, r * w + c));
    ok(best > 0.15, `arc ${best} (radius ${sr})`);
    let left = 0;
    let right = 0;
    const third = Math.floor(w / 3);
    for (let r = 0; r < h; r++)
      for (let c = 0; c < third; c++) {
        left += lum(data, r * w + c);
        right += lum(data, r * w + (w - 1 - c));
      }
    ok(left > 1.3 * right, `left ${left} right ${right}`);
  } finally {
    k.dispose();
  }
});

test('render: zooming in makes the shadow bigger', async () => {
  const k = await rig();
  try {
    const dark = (d) => {
      k.r.render(frame(d));
      const { w, h, data } = k.r.readTrace();
      const cy = Math.floor(h / 2);
      let n = 0;
      for (let c = 0; c < w; c++) if (lum(data, cy * w + c) < 1e-4) n++;
      return n;
    };
    const far = dark(16);
    const near = dark(8);
    ok(far > 0 && near > 1.5 * far, `d16 ${far} d8 ${near}`);
  } finally {
    k.dispose();
  }
});

test('render: ASCII on and off look different; ASCII traces up to 4×4 per cell', async () => {
  const k = await rig();
  try {
    k.r.render(frame(16));
    const a = screen(k.canvas).data;
    k.r.render(frame(16, { ascii: true }));
    eq(JSON.stringify(k.r.traceSize), JSON.stringify({ w: Math.min(Math.ceil(W * 0.75), 4 * Math.ceil(W / 4.8)), h: Math.min(Math.ceil(H * 0.75), 4 * Math.ceil(H / 9.6)) }));
    const b = screen(k.canvas).data;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i]);
    ok(diff > 1000, `diff ${diff}`);
    let lit = 0;
    for (let i = 0; i < b.length; i += 4) if (b[i] + b[i + 1] + b[i + 2] > 60) lit++;
    ok(lit > 50, `glyph pixels ${lit}`);
  } finally {
    k.dispose();
  }
});

test('render: the scale sets the trace size', async () => {
  const k = await rig();
  try {
    k.r.render(frame(16));
    const full = k.r.traceSize;
    eq(full.w, Math.ceil(W * 0.75));
    k.r.setScale(0.5);
    k.r.render(frame(16));
    ok(Math.abs(k.r.traceSize.w - W * 0.5) <= 1 && Math.abs(k.r.traceSize.h - H * 0.5) <= 1, JSON.stringify(k.r.traceSize));
  } finally {
    k.dispose();
  }
});

test('render: 8-bit targets still draw the hole', async () => {
  const k = await rig({ float: false });
  try {
    k.r.render(frame(16));
    const { w, h, data } = k.r.readTrace();
    const cx = Math.floor(w / 2);
    const cy = Math.floor(h / 2);
    ok(lum(data, cy * w + cx) < 0.02, `centre ${lum(data, cy * w + cx)}`);
    let best = 0;
    for (let i = 0; i < w * h; i++) best = Math.max(best, lum(data, i));
    ok(best > 0.1, `brightest ${best}`);
  } finally {
    k.dispose();
  }
});

test('render: the opening draws the terminal, the collapse line, then space', async () => {
  const k = await rig();
  const snapCanvas = document.createElement('canvas');
  snapCanvas.width = 240;
  snapCanvas.height = 150;
  const g = snapCanvas.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 240, 150);
  g.fillStyle = '#fff';
  for (let y = 10; y < 150; y += 12) g.fillRect(8, y, 200, 6);
  const snap = new THREE.CanvasTexture(snapCanvas);
  try {
    const at = (t) => {
      k.r.render(frame(introAt(t).dist, { intro: introAt(t), snap, t: t * 1000 }));
      return screen(k.canvas);
    };
    const pull = at(0.4).data;
    const done = at(3.6).data;
    let diff = 0;
    for (let i = 0; i < pull.length; i++) diff += Math.abs(pull[i] - done[i]);
    ok(diff > 1000, `pull vs settled ${diff}`);
    const line = at(1.05);
    const row = (y) => {
      let s = 0;
      for (let x = 0; x < line.w; x++) s += line.data[(y * line.w + x) * 4 + 1];
      return s;
    };
    const mid = Math.floor(line.h / 2);
    const off = Math.floor(line.h * 0.2);
    ok(row(mid) > 2 * row(mid - off) && row(mid) > 2 * row(mid + off), `mid ${row(mid)} above ${row(mid - off)} below ${row(mid + off)}`);
  } finally {
    snap.dispose();
    k.dispose();
  }
});



test('render: the starfield survives the ASCII filter', async () => {
  const k = await rig({ custom: (r) => bakeSky(THREE, r, { size: 512, band: new THREE.Vector3(...bandNormal(cameraBasis(16))) }) });
  try {
    k.r.render(frame(120, { ascii: true }));
    const { w, h, data } = screen(k.canvas);
    const cells = new Set();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (data[i] + data[i + 1] + data[i + 2] > 120) cells.add(`${Math.floor(x / 4.8)},${Math.floor(y / 9.6)}`);
      }
    ok(cells.size >= 80, `lit cells ${cells.size}`);
  } finally {
    k.dispose();
  }
});

test('render: the ASCII warp keeps streaks and drops the haze', async () => {
  const k = await rig({ custom: (r) => bakeSky(THREE, r, { size: 512, band: new THREE.Vector3(...bandNormal(cameraBasis(16))) }) });
  try {
    const mid = (INTRO.off + INTRO.warp) / 2;
    const at = introAt(mid);
    k.r.render(frame(at.dist, { ascii: true, intro: at }));
    const { w, h, data } = screen(k.canvas);
    const cells = new Set();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (data[i] + data[i + 1] + data[i + 2] > 120) cells.add(`${Math.floor(x / 4.8)},${Math.floor(y / 9.6)}`);
      }
    const all = Math.ceil(w / 4.8) * Math.ceil(h / 9.6);
    ok(at.streak > 0.9, `streak ${at.streak}`);
    ok(cells.size / all < 0.35 && cells.size > 0, `lit share ${(cells.size / all).toFixed(2)}`);
  } finally {
    k.dispose();
  }
});

// NASA maps once for every body test; and a set whose images all fail
const NASA = loadBodies(THREE, { base: '/Assets/Space/' });
await NASA.ready;
const NONE = loadBodies(THREE, { load: () => Promise.reject(new Error('offline')) });
await NONE.ready;
const MID = [Math.floor(W / 2), Math.floor(H / 2)];
const HOME = cameraBasis(16);
const LAY = layout(HOME);
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm3 = (v) => v.map((x) => x / Math.hypot(...v));
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Screen pixel of a world point at the home view
function pix(c) {
  const r = c.map((x, i) => x - HOME.pos[i]);
  const z = dot3(r, HOME.fwd);
  const tx = SHAPE.tanX.wide;
  const ty = (tx * H) / W;
  return [Math.floor(((dot3(r, HOME.right) / z / tx + 1) / 2) * W), Math.floor((1 - (dot3(r, HOME.up) / z / ty + 1) / 2) * H)];
}
const rgbAt = (s, [x, y]) => [0, 1, 2].map((k) => s.data[(y * s.w + x) * 4 + k] / 255);
const lum3 = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// Mean colour of a (2h+1)² box
function box(s, [cx, cy], h) {
  const m = [0, 0, 0];
  let n = 0;
  for (let y = cy - h; y <= cy + h; y++)
    for (let x = cx - h; x <= cx + h; x++) {
      rgbAt(s, [x, y]).forEach((v, k) => (m[k] += v));
      n++;
    }
  return m.map((v) => v / n);
}
const sat = (c) => (Math.max(...c) - Math.min(...c)) / Math.max(1e-6, Math.max(...c));
// Mean per-pixel saturation and luminance inside the Earth disc
function disc(s) {
  let n = 0;
  let sa = 0;
  let lu = 0;
  for (let y = MID[1] - 24; y <= MID[1] + 24; y++)
    for (let x = MID[0] - 24; x <= MID[0] + 24; x++) {
      if (Math.hypot(x - MID[0], y - MID[1]) > 24) continue;
      const c = rgbAt(s, [x, y]);
      sa += sat(c);
      lu += lum3(c);
      n++;
    }
  return { sat: sa / n, lum: lu / n };
}
// The screen and the raw trace of one frame at position s
async function shot(bodies, s, d = 16, over = {}) {
  const k = await rig({ bodies });
  try {
    k.r.render(frame(d, { era: { ...eraAt(s), ...over } }));
    return { ...screen(k.canvas), trace: k.r.readTrace() };
  } finally {
    k.dispose();
  }
}
const fmt = (c) => c.map((v) => v.toFixed(3)).join(',');

test('render: Present with era and bodies equals Present without bodies', async () => {
  const A = (await shot(null, 3)).data;
  const B = (await shot(NASA, 3)).data;
  let worst = 0;
  for (let i = 0; i < A.length; i++) worst = Math.max(worst, Math.abs(A[i] - B[i]));
  ok(worst <= 1, `max diff ${worst}`);
});

test('render: 1990 has a blue Earth in the middle', async () => {
  const c = box(await shot(NASA, 0), MID, 4);
  const bare = box(await shot(null, 0), MID, 4);
  ok(c[2] > c[0] && lum3(c) > 0.08, `centre ${fmt(c)}`);
  ok(lum3(c) > lum3(bare) + 0.05, `over the bare sky ${fmt(c)} vs ${fmt(bare)}`);
});

test('render: 1990 without images still draws a planet', async () => {
  const c = box(await shot(NONE, 0), MID, 4);
  const bare = box(await shot(null, 0), MID, 4);
  ok(lum3(c) > lum3(bare) + 0.04, `centre ${fmt(c)} vs ${fmt(bare)}`);
});

test('render: 3050 is whiter, with a dark crater', async () => {
  const s0 = await shot(NASA, 0);
  const s1 = await shot(NASA, 1);
  const was = disc(s0);
  const now = disc(s1);
  ok(now.sat < 0.9 * was.sat && now.lum > 1.15 * was.lum, `disc sat ${now.sat.toFixed(3)} vs ${was.sat.toFixed(3)}, lum ${now.lum.toFixed(3)} vs ${was.lum.toFixed(3)}`);
  const { dir, size } = LAY.earth.crater;
  const t1 = norm3(cross3(LAY.earth.pole, dir));
  const t2 = cross3(dir, t1);
  const a = (30 * Math.PI) / 180;
  const ice = norm3(dir.map((v, i) => v + 0.7 * size * (Math.cos(a) * t1[i] + Math.sin(a) * t2[i])));
  const lc = lum3(box(s1, pix(dir.map((v) => v * LAY.earth.r)), 1));
  const li = lum3(box(s1, pix(ice.map((v) => v * LAY.earth.r)), 1));
  ok(lc < 0.3 * li, `crater ${lc.toFixed(3)} vs ice ${li.toFixed(3)}`);
});

test('render: 3090 has a small shadow and a young disk, and no planet', async () => {
  const { w, h, data } = (await shot(null, 2)).trace;
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  let dark = 9;
  let near = 0;
  let far = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const L = lum(data, y * w + x);
      const r = Math.hypot(x - cx, y - cy);
      if (r <= 1.5) dark = Math.min(dark, L);
      if (L > 0.8 && r <= 10) near++;
      if (L > 0.8 && r >= 20 && r <= 60) far++;
    }
  ok(dark < 0.02, `shadow ${dark}`);
  ok(near >= 5, `young disk pixels ${near}`);
  eq(far, 0, 'nothing as large as today');
  const p = pix(HOME.right.map((v) => v * 0.6 * LAY.earth.r));
  const was = lum3(box(await shot(NASA, 0), p, 1));
  const now = lum3(box(await shot(NASA, 2, 16, { debris: 0 }), p, 1));
  ok(now < 0.5 * was, `planet gone ${now.toFixed(3)} vs ${was.toFixed(3)}`);
});

test('render: the Moon is there until it is swallowed', async () => {
  const p = pix(LAY.moon.c);
  for (const s of [0, 2]) {
    const m = lum3(box(await shot(NASA, s), p, 1));
    const bare = lum3(box(await shot(null, s), p, 1));
    ok(m > bare + 0.05, `moon at s=${s}: ${m.toFixed(3)} vs ${bare.toFixed(3)}`);
  }
  const a = rgbAt(await shot(null, 2.7), p);
  const b = rgbAt(await shot(NASA, 2.7), p);
  ok(Math.max(...a.map((v, i) => Math.abs(v - b[i]))) <= 3 / 255, `gone: ${fmt(a)} vs ${fmt(b)}`);
});

test('render: 3090 shows lit debris round the young hole, some in front of it', async () => {
  const A = (await shot(NASA, 2)).trace;
  const Z = (await shot(null, 2)).trace;
  const cx = Math.floor(A.w / 2);
  const cy = Math.floor(A.h / 2);
  let lit = 0;
  let front = 0;
  for (let y = 0; y < A.h; y++)
    for (let x = 0; x < A.w; x++) {
      const r = Math.hypot(x - cx, y - cy);
      const dl = lum(A.data, y * A.w + x) - lum(Z.data, y * A.w + x);
      if (r > 4 && r < 26 && dl > 0.05) lit++;
      if (r <= 10 && Math.abs(dl) > 0.05) front++;
    }
  ok(lit > 150, `lit rock pixels ${lit}`);
  ok(front >= 3, `rocks over the young disk ${front}`);
});
