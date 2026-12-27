// The way in under the lab: a white corridor let into the rock, a hall of glass tanks, windows on dark cells, and a chamber between two contamination doors where it meets the cave

import { CHAMBER, DOORS, WAY, at, size } from './drifts.js';
import { here, spot, line } from './mines.js';
import { tubes, wire, plating } from './works.js';
import { stripes } from './blast.js';
import { glass } from './airlock.js';
import { liftFront } from './cabin.js';
import { crt, rack } from './serverlab.js';
import { write } from './kanji.js';

const TAU = Math.PI * 2;
const H = Math.PI / 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const WHITE = [1.0, 1.02, 0.98];
const GREEN = [0.5, 0.66, 0.6];
const RED = [0.72, 0.07, 0.05];

// the cells behind glass: [s, which wall, what is in it]
const CELLS = [[25, -1, 'racks'], [30, 1, 'garden'], [57.6, -1, 'shard'], [66, -1, 'broken'], [75.5, -1, 'bed'], [89, 1, 'racks'], [95.5, -1, 'shard'], [104, 1, 'garden'], [110, -1, 'broken']];
// steel doors in the walls that stay shut: [s, which wall, the room's name]
const ROOMS = [[22, 1, '標本室'], [61.5, -1, '冷凍室'], [71, -1, '培養室'], [92, -1, '電源'], [99.5, 1, '標本室'], [107, 1, '非常口']];

// ---- the leaves that slide apart as you come near, each about the middle of its own foot ----
export function lockSteel(f) {
  const [w, h] = [WAY.w / 2, WAY.h + 0.04];
  f.block('hull', [0, h / 2, 0], [w, h, 0.12], FLAT, { bevel: 0.02, tone: [0.92, 0.94, 0.9] });
  for (const z of [-1, 1]) f.within(FLAT, [0, z > 0 ? 0 : Math.PI, 0], () => {
    for (const [y, b] of [[0.42, 0.62], [1.86, 0.62]]) f.block('hull', [0, y, 0.066], [w - 0.16, b, 0.02], FLAT, { bevel: 0.01, tone: [0.8, 0.83, 0.8] });
    f.within([0, 0.98, 0.062], FLAT, () => stripes(f, w - 0.04, 0.24, 0.3, [0.86, 0.5, 0.05]));
    f.block('rubber', [0, 0.05, 0.062], [w, 0.1, 0.012], FLAT, { bevel: 0.004 });
    // a thick little window and the bar that pulls it
    f.tube('brushed', Array.from({ length: 21 }, (_, i) => [0.13 * Math.cos((i / 20) * TAU), 1.36 + 0.13 * Math.sin((i / 20) * TAU), 0.066]), 0.022, 8, { cap: false, tone: 0.7 });
    f.tube('void', [[0, 1.36, 0.05], [0, 1.36, 0.066]], 0.12, 20);
    for (let i = 0; i < 6; i++) f.tube('iron', [[0.13 * Math.cos((i / 6) * TAU), 1.36 + 0.13 * Math.sin((i / 6) * TAU), 0.08], [0.13 * Math.cos((i / 6) * TAU), 1.36 + 0.13 * Math.sin((i / 6) * TAU), 0.094]], 0.012, 6, { tone: 1.6 });
  });
  for (const k of [-1, 1]) f.block('rubber', [k * (w / 2 - 0.002), h / 2, 0], [0.014, h - 0.02, 0.1], FLAT, { bevel: 0.003, tone: 0.6 });
}
export function lockGlass(f) {
  const [w, h] = [WAY.w / 2, WAY.h + 0.04];
  glass(f, -w / 2 + 0.05, 0.24, w / 2 - 0.05, h - 0.08);
  for (const s of [-1, 1]) f.block('brushed', [s * (w / 2 - 0.03), h / 2, 0], [0.06, h, 0.05], FLAT, { bevel: 0.005, tone: 0.76 });
  for (const [y, b] of [[0.13, 0.26], [h - 0.05, 0.1]]) f.block('brushed', [0, y, 0], [w - 0.1, b, 0.05], FLAT, { bevel: 0.005, tone: 0.76 });
  f.block('paint', [0, 1.3, 0], [w - 0.12, 0.05, 0.007], FLAT, { bevel: 0.001, tone: [0.95, 0.13, 0.1] });
  f.block('paint', [0, 1.2, 0], [w - 0.12, 0.018, 0.007], FLAT, { bevel: 0.001, tone: [0.95, 0.13, 0.1] });
}

// a steel plate with a word on it, looking along +z
function sign(f, p, text, high, { tone = RED, back = WHITE, pad = 0.12 } = {}) {
  const w = [...text].length * high * 1.1 + 2 * pad;
  f.within(p, FLAT, () => {
    f.block('hull', FLAT, [w, high + 1.5 * pad, 0.02], FLAT, { bevel: 0.006, tone: back });
    write(f, text, [0, 0, 0.0125], high, { gap: 1.1, tone });
  });
}

