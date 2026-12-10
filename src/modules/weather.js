/* Live conditions from Open-Meteo (free, no key, CC BY 4.0).
   One request for all stations, cached for 15 minutes per session. */

import { fetchJSON, esc, safeUrl } from './util.js';
import { denverTime } from './clock.js';
import { observe } from './reveal.js';
import { elev, speed, depth, setUnitSystem } from './units.js';

const CACHE_KEY = 'rm-wx-v1';
const UNIT_KEY = 'rm-unit';
const TTL = 15 * 60 * 1000;

const WMO = {
  0: ['Clear sky', 'clear'],
  1: ['Mainly clear', 'clear'],
  2: ['Partly cloudy', 'partly'],
  3: ['Overcast', 'cloud'],
  45: ['Fog', 'fog'],
  48: ['Rime fog', 'fog'],
  51: ['Light drizzle', 'drizzle'],
  53: ['Drizzle', 'drizzle'],
  55: ['Dense drizzle', 'drizzle'],
  56: ['Freezing drizzle', 'drizzle'],
  57: ['Freezing drizzle', 'drizzle'],
  61: ['Light rain', 'rain'],
  63: ['Rain', 'rain'],
  65: ['Heavy rain', 'rain'],
  66: ['Freezing rain', 'rain'],
  67: ['Freezing rain', 'rain'],
  71: ['Light snow', 'snow'],
  73: ['Snow', 'snow'],
  75: ['Heavy snow', 'snow'],
  77: ['Snow grains', 'snow'],
  80: ['Rain showers', 'rain'],
  81: ['Rain showers', 'rain'],
  82: ['Violent showers', 'rain'],
  85: ['Snow showers', 'snow'],
  86: ['Heavy snow showers', 'snow'],
  95: ['Thunderstorm', 'storm'],
  96: ['Storm with hail', 'storm'],
  99: ['Storm with hail', 'storm'],
};

const GLYPH = {
  clear: ['  \\ | /  ', '-- (O) --', '  / | \\  '],
  night: ['   .--.  ', '  (  (  *', '   `--\'  '],
  partly: ['  \\  .-.  ', ' -O-(   ). ', '    `---\' '],
  cloud: ['   .--.   ', ' .(    ). ', '(___.__)_ '],
  fog: [' _ - _ - _', '- _ - _ - ', ' _ - _ - _'],
  drizzle: ['   .--.  ', ' .(    ). ', "  ' ' ' '"],
  rain: ['   .--.  ', ' .(    ). ', '  / / / /'],
  snow: ['   .--.  ', ' .(    ). ', '  * * * *'],
  storm: ['   .--.  ', ' .(    ). ', '   /_ /_ '],
};

/** Ambient snowfall rate for the hero, per WMO code. */
const SNOW_RATE = { 71: 5, 73: 10, 75: 18, 77: 4, 85: 8, 86: 16 };

let stations = [];
let data = null;
let unit = 'f';
let fetchedAt = 0;
let routesAt = {}; // station id → { near, list: [{ id, title }] }

/* Routes per station: the ones that name it, else the nearest route (by its
   3D focus point), so every temperature leads somewhere. */
function mapRoutes(tours) {
  const out = {};
  for (const s of stations) {
    const own = tours.filter((t) => t.station === s.id);
    if (own.length) {
      out[s.id] = { near: false, list: own };
      continue;
    }
    let best = null;
    let bestD = Infinity;
    for (const t of tours) {
      if (!t.view3d) continue;
      const d = Math.hypot(t.view3d.lat - s.lat, (t.view3d.lon - s.lon) * Math.cos((s.lat * Math.PI) / 180));
      if (d < bestD) [best, bestD] = [t, d];
    }
    if (best) out[s.id] = { near: true, list: [best] };
  }
  return out;
}

function routesRow(s) {
  const r = routesAt[s.id];
  if (!r?.list.length) return '';
  const label = r.near ? 'Nearest route' : r.list.length > 1 ? 'Routes' : 'Route';
  const links = r.list
    .map(
      (t) =>
        `<button class="station__route" type="button" data-route="${esc(t.id)}" aria-haspopup="dialog" aria-expanded="false" aria-controls="routeMenu">${esc(t.title)} <span aria-hidden="true">→</span></button>`,
    )
    .join('<span aria-hidden="true"> · </span>');
  return `<p class="station__routes mono"><span>${label}</span> ${links}</p>`;
}

