// VisitCOLORADO hub — entry

import { initTheme } from './modules/theme.js';
import { initSeason } from './modules/season.js';
import { initSound } from './modules/sound.js';
import { initNav } from './modules/nav.js';
import { initCursor } from './modules/cursor.js';
import { initReveal } from './modules/reveal.js';
import { initClock } from './modules/clock.js';
import { initUnits } from './modules/units.js';
import { createMap } from './hub/map.js';
import { createLife } from './hub/life.js';
import { initPlaces } from './hub/places.js';
import { GRID, fallbackElevation } from './hub/relief.js';
import { REGION, PLACES } from './hub/geo.js';
import { initRadio } from './hub/radio.js';
import { initDoors } from './hub/doors.js';
import { initUnder } from './hub/under.js';
import { initTermDoor } from './hub/term.js';
import { C } from './ascii/palettes.js';

initUnits();

let sound = null;
try {
  sound = initSound();
} catch (err) {
  console.warn('VisitCOLORADO: shared sound module did not start.', err);
}

initTheme();
initSeason();
initNav({ sound });
initCursor();
initReveal();
initClock();

/* ---------- the map and what moves on it ---------- */

const root = document.documentElement;
const hero = document.getElementById('top');
const ground = document.getElementById('vcGround');
const air = document.getElementById('vcAir');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const map = createMap(ground);
const life = createLife(map, ground, air, { reduced, perches: () => places?.perches() ?? [] });
const doors = initDoors(document.querySelector('.vc-doors__list'), map);
initTermDoor(document.querySelector('.vc-term__pc'), { reduced });
const under = initUnder(document.querySelector('.vc-under'), document.querySelector('.vc-band__art'), map);
const look = () => ({ theme: root.dataset.theme, season: root.dataset.season });

let living = false;
// Each time a rebuilt base map is swapped in (map.js paints in slices)
const show = () => life.relook();
map.onPainted(show);

let W = 0, H = 0;
function fit(w, h) {
  w = Math.round(w);
  h = Math.round(h);
  if (w === W && h === H) return;
  W = w;
  H = h;
  map.resize(W, H);
  places?.layout();
}

const fontReady = document.fonts?.load
  ? Promise.race([document.fonts.load('10px "JetBrains Mono"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => null)
  : Promise.resolve();

const wake = () => hero.style.setProperty('--vc-wake', map.colour(C.WAKE));

fontReady.then(() => {
  map.setLook(look());
  wake();
  const r = hero.getBoundingClientRect();
  fit(r.width, r.height);
  initMarkers();
  new ResizeObserver(([e]) => {
    const b = e.contentBoxSize?.[0];
    fit(b ? b.inlineSize : e.contentRect.width, b ? b.blockSize : e.contentRect.height);
  }).observe(hero);
  startTerrain();
});

const relook = () => {
  map.setLook(look());
  wake();
  doors.repaint();
  under.repaint();
};
document.addEventListener('rm:theme', relook);
document.addEventListener('rm:season', relook);

/* The loop runs only while the hero is on screen and the tab is visible. */
let inView = true;
const syncActive = () => life.setActive(inView && !document.hidden);
new IntersectionObserver(([e]) => {
  inView = e.isIntersecting;
  syncActive();
}).observe(hero);
document.addEventListener('visibilitychange', syncActive);

function terrainReady(t) {
  map.setTerrain(t);
  if (!living) {
    living = true;
    life.start();
    syncActive();
  }
  doors.repaint();
  under.repaint();
}

/* The fallback relief arrives first, then the real elevation (terrain.worker.js). */
function startTerrain() {
  let w;
  try {
    w = new Worker(new URL('./hub/terrain.worker.js', import.meta.url), { type: 'module' });
  } catch {
    w = null;
  }
  if (!w) {
    terrainReady({ elev: fallbackElevation(REGION, GRID.cols, GRID.rows), acc: new Float32Array(GRID.cols * GRID.rows).fill(1), ...GRID, real: false });
    return;
  }
  w.onmessage = (e) => {
    const d = e.data;
    if (d.elev) terrainReady(d);
    if (d.done) w.terminate();
  };
  w.onerror = (err) => console.warn('VisitCOLORADO: terrain worker failed.', err.message || err);
  w.postMessage({ ...GRID, progressive: true });
}

/* ---------- the places, and clicks on the map ---------- */

let places = null;
function initMarkers() {
  const layer = document.getElementById('vcPlaces');
  places = initPlaces(layer, map, { reduced, tempFor: (id) => radio.tempFor(id) });
  // The hawk leaves a marker that is hovered or focused.
  const startle = (e) => life.startle(e.target.closest?.('.vc-place')?.dataset.id);
  layer.addEventListener('pointerover', startle);
  layer.addEventListener('focusin', startle);
  places.layout();
}

const pointIn = (e) => {
  const r = hero.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};
const onMapItself = (e) => !e.target.closest('a, button, .vc-place, .vc-radio, .vc-nav');

hero.addEventListener('dblclick', (e) => {
  if (!onMapItself(e)) return;
  life.dive(...pointIn(e));
});

/* Rivers are one cell wide: a click within a cell of one counts. */
hero.addEventListener('click', (e) => {
  if (!onMapItself(e)) return;
  const [x, y] = pointIn(e);
  for (const dy of [0, -1, 1]) {
    for (const dx of [0, -1, 1]) {
      if (map.isWater(x + dx * map.cw, y + dy * map.ch)) {
        life.ripple(x, y);
        return;
      }
    }
  }
});

/* ---------- the Colorado radio ---------- */

const radio = initRadio(document.getElementById('vcRadio'), {
  places: PLACES,
  onWeather: () => places?.refresh(),
});

/* ---------- scrolling past the hero dims the map ---------- */

let vh = innerHeight;
const dim = () => hero.style.setProperty('--vc-dim', Math.min(1, scrollY / vh).toFixed(3));
addEventListener('scroll', dim, { passive: true });
addEventListener(
  'resize',
  () => {
    vh = innerHeight;
    dim();
  },
  { passive: true },
);
dim();
