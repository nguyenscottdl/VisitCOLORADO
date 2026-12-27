import { test, ok, eq } from './run.js';
import { createHud } from '../../src/terminal/hud.js';
import { createSway } from '../../src/terminal/sway.js';
import { createStamina, STAMINA } from '../../src/world/stamina.js';
import { stops } from '../../src/terminal/stops.js';
import { createWalker } from '../../src/world/walk.js';
import { loadLand } from '../../src/world/land.js';
import { SITES } from '../../src/world/sites.js';
import { WEATHERS } from '../../src/world/weather.js';
import { canDraw, dotsOf, scrambled, settledBy, inLines, createDotLine, spelled, SPELL } from '../../src/terminal/dots.js';
import { inJapanese } from '../../src/terminal/placenames.js';

let css = null;
// the page's own styles, in the page's own order
const terminalCss = () =>
  (css ??= Promise.all(['base', 'terminal'].map((name) => new Promise((res) => {
    const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `../../src/styles/${name}.css` });
    l.onload = l.onerror = res;
    document.head.append(l);
  }))));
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

test('hud: the compass turns with you, its middle showing, all of it with Tab', async () => {
  await terminalCss();
  const h = createHud(document);
  const game = Object.assign(document.createElement('div'), { className: 'term-game term-game--below' });
  game.style.cssText = 'position:relative;width:1024px;height:768px;transition:none';
  game.append(h.el);
  document.body.append(game);
  const band = h.el.querySelector('.term-bearing');
  const box = () => band.getBoundingClientRect();
  // what stands at the middle, and the letters inside what shows
  const letters = (share) => [...band.querySelectorAll('text')].filter((t) => { const r = t.getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 - (box().left + box().right) / 2) < (box().width / 2) * share; }).map((t) => t.textContent);
  for (const [yaw, name] of [[0, 'N'], [-Math.PI / 2, 'E'], [Math.PI, 'S'], [Math.PI / 2, 'W'], [-Math.PI / 4 - 4 * Math.PI, 'NE']]) {
    h.update(now({ yaw }));
    eq(letters(0.1).join(), name, `facing ${name}`);
  }
  band.style.transition = 'none';
  const cut = () => getComputedStyle(band).clipPath;
  const shut = cut();
  ok(/3\d%/.test(shut), `only the middle: ${shut}`);
  h.update(now({ tabbed: true }));
  ok(cut() !== shut && !/3\d%/.test(cut()), `all of it: ${cut()}`);
  ok(letters(1).length >= 3, letters(1).join());
  // the pod is marked where it lies
  h.update(now({ yaw: 0, home: Math.PI / 6 }));
  const pod = band.querySelector('.term-bearing__home').getBoundingClientRect();
  ok(pod.left > (box().left + box().right) / 2 + 40, 'the pod to the right');
  game.remove();
});

test('hud: every colour on the ground is a snowy white or grey, but for warnings', async () => {
  await terminalCss();
  const h = createHud(document);
  const game = Object.assign(document.createElement('div'), { className: 'term-game term-game--below' });
  game.append(h.el);
  document.body.append(game);
  h.update(now({ offer: true }));
  const plain = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map(Number); return Math.max(r, g, b) - Math.min(r, g, b) < 26; };
  for (const e of h.el.querySelectorAll('*')) {
    const s = getComputedStyle(e);
    for (const k of ['color', 'borderTopColor', 'stroke', 'fill', 'backgroundColor']) if (/^rgb/.test(s[k])) ok(plain(s[k]), `${e.className.baseVal ?? e.className} ${k} ${s[k]}`);
  }
  game.remove();
});

