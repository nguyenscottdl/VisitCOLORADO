import { test, ok, eq, near } from './run.js';
import { createMap } from '../../src/hub/map.js';
import { fallbackElevation, GRID, STEP } from '../../src/hub/relief.js';
import { REGION } from '../../src/hub/geo.js';
import { C } from '../../src/ascii/palettes.js';

const terrain = (acc) => ({
  elev: fallbackElevation(REGION, GRID.cols, GRID.rows),
  acc: acc || new Float32Array(GRID.cols * GRID.rows).fill(1),
  ...GRID,
  real: false,
});
const fresh = (W = 1280, H = 800) => {
  const m = createMap(document.createElement('canvas'));
  m.resize(W, H);
  return m;
};
/* A map with terrain and a look, fully painted. */
async function painted(look = { theme: 'day', season: 'summer' }, W = 1280, H = 800, acc) {
  const m = fresh(W, H);
  m.setTerrain(terrain(acc));
  m.setLook(look);
  await m.whenPainted();
  return m;
}

/* The longest the page went without running a timer while `during` ran. */
async function longestStall(during) {
  let max = 0, last = performance.now(), on = true;
  const tick = () => {
    const n = performance.now();
    max = Math.max(max, n - last);
    last = n;
    if (on) setTimeout(tick, 0);
  };
  setTimeout(tick, 0);
  await during();
  on = false;
  return max;
}

/* A cheap fingerprint of a canvas: sums of a 64-point grid of pixels. */
function print(cv) {
  const g = cv.getContext('2d');
  let s = 0;
  for (let y = 1; y <= 8; y++) {
    for (let x = 1; x <= 8; x++) {
      const d = g.getImageData(Math.floor((x * cv.width) / 9), Math.floor((y * cv.height) / 9), 1, 1).data;
      s = (s * 31 + d[0] * 3 + d[1] * 5 + d[2] * 7) % 1e9;
    }
  }
  return s;
}

test('finer cells: 5 px on desktop, 4.5 px on phones, within the cap', () => {
  const desk = fresh(1280, 800);
  eq(desk.fs, 5, 'desktop font');
  ok(desk.cols * desk.rows >= 45000, `1280: ${desk.cols}×${desk.rows}`);
  const phone = fresh(375, 812);
  eq(phone.fs, 4.5, 'phone font');
  ok(phone.cols * phone.rows >= 15000, `375: ${phone.cols}×${phone.rows}`);
  const big = fresh(1920, 1080);
  ok(big.cols * big.rows <= 120000, `1920: ${big.cols}×${big.rows}`);
  for (const m of [desk, phone, big]) ok(m.ch >= 6 && m.cw > 2, `cell ${m.cw}×${m.ch}`);
});

test('places land on their screen spots', () => {
  const m = fresh();
  const [x, y] = m.toPx(39.739, -104.99);
  near(x, m.view.x(-104.99), 0.5);
  near(y, m.view.y(39.739), 0.5);
});

test('a season change never stalls the page over 50 ms and swaps within 1 s', async () => {
  const m = await painted();
  const t = performance.now();
  const stall = await longestStall(async () => {
    m.setLook({ theme: 'night', season: 'autumn' });
    await m.whenPainted();
  });
  const total = performance.now() - t;
  ok(stall < 50, `longest stall ${Math.round(stall)} ms`);
  ok(total < 1000, `swapped after ${Math.round(total)} ms`);
});

test('the old map stays until the swap', async () => {
  const m = await painted();
  const before = print(m.base);
  m.setLook({ theme: 'night', season: 'summer' });
  eq(print(m.base), before, 'unchanged right after setLook');
  await m.whenPainted();
  ok(print(m.base) !== before, 'repainted after the swap');
});

