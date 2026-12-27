// The manor's doors: two pointed leaves in every doorway, where they hang and the room they open into

import { DOORS, OUTER, roomBy } from './manorplan.js';

const T = Math.PI / 2;
// how far a leaf turns, how far in from the opening's side it hangs, and how far back from the room's wall
export const HUNG = { turn: 1.62, side: 0.06, back: 0.05 };
// those that open into the room on their other side, by their rooms
const OTHER = new Set(['council1-ballroom1']);
const FRAME = { n: [0, 0.3, 0], s: [0, -0.3, Math.PI], w: [0.3, 0, T], e: [-0.3, 0, -T] };

// each at the middle of its sill, its room lying toward yaw: { id, a, b, into, x, y, z, yaw, w, h, size, open }
export const DOORS_OF = (() => {
  const wall = (q, side) => ({ n: q.z0, s: q.z1, w: q.x0, e: q.x1 })[side];
  const all = [
    ...DOORS.filter((d) => !d.look && !d.arch && !d.rail && !d.plain),
    ...OUTER.map((d) => ({ a: d.room, b: 'out', axis: 'x', at: wall(roomBy(d.room), d.side), c: d.c, y: roomBy(d.room).y, w: d.w, h: d.h })),
  ];
  return all.map((d, i) => {
    const id = `${d.a}-${d.b}`;
    const into = d.b !== 'out' && OTHER.has(id) ? d.b : d.a;
    const q = roomBy(into);
    const side = d.axis === 'x' ? (d.at === q.z0 ? 'n' : 's') : d.at === q.x0 ? 'w' : 'e';
    const [dx, dz, yaw] = FRAME[side];
    const [x, z] = d.axis === 'x' ? [d.c, d.at + dz] : [d.at + dx, d.c];
    // the front door and the stair towers' stand open, and one here and there
    return { id: `${id}-${i}`, a: d.a, b: d.b, into, x, y: d.y, z, yaw, w: d.w, h: d.h, size: `${d.w}x${d.h}`, kind: 'great', pair: true, open: d.b === 'out' ? d.a === 'hall1' : d.a.startsWith('stairs') || (i * 7) % 4 === 1 };
  });
})();
// every size there is, as [wide, high]
export const SIZES = [...new Set(DOORS_OF.map((d) => d.size))].map((s) => s.split('x').map(Number));

// how wide one leaf is
export const leafWide = (d) => d.w / 2 - HUNG.side - 0.012;
// where the leaf on side k hangs and how it is turned when open 0..1
export function leafAt(d, k, open) {
  const [lx, lz] = [k * (d.w / 2 - HUNG.side), -HUNG.back];
  const [c, s] = [Math.cos(d.yaw), Math.sin(d.yaw)];
  return { x: d.x + lx * c + lz * s, z: d.z - lx * s + lz * c, yaw: d.yaw + k * HUNG.turn * open, w: leafWide(d) };
}
