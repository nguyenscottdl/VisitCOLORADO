// Copper 9's baked land: reads the heightmap and masks, and answers heights exactly as the terrain draws them

import { SITES, SPIRE, TRAILS } from './sites.js';
import { HOMES, FAR } from './homes.js';
import { raisePeaks } from './peaks.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// zlib bytes back to raw bytes
async function inflate(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

// a non-interlaced grey or RGBA PNG of 8 or 16 bits: { w, h, channels, depth, data } with one value per sample
export async function decodePng(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (bytes.length < 8 || sig.some((b, i) => bytes[i] !== b)) throw new Error('not a PNG');
  let w = 0;
  let h = 0;
  let depth = 0;
  let colour = 0;
  const parts = [];
  for (let o = 8; o + 8 <= bytes.length; ) {
    const len = dv.getUint32(o);
    const type = String.fromCharCode(...bytes.subarray(o + 4, o + 8));
    const body = bytes.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') {
      w = dv.getUint32(o + 8);
      h = dv.getUint32(o + 12);
      depth = body[8];
      colour = body[9];
      if (body[12] !== 0) throw new Error('interlaced PNGs are not read');
    } else if (type === 'IDAT') parts.push(body);
    else if (type === 'IEND') break;
    o += 12 + len;
  }
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[colour];
  if (!channels || (depth !== 8 && depth !== 16)) throw new Error(`PNG colour ${colour} at ${depth} bits is not read`);
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) (all.set(p, at), (at += p.length));
  const raw = await inflate(all);
  const bpp = (channels * depth) / 8;
  const stride = w * bpp;
  const out = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[row + x - bpp] : 0;
      const b = y ? out[row - stride + x] : 0;
      const c = x >= bpp && y ? out[row - stride + x - bpp] : 0;
      let p = 0;
      if (f === 1) p = a;
      else if (f === 2) p = b;
      else if (f === 3) p = (a + b) >> 1;
      else if (f === 4) {
        const q = a + b - c;
        const pa = Math.abs(q - a);
        const pb = Math.abs(q - b);
        const pc = Math.abs(q - c);
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[row + x] = (raw[src + x] + p) & 255;
    }
  }
  if (depth === 8) return { w, h, channels, depth, data: out };
  const data = new Uint16Array(w * h * channels);
  for (let i = 0; i < data.length; i++) data[i] = (out[2 * i] << 8) | out[2 * i + 1];
  return { w, h, channels, depth, data };
}

// a 16-bit grey PNG: { w, h, data: Uint16Array }
export async function decodePng16(bytes) {
  const p = await decodePng(bytes);
  if (p.depth !== 16 || p.channels !== 1) throw new Error('not a 16-bit grey PNG');
  return { w: p.w, h: p.h, data: p.data };
}

// a smooth line through the bends, a point every step metres
function curve(bends, step) {
  const out = [];
  const at = (i) => bends[Math.min(bends.length - 1, Math.max(0, i))];
  let left = 0;
  for (let i = 0; i < bends.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const p = (t) => [0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3));
    let last = p(0);
    for (let k = 1; k <= 40; k++) {
      const q = p(k / 40);
      left -= Math.hypot(q[0] - last[0], q[1] - last[1]);
      last = q;
      if (left <= 0) (out.push(q), (left += step));
    }
  }
  const end = bends[bends.length - 1];
  if (Math.hypot(end[0] - out.at(-1)[0], end[1] - out.at(-1)[1]) > step / 2) out.push([...end]);
  return out;
}

