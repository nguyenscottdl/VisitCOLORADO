// The dev panel on the ground: pick a weather preset, the electromagnetic sky, the time of day, or let them follow the clock; or run the day fast
const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

// sky presets: the electromagnetic activity each one holds, live following the clock
const SKIES = { live: null, quiet: 0, aurora: 0.75, storm: 1 };
// how warm each one holds you, live following the cold
const HEATS = { live: null, warm: 1, freezing: 0.1 };
// how much snow lies, live being what the weather has left
const DEPTHS = { live: null, bare: 0, thin: 0.35, deep: 1 };

// places: { id, name } each, which go(id) takes you to
export function createDevPanel(doc, { weathers, places = [], go = () => {} }) {
  const el = doc.createElement('div');
  el.className = 'term-dev';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Dev panel');
  el.hidden = true;
  const names = ['live', ...weathers.map((w) => w.name)];
  el.innerHTML = `<p class="term-dev__title mono">dev <span class="term-dev__key">' shuts</span></p>
<p class="term-dev__label mono">weather</p><div class="term-dev__row">${names.map((n) => `<button type="button" class="mono" data-weather="${n}" aria-pressed="${n === 'live'}">${n}</button>`).join('')}</div>
<p class="term-dev__label mono">sky</p><div class="term-dev__row">${Object.keys(SKIES).map((n) => `<button type="button" class="mono" data-em="${n}" aria-pressed="${n === 'live'}">${n}</button>`).join('')}</div>
<p class="term-dev__label mono">warmth</p><div class="term-dev__row">${Object.keys(HEATS).map((n) => `<button type="button" class="mono" data-heat="${n}" aria-pressed="${n === 'live'}">${n}</button>`).join('')}</div>
<p class="term-dev__label mono">snow lying</p><div class="term-dev__row">${Object.keys(DEPTHS).map((n) => `<button type="button" class="mono" data-depth="${n}" aria-pressed="${n === 'live'}">${n}</button>`).join('')}</div>
<p class="term-dev__label mono">time <span class="term-dev__clock">live</span></p>
<input type="range" class="term-dev__slider" min="0" max="1440" step="10" value="720" aria-label="Time of day">
<div class="term-dev__row"><button type="button" class="mono" data-time="live" aria-pressed="true">live</button><button type="button" class="mono" data-fast aria-pressed="false">fast</button></div>
<div class="term-dev__go"></div>`;
  // the places you can jump to
  const goEl = el.querySelector('.term-dev__go');
  const list = (all) => {
    goEl.innerHTML = all.length ? `<p class="term-dev__label mono">go to</p><div class="term-dev__row">${all.map((p) => `<button type="button" class="mono" data-go="${p.id}">${p.name}</button>`).join('')}</div>` : '';
  };
  list(places);
  const slider = el.querySelector('.term-dev__slider');
  const clock = el.querySelector('.term-dev__clock');
  const state = { weather: null, time: null, fast: false, em: null, heat: null, depth: null };
  const press = (sel, on) => el.querySelectorAll(sel).forEach((b) => b.setAttribute('aria-pressed', String(on(b))));
  const showTime = () => {
    press('[data-time="live"]', () => state.time === null);
    press('[data-fast]', () => state.fast);
    clock.textContent = state.time === null ? 'live' : hhmm(state.time * 1440);
    if (state.time !== null) slider.value = String(Math.round(state.time * 1440));
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.go) return go(b.dataset.go);
    if (b.dataset.weather) {
      state.weather = b.dataset.weather === 'live' ? null : weathers.find((w) => w.name === b.dataset.weather);
      press('[data-weather]', (x) => x === b);
    } else if (b.dataset.em) {
      state.em = SKIES[b.dataset.em];
      press('[data-em]', (x) => x === b);
    } else if (b.dataset.heat) {
      state.heat = HEATS[b.dataset.heat];
      press('[data-heat]', (x) => x === b);
    } else if (b.dataset.depth) {
      state.depth = DEPTHS[b.dataset.depth];
      press('[data-depth]', (x) => x === b);
    } else if (b.dataset.time === 'live') {
      state.time = null;
      state.fast = false;
    } else if (b.hasAttribute('data-fast')) {
      state.fast = !state.fast;
    }
    showTime();
  });
  slider.addEventListener('input', () => {
    state.time = +slider.value / 1440;
    showTime();
  });
  return {
    el,
    state,
    get open() {
      return !el.hidden;
    },
    show(on) {
      el.hidden = !on;
    },
    // the places it offers from now on
    places: list,
    // moves the set time on by dt seconds when fast is on, a day a minute, from now when it was following the clock
    tick(dt, now) {
      if (!state.fast) return;
      state.time = ((state.time ?? now) + dt / 60) % 1;
      showTime();
    },
  };
}
