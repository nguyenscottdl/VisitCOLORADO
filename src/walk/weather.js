/* Walk mode: the weather on the walk.

   By default it is the live weather at the route's own station (the site's
   conditions feed already caches it for the session in rm-wx-v1; nothing new
   is fetched from outside, only the site's own stations list). Without a
   fresh reading it falls back to typical weather for the season. The walker
   can also pick one: clear, windy, rain, a thunderstorm or snow.

   It produces a handful of numbers that everything else reads:
   - rain, snow: how hard it falls now (0..1);
   - wind: strength with gusts (0..1), and its direction (a westerly that
     wanders a little: the prevailing wind over the Rockies);
   - cloud: how overcast (0..1), which dims the sun and softens shadows;
   - cover: fresh snow that has settled (builds while it snows, melts after);
   - wet: how wet the ground is (rises in rain, dries slowly);
   - flash: a lightning flash in a storm (never under reduced motion).
   Changes ease in over a few seconds, so a shower arrives rather than
   switches on. */

import { fetchJSON } from '../modules/util.js';

const MODES = ['live', 'clear', 'wind', 'rain', 'storm', 'snow'];
export const WEATHER = {
  live: { glyph: '◌', label: 'Live' },
  clear: { glyph: '☀', label: 'Clear', rain: 0, snow: 0, wind: 0.15, cloud: 0.1 },
  wind: { glyph: '≋', label: 'Windy', rain: 0, snow: 0, wind: 0.9, cloud: 0.4 },
  rain: { glyph: '☂', label: 'Rain', rain: 0.75, snow: 0, wind: 0.35, cloud: 0.9 },
  storm: { glyph: 'ϟ', label: 'Thunderstorm', rain: 1, snow: 0, wind: 0.75, cloud: 1, storm: true },
  snow: { glyph: '❄', label: 'Snow', rain: 0, snow: 0.8, wind: 0.3, cloud: 0.85 },
};
// what an ordinary day is like in each season, when there is no live reading
const TYPICAL = {
  summer: { label: 'Typical summer day', rain: 0, snow: 0, wind: 0.3, cloud: 0.25 },
  autumn: { label: 'Typical autumn day', rain: 0, snow: 0, wind: 0.55, cloud: 0.3 },
  winter: { label: 'Typical winter day', rain: 0, snow: 0.3, wind: 0.45, cloud: 0.6 },
  spring: { label: 'Typical spring day', rain: 0.35, snow: 0, wind: 0.4, cloud: 0.7 },
};

/** A WMO weather code and wind (mph) as targets. */
function fromCode(k, mph) {
  const wind = Math.max(0.05, Math.min(1, (mph - 3) / 28));
  if (k >= 95) return { rain: 1, snow: 0, wind: Math.max(wind, 0.55), cloud: 1, storm: true, what: 'Thunderstorm' };
  if (k === 71 || k === 77 || k === 85) return { rain: 0, snow: 0.5, wind, cloud: 0.85, what: 'Light snow' };
  if (k === 73) return { rain: 0, snow: 0.75, wind, cloud: 0.9, what: 'Snow' };
  if (k === 75 || k === 86) return { rain: 0, snow: 1, wind, cloud: 0.95, what: 'Heavy snow' };
  if (k >= 51 && k <= 57) return { rain: 0.35, snow: 0, wind, cloud: 0.85, what: 'Drizzle' };
  if (k === 61 || k === 80 || k === 66) return { rain: 0.5, snow: 0, wind, cloud: 0.85, what: 'Light rain' };
  if (k === 63 || k === 81) return { rain: 0.75, snow: 0, wind, cloud: 0.9, what: 'Rain' };
  if (k === 65 || k === 82 || k === 67) return { rain: 1, snow: 0, wind, cloud: 0.95, what: 'Heavy rain' };
  if (k === 45 || k === 48) return { rain: 0, snow: 0, wind, cloud: 0.9, fog: 1, what: 'Fog' };
  if (k === 3) return { rain: 0, snow: 0, wind, cloud: 0.8, what: 'Overcast' };
  if (k === 2) return { rain: 0, snow: 0, wind, cloud: 0.45, what: 'Partly cloudy' };
  return { rain: 0, snow: 0, wind, cloud: 0.1, what: k === 1 ? 'Mainly clear' : 'Clear' };
}

/**
 * @param {{route: any, reduced: boolean, season: () => string, onThunder?: (delay: number, k: number) => void}} o
 */
