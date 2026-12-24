// The armoured metal of the shelter and the lab: their blast doors, and the machines inside the lab

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const FLAT = [0, 0, 0];

// even slanted stripes over w × h, their foot on the frame's origin
export function stripes(f, w, h, step = 0.5, tone = [0.85, 0.52, 0.06]) {
  // cuts a flat outline where side(p) turns negative
  const cut = (pts, side) => pts.flatMap((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const [a, b] = [side(p), side(q)];
    const mid = a >= 0 !== b >= 0 ? [[mix(p[0], q[0], a / (a - b)), mix(p[1], q[1], a / (a - b))]] : [];
    return a >= 0 ? [p, ...mid] : mid;
  });
  for (let x = -w / 2 - h; x < w / 2; x += step) {
    let pts = [[x, 0], [x + step / 2, 0], [x + step / 2 + h, h], [x + h, h]];
    pts = cut(cut(pts, (p) => p[0] + w / 2), (p) => w / 2 - p[0]);
    if (pts.length > 2) f.slab('paint', pts, 0.01, { tone });
  }
}

// a plate of armour in two steps with cut corners, its middle at (x, y), standing d out from the frame's z = 0
function plate(f, x, y, w, h, { d = 0.12, cut = 0.16, kind = 'armour', tone = 1, bolts = true } = {}) {
  const shape = (a, b, c) => [[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]];
  f.within([x, y, d], FLAT, () => f.slab(kind, shape(w / 2, h / 2, cut), d, { tone: tone * 0.86 }));
  f.within([x, y, d + 0.045], FLAT, () => f.slab(kind, shape(w / 2 - 0.075, h / 2 - 0.075, cut * 0.8), 0.06, { tone }));
  if (bolts) f.fine(() => {
    for (const k of [-1, 1]) for (const j of [-1, 1]) {
      const [a, b] = [x + k * (w / 2 - 0.13 - cut * 0.45), y + j * (h / 2 - 0.13 - cut * 0.45)];
      f.tube('iron', [[a, b, d + 0.03], [a, b, d + 0.075]], 0.035, 6);
    }
  });
}
// slanted louvres in a dark slot, w × h round (x, y)
function louvres(f, x, y, w, h, z, n = 6) {
  f.block('void', [x, y, z + 0.004], [w, h, 0.02], FLAT, { bevel: 0.002 });
  for (let i = 0; i < n; i++) f.block('steel', [x, y - h / 2 + ((i + 0.5) * h) / n, z + 0.03], [w, (0.62 * h) / n, 0.025], [-0.6, 0, 0], { bevel: 0.005 });
  for (const k of [-1, 1]) f.block('armour', [x + k * (w / 2 + 0.025), y, z + 0.03], [0.05, h + 0.1, 0.07], FLAT, { bevel: 0.01 });
}
// painted figures, s high, cut like a stencil
function figures(f, text, x, y, z, s, tone = [0.7, 0.66, 0.52]) {
  const SEG = { 1: 'bc', 2: 'abged', 9: 'abcdfg', 0: 'abcdef' };
  const [w, t] = [0.5 * s, 0.13 * s];
  const bar = { a: [0, s - t / 2, 1], g: [0, s / 2, 1], d: [0, t / 2, 1], b: [w / 2 - t / 2, 0.75 * s, 0], c: [w / 2 - t / 2, 0.25 * s, 0], f: [-w / 2 + t / 2, 0.75 * s, 0], e: [-w / 2 + t / 2, 0.25 * s, 0] };
  [...text].forEach((c, i) => {
    const at = x + (i - (text.length - 1) / 2) * 0.72 * s;
    for (const q of SEG[c]) {
      const [bx, by, flat] = bar[q];
      const [a, b] = flat ? [w / 2 - 0.02 * s, t / 2] : [t / 2, s / 4 - 0.035 * s - (t / 2) * 0.5];
      f.within([at + bx, y + by, z], FLAT, () => f.slab('paint', [[-a, -b], [a, -b], [a, b], [-a, b]], 0.008, { tone }));
    }
  });
}
// a smooth line through points, n steps to each
const bent = (p, n = 5) => {
  const q = (i) => p[Math.max(0, Math.min(p.length - 1, i))];
  const at = (i, t) => q(i).map((v, k) => 0.5 * (2 * v + (q(i + 1)[k] - q(i - 1)[k]) * t + (2 * q(i - 1)[k] - 5 * v + 4 * q(i + 1)[k] - q(i + 2)[k]) * t * t + (3 * v - q(i - 1)[k] - 3 * q(i + 1)[k] + q(i + 2)[k]) * t ** 3));
  return [...Array.from({ length: (p.length - 1) * n }, (_, i) => at(Math.floor(i / n), (i % n) / n)), p.at(-1)];
};
const circle = (rad, n) => Array.from({ length: n }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);
// a hydraulic ram from a to b: a sleeve, a bright rod out of it, and an eye at each end
function ram(f, a, b, rad = 0.12, out = 0.45) {
  const at = (t) => a.map((v, i) => mix(v, b[i], t));
  f.tube('iron', [a, at(1 - out), at(1 - out + 0.02)], [rad, rad, rad * 1.18], 12);
  f.tube('hull', [at(1 - out), b], rad * 0.58, 10);
  for (const p of [a, b]) f.block('iron', p, [rad * 2.6, rad * 2.6, rad * 2.6], FLAT, { bevel: 0.03 });
}

