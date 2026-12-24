// The drop pod you come down in: a plated capsule that rams itself into the ground, a seat inside, a hatch that folds down into a step, and the ground it heaves up; its front is −z
import { POD } from './descent.js';

const TAU = Math.PI * 2;
const ring = (rad, n = 24, from = 0, to = TAU) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos(from + (i / n) * (to - from)), rad * Math.sin(from + (i / n) * (to - from))]);
// the hull's outline: radius at each height, metres from the ground
const LINE = [[0.36, 0.94], [0.5, 1.16], [0.8, 1.24], [1.4, 1.24], [2.1, 1.18], [2.65, 1.05], [3.05, 0.85], [3.35, 0.58], [3.54, 0.3], [3.6, 0.08]];
const outline = (y) => {
  const k = LINE.findIndex(([h]) => h >= y);
  if (k <= 0) return LINE[k < 0 ? LINE.length - 1 : 0][1];
  const [[a, p], [b, q]] = [LINE[k - 1], LINE[k]];
  return p + ((q - p) * (y - a)) / (b - a);
};
// the doorway: half its angle, its sill and its lintel
const DOOR = { half: 0.36, y0: POD.floor + 0.02, y1: 2.34 };
// the hatch window, in the hatch's own angle and height
const PANE = { half: 0.21, y: 1.56, h: 0.5 };
const FRONT = -Math.PI / 2;
const at = (a, y, k = 0) => [(outline(y) + k) * Math.cos(a), y, (outline(y) + k) * Math.sin(a)];

