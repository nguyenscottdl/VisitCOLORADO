/* The coloured ASCII mosaic of the gallery plates (src/ascii/photo.js) and the
   3D hike view (src/three/ascii-pass.js), for the Denver page: every cell is a
   block of its own colour, inset by a hairline gap so the grid shows, with a
   glyph on top in a darker (day) or lighter (night) shade of the same colour.

   Glyphs follow what a cell is, as the hike view picks them by land cover:
   lit and dark windows, glass, trees, snow, water, edges. Anything else takes
   the density ramp from its brightness and the contrast with its neighbours.

   Scenes are built as a grid of colours (Cells) and painted once into an
   offscreen canvas; a frame then only moves those canvases around. */

export const FONT = '"JetBrains Mono", ui-monospace, Consolas, monospace';

// the ramp has no '-' or '=': at this cell size they read as scan lines
const RAMP = ' .,:;+*xX#%@';
const TREES = 'A^YA';
const SNOW = ".'*+";
const WATER = '~~-~';
const LIT = '#%#@';
const DARK = ':.:,';

/** What a cell is: picks its glyph family. */
export const K = {
  GEN: 1, // density ramp
  LIT: 2, // a lit window
  DARK: 3, // a dark window
  GLASS: 4, // curtain wall: a light ramp
  TREE: 5,
  SNOW: 6,
  WATER: 7,
  SKY: 8, // no glyph unless one is given
  EDGE: 9, // outlines, mullions: the glyph is always given
  FLAT: 10, // a block, no glyph
};

/* ---------- colours as 0xRRGGBB integers ---------- */

export const hex = (s) => parseInt(String(s).replace('#', ''), 16) || 0;
const R = (c) => (c >> 16) & 255;
const G = (c) => (c >> 8) & 255;
const B = (c) => c & 255;
const pack = (r, g, b) => ((clamp8(r) << 16) | (clamp8(g) << 8) | clamp8(b)) >>> 0;
const clamp8 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);

/** a → b by t (0..1). Accepts '#rrggbb' or integers. */
export function mix(a, b, t) {
  if (typeof a === 'string') a = hex(a);
  if (typeof b === 'string') b = hex(b);
  return pack(R(a) + (R(b) - R(a)) * t, G(a) + (G(b) - G(a)) * t, B(a) + (B(b) - B(a)) * t);
}

/** Multiply a colour's channels by k. */
export function scale(c, k) {
  if (typeof c === 'string') c = hex(c);
  return pack(R(c) * k, G(c) * k, B(c) * k);
}

export const lum = (c) => (0.2126 * R(c) + 0.7152 * G(c) + 0.0722 * B(c)) / 255;

const CSS = new Map();
export function css(c) {
  let s = CSS.get(c);
  if (!s) {
    s = `rgb(${R(c)},${G(c)},${B(c)})`;
    if (CSS.size > 20000) CSS.clear();
    CSS.set(c, s);
  }
  return s;
}

/* ---------- hashing ---------- */

export function hash(a, b, s = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- the grid ---------- */

export class Cells {
  /**
   * @param {number} cols
   * @param {number} rows
   * @param {boolean} wrap  columns wrap around (seamless strips)
   */
  constructor(cols, rows, wrap = false) {
    this.cols = cols;
    this.rows = rows;
    this.wrap = wrap;
    const n = cols * rows;
    this.col = new Int32Array(n).fill(-1); // -1: empty, the layer behind shows
    this.kind = new Uint8Array(n);
    this.glyph = new Uint16Array(n); // 0: chosen by kind; 32: none
  }

  /** Index of column c, row r counted from the top; -1 when outside. */
  at(c, r) {
    if (r < 0 || r >= this.rows) return -1;
    if (this.wrap) c = ((c % this.cols) + this.cols) % this.cols;
    else if (c < 0 || c >= this.cols) return -1;
    return r * this.cols + c;
  }

  set(c, r, color, kind = K.GEN, glyph = 0) {
    const i = this.at(c, r);
    if (i < 0) return -1;
    this.col[i] = typeof color === 'string' ? hex(color) : color;
    this.kind[i] = kind;
    this.glyph[i] = typeof glyph === 'string' ? glyph.charCodeAt(0) : glyph;
    return i;
  }

  /** Row y counted from the bottom (the ground). */
  up(c, y, color, kind, glyph) {
    return this.set(c, this.rows - 1 - y, color, kind, glyph);
  }

  fill(c0, r0, w, h, color, kind = K.GEN, glyph = 0) {
    for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) this.set(c, r, color, kind, glyph);
  }

  /** Colour at c, r (rows from the top), or -1. */
  get(c, r) {
    const i = this.at(c, r);
    return i < 0 ? -1 : this.col[i];
  }

  /** Tint everything inside an ellipse towards a colour: lamp glow, haze. */
  glow(cx, cy, rx, ry, color, k) {
    const c0 = typeof color === 'string' ? hex(color) : color;
    for (let r = Math.floor(cy - ry); r <= cy + ry; r++) {
      for (let c = Math.floor(cx - rx); c <= cx + rx; c++) {
        const d = Math.hypot((c - cx) / rx, (r - cy) / ry);
        if (d >= 1) continue;
        const i = this.at(c, r);
        if (i < 0 || this.col[i] < 0) continue;
        this.col[i] = mix(this.col[i], c0, k * (1 - d) * (1 - d));
      }
    }
  }
}

