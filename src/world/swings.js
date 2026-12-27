// The doors in the open that swing: where they hang, what they stop while shut, and what E does at them

import { SITES, siteToWorld } from './sites.js';
import { leafAt } from './manordoors.js';

// each at the middle of its sill in its site's metres, its outside toward turn; hung on its left seen from outside unless right
const HUNG = [{ id: 'stillwater', site: 'tarn', at: [5.2, 1.6], floor: 0.1, turn: Math.PI / 2, w: 1.2, h: 2.13, kind: 'board' }];
// seconds from shut to open
const TIME = 0.8;
const ease = (t) => t * t * (3 - 2 * t);
export const WIDE = 1.45;

// where they stand in the valley: { id, x, y, z, yaw, w, h, kind, right }
export const valleySwings = (land) => HUNG.map((q) => {
  const s = SITES.find((k) => k.id === q.site);
  const [x, z] = siteToWorld(s, ...q.at);
  return { ...q, x, y: land.height(s.x, s.z) + q.floor, z, yaw: s.yaw + q.turn };
});

export function createSwings(doors, { still = false, sound = () => {} } = {}) {
  const want = doors.map((q) => +Boolean(q.open));
  const at = [...want];
  const nothing = [];
  // the leaf as a block: across the way while shut, along the wall's normal once open
  const shut = doors.map((q) => ({ x: q.x, z: q.z, w: q.w, d: 0.12, yaw: q.yaw, lo: q.y - 1, hi: q.y + q.h }));
  const wide = doors.map((q) => {
    if (q.pair) return [-1, 1].map((k) => {
      const { x, z, yaw, w } = leafAt(q, k, 1);
      return { x: x - (k * w * Math.cos(yaw)) / 2, z: z + (k * w * Math.sin(yaw)) / 2, w, d: 0.07, yaw, lo: q.y - 0.5, hi: q.y + q.h };
    });
    const k = q.right ? 1 : -1;
    const [lx, lz] = [k * (q.w / 2 - 0.03), -q.w / 2];
    return { x: q.x + lx * Math.cos(q.yaw) + lz * Math.sin(q.yaw), z: q.z - lx * Math.sin(q.yaw) + lz * Math.cos(q.yaw), w: 0.07, d: q.w, yaw: q.yaw, lo: q.y - 1, hi: q.y + q.h };
  });
  let rim = nothing;
  const lay = () => (rim = doors.flatMap((_, i) => (at[i] > 0.75 ? wide[i] : shut[i])));
  if (doors.length) lay();
  return {
    doors,
    height: () => null,
    walls: () => null,
    get rim() {
      return rim;
    },
    // how far door i is open, 0..1
    open: (i) => ease(at[i]),
    put(i, on) {
      at[i] = want[i] = +on;
      lay();
    },
    step(dt) {
      let moved = false;
      for (let i = 0; i < at.length; i++) if (at[i] !== want[i]) {
        at[i] = still ? want[i] : Math.max(0, Math.min(1, at[i] + (Math.sign(want[i] - at[i]) * dt) / TIME));
        if (Math.abs(at[i] - want[i]) < 1e-6) at[i] = want[i];
        if (at[i] === 0) sound('shut', doors[i].kind);
        moved = true;
      }
      if (moved) lay();
      return moved;
    },
    // what E does at the door you stand at and look to, or null; y: how high your feet are
    offer(x, z, yaw, y = null) {
      for (let i = 0; i < doors.length; i++) {
        const q = doors[i];
        const [dx, dz] = [q.x - x, q.z - z];
        const far = Math.hypot(dx, dz);
        if (far > (q.pair ? 2.2 : 1.9) || (y !== null && Math.abs(y - q.y) > 1)) continue;
        if (far > 0.5 && (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / far < 0.5) continue;
        return {
          id: `swing-${q.id}`, key: 'E', x: q.x, z: q.z, wide: 0.6, text: want[i] ? 'close the door' : 'open the door',
          act: () => {
            want[i] = 1 - want[i];
            if (want[i]) sound('open', q.kind);
          },
        };
      }
      return null;
    },
  };
}
