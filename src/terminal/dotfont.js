// The game's own letters as a font the page and its canvases can write with, built from the dots in dotkanji.js

import { DOTS, HALF } from './dotkanji.js';

export const FAMILY = 'Copper Dots';
const [EM, DOT, FOOT] = [1024, 64, 14];

// a character's dots as rectangles, [column, row, across, down] each
export function boxesOf(c) {
  const [code, wide] = c in DOTS ? [DOTS[c], 16] : [HALF[c], 8];
  if (!code) return [];
  const n = wide / 4;
  const out = [];
  let open = [];
  for (let y = 0; y < 16; y++) {
    const bits = parseInt(code.slice(y * n, (y + 1) * n), 16);
    const next = [];
    for (let x = 0; x < wide; x++) {
      if (!((bits >> (wide - 1 - x)) & 1)) continue;
      const from = x;
      while (x + 1 < wide && (bits >> (wide - 2 - x)) & 1) x++;
      // a run as the one above it only makes that one taller
      const above = open.find((b) => b[0] === from && b[2] === x - from + 1);
      if (above) above[3]++;
      const box = above ?? [from, y, x - from + 1, 1];
      if (!above) out.push(box);
      next.push(box);
    }
    open = next;
  }
  return out;
}

const writer = () => {
  const b = [];
  const w = { b, u8: (...v) => (b.push(...v.map((q) => q & 255)), w), u16: (...v) => (v.forEach((q) => b.push((q >> 8) & 255, q & 255)), w), u32: (...v) => (v.forEach((q) => b.push((q >>> 24) & 255, (q >>> 16) & 255, (q >>> 8) & 255, q & 255)), w) };
  return w;
};

// the font as the bytes of a TrueType file
export function buildFont() {
  const chars = [...new Set([' ', '　', ...Object.keys(HALF), ...Object.keys(DOTS)])].sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
  const [glyf, loca, hmtx] = [writer(), [0, 0], writer().u16(512, 0)];
  let [points, contours] = [0, 0];
  for (const c of chars) {
    const boxes = boxesOf(c);
    const left = boxes.length ? Math.min(...boxes.map((q) => q[0])) * DOT : 0;
    hmtx.u16(c in DOTS || c === '　' ? EM : EM / 2, left);
    if (boxes.length) {
      const pts = boxes.flatMap(([x, y, a, d]) => { const [x0, x1, y1, y0] = [x * DOT, (x + a) * DOT, (FOOT - y) * DOT, (FOOT - y - d) * DOT]; return [[x0, y0], [x0, y1], [x1, y1], [x1, y0]]; });
      const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
      glyf.u16(boxes.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
      boxes.forEach((_, i) => glyf.u16(i * 4 + 3));
      glyf.u16(0).u8(...pts.map(() => 1));
      for (const all of [xs, ys]) all.forEach((v, i) => glyf.u16(v - (i ? all[i - 1] : 0)));
      while (glyf.b.length % 4) glyf.u8(0);
      points = Math.max(points, pts.length);
      contours = Math.max(contours, boxes.length);
    }
    loca.push(glyf.b.length);
  }
  const count = chars.length + 1;
  // runs of neighbouring code points
  const runs = [];
  chars.forEach((c, i) => { const k = c.codePointAt(0); const r = runs.at(-1); if (r && k === r[1] + 1) r[1] = k; else runs.push([k, k, i + 1]); });
  runs.push([0xffff, 0xffff, 0]);
  const n = runs.length;
  const near = 2 ** Math.floor(Math.log2(n));
  const cmap = writer().u16(0, 1, 3, 1).u32(12).u16(4, 16 + 8 * n, 0, 2 * n, 2 * near, Math.log2(near), 2 * (n - near));
  runs.forEach((r) => cmap.u16(r[1]));
  cmap.u16(0);
  runs.forEach((r) => cmap.u16(r[0]));
  runs.forEach((r) => cmap.u16(r[2] - r[0]));
  runs.forEach(() => cmap.u16(0));
  const [up, down] = [FOOT * DOT, (16 - FOOT) * DOT];
  const words = [[1, FAMILY], [2, 'Regular'], [3, FAMILY], [4, FAMILY], [5, 'Version 1.0'], [6, 'CopperDots']];
  const name = writer().u16(0, words.length, 6 + 12 * words.length);
  let at = 0;
  for (const [id, s] of words) (name.u16(3, 1, 0x409, id, s.length * 2, at), (at += s.length * 2));
  for (const [, s] of words) for (const c of s) name.u16(c.charCodeAt(0));
  const tables = {
    'OS/2': writer().u16(4, 640, 400, 5, 0, 512, 512, 0, 128, 512, 512, 0, 448, 64, 384, 0).u8(...Array(10).fill(0)).u32(0, 0x08070000, 0, 0).u8(67, 80, 78, 73).u16(0x40, 32, 0xffe5, up, -down, 0, up, down).u32(0x20001, 0).u16(512, 704, 0, 32, 2),
    cmap,
    glyf,
    head: writer().u32(0x10000, 0x10000, 0, 0x5f0f3cf5).u16(3, EM).u32(0, 0, 0, 0).u16(0, -down, EM, up, 0, 8, 2, 1, 0),
    hhea: writer().u32(0x10000).u16(up, -down, 0, EM, 0, 0, EM, 1, 0, 0, 0, 0, 0, 0, 0, count),
    hmtx,
    loca: writer().u32(...loca),
    maxp: writer().u32(0x10000).u16(count, points, contours, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
    name,
    post: writer().u32(0x30000, 0).u16(-100, 50).u32(1, 0, 0, 0, 0),
  };
  const tags = Object.keys(tables);
  const most = 2 ** Math.floor(Math.log2(tags.length));
  const out = writer().u32(0x10000).u16(tags.length, most * 16, Math.log2(most), (tags.length - most) * 16);
  let spot = 12 + 16 * tags.length;
  const sum = (b) => { let s = 0; for (let i = 0; i < b.length; i += 4) s = (s + (((b[i] ?? 0) << 24) | ((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0))) >>> 0; return s; };
  for (const tag of tags) {
    const { b } = tables[tag];
    out.u8(...[...tag].map((c) => c.charCodeAt(0))).u32(sum(b), spot, b.length);
    spot += (b.length + 3) & ~3;
  }
  const bytes = new Uint8Array(spot);
  bytes.set(out.b);
  let to = out.b.length;
  for (const tag of tags) (bytes.set(tables[tag].b, to), (to += (tables[tag].b.length + 3) & ~3));
  return bytes.buffer;
}

let loading = null;
// puts it on the page; resolves to whether it is there
export function loadDotFont(doc = document) {
  return (loading ??= (async () => {
    try {
      const face = new FontFace(FAMILY, buildFont(), { weight: '100 900' });
      await face.load();
      doc.fonts.add(face);
      return true;
    } catch {
      return false;
    }
  })());
}
