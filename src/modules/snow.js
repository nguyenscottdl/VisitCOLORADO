/* Snowfall toggle (nav, beside the day/night button).

   Effective snowfall = the visitor's choice if they made one, else the live
   weather (it snows in the hero when it is snowing in Estes Park). The result
   is written to <html data-snow="on|off" data-snow-rate="N"> and announced as
   `rm:snowfall`; the ASCII fields and the 3D route view follow it. */

const KEY = 'rm-snow';
const MANUAL_RATE = 16; // flakes per 100 columns per second: a proper storm

export function initSnow({ sound } = {}) {
  const root = document.documentElement;
  const btn = document.getElementById('snowToggle');
  let weatherRate = 0;
  let choice = null; // null = follow the weather, true / false = visitor's call
  try {
    const s = localStorage.getItem(KEY);
    if (s === 'on' || s === 'off') choice = s === 'on';
  } catch {
    /* storage blocked */
  }

  const apply = () => {
    const on = choice ?? weatherRate > 0;
    const rate = choice === true ? Math.max(weatherRate, MANUAL_RATE) : on ? weatherRate : 0;
    root.dataset.snow = choice === true ? 'on' : 'off'; // 'on' = asked for: flakes settle on the peaks
    root.dataset.snowRate = String(rate);
    if (btn) {
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? 'Snowfall on. Stop the snow' : 'Snowfall off. Let it snow');
      btn.classList.toggle('is-on', on);
    }
    document.dispatchEvent(new CustomEvent('rm:snowfall', { detail: { on, rate } }));
  };

  btn?.addEventListener('click', () => {
    choice = btn.getAttribute('aria-pressed') !== 'true';
    try {
      localStorage.setItem(KEY, choice ? 'on' : 'off');
    } catch {
      /* private mode */
    }
    if (choice) sound?.chime();
    apply();
  });

  apply();

  return {
    /** Live-weather snowfall rate (0 when it isn't snowing). */
    setWeatherRate(rate) {
      weatherRate = rate || 0;
      apply();
    },
  };
}
