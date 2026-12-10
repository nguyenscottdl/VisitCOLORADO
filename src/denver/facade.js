/* The close-up behind the Denver page: building faces near enough to see every
   window. Scrolling past the hero, the skyline zooms in (skyline.js) and this
   takes over, then slides down from the rooftops to the shopfronts and the
   street as the page goes on.

   A row of six kinds of building, side by side and seamless at the ends:
   - a red-brick LoDo loft: arched windows, flower boxes, a fire escape;
   - a glass office tower: offices behind the curtain wall, a window washer;
   - an Art Deco tower in cream terracotta: gold chevrons, a sunburst crown and
     the Colorado flag;
   - a tan-brick warehouse: big steel windows, a faded painted sign, a water tank;
   - flats with balconies: plants, bikes, chairs, lights strung in winter;
   - a stone hotel with a neon blade sign.
   By night rooms light up behind the glass (lamps, curtains, bookshelves, a cat
   on the sill, the blue of a television); by day the glass holds the sky, the
   clouds and the buildings across the street. The seasons bring flower boxes,
   snow on the sills, icicles and wreaths.

   Painted with the same mosaic as the skyline (mosaic.js). Rows count from the
   top; the strip wraps left to right. */

import { Cells, K, mix, scale, hex, hash, mulberry32, bigSign, bigSignWidth, sign, signWidth } from './mosaic.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function vnoise(x, y, s) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s);
  const b = hash(xi + 1, yi, s);
  const c = hash(xi, yi + 1, s);
  const d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function palette(P) {
  const n = P.night;
  const s = P.season;
  const H = (v) => hex(v);
  return {
    brick: (n ? ['#4a272d', '#552b31', '#40232a', '#4e2e2c'] : ['#a5513b', '#b15d43', '#974936', '#ab5a3e']).map(H),
    mortar: H(n ? '#2b2737' : '#dccbb0'),
    tan: (n ? ['#423438', '#4a3b3d', '#3d3035'] : ['#c79f76', '#d2ac84', '#bc936b']).map(H),
    terra: H(n ? '#383c52' : '#e8d9b9'),
    terraDk: H(n ? '#2b2f45' : '#ccb994'),
    stone: H(n ? '#323850' : '#d6cab1'),
    stoneDk: H(n ? '#262c42' : '#b0a388'),
    conc: H(n ? '#2d3955' : '#e3e6e7'),
    concDk: H(n ? '#222c46' : '#b8c0c8'),
    trim: H(n ? '#5e586a' : '#f5eddb'),
    trimDk: H(n ? '#3f3a4e' : '#cbbd9d'),
    iron: H(n ? '#0a1222' : '#252a34'),
    ironHi: H(n ? '#2a3a5c' : '#4a5260'),
    bronze: H(n ? '#41352a' : '#6e5638'),
    wood: H(n ? '#3e2c24' : '#7a5236'),
    gold: H(n ? '#e8b64c' : '#c8972a'),
    goldHi: H(n ? '#f7d67e' : '#e6bf52'),
    glass: H(n ? '#0a1834' : '#3a5a86'),
    spandrel: H(n ? '#0f203e' : '#223c64'),
    mull: H(n ? '#26406a' : '#d3dbe4'),
    sil: H(n ? '#1b1322' : '#3b3542'),
    lights: ['#f2c45a', '#f0b04a', '#e89a3c', '#f6e3b4', '#ffd27a', '#f2c45a'].map(H),
    office: H(n ? '#8ea6c6' : '#cfe0f2'),
    tube: H('#f2f8ff'),
    screen: H('#8fd8ff'),
    tv: H('#6fa0ff'),
    curtain: (n ? ['#9a3a44', '#36609a', '#b88f3a', '#4f7d52', '#7c5294', '#c9c0ae'] : ['#c8553d', '#2f6db5', '#d4af4a', '#3f8f6c', '#8a5aa0', '#efe7d6']).map(H),
    leaf: H({ winter: n ? '#1d3a30' : '#3f7a52', spring: n ? '#2a5a3c' : '#6fb85a', summer: n ? '#1f4f34' : '#3f8f4a', autumn: n ? '#5a3a20' : '#c9772a' }[s]),
    bloom: H({ winter: n ? '#8a2a30' : '#c8302e', spring: n ? '#b56a8c' : '#f2a7c3', summer: n ? '#b03a3a' : '#e04a3a', autumn: n ? '#a0561e' : '#e0902a' }[s]),
    bloom2: H({ winter: n ? '#c9c2b0' : '#ffffff', spring: n ? '#cfc6b4' : '#fff6e8', summer: n ? '#c9a03a' : '#f2c53a', autumn: n ? '#7a3a1e' : '#b5482a' }[s]),
    snow: H(P.snow),
    ice: H(n ? '#9fb6d8' : '#cfe3f5'),
    walk: H(n ? '#18294a' : '#d8cfbd'),
    curb: H(n ? '#2a4572' : '#a39c90'),
    road: H(n ? '#0a1428' : '#4b5360'),
    lane: H(n ? '#c9a44a' : '#e3b93a'),
    zebra: H(n ? '#8a93a8' : '#f4f1ea'),
    lampLight: H('#ffe2a0'),
    neon: H(n ? '#ff5a46' : '#c8402e'),
    neonBlue: H(n ? '#7fd0ff' : '#1d6fb5'),
    bulbs: ['#ff5a46', '#f2c45a', '#7fd0ff', '#8fe08a'].map(H),
    flag: [H(n ? '#1d3f7a' : '#1f4fa8'), H(n ? '#c9c2b0' : '#ffffff'), H(n ? '#c9382c' : '#d0312d'), H(n ? '#e8b64c' : '#f2c230')],
  };
}

/**
 * @param {{width: number, rows: number, Rs: number, P: object, A: number, seed: number, units: object[]|null}} o
 *   width: about how many columns; the strip ends where its last building does,
 *          so it may come out a little wider
 *   Rs: rows in one screen; A: a cell's width over its height;
 *   units: collects windows that can switch on and off (night only)
 * @returns {Cells}
 */