test('hud: it bobs with the camera as you walk, trails a turn, and comes to rest', () => {
  const el = document.createElement('div');
  const go = (still) => {
    const sway = createSway({ still, els: [el] });
    const walker = createWalker({});
    const seen = [];
    for (let i = 0; i < 240; i++) {
      walker.step(1 / 60, { fwd: 1 });
      const [x, y] = sway.step(1 / 60, walker.pose, 1000);
      if (i > 60) seen.push([walker.pose.bob, x, y, walker.pose.swing?.side]);
    }
    return { sway, walker, seen };
  };
  const { sway, walker, seen } = go(false);
  const low = seen.reduce((a, b) => (b[2] < a[2] ? b : a));
  const deep = Math.min(...seen.map((s) => s[0]));
  ok(low[2] < -0.001 && low[2] > -0.004 && low[0] < 0.8 * deep, `lowest as the foot lands: ${low}, ${deep}`);
  const side = seen.map((s) => s[1]);
  ok(Math.max(...side) > 0.0003 && Math.min(...side) < -0.0003 && Math.max(...side.map(Math.abs)) < 0.0015, 'a little from foot to foot');
  ok(/px/.test(el.style.translate), `the circles move: ${el.style.translate}`);
  for (let i = 0; i < 90; i++) (walker.step(1 / 60, {}), sway.step(1 / 60, walker.pose, 1000));
  ok(Math.hypot(...sway.now) < 1e-3, `at rest: ${sway.now}`);
  for (let i = 0; i < 12; i++) (walker.look(14, 0), sway.step(1 / 60, walker.pose, 1000));
  ok(sway.now[0] < -0.0008 && sway.now[0] > -0.0045, `turning right it trails left: ${sway.now}`);
  ok(go(true).seen.every((s) => s[1] === 0 && s[2] === 0), 'never with reduced motion');
});

test('hud: no small map in the corner', () => {
  ok(!createHud(document).el.querySelector('canvas'));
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

test('names: every place, room and tunnel has a Japanese name that can be drawn', async () => {
  const [{ SITES }, { HOMES }, { DOORS }, { ENDS }] = await Promise.all(['world/sites', 'world/homes', 'world/rooms', 'terminal/mine'].map((f) => import(`../../src/${f}.js`)));
  const all = [...SITES, ...HOMES, ...HOMES.flatMap((h) => h.houses ?? []), ...DOORS].map((q) => q.name).filter(Boolean);
  all.push(...Object.values(ENDS).map((n) => `The tunnel to ${n}`), 'The black cathedral', 'The cave under the lake');
  eq([...new Set(all)].filter((n) => !inJapanese(n) || !canDraw(inJapanese(n))).join(' | '), '');
  eq(inJapanese('Day 3') + inJapanese('The lamp is dry'), '', 'other lines have none');
});

test('names: a place shows in Japanese, scrambles into English, and is gone in a blink', () => {
  const [ja, en] = ['塔ヶ原', 'The Stacks'];
  const at = (ms) => spelled(ja, en, ms);
  eq(at(SPELL.turn - 50), ja);
  const mid = at(SPELL.turn + 120);
  ok(mid !== ja && mid !== 'THE STACKS' && mid.trim().length >= 3, `between the two: "${mid}"`);
  eq(at(SPELL.turn + SPELL.swap + settledBy(en)), 'THE STACKS');
  eq(at(SPELL.leave(en) - 20), 'THE STACKS', 'still there to be read');
  ok(SPELL.leave(en) - SPELL.turn - SPELL.swap - settledBy(en) > 1400, 'for long enough');
  eq(at(SPELL.leave(en) + SPELL.gone).trim(), '', 'then out');
  ok(SPELL.gone <= 450, `${SPELL.gone} ms to go`);
  const l = createDotLine(document);
  document.body.append(l.el);
  l.say(en, 1000, '', ja);
  const wide = (ms) => (l.at(1000 + ms), l.el.querySelector('canvas').width);
  eq(wide(130), wide(SPELL.turn - 50), 'it does not slide as its characters come');
  l.at(1000 + SPELL.turn - 50);
  const lit = () => { const c = l.el.querySelector('canvas'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 4 === 1 && v > 200).length; };
  ok(lit() > 150, `${lit()} lit in Japanese`);
  eq(l.el.textContent, en, 'read out in English');
  ok(l.busy(1000 + SPELL.leave(en) - 20));
  l.at(1000 + SPELL.leave(en) + SPELL.gone + 30);
  ok(!l.el.classList.contains('is-on') && !l.busy(1000 + SPELL.leave(en) + SPELL.gone + 30));
  l.el.remove();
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
