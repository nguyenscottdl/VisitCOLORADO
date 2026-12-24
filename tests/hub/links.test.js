import { test, ok, eq } from './run.js';

const page = async (f) => new DOMParser().parseFromString(await (await fetch('/' + f, { cache: 'no-store' })).text(), 'text/html');
const SITES = ['Aspen.html', 'ColoradoSprings.html', 'Denver.html', 'PikesPeak.html', 'RedRocks.html'];
const txt = (a) => a.textContent.replace(/\s+/g, ' ').trim();

test('every site: the top pill goes back to VisitCOLORADO, not the Rockies', async () => {
  for (const f of SITES) {
    const cta = (await page(f)).querySelector('.nav__cta');
    eq(cta.getAttribute('href'), './', `${f}: ${txt(cta)}`);
    ok(/VisitCOLORADO/.test(txt(cta)), `${f} pill says "${txt(cta)}"`);
    ok(!cta.hasAttribute('data-zoom'), `${f} pill has no forest zoom`);
  }
});

test('every site: menu item 00 and the footer title go to VisitCOLORADO', async () => {
  for (const f of ['Aspen.html', 'ColoradoSprings.html', 'Denver.html', 'RedRocks.html']) {
    const doc = await page(f);
    const first = doc.querySelector('.menu__links a');
    eq(first.getAttribute('href'), './', `${f} menu 00: ${txt(first)}`);
    ok(/VisitCOLORADO/.test(txt(first)), `${f} menu 00 says "${txt(first)}"`);
    const title = doc.querySelector('.band__title a');
    eq(title.getAttribute('href'), './', `${f} footer title: ${txt(title)}`);
    ok(/VisitCOLORADO/.test(txt(title)), `${f} footer title says "${txt(title)}"`);
    ok(!/Back to the Rockies|main field guide|forest/.test(doc.querySelector('footer').textContent), `${f} footer copy`);
  }
});

test('every site is part of VisitCOLORADO, and the Rockies stay one click away', async () => {
  for (const f of SITES) {
    const doc = await page(f);
    const based = txt(doc.querySelector('.band__based'));
    ok(/VisitCOLORADO/.test(based) && !/Sub-site of|Rocky Mountains field guide/.test(based), `${f}: ${based}`);
    ok(![...doc.querySelectorAll('.menu .kicker')].some((k) => /main site/.test(k.textContent)), `${f}: no "/ main site" in the menu`);
    ok([...doc.querySelectorAll('a[href="RockyMountains.html"]')].some((a) => /Rocky Mountains/.test(txt(a))), `${f} still links the Rockies`);
  }
});

test('links that say Rocky Mountains go to RockyMountains.html; VisitCOLORADO links go to ./', async () => {
  for (const f of SITES) {
    const doc = await page(f);
    let home = 0;
    for (const a of doc.querySelectorAll('a[href]')) {
      const t = txt(a), h = a.getAttribute('href');
      if (h.startsWith('#')) continue; // the Springs nav brand "· Rocky Mountains" links to #top
      if (/Rocky Mountains/.test(t)) eq(h, 'RockyMountains.html', `${f}: ${t}`);
      if (/VisitCOLORADO/.test(t)) { eq(h, './', `${f}: ${t}`); home++; }
    }
    ok(home >= 3, `${f} links home to VisitCOLORADO (nav, menu and footer), found ${home}`);
  }
});

test('no site still points "./" at the Rocky Mountains page', async () => {
  for (const f of SITES) {
    const doc = await page(f);
    for (const a of doc.querySelectorAll('a[href="./"]')) ok(/VisitCOLORADO/.test(a.textContent), `${f}: "${a.textContent.trim()}"`);
  }
});

test('Denver keeps its forest zoom on the Rocky Mountains links only', async () => {
  const doc = await page('Denver.html');
  const rm = [...doc.querySelectorAll('a[href="RockyMountains.html"]')];
  ok(rm.length >= 2 && rm.every((a) => a.dataset.zoom === 'in'), `${rm.length} links`);
  ok([...doc.querySelectorAll('a[href="./"]')].every((a) => !a.hasAttribute('data-zoom')), 'no forest zoom on the way home');
});

test('Rocky Mountains page exists and links home from the menu and the footer', async () => {
  const r = await fetch('/RockyMountains.html', { cache: 'no-store' });
  ok(r.ok, 'RockyMountains.html served');
  const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
  ok([...doc.querySelectorAll('.menu a[href="./"]')].some((a) => /VisitCOLORADO/.test(a.textContent)), 'menu');
  ok([...doc.querySelectorAll('footer a[href="./"]')].some((a) => /VisitCOLORADO/.test(a.textContent)), 'footer');
  const first = doc.querySelector('.menu__links a');
  ok(first.getAttribute('href') === './' && /VisitCOLORADO/.test(txt(first)), `menu 00: ${txt(first)} → ${first.getAttribute('href')}`);
  ok(/Rocky Mountains/.test(doc.title), doc.title);
});

test('Aspen route links open the route on RockyMountains.html', async () => {
  const src = await (await fetch('/src/aspen/town.js', { cache: 'no-store' })).text();
  ok(src.includes('href="RockyMountains.html#route=${esc(t.id)}"'), 'town.js route link');
  ok(!src.includes('"./#route='), 'no old ./#route= link');
});

test('vite builds the Rocky Mountains page', async () => {
  const src = await (await fetch('/vite.config.js', { cache: 'no-store' })).text();
  ok(/rocky:\s*resolve\(root,\s*'RockyMountains\.html'\)/.test(src));
});

test('every sub-site lists Red Rocks in its menu, and the hub links it', async () => {
  for (const f of ['RockyMountains.html', 'Denver.html', 'ColoradoSprings.html', 'PikesPeak.html', 'Aspen.html']) {
    const doc = await page(f);
    const sub = [...doc.querySelectorAll('.menu .menu__sub')].find((a) => a.getAttribute('href') === 'RedRocks.html');
    ok(sub && /Red Rocks/.test(txt(sub)), `${f}: no Red Rocks in the menu`);
  }
  const hub = await page('');
  ok([...hub.querySelectorAll('.menu__links a')].some((a) => a.getAttribute('href') === 'RedRocks.html' && /VC—06/.test(txt(a))), 'hub menu VC—06');
  ok(hub.querySelector('.vc-door[href="RedRocks.html"][data-place="redrocks"]'), 'hub door');
  ok([...hub.querySelectorAll('.band__links a')].some((a) => a.getAttribute('href') === 'RedRocks.html'), 'hub footer pill');
});
