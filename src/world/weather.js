// Copper 9 weather: day after day of it for each server, worked out from the clock and a seed

import { indoors } from './sites.js';
import { settle } from './snowpack.js';
import { DAY } from './sky.js';

export const WEATHERS = [
  { name: 'calm', snow: 0.15, wind: 2, fog: 0.25, cloud: 0.42, light: 1.0, temp: -34 },
  { name: 'clear', snow: 0, wind: 0.3, fog: 0.06, cloud: 0, light: 1.0, temp: -39 },
  { name: 'mist', snow: 0, wind: 0.8, fog: 0.8, cloud: 0.4, light: 0.9, temp: -31 },
  { name: 'overcast', snow: 0.1, wind: 4, fog: 0.4, cloud: 0.95, light: 0.8, temp: -40 },
  { name: 'snowfall', snow: 0.55, wind: 6, fog: 0.45, cloud: 0.8, light: 0.85, temp: -38 },
  { name: 'storm', snow: 0.85, wind: 14, fog: 0.65, cloud: 1, light: 0.7, temp: -44 },
  { name: 'whiteout', snow: 1.0, wind: 20, fog: 0.95, cloud: 1, light: 0.8, temp: -47 },
  { name: 'clearing', snow: 0.25, wind: 4, fog: 0.2, cloud: 0.4, light: 0.95, temp: -36 },
];
const TAU = 2 * Math.PI;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

