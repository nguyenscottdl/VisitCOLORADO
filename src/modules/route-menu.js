/* The route menu: pressing a route (its card, a station's temperature or a
   station's route name) opens this small panel first. It shows the route at a
   glance and offers what to do next: explore it in 3D, read the trail guide,
   see the elevation profile, log a trip, save it, get directions or a GPX.

   A popover beside the trigger on wide screens, a bottom sheet on phones.
   Keyboard: ↑/↓, Home/End and the first letter move between items, Enter or
   Space picks, Esc closes; focus goes back to the trigger. */

import { esc } from './util.js';
import { getStationNow, temp, unitLabel } from './weather.js';
import { convertText, unitsAttr } from './units.js';
import { isSaved, setSaved, lastReport, condLabel, canStore, trailhead, directionsUrl, downloadGpx } from './hikes.js';
import { routeProfile, eleOn } from './elevation.js';

const SHEET = matchMedia('(max-width: 640px)');

const fmtDay = (iso) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

/**
 * @param {{tours: object[], code: (i: number) => string, onOpen: (i: number, tab: string, anchor: HTMLElement | null) => void}} o
 */
export function createRouteMenu({ tours, code, onOpen }) {
  const el = document.getElementById('routeMenu');
  if (!el || !('showPopover' in el)) return null;

  let i = -1;
  let anchor = null;
  let picked = false; // closed by picking an item (focus goes elsewhere)

  const U = (s) => `<span data-units="${unitsAttr(s)}">${esc(convertText(s))}</span>`;

  function nowLine(t) {
    const now = getStationNow(t.station);
    return now ? `${now.name} · ${temp(now.tempF)}${unitLabel()} · ${now.label}` : 'Live conditions loading…';
  }

  function lastLine(t) {
    const r = lastReport(t.id);
    return r ? `Your last visit · ${fmtDay(r.date)}${r.cond ? ` · ${condLabel(r.cond)}` : ''}` : '';
  }

  function render() {
    const t = tours[i];
    const saved = isSaved(t.id);
    const drive = /drive|byway/i.test(t.type || '');
    const last = lastLine(t);
    const stats = [t.distance, t.gain, t.high, t.difficulty].filter(Boolean);
    el.innerHTML = `
      <div class="rmenu__head">
        <p class="rmenu__code mono">${esc(code(i))} · ${esc(t.region)}</p>
        <h2 class="rmenu__title" id="rmenuTitle">${esc(t.title)}</h2>
        <p class="rmenu__now mono" data-now>${esc(nowLine(t))}</p>
        <ul class="rmenu__stats mono" aria-label="At a glance">${stats.map((s) => `<li>${U(s)}</li>`).join('')}</ul>
        ${last ? `<p class="rmenu__last mono">${esc(last)}</p>` : ''}
      </div>
      <div class="rmenu__list" role="menu" aria-labelledby="rmenuTitle">
        <button class="rmenu__item" type="button" role="menuitem" data-act="overview"><span class="rmenu__glyph" aria-hidden="true">◭</span>Explore in 3D<kbd class="rmenu__kbd mono" aria-hidden="true">↵</kbd></button>
        <button class="rmenu__item" type="button" role="menuitem" data-act="trail"><span class="rmenu__glyph" aria-hidden="true">⋯</span>${drive ? 'Stops along the way' : 'Trail guide'}</button>
        <button class="rmenu__item" type="button" role="menuitem" data-act="profile"><span class="rmenu__glyph" aria-hidden="true">⁄</span>Elevation profile</button>
        <button class="rmenu__item" type="button" role="menuitem" data-act="reports"><span class="rmenu__glyph" aria-hidden="true">✎</span>Conditions &amp; my trip log</button>
        <span class="rmenu__sep" role="separator"></span>
        <button class="rmenu__item" type="button" role="menuitemcheckbox" aria-checked="${saved}" data-act="save"${
          canStore() ? '' : ' aria-disabled="true"'
        }><span class="rmenu__glyph" aria-hidden="true">${saved ? '★' : '☆'}</span><span data-save-label>${saved ? 'Saved to my hikes' : 'Save to my hikes'}</span></button>
        <a class="rmenu__item" role="menuitem" data-act="dir" href="#" target="_blank" rel="noopener"><span class="rmenu__glyph" aria-hidden="true">↗</span>Directions to ${drive ? 'the start' : 'the trailhead'}</a>
        <button class="rmenu__item" type="button" role="menuitem" data-act="gpx"><span class="rmenu__glyph" aria-hidden="true">⤓</span>Download GPX</button>
      </div>
      <p class="rmenu__note mono">${canStore() ? 'Saves and trip logs stay on this device.' : 'This browser is blocking storage, so saving is off.'}</p>`;
    const dir = el.querySelector('[data-act="dir"]');
    trailhead(t).then((p) => {
      if (!p || tours[i] !== t) return;
      dir.href = directionsUrl(p);
      dir.setAttribute('aria-label', `Directions to ${p.name} (opens Google Maps)`);
    });
  }

  const items = () => [...el.querySelectorAll('[role^="menuitem"]')];

  function place() {
    if (SHEET.matches || !anchor?.isConnected) {
      el.style.left = el.style.top = '';
      return;
    }
    const a = anchor.getBoundingClientRect();
    const W = el.offsetWidth;
    const H = el.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const gap = 8;
    const m = 12;
    const clampX = (x) => Math.min(Math.max(m, x), vw - W - m);
    const clampY = (y) => Math.min(Math.max(m, y), vh - H - m);
    let left;
    let top;
    // below the trigger, else above, else beside it (never over it), else centred
    if (a.bottom + gap + H <= vh - m) [left, top] = [clampX(a.left), a.bottom + gap];
    else if (a.top - gap - H >= m) [left, top] = [clampX(a.left), a.top - gap - H];
    else if (a.right + gap + W <= vw - m) [left, top] = [a.right + gap, clampY(a.top + a.height / 2 - H / 2)];
    else if (a.left - gap - W >= m) [left, top] = [a.left - gap - W, clampY(a.top + a.height / 2 - H / 2)];
    else [left, top] = [clampX((vw - W) / 2), clampY((vh - H) / 2)];
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  function open(index, from) {
    if (index < 0 || index >= tours.length) return;
    if (el.matches(':popover-open')) el.hidePopover();
    i = index;
    anchor = from || null;
    picked = false;
    render();
    anchor?.setAttribute('aria-expanded', 'true');
    el.showPopover();
    place();
    items()[0]?.focus({ preventScroll: true });
    // warm the profile so the panel and the GPX have heights quickly
    routeProfile(tours[i].id);
  }

  function close(pick = false) {
    picked = pick;
    if (el.matches(':popover-open')) el.hidePopover();
  }

  el.addEventListener('toggle', (e) => {
    if (e.newState !== 'closed') return;
    anchor?.setAttribute('aria-expanded', 'false');
    // back to the trigger unless an item moved focus on purpose
    if (!picked && (el.contains(document.activeElement) || document.activeElement === document.body)) {
      anchor?.focus({ preventScroll: true });
    }
  });

  el.addEventListener('keydown', (e) => {
    const list = items();
    const at = list.indexOf(document.activeElement);
    let to = -1;
    if (e.key === 'ArrowDown') to = (at + 1) % list.length;
    else if (e.key === 'ArrowUp') to = (at - 1 + list.length) % list.length;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = list.length - 1;
    else if (e.key === 'Tab') {
      e.preventDefault();
      close();
      return;
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      const k = e.key.toLowerCase();
      const order = [...list.slice(at + 1), ...list.slice(0, at + 1)];
      // match the label, not the glyph in front of it
      const label = (b) => b.textContent.replace(/^[^a-z]+/i, '').toLowerCase();
      const hit = order.find((b) => label(b).startsWith(k));
      if (hit) to = list.indexOf(hit);
    } else if (e.key === ' ' && document.activeElement?.tagName === 'A') {
      e.preventDefault();
      document.activeElement.click();
      return;
    } else return;
    if (to >= 0) {
      e.preventDefault();
      list[to].focus();
    }
  });

  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || i < 0) return;
    const t = tours[i];
    const act = b.dataset.act;
    if (act === 'save') {
      if (b.getAttribute('aria-disabled') === 'true') return;
      const on = b.getAttribute('aria-checked') !== 'true';
      if (!setSaved(t.id, on)) return;
      b.setAttribute('aria-checked', String(on));
      b.querySelector('.rmenu__glyph').textContent = on ? '★' : '☆';
      b.querySelector('[data-save-label]').textContent = on ? 'Saved to my hikes' : 'Save to my hikes';
      return;
    }
    if (act === 'dir') {
      if (b.getAttribute('href') === '#') e.preventDefault();
      close();
      return;
    }
    if (act === 'gpx') {
      b.setAttribute('aria-busy', 'true');
      // heights when the profile is ready within a few seconds; the file works without
      const prof = await Promise.race([routeProfile(t.id), new Promise((r) => setTimeout(r, 4000, null))]);
      const eleAt = prof ? (line, p) => eleOn(prof.lines.find((l) => l.index === line), p) : null;
      await downloadGpx(t, eleAt);
      b.removeAttribute('aria-busy');
      return;
    }
    const from = anchor;
    close(true);
    onOpen(i, act, from);
  });

  addEventListener('resize', () => el.matches(':popover-open') && place());
  // the menu stays where the trigger was if the page scrolls under it
  addEventListener('scroll', () => el.matches(':popover-open') && !SHEET.matches && place(), { passive: true });
  const refresh = () => {
    if (!el.matches(':popover-open') || i < 0) return;
    const now = el.querySelector('[data-now]');
    if (now) now.textContent = nowLine(tours[i]);
  };
  document.addEventListener('rm:weather', refresh);
  document.addEventListener('rm:unit', refresh);

  return {
    open,
    close,
    get isOpen() {
      return el.matches(':popover-open');
    },
  };
}
