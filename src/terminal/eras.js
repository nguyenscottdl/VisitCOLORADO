// Year compass timeline: one position s (0 = 1990 … 3 = Present) sets the whole scene

export const STOPS = [
  { id: '1990', label: '1990' },
  { id: '3050', label: '3050' },
  { id: '3090', label: '3090' },
  { id: 'present', label: 'Present' },
];
export const SEG = [4, 6, 7];
export const HOME_STOP = 1;
export const M_YOUNG = 0.12;
export const BURST_U = 0.42;
export const DIM = 0.15;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a * (1 - t) + b * t;

// Scene parameters at position s
export function eraAt(s) {
  s = Math.min(3, Math.max(0, s));
  const e = {
    s,
    planet: 1,
    ice: 0,
    clouds: 1,
    crater: 0,
    crack: 0,
    flash: 0,
    burst: 0,
    shake: 0,
    mass: 0,
    glow: 0,
    feed: 0,
    moon: { alpha: 1, swallow: 0 },
    saturn: { alpha: 1, swallow: 0 },
    debris: 0,
    clumps: 0,
    sky: 1,
    far: 1,
  };
  // 1990 → 3050: ice, thin clouds, the crater
  let u = clamp01(s);
  e.ice = sm(0, 0.8, u);
  e.clouds = 1 - 0.75 * sm(0.1, 0.9, u);
  e.crater = sm(0.4, 1, u);
  e.sky = mix(1, DIM, sm(0.2, 1, u));
  if (s < 1) return e;
  // 3050 → 3090: cracks, burst, the young hole, then its glow
  u = clamp01(s - 1);
  e.crack = sm(0, 0.4, u);
  e.flash = Math.max(0, 1 - Math.abs(u - BURST_U) / 0.06);
  e.planet = u < BURST_U ? 1 : 0;
  e.debris = u < BURST_U ? 0 : 1;
  e.burst = sm(BURST_U, 1, u);
  e.shake = u >= BURST_U && u <= BURST_U + 0.1 ? Math.sin((Math.PI * (u - BURST_U)) / 0.1) : 0;
  e.mass = M_YOUNG * sm(0.45, 0.6, u);
  e.glow = sm(0.62, 0.95, u);
  if (s < 2) return e;
  // 3090 → Present: the hole feeds and grows into today's image
  u = clamp01(s - 2);
  e.feed = sm(0, 0.9, u);
  e.mass = M_YOUNG ** (1 - sm(0.05, 1, u));
  e.moon = { alpha: 1 - sm(0.5, 0.6, u), swallow: sm(0.3, 0.6, u) };
  e.saturn = { alpha: 1 - sm(0.78, 0.85, u), swallow: sm(0.55, 0.85, u) };
  e.debris = 1 - e.feed;
  e.clumps = sm(0.8, 1, u);
  e.sky = mix(DIM, 1, sm(0.5, 1, u));
  e.far = 1 - sm(0.6, 0.9, u);
  return e;
}

// Story events passed between two positions
export function crossed(prev, s) {
  const out = [];
  const p = 1 + BURST_U;
  if (prev < p !== s < p) out.push('burst');
  if (prev < 2 && s >= 2) out.push('feed');
  return out;
}

// Moves s towards a stop, one segment per SEG seconds, twice as fast across several stops
export function createTimeline({ start = HOME_STOP } = {}) {
  let s = start;
  let target = start;
  let speed = 1;
  return {
    get s() {
      return s;
    },
    get target() {
      return target;
    },
    get moving() {
      return s !== target;
    },
    get speed() {
      return speed;
    },
    go(i) {
      target = Math.min(STOPS.length - 1, Math.max(0, Math.round(i)));
      speed = Math.abs(target - s) > 1 + 1e-9 ? 2 : 1;
    },
    step(dt, reduced = false) {
      if (reduced) s = target;
      let left = dt;
      while (s !== target && left > 0) {
        const dir = Math.sign(target - s);
        const k = Math.min(SEG.length - 1, Math.max(0, Math.floor(dir > 0 ? s : s - 1e-9)));
        const edge = dir > 0 ? Math.min(target, k + 1) : Math.max(target, k);
        const rate = speed / SEG[k];
        const need = Math.abs(edge - s) / rate;
        if (need <= left) {
          s = edge;
          left -= need;
        } else {
          s += dir * rate * left;
          left = 0;
        }
      }
      return s;
    },
  };
}
