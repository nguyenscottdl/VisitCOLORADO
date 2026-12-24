import { test, ok, eq } from './run.js';
import { createHud } from '../../src/terminal/hud.js';
import { createStamina, STAMINA } from '../../src/world/stamina.js';
import { stops } from '../../src/terminal/stops.js';
import { createWalker } from '../../src/world/walk.js';
import { loadLand } from '../../src/world/land.js';
import { SITES } from '../../src/world/sites.js';
import { WEATHERS } from '../../src/world/weather.js';
import { canDraw, dotsOf, scrambled, settledBy, inLines, createDotLine } from '../../src/terminal/dots.js';

const sky = { ...WEATHERS[0], temp: -42.4, wind: 13.6, snow: 0.5, dir: 0 };
const now = (more = {}) => ({ heat: 1, word: 'warm', feels: -51, wood: 0, stamina: 1, winded: false, weather: sky, yaw: 0, offer: false, ...more });

test('hud: circles fill with warmth and breath, and tell the sky', () => {
  const h = createHud(document);
  document.body.append(h.el);
  const of = (id) => h.el.querySelector(`[data-of="${id}"]`);
  const full = (id) => +of(id).style.getPropertyValue('--full');
  ok(h.el.hidden, 'hidden until you land');
  h.update(now());
  ok(!h.el.hidden && full('warmth') === 1 && full('stamina') === 1);
  h.update(now({ heat: 0.1, word: 'freezing', stamina: 0.25, winded: true, wood: 5 }));
  ok(Math.abs(full('warmth') - 0.1) < 0.02 && Math.abs(full('stamina') - 0.25) < 0.02);
  eq(of('warmth').dataset.state, 'freezing');
  eq(of('stamina').dataset.state, 'winded');
  eq(of('wood').textContent, '5');
  ok(/−42°.*−51/.test(of('air').textContent), of('air').textContent);
  ok(/14/.test(of('wind').textContent), of('wind').textContent);
  ok(Math.abs(full('snow') - 0.5) < 0.02);
  h.update(now());
  ok(of('wood').hidden, 'no wood, no circle');
  h.hide();
  ok(h.el.hidden);
  h.el.remove();
});

test('hud: warmth is a thermometer that fills, stamina a droplet', () => {
  const h = createHud(document);
  document.body.append(h.el);
  const of = (id) => h.el.querySelector(`[data-of="${id}"]`);
  h.update(now({ heat: 1 }));
  const tall = () => of('warmth').querySelector('.term-o__mercury').getBoundingClientRect().height;
  const hot = tall();
  h.update(now({ heat: 0.2 }));
  ok(tall() < 0.5 * hot && tall() > 0, `${tall()} of ${hot}`);
  eq(of('stamina').querySelectorAll('.term-o__drop').length, 1);
  h.el.remove();
});

test('names: every place can be drawn in dots, and no two letters look alike', async () => {
  const land = await loadLand('/Assets/World/land/');
  for (const s of stops(land)) ok(canDraw(s.name), s.name);
  const all = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');
  eq(new Set(all.map((c) => dotsOf(c).join(' '))).size, all.length);
  ok(all.every((c) => dotsOf(c).length > 6));
});

test('names: odd characters run, then the name settles letter by letter', () => {
  const name = 'The Stacks';
  const early = scrambled(name, 120);
  ok(early !== 'THE STACKS' && early.trim().length > 0 && early.trim().length < 6, `"${early}"`);
  ok(scrambled(name, 300).startsWith('T'), scrambled(name, 300));
  eq(scrambled(name, settledBy(name)), 'THE STACKS');
  eq(scrambled(name, 5000, true).trim(), '', 'and runs back out');
  eq(inLines('You wake by the fire at the lake', 14).join('|'), 'YOU WAKE BY|THE FIRE AT|THE LAKE');
  const [a, b] = [createDotLine(document), createDotLine(document, { still: true })];
  for (const l of [a, b]) document.body.append(l.el), l.say(name, 1000), l.at(1010);
  ok(a.el.classList.contains('is-on') && b.el.classList.contains('is-on'));
  eq(a.el.textContent, name);
  const lit = (l) => l.el.querySelector('canvas').getContext('2d').getImageData(0, 0, 400, 40).data.filter((v, i) => i % 4 === 1 && v > 200).length;
  ok(lit(b) > lit(a) + 50, 'reduced motion shows it at once');
  a.at(9000);
  ok(!a.el.classList.contains('is-on'));
  for (const l of [a, b]) l.el.remove();
});

test('hud: the wind arrow points where it blows, as you see it', () => {
  const h = createHud(document);
  const turn = (dir, yaw) => (h.update(now({ weather: { ...sky, dir }, yaw })), ((+h.el.querySelector('[data-of="wind"]').style.getPropertyValue('--way') % 360) + 360) % 360);
  eq(turn(0, 0), 180, 'a north wind comes at you as you face north');
  eq(turn(0, Math.PI), 0, 'and pushes you on when you face south');
});

test('stamina: running spends it, it comes back slowly, and spent you must rest', () => {
  const s = createStamina();
  let t = 0;
  while (s.can && t < 60) s.step(0.1, { run: true, moving: true }), (t += 0.1);
  ok(t > 10 && t < 25, `${t.toFixed(0)} s of running`);
  ok(s.winded);
  s.step(STAMINA.wait + 4, {});
  ok(!s.can, 'still winded after a few seconds');
  let still = 0;
  while (!s.can) s.step(0.1, {}), (still += 0.1);
  ok(still > 5, `${still.toFixed(0)} s until you can run`);
  let rest = 0;
  while (s.level < 1) s.step(0.1, {}), (rest += 0.1);
  ok(rest > 30, `${rest.toFixed(0)} s more to full`);
  const [a, b] = [createStamina(0.4), createStamina(0.4)];
  for (let i = 0; i < 200; i++) a.step(0.1, {}), b.step(0.1, { moving: true });
  ok(a.level > b.level && b.level > 0.45, 'standing brings it back faster than walking');
});

test('stops: every place can be jumped to, on free ground facing it', async () => {
  const land = await loadLand('/Assets/World/land/');
  const all = stops(land);
  const w = createWalker({ land });
  for (const s of SITES) ok(all.some((q) => q.id === s.id), s.id);
  ok(all.length > SITES.length + 4, 'and things on the way');
  eq(new Set(all.map((s) => s.name)).size, all.length, 'names differ');
  for (const s of all) {
    ok(w.fits(s.x, s.z, 0.35), `${s.id} is blocked`);
    ok(land.slope(s.x, s.z) < 0.6, `${s.id} stands on a slope`);
  }
});
