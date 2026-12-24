// What is left of the old world: the shelter gate, the lab, the pod, dead towers, a broken covered bridge, buried cars, a water tower and rock shelters

import { STATES } from './forge.js';
import { dab, drift, door, roofDeck, roofSnow, cabin, fence, mast, tubes, pylon, wire } from './works.js';
import { FENCES } from './fences.js';
import { TREES, PALING } from './sites.js';
import { ruinedSign, canopy, canoe, trestles } from './campworks.js';
import { gateDoors, labDoor, labInside, inDark } from './blast.js';
import { pithead, lifthouse, bunkerway, shaftOf } from './pithead.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const ring = (rad, n = 24) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);

// a pipe with flanged joints along pts
function pipe(f, pts, rad, kind = 'rust') {
  f.tube(kind, pts, rad, 10);
  for (const p of pts.slice(1, -1)) f.stone(kind, p, [rad * 2.5, rad * 2.5, rad * 2.5], [0, 0, 0], { round: 1, rough: 0.02, n: 3 });
}
// cast concrete: panels with worn edges, tie holes and streaks, W wide and H high in the frame's wall plane, D deep
function castWall(f, W, H, D, { pw = 2.4, ph = 1.2, skip = () => false, tone = 1, kind = 'concrete' } = {}) {
  const { r, jit } = f;
  const [m, n] = [Math.max(1, Math.round(W / pw)), Math.max(1, Math.round(H / ph))];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < m; i++) {
      const [x, y] = [-W / 2 + ((i + 0.5) * W) / m, ((j + 0.5) * H) / n];
      if (skip(x, y)) continue;
      f.block(kind, [x, y, -D / 2 + jit(0.012)], [W / m - 0.02, H / n - 0.02, D], [0, 0, 0], { bevel: 0.028, wear: 0.008, tone: tone * (1 + jit(0.12)) });
      f.fine(() => {
        for (const sx of [-0.32, 0.32]) for (const sy of [-0.25, 0.25]) f.tube('void', [[x + (sx * W) / m, y + (sy * H) / n, 0.001], [x + (sx * W) / m, y + (sy * H) / n, 0.004]], 0.035, 8);
      });
    }
}
// a rock face heaped from great boulders over [x0, x1] at depth z, up to h(x) high
function crags(f, x0, x1, z, h, { step = 5, size = 6, snow = 0.35, n = 11 } = {}) {
  const { r, jit } = f;
  for (let x = x0; x <= x1; x += step * (0.75 + 0.5 * r())) {
    const top = h(x);
    for (let y = 0; y < top; y += size * 0.45) {
      const s = size * (0.75 + 0.6 * r());
      f.crag('rock', [x + jit(1), y + s * 0.12, z - y * 0.45 + jit(1.2)], [s * (1 + 0.35 * r()), s * (0.7 + 0.3 * r()), s], [jit(0.25), r() * TAU, jit(0.25)], { n, snow, planes: 13 });
    }
  }
}

// Shelter 12: a cast concrete face in a hill of rock, a sealed shutter under a heavy lintel, blast walls, pipes and floodlights
export function gate(f) {
  const { r, jit } = f;
  // the hill behind and over it
  f.block('rock', [0, 6, -19], [44, 12, 14], [0, 0, 0], { bevel: 1.5 });
  crags(f, -30, 30, -13.5, (x) => 27 * Math.max(0.2, 1 - Math.abs((x + 3) / 31) ** 1.7) * (0.72 + 0.5 * f.lump(x * 0.17 + 4, 2)), { size: 10.5, step: 6.4, n: 10, snow: 0.55 });
  crags(f, -22, -13.5, -5.5, () => 8, { size: 6, step: 4 });
  crags(f, 13.5, 22, -5.5, () => 8, { size: 6, step: 4 });
  f.within([0, 0, -3], [0, 0, 0], () => {
    castWall(f, 24, 12, 1.6, { skip: (x, y) => Math.abs(x) < 5.4 && y < 6 });
    f.block('concrete', [0, 12.25, -0.6], [25, 0.6, 2.4], [0, 0, 0], { bevel: 0.09, wear: 0.03 });
    f.mantle([0, 12.55, -0.6], 24.8, 2.3, 0.75, [0, 0, 0], { over: 0.18, sharp: 6, nu: 50, nv: 9 });
    f.icicles([-12, 11.95, 0.6], [12, 11.95, 0.6], 44, 1.5);
  });
  // the portal: stepped jambs and a chamfered lintel over the recess
  for (const k of [-1, 1]) {
    for (const [x, w, z, d, h] of [[7.1, 1.6, -0.5, 5, 6], [5.75, 0.9, -0.9, 4.2, 6]]) f.block('concrete', [k * x, h / 2, z], [w, h, d], [0, 0, 0], { bevel: 0.1, wear: 0.02 });
    f.block('concrete', [k * 7.1, 0.35, 2.25], [1.9, 0.9, 0.9], [0, 0, 0], { bevel: 0.12, taper: 0.12, wear: 0.03 });
    for (let i = 0; i < 6; i++) f.block('steel', [k * 7.93, 0.8 + i * 0.95, 0.9], [0.08, 0.7, 1.4], [0, 0, 0], { bevel: 0.02 });
    // blast walls, thicker at the foot
    f.within([14 * k, 0, 1.5], [0, -0.35 * k, 0], () => {
      for (let i = 0; i < 5; i++) f.block('concrete', [-4.8 + i * 2.4, 1.55, 0], [2.37, 3.3, 1.7], [0, 0, 0], { bevel: 0.07, taper: 0.16, wear: 0.02 });
      f.mantle([0, 3.18, 0], 11.9, 1.45, 0.6, [0, 0, 0], { over: 0.12, sharp: 5, nu: 26, nv: 7 });
      f.icicles([-5.8, 3.1, 0.74], [5.8, 3.1, 0.74], 16, 0.7);
      for (let i = 0; i < 4; i++) f.tube('rust', [[-2.4 + i * 2.4 + jit(0.4), 3.0, jit(0.3)], [-2.4 + i * 2.4 + jit(0.5), 3.55 + 0.3 * r(), jit(0.4)]], 0.014, 5);
      drift(f, [0, -0.05, 1.7], 12, 3, 0.95, 0);
    });
    // tubes under the lintel's ends and up the jambs
    tubes(f, [4.4 * k, 5.62, 1.95], [0.5, 0, 0], 2.4, { power: 13, reach: 16 });
    for (const y of [1.9, 4.1]) tubes(f, [6.7 * k, y, 2.06], [0, 0, Math.PI / 2], 1.7, { power: 9, reach: 12 });
  }
  f.block('concrete', [0, 7.25, -0.4], [15.9, 2.5, 4.8], [0, 0, 0], { bevel: 0.16, wear: 0.02 });
  f.block('concrete', [0, 5.9, 0.2], [14.6, 0.35, 3.6], [0, 0, 0], { bevel: 0.1 });
  f.mantle([0, 8.5, -0.4], 15.8, 4.7, 0.95, [0, 0, 0], { over: 0.22, sharp: 7, nu: 36, nv: 14 });
  f.icicles([-7.6, 5.98, 1.98], [7.6, 5.98, 1.98], 34, 1.4);
  f.within([0, 0, -0.35], [0, 0, 0], () => {
    gateDoors(f, 10.4, 5.75);
    for (const k of [-1, 1]) f.block('steel', [k * 5.38, 2.9, 0.06], [0.36, 5.85, 0.3], [0, 0, 0], { bevel: 0.03 });
  });
  drift(f, [-1.5, -0.05, 1], 9, 2.2, 0.75, 0.05);
  drift(f, [6, -0.05, 4], 4.4, 3, 0.8, 0.4);
  // a freight container sunk to one corner in the snow
  f.within([-21, 1.2, 9], [0.03, 0.25, -0.05], () => {
    const [w, h, d] = [2.45, 2.6, 6.1];
    for (const k of [-1, 1]) f.sheet('container', (u, v) => [k * (w / 2 - 0.03 + 0.035 * Math.sign(Math.sin(u * 48)) * Math.min(1, Math.abs(Math.sin(u * 48)) * 2.4)), (v - 0.5) * h, (u - 0.5) * d], 64, 2, { w: d, d: h, flip: k < 0 });
    f.sheet('container', (u, v) => [(u - 0.5) * w, h / 2, (v - 0.5) * d], 2, 2, { w, d });
    for (const kx of [-1, 1]) for (const kz of [-1, 1]) f.block('steel', [kx * (w / 2 - 0.06), 0, kz * (d / 2 - 0.06)], [0.16, h, 0.16], [0, 0, 0], { bevel: 0.02 });
    for (const ky of [-1, 1]) for (const k of [-1, 1]) (f.block('steel', [k * (w / 2 - 0.05), ky * (h / 2 - 0.06), 0], [0.13, 0.15, d]), f.block('steel', [0, ky * (h / 2 - 0.06), k * (d / 2 - 0.05)], [w, 0.15, 0.13]));
    for (const k of [-1, 1]) f.within([k * (w / 2 - 0.1), 0, d / 2 + 0.02], [0, k > 0 ? -0.9 : 0.06, 0], () => {
      f.block('container', [(-k * w) / 4, 0, 0], [w / 2 - 0.12, h - 0.3, 0.06], [0, 0, 0], { bevel: 0.02 });
      for (const x of [0.25, 0.75]) f.tube('steel', [[-k * x, -h / 2 + 0.2, 0.06], [-k * x, h / 2 - 0.2, 0.06]], 0.022, 6);
    });
    f.block('void', [0, 0, -0.2], [w - 0.24, h - 0.2, d - 0.7]);
    f.mantle([0, h / 2, 0], w + 0.05, d + 0.05, 0.6, [0, 0, 0], { over: 0.12, sharp: 7, nu: 14, nv: 22 });
    f.icicles([-w / 2, h / 2 - 0.1, d / 2 + 0.05], [w / 2, h / 2 - 0.1, d / 2 + 0.05], 9, 0.6);
  });
  drift(f, [-22.6, -0.05, 9.5], 7.5, 3.4, 1.5, Math.PI / 2 + 0.25);
  for (const q of FENCES.gate) fence(f, ...q);
  pylon(f, 17, 14, 0.2, 'snowed', { can: true });
  lifthouse(f);
  tubes(f, [0, 5.62, 1.95], [0.5, 0, 0], 2.4, { power: 13, reach: 16 });
}

