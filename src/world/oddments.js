// The rest of what houses, shops and offices hold: a bar and its bottles, shelves, tools, a truck in its garage, and what hangs on their walls

import { bookcase, picture } from './lakehouse.js';
import { calendar, scroll } from './tatami.js';
import { chain } from './works.js';
import { parked } from './vehicles.js';
import { write } from './kanji.js';
import { island } from './island.js';
import { next, spines } from './fitted.js';

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const tint = (t, k) => (Array.isArray(t) ? t.map((v) => v * k) : t * k);
const bk = (f, kind, p, s, tone = 1, o = {}) => f.block(kind, p, s, o.rot ?? FLAT, { bevel: Math.min(0.012, 0.22 * Math.min(...s)), tone, ...o });
const turned = (f, kind, [x, y, z], line, n = 16, o = {}) => f.tube(kind, line.map(([h]) => [x, y + h, z]), line.map(([, r]) => r), n, o);
const ring = (r, n = 18) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((i / n) * TAU), r * Math.sin((i / n) * TAU)]);
const PALE = [1.26, 1.24, 1.16];
const WOOD = [1.05, 0.78, 0.52];
const TEAK = [0.72, 0.42, 0.26];
const LIQUOR = [[0.5, 0.24, 0.08], [0.16, 0.34, 0.2], [0.9, 0.62, 0.24], [0.3, 0.12, 0.08], [0.24, 0.3, 0.5], [1.1, 1.1, 1.0]];
const bottle = (f, x, y, z, tone, h = 0.26) => {
  turned(f, 'leafplastic', [x, y, z], [[0, 0.036], [h * 0.6, 0.037], [h * 0.74, 0.015], [h * 0.96, 0.014], [h, 0.016]], 11, { tone, capTone: 1.4 });
  f.tube('paint', [[x, y + h * 0.16, z], [x, y + h * 0.46, z]], 0.0378, 11, { cap: false, tone: [1.2, 1.1, 0.86] });
};

