// What was left on the roads: cars, vans, a coach, police cars and an army convoy, each snowed under where it stopped; front toward -z, wheels on y 0

import { write } from './kanji.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const ring = (rad, n = 14) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);
// every body is painted sheet metal, told apart by its tone
const BODY = 'hull';
export const PAINTS = [[0.74, 0.74, 0.72], [0.13, 0.2, 0.27], [0.5, 0.53, 0.55], [0.2, 0.3, 0.27], [0.52, 0.48, 0.38], [0.36, 0.1, 0.08], [0.1, 0.11, 0.13]];
const DRAB = [0.17, 0.19, 0.11];
const GLASS = [0.2, 0.27, 0.3];

// a number read off rows of [z, value]
const read = (rows, z) => {
  const i = rows.findIndex((q) => q[0] >= z);
  if (i < 1) return rows[i < 0 ? rows.length - 1 : 0][1];
  const [a, b] = [rows[i - 1], rows[i]];
  const t = (z - a[0]) / (b[0] - a[0]);
  return mix(a[1], b[1], t * t * (3 - 2 * t) * 0.5 + t * 0.5);
};
// between rows of numbers, t 0..1 along them
const along = (rows, t) => point(rows, t);
// a point t 0..1 along a list of points
const point = (P, t) => {
  const k = clamp01(t) * (P.length - 1);
  const i = Math.min(P.length - 2, Math.floor(k));
  return P[i].map((v, j) => mix(v, P[i + 1][j], k - i));
};
// glass in a rubber seal between four corners, frost creeping up from its foot
function glazed(f, a, b, c, d) {
  f.sheet('china', (u, v) => a.map((_, i) => mix(mix(a[i], b[i], u), mix(d[i], c[i], u), v)), 6, 5, { w: 1, d: 0.5, tone: GLASS, shade: (u, v) => 0.8 + 1.7 * Math.max(0, 0.55 - v - 0.25 * Math.abs(u - 0.5)) ** 1.2 });
  f.tube('rubber', [a, b, c, d, a], 0.013, 5, { cap: false });
}
// the same bent over a body: at(u, v) gives points on it, turned about where they run the other way
function wrapped(f, at, turned = false) {
  const p = (u, v) => at(turned ? u : 1 - u, v);
  f.sheet('china', p, 8, 5, { w: 1, d: 0.6, tone: GLASS, shade: (u, v) => 0.8 + 1.7 * Math.max(0, 0.55 - v - 0.25 * Math.abs(u - 0.5)) ** 1.2 });
  const edge = [...[0, 0.25, 0.5, 0.75, 1].map((u) => at(u, 0)), ...[0.25, 0.5, 0.75, 1].map((v) => at(1, v)), ...[0.75, 0.5, 0.25, 0].map((u) => at(u, 1)), ...[0.75, 0.5, 0.25, 0].map((v) => at(0, v))];
  f.tube('rubber', edge, 0.016, 5, { cap: false });
}
// four or more wheels: [x, z], rad and wide; flat ones have settled on their rims
function wheels(f, at, rad, wide, flat = [], { hub = true } = {}) {
  at.forEach(([x, z], i) => {
    const low = flat.includes(i) ? 0.84 : 1;
    const k = Math.sign(x) || 1;
    f.within([x, rad * low, z], FLAT, () => {
      f.tube('rubber', ring(rad - wide * 0.42, 20).map(([a, b]) => [0, Math.max(b * (low < 1 && b < 0 ? 0.86 : 1), -rad * low), a]), wide * 0.46, 7, { cap: false, tone: 1.3 });
      f.tube('steel', [[-0.4 * wide * k, 0, 0], [0.2 * wide * k, 0, 0]], [rad * 0.62, rad * 0.64], 18, { tone: 0.9, capTone: 0.55 });
      if (hub) f.tube('steel', [[0.2 * wide * k, 0, 0], [0.34 * wide * k, 0, 0], [0.42 * wide * k, 0, 0]], [rad * 0.5, rad * 0.42, rad * 0.16], 16, { tone: 1.7 });
      else for (let j = 0; j < 5; j++) f.tube('steel', [[0.2 * wide * k, 0.4 * rad * Math.cos(j * 1.257), 0.4 * rad * Math.sin(j * 1.257)], [0.32 * wide * k, 0.4 * rad * Math.cos(j * 1.257), 0.4 * rad * Math.sin(j * 1.257)]], rad * 0.07, 6, { tone: 1.7 });
      f.tube('steel', [[0.1 * wide * k, 0, 0], [0.38 * wide * k, 0, 0]], rad * 0.15, 8, { tone: 1.2 });
    });
  });
}

// the outline of a body from above, seen as a loop of [x, z] from the middle of its tail round by its right side: hw half wide, r its corners, zs the z it must have a point at
function outline(hw, z0, z1, r, zs, taper = 0.05) {
  const mid = (z0 + z1) / 2;
  const w = (z) => hw * (1 - taper * Math.abs((z - mid) / ((z1 - z0) / 2)) ** 3);
  const [a, b] = [w(z0), w(z1)];
  const half = [];
  for (let i = 0; i < 4; i++) half.push([((b - r) * i) / 4, z1]);
  for (let i = 0; i <= 5; i++) half.push([b - r + r * Math.sin((i / 5) * (Math.PI / 2)), z1 - r + r * Math.cos((i / 5) * (Math.PI / 2))]);
  for (const z of [...zs].sort((p, q) => q - p)) if (z < z1 - r - 0.01 && z > z0 + r + 0.01) half.push([w(z), z]);
  for (let i = 0; i <= 5; i++) half.push([a - r + r * Math.cos((i / 5) * (Math.PI / 2)), z0 + r - r * Math.sin((i / 5) * (Math.PI / 2))]);
  for (let i = 3; i >= 0; i--) half.push([((a - r) * i) / 4, z0]);
  return [...half, ...half.slice(0, -1).reverse().map(([x, z]) => [-x, z])];
}

// a closed body: { hw, z0, z1, lo sill, top [[z, height]] along its shoulder, zs and rad its wheels, r its corners, round its shoulder's, bow and lean its nose, crown of its deck, tones [{ tone, on(x, y, z) }], hole(x, z) in its deck, gap(x, y, z) in its side }
// gives side(k, z, y), nose(x, y) and tail(x, y): points on it to fix things to
function shell(f, { hw, z0, z1, lo, top, zs = [], rad = 0.33, r = 0.2, round = 0.09, bow = 0.1, lean = 0.1, back = 0.05, crown = 0.035, tones, hole = null, gap = null, rows = 11 }) {
  const R = rad + 0.075;
  const stops = [];
  for (let i = 1; i < 14; i++) stops.push(mix(z0, z1, i / 14));
  const near = stops.filter((z) => !zs.some((q) => Math.abs(z - q) < R + 0.05));
  for (const q of zs) {
    near.push(q - R - 0.004, q - R + 0.004, q + R - 0.004, q + R + 0.004);
    for (let i = 1; i < 10; i++) near.push(q - R * Math.cos((i / 10) * Math.PI));
  }
  const P = outline(hw, z0, z1, r, near);
  const mid = (z0 + z1) / 2;
  const foot = (x, z) => {
    if (Math.abs(x) < hw * 0.8) return lo;
    const q = zs.find((c) => Math.abs(z - c) < R);
    return q === undefined ? lo : rad + Math.sqrt(Math.max(0, R * R - (z - q) ** 2));
  };
  // how far a height t 0..1 up the side is drawn in from the outline
  const tuck = (t, h) => 0.055 * Math.max(0, 1 - t / 0.3) ** 2 + 0.03 * Math.max(0, (t - 0.55) / 0.45) + Math.max(0, round - Math.sqrt(Math.max(0, round * round - Math.max(0, t * h - (h - round)) ** 2)));
  const set = ([x, z], y) => {
    const h = read(top, z);
    const t = clamp01((y - lo) / (h - lo));
    const q = tuck(t, h - lo);
    // the way out from the outline's middle line
    const ez = z < z0 + r ? (z - z0 - r) / r : z > z1 - r ? (z - z1 + r) / r : 0;
    const ex = Math.sqrt(Math.max(0, 1 - ez * ez)) * Math.sign(x);
    const front = clamp01(1 - (z - z0) / 0.8);
    const tail = clamp01(1 - (z1 - z) / 0.8);
    return [x - ex * q, y, z - ez * q + front * (bow * (x / hw) ** 2 + lean * t * t) - tail * (0.6 * bow * (x / hw) ** 2 + back * t * t)];
  };
  const fr = [0, 0.05, 0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.84, 0.92, 0.97, 1];
  const heights = (v) => { const k = clamp01(v) * (fr.length - 1); const i = Math.min(fr.length - 2, Math.floor(k)); return mix(fr[i], fr[i + 1], k - i); };
  const at = (u, v) => {
    const p = point(P, u);
    return set(p, mix(foot(...p), read(top, p[1]), heights(v)));
  };
  const long = 2 * (z1 - z0) + 4 * hw;
  for (const { tone, on } of tones) f.sheet(BODY, at, P.length - 1, rows, { w: long, d: read(top, mid) - lo, tone, spread: 0.03, flip: true, ...((on || gap) && { skip: (u, v) => { const p = at(u, v); return (on && !on(...p)) || Boolean(gap?.(...p)); } }) });
  // the deck runs from edge to edge of it
  const rim = P.slice(0, (P.length + 1) / 2).map((p) => set(p, read(top, p[1])));
  const deck = (u, v) => {
    const [x, y, z] = point(rim, v);
    const q = 2 * u - 1;
    return [q * x, y + crown * (1 - q * q) * clamp01(Math.min(z - rim.at(-1)[2], rim[0][2] - z) / 0.35), z];
  };
  for (const { tone, on, deck: only } of tones) if (only !== false) f.sheet(BODY, deck, 10, rim.length - 1, { w: 2 * hw, d: z1 - z0, tone, spread: 0.03, flip: true, ...((hole || (on && only !== true)) && { skip: (u, v) => { const p = deck(u, v); return Boolean(hole?.(p[0], p[2])) || Boolean(on && only !== true && !on(...p)); } }) });
  // dark inside: a floor, and a well round each wheel
  f.sheet('void', (u, v) => { const [x, , z] = point(rim, v); return [(1 - 2 * u) * (Math.abs(x) - 0.03), lo + 0.03, z]; }, 2, rim.length - 1, { w: 2, d: 4 });
  for (const q of zs) for (const k of [-1, 1]) {
    const path = [[lo + 0.02, q - R], [rad, q - R], ...Array.from({ length: 9 }, (_, i) => [rad + R * Math.sin(((i + 1) / 10) * Math.PI), q - R * Math.cos(((i + 1) / 10) * Math.PI)]), [rad, q + R], [lo + 0.02, q + R]];
    f.sheet('void', (u, v) => { const [y, z] = point(path, u); return [k * mix(hw - 0.05, hw - 0.42, v), y, z]; }, path.length - 1, 1, { w: 2, d: 0.4, flip: k > 0 });
    f.block('void', [k * (hw - 0.43), (lo + 0.03 + rad + R) / 2, q], [0.02, rad + R - lo - 0.03, 2 * R], FLAT, { bevel: 0.002 });
    // the lip of the arch
    f.tube(BODY, path.map(([y, z]) => { const p = set([k * hw * 0.999, z], Math.max(lo + 0.02, y)); return [p[0], y, z]; }), 0.014, 5, { cap: false, tone: tones[0].tone });
  }
  return {
    side: (k, z, y, out = 0) => { const w = P.filter(([x]) => x > 0).reduce((a, p) => (Math.abs(p[1] - z) < Math.abs(a[1] - z) ? p : a)); const p = set([k * w[0], z], y); return [p[0] + k * out, y, z]; },
    nose: (x, y, out = 0) => { const p = set([x, z0], y); return [p[0], y, p[2] - out]; },
    tail: (x, y, out = 0) => { const p = set([x, z1], y); return [p[0], y, p[2] + out]; },
    deck: (x, z, out = 0) => {
      // never past the deck's own edge
      z = Math.min(rim[0][2], Math.max(rim.at(-1)[2], z));
      const i = Math.max(1, rim.findIndex((p, j) => j && p[2] <= z));
      const [a, b] = [rim[i - 1], rim[i]];
      const t = clamp01((a[2] - z) / (a[2] - b[2] || 1));
      const X = Math.max(0.05, mix(a[0], b[0], t));
      x = Math.max(-0.97 * X, Math.min(0.97 * X, x));
      return [x, mix(a[1], b[1], t) + crown * (1 - (x / X) ** 2) * clamp01(Math.min(z - rim.at(-1)[2], rim[0][2] - z) / 0.35) + out, z];
    },
    top: (z) => read(top, z),
    front: rim.at(-1)[2],
    rear: rim[0][2],
  };
}

