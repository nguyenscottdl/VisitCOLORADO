import { test, ok, eq } from './run.js';
import { fetchMorrison, weatherLine } from '../../src/redrocks/weather.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const reply = { current: { temperature_2m: 28.4, weather_code: 3 }, daily: { sunset: ['2026-12-17T16:38'] } };
const okFetch = (counter) => async () => {
  if (counter) counter.n++;
  return { ok: true, json: async () => reply };
};

test('reads temperature, condition and sunset', async () => {
  const w = await fetchMorrison({ fetchImpl: okFetch(), storage: memory(), now: 1e12 });
  eq(w.tempF, 28.4, 'tempF');
  eq(w.code, 3, 'code');
  eq(w.sunset, '16:38', 'sunset');
});

test('a failed fetch gives null, and the line stays plain', async () => {
  const w = await fetchMorrison({ fetchImpl: async () => Promise.reject(new Error('offline')), storage: memory(), now: 1e12 });
  eq(w, null);
  eq(weatherLine(null), 'Morrison · 6,450 ft');
});

test('a reply without numbers gives null', async () => {
  const fetchImpl = async () => ({ ok: true, json: async () => ({ current: {}, daily: {} }) });
  eq(await fetchMorrison({ fetchImpl, storage: memory(), now: 1e12 }), null);
});

test('the line has no placeholders', () => {
  const line = weatherLine({ tempF: 28.4, code: 3, sunset: '16:38' });
  ok(/^Morrison · 28°F · .+ · sunset 16:38$/.test(line), line);
  ok(!/--|NaN|undefined/.test(line), line);
});

test('the cache is used within 15 minutes', async () => {
  const counter = { n: 0 };
  const storage = memory();
  await fetchMorrison({ fetchImpl: okFetch(counter), storage, now: 1e12 });
  const again = await fetchMorrison({ fetchImpl: okFetch(counter), storage, now: 1e12 + 10 * 60 * 1000 });
  eq(counter.n, 1, 'fetches');
  eq(again.tempF, 28.4, 'cached tempF');
  await fetchMorrison({ fetchImpl: okFetch(counter), storage, now: 1e12 + 16 * 60 * 1000 });
  eq(counter.n, 2, 'fetches after 16 minutes');
});