// the shelter's gate shut: two leaves that meet in teeth, w × h, behind a round lock with its rams run out
export function gateDoors(f, w, h) {
  const n = 5;
  const step = h / n;
  f.block('void', [0, h / 2, -0.3], [w, h, 0.1], FLAT, { bevel: 0.01 });
  for (const k of [-1, 1]) {
    f.block('armour', [k * (w / 4 + 0.225), h / 2, -0.08], [w / 2 - 0.45, h, 0.28], FLAT, { bevel: 0.03, tone: 0.8 });
    for (let i = 0; i < n; i++) if ((i % 2 === 0) === (k > 0)) f.within([0, i * step, 0.06], FLAT, () => f.slab('armour', [[0.47 * k, 0.02], [-0.28 * k, 0.02], [-0.42 * k, 0.16], [-0.42 * k, step - 0.16], [-0.28 * k, step - 0.02], [0.47 * k, step - 0.02]], 0.26, { tone: 0.95 }));
    f.within([0, 0, 0.06], FLAT, () => {
      const [x0, x1] = [0.72, w / 2 - 0.42];
      const inner = x0 + (x1 - x0) * 0.45;
      for (const [y0, y1] of [[0.62, 1.9], [1.98, 3.86], [3.94, h - 0.42]]) plate(f, (k * (x0 + inner)) / 2, (y0 + y1) / 2, inner - x0 - 0.06, y1 - y0, { tone: 0.92 });
      const [ox, ow] = [(k * (inner + x1)) / 2, x1 - inner - 0.06];
      plate(f, ox, 2.24, ow, 3.24, { d: 0.17, cut: 0.34 });
      plate(f, ox, (3.94 + h - 0.42) / 2, ow, h - 4.36, { tone: 0.85 });
      louvres(f, ox, (3.94 + h - 0.42) / 2, ow - 0.7, h - 4.36 - 0.5, 0.165, 5);
      if (k < 0) figures(f, '12', ox, 1.62, 0.225, 1.35);
      else for (let i = 0; i < 3; i++) f.within([ox - 0.15, 1.6 + i * 0.5, 0.225], FLAT, () => {
        for (const j of [0, 1]) f.slab('paint', j ? [[-0.55, 0], [0, 0.42], [0, 0.62], [-0.55, 0.2]] : [[0, 0.42], [0.55, 0], [0.55, 0.2], [0, 0.62]], 0.008, { tone: [0.7, 0.66, 0.52] });
      });
    });
    // clamps down the jamb and the rams that run into them
    for (const y of [1.2, 2.95, 4.65]) {
      f.block('iron', [k * (w / 2 - 0.12), y, 0.2], [0.44, 0.62, 0.5], FLAT, { bevel: 0.05 });
      f.block('armour', [k * (w / 2 - 0.12), y, 0.46], [0.3, 0.4, 0.08], FLAT, { bevel: 0.02 });
    }
    ram(f, [k * 1.15, 2.95, 0.4], [k * (w / 2 - 0.3), 2.95, 0.4], 0.13, 0.42);
    for (const j of [-1, 1]) ram(f, [k * 0.8, 2.95 + j * 0.8, 0.36], [k * 2.05, 2.95 + j * 2.0, 0.36], 0.09, 0.5);
    f.tube('iron', [[k * 0.9, h - 0.16, 0.3], [k * 2.3, h - 0.16, 0.3]], 0.17, 14);
    f.tube('steel', [[k * 2.3, h - 0.16, 0.3], [k * 2.5, h - 0.16, 0.3]], 0.1, 12);
  }
  // the round lock: a geared rim, a dished middle and a ring of small lights
  f.within([0, 2.95, 0.06], FLAT, () => {
    f.tube('steel', [[0, 0, 0], [0, 0, 0.3], [0, 0, 0.36]], [1.16, 1.16, 1.08], 40);
    f.tube('armour', [[0, 0, 0.34], [0, 0, 0.44], [0, 0, 0.47]], [0.84, 0.84, 0.78], 36);
    f.tube('iron', [[0, 0, 0.45], [0, 0, 0.5], [0, 0, 0.53]], [0.5, 0.5, 0.42], 28);
    circle(1.2, 24).forEach(([a, b], i) => f.block('iron', [a, b, 0.17], [0.15, 0.13, 0.26], [0, 0, (i / 24) * TAU], { bevel: 0.02 }));
    circle(0.96, 16).forEach(([a, b], i) => i % 4 && f.block('glow:sodium', [a, b, 0.365], [0.035, 0.2, 0.02], [0, 0, (i / 16) * TAU], { bevel: 0.004 }));
    circle(0.66, 8).forEach(([a, b], i) => f.block('iron', [a, b, 0.48], [0.22, 0.12, 0.05], [0, 0, (i / 8) * TAU], { bevel: 0.015 }));
    for (let i = 0; i < 3; i++) f.block('armour', FLAT.map((_, q) => (q === 2 ? 0.54 : 0)), [0.8, 0.11, 0.05], [0, 0, (i / 3) * Math.PI], { bevel: 0.015 });
  });
  f.block('steel', [0, 0.27, 0.16], [w, 0.5, 0.3], FLAT, { bevel: 0.03 });
  f.within([0, 0.09, 0.322], FLAT, () => stripes(f, w - 0.3, 0.36, 0.62));
}

