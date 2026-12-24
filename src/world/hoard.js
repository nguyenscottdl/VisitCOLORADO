// Everything the lake house was crammed with: benches, drawers, cases, jars, pans, coats, nets and heaps of paper

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const ring = (rad, n = 16) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);
const CLOTH = [[0.5, 0.55, 0.42], [0.72, 0.34, 0.28], [0.36, 0.42, 0.52], [0.62, 0.52, 0.36], [0.4, 0.34, 0.32]];

// jars, tins, bottles and small boxes along a line on a board, a to b at height y
function jars(f, a, b, y, deep = 0.07, thick = 0.13) {
  const { r, jit } = f;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  f.fine(() => {
    for (let t = 0.07; t < l - 0.05; t += thick * (0.8 + 0.7 * r())) {
      const o = jit(deep);
      const [x, z] = [a[0] + dx * t - dz * o, a[1] + dz * t + dx * o];
      const k = r();
      if (k < 0.34) (f.tube('china', [[x, y, z], [x, y + 0.13, z], [x, y + 0.155, z]], [0.048, 0.048, 0.034], 9, { tone: [0.8 + r(), 1.1, 0.7 + 0.5 * r()] }), f.tube('rust', [[x, y + 0.155, z], [x, y + 0.175, z]], 0.037, 8));
      else if (k < 0.58) f.tube('steel', [[x, y, z], [x, y + 0.08 + 0.07 * r(), z]], 0.042, 9, { tone: [[1.1, 0.75, 0.6], [0.8, 0.95, 1.05], [1.2, 1, 0.6]][Math.floor(r() * 3)] });
      else if (k < 0.8) f.tube('china', [[x, y, z], [x, y + 0.15, z], [x, y + 0.2, z], [x, y + 0.27, z]], [0.036, 0.036, 0.014, 0.013], 8, { tone: [0.7, 1 + 0.4 * r(), 0.7] });
      else f.block('cloth', [x, y + 0.05, z], [0.1, 0.1, 0.08], [0, jit(0.5), 0], { tone: CLOTH[Math.floor(r() * 5)], bevel: 0.004 });
    }
  });
}
// a stack of papers or books, n high
function stack(f, p, n, kind = 'paper') {
  const { r, jit } = f;
  for (let i = 0; i < n; i++) {
    const h = kind === 'paper' ? 0.05 : 0.035 + 0.02 * r();
    f.block(kind === 'paper' ? 'paint' : 'cloth', [p[0] + jit(0.03), p[1] + (i + 0.5) * (kind === 'paper' ? 0.05 : 0.045), p[2] + jit(0.03)], kind === 'paper' ? [0.3, h, 0.38] : [0.17, h, 0.24], [0, jit(0.4), 0], { tone: kind === 'paper' ? 0.62 + 0.25 * r() : CLOTH[Math.floor(r() * 5)].map((v) => v * 1.5), bevel: 0.005 });
  }
}
// a leather case with its straps
function suitcase(f, p, rot, [w, h, d], tone) {
  f.within(p, rot, () => {
    f.block('dark', FLAT, [w, h, d], FLAT, { tone, bevel: 0.03 });
    for (const k of [-0.28, 0.28]) f.block('dark', [k * w, 0, 0], [0.045, h + 0.012, d + 0.012], FLAT, { tone: 0.8, bevel: 0.006 });
    f.tube('dark', [[-0.08, 0, d / 2], [-0.07, 0.01, d / 2 + 0.04], [0.07, 0.01, d / 2 + 0.04], [0.08, 0, d / 2]], 0.011, 6, { tone: 0.7 });
    for (const k of [-1, 1]) for (const q of [-1, 1]) f.block('copper', [k * (w / 2 - 0.02), q * (h / 2 - 0.02), d / 2 - 0.01], [0.05, 0.05, 0.03], FLAT, { bevel: 0.006 });
  });
}
// a bucket or a pan, hung or standing: its foot at p
function pail(f, p, rot, [r0, r1, h], kind = 'steel', tone = 1) {
  f.within(p, rot, () => {
    f.tube(kind, [[0, 0, 0], [0, h, 0]], [r0, r1], 14, { tone, cap: false });
    f.tube(kind, [[0, 0.004, 0], [0, 0.012, 0]], r0, 14, { tone: 0.6 });
    f.tube(kind, ring(r1, 14).map(([a, b]) => [a, h, b]), 0.008, 5, { cap: false, tone: tone * 1.4 });
  });
}
// a coat hung from a hook at p, its back to -z
function coat(f, p, turn, tone, long = 1.05) {
  const [s, q] = [f.r() * 6, f.r() * 6];
  f.within(p, [0, turn, 0], () => {
    f.sheet('cloth', (u, v) => {
      const a = u * TAU;
      const w = 0.09 + 0.17 * Math.min(1, v * 4) + 0.05 * v;
      const fold = 1 + 0.16 * Math.sin(a * 5 + s) * v;
      return [w * Math.cos(a) * fold, -v * long * (1 + 0.03 * Math.sin(a * 3 + q)), 0.09 * Math.sin(a) * fold * (0.5 + v) - 0.02];
    }, 22, 9, { w: 1.2, d: long, tone });
    for (const k of [-1, 1]) f.tube('cloth', [[k * 0.2, -0.16, 0], [k * 0.29, -0.42, 0.03], [k * 0.27, -0.74, 0.06]], [0.07, 0.062, 0.05], 8, { tone });
  });
}
// a sagging armchair
function armchair(f, p, turn) {
  const c = { tone: [0.4, 0.46, 0.36], bevel: 0.07, wear: 0.02 };
  f.within(p, [0, turn, 0], () => {
    for (const a of [-0.33, 0.33]) for (const b of [-0.27, 0.31]) f.tube('wood', [[a, -0.01, b], [a, 0.05, b], [a, 0.13, b]], [0.022, 0.03, 0.036], 8, { tone: 0.6 });
    f.block('cloth', [0, 0.23, 0.02], [0.8, 0.28, 0.72], FLAT, c);
    f.block('cloth', [0, 0.66, -0.3], [0.78, 0.76, 0.2], [-0.2, 0, 0], c);
    for (const k of [-1, 1]) f.block('cloth', [k * 0.36, 0.42, 0.04], [0.17, 0.42, 0.74], FLAT, c);
    f.block('cloth', [0.01, 0.42, 0.07], [0.54, 0.14, 0.56], [0.06, 0.07, 0.03], { ...c, tone: [0.5, 0.56, 0.44] });
    f.sheet('cloth', (u, v) => [-0.42 + u * 0.55 + 0.05 * Math.sin(v * 9), 1.03 - 0.02 * Math.sin(u * 7) - Math.max(0, v - 0.18) * 0.8, -0.44 + 0.18 * Math.min(1, v * 5) + 0.14 * v + 0.02 * Math.sin(u * 14)], 12, 10, { w: 0.55, d: 0.9, tone: [0.66, 0.3, 0.24], flip: true });
  });
}
// a workbench on the wall behind it with a vice, a wireless and its tools hung over it
function workbench(f, p, turn, w = 1.5) {
  const { r, jit } = f;
  f.within(p, [0, turn, 0], () => {
    for (let i = 0; i < 4; i++) f.plank('wood', [-w / 2, 0.84, -0.27 + i * 0.18], [w / 2, 0.84 + jit(0.004), -0.27 + i * 0.18], 0.175, 0.055, { tone: 0.66 * (1 + jit(0.2)) });
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('log', [a * (w / 2 - 0.08), 0, b * 0.27], [a * (w / 2 - 0.08), 0.81, b * 0.27], 0.1, 0.09, { n: [0, 0, 1], tone: 0.7 });
    f.plank('wood', [-w / 2 + 0.05, 0.22, 0], [w / 2 - 0.05, 0.22, 0], 0.6, 0.03, { tone: 0.6 });
    // the vice
    f.block('iron', [w / 2 - 0.22, 0.93, 0.24], [0.12, 0.14, 0.2], FLAT, { tone: 1.7, bevel: 0.02 });
    f.block('iron', [w / 2 - 0.22, 0.97, 0.39], [0.15, 0.1, 0.05], FLAT, { tone: 1.9, bevel: 0.015 });
    f.tube('steel', [[w / 2 - 0.22, 0.91, 0.34], [w / 2 - 0.22, 0.91, 0.52]], 0.018, 8);
    f.tube('steel', [[w / 2 - 0.34, 0.91, 0.51], [w / 2 - 0.1, 0.91, 0.51]], 0.01, 6);
    // the wireless, its back off
    f.within([-0.3, 0.87, -0.12], [0, 0.25, 0], () => {
      f.block('dark', [0, 0.17, 0], [0.5, 0.34, 0.24], FLAT, { tone: 1.7, bevel: 0.03 });
      f.block('ochre', [-0.09, 0.18, 0.12], [0.24, 0.22, 0.012], FLAT, { tone: [0.7, 0.6, 0.42], bevel: 0.004 });
      for (let i = 0; i < 6; i++) f.plank('dark', [-0.2, 0.09 + i * 0.036, 0.13], [0.02, 0.09 + i * 0.036, 0.13], 0.012, 0.008, { n: [0, 0, 1], tone: 1.1 });
      f.tube('brass', [[0.14, 0.23, 0.11], [0.14, 0.23, 0.13]], 0.055, 16);
      for (const k of [0.1, 0.18]) f.tube('dark', [[k, 0.09, 0.11], [k, 0.09, 0.15]], 0.02, 10, { tone: 0.7 });
    });
    jars(f, [-w / 2 + 0.05, 0.02], [w / 2 - 0.4, 0.05], 0.245, 0.2, 0.16);
    jars(f, [0.02, -0.22], [w / 2 - 0.1, -0.24], 0.87, 0.04);
    // tools on their nails
    f.plank('wood', [0, 1.25, -0.34], [0, 1.98, -0.34], w - 0.1, 0.02, { n: [0, 0, 1], tone: 0.5 });
    f.fine(() => {
      for (let i = 0; i < 7; i++) {
        const [x, y, l] = [-w / 2 + 0.18 + i * 0.185, 1.86 + jit(0.05), 0.26 + 0.2 * r()];
        f.plank('log', [x, y - l, -0.3], [x + jit(0.02), y - 0.1, -0.31], 0.028, 0.024, { n: [0, 0, 1], tone: 0.95 });
        if (i % 3 === 0) f.block('iron', [x, y - 0.07, -0.29], [0.13, 0.045, 0.045], FLAT, { tone: 1.9, bevel: 0.01 });
        else if (i % 3 === 1) f.sheet('steel', (u, v) => [x - 0.05 + 0.1 * u, y - l * 0.5 - v * 0.34, -0.285], 3, 6, { w: 0.1, d: 0.3, flip: true, tone: 1.1 });
        else f.tube('iron', [[x, y - 0.1, -0.3], [x, y + 0.06, -0.3]], [0.014, 0.007], 6, { tone: 1.9 });
      }
    });
  });
}
// a chest of drawers, some pulled out, a spotted glass on top
function drawers(f, p, turn, w = 1.05) {
  const { r } = f;
  f.within(p, [0, turn, 0], () => {
    for (const k of [-1, 1]) f.plank('dark', [k * (w / 2 - 0.015), 0, 0], [k * (w / 2 - 0.015), 0.86, 0], 0.44, 0.03, { n: [1, 0, 0], tone: 1.3 });
    f.plank('dark', [-w / 2 - 0.03, 0.88, 0], [w / 2 + 0.03, 0.88, 0], 0.5, 0.035, { tone: 1.5 });
    f.plank('dark', [0, 0.02, -0.2], [0, 0.86, -0.2], w - 0.04, 0.02, { n: [0, 0, 1], tone: 0.8 });
    for (const [i, out] of [[0, 0.02], [1, 0.26], [2, 0.12]]) f.within([0, 0.16 + i * 0.27, out], [0, 0, i === 1 ? 0.02 : 0], () => {
      f.block('dark', [0, 0, 0.21], [w - 0.07, 0.25, 0.025], FLAT, { tone: 1.45, bevel: 0.01 });
      for (const k of [-1, 1]) f.plank('wood', [k * (w / 2 - 0.06), -0.02, -0.18], [k * (w / 2 - 0.06), -0.02, 0.2], 0.17, 0.015, { n: [1, 0, 0], tone: 0.7 });
      f.block('cloth', [0, 0.02, 0.02], [w - 0.18, 0.12, 0.3], [0.05, 0, 0.03], { tone: CLOTH[(i + 2) % 5], bevel: 0.05 });
      for (const k of [-0.25, 0.25]) f.stone('brass', [k, 0, 0.24], [0.04, 0.04, 0.04], FLAT, { round: 1, n: 2 });
    });
    f.within([0.1, 0.9, -0.14], [-0.14, 0.05, 0.04], () => {
      f.block('dark', [0, 0.32, 0], [0.52, 0.64, 0.03], FLAT, { tone: 1.7, bevel: 0.012 });
      f.block('puddle', [0, 0.32, 0.013], [0.43, 0.55, 0.012], FLAT, { bevel: 0.003 });
    });
    jars(f, [-w / 2 + 0.03, 0.05], [w / 2 - 0.05, 0.08], 0.9, 0.05, 0.17);
    if (r() < 1) f.block('cloth', [-0.38, 0.9, 0.16], [0.2, 0.05, 0.3], [0, 0.2, 0], { tone: CLOTH[0], bevel: 0.02 });
  });
}
// a gramophone on a small table
function gramophone(f, p, turn) {
  f.within(p, [0, turn, 0], () => {
    f.tube('dark', [[0, 0.56, 0], [0, 0.6, 0]], 0.3, 20, { tone: 1.5 });
    f.tube('dark', [[0, 0, 0], [0, 0.1, 0], [0, 0.3, 0], [0, 0.56, 0]], [0.18, 0.05, 0.035, 0.06], 10, { tone: 1.3 });
    f.block('dark', [0, 0.69, 0.02], [0.36, 0.16, 0.36], FLAT, { tone: 1.8, bevel: 0.02 });
    f.tube('void', [[0, 0.775, 0.02], [0, 0.785, 0.02]], 0.14, 20);
    f.sheet('brass', (u, v) => {
      const [a, w] = [u * TAU, 0.022 + 0.24 * v ** 2.2 * (1 + 0.06 * Math.cos(u * TAU * 8) * v)];
      const [cy, cz] = [0.85 + 0.42 * Math.sin(v * 1.35), -0.16 + 0.36 * v ** 2];
      return [w * Math.cos(a), cy + w * Math.sin(a) * 0.86, cz - w * Math.sin(a) * 0.5];
    }, 24, 12, { w: 1, d: 0.6 });
  });
}
// a staved barrel, h high, with what is stood in it
function barrel(f, p, h = 0.86, rad = 0.29) {
  f.within(p, FLAT, () => {
    f.tube('dark', [0, 0.25, 0.5, 0.75, 1].map((t) => [0, t * h, 0]), [0.84, 0.97, 1, 0.97, 0.84].map((k) => k * rad), 18, { tone: 1.1 });
    for (const t of [0.12, 0.33, 0.67, 0.88]) f.tube('rust', ring(rad * (0.875 + 0.13 * (1 - (2 * t - 1) ** 2)), 20).map(([a, b]) => [a, t * h, b]), 0.013, 5, { cap: false });
  });
}
// a pair of snowshoes, or one, laced
function snowshoe(f, p, rot) {
  f.within(p, rot, () => {
    const edge = (t) => [0.13 * Math.sin(t) * (1 + 0.25 * Math.cos(t)), 0.4 + 0.4 * -Math.cos(t), 0];
    f.tube('log', Array.from({ length: 25 }, (_, i) => edge((i / 24) * TAU)), 0.013, 6, { cap: false });
    f.fine(() => {
      for (let i = 1; i < 11; i++) for (const k of [-1, 1]) f.tube('bark', [edge((i / 12) * Math.PI), edge(TAU - ((i + k * 1.4) / 12) * Math.PI)], 0.0035, 4, { cap: false, tone: 1.8 });
    });
  });
}

