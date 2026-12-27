// Trees that have come into the manor: old dead ones grown up through its floors, others kept in stone tubs, and clipped yews in pots along its walls
import { FLAT, TAU, mix, candle } from './manorkit.js';
import { gnarl } from './manorgrounds.js';

// how many old trees stand in each kind of room; one in every other hall that has the room for it
const MANY = { hall: 2, throne: 2, ballroom: 3, theatre: 1, corridor: 0, stairs: 0 };

const EARTH = [0.55, 0.44, 0.34];

// the floor broken up round a trunk r thick: boards or flags thrust aside, earth and rubble under them
function heaved(f, r, floor) {
  f.stone('char', [0, -0.04, 0], [r * 4.6, 0.26, r * 4.4], FLAT, { n: 5, round: 1, rough: 0.16, tone: EARTH });
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + f.jit(0.18);
    const d = r * 2.1 + 0.08 + 0.1 * f.r();
    f.within([d * Math.cos(a), 0.05, d * Math.sin(a)], [0, -a, 0], () => {
      if (floor === 'flags') f.block('ashlar', [0.12, 0.05, 0], [0.46, 0.07, 0.42 + f.jit(0.1)], [0, f.jit(0.3), 0.32 + 0.3 * f.r()], { bevel: 0.015, tone: 0.5 });
      else f.plank('dark', [-0.06, 0.13 + 0.12 * f.r(), f.jit(0.1)], [0.62 + 0.3 * f.r(), 0.0, f.jit(0.16)], 0.15, 0.026, { n: [0, 1, 0], tone: 0.75 + f.jit(0.15), snapA: 0.5 });
    });
  }
  for (let i = 0; i < 10; i++) { const [a, d] = [f.r() * TAU, r * 2.6 + 0.5 * f.r()]; const s = 0.05 + 0.09 * f.r(); f.stone(floor === 'flags' ? 'ashlar' : 'plaster', [d * Math.cos(a), s * 0.3, d * Math.sin(a)], [s * 1.4, s, s], [f.r(), a, 0], { n: 2, rough: 0.2, tone: 0.5 }); }
}
// an eight-sided tub of carved stone, r out and h high, full of black earth
export function tub(f, r, h) {
  const oct = (k, y) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * TAU; return [k * Math.cos(a), y, k * Math.sin(a)]; });
  f.sheet('marble', (u, v) => { const j = Math.round(u * 8) % 8; const [k, y] = [[r * 0.86, 0], [r * 0.9, 0.05], [r * 0.8, 0.1], [r * 0.94, h - 0.09], [r * 1.06, h - 0.07], [r * 1.06, h], [r * 0.9, h], [r * 0.88, h - 0.12]][Math.round(v * 7)]; return oct(k, y)[j]; }, 8, 7, { w: r * 6, d: h * 2, loop: true, tone: 0.42 });
  f.stone('char', [0, h - 0.1, 0], [r * 1.78, 0.14, r * 1.78], FLAT, { n: r > 0.4 ? 5 : 3, round: 1, rough: 0.08, tone: EARTH });
}
// a clipped yew in a pot, H high; k: how it is cut
export function yew(f, H, k = 0) {
  const [s, seed] = [H - 0.5, f.r() * 9];
  tub(f, 0.3, 0.42);
  f.tube('bark', [[0, 0.3, 0], [0.02, 0.7, 0.01]], 0.05, 7, { tone: 0.5 });
  const cut = [(v) => 0.4 * (1 - v) ** 0.75 + 0.012, (v, a) => 0.42 * (1 - v) ** 0.8 * (0.66 + 0.34 * Math.sin(v * 21 - a)) + 0.012, (v) => 0.36 * Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.06)) ** 0.6 + 0.008][k % 3];
  f.sheet('hedge', (u, v) => { const a = u * TAU; const q = v === 0 ? 0.03 : cut(v, a) * (1 + 0.16 * (f.lump(a * 2.4 + seed, v * 7) - 0.5)); return [q * Math.cos(a), 0.56 + s * 0.9 * v, q * Math.sin(a)]; }, 16, k % 3 === 1 ? 26 : 13, { w: 3, d: s, loop: true, spread: 0.08 });
}
// a stub of candle in a wire cage hung l under a bough at p
function hung(f, [x, y, z], l) {
  f.tube('iron', [[x, y, z], [x, y - l, z]], 0.004, 4, { cap: false });
  f.within([x, y - l - 0.24, z], FLAT, () => {
    f.tube('iron', [[0, 0, 0], [0, 0.012, 0]], 0.062, 9, { tone: 0.8 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; f.tube('iron', [[0.058 * Math.cos(a), 0.01, 0.058 * Math.sin(a)], [0.062 * Math.cos(a), 0.15, 0.062 * Math.sin(a)], [0, 0.245, 0]], 0.004, 4, { cap: false }); }
    candle(f, [0, 0.012, 0], 0.12, 0.024, false);
  });
}

// grows the trees of a room where its floor is still free: walls and holes as in its shell R; before(x, z, r) says what must stay open
export function grown(f, q, R, before) {
  const box = { x0: q.x0 + 0.3, x1: q.x1 - 0.3, z0: q.z0 + 0.3, z1: q.z1 - 0.3 };
  const [wide, deep, high] = [q.x1 - q.x0, q.z1 - q.z0, Math.min(q.high - 0.7, 11)];
  const out = [];
  const many = MANY[q.kind] ?? 1;
  const foot = f.crowded(box, q.y + 0.05, q.y + 2);
  const crown = many ? f.crowded(box, q.y + 2.1, q.y + high) : null;
  const upstairs = q.floor > 0;
  for (let tries = 0; tries < 900 && out.length < many; tries++) {
    const H = high * (0.86 + 0.14 * f.r());
    const r = upstairs ? 0.62 : 0.055 * H + 0.42;
    const reach = [2.4, 2, 1.6][Math.floor(tries / 300)];
    const [x, z] = [mix(box.x0 + r, box.x1 - r, f.r()), mix(box.z0 + r, box.z1 - r, f.r())];
    // near a wall, so the middle of a room stays open
    if (Math.min(x - q.x0, q.x1 - x, z - q.z0, q.z1 - z) > Math.max(2.4, Math.min(wide, deep) * 0.28)) continue;
    if (foot(x, z, r) || crown(x, z, reach * 0.6) || before(x, z, r + 0.35) || out.some((o) => Math.hypot(o.x - x, o.z - z) < 6)) continue;
    const y0 = upstairs ? 0.42 : 0;
    // keeps its boughs off the walls, the ceiling and what hangs there
    const hold = ([a, b, c]) => {
      const d = Math.hypot(a, c);
      const k = d > reach ? reach / d : 1;
      return [Math.min(q.x1 - 1.45 - x, Math.max(q.x0 + 1.45 - x, a * k)), Math.min(high - y0, b), Math.min(q.z1 - 1.45 - z, Math.max(q.z0 + 1.45 - z, c * k))];
    };
    f.within([x, q.y, z], FLAT, () => {
      let boughs;
      f.within([0, y0, 0], FLAT, () => (boughs = gnarl(f, H - y0, false, out.length * 3 + q.n, { hold, thin: upstairs ? 0.62 : 1 })));
      if (upstairs) { tub(f, 0.6, 0.5); f.mark('solid', FLAT, { w: 1.24, d: 1.24, high: 1.1 }); }
      else heaved(f, 0.05 * H, R.P.floor);
      // its leaves lie all round it
      for (let i = 0; i < 46; i++) { const [a, d, l] = [f.r() * TAU, r + 1.1 * Math.sqrt(f.r()), 0.07 + 0.07 * f.r()]; const p = hold([d * Math.cos(a), 0, d * Math.sin(a)]); f.within([p[0], 0.012 + 0.0006 * i, p[2]], [0, f.r() * TAU, 0], () => f.sheet('vine', (u, v) => [(u - v) * l * 0.4, u === v ? 0.012 : 0, (u + v - 1) * l * 0.6], 1, 1, { w: 0.1, d: 0.1, tone: i % 2 ? [0.62, 0.16, 0.05] : [0.7, 0.3, 0.08] })); }
      const low = boughs.filter((p) => p[1] > 2.2 && p[1] < 3.9).slice(0, 4);
      for (const p of low) hung(f, [p[0], p[1] + y0, p[2]], 0.25 + 0.35 * f.r());
      if (low.length) f.mark('lamp', [low[0][0], low[0][1] + y0 - 0.5, low[0][2]], { power: 0.26, reach: 3.6 });
      f.mark('tree', FLAT, { r, h: H });
    });
    out.push({ x, z, r });
  }
  // yews in pots along the walls, two and two
  const pots = q.kind === 'corridor' ? (wide > 30 ? 6 : 0) : q.kind === 'stairs' ? 0 : 2 + (wide * deep > 200 ? 2 : 0);
  const stood = f.crowded(box, q.y + 0.05, q.y + 1.9);
  const shown = f.marks.filter((m) => m.name === 'picture');
  const done = [];
  for (let tries = 0; tries < 500 && done.length < pots; tries++) {
    const [u, side] = [f.r(), Math.floor(f.r() * 4)];
    const [x, z] = side < 2 ? [mix(box.x0 + 0.5, box.x1 - 0.5, u), side ? q.z1 - 0.86 : q.z0 + 0.86] : [side === 2 ? q.x0 + 0.86 : q.x1 - 0.86, mix(box.z0 + 0.5, box.z1 - 0.5, u)];
    if (stood(x, z, 0.5) || before(x, z, 0.75) || shown.some((m) => Math.hypot(m.matrix.elements[12] - x, m.matrix.elements[14] - z) < m.w / 2 + 1) || [...out, ...done].some((o) => Math.hypot(o.x - x, o.z - z) < 1.7)) continue;
    f.within([x, q.y, z], FLAT, () => { yew(f, 1.75 + 0.4 * f.r(), done.length + q.n); f.mark('solid', FLAT, { w: 0.64, d: 0.64, high: 1.1 }); f.mark('tree', FLAT, { r: 0.4, h: 2, pot: true }); });
    done.push({ x, z });
  }
}
