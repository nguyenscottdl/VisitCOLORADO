// Walking in the apartment house: which of its floors you are on, its stairs, its lift, and what stops you on each

import { SITES, siteToWorld, worldToSite } from './sites.js';
import { HIGH, LIFT, SHELL, fixed, storey, takes } from './highplan.js';
import { BUTTONS, createTowerLift, nameOf } from './towerlift.js';

const { w: W, d: D, n: N, floor: F, stair, door } = HIGH;
const FLIGHT = [stair.z1 - stair.land, stair.z0 + stair.land];
const STEP = 1.7;

export function createHighrise(land, { sound = () => {} } = {}) {
  const s = SITES.find((q) => q.id === HIGH.site);
  const [cx, cz] = siteToWorld(s, HIGH.x, HIGH.z);
  const me = { x: cx, z: cz, yaw: s.yaw + HIGH.turn };
  const ground = land.height(cx, cz);
  const base = ground + HIGH.base;
  const at = (x, z) => siteToWorld(me, x, z);
  const local = (x, z) => worldToSite(me, x, z);
  const inside = (x, z) => Math.abs(x) < W / 2 && Math.abs(z) < D / 2;
  const onStairs = (x, z) => Math.abs(x - stair.x) < stair.w / 2 && z > stair.z0 - 0.3 && z < stair.z1;
  const storeyOf = (feet) => (feet > 1e6 ? 0 : Math.max(0, Math.min(N, Math.floor((feet - base + 0.6) / F))));
  const lift = createTowerLift({ sound });
  // how far the glass doors of the entrance stand open, and whether somebody is before them
  let front = 0;
  let come = false;
  // in the shaft: the cab, and the way between it and the hall
  const inShaft = (x, z) => Math.abs(x - LIFT.x) < LIFT.w / 2 + 0.05 && z > LIFT.z - LIFT.d / 2 - 0.05 && z < LIFT.sill - 0.18;
  const inWay = (x, z) => Math.abs(x - LIFT.x) < LIFT.door / 2 + 0.12 && Math.abs(z - (LIFT.sill - 0.18)) < 0.4;
  const list = [];
  // everything that stops you on storey k, in its own metres
  const storeyWalls = (k) => (list[k] ??= [
    ...(k ? [...SHELL, [door.x, D / 2 + 0.1, door.w + 0.2, 0.5]] : SHELL),
    ...fixed(k),
    // the rail between the flights, and what shuts the way down from the ground and up from the top
    [stair.x, (FLIGHT[0] + FLIGHT[1]) / 2, 0.1, FLIGHT[0] - FLIGHT[1]],
    ...(k === 0 ? [[stair.x + stair.w / 4, FLIGHT[0] - 0.1, stair.w / 2, 0.14]] : []),
    ...(k === N ? [[stair.x - stair.w / 4, FLIGHT[0] - 0.1, stair.w / 2, 0.14]] : []),
    ...storey(k).things.map(([what, x, z, turn, how]) => [x, z, ...takes(what, how), turn]),
  ].map(([x, z, w, d, yaw = 0]) => ({ x, z, w, d, yaw })));
  const put = (b) => {
    const [x, z] = at(b.x, b.z);
    return { x, z, w: b.w, d: b.d, yaw: me.yaw + b.yaw };
  };
  const walls = Array.from({ length: N + 1 }, (_, k) => storeyWalls(k).map(put));
  // the same with the lift's doors shut
  const shut = walls.map((q) => [...q, put({ x: LIFT.x, z: LIFT.sill - 0.18, w: LIFT.door + 0.1, d: 0.2, yaw: 0 })]);
  return {
    base,
    rim: [],
    at,
    local,
    fixed,
    storeyWalls,
    storeyOf,
    lift,
    get front() { return front; },
    // the floor under feet at that height, or null outside
    height(x, z, feet) {
      const [lx, lz] = local(x, z);
      if (!inside(lx, lz)) {
        // the broken steps up to its door
        const t = (lz - D / 2) / STEP;
        return Math.abs(lx - door.x) < door.w / 2 + 0.2 && t >= 0 && t < 1 && !(feet > base + 2 && feet < 1e6) ? Math.max(land.height(x, z), base - HIGH.base * t) : null;
      }
      if (inShaft(lx, lz)) return base + lift.y;
      if (!onStairs(lx, lz)) return base + storeyOf(feet) * F;
      const t = Math.max(0, Math.min(1, (FLIGHT[0] - lz) / (FLIGHT[0] - FLIGHT[1])));
      const off = (lx < stair.x ? 0.5 : -0.5) * F * t;
      if (feet > 1e6) return base;
      return base + off + Math.max(0, Math.min(N, Math.round((feet - base - off) / F))) * F;
    },
    walls(x, z, feet) {
      if (!inside(...local(x, z))) return null;
      const k = storeyOf(feet);
      return (lift.open(k) ? walls : shut)[k];
    },
    // a moment of its lift; pos: your eyes
    step(dt, [x, y, z], eye) {
      const [lx, lz] = local(x, z);
      const here = inside(lx, lz) && y > base - 1 && y < base + (N + 2) * F;
      // you came to in it: it is where you are
      if (here && inShaft(lx, lz) && !lift.moving && Math.abs(y - eye - base - lift.y) > 0.6) lift.put(storeyOf(y - eye));
      const near = Math.abs(lx - door.x) < door.w / 2 + 0.9 && Math.abs(lz - D / 2) < 3.2 && Math.abs(y - eye - base) < 1.6;
      if (near !== come) sound('front');
      come = near;
      front = Math.max(0, Math.min(1, front + (come ? dt : -dt) / 0.7));
      lift.step(dt, here && inWay(lx, lz) && storeyOf(y - eye) === lift.at);
    },
    // whether eyes at pos are in the cab
    riding: ([x, y, z]) => inShaft(...local(x, z)) && Math.abs(y - base - lift.y - 1.1) < 1.2,
    // what you can do about the lift from where you stand: call it, or press a button in it
    offer({ pos: [x, y, z], yaw }, eye = 1.1) {
      const [lx, lz] = local(x, z);
      if (!inside(lx, lz) || y < base || y > base + (N + 1) * F) return null;
      const k = storeyOf(y - eye);
      const floor = base + k * F;
      const spot = (u, v, h, more) => { const [px, pz] = at(u, v); return { x: px, z: pz, y: h, ...more }; };
      if (inShaft(lx, lz)) {
        if (lift.moving) return [];
        const press = (to) => () => lift.go(to);
        const from = lift.to ?? lift.at;
        const keys = BUTTONS.filter((q) => q.k !== from).map((q) => ({ id: `lift-${q.k}`, key: 'E', aimed: true, ...spot(LIFT.x + q.x, LIFT.z + q.z, base + lift.y + q.y, { wide: 0.045, tall: 0.045, reach: 1.7 }), text: `press the button for ${nameOf(q.k)}`, act: press(q.k) }));
        const rows = [[N, 'ride up to the roof'], [0, 'ride down to the hall']].filter(([to]) => to !== from).map(([to, text]) => ({ id: `lift-to-${to}`, key: 'E', last: true, text, act: press(to) }));
        return [...keys, ...rows];
      }
      if (Math.abs(lx - LIFT.x) > 1.6 || lz < LIFT.sill || lz > LIFT.sill + 1.9 || lift.open(k) || lift.to === k) return null;
      const [bx, bz] = at(LIFT.x + LIFT.door / 2 + 0.24, LIFT.sill);
      const off = Math.atan2(x - bx, z - bz) - yaw;
      if (Math.cos(off) < 0.35) return null;
      return [{ id: 'lift-call', key: 'E', ...spot(LIFT.x + LIFT.door / 2 + 0.24, LIFT.sill + 0.02, floor + 1.1, { wide: 0.12, tall: 0.2 }), text: 'call the lift', act: () => lift.go(k) }];
    },
    // the lookout at its top, facing the monolith
    top: (([x, z]) => ({ x, z, yaw: me.yaw + 2.14, feet: base + N * F }))(at(-4.4, 3.4)),
    // whether eyes at pos have one of its floors over them
    cover: ([x, y, z]) => inside(...local(x, z)) && y < base + N * F + 0.5,
    // how high your feet are if you are in it, or null
    feet: ([x, y, z], eye) => (inside(...local(x, z)) ? y - eye : null),
  };
}

// two of these as one, the first that knows a spot answering for it
export const either = (a, b) => ({
  height: (x, z, feet) => a.height(x, z, feet) ?? b.height(x, z, feet),
  walls: (x, z, feet) => a.walls(x, z, feet) ?? b.walls(x, z, feet),
  get rim() {
    const [p, q] = [a.rim, b.rim];
    return !q.length ? p : !p.length ? q : [...p, ...q];
  },
});