// the house on a body, closed all round: z = [foot of the windscreen, roof's front, roof's back, foot of the back window]; gives face(side, t, s): a point on its front, back, left or right, t along and s up, out metres off it
function house(f, { z: [a0, a1, a2, a3], belt, roof, wb, wr, r = 0.12, tone, crown = 0.05 }) {
  const n = 12;
  const stops = (p, q) => Array.from({ length: n }, (_, i) => mix(p, q, (i + 1) / (n + 1)));
  const [low, high] = [outline(wb, a0, a3, r, stops(a0 + r, a3 - r), 0.02), outline(wr, a1, a2, r, stops(a1 + r, a2 - r), 0.02)];
  const round = 0.07;
  const at = (u, v) => {
    const [p, q] = [point(low, u), point(high, u)];
    const t = v < 0.7 ? (v / 0.7) * (1 - round / (roof - belt)) : 1 - round / (roof - belt) + (round / (roof - belt)) * Math.sin(((v - 0.7) / 0.3) * (Math.PI / 2));
    const [x, z] = [mix(p[0], q[0], t), mix(p[1], q[1], t)];
    const draw = v < 0.7 ? 0 : round * (1 - Math.cos(((v - 0.7) / 0.3) * (Math.PI / 2)));
    const l = Math.hypot(x / wr, (z - (a1 + a2) / 2) / ((a2 - a1) / 2)) || 1;
    return [x - (draw * x) / wr / l, mix(belt, roof, t), z - (draw * (z - (a1 + a2) / 2)) / ((a2 - a1) / 2) / l];
  };
  f.sheet(BODY, at, low.length - 1, 10, { w: 2 * (a3 - a0) + 4 * wb, d: roof - belt, tone, spread: 0.03, flip: true });
  // its foot runs on down into the body, however that falls away under it
  f.sheet(BODY, (u, v) => { const [x, z] = point(low, u); return [x, mix(belt - 0.24, belt + 0.004, v), z]; }, low.length - 1, 1, { w: 2 * (a3 - a0) + 4 * wb, d: 0.24, tone, spread: 0.03, flip: true });
  const rim = Array.from({ length: (low.length + 1) / 2 }, (_, i) => at(i / (low.length - 1), 1));
  f.sheet(BODY, (u, v) => { const [x, y, z] = point(rim, v); const q = 2 * u - 1; return [q * x, y + crown * (1 - q * q) * clamp01(Math.min(z - rim.at(-1)[2], rim[0][2] - z) / 0.3), z]; }, 8, rim.length - 1, { w: 2 * wr, d: a2 - a1, tone, spread: 0.03, flip: true });
  const face = (side, t, s, out = 0.012) => {
    const [w, y] = [mix(wb, wr, s), mix(belt, roof, s)];
    if (side === 'front') return [mix(-w, w, t), y + out * 0.6, mix(a0, a1, s) - out];
    if (side === 'back') return [mix(w, -w, t), y + out * 0.3, mix(a3, a2, s) + out];
    const k = side === 'right' ? 1 : -1;
    return [k * (w + out), y, mix(mix(a0, a3, t), mix(a1, a2, t), s)];
  };
  // glass from t0 to t1 along a side and from s0 to s1 up it
  const glass = (side, t0, t1, s0 = 0.08, s1 = 0.86) => {
    const c = [face(side, t0, s0), face(side, t1, s0), face(side, t1, s1), face(side, t0, s1)];
    // each side is seen from its own outside
    glazed(f, ...(side === 'left' ? [c[1], c[0], c[3], c[2]] : c));
  };
  return { face, glass };
}
// a seam in the metal through points on it
const seam = (f, pts) => f.tube('void', pts, 0.0065, 4, { cap: false });
// one that lies on a deck, corner after corner [x, z]
const deckSeam = (f, S, pts) => seam(f, pts.flatMap(([x, z], i) => { if (!i) return [S.deck(x, z, 0.002)]; const [a, b] = pts[i - 1]; return [1, 2, 3, 4, 5].map((k) => S.deck(mix(a, x, k / 5), mix(b, z, k / 5), 0.002)); }));
// bumpers that follow nose or tail and turn the corner
function bumper(f, at, side, hw, y, z, k, { kind = 'steel', tone = 1.2, high = 0.15 } = {}) {
  // round the corner on the body's own outline, its ends let into the wings
  const turn = (s) => [[0.02, 0.06, 0.055], [0.07, 0.065, 0.03], [0.15, 0.06, 0.01], [0.27, 0.045, 0], [0.36, 0.012, 0]].map(([d, out, on]) => { const p = side(s, z - k * d, y, out); return [p[0], y, p[2] + k * on]; });
  const pts = [...turn(-1).reverse(), ...[-0.72, -0.4, 0, 0.4, 0.72].map((t) => at(t * hw, y, 0.085)), ...turn(1)];
  f.sweep(kind, k < 0 ? pts : pts.reverse(), high, 0.05, [0, 1, 0], { tone });
  for (const t of [-0.45, 0.45]) f.block(kind, at(t * hw, y, 0.11), [0.07, high + 0.06, 0.06], FLAT, { bevel: 0.02, tone });
}
// a lamp in its bezel on a point of the nose or tail, looking along k
function lamp(f, p, k, { round = 0, w = 0.3, h = 0.17, glass = 'sleep' } = {}) {
  f.within(p, [0, k > 0 ? 0 : Math.PI, 0], () => {
    if (round) {
      f.tube('steel', [[0, 0, -0.05], [0, 0, 0.02], [0, 0, 0.035], [0, 0, 0.03]], [round + 0.012, round + 0.022, round + 0.012, round - 0.004], 20, { tone: 1.8, cap: false });
      f.tube(`glow:${glass}`, [[0, 0, -0.03], [0, 0, 0.015], [0, 0, 0.03], [0, 0, 0.036]], [round, round, round * 0.7, 0.01], 18);
      return;
    }
    f.block('steel', [0, 0, -0.01], [w + 0.05, h + 0.05, 0.06], FLAT, { bevel: 0.012, tone: 1.6 });
    f.block(`glow:${glass}`, [0, 0, 0.018], [w, h, 0.03], FLAT, { bevel: 0.012 });
    for (let i = 1; i < 4; i++) f.plank('steel', [-w / 2, -h / 2 + (i * h) / 4, 0.035], [w / 2, -h / 2 + (i * h) / 4, 0.035], 0.004, 0.003, { n: [0, 0, 1] });
  });
}
// a grille on the nose: a dark mouth framed in steel, crossed by bars; upright: they stand
function grille(f, at, w, h, y, { bars = 6, upright = false, badge = true } = {}) {
  const p = at(0, y, 0.004);
  f.within(p, [0, Math.PI, 0], () => {
    f.block('void', [0, 0, -0.02], [w, h, 0.07], FLAT, { bevel: 0.01 });
    for (const k of [-1, 1]) {
      f.plank('steel', [k * w * 0.5, -h / 2 - 0.02, 0.018], [k * w * 0.5, h / 2 + 0.02, 0.018], 0.035, 0.035, { n: [0, 0, 1], tone: 1.7 });
      f.plank('steel', [-w / 2 - 0.02, k * h * 0.5, 0.018], [w / 2 + 0.02, k * h * 0.5, 0.018], 0.035, 0.035, { n: [0, 0, 1], tone: 1.7 });
    }
    for (let i = 1; i < bars; i++) {
      const t = -0.5 + i / bars;
      if (upright) f.plank('steel', [t * w, -h / 2, 0.02], [t * w, h / 2, 0.02], 0.02, 0.022, { n: [0, 0, 1], tone: 1.4 });
      else f.plank('steel', [-w / 2, t * h, 0.02], [w / 2, t * h, 0.02], 0.016, 0.022, { n: [0, 0, 1], tone: 1.4 });
    }
    if (badge) f.tube('steel', [[0, 0, 0.02], [0, 0, 0.045]], [0.05, 0.045], 14, { tone: 1.9 });
  });
}
// a number plate on nose or tail: the town over its number, green on white; small cars wear yellow
function plate(f, p, k, small = false) {
  f.within(p, [0, k > 0 ? 0 : Math.PI, 0], () => {
    f.block('paint', [0, 0, 0.01], [0.33, 0.165, 0.012], FLAT, { bevel: 0.003, tone: small ? [1.05, 0.74, 0.08] : [1.05, 1.05, 1] });
    const ink = small ? 0.04 : [0.02, 0.2, 0.1];
    write(f, '黒野', [-0.02, 0.048, 0.02], 0.05, { tone: ink });
    for (let i = 0; i < 5; i++) if (i !== 2) f.block('void', [-0.1 + i * 0.055, -0.028, 0.018], [0.018 + 0.014 * (i % 2), 0.08, 0.003], FLAT, { bevel: 0.001 });
  });
}
// a door mirror on its arm
function mirror(f, p, k) {
  f.tube('steel', [p, [p[0] + k * 0.08, p[1] + 0.05, p[2]]], 0.012, 6);
  f.block('steel', [p[0] + k * 0.14, p[1] + 0.09, p[2]], [0.17, 0.12, 0.06], [0, k * 0.2, 0], { bevel: 0.025, tone: 1.2 });
  f.block('china', [p[0] + k * 0.14, p[1] + 0.09, p[2] + 0.033], [0.14, 0.09, 0.006], [0, k * 0.2, 0], { bevel: 0.004, tone: GLASS });
}

