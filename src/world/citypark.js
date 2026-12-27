// The park in the middle of the town by the Stacks, as it was before the soldiers shut it: its low wall and gateposts, a frozen fountain, a castle of snow never finished, pines tied up against the snow, swings and a slide, and the pavements and crossings round it

import { PARK, PAVED, KERB, pavedAt } from './cityplan.js';
import { PAINT, box } from './street.js';
import { kanban, tint } from './yama.js';
import { write } from './kanji.js';
import { guardpost } from './guardpost.js';
import { fairies } from './supplies.js';
import { bench } from './city.js';

const FLAT = [0, 0, 0];
const TAU = Math.PI * 2;
const T = Math.PI / 2;
const mix = (a, b, t) => a + (b - a) * t;
const GRANITE = [0.82, 0.8, 0.78];
const BRONZE = [0.26, 0.24, 0.17];
const SNOW = [1, 1, 1];

// a round shape turned about its own middle, its outline [radius, height] from the bottom up
const turned = (f, kind, line, n, o = {}) => f.tube(kind, line.map(([, y]) => [0, y, 0]), line.map(([q]) => q), n, { cap: false, ...o });
// a bare tree with its limbs spread like a fan, H high; lit: strings of little lamps wound up it
export function zelkova(f, H, lit = false) {
  const { r, jit } = f;
  const trunk = H * 0.24;
  const rad = 0.024 * H;
  f.tube('bark', [[0, -0.3, 0], [0, 0.12, 0], [jit(0.03), trunk * 0.6, jit(0.03)], [0, trunk + 0.1, 0]], [rad * 1.7, rad * 1.35, rad, rad * 1.05], 9, { tone: 0.72 });
  const limb = (p, a, tilt, l, q, deep) => {
    const mid = [p[0] + Math.cos(a) * Math.sin(tilt) * l * 0.5, p[1] + Math.cos(tilt) * l * 0.5, p[2] + Math.sin(a) * Math.sin(tilt) * l * 0.5];
    const t2 = tilt * (deep ? 1.1 : 0.82) + jit(0.05);
    const end = [mid[0] + Math.cos(a) * Math.sin(t2) * l * 0.52, mid[1] + Math.cos(t2) * l * 0.52, mid[2] + Math.sin(a) * Math.sin(t2) * l * 0.52];
    const bow = [mid[0] + jit(0.05 * l), mid[1], mid[2] + jit(0.05 * l)];
    const line = () => f.tube('bark', [p, bow, end], [q, q * 0.76, q * 0.52], deep > 1 ? 3 : 5, { tone: 0.72, cap: false });
    if (deep > 1) f.fine(line);
    else line();
    if (deep === 3) return;
    const n = deep === 0 ? 3 : 2;
    for (let i = 0; i < n; i++) limb(i ? end : mix3(bow, end, 0.6), a + (i - (n - 1) / 2) * 0.72 + jit(0.25), Math.min(1.15, tilt + 0.06 + jit(0.12)), l * (0.62 + 0.1 * r()), q * 0.5, deep + 1);
  };
  const n = 5;
  for (let i = 0; i < n; i++) limb([0, trunk - 0.05 * i, 0], (i / n) * TAU + jit(0.3), 0.36 + 0.14 * r(), H * 0.36, rad * 0.62, 0);
  if (lit) f.fine(() => { for (let i = 0; i < 3; i++) { const at = (k) => [rad * 1.25 * Math.cos(k * 2.6), 0.4 + k * (trunk / 3.4), rad * 1.25 * Math.sin(k * 2.6)]; fairies(f, at(i), at(i + 1), 0, { gap: 0.16, size: 0.035, from: 1 }); } });
  // the iron grate and the square of earth in the paving it grows from
  f.block('char', [0, 0, 0], [1, 0.05, 1], FLAT, { bevel: 0.01, tone: [0.5, 0.42, 0.34] });
}
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