// a thick wall leaning back as it rises: cast panels over a solid core, on a wide foot under a coping; its outer foot stands on the frame's x axis
function rampart(f, p, ry, W, H, { deep = 2.3, lean = 0.17, pw = 2.3, ph = 1.5, snow = 0.5, slits = [], cap = true } = {}) {
  f.within(p, [0, ry, 0], () => {
    const back = H * Math.tan(lean);
    f.within([W / 2 - 0.02, 0, 0], [0, Math.PI / 2, 0], () => f.slab('concrete', [[0.3, -0.3], [deep, -0.3], [deep, H], [back + 0.3, H]], W - 0.04, { tone: 0.8 }));
    f.within([0, 0, 0], [-lean, 0, 0], () => {
      castWall(f, W, H / Math.cos(lean), 0.36, { pw, ph });
      for (const [x, y, w] of slits) embrasure(f, x, y, w);
      // iron stains running down from the ties
      for (let i = 0; i < W / 2.2; i++) {
        const [x, y] = [(f.r() - 0.5) * (W - 0.6), H * (0.45 + 0.5 * f.r())];
        const l = 0.5 + 1.3 * f.r();
        f.plank('rust', [x, y - l, 0.004], [x + f.jit(0.04), y, 0.004], 0.05 + 0.07 * f.r(), 0.012, { n: [0, 0, 1], bevel: 0.004, tone: 0.5 });
      }
    });
    f.block('concrete', [0, 0.28, -0.12], [W + 0.24, 1.05, 0.9], [0, 0, 0], { bevel: 0.12, wear: 0.03 });
    if (cap) {
      f.block('slab', [0, H + 0.1, -(back + deep) / 2 + 0.06], [W + 0.26, 0.34, deep - back + 0.42], [0, 0, 0], { bevel: 0.07, wear: 0.025 });
      f.mantle([0, H + 0.27, -(back + deep) / 2 + 0.06], W + 0.2, deep - back + 0.36, snow, [0, 0, 0], { over: 0.16, sharp: 5, nu: Math.round(W * 2), nv: 8 });
      f.icicles([-W / 2, H - 0.06, -back + 0.2], [W / 2, H - 0.06, -back + 0.2], Math.round(W * 1.7), 0.7);
    }
    drift(f, [0, -0.05, 0.9], W + 1, 2.4, 0.55 + 0.35 * f.r(), 0);
  });
}
// a gun slit in the frame's wall plane: a splayed steel mouth under a concrete brow, a red line burning deep inside
function embrasure(f, x, y, w = 1.6) {
  f.block('concrete', [x, y + 0.3, 0.1], [w + 0.9, 0.26, 0.62], [0.08, 0, 0], { bevel: 0.05, wear: 0.015 });
  f.block('concrete', [x, y - 0.3, 0.06], [w + 0.7, 0.2, 0.44], [0, 0, 0], { bevel: 0.05, wear: 0.015 });
  for (const k of [-1, 1]) f.block('concrete', [x + k * (w / 2 + 0.24), y, 0.06], [0.3, 0.5, 0.46], [0, 0, 0], { bevel: 0.05, wear: 0.012 });
  f.block('void', [x, y, 0.03], [w + 0.1, 0.42, 0.08], [0, 0, 0], { bevel: 0.005 });
  for (const k of [-1, 1]) f.block('steel', [x, y + k * 0.13, 0.13], [w + 0.06, 0.05, 0.22], [-k * 0.5, 0, 0], { bevel: 0.012 });
  f.block('glow:red', [x, y, 0.075], [w * 0.92, 0.028, 0.02], [0, 0, 0], { bevel: 0.004 });
  for (const k of [-1, 1]) f.fine(() => f.tube('steel', [[x + k * (w / 2 - 0.05), y + 0.13, 0.25], [x + k * (w / 2 - 0.05), y + 0.13, 0.27]], 0.025, 7));
  f.mantle([x, y + 0.43, 0.14], w + 0.85, 0.5, 0.16, [0, 0, 0], { nu: 12, nv: 5, sharp: 4, over: 0.03 });
  f.mark('slit', [x, y, 0.1]);
}
// a round cast tower with a firing gallery and a searchlight turned on aim, a point in the frame's metres
function flak(f, x, z, y, h, aim) {
  const { r, jit } = f;
  f.within([x, y, z], [0, 0, 0], () => {
    const pts = [[-0.5, 2.85], [0.55, 2.8], [0.75, 2.56]];
    for (let v = 0.75; v < h - 0.2; v += 1.25) {
      const q = (a) => 2.5 - 0.055 * a;
      pts.push([v + 0.03, q(v)], [Math.min(h, v + 1.2), q(v + 1.2)], [Math.min(h, v + 1.21), q(v + 1.2) - 0.035], [Math.min(h, v + 1.24), q(v + 1.2) - 0.035]);
    }
    const top = [[h, 2], [h + 0.3, 2.42], [h + 0.38, 2.5], [h + 0.62, 2.5]];
    f.tube('concrete', [...pts, ...top].map(([v]) => [0, v, 0]), [...pts, ...top].map(([, q]) => q), 36);
    f.tube('concrete', [[0, h + 1.02, 0], [0, h + 1.06, 0], [0, h + 1.62, 0], [0, h + 1.7, 0]], [2.36, 2.5, 2.5, 2.4], 36);
    f.tube('void', [[0, h + 0.55, 0], [0, h + 1.1, 0]], 2.22, 30);
    f.tube('glow:red', ring(2.25, 36).map(([a, b]) => [a, h + 0.82, b]), 0.022, 5, { cap: false });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.13;
      f.within([2.4 * Math.sin(a), h + 0.83, 2.4 * Math.cos(a)], [0, a, 0], () => {
        f.block('concrete', [0, 0, -0.05], [0.3, 0.5, 0.3], [0, 0, 0], { bevel: 0.03, wear: 0.01 });
        for (const k of [-1, 1]) f.block('steel', [0.62, k * 0.17, -0.06], [0.95, 0.045, 0.16], [0, 0.26, 0], { bevel: 0.01 });
      });
      if (i % 3 === 0) f.mark('slit', [2.5 * Math.sin(a), h + 0.82, 2.5 * Math.cos(a)]);
    }
    // the cap, its snow and rail
    f.tube('slab', [[0, h + 1.68, 0], [0, h + 1.72, 0], [0, h + 1.9, 0], [0, h + 2.06, 0], [0, h + 2.1, 0]], [2.5, 2.64, 2.62, 1.3, 0.02], 36);
    f.mantle([0, h + 1.98, 0], 5, 5, 0.42, [0, 0, 0], { over: 0.12, sharp: 2, nu: 26, nv: 26, bare: (a, b) => (Math.hypot(a, b) < 0.75 ? 0 : 1) });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      if (r() < 0.8) f.icicles([2.6 * Math.sin(a), h + 1.72, 2.6 * Math.cos(a)], [2.6 * Math.sin(a + 0.3), h + 1.72, 2.6 * Math.cos(a + 0.3)], 3, 0.6);
    }
    // rungs up the back
    for (const k of [-0.22, 0.22]) f.tube('steel', [[k, 0.2, -2.78], [k, h * 0.5, -2.52], [k, h + 0.1, -2.5]], 0.022, 6);
    for (let v = 0.5; v < h; v += 0.36) f.tube('steel', [[-0.22, v, -2.78 + 0.05 * Math.min(5, v)], [0.22, v, -2.78 + 0.05 * Math.min(5, v)]], 0.016, 5);
    // the searchlight: a drum in a yoke
    const eye = [0, h + 2.95, 0];
    const d = [aim[0] - x, aim[1] - y - eye[1], aim[2] - z];
    const yaw = Math.atan2(-d[0], -d[2]);
    f.tube('steel', [[0, h + 2, 0], [0, h + 2.18, 0], [0, h + 2.24, 0], [0, h + 2.4, 0]], [0.5, 0.48, 0.26, 0.24], 18);
    f.within(eye, [0, yaw, 0], () => {
      for (const k of [-1, 1]) f.sweep('steel', [[0, -0.6, 0], [k * 0.5, -0.56, 0], [k * 0.62, -0.3, 0], [k * 0.62, 0.06, 0]], 0.12, 0.05, [0, 0, 1]);
      f.within([0, 0, 0], [Math.atan2(d[1], Math.hypot(d[0], d[2])), 0, 0], () => {
        f.tube('steel', [[0, 0, 0.5], [0, 0, 0.46], [0, 0, 0.3], [0, 0, -0.36], [0, 0, -0.4], [0, 0, -0.48], [0, 0, -0.5]], [0.1, 0.34, 0.46, 0.5, 0.55, 0.55, 0.5], 28);
        f.tube('glow:tube', [[0, 0, -0.485], [0, 0, -0.515]], 0.47, 28);
        for (let i = 0; i < 5; i++) f.tube('steel', [[-0.3 + i * 0.15, -Math.sqrt(0.25 - (-0.3 + i * 0.15) ** 2), -0.53], [-0.3 + i * 0.15, Math.sqrt(0.25 - (-0.3 + i * 0.15) ** 2), -0.53]], 0.012, 5);
        for (let i = 0; i < 6; i++) f.tube('steel', [[0, 0.42 - i * 0.02, 0.24 - i * 0.09], [0, 0.56, 0.24 - i * 0.09]], 0.02, 5);
        f.mantle([0, 0.44, -0.05], 0.7, 0.8, 0.12, [0, 0, 0], { nu: 8, nv: 8, sharp: 2.6, over: 0.02 });
        f.mark('beam', [0, 0, -0.56], { colour: 'tube', strength: 1.5, aim: [0, 0, -1], long: 26, wide: 4.6, sweep: 0.42 });
      });
    });
    f.mark('slit', [jit(0.1), h * 0.6, 2.2]);
  });
}
// steel beams crossed to stop a tank
function hedgehog(f, x, y, z, t) {
  f.within([x, y + 0.48, z], [0, t, f.jit(0.08)], () => {
    for (const [a, b, c] of [[0.816, 0.577, 0], [-0.408, 0.577, 0.707], [-0.408, 0.577, -0.707]]) {
      const [p, q] = [[a, b, c].map((v) => v * -1), [a, b, c]];
      const side = Math.hypot(a, c);
      const n = [-c / side, 0, a / side];
      for (const k of [-1, 1]) f.plank('rust', p.map((v, i) => v + n[i] * 0.08 * k), q.map((v, i) => v + n[i] * 0.08 * k), 0.17, 0.022, { n, bevel: 0.005 });
      f.plank('rust', p, q, 0.15, 0.02, { n: [-a * b / side, side, -c * b / side], bevel: 0.004 });
    }
    f.block('steel', [0, 0, 0], [0.36, 0.36, 0.36], [0.4, 0.5, 0.2], { bevel: 0.03 });
    f.mantle([0, 0.3, 0], 0.62, 0.62, 0.16, [0, 0, 0], { nu: 6, nv: 6, sharp: 2.2, over: 0.02 });
  });
  drift(f, [x, y - 0.04, z], 2.2, 2, 0.3, t);
}
// sandbags laid in a horseshoe, open to the back
function nest(f, x, y, z, turn, { rad = 1.55, rows = 5 } = {}) {
  const { r, jit } = f;
  f.within([x, y, z], [0, turn, 0], () => {
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < 13; i++) {
        const a = -1.75 + ((i + 0.5 * (j % 2)) / 12.5) * 3.5;
        if (j === rows - 1 && Math.abs(a) < 0.35) continue;
        f.stone('stone', [(rad - j * 0.025) * Math.sin(a) + jit(0.02), 0.08 + j * 0.165, (rad - j * 0.025) * Math.cos(a) + jit(0.02)], [0.52 + 0.05 * r(), 0.2, 0.34], [jit(0.08), a, jit(0.06)], { n: 4, round: 0.72, rough: 0.05, tone: [1.15 + jit(0.12), 1.0, 0.74] });
      }
    for (let i = 0; i < 9; i++) {
      const a = -1.6 + (i / 8) * 3.2;
      f.mantle([rad * Math.sin(a), 0.1 + rows * 0.165, rad * Math.cos(a)], 0.62, 0.34, 0.1, [0, a, 0], { nu: 7, nv: 5, sharp: 2.6, over: 0.02 });
    }
    // a machine gun on its legs, looking out over them
    const gy = rows * 0.165 + 0.06;
    f.tube('iron', [[0, gy, 0.55], [0, gy + 0.04, 1.2], [0, gy + 0.1, 2.05]], [0.05, 0.042, 0.018], 9);
    f.block('iron', [0, gy, 0.5], [0.12, 0.18, 0.62], [-0.06, 0, 0], { bevel: 0.02 });
    f.block('iron', [0.17, gy - 0.04, 0.62], [0.2, 0.2, 0.26], [0, 0, 0], { bevel: 0.015 });
    for (const [a, b] of [[-0.5, 0.95], [0.5, 0.95], [0, -0.25]]) f.tube('iron', [[0, gy - 0.05, 0.6], [a, 0, b]], 0.022, 6);
  });
  drift(f, [x + Math.sin(turn) * 1.9, y - 0.05, z + Math.cos(turn) * 1.9], 3.6, 1.5, 0.45, turn);
}
// coils of razor wire between leaning pickets, from a to b
function razor(f, a, b) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const [ux, uz] = [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
  const n = Math.round(l * 26);
  const posts = Math.max(1, Math.round((l - 0.3) / 1.9));
  // each end of the coil is tied to its picket
  const tie = (p, k) => [p[0] - uz * k * 0.25, p[1] + 0.4, p[2] + ux * k * 0.25];
  f.tube('steel', [tie(a, 1), ...Array.from({ length: n + 1 }, (_, i) => {
    const [t, s] = [(i / n) * l, (i / 9) * TAU];
    const q = 0.3 + 0.03 * Math.sin(i * 0.7);
    return [a[0] + ux * t - uz * q * Math.cos(s), mix(a[1], b[1], t / l) + 0.3 + q * Math.sin(s), a[2] + uz * t + ux * q * Math.cos(s)];
  }), tie(b, 1)], 0.011, 4, { cap: false });
  for (let i = 0; i <= posts; i++) {
    const t = (i / posts) * l;
    const p = [a[0] + ux * t, mix(a[1], b[1], t / l), a[2] + uz * t];
    for (const k of [-1, 1]) f.tube('rust', [[p[0], p[1] - 0.1, p[2]], [p[0] - uz * k * 0.36, p[1] + 0.62, p[2] + ux * k * 0.36]], 0.02, 5);
  }
}

