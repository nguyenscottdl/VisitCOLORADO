import { test, ok, eq, near } from './run.js';
import { PLACES } from '../../src/hub/geo.js';
import { fetchWeather, formatTemp, weatherLine, initRadio, nextIndex, savedIndex } from '../../src/hub/radio.js';
import { STATIONS, RATED, dialPos } from '../../src/hub/stations.js';

const fake = (body, okay = true) => async () => ({ ok: okay, json: async () => body });
const mem = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

test('parses every place in order', async () => {
  const body = PLACES.map((p, i) => ({ current: { temperature_2m: 40 + i, weather_code: 0 } }));
  let url = '';
  const d = await fetchWeather(PLACES, { fetchImpl: async (u) => { url = u; return fake(body)(); }, storage: mem() });
  eq(d.map((x) => x.id).join(), PLACES.map((p) => p.id).join());
  eq(d[1].tempF, 41);
  ok(url.startsWith('https://api.open-meteo.com/v1/forecast?latitude=') && url.includes('temperature_unit=fahrenheit') && url.includes('current=temperature_2m,weather_code'), url);
  eq(new URL(url).searchParams.get('latitude').split(',').length, PLACES.length, 'one request for every place');
});

test('uses the cache inside 15 minutes, and fetches again after', async () => {
  const s = mem();
  const body = PLACES.map(() => ({ current: { temperature_2m: 50, weather_code: 3 } }));
  await fetchWeather(PLACES, { fetchImpl: fake(body), storage: s, now: 0 });
  const d = await fetchWeather(PLACES, { fetchImpl: async () => { throw new Error('no net'); }, storage: s, now: 14 * 60e3 });
  eq(d[0].tempF, 50);
  let calls = 0;
  const fresh = PLACES.map(() => ({ current: { temperature_2m: 60, weather_code: 3 } }));
  const e = await fetchWeather(PLACES, { fetchImpl: async () => { calls++; return fake(fresh)(); }, storage: s, now: 16 * 60e3 });
  eq(calls, 1);
  eq(e[0].tempF, 60);
});

test('null when offline and no cache', async () => {
  eq(await fetchWeather(PLACES, { fetchImpl: async () => { throw 0; }, storage: mem() }), null);
  eq(await fetchWeather(PLACES, { fetchImpl: fake({}, false), storage: mem() }), null, 'HTTP error');
  eq(await fetchWeather(PLACES, { fetchImpl: fake([{ nope: 1 }]), storage: mem() }), null, 'bad body');
});

test('formats °C and °F', () => {
  eq(formatTemp(41, 'c'), '5°C');
  eq(formatTemp(41, 'f'), '41°F');
  eq(formatTemp(null, 'f'), '');
});

test('weather line', () => eq(weatherLine(PLACES[1], { tempF: 41, code: 0 }, 'f'), 'Denver · 41°F · Clear sky'));

/* ---- the tuner, with a stand-in for the <audio> element ---- */

function fakeAudio(refuse) {
  const a = new EventTarget();
  a.src = '';
  a.paused = true;
  a.crossOrigin = null;
  a.play = () => {
    if (refuse) return Promise.reject(refuse);
    a.paused = false;
    return Promise.resolve();
  };
  a.pause = () => {
    a.paused = true;
  };
  a.load = () => {};
  a.removeAttribute = (n) => {
    if (n === 'src') a.src = '';
  };
  a.fire = (type) => a.dispatchEvent(new Event(type));
  return a;
}

/* Made-up stations, so the tuner's tests don't follow the real list. */
const st = (id, name, freq, format, rank, streams) => ({ id, call: id.toUpperCase(), name, freq, format, rank, site: `https://${id}.example/`, streams });
const FIX = [
  st('a', 'Alpha 88.5', 88.5, 'Jazz', 1, ['https://a1.example/live', 'https://a2.example/live']),
  st('b', 'Bravo 99.9', 99.9, 'Talk', 2, ['https://b.example/live']),
  st('c', 'Charlie 105.9', 105.9, 'Hot adult contemporary', 3, ['https://c.example/live']),
  st('d', 'Delta 90.1', 90.1, 'News', 4, ['https://d.example/live']),
  st('e', 'Echo 105.1', 105.1, 'Classic hits', 4, ['https://e.example/live']),
];

function rig({ local = mem(), timeoutMs = 60000, refuse = null, stations = FIX } = {}) {
  const el = document.createElement('aside');
  document.body.append(el);
  const made = [];
  const r = initRadio(el, {
    places: PLACES,
    fetchImpl: async () => {
      throw 0;
    },
    storage: mem(),
    local,
    timeoutMs,
    makeContext: () => null, // no Web Audio, so no static, in tests
    ...(stations ? { stations } : {}),
    makeAudio: () => {
      const a = fakeAudio(refuse);
      made.push(a);
      return a;
    },
  });
  return {
    el,
    r,
    made,
    local,
    btn: (label) => el.querySelector(`button[aria-label="${label}"]`),
    status: () => el.querySelector('.vc-radio__status').textContent,
    done() {
      r.destroy();
      el.remove();
    },
  };
}

