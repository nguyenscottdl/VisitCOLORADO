import { test, ok, eq, near } from './run.js';
import { WEATHERS, weatherAt, dayAt, outlook, clearedBy, seedOf, shelterAt, leeAt, describe } from '../../src/world/weather.js';
import { DAY } from '../../src/world/sky.js';

const FIELDS = { snow: 0.02, fog: 0.02, cloud: 0.02, light: 0.02, gust: 0.25, wind: 0.25, temp: 0.2, dir: 0.01 };

test('weather: the same time and seed give the same weather', () => {
  const seed = seedOf('epitaph');
  for (const s of [0, 17.5, 999, 123456.25]) eq(JSON.stringify(weatherAt(s, seed)), JSON.stringify(weatherAt(s, seed)));
});

test('weather: it never jumps', () => {
  const seed = seedOf('epitaph');
  let prev = weatherAt(1.7e9, seed);
  for (let i = 1; i <= 3 * 3600 * 2; i++) {
    const w = weatherAt(1.7e9 + i / 2, seed);
    for (const [k, max] of Object.entries(FIELDS)) {
      const d = Math.abs(w[k] - prev[k]);
      if (d > max) ok(false, `${k} jumped ${d.toFixed(4)} at ${i / 2} s (${prev[k]} → ${w[k]})`);
    }
    prev = w;
  }
});

const days = (seed, n = 400) => Array.from({ length: n }, (_, k) => ({ ...dayAt(k * DAY + 1, seed), at: (hour) => weatherAt((k + hour / 24) * DAY, seed) }));

test('weather: clear days have no cloud, snow or wind', () => {
  const clear = days(7).filter((d) => d.sky === 'clear');
  ok(clear.length > 60, `${clear.length} of 400`);
  for (const d of clear) {
    const w = d.at(12);
    ok(w.cloud < 0.05 && w.snow < 0.01 && w.wind < 1, `cloud ${w.cloud}, snow ${w.snow}, wind ${w.wind}`);
  }
});

test('weather: covered days are colder and only they can storm', () => {
  const all = days(7);
  const mean = (l) => l.reduce((s, d) => s + d.at(12).temp, 0) / l.length;
  const covered = all.filter((d) => d.sky === 'covered');
  ok(mean(covered) < mean(all.filter((d) => d.sky !== 'covered')) - 2, 'chillier');
  const stormy = covered.filter((d) => d.storm);
  ok(stormy.length > 0.2 * covered.length && stormy.length < 0.7 * covered.length, `${stormy.length} of ${covered.length}`);
  ok(all.every((d) => !d.storm || d.sky === 'covered'));
  for (const d of stormy) ok(d.at(d.storm.at * 24).wind > 11 && d.at(d.storm.at * 24).snow > 0.7, `wind ${d.at(d.storm.at * 24).wind}`);
  for (const d of all.filter((q) => !q.storm)) ok(Math.max(...[3, 9, 12, 15, 21].map((h) => d.at(h).wind)) < 9);
});

test('weather: a warmer day brings mist at dawn and dusk', () => {
  const all = days(7);
  const warmer = all.filter((d) => d.rise > 3 && !d.storm);
  ok(warmer.length > 15, `${warmer.length}`);
  for (const d of warmer) for (const h of [7, 17]) ok(d.at(h).fog > 0.6 && d.at(h).fog > d.at(12).fog + 0.2, `${h}: ${d.at(h).fog}, noon ${d.at(12).fog}`);
  for (const d of all.filter((q) => q.rise < 0 && q.sky === 'clear')) ok(d.at(7).fog < 0.3);
});

test('weather: nights are colder than days, and days differ', () => {
  const all = days(7, 60);
  for (const d of all.filter((q) => !q.storm)) ok(d.at(3).temp < d.at(14).temp, `${d.at(3).temp} at night, ${d.at(14).temp} by day`);
  ok(new Set(all.map((d) => Math.round(d.at(12).temp))).size > 7);
});

test('weather: the outlook tells of today and tomorrow', () => {
  const all = days(7, 80);
  all.slice(0, -1).forEach((d, k) => {
    const o = outlook(k * DAY + 5, 7);
    eq(/clear/.test(o.today), d.sky === 'clear', o.today);
    eq(/storm/.test(o.today), Boolean(d.storm), o.today);
    eq(/warmer/.test(o.tomorrow), all[k + 1].rise > 1, o.tomorrow);
  });
});

