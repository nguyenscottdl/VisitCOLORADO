import { test, ok, eq } from './run.js';
import { createTongue, translate, turnedBy, TURN, WRITTEN } from '../../src/terminal/tongue.js';
import { FAMILY, loadDotFont } from '../../src/terminal/dotfont.js';
import { DOTS, HALF } from '../../src/terminal/dotkanji.js';
import { canDraw, dotsOf, strokesOf } from '../../src/terminal/dots.js';

const JAPANESE = /^[⺀-鿿　-ヿ＀-￯0-9%M /]+$/;

test('tongue: a line stands in Japanese once, turns into English and stays English; another player starts anew', () => {
  let now = 0;
  const kept = [];
  const t = createTongue({ clock: () => now, keep: (k) => kept.push(k) });
  eq(t.text('open the stove'), 'ストーブの扉を開ける');
  now = TURN.stands - 1;
  eq(t.text('open the stove'), 'ストーブの扉を開ける');
  now = TURN.stands + TURN.swap + 60;
  ok(!/[ぁ-ん]/.test(t.text('open the stove')), t.text('open the stove'));
  now = turnedBy('open the stove') + 1;
  eq(t.text('open the stove'), 'open the stove');
  eq(kept.join(), 'open the stove');
  now += 1e5;
  eq(t.text('open the stove'), 'open the stove');
  t.know([]);
  eq(t.text('open the stove'), 'ストーブの扉を開ける');
});

test('tongue: a number in a line does not make it a new one', () => {
  let now = 0;
  const t = createTongue({ clock: () => now });
  t.text('take 2 sticks');
  now = 1e4;
  t.text('take 2 sticks');
  eq(t.text('take 3 sticks'), 'take 3 sticks');
});

test('tongue: set to Japanese, it stays Japanese', () => {
  let now = 0;
  const t = createTongue({ clock: () => now, stays: 'japanese', told: ['map'] });
  now = 1e6;
  eq(t.text('map'), '地図');
  eq(t.text('burning low · too windy here'), '火が弱い・ここは風が強すぎる');
});

test('tongue: every line the game can show has its Japanese, and dots to write it with', async () => {
  const src = {};
  for (const f of ['terminal/singularity', 'terminal/keepwarm', 'terminal/mine', 'terminal/manor', 'terminal/goldmap', 'world/cellar', 'world/towerwalk']) src[f] = await (await fetch(`/src/${f}.js`)).text();
  const { DOORS } = await import('../../src/world/rooms.js');
  const { SITES } = await import('../../src/world/sites.js');
  const { outlook } = await import('../../src/world/weather.js');
  const lines = [...DOORS.flatMap((d) => [`go into ${d.name}`, `go back into ${d.name}`]), ...SITES.map((s) => s.name)];
  for (let d = 0; d < 60; d++) { const o = outlook(d * 2880, 3); lines.push(o.today); }
  // the plain strings after text:, show( and tell(
  for (const s of Object.values(src)) for (const [, , q] of s.matchAll(/(text: (?:\w+ \? )?|show\(|tell\()'([^']+)'/g)) lines.push(q);
  lines.push('Flat 202', 'press the button for floor 7', 'press the button for the hall', 'ride up to the roof', 'ride down to the hall', 'turn on the radio', 'turn off the lights', 'light the oil lamp', 'put out the candle', 'close the stove', 'burns 12 min', 'the fire is out · 2 sticks would light it', 'ride up to the lake house', 'press the button · ride down the mine', 'Day 12', 'needs 3 sticks', '1 of 3', 'oil 80%', 'COPPER 9 // VALLEY SURVEY', 'paused', 'back to orbit', ...'N NE E SE S SW W NW'.split(' '));
  const list = src['terminal/goldmap'].matchAll(/: '([A-Z][A-Z ·]+)'/g);
  for (const [, q] of list) lines.push(q);
  const none = [...new Set(lines)].filter((q) => !translate(q) || !canDraw(translate(q)));
  eq(none.join(' | '), '');
  ok(lines.length > 150, `${lines.length} lines`);
  const odd = lines.map(translate).filter((q) => !JAPANESE.test(q.replace('COPPER 9 // ', '')));
  eq(odd.join(' | '), '', 'left in English');
  eq([...WRITTEN].filter((c) => !(c in DOTS)).join(''), '');
});

test('dot font: the page writes with the same dots, a letter half as wide as a Japanese one', async () => {
  ok(await loadDotFont(document), 'loaded');
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = `600 16px '${FAMILY}'`;
  eq(g.measureText('雪').width, 16);
  eq(g.measureText('A').width, 8);
  for (const ch of ['雪', 'R', '7']) {
    g.clearRect(0, 0, 32, 32);
    g.fillText(ch, 0, 14);
    const a = g.getImageData(0, 0, 16, 16).data;
    const want = new Set((ch in HALF ? dotsOf(ch) : strokesOf(ch)).map(([x, y]) => y * 16 + x));
    let off = 0;
    for (let i = 0; i < 256; i++) if (a[4 * i + 3] > 127 !== want.has(i)) off++;
    ok(off <= 2, `${ch}: ${off} dots off`);
  }
});