// the wall across the way that a pair of doors stands in, z along the way; outer: the side of it that is the cave's
function across(f, t, { s, leaf, off }, i) {
  const { hw, h } = size(t, s);
  const [W, HT] = [WAY.w / 2, WAY.h];
  here(f, t, s, () => {
    if (leaf === 'lock-steel') {
      // cast concrete let into the rock, a deep steel frame in it
      for (const k of [-1, 1]) f.block('concrete', [k * (W + 1.72), 1.7, 0], [3.04, 5, 0.8], FLAT, { bevel: 0.05, wear: 0.02, tone: 0.95 });
      f.block('concrete', [0, HT + 1.34, 0], [2 * W + 0.5, 2.2, 0.8], FLAT, { bevel: 0.05, wear: 0.02, tone: 0.95 });
      for (const k of [-1, 1]) f.block('brushed', [k * (W + 0.12), HT / 2, 0], [0.24, HT + 0.2, 0.92], FLAT, { bevel: 0.02, tone: 0.62 });
      f.block('brushed', [0, HT + 0.14, 0], [2 * W + 0.48, 0.28, 0.92], FLAT, { bevel: 0.02, tone: 0.62 });
      f.within([0, 0, -0.41], [0, Math.PI, 0], () => {
        for (const k of [-1, 1]) f.within([k * (W + 0.62), 1.2, 0], FLAT, () => stripes(f, 0.6, 2.4, 0.42, [0.8, 0.5, 0.06]));
        sign(f, [0, HT + 0.62, 0.03], '隔離扉', 0.4);
        sign(f, [0, HT + 1.12, 0.02], '第九研究所', 0.24, { tone: 0.1 });
        for (const k of [-1, 1]) {
          f.block('iron', [k * 1.2, HT + 0.62, 0.04], [0.2, 0.2, 0.08], FLAT, { bevel: 0.02 });
          f.stone('glow:red', [k * 1.2, HT + 0.62, 0.12], [0.14, 0.14, 0.14], FLAT, { round: 1, rough: 0, n: 3 });
        }
        sign(f, [-W - 0.62, 1.62, 0.02], '立入禁止', 0.1, { tone: 0.95, back: RED, pad: 0.05 });
        // the box that opens it
        f.block('hull', [W + 0.62, 1.2, 0.05], [0.2, 0.3, 0.09], FLAT, { bevel: 0.015, tone: 0.9 });
        f.block('glow:screen', [W + 0.62, 1.27, 0.098], [0.13, 0.08, 0.004], FLAT, { bevel: 0.001 });
        for (let j = 0; j < 9; j++) f.block('rubber', [W + 0.58 + 0.04 * (j % 3), 1.18 - 0.035 * Math.floor(j / 3), 0.098], [0.026, 0.022, 0.012], FLAT, { bevel: 0.003, tone: 1.6 });
      });
      f.mark('lamp', [0, HT + 0.5, -1.2], { colour: 'red', power: 3.4, reach: 8, halo: 0 });
      f.within([0, HT + 1.42, -0.5], [0, Math.PI, 0], () => tubes(f, FLAT, [0.5, 0, 0], 1.5, { power: 6, reach: 9 }));
    } else {
      // a steel frame with panes beside the way, white boards over it
      const side = hw + 0.1 - W;
      for (const k of [-1, 1]) {
        f.block('brushed', [k * (W + 0.04), h / 2, 0], [0.08, h + 0.1, 0.16], FLAT, { bevel: 0.008, tone: 0.7 });
        f.within([k * (W + side / 2 + 0.04), 0, 0], FLAT, () => {
          f.block('hull', [0, 0.5, 0], [side, 1.02, 0.08], FLAT, { bevel: 0.01, tone: GREEN });
          glass(f, -side / 2, 1.02, side / 2, HT);
          f.block('brushed', [0, 1.02, 0], [side, 0.05, 0.12], FLAT, { bevel: 0.006, tone: 0.7 });
        });
      }
      f.block('hull', [0, (HT + h) / 2 + 0.12, 0], [2 * hw + 0.2, h - HT + 0.14, 0.1], FLAT, { bevel: 0.01, tone: WHITE });
      f.block('brushed', [0, HT + 0.1, off], [2 * hw - 0.1, 0.17, 0.16], FLAT, { bevel: 0.01, tone: 0.7 });
      const [front, back] = i === 1 ? ['清浄区域', '除染室'] : ['研究所', '研究所'];
      f.within([0, h - 0.34, -0.055], [0, Math.PI, 0], () => sign(f, FLAT, front, 0.2, { tone: i === 1 ? [0.04, 0.3, 0.16] : 0.1, back: [1.1, 1.1, 1.05], pad: 0.07 }));
      f.within([0, h - 0.34, 0.055], FLAT, () => sign(f, FLAT, back, 0.2, { tone: i === 1 ? RED : 0.1, back: [1.1, 1.1, 1.05], pad: 0.07 }));
      for (const k of [-1, 1]) f.block(i === 1 ? 'glow:red' : 'glow:tube', [k * (W + 0.3), HT + 0.1, off + Math.sign(off) * 0.085], [0.24, 0.03, 0.01], FLAT, { bevel: 0.002 });
    }
    // the rail its leaves hang from, and the plate they run over
    f.block('brushed', [0, HT + 0.02, off], [Math.min(2 * hw - 0.1, 3.8), 0.07, 0.09], FLAT, { bevel: 0.01, tone: 0.55 });
    f.block('brushed', [0, 0.012, 0], [2 * W, 0.022, 1.0], FLAT, { bevel: 0.006, tone: 0.55 });
  });
}

// gold lines beating up a splinter, z out from its middle
function veins(f, z, l, thin) {
  for (const [x, a, b, q] of [[-0.05, -1, 0.7, 0.05], [0.03, -0.7, 0.95, -0.04], [0.09, -1, 0.2, 0]]) f.ribbon('glow:circuit', [[x, a], [x, mix(a, b, 0.5)], [x + q, mix(a, b, 0.62)], [x + q, b]].map(([u, y]) => [u * mix(1, thin, (y + 1) / 2), y * l, z * mix(1, thin, (y + 1) / 2)]), 0.014, [0, 0, 1], { from: a, id: f.r() });
}

