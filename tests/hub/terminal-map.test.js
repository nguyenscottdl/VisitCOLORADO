import { test, ok, eq, near } from './run.js';
import { SITES, SPIRE } from '../../src/world/sites.js';
import { lensAt, LENS } from '../../src/world/lens.js';
import { createGoldMap, placeAt } from '../../src/terminal/goldmap.js';

test('map: every place has its name, and one you have been to is ticked', () => {
  const map = createGoldMap(document);
  const text = map.el.textContent.toLowerCase();
  for (const s of SITES) ok(text.includes(s.name.replace(/^the /, '').toLowerCase()), s.name);
  const chapel = SITES.find((s) => s.id === 'chapel');
  eq(placeAt(0, 0), null, 'the landing is no place');
  eq(placeAt(chapel.x, chapel.z)?.id, 'chapel');
  eq(placeAt(SPIRE.x, SPIRE.z)?.id, 'stacks', 'the monolith is in the Stacks');
  const mark = () => map.el.querySelector('[data-id="chapel"]').classList.contains('is-seen');
  ok(!mark(), 'unseen');
  eq(map.visit(chapel.x + 5, chapel.z)?.id, 'chapel', 'arriving names it');
  ok(mark(), 'seen');
  eq(map.visit(chapel.x + 6, chapel.z), null, 'named once per arrival');
  map.visit(0, 0);
  eq(map.visit(chapel.x, chapel.z)?.id, 'chapel', 'named again on coming back');
});

test('map: the names bend with the screen', () => {
  const map = createGoldMap(document);
  map.names([{ id: 'chapel', at: [0.2, 0.25] }], 800, 600, LENS.bend);
  const [x, y] = map.el.querySelector('[data-id="chapel"]').style.transform.match(/-?[\d.]+px/g).map(parseFloat);
  const [u, v] = lensAt(x / 800, y / 600, 4 / 3);
  near(u, 0.2, 0.001);
  near(v, 0.25, 0.001);
});

test('map: names that would lie over each other are set apart, and stay put as it turns', () => {
  const map = createGoldMap(document);
  document.body.append(map.el);
  map.show(true);
  map.of('manor');
  const [a, b, c] = ['hall', 'throne', 'ballroom'].map((id) => map.el.querySelector(`[data-manor="${id}"]`));
  const y = (n) => +n.style.transform.match(/, ([-\d.]+)px/)[1];
  const put = (d) => map.names([{ id: 'hall', at: [0.5, 0.5] }, { id: 'throne', at: [0.5 + d, 0.505] }, { id: 'ballroom', at: [0.2, 0.5] }], 900, 600);
  put(0.01);
  ok(Math.abs(y(a) - y(b)) >= 15, `${y(a)}, ${y(b)}`);
  eq(y(c), 300, 'alone it stands at its pin');
  const way = Math.sign(y(b) - y(a));
  for (const d of [0.02, 0.015, 0.03]) put(d), eq(Math.sign(y(b) - y(a)), way);
  put(0.4);
  ok(Math.abs(y(b) - 303) < 0.2, 'back at its pin once there is room');
  map.el.remove();
});

test('map: down below it names the caves and nothing of the valley', () => {
  const map = createGoldMap(document);
  map.names([{ id: 'chapel', at: [0.5, 0.5] }], 800, 600);
  const seen = () => [...map.el.querySelectorAll('.term-gold__name')].filter((n) => !n.hidden).map((n) => n.textContent.toLowerCase());
  eq(seen().join(), 'ridge chapel');
  map.of('cave');
  map.names([{ id: 'cathedral', at: [0.5, 0.5] }, { id: 'lab', at: [0.2, 0.5] }], 800, 600);
  ok(seen().length === 2 && seen().some((t) => /cathedral/.test(t)) && seen().some((t) => /lab/.test(t)), seen().join());
  ok(/cave/i.test(map.el.querySelector('.term-gold__head').textContent));
  map.of('manor');
  map.names([{ id: 'throne', at: [0.5, 0.5] }], 800, 600);
  eq(seen().join(), 'throne room');
  map.of('valley');
  ok(/valley/i.test(map.el.querySelector('.term-gold__head').textContent));
});
