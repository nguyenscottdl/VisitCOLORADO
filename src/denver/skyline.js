/* Denver's skyline as coloured ASCII pixel art, in the style of the hike
   backgrounds: a tight grid of tinted blocks with a glyph on each
   (src/denver/mosaic.js). The towers are big: the tallest stand most of the
   screen high, so every floor, mullion and lit window shows.

   Four layers slide past at their own speed, like the view from a train
   window: the Front Range far behind, distant towers and cranes, downtown
   (Republic Plaza, the Wells Fargo Center's arched crown, the D&F Tower's clock,
   the Capitol's gold dome, stepped Art Deco tops) and a near street of brick
   blocks, shopfronts, trees, lamps, Union Station's sign, the big blue bear at
   the convention centre and moving cars. By night the windows light up and
   now and then one goes dark.

   Colours: Denver blue and gold, with the season in the trees, the snow and the
   sky. Each layer is painted once into a seamless offscreen strip; a frame is
   a few drawImage calls plus the cars.

   With `close`, scrolling past the hero zooms in on the towers until a close-up
   of building faces (facade.js) takes over; further down the page the view
   slides down those faces from the rooftops to the street. */

import { Cells, K, paint, paintCell, cellSize, mix, scale, hex, hash, mulberry32, sign, signWidth, css, lum, lumsOf } from './mosaic.js';
import { genFacade, toggleUnit, makeTraffic } from './facade.js';
import { cityLevel } from './traffic.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const yieldTask = () => new Promise((r) => setTimeout(r, 0));

/* the zoom: how far each layer grows (the nearer, the faster), and where to */
const ZOOM = 4.2;
const DEPTH = [0.12, 0.38, 1, 1.75];
const ZOOM_END = 0.85; // of a screen's height of scrolling

/* ---------- colours ---------- */

function colours(night, season) {
  const snowy = season === 'winter';
  if (night) {
    return {
      night,
      season,
      snowy,
      sky: ['#040d22', '#0a1b3a', '#152857', '#2a2c5c'],
      star: '#f5eedd',
      starGold: '#e2c06a',
      moon: '#f3ead2',
      moonDk: '#c8bfa2',
      range: '#122849',
      rangeHi: '#1d3a66',
      rangeSnow: season === 'summer' ? '#3e5784' : '#7d90b4',
      foot: '#0f2340',
      haze: '#16264d',
      face: {
        glass: ['#0f2749', '#13305a', '#0d2343'],
        cobalt: '#173a74',
        teal: '#0f3640',
        granite: '#2b2f4a',
        bronze: '#2c2834',
        stone: '#283048',
        brick: '#3a2830',
        cream: '#34364a',
        terra: '#3b2c32',
        station: '#5a5262',
        capitol: '#a8a294',
      },
      mull: '#22406e',
      side: 0.7,
      cap: 1.4,
      lit: ['#f2c45a', '#f2c45a', '#f0b04a', '#e89a3c', '#f5eedd', '#8fc0ff'],
      dark: '#081530',
      gold: '#f0c45a',
      dome: '#e8b444',
      red: '#ff4c3c',
      neon: '#ff5a46',
      neon2: '#7fd0ff',
      lamp: '#ffb85c',
      road: '#0a1428',
      lane: '#c9a44a',
      walk: '#172846',
      curb: '#294470',
      tree: { winter: '#2a3448', spring: '#1f4a3c', summer: '#163d31', autumn: '#5a3624' }[season],
      treeAlt: { winter: '#343e52', spring: '#a8587a', summer: '#1f4a3a', autumn: '#7a3a1e' }[season],
      trunk: '#2a2230',
      snow: '#dce4f2',
      bear: '#3d80e6',
      iron: '#0c1426',
      crane: '#8a7334',
      car: ['#7a2424', '#1d3f7a', '#bdb6a4', '#141a26', '#9c7c2a', '#56606e'],
    };
  }
  const sky = {
    winter: ['#7aa6dc', '#a5c6ea', '#d4e3f1', '#f3f0e6'],
    spring: ['#5f9be0', '#93c0ec', '#cfe3f3', '#f1f2e6'],
    summer: ['#4a8ad8', '#86b8ea', '#c7dff3', '#eef0e8'],
    autumn: ['#6a9bd6', '#9cc0e6', '#d7e2ec', '#f4e7cf'],
  }[season];
  return {
    night,
    season,
    snowy,
    sky,
    sun: '#ffd04f',
    sunCore: '#fff2b8',
    cloud: '#fdfaf2',
    cloudDk: '#d5deea',
    range: '#7f93bb',
    rangeHi: '#a2b3d3',
    rangeSnow: '#f8fafc',
    foot: { winter: '#9aa6ba', spring: '#7f9e74', summer: '#6c8f66', autumn: '#a8875a' }[season],
    haze: '#c5d3e7',
    face: {
      glass: ['#4f80c0', '#3f6fb0', '#5d8fcc'],
      cobalt: '#2f5fa8',
      teal: '#3f8a96',
      granite: '#c4a395',
      bronze: '#6b5848',
      stone: '#cdbfa3',
      brick: '#a5513b',
      cream: '#dfcfae',
      terra: '#c48a60',
      station: '#d9c6a2',
      capitol: '#e0d9c8',
    },
    mull: '#2d4f80',
    side: 0.8,
    cap: 1.12,
    lit: ['#bcd8f2', '#a6c8ec', '#d6e8f6', '#9bbfe6'], // by day the windows hold the sky
    dark: '#34537f',
    gold: '#d9a52a',
    dome: '#e0ac2e',
    red: '#c8402e',
    neon: '#c8402e',
    neon2: '#1d6fb5',
    lamp: '#e9c46a',
    road: '#4b5360',
    lane: '#e3b93a',
    walk: '#d4cbb8',
    curb: '#a39c90',
    tree: { winter: '#7d6a5a', spring: '#7fbf6a', summer: '#3f8f4a', autumn: '#d9822b' }[season],
    treeAlt: { winter: '#9a8878', spring: '#f2a7c3', summer: '#5aa85a', autumn: '#b5482a' }[season],
    trunk: '#6a4e3a',
    snow: '#ffffff',
    bear: '#2f6db5',
    iron: '#2a2f38',
    crane: '#e0a92a',
    car: ['#c8553d', '#2f6db5', '#ece8de', '#1d2330', '#d4af4a', '#9aa5b2'],
  };
}

/* ---------- building parts (rows counted from the ground, y = 0) ---------- */

function register(units, key, i, lit, dark, on) {
  if (!units) return;
  let u = units.get(key);
  if (!u) units.set(key, (u = { cells: [], lit, dark, on }));
  u.cells.push(i);
}

/**
 * A block with a facade: glass curtain wall, punched windows or ribbon
 * windows; a shaded side, outlines and a roof line.
 */
function building(g, P, o) {
  const { x, w, h } = o;
  const base = o.base || 0;
  const face = typeof o.face === 'number' ? o.face : hex(o.face);
  const night = P.night;
  const sideW = o.noSide ? 0 : Math.max(1, Math.round(w * 0.12));
  const bay = o.bay || 3;
  const floor = o.floor || 3;
  const style = o.style || 'punched';
  const seed = o.seed ?? x;
  const litP = o.lit ?? 0.42;
  const edge = scale(face, night ? 1.5 : 0.6);
  const side = scale(face, P.side);
  const cap = scale(face, P.cap);
  const mull = hex(P.mull);
  const dark = hex(P.dark);
  for (let y = 0; y < h; y++) {
    const Y = base + y;
    const fy = Math.floor(y / floor);
    const r = y % floor;
    const floorLit = hash(fy, seed, 11) < 0.14;
    const floorDark = hash(fy, seed, 12) < 0.2;
    for (let c = 0; c < w; c++) {
      const X = x + c;
      if (c === 0 || c === w - 1) {
        g.up(X, Y, edge, K.EDGE, '|');
        continue;
      }
      if (y === h - 1) {
        g.up(X, Y, cap, K.EDGE, '_');
        continue;
      }
      const onSide = c < sideW;
      const fc = onSide ? c : c - sideW;
      const tone = onSide ? side : face;
      const k = fc % bay;
      let win;
      if (style === 'glass') win = k !== 0 && r !== 0;
      else if (style === 'ribbon') win = r !== 0;
      else win = k >= 1 && k <= Math.max(1, bay - 2) && r !== 0;
      if (y < 1) win = false;
      if (!win) {
        if (style === 'glass' || (style === 'ribbon' && k === 0 && r !== 0)) {
          g.up(X, Y, onSide ? scale(mull, P.side) : mull, K.EDGE, r === 0 ? '-' : '|');
        } else g.up(X, Y, tone, K.GEN);
        continue;
      }
      const ux = Math.floor(fc / bay) + (onSide ? 500 : 0);
      const hU = hash(ux + seed * 3, fy, 5);
      if (night) {
        const on = !floorDark && (floorLit ? hU < 0.86 : hU < litP * (onSide ? 0.55 : 1));
        const lc = hex(P.lit[(hash(ux, fy, seed) * P.lit.length) | 0]);
        const dk = mix(dark, tone, 0.3);
        const i = g.up(X, Y, on ? (onSide ? scale(lc, 0.78) : lc) : dk, on ? K.LIT : K.DARK);
        if (i >= 0 && hash(ux, fy, seed + 9) < 0.3) register(o.units, `${seed}:${ux}:${fy}`, i, onSide ? scale(lc, 0.78) : lc, dk, on);
      } else {
        const sky = hex(P.lit[(hU * P.lit.length) | 0]);
        let col;
        if (style === 'glass') col = mix(tone, sky, 0.28 + 0.4 * (y / h));
        else col = hU < 0.2 ? mix(dark, tone, 0.2) : mix(dark, sky, 0.5 + 0.3 * (y / h));
        // a diagonal glare across the glass
        if (style !== 'punched' && (fc + y * 0.55 + seed) % 52 < 5) col = mix(col, 0xffffff, 0.38);
        if (onSide) col = scale(col, 0.86);
        g.up(X, Y, col, hU < 0.2 && style !== 'glass' ? K.DARK : K.GLASS);
      }
    }
  }
  if (P.snowy && !o.noSnow) for (let c = 1; c < w - 1; c++) if (hash(x + c, base + h, 7) < 0.85) g.up(x + c, base + h, P.snow, K.SNOW);
}