// the Redline lab: a cast fortress of leaning walls and gun slits, its blast shutter jammed 1.4 m up, dark inside but for a red line round the walls
export function lab(f, g = () => 0) {
  const { r, jit } = f;
  const face = (p, ry, W, H) => f.within(p, [0, ry, 0], () => castWall(f, W, H, 0.45, { pw: 1.8, ph: 1.2 }));
  for (const k of [-1, 1]) {
    face([4.86 * k, 0, 6.24], 0, 4.75, 3.6);
    f.block('inside', [6.74 * k, 1.7, 0], [0.02, 3.4, 11.5], [0, 0, 0], { bevel: 0.004 });
    f.block('inside', [4.75 * k, 1.7, 5.74], [4.5, 3.4, 0.02], [0, 0, 0], { bevel: 0.004 });
    f.block('glow:red', [6.72 * k, 1, 0], [0.02, 0.1, 11.4]);
    f.block('glow:red', [4.75 * k, 1, 5.72], [4.4, 0.1, 0.02]);
    // the outer walls: metres thick, leaning back
    rampart(f, [9.4 * k, 0, -0.5], (k * Math.PI) / 2, 15.4, 6.2, { deep: 2.5, slits: [[-4.6, 4.3, 1.7], [0, 4.3, 1.7], [4.6, 4.3, 1.7]] });
    rampart(f, [6.2 * k, 0, 9.1], 0, 6.2, 6.2, { deep: 2.9, slits: [[-0.9 * k, 4.2, 1.9]] });
    // the portal: stepped jambs of cast concrete edged in steel
    f.block('concrete', [3.02 * k, 1.85, 7.9], [0.9, 3.8, 3.1], [0, 0, 0], { bevel: 0.1, wear: 0.02 });
    f.block('concrete', [3.5 * k, 2.1, 8.9], [0.9, 4.6, 1.6], [0, 0, 0], { bevel: 0.12, taper: 0.06, wear: 0.02 });
    f.block('steel', [2.6 * k, 1.75, 9.4], [0.12, 3.5, 0.24], [0, 0, 0], { bevel: 0.02 });
    f.block('steel', [2.58 * k, 1.75, 6.42], [0.3, 3.5, 0.5], [0, 0, 0], { bevel: 0.03 });
    for (let i = 0; i < 7; i++) f.fine(() => f.tube('steel', [[2.6 * k, 0.3 + i * 0.5, 9.52], [2.6 * k, 0.3 + i * 0.5, 9.545]], 0.032, 7));
    for (let i = 0; i < 6; i++) f.plank('paint', [3.25 * k + 0.0, 0.42 + i * 0.52, 9.715], [3.75 * k, 0.72 + i * 0.52, 9.7 - 0.02], 0.2, 0.012, { n: [0, 0, 1], bevel: 0.003, tone: [0.85, 0.52, 0.06] });
    // buttresses at the back corners, ducts and cable down the sides
    f.block('concrete', [8.6 * k, 3.1, -8], [2.5, 6.9, 2.5], [0, 0, 0], { bevel: 0.14, taper: 0.26, wear: 0.03 });
    pipe(f, [[9.6 * k, 0, 5.4], [9.45 * k, 1.5, 5.4], [8.9 * k, 5.6, 5.4], [8.4 * k, 6.7, 5.4], [7.2 * k, 6.75, 5.4]], 0.13, k > 0 ? 'rust' : 'steel');
    pipe(f, [[9.6 * k, 0, 4.9], [9.45 * k, 1.5, 4.9], [8.9 * k, 5.6, 4.9], [8.4 * k, 6.62, 4.9], [7.2 * k, 6.66, 4.9]], 0.08, 'steel');
    flak(f, 10.5 * k, 9.2, g(10.5 * k, 9.2), k > 0 ? 8.4 : 7.2, [1.5 * k, 0, 17]);
  }
  rampart(f, [0, 0, -8.7], Math.PI, 16.6, 6.2, { deep: 2.7, slits: [[-4.4, 4.3, 1.7], [4.4, 4.3, 1.7]] });
  // over the door: the lintel, its brow, the name and a red bar
  f.block('concrete', [0, 5.0, 7.6], [6.9, 2.9, 3], [0, 0, 0], { bevel: 0.14, wear: 0.025 });
  f.block('concrete', [0, 6.2, 8.1], [7.6, 0.6, 2.8], [0, 0, 0], { bevel: 0.12, wear: 0.03 });
  f.mantle([0, 6.52, 8.4], 7.5, 2.1, 0.55, [0, 0, 0], { over: 0.18, sharp: 5, nu: 22, nv: 9 });
  f.icicles([-3.6, 5.92, 9.46], [3.6, 5.92, 9.46], 20, 1);
  f.block('steel', [0, 3.62, 9.12], [5.6, 0.26, 0.2], [0, 0, 0], { bevel: 0.03 });
  f.block('steel', [0, 4.02, 9.16], [3.1, 0.2, 0.16], [0, 0, 0], { bevel: 0.03 });
  f.block('glow:red', [0, 4.0, 9.25], [2.8, 0.08, 0.04]);
  f.mark('lab', [0, 4.9, 9.115], { w: 5.2 });
  // the deck, and the casemate standing back on it
  f.block('slab', [0, 6.3, -0.4], [16.6, 0.5, 15.6], [0, 0, 0], { bevel: 0.07, wear: 0.03 });
  f.mantle([0, 6.52, -0.4], 16.4, 15.4, 0.5, [0, 0, 0], { over: 0.05, sharp: 12, nu: 44, nv: 42 });
  const deck = 6.4;
  rampart(f, [0, deck, 5.1], 0, 11.8, 3, { deep: 1.5, lean: 0.14, ph: 1.5, slits: [[-3.7, 1.65, 2.1], [0, 1.65, 2.1], [3.7, 1.65, 2.1]], cap: false });
  rampart(f, [0, deck, -5.3], Math.PI, 11.8, 3, { deep: 1.5, lean: 0.14, slits: [[0, 1.65, 2.1]], cap: false });
  for (const k of [-1, 1]) rampart(f, [5.9 * k, deck, -0.1], (k * Math.PI) / 2, 10.4, 3, { deep: 1.5, lean: 0.14, slits: [[-2.4, 1.65, 1.9], [2.4, 1.65, 1.9]], cap: false });
  f.block('slab', [0, deck + 3.2, -0.1], [12.3, 0.55, 10.9], [0, 0, 0], { bevel: 0.12, wear: 0.035 });
  f.mantle([0, deck + 3.46, -0.1], 12.2, 10.8, 0.6, [0, 0, 0], { over: 0.2, sharp: 10, nu: 34, nv: 30, bare: (x, z) => (Math.hypot(x + 2.4, z - 2) < 1.75 || Math.hypot(x - 3.6, z + 2.2) < 0.9 ? 0 : 1) });
  f.icicles([-6.1, deck + 2.94, 5.3], [6.1, deck + 2.94, 5.3], 30, 1);
  for (const k of [-1, 1]) f.icicles([k * 6.1, deck + 2.94, -5.4], [k * 6.1, deck + 2.94, 5.2], 22, 0.8);
  const roof = deck + 3.46;
  // an armoured cupola with two guns
  f.within([-2.4, roof, 2], [0, 0.18, 0], () => {
    f.tube('concrete', [[0, -0.1, 0], [0, 0.22, 0], [0, 0.3, 0]], [1.95, 1.9, 1.78], 30);
    f.tube('steel', [[0, 0.25, 0], [0, 0.72, 0], [0, 0.98, 0], [0, 1.22, 0], [0, 1.36, 0], [0, 1.4, 0]], [1.62, 1.55, 1.32, 0.86, 0.36, 0.02], 30);
    for (let i = 0; i < 16; i++) f.fine(() => f.stone('steel', [1.6 * Math.sin((i / 16) * TAU), 0.5, 1.6 * Math.cos((i / 16) * TAU)], [0.08, 0.08, 0.08], [0, 0, 0], { round: 1, rough: 0, n: 2 }));
    f.block('steel', [0, 0.72, 1.4], [1.5, 0.56, 0.42], [-0.16, 0, 0], { bevel: 0.07 });
    for (const k of [-0.42, 0.42]) {
      f.tube('iron', [[k, 0.74, 1.3], [k, 0.86, 2.2], [k, 0.9, 2.5], [k, 1.16, 4.3], [k, 1.165, 4.34], [k, 1.21, 4.66]], [0.17, 0.16, 0.11, 0.085, 0.13, 0.13], 14);
      f.tube('void', [[k, 1.205, 4.63], [k, 1.215, 4.68]], 0.075, 10);
      f.mantle([k, 1.12, 3.2], 0.14, 1.9, 0.07, [-0.14, 0, 0], { nu: 4, nv: 10, sharp: 3, over: 0.005 });
    }
    f.mantle([0, 1.22, -0.1], 1.9, 1.9, 0.24, [0, 0, 0], { nu: 12, nv: 12, sharp: 2, over: 0.05 });
  });
  // the mast: three braced legs, aerials and a red beacon
  f.within([3.6, roof, -2.2], [0, 0.3, 0], () => {
    const leg = (i, v) => [(0.62 - 0.055 * v) * Math.sin((i / 3) * TAU), v, (0.62 - 0.055 * v) * Math.cos((i / 3) * TAU)];
    f.block('concrete', [0, 0.05, 0], [1.7, 0.4, 1.7], [0, 0, 0], { bevel: 0.06, wear: 0.02 });
    for (let i = 0; i < 3; i++) f.tube('steel', [leg(i, 0), leg(i, 4), leg(i, 8)], 0.045, 7);
    for (let v = 0.3; v < 7.8; v += 0.75) for (let i = 0; i < 3; i++) {
      f.tube('steel', [leg(i, v), leg((i + 1) % 3, v)], 0.018, 5);
      f.tube('steel', [leg(i, v), leg((i + 1) % 3, Math.min(7.9, v + 0.75))], 0.014, 5);
    }
    f.tube('steel', [[0, 7.8, 0], [0, 10.6, 0]], [0.045, 0.012], 6);
    f.block('steel', [0, 7.95, 0], [0.5, 0.06, 0.5], [0, 0, 0], { bevel: 0.01 });
    for (const [v, l] of [[8.5, 0.9], [8.9, 0.75], [9.3, 0.6], [9.7, 0.45]]) f.tube('steel', [[-l, v, 0], [l, v, 0]], 0.012, 5);
    f.stone('glow:red', [0.2, 8.12, 0.2], [0.24, 0.26, 0.24], [0, 0, 0], { round: 1, rough: 0, n: 4 });
    f.mark('lamp', [0.2, 8.12, 0.2], { colour: 'red', power: 12, reach: 14, halo: 2.4 });
    // a dish
    f.within([-0.1, 4.6, 0.7], [-0.5, 0.4, 0], () => {
      for (const flip of [false, true]) f.sheet('steel', (u, v) => [v * 0.95 * Math.cos(u * TAU), v * 0.95 * Math.sin(u * TAU), 0.34 * v * v - (flip ? 0.012 : 0)], 28, 7, { w: 4, d: 1, flip });
      for (let i = 0; i < 3; i++) f.tube('steel', [[0.8 * Math.cos(i * 2.1), 0.8 * Math.sin(i * 2.1), 0.25], [0, 0, 0.86]], 0.012, 5);
      f.stone('steel', [0, 0, 0.88], [0.14, 0.14, 0.2], [0, 0, 0], { round: 1, rough: 0, n: 3 });
      f.tube('steel', [[0, 0, 0], [0, -0.1, -0.5]], 0.06, 8);
    });
  });
  for (const [x, z] of [[-5.6, -4.8], [5.7, 4.6], [5.8, -5]]) wire(f, [3.6, roof + 7.2, -2.2], [x, roof, z], 0.12, 0.008);
  // vents and a hatch
  f.tube('rust', [[-4, roof - 0.1, -3], [-4, roof + 1.1, -3], [-4, roof + 1.15, -3], [-4, roof + 1.3, -3], [-4, roof + 1.5, -3]], [0.26, 0.26, 0.42, 0.42, 0.03], 16);
  f.tube('steel', [[-2.6, roof - 0.1, -3.4], [-2.6, roof + 0.8, -3.4], [-2.6, roof + 1.05, -3.3], [-2.6, roof + 1.1, -3.05], [-2.6, roof + 0.95, -2.9]], 0.16, 12);
  dab(f, [-4, roof + 1.42, -3], 0.8, 0.8, 0.16);
  // the blast door jammed on its way down, a girder wedged under it
  f.within([0, 1.42, 6.42], [0, 0, -0.035], () => labDoor(f, 5, 2.1));
  f.plank('rust', [2.02, -0.1, 7], [1.86, 1.5, 6.5], 0.16, 0.14, { n: [1, 0, 0] });
  f.block('inside', [0, 1.7, -5.74], [13.5, 3.4, 0.02], [0, 0, 0], { bevel: 0.004 });
  f.block('inside', [0, 3.39, 0], [13.5, 0.02, 11.5], [0, 0, 0], { bevel: 0.004 });
  // the floor, open over the mine's shaft in the back corner
  const pit = shaftOf('lab');
  const [px, pz, ph] = [pit.x, pit.z, pit.w / 2 + 0.02];
  for (const [x0, x1, z0, z1] of [[-6.75, px - ph, -5.75, 5.75], [px + ph, 6.75, -5.75, 5.75], [px - ph, px + ph, -5.75, pz - ph], [px - ph, px + ph, pz + ph, 5.75]]) f.block('inside', [(x0 + x1) / 2, 0.012, (z0 + z1) / 2], [x1 - x0, 0.024, z1 - z0], [0, 0, 0], { bevel: 0.004 });
  pithead(inDark(f, { rust: [0.95, 0.64, 0.46], concrete: 0.7, copper: [1.6, 0.9, 0.55] }), pit, { red: true });
  f.block('glow:red', [0, 1, -5.72], [13.4, 0.1, 0.02]);
  labInside(f);
  f.block('glow:tube', [0, 3.31, -1.5], [1.1, 0.04, 0.06]);
  // the curtain wall with razor wire on it, open at the gate and where the road comes in
  const wall = (x, z, ry, W) => {
    const y = Math.min(...[-0.5, 0, 0.5].map((t) => g(x + t * W * Math.cos(ry), z - t * W * Math.sin(ry)))) - 0.05;
    rampart(f, [x, y, z], ry, W, 3.2, { deep: 1.25, lean: 0.12, pw: 2.2, ph: 1.6, snow: 0.35, slits: W > 5 ? [[-W * 0.25, 1.75, 1.2], [W * 0.25, 1.75, 1.2]] : [[0, 1.75, 1.2]] });
    const [c, s] = [Math.cos(ry), Math.sin(ry)];
    const top = (t) => [x + t * c - 0.8 * s, y + 3.42, z - t * s - 0.8 * c];
    razor(f, top(-W / 2 + 0.1), top(W / 2 - 0.1));
  };
  wall(8.9, 15, 0, 9);
  wall(-6.1, 15, 0, 3.6);
  wall(-16.6, 2, -Math.PI / 2, 8);
  wall(16.2, 6.5, Math.PI / 2, 9);
  // the gate: two posts banded in worn yellow, red lamps on them, its bar bent up
  for (const k of [-1, 1]) {
    const y = g(4 * k, 14.6);
    f.within([3.95 * k, y, 14.5], [0, 0, 0], () => {
      f.block('concrete', [0, 1.9, 0], [1.15, 4.3, 1.15], [0, 0, 0], { bevel: 0.1, taper: 0.1, wear: 0.03 });
      for (let i = 0; i < 4; i++) f.plank('paint', [-0.5, 0.55 + i * 0.46, 0.585 - 0.012 * i], [0.5, 0.95 + i * 0.46, 0.575 - 0.012 * i], 0.2, 0.012, { n: [0, 0, 1], bevel: 0.003, tone: [0.85, 0.52, 0.06] });
      f.block('steel', [0, 4.1, 0], [0.7, 0.1, 0.7], [0, 0, 0], { bevel: 0.02 });
      f.stone('glow:red', [0, 4.32, 0], [0.26, 0.34, 0.26], [0, 0, 0], { round: 1, rough: 0, n: 4 });
      for (let i = 0; i < 4; i++) f.tube('steel', Array.from({ length: 7 }, (_, j) => [0.2 * Math.sin((j / 6) * Math.PI) * Math.cos(i * 0.785), 4.32 - 0.24 * Math.cos((j / 6) * Math.PI), 0.2 * Math.sin((j / 6) * Math.PI) * Math.sin(i * 0.785)]), 0.011, 5, { cap: false });
      f.mantle([0, 4.06, 0], 1, 1, 0.16, [0, 0, 0], { nu: 8, nv: 8, sharp: 4, over: 0.05, bare: (a, b) => (Math.hypot(a, b) < 0.3 ? 0 : 1) });
      f.mark('lamp', [0, 4.32, 0.3], { colour: 'red', power: 11, reach: 13, halo: 1.5 });
      drift(f, [0, -0.05, 0.4], 2.4, 1.8, 0.4, 0);
    });
  }
  const by = g(-3.3, 15.2);
  f.block('steel', [-3.05, by + 0.55, 15.2], [0.34, 1.2, 0.34], [0, 0, 0], { bevel: 0.03 });
  f.tube('paint', [[-3.7, by + 0.9, 15.2], [-3.05, by + 1.05, 15.2], [-1.4, by + 2.3, 15.2], [-0.5, by + 3.35, 15.25], [0.1, by + 4.5, 15.35]], 0.055, 8, { tone: [1.1, 0.2, 0.12] });
  f.block('iron', [-3.75, by + 0.88, 15.2], [0.4, 0.3, 0.26], [0, 0, 0.3], { bevel: 0.03 });
  // dragon's teeth, beams and sandbags in the way
  for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) {
    const [x, z] = [5.8 + i * 1.65 + j * 0.8, 17 + j * 1.35];
    const y = g(x, z);
    f.block('concrete', [x, y + 0.42, z], [1.05, 1.25, 1.05], [jit(0.05), jit(0.15), jit(0.05)], { bevel: 0.07, taper: 0.62, wear: 0.03 });
    dab(f, [x, y + 1.04, z], 0.4, 0.4, 0.12);
    if (!j) drift(f, [x, y - 0.05, z + 0.5], 2, 1.5, 0.3, jit(1));
  }
  for (const [x, z, t] of [[-7.4, 16.8, 0.4], [-4.6, 17, 1.3], [-17.2, 8.4, 2.2], [-16.4, 10.4, 0.2], [3.6, 16.6, 0.9], [7.6, 12.2, 2.6]]) hedgehog(f, x, g(x, z), z, t);
  nest(f, 4.9, g(4.9, 11.4), 11.4, 0.1);
  nest(f, -5.4, g(-5.4, 11.8), 11.8, -0.5);
  mast(f, 6.9, 12.7, 0.2, 'normal', { h: 5, colour: 'tube', y: g(6.9, 12.7) });
  pylon(f, -13.6, -5, 0.3, 'crooked', { can: true, y: g(-13.6, -5) });
  f.mark('light', [0, 0.7, 7], { colour: 'red', power: 6, reach: 8 });
  f.mark('light', [0, 3.2, 8.6], { colour: 'red', power: 9, reach: 10 });
}

