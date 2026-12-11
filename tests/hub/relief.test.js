import { test, ok, eq } from './run.js';
import { GRID, fallbackElevation, cellKm } from '../../src/hub/relief.js';
import { REGION } from '../../src/hub/geo.js';

const at = (e, lat, lon) => e[Math.round((REGION.lat1 - lat) / 0.012) * GRID.cols + Math.round((lon - REGION.lon0) / 0.012)];

const ask = (msg) => new Promise((resolve, reject) => {
  const w = new Worker(new URL('../../src/hub/terrain.worker.js', import.meta.url), { type: 'module' });
  w.onmessage = (e) => { w.terminate(); resolve(e.data); };
  w.onerror = (e) => { w.terminate(); reject(new Error(e.message || 'worker error')); };
  w.postMessage(msg);
});

test('grid covers REGION at 0.012°', () => {
  eq(GRID.cols, 625);
  eq(GRID.rows, 367);
  ok(cellKm(39) > 1.1 && cellKm(39) < 1.25, `${cellKm(39)}`);
});

test('fallback puts the range where it is', () => {
  const e = fallbackElevation(REGION, GRID.cols, GRID.rows);
  ok(at(e, 40.255, -105.615) > at(e, 39.739, -104.99) + 1500, 'Longs over Denver');
  ok(at(e, 38.841, -105.044) > at(e, 38.834, -104.821) + 1000, 'Pikes over Springs'); // real gap ~2,460 m
  ok(at(e, 39.0, -102.2) < 1500, 'eastern plains low');
});

test('worker answers with a relief even offline', async () => {
  const d = await ask({ cols: GRID.cols, rows: GRID.rows, offline: true });
  eq(d.elev.length, GRID.cols * GRID.rows);
  eq(d.acc.length, d.elev.length);
  eq(d.real, false);
  ok(at(d.elev, 40.255, -105.615) > 3000, 'fallback relief came back');
});

test('progressive mode sends the fallback first, then the real grid', async () => {
  const got = await new Promise((resolve, reject) => {
    const w = new Worker(new URL('../../src/hub/terrain.worker.js', import.meta.url), { type: 'module' });
    const seen = [];
    w.onmessage = (e) => { seen.push(e.data.real); if (e.data.real || e.data.done) { w.terminate(); resolve(seen); } };
    w.onerror = (e) => { w.terminate(); reject(new Error(e.message || 'worker error')); };
    w.postMessage({ cols: GRID.cols, rows: GRID.rows, progressive: true });
  });
  eq(got.join(), 'false,true');
});

test('real tiles put Denver at about a mile and the peaks high', async () => {
  const d = await ask({ cols: GRID.cols, rows: GRID.rows });
  eq(d.real, true, 'tiles loaded');
  const denver = at(d.elev, 39.739, -104.99);
  ok(denver > 1500 && denver < 1750, `Denver ${Math.round(denver)} m`);
  ok(at(d.elev, 38.841, -105.044) > 3700, `Pikes ${Math.round(at(d.elev, 38.841, -105.044))} m`);
  ok(at(d.elev, 39.0, -102.2) < 1500, 'eastern plains');
  let max = 0;
  for (const v of d.acc) if (v > max) max = v;
  ok(max > 2000, `a big river drains ${Math.round(max)} cells`);
});
