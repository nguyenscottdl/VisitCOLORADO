// The manor's rooms, one by one: each one's walls, floor, ceiling and doors, and what stands in it; all in the manor's metres

import { FLOORS, ROOMS, GRAND, UNDER, HATCH, DOG, STAGE, DAIS, roomBy } from './manorplan.js';
import { bookcase, books, clock } from './lakehouse.js';
import { ring } from './halls.js';
import * as K from './manorkit.js';
import * as G from './manorgoods.js';
import * as D from './manordread.js';
import { lanesOf, fallen, rag } from './manorfallen.js';
import { grown } from './manortrees.js';
import { hatch } from './manorcellar.js';

const { FLAT, GILT, TAU, mix, tint } = K;
const T = Math.PI / 2;
// hangings, all of them nearly black: old blood, wine, moss, night, plum, rust, soot and a dead gold
const DYE = { blood: [0.19, 0.012, 0.018], wine: [0.1, 0.011, 0.024], moss: [0.03, 0.06, 0.036], night: [0.022, 0.032, 0.066], plum: [0.062, 0.02, 0.074], rust: [0.12, 0.045, 0.022], soot: [0.04, 0.037, 0.045], gold: [0.13, 0.092, 0.036] };
// the walls' papers
const PAPER = { green: [0.42, 0.56, 0.44], wine: [0.6, 0.3, 0.32], slate: [0.4, 0.44, 0.56], plum: [0.46, 0.36, 0.52], umber: [0.6, 0.48, 0.36], bile: [0.56, 0.54, 0.34], ash: [0.46, 0.46, 0.48], bruise: [0.36, 0.42, 0.46] };
const papered = (tone, dye, o = {}) => ({ wall: 'damask', tone: PAPER[tone], dye, floor: 'parquet', top: 'coffers', ...o });
const stony = (tone, dye, o = {}) => ({ wall: 'ashlar', tone, dye, floor: 'flags', top: 'vault', rise: 2.2, ...o });
// how each kind is done: walls, their colour, the hangings, floor and ceiling; by its number where it has several
const DONE = {
  hall: [stony(0.8, 'wine', { floor: 'marble', rise: 3.6 })],
  corridor: [papered('green', 'wine', { floor: 'flags', top: 'vault', rise: 1.7 }), papered('ash', 'soot', { floor: 'flags', top: 'vault', rise: 1.7 }), papered('wine', 'soot', { floor: 'flags', top: 'vault', rise: 1.7 })],
  stairs: [stony(0.72, 'soot', { top: 'flat' })],
  throne: [stony(0.66, 'blood', { floor: 'marble', rise: 4.6 })],
  ballroom: [papered('bile', 'soot', { top: 'vault', rise: 3.4 }), papered('slate', 'night', { top: 'vault', rise: 3.4 })],
  banquet: [stony(0.74, 'soot', { top: 'beams' }), papered('green', 'moss', { top: 'beams' }), papered('umber', 'rust', { top: 'beams' })],
  dining: [papered('green', 'wine'), papered('umber', 'moss'), papered('slate', 'night'), papered('wine', 'soot')],
  audience: [stony(0.76, 'wine', { floor: 'marble', rise: 2 }), papered('plum', 'plum', { floor: 'marble' }), stony(0.7, 'night', { floor: 'marble', rise: 2 }), papered('green', 'moss', { floor: 'marble' }), stony(0.78, 'gold', { floor: 'marble', rise: 2 })],
  reception: ['umber', 'green', 'plum', 'slate', 'wine', 'bile', 'bruise', 'ash'].map((p, i) => papered(p, ['rust', 'moss', 'plum', 'night', 'soot', 'gold', 'wine', 'soot'][i], i % 3 ? {} : { top: 'vault', rise: 1.8 })),
  meeting: ['ash', 'wine', 'green', 'slate'].map((p, i) => papered(p, ['soot', 'wine', 'moss', 'night'][i], { tall: 2.4 })),
  council: ['wine', 'night'].map((dye) => stony(0.72, dye, { floor: 'marble', tall: 1.9 })),
  ceremony: ['soot', 'blood', 'plum'].map((dye) => stony(0.68, dye, { floor: 'marble', rise: 2.6 })),
  music: ['plum', 'bile', 'slate', 'umber'].map((p, i) => papered(p, ['plum', 'gold', 'night', 'rust'][i])),
  theatre: [papered('wine', 'blood')],
  gallery: ['ash', 'wine', 'green', 'slate'].map((p, i) => papered(p, ['soot', 'wine', 'moss', 'night'][i], i < 2 ? { top: 'vault', rise: 2 } : {})),
  trophy: ['green', 'umber', 'bruise'].map((p, i) => papered(p, ['moss', 'rust', 'soot'][i], { top: 'beams', tall: 2.2 })),
};
export const doneAs = (q) => { const l = DONE[q.kind]; const p = l[(q.n - 1) % l.length]; return { ...p, dye: DYE[p.dye] }; };

// ---- the shell ----

