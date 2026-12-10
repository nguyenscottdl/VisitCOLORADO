/* Mountains ⇄ city: one ASCII world, from a close-up of the foothill forest
   out to the plains and Denver on the horizon. It is drawn cell by cell on a
   full-screen canvas at a cell size that shrinks as the camera pulls back, so
   the glyphs stay sharp at every zoom. Used by the main page (zoom out to
   Denver) and by the Denver page (zoom back into the forest).

   The world is a side view: x runs east (0 = the edge of the plains), y is
   height. Heights are drawn VEX times taller than widths, like the panorama. */

import { C, PAL_LIST, paletteIndex } from '../ascii/palettes.js';

export const VEX = 3;
const V0 = 6.4; // world units tall at the start: a few pines fill the screen
const VF = 4600; // ...at the end: the range, the plains and the city
const X0 = -820; // the forest bench the close-up starts on
const CITY = [7200, 13200];
const CITY_MID = (CITY[0] + CITY[1]) / 2;
const TS = 3.1; // tree spacing
const DUR = 1750;
const FADE = 240;
const FONT = '"JetBrains Mono", ui-monospace, Consolas, monospace';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function hash(a, b) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function vnoise(x, seed) {
  const i = Math.floor(x);
  const f = x - i;
  return lerp(hash(i, seed), hash(i + 1, seed), f * f * (3 - 2 * f));
}

function fbm(x, seed, oct = 4) {
  let a = 0.5;
  let s = 0;
  let n = 0;
  for (let o = 0; o < oct; o++) {
    s += a * vnoise(x, seed + o * 31);
    n += a;
    x *= 2.07;
    a *= 0.5;
  }
  return s / n;
}

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- the world ---------- */

/* Ground height: plains east of 0; a hogback, a flat forest bench (where the
   close-up starts), the foothills and the range to the west. */
function ground(x) {
  if (x > 0) return (vnoise(x / 55, 3) - 0.5) * 6 + (vnoise(x / 700, 4) - 0.5) * 22;
  const hog = 420 * ss(-140, -520, x);
  const foot = 560 * ss(-1150, -2700, x);
  const range = ss(-2400, -3600, x) * 1450 * (0.45 + 0.75 * fbm(x / 1500, 9, 3));
  const rough = Math.max(ss(-1100, -2600, x), ss(-60, -260, x) * (1 - ss(-430, -560, x)));
  return hog + foot + range + (fbm(x / 60, 11, 5) - 0.5) * (2.4 + 170 * rough);
}

/* A paler range behind, for depth; gone over the plains. */
function farRidge(x) {
  const k = 1 - ss(-1500, 2600, x);
  return k <= 0 ? -1 : k * (1500 + 1100 * fbm(x / 2400, 21, 4));
}

function forestAt(x) {
  if (x > -90) return 0;
  return ss(-90, -260, x) * (1 - ss(-3000, -3900, x)) * (0.55 + 0.45 * vnoise(x / 260, 5));
}

function buildingRow(seed, from, to, wMin, wMax, gMin, gMax, hMin, hMax) {
  const rnd = mulberry32(seed);
  const mid = (from + to) / 2;
  const half = (to - from) / 2;
  const out = [];
  let x = from;
  while (x < to) {
    const w = wMin + rnd() * (wMax - wMin);
    const d = Math.abs(x + w / 2 - mid) / half;
    const top = hMin + (hMax - hMin) * Math.max(0, 1 - Math.pow(d, 1.6)) * (0.35 + 0.65 * rnd());
    out.push({
      x0: x,
      x1: x + w,
      mid: x + w / 2,
      top,
      style: (rnd() * 3) | 0,
      ant: top > hMax * 0.62 && rnd() < 0.55 ? 50 + rnd() * 130 : 0,
      seed: (rnd() * 1e6) | 0,
    });
    x += w + gMin + rnd() * (gMax - gMin);
  }
  return out;
}

const FRONT = buildingRow(5280, CITY[0], CITY[1], 130, 360, 30, 110, 110, 1250);
const BACK = buildingRow(1858, CITY[0] + 500, CITY[1] - 500, 160, 380, 20, 90, 300, 1550);

function buildingAt(list, x) {
  let lo = 0;
  let hi = list.length - 1;
  if (x < list[0].x0 || x > list[hi].x1) return null;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (list[m].x0 <= x) lo = m;
    else hi = m - 1;
  }
  return x < list[lo].x1 ? list[lo] : null;
}

