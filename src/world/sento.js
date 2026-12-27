// The camp's bath house: outside its swept porch, curtain, tall brick chimney and boiler; inside the attendant's desk, the baskets, the painted wall and the hot water

import { core, dab, drift, firewood, roofSnow, wire } from './works.js';
import { FORM } from './fronts.js';
import { box, curved, paperLamp } from './street.js';
import { ALU, base, door, faced, LIME, noren, roofDeck, ROOFS, shovel, timbers, tin, tint, uprights, windowed } from './yama.js';
import { write } from './kanji.js';
import { mirror } from './fitted.js';

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const F = FORM.sento;
const [X, Z] = [F.w / 2, F.d / 2];
// the porch: half as wide as its roof, how far out, the height of its eaves and how much its middle rises
const PORCH = { x: 2.35, out: 2.1, eave: 2.72, rise: 0.92, post: 1.72 };
// the boiler house against the right wall, and the chimney behind it: [x, z, half its foot, how high]
const SHED = { x0: X, x1: X + 2.2, z0: -3.9, z1: -0.9 };
const STACK = [X + 1.1, -4.9, 0.46, 11.5];
// the swept line of the porch's roof, u -1..1 across it
const swept = (u) => PORCH.eave + PORCH.rise * 0.5 * (1 + Math.cos(Math.PI * Math.min(1, Math.abs(u) * 1.08))) + 0.13 * Math.abs(u) ** 6;