// the lab's door, dropped from above on two rams and jammed: w × h, its toothed foot at the frame's origin
export function labDoor(f, w, h) {
  f.block('armour', [0, h / 2 + 0.05, -0.08], [w, h - 0.1, 0.28], FLAT, { bevel: 0.03, tone: 0.8 });
  // its back, ribbed
  for (const x of [-0.4, 0, 0.4]) f.block('steel', [x * w, h / 2 + 0.05, -0.27], [0.2, h - 0.15, 0.14], FLAT, { bevel: 0.03 });
  for (const y of [0.3, h - 0.25]) f.block('steel', [0, y, -0.25], [w - 0.1, 0.2, 0.1], FLAT, { bevel: 0.03 });
  const n = 9;
  const step = w / n;
  for (let i = 0; i < n; i++) f.within([(i + 0.5) * step - w / 2, 0, 0.1], FLAT, () => f.slab('steel', [[-0.4 * step, 0.13], [-0.24 * step, 0], [0.24 * step, 0], [0.4 * step, 0.13]], 0.24));
  f.block('steel', [0, 0.28, 0.16], [w, 0.4, 0.3], FLAT, { bevel: 0.03 });
  f.within([0, 0.13, 0.322], FLAT, () => stripes(f, w - 0.16, 0.3, 0.5));
  f.block('glow:red', [0, 0.55, 0.085], [w - 1.5, 0.05, 0.05], FLAT, { bevel: 0.006 });
  f.within([0, 0, 0.06], FLAT, () => {
    const [y0, y1] = [0.66, h - 0.08];
    for (const k of [-1, 1]) {
      f.within([k * 1.56, (y0 + y1) / 2, k > 0 ? 0.03 : 0], [0, 0, k > 0 ? 0.05 : 0], () => {
        plate(f, 0, 0, 1.12, y1 - y0, { cut: 0.2 });
        louvres(f, 0, 0.05, 0.62, 0.62, 0.165, 6);
      });
    }
    plate(f, 0, (y0 + y1) / 2, 1.86, y1 - y0, { d: 0.16, cut: 0.3 });
    f.within([0, (y0 + y1) / 2, 0.2], FLAT, () => {
      f.tube('steel', [[0, 0, 0], [0, 0, 0.1], [0, 0, 0.13]], [0.5, 0.5, 0.45], 30);
      f.tube('iron', [[0, 0, 0.12], [0, 0, 0.17], [0, 0, 0.19]], [0.27, 0.27, 0.22], 22);
      circle(0.37, 12).forEach(([a, b], i) => i % 3 && f.block('glow:red', [a, b, 0.132], [0.025, 0.11, 0.012], [0, 0, (i / 12) * TAU], { bevel: 0.003 }));
      circle(0.52, 14).forEach(([a, b], i) => f.block('iron', [a, b, 0.06], [0.08, 0.08, 0.1], [0, 0, (i / 14) * TAU], { bevel: 0.012 }));
    });
  });
  for (const k of [-1, 1]) ram(f, [k * (w / 2 - 0.16), h + 0.05, 0.3], [k * (w / 2 - 0.16), 0.55, 0.3], 0.085, 0.6);
}