// ---- what is behind the glass, in the wall's frame: x along it, +z out into the corridor ----
const IN = {
  racks(f) {
    for (const x of [-0.9, 0, 0.9]) rack(f, [x, 0, -1.3], [0, 0, 0], 2.05, { door: false, dead: x === 0 });
    f.mark('lamp', [0, 1.9, -0.5], { colour: 'deep', power: 5, reach: 6, halo: 0 });
  },
  // beds of moss under lamps, gone wild
  garden(f) {
    for (const [y, z] of [[0.75, -0.9], [1.5, -1.35]]) {
      f.block('brushed', [0, y, z], [2.2, 0.05, 0.6], FLAT, { bevel: 0.008, tone: 0.7 });
      f.block('hull', [0, y + 0.08, z], [2.1, 0.12, 0.5], FLAT, { bevel: 0.01, tone: 0.9 });
      for (let i = 0; i < 22; i++) {
        const [x, d, l] = [-0.98 + (i * 1.96) / 21, z + f.jit(0.18), 0.12 + 0.24 * f.r()];
        f.stone('vine', [x, y + 0.15, d], [0.16, 0.1, 0.18], [0, f.r() * TAU, 0], { round: 0.9, rough: 0.2, n: 3, tone: 1.4 });
        for (let j = 0; j < 3; j++) { const a = f.r() * TAU; f.tube('vine', [[x, y + 0.15, d], [x + 0.06 * Math.cos(a), y + 0.15 + l * 0.7, d + 0.06 * Math.sin(a)], [x + 0.17 * Math.cos(a), y + 0.15 + l, d + 0.17 * Math.sin(a)]], [0.01, 0.014, 0.002], 5, { tone: 1.6 }); }
      }
      f.block('glow:red', [0, y + 0.62, z], [1.9, 0.02, 0.06], FLAT, { bevel: 0.004 });
      f.block('hull', [0, y + 0.655, z], [2.0, 0.05, 0.2], FLAT, { bevel: 0.01, tone: 0.8 });
      for (const k of [-1, 1]) f.block('brushed', [k * 1.05, 1.15, z], [0.05, 2.3, 0.05], FLAT, { bevel: 0.006, tone: 0.7 });
    }
    f.mark('lamp', [0, 1.5, -0.4], { colour: 'red', power: 3, reach: 5, halo: 0 });
  },
  // a splinter of the black stone held between clamps
  shard(f) {
    f.block('hull', [0, 0.34, -0.95], [1.1, 0.68, 0.8], FLAT, { bevel: 0.03, tone: 0.95 });
    f.within([0, 1.36, -0.95], [0.1, 0.5, 0.12], () => { f.block('obsidian', FLAT, [0.42, 1.2, 0.3], FLAT, { bevel: 0.06, taper: 0.4 }); veins(f, 0.154, 0.6, 0.6); });
    for (const k of [-1, 1]) { f.tube('brushed', [[k * 0.48, 0.68, -0.95], [k * 0.48, 1.5, -0.95], [k * 0.2, 1.5, -0.95]], 0.03, 10, { tone: 0.7 }); f.block('rubber', [k * 0.23, 1.5, -0.95], [0.08, 0.14, 0.2], FLAT, { bevel: 0.02 }); }
    crt(f, [-0.95, 0.98, -1.2], 0.5, 0.8, 'screen');
    f.block('hull', [-0.95, 0.36, -1.2], [0.5, 0.72, 0.5], FLAT, { bevel: 0.02, tone: 0.8 });
    f.mark('lamp', [0, 1.9, -0.3], { colour: 'circuit', power: 5, reach: 5, halo: 0 });
  },
  bed(f) {
    f.block('brushed', [0.1, 0.62, -0.95], [1.9, 0.06, 0.7], FLAT, { bevel: 0.01, tone: 0.7 });
    f.block('cloth', [0.1, 0.71, -0.95], [1.84, 0.13, 0.66], FLAT, { bevel: 0.05, tone: [0.8, 0.86, 0.82] });
    for (const x of [-0.75, 0.95]) for (const z of [-1.24, -0.66]) f.tube('brushed', [[x, 0, z], [x, 0.6, z]], 0.02, 8, { tone: 0.6 });
    for (const x of [-0.4, 0.5]) f.block('dark', [x, 0.785, -0.95], [0.07, 0.012, 0.7], FLAT, { bevel: 0.004, tone: 0.9 });
    f.tube('brushed', [[1.0, 2.5, -1.4], [0.7, 2.1, -1.1], [0.2, 1.98, -0.95]], 0.024, 8, { tone: 0.7 });
    f.tube('hull', [[0.2, 2.02, -0.95], [0.2, 1.95, -0.95], [0.2, 1.88, -0.95]], [0.08, 0.2, 0.24], 20, { tone: 0.95 });
    f.tube('glow:tube', [[0.2, 1.885, -0.95], [0.2, 1.87, -0.95]], 0.17, 18);
    f.mark('lamp', [0.2, 1.5, -0.8], { colour: 'tube', power: 5, reach: 5, halo: 0 });
  },
  // something came out through this one
  broken(f) {
    f.within([0.3, 0.18, -0.9], [0.1, 0.4, 1.35], () => { f.block('brushed', FLAT, [1.2, 0.05, 0.6], FLAT, { bevel: 0.01, tone: 0.5 }); for (const x of [-0.5, 0.5]) for (const z of [-0.24, 0.24]) f.tube('brushed', [[x, 0, z], [x, -0.6, z]], 0.016, 7, { tone: 0.5 }); });
    for (const [x, y, a] of [[-0.7, 1.5, 0.5], [-0.58, 1.46, 0.46], [-0.46, 1.44, 0.4], [0.62, 1.1, -0.7], [0.72, 1.14, -0.66]]) f.within([x, y, -1.735], [0, 0, a], () => f.block('void', FLAT, [0.018, 0.8, 0.006], FLAT, { bevel: 0.001 }));
    f.block('glow:dead', [0, 2.52, -0.9], [0.9, 0.04, 0.12], FLAT, { bevel: 0.006 });
  },
};
function cell(f, w, what) {
  const [y0, y1, d] = [1.06, 2.2, 1.8];
  const o = { bevel: 0.004, tone: what === 'broken' ? 0.55 : 0.85 };
  for (const [p, q] of [[[0, -0.03, -d / 2 - 0.05], [w + 0.2, 0.06, d]], [[0, 2.62, -d / 2 - 0.05], [w + 0.2, 0.08, d]], [[0, 1.3, -d], [w + 0.2, 2.7, 0.08]], [[-w / 2 - 0.02, 1.3, -d / 2 - 0.05], [0.08, 2.7, d]], [[w / 2 + 0.02, 1.3, -d / 2 - 0.05], [0.08, 2.7, d]]]) f.block('hull', p, q, FLAT, o);
  IN[what](f);
  // the frame, deep as the wall, and its glass
  for (const [p, q] of [[[0, y0, 0], [w, 0.09, 0.26]], [[0, y1, 0], [w, 0.09, 0.26]], [[-w / 2 + 0.04, (y0 + y1) / 2, 0], [0.09, y1 - y0, 0.26]], [[w / 2 - 0.04, (y0 + y1) / 2, 0], [0.09, y1 - y0, 0.26]]]) f.block('brushed', p, q, FLAT, { bevel: 0.012, tone: 0.72 });
  if (what !== 'broken') return void (glass(f, -w / 2 + 0.05, y0, 0, y1), glass(f, 0, y0, w / 2 - 0.05, y1), f.block('brushed', [0, (y0 + y1) / 2, 0], [0.05, y1 - y0, 0.08], FLAT, { bevel: 0.006, tone: 0.72 }));
  for (let i = 0; i < 16; i++) {
    const low = i % 2;
    const [x, l] = [-w / 2 + 0.12 + (i * (w - 0.24)) / 15, 0.1 + 0.3 * f.r()];
    f.slab('glasspane', low ? [[x - 0.09, y0 + 0.03], [x + 0.09, y0 + 0.03], [x + f.jit(0.05), y0 + 0.03 + l]] : [[x + 0.09, y1 - 0.03], [x - 0.09, y1 - 0.03], [x + f.jit(0.05), y1 - 0.03 - l]], 0.008, { tone: 1, spread: 0 });
  }
  for (let i = 0; i < 26; i++) f.block('glasspane', [f.jit(1.1), 0.02, 0.2 + 0.7 * f.r()], [0.03 + 0.08 * f.r(), 0.006, 0.03 + 0.05 * f.r()], [0, f.r() * TAU, 0], { bevel: 0.001, tone: 1 });
}

