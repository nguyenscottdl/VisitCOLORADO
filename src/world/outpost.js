// The soldiers' research camp before the Stacks' lift: arched tents you can walk through, a washing tunnel, two labs in containers, floodlights, drums, hazard fences and what was left on the day they went

import { LABCAMP, TENT, TUNNEL, LAB } from './campplan.js';
import { crt, keys } from './serverlab.js';
import { tripod } from './dump.js';
import { furnish } from './interiors.js';
import { parked, barrier } from './vehicles.js';
import { sandbags, covered, jerrycan, drumOf, duckboards } from './supplies.js';
import { write } from './kanji.js';
import { drift, tubes, wire } from './works.js';

const FLAT = [0, 0, 0];
const T = Math.PI / 2;
const mix = (a, b, t) => a + (b - a) * t;
const WHITE = [0.8, 0.82, 0.8];
const OLIVE = [0.34, 0.38, 0.24];
const FILM = [1.15, 0.98, 0.84];
const YELLOW = [0.68, 0.5, 0.07];

// the round of an arched tent's roof at u along it, 0..1: [across, up], straight sides to a third of its height
const arch = (w, h, u) => {
  const s = 2 * u - 1;
  const side = 0.2;
  const k = Math.abs(s) > 1 - side ? 1 : Math.sin((s / (1 - side)) * T);
  const up = Math.abs(s) > 1 - side ? (0.36 * h * (1 - Math.abs(s))) / side : 0.36 * h + 0.64 * h * Math.cos((s / (1 - side)) * T) ** 0.9;
  return [Math.sign(s) * Math.abs(k) * (w / 2), up];
};
// cloth over hoops, seen from both sides; skip(u, v) tears holes in it
function skin(f, w, l, h, tone, { skip = () => false, slack = 0.05, kind = 'cloth' } = {}) {
  const seed = f.r() * 9;
  const n = Math.round(l / 1.5);
  const at = (u, v, inner) => {
    const [x, y] = arch(w, h, u);
    const sag = slack * Math.sin(v * n * Math.PI) ** 2 * Math.min(1, y);
    const k = 1 - (sag + (inner ? 0.02 : 0)) / (w / 2);
    return [x * k, y * k + 0.012 * Math.sin(u * 40 + seed) * Math.sin(v * 31), (v - 0.5) * l];
  };
  for (const flip of [false, true]) f.sheet(kind, (u, v) => at(u, v, flip), 34, n * 4, { w: w * 1.9, d: l, tone: flip ? tone.map((c) => c * 0.8) : tone, flip: !flip, skip });
}
const hoops = (f, w, l, h, step = 1.5) => {
  const n = Math.round(l / step);
  for (let i = 0; i <= n; i++) f.tube('steel', Array.from({ length: 17 }, (_, j) => [...arch(w - 0.07, h - 0.05, j / 16), -l / 2 + (i * l) / n]), 0.028, 7, { tone: 1.1 });
  for (const u of [0.2, 0.5, 0.8]) { const [x, y] = arch(w - 0.1, h - 0.07, u); f.tube('steel', [[x, y, -l / 2], [x, y, l / 2]], 0.02, 6, { tone: 1.1 }); }
};
// an end wall of the same cloth with a doorway a wide in it
function endWall(f, w, h, z, tone, a = 0, face = 1) {
  const n = 22;
  for (const flip of [false, true]) f.sheet('cloth', (u, v) => {
    const [x, y] = arch(w - 0.04, h - 0.03, u);
    return [x, y * v, z + 0.02 * Math.sin(u * 50) * v + (flip ? -0.012 : 0) * face];
  }, n * 2, 12, { w, d: h, tone: flip ? tone.map((c) => c * 0.8) : tone, flip: face > 0 ? !flip : flip, skip: (u, v) => { const [x, y] = arch(w, h, u); return a > 0 && Math.abs(x) < a / 2 && y * v < 2.05; } });
  if (a) for (const s of [-1, 1]) f.tube('steel', [[s * a / 2, 0, z], [s * a / 2, 2.05, z], [0, 2.08, z]], 0.024, 7, { tone: 1.1 });
}
// strips of clear sheet hanging in a doorway, some torn off, pushed aside in the middle
function strips(f, a, h, z) {
  const n = Math.round(a / 0.17);
  for (let i = 0; i < n; i++) {
    const u = -a / 2 + ((i + 0.5) * a) / n;
    const long = Math.abs(u) < 0.42 ? 0.35 + 0.3 * f.r() : f.r() < 0.2 ? 0.7 : h - 0.1;
    for (const flip of [false, true]) f.sheet('ice', (p, q) => [u + (p - 0.5) * 0.15, h - q * long, z + 0.03 * Math.sin(q * 5 + i) + 0.01 * (i % 2)], 1, 6, { w: 0.15, d: long, tone: FILM, flip });
  }
}
// black and yellow stripes along a board
function hazard(f, a, b, y, z, high = 0.16) {
  const n = Math.round((b - a) / 0.22);
  for (let i = 0; i < n; i++) f.block('hull', [mix(a, b, (i + 0.5) / n), y, z], [(b - a) / n + 0.003, high, 0.02], FLAT, { bevel: 0.003, tone: i % 2 ? YELLOW : 0.12 });
}
const paper = (f, p, n, spread = 0.3) => { for (let i = 0; i < n; i++) f.within([p[0] + f.jit(spread), p[1] + 0.003 * i, p[2] + f.jit(spread * 0.5)], [-T, 0, f.r() * 6], () => f.flat('hull', [[-0.1, -0.15], [0.1, -0.15], [0.1, 0.15], [-0.1, 0.15]], { tone: 0.95 })); };

