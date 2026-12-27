// How much of the sun or the big body clears the mountains from each part of the lake, so the ice mirrors it only while it does

import { hidden } from './flare.js';

export const MIRROR = 17;
// metres it goes past the shore, and where up and down the disc it looks
const PAST = 8;
const DISC = [-0.8, -0.4, 0, 0.4, 0.8];
// how many spots are looked from each time, and how far the light may jump before all are, as a cosine
const EACH = 4;
const JUMP = Math.cos(0.03);

export function createMirror(land) {
  const { x, z, r, h } = land.lake;
  const half = r + PAST;
  const step = (2 * half) / (MIRROR - 1);
  const data = new Uint8Array(MIRROR * MIRROR).fill(255);
  let next = 0;
  let last = null;
  // looks from spot k toward a disc R radians wide
  function look(k, [dx, dy, dz], R) {
    const eye = [x - half + (k % MIRROR) * step, h + 0.2, z - half + Math.floor(k / MIRROR) * step];
    const flat = Math.hypot(dx, dz) || 1;
    let n = 0;
    for (const s of DISC) {
      const el = Math.atan2(dy, flat) + s * R;
      if (!hidden(land, eye, [(dx / flat) * Math.cos(el), Math.sin(el), (dz / flat) * Math.cos(el)])) n++;
    }
    const v = Math.round((255 * n) / DISC.length);
    if (data[k] === v) return false;
    data[k] = v;
    return true;
  }
  return {
    // one byte a spot, 255 where all of the light gets there
    data,
    at: [x, z, half],
    // follows the light in the way dir, R radians wide, a few spots at a time; whether anything changed
    turn(dir, R = 0) {
      const all = !last || last[0] * dir[0] + last[1] * dir[1] + last[2] * dir[2] < JUMP;
      if (all) last = [...dir];
      let changed = false;
      for (let n = all ? data.length : EACH; n > 0; n--) {
        if (look(next, dir, R)) changed = true;
        next = (next + 1) % data.length;
        if (!next) last = [...dir];
      }
      return changed;
    },
  };
}
