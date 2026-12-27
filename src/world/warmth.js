// Keeping warm on Copper 9: how cold it feels, what the cold takes out of you, the fires that give it back, and the wood they burn

import { planScatter } from './scatter.js';
import { planScenery } from './scenery.js';

// near, edge: metres of a fire's full heat and of its last; heat: seconds to warm through; wake: warmth left after passing out; start, stick, most: seconds of burning; ash, bury: seconds a fire you built lies in ashes and is then snowed under; the rest in sticks and metres
// blow: the wind in m/s no flame lives in; catch: seconds a new one takes to catch in the calm; glow: seconds its embers stay hot
export const WARM = { near: 4.5, edge: 9, heat: 32, wake: 0.45, start: 900, stick: 90, most: 1200, embers: 60, kindle: 2, build: 3, carry: 8, reach: 2.6, regrow: 900, unseen: 70, ash: 30, bury: 40, blow: 9, catch: 4, glow: 110 };
const HALF = 1800;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// how cold it feels in °C: the wind that reaches you takes its share
export const felt = (w, shelter = 1) => w.temp - 1.1 * w.wind * (0.7 + 0.6 * (w.gust ?? 0.5)) * shelter;

// your warmth, 1 warm to 0 frozen
export function createWarmth({ heat = 1 } = {}) {
  return {
    get heat() {
      return heat;
    },
    set heat(v) {
      heat = clamp01(v);
    },
    // how fast you still walk, and how far frost has crept over the view
    get pace() {
      return 0.6 + 0.4 * sm(0, 0.35, heat);
    },
    get frost() {
      return 1 - sm(0, 0.6, heat);
    },
    get word() {
      return heat > 0.6 ? 'warm' : heat > 0.35 ? 'chilly' : heat > 0.15 ? 'cold' : 'freezing';
    },
    // dt seconds in air that feels like felt °C, by a fire giving 0..1 of its heat; running keeps some warmth in
    step(dt, { felt: air = -36, fire = 0, run = false } = {}) {
      const loss = (2 ** ((-36 - air) / 20) / HALF) * (run ? 0.75 : 1);
      heat = clamp01(heat + dt * (fire / WARM.heat - loss * (1 - fire)));
      return heat;
    },
  };
}

// how many seconds of wood a fire burns each second, faster in the wind, slower behind a stove's shut door
export const pace = (f) => (1 + 0.09 * f.wind) * (f.shut ? 0.55 : 1);
// the sticks it takes to feed or light a fire
const needs = (f) => (f.fuel > 0 || (f.heat > 0.2 && !f.laid) ? 1 : Math.max(0, WARM.kindle - Math.floor(f.laid / WARM.stick + 0.01)));

// the fires: spots are where they stand; hearths start cold, wild ones burn for ever on their own and pits wait to be built on
export function createHearths(spots = []) {
  const fires = spots.map((s, i) => {
    const lit = !s.out && !s.pit;
    return { i, x: s.x, z: s.z, door: s.door ?? null, pit: Boolean(s.pit), wild: Boolean(s.wild), on: !s.pit, fuel: s.wild ? Infinity : lit ? WARM.start : 0, level: lit ? 1 : 0, heat: lit ? 1 : 0, catching: 1, laid: 0, wind: 0, blown: false };
  });
  const gap = (f, x, z) => Math.hypot(f.x - x, f.z - z);
  const nearest = (x, z, fits) => fires.filter(fits).sort((a, b) => gap(a, x, z) - gap(b, x, z))[0] ?? null;
  return {
    fires,
    // burns dt seconds of wood in the wind that reaches each fire, in m/s; a new flame has to catch, one in the open wind is blown out, and each sinks over its last minute
    burn(dt, wind = 0) {
      for (const f of fires) {
        if (!f.on || f.wild) continue;
        f.wind = typeof wind === 'function' ? wind(f) : wind;
        const gust = f.wind / WARM.blow;
        if (f.fuel > 0 && f.catching < 1) f.catching = Math.min(1, f.catching + (dt * (1 - gust ** 1.5)) / WARM.catch);
        else f.fuel = Math.max(0, f.fuel - dt * pace(f));
        if (f.fuel > 0 && (f.catching <= 0 || (f.fuel < WARM.embers && gust > 1.6))) Object.assign(f, { blown: true, laid: Math.max(f.catching < 1 ? WARM.kindle * WARM.stick : 0, f.fuel), fuel: 0, catching: 1 });
        const caught = f.fuel > 0 && f.catching === 1;
        f.heat = caught ? f.heat + (1 - f.heat) * (1 - Math.exp(-dt / 15)) : Math.max(0, f.heat - (dt * (1 + gust)) / WARM.glow);
        const want = caught ? 0.3 + 0.7 * clamp01(f.fuel / WARM.embers) : f.fuel > 0 ? 0.06 + 0.3 * f.catching : 0;
        f.level += (want - f.level) * (1 - Math.exp(-dt * (f.blown ? 3 : 0.9)));
        if (f.level < 0.01 && !f.fuel) f.level = 0;
        if (!f.pit) continue;
        // one you built goes for good once it has lain cold
        f.cold = f.level || f.fuel || f.heat ? 0 : (f.cold ?? 0) + dt;
        f.gone = clamp01((f.cold - WARM.ash) / WARM.bury);
        if (f.gone === 1) (f.on = false), (f.laid = 0);
      }
    },
    // how much heat reaches (x, z), 0..1, a little of it from embers
    glow: (x, z) => fires.reduce((k, f) => Math.max(k, Math.max(f.level, 0.3 * f.heat) * (1 - sm(WARM.near, WARM.edge, gap(f, x, z)))), 0),
    near: (x, z, reach = WARM.reach) => nearest(x, z, (f) => f.on && !f.wild && gap(f, x, z) <= reach),
    // the same, every one of them
    around: (x, z, reach = WARM.reach) => fires.filter((f) => f.on && !f.wild && gap(f, x, z) <= reach),
    needs,
    // puts wood on and returns how many sticks it took: one on flames or hot embers, two to light a dead fire, fewer where some lie; null when it can't
    feed(f, wood) {
      const n = needs(f);
      if (wood < n || f.fuel > WARM.most - WARM.stick / 2) return null;
      if (!f.fuel) Object.assign(f, { catching: f.heat > 0.2 ? 0.7 : 0.35, blown: false, fuel: f.laid, laid: 0 });
      f.fuel = Math.min(WARM.most, f.fuel + n * WARM.stick);
      return n;
    },
    // lights a new fire at (x, z) on a spare pit, else on the one burnt lowest; null when there is none
    build(x, z) {
      const f = fires.filter((q) => q.pit).sort((a, b) => a.on - b.on || a.fuel - b.fuel)[0];
      return f ? Object.assign(f, { x, z, on: true, fuel: WARM.build * WARM.stick, level: 0.05, heat: 0, catching: 0.35, laid: 0, blown: false, cold: 0, gone: 0 }) : null;
    },
    // the fire you wake by: the nearest one burning out in the valley, else the nearest that can be
    haven: (x, z) => nearest(x, z, (f) => f.on && !f.door && f.fuel > 0) ?? nearest(x, z, (f) => f.on && !f.door),
  };
}

