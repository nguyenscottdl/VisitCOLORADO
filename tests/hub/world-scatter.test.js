import { test, ok } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { SITES } from '../../src/world/sites.js';
import { planScatter, createScatter, KINDS, SHAPES } from '../../src/world/scatter.js';
import { createStuff } from '../../src/world/stuff.js';

const THREE = await import('three');
let landP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));

test('scatter: rocks, stumps, logs and brush across the valley', async () => {
  const s = planScatter(await theLand());
  for (const k of KINDS) ok(s.count(k) >= 60, `${k}: ${s.count(k)}`);
  ok(s.count('crag') >= 600, `crags: ${s.count('crag')}`);
});

test('scatter: clear of roads, places and ice', async () => {
  const land = await theLand();
  const s = planScatter(land);
  const road = new Set(land.roads.flatMap((r) => r.points.map(([x, z]) => `${Math.round(x / 8)},${Math.round(z / 8)}`)));
  ok(road.size > 100, 'roads');
  let [onRoad, inPlace, onIce, floating] = [0, 0, 0, 0];
  s.each(({ x, y, z, size }) => {
    for (const r of land.roads) for (const p of r.points) if (Math.abs(p[0] - x) < 4 && Math.abs(p[1] - z) < 4 && Math.hypot(p[0] - x, p[1] - z) < 4) onRoad++;
    if (SITES.some((q) => Math.hypot(q.x - x, q.z - z) < q.r) || Math.hypot(x, z) < 26) inPlace++;
    if (Math.hypot(x - land.lake.x, z - land.lake.z) < land.lake.r - 0.5) onIce++;
    if (y - land.height(x, z) > 0.05 + 0.4 * size) floating++;
  });
  ok(!onRoad && !inPlace && !onIce && !floating, `road ${onRoad}, places ${inPlace}, ice ${onIce}, floating ${floating}`);
});

test('scatter: boulders stop the walker, twigs do not', async () => {
  const s = planScatter(await theLand());
  let [stopped, big, soft] = [0, 0, 0];
  s.each(({ kind, x, z, size }) => {
    const hit = s.near(x, z, 0.1).length > 0;
    if (kind === 'crag' && size > 1.2) (big++, (stopped += hit));
    if (kind === 'twigs' && s.near(x, z, 0.05).some((q) => q.x === x && q.z === z)) soft++;
  });
  ok(stopped === big, `${stopped} of ${big} boulders`);
  ok(!soft, `${soft} twigs in the way`);
});

test('scatter: the snow in a bush clings to its stems, with no sheets hanging in the air', async () => {
  const { createForge } = await import('../../src/world/forge.js');
  for (const shape of [0, 1, 2]) {
    const f = createForge(THREE, 5 + shape);
    SHAPES.brush(f, shape, true);
    const parts = Object.fromEntries(f.build().map((p) => [p.kind, p.geometry]));
    const at = (g, i) => [0, 1, 2].map((k) => g.attributes.position.array[i * 3 + k]);
    const stems = [];
    const ix = parts.dark.index.array;
    for (let t = 0; t < ix.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => at(parts.dark, ix[t + k]));
      for (let u = 0; u <= 6; u++) stems.push(a.map((v, k) => v + ((b[k] + c[k]) / 2 - v) * (u / 6)));
    }
    let [far, seen] = [0, 0];
    for (let i = 0; i < parts.snow.attributes.position.count; i++) {
      const p = at(parts.snow, i);
      if (p[1] < 0.3) continue;
      seen++;
      far = Math.max(far, stems.reduce((m, q) => Math.min(m, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])), 9));
    }
    ok(seen > 40 && far < 0.09, `shape ${shape}: ${seen} points of snow, the furthest ${far.toFixed(3)} m from any stem`);
  }
});

test('scatter: drawn round the camera only', async () => {
  const land = await theLand();
  const owned = [];
  const stuff = createStuff(THREE, { fogged: (m) => m, keep: (x) => (owned.push(x), x), flick: { value: 1 }, insideGlow() {} });
  const c = createScatter(THREE, planScatter(land), { stuff });
  c.update([-150, 0, 150]);
  const a = c.stats;
  ok(a.drawn > 60 && a.drawn < 4000 && a.tris < 700000, `${a.drawn} drawn, ${a.tris} triangles`);
  const seen = (yaw) => (c.update([-150, 0, 150], { yaw, half: 0.8 }), c.stats.seen);
  const [n, e] = [seen(0), seen(Math.PI)];
  ok(n > 0 && e > 0 && n + e < 0.95 * a.drawn && c.stats.drawn === a.drawn, `${n} seen one way, ${e} the other, of ${a.drawn}`);
  c.update([5000, 0, 5000]);
  ok(c.stats.drawn === 0, 'none far off');
  c.dispose();
  owned.forEach((o) => o.dispose());
});

