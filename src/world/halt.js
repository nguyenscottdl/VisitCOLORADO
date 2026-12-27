// Kurono, the end of the line: its platform, the rails that go under the snow, the railcar that never left, the signal and the name boards

import { dab, drift, wire } from './works.js';
import { box } from './street.js';
import { ALU, tint } from './yama.js';
import { write } from './kanji.js';

const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const CREAM = [1.02, 0.9, 0.64];
const RUST = [0.5, 0.13, 0.07];
const NAVY = [0.07, 0.11, 0.26];
const PALE = [1.05, 1.04, 0.98];
// the platform in the yard's metres: from x to x, from z to z, how high, how long its slopes; and the middle of the rails
export const STAGE = { x: [-10, 9], z: [-8.5, -5.6], h: 0.62, slope: 3 };
export const TRACK = { z: -10.3, x: [-19, 13.4], top: 0.2 };
export const CAR = { x: -0.8, l: 12.6, w: 2.66 };

// how high the platform is at (x, z) over the ground, -1 beside it
export function stage(x, z) {
  const { x: [a, b], z: [c, d], h, slope } = STAGE;
  if (z < c || z > d || x < a - slope || x > b + slope) return -1;
  return h * Math.min(1, Math.max(0, Math.min((x - a + slope) / slope, (b + slope - x) / slope)));
}

function platform(f) {
  const { x: [a, b], z: [c, d], h, slope } = STAGE;
  // its edge is of cut stone, its top of concrete with a white line
  const cap = 0.09;
  box(f, 'concrete', [a, b], [-0.3, h - 0.012], [c + 0.2, d - 0.06], { bevel: 0.01, tone: 1.05 });
  for (const [z, w] of [[c + 0.16, 0.34], [d - 0.1, 0.22]]) for (let x = a; x < b - 0.01; x += 0.95) f.block('stone', [x + 0.475, h - cap / 2, z], [0.94, cap, w], FLAT, { bevel: 0.015, wear: 0.006, tone: 1.15 + f.jit(0.1) });
  for (const z of [c + 0.1, d - 0.05]) for (let j = 0; j < 2; j++) for (let x = a - (j ? 0 : 0.35); x < b - 0.02; x += 0.8) { const [p, q] = [Math.max(a, x), Math.min(b, x + 0.78)]; if (q - p > 0.1) f.block('stone', [(p + q) / 2, 0.09 + j * 0.27 - 0.02, z], [q - p, 0.25, 0.2], FLAT, { bevel: 0.02, wear: 0.012, tone: 0.95 + f.jit(0.12) }); }
  f.plank('leafplastic', [a + 0.05, h + 0.003, c + 0.62], [b - 0.05, h + 0.003, c + 0.62], 0.1, 0.006, { tone: PALE });
  for (const k of [-1, 1]) {
    const [p, q] = k < 0 ? [a - slope, a] : [b + slope, b];
    f.within([0, 0, d], FLAT, () => f.slab('concrete', k < 0 ? [[p, -0.02], [q, -0.3], [q, h - 0.012]] : [[p, -0.02], [q, h - 0.012], [q, -0.3]], d - c, { tone: 1.05, z: 0 }));
  }
}
function rails(f) {
  const [a, b] = TRACK.x;
  const { z, top } = TRACK;
  box(f, 'stone', [a, b + 0.6], [-0.3, 0.02], [z - 1.25, z + 1.25], { bevel: 0.05, wear: 0.03, tone: 0.8 });
  for (let x = a + 0.3; x < b + 0.4; x += 0.62) f.block('dark', [x + f.jit(0.02), 0.05, z], [0.2, 0.12, 2.0], [0, f.jit(0.02), 0], { bevel: 0.015, wear: 0.01, tone: 1.1 });
  for (const k of [-1, 1]) {
    f.plank('steel', [a, top - 0.02, z + k * 0.533], [b, top - 0.02, z + k * 0.533], 0.065, 0.045, { tone: 1.5 });
    f.plank('iron', [a, top - 0.075, z + k * 0.533], [b, top - 0.075, z + k * 0.533], 0.02, 0.08, { tone: 1.3 });
  }
  // the last of it: two posts, a beam with a red cross on white, a red lamp
  const e = b + 0.15;
  for (const k of [-1, 1]) { f.plank('dark', [e, -0.3, z + k * 0.55], [e, 1.35, z + k * 0.55], 0.24, 0.24, { tone: 1.3 }); f.plank('dark', [e + 0.12, 1.0, z + k * 0.55], [e + 1.25, 0, z + k * 0.55], 0.18, 0.18, { n: [0.6, 0.7, 0], tone: 1.3 }); }
  f.plank('dark', [e - 0.16, 1.02, z - 0.95], [e - 0.16, 1.02, z + 0.95], 0.34, 0.16, { n: [1, 0, 0], tone: 1.4 });
  f.within([e - 0.265, 1.72, z], [0, -Math.PI / 2, 0], () => {
    f.block('hull', [0, 0, 0], [0.78, 0.6, 0.03], FLAT, { bevel: 0.006, tone: PALE });
    for (const s of [-1, 1]) f.plank('hull', [-0.27 * s, -0.22, 0.018], [0.27 * s, 0.22, 0.018], 0.1, 0.008, { n: [0, 0, 1], tone: [0.62, 0.07, 0.05] });
    for (const s of [-1, 1]) f.plank('steel', [s * 0.3, -0.62, -0.02], [s * 0.3, 0.25, -0.02], 0.05, 0.02, { n: [0, 0, 1], tone: 1.4 });
    f.tube('hull', [[0, 0.3, 0], [0, 0.44, 0]], 0.075, 14, { tone: [0.12, 0.13, 0.14] }); f.tube('glow:red', [[0, 0.37, 0.06], [0, 0.37, 0.095]], 0.05, 14);
  });
  f.mark('light', [e - 0.6, 2.1, z], { colour: 'red', power: 2.5, reach: 7, night: true });
  dab(f, [e - 0.16, 1.2, z], 0.16, 1.8, 0.12);
  // the way it came, long gone under a bank of snow
  drift(f, [a + 1.4, -0.06, z], 3.4, 4.2, 1.5, Math.PI / 2);
  drift(f, [a + 4.2, -0.06, z + 0.2], 3.2, 4.6, 0.62, Math.PI / 2 + 0.1);
}