test('fast look changes end on the last one', async () => {
  const m = await painted();
  let swaps = 0;
  m.onPainted(() => swaps++);
  for (const season of ['summer', 'autumn', 'winter', 'spring']) m.setLook({ theme: 'day', season });
  await m.whenPainted();
  const n = swaps;
  ok(n >= 1 && n <= 2, `${n} swaps`);
  const ref = await painted({ theme: 'day', season: 'spring' });
  eq(print(m.base), print(ref.base), 'painted as spring');
  await new Promise((r) => setTimeout(r, 300));
  eq(swaps, n, 'no stale swap afterwards');
});

test('resize during a rebuild ends at the new size', async () => {
  const m = await painted();
  m.setLook({ theme: 'night', season: 'winter' });
  m.resize(900, 600);
  await m.whenPainted();
  eq(m.base.width, Math.round(900 * m.dpr), 'base width');
  eq(m.cols, Math.ceil(900 / m.cw), 'columns');
});

test('every cell gets a bucket once terrain and look are set', async () => {
  const m = await painted();
  let empty = 0;
  for (let r = 0; r < m.rows; r++) for (let c = 0; c < m.cols; c++) if (!m.at(c, r).fg) empty++;
  eq(empty, 0);
});

test('a one-cell-wide river still shows on screen', async () => {
  // A thin north–south river along one grid column through (39.0, -106.0)
  const acc = new Float32Array(GRID.cols * GRID.rows).fill(1);
  const c = Math.round((-106.0 - REGION.lon0) / STEP);
  for (let r = 0; r < GRID.rows; r++) acc[r * GRID.cols + c] = 5000;
  const m = await painted({ theme: 'day', season: 'summer' }, 375, 812, acc);
  const [x] = m.toPx(39.0, -106.0);
  let hits = 0;
  for (let y = 120; y < 700; y += 40) if (m.isWater(x, y)) hits++;
  ok(hits >= 13, `${hits} of 15 samples on the river`);
  ok(!m.isWater(x - 40, 400), 'dry beside it');
});

test('Denver gets a street grid and I-70 a road', async () => {
  const m = await painted();
  const cell = (lat, lon) => {
    const [x, y] = m.toPx(lat, lon);
    return m.at(Math.floor(x / m.cw), Math.floor(y / m.ch));
  };
  const city = cell(39.70, -104.94);
  ok([C.ROCK_DK, C.EDGE].includes(city.fg), `Denver cell bucket ${city.fg}`);
  eq(cell(39.743, -105.513).fg, C.EDGE, 'I-70 at Idaho Springs');
});

test('theme change keeps the cells, changes the colours', async () => {
  const m = await painted();
  const a = m.colour(C.FOREST), cellA = m.at(100, 40).fg;
  m.setLook({ theme: 'night', season: 'summer' });
  await m.whenPainted();
  ok(m.colour(C.FOREST) !== a, 'forest colour changed');
  eq(m.at(100, 40).fg, cellA);
});

test('crop gives a canvas of the asked size', async () => {
  const m = await painted();
  const cv = m.crop(39.739, -104.99, 300, 180, 60);
  ok(cv.width >= 300 && cv.height >= 180, `${cv.width}×${cv.height}`);
});

test('crop can paint glyphs only, in another theme', async () => {
  const m = await painted();
  const stats = (cv) => {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let clear = 0, sum = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) clear++;
      else sum += d[i] + d[i + 1] + d[i + 2];
    }
    return { clear: clear / (d.length / 4), sum };
  };
  const paper = m.crop(39.739, -104.99, 240, 140, 60);
  eq(paper.getContext('2d').getImageData(0, 0, 1, 1).data[3], 255, 'the plain crop is on paper');
  const day = stats(m.crop(39.739, -104.99, 240, 140, 60, { glyphsOnly: true }));
  const night = stats(m.crop(39.739, -104.99, 240, 140, 60, { glyphsOnly: true, theme: 'night' }));
  ok(day.clear > 0.2, `glyphs only: ${(100 * day.clear).toFixed(0)} % transparent`);
  ok(night.sum > day.sum * 1.3, `night glyphs are lighter (${night.sum} vs ${day.sum})`);
});