function porch(f, n) {
  const { x: W, out: D, post } = PORCH;
  const green = ROOFS.green;
  f.within([0, 0, Z], FLAT, () => {
    // its paving and the step up
    f.block('stone', [0, -0.02, 1.1], [4.3, 0.22, 2.3], FLAT, { bevel: 0.03, wear: 0.02 });
    f.block('stone', [0, -0.12, 2.5], [3.6, 0.2, 0.6], FLAT, { bevel: 0.03, wear: 0.02 });
    for (const k of [-1, 1]) {
      f.block('stone', [k * post, 0.16, D - 0.3], [0.36, 0.18, 0.36], FLAT, { bevel: 0.04, tone: 1.15 });
      f.plank('dark', [k * post, 0.22, D - 0.3], [k * post, 2.62, D - 0.3], 0.2, 0.2, { tone: 1.4 });
      f.plank('dark', [k * post, 2.68, -0.06], [k * post, 2.68, D + 0.08], 0.16, 0.18, { n: [0, 1, 0], tone: 1.35 });
      // the carved arm under the beam
      f.plank('dark', [k * (post - 0.08), 2.18, D - 0.3], [k * (post - 0.55), 2.56, D - 0.3], 0.1, 0.13, { n: [0, 0, 1], tone: 1.35 });
    }
    // the great beam, bowed a little
    curved(f, 'dark', post + 0.35, (a) => 2.66 + 0.06 * (1 - a * a), 0.2, 0.26, { tone: 1.4 });
    f.within([0, 0, D - 0.3], FLAT, () => curved(f, 'dark', post + 0.35, (a) => 2.66 + 0.06 * (1 - a * a), 0.2, 0.26, { tone: 1.4 }));
    // plaster between beam and roof, and what is carved before it
    f.within([0, 0, D - 0.3], FLAT, () => {
      f.sheet('plaster', (u, v) => { const a = (2 * u - 1) * 0.8; return [a * W, mix(2.8, Math.max(2.81, swept(a) - 0.06), v), 0]; }, 26, 5, { w: 3.4, d: 0.8, flip: true, both: true, tone: LIME });
      f.plank('dark', [0, 2.8, 0.05], [0, 3.36, 0.05], 0.16, 0.08, { n: [0, 0, 1], tone: 1.35 });
      for (const k of [-1, 1]) for (let i = 0; i < 3; i++) f.tube('dark', Array.from({ length: 12 }, (_, j) => { const [a, r] = [j * 0.5, 0.19 - j * 0.013 - i * 0.02]; return [k * (0.42 + i * 0.32 + r * Math.cos(a) * 0.7), 2.98 + 0.08 * (2 - i) * 0.5 + r * Math.sin(a) * 0.62, 0.03]; }), (t) => 0.03 * (1 - 0.6 * t) + 0.006, 7, { tone: 1.5 });
    });
    // the roof: copper gone green over boards, its front edge a swept beam in two steps
    const at = (u, v, up) => [(2 * u - 1) * W, swept(2 * u - 1) + up, mix(-0.1, D + 0.22, v)];
    f.sheet('hull', (u, v) => at(u, v, 0.07), 40, 5, { w: 2 * W, d: D, tone: green, spread: 0 });
    f.sheet('dark', (u, v) => at(u, v, -0.01), 40, 5, { w: 2 * W, d: D, flip: true, tone: 1.1, spread: 0 });
    for (let i = 0; i <= 12; i++) { const u = i / 12; const [a, b] = [at(u, 0, 0.085), at(u, 1, 0.085)]; f.plank('hull', a, b, 0.035, 0.035, { n: [0, 1, 0], tone: tint(green, 0.85) }); }
    for (const [z, up, tall, tone] of [[D + 0.2, 0.0, 0.2, 1.4], [D + 0.13, -0.16, 0.13, 1.15]]) f.within([0, 0, z], FLAT, () => curved(f, 'dark', W + 0.02, (a) => swept(a) + up, 0.12, tall, { tone }, 40));
    for (const k of [-1, 1]) f.plank('dark', [k * W, swept(1) + 0.01, -0.1], [k * W, swept(1) + 0.01, D + 0.24], 0.09, 0.16, { n: [0, 1, 0], tone: 1.3 });
    // the end tile over its middle, and the carving that hangs under it
    f.block('hull', [0, swept(0) + 0.17, D + 0.2], [0.44, 0.24, 0.14], FLAT, { bevel: 0.05, tone: tint(green, 0.7) });
    f.tube('hull', [[0, swept(0) + 0.19, D + 0.26], [0, swept(0) + 0.19, D + 0.3]], 0.09, 18, { tone: tint(green, 1.3) });
    f.within([0, swept(0) - 0.3, D + 0.2], FLAT, () => { f.slab('dark', [[-0.05, -0.2], [0.05, -0.2], [0.13, 0], [0.1, 0.17], [-0.1, 0.17], [-0.13, 0]], 0.05, { tone: 1.55, spread: 0 }); for (const k of [-1, 1]) f.slab('dark', k > 0 ? [[0.09, 0], [0.34, 0.03], [0.4, 0.1], [0.1, 0.15]] : [[-0.4, 0.1], [-0.34, 0.03], [-0.09, 0], [-0.1, 0.15]], 0.04, { tone: 1.5, spread: 0 }); f.tube('brass', [[0, 0.02, 0.05], [0, 0.02, 0.07]], 0.04, 12, { tone: 0.8 }); });
    // snow over it, thin to nothing at its edges
    const lie = (u, v) => 0.34 * Math.min(1, 7 * Math.min(u, 1 - u)) ** 0.5 * Math.min(1, 6 * (1 - v)) ** 0.5 * (0.86 + 0.28 * f.lump(u * 5 + 2, v * 4));
    f.sheet('snow', (u, v) => { const [x, y, z] = at(u, v, 0.05); return [x, y + lie(u, v), z + 0.05 * v]; }, 44, 12, { w: 2 * W, d: D, tone: 1, spread: 0 });
    f.icicles([-W + 0.1, swept(1) - 0.09, D + 0.2], [-W * 0.7, swept(0.7) - 0.1, D + 0.2], 7, 0.34);
    f.icicles([W * 0.7, swept(0.7) - 0.1, D + 0.2], [W - 0.1, swept(1) - 0.09, D + 0.2], 7, 0.34);
    // the name over the door, the great curtain, a lantern to each side
    f.within([0, 2.46, 0.16], [0.1, 0, 0], () => { f.block('wood', FLAT, [1.9, 0.5, 0.06], FLAT, { bevel: 0.012, tone: [0.9, 0.66, 0.44] }); for (const y of [-0.27, 0.27]) f.plank('dark', [-1, y, 0], [1, y, 0], 0.06, 0.09, { n: [0, 0, 1], tone: 1.4 }); write(f, '雪見湯', [0, 0, 0.034], 0.36, { brush: true, tone: [1.1, 0.92, 0.6] }); });
    noren(f, [0, 2.16, 0.34], 1.9, 0.72, { text: 'ゆ', tone: [0.1, 0.17, 0.44], panels: 4 });
    for (const k of [-1, 1]) paperLamp(f, [k * 1.26, 2.36, 1.1], { r: 0.17, h: 0.46, text: 'ゆ', red: false, door: n, arm: [k * 0.44, 0.17, 0] });
    f.mark('light', [0, 2.1, 1.2], { colour: 'akari', power: 7, reach: 9, night: true });
    // a bench to cool down on, pails drying upside down under it
    f.within([-2.9, 0, 0.55], FLAT, () => {
      for (const z of [-0.12, 0, 0.12]) f.plank('wood', [-0.72, 0.44, z], [0.72, 0.44, z], 0.11, 0.035, { tone: 1.15 });
      for (const k of [-1, 1]) f.plank('wood', [k * 0.55, -0.1, 0], [k * 0.55, 0.42, 0], 0.32, 0.06, { n: [1, 0, 0], tone: 0.95 });
      dab(f, [0.1, 0.462, 0], 1.2, 0.32, 0.09);
    });
    for (const [x, y, z] of [[2.62, 0, 0.34], [2.9, 0, 0.36], [2.76, 0.17, 0.35]]) f.tube('leafplastic', [[x, y, z], [x, y + 0.005, z], [x, y + 0.16, z], [x, y + 0.165, z]], [0.13, 0.135, 0.11, 0.1], 18, { tone: [1.5, 1.0, 0.16], capTone: [1.4, 0.9, 0.14] });
    dab(f, [2.76, 0.335, 0.35], 0.2, 0.2, 0.06);
  });
}
// the fire that heats the water: a lean-to of tin, its iron door aglow, wood stacked before it, and the chimney of brick with its name down it
function boiler(f) {
  const { x0, x1, z0, z1 } = SHED;
  const w = x1 - x0;
  const rust = [0.46, 0.4, 0.36];
  box(f, 'concrete', [x0, x1 + 0.06], [-0.3, 0.06], [z0 - 0.06, z1 + 0.06], { bevel: 0.02, tone: 1.1 });
  const side = (p, ry, W, peak) => f.within(p, [0, ry, 0], () => { tin(f, W, peak, [], { from: 0.05, tone: rust }); f.within([0, 0, -0.03], [0, Math.PI, 0], () => faced(f, 'dark', W, (u) => peak(-u), [], { from: 0.05, tone: 0.8, thick: 0.02 })); });
  side([x1, 0, (z0 + z1) / 2], T, z1 - z0, () => 2.05);
  side([(x0 + x1) / 2, 0, z0], Math.PI, w, (u) => mix(2.45, 2.05, 0.5 - u / w));
  for (const [x, z, h] of [[x0 + 0.08, z1 - 0.05, 2.42], [x1 - 0.06, z1 - 0.05, 2.05], [x1 - 0.06, z0 + 0.08, 2.05]]) f.plank('dark', [x, -0.1, z], [x, h, z], 0.11, 0.11, { tone: 1.3 });
  f.plank('dark', [x0, 2.42, z1 - 0.05], [x1, 2.02, z1 - 0.05], 0.09, 0.13, { n: [0, 0, 1], tone: 1.3 });
  const a = Math.atan2(0.4, w);
  f.within([(x0 + x1) / 2 + 0.08, 2.32, (z0 + z1) / 2], [0, 0, -a], () => {
    const [W, D] = [w + 0.34, z1 - z0 + 0.4];
    f.block('dark', FLAT, [W, 0.05, D], FLAT, { bevel: 0.01, tone: 1.1 });
    f.block('hull', [0, 0.04, 0], [W + 0.06, 0.03, D + 0.06], FLAT, { bevel: 0.008, tone: ROOFS.brown });
    f.mantle([0, 0.05, 0], W, D, 0.34, FLAT, { nu: 16, nv: 18, sharp: 6, over: 0.04 });
  });
  f.icicles([x1 + 0.26, 2.05, z0], [x1 + 0.26, 2.05, z1], 14, 0.5);
  // the boiler, its door and gauge, a lamp that is its own fire
  f.within([(x0 + x1) / 2, 0, z0 + 1.35], FLAT, () => {
    f.tube('iron', [[0, 0.95, -0.9], [0, 0.95, -0.86], [0, 0.95, 0.5], [0, 0.95, 0.54]], [0.6, 0.66, 0.66, 0.6], 30, { tone: 1.25 });
    for (const z of [-0.6, 0, 0.36]) f.tube('iron', [[0, 0.95, z - 0.03], [0, 0.95, z + 0.03]], 0.685, 30, { tone: 1.5 });
    for (const z of [-0.6, 0.3]) box(f, 'brick', [-0.62, 0.62], [0, 0.42], [z - 0.14, z + 0.14], { bevel: 0.01 });
    f.tube('iron', [[0, 0.78, 0.53], [0, 0.78, 0.6]], 0.27, 24, { tone: 1.6 });
    for (let i = 0; i < 4; i++) f.block('glow:ember', [0, 0.68 + i * 0.066, 0.606], [0.3 - Math.abs(i - 1.5) * 0.05, 0.026, 0.008], FLAT, { bevel: 0.002 });
    f.tube('steel', [[0.2, 0.78, 0.6], [0.2, 0.78, 0.66], [0.2, 0.64, 0.66]], 0.014, 7, { tone: 1.5 });
    f.tube('brass', [[0, 1.3, 0.53], [0, 1.3, 0.58]], 0.08, 20, { tone: 1, capTone: 1.5 });
    f.plank('void', [0, 1.3, 0.583], [0.04, 1.34, 0.583], 0.01, 0.002, { n: [0, 0, 1] });
    // hot water into the house, smoke to the chimney
    f.tube('copper', [[-0.3, 1.5, -0.1], [-0.3, 1.86, -0.1], [-1.12, 1.86, -0.1]], 0.05, 10, { tone: 1.1 });
    f.tube('copper', [[-0.5, 0.6, 0.1], [-0.86, 0.6, 0.1], [-1.12, 0.6, 0.1]], 0.05, 10, { tone: 0.9 });
    f.tube('iron', [[0, 1.2, -0.7], [0, 1.72, -0.86], [0, 1.72, -2.3]], 0.17, 16, { tone: 1.3 });
    f.mark('light', [0, 0.8, 1.0], { colour: 'ember', power: 5, reach: 6 });
  });
  // the shovel and a barrow of ash
  f.tube('wood', [[x1 - 0.32, 0.1, z1 - 0.3], [x1 - 0.2, 1.36, z1 - 0.42]], 0.018, 8, { tone: 1.1 });
  f.block('iron', [x1 - 0.34, 0.14, z1 - 0.27], [0.26, 0.28, 0.02], [0.1, 0, -0.1], { bevel: 0.006, tone: 1.5 });
  firewood(f, [(x0 + x1) / 2, 0.06, 0.0], 0, 10, 6);
  dab(f, [(x0 + x1) / 2, 1.0, 0.0], 1.8, 0.46, 0.14);

  const [cx, cz, q, H] = STACK;
  f.within([cx, 0, cz], FLAT, () => {
    box(f, 'brick', [-0.55, 0.55], [-0.3, 0.9], [-0.55, 0.55], { bevel: 0.02, tone: 0.95 });
    box(f, 'concrete', [-0.6, 0.6], [0.9, 1.0], [-0.6, 0.6], { bevel: 0.03, tone: 1.15 });
    const line = Array.from({ length: 13 }, (_, i) => i / 12);
    f.tube('brick', line.map((t) => [0, mix(0.98, H, t), 0]), line.map((t) => mix(q, q * 0.68, t)), 26, { tone: 1.05, capTone: 0.2 });
    for (const y of [2.6, 4.6, 6.6, 8.6, 10.3]) f.tube('iron', [[0, y - 0.05, 0], [0, y + 0.05, 0]], mix(q, q * 0.68, (y - 1) / (H - 1)) + 0.016, 26, { cap: false, tone: 1.5 });
    f.tube('brick', [[0, H - 0.4, 0], [0, H - 0.34, 0], [0, H - 0.02, 0], [0, H + 0.02, 0]], [q * 0.7, q * 0.82, q * 0.82, q * 0.76], 26, { tone: 0.9, capTone: 0.5 });
    f.tube('void', [[0, H + 0.005, 0], [0, H + 0.026, 0]], q * 0.52, 20);
    // rungs up its side
    for (let y = 1.3; y < H - 0.6; y += 0.34) { const r = mix(q, q * 0.68, (y - 1) / (H - 1)); f.tube('iron', [[r - 0.02, y, -0.14], [r + 0.13, y, -0.14], [r + 0.13, y, 0.14], [r - 0.02, y, 0.14]], 0.011, 5, { tone: 1.5 }); }
    // its name on a white board, held off the brick on two straps
    f.within([0, 6.7, 0.5], FLAT, () => {
      f.block('hull', FLAT, [0.62, 2.3, 0.05], FLAT, { bevel: 0.01, tone: [1.05, 1.02, 0.94] });
      write(f, '雪見湯', [0, 0, 0.03], 0.62, { down: true, tone: [0.5, 0.05, 0.03] });
      for (const y of [-0.85, 0.85]) for (const k of [-1, 1]) f.plank('iron', [k * 0.2, y, -0.03], [k * 0.2, y, -0.32], 0.05, 0.02, { n: [0, 1, 0], tone: 1.5 });
      dab(f, [0, 1.152, 0], 0.6, 0.08, 0.07);
    });
    for (let i = 0; i < 3; i++) { const t = (i / 3) * TAU + 2.62; const [px, pz] = [4.2 * Math.cos(t), 4.2 * Math.sin(t)]; if (i === 0) continue; wire(f, [0.34 * Math.cos(t), 8.6, 0.34 * Math.sin(t)], [px * 0.62, 0.2, pz * 0.62], 0.1, 0.012, 'steel'); f.block('concrete', [px * 0.62, 0.02, pz * 0.62], [0.4, 0.44, 0.4], [0, t, 0], { bevel: 0.03 }); }
    f.mark('smoke', [0, H + 0.1, 0], {});
  });
}
// the little raised roof that lets the steam out
function vent(f, y) {
  const [w, d, h] = [3.4, 1.15, 0.92];
  f.within([0, y, 0], FLAT, () => {
    f.block('void', [0, h / 2 - 0.2, 0], [w - 0.16, h + 0.3, d - 0.16], FLAT, { bevel: 0.01 });
    for (const [p, ry, W] of [[[0, 0, d / 2], 0, w], [[0, 0, -d / 2], Math.PI, w], [[w / 2, 0, 0], T, d], [[-w / 2, 0, 0], -T, d]]) f.within(p, [0, ry, 0], () => {
      const n = Math.max(2, Math.round(W / 0.62));
      for (let i = 0; i <= n; i++) f.plank('dark', [mix(-W / 2 + 0.05, W / 2 - 0.05, i / n), -0.6, 0], [mix(-W / 2 + 0.05, W / 2 - 0.05, i / n), h, 0], 0.1, 0.1, { n: [0, 0, 1], tone: 1.35 });
      for (let i = 0; i < 7; i++) f.plank('wood', [-W / 2 + 0.06, 0.12 + i * 0.115, 0], [W / 2 - 0.06, 0.12 + i * 0.115, 0], 0.11, 0.016, { n: [0, 0.8, 0.6], tone: 0.85 });
    });
    const a = 0.44;
    const L = (d / 2 + 0.34) / Math.cos(a);
    f.within([0, h + 0.42, 0], FLAT, () => { roofDeck(f, w + 0.6, a, L, 'snowed', { clean: true, tone: ROOFS.dark }); roofSnow(f, w + 0.6, a, L, 0.4, { over: 0.1 }); });
    f.mark('smoke', [0, h + 0.1, d / 2 + 0.35], {});
  });
}