const MADE = {
  // a round basin with a bowl on a stem in the middle, the water frozen as it ran over
  fountain(f) {
    turned(f, 'slab', [[2.7, -0.3], [2.7, 0.42], [2.76, 0.46], [2.76, 0.6], [2.3, 0.6], [2.26, 0.56], [2.26, 0.1]], 40, { tone: GRANITE });
    f.tube('ice', [[0, 0.1, 0], [0, 0.36, 0]], 2.3, 36, { tone: [0.9, 1.0, 1.05] });
    turned(f, 'slab', [[0.52, 0.2], [0.5, 0.5], [0.3, 0.66], [0.24, 1.0], [0.34, 1.2], [0.98, 1.36], [1.16, 1.48], [1.14, 1.54], [0.9, 1.48], [0, 1.44]], 28, { tone: GRANITE });
    turned(f, 'slab', [[0.2, 1.4], [0.15, 1.62], [0.13, 1.86], [0.4, 1.98], [0.5, 2.08], [0.48, 2.12], [0, 2.06]], 22, { tone: GRANITE });
    // sheets and ropes of ice from each lip down to what is under it
    for (const [q, y, to, n] of [[1.13, 1.5, 0.36, 30], [0.48, 2.1, 1.5, 15]]) for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + f.jit(0.08);
      const at = (k, h) => [k * Math.cos(a), h, k * Math.sin(a)];
      const w = 0.05 + 0.05 * f.r();
      const low = f.r() < 0.55 ? to : mix(y, to, 0.35 + 0.4 * f.r());
      f.tube('ice', [at(q - 0.05, y + 0.02), at(q + 0.05, y - 0.05), at(q + 0.08, mix(y, low, 0.5)), at(q + 0.1, low)], [w, w * 1.1, w * 0.8, low === to ? w * 1.7 : 0.008], 6, { tone: [1.5, 1.35, 1.25] });
    }
    turned(f, 'ice', [[0.34, 0.34], [0.2, 0.5], [0, 0.56]], 12, { tone: [1.5, 1.35, 1.25] });
    f.tube('ice', [[0, 2.04, 0], [0.02, 2.3, 0], [0, 2.62, 0.02]], [0.16, 0.09, 0.01], 9, { tone: [1.5, 1.35, 1.25] });
  },
  // a castle cut out of packed snow, its last storey still in blocks, poles and planks up one side of it
  castle(f) {
    const { r, jit } = f;
    // a wall of blocks sloped in as a castle's is, then storeys and curved eaves, each smaller
    f.sheet('snow', (u, v) => { const k = 1 - 0.16 * Math.sin(v * T); return square(u, 3.1 * k, 2.1 * k, 1.5 * v - 0.2); }, 48, 6, { w: 10, d: 1.8, tone: SNOW, flip: true, loop: true });
    f.block('snow', [0, 1.26, 0], [5.2, 0.14, 3.5], FLAT, { bevel: 0.03 });
    f.fine(() => { for (let row = 0; row < 4; row++) for (const s of [0, 1, 2, 3]) f.within(FLAT, [0, s * T, 0], () => { const [L, O] = s % 2 ? [2.1, 3.1] : [3.1, 2.1]; const k = 1 - 0.16 * Math.sin(((row * 0.36 + 0.3) / 1.5) * T); f.tube('char', [[-L * k, row * 0.36 + 0.1, O * k + 0.002], [L * k, row * 0.36 + 0.1, O * k + 0.002]], 0.006, 3, { cap: false, tone: [0.5, 0.56, 0.62] }); }); });
    const storeys = [[4.3, 2.8, 1.3, 1.0], [3.2, 2.1, 2.62, 0.86]];
    for (const [w, d, y, h] of storeys) {
      f.block('snow', [0, y + h / 2, 0], [w, h, d], FLAT, { bevel: 0.04 });
      for (const s of [0, 1, 2, 3]) f.within([0, y, 0], [0, s * T, 0], () => {
        const [L, O] = s % 2 ? [d, w] : [w, d];
        // windows with bars, cut in
        const n = Math.round(L / 0.8);
        for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * (L - 0.4); f.block('char', [x, h * 0.5, O / 2 - 0.02], [0.34, h * 0.4, 0.05], FLAT, { bevel: 0.004, tone: [0.2, 0.25, 0.32] }); for (const q of [-0.09, 0, 0.09]) f.block('snow', [x + q, h * 0.5, O / 2 + 0.008], [0.04, h * 0.4, 0.03], FLAT, { bevel: 0.004 }); }
      });
      // its eaves: out and down, turned up at the corners
      f.sheet('snow', (u, v) => {
        const k = mix(1.0, 0.62, v);
        const [x, , z] = square(u, (w / 2 + 0.55) * k, (d / 2 + 0.55) * k, 0);
        const corner = Math.min(Math.abs(x) / ((w / 2 + 0.55) * k), Math.abs(z) / ((d / 2 + 0.55) * k));
        return [x, y + h - 0.02 + 0.62 * v ** 0.8 + 0.2 * corner ** 5 * (1 - v), z];
      }, 64, 6, { w: 9, d: 1.4, tone: SNOW, flip: true, loop: true });
      f.block('snow', [0, y + h + 0.03, 0], [w + 0.9, 0.12, d + 0.9], FLAT, { bevel: 0.03 });
      f.block('snow', [0, y + h + 0.36, 0], [w * 0.72, 0.6, d * 0.72], FLAT, { bevel: 0.04 });
    }
    // the last storey as rough blocks, one still waiting on the planks
    for (const [x, z, y] of [[-0.62, -0.3, 4.1], [0.1, -0.3, 4.12], [0.74, -0.2, 4.08], [-0.5, 0.36, 4.1], [0.36, 0.38, 4.1], [-0.2, -0.05, 4.62]]) f.block('snow', [x, y + 0.2, z], [0.66, 0.5, 0.6], [0, jit(0.12), 0], { bevel: 0.05, wear: 0.02 });
    // the scaffold behind and at one end
    const tube = (a, b, q = 0.026) => f.tube('steel', [a, b], q, 7, { tone: 1.3 });
    const [z0, z1] = [-3.05, -2.35];
    for (const x of [-3.6, -1.8, 0, 1.8, 3.6]) for (const z of [z0, z1]) { tube([x, -0.3, z], [x, 4.9, z]); f.block('steel', [x, 0.02, z], [0.16, 0.02, 0.16], FLAT, { bevel: 0.004 }); }
    for (const y of [1.7, 3.4]) {
      for (const z of [z0, z1]) { tube([-3.75, y, z], [3.75, y, z]); if (z === z0) for (const q of [0.55, 1.05]) tube([-3.75, y + q, z], [3.75, y + q, z], 0.02); }
      for (const x of [-3.6, -1.8, 0, 1.8, 3.6]) tube([x, y, z0 - 0.08], [x, y, z1 + 0.08]);
      for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) f.plank('wood', [-3.7 + k * 3.72, y + 0.05, z0 + 0.13 + i * 0.23], [0.0 + k * 3.7, y + 0.05, z0 + 0.13 + i * 0.23], 0.21, 0.035, { n: [0, 1, 0], tone: 0.95 + jit(0.1) });
    }
    for (const [a, b] of [[-3.6, -1.8], [1.8, 3.6]]) { tube([a, 0.1, z0], [b, 3.4, z0], 0.02); }
    f.block('snow', [2.6, 3.72, -2.7], [0.6, 0.5, 0.5], [0, 0.3, 0], { bevel: 0.05 });
    // a ladder, a bucket and a saw where they were let go
    f.within([-2.7, 0, -2.2], [-0.13, 0, 0], () => { for (const k of [-0.2, 0.2]) f.tube('hull', [[k, 0, 0], [k, 3.9, 0]], 0.022, 6, { tone: 0.95 }); for (let i = 0; i < 12; i++) f.tube('hull', [[-0.2, 0.3 + i * 0.3, 0], [0.2, 0.3 + i * 0.3, 0]], 0.013, 5, { tone: 0.95 }); });
    f.within([3.4, 0, 1.6], FLAT, () => { f.tube('leafplastic', [[0, 0, 0], [0, 0.26, 0]], [0.11, 0.15], 16, { tone: [0.1, 0.3, 0.75], cap: true }); f.tube('steel', [[-0.15, 0.25, 0], [-0.1, 0.4, 0.04], [0.1, 0.4, 0.04], [0.15, 0.25, 0]], 0.006, 5); });
    // what it was to be, on a board
    f.within([-3.4, 0, 2.3], [0, 0.18, 0], () => {
      for (const k of [-0.7, 0.7]) f.tube('dark', [[k, -0.3, 0], [k, 1.7, 0]], 0.04, 7, { tone: 1.3 });
      f.within([0, 1.25, 0.05], FLAT, () => kanban(f, '雪まつり', 1.6, 0.8, { small: '第三十八回 塔ヶ原', tone: [0.9, 0.95, 1.05], ink: [0.05, 0.15, 0.5] }));
    });
  },
  // two balls of snow, a bucket on its head
  snowman(f) {
    f.stone('snow', [0, 0.3, 0], [0.84, 0.8, 0.82], FLAT, { n: 6, round: 1, rough: 0.05 });
    f.stone('snow', [0, 0.9, 0.02], [0.58, 0.56, 0.57], FLAT, { n: 6, round: 1, rough: 0.05 });
    f.within([0, 1.12, -0.02], [-0.16, 0, 0.1], () => { f.tube('hull', [[0, 0, 0], [0, 0.24, 0]], [0.18, 0.13], 18, { tone: [0.55, 0.1, 0.08] }); f.tube('hull', [[0, 0.0, 0], [0, 0.02, 0]], 0.195, 18, { tone: [0.55, 0.1, 0.08] }); });
    for (const k of [-1, 1]) { f.stone('char', [k * 0.1, 0.96, 0.28], [0.055, 0.06, 0.04], FLAT, { n: 3, round: 1, tone: [0.05, 0.05, 0.05] }); f.tube('bark', [[k * 0.3, 0.5, 0.05], [k * 0.52, 0.66, 0.1], [k * 0.7, 0.72, 0.16]], [0.02, 0.014, 0.006], 5, { tone: 0.7 }); }
    f.tube('char', [[-0.09, 0.82, 0.275], [0, 0.785, 0.3], [0.09, 0.82, 0.275]], 0.012, 5, { tone: [0.05, 0.05, 0.05] });
    for (const y of [0.3, 0.46]) f.stone('char', [0, y, 0.415 - (y - 0.3) * 0.14], [0.05, 0.05, 0.03], FLAT, { n: 3, round: 1, tone: [0.05, 0.05, 0.05] });
  },
  // four posts under a hipped roof, benches round three sides
  arbour(f) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) { f.block('slab', [a * 1.35, 0, b * 1.35], [0.34, 0.5, 0.34], FLAT, { bevel: 0.03, tone: GRANITE }); f.plank('dark', [a * 1.35, 0.2, b * 1.35], [a * 1.35, 2.76, b * 1.35], 0.15, 0.15, { n: [0, 0, 1], tone: 1.3 }); }
    for (const s of [0, 1, 2, 3]) f.within(FLAT, [0, s * T, 0], () => {
      f.plank('dark', [-1.62, 2.76, 1.35], [1.62, 2.76, 1.35], 0.17, 0.13, { n: [0, 0, 1], tone: 1.3 });
      f.plank('dark', [-1.35, 2.42, 1.35], [1.35, 2.42, 1.35], 0.09, 0.06, { n: [0, 0, 1], tone: 1.3 });
      // rafters, boards and shingles of one slope
      for (let i = -3; i <= 3; i++) f.plank('dark', [i * 0.52, 2.51, 1.98], [i * 0.17, 3.306, 0.66], 0.06, 0.08, { n: [0, 1, 0.6], tone: 1.2 });
      for (let k = 0; k < 6; k++) { const [a, b] = [k / 6, (k + 1.12) / 6]; const at = (t) => [mix(2.08, 0.14, t), mix(2.47, 3.64, t)]; const [p, q] = [at(a), at(Math.min(1, b))]; f.sheet('shingle', (u, v) => { const [o, y] = [mix(p[0], q[0], v), mix(p[1], q[1], v) + 0.05 * (1 - v) + 0.03]; return [(1 - 2 * u) * o, y, o]; }, 8, 1, { w: 2 * p[0], d: 0.4, tone: 0.8, both: true }); }
      if (s < 3) { f.plank('wood', [-1.2, 0.44, 1.12], [1.2, 0.44, 1.12], 0.36, 0.05, { n: [0, 1, 0], tone: 0.9 }); for (const x of [-1, 0, 1]) f.block('slab', [x, 0.2, 1.12], [0.12, 0.44, 0.3], FLAT, { bevel: 0.01, tone: GRANITE }); }
    });
    f.stone('copper', [0, 3.7, 0], [0.34, 0.26, 0.34], FLAT, { n: 5, round: 1, rough: 0 });
  },
  // to those who broke the ground here: a tall rough stone on a cut one, a round of bronze let into it
  founder(f) {
    f.block('slab', [0, 0.1, 0], [1.5, 0.7, 1.4], FLAT, { bevel: 0.04, tone: GRANITE });
    f.block('slab', [0, 0.6, 0], [1.15, 0.35, 1], FLAT, { bevel: 0.05, tone: tint(GRANITE, 0.9) });
    f.sheet('stone', (u, v) => { const [k, a] = [1 - 0.2 * v - 0.24 * Math.max(0, v - 0.8) ** 1.2 * 5, u * TAU]; const n = 0.05 * f.lump(u * 6 + 2, v * 7); const p = (q) => Math.sign(q) * Math.abs(q) ** 0.62; return [p(Math.cos(a)) * (0.46 * k + n), 0.72 + 2.1 * v, p(Math.sin(a)) * (0.2 * k + 0.6 * n)]; }, 26, 16, { w: 1.8, d: 2.1, loop: true, flip: true, tone: 0.8 });
    f.block('stone', [0, 2.78, 0], [0.36, 0.14, 0.16], [0, 0, 0.12], { bevel: 0.05, tone: 0.8 });
    f.block('marble', [0, 1.74, 0.235], [0.34, 1.42, 0.06], [-0.03, 0, 0], { bevel: 0.01, tone: 0.24 });
    f.fine(() => f.within([0, 1.74, 0.268], [-0.03, 0, 0], () => write(f, '開拓記念', [0, 0, 0], 0.28, { down: true, brush: true, tone: [0.72, 0.6, 0.34] })));
    f.tube('brass', [[0, 0.6, 0.49], [0, 0.6, 0.52]], 0.12, 18, { tone: BRONZE });
  },
  // a small white house for those who had to, its water shut off for the winter
  toilets(f) {
    const [w, d, h] = [3.5, 2.4, 2.5];
    box(f, 'concrete', [-w / 2 - 0.05, w / 2 + 0.05], [-0.6, 0.12], [-d / 2 - 0.05, d / 2 + 0.05], { bevel: 0.02 });
    box(f, 'plaster', [-w / 2, w / 2], [0.1, h], [-d / 2, -d / 2 + 0.14], { bevel: 0.01, tone: [1.1, 1.08, 1] });
    for (const k of [-1, 1]) box(f, 'plaster', [k * (w / 2 - 0.14), (k * w) / 2], [0.1, h], [-d / 2 + 0.14, d / 2], { bevel: 0.01, tone: [1.1, 1.08, 1] });
    box(f, 'plaster', [-0.07, 0.07], [0.1, h], [-d / 2 + 0.14, d / 2], { bevel: 0.01, tone: [1.1, 1.08, 1] });
    for (const [a, b, y0] of [[-w / 2 + 0.14, -1.2, 0.1], [-0.3, -0.07, 0.1], [0.07, 0.3, 0.1], [1.2, w / 2 - 0.14, 0.1], [-1.2, -0.3, 2.08], [0.3, 1.2, 2.08]]) box(f, 'plaster', [a, b], [y0, h], [d / 2 - 0.14, d / 2], { bevel: 0.008, tone: [1.1, 1.08, 1] });
    box(f, 'void', [-w / 2 + 0.16, w / 2 - 0.16], [0.13, h - 0.02], [-d / 2 + 0.16, d / 2 - 0.5], { bevel: 0.002 });
    for (const [x, word, tone] of [[-0.75, '男', [0.06, 0.16, 0.5]], [0.75, '女', [0.6, 0.08, 0.1]]]) {
      f.block('steel', [x, 1.08, d / 2 - 0.3], [0.88, 1.9, 0.045], FLAT, { bevel: 0.008, tone: [0.5, 0.58, 0.56] });
      f.tube('steel', [[x + 0.34, 1.0, d / 2 - 0.27], [x + 0.34, 1.0, d / 2 - 0.22]], 0.03, 9, { tone: 1.6 });
      f.fine(() => f.within([x, 2.28, d / 2 + 0.012], FLAT, () => { f.block('hull', FLAT, [0.3, 0.3, 0.02], FLAT, { bevel: 0.004, tone }); write(f, word, [0, 0, 0.012], 0.22, { tone: 1.1 }); }));
    }
    f.fine(() => { f.within([0, 1.5, d / 2 + 0.011], FLAT, () => { f.block('paint', FLAT, [0.36, 0.22, 0.012], [0, 0, 0.03], { bevel: 0.002, tone: [1.1, 1.06, 0.9] }); write(f, '冬期閉鎖', [0, 0, 0.008], 0.075, { tone: [0.6, 0.05, 0.04] }); }); });
    box(f, 'concrete', [-w / 2 - 0.3, w / 2 + 0.3], [h, h + 0.16], [-d / 2 - 0.25, d / 2 + 0.5], { bevel: 0.02 });
    for (const k of [-1, 1]) f.block('steel', [k * 1.2, 2.25, -d / 2 - 0.01], [0.8, 0.26, 0.04], FLAT, { bevel: 0.006, tone: 0.9 });
  },
  // two seats on chains between leaning legs
  swings(f) {
    const H = 2.2;
    for (const k of [-1.5, 1.5]) for (const z of [-0.62, 0.62]) f.tube('paint', [[k, -0.3, z], [k * 0.98, H, 0]], 0.035, 9, { tone: [0.16, 0.34, 0.5] });
    f.tube('paint', [[-1.56, H, 0], [1.56, H, 0]], 0.04, 10, { tone: [0.7, 0.56, 0.12] });
    for (const [x, a] of [[-0.62, 0.1], [0.62, -0.06]]) f.within([x, H, 0], [a, 0, 0], () => {
      for (const q of [-0.2, 0.2]) { f.tube('iron', [[q, 0, 0], [q, -1.68, 0]], 0.009, 5, { tone: 1.6 }); f.fine(() => { for (let i = 0; i < 28; i++) f.block('iron', [q, -0.05 - i * 0.058, 0], [i % 2 ? 0.024 : 0.01, 0.05, i % 2 ? 0.01 : 0.024], FLAT, { bevel: 0.003, tone: 1.7 }); }); }
      f.block('wood', [0, -1.7, 0], [0.5, 0.045, 0.2], FLAT, { bevel: 0.01, tone: 0.9 });
    });
  },
  // a steel slide with a ladder up its back
  slide(f) {
    const paint = [0.62, 0.12, 0.1];
    const [top, back] = [1.7, -1.1];
    for (const k of [-0.27, 0.27]) {
      f.tube('paint', [[k, -0.3, back - 0.62], [k, top, back], [k, top + 0.7, back + 0.05], [k, top + 0.7, back + 0.5], [k, top + 0.1, back + 0.62]], 0.024, 8, { tone: paint });
      f.tube('paint', [[k, -0.3, back + 0.5], [k, top, back + 0.5]], 0.024, 8, { tone: paint });
      f.sweep('steel', [[k, top + 0.12, back + 0.5], [k, top - 0.1, back + 0.8], [k, 0.44, 1.05], [k, 0.3, 1.62]], 0.16, 0.025, [1, 0, 0], { back: true });
    }
    for (let i = 0; i < 6; i++) f.tube('paint', [[-0.27, 0.25 + i * 0.27, back - 0.62 + ((0.55 + i * 0.27) / 2) * 0.62], [0.27, 0.25 + i * 0.27, back - 0.62 + ((0.55 + i * 0.27) / 2) * 0.62]], 0.016, 6, { tone: paint });
    f.block('steel', [0, top, back + 0.25], [0.56, 0.03, 0.54], FLAT, { bevel: 0.006 });
    f.sheet('steel', (u, v) => { const line = [[top + 0.01, back + 0.5], [top - 0.14, back + 0.8], [0.4, 1.05], [0.26, 1.62]]; const s = v * 3; const i = Math.min(2, Math.floor(s)); return [(1 - 2 * u) * 0.27, mix(line[i][0], line[i + 1][0], s - i), mix(line[i][1], line[i + 1][1], s - i)]; }, 1, 9, { w: 0.54, d: 3, both: true, tone: 1.3 });
    f.tube('paint', [[0, -0.3, 1.3], [0, 0.34, 1.3]], 0.03, 7, { tone: paint });
  },
  // a cube of bars to climb
  frame(f) {
    const [n, s, tone] = [3, 0.6, [[0.6, 0.14, 0.1], [0.14, 0.32, 0.5], [0.66, 0.52, 0.12]]];
    const at = (i) => (i - n / 2) * s;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      f.tube('paint', [[at(i), -0.3, at(j)], [at(i), n * s * ((i + j) % 2 ? 1 : 0.67), at(j)]], 0.018, 7, { tone: tone[0] });
      if (j) { f.tube('paint', [[at(0), j * s * 0.98, at(i)], [at(n), j * s * 0.98, at(i)]], 0.018, 7, { tone: tone[1] }); f.tube('paint', [[at(i), j * s * 0.98, at(0)], [at(i), j * s * 0.98, at(n)]], 0.018, 7, { tone: tone[2] }); }
    }
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) if (!((i + j) % 2)) f.tube('paint', [[at(i), n * s * 0.66, at(j)], [at(i), n * s * 0.985, at(j)]], 0.018, 7, { tone: tone[0] });
  },
  // a gatepost of cut stone with the park's name down it
  name(f) {
    f.block('slab', [0, 0, 0], [0.86, 0.5, 0.7], FLAT, { bevel: 0.03, tone: GRANITE });
    f.block('slab', [0, 1.1, 0], [0.62, 2, 0.46], FLAT, { bevel: 0.03, tone: GRANITE });
    f.block('slab', [0, 2.15, 0], [0.76, 0.14, 0.6], FLAT, { bevel: 0.03, tone: tint(GRANITE, 0.9) });
    f.block('brushed', [0, 1.16, 0.235], [0.34, 1.62, 0.02], FLAT, { bevel: 0.004, tone: [0.24, 0.22, 0.16] });
    f.fine(() => write(f, '塔ヶ原中央公園', [0, 1.16, 0.248], 0.208, { down: true, tone: [1.05, 0.95, 0.7] }));
  },
  // the park's plan under a little roof
  map(f) {
    for (const k of [-0.85, 0.85]) f.plank('dark', [k, -0.4, 0], [k, 2.1, 0], 0.11, 0.11, { n: [0, 0, 1], tone: 1.3 });
    f.block('wood', [0, 1.28, 0], [1.6, 1.12, 0.05], FLAT, { bevel: 0.008, tone: 0.8 });
    for (const k of [-1, 1]) f.within([0, 2.18, k * 0.17], [k * 0.46, 0, 0], () => f.block('hull', FLAT, [2.1, 0.03, 0.42], FLAT, { bevel: 0.008, tone: [0.14, 0.26, 0.22] }));
    for (const k of [-0.85, 0.85]) f.plank('dark', [k, 2.08, -0.32], [k, 2.08, 0.32], 0.07, 0.07, { n: [0, 1, 0], tone: 1.3 });
    f.plank('dark', [-1.02, 2.21, 0], [1.02, 2.21, 0], 0.07, 0.07, { n: [0, 1, 0], tone: 1.3 });
    f.fine(() => f.within([0, 1.28, 0.03], FLAT, () => {
      f.block('hull', FLAT, [1.5, 1.02, 0.012], FLAT, { bevel: 0.003, tone: [0.86, 0.92, 0.8] });
      write(f, '公園案内図', [0, 0.42, 0.008], 0.11, { tone: [0.05, 0.22, 0.14] });
      const at = (x, z) => [((x - 1.3) / 60) * 1.3, 0.3 - ((34 - z) / 48) * 0.78];
      const spot = (x, z, w, h, tone, up = 0.009) => { const [a, b] = at(x, z); f.block('paint', [a, b, up], [w, h, 0.004], FLAT, { bevel: 0.001, tone }); };
      const [a, b] = [at(-28, 34), at(30.7, -11)];
      f.block('paint', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.007], [b[0] - a[0], a[1] - b[1], 0.003], FLAT, { bevel: 0.001, tone: [0.3, 0.52, 0.28] });
      spot(-16, 34, 0.26, 0.05, [0.95, 0.9, 0.7]);
      for (const [what, x, z] of PARK.things) if (['fountain', 'toilets', 'swings', 'slide', 'arbour', 'founder', 'metro'].includes(what)) spot(x, z, what === 'fountain' ? 0.12 : 0.07, what === 'fountain' ? 0.12 : 0.07, { fountain: [0.2, 0.45, 0.85], toilets: [0.95, 0.95, 0.95], arbour: [0.55, 0.3, 0.14], metro: [0.1, 0.2, 0.6] }[what] ?? [0.85, 0.55, 0.12]);
      const here = at(-8.4, 33);
      f.stone('paint', [here[0], here[1] - 0.03, 0.014], [0.045, 0.045, 0.02], FLAT, { n: 3, round: 1, tone: [0.9, 0.05, 0.04] });
    }));
  },
  // a tall clock with a face to either side, still going
  clock(f) {
    f.block('concrete', [0, 0, 0], [0.6, 0.4, 0.6], FLAT, { bevel: 0.03 });
    f.tube('hull', [[0, 0.1, 0], [0, 2, 0], [0, 4.1, 0]], [0.09, 0.075, 0.06], 14, { tone: [0.16, 0.24, 0.24] });
    f.tube('hull', [[0, 4.5, -0.13], [0, 4.5, 0.13]], 0.46, 36, { tone: [0.16, 0.24, 0.24] });
    for (const k of [0, Math.PI]) f.within([0, 4.5, 0], [0, k, 0], () => {
      f.tube('glow:porchtube', [[0, 0, 0.125], [0, 0, 0.138]], 0.41, 36);
      for (let i = 0; i < 12; i++) f.within([0, 0, 0.141], [0, 0, (i / 12) * TAU], () => f.block('char', [0, 0.355, 0], [i % 3 ? 0.018 : 0.034, i % 3 ? 0.05 : 0.08, 0.006], FLAT, { bevel: 0.001, tone: 0.05 }));
      f.mark('clock', [0, 0, 0.146], { r: 0.38 });
    });
    f.mark('lamp', [0, 4.4, 0.8], { colour: 'porchtube', power: 7, reach: 11, halo: 0.5 });
  },
  // a pine, its boughs held up by ropes from the top of a pole
  pine(f) {
    const { r, jit } = f;
    const spine = [[0, -0.3, 0], [0.1, 0.8, 0.05], [-0.16, 1.7, -0.08], [0.12, 2.6, 0.1], [0, 3.3, 0]];
    f.tube('bark', spine, [0.19, 0.15, 0.12, 0.08, 0.03], 9, { tone: 0.7 });
    const pads = [];
    for (let i = 0; i < 11; i++) {
      const t = 0.32 + (i / 11) * 0.62;
      const a = i * 2.4 + jit(0.3);
      const s = Math.min(3, Math.floor(t * 4));
      const p = mix3(spine[s], spine[s + 1], t * 4 - s);
      const out = mix(1.75, 0.6, (t - 0.3) / 0.65) * (0.85 + 0.25 * r());
      const q = [p[0] + Math.cos(a) * out, p[1] + 0.05, p[2] + Math.sin(a) * out];
      f.tube('bark', [p, [mix(p[0], q[0], 0.5), p[1] + 0.12, mix(p[2], q[2], 0.5)], q], [0.05, 0.035, 0.015], 5, { tone: 0.7 });
      pads.push([q, mix(1.15, 0.7, (t - 0.3) / 0.65)]);
    }
    pads.push([[0, 3.35, 0], 0.8]);
    for (const [[x, y, z], w] of pads) f.stone('hedge', [x, y + 0.06, z], [w, w * 0.34, w * 0.92], [jit(0.08), r() * TAU, jit(0.08)], { n: 6, round: 1, rough: 0.3, tone: [0.5, 0.72, 0.5] });
    // the pole, straw round its top, and the ropes out to every bough
    f.tube('wood', [[0.24, -0.3, -0.1], [0.05, 4.5, 0]], 0.035, 7, { tone: 1.05 });
    f.tube('ochre', [[0.06, 4.24, 0], [0.05, 4.4, 0], [0.05, 4.62, 0]], [0.13, 0.08, 0.03], 9, { tone: [0.62, 0.5, 0.28] });
    for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; const [[x, y, z]] = pads.reduce((m, q) => (Math.abs(Math.atan2(Math.sin(Math.atan2(q[0][2], q[0][0]) - a), Math.cos(Math.atan2(q[0][2], q[0][0]) - a))) < Math.abs(Math.atan2(Math.sin(Math.atan2(m[0][2], m[0][0]) - a), Math.cos(Math.atan2(m[0][2], m[0][0]) - a))) ? q : m)); const far = Math.hypot(x, z) + 0.12; f.tube('ochre', [[0.05, 4.45, 0], [far * Math.cos(a), y + 0.02, far * Math.sin(a)]], 0.007, 3, { cap: false, tone: [0.62, 0.5, 0.28] }); }
  },
  seat: (f) => bench(f),
  // the house over the stairs down to the trains, as they stand where winters are long: glass above a wall, its shutter down
  metro(f) {
    const [w, l, tone] = [2.2, 4.4, [0.86, 0.88, 0.86]];
    box(f, 'concrete', [-w / 2 - 0.06, w / 2 + 0.06], [-0.5, 0.14], [-l / 2 - 0.06, l / 2 + 0.3], { bevel: 0.02, tone: 1.05 });
    for (const k of [-1, 1]) {
      box(f, 'concrete', [k * (w / 2 - 0.16), (k * w) / 2], [0.12, 0.95], [-l / 2, l / 2], { bevel: 0.02, tone });
      f.block('hull', [k * (w / 2 - 0.08), 2.44, 0], [0.12, 0.12, l], FLAT, { bevel: 0.01, tone: 0.75 });
      for (const z of [-l / 2 + 0.05, -0.72, 0.72, l / 2 - 0.05]) f.block('hull', [k * (w / 2 - 0.08), 1.68, z], [0.1, 1.5, 0.1], FLAT, { bevel: 0.01, tone: 0.75 });
      f.within([k * (w / 2 - 0.08), 1.66, 0], [0, k * T, 0], () => { for (const z of [-1.44, 0, 1.44]) f.slab('glasspane', [[z - 0.67, -0.71], [z + 0.67, -0.71], [z + 0.67, 0.72], [z - 0.67, 0.72]], 0.008, { tone: 1, spread: 0 }); });
      for (const [y, z] of [[1.05, l / 2 - 0.5], [0.805, 0], [0.56, -l / 2 + 0.75]]) f.tube('steel', [[k * (w / 2 - 0.27), y - 0.01, z], [k * (w / 2 - 0.13), y - 0.05, z]], 0.011, 6, { tone: 1.3 });
      f.tube('steel', [[k * (w / 2 - 0.27), 1.05, l / 2 - 0.34], [k * (w / 2 - 0.27), 1.05, l / 2 - 0.8], [k * (w / 2 - 0.27), 0.5, -l / 2 + 0.4]], 0.02, 7, { tone: 1.4 });
    }
    box(f, 'concrete', [-w / 2, w / 2], [0.12, 2.5], [-l / 2 - 0.1, -l / 2 + 0.06], { bevel: 0.02, tone });
    // it is dark where the stairs go down
    box(f, 'void', [-w / 2 + 0.34, w / 2 - 0.34], [0.13, 2.4], [-l / 2 + 0.08, l / 2 - 0.34], { bevel: 0.002 });
    for (const k of [-1, 1]) f.block('hull', [k * (w / 2 - 0.19), 1.28, l / 2 - 0.18], [0.08, 2.32, 0.1], FLAT, { bevel: 0.01, tone: 0.7 });
    for (let i = 0; i < 16; i++) f.block('steel', [0, 0.2 + i * 0.14, l / 2 - 0.18], [w - 0.42, 0.132, 0.04], FLAT, { bevel: 0.014, tone: 1.15 });
    f.block('hull', [0, 2.58, 0.1], [w + 0.4, 0.16, l + 0.7], FLAT, { bevel: 0.03, tone: [0.18, 0.26, 0.4] });
    f.block('hull', [0, 2.36, l / 2 - 0.02], [2.12, 0.32, 0.12], FLAT, { bevel: 0.01, tone: 0.6 });
    f.fine(() => {
      f.within([0, 2.36, l / 2 + 0.09], FLAT, () => kanban(f, '地下鉄 塔ヶ原駅', 1.96, 0.28, { lit: true, ink: [0.03, 0.12, 0.5], size: 0.66, deep: 0.03 }));
      f.within([0, 1.36, l / 2 - 0.151], FLAT, () => { f.block('paint', FLAT, [0.62, 0.36, 0.01], [0, 0, -0.03], { bevel: 0.002, tone: [1.1, 1.06, 0.92] }); write(f, '封鎖中', [0, 0.03, 0.007], 0.15, { tone: [0.62, 0.05, 0.04] }); });
    });
    f.mark('lamp', [0, 2.1, l / 2 + 0.6], { colour: 'porchtube', power: 9, reach: 10, halo: 0.6 });
  },
};
// a point on the outline of a square 2w × 2d at height y, u all the way round
function square(u, w, d, y) {
  const s = (((u % 1) + 1) % 1) * 4;
  const [k, t] = [Math.floor(s), 2 * (s % 1) - 1];
  return [[w * t, y, d], [w, y, -d * t], [-w * t, y, -d], [-w, y, d * t]][k];
}

