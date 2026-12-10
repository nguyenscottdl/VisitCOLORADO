/* Denver weather and air: Open-Meteo forecast + air quality (no key), for the
   City and County Building. Cached for 15 minutes in sessionStorage, and only
   refreshed while the tab is visible — the same pattern as Aspen's town.js.
   Units follow the site-wide °F · mi / °C · km switch (localStorage rm-unit). */

import { esc } from '../modules/util.js';
import { describe } from '../modules/weather.js';
import { isMetric, speed, setUnitSystem } from '../modules/units.js';
import { denverTime } from '../modules/clock.js';

const LAT = 39.7392;
const LON = -104.9903;
const ELEV_M = 1609; // 5,280 ft
const CACHE = 'dn-wx-v1';
const TTL = 15 * 60 * 1000;

const GLYPH = {
  clear: ['  \\ | /  ', '-- (O) --', '  / | \\  '],
  night: ['   .--.  ', '  (  (  *', "   `--'  "],
  partly: ['  \\  .-.  ', ' -O-(   ). ', "    `---' "],
  cloud: ['   .--.   ', ' .(    ). ', '(___.__)_ '],
  fog: [' _ - _ - _', '- _ - _ - ', ' _ - _ - _'],
  drizzle: ['   .--.  ', ' .(    ). ', "  ' ' ' '"],
  rain: ['   .--.  ', ' .(    ). ', '  / / / /'],
  snow: ['   .--.  ', ' .(    ). ', '  * * * *'],
  storm: ['   .--.  ', ' .(    ). ', '   /_ /_ '],
};

/* US AQI bands (EPA) */
const AQI = [
  [50, 'Good', 0],
  [100, 'Moderate', 1],
  [150, 'Unhealthy for sensitive groups', 2],
  [200, 'Unhealthy', 3],
  [300, 'Very unhealthy', 4],
  [Infinity, 'Hazardous', 5],
];

