// The lab's lift: a closed cabin of brushed steel lit from its ceiling, its panel of buttons, its sliding doors, and the housing it stops in up in the lab

import { stripes } from './blast.js';
import { glass } from './airlock.js';
import { PANEL, KEYS } from './levers.js';

const T = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const H = 1.1;
const TOP = 2.32;
const ring = (rad, n = 18) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);
// half the way in, and where its front stands
const WAY = PANEL.w * 2 - 0.01;

// brushed plates w × h about [u, y], in a frame's own plane, with a dark line between them
function plates(f, u, y, w, h, m, n, tone = 0.6) {
  f.block('rubber', [u, y, -0.012], [w, h, 0.02], FLAT, { bevel: 0.002, tone: 0.5 });
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) f.block('brushed', [u - w / 2 + ((i + 0.5) * w) / m, y - h / 2 + ((j + 0.5) * h) / n, 0], [w / m - 0.012, h / n - 0.012, 0.022], FLAT, { bevel: 0.005, tone: tone * (1 + f.jit(0.03)) });
}

// a round key with an arrow on it
function key(f, [x, y, z], up, lit = false) {
  f.tube('brushed', [[x, y, z + 0.004], [x, y, z - 0.012]], 0.034, 20, { tone: 0.80 });
  f.tube(lit ? 'glow:tube' : 'rubber', ring(0.029, 20).map(([a, b]) => [x + a, y + b, z - 0.0135]), 0.0032, 5, { cap: false, tone: lit ? 1 : 1.4 });
  const k = up ? 1 : -1;
  for (const s of [-1, 1]) f.plank(lit ? 'glow:tube' : 'rubber', [x + s * 0.012, y - 0.006 * k, z - 0.0135], [x, y + 0.009 * k, z - 0.0135], 0.006, 0.003, { n: [0, 0, 1], bevel: 0.0008 });
}

