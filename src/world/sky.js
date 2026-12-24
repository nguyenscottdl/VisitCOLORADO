// The sky over Copper 9 through the day: cyan air, a dim green sun on a short low day, a big glowing body that rises at dusk, and electromagnetic weather

export const DAY = 24 * 60;
export const NOON = 0.5;
export const SUN_R = 0.012;
export const BODY_R = 0.11;

const BAKED = [0.431897652383141, 0.3909073659301114, 0.81280738747105];

// the time of day from the clock in seconds: 0 midnight, 0.5 noon
export const dayTime = (s) => (((s / DAY) % 1) + 1) % 1;

const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const dir = (az, el) => [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];

// where the sun and the body stand at a time of day, how strong and what colour their light is, and the colour of the air, the zenith and the sky light; noon is the direction the land's light was baked for
export function skyAt(time, { noon = BAKED } = {}) {
  const len = Math.hypot(noon[0], noon[1], noon[2]);
  const az0 = Math.atan2(noon[0], noon[2]);
  const el0 = Math.asin(noon[1] / len);
  const h = 2 * Math.PI * (time - NOON);
  const sunEl = (el0 + 0.15) * Math.cos(h) - 0.15;
  const sun = dir(az0 + 0.75 * Math.sin(h), sunEl);
  const bodyEl = 0.6 * Math.cos(2 * Math.PI * time) + 0.2;
  const body = dir(az0 + Math.PI - 0.9 * Math.sin(2 * Math.PI * time), bodyEl);
  const sy = Math.sin(sunEl);
  const day = sm(-0.03, 0.12, sy);
  const lit = sm(-0.12, 0.15, sy);
  const dusk = sm(-0.1, 0.05, sy) * (1 - sm(0.05, 0.3, sy));
  const bodyUp = sm(-0.03, 0.2, Math.sin(bodyEl)) * (1 - 0.7 * day);
  const moon = bodyUp * (1 - lit);
  const baked = sm(0.97, 0.995, (sun[0] * noon[0] + sun[1] * noon[1] + sun[2] * noon[2]) / len) * day;
  const fog = mix(mix([0.03, 0.065, 0.07], [0.3, 0.44, 0.45], lit), [0.26, 0.42, 0.37], 0.6 * dusk).map((v, i) => v + moon * [0.01, 0.025, 0.03][i]);
  return {
    time,
    sun,
    body,
    sunCol: mix([0.8, 0.9, 0.5], [0.66, 0.96, 0.68], sm(0, 0.3, sy)),
    sunI: 0.4 * day * sm(0, 0.35, sy),
    bodyCol: [0.55, 0.92, 0.75],
    bodyI: 0.075 * bodyUp,
    hemiSky: mix([0.1, 0.2, 0.22], [0.36, 0.58, 0.6], lit),
    hemiGround: mix([0.04, 0.06, 0.07], [0.16, 0.22, 0.22], lit),
    hemiI: 0.035 + 0.305 * lit + 0.025 * moon,
    fog,
    zenith: mix([0.01, 0.035, 0.04], [0.1, 0.3, 0.36], lit),
    bodyUp,
    stars: 1 - sm(-0.25, -0.02, sy),
    day,
    baked: baked < 1e-4 ? 0 : baked,
  };
}

const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
// smooth noise in 0..1 along x, and three octaves of it, from a seed
const noise1 = (x, seed) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * f * (f * (f * 6 - 15) + 10);
  return hash(i + seed * 1013) * (1 - u) + hash(i + 1 + seed * 1013) * u;
};
const fbm = (x, seed) => 0.55 * noise1(x, seed) + 0.3 * noise1(x * 2.7 + 5.3, seed + 1) + 0.15 * noise1(x * 7.1 + 1.9, seed + 2);
// the seed of Copper 9's sky
export const SEED = 9;

// electromagnetic weather at a clock second, from noise on a seed: how strong the aurora is, a surge that swells it, a brief flash, and the phase its curtains drift by; level fixes the activity from 0 quiet to 1 storm
export function emAt(s, { level = null, seed = SEED } = {}) {
  const phase = s % 1e5;
  const aurora = level ?? sm(0.44, 0.8, fbm(s / 600, seed));
  if (aurora <= 0) return { aurora: 0, surge: 0, flash: 0, phase };
  const surge = aurora * sm(0.56, 0.74, fbm(s / 28, seed + 7) + 0.08 * aurora);
  const j = Math.floor(s / 1.3);
  const v = s - 1.3 * j - 0.9 * hash(3 * j + seed);
  const len = 0.08 + 0.17 * hash(7 * j + 11 + seed);
  const flash = surge > 0.3 && hash(j + 37 + 17 * seed) < 0.45 * surge && v >= 0 && v < len ? surge * (1 - v / len) : 0;
  return { aurora, surge, flash, phase };
}