// Highfrost camp: a sound cabin, one deep in snow, one sagging and one fallen in, round a fire ring; power poles, board fences and a hanging sign
export function camp(f) {
  const { r, jit } = f;
  cabin(f, -12, -8, 0.2, 'normal', { lit: true });
  cabin(f, 12, -10, -0.3, 'destroyed');
  cabin(f, -15, 9, 1.2, 'crooked', { lit: false });
  cabin(f, 13, 11, -1.4, 'snowed', { lit: true });
  const poles = [[20, 16, 0.5, 'normal'], [8, 22, 0.2, 'crooked'], [-6, 24, -0.1, 'normal'], [-19, 20, -0.4, 'snowed']].map(([x, z, t, s], i) => pylon(f, x, z, t, s, { h: 7.4, can: i === 0 }));
  for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) wire(f, poles[i][k], poles[i + 1][k], 0.4 + 0.09 * k, 0.011);
  wire(f, poles[3][1], [-15, 3.9, 9], 0.35, 0.009);
  // the fence all round, down in places, its gate thrown off
  for (const [x0, z0, x1, z1, state] of PALING) fence(f, [[x0, z0], [x1, z1]], 'board', state);
  for (const [x, z, t] of [[PALING[0][0], PALING[0][1], 0.12], [PALING.at(-1)[2], PALING.at(-1)[3], -0.1]]) {
    f.tube('bark', [[x, -0.4, z], [x + t, 1.2, z], [x + 2 * t, 2.5, z + t]], [0.17, 0.15, 0.13], 11, { rough: 0.16, tone: 0.85 });
    drift(f, [x, -0.04, z], 1.6, 1.4, 0.35, x);
  }
  f.within([PALING[0][0] + 0.4, 0.14, PALING[0][1] + 2.2], [-1.45, 0.5, 0.04], () => {
    for (let i = 0; i < 9; i++) if (i !== 5) f.plank('wood', [-1.2 + i * 0.3, -0.6, 0], [-1.2 + i * 0.3, 0.7 + jit(0.05), 0], 0.2, 0.03, { n: [0, 0, 1], snapB: r() < 0.3 ? 0.4 : 0.05, tone: 0.75 });
    for (const y of [-0.35, 0.45]) f.plank('wood', [-1.35, y, -0.04], [1.35, y, -0.04], 0.12, 0.05, { n: [0, 0, 1], tone: 0.8 });
    f.plank('wood', [-1.3, -0.4, -0.045], [1.3, 0.5, -0.045], 0.12, 0.04, { n: [0, 0, 1], tone: 0.8 });
  });
  ruinedSign(f, 0, 16, 0);
  // canvas in rags, and canoes nobody will carry down to the lake again
  canopy(f, -5.2, -3.2, 0.3);
  canopy(f, -3.2, -14, 0.12, { w: 3.9, d: 3.2, hs: [2.2, 2.1, 0.35, 1.7], sag: 0.22, tear: 0.7, tone: [0.3, 0.36, 0.3] });
  trestles(f, 3.6, -14.2, 0.5);
  canoe(f, [6.8, 0.26, 5.8], [0.02, 0.95, Math.PI + 0.12], { tone: [0.2, 0.31, 0.25] });
  canoe(f, [20.4, 0.38, -19.2], [0.05, -0.78, 1.12], { tone: [0.5, 0.36, 0.14], hole: 0.3 });
  // bare trees
  for (const [x, z] of TREES) {
    const h = 6.5 + 3 * r();
    const pts = Array.from({ length: 9 }, (_, i) => [x + 0.25 * Math.sin(i * 0.9 + x) * (i / 8), (i / 8) * h - 0.2, z + 0.25 * Math.cos(i * 1.1 + z) * (i / 8)]);
    f.tube('bark', pts, (t) => 0.23 * (1 - t) ** 0.8 + 0.02 + 0.12 * Math.max(0, 0.12 - t), 9, { rough: 0.2 });
    for (let i = 0; i < 11; i++) {
      const t = 0.3 + 0.62 * r();
      const k = Math.floor(t * 8);
      const p = pts[k];
      const a = r() * TAU;
      const l = (1.1 + 1.7 * r()) * (1.15 - t);
      const m = [p[0] + Math.cos(a) * l * 0.5, p[1] + l * 0.32, p[2] + Math.sin(a) * l * 0.5];
      const e = [p[0] + Math.cos(a + 0.2) * l, p[1] + l * (0.5 + 0.5 * r()), p[2] + Math.sin(a + 0.2) * l];
      f.tube('bark', [p, m, e], [0.055 * (1.2 - t) + 0.012, 0.035 * (1.2 - t) + 0.008, 0.004], 5, { cap: false });
      for (let j = 0; j < 2; j++) f.tube('bark', [m, [m[0] + jit(0.6), m[1] + 0.2 + 0.4 * r(), m[2] + jit(0.6)]], [0.014, 0.003], 4, { cap: false });
      f.mantle([(p[0] + m[0]) / 2, (p[1] + m[1]) / 2 + 0.04, (p[2] + m[2]) / 2], l * 0.5, 0.07, 0.06, [0, -a, 0.55], { nu: 5, nv: 4, over: 0.01 });
    }
    drift(f, [x, -0.04, z], 1.8, 1.6, 0.4, r() * 3);
  }
  campfire(f, 0.2, 1.6);
  for (const [x, z, t] of [[2.6, 2.4, 0.3], [-1.9, 0.4, 1.9]]) {
    f.tube('log', [[x - Math.cos(t) * 0.95, 0.24, z + Math.sin(t) * 0.95], [x, 0.24, z], [x + Math.cos(t) * 0.95, 0.24, z - Math.sin(t) * 0.95]], 0.23, 11, { rough: 0.1 });
    f.mantle([x, 0.42, z], 1.7, 0.36, 0.14, [0, t, 0], { nu: 9, nv: 5, sharp: 3 });
  }
  mast(f, -4, 13, 2.6, 'normal', { h: 5 });
  mast(f, 6.2, -3.6, -0.9, 'crooked', { h: 5 });
}

// a ring of stones round burning logs
export function campfire(f, x, z, y = 0) {
  const { r, jit } = f;
  f.within([x, y, z], [0, 0, 0], () => {
    for (let i = 0; i < 11; i++) {
      const t = (i / 11) * TAU;
      f.stone('rock', [0.43 * Math.sin(t), 0.05, 0.43 * Math.cos(t)], [0.2 + 0.07 * r(), 0.15 + 0.07 * r(), 0.17], [jit(0.4), t, jit(0.4)], { n: 3, round: 0.55, rough: 0.12 });
    }
    f.mantle([0, 0.01, 0], 0.74, 0.74, 0.05, [0, 0, 0], { sharp: 2, tone: [0.16, 0.14, 0.13] });
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * TAU + jit(0.3);
      f.tube('bark', [[0.3 * Math.cos(t), 0.05, 0.3 * Math.sin(t)], [0.03 * Math.cos(t), 0.25 + 0.06 * r(), 0.03 * Math.sin(t)]], [0.035, 0.028], 7, { rough: 0.2, tone: 0.5 });
    }
    for (let i = 0; i < 8; i++) f.stone('glow:ember', [jit(0.16), 0.06 + 0.05 * r(), jit(0.16)], [0.09, 0.05, 0.075], [0, r() * 3, 0], { n: 2, rough: 0.25 });
    f.mark('fire', [0, 0.1, 0], { size: 0.52 });
    f.mark('light', [0, 0.6, 0], { colour: 'ember', power: 14, reach: 13, fire: true });
  });
}

