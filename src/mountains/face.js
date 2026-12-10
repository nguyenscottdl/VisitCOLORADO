/* The mountain face up close, for the main page's scroll zoom (closeup.js).

   Scrolling the main page zooms in on the range until one face of it fills the
   screen; this is that face: a strip about two and a half screens tall and a
   few wide. From the top: sky (clouds by day, stars by night) and a far range,
   summits with a cairn, snowfields cut by couloirs and rock ribs, banded cliffs
   with ledges and mountain goats, a tarn spilling into a waterfall, talus and
   tundra with a switchback trail, the treeline with krummholz, a forest of big
   conifers and aspen groves, and at the bottom a meadow with a river, a tent,
   a campfire and elk.

   Each cell holds what a cell of the hero's scene holds (src/ascii/sim.js): a
   glyph, a colour bucket and a block bucket, coloured by the same palettes
   (src/ascii/palettes.js), so the close-up reads as the same picture, nearer.
   A few things those palettes have no colour for (fire, the tent, elk hide,
   headlamps) take theirs from EXTRA below.

   Seasons change the scene as they do on the hero: winter buries everything
   above the trees, bares the aspens, freezes the water and loads the conifers
   with snow; spring and summer bring flowers; autumn turns the aspens and
   scatters leaves. The strip wraps sideways (periodic noise, wrapped
   features), so it can drift without a seam. */

import { hash2, clamp, mulberry32 } from '../ascii/noise.js';
import { C, B, NC, NB, PAL_LIST, paletteIndex } from '../ascii/palettes.js';

const code = (s) => s.charCodeAt(0);
const codes = (s) => [...s].map(code);
const SP = 32;
const WATER = codes('~≈~-~=~-');
const ICE = codes('=-=_');
const CLOUD = codes('.·:-~=+');
const MEADOW = codes(",.'`,\";");
const ASPENS = codes('o*°o%@');
const NEEDLES = codes('A^AY^A*A');
const TALL = codes('|/\\|Y|v/');

/* Extra colours: foreground ones come after the palette's NC buckets, blocks
   after its NB blocks, so one Uint8 per cell still holds either. */
export const X = { FIRE: NC, EMBER: NC + 1, TENT: NC + 2, LAMP: NC + 3, HIDE: NC + 4 };
export const XB = { GLOW: NB, TENT: NB + 1, HIDE: NB + 2, LAMP: NB + 3 };
const EXTRA = {
  day: {
    fg: ['#c9551d', '#9c3412', '#a8461a', '#8a6a10', '#3a2616'],
    bg: ['rgba(230,140,50,.18)', 'rgba(201,85,29,.62)', 'rgba(122,84,52,.62)', 'rgba(230,180,60,.25)'],
  },
  night: {
    fg: ['#ffc061', '#ff7a3d', '#ffb070', '#fff0b8', '#d4b08a'],
    bg: ['rgba(255,160,70,.17)', 'rgba(255,150,70,.46)', 'rgba(150,110,75,.34)', 'rgba(255,220,140,.32)'],
  },
};

/** Colour strings by index: the hero's palette for this season and time, then the extras. */
export function colours(season, night) {
  const pal = PAL_LIST[paletteIndex(season, night ? 'night' : 'day')];
  const e = EXTRA[night ? 'night' : 'day'];
  return { fg: [...pal.fg, ...e.fg], bg: [...pal.bg, ...e.bg] };
}

/* snow: where the snowfields end, as a fraction of the strip's height */
const SEASON = {
  winter: { snow: 0.6, white: true, bare: true, frozen: true, flowers: 0, litter: 0 },
  spring: { snow: 0.4, white: false, bare: false, frozen: false, flowers: 0.07, litter: 0 },
  summer: { snow: 0.28, white: false, bare: false, frozen: false, flowers: 0.055, litter: 0 },
  autumn: { snow: 0.34, white: false, bare: false, frozen: false, flowers: 0.012, litter: 0.07 },
};

/* ---------- periodic noise (whole lattice cells across the strip, so it wraps) ---------- */

const fade = (t) => t * t * (3 - 2 * t);

function pn(x, y, P, s) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const x0 = ((xi % P) + P) % P;
  const x1 = x0 + 1 === P ? 0 : x0 + 1;
  const a = hash2(x0, yi, s);
  const b = hash2(x1, yi, s);
  const c = hash2(x0, yi + 1, s);
  const d = hash2(x1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function pfbm(x, y, P, s, oct = 4) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    sum += amp * pn(x * f, y * f, P * f, s + i * 101);
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

function pridge(x, P, s, oct = 4) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    const n = 1 - Math.abs(pn(x * f, 0.5 + i * 7.31, P * f, s + i * 31) * 2 - 1);
    sum += n * n * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

const SHAPES = {
  horn(u) {
    const p = 1 - Math.abs(u);
    return 0.85 * p ** 2.1 + 0.15 * p;
  },
  massif(u) {
    return (1 - u * u) ** 1.6;
  },
  twin(u) {
    const s = (v, w) => Math.max(0, 1 - Math.abs(v) / w) ** 1.45;
    return Math.max(s(u + 0.34, 0.56), 0.94 * s(u - 0.36, 0.56), 0.55 * (1 - Math.abs(u)) ** 1.1);
  },
};

/* signed distance a − b on a ring of n */
const wd = (a, b, n) => {
  const d = a - b;
  return d - n * Math.round(d / n);
};

/* ---------- sprites: rows of characters; the legend gives [glyph, colour, block] ---------- */

const MIRROR = { '/': '\\', '\\': '/', '(': ')', ')': '(', '<': '>', '>': '<' };

const TENT = [
  '      ^      ',
  '     /#\\     ',
  '    /###\\    ',
  '   /#####\\   ',
  '  /###|###\\  ',
  ' /####|####\\ ',
  '/_____|_____\\',
];
// an elk, facing left: antlers, head, the body as hide blocks, legs
const ELK = [
  'Y Y           ',
  '\\|/           ',
  ' @@_          ',
  '  @#########  ',
  '   #########~ ',
  '   #########  ',
  '   | |   | |  ',
  '   | |   | |  ',
];
const GOAT = ["''   ", 'o###.', ' | | '];
const SIGN = ['.---.', '|=>=|', "'-+-'", '  |  '];
const BOULDERS = [[' __ ', '(__)'], ['.-.', '(_)'], [' _.-._ ', '(_____)']];

class Grid {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    const n = cols * rows;
    this.ch = new Uint16Array(n).fill(SP);
    this.fg = new Uint8Array(n);
    this.bg = new Uint8Array(n);
  }

  idx(c, r) {
    r = Math.round(r);
    if (r < 0 || r >= this.rows) return -1;
    const n = this.cols;
    c = Math.round(c);
    return r * n + (((c % n) + n) % n);
  }

  set(c, r, g, f, b = 0) {
    const i = this.idx(c, r);
    if (i < 0) return -1;
    this.ch[i] = typeof g === 'number' ? g : code(g);
    this.fg[i] = f;
    this.bg[i] = b;
    return i;
  }
}