/* ---------- painting ---------- */

const K = (s) => s.charCodeAt(0);
const CH = {
  pipe: K('|'), under: K('_'), eq: K('='), hash: K('#'), dot: K('.'), colon: K(':'), star: K('*'), plus: K('+'),
  caret: K('^'), A: K('A'), Y: K('Y'), slash: K('/'), back: K('\\'), dash: K('-'), comma: K(','), tilde: K('~'),
  o: K('o'), at: K('@'), quote: K("'"),
};

let bufs = [];
let bufCols = 0;
const used = new Uint8Array(32);
const usedList = new Uint8Array(32);

/** Palette and paper for a theme and season. */
export function lookFor({ theme, season, paper }) {
  return {
    pal: PAL_LIST[paletteIndex(season, theme)].fg,
    paper,
    night: theme === 'night',
    season,
  };
}

/**
 * Paint one frame of the world into a 2D context already scaled to CSS px.
 * cam: { V (world units tall), cx, cy (world centre) }; look: lookFor() + fs.
 */
export function paintWorld(ctx, W, H, cam, look) {
  const { pal, paper, night, season, fs } = look;
  const winter = season === 'winter';
  const LIT = winter ? C.SNOW : C.ASPEN;
  const snowline = winter ? 1450 : 2150;

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);
  ctx.font = `${fs}px ${FONT}`;
  ctx.textBaseline = 'middle';
  const cw = ctx.measureText('MMMMMMMMMM').width / 10 || fs * 0.6;
  const chh = fs * 1.25;
  const cols = Math.ceil(W / cw) + 1;
  const rows = Math.ceil(H / chh) + 1;
  const kx = (cam.V * VEX) / H;
  const ky = cam.V / H;
  const ux = cw * kx;
  const uy = chh * ky;

  if (cols !== bufCols) {
    bufs = [];
    for (let i = 0; i < 32; i++) bufs.push(new Uint16Array(cols).fill(32));
    bufCols = cols;
  }

  /* per column: position, ground, slope, forest, buildings, far ridge */
  const X = new Float64Array(cols + 2);
  const G = new Float64Array(cols + 2);
  for (let c = -1; c <= cols; c++) {
    const x = cam.cx + ((c + 0.5) * cw - W / 2) * kx;
    X[c + 1] = x;
    G[c + 1] = ground(x);
  }

  /* trees in view, for the close-up */
  const close = uy < 1.1;
  let trees = null;
  let j0 = 0;
  if (close) {
    j0 = Math.floor(X[0] / TS) - 3;
    const j1 = Math.ceil(X[cols + 1] / TS) + 3;
    trees = [];
    for (let j = j0; j <= j1; j++) {
      const tx = (j + 0.15 + 0.7 * hash(j, 1)) * TS;
      const fz = forestAt(tx);
      trees.push(hash(j, 2) < fz * 1.25 ? { tx, th: 3 + 2.4 * hash(j, 3), base: ground(tx) } : null);
    }
  }

  const put = (b, c, code) => {
    if (!used[b]) {
      used[b] = 1;
      usedList[nUsed++] = b;
    }
    bufs[b][c] = code;
  };
  let nUsed = 0;

  const sunX = W * 0.8;
  const sunY = H * 0.18;
  const sunR = Math.min(W, H) * 0.055;

  for (let r = 0; r < rows; r++) {
    const py = (r + 0.5) * chh;
    const y = cam.cy - (py - H / 2) * ky;
    const yi = Math.floor(y / uy);
    nUsed = 0;

    for (let c = 0; c < cols; c++) {
      const x = X[c + 1];
      const g = G[c + 1];
      const gl = G[c];
      const gr = G[c + 2];
      const xi = Math.floor(x / ux);

      /* 1 · the city, front row then back row */
      if (x > CITY[0] - 10 && x < CITY[1] + 10 && y > g - uy * 0.5) {
        const f = buildingAt(FRONT, x);
        if (f) {
          if (y <= f.top + uy * 0.5) {
            const lx = x - f.x0;
            if (lx < ux || f.x1 - x < ux) put(C.EDGE, c, CH.pipe);
            else if (y > f.top - uy * 0.5) put(winter ? C.SNOW : C.EDGE, c, winter ? CH.eq : CH.under);
            else {
              const fine = ux < 24 && uy < 30;
              const wi = Math.floor(lx / 24);
              const wj = Math.floor(y / 30);
              const win = fine
                ? lx / 24 - wi > 0.2 && lx / 24 - wi < 0.8 && y / 30 - wj > 0.3 && y / 30 - wj < 0.8
                : f.style === 1
                  ? (Math.floor(lx / ux) & 1) === 0
                  : (yi & 1) === 0;
              if (win) {
                if (night) {
                  if (hash(f.seed + (fine ? wi : xi), fine ? wj : yi) < 0.5) put(LIT, c, CH.hash);
                  else put(C.ROCK_DK, c, CH.dot);
                } else put(C.WATER, c, f.style === 1 ? CH.pipe : f.style === 2 ? CH.eq : CH.hash);
              }
            }
            continue;
          }
          if (f.ant && y <= f.top + f.ant && Math.abs(x - f.mid) < ux * 0.5) {
            const tip = y + uy > f.top + f.ant;
            put(tip && night ? LIT : C.EDGE, c, tip ? CH.star : CH.pipe);
            continue;
          }
        }
        const b = buildingAt(BACK, x);
        if (b && y <= b.top + uy * 0.5) {
          const lx = x - b.x0;
          if (lx < ux || b.x1 - x < ux) put(C.EDGE_FAR, c, CH.pipe);
          else if (y > b.top - uy * 0.5) put(C.EDGE_FAR, c, CH.under);
          else if ((yi & 1) === 0 && hash(b.seed + xi, yi) < (night ? 0.35 : 0.3)) put(night ? LIT : C.ROCK_FAR, c, night ? CH.dot : CH.colon);
          continue;
        }
      }

      /* 2 · trees */
      const fzc = x < -90 ? forestAt(x) : 0;
      if (fzc > 0 && y > g - uy * 0.5 && y < g + Math.max(5.6, uy * 0.5)) {
        if (close) {
          const i = Math.floor(x / TS) - j0;
          let best = 0;
          let bestD = 1e9;
          for (let k = i - 2; k <= i + 2; k++) {
            const t = trees[k];
            if (!t) continue;
            const dy = y - t.base;
            if (dy < -uy * 0.5 || dy > t.th) continue;
            const dx = x - t.tx;
            const ad = Math.abs(dx);
            if (ad >= bestD) continue;
            const trunk = t.th * 0.18;
            let code = 0;
            let bk = 0;
            if (dy < trunk) {
              if (ad < Math.max(0.28, ux * 0.5)) {
                code = CH.pipe;
                bk = C.BARK;
              }
            } else {
              const w = t.th * 0.55 * ((t.th - dy) / (t.th - trunk));
              if (ad <= w + ux * 0.5) {
                if (t.th - dy < uy) {
                  code = winter ? CH.star : CH.caret;
                  bk = winter ? C.SNOW : C.FOREST_DK;
                } else if (dx < -w + ux * 0.5) {
                  code = CH.slash;
                  bk = C.FOREST_DK;
                } else if (dx > w - ux * 0.5) {
                  code = CH.back;
                  bk = C.FOREST_DK;
                } else {
                  const tier = (dy - trunk) / (t.th * 0.2);
                  if (tier - Math.floor(tier) < 0.22) {
                    code = winter ? CH.tilde : CH.caret;
                    bk = winter ? C.SNOW : C.FOREST_DK;
                  } else {
                    code = hash(xi, yi) < 0.8 ? CH.A : CH.Y;
                    bk = C.FOREST;
                  }
                }
              }
            }
            if (code) {
              best = (bk << 16) | code;
              bestD = ad;
            }
          }
          if (best) {
            put(best >> 16, c, best & 0xffff);
            continue;
          }
        } else if (fzc > 0.2 && y >= g - uy * 0.5) {
          const h = hash(xi, yi);
          if (h < 0.55) put(C.FOREST, c, CH.A);
          else if (h < 0.85) put(C.FOREST_DK, c, CH.caret);
          continue;
        }
      }

      /* 3 · the ground line */
      const lo = Math.min(g, (g + gl) / 2, (g + gr) / 2) - uy * 0.5;
      const hi = Math.max(g, (g + gl) / 2, (g + gr) / 2) + uy * 0.5;
      if (y >= lo && y <= hi) {
        if (x < -60) {
          const sc = (gr - gl) / 2 / uy;
          const snow = y > snowline;
          const bk = snow ? C.SNOW : C.EDGE;
          if (g >= gl && g >= gr && x < -300 && Math.abs(sc) < 1.2) put(bk, c, CH.caret);
          else if (sc > 0.55) put(bk, c, CH.slash);
          else if (sc < -0.55) put(bk, c, CH.back);
          else put(close ? C.MEADOW : bk, c, close && hash(xi, 7) < 0.4 ? CH.comma : CH.under);
        } else put(x > CITY[0] - 400 && x < CITY[1] + 400 ? C.EDGE : C.MEADOW, c, CH.under);
        continue;
      }

      /* 4 · under the ground */
      if (y < lo) {
        const depth = g - y;
        const h = hash(xi, yi + 17);
        if (x < -60) {
          if (!close && fzc > 0.3 && depth < 260) {
            if (h < 0.3) put(C.FOREST_DK, c, CH.A);
            else if (h < 0.42) put(C.FOREST, c, CH.caret);
          } else if (y > snowline) {
            if (h < 0.4) put(C.SNOW_SH, c, h < 0.15 ? CH.star : CH.dot);
          } else {
            const sc = (gr - gl) / 2 / uy;
            if (!close && sc > 0.9 && h < 0.5) put(C.ROCK, c, CH.slash);
            else if (!close && sc < -0.9 && h < 0.5) put(C.ROCK, c, CH.back);
            else if (h < (close ? 0.08 : 0.16)) put(depth < uy * 3 ? C.ROCK : C.ROCK_DK, c, h < 0.05 ? CH.colon : CH.dot);
          }
        } else if (h < (depth < uy * 2 ? 0.22 : 0.06)) put(C.MEADOW, c, h < 0.08 ? CH.comma : CH.dot);
        continue;
      }

      /* 5 · the far range */
      const fr = farRidge(x);
      if (fr > 0 && y <= fr + uy * 0.5) {
        if (y > fr - uy * 0.5) {
          const sc = (farRidge(x + ux) - farRidge(x - ux)) / 2 / uy;
          put(y > snowline ? C.SNOW_SH : C.EDGE_FAR, c, sc > 0.55 ? CH.slash : sc < -0.55 ? CH.back : CH.caret);
        } else if (hash(xi, yi + 41) < 0.07) put(y > snowline ? C.SNOW_SH : C.ROCK_FAR, c, CH.dot);
        continue;
      }

      /* 6 · the sky, fixed to the screen */
      const px = (c + 0.5) * cw;
      if (night) {
        const sx = Math.floor(px / 14);
        const sy = Math.floor(py / 14);
        const h = hash(sx + 7, sy + 99);
        if (h < 0.07 && py < H * 0.75) {
          const spx = (sx + hash(sx, sy + 3)) * 14;
          const spy = (sy + hash(sx + 5, sy)) * 14;
          if (Math.abs(spx - px) <= cw * 0.5 + 0.01 && Math.abs(spy - py) <= chh * 0.5 + 0.01) {
            put(C.STAR, c, h < 0.012 ? CH.star : h < 0.03 ? CH.plus : CH.dot);
            continue;
          }
        }
        const d = Math.hypot(px - sunX, py - sunY);
        if (d < sunR * 0.75) put(C.MOON, c, d > sunR * 0.75 - Math.max(cw, chh) ? CH.o : CH.at);
      } else {
        const d = Math.hypot(px - sunX, py - sunY);
        if (d < sunR) put(C.SUN, c, d > sunR - Math.max(cw, chh) ? CH.o : CH.dot);
        else {
          for (const [ex, ey, rx, ry] of CLOUDS) {
            const q = ((px - ex * W) / (rx * W)) ** 2 + ((py - ey * H) / (ry * H)) ** 2;
            if (q < 1) {
              if (hash(Math.floor(px / 9), Math.floor(py / 9) + 5) < 0.7) put(C.CLOUD, c, q > 0.6 ? CH.dash : CH.tilde);
              break;
            }
          }
        }
      }
    }

    /* flush this row: one string per colour */
    for (let k = 0; k < nUsed; k++) {
      const b = usedList[k];
      used[b] = 0;
      const buf = bufs[b];
      ctx.fillStyle = pal[b] || '#888';
      ctx.fillText(String.fromCharCode.apply(null, buf), 0, py);
      buf.fill(32);
    }
  }
}