// a dead tower: storeys round a dark core, holed where the walls have come away, its crown broken off; style 'fins' climbs in setbacks behind tall ribs, 'grid' is banded, 'frame' has lost its skin
export function deadTower(f, x, z, w, d, h, turn, y, { style = 'grid', ribs = 6, taper = 0.1, bite = 0.3, lit = 0.02, spike = 0, lean = 0 } = {}) {
  const { r, jit } = f;
  const FL = 4;
  const n = Math.floor(h / FL);
  const seedA = r() * 9;
  const steps = style === 'fins' ? [[0.34, 0.16], [0.58, 0.18], [0.76, 0.2], [0.9, 0.16]] : [[0.62, 0.1]];
  const girth = (t) => 1 - taper * t - steps.reduce((s, [a, b]) => s + (t > a ? b : 0), 0);
  // how much of a side still stands at height t: 1 whole, less where the crown is bitten off
  const left = (s, t) => (t < 1 - bite ? 1 : Math.max(0, 1 - ((t - (1 - bite)) / bite) ** 0.7 * (0.62 + 0.38 * Math.sin(s * 1.9 + seedA))));
  // whether the wall has come away at u along side s, storey k
  const holed = (s, u, k, t) => f.lump(u * 0.17 + s * 7.3 + seedA, k * 0.24 + 3) > (style === 'frame' ? 0.42 : 0.7 - 0.22 * t);
  f.within([x, y, z], [lean, turn, lean * 0.6], () => {
    for (let k = -2; k < n; k++) {
      const t = Math.max(0, k / n);
      const s = girth(t);
      const [W, D] = [w * s, d * s];
      const y0 = k * FL;
      const gone = t > 1 - bite;
      const [lw, ld] = [gone ? Math.min(1, left(0, t) + 0.1) : 1, gone ? Math.min(1, left(1, t) + 0.1) : 1];
      const cut = Math.abs(girth((k + 1) / n) - s) > 0.05;
      f.block('concrete', [gone ? (jit(0.5) - W * (1 - lw)) / 2 : 0, y0 + FL - 0.2, 0], [W * lw + (cut ? 1.4 : 0.5), cut ? 1 : 0.5, D * ld + (cut ? 1.4 : 0.5)], [gone ? jit(0.03) : 0, 0, gone ? jit(0.05) : 0], { bevel: 0.08, wear: gone ? 0.5 : 0.03, tone: 0.75 });
      if (cut) for (const side of [0, 1, 2, 3]) f.within([0, y0 + FL + 0.3, 0], [0, (side * Math.PI) / 2, 0], () => f.mantle([0, 0, (side % 2 ? W : D) / 2 - 0.4], (side % 2 ? D : W) + 1, 2.2, 0.8, [0, 0, 0], { nu: 12, nv: 5 }));
      f.block('void', [gone ? (-W * (1 - lw)) / 2 : 0, y0 + FL / 2, 0], [W * lw * 0.72, FL, D * ld * 0.72], [0, 0, 0], { bevel: 0.02 });
      if (gone && r() < 0.7) f.mantle([(-W * (1 - lw)) / 2, y0 + FL + 0.05, 0], W * 0.85 * lw, D * 0.85 * ld, 0.6, [0, 0, 0], { nu: 9, nv: 7 });
      for (let side = 0; side < 4; side++) {
        const [L, off] = side % 2 ? [D, W] : [W, D];
        f.within([0, y0, 0], [0, (side * Math.PI) / 2, 0], () => {
          const span = L * left(side, t);
          if (span < 1) return;
          const from = side === 1 || side === 2 ? L / 2 - span : -L / 2;
          const m = Math.max(2, Math.round(ribs * (L / w)));
          const bare = (u) => u < from - 0.1 || u > from + span + 0.1;
          // the edge beam that carries what still stands of a broken storey
          if (gone) f.plank('concrete', [Math.max(-L / 2, from), -0.02, off / 2 - 0.05], [Math.min(L / 2, from + span), -0.02, off / 2 - 0.05], 0.34, 0.5, { n: [0, 0, 1], bevel: 0.05, tone: 0.8 });
          for (let i = 0; i < m; i++) {
            const [a, b] = [-L / 2 + (i * L) / m, -L / 2 + ((i + 1) * L) / m];
            const c = (a + b) / 2;
            if (bare(c) || holed(side, c, k, t)) {
              if (!bare(c) && r() < 0.16 && !gone) f.tube('rust', [[c, FL - 0.1, off / 2], [c + jit(0.6), FL - 1.2 - r(), off / 2 + 0.5 + r()], [c + jit(1), FL - 2 - 2 * r(), off / 2 + 0.7 + r()]], 0.06, 4, { cap: false });
              continue;
            }
            f.within([c, FL * 0.57, off / 2 - 0.1], [0, 0, 0], () => {
              const q = [[(a - b) / 2 + 0.12, -FL * 0.36], [(b - a) / 2 - 0.12, -FL * 0.36], [(b - a) / 2 - 0.12, FL * 0.27], [(a - b) / 2 + 0.12, FL * 0.27]];
              if (r() < 0.62) f.pane(r() < lit / 0.62 ? 'amber' : 'dead', q);
              if (y0 < 80 && r() < 0.5) f.plank('char', [0, -FL * 0.38, 0.04], [0, FL * 0.27, 0.04], 0.1, 0.08, { n: [0, 0, 1] });
            });
            f.plank('concrete', [a + 0.05, FL * 0.14, off / 2 + 0.02], [b - 0.05, FL * 0.14, off / 2 + 0.02], style === 'fins' ? FL * 0.18 : FL * 0.32, 0.22, { n: [0, 0, 1], face: true, bevel: 0.05, tone: 0.7 + 0.4 * r() });
          }
          for (let i = 0; i <= m; i++) {
            const u = -L / 2 + (i * L) / m;
            if (bare(u)) continue;
            const big = i === 0 || i === m || (style === 'fins' && i % 2 === 0);
            if (!big && holed(side, u, k, t)) continue;
            f.plank('concrete', [u, -0.1, off / 2 + (big ? 0.3 : 0.1)], [u, FL + 0.1, off / 2 + (big ? 0.3 : 0.1)], big ? 0.75 : 0.3, big ? 0.95 : 0.35, { n: [0, 0, 1], face: true, bevel: 0.07, tone: 0.95 });
          }
        });
      }
      if (gone) for (let i = 0; i < 5; i++) {
        const c = [jit(W * lw * 0.5) - (W * (1 - lw)) / 2, jit(D * ld * 0.5)];
        f.tube('rust', [[c[0], y0 + FL - 0.7, c[1]], [c[0] + jit(0.8), y0 + FL + 1.5 + 2.5 * r(), c[1] + jit(0.8)]], 0.07, 4);
      }
    }
    if (spike) {
      const top = h * (1 - bite * 0.7);
      f.tube('steel', [[0, top - 3, 0], [0.3, top + spike * 0.4, 0], [0.9, top + spike, 0.3]], [1.3, 0.6, 0.08], 8);
      for (let i = 1; i < 8; i++) f.tube('steel', [[-1.9 + i * 0.2, top + (spike * i) / 9, 0], [1.9 - i * 0.12, top + (spike * i) / 9, 0.2]], 0.08, 5);
      for (const k of [-1, 1]) for (const q of [-1, 1]) f.tube('iron', [[0.4, top + spike * 0.5, 0], [k * 3, top - 1, q * 3]], 0.04, 4, { cap: false });
    }
  });
}

// the Stacks: a long bunker wall lit by slots of white light, wrecks and rubble before it
export function stacks(f, ground) {
  const { r, jit } = f;
  // the bunker wall
  f.within([0, 0, -11.5], [0, 0, 0], () => {
    castWall(f, 26, 5.4, 4.6, { pw: 2.6, ph: 1.8, tone: 0.9, skip: (x, y) => Math.abs(x) < 2 && y < 3.4 });
    for (const y of [1.75, 3.55]) for (const k of [-1, 1]) {
      f.block('steel', [k * 7.6, y, 0.04], [10.4, 0.34, 0.12], [0, 0, 0], { bevel: 0.03 });
      f.block('glow:tube', [k * 7.6, y, 0.1], [10, 0.11, 0.06], [0, 0, 0], { bevel: 0.01 });
      for (let i = 0; i < 5; i++) f.block('steel', [k * 7.6 - 4.2 + i * 2.1, y, 0.12], [0.1, 0.38, 0.1], [0, 0, 0], { bevel: 0.02 });
    }
    f.block('concrete', [0, 5.65, -2.1], [27, 0.55, 5.4], [0, 0, 0], { bevel: 0.1, wear: 0.04 });
    f.mantle([0, 5.9, -2.1], 26.8, 5.2, 0.9, [0, 0, 0], { over: 0.24, sharp: 8, nu: 46, nv: 14 });
    f.icicles([-13, 5.4, 0.62], [13, 5.4, 0.62], 44, 1.5);
    bunkerway(f);
    f.block('concrete', [0, 3.9, 0.2], [5, 0.7, 1.2], [0, 0, 0], { bevel: 0.1 });
    for (const k of [-1, 1]) tubes(f, [2.35 * k, 2, 0.12], [0, 0, Math.PI / 2], 1.8);
    for (const k of [-1, 1]) pipe(f, [[k * 12.4, 0, 0.3], [k * 12.4, 4.4, 0.3], [k * 10, 4.8, 0.3], [k * 3, 4.8, 0.3]], 0.13);
    // a grating walk along the wall on brackets, its rail hung with ice
    for (const k of [-1, 1]) {
      const [a, b] = k > 0 ? [2.8, 12.6] : [-12.6, -2.8];
      for (let z = 0; z < 9; z++) f.plank('steel', [a, 2.55, 0.3 + z * 0.13], [b, 2.55, 0.3 + z * 0.13], 0.02, 0.05, { bevel: 0.003 });
      for (let x = a; x <= b; x += 0.35) f.plank('steel', [x, 2.52, 0.28], [x, 2.52, 1.4], 0.02, 0.04, { bevel: 0.003 });
      for (const y of [3.1, 3.6]) f.tube('steel', [[a, y, 1.4], [b, y, 1.4]], 0.025, 6);
      for (let x = a; x <= b + 0.1; x += (b - a) / 6) (f.tube('steel', [[x, 2.5, 1.4], [x, 3.6, 1.4]], 0.025, 6), f.plank('steel', [x, 1.6, 0.02], [x, 2.5, 1.35], 0.06, 0.06, {}));
      f.icicles([a, 2.5, 1.4], [b, 2.5, 1.4], 30, 1.1);
      f.mantle([(a + b) / 2, 2.58, 0.75], b - a, 0.8, 0.1, [0, 0, 0], { nu: 24, nv: 5, bare: (x) => (Math.sin(x * 1.7) > 0.3 ? 0.2 : 1) });
    }
  });
  // fallen walls to each side
  for (const [x, z, w, d, t] of [[-18.4, -10, 5, 8, 0.4], [18.8, -9.5, 5, 9, -0.35]]) {
    f.within([x, 0, z], [0, t, 0], () => {
      // each stump keeps its bars standing out of its broken top
      for (let i = 0; i < 5; i++) {
        const [q, h] = [[jit(0.4), 1.3 + 0.2 * r(), -d / 2 + 0.9 + i * (d / 5.2)], 2 + 3 * r()];
        f.within(q, [jit(0.12), jit(0.1), jit(0.22)], () => {
          f.block('concrete', [0, 0, 0], [w * 0.5, h, d / 5.6], [0, 0, 0], { bevel: 0.12, wear: 0.16 });
          for (let j = 0; j < 2; j++) {
            const [x, z] = [jit(w * 0.17), jit(d / 16)];
            f.tube('rust', [[x, h / 2 - 0.35, z], [x + jit(0.1), h / 2 + 0.5, z + jit(0.1)], [x + jit(0.7), h / 2 + 0.9 + 0.6 * r(), z + jit(0.4)]], 0.025, 5);
          }
        });
      }
      f.mantle([0, 0.1, 0], w + 1.5, d + 1, 1.5, [0, 0, 0], { sharp: 2.2 });
    });
  }
  for (let i = 0; i < 46; i++) {
    const t = r() * TAU;
    const q = 12 + 18 * Math.sqrt(r());
    const [x, z] = [q * Math.cos(t), q * Math.sin(t) * 0.9];
    if (z > 6 && Math.abs(x) < 5) continue;
    f.block('concrete', [x, 0.12, z], [0.4 + 1.1 * r(), 0.3 + 0.6 * r(), 0.4 + 0.9 * r()], [jit(0.6), r() * 3, jit(0.6)], { bevel: 0.06, wear: 0.09, tone: 0.8 });
  }
  car(f, 12, 7.5, 0.5, 'destroyed');
  car(f, -12, 8.5, 0.8 + Math.PI / 2, 'snowed');
  // a fallen lamp mast and a heap of slabs
  f.within([-8.6, 0, 14.6], [0, 0.2, 0], () => {
    for (let i = 0; i < 4; i++) f.block('slab', [jit(0.4), 0.2 + i * 0.3, jit(0.3)], [3 - i * 0.3, 0.26, 2 - i * 0.2], [jit(0.12), jit(0.5), jit(0.14)], { bevel: 0.05, wear: 0.09 });
    f.mantle([0, 1.25, 0], 2, 1.4, 0.4, [0, 0, 0.05], { sharp: 3 });
  });
  f.block('steel', [11.2, 0.7, -1.5], [1.5, 1.4, 1.5], [0, 0.2, 0], { bevel: 0.08 });
  f.mantle([11.2, 1.4, -1.5], 1.5, 1.5, 0.35, [0, 0.2, 0], { sharp: 5 });
  f.block('glow:red', [11.05, 1, -0.74], [0.5, 0.08, 0.04], [0, 0.2, 0]);
  mast(f, -6, 17, 0.2, 'destroyed', { low: (a, b) => ground(-6 + a, 17 + b) });
  mast(f, 7, 19, 2.8, 'crooked', { colour: 'tube' });
  pylon(f, -20, 14, 0.4, 'destroyed');
  pylon(f, 21, 12, -0.3, 'crooked', { can: true });
  f.mark('light', [-5, 2.6, -8.5], { colour: 'tube', power: 26, reach: 24 });
  f.mark('light', [6, 2.6, -8.5], { colour: 'tube', power: 26, reach: 24 });
}