// ordinary cars: a saloon, an estate, a small hatchback and a pickup
const CARS = {
  saloon: { hw: 0.85, z0: -2.3, z1: 2.3, lo: 0.26, top: [[-2.3, 0.76], [-2.0, 0.82], [-1, 0.88], [0, 0.92], [1.3, 0.94], [2.0, 0.93], [2.3, 0.88]], z: [-0.92, -0.42, 0.9, 1.34], roof: 1.4, wr: 0.67, doors: [-0.78, 0.18, 1.02], round: 0.07 },
  estate: { hw: 0.9, z0: -2.32, z1: 2.32, lo: 0.27, top: [[-2.32, 0.76], [-1.9, 0.86], [-1, 0.92], [0, 0.95], [2.32, 0.95]], z: [-0.98, -0.38, 2.02, 2.24], roof: 1.5, wr: 0.7, rack: true, doors: [-0.8, 0.2, 1.08], wagon: true },
  hatch: { hw: 0.74, z0: -1.68, z1: 1.68, lo: 0.25, zs: [-1.12, 1.1], rad: 0.28, top: [[-1.68, 0.84], [-1.5, 0.92], [-1.1, 0.98], [1.68, 1.0]], z: [-1.16, -0.74, 1.5, 1.63], roof: 1.74, wr: 0.62, doors: [-0.86, 0.1, 0.96], round: 0.07, wagon: true, small: true },
};
function common(f, type, { tone = PAINTS[0], flat = [], beam = false, tones = [{ tone }], hub = true, roofTone = tone, front = 1 } = {}) {
  const C = CARS[type];
  const { hw, z0, z1, lo, top, roof, z, doors, zs = [-1.38, 1.38], rad = 0.33 } = C;
  const S = shell(f, { hw, z0, z1, lo, top, zs, rad, tones });
  const belt = S.top(z[0]) - 0.015;
  const H = house(f, { z, belt, roof, wb: hw - 0.085, wr: C.wr ?? hw - 0.24, tone: roofTone });
  H.glass('front', 0.07, 0.93);
  H.glass('back', 0.08, 0.92, 0.12, 0.84);
  // side windows meet the doors' own edges
  const t = (q) => (q - z[0]) / (z[3] - z[0]);
  const cuts = [0.1, ...doors.slice(1, doors.length === 3 ? 3 : 2).map(t), ...(C.wagon ? [0.93] : doors.length === 3 && t(doors[2]) < 0.8 ? [0.92] : [])];
  for (const side of ['left', 'right']) for (let i = 1; i < cuts.length; i++) if (cuts[i] - cuts[i - 1] > 0.1) H.glass(side, cuts[i - 1] + 0.012, cuts[i] - 0.022);
  wheels(f, zs.flatMap((q) => [[-hw + 0.13, q], [hw - 0.13, q]]), rad, 0.21, flat, { hub });
  // the nose
  const y = mix(lo, top[0][1], 0.72);
  grille(f, S.nose, hw * 1.02 * front, (top[0][1] - lo) * 0.36, y, { upright: C.upright, bars: C.upright ? 11 : 6 });
  for (const k of [-1, 1]) {
    lamp(f, S.nose(k * hw * 0.73, y, 0.006), -1, C.round ? { round: C.round } : { w: 0.3, h: 0.17 });
    if (beam) f.mark('beam', S.nose(k * hw * 0.73, y, 0.08), { colour: 'beam', sleeps: true, pair: true });
    f.block('glow:dead', S.nose(k * hw * 0.62, y - 0.17, 0.012), [0.15, 0.05, 0.03], FLAT, { bevel: 0.01 });
  }
  const by = mix(lo, top[0][1], 0.28);
  bumper(f, S.nose, S.side, hw, by, z0, -1);
  bumper(f, S.tail, S.side, hw, by, z1, 1);
  plate(f, S.nose(0, by - 0.01, 0.12), -1, C.small);
  // the bonnet's seams, wipers and a mirror each side
  const nz = S.front + 0.12;
  deckSeam(f, S, [[-0.76, z[0] - 0.06], [-0.74, (nz + z[0]) / 2], [-0.7, nz], [0, nz - 0.05], [0.7, nz], [0.74, (nz + z[0]) / 2], [0.76, z[0] - 0.06]].map(([x, q]) => [x * hw, q]));
  for (const x of [-0.42, 0.12]) f.tube('iron', [H.face('front', 0.5 + x / 2 / hw, 0.02, 0.03), H.face('front', 0.66 + x / 2 / hw, 0.34, 0.03), H.face('front', 0.74 + x / 2 / hw, 0.44, 0.03)], 0.007, 5);
  for (const k of [-1, 1]) mirror(f, H.face(k > 0 ? 'right' : 'left', 0.13, 0.04, 0), k);
  // the doors: seams, handles, a strip of trim, the filler's flap
  for (const k of [-1, 1]) {
    const line = (q, y0 = lo + 0.07) => seam(f, [y0, mix(y0, S.top(q), 0.35), mix(y0, S.top(q), 0.65), mix(y0, S.top(q), 0.88)].map((h) => S.side(k, q, h, 0.001)));
    const arch = zs[1] - rad - 0.075;
    doors.forEach((q) => line(q, q > arch ? rad * 2 + 0.12 : lo + 0.07));
    seam(f, [doors[0], mix(doors[0], doors.at(-1), 0.5), Math.min(doors.at(-1), arch - 0.02)].map((q) => S.side(k, q, lo + 0.07, 0.001)));
    doors.slice(1).forEach((q) => f.sweep('steel', [S.side(k, q - 0.26, S.top(q) - 0.13, 0.012), S.side(k, q - 0.24, S.top(q) - 0.13, 0.034), S.side(k, q - 0.1, S.top(q) - 0.13, 0.034), S.side(k, q - 0.08, S.top(q) - 0.13, 0.012)], 0.024, 0.014, [k, 0, 0], { tone: 1.8 }));
    const strip = mix(lo, S.top(0), 0.5);
    f.tube('steel', [zs[0] + rad + 0.12, 0, zs[1] - rad - 0.12].map((q) => S.side(k, q, strip, 0.004)), 0.011, 5, { tone: 1.6 });
    if (k > 0) seam(f, ring(0.075, 14).map(([a, b]) => S.side(k, Math.min(z1 - 0.32, zs[1] + 0.2) + a, S.top(zs[1]) - 0.16 + b, 0.001)));
  }
  // the tail: lamps, a lid with its seams, lock and plate, a pipe
  const ty = mix(lo, top.at(-1)[1], 0.68);
  const th = top.at(-1)[1] - lo;
  for (const k of [-1, 1]) {
    lamp(f, S.tail(k * hw * 0.78, ty, 0.006), 1, { w: 0.22, h: 0.15, glass: 'sleepred' });
    f.block('glow:dead', S.tail(k * hw * 0.78, ty - 0.12, 0.012), [0.2, 0.05, 0.03], FLAT, { bevel: 0.01 });
  }
  const [lw, l0] = [hw * 0.6, lo + th * 0.42];
  seam(f, [S.tail(-lw, top.at(-1)[1] - 0.05, 0.002), S.tail(-lw, l0, 0.002), S.tail(0, l0, 0.002), S.tail(lw, l0, 0.002), S.tail(lw, top.at(-1)[1] - 0.05, 0.002)]);
  if (!C.wagon) deckSeam(f, S, [[-lw * 1.1, S.rear - 0.08], [-lw * 1.15, z[3] + 0.08], [lw * 1.15, z[3] + 0.08], [lw * 1.1, S.rear - 0.08]]);
  f.block('steel', S.tail(0, ty + 0.1, 0.014), [0.16, 0.035, 0.03], FLAT, { bevel: 0.01, tone: 1.8 });
  plate(f, S.tail(0, ty - 0.05, 0.004), 1, C.small);
  f.tube('rust', [[-hw * 0.55, lo + 0.02, z1 - 0.5], [-hw * 0.55, lo, z1 + 0.03]], 0.026, 9, { cap: false, tone: 1.2 });
  f.tube('iron', [S.deck(hw * 0.72, z[0] - 0.12), [hw * 0.74, roof + 0.05, z[0] + 0.12]], [0.006, 0.0025], 5);
  if (C.rack) {
    // bars across the roof, two pairs of skis tied to them
    for (const q of [-0.05, 1.45]) f.tube('iron', [[-0.66, roof - 0.04, q], [-0.66, roof + 0.09, q], [0.66, roof + 0.09, q], [0.66, roof - 0.04, q]], 0.016, 6, { tone: 1.4 });
    for (const [x, tone] of [[-0.42, [0.62, 0.1, 0.08]], [-0.32, [0.62, 0.1, 0.08]], [-0.14, [0.1, 0.24, 0.42]], [-0.04, [0.1, 0.24, 0.42]]]) { f.plank('hull', [x, roof + 0.12, -0.35], [x, roof + 0.12, 1.65], 0.075, 0.02, { tone }); f.plank('hull', [x, roof + 0.12, -0.35], [x, roof + 0.2, -0.52], 0.075, 0.016, { tone }); }
  }
  return { hw, roof, S, H, z };

}

// a patrol car: white above, black below, the town's police on its doors, a red bar of lights
function police(f, o) {
  const [black, white] = [[0.05, 0.055, 0.07], [0.8, 0.82, 0.82]];
  const { z0 } = CARS.saloon;
  const { roof, S, H } = common(f, 'saloon', { ...o, beam: true, roofTone: white, tones: [{ tone: black, on: (x, y) => y < 0.64, deck: false }, { tone: white, on: (x, y) => y >= 0.64, deck: true }] });
  for (const k of [-1, 1]) {
    // its name along the doors, and a gold star on the nose
    f.within(S.side(k, 0.05, 0.5, 0.014), [0, (k * Math.PI) / 2, 0], () => write(f, '黒野警察', FLAT, 0.19, { gap: 1.25, tone: 1.1 }));
  }
  f.within(S.nose(0, 0.7, 0.03), [0, Math.PI, 0], () => f.slab('brass', Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; const q = i % 2 ? 0.03 : 0.07; return [-q * Math.sin(a), q * Math.cos(a)]; }), 0.012, { tone: 1.3 }));

  // the bar across the roof: red one side, blue the other, white between
  const y = roof + 0.05;
  for (const x of [-0.42, 0.42]) f.block('iron', [x, y + 0.02, 0.16], [0.07, 0.08, 0.2], FLAT, { bevel: 0.015 });
  f.block('iron', [0, y + 0.07, 0.16], [1.24, 0.035, 0.27], FLAT, { bevel: 0.012 });
  for (const [k, c] of [[-1, 'sleepred'], [1, 'sleepred']]) for (let i = 0; i < 2; i++) f.block(`glow:${c}`, [k * (0.21 + i * 0.255), y + 0.14, 0.16], [0.24, 0.1, 0.22], FLAT, { bevel: 0.03 });
  f.block('glow:sleep', [0, y + 0.13, 0.16], [0.15, 0.08, 0.18], FLAT, { bevel: 0.02 });
  for (const x of [-0.6, 0.6]) f.block('steel', [x, y + 0.13, 0.16], [0.03, 0.12, 0.25], FLAT, { bevel: 0.01, tone: 1.4 });
  f.mark('lamp', [0, y + 0.14, 0.16], { colour: 'red', power: 5, reach: 9, halo: 0.6, up: 0, sleeps: true });
  // the push bar on its bolts, and a spotlight by the windscreen
  const q = z0 - 0.2;
  for (const k of [-0.34, 0.34]) f.tube('iron', [[k, 0.34, z0 + 0.1], [k, 0.36, q], [k, 0.8, q - 0.01], [k * 0.9, 0.88, q + 0.05]], 0.028, 8, { tone: 1.5 });
  for (const h of [0.48, 0.78]) f.tube('iron', [[-0.34, h, q], [0.34, h, q]], 0.026, 8, { tone: 1.5 });
  const p = H.face('left', 0.03, 0.12, 0.05);
  f.within(p, [0, Math.PI, 0], () => (f.tube('steel', [[0, 0, -0.08], [0, 0, 0.02], [0, 0, 0.05]], [0.03, 0.065, 0.068], 14, { tone: 1.7, cap: false }), f.tube('glow:sleep', [[0, 0, 0.03], [0, 0, 0.045]], 0.06, 14)));
}

