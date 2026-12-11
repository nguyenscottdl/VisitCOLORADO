import { test, ok, eq } from './run.js';
import { createMap } from '../../src/hub/map.js';
import { initUnder, stripScale } from '../../src/hub/under.js';
import { fallbackElevation, GRID } from '../../src/hub/relief.js';
import { REGION } from '../../src/hub/geo.js';

async function setup(W = 900, H = 700) {
  const map = createMap(document.createElement('canvas'));
  map.resize(1280, 800);
  map.setTerrain({ elev: fallbackElevation(REGION, GRID.cols, GRID.rows), acc: new Float32Array(GRID.cols * GRID.rows).fill(1), ...GRID, real: false });
  map.setLook({ theme: 'day', season: 'summer' });
  await map.whenPainted();
  // A stand-in for the doors section: a positioned box with the canvas filling it.
  const box = document.createElement('section');
  box.style.cssText = `position:relative;width:${W}px;height:${H}px`;
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  box.append(cv);
  document.body.append(box);
  return { map, box, cv };
}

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

test('the texture paints glyphs on a transparent canvas', async () => {
  const s = await setup();
  try {
    const under = initUnder(s.cv, null, s.map);
    await under.ready();
    ok(s.cv.width >= 900 && s.cv.height >= 700, `canvas ${s.cv.width}×${s.cv.height}`);
    const d = s.cv.getContext('2d').getImageData(0, 0, s.cv.width, s.cv.height).data;
    let ink = 0, clear = 0;
    for (let i = 3; i < d.length; i += 4) d[i] ? ink++ : clear++;
    const n = ink + clear;
    ok(ink > n * 0.02, `inked ${((100 * ink) / n).toFixed(1)} %`);
    ok(clear > n * 0.2, `transparent ${((100 * clear) / n).toFixed(1)} %`);
  } finally { s.box.remove(); }
});

test('a repaint never stalls the page over 50 ms', async () => {
  const s = await setup(1280, 2000);
  try {
    const under = initUnder(s.cv, null, s.map);
    await under.ready();
    const stall = await longestStall(async () => {
      under.repaint();
      await under.ready();
    });
    ok(stall < 50, `longest stall ${Math.round(stall)} ms`);
  } finally { s.box.remove(); }
});

test('a tall phone page never runs off the elevation data', () => {
  const { pxPerKm, bottomLat } = stripScale(375, 3000);
  ok(pxPerKm >= 5.8, `scale ${pxPerKm}`);
  ok(bottomLat >= REGION.lat0, `bottom ${bottomLat.toFixed(2)}°`);
  ok(stripScale(1280, 1500).pxPerKm === 5.8, 'a short page keeps the base scale');
});