// an old saloon car: 'normal' stands on its wheels, 'snowed' is buried to the sills under a great cap, 'crooked' has sunk and hangs a door open, 'destroyed' is a burnt shell on its rims
export function car(f, x, z, turn, state = 'normal', { y = 0, kind = 'car', tone = 1 } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const wreck = state === 'destroyed';
  // you see into these two
  const open = wreck || state === 'crooked';
  const sink = { normal: 0, snowed: -0.34, crooked: -0.14, destroyed: -0.2 }[state];
  const [W, LEN] = [1.72, 4.5];
  f.within([x, y + sink, z], [jit(S.lean * 0.25), turn, state === 'crooked' ? 0.1 : jit(0.03)], () => {
    // the body is swept along its length: [z, sill, beltline, half width at the belt]
    const sec = [[-2.25, 0.42, 0.62, 0.72], [-2.2, 0.32, 0.76, 0.8], [-1.95, 0.28, 0.86, 0.85], [-1.0, 0.26, 0.93, 0.86], [0, 0.26, 0.95, 0.86], [1.0, 0.26, 0.96, 0.86], [1.7, 0.28, 0.95, 0.85], [2.12, 0.32, 0.88, 0.82], [2.25, 0.42, 0.72, 0.74]];
    const at = (t) => {
      const k = Math.min(sec.length - 1.001, t * (sec.length - 1));
      const i = Math.floor(k);
      return sec[i].map((v, j) => mix(v, sec[i + 1][j], k - i));
    };
    const arch = (zz) => Math.max(0, 0.36 ** 2 - (Math.abs(Math.abs(zz) - 1.4)) ** 2) ** 0.5;
    f.sheet(kind, (u, v) => {
      const [zz, lo, hi, hw] = at(u);
      // round the section from one sill over the deck to the other
      const a = (v - 0.5) * 2;
      const s = Math.sign(a);
      const q = Math.abs(a);
      const foot = Math.max(lo, 0.3 + arch(zz) - 0.02);
      if (q > 0.42) {
        const e = (q - 0.42) / 0.58;
        return [s * (hw - 0.05 * e * e + 0.02 * Math.sin(e * Math.PI)), mix(hi, foot, e), zz];
      }
      return [s * hw * Math.min(1, q / 0.36) * (q > 0.36 ? 1 : 1), hi + 0.035 * (1 - (q / 0.42) ** 2) + (q > 0.36 ? -0.02 : 0), zz];
    }, 44, 28, { w: LEN, d: 3.4, tone, spread: 0.03, flip: true, skip: (u, v) => (state === 'crooked' && v < 0.27 && Math.abs(at(u)[0] + 0.34) < 0.62) || (open && Math.abs(v - 0.5) < 0.185 && Math.abs(at(u)[0] - 0.32) < 1.25) });
    if (open) {
      // the cabin: its floor and lining, the well under the dash, seats front and back, and the wheel
      f.block('void', [0, 0.3, 0], [W - 0.12, 0.05, LEN - 0.6]);
      f.block('void', [0, 0.6, -1.55], [W - 0.26, 0.55, 1.1]);
      f.block('void', [0, 0.6, 1.9], [W - 0.26, 0.55, 0.6]);
      f.block('void', [0.8, 0.6, 0.3], [0.04, 0.6, 2.7]);
      f.block('void', [-0.8, 0.6, wreck ? 0.3 : 0.96], [0.04, 0.6, wreck ? 2.7 : 1.35]);
      f.block('scrap', [0, 0.86, -0.98], [W - 0.2, 0.24, 0.3], [0, 0, 0], { bevel: 0.06, tone: 1.6 });
      if (wreck) {
        // the seats have burnt down to their frames and springs
        for (const [k, z, w] of [[-0.4, 0.2, 0.5], [0.4, 0.2, 0.5], [0, 1.2, 1.2]]) {
          f.block('scrap', [k, 0.44, z], [w, 0.06, 0.5], [0, 0, 0], { bevel: 0.01, tone: 1.3 });
          f.tube('iron', [[k - w / 2, 0.42, z + 0.22], [k - w / 2, 1.02, z + 0.4], [k + w / 2, 1.02, z + 0.4], [k + w / 2, 0.42, z + 0.22]], 0.02, 6, { tone: 1.6 });
          for (let i = 1; i < 6 * w; i++) f.tube('iron', [[k - w / 2 + i / 6, 0.45, z + 0.23], [k - w / 2 + i / 6, 1.02, z + 0.4]], 0.008, 4, { tone: 1.4 });
          for (const q of [0.55, 0.75, 0.92]) f.tube('iron', [[k - w / 2, q, z + 0.22 + 0.3 * (q - 0.42)], [k + w / 2, q, z + 0.22 + 0.3 * (q - 0.42)]], 0.008, 4, { tone: 1.4 });
        }
      } else {
        const hide = [3.4, 2.5, 1.9];
        for (const [k, z, w] of [[-0.4, 0.16, 0.56], [0.4, 0.16, 0.56], [0, 1.14, 1.4]]) {
          f.block('scrap', [k, 0.5, z], [w, 0.24, 0.58], [-0.06, 0, 0], { bevel: 0.08, tone: hide });
          f.block('scrap', [k, 0.86, z + 0.3], [w, 0.62, 0.15], [0.2, 0, 0], { bevel: 0.07, tone: hide });
        }
        for (const k of [-0.4, 0.4]) f.block('scrap', [k, 1.23, 0.54], [0.28, 0.14, 0.1], [0.2, 0, 0], { bevel: 0.04, tone: hide });
      }
      f.within([-0.4, 0.96, -0.72], [-0.55, 0, 0], () => {
        f.tube('iron', ring(0.18, 18).map(([a, b]) => [a, b, 0]), 0.015, 6, { cap: false });
        f.tube('iron', [[-0.17, 0, 0], [0, -0.02, -0.03], [0.17, 0, 0]], 0.014, 5);
        f.tube('iron', [[0, 0, -0.02], [0, 0, -0.3]], 0.025, 6);
      });
    } else f.block('void', [0, 0.5, 0], [W - 0.3, 0.45, LEN - 0.5]);
    // cabin: pillars, roof and glass
    const roof = 1.42;
    const post = [[[-0.78, 0.94, -0.95], [-0.62, roof, -0.3]], [[-0.8, 0.95, 0.35], [-0.64, roof, 0.4]], [[-0.78, 0.95, 1.6], [-0.62, roof, 1.0]]];
    for (const k of [-1, 1]) for (const [a, b] of post) f.plank(kind, [a[0] * k, a[1] - 0.03, a[2]], [b[0] * k, b[1], b[2]], 0.075, 0.05, { n: [k, 0.3, 0], tone });
    // a steel skin over a lining, with a gutter all round
    const skin = (u, v) => {
      const [p, q] = [(u - 0.5) * 2, (v - 0.5) * 2];
      const cave = wreck ? -0.16 * Math.exp(-((p - 0.2) ** 2 + (q + 0.1) ** 2) * 3) : 0;
      return [p * 0.68, roof + 0.05 * (1 - p * p) * (1 - q * q) - 0.05 * Math.abs(p) ** 6 + cave, 0.35 + q * 0.72];
    };
    f.sheet(kind, skin, 12, 12, { w: 1.3, d: 1.4, tone });
    f.sheet('scrap', (u, v) => skin(u, v).map((c, i) => (i === 1 ? c - 0.04 : c)), 12, 12, { w: 1.3, d: 1.4, tone: wreck ? 0.9 : 1.8, flip: true });
    f.tube(kind, Array.from({ length: 49 }, (_, i) => {
      const k = i % 48;
      const [e, c] = [k % 12, Math.floor(k / 12)];
      return skin(...[[e / 12, 0], [1, e / 12], [1 - e / 12, 1], [0, 1 - e / 12]][c]).map((q, j) => (j === 1 ? q - 0.02 : q));
    }), 0.034, 7, { cap: false, tone });
    if (!wreck) {
      // a pane bent flat between its four corners
      const glass = (a, b, c, d) => f.sheet('china', (u, v) => a.map((_, i) => mix(mix(a[i], b[i], u), mix(d[i], c[i], u), v)), 3, 3, { w: 1, d: 0.5, tone: [0.5, 0.75, 0.8] });
      glass([-0.72, 0.97, -0.95], [0.72, 0.97, -0.95], [0.58, roof - 0.02, -0.32], [-0.58, roof - 0.02, -0.32]);
      glass([0.72, 0.97, 1.6], [-0.72, 0.97, 1.6], [-0.58, roof - 0.02, 1.02], [0.58, roof - 0.02, 1.02]);
      for (const k of [-1, 1]) for (const [z0, z1, t0, t1] of [[-0.88, 0.32, -0.28, 0.37], [0.4, 1.5, 0.44, 0.98]]) {
        const pts = [[k * 0.79, 0.97, z0], [k * 0.79, 0.97, z1], [k * 0.645, roof - 0.03, t1], [k * 0.645, roof - 0.03, t0]];
        if (state === 'crooked' && k < 0 && z0 < 0) continue;
        if (k < 0) glass(pts[1], pts[0], pts[3], pts[2]);
        else glass(...pts);
      }
    } else for (let i = 0; i < 5; i++) f.tube('iron', [[-0.5 + i * 0.25, 0.75, 0.6], [-0.5 + i * 0.25, 1.15, 0.85]], 0.012, 4);
    // bumpers, lamps, grille, handles, mirrors, wheels
    for (const k of [-1, 1]) f.sweep('steel', [[-0.84, 0.46, k * 2.02], [-0.8, 0.46, k * 2.28], [0.8, 0.46, k * 2.28], [0.84, 0.46, k * 2.02]], 0.16, 0.07, [0, 1, 0]);
    for (const k of [-1, 1]) {
      // one car still has a lamp burning; whole ones wait for the aurora
      const burns = state === 'crooked';
      f.block(wreck ? 'china' : burns && k > 0 ? 'glow:beam' : 'glow:sleep', [k * 0.62, 0.66, -2.24], [0.3, 0.17, 0.06], [0, 0, 0], { bevel: 0.03 });
      f.block(wreck ? 'red' : burns ? 'glow:red' : 'glow:sleepred', [k * 0.62, 0.7, 2.25], [0.32, 0.14, 0.05], [0, 0, 0], { bevel: 0.02 });
      if (!wreck) f.mark('beam', [k * 0.62, 0.68, -2.3], { colour: 'beam', sleeps: !(burns && k > 0), pair: !burns });
      if (!wreck && k > 0) f.mark('lamp', [0, 0.72, 2.5], { colour: 'red', power: 3, reach: 5, halo: 0.7, up: 0, sleeps: !burns });
      for (const zz of state === 'crooked' && k < 0 ? [0.95] : [-0.15, 0.95]) f.plank('steel', [k * 0.885, 0.84, zz], [k * 0.885, 0.84, zz + 0.16], 0.035, 0.03, { n: [k, 0, 0] });
      f.stone('steel', [k * 0.98, 1.02, -0.72], [0.2, 0.13, 0.1], [0, 0, 0], { round: 0.7, n: 3 });
      for (const zz of [-1.4, 1.4]) {
        const flat = wreck || (state === 'crooked' && k > 0);
        f.within([k * 0.74, 0.31 - (flat ? 0.05 : 0), zz], [0, 0, 0], () => {
          if (!wreck) f.tube('rubber', ring(0.24, 20).map(([a, b]) => [0, b * (flat ? 0.88 : 1), a]), 0.085, 8, { cap: false });
          f.tube('steel', [[-0.08 * k, 0, 0], [0.06 * k, 0, 0], [0.075 * k, 0, 0]], [0.18, 0.18, 0.09], 14);
        });
      }
    }
    for (let i = 0; i < 7; i++) f.plank('iron', [-0.42, 0.58 + i * 0.03, -2.265], [0.42, 0.58 + i * 0.03, -2.265], 0.018, 0.02, { n: [0, 0, 1] });
    if (state === 'crooked') f.within([-0.86, 0.62, -0.95], [0, -1.12, 0.03], () => {
      f.block(kind, [0, 0, 0.62], [0.07, 0.62, 1.2], [0, 0, 0], { bevel: 0.03, tone });
      f.block('rubber', [0.04, -0.02, 0.64], [0.03, 0.5, 1.02], [0, 0, 0], { bevel: 0.01, tone: 2 });
      f.plank('steel', [-0.05, 0.12, 0.95], [-0.05, 0.12, 1.11], 0.035, 0.03, { n: [-1, 0, 0] });
      f.sweep('steel', [[0, 0.32, 0.08], [0.1, 0.76, 0.62], [0.1, 0.78, 1.1], [0, 0.32, 1.2]], 0.04, 0.04, [1, 0, 0]);
    });
    // the snow it carries
    const t = { normal: 0.1, snowed: 0.5, crooked: 0.24, destroyed: 0.14 }[state];
    f.mantle([0, roof + 0.02, 0.35], 1.32, 1.5, t, [0, 0, 0], { over: 0.07, sharp: 5, nu: 12, nv: 12 });
    f.mantle([0, 0.94, -1.62], 1.62, 1.2, t * 0.85, [0.06, 0, 0], { over: 0.05, sharp: 5, nu: 12, nv: 10 });
    f.mantle([0, 0.96, 1.95], 1.62, 0.62, t * 0.9, [0, 0, 0], { over: 0.05, sharp: 4, nu: 12, nv: 7 });
    if (state === 'snowed') f.mantle([0.1, 0.5, 0.5], 2.5, 3.6, 0.85, [0, 0, 0.12], { sharp: 2.2, nu: 16, nv: 20, bare: (px, pz) => (px < -0.6 && pz < -0.4 ? 0.2 : 1) });
  });
  drift(f, [x + 1.1 * Math.cos(turn), y - 0.05, z - 1.1 * Math.sin(turn)], 5.4, 2.2, 0.35 + 0.3 * S.snow, turn + Math.PI / 2);
  drift(f, [x - 1.15 * Math.cos(turn), y - 0.05, z + 1.15 * Math.sin(turn)], 5, 1.9, 0.2 + 0.25 * S.snow, turn + Math.PI / 2);
}