// a tall cabinet of machines, its front to the frame's +z
function rack(f, x, z, turn, state = 'normal') {
  const { r } = f;
  f.within([x, 0, z], [0, turn, 0], () => {
    f.block('iron', [0, 1.1, -0.06], [0.82, 2.2, 0.7], FLAT, { bevel: 0.02 });
    for (const k of [-1, 1]) f.block('armour', [k * 0.385, 1.1, 0.31], [0.06, 2.2, 0.06], FLAT, { bevel: 0.012 });
    for (let i = 0; i < 11; i++) {
      const y = 0.19 + i * 0.184;
      if (state !== 'normal' && r() < 0.35) continue;
      const loose = state !== 'normal' && r() < 0.3 ? 0.16 : 0;
      f.block(i % 4 === 2 ? 'iron' : 'armour', [0, y, 0.3 + loose], [0.7, 0.165, 0.05 + loose], FLAT, { bevel: 0.01, tone: 0.55 + 0.4 * r() });
      for (let q = 0; q < 4; q++) if (r() < 0.45) f.block(r() < 0.7 ? 'glow:red' : 'glow:sodium', [-0.27 + q * 0.055, y + 0.035, 0.33 + loose * 1.5], [0.026, 0.018, 0.012], FLAT, { bevel: 0.002 });
      f.fine(() => {
        for (let q = 0; q < 7; q++) f.within([0.02 + q * 0.04, y, 0.33 + loose * 1.5], FLAT, () => f.slab('void', [[-0.009, -0.05], [0.009, -0.05], [0.009, 0.05], [-0.009, 0.05]], 0.006));
        for (const k of [-1, 1]) f.tube('steel', [[k * 0.32, y - 0.05, 0.32 + loose * 1.5], [k * 0.32, y - 0.04, 0.36 + loose * 1.5], [k * 0.32, y + 0.04, 0.36 + loose * 1.5], [k * 0.32, y + 0.05, 0.32 + loose * 1.5]], 0.007, 4, { cap: false });
      });
    }
  });
}

// a glass tank on a machine's foot; a broken one stands dry in its own splinters
function vat(f, x, z, broken = false) {
  const { r, jit } = f;
  f.within([x, 0, z], [0, r() * TAU, 0], () => {
    f.tube('iron', [0, 0.1, 0.18, 0.5, 0.58].map((y) => [0, y, 0]), [0.72, 0.72, 0.62, 0.58, 0.64], 24);
    f.tube('iron', [2.42, 2.5, 2.78, 2.86, 3.36].map((y) => [0, y, 0]), [0.62, 0.66, 0.6, 0.36, 0.3], 24);
    circle(0.56, 6).forEach(([a, b]) => f.tube('steel', [[a, 0.55, b], [a, 2.46, b]], 0.026, 7, { cap: false }));
    for (const y of broken ? [0.66] : [0.66, 1.5, 2.36]) f.tube('steel', [...circle(0.5, 24), [0.5, 0]].map(([a, b]) => [a, y, b]), 0.028, 6, { cap: false });
    if (!broken) f.tube('glow:vat', [[0, 0.58, 0], [0, 2.44, 0]], 0.44, 24, { cap: false });
    else circle(0.44, 15).forEach(([a, b], i) => f.within([a, 0.56, b], [0, Math.PI / 2 - (i / 15) * TAU, jit(0.08)], () => f.slab('ice', [[-0.085, 0], [0.085, 0], [jit(0.07), 0.12 + 0.55 * r() ** 2]], 0.012)));
    // what it was made to grow: a stack of dark cells on a spine
    f.tube('obsidian', [[0, 0.6, 0], [0, 2.4, 0]], 0.03, 6);
    for (let i = 0; i < 7; i++) f.tube('obsidian', [[0, 0.86 + i * 0.2, 0], [0, 0.96 + i * 0.2, 0]], broken ? 0.13 : 0.452, broken ? 9 : 24, broken ? {} : { cap: false });
    for (let i = 0; i < 4; i++) f.tube('rubber', [[0.5 * Math.cos(i * 1.7), 2.8, 0.5 * Math.sin(i * 1.7)], [0.75 * Math.cos(i * 1.7), 3.05, 0.75 * Math.sin(i * 1.7)], [0.6 * Math.cos(i * 1.7), 3.38, 0.6 * Math.sin(i * 1.7)]], 0.035, 7, { cap: false });
  });
  if (!broken) f.mark('light', [x + 0.9, 1.5, z], { colour: 'vat', power: 9, reach: 7 });
  if (broken) for (let i = 0; i < 14; i++) f.within([x + 0.8 + jit(0.7), 0.05, z + jit(0.9)], [-Math.PI / 2 + jit(0.2), 0, r() * TAU], () => f.slab('ice', [[-0.06 - 0.06 * r(), 0], [0.08 * r(), -0.05], [0.05, 0.1 + 0.14 * r()]], 0.01));
}

