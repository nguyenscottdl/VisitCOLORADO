import { test, ok, eq } from './run.js';
import { createKeepWarm } from '../../src/terminal/keepwarm.js';
import { createDevPanel } from '../../src/terminal/devpanel.js';
import { createMeter } from '../../src/terminal/meter.js';
import { createWalker, WALK } from '../../src/world/walk.js';
import { WEATHERS } from '../../src/world/weather.js';

const calm = { ...WEATHERS[0], gust: 0, dir: 0 };
const storm = { ...WEATHERS.find((w) => w.name === 'storm'), gust: 1, dir: 0 };
// stands you at (px, pz) looking at what lies low at (x, z)
function eyeing(c, px, pz, x, z) {
  c.walker.place(px, pz, Math.atan2(px - x, pz - z));
  c.walker.look(0, (Math.atan2(WALK.eye - 0.45, Math.hypot(px - x, pz - z)) + c.walker.pose.pitch) / WALK.look);
  c.pass(0.25);
}
// flat open snow with a lit fire at (0, -60), a dead one at (40, 0), one pit and a stack of wood at (6, 0)
function camp({ rest = undefined, extra = undefined, hearths = [{ x: 0, z: -60 }, { x: 40, z: 0, out: true }, { x: 0, z: 0, pit: true }], still = false } = {}) {
  const calls = [];
  const [heard, shown] = [[], []];
  const town = { hearths, wood: [{ x: 6, z: 0, logs: 30 }], fire: (i, level, to) => calls.push([i, level, to]) };
  const walker = createWalker({ x: 0, z: 0 });
  const keep = createKeepWarm(document, { say: (t) => heard.push(t), show: (t) => shown.push(t), placeAt: () => ({ name: 'the camp' }), still, rest, extra });
  document.body.append(keep.el);
  keep.start({ town, land: null, walker });
  let now = 0;
  const pass = (s, more = {}) => {
    let v = null;
    for (let t = 0; t < s; t += 0.25) v = keep.step((now += 250), { weather: calm, ...more });
    return v;
  };
  pass(0.25);
  const text = (sel) => (keep.el.querySelector(sel).hidden ? '' : keep.el.querySelector(sel).textContent);
  return { keep, town, walker, pass, calls, heard, shown, use: () => text('.term-use'), readout: () => `${keep.now.word} ${Math.round(keep.now.feels)} °C ${keep.now.wood} sticks` };
}

test('warm: the readout shows how warm you are and falls faster in a storm; frost and a slower walk follow', () => {
  const a = camp();
  const b = camp();
  ok(/warm/.test(a.readout()) && /-?\d+ °C/.test(a.readout()), a.readout());
  const [va, vb] = [a.pass(420), b.pass(420, { weather: storm })];
  ok(b.keep.heat < a.keep.heat - 0.1, `${b.keep.heat.toFixed(2)} in a storm, ${a.keep.heat.toFixed(2)} in the calm`);
  ok(vb.cold.frost > va.cold.frost + 0.05, 'frost');
  for (const x of [a, b]) x.keep.heat = 0.1;
  const v = a.pass(6);
  ok(v.pace < 0.8 && v.cold.shiver > 0.3 && v.cold.frost > 0.6 && /freezing/.test(a.readout()), JSON.stringify(v));
  [a, b].forEach((x) => x.keep.el.remove());
});

test('warm: E takes sticks, lights a dead fire and feeds it; F builds one ahead of you', () => {
  const c = camp();
  eq(c.use(), '', 'nothing within reach');
  eq(c.keep.use('KeyF'), true);
  ok(/3 sticks/.test(c.heard.at(-1)), c.heard.at(-1));
  eyeing(c, 5, 1, 6, 0);
  ok(/^take.*sticks/.test(c.use()), c.use());
  c.keep.use('KeyE');
  c.pass(0.25);
  eq(c.keep.wood, 8);
  ok(/8 sticks/.test(c.readout()), c.readout());
  eyeing(c, 38.2, 0, 40, 0);
  ok(/^light/.test(c.use()), c.use());
  c.keep.use('KeyE');
  c.pass(6);
  eq(c.keep.wood, 6);
  ok(c.calls.some(([i, level]) => i === 1 && level > 0.8), 'it burns');
  ok(/^add wood.*min/.test(c.use()), c.use());
  c.keep.use('KeyE');
  eq(c.keep.wood, 5);
  c.walker.place(20, 20, 0);
  c.pass(0.25);
  c.keep.use('KeyF');
  eq(c.keep.wood, 2);
  const at = c.calls.find((q) => q[2])[2];
  ok(Math.abs(at[0] - 20) < 0.01 && at[1] < 18.8 && at[1] > 17.8, `${at}`);
  c.keep.heat = 0.3;
  c.pass(40);
  ok(c.keep.heat > 0.9, `warmed to ${c.keep.heat.toFixed(2)}`);
  c.keep.el.remove();
});

