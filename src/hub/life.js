// VisitCOLORADO hub: what moves on the map

import { HIGHWAYS } from './geo.js';
import { C } from '../ascii/palettes.js';
import { mulberry32 } from '../ascii/noise.js';

const FRAME_MS = 33;
const CARS_PER_ROAD = 6;
const SHIMMER = 60;
const CLOUDS = 5;
const HAWK_PERIOD = 40000;
/* Hawk frames: gliding (wings spread, tips up) and a downbeat. */
const HAWK_FRAMES = [
  [
    '#...............#',
    '##.............##',
    '.###....#....###.',
    '..#####.#.#####..',
    '....#########....',
    '.......###.......',
    '........#........',
  ],
  [
    '........#........',
    '.......###.......',
    '...###########...',
    '.#######.#######.',
    '##.....###.....##',
    '#.......#.......#',
    '........#........',
  ],
];

// Perching: how often (ms, random in range), the flight in, the sit and the take-off
const PERCH_EVERY = [20000, 30000];
const PERCH_FLY_MS = 3000;
const PERCH_SIT = [5000, 8000];
const PERCH_LEAVE_MS = 1500;
const SHADOW = [22, 30]; // the hawk's ground shadow offset in flight, CSS px
const PERCH_FRAMES = [
  [
    '..###....',
    '.#####...',
    '##.###...',
    '#..####..',
    '..######.',
    '.#######.',
    '.#######.',
    '..######.',
    '..#####..',
    '...####..',
    '...#..#..',
  ],
  [
    '....###..',
    '...#####.',
    '...###.##',
    '..####..#',
    '..######.',
    '.#######.',
    '.#######.',
    '..######.',
    '..#####..',
    '...####..',
    '...#..#..',
  ],
];

const smooth = (k) => k * k * (3 - 2 * k);
const between = ([lo, hi], r) => lo + r * (hi - lo);