/* ---------- painting ---------- */

function glyphFor(kind, code, L, edge, h, night) {
  if (code) return code === 32 ? '' : String.fromCharCode(code);
  switch (kind) {
    case K.LIT:
      return LIT[(h * 4) | 0];
    case K.DARK:
      return h < 0.55 ? DARK[(h * 7) & 3] : '';
    case K.TREE:
      return TREES[(h * 4) | 0];
    case K.SNOW:
      return SNOW[(h * 4) | 0];
    case K.WATER:
      return h < 0.7 ? WATER[(h * 5.7) | 0] : '';
    case K.SKY:
    case K.FLAT:
    case K.EDGE:
      return '';
    case K.GLASS: {
      const d = Math.min(0.55, (night ? L * 0.6 : (1 - L) * 0.45) + edge);
      return RAMP[Math.min(RAMP.length - 1, (d * RAMP.length) | 0)];
    }
    default: {
      const d = Math.min(1, (night ? L * 0.75 : (1 - L) * 0.62) + edge);
      return RAMP[Math.min(RAMP.length - 1, (d * RAMP.length) | 0)];
    }
  }
}

/** A cell's glyph colour: a darker (day) or lighter (night) shade of its block. */
function inkOf(c, L, night) {
  if (night) return pack(R(c) * 1.25 + 30, G(c) * 1.25 + 30, B(c) * 1.25 + 30);
  const k = L > 0.55 ? 0.55 : 1.35;
  return pack(R(c) * k, G(c) * k, B(c) * k);
}

/** Every cell's brightness (-1 where empty), for the glyph choice. */
export function lumsOf(g) {
  const { col } = g;
  const lums = new Float32Array(col.length);
  for (let i = 0; i < col.length; i++) lums[i] = col[i] < 0 ? -1 : lum(col[i]);
  return lums;
}

/**
 * Paint a grid into a 2D context (already scaled to CSS px).
 * @param {CanvasRenderingContext2D} ctx
 * @param {Cells} g
 * @param {{cw: number, ch: number, paper: string, night: boolean, font: string,
 *          alpha?: number, opaque?: boolean, x0?: number, y0?: number, seed?: number,
 *          c0?: number, c1?: number, lums?: Float32Array}} o
 *   alpha:  how much of the block's own colour shows over the paper
 *   opaque: paper under every filled cell, so it hides the layers behind
 *   c0, c1: paint only these columns, so a big grid can be painted in slices
 *           (by columns: a glyph never spills sideways, so slices don't seam)
 *   lums:   lumsOf(g), when painting in slices
 */
export function paint(ctx, g, o) {
  const { cw, ch, night, font } = o;
  const x0 = o.x0 || 0;
  const y0 = o.y0 || 0;
  const seed = o.seed || 0;
  const alpha = o.alpha ?? (night ? 0.6 : 0.7);
  const paper = hex(o.paper);
  const gap = Math.min(0.5, cw * 0.09);
  const { cols, rows, col, kind, glyph } = g;
  const cA = Math.max(0, o.c0 || 0);
  const cB = Math.min(cols, o.c1 ?? cols);
  const lums = o.lums || lumsOf(g);

  // paper under the filled runs: the layers further back stay hidden
  if (o.opaque !== false) {
    ctx.fillStyle = o.paper;
    for (let r = 0; r < rows; r++) {
      let run = -1;
      for (let c = cA; c <= cB; c++) {
        const on = c < cB && col[r * cols + c] >= 0;
        if (on && run < 0) run = c;
        else if (!on && run >= 0) {
          ctx.fillRect(x0 + run * cw, y0 + r * ch, (c - run) * cw, ch);
          run = -1;
        }
      }
    }
  }

  // blocks
  for (let r = 0; r < rows; r++) {
    for (let c = cA; c < cB; c++) {
      const i = r * cols + c;
      if (col[i] < 0) continue;
      ctx.fillStyle = css(mix(paper, col[i], alpha));
      ctx.fillRect(x0 + c * cw + gap, y0 + r * ch + gap, cw - gap * 2, ch - gap * 2);
    }
  }

  // glyphs
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  for (let r = 0; r < rows; r++) {
    for (let c = cA; c < cB; c++) {
      const i = r * cols + c;
      const color = col[i];
      if (color < 0) continue;
      const L = lums[i];
      const lL = c > 0 ? lums[i - 1] : -1;
      const lU = r > 0 ? lums[i - cols] : -1;
      const edge = (lL < 0 ? 0 : Math.abs(L - lL) * 2) + (lU < 0 ? 0 : Math.abs(L - lU));
      const s = glyphFor(kind[i], glyph[i], L, edge, hash(c, r, seed), night);
      if (!s || s === ' ') continue;
      ctx.fillStyle = css(inkOf(color, L, night));
      ctx.fillText(s, x0 + c * cw, y0 + r * ch + ch / 2);
    }
  }
}

