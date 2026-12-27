// Every way over the ground: the roads the land comes with and the paved streets of the town by the Stacks, a point every 4 m

import { SITES, siteToWorld } from './sites.js';
import { STREETS } from './cityplan.js';

const PAVED = ['gate', 'lab', 'camp', 'chapel', 'stacks'];
export const paves = (r) => PAVED.includes(r.to) || r.to.startsWith('street');
export function waysOf(land) {
  const roads = land.roads ?? [];
  const s = SITES.find((q) => q.id === 'stacks');
  if (!roads.some((r) => r.to === 'stacks')) return roads;
  return [...roads, ...STREETS.map((pts, n) => ({ to: `street${n}`, points: pts.slice(1).flatMap((q, i) => {
    const [a, m] = [pts[i], Math.max(1, Math.round(Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]) / 4))];
    return Array.from({ length: m + (i === pts.length - 2) }, (_, k) => siteToWorld(s, a[0] + ((q[0] - a[0]) * k) / m, a[1] + ((q[1] - a[1]) * k) / m));
  }) }))];
}
