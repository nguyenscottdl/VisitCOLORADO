// What has fallen in the manor and was never picked up: chairs on their sides, pictures off their nails, books, broken vases, candlesticks, plaster; and webs between all that still stands
import { FLAT, TAU, mix, candelabrum, chandelier, painting } from './manorkit.js';
import { bloom, round, seat } from './manorgoods.js';
import { pool } from './manordread.js';

const T = Math.PI / 2;
const LEATHER = [[0.2, 0.06, 0.04], [0.07, 0.12, 0.09], [0.12, 0.09, 0.2], [0.22, 0.14, 0.06]];

// a book, shut or lying open on its face or back
function book(f, i, open = false) {
  const [w, l, h] = [0.17 + f.jit(0.03), 0.24 + f.jit(0.03), 0.03 + 0.03 * f.r()];
  const tone = LEATHER[i % 4];
  if (!open) {
    for (const y of [0.004, h]) f.block('velvet', [0, y, 0], [w, 0.007, l], FLAT, { bevel: 0.002, tone });
    f.block('velvet', [-w / 2, h / 2, 0], [0.012, h, l], FLAT, { bevel: 0.004, tone });
    f.block('linen', [0.004, h / 2 + 0.002, 0], [w - 0.012, h - 0.006, l - 0.014], FLAT, { bevel: 0.002, tone: [0.85, 0.74, 0.55] });
    return;
  }
  for (const s of [-1, 1]) {
    f.block('velvet', [s * w * 0.5, 0.005, 0], [w, 0.007, l], FLAT, { bevel: 0.002, tone });
    f.sheet('linen', (u, v) => { const x = s > 0 ? u : 1 - u; return [s * x * w * 0.96, 0.01 + 0.035 * Math.sin(Math.min(1, x * 1.15 + 0.12) * Math.PI) ** 0.7, (0.5 - v) * l * 0.95]; }, 7, 1, { w: 0.4, d: 0.4, tone: [0.85, 0.74, 0.55] });
  }
}
// loose leaves of paper, their corners curled
function papers(f, n, r) {
  for (let i = 0; i < n; i++) {
    const [a, d] = [f.r() * TAU, r * Math.sqrt(f.r())];
    const c = 0.01 + 0.05 * f.r();
    f.within([d * Math.cos(a), 0.012 + 0.002 * i, d * Math.sin(a)], [0, f.r() * TAU, 0], () => f.sheet('linen', (u, v) => [(u - 0.5) * 0.2, c * Math.max(0, u + v - 1.1) ** 1.5 + 0.4 * c * Math.max(0, 0.7 - u - v), (0.5 - v) * 0.28], 3, 3, { w: 0.5, d: 0.5, tone: [0.75, 0.65, 0.47].map((x) => x * (0.7 + 0.4 * f.r())) }));
  }
}
// each: [radius it needs, builder]
const THINGS = {
  chair: [0.62, (f, dye) => {
    const k = f.r() < 0.5 ? 1 : -1;
    f.settle(() => f.within([k * 0.3, 0.3, 0], [0.06, 0, k * (T - 0.04)], () => seat(f, dye, { arms: f.r() < 0.4 })), () => f.out(FLAT)[1], { part: 0.01, sink: 0.004 });
  }],
  // off its nail, on its foot, its back against nothing: flat on the floor with the glass out
  picture: [0.75, (f) => {
    const [w, h] = f.r() < 0.5 ? [0.8, 1.05] : [1.1, 0.8];
    const id = Math.floor(f.r() * 12);
    f.within([0, 0.05, 0], [-T + 0.03, 0, 0], () => painting(f, 0, 0, w, h, id, { tilt: 0, z: 0, hung: false }));
    for (let i = 0; i < 8; i++) { const a = i * 2.4; const d = 0.25 + 0.4 * f.r(); f.stone('ice', [d * Math.cos(a), 0.09, d * Math.sin(a)], [0.07, 0.006, 0.05 + 0.05 * f.r()], [0.1, a, 0.06], { n: 1, round: 0.1, rough: 0.2, tone: 0.8 }); }
  }],
  books: [0.55, (f) => {
    let y = 0;
    const n = 3 + Math.floor(f.r() * 3);
    f.within([-0.18, 0, -0.1], FLAT, () => { for (let i = 0; i < n; i++) { f.within([f.jit(0.03), y, f.jit(0.03)], [0, f.jit(0.5), 0], () => book(f, i)); y += 0.052; } });
    for (let i = 0; i < 5; i++) { const a = 0.7 + i * 1.1; f.within([0.36 * Math.cos(a), 0.002, 0.36 * Math.sin(a)], [0, a * 2.3, 0], () => book(f, i + 1, i % 2 === 0)); }
    papers(f, 5, 0.5);
  }],
  vase: [0.5, (f) => {
    // its foot half on its side, the rest in pieces, the roses dead across them
    f.within([-0.12, 0.1, 0], [0, 0.4, T - 0.12], () => f.tube('china', [0, 0.03, 0.1, 0.2].map((v) => [0, v, 0]), [0.08, 0.07, 0.12, 0.155], 12, { cap: false, tone: [0.9, 0.35, 0.35] }));
    for (let i = 0; i < 12; i++) { const a = i * 2.4; const d = 0.14 + 0.32 * f.r(); f.within([d * Math.cos(a), 0.01 + 0.02 * f.r(), d * Math.sin(a)], [f.jit(0.25), a, f.jit(0.25)], () => { const s = 0.05 + 0.06 * f.r(); f.sheet('china', (u, v) => [(u - v) * s, 0.025 * Math.sin(u * 3) * Math.sin(v * 3), (0.5 - u * v) * s * 1.4], 2, 2, { w: 0.3, d: 0.3, tone: [0.9, 0.35, 0.35] }); }); }
    for (let i = 0; i < 6; i++) { const a = -0.7 + 0.28 * i; const l = 0.3 + 0.16 * f.r(); f.tube('vine', [[0.02, 0.03, 0], [l * 0.5 * Math.cos(a), 0.045, l * 0.5 * Math.sin(a)], [l * Math.cos(a), 0.03, l * Math.sin(a)]], 0.006, 4, { cap: false, tone: 0.45 }); bloom(f, [l * Math.cos(a), 0.05, l * Math.sin(a)], 0.05, [0.17, 0.07, 0.045]); }
  }],
  candles: [0.6, (f) => {
    f.settle(() => f.within([-0.35, 0.16, 0], [0, 0, -(T - 0.1)], () => candelabrum(f, FLAT, 0.62, { arms: 4, spread: 0.2, light: 0 })), () => f.out(FLAT)[1], { part: 0.01, sink: 0.003 });
    // its wax run out over the floor
    f.tube('wax', [[0.42, 0, 0.1], [0.42, 0.012, 0.1]], [0.16, 0.12], 11, { rough: 0.3, tone: [0.62, 0.52, 0.36], capTone: 1.1 });
  }],
  // a piece of the ceiling
  plaster: [0.55, (f) => {
    for (let i = 0; i < 16; i++) { const a = i * 2.4; const d = 0.52 * Math.sqrt((i + 0.4) / 16); const s = 0.17 * (1 - 0.6 * (i / 16)) * (0.7 + 0.6 * f.r()); f.stone('plaster', [d * Math.cos(a), 0.018 + 0.03 * (1 - i / 16), d * Math.sin(a)], [s * 2, 0.035 + 0.05 * f.r(), s * 1.5], [f.jit(0.25), a, f.jit(0.25)], { n: 2, round: 0.25, rough: 0.12, tone: 0.42 }); }
    for (let i = 0; i < 4; i++) f.plank('dark', [-0.4 + i * 0.2, 0.06 + 0.02 * i, -0.3 + f.jit(0.2)], [-0.1 + i * 0.16, 0.03 + 0.02 * i, 0.4 + f.jit(0.1)], 0.035, 0.012, { n: [0, 1, 0], tone: 0.7 });
  }],
  table: [0.6, (f) => {
    f.settle(() => f.within([-0.1, 0.4, 0], [0, 0, T - 0.32], () => round(f, 0.36, 0.72)), () => f.out(FLAT)[1], { part: 0.004, sink: 0.002 });
    papers(f, 4, 0.55);
  }],
  // a great chandelier down off its hook, bent, its chain in a heap on it
  chandelier: [1.5, (f) => {
    f.settle(() => f.within([0, 0.6, 0], [0.2, 0.4, 0.3], () => chandelier(f, FLAT, 1.35, 1.05, { tiers: 2, n: 10, power: 0 })), () => f.out(FLAT)[1], { part: 0.02, sink: 0.01 });
    for (let i = 0; i < 26; i++) { const a = i * 2.4; const d = 0.5 + 0.9 * f.r(); f.stone('ice', [d * Math.cos(a), 0.012, d * Math.sin(a)], [0.05, 0.03, 0.05], [f.r(), a, 0], { n: 1, round: 0.3, rough: 0.1, tone: 0.9 }); }
  }],
};
const LISTS = {
  corridor: ['vase', 'books', 'plaster', 'candles', 'picture'], gallery: ['picture', 'chair', 'plaster', 'picture', 'vase'], theatre: ['chair', 'table', 'books', 'plaster', 'chair'], ballroom: ['chandelier', 'chair', 'vase', 'candles', 'chair', 'plaster'],
  music: ['chair', 'books', 'candles', 'plaster'], trophy: ['chair', 'picture', 'table', 'plaster'], reception: ['table', 'chair', 'vase', 'books', 'chair'], hall: ['chandelier', 'vase', 'plaster', 'candles', 'picture'],
};
const PLAIN = ['chair', 'vase', 'candles', 'books', 'plaster', 'picture'];