const tick = (ms = 0) => new Promise((res) => setTimeout(res, ms));

test('the radio: station buttons with names, and "Weather offline" when there is no weather', async () => {
  const t = rig();
  try {
    await t.r.ready;
    ok(t.el.textContent.includes('Colorado radio'), 'title');
    for (const name of ['Previous station', 'Play', 'Next station']) ok(t.btn(name), name);
    const presets = t.el.querySelectorAll('[role="group"][aria-label="Stations"] button[aria-pressed]');
    eq(presets.length, 5, 'five presets');
    eq([...presets].filter((b) => b.getAttribute('aria-pressed') === 'true').length, 1, 'one pressed');
    eq(presets[0].getAttribute('aria-pressed'), 'true', 'the top station first');
    ok(presets[0].getAttribute('aria-label').includes(presets[0].textContent.trim()), 'the name includes the visible text');
    const sub = t.el.querySelector('.vc-radio__sub').textContent;
    ok(sub.includes("Denver's top-rated") && sub.includes(RATED), sub);
    ok(t.el.querySelector('.vc-radio__live').textContent.includes('Weather offline'), t.el.querySelector('.vc-radio__live').textContent);
    eq(t.r.tempFor('denver'), null);
    eq(t.r.state(), 'off');
  } finally {
    t.done();
  }
});

test('the radio: plays the real stations by default, and says when ranks are tied', () => {
  const t = rig({ stations: null });
  try {
    const presets = t.el.querySelectorAll('.vc-radio__preset');
    eq(presets.length, STATIONS.length, 'a preset a station');
    STATIONS.forEach((s, i) => ok(presets[i].getAttribute('aria-label').includes(s.name), `${s.name} preset`));
    t.r.tune(3);
    ok(t.el.querySelector('.vc-radio__meta').textContent.includes(`No. ${STATIONS[3].rank} (tied)`), t.el.querySelector('.vc-radio__meta').textContent);
  } finally {
    t.done();
  }
});

test('the radio: tuning moves the dial and the presets, silently while off', () => {
  const t = rig();
  try {
    t.r.tune(2);
    eq(t.r.index(), 2);
    const now = t.el.querySelector('.vc-radio__now').textContent;
    ok(now.includes('105.9') && now.includes('Charlie 105.9'), now);
    const meta = t.el.querySelector('.vc-radio__meta').textContent;
    ok(meta.includes('Hot adult contemporary') && meta.includes('No. 3'), meta);
    const presets = t.el.querySelectorAll('.vc-radio__preset');
    eq(presets[2].getAttribute('aria-pressed'), 'true', 'preset 3 pressed');
    eq(presets[0].getAttribute('aria-pressed'), 'false', 'preset 1 released');
    near(parseFloat(t.el.querySelector('.vc-radio__needle').style.left), dialPos(105.9) * 100, 0.01, 'needle');
    eq(t.made.length, 0, 'no stream while off');
    eq(t.r.state(), 'off');
  } finally {
    t.done();
  }
});

test('the radio: play tunes in, and the first sound puts it on air', () => {
  const t = rig();
  try {
    t.btn('Play').click();
    eq(t.made.length, 1, 'one stream');
    eq(t.made[0].src, FIX[0].streams[0], 'the first address');
    eq(t.made[0].crossOrigin, 'anonymous', 'through the mixer');
    eq(t.r.state(), 'tuning');
    eq(t.status(), 'Tuning…');
    ok(t.btn('Stop'), 'play became stop');
    eq(t.el.querySelector('.vc-radio__lamp').textContent, 'TUNING', 'lamp while tuning');
    t.made[0].fire('playing');
    eq(t.r.state(), 'on');
    eq(t.status(), 'On air');
    ok(t.el.classList.contains('is-playing'), 'is-playing');
    eq(t.el.querySelector('.vc-radio__lamp').textContent, 'ON AIR', 'lamp on air');
    t.made[0].fire('waiting');
    eq(t.status(), 'Buffering…');
    t.made[0].fire('playing');
    eq(t.status(), 'On air');
  } finally {
    t.done();
  }
});