// levels a pad under each later place and grades a trail to it; returns the roads with the trails added, each from the landing on
function groundworks(land, roads) {
  const { heights, mask, res, cell, size, height, lake } = land;
  const ease = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  // each sample within reach of (x, z): fn(index, distance)
  const each = (x, z, reach, fn) => {
    for (let j = Math.max(0, Math.ceil((z - reach + size / 2) / cell)); j <= Math.min(res - 1, Math.floor((z + reach + size / 2) / cell)); j++)
      for (let i = Math.max(0, Math.ceil((x - reach + size / 2) / cell)); i <= Math.min(res - 1, Math.floor((x + reach + size / 2) / cell)); i++) {
        const d = Math.hypot(-size / 2 + i * cell - x, -size / 2 + j * cell - z);
        if (d < reach) fn(j * res + i, d);
      }
  };
  // how far a sample may move: not at all on the ice or a road already laid, freely past 12 m from a road
  const held = new Float32Array(res * res).fill(1);
  if (lake) each(lake.x, lake.z, lake.r + 10, (k, d) => (held[k] = ease(lake.r + 2, lake.r + 10, d)));
  const lay = (points) => points.forEach(([x, z]) => each(x, z, 12, (k, d) => (held[k] = Math.min(held[k], ease(6, 12, d)))));
  roads.forEach((r) => lay(r.points));
  const free = (k) => held[k];
  const pad = (s, h = height(s.x, s.z) + (s.lift ?? 0)) => {
    each(s.x, s.z, 1.15 * s.r + 34, (k, d) => {
      heights[k] = h + (heights[k] - h) * (1 - free(k) * (1 - ease(1.15 * s.r + cell, 1.15 * s.r + 34, d)));
      if (d < 1.5 * s.r + 2 * cell) mask[k * 4 + 2] = 0;
    });
  };
  for (const s of SITES) if (s.late) pad(s);
  // the monolith's clearing, on a level with the yard before it
  const yard = SITES.find((s) => s.id === 'stacks');
  if (yard) pad(SPIRE, height(yard.x, yard.z));
  // no wood where levelling left a bank too steep for it
  for (const s of [...SITES.filter((q) => q.late), SPIRE]) each(s.x, s.z, 1.15 * s.r + 40, (k) => {
    if (Math.hypot(heights[k + 1] - heights[k - 1], heights[k + res] - heights[k - res]) > 1.5 * cell) mask[k * 4 + 2] = 0;
  });
  // the crater: a bowl with a low rim
  const hit = SITES.find((s) => s.id === 'crash');
  if (hit) each(hit.x, hit.z, 21, (k, d) => (heights[k] += free(k) * (-1.5 * (1 - ease(5.5, 12, d)) + 0.75 * ease(8, 13.5, d) * (1 - ease(13.5, 21, d)))));
  // the pads stay level from here on
  for (const s of [...SITES, SPIRE]) {
    // a trail may climb a raised pad's shoulder
    const by = s.lift ? 2 : 6;
    each(s.x, s.z, 1.15 * s.r + by, (k, d) => (held[k] = Math.min(held[k], ease(1.15 * s.r, 1.15 * s.r + by, d))));
  }
  const all = [...roads];
  const GRADE = 0.17;
  for (const t of TRAILS) {
    const main = all.find((r) => r.to === t.from);
    if (!main) continue;
    const gap = main.points.map((p) => Math.hypot(p[0] - t.at[0], p[1] - t.at[1]));
    const join = gap.indexOf(Math.min(...gap));
    const shared = main.points.slice(0, join + 1);
    const path = curve([shared.at(-1).slice(0, 2), ...t.via], 4);
    const on = path.map(([x, z]) => SITES.some((s) => Math.hypot(x - s.x, z - s.z) < 1.15 * s.r + (s.late ? 0 : 6)));
    const was = path.map(([x, z]) => height(x, z));
    let h = [...was];
    for (let n = 0; n < 60; n++) h = h.map((v, i) => (i === 0 || i === h.length - 1 || on[i] ? was[i] : 0.25 * h[i - 1] + 0.5 * v + 0.25 * h[i + 1]));
    // no step steeper than the grade, worked out from both ends
    for (let n = 0; n < 900; n++)
      for (let i = 1; i < h.length; i++) {
        const over = Math.abs(h[i] - h[i - 1]) - 4 * GRADE;
        if (over <= 0) continue;
        const s = (Math.sign(h[i] - h[i - 1]) * over) / (on[i] !== on[i - 1] ? 1 : 2);
        if (!on[i] && i < h.length - 1) h[i] -= s;
        if (!on[i - 1] && i > 1) h[i - 1] += s;
      }
    // the bed level across for 5 m to each side, easing back into the land by 17 m
    const best = new Map();
    for (let i = 0; i < path.length - 1; i++)
      for (let q = 0; q < 4; q++) {
        const t = q / 4;
        const y = h[i] + (h[i + 1] - h[i]) * t;
        each(path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t, 17, (k, d) => {
          const b = best.get(k);
          if (!b || d < b[0]) best.set(k, [d, y]);
        });
      }
    for (const [k, [d, y]] of best) {
      heights[k] = y + (heights[k] - y) * (1 - free(k) * (1 - ease(6, 17, d)));
      if (d < 9) mask[k * 4 + 2] = 0;
    }
    lay(path);
    all.push({ to: t.to, from: t.from, trail: true, points: [...shared, ...path.slice(1).map(([x, z], i) => [x, z, h[i + 1]])] });
  }
  // a small level yard for each house that stands alone, the bank round it easing back into the land
  for (const s of HOMES) {
    const h = height(s.x, s.z) + (s.lift ?? 0);
    // two yards close together share the bank between them
    const next = HOMES.filter((q) => q !== s && Math.hypot(q.x - s.x, q.z - s.z) < 1.15 * (q.r + s.r) + 32);
    const apart = (k, d) => {
      const own = Math.max(0, d - 1.15 * s.r - cell);
      return next.reduce((least, q) => {
        const off = Math.max(0, Math.hypot(-size / 2 + (k % res) * cell - q.x, -size / 2 + Math.floor(k / res) * cell - q.z) - 1.15 * q.r - cell);
        return Math.min(least, own ? off / (off + own) : 1);
      }, 1);
    };
    // ground in two yards belongs to the one it lies deeper in
    const others = (k, d) => next.some((q) => d - 1.15 * s.r > Math.hypot(-size / 2 + (k % res) * cell - q.x, -size / 2 + Math.floor(k / res) * cell - q.z) - 1.15 * q.r && d <= 1.15 * s.r + cell);
    each(s.x, s.z, 1.15 * s.r + 16, (k, d) => {
      if (others(k, d)) return;
      heights[k] = h + (heights[k] - h) * (1 - apart(k, d) * free(k) * (1 - ease(1.15 * s.r + cell, 1.15 * s.r + 16, d)));
      if (d < 1.3 * s.r + 2) mask[k * 4 + 2] = 0;
    });
    // no trees where that bank came out steep
    each(s.x, s.z, 1.15 * s.r + 18, (k) => {
      if (Math.hypot(heights[k + 1] - heights[k - 1], heights[k + res] - heights[k - res]) > 1.4 * cell) mask[k * 4 + 2] = 0;
    });
  }
  // the peaks between the areas come last, clear of all of it
  raisePeaks(land, all, [...SITES, SPIRE, ...HOMES, { x: 0, z: 0, r: 26 }]);
  return all;
}

