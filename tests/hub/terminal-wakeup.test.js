import { test, ok, eq } from './run.js';
import { colsOf, createBootLog } from '../../src/terminal/bootlog.js';
import { DOTS, HALF } from '../../src/terminal/dotkanji.js';
import { createWakeScreen } from '../../src/terminal/wakeup.js';
import { createBootPainter } from '../../src/terminal/bootpaint.js';

const facts = { day: 3, place: 'lantern row', server: 'uzi', user: 'ann', temp: -31.4, heat: 0.62, load: 0 };
const HOLD = 6.6;
// the log run from the start to s seconds, the ground there by ready(s)
const run = (s, { load = () => 0.3, end = 0, short = false, every = 0.05 } = {}) => {
  const log = createBootLog({ short });
  for (let t = 0; t < s; t += every) log.step({ s: t, hold: HOLD, end: 0 }, { ...facts, load: load(t) });
  log.step({ s, hold: HOLD, end }, { ...facts, load: load(s) });
  return log;
};
const words = (log) => log.rows.map((r) => r.text);

test('boot: a kernel log of long lines pours down, then its services start, one after another', () => {
  const log = run(HOLD);
  ok(log.said > 120, `${log.said} lines`);
  const said = [];
  const all = createBootLog();
  for (let s = 0; s <= HOLD; s += 0.05) all.step({ s, hold: HOLD, end: 0 }, facts), said.push(...all.fresh);
  const long = said.filter((r) => r.tag || colsOf(r.text) >= 88).length / said.length;
  ok(long > 0.6, `${(100 * long).toFixed(0)} % of them long`);
  const kernel = said.filter((r) => r.at !== undefined);
  ok(kernel.length > 70 && kernel.every((r, i) => !i || r.at >= kernel[i - 1].at), 'stamped in order');
  ok(said.filter((r) => r.tag === 'OK').length > 25 && said.some((r) => r.tag === 'FAILED'), 'and services, one of them not');
  const text = said.map((r) => r.text).join('\n');
  for (const want of ['第3日', 'uzi', '-31℃', '62%', '灯籠横丁']) ok(text.includes(want), `${want} in it`);
  const twice = said.map((r) => r.text).filter((q, i, a) => q && a.indexOf(q) < i);
  eq(twice.join(' | '), '', 'said twice');
});

test('boot: the firmware counts its memory first and gives way to the kernel on an empty screen', () => {
  const kb = (s) => Number(run(s).rows.find((r) => r.kind === 'count')?.text.match(/(\d+) KB/)?.[1]);
  ok(run(0.3).rows.some((r) => r.kind === 'logo'), 'its maker’s mark');
  const [a, b] = [kb(0.5), kb(0.9)];
  ok(a < b && b <= 33553976, `${a}, ${b} KB`);
  const later = run(2.2);
  ok(!later.rows.some((r) => r.kind), 'the kernel starts on an empty screen');
  ok(later.rows.some((r) => r.at !== undefined));
});

test('boot: every letter of it has its dots', async () => {
  const text = await (await fetch('/src/terminal/bootwords.js')).text();
  eq([...new Set(text)].filter((c) => c > '~' && !(c in DOTS) && !(c in HALF)).join(''), '');
});

test('boot: while the ground is made a start job waits for it, and the log runs on for as long as that takes', () => {
  const log = createBootLog();
  const seen = new Set();
  let quiet = 0;
  let longest = 0;
  for (let s = 0; s < 70; s += 0.05) {
    log.step({ s, hold: HOLD, end: 0 }, { ...facts, load: Math.min(0.99, s / 80) });
    if (s > HOLD) {
      quiet = log.fresh.length ? 0 : quiet + 0.05;
      longest = Math.max(longest, quiet);
      ok(/大地の準備を待っています \(\d+ 秒経過 \/ 制限なし\)/.test(log.status?.text), log.status?.text);
    }
    log.fresh.forEach((r) => seen.add(r.text));
  }
  ok(longest < 1.3, `${longest.toFixed(2)} s without a new line`);
  ok(seen.size > 400 && log.rows.length <= 90, `${seen.size} lines, ${log.rows.length} kept`);
  ok(/塔ヶ原の市街/.test([...seen].join()) && /88%|87%|86%/.test(log.status.text), log.status.text);
  const [a, b] = [run(9), run(9.3)].map((l) => l.status.mark);
  ok(a !== b, 'its stars move');
});

