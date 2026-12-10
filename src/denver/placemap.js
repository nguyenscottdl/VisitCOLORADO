/* The places map: central Denver as a coloured character mosaic (the same
   technique as the skyline and the hike backgrounds), with clean type on top.

   The basemap is classified cell by cell from a handful of shapes in lat/lon:
   the South Platte and Cherry Creek, the main streets, the parks and their
   lakes, the street grid (turned 45° downtown, north–south elsewhere). It is
   schematic: the shapes are approximate and the minor grid is spaced to stay
   readable at the map's scale, not street-for-street.

   Labels, pins, clusters and edge markers are HTML over the canvas, so text
   stays sharp. Two views: Central Denver, where pins too close to tell apart
   become a numbered cluster, and a Downtown close-up. */

import { Cells, K, paint, cellSize, hash, mix, scale, hex } from './mosaic.js';
import { isMetric } from '../modules/units.js';
import { esc } from '../modules/util.js';

/* metres east / north of Colfax & Broadway */
const O_LAT = 39.74;
const O_LON = -104.9875;
const MX = 85609; // metres per degree of longitude at 39.73° N
const MY = 111000;
const toM = ([lat, lon]) => [(lon - O_LON) * MX, (lat - O_LAT) * MY];
const line = (pts) => pts.map(toM);

const VIEWS = {
  city: { lat: [39.692, 39.77], lon: [-105.0215, -104.9345], cluster: 38 },
  downtown: { lat: [39.7315, 39.7635], lon: [-105.0138, -104.9782], cluster: 0 },
};

const WATER = {
  platte: {
    w: 24,
    pts: line([
      [39.686, -105.011],
      [39.705, -105.0135],
      [39.718, -105.0145],
      [39.73, -105.015],
      [39.742, -105.013],
      [39.7547, -105.0076],
      [39.759, -105.0045],
      [39.764, -104.9985],
      [39.77, -104.9905],
      [39.776, -104.983],
    ]),
  },
  creek: {
    w: 9,
    pts: line([
      [39.7547, -105.0076],
      [39.75, -105.002],
      [39.7445, -104.998],
      [39.74, -104.9952],
      [39.735, -104.992],
      [39.7295, -104.9893],
      [39.7253, -104.9875],
      [39.724, -104.985],
      [39.7215, -104.979],
      [39.7195, -104.9733],
      [39.718, -104.965],
      [39.717, -104.956],
      [39.715, -104.947],
      [39.713, -104.93],
    ]),
  },
};

const ROADS = {
  colfax: line([[39.74, -105.03], [39.74, -104.93]]),
  sixth: line([[39.7255, -105.03], [39.7255, -104.93]]),
  alameda: line([[39.7113, -105.03], [39.7113, -104.93]]),
  broadway: line([[39.686, -104.9875], [39.743, -104.9875]]),
  downing: line([[39.686, -104.9733], [39.776, -104.9733]]),
  york: line([[39.686, -104.9596], [39.776, -104.9596]]),
  colorado: line([[39.686, -104.9406], [39.776, -104.9406]]),
  // downtown runs at 45°: 16th Street from Union Station to Broadway, Larimer to RiNo
  sixteenth: line([[39.7528, -105.0002], [39.743, -104.9875]]),
  larimer: line([[39.7459, -105.002], [39.7669, -104.9747]]),
};

const PARKS = [
  [39.7432, 39.7535, -104.9596, -104.9406], // City Park
  [39.693, 39.7075, -104.9733, -104.9665], // Washington Park
  [39.7305, 39.7365, -104.969, -104.963], // Cheesman Park
  [39.738, 39.74, -104.99, -104.9876], // Civic Center
  [39.7538, 39.7558, -105.0092, -105.006], // Confluence Park
  [39.7565, 39.761, -105.007, -105.0025], // Commons Park
].map(([a0, a1, o0, o1]) => {
  const [x0, y0] = toM([a0, o0]);
  const [x1, y1] = toM([a1, o1]);
  return [x0, y0, x1, y1];
});