function antenna(g, P, x, y0, len) {
  for (let y = 0; y < len; y++) g.up(x, y0 + y, P.night ? '#3a5280' : P.iron, K.EDGE, y % 3 === 2 ? '+' : '|');
  g.up(x, y0 + len, P.night ? P.red : P.iron, P.night ? K.LIT : K.EDGE, '*');
}

function roofBox(g, P, x, y0, w, h, face) {
  const f = scale(hex(face), P.night ? 0.9 : 0.85);
  for (let y = 0; y < h; y++) for (let c = 0; c < w; c++) g.up(x + c, y0 + y, f, K.GEN, c === 0 || c === w - 1 ? '|' : y === h - 1 ? '_' : 0);
}

/** An Art Deco top: setbacks in steps, gold trim on each, a spire. */
function decoTop(g, P, o, steps, A) {
  const face = typeof o.face === 'number' ? o.face : hex(o.face);
  let { x, w } = o;
  let y = (o.base || 0) + o.h;
  const th = Math.max(3, Math.round(o.h * 0.05));
  for (let s = 0; s < steps; s++) {
    const ins = Math.max(2, Math.round(w * 0.14));
    x += ins;
    w -= ins * 2;
    if (w < 4) break;
    building(g, P, { ...o, x, w, h: th + 1, base: y, face, noSnow: s < steps - 1, seed: (o.seed || 0) + s * 17 });
    for (let c = 0; c < w; c++) g.up(x + c, y, P.gold, P.night ? K.LIT : K.FLAT, c % 2 ? '=' : 0);
    y += th;
  }
  antenna(g, P, x + Math.floor(w / 2), y + 1, Math.max(4, Math.round(10 * A * 2)));
}

/** A rounded crown like the Wells Fargo Center's, lit along its edge at night. */
function archTop(g, P, o, A) {
  const face = typeof o.face === 'number' ? o.face : hex(o.face);
  const cx = o.x + (o.w - 1) / 2;
  const half = (o.w - 1) / 2;
  const aH = Math.max(4, Math.round(half * A * 1.15));
  const y0 = (o.base || 0) + o.h;
  for (let y = 0; y < aH; y++) {
    const t = (y + 0.5) / aH;
    const hw = half * Math.sqrt(Math.max(0, 1 - t * t));
    const hwUp = half * Math.sqrt(Math.max(0, 1 - Math.min(1, (y + 1.5) / aH) ** 2));
    for (let c = Math.ceil(cx - hw); c <= Math.floor(cx + hw); c++) {
      const rim = c - (cx - hw) < 1.2 || cx + hw - c < 1.2 || Math.abs(c - cx) > hwUp - 0.5;
      if (rim) g.up(c, y0 + y, P.night ? P.gold : scale(face, 0.55), P.night ? K.LIT : K.EDGE, Math.abs(c - cx) < 1 ? '_' : c < cx ? '/' : '\\');
      else if (y % 3 === 0) g.up(c, y0 + y, hex(P.mull), K.EDGE, '-');
      else {
        const lit = P.night && hash(c, y, 41) < 0.35;
        g.up(c, y0 + y, lit ? hex(P.lit[0]) : mix(face, hex(P.lit[1]), P.night ? 0.1 : 0.35), lit ? K.LIT : K.GLASS);
      }
    }
  }
}

function pyramidTop(g, P, o, A) {
  const cx = o.x + (o.w - 1) / 2;
  const pH = Math.max(4, Math.round((o.w / 2) * A * 2.6));
  const y0 = (o.base || 0) + o.h;
  const roof = P.night ? '#5a6a8a' : '#6f8a96'; // weathered copper
  for (let y = 0; y < pH; y++) {
    const hw = (o.w / 2) * (1 - y / pH);
    for (let c = Math.ceil(cx - hw); c <= Math.floor(cx + hw); c++) {
      const edge = c - (cx - hw) < 1 || cx + hw - c < 1;
      g.up(c, y0 + y, edge ? scale(hex(roof), 0.7) : roof, edge ? K.EDGE : K.GEN, edge ? (c < cx ? '/' : '\\') : 0);
    }
  }
  antenna(g, P, Math.round(cx), y0 + pH, 3);
}

/** A clock face, lit from inside at night. */
function clock(g, P, cx, cy, rc, A) {
  const rr = Math.max(1, Math.round(rc * A));
  for (let y = -rr; y <= rr; y++) {
    for (let c = -rc; c <= rc; c++) {
      const d = Math.hypot(c / rc, y / rr);
      if (d > 1.05) continue;
      const rim = d > 0.72;
      const face = P.night ? '#f5eedd' : '#fbf6ea';
      g.up(cx + c, cy + y, rim ? P.gold : face, rim ? K.EDGE : P.night ? K.LIT : K.FLAT, rim ? 'o' : c === 0 && y >= 0 ? '|' : y === 0 && c > 0 ? '-' : 0);
    }
  }
}

/* ---------- landmarks ---------- */

function republicPlaza(g, P, x, R, S, A, units) {
  const w = Math.round(44 * S);
  const h = Math.round(R * 0.8);
  building(g, P, { x, w, h, face: P.face.granite, style: 'punched', bay: 3, floor: 3, lit: 0.5, seed: 101, units });
  roofBox(g, P, x + Math.round(w * 0.2), h + 1, Math.round(w * 0.25), 3, P.face.granite);
  roofBox(g, P, x + Math.round(w * 0.55), h + 1, Math.round(w * 0.2), 2, P.face.granite);
  return w;
}

function wellsFargo(g, P, x, R, S, A, units) {
  const w = Math.round(50 * S);
  const body = Math.round(R * 0.66);
  const o = { x, w, h: body, face: P.face.bronze, style: 'ribbon', bay: 4, floor: 3, lit: 0.46, seed: 202, units, noSnow: true };
  building(g, P, o);
  archTop(g, P, o, A);
  return w;
}

function dAndF(g, P, x, R, S, A, units) {
  const w = Math.max(9, Math.round(11 * S)) | 1;
  const h = Math.round(R * 0.42);
  const o = { x, w, h, face: P.face.terra, style: 'punched', bay: 3, floor: 4, lit: 0.4, seed: 303, units, noSnow: true };
  building(g, P, o);
  clock(g, P, x + (w - 1) / 2, h - Math.max(3, Math.round(R * 0.03)), Math.max(2, Math.round(w * 0.3)), A);
  pyramidTop(g, P, o, A);
  return w;
}

