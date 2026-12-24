import { test, ok, eq, near } from './run.js';
import { skyAt, dayTime, emAt, DAY, NOON, SUN_R, BODY_R } from '../../src/world/sky.js';

const BAKED = [0.431897652383141, 0.3909073659301114, 0.81280738747105];
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

test('sky: the clock gives the time of day', () => {
  near(dayTime(3 * DAY + DAY / 2), NOON, 1e-9);
  near(dayTime(-DAY / 4), 0.75, 1e-9);
  eq(DAY, 24 * 60);
});

test('sky: the noon sun stands where the land was baked, dim and green', () => {
  const s = skyAt(NOON, { noon: BAKED });
  near(dot(s.sun, BAKED), 1, 1e-6);
  eq(s.baked, 1);
  ok(s.sunCol[1] > s.sunCol[0] && s.sunCol[1] > s.sunCol[2], `green: ${s.sunCol}`);
  ok(s.sunI > 0.2 && s.sunI <= 0.45, `dim: ${s.sunI}`);
});

test('sky: at night the sun is down and the big body lights the land', () => {
  const s = skyAt(0, { noon: BAKED });
  ok(s.sun[1] < -0.3, `sun below: ${s.sun[1]}`);
  eq(s.sunI, 0);
  eq(s.baked, 0);
  ok(s.body[1] > 0.4 && s.bodyI > 0.04, `body up and lighting: ${s.body[1]}, ${s.bodyI}`);
  ok(s.stars > 0.9, `stars: ${s.stars}`);
  ok(BODY_R > 6 * SUN_R, 'the body is far bigger than the sun');
  ok(lum(s.fog) < 0.3 * lum(skyAt(NOON).fog), `night air darker: ${lum(s.fog)} vs ${lum(skyAt(NOON).fog)}`);
});

test('sky: the day is short and moody, and the light never jumps', () => {
  let up = 0;
  let prev = skyAt(0);
  for (let i = 1; i <= 1000; i++) {
    const s = skyAt(i / 1000);
    if (s.sun[1] > 0) up++;
    ok(Math.abs(s.sunI - prev.sunI) < 0.01 && Math.abs(s.bodyI - prev.bodyI) < 0.01 && Math.abs(lum(s.fog) - lum(prev.fog)) < 0.01, `jump at ${i / 1000}`);
    prev = s;
  }
  ok(up > 350 && up < 470, `sun up for ${up / 10} % of the day`);
  ok(lum(skyAt(NOON).fog) < 0.45, `grey noon air: ${lum(skyAt(NOON).fog)}`);
});

test('sky: both bodies cast green light', () => {
  const s = skyAt(0);
  ok(s.bodyCol[1] > s.bodyCol[0] && s.bodyCol[1] > s.bodyCol[2], `body: ${s.bodyCol}`);
  ok(s.bodyI > 0.06, `the body lights hard: ${s.bodyI}`);
});

test('sky: electromagnetic weather comes and goes on the clock', () => {
  let quiet = 0;
  let lit = 0;
  let prev = emAt(0).aurora;
  for (let s = 1; s <= DAY * 6; s++) {
    const e = emAt(s);
    if (e.aurora < 0.05) quiet++;
    if (e.aurora > 0.5) lit++;
    ok(Math.abs(e.aurora - prev) < 0.03, `aurora jumps at ${s}`);
    ok(e.flash === 0 || e.aurora > 0.2, `a flash without an aurora at ${s}`);
    prev = e.aurora;
  }
  const n = DAY * 6;
  ok(quiet > 0.25 * n && quiet < 0.7 * n, `quiet ${((100 * quiet) / n).toFixed(0)} %`);
  ok(lit > 0.15 * n && lit < 0.55 * n, `active ${((100 * lit) / n).toFixed(0)} %`);
  eq(JSON.stringify(emAt(777.7)), JSON.stringify(emAt(777.7)));
});

test('sky: in a storm, surges swell and flashes flicker briefly', () => {
  let flashes = 0;
  let run = 0;
  let longest = 0;
  let surged = 0;
  for (let s = 0; s < 600; s += 0.02) {
    const e = emAt(s, { level: 1 });
    if (e.surge > 0.5) surged++;
    if (e.flash > 0.1) run++;
    else if (run) {
      flashes++;
      longest = Math.max(longest, run * 0.02);
      run = 0;
    }
  }
  ok(flashes >= 8, `${flashes} flashes in ten minutes`);
  ok(longest <= 0.3, `the longest lasts ${longest.toFixed(2)} s`);
  ok(surged * 0.02 > 60, `surging ${(surged * 0.02).toFixed(0)} s`);
  const q = emAt(300, { level: 0 });
  eq(q.aurora + q.surge + q.flash, 0);
});

test('sky: surges come irregularly, short and long at uneven gaps, from a seed', () => {
  const runs = [];
  const gaps = [];
  let on = 0;
  let off = 0;
  for (let s = 0; s < 3600; s += 0.1) {
    if (emAt(s, { level: 1 }).surge > 0.3) {
      if (off && runs.length) gaps.push(off * 0.1);
      on++;
      off = 0;
    } else {
      if (on) runs.push(on * 0.1);
      on = 0;
      off++;
    }
  }
  const f = (a) => `${Math.min(...a).toFixed(1)}..${Math.max(...a).toFixed(1)} s`;
  ok(Math.min(...runs) < 6 && Math.max(...runs) > 25, `surges last ${f(runs)}`);
  ok(Math.min(...gaps) < 8 && Math.max(...gaps) > 60, `gaps of ${f(gaps)}`);
  const sig = (seed) => Array.from({ length: 90 }, (_, i) => emAt(i * 20, { level: 1, seed }).surge.toFixed(2)).join();
  ok(sig(1) !== sig(2), 'two seeds, one sky');
  ok(emAt(5000).phase !== emAt(5010).phase, 'the curtains move with the clock');
});

test('sky: the air is green-blue cyan, day, dusk and night', () => {
  for (const t of [0, 0.3, 0.5, 0.72]) {
    const s = skyAt(t);
    for (const [name, c] of [['air', s.fog], ['zenith', s.zenith], ['sky light', s.hemiSky]])
      ok(c[1] > 1.2 * c[0] && c[2] > 1.2 * c[0] && Math.abs(c[1] - c[2]) < 0.25 * c[1], `${name} at ${t}: ${c.map((v) => v.toFixed(3))}`);
  }
});