// the pod without its hatch
export function pod(f) {
  const { r, jit } = f;
  const [nu, nv] = [72, 30];
  const [Y0, Y1] = [0.36, 3.6];
  const angle = (u) => FRONT + DOOR.half + u * (TAU - 2 * DOOR.half);
  // the hull in four rows of plates, open at the door
  const hull = (kind, k, o) => {
    f.sheet(kind, (u, v) => at(angle(u), Y0 + (Y1 - Y0) * v, k), nu, nv, { w: 7.4, d: 3.6, ...o });
    for (const [a, b] of [[Y0, DOOR.y0], [DOOR.y1, Y1]]) f.sheet(kind, (u, v) => at(FRONT + (u - 0.5) * 2 * DOOR.half, a + (b - a) * v, k), 8, 6, { w: 1, d: b - a, ...o });
  };
  hull('hull', 0, { shade: (u, v) => (v < 0.16 ? 0.4 + 3.6 * v : 1) });
  f.sheet('hull', (u, v) => at(angle(u), Y0 + (Y1 - Y0) * v, -0.1), 48, 20, { w: 7, d: 3.6, flip: true, tone: 0.8 });
  for (const [a, b] of [[Y0, DOOR.y0], [DOOR.y1, Y1]]) f.sheet('hull', (u, v) => at(FRONT + (u - 0.5) * 2 * DOOR.half, a + (b - a) * v, -0.1), 8, 6, { w: 1, d: b - a, flip: true, tone: 0.8 });
  // seams, bolts, hazard-dark bands and the heat shield
  for (const y of [0.52, 1.0, 1.75, 2.5, 3.0]) {
    const open = y > DOOR.y0 && y < DOOR.y1 ? DOOR.half : 0;
    f.tube('steel', ring(outline(y) + 0.012, 56, FRONT + open, FRONT + TAU - open).map(([x, z]) => [x, y, z]), 0.026, 6, { cap: false });
    f.fine(() => { for (let i = 0; i < 38; i++) { const a = FRONT + open + 0.06 + (i / 38) * (TAU - 2 * open); f.stone('steel', at(a, y + 0.07, 0.008), [0.034, 0.034, 0.034], [0, 0, 0], { round: 1, rough: 0, n: 2 }); } });
  }
  for (let i = 0; i < 10; i++) {
    const a = FRONT + DOOR.half + 0.14 + (i / 9) * (TAU - 2 * DOOR.half - 0.28);
    f.tube('steel', [0.4, 0.8, 1.4, 2.0, 2.6, 3.0, 3.3].map((y) => at(a, y, 0.01)), 0.02, 5);
  }
  f.tube('char', [[0, 0.2, 0], [0, 0.26, 0], [0, 0.36, 0]], [0.62, 0.9, 0.98], 36);
  f.tube('steel', [[0, 3.52, 0], [0, 3.64, 0], [0, 3.74, 0]], [0.32, 0.3, 0.17], 18);
  for (const [x, z, h] of [[0.09, 0.05, 0.95], [-0.1, 0.07, 0.6]]) (f.tube('iron', [[x, 3.7, z], [x, 3.7 + h, z]], 0.012, 5), f.stone('glow:sleepred', [x, 3.72 + h, z], [0.04, 0.04, 0.04], [0, 0, 0], { round: 1, rough: 0, n: 2 }));
  // the door frame
  for (const s of [-1, 1]) f.tube('steel', [DOOR.y0, 1.0, 1.4, 1.9, DOOR.y1].map((y) => at(FRONT + s * (DOOR.half + 0.01), y, -0.04)), 0.055, 7);
  for (const y of [DOOR.y0 - 0.02, DOOR.y1 + 0.02]) f.tube('steel', ring(outline(y) - 0.03, 10, FRONT - DOOR.half, FRONT + DOOR.half).map(([x, z]) => [x, y, z]), 0.055, 7);
  f.block('glow:red', [0, DOOR.y1 - 0.02, -outline(DOOR.y1) + 0.24], [0.42, 0.035, 0.03]);
  f.block('glow:red', [0, DOOR.y1 + 0.14, -outline(DOOR.y1 + 0.14) - 0.03], [0.34, 0.05, 0.03]);
  for (const [a, b] of [[1.06, 1.15], [2.6, 2.72]]) f.sheet('ochre', (u, v) => at(angle(u), a + (b - a) * v, 0.006), 72, 1, { w: 7, d: 0.1 });
  // four braking engines under the skirt
  for (let i = 0; i < 4; i++) {
    const [x, z] = [0.52 * Math.cos((i * Math.PI) / 2), 0.52 * Math.sin((i * Math.PI) / 2)];
    f.tube('iron', [[x, 0.3, z], [x, 0.18, z], [x * 1.04, 0.06, z * 1.04]], [0.08, 0.13, 0.2], 14, { cap: false });
  }
  // inside: the floor, a seat, a rail each side with its instruments, and harness and pipes overhead
  f.tube('steel', [[0, POD.floor - 0.06, 0], [0, POD.floor, 0]], 1.14, 30, { tone: 0.5 });
  for (let i = -4; i <= 4; i++) f.plank('iron', [i * 0.24, POD.floor + 0.012, -Math.sqrt(1.2 - (i * 0.24) ** 2)], [i * 0.24, POD.floor + 0.012, Math.sqrt(1.2 - (i * 0.24) ** 2)], 0.05, 0.02, {});
  f.block('rubber', [0, POD.floor + 0.32, 0.46], [0.56, 0.14, 0.56], [0, 0, 0], { bevel: 0.05, tone: 2.2 });
  f.block('rubber', [0, POD.floor + 0.84, 0.8], [0.56, 1.06, 0.13], [0.1, 0, 0], { bevel: 0.05, tone: 2.2 });
  f.block('rubber', [0, POD.floor + 1.5, 0.84], [0.34, 0.24, 0.12], [0.1, 0, 0], { bevel: 0.05, tone: 2.6 });
  f.tube('steel', [[0, POD.floor, 0.54], [0, POD.floor + 0.26, 0.5]], 0.09, 10);
  for (const s of [-1, 1]) {
    f.tube('steel', [[s * 0.34, POD.floor + 0.34, 0.74], [s * 0.36, POD.floor + 0.52, 0.58], [s * 0.36, POD.floor + 0.52, 0.22]], 0.028, 7);
    f.within([s * 0.76, POD.floor + 0.66, -0.26], [0.25, s * -0.85, 0], () => {
      f.block('char', [0, 0, 0], [0.52, 0.5, 0.18], [0, 0, 0], { bevel: 0.03, tone: 1.8 });
      f.within([-0.07, 0.07, 0.094], [0, 0, 0], () => f.pane('screen', [[-0.15, -0.13], [0.15, -0.13], [0.15, 0.13], [-0.15, 0.13]]));
      // the map terminal's projector
      if (s > 0) (f.tube('iron', [[0, 0.24, 0], [0, 0.29, 0], [0, 0.31, 0]], [0.13, 0.12, 0.09], 16), f.tube('glow:gold', [[0, 0.3, 0], [0, 0.315, 0]], 0.07, 14));
      for (let i = 0; i < 5; i++) f.block(['glow:sodium', 'glow:red', 'glow:tube', 'glow:dead', 'glow:sodium'][i], [0.14 + 0.07 * (i % 2), 0.15 - 0.07 * i, 0.094], [0.045, 0.028, 0.012]);
      f.fine(() => { for (let i = 0; i < 6; i++) f.tube('steel', [[-0.2 + i * 0.07, -0.15, 0.09], [-0.2 + i * 0.07, -0.14 + jit(0.02), 0.14]], 0.01, 5); });
    });
    f.tube('steel', [[s * 0.52, 1.05, -0.98], [s * 0.5, 1.4, -0.97], [s * 0.5, 2.0, -0.92], [s * 0.45, 2.25, -0.84]], 0.022, 6);
    for (let i = 0; i < 3; i++) f.tube(i ? 'rubber' : 'copper', [[s * (0.55 + i * 0.07), POD.floor, 0.74 - i * 0.1], [s * (0.87 + i * 0.025), 1.2, 0.47 - i * 0.16], [s * (0.86 - i * 0.03), 2.1, 0.3 - i * 0.16], [s * (0.68 - i * 0.03), 2.8, 0.16 - i * 0.14], [s * 0.24, 3.2, -0.06 - i * 0.1]], 0.022 + 0.006 * (i % 2), 6);
    f.plank('rubber', [s * 0.15, 2.5, 0.72], [s * 0.19, 1.1, 0.56], 0.055, 0.012, { n: [0, 0.3, -1], bow: 0.05, tone: 3 });
  }
  for (let i = 0; i < 4; i++) f.tube('steel', ring(0.42 + i * 0.15, 20, FRONT - 1.2, FRONT + 1.2).map(([x, z]) => [x, 3.14 - i * 0.19, z]), 0.02, 5);
  // lockers up the back, and a rung ladder to the nose
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) f.within([s * 0.56, 1.5 + i * 0.42, 0.7], [0, s * -0.66, 0], () => (f.block('char', [0, 0, 0], [0.36, 0.38, 0.16], [0, 0, 0], { bevel: 0.025, tone: 1.7 }), f.block('steel', [0, -0.08, -0.085], [0.12, 0.02, 0.02])));
  for (let i = 0; i < 4; i++) f.tube('steel', [[-0.15, 2.36 + i * 0.22, 0.78 - i * 0.09], [0.15, 2.36 + i * 0.22, 0.78 - i * 0.09]], 0.014, 6);
  f.mark('light', [0, 2.3, 0.05], { colour: 'tube', power: 1.4, reach: 3.6 });
  f.mark('light', [0.62, 1.65, -0.16], { colour: 'gold', power: 0.5, reach: 2.2 });
  f.block('glow:tube', [0, 2.96, 0.14], [0.4, 0.03, 0.06]);
  f.mark('light', [0, 2.5, -1.9], { colour: 'sodium', power: 4, reach: 7 });
}

