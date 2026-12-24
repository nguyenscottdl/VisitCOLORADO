import { test, ok, eq, near } from './run.js';
import { makeView, PLACES, REGION, HIGHWAYS } from '../../src/hub/geo.js';

test('places stay inside the margin on desktop and phone', () => {
  for (const [W, H] of [[1280, 800], [375, 812], [1920, 1080]]) {
    const v = makeView(W, H);
    for (const p of PLACES) {
      const x = v.x(p.lon), y = v.y(p.lat);
      ok(x >= W * 0.1 && x <= W * 0.9 && y >= H * 0.1 && y <= H * 0.9, `${p.id} @${W}x${H}: ${Math.round(x)},${Math.round(y)}`);
    }
  }
});

test('view stays inside REGION on desktop and phone', () => {
  for (const [W, H] of [[1280, 800], [375, 812], [360, 800], [2560, 1080]]) {
    const v = makeView(W, H);
    ok(v.lon(0) >= REGION.lon0 && v.lon(W) <= REGION.lon1 && v.lat(0) <= REGION.lat1 && v.lat(H) >= REGION.lat0, `${W}x${H}`);
  }
});

test('x/lon round-trip', () => {
  const v = makeView(1280, 800);
  near(v.lon(v.x(-105)), -105, 1e-9);
  near(v.lat(v.y(39)), 39, 1e-9);
});

test('east is right, north is up', () => {
  const v = makeView(1280, 800);
  ok(v.x(-104) > v.x(-105));
  ok(v.y(40) < v.y(39));
});

test('six places in spec order', () => eq(PLACES.map((p) => p.id).join(), 'rocky,denver,springs,pikes,aspen,redrocks'));

test('desktop zooms in to the places (about 3.85 px/km)', () => near(makeView(1280, 800).pxPerKm, 3.85, 0.1));

test('highways are I-25 and I-70 through Denver', () => {
  eq(HIGHWAYS.map((h) => h.id).join(), 'I-25,I-70');
  for (const h of HIGHWAYS) ok(h.pts.some(([la, lo]) => la === 39.739 && lo === -104.99), h.id);
});
