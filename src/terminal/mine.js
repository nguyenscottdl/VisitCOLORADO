// Under the valley: riding the old mine's cages down their shafts, and walking in the cave and the tunnels below

import { createWalker, WALK } from '../world/walk.js';
import { SITES, SHAFT, SHAFTS, shaftNear, worldToSite, siteToWorld } from '../world/sites.js';
import { caveLand, caveSolids, caveDeck, FEET, toFoot, within } from '../world/cave.js';
import { TUNNELS, near, at as way } from '../world/drifts.js';
import { onLogs } from '../world/leavings.js';
import { createLift } from '../world/lift.js';
import { KEYS, LEVER } from '../world/levers.js';
import { STABLE } from '../world/gardenplan.js';
import { createCaveHolo } from '../world/caveholo.js';
import { TERMINAL } from '../world/forecourt.js';

const ROOM = SHAFT.cage / 2 - 0.36;
// how deep the cage hangs when the cave comes into view instead of the house
export const SEAM = 3.6;
// what the end of each lift is called, above
export const ENDS = { tarn: 'the lake house', lab: 'the lab', gate: 'the manor’s stable', stacks: 'the Stacks' };

// a floor the size of the cage, for walking about in it
const cageLand = { below: true, size: 200, edge: { x: ROOM, zMin: -ROOM, zMax: ROOM }, height: () => 0, slope: () => 0 };