// a small truck of the farms: a short upright cab over its front wheels, a low bed with sides that drop
function truck(f, { tone = PAINTS[0], flat = [] } = {}) {
  const [hw, z0, z1] = [0.73, -1.66, 1.68];
  const S = shell(f, { hw, z0, z1: -0.46, lo: 0.3, top: [[z0, 0.98], [-1.5, 1.02], [-0.46, 1.04]], zs: [-1.02], rad: 0.27, r: 0.1, round: 0.05, bow: 0.05, lean: 0.03, back: 0.01, tones: [{ tone }] });
  const H = house(f, { z: [-1.56, -1.32, -0.56, -0.5], belt: 1.01, roof: 1.77, wb: hw - 0.05, wr: hw - 0.1, r: 0.08, tone });
  H.glass('front', 0.06, 0.94, 0.05, 0.84);
  H.glass('back', 0.14, 0.86, 0.2, 0.8);
  for (const side of ['left', 'right']) H.glass(side, 0.12, 0.84, 0.05, 0.82);
  grille(f, S.nose, 0.52, 0.1, 0.78, { bars: 3, badge: false });
  for (const k of [-1, 1]) {
    lamp(f, S.nose(k * 0.5, 0.74, 0.006), -1, { round: 0.085 });
    f.block('glow:dead', S.nose(k * 0.62, 0.56, 0.012), [0.12, 0.05, 0.03], FLAT, { bevel: 0.01 });
    mirror(f, H.face(k > 0 ? 'right' : 'left', 0.05, 0.12, 0), k);
    seam(f, [[-1.42, 0.62], [-1.42, 1.0], [-0.56, 1.0], [-0.56, 0.42], [-0.66, 0.42]].map(([q, y]) => S.side(k, q, y, 0.002)));
    f.block('steel', S.side(k, -0.68, 0.9, 0.016), [0.02, 0.035, 0.13], FLAT, { bevel: 0.008, tone: 1.6 });
  }
  for (const x of [-0.3, 0.2]) f.tube('iron', [H.face('front', 0.5 + x / 1.4, 0.02, 0.02), H.face('front', 0.68 + x / 1.4, 0.4, 0.02)], 0.007, 5);
  bumper(f, S.nose, S.side, hw, 0.42, z0, -1, { kind: 'hull', tone, high: 0.16 });
  plate(f, S.nose(0, 0.42, 0.12), -1, true);
  // the frame, the bed's floor and its three sides, hooks and ribs on them
  f.block('iron', [0, 0.5, 0.6], [0.86, 0.22, 2.1], FLAT, { bevel: 0.02, tone: 1.1 });
  const [b0, b1, y, h] = [-0.4, z1 - 0.02, 0.64, 0.3];
  f.block('steel', [0, y, (b0 + b1) / 2], [2 * hw - 0.02, 0.06, b1 - b0], FLAT, { bevel: 0.006, tone: 0.9 });
  f.block(BODY, [0, y + 0.36, b0 + 0.02], [2 * hw - 0.04, 0.72, 0.035], FLAT, { bevel: 0.006, tone });
  f.tube('steel', [[-0.6, y + 0.7, b0 + 0.02], [-0.6, 1.62, b0 + 0.02], [0.6, 1.62, b0 + 0.02], [0.6, y + 0.7, b0 + 0.02]], 0.018, 7, { tone: 1.5 });
  for (const k of [-1, 1]) {
    f.block(BODY, [k * (hw - 0.015), y + h / 2, (b0 + b1) / 2], [0.03, h, b1 - b0], FLAT, { bevel: 0.005, tone });
    for (let i = 0; i < 6; i++) f.block(BODY, [k * (hw + 0.006), y + h / 2, b0 + 0.18 + i * 0.35], [0.018, h - 0.06, 0.06], FLAT, { bevel: 0.006, tone });
    for (const q of [b0 + 0.02, b1 - 0.03]) f.block('steel', [k * (hw + 0.016), y + h - 0.07, q], [0.02, 0.1, 0.045], FLAT, { bevel: 0.004, tone: 1.7 });
    lamp(f, [k * 0.56, 0.5, z1 - 0.03], 1, { w: 0.24, h: 0.09, glass: 'sleepred' });
    f.within([k * 0.6, 0.27, 1.02], FLAT, () => { for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; f.plank('iron', [0, 0.33 * Math.sin(a), -0.33 * Math.cos(a)], [0, 0.33 * Math.sin(a + 0.3), -0.33 * Math.cos(a + 0.3)], 0.2, 0.02, { n: [0, Math.sin(a), -Math.cos(a)], tone: 1.1 }); } });
  }
  f.block(BODY, [0, y + h / 2, b1 - 0.012], [2 * hw - 0.02, h, 0.03], FLAT, { bevel: 0.005, tone });
  f.block('iron', [0, 0.5, z1 - 0.08], [2 * hw - 0.1, 0.14, 0.06], FLAT, { bevel: 0.01, tone: 1.2 });
  plate(f, [0, 0.5, z1 - 0.05], 1, true);
  // what was on it: boxes of apples and a can of paraffin
  for (const [x, q, t, up] of [[-0.34, 0.02, 0.06, 0], [-0.32, 0.5, -0.04, 0], [-0.33, 0.24, 0.1, 1]]) f.within([x, y + 0.03 + up * 0.31, q], [0, t, 0], () => {
    for (const k of [-1, 1]) { for (const v of [0.07, 0.17, 0.27]) f.plank('wood', [k * 0.29, v, -0.17], [k * 0.29, v, 0.17], 0.085, 0.014, { n: [1, 0, 0], tone: 1.2 }), f.plank('wood', [-0.29, v, k * 0.17], [0.29, v, k * 0.17], 0.085, 0.014, { n: [0, 0, 1], tone: 1.2 }); }
    f.block('wood', [0, 0.02, 0], [0.57, 0.02, 0.33], FLAT, { bevel: 0.004 });
    if (up) for (let i = 0; i < 8; i++) f.stone('leafmetal', [-0.2 + (i % 4) * 0.13, 0.22, i < 4 ? -0.07 : 0.07], [0.1, 0.09, 0.1], FLAT, { round: 1, n: 3, tone: [0.5, 0.06, 0.05] });
  });
  f.block('leafplastic', [0.42, y + 0.2, 0.1], [0.3, 0.34, 0.2], [0, 0.3, 0], { bevel: 0.03, tone: [0.7, 0.08, 0.06] });
  wheels(f, [[-hw + 0.1, -1.02], [hw - 0.1, -1.02], [-hw + 0.1, 1.02], [hw - 0.1, 1.02]], 0.27, 0.15, flat, { hub: false });
}

// a snowplough: the works' orange lorry with a great blade before it and a lamp that turned on its roof
function plow(f, o = {}) {
  const tone = [0.78, 0.3, 0.04];
  lorry(f, { ...o, bare: true, hoops: false, tone });
  // the blade, higher at its left, curled over at the top, striped along its foot
  const blade = (u, v) => { const x = mix(-1.5, 1.5, u); const h = mix(1.36, 1.02, u); const a = mix(0, 2.0, v); return [x, 0.14 + (h * (1 - Math.cos(a))) / (1 - Math.cos(2.0)), -4.02 - 0.34 * Math.abs(x) ** 1.2 * -0.5 - 0.4 * Math.sin(a) + 0.12 * v]; };
  twofold(f, BODY, blade, 18, 9, { w: 3, d: 1.6, tone });
  for (const u of [0, 1]) f.tube('iron', Array.from({ length: 10 }, (_, i) => blade(u, i / 9)), 0.025, 6, { tone: 1.4 });
  for (const v of [0, 1]) f.tube('iron', Array.from({ length: 13 }, (_, i) => blade(i / 12, v)), v ? 0.03 : 0.045, 6, { tone: 1.4 });
  for (const u of [0.18, 0.36, 0.64, 0.82]) f.sweep('iron', [0.05, 0.3, 0.6, 0.9].map((v) => { const p = blade(u, v); return [p[0], p[1], p[2] + 0.05]; }), 0.07, 0.08, [1, 0, 0], { tone: 1.3 });
  for (const k of [-1, 1]) for (const [y, q] of [[0.5, 0.36], [0.94, 0.3]]) f.tube('iron', [[k * 0.6, y, blade(0.5 + k * 0.2, q)[2] + 0.04], [k * 0.5, 0.82, -3.5]], 0.05, 9, { tone: 1.5 });
  // its name on a board over the cab, and the lamp
  f.within([0, 2.74, -1.72], [0, Math.PI, 0], () => { f.block(BODY, FLAT, [1.3, 0.3, 0.08], FLAT, { bevel: 0.02, tone: [1.05, 1.05, 1] }); write(f, '除雪車', [0, 0, 0.045], 0.22, { gap: 1.4, tone: [0.62, 0.05, 0.03] }); });
  for (const x of [-0.5, 0.5]) f.block('iron', [x, 2.58, -1.72], [0.05, 0.14, 0.05], FLAT, { bevel: 0.01 });
  f.block('iron', [0.62, 2.6, -1.2], [0.24, 0.08, 0.24], FLAT, { bevel: 0.02 });
  f.tube('glow:sleep', [[0.62, 2.62, -1.2], [0.62, 2.76, -1.2], [0.62, 2.8, -1.2]], [0.09, 0.085, 0.03], 14);
  for (const k of [-1, 1]) f.within([k * 1.17, 1.53, 1.6], [0, (k * Math.PI) / 2, 0], () => write(f, '黒野町', [0, 0, 0.036], 0.34, { gap: 1.4, tone: 1.1 }));
}

// a panel van
function van(f, { tone = [0.6, 0.62, 0.62], flat = [] } = {}) {
  const [hw, z0, z1, lo, roof] = [0.9, -2.36, 2.4, 0.3, 2.04];
  const zs = [-1.5, 1.46];
  const S = shell(f, { hw, z0, z1, lo, top: [[z0, 1.06], [-2.2, 1.14], [-1.9, 1.2], [-1, 1.22], [z1, 1.22]], zs, rad: 0.36, r: 0.16, back: 0.01, tones: [{ tone }] });
  const z = [-2.2, -1.74, 2.3, 2.36];
  const H = house(f, { z, belt: 1.19, roof, wb: hw - 0.055, wr: hw - 0.12, tone, r: 0.1 });
  H.glass('front', 0.06, 0.94, 0.05, 0.72);
  for (const side of ['left', 'right']) { H.glass(side, 0.055, 0.225, 0.06, 0.66); H.glass(side, 0.29, 0.53, 0.06, 0.66); }
  for (const t of [[0.1, 0.44], [0.56, 0.9]]) H.glass('back', ...t, 0.16, 0.62);
  wheels(f, zs.flatMap((q) => [[-hw + 0.14, q], [hw - 0.14, q]]), 0.36, 0.23, flat, { hub: false });
  grille(f, S.nose, 1.0, 0.24, 0.79, { bars: 5 });
  for (const k of [-1, 1]) {
    lamp(f, S.nose(k * 0.72, 0.79, 0.006), -1, { w: 0.26, h: 0.22 });
    lamp(f, S.tail(k * 0.84, 0.92, 0.006), 1, { w: 0.13, h: 0.34, glass: 'sleepred' });
    mirror(f, H.face(k > 0 ? 'right' : 'left', 0.05, 0.1, 0), k);
    // cab door, a sliding door and its rail, ribs pressed in the panels
    const up = (q, y0 = lo + 0.07) => seam(f, [S.side(k, q, y0, 0.002), S.side(k, q, 0.8, 0.002), S.side(k, q, 1.14, 0.002)]);
    const wall = (t) => seam(f, [H.face(k > 0 ? 'right' : 'left', t, 0.02, 0.003), H.face(k > 0 ? 'right' : 'left', t, 0.86, 0.003)]);
    [-1.12, -0.82, 0.42].forEach((q, i) => (i || up(q, 0.84), i && up(q), wall((q - z[0]) / (z[3] - z[0]))));
    f.plank('steel', S.side(k, 0.5, 1.12, 0.012), S.side(k, 2.2, 1.12, 0.012), 0.035, 0.02, { n: [k, 0, 0], tone: 1.4 });
    for (const q of [-0.94, -0.7]) f.block('steel', S.side(k, q, 1.04, 0.02), [0.02, 0.035, 0.15], FLAT, { bevel: 0.008, tone: 1.8 });
    for (const y of [0.3, 0.5]) f.plank(BODY, H.face(k > 0 ? 'right' : 'left', 0.6, y, 0.006), H.face(k > 0 ? 'right' : 'left', 0.95, y, 0.006), 0.05, 0.016, { n: [k, 0.1, 0], tone });
    for (const [q, r] of [[0.02, 0.86], [0.5, 1]]) f.block('steel', H.face('back', 0.5 + k * 0.42, q === 0.02 ? 0.12 : 0.7, 0.01), [0.05, 0.12, 0.03], FLAT, { bevel: 0.008, tone: 1.2 * r });
  }
  bumper(f, S.nose, S.side, hw, 0.48, z0, -1, { kind: 'rubber', tone: 1.8, high: 0.2 });
  bumper(f, S.tail, S.side, hw, 0.46, z1, 1, { kind: 'steel', tone: 0.9 });
  plate(f, S.nose(0, 0.47, 0.12), -1), plate(f, S.tail(0.4, 0.8, 0.006), 1);
  seam(f, [S.tail(0, lo + 0.1, 0.004), S.tail(0, 1.18, 0.004)]), seam(f, [H.face('back', 0.5, 0, 0.006), H.face('back', 0.5, 0.9, 0.006)]);
  f.block('steel', S.tail(-0.12, 0.98, 0.02), [0.05, 0.16, 0.03], FLAT, { bevel: 0.01, tone: 1.7 });
  for (const x of [-0.5, 0.15]) f.tube('iron', [H.face('front', 0.5 + x / 2, 0.02, 0.03), H.face('front', 0.68 + x / 2, 0.4, 0.03)], 0.008, 5);
  for (const k of [-1, 1]) f.within(S.side(k, 1.2, 0.92, 0.012), [0, (k * Math.PI) / 2, 0], () => write(f, '黒野運送', FLAT, 0.2, { gap: 1.2, tone: [0.05, 0.14, 0.4] }));
  // its rack, a ladder still on it
  for (const q of [-0.9, 0.6, 2.1]) f.tube('iron', [[-0.78, roof - 0.03, q], [-0.78, roof + 0.16, q], [0.78, roof + 0.16, q], [0.78, roof - 0.03, q]], 0.02, 6, { tone: 1.4 });
  for (const x of [-0.1, 0.28]) f.plank('wood', [x, roof + 0.21, -1.2], [x, roof + 0.21, 2.3], 0.05, 0.05, {});
  for (let q = -1; q < 2.2; q += 0.34) f.plank('wood', [-0.1, roof + 0.21, q], [0.28, roof + 0.21, q], 0.035, 0.035, {});
}

