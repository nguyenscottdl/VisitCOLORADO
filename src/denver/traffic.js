// Denver traffic: the on-demand Waze map, and a busy-hour curve for the skyline's cars

const ROADS = [
  { am: 0.62, pm: 0.66, base: 0.26 },
  { am: 0.5, pm: 0.58, base: 0.24 },
  { am: 0.52, pm: 0.44, base: 0.18 },
  { am: 0.46, pm: 0.52, base: 0.18 },
  { am: 0.34, pm: 0.42, base: 0.3 },
  { am: 0.46, pm: 0.52, base: 0.24 },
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
    const mid = (day === 6 ? 0.28 : 0.22) * bell(hour, 14, 3.2);
    return Math.min(1, (road.base * 0.8 + mid) * night);
  }
  const friday = day === 5 ? 1.08 : 1;
  const am = road.am * bell(hour, 7.6, 0.9);
  const pm = road.pm * bell(hour, 17, 1.15) * friday;
  const day_ = 0.14 * bell(hour, 12.5, 2.4);
  return Math.min(1, (road.base + am + pm + day_) * night);
}

/** How busy the drawn street is at this hour, 0..1. */
export function cityLevel(d = new Date()) {
  const { day, hour } = denverNow(d);
  return ROADS.reduce((s, r) => s + levelFor(r, day, hour), 0) / ROADS.length;
}

export function initTraffic() {
  // live map, only on request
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