export const ODDS = {
  // a short kitchen for one: a steel sink, one ring, a kettle, a shelf over it
  sinklet(f, { tone = [1.0, 0.94, 0.76], goods }) {
    const [w, d] = [1.2, 0.54];
    bk(f, 'leafplastic', [0, 0.44, -0.02], [w, 0.76, d - 0.05], tint(tone, 0.95));
    bk(f, 'rubber', [0, 0.03, -0.04], [w - 0.04, 0.06, d - 0.1], 0.8);
    for (let i = 0; i < 3; i++) { const x = -w / 2 + (i + 0.5) * (w / 3); bk(f, 'leafplastic', [x, 0.44, d / 2 - 0.035], [w / 3 - 0.01, 0.72, 0.02], tone); bk(f, 'brushed', [x + 0.12, 0.72, d / 2 - 0.02], [0.09, 0.014, 0.014], 0.9); }
    // the steel top runs round the bowl
    for (const [x, z, a, b] of [[0.37, 0, 0.46, d], [-0.57, 0, 0.06, d], [-0.2, -0.22, 0.68, 0.1], [-0.2, 0.215, 0.68, 0.11]]) bk(f, 'brushed', [x, 0.835, z], [a, 0.03, b], 0.86, { bevel: 0.003 });
    f.sheet('brushed', (u, v) => { const [x, y] = [[-1, 0], [-0.94, -1], [0.94, -1], [1, 0]][Math.round(u * 3)]; return [-0.2 + x * 0.34, 0.835 + y * 0.15, mix(-0.17, 0.16, v)]; }, 3, 1, { w: 0.9, d: 0.34, flip: true, tone: 0.66 });
    for (const [z, k] of [[-0.17, 1], [0.16, -1]]) f.within([-0.2, 0.76, z], [0, k > 0 ? 0 : Math.PI, 0], () => f.slab('brushed', [[-0.32, -0.075], [0.32, -0.075], [0.34, 0.075], [-0.34, 0.075]], 0.004, { tone: 0.66 }));
    f.tube('brushed', [[-0.2, 0.85, -0.22], [-0.2, 1.04, -0.22], [-0.2, 1.07, -0.18], [-0.2, 1.05, -0.04], [-0.2, 1.0, -0.03]], 0.011, 8);
    // the ring and a kettle on it
    bk(f, 'hull', [0.36, 0.88, 0], [0.32, 0.07, 0.38], [0.86, 0.88, 0.86]); f.tube('iron', ring(0.09).map(([a, b]) => [0.36 + a, 0.93, b]), 0.009, 6, { cap: false });
    turned(f, 'hull', [0.36, 0.94, 0], [[0, 0.08], [0.02, 0.1], [0.1, 0.085], [0.14, 0.04], [0.16, 0.012]], 16, { tone: [0.92, 0.5, 0.2] });
    f.tube('rubber', Array.from({ length: 8 }, (_, i) => { const a = (i / 7) * Math.PI; return [0.36 + 0.07 * Math.cos(a), 1.06 + 0.1 * Math.sin(a), 0]; }), 0.008, 6, { cap: false });
    bk(f, 'wood', [0, 1.52, -0.17], [w, 0.024, 0.2], WOOD); for (const k of [-0.45, 0.45]) f.plank('iron', [k, 1.38, -0.262], [k, 1.508, -0.12], 0.022, 0.012, { n: [1, 0, 0], tone: 1.4 });
    f.within([0, 0, -0.17], FLAT, () => goods(f, w - 0.1, 1.532, 0, { full: 0.8 }));
  },
  // a small set on a stool
  tvstool(f, { on = false }) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('wood', [a * 0.22, 0, b * 0.15], [a * 0.2, 0.36, b * 0.13], 0.035, 0.035, { tone: TEAK });
    bk(f, 'wood', [0, 0.375, 0], [0.54, 0.03, 0.4], TEAK);
    bk(f, 'rubber', [0, 0.58, -0.02], [0.44, 0.36, 0.3], 1.7, { bevel: 0.02 });
    bk(f, 'rubber', [0, 0.58, -0.17], [0.3, 0.26, 0.05], 1.5, { bevel: 0.02 });
    const lamp = on ? next(f) : 0;
    f.sheet(on ? `glow:telly${lamp}` : 'puddle', (u, v) => { const [a, b] = [2 * u - 1, 2 * v - 1]; return [-0.05 + a * 0.145, 0.6 + b * 0.115, 0.132 + 0.014 * (1 - a * a) * (1 - b * b)]; }, 10, 8, { w: 2, d: 2, at: [0, 0], flip: true });
    for (const y of [0.68, 0.62]) f.tube('leafplastic', [[0.16, y, 0.128], [0.16, y, 0.145]], 0.016, 12, { tone: 0.9 });
    for (const k of [-1, 1]) f.tube('brushed', [[0, 0.76, -0.05], [k * 0.2, 1.06, -0.08]], 0.0035, 5);
    if (on) f.mark('light', [-0.05, 0.6, 0.35], { colour: 'telly', power: 1.6, reach: 3, lamp, what: 'television' });
  },
  // a lamp on a pole with a drum of linen
  floorlamp(f) {
    const lamp = next(f);
    turned(f, 'brushed', FLAT, [[0, 0.15], [0.015, 0.155], [0.022, 0.03]], 22, { tone: 0.7 }); f.tube('brushed', [[0, 0.02, 0], [0, 1.4, 0]], 0.011, 8, { tone: 0.7 });
    f.sheet(`glow:akari${lamp}`, (u, v) => { const a = u * TAU; const r = mix(0.2, 0.15, v); return [r * Math.cos(a), 1.24 + 0.27 * v, r * Math.sin(a)]; }, 28, 2, { loop: true, flip: true, w: 1.2, d: 0.27 });
    for (const [y, r] of [[1.24, 0.2], [1.51, 0.15]]) f.tube('wood', ring(r, 26).map(([a, b]) => [a, y, b]), 0.006, 5, { cap: false, tone: TEAK });
    f.mark('light', [0, 1.2, 0.05], { colour: 'akari', power: 4, reach: 5, lamp, what: 'floor lamp' });
  },
  // a glass-fronted cooler of drinks, lit inside
  drinkfridge(f, { goods, tone = [0.3, 0.5, 0.9], full = 0.85 }) {
    const [w, h, d] = [0.68, 1.78, 0.62];
    const lamp = next(f);
    for (const k of [-1, 1]) bk(f, 'leafplastic', [k * (w / 2 - 0.02), h / 2, 0], [0.04, h, d], PALE);
    bk(f, 'leafplastic', [0, h / 2, -d / 2 + 0.02], [w, h, 0.04], PALE); bk(f, 'rubber', [0, 0.1, 0], [w - 0.08, 0.2, d - 0.03], 1.3); bk(f, 'leafplastic', [0, h - 0.11, 0], [w, 0.22, d + 0.02], tone);
    write(f, 'つめたい', [0, h - 0.11, d / 2 + 0.013], 0.1, { tone: [1.4, 1.4, 1.4] });
    for (let i = 0; i < 4; i++) { const y = 0.24 + i * 0.32; bk(f, 'brushed', [0, y, -0.02], [w - 0.09, 0.012, d - 0.16], 0.9); f.within([0, 0, 0.13], FLAT, () => goods(f, w - 0.1, y + 0.008, 0, { full, deep: 2 })); }
    f.tube(`glow:tube${lamp}`, [[-w / 2 + 0.05, h - 0.25, d / 2 - 0.09], [w / 2 - 0.05, h - 0.25, d / 2 - 0.09]], 0.011, 8);
    for (const k of [-1, 1]) bk(f, 'brushed', [k * (w / 2 - 0.05), 0.88, d / 2 - 0.01], [0.05, 1.34, 0.03], 0.95); for (const y of [0.22, 1.54]) bk(f, 'brushed', [0, y, d / 2 - 0.01], [w - 0.06, 0.05, 0.03], 0.95);
    bk(f, 'glasspane', [0, 0.88, d / 2 - 0.01], [w - 0.13, 1.28, 0.006], 1.1); bk(f, 'rubber', [w / 2 - 0.05, 0.9, d / 2 + 0.02], [0.02, 0.3, 0.03], 1.2);
    f.mark('light', [0, 1.3, 0.55], { colour: 'tube', power: 1.8, reach: 2.6, lamp, what: 'cooler', hum: true });
  },
  // a long low rack of magazines under a window
  magazines(f) {
    for (const x of [-1.18, 0, 1.18]) bk(f, 'steel', [x, 0.42, -0.02], [0.03, 0.84, 0.34], 1.5);
    for (const [y, z] of [[0.14, 0.1], [0.42, 0.03], [0.7, -0.05]]) {
      bk(f, 'steel', [0, y, z], [2.36, 0.02, 0.15], 1.5); bk(f, 'steel', [0, y + 0.05, z + 0.08], [2.36, 0.012, 0.012], 1.6);
      for (let i = 0; i < 11; i++) { if (f.r() < 0.12) continue; const t = [[0.9, 0.2, 0.2], [0.2, 0.4, 0.8], [1.2, 0.9, 0.2], [1.2, 1.1, 1.0], [0.3, 0.6, 0.4], [0.9, 0.5, 0.7]][Math.floor(f.r() * 6)]; f.within([-1.06 + i * 0.212, y + 0.14, z + 0.01], [-0.32, 0, 0], () => { bk(f, 'paint', FLAT, [0.185, 0.25, 0.01], t, { bevel: 0.002 }); bk(f, 'paint', [0, 0.085, 0.006], [0.16, 0.05, 0.002], [1.3, 1.25, 1.1], { bevel: 0.0005 }); bk(f, 'paint', [f.jit(0.02), -0.03, 0.006], [0.1, 0.12, 0.002], tint(t, 0.5), { bevel: 0.0005 }); }); }
    }
  },
  // papers in a stand
  magstand(f) {
    for (const k of [-1, 1]) f.plank('wood', [k * 0.33, 0, -0.1], [k * 0.33, 0.9, -0.12], 0.05, 0.03, { n: [1, 0, 0], tone: WOOD });
    for (const y of [0.14, 0.44, 0.74]) { bk(f, 'wood', [0, y, 0.0], [0.64, 0.02, 0.16], WOOD); for (let i = 0; i < 3; i++) f.within([-0.2 + i * 0.2, y + 0.13, -0.03], [-0.25, 0, 0], () => { bk(f, 'paint', FLAT, [0.17, 0.23, 0.012], [[1.1, 1.05, 0.92], [0.3, 0.44, 0.6], [0.72, 0.24, 0.2]][(i + Math.round(y * 9)) % 3]); bk(f, 'paint', [0, 0.06, 0.0072], [0.13, 0.05, 0.002], [0.24, 0.24, 0.3], { bevel: 0.0005 }); }); bk(f, 'wood', [0, y + 0.05, 0.08], [0.64, 0.05, 0.014], WOOD); }
  },
  // the bar's counter, a plank of one tree on a panelled front, what they drank on it
  barcounter(f) {
    const w = 2.2;
    for (let i = 0; i < 9; i++) bk(f, 'dark', [-w / 2 + ((i + 0.5) * w) / 9, 0.48, 0.1], [w / 9 - 0.006, 0.96, 0.05], 1.4 + f.jit(0.15));
    bk(f, 'dark', [0, 0.04, 0.08], [w - 0.02, 0.08, 0.1], 0.8); for (const k of [-1, 1]) bk(f, 'dark', [k * (w / 2 - 0.03), 0.48, -0.06], [0.05, 0.96, 0.36], 1.3);
    f.plank('wood', [-w / 2 - 0.03, 0.99, 0], [w / 2 + 0.03, 0.99, 0], 0.52, 0.06, { seg: 8, bevel: 0.015, tone: [0.98, 0.56, 0.3] });
    bk(f, 'dark', [0, 0.62, -0.1], [w - 0.1, 0.025, 0.3], 1.1); f.tube('brass', [[-w / 2 + 0.1, 0.2, 0.2], [w / 2 - 0.1, 0.2, 0.2]], 0.016, 9, { tone: 0.9 }); for (const x of [-0.8, 0, 0.8]) f.tube('brass', [[x, 0.2, 0.12], [x, 0.2, 0.2]], 0.01, 7, { tone: 0.9 });
    for (const [x, z] of [[-0.82, 0.08], [0.2, 0.12], [0.75, 0.04]]) { turned(f, 'glasspane', [x, 1.02, z], [[0, 0.03], [0.09, 0.036]], 14, { tone: 1.2 }); f.tube('ochre', [[x, 1.024, z], [x, 1.05, z]], 0.029, 12, { tone: [1.1, 0.6, 0.2] }); }
    turned(f, 'leafplastic', [-0.3, 1.02, 0.1], [[0, 0.055], [0.02, 0.07]], 16, { tone: [0.4, 0.24, 0.14], capTone: 0.4 }); bottle(f, 0.5, 1.02, -0.08, LIQUOR[2], 0.3); bk(f, 'cloth', [-0.55, 1.026, 0.02], [0.16, 0.012, 0.1], [1.2, 1.2, 1.16], { rot: [0, 0.4, 0] });
  },
  barstool(f) {
    turned(f, 'brushed', FLAT, [[0, 0.17], [0.015, 0.175], [0.03, 0.03]], 20, { tone: 0.7 }); f.tube('brushed', [[0, 0.02, 0], [0, 0.62, 0]], 0.022, 10, { tone: 0.8 }); f.tube('brushed', ring(0.13).map(([a, b]) => [a, 0.24, b]), 0.008, 6, { cap: false, tone: 0.8 }); f.tube('brushed', [[-0.13, 0.24, 0], [0.13, 0.24, 0]], 0.007, 6, { tone: 0.8 });
    turned(f, 'velvet', [0, 0.62, 0], [[0, 0.155], [0.03, 0.17], [0.07, 0.165], [0.09, 0.12]], 20, { tone: [0.5, 0.06, 0.06] });
  },
  stool(f) {
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) * T; f.tube('wood', [[0.15 * Math.cos(a), 0, 0.15 * Math.sin(a)], [0.11 * Math.cos(a), 0.41, 0.11 * Math.sin(a)]], 0.016, 8, { tone: WOOD }); }
    f.tube('wood', [[0, 0.4, 0], [0, 0.435, 0]], 0.168, 22, { tone: WOOD, capTone: 1.05 });
  },
  // three lit shelves of bottles behind the bar
  bottleshelf(f, { w = 1.6 }) {
    const lamp = next(f);
    bk(f, 'dark', [0, 0.95, -0.13], [w, 1.72, 0.03], 1.2); for (const k of [-1, 1]) bk(f, 'dark', [k * (w / 2 - 0.02), 0.95, 0], [0.04, 1.72, 0.3], 1.4); bk(f, 'dark', [0, 0.42, 0], [w - 0.08, 0.66, 0.26], 1.5);
    for (const k of [-1, 1]) bk(f, 'brass', [k * 0.05, 0.5, 0.136], [0.014, 0.1, 0.012], 0.9);
    for (const y of [0.78, 1.14, 1.48]) { bk(f, 'wood', [0, y, 0], [w - 0.08, 0.026, 0.26], [0.8, 0.46, 0.26]); for (let i = 0; i * 0.095 < w - 0.24; i++) if (f.r() < 0.88) bottle(f, -w / 2 + 0.11 + i * 0.095, y + 0.013, 0.02 + f.jit(0.03), LIQUOR[Math.floor(f.r() * 6)], 0.22 + 0.07 * f.r()); }
    f.tube(`glow:akari${lamp}`, [[-w / 2 + 0.08, 1.79, -0.05], [w / 2 - 0.08, 1.79, -0.05]], 0.012, 8); bk(f, 'dark', [0, 1.82, 0], [w, 0.03, 0.3], 1.4);
    f.mark('light', [0, 1.6, 0.5], { colour: 'akari', power: 3.4, reach: 4, lamp, what: 'shelf light' });
  },
  // the house altar: black doors open on gold, incense, two flowers
  altarcase(f) {
    bk(f, 'dark', [0, 0.3, 0], [0.7, 0.6, 0.46], 0.5); for (const k of [-1, 1]) { bk(f, 'dark', [k * 0.17, 0.3, 0.235], [0.32, 0.52, 0.018], 0.7); bk(f, 'brass', [k * 0.04, 0.32, 0.248], [0.012, 0.05, 0.008]); }
    for (const k of [-1, 1]) bk(f, 'dark', [k * 0.33, 1.02, -0.02], [0.035, 0.84, 0.4], 0.5); bk(f, 'dark', [0, 1.02, -0.21], [0.64, 0.84, 0.03], 0.5); bk(f, 'dark', [0, 1.45, 0], [0.74, 0.05, 0.48], 0.6); bk(f, 'dark', [0, 0.615, 0], [0.72, 0.03, 0.48], 0.6);
    bk(f, 'brass', [0, 1.02, -0.19], [0.58, 0.78, 0.008], [1.1, 0.8, 0.36]);
    for (const [y, z, w] of [[0.72, -0.06, 0.5], [0.86, -0.1, 0.36]]) bk(f, 'dark', [0, y, z], [w, 0.02, 0.16], 0.9);
    f.within([0, 1.02, -0.16], FLAT, () => { bk(f, 'cloth', FLAT, [0.17, 0.3, 0.006], [0.5, 0.3, 0.14]); bk(f, 'paint', [0, 0, 0.005], [0.11, 0.22, 0.004], [1.1, 1.04, 0.86], { bevel: 0.0008 }); write(f, '南無', [0, 0, 0.0078], 0.08, { down: true, brush: true }); });
    for (const k of [-1, 1]) { f.within([k * 0.34, 1.02, 0.18], [0, k * -1.25, 0], () => { bk(f, 'dark', [k * 0.15, 0, 0], [0.3, 0.8, 0.02], 0.5); bk(f, 'brass', [k * 0.15, 0, -0.012], [0.24, 0.72, 0.004], [1.0, 0.72, 0.3]); }); turned(f, 'brass', [k * 0.2, 0.73, -0.02], [[0, 0.02], [0.05, 0.03], [0.09, 0.016], [0.1, 0.02]], 12); for (let i = 0; i < 4; i++) f.stone('petal', [k * 0.2 + f.jit(0.03), 0.88 + f.jit(0.03), -0.02 + f.jit(0.03)], [0.04, 0.03, 0.04], FLAT, { round: 1, n: 3, tone: i % 2 ? [1.2, 1.1, 0.4] : [1.2, 1.2, 1.16] }); }
    turned(f, 'leafplastic', [0, 0.63, 0.1], [[0, 0.04], [0.05, 0.05]], 14, { tone: [0.3, 0.44, 0.4], capTone: 0.8 }); for (const k of [-1, 1]) f.tube('red', [[k * 0.01, 0.67, 0.1], [k * 0.014, 0.75, 0.1]], 0.0018, 4);
    turned(f, 'brass', [0.2, 0.63, 0.13], [[0, 0.025], [0.02, 0.05], [0.05, 0.055]], 16, { tone: 1.1, capTone: 0.4 });
  },
  // steel shelves on angle posts, full of boxes and tins
  tinshelf(f, { goods, full = 0.8 }) {
    for (const x of [-0.73, 0.73]) for (const z of [-0.18, 0.18]) f.plank('hull', [x, 0, z], [x, 1.9, z], 0.035, 0.035, { bevel: 0.004, tone: [0.7, 0.74, 0.74] });
    for (const [i, y] of [0.1, 0.55, 1.0, 1.45, 1.88].entries()) {
      bk(f, 'hull', [0, y, 0], [1.5, 0.03, 0.4], [0.78, 0.82, 0.82]);
      if (i === 4) continue;
      if (i % 2) f.within([0, 0, 0.09], FLAT, () => goods(f, 1.36, y + 0.017, 0, { full, deep: 2 }));
      else for (let x = -0.52; x < 0.6; x += 0.36) if (f.r() < full) { const [w, h] = [0.31, 0.2 + 0.1 * f.r()]; bk(f, 'paint', [x, y + 0.016 + h / 2, f.jit(0.02)], [w, h, 0.32], [0.98 + f.jit(0.08), 0.74, 0.5], { rot: [0, f.jit(0.05), 0] }); bk(f, 'paint', [x, y + 0.016 + h * 0.6, 0.168 + f.jit(0.004)], [0.12, 0.06, 0.004], PALE, { bevel: 0.0008 }); }
    }
  },
  // the sorting frame: forty holes with letters in them
  pigeon(f) {
    const [w, h] = [1.4, 1.7];
    bk(f, 'wood', [0, h / 2 + 0.06, -0.16], [w, h, 0.03], WOOD); for (let i = 0; i <= 8; i++) bk(f, 'wood', [-w / 2 + (i * w) / 8, 1.14, 0], [0.016, 1.24, 0.32], WOOD); for (let j = 0; j <= 5; j++) bk(f, 'wood', [0, 0.53 + j * 0.245, 0], [w, 0.016, 0.32], WOOD);
    bk(f, 'wood', [0, 0.27, 0], [w, 0.5, 0.32], tint(WOOD, 0.85));
    for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { const n = Math.floor(f.r() * 5); for (let k = 0; k < n; k++) bk(f, 'paint', [-w / 2 + ((i + 0.5) * w) / 8 + f.jit(0.006), 0.545 + j * 0.245 + k * 0.011, 0.03], [0.12, 0.009, 0.2], [[1.2, 1.14, 0.96], [1.1, 0.9, 0.62], [1.2, 1.2, 1.2]][k % 3], { rot: [0, f.jit(0.06), 0], bevel: 0.001 }); }
  },
  scales(f) {
    bk(f, 'hull', [0, 0.04, 0.05], [0.4, 0.08, 0.44], [0.9, 0.94, 0.9]); bk(f, 'rubber', [0, 0.083, 0.07], [0.34, 0.01, 0.34], 1.2); f.tube('hull', [[0, 0.06, -0.2], [0, 1.24, -0.2]], 0.024, 10, { tone: [0.9, 0.94, 0.9] });
    f.tube('hull', [[0, 1.3, -0.23], [0, 1.3, -0.15]], 0.13, 24, { tone: [0.9, 0.94, 0.9] }); f.tube('leafplastic', [[0, 1.3, -0.152], [0, 1.3, -0.145]], 0.112, 24, { tone: 1.4, capTone: 1.4 }); f.plank('red', [0, 1.3, -0.143], [0.05, 1.38, -0.143], 0.008, 0.002, { n: [0, 0, 1], tone: 1.5 });
    f.tube('brushed', [[0.16, 0.07, -0.2], [0.16, 1.9, -0.2]], 0.01, 7); bk(f, 'brushed', [0.16, 1.62, -0.12], [0.02, 0.012, 0.18]); f.tube('hull', [[0, 1.0, -0.2], [0.16, 1.0, -0.2]], 0.01, 7, { tone: 1 });
  },
  // the small truck, in out of the snow
  keitruck(f, { tone = [0.9, 0.92, 0.9] }) {
    const n = f.marks.length;
    parked(f, 'pickup', 0, 0, 0, () => 0, { sink: 0, tone, clean: true });
    f.marks.length = n;
    for (const [x, z] of [[-0.62, 1.55], [0.62, 1.55]]) bk(f, 'wood', [x, 0.04, z], [0.18, 0.08, 0.12], 0.9);
  },
  oildrum(f, { tone = [0.26, 0.36, 0.56] }) {
    turned(f, 'hull', FLAT, [[0, 0.285], [0.02, 0.292], [0.28, 0.288], [0.295, 0.298], [0.31, 0.288], [0.57, 0.288], [0.585, 0.298], [0.6, 0.288], [0.86, 0.29], [0.88, 0.292]], 26, { tone, capTone: 0.8 });
    f.tube('steel', ring(0.288, 26).map(([a, b]) => [a, 0.885, b]), 0.009, 6, { cap: false, tone: 1.2 }); f.tube('steel', [[0.17, 0.875, 0], [0.17, 0.9, 0]], 0.03, 10, { tone: 1.3 }); f.tube('steel', [[-0.18, 0.875, 0.04], [-0.18, 0.895, 0.04]], 0.016, 8, { tone: 1.3 });
  },
  compressor(f) {
    f.tube('hull', [[-0.48, 0.34, 0], [-0.44, 0.34, 0], [0.44, 0.34, 0], [0.48, 0.34, 0]], [0.13, 0.19, 0.19, 0.13], 22, { tone: [0.66, 0.16, 0.1] }); for (const x of [-0.32, 0.32]) for (const k of [-1, 1]) f.plank('steel', [x, 0, k * 0.17], [x, 0.24, k * 0.13], 0.06, 0.02, { n: [1, 0, 0], tone: 1 });
    bk(f, 'steel', [0, 0.55, 0], [0.7, 0.03, 0.3], 1.2); f.tube('steel', [[-0.3, 0.68, 0], [-0.02, 0.68, 0]], 0.105, 18, { tone: [0.5, 0.6, 0.7] }); for (let i = 0; i < 6; i++) bk(f, 'steel', [0.22, 0.6 + i * 0.03, 0], [0.18, 0.012, 0.18], 1.3); f.tube('steel', [[0.22, 0.56, 0], [0.22, 0.8, 0]], 0.06, 12, { tone: 1 });
    f.tube('steel', [[0.22, 0.68, 0.13], [0.22, 0.68, 0.17]], 0.12, 20, { tone: 0.8 }); f.tube('brushed', [[0.4, 0.5, 0.1], [0.4, 0.56, 0.12]], 0.008, 6); f.tube('leafplastic', [[0.4, 0.58, 0.1], [0.4, 0.58, 0.13]], 0.035, 14, { tone: 1.2 }); f.tube('red', [[-0.2, 0.5, 0.18], [-0.1, 0.22, 0.24], [0.15, 0.03, 0.2], [0.4, 0.02, 0.1]], 0.012, 7, { tone: 1.2 });
  },
  // a red chest of drawers on wheels, spanners on its lid
  toolchest(f) {
    bk(f, 'hull', [0, 0.52, 0], [0.74, 0.8, 0.46], [0.86, 0.1, 0.07]); for (const a of [-1, 1]) for (const b of [-1, 1]) f.tube('rubber', [[a * 0.3 - 0.02, 0.06, b * 0.17], [a * 0.3 + 0.02, 0.06, b * 0.17]], 0.058, 12, { tone: 1.4 }); for (const a of [-1, 1]) bk(f, 'steel', [a * 0.3, 0.115, 0], [0.06, 0.02, 0.42]);
    for (const [y, h] of [[0.23, 0.17], [0.4, 0.13], [0.54, 0.11], [0.66, 0.1], [0.77, 0.09], [0.87, 0.07]]) { bk(f, 'hull', [0, y, 0.234], [0.68, h - 0.012, 0.016], [0.94, 0.12, 0.08]); bk(f, 'brushed', [0, y + h * 0.28, 0.248], [0.56, 0.018, 0.018], 0.9); }
    bk(f, 'rubber', [0, 0.926, 0], [0.7, 0.012, 0.42], 1.1); for (let i = 0; i < 6; i++) f.within([-0.26 + i * 0.09, 0.938, f.jit(0.03)], [0, f.jit(0.2), 0], () => { const l = 0.13 + 0.03 * i; bk(f, 'brushed', FLAT, [0.018, 0.01, l], 0.8); for (const k of [-1, 1]) f.tube('brushed', [[0, -0.005, (k * l) / 2], [0, 0.006, (k * l) / 2]], 0.018, 10, { tone: 0.8 }); });
  },
  // an easel with the valley half painted on it, pots and brushes at its foot
  easel(f) {
    for (const k of [-1, 1]) f.plank('wood', [k * 0.34, 0, 0.12], [k * 0.05, 1.75, -0.06], 0.04, 0.025, { tone: WOOD }); f.plank('wood', [0, 0, -0.32], [0, 1.66, -0.07], 0.04, 0.025, { tone: WOOD }); f.plank('wood', [-0.36, 0.72, 0.07], [0.36, 0.72, 0.07], 0.07, 0.03, { tone: WOOD });
    f.within([0, 1.07, 0.052], [-0.1, 0, 0], () => { bk(f, 'paint', FLAT, [0.86, 0.64, 0.025], [1.3, 1.26, 1.14]); bk(f, 'paint', [0, 0.17, 0.0135], [0.82, 0.26, 0.002], [0.5, 0.78, 0.78], { bevel: 0.0005 }); f.slab('paint', [[-0.41, -0.05], [0.41, -0.05], [0.41, 0.09], [0.22, 0.22], [0.1, 0.18], [-0.1, 0.27], [-0.3, 0.09], [-0.41, 0.12]], 0.001, { z: 0.0152, spread: 0, tone: [0.24, 0.34, 0.42] }); f.slab('paint', [[-0.19, 0.17], [-0.05, 0.215], [-0.1, 0.26]], 0.0006, { z: 0.0164, spread: 0, tone: [1.3, 1.34, 1.36] }); bk(f, 'paint', [0, -0.15, 0.0145], [0.82, 0.18, 0.002], [1.1, 1.14, 1.2], { bevel: 0.0005 }); });
    for (const [i, t] of [[0.8, 0.2, 0.1], [0.2, 0.4, 0.7], [1.1, 0.8, 0.2]].entries()) turned(f, 'steel', [0.2 + i * 0.075, 0, 0.27], [[0, 0.032], [0.07, 0.034]], 12, { tone: 1.3, capTone: t });
  },
  // the simmering pan on the counter: six wells, a ladle, steam's lid
  oden(f) {
    const lamp = next(f);
    bk(f, 'hull', [0, 0.45, 0], [0.68, 0.9, 0.56], [0.62, 0.16, 0.1]); bk(f, 'brushed', [0, 0.96, 0], [0.68, 0.12, 0.58], 0.95);
    f.sheet('puddle', (u, v) => [mix(-0.3, 0.3, u), 1.022, mix(-0.25, 0.25, v)], 4, 4, { w: 0.6, d: 0.5, flip: false, tone: [2.2, 1.4, 0.7] });
    for (const k of [-1, 1]) { bk(f, 'brushed', [0, 1.035, k * 0.265], [0.66, 0.03, 0.03]); bk(f, 'brushed', [k * 0.315, 1.035, 0], [0.03, 0.03, 0.56]); } for (const x of [-0.1, 0.1]) bk(f, 'brushed', [x, 1.03, 0], [0.012, 0.026, 0.5]); bk(f, 'brushed', [0, 1.03, 0], [0.6, 0.026, 0.012]);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const [x, z] = [-0.2 + (i % 3) * 0.2 + f.jit(0.05), (i > 2 ? 0.13 : -0.13) + f.jit(0.07)]; if (i % 3 === 0) f.tube('leafplastic', [[x - 0.03, 1.03, z], [x + 0.03, 1.03, z]], 0.02, 9, { tone: [1.2, 1.0, 0.7] }); else if (i % 3 === 1) f.stone('leafplastic', [x, 1.03, z], [0.05, 0.05, 0.05], FLAT, { round: 1, n: 3, tone: [1.1, 0.84, 0.54] }); else f.within([x, 1.028, z], [0, f.jit(1), 0], () => f.slab('leafplastic', [[-0.04, -0.01], [0.04, -0.01], [0, 0.012]], 0.05, { tone: [0.6, 0.56, 0.54] })); }
    f.tube(`glow:akari${lamp}`, [[-0.2, 1.5, -0.2], [0.2, 1.5, -0.2]], 0.014, 8); bk(f, 'hull', [0, 1.54, -0.18], [0.62, 0.1, 0.16], [0.62, 0.16, 0.1]); for (const k of [-1, 1]) f.tube('brushed', [[k * 0.28, 1.02, -0.26], [k * 0.28, 1.52, -0.22]], 0.012, 8); write(f, 'おでん', [0, 1.54, -0.0985], 0.08, { tone: [1.4, 1.3, 1.1] });
    f.mark('light', [0, 1.36, 0.0], { colour: 'akari', power: 1.4, reach: 2.4, lamp, what: 'warm counter' });
  },
  // records in a cabinet, a turntable on it, one leaning
  records(f) {
    bk(f, 'wood', [0, 0.39, -0.15], [1.3, 0.78, 0.03], TEAK); for (const x of [-0.64, -0.21, 0.21, 0.64]) bk(f, 'wood', [x, 0.39, 0], [0.025, 0.78, 0.34], TEAK); for (const y of [0.02, 0.4, 0.78]) bk(f, 'wood', [0, y, 0], [1.3, 0.025, 0.35], TEAK);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let x = -0.18; x < 0.15; x += 0.011) if (f.r() < 0.93) bk(f, 'paint', [-0.425 + i * 0.425 + x, 0.19 + j * 0.38, 0], [0.0075, 0.305, 0.3], [[1.1, 1.05, 0.9], [0.4, 0.2, 0.16], [0.16, 0.2, 0.3], [0.9, 0.7, 0.3], [0.2, 0.2, 0.2], [0.6, 0.66, 0.6]][Math.floor(f.r() * 6)], { bevel: 0.001 });
    bk(f, 'wood', [-0.3, 0.83, 0], [0.48, 0.07, 0.32], [0.5, 0.32, 0.22]); f.tube('rubber', [[-0.34, 0.865, 0], [-0.34, 0.877, 0]], 0.142, 30, { tone: 0.7 }); f.tube('red', [[-0.34, 0.877, 0], [-0.34, 0.879, 0]], 0.045, 18, { tone: 1.6 }); f.tube('brushed', [[-0.12, 0.865, -0.1], [-0.12, 0.9, -0.1], [-0.14, 0.9, 0.02], [-0.24, 0.888, 0.06]], 0.005, 6);
    f.within([0.3, 0.945, -0.08], [-0.18, 0, 0], () => { bk(f, 'paint', FLAT, [0.31, 0.31, 0.005], [0.12, 0.2, 0.3]); f.tube('paint', [[0.03, 0.02, 0.003], [0.03, 0.02, 0.004]], 0.08, 22, { tone: [1.2, 0.8, 0.4], capTone: [1.2, 0.8, 0.4] }); });
  },
  // keys on numbered hooks over a drawer of post
  keyrack(f) {
    bk(f, 'wood', [0, 0.5, 0], [0.98, 1.0, 0.28], TEAK); for (const y of [0.24, 0.6]) { bk(f, 'wood', [0, y, 0.146], [0.92, 0.3, 0.016], tint(TEAK, 1.15)); bk(f, 'brass', [0, y + 0.02, 0.16], [0.12, 0.014, 0.014]); } bk(f, 'wood', [0, 1.015, 0], [1.02, 0.03, 0.3], tint(TEAK, 1.2));
    bk(f, 'dark', [0, 1.52, -0.13], [0.9, 0.56, 0.03], 1.3); for (let i = 0; i < 8; i++) { const [x, y] = [-0.33 + (i % 4) * 0.22, 1.66 - Math.floor(i / 4) * 0.25]; f.tube('brass', [[x, y, -0.115], [x, y, -0.09], [x, y + 0.014, -0.084]], 0.004, 5); bk(f, 'paint', [x, y + 0.055, -0.113], [0.07, 0.04, 0.004], [1.2, 1.14, 0.96], { bevel: 0.001 }); write(f, '一二三四五六七八'[i], [x, y + 0.055, -0.1105], 0.032); if (![2, 3].includes(i)) { bk(f, 'wood', [x, y - 0.06, -0.09], [0.028, 0.1, 0.012], [1.2, 0.86, 0.5]); f.tube('brass', [[x, y - 0.012, -0.09], [x, y + 0.002, -0.09]], 0.004, 5); } }
    turned(f, 'brass', [0.3, 1.03, 0.02], [[0, 0.055], [0.01, 0.055], [0.045, 0.03], [0.055, 0.006], [0.065, 0.008]], 16, { tone: 1.2 }); bk(f, 'paint', [-0.12, 1.04, 0.02], [0.3, 0.022, 0.2], [0.3, 0.12, 0.1]); bk(f, 'paint', [-0.12, 1.052, 0.02], [0.28, 0.006, 0.18], PALE);
  },
};