// the frozen ground it heaves up round it, open before the hatch
export function bed(f) {
  const { r } = f;
  const TURN = TAU - 1.3;
  const from = FRONT + 0.65;
  // how high the heap stands at an angle, 0 at both ends by the hatch
  const high = (u) => Math.min(1, 7 * u, 7 * (1 - u)) * (0.42 + 0.15 * Math.sin(u * 17 + 1) + 0.09 * Math.sin(u * 41));
  const RIM = [[1.02, -0.3], [1.16, 0.5], [1.34, 1], [1.62, 0.78], [1.98, 0.36], [2.4, 0.06], [2.7, -0.4]];
  const heap = (u, v) => {
    const k = Math.min(RIM.length - 1.001, v * (RIM.length - 1));
    const i = Math.floor(k);
    const [[a, p], [b, q]] = [RIM[i], RIM[i + 1]];
    const w = from + u * TURN;
    const rad = (a + (b - a) * (k - i)) * (1 + 0.05 * Math.sin(w * 5 + v * 3));
    return [rad * Math.cos(w), high(u) * (p + (q - p) * (k - i)) - (p < 0 || q < 0 ? 0.06 : 0) + 0.035 * Math.sin(w * 23 + v * 19) * Math.sin(v * Math.PI), rad * Math.sin(w)];
  };
  f.sheet('dirt', (u, v) => heap(u, 1 - v), 96, 18, { w: 9, d: 1.8 });
  // slabs of frozen crust stood on end, and clods and snow flung past them
  for (let i = 0; i < 26; i++) {
    const u = 0.05 + 0.9 * ((i + 0.6 * r()) / 26);
    const w = from + u * TURN;
    const rad = 1.42 + 0.35 * r();
    const s = 0.16 + 0.2 * r();
    f.stone(i % 3 ? 'rock' : 'dirt', [rad * Math.cos(w), high(u) * 0.9, rad * Math.sin(w)], [s * 1.5, s * 1.3, s * 0.5], [0.5 * r() - 0.6, -w + Math.PI / 2, 0.7 * (r() - 0.5)], { rough: 0.3 });
  }
  f.fine(() => {
    for (let i = 0; i < 70; i++) {
      const w = from + r() * TURN;
      const rad = 1.7 + 1.5 * r() ** 1.5;
      const s = 0.04 + 0.1 * r();
      f.stone(i % 4 ? 'dirt' : 'snow', [rad * Math.cos(w), 0.02 + 0.2 * Math.max(0, 2.3 - rad), rad * Math.sin(w)], [s, 0.7 * s, s], [r() * 3, r() * 3, 0], { rough: 0.35 });
    }
  });
}

