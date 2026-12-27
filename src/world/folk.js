// Things of the village: what a small station keeps, what is carried and beaten at the feast, what stands on a shelf for the new year, what is worn in deep snow

import { write } from './kanji.js';
import { strawRope } from './street.js';

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const tint = (t, k) => (Array.isArray(t) ? t.map((v) => v * k) : t * k);
const bk = (f, kind, p, s, tone = 1, o = {}) => f.block(kind, p, s, o.rot ?? FLAT, { bevel: Math.min(0.012, 0.22 * Math.min(...s)), tone, ...o });
const ring = (r, n = 18) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((i / n) * TAU), r * Math.sin((i / n) * TAU)]);
const PALE = [1.26, 1.24, 1.16];
const WOOD = [1.05, 0.78, 0.52];
const TEAK = [0.72, 0.42, 0.26];
const STRAW = [1.15, 1.75, 2.7];
const RED = [0.72, 0.07, 0.05];
const GOLD = [1.5, 1.3, 0.9];

export const FOLK = {
  // a long bench of the waiting room, sat smooth; both: a back between two seats
  depotbench(f, { both = false }) {
    const seat = (s) => { for (let i = 0; i < 4; i++) f.plank('wood', [-1, 0.42 + (i === 3 ? 0.012 : 0), s * (0.02 + i * 0.105)], [1, 0.42 + (i === 3 ? 0.012 : 0), s * (0.02 + i * 0.105)], 0.098, 0.03, { tone: tint(WOOD, 0.95) }); };
    f.within([0, 0, both ? 0 : -0.18], FLAT, () => {
      for (const s of both ? [1, -1] : [1]) {
        seat(s);
        for (const x of [-0.9, 0, 0.9]) { f.plank('wood', [x, 0, s * 0.32], [x, 0.41, s * 0.32], 0.07, 0.05, { tone: TEAK }); f.plank('wood', [x, 0.37, s * -0.02], [x, 0.37, s * 0.37], 0.05, 0.06, { tone: TEAK }); }
      }
      for (const x of [-0.9, 0, 0.9]) f.plank('wood', [x, 0, -0.03], [x, 0.9, -0.05], 0.07, 0.05, { tone: TEAK });
      for (const y of [0.56, 0.68, 0.8]) f.plank('wood', [-1, y, -0.012], [1, y, -0.012], 0.095, 0.024, { n: [0, 0, 1], tone: tint(WOOD, 0.95) });
      if (both) for (const y of [0.56, 0.68, 0.8]) f.plank('wood', [-1, y, -0.068], [1, y, -0.068], 0.095, 0.024, { n: [0, 0, 1], tone: tint(WOOD, 0.95) });
    });
  },
  // the levers that worked the points and the signal, each with its plate
  leverframe(f) {
    bk(f, 'iron', [0, 0.1, 0], [1.02, 0.2, 0.42], 1.2);
    bk(f, 'steel', [0, 0.215, 0], [1.02, 0.03, 0.44], 1.1);
    for (let i = 0; i < 5; i++) f.within([-0.38 + i * 0.19, 0.2, 0], [i === 1 ? 0.3 : -0.16, 0, 0], () => {
      f.plank('steel', [0, -0.03, 0], [0, 0.86, 0], 0.05, 0.018, { n: [0, 0, 1], tone: 1.3 });
      f.plank('hull', [0, 0.36, 0], [0, 0.78, 0], 0.056, 0.024, { n: [0, 0, 1], tone: [RED, [0.1, 0.2, 0.5], [0.08, 0.09, 0.1], [0.95, 0.94, 0.88], RED][i] });
      f.tube('brushed', [[0, 0.84, 0], [0, 1.02, 0]], 0.016, 9); f.tube('brushed', [[0.022, 0.8, 0.012], [0.028, 0.99, 0.012]], 0.006, 6);
      bk(f, 'brass', [0, 0.3, 0.014], [0.07, 0.05, 0.006], 1);
    });
  },
  // the red box that let one train at a time onto the line: its bell, its slot, two brass tablets in their hoops
  tokenbox(f) {
    bk(f, 'dark', [0, 0.36, 0], [0.5, 0.72, 0.4], 1.2);
    bk(f, 'hull', [0, 0.98, 0], [0.42, 0.54, 0.32], RED);
    bk(f, 'hull', [0, 1.27, 0], [0.46, 0.05, 0.36], tint(RED, 0.8));
    f.tube('brass', [[-0.09, 1.3, 0], [-0.09, 1.35, 0], [-0.09, 1.38, 0]], [0.07, 0.055, 0.01], 18, { tone: 1.1 }); f.tube('brass', [[0.1, 1.3, 0], [0.1, 1.35, 0], [0.1, 1.38, 0]], [0.07, 0.055, 0.01], 18, { tone: 1.1 });
    f.tube('leafplastic', [[0, 1.1, 0.158], [0, 1.1, 0.172]], 0.075, 20, { tone: PALE }); f.plank('void', [0, 1.1, 0.174], [0.035, 1.14, 0.174], 0.008, 0.002, { n: [0, 0, 1] });
    f.tube('brass', [[0, 0.9, 0.158], [0, 0.9, 0.18]], 0.05, 18); bk(f, 'void', [0, 0.9, 0.181], [0.06, 0.012, 0.002]);
    write(f, '通票', [0, 0.785, 0.1625], 0.075, { tone: GOLD }); write(f, '閉塞', [0, 0.56, 0.2025], 0.07, { tone: [0.95, 0.9, 0.7] });
    f.within([0.255, 0.62, 0.06], [0, T, 0], () => { for (const [x, d] of [[-0.05, 0], [0.09, 0.012]]) { f.tube('rubber', ring(0.12, 20).map(([a, b]) => [x + a, b - 0.14, 0.01 + d]), 0.008, 6, { cap: false, tone: 1.6 }); f.tube('brass', [[x, -0.3, 0.004 + d], [x, -0.3, 0.016 + d]], 0.045, 16); } f.tube('iron', [[0.02, -0.02, 0], [0.02, -0.02, 0.05]], 0.006, 6, { tone: 1.4 }); });
  },
  // the god's carriage: a little shrine lacquered black and gold on two long poles, a phoenix on its roof, red cords round it
  mikoshi(f) {
    const L = { tone: [0.16, 0.1, 0.09] };
    for (const [x, z] of [[-0.42, -0.55], [0.42, -0.55], [-0.42, 0.55], [0.42, 0.55]]) { for (const s of [-1, 1]) f.plank('wood', [x + s * 0.14, 0, z], [x - s * 0.08, 0.5, z], 0.06, 0.05, { tone: WOOD }); }
    for (const z of [-0.55, 0.55]) f.plank('wood', [-0.72, 0.5, z], [0.72, 0.5, z], 0.09, 0.07, { tone: WOOD });
    for (const k of [-1, 1]) { f.tube('wood', [[k * 0.36, 0.585, -1.15], [k * 0.36, 0.585, 1.15]], 0.045, 14, { tone: [1.2, 0.92, 0.62] }); for (const z of [-1.12, 1.12]) f.tube('brass', [[k * 0.36, 0.585, z - 0.04 * Math.sign(z)], [k * 0.36, 0.585, z + 0.05 * Math.sign(z)]], 0.049, 14); }
    bk(f, 'leafplastic', [0, 0.7, 0], [0.94, 0.14, 0.94], 1, L); bk(f, 'brass', [0, 0.775, 0], [0.97, 0.02, 0.97], 1);
    bk(f, 'leafplastic', [0, 0.84, 0], [0.74, 0.12, 0.74], 1, L); bk(f, 'brass', [0, 0.905, 0], [0.77, 0.018, 0.77], 1);
    // small red gates and a rail round its floor
    for (let k = 0; k < 4; k++) f.within([0, 0.78, 0], [0, k * T, 0], () => {
      for (const y of [0.05, 0.1]) f.plank('leafplastic', [-0.44, y, 0.44], [0.44, y, 0.44], 0.014, 0.014, { n: [0, 0, 1], tone: RED }); for (let i = 0; i <= 6; i++) f.plank('leafplastic', [mix(-0.44, 0.44, i / 6), 0, 0.44], [mix(-0.44, 0.44, i / 6), 0.13, 0.44], 0.018, 0.018, { tone: RED });
      // its walls: gold doors between posts
      bk(f, 'brass', [0, 0.36, 0.243], [0.4, 0.44, 0.012], 0.9); for (const x of [-0.1, 0.1]) { bk(f, 'leafplastic', [x, 0.36, 0.252], [0.17, 0.4, 0.01], 1, L); bk(f, 'brass', [x, 0.42, 0.2585], [0.1, 0.1, 0.004], 1.1); }
      f.tube('leafplastic', [[-0.25, 0.12, 0.25], [-0.25, 0.64, 0.25]], 0.025, 10, { tone: [0.62, 0.07, 0.05] });
      for (const y of [0.6, 0.64]) f.plank('brass', [-0.29 - (y - 0.6), y, 0.27 + (y - 0.6)], [0.29 + (y - 0.6), y, 0.27 + (y - 0.6)], 0.03, 0.05, { n: [0, 0, 1], tone: 1 });
      // tassels of red cord from each corner of the roof, a mirror and small bells along its edge
      f.tube('cloth', [[-0.55, 0.72, 0.55], [-0.52, 0.45, 0.54], [-0.4, 0.2, 0.47]], 0.014, 7, { tone: RED }); f.tube('cloth', [[-0.52, 0.47, 0.54], [-0.52, 0.42, 0.54], [-0.52, 0.28, 0.54]], [0.018, 0.036, 0.03], 9, { tone: RED });
      for (const x of [-0.25, 0, 0.25]) { f.tube('brass', [[x, 0.7, 0.53], [x, 0.63, 0.53]], 0.003, 4); f.stone('brass', [x, 0.61, 0.53], [0.036, 0.036, 0.036], FLAT, { round: 1, rough: 0, n: 3, tone: 1.1 }); }
    });
    bk(f, 'leafplastic', [0, 1.19, 0], [0.47, 0.6, 0.47], 1, L);
    // the roof, swept up at its corners, gilded along its edges
    const eave = (u, v) => { const k = Math.min(3, Math.floor(u * 4)); const s = 2 * (u * 4 - k) - 1; const q = (1 - v) ** 0.75 * (0.58 + 0.04 * Math.abs(s) ** 3) + 0.05; const [px, pz] = [[s * q, q], [q, -s * q], [-s * q, -q], [-q, s * q]][k]; return [px, 1.47 + 0.34 * v ** 1.25 + 0.07 * Math.abs(s) ** 3 * (1 - v), pz]; };
    f.sheet('leafplastic', eave, 48, 12, { w: 4.6, d: 0.7, ...L, flip: true, spread: 0 });
    f.sheet('leafplastic', (u, v) => { const [x, y, z] = eave(u, v); const k = Math.min(1, v * 8); return [x * (1 - 0.015 * k), y - 0.035 * k, z * (1 - 0.015 * k)]; }, 48, 10, { w: 4.6, d: 0.5, tone: RED, spread: 0 });
    f.tube('brass', Array.from({ length: 49 }, (_, i) => { const [x, y, z] = eave(Math.min(0.9999, i / 48), 0); return [x, y - 0.018, z]; }), 0.017, 6, { cap: false, tone: 1.05 });
    for (let k = 0; k < 4; k++) f.tube('brass', Array.from({ length: 8 }, (_, i) => { const [x, y, z] = eave((k + 0.0001) / 4, i / 7); return [x, y + 0.012, z]; }), 0.016, 7, { tone: 1.05 });
    bk(f, 'brass', [0, 1.82, 0], [0.13, 0.06, 0.13], 1);
    // the bird, wings up, a bell in its beak
    f.stone('brass', [0, 1.92, 0], [0.09, 0.11, 0.17], [-0.3, 0, 0], { round: 1, rough: 0, n: 5, tone: 1.15 }); f.tube('brass', [[0, 1.95, 0.05], [0, 2.02, 0.09], [0, 2.07, 0.07], [0, 2.07, 0.12]], [0.026, 0.018, 0.022, 0.003], 8, { tone: 1.15 });
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) f.plank('brass', [k * 0.03, 1.94, -0.01 - i * 0.015], [k * (0.2 - i * 0.02), 2.05 - i * 0.035, -0.05 - i * 0.03], 0.045, 0.006, { n: [0, 0.2, 1], tone: 1.1 });
    for (let i = -2; i <= 2; i++) f.tube('brass', [[0, 1.91, -0.07], [i * 0.04, 2.02, -0.15], [i * 0.07, 2.08, -0.13]], [0.012, 0.01, 0.004], 6, { tone: 1.1 });
    strawRope(f, [-0.44, 1.02, 0.47], [0.44, 1.02, 0.47], 0.05, 0.016, { n: 3 });
  },
  // the big drum on its stand, struck with two sticks: its skins tacked down, three commas painted on them
  taiko(f) {
    const [R, D] = [0.44, 0.62];
    for (const z of [-0.2, 0.2]) { for (const k of [-1, 1]) f.plank('wood', [k * 0.5, 0, z], [k * 0.3, 0.82, z], 0.09, 0.07, { n: [0, 0, 1], tone: TEAK }); f.plank('wood', [-0.46, 0.24, z], [0.46, 0.24, z], 0.08, 0.05, { n: [0, 0, 1], tone: TEAK }); f.plank('wood', [-0.34, 0.6, z], [0.34, 0.6, z], 0.1, 0.06, { n: [0, 0, 1], tone: TEAK }); }
    for (const k of [-1, 1]) f.plank('wood', [k * 0.45, 0.2, -0.26], [k * 0.45, 0.2, 0.26], 0.07, 0.06, { tone: TEAK });
    f.within([0, 1.06, 0], FLAT, () => {
      f.tube('wood', Array.from({ length: 11 }, (_, i) => [0, 0, mix(-D / 2, D / 2, i / 10)]), Array.from({ length: 11 }, (_, i) => R * (1 + 0.14 * Math.sin((i / 10) * Math.PI))), 34, { cap: false, tone: [0.86, 0.36, 0.2] });
      for (const s of [-1, 1]) f.within(FLAT, [0, s > 0 ? 0 : Math.PI, 0], () => {
        f.tube('leafplastic', [[0, 0, D / 2 - 0.05], [0, 0, D / 2 + 0.004]], R + 0.012, 34, { tone: [1.12, 1.0, 0.76] });
        for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; f.stone('iron', [(R + 0.014) * Math.cos(a), (R + 0.014) * Math.sin(a), D / 2 - 0.025], [0.026, 0.026, 0.026], FLAT, { round: 1, rough: 0, n: 2, tone: 1.2 }); }
        for (let i = 0; i < 3; i++) f.within([0, 0, D / 2 + 0.0055], [0, 0, (i / 3) * TAU], () => { const pts = Array.from({ length: 15 }, (_, j) => { const a = (j / 14) * 2.6; const q = 0.15 + 0.012 * j / 14; return [q * Math.cos(a) - 0.02, q * Math.sin(a) - 0.02, 0]; }); f.sheet('void', (u, v) => { const j = u * 14; const p = pts[Math.min(14, Math.round(j))]; const a = u * 2.6; const wide = 0.062 * (1 - u) ** 0.7; return [p[0] + (v - 0.5) * 2 * wide * Math.cos(a), p[1] + (v - 0.5) * 2 * wide * Math.sin(a), 0]; }, 14, 2, { w: 0.4, d: 0.1, flip: false, both: true, spread: 0 }); });
      });
      for (const k of [-1, 1]) f.tube('iron', ring(0.06, 14).map(([a, b]) => [k * (R * 1.14 + 0.05), b - 0.02, a]), 0.009, 6, { cap: false, tone: 1.3 });
    });
    for (const x of [-0.07, 0.05]) f.tube('wood', [[x, 0.275, 0.24], [x + 0.03, 0.29, -0.24]], 0.016, 9, { tone: [1.3, 1.02, 0.7] });
  },
  // a long chest with iron at its corners, a pole through its handles
  nagamochi(f, { n = 0 }) {
    const tone = n ? [0.56, 0.2, 0.13] : [0.42, 0.28, 0.2];
    bk(f, 'wood', [0, 0.36, 0], [1.4, 0.56, 0.52], tone); bk(f, 'wood', [0, 0.67, 0], [1.46, 0.07, 0.58], tint(tone, 0.9)); for (const x of [-0.55, 0.55]) bk(f, 'wood', [x, 0.045, 0], [0.1, 0.09, 0.56], tint(tone, 0.8));
    for (const x of [-0.68, 0, 0.68]) bk(f, 'iron', [x, 0.37, 0.263], [0.07, 0.56, 0.006], 1.3); for (const y of [0.13, 0.56]) bk(f, 'iron', [0, y, 0.264], [1.4, 0.03, 0.005], 1.3);
    f.tube('iron', [[0, 0.5, 0.268], [0, 0.5, 0.282]], 0.05, 16, { tone: 1.5 }); write(f, n ? '祭' : '黒野消防団', [0.36 - (n ? 0.02 : 0), 0.33, 0.2665], n ? 0.24 : 0.075, { tone: n ? GOLD : [0.85, 0.8, 0.66] });
    for (const x of [-0.62, 0.62]) f.tube('iron', [[x, 0.7, -0.07], [x, 0.82, -0.05], [x, 0.82, 0.05], [x, 0.7, 0.07]], 0.011, 7, { tone: 1.4 });
    f.tube('wood', [[-0.74, 0.785, 0], [0.74, 0.785, 0]], 0.03, 10, { tone: WOOD });
  },
  // the firemen's standard: a pole, white strips hanging all round under the town's sign
  matoi(f) {
    bk(f, 'dark', [0, 0.05, 0], [0.42, 0.1, 0.42], 1.2); f.tube('leafplastic', [[0, 0.08, 0], [0, 2.25, 0]], 0.022, 12, { tone: [0.12, 0.08, 0.07] });
    f.tube('leafplastic', [[0, 1.72, 0], [0, 1.76, 0]], 0.13, 24, { tone: [0.12, 0.08, 0.07] });
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; f.within([0.135 * Math.sin(a), 1.745, 0.135 * Math.cos(a)], [0, a, 0], () => f.sheet('linen', (u, v) => [(u - 0.5) * 0.032, -0.72 * v, 0.004 + 0.05 * Math.sin(v * 2.4) + 0.008 * Math.sin(v * 9 + i)], 1, 9, { w: 0.03, d: 0.7, tone: i % 13 === 0 ? [1.5, 0.3, 0.22] : 1.5 })); }
    f.tube('leafplastic', [[0, 1.78, 0], [0, 1.86, 0], [0, 1.98, 0], [0, 2.1, 0], [0, 2.18, 0]], [0.03, 0.13, 0.165, 0.13, 0.03], 24, { tone: PALE }); for (const k of [0, 1]) f.within([0, 1.98, 0], [0, k * Math.PI, 0], () => write(f, '黒', [0, 0, 0.1655], 0.19, { tone: 0.04 }));
    for (const v of [2.22, 2.3]) f.tube('brass', [[0, v - 0.03, 0], [0, v, 0], [0, v + 0.03, 0]], [0.02, 0.034, 0.006], 12);
  },
};