// a shut steel door in the wall, its name beside it
function shutDoor(f, name) {
  f.block('brushed', [0, 1.1, 0.03], [1.22, 2.24, 0.1], FLAT, { bevel: 0.012, tone: 0.6 });
  f.block('hull', [0, 1.06, 0.075], [1.0, 2.08, 0.05], FLAT, { bevel: 0.012, tone: [0.62, 0.74, 0.7] });
  f.block('void', [0.24, 1.5, 0.101], [0.2, 0.52, 0.006], FLAT, { bevel: 0.002 });
  f.block('brushed', [0, 0.16, 0.102], [0.92, 0.24, 0.006], FLAT, { bevel: 0.002, tone: 0.7 });
  f.tube('brushed', [[-0.38, 0.98, 0.1], [-0.38, 1.0, 0.17], [-0.38, 1.3, 0.17], [-0.38, 1.32, 0.1]], 0.014, 8, { tone: 0.9 });
  f.block('hull', [-0.82, 1.3, 0.05], [0.14, 0.22, 0.05], FLAT, { bevel: 0.01, tone: 0.9 });
  f.block('glow:red', [-0.82, 1.35, 0.077], [0.05, 0.02, 0.004], FLAT, { bevel: 0.001 });
  sign(f, [0, 2.42, 0.05], name, 0.15, { tone: 0.1, back: [1.1, 1.1, 1.05], pad: 0.06 });
}

