/* The page's background: Pikes Peak in coloured characters, three screens
   tall, seen through the window. Scrolling the page climbs it: the top of
   the page is the foot of the mountain, the bottom is the summit.

   The road winds up in switchbacks with its mile flags; a small car sits on
   it at the height you have scrolled to, and the gauge at the side says how
   high that is. Bands follow the real mountain: montane forest and aspen,
   subalpine forest to about 11,500 ft, tundra, then granite talus and snow,
   which the season moves up or down. Behind it, farther ranges stand in the
   sky, as they do from the summit. Colours are the page's own race-night set
   (granite, slate, chalk; the road in signal orange, the flags in line
   yellow, checkered flags at the start and the finish), not the forest
   seasons of the main site; the theme picks a day or night sky.

   Cheap by design: the scene is built once per size, theme or season; each
   frame draws only the rows in view, in runs of one colour. Redrawn on
   scroll, plus a slow twinkle at night (none with reduced motion). */

import { C } from '../ascii/palettes.js';

/* race night, by palette bucket: granite and slate on asphalt, chalk snow */
function racePalette(night) {
  const fg = new Array(32).fill(night ? '#5a5e66' : '#6a6e76');
  const set = (k, v) => (fg[C[k]] = v);
  if (night) {
    set('CLOUD', '#343941');
    set('STAR', '#e8e8e0');
    set('MOON', '#ffd400');
    set('SNOW', '#eeeee8');
    set('SNOW_SH', '#9aa2ad');
    set('ROCK_FAR', '#2a2e35');
    set('EDGE_FAR', '#4a515c');
    set('ROCK', '#8c7f77');
    set('ROCK_DK', '#5a514c');
    set('EDGE', '#d9d6ce');
    set('FOREST', '#3f4b47');
    set('FOREST_DK', '#2b3431');
    set('ASPEN', '#8f7d36');
    set('LIME', '#5a6350');
    set('MEADOW', '#6c725f');
  } else {
    set('CLOUD', '#4d5560');
    set('STAR', '#f4f4f0');
    set('MOON', '#ffd400');
    set('SNOW', '#ffffff');
    set('SNOW_SH', '#b8c0cb');
    set('ROCK_FAR', '#3a4150');
    set('EDGE_FAR', '#5f6b7d');
    set('ROCK', '#a8978b');
    set('ROCK_DK', '#6f645d');
    set('EDGE', '#eeebe3');
    set('FOREST', '#4f5e58');
    set('FOREST_DK', '#36413d');
    set('ASPEN', '#b39a3c');
    set('LIME', '#6f7a62');
    set('MEADOW', '#848a74');
  }
  set('WAKE', '#ffd400'); // the car
  set('SUN', '#ffd400'); // mile flags, and the sun
  set('LABEL', '#ff5a1f'); // the road
  return { fg };
}

const BASE_FT = 6400;
const TOP_FT = 14115;
const GATE_FT = 7400;
const TREE_FT = 11500;
const SCREENS = 3.2;
// stops on the road, by elevation (the gauge names the one you are passing)
const MARKS = [
  [7400, 'Gateway', 0],
  [8250, 'Crystal Reservoir', 6],
  [9390, 'Start line', 7],
  [10300, 'Halfway Picnic Ground', 9.5],
  [11440, 'Glen Cove', 13],
  [12100, "The W's", 14.5],
  [13070, "Devil's Playground", 16],
  [13400, 'Bottomless Pit', 17],
  [14115, 'Summit', 19],
];
const SNOW = { winter: 10400, spring: 12200, summer: 13900, autumn: 13300 };

const hash = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const s = (t) => t * t * (3 - 2 * t);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy);
}
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ gauge?: HTMLElement | null, fmt?: (ft: number) => string }} o
 */
