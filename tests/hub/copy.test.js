import { test, eq, ok } from './run.js';

// The hub's wording: "all wonder, one state"

async function hubDoc() {
  const html = await (await fetch(`/?t=${Math.random()}`)).text();
  return new DOMParser().parseFromString(html, 'text/html');
}

const squash = (s) => (s || '').replace(/\s+/g, '');
const tidy = (s) => (s || '').replace(/\s+/g, ' ').trim();

test('the tagline says all wonder, one state everywhere', async () => {
  const doc = await hubDoc();
  eq(squash(doc.querySelector('.vc-tag')?.textContent), 'allwonder,onestate', 'tagline');
  eq(tidy(doc.querySelector('.vc-doors__head .kicker')?.textContent), '/ all wonder, one state', 'doors kicker');
  eq(tidy(doc.querySelector('.menu__aside .kicker')?.textContent), '/ all wonder, one state', 'menu kicker');
  eq(tidy(doc.getElementById('bandTitle')?.textContent.replace('↑', '')), 'All wonder, one state', 'footer title');
  eq(doc.title, 'VisitCOLORADO — All wonder, one state', 'page title');
});

test('no visible text counts five sites', async () => {
  const doc = await hubDoc();
  for (const s of doc.querySelectorAll('script, style')) s.remove();
  const five = /\bfive\b/i;
  ok(!five.test(doc.body.textContent), `page text: …${(doc.body.textContent.match(/.{0,30}\bfive\b.{0,30}/i) || [''])[0]}…`);
  for (const el of doc.querySelectorAll('[aria-label]')) ok(!five.test(el.getAttribute('aria-label')), `aria-label "${el.getAttribute('aria-label')}"`);
  ok(!five.test(doc.title), 'title');
  ok(!five.test(doc.querySelector('meta[name="description"]')?.content || ''), 'meta description');
});
