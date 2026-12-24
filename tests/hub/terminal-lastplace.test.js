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
