// The pod's map terminal: the frame and names over the gold hologram of the valley, and how it is turned
import { SITES } from '../world/sites.js';

const NAME = (s) => s.name.replace(/^the /, '').toUpperCase();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function createGoldMap(doc) {
  const el = doc.createElement('div');
  el.className = 'term-gold';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Map terminal');
  el.hidden = true;
  el.innerHTML = `<p class="term-gold__head mono">COPPER 9 // VALLEY SURVEY</p>${[...SITES.map((s) => [s.id, NAME(s)]), ['you', 'YOU'], ['pod', 'POD']].map(([id, name]) => `<span class="term-gold__name mono" data-id="${id}">${name}</span>`).join('')}<p class="term-gold__hint mono">move the mouse to turn it · scroll to come closer · E shuts</p>`;
  const tags = Object.fromEntries([...el.querySelectorAll('.term-gold__name')].map((n) => [n.dataset.id, n]));
  const view = { turn: 0.5, tilt: 0.62, far: 1 };
  return {
    el,
    view,
    get open() {
      return !el.hidden;
    },
    show(on) {
      el.hidden = !on;
    },
    // turned by a drag in px, or on its own by dt seconds
    turn(dx, dy = 0) {
      view.turn -= dx * 0.004;
      view.tilt = clamp(view.tilt + dy * 0.003, 0.22, 1.35);
    },
    drift(dt) {
      view.turn += dt * 0.05;
    },
    zoom(px) {
      view.far = clamp(view.far * Math.exp(px * 0.0008), 0.38, 1.15);
    },
    // puts the names where the hologram's points are, as parts of a w by h view
    names(list, w, h) {
      for (const { id, at } of list) {
        const tag = tags[id];
        tag.hidden = !at || at[0] < 0.02 || at[0] > 0.98 || at[1] < 0.05 || at[1] > 0.95;
        if (!tag.hidden) tag.style.transform = `translate(${(at[0] * w).toFixed(1)}px, ${(at[1] * h).toFixed(1)}px) translate(-50%, -100%)`;
      }
    },
  };
}
