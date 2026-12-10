/* "Explore the peak": the Pikes Peak Highway from the gateway to the summit,
   drawn in coloured characters over the mountain's real relief.

   - The road is the OSM line (routes.json, © OpenStreetMap contributors); the
     race course (Mile 7 to the top) is drawn over it in the accent colour.
     The Barr Trail is the dotted line from Manitou Springs.
   - The relief is the open elevation tiles the 3D views use (Mapzen Terrain
     Tiles on AWS, zoom 11), hill-shaded from the north-west and coloured by
     height: forest, tundra above the tree line, granite, and snow by season.
   - The flags are the highway's mile markers (data.js STOPS), placed by
     share of the road. They are buttons: each opens its card, which can start
     the drive from there. "View all locations" lists them all. */

import { PAL_LIST, paletteIndex, C } from '../ascii/palettes.js';
import { routeLines } from '../modules/routes.js';
import { elev } from '../modules/units.js';
import { makeFrame, createHeights } from '../walk/geo.js';
import { esc } from '../modules/util.js';

const SHADE = ' .:-=+*#%@';
const TREE_M = 3505; // ~11,500 ft
const ROCK_M = 3900; // ~12,800 ft
const SNOW_M = { winter: 3100, spring: 3650, summer: 4250, autumn: 4050 };
// where a flag may sit relative to its road cell: tried in order
const SPOTS = [[0, -4], [0, 4], [6, -3], [-7, -3], [6, 3], [-7, 3], [0, -7], [0, 7], [10, 0], [-11, 0], [9, -6], [-10, 6]];

/**
 * @param {HTMLElement} root  .pk-map (holds canvas, [data-flags], [data-card], [data-list], [data-all])
 * @param {{stops: any[], roadMiles: number, onDrive?: (stop: any) => void}} o
 */
