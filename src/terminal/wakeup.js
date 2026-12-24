// The boot-up you come to behind: a self-test typed over the dark, with where and when you are, before the picture switches on

const WIDE = 28;
const LOAD = 12;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const check = (what, status) => `${what} ${'.'.repeat(Math.max(2, WIDE - what.length))} ${status}`;
const degrees = (t) => `${t < 0 ? '−' : ''}${Math.abs(Math.round(t))} °C`;

// each line: when it comes, 0..1 through the test, its tone and its words at k
const LINES = [
  [0.01, 'bright', () => 'COPPER 9 FIELD UNIT · COLD START'],
  [0.05, 'dim', () => 'BIOS 3.050 · NO KEYBOARD FOUND'],
  [0.09, 'dim', () => ''],
  [0.1, '', (k) => check('MEMORY TEST', `${Math.round((65536 * clamp01((k - 0.1) / 0.16)) / 512) * 512}K${k > 0.26 ? ' OK' : ''}`)],
  [0.28, '', () => check('LEFT HAND', 'OK')],
  [0.32, '', () => check('RIGHT HAND', 'OK')],
  [0.36, '', () => check('LEGS', '2 OF 2')],
  [0.42, 'cold', (k, f) => check('OUTSIDE', degrees(f.temp))],
  [0.46, (f) => (f.heat < 0.5 ? 'warn' : ''), (k, f) => check('CORE HEAT', `${Math.round(100 * f.heat)}%`)],
  [0.5, '', () => check('SNOW IN JOINTS', 'CLEARED')],
  [0.56, 'dim', () => ''],
  [0.58, '', (k, f) => check('SERVER', f.server.toUpperCase().slice(0, 14))],
  [0.62, '', (k, f) => check('LAST SEEN', `DAY ${f.day}`)],
  [0.66, '', (k, f) => check('POSITION', (f.place || 'open snow').toUpperCase().slice(0, 16))],
  [0.74, 'bright', (k) => {
    const n = clamp01((k - 0.74) / 0.22);
    return check('PICTURE', `${'█'.repeat(Math.round(LOAD * n)).padEnd(LOAD, '░')} ${Math.round(100 * n)}%`).replace(/\.{6} /, ' ');
  }],
];

// the lines there are k of the way through; facts: { day, place, server, temp in °C, heat 0..1 }
export function wakeRows(k, { day = 1, place = '', server = '', temp = 0, heat = 1 } = {}) {
  const f = { day, place, server, temp, heat };
  return LINES.filter(([at]) => k >= at).map(([, tone, text]) => ({ tone: typeof tone === 'function' ? tone(f) : tone, text: text(k, f) }));
}

// the lines on the page: show(k, facts) draws them, and nothing at 0
export function createWakeScreen(doc) {
  const el = doc.createElement('div');
  el.className = 'term-wake mono';
  el.setAttribute('aria-hidden', 'true');
  el.hidden = true;
  return {
    el,
    show(k, facts) {
      if (k <= 0) {
        if (!el.hidden) el.replaceChildren();
        el.hidden = true;
        return;
      }
      const rows = wakeRows(k, facts);
      while (el.children.length > rows.length) el.lastChild.remove();
      rows.forEach((r, i) => {
        const p = el.children[i] ?? el.appendChild(doc.createElement('p'));
        const cls = `term-wake__line${r.tone ? ` term-wake__line--${r.tone}` : ''}`;
        if (p.className !== cls) p.className = cls;
        if (p.textContent !== r.text) p.textContent = r.text;
      });
      el.hidden = false;
    },
  };
}