// a steel lab table l long with what stands on it: 'glass', 'screens' or 'kit'
function bench(f, l, what) {
  const { r, jit } = f;
  f.block('steel', [0, 0.84, 0], [l, 0.05, 0.74], FLAT, { bevel: 0.012, tone: 0.95 });
  for (const x of [-l / 2 + 0.08, 0, l / 2 - 0.08]) for (const z of [-0.3, 0.3]) f.plank('steel', [x, 0, z], [x, 0.82, z], 0.05, 0.05, { n: [0, 0, 1], tone: 0.8 });
  f.block('steel', [0, 0.24, 0], [l - 0.2, 0.03, 0.62], FLAT, { bevel: 0.008, tone: 0.8 });
  for (let x = -l / 2 + 0.4; x < l / 2 - 0.3; x += 0.62) if (r() < 0.75) f.block('hull', [x, 0.42, jit(0.05)], [0.48, 0.32, 0.42], [0, jit(0.08), 0], { bevel: 0.03, tone: r() < 0.5 ? OLIVE : [0.55, 0.55, 0.5] });
  let x = -l / 2 + 0.4;
  while (x < l / 2 - 0.3) {
    const s = r();
    if (what === 'screens' ? s < 0.62 : s < 0.22) {
      f.within([x, 0.868, -0.08], [0, jit(0.25), 0], () => crt(f, FLAT, 0, 0.74, r() < 0.55 ? (r() < 0.5 ? 'screen' : 'log') : 'dead'));
      if (r() < 0.6) keys(f, [x, 0.868, 0.24], jit(0.2));
      x += 0.72;
    } else if (s < 0.5) {
      // glass jars, a splinter of black stone in each
      for (let i = 0; i < 3; i++) {
        const [a, b] = [x + i * 0.15 - 0.15, jit(0.14)];
        f.tube('ice', [[a, 0.866, b], [a, 0.88, b], [a, 1.06, b], [a, 1.08, b]], [0.05, 0.06, 0.06, 0.045], 10, { tone: 0.9 });
        f.tube('iron', [[a, 1.08, b], [a, 1.11, b]], 0.05, 10, { tone: 1.6 });
        f.block('obsidian', [a, 0.94, b], [0.045, 0.09, 0.045], [jit(1), jit(1), jit(1)], { bevel: 0.01 });
      }
      x += 0.55;
    } else if (s < 0.68) {
      // a microscope
      f.within([x, 0.866, 0], [0, jit(0.5), 0], () => {
        f.block('iron', [0, 0.02, 0], [0.18, 0.04, 0.22], FLAT, { bevel: 0.01, tone: 1.4 });
        f.plank('iron', [0, 0.03, -0.08], [0, 0.3, -0.08], 0.05, 0.05, { n: [0, 0, 1], tone: 1.6 });
        f.tube('steel', [[0, 0.12, 0.03], [0, 0.26, 0], [0, 0.4, -0.05]], [0.02, 0.028, 0.024], 9);
        f.block('steel', [0, 0.1, 0.02], [0.12, 0.012, 0.12], FLAT, { bevel: 0.003 });
      });
      x += 0.42;
    } else if (s < 0.82) {
      // a centrifuge with its lid up
      f.block('hull', [x, 0.98, 0], [0.4, 0.22, 0.4], FLAT, { bevel: 0.05, tone: [0.62, 0.64, 0.6] });
      f.tube('void', [[x, 1.085, 0], [x, 1.096, 0]], 0.15, 16);
      f.within([x, 1.09, -0.19], [-1.1, 0, 0], () => f.tube('hull', [[0, 0.02, 0.18], [0, 0.06, 0.18]], 0.17, 16, { tone: [0.5, 0.52, 0.5] }));
      x += 0.56;
    } else {
      paper(f, [x, 0.868, 0.05], 5, 0.14);
      x += 0.4;
    }
  }
}

