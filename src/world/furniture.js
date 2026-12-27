// More of what stands in the rooms: long tables, radio racks, batteries, lockers, a generator, a reception's keys, stores of fuel and water, and what lies about where a room was ravaged

import { bolt, chain, tubes } from './works.js';
import { sofa as couch } from './lakehouse.js';
import { drumOf, jerrycan, litter, vending } from './supplies.js';

const TAU = Math.PI * 2;
const T = Math.PI / 2;
const mix = (a, b, t) => a + (b - a) * t;

// the number of the next light in a room that you can put out by itself
export const next = (f) => (f.lampNo = (f.lampNo ?? 0) + 1);

export const MORE = {
  longtable(f) {
    for (let i = 0; i < 4; i++) f.plank('wood', [-1.4, 0.76, -0.33 + i * 0.22], [1.4, 0.76, -0.33 + i * 0.22], 0.21, 0.05, { seg: 8, tone: 0.95 + f.jit(0.1) });
    for (const x of [-1.1, 1.1]) {
      for (const k of [-1, 1]) f.plank('wood', [x, 0, k * 0.36], [x, 0.74, -k * 0.24], 0.1, 0.07, { n: [1, 0, 0], tone: 0.7 });
      f.plank('wood', [x, 0.7, -0.4], [x, 0.7, 0.4], 0.09, 0.05, { n: [1, 0, 0], tone: 0.7 });
    }
    f.plank('wood', [-1.1, 0.36, 0], [1.1, 0.36, 0], 0.1, 0.05, { n: [0, 0, 1], tone: 0.7 });
    // plates, mugs and a pan left on it
    for (const [x, z] of [[-1.05, 0.22], [-0.45, 0.24], [0.25, 0.22], [0.95, -0.22], [-0.7, -0.24]]) {
      f.tube('steel', [[x, 0.787, z], [x, 0.792, z], [x, 0.803, z]], [0.07, 0.1, 0.115], 16, { tone: 1.8, capTone: 1.4 });
      f.tube('china', [[x + 0.19, 0.787, z], [x + 0.19, 0.87, z]], [0.036, 0.04], 11, { tone: 2.2, capTone: 0.4 });
    }
    f.tube('iron', [[0.1, 0.787, -0.12], [0.1, 0.8, -0.12], [0.1, 0.9, -0.12]], [0.13, 0.16, 0.17], 18, { tone: 1.6, capTone: 0.5 });
    f.block('ochre', [-0.2, 0.82, -0.2], [0.3, 0.07, 0.14], [0, 0.4, 0], { bevel: 0.025, tone: [1.1, 0.8, 0.5] });
  },
  longbench(f) {
    f.plank('wood', [-1.3, 0.44, 0], [1.3, 0.44, 0], 0.32, 0.05, { seg: 7, tone: 0.9 });
    for (const x of [-1, 0, 1]) f.plank('wood', [x, 0, 0], [x, 0.42, 0], 0.28, 0.05, { n: [1, 0, 0], tone: 0.7 });
  },
  sofa: (f) => couch(f, [0, 0, 0], [0, 0, 0]),
  vending: (f, o) => vending(f, [0, 0, 0], 0, o),
  // a rack of sets with their dials and little lamps
  rack19(f, { n }) {
    const no = next(f);
    for (const x of [-0.3, 0.3]) for (const z of [-0.29, 0.27]) f.block('steel', [x, 0.98, z], [0.035, 1.96, 0.035], [0, 0, 0], { bevel: 0.006, tone: 1 });
    for (const y of [0.05, 1.95]) f.block('steel', [0, y, 0], [0.64, 0.04, 0.6], [0, 0, 0], { bevel: 0.01, tone: 0.9 });
    const rows = [0.24, 0.32, 0.2, 0.36, 0.24, 0.3];
    let y = 0.1;
    rows.forEach((h, i) => {
      const kind = (i + n) % 4;
      f.block('armour', [0, y + h / 2, 0], [0.57, h - 0.015, 0.5], [0, 0, 0], { bevel: 0.012, tone: 0.55 + 0.12 * ((i + n) % 3) });
      f.within([0, y + h / 2, 0.255], [0, 0, 0], () => {
        if (kind === 0) for (let k = 0; k < 12; k++) f.stone(`glow:${k % 5 === 1 ? 'red' : 'screen'}${no}`, [-0.2 + (k % 6) * 0.08, k < 6 ? 0.04 : -0.04, 0.004], [0.016, 0.016, 0.016], [0, 0, 0], { round: 1, rough: 0, n: 1 });
        else if (kind === 1) {
          f.pane(`dial${no}`, [[-0.24, -h * 0.28], [-0.02, -h * 0.28], [-0.02, h * 0.28], [-0.24, h * 0.28]], 0.004);
          for (const x of [0.07, 0.2]) f.tube('iron', [[x, 0, 0], [x, 0, 0.035]], 0.042, 14, { tone: 1.7 });
        } else if (kind === 2) for (let k = 0; k < 8; k++) {
          f.tube('brass', [[-0.24 + k * 0.069, 0.03, 0], [-0.24 + k * 0.069, 0.03, 0.02]], 0.015, 9);
          if (k % 3) f.tube('rubber', [[-0.24 + k * 0.069, 0.03, 0.02], [-0.22 + k * 0.06, -0.12, 0.09], [-0.2 + k * 0.05, -0.3, 0.05]], 0.007, 5, { tone: k % 2 ? 1 : 3 });
        } else for (let k = 0; k < 7; k++) f.plank('void', [-0.22, -h * 0.3 + k * h * 0.1, 0.002], [0.22, -h * 0.3 + k * h * 0.1, 0.002], 0.012, 0.004, { n: [0, 0, 1] });
        for (const k of [-1, 1]) f.plank('steel', [k * 0.265, -h * 0.3, 0.012], [k * 0.265, h * 0.3, 0.012], 0.014, 0.02, { n: [0, 0, 1], tone: 1.8 });
      });
      y += h;
    });
    f.tube('rubber', [[0.1, 1.95, -0.2], [0.12, 2.2, -0.28], [0.1, 2.5, -0.3]], 0.02, 7);
    if (n === 0) f.mark('light', [0.3, 1.3, 0.6], { colour: 'screen', power: 2.4, reach: 5, lamp: no, what: 'radio sets' });
  },
  // the desk a station speaks from: faders under a lit row, two screens, a microphone on its arm, headphones
  console(f) {
    const no = next(f);
    f.plank('wood', [-1.24, 0.74, 0], [1.24, 0.74, 0], 0.9, 0.05, { seg: 7, tone: [1.02, 0.8, 0.58] });
    for (const k of [-1, 1]) f.block('steel', [k * 1.12, 0.36, 0], [0.06, 0.72, 0.78], [0, 0, 0], { bevel: 0.01, tone: 0.8 });
    f.block('steel', [0, 0.5, -0.36], [2.2, 0.4, 0.03], [0, 0, 0], { bevel: 0.008, tone: 0.7 });
    f.within([0, 0.77, 0.1], [0.14, 0, 0], () => {
      f.block('armour', [0, 0.05, 0], [1.02, 0.08, 0.56], [0, 0, 0], { bevel: 0.015, tone: 0.5 });
      for (let i = 0; i < 12; i++) {
        const x = -0.44 + i * 0.08;
        f.plank('void', [x, 0.092, 0.06], [x, 0.092, 0.24], 0.01, 0.003, { n: [0, 1, 0] });
        f.block(i % 4 === 3 ? 'red' : 'china', [x, 0.102, 0.08 + 0.13 * f.r()], [0.032, 0.022, 0.045], [0, 0, 0], { bevel: 0.005, tone: i % 4 === 3 ? 1.6 : 1.8 });
        for (let j = 0; j < 3; j++) f.tube('iron', [[x, 0.09, -0.02 - j * 0.065], [x, 0.108, -0.02 - j * 0.065]], 0.014, 8, { tone: j === 1 ? [1.2, 0.8, 0.4] : 1.9 });
        f.stone(`glow:${i % 5 === 2 ? 'red' : 'screen'}${no}`, [x, 0.095, -0.225], [0.016, 0.012, 0.016], [0, 0, 0], { round: 1, rough: 0, n: 1 });
      }
    });
    for (const k of [-1, 1]) f.within([k * 0.82, 0.77, -0.12], [0, -k * 0.4, 0], () => {
      f.block('steel', [0, 0.01, 0], [0.24, 0.02, 0.18], [0, 0, 0], { bevel: 0.005, tone: 0.8 });
      f.tube('steel', [[0, 0, -0.03], [0, 0.2, -0.03]], 0.02, 8, { tone: 0.8 });
      f.block('armour', [0, 0.32, 0], [0.56, 0.35, 0.035], [-0.08, 0, 0], { bevel: 0.01, tone: 0.45 });
      f.within([0, 0.32, 0.02], [-0.08, 0, 0], () => f.pane(`dial${no}`, [[-0.25, -0.15], [0.25, -0.15], [0.25, 0.15], [-0.25, 0.15]]));
    });
    // the microphone in its cradle on a bent arm
    f.tube('iron', [[0.42, 0.76, -0.34], [0.42, 0.86, -0.34]], 0.03, 10, { tone: 1.4 });
    f.tube('steel', [[0.42, 0.86, -0.34], [0.5, 1.3, -0.24]], 0.012, 6, { tone: 1.2 });
    f.tube('steel', [[0.5, 1.3, -0.24], [0.12, 1.26, 0.26]], 0.012, 6, { tone: 1.2 });
    f.within([0.1, 1.17, 0.28], [0, 0.2, 0], () => {
      f.tube('steel', Array.from({ length: 17 }, (_, i) => [0.055 * Math.cos((i / 16) * TAU), 0.055 * Math.sin((i / 16) * TAU), 0]), 0.004, 5, { cap: false, tone: 1.8 });
      f.tube('iron', [[0, -0.09, 0], [0, 0.01, 0]], 0.026, 12, { tone: 1.5 });
      f.stone('steel', [0, 0.045, 0], [0.066, 0.09, 0.066], [0, 0, 0], { round: 1, n: 4, tone: 1.9 });
    });
    // headphones laid down, papers and a cold mug
    f.within([-0.78, 0.775, 0.3], [0, 0.6, 0], () => {
      f.tube('rubber', Array.from({ length: 11 }, (_, i) => [0.09 * Math.cos((i / 10) * Math.PI), 0.01, -0.11 * Math.sin((i / 10) * Math.PI)]), 0.009, 6, { tone: 1.6 });
      for (const k of [-1, 1]) f.tube('rubber', [[k * 0.105, 0.012, 0.02], [k * 0.065, 0.012, 0.02]], 0.04, 14, { tone: 1.3 });
    });
    for (let i = 0; i < 4; i++) f.block('paint', [1.0 + f.jit(0.08), 0.772 + i * 0.002, 0.24 + f.jit(0.05)], [0.21, 0.0016, 0.29], [0, f.jit(0.5), 0], { bevel: 0.0005, tone: [1.05, 1, 0.88] });
    f.tube('china', [[-1.08, 0.765, 0.26], [-1.08, 0.86, 0.26]], [0.038, 0.042], 12, { tone: [0.7, 0.3, 0.24], capTone: 0.3 });
    f.mark('light', [0, 1.3, 0.5], { colour: 'screen', power: 3, reach: 5, lamp: no, what: 'the desk' });
  },
  batteries(f) {
    f.block('wood', [0, 0.05, 0], [1.22, 0.09, 0.46], [0, 0, 0], { tone: 0.7 });
    for (let i = 0; i < 4; i++) {
      const x = -0.45 + i * 0.3;
      f.block('rubber', [x, 0.27, 0], [0.26, 0.34, 0.36], [0, 0, 0], { bevel: 0.02, tone: 1.8 });
      f.block('rubber', [x, 0.45, 0], [0.27, 0.03, 0.37], [0, 0, 0], { bevel: 0.01, tone: 2.6 });
      for (const k of [-1, 1]) f.tube('copper', [[x + k * 0.07, 0.46, 0.08], [x + k * 0.07, 0.5, 0.08]], 0.018, 8, { tone: 1.4 });
      if (i) f.tube('rubber', [[x - 0.23, 0.5, 0.08], [x - 0.15, 0.56, 0.08], [x - 0.07, 0.5, 0.08]], 0.012, 6, { tone: i % 2 ? 1 : 3 });
    }
    f.tube('rubber', [[0.52, 0.5, 0.08], [0.6, 0.6, -0.05], [0.6, 1.2, -0.2], [0.58, 2, -0.22]], 0.013, 6);
  },
  lockers(f, { n }) {
    for (let i = 0; i < 3; i++) f.within([-0.47 + i * 0.47, 0, 0], [0, 0, 0], () => {
      f.block('armour', [0, 0.95, -0.02], [0.45, 1.86, 0.44], [0, 0, 0], { bevel: 0.012, tone: 0.8 });
      const open = i === (n % 3);
      if (open) f.block('void', [0, 0.95, 0.196], [0.4, 1.74, 0.012], [0, 0, 0], { bevel: 0.002 });
      f.within([-0.21, 0, 0.21], [0, open ? -1.1 : 0, 0], () => {
        f.block('armour', [0.21, 0.95, 0.01], [0.41, 1.76, 0.022], [0, 0, 0], { bevel: 0.006, tone: 0.95 });
        for (let k = 0; k < 4; k++) f.plank('void', [0.09, 1.55 + k * 0.045, 0.023], [0.33, 1.55 + k * 0.045, 0.023], 0.014, 0.004, { n: [0, 0, 1] });
        f.tube('steel', [[0.36, 0.95, 0.02], [0.36, 0.98, 0.05], [0.36, 1.06, 0.05], [0.36, 1.09, 0.02]], 0.008, 6, { tone: 2 });
      });
    });
    f.stone('cloth', [0.1, 1.97, 0], [0.6, 0.2, 0.34], [0, 0.2, 0], { n: 4, round: 0.7, tone: [0.36, 0.42, 0.3] });
  },
  generator(f) {
    for (const z of [-0.36, 0.36]) f.block('steel', [0, 0.07, z], [1.9, 0.12, 0.1], [0, 0, 0], { bevel: 0.02, tone: 1 });
    // the engine: block, fins, head and flywheel
    f.block('rust', [-0.35, 0.45, 0], [0.8, 0.52, 0.5], [0, 0, 0], { bevel: 0.05, tone: 1.1 });
    for (let i = 0; i < 9; i++) f.block('iron', [-0.68 + i * 0.082, 0.82, 0], [0.03, 0.26, 0.42], [0, 0, 0], { bevel: 0.006, tone: 1.9 });
    f.block('steel', [-0.35, 0.98, 0], [0.76, 0.09, 0.36], [0, 0, 0], { bevel: 0.03, tone: 1.3 });
    f.tube('iron', [[-0.82, 0.48, 0], [-0.76, 0.48, 0]], 0.33, 26, { tone: 1.5 });
    f.tube('steel', [[-0.87, 0.48, 0], [-0.72, 0.48, 0]], 0.07, 12, { tone: 1.6 });
    // its dynamo and the box on top
    f.tube('armour', [[0.12, 0.45, 0], [0.18, 0.45, 0], [0.78, 0.45, 0], [0.86, 0.45, 0]], [0.2, 0.29, 0.29, 0.18], 24, { tone: 0.9 });
    for (let i = 0; i < 5; i++) f.tube('steel', Array.from({ length: 25 }, (_, j) => [0.26 + i * 0.11, 0.45 + 0.295 * Math.cos((j / 24) * TAU), 0.295 * Math.sin((j / 24) * TAU)]), 0.012, 5, { cap: false, tone: 1.1 });
    f.block('steel', [0.5, 0.86, 0], [0.42, 0.26, 0.32], [0, 0, 0], { bevel: 0.02, tone: 1.1 });
    for (const x of [0.38, 0.52]) f.tube('steel', [[x, 0.88, 0.16], [x, 0.88, 0.175]], 0.045, 14, { tone: 2, capTone: 1.8 });
    // tank, pipes and exhaust
    f.tube('hull', [[-0.68, 1.24, -0.12], [-0.65, 1.24, -0.12], [0.05, 1.24, -0.12], [0.08, 1.24, -0.12]], [0.1, 0.14, 0.14, 0.1], 18, { tone: [0.9, 0.36, 0.26] });
    f.tube('copper', [[-0.3, 1.1, -0.12], [-0.3, 1.03, 0.1], [-0.25, 0.9, 0.24]], 0.01, 6);
    f.tube('rust', [[-0.55, 0.95, 0.2], [-0.55, 1.1, 0.34], [-0.75, 1.3, 0.36], [-0.8, 2.6, 0.36]], 0.045, 10, { cap: false });
    f.tube('puddle', [[0.2, 0.004, 0.55], [0.2, 0.007, 0.55]], [0.3, 0.29], 20);
  },
  // a glazed cupboard, loot: how much is left in it
  cabinet(f, { loot = 0.7, goods }) {
    f.block('hull', [0, 0.95, -0.18], [1.02, 1.86, 0.05], [0, 0, 0], { bevel: 0.01, tone: 0.9 });
    for (const k of [-1, 1]) f.block('hull', [k * 0.5, 0.95, 0], [0.04, 1.86, 0.4], [0, 0, 0], { bevel: 0.01, tone: 0.95 });
    for (const y of [0.05, 0.6, 1.02, 1.44, 1.86]) f.block('hull', [0, y, 0], [1, 0.035, 0.38], [0, 0, 0], { bevel: 0.006, tone: 1 });
    f.block('hull', [0, 0.33, 0.19], [0.96, 0.5, 0.02], [0, 0, 0], { bevel: 0.008, tone: 1.05 });
    for (const y of [0.62, 1.04, 1.46]) goods(f, 0.92, y, 0.06, { full: loot, deep: 2 });
    for (const x of [-0.48, 0, 0.48]) f.block('hull', [x, 1.23, 0.2], [0.035, 1.24, 0.02], [0, 0, 0], { bevel: 0.005, tone: 1.05 });
    f.within([-0.24, 1.23, 0.203], [0, 0, 0], () => f.pane('dead', [[-0.22, -0.6], [0.05, -0.6], [-0.08, -0.1], [-0.22, 0.12]]));
    f.within([0.24, 1.23, 0.203], [0, 0, 0], () => f.pane('dead', [[0.22, 0.6], [-0.1, 0.6], [0.06, 0.1], [0.22, -0.05]]));
  },
  // a folding cloth screen
  partition(f) {
    for (let i = 0; i < 3; i++) f.within([-0.6 + i * 0.6, 0, 0], [0, i % 2 ? 0.3 : -0.3, 0], () => {
      for (const k of [-0.29, 0.29]) f.tube('steel', [[k, 0, 0], [k, 1.7, 0]], 0.012, 7, { tone: 1.8 });
      for (const y of [0.25, 1.68]) f.tube('steel', [[-0.29, y, 0], [0.29, y, 0]], 0.01, 6, { tone: 1.8 });
      f.sheet('cloth', (u, v) => [(u - 0.5) * 0.56, 0.27 + v * 1.4, 0.014 * Math.sin(u * 26)], 16, 8, { w: 0.56, d: 1.4, tone: [1.05, 1.08, 1.02] });
      f.sheet('cloth', (u, v) => [(u - 0.5) * 0.56, 0.27 + v * 1.4, 0.014 * Math.sin(u * 26) - 0.004], 16, 8, { w: 0.56, d: 1.4, flip: true, tone: [1.05, 1.08, 1.02] });
    });
  },
  // fuel cans in two rows, one on another
  cans(f) {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) if (!(j && i === 4)) jerrycan(f, [-0.5 + i * 0.24, j * 0.44, 0.02 * (i % 2)], T + f.jit(0.08), (i + j) % 3 ? [0.42, 0.46, 0.34] : [0.8, 0.32, 0.24]);
  },
  water(f) {
    drumOf(f, [-0.31, 0, 0], 0.4);
    drumOf(f, [0.31, 0, 0.02], 1.5);
    f.tube('steel', [[-0.31, 0.72, 0.29], [-0.31, 0.72, 0.36], [-0.31, 0.68, 0.38]], 0.014, 7, { tone: 1.8 });
  },
  // a roof beam that has come down, one end still up
  beam(f, { roof }) {
    const high = Math.min(roof, 3.2);
    f.plank('dark', [0, 0.05, 0.8], [0.12, high + 0.15, -high * 0.95 + 0.5], 0.2, 0.22, { n: [1, 0, 0], seg: 5, snapA: 0.5, tone: 1.3 });
    for (let i = 0; i < 5; i++) f.plank('wood', [f.jit(0.5), 0.04 + 0.03 * i, 0.2 + f.jit(0.5)], [f.jit(0.6) + 0.3, 0.05 + 0.03 * i, -0.5 + f.jit(0.3)], 0.16, 0.024, { snap: 0.8, tone: 0.8 });
  },
};

