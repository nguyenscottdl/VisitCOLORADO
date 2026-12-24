// What your right hand holds, made close to: an old oil lamp hanging from its bail, and a thick altar candle; metres, the grip at the origin, +z toward the eye

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const ring = (r, y, n = 32, squash = 1) => Array.from({ length: n + 1 }, (_, i) => [r * Math.sin((i / n) * TAU), y, squash * r * Math.cos((i / n) * TAU)]);

// a smooth line through points, n steps between each pair
function bend(pts, n = 4) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
    }
  }
  return [...out, pts.at(-1)];
}
// a turned piece: radii by height
const turned = (f, kind, prof, o = {}) => f.tube(kind, prof.map(([, y]) => [0, y, 0]), prof.map(([r]) => r), 36, o);

// the glass of the lamp, radii by height, drawn see-through
export const GLOBE = [[0.0225, -0.1], [0.0262, -0.104], [0.0325, -0.116], [0.0368, -0.132], [0.0378, -0.146], [0.035, -0.162], [0.0292, -0.176], [0.0235, -0.183]];
// a hurricane lamp: tank, burner, side tubes, chimney and guard wires, its bail with a wooden roll
export function handlamp(f) {
  const { r, jit } = f;
  f.tube('log', [[-0.036, 0, 0], [-0.034, 0, 0], [-0.012, 0, 0], [0.012, 0, 0], [0.034, 0, 0], [0.036, 0, 0]], [0.0052, 0.0072, 0.0078, 0.0078, 0.0072, 0.0052], 16, { rough: 0.03, tone: 0.8 });
  for (const k of [-1, 1]) {
    f.tube('iron', bend([[k * 0.034, 0, 0], [k * 0.046, -0.004, 0], [k * 0.0555, -0.022, 0], [k * 0.0595, -0.05, 0], [k * 0.0585, -0.081, 0]], 6), 0.0021, 8, { tone: 2 });
    f.tube('iron', ring(0.0046, 0, 12).map(([x, , z]) => [k * 0.0585, -0.0855 + x, z]), 0.0016, 6, { cap: false, tone: 2 });
    // the tubes that carry air down to the flame
    f.tube('iron', bend([[k * 0.016, -0.069, 0], [k * 0.036, -0.068, 0], [k * 0.0505, -0.08, 0], [k * 0.0535, -0.102, 0], [k * 0.054, -0.15, 0], [k * 0.0525, -0.186, 0], [k * 0.044, -0.201, 0]], 6), (t) => 0.0056 + 0.0004 * Math.sin(t * 30), 14, { tone: 1.7, rough: 0.02 });
    f.tube('brass', [[k * 0.0538, -0.118, 0], [k * 0.0538, -0.122, 0]], 0.0068, 14, { tone: 0.7 });
  }
  // the chimney: a dented cap, its vents, and the flange over the glass
  turned(f, 'iron', [[0.004, -0.034], [0.013, -0.0355], [0.0235, -0.041], [0.0278, -0.0485], [0.0282, -0.0515], [0.0235, -0.0525]], { tone: 1.8, rough: 0.03 });
  turned(f, 'iron', [[0.0175, -0.05], [0.0175, -0.077], [0.02, -0.08], [0.0325, -0.0885], [0.0335, -0.0925], [0.0265, -0.0965], [0.0235, -0.1005]], { tone: 1.6, rough: 0.02 });
  f.fine(() => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      f.block('void', [0.0176 * Math.sin(a), -0.064, 0.0176 * Math.cos(a)], [0.0042, 0.013, 0.002], [0, a, 0], { bevel: 0.0008 });
    }
  });
  // the gallery the glass sits in, the burner and its wick
  turned(f, 'brass', [[0.0262, -0.1805], [0.0282, -0.1825], [0.0282, -0.187], [0.0225, -0.1905], [0.0205, -0.199]], { tone: 0.62, rough: 0.02 });
  turned(f, 'brass', [[0.004, -0.1645], [0.0085, -0.1655], [0.0125, -0.1725], [0.0135, -0.1835]], { tone: 0.8 });
  f.block('char', [0, -0.1625, 0], [0.011, 0.007, 0.0026], [0, 0.4, 0], { bevel: 0.001 });
  // the wheel that raises the wick
  f.tube('brass', [[0.02, -0.1885, 0.012], [0.041, -0.189, 0.024]], 0.0014, 7, { tone: 0.9 });
  f.tube('brass', [[0.0405, -0.189, 0.0237], [0.043, -0.1891, 0.0251]], 0.0062, 14, { tone: 0.85 });
  // the tank: a rolled seam, a dent, a cap to fill it by
  turned(f, 'rust', [[0.02, -0.1945], [0.034, -0.198], [0.0465, -0.2065], [0.0512, -0.2165], [0.0515, -0.2275], [0.0535, -0.2305], [0.0535, -0.2335], [0.0495, -0.2365], [0.03, -0.2352]], { tone: 1.15, rough: 0.025 });
  f.tube('brass', [[-0.03, -0.199, 0.021], [-0.0325, -0.1915, 0.0225]], [0.0088, 0.0082], 14, { tone: 0.8 });
  // guard wires round the glass
  for (const [y, q] of [[-0.121, 0.0415], [-0.158, 0.0412]]) f.tube('iron', ring(q, y, 40), 0.0011, 6, { cap: false, tone: 2.2 });
  for (const s of [-1, 1]) for (const k of [-1, 1]) f.tube('iron', bend([[k * 0.026, -0.0965, s * 0.0215], [k * 0.0285, -0.121, s * 0.0305], [k * 0.02, -0.14, s * 0.0372], [k * 0.0285, -0.158, s * 0.0303], [k * 0.027, -0.186, s * 0.018]], 5), 0.0011, 6, { cap: false, tone: 2.2 });
  // soot and rust run where they like
  f.fine(() => {
    for (let i = 0; i < 7; i++) {
      const a = TAU * r();
      f.block('rust', [0.0512 * Math.sin(a), -0.2215 + jit(0.003), 0.0512 * Math.cos(a)], [0.006 + 0.008 * r(), 0.004, 0.0012], [0, a, jit(0.3)], { bevel: 0.0004, tone: 0.6 });
    }
  });
}

