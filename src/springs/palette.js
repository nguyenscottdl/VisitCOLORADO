/* South Park colours: orange, blue and red, for this page only.

   They are a fifth stop on the page's colour button: autumn → winter →
   spring → summer → South Park → autumn. <html data-sp-palette> lies over
   the real season, so season.js, the shared rm-season choice and the main
   site never see it. South Park is this page's default: localStorage
   `sp-palette` holds 'off' only once someone has stepped away from it, and the
   head script applies the choice before first paint. The palettes are in
   springs.css. The ASCII scenes show their winter palette (the snowiest
   scene) through the gradient-map filters in ColoradoSprings.html. */

import { currentSeason, recolour, syncThemeColor } from '../modules/season.js';

const KEY = 'sp-palette';
const SCENE_SEASON = 'winter';
const root = document.documentElement;

export const southParkOn = () => root.hasAttribute('data-sp-palette');

/**
 * @param {object} o
 * @param {Array} o.fields the page's AsciiField scenes
 * @param {object|null} o.sound the shared sound module (for the click tick)
 */
export function initSouthParkColours({ fields = [], sound = null } = {}) {
  const btn = document.getElementById('seasonToggle');
  if (!btn) return;
  const glyph = btn.querySelector('.season-btn__glyph');
  const name = btn.querySelector('.season-btn__name');
  let announceTimer = 0;

  // on is the default, so it needs no key; off is remembered
  const store = (on) => {
    try {
      if (on) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, 'off');
    } catch {
      /* private mode */
    }
  };

  // season.js labels the button for the four seasons; here summer leads on
  // to South Park, and South Park back to autumn
  const label = () => {
    if (southParkOn()) {
      if (glyph) glyph.textContent = '★︎';
      if (name) name.textContent = 'South Park colours';
      btn.setAttribute('aria-label', 'South Park colours. Switch to autumn');
    } else if (currentSeason() === 'summer') {
      btn.setAttribute('aria-label', 'Summer colours. Switch to South Park colours');
    }
  };

  const syncFields = () => {
    if (!southParkOn()) return;
    for (const f of fields) f?.setSeason(SCENE_SEASON);
  };

  /* Capture on document, so this runs before season.js's own listener on the
     button: it steps summer → South Park itself, and hands South Park →
     autumn back to season.js as a summer → autumn step. */
  document.addEventListener(
    'click',
    (e) => {
      if (!e.target.closest?.('#seasonToggle')) return;

      if (southParkOn()) {
        clearTimeout(announceTimer);
        root.removeAttribute('data-sp-palette');
        root.dataset.season = 'summer';
        store(false);
        return; // season.js recolours to autumn and the scenes follow rm:season
      }

      if (currentSeason() !== 'summer') return;

      e.stopPropagation();
      sound?.press?.();
      store(true);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        glyph?.animate([{ transform: 'rotate(0deg) scale(0.6)' }, { transform: 'rotate(360deg) scale(1)' }], {
          duration: 700,
          easing: 'cubic-bezier(.22,1,.36,1)',
        });
      }
      recolour(() => {
        root.setAttribute('data-sp-palette', '');
        label();
        syncThemeColor();
        btn.classList.add('is-announcing');
        clearTimeout(announceTimer);
        announceTimer = setTimeout(() => btn.classList.remove('is-announcing'), 1600);
      });
      syncFields();
    },
    true,
  );

  // the calendar or a later season change: keep the label and scenes in step
  document.addEventListener('rm:season', () => {
    label();
    syncFields();
  });

  label();
  syncFields();
}