test('weather: a strong magnetic event clears at least half the sky', () => {
  const w = { ...WEATHERS.find((q) => q.name === 'storm'), gust: 0.5, dir: 0 };
  const c = clearedBy(w, { aurora: 1, surge: 0, flash: 0 });
  ok(c.cloud <= 0.5 * w.cloud && c.fog <= 0.5 * w.fog && c.snow <= 0.5 * w.snow, JSON.stringify(c));
  eq(JSON.stringify(clearedBy(w, { aurora: 0.3 })), JSON.stringify(w), 'a faint one does not');
});

test('weather: seeds differ', () => {
  const a = [];
  const b = [];
  for (let s = 0; s < 3600; s += 60) {
    a.push(weatherAt(s, seedOf('epitaph')).name);
    b.push(weatherAt(s, seedOf('holy-diver')).name);
  }
  ok(a.join() !== b.join(), 'two servers share the same sky for an hour');
  ok(seedOf('epitaph') !== seedOf('Epitaph ') && seedOf('a') !== seedOf('b'));
});

test('weather: values stay in range', () => {
  const seed = seedOf('made-in-heaven');
  for (let s = 0; s < 7200; s += 3.3) {
    const w = weatherAt(s, seed);
    for (const k of ['snow', 'fog', 'gust', 'light']) ok(w[k] >= 0 && w[k] <= 1, `${k} ${w[k]}`);
    ok(w.wind >= 0 && w.wind <= 25, `wind ${w.wind}`);
    ok(w.temp < -25 && w.temp > -60, `temp ${w.temp}`);
    ok(WEATHERS.some((x) => x.name === w.name), w.name);
  }
});

test('weather: the lee of a block is sheltered, smoothly', () => {
  const blocks = [{ x: 0, z: 0, w: 20, d: 20, h: 20 }];
  // wind from the north (−z) blows towards +z
  near(shelterAt(0, 20, 0, blocks), 0.35, 0.02, 'just behind');
  eq(shelterAt(0, -30, 0, blocks), 1, 'upwind');
  eq(shelterAt(0, 120, 0, blocks), 1, 'far downwind');
  eq(shelterAt(60, 20, 0, blocks), 1, 'off to the side');
  near(shelterAt(-20, 0, Math.PI / 2, blocks), 0.35, 0.02, 'an east wind blows west: the lee is the west side');
  eq(shelterAt(20, 0, Math.PI / 2, blocks), 1, 'and the east side takes the wind');
  let prev = shelterAt(0, -40, 0, blocks);
  for (let z = -40; z <= 120; z += 0.25) {
    const s = shelterAt(0, z, 0, blocks);
    ok(Math.abs(s - prev) < 0.1, `jump at z ${z}: ${prev} → ${s}`);
    prev = s;
  }
});

test('weather: describe', () => {
  eq(describe({ temp: -41.2, wind: 13.6, dir: (7 * Math.PI) / 4, snow: 0.8 }), '−41 °C · wind 14 m/s NW · heavy snow');
  eq(describe({ temp: -34, wind: 2, dir: 0, snow: 0.15 }), '−34 °C · wind 2 m/s N · flurries');
  eq(describe({ temp: -47, wind: 20, dir: Math.PI + 2 * Math.PI, snow: 1 }), '−47 °C · wind 20 m/s S · whiteout');
});

test('weather: the lab roof muffles the wind', () => {
  ok(shelterAt(-95, -110, 0, []) <= 0.2, `inside: ${shelterAt(-95, -110, 0, [])}`);
  eq(shelterAt(-95, -140, 0, []), 1, 'outside');
});

test('weather: a bank or a rise upwind keeps the wind off, one downwind does not', () => {
  const land = { height: (x, z) => (z < -5 ? 4 : 0) };
  ok(leeAt(land, 0, 0, 0) < 0.5, `under it ${leeAt(land, 0, 0, 0)}`);
  eq(leeAt(land, 0, 0, Math.PI), 1, 'the wind from the other side');
  eq(leeAt(land, 0, 60, 0), 1, 'far off');
  eq(leeAt({ height: () => 0 }, 0, 0, 0), 1, 'flat');
});