function capitol(g, P, x, R, S, A, units) {
  const w = Math.round(68 * S) | 0;
  const bodyH = Math.round(R * 0.17);
  const stone = P.face.capitol;
  building(g, P, { x, w, h: bodyH, face: stone, style: 'punched', bay: 3, floor: 3, lit: 0.55, seed: 404, units, noSide: true, noSnow: true });
  const cx = x + Math.floor(w / 2);
  // portico: columns, then a pediment
  const pw = Math.round(w * 0.32) | 1;
  const pyH = bodyH - 1;
  for (let y = 1; y < pyH; y++) {
    for (let c = -Math.floor(pw / 2); c <= Math.floor(pw / 2); c++) {
      const col = (c + 100) % 3 === 0;
      g.up(cx + c, y, col ? scale(hex(stone), P.night ? 1.15 : 1.04) : scale(hex(stone), 0.62), col ? K.EDGE : K.GEN, col ? '|' : 0);
    }
  }
  const ped = Math.max(3, Math.round((pw / 2) * A * 0.9));
  // drum with columns: it stands behind the pediment, which is drawn last
  const dw = Math.round(w * 0.36) | 1;
  const d0 = bodyH;
  const dH = Math.round(R * 0.07) + ped;
  for (let y = 0; y < dH; y++) {
    for (let c = -Math.floor(dw / 2); c <= Math.floor(dw / 2); c++) {
      const col = (c + 100) % 3 === 0;
      const edge = Math.abs(c) === Math.floor(dw / 2);
      g.up(cx + c, d0 + y, col || edge ? stone : scale(hex(stone), 0.66), col || edge ? K.EDGE : K.GEN, col || edge ? '|' : 0);
    }
  }
  // the gold dome
  const rc = Math.floor(dw / 2) - 1;
  const dh = Math.max(5, Math.round(rc * A * 1.35));
  const y1 = d0 + dH;
  for (let y = 0; y < dh; y++) {
    const t = (y + 0.5) / dh;
    const hw = rc * Math.sqrt(Math.max(0, 1 - t * t));
    for (let c = Math.ceil(-hw); c <= Math.floor(hw); c++) {
      const rib = c % 3 === 0;
      const shine = c < -hw * 0.3 && c > -hw * 0.7;
      const gold = shine ? mix(hex(P.dome), 0xfff2c0, 0.45) : rib ? scale(hex(P.dome), 0.78) : P.dome;
      g.up(cx + c, y1 + y, gold, P.night ? K.LIT : K.FLAT, rib ? '|' : shine ? '%' : 0);
    }
  }
  // lantern and spire
  for (let y = 0; y < 3; y++) for (let c = -1; c <= 1; c++) g.up(cx + c, y1 + dh + y, c === 0 ? P.dome : stone, c === 0 ? K.FLAT : K.EDGE, c === 0 ? 0 : '|');
  antenna(g, P, cx, y1 + dh + 3, 2);
  // the pediment over the portico, in front of the drum
  for (let y = 0; y < ped; y++) {
    const hw = Math.floor((pw / 2) * (1 - y / ped));
    for (let c = -hw; c <= hw; c++) {
      const rim = Math.abs(c) >= hw - 0.5 || y === 0;
      g.up(cx + c, bodyH + y, rim ? scale(hex(stone), 0.7) : stone, rim ? K.EDGE : K.GEN, rim ? (y === 0 ? '_' : c < 0 ? '/' : '\\') : 0);
    }
  }
  return w;
}

/** Union Station: the hall with its three arched windows and the neon sign. */
function unionStation(g, P, x, base, R, S, A, units) {
  const hallW = 55;
  const wingW = Math.round(15 * Math.max(0.7, S));
  const w = hallW + wingW * 2;
  const hallH = Math.round(R * 0.17);
  const wingH = Math.round(R * 0.12);
  const stone = P.face.station;
  building(g, P, { x, w: wingW + 1, h: wingH, base, face: stone, style: 'punched', bay: 3, floor: 4, lit: 0.6, seed: 505, units, noSnow: !P.snowy });
  building(g, P, { x: x + wingW + hallW - 1, w: wingW + 1, h: wingH, base, face: stone, style: 'punched', bay: 3, floor: 4, lit: 0.6, seed: 506, units, noSide: true });
  const hx = x + wingW;
  building(g, P, { x: hx, w: hallW, h: hallH, base, face: stone, style: 'punched', bay: 4, floor: 5, lit: 0.3, seed: 507, units, noSide: true });
  // three tall arched windows
  const aw = 11;
  const ah = Math.round(hallH * 0.62);
  for (let k = 0; k < 3; k++) {
    const ax = hx + 5 + k * 16;
    const ar = Math.max(2, Math.round((aw / 2) * A));
    for (let y = 1; y < ah; y++) {
      for (let c = 0; c < aw; c++) {
        const top = y > ah - ar;
        if (top) {
          const t = (y - (ah - ar)) / ar;
          if (Math.abs(c - (aw - 1) / 2) > (aw / 2) * Math.sqrt(Math.max(0, 1 - t * t))) continue;
        }
        const mullion = c % 4 === 0 || y % 4 === 0;
        const glass = P.night ? (hash(c, y, k) < 0.8 ? P.lit[0] : P.lit[2]) : mix(hex(P.dark), hex(P.lit[1]), 0.45 + 0.3 * (y / ah));
        g.up(ax + c, base + y, mullion ? scale(hex(stone), 0.6) : glass, mullion ? K.EDGE : P.night ? K.LIT : K.GLASS, mullion ? (y % 4 === 0 ? '-' : '|') : 0);
      }
    }
  }
  clock(g, P, hx + Math.floor(hallW / 2), base + hallH - 3, 2, A);
  // the roof sign: UNION STATION, and TRAVEL BY TRAIN under it
  const sw = signWidth('UNION STATION');
  const sx = hx + Math.floor((hallW - sw) / 2);
  const sy = g.rows - 1 - (base + hallH + 10); // top row of the big letters
  for (let c = 0; c < sw; c += 9) for (let y = 0; y < 4; y++) g.up(sx + c + 2, base + hallH + y, P.iron, K.EDGE, '|');
  sign(g, sx, sy, 'UNION STATION', P.neon, P.night ? K.LIT : K.EDGE);
  const small = 'TRAVEL  BY  TRAIN';
  const tx = hx + Math.floor((hallW - small.length) / 2);
  for (let k = 0; k < small.length; k++) if (small[k] !== ' ') g.set(tx + k, sy + 6, P.night ? '#f5eedd' : P.red, P.night ? K.LIT : K.EDGE, small[k]);
  if (P.night) g.glow(sx + sw / 2, sy + 3, sw * 0.62, 7, P.neon, 0.4);
  return w;
}

/* the big blue bear at the convention centre, nose to the glass (square pixels) */
const BEAR = [
  '...##.......',
  '..####......',
  '..#####.....',
  '..##o###....',
  '..########..',
  '..#######...',
  '...#####....',
  '..#######...',
  '.##########.',
  '.###########',
  '.#########..',
  '.########...',
  '.########...',
  '.########...',
  '..#######...',
  '..#######...',
  '..###.###...',
  '..###.###...',
  '..###.###...',
  '.####.####..',
];

function bearAndHall(g, P, x, base, R, S, A, units) {
  const h = Math.round(R * 0.25);
  const ph = h / BEAR.length; // rows per bitmap pixel
  const pw = ph / A; // columns per bitmap pixel: square pixels on tall cells
  const bw = Math.round(BEAR[0].length * pw);
  const wallX = x + Math.round(bw * 0.78);
  const wallW = Math.round(62 * Math.max(0.75, S));
  building(g, P, { x: wallX, w: wallW, h, base, face: P.face.glass[2], style: 'glass', bay: 5, floor: 4, lit: 0.55, seed: 606, units });
  for (let y = 0; y < h; y++) {
    const iy = Math.floor((h - 1 - y) / ph);
    for (let c = 0; c < bw; c++) {
      const ix = Math.floor(c / pw);
      const px = BEAR[iy]?.[ix];
      if (px !== '#' && px !== 'o') continue;
      const shade = ix < 4 ? 0.82 : ix > 8 ? 1.12 : 1;
      g.up(x + c, base + y, px === 'o' ? P.iron : scale(hex(P.bear), shade), K.GEN, px === 'o' ? 'o' : 0);
    }
  }
  return wallX + wallW - x;
}

/* ---------- street furniture ---------- */