// land: the valley; top: its walker; manor: what one of the lifts comes up in, if it is there
export function createMine({ land, top, manor = null }) {
  const site = SITES.find((s) => s.id === SHAFT.site);
  // every lift: its shaft above, its foot below, and its floor's height
  const stops = SHAFTS.map((shaft) => {
    const place = SITES.find((s) => s.id === shaft.site);
    return { id: shaft.site, shaft, site: place, foot: FEET.find((f) => f.id === shaft.site), floor: land.height(place.x, place.z) + shaft.floor };
  });
  // the one whose top is in the manor's stable, in that place's metres
  const high = { id: 'gate', manor: true, shaft: { ...SHAFT, x: 0, z: 0 }, site: STABLE.lift, foot: FEET.find((f) => f.id === 'gate'), floor: 0.1 };
  stops.push(high);
  const lift = createLift();
  const caged = createWalker({ land: cageLand });
  let cave = null;
  let where = 'above';
  let walked = 0;
  let stop = stops[0];
  // stands a walker somewhere, looking as given
  const stand = (w, x, z, yaw, pitch, feet) => {
    w.place(x, z, yaw, feet);
    w.look(0, (w.pose.pitch - pitch) / WALK.look);
  };
  // from a cage's middle to the valley's metres and the cave's, and the first of them back
  const up = (x, z) => siteToWorld(stop.site, stop.shaft.x + x, stop.shaft.z + z);
  const down = (x, z) => {
    const [c, s] = [Math.cos(stop.foot.yaw), Math.sin(stop.foot.yaw)];
    return [stop.foot.x + x * c + z * s, stop.foot.z - x * s + z * c];
  };
  const toCage = (x, z) => {
    const [lx, lz] = worldToSite(stop.site, x, z);
    return [lx - stop.shaft.x, lz - stop.shaft.z];
  };
  const caveWalker = () => (cave ??= createWalker({ land: caveLand(), plan: { solids: caveSolids() }, deck: caveDeck, yaw: Math.PI }));
  const now = () => (where === 'above' ? top : where === 'cage' ? caged : caveWalker());
  // the lift nearest you, its cage waiting at your level
  function here() {
    if (where === 'cage') return stop;
    const { pos } = now().pose;
    const far = (s) => Math.hypot(s.foot.x - pos[0], s.foot.z - pos[2]);
    const id = where === 'above' ? shaftNear(pos[0], pos[2]).site : stops.reduce((a, b) => (far(b) < far(a) ? b : a)).id;
    if (id !== stop.id) lift.use((stop = stops.find((s) => s.id === id)).foot.deep);
    return stop;
  }
  // where you stand from the nearest cage's middle, and which way you face there
  function local() {
    here();
    const { pos, yaw } = now().pose;
    return where === 'above' ? [...toCage(pos[0], pos[2]), yaw - stop.site.yaw] : [...toFoot(stop.foot, pos[0], pos[2]), yaw - stop.foot.yaw];
  }
  // whether you stand on the floor its cage waits at, not in a room over it
  const level = () => where !== 'above' || Math.abs(top.pose.pos[1] - WALK.eye - here().floor) < 1;
  // the same as a place in the cage, or null out of it
  function inside() {
    if (where === 'cage') return null;
    const [x, z] = local();
    if (!level()) return null;
    return Math.max(Math.abs(x), Math.abs(z)) < SHAFT.cage / 2 ? [x, z] : null;
  }
  // sets off from (x, z) in the cage, looking as given there
  function off([x, z], yaw, pitch, still) {
    if (!lift.ride({ still })) return;
    stand(caged, x, z, yaw, pitch);
    where = 'cage';
    if (still) arrive();
  }
  function ride(still) {
    const at = inside();
    if (at) off(at, local()[2], now().pose.pitch, still);
  }
  // its lever, where the cage waits
  function handle() {
    const lab = stop.id === 'lab';
    const [x, y, z] = lab ? [KEYS.x, where === 'below' ? KEYS.up : KEYS.down, KEYS.z] : [LEVER.mine[0], LEVER.mine[1] + 0.6, LEVER.mine[2]];
    const [px, pz] = where === 'below' ? down(x, z) : up(x, z);
    return { x: px, y: (where === 'below' ? stop.foot.y : stop.floor) + y, z: pz };
  }
  const says = (to) => ({ key: 'E', hand: handle(), text: `${stop.id === 'lab' ? 'press the button' : 'pull the lever'} · ride ${to}` });
  function arrive() {
    const { pos, yaw, pitch } = caged.pose;
    if (lift.side === 'bottom') {
      stand(caveWalker(), ...down(pos[0], pos[2]), yaw + stop.foot.yaw, pitch);
      where = 'below';
    } else if (stop.manor) {
      const [x, z] = up(pos[0], pos[2]);
      where = 'above';
      manor?.enter({ x, z, yaw: yaw + stop.site.yaw, pitch });
    } else {
      stand(top, ...up(pos[0], pos[2]), yaw + stop.site.yaw, pitch, stop.floor);
      where = 'above';
    }
  }
  return {
    lift,
    names: ENDS,
    // the map of the caves: the computer that has it, its lines, and it as a hologram
    computer: TERMINAL,
    hologram: createCaveHolo,
    get where() {
      return where;
    },
    // which lift you are at, by its place above
    get at() {
      return here().id;
    },
    // the tunnel you are in, by where it leads, or null
    get tunnel() {
      if (where !== 'below') return null;
      const { pos } = now().pose;
      const q = near(pos[0], pos[2]);
      return within(q) ? q.t.id : null;
    },
    // a spot a little way into each tunnel and one at its lift, for the dev panel
    get tunnels() {
      return TUNNELS.flatMap((t) => [['tunnel', 16], ['lift', t.long - 9]].map(([what, s]) => {
        const p = way(t, s);
        return { id: `mine-${t.id}-${what}`, name: `mine: ${ENDS[t.id].replace(/^the /, '')} ${what}`, x: p.x, z: p.z, yaw: p.yaw + Math.PI, below: true };
      }));
    },
    // what a step down here lands on
    underfoot: (x, z) => (onLogs(x, z) ? 'wood' : 'stone'),
    // off the valley's ground: riding or in the cave
    get away() {
      return where !== 'above';
    },
    // whoever walks now
    get walker() {
      return now();
    },
    // what E does here: { key, text, act }, or only a word of what it is, or null
    offer(still = false) {
      if (where === 'cage') return null;
      if (inside() && stop.manor && !manor?.ready()) return { text: 'the old mine lift · its lever will not move yet' };
      if (inside()) return { ...says(where === 'above' ? 'down the mine' : `up to ${ENDS[stop.id]}`), act: () => ride(still) };
      const [x, z, facing] = local();
      return level() && z > 0 && z < 3.4 && Math.abs(x) < 1.6 && Math.cos(facing) > 0.6 ? { text: 'the old mine lift · step in' } : null;
    },
    // what E does in the manor's stable, for whoever stands there as { pos, yaw, pitch }
    board({ pos, yaw, pitch }, still = false) {
      if (where !== 'above') return null;
      const [x, z] = worldToSite(high.site, pos[0], pos[2]);
      const facing = yaw - high.site.yaw;
      if (Math.max(Math.abs(x), Math.abs(z)) >= SHAFT.cage / 2) return z > 0 && z < 3.4 && Math.abs(x) < 1.6 && Math.cos(facing) > 0.6 ? { text: 'the old mine lift · step in' } : null;
      stop = high;
      return { ...says('down the mine'), act: () => {
        stop = high;
        lift.put('top');
        lift.use(high.foot.deep);
        manor.leave();
        off([x, z], facing, pitch, still);
      } };
    },
    // whether the lift up to the manor is not far off down here, so the manor should be made
    get nearManor() {
      return where === 'below' && Math.hypot(now().pose.pos[0] - high.foot.x, now().pose.pos[2] - high.foot.z) < 70;
    },
    // one moment; returns what to draw, as view() does
    step(dt, ask = {}, opts = {}) {
      lift.step(dt);
      let pose = now().step(dt, ask, opts);
      if (where === 'cage' && !lift.moving) (arrive(), (pose = { ...now().pose, steps: pose.steps }));
      walked = dt;
      return this.view(pose, opts.reduced);
    },
    // the scene and where your eyes are in it: the valley's metres, or the cave's
    view(pose = now().pose, still = false) {
      const { yaw, pitch, speed, steps, swing } = pose;
      const more = { yaw, pitch, speed, steps: walked ? steps : [], swing, lift: here().id, depth: lift.depth, lamp: lift.swing, works: { arm: lift.arm, gate: lift.gate, way: lift.way } };
      if (where === 'above') return { scene: 'valley', pos: pose.pos, ...more };
      if (where === 'below') return { scene: 'cave', pos: pose.pos, ...more };
      // the cage shivers on its chain
      const s = still ? 0 : lift.pace;
      const [x, y, z] = pose.pos;
      const eye = y + 0.012 * s * Math.sin(lift.depth * 5.3) * Math.sin(lift.depth * 1.7);
      if (lift.depth >= SEAM) {
        const [cx, cz] = down(x, z);
        return { scene: 'cave', ...more, pos: [cx, stop.foot.y + lift.deep - lift.depth + eye, cz], yaw: yaw + stop.foot.yaw };
      }
      const [wx, wz] = up(x, z);
      const it = { ...more, pos: [wx, stop.floor - lift.depth + eye, wz], yaw: yaw + stop.site.yaw };
      if (!stop.manor) return { scene: 'valley', ...it };
      return { scene: 'manor', ...it, cage: { mine: true, x: stop.site.x, y: stop.floor - lift.depth, z: stop.site.z, yaw: stop.site.yaw, swing: lift.swing, arm: lift.arm } };
    },
    // puts you in the cave as you were
    enter({ x, z, yaw, pitch }) {
      where = 'below';
      stand(caveWalker(), x, z, yaw, pitch);
      lift.put('bottom');
      lift.use(here().foot.deep);
    },
    // puts you back on the valley's ground, the cage with you
    leave() {
      where = 'above';
      lift.put('top');
      lift.use(here().foot.deep);
    },
    // where you are, to be kept: the end of the ride you are on, or null above
    get kept() {
      if (where === 'above' || (where === 'cage' && lift.side === 'bottom' && !stop.manor)) return null;
      const { pos, yaw, pitch } = now().pose;
      if (where === 'cage' && lift.side === 'bottom') return { x: stop.site.x, z: stop.site.z, yaw: yaw + stop.site.yaw, pitch, feet: stop.floor, manor: true };
      if (where === 'below') return { x: pos[0], z: pos[2], yaw, pitch, below: true };
      const [x, z] = down(pos[0], pos[2]);
      return { x, z, yaw: yaw + stop.foot.yaw, pitch, below: true };
    },
    // where the lift you are riding up lets you out, or null
    get rising() {
      if (where !== 'cage' || lift.side !== 'bottom' || stop.manor) return null;
      const { pos, yaw, pitch } = caged.pose;
      const [x, z] = up(pos[0], pos[2]);
      return { x, z, yaw: yaw + stop.site.yaw, pitch };
    },
    // open ground outside the lake house, for the pod
    get door() {
      const [x, z] = siteToWorld(site, 14, 2.65);
      return { x, z, yaw: site.yaw + Math.PI / 2 };
    },
  };
}
