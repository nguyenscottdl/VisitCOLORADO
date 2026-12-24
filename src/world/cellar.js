// The cellar under the lake house: its stairs, what stops you down there, and the trapdoor over it

import { SITES, CELLAR, SHAFT, worldToSite, siteToWorld } from './sites.js';

export { CELLAR };
const { stair } = CELLAR;
const ROOM = 0.1;
const PIT = SHAFT.w / 2;
const SIDE = stair.w / 2;
const STEEP = (ROOM - CELLAR.floor) / (stair.top - stair.foot);
const [W, D] = [CELLAR.x1 - CELLAR.x0, CELLAR.z1 - CELLAR.z0];
const [CX, CZ] = [(CELLAR.x0 + CELLAR.x1) / 2, (CELLAR.z0 + CELLAR.z1) / 2];
// what stops you below, [x, z, w, d, turn] in the house's metres: the dirt, the stairs' sides, the lift's place in the back wall, the posts and what is kept there
const BELOW = [
  [CELLAR.x0 - 0.4, CZ, 1, D + 2],
  [CELLAR.x1 + 0.4, CZ, 1, D + 2],
  [(CELLAR.x0 - 0.9 + SHAFT.x - PIT) / 2, CELLAR.z0 - 0.4, SHAFT.x - PIT - CELLAR.x0 + 0.9, 1],
  [(CELLAR.x1 + 0.9 + SHAFT.x + PIT) / 2, CELLAR.z0 - 0.4, CELLAR.x1 + 0.9 - SHAFT.x - PIT, 1],
  [CX, CELLAR.z1 + 0.4, W + 2, 1],
  ...[-1, 1].map((k) => [stair.x + k * (SIDE + 0.05), (stair.top + stair.foot) / 2 + 0.2, 0.1, stair.top - stair.foot + 0.4]),
  ...[-1, 1].map((k) => [SHAFT.x + k * 1.42, SHAFT.z, 0.14, 2.9]),
  [SHAFT.x, SHAFT.z - 1.42, 2.9, 0.14],
  ...CELLAR.posts.map(([x, z]) => [x, z, 0.22, 0.22]),
  ...CELLAR.kept,
];
// round the opening while it is open, for whoever walks above
const mid = stair.top - stair.mouth / 2;
const RIM = [...[-1, 1].map((k) => [stair.x + k * (SIDE + 0.05), mid, 0.1, stair.mouth]), [stair.x, stair.top - stair.mouth - 0.05, stair.w + 0.2, 0.1]];
const NONE = [];

export function createCellar(land) {
  const s = SITES.find((q) => q.id === CELLAR.site);
  const base = land.height(s.x, s.z);
  const block = ([lx, lz, w, d, turn = 0]) => {
    const [x, z] = siteToWorld(s, lx, lz);
    return { x, z, w, d, yaw: s.yaw + turn };
  };
  const [walls, rim] = [BELOW.map(block), RIM.map(block)];
  let open = 0;
  let want = 0;
  const local = (x, z) => worldToSite(s, x, z);
  const under = (feet) => feet < base + ROOM - 0.25;
  const inside = (lx, lz, by = 0) => (Math.abs(lx - CX) < W / 2 + by && Math.abs(lz - CZ) < D / 2 + by) || (Math.abs(lx - SHAFT.x) < PIT + 0.1 && Math.abs(lz - SHAFT.z) < PIT + 0.1);
  const onStairs = (lx, lz) => Math.abs(lx - stair.x) <= SIDE && lz < stair.top && lz > stair.foot;
  const api = {
    // the floor under feet at that height, or null where it is not the cellar's
    height(x, z, feet) {
      const [lx, lz] = local(x, z);
      if (!inside(lx, lz, 0.5)) return null;
      const down = under(feet);
      if (onStairs(lx, lz) && (down || (open > 0.5 && lz > stair.top - stair.mouth))) return base + ROOM - (stair.top - lz) * STEEP;
      return down ? base + CELLAR.floor : null;
    },
    // what stops you there instead of the house's walls, or null above
    walls(x, z, feet) {
      return under(feet) && inside(...local(x, z), 0.5) ? walls : null;
    },
    get rim() {
      return open > 0.05 || want ? rim : NONE;
    },
    // whether eyes at pos are below the house's floor
    holds([x, y, z]) {
      return y < base + ROOM + 0.4 && inside(...local(x, z), 0.5);
    },
    // how far the trapdoor is up, 0..1
    get open() {
      return open;
    },
    put(up) {
      open = want = up ? 1 : 0;
    },
    step(dt) {
      open += Math.sign(want - open) * Math.min(Math.abs(want - open), dt * 0.9);
    },
    // what E does at the trapdoor: { key, text, act }, or a word about it, or null
    offer({ pos, yaw }, still = false) {
      const [lx, lz] = local(pos[0], pos[2]);
      if (Math.abs(pos[1] - base - 1.2) > 0.5 || !inside(lx, lz, 1.4)) return null;
      const [dx, dz] = [lx - stair.x, lz - mid];
      const gap = Math.hypot(Math.max(0, Math.abs(dx) - SIDE), Math.max(0, Math.abs(dz) - stair.mouth / 2));
      if (gap > 1.15) return null;
      if (gap < 0.2 && !want) return { text: 'a trapdoor · step off it' };
      const a = yaw - s.yaw;
      if ((dx * Math.sin(a) + dz * Math.cos(a)) / (Math.hypot(dx, dz) || 1) < 0.3) return null;
      return {
        key: 'E',
        text: want ? 'let the trapdoor down' : 'lift the trapdoor',
        act: () => {
          want = want ? 0 : 1;
          if (still) open = want;
        },
      };
    },
    // a spot at the foot of the stairs, for the dev panel
    get spot() {
      const [x, z] = siteToWorld(s, stair.x - 1.7, stair.foot + 1.5);
      return { x, z, yaw: s.yaw, feet: base + CELLAR.floor };
    },
  };
  return api;
}