// the coach that was to take people out: windows down a long body, its door shut
function coach(f, { tone = [0.12, 0.2, 0.42] } = {}) {
  const [hw, z1, lo, H1] = [1.24, 5.2, 0.4, 2.86];
  const zs = [-3.2, 2.9];
  const cream = [0.82, 0.78, 0.66];
  const [d0, d1] = [-4.78, -3.84];
  const S = shell(f, {
    hw, z0: -z1, z1, lo, top: [[-z1, H1 - 0.06], [-4.6, H1], [4.6, H1], [z1, H1 - 0.06]], zs, rad: 0.48, r: 0.3, round: 0.24, bow: 0.12, lean: 0.14, back: 0.05, crown: 0.13, rows: 16,
    tones: [{ tone, on: (x, y) => y < 1.42, deck: false }, { tone: cream, on: (x, y) => y >= 1.42, deck: true }],
  });
  for (const k of [-1, 1]) {
    // window after window, each in rubber with a bar across it
    for (let i = 0; i < 7; i++) {
      const z = -3.02 + i * 1.18;
      if (z > 4.6) break;
      const [a, b] = [z - 0.51, z + 0.51];
      const c = [S.side(k, a, 1.58, 0.014), S.side(k, b, 1.58, 0.014), S.side(k, b, 2.4, 0.014), S.side(k, a, 2.4, 0.014)];
      glazed(f, ...(k < 0 ? [c[1], c[0], c[3], c[2]] : c));
      f.plank('steel', S.side(k, a, 2.18, 0.022), S.side(k, b, 2.18, 0.022), 0.03, 0.02, { n: [k, 0, 0], tone: 1.4 });
    }
    if (k > 0) wrapped(f, (u, v) => S.side(k, mix(-4.7, -3.72, u), mix(1.52, 2.4, v), 0.016), true);
    // rub rails, and hatches to the hold
    for (const [y, h] of [[1.42, 0.05], [1.12, 0.03]]) f.sweep('steel', [k < 0 ? d1 + 0.03 : -4.8, -3, 0, 3, 4.8].map((z) => S.side(k, z, y, 0.012)), h, 0.025, [0, 1, 0], { tone: 1.5 });
    for (const z of [-1.75, -0.55, 0.65, 1.8]) {
      seam(f, [[z - 0.55, 0.5], [z - 0.55, 1.04], [z + 0.55, 1.04], [z + 0.55, 0.5], [z - 0.55, 0.5]].map(([q, y]) => S.side(k, q, y, 0.002)));
      f.block('steel', S.side(k, z, 0.58, 0.018), [0.025, 0.04, 0.18], FLAT, { bevel: 0.008, tone: 1.7 });
    }
    // mirrors on their long arms
    f.tube('iron', [[k * 0.98, 2.62, -5.02], [k * 1.24, 2.56, -5.32], [k * 1.32, 2.36, -5.36]], 0.018, 7, { tone: 1.6 });
    f.block('iron', [k * 1.33, 2.12, -5.36], [0.2, 0.42, 0.07], [0, k * 0.2, 0], { bevel: 0.03, tone: 1.4 });
    f.block('china', [k * 1.33, 2.12, -5.322], [0.16, 0.37, 0.006], [0, k * 0.2, 0], { bevel: 0.01, tone: GLASS });
    // lamps, front and back
    for (const x of [0.92, 0.68]) lamp(f, S.nose(k * x, 0.88, 0.006), -1, { round: 0.1 });
    lamp(f, S.tail(k * 0.98, 0.98, 0.006), 1, { w: 0.16, h: 0.36, glass: 'sleepred' });
    for (const x of [0.4, 0.75]) f.block('glow:sleep', S.nose(k * x, 2.74, 0.012), [0.12, 0.05, 0.03], FLAT, { bevel: 0.01 });
  }
  // a windscreen in two halves, where it was going over them
  for (const k of [-1, 1]) {
    const [a, b] = k > 0 ? [0.045, 1.0] : [-1.0, -0.045];
    wrapped(f, (u, v) => S.nose(mix(a, b, u), mix(1.48, 2.34, v), 0.016), true);
    f.tube('iron', [S.nose(k * 0.2, 1.42, 0.03), S.nose(k * 0.62, 1.86, 0.035)], 0.01, 5);
    wrapped(f, (u, v) => S.tail(k > 0 ? mix(0.05, 0.86, u) : mix(-0.86, -0.05, u), mix(1.56, 2.3, v), 0.014));
  }
  f.block('void', S.nose(0, 2.56, 0.0), [1.36, 0.24, 0.05], FLAT, { bevel: 0.01 });
  f.within([0, 2.56, S.nose(0, 2.56, 0.029)[2]], [0, Math.PI, 0], () => write(f, '塔ヶ原行', FLAT, 0.2, { gap: 1.35, tone: [1.2, 0.85, 0.3] }));
  for (const k of [-1, 1]) {
    f.within(S.side(k, 1.2, 1.24, 0.02), [0, (k * Math.PI) / 2, 0], () => write(f, '黒野観光', FLAT, 0.28, { gap: 1.5, tone: 1.1 }));
    f.sweep('hull', [k < 0 ? d1 + 0.05 : -4.7, -3, 0, 3, 4.75].map((z) => S.side(k, z, 1.36, 0.01)), 0.06, 0.012, [0, 1, 0], { tone: [0.7, 0.08, 0.06] });
  }
  grille(f, S.nose, 0.98, 0.3, 0.88, { bars: 7 });
  for (let i = 0; i < 8; i++) f.plank('void', S.tail(-0.66, 0.72 + i * 0.075, 0.004), S.tail(0.66, 0.72 + i * 0.075, 0.004), 0.035, 0.01, { n: [0, 0, 1] });
  seam(f, [S.tail(-0.74, 0.62, 0.002), S.tail(-0.74, 1.36, 0.002), S.tail(0.74, 1.36, 0.002), S.tail(0.74, 0.62, 0.002), S.tail(-0.74, 0.62, 0.002)]);
  bumper(f, S.nose, S.side, hw, 0.52, -z1, -1, { high: 0.24 });
  bumper(f, S.tail, S.side, hw, 0.52, z1, 1, { high: 0.22 });
  plate(f, S.nose(0, 0.53, 0.12), -1), plate(f, S.tail(0, 1.47, 0.004), 1);
  // its door, shut: two leaves with a tall pane in each, rubber where they meet, and a grip
  const zm = (d0 + d1) / 2;
  const up = [0.5, 0.8, 1.1, 1.42, 1.75, 2.1, 2.4];
  for (const [a, b] of [[d0 + 0.03, zm - 0.02], [zm + 0.02, d1 - 0.03]]) {
    for (const z of [a, b]) f.sweep('steel', up.map((y) => S.side(-1, z, y, 0.014)), 0.045, 0.026, [0, 0, 1], { tone: 1.2 });
    for (const y of [0.5, 0.86, 2.4]) f.sweep('steel', [a, (a + b) / 2, b].map((z) => S.side(-1, z, y, 0.014)), 0.05, 0.026, [0, 1, 0], { tone: 1.2 });
    wrapped(f, (u, v) => S.side(-1, mix(a + 0.03, b - 0.03, u), mix(0.9, 2.36, v), 0.016));
  }
  f.sweep('rubber', up.map((y) => S.side(-1, zm, y, 0.018)), 0.03, 0.03, [0, 0, 1], {});
  f.tube('steel', [S.side(-1, zm + 0.09, 1.02, 0.02), S.side(-1, zm + 0.09, 1.06, 0.07), S.side(-1, zm + 0.09, 1.5, 0.07), S.side(-1, zm + 0.09, 1.54, 0.02)], 0.014, 7, { tone: 1.8 });
  // hatches in the roof, and cases on its rack
  for (const z of [-2.6, 1.9]) f.block(BODY, [0, H1 + 0.15, z], [0.7, 0.12, 0.8], FLAT, { bevel: 0.04, tone: cream });
  for (const k of [-1, 1]) f.tube('steel', [[k * 0.72, H1 + 0.06, -1.6], [k * 0.72, H1 + 0.28, -1.5], [k * 0.72, H1 + 0.28, 1.1], [k * 0.72, H1 + 0.06, 1.2]], 0.018, 7, { tone: 1.5 });
  for (const [x, z, w, d, t, c] of [[-0.3, -1.1, 0.5, 0.75, 0.1, [0.5, 0.3, 0.16]], [0.32, -0.7, 0.46, 0.66, -0.2, [0.3, 0.36, 0.4]], [-0.2, 0.2, 0.6, 0.8, 0.3, [0.42, 0.36, 0.26]]]) f.block('cloth', [x, H1 + 0.26, z], [w, 0.22, d], [0, t, 0], { bevel: 0.03, tone: c });
  wheels(f, zs.flatMap((z) => [[-hw + 0.18, z], [hw - 0.18, z]]), 0.48, 0.3, [2], { hub: false });
}

