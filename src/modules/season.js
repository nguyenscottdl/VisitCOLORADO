/* Seasonal colour themes: autumn (orange), winter (dark slate and white),
   spring (light green and pink), summer (full green and river blue).

   Defaults to the season in Colorado right now (meteorological seasons on
   the America/Denver calendar: Dec–Feb is winter, and so on); a choice made
   with the season button is remembered. Sets <html data-season> and
   broadcasts `rm:season` on document so the ASCII scenes, the 3D view and the
   ambient sound can follow. */

export const SEASONS = ['autumn', 'winter', 'spring', 'summer'];
const KEY = 'rm-season';
const GLYPH = { autumn: '❦', winter: '❄︎', spring: '✿', summer: '☘︎' };
const NAME = { autumn: 'Autumn', winter: 'Winter', spring: 'Spring', summer: 'Summer' };

export function denverMonth(date = new Date()) {
  try {
    return +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', month: 'numeric' }).format(date);
  } catch {
    return date.getMonth() + 1;
  }
}

export function autoSeason(date = new Date()) {
  const m = denverMonth(date);
  if (m === 12 || m <= 2) return 'winter';
  if (m <= 5) return 'spring';
  if (m <= 8) return 'summer';
  return 'autumn';
}

export const currentSeason = () => {
  const s = document.documentElement.dataset.season;
  return SEASONS.includes(s) ? s : autoSeason();
};

function stored() {
  try {
    const s = localStorage.getItem(KEY);
    return SEASONS.includes(s) ? s : null;
  } catch {
    return null;
  }
}

/** Repaint-friendly palette swap: colours crossfade instead of snapping. */
export function recolour(apply) {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply();
    return;
  }
  root.classList.add('is-recolouring');
  apply();
  clearTimeout(recolour.t);
  recolour.t = setTimeout(() => root.classList.remove('is-recolouring'), 800);
}

/** Keep the browser UI colour in step with the page paper. */
export function syncThemeColor() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const paper = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  if (paper) meta.content = paper;
}

export function initSeason() {
  const root = document.documentElement;
  const btn = document.getElementById('seasonToggle');
  const glyph = btn?.querySelector('.season-btn__glyph');
  const name = btn?.querySelector('.season-btn__name');
  let announceTimer = 0;

  const apply = (s, announce = false) => {
    const next = SEASONS[(SEASONS.indexOf(s) + 1) % SEASONS.length];
    root.dataset.season = s;
    if (glyph) glyph.textContent = GLYPH[s];
    if (name) name.textContent = `${NAME[s]} colours`;
    btn?.setAttribute('aria-label', `${NAME[s]} colours. Switch to ${NAME[next].toLowerCase()}`);
    syncThemeColor();
    if (announce && btn) {
      btn.classList.add('is-announcing');
      clearTimeout(announceTimer);
      announceTimer = setTimeout(() => btn.classList.remove('is-announcing'), 1600);
    }
    document.dispatchEvent(new CustomEvent('rm:season', { detail: { season: s } }));
  };

  apply(currentSeason());

  btn?.addEventListener('click', () => {
    const next = SEASONS[(SEASONS.indexOf(currentSeason()) + 1) % SEASONS.length];
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* private mode */
    }
    glyph?.animate([{ transform: 'rotate(0deg) scale(0.6)' }, { transform: 'rotate(360deg) scale(1)' }], {
      duration: 700,
      easing: 'cubic-bezier(.22,1,.36,1)',
    });
    recolour(() => apply(next, true));
  });

  // follow the calendar until the visitor picks a season
  setInterval(() => {
    if (stored()) return;
    const s = autoSeason();
    if (s !== root.dataset.season) recolour(() => apply(s));
  }, 60 * 60 * 1000);
}