const LAKES = [
  [39.7478, -104.9535, 170, 110], // Ferril Lake
  [39.7508, -104.9512, 70, 50], // Duck Lake
  [39.7043, -104.9712, 120, 90], // Smith Lake
  [39.696, -104.9693, 140, 110], // Grasmere Lake
].map(([la, lo, rx, ry]) => [...toM([la, lo]), rx, ry]);

/* where the street grid turns 45°: downtown, LoDo, the Ballpark and RiNo */
const DOWNTOWN = line([
  [39.7545, -105.0085],
  [39.77, -104.991],
  [39.7725, -104.977],
  [39.756, -104.9715],
  [39.743, -104.9875],
  [39.74, -104.9875],
  [39.74, -104.9952],
  [39.7445, -104.998],
  [39.75, -105.002],
]);
const R2 = Math.SQRT1_2;
const [UA0] = (() => {
  const [x, y] = toM([39.7528, -105.0002]); // 16th St, a line of constant a
  return [(x + y) * R2];
})();
const VB0 = (() => {
  const [x, y] = toM([39.7478, -104.9995]); // Larimer, a line of constant b
  return (x - y) * R2;
})();

/* labels: [line key or null, lat, lon, text, class, views] */
const LABELS = [
  ['colfax', 39.74, -104.964, 'COLFAX AVE', 'st major', 'city'],
  ['colfax', 39.74, -105.0045, 'COLFAX AVE', 'st major', 'downtown'],
  ['sixth', 39.7255, -104.951, '6TH AVE', 'st major', 'city'],
  ['alameda', 39.7113, -104.987, 'ALAMEDA AVE', 'st major', 'city'],
  ['broadway', 39.702, -104.9875, 'BROADWAY', 'st major', 'city'],
  ['broadway', 39.7345, -104.9875, 'BROADWAY', 'st major', 'downtown'],
  ['downing', 39.7335, -104.9733, 'DOWNING ST', 'st major', 'city'],
  ['york', 39.72, -104.9596, 'YORK ST', 'st major', 'city'],
  ['colorado', 39.725, -104.9406, 'COLORADO BLVD', 'st major', 'city'],
  ['larimer', 39.7615, -104.9815, 'LARIMER ST', 'st major', 'city'],
  ['larimer', 39.7545, -104.9909, 'LARIMER ST', 'st major', 'downtown'],
  ['sixteenth', 39.7449, -104.9902, '16TH ST MALL', 'st major', 'downtown'],
  ['creek', 39.7345, -104.9917, 'SPEER BLVD', 'st', 'downtown'],
  ['platte', 39.714, -105.0142, 'South Platte', 'water', 'city'],
  ['platte', 39.748, -105.0105, 'South Platte', 'water', 'downtown'],
  ['creek', 39.7176, -104.961, 'Cherry Creek', 'water', 'city'],
  ['creek', 39.7432, -104.9976, 'Cherry Creek', 'water', 'downtown'],
  [null, 39.7524, -104.95, 'City Park', 'park', 'city'],
  [null, 39.6942, -104.9699, 'Washington Park', 'park', 'city'],
  [null, 39.7378, -104.966, 'Cheesman Park', 'park', 'city'],
  [null, 39.7413, -104.9889, 'Civic Center', 'park', 'downtown'],
  [null, 39.7532, -105.0098, 'Confluence Park', 'park', 'downtown'],
  [null, 39.7598, -105.0028, 'Commons Park', 'park', 'downtown'],
  [null, 39.7318, -104.98, 'CAPITOL HILL', 'hood', 'city'],
  [null, 39.7655, -105.0135, 'HIGHLAND', 'hood', 'city'],
  [null, 39.7175, -104.9935, 'BAKER', 'hood', 'city'],
  [null, 39.7335, -104.9485, 'CONGRESS PARK', 'hood', 'city'],
  [null, 39.7522, -104.9925, 'LODO', 'hood', 'downtown'],
  [null, 39.7432, -105.0062, 'AURARIA', 'hood', 'downtown'],
  [null, 39.7593, -104.9905, 'BALLPARK', 'hood', 'downtown'],
  [null, 39.7335, -104.9935, 'GOLDEN TRIANGLE', 'hood', 'downtown'],
  [null, 39.762, -105.0115, 'HIGHLAND', 'hood', 'downtown'],
  [null, 39.7345, -104.981, 'CAPITOL HILL', 'hood', 'downtown'],
];