// a sheet seen from both its sides
const twofold = (f, kind, fn, nu, nv, o = {}) => (f.sheet(kind, fn, nu, nv, o), f.sheet(kind, fn, nu, nv, { ...o, flip: !o.flip }));
// what carries an army vehicle: two rails and the beams between them, the shaft, and over each axle its springs
function frame(f, { x, y, z0, z1, axles, hub, reach }) {
  for (const k of [-1, 1]) f.block('iron', [k * x, y, (z0 + z1) / 2], [0.12, 0.24, z1 - z0], FLAT, { bevel: 0.02, tone: 1.4 });
  const n = Math.round((z1 - z0) / 0.9);
  for (let i = 0; i <= n; i++) f.block('iron', [0, y, z0 + 0.1 + (i * (z1 - z0 - 0.2)) / n], [2 * x, 0.15, 0.09], FLAT, { bevel: 0.015, tone: 1.2 });
  f.tube('iron', [[0, y - 0.12, z0 + 0.8], [0, hub, axles[1]], ...(axles.length > 2 ? [[0, hub, axles[axles.length - 1]]] : [])], 0.05, 8, { tone: 1.5 });
  for (const z of axles) {
    f.tube('iron', [[-reach, hub, z], [-0.2, hub, z], [0, hub, z], [0.2, hub, z], [reach, hub, z]], [0.06, 0.07, 0.2, 0.07, 0.06], 10, { tone: 1.4 });
    for (const k of [-1, 1]) {
      for (let i = 0; i < 4; i++) f.block('iron', [k * x, hub + 0.08 + i * 0.032, z], [0.1, 0.026, 1.06 - 0.22 * (3 - i)], FLAT, { bevel: 0.006, tone: 1.1 + 0.15 * i });
      for (const q of [-1, 1]) f.block('iron', [k * x, (hub + 0.18 + y) / 2, z + q * 0.48], [0.07, Math.max(0.1, y - hub - 0.1), 0.09], FLAT, { bevel: 0.015, tone: 1.3 });
      f.block('iron', [k * x, hub + 0.1, z], [0.14, 0.24, 0.14], FLAT, { bevel: 0.02 });
    }
  }
}
// a door's seam and handle on a flat side at x, facing k
function hatchway(f, k, x, [z0, z1], [y0, y1], tone) {
  const at = (y, z) => [k * (x + 0.004), y, z];
  f.tube('void', [at(y0, z0), at(y1, z0), at(y1, z1), at(y0, z1), at(y0, z0)], 0.009, 4, { cap: false });
  for (const y of [y0 + 0.12, y1 - 0.12]) f.block('hull', [k * (x + 0.012), y, z0 + 0.02], [0.03, 0.11, 0.05], FLAT, { bevel: 0.008, tone });
  f.block('iron', [k * (x + 0.02), y1 - 0.14, z1 - 0.14], [0.035, 0.035, 0.15], FLAT, { bevel: 0.01, tone: 1.6 });
}

// an army lorry: bonnet, cab with its steps, and a laced canvas over the hoops of its bed
function lorry(f, { bare = false, hoops = true, tone = DRAB } = {}) {
  const T = tone;
  const D = T.map((v) => v * 0.72);
  frame(f, { x: 0.42, y: 0.84, z0: -3.52, z1: 3.64, axles: [-2.7, 1.7, 2.9], hub: 0.52, reach: 0.9 });
  // nose: a sloped bonnet between square wings, the engine under it
  f.block(BODY, [0, 1.32, -2.75], [1.26, 0.82, 1.34], [0.03, 0, 0], { bevel: 0.09, tone: T });
  f.block('iron', [0, 0.82, -2.6], [0.74, 0.5, 1.3], FLAT, { bevel: 0.05, tone: 0.8 });
  for (const k of [-1, 1]) {
    const arch = (r, u) => { const a = mix(-0.2, Math.PI + 0.1, u); return [0.62 + r * Math.sin(a), -2.7 - (r + 0.06) * Math.cos(a)]; };
    twofold(f, BODY, (u, v) => { const [y, z] = arch(0.62, u); return [k * mix(0.58, 1.14, v), y, z]; }, 12, 2, { w: 2, d: 0.6, tone: T, flip: k > 0 });
    twofold(f, BODY, (u, v) => { const [y, z] = arch(mix(0.54, 0.62, v), u); return [k * 1.14, y, z]; }, 12, 1, { w: 2, d: 0.1, tone: T, flip: k > 0 });
    f.block(BODY, [k * 0.86, 0.98, -3.36], [0.56, 0.34, 0.12], [-0.12, 0, 0], { bevel: 0.03, tone: T });
    f.block('iron', [k * 0.84, 1.24, -3.36], [0.34, 0.34, 0.14], FLAT, { bevel: 0.04 });
    f.block('glow:sleep', [k * 0.84, 1.24, -3.43], [0.24, 0.24, 0.05], FLAT, { bevel: 0.05 });
    for (const y of [1.16, 1.24, 1.32]) f.tube('iron', [[k * 0.84 - 0.16, y, -3.47], [k * 0.84 + 0.16, y, -3.47]], 0.008, 4, { tone: 1.5 });
  }
  f.block('void', [0, 1.29, -3.4], [1.06, 0.66, 0.06], FLAT, { bevel: 0.01 });
  for (let i = 0; i < 9; i++) f.plank('iron', [-0.48 + i * 0.12, 0.97, -3.44], [-0.48 + i * 0.12, 1.62, -3.42], 0.045, 0.05, { n: [0, 0, 1], tone: 1.3 });
  f.block(BODY, [0, 1.67, -3.4], [1.16, 0.12, 0.12], FLAT, { bevel: 0.03, tone: T });
  f.block('iron', [0, 0.8, -3.56], [2.3, 0.26, 0.14], FLAT, { bevel: 0.03, tone: 1.5 });
  for (const k of [-1, 1]) f.tube('iron', [[k * 0.42, 0.86, -3.6], [k * 0.42, 0.9, -3.74], [k * 0.42, 0.78, -3.74], [k * 0.42, 0.76, -3.62]], 0.022, 6, { tone: 1.5 });
  // cab: its walls down to the step, doors either side
  f.block(BODY, [0, 1.36, -1.42], [2.1, 1.02, 1.5], FLAT, { bevel: 0.06, tone: T });
  f.block('iron', [0, 0.86, -1.42], [1.9, 0.12, 1.4], FLAT, { bevel: 0.02, tone: 0.9 });
  {
    const H = house(f, { z: [-2.12, -1.94, -0.84, -0.7], belt: 1.84, roof: 2.54, wb: 1.05, wr: 0.99, r: 0.08, tone: T });
    for (const q of [[0.05, 0.48], [0.52, 0.95]]) H.glass('front', ...q, 0.1, 0.82);
    for (const side of ['left', 'right']) H.glass(side, 0.12, 0.74, 0.08, 0.78);
    H.glass('back', 0.3, 0.7, 0.3, 0.7);
  }
  for (const k of [-1, 1]) {
    hatchway(f, k, 1.05, [-2.02, -0.86], [0.98, 1.82], T);
    f.block('iron', [k * 1.02, 0.66, -1.36], [0.34, 0.05, 1.3], FLAT, { bevel: 0.015, tone: 1.3 });
    for (const z of [-1.86, -0.86]) f.block('iron', [k * 0.98, 0.76, z], [0.05, 0.22, 0.05], FLAT, { bevel: 0.01, tone: 1.2 }), f.block('iron', [k * 0.72, 0.84, z], [0.56, 0.06, 0.06], FLAT, { bevel: 0.01, tone: 1.2 });
    f.block('steel', [k * 1.2, 2, -2], [0.2, 0.34, 0.05], FLAT, { bevel: 0.02, tone: 0.7 });
    for (const y of [1.88, 2.1]) f.tube('iron', [[k * 1, y - 0.04, -1.95], [k * 1.2, y, -1.98]], 0.014, 5);
    // a tank under each side of the bed, strapped to the rail
    f.within([k * 0.84, 0.84, 0.1], FLAT, () => {
      f.tube(BODY, [[0, 0, -0.56], [0, 0, 0.56]], 0.27, 16, { tone: D });
      for (const z of [-0.34, 0.34]) f.tube('iron', ring(0.277, 16).map(([a, b]) => [a, b, z]), 0.014, 5, { cap: false, tone: 1.5 });
      f.tube('iron', [[k * 0.18, 0.2, -0.1], [k * 0.22, 0.26, -0.1]], 0.05, 8, { tone: 1.4 });
      f.block('iron', [-k * 0.3, 0, 0], [0.2, 0.08, 0.9], FLAT, { bevel: 0.01 });
    });
    // flaps before and behind the back wheels
    for (const z of [1.06, 3.54]) f.block('rubber', [k * 0.92, 0.88, z], [0.46, 0.52, 0.025], FLAT, { bevel: 0.006, tone: 1.3 });
  }
  // the bed: sleepers on the rails, its floor, and close boards with a stake at every hoop
  for (let i = 0; i < 6; i++) f.block('dark', [0, 1.04, -0.4 + i * 0.78], [2.2, 0.16, 0.1], FLAT, { bevel: 0.01, tone: 0.8 });
  f.block('dark', [0, 1.17, 1.55], [2.36, 0.12, 4.34], FLAT, { bevel: 0.02, tone: 1.1 });
  const board = [0.5, 0.55, 0.34];
  for (const k of [-1, 1]) {
    f.block('dark', [k * 1.135, 1.52, 1.55], [0.03, 0.7, 4.3], FLAT, { bevel: 0.005, tone: 0.8 });
    for (const y of [1.31, 1.53, 1.75]) f.plank('wood', [k * 1.165, y, -0.6], [k * 1.165, y, 3.7], 0.232, 0.045, { n: [k, 0, 0], tone: board });
    for (let i = 0; i < 5; i++) f.block('iron', [k * 1.2, 1.5, -0.5 + i * 1.03], [0.04, 0.78, 0.07], FLAT, { bevel: 0.01, tone: 1.4 });
  }
  for (const [z, q] of [[3.7, 1], [-0.62, -1]]) {
    for (const y of [1.31, 1.53, 1.75]) f.plank('wood', [-1.16, y, z], [1.16, y, z], 0.232, 0.05, { n: [0, 0, q], tone: board });
    for (const x of [-0.8, 0, 0.8]) f.block('iron', [x, 1.5, z + q * 0.035], [0.07, 0.78, 0.03], FLAT, { bevel: 0.008, tone: 1.4 });
  }
  f.block('iron', [0, 0.86, 3.68], [1.9, 0.2, 0.1], FLAT, { bevel: 0.02, tone: 1.4 });
  for (const k of [-1, 1]) f.block('glow:sleep', [k * 0.78, 0.88, 3.74], [0.18, 0.1, 0.03], FLAT, { bevel: 0.02 });
  const pow = (v, q) => Math.sign(v) * Math.abs(v) ** q;
  const hoop = (t, out = 0) => [(1.16 + out) * pow(Math.cos(Math.PI * t), 0.6), 1.84 + (1.14 + out) * Math.sin(Math.PI * t) ** 0.8];
  if (hoops) for (let i = 0; i < 5; i++) f.tube('iron', Array.from({ length: 19 }, (_, k) => [...hoop(k / 18), -0.5 + i * 1.03]), 0.022, 5, { cap: false });
  if (!bare) {
    const green = [0.3, 0.34, 0.2];
    // round the hoops and down over the boards, sagging between them
    twofold(f, 'cloth', (u, v) => {
      const z = mix(-0.6, 3.72, v);
      const dip = 0.06 * Math.sin(((v * 4.28) / 1.03) * Math.PI) ** 2;
      const t = (u - 0.08) / 0.84;
      if (t < 0 || t > 1) return [(t < 0 ? 1 : -1) * (1.235 + 0.012 * Math.sin(v * 40)), mix(1.6, 1.84, t < 0 ? 1 + t / 0.095 : 1 - (t - 1) / 0.095), z];
      const [x, y] = hoop(t, 0.06);
      return [x * (1 - dip * 0.4), y - dip * Math.sin(Math.PI * t), z];
    }, 28, 18, { w: 4.6, d: 4.3, tone: green, flip: true });
    const lid = (x) => { let [lo, hi] = [0, 0.5]; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (hoop(m, 0.05)[0] > Math.abs(x)) lo = m; else hi = m; } return hoop(lo, 0.05)[1]; };
    // its two back flaps, drawn together at the top and parted at the foot; dark inside
    for (const k of [-1, 1]) twofold(f, 'cloth', (u, v) => {
      const x = mix(1.2, 0.02 + 0.3 * (1 - v) ** 1.6, u);
      return [k * x, mix(1.66, lid(x), v), 3.75 + 0.03 * Math.sin(u * 15) * (1 - 0.7 * v)];
    }, 14, 6, { w: 1.3, d: 1.3, tone: green, flip: k < 0 });
    twofold(f, 'void', (u, v) => { const x = mix(-1.1, 1.1, u); return [x, mix(1.3, lid(x) - 0.05, v), 3.2]; }, 12, 2, { w: 2, d: 1 });
    twofold(f, 'cloth', (u, v) => { const x = mix(-1.2, 1.2, u); return [x, mix(1.66, lid(x), v), -0.64]; }, 16, 3, { w: 2.4, d: 1.3, tone: green });
    f.tube('cloth', Array.from({ length: 11 }, (_, i) => [(i % 2 ? 1 : -1) * 0.05, 2.9 - i * 0.07, 3.79]), 0.009, 4, { cap: false, tone: [0.9, 0.85, 0.7] });
    for (const k of [-1, 1]) for (let i = 0; i < 9; i++) f.tube('cloth', [[k * 1.25, 1.66, -0.4 + i * 0.5], [k * 1.23, 1.46, -0.36 + i * 0.5]], 0.008, 4, { tone: [0.9, 0.85, 0.7] });
  } else {
    // crates left on it
    for (const [x, z, s, t] of [[-0.5, 0.2, 0.7, 0.1], [0.45, 0.4, 0.8, -0.15], [-0.35, 1.5, 0.9, 0.3], [0.5, 2.6, 0.75, 0.05]]) f.within([x, 1.23, z], [0, t, 0], () => {
      f.block('wood', [0, s / 2, 0], [s, s, s * 1.2], FLAT, { bevel: 0.02, tone: [0.6, 0.66, 0.4] });
      for (const y of [0.05, s - 0.05]) f.block('wood', [0, y, 0], [s + 0.03, 0.08, s * 1.2 + 0.03], FLAT, { bevel: 0.01, tone: [0.5, 0.55, 0.33] });
    });
  }
  f.tube('iron', [[-0.4, 0.74, -1.5], [-1.0, 0.8, -0.72], [-1.09, 1.1, -0.69], [-1.09, 2.7, -0.69], [-1.09, 2.86, -0.6]], 0.045, 8, { cap: false, tone: 1.6 });
  wheels(f, [[-0.92, -2.7], [0.92, -2.7], [-0.92, 1.7], [0.92, 1.7], [-0.92, 2.9], [0.92, 2.9]], 0.52, 0.32, [3], { hub: false });
}