const THINGS = {
  // an arched tent, open at one end: benches down both sides of one, beds behind curtains in the other
  tent(f, g, n) {
    const { r, jit } = f;
    const { w, l, h, door } = TENT;
    const ward = n > 1;
    const tone = ward ? WHITE : [0.62, 0.66, 0.6];
    hoops(f, w, l, h);
    skin(f, w, l, h, tone, { skip: (u, v) => (ward ? Math.hypot((u - 0.72) * 5, (v - 0.3) * 4) < 0.42 + 0.07 * Math.sin(u * 60 + v * 33) : false) });
    endWall(f, w, h, l / 2, tone, door, 1);
    endWall(f, w, h, -l / 2, tone, 0, -1);
    strips(f, door, 2.04, l / 2 - 0.05);
    // a band of warning colour over the door, and a hose of warm air in at the back
    hazard(f, -door / 2, door / 2, 2.2, l / 2 + 0.03);
    f.within([-w / 2 + 0.7, 1.45, l / 2 + 0.03], FLAT, () => write(f, ward ? '病棟' : '第九', [0.3, 0.17, 0.004], 0.42, { gap: 1.2, tone: [0.46, 0.07, 0.05] }));
    f.tube('cloth', [[-w / 2 - 0.6, 0.35, -l / 2 + 1], [-w / 2 - 0.2, 0.5, -l / 2 + 1], [-w / 2 + 0.3, 0.5, -l / 2 + 1]], 0.26, 12, { tone: YELLOW });
    // guy ropes to their pegs
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const z = -l / 2 + 0.2 + (i * (l - 0.4)) / 3;
      const [x, y] = arch(w, h, s > 0 ? 0.8 : 0.2);
      wire(f, [x, y, z], [s * (w / 2 + 1), 0.04, z + jit(0.2)], 0.02, 0.009, 'dark');
      f.tube('iron', [[s * (w / 2 + 1), -0.25, z], [s * (w / 2 + 1.06), 0.14, z]], 0.014, 5);
    }
    // a floor of boards
    for (let i = 0; i < 9; i++) f.plank('wood', [-w / 2 + 0.36 + (i * (w - 0.72)) / 8, 0.045, -l / 2 + 0.1], [-w / 2 + 0.36 + (i * (w - 0.72)) / 8, 0.045, l / 2 - 0.05], (w - 0.72) / 8 - 0.02, 0.04, { tone: 0.62 + jit(0.08) });
    // two rows of tubes hung from the ridge pole
    f.tube('steel', [[0, h - 0.05, -l / 2 + 0.05], [0, h - 0.05, l / 2 - 0.05]], 0.02, 7);
    for (const z of [-l / 4, l / 4]) for (const s of [-0.5, 0.5]) f.tube('steel', [[0, h - 0.32, z + s], [0, h - 0.05, z + s]], 0.008, 5);
    for (const z of [-l / 4, l / 4]) f.within([0, h - 0.32, z], [T, 0, T], () => tubes(f, FLAT, FLAT, 1.5, z < 0 ? { power: 13, reach: 11 } : { dead: true }));
    f.fine(() => {
      const in_ = w / 2 - 0.62;
      if (!ward) {
        for (const s of [-1, 1]) f.within([s * in_, 0.06, -0.5], [0, -s * T, 0], () => bench(f, l - 2.4, s > 0 ? 'screens' : 'glass'));
        for (const [x, z, t] of [[-0.9, -1.6, 0.6], [1, 1, 2.2], [0.8, -2.6, -0.4]]) stool(f, x, z, t, r() < 0.4);
        // the plan of the monolith on the back wall
        f.within([0, 1.5, -l / 2 + 0.16], FLAT, () => {
          f.block('hull', [0, 0, 0], [2.1, 1.3, 0.03], FLAT, { bevel: 0.008, tone: [0.7, 0.68, 0.56] });
          for (const s of [-0.95, 0.95]) f.plank('wood', [s, -1.47, -0.03], [s, 0.66, -0.03], 0.07, 0.04, { n: [0, 0, 1], tone: 0.7 });
          for (let i = 0; i < 26; i++) {
            const [a, b] = [i * 0.36, 0.1 + 0.018 * i];
            f.plank('paint', [b * Math.cos(a), b * Math.sin(a), 0.018], [(b + 0.02) * Math.cos(a + 0.34), (b + 0.02) * Math.sin(a + 0.34), 0.018], 0.012, 0.003, { n: [0, 0, 1], tone: i % 5 ? [0.1, 0.12, 0.16] : [0.5, 0.06, 0.05] });
          }
        });
        paper(f, [0.2, 0.07, 1.6], 7, 1);
      } else {
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
          const z = -2.9 + i * 2.35;
          f.within([s * in_, 0.06, z], FLAT, () => furnish(f, 'cot', { white: true }));
          drip(f, [s * (in_ - 0.62), 0.06, z - 0.9]);
          // a curtain on its rail between the beds, some of it torn down
          if (i < 2) curtain(f, s * 1.45, s * (w / 2 - 0.3), z + 1.2, r() < 0.3 ? 0.9 : 1.75);
        }
        f.within([-0.2, 0.06, -l / 2 + 0.6], FLAT, () => furnish(f, 'cabinet', { loot: 0.4 }));
        paper(f, [0, 0.07, 1], 6, 0.9);
      }
    });
    for (const s of [-1, 1]) drift(f, [s * (w / 2 + 0.25), -0.04, jit(1)], 1.6, l * 0.9, 0.55, 0);
    f.within([0, h - 0.06, 0], FLAT, () => f.mantle(FLAT, w * 0.5, l * 0.96, 0.24, FLAT, { nu: 14, nv: 26, over: 0.2, sharp: 2.4 }));
    drift(f, [0.8, -0.05, l / 2 + 0.5], 2.4, 1.6, 0.2, 0.2);
  },
  // the way in: clear sheet over hoops, showers to walk under, a trough for your boots
  tunnel(f) {
    const { r } = f;
    const { w, l, h } = TUNNEL;
    hoops(f, w, l, h, 1.1);
    skin(f, w, l, h, FILM, { kind: 'ice', slack: 0.07, skip: (u, v) => Math.hypot((u - 0.25) * 3, (v - 0.72) * 4) < 0.5 + 0.1 * Math.sin(u * 50) || (u > 0.55 && u < 0.98 && v > 0.12 && v < 0.24 + 0.05 * Math.sin(u * 30)) });
    for (const z of [-l / 2, l / 2]) {
      strips(f, w - 0.5, h - 0.28, z);
      for (const s of [-1, 1]) f.plank('steel', [s * (w / 2 - 0.12), -0.1, z], [s * (w / 2 - 0.12), 1.9, z], 0.09, 0.07, { n: [0, 0, 1], tone: 0.9 });
      hazard(f, -w / 2 + 0.55, w / 2 - 0.55, h - 0.14, z + Math.sign(z) * 0.05, 0.18);
    }
    // the shower frames
    for (const z of [-1.2, 0.9]) {
      const pts = [[-0.98, 0, z], [-0.98, 1.72, z], [-0.6, 2, z], [0.6, 2, z], [0.98, 1.72, z], [0.98, 0, z]];
      f.tube('steel', pts, 0.026, 8, { tone: 1.3 });
      for (const x of [-0.5, 0, 0.5]) f.tube('brass', [[x, 2, z], [x, 1.94, z], [x, 1.9, z]], [0.014, 0.02, 0.045], 10);
      for (const s of [-1, 1]) for (const y of [0.6, 1.1, 1.55]) f.tube('brass', [[s * 0.98, y, z], [s * 0.92, y, z]], [0.012, 0.032], 8);
    }
    f.tube('rubber', [[-0.98, 0.1, 0.9], [-1.5, 0.05, 1.3], [-2, 0.03, 1.1], [-2.6, 0.05, 1.5]], 0.035, 6, { tone: 2 });
    for (let i = 0; i < 12; i++) f.plank('steel', [-0.95, 0.05, -l / 2 + 0.3 + i * 0.54], [0.95, 0.05, -l / 2 + 0.3 + i * 0.54], 0.46, 0.03, { tone: 0.8 });
    f.block('hull', [0, 0.1, l / 2 - 0.5], [1.5, 0.1, 0.7], FLAT, { bevel: 0.02, tone: YELLOW });
    f.block('ice', [0, 0.142, l / 2 - 0.5], [1.36, 0.03, 0.56], FLAT, { bevel: 0.01 });
    f.tube('steel', [[0, h - 0.05, -l / 2 + 0.05], [0, h - 0.05, l / 2 - 0.05]], 0.016, 7);
    for (const s of [-0.7, 0.3]) f.tube('steel', [[0, h - 0.24, s], [0, h - 0.05, s]], 0.008, 5);
    f.within([0, h - 0.24, -0.2], [T, 0, T], () => tubes(f, FLAT, FLAT, 1.3, { power: 9, reach: 9 }));
    f.mantle([0, h - 0.05, 0.4], w * 0.5, l * 0.7, 0.13, FLAT, { nu: 10, nv: 20, over: 0.12, sharp: 2.4 });
    for (const s of [-1, 1]) drift(f, [s * (w / 2 + 0.2), -0.05, f.jit(1)], 1.2, l * (0.6 + 0.2 * r()), 0.36, 0);
  },
  // a lab in a steel container; the second has its doors open
  lab(f, g, n) {
    const { r, jit } = f;
    const { w, d, h } = LAB;
    const open = n > 1;
    const tone = open ? [0.62, 0.63, 0.6] : [0.36, 0.4, 0.28];
    const y0 = 0.16;
    for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) for (const z of [-d / 2 + 0.2, d / 2 - 0.2]) f.block('concrete', [x, 0, z], [0.5, 0.36, 0.4], FLAT, { bevel: 0.03 });
    f.block('steel', [0, y0 + 0.06, 0], [w, 0.12, d], FLAT, { bevel: 0.015, tone: 0.6 });
    f.block('hull', [0, y0 + h - 0.03, 0], [w, 0.07, d], FLAT, { bevel: 0.012, tone });
    // walls folded like a container's
    const side = (len, at, turn, holes = []) => f.within(at, [0, turn, 0], () => {
      for (let x = -len / 2 + 0.08; x < len / 2 - 0.1; x += 0.24) {
        const c = x + 0.12;
        const cut = holes.find(([a, b]) => c > a && c < b);
        for (const [a, b] of cut ? [[0.12, cut[2]], [cut[3], h - 0.05]] : [[0.12, h - 0.05]]) (f.plank('hull', [c - 0.05, y0 + a, 0.02], [c - 0.05, y0 + b, 0.02], 0.13, 0.03, { n: [0, 0, 1], tone }), f.plank('hull', [c + 0.07, y0 + a, -0.015], [c + 0.07, y0 + b, -0.015], 0.14, 0.03, { n: [0, 0, 1], tone: tone.map((v) => v * 0.8) }));
      }
      f.block('hull', [0, y0 + h / 2, -0.05], [len, 0.01, 0.01], FLAT, { bevel: 0.001, tone });
      for (const [a, b, lo, hi] of holes) {
        for (const y of [lo, hi]) f.plank('steel', [a - 0.03, y0 + y, 0.03], [b + 0.03, y0 + y, 0.03], 0.07, 0.08, { n: [0, 0, 1], tone: 0.7 });
        for (const x of [a, b]) f.plank('steel', [x, y0 + lo, 0.03], [x, y0 + hi, 0.03], 0.07, 0.08, { n: [0, 0, 1], tone: 0.7 });
        if (!open) f.within([0, y0, 0.0], FLAT, () => f.pane('dead', [[a, lo], [b, lo], [b, hi], [a, hi]]));
      }
    });
    side(w, [0, 0, d / 2 - 0.03], 0, [[-1.6, -0.7, 1.15, 1.95], [0.5, 1.4, 1.15, 1.95]]);
    side(w, [0, 0, -d / 2 + 0.03], Math.PI);
    side(d, [w / 2 - 0.03, 0, 0], T);
    if (!open) side(d, [-w / 2 + 0.03, 0, 0], -T);
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) f.plank('steel', [x, y0, z], [x, y0 + h, z], 0.13, 0.13, { n: [0, 0, 1], tone: 0.7 });
    for (const y of [0.06, h - 0.05]) for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) f.plank('steel', [-w / 2, y0 + y, z], [w / 2, y0 + y, z], 0.14, 0.12, { n: [0, 0, 1], tone: 0.7 });
    // its air plant and its aerial on the roof, a pipe down its side
    f.block('hull', [w / 2 - 1.3, y0 + h + 0.32, 0], [1.3, 0.62, 1], FLAT, { bevel: 0.03, tone: [0.55, 0.56, 0.52] });
    for (const x of [-0.32, 0.32]) f.tube('void', [[w / 2 - 1.3 + x, y0 + h + 0.635, 0], [w / 2 - 1.3 + x, y0 + h + 0.642, 0]], 0.24, 16);
    f.tube('steel', [[w / 2 - 1.3, y0 + h + 0.3, 0.5], [w / 2 - 1.3, y0 + h + 0.3, d / 2 + 0.16], [w / 2 - 1.3, 0.1, d / 2 + 0.16]], 0.07, 9, { tone: 0.9 });
    f.tube('steel', [[-w / 2 + 0.4, y0 + h, -d / 2 + 0.3], [-w / 2 + 0.4, y0 + h + 2.3, -d / 2 + 0.3]], 0.02, 6);
    f.mantle([-0.9, y0 + h, 0], w - 1.9, d - 0.06, 0.24, FLAT, { sharp: 5 });
    f.mantle([w / 2 - 1.3, y0 + h + 0.64, 0], 1.26, 0.96, 0.14, FLAT, { sharp: 4 });
    f.icicles([-w / 2 + 0.2, y0 + h - 0.1, d / 2 + 0.05], [w / 2 - 0.2, y0 + h - 0.1, d / 2 + 0.05], 18, 0.6);
    f.within([-2.7, y0 + 0.75, d / 2 + 0.045], FLAT, () => write(f, open ? '第二' : '第一', [0.35, 0.15, 0.004], 0.4, { gap: 1.2, tone: [0.46, 0.07, 0.05] }));
    if (!open) {
      // shut in haste: a chain through its doors
      for (const s of [-1, 1]) f.within([-w / 2 - 0.02, 0, 0], [0, -T, 0], () => f.tube('steel', [[s * 0.2, y0 + 0.2, 0.05], [s * 0.2, y0 + h - 0.2, 0.05]], 0.022, 6));
      wire(f, [-w / 2 - 0.08, 1.3, -0.2], [-w / 2 - 0.08, 1.3, 0.2], 0.14, 0.02, 'iron');
      return drift(f, [0.3, -0.04, d / 2 + 0.4], w * 0.9, 1.4, 0.4, 0);
    }
    // doors swung wide, a step, then a bench along the back and lamps over it
    for (const s of [-1, 1]) f.within([-w / 2, y0, s * (d / 2 - 0.05)], [0, s * 2.1, 0], () => {
      f.within([0.02, 0, -s * 0.58], [0, -T, 0], () => f.block('hull', [0, h / 2, 0], [1.14, h - 0.16, 0.06], FLAT, { bevel: 0.012, tone }));
      f.tube('steel', [[-0.06, 0.2, -s * 0.8], [-0.06, h - 0.2, -s * 0.8]], 0.02, 6);
    });
    f.block('steel', [-w / 2 - 0.35, 0.09, 0], [0.6, 0.16, 1.4], FLAT, { bevel: 0.015, tone: 0.7 });
    f.within([0.5, y0 + 0.12, -d / 2 + 0.45], FLAT, () => bench(f, w - 1.3, 'screens'));
    f.within([w / 2 - 0.5, y0 + 0.12, 0.5], [0, -T, 0], () => furnish(f, 'rack19', { n: 1 }));
    stool(f, 0.9, 0.4, 1.2, true, y0 + 0.12);
    stool(f, -0.6, 0.3, 0.4, false, y0 + 0.12);
    for (const x of [-0.4, 0.8]) f.tube('steel', [[x, y0 + h - 0.2, 0.2], [x, y0 + h, 0.2]], 0.008, 5);
    f.within([0.2, y0 + h - 0.2, 0.2], [T, 0, 0], () => tubes(f, FLAT, FLAT, 1.5, { power: 9, reach: 8 }));
    for (let i = 0; i < 3; i++) f.tube('rubber', [[w / 2 - 0.2, 0.7 + 0.1 * i, d / 2], [w / 2 + 0.3 + jit(0.1), 0.3, d / 2 + 0.2], [w / 2 + 0.7, 0.04, d / 2 + 1 + 0.2 * i], [w / 2 - 0.5 + 0.1 * i, 0.04, d / 2 + 2.2]], 0.025, 5, { cap: false });
    if (r() < 2) drift(f, [0.8, -0.04, d / 2 + 0.35], w * 0.6, 1.1, 0.3, 0);
  },
  generator(f) {
    f.within([0, 0.3, 0], FLAT, () => furnish(f, 'generator', {}));
    for (const x of [-0.8, 0.8]) f.tube('rubber', [[x, 0.3, -0.62], [x, 0.3, -0.42]], 0.3, 16);
    for (const x of [-0.8, 0.8]) f.tube('rubber', [[x, 0.3, 0.42], [x, 0.3, 0.62]], 0.3, 16);
    f.plank('steel', [-1.1, 0.32, 0], [1.1, 0.32, 0], 0.7, 0.08, { tone: 0.7 });
    f.plank('steel', [1, 0.32, 0], [1.9, 0.12, 0], 0.09, 0.09, { tone: 0.7 });
    for (const [x, z, t] of [[-1.5, 0.3, 0.3], [-1.55, -0.05, 1.2], [-1.5, -0.4, 0.1]]) jerrycan(f, [x, 0, z], t);
    f.mantle([0, 1.32, 0], 1.7, 0.8, 0.12, FLAT, { nu: 10, nv: 6 });
  },
  // yellow drums, some on their side, one split
  drums(f) {
    const { r, jit } = f;
    for (const [x, z] of [[-0.75, -0.4], [-0.1, -0.42], [0.55, -0.38], [-0.42, 0.16], [0.24, 0.2]]) {
      drumOf(f, [x + jit(0.03), 0, z + jit(0.03)], r() * 6, { tone: YELLOW });
      for (const y of [0.52]) f.within([x, y, z], [0, jit(0.5), 0], () => { for (let i = 0; i < 3; i++) f.within([0, 0, 0.292], [0, 0, i * 2.094], () => f.plank('paint', [0, 0.03, 0.004], [0, 0.1, 0.004], 0.08, 0.004, { n: [0, 0, 1], tone: 0.1 })); });
    }
    drumOf(f, [0.95, 0, 0.45], 0.5, { tone: YELLOW, lying: true });
    f.within([-0.42, 0.9, 0.16], FLAT, () => f.mantle(FLAT, 0.5, 0.5, 0.1, FLAT, { nu: 6, nv: 6 }));
    for (let i = 0; i < 5; i++) f.mantle([[-0.75, -0.1, 0.55, 0.24, -0.42][i], 0.89, [-0.4, -0.42, -0.38, 0.2, 0.16][i]], 0.52, 0.52, 0.08, FLAT, { nu: 6, nv: 6, sharp: 3 });
  },
  // cases of instruments, one open with its foam showing
  cases(f) {
    const { jit } = f;
    const one = (x, y, z, t, [w, h, d], tone) => f.within([x, y, z], [0, t, 0], () => {
      f.block('hull', [0, h / 2, 0], [w, h, d], FLAT, { bevel: 0.03, tone });
      f.block('hull', [0, h * 0.62, 0], [w + 0.02, 0.03, d + 0.02], FLAT, { bevel: 0.006, tone: 0.2 });
      for (const s of [-0.3, 0.3]) f.block('steel', [s * w, h * 0.6, d / 2 + 0.012], [0.07, 0.09, 0.025], FLAT, { bevel: 0.005 });
      f.tube('rubber', [[-0.1, h * 0.36, d / 2 + 0.01], [-0.09, h * 0.36, d / 2 + 0.05], [0.09, h * 0.36, d / 2 + 0.05], [0.1, h * 0.36, d / 2 + 0.01]], 0.011, 6);
    });
    one(-0.42, 0, 0, jit(0.06), [0.9, 0.44, 0.6], OLIVE);
    one(-0.38, 0.44, 0.02, 0.12, [0.72, 0.36, 0.5], [0.5, 0.5, 0.45]);
    one(0.42, 0, -0.1, -0.16, [0.6, 0.3, 0.44], [0.16, 0.17, 0.18]);
    f.within([0.5, 0, 0.32], [0, 0.3, 0], () => {
      f.block('hull', [0, 0.13, 0], [0.7, 0.26, 0.42], FLAT, { bevel: 0.02, tone: OLIVE });
      f.block('void', [0, 0.262, 0], [0.62, 0.008, 0.34], FLAT, { bevel: 0.002 });
      f.within([0, 0.27, -0.2], [-1.9, 0, 0], () => f.block('hull', [0, 0.02, 0.2], [0.7, 0.06, 0.42], FLAT, { bevel: 0.02, tone: OLIVE }));
      for (const x of [-0.18, 0.14]) f.tube('brass', [[x, 0.25, 0], [x, 0.3, 0]], 0.05, 10);
    });
  },
  load(f) {
    covered(f, FLAT, 0, [1.35, 1.1, 1.05 + f.jit(0.2)]);
  },
  // lamps on a mast over a small trailer; the first one still burns
  flood(f, g, n) {
    const lit = n !== 1;
    f.block('hull', [0, 0.52, 0], [1.5, 0.56, 0.86], FLAT, { bevel: 0.05, tone: YELLOW });
    f.block('hull', [0, 0.52, 0.44], [1.2, 0.34, 0.02], FLAT, { bevel: 0.01, tone: 0.2 });
    for (const s of [-1, 1]) f.tube('rubber', [[0.1, 0.28, s * 0.44], [0.1, 0.28, s * 0.6]], 0.28, 16);
    for (const s of [-1, 1]) for (const q of [-1, 1]) f.tube('steel', [[s * 0.62, 0.34, q * 0.4], [s * 0.95, 0.3, q * 0.66], [s * 0.95, -0.02, q * 0.66]], 0.025, 6, { tone: 0.9 });
    const y = 5.6;
    f.tube('steel', [[-0.4, 0.7, 0], [-0.4, 3, 0]], 0.055, 9, { tone: 1.1 });
    f.tube('steel', [[-0.4, 2.8, 0], [-0.4, y, 0]], 0.036, 9, { tone: 1.3 });
    f.block('steel', [-0.4, y, 0.02], [1.5, 0.07, 0.07], FLAT, { bevel: 0.012 });
    for (const x of [-0.98, -0.6, -0.2, 0.18]) f.within([x, y + 0.02, 0.06], [0.5, 0, 0], () => {
      f.block('armour', [0, 0.12, 0.02], [0.32, 0.26, 0.14], FLAT, { bevel: 0.03, tone: 0.5 });
      f.block(lit && x !== -0.2 ? 'glow:tube' : 'glow:dead', [0, 0.12, 0.096], [0.26, 0.2, 0.012], FLAT, { bevel: 0.004 });
    });
    if (lit) (f.mark('light', [-0.4, y - 0.3, 1.1], { colour: 'tube', power: 24, reach: 20 }), f.mark('beam', [-0.4, y + 0.1, 0.2], { colour: 'tube', aim: [0, -0.62, 1], strength: 0.45, long: 9, wide: 3.2 }));
    f.tube('rubber', [[-0.4, y, -0.04], [-0.33, 3.4, -0.07], [-0.36, 0.8, -0.1]], 0.012, 5, { cap: false });
    f.mantle([0.1, 0.8, 0], 1.1, 0.8, 0.12, FLAT, { nu: 8, nv: 6 });
  },
  sandbags(f, g, n, w) {
    sandbags(f, [[-w / 2, 0], [w / 2, 0]], 4);
  },
  barrier(f) {
    barrier(f, 0, 0, 0, 2.2);
  },
  // three zipped bags in a row, and one empty one
  bodies(f) {
    const { jit } = f;
    for (const [i, x] of [-1, -0.2, 0.6].entries()) f.within([x, 0, jit(0.08)], [0, jit(0.06), 0], () => {
      const seed = i * 3.7;
      f.sheet('cloth', (u, v) => {
        const [a, b] = [2 * u - 1, 2 * v - 1];
        const lump = 0.2 * Math.exp(-(((b + 0.72) / 0.18) ** 2)) + 0.24 * Math.exp(-(((b + 0.25) / 0.34) ** 2)) + 0.15 * Math.exp(-(((b - 0.55) / 0.4) ** 2));
        return [a * (0.33 - 0.07 * b * b), -0.03 + (0.05 + lump) * (1 - a * a) ** 0.55 + 0.012 * Math.sin(b * 21 + seed) * (1 - a * a), b * 0.95];
      }, 14, 30, { w: 0.7, d: 1.9, tone: [0.13, 0.15, 0.14] });
      f.tube('steel', Array.from({ length: 11 }, (_, k) => { const b = -0.84 + 0.168 * k; return [0, 0.03 + 0.2 * Math.exp(-(((b + 0.72) / 0.18) ** 2)) + 0.24 * Math.exp(-(((b + 0.25) / 0.34) ** 2)) + 0.15 * Math.exp(-(((b - 0.55) / 0.4) ** 2)), b]; }), 0.009, 4, { tone: 1.6 });
    });
    f.sheet('cloth', (u, v) => [0.98 + 0.6 * (u - 0.1) * 0.6, 0.03 + 0.03 * f.lump(u * 5, v * 7), (v - 0.5) * 1.8], 8, 18, { w: 0.6, d: 1.8, tone: [0.13, 0.15, 0.14] });
  },
  // a dish on three legs, its instrument box beside it, turned at the monolith
  dish(f) {
    for (let i = 0; i < 3; i++) f.tube('steel', [[0.52 * Math.cos(i * 2.094), -0.1, 0.52 * Math.sin(i * 2.094)], [0, 1.16, 0]], 0.022, 6, { tone: 1.1 });
    f.within([0, 1.24, 0], [-0.35, 0, 0], () => {
      for (const flip of [false, true]) f.sheet('hull', (u, v) => { const [a, q] = [u * 6.2832, v * 0.52]; return [q * Math.cos(a), q * Math.sin(a), 0.42 * q * q + (flip ? -0.012 : 0)]; }, 24, 6, { w: 3, d: 0.5, tone: [0.6, 0.62, 0.6], flip });
      for (let i = 0; i < 3; i++) f.tube('steel', [[0.48 * Math.cos(i * 2.094 + 0.5), 0.48 * Math.sin(i * 2.094 + 0.5), 0.1], [0, 0, 0.5]], 0.009, 5, { cap: false });
      f.block('iron', [0, 0, 0.5], [0.08, 0.08, 0.12], FLAT, { bevel: 0.015, tone: 1.4 });
      f.tube('steel', [[0, 0, 0], [0, -0.06, -0.12]], 0.05, 8);
    });
    f.block('hull', [0.36, 0.12, 0.34], [0.36, 0.28, 0.28], [0, 0.4, 0], { bevel: 0.02, tone: OLIVE });
    f.tube('rubber', [[0, 1.1, -0.05], [0.1, 0.6, 0.05], [0.3, 0.24, 0.26]], 0.012, 5, { cap: false });
  },
  reel(f) {
    for (const s of [-1, 1]) f.tube('wood', [[0, 0.42, s * 0.3 - 0.03], [0, 0.42, s * 0.3 + 0.03]], 0.44, 20, { tone: 0.85 });
    f.tube('rubber', [[0, 0.42, -0.27], [0, 0.42, 0.27]], 0.3, 18, { tone: 1.2 });
  },
};
function stool(f, x, z, t, over, y = 0.06) {
  f.within([x, y + (over ? 0.17 : 0), z], over ? [T, t, 0] : [0, t, 0], () => {
    f.tube('dark', [[0, 0.5, 0], [0, 0.54, 0]], 0.17, 14, { tone: 1.2 });
    for (let i = 0; i < 4; i++) f.tube('steel', [[0.12 * Math.cos(i * T), 0.5, 0.12 * Math.sin(i * T)], [0.17 * Math.cos(i * T), 0, 0.17 * Math.sin(i * T)]], 0.012, 6, { tone: 1.2 });
  });
}
function drip(f, [x, y, z]) {
  f.tube('steel', [[x, y, z], [x, y + 1.7, z]], 0.012, 6, { tone: 1.6 });
  for (let i = 0; i < 4; i++) f.tube('steel', [[x, y + 0.05, z], [x + 0.2 * Math.cos(i * T), y + 0.02, z + 0.2 * Math.sin(i * T)]], 0.011, 5, { tone: 1.6 });
  f.tube('steel', [[x - 0.12, y + 1.68, z], [x + 0.12, y + 1.68, z]], 0.008, 5, { tone: 1.6 });
  f.block('ice', [x + 0.1, y + 1.52, z], [0.12, 0.2, 0.04], FLAT, { bevel: 0.018, tone: 0.9 });
  f.tube('rubber', [[x + 0.1, y + 1.42, z], [x + 0.13, y + 1, z + 0.1], [x + 0.22, y + 0.6, z + 0.25]], 0.005, 4, { cap: false, tone: 3 });
}
function curtain(f, x0, x1, z, long) {
  f.tube('steel', [[x0, 1.9, z], [x1, 1.9, z]], 0.012, 6, { tone: 1.4 });
  for (const x of [x0]) f.tube('steel', [[x, 0.06, z], [x, 1.92, z]], 0.014, 6, { tone: 1.4 });
  for (const flip of [false, true]) f.sheet('cloth', (u, v) => [mix(x0, x1, 0.04 + 0.86 * u), 1.89 - long * v + (long < 1 ? 0.5 * u * v : 0), z + 0.035 * Math.sin(u * 44) * (0.4 + 0.6 * v)], 40, 6, { w: Math.abs(x1 - x0), d: long, tone: [0.7, 0.8, 0.8], flip: flip === x1 > x0 });
}
// a run of wire panels in concrete feet, a sign on every other one
function panels(f, path, g) {
  const { r, jit } = f;
  for (let i = 1; i < path.length; i++) {
    const [[ax, az], [bx, bz]] = [path[i - 1], path[i]];
    const l = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(l / 2.6));
    const turn = Math.atan2(az - bz, bx - ax);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const [x, z] = [mix(ax, bx, t), mix(az, bz, t)];
      const slope = Math.atan2(g(mix(ax, bx, (k + 0.95) / n), mix(az, bz, (k + 0.95) / n)) - g(mix(ax, bx, (k + 0.05) / n), mix(az, bz, (k + 0.05) / n)), (0.9 * l) / n);
      f.within([x, g(x, z), z], [jit(0.05), turn, slope + jit(0.02)], () => {
        const w = l / n;
        for (const s of [-1, 1]) (f.tube('steel', [[s * (w / 2 - 0.05), -0.1, 0], [s * (w / 2 - 0.05), 1.95, 0]], 0.022, 7, { tone: 1.2 }), f.block('concrete', [s * (w / 2 - 0.05), 0.05, 0], [0.24, 0.16, 0.6], FLAT, { bevel: 0.03 }));
        for (const y of [0.18, 1.93]) f.tube('steel', [[-w / 2 + 0.05, y, 0], [w / 2 - 0.05, y, 0]], 0.018, 6, { tone: 1.2 });
        f.fine(() => {
          for (let a = -w / 2 + 0.16; a < w / 2 - 0.08; a += 0.12) f.tube('iron', [[a, 0.18, 0], [a, 1.93, 0]], 0.0035, 3, { cap: false, tone: 1.6 });
          for (let y = 0.42; y < 1.9; y += 0.24) f.tube('iron', [[-w / 2 + 0.05, y, 0.004], [w / 2 - 0.05, y, 0.004]], 0.0035, 3, { cap: false, tone: 1.6 });
        });
        if (k % 3 === 1) f.within([0, 1.3, 0.03], [0, 0, jit(0.06)], () => {
          f.block('hull', FLAT, [0.8, 0.5, 0.02], FLAT, { bevel: 0.006, tone: YELLOW });
          write(f, r() < 0.5 ? '立入禁止' : '危険', [0, 0, 0.013], 0.17, { gap: 1.1, tone: 0.1 });
        });
        if (r() < 0.7) drift(f, [0, -0.05, jit(0.2)], w, 1, 0.24 + 0.16 * r(), 0);
      });
    }
  }
}