export function createWeather(o) {
  const { route, reduced } = o;
  let mode = 'live';
  let live = null; // { targets, where, at }
  const s = { rain: 0, snow: 0, wind: 0.2, gust: 0.2, cloud: 0.2, fog: 0, storm: false, cover: 0, wet: 0, flash: 0, dirX: 1, dirZ: 0 };
  let first = true;
  let nextBolt = 0;
  let bolt = null; // { t0, k }

  // the route's station, if the conditions feed has read it this session
  const ready = (async () => {
    try {
      const cached = JSON.parse(sessionStorage.getItem('rm-wx-v1') || 'null');
      if (!cached?.data || Date.now() - cached.t > 3 * 3600e3) return;
      const stations = await fetchJSON('Assets/Data/stations.json');
      const i = stations.findIndex((st) => st.id === route.station);
      const cur = cached.data[i]?.current;
      if (i < 0 || !cur || cached.data.length !== stations.length) return;
      live = { targets: fromCode(cur.weather_code, cur.wind_speed_10m ?? 6), where: stations[i].name, at: cached.t };
    } catch {
      /* no live reading: typical weather */
    }
  })();

  function targets() {
    if (mode !== 'live') return WEATHER[mode];
    return live?.targets || TYPICAL[o.season()] || TYPICAL.summer;
  }

  return {
    s,
    ready,
    get mode() {
      return mode;
    },
    /** Glyph for the HUD button. */
    get glyph() {
      if (mode !== 'live') return WEATHER[mode].glyph;
      const t = targets();
      return t.storm ? 'ϟ' : t.snow > 0.2 ? '❄' : t.rain > 0.2 ? '☂' : t.wind > 0.6 ? '≋' : t.cloud > 0.6 ? '☁' : '☀';
    },
    /** "Live at Aspen: Light snow", "Rain", "Typical winter day". */
    get label() {
      if (mode !== 'live') return WEATHER[mode].label;
      if (live) return `Live at ${live.where}: ${live.targets.what}`;
      return (TYPICAL[o.season()] || TYPICAL.summer).label;
    },
    set(m) {
      if (MODES.includes(m)) mode = m;
      nextBolt = 0;
    },
    cycle() {
      mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
      nextBolt = 0;
      return mode;
    },
    /** Advance by dt seconds at time t (seconds). */
    update(dt, t) {
      const g = targets();
      const k = first || reduced ? 1 : Math.min(1, dt / 4);
      first = false;
      s.rain += ((g.rain || 0) - s.rain) * k;
      s.snow += ((g.snow || 0) - s.snow) * k;
      s.wind += ((g.wind ?? 0.2) - s.wind) * k;
      s.cloud += ((g.cloud ?? 0.2) - s.cloud) * k;
      s.fog += ((g.fog || 0) - s.fog) * k;
      s.storm = Boolean(g.storm);
      // gusts: the wind swells and drops; the direction wanders around west → east
      s.gust = s.wind * (0.72 + 0.28 * Math.sin(t * 0.5) * Math.sin(t * 0.17 + 1));
      const a = -0.25 + 0.35 * Math.sin(t * 0.021);
      s.dirX = Math.cos(a);
      s.dirZ = Math.sin(a);
      // fresh snow settles while it snows and melts slowly after; the ground wets and dries
      const winter = o.season() === 'winter';
      if (s.snow > 0.05) s.cover = Math.min(1, s.cover + (dt * s.snow) / 45);
      else s.cover = Math.max(0, s.cover - dt / (winter ? 400 : 140));
      if (s.rain > 0.05) s.wet = Math.min(1, s.wet + (dt * s.rain) / 14);
      else s.wet = Math.max(0, s.wet - dt / 90);
      // lightning: a flash, its thunder a few seconds later (heard, never flashed, under reduced motion)
      s.flash = 0;
      if (s.storm) {
        if (!nextBolt) nextBolt = t + 6 + Math.random() * 10;
        if (t > nextBolt) {
          const dist = Math.random();
          bolt = { t0: t, k: 1 - dist * 0.6 };
          nextBolt = t + 14 + Math.random() * 26;
          o.onThunder?.(0.8 + dist * 6, bolt.k);
        }
        if (bolt && !reduced) {
          const e = t - bolt.t0;
          // two quick pulses, then gone
          s.flash = e < 0.09 ? bolt.k : e < 0.16 ? 0 : e < 0.3 ? bolt.k * 0.6 : 0;
          if (e > 0.4) bolt = null;
        }
      } else {
        nextBolt = 0;
        bolt = null;
      }
    },
  };
}