const CLOUDS = [
  [0.16, 0.2, 0.11, 0.035],
  [0.47, 0.11, 0.08, 0.028],
  [0.64, 0.31, 0.1, 0.03],
];

/* ---------- cameras ---------- */

/** Camera for zoom e (0 = forest close-up, 1 = the city). */
export function camAt(e, aspect) {
  const V = V0 * Math.pow(VF / V0, e);
  const p = (V - V0) / (VF - V0);
  const wf = VF * VEX * aspect;
  const xf = lerp(CITY_MID, -4800 + wf / 2, clamp((aspect - 0.6) / 0.8, 0, 1));
  return { V, cx: lerp(X0, xf, p), cy: lerp(ground(X0), 0, p) + lerp(0.25, 0.22, p) * V };
}

/** A wide view for a band: the range on the left, the city to the right. k ∈ [0,1] eases back. */
export function bandCam(aspect, k = 0) {
  // narrow bands (phones) pull back until the range and the whole city fit
  const V = Math.max(3000, 23500 / (VEX * aspect)) * (1 + 0.3 * k);
  const w = V * VEX * aspect;
  return { V, cx: -9000 - 1200 * k + w / 2, cy: V * 0.3 };
}

/* ---------- the transition ---------- */

let busy = false;
let current = null;

