// The wheel: eight parts round the middle of the view; the mouse glides over them and a click takes or opens the one it is on

const ICON = {
  lamp: '<path d="M-6.5 12h13l-1.6-5.5h-9.8zM-4 6.5c-3-3.6-3-7 0-10.5h8c3 3.5 3 6.9 0 10.5zM-3-4v-3h6v3M-6.5 8c-3.4-9 .5-20 6.5-20s9.9 11 6.5 20"/><path class="is-solid" d="M0-1.8c1.5 1.9 2 2.9 2 4a2 2 0 0 1-4 0c0-1.1.5-2.1 2-4z"/>',
  candle: '<path d="M-5-1.5h10v12.5h-10zM0-1.5v-2.2M-2.6-1.5v4M2.8-1.5v2.4"/><path class="is-solid" d="M0-13c2.6 3.4 3.3 4.9 3.3 6.4a3.3 3.3 0 0 1-6.6 0c0-1.5.7-3 3.3-6.4z"/>',
  fire: '<path d="M-9 11 9 5.5M-9 5.5 9 11"/><path class="is-solid" d="M.6-13c.5 4.3 5.6 6.3 5.6 11.3A6.1 6.1 0 0 1 0 4.5a6.1 6.1 0 0 1-6.2-6.2c0-3 1.9-4.3 2.6-6.7 1.3.9 1.8 1.9 2 3.2 1.5-1.9 2.3-4.3 2.2-7.8z"/>',
  map: '<path d="M-12-7.5-4-10.5 4-7.5 12-10.5V7.5L4 10.5-4 7.5-12 10.5zM-4-10.5v18M4-7.5v18M-9.5 2.5-6.5-1.5M6.5 3.5l3-4"/><path class="is-solid" d="M0-4.2a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 1 1 0-4.2z"/>',
  sticks: '<path d="M-11 6 10-5M-10-5 11 5M-11 9.5h21M-2 1.2l1.5-5.7M5 2l4-1.3"/>',
};
// each wheel by its parts, 0 at twelve o'clock, 4 at six and 6 at nine
export const PARTS = 8;
const WHEELS = {
  root: { 0: { go: 'lights', icon: 'lamp', name: 'lights' }, 4: { go: 'survival', icon: 'fire', name: 'survival' }, 6: { id: 'map', icon: 'map', name: 'map' } },
  lights: { 0: { id: 'lamp', icon: 'lamp', name: 'lamp' }, 4: { id: 'candle', icon: 'candle', name: 'candle' } },
  survival: { 0: { id: 'fire', icon: 'fire', name: 'fire' }, 4: { icon: 'sticks', name: 'sticks' } },
};
export const icons = ICON;
// pixels the mouse glides to light a part, and as far as it counts
const GLIDE = { lit: 30, most: 105 };
export const [INNER, OUTER, MID] = [64, 150, 107];

const round = (v) => v.toFixed(1);
const spot = (r, a) => `${round(r * Math.sin(a))} ${round(-r * Math.cos(a))}`;
// the outline of part i
export function part(i) {
  const [a, b] = [i - 0.5, i + 0.5].map((k) => (k * 2 * Math.PI) / PARTS);
  const [o, n] = [2.2 / OUTER, 2.2 / INNER];
  return `M${spot(OUTER, a + o)}A${OUTER} ${OUTER} 0 0 1 ${spot(OUTER, b - o)}L${spot(INNER, b - n)}A${INNER} ${INNER} 0 0 0 ${spot(INNER, a + n)}z`;
}