/* ---------- colours ---------- */

function colours(night) {
  return night
    ? { block: '#1b3258', dt: '#26426f', street: '#34548a', road: '#d9b24e', water: '#3276c0', park: '#1f5c45', lit: '#f0c45a' }
    : { block: '#e6dcc5', dt: '#c5cedd', street: '#fdfbf6', road: '#e2b648', water: '#7fb2e0', park: '#9fcf8c', lit: '#ffffff' };
}

/* ---------- geometry ---------- */

/** Distance from p to a polyline, and the unit normal at the nearest point. */
function nearest(px, py, pts) {
  let best = Infinity;
  let nx = 0;
  let ny = 1;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
    const qx = ax + dx * t;
    const qy = ay + dy * t;
    const d = Math.hypot(px - qx, py - qy);
    if (d < best) {
      best = d;
      const L = Math.sqrt(L2);
      nx = -dy / L;
      ny = dx / L;
    }
  }
  return { d: best, nx, ny };
}

/** The point on a polyline nearest to p, and the segment's direction. */
function snap(px, py, pts) {
  let best = Infinity;
  let out = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
    const qx = ax + dx * t;
    const qy = ay + dy * t;
    const d = Math.hypot(px - qx, py - qy);
    if (d < best) {
      best = d;
      out = { x: qx, y: qy, dx, dy };
    }
  }
  return out;
}

function inside(x, y, poly) {
  let inn = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inn = !inn;
  }
  return inn;
}

/** Distance from v to the nearest multiple of s (offset o). */
const gridDist = (v, s, o = 0) => {
  const r = (((v - o) % s) + s) % s;
  return Math.min(r, s - r);
};

/* ---------- the map ---------- */

/**
 * @param {HTMLElement} fig   the <figure class="dn-map">
 * @param {Array} places      with id, code, name, cat, lat, lon
 * @param {{onHover?: (id: string, on: boolean) => void, onPick?: (id: string) => void}} cb
 */