function readLook() {
  const root = document.documentElement;
  const theme = root.dataset.theme === 'night' ? 'night' : 'day';
  const season = root.dataset.season || 'winter';
  const paper = getComputedStyle(root).getPropertyValue('--paper').trim() || (theme === 'night' ? '#0b140f' : '#eef2ec');
  return lookFor({ theme, season, paper });
}

function teardown() {
  if (!current) return;
  cancelAnimationFrame(current.raf);
  clearTimeout(current.go);
  current.wrap.remove();
  document.removeEventListener('keydown', current.onKey, true);
  current = null;
  busy = false;
}

// coming back with the Back button: drop the overlay left on the old page
window.addEventListener('pageshow', (e) => {
  if (e.persisted) teardown();
});

/**
 * Play the zoom and then go to href.
 * direction 'out': forest → city (to Denver). 'in': city → forest (back).
 */
export function playZoom({ direction = 'out', href, label } = {}) {
  if (!href || busy) return;
  try {
    if (direction === 'out') sessionStorage.setItem('dn-arrive', '1');
    else sessionStorage.removeItem('dn-arrive');
  } catch {
    /* storage blocked: Denver just won't play its arrival */
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    location.assign(href);
    return;
  }
  busy = true;

  const look = readLook();
  const W = window.innerWidth;
  const H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const phone = W < 640;
  const fs0 = phone ? 26 : 34;
  const fs1 = phone ? 5.2 : 6.4;

  const wrap = document.createElement('div');
  wrap.className = 'rm-zoom';
  wrap.setAttribute('role', 'status');
  Object.assign(wrap.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '1000',
    opacity: '0',
    background: look.paper,
    transition: `opacity ${FADE}ms ease`,
    cursor: 'progress',
  });
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  Object.assign(canvas.style, { width: '100%', height: '100%', display: 'block' });
  const msg = document.createElement('p');
  msg.className = 'sr-only';
  wrap.append(canvas, msg);
  document.body.append(wrap);

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const draw = (e) => paintWorld(ctx, W, H, camAt(e, W / H), { ...look, fs: fs0 * Math.pow(fs1 / fs0, e) });

  const onKey = (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      try {
        sessionStorage.removeItem('dn-arrive');
      } catch {
        /* ignore */
      }
      teardown();
    }
  };
  document.addEventListener('keydown', onKey, true);
  current = { wrap, raf: 0, go: 0, onKey };

  draw(direction === 'out' ? 0 : 1);
  requestAnimationFrame(() => {
    wrap.style.opacity = '1';
    msg.textContent = label || (direction === 'out' ? 'Zooming out to Denver. Press Escape to stay.' : 'Zooming back into the mountains. Press Escape to stay.');
  });

  const t0 = performance.now() + FADE;
  const frame = (now) => {
    if (!current) return;
    const t = clamp((now - t0) / DUR, 0, 1);
    const k = easeInOut(t);
    draw(direction === 'out' ? k : 1 - k);
    if (t < 1) current.raf = requestAnimationFrame(frame);
    else current.go = setTimeout(() => location.assign(href), 90);
  };
  current.raf = requestAnimationFrame(frame);
}

/** Wire every [data-zoom] link on the page: data-zoom="out" or "in". */
export function bindZoomLinks(root = document, { before } = {}) {
  root.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[data-zoom]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    before?.(a);
    const dialog = a.closest('dialog');
    if (dialog?.open) dialog.close();
    playZoom({ direction: a.dataset.zoom === 'in' ? 'in' : 'out', href: a.getAttribute('href') });
  });
}