/**
 * Generate the face.
 * @param {object} o
 * @param {number} o.cols, o.rows  strip size in cells
 * @param {number} o.Rs  rows in one screen height; o.Ws  columns in one screen width
 * @param {number} o.A   cell width / cell height
 * @param {() => Promise<void>} [o.pause]  awaited now and then, to keep tasks short
 */
export async function genFace({ cols, rows, Rs, Ws, A, seed = 14, season = 'summer', night = false, pause = null }) {
  const fx = SEASON[season] || SEASON.summer;
  const g = new Grid(cols, rows);
  const rnd = mulberry32(seed * 7919 + 17);
  const S = Rs / 110; // sizes below were tuned on a screen 110 rows tall
  const per = (w) => Math.max(2, Math.round(cols / Math.max(1, w)));
  const put = (c, r, cc, f, b = 0) => g.set(c, r, cc, f, b);

  /* ---- the skyline: a summit about every screen width, crags on top ---- */
  const K = Math.max(2, Math.round(cols / Ws));
  const peaks = [];
  for (let k = 0; k < K; k++) {
    peaks.push({
      cx: (k + 0.5 + (rnd() - 0.5) * 0.3) * (cols / K),
      top: rows * (0.075 + 0.045 * rnd()),
      hw: (cols / K) * (0.6 + 0.22 * rnd()),
      shape: ['horn', 'massif', 'twin'][(k + Math.floor(rnd() * 3)) % 3],
    });
  }
  const saddle = rows * 0.3;
  const Pf = per(Ws * 0.45);
  const Pr = per(Ws * 0.18);
  const base = new Float32Array(cols);
  const ridge = new Float32Array(cols);
  const far = new Float32Array(cols);
  for (let c = 0; c < cols; c++) {
    const x = c / cols;
    let r = saddle + rows * 0.05 * (pfbm(x * Pf, 0.3, Pf, seed + 3, 3) - 0.5);
    let lift = 0;
    for (const p of peaks) {
      const u = wd(c, p.cx, cols) / p.hw;
      if (u <= -1 || u >= 1) continue;
      const sh = SHAPES[p.shape](u);
      r = Math.min(r, saddle - (saddle - p.top) * sh);
      lift = Math.max(lift, sh);
    }
    base[c] = r;
    ridge[c] = r + (pridge(x * Pr, Pr, seed + 5, 4) - 0.45) * rows * (0.028 + 0.018 * lift);
    far[c] = rows * (0.13 + 0.1 * (1 - pridge(x * Pf, Pf, seed + 9, 4)));
  }
  const at = (arr, c) => arr[((Math.round(c) % cols) + cols) % cols];
  // the flank's lean, from the smooth profile: + where it falls away to the right
  const lean = new Float32Array(cols);
  for (let c = 0; c < cols; c++) lean[c] = (at(base, c + 4) - at(base, c - 4)) / 8;

  /* ---- zone lines per column ---- */
  const snowY = new Float32Array(cols);
  const farSnow = new Float32Array(cols);
  const zRock = new Float32Array(cols);
  const zTree = new Float32Array(cols);
  const zVal = new Float32Array(cols);
  const Pq = per(Ws * 0.07);
  for (let c = 0; c < cols; c++) {
    const x = (c / cols) * Pf;
    // the snowline wanders: broad swings, plus tongues a few columns wide
    snowY[c] = rows * (fx.snow + 0.06 * (pfbm(x, 1.7, Pf, seed + 11, 3) - 0.5) * 2 + 0.03 * (pfbm((c / cols) * Pq, 0.9, Pq, seed + 10, 3) - 0.5) * 2);
    farSnow[c] = far[c] + rows * (0.03 + 0.05 * (fx.snow > 0.5 ? 1.6 : 1) * pfbm((c / cols) * Pq, 3.3, Pq, seed + 7, 3));
    zRock[c] = rows * (0.5 + 0.03 * (pfbm(x, 2.9, Pf, seed + 12, 3) - 0.5) * 2);
    zTree[c] = rows * (0.565 + 0.025 * (pfbm(x, 4.1, Pf, seed + 13, 3) - 0.5) * 2);
    zVal[c] = rows * (0.855 + 0.016 * (pfbm(x, 5.3, Pf, seed + 14, 3) - 0.5) * 2);
  }

  /* ---- the river along the valley floor ---- */
  const hwR = Math.max(1.6, rows * 0.0105);
  const river = new Float32Array(cols);
  for (let c = 0; c < cols; c++) {
    river[c] =
      rows * 0.938 + Math.sin((c / cols) * Math.PI * 6 + 1.3) * rows * 0.008 + (pfbm((c / cols) * Pf, 6.6, Pf, seed + 23, 2) - 0.5) * rows * 0.014;
  }

  /* ---- base pass, cell by cell ---- */
  const Prib = per(Ws * 0.05);
  const Pg = per(Ws * 0.08);
  const Pl = per(Ws * 0.12);
  const Pc = per(Ws * 0.6);
  const Pst = per(Ws * 0.1);
  const Pk = per(Ws * 0.03);
  const ribY = 14 * S;
  const gulY = 30 * S;
  const band = Math.max(6, Math.round(9 * S));
  const starP = 0.011;
  for (let r = 0; r < rows; r++) {
    if (pause && r % 24 === 23) await pause();
    const yr = r + 0.5;
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const h = hash2(c, r, seed + 4);
      const R = ridge[c];
      let cc = SP;
      let f = 0;
      let b = 0;

      if (yr < R) {
        if (yr >= far[c]) {
          // the far range, hazy, showing through the saddles
          const df = yr - far[c];
          const sl = (at(far, c + 1) - at(far, c - 1)) / 2;
          if (df < Math.max(1, Math.abs(sl) * 0.9)) {
            cc = sl < -0.3 ? code('/') : sl > 0.3 ? code('\\') : at(far, c - 1) > far[c] && at(far, c + 1) > far[c] ? code('^') : code('-');
            f = C.EDGE_FAR;
            if (yr < farSnow[c]) b = B.SNOW;
          } else if (yr < farSnow[c] - (sl > 0.15 ? 0 : 2 * S) + (pn((c / cols) * Pk, r / 2.5, Pk, seed + 8) - 0.5) * 6 * S) {
            b = B.SNOW;
            if (h < 0.1) {
              cc = code("'");
              f = C.SNOW_SH;
            }
          } else if (h < 0.14) {
            cc = h < 0.06 ? code('-') : code('.');
            f = C.ROCK_FAR;
          }
        } else {
          // sky: stars by night, clouds always (faint at night)
          if (night && yr < rows * 0.3 && h < starP * (1 - yr / (rows * 0.34))) {
            const t = hash2(c, r, seed + 99);
            cc = t < 0.15 ? code('*') : t < 0.5 ? code('+') : code('.');
            f = C.STAR;
          }
          if (yr < rows * 0.22) {
            const n = pfbm((c / cols) * Pc, r / (9 * S), Pc, seed + 40, 3);
            const v = n * (1 - yr / (rows * 0.22)) * 1.35;
            if (v > 0.52) {
              cc = CLOUD[Math.min(CLOUD.length - 1, ((v - 0.52) * 14) | 0)];
              f = C.CLOUD;
            }
          }
        }
      } else {
        const d = yr - R;
        const sl = (at(ridge, c + 1) - at(ridge, c - 1)) / 2;
        // the arêtes wander as they come down, so the lit and shaded faces don't meet in a straight line
        const lc = at(lean, c + (pn(r / (9 * S), 0.5, 997, seed + 2) - 0.5) * Math.min(d, 60) * 0.9);
        const ln = clamp(lc * 2.4, -1.2, 1.2); // columns per row the fall line leans
        const xr = c - d * ln;
        if (d < Math.max(1, Math.abs(sl) * 0.9)) {
          // the crest
          const peak = at(ridge, c - 1) > R && at(ridge, c + 1) > R;
          cc = peak ? code('^') : sl < -0.3 ? code('/') : sl > 0.3 ? code('\\') : code('-');
          if (yr < snowY[c]) {
            f = C.SNOW_SH;
            b = B.SNOW;
          } else f = C.EDGE;
        } else if (yr < zRock[c]) {
          const rib = pn((xr / cols) * Prib, r / ribY, Prib, seed + 6);
          const ribR = pn(((xr + 1) / cols) * Prib, r / ribY, Prib, seed + 6);
          // which way the facet faces: + shaded (falls away to the right), − lit
          const o = clamp(lc / 0.18, -1, 1) * 0.7 + (ribR - rib) * 9;
          const gully = pn((xr / cols) * Pg, r / gulY, Pg, seed + 15);
          // the shaded faces hold their snow lower down
          const snowy =
            yr < snowY[c] + clamp(o, -1, 1) * rows * 0.025 ||
            (gully > 0.74 && yr < snowY[c] + rows * 0.12) ||
            (fx.white && pn((c / cols) * Pst, r / (5 * S), Pst, seed + 16) + h * 0.2 > 0.5);
          if (snowy) {
            b = B.SNOW;
            if (rib > 0.84 && d > 3 * S && h < 0.85) {
              // rock ribs poking through the snow
              cc = o > 0.25 ? code('\\') : o < -0.25 ? code('/') : code('|');
              f = C.ROCK_DK;
              b = 0;
            } else if (d < 2.5 * S && o > 0.25) {
              cc = code(h < 0.5 ? '~' : '=');
              f = C.SNOW_SH; // a cornice on the lee side
            } else if (o > 0.25) {
              const hatch = (((c - r) % 3) + 3) % 3 === 0;
              cc = hatch || h < 0.16 ? code('\\') : h < 0.36 ? code(':') : SP;
              f = C.SNOW_SH;
            } else if (o < -0.25) {
              cc = h < 0.07 ? code("'") : h < 0.13 ? code('.') : SP;
              f = C.SNOW;
            } else if (pn((c / cols) * Pk, r / 2.2, Pk, seed + 18) > 0.74) {
              cc = code('~');
              f = C.SNOW_SH; // wind-carved ripples
            } else if (h < 0.1) {
              cc = code('.');
              f = C.SNOW;
            }
          } else {
            // rock: bands with ledges, ribs, hatching on the shaded faces
            const fade = clamp((zRock[c] - yr) / (rows * 0.06), 0, 1); // thins into talus below
            // ledges: short, broken lines along the rock bands
            const lr = (r + pn((c / cols) * Pl, 0.5, Pl, seed + 13) * band * 2) % band;
            const ledge = lr < 1 && pn((c / cols) * Pl * 5, r / band, Pl * 5, seed + 14) > 0.62;
            if (ledge) {
              const snowLedge = yr < snowY[c] + rows * 0.09 && h < 0.7 && !fx.white && season !== 'summer';
              cc = code(o > 0.25 ? '=' : '_');
              f = snowLedge ? C.SNOW_SH : C.ROCK;
              if (snowLedge) b = B.SNOW;
            } else if (rib > 0.8 && d > 3 * S && h < 0.8) {
              cc = o > 0.2 ? code('\\') : o < -0.2 ? code('/') : code('|');
              f = C.ROCK_DK;
              if (h < 0.3) b = B.ROCK;
            } else if (o > 0.25) {
              const hatch = (((c - r) % 3) + 3) % 3 === 0;
              if ((hatch && h < 0.85 * fade + 0.1) || h < 0.13 * fade) {
                cc = hatch ? code('\\') : code(':');
                f = C.ROCK_DK;
              }
              if (h > 0.9) b = B.ROCK;
            } else if (o < -0.25) {
              // the sunlit faces: stipple, and cracks running with the grain
              const crack = pn((xr / cols) * Prib * 3, r / (4 * S), Prib * 3, seed + 26);
              if (crack > 0.8 && h < 0.7) {
                cc = code(ln > 0.3 ? '\\' : ln < -0.3 ? '/' : '|');
                f = C.ROCK;
              } else if (h < 0.26 * fade + 0.04) {
                cc = h < 0.06 ? code("'") : h < 0.13 ? code('.') : h < 0.2 ? code('`') : code(',');
                f = C.ROCK;
              }
            } else if (h < 0.2 * fade + 0.03) {
              cc = h < 0.08 ? code('-') : code('.');
              f = C.ROCK;
            }
            // talus at the foot of the cliffs
            if (fade < 0.8 && h > 0.6 + 0.35 * fade) {
              cc = code(h > 0.93 ? 'O' : h > 0.8 ? 'o' : '°');
              f = h > 0.85 ? C.ROCK_DK : C.ROCK;
            }
            // lingering snow in the gullies just below the snowline
            if (gully > 0.68 && yr < snowY[c] + rows * 0.16 && !snowy) {
              cc = code('|');
              f = C.SNOW_SH;
              b = B.SNOW;
            }
          }
        } else if (yr < zTree[c]) {
          // alpine tundra
          if (fx.white) {
            if (pn((c / cols) * Pst * 2, r / (4 * S), Pst * 2, seed + 17) + h * 0.2 > 0.45) b = B.SNOW;
            if (h < 0.06) {
              cc = code('.');
              f = C.SNOW_SH;
            } else if (h > 0.97) {
              cc = code("'");
              f = C.MEADOW;
            }
          } else if (h < fx.flowers) {
            cc = code(h < fx.flowers * 0.5 ? '*' : 'o');
            f = C.FLOWER;
            if (h < fx.flowers * 0.35) b = B.FLOWER;
          } else if (fx.litter && h > 1 - fx.litter) {
            cc = code(h > 1 - fx.litter * 0.4 ? '°' : ',');
            f = C.LEAF;
          } else if (h < 0.4) {
            cc = MEADOW[((h * 97) | 0) % MEADOW.length];
            f = h < 0.1 + fx.flowers ? C.LIME : C.MEADOW;
          } else if (h > 0.965) {
            cc = code('o');
            f = C.ROCK_DK;
          }
          // krummholz: low wind-bent clumps just under the treeline
          if (yr > zTree[c] - rows * 0.03 && pn((c / cols) * Pk, r / (3 * S), Pk, seed + 19) > 0.6) {
            cc = code(h < 0.4 ? 'm' : h < 0.75 ? 'n' : 'A');
            f = C.FOREST_DK;
            b = fx.white && h < 0.5 ? B.SNOW : B.FOREST_DK;
          }
        } else if (yr < zVal[c]) {
          // the forest floor (the trees come later)
          const shade = pn((c / cols) * Pst, r / (8 * S), Pst, seed + 19);
          if (fx.white) {
            if (shade + h * 0.2 > 0.4) b = B.SNOW;
            if (h < 0.07) {
              cc = code('.');
              f = C.SNOW_SH;
            } else if (h > 0.92) {
              cc = code(',');
              f = C.FOREST_DK;
            }
          } else {
            if (shade > 0.45) b = B.FOREST_DK;
            if (fx.litter && h > 1 - fx.litter) {
              cc = code(h > 1 - fx.litter * 0.4 ? '°' : ',');
              f = C.LEAF;
            } else if (h < 0.3) {
              cc = code(h < 0.1 ? "'" : h < 0.2 ? ',' : '.');
              f = h < 0.12 ? C.FOREST_DK : C.MEADOW;
            }
          }
        } else {
          // the meadow
          const fore = yr > rows * 0.975;
          if (fx.white) {
            if (pn((c / cols) * Pst * 2, r / (4 * S), Pst * 2, seed + 21) + h * 0.18 > 0.4) b = B.SNOW;
            if (h < 0.06) {
              cc = code('.');
              f = C.SNOW_SH;
            } else if (h > (fore ? 0.9 : 0.975)) {
              cc = code(fore ? '|' : "'");
              f = C.MEADOW;
            }
          } else if (h < fx.flowers * (fore ? 1.6 : 1)) {
            cc = code(h < fx.flowers * 0.5 ? '*' : 'o');
            f = C.FLOWER;
            if (h < fx.flowers * 0.35) b = B.FLOWER;
          } else if (fx.litter && h > 1 - fx.litter) {
            cc = code(h > 1 - fx.litter * 0.4 ? '°' : ',');
            f = C.LEAF;
          } else if (fore && h < 0.62) {
            cc = TALL[((h * 131) | 0) & 7];
            f = h < 0.22 ? C.LIME : C.MEADOW;
            if (h < 0.12) b = B.FOREST;
          } else if (h < 0.4) {
            const sway = pn((c / cols) * Pst * 4, r / (2 * S), Pst * 4, seed + 3);
            cc = sway > 0.66 ? code('/') : MEADOW[((h * 97) | 0) % MEADOW.length];
            f = h < 0.08 + fx.flowers ? C.LIME : C.MEADOW;
            if (h < 0.08 + fx.flowers) b = B.FOREST;
          }
        }
      }
      g.ch[i] = cc;
      g.fg[i] = f;
      g.bg[i] = b;
    }
  }
  if (pause) await pause();

  const stamp = (lines, c0, r0, legend, flip = false) => {
    lines.forEach((line, j) => {
      const L = [...line];
      if (flip) L.reverse();
      L.forEach((chr, k) => {
        if (chr === ' ') return;
        const ch = flip ? MIRROR[chr] || chr : chr;
        const e = legend[chr] || [ch, legend.$, 0];
        put(c0 + k, r0 + j, e[0] === '·' ? ch : e[0], e[1], e[2] || 0);
      });
    });
  };

  /* ---- the tarn and its waterfall, on the first summit's right flank ---- */
  const p0 = peaks[0];
  const xT = Math.round(p0.cx + p0.hw * 0.42);
  const rT = Math.round(rows * 0.455);
  const tw = Math.max(12, Math.round(Ws * 0.085));
  const th = Math.max(3, Math.round(4 * S));
  for (let r = rT - th - 1; r <= rT + th + 1; r++) {
    for (let c = xT - tw - 3; c <= xT + tw + 3; c++) {
      const e = ((c - xT) / tw) ** 2 + ((r - rT) / (th + 0.5)) ** 2;
      const h = hash2(c, r, seed + 30);
      if (e < 1) {
        if (fx.frozen) put(c, r, ICE[(c + r) & 3], C.ICE, B.SNOW);
        else put(c, r, r < rT - th * 0.3 && h < 0.3 ? '^' : h < 0.5 ? '-' : '~', r < rT - th * 0.3 && h < 0.3 ? C.ROCK_FAR : h < 0.25 ? C.WATER_LT : C.WATER, B.WATER);
      } else if (e < 1.45 && h < 0.6) put(c, r, h < 0.3 ? 'o' : '.', h < 0.3 ? C.ROCK_DK : C.ROCK, fx.white ? B.SNOW : 0);
    }
  }
  const ww = Math.max(3, Math.round((1.7 * S) / A));
  const rW0 = rT + th + 1;
  const rW1 = Math.round(rows * 0.61);
  let wx = xT + Math.round(tw * 0.35);
  for (let r = rW0; r <= rW1; r++) {
    if ((r - rW0) % Math.max(6, Math.round(12 * S)) === 0 && r > rW0) {
      // a step in the cascade: the water fans across the lip
      const step = hash2(r, 3, seed + 31) < 0.5 ? -1 : 1;
      for (let k = -1; k <= ww; k++) put(wx + k, r, '~', C.WATER_LT, fx.frozen ? B.SNOW : B.WATER);
      wx += step;
      continue;
    }
    for (let k = 0; k < ww; k++) {
      if (fx.frozen) put(wx + k, r, (r + k) % 3 === 0 ? 'I' : '|', C.ICE, B.SNOW);
      else put(wx + k, r, (r + k * 2) % 3 === 0 ? ':' : '|', k === 0 || (r + k) % 4 === 0 ? C.WATER_LT : C.WATER, B.WATER);
    }
    const h = hash2(wx, r, seed + 32);
    if (h < 0.3 && !fx.frozen) put(wx + (h < 0.15 ? -1 : ww), r, h < 0.08 ? "'" : '.', C.WATER_LT, 0);
  }
  // the plunge pool and its spray
  const poolW = ww + Math.round(4 / A / 2);
  for (let r = rW1; r <= rW1 + 2; r++) {
    for (let c = wx - poolW; c <= wx + ww + poolW; c++) {
      if (Math.abs(c - (wx + ww / 2)) > poolW + 1 - (r - rW1)) continue;
      if (fx.frozen) put(c, r, ICE[(c + r) & 3], C.ICE, B.SNOW);
      else put(c, r, WATER[(c + r * 3) & 7], (c + r) & 1 ? C.WATER : C.WATER_LT, B.WATER);
    }
  }
  if (!fx.frozen) {
    for (let r = rW1 - 4; r < rW1; r++) {
      for (let c = wx - poolW - 2; c <= wx + ww + poolW + 2; c++) {
        const h = hash2(c, r, seed + 33);
        const i = g.idx(c, r);
        if (h < 0.35 && i >= 0 && g.bg[i] !== B.WATER) put(c, r, h < 0.12 ? '°' : '.', h < 0.2 ? C.WATER_LT : C.MIST, g.bg[i]);
      }
    }
  }
  // the creek, down through the forest to the river (the trees will hide some of it)
  let cx = wx + ww / 2;
  for (let r = rW1 + 3; r < river[((Math.round(cx) % cols) + cols) % cols] - hwR; r++) {
    cx += (pn(r / (10 * S), 0.5, 1000, seed + 34) - 0.5) * 1.8;
    for (let k = 0; k < 2; k++) {
      if (fx.frozen) put(cx + k, r, ICE[(r + k) & 3], C.ICE, B.SNOW);
      else put(cx + k, r, WATER[(Math.round(cx) + k + r * 3) & 7], k ? C.WATER : C.WATER_LT, B.WATER);
    }
  }
  if (pause) await pause();

  /* ---- boulders in the talus, goats on the ledges ---- */
  const nB = Math.round(cols / 22);
  for (let k = 0; k < nB; k++) {
    const c = Math.round(rnd() * cols);
    const r = Math.round(at(zRock, c) - rows * (0.005 + rnd() * 0.05));
    if (Math.abs(wd(c, xT, cols)) < tw + 8) continue;
    const spr = BOULDERS[(rnd() * BOULDERS.length) | 0];
    stamp(spr, c, r, { _: ['_', C.ROCK_DK, B.ROCK], $: C.ROCK_DK });
    if (fx.white) stamp([spr[0].replace(/\S/g, '~')], c, r - 1, { '~': ['~', C.SNOW_SH, B.SNOW] });
  }
  const goatLegend = { "'": ["'", C.ROCK_DK], o: ['o', C.ROCK_DK, B.SNOW], '#': [' ', C.ROCK_DK, B.SNOW], '.': ['.', C.ROCK_DK, B.SNOW], '|': ['|', C.ROCK_DK] };
  for (let k = 0; k < 3; k++) {
    const c = Math.round(wd(p0.cx - p0.hw * (0.25 + 0.2 * k), 0, cols) + cols) % cols;
    const r = Math.round(Math.max(at(snowY, c) + rows * 0.03, rows * (0.4 + 0.02 * k)));
    if (r > at(zRock, c) - rows * 0.04) continue;
    stamp(GOAT, c, r, goatLegend, k % 2 === 1);
    for (let x = c - 1; x <= c + 6; x++) put(x, r + 3, '_', C.ROCK, 0);
  }

  /* ---- the trail: from the valley, up through the forest, switchbacks to a saddle ---- */
  const kS = K - 1;
  const xS = Math.round(peaks[kS].cx - (cols / K) * 0.22);
  const rS = Math.round(rows * 0.905);
  // the saddle: the lowest crest between the last summit and the first
  let xE = Math.round(peaks[kS].cx);
  const span = wd(peaks[0].cx, peaks[kS].cx, cols);
  for (let s = 0, best = -1; s <= Math.abs(span); s++) {
    const c = Math.round(peaks[kS].cx + Math.sign(span) * s);
    if (at(ridge, c) > best) {
      best = at(ridge, c);
      xE = c;
    }
  }
  const dxE = wd(xE, xS, cols);
  const pts = [];
  const legs = 9;
  for (let k = 0; k <= legs; k++) {
    const t = k / legs;
    const tt = t < 0.4 ? t * 0.9 : 0.36 + (t - 0.4) * (0.64 / 0.6);
    let x = xS + dxE * tt;
    const r = k === legs ? at(ridge, xE) + 1 : rS + (at(ridge, xE) + 1 - rS) * t;
    if (k > 0 && k < legs) x += (k % 2 ? 1 : -1) * Ws * (t < 0.4 ? 0.09 : 0.07 * (1 - t) + 0.02);
    pts.push([x, r]);
  }
  const trail = [];
  for (let k = 0; k < legs; k++) {
    const [x0, r0] = pts[k];
    const [x1, r1] = pts[k + 1];
    const n = Math.max(2, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(r1 - r0) / A)));
    for (let s = 0; s < n; s++) {
      const x = x0 + ((x1 - x0) * s) / n;
      const r = r0 + ((r1 - r0) * s) / n;
      const i = g.idx(x, r);
      if (i < 0 || (trail.length && trail[trail.length - 1] === i)) continue;
      trail.push(i);
      const steep = Math.abs(r1 - r0) / Math.max(1, Math.abs(x1 - x0)) > 0.9 * A;
      if (g.bg[i] === B.WATER) put(x, r, '=', X.HIDE, XB.HIDE); // a footbridge
      else if (g.bg[i] === B.SNOW) put(x, r, s % 2 ? '.' : ':', C.SNOW_SH, B.SNOW); // footprints
      else put(x, r, steep ? ':' : s % 3 === 2 ? '-' : '.', C.BARK, 0);
    }
  }
  // cairns along the way above the trees, hikers (headlamps by night)
  trail.forEach((i, k) => {
    const c = i % cols;
    const r = (i / cols) | 0;
    if (r > at(zTree, c) || k % Math.max(40, Math.round(trail.length / 9)) !== 20) return;
    put(c + 1, r - 1, 'O', C.ROCK_DK, 0);
    put(c + 1, r - 2, 'o', C.ROCK_DK, 0);
  });
  for (const t of [0.6, 0.66, 0.8]) {
    const i = trail[Math.round(trail.length * t)];
    if (i === undefined) continue;
    const c = i % cols;
    const r = (i / cols) | 0;
    put(c, r - 1, 'A', C.EDGE, 0);
    if (night) put(c, r - 2, '*', X.LAMP, XB.LAMP);
    else put(c, r - 2, 'o', C.EDGE, 0);
  }

  /* ---- the forest: rows of trees, the far ones first so the near ones stand in front ---- */
  const rTop = Math.round(rows * 0.54);
  const rBot = Math.round(rows * 0.875);
  const xTent = xS + Math.round(Ws * 0.14);
  const xElk = xTent + Math.round(Ws * 0.42);
  const camp = (c) => Math.abs(wd(c, xTent + 6, cols)) < 22 || Math.abs(wd(c, xElk + 26, cols)) < 36 || Math.abs(wd(c, xS + 2, cols)) < 8;
  const Pgr = per(Ws * 0.35);
  let pass = 0;
  for (let rb = rTop; rb <= rBot; ) {
    if (pause && ++pass % 6 === 0) await pause();
    const t = clamp((rb - rTop) / (rBot - rTop), 0, 1);
    const Hm = (5 + 16 * t ** 1.15) * S;
    // rows of trees further apart as they come nearer, so each one shows
    const dz = Math.max(2, Math.round(Hm * 0.32));
    const sp = Math.max(2, (Hm * 0.4) / A);
    rb += dz;
    for (let x = hash2(rb, 1, seed + 40) * sp; x < cols; x += sp * (0.7 + 0.6 * hash2(Math.round(x), rb, seed + 41))) {
      const c = Math.round(x + (hash2(rb, Math.round(x), seed + 42) - 0.5) * sp * 0.5);
      if (rb < at(zTree, c) + 1) continue;
      const rr = at(river, c) - hwR - 2;
      if (rb > rr - 1) continue;
      if (rb > at(zVal, c) - rows * 0.006 && (camp(c) || hash2(c, rb, seed + 43) < 0.75)) continue;
      const stand = pn((c / cols) * Pst, rb / (10 * S), Pst, seed + 44);
      if (stand < 0.4) continue; // clearings
      const H = Math.max(3, Math.round(Hm * (0.75 + 0.5 * hash2(c, rb, seed + 45))));
      const grove = pn((c / cols) * Pgr, rb / (14 * S), Pgr, seed + 46) > 0.6 && t > 0.3;
      if (grove) aspen(c, rb, H);
      else conifer(c, rb, H);
    }
  }

  function conifer(cx, rb, H) {
    const trunkH = Math.max(1, Math.round(H * 0.13));
    const crownH = H - trunkH;
    const maxHw = Math.max(1, (H * 0.21) / A);
    const tier = Math.max(2, Math.round(crownH / (H > 16 ? 5 : H > 9 ? 4 : 3)));
    const top = rb - H + 1;
    for (let r = rb - trunkH + 1; r <= rb; r++) {
      put(cx, r, '|', C.BARK, 0);
      if (H > 17) put(cx + 1, r, '|', C.BARK, 0);
    }
    for (let j = 0; j < crownH; j++) {
      const r = top + j;
      const tj = j % tier;
      const k = 0.7 + 0.3 * (tj / Math.max(1, tier - 1));
      const hw = (0.5 + ((j + 1) / crownH) * maxHw) * k;
      const x0 = Math.round(cx - hw);
      const x1 = Math.round(cx + hw);
      for (let x = x0; x <= x1; x++) {
        const hh = hash2(x, r, seed + 47);
        const lit = x > cx + 0.3;
        let cc;
        let f;
        let b;
        if (j === 0) {
          cc = code('^');
          f = C.FOREST;
          b = 0;
        } else if (x === x0) {
          cc = code('/');
          f = C.FOREST_DK;
          b = B.FOREST_DK;
        } else if (x === x1) {
          cc = code('\\');
          f = C.FOREST;
          b = B.FOREST_DK;
        } else if (tj === tier - 1 && j > 1 && Math.abs(x - cx) > 0.6) {
          // the bottom of a tier: boughs drooping outwards
          cc = code(x < cx ? '/' : '\\');
          f = lit ? C.FOREST : C.FOREST_DK;
          b = B.FOREST_DK;
        } else {
          cc = hh > 0.86 ? SP : NEEDLES[(hh * 8) | 0];
          f = lit ? C.FOREST : C.FOREST_DK;
          b = lit && hh < 0.55 ? B.FOREST : B.FOREST_DK;
        }
        if (fx.white && j > 0 && (tj === 0 || (tj === 1 && hh < 0.45))) {
          cc = code(hh < 0.5 ? '~' : '*');
          f = hh < 0.3 ? C.SNOW : C.SNOW_SH;
          b = B.SNOW;
        }
        put(x, r, cc, f, b);
      }
    }
  }

  function aspen(cx, rb, H) {
    const trunkTop = rb - Math.round(H * 0.5);
    const ry = Math.max(1.5, H * 0.3);
    const rx = Math.max(1.5, (H * 0.17) / A);
    const cy = trunkTop - ry * 0.6;
    const t0 = fx.bare ? Math.round(cy - ry * 0.7) : trunkTop;
    for (let r = t0; r <= rb; r++) {
      const hh = hash2(cx, r, seed + 48);
      put(cx, r, hh < 0.22 ? '-' : '|', hh < 0.22 ? C.ROCK_DK : C.SNOW_SH, B.SNOW);
      if (H > 15) put(cx + 1, r, '|', C.SNOW_SH, B.SNOW);
    }
    if (fx.bare) {
      // bare branches, a little snow on them
      for (const dir of [-1, 1, -1, 1]) {
        const len = Math.round(ry * (0.9 + hash2(cx, dir, seed + 49) * 0.6));
        const r0 = Math.round(cy + ry * 0.3 - (dir > 0 ? 0 : ry * 0.4) * hash2(cx, len, seed + 50));
        for (let s = 1; s <= len; s++) {
          const x = cx + dir * Math.round((s * 0.9) / (A * 2));
          put(x, r0 - s, s === len ? 'v' : dir < 0 ? '\\' : '/', C.ASPEN, 0);
          if (hash2(x, r0 - s, seed + 51) < 0.2) put(x + dir, r0 - s, '.', C.SNOW, 0);
        }
      }
      return;
    }
    for (let r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const e = ((x - cx) / rx) ** 2 + ((r - cy) / ry) ** 2;
        const hh = hash2(x, r, seed + 52);
        if (e > 1 - hh * 0.25) continue;
        put(x, r, hh > 0.85 ? SP : ASPENS[(hh * 6) | 0], hh < 0.3 ? C.LIME : C.ASPEN, B.ASPEN);
      }
    }
  }
  if (pause) await pause();

  /* ---- the river ---- */
  for (let c = 0; c < cols; c++) {
    const rc = river[c];
    for (let r = Math.floor(rc - hwR - 1); r <= Math.ceil(rc + hwR + 1); r++) {
      const dd = Math.abs(r + 0.5 - rc);
      const h = hash2(c, r, seed + 60);
      if (dd < hwR) {
        if (h < 0.02) put(c, r, h < 0.008 ? '@' : 'o', C.ROCK_DK, 0);
        else if (fx.frozen) put(c, r, h < 0.3 ? '.' : ICE[(c + r) & 3], h < 0.3 ? C.SNOW_SH : C.ICE, B.SNOW);
        else put(c, r, WATER[(c + r * 3) & 7], (c + r) & 1 ? C.WATER : C.WATER_LT, B.WATER);
      } else if (dd < hwR + 1 && h < 0.4) put(c, r, h < 0.2 ? 'o' : '.', h < 0.2 ? C.ROCK_DK : C.ROCK, fx.white ? B.SNOW : 0);
    }
  }

  /* ---- the camp: a tent, a fire (lit at night, smoking by day), the trailhead sign ---- */
  const rTent = Math.round(at(river, xTent + 4) - hwR - 2) - TENT.length;
  stamp(TENT, xTent, rTent, {
    '#': [' ', X.TENT, XB.TENT],
    '|': ['|', X.HIDE, XB.TENT],
    $: X.TENT,
  });
  const fxC = xTent + TENT[0].length + 3;
  const fr = rTent + TENT.length - 1;
  if (night) {
    for (let r = fr - 3; r <= fr + 1; r++) {
      for (let c = fxC - 7; c <= fxC + 9; c++) {
        const e = ((c - fxC - 1) / 8) ** 2 + ((r - fr + 0.5) / 2.6) ** 2;
        const i = g.idx(c, r);
        if (e < 1 && i >= 0 && (!g.bg[i] || g.bg[i] === B.SNOW)) g.bg[i] = XB.GLOW;
      }
    }
    stamp([' ( ', '(^)', '=*='], fxC, fr - 2, {
      '(': ['(', X.EMBER, XB.GLOW],
      ')': [')', X.EMBER, XB.GLOW],
      '^': ['^', X.FIRE, XB.GLOW],
      '*': ['*', X.FIRE, XB.GLOW],
      '=': ['=', C.BARK, XB.GLOW],
    });
  } else {
    stamp(['o=o'], fxC, fr, { o: ['o', C.ROCK_DK], '=': ['=', C.BARK] });
    for (let k = 1; k <= 4; k++) put(fxC + 1 + (k % 2), fr - k, k % 2 ? '~' : '(', C.MIST, 0);
  }
  stamp(SIGN, xS - 2, rS - 4, { '=': ['=', X.HIDE, XB.HIDE], '>': ['>', X.HIDE, XB.HIDE], $: C.BARK });

  /* ---- elk grazing by the river ---- */
  const elkLegend = {
    '@': ['@', X.HIDE, XB.HIDE],
    '#': [' ', X.HIDE, XB.HIDE],
    _: ['_', X.HIDE, XB.HIDE],
    '~': ['~', C.BARK],
    $: C.BARK,
  };
  for (let k = 0; k < 3; k++) {
    const c = xElk + k * 17 + Math.round(rnd() * 4);
    const r = Math.round(at(river, c + 6) - hwR - 2) - ELK.length - (k === 1 ? 3 : 0);
    stamp(ELK, c, r, elkLegend, k === 2);
  }

  /* ---- the summit cairn, on the highest point ---- */
  let cPk = 0;
  for (let c = 1; c < cols; c++) if (ridge[c] < ridge[cPk]) cPk = c;
  const rPk = Math.floor(ridge[cPk]);
  stamp(['.o.', 'oOo'], cPk - 1, rPk - 2, { $: C.EDGE });

  /* ---- mist where the forest meets the meadow ---- */
  const Pm = per(Ws * 0.2);
  for (let r = Math.round(rows * 0.83); r < Math.round(rows * 0.875); r++) {
    for (let c = 0; c < cols; c++) {
      const m = pn((c / cols) * Pm, r / (3 * S), Pm, seed + 77);
      if (m < 0.7) continue;
      const i = r * cols + c;
      // open ground only: over a tree it would strip the leaves off their blocks
      if (g.bg[i] || g.fg[i] >= NC) continue;
      g.ch[i] = code(m > 0.76 ? '~' : m > 0.7 ? '-' : '.');
      g.fg[i] = C.MIST;
    }
  }

  /* ---- what moves: running water, twinkling stars, the fire ---- */
  const flow = [];
  const fall = [];
  const stars = [];
  const fire = [];
  const fallSet = new Set(codes("|:I'!"));
  for (let i = 0; i < g.ch.length; i++) {
    const f = g.fg[i];
    if (g.bg[i] === B.WATER && (f === C.WATER || f === C.WATER_LT)) (fallSet.has(g.ch[i]) ? fall : flow).push(i);
    else if (f === C.STAR) stars.push(i);
    else if (f === X.FIRE || f === X.EMBER || f === X.LAMP) fire.push(i);
  }
  g.anim = { flow: Int32Array.from(flow), fall: Int32Array.from(fall), stars: Int32Array.from(stars), fire: Int32Array.from(fire) };
  g.summit = cPk;
  g.marks = { tarn: [xT, rT], fall: [wx, rW1], tent: [xTent, rTent], elk: [xElk, rTent], trailhead: [xS, rS] };
  return g;
}