// the whole camp on the ground g(x, z)
export function outpost(f, g = () => 0) {
  const seen = {};
  for (const [what, x, z, turn, w, d] of LABCAMP.things) {
    const n = (seen[what] = (seen[what] ?? 0) + 1);
    if (what === 'lorry' || what === 'carrier') {
      parked(f, what, x, z, turn, g, {});
      continue;
    }
    f.within([x, g(x, z), z], [0, turn, 0], () => THINGS[what](f, g, n, w, d));
  }
  for (const path of LABCAMP.fences) panels(f, path, g);
  for (const pts of LABCAMP.boards) for (let i = 1; i < pts.length; i++) duckboards(f, pts[i - 1], pts[i], 1.1, g);
  // lamps on stakes along the boards to the tower, on the cable that feeds them
  const way = LABCAMP.boards[1];
  for (let i = 1; i < way.length; i++) {
    const [[ax, az], [bx, bz]] = [way[i - 1], way[i]];
    const l = Math.hypot(bx - ax, bz - az);
    const [nx, nz] = [-(bz - az) / l, (bx - ax) / l];
    for (const t of [0.2, 0.7]) {
      const [x, z] = [mix(ax, bx, t) + nx * 0.95, mix(az, bz, t) + nz * 0.95];
      f.tube('steel', [[x, g(x, z) - 0.2, z], [x, g(x, z) + 0.75, z]], 0.018, 6, { tone: 0.9 });
      f.block('glow:sodium', [x, g(x, z) + 0.8, z], [0.09, 0.12, 0.09], FLAT, { bevel: 0.02 });
      f.mark('light', [x, g(x, z) + 0.95, z], { colour: 'sodium', power: 2.4, reach: 5 });
    }
    f.tube('rubber', Array.from({ length: 9 }, (_, k) => { const t = k / 8; const s = 0.95 + 0.12 * Math.sin(t * 9 + i); const [x, z] = [mix(ax, bx, t) + nx * s, mix(az, bz, t) + nz * s]; return [x, g(x, z) + 0.03, z]; }), 0.022, 5, { cap: false });
  }
  // a cable from the generator into each tent
  for (const [x, z] of [[-11.4, 3.4], [11.6, 4.6]]) f.tube('rubber', Array.from({ length: 9 }, (_, k) => { const t = k / 8; const [a, b] = [mix(10.2, x, t) + 0.25 * Math.sin(t * 11), mix(-0.6, z, t) + 0.25 * Math.sin(t * 7)]; return [a, g(a, b) + 0.03, b]; }), 0.026, 5, { cap: false });
  f.within([3, g(3, -8.8), -8.8], [0, 0.7, 0], () => tripod(f, true));
}
