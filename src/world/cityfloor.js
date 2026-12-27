// What you walk on in the town by the Stacks besides the snow: its raised pavements and the steps up to the shops' doors

import { SITES, siteToWorld, worldToSite } from './sites.js';
import { HOUSES, KERB, pavedAt } from './cityplan.js';
import { footing, doorOf, shopsOf, flight, STEP } from './city.js';

const kept = new WeakMap();
// every flight of steps: the middle of its door, the way its shop faces, the floor's height and how many there are
export function doorsteps(land) {
  if (kept.has(land)) return kept.get(land);
  const s = SITES.find((q) => q.id === 'stacks');
  const high = (x, z) => land.height(...siteToWorld(s, x, z));
  const list = HOUSES.flatMap(([x, z, w, d, , turn, o]) => {
    if (!o.shops?.length) return [];
    const { y, street } = footing(high, x, z, w, d, turn);
    return shopsOf(w, o.shops).map(([u0, u1, q]) => {
      const u = doorOf(u0, u1, q.name, street);
      const b = d / 2 - 0.06;
      return { x: x + u * Math.cos(turn) + b * Math.sin(turn), z: z - u * Math.sin(turn) + b * Math.cos(turn), turn, y: y + 0.08, n: flight((out) => street(u, out) - 0.08), name: q.name };
    });
  });
  kept.set(land, list);
  return list;
}
// how high the steps or the pavement are at (x, z), or -Infinity where there are none
export function cityDeck(land, x, z) {
  const s = SITES.find((q) => q.id === 'stacks');
  if (Math.hypot(x - s.x, z - s.z) > 150) return -Infinity;
  const [a, b] = worldToSite(s, x, z);
  const k = pavedAt(a, b);
  let y = k ? land.height(x, z) + KERB * k : -Infinity;
  for (const q of doorsteps(land)) {
    const [dx, dz] = [a - q.x, b - q.z];
    if (Math.abs(dx) + Math.abs(dz) > 4) continue;
    const [u, out] = [dx * Math.cos(q.turn) - dz * Math.sin(q.turn), dx * Math.sin(q.turn) + dz * Math.cos(q.turn)];
    if (!q.n || Math.abs(u) > 0.78 || out < -0.2) continue;
    const i = Math.max(0, Math.ceil((out - STEP.top) / STEP.run));
    if (i < q.n) y = Math.max(y, q.y - i * STEP.rise);
  }
  return y;
}