// wood lying about: things are { x, z, yaw, half, n, ref }, lying half metres each way along yaw and giving n sticks once; piles { x, z, logs } give a stick a log until none is left; ref is what it is drawn as
export function createWoods(things = [], piles = []) {
  const all = [...things.map((t) => ({ ...t, full: t.n, until: -1 })), ...piles.map((p, i) => ({ x: p.x, z: p.z, yaw: p.yaw ?? 0, half: 0.6, n: p.logs ?? 24, full: p.logs ?? 24, pile: true, until: -1, ref: { stack: i } }))];
  const cells = new Map();
  // what is short of its wood until the wind brings more down
  const short = new Set();
  const key = (x, z) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`;
  for (const t of all)
    for (const k of new Set([-1, -0.5, 0, 0.5, 1].map((q) => key(t.x + q * t.half * Math.cos(t.yaw), t.z - q * t.half * Math.sin(t.yaw))))) cells.set(k, [...(cells.get(k) ?? []), t]);
  // how far (x, z) is from the length of a thing
  const off = (t, x, z) => {
    const [dx, dz, c, s] = [x - t.x, z - t.z, Math.cos(t.yaw), Math.sin(t.yaw)];
    return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - t.half), dx * s + dz * c);
  };
  // the wood within reach, nearest first
  function around(x, z) {
    const out = new Map();
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const t of cells.get(key(x + 8 * i, z + 8 * j)) ?? []) {
          const d = off(t, x, z) - (t.pile ? 0.7 : 0);
          if (d < 1.7 && t.n > 0) out.set(t, d);
        }
    return [...out].sort((a, b) => a[1] - b[1]).map(([t]) => t);
  }
  return {
    around,
    near: (x, z) => around(x, z)[0] ?? null,
    // takes what your arms still hold, and returns how many sticks; what lay by itself is gone whole
    take(t, wood = 0, now = 0) {
      const n = Math.max(0, Math.min(t.n, WARM.carry - wood));
      if (!n) return 0;
      t.n = t.pile ? t.n - n : 0;
      t.until = now + WARM.regrow;
      short.add(t);
      return n;
    },
    // what is whole again at now seconds, far enough from (x, z) that you do not see it come
    due(now, x, z) {
      const out = [...short].filter((t) => now >= t.until && Math.hypot(t.x - x, t.z - z) > WARM.unseen);
      for (const t of out) (short.delete(t), (t.n = t.full));
      return out;
    },
  };
}

// every fallen tree and dry bush in the valley
export function woodsOf(land) {
  if (!land) return [];
  const out = planScenery(land).items.filter((it) => it.id === 'log').map((it, i) => ({ x: it.x, z: it.z, yaw: it.yaw, half: 4, n: 4, ref: { log: i } }));
  planScatter(land).each(({ x, z, yaw, size, kind }, i) => {
    if (kind === 'fallen') out.push({ x, z, yaw, half: 2.6 * size, n: 3, ref: { scatter: i } });
    else if (kind === 'brush') out.push({ x, z, yaw, half: 0.3, n: 1, ref: { scatter: i } });
  });
  return out;
}
