// The gold map, from the pod's terminal or your wrist: the frame and names over the hologram of the valley, how it is turned, and where you have been
import { SITES, SPIRE } from '../world/sites.js';
import { unlens } from '../world/lens.js';

// the place whose ground (x, z) is on, or null; the monolith's clearing belongs to the Stacks
export const placeAt = (x, z) => SITES.find((s) => Math.hypot(x - s.x, z - s.z) < s.r + 4 || (s.id === 'stacks' && Math.hypot(x - SPIRE.x, z - SPIRE.z) < SPIRE.r)) ?? null;

// what the caves' map names: the lifts by where they go
const CAVES = { cathedral: 'BLACK CATHEDRAL', clock: 'CLOCK TOWER', tarn: 'LIFT · LAKE HOUSE', lab: 'LIFT · LAB', gate: 'LIFT · THE STABLE', stacks: 'LIFT · THE STACKS' };
// and the manor's: its halls, its gardens and its ways out
const MANOR = { hall: 'GREAT HALL', throne: 'THRONE ROOM', ballroom: 'BALLROOM', ballroom2: 'BALLROOM', theatre: 'THEATRE', banquet: 'BANQUET HALL', ceremony: 'CEREMONY ROOM', gallery: 'LONG GALLERY', trophy: 'TROPHY ROOM', cellar: 'CELLAR · COMPUTERS', maze: 'HEDGE MAZE', tombs: 'GRAVEYARD', roses: 'ROSE GARDEN', kitchen: 'KITCHEN GARDEN', palms: 'PALM HOUSE', lodge: 'LODGE · LIFT TO THE GATE', stable: 'STABLE · LIFT TO THE MINE' };
const NAME = (s) => s.name.replace(/^the /, '').toUpperCase();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// read: how a word stands on the glass now
export function createGoldMap(doc, { read = (text) => text } = {}) {
  const el = doc.createElement('div');
  el.className = 'term-gold';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Map terminal');
  el.hidden = true;
  el.innerHTML = `<p class="term-gold__head mono">COPPER 9 // VALLEY SURVEY</p>${[...SITES.map((s) => [s.id, NAME(s)]), ['you', 'YOU'], ['pod', 'POD']].map(([id, name]) => `<span class="term-gold__name mono" data-id="${id}">${name}</span>`).join('')}<p class="term-gold__hint mono">move the mouse to turn it · scroll to come closer · E shuts</p>`;
  const head = el.querySelector('.term-gold__head');
  const above = Object.fromEntries([...el.querySelectorAll('.term-gold__name')].map((n) => [n.dataset.id, n]));
  const under = { you: above.you };
  const manor = { you: above.you };
  for (const [of, list, set] of [['cave', CAVES, under], ['manor', MANOR, manor]]) for (const [id, name] of Object.entries(list)) {
    const n = Object.assign(doc.createElement('span'), { className: 'term-gold__name mono', textContent: name, hidden: true });
    n.dataset[of] = id;
    el.append((set[id] = n));
  }
  // each name's own English
  const words = new Map([...el.querySelectorAll('.term-gold__name')].map((n) => [n, n.textContent]));
  let title = head.textContent;
  const write = (n, english) => {
    const now = read(english);
    if (n.textContent !== now) ((n.textContent = now), sizes.delete(n));
  };
  const SETS = { valley: above, cave: under, manor };
  let tags = above;
  const view = { turn: 0.5, tilt: 0.62, far: 1 };
  // each name's size in px, and how many rows from its pin it was last set
  const sizes = new Map();
  const rows = new Map();
  let inside = null;
  return {
    el,
    view,
    get open() {
      return !el.hidden;
    },
    show(on) {
      el.hidden = !on;
    },
    // what it maps: 'valley', 'cave' or 'manor'
    of(what) {
      if (tags === SETS[what]) return;
      for (const n of Object.values(tags)) n.hidden = true;
      tags = SETS[what];
      title = `COPPER 9 // ${what.toUpperCase()} SURVEY`;
      write(head, title);
    },
    // ticks a part of the caves you have been to
    seen: (id) => (sizes.delete(under[id]), under[id]?.classList.add('is-seen')),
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
    // marks the place at (x, z) as seen; returns it on arrival, once each time you come
    visit(x, z) {
      const s = placeAt(x, z);
      if (s?.id === inside) return null;
      inside = s?.id;
      if (!s) return null;
      above[s.id].classList.add('is-seen');
      sizes.clear();
      return s;
    },
    // puts the names where the hologram's points are, as parts of a w by h view that the lens bends by bend
    names(list, w, h, bend = 0) {
      for (const [id, n] of Object.entries(tags)) if (!list.some((q) => q.id === id)) n.hidden = true;
      const taken = [];
      write(head, title);
      for (const { id, at: drawn } of list) {
        const at = drawn && unlens(...drawn, w / h, bend);
        const tag = tags[id];
        tag.hidden = !at || at[0] < 0.02 || at[0] > 0.98 || at[1] < 0.05 || at[1] > 0.95;
        if (tag.hidden) continue;
        write(tag, words.get(tag));
        const [x, y] = [at[0] * w, at[1] * h];
        if (!sizes.get(tag)?.[0]) sizes.set(tag, [tag.offsetWidth, tag.offsetHeight]);
        const [tw, th] = sizes.get(tag);
        // the nearest row over or under its pin that no other name lies on, its last one first
        const free = (r) => taken.every(([a, b, aw, ah]) => Math.abs(a - x) >= (aw + tw) / 2 + 4 || Math.abs(b - (y + r * (th + 1))) >= (ah + th) / 2);
        const row = free(0) ? 0 : ([rows.get(tag) ?? 0, -1, 1, -2, 2, -3, 3, -4].find(free) ?? 0);
        rows.set(tag, row);
        taken.push([x, y + row * (th + 1), tw, th]);
        tag.style.transform = `translate(${x.toFixed(1)}px, ${(y + row * (th + 1)).toFixed(1)}px) translate(-50%, -100%)`;
      }
    },
  };
}
