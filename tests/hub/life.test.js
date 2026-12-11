import { test, ok, eq } from './run.js';
import { createMap } from '../../src/hub/map.js';
import { createLife } from '../../src/hub/life.js';
import { fallbackElevation, GRID, STEP } from '../../src/hub/relief.js';
import { REGION } from '../../src/hub/geo.js';

/* A map with a river, and a spy in place of requestAnimationFrame so frames run on demand. */
async function setup({ theme = 'night', season = 'winter', W = 1280, H = 800 } = {}) {
  const acc = new Float32Array(GRID.cols * GRID.rows).fill(1);
  const c = Math.round((-105.5 - REGION.lon0) / STEP);
  for (let r = 0; r < GRID.rows; r++) acc[r * GRID.cols + c] = 5000;
  const ground = document.createElement('canvas');
  const air = document.createElement('canvas');
  const map = createMap(ground);
  map.resize(W, H);
  map.setTerrain({ elev: fallbackElevation(REGION, GRID.cols, GRID.rows), acc, ...GRID, real: false });
  map.setLook({ theme, season });
  await map.whenPainted();
  const queue = [];
  const real = window.requestAnimationFrame;
  window.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
  const restore = () => { window.requestAnimationFrame = real; };
  return { map, ground, air, queue, restore };
}
const painted = (cv) => {
  const d = cv.getContext('2d').getImageData(cv.width >> 1, cv.height >> 1, 40, 40).data;
  for (let i = 3; i < d.length; i += 4) if (d[i]) return true;
  return false;
};

test('reduced motion paints one still frame and never schedules', async () => {
  const s = await setup();
  try {
    const life = createLife(s.map, s.ground, s.air, { reduced: true });
    life.start();
    eq(s.queue.length, 0, 'no frames scheduled');
    ok(painted(s.ground), 'ground painted');
    life.relook();
    eq(s.queue.length, 0, 'relook stays still');
  } finally { s.restore(); }
});

test('the loop runs while active and stops when not', async () => {
  const s = await setup();
  try {
    const life = createLife(s.map, s.ground, s.air, { reduced: false });
    life.start();
    ok(s.queue.length === 1, 'first frame scheduled');
    let now = 1000;
    for (let k = 0; k < 5; k++) { now += 34; s.queue.splice(0).forEach((cb) => cb(now)); }
    eq(s.queue.length, 1, 'keeps one frame queued');
    life.setActive(false);
    now += 34; s.queue.splice(0).forEach((cb) => cb(now));
    eq(s.queue.length, 0, 'stopped when inactive');
    life.setActive(true);
    eq(s.queue.length, 1, 'resumes');
    life.stop();
  } finally { s.restore(); }
});

test('frames stay inside the budget (p95 < 6 ms, worst < 30 ms)', async () => {
  const s = await setup({ theme: 'night', season: 'winter' });
  try {
    const life = createLife(s.map, s.ground, s.air, { reduced: false, perches: () => [{ id: 'rocky', x: 400, y: 300 }, { id: 'denver', x: 900, y: 500 }] });
    life.start();
    life.dive(640, 400);
    life.ripple(s.map.toPx(39.0, -105.5)[0], 400);
    const times = [];
    let now = 1000;
    for (let k = 0; k < 150; k++) {
      now += 34;
      const cbs = s.queue.splice(0);
      const t = performance.now();
      cbs.forEach((cb) => cb(now));
      times.push(performance.now() - t);
    }
    life.stop();
    times.sort((a, b) => a - b);
    const p95 = times[Math.floor(times.length * 0.95)], max = times[times.length - 1];
    ok(p95 < 6 && max < 30, `p95 ${p95.toFixed(1)} ms, max ${max.toFixed(1)} ms`);
    ok(painted(s.air), 'air layer drew the hawk or snow');
  } finally { s.restore(); }
});

test('frames closer than 33 ms are skipped (30 fps cap)', async () => {
  const s = await setup({ theme: 'day', season: 'summer' });
  try {
    const life = createLife(s.map, s.ground, s.air, { reduced: false });
    life.start();
    let drawn = 0;
    const g = s.ground.getContext('2d');
    const orig = g.drawImage.bind(g);
    let now = 1000;
    s.queue.splice(0).forEach((cb) => cb(now));
    g.drawImage = (...a) => { drawn++; return orig(...a); };
    now += 10; s.queue.splice(0).forEach((cb) => cb(now));
    eq(drawn, 0, 'a frame 10 ms later is skipped');
    now += 30; s.queue.splice(0).forEach((cb) => cb(now));
    ok(drawn > 0, 'the next one draws');
    life.stop();
  } finally { s.restore(); }
});

/* --- the perch cycle ------------------------------------------------------ */

const PERCHES = [{ id: 'rocky', x: 400, y: 300 }, { id: 'denver', x: 900, y: 500 }];

/* Any ink in a CSS-px box of a canvas (device px = CSS px × dpr). */
function inkIn(cv, dpr, x, y, w, h) {
  const x0 = Math.max(0, Math.floor(x * dpr)), y0 = Math.max(0, Math.floor(y * dpr));
  const x1 = Math.min(cv.width, Math.ceil((x + w) * dpr)), y1 = Math.min(cv.height, Math.ceil((y + h) * dpr));
  if (x1 <= x0 || y1 <= y0) return false;
  const d = cv.getContext('2d').getImageData(x0, y0, x1 - x0, y1 - y0).data;
  for (let i = 3; i < d.length; i += 4) if (d[i]) return true;
  return false;
}
/* Sitting on perch p: ink above the label, none on it. */
const sitting = (s, p) => inkIn(s.air, s.map.dpr, p.x - 16, p.y - 40, 32, 39) && !inkIn(s.air, s.map.dpr, p.x - 16, p.y, 32, 8);

