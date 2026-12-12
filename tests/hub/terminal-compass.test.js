import { test, ok, eq, near } from './run.js';
import { createCompass } from '../../src/terminal/compass.js';
import { STOPS } from '../../src/terminal/eras.js';

let css = null;
const terminalCss = () =>
  (css ??= new Promise((res) => {
    const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '../../src/styles/terminal.css' });
    l.onload = l.onerror = res;
    document.head.append(l);
  }));
// A compass inside a view-sized frame of the given width
async function mount(width = 800, opts = {}) {
  await terminalCss();
  const host = document.createElement('div');
  host.className = 'term-game';
  host.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:600px;inset:auto;`;
  const c = createCompass(opts);
  host.append(c.el);
  document.body.append(host);
  return {
    c,
    host,
    done() {
      c.dispose();
      host.remove();
    },
  };
}
const rgba = (s) => (s.match(/[\d.]+/g) || []).map(Number);
const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const relL = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
// Contrast of a text colour over a translucent fill laid on white (the worst backdrop)
function overWhite(fill, text) {
  const [r, g, b, a = 1] = rgba(fill);
  const bg = [r, g, b].map((c) => a * c + (1 - a) * 255);
  const [hi, lo] = [relL(rgba(text)), relL(bg)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('compass: four labelled stops in a Year group, one pressed', async () => {
  const m = await mount();
  try {
    const el = m.c.el;
    eq(el.getAttribute('role'), 'group');
    eq(el.getAttribute('aria-label'), 'Year');
    const b = [...el.querySelectorAll('button.term-compass__stop')];
    eq(b.map((x) => x.textContent.trim()).join(), STOPS.map((s) => s.label).join());
    eq(b.map((x) => x.getAttribute('aria-label')).join(), 'Year 1990,Year 3050,Year 3090,Year Present');
    ok(b.every((x) => x.type === 'button'));
    const inf = el.querySelectorAll('.term-compass__inf');
    eq([...inf].map((x) => x.textContent).join(), '‹‹∞,∞››');
    ok([...inf].every((x) => x.getAttribute('aria-hidden') === 'true'), 'arrows hidden');
    m.c.set({ s: 1, target: 1, moving: false });
    eq(b.map((x) => x.getAttribute('aria-pressed')).join(), 'false,true,false,false');
  } finally {
    m.done();
  }
});

test('compass: a click calls onGo with the stop index', async () => {
  const got = [];
  const m = await mount(800, { onGo: (i) => got.push(i) });
  try {
    m.c.el.querySelectorAll('button.term-compass__stop')[3].click();
    m.c.el.querySelectorAll('button.term-compass__stop')[0].click();
    eq(got.join(), '3,0');
  } finally {
    m.done();
  }
});

test('compass: set() moves the blob and announces arrival once', async () => {
  const m = await mount();
  try {
    const el = m.c.el;
    const live = el.querySelector('[aria-live="polite"]');
    m.c.set({ s: 1, target: 1, moving: false });
    eq(live.textContent, 'Year 3050');
    live.textContent = '';
    m.c.set({ s: 1, target: 1, moving: false });
    eq(live.textContent, '', 'not again while resting');
    m.c.set({ s: 1.5, target: 3, moving: true });
    eq(el.style.getPropertyValue('--s'), '1.5');
    ok(el.classList.contains('term-compass--moving'));
    eq(live.textContent, '');
    const blob = el.querySelector('.term-compass__blob').getBoundingClientRect();
    const stops = [...el.querySelectorAll('.term-compass__dot')].map((d) => d.getBoundingClientRect());
    const mid = (r) => r.left + r.width / 2;
    near(mid(blob), (mid(stops[1]) + mid(stops[2])) / 2, 1.5, 'blob half way');
    m.c.set({ s: 3, target: 3, moving: false });
    ok(!el.classList.contains('term-compass--moving'));
    eq(live.textContent, 'Year Present');
    near(mid(el.querySelector('.term-compass__blob').getBoundingClientRect()), mid(stops[3]), 1.5, 'blob on Present');
  } finally {
    m.done();
  }
});

test('compass: label contrast, fits 375 px, 44 px hit areas, focus outline', async () => {
  const m = await mount(375);
  try {
    const el = m.c.el;
    const pill = getComputedStyle(el).backgroundColor;
    for (const y of el.querySelectorAll('.term-compass__year')) ok(overWhite(pill, getComputedStyle(y).color) >= 4.5, `contrast ${overWhite(pill, getComputedStyle(y).color)}`);
    const r = el.getBoundingClientRect();
    ok(r.left >= 0 && r.right <= 375, `inside: ${r.left}..${r.right}`);
    eq(el.scrollWidth, el.clientWidth, 'no overflow');
    const b = [...el.querySelectorAll('button.term-compass__stop')];
    for (const x of b) {
      const q = x.getBoundingClientRect();
      ok(q.width >= 44 && q.height >= 44, `hit ${q.width}×${q.height}`);
    }
    for (let i = 1; i < b.length; i++) ok(b[i].getBoundingClientRect().left >= b[i - 1].getBoundingClientRect().right - 0.5, 'no overlap');
    const rules = [...document.styleSheets].flatMap((sh) => { try { return [...sh.cssRules]; } catch { return []; } });
    ok(rules.some((r) => r.selectorText?.includes('.term-compass__stop:focus-visible') && r.style.outlineStyle === 'solid'), 'focus outline rule');
  } finally {
    m.done();
  }
});