// an armoured carrier on eight wheels, its turret turned aside
function carrier(f, { turn = 0.7, tone = DRAB } = {}) {
  const T = tone;
  const D = T.map((v) => v * 0.75);
  // the boat-shaped hull below, the wide body over it with its sides leaning in, shut at both ends and beneath
  f.within([0.98, 0, 0], [0, Math.PI / 2, 0], () => f.slab(BODY, [[3.1, 0.75], [3.35, 1.3], [-2.9, 1.3], [-3.45, 1.05], [-2.6, 0.55], [2.6, 0.5]].reverse().map(([z, y]) => [-z, y]), 1.96, { tone: D }));
  const SIDE = [[-1.38, 1.16], [-1.4, 1.36], [-1.02, 2.1], [-0.96, 2.14], [0.96, 2.14], [1.02, 2.1], [1.4, 1.36], [1.38, 1.16]];
  const cut = (z) => { const low = Math.max(0, (-z - 2.1) / 1.25); return (q) => [q[0] * (1 - 0.1 * low), Math.min(q[1], mix(2.14, 1.34, low))]; };
  f.sheet(BODY, (u, v) => { const z = mix(-3.35, 3.35, u); return [...cut(z)(along(SIDE, v)), z]; }, 14, 21, { w: 6.7, d: 5, tone: T, flip: true, spread: 0.02 });
  f.within([0, 0, 3.4], FLAT, () => f.slab(BODY, [...SIDE].reverse(), 0.05, { tone: T }));
  f.within([0, 0, -3.4], [0, Math.PI, 0], () => f.slab(BODY, [[-1.25, 1.1], [1.25, 1.1], [1.27, 1.36], [-1.27, 1.36]], 0.14, { tone: T }));
  f.block(BODY, [0, 1.17, 0.02], [2.72, 0.06, 6.6], FLAT, { bevel: 0.01, tone: D });
  for (const k of [-1, 1]) f.block(BODY, [k * 1.36, 1.15, -0.08], [0.1, 0.16, 6.3], FLAT, { bevel: 0.03, tone: D });
  // back: two doors, a step and lamps
  for (const k of [-1, 1]) {
    f.block(BODY, [k * 0.42, 1.64, 3.44], [0.8, 0.82, 0.07], FLAT, { bevel: 0.03, tone: T });
    f.block('iron', [k * 0.12, 1.64, 3.49], [0.05, 0.3, 0.05], FLAT, { bevel: 0.012, tone: 1.5 });
    for (const y of [1.36, 1.92]) f.block('iron', [k * 0.8, y, 3.48], [0.1, 0.09, 0.05], FLAT, { bevel: 0.012, tone: 1.4 });
    f.block('glow:sleep', [k * 1.08, 1.32, 3.43], [0.16, 0.09, 0.05], FLAT, { bevel: 0.02 });
  }
  f.block('iron', [0, 0.92, 3.42], [1.2, 0.06, 0.26], FLAT, { bevel: 0.015, tone: 1.3 });
  for (const k of [-1, 1]) f.block('iron', [k * 0.5, 1.03, 3.38], [0.06, 0.24, 0.12], FLAT, { bevel: 0.01, tone: 1.2 });
  const Z = [-2.35, -0.95, 0.75, 2.2];
  wheels(f, Z.flatMap((z) => [[-1.18, z], [1.18, z]]), 0.55, 0.36, [5], { hub: false });
  for (const z of Z) f.tube('iron', [[-1.1, 0.58, z], [1.1, 0.58, z]], 0.08, 8, { tone: 1.4 }), [-1, 1].forEach((k) => f.tube('iron', [[k * 1.02, 0.62, z], [k * 1.02, 1.14, z + 0.16]], 0.06, 8, { tone: 1.7 }));
  // turret
  f.within([0, 2.12, 0.1], [0, turn, 0], () => {
    f.tube(BODY, [[0, -0.03, 0], [0, 0.1, 0], [0, 0.52, 0], [0, 0.6, 0]], [0.84, 0.8, 0.56, 0.42], 18, { tone: T });
    f.block(BODY, [0, 0.3, -0.66], [0.5, 0.34, 0.4], [-0.1, 0, 0], { bevel: 0.06, tone: T });
    f.tube('iron', [[0, 0.32, -0.8], [0, 0.36, -1.6], [0, 0.42, -2.5]], [0.06, 0.045, 0.045], 10, { tone: 1.6 });
    f.tube('iron', [[0, 0.42, -2.5], [0, 0.43, -2.72]], 0.07, 10);
    for (const k of [-1, 1]) {
      f.block(BODY, [k * 0.66, 0.28, -0.2], [0.16, 0.2, 0.5], [0, k * 0.2, 0], { bevel: 0.03, tone: D });
      for (let i = 0; i < 3; i++) f.tube('iron', [[k * 0.62, 0.32, -0.36 + i * 0.15], [k * 0.88, 0.47, -0.44 + i * 0.15]], 0.045, 8);
    }
    f.tube(BODY, [[0.18, 0.57, 0.12], [0.18, 0.64, 0.12]], 0.27, 16, { tone: D });
    f.tube('iron', [[0.05, 0.65, 0.12], [0.18, 0.7, 0.12], [0.31, 0.65, 0.12]], 0.014, 5);
    f.block('china', [-0.22, 0.6, -0.2], [0.2, 0.12, 0.14], FLAT, { bevel: 0.02, tone: GLASS });
  });
  for (const k of [-1, 1]) {
    f.block('iron', [k * 0.95, 1.5, -3.2], [0.26, 0.22, 0.2], FLAT, { bevel: 0.03, tone: 1.1 });
    f.block('glow:sleep', [k * 0.95, 1.5, -3.31], [0.18, 0.15, 0.04], FLAT, { bevel: 0.04 });
    f.block(BODY, [k * 0.56, 2.02, -2.2], [0.6, 0.07, 0.56], [0.56, 0, 0], { bevel: 0.02, tone: D });
    for (const x of [-0.18, 0.18]) f.block('china', [k * 0.56 + x, 1.86, -2.52], [0.2, 0.1, 0.12], [0.56, 0, 0], { bevel: 0.015, tone: GLASS });
    // what is strapped along its side: bins, a shovel, a towing cable
    for (let i = 0; i < 3; i++) f.block(BODY, [k * 1.27, 1.66, 0.9 + i * 0.62], [0.24, 0.42, 0.54], [0, 0, k * 0.46], { bevel: 0.03, tone: D });
    f.within([k * 1.26, 1.7, -1], [0, 0, k * 0.46], () => (f.tube('wood', [[0, 0, -0.6], [0, 0, 0.5]], 0.02, 6), f.block('iron', [0, 0, -0.76], [0.03, 0.2, 0.34], FLAT, { bevel: 0.01, tone: 1.4 }), [-0.4, 0.3].forEach((z) => f.block('iron', [-k * 0.02, 0, z], [0.06, 0.08, 0.04], FLAT, { bevel: 0.008 }))));
  }
  f.tube('iron', [[-0.5, 1.33, -3.5], [-0.2, 1.24, -3.52], [0.2, 1.24, -3.52], [0.5, 1.33, -3.5]], 0.02, 6, { tone: 1.5 });
  for (const k of [-1, 1]) f.block('iron', [k * 0.5, 1.3, -3.44], [0.09, 0.14, 0.12], FLAT, { bevel: 0.02, tone: 1.4 });
  f.block('iron', [0.9, 2.18, 2.2], [0.24, 0.16, 1.1], FLAT, { bevel: 0.04, tone: 1.2 });
  f.block('iron', [-0.7, 2.17, 2.6], [0.12, 0.1, 0.12], FLAT, { bevel: 0.02, tone: 1.2 });
  f.tube('iron', [[-0.7, 2.1, 2.6], [-0.72, 3.4, 2.75], [-0.76, 4.7, 3.1]], [0.02, 0.012, 0.006], 5);
}