/* Runs `frames` frames 33 ms apart; calls each(k, now) after each. */
function run(s, frames, each, start = 1000) {
  let now = start;
  for (let k = 0; k < frames; k++) {
    now += 33;
    s.queue.splice(0).forEach((cb) => cb(now));
    if (each && each(k, now) === false) break;
  }
  return now;
}

test('the hawk lands on a perch within 35 s and sits at least 4 s', async () => {
  const s = await setup({ theme: 'day', season: 'summer' });
  try {
    const life = createLife(s.map, s.ground, s.air, { perches: () => PERCHES });
    life.start();
    const runs = { rocky: 0, denver: 0 };
    let landed = -1, best = 0;
    run(s, Math.ceil(43000 / 33), (k) => {
      for (const p of PERCHES) {
        runs[p.id] = sitting(s, p) ? runs[p.id] + 1 : 0;
        if (runs[p.id] === 1 && landed < 0) landed = k;
        best = Math.max(best, runs[p.id]);
      }
    });
    life.stop();
    ok(landed >= 0 && landed * 33 <= 35000, `landed after ${Math.round((landed * 33) / 1000)} s`);
    ok(best >= 120, `sat for ${best} frames`);
  } finally { s.restore(); }
});

test('hovering its marker sends it off', async () => {
  const s = await setup({ theme: 'day', season: 'summer' });
  try {
    const life = createLife(s.map, s.ground, s.air, { perches: () => PERCHES });
    life.start();
    let on = null, n = 0;
    let now = run(s, Math.ceil(40000 / 33), () => {
      on = PERCHES.find((p) => sitting(s, p)) || null;
      n = on ? n + 1 : 0;
      return n < 10; // stop once it has sat for 10 frames
    });
    ok(on, 'it perched');
    life.startle(on.id);
    let gone = -1;
    run(s, 60, (k) => {
      if (!inkIn(s.air, s.map.dpr, on.x - 16, on.y - 40, 32, 39)) { gone = k; return false; }
    }, now);
    life.stop();
    ok(gone >= 0, `still on ${on.id} 60 frames after the startle`);
  } finally { s.restore(); }
});

test('never perches outside the screen', async () => {
  const s = await setup({ theme: 'day', season: 'summer' });
  try {
    const perches = [...PERCHES, { id: 'far', x: 5000, y: 300 }];
    const life = createLife(s.map, s.ground, s.air, { perches: () => perches });
    life.start();
    const runs = { rocky: 0, denver: 0 };
    let perched = 0, blank = 0;
    run(s, Math.ceil(120000 / 33), (k) => {
      if (k % 5 === 0 && !inkIn(s.air, s.map.dpr, 0, 0, s.map.W, s.map.H)) blank++;
      for (const p of PERCHES) {
        runs[p.id] = sitting(s, p) ? runs[p.id] + 1 : 0;
        if (runs[p.id] === 120) perched++;
      }
    });
    life.stop();
    eq(blank, 0, 'frames with no hawk on screen');
    ok(perched >= 3, `${perched} perches on rocky or denver`);
  } finally { s.restore(); }
});

test('reduced motion: the hawk sits still on Rocky Mountains', async () => {
  const s = await setup({ theme: 'day', season: 'summer' });
  try {
    const life = createLife(s.map, s.ground, s.air, { reduced: true, perches: () => PERCHES });
    life.start();
    ok(sitting(s, PERCHES[0]), 'perched on rocky');
    eq(s.queue.length, 0, 'no frames scheduled');
  } finally { s.restore(); }
});

test('hovering a marker while the hawk flies to it cancels the approach', async () => {
  // The cycle is deterministic (seeded random, simulated clock)
  const firstLanding = async () => {
    const s = await setup({ theme: 'day', season: 'summer' });
    try {
      const life = createLife(s.map, s.ground, s.air, { perches: () => PERCHES });
      life.start();
      let at = -1, id = null;
      const n = {};
      run(s, Math.ceil(40000 / 33), (k) => {
        for (const p of PERCHES) {
          n[p.id] = sitting(s, p) ? (n[p.id] || 0) + 1 : 0;
          if (n[p.id] === 10) { at = k - 9; id = p.id; return false; }
        }
      });
      life.stop();
      return { at, id };
    } finally { s.restore(); }
  };
  const { at, id } = await firstLanding();
  ok(at > 0, 'it lands in the first run');
  const s = await setup({ theme: 'day', season: 'summer' });
  try {
    const life = createLife(s.map, s.ground, s.air, { perches: () => PERCHES });
    life.start();
    const target = PERCHES.find((p) => p.id === id);
    let sat = 0, best = 0;
    run(s, at + 150, (k) => {
      if (k === at - 45) life.startle(id);
      sat = k > at - 45 && sitting(s, target) ? sat + 1 : 0;
      best = Math.max(best, sat);
    });
    life.stop();
    ok(best < 10, `still landed on ${id} (${best} frames)`);
  } finally { s.restore(); }
});
