import { test, ok, eq } from './run.js';
import { createDescend } from '../../src/terminal/descend.js';

let css = null;
const terminalCss = () =>
  (css ??= new Promise((res) => {
    const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '../../src/styles/terminal.css' });
    l.onload = l.onerror = res;
    document.head.append(l);
  }));
// A pin inside a view-sized frame
async function mount(opts = {}) {
  await terminalCss();
  const host = document.createElement('div');
  host.className = 'term-game';
  host.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:600px;inset:auto;overflow:hidden;';
  const d = createDescend(opts);
  host.append(d.el);
  document.body.append(host);
  return {
    d,
    done() {
      d.dispose();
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

const at = (m, x, y, more = {}) => m.d.set({ show: true, where: 'Epitaph', at: [x, y], frame: [800, 600], ...more });
const rel = (m, el) => {
  const f = m.d.el.parentElement.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return { left: r.left - f.left, right: r.right - f.left, top: r.top - f.top, bottom: r.bottom - f.top, w: f.width };
};

test('pin: hidden unless shown and placed', async () => {
  const m = await mount();
  m.d.set({ show: false, where: 'Epitaph', at: [400, 300], frame: [800, 600] });
  eq(m.d.el.hidden, true);
  eq(m.d.button.hidden, true, 'its button too, so Tab skips it');
  eq(getComputedStyle(m.d.el).display, 'none');
  at(m, 400, 300);
  eq(m.d.el.hidden, false);
  eq(m.d.button.hidden, false);
  ok(m.d.button.getBoundingClientRect().height >= 44, `height ${m.d.button.getBoundingClientRect().height}`);
  m.d.set({ show: true, where: 'Epitaph', at: null, frame: [800, 600] });
  eq(m.d.el.hidden, true, 'no spot, no pin');
  m.done();
});

test('pin: connected says DESCEND and goes to Copper 9; offline says why, turns grey and does nothing', async () => {
  let went = 0;
  const m = await mount({ onGo: () => went++ });
  eq(m.d.button.tagName, 'BUTTON');
  at(m, 400, 300);
  eq(m.d.button.textContent, 'DESCEND');
  eq(m.d.button.getAttribute('aria-label'), 'Descend to Copper 9 (Epitaph server)');
  eq(m.d.button.getAttribute('aria-disabled'), null);
  ok(!m.d.el.classList.contains('term-pin--off'));
  m.d.button.click();
  eq(went, 1);
  at(m, 400, 300, { where: null });
  eq(m.d.button.textContent, 'OFFLINE · NOWHERE TO LAND');
  eq(m.d.button.getAttribute('aria-disabled'), 'true');
  ok(m.d.el.classList.contains('term-pin--off'), 'grey');
  const mark = m.d.el.querySelector('.term-pin__mark path');
  ok(getComputedStyle(mark).fill !== 'rgb(255, 210, 122)', `offline mark ${getComputedStyle(mark).fill}`);
  m.d.button.click();
  eq(went, 1, 'offline click does nothing');
  at(m, 400, 300, { where: 'C-Moon' });
  eq(m.d.button.getAttribute('aria-label'), 'Descend to Copper 9 (C-Moon server)');
  m.d.button.click();
  eq(went, 2, 'goes again once back online');
  m.done();
});

test('pin: the head bobs and the ring pulses, except when still or with reduced motion', async () => {
  const m = await mount();
  at(m, 400, 300);
  const body = m.d.el.querySelector('.term-pin__body');
  const ring = m.d.el.querySelector('.term-pin__ring');
  const names = () => [getComputedStyle(body).animationName, getComputedStyle(ring).animationName].join();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) eq(names(), 'none,none', 'reduced motion');
  else eq(names(), 'term-pin-bob,term-pin-pulse');
  at(m, 400, 300, { still: true });
  eq(names(), 'none,none');
  at(m, 400, 300, { still: false });
  ok(!m.d.el.classList.contains('term-pin--still'));
  m.done();
});

test('pin: gold and offline labels both have contrast ≥ 4.5:1', async () => {
  const m = await mount();
  for (const where of ['Epitaph', null]) {
    at(m, 400, 300, { where });
    const cs = getComputedStyle(m.d.button);
    const c = overWhite(cs.backgroundColor, cs.color);
    ok(c >= 4.5, `${where ?? 'offline'} contrast ${c.toFixed(2)}`);
  }
  m.done();
});

test('pin: its tip sits on the spot', async () => {
  const m = await mount();
  for (const [x, y] of [[400, 300], [123, 456], [700, 90]]) {
    at(m, x, y);
    const r = rel(m, m.d.el.querySelector('.term-pin__mark'));
    ok(Math.abs((r.left + r.right) / 2 - x) <= 1, `tip x ${(r.left + r.right) / 2} for ${x}`);
    ok(Math.abs(r.bottom - y) <= 1 || (r.bottom < y && r.bottom > y - 6), `tip y ${r.bottom} for ${y} (may bob up 4 px)`);
    const l = rel(m, m.d.button);
    ok(l.bottom < r.top, 'the label sits above the mark');
  }
  m.done();
});

test('pin: the label stays inside the frame, and the pin fits 375 px', async () => {
  const m = await mount();
  at(m, 4, 300);
  ok(rel(m, m.d.button).left >= 7.5, `left edge ${rel(m, m.d.button).left}`);
  at(m, 796, 300);
  ok(rel(m, m.d.button).right <= 800 - 7.5, `right edge ${rel(m, m.d.button).right}`);
  const host = m.d.el.parentElement;
  host.style.width = '375px';
  for (const where of ['Epitaph', null]) {
    m.d.set({ show: true, where, at: [187, 400], frame: [375, 600] });
    const l = rel(m, m.d.button);
    ok(l.left >= 7.5 && l.right <= 375 - 7.5, `${where ?? 'offline'} label ${l.left}…${l.right}`);
  }
  m.done();
});

test('pin: the marker keeps its size under the site-wide rule that caps images and svg at their box', async () => {
  const base = document.createElement('style');
  base.textContent = 'img, canvas, svg { display: block; max-width: 100%; }';
  document.head.prepend(base);
  const m = await mount();
  try {
    at(m, 400, 300);
    const r = m.d.el.querySelector('.term-pin__mark').getBoundingClientRect();
    const f = m.d.el.parentElement.getBoundingClientRect();
    eq(`${Math.round(r.width)}×${Math.round(r.height)}`, '24×34', 'marker box');
    eq(Math.round(r.left + r.width / 2 - f.left), 400, 'centred on the spot');
    eq(Math.round(r.bottom - f.top), 300, 'tip on the spot');
  } finally {
    m.done();
    base.remove();
  }
});
