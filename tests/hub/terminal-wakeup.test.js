import { test, ok, eq } from './run.js';
import { wakeRows, createWakeScreen } from '../../src/terminal/wakeup.js';

const facts = { day: 3, place: 'lantern row', server: 'uzi', temp: -31.4, heat: 0.62 };

test('wakeup: the self-test types in line by line, with your own day, place and weather', () => {
  const [none, half, all] = [0, 0.5, 1].map((k) => wakeRows(k, facts).map((r) => r.text));
  ok(none.length <= 2 && half.length > 4 && all.length > half.length, `${none.length}, ${half.length}, ${all.length}`);
  const said = all.join('\n');
  for (const want of ['DAY 3', 'LANTERN ROW', 'UZI', '−31 °C', '100%']) ok(said.includes(want), `${want} in ${said}`);
  ok(all.every((t) => t.length <= 48), `${Math.max(...all.map((t) => t.length))} wide`);
  const mem = (k) => parseInt(wakeRows(k, facts).find((r) => /MEMORY/.test(r.text))?.text.match(/(\d+)K/)?.[1] ?? '0', 10);
  ok(mem(0.12) < mem(0.18) && mem(0.18) < mem(0.6), 'the memory counts up');
});

test('wakeup: the screen shows while there is text, and is hidden from readers', () => {
  const w = createWakeScreen(document);
  document.body.append(w.el);
  ok(w.el.hidden && w.el.getAttribute('aria-hidden') === 'true');
  w.show(0.6, facts);
  ok(!w.el.hidden && w.el.children.length === wakeRows(0.6, facts).length);
  w.show(0);
  ok(w.el.hidden);
  eq(w.el.textContent, '', 'and emptied');
  w.el.remove();
});