export function initMap(root, o) {
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const flagsEl = root.querySelector('[data-flags]');
  const cardEl = root.querySelector('[data-card]');
  const listEl = root.querySelector('[data-list]');
  const allBtn = root.querySelector('[data-all]');
  const statusEl = root.querySelector('[data-status]');
  const html = document.documentElement;
  let lines = null;
  let heights = null;
  let frame = null;
  let W = 0;
  let H = 0;
  let fs = 11;
  let cw = 6.6;
  let ch = 13;
  let cols = 0;
  let rows = 0;
  let proj = null; // lat/lon -> cell
  let sel = -1;
  let raf = 0;

  /* ---------- the list and the card ---------- */
  const miLabel = (mi) => (Number.isInteger(mi) ? String(mi) : String(mi).replace('.5', '½'));
  listEl.innerHTML = o.stops
    .map(
      (s, i) => `<li><button type="button" data-stop="${i}"><span class="pk-flag" aria-hidden="true">${miLabel(s.mi)}</span>
        <span class="pk-map__li-name">${esc(s.name)}</span><span class="pk-map__li-mi mono">Mile ${miLabel(s.mi)}${s.ft ? ` · <span data-ft="${s.ft}">${elev(s.ft)}</span>` : ''}</span></button></li>`,
    )
    .join('');
  allBtn.addEventListener('click', () => {
    const open = allBtn.getAttribute('aria-expanded') !== 'true';
    allBtn.setAttribute('aria-expanded', String(open));
    listEl.hidden = !open;
    allBtn.querySelector('[data-all-label]').textContent = open ? 'Hide the list' : 'View all locations';
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-stop]');
    if (b) select(+b.dataset.stop, true);
    if (e.target.closest('[data-drive]') && sel >= 0) o.onDrive?.(o.stops[sel], e.target.closest('[data-drive]'));
    if (e.target.closest('[data-card-close]')) select(-1);
  });

  function select(i, focusCard = false) {
    sel = i;
    for (const f of flagsEl.querySelectorAll('[data-stop]')) f.setAttribute('aria-pressed', String(+f.dataset.stop === i));
    if (i < 0) {
      cardEl.hidden = true;
      return;
    }
    const s = o.stops[i];
    cardEl.hidden = false;
    cardEl.innerHTML = `
      <p class="kicker">/ mile ${miLabel(s.mi)}${s.race ? ' · race course' : ''}</p>
      <h3 class="pk-map__card-title" tabindex="-1">${esc(s.name)}</h3>
      ${s.ft ? `<p class="mono pk-map__card-ft" data-ft="${s.ft}">${elev(s.ft)}</p>` : ''}
      <p class="pk-map__card-note">${esc(s.note)}</p>
      <div class="pk-map__card-acts">
        <button class="pill pill--dark" type="button" data-drive>Drive from here <span aria-hidden="true">→</span></button>
        <button class="pill" type="button" data-card-close>Close <span aria-hidden="true">✕</span></button>
      </div>`;
    if (focusCard) cardEl.querySelector('.pk-map__card-title').focus({ preventScroll: true });
    draw();
  }

  /* ---------- geometry ---------- */
  function fit() {
    const hw = lines[0];
    let la0 = Infinity;
    let la1 = -Infinity;
    let lo0 = Infinity;
    let lo1 = -Infinity;
    for (const p of hw.pts) {
      la0 = Math.min(la0, p.lat);
      la1 = Math.max(la1, p.lat);
      lo0 = Math.min(lo0, p.lon);
      lo1 = Math.max(lo1, p.lon);
    }
    const k = Math.cos(((la0 + la1) / 2) * (Math.PI / 180));
    // cells are taller than wide: one cell is cw by ch pixels
    const spanX = (lo1 - lo0) * k;
    const spanY = la1 - la0;
    // on a wide map the road keeps to the right, clear of the title and list;
    // on a narrow one it sits below the title block and above the key
    const wide = W > 760;
    const room = wide ? 0.56 : 1;
    const pad = 0.1;
    const over = root.querySelector('.pk-map__over');
    const allBtn = root.querySelector('[data-all]'); // the open list may hang below it; the road may pass under that
    const legend = root.querySelector('.pk-map__legend');
    const top = wide ? H * pad : (over && allBtn ? over.offsetTop + allBtn.offsetTop + allBtn.offsetHeight : H * 0.3) + 44; // room for the flags above the road
    const bottom = wide ? H * pad : (legend ? H - legend.offsetTop : H * 0.15) + 14;
    const sx = (W * room * (1 - pad * 2)) / spanX;
    const sy = Math.max(40, H - top - bottom) / spanY;
    const s = Math.min(sx, sy); // pixels per degree (of latitude)
    const cx = (lo0 + lo1) / 2;
    const cy = (la0 + la1) / 2;
    const ox = wide ? W * (1 - room / 2) - W * 0.03 : W / 2;
    const oy = wide ? H / 2 : top + (H - top - bottom) / 2;
    proj = {
      s,
      k,
      x: (lon) => (ox + (lon - cx) * k * s) / cw,
      y: (lat) => (oy - (lat - cy) * s) / ch,
      lon: (x) => cx + (x * cw - ox) / (k * s),
      lat: (y) => cy - (y * ch - oy) / s,
    };
  }

  function roadCells(line, from = 0, to = 1) {
    const out = [];
    let last = '';
    for (const p of line.pts) {
      if (p.p < from || p.p > to) continue;
      const x = Math.round(proj.x(p.lon));
      const y = Math.round(proj.y(p.lat));
      const k = `${x},${y}`;
      if (k !== last) out.push([x, y]);
      last = k;
    }
    // fill gaps so the road reads as a line
    const full = [];
    for (let i = 0; i < out.length; i++) {
      if (i) {
        const [ax, ay] = out[i - 1];
        const [bx, by] = out[i];
        const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
        for (let t = 1; t < n; t++) full.push([Math.round(ax + ((bx - ax) * t) / n), Math.round(ay + ((by - ay) * t) / n)]);
      }
      full.push(out[i]);
    }
    return full;
  }

  /* ---------- drawing ---------- */
  function draw() {
    raf = 0;
    if (!proj) return;
    const season = html.dataset.season || 'summer';
    const night = html.dataset.theme === 'night';
    const pal = PAL_LIST[paletteIndex(season, night ? 'night' : 'day')];
    const fg = pal.fg;
    // the key under the map uses the same colours
    root.style.setProperty('--pk-wake', fg[C.WAKE]);
    root.style.setProperty('--pk-edge', fg[C.EDGE]);
    root.style.setProperty('--pk-label', fg[C.LABEL]);
    const font = `${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
    ctx.clearRect(0, 0, W, H);
    ctx.font = font;
    ctx.textBaseline = 'top';
    const glyph = new Array(cols * rows).fill(' ');
    const colr = new Uint8Array(cols * rows);
    const put = (x, y, g, c) => {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return;
      glyph[y * cols + x] = g;
      colr[y * cols + x] = c;
    };
    // relief
    if (heights) {
      const snow = SNOW_M[season] ?? 4000;
      const hAt = (x, y) => heights.sample(frame.x(proj.lon(x + 0.5)), frame.z(proj.lat(y + 0.5)), 11);
      const mPerCellX = (cw / (proj.k * proj.s)) * 111320 * proj.k;
      const mPerCellY = (ch / proj.s) * 111320;
      let any = false;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const h = hAt(x, y);
          if (!(h === h)) continue;
          any = true;
          const dx = (hAt(x + 1, y) - hAt(x - 1, y)) / (2 * mPerCellX) || 0;
          const dy = (hAt(x, y + 1) - hAt(x, y - 1)) / (2 * mPerCellY) || 0;
          // light from the north-west, high: lit slopes get lighter glyphs
          const lit = Math.max(0, Math.min(1, 0.62 - dx * 0.9 + dy * 0.9));
          const slope = Math.hypot(dx, dy);
          const n = Math.max(0, Math.min(SHADE.length - 1, Math.round((1 - lit) * (SHADE.length - 1) * 0.9 + slope * 1.6)));
          let c;
          if (h > snow && slope < 0.9 && (x * 7 + y * 13) % 5 !== 0) c = lit > 0.5 ? C.SNOW : C.SNOW_SH;
          else if (h > ROCK_M) c = lit > 0.55 ? C.ROCK : C.ROCK_DK;
          else if (h > TREE_M) c = lit > 0.5 ? C.MEADOW : C.ROCK_FAR;
          else c = lit > 0.55 ? C.FOREST : C.FOREST_DK;
          put(x, y, SHADE[n] === ' ' ? '.' : SHADE[n], c);
        }
      }
      if (statusEl) statusEl.hidden = any;
    }
    // Barr Trail, dotted
    if (lines[1]) for (const [x, y] of roadCells(lines[1])) if ((x + y) % 2) put(x, y, ':', C.LABEL);
    // the highway (in the strongest ink), then the race course over it
    const road = roadCells(lines[0]);
    for (const [x, y] of road) put(x, y, '●', C.EDGE);
    for (const [x, y] of roadCells(lines[0], 7 / o.roadMiles, 1)) put(x, y, '■', C.WAKE);
    // leader lines from the road to each flag
    const taken = [];
    const flagPos = [];
    o.stops.forEach((s, i) => {
      const p = pointOn(lines[0], s.mi / o.roadMiles);
      const rx = Math.round(proj.x(p.lon));
      const ry = Math.round(proj.y(p.lat));
      let spot = null;
      for (const [ox, oy] of SPOTS) {
        const fx = rx + ox;
        const fy = ry + oy;
        if (fx < 1 || fy < 1 || fx > cols - 5 || fy > rows - 2) continue;
        if (taken.some(([tx, ty]) => Math.abs(tx - fx) < 5 && Math.abs(ty - fy) < 2)) continue;
        spot = [fx, fy];
        break;
      }
      spot ??= [rx, ry - 3];
      taken.push(spot);
      flagPos[i] = { rx, ry, fx: spot[0], fy: spot[1] };
      // the leader
      const n = Math.max(Math.abs(spot[0] - rx), Math.abs(spot[1] - ry));
      for (let t = 1; t < n; t++) {
        const lx = Math.round(rx + ((spot[0] - rx) * t) / n);
        const ly = Math.round(ry + ((spot[1] - ry) * t) / n);
        const steep = Math.abs(spot[1] - ry) >= Math.abs(spot[0] - rx);
        const g = steep ? (spot[0] === rx ? '│' : (spot[0] - rx) * (spot[1] - ry) < 0 ? '/' : '\\') : '─';
        put(lx, ly, g, i === sel ? C.WAKE : C.EDGE);
      }
      put(rx, ry, '◆', i === sel ? C.WAKE : C.EDGE);
    });
    // runs of one colour
    for (let y = 0; y < rows; y++) {
      let run = '';
      let rc = 0;
      let rx = 0;
      const flush = () => {
        if (run.trim() && rc) {
          ctx.fillStyle = fg[rc] || fg[C.ROCK];
          ctx.fillText(run, rx * cw, y * ch);
        }
        run = '';
      };
      for (let x = 0; x < cols; x++) {
        const c = colr[y * cols + x];
        if (c !== rc) {
          flush();
          rc = c;
          rx = x;
        }
        run += glyph[y * cols + x];
      }
      flush();
    }
    placeFlags(flagPos);
  }

  function pointOn(line, p) {
    const m = Math.max(0, Math.min(1, p)) * line.length;
    const pts = line.pts;
    let i = 1;
    while (i < pts.length - 1 && pts[i].m < m) i++;
    const a = pts[i - 1];
    const b = pts[i];
    const t = b.m > a.m ? (m - a.m) / (b.m - a.m) : 0;
    return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
  }

  function placeFlags(pos) {
    if (!flagsEl.childElementCount) {
      flagsEl.innerHTML = o.stops
        .map((s, i) => `<button class="pk-flag pk-map__flag" type="button" data-stop="${i}" aria-pressed="false" aria-label="Mile ${miLabel(s.mi)}: ${esc(s.name)}">${miLabel(s.mi)}</button>`)
        .join('');
    }
    for (const f of flagsEl.children) {
      const p = pos[+f.dataset.stop];
      if (!p) continue;
      f.style.left = `${(((p.fx + 0.5) * cw) / W) * 100}%`;
      f.style.top = `${(((p.fy + 0.5) * ch) / H) * 100}%`;
    }
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width;
    H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fs = W < 600 ? 8 : W < 1000 ? 10 : 11;
    ctx.font = `${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
    cw = ctx.measureText('M').width || fs * 0.6;
    ch = Math.round(fs * 1.2);
    cols = Math.ceil(W / cw);
    rows = Math.ceil(H / ch);
    if (lines) {
      fit();
      ensureTiles();
      schedule();
    }
  }

  function ensureTiles() {
    if (!lines || heights) return;
    const c = pointOn(lines[0], 0.5);
    frame = makeFrame(c.lat, c.lon);
    let pending = 0;
    heights = createHeights(frame, {
      onLoad: () => {
        clearTimeout(pending);
        pending = setTimeout(schedule, 120);
      },
    });
    heights.need(0, 0, 11000, 11);
  }

  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(draw);
  };
  new ResizeObserver(resize).observe(canvas);
  new MutationObserver(schedule).observe(html, { attributes: true, attributeFilter: ['data-theme', 'data-season'] });
  document.addEventListener('rm:units', () => {
    for (const el of root.querySelectorAll('[data-ft]')) el.textContent = elev(+el.dataset.ft);
  });

  // nothing loads until the map is near the screen
  const io = new IntersectionObserver(
    (es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      routeLines('pikes-peak').then((r) => {
        lines = r.lines.filter((l) => l.index === 0 || l.index === 1).sort((a, b) => a.index - b.index);
        if (!lines.length) {
          if (statusEl) statusEl.textContent = 'The road line is not available.';
          return;
        }
        resize();
      });
    },
    { rootMargin: '600px 0px' },
  );
  io.observe(root);
  return { select };
}
