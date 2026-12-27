import { test, ok, eq, near } from './run.js';
import { SITES, SPIRE, worldToSite } from '../../src/world/sites.js';
import { inStreet } from '../../src/world/cityplan.js';
import { loadLand, decodePng16 } from '../../src/world/land.js';
import { behind } from '../../src/world/behind.js';

const BASE = '/Assets/World/land/';
let landP = null;
const land = () => (landP ??= loadLand(BASE));
const meta = async () => (await fetch(BASE + 'land.json')).json();

test('land: the heightmap decodes to the raw values the bake wrote down', async () => {
  const m = await meta();
  const png = await decodePng16(new Uint8Array(await (await fetch(BASE + 'height.png')).arrayBuffer()));
  eq(png.w, m.res, 'width');
  eq(png.h, m.res, 'height');
  ok(m.checks.length >= 50, `${m.checks.length} check points`);
  for (const [i, j, raw] of m.checks) eq(png.data[j * png.w + i], raw, `sample ${i}, ${j}`);
});

test('land: heights in metres match the check points and lie flat across each drawn triangle', async () => {
  const L = await land();
  const m = await meta();
  const cell = L.size / (L.res - 1);
  const at = (i, j) => [-L.size / 2 + i * cell, -L.size / 2 + j * cell];
  for (const [i, j, raw] of m.checks.slice(0, 20)) near(L.height(...at(i, j)), m.min + (raw / 65535) * (m.max - m.min), 1e-3, `metres at ${i}, ${j}`);
  const [x, z] = at(300, 400);
  const mid = L.height(x + cell / 2, z + cell / 2);
  near(mid, (L.height(x, z + cell) + L.height(x + cell, z)) / 2, 1e-3, 'the middle of a cell lies on the diagonal from (i, j+1) to (i+1, j)');
  const q = L.height(x + cell / 4, z + cell / 4);
  near(q, L.height(x, z) + ((L.height(x + cell, z) - L.height(x, z)) + (L.height(x, z + cell) - L.height(x, z))) / 4, 1e-3, 'the near triangle is a plane');
  near(L.height(L.size / 2 + 900, 0), L.height(L.size / 2, 0), 1e-6, 'beyond the edge it holds the edge height');
});

test('land: mountains everywhere: you land on a pad among slopes, high ridges round it, no broad flat ground but the lake and the pads', async () => {
  const L = await land();
  const h0 = L.height(0, 0);
  ok(Math.abs(h0) < 2, `the landing pad at ${h0.toFixed(2)} m`);
  ok(L.max - h0 >= 800, `the highest peak stands ${(L.max - h0).toFixed(0)} m over the landing`);
  let band = 0;
  let n = 0;
  for (let x = -L.size / 2; x <= L.size / 2; x += 32)
    for (let z = -L.size / 2; z <= L.size / 2; z += 32) {
      if (Math.max(Math.abs(x), Math.abs(z)) < L.size / 2 - 400) continue;
      band += L.height(x, z);
      n++;
    }
  ok(band / n >= h0 + 300, `the outer 400 m stand ${(band / n - h0).toFixed(0)} m over the landing on average`);
  // ground whose height varies less than 1.5 m across 24 m, away from the lake, its shore and the pads
  const k = L.lake;
  const pads = [...SITES, { x: 0, z: 0, r: 30 }];
  let flat = 0;
  let all = 0;
  const near = [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12], [8, 8], [-8, 8], [8, -8], [-8, -8]];
  for (let x = -1800; x <= 1800; x += 24)
    for (let z = -1800; z <= 1800; z += 24) {
      if (k && Math.hypot(x - k.x, z - k.z) < k.r + 45) continue;
      if (pads.some((s) => Math.hypot(x - s.x, z - s.z) < s.r * 1.4)) continue;
      all++;
      let lo = Infinity;
      let hi = -Infinity;
      for (const [dx, dz] of near) {
        const h = L.height(x + dx, z + dz);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
      if (hi - lo < 1.5) flat++;
    }
  ok(flat / all < 0.01, `${((100 * flat) / all).toFixed(2)} % of the land is flat`);
});