function tree(g, P, x, base, s, seed) {
  const rx = Math.round(4 + 2 * s);
  const ry = Math.round(3 + 1.5 * s);
  for (let y = 0; y < 3; y++) g.up(x, base + y, P.trunk, K.EDGE, '|');
  const cy = base + 3 + ry;
  if (P.season === 'winter') {
    // bare branches, snow along them
    for (let y = 0; y <= ry * 1.6; y++) {
      for (let c = -rx; c <= rx; c++) {
        const d = Math.hypot(c / rx, (y - ry * 0.8) / (ry * 0.9));
        if (d > 1) continue;
        const branch = Math.abs(c) < 0.6 || (hash(x + c, y, seed) < 0.22 && Math.abs(c * 0.7 - (y - 1) * (c < 0 ? -1 : 1) * 0.6) < 1.4);
        if (!branch) continue;
        const snow = hash(c, y, seed + 2) < 0.3;
        g.up(x + c, base + 3 + y, snow ? P.snow : P.trunk, snow ? K.SNOW : K.EDGE, snow ? 0 : c < 0 ? '\\' : c > 0 ? '/' : '|');
      }
    }
    return;
  }
  for (let y = -ry; y <= ry; y++) {
    for (let c = -rx; c <= rx; c++) {
      const d = Math.hypot(c / rx, y / ry);
      if (d > 1 - hash(x + c, y, seed) * 0.18) continue;
      const h = hash(x + c, y, seed + 1);
      let col = h < (P.season === 'spring' ? 0.3 : 0.22) ? P.treeAlt : P.tree;
      col = scale(hex(col), y > 0 ? 1.08 : 0.86); // light from above
      g.up(x + c, cy + y, col, K.TREE);
    }
  }
}

function lamp(g, P, x, base, hRows) {
  for (let y = 0; y < hRows; y++) g.up(x, base + y, P.iron, K.EDGE, '|');
  g.up(x - 1, base + hRows, P.iron, K.EDGE, '_');
  g.up(x, base + hRows, P.iron, K.EDGE, '=');
  g.up(x + 1, base + hRows, P.iron, K.EDGE, '_');
  g.up(x, base + hRows - 1, P.lamp, P.night ? K.LIT : K.FLAT, '*');
  if (P.night) g.glow(x, g.rows - 1 - (base + hRows - 2), 9, 5, P.lamp, 0.55);
}

/* ---------- the layers ---------- */

/** The Front Range far behind: snow, ridges and foothills. Seamless. */
function genRange(cols, rows, R, rnd, P, A) {
  const g = new Cells(cols, rows, true);
  const waves = [1, 2, 3, 5, 8, 13, 21].map((f, k) => ({ f, a: 1 / (1 + k * 0.9), p: rnd() * Math.PI * 2 }));
  const sumA = waves.reduce((s, w) => s + w.a, 0);
  const ridge = (c) => {
    let v = 0;
    for (const w of waves) v += w.a * (0.5 + 0.5 * Math.sin((2 * Math.PI * w.f * c) / cols + w.p));
    return v / sumA;
  };
  const tops = new Float32Array(cols);
  for (let c = 0; c < cols; c++) tops[c] = rows * (0.38 + 0.58 * Math.pow(ridge(c), 1.4));
  const snowCut = { winter: 0.5, spring: 0.62, autumn: 0.72, summer: 0.86 }[P.season];
  for (let c = 0; c < cols; c++) {
    const top = Math.round(tops[c]);
    const slope = tops[(c + 1) % cols] - tops[(c - 1 + cols) % cols];
    for (let y = 0; y < top; y++) {
      const t = y / rows;
      const lit = slope < 0; // facing the light
      let col = mix(hex(P.range), hex(P.rangeHi), clamp(t * 1.2, 0, 1));
      if (lit) col = scale(col, P.night ? 1.12 : 1.06);
      let kind = K.GEN;
      let gl = 0;
      const snowLine = rows * snowCut + (hash(c, 3, 9) - 0.5) * rows * 0.1;
      if (y > snowLine && hash(c, y, 2) < 0.9) {
        // distant snow: hazy, and only some of it glints
        col = mix(hex(P.rangeSnow), hex(P.haze), lit ? 0.2 : 0.45);
        kind = hash(c, y, 4) < 0.35 ? K.SNOW : K.FLAT;
      } else if (y < rows * 0.22) {
        col = mix(hex(P.foot), col, y / (rows * 0.22));
        if (hash(c, y, 5) < 0.3) kind = K.TREE;
      }
      if (y === top - 1) {
        kind = K.EDGE;
        gl = Math.abs(slope) < 0.5 ? '^' : slope > 0 ? '/' : '\\';
        col = scale(col, P.night ? 1.25 : 0.82);
      }
      g.up(c, y, col, kind, gl);
    }
  }
  return g;
}

/** Distant towers, hazy, and a couple of construction cranes. */
function genFar(cols, rows, R, rnd, P, A, units) {
  const g = new Cells(cols, rows, true);
  const mats = ['glass', 'stone', 'cobalt', 'granite', 'cream'];
  let x = 0;
  while (x < cols - 6) {
    const w = Math.round(8 + rnd() * 18);
    const h = Math.round(R * (0.18 + rnd() * 0.36));
    const m = mats[(rnd() * mats.length) | 0];
    const base = m === 'glass' ? P.face.glass[(rnd() * 3) | 0] : P.face[m];
    const face = mix(hex(base), hex(P.haze), P.night ? 0.28 : 0.5);
    building(g, P, { x, w, h: Math.min(h, rows - 4), face, style: rnd() < 0.5 ? 'ribbon' : 'punched', bay: 3, floor: 3, lit: 0.22, seed: x + 7, units, noSnow: rnd() < 0.3 });
    x += w + (rnd() < 0.4 ? Math.round(rnd() * 5) : 0);
  }
  for (const at of [0.27, 0.71]) crane(g, P, Math.round(cols * at), Math.min(rows - 3, Math.round(R * 0.55)), A);
  return g;
}

function crane(g, P, x, h, A) {
  const col = P.night ? mix(hex(P.crane), hex(P.haze), 0.2) : hex(P.crane);
  for (let y = 0; y < h; y++) {
    g.up(x, y, col, K.EDGE, y % 2 ? '/' : '\\');
    g.up(x + 1, y, col, K.EDGE, y % 2 ? '\\' : '/');
  }
  for (let c = -12; c <= 30; c++) g.up(x + c, h, col, K.EDGE, c % 2 ? '=' : 'v');
  for (let c = -12; c <= -8; c++) g.up(x + c, h - 1, scale(col, 0.7), K.GEN, '#');
  g.up(x, h + 1, col, K.EDGE, '^');
  g.up(x + 1, h + 1, P.night ? P.red : col, P.night ? K.LIT : K.EDGE, '*');
  const hook = 22;
  for (let y = h - 1; y > h - 9; y--) g.up(x + hook, y, col, K.EDGE, '|');
  g.up(x + hook, h - 9, col, K.EDGE, 'J');
}

/** Downtown: big towers and the landmarks. */
function genMid(cols, rows, R, rnd, P, A, units, S) {
  const g = new Cells(cols, rows, true);
  const mats = ['glass', 'glass', 'cobalt', 'teal', 'stone', 'granite', 'cream'];
  const landmarks = [
    { at: 0.06, fn: republicPlaza, w: Math.round(44 * S) },
    { at: 0.27, fn: wellsFargo, w: Math.round(50 * S) },
    { at: 0.5, fn: dAndF, w: Math.round(11 * S) },
    { at: 0.66, fn: capitol, w: Math.round(68 * S) },
  ];
  const taken = landmarks.map((l) => [Math.round(cols * l.at), Math.round(cols * l.at) + l.w]);
  // ordinary towers in the gaps, tall ones behind, shorter in front
  const towers = [];
  let x = 0;
  while (x < cols - 10) {
    const w = Math.round((20 + rnd() * 34) * S);
    const h = Math.round(R * (0.28 + rnd() * 0.42));
    towers.push({ x, w, h });
    x += Math.round(w * (0.55 + rnd() * 0.5));
  }
  towers.sort((a, b) => b.h - a.h);
  for (const t of towers) {
    if (taken.some(([a, b]) => t.x < b - 2 && t.x + t.w > a + 2)) continue;
    const m = mats[(rnd() * mats.length) | 0];
    const face = m === 'glass' ? P.face.glass[(rnd() * 3) | 0] : P.face[m];
    const style = m === 'glass' || m === 'cobalt' || m === 'teal' ? 'glass' : rnd() < 0.5 ? 'ribbon' : 'punched';
    const o = { x: t.x, w: t.w, h: Math.min(t.h, rows - 12), face, style, bay: style === 'glass' ? 4 : 3, floor: 3, lit: 0.36 + rnd() * 0.2, seed: t.x * 13 + 5, units };
    const top = rnd();
    if (top < 0.22) {
      o.h = Math.round(o.h * 0.86);
      building(g, P, o);
      decoTop(g, P, o, 3, A);
    } else {
      building(g, P, o);
      if (top < 0.55) antenna(g, P, t.x + Math.round(t.w * (0.3 + rnd() * 0.4)), o.h + 1, Math.round(4 + rnd() * 10));
      else if (top < 0.8) roofBox(g, P, t.x + Math.round(t.w * 0.25), o.h + 1, Math.round(t.w * 0.4), 3, face);
    }
  }
  for (const l of landmarks) l.fn(g, P, Math.round(cols * l.at), R, S, A, units);
  return g;
}

