// VisitCOLORADO hub: the places on the map

import { PLACES } from './geo.js';

const ZOOM_MS = 900;
const INSET = 8;

export function initPlaces(layer, map, { reduced = false, tempFor = () => null } = {}) {
  const hero = layer.closest('.vc-hero');
  const els = PLACES.map((p) => {
    const a = document.createElement('a');
    a.className = `vc-place vc-place--${p.vert}`;
    a.href = p.href;
    a.dataset.id = p.id;
    a.innerHTML = `<span class="vc-place__dot" aria-hidden="true"></span>
      <span class="vc-place__name">${p.name}</span>
      <span class="vc-place__card"><span class="mono">${p.code}</span> <span class="vc-place__line">${p.line}</span>
      <span class="vc-place__temp mono"></span></span>`;
    layer.append(a);
    a.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const [x, y] = map.toPx(p.lat, p.lon);
      zoomInto(hero, x, y, p.href, { reduced });
    });
    return { p, a, name: a.querySelector('.vc-place__name'), temp: a.querySelector('.vc-place__temp') };
  });

  // Where the hawk can sit: the top-centre of each name label, in hero CSS px
  let perchPts = [];

  // Positions from the map; labels flip sides at the screen edge
  function layout() {
    if (!map.view) return;
    for (const e of els) {
      const [x, y] = map.toPx(e.p.lat, e.p.lon);
      e.a.style.setProperty('--x', `${x.toFixed(1)}px`);
      e.a.style.setProperty('--y', `${y.toFixed(1)}px`);
      const w = e.name.offsetWidth;
      let side = e.p.side;
      if (side === 'l' && x - 14 - w < INSET) side = 'r';
      else if (side === 'r' && x + 14 + w > map.W - INSET) side = 'l';
      e.a.classList.toggle('vc-place--l', side === 'l');
      e.a.classList.toggle('vc-place--r', side === 'r');
      // The card opens towards the middle of the screen.
      e.a.classList.toggle('vc-place--up', y > map.H * 0.55);
      e.a.classList.toggle('vc-place--west', x > map.W * 0.6);
    }
    perchPts = els.map((e) => {
      const [x, y] = map.toPx(e.p.lat, e.p.lon);
      const w = e.name.offsetWidth, h = e.name.offsetHeight;
      const left = e.a.classList.contains('vc-place--l');
      const top = e.p.vert === 'u' ? -h - 6 : e.p.vert === 'd' ? 6 : -h / 2;
      return { id: e.p.id, x: x + (left ? -14 - w / 2 : 14 + w / 2), y: y + top };
    });
    layer.classList.add('is-placed');
  }

  function refresh() {
    for (const e of els) e.temp.textContent = tempFor(e.p.id) || '';
  }

  refresh();
  return { layout, refresh, perches: () => perchPts };
}

// The zoom into a place
export function zoomInto(hero, x, y, href, { reduced = false } = {}) {
  if (reduced || !hero) {
    location.assign(href);
    return;
  }
  hero.style.setProperty('--zx', `${x}px`);
  hero.style.setProperty('--zy', `${y}px`);
  hero.classList.add('is-zooming');
  setTimeout(() => location.assign(href), ZOOM_MS);
}

/* Coming back with Back from a site that was opened by a zoom. */
addEventListener('pageshow', () => {
  document.querySelector('.vc-hero.is-zooming')?.classList.remove('is-zooming');
});

