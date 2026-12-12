import { test, ok, eq } from './run.js';
import { ROCKS, rocksFor, debrisAt } from '../../src/terminal/debris.js';
import { eraAt } from '../../src/terminal/eras.js';

const R = 4.4;
const len = (p) => Math.hypot(...p);

test('debris: 2000 rocks, 1200 on small screens', () => {
  eq(ROCKS, 2000);
  eq(rocksFor(1280, 800), 2000);
  eq(rocksFor(375, 812), 1200);
});

test('debris: hidden before the burst, outside the planet after', () => {
  const before = eraAt(1.3);
  const rest = eraAt(2);
  for (let i = 0; i < ROCKS; i++) {
    eq(debrisAt(i, before, 0).scale, 0, `rock ${i} before`);
    const d = debrisAt(i, rest, 0);
    ok(d.scale > 0 && len(d.pos) > R, `rock ${i} at ${len(d.pos)}`);
  }
});

test('debris: the burst starts inside the planet', () => {
  const e = eraAt(1.43);
  let inside = 0;
  for (let i = 0; i < ROCKS; i++) if (len(debrisAt(i, e, 0).pos) < R) inside++;
  ok(inside > ROCKS * 0.5, `inside ${inside}`);
});

test('debris: at rest it stays within 1.1..2.8 × R for 60 s', () => {
  const e = eraAt(2);
  for (let i = 0; i < ROCKS; i += 7)
    for (let t = 0; t <= 60; t += 0.5) {
      const r = len(debrisAt(i, e, t).pos) / R;
      ok(r >= 1.1 && r <= 2.8, `rock ${i} at ${t}s: ${r}`);
    }
});

test('debris: feeding pulls every rock in and gone by Present', () => {
  for (let i = 0; i < ROCKS; i += 5) {
    let prev = Infinity;
    for (let s = 2; s <= 3.0001; s += 0.01) {
      const r = len(debrisAt(i, eraAt(s), 3).pos);
      ok(r <= prev + 1e-9, `rock ${i} grew at s=${s.toFixed(2)}: ${prev} → ${r}`);
      prev = r;
    }
    eq(debrisAt(i, eraAt(3), 3).scale, 0, `rock ${i} at Present`);
  }
});

test('debris: a few big chunks among small rocks', () => {
  const e = eraAt(2);
  const sizes = Array.from({ length: ROCKS }, (_, i) => debrisAt(i, e, 0).scale);
  eq(sizes.filter((s) => s >= 0.5).length, 12);
  ok(sizes.every((s) => s >= 0.03 && s <= 0.9), 'in range');
  ok(sizes.filter((s) => s < 0.15).length > ROCKS * 0.5, 'mostly small');
});
