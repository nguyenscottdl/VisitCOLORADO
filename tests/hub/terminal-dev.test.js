import { test, ok, eq, near } from './run.js';
import { createDevPanel } from '../../src/terminal/devpanel.js';
import { stops, GROUPS } from '../../src/terminal/stops.js';
import { createWalker, WALK } from '../../src/world/walk.js';
import { loadLand } from '../../src/world/land.js';

const land = loadLand('/Assets/World/land/');
const panel = (o) => createDevPanel(document, { weathers: [{ name: 'clear' }, { name: 'whiteout' }], ...o });

test('dev: its pages are shut one behind another, and the one you chose stays', () => {
  const p = panel();
  p.show(true);
  const pages = () => [...p.el.querySelectorAll('[data-page]')].filter((q) => !q.hidden).map((q) => q.dataset.page);
  const tabs = [...p.el.querySelectorAll('[data-tab]')];
  eq(tabs.map((q) => q.dataset.tab).join(), 'you,sky,go,numbers');
  eq(pages().join(), 'you');
  tabs[2].click();
  eq(pages().join(), 'go');
  eq(tabs.map((q) => q.getAttribute('aria-selected')).join(), 'false,false,true,false');
  p.show(false);
  p.show(true);
  eq(pages().join(), 'go');
  ok(p.el.querySelector('[data-page="sky"] [data-weather="clear"]') && p.el.querySelector('[data-page="you"] [data-heat="warm"]'), 'each thing on its own page');
});

test('dev: the places are in groups, and it takes you there and back', () => {
  let went = null;
  const p = panel({ go: (id) => (went = id) });
  p.places([{ id: 'a', name: 'gate', group: 'the gate' }, { id: 'b', name: 'lake', group: 'the lake' }, { id: 'c', name: 'lift', group: 'the gate' }]);
  const groups = [...p.el.querySelectorAll('[data-group]')];
  eq(groups.map((g) => `${g.dataset.group}: ${[...g.querySelectorAll('[data-go]')].map((b) => b.textContent)}`).join('; '), 'the gate: gate,lift; the lake: lake');
  p.el.querySelector('[data-go="c"]').click();
  eq(went, 'c');
  p.el.querySelector('[data-back]').click();
  eq(went, 'back');
});

test('dev: a clean view hides the readouts, and the spot you stand at can be copied', () => {
  let told = null;
  const p = panel({ copy: (text) => (told = text) });
  p.at({ pos: [1.23, 4.5, -6.78], yaw: 0 });
  p.el.querySelector('[data-copy]').click();
  ok(/1\.2/.test(told) && /-6\.8/.test(told), told);
  p.el.querySelector('[data-clean]').click();
  ok(p.state.clean && p.el.querySelector('[data-clean]').getAttribute('aria-pressed') === 'true');
});

test('dev: noclip is a switch, and so is how fast it goes', () => {
  const p = panel();
  const b = p.el.querySelector('[data-fly]');
  b.click();
  ok(p.state.fly && b.getAttribute('aria-pressed') === 'true', 'on');
  p.fly(false);
  ok(!p.state.fly && b.getAttribute('aria-pressed') === 'false', 'off by its key');
  p.el.querySelector('[data-pace="4"]').click();
  eq(p.state.pace, 4);
});

test('dev: every place has a group and firm ground, all round the map', async () => {
  const all = stops(await land);
  ok(all.length >= 24, `${all.length} places`);
  ok(new Set(all.map((s) => s.id)).size === all.length, 'none twice');
  for (const s of all) ok(GROUPS.includes(s.group), `${s.name}: ${s.group}`);
  for (const id of ['landing', 'gate', 'stacks', 'monolith', 'tower-foot', 'lab-back', 'churchyard']) ok(all.some((s) => s.id === id), id);
});

test('noclip: you go where you look, through walls and off the ground, and land on your feet', async () => {
  const L = await land;
  const wall = { x: 0, z: 54, w: 12, d: 0.6, yaw: 0 };
  const w = createWalker({ land: L, plan: { blocks: [wall], rubble: [] }, x: 0, z: 60, yaw: 0, pitch: 0 });
  const go = (s, o) => { for (let t = 0; t < s; t += 1 / 60) w.step(1 / 60, o); return w.pose; };
  ok(go(6, { fwd: 1 }).pos[2] > 54.4, 'the wall stops you on foot');
  const from = w.pose.pos[1];
  ok(go(1, { fwd: 1, fly: true }).pos[2] < 53, 'but not without clipping');
  ok(go(1, { up: 1, fly: true }).pos[1] > from + 5, 'up');
  eq(w.pose.steps.length, 0);
  const slow = Math.abs(w.pose.pos[2] - go(1, { fwd: 1, fly: true }).pos[2]);
  const fast = Math.abs(w.pose.pos[2] - go(1, { fwd: 1, fly: true, swift: 4 }).pos[2]);
  ok(fast > 2.5 * slow, `${slow.toFixed(1)} m/s, then ${fast.toFixed(1)}`);
  w.look(0, -200);
  const high = w.pose.pos[1];
  ok(go(0.5, { fwd: 1, fly: true }).pos[1] > high + 2, 'looking up, forward is up');
  const p = go(0.5, {});
  near(p.pos[1], L.height(p.pos[0], p.pos[2]) + WALK.eye, 0.2, 'feet down again');
});