// which part of the park each thing belongs to: the soldiers' left, the middle before the way in, and the right
export const CORNERS = [[-26, 10, 30], [-1, 31.4, 18], [25, 26, 20]];
const partOf = (x, z) => CORNERS.reduce((m, [a, b], i) => (Math.hypot(x - a, z - b) < Math.hypot(x - CORNERS[m][0], z - CORNERS[m][1]) ? i : m), 0);
// one part of it about its own middle; ground(x, z) is about the same
export const parkPart = (n) => (f, ground) => {
  const [mx, mz] = CORNERS[n];
  for (const [what, x, z, turn] of PARK.things) {
    if (partOf(x, z) !== n) continue;
    const [a, b] = [x - mx, z - mz];
    if (what === 'post') { f.within([a, 0, b], FLAT, () => guardpost(f, 0, 0, ground(a, b), 5.2, [16 * Math.sin(turn), ground(a, b), 16 * Math.cos(turn)])); continue; }
    f.within([a, ground(a, b) + KERB * pavedAt(x, z), b], [0, turn, 0], () => MADE[what](f));
  }
  PARK.trees.forEach(([x, z, h], i) => {
    if (partOf(x, z) !== n) return;
    const [a, b] = [x - mx, z - mz];
    f.within([a, ground(a, b) + KERB * pavedAt(x, z), b], [0, i * 2.1, 0], () => zelkova(f, h, i % 3 === 0));
  });
  for (const [x, z, turn] of PARK.fallen) if (partOf(x, z) === n) f.within([x - mx, ground(x - mx, z - mz), z - mz], [0, turn, 0], () => f.block('slab', [0, 0.1, 0], [0.86, 0.13, 0.42], [0.12, 0, 0.17], { bevel: 0.02, tone: GRANITE }));
  // the low wall round it, a cut cap along its top
  for (const pts of PARK.wall) for (let i = 1; i < pts.length; i++) {
    const [p, q] = [pts[i - 1], pts[i]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const m = Math.ceil(l / 1.5);
    const turn = Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
    for (let k = 0; k < m; k++) {
      const [x, z] = [mix(p[0], q[0], (k + 0.5) / m), mix(p[1], q[1], (k + 0.5) / m)];
      if (partOf(x, z) !== n) continue;
      const [a, b] = [x - mx, z - mz];
      const e = 0.5 * (l / m);
      const [y0, y1] = [ground(a - e * Math.cos(turn), b + e * Math.sin(turn)), ground(a + e * Math.cos(turn), b - e * Math.sin(turn))];
      f.within([a, (y0 + y1) / 2, b], [0, turn, Math.atan2(y1 - y0, l / m)], () => {
        f.block('ashlar', [0, 0.06, 0], [l / m + 0.03, 0.8, 0.28], FLAT, { bevel: 0.015, tone: 0.95 });
        f.block('slab', [0, 0.5, 0], [l / m + 0.02, 0.1, 0.4], FLAT, { bevel: 0.018, tone: GRANITE });
      });
    }
  }
};

// the arch over the street up through the shops, its name lit on both its sides
export function arcade(f, w, low = () => 0) {
  const tone = [0.2, 0.34, 0.34];
  for (const k of [-1, 1]) {
    const y = low((k * w) / 2, 0);
    f.block('concrete', [(k * w) / 2, y, 0], [0.62, 0.5, 0.62], FLAT, { bevel: 0.03 });
    for (const [a, b] of [[-0.14, -0.14], [0.14, -0.14], [0.14, 0.14], [-0.14, 0.14]]) f.tube('hull', [[(k * w) / 2 + a, y + 0.2, b], [(k * w) / 2 + a, 6.1, b]], 0.035, 8, { tone });
    for (let i = 0; i < 9; i++) for (const b of [-0.14, 0.14]) f.tube('hull', [[(k * w) / 2 - 0.14 * (i % 2 ? 1 : -1), y + 0.4 + i * 0.62, b], [(k * w) / 2 + 0.14 * (i % 2 ? 1 : -1), y + 1.02 + i * 0.62, b]], 0.016, 5, { tone });
    f.fine(() => { for (const b of [0, Math.PI]) f.within([(k * w) / 2, 3.5, 0], [0, b, 0], () => { f.within([0, 0, 0.2], FLAT, () => kanban(f, '歳末', 0.52, 0.42, { tone: PAINT.red, ink: 1.15, size: 0.66, deep: 0.03 })); }); });
  }
  const arch = (x, y) => y + 0.9 * (1 - (x / (w / 2)) ** 2);
  for (const [y, z] of [[5.1, -0.14], [5.1, 0.14], [6.1, -0.14], [6.1, 0.14]]) f.tube('hull', Array.from({ length: 13 }, (_, i) => { const x = mix(-w / 2, w / 2, i / 12); return [x, y > 6 ? arch(x, y) : y, z]; }), 0.035, 8, { tone });
  for (let i = 0; i <= 10; i++) for (const z of [-0.14, 0.14]) { const x = mix(-w / 2, w / 2, i / 10); if (i % 10) f.tube('hull', [[x, 5.1, z], [x, arch(x, 6.1), z]], 0.018, 5, { tone }); }
  // the bars across its top that carry the lamps
  for (let i = 0; i <= 12; i++) { const x = mix(-w / 2, w / 2, i / 12); f.tube('hull', [[x, arch(x, 6.13), -0.14], [x, arch(x, 6.13), 0.14]], 0.016, 5, { tone }); }
  // round boards with a character on each, and its lamps along the top
  [...'塔ヶ原銀座'].forEach((c, i) => {
    const x = (i - 2) * 1.62;
    for (const b of [0, Math.PI]) f.within([b ? -x : x, 5.98, 0], [0, b, 0], () => {
      f.tube('hull', [[0, 0, 0.14], [0, 0, 0.24]], 0.68, 30, { tone: [0.6, 0.09, 0.06] });
      f.tube('glow:neonsign', [[0, 0, 0.235], [0, 0, 0.247]], 0.6, 30);
      f.fine(() => write(f, c, [0, 0, 0.252], 0.84, { tone: [0.55, 0.04, 0.03] }));
    });
  });
  f.fine(() => { for (let i = 0; i < 12; i++) { const [a, b] = [mix(-w / 2, w / 2, i / 12), mix(-w / 2, w / 2, (i + 1) / 12)]; fairies(f, [a, arch(a, 6.17), 0], [b, arch(b, 6.17), 0], 0.02, { gap: 0.24, size: 0.05, from: i }); } });
  for (const k of [-1, 1]) f.mark('lamp', [0, 5.6, k * 1.1], { colour: 'porchtube', power: 14, reach: 15, halo: 0.7 });
}

// the pavements about (mx, mz): kerbstones to the road, square flags, a line of yellow studs to follow by foot, trodden snow over most of it
export const pavements = ([mx, mz]) => (f, ground) => {
  for (const [a, b, n, w] of PAVED) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const at = (s, v, up = 0) => { const [x, z] = [a[0] + ux * s + n[0] * v - mx, a[1] + uz * s + n[1] * v - mz]; return [x, ground(x, z) + up, z]; };
    const m = Math.max(2, Math.round(l / 0.5));
    // which way round its faces look up
    const flip = ux * n[1] - uz * n[0] < 0;
    // square flags of pale concrete on a dark bed, no two quite alike
    const n2 = Math.round(w / 0.48);
    f.sheet('concrete', (u, v) => at(u * l, v * w, KERB - 0.012), m, n2, { w: l, d: w, flip, tone: 0.34, spread: 0 });
    for (let i = 0; i < m; i++) for (let j = 0; j < n2; j++) f.sheet('concrete', (u, v) => at(((i + 0.5) * l) / m + (u - 0.5) * (l / m - 0.014), ((j + 0.5) * w) / n2 + (v - 0.5) * (w / n2 - 0.014), KERB), 1, 1, { w: l / m, d: w / n2, flip, tone: ((i + j) % 2 ? 1.04 : 0.9) * (0.9 + 0.2 * f.r()), spread: 0 });
    f.sheet('concrete', (u, v) => at(u * l, w + 0.02 - 0.02 * v, mix(-0.3, KERB + 0.012, v)), m, 1, { w: l, d: 0.4, flip: !flip, both: true, tone: 1.05, spread: 0 });
    f.sheet('concrete', (u, v) => at(u * l, w - 0.16 * v, KERB + 0.012), m, 1, { w: l, d: 0.16, flip: !flip, both: true, tone: 1.05, spread: 0 });
    for (const s of [0, l]) f.sheet('concrete', (u, v) => at(s, u * w, mix(-0.3, KERB, v)), 3, 1, { w, d: 0.4, both: true, tone: 1.05, spread: 0 });
    if (w > 2.4) f.sheet('hull', (u, v) => at(u * l, w - 0.95 + (v - 0.5) * 0.3, KERB + 0.008), m, 1, { w: l, d: 0.3, flip, tone: [1.15, 0.78, 0.06], spread: 0 });
    // snow trodden thin along the middle, thicker at its sides, gone in patches
    const seed = a[0] * 0.37 + a[1] * 0.71;
    const lies = (s, v) => 0.1 * (f.lump(s * 0.42 + seed, v * 0.6) - 0.52) + 0.05 * (f.lump(s * 1.7 + seed, v * 1.9) - 0.5) + 0.075 * Math.min(1, Math.abs(v - w * 0.55) / (w * 0.5)) ** 2 - 0.03;
    f.sheet('snow', (u, v) => { const [s, q] = [u * l, 0.02 + v * (w - 0.03)]; const edge = Math.min(1, Math.min(s, l - s) / 0.5, (w - q) / 0.12); return at(s, q, KERB + 0.014 + Math.max(-0.05, lies(s, q)) * edge - 0.03 * (1 - edge)); }, Math.round(l / 0.42), Math.round(w / 0.24), { w: l, d: w, flip, tone: SNOW, spread: 0 });
  }
};
