// VisitCOLORADO hub: the Colorado radio

import { describe } from '../modules/weather.js';
import { bus, declare } from '../modules/mixer.js';
import { STATIONS, RATED, dialPos } from './stations.js';

const KEY = 'vc-wx-v1';
const TTL = 15 * 60 * 1000;
const CYCLE_MS = 5000;
const PICK = 'vc-radio-station';
const STATIC_MAX_MS = 3000;
const SCALE = [88, 92, 96, 100, 104, 108];

/** Current temperature (°F) and weather code at each place, in order; null on any failure. */
export async function fetchWeather(places, { fetchImpl = (u, o) => fetch(u, o), now = Date.now(), storage = sessionStorage } = {}) {
  try {
    const c = JSON.parse(storage.getItem(KEY) || 'null');
    if (c && now - c.t < TTL && Array.isArray(c.data) && c.data.length === places.length) return c.data;
  } catch {
    /* no cache */
  }
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${places.map((p) => p.lat).join(',')}` +
      `&longitude=${places.map((p) => p.lon).join(',')}` +
      '&current=temperature_2m,weather_code&temperature_unit=fahrenheit&timezone=America%2FDenver';
    const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined;
    const res = await fetchImpl(url, { signal });
    if (!res.ok) return null;
    const body = await res.json();
    const list = Array.isArray(body) ? body : [body];
    if (list.length !== places.length) return null;
    const data = list.map((b, i) => {
      const t = b?.current?.temperature_2m;
      if (typeof t !== 'number') throw new Error('bad body');
      return { id: places[i].id, tempF: t, code: b.current.weather_code ?? null };
    });
    try {
      storage.setItem(KEY, JSON.stringify({ t: now, data }));
    } catch {
      /* storage full or blocked: fine */
    }
    return data;
  } catch {
    return null;
  }
}

/** '41°F' or '5°C'; '' with no reading. */
export function formatTemp(tempF, unit) {
  if (tempF == null || Number.isNaN(tempF)) return '';
  return unit === 'c' ? `${Math.round(((tempF - 32) * 5) / 9)}°C` : `${Math.round(tempF)}°F`;
}

/** 'Denver · 41°F · Clear sky'. */
export function weatherLine(place, w, unit) {
  return `${place.name} · ${formatTemp(w.tempF, unit)} · ${describe(w.code)[0]}`;
}

/** Step i by d through n stations, wrapping at both ends. */
export const nextIndex = (i, d, n) => (((i + d) % n) + n) % n;

/** The station kept on this device, as an index; 0 when there is none or it's gone. */
export function savedIndex(stations, local) {
  try {
    const i = stations.findIndex((s) => s.id === local?.getItem(PICK));
    return i < 0 ? 0 : i;
  } catch {
    return 0;
  }
}

/* The unit the other sites set ('rm-unit'); read, never written here. */
const unitNow = () => {
  try {
    return localStorage.getItem('rm-unit') === 'c' ? 'c' : 'f';
  } catch {
    return 'f';
  }
};

const safeLocal = () => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

const newContext = () => new (window.AudioContext || window.webkitAudioContext)();

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const host = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return u;
  }
};

const pct = (f) => `${(dialPos(f) * 100).toFixed(2)}%`;

const ICONS = {
  prev: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M3 2h2v12H3zM14 2v12L6 8z" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M4 2v12l10-6z" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M3 3h10v10H3z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M11 2h2v12h-2zM2 2v12l8-6z" fill="currentColor"/></svg>',
};

export function initRadio(
  el,
  {
    places,
    fetchImpl,
    storage,
    onWeather = () => {},
    stations = STATIONS,
    makeAudio = () => new Audio(),
    makeContext = newContext,
    local = safeLocal(),
    timeoutMs = 15000,
  } = {},
) {
  el.innerHTML = `
    <div class="vc-radio__head">
      <p class="vc-radio__title">Colorado radio</p>
      <p class="vc-radio__lamp mono" aria-hidden="true">ON AIR</p>
    </div>
    <p class="vc-radio__sub mono">Denver's top-rated · ${esc(RATED)}</p>
    <div class="vc-radio__tuner">
      <button type="button" class="vc-radio__btn vc-radio__btn--step" data-act="prev" aria-label="Previous station">${ICONS.prev}</button>
      <div class="vc-radio__dial" aria-hidden="true"><span class="vc-radio__track">
        ${SCALE.map((f) => `<span class="vc-radio__num mono" style="left:${pct(f)}">${f}</span>`).join('')}
        ${stations.map((s) => `<span class="vc-radio__mark" style="left:${pct(s.freq)}"></span>`).join('')}
        <span class="vc-radio__needle"></span>
      </span></div>
      <button type="button" class="vc-radio__btn vc-radio__btn--step" data-act="next" aria-label="Next station">${ICONS.next}</button>
    </div>
    <p class="vc-radio__now"><span class="vc-radio__freq mono"></span> <span class="vc-radio__name"></span></p>
    <p class="vc-radio__meta mono"></p>
    <div class="vc-radio__controls">
      <button type="button" class="vc-radio__btn vc-radio__btn--play" data-act="play" aria-label="Play">${ICONS.play}</button>
      <div class="vc-radio__presets" role="group" aria-label="Stations">
        ${stations
          .map(
            (s, i) =>
              `<button type="button" class="vc-radio__preset mono" data-i="${i}" aria-pressed="false" aria-label="${s.freq.toFixed(1)} FM, ${esc(s.name)}, ${esc(s.format.toLowerCase())}">${s.freq.toFixed(1)}</button>`,
          )
          .join('')}
      </div>
    </div>
    <p class="vc-radio__status mono" aria-live="polite"></p>
    <p class="vc-radio__live mono"><span class="vc-radio__dot" aria-hidden="true">●</span> <span class="vc-radio__line">…</span></p>`;
  const $ = (s) => el.querySelector(s);
  const line = $('.vc-radio__line');
  const live = $('.vc-radio__live');
  const freqEl = $('.vc-radio__freq');
  const nameEl = $('.vc-radio__name');
  const metaEl = $('.vc-radio__meta');
  const needle = $('.vc-radio__needle');
  const statusEl = $('.vc-radio__status');
  const lamp = $('.vc-radio__lamp');
  const playBtn = $('[data-act="play"]');
  const presets = [...el.querySelectorAll('.vc-radio__preset')];

  /* ---- weather ---- */

  let data = null;
  let w = 0;
  let cycle = 0;

  function renderLine() {
    if (!data) {
      line.textContent = 'Weather offline';
      live.classList.add('is-offline');
      return;
    }
    live.classList.remove('is-offline');
    const r = data[w % data.length];
    const p = places.find((q) => q.id === r.id);
    line.textContent = p ? weatherLine(p, r, unitNow()) : '';
  }

  const ready = fetchWeather(places, { fetchImpl, storage }).then((d) => {
    data = d;
    renderLine();
    if (data) {
      cycle = setInterval(() => {
        w++;
        renderLine();
      }, CYCLE_MS);
    }
    onWeather();
  });

  const onUnit = () => {
    renderLine();
    onWeather();
  };
  document.addEventListener('rm:unit', onUnit);

  function tempFor(id) {
    const r = data?.find((x) => x.id === id);
    return r ? formatTemp(r.tempF, unitNow()) : null;
  }

  /* ---- the tuner ---- */

  let k = savedIndex(stations, local);
  let state = 'off'; // 'off' | 'tuning' | 'on' | 'failed'
  let addr = 0; // which of the station's addresses is being tried
  let audio = null; // the element connected now
  let node = null; // its Web Audio source
  let deadline = 0;
  let ctx = null;
  let musicIn = null;
  let wired = false;
  let hiss = null;
  let noise = null;

  const undeclare = declare('music'); // a "Music" slider in the sound mixer

  /* Web Audio once, on the first Play (a click, so the context may start). */
  function wire() {
    if (wired) return;
    wired = true;
    try {
      ctx = makeContext();
      if (ctx) musicIn = bus(ctx, 'music', bus(ctx, 'master', ctx.destination));
    } catch {
      ctx = null; // the stream plays straight to the speakers
    }
  }

  function route(a) {
    if (!musicIn || typeof HTMLMediaElement === 'undefined' || !(a instanceof HTMLMediaElement)) return null;
    try {
      const n = ctx.createMediaElementSource(a);
      n.connect(musicIn);
      return n;
    } catch {
      return null;
    }
  }

  /* Tuning static: band-passed noise on the Music channel, 3 s at most. */
  function crackle() {
    hush();
    if (!musicIn) return;
    try {
      if (!noise) {
        const n = Math.floor(ctx.sampleRate * 0.5);
        noise = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 2400;
      band.Q.value = 0.7;
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.setTargetAtTime(0.05, ctx.currentTime, 0.03);
      src.connect(band).connect(g).connect(musicIn);
      src.start();
      hiss = { src, g, end: setTimeout(hush, STATIC_MAX_MS) };
    } catch {
      hiss = null;
    }
  }

  function hush() {
    if (!hiss) return;
    const { src, g, end } = hiss;
    hiss = null;
    clearTimeout(end);
    try {
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      src.stop(ctx.currentTime + 0.3);
    } catch {
      /* already stopped */
    }
  }

  /* Let the connected element go; its late events are ignored from here on. */
  function release() {
    const a = audio;
    audio = null;
    if (a) {
      try {
        a.pause();
        a.removeAttribute('src');
        a.load();
      } catch {
        /* nothing to stop */
      }
    }
    if (node) {
      try {
        node.disconnect();
      } catch {
        /* gone */
      }
      node = null;
    }
  }

  function connect() {
    release();
    const a = makeAudio();
    a.crossOrigin = 'anonymous'; // the stations send CORS headers, so the mixer can hear them
    a.preload = 'none';
    audio = a;
    node = route(a);
    for (const type of ['playing', 'waiting', 'stalled', 'error', 'ended']) {
      a.addEventListener(type, () => {
        if (a === audio) event(type);
      });
    }
    a.src = stations[k].streams[addr];
    let p;
    try {
      p = a.play();
    } catch (e) {
      p = Promise.reject(e);
    }
    Promise.resolve(p).catch((e) => {
      if (a === audio && e && e.name === 'NotAllowedError') stop(); // no gesture: back to off, quietly
    });
  }

  function event(type) {
    if (type === 'playing') {
      clearTimeout(deadline);
      hush();
      state = 'on';
      say('On air');
    } else if (type === 'waiting' || type === 'stalled') {
      if (state !== 'on') return;
      say('Buffering…');
    } else if (state === 'on') {
      start(); // the broadcast dropped: tune in again
      return;
    } else {
      addr++;
      if (addr < stations[k].streams.length) connect();
      else fail();
      return;
    }
    render();
  }

  function say(text) {
    statusEl.textContent = text;
  }

  function start() {
    wire();
    try {
      ctx?.resume?.()?.catch?.(() => {});
    } catch {
      /* resumes on its own */
    }
    state = 'tuning';
    addr = 0;
    clearTimeout(deadline);
    deadline = setTimeout(() => {
      if (state === 'tuning') fail();
    }, timeoutMs);
    say('Tuning…');
    render();
    crackle();
    connect();
  }

  function stop() {
    clearTimeout(deadline);
    release();
    hush();
    state = 'off';
    say('');
    render();
  }

  function fail() {
    clearTimeout(deadline);
    release();
    hush();
    state = 'failed';
    const s = stations[k];
    statusEl.innerHTML = `${esc(`Can't reach ${s.name} right now.`)} <a href="${esc(s.site)}" target="_blank" rel="noopener">Listen on ${esc(host(s.site))} ↗</a>`;
    render();
  }

  function tune(i) {
    k = nextIndex(i, 0, stations.length);
    try {
      local?.setItem(PICK, stations[k].id);
    } catch {
      /* private mode: it lasts the visit */
    }
    if (state === 'tuning' || state === 'on') {
      start();
      return;
    }
    if (state === 'failed') {
      state = 'off';
      say('');
    }
    render();
  }

  function render() {
    const s = stations[k];
    freqEl.textContent = `${s.freq.toFixed(1)} FM`;
    nameEl.textContent = s.name;
    const tied = stations.some((o) => o !== s && o.rank === s.rank);
    metaEl.textContent = `${s.format} · No. ${s.rank}${tied ? ' (tied)' : ''}`;
    lamp.textContent = { tuning: 'TUNING', failed: 'NO SIGNAL' }[state] || 'ON AIR';
    needle.style.left = pct(s.freq);
    presets.forEach((b, i) => b.setAttribute('aria-pressed', String(i === k)));
    const going = state === 'tuning' || state === 'on';
    if (playBtn.getAttribute('aria-label') !== (going ? 'Stop' : 'Play')) {
      playBtn.innerHTML = going ? ICONS.stop : ICONS.play;
      playBtn.setAttribute('aria-label', going ? 'Stop' : 'Play');
    }
    el.classList.toggle('is-playing', state === 'on');
    el.classList.toggle('is-tuning', state === 'tuning');
    el.classList.toggle('is-failed', state === 'failed');
  }

  render();

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !el.contains(b)) return;
    if (b.dataset.i != null) tune(Number(b.dataset.i));
    else if (b.dataset.act === 'play') {
      if (state === 'tuning' || state === 'on') stop();
      else start();
    } else if (b.dataset.act === 'prev') tune(k - 1);
    else if (b.dataset.act === 'next') tune(k + 1);
  });

  return {
    tempFor,
    ready,
    tune,
    play: start,
    stop,
    state: () => state,
    index: () => k,
    destroy() {
      clearInterval(cycle);
      document.removeEventListener('rm:unit', onUnit);
      stop();
      undeclare();
      try {
        ctx?.close?.();
      } catch {
        /* closed */
      }
    },
  };
}
