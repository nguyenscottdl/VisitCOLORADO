// Red Rocks: Morrison's weather and sunset for the hero

import { describe } from '../modules/weather.js';
import { isMetric, elev } from '../modules/units.js';

const URL =
  'https://api.open-meteo.com/v1/forecast?latitude=39.665&longitude=-105.206' +
  '&current=temperature_2m,weather_code&daily=sunset&temperature_unit=fahrenheit' +
  '&timezone=America%2FDenver&forecast_days=1';
const CACHE = 'rr-wx-v1';
const TTL = 15 * 60 * 1000;
const ELEV_FT = 6450;

const store = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/** Today's Morrison weather, from a 15-minute cache or Open-Meteo; null when it can't be had. */
export async function fetchMorrison({ fetchImpl = fetch, storage = store(), now = Date.now() } = {}) {
  try {
    const hit = JSON.parse(storage?.getItem(CACHE) || 'null');
    if (hit && now - hit.at < TTL && hit.w) return hit.w;
  } catch {
    /* a broken cache is refetched */
  }
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => ctl?.abort(), 8000);
  try {
    const res = await fetchImpl(URL, { signal: ctl?.signal });
    if (!res.ok) return null;
    const j = await res.json();
    const tempF = j?.current?.temperature_2m;
    const code = j?.current?.weather_code;
    const sunset = String(j?.daily?.sunset?.[0] || '').slice(11, 16);
    if (!Number.isFinite(tempF) || !Number.isFinite(code) || !/^\d\d:\d\d$/.test(sunset)) return null;
    const w = { tempF, code, sunset };
    try {
      storage?.setItem(CACHE, JSON.stringify({ at: now, w }));
    } catch {
      /* storage full or blocked */
    }
    return w;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The hero's line: the weather when there is some, the elevation when there isn't. */
export function weatherLine(w) {
  if (!w) return `Morrison · ${elev(ELEV_FT)}`;
  const t = isMetric() ? `${Math.round(((w.tempF - 32) * 5) / 9)}°C` : `${Math.round(w.tempF)}°F`;
  return `Morrison · ${t} · ${describe(w.code)[0].toLowerCase()} · sunset ${w.sunset}`;
}

/** Fills the element now, every 15 minutes, and when the units change. */
export function initWeather(el) {
  if (!el) return;
  let w = null;
  const render = () => {
    el.textContent = weatherLine(w);
  };
  const load = async () => {
    w = (await fetchMorrison()) || w;
    render();
  };
  render();
  load();
  setInterval(load, TTL);
  document.addEventListener('rm:unit', render);
}