function tempHTML(s, f) {
  const r = routesAt[s.id]?.list[0];
  const t = `${temp(f)}<sup>${unitLabel()}</sup>`;
  if (!r) return `<p class="station__temp">${t}</p>`;
  const say = `${temp(f)}${unitLabel()} in ${s.name}. Open the ${r.title} route menu`;
  return `<p class="station__temp"><button class="station__go" type="button" data-route="${esc(r.id)}" aria-label="${esc(say)}" aria-haspopup="dialog" aria-expanded="false" aria-controls="routeMenu" data-cursor="Route">${t}</button></p>`;
}

export const describe = (code) => WMO[code] || ['Unknown', 'cloud'];
export const unitLabel = () => (unit === 'c' ? '°C' : '°F');
export const temp = (f) => (f == null ? '--' : unit === 'c' ? Math.round(((f - 32) * 5) / 9) : Math.round(f));

export function getStationNow(id) {
  if (!data) return null;
  const i = stations.findIndex((s) => s.id === id);
  if (i < 0 || !data[i]) return null;
  const cur = data[i].current;
  return { name: stations[i].name, tempF: cur.temperature_2m, label: describe(cur.weather_code)[0] };
}

function weekday(iso) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' });
}

function card(s, d, i) {
  const cur = d.current;
  const day = d.daily;
  const [label, kind] = describe(cur.weather_code);
  const g = kind === 'clear' && cur.is_day === 0 ? 'night' : kind;
  const glyphCls = kind === 'snow' ? 'is-snow' : kind === 'clear' && cur.is_day ? 'is-sun' : '';
  const snowToday = day.snowfall_sum?.[0] ?? 0;
  const days = [0, 1, 2]
    .map(
      (k) =>
        `<li><span class="d">${k === 0 ? 'Today' : weekday(day.time[k])}</span><span>${temp(day.temperature_2m_max[k])}° / ${temp(day.temperature_2m_min[k])}°</span></li>`,
    )
    .join('');
  const sub = s.subsite ? ` · <a class="station__sub" href="${safeUrl(s.subsite)}">sub-site ↗</a>` : '';
  return `
  <article class="station" data-reveal style="--d:${i % 4}">
    <header class="station__head mono"><span>${esc(s.code)}</span><span>${elev(s.elevFt)}</span></header>
    <h3 class="station__name">${esc(s.name)}</h3>
    <p class="station__region mono">${esc(s.region)}${sub}</p>
    <div class="station__now">
      ${tempHTML(s, cur.temperature_2m)}
      <pre class="station__glyph ${glyphCls}" aria-hidden="true">${esc(GLYPH[g].join('\n'))}</pre>
    </div>
    <p class="station__cond">${esc(label)} · feels like ${temp(cur.apparent_temperature)}°</p>
    <p class="station__wind mono">Wind ${speed(cur.wind_speed_10m)}${snowToday >= 0.1 ? ` · ${depth(snowToday)} snow today` : ''}</p>
    <ol class="station__days mono" aria-label="Three-day forecast, high and low">${days}</ol>
    ${routesRow(s)}
  </article>`;
}

function skeleton(s, i) {
  return `
  <article class="station station--skeleton" data-reveal style="--d:${i % 4}">
    <header class="station__head mono"><span>${esc(s.code)}</span><span>${elev(s.elevFt)}</span></header>
    <div>
      <h3 class="station__name">${esc(s.name)}</h3>
      <p class="station__region mono">${esc(s.region)}</p>
    </div>
    <p class="mono"><span class="spin">[ | ]</span> reading the sky</p>
  </article>`;
}