// the hatch in its own frame, hinged on the sill: a plate of the hull with a window in it
export function hatch(f) {
  const hinge = [0, DOOR.y0, -outline(DOOR.y0)];
  const own = (p) => [p[0], p[1] - hinge[1], p[2] - hinge[2]];
  const half = DOOR.half - 0.012;
  const spot = (u, v, k) => own(at(FRONT + (u - 0.5) * 2 * half, DOOR.y0 + 0.02 + (DOOR.y1 - DOOR.y0 - 0.04) * v, k));
  const open = (u, v) => {
    const y = DOOR.y0 + (DOOR.y1 - DOOR.y0) * v;
    return Math.abs((u - 0.5) * 2 * half) < PANE.half && Math.abs(y - PANE.y) < PANE.h;
  };
  f.sheet('hull', (u, v) => spot(u, v, 0.004), 24, 36, { w: 1, d: 1.5, skip: open });
  f.sheet('hull', (u, v) => spot(u, v, -0.085), 24, 36, { w: 1, d: 1.5, flip: true, skip: open, tone: 0.8 });
  const rim = (a, y0, y1, rad, k) => {
    const pts = [];
    for (const [s, up] of [[-1, 0], [1, 0], [1, 1], [-1, 1], [-1, 0]]) pts.push(own(at(FRONT + s * a, up ? y1 : y0, k)));
    f.tube('steel', pts, rad, 7);
  };
  rim(PANE.half + 0.006, PANE.y - PANE.h - 0.01, PANE.y + PANE.h + 0.01, 0.036, -0.04);
  rim(half, DOOR.y0 + 0.02, DOOR.y1 - 0.02, 0.03, -0.04);
  f.fine(() => { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) f.stone('steel', own(at(FRONT + s * (PANE.half + 0.03), PANE.y - PANE.h + (i / 5) * 2 * PANE.h, -0.086)), [0.03, 0.03, 0.03], [0, 0, 0], { round: 1, rough: 0, n: 2 }); });
  // treads for stepping out, a grab bar and the latch
  for (let i = 0; i < 7; i++) f.tube('iron', [-0.8, 0, 0.8].map((s) => own(at(FRONT + s * half * 0.8, DOOR.y0 + 0.08 + i * 0.055, -0.1))), 0.012, 5);
  f.tube('iron', [own(at(FRONT - 0.2, 0.92, -0.1)), own(at(FRONT - 0.2, 0.92, -0.17)), own(at(FRONT + 0.2, 0.92, -0.17)), own(at(FRONT + 0.2, 0.92, -0.1))], 0.016, 6);
}
hatch.hinge = () => [0, DOOR.y0, -outline(DOOR.y0)];