// a thick yellowed altar candle, burnt down unevenly, wax run and set down its sides and over your fingers
export function handcandle(f) {
  const { r, jit } = f;
  turned(f, 'tallow', [[0.026, -0.082], [0.0285, -0.0795], [0.029, -0.05], [0.0288, 0.02], [0.0285, 0.062], [0.0292, 0.0755], [0.0268, 0.0815], [0.0232, 0.0775], [0.014, 0.0705], [0.003, 0.069]], { rough: 0.02 });
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU + jit(0.25);
    const top = 0.0795 + jit(0.0025);
    const low = i % 3 ? 0.052 - 0.03 * r() : 0.03 - 0.03 * r();
    const at = (y, q) => [q * Math.sin(a + 0.6 * (top - y)), y, q * Math.cos(a + 0.6 * (top - y))];
    f.tube('tallow', [at(top, 0.0268), at(mix(top, low, 0.25), 0.0288), at(mix(top, low, 0.7), 0.0292), at(mix(top, low, 0.93), 0.0296), at(low, 0.0286)], [0.0022, 0.0032, 0.003, 0.0046, 0.002], 10, { rough: 0.08, tone: 1.06 });
  }
  f.tube('char', [[0, 0.069, 0], [0.0008, 0.078, 0], [0.0028, 0.0865, 0.0008]], [0.0019, 0.0017, 0.0013], 8);
}
// the flame, standing on a wick at the origin
export const WICK = { lamp: [0, -0.16, 0], candle: [0.0028, 0.084, 0.0008] };
export function handflame(f) {
  f.tube('glow:ember', [[0, 0, 0], [0, 0.006, 0], [0, 0.016, 0], [0, 0.03, 0], [0, 0.044, 0]], [0.0025, 0.0066, 0.0078, 0.0044, 0.0004], 14, { cap: false });
  f.tube('glow:candle', [[0, 0.001, 0.003], [0, 0.007, 0.004], [0, 0.015, 0.0045], [0, 0.027, 0.0025], [0, 0.036, 0]], [0.0018, 0.0052, 0.0063, 0.0036, 0.0003], 14, { cap: false });
}