export const FOLK_WALLS = {
  // the window tickets were sold at: a wooden frame, panes with a round hole to speak through, a brass tray worn hollow
  ticketwin(f) {
    bk(f, 'wood', [0, 0, 0.01], [1.2, 0.98, 0.02], [0.96, 0.9, 0.78]);
    for (const [x, y, w, h] of [[-0.6, 0, 0.07, 1.04], [0.6, 0, 0.07, 1.04], [0, 0.5, 1.27, 0.08], [0, -0.42, 1.27, 0.06], [0, 0.03, 0.05, 0.92]]) bk(f, 'wood', [x, y, 0.035], [w, h, 0.06], TEAK);
    for (const k of [-1, 1]) { bk(f, 'leafplastic', [k * 0.3, 0.05, 0.024], [0.5, 0.82, 0.006], [0.2, 0.26, 0.26], { bevel: 0.001 }); f.tube('brass', ring(0.075, 22).map(([a, b]) => [k * 0.3 + a, 0.1 + b, 0.03]), 0.009, 6, { cap: false }); f.tube('void', [[k * 0.3, 0.1, 0.026], [k * 0.3, 0.1, 0.0285]], 0.07, 20); }
    f.block('wood', [0, -0.47, 0.13], [1.34, 0.045, 0.26], FLAT, { bevel: 0.012, tone: tint(WOOD, 0.9) }); for (const x of [-0.5, 0.5]) f.plank('wood', [x, -0.7, 0.02], [x, -0.49, 0.2], 0.05, 0.04, { n: [0, 1, -1], tone: TEAK });
    f.tube('brass', [[0.3, -0.447, 0.13], [0.3, -0.438, 0.13]], 0.1, 22); f.tube('void', [[0.3, -0.4395, 0.13], [0.3, -0.4372, 0.13]], 0.07, 20, { tone: 3 });
    bk(f, 'leafplastic', [0, 0.62, 0.02], [0.66, 0.16, 0.03], [0.1, 0.2, 0.42]); write(f, '出札', [0, 0.62, 0.0365], 0.13, { gap: 1.5, tone: PALE });
    bk(f, 'leafplastic', [-0.3, -0.2, 0.031], [0.36, 0.13, 0.006], PALE, { bevel: 0.001 }); write(f, '当分の間 運休', [-0.3, -0.2, 0.035], 0.05, { room: 0.33, tone: [0.7, 0.06, 0.04] });
  },
  // the trains of a day, up and down, and a notice pasted over them
  timetable(f) {
    bk(f, 'wood', [0, 0, 0.012], [0.86, 1.02, 0.024], TEAK); bk(f, 'leafplastic', [0, 0, 0.026], [0.78, 0.94, 0.006], PALE, { bevel: 0.001 });
    bk(f, 'leafplastic', [0, 0.38, 0.0295], [0.74, 0.12, 0.002], [0.1, 0.2, 0.42], { bevel: 0.0004 }); write(f, '黒野駅 発車', [0, 0.38, 0.0315], 0.085, { room: 0.62, tone: PALE });
    write(f, '上り', [-0.19, 0.265, 0.0295], 0.062, { tone: [0.7, 0.06, 0.04] }); write(f, '下り', [0.19, 0.265, 0.0295], 0.062, { tone: [0.05, 0.16, 0.5] });
    bk(f, 'void', [0, -0.07, 0.0296], [0.004, 0.6, 0.001]);
    const times = [['6時12分', '6時48分'], ['7時35分', '8時20分'], ['12時04分', '13時10分'], ['16時41分', '17時25分'], ['19時02分', '20時36分']];
    times.forEach((row, i) => { const y = 0.19 - i * 0.098; row.forEach((t, k) => write(f, t, [k ? 0.19 : -0.19, y, 0.0295], 0.05, { room: 0.3, tone: 0.06 })); bk(f, 'void', [0, y - 0.048, 0.0296], [0.72, 0.002, 0.001]); });
    f.within([0.03, -0.34, 0.032], [0, 0, 0.05], () => { bk(f, 'linen', FLAT, [0.6, 0.2, 0.002], [1.6, 1.4, 0.8], { bevel: 0.0004 }); write(f, '積雪のため', [0, 0.045, 0.0022], 0.066, { room: 0.54, tone: [0.7, 0.05, 0.04] }); write(f, '全列車運休', [0, -0.045, 0.0022], 0.066, { room: 0.54, tone: [0.7, 0.05, 0.04] }); });
  },
  // the fares, station by station along the line
  faretable(f) {
    bk(f, 'wood', [0, 0, 0.012], [1.5, 0.52, 0.024], TEAK); bk(f, 'leafplastic', [0, 0, 0.026], [1.43, 0.45, 0.006], PALE, { bevel: 0.001 }); write(f, '運賃表', [-0.54, 0.155, 0.0295], 0.085, { tone: 0.05 });
    f.plank('hull', [-0.6, -0.03, 0.031], [0.6, -0.03, 0.031], 0.022, 0.003, { n: [0, 0, 1], tone: [0.5, 0.07, 0.05] });
    [['黒野', '−'], ['静水', '百二十'], ['塔ヶ原', '二百十'], ['南', '三百四十']].forEach(([name, fare], i) => { const x = -0.54 + i * 0.36; f.tube('hull', [[x, -0.03, 0.029], [x, -0.03, 0.036]], 0.026, 16, { tone: i ? PALE : [0.7, 0.06, 0.04] }); write(f, name, [x, 0.06, 0.0295], 0.068, { room: 0.3, tone: 0.05 }); if (i) write(f, `${fare}円`, [x, -0.125, 0.0295], 0.05, { room: 0.3, tone: [0.05, 0.12, 0.4] }); });
  },
  // the blackboard people left each other word on
  msgboard(f) {
    bk(f, 'wood', [0, 0, 0.012], [0.78, 0.92, 0.024], WOOD); bk(f, 'leafplastic', [0, -0.03, 0.026], [0.7, 0.78, 0.004], [0.05, 0.1, 0.075], { bevel: 0.001 }); write(f, '伝言板', [0, 0.41, 0.0245], 0.07, { gap: 1.2, tone: 0.05 });
    const C = [1.2, 1.2, 1.14];
    for (let i = 0; i < 4; i++) bk(f, 'leafplastic', [-0.17 + i * 0.17, -0.03, 0.0285], [0.003, 0.76, 0.001], tint(C, 0.6), { bevel: 0.0003 });
    [['先に行く', 0.255], ['灯籠横丁で待つ', 0.085], ['次の列車は春', -0.085]].forEach(([t, x], i) => write(f, t, [x, 0.02 - (i ? 0 : 0.05), 0.0285], 0.088, { down: true, brush: true, room: 0.7, tone: C }));
    f.block('wood', [0, -0.47, 0.05], [0.74, 0.02, 0.07], FLAT, { bevel: 0.004, tone: WOOD }); for (const [x, t] of [[-0.2, C], [-0.12, [1.2, 0.5, 0.45]], [0.05, C]]) f.tube('leafplastic', [[x, -0.453, 0.05], [x + 0.05, -0.453, 0.055]], 0.007, 7, { tone: t });
  },
  // the firemen's coats on a pole, their backs to you
  hanten(f) {
    f.tube('wood', [[-0.85, 0.12, 0.1], [0.85, 0.12, 0.1]], 0.016, 9, { tone: WOOD }); for (const x of [-0.78, 0.78]) f.tube('iron', [[x, 0.12, 0], [x, 0.12, 0.1]], 0.01, 6, { tone: 1.3 });
    for (const [i, x] of [-0.44, 0.44].entries()) f.within([x, 0.1, 0.1], FLAT, () => {
      const tone = i ? [0.5, 0.06, 0.05] : [0.07, 0.11, 0.26];
      f.sheet('cloth', (u, v) => { const s = 2 * u - 1; const w = Math.abs(s) > 0.5 && v > 0.42 ? 0.5 : 1; return [s * (v < 0.42 ? 0.39 : 0.39 * w) , 0.02 - v * 0.86, 0.03 + 0.014 * Math.sin(u * 17) * v]; }, 32, 24, { w: 0.78, d: 0.86, tone, both: true, skip: (u, v) => Math.abs(2 * u - 1) > 0.52 && v > 0.42 });
      f.sheet('cloth', (u, v) => [(u - 0.5) * 0.4, -0.76 + 0.09 * v, 0.047 + 0.014 * Math.sin((0.25 + u * 0.5) * 17)], 14, 2, { w: 0.4, d: 0.1, tone: [1.0, 0.98, 0.9], both: true });
      f.tube('linen', ring(0.145, 24).map(([a, b]) => [a, -0.3 + b, 0.05]), 0.009, 5, { cap: false, tone: 1.6 }); write(f, i ? '祭' : '消', [0, -0.3, 0.052], 0.2, { tone: [1.1, 1.08, 1.0] });
    });
  },
  // folded paper lanterns of the feast, hung in a row
  lanternrack(f) {
    f.plank('wood', [-0.7, 0.16, 0.05], [0.7, 0.16, 0.05], 0.06, 0.04, { n: [0, 1, 0], tone: WOOD }); for (const x of [-0.62, 0.62]) f.plank('wood', [x, 0.16, 0], [x, 0.16, 0.06], 0.05, 0.05, { n: [0, 1, 0], tone: WOOD });
    for (let i = 0; i < 4; i++) f.within([-0.48 + i * 0.32, 0.13, 0.1], [0, f.jit(0.2), 0], () => {
      f.tube('iron', [[0, 0.03, -0.03], [0, -0.03, 0]], 0.004, 5, { tone: 1.3 });
      f.tube('leafplastic', [[0, -0.03, 0], [0, -0.05, 0]], 0.055, 14, { tone: [0.1, 0.09, 0.09] }); f.tube('leafplastic', Array.from({ length: 13 }, (_, k) => [0, -0.05 - k * 0.026, 0]), Array.from({ length: 13 }, (_, k) => 0.062 + 0.036 * Math.sin((k / 12) * Math.PI) + (k % 2 ? 0.004 : 0)), 18, { cap: false, tone: [1.14, 1.06, 0.86] }); f.tube('leafplastic', [[0, -0.36, 0], [0, -0.385, 0]], 0.055, 14, { tone: [0.1, 0.09, 0.09] });
      write(f, i % 2 ? '祭' : '黒', [0, -0.205, 0.1035], 0.13, { tone: i % 2 ? [0.7, 0.05, 0.04] : 0.05 });
    });
  },
  // a shelf dressed for the new year: two rice cakes and a bitter orange on their stand, two turned dolls, a bear carved with a salmon in its mouth
  folkshelf(f) {
    f.plank('wood', [-0.42, 0, 0.1], [0.42, 0, 0.1], 0.19, 0.022, { tone: TEAK }); for (const x of [-0.32, 0.32]) f.plank('wood', [x, -0.13, 0.012], [x, -0.012, 0.13], 0.03, 0.02, { n: [0, 1, -1], tone: TEAK });
    f.within([-0.27, 0.011, 0.1], FLAT, () => {
      bk(f, 'wood', [0, 0.03, 0], [0.09, 0.06, 0.09], [1.4, 1.12, 0.8]); bk(f, 'wood', [0, 0.066, 0], [0.16, 0.012, 0.16], [1.4, 1.12, 0.8]); f.within([0, 0.074, 0], [0, 0.785, 0], () => bk(f, 'linen', FLAT, [0.15, 0.003, 0.15], 1.6, { bevel: 0.001 }));
      f.stone('leafplastic', [0, 0.1, 0], [0.13, 0.05, 0.13], FLAT, { round: 1, rough: 0.01, n: 6, tone: PALE }); f.stone('leafplastic', [0, 0.138, 0], [0.092, 0.04, 0.092], FLAT, { round: 1, rough: 0.01, n: 6, tone: PALE }); f.stone('ochre', [0, 0.176, 0], [0.048, 0.044, 0.048], FLAT, { round: 1, rough: 0.03, n: 4, tone: [2.2, 1.1, 0.25] }); f.stone('vine', [0.012, 0.2, 0], [0.04, 0.005, 0.018], [0, 0.4, 0.3], { round: 0.8, n: 2, tone: [0.4, 0.8, 0.4] });
    });
    for (const [x, h, t] of [[-0.07, 0.17, [0.72, 0.1, 0.08]], [0.02, 0.12, [0.2, 0.36, 0.3]]]) f.within([x, 0.011, 0.1], [0, 0.3 * x, 0], () => {
      f.tube('leafplastic', [[0, 0, 0], [0, h * 0.62, 0], [0, h * 0.68, 0]], [h * 0.13, h * 0.15, h * 0.07], 14, { tone: [1.1, 0.88, 0.58] }); f.tube('leafplastic', [[0, h * 0.18, 0], [0, h * 0.5, 0]], [h * 0.139, h * 0.149], 14, { cap: false, tone: t }); f.stone('leafplastic', [0, h * 0.84, 0], [h * 0.38, h * 0.36, h * 0.38], FLAT, { round: 1, rough: 0, n: 6, tone: [1.1, 0.88, 0.58] });
      f.fine(() => { f.tube('void', [[-h * 0.1, h * 1.02, 0], [0, h * 1.025, h * 0.05], [h * 0.1, h * 1.02, 0]], h * 0.03, 6, { tone: 1 }); for (const k of [-1, 1]) f.tube('void', [[k * h * 0.09, h * 0.85, h * 0.174], [k * h * 0.045, h * 0.857, h * 0.186]], 0.0015, 4); });
    });
    f.within([0.25, 0.011, 0.1], [0, -0.5, 0], () => {
      const B = { round: 0.95, rough: 0.09, n: 5, tone: [0.3, 0.17, 0.1] };
      f.stone('wood', [-0.015, 0.075, 0], [0.17, 0.085, 0.085], FLAT, B); f.stone('wood', [0.085, 0.082, 0], [0.075, 0.065, 0.066], FLAT, B); f.stone('wood', [0.125, 0.072, 0], [0.045, 0.034, 0.036], FLAT, B);
      for (const [x, z] of [[-0.065, -0.024], [-0.065, 0.024], [0.045, -0.024], [0.045, 0.024]]) f.tube('wood', [[x, 0, z], [x, 0.06, z]], [0.017, 0.021], 8, { tone: B.tone }); for (const z of [-0.026, 0.026]) f.stone('wood', [0.072, 0.116, z], [0.02, 0.02, 0.014], FLAT, B);
      f.stone('leafplastic', [0.142, 0.066, 0], [0.022, 0.026, 0.11], [0.1, 0, 0], { round: 1, rough: 0, n: 4, tone: [0.7, 0.4, 0.32] });
    });
  },
  // snowshoes of bent wood tied with cord, crossed on a nail
  kanjiki(f) {
    f.tube('iron', [[0, 0.16, 0], [0, 0.16, 0.05]], 0.006, 6, { tone: 1.4 });
    for (const [i, k] of [-1, 1].entries()) f.within([k * 0.1, 0, 0.02 + i * 0.016], [0, 0, k * 0.22], () => {
      const O = Array.from({ length: 25 }, (_, j) => { const a = (j / 24) * TAU; return [0.115 * Math.sin(a), 0.2 * Math.cos(a), 0]; }); f.tube('wood', O, 0.011, 8, { cap: false, tone: WOOD });
      for (const y of [-0.06, 0.07]) f.tube('wood', [[-0.108, y, 0], [0.108, y, 0]], 0.007, 6, { tone: WOOD }); for (const x of [-0.045, 0.045]) f.tube('ochre', [[x, -0.18, 0.002], [x, 0.18, 0.002]], 0.005, 5, { tone: STRAW });
      for (const [x, y] of [[-0.108, 0.07], [0.108, 0.07], [-0.108, -0.06], [0.108, -0.06]]) f.tube('ochre', [[x, y - 0.018, 0.0], [x, y + 0.018, 0.0]], 0.015, 7, { tone: STRAW });
    });
    f.tube('ochre', [[-0.06, 0.19, 0.02], [0, 0.17, 0.045], [0.06, 0.19, 0.036]], 0.005, 5, { cap: false, tone: STRAW });
  },
  // a cape of rice straw that keeps the snow off, its hat over it
  mino(f) {
    f.tube('iron', [[0, 0.42, 0], [0, 0.42, 0.06]], 0.006, 6, { tone: 1.4 });
    for (let k = 0; k < 4; k++) f.sheet('ochre', (u, v) => { const a = (u - 0.5) * 2.7; const w = 0.13 + 0.05 * k + 0.09 * v; const y = 0.32 - k * 0.17 - v * (0.27 + 0.03 * Math.sin(u * 61)); return [w * 1.25 * Math.sin(a), y, 0.012 + 0.075 * Math.cos(a) * (0.7 + 0.5 * v) + 0.006 * Math.sin(u * 90) - 0.004 * k]; }, 44, 5, { w: 0.6, d: 0.3, tone: tint(STRAW, 0.72 + 0.1 * k), both: true });
    f.tube('ochre', [[-0.07, 0.34, 0.06], [0, 0.39, 0.05], [0.07, 0.34, 0.06]], 0.012, 6, { tone: STRAW });
    f.within([0, 0.47, 0.055], [1.25, 0, 0], () => { f.sheet('ochre', (u, v) => { const a = u * TAU; const q = 0.012 + 0.21 * v; return [q * Math.cos(a), 0.1 * (1 - v) ** 1.2, q * Math.sin(a)]; }, 30, 8, { w: 1.3, d: 0.22, tone: tint(STRAW, 0.8), both: true }); for (const q of [0.08, 0.15, 0.22]) f.tube('ochre', ring(q, 24).map(([x, z]) => [x, 0.1 * Math.max(0, 1 - q / 0.222) ** 1.2 + 0.002, z]), 0.004, 4, { cap: false, tone: tint(STRAW, 0.6) }); });
  },
};
