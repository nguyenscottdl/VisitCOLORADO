import { test, ok, eq } from './run.js';
import { createKeepWarm } from '../../src/terminal/keepwarm.js';
import { createDevPanel } from '../../src/terminal/devpanel.js';
import { createWalker } from '../../src/world/walk.js';
import { WEATHERS } from '../../src/world/weather.js';

const calm = { ...WEATHERS[0], gust: 0, dir: 0 };
const storm = { ...WEATHERS.find((w) => w.name === 'storm'), gust: 1, dir: 0 };
// flat open snow with a lit fire at (0, -60), a dead one at (40, 0), one pit and a stack of wood at (6, 0)
function camp({ rest = undefined, hearths = [{ x: 0, z: -60 }, { x: 40, z: 0, out: true }, { x: 0, z: 0, pit: true }], still = false } = {}) {
  const calls = [];
  const [heard, shown] = [[], []];
  const town = { hearths, wood: [{ x: 6, z: 0 }], fire: (i, level, to) => calls.push([i, level, to]) };
  const walker = createWalker({ x: 0, z: 0 });
  const keep = createKeepWarm(document, { say: (t) => heard.push(t), show: (t) => shown.push(t), placeAt: () => ({ name: 'the camp' }), still, rest });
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
  return { keep, walker, pass, calls, heard, shown, use: () => text('.term-use'), readout: () => `${keep.now.word} ${Math.round(keep.now.feels)} °C ${keep.now.wood} sticks` };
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
  c.walker.place(5.4, 0);
  c.pass(0.25);
  ok(/^E.*sticks/.test(c.use()), c.use());
  c.keep.use('KeyE');
  c.pass(0.25);
  eq(c.keep.wood, 8);
  ok(/8 sticks/.test(c.readout()), c.readout());
  c.walker.place(38.2, 0);
  c.pass(0.25);
  ok(/^E.*light/.test(c.use()), c.use());
  c.keep.use('KeyE');
  c.pass(6);
  eq(c.keep.wood, 6);
  ok(c.calls.some(([i, level]) => i === 1 && level > 0.8), 'it burns');
  ok(/^E.*add wood.*min/.test(c.use()), c.use());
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

test('warm: R by a burning fire rests to dawn or dusk; you wake warm by embers', () => {
  let went = 0;
  const c = camp({ rest: { to: () => 'dawn', go: () => went++ } });
  eq(c.keep.use('KeyR'), true);
  c.pass(4);
  eq(went, 0, 'not without a fire');
  c.walker.place(0, -57.6);
  c.pass(0.25);
  ok(/R.*rest until dawn/.test(c.use()), c.use());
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
  c.keep.el.remove();
});