// the whole house in its own frame, its door toward +z
export function sento(f, { n = 0 } = {}) {
  const { w, d, h, rise } = F;
  core(f, 'void', [0, 0, 0], [w - 0.24, h, d - 0.24], [[F.way[0], F.way[1] + 0.02, F.way[3] - 0.05]]);
  base(f, w, d, [[F.way[0], F.way[1]]], 0.3);
  const lime = tint(LIME, 0.98);
  const at = { front: [[0, 0, Z], 0, w], right: [[X, 0, 0], T, d], back: [[0, 0, -Z], Math.PI, w], left: [[-X, 0, 0], -T, d] };
  for (const [name, [p, ry, W]] of Object.entries(at)) {
    const gable = name === 'left' || name === 'right';
    const peak = gable ? (u) => h + rise * (1 - Math.abs(u) / (W / 2)) : () => h;
    const holes = [...F[name], ...(name === 'front' ? [F.way] : [])];
    f.within(p, [0, ry, 0], () => {
      faced(f, 'plaster', W, peak, holes, { from: 0.2, tone: lime });
      uprights(f, W, () => 1.16, holes, { from: 0.1, tone: [0.84, 0.7, 0.6], z: 0.045 });
      timbers(f, W, h, holes, { from: 1.16, rails: [1.2, 2.72], rise: gable ? rise : 0 });
      for (const [x, a, y0, y1] of F[name]) windowed(f, [x, (y0 + y1) / 2, 0.08], 0, a - 0.14, y1 - y0 - 0.14, { state: 'snowed', kind: 'paint', tone: ALU, bars: [a > 1.8 ? 4 : 2, 2], paper: false, boarded: false });
      for (const k of [-1, 1]) f.plank('dark', [k * (W / 2 - 0.03), 0, 0.05], [k * (W / 2 - 0.03), h, 0.05], 0.17, 0.08, { n: [0, 0, 1], tone: 1.2 });
    });
  }
  for (const x of [-3.6, 3.6]) f.mark('window', [x, 1.3, Z + 0.8], { colour: 'window', door: n });
  f.within([0, 0, Z], FLAT, () => door(f, [F.way[0], 0.05, 0.08], 0, F.way[1] - 0.1, F.way[3] - 0.15, 'normal', { kind: 'wood', leaf: 'wood', paint: 1, step: false, dry: true }));
  const a = Math.atan2(rise, d / 2);
  const L = (d / 2 + 0.55) / Math.cos(a);
  f.within([0, h + rise + 0.1, 0], FLAT, () => {
    roofDeck(f, w + 1, a, L, 'snowed', { sag: 0.03, clean: true, tone: ROOFS.dark });
    roofSnow(f, w + 1, a, L, 0.62, { sag: 0.03, over: 0.14 });
    const e = [L * Math.cos(a) + 0.04, -L * Math.sin(a) - 0.03];
    f.icicles([-w / 2 - 0.3, e[1], -e[0]], [w / 2 + 0.3, e[1], -e[0]], 24, 0.75);
    for (const k of [-1, 1]) f.icicles([k * 2.7, e[1], e[0]], [k * (w / 2 + 0.3), e[1], e[0]], 8, 0.6);
  });
  vent(f, h + rise + 0.12);
  porch(f, n);
  boiler(f);
  shovel(f, [1.0, 0, Z + 0.34]);
  drift(f, [0, -0.04, -Z - 0.6], w + 1.2, 2, 0.8, 0.03);
  drift(f, [-X - 0.6, -0.04, 0.3], d * 0.8, 1.7, 0.6, T);
  for (const k of [-1, 1]) drift(f, [k * 4.1, -0.04, Z + 0.7], 2.6, 1.3, 0.4, 0);
}