// whether a circle at (x, z) lies in the way into a room by any of its doors
export function lanesOf(q, R) {
  const lanes = [];
  for (const side of 'nsew') for (const h of R.holes[side]) if (['door', 'arch', 'out'].includes(h.what)) { const { p, ry } = R.walls[side]; const [c, s] = [Math.cos(ry), Math.sin(ry)]; lanes.push((x, z, r) => { const [dx, dz] = [x - p[0], z - p[2]]; return Math.abs(dx * c - dz * s - h.u) < h.w / 2 + r && dx * s + dz * c < 2 + r; }); }
  return (x, z, r) => lanes.some((l) => l(x, z, r));
}
// lays them where the room's floor is still free: walls, holes as in its shell R
export function fallen(f, q, R) {
  const list = LISTS[q.kind] ?? PLAIN;
  const box = { x0: q.x0 + 0.3, x1: q.x1 - 0.3, z0: q.z0 + 0.3, z1: q.z1 - 0.3 };
  const full = f.crowded(box, q.y + 0.05, q.y + 1.9);
  const inWay = lanesOf(q, R);
  const area = (q.x1 - q.x0) * (q.z1 - q.z0);
  // the two fullest rooms take less
  const packed = ['throne', 'theatre'].includes(q.kind);
  const most = packed ? 3 : Math.min(11, 3 + Math.floor(area / 34));
  const done = [];
  // small rooms and long ones keep a way through: nothing in the middle of a corridor
  const thin = Math.min(q.x1 - q.x0, q.z1 - q.z0) < 7;
  for (let tries = 0, i = q.n; tries < 1100 && done.length < most; tries++) {
    const what = list[i % list.length];
    const [r, build] = THINGS[what];
    const k = tries > 300 ? 0.8 : 1;
    const x = mix(box.x0 + r, box.x1 - r, f.r());
    const z = mix(box.z0 + r, box.z1 - r, f.r());
    const off = thin && Math.min(...(q.x1 - q.x0 < q.z1 - q.z0 ? [x - box.x0, box.x1 - x] : [z - box.z0, box.z1 - z])) > r + 0.25;
    if (off || full(x, z, r * k) || inWay(x, z, r * 0.6) || done.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 0.5) || (what === 'chandelier' && done.some((o) => o.what === what))) { if (tries % 40 === 39) i++; continue; }
    f.within([x, q.y + 0.004, z], [0, f.r() * TAU, 0], () => { build(f, R.P.dye); f.mark('fallen', FLAT, { r, what }); if (what === 'chandelier') f.mark('solid', FLAT, { w: 1.9, d: 1.9, high: 1 }); });
    done.push({ x, z, r, what });
    i++;
  }
  // and candles left burning on the floor by the walls, wherever it is still free
  const near = most + (packed ? 2 : 2 + Math.floor(area / 26));
  for (let tries = 0; tries < 400 && done.length < near; tries++) {
    const r = 0.3;
    const [u, v, far] = [f.r(), f.r(), 0.35 + 0.8 * f.r()];
    const [x, z] = v < 0.5 ? [mix(box.x0 + r, box.x1 - r, u), v < 0.25 ? box.z0 + far : box.z1 - far] : [v < 0.75 ? box.x0 + far : box.x1 - far, mix(box.z0 + r, box.z1 - r, u)];
    if (full(x, z, r) || inWay(x, z, 0.1) || done.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + (o.what ? 0.5 : 3.2))) continue;
    f.within([x, q.y + 0.004, z], [0, f.r() * TAU, 0], () => pool(f, FLAT, { n: 4 + Math.floor(3 * f.r()), r: 0.16, power: 0.24, reach: 3.4, skulls: done.length % 3 === 0 ? 1 : 0 }));
    done.push({ x, z, r });
  }
  return done;
}
// a rag of web from a to b, sagging, its lower edge in tatters
export function rag(f, a, b, drop) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const s = f.r() * 9;
  f.sheet('cobweb', (u, v) => {
    const sag = 0.16 * l * Math.sin(u * Math.PI);
    return [mix(a[0], b[0], u), mix(a[1], b[1], u) - sag - v * drop * (0.35 + 0.65 * Math.abs(Math.sin(u * 9 + s)) * (0.4 + Math.sin(u * Math.PI))), mix(a[2], b[2], u)];
  }, 12, 3, { w: 2, d: 2, at: [0, 0], tone: 0.5, spread: 0 });
  f.mark('web', [mix(a[0], b[0], 0.5), a[1], mix(a[2], b[2], 0.5)]);
}
