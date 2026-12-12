// Year compass: four stops on a line, a blob that travels between them

import { STOPS } from './eras.js';

const make = (tag, cls, attrs = {}) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

export function createCompass({ stops = STOPS, onGo = () => {} } = {}) {
  const el = make('div', 'term-compass', { role: 'group', 'aria-label': 'Year' });
  const left = make('span', 'term-compass__inf', { 'aria-hidden': 'true' });
  left.textContent = '‹‹∞';
  const track = make('div', 'term-compass__track');
  track.append(make('div', 'term-compass__line'), make('div', 'term-compass__blob', { 'aria-hidden': 'true' }));
  const buttons = stops.map((stop, i) => {
    const b = make('button', 'term-compass__stop', { type: 'button', 'data-i': String(i), 'aria-label': `Year ${stop.label}`, 'aria-pressed': 'false' });
    const year = make('span', 'term-compass__year');
    year.textContent = stop.label;
    b.append(year, make('span', 'term-compass__dot', { 'aria-hidden': 'true' }));
    track.append(b);
    return b;
  });
  const right = make('span', 'term-compass__inf', { 'aria-hidden': 'true' });
  right.textContent = '∞››';
  const live = make('p', 'sr-only', { 'aria-live': 'polite' });
  el.append(left, track, right, live);
  el.style.setProperty('--n', String(stops.length));

  // a stop's button sends its index
  const onClick = (e) => {
    const b = e.target.closest?.('.term-compass__stop');
    if (b && el.contains(b)) onGo(Number(b.dataset.i));
  };
  el.addEventListener('click', onClick);

  let said = null;
  return {
    el,
    // shows position s, presses the target, and announces each arrival once
    set({ s, target, moving }) {
      el.style.setProperty('--s', String(s));
      el.classList.toggle('term-compass--moving', Boolean(moving));
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === target)));
      if (moving) said = null;
      else if (s === target && said !== target && stops[target]) {
        said = target;
        live.textContent = `Year ${stops[target].label}`;
      }
    },
    dispose() {
      el.removeEventListener('click', onClick);
      el.remove();
    },
  };
}