export function createLife(map, ground, air, { reduced = false, perches = () => [] } = {}) {
  const g = ground.getContext('2d');
  const a = air.getContext('2d');
  const rnd = mulberry32(1876);

  let running = false;
  let active = true;
  let raf = 0;
  let last = -Infinity;
  let frame = 0;
  let t0 = null;

  let roads = []; // [{ pts: [[x, y]], len: [cumulative], total }]
  let cars = []; // [{ road, s, v }]
  let clouds = []; // [{ img, x, y, vx }]
  let glints = []; // [{ i, until, ch }]
  let lit = new Uint8Array(0); // per city cell: window lit?
  let ripples = []; // [{ x, y, t }]
  let flakes = []; // [{ x, y, vx, vy, ch }]
  let dive = null; // { x, y, from, until }
  let dirty = []; // air rects drawn last frame [x, y, w, h] in device px
  const hawk = { x: 0, y: 0 };
  let hawkSprites = [];
  let perchSprites = []; // [frame][0: facing west, 1: mirrored]
  let hawkPx = 4;
  /* The perch cycle: fly → approach → perched → leave → fly. */
  const perch = { state: 'fly', next: null, id: null, last: null, from: null, t: 0, until: 0 };

  /* Glyph scale for the moving layers: their own size over the fine map. */
  const lifeScale = () => (map.W < 640 ? 7 : 9) / map.fs;

  /* --- setup per look and size ------------------------------------------- */

  function relook() {
    air.width = ground.width;
    air.height = ground.height;
    dirty = [];
    roads = HIGHWAYS.map((h) => {
      const pts = h.pts.map(([la, lo]) => map.toPx(la, lo));
      const len = [0];
      for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      return { pts, len, total: len[len.length - 1] };
    });
    if (cars.length !== roads.length * CARS_PER_ROAD) {
      cars = [];
      roads.forEach((r, k) => {
        for (let n = 0; n < CARS_PER_ROAD; n++) cars.push({ road: k, s: rnd(), v: (0.9 + rnd() * 0.5) * (n % 2 ? 1 : -1) });
      });
    }
    clouds = makeClouds();
    makeHawk();
    lit = new Uint8Array(map.cityCells.length).map(() => (rnd() < 0.45 ? 1 : 0));
    glints = [];
    const s = map.look?.season;
    flakes = [];
    if (s === 'winter' || s === 'autumn') {
      const n = s === 'winter' ? 40 : 20;
      for (let k = 0; k < n; k++) {
        flakes.push({
          x: rnd() * map.W, y: rnd() * map.H,
          vx: s === 'winter' ? 0.25 + rnd() * 0.35 : 0.5 + rnd() * 0.6,
          vy: s === 'winter' ? 0.5 + rnd() * 0.5 : 0.35 + rnd() * 0.4,
          ch: s === 'winter' ? (rnd() < 0.7 ? '·' : '*') : rnd() < 0.5 ? '❦' : ',',
        });
      }
    }
    if (reduced || !running) still();
  }

  // Cloud shadows: small blocky sprites
  function makeClouds() {
    const night = map.look?.theme === 'night';
    const out = [];
    for (let k = 0; k < CLOUDS; k++) {
      const w = 24 + Math.floor(rnd() * 30), h = 8 + Math.floor(rnd() * 8);
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const c = cv.getContext('2d');
      const img = c.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const dx = (x - w / 2) / (w / 2), dy = (y - h / 2) / (h / 2);
          const d = dx * dx + dy * dy + (rnd() - 0.5) * 0.35;
          if (d < 1) img.data[(y * w + x) * 4 + 3] = Math.round((night ? 0.3 : 0.16) * 255 * Math.min(1, (1 - d) * 2));
        }
      }
      c.putImageData(img, 0, 0);
      out.push({ img: cv, x: rnd() * (map.W + 400) - 200, y: rnd() * map.H - (h * map.ch * lifeScale()) / 2, vx: (4 + rnd() * 5) / 30 });
    }
    return out;
  }

  /* --- drawing ------------------------------------------------------------ */

  const cellX = (x) => Math.floor(x / map.cw) * map.cw;
  const cellY = (y) => Math.floor(y / map.ch) * map.ch;

  function still() {
    map.draw(g);
    if (map.look?.theme === 'night') lights(true);
    a.setTransform(1, 0, 0, 1, 0, 0);
    a.clearRect(0, 0, air.width, air.height);
    if (reduced) {
      const here = perches().filter(onScreen);
      const p = here.find((q) => q.id === 'rocky') || here[0];
      if (p) drawPerched(a, p, false);
    }
  }

  function lights(all) {
    const cells = map.cityCells;
    if (!all) for (let k = 0; k < lit.length; k++) if (rnd() < 0.025) lit[k] ^= 1;
    for (let k = 0; k < cells.length; k++) {
      if (!lit[k]) continue;
      const i = cells[k];
      map.glyph(g, '#', C.ASPEN, (i % map.cols) * map.cw, Math.floor(i / map.cols) * map.ch);
    }
  }

  function shimmer(now) {
    const w = map.waterCells;
    if (!w.length) return;
    while (glints.length < SHIMMER) glints.push({ i: w[Math.floor(rnd() * w.length)], until: now + 300 + rnd() * 900, ch: rnd() < 0.5 ? '≈' : '-' });
    g.fillStyle = map.paper;
    const d = map.dpr;
    for (let k = glints.length - 1; k >= 0; k--) {
      const gl = glints[k];
      if (gl.until < now) { glints.splice(k, 1); continue; }
      const x = (gl.i % map.cols) * map.cw, y = Math.floor(gl.i / map.cols) * map.ch;
      g.fillRect(Math.round(x * d), Math.round(y * d), Math.ceil(map.cw * d), Math.ceil(map.ch * d));
      map.glyph(g, gl.ch, C.WATER_LT, x, y);
    }
  }

  function roadAt(r, s) {
    const target = s * r.total;
    let k = 1;
    while (k < r.len.length - 1 && r.len[k] < target) k++;
    const seg = r.len[k] - r.len[k - 1] || 1;
    const u = (target - r.len[k - 1]) / seg;
    return [r.pts[k - 1][0] + (r.pts[k][0] - r.pts[k - 1][0]) * u, r.pts[k - 1][1] + (r.pts[k][1] - r.pts[k - 1][1]) * u];
  }

  function drawCars() {
    const col = map.look?.theme === 'night' ? C.SUN : C.LABEL;
    const sc = lifeScale();
    for (const car of cars) {
      const r = roads[car.road];
      if (!r || !r.total) continue;
      car.s = (car.s + car.v / r.total + 1) % 1;
      const [x, y] = roadAt(r, car.s);
      if (x < -10 || y < -10 || x > map.W + 10 || y > map.H + 10) continue;
      map.glyph(g, '•', col, cellX(x), cellY(y), sc);
    }
  }

  function drawClouds() {
    g.imageSmoothingEnabled = false;
    const d = map.dpr;
    const sc = lifeScale();
    for (const cl of clouds) {
      const w = cl.img.width * map.cw * sc, h = cl.img.height * map.ch * sc;
      cl.x += cl.vx;
      if (cl.x > map.W + 40) cl.x = -w - 40;
      g.drawImage(cl.img, Math.round(cellX(cl.x) * d), Math.round(cellY(cl.y) * d), Math.round(w * d), Math.round(h * d));
    }
  }

  function drawRipples(now) {
    const sc = lifeScale();
    for (let k = ripples.length - 1; k >= 0; k--) {
      const rp = ripples[k];
      if (rp.t == null) rp.t = now;
      const p = (now - rp.t) / 1200;
      if (p >= 1) { ripples.splice(k, 1); continue; }
      ['○', 'o', '.'].forEach((ch, ring) => {
        const rad = (p * 70 - ring * 12);
        if (rad <= 2) return;
        const n = Math.max(8, Math.round(rad / 3));
        for (let s = 0; s < n; s++) {
          const ang = (s / n) * Math.PI * 2;
          map.glyph(g, ch, C.WAKE, cellX(rp.x + Math.cos(ang) * rad), cellY(rp.y + Math.sin(ang) * rad * 0.6), sc);
        }
      });
    }
  }

  // The flight path: a slow figure-of-eight over the map
  function flightAt(now) {
    const W = map.W, H = map.H;
    const u = (((now - t0) % HAWK_PERIOD) / HAWK_PERIOD) * Math.PI * 2;
    let x = W / 2 + W * 0.32 * Math.sin(u);
    let y = H / 2 + H * 0.16 * Math.sin(2 * u + 0.6);
    if (dive) {
      if (dive.from == null) { dive.from = now; dive.until = now + 8000; }
      const k = Math.min(1, (now - dive.from) / 1500) * (now > dive.until - 1500 ? Math.max(0, (dive.until - now) / 1500) : 1);
      const e = smooth(k);
      const cx = dive.x + Math.cos(now / 900) * 46, cy = dive.y + Math.sin(now / 900) * 28;
      x += (cx - x) * e;
      y += (cy - y) * e;
      if (now > dive.until) dive = null;
    }
    return [x, y];
  }

  /* A perch the hawk may use: on screen, clear of the nav. */
  const onScreen = (p) => p.x >= 16 && p.x <= map.W - 16 && p.y >= 40 && p.y <= map.H - 16;

  /* The centre of the hawk sitting on p (its feet just above p.y). */
  const seat = (p) => [p.x, p.y - 1 - (11 * (hawkPx - 1)) / 2];

  function leave(now) {
    Object.assign(perch, { state: 'leave', from: [hawk.x, hawk.y], t: now });
  }

  // Moves the hawk one frame along the perch cycle
  function placeHawk(now) {
    const P = perch;
    const [fx, fy] = flightAt(now);
    if (P.next == null) P.next = now + between(PERCH_EVERY, rnd());
    if (P.startled) {
      P.startled = false;
      if (P.state === 'approach' || P.state === 'perched') leave(now);
    }
    if (P.state === 'fly') {
      hawk.x = fx;
      hawk.y = fy;
      P.shadow = 1;
      if (now >= P.next) {
        P.next = now + between(PERCH_EVERY, rnd());
        const choice = dive ? [] : perches().filter((q) => onScreen(q) && q.id !== P.last);
        if (choice.length) {
          const q = choice[Math.floor(rnd() * choice.length)];
          Object.assign(P, { state: 'approach', id: q.id, from: [fx, fy], t: now });
        }
      }
      if (P.state === 'fly') return;
    }
    // The perch's marker may have moved (a resize) or left the screen.
    const q = P.state === 'leave' ? null : perches().find((p) => p.id === P.id);
    if (P.state !== 'leave' && (!q || !onScreen(q))) leave(now);
    if (P.state === 'approach') {
      const k = Math.min(1, (now - P.t) / PERCH_FLY_MS);
      const e = smooth(k);
      const [tx, ty] = seat(q);
      hawk.x = P.from[0] + (tx - P.from[0]) * e;
      hawk.y = P.from[1] + (ty - P.from[1]) * e;
      P.shadow = 1 - e;
      if (k >= 1) Object.assign(P, { state: 'perched', at: q, until: now + between(PERCH_SIT, rnd()), last: P.id });
    } else if (P.state === 'perched') {
      P.at = q;
      [hawk.x, hawk.y] = seat(q);
      P.shadow = 0;
      if (now >= P.until) leave(now);
    }
    if (P.state === 'leave') {
      const k = Math.min(1, (now - P.t) / PERCH_LEAVE_MS);
      const e = smooth(k);
      hawk.x = P.from[0] + (fx - P.from[0]) * e;
      hawk.y = P.from[1] + (fy - P.from[1]) * e;
      P.shadow = e;
      if (k >= 1) P.state = 'fly';
    }
  }

  // The hawk: an 8-bit silhouette in the ink colour
  function sprite(rows, mirror = false) {
    const cv = document.createElement('canvas');
    cv.width = rows[0].length;
    cv.height = rows.length;
    const c = cv.getContext('2d');
    c.fillStyle = map.colour(C.EDGE) || '#13201a';
    rows.forEach((row, y) => [...row].forEach((p, x) => p === '#' && c.fillRect(mirror ? cv.width - 1 - x : x, y, 1, 1)));
    return cv;
  }

  function makeHawk() {
    hawkSprites = HAWK_FRAMES.map((rows) => sprite(rows));
    perchSprites = PERCH_FRAMES.map((rows) => [sprite(rows), sprite(rows, true)]);
    hawkPx = map.W < 640 ? 3 : 4;
  }

  function hawkBox(dx = 0, dy = 0) {
    const s = hawkSprites[0];
    const w = s.width * hawkPx, h = s.height * hawkPx;
    return [hawk.x + dx - w / 2, hawk.y + dy - h / 2, w, h];
  }

  /* Where the sitting hawk is drawn on perch p: feet just above the label. */
  function perchBox(p) {
    const s = hawkPx - 1, w = 9 * s, h = 11 * s;
    return [p.x - w / 2, p.y - 1 - h, w, h];
  }

  function drawPerched(ctx, p, turned) {
    if (!perchSprites.length) return;
    const [x, y, w, h] = perchBox(p);
    const d = map.dpr;
    // Facing west; mirrored (facing east) on the west half, so it looks inwards.
    const img = perchSprites[turned ? 1 : 0][p.x < map.W / 2 ? 1 : 0];
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(x * d), Math.round(y * d), Math.round(w * d), Math.round(h * d));
  }

  function drawHawk(ctx, dx, dy) {
    if (!hawkSprites.length) return;
    // Flaps when taking off; otherwise a couple of beats every few seconds.
    const flap = perch.state === 'leave' ? Math.floor(frame / 3) % 2 === 1 : frame % 90 < 24 && Math.floor(frame / 6) % 2 === 1;
    const [x, y, w, h] = hawkBox(dx, dy);
    const d = map.dpr;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hawkSprites[flap ? 1 : 0], Math.round(x * d), Math.round(y * d), Math.round(w * d), Math.round(h * d));
  }

  function drawAir() {
    a.imageSmoothingEnabled = false; // scaled glyphs stay pixel-crisp
    a.setTransform(1, 0, 0, 1, 0, 0);
    for (const [x, y, w, h] of dirty) a.clearRect(x, y, w, h);
    dirty = [];
    const d = map.dpr;
    const mark = (x, y, w, h) => dirty.push([Math.floor(x * d) - 2, Math.floor(y * d) - 2, Math.ceil(w * d) + 4, Math.ceil(h * d) + 4]);
    const night = map.look?.theme === 'night';
    const snow = map.look?.season === 'winter';
    const sc = lifeScale();
    for (const f of flakes) {
      f.x += f.vx;
      f.y += f.vy;
      if (f.y > map.H) { f.y = -map.ch; f.x = rnd() * map.W; }
      if (f.x > map.W) f.x = -map.cw;
      const x = cellX(f.x), y = cellY(f.y);
      map.glyph(a, f.ch, snow ? (night ? C.SNOW : C.SNOW_SH) : C.ASPEN, x, y, 1.5 * sc);
      mark(x, y, map.cw * 1.5 * sc, map.ch * 1.5 * sc);
    }
    if (perch.state === 'perched' && perch.at) {
      drawPerched(a, perch.at, Math.floor(frame / 45) % 3 === 2);
      if (perchSprites.length) mark(...perchBox(perch.at));
    } else {
      drawHawk(a, 0, 0);
      if (hawkSprites.length) mark(...hawkBox());
    }
  }

  /* --- the loop ----------------------------------------------------------- */

  function loop(now) {
    raf = 0;
    if (!running || !active) return;
    raf = requestAnimationFrame(loop);
    if (now - last < FRAME_MS) return;
    last = now;
    if (t0 == null) t0 = now;
    frame++;
    map.draw(g);
    shimmer(now);
    drawCars();
    if (map.look?.theme === 'night') lights(false);
    drawClouds();
    placeHawk(now);
    if (perch.shadow > 0) {
      g.globalAlpha = 0.22;
      drawHawk(g, SHADOW[0] * perch.shadow, SHADOW[1] * perch.shadow);
      g.globalAlpha = 1;
    }
    drawRipples(now);
    drawAir();
  }

  function schedule() {
    if (!reduced && running && active && !raf) raf = requestAnimationFrame(loop);
  }

  return {
    start() {
      running = true;
      relook();
      if (reduced) still();
      else schedule();
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    setActive(on) {
      active = Boolean(on);
      if (active) schedule();
    },
    dive(x, y) {
      if (reduced) return;
      // timed from the next frame, on the loop's own clock
      dive = { x, y, from: null, until: 0 };
      if (perch.state === 'approach' || perch.state === 'perched') perch.startled = true;
    },
    /* A hover or focus on a marker: the hawk leaves that perch. */
    startle(id) {
      if (id && id === perch.id && (perch.state === 'approach' || perch.state === 'perched')) perch.startled = true;
    },
    ripple(x, y) {
      if (reduced) return;
      ripples.push({ x, y, t: null });
    },
    relook,
  };
}
