// South Park colours: orange, blue and red, for this page only

import { currentSeason, recolour, syncThemeColor } from '../modules/season.js';

const KEY = 'sp-palette';
const SCENE_SEASON = 'winter';
const root = document.documentElement;

export const southParkOn = () => root.hasAttribute('data-sp-palette');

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

  // season.js labels the button for the four seasons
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

  // Capture on document, so this runs before season.js's own listener on the button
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
