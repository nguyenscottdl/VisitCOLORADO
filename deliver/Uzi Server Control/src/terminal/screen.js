// Lays out the screen as rows of [text, tone] segments

import { pickLogo } from './logo.js';

export const BG = '#020a05';

// Phosphor tones
export const TONES = {
  green: '#3dff7f',
  dim: '#2fc463',
  red: '#ff876a',
  grey: '#b3beb8',
  bright: '#c8ffd9',
  gold: '#ffd27a',
};

// Grid that fits the screen
export function grid(w, h, charW = 0.6) {
  const font = w >= 600 ? 16 : 13;
  const cw = font * charW;
  const ch = Math.round(font * 1.25);
  return { cols: Math.max(1, Math.floor(w / cw)), rows: Math.max(1, Math.floor(h / ch)), font, cw, ch };
}

// Tail of a line that doesn't fit
export const fitTail = (text, width) => (width <= 0 ? '' : text.length <= width ? text : text.slice(-width));

const len = (segs) => segs.reduce((n, s) => n + s[0].length, 0);

// Cuts or pads segments to exactly width chars
function fit(segs, width) {
  const out = [];
  let room = width;
  for (const [t, tone] of segs) {
    if (room <= 0) break;
    const piece = t.slice(0, room);
    if (piece) out.push([piece, tone]);
    room -= piece.length;
  }
  if (room > 0) out.push([' '.repeat(room), 'green']);
  return out;
}

// Wraps a line at word breaks
function wrap(segs, width) {
  if (width <= 0) return [];
  const chars = [];
  for (const [t, tone] of segs) for (const c of t) chars.push([c, tone]);
  if (!chars.length) return [[]];
  const group = (cs) => {
    const out = [];
    for (const [c, tone] of cs) {
      if (out.length && out.at(-1)[1] === tone) out.at(-1)[0] += c;
      else out.push([c, tone]);
    }
    return out;
  };
  const rows = [];
  let i = 0;
  while (i < chars.length) {
    let end = Math.min(i + width, chars.length);
    if (end < chars.length && chars[end][0] !== ' ') {
      // break after the last space
      let sp = end - 1;
      while (sp > i && chars[sp][0] !== ' ') sp--;
      if (sp > i) end = sp + 1;
    }
    rows.push(group(chars.slice(i, end)));
    i = end;
    while (i < chars.length && chars[i][0] === ' ') i++;
  }
  return rows;
}

// Border row from the first variant that fits
function bar(cols, l, r, variants) {
  for (const [a, b] of variants) {
    const fill = cols - 2 - len(a) - len(b);
    if (fill >= 1) return [[l, 'dim'], ...a, ['═'.repeat(fill), 'dim'], ...b, [r, 'dim']];
  }
  return fit([[l + '═'.repeat(Math.max(0, cols - 2)) + r, 'dim']], cols);
}

function top(cols, clock) {
  const c = (pre, post) => [
    [pre, 'dim'],
    [clock, 'green'],
    [post, 'dim'],
  ];
  return bar(cols, '╔', '╗', [
    [[['═ ', 'dim'], ['COPPER-9 ADMIN NODE', 'green'], [' ', 'dim']], c(' ', ' ═')],
    [[['═ ', 'dim'], ['C9', 'green'], [' ', 'dim']], c(' ', ' ═')],
    [[['C9', 'green']], c(' ', '')],
    [[], c(' ', '')],
    [[], [[` ${clock.slice(-8)}`, 'green']]],
  ]);
}

function bottom(cols, session, scroll = 0) {
  const s = (text) => [[['═ ', 'dim'], [text, 'green'], [' ', 'dim']], []];
  const sc = scroll ? ` · [scroll -${scroll}]` : '';
  return bar(cols, '╚', '╝', [
    s(`node: copper9-admin · link: ok · session: ${session}${sc} · [ESC] exit`),
    s(`copper9 · ok · ${session}${sc} · ESC`),
    s(scroll ? `[scroll -${scroll}]` : 'ESC'),
  ]);
}

// Composes the whole screen
export function compose({ cols, rows, clock, session, body, prompt, scroll = 0 }) {
  const inner = Math.max(0, cols - 2);
  const content = Array.from({ length: Math.max(0, rows - 2) }, () => []);

  // logo, top right
  const logo = pickLogo(cols);
  const logoW = Math.max(...logo.map(len));
  let start = 0;
  if (inner >= logoW + 2 && content.length >= logo.length + 2) {
    logo.forEach((segs, i) => {
      content[i] = [[' '.repeat(inner - 1 - len(segs)), 'green'], ...segs, [' ', 'green']];
    });
    start = logo.length + 1;
  }

  // body tail, then the prompt
  const bw = inner - 2;
  const wrapped = body.flatMap((line) => (!len(line) ? [[]] : line.nowrap ? [fit(line, bw)] : wrap(line, bw)));
  const room = content.length - start - (prompt ? 1 : 0);
  const maxScroll = Math.max(0, wrapped.length - Math.max(0, room));
  const sc = Math.min(Math.max(0, Math.floor(scroll) || 0), maxScroll);
  const shown = room > 0 ? wrapped.slice(Math.max(0, wrapped.length - room - sc), wrapped.length - sc) : [];
  shown.forEach((segs, i) => {
    content[start + i] = [[' ', 'green'], ...segs];
  });

  let cursor = null;
  const hits = [];
  const at = start + shown.length;
  if (prompt?.segs && at < content.length && bw > 0) {
    // a line of words with ids (the accounts menu); no cursor
    let col = 2;
    content[at] = [[' ', 'green'], ...prompt.segs.map(([text, tone, id]) => {
      if (id) hits.push({ row: 1 + at, col, end: col + text.length, id });
      col += text.length;
      return [text, tone];
    })];
  } else if (prompt && at < content.length && bw > 0) {
    const label = prompt.label.slice(0, bw);
    const typed = fitTail(prompt.text, bw - label.length - 2);
    content[at] = [
      [' ', 'green'],
      [label, 'bright'],
      [' ', 'green'],
      [typed, 'green'],
    ];
    cursor = { row: 1 + at, col: 1 + 1 + label.length + 1 + typed.length };
  }

  const out = [top(cols, clock), ...content.map((segs) => [['║', 'dim'], ...fit(segs, inner), ['║', 'dim']]), bottom(cols, session, sc)];
  if (rows < 2) out.splice(rows);
  out.forEach((r, i) => {
    out[i] = fit(r, cols);
  });
  out.cursor = cursor;
  out.hits = hits.filter((h) => h.col < cols - 1);
  out.scroll = sc;
  out.maxScroll = maxScroll;
  return out;
}
