// DESCEND: a pin standing on the planet where the descent lands, with its button above it

import { PLANET } from '../world/descent.js';

const EDGE = 8;

export function createDescend({ onGo = () => {} } = {}) {
  const el = document.createElement('div');
  el.className = 'term-pin';
  el.hidden = true;
  el.innerHTML = `<span class="term-pin__ring" aria-hidden="true"></span><span class="term-pin__body"><button type="button" class="term-descend mono"></button><svg class="term-pin__mark" aria-hidden="true" viewBox="0 0 24 34" width="24" height="34"><path d="M12 33C12 33 2 19.5 2 12a10 10 0 0 1 20 0c0 7.5-10 21-10 21z"/><circle cx="12" cy="12" r="4"/></svg></span>`;
  const button = el.querySelector('.term-descend');
  button.hidden = true;
  let where = null;
  let said = '';
  let half = 0;

  // goes only while there is a server to land on
  const onClick = () => {
    if (where) onGo();
  };
  button.addEventListener('click', onClick);

  return {
    el,
    button,
    // shows it with its tip at at = [x, y] CSS px in a frame = [w, h] view, names the server (null when offline), and stops moving when still
    set({ show, where: place = null, still = false, at = null, frame = null }) {
      const hide = !show || !at;
      el.hidden = hide;
      button.hidden = hide;
      el.classList.toggle('term-pin--still', Boolean(still));
      if (place !== where || !said) {
        where = place;
        el.classList.toggle('term-pin--off', !where);
        if (where) {
          button.textContent = 'DESCEND';
          button.setAttribute('aria-label', `Descend to ${PLANET} (${where} server)`);
          button.removeAttribute('aria-disabled');
        } else {
          button.textContent = 'OFFLINE · NOWHERE TO LAND';
          button.removeAttribute('aria-label');
          button.setAttribute('aria-disabled', 'true');
        }
        said = button.textContent;
        half = 0;
      }
      if (hide) return;
      el.style.transform = `translate(${at[0]}px, ${at[1]}px)`;
      if (!half) half = button.offsetWidth / 2;
      const w = frame?.[0] ?? el.parentElement?.clientWidth ?? 0;
      const left = at[0] - half;
      const shift = w ? Math.min(Math.max(left, EDGE), Math.max(EDGE, w - EDGE - 2 * half)) - left : 0;
      button.style.setProperty('--shift', `${shift.toFixed(1)}px`);
    },
    dispose() {
      button.removeEventListener('click', onClick);
      el.remove();
    },
  };
}