// ---- what stands about in it, about its own middle ----
export const STUFF = {
  // a tank of cloudy water lit from below, a black splinter hanging in it
  tank(f, i = 0) {
    f.tube('hull', [[0, 0, 0], [0, 0.04, 0], [0, 0.42, 0], [0, 0.46, 0]], [0.58, 0.6, 0.6, 0.55], 28, { tone: 0.9 });
    f.tube('brushed', [[0, 0.44, 0], [0, 0.56, 0]], 0.53, 28, { tone: 0.7 });
    if (i % 4 !== 2) for (const flip of [false, true]) f.sheet('glow:vat', (u, v) => [-0.46 * Math.cos(Math.PI * u), mix(0.57, 2.46, v), -0.46 * Math.sin(Math.PI * u) * 0.9], 18, 2, { w: 1.4, d: 1.9, flip });
    f.tube('glasspane', [[0, 0.56, 0], [0, 2.5, 0]], 0.5, 28, { cap: false, tone: 1 });
    f.tube('brushed', [[0, 2.46, 0], [0, 2.6, 0]], 0.53, 28, { tone: 0.7 });
    f.tube('hull', [[0, 2.58, 0], [0, 2.8, 0], [0, 2.95, 0]], [0.6, 0.6, 0.3], 28, { tone: 0.9 });
    if (i % 4 !== 2) f.within([0, 1.5, 0], [0.15 * (i % 3), i * 1.3, 0.2], () => { f.block('obsidian', FLAT, [0.3, 0.9, 0.24], FLAT, { bevel: 0.05, taper: 0.5 }); veins(f, 0.124, 0.45, 0.5); });
    for (let j = 0; j < 9; j++) f.stone('glasspane', [f.jit(0.3), 0.8 + 1.5 * f.r(), f.jit(0.3)], [0.03, 0.03, 0.03], FLAT, { round: 1, rough: 0, n: 2, tone: 1 });
    for (const [x, z] of [[-0.45, -0.45], [0.45, -0.45]]) f.tube('rubber', [[x, 0.3, z], [x * 1.25, 0.9, z * 1.1], [x * 1.2, 2.4, z], [x * 0.7, 2.88, z * 0.5]], 0.03, 8);
    f.mark('lamp', [0, 1.3, 0.75], { colour: 'deep', power: 4.5, reach: 6, halo: 0.6 });
  },
  // a bench of glass and notes under a shelf
  bench(f) {
    f.block('hull', [0, 0.9, 0], [2.2, 0.05, 0.72], FLAT, { bevel: 0.01, tone: WHITE });
    for (const x of [-0.75, 0.1, 0.8]) f.block('hull', [x, 0.44, -0.03], [0.56, 0.84, 0.6], FLAT, { bevel: 0.012, tone: GREEN });
    for (const x of [-0.75, 0.1, 0.8]) for (const y of [0.3, 0.7]) f.block('brushed', [x, y, 0.28], [0.2, 0.02, 0.03], FLAT, { bevel: 0.005, tone: 0.9 });
    f.block('hull', [0, 1.62, -0.24], [2.1, 0.04, 0.26], FLAT, { bevel: 0.008, tone: WHITE });
    for (const x of [-1, 1]) f.block('brushed', [x, 1.28, -0.3], [0.04, 0.72, 0.06], FLAT, { bevel: 0.006, tone: 0.7 });
    f.block('glow:tube', [0, 1.592, -0.24], [1.6, 0.012, 0.05], FLAT, { bevel: 0.002 });
    crt(f, [-0.7, 1.12, -0.08], 0.16, 0.72, 'screen');
    for (let i = 0; i < 6; i++) f.tube(i % 2 ? 'glasspane' : 'china', [[0.05 + i * 0.13, 0.925, -0.1 + f.jit(0.06)], [0.05 + i * 0.13, 1.0, -0.1], [0.05 + i * 0.13, 1.08 + 0.05 * f.r(), -0.1]], [0.045, 0.045, 0.016], 12, { tone: i % 2 ? 1 : [0.3, 0.75, 0.5] });
    for (let i = 0; i < 7; i++) f.tube('china', [[-0.9 + i * 0.28, 1.64, -0.24], [-0.9 + i * 0.28, 1.76, -0.24], [-0.9 + i * 0.28, 1.83, -0.24]], [0.05, 0.05, 0.02], 10, { tone: i % 3 ? 1.3 : [0.7, 0.4, 0.16] });
    for (let i = 0; i < 4; i++) f.block('linen', [-0.05 + f.jit(0.3), 0.93 + i * 0.002, 0.16 + f.jit(0.1)], [0.21, 0.002, 0.3], [0, f.jit(1), 0], { bevel: 0.0005, tone: 1.1 });
    f.mark('lamp', [0, 1.5, 0.3], { colour: 'tube', power: 3.4, reach: 5, halo: 0 });
  },
  // three cabinets of humming sets
  servers: (f) => { for (const x of [-0.9, 0, 0.9]) rack(f, [x, 0, 0], [0, 0, 0], 2.15, { door: false, dead: false }); },
  // a trolley bed left where it was let go
  gurney(f) {
    for (const x of [-0.3, 0.3]) for (const z of [-0.8, 0.8]) { f.tube('brushed', [[x, 0.14, z], [x, 0.76, z * 0.9]], 0.018, 8, { tone: 0.7 }); f.tube('rubber', [[x - 0.02, 0.07, z], [x + 0.02, 0.07, z]], 0.07, 14); }
    f.block('brushed', [0, 0.78, 0], [0.68, 0.05, 1.86], FLAT, { bevel: 0.012, tone: 0.7 });
    f.block('cloth', [0, 0.86, 0.02], [0.62, 0.11, 1.78], FLAT, { bevel: 0.05, tone: [0.74, 0.82, 0.8] });
    f.stone('linen', [0, 0.95, -0.72], [0.44, 0.13, 0.28], FLAT, { round: 0.8, n: 5, tone: 1.1 });
    f.sheet('blanket', (u, v) => [mix(-0.36, 0.38, u), 0.925 + 0.02 * f.lump(u * 6, v * 7) - (Math.abs(u - 0.5) > 0.44 ? 0.22 : 0), mix(-0.1, 0.92, v)], 14, 12, { w: 0.8, d: 1, flip: false, tone: [0.4, 0.5, 0.52] });
    for (const x of [-0.36, 0.36]) f.tube('brushed', [[x, 0.8, -0.5], [x, 1.02, -0.45], [x, 1.02, 0.45], [x, 0.8, 0.5]], 0.013, 8, { tone: 0.9 });
  },
  // a row of lockers, one door hanging
  lockers(f) {
    for (let i = 0; i < 4; i++) {
      const x = -0.66 + i * 0.44;
      f.block('hull', [x, 0.98, 0], [0.43, 1.9, 0.5], FLAT, { bevel: 0.012, tone: i === 2 ? 0.3 : GREEN });
      const front = () => { f.block('hull', [0.2, 0.98, 0], [0.4, 1.84, 0.024], FLAT, { bevel: 0.006, tone: [0.58, 0.74, 0.68] }); for (let j = 0; j < 4; j++) f.block('void', [0.2, 1.6 + j * 0.045, 0.0125], [0.2, 0.012, 0.004], FLAT, { bevel: 0.001 }); f.block('brushed', [0.35, 1.0, 0.02], [0.03, 0.12, 0.03], FLAT, { bevel: 0.006, tone: 0.8 }); };
      f.within([x - 0.2, 0, 0.262], [0, i === 2 ? -1.2 : 0, 0], front);
    }
    f.block('hull', [0, 0.02, 0], [1.78, 0.06, 0.48], FLAT, { bevel: 0.01, tone: 0.5 });
  },
  // white suits with hoods on their hooks
  suits(f) {
    f.block('brushed', [0, 1.92, -0.12], [1.9, 0.09, 0.03], FLAT, { bevel: 0.008, tone: 0.7 });
    for (let i = 0; i < 4; i++) f.within([-0.72 + i * 0.48, 0, 0], [0, f.jit(0.16), 0], () => {
      f.tube('brushed', [[0, 1.9, -0.1], [0, 1.88, 0.0], [0, 1.95, 0.02]], 0.01, 6);
      const tone = i === 2 ? [0.9, 0.72, 0.16] : [1.0, 1.0, 0.96];
      f.tube('linen', [[0, 0.42, 0], [0, 0.7, 0.01], [0, 1.1, 0], [0, 1.42, 0], [0, 1.58, 0]], (t) => 0.17 + 0.035 * Math.sin(t * 5) - 0.06 * Math.max(0, t - 0.75) * 4, 14, { tone, rough: 0.02 });
      f.stone('linen', [0, 1.72, 0.02], [0.28, 0.32, 0.26], FLAT, { round: 1, rough: 0.03, n: 5, tone });
      f.block('void', [0, 1.72, 0.135], [0.17, 0.12, 0.05], [0.1, 0, 0], { bevel: 0.02 });
      for (const k of [-1, 1]) { f.tube('linen', [[k * 0.15, 1.5, 0], [k * 0.23, 1.25, 0.02], [k * 0.23, 0.92, 0.05]], [0.075, 0.065, 0.055], 10, { tone, rough: 0.03 }); f.tube('rubber', [[k * 0.09, 0.44, 0], [k * 0.09, 0.2, 0.0], [k * 0.09, 0.05, 0.02]], [0.08, 0.07, 0.07], 10, { tone: 1.2 }); }
    });
  },
};