/* ---------- painting, in the hero's manner (src/ascii/field.js) ---------- */

const RUN_GAP = 8; // blank cells allowed inside one fillText run

/**
 * Paint columns c0..c1 of the face: the blocks, then one fillText per
 * (row, colour) run.
 * @param {CanvasRenderingContext2D} ctx  already scaled to CSS pixels
 * @param {{cw:number, ch:number, font:string, fgCols:string[], bgCols:string[]}} o
 */
export function paintFace(ctx, g, o, c0 = 0, c1 = g.cols) {
  const { cw, ch, font, fgCols, bgCols } = o;
  const { cols, rows } = g;
  c1 = Math.min(c1, cols);
  const gap = Math.min(0.75, cw * 0.09);
  const bw = cw - gap * 2;
  const bh = ch - gap * 2;
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const buf = new Uint16Array(c1 - c0);
  const used = new Uint8Array(fgCols.length);
  const flush = (base, f, s, e, ty) => {
    for (let c = s; c <= e; c++) {
      const i = base + c;
      buf[c - s] = g.fg[i] === f ? g.ch[i] : SP;
    }
    ctx.fillText(String.fromCharCode.apply(null, buf.subarray(0, e - s + 1)), s * cw, ty);
  };
  for (let r = 0; r < rows; r++) {
    const base = r * cols;
    let last = -1;
    for (let c = c0; c < c1; c++) {
      const b = g.bg[base + c];
      if (!b) continue;
      if (b !== last) {
        ctx.fillStyle = bgCols[b];
        last = b;
      }
      ctx.fillRect(c * cw + gap, r * ch + gap, bw, bh);
    }
    used.fill(0);
    let any = false;
    for (let c = c0; c < c1; c++) {
      const i = base + c;
      if (g.fg[i] && g.ch[i] !== SP) {
        used[g.fg[i]] = 1;
        any = true;
      }
    }
    if (!any) continue;
    const ty = r * ch + ch / 2;
    for (let f = 1; f < used.length; f++) {
      if (!used[f]) continue;
      ctx.fillStyle = fgCols[f];
      let s = -1;
      let e = -1;
      for (let c = c0; c < c1; c++) {
        const i = base + c;
        if (g.fg[i] !== f || g.ch[i] === SP) continue;
        if (s < 0) s = c;
        else if (c - e > RUN_GAP) {
          flush(base, f, s, e, ty);
          s = c;
        }
        e = c;
      }
      if (s >= 0) flush(base, f, s, e, ty);
    }
  }
}

/** Repaint one cell in place (water running, a star twinkling). */
export function paintCell(ctx, g, i, o) {
  const { cw, ch, font, fgCols, bgCols, dpr = 1 } = o;
  const c = i % g.cols;
  const r = (i / g.cols) | 0;
  const x0 = Math.round(c * cw * dpr) / dpr;
  const x1 = Math.round((c + 1) * cw * dpr) / dpr;
  const y0 = r * ch;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0, ch);
  ctx.clip();
  ctx.clearRect(x0, y0, x1 - x0, ch);
  const gap = Math.min(0.75, cw * 0.09);
  const b = g.bg[i];
  if (b) {
    ctx.fillStyle = bgCols[b];
    ctx.fillRect(c * cw + gap, y0 + gap, cw - gap * 2, ch - gap * 2);
  }
  const f = g.fg[i];
  if (f && g.ch[i] !== SP) {
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = fgCols[f];
    ctx.fillText(String.fromCharCode(g.ch[i]), c * cw, y0 + ch / 2);
  }
  ctx.restore();
}
