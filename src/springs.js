/* Colorado Springs sub-site — entry.
   Reuses the main site's modules (theme, season, sound, nav, cursor, reveal,
   clock, units) and its ASCII engine; the episode picker, music player and
   random backdrop live in src/springs/. */

import { AsciiField } from './ascii/field.js';
import { initTheme } from './modules/theme.js';
import { initSeason } from './modules/season.js';
import { initSound } from './modules/sound.js';
import { initNav } from './modules/nav.js';
import { initCursor } from './modules/cursor.js';
import { initReveal } from './modules/reveal.js';
import { initClock } from './modules/clock.js';
import { initUnits } from './modules/units.js';
import { initPicker } from './springs/picker.js';
import { initMusic } from './springs/music.js';
import { applyRandomBackground } from './springs/backdrop.js';
import { initSouthParkColours } from './springs/palette.js';
import { initStudio } from './springs/studio.js';

const THEME_SOUNDS = { night: 'Assets/Sounds/day_to_night.mp3', day: 'Assets/Sounds/night_to_day.mp3' };

initUnits(); // the Pikes Peak caption follows the main site's °F / °C choice

/* Sound is an optional extra here: the picker must keep working even if the
   shared sound module fails to start. */
let sound = null;
try {
  sound = initSound();
} catch (err) {
  console.warn('Colorado Springs: shared sound module did not start.', err);
}

initTheme();
initSeason();
initNav({ sound });
initCursor();
initReveal();
initClock();

/* The sub-site has always played its own day/night sound on every switch.
   theme.js has already applied the new theme when this listener runs. */
document.getElementById('themeToggle')?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'night' ? 'night' : 'day';
  try {
    new Audio(THEME_SOUNDS[next]).play().catch(() => {});
  } catch {
    /* audio unavailable */
  }
});

/* ---------- ASCII scenes ---------- */

// the key visual: a wide frame, so a denser grid than the old 4:3 card
const peak = document.getElementById('peak');
const peakField = new AsciiField(document.getElementById('peakArt'), {
  seed: 11,
  scene: 'portrait',
  landmark: 'pikes',
  drift: 0, // a fixed landmark must not drift out of frame
  fps: 24,
  interactive: true,
  target: peak,
  maxCells: 130000,
});
peak?.addEventListener('rm:snow', () => sound?.chime?.());

const bandField = new AsciiField(document.getElementById('bandArt'), {
  seed: 27,
  scene: 'band',
  theme: 'night',
  drift: 0.5,
  fps: 20,
  maxCells: 50000,
});

// this page's fifth colour stop: orange, blue and red (src/springs/palette.js)
initSouthParkColours({ fields: [peakField, bandField], sound });

/* ---------- Picker ---------- */

applyRandomBackground();
initMusic();
initPicker();
initStudio();
