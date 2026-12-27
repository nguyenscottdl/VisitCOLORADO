// What works a lift: a lever on its quadrant in the old cages

import { ring } from './halls.js';

// where each kind of cage has its lever's pivot, and how far that swings each way
export const LEVER = { mine: [0.84, 0.52, 0.12], manor: [1.26, 0.52, 0.3], swing: 0.6, long: 0.62 };

// the quadrant and its post, about the pivot, bolted to the cage's right side
export function quadrant(f, [x, y, z]) {
  f.within([x, y, z], [0, 0, 0], () => {
    f.block('iron', [0.05, -0.26, 0], [0.1, 0.54, 0.2], [0, 0, 0], { bevel: 0.02, tone: 1.7 });
    f.block('iron', [0.05, -0.5, 0], [0.18, 0.05, 0.34], [0, 0, 0], { bevel: 0.015, tone: 1.8 });
    f.tube('iron', [[-0.03, 0, 0], [0.12, 0, 0]], 0.07, 12, { tone: 1.9 });
    // two notched cheeks the arm swings between
    for (const s of [0.004, 0.1]) f.sweep('brass', Array.from({ length: 13 }, (_, i) => { const a = -0.86 + (i / 12) * 1.72; return [s, 0.3 * Math.cos(a), 0.3 * Math.sin(a)]; }), 0.05, 0.016, [1, 0, 0], { tone: 0.8 });
    for (let i = 0; i < 7; i++) { const a = -0.72 + i * 0.24; f.block('iron', [0.052, 0.334 * Math.cos(a), 0.334 * Math.sin(a)], [0.11, 0.02, 0.018], [a, 0, 0], { bevel: 0.004, tone: 1.8 }); }
    for (const s of [-1, 1]) f.tube('iron', [[0.05, 0, 0], [0.05, 0.29 * Math.cos(0.86), s * 0.29 * Math.sin(0.86)]], 0.014, 6, { tone: 1.6 });
  });
}
// its arm, up from the pivot: a flat bar, a latch rod and a red grip worn at the top
export function lever(f) {
  const L = LEVER.long;
  f.plank('steel', [0.052, -0.05, 0], [0.052, L, 0], 0.045, 0.02, { n: [1, 0, 0], tone: 1.3, bevel: 0.004 });
  f.tube('iron', [[0.03, 0, 0], [0.08, 0, 0]], 0.045, 10, { tone: 1.9 });
  f.tube('red', [0, 0.03, 0.09, 0.15, 0.17].map((y) => [0.052, L - 0.02 + y, 0]), [0.018, 0.028, 0.026, 0.03, 0.012], 10, { tone: 1.7 });
  f.tube('iron', [[0.052, L * 0.42, 0.028], [0.052, L - 0.03, 0.03], [0.052, L + 0.02, 0.055], [0.052, L + 0.11, 0.06]], 0.008, 5, { tone: 1.9 });
  f.tube('brass', ring(0.02, 8).map(([a, b]) => [0.066, L * 0.42 + a, 0.028 + b]), 0.006, 4, { cap: false });
}
// how the arm leans at throw 0..1, 0 up top and 1 down below
export const lean = (arm) => LEVER.swing * (1 - 2 * arm);
// the lab's lift has a panel of keys instead, and doors of four panes in two tracks: how wide a pane is, and each track's z
export const KEYS = { x: 0.965, z: 0.985, up: 1.26, down: 1.16 };
export const PANEL = { w: 0.42, z: [1.075, 1.115] };
// each pane's [x, z, 1 or -1 by its side, whether it is an inner one] with the doors gate shut, 0..1
export const panes = (gate) => [-1, 1].flatMap((k) => [[k * (1.03 - 0.825 * gate), PANEL.z[0], k, true], [k * (1.03 - 0.413 * gate), PANEL.z[1], k, false]]);
// everything of what moves in a lift hung in its group: the cage with its lever, or the lab's cabin with doors and keys; copy gives a new one of each piece, rest is the lever's place when nobody is about
export function fitLift(group, copy, lab, rest = 0) {
  const add = (id, x = 0, y = 0, z = 0) => {
    const m = copy(id);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };
  if (!lab) {
    const arm = add('lever', ...LEVER.mine);
    return ({ arm: at = rest } = {}) => void (arm.rotation.x = lean(at));
  }
  const doors = panes(0).map(([x, z, k, inner]) => Object.assign(add(inner ? 'cabinpane' : 'cabindoor', x, 0, z), { k }));
  for (const m of doors) if (m.k > 0) m.rotation.y = Math.PI;
  const keys = [add('key-up'), add('key-down')];
  return ({ gate = 0, way = 0 } = {}) => {
    panes(gate).forEach(([x], i) => (doors[i].position.x = x));
    keys.forEach((m, i) => (m.visible = way === (i ? 1 : -1)));
  };
}
