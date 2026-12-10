/* Featured routes: card grid with ASCII scenes, the route menu (route-menu.js)
   and the route dialog: 3D view on top, then tabs for the overview, the trail
   guide, the elevation profile and conditions with the visitor's own trip log. */

import { fetchJSON, esc, safeUrl, pad2, isExternal } from './util.js';
import { observe } from './reveal.js';
import { AsciiField } from '../ascii/field.js';
import { getStationNow, temp, unitLabel } from './weather.js';
import { convertText, unitsAttr } from './units.js';
import { createRouteMenu } from './route-menu.js';
import { isSaved } from './hikes.js';
import { mountTrail } from './trail.js';
import { mountProfile } from './profile.js';
import { mountReports } from './reports.js';

let tours = [];
let caseField = null;
let case3d = null;
let load3d = 0; // bumps on every open/close so late loads are dropped
let current = -1;
let snd = null; // sound module: the ambience follows the open route's place
let panels = {}; // tab -> mounted panel (trail, profile, reports), made on first show
let tabNow = 'overview';
let marker = null; // { line, p }: kept for a 3D view that arrives after the panel set it

const has3d = () => 'WebGL2RenderingContext' in window;
const isDrive = (t) => /drive|byway/i.test(t.type || '');

const TABS = (t) => [
  ['overview', 'Overview'],
  ['trail', isDrive(t) ? 'Stops' : 'Trail guide'],
  ['profile', 'Profile'],
  ['reports', 'Conditions & log'],
];

function setMarker(line, p, label = '') {
  marker = { line, p, label };
  case3d?.setMarker(line, p, label);
}

/** Lazy-load three.js and mount the 3D ASCII terrain over the 2D art. */
function mount3D(art, t, dialog) {
  if (!t.view3d || !has3d()) return;
  const token = ++load3d;
  art.classList.add('is-loading-3d');
  import('../three/route3d.js')
    .then(({ createRoute3D }) => {
      if (token !== load3d || !dialog.open) return;
      case3d = createRoute3D(art, t, {
        onReady: () => {
          if (token !== load3d) return;
          art.classList.remove('is-loading-3d');
          art.classList.add('is-3d');
          const walkBtn = art.querySelector('[data-walk]');
          if (walkBtn) walkBtn.hidden = false;
          // the 2D field is hidden now; stop its animation loop
          caseField?.destroy();
          caseField = null;
        },
        onFail: () => art.classList.remove('is-loading-3d'),
        // a click on the route line: marker there, and the profile follows
        onPick: ({ line, p }) => setMarker(line, p, panels.profile?.set(line, p) || ''),
      });
      if (marker) case3d.setMarker(marker.line, marker.p, marker.label);
    })
    .catch((err) => {
      console.warn('[tours] 3D view unavailable:', err);
      art.classList.remove('is-loading-3d');
    });
}

/* "Walk this hike": a first-person walk on the route (src/walk/), loaded on
   first press. The 3D view rests underneath while it is open. */
let walk = null;
function openWalkFrom(btn) {
  const i = current;
  const t = tours[i];
  if (!t || walk) return;
  btn.setAttribute('aria-busy', 'true');
  import('../walk/walk.js')
    .then(({ openWalk }) => {
      btn.removeAttribute('aria-busy');
      if (current !== i || !btn.isConnected) return;
      case3d?.pause?.(true);
      walk = openWalk({
        route: t,
        sound: snd,
        opener: btn,
        start: marker ? { line: marker.line, p: marker.p } : null,
        code: code(i),
        onClose: () => {
          walk = null;
          case3d?.pause?.(false);
        },
      });
    })
    .catch((err) => {
      btn.removeAttribute('aria-busy');
      console.warn('[tours] walk unavailable:', err);
    });
}

function unmount3D() {
  walk?.close();
  load3d++;
  case3d?.destroy();
  case3d = null;
}

function unmountPanels() {
  for (const p of Object.values(panels)) p?.destroy?.();
  panels = {};
  marker = null;
}

const code = (i) => `RM—${pad2(i + 1)}`;

/* Text with lengths in it: the attribute keeps the imperial source, units.js
   re-renders it when the °F/°C (mi/km) toggle changes. */
const U = (s) => ` data-units="${unitsAttr(s ?? '')}"`;
const T = (s) => esc(convertText(s ?? ''));