// one railcar, both ends alike, a snow bank on its far side: cream over red, its windows dark
function railcar(f) {
  const { x, l, w } = CAR;
  const [H, R] = [l / 2, 0.34];
  const y0 = TRACK.top;
  const B = w / 2;
  // along it, closer together where its corners turn
  const xs = [-1, 1].flatMap((k) => { const t = Array.from({ length: 7 }, (_, i) => H - R * (1 - Math.sin((i / 6) * (Math.PI / 2)))); return k < 0 ? t.map((v) => -v).reverse() : t; });
  const line = [xs[0], ...xs.slice(1, 7), ...Array.from({ length: 9 }, (_, i) => mix(xs[6], xs[7], (i + 1) / 10)), ...xs.slice(7)];
  const inset = (px) => { const e = Math.max(0, Math.abs(px) - (H - R)); return R - Math.sqrt(Math.max(0, R * R - e * e)); };
  const low = [[B - 0.03, 0.62], [B, 0.7], [B, 1.0], [B, 1.32]];
  const high = [[B, 1.32], [B, 1.8], [B, 2.3], [B - 0.01, 2.6], [B - 0.07, 2.82], [B - 0.24, 3.02], [B - 0.52, 3.18], [B - 0.9, 3.27], [0, 3.31]];
  const skin = (side, prof, kind, tone) => f.sheet(kind, (u, v) => {
    const px = line[Math.round(u * (line.length - 1))];
    const [q, y] = prof[Math.round(v * (prof.length - 1))];
    const n = inset(px);
    return [px, y0 + y - (y > 2.7 ? 0.45 * n * ((y - 2.7) / 0.61) : 0), side * Math.max(0, q - n * Math.min(1, q / 0.5))];
  }, line.length - 1, prof.length - 1, { w: l, d: 2, tone, flip: side > 0, spread: 0.02 });
  f.within([x, 0, TRACK.z], FLAT, () => {
    for (const s of [-1, 1]) { skin(s, low, 'hull', RUST); skin(s, high, 'hull', CREAM); }
    box(f, 'iron', [-H + 0.1, H - 0.1], [y0 + 0.5, y0 + 0.72], [-B + 0.12, B - 0.12], { tone: 1.1 });
    // its sides: windows in pairs, a folding door at each end with its step, a band where the colours meet
    for (const s of [-1, 1]) f.within([0, y0, s * B], [0, s > 0 ? 0 : Math.PI, 0], () => {
      f.plank('hull', [-H + R, 1.32, 0.004], [H - R, 1.32, 0.004], 0.05, 0.012, { n: [0, 0, 1], tone: [0.9, 0.84, 0.7] });
      for (let i = 0; i < 8; i++) {
        const u = -3.64 + i * 1.04;
        f.block('hull', [u, 1.98, 0.004], [0.88, 0.86, 0.03], FLAT, { bevel: 0.01, tone: tint(ALU, 0.95) });
        f.within([u, 1.98, 0.0205], FLAT, () => f.pane('dead', [[-0.385, -0.375], [0.385, -0.375], [0.385, 0.375], [-0.385, 0.375]]));
        f.plank('hull', [u - 0.4, 2.02, 0.022], [u + 0.4, 2.02, 0.022], 0.035, 0.012, { n: [0, 0, 1], tone: tint(ALU, 0.95) });
        dab(f, [u, 1.585, 0.03], 0.84, 0.04, 0.05);
      }
      for (const k of [-1, 1]) {
        const u = k * 4.95;
        f.block('hull', [u, 1.56, 0.002], [0.94, 1.94, 0.02], FLAT, { bevel: 0.006, tone: [0.3, 0.31, 0.32] });
        for (const e of [-1, 1]) { f.block('hull', [u + e * 0.222, 1.55, 0.016], [0.43, 1.86, 0.02], FLAT, { bevel: 0.006, tone: CREAM }); f.within([u + e * 0.222, 1.98, 0.0275], FLAT, () => f.pane('dead', [[-0.14, -0.38], [0.14, -0.38], [0.14, 0.38], [-0.14, 0.38]])); }
        f.block('steel', [u, 0.52, 0.02], [0.9, 0.05, 0.26], FLAT, { bevel: 0.01, tone: 1.5 }); for (const e of [-1, 1]) f.plank('steel', [u + e * 0.38, 0.5, 0.02], [u + e * 0.38, 0.72, -0.06], 0.04, 0.02, { tone: 1.3 });
        f.tube('brushed', [[u - 0.56, 1.1, 0.0], [u - 0.56, 1.1, 0.05], [u - 0.56, 1.9, 0.05], [u - 0.56, 1.9, 0]], 0.012, 6);
      }
      f.block('hull', [4.22, 2.52, 0.006], [0.36, 0.13, 0.014], FLAT, { bevel: 0.003, tone: PALE }); write(f, 'ワンマン', [4.22, 2.52, 0.014], 0.075, { tone: [0.6, 0.07, 0.05] });
      f.block('hull', [0.52, 1.44, 0.012], [0.96, 0.17, 0.014], FLAT, { bevel: 0.003, tone: PALE }); write(f, '普通 黒野', [0.52, 1.44, 0.02], 0.12, { tone: 0.05 });
    });
    // both ends: a door between two windows, lamps over it, a plate, hoses, the coupler, a skirt that pushes snow
    for (const s of [-1, 1]) f.within([s * H, y0, 0], [0, (s * Math.PI) / 2, 0], () => {
      const W = B - R;
      f.slab('hull', [[-W + 0.03, 0.62], [W - 0.03, 0.62], [W, 1.32], [-W, 1.32]], 0.03, { tone: RUST, z: 0.001 });
      f.slab('hull', [[-W, 1.32], [W, 1.32], [W, 2.6], [W - 0.12, 2.86], [W - 0.45, 3.06], [0, 3.16], [-W + 0.45, 3.06], [-W + 0.12, 2.86], [-W, 2.6]], 0.03, { tone: CREAM, z: 0.001 });
      f.block('hull', [0, 1.72, 0.01], [0.74, 1.98, 0.03], FLAT, { bevel: 0.01, tone: tint(CREAM, 0.94) });
      for (const [u, a] of [[-0.68, 0.5], [0, 0.44], [0.68, 0.5]]) { f.block('hull', [u, 2.1, 0.022], [a, 0.74, 0.03], FLAT, { bevel: 0.012, tone: [0.16, 0.17, 0.18] }); f.within([u, 2.1, 0.0385], FLAT, () => f.pane('dead', [[-a / 2 + 0.035, -0.33], [a / 2 - 0.035, -0.33], [a / 2 - 0.035, 0.33], [-a / 2 + 0.035, 0.33]])); }
      f.tube('rubber', [[0.52, 1.75, 0.05], [0.72, 2.02, 0.055]], 0.007, 5); f.tube('rubber', [[-0.84, 1.75, 0.05], [-0.64, 2.02, 0.055]], 0.007, 5);
      for (const u of [-0.24, 0.24]) { f.tube('hull', [[u, 2.88, -0.02], [u, 2.88, 0.07]], 0.115, 18, { tone: [0.3, 0.31, 0.32], capTone: 0.5 }); f.tube('leafplastic', [[u, 2.88, 0.06], [u, 2.88, 0.078]], 0.092, 18, { tone: [1.25, 1.2, 1.0] }); }
      for (const u of [-0.78, 0.78]) { f.tube('hull', [[u, 1.12, -0.01], [u, 1.12, 0.045]], 0.075, 14, { tone: [0.3, 0.31, 0.32] }); f.tube('leafplastic', [[u, 1.12, 0.04], [u, 1.12, 0.054]], 0.058, 14, { tone: [0.6, 0.05, 0.04] }); }
      f.block('hull', [0, 1.12, 0.03], [0.5, 0.2, 0.014], FLAT, { bevel: 0.003, tone: PALE }); write(f, '黒野線', [0, 1.12, 0.0385], 0.15, { tone: [0.05, 0.12, 0.4] });
      f.block('iron', [0, 0.52, 0.18], [0.2, 0.22, 0.46], FLAT, { bevel: 0.03, tone: 1.3 }); f.block('iron', [0.04, 0.52, 0.42], [0.24, 0.3, 0.12], FLAT, { bevel: 0.04, tone: 1.4 });
      for (const u of [-0.42, 0.42]) f.tube('rubber', [[u, 0.62, 0.0], [u, 0.5, 0.12], [u, 0.3, 0.12], [u * 0.92, 0.26, 0.02]], 0.024, 8);
      for (const u of [-1, 1]) f.plank('iron', [0, 0.17, 0.26], [u * 1.12, 0.17, 0.02], 0.42, 0.03, { n: [u * 0.24, 0.12, 1], tone: [0.5, 0.5, 0.52] });
      dab(f, [0, 0.4, 0.22], 1.7, 0.16, 0.08);
    });
    // what hangs under its floor, the wheels in the snow
    for (const [u, a, h, k] of [[-1.7, 1.5, 0.44, 0.7], [0.3, 1.2, 0.36, 0.76], [2.0, 1.0, 0.46, 0.7]]) for (const s of [-1, 1]) f.block('iron', [u * s, y0 + 0.5 - h / 2 + 0.06, s * k], [a, h, 0.7], FLAT, { bevel: 0.04, tone: 1.1 });
    for (const u of [-4.4, 4.4]) { for (const e of [-0.95, 0.95]) for (const s of [-1, 1]) { f.tube('steel', [[u + e, y0 + 0.4, s * 0.46], [u + e, y0 + 0.4, s * 0.58]], 0.41, 26, { tone: 1.0, capTone: 0.8 }); f.block('iron', [u + e, y0 + 0.42, s * 0.72], [0.26, 0.26, 0.24], FLAT, { bevel: 0.04, tone: 1.3 }); } for (const s of [-1, 1]) f.plank('iron', [u - 1.25, y0 + 0.5, s * 0.72], [u + 1.25, y0 + 0.5, s * 0.72], 0.1, 0.2, { n: [0, 0, 1], tone: 1.2 }); f.block('iron', [u, y0 + 0.5, 0], [0.5, 0.2, 1.5], FLAT, { bevel: 0.03, tone: 1.1 }); }
    // its roof: vents, two exhausts, the snow of many weeks
    for (const u of [-4, -2, 0, 2, 4]) f.block('hull', [u, y0 + 3.36, 0], [0.62, 0.2, 0.5], FLAT, { bevel: 0.06, tone: [0.42, 0.43, 0.44] });
    for (const [u, k] of [[-0.95, 0.45], [1.05, -0.45]]) f.tube('iron', [[u, y0 + 3.14, k], [u, y0 + 3.62, k]], 0.06, 12, { tone: 0.9, capTone: 0.3 });
    f.sheet('snow', (u, v) => { const [a, b] = [2 * u - 1, 2 * v - 1]; const e = Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 12)) * Math.sqrt(Math.max(0, 1 - Math.abs(b) ** 6)); const z = b * (B - 0.2); return [a * (H - 0.16), y0 + 3.31 - 0.42 * (Math.abs(z) / B) ** 2.6 - 0.05 + e * (0.32 + 0.16 * f.lump(u * 9, v * 2)), z]; }, 60, 16, { w: l, d: w, flip: false });
    drift(f, [0.4, -0.06, -B - 0.5], l + 1.6, 2.6, 1.15, 0.02);
    drift(f, [H + 0.75, -0.06, 0.1], 2.6, 1.8, 0.5, Math.PI / 2);
  });
}