export function genFacade({ width, rows, Rs, P, A, seed, units }) {
  let cols = width;
  let g = null;
  const C = palette(P);
  const N = P.night;
  const S = P.season;
  const rnd = mulberry32(seed);
  const pick = (arr) => arr[(rnd() * arr.length) | 0];
  const put = (c, r, col, kind = K.GEN, glyph = 0) => g.set(c, r, col, kind, glyph);
  const rect = (c0, r0, w, h, col, kind = K.GEN, glyph = 0) => {
    for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) put(c, r, typeof col === 'function' ? col(c, r) : col, kind, glyph);
  };

  // sizes: a storey is about a sixth of the screen
  const fh = Math.max(13, Math.round(Rs * 0.155));
  const wh = Math.max(8, Math.round(fh * 0.62));
  const ww = Math.max(9, Math.round((wh * 0.72) / A));
  const road = Math.max(7, Math.round(Rs * 0.09));
  const walk = Math.max(5, Math.round(Rs * 0.075));
  const curbR = rows - road - 1;
  const gy = curbR - walk; // the first sidewalk row: buildings stand on it
  const sh = Math.round(fh * 1.45); // the shopfront storey
  const top = gy - sh; // where the upper floors begin, counted up from here

  /* ---------- what the glass shows ---------- */

  const SK = P.sky.map(hex);
  const across = (c) => rows * 0.52 + (vnoise(c / 46, 0, 77) - 0.5) * Rs * 0.6;
  /* by day: the sky, clouds and the buildings across the street, mirrored */
  function mirror(c, r) {
    const t = clamp(r / (rows * 0.7), 0, 1);
    let col = mix(SK[0], SK[2], t);
    const cl = vnoise(c / 30, r / 8, 78) * 0.7 + vnoise(c / 9, r / 3, 79) * 0.3;
    if (cl > 0.56) col = mix(col, 0xffffff, Math.min(0.75, (cl - 0.56) * 3.2));
    if (r > across(c)) {
      col = mix(col, 0x46506a, 0.5);
      if (c % 5 < 2 && r % 4 < 2) col = mix(col, 0xc4d6ea, 0.45);
    }
    if ((c + r * 2.2 + seed) % 96 < 6) col = mix(col, 0xffffff, 0.35);
    return col;
  }
  /* by night: dark glass with a soft sheen and a few lights from across the street */
  function darkGlass(c, r) {
    let col = mix(C.glass, 0x1d3560, vnoise(c / 30, r / 10, 81) * 0.55);
    if ((c + r * 2.2 + seed) % 118 < 5) col = mix(col, 0x3a5a90, 0.4);
    if (r > across(c) && hash(c, r, 82) < 0.025) col = mix(col, C.lights[0], 0.45);
    return col;
  }

  /* ---------- rooms behind the glass ---------- */

  /**
   * A lit room seen through a window, by night; or the hints of one by day.
   * The frame and the glazing bars are drawn afterwards.
   */
  function room(c0, r0, w, h, o = {}) {
    const R = mulberry32((hash(c0, r0, seed) * 4294967296) >>> 0);
    const chance = (p) => R() < p;
    const tv = N && chance(0.16);
    let wall = o.wall ?? C.lights[(R() * C.lights.length) | 0];
    if (tv) wall = mix(wall, C.tv, 0.6);
    const deep = scale(wall, 0.62);
    const curtain = C.curtain[(R() * C.curtain.length) | 0];
    const silC = mix(C.sil, wall, 0.12);
    const cells = [];

    // the wall, lit from the middle; by day the sky in the glass
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const X = c0 + c;
        const Y = r0 + r;
        if (N) {
          const dx = (c + 0.5) / w - 0.5;
          const dy = (r + 0.5) / h - 0.42;
          put(X, Y, mix(wall, deep, Math.min(1, Math.hypot(dx * 1.1, dy) * 1.6) * 0.85), K.GEN);
        } else put(X, Y, mirror(X, Y), K.GLASS);
      }
    }
    const shadow = (X, Y, k) => put(X, Y, N ? mix(g.get(X, Y), silC, k) : mix(g.get(X, Y), C.sil, k * 0.45), K.FLAT);

    // a bookshelf against one side
    if (N && w >= 12 && chance(0.22)) {
      const bw = Math.max(4, Math.round(w * 0.3));
      const bx = chance(0.5) ? c0 : c0 + w - bw;
      for (let r = 1; r < h; r++) {
        for (let c = 0; c < bw; c++) {
          if (r % 3 === 0) put(bx + c, r0 + r, C.wood, K.EDGE, '_');
          else put(bx + c, r0 + r, mix(C.curtain[(hash(c, r, 5) * 6) | 0], wall, 0.25), K.EDGE, '|');
        }
      }
    }
    // a framed picture
    if (N && chance(0.3)) {
      const pw = Math.max(3, Math.round(w * 0.22));
      const px = c0 + 2 + ((R() * Math.max(1, w - pw - 4)) | 0);
      const py = r0 + Math.max(1, Math.round(h * 0.18));
      for (let c = 0; c < pw; c++) {
        put(px + c, py, C.gold, K.EDGE, c === 0 ? '[' : c === pw - 1 ? ']' : '-');
        put(px + c, py + 1, c === 0 || c === pw - 1 ? C.gold : mix(C.curtain[(R() * 6) | 0], wall, 0.3), K.EDGE, c === 0 ? '[' : c === pw - 1 ? ']' : '~');
      }
    }
    // a pendant lamp, or a standing lamp
    if (N && chance(0.22)) {
      const lx = c0 + Math.round(w * (0.3 + R() * 0.4));
      for (let r = 0; r < Math.round(h * 0.25); r++) put(lx, r0 + r, silC, K.EDGE, '|');
      const ly = r0 + Math.round(h * 0.25);
      put(lx - 1, ly, mix(wall, 0xffffff, 0.6), K.LIT, '(');
      put(lx, ly, 0xfff4cf, K.LIT, 'o');
      put(lx + 1, ly, mix(wall, 0xffffff, 0.6), K.LIT, ')');
    } else if (N && chance(0.35)) {
      const lx = c0 + 1 + ((R() * Math.max(1, w - 6)) | 0);
      const ly = r0 + Math.round(h * 0.42);
      for (let c = 0; c < 5; c++) put(lx + c, ly, 0xfff1c8, K.LIT, c === 0 ? '/' : c === 4 ? '\\' : '#');
      for (let c = 1; c < 4; c++) put(lx + c, ly - 1, 0xfff6dc, K.LIT, '_');
      for (let r = ly + 1; r < r0 + h; r++) put(lx + 2, r, silC, K.EDGE, '|');
      g.glow(lx + 2, ly, Math.min(w * 0.5, 8), Math.min(h * 0.5, 4), 0xfff1c8, 0.3);
    }
    // someone at the window
    if (chance(N ? 0.3 : 0.08) && w >= 9 && h >= 8) {
      const px = c0 + 1 + ((R() * Math.max(1, w - 8)) | 0);
      const hy = r0 + h - 6;
      for (let c = 2; c < 5; c++) for (let r = 0; r < 2; r++) shadow(px + c, hy + r, 0.92);
      put(px + 3, hy + 2, N ? silC : mix(g.get(px + 3, hy + 2), C.sil, 0.4), K.FLAT);
      for (let r = hy + 3; r < r0 + h; r++) for (let c = r === hy + 3 ? 1 : 0; c < (r === hy + 3 ? 6 : 7); c++) shadow(px + c, r, 0.92);
    }
    // a plant, or the cat, on the sill
    if (chance(0.38)) {
      const px = c0 + 1 + ((R() * Math.max(1, w - 5)) | 0);
      const pot = N ? mix(0x8a4a2e, wall, 0.2) : 0xa8603a;
      for (let c = 0; c < 3; c++) put(px + c, r0 + h - 1, pot, K.EDGE, c === 1 ? '=' : '_');
      const leaf = N ? mix(C.leaf, silC, 0.45) : C.leaf;
      for (let r = 2; r <= 3; r++) for (let c = -1; c < 4; c++) if (hash(px + c, r, 9) < (r === 2 ? 0.9 : 0.55)) put(px + c, r0 + h - r, leaf, K.TREE);
    } else if (chance(0.12) && w >= 8) {
      const px = c0 + 1 + ((R() * Math.max(1, w - 7)) | 0);
      const y = r0 + h - 1;
      const cat = N ? silC : 0x3b3542;
      for (let c = 0; c < 4; c++) put(px + c, y, cat, K.FLAT);
      put(px + 3, y - 1, cat, K.FLAT);
      put(px + 4, y - 1, cat, K.FLAT);
      put(px + 3, y - 2, cat, K.EDGE, '^');
      put(px + 4, y - 2, cat, K.EDGE, '^');
      put(px - 1, y, cat, K.EDGE, '~');
    }
    // curtains, or blinds
    if (chance(0.55)) {
      const cw = Math.max(2, Math.round(w * 0.2));
      const fab = N ? mix(curtain, wall, 0.35) : mix(curtain, mirror(c0, r0), 0.3);
      for (let r = 0; r < h; r++) {
        const tie = Math.abs(r - Math.round(h * 0.55)) <= 0 ? 1 : 0;
        for (let c = 0; c < cw - tie; c++) {
          put(c0 + c, r0 + r, scale(fab, c % 2 ? 0.88 : 1), K.EDGE, c === cw - tie - 1 ? ')' : '|');
          put(c0 + w - 1 - c, r0 + r, scale(fab, c % 2 ? 0.88 : 1), K.EDGE, c === cw - tie - 1 ? '(' : '|');
        }
      }
    } else if (chance(0.45)) {
      const bh = Math.max(2, Math.round(h * (0.2 + R() * 0.5)));
      const slat = N ? mix(wall, 0xffffff, 0.25) : 0xf1ede4;
      for (let r = 0; r < bh; r++) for (let c = 0; c < w; c++) put(c0 + c, r0 + r, r % 2 ? scale(slat, 0.9) : slat, K.EDGE, r === bh - 1 ? '_' : '=');
    }
    if (N) for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) cells.push(g.at(c0 + c, r0 + r));
    return { cells, tv };
  }

  /** Make a lit room switchable, and maybe start it dark. */
  function lights(rm, startOn) {
    if (!N || !rm.cells.length) return;
    const lit = rm.cells.map((i) => g.col[i]);
    const litK = rm.cells.map((i) => g.kind[i]);
    const litG = rm.cells.map((i) => g.glyph[i]);
    const dark = rm.cells.map((i) => mix(darkGlass(i % cols, (i / cols) | 0), g.col[i], 0.13));
    const u = { cells: rm.cells, lit, litK, litG, dark, on: true };
    if (!startOn) toggleUnit(g, u);
    if (units && hash(rm.cells[0], 3, seed) < 0.5) units.push(u);
  }

  /* ---------- windows ---------- */

  /**
   * A punched window with its frame, glazing bars and sill.
   * o: { frame, bars: [across, down], sill, arch, lit, box, deco }
   */
  function windowAt(c0, r0, w, h, o) {
    const rm = room(c0 + 1, r0 + 1, w - 2, h - 2, o);
    lights(rm, hash(c0, r0, seed + 1) < (o.lit ?? 0.55));
    const frame = o.frame ?? C.trim;
    const [nx, ny] = o.bars || [1, 1];
    // glazing bars
    for (let k = 1; k < nx; k++) {
      const c = c0 + Math.round((w * k) / nx);
      for (let r = r0 + 1; r < r0 + h - 1; r++) put(c, r, frame, K.EDGE, '|');
    }
    for (let k = 1; k < ny; k++) {
      const r = r0 + Math.round((h * k) / ny);
      for (let c = c0 + 1; c < c0 + w - 1; c++) put(c, r, frame, K.EDGE, g.glyph[g.at(c, r)] === 124 ? '+' : '-');
    }
    // the frame
    for (let c = c0; c < c0 + w; c++) {
      put(c, r0, frame, K.EDGE, '-');
      put(c, r0 + h - 1, frame, K.EDGE, '_');
    }
    for (let r = r0; r < r0 + h; r++) {
      put(c0, r, frame, K.EDGE, '|');
      put(c0 + w - 1, r, frame, K.EDGE, '|');
    }
    // the sill: snow on it in winter, icicles under it
    const sill = o.sill ?? C.stone;
    for (let c = c0 - 1; c <= c0 + w; c++) {
      put(c, r0 + h, P.snowy && hash(c, r0, 4) < 0.9 ? C.snow : sill, P.snowy ? K.SNOW : K.EDGE, P.snowy ? 0 : '=');
      if (P.snowy && hash(c, r0, 6) < 0.3) put(c, r0 + h + 1, C.ice, K.EDGE, hash(c, r0, 7) < 0.5 ? "'" : '|');
    }
    // a flower box, out of winter
    if (o.box && !P.snowy) {
      for (let c = c0; c < c0 + w; c++) {
        put(c, r0 + h, C.wood, K.EDGE, '=');
        for (let r = 1; r <= 2; r++) {
          const h0 = hash(c, r0 + r, 8);
          if (r === 2 && h0 < 0.35) continue;
          const col = h0 < 0.3 ? C.bloom : h0 < 0.45 ? C.bloom2 : C.leaf;
          put(c, r0 + h - r, N ? scale(col, 0.85) : col, h0 < 0.45 ? K.EDGE : K.TREE, h0 < 0.45 ? (h0 < 0.15 ? '@' : 'o') : 0);
        }
      }
    }
    // a wreath in winter; lights round the frame at night
    if (S === 'winter' && hash(c0, r0, 12) < 0.14 && w >= 9) {
      const cx = c0 + w / 2 - 0.5;
      const cy = r0 + h * 0.36;
      const rx = Math.min(4, w * 0.22);
      const ry = Math.max(1.6, rx * A * 1.1);
      for (let r = Math.floor(cy - ry - 1); r <= cy + ry + 1; r++) {
        for (let c = Math.floor(cx - rx - 1); c <= cx + rx + 1; c++) {
          const d = Math.hypot((c - cx) / rx, (r - cy) / ry);
          if (d > 0.55 && d < 1.15) put(c, r, hash(c, r, 13) < 0.15 ? C.bloom : N ? 0x1f4a2a : 0x2f6b3a, K.EDGE, hash(c, r, 14) < 0.15 ? 'o' : '*');
        }
      }
      put(Math.round(cx), Math.round(cy + ry + 1), C.bloom, K.EDGE, 'v');
    }
    if (N && S === 'winter' && hash(c0, r0, 15) < 0.12) {
      for (let c = c0; c < c0 + w; c++) put(c, r0, C.bulbs[c % 4], K.LIT, 'o');
    }
  }

  /* ---------- walls ---------- */

  function brickWall(c0, r0, w, h, tones) {
    for (let r = r0; r < r0 + h; r++) {
      const off = (r & 1) * 2;
      for (let c = c0; c < c0 + w; c++) {
        const k = c + off;
        if (k % 5 === 0) put(c, r, mix(C.mortar, tones[0], 0.45), K.EDGE, '|');
        else put(c, r, tones[(hash(Math.floor(k / 5), r, 31) * tones.length) | 0], K.EDGE, '_');
      }
    }
  }
  function blockWall(c0, r0, w, h, base, joint, bw, bh) {
    for (let r = r0; r < r0 + h; r++) {
      const course = Math.floor((r - r0) / bh);
      const off = course & 1 ? bw >> 1 : 0;
      for (let c = c0; c < c0 + w; c++) {
        const jr = (r - r0) % bh === bh - 1;
        const jc = (c - c0 + off) % bw === 0;
        if (jr || jc) put(c, r, joint, K.EDGE, jr ? '_' : '|');
        else put(c, r, mix(base, hash(Math.floor((c - c0 + off) / bw), course, 32) < 0.5 ? 0xffffff : 0x000000, 0.03), K.GEN);
      }
    }
  }
  /** A cornice: brackets, dentils and a projecting cap (snow on it in winter). */
  function cornice(c0, w, r, col, dk) {
    for (let c = c0 - 2; c < c0 + w + 2; c++) {
      if (P.snowy && hash(c, r, 16) < 0.92) put(c, r - 4, C.snow, K.SNOW);
      put(c, r - 3, scale(col, 1.06), K.EDGE, '=');
      put(c, r - 2, dk, K.EDGE, '=');
    }
    for (let c = c0 - 1; c < c0 + w + 1; c++) {
      put(c, r - 1, (c - c0) % 2 ? col : dk, K.EDGE, (c - c0) % 2 ? '.' : '|');
      if ((c - c0) % 6 === 0) put(c, r, dk, K.EDGE, 'V');
    }
    if (P.snowy) for (let c = c0 - 2; c < c0 + w + 2; c++) if (hash(c, r, 17) < 0.25) put(c, r - 1, C.ice, K.EDGE, "'");
  }

  /* ---------- the ground floor ---------- */

  const SHOPS = ['COFFEE', 'BOOKS', 'BIKES', 'DELI', 'RECORDS', 'TACOS'];
  function shopfront(c0, w, o = {}) {
    const r0 = top;
    const face = o.face ?? C.wood;
    // the sign board
    const bh = 7;
    rect(c0, r0, w, bh, face, K.EDGE, '=');
    for (let c = c0; c < c0 + w; c++) put(c, r0, scale(face, 0.8), K.EDGE, '_');
    const word = o.word || pick(SHOPS);
    const sx = word.length * 4 * 2 <= w - 4 ? 2 : 1;
    const tw = bigSignWidth(word, sx);
    const signCol = N ? C.goldHi : 0xf6eedc;
    bigSign(g, c0 + Math.round((w - tw) / 2), r0 + 1, word, sx, 1, signCol, N ? K.LIT : K.EDGE, '#');
    if (N) g.glow(c0 + w / 2, r0 + 3, w * 0.5, 4, C.goldHi, 0.12);
    // an awning
    const aw = [C.neon, C.flag[0], C.gold, 0x3f8f6c][(hash(c0, 2, seed) * 4) | 0];
    const ar = r0 + bh;
    for (let r = 0; r < 4; r++) {
      for (let c = c0 + 1 - r; c < c0 + w - 1 + r; c++) {
        const stripe = Math.floor((c - c0 + 40) / 3) % 2;
        const col = stripe ? (N ? scale(aw, 0.8) : aw) : N ? 0xb8b2a0 : 0xf6f0e3;
        put(c, ar + r, col, K.EDGE, r === 3 ? (c % 2 ? 'v' : 'u') : '\\');
      }
    }
    if (P.snowy) for (let c = c0 + 1; c < c0 + w - 1; c++) put(c, ar - 1, C.snow, K.SNOW);
    // the window and the door
    const wr = ar + 4;
    const wHt = gy - wr - 2;
    const door = Math.max(6, Math.round(w * 0.14));
    const dx = o.doorLeft ? c0 + 2 : c0 + w - door - 2;
    const display = N ? mix(C.lights[1], 0xffffff, 0.15) : 0;
    for (let r = wr; r < gy - 2; r++) {
      for (let c = c0; c < c0 + w; c++) {
        const inDoor = c >= dx && c < dx + door;
        const edgeCol = c === c0 || c === c0 + w - 1 || c === dx - 1 || c === dx + door;
        if (edgeCol) put(c, r, face, K.EDGE, '|');
        else if (inDoor) {
          const glassy = r < gy - 3 && c > dx && c < dx + door - 1;
          put(c, r, glassy ? (N ? mix(display, face, 0.3) : mirror(c, r)) : face, glassy ? (N ? K.GEN : K.GLASS) : K.EDGE, glassy ? 0 : '|');
          if (c === dx + door - 2 && r === wr + Math.round(wHt * 0.55)) put(c, r, C.gold, K.EDGE, 'o');
        } else put(c, r, N ? mix(display, scale(display, 0.7), Math.abs((r - wr) / wHt - 0.45)) : mirror(c, r), N ? K.GEN : K.GLASS);
      }
    }
    // in the window: books, cups, bikes... by night clearly, by day faintly
    const shelf = (c, r, col, gl) => put(c, r, N ? col : mix(mirror(c, r), col, 0.45), K.EDGE, gl);
    for (let c = c0 + 2; c < c0 + w - 2; c++) {
      if (c >= dx - 1 && c <= dx + door) continue;
      if (word === 'BOOKS' || word === 'RECORDS') {
        for (let r = wr + 2; r < gy - 3; r++) {
          if ((r - wr) % 4 === 1) shelf(c, r, C.wood, '_');
          else if ((r - wr) % 4 !== 0) shelf(c, r, C.curtain[(hash(c, r, 19) * 6) | 0], '|');
        }
      } else if (word === 'BIKES') {
        const k = (c - c0) % 14;
        const rr = gy - 5;
        if (k === 2 || k === 9) shelf(c, rr, C.iron, 'O');
        if (k > 2 && k < 9) shelf(c, rr - 1, C.neon, k === 5 ? 'A' : '-');
      } else {
        const cr = gy - 5;
        shelf(c, cr, C.wood, '=');
        if (hash(c, 1, 20) < 0.35) shelf(c, cr - 1, N ? 0xf6eedc : 0xffffff, hash(c, 2, 20) < 0.5 ? 'u' : 'o');
        if ((c - c0) % 9 === 4) for (let r = wr; r < wr + 2; r++) shelf(c, r, C.iron, r === wr + 1 ? 'o' : '|');
      }
    }
    // the bulkhead under the window
    for (let c = c0; c < c0 + w; c++) {
      put(c, gy - 2, scale(face, 0.85), K.EDGE, (c - c0) % 6 === 0 ? '|' : '=');
      put(c, gy - 1, scale(face, 0.7), K.EDGE, '_');
    }
    if (N) g.glow(c0 + w / 2, gy + 2, w * 0.6, 4, C.lights[1], 0.22);
  }

  /* ---------- the buildings ---------- */

  function roofline(c0, w, r, stuff) {
    if (stuff === 'tank') {
      const tx = c0 + Math.round(w * 0.6);
      const tw = 14;
      const wood = N ? 0x3a2e2a : 0x8a6a4a;
      for (let k = 0; k < 5; k++) {
        put(tx + 2, r - 1 - k, C.iron, K.EDGE, '|');
        put(tx + tw - 3, r - 1 - k, C.iron, K.EDGE, '|');
        if (k === 2) for (let c = tx + 3; c < tx + tw - 3; c++) put(c, r - 1 - k, C.iron, K.EDGE, c % 2 ? '/' : '\\');
      }
      for (let k = 0; k < 9; k++) for (let c = 0; c < tw; c++) put(tx + c, r - 6 - k, k % 3 === 0 ? scale(wood, 0.72) : scale(wood, c === 0 || c === tw - 1 ? 0.8 : 1), K.EDGE, k % 3 === 0 ? '=' : '|');
      for (let k = 0; k < 4; k++) for (let c = k * 2; c < tw - k * 2; c++) put(tx + c, r - 15 - k, P.snowy ? C.snow : scale(wood, 0.85), P.snowy ? K.SNOW : K.EDGE, c === k * 2 ? '/' : c === tw - k * 2 - 1 ? '\\' : '_');
    } else if (stuff === 'hvac') {
      const hx = c0 + Math.round(w * 0.25);
      for (let k = 0; k < 5; k++) for (let c = 0; c < 12; c++) put(hx + c, r - 1 - k, k === 4 ? (P.snowy ? C.snow : C.concDk) : C.concDk, k === 4 && P.snowy ? K.SNOW : K.EDGE, k === 4 ? '_' : c % 3 === 1 ? '#' : '=');
      for (let k = 0; k < 14; k++) put(c0 + Math.round(w * 0.8), r - 1 - k, C.ironHi, K.EDGE, k % 4 === 3 ? '+' : '|');
      put(c0 + Math.round(w * 0.8), r - 15, N ? C.neon : C.iron, N ? K.LIT : K.EDGE, '*');
    }
  }

  function redBrick(b) {
    const { x, w, roof } = b;
    const pier = b.pier;
    brickWall(x, roof, w, top - roof, C.brick);
    cornice(x, w, roof + 4, C.trimDk, scale(C.trimDk, 0.75));
    roofline(x, w, roof, 'hvac');
    const floors = Math.floor((top - roof - 6) / fh);
    const esc = 1 + ((hash(x, 1, seed) * Math.max(1, b.bays - 2)) | 0);
    for (let f = 0; f < floors; f++) {
      const rt = top - (f + 1) * fh + 2;
      for (let k = 0; k < b.bays; k++) {
        const cx = x + b.margin + k * (ww + pier);
        // a segmental arch of headers over each window, with a keystone
        for (let c = cx - 1; c <= cx + ww; c++) {
          const t = (c - cx + 0.5) / ww - 0.5;
          put(c, rt - 1, scale(C.brick[2], 0.9), K.EDGE, t < -0.2 ? '/' : t > 0.2 ? '\\' : '|');
          if (Math.abs(t) < 0.32) put(c, rt - 2, scale(C.brick[2], 0.9), K.EDGE, t < -0.1 ? '/' : t > 0.1 ? '\\' : '|');
        }
        for (let c = -1; c <= 1; c++) for (let r = 1; r <= 3; r++) put(cx + Math.floor(ww / 2) + c, rt - r, C.stone, K.EDGE, r === 3 ? '_' : '|');
        windowAt(cx, rt, ww, wh, { bars: [2, 2], frame: C.trim, box: hash(k, f, seed + 3) < 0.4, lit: 0.6 });
      }
      // the fire escape: a landing under each floor's windows, stairs between
      const ex = x + b.margin + esc * (ww + pier) - 3;
      const ew = ww + 6;
      const ly = rt + wh;
      for (let c = ex; c < ex + ew; c++) {
        put(c, ly + 1, C.iron, K.EDGE, '=');
        put(c, ly - 3, C.iron, K.EDGE, '-');
        if ((c - ex) % 3 === 0) for (let r = ly - 2; r <= ly; r++) put(c, r, C.iron, K.EDGE, '|');
        if (P.snowy && hash(c, ly, 22) < 0.8) put(c, ly, C.snow, K.SNOW);
      }
      if (f > 0) {
        // stairs down to the landing below
        for (let r = 0; r < fh - 2; r++) put(ex + 2 + Math.round(((ew - 5) * r) / (fh - 3)), ly + 2 + r, C.iron, K.EDGE, '\\');
      } else {
        for (let r = ly + 2; r < ly + 2 + Math.round(fh * 0.4); r++) {
          put(ex + ew - 3, r, C.iron, K.EDGE, '|');
          put(ex + ew - 1, r, C.iron, K.EDGE, '|');
          put(ex + ew - 2, r, C.iron, K.EDGE, '=');
        }
      }
    }
    shopfront(x + 2, w - 4, { word: b.word, face: N ? 0x1f3a5a : 0x24446e });
  }

  function tanBrick(b) {
    const { x, w, roof } = b;
    const pier = b.pier;
    brickWall(x, roof, w, top - roof, C.tan);
    cornice(x, w, roof + 4, C.stone, C.stoneDk);
    roofline(x, w, roof, 'tank');
    // a painted sign, faded into the brick, under the cornice
    const words = ['DRY GOODS', 'EST 1889'];
    const sx = bigSignWidth(words[0], 2) <= w - 8 ? 2 : 1;
    const paintC = N ? 0x8a8070 : 0xf1e6cc;
    const fade = (c, r, under) => mix(under < 0 ? C.tan[0] : under, paintC, (N ? 0.35 : 0.55) * (0.75 + 0.25 * hash(c, r, 23)));
    let sy = roof + 7;
    // the old paint behind the letters, darker than the brick
    for (let r = sy - 1; r < sy + 19; r++) {
      for (let c = x + 3; c < x + w - 3; c++) {
        const i = g.at(c, r);
        if (i >= 0) g.col[i] = mix(g.col[i], N ? 0x1a1420 : 0x6a3a2a, 0.28);
      }
    }
    bigSign(g, x + Math.round((w - bigSignWidth(words[0], sx)) / 2), sy, words[0], sx, 2, fade, K.EDGE, '_');
    sy += 12;
    bigSign(g, x + Math.round((w - bigSignWidth(words[1], 1)) / 2), sy, words[1], 1, 1, fade, K.EDGE, '_');
    const floors = Math.floor((top - roof - 6 - 20) / fh);
    const big = ww + 4;
    for (let f = 0; f < floors; f++) {
      const rt = top - (f + 1) * fh + 1;
      for (let k = 0; k < b.bays; k++) {
        const cx = x + b.margin + k * (big + pier);
        // a flat stone lintel with a keystone
        for (let c = cx - 1; c <= cx + big; c++) put(c, rt - 1, C.stone, K.EDGE, c === cx + (big >> 1) ? '#' : '=');
        windowAt(cx, rt, big, wh + 1, { bars: [4, 3], frame: N ? 0x24304a : 0x3a4250, sill: C.stone, lit: 0.45 });
      }
    }
    shopfront(x + 2, w - 4, { word: b.word, face: N ? 0x3a1f24 : 0x6a2a2a, doorLeft: true });
  }

  function glassTower(b) {
    const { x, w } = b;
    const pw = Math.max(7, Math.round(ww * 0.9));
    const zones = Math.max(2, Math.round(3 * (ww / pw)));
    // the curtain wall, floor by floor, from the top of the strip down
    for (let rt = top - fh; rt > -fh; rt -= fh) {
      const f = Math.round((top - rt) / fh);
      for (let c = x; c < x + w; c++) {
        const k = c - x;
        const zone = Math.floor(k / (pw * zones));
        const on = N && hash(zone, f, seed + 40) < (hash(f, 1, seed) < 0.2 ? 0.85 : 0.4);
        for (let r = 0; r < fh; r++) {
          const Y = rt + r;
          if (Y < 0) continue;
          if (r < 3) {
            put(c, Y, r === 2 ? scale(C.spandrel, 1.2) : C.spandrel, K.EDGE, r === 0 ? '_' : '=');
            continue;
          }
          if (k % pw === 0 || k === w - 1) {
            put(c, Y, C.mull, K.EDGE, '|');
            continue;
          }
          if (!N) {
            const tint = hash(Math.floor(k / pw), f, 41) < 0.2 ? 0.1 : 0;
            put(c, Y, mix(mirror(c, Y), 0x2a5a6a, 0.12 + tint), K.GLASS);
          } else if (!on) put(c, Y, darkGlass(c, Y), K.DARK);
          else {
            // an office: strip lights, the far wall, desks, screens, chairs
            const vr = r - 3;
            const vh = fh - 3;
            let col = mix(C.office, scale(C.office, 0.6), Math.abs(vr / vh - 0.35));
            let kind = K.GEN;
            let gl = 0;
            if (vr === 0) {
              if (k % 4 < 3) [col, kind, gl] = [C.tube, K.LIT, '-'];
            } else if (vr === vh - 4) [col, kind, gl] = [0x5a4a3a, K.EDGE, '_'];
            else if ((vr === vh - 5 || vr === vh - 6) && hash(Math.floor(k / 4), f, 42) < 0.4 && k % 4 < 3) [col, kind, gl] = [C.screen, K.LIT, vr === vh - 6 ? '=' : '#'];
            else if (vr >= vh - 3 && hash(Math.floor(k / 3), f, 43) < 0.3 && k % 3 < 2) [col, kind, gl] = [mix(C.sil, C.office, 0.2), K.FLAT, 0];
            put(c, Y, col, kind, gl);
          }
        }
      }
      // let some offices switch off as the evening goes on
      if (N) {
        for (let z = 0; z * pw * zones < w; z++) {
          const z0 = x + z * pw * zones;
          if (!(hash(z, f, seed + 40) < (hash(f, 1, seed) < 0.2 ? 0.85 : 0.4))) continue;
          const cells = [];
          for (let c = z0; c < Math.min(x + w - 1, z0 + pw * zones); c++) {
            if ((c - x) % pw === 0) continue;
            for (let r = 3; r < fh; r++) if (rt + r >= 0) cells.push(g.at(c, rt + r));
          }
          if (cells.length) lights({ cells, tv: false }, true);
        }
      }
    }
    // a window washer's cradle, hanging on two cables
    const gx = x + Math.round(w * 0.3);
    const gw = pw * 3;
    const gyR = Math.round(Rs * 0.62);
    for (let r = 0; r < gyR; r++) {
      put(gx + 1, r, C.ironHi, K.EDGE, '|');
      put(gx + gw - 2, r, C.ironHi, K.EDGE, '|');
    }
    const cradle = N ? 0x6a6a7a : 0xe8e2d0;
    for (let c = gx; c < gx + gw; c++) {
      put(c, gyR, C.iron, K.EDGE, '-');
      put(c, gyR + 3, cradle, K.EDGE, '=');
      put(c, gyR + 4, scale(cradle, 0.8), K.EDGE, '_');
      if ((c - gx) % 3 === 0) {
        put(c, gyR + 1, C.iron, K.EDGE, '|');
        put(c, gyR + 2, C.iron, K.EDGE, '|');
      }
    }
    for (const px of [gx + 4, gx + gw - 7]) {
      put(px, gyR - 2, 0xf2c230, K.EDGE, 'n');
      put(px + 1, gyR - 2, 0xf2c230, K.EDGE, 'n');
      put(px, gyR - 1, 0xd9a07a, K.FLAT);
      put(px + 1, gyR - 1, 0xd9a07a, K.FLAT);
      for (let r = gyR; r < gyR + 3; r++) for (let c = -1; c < 3; c++) put(px + c, r, 0x2f6db5, K.FLAT);
    }
    put(gx + 9, gyR + 1, 0x7fb8e8, K.EDGE, 'u');
    // the lobby
    const r0 = top;
    for (let c = x; c < x + w; c++) {
      put(c, r0, C.bronze, K.EDGE, '_');
      put(c, r0 + 1, scale(C.bronze, 0.8), K.EDGE, '=');
      if (P.snowy) put(c, r0 - 1, C.snow, K.SNOW);
      for (let r = r0 + 2; r < gy; r++) {
        const k = c - x;
        if (k % (pw * 2) === 0) put(c, r, C.bronze, K.EDGE, '|');
        else if (N) {
          const v = Math.abs((r - r0) / (gy - r0) - 0.4);
          put(c, r, r === r0 + 3 && k % 6 === 3 ? 0xfff4cf : mix(0xf0d8a0, 0x8a6a40, v), r === r0 + 3 && k % 6 === 3 ? K.LIT : K.GEN, r === r0 + 3 && k % 6 === 3 ? 'o' : 0);
        } else put(c, r, mix(mirror(c, r), 0x5a4a3a, 0.15), K.GLASS);
      }
    }
    // a revolving door in the middle
    const dc = x + Math.round(w / 2);
    const dh = Math.min(gy - r0 - 4, 10);
    for (let r = gy - dh; r < gy; r++) {
      put(dc - 5, r, C.bronze, K.EDGE, '(');
      put(dc + 5, r, C.bronze, K.EDGE, ')');
      put(dc, r, C.goldHi, K.EDGE, '|');
      put(dc - 2, r, C.bronze, K.EDGE, '/');
      put(dc + 2, r, C.bronze, K.EDGE, '\\');
    }
    for (let c = dc - 5; c <= dc + 5; c++) put(c, gy - dh - 1, C.gold, K.EDGE, '_');
    if (N) g.glow(dc, gy + 1, w * 0.35, 4, 0xf0d8a0, 0.2);
  }

  function decoTower(b) {
    const { x, w, roof } = b;
    const pier = b.pier;
    blockWall(x, roof, w, top - roof, C.terra, C.terraDk, 9, 3);
    const floors = Math.floor((top - roof - 2) / fh);
    for (let k = 0; k < b.bays; k++) {
      const cx = x + b.margin + k * (ww + pier);
      // fluted piers either side
      for (let r = roof + 1; r < top; r++) {
        put(cx - 2, r, C.terraDk, K.EDGE, '|');
        put(cx + ww + 1, r, C.terraDk, K.EDGE, '|');
      }
      for (let f = 0; f < floors; f++) {
        const rt = top - (f + 1) * fh + 1;
        windowAt(cx, rt, ww, wh, { bars: [3, 3], frame: C.bronze, sill: C.terraDk, lit: 0.5 });
        // a spandrel of gold chevrons under the window
        for (let s = 0; s < 3; s++) {
          for (let c = cx; c < cx + ww; c++) {
            const v = (c - cx) % 6;
            const r = rt + wh + 2 + s;
            if (r >= top) continue;
            put(c, r, v === s ? C.gold : 5 - v === s ? C.gold : C.terraDk, K.EDGE, v === s ? '\\' : 5 - v === s ? '/' : '.');
          }
        }
      }
    }
    // the crown: two setbacks, gold stripes, a sunburst and the flag
    let tw = w;
    let tx = x;
    let r = roof;
    for (let step = 0; step < 2; step++) {
      for (let c = tx; c < tx + tw; c++) put(c, r, C.gold, K.EDGE, '=');
      if (P.snowy) for (let c = tx; c < tx + tw; c++) put(c, r - 1, C.snow, K.SNOW);
      tx += Math.round(w * 0.12);
      tw -= Math.round(w * 0.24);
      const th = Math.round(fh * 0.75);
      blockWall(tx, r - th, tw, th, C.terra, C.terraDk, 9, 3);
      for (let c = tx; c < tx + tw; c++) {
        if ((c - tx) % 7 === 3) for (let rr = r - th + 1; rr < r; rr++) put(c, rr, C.gold, K.EDGE, '|');
      }
      r -= th;
    }
    for (let c = tx; c < tx + tw; c++) put(c, r, C.gold, K.EDGE, '=');
    const cx = tx + tw / 2 - 0.5;
    const rad = b.rad;
    const rr = rad * A;
    for (let y = Math.floor(r - rr); y < r; y++) {
      for (let c = Math.floor(cx - rad); c <= cx + rad; c++) {
        const dx = c - cx;
        const dy = (r - y) / A;
        const d = Math.hypot(dx, dy);
        if (d > rad) continue;
        const ang = Math.atan2(dy, dx);
        const ray = Math.floor((ang / Math.PI) * 14) % 2 === 0;
        put(c, y, d < rad * 0.25 ? C.goldHi : ray ? C.gold : C.terra, K.EDGE, d < rad * 0.25 ? '@' : ray ? (dx < -1 ? '\\' : dx > 1 ? '/' : '|') : '.');
      }
    }
    if (N) g.glow(cx, r - rr / 2, rad * 1.3, rr * 1.2, C.goldHi, 0.12);
    // the flag of Colorado on a pole
    const poleH = Math.round(fh * 1.3);
    const pt = Math.floor(r - rr) - 1;
    for (let k = 0; k < poleH; k++) put(Math.round(cx), pt - k, C.ironHi, K.EDGE, '|');
    put(Math.round(cx), pt - poleH, C.goldHi, K.EDGE, 'o');
    const fx = Math.round(cx) + 1;
    const fy = pt - poleH + 1;
    const fw = 18;
    const fhh = 6;
    for (let y = 0; y < fhh; y++) {
      for (let c = 0; c < fw; c++) {
        const wave = Math.round(Math.sin(c / 3) * 0.6);
        const band = y < 2 ? 0 : y < 4 ? 1 : 0;
        put(fx + c, fy + y + (c > 9 ? wave : 0), C.flag[band], K.FLAT);
      }
    }
    // the C, and the gold disc inside it
    const ccx = fx + 6;
    const ccy = fy + 2.5;
    for (let y = 0; y < fhh; y++) {
      for (let c = 0; c < 12; c++) {
        const d = Math.hypot((fx + c - ccx) / 4.2, (fy + y - ccy) / 2.6);
        if (d < 0.5) put(fx + c, fy + y, C.flag[3], K.FLAT);
        else if (d < 1.05 && fx + c - ccx < 2.4) put(fx + c, fy + y, C.flag[2], K.FLAT);
      }
    }
    // the entrance: bronze doors under a gold canopy, and the year
    const dc = x + Math.round(w / 2);
    const dw = Math.round(ww * 1.2);
    for (let c = x; c < x + w; c++) {
      for (let r2 = top; r2 < gy; r2++) {
        const inDoor = Math.abs(c - dc) <= dw / 2;
        if (r2 < top + 3) put(c, r2, inDoor ? C.gold : C.terraDk, K.EDGE, inDoor ? (r2 === top + 2 ? 'V' : '=') : '_');
        else if (inDoor) put(c, r2, (c - dc) % 3 === 0 ? C.gold : C.bronze, K.EDGE, (c - dc) % 3 === 0 ? '|' : r2 % 4 === 0 ? '+' : '|');
        else if ((c - x) % (ww + pier) < pier || r2 >= gy - 3) put(c, r2, C.terraDk, K.EDGE, r2 >= gy - 3 ? '=' : '|');
        else put(c, r2, N ? mix(C.lights[3], C.lights[1], (r2 - top) / (gy - top)) : mirror(c, r2), N ? K.GEN : K.GLASS);
      }
    }
    sign(g, dc - Math.floor(signWidth('1929') / 2), top + 4, '1929', C.goldHi, N ? K.LIT : K.EDGE);
    if (N) g.glow(dc, top + 6, dw, 6, C.goldHi, 0.18);
  }

  function flats(b) {
    const { x, w, roof } = b;
    const bw = b.bay;
    rect(x, roof, w, top - roof, (c, r) => mix(C.conc, C.concDk, hash(c >> 2, r >> 1, 50) * 0.25), K.GEN);
    const floors = Math.floor((top - roof - 2) / fh);
    for (let f = 0; f < floors; f++) {
      const rt = top - (f + 1) * fh;
      for (let k = 0; k < b.bays; k++) {
        const bx = x + b.margin + k * bw;
        // a sliding door with the room behind it
        const dx = bx + 2;
        const dwid = bw - 4;
        const dr = rt + 2;
        const dhh = fh - 4;
        const rm = room(dx + 1, dr + 1, dwid - 2, dhh - 2, {});
        lights(rm, hash(bx, rt, seed + 5) < 0.5);
        for (let r = dr; r < dr + dhh; r++) {
          put(dx, r, C.iron, K.EDGE, '|');
          put(dx + dwid - 1, r, C.iron, K.EDGE, '|');
          put(dx + (dwid >> 1), r, C.iron, K.EDGE, '|');
        }
        for (let c = dx; c < dx + dwid; c++) put(c, dr, C.iron, K.EDGE, '-');
        // what is out on the balcony
        const by = rt + fh - 2;
        const h0 = hash(bx, rt, 51);
        if (h0 < 0.3) {
          for (const pc of [dx + 2, dx + dwid - 5]) {
            for (let c = 0; c < 3; c++) put(pc + c, by, 0xa8603a, K.EDGE, '_');
            for (let r = 1; r <= (S === 'winter' ? 2 : 3); r++) for (let c = -1; c < 4; c++) if (hash(pc + c, r, 52) < 0.7) put(pc + c, by - r, S === 'winter' ? (P.snowy && r === 2 ? C.snow : 0x2f5a3a) : r === 3 && S !== 'autumn' ? C.bloom : C.leaf, K.TREE);
          }
        } else if (h0 < 0.45) {
          const bkx = dx + 3;
          put(bkx, by, C.iron, K.EDGE, 'O');
          put(bkx + 5, by, C.iron, K.EDGE, 'O');
          for (let c = 1; c < 5; c++) put(bkx + c, by - 1, C.neon, K.EDGE, c === 2 ? 'A' : '-');
          put(bkx + 4, by - 2, C.iron, K.EDGE, 'T');
        } else if (h0 < 0.65) {
          for (const pc of [dx + 3, dx + 8]) {
            put(pc, by, C.ironHi, K.EDGE, 'h');
            put(pc, by - 1, C.ironHi, K.EDGE, '|');
          }
          put(dx + 6, by, C.wood, K.EDGE, 'T');
        }
        // the slab and the railing
        for (let c = bx - 1; c < bx + bw + 1; c++) {
          put(c, rt + fh - 1, C.concDk, K.EDGE, '=');
          if (P.snowy) put(c, rt + fh - 1, C.snow, K.SNOW);
          put(c, rt + fh - 4, C.iron, K.EDGE, '-');
          if ((c - bx) % 2 === 0) for (let r = rt + fh - 3; r < rt + fh - 1; r++) put(c, r, C.iron, K.EDGE, '|');
        }
        if (N && (S === 'winter' || hash(bx, rt, 53) < 0.15)) {
          for (let c = bx; c < bx + bw; c++) if (c % 2 === 0) put(c, rt + fh - 4, C.bulbs[(c >> 1) % 4], K.LIT, 'o');
        }
        // the walls between flats
        for (let r = rt; r < rt + fh; r++) put(bx, r, C.concDk, K.EDGE, '|');
      }
    }
    // a roof terrace with a railing and small trees
    for (let c = x; c < x + w; c++) {
      put(c, roof - 1, C.iron, K.EDGE, '-');
      if ((c - x) % 3 === 0) put(c, roof, C.iron, K.EDGE, '|');
    }
    for (let k = 0; k < 3; k++) {
      const tx = x + Math.round(w * (0.2 + k * 0.3));
      for (let r = 1; r < 4; r++) put(tx, roof - r, C.wood, K.EDGE, '|');
      for (let r = 3; r < 8; r++) for (let c = -3; c <= 3; c++) if (Math.hypot(c / 3.5, (r - 5.5) / 2.5) < 1 && hash(tx + c, r, 54) < 0.85) put(tx + c, roof - r, S === 'winter' ? (P.snowy && r > 6 ? C.snow : 0x5a4a3a) : C.leaf, S === 'winter' ? K.EDGE : K.TREE, S === 'winter' ? (c < 0 ? '/' : '\\') : 0);
    }
    // a café on the ground floor
    shopfront(x + 2, w - 4, { word: 'CAFE', face: N ? 0x1f3a32 : 0x2f6b4a });
  }

  function hotel(b) {
    const { x, w, roof } = b;
    const pier = b.pier;
    blockWall(x, roof, w, top - roof, C.stone, C.stoneDk, 12, 2);
    cornice(x, w, roof + 4, C.stone, C.stoneDk);
    // a balustrade on the roof
    for (let c = x; c < x + w; c++) {
      put(c, roof - 4, C.stone, K.EDGE, '=');
      put(c, roof - 3, C.stoneDk, K.EDGE, (c - x) % 2 ? 'I' : '.');
      put(c, roof - 2, C.stoneDk, K.EDGE, (c - x) % 2 ? 'I' : '.');
      if (P.snowy) put(c, roof - 5, C.snow, K.SNOW);
    }
    const floors = Math.floor((top - roof - 6) / fh);
    for (let f = 0; f < floors; f++) {
      const rt = top - (f + 1) * fh + 2;
      for (let k = 0; k < b.bays; k++) {
        const cx = x + b.margin + k * (ww + pier);
        // pediments, triangular and curved by turns
        if ((k + f) % 2 === 0) {
          for (let s = 1; s <= 3; s++) {
            const inset = Math.round((s - 1) * (ww / 6));
            for (let c = cx - 1 + inset; c <= cx + ww - inset; c++) put(c, rt - s, C.stoneDk, K.EDGE, c === cx - 1 + inset ? '/' : c === cx + ww - inset ? '\\' : s === 1 ? '_' : '.');
          }
        } else {
          for (let c = cx - 1; c <= cx + ww; c++) put(c, rt - 1, C.stoneDk, K.EDGE, '=');
          for (let c = cx + 1; c < cx + ww - 1; c++) put(c, rt - 2, C.stoneDk, K.EDGE, c === cx + 1 ? '(' : c === cx + ww - 2 ? ')' : '-');
        }
        windowAt(cx, rt, ww, wh + 1, { bars: [2, 3], frame: C.trim, sill: C.stoneDk, box: !P.snowy && hash(k, f, 60) < 0.3, lit: 0.62 });
      }
      for (let k = 0; k <= b.bays; k++) {
        const px = x + b.margin + k * (ww + pier) - Math.ceil(pier / 2) - 1;
        for (let r = rt - 2; r < rt + fh - 2; r++) put(px, r, C.stoneDk, K.EDGE, '|');
      }
    }
    // the blade sign: HOTEL down the corner, in neon, ringed with bulbs
    const sx = x + w - 13;
    const sy0 = top - Math.round(fh * 2.4);
    const sH = 5 * 6 + 3;
    for (let r = 0; r < sH; r++) {
      for (let c = 0; c < 11; c++) {
        const edge = r === 0 || r === sH - 1 || c === 0 || c === 10;
        const bulb = edge && (r + c) % 2 === 0;
        put(sx + c, sy0 + r, edge ? (bulb && N ? C.bulbs[1] : C.iron) : N ? 0x241a24 : 0xf4ecd8, bulb && N ? K.LIT : K.EDGE, bulb ? 'o' : edge ? '#' : '.');
      }
    }
    'HOTEL'.split('').forEach((ch, k) => bigSign(g, sx + 2, sy0 + 2 + k * 6, ch, 2, 1, C.neon, N ? K.LIT : K.EDGE, '#'));
    if (N) g.glow(sx + 5, sy0 + sH / 2, 14, sH * 0.7, C.neon, 0.22);
    for (let r = sy0 + 4; r < sy0 + sH - 4; r += 8) {
      put(sx - 1, r, C.iron, K.EDGE, '=');
      put(sx - 2, r, C.iron, K.EDGE, '=');
    }
    // rusticated base, a marquee over the door
    blockWall(x, top, w, gy - top, scale(C.stone, 0.94), C.stoneDk, 10, 2);
    const dc = x + Math.round(w * 0.4);
    const dw = Math.round(ww * 1.4);
    for (let c = dc - dw; c <= dc + dw; c++) {
      for (let r = 0; r < 3; r++) put(c, top + 1 + r, r === 0 && (c - dc) % 2 === 0 ? (N ? C.bulbs[1] : C.goldHi) : C.iron, r === 0 && N && (c - dc) % 2 === 0 ? K.LIT : K.EDGE, r === 0 ? 'o' : '=');
      if (P.snowy) put(c, top, C.snow, K.SNOW);
    }
    if (N) g.glow(dc, top + 4, dw * 1.4, 6, C.bulbs[1], 0.25);
    for (let r = top + 4; r < gy; r++) {
      for (let c = dc - (dw >> 1); c <= dc + (dw >> 1); c++) {
        const edge = c === dc - (dw >> 1) || c === dc + (dw >> 1) || c === dc;
        put(c, r, edge ? C.gold : N ? mix(C.lights[3], C.lights[0], (r - top) / (gy - top)) : mix(mirror(c, r), 0x6a5030, 0.2), edge ? K.EDGE : N ? K.GEN : K.GLASS, edge ? '|' : 0);
      }
    }
    for (const k of [-2, 2]) {
      const cx = dc + k * Math.round(ww * 1.2) - (ww >> 1);
      windowAt(cx, top + 5, ww, gy - top - 9, { bars: [2, 2], frame: C.bronze, sill: C.stoneDk, lit: 0.9 });
    }
  }

  /* ---------- lay the buildings along the strip ---------- */

  const kinds = ['brick', 'glass', 'deco', 'tan', 'flats', 'hotel'];
  const plan = [];
  let x = 0;
  let n = 0;
  // whole buildings until the strip is about wide enough (at least three)
  while (n < 3 || x < width - ww * 2) {
    const kind = kinds[n % kinds.length];
    const pier = kind === 'deco' ? Math.round(ww * 0.75) : kind === 'tan' ? Math.round(ww * 0.4) : Math.round(ww * 0.6);
    const margin = kind === 'glass' ? 0 : Math.round(ww * 0.6);
    const bay = kind === 'flats' ? Math.round(ww * 1.9) : kind === 'tan' ? ww + 4 + pier : ww + pier;
    const bays = { brick: 4, glass: 7, deco: 4, tan: 4, flats: 3, hotel: 4 }[kind] + ((rnd() * 2) | 0);
    const w = bays * bay - (kind === 'flats' || kind === 'glass' ? 0 : pier) + margin * 2;
    // the deco crown (two setbacks, the sunburst, the flagpole) has to fit under the top
    let rad = 0;
    let roof;
    if (kind === 'glass') roof = -1;
    else if (kind === 'deco') {
      const tw = w - 4 * Math.round(w * 0.12);
      rad = Math.max(6, Math.min(tw / 2 - 1, Math.round((fh * 1.1) / A)));
      roof = Math.round(Rs * 0.06) + 2 * Math.round(fh * 0.75) + Math.ceil(rad * A) + Math.round(fh * 1.3) + 4;
    } else roof = Math.round(Rs * (0.2 + hash(n, 3, seed) * 0.22));
    plan.push({ kind, x, w, roof, bays, bay, pier, margin, rad, word: SHOPS[(n + Math.floor(n / 6)) % SHOPS.length] });
    x += w + 2 + ((rnd() * 4) | 0);
    n++;
  }
  cols = x;
  g = new Cells(cols, rows, true);
  // a narrow recess between neighbours
  for (let c = 0; c < cols; c++) {
    if (plan.some((b) => c >= b.x && c < b.x + b.w)) continue;
    const r0 = Math.round(Rs * 0.3);
    for (let r = r0; r < gy; r++) put(c, r, N ? 0x0b1426 : 0x5a4a44, K.GEN);
  }
  for (const b of plan) {
    if (b.kind === 'brick') redBrick(b);
    else if (b.kind === 'tan') tanBrick(b);
    else if (b.kind === 'glass') glassTower(b);
    else if (b.kind === 'deco') decoTower(b);
    else if (b.kind === 'flats') flats(b);
    else hotel(b);
  }

  /* ---------- the street ---------- */

  for (let c = 0; c < cols; c++) {
    for (let r = gy; r < curbR; r++) {
      const joint = c % 12 === 0 || (r - gy) % 3 === 2;
      put(c, r, joint ? scale(C.walk, 0.9) : mix(C.walk, hash(c >> 2, r, 70) < 0.5 ? 0xffffff : 0x000000, 0.03), joint ? K.EDGE : K.GEN, joint ? (c % 12 === 0 ? '|' : '_') : 0);
    }
    put(c, curbR, C.curb, K.EDGE, '=');
    for (let r = curbR + 1; r < rows; r++) {
      const lane = r === curbR + 1 + Math.round(road * 0.6) && c % 10 < 5;
      const zebra = c % Math.round(cols / 2) < 26 && c % 4 < 2;
      if (lane) put(c, r, C.lane, K.EDGE, '=');
      else if (zebra && r > curbR + 1) put(c, r, C.zebra, K.EDGE, '|');
      else put(c, r, mix(C.road, 0xffffff, hash(c, r, 71) * 0.04), K.GEN);
    }
    if (P.snowy && vnoise(c / 9, 0, 72) > 0.45) put(c, curbR + 1, C.snow, K.SNOW);
  }

  // lamps and trees along the kerb, a hydrant, a bench, a bike rack
  const spacing = Math.max(60, Math.round(ww * 7));
  for (let c = Math.round(spacing / 2); c < cols; c += spacing) {
    // a lamp post with an acorn globe
    const lh = Math.round(sh * 0.95);
    for (let r = curbR - 1; r > curbR - lh; r--) put(c, r, C.iron, K.EDGE, '|');
    for (let k = -1; k <= 1; k++) put(c + k, curbR - 1, C.iron, K.EDGE, '_');
    const gt = curbR - lh - 3;
    for (let r = 0; r < 3; r++) for (let k = -1; k <= 1; k++) put(c + k, gt + r, N ? C.lampLight : 0xf4f1ea, N ? K.LIT : K.EDGE, r === 0 ? '^' : 'O');
    put(c, gt - 1, C.iron, K.EDGE, '^');
    if (N) g.glow(c, gt + 2, 12, 6, C.lampLight, 0.32);
    // a tree halfway to the next lamp
    const tx = c + Math.round(spacing / 2);
    const tr = Math.round(ww * 1.35);
    const bark = N ? 0x3a3040 : 0x6a4e3a;
    // the crown stays under the shop signs
    const crownTop = top + 8;
    const trunkTop = Math.round(curbR - (curbR - crownTop) * 0.4);
    for (let r = curbR - 1; r > trunkTop; r--) for (let k = 0; k < 2; k++) put(tx + k, r, bark, K.EDGE, '|');
    for (let k = -2; k <= 3; k++) put(tx + k, curbR - 1, C.iron, K.EDGE, '#');
    // branches: forking upward, in steps of a cell
    const twigs = [];
    const branch = (bx, by, ang, len, depth) => {
      let px = bx;
      let py = by;
      for (let s = 0; s < len; s++) {
        px += Math.cos(ang) / A / 2.2;
        py -= Math.sin(ang) / 2.2;
        const c2 = Math.round(px);
        const r2 = Math.round(py);
        const lean = Math.cos(ang);
        put(c2, r2, bark, K.EDGE, Math.abs(lean) < 0.35 ? '|' : lean > 0 ? '/' : '\\');
        twigs.push([c2, r2, depth]);
      }
      if (depth > 0) {
        const spread = 0.3 + hash(Math.round(px), Math.round(py), 74) * 0.18;
        const lim = (a) => clamp(a, 0.55, Math.PI - 0.55);
        branch(px, py, lim(ang + spread), len * 0.7, depth - 1);
        branch(px, py, lim(ang - spread), len * 0.7, depth - 1);
      }
    };
    const bl = Math.max(5, Math.round(trunkTop - crownTop));
    branch(tx + 0.5, trunkTop, Math.PI / 2 + 0.4, bl, 3);
    branch(tx + 0.5, trunkTop, Math.PI / 2 - 0.4, bl, 3);
    branch(tx + 0.5, trunkTop, Math.PI / 2, bl * 0.8, 2);
    if (S === 'winter') {
      // snow along the upper sides, lights wound round by night
      for (const [c2, r2, depth] of twigs) {
        if (P.snowy && depth < 2 && hash(c2, r2, 76) < 0.35) put(c2, r2 - 1, C.snow, K.SNOW);
        if (N && hash(c2, r2, 77) < 0.28) put(c2, r2, C.lights[(hash(c2, r2, 78) * 5) | 0], K.LIT, 'o');
      }
    } else {
      // leaves round the twigs
      const ry = Math.min(tr * A * 0.8, (trunkTop - crownTop) * 0.62);
      const cy = crownTop + ry;
      for (let r = Math.floor(cy - ry); r <= cy + ry; r++) {
        for (let k = -tr; k <= tr; k++) {
          const d = Math.hypot(k / tr, (r - cy) / ry);
          if (d > 1 || hash(tx + k, r, 73) < d * 0.45) continue;
          const alt = hash(tx + k, r, 79) < (S === 'spring' ? 0.4 : 0.25);
          const leaf = S === 'spring' ? (alt ? C.bloom : C.leaf) : S === 'autumn' ? (alt ? C.bloom2 : C.leaf) : alt ? scale(C.leaf, 1.25) : C.leaf;
          put(tx + k, r, N ? scale(leaf, 0.8) : leaf, K.TREE);
        }
      }
    }
    if (S === 'autumn') for (let k = -tr; k <= tr; k++) if (hash(tx + k, 9, 80) < 0.12) put(tx + k, curbR - 1 - ((hash(k, 2, 80) * walk * 0.6) | 0), C.bloom2, K.EDGE, ',');
    // a hydrant, a bench or a bike rack between
    const fx = c + Math.round(spacing * 0.25);
    const kind = hash(c, 4, 81);
    if (kind < 0.33) {
      const red = N ? 0xc9a03a : 0xf2c230;
      put(fx, curbR - 4, red, K.EDGE, 'n');
      for (let r = curbR - 3; r < curbR; r++) for (let k = -1; k <= 1; k++) put(fx + k, r, red, K.EDGE, k === 0 ? '#' : r === curbR - 2 ? 'o' : '|');
    } else if (kind < 0.66) {
      for (let k = 0; k < 12; k++) {
        put(fx + k, curbR - 3, C.wood, K.EDGE, '=');
        put(fx + k, curbR - 4, C.wood, K.EDGE, '=');
        if (k === 1 || k === 10) for (let r = curbR - 2; r < curbR; r++) put(fx + k, r, C.iron, K.EDGE, '|');
      }
    } else {
      for (let k = 0; k < 10; k += 3) {
        put(fx + k, curbR - 3, C.ironHi, K.EDGE, 'n');
        for (let r = curbR - 2; r < curbR; r++) {
          put(fx + k - 1, r, C.ironHi, K.EDGE, '|');
          put(fx + k + 1, r, C.ironHi, K.EDGE, '|');
        }
      }
      put(fx + 1, curbR - 2, C.iron, K.EDGE, 'O');
      put(fx + 6, curbR - 2, C.iron, K.EDGE, 'O');
      for (let k = 2; k < 6; k++) put(fx + k, curbR - 3, C.flag[0], K.EDGE, '-');
    }
  }
  g.street = { curbR, road };
  return g;
}