function cardHTML(t, i) {
  return `
  <article class="tour" data-reveal data-cursor="Open" style="--d:${i % 2}">
    <div class="tour__media">
      <canvas aria-hidden="true"></canvas>
      <span class="tour__code mono">${code(i)}</span>
      <span class="tour__region mono">${esc(t.region)}</span>
      <span class="tour__saved mono" data-saved${isSaved(t.id) ? '' : ' hidden'}><span aria-hidden="true">★</span> Saved</span>
    </div>
    <p class="tour__meta mono"${U(`${t.type} · ${t.distance} · ${t.high}`)}>${T(`${t.type} · ${t.distance} · ${t.high}`)}</p>
    <h3 class="tour__title"><button class="tour__open" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="routeMenu" data-i="${i}">${esc(t.title)}</button></h3>
  </article>`;
}

function nowText(t) {
  const now = getStationNow(t.station);
  if (!now) return 'Live conditions loading…';
  return `${now.name} · ${temp(now.tempF)}${unitLabel()} · ${now.label}`;
}

function linkPill(l) {
  const ext = isExternal(l.url);
  return `<a class="pill" href="${safeUrl(l.url)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(l.label)} <span class="arrow" aria-hidden="true">↗</span></a>`;
}

function caseHTML(t, i) {
  const n = tours.length;
  const prev = tours[(i - 1 + n) % n];
  const next = tours[(i + 1) % n];
  const facts = [
    ['Type', t.type],
    ['Distance', t.distance],
    ['Elevation gain', t.gain],
    ['High point', t.high],
    ['Difficulty', t.difficulty],
    ['Best season', t.season],
  ];
  const tabs = TABS(t);
  return `
  <div class="case__art">
    <canvas aria-hidden="true"></canvas>
    <div class="case__bar">
      <span class="tag mono">${code(i)} · ${esc(t.region)}</span>
      <div class="case__bar-end">
        ${t.view3d && has3d() ? `<button class="pill pill--dark case__walk" type="button" data-walk hidden>${isDrive(t) ? 'Walk this route' : 'Walk this hike'} <span aria-hidden="true">→</span></button>` : ''}
        <button class="pill" type="button" data-close>Close <span aria-hidden="true">✕</span></button>
      </div>
    </div>
  </div>
  <div class="case__body">
    <header class="case__head">
      <p class="case__meta mono"${U(`${t.type} · ${t.distance}`)}>${T(`${t.type} · ${t.distance}`)}</p>
      <h2 class="case__title" id="caseTitle">${esc(t.title)}</h2>
    </header>
    <div class="case__tabs" role="tablist" aria-label="${esc(t.title)}">
      ${tabs
        .map(
          ([k, label]) =>
            `<button class="case__tab mono" type="button" role="tab" id="tab-${k}" aria-controls="panel-${k}" aria-selected="false" tabindex="-1" data-tab="${k}">${label}</button>`,
        )
        .join('')}
    </div>
    <div class="case__panel case__panel--overview" role="tabpanel" id="panel-overview" aria-labelledby="tab-overview" hidden>
      <div class="case__text">
        <p class="lead"${U(t.summary)}>${T(t.summary)}</p>
        ${(t.overview || []).map((p) => `<p${U(p)}>${T(p)}</p>`).join('')}
        <h3>Getting there</h3>
        <p${U(t.access)}>${T(t.access)}</p>
        <h3>Permits &amp; passes</h3>
        <p${U(t.permits)}>${T(t.permits)}</p>
      </div>
      <aside>
        <dl class="facts mono">
          ${facts.map(([k, v]) => `<div><dt>${k}</dt><dd${U(v)}>${T(v)}</dd></div>`).join('')}
          <div><dt>Now nearby</dt><dd data-now>${esc(nowText(t))}</dd></div>
        </dl>
        <div class="case__links">
          ${(t.links || []).map(linkPill).join('')}
          ${t.related ? linkPill(t.related) : ''}
        </div>
        <p class="case__note mono">Figures are approximate. Confirm current conditions, closures and permits with the official source before you go.</p>
      </aside>
    </div>
    ${tabs
      .slice(1)
      .map(([k]) => `<div class="case__panel case__panel--${k}" role="tabpanel" id="panel-${k}" aria-labelledby="tab-${k}" hidden></div>`)
      .join('')}
    <nav class="case__nav" aria-label="More routes">
      <button class="pill" type="button" data-step="-1"><span aria-hidden="true">←</span> ${esc(prev.title)}</button>
      <button class="pill" type="button" data-step="1">${esc(next.title)} <span aria-hidden="true">→</span></button>
    </nav>
  </div>`;
}