// ---- what stands in it ----

const bk = (f, kind, p, s, tone = 1, o = {}) => f.block(kind, p, s, o.rot ?? FLAT, { bevel: Math.min(0.012, 0.22 * Math.min(...s)), tone, ...o });
const ring = (r, n = 18) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((i / n) * TAU), r * Math.sin((i / n) * TAU)]);
const CEDAR = [1.05, 0.76, 0.5];
// a face of small tiles w × h, its lower left at (x, y), looking along its frame's +z
function tiles(f, x, y, w, h, tone, size = 0.1) {
  const [n, m] = [Math.max(1, Math.round(w / size)), Math.max(1, Math.round(h / size))];
  f.sheet('plaster', (u, v) => [x + u * w, y + v * h, 0], 2, 2, { w, d: h, flip: true, tone: tint(tone, 0.5), spread: 0 });
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) f.sheet('china', (u, v) => [x + ((i + 0.5 + (u - 0.5) * 0.94) * w) / n, y + ((j + 0.5 + (v - 0.5) * 0.94) * h) / m, 0.004], 1, 1, { w: size, d: size, flip: true, tone: tint(tone, 2 + 0.25 * f.r()) });
}

export const BATHS = {
  // the desk where you pay, between the two curtains: soap and towels, a tray for coins, a cat with its paw up
  bandai(f) {
    const [w, d, h] = [1.5, 0.52, 1.02];
    bk(f, 'wood', [0, h / 2, 0], [w, h - 0.04, d - 0.06], CEDAR);
    for (let i = 0; i <= 5; i++) bk(f, 'wood', [mix(-w / 2 + 0.03, w / 2 - 0.03, i / 5), h / 2, d / 2 - 0.02], [0.05, h - 0.06, 0.035], tint(CEDAR, 0.8));
    bk(f, 'wood', [0, 0.06, d / 2 - 0.02], [w, 0.12, 0.05], tint(CEDAR, 0.7));
    bk(f, 'wood', [0, h, 0], [w + 0.08, 0.05, d + 0.06], tint(CEDAR, 1.15), { bevel: 0.014 });
    bk(f, 'leafplastic', [0.1, h + 0.034, 0.1], [0.24, 0.018, 0.16], [0.2, 0.34, 0.6]);
    for (let i = 0; i < 5; i++) f.tube('brass', [[0.03 + i * 0.035, h + 0.043, 0.07 + 0.03 * (i % 3)], [0.03 + i * 0.035, h + 0.047, 0.07 + 0.03 * (i % 3)]], 0.012, 12, { tone: i % 2 ? 1.2 : 0.7 });
    for (let i = 0; i < 4; i++) bk(f, 'cloth', [-0.5, h + 0.045 + i * 0.035, 0.02], [0.3, 0.034, 0.2], [[1.2, 1.2, 1.14], [0.5, 0.72, 0.9]][i % 2], { bevel: 0.012 });
    for (let i = 0; i < 6; i++) bk(f, 'paint', [-0.22 + (i % 3) * 0.075, h + 0.045 + Math.floor(i / 3) * 0.04, 0.02], [0.068, 0.036, 0.1], [[1.1, 0.5, 0.56], [0.94, 0.9, 0.76], [0.3, 0.56, 0.44]][i % 3]);
    // the cat
    f.within([0.52, h + 0.025, 0.02], [0, -0.2, 0], () => {
      f.stone('leafplastic', [0, 0.1, 0], [0.17, 0.2, 0.15], FLAT, { round: 1, rough: 0.02, n: 5, tone: [1.24, 1.2, 1.1] });
      f.stone('leafplastic', [0, 0.23, 0.01], [0.15, 0.13, 0.13], FLAT, { round: 1, rough: 0.02, n: 5, tone: [1.24, 1.2, 1.1] });
      for (const k of [-1, 1]) { f.tube('leafplastic', [[k * 0.045, 0.27, 0], [k * 0.058, 0.325, 0]], [0.026, 0.003], 6, { tone: [1.2, 0.9, 0.84] }); bk(f, 'void', [k * 0.03, 0.24, 0.073], [0.018, 0.012, 0.006]); }
      f.tube('leafplastic', [[0.07, 0.17, 0.02], [0.1, 0.28, 0.03], [0.09, 0.33, 0.05]], [0.028, 0.024, 0.026], 8, { tone: [1.24, 1.2, 1.1] });
      f.tube('red', ring(0.066).map(([a, b]) => [a, 0.175, 0.005 + b]), 0.01, 6, { cap: false, tone: 1.8 });
      f.stone('brass', [0, 0.155, 0.075], [0.034, 0.034, 0.03], FLAT, { round: 1, n: 3, tone: 1.3 });
      f.stone('brass', [-0.03, 0.09, 0.08], [0.07, 0.1, 0.02], [0, 0, 0.3], { round: 1, n: 3, tone: 1.4 });
    });
    // a slate of prices on its front
    f.within([0, 0.6, d / 2 + 0.001], FLAT, () => { bk(f, 'paint', FLAT, [0.72, 0.44, 0.02], [1.2, 1.14, 0.96]); [['大人', '四百円'], ['子供', '百円']].forEach(([p, q], i) => { write(f, p, [-0.18, 0.1 - i * 0.2, 0.0115], 0.1, { brush: true }); write(f, q, [0.14, 0.1 - i * 0.2, 0.0115], 0.1, { brush: true, tone: [0.5, 0.05, 0.03] }); }); });
  },
  // open shelves of wicker baskets for your clothes, some already taken
  basketshelf(f) {
    const [w, h, d] = [1.46, 1.32, 0.4];
    const [cols, rows] = [3, 4];
    bk(f, 'wood', [0, h / 2, -d / 2 + 0.01], [w, h, 0.016], tint(CEDAR, 0.62));
    for (let i = 0; i <= cols; i++) bk(f, 'wood', [mix(-w / 2 + 0.012, w / 2 - 0.012, i / cols), h / 2, 0], [0.024, h, d], CEDAR);
    for (let j = 0; j <= rows; j++) bk(f, 'wood', [0, 0.04 + (j * (h - 0.06)) / rows, 0], [w, 0.024, d], tint(CEDAR, 1.06));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if ((i * 5 + j * 3) % 7 === 4) continue;
      const [x, y] = [mix(-w / 2, w / 2, (i + 0.5) / cols), 0.056 + (j * (h - 0.06)) / rows];
      const [a, b, t] = [0.19, 0.15, 0.17];
      f.sheet('ochre', (u, v) => { const c = u * TAU; const k = Math.max(Math.abs(Math.cos(c)), Math.abs(Math.sin(c))) ** 0.55; return [x + (a * (0.88 + 0.12 * v) * Math.cos(c)) / k, y + t * v, 0.02 + (b * (0.88 + 0.12 * v) * Math.sin(c)) / k]; }, 28, 4, { loop: true, flip: true, both: true, w: 1.2, d: 0.2, tone: [0.95, 1.05, 1.1], shade: (u, v) => 0.72 + 0.4 * (Math.floor(u * 28 + 0.5) + Math.floor(v * 4 + 0.5)) % 2 });
      f.sheet('ochre', (u, v) => [x + (u - 0.5) * 1.7 * a, y + 0.012, 0.02 + (v - 0.5) * 1.7 * b], 2, 2, { w: 0.3, d: 0.3, tone: [0.7, 0.76, 0.8] });
      f.tube('ochre', Array.from({ length: 25 }, (_, q) => { const c = (q / 24) * TAU; const k = Math.max(Math.abs(Math.cos(c)), Math.abs(Math.sin(c))) ** 0.55; return [x + (a * Math.cos(c)) / k, y + t, 0.02 + (b * Math.sin(c)) / k]; }), 0.01, 6, { cap: false, tone: [1.05, 1.16, 1.2] });
      if ((i + 2 * j) % 3 === 0) for (let q = 0; q < 2; q++) f.stone('cloth', [x + f.jit(0.03), y + 0.1 + q * 0.055, 0.02], [0.25, 0.09, 0.19], [f.jit(0.15), f.jit(1), 0], { round: 0.8, rough: 0.14, n: 4, tone: [[0.3, 0.36, 0.5], [0.9, 0.86, 0.76], [0.5, 0.2, 0.18]][(i + j + q) % 3] });
    }
  },
  // a chair that kneads your back for a coin
  kneader(f, { tone = [0.34, 0.12, 0.09] }) {
    bk(f, 'velvet', [0, 0.27, 0.04], [0.66, 0.3, 0.74], tone, { bevel: 0.05 });
    f.within([0, 0.42, -0.26], [-0.26, 0, 0], () => { bk(f, 'velvet', [0, 0.42, 0], [0.62, 0.92, 0.2], tone, { bevel: 0.06 }); for (const y of [0.24, 0.5]) for (const k of [-0.13, 0.13]) f.stone('velvet', [k, y, 0.1], [0.15, 0.15, 0.09], FLAT, { round: 1, rough: 0.02, n: 4, tone: tint(tone, 1.5) }); bk(f, 'velvet', [0, 0.8, 0.08], [0.4, 0.18, 0.1], tint(tone, 1.3), { bevel: 0.04 }); });
    for (const k of [-1, 1]) { bk(f, 'velvet', [k * 0.36, 0.36, 0.04], [0.13, 0.5, 0.72], tint(tone, 0.8), { bevel: 0.04 }); bk(f, 'wood', [k * 0.36, 0.625, 0.06], [0.12, 0.03, 0.62], CEDAR, { bevel: 0.012 }); }
    bk(f, 'steel', [0.36, 0.72, 0.2], [0.13, 0.16, 0.14], 1.1); bk(f, 'void', [0.36, 0.75, 0.2715], [0.05, 0.008, 0.004]); write(f, '百円', [0.36, 0.69, 0.2725], 0.04, { tone: [0.6, 0.04, 0.03] });
  },
  // the hot pool: a tiled wall round it, a step inside to sit on, water pouring in from a spout of stone
  pool(f, { w = 3.6, d = 1.6 }) {
    const [h, e] = [0.5, 0.18];
    const tone = [0.56, 0.72, 0.8];
    const line = 0.4;
    const [iw, id] = [w - 2 * e, d - 2 * e];
    for (const k of [-1, 1]) {
      bk(f, 'plaster', [0, (h - 0.03) / 2, k * (d / 2 - e / 2)], [w - 0.02, h - 0.03, e - 0.02], tint(tone, 0.6));
      bk(f, 'plaster', [k * (w / 2 - e / 2), (h - 0.03) / 2, 0], [e - 0.02, h - 0.03, id + 0.02], tint(tone, 0.6));
      f.block('stone', [0, h - 0.012, k * (d / 2 - e / 2)], [w + 0.02, 0.05, e + 0.02], FLAT, { bevel: 0.016, tone: 1.1 });
      f.block('stone', [k * (w / 2 - e / 2), h - 0.012, 0], [e + 0.02, 0.05, id - 0.02], FLAT, { bevel: 0.016, tone: 1.1 });
      f.within([0, 0, k * (d / 2)], [0, k > 0 ? 0 : Math.PI, 0], () => tiles(f, -w / 2, 0, w, h - 0.04, tone));
      f.within([k * (w / 2), 0, 0], [0, k * T, 0], () => tiles(f, -d / 2, 0, d, h - 0.04, tone));
      f.within([0, 0, -k * (id / 2)], [0, k > 0 ? 0 : Math.PI, 0], () => tiles(f, -iw / 2, 0.06, iw, h - 0.1, tint(tone, 1.1), 0.15));
      f.within([-k * (iw / 2), 0, 0], [0, k * T, 0], () => tiles(f, -id / 2, 0.06, id, h - 0.1, tint(tone, 1.1), 0.15));
    }
    f.sheet('ice', (u, v) => [(u - 0.5) * iw, line + 0.005 * Math.sin(u * 31 + v * 17) + 0.004 * Math.sin(v * 23 - u * 9), (v - 0.5) * id], 40, 20, { w: iw, d: id, flip: false, tone: [0.24, 0.44, 0.46], spread: 0 });
    // the spout, and what it pours
    f.stone('stone', [w / 2 - 0.42, h + 0.1, -d / 2 + 0.12], [0.44, 0.34, 0.3], [0, 0.2, 0], { round: 0.6, rough: 0.12, n: 5 });
    f.tube('dark', [[w / 2 - 0.42, h + 0.15, -d / 2 + 0.1], [w / 2 - 0.42, h + 0.1, -d / 2 + 0.44]], 0.045, 12, { tone: 1.3 });
    f.tube('ice', [[w / 2 - 0.42, h + 0.1, -d / 2 + 0.43], [w / 2 - 0.42, h + 0.05, -d / 2 + 0.5], [w / 2 - 0.42, line, -d / 2 + 0.53]], [0.026, 0.024, 0.032], 9, { tone: [0.6, 0.86, 0.9] });
    // a pail and a folded towel left on the edge
    f.tube('leafplastic', [[-w / 2 + 0.4, h + 0.015, d / 2 - 0.09], [-w / 2 + 0.4, h + 0.13, d / 2 - 0.09]], [0.09, 0.115], 18, { tone: [1.5, 1.0, 0.16], capTone: [1.0, 0.66, 0.1] });
    bk(f, 'cloth', [0.3, h + 0.04, d / 2 - 0.09], [0.24, 0.04, 0.13], [1.24, 1.22, 1.16], { bevel: 0.014 });
    const lamp = (f.lampNo = (f.lampNo ?? 0) + 1);
    f.mark('light', [0, 0.9, 0.2], { colour: 'akari', power: 1.4, reach: 4, lamp, what: 'hot water', hot: 4, fixed: true });
    f.mark('steam', [0, line, 0], { w: iw, d: id });
  },
};