export async function initWeather({ onData } = {}) {
  const box = document.getElementById('stations');
  const readout = document.getElementById('heroReadout');
  const dot = document.getElementById('liveDot');
  const liveText = document.getElementById('liveText');
  if (!box) return;

  try {
    const u = localStorage.getItem(UNIT_KEY);
    if (u === 'c' || u === 'f') unit = u;
  } catch {
    /* ignore */
  }

  const unitBtns = document.querySelectorAll('[data-unit]');
  const syncUnitBtns = () => unitBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.unit === unit)));
  syncUnitBtns();
  unitBtns.forEach((b) =>
    b.addEventListener('click', () => {
      unit = b.dataset.unit;
      try {
        localStorage.setItem(UNIT_KEY, unit);
      } catch {
        /* ignore */
      }
      syncUnitBtns();
      setUnitSystem(unit); // °C also means km / m / km/h / cm across the site
      if (data) render(true);
      document.dispatchEvent(new CustomEvent('rm:unit', { detail: { unit } }));
    }),
  );

  const toursP = fetchJSON('Assets/Data/tours.json').catch(() => []);
  try {
    stations = await fetchJSON('Assets/Data/stations.json');
  } catch (err) {
    box.innerHTML = `<div class="station station--error"><p class="lead">Station list failed to load.</p><p class="mono">${esc(err.message)}</p></div>`;
    return;
  }
  routesAt = mapRoutes(await toursP);

  // a temperature or a route name opens that route's panel (tours.js listens)
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-route]');
    if (b) document.dispatchEvent(new CustomEvent('rm:open-route', { detail: { id: b.dataset.route, anchor: b } }));
  });

  box.innerHTML = stations.map(skeleton).join('');
  box.querySelectorAll('[data-reveal]').forEach(observe);
  const frames = ['|', '/', '-', '\\'];
  let f = 0;
  const spinTimer = setInterval(() => {
    f = (f + 1) % 4;
    box.querySelectorAll('.spin').forEach((el) => (el.textContent = `[ ${frames[f]} ]`));
  }, 120);

  function render(instant) {
    box.innerHTML = stations.map((s, i) => (data[i] ? card(s, data[i], i) : '')).join('');
    box.querySelectorAll('[data-reveal]').forEach((el) => {
      if (instant) el.classList.add('is-in');
      else observe(el);
    });
    const now = getStationNow('estes');
    if (readout && now) {
      readout.textContent = `Now · ${now.name} · ${temp(now.tempF)}${unitLabel()} · ${now.label}`;
    }
  }

  function setLive(ok, msg) {
    dot?.classList.toggle('is-live', ok);
    dot?.classList.toggle('is-error', !ok);
    if (liveText) liveText.textContent = msg;
  }

  async function load(force = false) {
    if (!force) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
        if (cached && Date.now() - cached.t < TTL && cached.data?.length === stations.length) {
          data = cached.data;
          fetchedAt = cached.t;
        }
      } catch {
        /* ignore */
      }
    }
    if (!data || force) {
      const q = [
        `latitude=${stations.map((s) => s.lat).join(',')}`,
        `longitude=${stations.map((s) => s.lon).join(',')}`,
        `elevation=${stations.map((s) => Math.round(s.elevFt * 0.3048)).join(',')}`,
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
      let json = await res.json();
      if (!Array.isArray(json)) json = [json];
      data = json;
      fetchedAt = Date.now();
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: fetchedAt, data }));
      } catch {
        /* ignore */
      }
    }
  }

  async function refresh(force = false) {
    try {
      await load(force);
      clearInterval(spinTimer);
      render(false);
      box.setAttribute('aria-busy', 'false');
      setLive(true, `Conditions feed live · updated ${denverTime(new Date(fetchedAt))} MT`);
      const estes = data[stations.findIndex((s) => s.id === 'estes')];
      const code = estes?.current?.weather_code;
      onData?.({ stations, data, snowRate: SNOW_RATE[code] || 0 });
      document.dispatchEvent(new CustomEvent('rm:weather', { detail: { stations, data } }));
    } catch (err) {
      clearInterval(spinTimer);
      box.setAttribute('aria-busy', 'false');
      setLive(false, 'Conditions feed offline');
      if (readout) readout.textContent = 'Now · conditions offline';
      if (!data) {
        box.innerHTML = `
          <div class="station station--error">
            <p class="lead">The mountain weather feed didn't answer.</p>
            <p class="mono">${esc(err.message)}</p>
            <button class="pill" type="button" id="wxRetry">Try again ↻</button>
          </div>`;
        document.getElementById('wxRetry')?.addEventListener('click', () => {
          box.innerHTML = stations.map(skeleton).join('');
          box.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-in'));
          refresh(true);
        });
      }
    }
  }

  await refresh(false);
  setInterval(() => refresh(true), TTL);
}