// long boards laid herringbone, worn flags, or marble in two colours, over a room's floor
function floorOf(f, q, P) {
  const [x0, x1, z0, z1] = [q.x0 + 0.02, q.x1 - 0.02, q.z0 + 0.02, q.z1 - 0.02];
  if (P.floor === 'parquet') {
    // squares of boards, turned by turns
    const s = 1.15;
    const [n, m] = [Math.round((x1 - x0) / s), Math.round((z1 - z0) / s)];
    const [a, b] = [(x1 - x0) / n, (z1 - z0) / m];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) for (let k = 0; k < 4; k++) {
      const [X, Z] = [x0 + i * a, z0 + j * b];
      const way = (i + j) % 2;
      const at = (s1, t1) => (way ? [X + s1 * a, q.y, Z + ((k + t1) / 4) * b] : [X + ((k + t1) / 4) * a, q.y, Z + (1 - s1) * b]);
      f.sheet('dark', way ? (s1, t1) => at(s1, t1) : (s1, t1) => at(1 - t1, s1), 1, 1, { w: way ? a : a / 4, d: way ? b / 4 : b, tone: 0.95 + 0.3 * f.r(), spread: 0 });
    }
    return;
  }
  if (P.floor === 'flags') return void K.ground(f, 'ashlar', [x0, x1, z0, z1], q.y, { tone: 0.62 });
  const s = 1.3;
  const [n, m] = [Math.max(1, Math.round((x1 - x0) / s)), Math.max(1, Math.round((z1 - z0) / s))];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) K.ground(f, 'marble', [mix(x0, x1, i / n), mix(x0, x1, (i + 1) / n), mix(z0, z1, j / m), mix(z0, z1, (j + 1) / m)], q.y, { tone: (i + j) % 2 ? 0.1 + 0.02 * f.r() : 0.42 + 0.05 * f.r() });
}
// heavy trusses under a dark boarded ceiling
function beams(f, q, H, R) {
  const [w, d, cx, cz] = [q.x1 - q.x0 - 0.6, q.z1 - q.z0 - 0.6, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2];
  const long = w > d;
  const n = Math.max(2, Math.round((long ? w : d) / 3.6));
  f.within([cx, q.y, cz], [0, long ? 0 : T, 0], () => {
    const [L, D] = long ? [w, d] : [d, w];
    f.sheet('dark', (s, t) => [(s - 0.5) * L, H, (0.5 - t) * D], Math.round(L / 2), 2, { w: L, d: D, tone: 0.5, spread: 0 });
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * (L - 0.3);
      for (const side of long ? ['n', 's'] : ['e', 'w']) take(R, side, x * (side === 's' || side === 'w' ? -1 : 1), 0.5, H - 2.3, 99);
      f.block('dark', [x, H - 0.25, 0], [0.34, 0.5, D], FLAT, { bevel: 0.05, tone: 0.45 });
      for (const k of [-1, 1]) {
        // carved braces down to corbels on the walls
        f.tube('dark', Array.from({ length: 8 }, (_, j) => { const a = (j / 7) * T; return [x, H - 0.45 - 1.5 * (1 - Math.sin(a)), k * (D / 2 - 0.12 - 1.7 * (1 - Math.cos(a)))]; }), 0.12, 6, { tone: 0.48 });
        f.block('stone', [x, H - 2.05, k * (D / 2 - 0.14)], [0.36, 0.34, 0.32], FLAT, { bevel: 0.08, tone: 0.45 });
        f.stone('brass', [x, H - 0.52, k * D * 0.24], [0.22, 0.2, 0.22], FLAT, { n: 2, round: 0.9, rough: 0, tone: tint(GILT, 0.8) });
      }
    }
    for (let j = 1; j < 6; j++) f.block('dark', [0, H - 0.09, (j / 6 - 0.5) * D], [L, 0.16, 0.16], FLAT, { bevel: 0.03, tone: 0.5 });
  });
}
// notes a stretch of a wall as taken between two heights, and whether one is still free
const take = (R, side, u, w, y0, y1) => R.taken[side].push([u - w / 2, u + w / 2, y0, y1]);
const free = (R, side, u, w, y0, y1) => Math.abs(u) + w / 2 < R.walls[side].W / 2 - 0.08 && !R.taken[side].some(([a, b, lo, hi]) => u + w / 2 > a && u - w / 2 < b && y1 > lo && y0 < hi);
// the clear stretches of a wall between two heights, as [middle, width], widest first
function clear(R, side, y0 = 0, y1 = 2.2, least = 0.8) {
  const W = R.walls[side].W;
  let runs = [[-W / 2 + 0.12, W / 2 - 0.12]];
  for (const [p, q, lo, hi] of R.taken[side]) if (y1 > lo && y0 < hi) runs = runs.flatMap(([a, b]) => (p >= b || q <= a ? [[a, b]] : [[a, p], [q, b]].filter(([s, t]) => t - s > least)));
  return runs.filter(([a, b]) => b - a > least).map(([a, b]) => [(a + b) / 2, b - a]).sort((a, b) => b[1] - a[1]);
}
// the walls, ceiling and floor of a room, its windows, doors and hangings; returns what the furnishing needs
// the room last built
let shown = null;
function shell(f, q, { bays = null, skirt = true, curtain = true, piers = true, top = true, floor = true, extra = null } = {}) {
  const P = doneAs(q);
  const [walls, holes] = [K.wallsOf(q), K.holesOf(q)];
  extra?.(holes);
  const H = q.high;
  if (floor) floorOf(f, q, P);
  const tall = P.tall ?? 1.25;
  const taken = { n: [], s: [], e: [], w: [] };
  const R = { P, walls, holes, taken, tall: skirt ? tall : 0, cx: (q.x0 + q.x1) / 2, cz: (q.z0 + q.z1) / 2, w: q.x1 - q.x0 - 0.6, d: q.z1 - q.z0 - 0.6, y: q.y, H };
  const stone = P.wall === 'ashlar';
  for (const side of ['n', 's', 'e', 'w']) {
    const { p, ry, W } = walls[side];
    f.within(p, [0, ry, 0], () => {
      const list = holes[side];
      K.skin(f, P.wall, W, 0, H, list, { tone: P.tone });
      if (skirt) K.panelling(f, W, list, { high: tall, tone: stone ? 0.4 : 0.52 });
      if (P.top !== 'vault' && top) K.cornice(f, W, H, { tone: 0.34 });
      for (const h of list) {
        if (h.what === 'window') {
          K.reveal(f, 'stone', h, 0.6, { tone: 0.5 });
          K.glass(f, h, { colour: 'nightglass' });
          K.mould(f, 'stone', h, 0.08, 0.16, 0.1, { tone: 0.6 });
          // some are nailed up, and there the curtains are gone
          const shut = !h.open && curtain && (h.n * 7) % 9 === 3;
          if (shut) D.boards(f, h);
          else if (curtain) K.curtains(f, h, P.dye);
          take(R, side, h.u, h.w + (curtain ? 1.9 : 0.6), curtain ? Math.max(0, h.y - 1) : h.y - 0.3, h.y + h.h + 0.6);
        } else {
          K.reveal(f, 'stone', h, 0.31, { tone: 0.5 });
          // each room lays its own half of the doorway's floor
          K.threshold(f, h, 0.315, { lift: h.d?.a === q.id ? 0.014 : 0.011 });
          if (h.what !== 'arch' || !h.flat) K.mould(f, h.what === 'door' ? 'dark' : 'stone', h, 0.095, 0.21, 0.12, { back: true, tone: h.what === 'door' ? 0.6 : 0.65 });
          if (h.what === 'look' || h.d?.rail) h.d.b === q.id && f.within([h.u, h.y, -0.3], FLAT, () => h.d.rail || G.balusters(f, h.w - 0.06, { tone: 0.55 }));
          take(R, side, h.u, h.w + 0.75, Math.max(0, h.y - 0.25), h.y + h.h + 0.35);
        }
      }
    });
    if (P.top !== 'vault') take(R, side, 0, W, H - 0.5, 99);
  }
  const long = Math.max(q.x1 - q.x0, q.z1 - q.z0);
  const short = Math.min(q.x1 - q.x0, q.z1 - q.z0);
  if (top && P.top === 'vault') {
    const n = bays ?? Math.max(1, Math.round(long / Math.min(short, 9)));
    K.vault(f, q, q.y + H - P.rise, P.rise, { bays: n, tone: stone ? 0.34 : 0.3 });
    // how low the vault comes on each wall, step by step out from where it springs
    const along = q.x1 - q.x0 > q.z1 - q.z0 ? 'ns' : 'ew';
    for (const side of 'nsew') f.within(walls[side].p, [0, walls[side].ry, 0], () => K.overVault(f, 'ashlar', walls[side].W, holes[side].filter((h) => h.what !== 'window'), { y0: H - P.rise, rise: P.rise, bays: along.includes(side) ? n : 1, tone: 0.5 }));
    for (const side of 'nsew') {
      const m = along.includes(side) ? n : 1;
      const W = walls[side].W;
      const far = [0, 0.03, 0.08, 0.16, 0.28, 0.5];
      for (let i = 0; i <= m; i++) for (let j = 1; j < far.length; j++) take(R, side, (i / m - 0.5) * W, (2 * far[j] * W) / m, H - P.rise * (1 - K.point(1 - 2 * far[j - 1])) - 0.4, 99);
    }
    if (piers) pillars(f, q, R, n, H - P.rise, stone ? 0.55 : 0.45);
  } else if (top && P.top === 'coffers') K.coffers(f, q, H, { shade: 0.24, tone: 0.42 });
  else if (top && P.top === 'beams') beams(f, q, H, R);
  else if (top) f.sheet('stone', (s, t) => [mix(q.x0, q.x1, s), q.y + H, mix(q.z1, q.z0, t)], 3, 3, { w: 10, d: 10, tone: 0.3, spread: 0 });
  // webs under its corners
  const y = q.y + (P.top === 'vault' ? H - P.rise - 0.1 : H - 0.5);
  for (const [i, [x, z, sx, sz]] of [[q.x0, q.z0, 1, 1], [q.x1, q.z0, -1, 1], [q.x0, q.z1, 1, -1], [q.x1, q.z1, -1, -1]].entries()) {
    const size = (0.8 + 0.9 * f.r()) * (q.kind === 'corridor' ? 0.6 : 1);
    D.web(f, [x + sx * 0.32, y, z + sz * 0.32], sx, sz, size);
    // a rag of it from wall to wall lower down, in every other corner
    if ((i + q.n) % 2 && q.kind !== 'corridor') { const l = 0.9 + 0.8 * f.r(); const h = Math.min(y - 0.9 * size, q.y + 3.6); for (const [side, at] of [[sz > 0 ? 'n' : 's', x + sx * (0.3 + l / 2)], [sx > 0 ? 'w' : 'e', z + sz * (0.3 + l / 2)]]) take(R, side, walls[side].u(at), l + 0.4, h - q.y - 1, h - q.y + 0.2); rag(f, [x + sx * (0.32 + l), h, z + sz * 0.33], [x + sx * 0.33, h - 0.2, z + sz * (0.32 + l)], 0.5); }
    for (const [side, at] of [[sz > 0 ? 'n' : 's', x + sx * 0.3], [sx > 0 ? 'w' : 'e', z + sz * 0.3]]) take(R, side, walls[side].u(at), 2.1 * size, y - q.y - 1.25 * size, 99);
  }
  // and in the crook of every other shaft of a narrow room
  if (q.kind === 'corridor' && P.top === 'vault') {
    const n = bays ?? Math.max(1, Math.round(long / Math.min(short, 9)));
    for (let i = 1; i < n; i++) { const k = i % 2 ? 1 : -1; const v = (i / n) * long; q.x1 - q.x0 > q.z1 - q.z0 ? D.web(f, [q.x0 + v + 0.2 * k, y, (k > 0 ? q.z0 : q.z1) + 0.32 * k], k, k, 0.55) : D.web(f, [(k > 0 ? q.x0 : q.x1) + 0.32 * k, y, q.z0 + v + 0.2 * k], k, k, 0.55); }
  }
  shown = R;
  return R;
}
// a clustered shaft under each springing of the vault
function pillars(f, q, R, n, h, tone) {
  for (const side of q.x1 - q.x0 > q.z1 - q.z0 ? ['n', 's'] : ['e', 'w']) {
    const { p, ry, W } = R.walls[side];
    f.within(p, [0, ry, 0], () => {
      for (let i = 0; i <= n; i++) {
        const u = Math.min(W / 2 - 0.12, Math.max(-W / 2 + 0.12, (i / n - 0.5) * (W - 0.02)));
        const hit = R.holes[side].filter((o) => Math.abs(u - o.u) < o.w / 2 + 0.22);
        const over = hit.length ? Math.max(...hit.map((o) => o.y + o.h)) + 0.25 : 0;
        if (over < h - 0.5) (K.pilaster(f, u, h, { tone, from: over, rad: 0.1 }), take(R, side, u, 0.62, over, h));
      }
    });
  }
}