// the wall of the baths, painted: a white mountain over a lake, pines on its shore and a red gate in the water; side: which half of it hangs here
export const BATH_WALLS = {
  mural(f, { w = 4.6, h = 1.42, side = 1 }) {
    const at = (x, y) => [side * x * w * 0.5, (y - 0.5) * h];
    const shape = (pts, tone, z) => { const q = pts.map(([x, y]) => at(x, y)); f.slab('paint', side > 0 ? q : q.reverse(), 0.002, { z, tone, spread: 0 }); };
    // the sky pales toward the water, in bands
    const sky = [[0.24, 0.46, 0.86], [0.34, 0.58, 0.95], [0.5, 0.74, 1.04], [0.72, 0.92, 1.12], [1.05, 1.02, 0.96]];
    sky.forEach((t, i) => f.sheet('paint', (u, v) => [(u - 0.5) * w, (mix(1 - (i + 1) * 0.134, 1 - i * 0.134, v) - 0.5) * h, 0.004], 8, 1, { w, d: h * 0.14, flip: true, tone: t, spread: 0 }));
    [[0.3, 0.6, 0.86], [0.2, 0.46, 0.74], [0.12, 0.32, 0.6]].forEach((t, i) => f.sheet('paint', (u, v) => [(u - 0.5) * w, (mix(0.33 - (i + 1) * 0.11, 0.33 - i * 0.11, v) - 0.5) * h, 0.004], 8, 1, { w, d: h * 0.11, flip: true, tone: t, spread: 0 }));
    // far hills, the mountain with its long skirts, its snow in tongues
    shape([[-1, 0.33], [-0.4, 0.33], [-0.72, 0.44], [-0.9, 0.47], [-1, 0.45]], [0.3, 0.44, 0.66], 0.006);
    shape([[0.5, 0.33], [1, 0.33], [1, 0.5], [0.86, 0.48]], [0.32, 0.46, 0.68], 0.006);
    const c = 0.06;
    for (const k of [-1, 1]) {
      const p = (a, b) => [c + k * a, b];
      const turnTo = (pts) => (k > 0 ? pts : [...pts].reverse());
      shape(turnTo([p(0, 0.33), p(0.78, 0.33), p(0.4, 0.5), p(0, 0.5)]), [0.17, 0.27, 0.52], 0.008);
      shape(turnTo([p(0, 0.5), p(0.4, 0.5), p(0.2, 0.7), p(0, 0.7)]), [0.2, 0.31, 0.58], 0.008);
      shape(turnTo([p(0, 0.7), p(0.2, 0.7), p(0.075, 0.92), p(0, 0.92)]), [1.24, 1.24, 1.2], 0.008);
      for (const [a, b, y] of [[0.0, 0.05, 0.56], [0.06, 0.11, 0.62], [0.12, 0.17, 0.58], [0.18, 0.21, 0.65]]) shape(turnTo([p(a, 0.705), p((a + b) / 2, y), p(b, 0.705)]), [1.22, 1.22, 1.18], 0.0105);
    }
    // mist along its foot, light on the water
    for (const [x, y, a] of [[-0.3, 0.375, 0.3], [0.34, 0.36, 0.34], [-0.72, 0.39, 0.2]]) shape([[x - a, y - 0.012], [x + a, y - 0.012], [x + a * 0.8, y + 0.014], [x - a * 0.8, y + 0.014]], [1.1, 1.14, 1.16], 0.0125);
    for (let i = 0; i < 26; i++) { const [x, y, a] = [2 * f.r() - 1, 0.03 + 0.27 * f.r(), 0.03 + 0.05 * f.r()]; if (Math.abs(x) + a < 0.99) shape([[x - a, y - 0.004], [x + a, y - 0.004], [x + a, y + 0.004], [x - a, y + 0.004]], [0.66, 0.92, 1.08], 0.007 + 0.0004 * i / 26); }
    // the gate in the water
    const red = [1.1, 0.2, 0.1];
    for (const k of [-1, 1]) shape([[-0.56 + k * 0.05 - 0.007, 0.16], [-0.56 + k * 0.05 + 0.007, 0.16], [-0.56 + k * 0.045 + 0.006, 0.4], [-0.56 + k * 0.045 - 0.006, 0.4]], red, 0.0145);
    shape([[-0.645, 0.395], [-0.475, 0.395], [-0.468, 0.428], [-0.652, 0.428]], red, 0.0165);
    shape([[-0.62, 0.34], [-0.5, 0.34], [-0.5, 0.358], [-0.62, 0.358]], red, 0.0165);
    // two pines leaning over the shore at the outer side
    shape([[0.55, 0], [1, 0], [1, 0.2], [0.86, 0.17], [0.68, 0.07]], [0.2, 0.17, 0.12], 0.0145);
    for (const [x, y, k] of [[0.84, 0.14, 1], [0.95, 0.17, 0.8]]) {
      const [px, py] = at(x, y);
      f.tube('dark', [[px, py, 0.018], [px - side * 0.05 * k, py + 0.24 * k, 0.018], [px - side * 0.2 * k, py + 0.46 * k, 0.018], [px - side * 0.3 * k, py + 0.72 * k, 0.018]], [0.03 * k, 0.012], 6, { tone: 0.9 });
      for (const [a, b, s] of [[-0.12, 0.3, 0.2], [-0.32, 0.44, 0.24], [-0.02, 0.52, 0.2], [-0.4, 0.68, 0.22], [-0.2, 0.8, 0.26]]) if (Math.abs(px + side * a * k) + s * k < w / 2 - 0.02 && py + b * k + 0.08 < h / 2) f.stone('leafplastic', [px + side * a * k, py + b * k, 0.02], [2 * s * k, 0.11 * k, 0.02], FLAT, { round: 0.9, rough: 0.3, n: 4, tone: [0.1, 0.3, 0.17] });
    }
    // its frame of dark tiles, the painter's name in a corner
    for (const y of [-1, 1]) f.block('china', [0, y * (h / 2 + 0.02), 0.012], [w + 0.08, 0.05, 0.022], FLAT, { bevel: 0.005, tone: [0.5, 0.7, 0.9] });
    for (const x of [-1, 1]) f.block('china', [x * (w / 2 + 0.02), 0, 0.012], [0.05, h, 0.022], FLAT, { bevel: 0.005, tone: [0.5, 0.7, 0.9] });
    write(f, '黒野', [-side * w * 0.455, -h * 0.4, 0.0185], 0.06, { down: true, brush: true, tone: [0.9, 0.9, 0.86] });
  },
  // a mirror over two taps, a shower on its hook, a shelf for soap
  washtaps(f) {
    f.within([0, 0.42, 0.007], FLAT, () => mirror(f, 0.4, 0.5)); for (const k of [-1, 1]) bk(f, 'brushed', [0, 0.42 + k * 0.255, 0.012], [0.42, 0.016, 0.02]);
    bk(f, 'stone', [0, 0.06, 0.07], [0.62, 0.05, 0.14], 1.15); bk(f, 'brushed', [0, -0.08, 0.03], [0.34, 0.05, 0.05], 0.8);
    for (const [k, t] of [[-1, [1.3, 0.22, 0.16]], [1, [0.24, 0.46, 1.2]]]) { f.tube('brushed', [[k * 0.09, -0.08, 0.05], [k * 0.09, -0.08, 0.12]], 0.02, 10); f.tube('leafplastic', [[k * 0.09, -0.08, 0.12], [k * 0.09, -0.08, 0.145]], 0.032, 14, { tone: t, capTone: t }); f.tube('brushed', [[k * 0.09, -0.1, 0.08], [k * 0.09, -0.15, 0.1]], 0.012, 8); }
    f.tube('brushed', [[0.02, -0.06, 0.05], [0.16, -0.3, 0.1], [0.31, -0.12, 0.09], [0.29, 0.3, 0.06], [0.28, 0.6, 0.07]], 0.009, 7, { cap: false, tone: 0.9 });
    bk(f, 'leafplastic', [0.28, 0.62, 0.03], [0.04, 0.05, 0.06], [1.2, 1.2, 1.14]); f.within([0.28, 0.67, 0.09], [0.9, 0, 0], () => f.tube('leafplastic', [[0, -0.03, 0], [0, 0.05, 0], [0, 0.075, 0]], [0.014, 0.018, 0.05], 14, { tone: [1.2, 1.2, 1.14], capTone: 0.8 }));
    [[1.1, 0.5, 0.6], [0.4, 0.7, 1.1]].forEach((t, i) => f.tube('leafplastic', [0, 0.1, 0.13, 0.16].map((y) => [-0.22 + i * 0.08, 0.087 + y, 0.08]), [0.028, 0.028, 0.012, 0.014], 10, { tone: t }));
  },
};
