/* The house itself, drawn in the site's coloured characters: dark wood
   panelling and velvet, painted procedurally into canvases (no image files).
   Every cell is a block of its own colour, inset by a hairline so the grid
   shows, with a glyph on top in a lighter or darker shade of it: the same
   mosaic as the gallery plates and the Denver skyline.

   - The hero's wall: walnut boards whose grain bends round knots, brutal
     raised panels in double-line frames, a stepped surround behind the
     painted backdrop (the Maroon Bells frame), the spotlight's cone and the
     footlights' glow. It is kept dark enough for ivory text anywhere on it.
   - Two seamless tiles handed to the CSS as blob URLs, with their sizes:
     --op-wood-tile and --op-velvet-tile. The drapes, the pelmets, the shelf,
     the programme sheets and the page itself are made from them.
   - The curtain goes up once the wall is painted (at once, and without
     movement, for reduced motion; after 3 s whatever happens).
   - The house board in the hero follows the soundscape's cues (op:cue,
     src/aspen/operahouse.js) and the record player (ewf:player).
   Day and night are the house lights: the wood repaints lighter or darker. */

const root = document.documentElement;
const FONT = '"JetBrains Mono", ui-monospace, Consolas, monospace';
const TAU = Math.PI * 2;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const lights = () => (root.dataset.theme === 'night' ? 'night' : 'day');

/* ---------- colours as 0xRRGGBB ---------- */

const R = (c) => (c >> 16) & 255;
const G = (c) => (c >> 8) & 255;
const B = (c) => c & 255;
const c8 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
const pack = (r, g, b) => ((c8(r) << 16) | (c8(g) << 8) | c8(b)) >>> 0;
const mix = (a, b, t) => pack(R(a) + (R(b) - R(a)) * t, G(a) + (G(b) - G(a)) * t, B(a) + (B(b) - B(a)) * t);
const scale = (c, k) => pack(R(c) * k, G(c) * k, B(c) * k);
const lin = (v) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const lum = (c) => 0.2126 * lin(R(c)) + 0.7152 * lin(G(c)) + 0.0722 * lin(B(c));
const CSS = new Map();
const css = (c) => {
  let s = CSS.get(c);
  if (!s) {
    s = `rgb(${R(c)},${G(c)},${B(c)})`;
    if (CSS.size > 8000) CSS.clear();
    CSS.set(c, s);
  }
  return s;
};

/** No brighter than a relative luminance of `max`: ivory text stays readable on it. */
function cap(c, max) {
  for (let i = 0; i < 8 && lum(c) > max; i++) c = scale(c, 0.9);
  return c;
}

function hash(a, b, s = 0) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// walnut by night, mahogany with the house lights up
const WOOD = {
  night: { seam: 0x090502, ramp: [0x160c06, 0x2a170b, 0x40240f, 0x5a3417], cap: 0.06 },
  day: { seam: 0x130803, ramp: [0x2a160a, 0x472612, 0x66391b, 0x7f4a24], cap: 0.1 },
};
// the velvet: a crimson pushed to magenta, so it clashes with the wood
const VELVET = [0x2a0012, 0x4f0024, 0x780036, 0x9e0048, 0xcf1468, 0xff3d8b];
const VELVET_GLYPH = ['‖', '|', '¦', ':', '.', "'"];
const ACID = 0xc6f31a;

function rampAt(ramp, k) {
  const x = Math.max(0, Math.min(0.9999, k)) * (ramp.length - 1);
  const i = Math.floor(x);
  return mix(ramp[i], ramp[i + 1], x - i);
}

/** Cell size for a font size, snapped to whole device pixels so blocks stay crisp. */
function cellSize(fs, dpr) {
  const probe = document.createElement('canvas').getContext('2d');
  const font = `${fs}px ${FONT}`;
  probe.font = font;
  const w = probe.measureText('MMMMMMMMMM').width / 10 || fs * 0.6;
  const cwPx = Math.max(3, Math.round(w * dpr));
  const chPx = Math.max(5, Math.round(fs * 1.3 * dpr));
  return { cw: cwPx / dpr, ch: chPx / dpr, cwPx, chPx, font };
}

/* ---------- wood ---------- */

/**
 * Vertical boards of width B; the grain's rings run along each board and wave
 * with y (period P, so a tile repeats seamlessly), and bend round knots.
 */
