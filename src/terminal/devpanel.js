// The dev panel on the ground: pick a weather preset, the electromagnetic sky, the time of day, or let them follow the clock; or run the day fast
const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

// sky presets: the electromagnetic activity each one holds, live following the clock
const SKIES = { live: null, quiet: 0, aurora: 0.75, storm: 1 };
// how warm each one holds you, live following the cold
const HEATS = { live: null, warm: 1, freezing: 0.1 };
// how much snow lies, live being what the weather has left
const DEPTHS = { live: null, bare: 0, thin: 0.35, deep: 1 };

// the meter's numbers as [name, value] lines (meter.js)
const LINES = (q) => [
  ['fps', `${q.fps.toFixed(0)}`],
  ['frame', `${q.ms.toFixed(1)} ms, worst ${q.worst.toFixed(0)}`],
  ['dropped', `${q.lost} in 4 s, ${q.all} in all`],
  ['script', `${q.script.toFixed(1)} ms, ${q.load.toFixed(0)}%`],
  ['graphics', q.chip === null ? 'not told' : `${q.chip.toFixed(1)} ms, ${((100 * q.chip * 60) / 1000).toFixed(0)}%`],
  ['drawn', `${q.calls} objects`],
  ['triangles', `${Math.round(q.triangles / 1000)} k`],
  ['memory', `${q.heap === null ? '' : `${q.heap.toFixed(0)} MB, `}${q.textures} textures`],
  ['kept', `${q.shapes} shapes, ${q.shaders} shaders`],
];

// its pages, and what each tab says
const PAGES = { you: 'you', sky: 'sky', go: 'go to', numbers: 'numbers' };
// how many times faster you fly
const PACES = [1, 4, 12];

