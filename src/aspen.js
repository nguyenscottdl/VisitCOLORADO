/* Aspen sub-site — entry. "Earth, Wind & Fire", staged as an opera house:
   the Maroon Bells trail (earth), live weather (wind) and the music library
   (fire), with wood, velvet drapes and the house's own sounds.
   Reuses the main site's modules (theme, season, sound, nav, cursor, reveal,
   clock, units) and its ASCII engine; the page's own parts live in src/aspen/:
   stage.js paints the wood and the velvet and raises the curtain,
   operahouse.js is the soundscape sound.js plays in place of the mountain one. */

import { AsciiField } from './ascii/field.js';
import { initTheme } from './modules/theme.js';
import { initSeason } from './modules/season.js';
import { initSound } from './modules/sound.js';
import { initNav } from './modules/nav.js';
import { initCursor } from './modules/cursor.js';
import { initReveal } from './modules/reveal.js';
import { initClock } from './modules/clock.js';
import { initUnits } from './modules/units.js';
import { initTown } from './aspen/town.js';
import { initLibrary } from './aspen/library.js';
import { initStage } from './aspen/stage.js';
import { createOperaHouse } from './aspen/operahouse.js';

// any id but null: the house is open. The player sets null while a record plays.
const PLACE = 'opera-house';

initUnits();

let sound = null;
try {
  sound = initSound({ ambience: createOperaHouse });
  sound.setPlace?.(PLACE);
} catch (err) {
  console.warn('Aspen: shared sound module did not start.', err);
}

initTheme();
initSeason();
initNav({ sound });
initCursor();
initReveal();
initClock();
initStage();

/* ---------- ASCII scenes: the painted backdrop and the night outside ---------- */

const peak = document.getElementById('peak');
new AsciiField(document.getElementById('peakArt'), {
  seed: 202,
  scene: 'portrait',
  landmark: 'maroon',
  valley: 'lake',
  drift: 0,
  fps: 24,
  interactive: true,
  target: peak,
  maxCells: 56000,
});
peak?.addEventListener('rm:snow', () => sound?.chime?.());

new AsciiField(document.getElementById('bandArt'), {
  seed: 31,
  scene: 'band',
  theme: 'night',
  drift: 0.5,
  fps: 20,
  maxCells: 50000,
});

/* ---------- earth, wind, fire ---------- */

initTown();
initLibrary({ sound, place: PLACE });