function woodField(seed, P, Bw) {
  const boards = new Map();
  const board = (i) => {
    let b = boards.get(i);
    if (b) return b;
    const h = (k) => hash(i, k, seed);
    b = { f: 3 + h(1) * 3.2, a: 0.45 + h(2) * 0.6, p1: h(3) * TAU, p2: h(4) * TAU, p3: h(5) * TAU, tint: 0.86 + h(6) * 0.26, knots: [] };
    const nk = h(7) < 0.5 ? 1 : h(7) < 0.8 ? 2 : 0;
    for (let k = 0; k < nk; k++) b.knots.push({ x: (0.28 + 0.44 * h(10 + k)) * Bw, y: h(20 + k) * P, r: 5 + h(30 + k) * 9 });
    boards.set(i, b);
    return b;
  };
  let knotD = 1e9;
  const at = (x, y) => {
    const i = Math.floor(x / Bw);
    const b = board(i);
    const lx = x - i * Bw;
    const v = (y / P) * TAU;
    let t = (lx / Bw) * b.f + b.a * Math.sin(v + b.p1) + 0.3 * Math.sin(2 * v + b.p2) + 0.1 * Math.sin(5 * v + b.p3);
    knotD = 1e9;
    for (const k of b.knots) {
      let dy = y - k.y;
      dy -= P * Math.round(dy / P);
      const d = Math.hypot(lx - k.x, dy * 0.5);
      t += (k.r * 0.9) / (d + k.r * 0.45);
      knotD = Math.min(knotD, d / k.r);
    }
    return t;
  };
  return {
    at,
    board,
    Bw,
    get knotD() {
      return knotD;
    },
  };
}

/** One cell of wood at x, y (CSS px): sets o.bg, o.ch, o.ink. */
function woodCell(F, x, y, c, r, seed, pal, cw, ch, o, lit = 1) {
  const lx = x - Math.floor(x / F.Bw) * F.Bw;
  if (lx < cw) {
    // the seam between two boards
    o.bg = pal.seam;
    o.ch = r % 3 === 0 ? ':' : '|';
    o.ink = scale(pal.ramp[1], 0.85);
    return;
  }
  const b = F.board(Math.floor(x / F.Bw));
  const t = F.at(x, y);
  const kd = F.knotD;
  const ring = t - Math.floor(t);
  let k = ring < 0.8 ? 0.18 + 0.82 * (ring / 0.8) ** 1.25 : 0.1;
  k *= b.tint * (0.92 + 0.16 * hash(c, r, seed));
  const bg = rampAt(pal.ramp, k * lit);
  o.bg = bg;
  if (kd < 0.32) {
    o.ch = kd < 0.14 ? '@' : 'o';
    o.ink = scale(bg, 0.45);
    return;
  }
  if (ring >= 0.8) {
    // the late wood: a line along the grain, leaning with it
    const tx = F.at(x + 1, y) - F.at(x - 1, y);
    const ty = F.at(x, y + 1) - F.at(x, y - 1);
    const lean = tx === 0 ? 9 : (-ty / tx) * (ch / cw);
    const a = Math.abs(lean);
    o.ch = a < 0.3 ? '|' : a < 1.6 ? (lean > 0 ? '\\' : '/') : '~';
    o.ink = scale(bg, 0.5);
    return;
  }
  const h = hash(c, r, seed + 7);
  if (h < 0.09) {
    o.ch = h < 0.03 ? ':' : '.'; // pores
    o.ink = scale(bg, 1.7);
    return;
  }
  if (ring < 0.22 && h < 0.5) {
    o.ch = '¦';
    o.ink = scale(bg, 0.7);
    return;
  }
  o.ch = '';
  o.ink = 0;
}

/* ---------- painting a grid ---------- */

/**
 * Blocks first, then glyphs, so no block covers a neighbour's glyph.
 * cell(c, r, o) sets o.bg, o.ch ('' for none) and o.ink.
 */
function paintCells(g, cols, rows, cs, paper, cell) {
  const { cw, ch, font } = cs;
  const n = cols * rows;
  const bgs = new Uint32Array(n);
  const inks = new Uint32Array(n);
  const chars = new Array(n);
  const o = { bg: 0, ch: '', ink: 0 };
  for (let r = 0, i = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, i++) {
      cell(c, r, o);
      bgs[i] = o.bg;
      inks[i] = o.ink;
      chars[i] = o.ch;
    }
  }
  const gap = Math.min(0.45, cw * 0.08);
  g.fillStyle = css(paper);
  g.fillRect(0, 0, cols * cw, rows * ch);
  for (let r = 0, i = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, i++) {
      g.fillStyle = css(bgs[i]);
      g.fillRect(c * cw + gap, r * ch + gap, cw - gap * 2, ch - gap * 2);
    }
  }
  g.font = font;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  for (let r = 0, i = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, i++) {
      if (!chars[i]) continue;
      g.fillStyle = css(inks[i]);
      g.fillText(chars[i], c * cw, r * ch + ch / 2);
    }
  }
}

/* ---------- the tiles ---------- */