// places: { id, name, group } each, which go(id) takes you to; go('back') takes you to where you were before the last
export function createDevPanel(doc, { weathers, places = [], go = () => {}, copy = () => {} }) {
  const el = doc.createElement('div');
  el.className = 'term-dev';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Dev panel');
  el.hidden = true;
  // the numbers in the corner of your view, while they are asked to stay and the panel is shut
  const corner = doc.createElement('dl');
  corner.className = 'term-dev__meter term-dev__corner mono';
  corner.hidden = true;
  const names = ['live', ...weathers.map((w) => w.name)];
  const row = (label, inner) => `<p class="term-dev__label mono">${label}</p><div class="term-dev__row">${inner}</div>`;
  const page = (id, inner) => `<div class="term-dev__page" data-page="${id}" role="tabpanel" aria-label="${PAGES[id]}"${id === 'you' ? '' : ' hidden'}>${inner}</div>`;
  const pick = (what, all) => all.map((n) => `<button type="button" class="mono" data-${what}="${n}" aria-pressed="${n === 'live'}">${n}</button>`).join('');
  el.innerHTML = `<p class="term-dev__title mono">dev <span class="term-dev__key">' shuts</span></p>
<div class="term-dev__tabs" role="tablist">${Object.entries(PAGES).map(([id, name]) => `<button type="button" class="mono" role="tab" data-tab="${id}" aria-selected="${id === 'you'}">${name}</button>`).join('')}</div>
${page('you', `${row('fly <span class="term-dev__key">V</span>', `<button type="button" class="mono" data-fly aria-pressed="false">fly through everything</button>${PACES.map((n) => `<button type="button" class="mono" data-pace="${n}" aria-pressed="${n === 1}" aria-label="${n} times as fast">×${n}</button>`).join('')}`)}
<p class="term-dev__note mono">W A S D where you look, Space up, C down, Shift faster</p>
${row('warmth', pick('heat', Object.keys(HEATS)))}
${row('stamina', '<button type="button" class="mono" data-breath aria-pressed="false">infinite</button>')}
<p class="term-dev__label mono">you stand at</p><p class="term-dev__spot mono"></p>
<div class="term-dev__row"><button type="button" class="mono" data-copy>copy this spot</button><button type="button" class="mono" data-clean aria-pressed="false">hide all readouts</button></div>`)}
${page('sky', `${row('weather', pick('weather', names))}
${row('sky', `${pick('em', Object.keys(SKIES))}<button type="button" class="mono" data-shower aria-pressed="false">meteor shower</button>`)}
${row('snow lying', pick('depth', Object.keys(DEPTHS)))}
<p class="term-dev__label mono">time <span class="term-dev__clock">live</span></p>
<input type="range" class="term-dev__slider" min="0" max="1440" step="10" value="720" aria-label="Time of day">
<div class="term-dev__row"><button type="button" class="mono" data-time="live" aria-pressed="true">live</button><button type="button" class="mono" data-fast aria-pressed="false">fast</button></div>`)}
${page('go', '<div class="term-dev__row"><button type="button" class="mono" data-back>back to where I was</button></div><div class="term-dev__go"></div>')}
${page('numbers', '<dl class="term-dev__meter mono"></dl><div class="term-dev__row"><button type="button" class="mono" data-stay aria-pressed="false">keep the numbers on screen</button></div>')}`;
  // the places you can jump to
  const goEl = el.querySelector('.term-dev__go');
  const list = (all) => {
    const groups = [...new Set(all.map((p) => p.group ?? 'places'))];
    goEl.innerHTML = groups.map((g) => `<div class="term-dev__group" data-group="${g}"><p class="term-dev__label mono">${g}</p><div class="term-dev__row">${all.filter((p) => (p.group ?? 'places') === g).map((p) => `<button type="button" class="mono" data-go="${p.id}">${p.name}</button>`).join('')}</div></div>`).join('');
  };
  list(places);
  const slider = el.querySelector('.term-dev__slider');
  const clock = el.querySelector('.term-dev__clock');
  const state = { weather: null, time: null, fast: false, em: null, heat: null, depth: null, shower: false, breath: false, clean: false, stay: false, fly: false, pace: 1 };
  const meter = el.querySelector('.term-dev__meter');
  const spot = el.querySelector('.term-dev__spot');
  const press = (sel, on) => el.querySelectorAll(sel).forEach((b) => b.setAttribute('aria-pressed', String(on(b))));
  const showers = (on) => {
    state.shower = on;
    press('[data-shower]', () => on);
  };
  const fly = (on) => {
    state.fly = on;
    press('[data-fly]', () => on);
  };
  const turnTo = (id) => {
    el.querySelectorAll('[data-page]').forEach((q) => (q.hidden = q.dataset.page !== id));
    el.querySelectorAll('[data-tab]').forEach((q) => q.setAttribute('aria-selected', String(q.dataset.tab === id)));
    el.scrollTop = 0;
  };
  const showTime = () => {
    press('[data-time="live"]', () => state.time === null);
    press('[data-fast]', () => state.fast);
    clock.textContent = state.time === null ? 'live' : hhmm(state.time * 1440);
    if (state.time !== null) slider.value = String(Math.round(state.time * 1440));
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tab) return turnTo(b.dataset.tab);
    if (b.dataset.go) return go(b.dataset.go);
    if (b.hasAttribute('data-back')) return go('back');
    if (b.hasAttribute('data-fly')) return fly(!state.fly);
    if (b.hasAttribute('data-copy')) return copy(spot.textContent);
    if (b.hasAttribute('data-clean')) {
      state.clean = !state.clean;
      return press('[data-clean]', () => state.clean);
    }
    if (b.dataset.pace) {
      state.pace = +b.dataset.pace;
      return press('[data-pace]', (x) => x === b);
    }
    if (b.dataset.weather) {
      state.weather = b.dataset.weather === 'live' ? null : weathers.find((w) => w.name === b.dataset.weather);
      press('[data-weather]', (x) => x === b);
    } else if (b.dataset.em) {
      state.em = SKIES[b.dataset.em];
      press('[data-em]', (x) => x === b);
    } else if (b.hasAttribute('data-shower')) {
      showers(!state.shower);
    } else if (b.hasAttribute('data-stay')) {
      state.stay = !state.stay;
      press('[data-stay]', () => state.stay);
    } else if (b.hasAttribute('data-breath')) {
      state.breath = !state.breath;
      press('[data-breath]', () => state.breath);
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
      corner.hidden = on || !state.stay;
    },
    corner,
    // whether anyone looks at the numbers
    get counting() {
      return !el.hidden || state.stay;
    },
    numbers(q) {
      meter.innerHTML = corner.innerHTML = LINES(q).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    },
    // the places it offers from now on
    places: list,
    // a meteor shower now, or none
    showers,
    // noclip on or off
    fly,
    // where you stand, { pos, yaw }
    at({ pos, yaw }) {
      const told = `x ${pos[0].toFixed(1)}  y ${pos[1].toFixed(1)}  z ${pos[2].toFixed(1)}  ${((((-yaw * 180) / Math.PI) % 360) + 360).toFixed(0) % 360}°`;
      if (spot.textContent !== told) spot.textContent = told;
    },
    // moves the set time on by dt seconds when fast is on, a day a minute, from now when it was following the clock
    tick(dt, now) {
      if (!state.fast) return;
      state.time = ((state.time ?? now) + dt / 60) % 1;
      showTime();
    },
  };
}
