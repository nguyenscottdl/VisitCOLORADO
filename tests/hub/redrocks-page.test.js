import { test, ok, eq } from './run.js';

const parse = async () => new DOMParser().parseFromString(await (await fetch('/RedRocks.html', { cache: 'no-store' })).text(), 'text/html');
const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');

/* Loads the real page in an iframe of the given size. */
async function framed(W, H) {
  const frame = Object.assign(document.createElement('iframe'), { width: W, height: H, src: `/RedRocks.html?t=${Math.random()}` });
  frame.style.border = '0';
  document.body.append(frame);
  await new Promise((r) => (frame.onload = r));
  await new Promise((r) => setTimeout(r, 400));
  if (!frame.contentDocument.querySelector('main section#rocks')) {
    frame.remove();
    throw new Error('RedRocks.html did not load');
  }
  return frame;
}

test('the page has the four numbered sections in order', async () => {
  const doc = await parse();
  eq([...doc.querySelectorAll('main section[id]')].map((s) => s.id).join(), 'top,rocks,amphitheatre,nights,visit');
  const body = txt(doc.querySelector('main'));
  const at = ['RR—01', 'RR—02', 'RR—03', 'RR—04'].map((c) => body.indexOf(c));
  ok(at.every((i, k) => i >= 0 && (k === 0 || i > at[k - 1])), `codes at ${at.join(',')}`);
});

test('the checked facts are on the page', async () => {
  const body = txt((await parse()).body);
  for (const f of ['June 15, 1941', '9,525', '6,450 ft', '738 acres', '193', 'Burnham Hoyt', 'Civilian Conservation Corps', 'Fountain Formation', '1.7 billion', 'Trading Post Trail']) {
    ok(body.includes(f), `missing "${f}"`);
  }
});

test('famous nights run oldest first', async () => {
  const years = [...(await parse()).querySelectorAll('#nights li[data-year]')].map((li) => +li.dataset.year);
  ok(years.length >= 4, `${years.length} nights`);
  ok(years.every((y, k) => k === 0 || y > years[k - 1]), `years ${years.join(',')}`);
  for (const y of [1911, 1941, 1964, 1983]) ok(years.includes(y), `missing ${y}`);
});

test('shows and tickets go to the official calendar, and nothing lists dates as events', async () => {
  const doc = await parse();
  ok(doc.querySelector('a[href="https://www.redrocksonline.com/events/"]'), 'a link to the official calendar');
  ok(!doc.querySelector('.event'), 'no .event elements');
  ok(!/buy tickets/i.test(doc.body.textContent), 'no "buy tickets"');
});

test('no rounded corners', async () => {
  const frame = await framed(1280, 800);
  try {
    const doc = frame.contentDocument;
    const round = [...doc.querySelectorAll('main *, footer *')].filter((el) => frame.contentWindow.getComputedStyle(el).borderRadius !== '0px');
    eq(round.length, 0, `rounded: ${round.slice(0, 4).map((el) => el.tagName + '.' + el.className).join(' ')}`);
  } finally {
    frame.remove();
  }
});

test('no sideways scroll on a phone', async () => {
  const frame = await framed(375, 812);
  try {
    const w = frame.contentDocument.documentElement.scrollWidth;
    ok(w <= 375, `scrollWidth ${w}`);
  } finally {
    frame.remove();
  }
});

test('independent, and home is VisitCOLORADO', async () => {
  const doc = await parse();
  eq(doc.querySelector('.nav__cta')?.getAttribute('href'), './', 'top pill');
  eq(doc.querySelector('.menu__links a')?.getAttribute('href'), './', 'menu 00');
  const based = txt(doc.querySelector('.band__based'));
  ok(/VisitCOLORADO/.test(based) && /not the official Red Rocks site/.test(based), based);
});