function woodTile() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cs = cellSize(8, dpr);
  const per = 26; // cells across a board
  const cols = per * 3;
  const rows = 40;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cs.cwPx;
  canvas.height = rows * cs.chPx;
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pal = WOOD[lights()];
  const F = woodField(77, rows * cs.ch, per * cs.cw);
  paintCells(g, cols, rows, cs, pal.seam, (c, r, o) => woodCell(F, (c + 0.5) * cs.cw, (r + 0.5) * cs.ch, c, r, 77, pal, cs.cw, cs.ch, o));
  return { canvas, w: cols * cs.cw, h: rows * cs.ch };
}

function velvetTile() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cs = cellSize(8, dpr);
  const per = 7; // cells across a pleat
  const cols = per * 6;
  const rows = 24;
  const canvas = document.createElement('canvas');
  canvas.width = cols * cs.cwPx;
  canvas.height = rows * cs.chPx;
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  paintCells(g, cols, rows, cs, VELVET[0], (c, r, o) => {
    const p = ((c % per) + 0.5) / per;
    const pleat = Math.floor(c / per);
    // the lit side rises to the crest, the fold falls away into shadow; stepped, 8-bit
    let s = p < 0.62 ? p / 0.62 : (1 - p) / 0.38;
    s *= 0.9 + 0.1 * Math.sin((r / rows) * TAU * 2 + pleat * 1.7);
    const step = Math.max(0, Math.min(VELVET.length - 1, Math.floor(s * VELVET.length)));
    o.bg = VELVET[step];
    const h = hash(c, r, 5);
    o.ch = h < 0.22 ? '' : VELVET_GLYPH[step];
    o.ink = step < 3 ? scale(mix(o.bg, 0xff3d8b, 0.35), 1.25) : scale(o.bg, 0.62);
  });
  return { canvas, w: cols * cs.cw, h: rows * cs.ch };
}

const urls = {};
function useTile(name, tile) {
  tile.canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const old = urls[name];
    urls[name] = url;
    root.style.setProperty(`--op-${name}-tile`, `url("${url}")`);
    root.style.setProperty(`--op-${name}-size`, `${tile.w.toFixed(2)}px ${tile.h.toFixed(2)}px`);
    if (old) setTimeout(() => URL.revokeObjectURL(old), 3000);
  });
}

/* ---------- the hero's wall ---------- */

function panelsFor(cols, rows) {
  const out = [];
  const n = Math.max(2, Math.round(cols / 48));
  const stile = Math.max(3, Math.round(cols / (n * 9)));
  const w = Math.floor((cols - stile * (n + 1)) / n);
  const bands = [
    [Math.round(rows * 0.16), Math.round(rows * 0.6)],
    [Math.round(rows * 0.68), Math.round(rows * 0.93)],
  ];
  for (let i = 0; i < n; i++) {
    const c0 = stile + i * (w + stile);
    for (const [r0, r1] of bands) out.push({ c0, c1: c0 + w - 1, r0, r1 });
  }
  return out;
}

const BOX = { tl: '╔', tr: '╗', bl: '╚', br: '╝', t: '═', b: '═', l: '║', r: '║' };

