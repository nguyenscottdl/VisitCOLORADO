// The stable in the manor's grounds, long empty: broken stalls and what was left in them, tack, hay, and at the end of its aisle the old mine's lift under its winding wheel

import { STABLE } from './gardenplan.js';
import { FLAT, TAU, mix, outline, headAt } from './manorkit.js';
import { pool, skull, web, coffin, claws } from './manordread.js';
import { torch } from './oldgate.js';
import { lantern } from './manorgrounds.js';
import { ring, archPts } from './halls.js';
import { chain, cribbing, lightproof } from './works.js';

const T = Math.PI / 2;
const { w: W, d: D, high: H, door: DOOR } = STABLE;
const RISE = 5.2;
// how far the two leaves of the great door stand open
const LEAN = [1.02, 1.14];

// a lantern hanging from an iron arm that ends at p, a stay under the arm
function hung(f, p, h, lamp) {
  const [x, , z] = p;
  f.tube('iron', [[0, 0, 0], [x, 0.03, z]], 0.022, 6, { tone: 2.6 });
  f.sweep('iron', [0, 0.25, 0.5, 0.75, 1].map((t) => [x * 0.8 * t, -0.26 * (1 - t) ** 2, z * 0.8 * t]), 0.022, 0.03, [z ? 1 : 0, 0, x ? 1 : 0], { tone: 2.6 });
  f.within([x, 0.03 - h * 1.09 - 0.05, z], FLAT, () => { lantern(f, h); f.tube('iron', [[0, h * 1.05, 0], [0, h * 1.09 + 0.05, 0]], 0.008, 5, { tone: 2.6 }); f.mark('lamp', [0, h * 0.4, 0], lamp); });
}
// half of the great doorway as a heavy leaf hung at x 0 and closing toward k * x: thick boards let into each other, ledges and a brace behind; broken: its top torn away
export function barnLeaf(f, k, { broken = false } = {}) {
  const o = { w: DOOR + 0.1, h: 3.7 };
  const [w, n, t] = [DOOR / 2 + 0.03, 7, 0.065];
  const top = (x) => headAt(o, Math.max(0, w - x)) - 0.05;
  const torn = broken ? [9, 9, 9, 9, 2.35, 1.72, 2.05] : [];
  const flat = (pts, d, z, o2) => f.tablet(o2.kind ?? 'leafwood', k > 0 ? pts : pts.map(([x, y]) => [-x, y]).reverse(), d, { z, bevel: 0.006, ...o2 });
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * w, ((i + 1) / n) * w + (i < n - 1 ? 0.006 : 0)];
    const lid = (x, j) => Math.min(top(x), (torn[i] ?? 9) + [0.05, -0.16, 0.1][j]);
    flat([[a, 0.03], [b, 0.03], [b, lid(b, 0)], [(a + b) / 2, lid((a + b) / 2, 1)], [a, lid(a, 2)]], t, t / 2 + 0.004 * (i % 2), { tone: 0.5 + f.jit(0.09) });
  }
  for (const y of [0.42, 1.5, 2.45]) {
    const l = Math.min(w, y > 2 ? 1.02 : w) - 0.06;
    flat([[0.03, y - 0.09], [l, y - 0.09], [l, y + 0.09], [0.03, y + 0.09]], 0.05, -t / 2 + 0.006, { kind: 'dark', tone: 0.5 });
    f.block('iron', [k * l * 0.5, y, t / 2 + 0.012], [l * 0.96, 0.085, 0.02], FLAT, { bevel: 0.006, tone: 1.6 });
    for (let i = 0; i < 6; i++) f.stone('iron', [k * l * (0.08 + 0.17 * i), y, t / 2 + 0.024], [0.05, 0.05, 0.035], FLAT, { n: 2, round: 1, rough: 0, tone: 1.8 });
    f.tube('iron', [[0, y - 0.12, 0], [0, y + 0.12, 0]], 0.034, 8, { tone: 1.6 });
  }
  f.plank('dark', [k * 0.12, 0.52, -t / 2 - 0.025], [k * (w - 0.16), 1.4, -t / 2 - 0.025], 0.15, 0.045, { n: [0, 0, 1], tone: 0.48 });
  for (const s of [-1, 1]) f.sweep('iron', ring(0.09, 14).map(([a, b]) => [k * (w - 0.17) + a, 1.12 + b, s * (t / 2 + 0.04)]), 0.02, 0.02, [0, 0, 1], { closed: true, back: true, tone: 1.7 });
}
// one half of a stall's gate, w wide, hung at x 0 and closing toward +x: boards let into each other between two ledges, a brace behind
export function stallGate(f, w = 1.62, h = 1.24) {
  const n = 8;
  for (let i = 0; i < n; i++) f.block('dark', [((i + 0.5) / n) * w, 0.14 + h / 2 + f.jit(0.012), 0], [w / n + 0.006, h, 0.05 + 0.006 * (i % 2)], FLAT, { bevel: 0.006, tone: 0.5 + f.jit(0.09) });
  for (const y of [0.3, h - 0.02]) {
    for (const s of [-1, 1]) f.block('dark', [w / 2, y, s * 0.045], [w - 0.02, 0.13, 0.045], FLAT, { bevel: 0.008, tone: 0.44 });
    f.block('iron', [w * 0.42, y, 0.075], [w * 0.84, 0.05, 0.014], FLAT, { bevel: 0.004, tone: 1.6 });
    f.tube('iron', [[-0.02, y - 0.09, 0], [-0.02, y + 0.09, 0]], 0.03, 7, { tone: 1.6 });
  }
  f.plank('dark', [0.1, 0.36, -0.045], [w - 0.12, h - 0.1, -0.045], 0.12, 0.045, { n: [0, 0, 1], tone: 0.44 });
  f.tube('iron', [[0, h + 0.16, 0], [w, h + 0.16, 0]], 0.03, 7, { tone: 1.6 });
}
// what became of each stall's two half gates: how far each stands open, how far it has sagged; 'floor': torn off and lying there; null: gone
const GATES = { '-1': [[[1.95, 0], [0.95, 0.1]], [['floor', 0], [1.3, 0]], [[1.5, 0.05], null]], 1: [[[0.7, 0.13], [2.0, 0]], [null, ['floor', 0]], [[1.25, 0], [1.75, 0.08]]] };
// what stands in them instead of horses, by side and place; each about the middle of its stall, the manger toward +x
const LEFT = {
  '-1': [
    (f) => { for (const [x, y, r] of [[0.35, 0.3, 0.2], [0.75, 0.3, -0.3], [0.5, 0.62, 0.9]]) f.within([x, y, 0.3 * r], [0, r, 0], () => { f.block('dark', FLAT, [0.7, 0.32, 0.46], FLAT, { bevel: 0.02, tone: 0.5 }); f.block('iron', [0, 0, 0], [0.05, 0.33, 0.47], FLAT, { bevel: 0.004, tone: 1.6 }); }); f.mark('solid', [0.5, 0, 0], { w: 1.1, d: 0.8, high: 0.8 }); },
    (f) => { f.within([0.2, 0.13, -1.05], [0, 0.12, 0], () => coffin(f, { lid: 'ajar' })); pool(f, [0.95, 0.13, 0.75], { n: 5, r: 0.18, skulls: 1, power: 0.5, reach: 4 }); f.mark('solid', [0.2, 0, 0], { w: 0.9, d: 2.2, high: 0.6 }); },
    // chains let down from the beam, hooks at their ends
    (f) => { for (const [x, z, y] of [[-0.3, -0.7, 1.35], [0.5, 0.1, 1.05], [0.0, 0.8, 1.6]]) { chain(f, [x, H - 0.1, z], [x, y, z], 0.03); f.sweep('iron', Array.from({ length: 9 }, (_, i) => { const a = -0.6 + (i / 8) * 4.2; return [x + 0.07 * Math.cos(a) - 0.05, y - 0.08 + 0.07 * Math.sin(a), z]; }), 0.02, 0.02, [0, 0, 1], { tone: 1.7 }); } },
  ],
  1: [
    (f) => { for (const [x, z] of [[0.7, -0.8], [1.15, -0.2]]) { f.tube('log', [0, 0.12, 0.42, 0.72, 0.84].map((y) => [x, 0.1 + y, z]), [0.24, 0.27, 0.32, 0.27, 0.24], 14, { tone: 0.5 }); for (const y of [0.2, 0.66]) f.tube('iron', [[x, y, z], [x, y + 0.05, z]], 0.312, 14, { cap: false, tone: 1.5 }); f.mark('solid', [x, 0, z], { w: 0.6, d: 0.6, high: 0.9 }); } },
    // something big has slept here: a nest of torn branches and rags
    (f) => { for (let i = 0; i < 34; i++) { const [a, r] = [f.r() * TAU, 0.75 + 0.5 * f.r()]; const [x, z, b] = [r * Math.cos(a), 0.95 * r * Math.sin(a), a + 1.5 + f.jit(0.5)]; const l = 0.35 + 0.35 * f.r(); const y = 0.16 + 0.24 * f.r(); f.tube('bark', [[x - l * Math.cos(b), y, z - l * Math.sin(b)], [x, y + 0.07, z], [x + l * Math.cos(b), y + f.jit(0.08), z + l * Math.sin(b)]], [0.012, 0.022, 0.006], 4, { cap: false, tone: 0.5 }); } for (let i = 0; i < 4; i++) f.within([0.5 * Math.cos(i * 1.7), 0.2, 0.5 * Math.sin(i * 1.7)], [0, i, 0], () => f.sheet('velvet', (u, v) => [mix(-0.35, 0.35, u), 0.07 * f.lump(u * 5 + i, v * 5), mix(-0.25, 0.25, v)], 6, 5, { w: 0.7, d: 0.5, tone: [0.2, 0.05, 0.05] })); },
    (f) => { f.plank('dark', [-1.2, 0.2, -1.1], [1.1, 0.9, 0.9], 0.24, 0.16, { tone: 0.42 }); f.plank('dark', [-0.9, 0.17, 0.9], [0.9, 0.24, 0.1], 0.2, 0.05, { tone: 0.5 }); f.mark('solid', [0.3, 0, 0], { w: 1.4, d: 0.5, high: 0.8 }); },
  ],
};