export function initClimb(canvas, o = {}) {
  const ctx = canvas.getContext('2d');
  const html = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = o.fmt || ((ft) => `${Math.round(ft).toLocaleString('en-US')} ft`);
  let W = 0;
  let H = 0;
  let dpr = 1;
  let fs = 12;
  let cw = 7;
  let ch = 14;
  let cols = 0;
  let rowsV = 0;
  let rowsT = 0;
  let rs = 0; // summit row
  let rb = 0; // base row
  let x0 = 0; // summit column
  let glyph = new Uint16Array(0);
  let col = new Uint8Array(0);
  let road = []; // [col, row] cells of the road, bottom to top
  let pal = racePalette(true);
  let prog = 0;
  let raf = 0;
  let twinkle = 0;
  let lastMark = '';

  const ftAt = (r) => TOP_FT - ((r - rs) / (rb - rs)) * (TOP_FT - BASE_FT);
  const rowAt = (ft) => rs + ((TOP_FT - ft) / (TOP_FT - BASE_FT)) * (rb - rs);
  // the mountain's skyline row at column x: a broad massif, the peak a little right of centre
  const ridge = (x) => {
    const d = (x - x0) / cols;
    const shoulder = Math.max(0, 0.16 - Math.abs(d + 0.24)) * rowsT * 0.5; // a lower summit on the left
    return rs + Math.pow(Math.abs(d), 1.3) * rowsT * 1.25 - shoulder + (fbm(x * 0.09, 3.1) - 0.5) * rowsT * 0.035;
  };

  function put(x, y, g, c) {
    if (x < 0 || x >= cols || y < 0 || y >= rowsT) return;
    const i = y * cols + x;
    glyph[i] = g.charCodeAt(0);
    col[i] = c;
  }

  function build() {
    const season = html.dataset.season || 'summer';
    const night = html.dataset.theme === 'night';
    pal = racePalette(night);
    glyph = new Uint16Array(cols * rowsT);
    col = new Uint8Array(cols * rowsT);
    const snowFt = SNOW[season] ?? 13600;
    // two farther ranges behind the peak, the far one lower and fainter
    const far1 = (x) => rs + rowsT * 0.2 + (fbm(x * 0.035 + 11, 2.2) - 0.5) * rowsT * 0.11 + (fbm(x * 0.12, 5.1) - 0.5) * rowsT * 0.025;
    const far2 = (x) => rs + rowsT * 0.29 + (fbm(x * 0.05 + 40, 7.7) - 0.5) * rowsT * 0.1 + (fbm(x * 0.15, 1.3) - 0.5) * rowsT * 0.02;
    for (let x = 0; x < cols; x++) {
      const top = ridge(x);
      const f1 = far1(x);
      const f2 = far2(x);
      for (let y = 0; y < rowsT; y++) {
        const i = y * cols + x;
        if (y < top) {
          const h = hash(x, y);
          if (y >= f2) {
            // the nearer of the far ranges: snow on its crest in the colder seasons
            const edge = y - f2 < 1;
            const snowy = season !== 'summer' && y - f2 < 2.5 && fbm(x * 0.2, y * 0.3) > 0.45;
            [glyph[i], col[i]] = edge ? [h > 0.5 ? 94 : 95, C.EDGE_FAR] : snowy ? [h > 0.5 ? 42 : 46, C.SNOW_SH] : [h > 0.8 ? 58 : h > 0.4 ? 46 : 32, C.ROCK_DK];
            continue;
          }
          if (y >= f1) {
            const edge = y - f1 < 1;
            [glyph[i], col[i]] = edge ? [h > 0.6 ? 94 : 95, C.EDGE_FAR] : [h > 0.75 ? 46 : 32, C.ROCK_FAR];
            continue;
          }
          // sky: stars at night, a few clouds by day
          if (night && h > 0.985) [glyph[i], col[i]] = [h > 0.996 ? 42 : 46, C.STAR];
          else if (!night && fbm(x * 0.05 + 7, y * 0.16) > 0.71) [glyph[i], col[i]] = [h > 0.5 ? 126 : 45, C.CLOUD];
          continue;
        }
        const ft = ftAt(y);
        const d = (x - x0) / cols;
        const lit = d < 0; // light from the upper left: the left flank faces it
        const n = fbm(x * 0.13, y * 0.21);
        const edge = y - top < 1.2;
        let g = 46;
        let c = C.ROCK;
        if (edge) {
          const t2 = ridge(x + 1) - ridge(x - 1);
          g = t2 > 0.6 ? 92 : t2 < -0.6 ? 47 : y < rs + 1 ? 94 : 95;
          c = C.EDGE;
        } else if (ft > snowFt - n * 900 && n > 0.42) {
          g = n > 0.62 ? 35 : 42;
          c = lit ? C.SNOW : C.SNOW_SH;
        } else if (ft > 12800 + n * 400) {
          // granite talus: lighter on the sunny side
          const k = fbm(x * 0.4, y * 0.6);
          g = '.:;=%#@'.charCodeAt(Math.min(6, Math.floor(k * (lit ? 5 : 7))));
          c = k > 0.62 ? C.ROCK_DK : lit ? C.ROCK : C.ROCK_DK;
        } else if (ft > TREE_FT + (n - 0.5) * 500) {
          // tundra, a krummholz tree here and there near the line
          const k = hash(x * 3, y * 7);
          if (ft < TREE_FT + 300 && k > 0.86) [g, c] = [94, C.FOREST_DK];
          else [g, c] = [k > 0.7 ? 44 : k > 0.45 ? 39 : 46, n > 0.55 ? C.MEADOW : C.LIME];
        } else {
          // forest; aspen groves in the lower half
          const k = hash(x * 5, y * 3);
          const aspen = ft < 10400 && fbm(x * 0.07 + 30, y * 0.09) > 0.6;
          g = aspen ? (k > 0.5 ? 38 : 37) : k > 0.66 ? 65 : k > 0.33 ? 94 : 8593; // A ^ ↑
          c = aspen ? C.ASPEN : (lit ? n > 0.5 : n > 0.4) ? C.FOREST_DK : C.FOREST;
          if (k < 0.06) [g, c] = [46, C.MEADOW];
        }
        glyph[i] = g;
        col[i] = c;
      }
    }
    // gullies from the summit: dark creases down the flanks
    for (const [dx, len] of [[-0.11, 0.3], [0.07, 0.24], [0.17, 0.38], [-0.21, 0.22]]) {
      for (let k = 0; k < len * rowsT; k++) {
        const y = Math.round(rs + 3 + k);
        const x = Math.round(x0 + dx * cols * (k / (len * rowsT)) + (noise(k * 0.2, dx * 9) - 0.5) * 3);
        if (y > ridge(x) + 1 && hash(x, y) > 0.2) put(x, y, dx < 0 ? '\\' : '/', C.ROCK_DK);
      }
    }
    // the road: switchbacks from the gateway to the top, tighter as it climbs
    road = [];
    let x = Math.round(x0 - cols * 0.3);
    let y = Math.round(rowAt(GATE_FT));
    let dir = 1;
    while (y > rs + 1) {
      const ft = ftAt(y);
      const reach = Math.max(4, Math.round(cols * (ft > 12000 ? 0.06 : ft > 10000 ? 0.13 : 0.2) * (0.8 + hash(y, 9) * 0.4)));
      for (let k = 0; k < reach && y > rs + 1; k++) {
        x += dir;
        if (k % 3 === 2) y -= 1; // a gentle grade along each leg
        road.push([x, y]);
      }
      // the turn: a hairpin up a few rows
      for (let k = 0; k < 2 && y > rs + 1; k++) road.push([x, --y]);
      dir = -dir;
      // drift toward the summit column as the road climbs
      x += Math.sign(x0 - x) * Math.min(2, Math.abs(x0 - x));
    }
    road.push([x0, rs + 1]);
    for (let i = 0; i < road.length; i++) {
      const [rx, ry] = road[i];
      const prev = road[i - 1];
      const g = prev && prev[1] !== ry ? (prev[0] === rx ? '|' : prev[0] < rx ? '/' : '\\') : '=';
      put(rx, ry, g, C.LABEL);
    }
    // mile flags along the road
    for (const [ft, , mi] of MARKS) {
      const r = rowAt(ft);
      const cell = road.find((p) => p[1] <= r) || road.at(-1);
      if (!cell) continue;
      put(cell[0], cell[1] - 1, '|', C.EDGE);
      const label = mi === Math.floor(mi) ? String(mi) : String(mi).replace('.5', '½');
      for (let k = 0; k < label.length + 2; k++) put(cell[0] + k, cell[1] - 2, k === 0 ? '[' : k === label.length + 1 ? ']' : label[k - 1], C.SUN);
      // the race starts at Mile 7 and finishes on top: checkered flags there
      if (mi === 7 || mi === 19) {
        for (let k = 0; k < 4; k++) {
          put(cell[0] - 5 + k, cell[1] - 3, k % 2 ? '▞' : '▚', C.STAR);
          put(cell[0] - 5 + k, cell[1] - 2, k % 2 ? '▚' : '▞', C.STAR);
        }
        put(cell[0] - 6, cell[1] - 3, '|', C.EDGE);
        put(cell[0] - 6, cell[1] - 2, '|', C.EDGE);
        put(cell[0] - 6, cell[1] - 1, '|', C.EDGE);
      }
    }
    // the Summit House
    put(x0 - 2, rs, '▄', C.EDGE);
    put(x0 - 1, rs, '█', C.EDGE);
    put(x0, rs, '█', C.EDGE);
    put(x0 + 1, rs, '▄', C.EDGE);
    // sun or moon over the right shoulder
    put(Math.round(x0 + cols * 0.28), Math.round(rs - 4), night ? '☾' : '☼', night ? C.MOON : C.SUN);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth;
    H = innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    fs = W < 700 ? 10 : W > 1700 ? 13 : 12;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
    cw = ctx.measureText('M').width || fs * 0.6;
    ch = Math.round(fs * 1.18);
    cols = Math.ceil(W / cw) + 1;
    rowsV = Math.ceil(H / ch) + 1;
    rowsT = Math.round(rowsV * SCREENS);
    rs = Math.round(rowsT * 0.09);
    rb = rowsT - 1;
    x0 = Math.round(cols * (W < 700 ? 0.6 : 0.58));
    build();
    draw();
  }

  function measure() {
    const max = document.documentElement.scrollHeight - innerHeight;
    prog = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
  }

  function draw() {
    raf = 0;
    if (!cols) return;
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = 'top';
    const top = (1 - prog) * (rowsT - rowsV);
    const r0 = Math.floor(top);
    const off = (top - r0) * ch;
    const fg = pal.fg;
    for (let vr = 0; vr < rowsV + 1; vr++) {
      const y = r0 + vr;
      if (y < 0 || y >= rowsT) continue;
      const py = vr * ch - off;
      let run = '';
      let runC = 0;
      let runX = 0;
      const flush = () => {
        if (run && runC) {
          ctx.fillStyle = fg[runC] || fg[C.ROCK];
          ctx.fillText(run, runX * cw, py);
        }
        run = '';
      };
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        let c = col[i];
        let g = glyph[i];
        if (c === C.STAR && twinkle && hash(x + twinkle, y) > 0.8) g = 43;
        if (!c) {
          flush();
          runC = 0;
          continue;
        }
        if (c !== runC) {
          flush();
          runC = c;
          runX = x;
        }
        run += String.fromCharCode(g);
      }
      flush();
    }
    // the car, on the road at the height you have climbed to
    const want = ftAt(top + rowsV * 0.55);
    const ft = Math.max(GATE_FT, Math.min(TOP_FT, want));
    const r = rowAt(ft);
    const cell = road.find((p) => p[1] <= r);
    if (cell) {
      ctx.fillStyle = fg[C.WAKE] || fg[C.EDGE];
      ctx.font = `bold ${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
      ctx.fillText('▲', cell[0] * cw, (cell[1] - top) * ch - ch * 0.05);
      ctx.font = `${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
    }
    if (o.gauge) {
      let mark = MARKS[0];
      for (const m of MARKS) if (ft >= m[0] - 60) mark = m;
      const text = `${fmt(ft)} · ${mark[1]}`;
      if (text !== lastMark) {
        lastMark = text;
        o.gauge.querySelector('[data-climb-ft]').textContent = fmt(ft);
        o.gauge.querySelector('[data-climb-at]').textContent = `Mile ${String(mark[2]).replace('.5', '½')} · ${mark[1]}`;
        o.gauge.style.setProperty('--climb', ((ft - GATE_FT) / (TOP_FT - GATE_FT)).toFixed(3));
      }
    }
  }

  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(draw);
  };
  addEventListener('scroll', () => {
    measure();
    schedule();
  }, { passive: true });
  addEventListener('resize', () => {
    measure();
    resize();
  });
  const rebuild = () => {
    build();
    lastMark = '';
    schedule();
  };
  // theme and season land on <html> as attributes; one observer covers both
  new MutationObserver(rebuild).observe(html, { attributes: true, attributeFilter: ['data-theme', 'data-season'] });
  if (!reduced) {
    setInterval(() => {
      if (document.hidden || html.dataset.theme !== 'night') return;
      twinkle = (twinkle % 97) + 1;
      schedule();
    }, 260);
  }
  document.fonts?.load(`${fs}px "JetBrains Mono"`).then(() => {
    resize();
  });
  measure();
  resize();
  return {
    refresh: () => {
      measure();
      schedule();
    },
    units: () => {
      lastMark = '';
      schedule();
    },
  };
}
