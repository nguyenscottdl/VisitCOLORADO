// The readouts on the ground, in the wrist wheel's white wire: smoked circles with toothed rims that fill, for your warmth, stamina and wood at the left, the air, wind and snow at the right, and a faint ring where you look

import { createBearing } from './bearing.js';
import { createSongNote } from './song.js';

const ICON = {
  warmth: '<path class="term-o__line" d="M20.6 27.4V14.4a3.4 3.4 0 0 1 6.8 0v13a5.9 5.9 0 1 1-6.8 0z"/><path class="term-o__solid" d="M24 28.6a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8z"/><rect class="term-o__solid term-o__mercury" x="22.6" y="14" width="2.8" height="16.5" rx="1.4"/><path class="term-o__line term-o__marks" d="M30.6 15.5h3.2M30.6 20h2.2M30.6 24.5h3.2"/>',
  stamina: '<path class="term-o__solid term-o__drop" d="M24 11.2c4.9 6.6 8.4 11 8.4 15.8a8.4 8.4 0 0 1-16.8 0c0-4.8 3.5-9.2 8.4-15.8z"/><path class="term-o__shine" d="M19.4 26.6c0 2.6 1.5 4.4 3.8 5"/>',
  lamp: '<path class="term-o__line" d="M19 14h10l-1.5-2.5h-7zM20 14v11h8V14M22.6 16.5v6M25.4 16.5v6M18.5 25h11v4h-11zM21.5 29v6.5h5V29"/>',
  wood: '<path class="term-o__line" d="M14 20.5 34 15M14 15.5 34 21M16 23.5h16"/>',
  snow: '<path class="term-o__line" d="M24 14v20M15.3 19l17.4 10M32.7 19 15.3 29M21.5 15.5 24 18l2.5-2.5M21.5 32.5 24 30l2.5 2.5M16 22.7l3.4-.9-.9-3.4M32 25.3l-3.4.9.9 3.4M32 22.7l-3.4-.9.9-3.4M16 25.3l3.4.9-.9 3.4"/>',
};
const spokes = (n, r0, r1) => Array.from({ length: n }, (_, i) => [Math.sin((i / n) * 2 * Math.PI), -Math.cos((i / n) * 2 * Math.PI), i]).map(([x, y, i]) => `M${(24 + r0 * x).toFixed(2)} ${(24 + r0 * y).toFixed(2)}L${(24 + r1(i) * x).toFixed(2)} ${(24 + r1(i) * y).toFixed(2)}`).join('');
// the wire it is made of: a faint net on the glass, two fine rims and the teeth outside them
const NET = `${[7.5, 12.5, 17].map((r) => `M${24 + r} 24a${r} ${r} 0 1 0 ${-2 * r} 0a${r} ${r} 0 1 0 ${2 * r} 0`).join('')}${spokes(16, 7.5, () => 19)}`;
const TEETH = spokes(48, 23.2, (i) => (i % 12 ? (i % 4 ? 24.1 : 24.7) : 26));
const ring = `<path class="term-o__net" d="${NET}"/><circle class="term-o__rim" cx="24" cy="24" r="19"/><circle class="term-o__track" cx="24" cy="24" r="21.4"/><circle class="term-o__arc" cx="24" cy="24" r="21.4" pathLength="100"/><path class="term-o__teeth" d="${TEETH}"/>`;
const circle = (id, inside, text = '') => `<div class="term-o mono" data-of="${id}"><svg viewBox="0 0 48 48">${ring}${inside}</svg>${text}</div>`;
const degrees = (t) => `${Math.round(t) < 0 ? '−' : ''}${Math.abs(Math.round(t))}°`;

// read: how a word stands on the glass now
export function createHud(doc, { read = (text) => text } = {}) {
  const el = doc.createElement('div');
  el.className = 'term-hud';
  el.setAttribute('aria-hidden', 'true');
  el.hidden = true;
  el.innerHTML = `<div class="term-hud__you">${circle('warmth', ICON.warmth)}${circle('stamina', ICON.stamina)}${circle('lamp', ICON.lamp)}${circle('wood', ICON.wood, '<b></b>')}</div>
<div class="term-hud__sky">${circle('air', '', '<b></b><small></small>')}${circle('wind', '<path class="term-o__way" d="M24 .8l4.2 6.4h-8.4z"/>', '<b></b><small>m/s</small>')}${circle('snow', ICON.snow)}</div>
<i class="term-dot"></i>`;
  const of = Object.fromEntries([...el.querySelectorAll('.term-o')].map((o) => [o.dataset.of, { o, b: o.querySelector('b'), small: o.querySelector('small') }]));
  const dot = el.querySelector('.term-dot');

  const bearing = createBearing(doc, { read });
  const note = createSongNote(doc);
  el.append(bearing.el, note.el);
  const mercury = el.querySelector('.term-o__mercury');
  const written = {};
  // writes to the page only what changed
  const put = (key, value, write) => {
    if (written[key] !== value) write((written[key] = value));
  };
  const fill = (id, v) => put(`${id} full`, Math.round(v * 100) / 100, (q) => of[id].o.style.setProperty('--full', q));
  const text = (id, part, v) => put(`${id} ${part}`, v, (q) => (of[id][part].textContent = q));
  const state = (id, v) => put(`${id} state`, v, (q) => (of[id].o.dataset.state = q));
  fill('wood', 0);
  fill('air', 0);
  fill('wind', 0);
  return {
    el,
    update({ heat, word, feels, wood, stamina, winded, weather, yaw = 0, offer = false, lamp = null, heading = -yaw, home = null, tabbed = false, song = null }) {
      el.hidden = false;

      bearing.update({ heading, home, open: tabbed });
      note.update(tabbed ? song : null);

      fill('warmth', heat);
      put('mercury', Math.round((1.5 + 15 * heat) * 10) / 10, (h) => (mercury.setAttribute('height', h), mercury.setAttribute('y', 30.5 - h)));
      state('warmth', word);
      fill('stamina', stamina);
      state('stamina', winded ? 'winded' : stamina < 0.3 ? 'low' : 'fine');
      // the charge left in the lamp you hold
      put('lamp shown', lamp !== null, (on) => (of.lamp.o.hidden = !on));
      if (lamp !== null) (fill('lamp', lamp), state('lamp', lamp <= 0 ? 'winded' : lamp < 0.15 ? 'low' : 'fine'));
      put('wood shown', wood > 0, (on) => (of.wood.o.hidden = !on));
      text('wood', 'b', String(wood));
      text('air', 'b', degrees(weather.temp));
      text('air', 'small', degrees(feels));
      text('wind', 'b', String(Math.round(weather.wind)));
      // which way it blows as you see it, up the screen being ahead of you
      put('way', (((Math.round(((weather.dir + yaw) * 180) / Math.PI) + 180) % 360) + 360) % 360, (q) => of.wind.o.style.setProperty('--way', q));
      fill('snow', weather.snow);
      put('near', offer, (on) => dot.classList.toggle('is-near', on));
    },
    // unfolds the song's name or folds it; what it says
    tellSong: () => note.tell(),
    hide() {
      el.hidden = true;
    },
  };
}