const wallOf = (f, holes, tone = 0.8) => {
  for (const [a, b] of holes) f.block('cobble', [(a + b) / 2, H / 2 - 0.1, -0.22], [b - a, H + 0.2, 0.46], FLAT, { bevel: 0.03, tone });
  for (const [a, b] of holes) f.block('stone', [(a + b) / 2, 0.22, 0.03], [b - a, 0.56, 0.1], FLAT, { bevel: 0.03, tone: 0.5 });
};
const pane = (f, u, y, w, h) => {
  f.pane('lancet', outline({ w, h }).map(([a, b]) => [a + u, b + y]), 0.012, [u, 0]);
  f.sweep('stone', outline({ w, h }, 0.08).map(([a, b]) => [a + u, b + y, 0.02]), 0.17, 0.14, [0, 0, 1], { tone: 0.55 });
  f.plank('iron', [u, y, 0.03], [u, y + h, 0.03], 0.03, 0.02, { n: [0, 0, 1], tone: 1.5 });
  for (const v of [0.35, 0.68]) f.plank('iron', [u - w / 2, y + h * v, 0.03], [u + w / 2, y + h * v, 0.03], 0.02, 0.02, { n: [0, 0, 1], tone: 1.5 });
};

function outside(f) {
  // the long sides, buttressed, with narrow lights
  for (const s of [-1, 1]) f.within([(s * W) / 2, 0, 0], [0, s * T, 0], () => {
    wallOf(f, [[-D / 2, D / 2]]);
    for (const u of [-5.6, -1.9, 1.9, 5.6]) { f.block('stone', [u, 1.7, 0.3], [0.62, 3.8, 0.66], FLAT, { bevel: 0.05, taper: 0.16, tone: 0.52 }); f.block('stone', [u, 3.62, 0.24], [0.72, 0.18, 0.66], [0.5, 0, 0], { bevel: 0.03, tone: 0.6 }); }
    for (const u of [-3.75, 0, 3.75]) pane(f, u, 1.5, 0.72, 1.9);
  });
  // its gables: the great pointed doorway, a wheel of a window over it, a horse's skull between them
  for (const s of [-1, 1]) f.within([0, 0, (s * D) / 2], [0, s > 0 ? 0 : Math.PI, 0], () => {
    const e = DOOR / 2 + 0.05;
    wallOf(f, s < 0 ? [[-W / 2, -e], [e, W / 2]] : [[-W / 2, W / 2]]);
    if (s < 0) {
      f.block('cobble', [0, H - 0.36, -0.22], [2 * e + 0.1, 0.74, 0.46], FLAT, { bevel: 0.03, tone: 0.8 });
      // the wall round the arch's head
      const o = { w: DOOR + 0.1, h: 3.7 };
      for (const k of [-1, 1]) f.tablet('stone', [[k * e, 1.7], ...outline(o).filter(([x, y]) => x * k >= -1e-6 && y > 1.7).sort((a, b) => a[1] - b[1]), [k * 0.02, H], [k * (e + 0.05), H]], 0.42, { z: -0.22, bevel: 0.005, tone: 0.55 });
      for (const [q, w, d] of [[0, 0.3, 0.3], [0.24, 0.18, 0.2]]) f.sweep('stone', outline(o, q).map(([x, y]) => [x, y, 0.04]), w, d, [0, 0, 1], { tone: 0.55 });
      // its leaves left half shut, one of them torn and sagging on its hinge; between them there is room for you
      f.within([-(e - 0.06), 0.03, 0.02], [0, -LEAN[0], 0], () => { barnLeaf(f, 1); f.mark('solid', [0.75, 0, 0], { w: 1.5, d: 0.12, high: 3 }); });
      f.within([e - 0.06, 0.05, 0.02], [0, LEAN[1], 0.035], () => { barnLeaf(f, -1, { broken: true }); f.mark('solid', [-0.75, 0, 0], { w: 1.5, d: 0.12, high: 3 }); });
      for (const [x, z, r, l] of [[1.3, 1.5, 0.6, 1.1], [0.95, 1.9, 1.3, 0.75], [1.75, 1.2, -0.4, 0.6]]) f.within([x, 0.06, z], [0.03, r, 0], () => f.block('leafwood', FLAT, [0.2, 0.06, l], FLAT, { bevel: 0.01, tone: 0.5 }));
      for (const k of [-1, 1]) { f.within([k * 3.7, 2.35, 0.05], FLAT, () => torch(f, FLAT, 0, { size: 0.5, long: 0.45 })); f.mark('lamp', [k * 3.7, 3.1, 0.7], { power: 0.6, reach: 7 }); }
    } else for (const u of [-3.6, 3.6]) pane(f, u, 1.5, 0.72, 1.9);
    f.tablet('cobble', [[-W / 2, 0], [W / 2, 0], [0, RISE]].map(([x, y]) => [x, y + H - 0.02]), 0.46, { z: 0.008, bevel: 0.01, tone: 0.8 });
    f.pane('lancet', ring(0.86, 22).slice(0, 22).map(([a, b]) => [a, H + 2.1 + b]), 0.03, [s * 7, 0]);
    f.sweep('stone', ring(0.92, 22).map(([a, b]) => [a, H + 2.1 + b, 0.04]), 0.2, 0.2, [0, 0, 1], { closed: true, back: true, tone: 0.55 });
    for (let i = 0; i < 6; i++) f.tube('stone', [[0, H + 2.1, 0.05], [0.86 * Math.cos((i / 6) * TAU), H + 2.1 + 0.86 * Math.sin((i / 6) * TAU), 0.05]], 0.045, 6, { cap: false, tone: 0.55 });
    // the coping, stepped, a spike at its top
    for (const k of [-1, 1]) for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; f.block('stone', [k * (W / 2 + 0.15) * (1 - t), H + RISE * t + 0.12, -0.16], [0.92, 0.2, 0.7], [0, 0, -k * Math.atan2(RISE, W / 2)], { bevel: 0.03, tone: 0.55 }); }
    f.tube('iron', [[0, H + RISE, -0.1], [0, H + RISE + 0.5, -0.1], [0, H + RISE + 1.5, -0.1]], [0.09, 0.05, 0.006], 7, { tone: 1.6 });
    // a lantern over the way
    if (s < 0) f.within([0, H - 0.2, 0.42], FLAT, () => { f.block('iron', [0, 0.62, -0.4], [0.2, 0.44, 0.04], FLAT, { bevel: 0.015, tone: 2.6 }); f.within([0, 0.66, -0.38], FLAT, () => hung(f, [0, 0, 0.44], 0.42, { power: 0.7, reach: 8 })); });
  });
  // the roof, inside and out, sagging a little, and a louvred turret on it for the wheel
  const sag = (u) => -0.16 * Math.sin(u * Math.PI);
  for (const k of [-1, 1]) for (const [kind, y, flip] of [['shingle', 0.2, k < 0], ['dark', 0.02, k > 0]]) f.sheet(kind, (u, v) => [k * (W / 2 + 0.55) * (1 - v), H - 0.42 + y + (RISE + 0.46) * v + sag(u) * v + (kind === 'shingle' ? 0.06 * ((v * 18) % 1) : 0), mix(-D / 2 + 0.1, D / 2 - 0.1, u)], 14, kind === 'shingle' ? 36 : 6, { w: D, d: 8.2, flip, tone: kind === 'shingle' ? 0.4 : 0.36 });
  f.block('lead', [0, H + RISE + 0.12, 0], [0.4, 0.2, D - 0.6], FLAT, { bevel: 0.05, tone: 0.5 });
  f.within([0, H + RISE - 0.5, 3.6], FLAT, () => {
    for (const a of [0, T, Math.PI, -T]) f.within(FLAT, [0, a, 0], () => { for (let i = 0; i < 6; i++) f.block('dark', [0, 0.75 + i * 0.2, 0.86], [1.6, 0.16, 0.04], [0.6, 0, 0], { bevel: 0.008, tone: 0.45 }); f.block('dark', [0.86, 0.9, 0.86], [0.16, 2.0, 0.16], FLAT, { bevel: 0.02, tone: 0.45 }); f.block('void', [0, 0.9, 0.78], [1.6, 1.7, 0.04], FLAT, { bevel: 0.002 }); });
    f.cone('lead', [0, 1.9, 0], 1.55, 2.3, 4, 0.02, { tone: 0.45 });
    f.tube('iron', [[0, 4.1, 0], [0, 5.2, 0]], [0.04, 0.012], 6, { tone: 1.6 });
    f.within([0, 4.7, 0], [0, 0.7, 0], () => { f.block('iron', FLAT, [0.9, 0.03, 0.03], FLAT, { bevel: 0.005, tone: 1.5 }); f.tablet('iron', [[-0.46, 0], [-0.3, 0.02], [-0.2, 0.22], [0.12, 0.2], [0.24, 0.36], [0.4, 0.3], [0.3, 0.16], [0.24, 0.02], [0.2, -0.0], [0.14, 0.08], [-0.16, 0.08], [-0.24, 0]], 0.025, { z: 0, bevel: 0.004, tone: 1.4 }); });
  });
}