// ---- what hangs on a wall, the wall at z = 0 and the room toward +z ----

export const WALLS = {
  calendar: (f) => calendar(f, [0, 0, 0.006]),
  picture: (f, { w = 0.62, h = 0.46 }) => { picture(f, [0, 0, 0.016], FLAT, w, h, [0.9, 0.8, 0.6]); f.within([0, 0, 0.0365], FLAT, () => { const [a, b] = [(w - 0.14) / 2, (h - 0.14) / 2]; f.slab('paint', [[-a, -b], [a, -b], [a, b], [-a, b]], 0.001, { spread: 0, tone: [0.66, 0.8, 0.84] }); f.slab('paint', [[-a, -b], [a, -b], [a, 0.1 * b], [0.4 * a, 0.7 * b], [0, 0.3 * b], [-0.5 * a, 0.5 * b], [-a, -0.1 * b]], 0.001, { z: 0.0012, spread: 0, tone: [0.24, 0.34, 0.4] }); f.slab('paint', [[-a, -b], [a, -b], [a, -0.5 * b], [0, -0.3 * b], [-a, -0.6 * b]], 0.001, { z: 0.0024, spread: 0, tone: [1.1, 1.1, 1.06] }); }); },
  scroll: (f, { words = '雪月花', w = 0.36, h = 1.05 }) => scroll(f, [0, 0, 0.02], words, { w, h }),
  // today's bread on a blackboard
  chalk(f, { words = [] }) {
    bk(f, 'wood', [0, 0, 0.012], [0.62, 0.8, 0.024], WOOD); bk(f, 'paint', [0, 0, 0.025], [0.55, 0.73, 0.004], [0.1, 0.17, 0.14], { bevel: 0.001 }); words.forEach((t, i) => write(f, t, [0, 0.24 - i * 0.2, 0.0285], 0.11, { brush: true, room: 0.5, tone: i === 2 ? [1.4, 0.9, 0.5] : [1.3, 1.3, 1.24] })); f.sheet('paint', (u, v) => [-0.2 + 0.4 * u, -0.29 + 0.012 * Math.sin(u * 20) + 0.008 * v, 0.0282], 20, 1, { w: 0.4, d: 0.01, flip: true, tone: [1.3, 1.3, 1.2] });
  },
  // rings with a gap, smaller and smaller
  eyechart(f) {
    bk(f, 'paint', [0, 0, 0.005], [0.44, 0.84, 0.01], [1.3, 1.3, 1.26]);
    f.fine(() => { for (let j = 0; j < 7; j++) { const r = 0.036 * 0.76 ** j; const n = 3 + Math.min(3, j); for (let i = 0; i < n; i++) { const a = Math.floor(f.r() * 4) * T; const [x, y] = [(i - (n - 1) / 2) * (0.36 / n), 0.34 - j * 0.108]; f.sheet('void', (u, v) => { const b = a + 0.5 + u * (TAU - 1.0); const q = r * (0.62 + 0.38 * v); return [x + q * Math.cos(b), y + q * Math.sin(b), 0.0125]; }, 14, 1, { w: 0.1, d: 0.01 }); } } });
  },
  // tools on a board, each in its place
  tools(f, { small = false }) {
    const [w, h] = small ? [0.8, 0.6] : [1.9, 0.8];
    bk(f, 'wood', [0, 0, 0.01], [w, h, 0.02], [1.0, 0.8, 0.56]);
    const n = small ? 5 : 12;
    for (let i = 0; i < n; i++) f.within([-w / 2 + ((i + 0.5) * w) / n, h / 2 - 0.12, 0.034], FLAT, () => {
      f.tube('iron', [[0, 0.02, -0.02], [0, 0.02, 0.02]], 0.004, 5, { tone: 1.4 });
      if (i % 4 === 0) { f.tube('wood', [[0, 0.0, 0], [0, -0.3, 0]], [0.012, 0.016], 8, { tone: WOOD }); bk(f, 'steel', [0, 0.0, 0], [0.11, 0.032, 0.032], 1.2); }
      else if (i % 4 === 1) { f.plank('brushed', [0, 0.02, 0], [0, -0.24 - 0.05 * f.r(), 0], 0.022, 0.008, { n: [0, 0, 1], tone: 0.8 }); f.tube('brushed', [[0, 0.02, -0.005], [0, 0.02, 0.005]], 0.026, 12, { tone: 0.8 }); }
      else if (i % 4 === 2) { f.tube('red', [[0, 0.02, 0], [0, -0.1, 0]], [0.014, 0.016], 8, { tone: 1.4 }); f.tube('brushed', [[0, -0.1, 0], [0, -0.27, 0]], 0.005, 6); }
      else { for (const k of [-1, 1]) f.tube('red', [[k * 0.03, -0.2, 0], [k * 0.026, -0.08, 0], [k * 0.005, -0.03, 0]], 0.009, 7, { tone: 1.2 }); f.tube('steel', [[0, -0.03, 0], [0, 0.02, 0]], [0.016, 0.006], 8, { tone: 1.2 }); }
    });
  },
  // the big clock of the hall, whose hands go: only its face here
  hallclock(f) {
    f.tube('wood', [[0, 0, 0], [0, 0, 0.06]], 0.36, 40, { tone: [0.5, 0.3, 0.2] }); f.tube('leafplastic', [[0, 0, 0.05], [0, 0, 0.064]], 0.32, 40, { tone: 1.36, capTone: 1.36 });
    for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; f.plank('void', [0.285 * Math.sin(a), 0.285 * Math.cos(a), 0.065], [0.305 * Math.sin(a), 0.305 * Math.cos(a), 0.065], i % 5 ? 0.004 : 0.012, 0.001, { n: [0, 0, 1], bevel: 0.0002 }); }
    ['十二', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一'].forEach((t, i) => { const a = (i / 12) * TAU; write(f, t, [0.236 * Math.sin(a), 0.236 * Math.cos(a), 0.0655], 0.05); });
    f.mark('clock', [0, 0, 0.07], { r: 0.3 });
  },
  valleymap: (f) => island(f, { w: 1.9, h: 1.25 }),
  islandmap: (f) => island(f, { w: 1.14, h: 0.92 }),
  // three mayors in a row
  portraits(f) {
    for (const [i, x] of [-0.62, 0, 0.62].entries()) f.within([x, 0, 0.016], [0.06, 0, 0], () => { bk(f, 'dark', FLAT, [0.42, 0.54, 0.03], 1.5); bk(f, 'paint', [0, 0, 0.016], [0.34, 0.46, 0.004], [0.62, 0.6, 0.54]); const oval = (cx, cy, a, b) => Array.from({ length: 18 }, (_, k) => [cx + a * Math.cos((k / 18) * TAU), cy + b * Math.sin((k / 18) * TAU)]); f.slab('paint', [[-0.15, -0.22], [0.15, -0.22], [0.13, -0.08], [0.05, -0.02], [-0.05, -0.02], [-0.13, -0.08]], 0.001, { z: 0.0186, spread: 0, tone: [0.14, 0.13, 0.13] }); f.slab('paint', oval(0, 0.07, 0.062, 0.082), 0.001, { z: 0.0198, spread: 0, tone: [0.92, 0.82, 0.7] }); f.slab('paint', oval(0, 0.125, 0.068, i === 1 ? 0.03 : 0.042), 0.001, { z: 0.021, spread: 0, tone: i === 2 ? 0.8 : 0.16 }); f.slab('paint', [[-0.02, -0.03], [0.02, -0.03], [0.008, -0.12], [-0.008, -0.12]], 0.001, { z: 0.0205, spread: 0, tone: 1.2 }); });
  },
  // what there is to eat, on strips of wood
  menus(f) { ['おでん', '定食', 'そば', '味噌', '日本酒'].forEach((t, i) => f.within([-0.44 + i * 0.22, 0, 0.012], [0, 0, f.jit(0.02)], () => { bk(f, 'wood', FLAT, [0.12, 0.42, 0.014], [1.3, 1.02, 0.7]); write(f, t, [0, 0, 0.0085], 0.088, { down: true, brush: true, room: 0.38 }); f.tube('iron', [[0, 0.19, 0.004], [0, 0.19, 0.012]], 0.004, 6); })); },
  // glass floats in nets, and the net
  floats(f) { for (const [x, y, r, t] of [[-0.24, 0, 0.11, [0.3, 0.7, 0.6]], [0.06, -0.08, 0.14, [0.34, 0.62, 0.7]], [0.34, 0.03, 0.09, [0.5, 0.74, 0.5]]]) { f.stone('leafplastic', [x, y - r, r + 0.01], [2 * r, 2 * r, 2 * r], FLAT, { round: 1, rough: 0, n: 6, tone: t }); for (let i = 0; i < 4; i++) f.tube('ochre', ring(r * 1.02, 20).map(([a, b]) => [x + a * Math.cos((i * T) / 2), y - r + b, r + 0.01 + a * Math.sin((i * T) / 2)]), 0.004, 4, { cap: false, tone: 0.8 }); f.tube('ochre', [[x, y, r], [x, y + 0.22, 0.005]], 0.005, 4, { tone: 0.8 }); } },
  // the rules of the room, and how to get out
  keyrules(f) { bk(f, 'paint', [0, 0, 0.004], [0.26, 0.36, 0.006], PALE); write(f, '避難経路', [0, 0.14, 0.0075], 0.046, { tone: [0.7, 0.1, 0.06] }); f.fine(() => { for (let i = 0; i < 4; i++) bk(f, 'void', [-0.09 + i * 0.06, -0.01, 0.0078], [0.05, 0.08, 0.001], 6, { bevel: 0.0002 }); f.plank('red', [-0.06, -0.09, 0.008], [0.1, -0.09, 0.008], 0.012, 0.001, { n: [0, 0, 1], bevel: 0.0002, tone: 1.5 }); }); },
  // days counted on the plaster in fives
  tally(f) { f.fine(() => { for (let i = 0; i < 38; i++) { const [q, k] = [Math.floor(i / 5), i % 5]; const [x, y] = [-0.42 + (q % 4) * 0.2, 0.2 - Math.floor(q / 4) * 0.2]; const on = [[0, 0.06, 0.1, 0.06], [0.05, 0.06, 0.05, -0.06], [0.05, 0, 0.1, 0], [0.018, 0.01, 0.018, -0.06], [-0.01, -0.06, 0.11, -0.06]][k]; f.plank('void', [x + on[0], y + on[1], 0.006], [x + on[2], y + on[3] + f.jit(0.004), 0.006], 0.008, 0.002, { n: [0, 0, 1], bevel: 0.0005 }); } }); },
  // a line of washing under the ceiling
  clothesline(f) { f.tube('ochre', Array.from({ length: 9 }, (_, i) => [mix(-0.9, 0.9, i / 8), -0.06 * Math.sin((i / 8) * Math.PI), 0.14]), 0.004, 4, { tone: 0.8 }); for (const k of [-1, 1]) f.tube('iron', [[k * 0.9, 0, 0], [k * 0.9, 0, 0.14]], 0.006, 5); for (const [i, [w, h, t]] of [[0.34, 0.5, [0.3, 0.36, 0.44]], [0.12, 0.26, [1.1, 1.1, 1.04]], [0.12, 0.26, [1.1, 1.1, 1.04]], [0.42, 0.56, [0.56, 0.2, 0.16]]].entries()) f.sheet('linen', (u, v) => { const x = [-0.56, -0.2, -0.04, 0.46][i] + (u - 0.5) * w; return [x, -0.06 * Math.sin((x / 1.8 + 0.5) * Math.PI) - v * h, 0.15 + 0.014 * Math.sin(u * 13 + v * 3)]; }, 14, 8, { w, d: h, tone: t }); },
  // the back door, shut
  rear(f) { bk(f, 'steel', [0, 1.0, 0.012], [0.96, 2.04, 0.02], 1); bk(f, 'hull', [0, 0.99, 0.024], [0.84, 1.96, 0.03], [0.72, 0.78, 0.76]); f.tube('brushed', [[0.33, 0.98, 0.04], [0.33, 0.98, 0.075]], 0.028, 14); bk(f, 'leafplastic', [0, 1.62, 0.041], [0.3, 0.1, 0.004], [0.1, 0.5, 0.26]); write(f, '非常口', [0, 1.62, 0.0435], 0.07, { tone: 1.4 }); for (const y of [0.4, 1.6]) bk(f, 'steel', [-0.42, y, 0.04], [0.03, 0.12, 0.02], 1.2); },
  // the red light over the studio's door
  onair(f) { const lamp = next(f); bk(f, 'steel', [0, 0, 0.04], [0.5, 0.17, 0.08], 1.1); bk(f, `glow:red${lamp}`, [0, 0, 0.082], [0.45, 0.125, 0.006], 1, { bevel: 0.002 }); write(f, '放送中', [0, 0, 0.0865], 0.1); f.mark('light', [0, -0.05, 0.35], { colour: 'red', power: 1.2, reach: 3, lamp, what: 'broadcast lamp' }); },
};
export { bookcase, spines, chain };