/** Show one tab of the open route; its panel is built the first time. */
function selectTab(dialog, tab, focus = false) {
  const t = tours[current];
  if (!TABS(t).some(([k]) => k === tab)) tab = 'overview';
  tabNow = tab;
  dialog.querySelectorAll('[role="tab"]').forEach((b) => {
    const on = b.dataset.tab === tab;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    if (on && focus) b.focus();
    // a phone's tab row scrolls: keep the chosen tab in it
    if (on) b.parentElement.scrollLeft = Math.max(0, b.offsetLeft + b.offsetWidth / 2 - b.parentElement.clientWidth / 2);
  });
  dialog.querySelectorAll('[role="tabpanel"]').forEach((p) => (p.hidden = p.id !== `panel-${tab}`));
  const el = dialog.querySelector(`#panel-${tab}`);
  if (!el || panels[tab] || tab === 'overview') return;
  if (tab === 'trail') {
    panels.trail = mountTrail(el, t, {
      onPick: (w) => {
        case3d?.focusPoint(w.lat, w.lon, w.ft);
        if (w.line != null) {
          panels.profile?.set(w.line, w.p);
          setMarker(w.line, w.p, w.name);
        }
      },
    });
  } else if (tab === 'profile') {
    panels.profile = mountProfile(el, t, { onScrub: ({ line, p, label }) => setMarker(line, p, label) });
  } else if (tab === 'reports') {
    panels.reports = mountReports(el, t, { nowText: () => nowText(t) });
  }
}

function openCase(i, dialog, tab = tabNow) {
  current = i;
  const t = tours[i];
  snd?.setPlace?.(t.id);
  caseField?.destroy();
  unmount3D();
  unmountPanels();
  dialog.innerHTML = caseHTML(t, i);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  const art = dialog.querySelector('.case__art');
  caseField = new AsciiField(art.querySelector('canvas'), {
    scene: 'card',
    landmark: t.landmark,
    valley: t.valley,
    seed: t.seed,
    drift: 0,
    animate: 'always',
    interactive: true,
    target: art,
    maxCells: 70000,
  });
  mount3D(art, t, dialog);
  selectTab(dialog, tab);
  if (tabNow === 'overview') dialog.querySelector('[data-close]')?.focus();
  else {
    dialog.querySelector(`#tab-${tabNow}`)?.focus({ preventScroll: true });
    // bring the panel up while keeping the lower part of the 3D view in sight
    const tabs = dialog.querySelector('.case__tabs');
    dialog.scrollTop = Math.max(0, tabs.offsetTop - dialog.clientHeight * 0.42);
  }
}

