import { test, ok, eq } from './run.js';

const page = async (f) => new DOMParser().parseFromString(await (await fetch('/' + f, { cache: 'no-store' })).text(), 'text/html');
const svg = async (src) => {
  const r = await fetch('/' + src, { cache: 'no-store' });
  if (!r.ok) return null;
  const el = new DOMParser().parseFromString(await r.text(), 'image/svg+xml').documentElement;
  return el.nodeName === 'svg' ? el : null;
};
const MARK = {
  'index.html': 'Assets/Icons/vc-mark.svg',
  'RockyMountains.html': 'Assets/Icons/rm-mark.svg',
  'Denver.html': 'Assets/Icons/dn-mark.svg',
  'ColoradoSprings.html': 'Assets/Icons/cs-mark.svg',
  'PikesPeak.html': 'Assets/Icons/pp-mark.svg',
  'Aspen.html': 'Assets/Icons/as-mark.svg',
  'RedRocks.html': 'Assets/Icons/rr-mark.svg',
};
const target = (h) => (h === './' ? 'index.html' : h.split('#')[0]);

test('every site shows its own mark in the browser tab', async () => {
  for (const [f, mark] of Object.entries(MARK)) {
    const icons = [...(await page(f)).querySelectorAll('link[rel~="icon"]')];
    eq(icons.map((l) => l.getAttribute('href')).join(','), mark, `${f} tab icons`);
    eq(icons[0].getAttribute('type'), 'image/svg+xml', `${f} icon type`);
  }
});

test('every mark is a 64 px rounded square, each on its own colour', async () => {
  const seen = new Map();
  for (const mark of Object.values(MARK)) {
    const el = await svg(mark);
    ok(el, `${mark} loads as SVG`);
    eq(el.getAttribute('viewBox'), '0 0 64 64', `${mark} viewBox`);
    const bg = el.querySelector(':scope > rect');
    ok(bg && bg.getAttribute('width') === '64' && bg.getAttribute('height') === '64' && Number(bg.getAttribute('rx')) > 0, `${mark} sits on a rounded square`);
    const fill = bg.getAttribute('fill').toLowerCase();
    ok(!seen.has(fill), `${mark} and ${seen.get(fill)} share the background ${fill}`);
    seen.set(fill, mark);
  }
});

test('a menu or card link never shows another site\'s mark', async () => {
  let n = 0;
  for (const f of Object.keys(MARK)) {
    const doc = await page(f);
    for (const img of doc.querySelectorAll('a[href] img[src*="-mark.svg"]')) {
      const h = img.closest('a').getAttribute('href');
      eq(img.getAttribute('src'), MARK[h.startsWith('#') ? f : target(h)], `${f}: the link to ${h}`);
      n++;
    }
  }
  ok(n >= 20, `checked ${n} marks`);
});

test('links to Colorado Springs and Aspen show their marks, not the old pictures', async () => {
  let n = 0;
  for (const f of Object.keys(MARK)) {
    const doc = await page(f);
    for (const img of doc.querySelectorAll('a[href="ColoradoSprings.html"] img, a[href="Aspen.html"] img')) {
      const h = img.closest('a').getAttribute('href');
      eq(img.getAttribute('src'), MARK[h], `${f}: the link to ${h}`);
      n++;
    }
  }
  ok(n >= 8, `checked ${n} links`);
});