// the cabin, open towards +z, a cable from its roof; links: how much of that shows
export function cabin(f, links = 10.1) {
  // a chequered floor on its frame
  f.block('steel', [0, -0.09, 0], [2 * H, 0.17, 2 * H], FLAT, { bevel: 0.02, tone: 0.8 });
  f.block('steel', [0, 0.004, 0], [2 * H - 0.08, 0.012, 2 * H - 0.08], FLAT, { bevel: 0.002, tone: 0.95 });
  for (let i = 0; i < 17; i++) for (let j = 0; j < 17; j++) f.block('brushed', [-0.98 + i * 0.1225, 0.011, -0.98 + j * 0.1225], [0.062, 0.006, 0.016], [0, (i + j) % 2 ? 0.785 : -0.785, 0], { bevel: 0.002, tone: 0.57 });
  // two walls and the back: plates, a rail at the hip, a rubber foot, a line of light where they meet the ceiling
  for (const a of [T, Math.PI, -T]) f.within(FLAT, [0, a, 0], () => {
    f.block('armour', [0, TOP / 2, H - 0.01], [2 * H + 0.04, TOP + 0.1, 0.05], FLAT, { bevel: 0.01, tone: 0.8 });
    f.within([0, 0, H - 0.055], [0, Math.PI, 0], () => {
      plates(f, 0, 0.52, 2.06, 0.82, 3, 1, 0.5);
      plates(f, 0, 1.6, 2.06, 1.28, 3, 1, 0.66);
      f.block('rubber', [0, 0.06, 0.012], [2.06, 0.11, 0.03], FLAT, { bevel: 0.006, tone: 0.9 });
      f.tube('brushed', [[-0.93, 0.95, 0.075], [0.93, 0.95, 0.075]], 0.019, 12, { tone: 0.92 });
      for (const u of [-0.72, 0, 0.72]) f.tube('brushed', [[u, 0.95, 0.0], [u, 0.95, 0.07]], 0.011, 8, { tone: 0.80 });
      f.block('glow:tube', [0, TOP - 0.045, 0.012], [2.02, 0.018, 0.014], FLAT, { bevel: 0.003 });
    });
  });
  // its front beside the way in, the panel in the right of it
  for (const k of [-1, 1]) {
    f.block('armour', [k * (WAY + H + 0.02) / 2, TOP / 2, H - 0.06], [H + 0.02 - WAY, TOP + 0.1, 0.05], FLAT, { bevel: 0.008, tone: 0.8 });
    f.within([k * (WAY + H) / 2, 0, H - 0.095], [0, Math.PI, 0], () => { plates(f, 0, 0.52, H - WAY - 0.02, 0.82, 1, 1, 0.5); plates(f, 0, 1.6, H - WAY - 0.02, 1.28, 1, 1, 0.66); });
    f.block('brushed', [k * WAY, TOP / 2, H - 0.07], [0.03, TOP, 0.09], FLAT, { bevel: 0.008, tone: 0.84 });
  }
  f.block('armour', [0, TOP - 0.06, H - 0.06], [2 * H, 0.24, 0.05], FLAT, { bevel: 0.008, tone: 0.8 });
  f.block('brushed', [0, TOP - 0.18, H - 0.07], [2 * WAY, 0.03, 0.09], FLAT, { bevel: 0.008, tone: 0.84 });
  for (const z of PANEL.z) f.block('brushed', [0, 0.006, z], [2 * H, 0.016, 0.014], FLAT, { bevel: 0.003, tone: 0.76 });
  // a frame outside its doors that reaches to the landing, so the shaft never shows
  f.block('brushed', [0, -0.03, 1.17], [2 * WAY + 0.2, 0.066, 0.235], FLAT, { bevel: 0.006, tone: 0.6 });
  f.block('armour', [0, -0.14, 1.12], [2 * H, 0.16, 0.1], FLAT, { bevel: 0.01, tone: 0.8 });
  for (const k of [-1, 1]) f.block('brushed', [k * (WAY + 0.045), TOP / 2, 1.215], [0.05, TOP, 0.145], FLAT, { bevel: 0.006, tone: 0.7 });
  f.block('brushed', [0, TOP - 0.14, 1.215], [2 * WAY + 0.14, 0.05, 0.145], FLAT, { bevel: 0.006, tone: 0.7 });
  f.block('armour', [0, TOP + 0.02, 1.13], [2 * H, 0.34, 0.03], FLAT, { bevel: 0.006, tone: 0.7 });
  // the panel: a black plate, its glass, two keys, an alarm and a key switch
  const [px, pz] = [KEYS.x, KEYS.z];
  f.block('brushed', [px, 1.28, pz + 0.012], [0.2, 0.78, 0.022], FLAT, { bevel: 0.008, tone: 0.80 });
  f.block('rubber', [px, 1.28, pz + 0.003], [0.176, 0.75, 0.016], FLAT, { bevel: 0.004, tone: 0.55 });
  f.block('void', [px, 1.52, pz - 0.007], [0.13, 0.12, 0.004], FLAT, { bevel: 0.001 });
  f.block('glow:red', [px, 1.445, pz - 0.0075], [0.13, 0.004, 0.004], FLAT, { bevel: 0.001 });
  key(f, [px, KEYS.up, pz], true);
  key(f, [px, KEYS.down, pz], false);
  f.tube('red', [[px - 0.035, 1.0, pz - 0.002], [px - 0.035, 1.0, pz - 0.016]], 0.018, 14, { tone: 1.6 });
  f.tube('brushed', [[px + 0.035, 1.0, pz - 0.002], [px + 0.035, 1.0, pz - 0.013]], 0.016, 14, { tone: 0.80 });
  f.block('void', [px + 0.035, 1.0, pz - 0.0145], [0.004, 0.014, 0.002], FLAT, { bevel: 0.0005 });
  for (let i = 0; i < 5; i++) f.block('void', [px, 1.35 + i * 0.012, pz - 0.0065], [0.07, 0.004, 0.003], FLAT, { bevel: 0.0006 });
  // the ceiling: a grid of lit panes, a hatch, a grille for its air
  f.block('armour', [0, TOP + 0.1, 0], [2 * H + 0.04, 0.12, 2 * H + 0.02], FLAT, { bevel: 0.02, tone: 0.7 });
  f.block('rubber', [0, TOP + 0.03, 0], [2 * H - 0.04, 0.03, 2 * H - 0.04], FLAT, { bevel: 0.004, tone: 0.6 });
  for (const x of [-0.52, 0.52]) for (const z of [-0.55, 0.42]) { f.block('brushed', [x, TOP + 0.008, z], [0.86, 0.026, 0.8], FLAT, { bevel: 0.006, tone: 0.80 }); f.block('glow:tube', [x, TOP - 0.008, z], [0.74, 0.012, 0.68], FLAT, { bevel: 0.003 }); }
  // what is on its roof: a beam, the rope's shackle, the rope, a box, its shoes on the rails
  f.block('steel', [0, TOP + 0.28, 0], [2 * H, 0.2, 0.16], FLAT, { bevel: 0.02, tone: 0.9 });
  f.block('armour', [0.6, TOP + 0.28, 0.5], [0.5, 0.26, 0.36], FLAT, { bevel: 0.02, tone: 0.9 });
  f.tube('iron', [[0, TOP + 0.36, 0], [0, TOP + 0.62, 0]], [0.07, 0.03], 10, { tone: 1.7 });
  for (const x of [-0.045, 0, 0.045]) f.tube('iron', [[x, TOP + 0.5, 0], [x, TOP + 0.6 + links, 0]], 0.009, 6, { cap: false, tone: 1.7 });
  for (const k of [-1, 1]) for (const y of [0.1, TOP + 0.2]) f.block('brushed', [k * (H + 0.06), y, 0], [0.1, 0.16, 0.2], FLAT, { bevel: 0.02, tone: 0.46 });
}
// one pane of its doors about its own middle, foot at 0; the inner ones have a slit to look out by
export function cabinDoor(f, slit = false) {
  const [w, h] = [PANEL.w, TOP - 0.16];
  const put = (x, y, a, b) => { f.block('brushed', [x, y, 0], [a, b, 0.032], FLAT, { bevel: 0.004, tone: 0.71 }); };
  if (slit) {
    const [y0, y1, s] = [0.9, 1.75, 0.11];
    put(0, y0 / 2, w, y0), put(0, (y1 + h) / 2, w, h - y1);
    for (const k of [-1, 1]) put((k * (w + s)) / 4, (y0 + y1) / 2, (w - s) / 2, y1 - y0);
    glass(f, -s / 2, y0, s / 2, y1);
    for (const [x, y, a, b] of [[0, y0, s + 0.03, 0.02], [0, y1, s + 0.03, 0.02], [-s / 2, (y0 + y1) / 2, 0.015, y1 - y0], [s / 2, (y0 + y1) / 2, 0.015, y1 - y0]]) f.block('brushed', [x, y, 0], [a, b, 0.042], FLAT, { bevel: 0.004, tone: 0.92 });
  } else put(0, h / 2, w, h);
  f.block('rubber', [0, 0.1, 0], [w - 0.03, 0.14, 0.036], FLAT, { bevel: 0.004, tone: 0.8 });
  f.block('rubber', [w / 2 - 0.004, h / 2, 0], [0.012, h, 0.034], FLAT, { bevel: 0.002, tone: 0.5 });
  // it laps on behind the next, a brush down its edge
  f.block('brushed', [-w / 2 - 0.045, h / 2, 0], [0.1, h, 0.03], FLAT, { bevel: 0.003, tone: 0.66 });
  f.block('rubber', [-w / 2 - 0.085, h / 2, slit ? 0.012 : -0.012], [0.02, h, 0.03], FLAT, { bevel: 0.002, tone: 0.5 });
}
// a key alight, and its arrow in the panel's glass
export function cabinKey(f, up) {
  key(f, [KEYS.x, up ? KEYS.up : KEYS.down, KEYS.z + 0.006], up, true);
  const k = up ? 1 : -1;
  for (const s of [-1, 1]) for (const d of [-0.018, 0.018]) f.plank('glow:red', [KEYS.x + s * 0.03, 1.52 + (d - 0.012) * k, KEYS.z - 0.011], [KEYS.x, 1.52 + (d + 0.012) * k, KEYS.z - 0.011], 0.01, 0.003, { n: [0, 0, 1], bevel: 0.001 });
}