// pick(id): what a part does when chosen; say: a line for screen readers
export function createWheel(doc, { pick = () => {}, say = () => {}, read = (text) => text } = {}) {
  const el = doc.createElement('div');
  el.className = 'term-wheel mono';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Wheel');
  el.hidden = true;
  let at = 'root';
  let lit = null;
  let x = 0;
  let y = 0;
  let state = { wood: 0, need: 3, item: null, on: false, oil: 1 };
  let drawn = '';
  // the small line under a part's name
  function note(q) {
    const { wood, need, item, oil } = state;
    if (q.name === 'sticks') return wood < need ? `${wood} of ${need}` : `${wood} carried`;
    if (q.id === 'fire') return wood < need ? `needs ${need} sticks` : 'light it here';
    if (q.id === 'lamp') return item === 'lamp' ? 'put away' : oil <= 0 ? 'dry' : `oil ${Math.round(100 * oil)}%`;
    if (q.id === 'candle') return item === 'candle' ? 'put away' : '';
    return '';
  }
  // where the mouse is, on the ring's inner edge
  const mark = () => {
    const r = Math.hypot(x, y);
    const k = r > 1 ? (22 + (INNER - 30) * (r / GLIDE.most)) / r : 0;
    return `<g class="term-wheel__mark" transform="translate(${round(x * k)} ${round(y * k)}) rotate(${round((Math.atan2(x, -y) * 180) / Math.PI)})"><path d="${r > 1 ? 'M0-6 5 3h-10z' : 'M0-2.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5z'}"/></g>`;
  };
  const where = (i) => [Math.round(MID * Math.sin((i * 2 * Math.PI) / PARTS)), Math.round(-MID * Math.cos((i * 2 * Math.PI) / PARTS))];
  const short = (q) => q.id === 'fire' && state.wood < state.need;
  function draw(from = '') {
    const all = WHEELS[at];
    const parts = Array.from({ length: PARTS }, (_, i) => {
      const q = all[i];
      if (!q) return `<g class="term-wheel__part is-empty" data-at="${i}"><path class="term-wheel__face" d="${part(i)}"/></g>`;
      const [px, py] = where(i);
      return `<g class="term-wheel__part${lit === i ? ' is-on' : ''}${short(q) ? ' is-short' : ''}" data-at="${i}"><path class="term-wheel__face" d="${part(i)}"/><g class="term-wheel__icon" transform="translate(${px} ${py - 13}) scale(1.35)">${ICON[q.icon]}</g><text y="${py + 19}">${q.name}</text><text class="term-wheel__note" y="${py + 32}">${note(q)}</text></g>`;
    });
    const told = lit === null ? (at === 'root' ? '' : at) : all[lit].name;
    const html = `${parts.join('')}<text class="term-wheel__middle" y="4">${told}</text>${mark()}`;
    if (html === drawn && !from) return;
    drawn = html;
    // a new wheel slides in; the same one only changes
    if (from) el.innerHTML = `<svg viewBox="-160 -160 320 320" data-from="${from}">${html}</svg>`;
    else el.firstChild.innerHTML = html;
  }
  function enter(to, from) {
    at = to;
    lit = null;
    x = y = 0;
    draw(from);
    say(`${to === 'root' ? 'Wheel' : to}. Up: ${WHEELS[to][0].name}. Down: ${WHEELS[to][4].name}.${WHEELS[to][6] ? ` Left: ${WHEELS[to][6].name}.` : ''}`);
  }
  // lights the part the mouse is over
  function aim() {
    const r = Math.hypot(x, y);
    const i = r < GLIDE.lit ? null : (Math.round((Math.atan2(x, -y) * PARTS) / (2 * Math.PI)) + PARTS) % PARTS;
    const q = i === null ? null : WHEELS[at][i];
    const now = q ? i : null;
    const same = now === lit;
    lit = now;
    draw();
    if (q && !same) say(`${q.name}. ${note(q)}`);
  }
  return {
    el,
    get open() {
      return !el.hidden;
    },
    get at() {
      return at;
    },
    // what there is to draw of it
    get view() {
      const all = WHEELS[at];
      const parts = Object.entries(all).map(([i, q]) => ({ i: +i, at: where(+i), icon: q.icon, name: read(q.name), note: note(q) && read(note(q)), lit: +i === lit, short: short(q) }));
      return { at, parts, middle: lit === null ? (at === 'root' ? '' : read(at)) : read(all[lit].name), mark: [x, y] };
    },
    show(on) {
      if (on === !el.hidden) return;
      el.hidden = !on;
      if (on) enter('root', 'open');
    },
    // what it tells: sticks carried and needed, and what is in your hand
    update(now) {
      state = { ...state, ...now };
      if (!el.hidden) draw();
    },
    // moves by pixels, or to pixels from the middle
    glide(dx, dy) {
      const r = Math.hypot(x + dx, y + dy);
      const k = r > GLIDE.most ? GLIDE.most / r : 1;
      [x, y] = [(x + dx) * k, (y + dy) * k];
      aim();
    },
    point(px, py) {
      [x, y] = [px, py];
      aim();
    },
    // takes the lit part; false when there is nothing to take
    choose() {
      const q = lit === null ? null : WHEELS[at][lit];
      if (q?.go) return enter(q.go, lit ? 'down' : 'up'), true;
      if (!q?.id) return false;
      this.show(false);
      pick(q.id);
      return true;
    },
    back() {
      if (at === 'root') this.show(false);
      else enter('root', 'open');
    },
    // the arrows, Enter and Backspace work it too; false for any other key
    key(code) {
      if (code === 'ArrowUp' || code === 'ArrowDown') this.point(0, code === 'ArrowUp' ? -90 : 90);
      else if (code === 'Enter' || code === 'Space') this.choose();
      else if (code === 'ArrowLeft' && WHEELS[at][6]) this.point(-90, 0);
      else if (code === 'Backspace' || code === 'ArrowLeft') this.back();
      else return code === 'ArrowRight';
      return true;
    },
  };
}
