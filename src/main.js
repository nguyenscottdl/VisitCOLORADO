/* Rocky Mountains — main entry. */

import { AsciiField } from './ascii/field.js';
import { initTheme } from './modules/theme.js';
import { initSound } from './modules/sound.js';
import { initNav } from './modules/nav.js';
import { initCursor } from './modules/cursor.js';
import { initReveal } from './modules/reveal.js';
import { initClock, initCounters } from './modules/clock.js';
import { initWeather } from './modules/weather.js';
import { initNews } from './modules/news.js';
import { initTours } from './modules/tours.js';
import { initGallery } from './modules/gallery.js';
import { initUnits } from './modules/units.js';
import { initSnow } from './modules/snow.js';
import { initSeason } from './modules/season.js';
import { MountainZoom } from './mountains/closeup.js';

initUnits(); // before anything renders a length
const sound = initSound();
initTheme();
initSeason();
const snow = initSnow({ sound });
initNav({ sound });
initCursor();
initReveal();
initClock();
initCounters();

/* ---------- ASCII scenes ---------- */

const root = document.documentElement;
const heroEl = document.querySelector('.hero');

const hero = new AsciiField(document.getElementById('terrain'), {
  seed: 14,
  scene: 'panorama',
  labels: true,
  drift: 0.8,
  interactive: true,
  target: heroEl,
  critters: true, // birds by day, shooting stars by night
  res: 3.1,
  maxCells: 170000,
});

const rangeArt = document.querySelector('.range__art');
new AsciiField(document.getElementById('rangeArt'), {
  seed: 3,
  scene: 'portrait',
  landmark: 'elbert',
  drift: 0,
  fps: 24,
  interactive: true,
  target: rangeArt,
  maxCells: 90000,
});

new AsciiField(document.getElementById('bandArt'), {
  seed: 21,
  scene: 'band',
  theme: 'night',
  drift: 0.5,
  fps: 20,
  maxCells: 90000,
});

heroEl?.addEventListener('rm:snow', () => sound.chime());

/* Scroll: zoom in on the range until one mountain face fills the screen, then
   slide down it with the page (src/mountains/closeup.js, like Denver's towers).
   It also fades the terrain behind the content; without it, the plain fade. */
let zoom = null;
try {
  zoom = new MountainZoom(document.getElementById('terrain'), hero, { seed: 14 });
} catch (err) {
  console.warn('[main] mountain zoom unavailable', err);
}
let scrollQueued = false;
function onScroll() {
  scrollQueued = false;
  const f = window.scrollY / Math.max(1, window.innerHeight);
  if (zoom) zoom.update();
  else root.style.setProperty('--terrain-o', String(Math.max(0.14, 1 - f * 0.95).toFixed(3)));
  hero.setScroll(Math.min(1.2, f));
  hero.dim = f > 1.05;
}
window.addEventListener(
  'scroll',
  () => {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(onScroll);
    }
  },
  { passive: true },
);
onScroll();

/* ---------- Content ---------- */

initWeather({
  onData: ({ snowRate }) => snow.setWeatherRate(snowRate),
});
initNews();
initTours({ sound });
initGallery({ sound });
