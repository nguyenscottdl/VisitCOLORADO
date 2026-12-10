/* BLK-01 · Places: a filterable list from Assets/Data/denver-places.json and
   a map of central Denver (src/denver/placemap.js) with a lettered pin for
   each place. Hovering or focusing a card lights its pin; a pin points back to
   its card. The map is decoration (aria-hidden): every fact is in the list. */

import { fetchJSON, esc, safeUrl } from '../modules/util.js';
import { observe } from '../modules/reveal.js';
import { createPlaceMap } from './placemap.js';

const CODES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const CATS = {
  civic: 'Civic & official',
  park: 'Parks',
  food: 'Restaurants',
  culture: 'Sights & culture',
  hood: 'Neighbourhoods',
};

const mapsUrl = (p) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.address}`)}`;

export async function initPlaces() {
  const list = document.getElementById('placeList');
  const fig = document.getElementById('placeMap');
  const chips = document.getElementById('placeChips');
  const count = document.getElementById('placeCount');
  if (!list) return;

  let places;
  try {
    places = await fetchJSON('Assets/Data/denver-places.json');
  } catch (err) {
    list.innerHTML = `<li class="dn-muted">The places did not load: ${esc(err.message)}</li>`;
    return;
  }
  places.forEach((p, i) => (p.code = CODES[i] || String(i + 1)));

  list.innerHTML = places
    .map(
      (p, i) => `
      <li class="dn-place" data-cat="${esc(p.cat)}" data-id="${esc(p.id)}" data-reveal style="--d:${i % 4}">
        <span class="dn-place__pin mono" aria-hidden="true">${esc(p.code)}</span>
        <div class="dn-place__body">
          <p class="mono dn-place__kind">${esc(p.kind)} · ${esc(p.hood)}</p>
          <h3 class="dn-place__name">${esc(p.name)}</h3>
          <p class="dn-place__note">${esc(p.note)}</p>
          <p class="dn-place__links mono">
            <a href="${safeUrl(p.link.url)}" target="_blank" rel="noopener noreferrer">${esc(p.link.label)} <span aria-hidden="true">↗</span></a>
            <a href="${safeUrl(mapsUrl(p))}" target="_blank" rel="noopener noreferrer">Directions <span aria-hidden="true">↗</span><span class="sr-only"> to ${esc(p.name)} on Google Maps</span></a>
          </p>
        </div>
      </li>`,
    )
    .join('');
  list.querySelectorAll('[data-reveal]').forEach(observe);

  const cardFor = (id) => list.querySelector(`[data-id="${CSS.escape(id)}"]`);
  let map = null;
  const light = (li, on) => {
    li.classList.toggle('is-on', on);
    map?.light(li.dataset.id, on);
  };

  if (fig) {
    map = createPlaceMap(fig, places, {
      onHover: (id, on) => {
        const li = cardFor(id);
        if (li) light(li, on);
      },
      onPick: (id) => {
        const li = cardFor(id);
        if (!li || li.hidden) return;
        li.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
        li.querySelector('a')?.focus({ preventScroll: true });
      },
    });
  }

  /* cards → pins */
  list.addEventListener('pointerover', (e) => {
    const li = e.target.closest('.dn-place');
    if (li && !li.contains(e.relatedTarget)) light(li, true);
  });
  list.addEventListener('pointerout', (e) => {
    const li = e.target.closest('.dn-place');
    if (li && !li.contains(e.relatedTarget)) light(li, false);
  });
  list.addEventListener('focusin', (e) => {
    const li = e.target.closest('.dn-place');
    if (li) light(li, true);
  });
  list.addEventListener('focusout', (e) => {
    const li = e.target.closest('.dn-place');
    if (li && !li.contains(e.relatedTarget)) light(li, false);
  });

  /* filters */
  const filter = (cat) => {
    const ids = [];
    places.forEach((p) => {
      const show = cat === 'all' || p.cat === cat;
      const li = cardFor(p.id);
      if (li) li.hidden = !show;
      if (show) ids.push(p.id);
    });
    map?.filter(ids);
    if (count) count.textContent = `${ids.length} ${ids.length === 1 ? 'place' : 'places'}`;
    chips?.querySelectorAll('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
  };
  if (chips) {
    const counts = places.reduce((m, p) => ((m[p.cat] = (m[p.cat] || 0) + 1), m), {});
    chips.innerHTML = [['all', 'All'], ...Object.entries(CATS)]
      .map(([k, label]) => `<button class="pill pill--sm dn-chip" type="button" data-cat="${k}" aria-pressed="false">${esc(label)} <span class="dn-chip__n" aria-hidden="true">${k === 'all' ? places.length : counts[k] || 0}</span></button>`)
      .join('');
    chips.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]');
      if (b) filter(b.dataset.cat);
    });
  }
  filter('all');
}