/* ---------- traffic, drawn live over the strip ---------- */

// side views: b body, r roof, w window, o wheel, h headlight, t tail light, d door line
const CARS = [
  ['.......rrrrrrrrrr.......', '.....rwwwwwwdwwwwwwr.....', '..bbbbbbbbbdbbbbbbbbbbb..', 'tbbbbbbbbbbdbbbbbbbbbbbbh', '.bbbooobbbbbbbbbbooobbb..', '....ooo..........ooo.....'],
  ['....rrrrrrrrrrrrrrrrr....', '...rwwwwwdwwwwwdwwwwwwr..', '..bbbbbbbdbbbbbdbbbbbbbbb', 'tbbbbbbbbdbbbbbdbbbbbbbbh', '.bbooobbbbbbbbbbbbbooobb.', '...ooo.............ooo...'],
];
const BUS = [
  'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
  'rwwwwrwwwwrwwwwrwwwwrwwwwrwwwwrwwwwr',
  'rwwwwrwwwwrwwwwrwwwwrwwwwrwwwwrwwwwr',
  'tbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbh',
  'bbbbooobbbbbbbbbbbbbbbbbbbbbooobbbbb',
  '....ooo.....................ooo.....',
];

/**
 * Cars on the street of the close-up, in strip coordinates.
 * @returns {{x: number, v: number, lane: number, sprite: string[], body: number, bus: boolean}[]}
 */