export async function initTours({ sound } = {}) {
  const grid = document.getElementById('tourGrid');
  const dialog = document.getElementById('case');
  if (!grid || !dialog) return;
  snd = sound || null;

  try {
    tours = await fetchJSON('Assets/Data/tours.json');
  } catch (err) {
    grid.innerHTML = `<p class="lead">Routes failed to load: ${esc(err.message)}</p>`;
    return;
  }

  const count = document.getElementById('toursCount');
  if (count) count.textContent = `/ ${pad2(tours.length)} selected routes`;

  grid.innerHTML = tours.map(cardHTML).join('');

  grid.querySelectorAll('.tour').forEach((card, i) => {
    const t = tours[i];
    observe(card);
    const field = new AsciiField(card.querySelector('canvas'), {
      scene: 'card',
      landmark: t.landmark,
      valley: t.valley,
      seed: t.seed,
      drift: 0,
      animate: 'hover',
      fps: 24,
      maxCells: 32000,
    });
    const on = () => (field.hovering = true);
    const off = () => (field.hovering = false);
    card.addEventListener('pointerenter', on);
    card.addEventListener('pointerleave', off);
    card.addEventListener('focusin', on);
    card.addEventListener('focusout', off);
  });

  // focus goes back to whatever opened the route: a card, or a station's temperature
  let returnTo = null;
  const openFrom = (i, tab, anchor) => {
    if (!dialog.open) returnTo = anchor || document.activeElement;
    sound?.woosh();
    openCase(i, dialog, tab);
  };
  // the route menu comes first; browsers without popovers go straight to the route
  const menu = createRouteMenu({ tours, code, onOpen: openFrom });
  const press = (i, anchor) => (menu ? menu.open(i, anchor) : openFrom(i, 'overview', anchor));

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('.tour__open');
    if (btn) press(Number(btn.dataset.i), btn);
  });

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) {
      dialog.close();
      return;
    }
    const walkBtn = e.target.closest('[data-walk]');
    if (walkBtn) {
      openWalkFrom(walkBtn);
      return;
    }
    const tab = e.target.closest('[role="tab"]');
    if (tab) {
      selectTab(dialog, tab.dataset.tab);
      return;
    }
    const step = e.target.closest('[data-step]');
    if (step) {
      const n = tours.length;
      openCase((current + Number(step.dataset.step) + n) % n, dialog);
    }
  });

  dialog.addEventListener('keydown', (e) => {
    const tablist = e.target.closest('[role="tablist"]');
    if (tablist) {
      const keys = [...tablist.querySelectorAll('[role="tab"]')];
      const at = keys.indexOf(e.target);
      const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: keys.length - 1 }[e.key];
      if (to == null) return;
      e.preventDefault();
      selectTab(dialog, keys[(to + keys.length) % keys.length].dataset.tab, true);
      return;
    }
    // arrows belong to the panels' own controls (fields, radios, the profile scrubber)
    if (e.target.closest('[role="tabpanel"]:not(#panel-overview), input, textarea, select')) return;
    if (e.target.closest('a, button') && (e.key === 'Enter' || e.key === ' ')) return;
    if (e.key === 'ArrowRight') openCase((current + 1) % tours.length, dialog);
    if (e.key === 'ArrowLeft') openCase((current - 1 + tours.length) % tours.length, dialog);
  });

  dialog.addEventListener('close', () => {
    // 'close' is dispatched asynchronously (Chromium: at the next rendering
    // step). If a route was reopened in the meantime, its views must survive.
    if (dialog.open) return;
    caseField?.destroy();
    caseField = null;
    unmount3D();
    unmountPanels();
    tabNow = 'overview';
    snd?.setPlace?.(null);
    const opener = returnTo?.isConnected ? returnTo : grid.querySelector(`.tour__open[data-i="${current}"]`);
    returnTo = null;
    opener?.focus({ preventScroll: true });
  });

  // stations' temperatures and route names (weather.js) press a route by id
  document.addEventListener('rm:open-route', (e) => {
    const i = tours.findIndex((t) => t.id === e.detail?.id);
    if (i < 0) return;
    if (dialog.open) openCase(i, dialog, 'overview');
    else press(i, e.detail?.anchor || null);
  });

  // saved badges follow the on-device list (this tab or another)
  document.addEventListener('rm:hikes', () => {
    grid.querySelectorAll('.tour').forEach((card, i) => {
      const b = card.querySelector('[data-saved]');
      if (b) b.hidden = !isSaved(tours[i].id);
    });
  });

  const refreshNow = () => {
    if (!dialog.open || current < 0) return;
    const dd = dialog.querySelector('#panel-overview [data-now]');
    if (dd) dd.textContent = nowText(tours[current]);
    panels.reports?.refreshNow();
  };
  document.addEventListener('rm:weather', refreshNow);
  document.addEventListener('rm:unit', refreshNow);

  // sub-sites link straight to a route: index.html#route=maroon-bells
  const openFromHash = () => {
    const m = /^#route=([\w-]+)$/.exec(location.hash);
    const i = m ? tours.findIndex((t) => t.id === m[1]) : -1;
    if (i < 0) return;
    const btn = grid.querySelector(`.tour__open[data-i="${i}"]`);
    btn?.scrollIntoView({ block: 'center' });
    history.replaceState(null, '', `${location.pathname}${location.search}#tours`);
    openFrom(i, 'overview', btn);
  };
  openFromHash();
  window.addEventListener('hashchange', openFromHash);
}