const temp = (f) => (f == null ? '--' : isMetric() ? Math.round(((f - 32) * 5) / 9) : Math.round(f));
const unitLabel = () => (isMetric() ? '°C' : '°F');
const weekday = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
const clockOf = (iso) => (iso ? iso.slice(11, 16) : '--:--'); // Open-Meteo gives Denver local time
const compass = (deg) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((deg % 360) + 360) % 360 / 45) % 8];
const aqiBand = (v) => AQI.find(([max]) => v <= max);

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function initWeather() {
  const body = document.getElementById('weatherBody');
  const tkTemp = document.getElementById('tkTemp');
  const tkAir = document.getElementById('tkAir');
  const tkSun = document.getElementById('tkSun');
  const tkSunLabel = document.getElementById('tkSunLabel');
  let wx = null;
  let air = null;
  let at = 0;

  const fromCache = () => {
    try {
      const c = JSON.parse(sessionStorage.getItem(CACHE) || 'null');
      if (c && Date.now() - c.t < TTL && c.wx?.current) return c;
    } catch {
      /* ignore */
    }
    return null;
  };

  async function load() {
    const hit = fromCache();
    if (hit) {
      ({ wx, air, t: at } = hit);
      return;
    }
    const q = [
      `latitude=${LAT}`,
      `longitude=${LON}`,
      `elevation=${ELEV_M}`,
      'current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day',
      'daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max',
      'temperature_unit=fahrenheit',
      'wind_speed_unit=mph',
      'timezone=America%2FDenver',
      'forecast_days=4',
    ].join('&');
    const aq = [`latitude=${LAT}`, `longitude=${LON}`, 'current=us_aqi,pm2_5,ozone', 'timezone=America%2FDenver'].join('&');
    const [w, a] = await Promise.allSettled([
      getJSON(`https://api.open-meteo.com/v1/forecast?${q}`),
      getJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?${aq}`),
    ]);
    if (w.status !== 'fulfilled') throw w.reason;
    wx = w.value;
    air = a.status === 'fulfilled' ? a.value : null;
    at = Date.now();
    try {
      sessionStorage.setItem(CACHE, JSON.stringify({ t: at, wx, air }));
    } catch {
      /* ignore */
    }
  }

  function render() {
    if (!body) return;
    if (!wx) {
      body.innerHTML = `<p class="dn-muted">The sky over Denver could not be read just now. Try the <a href="https://forecast.weather.gov/MapClick.php?lat=${LAT}&lon=${LON}" target="_blank" rel="noopener noreferrer">National Weather Service forecast ↗</a>.</p>`;
      if (tkTemp) tkTemp.textContent = '--';
      if (tkAir) tkAir.textContent = '--';
      return;
    }
    const cur = wx.current;
    const day = wx.daily;
    const [label, kind] = describe(cur.weather_code);
    const g = kind === 'clear' && cur.is_day === 0 ? 'night' : GLYPH[kind] ? kind : 'cloud';
    const aqi = air?.current?.us_aqi;
    const band = aqi == null ? null : aqiBand(aqi);
    const days = [0, 1, 2, 3]
      .map(
        (k) => `<li>
          <span>${k === 0 ? 'Today' : weekday(day.time[k])}</span>
          <span>${esc(describe(day.weather_code[k])[0])}</span>
          <span>${temp(day.temperature_2m_max[k])}° / ${temp(day.temperature_2m_min[k])}°</span>
          <span>${day.precipitation_probability_max?.[k] ?? '--'}%</span>
        </li>`,
      )
      .join('');

    body.innerHTML = `
      <div class="dn-wx__now">
        <p class="dn-wx__temp">${temp(cur.temperature_2m)}<sup>${unitLabel()}</sup></p>
        <pre class="dn-wx__glyph" aria-hidden="true">${esc(GLYPH[g].join('\n'))}</pre>
      </div>
      <p class="dn-wx__label">${esc(label)} · feels like ${temp(cur.apparent_temperature)}°</p>
      <dl class="dn-facts mono">
        <div><dt>Wind</dt><dd>${speed(cur.wind_speed_10m)} ${compass(cur.wind_direction_10m)}</dd></div>
        <div><dt>Humidity</dt><dd>${Math.round(cur.relative_humidity_2m)}%</dd></div>
        <div><dt>Sunrise</dt><dd>${clockOf(day.sunrise?.[0])}</dd></div>
        <div><dt>Sunset</dt><dd>${clockOf(day.sunset?.[0])}</dd></div>
      </dl>
      <div class="dn-aqi" data-band="${band ? band[2] : ''}">
        <p class="mono dn-aqi__k">Air quality · US AQI</p>
        ${
          band
            ? `<p class="dn-aqi__v"><span class="dn-aqi__n">${Math.round(aqi)}</span> ${esc(band[1])}</p>
               <div class="dn-aqi__scale" aria-hidden="true"><i style="--x:${Math.min(100, (aqi / 300) * 100).toFixed(1)}%"></i></div>`
            : '<p class="dn-muted">No air-quality reading right now.</p>'
        }
      </div>
      <ol class="mono dn-wx__days" aria-label="Four-day forecast: conditions, high and low, chance of rain or snow">${days}</ol>
      <div class="dn-units" role="group" aria-label="Units">
        <button class="pill pill--sm" type="button" data-unit="f" aria-pressed="${!isMetric()}" aria-label="Fahrenheit and miles">°F · mi</button>
        <button class="pill pill--sm" type="button" data-unit="c" aria-pressed="${isMetric()}" aria-label="Celsius and kilometres">°C · km</button>
      </div>
      <p class="mono dn-muted dn-src">Updated ${denverTime(new Date(at))} MT · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> · CC BY 4.0</p>`;

    if (tkTemp) tkTemp.textContent = `${temp(cur.temperature_2m)}${unitLabel()} · ${label}`;
    if (tkAir) tkAir.textContent = band ? `${Math.round(aqi)} · ${band[1]}` : '--';
    if (tkSun) {
      // the next sun event in Denver
      const now = denverTime(); // "HH:MM", 24 h, so strings compare in order
      const rise0 = clockOf(day.sunrise?.[0]);
      const set0 = clockOf(day.sunset?.[0]);
      const [k, v] = now < rise0 ? ['Sunrise', rise0] : now < set0 ? ['Sunset', set0] : ['Sunrise', clockOf(day.sunrise?.[1])];
      tkSun.textContent = v;
      if (tkSunLabel) tkSunLabel.textContent = k;
    }
  }

  body?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-unit]');
    if (!b) return;
    const u = b.dataset.unit;
    try {
      localStorage.setItem('rm-unit', u);
    } catch {
      /* the switch still applies to this page */
    }
    setUnitSystem(u);
    document.dispatchEvent(new CustomEvent('rm:unit', { detail: { unit: u } }));
    body.querySelector(`[data-unit="${u}"]`)?.focus();
  });
  document.addEventListener('rm:unit', render);

  async function refresh() {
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