// one length of wall from a to b on side k: skirting, green below, a rail, white above, and a band of steel under the ceiling; open: a window or a door takes its middle
function wall(f, t, a, b, k, { open = null, torn = false, wet = false } = {}) {
  const [A, B] = [size(t, a), size(t, b)];
  const yaw = at(t, (a + b) / 2).yaw;
  const n = [-k * Math.cos(yaw), 0, k * Math.sin(yaw)];
  const h = (A.h + B.h) / 2;
  // the backing laps past its ends, further where the wall runs aslant
  const lap = -0.03 - 0.09 * Math.min(1, Math.abs(A.hw - B.hw));
  const run = (kind, y0, y1, thick, out, tone, gap = 0.006) => {
    const [p, q] = [spot(t, a, k * (A.hw - out), (y0 + y1) / 2), spot(t, b, k * (B.hw - out), (y0 + y1) / 2)];
    const l = Math.hypot(q[0] - p[0], q[2] - p[2]);
    f.plank(kind, p.map((v, c) => mix(v, q[c], gap / l)), q.map((v, c) => mix(v, p[c], gap / l)), y1 - y0, thick, { n, bevel: 0.006, tone });
  };
  // what is behind it all
  if (open === 'cell') (run('armour', -0.1, 1.04, 0.05, -0.08, 0.5, lap), run('armour', 2.22, h + 0.3, 0.05, -0.08, 0.5, lap));
  else run('armour', -0.1, h + 0.3, 0.05, -0.08, 0.5, lap);
  run('rubber', 0, 0.12, 0.06, 0, 0.8, 0);
  const [low, high] = wet ? [[0.62, 0.66, 0.68], [0.72, 0.76, 0.78]] : [GREEN, WHITE];
  const kind = wet ? 'brushed' : 'hull';
  run(kind, 0.13, 1.0, 0.05, -0.01, low.map((c) => c * (0.94 + 0.1 * f.r())));
  if (!torn) run(kind, open === 'cell' ? 2.24 : 1.1, h - 0.36, 0.05, -0.01, high.map((c) => c * (0.95 + 0.08 * f.r())));
  if (open !== 'cell') run('brushed', 1.01, 1.09, 0.07, 0.005, 0.72, 0);
  if (open !== 'cell' && !torn) run('paint', 1.26, 1.31, 0.012, 0.02, RED, 0);
  run('brushed', h - 0.35, h + 0.12, 0.06, 0.0, 0.5, 0);
}

// a frame of steel round the way, a line of light up each side of it
function portal(f, t, s, lit) {
  const { hw, h } = size(t, s);
  here(f, t, s, () => {
    for (const k of [-1, 1]) {
      f.block('brushed', [k * (hw - 0.03), h / 2, 0], [0.18, h + 0.1, 0.2], FLAT, { bevel: 0.02, tone: 0.62 });
      f.block('rubber', [k * (hw - 0.12), 0.09, 0], [0.03, 0.18, 0.21], FLAT, { bevel: 0.006 });
      f.block(lit ? 'glow:tube' : 'glow:dead', [k * (hw - 0.124), 1.3, 0], [0.012, 1.7, 0.03], FLAT, { bevel: 0.002 });
    }
    f.block('brushed', [0, h - 0.04, 0], [2 * hw, 0.16, 0.2], FLAT, { bevel: 0.02, tone: 0.62 });
  });
}