test('scatter: snow heaped round the twigs matches the snow it lies on', async () => {
  const { createTown } = await import('../../src/world/town.js');
  const { WEATHERS } = await import('../../src/world/weather.js');
  const { townView, screenOf } = await import('./view.js');
  const land = await theLand();
  const [W, H] = [240, 150];
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  const town = createTown(THREE, renderer, { land, kit: '/Assets/World/' });
  await town.ready;
  renderer.setSize(W, H, false);
  town.setPaint(false);
  town.setSize(W, H);
  const { data } = planScatter(land);
  const twigs = KINDS.indexOf('twigs');
  const off = [];
  const bushes = [];
  for (let i = 0; i < data.length; i += 7) if (data[i + 5] === twigs) bushes.push(i);
  for (let o = 0; o < bushes.length && off.length < 12; o += 7) {
    const i = bushes[o];
    const [x, , z, yaw, s] = data.subarray(i, i + 5);
    if (land.slope(x, z) > 0.12) continue;
    const pos = [x, land.height(x, z) + 3, z];
    town.render({ pos, yaw: 0, pitch: -Math.PI / 2 + 0.01, t: 0, still: true, weather: { ...WEATHERS.find((w) => w.name === 'calm'), snow: 0, wind: 0, gust: 0, dir: 0 } });
    const g = document.createElement('canvas').getContext('2d');
    g.canvas.width = W;
    g.canvas.height = H;
    g.drawImage(canvas, 0, 0);
    const cam = townView(THREE, pos, 0, -Math.PI / 2 + 0.01, W / H);
    const ring = (d) => {
      const v = [];
      for (let a = 0; a < 6.28; a += 0.4) {
        const [px, pz] = [x + d * s * Math.cos(a), z + d * s * Math.sin(a)];
        const [u, w] = screenOf(THREE, cam, [px, land.height(px, pz), pz]);
        const c = g.getImageData(Math.floor(u * W), Math.floor((1 - w) * H), 1, 1).data;
        v.push(c[0] + c[1] + c[2]);
      }
      return v.sort((a, b) => a - b)[v.length >> 1];
    };
    off.push(ring(0.24) / ring(0.8));
  }
  const kit = town.stats.kit.loaded;
  town.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  off.sort((a, b) => a - b);
  const mid = off[off.length >> 1];
  ok(off.length > 6 && kit > 0 && mid > 0.96 && mid < 1.04, `${off.length} mounds, ${mid.toFixed(2)} of the ground's brightness (${off.map((v) => v.toFixed(2))})`);
});

test('scatter: no rock hangs over the slope it lies on', async () => {
  const { KINDS, planScatter, scatterShape } = await import('../../src/world/scatter.js');
  const { loadLand } = await import('../../src/world/land.js');
  const { pack } = await import('../../src/world/make.js');
  const tiny = await import('../../src/world/tiny.js');
  const land = await loadLand('/Assets/World/land/');
  // the lowest point of each shape in every eighth of the way round, some way out
  const feet = new Map();
  for (const kind of ['crag', 'ledge']) feet.set(kind, scatterShape(tiny, KINDS.indexOf(kind), 3050).filter((s) => s.lod).map((s) => {
    const low = Array.from({ length: 8 }, () => [0, 9, 0]);
    for (const { kind: of, position: p } of pack(s.forge).parts) if (of === 'rock') for (let i = 0; i < p.length; i += 3) {
      const d = Math.hypot(p[i], p[i + 2]);
      const at = low[Math.floor(((Math.atan2(p[i + 2], p[i]) / (2 * Math.PI) + 1) % 1) * 8)];
      if (d > 0.3 && p[i + 1] + 0.12 / d < at[1] + 0.12 / (Math.hypot(at[0], at[2]) || 1)) (at[0] = p[i]), (at[1] = p[i + 1]), (at[2] = p[i + 2]);
    }
    return low;
  }));
  const { data } = planScatter(land);
  const bad = [];
  let n = 0;
  for (let i = 0; i < data.length; i += 7) {
    const [x, y, z, yaw, s, kind, shape] = data.subarray(i, i + 7);
    const low = feet.get(KINDS[kind])?.[shape % 3];
    if (!low || s < 0.5) continue;
    n++;
    const [c, q] = [Math.cos(yaw), Math.sin(yaw)];
    const up = Math.max(...low.filter((p) => p[1] < 9).map(([a, b, d]) => y + s * b - land.height(x + s * (a * c + d * q), z + s * (d * c - a * q))));
    if (up > 0.02) bad.push(`${KINDS[kind]} ${s.toFixed(1)} at ${x.toFixed(0)},${z.toFixed(0)} ${up.toFixed(2)} up`);
  }
  ok(n > 300 && !bad.length, `${bad.length} of ${n}: ${bad.slice(0, 8).join(' | ')}`);
});