// the housing it stops in, about the shaft { x, z, w, floor }: white panels up to the ceiling at y top, a steel portal with lit edges, a lit board and a call key
export function liftFront(f, at, { top = 3.4 } = {}) {
  const q = at.w / 2 + 0.17;
  const y0 = at.floor;
  f.within([at.x, 0, at.z], FLAT, () => {
    for (const a of [T, Math.PI, -T]) f.within(FLAT, [0, a, 0], () => {
      f.block('armour', [0, top / 2, q - 0.05], [2 * q, top, 0.08], FLAT, { bevel: 0.006, tone: 0.6 });
      for (let i = 0; i < 3; i++) for (const [y, h] of [[0.6, 1.0], [1.72, 1.2], [2.86, 1.04]]) f.block('hull', [-q + ((i + 0.5) * 2 * q) / 3, y, q + 0.005], [(2 * q) / 3 - 0.016, h - 0.016, 0.04], FLAT, { bevel: 0.008, tone: 1.05 * (1 + f.jit(0.03)) });
      f.block('rubber', [0, 0.05, q + 0.02], [2 * q + 0.06, 0.1, 0.03], FLAT, { bevel: 0.006, tone: 0.9 });
      f.block('glow:red', [0, 1.115, q + 0.022], [2 * q - 0.02, 0.012, 0.012], FLAT, { bevel: 0.003 });
    });
    f.within([0, 0, q], FLAT, () => {
      // the portal: deep steel jambs with a line of light down each, a lintel with the lit board
      for (const k of [-1, 1]) {
        f.block('hull', [k * (WAY + q + 0.03) / 2 + k * 0.08, top / 2, 0], [q - WAY - 0.13, top, 0.1], FLAT, { bevel: 0.01, tone: 1.05 });
        f.block('brushed', [k * (WAY + 0.1), 1.17, -0.03], [0.2, 2.36, 0.3], FLAT, { bevel: 0.014, tone: 0.76 });
        f.block('glow:tube', [k * (WAY + 0.1), 1.17, 0.124], [0.022, 2.2, 0.008], FLAT, { bevel: 0.002 });
      }
      f.block('brushed', [0, 2.45, -0.03], [2 * WAY + 0.4, 0.24, 0.3], FLAT, { bevel: 0.014, tone: 0.76 });
      f.block('hull', [0, (2.57 + top) / 2, 0], [2 * q, top - 2.57, 0.1], FLAT, { bevel: 0.01, tone: 1.05 });
      f.block('rubber', [0, 2.45, 0.122], [0.62, 0.15, 0.012], FLAT, { bevel: 0.004, tone: 0.5 });
      for (const [x, k] of [[-0.2, 1], [0.2, -1]]) for (const s of [-1, 1]) f.plank('glow:red', [x + s * 0.045, 2.45 - 0.02 * k, 0.131], [x, 2.45 + 0.025 * k, 0.131], 0.016, 0.004, { n: [0, 0, 1], bevel: 0.001 });
      for (const [y, w] of [[2.485, 0.1], [2.45, 0.1], [2.415, 0.1]]) f.block('glow:red', [0, y, 0.131], [w, 0.012, 0.004], FLAT, { bevel: 0.001 });
      // its sill, and the paint before it
      f.block('brushed', [0, y0 - 0.02, -0.085], [2 * WAY + 0.3, 0.05, 0.17], FLAT, { bevel: 0.008, tone: 0.50 });
      f.within([0, y0 + 0.002, 0.42], [-T, 0, 0], () => stripes(f, 2 * WAY, 0.16, 0.24, [0.62, 0.41, 0.07]));
      // the key that calls it
      f.block('brushed', [WAY + 0.35, 1.16, 0.06], [0.12, 0.26, 0.03], FLAT, { bevel: 0.008, tone: 0.80 });
      f.tube('brushed', [[WAY + 0.35, 1.2, 0.07], [WAY + 0.35, 1.2, 0.09]], 0.032, 18, { tone: 0.88 });
      f.tube('glow:tube', ring(0.028).map(([a, b]) => [WAY + 0.35 + a, 1.2 + b, 0.092]), 0.0035, 5, { cap: false });
      f.block('glow:red', [WAY + 0.35, 1.1, 0.077], [0.05, 0.008, 0.004], FLAT, { bevel: 0.001 });
    });
    f.mark('light', [0, 2.2, q + 0.9], { colour: 'tube', power: 7, reach: 6 });
  });
}