test('land: a frozen lake beside the camp, level, about 120 m across, in a hollow', async () => {
  const L = await land();
  const camp = SITES.find((s) => s.id === 'camp');
  const k = L.lake;
  ok(k && Math.hypot(k.x - camp.x, k.z - camp.z) < 300, `the lake ${k ? Math.hypot(k.x - camp.x, k.z - camp.z).toFixed(0) + ' m' : 'missing'} from the camp`);
  ok(k.r >= 50, `${(2 * k.r).toFixed(0)} m across`);
  for (let a = 0; a < 6.28; a += 0.4) for (const f of [0, 0.5, 0.9]) near(L.height(k.x + Math.cos(a) * k.r * f, k.z + Math.sin(a) * k.r * f), k.h, 0.05, `the ice at ${a.toFixed(1)}, ${f}`);
  let ring = 0;
  for (let a = 0; a < 6.28; a += 0.2) ring += L.height(k.x + Math.cos(a) * (k.r + 140), k.z + Math.sin(a) * (k.r + 140));
  ok(ring / 32 > k.h + 8, `the ground 140 m out of the shore stands ${(ring / 32 - k.h).toFixed(1)} m over the ice`);
});

test('land: roads run from the landing to every place and the lake, never steep along, nor across away from where one branches off another', async () => {
  const L = await land();
  const roads = L.roads ?? [];
  const by = Object.fromEntries(roads.map((r) => [r.to, r]));
  // where a road leaves the one it branches from: its first point not shared with that one
  const joins = roads.filter((r) => r.from !== 'landing').map((r) => {
    const par = by[r.from]?.points ?? [];
    let k = 0;
    while (k < par.length && r.points[k][0] === par[k][0] && r.points[k][1] === par[k][1]) k++;
    return r.points[k];
  });
  const ends = [...SITES.map((s) => ({ id: s.id, x: s.x, z: s.z, r: s.r })), { id: 'lake', x: L.lake?.x, z: L.lake?.z, r: (L.lake?.r ?? 0) + 35 }];
  for (const e of ends) {
    const road = roads.find((r) => r.to === e.id);
    ok(road, `a road to ${e.id}`);
    if (!road) continue;
    ok(road.from === 'landing' || by[road.from], `the road to ${e.id} branches from ${road.from}`);
    const p = road.points;
    ok(Math.hypot(p[0][0], p[0][1]) < 30, `the road to ${e.id} starts on the landing pad`);
    ok(Math.hypot(p.at(-1)[0] - e.x, p.at(-1)[1] - e.z) < e.r, `the road to ${e.id} ends at it`);
    let worstAlong = 0;
    let worstAcross = 0;
    for (let q = 0; q < p.length - 1; q++) {
      const [ax, az] = p[q];
      const [bx, bz] = p[q + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / len;
      const uz = (bz - az) / len;
      for (let s = 0; s < len; s += 2) {
        const x = ax + ux * s;
        const z = az + uz * s;
        worstAlong = Math.max(worstAlong, Math.abs(L.height(x + ux * 2, z + uz * 2) - L.height(x, z)) / 2);
        if (joins.some((j) => Math.hypot(x - j[0], z - j[1]) < 15)) continue;
        worstAcross = Math.max(worstAcross, Math.abs(L.height(x - uz * 2, z + ux * 2) - L.height(x + uz * 2, z - ux * 2)) / 4);
      }
    }
    ok(worstAlong <= Math.tan((13 * Math.PI) / 180), `the road to ${e.id} climbs at most ${((Math.atan(worstAlong) * 180) / Math.PI).toFixed(1)}°`);
    ok(worstAcross <= Math.tan((6 * Math.PI) / 180), `the road to ${e.id} tilts at most ${((Math.atan(worstAcross) * 180) / Math.PI).toFixed(1)}° across`);
  }
});

test('land: thin snow bares every main road along its own wheel tracks, and nothing beside it', async () => {
  const THREE = await import('three');
  const { createTerrain } = await import('../../src/world/terrain.js');
  const l = await land();
  const t = createTerrain(THREE, l);
  for (const to of ['gate', 'chapel', 'lab', 'camp', 'stacks']) {
    const p = l.roads.find((r) => r.to === to).points;
    let [on, all, off] = [0, 0, 0];
    for (let i = 6; i < p.length - 1; i++) {
      const [dx, dz] = [p[i + 1][0] - p[i - 1][0], p[i + 1][1] - p[i - 1][1]];
      const n = Math.hypot(dx, dz);
      const at = (o) => [p[i][0] - (dz / n) * o, p[i][1] + (dx / n) * o];
      for (const o of [-1.15, 1.15]) (all++, (on += t.bare(...at(o), 0.3) > 0.5 ? 1 : 0));
      // the streets of the town branch off it, paved and swept themselves
      for (const o of [-9, 9, -11, 11]) if (!inStreet(...worldToSite(SITES.find((s) => s.id === 'stacks'), ...at(o)), 3) && l.roads.every((r) => r.points.every(([x, z]) => Math.hypot(x - at(o)[0], z - at(o)[1]) > 7.5)) && t.bare(...at(o), 0) > 0.1) off++;
    }
    ok(on / all > 0.6, `${to}: ${on} of ${all} bare in the tracks`);
    eq(off, 0, `${to}: bare beside it`);
    // thick snow buries it whole
    ok(p.every(([x, z]) => t.bare(x, z, 0.95) < 0.3), `${to} under thick snow`);
  }
  t.dispose();
});

test('land: flat pads under the five places and the landing', async () => {
  const L = await land();
  for (const s of [...SITES.filter((q) => q.id !== 'crash' && q.id !== 'tarn'), SPIRE, { id: 'landing', x: 0, z: 0, r: 30 }]) {
    let lo = Infinity;
    let hi = -Infinity;
    for (let a = 0; a < 6.28; a += 0.3)
      for (const f of [0, 0.4, 0.75]) {
        // the gate is cut in the rock behind it
        if (s.id === 'gate' && Math.sin(a) * s.r * f < -12) continue;
        const h = L.height(s.x + Math.cos(a) * s.r * f, s.z + Math.sin(a) * s.r * f);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h);
      }
    ok(hi - lo < 0.5, `${s.id} spreads ${(hi - lo).toFixed(2)} m`);
  }
});

