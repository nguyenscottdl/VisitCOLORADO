import { test, ok, eq } from './run.js';
import { createLastPlace } from '../../src/terminal/lastplace.js';

const box = (first = {}) => {
  const m = new Map(Object.entries(first));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), keys: () => [...m.keys()] };
};

test('last place: each player comes back to where they left', () => {
  const b = box();
  const p = createLastPlace(b);
  eq(p.load('n'), null);
  p.save('n', { x: 12.345, z: -40, yaw: 1, pitch: -0.1 });
  p.save('v', { x: 1, z: 2, yaw: 0, pitch: 0, below: true });
  const again = createLastPlace(b);
  ok(Math.abs(again.load('n').x - 12.35) < 0.02 && again.load('n').z === -40 && !again.load('n').below);
  eq(again.load('v').below, true);
  ok(b.keys().every((k) => !k.startsWith('rm-')), b.keys().join());
});

test('last place: rubbish, no player or a shut store mean none', () => {
  eq(createLastPlace(box({ 'vc-copper9': '{"n":{"x":"a","z":2}}' })).load('n'), null);
  eq(createLastPlace(box({ 'vc-copper9': 'nope' })).load('n'), null);
  const shut = createLastPlace({ getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } });
  shut.save('n', { x: 1, z: 2, yaw: 0, pitch: 0 });
  eq(shut.load('n'), null);
  eq(createLastPlace(box()).load(null), null);
});

test('last place: days are counted from your first landing, and the hours you rested are kept', () => {
  const b = box();
  const p = createLastPlace(b);
  eq(p.day('n', 100), 1);
  eq(p.day('n', 103), 4);
  eq(p.day('v', 103), 1);
  eq(p.rested('n'), 0);
  p.rest('n', 300);
  p.rest('n', 60);
  eq(createLastPlace(b).rested('n'), 360);
  eq(p.day('n', 100), 1);
  eq(p.day('n', 90), 1, 'a clock put back starts the count again');
  eq(p.day(null, 5), 1);
});

test('last place: the map of the caves is kept once you have it', () => {
  const b = box();
  eq(createLastPlace(b).chart('n'), false);
  createLastPlace(b).keepChart('n');
  eq(createLastPlace(b).chart('n'), true);
  eq(createLastPlace(b).chart('v'), false);
  eq(createLastPlace(b).chart(null), false);
});

test('last place: each place tells you its Japanese name once', () => {
  const s = box();
  const a = createLastPlace(s);
  eq(a.told('ann').length, 0);
  a.keepTold('ann', 'Ridge chapel');
  a.keepTold('ann', 'Ridge chapel');
  a.keepTold('ann', 'Stacks');
  eq(createLastPlace(s).told('ann').join(), 'Ridge chapel,Stacks');
  eq(a.told('bob').length, 0, 'bob has yet to hear it');
  eq(a.told(null).length, 0);
});

test('last place: up at the manor, on which floor', () => {
  const kept = {};
  const p = createLastPlace({ getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) });
  p.save('ann', { x: 5, z: -20, yaw: 1, pitch: 0, feet: 15.2, manor: true });
  ok(p.load('ann').manor && p.load('ann').feet === 15.2, JSON.stringify(p.load('ann')));
  p.save('ann', { x: 5, z: -20, yaw: 1, pitch: 0 });
  ok(!p.load('ann').manor, 'and not when you are not');
});

test('last place: which floor of the tower you stood on', () => {
  const kept = createLastPlace(box());
  kept.save('a', { x: 1, z: 2, yaw: 0, pitch: 0, feet: 27.456 });
  eq(kept.load('a').feet, 27.46);
  kept.save('a', { x: 1, z: 2, yaw: 0, pitch: 0 });
  eq(kept.load('a').feet, undefined);
});
