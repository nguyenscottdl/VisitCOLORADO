// Red Rocks sub-site — entry

import { initTheme } from './modules/theme.js';
import { initSeason } from './modules/season.js';
import { initSound } from './modules/sound.js';
import { initNav } from './modules/nav.js';
import { initCursor } from './modules/cursor.js';
import { initReveal } from './modules/reveal.js';
import { initClock } from './modules/clock.js';
import { initUnits } from './modules/units.js';
import { Scene } from './redrocks/scene.js';
import { initStrata } from './redrocks/strata.js';
import { initWeather } from './redrocks/weather.js';
import { createAmphitheatre } from './redrocks/amphitheatre.js';

initUnits();

let sound = null;
try {
  sound = initSound({ ambience: createAmphitheatre });
  sound.setPlace?.('amphitheatre');
} catch (err) {
  console.warn('Red Rocks: shared sound module did not start.', err);
}

initTheme();
initSeason();
initNav({ sound });
initCursor();
initReveal();
initClock();

const heroArt = document.getElementById('heroArt');
const bandArt = document.getElementById('bandArt');
if (heroArt) new Scene(heroArt);
if (bandArt) new Scene(bandArt, { theme: 'night', band: true });
initStrata(document.getElementById('strataArt'));
initWeather(document.getElementById('rrWeather'));
