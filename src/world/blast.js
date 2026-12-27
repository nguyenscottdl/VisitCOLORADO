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
// a smooth line through points, n steps to each
const bent = (p, n = 5) => {
  const q = (i) => p[Math.max(0, Math.min(p.length - 1, i))];
  const at = (i, t) => q(i).map((v, k) => 0.5 * (2 * v + (q(i + 1)[k] - q(i - 1)[k]) * t + (2 * q(i - 1)[k] - 5 * v + 4 * q(i + 1)[k] - q(i + 2)[k]) * t * t + (3 * v - q(i - 1)[k] - 3 * q(i + 1)[k] + q(i + 2)[k]) * t ** 3));
  return [...Array.from({ length: (p.length - 1) * n }, (_, i) => at(Math.floor(i / n), (i % n) / n)), p.at(-1)];
};
const circle = (rad, n) => Array.from({ length: n }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);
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
export function labInside(f) {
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
  f.mark('light', [0, 1.2, 1.5], { colour: 'red', power: 3, reach: 7 });
}