// small seeded random numbers in [0, 1)
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// a 32-bit hash of a name, for seeding a server's sky
export function seedOf(text) {
  let h = 0x811c9dc5;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

// each kind of day at noon: its own wind, fog, cloud and light, and how far it swings between night and afternoon
const SKIES = {
  clear: { wind: 0.3, fog: 0.08, cloud: 0, light: 1, chill: 0, swing: 4.5 },
  broken: { wind: 2.6, fog: 0.22, cloud: 0.42, light: 0.97, chill: 0, swing: 2.8 },
  covered: { wind: 4.2, fog: 0.42, cloud: 0.94, light: 0.8, chill: 5, swing: 1.2 },
};
// when the mist comes, at dawn and at dusk, and how long it hangs, in days
const MISTS = [[0.29, 0.055], [0.71, 0.05]];

const dice = (k, seed, i) => rng((seed ^ Math.imul(k + 1, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)();
// a day's own warmth in °C: a slow drift over the days, and a little of its own
const drift = (k, seed) => {
  const at = (j) => dice(j, seed, 9) * 2 - 1;
  const [i, u] = [Math.floor(k / 3), sm(k / 3 - Math.floor(k / 3))];
  return -37 + 4.6 * (at(i) * (1 - u) + at(i + 1) * u) + 2.4 * (dice(k, seed, 1) * 2 - 1);
};
const skyOf = (k, seed) => {
  const q = dice(k, seed, 2);
  return q < 0.34 ? 'clear' : q < 0.64 ? 'broken' : 'covered';
};
const warmth = (k, seed) => drift(k, seed) - SKIES[skyOf(k, seed)].chill;
const days = new Map();
// the day that sec seconds falls in: its number n, its sky, its warmth in °C, how much warmer it is than the day before, how thick its mists are, and its storm { at, half, white } in days, or null
export function dayAt(sec, seed = 0) {
  const n = Math.floor(sec / DAY);
  const key = `${seed}:${n}`;
  let d = days.get(key);
  if (!d) {
    const sky = skyOf(n, seed);
    const temp = warmth(n, seed);
    const rise = temp - warmth(n - 1, seed);
    const storm = sky === 'covered' && dice(n, seed, 3) < 0.45 ? { at: 0.3 + 0.4 * dice(n, seed, 4), half: 0.09 + 0.08 * dice(n, seed, 5), white: dice(n, seed, 6) < 0.35 } : null;
    d = { n, sky, temp, rise, mist: storm ? 0 : sm((rise - 0.8) / 2), storm };
    if (days.size > 256) days.clear();
    days.set(key, d);
  }
  return d;
}

// one day's weather at u, 0 midnight to 1, before the next one has begun to show
function dayAtTime(d, u, seed) {
  const s = SKIES[d.sky];
  const w = { wind: s.wind, fog: s.fog, cloud: s.cloud, light: s.light, snow: 0, temp: d.temp + s.swing * Math.cos(TAU * (u - 0.58)), white: 0, mist: 0, storm: 0 };
  // flurries out of broken cloud, longer falls out of a covered sky
  const falls = 0.5 + 0.3 * Math.sin(TAU * (2.3 * u + dice(d.n, seed, 7))) + 0.2 * Math.sin(TAU * (5.1 * u + dice(d.n, seed, 8)));
  if (d.sky === 'broken') w.snow = 0.28 * sm((falls - 0.45) / 0.4);
  if (d.sky === 'covered') w.snow = 0.1 + 0.5 * sm((falls - 0.3) / 0.5);
  if (d.storm) {
    const k = sm((d.storm.half + 0.09 - Math.abs(u - d.storm.at)) / 0.09);
    const full = d.storm.white ? sm((0.6 * d.storm.half + 0.05 - Math.abs(u - d.storm.at)) / 0.08) : 0;
    const into = (v, a, b) => v + (a + (b - a) * full - v) * k;
    Object.assign(w, { wind: into(w.wind, 14, 19), fog: into(w.fog, 0.65, 0.95), cloud: into(w.cloud, 1, 1), light: into(w.light, 0.7, 0.8), snow: into(w.snow, 0.85, 1), temp: w.temp - 3 * k - 2 * full, storm: k, white: full });
  }
  w.mist = d.mist * Math.max(...MISTS.map(([at, wide]) => Math.exp(-(((u - at) / wide) ** 2))));
  w.fog = Math.max(w.fog, w.fog + (0.85 - w.fog) * w.mist);
  w.wind *= 1 - 0.7 * w.mist;
  return w;
}
const nameOf = (w) => (w.white > 0.5 ? 'whiteout' : w.storm > 0.5 ? 'storm' : w.mist > 0.5 ? 'mist' : w.cloud < 0.2 ? 'clear' : w.cloud < 0.7 ? 'calm' : w.snow > 0.35 ? 'snowfall' : 'overcast');

// the weather at sec seconds: snow, fog, cloud, gust and light 0..1, wind m/s, dir (where it comes from, 0 = north, clockwise) and prevail (the steady wind it wanders round), temp °C
export function weatherAt(sec, seed = 0) {
  const d = dayAt(sec, seed);
  const u = sec / DAY - d.n;
  const w = dayAtTime(d, u, seed);
  // one day runs into the next over the hours round midnight
  const over = u > 0.5 ? sm((u - 0.93) / 0.14) : 1 - sm((u + 0.07) / 0.14);
  if (over > 0) {
    const o = dayAtTime(dayAt(sec + (u > 0.5 ? DAY : -DAY), seed), u > 0.5 ? u - 1 : u + 1, seed);
    for (const k in w) w[k] += (o[k] - w[k]) * over;
  }
  const r = rng(seed);
  const p = [r(), r(), r(), r(), r(), r()].map((x) => x * TAU);
  const gust = clamp01(0.5 + 0.28 * Math.sin((TAU * sec) / 13 + p[0]) + 0.14 * Math.sin((TAU * sec) / 5.9 + p[1]) + 0.06 * Math.sin((TAU * sec) / 3.1 + p[2]));
  return {
    snow: clamp01(w.snow),
    wind: Math.max(0, w.wind),
    prevail: p[3],
    dir: p[3] + 0.4 * Math.sin((TAU * sec) / 1700 + p[4]) + 0.15 * Math.sin((TAU * sec) / 310 + p[5]),
    gust,
    fog: clamp01(w.fog),
    cloud: clamp01(w.cloud),
    light: clamp01(w.light),
    temp: w.temp,
    name: nameOf(w),
  };
}

// today and tomorrow in words, from what the sky and the glass say
export function outlook(sec, seed = 0) {
  const [d, next] = [dayAt(sec, seed), dayAt(sec + DAY, seed)];
  const today = [{ clear: 'clear skies, no wind', broken: 'broken cloud', covered: 'covered skies' }[d.sky], d.storm ? 'a storm building' : '', d.mist > 0.4 ? 'mist at dawn and dusk' : ''];
  const turn = next.rise > 1 ? 'warmer' : next.rise < -1 ? 'colder' : 'much the same';
  return { today: today.filter(Boolean).join(', '), tomorrow: `${turn}, ${{ clear: 'clearing', broken: 'some cloud', covered: 'closing in' }[next.sky]}` };
}

// a strong magnetic event drives the cloud, fog and snow off, and stills the wind
export function clearedBy(w, em) {
  const k = sm(((em?.aurora ?? 0) - 0.5) / 0.4);
  if (!k) return w;
  return { ...w, cloud: (w.cloud ?? 0) * (1 - 0.8 * k), fog: w.fog * (1 - 0.65 * k), snow: w.snow * (1 - 0.8 * k), wind: w.wind * (1 - 0.5 * k), light: w.light + (1 - w.light) * k };
}

// how much snow lies at sec seconds, 0..1: what the last forty minutes of weather have left
export function laidBy(sec, seed = 0) {
  let lies = 0.4;
  for (let s = sec - 2400; s < sec; s += 20) lies = settle(lies, weatherAt(s, seed).snow, 20);
  return lies;
}

// how much of the wind reaches (x, z): 0.15 under a roof, 0.35 in a block's lee, 1 in the open, eased in between
export function shelterAt(x, z, dir, blocks) {
  if (indoors(x, z)) return 0.15;
  const dx = -Math.sin(dir);
  const dz = Math.cos(dir);
  let lee = 0;
  for (const b of blocks) {
    const vx = x - b.x;
    const vz = z - b.z;
    const along = vx * dx + vz * dz;
    if (along <= 0) continue;
    const across = Math.abs(vx * dz - vz * dx);
    const half = Math.max(b.w, b.d) / 2;
    const reach = half + 1.5 * b.h;
    lee = Math.max(lee, clamp01((half + 2 - across) / 4) * clamp01((reach + 3 - along) / 6) * clamp01(along / 2));
  }
  return 1 - 0.65 * lee;
}

// how much of the wind the land upwind lets through to (x, z): 0.3 right under a bank, 1 on the flat
export function leeAt(land, x, z, dir) {
  const here = land.height(x, z) + 0.6;
  let lee = 0;
  for (const d of [3, 6, 10, 16, 26]) lee = Math.max(lee, clamp01(((land.height(x + Math.sin(dir) * d, z - Math.cos(dir) * d) - here) / d - 0.08) / 0.24));
  return 1 - 0.7 * lee;
}

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const snowWord = (s) => (s < 0.2 ? 'flurries' : s < 0.45 ? 'light snow' : s < 0.7 ? 'snow' : s < 0.95 ? 'heavy snow' : 'whiteout');

// one line for the readout: −41 °C · wind 14 m/s NW · heavy snow
export function describe(w) {
  const t = Math.round(w.temp);
  const at = Math.round((((w.dir % TAU) + TAU) % TAU) / (TAU / 8)) % 8;
  return `${t < 0 ? '−' : ''}${Math.abs(t)} °C · wind ${Math.round(w.wind)} m/s ${POINTS[at]} · ${snowWord(w.snow)}`;
}
