// A line of text on an old dot screen: letters half as wide as a Japanese one that run through odd characters before they settle; a place's name comes in Japanese first

import { DOTS, HALF } from './dotkanji.js';
import { RUNES } from './placenames.js';

const ODD = '#%*+=<>@$?!&/\\:';
const TICK = 45;
const EACH = 34;
const RUN = 260;

const plain = (text) => String(text).toUpperCase().replaceAll('−', '-').replaceAll('’', "'");
export const canDraw = (text) => [...plain(text)].every((c) => c === ' ' || c in HALF || c in DOTS);
// a letter's dots: [column, row] each, on eight by sixteen
export const dotsOf = (c) => [...(HALF[c] ?? HALF['?'])].flatMap((d, i) => [8, 4, 2, 1].flatMap((b, x) => (parseInt(d, 16) & b ? [[(i % 2) * 4 + x, i >> 1]] : [])));
export const settledBy = (text) => RUN + EACH * plain(text).length;

// a Japanese character's dots, [column, row] each, on sixteen by sixteen
export const strokesOf = (c) => [...(DOTS[c] ?? '')].flatMap((d, i) => [8, 4, 2, 1].flatMap((b, x) => (parseInt(d, 16) & b ? [[(i % 4) * 4 + x, i >> 2]] : [])));
const pick = (from, i, tick) => from[((Math.imul(tick + 7, 73856093) ^ Math.imul(i + 3, 19349663)) >>> 5) % from.length];

// the line ms after it began: letters settle one after another, odd characters run ahead of them; going: it runs back out; full: the whole line runs from the start
export function scrambled(text, ms, going = false, full = false) {
  const tick = Math.floor(ms / TICK);
  return [...plain(text)]
    .map((c, i) => {
      if (c === ' ') return ' ';
      const odd = c in DOTS ? RUNES : ODD;
      const from = EACH * i;
      const t = ms - from;
      if (going ? t < 0 : t >= RUN) return c;
      if (going ? t >= RUN : t < 0) return full ? pick(odd, i, tick) : ' ';
      return pick(odd, i, tick);
    })
    .join('');
}

// a place's name in ms: until turn in Japanese, swap to change over, then in English until leave, and gone soon after
export const SPELL = { turn: 1500, swap: 180, gone: 380, leave: (english) => SPELL.turn + SPELL.swap + settledBy(english) + 2300 };
export function spelled(japanese, english, ms) {
  const tick = Math.floor(ms / TICK);
  const n = japanese.length;
  if (ms < SPELL.turn + SPELL.swap)
    return [...japanese]
      .map((c, i) => {
        if (c === ' ') return ' ';
        const t = ms - (500 * i) / n;
        if (t < 0) return '　';
        return t < 240 || ms - SPELL.turn > (0.6 * SPELL.swap * i) / n ? pick(RUNES, i, tick) : c;
      })
      .join('');
  const left = ms - SPELL.leave(english);
  if (left < 0) return scrambled(english, ms - SPELL.turn - SPELL.swap, false, true);
  const whole = plain(english);
  return [...whole]
    .map((c, i) => {
      const t = left - (0.5 * SPELL.gone * i) / whole.length;
      return c === ' ' || t >= 0.5 * SPELL.gone ? ' ' : t < 0 ? c : pick(ODD, i, tick);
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

// the line across the view: say(text, now) starts it, at(now) draws it; small is a second, quieter line under it; japanese comes before the text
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
  let first = '';
  let quiet = '';
  const stay = () => (first ? SPELL.leave(text) : STAYS + (small ? 1800 : 0));
  const going = () => (first ? SPELL.gone : settledBy(text));
  let shown = '';
  function paint(big, less) {
    const dpr = Math.min(doc.defaultView?.devicePixelRatio || 1, 2);
    const view = el.parentElement?.clientWidth || 800;
    const cell = Math.max(1.4, Math.min(2.5, view / 560));
    const rows = [...big.map((s) => [s, cell]), ...less.map((s) => [s, cell * 0.72])];
    // both kinds of letters stand on the same dots, so nothing jumps as one becomes the other
    const step = (ch) => (ch in DOTS || ch === '　' ? 17.5 : 9);
    const long = (s) => [...s].reduce((w, ch) => w + step(ch), 0);
    const tall = 20;
    const width = Math.max(...rows.map(([s, c]) => long(s) * c), 1);
    const height = rows.reduce((h, [, c]) => h + tall * c, 0);
    canvas.width = Math.ceil((width + 16) * dpr);
    canvas.height = Math.ceil((height + 16) * dpr);
    canvas.style.width = `${width + 16}px`;
    canvas.style.height = `${height + 16}px`;
    g.setTransform(dpr, 0, 0, dpr, 8, 8);
    let y = 0;
    for (const [s, c] of rows) {
      let x0 = (width - long(s) * c) / 2;
      const spots = [];
      for (const ch of s) {
        const none = ch === '　' || ch === ' ';
        for (const [x, r] of none ? [] : ch in DOTS ? strokesOf(ch) : dotsOf(ch)) spots.push([x0 + x * c, y + r * c, c]);
        x0 += step(ch) * c;
      }
      // a dark dot under each bright one, so it reads over snow
      g.fillStyle = 'rgba(12, 16, 20, 0.66)';
      for (const [x, r, q] of spots) g.fillRect(x - 0.28 * q, r - 0.28 * q, 1.5 * q, 1.5 * q);
      g.fillStyle = '#eef4f8';
      for (const [x, r, q] of spots) g.fillRect(x + 0.03 * q, r + 0.03 * q, 0.98 * q, 0.9 * q);
      y += tall * c;
    }
  }
  return {
    el,
    get text() {
      return text;
    },
    // the Japanese the line began with, or nothing
    get japanese() {
      return first;
    },
    // whether a line is on screen at now
    busy: (now) => now >= from && now - from < stay() + going(),
    say(line, now, under = '', japanese = '', beneath = '') {
      if (line === text && now - from < STAYS - 1200) return;
      first = japanese;
      quiet = beneath;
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
      const out = going();
      const stays = stay();
      const on = t >= 0 && t < stays + (still ? 0 : out);
      el.classList.toggle('is-on', on);
      if (!on) return;
      const wide = Math.max(16, Math.floor((el.parentElement?.clientWidth || 800) / 24));
      const as = (s, late) => (still ? plain(s) : t < stays ? scrambled(s, t - late) : scrambled(s, t - stays, true));
      const cut = (s, late, w, run = as(s, late)) => {
        let i = 0;
        return inLines(s, w).map((l) => ((i += l.length + 1), run.slice(i - l.length - 1, i - 1)));
      };
      const name = first && (still ? (t < SPELL.turn ? first : plain(text)) : spelled(first, text, t));
      const big = first ? (t < SPELL.turn + (still ? 0 : SPELL.swap) ? [name] : cut(text, 0, wide, name)) : text ? cut(text, 0, wide) : [];
      const after = first ? SPELL.turn + SPELL.swap : 350;
      const less = !small ? [] : quiet && t < SPELL.turn ? [scrambled(quiet, t - 350)] : cut(small, after, Math.floor(wide * 1.6));
      const key = [...big, '|', ...less].join('\n');
      if (key !== shown) paint(big, less);
      shown = key;
    },
  };
}
