import { test, ok, eq } from './run.js';
import { grid, compose, fitTail, TONES, BG } from '../../src/terminal/screen.js';
import { bend, cellAt, hitOf } from '../../src/terminal/hit.js';
import { LOGO_BIG, LOGO_SMALL, pickLogo } from '../../src/terminal/logo.js';

const text = (row) => row.map((s) => s[0]).join('');
const CLOCK = 'GST 12026.345 · 14:32:07';
const lines = (n) => Array.from({ length: n }, (_, i) => [[`line ${i}`, 'green']]);
const at = (cols, rows, more = {}) => compose({ cols, rows, clock: CLOCK, session: 'none', body: [], ...more });

test('screen: grid sizes', () => {
  const a = grid(1280, 800);
  eq(a.font, 16);
  eq(a.cols, 133);
  eq(a.rows, 40);
  const b = grid(375, 812);
  eq(b.font, 13);
  eq(b.cols, 48);
  eq(BG, '#020a05');
  for (const t of ['green', 'dim', 'red', 'grey', 'bright']) ok(/^#[0-9a-f]{6}$/i.test(TONES[t]), t);
});

test('screen: every row is exactly cols wide, whatever the font width', () => {
  const sizes = [[1280, 800], [375, 812], [700, 420], [690, 420], [300, 260], [170, 200]];
  for (const [w, h] of sizes) {
    for (const cw of [0.55, 0.6, 0.62]) {
      const g = grid(w, h, cw);
      for (const n of [0, 3, 200]) {
        for (const prompt of [undefined, { label: 'login:', text: 'x'.repeat(300) }]) {
          const rows = compose({ cols: g.cols, rows: g.rows, clock: CLOCK, session: 'darkxwolf17', body: lines(n), prompt });
          eq(rows.length, g.rows, `${w}x${h} at ${cw}: rows`);
          for (const r of rows) eq(text(r).length, g.cols, `${w}x${h} at ${cw}, ${n} lines: "${text(r)}"`);
        }
      }
    }
  }
});

test('screen: the big logo from 70 columns, the compact one below', () => {
  ok(pickLogo(70) === LOGO_BIG, '70');
  ok(pickLogo(69) === LOGO_SMALL, '69');
  const width = (logo) => Math.max(...logo.map((r) => text(r).length));
  ok(width(LOGO_BIG) <= 46, `big ${width(LOGO_BIG)}`);
  ok(width(LOGO_SMALL) <= 20, `small ${width(LOGO_SMALL)}`);
  for (const logo of [LOGO_BIG, LOGO_SMALL]) {
    const tones = new Set(logo.flat().map((s) => s[1]));
    ok(['red', 'green', 'grey'].every((t) => tones.has(t)), [...tones].join());
    ok(logo.map(text).join('\n').includes('IN SPAAAACE!!!!'));
  }
  ok(LOGO_SMALL.map(text).join(' ').includes('JC Jenson'));
  ok(LOGO_BIG.length >= 4 && LOGO_BIG.length <= 7, `${LOGO_BIG.length} rows`);
  // the logo sits top right, one space in from the border
  ok(text(at(48, 20)[1]).endsWith('JC Jenson ║'), text(at(48, 20)[1]));
  ok(text(at(133, 40)[1]).endsWith(' ║') && /[█▀▄]/.test(text(at(133, 40)[1])), text(at(133, 40)[1]));
});

test('screen: the borders carry the title, the clock and the status', () => {
  const top = text(at(133, 12)[0]);
  ok(top.startsWith('╔') && top.endsWith('╗') && top.includes('COPPER-9 ADMIN NODE') && top.includes(CLOCK), top);
  const t30 = text(at(30, 12)[0]);
  ok(t30.includes(CLOCK) && t30.includes('C9') && !t30.includes('COPPER-9'), t30);
  const bottom = (cols) => text(compose({ cols, rows: 12, clock: CLOCK, session: 'darkxwolf17', body: [] }).at(-1));
  ok(bottom(133).includes('node: copper9-admin · link: ok · session: darkxwolf17 · [ESC] exit'), bottom(133));
  ok(bottom(48).includes('copper9 · ok · darkxwolf17 · ESC'), bottom(48));
  ok(bottom(16).includes('ESC'), bottom(16));
  ok(bottom(133).startsWith('╚') && bottom(133).endsWith('╝'));
  for (const r of at(60, 12).slice(1, -1)) ok(text(r).startsWith('║') && text(r).endsWith('║'), text(r));
});

test('screen: the body keeps its last lines and wraps long ones', () => {
  const t = compose({ cols: 60, rows: 20, clock: CLOCK, session: 'none', body: lines(200) }).map(text);
  ok(t.at(-2).includes('line 199'), t.at(-2));
  const p = compose({ cols: 60, rows: 20, clock: CLOCK, session: 'none', body: lines(200), prompt: { label: 'login:', text: '' } }).map(text);
  ok(p.at(-2).includes('login:') && p.at(-3).includes('line 199'), `${p.at(-3)} / ${p.at(-2)}`);
  const w = compose({ cols: 40, rows: 24, clock: CLOCK, session: 'none', body: [[['x'.repeat(300), 'green']]] }).map(text);
  eq(w.filter((r) => r.includes('xxx')).length, Math.ceil(300 / 36), 'wrapped rows');
});

test('screen: the prompt follows the body, and long input shows its tail', () => {
  const rows = compose({ cols: 60, rows: 20, clock: CLOCK, session: 'none', body: lines(2), prompt: { label: 'login:', text: 'darkxwolf17' } });
  const i = rows.map(text).findIndex((r) => r.includes('login: darkxwolf17'));
  ok(i > 0, 'prompt row');
  eq(rows.cursor.row, i);
  eq(rows.cursor.col, text(rows[i]).indexOf('login: darkxwolf17') + 'login: darkxwolf17'.length);
  const long = compose({ cols: 60, rows: 20, clock: CLOCK, session: 'none', body: [], prompt: { label: 'login:', text: 'a'.repeat(200) + 'END' } });
  const r = text(long[long.cursor.row]);
  ok(r.includes('END') && long.cursor.col === r.indexOf('END') + 3 && long.cursor.col < 59, `${r} @${long.cursor.col}`);
  eq(fitTail('a'.repeat(200) + 'END', 10), 'aaaaaaaEND');
  eq(fitTail('abc', 10), 'abc');
});

test('screen: long lines break between words, keeping each word whole', () => {
  const body = [[['WARNING: AUTHORISED ADMINISTRATORS ONLY', 'green']], [['lain@copper9:~$ ', 'bright'], ['echo one two three four five six', 'green']]];
  const t = compose({ cols: 40, rows: 24, clock: CLOCK, session: 'none', body }).map(text);
  ok(t.some((r) => /║\s*WARNING: AUTHORISED ADMINISTRATORS\s*║/.test(r)), t.join('\n'));
  ok(t.some((r) => /║\s*ONLY\s*║/.test(r)), 'ONLY moves down whole');
  ok(!t.some((r) => /ONL\s*║/.test(r) && !r.includes('ONLY')), 'never ONL / Y');
  ok(t.some((r) => /║\s*four five six\s*║/.test(r)), 'across tones too');
});

test('screen: the big logo leaves half a row clear under the top border', () => {
  const first = LOGO_BIG[0].map((s) => s[0]).join('');
  ok(!/[█▀]/.test(first), `the top half of the first row is empty: ${first}`);
  ok(/▄/.test(first), 'the letters start in its lower half');
});

test('screen: no-wrap lines are cut, scrollback shows earlier rows', () => {
  const art = [['#'.repeat(200), 'green']];
  art.nowrap = true;
  const body = [art, ...Array.from({ length: 60 }, (_, i) => [[`line ${i}`, 'green']])];
  const base = { cols: 80, rows: 24, clock: 'GST', session: 'darkxwolf17', body, prompt: { label: '$', text: '' } };
  const a = compose(base);
  ok(a.maxScroll > 0);
  eq(a.scroll, 0);
  const b = compose({ ...base, scroll: 1e6 });
  eq(b.scroll, b.maxScroll, 'clamped');
  const all = b.map((r) => r.map((s) => s[0]).join('')).join('\n');
  ok(all.includes('#'.repeat(76)) && !all.includes('#'.repeat(77)), 'cut at the body width');
  ok(all.includes('[scroll -'), all);
});

test('screen: a prompt of words draws them with no cursor and says where each one is', () => {
  const segs = [['[ LOG IN ]', 'bright', 'login'], ['   ', 'green'], ['  REGISTER  ', 'dim', 'register'], ['   ← → Enter', 'dim']];
  const out = at(60, 12, { body: [[['hello', 'green']]], prompt: { label: '', text: '', segs } });
  eq(out.cursor, null);
  const row = out.findIndex((r) => text(r).includes('[ LOG IN ]'));
  ok(row > 0, out.map(text).join('\n'));
  eq(out[row].find((s) => s[0] === '[ LOG IN ]')[1], 'bright');
  eq(out.hits.length, 2);
  for (const h of out.hits) {
    eq(h.row, row);
    const word = text(out[row]).slice(h.col, h.end);
    eq(word, h.id === 'login' ? '[ LOG IN ]' : '  REGISTER  ', `${h.id} at ${h.col}`);
  }
  eq(at(60, 12, { prompt: { label: 'login:', text: 'x' } }).hits.length, 0);
});

test('screen: a tap on the curved glass finds the cell under it', () => {
  const c = bend(400, 250, 800, 500);
  ok(Math.abs(c.x - 400) < 1e-9 && Math.abs(c.y - 250) < 1e-9, 'the middle stays put');
  const edge = bend(780, 250, 800, 500);
  ok(edge.x > 780, `the glass bulges: ${edge.x}`);
  const g = { cw: 10, ch: 20, ox: 5, oy: 10 };
  eq(JSON.stringify(cellAt(5 + 10 * 7 + 1, 10 + 20 * 3 + 1, g, { w: 800, h: 500, curved: false })), '{"col":7,"row":3}');
  const mid = cellAt(400, 250, g, { w: 800, h: 500 });
  eq(JSON.stringify(mid), '{"col":39,"row":12}');
  const hits = [{ row: 3, col: 2, end: 12, id: 'login' }, { row: 3, col: 15, end: 27, id: 'register' }];
  eq(hitOf(hits, { row: 3, col: 2 }), 'login');
  eq(hitOf(hits, { row: 3, col: 11 }), 'login');
  eq(hitOf(hits, { row: 3, col: 12 }), null);
  eq(hitOf(hits, { row: 3, col: 26 }), 'register');
  eq(hitOf(hits, { row: 4, col: 20 }), null);
  eq(hitOf(undefined, { row: 3, col: 2 }), null);
});
