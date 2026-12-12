import { test, ok, eq } from './run.js';
import { BOOT_MS, REDUCED_MS, PROMPT, BOOT_LINES, bootRows, createBoot } from '../../src/terminal/boot.js';

const text = (row) => row.map((s) => s[0]).join('');
const texts = (rows) => rows.map(text);
const shown = (rows) => texts(rows).filter((t) => t.trim()).length;

// fake timer that records one callback
function timers() {
  const t = { ms: null, fn: null, cleared: 0 };
  t.set = (fn, ms) => {
    t.fn = fn;
    t.ms = ms;
    return 7;
  };
  t.clear = () => t.cleared++;
  return t;
}

test('boot: lines flow top to bottom over 10 s', () => {
  eq(BOOT_MS, 10000);
  ok(BOOT_LINES.length >= 24 && BOOT_LINES.length <= 32, `${BOOT_LINES.length} lines`);
  ok(BOOT_LINES.every((l, i) => i === 0 || l.at >= BOOT_LINES[i - 1].at), 'in time order');
  ok(BOOT_LINES.at(-1).at <= 9400, `the last line comes before the end (${BOOT_LINES.at(-1).at})`);
  const at0 = bootRows(80, 40, 0);
  eq(shown(at0), BOOT_LINES.filter((l) => l.at <= 0).length, 'only the lines due at 0 ms');
  const mid = shown(bootRows(80, 40, 5000));
  ok(mid > shown(at0) && mid < shown(bootRows(80, 40, 9999)), `more lines as time goes on (${shown(at0)} < ${mid})`);
  ok(text(bootRows(80, 40, 9999)[0]).startsWith('COPPER-9 ADMIN NODE'), 'the first line');
  ok(bootRows(80, 40, 5000).every((r) => text(r).length === 80), 'every row is 80 characters');
  ok(BOOT_LINES.some((l) => l.text.includes('/home/darkxwolf17')), 'mounts the home folder');
  ok(BOOT_LINES.at(-1).text.startsWith('starting secure shell'), 'ends on the shell');
});

test('boot: boot rows fit any grid', () => {
  const rows = bootRows(20, 6, 9999);
  eq(rows.length, 6);
  ok(rows.every((r) => text(r).length === 20), 'every row is 20 characters');
  const last = texts(rows).filter((t) => t.trim()).at(-1);
  eq(last, BOOT_LINES.at(-1).text.slice(0, 20).padEnd(20), 'it scrolls to the last line, cut to the width');
  ok(rows.cursor && rows.cursor.row <= 5, `the cursor stays on screen (${rows.cursor?.row})`);
  eq(rows.maxScroll, 0);
});

test('boot: the power screen shows the prompt, blinking', () => {
  const on = bootRows(80, 24, null, { blink: true });
  const hits = texts(on).map((t, i) => (t.includes(PROMPT) ? i : -1)).filter((i) => i >= 0);
  eq(hits.length, 1, 'one prompt row');
  ok(hits[0] === 11 || hits[0] === 12, `in the middle (${hits[0]})`);
  eq(on.cursor, null);
  ok(texts(bootRows(80, 24, null, { blink: false })).every((t) => !t.trim()), 'blank when it blinks off');
  ok(texts(bootRows(10, 5, null)).every((t) => t.length === 10), 'cut on a narrow screen');
});

test('boot: reduced motion shows every line at once', () => {
  const all = texts(bootRows(80, 60, 0, { reduced: true })).join('\n');
  ok(BOOT_LINES.every((l) => all.includes(l.text)), 'every line');
});

test('boot: power, then the timer ends the boot', () => {
  const t = timers();
  const seen = [];
  let powered = 0;
  const b = createBoot({ now: () => 500, onPower: () => powered++, onDone: (r) => seen.push(r), setTimer: t.set, clearTimer: t.clear });
  eq(b.phase(), 'power');
  eq(b.elapsed(), null);
  b.press();
  eq(b.phase(), 'boot');
  eq(powered, 1);
  eq(t.ms, 10000);
  eq(b.elapsed(), 0);
  t.fn();
  eq(b.phase(), 'done');
  eq(JSON.stringify(seen), '[{"skipped":false}]');
  b.press();
  eq(seen.length, 1, 'a press after the end does nothing');
  eq(powered, 1);
});

test('boot: a second press skips', () => {
  const t = timers();
  const seen = [];
  const b = createBoot({ onDone: (r) => seen.push(r), setTimer: t.set, clearTimer: t.clear });
  b.press();
  b.press();
  eq(b.phase(), 'done');
  eq(JSON.stringify(seen), '[{"skipped":true}]');
  ok(t.cleared >= 1, 'the timer is cleared');
  t.fn();
  eq(seen.length, 1, 'the old timer does nothing');
});

test('boot: reduced motion ends after 2 s', () => {
  const t = timers();
  const b = createBoot({ reduced: true, setTimer: t.set, clearTimer: t.clear });
  b.press();
  eq(REDUCED_MS, 2000);
  eq(t.ms, 2000);
  b.destroy();
  ok(t.cleared >= 1, 'destroy clears the timer');
});