// the whole of it, from the doors at a to the lift
export function cleanway(f, t) {
  const { r, jit } = f;
  const a = DOORS[0].s;
  const b = t.long + 1.75;
  const n = Math.round((b - a) / 1.3);
  const step = (b - a) / n;
  const seg = (s) => Math.min(n - 1, Math.max(0, Math.floor((s - a) / step)));
  const taken = new Map();
  for (const [s, k] of CELLS) for (const i of [0, 1]) taken.set(`${seg(s) + i}|${k}`, 'cell');
  const dark = (s) => s > 63 && s < 82;
  const foot = t.long - 1.5;
  // the floor and the ceiling, left open where the lift comes through
  const flat = (u0, u1, s0, s1, up) => f.sheet('leafplastic', (u, v) => { const s = mix(s0, s1, v); const { hw, h } = size(t, s); return spot(t, s, mix(u0 ?? -hw - 0.24, u1 ?? hw + 0.24, u), up ? h : 0.012); }, 4, Math.max(2, Math.round((s1 - s0) / 0.65)), { w: 4, d: s1 - s0, tone: up ? [0.9, 0.93, 0.92] : [0.5, 0.57, 0.56], spread: 0.01, flip: up, shade: (u, v) => (up ? 1 : 0.86 + 0.24 * f.lump(u * 3, v * (s1 - s0) * 0.4)) });
  for (const up of [false, true]) { flat(null, null, a, foot, up); flat(1.36, null, foot, b, up); flat(null, -1.36, foot, b, up); }
  for (let i = 0; i < n; i++) {
    const [s0, s1] = [a + i * step, a + (i + 1) * step];
    const s = (s0 + s1) / 2;
    const wet = s < DOORS[1].s;
    for (const k of [-1, 1]) {
      const open = taken.get(`${i}|${k}`);
      const torn = !open && !wet && s < t.long - 12 && r() < 0.035;
      wall(f, t, s0, s1, k, { open, torn, wet });
      if (torn) here(f, t, s, () => { const { hw } = size(t, s); for (let j = 0; j < 4; j++) f.tube(j % 2 ? 'rubber' : 'copper', [[k * (hw + 0.03), 2.5, -0.4 + j * 0.2], [k * (hw - 0.04), 1.9 + jit(0.2), -0.35 + j * 0.2], [k * (hw - 0.12), 1.4 - 0.2 * r(), -0.4 + j * 0.24]], 0.012, 5); f.within([k * (hw - 0.3), 0.72, 0], [0, 0, k * 0.24], () => f.block('hull', FLAT, [0.05, 1.42, 1.2], FLAT, { bevel: 0.008, tone: WHITE })); });
    }
    if (s < foot) here(f, t, s0, () => { const { hw } = size(t, s0); f.block('rubber', [0, 0.0125, 0], [2 * hw, 0.004, 0.012], FLAT, { bevel: 0.001, tone: 0.8 }); });
    // light in the ceiling: most of it still burns, but for one stretch
    if (i % 2 === 1 && s < foot - 0.4) here(f, t, s, () => {
      const { h, hw } = size(t, s);
      const dead = dark(s) || r() < 0.16;
      const live = i % 6 === 1 && !dead;
      for (const x of hw > 3 ? [-1.9, 1.9] : [-0.35]) {
        f.block('brushed', [x, h - 0.03, 0], [0.4, 0.08, 1.16], FLAT, { bevel: 0.012, tone: 0.7 });
        for (const e of [-1, 1]) f.block(dead ? 'glow:dead' : 'glow:tube', [x + e * 0.09, h - 0.076, 0], [0.06, 0.016, 1.04], FLAT, { bevel: 0.004 });
      }
      if (live) f.mark('lamp', [0, h - 0.5, 0], { colour: 'tube', power: 17, reach: 13, halo: 0.5 });
      if (dark(s) && i % 6 === 3) { f.block('iron', [-0.35, h - 0.1, 0], [0.18, 0.08, 0.3], FLAT, { bevel: 0.02 }); f.block('glow:red', [-0.35, h - 0.15, 0], [0.12, 0.05, 0.22], FLAT, { bevel: 0.012 }); f.mark('lamp', [-0.35, h - 0.5, 0], { colour: 'red', power: 11, reach: 13, halo: 0.6 }); }
      // a board of the ceiling gone, its wires hanging
      if (!wet && r() < 0.14) { f.block('void', [-1.2, h - 0.004, 0.2], [0.7, 0.012, 0.7], FLAT, { bevel: 0.002 }); for (let j = 0; j < 5; j++) f.tube('rubber', [[-1.4 + j * 0.1, h, 0.2], [-1.4 + j * 0.1 + jit(0.08), h - 0.3 - 0.3 * r(), 0.2 + jit(0.1)], [-1.36 + j * 0.1 + jit(0.12), h - 0.5 - 0.5 * r(), 0.24 + jit(0.2)]], 0.009, 5); }
    });
    if (i % 4 === 0 && i && s0 < t.long - 2 && !DOORS.some((q) => Math.abs(q.s - s0) < 0.7) && ![-1, 1].some((k) => taken.get(`${i}|${k}`) && taken.get(`${i - 1}|${k}`))) portal(f, t, s0, !dark(s0));
    if (!wet && r() < 0.3) here(f, t, s, () => { for (let j = 0; j < 3; j++) f.block('linen', [jit(1.2), 0.016 + 0.002 * j, jit(0.5)], [0.21, 0.002, 0.3], [0, r() * TAU, 0], { bevel: 0.0005, tone: 1 }); });
  }
  // pipes under the ceiling and two lines on the floor to follow
  const [from, end] = [DOORS[1].s + 0.1, t.long - 12];
  for (const [o, y, q, kind, tone] of [[0.12, 0.22, 0.045, 'brushed', 0.75], [0.12, 0.33, 0.03, 'paint', RED], [0.24, 0.16, 0.03, 'paint', [0.1, 0.3, 0.5]]]) f.tube(kind, line(t, from, end, (hw) => o - hw, (hw, h) => h - y, 1.3), q, 8, { tone });
  for (const [x, tone] of [[-0.62, RED], [-0.5, [0.7, 0.62, 0.2]]]) f.sweep('paint', line(t, from, t.long - 3, x, 0.016, 1.3), 0.07, 0.004, [0, 1, 0], { tone });
  const inWall = (s, k, fn) => here(f, t, s, () => f.within([k * size(t, s).hw, 0, 0], [0, -k * H, 0], fn));
  for (const [s, k, what] of CELLS) inWall(a + (seg(s) + 1) * step, k, () => cell(f, 2 * step + 0.1, what));
  for (const [s, k, name] of ROOMS) inWall(s, k, () => shutDoor(f, name));
  DOORS.forEach((q, i) => across(f, t, q, i));
  sprays(f, t);
  landing(f, t);
}