// a heap of snow blown in: [x, z, wide, deep, high]
function blown(f, [x, z, w, d, h]) {
  const { lump, r } = f;
  const [sx, sz] = [r() * 40, r() * 40];
  f.sheet('snow', (u, v) => {
    const [a, b] = [2 * u - 1, 2 * v - 1];
    const k = Math.max(0, 1 - a * a) * Math.max(0, 1 - b * b);
    const edge = 1 + 0.35 * (lump(sx + a * 2, sz + b * 2) - 0.5);
    return [x + (a * w * edge) / 2, -0.012 + h * k ** 0.8 * (0.7 + 0.6 * lump(sx + u * 5, sz + v * 5)), z + (b * d * edge) / 2];
  }, 26, 20, { w, d });
}
// what lies about in a room that was gone through: boards off the ceiling, papers, tins, broken glass, and snow
export function ravage(f, R) {
  const { r, jit } = f;
  const { w, d, h } = R;
  for (const q of R.snow ?? []) blown(f, q);
  const spot = (m) => [jit(w / 2 - m), jit(d / 2 - m)];
  const many = Math.round((w * d) / 5);
  for (let i = 0; i < many; i++) {
    const [x, z] = spot(0.6);
    const a = r() * TAU;
    const l = 0.35 + 0.8 * r();
    f.plank(R.kind === 'log' ? 'wood' : 'paint', [x, 0.02 + 0.02 * r(), z], [x + l * Math.cos(a), 0.02 + 0.05 * r(), z + l * Math.sin(a)].map((v, k) => (k === 1 ? v : Math.max(-(k ? d : w) / 2 + 0.05, Math.min((k ? d : w) / 2 - 0.05, v)))), 0.1 + 0.07 * r(), 0.022, { snap: 0.7, tone: 0.8 });
  }
  for (let i = 0; i < many * 4; i++) {
    const [x, z] = spot(0.3);
    f.block('paint', [x, 0.006 + 0.002 * (i % 5), z], [0.15 + 0.08 * r(), 0.0016, 0.2 + 0.09 * r()], [jit(0.02), r() * TAU, jit(0.02)], { bevel: 0.0005, tone: [1.02, 0.97, 0.84] });
  }
  litter(f, [0, 0, 0], Math.min(w, d) / 2 - 0.6, Math.round(many * 1.2));
  // under each broken window its glass
  for (const i of R.smashed ?? []) {
    const [wall, u, , wide] = R.windows[i];
    const side = wall === 'left' || wall === 'right';
    const s = wall === 'left' || wall === 'back' ? -1 : 1;
    for (let k = 0; k < 16; k++) {
      const [a, b] = [u + jit(wide * 0.6), 0.12 + 0.7 * r()];
      f.stone('ice', side ? [s * (w / 2 - b), 0.008, a] : [a, 0.008, s * (d / 2 - b)], [0.04 + 0.08 * r(), 0.008, 0.03 + 0.05 * r()], [0, r() * 3, 0], { n: 1, round: 0 });
    }
  }
  // stuffing and rags
  for (let i = 0; i < 3; i++) {
    const [x, z] = spot(0.8);
    const turn = r() * 3;
    f.within([x, 0, z], [0, turn, 0], () => f.sheet('cloth', (u, v) => [(u - 0.5) * 0.8, 0.012 + 0.07 * f.lump(u * 5 + i, v * 5) * Math.sin(u * 3.14) * Math.sin(v * 3.14), (v - 0.5) * 0.6], 14, 12, { w: 0.8, d: 0.6, tone: [[0.5, 0.3, 0.22], [0.34, 0.4, 0.42], [0.6, 0.54, 0.42]][i] }));
  }
  // and a length of the ceiling hanging by a nail
  if (R.kind !== 'log') f.plank('paint', [-w * 0.28, h - 0.02, -d * 0.2], [-w * 0.28 + 0.35, h - 1.05, -d * 0.2 + 0.15], 0.2, 0.024, { snapB: 0.4, tone: 0.8 });
}

