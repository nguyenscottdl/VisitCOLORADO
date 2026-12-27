// What stands on a research table: microscopes, glass, meters, tape; each builder stands its thing on y = 0 of the frame it is given, facing +z

const T = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const ringOf = (f, kind, y, rad, thick, o = {}) => f.tube(kind, Array.from({ length: 17 }, (_, i) => [rad * Math.cos((i / 16) * TAU), y, rad * Math.sin((i / 16) * TAU)]), thick, 5, { cap: false, ...o });

// a microscope with two eyepieces
export function microscope(f, s = 1) {
  const q = (v) => v.map((n) => n * s);
  f.block('iron', q([0, 0.02, 0]), q([0.18, 0.04, 0.22]), FLAT, { bevel: 0.01, tone: 1.4 });
  f.tube('iron', [q([0, 0.03, -0.08]), q([0, 0.16, -0.11]), q([0, 0.28, -0.09]), q([0, 0.33, -0.02])], q([0.03, 0.03, 0.028, 0.03]), 8, { tone: 1.6 });
  f.block('steel', q([0, 0.12, 0.02]), q([0.13, 0.014, 0.13]), FLAT, { bevel: 0.003 });
  f.tube('steel', [q([0, 0.15, 0.03]), q([0, 0.2, 0.03]), q([0, 0.31, 0.02])], q([0.012, 0.028, 0.034]), 9);
  for (const x of [-0.034, 0.034]) f.tube('iron', [q([x * 0.6, 0.32, 0]), q([x, 0.4, -0.07]), q([x, 0.43, -0.1])], q([0.018, 0.018, 0.023]), 8, { tone: 1.2 });
  for (const x of [-0.05, 0.05]) f.tube('steel', [q([x * 0.7, 0.16, -0.1]), q([x, 0.16, -0.1])], 0.022 * s, 10, { tone: 1.2 });
}
// a jar with a lid, a splinter of black stone in it
export function jar(f, { full = true, h = 0.2 } = {}) {
  f.tube('ice', [[0, 0, 0], [0, 0.014, 0], [0, h - 0.02, 0], [0, h, 0]], [0.05, 0.06, 0.06, 0.045], 10, { tone: 0.9 });
  f.tube('iron', [[0, h - 0.004, 0], [0, h + 0.03, 0]], 0.05, 10, { tone: 1.6 });
  if (full) f.block('obsidian', [0, h * 0.4, 0], [0.045, h * 0.45, 0.045], [f.jit(1), f.jit(1), f.jit(1)], { bevel: 0.01 });
}
// a centrifuge with its lid up
export function centrifuge(f) {
  f.block('hull', [0, 0.11, 0], [0.4, 0.22, 0.4], FLAT, { bevel: 0.05, tone: [0.62, 0.64, 0.6] });
  f.tube('void', [[0, 0.215, 0], [0, 0.226, 0]], 0.15, 16);
  f.within([0, 0.22, -0.19], [-1.1, 0, 0], () => f.tube('hull', [[0, 0.02, 0.18], [0, 0.06, 0.18]], 0.17, 16, { tone: [0.5, 0.52, 0.5] }));
}
// a flask with something in the bottom of it
export function flask(f, s = 1, tone = [0.4, 0.62, 0.5]) {
  f.tube('ice', [[0, 0, 0], [0, 0.015 * s, 0], [0, 0.1 * s, 0], [0, 0.15 * s, 0], [0, 0.2 * s, 0], [0, 0.21 * s, 0]], [0.06, 0.075, 0.045, 0.022, 0.022, 0.028].map((v) => v * s), 12, { tone: 0.95 });
  f.tube('china', [[0, 0.004, 0], [0, 0.05 * s, 0]], [0.077 * s, 0.064 * s], 12, { tone });
}
// a rack of six tubes
export function tubesRack(f) {
  for (const y of [0.03, 0.12]) f.plank('wood', [-0.18, y, 0], [0.18, y, 0], 0.09, 0.012, { tone: 1.1 });
  for (const x of [-0.18, 0.18]) f.plank('wood', [x, 0, 0], [x, 0.14, 0], 0.09, 0.014, { n: [1, 0, 0], tone: 1 });
  for (let i = 0; i < 6; i++) f.tube('ice', [[-0.13 + i * 0.052, 0.035, 0], [-0.13 + i * 0.052, 0.05, 0], [-0.13 + i * 0.052, 0.2, 0]], [0.006, 0.014, 0.014], 7, { tone: i % 3 ? 0.95 : [0.85, 0.3, 0.2] });
}
// flasks on an iron stand, a coil of glass between them, over a burner gone cold
export function still(f) {
  for (const x of [-0.3, 0.32]) {
    f.block('iron', [x, 0.012, -0.05], [0.2, 0.024, 0.26], FLAT, { bevel: 0.006, tone: 1.5 });
    f.tube('steel', [[x, 0.02, -0.14], [x, 0.74, -0.14]], 0.009, 7, { tone: 1.3 });
  }
  f.plank('steel', [-0.3, 0.27, -0.14], [-0.3, 0.27, -0.01], 0.02, 0.014);
  f.within([-0.3, 0.27, 0.05], FLAT, () => ringOf(f, 'steel', 0, 0.062, 0.007));
  f.within([-0.3, 0.262, 0.05], FLAT, () => flask(f, 1.1, [0.62, 0.34, 0.16]));
  f.tube('brass', [[-0.3, 0, 0.05], [-0.3, 0.02, 0.05], [-0.3, 0.021, 0.05], [-0.3, 0.17, 0.05]], [0.05, 0.05, 0.014, 0.014], 10);
  f.tube('ice', Array.from({ length: 33 }, (_, i) => {
    const t = i / 32;
    const out = Math.min(1, 6 * t, 6 * (1 - t));
    return [mix(-0.3, 0.32, t), 0.49 + 0.1 * Math.sin(Math.PI * t) - 0.17 * t + 0.045 * out * Math.cos(t * 34), 0.05 + 0.045 * out * Math.sin(t * 34)];
  }), 0.009, 5, { cap: false });
  f.plank('steel', [0.32, 0.34, -0.14], [0.32, 0.34, 0.03], 0.018, 0.014);
  f.tube('ice', [[0.32, 0.33, 0.05], [0.32, 0.2, 0.05], [0.32, 0.1, 0.05]], [0.012, 0.012, 0.008], 7);
  f.within([0.32, 0.024, 0.05], [0, 1, 0], () => flask(f, 0.62, [0.2, 0.5, 0.4]));
}
// a meter: a round green trace, knobs, a handle; dead is off
export function meter(f, dead = false) {
  f.block('hull', [0, 0.16, 0], [0.3, 0.3, 0.4], FLAT, { bevel: 0.018, tone: [0.5, 0.56, 0.56] });
  f.block('iron', [0, 0.16, 0.202], [0.27, 0.27, 0.012], FLAT, { bevel: 0.006, tone: 1.8 });
  f.tube('steel', [[-0.03, 0.22, 0.2], [-0.03, 0.22, 0.222]], 0.076, 18);
  f.within([-0.03, 0.22, 0.2235], FLAT, () => f.pane(dead ? 'dull' : 'screen', Array.from({ length: 16 }, (_, i) => [0.066 * Math.cos((i / 16) * TAU), 0.066 * Math.sin((i / 16) * TAU)])));
  for (let i = 0; i < 6; i++) f.tube('void', [[-0.1 + (i % 3) * 0.08, i < 3 ? 0.1 : 0.055, 0.206], [-0.1 + (i % 3) * 0.08, i < 3 ? 0.1 : 0.055, 0.228]], 0.015, 9);
  f.tube('brass', [[0.105, 0.09, 0.206], [0.105, 0.09, 0.232]], 0.026, 12);
  for (const x of [-0.1, 0.1]) f.block('rubber', [x, 0.005, 0.1], [0.03, 0.012, 0.03], FLAT, { bevel: 0.003 });
  f.tube('iron', [[-0.1, 0.3, 0], [-0.1, 0.345, 0], [0.1, 0.345, 0], [0.1, 0.3, 0]], 0.009, 6, { tone: 1.4 });
}
// a tape recorder, lying back a little, two reels on its face
export function recorder(f) {
  f.within([0, 0.24, 0], [-0.24, 0, 0], () => {
    f.block('hull', [0, 0, 0], [0.5, 0.46, 0.2], FLAT, { bevel: 0.02, tone: [0.4, 0.38, 0.34] });
    f.block('iron', [0, 0.02, 0.102], [0.46, 0.38, 0.012], FLAT, { bevel: 0.005, tone: 1.7 });
    for (const [x, full] of [[-0.115, 0.85], [0.115, 0.5]]) {
      f.tube('rust', [[x, 0.08, 0.108], [x, 0.08, 0.122]], 0.1 * full, 18, { tone: 0.8 });
      f.tube('steel', [[x, 0.08, 0.108], [x, 0.08, 0.13]], 0.03, 12, { tone: 1.4 });
      for (let i = 0; i < 3; i++) f.within([x, 0.08, 0.125], [0, 0, i * 2.094 + x * 9], () => f.plank('steel', [0, 0, 0], [0.104, 0, 0], 0.03, 0.004, { n: [0, 0, 1], tone: 1.2 }));
    }
    f.block('steel', [0, -0.07, 0.115], [0.1, 0.05, 0.03], FLAT, { bevel: 0.006, tone: 1.2 });
    for (let i = 0; i < 5; i++) f.block('hull', [-0.12 + i * 0.06, -0.14, 0.116], [0.045, 0.03, 0.02], FLAT, { bevel: 0.004, tone: i === 4 ? [0.8, 0.12, 0.08] : 0.9 });
  });
  f.block('hull', [0, 0.02, -0.02], [0.46, 0.04, 0.28], FLAT, { bevel: 0.008, tone: [0.3, 0.29, 0.26] });
}
// a lamp on a jointed arm reaching (x, z) over the table, its bulb lit
export function armLamp(f, [x, z], h = 0.62, lit = true) {
  f.tube('iron', [[0, 0, 0], [0, 0.03, 0]], [0.09, 0.08], 14, { tone: 1.5 });
  const [mid, end] = [[-x * 0.35, h * 0.72, -z * 0.35], [x, h, z]];
  for (const s of [-0.012, 0.012]) (f.tube('steel', [[s, 0.03, 0], [mid[0] + s, mid[1], mid[2]]], 0.007, 5), f.tube('steel', [[mid[0] + s, mid[1], mid[2]], [end[0] + s, end[1] + 0.05, end[2]]], 0.007, 5));
  f.tube('iron', [[mid[0] - 0.026, mid[1], mid[2]], [mid[0] + 0.026, mid[1], mid[2]]], 0.02, 8, { tone: 1.4 });
  f.tube('hull', [[end[0], h + 0.07, end[2]], [end[0], h + 0.04, end[2]], [end[0], h - 0.06, end[2]]], [0.03, 0.05, 0.11], 14, { tone: [0.34, 0.42, 0.36] });
  f.within([end[0], h - 0.0615, end[2]], [T, 0, 0], () => f.pane(lit ? 'tube' : 'dull', Array.from({ length: 12 }, (_, i) => [0.085 * Math.cos((i / 12) * TAU), 0.085 * Math.sin((i / 12) * TAU)])));
}
// a long splinter of the black stone in two iron cradles, needles set in it, their wires gathered in a box of dials
export function specimen(f, l = 1.5) {
  const { r, jit } = f;
  for (const x of [-l * 0.3, l * 0.3]) {
    f.block('iron', [x, 0.03, 0], [0.12, 0.06, 0.44], FLAT, { bevel: 0.012, tone: 1.6 });
    for (const s of [-1, 1]) f.plank('iron', [x, 0.05, s * 0.19], [x, 0.24, s * 0.13], 0.08, 0.035, { n: [1, 0, 0], tone: 1.4 });
    f.tube('steel', Array.from({ length: 9 }, (_, i) => [x, 0.24 + 0.15 * Math.sin((i / 8) * Math.PI), 0.15 * Math.cos((i / 8) * Math.PI)]), 0.012, 5, { tone: 1.2 });
  }
  const at = (t) => [mix(-l / 2, l / 2, t), 0.21 + 0.03 * Math.sin(t * 7), 0.02 * Math.sin(t * 11)];
  const thick = (t) => 0.115 * Math.min(1, 3.4 * t + 0.25, 2.2 * (1 - t) + 0.08) * (1 + 0.14 * Math.sin(t * 19));
  const run = Array.from({ length: 19 }, (_, i) => i / 18);
  f.tube('obsidian', run.map(at), run.map(thick), 7, { tone: 1.2 });
  // the light still in it
  f.tube('glow:vein', run.slice(3, 15).map((t) => { const p = at(t); return [p[0], p[1] + 0.62 * thick(t), p[2] + 0.79 * thick(t)]; }), 0.007, 4, { cap: false });
  const box = [l * 0.12, 0, 0.44];
  f.block('hull', [box[0], 0.09, box[2]], [0.44, 0.18, 0.2], FLAT, { bevel: 0.015, tone: [0.34, 0.38, 0.3] });
  for (let i = 0; i < 3; i++) {
    f.tube('steel', [[box[0] - 0.14 + i * 0.14, 0.11, box[2] + 0.1], [box[0] - 0.14 + i * 0.14, 0.11, box[2] + 0.112]], 0.05, 14);
    f.within([box[0] - 0.14 + i * 0.14, 0.11, box[2] + 0.1135], FLAT, () => f.pane('dial', Array.from({ length: 12 }, (_, k) => [0.042 * Math.cos((k / 12) * TAU), 0.042 * Math.sin((k / 12) * TAU)])));
  }
  for (let i = 0; i < 6; i++) {
    const t = 0.16 + 0.13 * i;
    const p = at(t);
    const y = p[1] + thick(t);
    f.tube('copper', [[p[0], y - 0.03, p[2]], [p[0] + 0.02, y + 0.09, p[2] + 0.02]], [0.004, 0.008], 6, { tone: 1.3 });
    f.tube('rubber', [[p[0] + 0.02, y + 0.085, p[2] + 0.02], [p[0] + 0.04 + jit(0.03), y + 0.17 + 0.05 * r(), 0.14], [mix(p[0], box[0], 0.7), 0.26 + jit(0.02), 0.3], [box[0] - 0.15 + 0.06 * i, 0.17, box[2] - 0.06]], 0.005, 4, { cap: false, tone: i % 2 ? 2.4 : [6, 1, 0.8] });
  }
}
// a drive with its lid off, its boards standing in it and one out beside it
export function opened(f) {
  const { jit } = f;
  f.block('iron', [0, 0.02, 0], [0.62, 0.04, 0.46], FLAT, { bevel: 0.006, tone: 1.8 });
  for (const s of [-1, 1]) (f.block('iron', [s * 0.3, 0.1, 0], [0.02, 0.16, 0.46], FLAT, { bevel: 0.004, tone: 1.7 }), f.block('iron', [0, 0.1, s * 0.22], [0.6, 0.16, 0.02], FLAT, { bevel: 0.004, tone: 1.7 }));
  for (let i = 0; i < 7; i++) if (i !== 4) {
    f.block('hull', [-0.24 + i * 0.075, 0.11, -0.03], [0.008, 0.15, 0.32], [0, 0, jit(0.05)], { bevel: 0.002, tone: [0.08, 0.3, 0.16] });
    for (let k = 0; k < 3; k++) f.block('void', [-0.232 + i * 0.075, 0.12, -0.13 + k * 0.1], [0.014, 0.05, 0.05], FLAT, { bevel: 0.003 });
  }
  f.within([0.46, 0.006, 0.14], [0, 0.4, 0], () => {
    f.block('hull', [0, 0, 0], [0.16, 0.01, 0.32], FLAT, { bevel: 0.002, tone: [0.08, 0.3, 0.16] });
    for (let k = 0; k < 4; k++) f.block('void', [jit(0.03), 0.012, -0.12 + k * 0.08], [0.05, 0.016, 0.05], FLAT, { bevel: 0.003 });
  });
  // an iron in its rest
  f.tube('steel', [[-0.5, 0.05, 0.1], [-0.44, 0.1, -0.02], [-0.4, 0.13, -0.1]], [0.004, 0.008, 0.012], 7);
  f.tube('red', [[-0.4, 0.13, -0.1], [-0.36, 0.17, -0.2]], [0.014, 0.018], 8);
  f.tube('steel', Array.from({ length: 22 }, (_, i) => [-0.44 + 0.03 * Math.cos(i * 0.9), 0.02 + i * 0.0045, -0.02 + 0.03 * Math.sin(i * 0.9)]), 0.004, 4, { cap: false });
}
