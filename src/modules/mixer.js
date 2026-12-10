/* Sound mixer: one level per kind of sound, shared by every page and by the
   walk, kept in localStorage ('rm-mix') once someone moves a slider.

   Audio code asks for a bus: `bus(AC, 'water', dest)` gives a GainNode that
   follows the 'water' level live (any AudioContext). One-off sounds that make
   their own nodes can read `level('steps')` instead. A page or the walk lists
   the channels it has with `declare(...)`; the panel shows those.

   The panel opens from a button beside the sound toggle (not on phones, where
   the nav has no room: there it's in the site menu) and from the walk's
   toolbar. It is a popover: Escape or a click outside closes it. */

const KEY = 'rm-mix';

/** Channel ids, in panel order, with their labels. */
export const CHANNELS = {
  master: 'All sound',
  water: 'River & water',
  wind: 'Wind',
  wildlife: 'Birds & animals',
  steps: 'Footsteps',
  engine: 'Engine',
  weather: 'Rain & thunder',
  city: 'City',
  scene: 'Soundscape',
  music: 'Music',
  ui: 'Clicks & chimes',
};

let levels = read();
const used = new Map(); // channel → how many have declared it
const live = new Set(); // {g, name, AC}

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

/** The slider position 0..1 (1 unless someone moved it). */
export const position = (name) => {
  const v = Number(levels[name]);
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
};

/** The gain for a channel: the slider squared, so halfway is a lot quieter, as ears expect. */
export const level = (name) => position(name) ** 2;

function apply(name) {
  for (const b of live) {
    if (b.AC.state === 'closed') {
      live.delete(b);
      continue;
    }
    if (b.name === name) b.g.gain.setTargetAtTime(level(name), b.AC.currentTime, 0.04);
  }
}

/** Set a channel's slider (0..1) and keep it. */
export function setLevel(name, v) {
  levels = { ...levels, [name]: Math.round(Math.min(1, Math.max(0, v)) * 100) / 100 };
  try {
    localStorage.setItem(KEY, JSON.stringify(levels));
  } catch {
    /* private mode: it lasts the visit */
  }
  apply(name);
  document.dispatchEvent(new CustomEvent('rm:mix', { detail: { name, value: position(name) } }));
}

/** Every channel back to full; the stored choice is dropped. */
export function resetLevels() {
  levels = {};
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
  for (const name of Object.keys(CHANNELS)) apply(name);
  document.dispatchEvent(new CustomEvent('rm:mix', { detail: { name: null } }));
}

// another tab moved a slider
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  levels = read();
  for (const name of Object.keys(CHANNELS)) apply(name);
  document.dispatchEvent(new CustomEvent('rm:mix', { detail: { name: null } }));
});

/** This page (or the walk) has these channels. Returns a function that takes them back. */
export function declare(...names) {
  for (const n of names) used.set(n, (used.get(n) || 0) + 1);
  render();
  return () => {
    for (const n of names) {
      const c = (used.get(n) || 0) - 1;
      if (c > 0) used.set(n, c);
      else used.delete(n);
    }
    render();
  };
}

/** A GainNode on `dest` that follows a channel's level. */
export function bus(AC, name, dest) {
  const g = AC.createGain();
  g.gain.value = level(name);
  g.connect(dest);
  live.add({ g, name, AC });
  return g;
}

/* ---------- the panel ---------- */

const ICON = `<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-linecap="square"><path d="M3 1.5v13M8 1.5v13M13 1.5v13" stroke-width="1.2"/><path d="M1 10.5h4M6 4.5h4M11 8h4" stroke-width="2.4"/></svg>`;
export const MIXER_ICON = ICON;

let panel = null;
let list = null;
let offNote = null;
let opener = null;
let closed = { at: 0, by: null };
const popover = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;

// only the mixer's own buttons say whether it's open (the site's Menu button means the menu)
const mark = (el, open) => el?.getAttribute('aria-controls') === 'soundMixer' && el.setAttribute('aria-expanded', String(open));

function soundOn() {
  return document.getElementById('soundToggle')?.getAttribute('aria-pressed') === 'true';
}