test('land: carved by water, not plain noise: cliffs and gullies', async () => {
  const L = await land();
  const { res, heights } = L;
  const cell = L.size / (res - 1);
  let steep = 0;
  let all = 0;
  for (let j = 1; j < res - 1; j += 2)
    for (let i = 1; i < res - 1; i += 2) {
      const gx = (heights[j * res + i + 1] - heights[j * res + i - 1]) / (2 * cell);
      const gz = (heights[(j + 1) * res + i] - heights[(j - 1) * res + i]) / (2 * cell);
      if (Math.hypot(gx, gz) > 1) steep++;
      all++;
    }
  ok(steep / all >= 0.01, `${((100 * steep) / all).toFixed(2)} % steeper than 45°`);
  let gully = 0;
  let lower = 0;
  for (let j = 2; j < res - 2; j += 2)
    for (let i = 2; i < res - 2; i += 2) {
      const x = -L.size / 2 + i * cell;
      const z = -L.size / 2 + j * cell;
      if (L.mask(x, z)[0] <= 200 / 255) continue;
      gully++;
      // against the ground 16 m either way, about the width of a channel the bake carves
      const round = (L.height(x - 4 * cell, z) + L.height(x + 4 * cell, z) + L.height(x, z - 4 * cell) + L.height(x, z + 4 * cell)) / 4;
      if (L.height(x, z) < round) lower++;
    }
  ok(gully / all >= 0.005, `${((100 * gully) / all).toFixed(2)} % of the land carries a lot of water`);
  ok(lower / gully > 0.6, `${((100 * lower) / gully).toFixed(0)} % of those lie in a hollow`);
});