// how high the log road up to the bridge is z metres along it, from its foot to the deck
export const bridgeRamp = (z, deck, foot, g = () => 0) => {
  const t = Math.min(1, Math.max(0, (foot - z) / (foot - 1.2)));
  return mix(g(0, foot) - 0.01, deck + 0.04, t);
};
// a covered bridge in red boards, broken in two: the near span still stands on its pier, the far one has gone down into the ice; it runs along -z, y0 the deck, ice the level below
export function bridge(f, { deck = 1.6, ice = -0.6, foot = 12.4, g = () => 0 } = {}) {
  const { r, jit } = f;
  const W = 5;
  const H = 4.1;
  const rise = 1.9;
  // a span from z0 back to z1; ragged end where it broke
  const span = (z0, z1, broken) => {
    const L = z0 - z1;
    const n = Math.round(L / 0.24);
    for (const x of [-1.9, -0.65, 0.65, 1.9]) f.plank('dark', [x, -0.2, z0], [x, -0.2, z1 - (broken ? 0.6 * r() : 0)], 0.24, 0.32, { n: [0, 1, 0], snapB: broken ? 0.7 : 0, seg: 3 });
    for (let i = 0; i < n; i++) if (!broken || i < n - 6 || r() < 0.5) f.plank('wood', [-2.3 + jit(0.04), 0, z0 - (i + 0.5) * 0.24], [2.3 + jit(broken && i > n - 9 ? 0.6 : 0.04), jit(0.01), z0 - (i + 0.5) * 0.24], 0.22, 0.07, { tone: 0.7, snap: broken && i > n - 9 ? 0.6 : 0.02 });
    f.mantle([0.3, 0.03, (z0 + z1) / 2], 3.4, L, 0.16, [0, 0, 0], { nv: 24, sharp: 3, bare: (x) => (Math.abs(x + 0.3) < 0.5 ? 0.3 : 1) });
    for (const k of [-1, 1]) {
      const bays = Math.round(L / 2);
      for (let i = 0; i <= bays; i++) {
        const z = z0 - (i * L) / bays;
        f.plank('dark', [k * 2.4, -0.1, z], [k * 2.4, H, z], 0.2, 0.2, { n: [1, 0, 0], snapB: broken && i === bays ? 0.8 : 0 });
        if (i < bays) for (const s of [0, 1]) f.plank('dark', [k * 2.38, s ? H - 0.2 : 0.1, z], [k * 2.38, s ? 0.1 : H - 0.2, z - L / bays], 0.17, 0.09, { n: [1, 0, 0], tone: 1.1 });
      }
      f.plank('dark', [k * 2.4, H, z0], [k * 2.4, H, z1], 0.24, 0.24, { seg: 4, snapB: broken ? 0.6 : 0 });
      // upright red boards, more missing toward the break
      const m = Math.round(L / 0.27);
      for (let i = 0; i < m; i++) {
        const t = i / m;
        if (r() < 0.06 + (broken ? 0.75 * t ** 3 + (Math.sin(i * 0.5 + k) > 0.72 ? 0.7 : 0) : 0)) continue;
        const low = 0.35 + (r() < 0.12 ? 0.5 * r() : 0);
        f.plank('red', [k * 2.54, low, z0 - (i + 0.5) * 0.27], [k * 2.54 + jit(0.02), H - 0.05, z0 - (i + 0.5) * 0.27 + jit(0.02 + 0.09 * t)], 0.255, 0.03, { n: [k, 0, 0], snapA: r() < 0.14 ? 0.5 : 0, tone: 0.75 + 0.5 * r() });
      }
      // the sill the boards are nailed to, hung with ice
      f.plank('dark', [k * 2.5, 0.42, z0], [k * 2.5, 0.42, z1], 0.2, 0.09, { n: [1, 0, 0], seg: 4, snapB: broken ? 0.8 : 0 });
      f.icicles([k * 2.52, 0.34, z0], [k * 2.52, 0.34, z1 + (broken ? 1 : 0)], Math.round(L * 1.6), 0.8);
    }
    const a = Math.atan2(rise, W / 2);
    const RL = (W / 2 + 0.6) / Math.cos(a);
    f.within([0, H + rise, (z0 + z1) / 2], [0, Math.PI / 2, 0], () => {
      const hole = broken ? (x, q) => x > L / 2 - 1.4 - Math.sin(q * 2) * 0.8 : () => false;
      roofDeck(f, L + 0.5, a, RL, broken ? 'crooked' : 'normal', { hole, sag: 0.1, rows: 3 });
      roofSnow(f, L + 0.5, a, RL, 0.6, { sag: 0.1, over: 0.25, bare: (x, q) => (hole(x + 0.3, q) ? 0 : 1) });
      for (const k of [-1, 1]) f.icicles([-L / 2, -RL * Math.sin(a) - 0.12, k * (RL * Math.cos(a) + 0.1)], [L / 2, -RL * Math.sin(a) - 0.12, k * (RL * Math.cos(a) + 0.1)], Math.round(L * 1.4), 0.9);
    });
  };
  // the portal: a red gable with swept brackets
  const portal = (z) => f.within([0, 0, z], [0, 0, 0], () => {
    for (let x = -2.65; x <= 2.66; x += 0.265) {
      const top = H + rise * (1 - Math.abs(x) / 2.7) + 0.05;
      const low = Math.abs(x) > 1.95 ? 0.1 : H - 0.65 + 0.45 * (1 - (x / 1.95) ** 2);
      f.plank('red', [x, low, 0.06], [x, top, 0.06], 0.25, 0.035, { n: [0, 0, 1], tone: 0.85 + 0.35 * r() });
    }
    f.sweep('paint', [[-1.95, 0.1, 0.1], [-1.95, H - 0.9, 0.1], ...Array.from({ length: 9 }, (_, i) => [-1.95 + (i / 8) * 3.9, H - 0.65 + 0.45 * (1 - (((i / 8) * 2 - 1) ** 2)), 0.1]), [1.95, H - 0.9, 0.1], [1.95, 0.1, 0.1]], 0.16, 0.08, [0, 0, 1]);
    for (const k of [-1, 1]) f.plank('paint', [k * 3.05, H - 0.32, 0.12], [0, H + rise + 0.12, 0.12], 0.24, 0.07, { n: [0, 0, 1] });
  });
  // the abutment and the pier, in rough stone
  const masonry = (z, w, d, top, foot) => {
    for (let y = foot, c = 0; y < top - 0.05; y += 0.5, c++) {
      const s = 1 + (top - y) * 0.035;
      const m = Math.round((w * s) / 0.95);
      for (let i = 0; i < m; i++) for (const k of [-1, 1]) f.block('stone', [(-w * s) / 2 + (i + 0.5 + (c % 2) * 0.2) * ((w * s) / m), y + 0.25, z + (k * d * s) / 2 - k * 0.3], [(w * s) / m - 0.02, 0.48, 0.65], [jit(0.02), jit(0.03), jit(0.02)], { wear: 0.035, bevel: 0.05 });
      const e = Math.round((d * s) / 0.95);
      for (let i = 0; i < e; i++) for (const k of [-1, 1]) f.block('stone', [(k * w * s) / 2 - k * 0.3, y + 0.25, z - (d * s) / 2 + (i + 0.5) * ((d * s) / e)], [0.65, 0.48, (d * s) / e - 0.02], [jit(0.02), jit(0.03), jit(0.02)], { wear: 0.035, bevel: 0.05 });
    }
    f.block('stone', [0, (top + foot) / 2, z], [w - 0.4, top - foot, d - 0.4]);
  };
  masonry(1.2, 6.4, 3, deck - 0.35, ice - 2);
  masonry(-11, 5.6, 1.9, deck - 0.4, ice - 1);
  masonry(-24, 5.6, 1.9, deck - 1.7, ice - 1);
  f.within([0, deck, 0], [0, 0, 0], () => {
    span(1, -12.6, true);
    portal(1.05);
  });
  // the far span, tipped off its pier with one end through the ice
  f.within([0.7, deck - 0.9, -24.5], [0.19, Math.PI + 0.12, 0.13], () => span(3.8, -4.6, true));
  // what fell between: roof timbers, boards and slabs of ice heaved up round it
  for (let i = 0; i < 34; i++) {
    const [x, z] = [jit(3.6), -17 + jit(4.2)];
    const t = r() * 3;
    const l = 1 + 2.6 * r();
    f.plank(r() < 0.55 ? 'red' : 'dark', [x, ice + 0.04 * r(), z], [x + Math.cos(t) * l, ice + 0.1 + 1.5 * r() ** 2, z + Math.sin(t) * l], 0.2, 0.05 + 0.1 * r(), { snap: 0.6 });
  }
  for (let i = 0; i < 17; i++) f.crag('ice', [jit(4.6), ice + 0.02, -18.5 + jit(6)], [1 + 1.6 * r(), 0.24 + 0.16 * r(), 0.9 + 1.2 * r()], [jit(0.5), r() * 3, jit(0.4)], { n: 6, snow: 0.07, planes: 9 });
  for (const z of [-11, -24]) for (let i = 0; i < 9; i++) f.crag('rock', [jit(4), ice - 0.05, z + jit(2.2)], [0.8 + r(), 0.6 + 0.5 * r(), 0.8 + 0.7 * r()], [jit(0.4), r() * 3, jit(0.4)], { n: 7, snow: 0.16 });
  // the log road up to it: logs laid across long stringers, on cribs of crossed logs where the ground falls away
  const up = (z) => bridgeRamp(z, deck, foot, g);
  for (let z = 1.45; z < foot; z += 0.27 + jit(0.015)) {
    const [h, n, rad] = [2.05 + jit(0.16), jit(0.05), 0.13 + 0.03 * r()];
    const y = up(z) - rad + jit(0.012);
    f.tube('log', [[-h, y, z - n], [0, y - 0.01, z], [h, y + jit(0.015), z + n]], [rad * 1.05, rad, rad * 0.95], 9, { rough: 0.08, tone: 0.75 + 0.35 * r() });
    if (r() < 0.6) f.mantle([jit(1.2), y + rad * 0.9, z], 0.9 + 1.2 * r(), rad * 1.5, 0.05, [0, 0, 0], { nu: 8, nv: 4 });
  }
  for (const x of [-1.55, 0, 1.55]) f.tube('log', [1.2, 5, 9, foot + 0.2].map((z) => [x, up(z) - 0.42, z]), [0.17, 0.16, 0.16, 0.15], 9, { rough: 0.06, tone: 0.7 });
  for (const z of [3, 5.2, 7.4]) for (let y = up(z) - 0.72, c = 0; y > g(0, z) - 0.3; y -= 0.24, c++) {
    if (c % 2) for (const k of [-1.5, 1.5]) f.tube('log', [[k, y, z - 0.7], [k, y, z + 0.7]], 0.125, 8, { rough: 0.07, tone: 0.65 });
    else for (const k of [-0.5, 0.5]) f.tube('log', [[-1.95, y, z + k], [1.95, y, z + k]], 0.125, 8, { rough: 0.07, tone: 0.65 });
  }
  // a pole rail up each side
  for (const k of [-1, 1]) {
    const posts = [2.2, 4.8, 7.4, 10, 12.2];
    for (const z of posts) f.tube('log', [[k * 2.12, Math.min(g(k * 2.12, z), up(z)) - 0.35, z], [k * 2.14, up(z) + 0.95 + jit(0.06), z + jit(0.05)]], [0.075, 0.06], 8, { rough: 0.05, tone: 0.8 });
    for (const [h, rad] of [[0.84, 0.05], [0.44, 0.042]]) f.tube('log', posts.map((z) => [k * 2.13, up(z) + h + jit(0.03), z]), rad, 7, { rough: 0.05, tone: 0.95 });
  }
}

