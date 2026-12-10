/* Aspen's earth and wind: the Maroon Bells trail card (tours.json) and live
   weather for the Aspen station (Open-Meteo, the same feed as the main site).
   The °F · mi / °C · km toggle here is the site-wide one (localStorage rm-unit). */

import { fetchJSON, esc } from '../modules/util.js';
import { describe } from '../modules/weather.js';
import { isMetric, speed, depth, setUnitSystem, unitsAttr, convertText } from '../modules/units.js';
import { denverTime } from '../modules/clock.js';

const TOUR = 'maroon-bells';
const STATION = 'aspen';
const WX_CACHE = 'rm-wx-v1'; // the main site's cache: reuse it when it is fresh
const OWN_CACHE = 'ewf-wx-v1';
const TTL = 15 * 60 * 1000;

const GLYPH = {
  clear: ['  \\ | /  ', '-- (O) --', '  / | \\  '],
  night: ['   .--.  ', "  (  (  *", "   `--'  "],
  partly: ['  \\  .-.  ', ' -O-(   ). ', "    `---' "],
  cloud: ['   .--.   ', ' .(    ). ', '(___.__)_ '],
  fog: [' _ - _ - _', '- _ - _ - ', ' _ - _ - _'],
  drizzle: ['   .--.  ', ' .(    ). ', "  ' ' ' '"],
  rain: ['   .--.  ', ' .(    ). ', '  / / / /'],
  snow: ['   .--.  ', ' .(    ). ', '  * * * *'],
  storm: ['   .--.  ', ' .(    ). ', '   /_ /_ '],
};

const temp = (f) => (f == null ? '--' : isMetric() ? Math.round(((f - 32) * 5) / 9) : Math.round(f));
const unitLabel = () => (isMetric() ? '°C' : '°F');
const weekday = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
const units = (s) => `data-units="${unitsAttr(s)}"`;

export async function initTown() {
  const earth = document.getElementById('earthBody');
  const wind = document.getElementById('windBody');
  let wx = null;
  let at = 0;

  /* ---------- Earth: the Maroon Bells ---------- */
  fetchJSON('Assets/Data/tours.json')
    .then((tours) => {
      const t = tours.find((x) => x.id === TOUR);
      if (!t || !earth) return;
      document.getElementById('earthTitle').textContent = t.title;
      const chip = (k, v) => `<div><dt class="kicker">${k}</dt><dd ${units(v)}>${esc(convertText(v))}</dd></div>`;
      earth.innerHTML = `
        <p>${esc(t.summary)}</p>
        <dl class="ew-facts mono">
          ${chip('Distance', t.distance)}
          ${chip('Climb', t.gain)}
          ${chip('High point', t.high)}
          ${chip('Season', t.season)}
        </dl>
        <p class="ew-el__links">
          <a class="pill pill--sm pill--dark" href="./#route=${esc(t.id)}">Open the route <span class="arrow" aria-hidden="true">↗</span></a>
          <span class="mono ew-muted">3D view · trail guide · trip log</span>
        </p>`;
    })
    .catch(() => {
      if (earth) earth.innerHTML = '<p class="mono ew-muted">The trail notes did not load.</p>';
    });

  /* ---------- Wind: Aspen right now ---------- */
  let station = null;
  let index = -1;
  try {
    const stations = await fetchJSON('Assets/Data/stations.json');
    index = stations.findIndex((s) => s.id === STATION);
    station = stations[index];
  } catch {
    /* handled below */
  }

  const fromCache = () => {
    try {
      const own = JSON.parse(sessionStorage.getItem(OWN_CACHE) || 'null');
      if (own && Date.now() - own.t < TTL) return own;
      const main = JSON.parse(sessionStorage.getItem(WX_CACHE) || 'null');
      if (main && Date.now() - main.t < TTL && main.data?.[index]?.current) return { t: main.t, data: main.data[index] };
    } catch {
      /* ignore */
    }
    return null;
  };

  async function load() {
    const hit = fromCache();
    if (hit) {
      [wx, at] = [hit.data, hit.t];
      return;
    }
    const q = [
      `latitude=${station.lat}`,
      `longitude=${station.lon}`,
      `elevation=${Math.round(station.elevFt * 0.3048)}`,
      'current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day,snowfall',
      'daily=weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum',
      'temperature_unit=fahrenheit',
      'wind_speed_unit=mph',
      'precipitation_unit=inch',
      'timezone=auto',
      'forecast_days=4',
    ].join('&');
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    wx = await res.json();
    at = Date.now();
    try {
      sessionStorage.setItem(OWN_CACHE, JSON.stringify({ t: at, data: wx }));
    } catch {
      /* ignore */
    }
  }

  function render() {
    if (!wind) return;
    if (!wx) {
      wind.innerHTML = '<p class="mono ew-muted">The sky could not be read just now. Check the <a href="https://www.weather.gov/gjt/">NWS Grand Junction forecast</a>.</p>';
      return;
    }
    const cur = wx.current;
    const day = wx.daily;
    const [label, kind] = describe(cur.weather_code);
    const g = kind === 'clear' && cur.is_day === 0 ? 'night' : kind;
    const snowToday = day.snowfall_sum?.[0] ?? 0;
    const days = [0, 1, 2]
      .map((k) => `<li><span>${k === 0 ? 'Today' : weekday(day.time[k])}</span><span>${temp(day.temperature_2m_max[k])}° / ${temp(day.temperature_2m_min[k])}°</span></li>`)
      .join('');
    wind.innerHTML = `
      <div class="ew-wx__now">
        <p class="ew-wx__temp">${temp(cur.temperature_2m)}<sup>${unitLabel()}</sup></p>
        <pre class="ew-wx__glyph" aria-hidden="true">${esc(GLYPH[g].join('\n'))}</pre>
      </div>
      <p>${esc(label)} · feels like ${temp(cur.apparent_temperature)}°</p>
      <p class="mono">Wind ${speed(cur.wind_speed_10m)}${snowToday >= 0.1 ? ` · ${depth(snowToday)} snow today` : ''}</p>
      <ol class="mono ew-wx__days" aria-label="Three-day forecast, high and low">${days}</ol>
      <div class="ew-units" role="group" aria-label="Units">
        <button class="pill pill--sm" type="button" data-unit="f" aria-pressed="${!isMetric()}" aria-label="Fahrenheit and miles">°F · mi</button>
        <button class="pill pill--sm" type="button" data-unit="c" aria-pressed="${isMetric()}" aria-label="Celsius and kilometres">°C · km</button>
      </div>
      <p class="mono ew-muted ew-wx__src">Updated ${denverTime(new Date(at))} MT · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> · CC BY 4.0</p>`;
  }

  wind?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-unit]');
    if (!b) return;
    const u = b.dataset.unit;
    try {
      localStorage.setItem('rm-unit', u);
    } catch {
      /* storage blocked: the switch still applies to this page */
    }
    setUnitSystem(u);
    document.dispatchEvent(new CustomEvent('rm:unit', { detail: { unit: u } }));
    wind.querySelector(`[data-unit="${u}"]`)?.focus();
  });
  document.addEventListener('rm:unit', () => {
    render();
  });

  async function refresh() {
    if (!station) {
      render();
      return;
    }
    try {
      await load();
    } catch {
      /* keep the last reading, or show the fallback */
    }
    render();
  }
  await refresh();
  setInterval(() => {
    if (!document.hidden) refresh();
  }, TTL);
}
