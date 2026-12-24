// A line of text on an old dot screen: letters of five by seven dots that run through odd characters before they settle

// each letter's seven rows, one base-32 digit of five dots a row
const LETTERS = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf', H: 'hhhvhhh', I: 'e44444e', J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh', Y: 'hhha444', Z: 'v1248gv',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c',
  '.': '00000cc', ',': '0000c48', "'": 'c480000', '-': '000v000', ':': '0cc0cc0', '/': '01248g0', '\\': '0g84210', '#': 'aavavaa', '%': 'op248j3', '*': '04lel40', '+': '044v440', '=': '00v0v00', '<': '248g842', '>': '8421248', '@': 'eh1dlle', $: '4fke5u4', '?': 'eh12404', '!': '4444404', '&': 'cik8lid', '°': 'ciic000', '·': '00cc000', ' ': '0000000',
};
const ODD = '#%*+=<>@$?!&/\\:';
const TICK = 45;
const EACH = 34;
const RUN = 260;

const plain = (text) => String(text).toUpperCase().replaceAll('−', '-').replaceAll('’', "'");
export const canDraw = (text) => [...plain(text)].every((c) => c in LETTERS);
// the dots of a character: [column, row] each
export const dotsOf = (c) => [...(LETTERS[c] ?? LETTERS['?'])].flatMap((d, y) => [16, 8, 4, 2, 1].flatMap((b, x) => (parseInt(d, 32) & b ? [[x, y]] : [])));
export const settledBy = (text) => RUN + EACH * plain(text).length;

// the line ms after it began: letters settle one after another, odd characters run ahead of them; going: it runs back out
export function scrambled(text, ms, going = false) {
  const tick = Math.floor(ms / TICK);
  return [...plain(text)]
    .map((c, i) => {
      if (c === ' ') return ' ';
      const from = EACH * i;
      const t = ms - from;
      if (going ? t < 0 : t >= RUN) return c;
      if (going ? t >= RUN : t < 0) return ' ';
      return ODD[((Math.imul(tick + 7, 73856093) ^ Math.imul(i + 3, 19349663)) >>> 5) % ODD.length];
    })
    .join('');
}

// the text in lines of at most wide letters
export function inLines(text, wide) {
  const out = [''];
  for (const w of plain(text).split(' ')) {
    if (out.at(-1) && out.at(-1).length + 1 + w.length > wide) out.push(w);
    else out[out.length - 1] += (out.at(-1) ? ' ' : '') + w;
  }
  return out;
}

// how long a line stays, in ms, before it runs back out
export const STAYS = 4200;

// the line across the view: say(text, now) starts it, at(now) draws it; small is a second, quieter line under it
export function createDotLine(doc, { still = false } = {}) {
  const el = doc.createElement('p');
  el.className = 'term-arrive';
  el.setAttribute('aria-hidden', 'true');
  const words = el.appendChild(doc.createElement('span'));
  words.className = 'term-arrive__words';
  const canvas = el.appendChild(doc.createElement('canvas'));
  const g = canvas.getContext('2d');
  let from = -Infinity;
  let text = '';
  let small = '';
  let shown = '';
  function paint(big, less) {
    const dpr = Math.min(doc.defaultView?.devicePixelRatio || 1, 2);
    const view = el.parentElement?.clientWidth || 800;
    const cell = Math.max(2, Math.min(4, view / 340));
    const rows = [...big.map((s) => [s, cell]), ...less.map((s) => [s, cell * 0.6])];
    const width = Math.max(...rows.map(([s, c]) => s.length * 6 * c), 1);
    const height = rows.reduce((h, [, c]) => h + 10 * c, 0);
    canvas.width = Math.ceil((width + 16) * dpr);
    canvas.height = Math.ceil((height + 16) * dpr);
    canvas.style.width = `${width + 16}px`;
    canvas.style.height = `${height + 16}px`;
    g.setTransform(dpr, 0, 0, dpr, 8, 8);
    let y = 0;
    for (const [s, c] of rows) {
      const x0 = (width - s.length * 6 * c) / 2;
      const spots = [...s].flatMap((ch, i) => dotsOf(ch).map(([x, r]) => [x0 + (6 * i + x) * c, y + r * c]));
      // a dark dot under each bright one, so it reads over snow
      g.fillStyle = 'rgba(6, 12, 14, 0.62)';
      for (const [x, r] of spots) g.fillRect(x - 0.28 * c, r - 0.28 * c, 1.5 * c, 1.5 * c);
      g.fillStyle = '#eafff6';
      for (const [x, r] of spots) g.fillRect(x + 0.06 * c, r + 0.06 * c, 0.84 * c, 0.76 * c);
      y += 10 * c;
    }
  }
  return {
    el,
    get text() {
      return text;
    },
    // whether a line is on screen at now
    busy: (now) => now >= from && now - from < STAYS + settledBy(text),
    say(line, now, under = '') {
      if (line === text && now - from < STAYS - 1200) return;
      text = line;
      small = under;
      from = now;
      shown = '';
      words.textContent = under ? `${line}. ${under}` : line;
    },
    clear() {
      from = -Infinity;
      el.classList.remove('is-on');
    },
    at(now) {
      const t = now - from;
      const out = settledBy(text);
      const stays = STAYS + (small ? 1800 : 0);
      const on = t >= 0 && t < stays + (still ? 0 : out);
      el.classList.toggle('is-on', on);
      if (!on) return;
      const wide = Math.max(16, Math.floor((el.parentElement?.clientWidth || 800) / 6 / 4.4));
      const as = (s, late) => (still ? plain(s) : t < stays ? scrambled(s, t - late) : scrambled(s, t - stays, true));
      const cut = (s, late, w) => {
        const run = as(s, late);
        let i = 0;
        return inLines(s, w).map((l) => ((i += l.length + 1), run.slice(i - l.length - 1, i - 1)));
      };
      const big = text ? cut(text, 0, wide) : [];
      const less = small ? cut(small, 350, Math.floor(wide * 1.6)) : [];
      const key = [...big, '|', ...less].join('\n');
      if (key !== shown) paint(big, less);
      shown = key;
    },
  };
}