// stands a piece at (x, z) in the room, facing ry, and bars w × d of floor under it
function put(f, R, x, z, ry, w, d, build, y = 0) {
  f.within([R.cx + x, R.y + y, R.cz + z], [0, ry, 0], () => {
    build();
    if (w) f.mark('solid', FLAT, { w, d, high: 1.1 + y });
  });
}
// the same against a wall of the room, u along it and h high, where nothing else is, its wings span wide; false if there is no room
function lean(f, R, side, u, w, d, build, h = 2.05, span = w) {
  const { p, ry } = R.walls[side];
  if (!free(R, side, u, w, 0, h)) return false;
  take(R, side, u, span + 0.12, 0, h);
  // in a corner it stands before the end of the next wall too
  if (R.walls[side].W / 2 - Math.abs(u) - w / 2 < 0.7) {
    const next = { w: 'sn', e: 'ns', n: 'we', s: 'ew' }[side][u > 0 ? 1 : 0];
    take(R, next, R.walls[next].u(side === 'e' || side === 'w' ? p[0] : p[2]), 2 * (Math.max(d, span - 0.2) + 0.45), 0, h);
  }
  f.within(p, [0, ry, 0], () => f.within([u, 0, 0], FLAT, () => {
    build();
    if (d) f.within([0, 0, d / 2], FLAT, () => f.mark('solid', FLAT, { w, d, high: 1.1 }));
  }));
  return true;
}
// builds in a wall's own frame, on the panelling if it is that low
const onWall = (f, R, side, build) => { const { p, ry } = R.walls[side]; f.within(p, [0, ry, 0], build); };
const out = (R, y0) => (y0 < R.tall + 0.04 ? 0.06 : 0);
// sconces along the walls wherever there is room between things, every one of them burning
function sconces(f, R, sides, { y = 2.3, gap = 3.1, most = 5 } = {}) {
  for (const side of sides) {
    let n = 0;
    for (const [u, w] of clear(R, side, y - 0.32, y + 0.62, 0.6)) {
      const m = Math.max(1, Math.round(w / gap));
      for (let i = 0; i < m && n < most; i++) {
        const x = u + ((i + 0.5) / m - 0.5) * w;
        onWall(f, R, side, () => K.sconce(f, x, y, { z: out(R, y - 0.3) }));
        take(R, side, x, 0.7, y - 0.34, y + 0.7);
        n++;
      }
    }
  }
}
// pictures hung in what is left of the walls, some of them crooked
let pictures = 0;
function hangings(f, R, sides, { y = 2.5, most = 3, big = 1 } = {}) {
  const half = 0.92 * big;
  for (const side of sides) {
    let n = 0;
    for (const [u, w] of clear(R, side, y - half, y + half, 0.95)) {
      const m = Math.max(1, Math.floor(w / (2.2 * big)));
      for (let i = 0; i < m && n < most; i++) {
        const ratio = [1.36, 0.72, 1][pictures % 3];
        const wide = Math.min((w / m) * 0.66, [1.15, 1.75, 1.35][pictures % 3] * big, (1.62 * big) / ratio);
        const x = u + ((i + 0.5) / m - 0.5) * w;
        const askew = pictures % 4 === 1 ? 0.07 * (pictures % 8 > 3 ? 1 : -1) : 0;
        onWall(f, R, side, () => K.painting(f, x, y, wide, wide * ratio, pictures++ % 12, { askew, z: 0.02 + out(R, y - half) }));
        take(R, side, x, wide + 0.3, y - half, y + half);
        n++;
      }
    }
  }
}
// long torn cloths, all but black, in the clear stretches of a wall
function palls(f, R, sides, { y = 5, l = 2.8, w = 1.1, most = 2 } = {}) {
  for (const side of sides) for (const [u, wide] of clear(R, side, y - l, y + 0.1, w + 0.3).slice(0, most)) {
    if (wide > 0) onWall(f, R, side, () => D.pall(f, u, y, w, l, R.P.dye));
    take(R, side, u, w + 0.2, y - l, y + 0.1);
  }
}
// what the years and the dark have done to a room: claw marks and hanging paper
function ruin(f, R, i) {
  const sides = ['n', 'w', 'e', 's'];
  for (let j = 0; j < 4; j++) {
    const side = sides[(i + j) % 4];
    const papery = R.P.wall === 'damask';
    if (j < 2 && papery) {
      const y1 = Math.min(4.4, R.H - 1.6);
      const spot = clear(R, side, y1 - 1.7, y1 + 0.05, 0.62)[0];
      if (!spot) continue;
      const u = spot[0] + (spot[1] / 2 - 0.36) * (j ? 1 : -1);
      onWall(f, R, side, () => D.peel(f, u, y1, 0.56, 1.1 + 0.4 * f.r(), tint(R.P.tone, 0.3)));
      take(R, side, u, 0.62, y1 - 1.7, y1 + 0.05);
    } else if (j === 2) {
      const spot = clear(R, side, 1.35, 2.5, 0.75).at(-1);
      if (!spot) continue;
      onWall(f, R, side, () => D.claws(f, spot[0], 1.95, 1.05, i % 2 ? 1 : -1));
      take(R, side, spot[0], 0.7, 1.35, 2.5);
    }
  }
}
// guards, clocks, statues or flowers in the corners and between windows
function corners(f, R, list) {
  const spots = ['w', 'e'].flatMap((side) => [-1, 1].map((k) => [side, k * (R.walls[side].W / 2 - 0.62)]));
  spots.forEach(([side, u], i) => { const what = list[i % list.length]; if (what) lean(f, R, side, u, ...what); });
}
const guard = (f, arm = 1) => [0.8, 0.7, () => f.within([0, 0, 0.36], FLAT, () => G.armour(f, { arm })), 2.6];
const flowers = (f, k = 1) => [0.55, 0.55, () => f.within([0, 0, 0.3], FLAT, () => (G.round(f, 0.26, 0.86, { marble: true, tone: 0.45 }), G.vase(f, 0.87, { dead: k > 0 }))), 2.1];
const standing = (f, h = 1.7, o = {}) => [0.95, 0.95, () => f.within([0, 0, 0.5], FLAT, () => G.statue(f, h, { tone: 0.6, ...o })), h * 1.25 + 1, o.wings ? h * 1.15 : 0.95];
const ticking = (f) => [0.6, 0.36, () => clock(f, [0, 0, 0.18], FLAT), 2.3];
const shelf = (f) => [1.3, 0.36, () => bookcase(f, [0, 0, 0.18], FLAT, 0.9), 2.3];
// candles of every height standing in their own wax, with a skull or two among them
const burning = (f, skulls = 1) => [0.9, 0.7, () => f.within([0, 0, 0.36], FLAT, () => D.pool(f, FLAT, { n: 7, r: 0.27, skulls })), 0.8];
// a chair or a settee under its dust sheet
const covered = (f, w = 0.8) => [w + 0.1, 0.8, () => f.within([0, 0, 0.42], FLAT, () => D.shroud(f, w, 0.72, 1.1)), 1.2];
// a coffin set up on trestles
const laid = (f, lid) => () => { for (const z of [-0.62, 0.62]) f.within([0, 0, z], FLAT, () => { f.block('dark', [0, 0.5, 0], [0.86, 0.09, 0.1], FLAT, { bevel: 0.015, tone: 0.45 }); for (const a of [-1, 1]) for (const b of [-1, 1]) f.tube('dark', [[a * 0.36, 0.48, 0], [a * 0.44, 0, b * 0.24]], 0.03, 5, { tone: 0.45 }); }); f.within([0, 0.52, 0], FLAT, () => D.coffin(f, { lid })); };
// a fire in the clearest wall, with a picture over it
function fireside(f, R, sides, { w = 2.0, high = 0, tone = 0.3 } = {}) {
  const top = high || 3.6;
  const spots = sides.flatMap((side) => clear(R, side, 0, Math.min(top, 3.4), w + 1.0).map(([u, l]) => [side, u, l])).sort((a, b) => b[2] - a[2]);
  if (!spots.length) return null;
  const [side, u] = spots[0];
  const { p, ry } = R.walls[side];
  f.within(p, [0, ry, 0], () => f.within([u, 0, 0], FLAT, () => {
    G.hearth(f, { w, high, tone });
    if (!high) K.painting(f, 0, 2.68, w * 0.66, w * 0.66, pictures++ % 12, { z: 0.02 + out(R, 2) });
    // skulls and stubs of candle on the shelf
    for (const [i, x] of [-0.42, -0.2, 0.36].entries()) i === 1 ? K.candle(f, [x * w, 1.65, 0.3], 0.2, 0.024, false) : D.skull(f, [x * w, 1.65, 0.3], f.jit(0.5), { s: 0.19, lit: i === 0 });
    f.within([0, 0, 0.42], FLAT, () => f.mark('solid', FLAT, { w: w + 0.9, d: 0.9, high: 1.6 }));
  }));
  take(R, side, u, w + 1.25, 0, high || 1.75);
  if (!high) take(R, side, u, w * 0.66 + 0.3, 1.75, 3.5);
  // where it is in the room, and which way it looks
  const [c, s] = [Math.cos(ry), Math.sin(ry)];
  return { x: p[0] - R.cx + u * c, z: p[2] - R.cz - u * s, ry, side };
}
// a spot a way out from a hearth, l metres before it and u across
const before = (h, l, u = 0) => [h.x + l * Math.sin(h.ry) + u * Math.cos(h.ry), h.z + l * Math.cos(h.ry) - u * Math.sin(h.ry)];
const lamp = (f, R, x, y, z, power, reach) => f.mark('lamp', [R.cx + x, R.y + y, R.cz + z], { power, reach });

// ---- each kind ----

