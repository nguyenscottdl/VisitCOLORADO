/* Trail guide panel: the route's stops in order (OpenStreetMap features we
   picked along the line), with the distance from the start measured along
   the line, their height and a short note. Picking a stop flies the 3D view
   there and puts the marker on it. */

import { esc } from './util.js';
import { routeLines, project } from './routes.js';
import { routeProfile, eleOn } from './elevation.js';
import { elev } from './units.js';
import { dist } from './profile.js';

const GLYPH = {
  trailhead: '⌂',
  falls: '≋',
  lake: '◌',
  summit: '▲',
  pass: '⋀',
  view: '◉',
  junction: '┼',
  camp: 'Δ',
  visitor: 'i',
  town: '■',
};
const KIND = {
  trailhead: 'Trailhead',
  falls: 'Waterfall',
  lake: 'Lake',
  summit: 'Summit',
  pass: 'Pass',
  view: 'Viewpoint',
  junction: 'Junction',
  camp: 'Camp',
  visitor: 'Visitor centre',
  town: 'Town',
};

/**
 * @param {HTMLElement} el panel to fill
 * @param {object} t tours.json entry
 * @param {{onPick?: (w: {name: string, lat: number, lon: number, ft?: number, line: number | null, p: number | null}) => void}} [o]
 */
export function mountTrail(el, t, o = {}) {
  let wps = t.waypoints || [];
  if (!wps.length) {
    el.innerHTML = `<p class="trail__empty">No stops are listed for this route yet.</p>`;
    return { destroy() {} };
  }
  let at = []; // per waypoint: { line, p, m, dist } on the route line, or null
  let lines = [];
  let destroyed = false;

  function render() {
    const multi = lines.length > 1;
    el.innerHTML = `
      <ol class="trail">
        ${wps
          .map((w, i) => {
            const a = at[i];
            const sec = multi && a ? lines.find((l) => l.index === a.line)?.name : '';
            // re-rendered on rm:unit, so plain text in the current units
            const mi = a ? dist(a.m) : '';
            const ft = w.ft ? elev(w.ft) : '';
            return `<li>
              <button class="trail__stop" type="button" data-w="${i}">
                <span class="trail__mile mono">${mi ? esc(mi) : '·'}</span>
                <span class="trail__glyph" aria-hidden="true">${GLYPH[w.kind] || '+'}</span>
                <span class="trail__main">
                  <span class="trail__name">${esc(w.name)}</span>
                  <span class="trail__kind mono">${esc(KIND[w.kind] || w.kind || '')}${sec ? ` · ${esc(sec)}` : ''}${
                    ft ? ` · <span data-ele="${i}">${esc(ft)}</span>` : `<span data-ele="${i}"></span>`
                  }</span>
                  ${w.note ? `<span class="trail__note">${esc(w.note)}</span>` : ''}
                </span>
                <span class="trail__go mono" aria-hidden="true">Show</span>
              </button>
            </li>`;
          })
          .join('')}
      </ol>
      <p class="trail__credit mono">Stops: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>. Distances are measured along the route line from its start, so they are approximate.</p>`;
    heights();
  }

  // stops without a listed height take one from the profile, when it is ready
  function heights() {
    if (wps.every((w) => w.ft)) return;
    routeProfile(t.id).then((prof) => {
      if (destroyed || !prof) return;
      wps.forEach((w, i) => {
        const a = at[i];
        const span = el.querySelector(`[data-ele="${i}"]`);
        if (w.ft || !a || !span) return;
        const l = prof.lines.find((x) => x.index === a.line);
        const e = eleOn(l, a.p);
        if (e != null) span.textContent = ` · ${elev(e * 3.28084)}`;
      });
    });
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-w]');
    if (!b) return;
    const i = Number(b.dataset.w);
    const w = wps[i];
    el.querySelectorAll('[data-w]').forEach((x) => x.removeAttribute('aria-current'));
    b.setAttribute('aria-current', 'true');
    const a = at[i];
    o.onPick?.({ name: w.name, lat: w.lat, lon: w.lon, ft: w.ft, line: a ? a.line : null, p: a ? a.p : null });
  });

  const relabel = () => !destroyed && lines.length && render();
  document.addEventListener('rm:unit', relabel);

  routeLines(t.id).then((r) => {
    if (destroyed) return;
    lines = r.lines;
    // in route order: by line, then distance along it; stops off the line go last
    const rank = (a) => (a && a.dist < 600 ? lines.findIndex((l) => l.index === a.line) * 1e7 + a.m : Infinity);
    const both = wps.map((w) => ({ w, a: lines.length ? project(lines, w.lat, w.lon) : null }));
    both.sort((x, y) => rank(x.a) - rank(y.a));
    wps = both.map((x) => x.w);
    at = both.map((x) => (x.a && x.a.dist < 600 ? x.a : null));
    render();
  });
  el.innerHTML = `<p class="trail__empty mono" role="status">Measuring the stops…</p>`;

  return {
    destroy() {
      destroyed = true;
      document.removeEventListener('rm:unit', relabel);
    },
  };
}