// an open army car, its canvas rolled back and its seats full of snow
function jeep(f, { tone = DRAB } = {}) {
  const T = tone;
  const D = T.map((v) => v * 0.75);
  frame(f, { x: 0.34, y: 0.5, z0: -1.82, z1: 1.86, axles: [-1.15, 1.2], hub: 0.37, reach: 0.64 });
  // the tub: floor, sides down to the frame, the wall before your feet, and wings joined to it
  f.block(BODY, [0, 0.74, -1.15], [1.16, 0.44, 1.24], [0.02, 0, 0], { bevel: 0.06, tone: T });
  f.block('iron', [0, 0.52, -1.15], [0.6, 0.3, 1], FLAT, { bevel: 0.03, tone: 0.7 });
  f.block(BODY, [0, 0.56, 0.66], [1.44, 0.14, 2.42], FLAT, { bevel: 0.02, tone: D });
  f.block(BODY, [0, 0.82, -0.52], [1.44, 0.42, 0.07], FLAT, { bevel: 0.02, tone: T });
  f.block('iron', [0, 0.95, -0.44], [1.36, 0.16, 0.1], FLAT, { bevel: 0.03, tone: 1.1 });
  for (const x of [-0.36, -0.14, 0.12]) f.tube('china', [[x, 0.95, -0.39], [x, 0.95, -0.38]], 0.05, 12, { tone: [0.7, 0.75, 0.72] });
  for (const k of [-1, 1]) {
    f.block(BODY, [k * 0.71, 0.76, 1.08], [0.07, 0.46, 1.6], FLAT, { bevel: 0.03, tone: T });
    f.block(BODY, [k * 0.71, 0.6, -0.14], [0.07, 0.22, 0.9], FLAT, { bevel: 0.03, tone: T });
    f.block(BODY, [k * 0.68, 0.78, -0.42], [0.1, 0.4, 0.24], FLAT, { bevel: 0.03, tone: T });
    f.block('iron', [k * 0.8, 0.46, 0], [0.16, 0.05, 1.1], FLAT, { bevel: 0.012, tone: 1.3 });
    for (const z of [-0.4, 0.4]) f.block('iron', [k * 0.62, 0.48, z], [0.5, 0.05, 0.05], FLAT, { bevel: 0.01, tone: 1.2 });
    const lip = (u) => [0.86 + 0.05 * Math.sin(u * Math.PI) - 0.34 * Math.max(0, (u - 0.72) / 0.28) ** 1.4 - 0.1 * Math.max(0, (0.14 - u) / 0.14), mix(-1.8, -0.5, u)];
    twofold(f, BODY, (u, v) => { const [y, z] = lip(u); return [k * mix(0.52, 0.85, v), y, z]; }, 12, 2, { w: 1.3, d: 0.4, tone: T, flip: k < 0 });
    twofold(f, BODY, (u, v) => { const [y, z] = lip(u); return [k * 0.85, y - 0.06 * v, z]; }, 12, 1, { w: 1.3, d: 0.06, tone: T, flip: k < 0 });
    // the arch over each back wheel
    f.block(BODY, [k * 0.79, 0.84, 1.2], [0.14, 0.05, 0.86], FLAT, { bevel: 0.015, tone: T });
    for (const q of [-1, 1]) f.block(BODY, [k * 0.79, 0.72, 1.2 + q * 0.44], [0.14, 0.26, 0.04], [q * 0.3, 0, 0], { bevel: 0.01, tone: T });
    f.tube('iron', [[k * 0.4, 0.78, -1.74], [k * 0.4, 0.78, -1.82]], 0.11, 14, { tone: 1.2 });
    f.tube('glow:sleep', [[k * 0.4, 0.78, -1.81], [k * 0.4, 0.78, -1.835]], 0.088, 14);
    f.block('cloth', [k * 0.36, 0.76, 0.35], [0.48, 0.18, 0.48], FLAT, { bevel: 0.05, tone: [0.3, 0.32, 0.2] });
    f.block('cloth', [k * 0.36, 1.04, 0.62], [0.48, 0.54, 0.11], [0.16, 0, 0], { bevel: 0.04, tone: [0.3, 0.32, 0.2] });
    for (const x of [-0.18, 0.18]) f.tube('iron', [[k * 0.36 + x, 0.62, 0.56], [k * 0.36 + x, 1.26, 0.7]], 0.014, 5, { tone: 1.4 });
  }
  f.block('cloth', [0, 0.72, 1.4], [1.32, 0.22, 0.46], FLAT, { bevel: 0.05, tone: [0.3, 0.32, 0.2] });
  f.block(BODY, [0, 0.76, 1.87], [1.48, 0.46, 0.07], FLAT, { bevel: 0.03, tone: T });
  f.block('void', [0, 0.74, -1.77], [0.56, 0.3, 0.02], FLAT, { bevel: 0.004 });
  for (let i = 0; i < 8; i++) f.plank('hull', [-0.245 + i * 0.07, 0.58, -1.785], [-0.245 + i * 0.07, 0.9, -1.785], 0.034, 0.03, { n: [0, 0, 1], tone: T });
  f.block('iron', [0, 0.48, -1.88], [1.4, 0.15, 0.1], FLAT, { bevel: 0.02, tone: 1.4 });
  f.block('iron', [0, 0.48, 1.94], [1.2, 0.12, 0.08], FLAT, { bevel: 0.02, tone: 1.4 });
  // windscreen, its hoop and the canvas rolled round it
  f.tube('iron', [[-0.66, 0.9, -0.5], [-0.62, 1.42, -0.32], [0.62, 1.42, -0.32], [0.66, 0.9, -0.5]], 0.025, 6, { tone: 1.6 });
  f.tube('iron', [[-0.64, 0.98, -0.47], [0.64, 0.98, -0.47]], 0.022, 6, { tone: 1.6 });
  f.tube('iron', [[0, 0.98, -0.47], [0, 1.42, -0.32]], 0.016, 6, { tone: 1.6 });
  for (const [a, b] of [[-0.6, -0.02], [0.02, 0.6]]) twofold(f, 'china', (u, v) => [mix(a, b, u), mix(0.99, 1.4, v), mix(-0.468, -0.328, v)], 2, 2, { w: 1, d: 0.5, tone: [0.42, 0.55, 0.58] });
  f.tube('iron', [[-0.7, 0.9, 1.3], [-0.66, 1.55, 1.34], [0.66, 1.55, 1.34], [0.7, 0.9, 1.3]], 0.03, 6, { tone: 1.6 });
  f.tube('cloth', Array.from({ length: 9 }, (_, i) => [-0.62 + i * 0.155, 1.6 + 0.01 * (i % 2), 1.36]), (t) => 0.085 + 0.012 * Math.sin(t * 22), 9, { tone: [0.3, 0.34, 0.2] });
  f.tube('iron', [[-0.36, 0.86, -0.48], [-0.36, 1.03, -0.12]], 0.02, 6);
  f.within([-0.36, 1.03, -0.12], [-0.6, 0, 0], () => (f.tube('rubber', ring(0.18, 18).map(([a, b]) => [a, b, 0]), 0.014, 6, { cap: false }), f.tube('iron', [[-0.17, 0, 0], [0.17, 0, 0]], 0.012, 5), f.tube('iron', [[0, 0, -0.02], [0, 0, 0.02]], 0.04, 10)));
  f.within([0.12, 0.84, 1.98], FLAT, () => (f.tube('rubber', ring(0.26, 20).map(([a, b]) => [a, b, 0]), 0.09, 8, { cap: false }), f.tube('steel', [[0, 0, -0.1], [0, 0, 0.05]], 0.19, 14)));
  f.block(BODY, [-0.5, 0.8, 1.99], [0.32, 0.42, 0.16], FLAT, { bevel: 0.03, tone: D });
  f.tube('iron', [[-0.58, 1.02, 1.99], [-0.5, 1.06, 1.99], [-0.42, 1.02, 1.99]], 0.014, 5);
  wheels(f, [[-0.68, -1.15], [0.68, -1.15], [-0.68, 1.2], [0.68, 1.2]], 0.37, 0.2, [0]);
}

// striped boards on trestles across a road, [x, z, turn]
export function barrier(f, x, z, turn, w = 2.2, y0 = 0) {
  f.within([x, y0 - 0.06, z], [0, turn, 0], () => {
    for (const k of [-1, 1]) for (const q of [-1, 1]) f.plank('steel', [k * w * 0.36, -0.12, q * 0.34], [k * w * 0.36, 1.06, 0], 0.05, 0.04, { n: [1, 0, 0], tone: 0.8 });
    for (const y of [0.62, 0.98]) {
      const n = Math.round(w / 0.28);
      for (let i = 0; i < n; i++) f.block(BODY, [-w / 2 + ((i + 0.5) * w) / n, y, 0], [w / n + 0.004, 0.2, 0.05], FLAT, { bevel: 0.004, tone: i % 2 ? [0.42, 0.06, 0.04] : [0.62, 0.62, 0.6] });
    }
    f.block('glow:sleep', [w * 0.4, 1.16, 0], [0.13, 0.17, 0.1], FLAT, { bevel: 0.03 });
  });
}

// a taxi: a lit lamp on its roof, its name on its doors
function taxi(f, o) {
  const { roof, S } = common(f, 'saloon', { ...o, tone: [1.1, 0.72, 0.06] });
  f.block('iron', [0, roof + 0.03, 0.1], [0.3, 0.05, 0.14], FLAT, { bevel: 0.01 });
  f.block('glow:sodium', [0, roof + 0.12, 0.1], [0.36, 0.14, 0.13], FLAT, { bevel: 0.05 });
  f.fine(() => {
    for (const k of [0, Math.PI]) f.within([0, roof + 0.12, 0.1], [0, k, 0], () => write(f, '黒野', [0, 0, 0.067], 0.11, { tone: [0.4, 0.05, 0.04] }));
    for (const k of [-1, 1]) f.within(S.side(k, 0.05, 0.5, 0.014), [0, (k * Math.PI) / 2, 0], () => write(f, '黒野観光', FLAT, 0.15, { gap: 1.2, tone: [0.05, 0.12, 0.4] }));
  });
}
const BUILD = { taxi, police, van, coach, lorry, carrier, jeep, saloon: (f, o) => common(f, 'saloon', o), estate: (f, o) => common(f, 'estate', o), hatch: (f, o) => common(f, 'hatch', o), pickup: truck, plow };
// how wide and long each is, and how far apart its wheels stand along and across
export const SIZES = { saloon: [1.8, 4.6, 2.8, 1.5], taxi: [1.8, 4.6, 2.8, 1.5], estate: [1.84, 4.7, 2.8, 1.5], hatch: [1.52, 3.46, 2.22, 1.24], pickup: [1.52, 3.46, 2.04, 1.26], police: [1.8, 4.9, 2.8, 1.5], van: [1.86, 4.86, 2.96, 1.56], coach: [2.6, 10.6, 6.1, 2], lorry: [2.4, 7.3, 4.8, 1.84], carrier: [2.8, 6.9, 4.5, 2.4], jeep: [1.7, 4, 2.35, 1.4], plow: [2.9, 8.3, 4.8, 1.84] };

// asks for a drift of settled snow along the ground
const banked = (f, [x, z], turn, wide, long, high) => f.within([x, 0, z], [0, turn, 0], () => f.mark('drift', [0, 0, 0], { wide, long, high }));
// one of them at (x, z), its front turned by turn, lying on the ground g(x, z) and sunk by snow, a drift blown against one side
export function parked(f, type, x, z, turn, g = () => 0, { sink = 0.16, ...o } = {}) {
  const [w, l, along_, across] = SIZES[type];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (a, b) => g(x + a * c + b * s, z - a * s + b * c);
  const feet = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => at((a * across) / 2, (b * along_) / 2));
  const pitch = Math.atan((feet[0] + feet[1] - feet[2] - feet[3]) / 2 / along_);
  const roll = Math.atan((feet[1] + feet[3] - feet[0] - feet[2]) / 2 / across);
  const y = feet.reduce((q, h) => q + h, 0) / 4 - sink;
  f.within([x, y, z], [pitch, turn, roll], () => BUILD[type](f, o));
  // what the wind laid against one side of it and one end
  const k = f.r() < 0.5 ? -1 : 1;
  const lie = (a, b, wide, long, high) => banked(f, [x + a * c + b * s, z - a * s + b * c], turn, wide, long, high);
  lie(k * w * 0.52, 0.06 * l, 1.9, l * 0.95, 0.42 + 0.3 * f.r());
  lie(-k * 0.1 * w, k * 0.5 * l, w * 1.15, 1.5, 0.26 + 0.2 * f.r());
}