export function createPlaceMap(fig, places, cb = {}) {
  const stage = fig.querySelector('.dn-map__stage');
  const canvas = fig.querySelector('.dn-map__art');
  const labelBox = fig.querySelector('.dn-map__labels');
  const pinBox = fig.querySelector('.dn-map__pins');
  const scaleEl = fig.querySelector('.dn-map__scale');
  const viewBtns = [...fig.querySelectorAll('[data-view]')];
  const ctx = canvas.getContext('2d');
  const byId = new Map(places.map((p) => [p.id, p]));
  let view = 'city';
  let shown = new Set(places.map((p) => p.id));
  let geo = null; // projection of the last layout
  const pinOf = new Map(); // place id → its pin, cluster or edge marker

  const fontReady = document.fonts?.load?.('10px "JetBrains Mono"').catch(() => null) ?? Promise.resolve();

  function project() {
    const r = stage.getBoundingClientRect();
    const W = Math.max(1, Math.round(r.width));
    const H = Math.max(1, Math.round(r.height));
    const v = VIEWS[view];
    const [x0, y0] = toM([v.lat[0], v.lon[0]]);
    const [x1, y1] = toM([v.lat[1], v.lon[1]]);
    const k = Math.min(W / (x1 - x0), H / (y1 - y0)); // px per metre
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    return {
      W,
      H,
      k,
      px: (x) => W / 2 + (x - cx) * k,
      py: (y) => H / 2 - (y - cy) * k,
      mx: (px) => cx + (px - W / 2) / k,
      my: (py) => cy - (py - H / 2) / k,
    };
  }

  /* ---------- basemap ---------- */

  function paintBase(g) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(g.W * dpr);
    canvas.height = Math.round(g.H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { cw, ch, font } = cellSize(5.5, dpr);
    const cols = Math.ceil(g.W / cw);
    const rows = Math.ceil(g.H / ch);
    const cs = getComputedStyle(stage);
    const night = document.documentElement.dataset.theme === 'night';
    const paper = cs.getPropertyValue('--paper').trim() || (night ? '#0b1d3a' : '#f5efe2');
    const C = colours(night);
    const k = g.k;
    // half the cell's extent across a line with unit normal (nx, ny), in metres
    const half = (nx, ny) => ((cw / 2) * Math.abs(nx) + (ch / 2) * Math.abs(ny)) / k;
    // minor grid spacing: real blocks where they are big enough, wider where not
    const sx = Math.max(110, (6 * cw) / k);
    const sy = Math.max(200, (4 * ch) / k);
    const sd = Math.max(120, (5 * ch) / k);
    const cells = new Cells(cols, rows);
    const road = hex(C.road);
    const water = hex(C.water);
    const park = hex(C.park);
    const street = hex(C.street);
    for (let r = 0; r < rows; r++) {
      const y = g.my((r + 0.5) * ch);
      for (let c = 0; c < cols; c++) {
        const x = g.mx((c + 0.5) * cw);
        const h = hash(c, r, 77);
        // main streets, over everything (bridges cross the water)
        let done = false;
        for (const key in ROADS) {
          const n = nearest(x, y, ROADS[key]);
          if (n.d < half(n.nx, n.ny) + 1.2 / k) {
            const ax = Math.abs(n.ny); // 1 for an east–west street
            const gl = ax > 0.9 ? '=' : ax < 0.1 ? '|' : n.nx * n.ny > 0 ? '\\' : '/';
            cells.set(c, r, road, K.EDGE, gl);
            done = true;
            break;
          }
        }
        if (done) continue;
        // the river and the creek
        for (const key in WATER) {
          const wt = WATER[key];
          const n = nearest(x, y, wt.pts);
          if (n.d < half(n.nx, n.ny) + wt.w / 2) {
            cells.set(c, r, water, K.WATER);
            done = true;
            break;
          }
        }
        if (done) continue;
        if (LAKES.some(([lx, ly, rx, ry]) => ((x - lx) / Math.max(rx, cw / k)) ** 2 + ((y - ly) / Math.max(ry, ch / k)) ** 2 < 1)) {
          cells.set(c, r, water, K.WATER);
          continue;
        }
        if (PARKS.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1)) {
          cells.set(c, r, h < 0.12 ? mix(park, 0x000000, 0.12) : park, K.TREE, h < 0.42 ? 0 : 32);
          continue;
        }
        const dt = inside(x, y, DOWNTOWN);
        let onStreet;
        if (dt) {
          const a = (x + y) * R2;
          const b = (x - y) * R2;
          const hw = half(R2, R2) * 0.8; // diagonal streets: a touch thinner, the staircase widens them
          onStreet = gridDist(a, sd, UA0) < hw || gridDist(b, sd, VB0) < hw;
        } else {
          onStreet = gridDist(x, sx) < (cw / 2) / k || gridDist(y, sy) < (ch / 2) / k;
        }
        if (onStreet) {
          cells.set(c, r, street, K.FLAT);
          continue;
        }
        // a block: each one a touch lighter or darker than its neighbours
        const bi = dt ? Math.floor(((x + y) * R2 - UA0) / sd) * 977 + Math.floor(((x - y) * R2 - VB0) / sd) : Math.floor(x / sx) * 977 + Math.floor(y / sy);
        const shade = 0.95 + hash(bi, 3, 9) * 0.1;
        const base = scale(hex(dt ? C.dt : C.block), shade);
        if (dt && night && h < 0.09) cells.set(c, r, C.lit, K.LIT, '.');
        else cells.set(c, r, base, K.GEN);
      }
    }
    ctx.clearRect(0, 0, g.W, g.H);
    paint(ctx, cells, { cw, ch, paper, night, font, alpha: 0.86 });
  }

  /* ---------- labels ---------- */

  function placeLabels(g) {
    const out = [];
    for (const [key, lat, lon, text, cls, views] of LABELS) {
      if (views !== view) continue;
      let [x, y] = toM([lat, lon]);
      let rot = 0;
      const pts = key && (ROADS[key] || WATER[key]?.pts);
      if (pts) {
        const s = snap(x, y, pts);
        x = s.x;
        y = s.y;
        rot = (Math.atan2(-s.dy, s.dx) * 180) / Math.PI; // screen y points down
        if (rot > 90) rot -= 180;
        if (rot <= -90) rot += 180;
        if (Math.abs(Math.abs(rot) - 90) < 1) rot = -90;
      }
      const px = g.px(x);
      const py = g.py(y);
      if (px < -40 || py < -10 || px > g.W + 40 || py > g.H + 10) continue;
      const classes = cls
        .split(' ')
        .map((c) => `dn-lbl--${c}`)
        .join(' ');
      out.push(`<span class="dn-lbl ${classes}" style="left:${px.toFixed(1)}px;top:${py.toFixed(1)}px;rotate:${rot.toFixed(1)}deg">${esc(text)}</span>`);
    }
    labelBox.innerHTML = out.join('');
  }

  /* ---------- pins ---------- */

  const distText = (p) => {
    const [x, y] = toM([p.lat, p.lon]);
    const m = Math.hypot(x, y); // from Colfax & Broadway
    return isMetric() ? `${Math.round(m / 1000)} km` : `${Math.round(m / 1609.34)} mi`;
  };
  const ARROWS = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'];

  function placePins(g) {
    pinOf.clear();
    const pad = 16;
    const pts = places.map((p) => {
      const [x, y] = toM([p.lat, p.lon]);
      return { p, x: g.px(x), y: g.py(y) };
    });
    const inView = pts.filter((q) => q.x >= pad && q.y >= pad && q.x <= g.W - pad && q.y <= g.H - pad);
    const out = pts.filter((q) => !inView.includes(q));

    // group pins too close to tell apart (Central Denver only)
    const groups = [];
    const thr = VIEWS[view].cluster;
    const centre = (gr) => {
      gr.x = gr.items.reduce((s, i) => s + i.x, 0) / gr.items.length;
      gr.y = gr.items.reduce((s, i) => s + i.y, 0) / gr.items.length;
    };
    for (const q of inView) {
      const near = thr ? groups.find((gr) => Math.hypot(gr.x - q.x, gr.y - q.y) < thr) : null;
      if (near) {
        near.items.push(q);
        centre(near);
      } else groups.push({ x: q.x, y: q.y, items: [q] });
    }
    // merge groups that ended up close to each other
    for (let merged = true; merged && thr; ) {
      merged = false;
      for (let i = 0; i < groups.length && !merged; i++) {
        for (let j = i + 1; j < groups.length && !merged; j++) {
          if (Math.hypot(groups[i].x - groups[j].x, groups[i].y - groups[j].y) >= thr) continue;
          groups[i].items.push(...groups[j].items);
          centre(groups[i]);
          groups.splice(j, 1);
          merged = true;
        }
      }
    }
    // nudge single pins apart where they still overlap
    const singles = groups.filter((gr) => gr.items.length === 1);
    for (let it = 0; it < 24; it++) {
      for (let i = 0; i < singles.length; i++) {
        for (let j = i + 1; j < singles.length; j++) {
          const a = singles[i];
          const b = singles[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.01;
          if (d >= 23) continue;
          const push = (23 - d) / 2;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
      }
    }

    const tipSide = (x, y) => (x < 90 ? ' dn-pin--tip-l' : x > g.W - 90 ? ' dn-pin--tip-r' : '') + (y < 44 ? ' dn-pin--tip-b' : '');
    const html = [];
    groups.forEach((gr, gi) => {
      const x = gr.x.toFixed(1);
      const y = gr.y.toFixed(1);
      if (gr.items.length === 1) {
        const { p } = gr.items[0];
        html.push(
          `<button class="dn-pin${tipSide(gr.x, gr.y)}" type="button" tabindex="-1" data-pin="${esc(p.id)}" data-cat="${esc(p.cat)}" style="left:${x}px;top:${y}px"><span>${esc(p.code)}</span><span class="dn-pin__tip">${esc(p.name)}</span></button>`,
        );
      } else {
        const ids = gr.items.map((i) => i.p.id).join(' ');
        const tip = `${gr.items.length} places · zoom in`;
        html.push(
          `<button class="dn-pin dn-pin--cluster${tipSide(gr.x, gr.y)}" type="button" tabindex="-1" data-cluster="${gi}" data-ids="${esc(ids)}" data-tip="${esc(tip)}" style="left:${x}px;top:${y}px"><span>${gr.items.length}</span><span class="dn-pin__tip">${esc(tip)}</span></button>`,
        );
      }
    });
    // places beyond the edge: a tag on the border, pointing the way, slid
    // along the border off any pin or tag already there
    const taken = groups.map((gr) => [gr.x, gr.y]);
    for (const q of out) {
      const dx = q.x - g.W / 2;
      const dy = q.y - g.H / 2;
      const tx = dx ? (dx > 0 ? (g.W - 2 * pad) / 2 / dx : (-(g.W - 2 * pad) / 2) / dx) : Infinity;
      const ty = dy ? (dy > 0 ? (g.H - 2 * pad) / 2 / dy : (-(g.H - 2 * pad) / 2) / dy) : Infinity;
      const t = Math.min(tx, ty);
      let ex = g.W / 2 + dx * t;
      let ey = g.H / 2 + dy * t;
      const side = tx < ty ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'b' : 't';
      const vertical = side === 'l' || side === 'r';
      // the tag's rough box, from its anchor on the border
      const box = (x, y) => (side === 'l' ? [x + 34, y] : side === 'r' ? [x - 34, y] : side === 't' ? [x, y + 12] : [x, y - 12]);
      for (let tries = 0; tries < 12; tries++) {
        const [bx, by] = box(ex, ey);
        const hit = taken.find(([x, y]) => Math.abs(x - bx) < (vertical ? 48 : 60) && Math.abs(y - by) < (vertical ? 26 : 30));
        if (!hit) break;
        if (vertical) ey = Math.max(pad + 12, Math.min(g.H - pad - 12, ey + (ey > hit[1] || hit[1] > g.H - 50 ? 28 : -28)));
        else ex = Math.max(pad + 40, Math.min(g.W - pad - 40, ex + (ex > hit[0] || hit[0] > g.W - 70 ? 36 : -36)));
      }
      taken.push(box(ex, ey));
      const tr = { l: '0 -50%', r: '-100% -50%', t: '-50% 0', b: '-50% -100%' }[side];
      const ang = Math.atan2(-dy, dx);
      const arrow = ARROWS[(Math.round(ang / (Math.PI / 4)) + 8) % 8];
      const { p } = q;
      html.push(
        `<button class="dn-pin dn-pin--edge${tipSide(ex, ey)}" type="button" tabindex="-1" data-pin="${esc(p.id)}" data-cat="${esc(p.cat)}" style="left:${ex.toFixed(1)}px;top:${ey.toFixed(1)}px;translate:${tr}">${side === 'l' || side === 't' ? `<span aria-hidden="true">${arrow}</span>` : ''}<b>${esc(p.code)}</b>${esc(distText(p))}${side === 'r' || side === 'b' ? `<span aria-hidden="true">${arrow}</span>` : ''}<span class="dn-pin__tip">${esc(p.name)}</span></button>`,
      );
    }
    pinBox.innerHTML = html.join('');
    pinBox.querySelectorAll('[data-pin]').forEach((el) => pinOf.set(el.dataset.pin, el));
    pinBox.querySelectorAll('[data-cluster]').forEach((el) => el.dataset.ids.split(' ').forEach((id) => pinOf.set(id, el)));
    applyFilter();
  }

  function placeScale(g) {
    if (!scaleEl) return;
    const metric = isMetric();
    const unit = metric ? 1000 : 1609.34;
    const steps = metric ? [0.1, 0.2, 0.25, 0.5, 1, 2] : [0.1, 0.125, 0.25, 0.5, 1, 2];
    const want = 70 / g.k / unit;
    const d = steps.reduce((b, s) => (Math.abs(s - want) < Math.abs(b - want) ? s : b), steps[0]);
    scaleEl.querySelector('i').style.setProperty('--w', `${Math.round(d * unit * g.k)}px`);
    const label = metric ? (d < 1 ? `${Math.round(d * 1000)} m` : `${d} km`) : d === 0.125 ? '⅛ mi' : d === 0.25 ? '¼ mi' : d === 0.5 ? '½ mi' : `${d} mi`;
    scaleEl.querySelector('b').textContent = label;
  }

  function applyFilter() {
    pinBox.querySelectorAll('[data-pin]').forEach((el) => el.classList.toggle('is-dim', !shown.has(el.dataset.pin)));
    pinBox.querySelectorAll('[data-cluster]').forEach((el) => el.classList.toggle('is-dim', !el.dataset.ids.split(' ').some((id) => shown.has(id))));
  }

  /* ---------- render ---------- */

  let drawn = '';
  function render(force) {
    const g = project();
    const key = `${view}|${g.W}x${g.H}|${document.documentElement.dataset.theme}`;
    if (!force && key === drawn) return;
    drawn = key;
    geo = g;
    paintBase(g);
    placeLabels(g);
    placePins(g);
    placeScale(g);
  }

  function setView(v) {
    if (!VIEWS[v] || v === view) return;
    view = v;
    viewBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
    render(true);
  }

  viewBtns.forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

  pinBox.addEventListener('click', (e) => {
    const el = e.target.closest('.dn-pin');
    if (!el) return;
    if (el.dataset.cluster) setView('downtown');
    else if (el.dataset.pin) cb.onPick?.(el.dataset.pin);
  });
  pinBox.addEventListener('pointerover', (e) => {
    const el = e.target.closest('[data-pin]');
    if (el && !el.contains(e.relatedTarget)) cb.onHover?.(el.dataset.pin, true);
  });
  pinBox.addEventListener('pointerout', (e) => {
    const el = e.target.closest('[data-pin]');
    if (el && !el.contains(e.relatedTarget)) cb.onHover?.(el.dataset.pin, false);
  });

  let rt = 0;
  new ResizeObserver(() => {
    clearTimeout(rt);
    rt = setTimeout(() => render(false), 120);
  }).observe(stage);
  document.addEventListener('rm:theme', () => requestAnimationFrame(() => render(true)));
  document.addEventListener('rm:unit', () => {
    if (!geo) return;
    placePins(geo);
    placeScale(geo);
  });
  fontReady.finally(() => render(true));

  return {
    /** Light the pin (or the cluster holding it) for a place. */
    light(id, on) {
      const el = pinOf.get(id);
      if (!el) return;
      el.classList.toggle('is-on', on);
      if (el.dataset.cluster) {
        const tip = el.querySelector('.dn-pin__tip');
        if (tip) tip.textContent = on ? byId.get(id)?.name || '' : el.dataset.tip;
      }
    },
    /** Dim every pin whose place is not in ids. */
    filter(ids) {
      shown = new Set(ids);
      applyFilter();
    },
    setView,
  };
}
