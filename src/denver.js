/* Denver sub-site — entry. The Mile High City in blocks: an ASCII skyline
   sliding past behind the page, places on a street map, weather and air,
   typical traffic, news and getting around.
   Reuses the main site's modules (theme, season, sound, nav, cursor, reveal,
   clock, units); the page's own parts live in src/denver/. */

import { initTheme } from './modules/theme.js';
import { initSeason } from './modules/season.js';
import { initSound } from './modules/sound.js';
import { initNav } from './modules/nav.js';
import { initCursor } from './modules/cursor.js';
import { initReveal } from './modules/reveal.js';
import { initClock } from './modules/clock.js';
import { initUnits } from './modules/units.js';
import { Skyline } from './denver/skyline.js';
import { bindZoomLinks } from './denver/zoom.js';
import { initPlaces } from './denver/places.js';
import { initWeather } from './denver/weather.js';
import { initTraffic } from './denver/traffic.js';
import { initNews } from './denver/news.js';
import { createCityscape } from './denver/cityscape.js';

initUnits();

let sound = null;
try {
  // the city's own soundscape (traffic, light rail, magpies…) instead of the mountains'
  sound = initSound({ ambience: createCityscape });
} catch (err) {
  console.warn('Denver: shared sound module did not start.', err);
}

initTheme();
initSeason();
initNav({ sound });
initCursor();
initReveal();
initClock();

/* ---------- the skyline ---------- */

let arriving = false;
try {
  arriving = sessionStorage.getItem('dn-arrive') === '1';
  sessionStorage.removeItem('dn-arrive');
} catch {
  /* storage blocked */
}

const sky = document.getElementById('skyline');
// scrolling zooms in until the building faces fill the screen (src/denver/facade.js)
if (sky) new Skyline(sky, { fade: true, close: true, rise: arriving });

const band = document.getElementById('bandArt');
if (band) new Skyline(band, { theme: 'night', seed: 1858 });

/* back to the mountains: zoom into the forest */
bindZoomLinks(document, { before: () => sound?.woosh?.() });

/* ---------- the blocks ---------- */

initTraffic();
initPlaces();
initWeather();
initNews();