test('the radio: a dead stream tries the next address, then says why and links the station', () => {
  const t = rig();
  try {
    t.r.play();
    t.made[0].fire('error');
    eq(t.made.length, 2, 'second address');
    eq(t.made[1].src, FIX[0].streams[1]);
    eq(t.made[0].src, '', 'the first let go');
    t.made[1].fire('error');
    eq(t.r.state(), 'failed');
    ok(t.status().startsWith("Can't reach Alpha 88.5 right now."), t.status());
    const a = t.el.querySelector('.vc-radio__status a');
    ok(a, 'a link');
    eq(a.href, FIX[0].site);
    eq(a.target, '_blank');
    ok(t.btn('Play'), 'back to play');
    ok(t.el.classList.contains('is-failed'), 'is-failed');
    eq(t.el.querySelector('.vc-radio__lamp').textContent, 'NO SIGNAL', 'lamp when it fails');
    t.r.tune(3);
    eq(t.r.state(), 'off', 'tuning away clears the failure');
    ok(!t.status().includes("Can't reach"), 'message gone');
  } finally {
    t.done();
  }
});

test('the radio: a station that never answers fails after the timeout', async () => {
  const t = rig({ timeoutMs: 40 });
  try {
    t.r.play();
    await tick(90);
    eq(t.r.state(), 'failed');
    eq(t.made[0].src, '', 'stream let go');
  } finally {
    t.done();
  }
});

test('the radio: stop ends the stream, and play again rejoins it live', () => {
  const t = rig();
  try {
    t.r.play();
    t.made[0].fire('playing');
    t.btn('Stop').click();
    eq(t.r.state(), 'off');
    eq(t.made[0].src, '', 'src cleared');
    ok(t.made[0].paused, 'paused');
    ok(!t.el.classList.contains('is-playing'), 'lamp off');
    t.r.play();
    eq(t.made.length, 2, 'a fresh connection');
    eq(t.r.state(), 'tuning');
  } finally {
    t.done();
  }
});

test('the radio: skipping while on switches station; the old stream is ignored', () => {
  const t = rig();
  try {
    t.r.play();
    t.made[0].fire('playing');
    t.btn('Next station').click();
    eq(t.r.index(), 1);
    eq(t.made.length, 2);
    eq(t.made[1].src, FIX[1].streams[0]);
    eq(t.r.state(), 'tuning');
    t.made[0].fire('playing');
    eq(t.r.state(), 'tuning', 'late playing from the old stream');
    t.made[0].fire('error');
    eq(t.made.length, 2, 'late error from the old stream');
    t.made[1].fire('playing');
    eq(t.r.state(), 'on');
    t.el.querySelectorAll('.vc-radio__preset')[3].click();
    eq(t.r.index(), 3);
    eq(t.made[2].src, FIX[3].streams[0], 'a preset while on switches too');
  } finally {
    t.done();
  }
});

test('the radio: next and previous wrap around', () => {
  eq(nextIndex(4, 1, 5), 0);
  eq(nextIndex(0, -1, 5), 4);
  eq(nextIndex(2, 0, 5), 2);
  const t = rig();
  try {
    t.btn('Previous station').click();
    eq(t.r.index(), 4, 'from the first back to the last');
  } finally {
    t.done();
  }
});

test('the radio: remembers the station on this device', () => {
  const local = mem();
  const a = rig({ local });
  a.r.tune(3);
  eq(local.getItem('vc-radio-station'), 'd');
  a.done();
  const b = rig({ local });
  try {
    eq(b.r.index(), 3, 'starts where it was left');
  } finally {
    b.done();
  }
  eq(savedIndex(FIX, { getItem: () => 'gone' }), 0, 'an unknown id');
  eq(
    savedIndex(FIX, {
      getItem: () => {
        throw new Error('blocked');
      },
    }),
    0,
    'storage blocked',
  );
});

test('the radio: autoplay refused goes back to off, quietly', async () => {
  const refuse = new DOMException('no gesture', 'NotAllowedError');
  const t = rig({ refuse });
  try {
    t.r.play();
    await tick();
    eq(t.r.state(), 'off');
    ok(!t.status().includes("Can't reach"), t.status());
  } finally {
    t.done();
  }
});

test('the radio: tempFor gives each place its temperature', async () => {
  const el = document.createElement('aside');
  document.body.append(el);
  try {
    const body = PLACES.map((p, i) => ({ current: { temperature_2m: 30 + i, weather_code: 0 } }));
    const r = initRadio(el, { places: PLACES, fetchImpl: fake(body), storage: mem() });
    await r.ready;
    const unit = localStorage.getItem('rm-unit') === 'c' ? 'c' : 'f';
    eq(r.tempFor('denver'), formatTemp(31, unit));
    ok(el.querySelector('.vc-radio__live').textContent.includes('·'), 'a live line');
    eq(el.querySelector('.vc-radio__live').textContent.trim().split(' · ')[0], `● ${PLACES[0].name}`, 'the place first, no LIVE word (the lamp says that)');
    r.destroy();
  } finally {
    el.remove();
  }
});