// the board that says where you are, and where you could have gone
function nameBoard(f, x, z, turn) {
  f.within([x, STAGE.h, z], [0, turn, 0], () => {
    for (const k of [-1, 1]) f.plank('steel', [k * 0.62, -0.02, -0.03], [k * 0.62, 2.0, -0.03], 0.07, 0.07, { tone: 1.5 });
    f.block('hull', [0, 1.5, 0], [1.42, 0.92, 0.07], FLAT, { bevel: 0.012, tone: PALE });
    for (const back of [0, 1]) f.within([0, 1.5, 0], [0, back * Math.PI, 0], () => f.within([0, 0, 0.036], FLAT, () => {
      f.slab('hull', [[-0.71, -0.235], [0.71, -0.235], [0.71, -0.165], [-0.71, -0.165]], 0.004, { z: 0.003, tone: [0.5, 0.06, 0.05], spread: 0 });
      write(f, 'くろの', [0, 0.2, 0.004], 0.3, { tone: 0.04, gap: 1.15 }); write(f, '黒野', [0, -0.045, 0.004], 0.14, { tone: 0.04 });
      const w = back ? -1 : 1;
      write(f, 'しずみ', [-0.42 * w, -0.32, 0.004], 0.115, { tone: 0.05 }); write(f, 'とうがはら', [0.42 * w, -0.32, 0.004], 0.1, { tone: 0.05, room: 0.5 });
    }));
    dab(f, [0, 1.965, 0], 1.4, 0.08, 0.09);
  });
}
// a lamp on a post, the name of the place down its side, white on dark blue
function post(f, x, z, lit) {
  f.within([x, STAGE.h, z], FLAT, () => {
    f.block('concrete', [0, 0.05, 0], [0.32, 0.16, 0.32], FLAT, { bevel: 0.02 });
    f.plank('dark', [0, 0.1, 0], [0, 3.5, 0], 0.15, 0.15, { tone: 1.3 });
    f.tube('iron', [[0, 3.3, 0], [0, 3.52, -0.2], [0, 3.58, -0.55], [0, 3.5, -0.66]], 0.024, 8, { tone: 1.4 });
    f.tube('hull', [[0, 3.53, -0.66], [0, 3.49, -0.66], [0, 3.36, -0.66]], [0.03, 0.09, 0.26], 20, { tone: [0.16, 0.3, 0.26], capTone: 1.6 });
    f.tube(lit ? 'glow:porch' : 'leafplastic', [[0, 3.37, -0.66], [0, 3.31, -0.66], [0, 3.27, -0.66]], [0.05, 0.075, 0.03], 14, lit ? {} : { tone: 0.9 });
    if (lit) f.mark('light', [0, 3.1, -0.66], { colour: 'porch', power: 9, reach: 12, night: true });
    f.block('hull', [0, 1.78, 0.088], [0.17, 0.78, 0.02], FLAT, { bevel: 0.004, tone: NAVY }); write(f, 'くろの', [0, 1.78, 0.0995], 0.145, { down: true, tone: PALE, gap: 1.5 });
    dab(f, [0, 3.56, -0.66], 0.4, 0.4, 0.08); dab(f, [0, 3.5, 0], 0.16, 0.16, 0.08);
  });
}
// a signal with an arm, down at danger, its lamp behind red glass
function signal(f, x, z, g) {
  f.within([x, g(x, z), z], FLAT, () => {
    f.block('concrete', [0, 0.05, 0], [0.6, 0.4, 0.6], FLAT, { bevel: 0.03 });
    f.tube('steel', [[0, 0, 0], [0, 6.1, 0]], [0.085, 0.055], 12, { tone: [2.4, 2.4, 2.3] });
    f.tube('steel', [[0, 6.1, 0], [0, 6.24, 0], [0, 6.42, 0]], [0.055, 0.075, 0.008], 12, { tone: 1.2 });
    f.within([0, 5.55, 0.08], FLAT, () => {
      f.plank('hull', [0.1, 0, 0], [1.25, 0, 0], 0.24, 0.02, { n: [0, 0, 1], tone: [0.62, 0.07, 0.05] });
      f.plank('hull', [0.94, 0, 0.012], [1.06, 0, 0.012], 0.24, 0.004, { n: [0, 0, 1], tone: PALE });
      f.block('iron', [-0.06, 0, 0], [0.42, 0.3, 0.03], FLAT, { bevel: 0.02, tone: 1.2 });
      f.tube('glow:red', [[-0.16, 0, 0.012], [-0.16, 0, 0.03]], 0.085, 18);
      f.mark('light', [-0.16, 0, 0.5], { colour: 'red', power: 2, reach: 8, night: true });
      dab(f, [0.68, 0.12, 0], 1.1, 0.04, 0.05);
    });
    for (const k of [-1, 1]) f.tube('steel', [[k * 0.14, 0.1, -0.22], [k * 0.14, 5.3, -0.14]], 0.014, 6, { tone: 1.5 });
    for (let y = 0.4; y < 5.2; y += 0.34) f.tube('steel', [[-0.14, y, mix(-0.22, -0.14, y / 5.3)], [0.14, y, mix(-0.22, -0.14, y / 5.3)]], 0.01, 6, { tone: 1.5 });
    for (const y of [1.2, 3.2, 5.1]) for (const k of [-1, 1]) f.tube('steel', [[k * 0.14, y, mix(-0.22, -0.14, y / 5.3)], [0, y, 0]], 0.01, 6, { tone: 1.4 });
    wire(f, [0.06, 5.4, 0.06], [0.1, 0.3, 0.1], 0, 0.006, 'steel');
    f.block('iron', [0.12, 0.34, 0.12], [0.2, 0.3, 0.2], FLAT, { bevel: 0.02, tone: 1.3 });
  });
}
// a bench of slats against the station's back wall
function bench(f, x, z, turn) {
  f.within([x, STAGE.h, z], [0, turn, 0], () => {
    for (const k of [-0.72, 0, 0.72]) { f.plank('dark', [k, 0, -0.2], [k * 1.0, 0.86, -0.26], 0.06, 0.06, { tone: 1.3 }); f.plank('dark', [k, 0, 0.16], [k, 0.43, 0.16], 0.06, 0.06, { tone: 1.3 }); f.plank('dark', [k, 0.4, -0.22], [k, 0.4, 0.2], 0.05, 0.05, { tone: 1.3 }); }
    for (const q of [-0.14, 0, 0.14]) f.plank('wood', [-0.86, 0.445, q], [0.86, 0.445, q], 0.12, 0.03, { tone: [0.6, 0.86, 1.0] });
    for (const y of [0.62, 0.78]) f.plank('wood', [-0.86, y, -0.21 - (y - 0.6) * 0.1], [0.86, y, -0.21 - (y - 0.6) * 0.1], 0.12, 0.026, { n: [0, 0, 1], tone: [0.6, 0.86, 1.0] });
    dab(f, [0, 0.47, 0], 1.6, 0.38, 0.1);
  });
}
// all of it behind the station house, in the yard's metres
export function terminus(f, g = () => 0) {
  platform(f);
  rails(f);
  railcar(f);
  nameBoard(f, 5.4, -6.1, Math.PI);
  post(f, -7.4, -5.95, true); post(f, 7.6, -5.95, true); post(f, 1.9, -5.95, false);
  signal(f, 11.2, -8.2, g);
  bench(f, -5.1, -6.0, Math.PI);
}
export const HALT_SOLIDS = [
  // the platform's sides hold whoever stands below it
  [(STAGE.x[0] + STAGE.x[1]) / 2, STAGE.z[0] + 0.1, STAGE.x[1] - STAGE.x[0], 0.2, 0, { under: STAGE.h - 0.2 }], [(STAGE.x[0] + STAGE.x[1]) / 2, STAGE.z[1] - 0.1, STAGE.x[1] - STAGE.x[0], 0.2, 0, { under: STAGE.h - 0.2 }],
  [CAR.x, TRACK.z, CAR.l, CAR.w], [TRACK.x[1] + 0.5, TRACK.z, 1.5, 2], [5.4, -6.1, 1.4, 0.2], [-7.4, -5.95, 0.3, 0.3], [7.6, -5.95, 0.3, 0.3], [1.9, -5.95, 0.3, 0.3], [11.2, -8.2, 0.5, 0.5], [-5.1, -6.0, 1.8, 0.5], [TRACK.x[0] + 1.4, TRACK.z, 2.2, 2.4],
];