/** Repaint one cell in place (a window lighting up). */
export function paintCell(ctx, g, i, o) {
  const { cw, ch, night } = o;
  const c = i % g.cols;
  const r = (i / g.cols) | 0;
  const x = (o.x0 || 0) + c * cw;
  const y = (o.y0 || 0) + r * ch;
  const color = g.col[i];
  ctx.fillStyle = o.paper;
  ctx.fillRect(x, y, cw, ch);
  if (color < 0) return;
  const gap = Math.min(0.5, cw * 0.09);
  ctx.fillStyle = css(mix(hex(o.paper), color, o.alpha ?? (night ? 0.6 : 0.7)));
  ctx.fillRect(x + gap, y + gap, cw - gap * 2, ch - gap * 2);
  const L = lum(color);
  const s = glyphFor(g.kind[i], g.glyph[i], L, 0, hash(c, r, o.seed || 0), night);
  if (!s) return;
  ctx.font = o.font;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = css(inkOf(color, L, night));
  ctx.fillText(s, x, y + ch / 2);
}

/**
 * Cell size for a font size, snapped to whole device pixels so blocks stay crisp.
 * @returns {{cw: number, ch: number, font: string}}
 */
export function cellSize(fs, dpr) {
  const probe = document.createElement('canvas').getContext('2d');
  const font = `${fs}px ${FONT}`;
  probe.font = font;
  const w = probe.measureText('MMMMMMMMMM').width / 10 || fs * 0.6;
  const cwPx = Math.max(3, Math.round(w * dpr));
  const chPx = Math.max(5, Math.round(fs * 1.3 * dpr));
  return { cw: cwPx / dpr, ch: chPx / dpr, font };
}

/* ---------- 3×5 block letters, for signs ---------- */

const LETTERS = {
  A: ['###', '#.#', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  C: ['###', '#..', '#..', '#..', '###'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  L: ['#..', '#..', '#..', '#..', '###'],
  N: ['#.#', '###', '###', '#.#', '#.#'],
  O: ['###', '#.#', '#.#', '#.#', '###'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['###', '#..', '###', '..#', '###'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
  F: ['###', '#..', '##.', '#..', '#..'],
  G: ['###', '#..', '#.#', '#.#', '###'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  M: ['#.#', '###', '###', '#.#', '#.#'],
  P: ['###', '#.#', '###', '#..', '#..'],
  W: ['#.#', '#.#', '###', '###', '#.#'],
  0: ['###', '#.#', '#.#', '#.#', '###'],
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['##.', '..#', '.#.', '#..', '###'],
  8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '###'],
  ' ': ['...', '...', '...', '...', '...'],
};

/** Width in cells of a word in block letters. */
export const signWidth = (s) => s.length * 4 - 1;

/** Draw block letters with their top-left at c, r (rows from the top). */
export function sign(g, c, r, s, color, kind = K.LIT) {
  [...s.toUpperCase()].forEach((ch, k) => {
    const rows = LETTERS[ch] || LETTERS[' '];
    rows.forEach((line, y) => {
      for (let x = 0; x < 3; x++) if (line[x] === '#') g.set(c + k * 4 + x, r + y, color, kind, '#');
    });
  });
}

/**
 * Block letters scaled up, each dot sx × sy cells: shop signs and painted
 * walls seen up close. color may be a function (c, r, colourUnder) → colour.
 */
export function bigSign(g, c, r, s, sx, sy, color, kind = K.LIT, glyph = '#') {
  [...s.toUpperCase()].forEach((chr, k) => {
    const rows = LETTERS[chr] || LETTERS[' '];
    rows.forEach((line, y) => {
      for (let x = 0; x < 3; x++) {
        if (line[x] !== '#') continue;
        for (let yy = 0; yy < sy; yy++) {
          for (let xx = 0; xx < sx; xx++) {
            const cc = c + (k * 4 + x) * sx + xx;
            const rr = r + y * sy + yy;
            g.set(cc, rr, typeof color === 'function' ? color(cc, rr, g.get(cc, rr)) : color, kind, glyph);
          }
        }
      }
    });
  });
}

export const bigSignWidth = (s, sx) => (s.length * 4 - 1) * sx;
