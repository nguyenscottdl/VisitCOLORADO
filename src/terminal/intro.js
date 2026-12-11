// Opening timeline: pulled in, CRT off, warp, arrival

export const INTRO = { pull: 0.8, line: 1.05, off: 1.2, warp: 2.8, end: 3.6, far: 400, near: 22 };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => x * x * (3 - 2 * x);
const easeOut = (x) => 1 - (1 - x) ** 3;
const logLerp = (a, b, k) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * k);
const hash = (k) => (((Math.sin(k * 12.9898 + 4.1) * 43758.5453) % 1) + 1) % 1;

// What the opening shows at t seconds
export function introAt(t, { home = 16, reduced = false } = {}) {
  const I = INTRO;
  if (reduced || t >= I.end) return { phase: 'done', pull: 1, sx: 1, sy: 1, flash: 0, snap: 0, scene: 1, dist: home, streak: 0, power: 1 };
  const phase = t < I.pull ? 'pull' : t < I.off ? 'off' : t < I.warp ? 'warp' : 'arrive';
  const w = clamp01((t - I.off) / (I.warp - I.off));
  const a = clamp01((t - I.warp) / (I.end - I.warp));
  let dist = I.far;
  if (t >= I.warp) dist = logLerp(I.near, home, easeOut(a));
  else if (t >= I.off) dist = logLerp(I.far, I.near, ease(w));
  // glass frame flickers on
  let power = 0;
  if (t >= I.warp) power = a > 0.6 || hash(Math.floor(a * 16)) > 0.35 ? a : a * 0.2;
  return {
    phase,
    pull: clamp01(t / I.pull),
    sy: 1 - 0.996 * ease(clamp01((t - I.pull) / (I.line - I.pull))),
    sx: 1 - 0.99 * ease(clamp01((t - I.line) / (I.off - I.line))),
    flash: Math.exp(-(((t - I.line) / 0.09) ** 2)),
    snap: t < I.off ? 1 : 0,
    scene: ease(clamp01((t - I.off) / 0.3)),
    dist,
    streak: phase === 'warp' ? Math.sin(Math.PI * w) ** 1.5 : 0,
    power: clamp01(power),
  };
}