test('use: only what you look straight at, within reach, up and down too', () => {
  const c = camp();
  const from = (d, turn = 0, up = 0) => (c.walker.place(6 - d, 0, -Math.PI / 2 + turn), c.walker.look(0, -(up - c.walker.pose.pitch) / WALK.look), c.pass(0.25), c.use());
  ok(/take/.test(from(1.6, 0, -0.35)), 'at the stack');
  eq(from(1.6, 0.6, -0.35), '', 'beside it');
  eq(from(1.6, 0, 0.4), '', 'over it');
  eq(from(3.2, 0, -0.2), '', 'too far');
  ok(/take/.test(from(1.1, 0, -0.5)), 'close by, looking down');
});

test('use: what you look at comes first, you scroll to the rest, and a click does it', () => {
  const did = [];
  const c = camp({ hearths: [{ x: 6, z: -2.4, out: true }], extra: () => [{ id: 'door', key: 'E', text: 'go in', x: 5.2, z: 0.3, act: () => did.push('door') }] });
  const rows = () => [...c.keep.el.querySelectorAll('.term-use__row')].map((p) => `${p.classList.contains('is-on') ? '*' : ''}${p.textContent.trim()}`);
  const look = (x, z) => eyeing(c, 5.6, -0.8, x, z);
  look(6, 0);
  eq(rows().join(' | '), '*take 8 sticks');
  ok(!c.keep.el.querySelector('kbd, small') && !/fire is out/.test(c.use()), `only what you can do, no hints: ${c.use()}`);
  look(5.2, 0.3);
  ok(/^\*go in/.test(rows()[0]), rows().join(' | '));
  eq(c.keep.scroll(1), true);
  c.pass(0.25);
  ok(!rows()[0].startsWith('*') && /^\*take/.test(rows()[1]), rows().join(' | '));
  eq(c.keep.click(), true);
  eq(c.keep.wood, 8);
  eq(did.length, 0);
  look(5.2, 0.3);
  c.keep.click();
  eq(did.join(), 'door');
  c.keep.el.remove();
  const far = camp();
  eq(far.keep.click(), false, 'nothing here');
  far.keep.el.remove();
});

test('use: a stack shrinks as you take from it', () => {
  const c = camp();
  const took = [];
  c.town.wooded = (ref, left) => took.push([ref.stack, left]);
  eyeing(c, 5, 1, 6, 0);
  c.keep.use('KeyE');
  eq(took.join(' '), '0,22');
  c.keep.el.remove();
});

test('warm: a fire needs cover from the wind; in the open you are told, and one that is blown out can be lit again', () => {
  const c = camp();
  const thrown = [];
  c.town.toss = (i, n, from) => thrown.push([i, n, from.length]);
  eyeing(c, 5, 1, 6, 0);
  c.keep.use('KeyE');
  c.walker.place(20, 20, 0);
  c.pass(0.25, { weather: storm });
  ok(!/build a fire/.test(c.use()) && /too windy/.test(c.use()), c.use());
  c.keep.use('KeyF');
  eq(c.keep.wood, 8, 'and keep your wood');
  ok(/wind/.test(c.shown.at(-1)), c.shown.at(-1));
  c.pass(0.25, { weather: storm, shelter: 0.3 });
  ok(/build a fire/.test(c.use()), c.use());
  c.keep.use('KeyF');
  eq(thrown.map((q) => q.join()).join(' '), '2,3,3', 'thrown on');
  c.pass(6, { weather: storm });
  ok(/blew it out|blown out/.test(c.shown.at(-1)), c.shown.at(-1));
  eq(c.keep.lit().filter((f) => f.i === 2).length, 0);
  c.pass(0.25, { weather: calm });
  ok(/^light it again/.test(c.use()), c.use());
  c.keep.use('KeyE');
  c.pass(6);
  eq(c.keep.lit().filter((f) => f.i === 2).length, 1);
  eq(c.keep.wood, 5, 'for nothing');
  c.keep.el.remove();
});

test('warm: R by a burning fire rests to dawn or dusk; you wake warm by embers', () => {
  let went = 0;
  const c = camp({ rest: { to: () => 'dawn', go: () => went++ } });
  eq(c.keep.use('KeyR'), true);
  c.pass(4);
  eq(went, 0, 'not without a fire');
  eyeing(c, 0, -58, 0, -60);
  ok(/rest until dawn/.test(c.use()), c.use());
  c.keep.heat = 0.5;
  c.keep.use('KeyR');
  const v = c.pass(1.4);
  ok(v.cold.dark > 0.8 && v.pace === 0 && c.keep.busy, 'eyes shut');
  c.pass(4);
  ok(went === 1 && !c.keep.busy && c.keep.heat > 0.95, `${went}, ${c.keep.heat}`);
  ok(/dawn/.test(c.shown.join()), c.shown.join());
  ok(c.keep.lit().every((f) => f.fuel < 90), 'the fire has burnt low');
  c.keep.el.remove();
});