// the chamber: three hoops of pipe with their nozzles, a grating to stand on, a light that turns and what the wall says
function sprays(f, t) {
  const [a, b] = CHAMBER;
  for (const u of [0.2, 0.5, 0.8]) here(f, t, mix(a, b, u), () => {
    const { hw, h } = size(t, mix(a, b, u));
    const [X, Y] = [hw - 0.16, h - 0.16];
    f.tube('brushed', [[-X, 0.1, 0], [-X, Y - 0.3, 0], [-X + 0.1, Y - 0.08, 0], [-X + 0.32, Y, 0], [X - 0.32, Y, 0], [X - 0.1, Y - 0.08, 0], [X, Y - 0.3, 0], [X, 0.1, 0]], 0.036, 10, { tone: 0.8 });
    for (const k of [-1, 1]) for (const y of [0.5, 1.1, 1.7, 2.3]) f.tube('copper', [[k * X, y, 0], [k * (X - 0.09), y - 0.02, 0], [k * (X - 0.13), y - 0.03, 0]], [0.028, 0.02, 0.04], 10, { tone: 0.9 });
    for (const x of [-0.9, 0, 0.9]) f.tube('copper', [[x, Y, 0], [x, Y - 0.09, 0], [x, Y - 0.13, 0]], [0.028, 0.02, 0.05], 10, { tone: 0.9 });
  });
  here(f, t, (a + b) / 2, () => {
    const l = b - a - 0.3;
    f.block('void', [0, 0.014, 0], [2.2, 0.006, l], FLAT, { bevel: 0.001 });
    for (let i = 0; i < 24; i++) f.block('brushed', [-1.08 + i * 0.094, 0.024, 0], [0.022, 0.016, l], FLAT, { bevel: 0.004, tone: 0.6 });
    for (let i = 0; i <= 6; i++) f.block('brushed', [0, 0.026, -l / 2 + (i * l) / 6], [2.24, 0.018, 0.04], FLAT, { bevel: 0.004, tone: 0.7 });
    const { hw, h } = size(t, (a + b) / 2);
    for (const k of [-1, 1]) f.within([k * (hw - 0.03), 1.75, 0], [0, -k * H, 0], () => sign(f, FLAT, k > 0 ? '除染中' : '防護服着用', 0.24, { back: k > 0 ? [0.95, 0.85, 0.3] : WHITE, tone: k > 0 ? 0.08 : RED, pad: 0.08 }));
    f.block('glow:screen', [0, h - 0.05, 0.75], [1.5, 0.03, 0.08], FLAT, { bevel: 0.006 });
    f.block('glow:screen', [0, h - 0.05, -0.75], [1.5, 0.03, 0.08], FLAT, { bevel: 0.006 });
    f.mark('lamp', [0, h - 0.6, 0], { colour: 'deep', power: 15, reach: 9, halo: 0.8 });
  });
}

// where the lift comes down: its white housing in the end wall
function landing(f, t) {
  const { hw, h } = size(t, t.long);
  here(f, t, t.long, () => {
    f.within(FLAT, [0, Math.PI, 0], () => {
      liftFront(f, { x: 0, z: 0, w: 2.6, floor: 0 }, { top: h + 0.04 });
      f.within([0, 100, 0], FLAT, () => plating(f, 1.32, 0, 96.8));
    });
    for (const k of [-1, 1]) {
      const w = hw + 0.1 - 1.42;
      f.within([k * (1.42 + w / 2), 0, 1.72], [0, Math.PI, 0], () => {
        f.block('armour', [0, h / 2, -0.06], [w, h + 0.3, 0.06], FLAT, { bevel: 0.004, tone: 0.5 });
        f.block('hull', [0, 0.56, 0], [w, 0.88, 0.05], FLAT, { bevel: 0.008, tone: GREEN });
        f.block('hull', [0, (1.1 + h) / 2, 0], [w, h - 1.12, 0.05], FLAT, { bevel: 0.008, tone: WHITE });
        f.block('brushed', [0, 1.05, 0.02], [w, 0.08, 0.06], FLAT, { bevel: 0.008, tone: 0.72 });
      });
      f.block('hull', [k * (1.42 + w / 2), h + 0.03, 1.2], [w, 0.06, 1.1], FLAT, { bevel: 0.006, tone: 0.9 });
    }
  });
  here(f, t, t.long - 4.4, () => {
    for (const x of [-1.7, 1.7]) tubes(f, [x, h - 0.05, 0], [H, H, 0], 1.5, { power: 7, reach: 11, guard: false });
    f.within([0, h - 0.42, 2.3], [0, Math.PI, 0], () => sign(f, FLAT, '昇降機', 0.24, { tone: 0.1, back: [1.1, 1.1, 1.05], pad: 0.08 }));
    for (const x of [-0.6, 0.6]) f.tube('brushed', [[x, h, 2.3], [x, h - 0.3, 2.3]], 0.012, 6);
  });
  wire(f, spot(t, t.long - 9, 1.6, h - 0.1), spot(t, t.long - 6, 2.4, h - 0.06), 0.5, 0.014, 'rubber');
}
