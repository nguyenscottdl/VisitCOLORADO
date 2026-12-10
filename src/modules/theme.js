/* Day / night theme. Defaults to Colorado local time (06:00–18:00 = day);
   a manual choice is remembered. Broadcasts `rm:theme` on document.
   The switch is silent: the ambient soundscape (ambience.js) follows the
   theme on its own, so the button itself plays nothing. */

import { recolour, syncThemeColor } from './season.js';

const KEY = 'rm-theme';

export function denverHour(date = new Date()) {
  try {
    return +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', hour: 'numeric', hourCycle: 'h23' }).format(date);
  } catch {
    return date.getHours();
  }
}

export const autoTheme = () => {
  const h = denverHour();
  return h >= 6 && h < 18 ? 'day' : 'night';
};

function stored() {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'day' || t === 'night' ? t : null;
  } catch {
    return null;
  }
}

export function initTheme() {
  const root = document.documentElement;
  const btn = document.getElementById('themeToggle');
  const glyph = btn?.querySelector('.theme-btn__glyph');

  const apply = (t) => {
    root.dataset.theme = t;
    if (glyph) glyph.textContent = t === 'night' ? '☾' : '☼';
    btn?.setAttribute('aria-label', t === 'night' ? 'Switch to day theme' : 'Switch to night theme');
    syncThemeColor();
    document.dispatchEvent(new CustomEvent('rm:theme', { detail: { theme: t } }));
  };

  apply(root.dataset.theme === 'night' ? 'night' : 'day');

  btn?.addEventListener('click', () => {
    const next = root.dataset.theme === 'night' ? 'day' : 'night';
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* private mode */
    }
    glyph?.animate([{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(360deg) scale(1)' }], {
      duration: 700,
      easing: 'cubic-bezier(.22,1,.36,1)',
    });
    recolour(() => apply(next));
  });

  // keep following the Colorado clock until the visitor picks a theme
  setInterval(() => {
    if (stored()) return;
    const t = autoTheme();
    if (t !== root.dataset.theme) recolour(() => apply(t));
  }, 5 * 60 * 1000);
}
