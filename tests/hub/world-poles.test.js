import { test, ok } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { SITES } from '../../src/world/sites.js';
import { planPoles } from '../../src/world/poles.js';

let landP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));
const toRoad = (land, x, z) => Math.min(...land.roads.flatMap((r) => r.points.map(([px, pz]) => Math.hypot(px - x, pz - z))));

test('poles: line the roads', async () => {
  const land = await theLand();
  const poles = planPoles(land);
  // few: none close behind another, and only where a plough goes
  const least = Math.min(...poles.flatMap(([x, , z], i) => poles.slice(i + 1).map(([a, , b]) => Math.hypot(a - x, b - z))));
  ok(poles.length > 10 && least > 45, `${poles.length} poles, two ${least.toFixed(0)} m apart`);
  const off = poles.map(([x, , z]) => toRoad(land, x, z));
  ok(off.every((d) => d > 6 && d < 9.5), `off the road ${Math.min(...off).toFixed(1)}..${Math.max(...off).toFixed(1)} m`);
  ok(poles.every(([x, y, z]) => Math.abs(y - land.height(x, z)) < 0.6), 'standing on the land');
});

test('poles: none in places', async () => {
  const land = await theLand();
  const pads = [...SITES, { x: 0, z: 0, r: 24 }];
  const inside = planPoles(land).filter(([x, , z]) => pads.some((s) => Math.hypot(x - s.x, z - s.z) < s.r));
  ok(inside.length === 0, `${inside.length} poles inside a place`);
});
