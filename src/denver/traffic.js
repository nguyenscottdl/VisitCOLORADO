/* Denver traffic, two ways:
   1. "Typical for this hour" — a model of a usual day on the main roads
      (weekday rush hours, calmer weekends, quiet nights), worked out on this
      page from the Denver clock. No outside calls. Not live.
   2. A live Waze map, loaded only when the visitor asks for it. */

import { esc } from '../modules/util.js';
import { denverTime } from '../modules/clock.js';

const ROADS = [
  { id: 'i25', name: 'I-25', where: 'North–south, through downtown', am: 0.62, pm: 0.66, base: 0.26 },
  { id: 'i70', name: 'I-70', where: 'East–west, north of downtown', am: 0.5, pm: 0.58, base: 0.24 },
  { id: 'us6', name: 'US-6 · 6th Ave', where: 'West to Lakewood and the foothills', am: 0.52, pm: 0.44, base: 0.18 },
  { id: 'i225', name: 'I-225', where: 'Aurora to the Tech Center', am: 0.46, pm: 0.52, base: 0.18 },
  { id: 'colfax', name: 'Colfax Ave', where: 'US-40, east–west across the city', am: 0.34, pm: 0.42, base: 0.3 },
  { id: 'speer', name: 'Speer Blvd', where: 'Along Cherry Creek, into downtown', am: 0.46, pm: 0.52, base: 0.24 },
];

const LEVELS = [
  [0.3, 'Light'],
  [0.52, 'Moderate'],
  [0.7, 'Heavy'],
  [Infinity, 'Rush hour'],
];

const bell = (h, mu, sigma) => Math.exp(-0.5 * ((h - mu) / sigma) ** 2);

function denverNow(d = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Denver',
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    }).formatToParts(d);
    const get = (t) => parts.find((p) => p.type === t)?.value;
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
    return { day, hour: +get('hour') + +get('minute') / 60 };
  } catch {
    return { day: d.getDay(), hour: d.getHours() + d.getMinutes() / 60 };
  }
}

/** 0..1 for one road at a Denver weekday (0 = Sunday) and hour. */
function levelFor(road, day, hour) {
  const night = hour < 5 || hour >= 23 ? 0.35 : 1;
  if (day === 0 || day === 6) {
    // weekends: a broad midday hump, a little more on Saturday
    const mid = (day === 6 ? 0.28 : 0.22) * bell(hour, 14, 3.2);
    return Math.min(1, (road.base * 0.8 + mid) * night);
  }
  const friday = day === 5 ? 1.08 : 1;
  const am = road.am * bell(hour, 7.6, 0.9);
  const pm = road.pm * bell(hour, 17, 1.15) * friday;
  const day_ = 0.14 * bell(hour, 12.5, 2.4);
  return Math.min(1, (road.base + am + pm + day_) * night);
}

const label = (v) => LEVELS.find(([max]) => v < max)[1];

/** Average typical level across the main roads right now, 0..1. */
export function cityLevel(d = new Date()) {
  const { day, hour } = denverNow(d);
  return ROADS.reduce((s, r) => s + levelFor(r, day, hour), 0) / ROADS.length;
}

export function cityLabel(d = new Date()) {
  return label(cityLevel(d));
}

const bar = (v, n = 14) => {
  const k = Math.round(v * n);
  return `[${'#'.repeat(k)}${'.'.repeat(n - k)}]`;
};

const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function initTraffic() {
  const board = document.getElementById('trafficBoard');
  const when = document.getElementById('trafficWhen');
  const ticker = document.getElementById('tkTraffic');

  const render = () => {
    const now = new Date();
    const { day, hour } = denverNow(now);
    if (when) when.textContent = `${DAY_NAME[day]} · ${denverTime(now)} MT`;
    if (ticker) ticker.textContent = cityLabel(now);
    if (!board) return;
    board.innerHTML = ROADS.map((r) => {
      const v = levelFor(r, day, hour);
      const lv = label(v);
      return `
        <li class="dn-road" data-level="${lv === 'Light' ? 0 : lv === 'Moderate' ? 1 : lv === 'Heavy' ? 2 : 3}">
          <span class="dn-road__name">${esc(r.name)}</span>
          <span class="dn-road__where">${esc(r.where)}</span>
          <span class="dn-road__bar mono" aria-hidden="true">${bar(v)}</span>
          <span class="dn-road__level mono">${esc(lv)}</span>
        </li>`;
    }).join('');
  };
  render();
  setInterval(() => {
    if (!document.hidden) render();
  }, 60 * 1000);

  /* live map, only on request */
  const btn = document.getElementById('liveTraffic');
  const slot = document.getElementById('liveMap');
  btn?.addEventListener('click', () => {
    if (!slot) return;
    const open = btn.getAttribute('aria-expanded') === 'true';
    if (open) {
      slot.replaceChildren();
      slot.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      btn.firstChild.textContent = 'Show live traffic · Waze ';
      return;
    }
    const frame = document.createElement('iframe');
    frame.src = 'https://embed.waze.com/iframe?zoom=12&lat=39.7392&lon=-104.9903&ct=livemap';
    frame.title = 'Live traffic map of Denver from Waze';
    frame.loading = 'lazy';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allowFullscreen = true;
    slot.replaceChildren(frame);
    slot.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    btn.firstChild.textContent = 'Hide live traffic ';
  });
}