function build() {
  if (panel) return;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('../styles/mixer.css', import.meta.url).href;
  document.head.append(css);

  panel = document.createElement('div');
  panel.className = 'mixer';
  panel.id = 'soundMixer';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'mixerTitle');
  if (popover) panel.popover = 'auto';
  else panel.hidden = true;
  panel.innerHTML = `
    <div class="mixer__head">
      <p class="mixer__title" id="mixerTitle"><span class="mixer__icon">${ICON}</span>Sound mixer</p>
      <button class="mixer__close" type="button" aria-label="Close the mixer"><span aria-hidden="true">✕</span></button>
    </div>
    <p class="mixer__off mono" hidden>Sound is off. <button class="mixer__on" type="button">Turn it on</button></p>
    <ul class="mixer__list" role="list"></ul>
    <div class="mixer__foot">
      <p class="mono">Kept on this device</p>
      <button class="mixer__reset" type="button">Reset</button>
    </div>`;
  list = panel.querySelector('.mixer__list');
  offNote = panel.querySelector('.mixer__off');
  document.body.append(panel);

  panel.addEventListener('input', (e) => {
    const r = e.target.closest('input[type="range"]');
    if (!r) return;
    setLevel(r.dataset.ch, r.value / 100);
    show(r);
  });
  panel.addEventListener('click', (e) => {
    if (e.target.closest('.mixer__close')) closeMixer();
    else if (e.target.closest('.mixer__reset')) {
      resetLevels();
      render();
    } else if (e.target.closest('.mixer__on')) {
      document.getElementById('soundToggle')?.click();
      sync();
    }
  });
  if (popover) {
    // (beforetoggle comes at once; toggle only after the click that caused it)
    panel.addEventListener('beforetoggle', (e) => {
      if (e.newState === 'closed') closed = { at: performance.now(), by: opener };
    });
    panel.addEventListener('toggle', (e) => {
      if (e.newState === 'open') return mark(opener, true);
      const was = closed.by;
      mark(was, false);
      // back where it came from, if focus was in the panel (light dismiss leaves it be)
      if (panel.contains(document.activeElement) || document.activeElement === document.body) was?.focus({ preventScroll: true });
      if (opener === was) opener = null;
    });
  } else {
    panel.addEventListener('keydown', (e) => e.key === 'Escape' && closeMixer());
  }
  const obs = new MutationObserver(sync);
  const t = document.getElementById('soundToggle');
  if (t) obs.observe(t, { attributes: true, attributeFilter: ['aria-pressed'] });
}

function show(r) {
  const v = Math.round(r.value);
  r.nextElementSibling.textContent = v === 0 ? 'off' : `${v}%`;
  r.setAttribute('aria-valuetext', v === 0 ? 'off' : `${v} percent`);
}

function sync() {
  if (!panel) return;
  offNote.hidden = soundOn() || !document.getElementById('soundToggle');
}

function render() {
  if (!panel) return;
  const names = Object.keys(CHANNELS).filter((n) => n === 'master' || used.has(n));
  const focused = document.activeElement?.dataset?.ch;
  list.innerHTML = names
    .map(
      (n) => `<li class="mixer__row${n === 'master' ? ' mixer__row--master' : ''}">
        <label for="mix-${n}">${CHANNELS[n]}</label>
        <input type="range" id="mix-${n}" data-ch="${n}" min="0" max="100" step="5" value="${Math.round(position(n) * 100)}">
        <output class="mono" for="mix-${n}"></output>
      </li>`,
    )
    .join('');
  list.querySelectorAll('input').forEach(show);
  if (focused) list.querySelector(`[data-ch="${focused}"]`)?.focus();
  sync();
}

/** Open the panel from a button (it says it's expanded, and gets focus back after). */
export function openMixer(from) {
  build();
  render();
  if (opener && opener !== from) mark(opener, false);
  opener = from || null;
  // inside a modal dialog (the walk), everything outside it is inert: open within it
  const host = from?.closest('dialog[open]') || document.body;
  if (panel.parentElement !== host) {
    if (popover && panel.matches(':popover-open')) panel.hidePopover();
    host.append(panel);
  }
  panel.classList.toggle('mixer--in-dialog', host !== document.body);
  if (popover) {
    if (!panel.matches(':popover-open')) panel.showPopover();
  } else panel.hidden = false;
  mark(opener, true);
  list.querySelector('input')?.focus({ preventScroll: true });
}

export function closeMixer() {
  if (!panel) return;
  if (popover) {
    if (panel.matches(':popover-open')) panel.hidePopover();
  } else {
    panel.hidden = true;
    mark(opener, false);
    opener?.focus({ preventScroll: true });
    opener = null;
  }
}

export const mixerOpen = () => Boolean(panel && (popover ? panel.matches(':popover-open') : !panel.hidden));

/** For a button that opens and closes it. */
export function toggleMixer(from) {
  const open = panel && (popover ? panel.matches(':popover-open') : !panel.hidden);
  if (open && opener === from) return closeMixer();
  // the press on this very button already closed it (a click outside a popover closes it)
  if (!open && closed.by === from && performance.now() - closed.at < 400) return;
  openMixer(from);
}

/**
 * The page's ways in: a button beside the sound toggle (hidden on phones by
 * mixer.css) and an entry in the site menu. Called once by initSound().
 */
export function initMixer() {
  const sound = document.getElementById('soundToggle');
  if (!sound || document.getElementById('mixerToggle')) return;
  build();
  const b = document.createElement('button');
  b.className = 'icon-btn mixer-btn';
  b.id = 'mixerToggle';
  b.type = 'button';
  b.setAttribute('aria-label', 'Sound mixer');
  b.setAttribute('aria-haspopup', 'dialog');
  b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-controls', 'soundMixer');
  b.innerHTML = ICON;
  sound.after(b);
  b.addEventListener('click', () => toggleMixer(b));

  const menu = document.getElementById('menu');
  const aside = menu?.querySelector('.menu__aside');
  if (aside) {
    const m = document.createElement('button');
    m.className = 'pill menu__mixer';
    m.type = 'button';
    m.setAttribute('aria-haspopup', 'dialog');
    m.innerHTML = `${ICON}<span>Sound mixer</span>`;
    aside.prepend(m);
    m.addEventListener('click', () => {
      // the menu closes first (focus goes back to its Menu button, and returns there after)
      menu.close();
      openMixer(document.getElementById('menuOpen'));
    });
  }
}