// a tall steel water tower on braced legs, its tank capped with snow; destroyed, it has lost a leg and kneels
export function waterTower(f, state = 'snowed', { h = 21, g = () => 0 } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  f.within([0, 0, 0], [S.lean * 0.12, 0, S.lean * 0.1], () => {
    const leg = (i, t) => {
      const q = mix(4.6, 2.9, t);
      const a = (i / 6) * TAU;
      return [q * Math.cos(a), t * h, q * Math.sin(a)];
    };
    for (let i = 0; i < 6; i++) {
      const y = g(leg(i, 0)[0], leg(i, 0)[2]);
      f.tube('steel', [leg(i, Math.min(-0.05, (y - 0.5) / h)), leg(i, 0.5), leg(i, 1)], 0.17, 8);
      f.block('concrete', leg(i, y / h).map((v, j) => (j === 1 ? y - 0.05 : v)), [1.1, 0.9, 1.1], [0, 0, 0], { bevel: 0.08 });
      for (const [a, b] of [[0.02, 0.34], [0.34, 0.67], [0.67, 0.98]]) {
        for (const [p, q] of [[a, b], [b, a]]) f.tube('steel', [leg(i, p), leg((i + 1) % 6, q)], 0.035, 5, { cap: false });
        f.tube('steel', [leg(i, b), leg((i + 1) % 6, b)], 0.075, 6, { cap: false });
      }
    }
    f.tube('steel', [[0, g(0, 0) - 0.5, 0], [0, h, 0]], 0.42, 12);
    const tank = [[h - 1.6, 0.45], [h - 1.1, 1.5], [h - 0.4, 2.8], [h + 0.5, 3.7], [h + 1, 3.85], [h + 1.08, 3.95], [h + 1.2, 3.95], [h + 1.28, 3.85], [h + 5, 3.85], [h + 5.08, 3.95], [h + 5.22, 3.95]];
    f.tube('steel', tank.map(([y]) => [0, y, 0]), tank.map(([, q]) => q), 32, { cap: false, tone: 1.35 });
    const roof = [[h + 5.2, 4.15], [h + 5.6, 3.6], [h + 6.6, 1.9], [h + 7.3, 0.6], [h + 7.5, 0.25], [h + 8, 0.2], [h + 8.1, 0.02]];
    f.tube('rust', roof.map(([y]) => [0, y, 0]), roof.map(([, q]) => q), 32);
    f.sheet('snow', (u, v) => {
      const a = u * TAU;
      const q = 0.35 + 3.9 * v;
      const y = h + 5.32 + (4.15 - q) * 0.5 + 0.42 * Math.sqrt(Math.max(0, 1 - v ** 8)) * (0.7 + 0.5 * f.lump(u * 14, v * 4));
      return [q * Math.cos(a), y, -q * Math.sin(a)];
    }, 40, 10, { w: 20, d: 4, loop: true });
    // a railed walk round the tank, its ladder and ice
    for (const [q, y] of [[4.7, h + 0.95], [4.7, h + 1.5], [4.7, h + 2]]) f.tube('steel', ring(q, 32).map(([a, b]) => [a, y, b]), 0.035, 5, { cap: false });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      f.tube('steel', [[4.7 * Math.cos(a), h + 0.9, 4.7 * Math.sin(a)], [4.7 * Math.cos(a), h + 2, 4.7 * Math.sin(a)]], 0.025, 5);
      f.plank('steel', [3.8 * Math.cos(a), h + 0.92, 3.8 * Math.sin(a)], [4.75 * Math.cos(a), h + 0.92, 4.75 * Math.sin(a)], 1.2, 0.05, { bevel: 0.005 });
      f.icicles([4.75 * Math.cos(a), h + 0.88, 4.75 * Math.sin(a)], [4.75 * Math.cos(a + 0.2), h + 0.88, 4.75 * Math.sin(a + 0.2)], 3, 1.4);
    }
    for (const k of [-0.22, 0.22]) f.tube('steel', [[k, 0.5, 4.75], [k, 0.5 + h * 0.5, 4.035], [k, 0.5 + h, 3.32], [k, h + 1.6, 3.32]], 0.025, 5);
    for (let i = 0; i < 62; i++) {
      const t = i / 62;
      f.tube('steel', [[-0.22, 0.5 + t * h, mix(4.75, 3.32, t)], [0.22, 0.5 + t * h, mix(4.75, 3.32, t)]], 0.014, 4, { cap: false });
    }
  });
  for (let i = 0; i < 6; i++) drift(f, [4.6 * Math.cos((i / 6) * TAU), g(4.6 * Math.cos((i / 6) * TAU), 4.6 * Math.sin((i / 6) * TAU)) - 0.05, 4.6 * Math.sin((i / 6) * TAU)], 2.4, 2.2, 0.55, i);
}

// great slabs leaning together over a sheltered fire, a fallen log and birch stubs beside them, each seated in the ground g(x, z)
export function shelter(f, g = () => 0) {
  const { r, jit } = f;
  // the lowest ground under something q wide
  const low = (x, z, q) => Math.min(g(x, z), ...Array.from({ length: 8 }, (_, i) => g(x + q * Math.cos((i * Math.PI) / 4), z + q * Math.sin((i * Math.PI) / 4))));
  const base = Math.min(low(-1.9, -1.4, 1.4), low(1.9, -1.2, 1.2), low(0, -3.6, 1.6));
  f.crag('rock', [-1.9, base + 2.4, -1.4], [3, 6.6, 4.2], [0.12, 0.3, -0.52], { n: 15, snow: 0.3, planes: 11 });
  f.crag('rock', [1.9, base + 2, -1.2], [2.6, 5.4, 3.8], [0.05, -0.2, 0.5], { n: 14, snow: 0.28, planes: 11 });
  f.crag('rock', [0.2, base + 4.15, -1.7], [6.4, 2.9, 4.8], [0.24, 0.2, 0.19], { n: 15, snow: 0.45, planes: 12 });
  f.crag('rock', [0, base + 1.6, -3.6], [5, 4.4, 2.4], [0, 0.1, 0], { n: 12, snow: 0.3 });
  for (const [x, z, s] of [[3.9, 0.9, 1.9], [-4.1, 0.7, 2.2], [5.4, -1.6, 2.8], [-5.6, -2, 3], [2.8, 3.1, 1], [-2.9, 3.4, 0.8], [6.5, 2.4, 1.2]]) f.crag('rock', [x, low(x, z, s * 0.5) + s * 0.1, z], [s * 1.25, s, s * 1.1], [jit(0.35), r() * TAU, jit(0.35)], { n: 11, snow: 0.2 });
  campfire(f, 0, 0.3, g(0, 0.3));
  fallen(f, -1.5, 5.4, 0.35, 7.5, g);
  for (const [x, z, h] of [[4.6, 4.6, 1.7], [-4.9, 3.7, 2.4], [-5.5, 5, 1]]) {
    const l = [jit(0.16), jit(0.16)];
    f.within([0, low(x, z, 0.2), 0], [0, 0, 0], () => {
    f.tube('paint', [[x, -0.2, z], [x + l[0] * h, h, z + l[1] * h]], [0.15, 0.12], 10, { rough: 0.08 });
    for (let i = 0; i < 5; i++) f.tube('dark', [[x + l[0] * h * (0.15 + i * 0.17), h * (0.15 + i * 0.17), z + l[1] * h * (0.15 + i * 0.17)], [x + l[0] * h * (0.16 + i * 0.17), h * (0.16 + i * 0.17) + 0.02, z + l[1] * h * (0.16 + i * 0.17)]], 0.146 - i * 0.005, 10, { cap: false });
    for (let i = 0; i < 7; i++) f.plank('red', [x + l[0] * h + jit(0.08), h - 0.05, z + l[1] * h + jit(0.08)], [x + l[0] * h + jit(0.1), h + 0.12 + 0.16 * r(), z + l[1] * h + jit(0.1)], 0.05, 0.025, { snapB: 0.1 });
    });
  }
  drift(f, [0, g(0, -5.4) - 0.05, -5.4], 11, 4, 1.4, 0);
}

// a fallen trunk l long with its snapped limbs, root plate and a ridge of snow, lying along the ground g(x, z)
export function fallen(f, x, z, turn, l, g = () => 0) {
  const { r, jit } = f;
  const [c, s] = [Math.cos(turn) * l * 0.42, -Math.sin(turn) * l * 0.42];
  const [h0, hm, h1] = [g(x - c, z - s), g(x, z), g(x + c, z + s)];
  f.within([x, Math.min(hm, (h0 + h1) / 2) + 0.02, z], [0, turn, Math.atan2(h1 - h0, l * 0.84)], () => {
    const rad = 0.2 + l * 0.018;
    const pts = Array.from({ length: 8 }, (_, i) => [-l / 2 + (i / 7) * l, rad * 0.75 + 0.05 * Math.sin(i * 1.3), 0.06 * Math.sin(i)]);
    f.tube('bark', pts, (t) => rad * (1 - 0.55 * t), 12, { rough: 0.16 });
    for (let i = 0; i < 6; i++) f.plank('wood', [l / 2 - 0.05, rad * 0.6 + jit(0.06), jit(0.06)], [l / 2 + 0.2 + 0.3 * r(), rad * 0.6 + jit(0.12), jit(0.12)], 0.06, 0.03, { snapB: 0.2, tone: 1.5 });
    for (let i = 0; i < 9; i++) {
      const t = 0.25 + 0.7 * r();
      const a = jit(1.9);
      const s = 0.25 + 0.7 * r();
      const c = [-l / 2 + t * l, rad * 0.8, 0];
      f.tube('bark', [c, [c[0] + 0.25 * s, c[1] + s * Math.cos(a) * 0.6, s * Math.sin(a) * 0.6], [c[0] + 0.4 * s, c[1] + s * Math.cos(a), s * Math.sin(a)]], [0.05, 0.035, 0.012], 5);
    }
    // the root plate, torn up on edge
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * TAU + jit(0.2);
      const s = 0.6 + 0.6 * r();
      f.tube('bark', [[-l / 2 + 0.1, rad * 0.75, 0], [-l / 2 - 0.12, rad * 0.75 + s * 0.6 * Math.sin(a), s * 0.6 * Math.cos(a)], [-l / 2 - 0.3 - 0.2 * r(), rad * 0.75 + s * 1.1 * Math.sin(a + 0.25), s * 1.1 * Math.cos(a + 0.25)]], [0.12, 0.07, 0.012], 6);
    }
    f.mantle([0, rad * 1.45, 0], l * 0.92, rad * 1.3, 0.2, [0, 0, -0.012], { nu: Math.min(40, Math.round(l * 4)), nv: 6, sharp: 3, over: 0.03 });
    drift(f, [0, -0.05, rad * 1.5], l * 1.05, 1.2, 0.34, jit(0.05));
    drift(f, [0, -0.05, -rad * 1.4], l * 1.05, 1, 0.26, jit(0.05));
  });
}

// how high you stand on a log road, and how wide one is, in metres
export const LOGS = { top: 0.18, wide: 5.4 };
// logs laid side by side across a road through pts ([x, z]), half sunk, some rolled askew or gone, snow packed between
export function corduroy(f, pts, ground, w = LOGS.wide) {
  const { r, jit } = f;
  let over = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (; over < l; over += 0.33 + 0.05 * r()) {
      if (r() < 0.05) continue;
      const c = [a[0] + dx * over, a[1] + dz * over];
      const [n, h] = [jit(0.05), (w / 2) * (0.92 + 0.14 * r())];
      const rad = 0.135 + 0.035 * r();
      const end = (k) => {
        const [x, z] = [c[0] - (dz + dx * n) * h * k, c[1] + (dx - dz * n) * h * k];
        return [x, ground(x, z) + rad * 0.35 + jit(0.02), z];
      };
      const [p, q] = [end(-1), end(1)];
      f.tube('log', [p, p.map((v, j) => (v + q[j]) / 2), q], [rad * 1.06, rad, rad * 0.94], 9, { rough: 0.09, tone: 0.7 + 0.35 * r() });
    }
    over -= l;
  }
  // one sheet of snow over it all, down between the logs, worn off their crowns where people walk, up over the edges and out into the snow beside
  const run = [0];
  for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const long = run.at(-1);
  const wide = w + 1.8;
  const way = pts.map((_, i) => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  });
  const smooth = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));
  f.sheet('snow', (u, v) => {
    const s = v * (long + 1.4) - 0.7;
    let i = 1;
    while (i < pts.length - 1 && run[i] < s) i++;
    const t = (s - run[i - 1]) / (run[i] - run[i - 1]);
    const [dx, dz] = [mix(way[i - 1][0], way[i][0], Math.min(1, Math.max(0, t))), mix(way[i - 1][1], way[i][1], Math.min(1, Math.max(0, t)))];
    const o = (u - 0.5) * wide;
    const [x, z] = [mix(pts[i - 1][0], pts[i][0], t) + dz * o, mix(pts[i - 1][1], pts[i][1], t) - dx * o];
    const far = Math.abs(o);
    const n = 0.6 * f.lump(x * 0.9 + 7, z * 0.9) + 0.4 * f.lump(x * 2.6, z * 2.6 + 3);
    const lies = 0.02 + 0.22 * n - 0.08 * Math.exp(-(((far - 0.8) / 0.45) ** 2)) + 0.05 * smooth(w * 0.4, w * 0.5, far);
    const out = Math.max(smooth(w / 2 + 0.05, wide / 2, far), smooth(0.7, 0, Math.min(s + 0.7, long + 0.7 - s)));
    return [x, ground(x, z) + mix(Math.min(0.23, Math.max(0.03, lies)), -0.07, out), z];
  }, 40, Math.round(long / 0.18), { w: wide, d: long, spread: 0.02 });
  // two long stringers pinned along the edges
  for (const k of [-1, 1]) for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const o = [(-(b[1] - a[1]) / l) * k * w * 0.46, ((b[0] - a[0]) / l) * k * w * 0.46];
    const e = [a, b].map(([x, z]) => [x + o[0], ground(x + o[0], z + o[1]) + 0.27, z + o[1]]);
    f.tube('bark', e, 0.1, 8, { rough: 0.12 });
  }
}