function inside(f) {
  // flags down the aisle, open over the shaft; earth in the stalls
  const [z, h] = [STABLE.lift.z - STABLE.z, STABLE.lift.w / 2 + 0.17];
  for (const [x0, x1, z0, z1] of [[-2.1, 2.1, -D / 2 - 0.3, z - h], [-2.1, -h, z - h, z + h], [h, 2.1, z - h, z + h], [-2.1, 2.1, z + h, D / 2]]) f.sheet('flag', (u, v) => [mix(x0, x1, u), 0.08, mix(z0, z1, v)], Math.max(1, Math.round(x1 - x0)), Math.max(1, Math.round(z1 - z0)), { w: x1 - x0, d: z1 - z0, tone: 0.5 });
  for (const k of [-1, 1]) {
    f.sheet('dirt', (u, v) => [mix(k > 0 ? 2.1 : -W / 2, k > 0 ? W / 2 : -2.1, u), 0.07 + 0.05 * f.lump(u * 9 + k, v * 30), mix(-D / 2, D / 2, v)], 9, 26, { w: 4.4, d: D, tone: 0.4 });
    f.block('stone', [k * 2.12, 0.08, 0], [0.22, 0.12, D - 0.5], FLAT, { bevel: 0.03, tone: 0.5 });
    for (let i = 0; i < 3; i++) {
      const c = -5.5 + i * 3.4;
      f.within([k * 4.2, 0, c], FLAT, () => {
        // the sides between them: boards below, bars with balls above
        for (const s of i ? [1] : [-1, 1]) f.within([0, 0, s * 1.7], FLAT, () => {
          for (let j = 0; j < 5; j++) f.plank('dark', [-2.0, 0.2 + j * 0.26, 0], [2.1, 0.2 + j * 0.26, 0], 0.25, 0.06, { n: [0, 0, 1], tone: 0.5 + f.jit(0.08) });
          f.tube('iron', [[-2, 1.42, 0], [2, 1.42, 0]], 0.035, 7, { tone: 1.6 });
          f.tube('iron', [[-2, 2.1, 0], [2, 2.1, 0]], 0.025, 7, { tone: 1.6 });
          for (let j = 0; j <= 14; j++) f.tube('iron', [[-2 + j * 0.286, 1.42, 0], [-2 + j * 0.286, 2.1, 0]], 0.011, 4, { cap: false, tone: 1.6 });
          f.tube('iron', [[-k * 2.02, 0, 0], [-k * 2.02, 2.3, 0]], 0.06, 8, { tone: 1.6 });
          f.stone('brass', [-k * 2.02, 2.38, 0], [0.17, 0.17, 0.17], FLAT, { n: 3, round: 1, rough: 0, tone: [0.4, 0.33, 0.22] });
          f.mark('solid', FLAT, { w: 4.2, d: 0.14, high: 2 });
        });
        // the front: two half gates, none of them shut
        f.within([-k * 2.02, 0, 0], [0, -k * T, 0], () => GATES[k][i].forEach((g, j) => {
          if (!g) return;
          const s = j ? -1 : 1;
          const lay = () => f.within(FLAT, [0, s < 0 ? Math.PI : 0, 0], () => stallGate(f));
          if (g[0] === 'floor') f.within([-s * 1.3, 0.24, 0.75], [-T + 0.09, 0, 0.3 * s], lay);
          else f.within([-s * 1.62, 0.02, 0], [0, s * g[0], 0], () => f.within(FLAT, [0, 0, -s * g[1]], () => { lay(); f.mark('solid', [s * 0.8, 0, 0], { w: 1.55, d: 0.1, high: 1.3 }); }));
        }));
        // straw, a manger with a rack for hay over it, and what was left there
        f.sheet('wood', (u, v) => [mix(-1.9, 2.0, u), 0.13 + 0.1 * f.lump(u * 9 + i, v * 9 + k) * Math.sin(u * 3.1) * Math.sin(v * 3.1), mix(-1.6, 1.6, v)], 10, 9, { w: 3.9, d: 3.2, tone: [0.62, 0.46, 0.24] });
        f.block('dark', [k * 1.75, 0.86, 0], [0.5, 0.4, 2.3], FLAT, { bevel: 0.03, tone: 0.45 });
        for (let j = 0; j < 9; j++) f.tube('iron', [[k * 1.95, 1.5, -1 + j * 0.25], [k * 1.6, 2.2, -1 + j * 0.25]], 0.012, 4, { cap: false, tone: 1.5 });
        f.within([0, 0, 0], [0, k > 0 ? 0 : Math.PI, 0], () => LEFT[k][i](f));
        f.within([k * 2.18, 1.2, 0.3], [0, -k * T, 0], () => { if ((i + (k > 0 ? 1 : 0)) % 2) claws(f, 0, 0.75, 0.9); });
        web(f, [k * 2.16, 2.9, (i % 2 ? -1 : 1) * 1.6], -k, i % 2 ? 1 : -1, 0.8 + 0.4 * f.r());
      });
    }
    // the trusses' ends, and lanterns on the posts
    for (const c of [-3.8, 3.0]) f.within([k * 2.02, 2.24, c], FLAT, () => hung(f, [-k * 0.36, 0, 0], 0.34, { power: 0.6, reach: 5.6 }));
  }
  for (const c of [-5.5, -2.1, 1.3, 5.4]) {
    f.plank('dark', [-W / 2 + 0.2, H - 0.12, c], [W / 2 - 0.2, H - 0.12, c], 0.26, 0.24, { tone: 0.42 });
    f.plank('dark', [0, H, c], [0, H + RISE - 0.5, c], 0.2, 0.18, { n: [0, 0, 1], tone: 0.42 });
    for (const k of [-1, 1]) f.plank('dark', [k * 0.1, H + 0.3, c], [k * 3, H + RISE * 0.46, c], 0.16, 0.14, { n: [0, 0, 1], tone: 0.42 });
    web(f, [-3, H - 0.26, c], 1, 1, 0.9);
  }
  // hay in the corners behind the stalls, saddles and collars on the end wall
  for (let i = 0; i < 7; i++) f.within([-5.4 + (i % 3) * 1.12, 0.36 + Math.floor(i / 3) * 0.5, 6.6], [0, f.jit(0.06), 0], () => f.block('wood', FLAT, [1.06, 0.48, 0.74], FLAT, { bevel: 0.06, wear: 0.02, tone: [1.1, 0.82, 0.4] }));
  f.within([-4.3, 0, 6.6], FLAT, () => f.mark('solid', FLAT, { w: 3.6, d: 0.8, high: 1.5 }));
  for (let i = 0; i < 3; i++) f.within([3.3 + i * 1.05, 1.5, 6.95], FLAT, () => { f.plank('dark', [0, 0, 0.1], [0, 0.05, -0.5], 0.14, 0.12, { tone: 0.5 }); f.sheet('rubber', (u, v) => { const a = mix(-1.1, 1.1, u); return [0.26 * Math.sin(a), 0.12 + 0.22 * Math.cos(a) + 0.09 * (2 * v - 1) ** 2, mix(-0.62, -0.06, v)]; }, 10, 8, { w: 0.6, d: 0.6, flip: true }); f.tube('rubber', ring(0.24, 16).map(([a, b]) => [a * 0.75, 0.95 + b, 0]), 0.055, 7, { cap: false }); });
  for (const [x, c] of [[4.9, 5.0], [2.9, 5.2]]) pool(f, [x, 0.1, c], { n: 4, r: 0.16, skulls: 1, power: 0.4, reach: 3.6 });
  skull(f, [-2.02, 2.46, 1.3], 0.4, { s: 0.2, lit: true });
}