test('land: the slope of a cliff, the normal of the floor, and a low sun', async () => {
  const L = await land();
  const { res, heights } = L;
  const cell = L.size / (res - 1);
  let best = [0, 0, 0];
  for (let j = 1; j < res - 1; j++)
    for (let i = 1; i < res - 1; i++) {
      const g = Math.hypot(heights[j * res + i + 1] - heights[j * res + i - 1], heights[(j + 1) * res + i] - heights[(j - 1) * res + i]);
      if (g > best[0]) best = [g, i, j];
    }
  const x = -L.size / 2 + best[1] * cell;
  const z = -L.size / 2 + best[2] * cell;
  ok(L.slope(x, z) > 0.8, `the steepest cliff slopes ${L.slope(x, z).toFixed(2)} rad`);
  const n = L.normal(0, 0);
  ok(n[1] > 0.99, `the floor faces up: ${n.map((v) => v.toFixed(3))}`);
  near(Math.hypot(...L.sun), 1, 1e-6, 'the sun is a direction');
  ok(L.sun[1] > 0.25 && L.sun[1] < 0.5, `the sun stands low: ${L.sun[1].toFixed(2)}`);
});

test('land: the forest grows on the lower slopes, not on cliffs, pads or peaks', async () => {
  const L = await land();
  const cell = L.size / (L.res - 1);
  let trees = 0;
  let wrong = 0;
  let n = 0;
  for (let z = -L.size / 2 + 8; z < L.size / 2 - 8; z += 16)
    for (let x = -L.size / 2 + 8; x < L.size / 2 - 8; x += 16) {
      n++;
      const f = L.mask(x, z)[2];
      if (f < 0.5) continue;
      trees++;
      const onPad = [...SITES, { x: 0, z: 0, r: 30 }].some((s) => Math.hypot(x - s.x, z - s.z) < s.r * 1.5);
      const onLake = L.lake && Math.hypot(x - L.lake.x, z - L.lake.z) < L.lake.r + 30;
      const onRoad = (L.roads ?? []).some((r) => r.points.some((p) => Math.hypot(x - p[0], z - p[1]) < 6));
      if (onPad || onLake || onRoad || L.slope(x, z) > 0.8 || L.height(x, z) - L.height(0, 0) > 900) wrong++;
    }
  ok(trees / n > 0.08, `${((100 * trees) / n).toFixed(1)} % of the land is forest`);
  eq(wrong, 0, 'no forest on pads, the lake, roads, cliffs or high peaks');
  ok(cell === 4, `4 m samples (${cell})`);
});

test('land: a missing file fails cleanly', async () => {
  let err = null;
  try {
    await loadLand('/Assets/World/nowhere/');
  } catch (e) {
    err = e;
  }
  ok(err instanceof Error, 'rejects with an error');
});

test('land: peaks between the big areas keep them out of each other\'s sight', async () => {
  const L = await land();
  const of = (id, up) => {
    const s = SITES.find((q) => q.id === id);
    return { x: s.x, z: s.z, r: s.r, top: L.height(s.x, s.z) + up };
  };
  // the share of eyes at a, in a ring round it, that see any of b
  const seen = (a, b) => {
    let n = 0;
    for (let i = 0; i < 12; i++) {
      const [x, z] = [a.x + 0.8 * a.r * Math.cos(i / 1.9), a.z + 0.8 * a.r * Math.sin(i / 1.9)];
      n += !behind(L.height, [x, L.height(x, z) + 1.7, z], b);
    }
    return n / 12;
  };
  const [chapel, crash] = [of('chapel', 22), of('crash', 5)];
  ok(seen(chapel, crash) === 0 && seen(crash, chapel) <= 0.1, `chapel and crater: ${seen(chapel, crash)}, ${seen(crash, chapel)}`);
  // crags stand over the road to the lab and the trail to the Stacks on both sides
  for (const [name, side, other] of [['lab', [-90, -30], [-6, -88]], ['Stacks', [-50, -636], [-146, -580]]]) {
    const [w, e] = [L.height(...side), L.height(...other)];
    ok(w > 25 && e > 25, `the pass to the ${name}: ${w.toFixed(0)} and ${e.toFixed(0)} m`);
  }
});