const BUILD = {
  hall(f, q) {
    const R = shell(f, q, { bays: 2, skirt: true, extra: (h) => h.s.forEach((o) => o.what === 'out' && (o.front = true)) });
    const g = GRAND;
    const y = R.y;
    // the grand stair: a flight up the middle, a landing, and two more to the floor above
    const flight = (x, w, z0, z1, y0, rise, carpet) => {
      const n = Math.round(rise / 0.175);
      for (let i = 0; i < n; i++) {
        const [za, zb] = [mix(z0, z1, i / n), mix(z0, z1, (i + 1) / n)];
        const top = y0 + ((i + 1) * rise) / n;
        f.block('marble', [x, (y0 - 0.02 + top) / 2 - (carpet ? 0 : 0), (za + zb) / 2], [w, top - y0 + 0.02, Math.abs(zb - za) + 0.03], FLAT, { bevel: 0.015, tone: 0.3 });
        K.ground(f, 'velvet', [x - w * 0.3, x + w * 0.3, Math.min(za, zb), Math.max(za, zb)], top + 0.012, { tone: R.P.dye });
        f.sheet('velvet', (s, t) => [x + (s - 0.5) * 0.6 * w, mix(top + 0.012, top - rise / n + 0.01, t), za + 0.03], 1, 1, { w, d: 0.2, tone: tint(R.P.dye, 0.8), spread: 0 });
        f.tube('brass', [[x - w * 0.33, top - rise / n + 0.03, za + 0.04], [x + w * 0.33, top - rise / n + 0.03, za + 0.04]], 0.014, 6, { tone: GILT });
      }
    };
    flight(0, 2 * g.x, g.z0, g.z1, y, g.rise, true);
    // the landing: dressed stone to front and back under a marble edge, a way through beneath it on the left, the cellar's door on the right
    const way = { ...UNDER, u: UNDER.x, y: 0 };
    for (const [z, k] of [[g.z1, 1], [g.back, -1]]) f.within([0, y, z], [0, k > 0 ? 0 : Math.PI, 0], () => {
      const o = { ...way, u: k * way.u };
      K.skin(f, 'ashlar', 19.36, 0, g.rise - 0.28, [o], { tone: 0.62, cell: 1.1 });
      K.mould(f, 'stone', o, 0.1, 0.22, 0.14, { tone: 0.62 });
      for (const [a, b] of k > 0 ? [[-9.65, o.u - o.w / 2 - 0.3], [o.u + o.w / 2 + 0.3, -g.x], [g.x, HATCH.x - 1.1], [HATCH.x + 1.1, 9.65]] : [[-9.65, o.u - o.w / 2 - 0.3], [o.u + o.w / 2 + 0.3, 9.65]]) {
        f.block('stone', [(a + b) / 2, 0.14, 0.05], [b - a, 0.28, 0.12], FLAT, { bevel: 0.03, tone: 0.5 });
        f.block('stone', [(a + b) / 2, g.rise - 0.4, 0.04], [b - a, 0.12, 0.1], FLAT, { bevel: 0.03, tone: 0.55 });
      }
      for (const u of k > 0 ? [-9.4, -4.0, 3.6, 9.4] : [-9.4, -3.6, 0, 3.6, 9.4]) K.pilaster(f, u, g.rise - 0.3, { tone: 0.55, rad: 0.075 });
    });
    // the sides of the flight up to it, of the same stone
    for (const k of [-1, 1]) f.within([k * g.x, y, 0], [0, k * T, 0], () => f.tablet('ashlar', k > 0 ? [[-g.z0 + 0.3, 0], [-g.z1, 0], [-g.z1, g.rise - 0.22]] : [[g.z1, 0], [g.z0 - 0.3, 0], [g.z1, g.rise - 0.22]], 0.03, { z: 0.03, bevel: 0.004, tone: 0.6 }));
    f.within([0, y, g.z1], FLAT, () => K.reveal(f, 'ashlar', way, g.z1 - g.back, { tone: 0.5 }));
    f.block('marble', [0, y + g.rise - 0.15, (g.z1 + g.back) / 2], [19.36, 0.3, g.z1 - g.back + 0.16], FLAT, { bevel: 0.05, tone: 0.3 });
    // a small light in it, and one at each side of its mouth
    f.mark('lamp', [UNDER.x, y + 1.9, (g.z1 + g.back) / 2], { power: 0.3, reach: 3.4 });
    f.within([UNDER.x, y, g.z1], FLAT, () => { for (const s of [-1, 1]) K.sconce(f, s * 1.45, 1.75, { power: 0.26, within: true }); });
    f.within([UNDER.x - UNDER.w / 2, y, (g.z1 + g.back) / 2], [0, Math.PI / 2, 0], () => K.sconce(f, 0, 1.7, { power: 0.2, within: true }));
    K.carpet(f, [-9, 9, g.back + 0.35, g.z1 - 0.35], y + g.rise, R.P.dye);
    for (const k of [-1, 1]) {
      flight((k * (g.x0 + g.x1)) / 2, g.x1 - g.x0, g.back, 8, y + g.rise, g.rise, true);
      // what carries the upper flights, arched
      const under = { u: 0, y: 0, w: 3, h: 2.4 };
      for (const z of [g.back - 1.4]) void z;
      // railings that climb with the steps
      const climb = (x, z0, z1, y0, rise) => {
        const n = Math.round(Math.abs(z1 - z0) / 0.27);
        f.along([x, y0 + rise / 2 + 0.92, (z0 + z1) / 2], [0, rise, z1 - z0], () => f.block('marble', FLAT, [0.24, Math.hypot(rise, z1 - z0) + 0.1, 0.1], FLAT, { bevel: 0.03, tone: 0.7 }));
        for (let i = 0; i < n; i++) { const [z, h] = [mix(z0, z1, (i + 0.5) / n), y0 + (rise * (i + 0.5)) / n]; f.tube('marble', [0.02, 0.2, 0.36, 0.6, 0.86].map((v) => [x, h + v, z]), [0.06, 0.075, 0.045, 0.03, 0.055], 6, { cap: false, tone: 0.7 }); }
      };
      climb(k * g.x, g.z0, g.z1, y, g.rise);
      for (const x of [g.x0, g.x1]) climb(k * x, g.back, 8, y + g.rise, g.rise);
      f.within([(k * (g.x + 9.65)) / 2, y + g.rise, g.z1], FLAT, () => G.balusters(f, 9.65 - g.x, { tone: 0.7 }));
      f.within([k * 9.05, y + g.rise, g.back], FLAT, () => G.balusters(f, 1.2, { tone: 0.7 }));
      f.within([k * 9.2, y + 7, 8.1], FLAT, () => G.balusters(f, 1.2, { tone: 0.7 }));
      // a lamp bearer at the stair's foot
      f.within([k * (g.x + 0.35), y, g.z0 + 0.5], [0, 0, 0], () => { G.statue(f, 1.5, { foot: 1.0, tone: 0.5, holds: 'fire', wings: true }); f.mark('solid', FLAT, { w: 1, d: 1, high: 3 }); });
      // candles run down on the steps' ends and along the landing
      for (const i of [1, 4, 8, 12, 16]) f.within([k * (g.x - 0.3), y + ((i + 1) * g.rise) / 20, mix(g.z0, g.z1, (i + 0.5) / 20)], FLAT, () => D.pool(f, FLAT, { n: 3, r: 0.09, power: i % 8 ? 0 : 0.24 }));
      f.within([k * 8.9, y + g.rise, 14.8], FLAT, () => D.pool(f, FLAT, { n: 9, r: 0.34, skulls: 2 }));
      // somebody was left hanging in the dark up there
      f.within([k * 6.4, y, 23.4], FLAT, () => D.gibbet(f, 11.9, 1.9, 3.6));
      f.within([k * 2.6, y, 25.4], FLAT, () => D.pool(f, FLAT, { n: 6, r: 0.24, skulls: 1 }));
    }
    f.within([0, y + g.rise, g.back], FLAT, () => G.balusters(f, 2 * g.x0, { tone: 0.7 }));
    f.within([0, y + 7, 8.1], FLAT, () => G.balusters(f, 2 * g.x0, { tone: 0.7 }));
    // the way through under the landing, vaulted low
    for (const x of [-9.3, -3.4, 3.4, 9.3]) for (const z of [8.5, 12.4]) f.tube('marble', [0, 0.15, 0.25, 2.7, 2.9, 3.1].map((v) => [x, y + v, z]), [0.4, 0.4, 0.26, 0.24, 0.36, 0.4], 12, { cap: false, tone: 0.34 });
    // the door to the cellar in the landing's front
    hatch(f);
    K.chandelier(f, [0, y + 6.4, 21.5], y + 12.8, 2.2, { tiers: 3, n: 16, power: 0.7 });
    K.carpet(f, [-1.7, 1.7, g.z0 + 0.2, 27.6], y, R.P.dye);
    for (const k of [-1, 1]) { f.within([k * 8.6, y, 9.1], FLAT, () => D.pool(f, FLAT, { n: 6, r: 0.24, skulls: 1 })); }
    for (const side of ['e', 'w']) {
      const m = side === 'e' ? 1 : -1;
      // the stair climbs along the back half of this wall
      take(R, side, m * -7.8, 4.6, 0, 8);
      take(R, side, m * -4, 3.2, 0, 4.7);
      lean(f, R, side, m * 7.6, ...guard(f, -m));
      lean(f, R, side, m * 4.6, ...covered(f, 2));
      lean(f, R, side, m * 2, ...guard(f, m));
    }
    for (const k of [-1, 1]) lean(f, R, 's', k * 5.9, ...standing(f, 2, { wings: true }));
    sconces(f, R, ['e', 'w', 's'], { y: 3 });
    hangings(f, R, ['e', 'w'], { y: 6.1, big: 1.7, most: 3 });
    ruin(f, R, 1);
  },
  corridor(f, q) {
    const R = shell(f, q, { bays: Math.round((q.x1 - q.x0) / 5), skirt: true });
    K.carpet(f, [q.x0 + 0.3, q.x1 - 0.3, 4.55, 6.45], q.y, R.P.dye);
    const long = q.x1 - q.x0 > 30;
    const n = long ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * R.w;
      // only some still burn
      K.chandelier(f, [R.cx + x, R.y + 3.7, R.cz], R.y + R.H - 0.1, 0.55, { tiers: 1, n: 6, power: (i + q.n) % 2 ? 0.3 : 0 });
    }
    // armour, flowers and settles along the walls
    let i = q.floor;
    for (const side of ['n', 's']) for (const [u, w] of clear(R, side, 2)) {
      const m = Math.max(1, Math.floor(w / 3.4));
      for (let j = 0; j < m; j++) {
        const what = [guard(f, 1), flowers(f), covered(f, 1.6), standing(f, 1.5, { wings: true }), burning(f, 1), ticking(f), guard(f, -1)][i++ % 7];
        lean(f, R, side, u + ((j + 0.5) / m - 0.5) * w, ...what);
      }
    }
    sconces(f, R, ['n', 's'], { y: 2.2, gap: 3.6, most: long ? 9 : 3 });
    hangings(f, R, ['n', 's'], { y: 2.45, most: 9, big: 0.8 });
    ruin(f, R, q.n);
  },
  stairs(f, q) {
    const R = shell(f, q, { skirt: true, curtain: false });
    const k = Math.sign(q.x0);
    // in the tower's own metres: u out from the corridor, v across
    f.within([k * 56, 0, q.z0], [0, 0, 0], () => {
      const X = (u) => k * u;
      const steps = (u0, u1, v0, v1, y0) => {
        const n = 20;
        for (let i = 0; i < n; i++) {
          const [a, b] = [mix(u0, u1, i / n), mix(u0, u1, (i + 1) / n)];
          const top = y0 + ((i + 1) * 3.5) / n;
          f.block('stone', [X((a + b) / 2), top - 0.12, (v0 + v1) / 2], [Math.abs(b - a) + 0.03, 0.26, v1 - v0], FLAT, { bevel: 0.015, tone: 0.7 });
          K.ground(f, 'velvet', [Math.min(X(a), X(b)), Math.max(X(a), X(b)), v0 + 0.6, v1 - 0.6], top + 0.014, { tone: R.P.dye });
        }
        // its underside
        f.sheet('stone', (s, t) => [X(mix(u0, u1, s)), y0 - 0.12 + 3.5 * s - 0.08, k * (u1 - u0) > 0 ? mix(v1, v0, t) : mix(v0, v1, t)], 4, 1, { w: 6, d: 2.5, tone: 0.5, spread: 0 });
      };
      const rail = (u0, y0, u1, y1, v) => {
        const n = Math.round(Math.abs(u1 - u0) / 0.3) || 1;
        f.along([X((u0 + u1) / 2), (y0 + y1) / 2 + 0.95, v], [X(u1 - u0), y1 - y0, 0], () => f.block('dark', FLAT, [0.12, Math.hypot(u1 - u0, y1 - y0) + 0.1, 0.09], FLAT, { bevel: 0.03, tone: 0.8 }));
        for (let i = 0; i < n; i++) { const [u, y] = [mix(u0, u1, (i + 0.5) / n), mix(y0, y1, (i + 0.5) / n)]; f.tube('iron', [[X(u), y, v], [X(u), y + 0.92, v]], 0.016, 5, { tone: 1.7 }); if (i % 3 === 1) f.sweep('iron', ring(0.09, 10).map(([a, b]) => [X(u) + a, y + 0.5 + b, v]), 0.018, 0.018, [0, 0, 1], { closed: true, back: true, tone: 1.7 }); }
      };
      for (const y of FLOORS.slice(0, 2)) {
        steps(DOG.strip, DOG.turn, 10 - DOG.wide, 9.7, y);
        steps(DOG.turn, DOG.strip, 0.3, DOG.wide, y + 3.5);
        rail(DOG.strip, y + 0.1, DOG.turn, y + 3.6, 10 - DOG.wide);
        rail(DOG.turn, y + 3.6, DOG.strip, y + 7.1, DOG.wide);
        f.block('stone', [X((DOG.turn + 9.7) / 2), y + 3.5 - 0.13, 5], [9.7 - DOG.turn, 0.26, 9.4], FLAT, { bevel: 0.02, tone: 0.6 });
        f.within([X(DOG.turn), y + 3.5, 5], [0, T, 0], () => G.balusters(f, 10 - 2 * DOG.wide, { kind: 'stone', tone: 0.7 }));
        f.block('stone', [X(DOG.strip / 2), y + 7 - 0.13, 5], [DOG.strip, 0.26, 9.4], FLAT, { bevel: 0.02, tone: 0.6 });
        f.within([X(DOG.strip), y + 7, 5], [0, T, 0], () => G.balusters(f, 10 - 2 * DOG.wide, { kind: 'stone', tone: 0.7 }));
      }
      f.within([X(DOG.strip), FLOORS[2], 10 - DOG.wide / 2 - 0.1], [0, T, 0], () => G.balusters(f, DOG.wide, { kind: 'stone', tone: 0.45 }));
      // something hangs down the middle of the well
      f.within([X(5), FLOORS[0], 5], FLAT, () => D.gibbet(f, 19.6, 1.9, 5.2));
      for (const [u, y, v] of [[1.2, 0, 0.8], [9, 3.5, 5], [1, 7, 5], [9, 10.5, 5], [1, 14, 4.2]]) f.within([X(u), FLOORS[0] + y, v], FLAT, () => D.pool(f, FLAT, { n: 6, r: 0.22, skulls: 1, power: 0.3, reach: 3 }));
      K.chandelier(f, [X(5), 11.5, 5], 21, 1.0, { tiers: 3, n: 10 });
    });
    for (const [side, y] of [['n', 2.4], ['s', 5.9], ['n', 9.4], ['s', 12.9], ['n', 16.6]]) if (free(R, side, 0, 0.8, y - 0.4, y + 0.7)) onWall(f, R, side, () => K.sconce(f, 0, y, {}));
  },
  throne(f, q) {
    const R = shell(f, q, { bays: 5 });
    const S = DAIS;
    for (let i = 0; i < S.steps; i++) f.block('marble', [0, q.y + S.high * (i + 0.5) / S.steps, (q.z0 + S.z - i * S.tread) / 2], [2 * (S.x - i * 0.35), S.high / S.steps, S.z - i * S.tread - q.z0], FLAT, { bevel: 0.025, tone: i % 2 ? 0.12 : 0.34 });
    const back = q.z0 + 2.6;
    K.carpet(f, [-1.7, 1.7, S.z + 0.05, q.z1 - 0.4], q.y, R.P.dye);
    K.carpet(f, [-1.9, 1.9, q.z0 + 1, S.z - S.steps * S.tread], q.y + S.high, R.P.dye);
    f.within([0, q.y + S.high, back], FLAT, () => {
      f.within([0, 0, 0], FLAT, () => G.throne(f, DYE.blood), 1.25);
      f.within([0, 0, -1.2], FLAT, () => G.canopy(f, 6.6, 3.4, DYE.blood));
      f.mark('solid', FLAT, { w: 2, d: 1.8, high: 3 });
      // skulls heaped at its feet, ravens on its shoulders
      for (let i = 0; i < 22; i++) { const [a, r] = [f.r() * Math.PI, 1.25 + 0.75 * f.r()]; if (Math.abs(r * Math.cos(a)) > 0.75) { if (i > 15) D.skull(f, [r * Math.cos(a) * 1.05 + 0.03, 0, 0.12 + r * Math.sin(a) * 0.7], f.jit(1.4), { tone: 0.8 }); D.skull(f, [r * Math.cos(a) * 1.05, i > 15 ? 0.15 : 0, 0.1 + r * Math.sin(a) * 0.7], f.jit(1.4), { tone: 0.8 + 0.3 * f.r(), lit: i % 6 === 0 }); } }
      D.raven(f, [-0.9, 5.4, -0.62], 0.6, 1.25);
    });
    for (const k of [-1, 1]) {
      f.within([k * 4.1, q.y + S.high, back + 0.4], FLAT, () => (G.bowl(f, 1.35, { power: 0.7 }), f.mark('solid', FLAT, { w: 0.9, d: 0.9, high: 2 })));
      // two rows of pillars down the room, banners between them
      for (let i = 0; i < 6; i++) {
        const z = q.z1 - 5.2 - i * 5.6;
        const x = k * 6.7;
        f.tube('stone', [0, 0.2, 0.35, 0.5, 7.9, 8.1, 8.5, 8.7].map((v) => [x, q.y + v, z]), [0.66, 0.66, 0.5, 0.38, 0.36, 0.5, 0.62, 0.66], 14, { cap: false, tone: 0.46 });
        for (let a = 0; a < 6; a++) f.tube('stone', [[x + 0.42 * Math.cos((a * TAU) / 6), q.y + 0.4, z + 0.42 * Math.sin((a * TAU) / 6)], [x + 0.4 * Math.cos((a * TAU) / 6), q.y + 8, z + 0.4 * Math.sin((a * TAU) / 6)]], 0.085, 6, { cap: false, tone: 0.5 });
        f.tube('brass', [[x, q.y + 8.05, z], [x, q.y + 8.2, z]], 0.56, 14, { cap: false, tone: GILT });
        // up into the vault
        f.block('stone', [x, q.y + 8.77, z], [1.5, 0.18, 1.5], FLAT, { bevel: 0.04, tone: 0.46 });
        f.tube('stone', [[x, q.y + 8.6, z], [x * 0.98, q.y + 10.6, z], [x * 0.9, (f.over([x * 0.9, q.y + 10.8, z]) ?? q.y + 12.4) + 0.05, z]], [0.34, 0.26, 0.2], 8, { cap: false, tone: 0.4 });
        f.within([x, q.y, z], FLAT, () => f.mark('solid', FLAT, { w: 1, d: 1, high: 9 }));
        if (i % 2 === 0) f.within([x - k * 0.72, q.y, z], FLAT, () => K.candelabrum(f, FLAT, 1.5, { arms: 6, spread: 0.3 }));
        else f.within([x - k * 0.75, q.y, z], FLAT, () => D.pool(f, FLAT, { n: 6, r: 0.22, skulls: 1 }));
      }
      f.within([k * 3.9, q.y, -13.6], FLAT, () => D.gibbet(f, 11.6, 1.9, 4.2));
    }
    for (const z of [-8, -21]) K.chandelier(f, [0, q.y + 6.6, z], q.y + 12.8, 1.9, { tiers: 3, n: 14, power: 0.6 });
    for (const side of ['e', 'w']) for (const [u, w] of clear(R, side, 0, 2.6, 1).slice(0, 6)) if (w > 1) lean(f, R, side, u, ...(u > 0 === (side === 'e') ? guard(f, side === 'e' ? 1 : -1) : standing(f, 1.8, { wings: true })));
    palls(f, R, ['e', 'w'], { y: 7.6, l: 4.4, w: 1.3, most: 4 });
    sconces(f, R, ['e', 'w'], { y: 3, gap: 4.5 });
    hangings(f, R, ['e', 'w'], { y: 4.2, most: 2, big: 1.4 });
  },
  ballroom(f, q) {
    const R = shell(f, q, { bays: 3 });
    // a star laid in the floor
    for (const [r, tone, n] of [[6.4, 0.3, 48], [6.0, 1.3, 48], [3.1, 0.3, 32], [2.8, 1.2, 32]]) f.tube('dark', [[R.cx, q.y + 0.004 * r * 0.1, R.cz], [R.cx, q.y + 0.006 + 0.001 * (7 - r), R.cz]], r, n, { tone, capTone: 1 });
    for (let i = 0; i < 16; i++) f.within([R.cx, q.y + 0.018, R.cz], [0, (i / 16) * TAU, 0], () => f.within(FLAT, [-T, 0, 0], () => f.tablet(i % 2 ? 'dark' : 'marble', [[0, 0], [0.42, 1.6], [0, i % 2 ? 4 : 5.6], [-0.42, 1.6]], 0.004, { z: 0.002, bevel: 0.0005, tone: i % 2 ? 0.25 : [0.4, 0.34, 0.28] })));
    // candles set out along its rays, and what they were lit for
    for (let i = 0; i < 8; i++) f.within([R.cx + 5.7 * Math.cos((i / 8) * TAU + 0.2), q.y + 0.012, R.cz + 5.7 * Math.sin((i / 8) * TAU + 0.2)], FLAT, () => D.pool(f, FLAT, { n: 5, r: 0.2, skulls: i % 2, power: 0.28, reach: 2.8 }));
    f.within([R.cx, q.y + 0.03, R.cz], [0, 0.5, 0], () => { laid(f, 'ajar')(); f.mark('solid', FLAT, { w: 1, d: 2.3, high: 1.2 }); });
    for (const [x, z, r] of [[0, 0, 2.3], [-7.6, -4.6, 1.3], [7.6, -4.6, 1.3], [-7.6, 4.6, 1.3], [7.6, 4.6, 1.3]]) K.chandelier(f, [R.cx + x, q.y + (r > 2 ? 6.2 : 7.4), R.cz + z], q.y + 12.6, r, { tiers: r > 2 ? 3 : 2, n: r > 2 ? 18 : 10, power: r > 2 ? 0.7 : 0.3 });
    corners(f, R, [standing(f, 2.1, { wings: true }), burning(f, 2), standing(f, 2.1, { wings: true }), burning(f, 1)]);
    // tall mirrors gone black and cracked between the windows, chairs under dust sheets below them
    for (const side of ['n', 's', 'e', 'w']) {
      for (const [u, w] of clear(R, side, 1.3, 5.9, 1.4)) {
        const m = Math.max(1, Math.floor(w / 3.4));
        for (let i = 0; i < m; i++) {
          const x = u + ((i + 0.5) / m - 0.5) * w;
          const o = { w: Math.min(1.5, (w / m) * 0.62), h: 4.1 };
          take(R, side, x, o.w + 0.5, 1.3, 5.9);
          onWall(f, R, side, () => f.within([x, 1.35, 0], FLAT, () => {
            f.tablet('puddle', K.outline(o), 0.03, { z: 0.06, bevel: 0.01, tone: 2 });
            D.mirror(f, o);
            f.sweep('brass', K.outline(o, 0.05).map(([a, b]) => [a, b, 0.02]), 0.15, 0.12, [0, 0, 1], { tone: GILT });
            f.stone('brass', [0, o.h + 0.22, 0.09], [0.5, 0.36, 0.14], FLAT, { n: 3, round: 0.9, rough: 0.12, tone: GILT });
          }));
        }
      }
      for (const [u, w] of clear(R, side, 0, 1.25)) { const m = Math.floor(w / 1.02); for (let i = 0; i < m; i++) if ((i + q.n) % 4 !== 3) lean(f, R, side, u + ((i + 0.5) / m - 0.5) * w, 0.72, 0.75, () => ((i + m) % 3 ? f.within([0, 0, 0.42], FLAT, () => D.shroud(f, 0.6, 0.62, 1.05)) : f.within([0, 0, 0.4], FLAT, () => G.seat(f, R.P.dye, { high: 1.05 }))), 1.2); }
    }
    // where the players sit
    const z = -R.d / 2 + 2.6;
    const far = Math.sign(R.cx);
    f.block('dark', [R.cx + far * 9.2, q.y + 0.15, R.cz + z], [5.4, 0.3, 3.6], FLAT, { bevel: 0.05, tone: 0.8 });
    f.within([R.cx + far * 9.2, q.y, R.cz + z], FLAT, () => f.mark('solid', FLAT, { w: 5.4, d: 3.6, high: 1.5 }));
    put(f, R, far * 9.9, z - 0.1, 0.4, 0, 0, () => G.piano(f), 0.3);
    put(f, R, far * 7.6, z - 0.6, 0.6, 0, 0, () => G.harp(f), 0.3);
    put(f, R, far * 7.4, z + 0.9, 0.5, 0, 0, () => (G.seat(f, R.P.dye), f.within([0.1, 0.02, 0.42], [0, 0, 0.2], () => G.cello(f))), 0.3);
    put(f, R, far * 8.4, z + 1.2, 0.3, 0, 0, () => G.stand(f), 0.3);
    sconces(f, R, ['e', 'w', 'n', 's'], { y: 2.6, most: 4 });
    ruin(f, R, q.n + 1);
  },
  banquet(f, q) {
    const R = shell(f, q);
    const long = R.w;
    const rows = R.d > 13.6 ? 2 : 2;
    for (let i = 0; i < rows; i++) {
      const z = (i - (rows - 1) / 2) * 5.2;
      put(f, R, 0, z, 0, long - 8.6, 3, () => G.feast(f, long - 10, 1.5, R.P.dye, { gap: 0.95, light: 1 }));
      for (const [j, x] of [-5, 5].entries()) K.chandelier(f, [R.cx + x, q.y + (q.high > 8 ? 4.6 : 3.6), R.cz + z], q.y + q.high - 0.4, 0.95, { tiers: 2, n: 10, power: (i + j) % 2 ? 0.36 : 0 });
    }
    const side = R.cx > 0 ? 'e' : 'w';
    fireside(f, R, [side, side === 'e' ? 'w' : 'e'], { w: 2.8, high: q.high - 1 });
    corners(f, R, [guard(f, 1), guard(f, -1)]);
    // meat hooks on a rail where the joints were hung
    for (const s of ['n', 's']) for (const [u, w] of clear(R, s, 0, 2, 2)) lean(f, R, s, u, Math.min(2.6, w - 0.2), 0.7, () => f.within([0, 0, 0.36], FLAT, () => { const l = Math.min(2.4, w - 0.4); G.board(f, l, 0.55, 0.95); for (let i = 0; i < 4; i++) G.dish(f, ((i + 0.5) / 4 - 0.5) * l, 0.96, 0, i); }));
    if (q.high > 8) palls(f, R, ['e', 'w'], { y: 7, l: 3.6, w: 1.3 });
    sconces(f, R, ['e', 'w', 'n', 's'], { y: 2.6, most: 4 });
    hangings(f, R, ['e', 'w', 'n', 's'], { y: 2.9, most: 2 });
    ruin(f, R, q.n);
  },
  dining(f, q) {
    const R = shell(f, q);
    const long = R.d > R.w;
    put(f, R, 0, 0.3, long ? T : 0, Math.max(R.w, R.d) - 4.6, 3, () => G.feast(f, Math.max(R.w, R.d) - 5.8, 1.45, R.P.dye, { gap: 0.86 }));
    K.carpet(f, [R.cx - 2.7, R.cx + 2.7, R.cz - R.d / 2 + 1.2, R.cz + R.d / 2 - 1], q.y, tint(R.P.dye, 0.8));
    K.chandelier(f, [R.cx, q.y + 3.3, R.cz + 0.3], q.y + R.H, 1.15, { tiers: 2, n: 12, power: 0.36 });
    fireside(f, R, ['e', 'w'], { w: 1.9 });
    corners(f, R, [flowers(f), ticking(f), burning(f, 1), standing(f, 1.5)]);
    for (const side of ['e', 'w']) for (const [u, w] of clear(R, side, 0, 1.4, 1.8).slice(0, 2)) lean(f, R, side, u, Math.min(2.2, w - 0.15), 0.62, () => f.within([0, 0, 0.32], FLAT, () => { const l = Math.min(2, w - 0.2); G.board(f, l, 0.5, 0.92, { marble: true }); G.cup(f, [-l * 0.35, 0.93, 0], 0.3); D.skull(f, [0, 0.93, 0], f.jit(0.6), { lit: true }); K.candelabrum(f, [l * 0.34, 0.93, 0], 0.4, { arms: 3, spread: 0.15, light: 0.7 }); }), 1.55);
    sconces(f, R, ['e', 'w', 'n', 's']);
    hangings(f, R, ['e', 'w', 'n']);
    ruin(f, R, q.n);
  },
  audience(f, q) {
    const R = shell(f, q);
    // a high seat under hangings at the window end, chairs in two blocks before it
    const z = R.d / 2 - 1.6;
    f.block('marble', [R.cx, q.y + 0.1, R.cz + z + 0.2], [4.4, 0.2, 2.8], FLAT, { bevel: 0.03, tone: 0.3 });
    f.block('marble', [R.cx, q.y + 0.28, R.cz + z + 0.4], [3.6, 0.18, 2.2], FLAT, { bevel: 0.03, tone: 0.14 });
    put(f, R, 0, z + 0.2, Math.PI, 4.4, 2.8, () => {
      f.within([0, 0.37, 0], FLAT, () => { q.n % 2 ? G.throne(f, R.P.dye) : f.within(FLAT, FLAT, () => G.seat(f, R.P.dye, { arms: true, high: 1.9, w: 0.8, gilt: true }), 1.15); });
      f.within([0, 0.2, -0.75], FLAT, () => G.canopy(f, 4.2, 2.3, R.P.dye));
      for (const k of [-1, 1]) f.within([k * 1.75, 0.2, 0.6], FLAT, () => K.candelabrum(f, FLAT, 1.45, { arms: 5, spread: 0.24 }));
    });
    take(R, 's', 0, 5.2, 0, 3.2);
    K.carpet(f, [R.cx - 0.9, R.cx + 0.9, R.cz - R.d / 2 + 0.3, R.cz + z - 1.3], q.y, R.P.dye);
    const n = Math.max(1, Math.floor((R.w / 2 - 1.9) / 0.72));
    for (let i = 0; i < 4; i++) for (const k of [-1, 1]) {
      const [x, zz] = [k * (1.35 + (n * 0.72) / 2), -R.d / 2 + 2.6 + i * 1.35];
      put(f, R, x, zz, 0, n * 0.72, 0.62, () => { for (let j = 0; j < n; j++) f.within([(j - (n - 1) / 2) * 0.72, 0, 0], [0, f.jit(0.08), 0], () => (f.r() < 0.12 ? f.within([0, 0.1, 0.1], [-1.5, 0, 0], () => G.seat(f, R.P.dye, { high: 1.15 })) : G.seat(f, R.P.dye, { high: 1.15 }))); });
    }
    K.chandelier(f, [R.cx, q.y + 3.7, R.cz - 0.8], q.y + R.H - 0.2, 1.1, { tiers: 2, n: 12, power: 0.34 });
    corners(f, R, [guard(f, 1), guard(f, -1)]);
    sconces(f, R, ['e', 'w', 'n']);
    hangings(f, R, ['e', 'w', 'n']);
    ruin(f, R, q.n);
  },
  reception(f, q) {
    const R = shell(f, q);
    K.chandelier(f, [R.cx, q.y + 3.6, R.cz], q.y + R.H - 0.15, 0.95, { tiers: 2, n: 10, power: q.n % 3 ? 0.32 : 0 });
    const h = fireside(f, R, ['e', 'w', 'n'], { w: 1.8 }) ?? { x: 0, z: -R.d / 2, ry: 0 };
    // a company of seats drawn round the fire
    const [mx, mz] = before(h, 2.9);
    f.within([R.cx + mx, q.y, R.cz + mz], [0, h.ry, 0], () => K.carpet(f, [-2.1, 2.1, -1.6, 1.9], 0, tint(R.P.dye, 0.9), { inner: tint(R.P.dye, 1.2) }));
    put(f, R, ...before(h, 4.5), h.ry + Math.PI, 2.3, 0.8, () => (q.n % 2 ? D.shroud(f, 2.1, 0.8, 1.05) : G.settee(f, 2.1, R.P.dye)));
    for (const k of [-1, 1]) put(f, R, ...before(h, 2.7, k * 1.95), h.ry - k * (T + 0.25), 0.85, 0.85, () => G.wing(f, q.n % 2 ? tint(R.P.dye, 0.85) : DYE.soot));
    put(f, R, ...before(h, 3.0), h.ry, 0.95, 0.95, () => (G.round(f, 0.46, 0.46, { marble: true }), books(f, [0.14, 0.465, 0.1], 0.08, 3), K.candelabrum(f, [-0.14, 0.47, -0.05], 0.3, { arms: 3, spread: 0.12, light: 0.7 })));
    // and a card table or a writing desk across the room
    const [sx, sz] = [Math.abs(h.x) > 1 ? -Math.sign(h.x) * (R.w / 2 - 1.7) : R.w / 2 - 1.7, h.side === 'n' ? 2.6 : -0.4];
    if (q.n % 2) put(f, R, sx, sz, 0.3, 1.9, 1.9, () => { G.round(f, 0.55, 0.74, { tone: 0.9 }); for (let i = 0; i < 4; i++) f.within([0.82 * Math.sin(i * T), 0, 0.82 * Math.cos(i * T)], [0, i * T + Math.PI, 0], () => G.seat(f, R.P.dye, { high: 1.05 })); for (let i = 0; i < 9; i++) f.block('bone', [f.jit(0.34), 0.745 + i * 0.0015, f.jit(0.34)], [0.06, 0.002, 0.09], [0, f.jit(3), 0], { bevel: 0.0005, tone: 1.4 }); });
    else put(f, R, sx, sz, -Math.sign(sx) * T, 1.7, 1.5, () => { f.within([0, 0, -0.2], FLAT, () => { G.board(f, 1.6, 0.7, 0.77); books(f, [0.5, 0.775, 0], 0.12, 5); f.block('bone', [-0.1, 0.778, 0.05], [0.24, 0.004, 0.32], [0, 0.1, 0], { bevel: 0.001, tone: 1.4 }); K.candelabrum(f, [-0.6, 0.77, -0.15], 0.3, { arms: 3, spread: 0.12, light: 0.7 }); D.raven(f, [0.12, 0.775, -0.2], 0.7); }); f.within([0, 0, 0.45], [0, Math.PI, 0], () => G.seat(f, R.P.dye, { arms: true })); });
    corners(f, R, [flowers(f), ticking(f), shelf(f), standing(f, 1.45, { wings: q.n % 2 > 0 })]);
    const spare = clear(R, 'n', 0, 1.7, 1.1).at(-1);
    if (spare) lean(f, R, 'n', spare[0], ...burning(f, 2));
    sconces(f, R, ['n', 'e', 'w', 's'], { most: 3 });
    hangings(f, R, ['e', 'w', 'n']);
    ruin(f, R, q.n);
  },
  meeting(f, q) {
    const R = shell(f, q);
    const l = Math.max(R.w, R.d) - 5.4;
    put(f, R, 0, 0, R.d > R.w ? T : 0, l + 1.2, 3.2, () => {
      if (q.n % 2) {
        // an oval of dark wood
        f.sheet('dark', (s, t) => [(l / 2) * Math.sqrt(1 - (2 * t - 1) ** 2 * 0.999) * (2 * s - 1), 0.78, (2 * t - 1) * 0.95], 10, 12, { w: l, d: 2, tone: 1.2, spread: 0 });
        f.sweep('dark', Array.from({ length: 41 }, (_, i) => [(l / 2) * Math.cos((i / 40) * TAU), 0.72, 0.95 * Math.sin((i / 40) * TAU)]), 0.08, 0.075, [0, 1, 0], { closed: true, tone: 0.8 });
        for (const x of [-l * 0.27, l * 0.27]) f.within([x, 0, 0], FLAT, () => G.round(f, 0.42, 0.75));
        const n = 10;
        for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU; f.within([(l / 2 + 0.3) * Math.cos(a), 0, 1.28 * Math.sin(a)], [0, Math.atan2(-Math.cos(a) * 0.6, -Math.sin(a)), 0], () => G.seat(f, R.P.dye, { arms: true, high: 1.3 })); }
      } else {
        G.board(f, l, 1.7, 0.78);
        const n = Math.floor(l / 1.05);
        for (let i = 0; i < n; i++) for (const b of [-1, 1]) f.within([(i - (n - 1) / 2) * 1.05, 0, b * 1.12], [0, (b > 0 ? Math.PI : 0) + f.jit(0.15), 0], () => G.seat(f, R.P.dye, { arms: true, high: 1.3 }));
        f.within([l / 2 + 0.45, 0, 0], [0, -T, 0], () => G.seat(f, R.P.dye, { arms: true, high: 1.75, w: 0.62 }));
      }
      // maps held down with candlesticks and daggers
      f.sheet('bone', (s, t) => [(s - 0.5) * 1.5, 0.787 + 0.03 * Math.max(0, Math.abs(s - 0.5) - 0.44) * 16 * 0.06, (t - 0.5) * 0.95], 12, 2, { w: 1.5, d: 1, tone: [1.15, 0.95, 0.66], spread: 0 });
      for (let i = 0; i < 9; i++) f.tube('dark', [[-0.6 + 0.14 * i, 0.796, f.jit(0.35)], [-0.52 + 0.14 * i, 0.796, f.jit(0.35)]], 0.004, 3, { tone: [2.2, 0.5, 0.3] });
      for (const x of [-l * 0.33, l * 0.33]) K.candelabrum(f, [x, 0.79, 0], 0.42, { arms: 5, spread: 0.2 });
      D.skull(f, [-0.9, 0.79, -0.2], 0.5, { lit: true });
      books(f, [0.95, 0.79, 0.3], 0.14, 6);
    });
    K.chandelier(f, [R.cx, q.y + 3.7, R.cz], q.y + R.H, 0.9, { tiers: 1, n: 12, power: 0.32 });
    fireside(f, R, [q.n % 2 ? 'w' : 'e'], { w: 1.9 });
    // walls of books
    for (const side of ['e', 'w', 'n']) for (const [u, w] of clear(R, side, 0, 2.4, 1.4)) { const n = Math.floor(w / 1.34); if (side === 'n' || side === (q.n % 2 ? 'e' : 'w')) for (let i = 0; i < n; i++) lean(f, R, side, u + (i - (n - 1) / 2) * 1.34, ...shelf(f)); }
    const g = [R.w / 2 - 1.1, R.d / 2 - 1.3];
    put(f, R, ...g, 0, 0.9, 0.9, () => G.globe(f));
    put(f, R, -g[0], g[1], 0, 0.7, 0.7, () => D.pool(f, FLAT, { n: 7, r: 0.26, skulls: 2 }));
    sconces(f, R, ['e', 'w', 'n', 's'], { y: 2.95 });
    hangings(f, R, ['e', 'w', 'n', 's'], { y: 3.45, big: 0.9 });
    ruin(f, R, q.n);
  },
  council(f, q) {
    const R = shell(f, q, { bays: 2 });
    // two rows of stalls down each side, facing each other across a long table, and the high seat at the end
    for (const k of [-1, 1]) for (const [row, y] of [[0, 0], [1, 0.4]]) {
      const n = 11;
      const x = (i) => (i - (n - 1) / 2) * 0.98;
      const z = k * (3.05 + row * 1.35);
      put(f, R, 0.6, z, k > 0 ? Math.PI : 0, n * 0.98, 1.25, () => {
        if (y) f.block('dark', [0, y / 2, 0.05], [n * 0.98, y, 1.35], FLAT, { bevel: 0.02, tone: 0.6 });
        for (let i = 0; i < n; i++) f.within([x(i), y, 0], FLAT, () => G.seat(f, R.P.dye, { arms: true, high: row ? 1.75 : 1.25, w: 0.62 }));
        // a desk before each row, with a book and a taper
        f.block('dark', [0, y + 0.46, 0.68], [n * 0.98, 0.84, 0.06], FLAT, { bevel: 0.015, tone: 0.7 });
        f.within([0, y + 0.9, 0.62], [0.24, 0, 0], () => f.block('dark', FLAT, [n * 0.98, 0.04, 0.34], FLAT, { bevel: 0.012, tone: 0.9 }));
        for (let i = 0; i < n; i++) { f.block('dark', [x(i), y + 0.46, 0.72], [0.78, 0.6, 0.02], FLAT, { bevel: 0.01, tone: 0.85 }); if ((i + row) % 3 === 0) K.candle(f, [x(i) + 0.4, y + 0.93, 0.66], 0.16, 0.016); }
      });
    }
    put(f, R, 0.6, 0, 0, 7.4, 1.3, () => { G.board(f, 7.2, 1.15, 0.8, { cloth: R.P.dye }); for (const x of [-2.4, 0, 2.4]) K.candelabrum(f, [x, 0.81, 0], 0.5, { arms: 5, spread: 0.22 }); D.skull(f, [-1.2, 0.81, 0.1], -0.4); books(f, [1.2, 0.81, 0.2], 0.2, 7); });
    const end = R.cx > 0 ? -1 : -1;
    put(f, R, end * (R.w / 2 - 1.2), 0, T, 2.4, 1.8, () => { f.block('marble', [0, 0.15, 0.1], [2.6, 0.3, 2.0], FLAT, { bevel: 0.03, tone: 0.3 }); f.within([0, 0.3, 0], FLAT, () => G.throne(f, R.P.dye)); });
    take(R, 'w', 0, 2.9, 0, 4.6);
    K.chandelier(f, [R.cx, q.y + 3.6, R.cz], q.y + 5.9, 1.4, { tiers: 1, n: 16, power: 0.45 });
    palls(f, R, ['n', 's'], { y: 4.6, l: 2.6, w: 1.2, most: 2 });
    sconces(f, R, ['n', 's', 'e', 'w'], { y: 2.7 });
    hangings(f, R, ['e', 'w', 'n', 's'], { y: 3, most: 2 });
  },
  ceremony(f, q) {
    const R = shell(f, q, { bays: 2 });
    const far = R.cx < 0 ? -1 : 1;
    // an altar of black marble at the far end, kneelers in rows, great candles down the aisle
    const X = far * (R.w / 2 - 1.8);
    f.block('marble', [R.cx + X, q.y + 0.1, R.cz], [3.6, 0.2, 7.4], FLAT, { bevel: 0.03, tone: 0.26 });
    f.block('marble', [R.cx + X + far * 0.3, q.y + 0.3, R.cz], [3.0, 0.2, 6], FLAT, { bevel: 0.03, tone: 0.13 });
    take(R, far > 0 ? 'e' : 'w', 0, 7.6, 0, 6);
    put(f, R, X, 0, -far * T, 7.4, 3.6, () => {
      f.within([0, 0.4, -0.5], FLAT, () => {
        f.block('marble', [0, 0.45, 0], [2.7, 0.9, 0.9], FLAT, { bevel: 0.03, tone: 0.16 });
        f.block('marble', [0, 0.95, 0], [3.1, 0.12, 1.15], FLAT, { bevel: 0.04, tone: 0.2 });
        f.sheet('velvet', (s, t) => [(s - 0.5) * 1.1, 1.02 - 0.95 * Math.max(0, t - 0.55) * 1.6, 0.05 + 0.57 * Math.min(1, t / 0.55) + 0.02 * Math.sin(s * 20) * t], 10, 8, { w: 1.1, d: 1.5, tone: R.P.dye });
        for (const x of [-1.2, -0.75, 0.75, 1.2]) K.candle(f, [x, 1.01, -0.1], 0.5 + 0.1 * f.r(), 0.035, false);
        G.cup(f, [0, 1.02, -0.1], 0.42, q.n % 3);
        for (const x of [-0.45, 0.42]) D.skull(f, [x, 1.01, 0.05], -x, { s: 0.22 });
      });
      // a black sun on the wall behind, its rays like thorns
      f.within([0, 3.4, -1.79], FLAT, () => {
        f.tube('char', [[0, 0, 0], [0, 0, 0.1]], [0.8, 0.72], 26, { tone: 0.35 });
        f.sweep('iron', ring(0.92, 30).map(([a, b]) => [a, b, 0.02]), 0.14, 0.1, [0, 0, 1], { closed: true, back: true, tone: 0.9 });
        for (let i = 0; i < 20; i++) f.within(FLAT, [0, 0, (i / 20) * TAU], () => f.cone('iron', [0, 1.04, 0.05], 0.085, i % 2 ? 0.45 : 0.85, 5, 0.004, { tone: 0.9 }));
      });
      for (const k of [-1, 1]) { f.within([k * 2.7, 0.2, 0.2], FLAT, () => G.bowl(f, 1.25, { power: 0.5 })); f.within([k * 3.2, 0.2, -1], FLAT, () => G.statue(f, 1.9, { wings: true, foot: 0.7, tone: 0.5 })); }
    });
    K.carpet(f, [Math.min(R.cx - far * R.w * 0.46, R.cx + X - far * 1.8), Math.max(R.cx - far * R.w * 0.46, R.cx + X - far * 1.8), R.cz - 0.9, R.cz + 0.9], q.y, R.P.dye);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) {
      const x = X - far * (3.9 + i * 1.75);
      if (Math.abs(x) > R.w / 2 - 1.2) continue;
      put(f, R, x, k * 3.2, far * T, 3.6, 0.95, () => {
        f.block('dark', [0, 0.45, -0.1], [3.6, 0.07, 0.42], FLAT, { bevel: 0.015, tone: 0.8 });
        f.within([0, 0.78, -0.34], [-0.12, 0, 0], () => f.block('dark', FLAT, [3.6, 0.62, 0.05], FLAT, { bevel: 0.015, tone: 0.8 }));
        for (const e of [-1, 1]) f.tablet('dark', [[-0.4, 0], [0.18, 0], [0.18, 0.5], [-0.25, 0.62], [-0.4, 1.15]].map(([a, b]) => [a, b]), 0.06, { z: 0, bevel: 0.01, tone: 0.8 }), f.within([e * 1.8, 0, 0], [0, -T, 0], () => f.tablet('dark', [[-0.4, 0], [0.16, 0], [0.16, 0.6], [-0.22, 0.7], [-0.4, 1.2]], 0.07, { z: 0.035, bevel: 0.015, tone: 0.7 }));
        for (const e of [-1.45, 0, 1.45]) f.block('dark', [e, 0.05, 0.36], [0.09, 0.11, 0.26], FLAT, { bevel: 0.01, tone: 0.8 });
        f.stone('velvet', [0, 0.16, 0.36], [3.3, 0.14, 0.24], FLAT, { n: 3, round: 0.4, rough: 0.02, tone: R.P.dye });
      });
      if (i % 2 === 0) put(f, R, x + far * 0.85, k * 1.12, 0, 0, 0, () => K.candelabrum(f, FLAT, 1.5, { arms: 5, spread: 0.24 }));
    }
    K.chandelier(f, [R.cx - far * 2, q.y + 3.9, R.cz], q.y + 6, 1.1, { tiers: 1, n: 14, power: 0 });
    // a circle drawn on the floor before the altar, a candle at each of its points
    if (q.n === 1) {
      const c = [R.cx + X - far * 2.75, q.y + 0.03, R.cz];
      for (const r of [0.92, 0.8]) f.sweep('bone', ring(r, 40).map(([a, b]) => [c[0] + a, c[1], c[2] + b]), 0.022, 0.006, [0, 1, 0], { closed: true, back: true, tone: 0.8 });
      for (let i = 0; i < 7; i++) { const [a, b] = [(i / 7) * TAU, ((i + 3) / 7) * TAU]; f.tube('bone', [[c[0] + 0.8 * Math.cos(a), c[1], c[2] + 0.8 * Math.sin(a)], [c[0] + 0.8 * Math.cos(b), c[1], c[2] + 0.8 * Math.sin(b)]], 0.007, 4, { tone: 0.8 }); K.candle(f, [c[0] + 0.86 * Math.cos(a), c[1], c[2] + 0.86 * Math.sin(a)], 0.24, 0.026, false); }
      f.mark('lamp', [c[0], c[1] + 0.5, c[2]], { power: 0.3, reach: 2.8 });
    }
    corners(f, R, [burning(f, 2), burning(f, 1)]);
    palls(f, R, ['n', 's'], { y: 3.7, l: 2.6, w: 1, most: 2 });
    sconces(f, R, ['n', 's', far > 0 ? 'w' : 'e'], { y: 2.5 });
    hangings(f, R, ['n', 's', far > 0 ? 'w' : 'e'], { most: 2 });
  },
  music(f, q) {
    const R = shell(f, q);
    if (q.n === 1) {
      const [u] = clear(R, 'e', 0, 3)[0];
      if (!lean(f, R, 'e', u, 6, 2.2, () => G.organ(f, 6, 5.4), 5.4)) lean(f, R, 'w', 0, 6, 2.2, () => G.organ(f, 6, 5.4), 5.4);
    } else put(f, R, -0.6, 0.6, 0.5, 1.9, 3.2, () => G.piano(f));
    const c = q.n === 1 ? [-0.5, 1.5] : [2.2, 2.6];
    // a quartet's chairs and stands in a ring
    for (let i = 0; i < 4; i++) {
      const a = 0.4 + i * 0.8 + (q.n % 2 ? 0 : Math.PI);
      const p = [c[0] + 1.5 * Math.cos(a), c[1] + 1.2 * Math.sin(a)];
      if (Math.abs(p[0]) > R.w / 2 - 0.8 || Math.abs(p[1]) > R.d / 2 - 0.9) continue;
      put(f, R, ...p, Math.atan2(c[0] - p[0], c[1] - p[1]), 0.6, 1.1, () => { G.seat(f, R.P.dye); f.within([0, 0, 0.72], [0, Math.PI, 0], () => G.stand(f)); if (i % 2) f.within([0.12, 0.03, 0.4], [0, 0, 0.25], () => G.cello(f)); });
    }
    put(f, R, -R.w / 2 + 1.5, R.d / 2 - 1.7, 0.8, 0.8, 0.9, () => G.harp(f));
    for (let i = 0; i < 3; i++) put(f, R, (i - 1) * 2.3, -R.d / 2 + 2.6, 0, 2, 0.8, () => (i === 1 && q.n > 1 ? null : i ? D.shroud(f, 1.8, 0.78, 1.05) : G.settee(f, 1.8, R.P.dye)));
    K.chandelier(f, [R.cx, q.y + 3.5, R.cz], q.y + R.H, 1.05, { tiers: 2, n: 12, power: q.n % 2 ? 0.34 : 0 });
    fireside(f, R, ['w', 'e'], { w: 1.7 });
    corners(f, R, [flowers(f), standing(f, 1.5), burning(f, 1), standing(f, 1.5, { wings: true })]);
    sconces(f, R, ['n', 'e', 'w', 's'], { most: 3 });
    hangings(f, R, ['e', 'w', 'n']);
    ruin(f, R, q.n);
  },
  theatre(f, q) {
    const R = shell(f, q);
    const S = STAGE;
    f.within([R.cx, q.y, q.z0 + S.d + 0.3], FLAT, () => G.stage(f, R.w, S.d, S.high, q.high - 0.5, DYE.blood));
    for (const k of [-1, 1]) for (let i = 0; i < 5; i++) f.block('dark', [R.cx + k * (R.w / 2 - 0.9), q.y + ((i + 1) * S.high) / 10, q.z0 + S.d + 0.3 + (5 - i) * 0.3 - 0.15], [1.5, ((i + 1) * S.high) / 5, 0.32], FLAT, { bevel: 0.015, tone: 0.9 });
    put(f, R, -3.4, -R.d / 2 + 2.6, 0.5, 0, 0, () => G.piano(f), S.high);
    put(f, R, 1.9, -R.d / 2 + 2.9, -0.2, 0, 0, () => G.seat(f, DYE.gold, { arms: true, high: 1.8, gilt: true, w: 0.7 }), S.high);
    // the seats, in shallow curves
    const n = 11;
    for (let i = 0; i < 6; i++) for (const k of [-1, 1]) {
      const z = q.z0 + S.d + 3.6 + i * 1.32;
      put(f, R, k * 5.6, z - R.cz, Math.PI, n * 0.78, 0.7, () => { for (let j = 0; j < n; j++) { const u = (j - (n - 1) / 2) * 0.78; const bow = -0.012 * (u + k * 5.6) ** 2 * 0.35; f.within([u, 0, -bow - 0.5], FLAT, () => G.seat(f, DYE.blood, { arms: true, high: 1.12, w: 0.62 })); } });
    }
    K.chandelier(f, [R.cx, q.y + 6.4, R.cz + 3], q.y + q.high - 0.2, 2.0, { tiers: 3, n: 16, power: 0.6 });
    // the footlights
    for (const x of [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5]) f.mark('lamp', [R.cx + x, q.y + S.high + 0.35, q.z0 + S.d + 0.35], { power: 0.3, reach: 3.4 });
    // the seat left waiting on the stage has company
    f.within([R.cx - 1.2, q.y + S.high, q.z0 + 2.6], [0, 0.5, 0], () => D.coffin(f, { lid: 'open' }));
    f.within([R.cx + 3.4, q.y + S.high, q.z0 + 3.6], FLAT, () => D.gibbet(f, 8.6, 1.9, 4.6));
    for (const x of [-9, 9]) f.within([R.cx + x, q.y, R.cz + R.d / 2 - 0.6], FLAT, () => D.pool(f, FLAT, { n: 7, r: 0.26, skulls: 1 }));
    // boxes along the side walls, hung with cloth
    for (const side of ['e', 'w']) { const { p, ry } = R.walls[side]; f.within(p, [0, ry, 0], () => { for (const u of [-1.5, 2.4].map((v) => (side === 'e' ? v : -v))) f.within([u + (side === 'e' ? 3 : -3), 3.6, 0], FLAT, () => { f.sheet('dark', (s, t) => { const a = Math.PI * s; return [-1.7 * Math.cos(a), t * 1.05 - 0.1, 1.05 * Math.sin(a) + 0.02]; }, 16, 2, { w: 5, d: 1, tone: 0.7, flip: true, spread: 0 }); f.sheet('velvet', (s, t) => { const a = Math.PI * s; return [-1.75 * Math.cos(a), 0.98 - t * (0.45 + 0.2 * Math.abs(Math.sin(s * Math.PI * 5))), 1.1 * Math.sin(a) + 0.03]; }, 40, 3, { w: 5, d: 0.6, tone: DYE.blood }); f.sheet('dark', (s, t) => { const a = Math.PI * s; return [-1.7 * Math.cos(a) * t, -0.1, 1.05 * Math.sin(a) * t + 0.02]; }, 12, 1, { w: 3, d: 1, tone: 0.5 }); f.sweep('brass', Array.from({ length: 17 }, (_, i) => { const a = (Math.PI * i) / 16; return [-1.74 * Math.cos(a), 0.97, 1.09 * Math.sin(a) + 0.02]; }), 0.1, 0.06, [0, 1, 0], { tone: GILT }); K.sconce(f, 0, 1.9, {}); }); }); for (const u of [-1.5, 2.4].map((v) => (side === 'e' ? v + 3 : -v - 3))) take(R, side, u, 3.7, 3.3, 6.4); }
    sconces(f, R, ['e', 'w', 's'], { y: 2.3, gap: 4 });
    ruin(f, R, 2);
  },
  gallery(f, q) {
    const R = shell(f, q, { bays: q.x1 - q.x0 > 20 ? 4 : 4, curtain: false });
    // a pair of candles between every two pictures, the walls crowded with faces
    sconces(f, R, ['n', 's', 'e', 'w'], { y: 2.1, gap: 2.9, most: 8 });
    hangings(f, R, ['n', 's', 'e', 'w'], { y: 2.4, most: 12, big: 0.95 });
    hangings(f, R, ['n', 's', 'e', 'w'], { y: 4, most: 12, big: 0.55 });
    const long = R.w > R.d;
    const L = Math.max(R.w, R.d);
    const n = Math.floor(L / 4.4);
    for (let i = 0; i < n; i++) {
      const v = ((i + 0.5) / n - 0.5) * L;
      const [x, z] = long ? [v, 0] : [0, v];
      if (i % 2) put(f, R, x, z, long ? 0 : T, 2, 0.8, () => { f.block('dark', [0, 0.36, 0], [1.9, 0.08, 0.6], FLAT, { bevel: 0.02, tone: 0.8 }); f.stone('velvet', [0, 0.44, 0], [1.84, 0.14, 0.56], FLAT, { n: 4, round: 0.3, rough: 0.01, tone: R.P.dye }); for (const a of [-1, 1]) for (const b of [-1, 1]) f.tube('dark', [[a * 0.85, 0, b * 0.24], [a * 0.85, 0.34, b * 0.22]], [0.03, 0.045], 6, { tone: 0.8 }); });
      else put(f, R, x, z, (i * 1.3) % TAU, 1, 1, () => { G.statue(f, 1.75, { wings: i % 4 === 0, holds: 'hands', tone: 0.6 }); f.within([0.62, 0, 0.3], FLAT, () => D.pool(f, FLAT, { n: 4, r: 0.15, power: 0.26 })); });
      if (i % 2) K.chandelier(f, [R.cx + x, q.y + 3.9, R.cz + z], q.y + 5.9, 0.75, { tiers: 1, n: 8, power: i % 4 === 1 ? 0.3 : 0 });
    }
    ruin(f, R, q.n);
  },
  trophy(f, q) {
    const R = shell(f, q);
    const h = fireside(f, R, ['w', 'e'], { w: 2.3 });
    let i = q.n;
    for (const side of ['n', 'e', 'w', 's']) {
      for (const [u, w] of clear(R, side, 0, 2.6, 1)) {
        const m = Math.max(1, Math.floor(w / 2.1));
        for (let j = 0; j < m; j++) {
          const x = u + ((j + 0.5) / m - 0.5) * w;
          if (i % 2 === 0) lean(f, R, side, x, 1.7, 0.6, () => G.cabinet(f, 1.55, 2.1));
          else lean(f, R, side, x, ...guard(f, j % 2 ? 1 : -1));
          if (free(R, side, x, 1.3, 2.75, 4.4)) {
            take(R, side, x, 1.4, 2.75, 4.4);
            onWall(f, R, side, () => (i % 3 === 1 ? G.arms(f, x, 3.6, 0.95, R.P.dye) : G.antlers(f, x, 3.5, 1.15)));
          }
          i++;
        }
      }
    }
    // the best of it in the middle, on a marble table
    put(f, R, 0, 0, R.d > R.w ? T : 0, 3.2, 1.3, () => { G.board(f, 3, 1.1, 0.86, { marble: true, cloth: R.P.dye }); G.cup(f, [0, 0.87, 0], 0.66, 0); G.cup(f, [-0.85, 0.87, 0.1], 0.4, 1); G.cup(f, [0.85, 0.87, -0.05], 0.44, 2); G.cup(f, [0.45, 0.87, 0.22], 0.28, 0); G.cup(f, [-0.42, 0.87, -0.2], 0.3, 2); });
    if (h) for (const k of [-1, 1]) put(f, R, ...before(h, 2.4, k * 1.4), h.ry - k * (T + 0.5), 0.85, 0.85, () => G.wing(f, R.P.dye));
    if (R.d > 15) for (const z of [-6.4, 6.4]) put(f, R, 0, z, 0, 2.2, 0.85, () => G.settee(f, 2, R.P.dye));
    for (const [j, z] of (R.d > 15 ? [-5.5, 5.5] : [0]).entries()) K.chandelier(f, [R.cx, q.y + 3.7, R.cz + z], q.y + 5.8, 1.05, { tiers: 1, n: 12, power: j ? 0 : 0.34 });
    for (const k of [-1, 1]) f.within([R.cx + k * (R.w / 2 - 0.55), q.y, R.cz + R.d / 2 - 0.55], FLAT, () => D.pool(f, FLAT, { n: 6, r: 0.22, skulls: 2 }));
    sconces(f, R, ['e', 'w', 'n', 's'], { y: 2.3 });
    sconces(f, R, ['e', 'w'], { y: 4.9, most: 2 });
  },
};

// a room by its id, all of it
export const manorRoom = (id) => (f) => {
  const q = roomBy(id);
  pictures = q.n * 5 + q.floor;
  shown = null;
  BUILD[q.kind](f, q);
  if (!shown) return;
  if (q.kind !== 'stairs') grown(f, q, shown, lanesOf(q, shown));
  if (q.kind !== 'stairs' || q.floor === 0) fallen(f, q, shown);
};
export const ROOM_IDS = ROOMS.map((q) => q.id);