// a strip light that has come off one of its chains
export function loose(f, x, z, h) {
  chain(f, [x - 0.62, h - 0.02, z], [x - 0.62, h - 0.42, z], 0.018);
  f.tube('iron', [[x + 0.4, h - 0.02, z], [x + 0.36, h - 0.3, z + 0.02], [x + 0.42, h - 0.55, z]], 0.006, 5);
  f.within([x - 0.62, h - 0.44, z], [0, 0.12, -1.02], () => tubes(f, [0.7, 0, 0], [T, 0, 0], 1.5, { dead: true, guard: false }));
}
// a board of keys on hooks, w wide, some of them gone
export function keys(f, p, w = 1.1) {
  f.within(p, [0, 0, 0], () => {
    f.block('wood', [0, 0, 0], [w, 0.62, 0.03], [0, 0, 0], { bevel: 0.008, tone: 0.6 });
    for (let i = 0; i < 10; i++) {
      const [x, y] = [-w / 2 + 0.13 + (i % 5) * ((w - 0.26) / 4), 0.17 - Math.floor(i / 5) * 0.3];
      bolt(f, [x, y, 0.02], [0, 0, 1], 0.012);
      f.block('paint', [x, y + 0.055, 0.018], [0.07, 0.04, 0.004], [0, 0, 0], { bevel: 0.001 });
      if ((i * 7) % 10 < 6) f.within([x, y, 0.035], [0, 0, f.jit(0.1)], () => {
        f.tube('brass', [[0, 0, 0], [0, -0.04, 0], [0, -0.1, 0]], [0.008, 0.005, 0.005], 6);
        f.block('red', [0, -0.13, 0], [0.045, 0.075, 0.012], [0, 0, 0], { bevel: 0.005, tone: 1.6 });
      });
    }
  });
}
// papers pinned to a board, w by h
export function pinned(f, p, w, h, n, tones = [[1.02, 0.96, 0.82], [0.9, 0.95, 1], [1, 0.86, 0.72]]) {
  f.within(p, [0, 0, 0], () => {
    f.block('wood', [0, 0, 0], [w + 0.08, h + 0.08, 0.02], [0, 0, 0], { bevel: 0.006, tone: 0.55 });
    f.block('ochre', [0, 0, 0.008], [w, h, 0.012], [0, 0, 0], { bevel: 0.002, tone: [0.8, 0.62, 0.42] });
    for (let i = 0; i < n; i++) {
      const [a, b] = [0.14 + 0.1 * f.r(), 0.16 + 0.1 * f.r()];
      const [x, y] = [f.jit(w / 2 - a / 2 - 0.02), f.jit(h / 2 - b / 2 - 0.02)];
      f.block('paint', [x, y, 0.016 + 0.0012 * i], [a, b, 0.001], [0, 0, f.jit(0.12)], { bevel: 0.0004, tone: tones[i % tones.length] });
      f.stone('red', [x, y + b * 0.42, 0.022 + 0.0012 * i], [0.014, 0.014, 0.014], [0, 0, 0], { round: 1, n: 1, tone: 2 });
    }
  });
}
export { mix };