// the house's hoard, in its own metres
export function hoard(f, { X, Z0, Z1, floor: y, loft }) {
  const { r, jit } = f;
  workbench(f, [-X + 0.5, y, -1.05], Math.PI / 2);
  drawers(f, [-0.95, y, Z1 - 0.38], Math.PI + 0.06);
  gramophone(f, [0.4, y, Z1 - 0.5], 2.7);
  armchair(f, [0.2, y, -2.45], 0.5 + Math.PI);
  // cases heaped by the post, bedding on them
  suitcase(f, [-1.6, y + 0.12, -1.35], [0, 0.3, 0], [0.74, 0.24, 0.48], 1.2);
  suitcase(f, [-1.57, y + 0.34, -1.33], [0, 0.55, 0.02], [0.62, 0.2, 0.42], [1.5, 0.9, 0.6]);
  suitcase(f, [-1.62, y + 0.53, -1.36], [0, 0.1, -0.03], [0.5, 0.17, 0.36], 0.8);
  f.block('cloth', [-1.6, y + 0.68, -1.35], [0.46, 0.14, 0.32], [0.05, 0.4, 0.04], { tone: CLOTH[2], bevel: 0.06 });
  suitcase(f, [-0.95, y + 0.2, -1.55], [1.3, 0.9, 0], [0.66, 0.2, 0.44], [1.3, 0.8, 0.55]);
  // a barrel of oars, rods and sticks in the corner by the door
  barrel(f, [4.72, y, 2.85]);
  for (const [x, z, l] of [[0.16, 0.12, 2.1], [0.22, -0.05, 2.25], [0.05, 0.2, 1.7]]) f.plank('log', [4.72 + x * 0.3, y + 0.3, 2.85 + z * 0.3], [4.72 + x, y + l, 2.85 + z * 1.6], 0.035, 0.035, { tone: 1 });
  f.plank('wood', [4.79, y + 1.75, 2.87], [4.88, y + 2.3, 2.76], 0.15, 0.02, { n: [1, 0, 0], tone: 0.8 });
  for (let i = 0; i < 3; i++) f.tube('bark', [[4.66 + i * 0.05, y + 0.5, 2.8], [4.8 + i * 0.05, y + 1.5, 2.95 - i * 0.12], [4.72 + i * 0.12, y + 2.5, 3.1 - i * 0.25]], [0.012, 0.007, 0.003], 5, { tone: 1.6 });
  // two shelves on the lake's wall, one of them down at an end
  for (const [x, w, h, tilt] of [[1.85, 1.1, 1.55, 0], [1.85, 1.1, 2.0, 0.09]]) {
    f.within([x, h, Z1 - 0.26], [0, 0, tilt], () => {
      f.plank('wood', [-w / 2, 0, 0], [w / 2, 0, 0], 0.22, 0.028, { tone: 0.62 });
      for (const k of [-1, 1]) f.plank('iron', [k * (w / 2 - 0.12), -0.16, 0.1], [k * (w / 2 - 0.12), -0.01, -0.06], 0.03, 0.012, { tone: 1.6 });
      jars(f, [-w / 2, 0], [w / 2, 0], 0.015, 0.05);
    });
  }
  // over the stove: a shelf of pans, a kettle left on it, wet things on a string
  for (const h of [1.5, 1.95]) {
    f.plank('wood', [1.05, h, Z0 + 0.26], [1.9, h, Z0 + 0.26], 0.24, 0.03, { tone: 0.6 });
    jars(f, [1.05, Z0 + 0.26], [1.9, Z0 + 0.26], h + 0.016, 0.05);
  }
  f.within([2.02, y + 0.89, -3.88], [0, 0.6, 0], () => {
    f.tube('iron', [[0, 0, 0], [0, 0.05, 0], [0, 0.14, 0], [0, 0.18, 0]], [0.11, 0.13, 0.1, 0.05], 14, { tone: 1.6 });
    f.tube('iron', [[0.1, 0.06, 0], [0.18, 0.12, 0], [0.21, 0.17, 0]], [0.025, 0.018, 0.013], 7, { tone: 1.6 });
    f.tube('iron', [[-0.08, 0.16, 0], [-0.05, 0.27, 0], [0.05, 0.27, 0], [0.08, 0.16, 0]], 0.008, 6, { tone: 1.8 });
  });
  pail(f, [2.42, y + 0.89, -3.95], FLAT, [0.13, 0.14, 0.12], 'iron', 1.5);
  // split wood by it, and a bucket of ash
  for (let row = 0; row < 4; row++) for (let i = 0; i < 6 - (row % 2); i++) f.tube('log', [[2.85 + (i + (row % 2) / 2) * 0.15, y + 0.08 + row * 0.135, -4.4], [2.85 + (i + (row % 2) / 2) * 0.15 + jit(0.02), y + 0.08 + row * 0.135, -4 + jit(0.05)]], 0.074 + jit(0.01), 7, { tone: 0.9 * (1 + jit(0.25)), capTone: 1.7 });
  pail(f, [1.5, y, -3.75], FLAT, [0.12, 0.17, 0.28], 'steel');
  // hung from the loft's beam: coats, pans, rope, onions, a lantern long out
  for (const [x, c, l] of [[-1.35, 0, 1.15], [-1.02, 2, 0.95], [-4.3, 4, 1.1], [-3.95, 1, 0.9]]) coat(f, [x, 2.42, -0.52 + jit(0.03)], jit(0.3), CLOTH[c], l);
  for (const [i, x] of [1.25, 1.6, 1.98, 2.35, 2.8, 3.2].entries()) {
    const h = 2.38 - 0.24 - 0.1 * (i % 3);
    f.tube('iron', [[x, 2.42, -0.7], [x, h, -0.7]], 0.007, 5, { tone: 1.6 });
    if (i % 2) pail(f, [x, h - 0.16, -0.7], [0, 0, 0.04], [0.1, 0.13, 0.13], ['copper', 'iron', 'steel'][i % 3], 1.3);
    else {
      f.tube('iron', [[x, h, -0.7], [x, h - 0.2, -0.7]], 0.011, 6, { tone: 1.7 });
      f.tube('iron', [[x, h - 0.33, -0.725], [x, h - 0.33, -0.695]], [0.13, 0.145], 16, { tone: 1.4 });
    }
  }
  for (let i = 0; i < 5; i++) f.tube('bark', ring(0.17 + 0.012 * i, 18).map(([a, b]) => [-0.15 + a, 2.14 + b * 1.15, -0.62 + i * 0.022]), 0.014, 5, { cap: false, tone: 1.9 });
  f.tube('bark', [[0.32, 2.46, -0.62], [0.33, 2.1, -0.62], [0.32, 1.72, -0.62]], 0.009, 5, { tone: 1.9 });
  for (let i = 0; i < 9; i++) f.stone('ochre', [0.32 + jit(0.05), 2.32 - i * 0.07, -0.62 + jit(0.05)], [0.08, 0.075, 0.08], [jit(1), 0, jit(1)], { round: 1, n: 2, tone: [1.05, 0.8, 0.5] });
  // a net along the loft's edge, floats on it
  f.fine(() => {
    const at = (u, v) => [2.5 + u * 2.2, loft + 0.02 - 0.12 * Math.sin(u * Math.PI) - v * (0.35 + 0.2 * Math.sin(u * 5)), -0.72 + 0.05 * Math.sin(u * 9 + v * 4)];
    for (let i = 0; i <= 18; i++) for (const k of [-1, 1]) f.tube('bark', Array.from({ length: 6 }, (_, j) => at(Math.min(1, Math.max(0, i / 18 + (k * j) / 40)), j / 5)), 0.004, 4, { cap: false, tone: 1.7 });
    for (let i = 0; i < 6; i++) f.stone('ochre', at(0.08 + i * 0.165, 1), [0.07, 0.05, 0.05], [0, jit(1), 0], { round: 1, n: 2, tone: [1.1, 0.7, 0.45] });
  });
  snowshoe(f, [-0.15, 0.35, Z1 - 0.2], [0.12, 0, 0.16]);
  snowshoe(f, [-1.72, 1.35, Z1 - 0.16], [0, 0, -0.1]);
  // beside the bed: a box with a candle's end, a boot, a pot
  f.block('dark', [-2.45, y + 0.21, -2.35], [0.42, 0.42, 0.36], [0, 0.2, 0], { tone: 1.2, bevel: 0.015 });
  f.tube('wax', [[-2.5, y + 0.42, -2.3], [-2.5, y + 0.5, -2.3]], [0.03, 0.022], 9);
  stack(f, [-2.36, y + 0.42, -2.42], 3, 'book');
  // heaps of paper and books wherever there was room
  for (const [x, z, n, k] of [[1.35, -4.3, 13, 'paper'], [1.7, -4.28, 7, 'paper'], [-2.55, -4.32, 9, 'paper'], [-0.15, -3.75, 9, 'book'], [-0.42, -3.95, 14, 'book'], [0.95, -3.4, 6, 'book'], [3.35, 4.1, 11, 'paper'], [3.45, 3.62, 6, 'book'], [0.95, -1.35, 8, 'paper'], [1.3, -1.15, 5, 'paper'], [-0.35, -0.75, 7, 'book'], [4.75, 0.5, 9, 'paper'], [-4.8, -2, 10, 'paper'], [2.3, -1.6, 7, 'book'], [3.9, 0.55, 5, 'book']]) stack(f, [x, y, z], n, k);
  // boots by the door, pails under the leaks, boxes in the way
  for (const [x, z, t] of [[4.75, 0.78, 0.2], [4.55, 0.85, 0.4], [3.2, 2.45, 2]]) f.within([x, y, z], [0, t, 0], () => {
    f.tube('rubber', [[0, 0.04, 0], [0, 0.14, 0], [0, 0.32, -0.01]], [0.055, 0.055, 0.068], 10, { tone: 1.7 });
    f.tube('rubber', [[0, 0.045, -0.03], [0, 0.05, 0.1], [0, 0.04, 0.17]], [0.05, 0.05, 0.034], 9, { tone: 1.7 });
  });
  for (const [x, z, rot, s] of [[-0.55, 0.95, FLAT, [0.12, 0.17, 0.28]], [3.55, 1.05, [1.45, 0.6, 0], [0.11, 0.16, 0.26]], [-3.05, -1.15, FLAT, [0.16, 0.24, 0.2]], [2.75, -2.9, [0, 0, 0.1], [0.13, 0.18, 0.3]]]) pail(f, [x, y + (rot === FLAT ? 0 : 0.08), z], rot, s, 'steel', 0.9);
  for (const [x, z, s, a, h] of [[-3.95, -0.55, 0.42, 0.4, 0.34], [-0.05, -1.15, 0.5, 0.2, 0.36], [0.02, -1.2, 0.36, 0.7, 0.26], [3.55, -1.95, 0.44, 0.5, 0.4], [2.95, -3.2, 0.4, 0.15, 0.36], [-2.75, -1.6, 0.46, 0.7, 0.3]]) f.within([x, y + (s === 0.36 ? 0.36 : 0), z], [0, a, 0], () => {
    // a card box, its lid up, things in it
    for (const k of [-1, 1]) (f.block('ochre', [k * s * 0.5, h / 2, 0], [0.012, h, s * 0.8], FLAT, { tone: [0.8, 0.66, 0.5], bevel: 0.002 }), f.block('ochre', [0, h / 2, k * s * 0.4], [s, h, 0.012], FLAT, { tone: [0.72, 0.6, 0.45], bevel: 0.002 }));
    for (const k of [-1, 1]) f.within([k * s * 0.5, h, 0], [0, 0, k * (-0.5 - 0.5 * r())], () => f.block('ochre', [k * s * 0.2, 0, 0], [s * 0.4, 0.008, s * 0.78], FLAT, { tone: [0.85, 0.7, 0.54], bevel: 0.002 }));
    f.block('ochre', [0, h * 0.7, 0], [s * 0.96, 0.02, s * 0.76], FLAT, { tone: 0.3, bevel: 0.002 });
    jars(f, [-s * 0.42, 0], [s * 0.42, 0], h * 0.6, s * 0.22, 0.1);
  });
  // a sled stood on its end by the trunk, pans strewn before the kitchen
  f.within([-2.42, y, Z0 + 0.36], [-0.12, 0.1, 0], () => {
    for (const k of [-1, 1]) f.plank('log', [k * 0.2, 0, 0], [k * 0.2, 1.35, 0], 0.04, 0.05, { n: [0, 0, 1], tone: 0.9 });
    for (let i = 0; i < 4; i++) f.plank('red', [-0.15 + i * 0.1, 0.12, 0.05], [-0.15 + i * 0.1, 1.22, 0.05], 0.085, 0.016, { n: [0, 0, 1], tone: 0.8 });
  });
  f.fine(() => {
    for (let i = 0; i < 9; i++) pail(f, [3.95 + jit(0.35), y + 0.05, -2.4 + i * 0.27 + jit(0.1)], [jit(1.6), r() * 3, jit(0.4)], [0.07 + 0.05 * r(), 0.12, 0.06], ['iron', 'steel', 'copper'][i % 3], 1.3);
  });
}