// a bank of controls along the back wall: a sloped desk of switches under three screens, one of them dead
function controls(f, x, z) {
  const { r } = f;
  f.within([x, 0, z], FLAT, () => {
    f.block('iron', [0, 0.36, 0], [2.7, 0.72, 0.62], FLAT, { bevel: 0.03 });
    f.block('armour', [0, 0.8, 0.06], [2.8, 0.08, 0.72], [0.28, 0, 0], { bevel: 0.02 });
    for (let i = 0; i < 4; i++) plate(f, -1 + i * 0.67, 0.36, 0.6, 0.52, { d: 0.33, cut: 0.07, bolts: false, tone: 0.8 });
    f.within([0, 0.845, 0.07], [0.28, 0, 0], () => f.fine(() => {
      for (let i = 0; i < 26; i++) for (let j = 0; j < 4; j++) if (r() < 0.75) f.block(r() < 0.12 ? 'glow:red' : r() < 0.1 ? 'glow:sodium' : 'iron', [-1.28 + i * 0.1, 0.008, -0.24 + j * 0.13], [0.05, 0.022, 0.05], FLAT, { bevel: 0.006 });
    }));
    [-0.92, 0, 0.92].forEach((sx, i) => f.within([sx, 1.48, -0.12], [-0.1, -0.16 * (i - 1), i === 2 ? 0.05 : 0], () => {
      f.block('iron', [0, 0, 0], [0.86, 0.62, 0.1], FLAT, { bevel: 0.025 });
      if (i === 2) f.block('glow:dead', [0, 0.02, 0.05], [0.74, 0.48, 0.012], FLAT, { bevel: 0.003 });
      else f.pane('screen', [[-0.37, -0.22], [0.37, -0.22], [0.37, 0.26], [-0.37, 0.26]], 0.056);
      f.tube('iron', [[0, -0.28, -0.03], [0, -0.62, -0.08]], 0.04, 8);
    }));
  });
}

// a forge whose every metal is the lab's dark kind, told apart by tone; more adds other kinds and their tones
export function inDark(made, more = {}) {
  const TONE = { steel: 0.8, armour: 1.05, iron: 0.42, hull: 1.35, ...more };
  const dark = (fn, last) => (kind, ...a) => {
    const k = TONE[kind];
    const t = a[last]?.tone ?? 1;
    if (k) a[last] = { ...a[last], tone: Array.isArray(k) ? k.map((v) => v * t) : k * t };
    return fn(k ? 'bay' : kind, ...a);
  };
  return { ...made, block: dark(made.block, 3), tube: dark(made.tube, 3), slab: dark(made.slab, 2) };
}