/** The near street: brick blocks and shopfronts, Union Station, the bear, trees, lamps. */
function genNear(cols, rows, R, rnd, P, A, units, S, street) {
  const g = new Cells(cols, rows, true);
  // the street: near walk, two lanes either side of the centre line, curb, far walk
  for (let c = 0; c < cols; c++) {
    g.up(c, 0, P.walk, K.GEN, c % 6 === 0 ? '|' : 0);
    for (const y of [1, 2, 4, 5]) g.up(c, y, P.road, K.GEN);
    g.up(c, 3, c % 10 < 5 ? P.lane : P.road, c % 10 < 5 ? K.EDGE : K.GEN, c % 10 < 5 ? '-' : 0);
    g.up(c, 6, P.curb, K.EDGE, '_');
    for (let y = 7; y < street; y++) g.up(c, y, P.walk, K.GEN, c % 8 === 0 ? '|' : 0);
    if (P.snowy && hash(c, 0, 3) < 0.5) g.up(c, 7, P.snow, K.SNOW);
  }
  const base = street;
  const maxH = rows - street - 3;
  const special = [
    { at: 0.3, fn: unionStation, w: 55 + Math.round(15 * Math.max(0.7, S)) * 2 },
    { at: 0.66, fn: bearAndHall, w: Math.round(110 * Math.max(0.75, S)) },
  ];
  const taken = special.map((s) => [Math.round(cols * s.at), Math.round(cols * s.at) + s.w]);
  const kinds = ['brick', 'brick', 'cream', 'terra', 'stone', 'painted'];
  const painted = P.night ? ['#1d3b6e', '#2a4a3e', '#4a3a24'] : ['#3f6fb0', '#4f8f7a', '#d9b24a'];
  const signs = ['BAR', 'CAFE', 'HOTEL', 'BOOKS', 'TACOS', 'DINER', 'JAZZ', 'ARTS'];
  let x = 0;
  while (x < cols - 8) {
    const w = Math.round((18 + rnd() * 26) * Math.max(0.7, S));
    if (taken.some(([a, b]) => x < b + 1 && x + w > a - 1)) {
      x = taken.find(([a, b]) => x < b + 1 && x + w > a - 1)[1] + 2;
      continue;
    }
    const kind = kinds[(rnd() * kinds.length) | 0];
    const face = kind === 'painted' ? painted[(rnd() * painted.length) | 0] : P.face[kind];
    const h = Math.min(maxH, Math.round(R * (0.11 + rnd() * 0.17)));
    shopBlock(g, P, { x, w, h, base, face, seed: x * 7 + 3, units, rnd, sign: rnd() < 0.4 ? signs[(rnd() * signs.length) | 0] : null, tank: rnd() < 0.3, escape: kind === 'brick' && rnd() < 0.5 });
    x += w + (rnd() < 0.3 ? 2 + Math.round(rnd() * 3) : 0);
  }
  for (const s of special) s.fn(g, P, Math.round(cols * s.at), base, R, S, A, units);
  // trees and lamps along the far walk
  for (let c = 6; c < cols; c += 28) {
    if (hash(c, 1, 4) < 0.6) tree(g, P, c + Math.round(hash(c, 2, 4) * 8), 7, hash(c, 3, 4), c);
    lamp(g, P, c + 16, 7, Math.min(13, Math.round(R * 0.09)));
  }
  return g;
}

function shopBlock(g, P, o) {
  const { x, w, h, base, face, seed } = o;
  building(g, P, { x, w, h, base, face, style: 'punched', bay: 4, floor: 4, lit: 0.5, seed, units: o.units, noSide: false });
  const trim = P.night ? '#4a4a5c' : '#efe4cc';
  // a cornice
  for (let c = 0; c < w; c++) g.up(x + c, base + h - 2, trim, K.EDGE, c % 2 ? '.' : '_');
  // the shopfront: wide glass, a door, an awning in two colours
  const sf = 4;
  for (let y = 0; y < sf; y++) {
    for (let c = 1; c < w - 1; c++) {
      const door = c >= 3 && c <= 4;
      const frame = c % 7 === 0 || y === sf - 1;
      let col;
      let kind;
      if (door) {
        col = P.night ? '#3a2a1a' : P.iron;
        kind = K.DARK;
      } else if (frame) {
        col = scale(hex(face), 0.6);
        kind = K.EDGE;
      } else {
        col = P.night ? (hash(c, y, seed) < 0.85 ? '#f0b85a' : '#f5eedd') : mix(hex(P.dark), hex(P.lit[1]), 0.4 + y * 0.1);
        kind = P.night ? K.LIT : K.GLASS;
      }
      g.up(x + c, base + y, col, kind, frame && !door ? (y === sf - 1 ? '_' : '|') : 0);
    }
  }
  const aw = [P.night ? '#6a2a24' : '#c8553d', P.night ? '#1d3f7a' : '#2f6db5', P.night ? '#6a5520' : '#d4af4a', P.night ? '#1f4a3a' : '#3f8f6c'][(hash(seed, 1, 2) * 4) | 0];
  for (let c = 1; c < w - 1; c++) g.up(x + c, base + sf, c % 2 ? aw : P.night ? '#c9c2b0' : '#f6f0e3', K.EDGE, '\\');
  if (P.snowy) for (let c = 1; c < w - 1; c++) g.up(x + c, base + sf + 1, P.snow, K.SNOW);
  // a blade sign
  if (o.sign && h > 12) {
    const sx = x + w - 3;
    const col = P.night ? (hash(seed, 2, 3) < 0.5 ? P.neon : P.neon2) : P.night ? P.neon : '#1d2330';
    [...o.sign].forEach((s, k) => g.up(sx, base + h - 4 - k, col, P.night ? K.LIT : K.EDGE, s));
    if (P.night) g.glow(sx, g.rows - 1 - (base + h - 4 - o.sign.length / 2), 4, o.sign.length * 0.8, col, 0.35);
  }
  // a fire escape
  if (o.escape && h > 12) {
    const ex = x + Math.round(w * 0.35);
    for (let y = sf + 3; y < h - 3; y++) {
      const fl = (y - sf - 3) % 4;
      if (fl === 0) for (let c = 0; c < 8; c++) g.up(ex + c, base + y, P.iron, K.EDGE, '=');
      else g.up(ex + (fl * 2) % 8, base + y, P.iron, K.EDGE, '/');
    }
  }
  // a water tank on the roof
  if (o.tank) {
    const tx = x + Math.round(w * 0.6);
    const wood = P.night ? '#3a2e2a' : '#8a6a4a';
    for (let y = 0; y < 2; y++) for (let c = 0; c < 5; c++) g.up(tx + c, base + h + y, P.iron, K.EDGE, c === 0 ? '/' : c === 4 ? '\\' : ' '.charCodeAt(0));
    for (let y = 2; y < 6; y++) for (let c = 0; c < 5; c++) g.up(tx + c, base + h + y, y === 3 ? scale(hex(wood), 0.7) : wood, K.GEN, y === 3 ? '=' : '|');
    for (let c = 1; c < 4; c++) g.up(tx + c, base + h + 6, scale(hex(wood), 0.8), K.EDGE, c === 2 ? '^' : '_');
  }
}

const LAYERS = [
  { name: 'range', speed: 2.2, rows: 0.56, len: 1.15, gen: genRange },
  { name: 'far', speed: 7, rows: 0.7, len: 1.25, gen: genFar },
  { name: 'mid', speed: 18, rows: 0.94, len: 1.45, gen: genMid },
  { name: 'near', speed: 42, rows: 0.4, len: 1.6, gen: genNear },
];

/* ---------- cars ---------- */

// b body, w window, o wheel, h headlight, t tail light, r roof
const CAR = ['..rwwwr...', 'tbobbbbobh'];
const BUS = ['rwwrwwrwwrwwrwwrwwrr', 'tbobbbbbbbbbbbbbobbh'];

/* ---------- the skyline ---------- */

