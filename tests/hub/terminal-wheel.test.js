import { test, ok, eq } from './run.js';
import { createWheel } from '../../src/terminal/wheel.js';
import { createHeld, HELD } from '../../src/terminal/held.js';

function wheel(more = {}) {
  const picked = [];
  const w = createWheel(document, { pick: (id) => picked.push(id) });
  document.body.append(w.el);
  w.update({ wood: 5, need: 3, item: null, on: false, charge: 1, ...more });
  const lit = () => w.el.querySelector('.term-wheel__part.is-on')?.dataset.at ?? null;
  const words = () => w.el.textContent.replace(/\s+/g, ' ');
  return { w, picked, lit, words };
}

test('wheel: gliding only lights a part; a click opens it, and a click takes what is lit', () => {
  const { w, picked, lit, words } = wheel();
  ok(w.el.hidden, 'shut');
  w.show(true);
  eq(w.el.querySelectorAll('.term-wheel__part').length, 8);
  ok(/lights/i.test(words()) && /survival/i.test(words()), words());
  w.glide(3, -5);
  eq(lit(), null, 'a small move lights nothing');
  w.glide(0, -300);
  ok(w.at === 'root' && lit() === '0' && !picked.length, 'far up only lights it');
  w.glide(0, 170);
  eq(lit(), '4', 'and down again the other');
  w.glide(0, -170);
  ok(w.choose());
  ok(w.at === 'lights' && lit() === null && !w.el.hidden, 'the click opens it');
  ok(/lamp/i.test(words()) && /candle/i.test(words()), words());
  w.glide(0, 80);
  eq(lit(), '4');
  ok(!picked.length, 'not taken yet');
  ok(w.choose() && w.el.hidden, 'taken, and it shuts');
  eq(picked.join(), 'candle');
  w.el.remove();
});

test('wheel: a mark shows where the mouse is, and the part under it says its name in the middle', () => {
  const { w } = wheel();
  w.show(true);
  const at = () => w.el.querySelector('.term-wheel__mark')?.getAttribute('transform') ?? '';
  const a = at();
  w.glide(0, -60);
  ok(a && at() !== a, `${a} then ${at()}`);
  ok(/lights/i.test(w.el.querySelector('.term-wheel__middle').textContent));
  w.el.remove();
});

test('wheel: survival has the fire above, dim without wood, and the sticks below', () => {
  const { w, picked, words } = wheel({ wood: 2 });
  w.show(true);
  w.glide(4, 95);
  w.choose();
  eq(w.at, 'survival');
  ok(/2 of 3/.test(words()), words());
  const fire = () => w.el.querySelector('[data-at="0"]').classList.contains('is-short');
  ok(fire(), 'too little wood');
  w.update({ wood: 4, need: 3 });
  ok(!fire() && /4/.test(words()), words());
  w.glide(0, 80);
  ok(!w.choose() && !w.el.hidden, 'the sticks are only told');
  w.glide(0, -190);
  w.choose();
  eq(picked.join(), 'fire');
  w.el.remove();
});

test('wheel: at nine o’clock is the map, and one click takes it', () => {
  const { w, picked, lit, words } = wheel();
  w.show(true);
  ok(/map/i.test(words()), words());
  w.glide(-120, 6);
  eq(lit(), '6');
  ok(w.choose() && w.el.hidden);
  eq(picked.join(), 'map');
  w.show(true);
  w.key('ArrowLeft');
  ok(lit() === '6' && w.key('Enter'), 'and by the arrow keys');
  eq(picked.join(), 'map,map');
  w.el.remove();
});

test('wheel: three o’clock does nothing, and back leads out', () => {
  const { w, picked, lit } = wheel();
  w.show(true);
  w.glide(120, 10);
  ok(w.at === 'root' && lit() === null && !w.choose());
  w.glide(-120, -100);
  w.choose();
  eq(w.at, 'lights');
  w.back();
  eq(w.at, 'root');
  w.back();
  ok(w.el.hidden && !picked.length);
  w.el.remove();
});

const run = (h, s, air = {}) => {
  for (let t = 0; t < s; t += 0.05) h.step(0.05, { wind: 0, surge: 0, ...air });
};

test('held: the lamp comes up lit, a click turns it off and on, and picking it again puts it away', () => {
  const h = createHeld();
  eq(h.light, null);
  h.take('lamp');
  run(h, 0.1);
  ok(h.now.up > 0 && h.now.up < 1, 'on its way up');
  run(h, 1.5);
  ok(h.now.up === 1 && h.light.level > 0.9, JSON.stringify(h.now));
  h.click();
  run(h, 1);
  ok(!h.now.on && h.light === null);
  h.click();
  run(h, 1);
  ok(h.light.level > 0.9);
  h.take('lamp');
  run(h, 1.5);
  ok(h.now.item === null && h.light === null);
});

test('held: the candle waits until the lamp is down, and is dimmer and warmer', () => {
  const h = createHeld();
  h.take('lamp');
  run(h, 1.5);
  const a = h.light;
  h.take('candle');
  run(h, 0.1);
  eq(h.now.item, 'lamp', 'still going down');
  run(h, 2);
  eq(h.now.item, 'candle');
  const b = h.light;
  ok(b.power < 0.4 * a.power && b.reach < a.reach && b.colour !== a.colour);
});

test('held: the oil lamp catches slowly and dies down, it is not switched', () => {
  const h = createHeld();
  h.take('lamp');
  run(h, 3);
  h.click();
  h.step(0.05);
  ok(h.light?.level > 0.3, 'still glowing as the wick goes down');
  run(h, 1);
  eq(h.light, null);
  h.click();
  h.step(0.05);
  ok((h.light?.level ?? 0) < 0.5, 'not full at once');
  run(h, 1.5);
  ok(h.light.level > 0.85 && h.light.colour === 'oil', JSON.stringify(h.light));
});

test('held: the lamp burns its oil, and a click on a dry one fills it', () => {
  const h = createHeld();
  h.take('lamp');
  run(h, 1.5);
  for (let i = 0; i < HELD.last + 5; i++) h.step(1);
  ok(h.now.oil === 0 && h.light === null && h.now.flat, JSON.stringify(h.now));
  eq(h.click(), 'fill');
  run(h, 0.6);
  ok(h.now.filling > 0 && h.light === null, 'filling');
  run(h, HELD.fill + 1.5);
  ok(h.now.oil > 0.9 && h.light.level > 0.85, JSON.stringify(h.now));
});

test('held: H empties the hand whatever it holds', () => {
  const h = createHeld();
  ok(!h.clear(), 'nothing to put away');
  h.take('candle');
  run(h, 1.5);
  ok(h.clear());
  run(h, 1.5);
  ok(h.now.item === null && h.light === null);
});

test('held: a gale blows the candle out, not the lamp in its glass', () => {
  for (const [item, left] of [['candle', false], ['lamp', true]]) {
    const h = createHeld();
    h.take(item);
    run(h, 1.5, { wind: 4 });
    ok(h.light, 'a breeze does not');
    run(h, 4, { wind: 18 });
    eq(h.now.on, left, item);
  }
});