function paintWall(canvas, host) {
  const box = host.getBoundingClientRect();
  const W = Math.max(1, Math.round(box.width));
  const H = Math.max(1, Math.round(box.height));
  const dpr = Math.min(window.devicePixelRatio || 1, W * H > 1.3e6 ? 1.5 : 2);
  const cs = cellSize(W < 640 ? 7 : 8, dpr);
  const cols = Math.ceil(W / cs.cw);
  const rows = Math.ceil(H / cs.ch);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  const night = lights() === 'night';
  const pal = WOOD[lights()];
  const F = woodField(1907, rows * cs.ch, cs.cw * (W < 640 ? 22 : 30));
  const panels = panelsFor(cols, rows);
  const fb = document.getElementById('peak')?.getBoundingClientRect();
  const fr = fb && fb.width > 0 && {
    c0: Math.floor((fb.left - box.left) / cs.cw),
    c1: Math.ceil((fb.right - box.left) / cs.cw),
    r0: Math.floor((fb.top - box.top) / cs.ch),
    r1: Math.ceil((fb.bottom - box.top) / cs.ch),
  };
  const floor = H * 0.88;

  paintCells(g, cols, rows, cs, pal.seam, (c, r, o) => {
    const x = (c + 0.5) * cs.cw;
    const y = (r + 0.5) * cs.ch;
    // the spotlight: a hard-edged cone from the flies to the boards
    const u = y / H;
    const half = (0.1 + 0.24 * u) * W;
    let lit = Math.abs(x - W / 2) < half ? (night ? 1.3 : 1.14) : night ? 0.92 : 1;
    // the stepped surround of the painted backdrop: three hard steps of lighter wood
    let step = 0;
    if (fr) {
      const dx = Math.max(fr.c0 - c, c - fr.c1, 0);
      const dy = Math.max(fr.r0 - r, r - fr.r1, 0);
      if (dx > 0 || dy > 0) {
        step = Math.max(Math.ceil(dx / 5), Math.ceil(dy / 2.5));
        if (step <= 3) lit *= 1.42 - step * 0.1;
        else step = 0;
      }
    }
    woodCell(F, x, y, c, r, 1907, pal, cs.cw, cs.ch, o, lit);
    if (!step) {
      // raised panels: the field sinks, the frame catches the light above and the left
      for (const p of panels) {
        if (c < p.c0 || c > p.c1 || r < p.r0 || r > p.r1) continue;
        const top = r === p.r0;
        const bot = r === p.r1;
        const left = c === p.c0;
        const right = c === p.c1;
        if (top || bot || left || right) {
          const key = top ? (left ? 'tl' : right ? 'tr' : 't') : bot ? (left ? 'bl' : right ? 'br' : 'b') : left ? 'l' : 'r';
          const light = top || left;
          o.bg = scale(o.bg, light ? 1.3 : 0.55);
          o.ch = BOX[key];
          o.ink = scale(o.bg, light ? 1.9 : 1.6);
        } else o.bg = scale(o.bg, 0.8);
        break;
      }
    } else if (step && (c === fr.c0 - step * 5 || c === fr.c1 + step * 5)) {
      o.ch = '║';
      o.ink = scale(o.bg, 0.55);
    }
    // the footlights' glow on the boards: a sour green against the wood
    if (y > floor) o.bg = mix(o.bg, ACID, 0.09 * ((y - floor) / (H - floor)));
    o.bg = cap(o.bg, pal.cap);
  });
}

/* ---------- the house board ---------- */

const SAY = {
  house: 'House open',
  call1: 'First call',
  call2: 'Second call',
  call3: 'Places, please',
  tuning: 'The orchestra tunes to A',
  applause: 'Curtain up',
  act: 'Quiet, please',
  interval: 'Interval',
};

function initBoard() {
  const text = document.querySelector('[data-board]');
  const lamps = document.querySelector('.op-lamps');
  let cue = null;
  let playing = false;
  const render = () => {
    const say = playing ? 'On the turntable' : (cue && SAY[cue]) || SAY.house;
    if (text && text.textContent !== say) text.textContent = say;
    root.dataset.cue = playing ? 'record' : cue || '';
  };
  document.addEventListener('op:cue', (e) => {
    const next = e.detail?.cue ?? null;
    const ring = next !== cue && /^call/.test(next || '');
    cue = next;
    render();
    if (ring && lamps && !reduced()) {
      lamps.classList.remove('is-ringing');
      void lamps.offsetWidth;
      lamps.classList.add('is-ringing');
    }
  });
  document.addEventListener('ewf:player', (e) => {
    playing = !!e.detail?.playing;
    render();
  });
  render();
}

/* ---------- wiring ---------- */

export function initStage() {
  const hero = document.getElementById('top');
  const wall = document.getElementById('heroWood');
  const curtainUp = () => root.classList.add('op-up');
  if (reduced()) curtainUp();
  setTimeout(curtainUp, 3000); // whatever happens, the curtain rises

  const paintWallNow = () => {
    if (!hero || !wall) return;
    try {
      paintWall(wall, hero);
    } catch (err) {
      console.warn('Aspen: the wall did not paint.', err);
    }
  };
  const paintTiles = (which = ['wood', 'velvet']) => {
    try {
      if (which.includes('wood')) useTile('wood', woodTile());
      if (which.includes('velvet')) useTile('velvet', velvetTile());
    } catch (err) {
      console.warn('Aspen: the tiles did not paint.', err);
    }
  };

  const fonts = document.fonts?.load ? document.fonts.load(`8px ${FONT}`) : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1200))])
    .catch(() => {})
    .then(() => {
      paintTiles();
      paintWallNow();
      requestAnimationFrame(() => requestAnimationFrame(curtainUp));
    });

  // repaint the wall when the stage changes size (a phone's toolbar doesn't count)
  let lastW = 0;
  let lastH = 0;
  let timer = 0;
  if (hero && 'ResizeObserver' in window) {
    new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (!lastW) {
        [lastW, lastH] = [width, height];
        return;
      }
      if (Math.abs(width - lastW) < 2 && Math.abs(height - lastH) < 60) return;
      [lastW, lastH] = [width, height];
      clearTimeout(timer);
      timer = setTimeout(paintWallNow, 180);
    }).observe(hero);
  }

  document.addEventListener('rm:theme', () => {
    paintTiles(['wood']);
    paintWallNow();
  });

  initBoard();
}