test('warm: you can rest by a wreck that burns on its own too, looking at it, and it burns on', () => {
  const c = camp({ hearths: [{ x: 0, z: -60, wild: true }], rest: { to: () => 'dusk', go() {} } });
  c.walker.place(0, -57.6, Math.PI);
  c.pass(0.25);
  eq(c.use(), '', 'not with your back to it');
  c.walker.place(0, -57.6, 0);
  c.pass(0.25);
  eq(c.use(), 'rest until dusk');
  c.keep.use('KeyR');
  c.pass(6);
  eq(c.keep.lit().length, 1);
  eq(c.keep.lit()[0].fuel, Infinity);
  c.keep.el.remove();
});

test('warm: freezing, you pass out and wake by the nearest fire, facing it', () => {
  for (const still of [false, true]) {
    const c = camp({ still });
    c.keep.heat = 0.004;
    let dark = 0;
    let boots = 0;
    for (let i = 0; i < 44; i++) {
      const now = c.pass(0.25, { weather: storm });
      dark = Math.max(dark, now.cold.dark);
      if (now.boot) boots++;
    }
    ok(still ? !boots : boots > 12, `${boots / 4} s of booting up`);
    ok(dark > 0.99, 'the view goes dark');
    const { pos, yaw } = c.walker.pose;
    const d = Math.hypot(pos[0], pos[2] + 60);
    ok(d > 1.2 && d < 4, `${d.toFixed(1)} m from the fire`);
    ok((-Math.sin(yaw) * -pos[0] - Math.cos(yaw) * (-60 - pos[2])) / d > 0.95, 'facing it');
    ok(c.keep.heat > 0.4, `${c.keep.heat}`);
    ok(/wake/.test(c.shown.join()) && /camp/.test(c.shown.join()), c.shown.join());
    eq(c.pass(0.25).cold.dark, 0);
    eq(c.keep.busy, false);
    c.keep.el.remove();
  }
  const none = camp({ hearths: [] });
  none.keep.heat = 0.004;
  eq(none.pass(10, { weather: storm }).cold.dark, 0, 'no fire to wake by, no passing out');
  none.keep.el.remove();
});

test('warm: nothing happens while the clock stands or the mixer is open; the dev panel can hold you warm or freezing', () => {
  const c = camp();
  const h = c.keep.heat;
  c.pass(300, { idle: true });
  eq(c.keep.heat, h);
  const dev = createDevPanel(document, { weathers: WEATHERS });
  eq(dev.state.heat, null);
  dev.el.querySelector('[data-heat="freezing"]').click();
  ok(dev.state.heat > 0 && dev.state.heat < 0.2, `${dev.state.heat}`);
  c.pass(20, { hold: dev.state.heat, weather: storm });
  eq(c.keep.heat, dev.state.heat);
  dev.el.querySelector('[data-heat="live"]').click();
  eq(dev.state.heat, null);
  const breath = dev.el.querySelector('[data-breath]');
  breath.click();
  ok(dev.state.breath && breath.getAttribute('aria-pressed') === 'true', 'stamina without end');
  c.keep.el.remove();
});

test('dev: the numbers count frames, lost frames, milliseconds, and what is drawn over all of a frame', () => {
  const info = { autoReset: true, render: { calls: 0, triangles: 0 }, memory: { textures: 31, geometries: 220 }, programs: Array(17), reset() { info.render.calls = info.render.triangles = 0; } };
  const m = createMeter({ info, getContext: () => null });
  let now = 1000;
  let clock = 0;
  const run = (n, gap) => {
    for (let i = 0; i < n; i++) {
      now += gap;
      m.begin(now, (clock += 1));
      info.render.calls += 40, info.render.triangles += 1000;
      info.render.calls += 2;
      m.end((clock += 5));
    }
  };
  run(120, 1000 / 60);
  let q = m.read();
  ok(Math.abs(q.fps - 60) < 1 && q.lost === 0 && q.calls === 42 && q.triangles === 1000, JSON.stringify(q));
  ok(Math.abs(q.script - 5) < 0.01 && Math.abs(q.load - 30) < 1 && q.shaders === 17 && q.textures === 31, JSON.stringify(q));
  run(4, 50);
  q = m.read();
  ok(q.lost === 8 && q.worst === 50, `${q.lost} lost, ${q.worst} ms at worst`);
  m.stop();
  eq(info.autoReset, true, 'counted by three alone again');
  const dev = createDevPanel(document, { weathers: WEATHERS });
  dev.show(true);
  dev.numbers(q);
  ok(/fps/.test(dev.el.textContent) && /42/.test(dev.el.textContent), dev.el.querySelector('.term-dev__meter').textContent);
  ok(dev.counting && dev.corner.hidden, 'in the panel while it is open');
  dev.el.querySelector('[data-stay]').click();
  dev.show(false);
  ok(dev.counting && !dev.corner.hidden && /42/.test(dev.corner.textContent), 'and in the corner of the view when asked to stay');
});