export function makeTraffic(w, P, level, rnd = Math.random) {
  const cars = [];
  const n = Math.round(2 + 5 * level);
  for (const lane of [0, 1]) {
    for (let k = 0; k < n; k++) {
      const bus = rnd() < 0.15;
      cars.push({
        lane,
        x: rnd() * w,
        v: (lane ? -1 : 1) * (bus ? 34 : 42 + rnd() * 40),
        sprite: bus ? BUS : CARS[(rnd() * CARS.length) | 0],
        body: bus ? hex(P.night ? '#c9c2b0' : '#f3f1ea') : hex(P.car[(rnd() * P.car.length) | 0]),
        bus,
      });
    }
  }
  return cars;
}

/**
 * Switch a window's lights; returns the cells to repaint. A cell drawn over
 * since (glazing bars, a wreath, the fire escape in front) is left alone.
 */
export function toggleUnit(g, u) {
  const on = !u.on;
  const out = [];
  u.cells.forEach((i, k) => {
    if (g.col[i] !== (u.on ? u.lit[k] : u.dark[k]) || g.kind[i] !== (u.on ? u.litK[k] : K.DARK)) return;
    g.col[i] = on ? u.lit[k] : u.dark[k];
    g.kind[i] = on ? u.litK[k] : K.DARK;
    g.glyph[i] = on ? u.litG[k] : 0;
    out.push(i);
  });
  u.on = on;
  return out;
}