test('boot: with the ground there it logs you in and opens your eyes; a restart is quicker', () => {
  const log = run(8, { load: () => 1, end: 0.8 });
  eq(log.status, null);
  const said = words(log).slice(-12).join('\n');
  ok(/uzi login: ann/.test(said) && /前回のログイン: 第3日/.test(said) && /\[ann@uzi ~\]\$ .+/.test(said), said);
  const short = createBootLog({ short: true });
  let n = 0;
  for (let s = 0; s <= 2.6; s += 0.05) short.step({ s, hold: 2.6, end: 0 }, { ...facts, load: null }), (n += short.fresh.length);
  ok(n > 25 && n < 70 && !short.status, `${n} lines`);
  ok(/氷点下/.test(words(short).join()), 'it says why');
});

const paint = (state, w = 960, h = 600) => {
  const canvas = document.createElement('canvas');
  const p = createBootPainter(canvas);
  p.size(w, h, 1);
  p.draw({ s: 3, hold: HOLD, end: 0, short: false, still: false, facts: { ...facts, load: 0.4 }, ...state });
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  const g = c.getContext('2d');
  g.drawImage(canvas, 0, 0);
  p.dispose();
  return look(g, w, h);
};
const look = (g, w, h) => {
  const { data } = g.getImageData(0, 0, w, h);
  const at = (x, y) => Math.max(data[4 * (y * w + x)], data[4 * (y * w + x) + 1], data[4 * (y * w + x) + 2]);
  return { at, w, h, all: Array.from({ length: (w * h) / 16 }, (_, i) => at((i * 4) % w, 4 * Math.floor((i * 4) / w))) };
};
// how much of the band y0..y1, x0..x1 of a picture is lit
const lit = (p, x0, x1, y0, y1) => {
  let [n, all] = [0, 0];
  for (let y = Math.round(y0 * p.h); y < y1 * p.h; y += 2) for (let x = Math.round(x0 * p.w); x < x1 * p.w; x += 2) (all++, p.at(x, y) > 90 && n++);
  return n / all;
};

test('boot: its lines fill the screen from edge to edge, bent like the view, and stand still when asked', () => {
  const p = paint({ s: 5 });
  for (const [x, y] of [[0.06, 0.12], [0.06, 0.45], [0.06, 0.75], [0.4, 0.3], [0.4, 0.6]]) ok(lit(p, x, x + 0.2, y, y + 0.12) > 0.03, `text at ${x}, ${y}: ${lit(p, x, x + 0.2, y, y + 0.12)}`);
  // the left edge of the text bows: further out in the middle than near the top
  const edge = (v) => { for (let x = 0; x < p.w / 2; x++) for (let y = Math.round((v - 0.035) * p.h); y < (v + 0.035) * p.h; y++) if (p.at(x, y) > 110) return x / p.w; return 1; };
  ok(edge(0.5) < edge(0.13) - 0.008, `${edge(0.5)}, ${edge(0.13)}`);
  const [a, b] = [paint({ s: 6.6, still: true }), paint({ s: 9, still: true })];
  ok(a.all.every((v, k) => Math.abs(v - b.all[k]) < 4), 'still');
  ok(paint({ s: 8, end: 1 }).all.every((v) => v < 12), 'black again before the picture');
});

test('boot: the screen is there while it boots, hidden from readers, and scrolls on while the page is busy', async () => {
  const w = createWakeScreen(document);
  document.body.append(w.el);
  const c = document.createElement('canvas');
  [c.width, c.height] = [480, 300];
  const g = c.getContext('2d', { willReadFrequently: true });
  const now = () => (g.drawImage(w.el.firstChild, 0, 0, 480, 300), look(g, 480, 300).all);
  try {
    ok(w.el.hidden && w.el.getAttribute('aria-hidden') === 'true');
    w.setSize(480, 300);
    w.show({ s: 1, hold: HOLD, end: 0 }, facts);
    ok(!w.el.hidden && /銅九電機工業/.test(w.text), w.text.slice(0, 200));
    let was = now();
    for (let i = 0; i < 80 && was.filter((v) => v > 60).length < 60; i++) await new Promise((go) => setTimeout(go, 50)), (was = now());
    const t0 = performance.now();
    while (performance.now() - t0 < 1200);
    await new Promise((go) => setTimeout(go, 40));
    const is = now();
    ok(is.filter((v, i) => Math.abs(v - was[i]) > 40).length > 60, 'it went on by itself');
    w.show(null);
    ok(w.el.hidden && w.text === '', 'and emptied');
  } finally {
    w.dispose();
    w.el.remove();
  }
});