export class Skyline {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ theme?: 'day'|'night', fade?: boolean, close?: boolean, rise?: boolean, seed?: number }} o
   *   theme: force a palette (the footer band is always night)
   *   fade:  dim a little as the page scrolls past the hero
   *   close: zoom in to the building faces as the page scrolls
   *   rise:  play the arrival (layers rise into place)
   */
  constructor(canvas, o = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.o = { seed: 5280, ...o };
    this.layers = [];
    this.cars = [];
    this.t = 0;
    this.last = 0;
    this.raf = 0;
    this.running = false;
    this.visible = true;
    this.fadeFrom = null;
    this.rise = !!o.rise;
    this.riseAt = 0;
    this.buildId = 0;
    this.level = cityLevel();
    this.close = null;
    this.zp = 0; // the zoom, 0..1
    this.down = 0; // how far down the faces, 0..1
    this.dirty = false;

    const fontReady = document.fonts?.load?.('10px "JetBrains Mono"') ?? Promise.resolve();
    fontReady.catch(() => {}).finally(() => this.rebuild(false));

    let rt = 0;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const r = this.canvas.getBoundingClientRect();
        if (Math.round(r.width) !== this.W || Math.abs(Math.round(r.height) - this.H) > 80) this.rebuild(false);
      }, 200);
    });
    // a forced night palette still sits on a paper that changes with the theme
    const recolour = () => this.rebuild(true);
    document.addEventListener('rm:theme', recolour);
    document.addEventListener('rm:season', recolour);
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
    setInterval(() => (this.level = cityLevel()), 60 * 1000);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => {
        this.visible = es[es.length - 1].isIntersecting;
        if (this.visible) this.start();
        else this.stop();
      }).observe(canvas);
    }
    if (o.fade) {
      const fade = () => {
        const k = clamp(window.scrollY / (window.innerHeight * 0.9), 0, 1);
        canvas.style.opacity = String(1 - (o.close ? 0.1 : 0.5) * k);
      };
      window.addEventListener('scroll', fade, { passive: true });
      fade();
    }
    if (o.close) {
      let queued = 0;
      const onScroll = () => {
        this.measure();
        this.dirty = true;
        if (this.zp > 0.25 && !this.close) this.closeSoon();
        // the loop draws when it runs; with reduced motion it doesn't, so draw here
        if (!this.running && !queued && this.layers.length) {
          queued = requestAnimationFrame(() => {
            queued = 0;
            this.draw();
          });
        }
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      this.measure();
    }
  }

  /** Where the page is: the zoom, then the way down the building faces. */
  measure() {
    const y = window.scrollY;
    const vh = window.innerHeight || 1;
    const z1 = vh * ZOOM_END;
    this.zp = clamp(y / z1, 0, 1);
    const max = Math.max(z1 + 1, document.documentElement.scrollHeight - vh);
    this.down = clamp((y - z1) / (max - z1), 0, 1);
  }

  /** Build the close-up in the background, if it isn't there yet. */
  closeSoon() {
    if (this.closeBuilding || !this.geo) return;
    const id = this.buildId;
    const geo = this.geo;
    this.closeBuilding = this.buildClose(id, geo).then((close) => {
      this.closeBuilding = null;
      if (close && id === this.buildId && geo === this.geo) {
        this.close = close;
        this.dirty = true;
        if (!this.running) this.draw();
      }
    });
  }

  look() {
    const root = document.documentElement;
    const night = (this.o.theme || root.dataset.theme) === 'night';
    const season = root.dataset.season || 'winter';
    const paper = getComputedStyle(this.canvas).getPropertyValue('--paper').trim() || (night ? '#0d2140' : '#f6f0e3');
    return { night, season, paper, P: colours(night, season) };
  }

  async rebuild(colours) {
    const id = ++this.buildId;
    let snap = null;
    if (colours && !reduced() && this.canvas.width && this.layers.length) {
      snap = document.createElement('canvas');
      snap.width = this.canvas.width;
      snap.height = this.canvas.height;
      snap.getContext('2d').drawImage(this.canvas, 0, 0);
    }
    const built = await this.build(id);
    if (!built || id !== this.buildId) return;
    if (snap) this.fadeFrom = { cv: snap, at: performance.now() };
    if (this.rise && !this.riseAt) this.riseAt = performance.now();
    this.draw();
    this.start();
  }

  async build(id) {
    const rect = this.canvas.getBoundingClientRect();
    const W = Math.max(1, Math.round(rect.width));
    const H = Math.max(1, Math.round(rect.height));
    const dpr0 = window.devicePixelRatio || 1;
    // big screens at a high pixel ratio: cap the strips' resolution to keep memory sane
    const dpr = Math.min(dpr0, W * H > 0.9e6 ? 1.5 : 2);
    const fs = dpr >= 1.75 ? 4.4 : dpr >= 1.25 ? 4.6 : 5;
    const { cw, ch, font } = cellSize(fs, dpr);
    const A = cw / ch;
    const R = Math.ceil(H / ch);
    const S = clamp(R / 130, 0.42, 1.25);
    const lk = this.look();
    const P = lk.P;
    const street = Math.max(8, Math.round(R * 0.068));
    const rnd = mulberry32(this.o.seed);
    const layers = [];
    for (const def of LAYERS) {
      await yieldTask();
      if (id !== this.buildId) return false;
      const cols = Math.ceil(Math.max(W * def.len, 900) / cw);
      const rows = Math.ceil(R * def.rows) + 2;
      const units = P.night ? new Map() : null;
      const g = def.gen(cols, rows, R, rnd, P, A, units, S, street);
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(cols * cw * dpr);
      cv.height = Math.ceil(rows * ch * dpr);
      const sctx = cv.getContext('2d');
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const opts = { cw, ch, paper: lk.paper, night: P.night, font, seed: this.o.seed + layers.length };
      paint(sctx, g, opts);
      layers.push({ def, g, cv, sctx, opts, units: units ? [...units.values()] : [], w: cols * cw, h: rows * ch });
    }
    // the close-up: built now when it is on screen, else in the background afterwards
    const geo = { W, H, dpr, fs, lk };
    let close = null;
    if (this.o.close && this.zp > 0.25) {
      close = await this.buildClose(id, geo);
      if (!close) return false;
    }
    await yieldTask();
    if (id !== this.buildId) return false;
    this.geo = geo;
    this.close = close;
    if (this.o.close && !close) setTimeout(() => id === this.buildId && this.closeSoon(), 900);
    this.W = W;
    this.H = H;
    this.dpr = dpr;
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.cw = cw;
    this.ch = ch;
    this.font = font;
    this.street = street;
    this.lk = lk;
    this.P = P;
    this.layers = layers;
    this.near = layers[3];
    this.sky = this.paintSky(W, H, cw, ch, font, dpr, lk, A);
    this.makeCars();
    return true;
  }

  /**
   * The building faces up close: a strip about two and a half screens wide and
   * two high, at a bigger cell than the skyline, painted in column slices so
   * no task runs long. Memory is capped by lowering its pixel ratio.
   */
  async buildClose(id, geo = this.geo) {
    if (!geo) return null;
    const { W, H, lk } = geo;
    // about 15 M device pixels at most (iOS refuses a canvas past ~16.7 M); keep the
    // skyline's pixel ratio so the copy stays sharp, and narrow the strip instead
    const hCss = H * 2.05;
    let dpr = geo.dpr;
    let wCss = Math.min(clamp(W * 2.4, 1800, 4200), 15e6 / (dpr * dpr * hCss));
    if (wCss < W * 1.3) {
      wCss = W * 1.3;
      dpr = Math.max(1, Math.sqrt(15e6 / (wCss * hCss)));
    }
    const { cw, ch, font } = cellSize(geo.fs * 1.25, dpr);
    const rows = Math.ceil(hCss / ch);
    const Rs = Math.ceil(H / ch);
    await yieldTask();
    if (id !== this.buildId) return null;
    const units = lk.P.night ? [] : null;
    // aim a little short: the strip ends with its last building, so it comes out wider
    const g = genFacade({ width: Math.floor((wCss * 0.85) / cw), rows, Rs, P: lk.P, A: cw / ch, seed: this.o.seed + 31, units });
    const cols = g.cols;
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(cols * cw * dpr);
    cv.height = Math.ceil(rows * ch * dpr);
    const sctx = cv.getContext('2d');
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const opts = { cw, ch, paper: lk.paper, night: lk.P.night, font, seed: this.o.seed + 9 };
    const lums = lumsOf(g);
    // ~8k cells a slice: bigger slices make the canvas flush in one long stall
    const step = Math.max(16, Math.round(8000 / rows));
    for (let c0 = 0; c0 < cols; c0 += step) {
      await yieldTask();
      if (id !== this.buildId) return null;
      paint(sctx, g, { ...opts, c0, c1: c0 + step, lums });
    }
    const cars = makeTraffic(cols * cw, lk.P, this.level, mulberry32(this.o.seed + 3));
    return { g, cv, sctx, opts, units: units || [], cars, w: cols * cw, h: rows * ch, dpr, H };
  }

  /* the sky, fixed to the screen: a gradient, stars and the moon, or the sun and clouds */
  paintSky(W, H, cw, ch, font, dpr, lk, A) {
    const P = lk.P;
    const cols = Math.ceil(W / cw);
    const rows = Math.ceil(H / ch);
    const g = new Cells(cols, rows);
    const stops = P.sky.map(hex);
    for (let r = 0; r < rows; r++) {
      const t = clamp(r / (rows * 0.92), 0, 1) * (stops.length - 1);
      const k = Math.min(stops.length - 2, Math.floor(t));
      const base = mix(stops[k], stops[k + 1], t - k);
      for (let c = 0; c < cols; c++) {
        const n = (hash(c, r, 61) - 0.5) * 0.04;
        g.set(c, r, mix(base, n > 0 ? 0xffffff : 0x000000, Math.abs(n)), K.SKY, hash(c, r, 62) < 0.012 ? '.' : 0);
      }
    }
    const cx = Math.round(cols * 0.8);
    const cy = Math.round(rows * 0.15);
    const rr = Math.max(4, Math.round(rows * 0.05));
    const rc = Math.round(rr / A);
    if (P.night) {
      for (let r = 0; r < rows * 0.7; r++) {
        for (let c = 0; c < cols; c++) {
          const h = hash(c + 3, r + 71);
          if (h < 0.006) g.set(c, r, h < 0.0015 ? P.starGold : mix(g.get(c, r), hex(P.star), 0.55 + h * 60), K.SKY, h < 0.0012 ? '*' : h < 0.003 ? '+' : '.');
        }
      }
      g.glow(cx, cy, rc * 3.2, rr * 3.2, P.moon, 0.18);
      for (let r = -rr; r <= rr; r++) {
        for (let c = -rc; c <= rc; c++) {
          const d = Math.hypot(c / rc, r / rr);
          if (d > 1) continue;
          const crater = hash(c + 40, r + 40, 5) < 0.12 || (Math.hypot(c / rc + 0.3, r / rr - 0.2) < 0.22);
          g.set(cx + c, cy + r, crater ? P.moonDk : P.moon, K.GEN, d > 0.85 ? 'o' : 0);
        }
      }
    } else {
      g.glow(cx, cy, rc * 4, rr * 4, P.sunCore, 0.32);
      for (let r = -rr; r <= rr; r++) {
        for (let c = -rc; c <= rc; c++) {
          const d = Math.hypot(c / rc, r / rr);
          if (d > 1) continue;
          g.set(cx + c, cy + r, d < 0.55 ? P.sunCore : P.sun, K.FLAT, d > 0.8 ? 'o' : 0);
        }
      }
      const clouds = [
        [0.12, 0.2, 0.1, 0.035],
        [0.38, 0.1, 0.075, 0.028],
        [0.58, 0.27, 0.09, 0.03],
        [0.93, 0.33, 0.06, 0.024],
      ];
      for (const [ex, ey, rx, ry] of clouds) {
        for (let k = 0; k < 4; k++) {
          const bx = ex + (k - 1.5) * rx * 0.45;
          const by = ey - (k % 2) * ry * 0.5;
          for (let r = Math.floor((by - ry) * rows); r <= (by + ry) * rows; r++) {
            for (let c = Math.floor((bx - rx * 0.6) * cols); c <= (bx + rx * 0.6) * cols; c++) {
              const q = ((c / cols - bx) / (rx * 0.6)) ** 2 + ((r / rows - by) / ry) ** 2;
              if (q > 1) continue;
              const under = r / rows > by + ry * 0.25;
              g.set(c, r, under ? P.cloudDk : P.cloud, K.GEN);
            }
          }
        }
      }
    }
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const x = cv.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(x, g, { cw, ch, paper: lk.paper, night: P.night, font, alpha: P.night ? 0.72 : 0.78 });
    return cv;
  }

  makeCars() {
    const w = this.near.w;
    const rnd = mulberry32(this.o.seed + 7);
    const n = (k) => Math.round(3 + 12 * this.level * k);
    this.cars = [];
    for (const [lane, dir, k] of [
      [1, 1, 1],
      [4, -1, 0.85],
    ]) {
      for (let i = 0, m = n(k); i < m; i++) this.cars.push(this.newCar(lane, dir, rnd() * w, rnd));
    }
  }

  newCar(lane, dir, x, rnd = Math.random) {
    const bus = rnd() < 0.12;
    const P = this.P;
    return {
      lane,
      dir,
      x,
      v: dir * (bus ? 16 : 18 + rnd() * 26),
      sprite: bus ? BUS : CAR,
      body: bus ? (P.night ? '#c9c2b0' : '#f3f1ea') : P.car[(rnd() * P.car.length) | 0],
      stripe: bus ? '#2f6db5' : null,
    };
  }

  start() {
    if (this.running || !this.layers.length || document.hidden || !this.visible) return;
    if (reduced() && !this.fadeFrom) {
      this.draw();
      return;
    }
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const dt = now - this.last;
      if (dt < 1000 / 31 && !this.dirty) return; // ~30 fps, but follow the scroll at full rate
      this.last = now;
      this.dirty = false;
      if (!reduced()) {
        this.t += Math.min(dt, 100) / 1000;
        this.stepCars(Math.min(dt, 100) / 1000);
        if (this.close && this.zp > 0.5) {
          const w = this.close.w;
          for (const car of this.close.cars) car.x = (((car.x + (car.v * Math.min(dt, 100)) / 1000) % w) + w) % w;
        }
        this.twinkle(now);
      }
      this.draw(now);
      if (reduced() && !this.fadeFrom) this.stop();
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  stepCars(dt) {
    const w = this.near.w;
    for (const car of this.cars) car.x = (car.x + car.v * dt + w) % w;
    // follow the hour: add or drop a car now and then
    const want = Math.round(3 + 12 * this.level);
    const lane1 = this.cars.filter((c) => c.lane === 1).length;
    if (lane1 < want && Math.random() < 0.01) this.cars.push(this.newCar(1, 1, Math.random() * w));
    else if (lane1 > want + 1 && Math.random() < 0.01) this.cars.splice(this.cars.findIndex((c) => c.lane === 1), 1);
  }

  /* a lit window goes dark, a dark one lights up */
  twinkle(now) {
    if (!this.P?.night || now - (this.lastTw || 0) < 160) return;
    this.lastTw = now;
    const close = this.close;
    if (close && this.zp > 0.5) {
      // up close, a room now and then: someone turning in, someone home late
      if (Math.random() < 0.55 && close.units.length) {
        const u = close.units[(Math.random() * close.units.length) | 0];
        for (const i of toggleUnit(close.g, u)) paintCell(close.sctx, close.g, i, close.opts);
      }
      if (this.zp >= 1) return;
    }
    for (let k = 0; k < 2; k++) {
      const layer = this.layers[1 + ((Math.random() * 3) | 0)];
      const u = layer?.units[(Math.random() * layer.units.length) | 0];
      if (!u) continue;
      u.on = !u.on;
      for (const i of u.cells) {
        layer.g.col[i] = u.on ? u.lit : u.dark;
        layer.g.kind[i] = u.on ? K.LIT : K.DARK;
        paintCell(layer.sctx, layer.g, i, layer.opts);
      }
    }
  }

  draw(now = performance.now()) {
    const { ctx, W, H, dpr } = this;
    if (!this.sky) return;
    const red = reduced();
    const p = this.o.close ? this.zp : 0;
    const close = this.close;
    // the close-up's arrival: it grows into place and fades in over the zoomed towers
    const ca = close ? (red ? smooth((p - 0.3) / 0.55) : smooth((p - 0.45) / 0.45)) : 0;
    const cs = red ? 1 : 0.55 + 0.45 * smooth((p - 0.3) / 0.7);
    const fx = W * 0.5;
    const fy = H * 0.45;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.sky, 0, 0, W, H);
    const rise = this.riseAt ? clamp((now - this.riseAt) / 1400, 0, 1) : 1;
    if (rise >= 1 && this.riseAt) {
      this.riseAt = 0;
      this.rise = false;
    }
    if (ca < 1) {
      const e = red ? 0 : Math.pow(p, 1.6);
      this.layers.forEach((l, i) => {
        const k = clamp((rise - i * 0.1) / 0.7, 0, 1);
        const oy = (1 - easeOut(k)) * H * (0.25 + i * 0.08);
        const off = (this.t * l.def.speed) % l.w;
        const x = Math.round(-off * dpr) / dpr;
        const y = Math.round((H - l.h + oy) * dpr) / dpr;
        const s = 1 + ZOOM * e * DEPTH[i];
        if (s > 1.001) {
          // zooming in: the pixels grow, kept square and sharp
          ctx.save();
          ctx.translate(fx, fy);
          ctx.scale(s, s);
          ctx.translate(-fx, -fy);
          ctx.imageSmoothingEnabled = false;
        }
        ctx.drawImage(l.cv, x, y, l.w, l.h);
        if (x + l.w < W) ctx.drawImage(l.cv, x + l.w, y, l.w, l.h);
        if (i === 3) this.drawCars(x, y + l.h);
        if (s > 1.001) ctx.restore();
      });
    }
    if (close && ca > 0) this.drawClose(close, ca, cs, fx, fy, red);
    if (this.fadeFrom) {
      const a = 1 - clamp((now - this.fadeFrom.at) / 700, 0, 1);
      if (a <= 0) this.fadeFrom = null;
      else {
        ctx.globalAlpha = a;
        ctx.drawImage(this.fadeFrom.cv, 0, 0, W, H);
        ctx.globalAlpha = 1;
      }
    }
  }

  /**
   * The close-up, at opacity a and scale s about (fx, fy); it slides down the
   * faces with the page and drifts slowly sideways, like the rest of the city.
   * Only the part on screen is copied, pixel for pixel once it is in place.
   */
  drawClose(close, a, s, fx, fy, red) {
    const { ctx, W, H } = this;
    const d = close.dpr;
    const snap = (v) => Math.round(v * d) / d;
    const span = Math.max(0, close.h - H);
    const top = snap(-(red ? span * 0.45 : this.down * span));
    const drift = red ? 0 : (this.t * 5) % close.w;
    ctx.save();
    ctx.globalAlpha = a;
    const scaled = s < 0.999;
    if (scaled) {
      ctx.translate(fx, fy);
      ctx.scale(s, s);
      ctx.translate(-fx, -fy);
    }
    ctx.imageSmoothingEnabled = scaled;
    const wx0 = scaled ? fx - fx / s : 0;
    const wx1 = scaled ? fx + (W - fx) / s : W;
    const wy0 = scaled ? fy - fy / s : 0;
    const wy1 = scaled ? fy + (H - fy) / s : H;
    const y0 = Math.max(wy0, top);
    const y1 = Math.min(wy1, top + close.h);
    if (y1 > y0) {
      let x = snap(-drift);
      while (x > wx0) x -= close.w;
      for (; x < wx1; x += close.w) {
        const xa = Math.max(wx0, x);
        const xb = Math.min(wx1, x + close.w);
        if (xb <= xa) continue;
        ctx.drawImage(close.cv, (xa - x) * d, (y0 - top) * d, (xb - xa) * d, (y1 - y0) * d, xa, y0, xb - xa, y1 - y0);
      }
      // the street, when it is in view: the traffic
      const roadTop = top + (close.g.street.curbR + 1) * close.opts.ch;
      if (roadTop < wy1) {
        let tx = snap(-drift);
        while (tx > wx0 - close.w) tx -= close.w;
        for (; tx < wx1; tx += close.w) this.drawCloseCars(close, tx, top, wx0, wx1);
      }
    }
    ctx.restore();
  }

  /* cars up close, in two lanes; the far lane first, so the near one passes in front */
  drawCloseCars(close, tx, top, wx0, wx1) {
    const { ctx, P, lk } = this;
    const { cw, ch, font } = close.opts;
    const night = P.night;
    const paper = hex(lk.paper);
    const gap = Math.min(0.5, cw * 0.09);
    const bottom = top + close.g.rows * ch;
    ctx.font = font;
    ctx.textBaseline = 'middle';
    for (const lane of [1, 0]) {
      for (const car of close.cars) {
        if (car.lane !== lane) continue;
        const len = Math.max(...car.sprite.map((s) => s.length));
        const x0 = tx + car.x;
        if (x0 + len * cw < wx0 || x0 > wx1) continue;
        const right = car.v > 0;
        const yb = bottom - (lane ? 4 : 0) * ch;
        if (night) {
          // headlights on the road ahead, fading out
          const hx = right ? x0 + len * cw : x0;
          const reach = 18 * cw;
          const gr = ctx.createLinearGradient(hx, 0, right ? hx + reach : hx - reach, 0);
          gr.addColorStop(0, 'rgba(255, 214, 140, 0.32)');
          gr.addColorStop(1, 'rgba(255, 214, 140, 0)');
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.moveTo(hx, yb - 2.5 * ch);
          ctx.lineTo(right ? hx + reach : hx - reach, yb - 4 * ch);
          ctx.lineTo(right ? hx + reach : hx - reach, yb);
          ctx.lineTo(hx, yb - 1.5 * ch);
          ctx.fill();
        }
        car.sprite.forEach((line, row) => {
          const y = yb - (car.sprite.length - row) * ch;
          for (let k = 0; k < len; k++) {
            const s = right ? line[k] : line[len - 1 - k];
            if (!s || s === '.') continue;
            let col = car.body;
            let glyph = '';
            if (s === 'r') col = scale(car.body, 0.9);
            else if (s === 'w') {
              col = night ? (hash(k, row, car.x | 0) < 0.3 ? 0xf0c060 : 0x1a2540) : 0x7f9fc4;
              glyph = ':';
            } else if (s === 'd') {
              col = scale(car.body, 0.75);
              glyph = '|';
            } else if (s === 'o') {
              col = hex(P.iron);
              glyph = 'o';
            } else if (s === 'h') {
              col = night ? 0xfff3c4 : 0xf6f0e3;
              glyph = right ? '>' : '<';
            } else if (s === 't') {
              col = night ? 0xff4a3a : 0xc8402e;
              glyph = right ? '<' : '>';
            }
            const x = x0 + k * cw;
            ctx.fillStyle = lk.paper;
            ctx.fillRect(x, y, cw, ch);
            ctx.fillStyle = css(mix(paper, col, night ? 0.75 : 0.8));
            ctx.fillRect(x + gap, y + gap, cw - gap * 2, ch - gap * 2);
            if (glyph) {
              ctx.fillStyle = css(night ? scale(col, 1.3) : lum(col) > 0.55 ? scale(col, 0.55) : scale(col, 1.4));
              ctx.fillText(glyph, x, y + ch / 2);
            }
          }
        });
      }
    }
  }

  drawCars(stripX, bottom) {
    const { ctx, cw, ch, P, lk } = this;
    const w = this.near.w;
    const paper = hex(lk.paper);
    const night = P.night;
    const gap = Math.min(0.5, cw * 0.09);
    ctx.font = this.font;
    ctx.textBaseline = 'middle';
    for (const car of this.cars) {
      const len = car.sprite[0].length;
      let sx = stripX + car.x;
      sx = ((sx % w) + w) % w;
      if (sx > this.W) sx -= w;
      if (sx + len * cw < 0 || sx > this.W) continue;
      for (let row = 0; row < 2; row++) {
        const line = car.sprite[row];
        const y = bottom - (car.lane + 2 - row) * ch;
        for (let k = 0; k < len; k++) {
          const s = car.dir > 0 ? line[k] : line[len - 1 - k];
          if (s === '.') continue;
          let col;
          let glyph = '';
          if (s === 'b' || s === 'r') col = hex(car.stripe && row === 1 ? car.stripe : car.body);
          else if (s === 'w') {
            col = night ? (hash(k, row, car.x | 0) < 0.4 ? hex('#f0c060') : hex('#1a2540')) : hex('#5d7fa8');
            glyph = ':';
          } else if (s === 'o') {
            col = hex(P.iron);
            glyph = 'o';
          } else if (s === 'h') {
            col = night ? hex('#fff3c4') : hex('#f6f0e3');
            glyph = car.dir > 0 ? '>' : '<';
          } else if (s === 't') {
            col = hex(night ? '#ff4a3a' : '#c8402e');
            glyph = car.dir > 0 ? '<' : '>';
          }
          const x = sx + k * cw;
          ctx.fillStyle = lk.paper;
          ctx.fillRect(x, y, cw, ch);
          ctx.fillStyle = css(mix(paper, col, night ? 0.75 : 0.8));
          ctx.fillRect(x + gap, y + gap, cw - gap * 2, ch - gap * 2);
          if (glyph) {
            ctx.fillStyle = css(night ? scale(col, 1.3) : lum(col) > 0.55 ? scale(col, 0.55) : scale(col, 1.4));
            ctx.fillText(glyph, x, y + ch / 2);
          }
        }
      }
    }
  }
}
