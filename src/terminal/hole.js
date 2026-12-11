// Black hole maths: light paths, disk crossings and infalling clumps (units: r_s = 1)

export const SHAPE = { rIn: 3, rOut: 14, rEscape: 60, camDist: 16, tanX: { wide: 14 / 30 / 0.55, tall: 14 / 30 / 0.92 }, incl: 16, roll: -12, cells: { font: 8, charW: 0.6, line: 1.2 } };

// Ray step length, shared with the shader
export const STEP = { k: 0.06, min: 0.01, max: 2.0 };
export const stepAt = (r) => Math.min(STEP.max, Math.max(STEP.min, STEP.k * r));
export const MAX_STEPS = 200;

// Disk spin in rad/s: Keplerian, 2.2 rad/s at r = 3
export const SPIN = 2.2;
export const omega = (r) => SPIN * Math.pow(3 / r, 1.5);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Follows one light ray: x'' = -1.5 h² x / |x|^5, velocity Verlet
export function trace(pos, dir, { steps = MAX_STEPS, rEscape = SHAPE.rEscape } = {}) {
  let x = [...pos];
  const d = len(dir);
  let v = [dir[0] / d, dir[1] / d, dir[2] / d];
  const h2 = dot(cross(x, v), cross(x, v));
  const acc = (p) => {
    const r = len(p);
    const k = (-1.5 * h2) / Math.pow(r, 5);
    return [p[0] * k, p[1] * k, p[2] * k];
  };
  const crossings = [];
  let a = acc(x);
  for (let i = 0; i < steps; i++) {
    const r = len(x);
    if (r < 1) return { end: 'horizon', dir: v, crossings };
    if (r > rEscape && dot(x, v) > 0) return { end: 'escape', dir: v.map((c) => c / len(v)), crossings };
    const dt = stepAt(r);
    const nx = [x[0] + v[0] * dt + 0.5 * a[0] * dt * dt, x[1] + v[1] * dt + 0.5 * a[1] * dt * dt, x[2] + v[2] * dt + 0.5 * a[2] * dt * dt];
    const na = acc(nx);
    v = [v[0] + 0.5 * (a[0] + na[0]) * dt, v[1] + 0.5 * (a[1] + na[1]) * dt, v[2] + 0.5 * (a[2] + na[2]) * dt];
    if ((x[1] > 0) !== (nx[1] > 0)) {
      const t = x[1] / (x[1] - nx[1]);
      const p = sub(x, sub(x, nx).map((c) => c * t));
      const rr = Math.hypot(p[0], p[2]);
      if (rr >= SHAPE.rIn && rr <= SHAPE.rOut) crossings.push({ r: rr, phi: Math.atan2(p[2], p[0]) });
    }
    x = nx;
    a = na;
  }
  const r = len(x);
  if (r < 1) return { end: 'horizon', dir: v, crossings };
  return { end: 'steps', dir: v.map((c) => c / len(v)), crossings };
}

// Small seeded random numbers
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Radius over one life: 14 down to 1.5, faster near the end
const fall = (u) => 1.5 + 12.5 * Math.pow(1 - u, 0.65);

// Infalling rock clumps at time t: [r, phi, size, fade] each
export function clumps(t, n = 28, seed = 7) {
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const rand = rng(seed * 7919 + i * 104729);
    const life = 18 + 12 * rand();
    const offset = rand();
    const phi0 = rand() * Math.PI * 2;
    const size = 0.35 + 0.55 * rand();
    const u = (((t / life + offset) % 1) + 1) % 1;
    // angle so far: Keplerian rate integrated over the fall
    const N = 24;
    let phi = phi0;
    for (let k = 0; k < N; k++) phi += omega(fall(((k + 0.5) / N) * u)) * ((u * life) / N);
    const r = fall(u);
    const birth = Math.min(1, u / 0.03);
    out.set([r, phi % (Math.PI * 2), size, birth * Math.min(1, Math.max(0, (r - 1.5) / 1.0))], i * 4);
  }
  return out;
}