// the land from its bake: heights in metres on a grid of res² samples across size metres, centred on 0
export function makeLand(meta, raw, mask) {
  const { size, res, min, max } = meta;
  const cell = size / (res - 1);
  const k = (max - min) / 65535;
  const heights = new Float32Array(res * res);
  for (let i = 0; i < heights.length; i++) heights[i] = min + raw[i] * k;
  const land = openLand({ size, res, cell, min, max, sun: meta.sun, lake: meta.lake ?? null, roads: [], heights, maskBytes: mask });
  land.roads = groundworks({ heights, mask, res, cell, size, height: land.height, lake: meta.lake, sun: meta.sun }, meta.roads ?? []);
  return land;
}

// the land's questions answered from its plain parts
export function openLand({ size, res, cell, min, max, sun, lake, roads, heights, maskBytes: mask }) {
  const grid = (x) => clamp((x + size / 2) / cell, 0, res - 1);
  // flat across each triangle: (i, j), (i, j+1), (i+1, j) and (i+1, j+1), (i, j+1), (i+1, j)
  function height(x, z) {
    // the rooms behind the doors stand far off the map, on floors of their own
    if (x > FAR) return 0;
    const u = grid(x);
    const v = grid(z);
    const i = Math.min(res - 2, Math.floor(u));
    const j = Math.min(res - 2, Math.floor(v));
    const fx = u - i;
    const fz = v - j;
    const a = heights[j * res + i];
    const b = heights[(j + 1) * res + i];
    const c = heights[(j + 1) * res + i + 1];
    const d = heights[j * res + i + 1];
    return fx + fz <= 1 ? a + fx * (d - a) + fz * (b - a) : c + (1 - fx) * (b - c) + (1 - fz) * (d - c);
  }
  function normal(x, z) {
    const gx = (height(x + cell, z) - height(x - cell, z)) / (2 * cell);
    const gz = (height(x, z + cell) - height(x, z - cell)) / (2 * cell);
    const l = Math.hypot(gx, 1, gz);
    return [-gx / l, 1 / l, -gz / l];
  }
  // the mask's four channels at (x, z), 0..1, read between samples
  function maskAt(x, z) {
    const u = grid(x);
    const v = grid(z);
    const i = Math.min(res - 2, Math.floor(u));
    const j = Math.min(res - 2, Math.floor(v));
    const fx = u - i;
    const fz = v - j;
    const out = [0, 0, 0, 0];
    for (let q = 0; q < 4; q++) {
      const s = (ii, jj) => mask[(jj * res + ii) * 4 + q];
      out[q] = ((s(i, j) * (1 - fx) + s(i + 1, j) * fx) * (1 - fz) + (s(i, j + 1) * (1 - fx) + s(i + 1, j + 1) * fx) * fz) / 255;
    }
    return out;
  }
  return {
    size,
    res,
    cell,
    min,
    max,
    sun,
    // the frozen lake { x, z, r, h } and the roads [{ to, points: [[x, z, h], …] }]: the bake's, then the later places' trails
    lake,
    roads,
    heights,
    maskBytes: mask,
    height,
    normal,
    slope: (x, z) => Math.acos(normal(x, z)[1]),
    mask: maskAt,
  };
}

// fetches and reads the baked land under base; rejects if any file is missing or unreadable
export async function loadLand(base = 'Assets/World/land/') {
  const get = async (f) => {
    const r = await fetch(base + f);
    if (!r.ok) throw new Error(`${f}: ${r.status}`);
    return r;
  };
  const [meta, hb, mb] = await Promise.all([get('land.json').then((r) => r.json()), get('height.png').then((r) => r.arrayBuffer()), get('mask.png').then((r) => r.arrayBuffer())]);
  const [hp, mp] = await Promise.all([decodePng16(new Uint8Array(hb)), decodePng(new Uint8Array(mb))]);
  if (hp.w !== meta.res || mp.w !== meta.res || mp.channels !== 4) throw new Error('the land files do not match');
  return makeLand(meta, hp.data, mp.data);
}