// the mouth of the shaft, its boards going down, and the frame with its great wheel the chain runs over; the cage itself hangs apart
function winding(f) {
  const h = STABLE.lift.w / 2;
  const top = 3.9;
  f.within([STABLE.lift.x - STABLE.x, 0, STABLE.lift.z - STABLE.z], [0, STABLE.lift.yaw, 0], () => {
    for (let s = 0; s < 4; s++) f.within(FLAT, [0, s * T, 0], () => f.block('stone', [0, -0.06, h + 0.13], [2 * h + 0.42, 0.3, 0.24], FLAT, { bevel: 0.03, tone: 0.5 }));
    cribbing(f, h, 0, 9);
    lightproof(f, h, -0.05, -9.4);
    for (const k of [-1, 1]) f.block('iron', [k * (h - 0.05), (top - 9) / 2, 0], [0.07, top + 9, 0.1], FLAT, { bevel: 0.01, tone: 1.5 });
    const p = h + 0.16;
    // four great posts leaning together, tied across
    for (const a of [-1, 1]) for (const b of [-1, 1]) { f.plank('dark', [a * (p + 0.12), 0, b * (p + 0.06)], [a * (p - 0.12), top, b * (p - 0.02)], 0.24, 0.24, { n: [0, 0, 1], tone: 0.42 }); f.block('iron', [a * (p + 0.11), 0.2, b * (p + 0.05)], [0.3, 0.12, 0.3], FLAT, { bevel: 0.02, tone: 1.6 }); }
    for (const k of [-1, 1]) { f.plank('dark', [-p - 0.3, top - 0.1, k * p], [p + 0.3, top - 0.1, k * p], 0.24, 0.24, { tone: 0.45 }); f.plank('dark', [k * p, top - 0.34, -p - 0.3], [k * p, top - 0.34, p + 0.3], 0.22, 0.2, { tone: 0.45 }); }
    for (const [a, b, c, d] of [[-p, -p, p, -p], [-p, -p, -p, p], [p, -p, p, p]]) for (const flip of [0, 1]) f.plank('dark', [a, flip ? 1.1 : top - 0.4, b], [c, flip ? top - 0.4 : 1.1, d], 0.11, 0.06, { n: a === c ? [1, 0, 0] : [0, 0, 1], tone: 0.5 });
    for (const [a, b, c, d] of [[-p, -p, p, -p], [-p, -p, -p, p], [p, -p, p, p]]) for (const y of [0.55, 1.08]) f.tube('iron', [[a, y, b], [c, y, d]], 0.03, 7, { tone: 1.6 });
    // the wheel, its axle on two blocks, the chain over it to a drum on the wall
    f.within([0, top + 0.86, -0.72], [0, T, 0], () => {
      f.sweep('iron', ring(0.78, 26).map(([a, b]) => [a, b, 0]), 0.1, 0.16, [0, 0, 1], { closed: true, back: true, tone: 1.4 });
      for (let i = 0; i < 8; i++) f.tube('iron', [[0, 0, 0], [0.74 * Math.cos((i / 8) * TAU), 0.74 * Math.sin((i / 8) * TAU), 0]], 0.03, 6, { cap: false, tone: 1.5 });
      f.tube('iron', [[0, 0, -0.7], [0, 0, 0.7]], 0.065, 9, { tone: 1.7 });
      for (const k of [-1, 1]) f.plank('dark', [0, -0.95, k * 0.55], [0, 0.1, k * 0.55], 0.26, 0.2, { n: [0, 0, 1], tone: 0.42 });
    });
    chain(f, [0, 3.2, 0], [0, top + 0.86, 0.06], 0.06);
    f.sweep('iron', archPts(2 * h + 0.5, 3.0, 8).map(([a, b]) => [a, b, h + 0.3]), 0.09, 0.06, [0, 0, 1], { tone: 1.6 });
    f.mark('lamp', [0, 3.1, h + 0.8], { power: 0.55, reach: 6 });
  });
}

export function stable(f) {
  f.within([STABLE.x, 0, STABLE.z], FLAT, () => {
    outside(f);
    inside(f);
    winding(f);
  });
}