// the lab inside: steel frames and wall plates, cable trays overhead, tanks, cabinets and controls
export function labInside(made) {
  const f = inDark(made);
  const { r, jit } = f;
  const [X, Z, H] = [6.72, 5.72, 3.38];
  for (const z of [-4.75, -2.95, 0.15, 2.3, 4.6]) {
    for (const k of [-1, 1]) {
      f.block('steel', [k * (X - 0.1), H / 2, z], [0.2, H, 0.26], FLAT, { bevel: 0.03 });
      f.block('steel', [k * (X - 0.42), H - 0.36, z], [0.86, 0.14, 0.2], [0, 0, k * 0.72], { bevel: 0.03 });
    }
    f.block('steel', [0, H - 0.1, z], [2 * X, 0.2, 0.26], FLAT, { bevel: 0.03 });
  }
  // plates between the frames, clear of the red line
  const bays = [[-4.6, -3.1], [-2.8, 0], [0.3, 2.15], [2.45, 4.45]];
  for (const k of [-1, 1]) for (const [a, b] of bays) f.within([k * X, 0, (a + b) / 2], [0, (-k * Math.PI) / 2, 0], () => {
    plate(f, 0, 0.5, b - a - 0.06, 0.72, { d: 0.05, cut: 0.1, tone: 0.8 });
    plate(f, 0, 1.98, b - a - 0.06, 1.62, { d: 0.05, cut: 0.2, tone: 0.9 + jit(0.12) });
    if (r() < 0.6) louvres(f, 0, 2.35, 0.7, 0.4, 0.096, 5);
  });
  for (const x of [-4.55, -2.3, 2.3, 4.55]) f.within([x, 0, -Z], FLAT, () => plate(f, 0, 1.98, 2.1, 1.1, { d: 0.05, cut: 0.2, tone: 0.9 }));
  for (const k of [-1, 1]) f.within([k * 4.75, 0, Z], [0, Math.PI, 0], () => plate(f, 0, 1.98, 3.6, 1.62, { d: 0.05, cut: 0.24, tone: 0.9 }));
  // overhead
  for (const y of [2.98]) {
    for (const k of [-1, 1]) f.block('steel', [3.5 + k * 0.24, y, 0], [0.03, 0.1, 2 * Z], FLAT, { bevel: 0.006 });
    for (let z = -5.4; z < 5.6; z += 0.55) f.block('steel', [3.5, y - 0.04, z], [0.5, 0.02, 0.05], FLAT, { bevel: 0.004 });
    for (let i = 0; i < 7; i++) f.tube('rubber', Array.from({ length: 9 }, (_, q) => [3.32 + i * 0.06 + jit(0.03), y - 0.01 + 0.02 * r(), mix(-Z, Z, q / 8)]), 0.018 + 0.012 * r(), 5, { cap: false });
  }
  for (const [z, l] of [[-0.9, 1.1], [3.1, 1.7], [3.4, 0.9]]) f.tube('rubber', bent(Array.from({ length: 9 }, (_, q) => [3.75 + 0.12 * Math.sin(q), 2.95 - l * Math.sin((q / 8) * Math.PI * 0.5), z + 0.3 * Math.sin(q * 0.7)])), 0.016, 6);
  // tread plates down the middle
  for (let i = 0; i < 8; i++) f.within([jit(0.02), 0.035, 4.9 - i * 1.36], [0, jit(0.012), 0], () => {
    f.block('steel', FLAT, [2.3, 0.03, 1.32], FLAT, { bevel: 0.008, tone: 0.8 });
    f.fine(() => {
      for (let a = 0; a < 13; a++) for (let b = 0; b < 7; b++) f.within([-1.05 + a * 0.175, 0.022, -0.55 + b * 0.183], [-Math.PI / 2, 0, (a + b) % 2 ? 0.785 : -0.785], () => f.slab('steel', [[-0.042, -0.01], [0.042, -0.01], [0.042, 0.01], [-0.042, 0.01]], 0.008, { tone: 0.7 }));
    });
  });
  vat(f, -5.65, -1.4);
  vat(f, -5.65, 1.2, true);
  vat(f, -5.65, 3.5);
  for (const [z, s] of [[0.75, 'normal'], [1.62, 'normal'], [2.95, 'destroyed'], [3.82, 'normal']]) rack(f, 6.2, z, -Math.PI / 2, s);
  controls(f, 0.6, -5.25);
  // the hose from the compressor to the jammed door's ram
  f.tube('rubber', bent([[3.42, 0.64, 5.08], [3.2, 0.42, 4.98], [2.95, 0.07, 5.02], [2.5, 0.05, 5.35], [2.25, 0.05, 5.75], [2.05, 0.05, 6.2], [2.1, 0.2, 6.6], [2.3, 0.75, 6.74], [2.34, 1.7, 6.74]]), 0.022, 8);
  f.mark('light', [0.6, 1.7, -4.3], { colour: 'screen', power: 4, reach: 5 });
  f.mark('light', [0, 1.2, 1.5], { colour: 'red', power: 7, reach: 8 });
}
