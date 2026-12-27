// The way up to the manor: in at the Raven Gate's small door, along the tunnel, up in the lift, and about its house and gardens

import { createWalker, WALK } from '../world/walk.js';
import { SITES, siteToWorld, worldToSite } from '../world/sites.js';
import { WICKET } from '../world/oldgate.js';
import { CELLAR, DESK, DOORS, FLOORS, FOOT, HALLS, HATCH, HEAD, KINDS, ROOMS, SHAFT, TUNNEL, cellarFloor, cellarSolids, floorUnder, furnitureOf, houseSolids, inCellar, inTunnel, placeAt, roomBy, tunnelSolids } from '../world/manorplan.js';
import { BYRE, COACHES, GAZEBOS, GREENHOUSE, LODGE, MAZE, PALMS, PLOTS, STABLE, TOMB, YARD, gardenFloor, gardenSolids, groundAt, pathAt } from '../world/gardenplan.js';
import { LEVER } from '../world/levers.js';
import { DOORS_OF } from '../world/manordoors.js';
import { createSwings } from '../world/swings.js';
import { createLift } from '../world/lift.js';
import { aimAt } from '../world/aim.js';
import { createManorHolo } from '../world/manorholo.js';

const ROOM = SHAFT.room - 0.36;
// how high over the tunnel the cage hangs when the shaft under the lodge comes into view instead
const SEAM = 30;
const CELL = 6;
const cap = (s) => s.replace(/^./, (c) => c.toUpperCase());
const cageLand = { below: true, size: 200, edge: { x: ROOM, zMin: -ROOM, zMax: ROOM }, height: () => 0, slope: () => 0 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const landOf = {
  below: true,
  size: 1400,
  edge: { x: 640, zMin: -104, zMax: 141 },
  height: (x, z) => (inTunnel(x) ? 0 : inCellar(x) ? cellarFloor(x, z) : groundAt(x, z)),
  slope: () => 0,
  hold: (x, z) => (inTunnel(x) ? [clamp(x, TUNNEL.x - 3.4, TUNNEL.x + 3.4), clamp(z, FOOT.z - 1.3, 0.2)] : inCellar(x) ? [clamp(x, CELLAR.x - CELLAR.w + 0.6, CELLAR.x + CELLAR.w - 0.6), clamp(z, CELLAR.z0 + 0.6, CELLAR.end - 0.5)] : [clamp(x, YARD.x0 + 1, YARD.x1 - 1), clamp(z, YARD.z0 + 1, YARD.z1 - 1)]),
};

// what is bumped into, found by the square of ground it stands on
function createGrid() {
  const cells = new Map();
  const none = [];
  const key = (i, j) => i * 4096 + j;
  return {
    add(list) {
      for (const b of list) {
        const turned = Math.abs(Math.sin(2 * (b.yaw ?? 0))) > 1e-3 || Math.abs(Math.sin(b.yaw ?? 0)) > 0.5;
        const r = Math.hypot(b.w, b.d) / 2;
        const [hw, hd] = turned ? [r, r] : [b.w / 2, b.d / 2];
        const far = WALK.radius + 0.4;
        for (let i = Math.floor((b.x - hw - far) / CELL); i <= Math.floor((b.x + hw + far) / CELL); i++)
          for (let j = Math.floor((b.z - hd - far) / CELL); j <= Math.floor((b.z + hd + far) / CELL); j++) (cells.get(key(i, j)) ?? cells.set(key(i, j), []).get(key(i, j))).push(b);
      }
    },
    at: (x, z) => cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? none,
  };
}

const within = (q, x, z, e = 0) => x > q.x0 - e && x < q.x1 + e && z > q.z0 - e && z < q.z1 + e;
const about = (q, x, z) => Math.abs(x - q.x) < q.w / 2 && Math.abs(z - q.z) < q.d / 2;
// what the place at (x, y, z) is called, or ''
export function manorName(x, y, z) {
  const at = placeAt(x, y, z);
  if (at === 'tunnel') return 'The tunnel under the mountain';
  if (at === 'cellar') return 'The cellar of the manor';
  if (at !== 'out') {
    const { kind } = roomBy(at);
    return kind === 'corridor' || kind === 'stairs' ? '' : cap(KINDS[kind]);
  }
  if (within(LODGE, x, z)) return 'The lodge of the manor';
  if (about(TOMB, x, z)) return 'The family tomb';
  if (about(GREENHOUSE, x, z)) return 'The greenhouse';
  if (about(PALMS, x, z)) return 'The palm house';
  if (about(BYRE, x, z)) return 'The animals’ house';
  if (about(STABLE, x, z)) return 'The stable of the manor';
  if (about(COACHES, x, z)) return 'The coach house';
  if (GAZEBOS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r)) return 'The gazebo';
  const names = { tombs: 'The graveyard', roses: 'The rose garden', kitchen: 'The kitchen garden', glass: 'The glass garden', maze: 'The hedge maze' };
  for (const [id, q] of Object.entries(PLOTS)) if (within(q, x, z)) return names[id];
  return Math.abs(x) < 24 && z > 30 ? 'The court of the manor' : '';
}
// what a step there lands on
const SOFT = new Set(['reception', 'theatre']);
const HARD = new Set(['hall', 'stairs', 'throne', 'audience', 'council', 'ceremony']);
export function soundOf(x, y, z) {
  const at = placeAt(x, y, z);
  if (at === 'tunnel' || at === 'cellar') return 'stone';
  if (at !== 'out') {
    const { kind } = roomBy(at);
    return SOFT.has(kind) ? 'earth' : HARD.has(kind) ? 'stone' : 'wood';
  }
  if (gardenFloor(x, z) !== null || within(LODGE, x, z)) return 'stone';
  return pathAt(x, z) < 0 ? 'packed' : 'deep';
}

// a spot in each kind of room, each garden and the tunnel, for the dev panel
export function manorStops() {
  const out = [
    { id: 'manor-gate-tunnel', name: 'tunnel', x: TUNNEL.x, z: -2.2, yaw: 0 },
    { id: 'manor-lift', name: 'lift', x: FOOT.x, z: FOOT.z + 5, yaw: 0 },
    { id: 'manor-lodge', name: 'lodge', x: 0, z: 121, yaw: 0 },
    { id: 'manor-cellar', name: 'computer cellar', x: CELLAR.x, z: 9.4, yaw: 0 },
    { id: 'manor-court', name: 'court', x: 0, z: 84, yaw: 0 },
    { id: 'manor-stable', name: 'stable and mine lift', x: STABLE.x, z: STABLE.z - STABLE.d / 2 - 2, yaw: Math.PI },
    { id: 'manor-yard', name: 'stone ball', x: 20.5, z: -44.6, yaw: Math.PI },
    { id: 'manor-chess', name: 'chess yard', x: -20.5, z: -44.6, yaw: Math.PI },
    { id: 'manor-camp', name: 'tents', x: 38, z: 127, yaw: -Math.PI / 2 },
    { id: 'manor-graves', name: 'graveyard', x: -30.5, z: 80, yaw: Math.PI / 2 },
    { id: 'manor-roses', name: 'rose garden', x: 31, z: 80, yaw: -Math.PI / 2 },
    { id: 'manor-kitchen', name: 'kitchen garden', x: -78.6, z: -9, yaw: Math.PI / 2 },
    { id: 'manor-palms', name: 'palm house', x: 86, z: 10, yaw: -Math.PI / 2 },
    { id: 'manor-byre', name: 'animals', x: 89, z: -38, yaw: -Math.PI / 2 },
    { id: 'manor-maze', name: 'maze', x: MAZE.mid?.[0] ?? 0, z: MAZE.mid?.[1] ?? -70, yaw: 0 },
  ];
  const seen = new Set();
  for (const q of [ROOMS.find((r) => r.kind === 'hall'), ...HALLS]) {
    if (seen.has(q.kind)) continue;
    seen.add(q.kind);
    const d = DOORS.find((e) => !e.look && (e.a === q.id || e.b === q.id));
    const [cx, cz] = [(q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2];
    const [x, z] = d.axis === 'x' ? [d.c, d.at + 1.3 * Math.sign(cz - d.at)] : [d.at + 1.3 * Math.sign(cx - d.at), d.c];
    out.push({ id: `manor-${q.kind}`, name: KINDS[q.kind].replace(/^(the|a|an) /, ''), room: q.id, x, z, feet: q.y, yaw: Math.atan2(x - cx, z - cz) });
  }
  return out.map((s) => ({ pitch: 0.04, ...s, manor: true, group: 'the manor' }));
}

// the mine and the manor as one: whichever you are in answers for both
export function eitherWay(mine, manor) {
  const on = () => (manor.away ? manor : mine);
  return {
    manor,
    names: mine.names,
    get computer() {
      return on().computer;
    },
    get hologram() {
      return on().hologram;
    },
    tunnels: mine.tunnels,
    get door() {
      return mine.door;
    },
    get at() {
      return mine.at;
    },
    get lift() {
      return on().lift;
    },
    get where() {
      return on().where;
    },
    get away() {
      return on().away;
    },
    get walker() {
      return on().walker;
    },
    get tunnel() {
      return on().tunnel ?? null;
    },
    get kept() {
      return on().kept;
    },
    get rising() {
      return on().rising ?? null;
    },
    underfoot: (x, z) => on().underfoot(x, z),
    get nearManor() {
      return !manor.away && Boolean(mine.nearManor);
    },
    offer: (still) => on().offer(still) ?? (manor.away ? (manor.where === 'manor' ? mine.board?.(manor.walker.pose, still) : null) : mine.away ? null : manor.offer(still)) ?? null,
    // one moment; where the lift has just let you out on the other side, that side is what you see
    step(...a) {
      const was = on();
      const v = was.step(...a);
      return on() === was ? v : { ...v, ...on().view() };
    },
    view: (...a) => on().view(...a),
    enter(s) {
      if (s.manor) (mine.leave(), manor.enter(s));
      else (manor.leave(), mine.enter(s));
    },
    leave() {
      mine.leave();
      manor.leave();
    },
  };
}

// when lightning runs through the red sky at second s: how bright it is, 0..1, and the number of the stroke
const STORM = 21;
export function lightning(s) {
  const n = Math.floor(s / STORM);
  const dice = (k) => { const v = Math.sin(n * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v); };
  if (dice(1) < 0.45) return { n: -1, flash: 0, late: 0 };
  const t = s - n * STORM - 2 - 14 * dice(2);
  if (t < 0) return { n: -1, flash: 0, late: 0 };
  const beat = (at, k) => (t > at ? k * Math.exp(-(t - at) / 0.09) : 0);
  return { n, flash: Math.min(1, beat(0, 0.7) + beat(0.13 + 0.1 * dice(3), 1) + beat(0.42, 0.45 * dice(4))), late: t - 1.2 - 2.4 * dice(5) };
}

// land: the valley; top: its walker; slip({ go, ready, now }): fades out, does go once it is black, and in again when ready says so; there(id): whether that piece of the manor is made; marks(): what stands in it to bump into; things(): its instruments, which play(of) sounds
export function createManor({ land, top, slip, there = () => true, marks = () => [], things = () => [], play = () => {}, sound = () => {}, still = false }) {
  const site = SITES.find((s) => s.id === 'gate');
  const lift = createLift({ side: 'bottom' });
  lift.use(SHAFT.deep);
  const caged = createWalker({ land: cageLand });
  const grid = createGrid();
  grid.add([...houseSolids(), ...gardenSolids(), ...tunnelSolids(), ...cellarSolids()]);
  // the leaves of its doors
  const leaves = createSwings(DOORS_OF, { still, sound });
  let read = 0;
  // the furniture as it comes
  function furnish() {
    const all = marks();
    if (all.length > read) grid.add(furnitureOf(all.slice(read)));
    read = all.length;
  }
  const under = { height: (x, z, level) => (inTunnel(x) ? 0 : inCellar(x) ? cellarFloor(x, z) : (floorUnder(x, z, level) ?? gardenFloor(x, z))), walls: (x, z) => grid.at(x, z), get rim() { return leaves.rim; } };
  let inner = null;
  const walker = () => (inner ??= createWalker({ land: landOf, under, x: 0, z: 118 }));
  // 'above' in the valley, 'in' the tunnel or the manor, or in the 'cage'
  let where = 'above';
  let walked = 0;
  const stand = (w, x, z, yaw, pitch, feet) => {
    w.place(x, z, yaw, feet);
    w.look(0, (w.pose.pitch - pitch) / WALK.look);
  };
  const now = () => (where === 'above' ? top : where === 'cage' ? caged : walker());
  const end = () => (lift.side === 'bottom' ? FOOT : HEAD);
  // a place in the cage by the shaft's end it is at, and back
  const out = (e, x, z) => [e.x + x * Math.cos(e.yaw) + z * Math.sin(e.yaw), e.z - x * Math.sin(e.yaw) + z * Math.cos(e.yaw)];
  const into = (e, x, z) => {
    const [dx, dz] = [x - e.x, z - e.z];
    return [dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw), dx * Math.sin(e.yaw) + dz * Math.cos(e.yaw)];
  };
  const ready = () => ['cage', 'well', 'court', 'land', 'house', 'hedges', 'stable', 'hoist'].every(there);
  function ride(still) {
    const { pos, yaw, pitch } = walker().pose;
    const e = end();
    if (!lift.ride({ still })) return;
    stand(caged, ...into(e, pos[0], pos[2]), yaw - e.yaw, pitch);
    where = 'cage';
    if (still) arrive();
  }
  function arrive() {
    const { pos, yaw, pitch } = caged.pose;
    const e = end();
    where = 'in';
    stand(walker(), ...out(e, pos[0], pos[2]), yaw + e.yaw, pitch, 0);
  }
  // its lever, at the shaft's end it waits at
  const handle = (e) => { const [x, y, z] = LEVER.manor; const [px, pz] = out(e, x, z); return { x: px, y: y + 0.6, z: pz }; };
  // in through the small door, and out by it again
  const goIn = () => slip({ ready: () => there('tunnel') && there('cage'), go: () => {
    where = 'in';
    lift.put('bottom');
    stand(walker(), TUNNEL.x + WICKET.x, -0.9, 0, 0.02, 0);
  } });
  // down behind the iron door in the hall, and up again
  const goDown = () => slip({ ready: () => there('cellar'), go: () => stand(walker(), CELLAR.x, CELLAR.end - 0.9, 0, -0.12, CELLAR.top) });
  const goUp = () => slip({ go: () => stand(walker(), HATCH.x, HATCH.z + 1, Math.PI, 0.04, FLOORS[0]) });
  const goOut = () => slip({ go: () => {
    where = 'above';
    const [x, z] = siteToWorld(site, WICKET.x, 1.7);
    stand(top, x, z, site.yaw + Math.PI, 0);
  } });
  return {
    lift,
    doors: leaves,
    // the computer in the cellar that has the manor's map, and that map as a hologram
    computer: DESK,
    hologram: createManorHolo,
    // 'tunnel', 'cellar', 'manor' for its house and grounds, 'cage' or 'above'
    get where() {
      const x = now().pose.pos[0];
      return where === 'in' ? (inTunnel(x) ? 'tunnel' : inCellar(x) ? 'cellar' : 'manor') : where;
    },
    get away() {
      return where !== 'above';
    },
    get walker() {
      return now();
    },
    // what this place is called, or ''
    get place() {
      return where === 'in' ? manorName(...now().pose.pos) : '';
    },
    // which room you are in, 'out' or 'tunnel'
    get room() {
      return where === 'in' ? placeAt(...now().pose.pos) : 'tunnel';
    },
    underfoot: (x, z) => soundOf(x, now().pose.pos[1], z),
    // whether you stand near enough to the gate that the manor should be made
    near: (x, z) => Math.hypot(x - site.x, z - site.z) < 60,
    // what E does here: { key, text, act, said }, or only a word of what it is, or null
    offer(still = false) {
      if (where === 'cage') return null;
      const { pos, yaw } = now().pose;
      if (where === 'above') {
        const [x, z] = worldToSite(site, pos[0], pos[2]);
        return Math.abs(x - WICKET.x) < 0.85 && z > 0 && z < 2.6 && Math.cos(yaw - site.yaw) > 0.5 ? { key: 'E', text: 'open the small door', act: goIn, said: 'You are in the tunnel behind the gate.' } : null;
      }
      if (inTunnel(pos[0]) && pos[2] > -2.6 && Math.abs(pos[0] - TUNNEL.x - WICKET.x) < 1.3 && Math.cos(yaw) < -0.5) return { key: 'E', text: 'go back out through the gate', act: goOut, said: 'You are outside the Raven Gate.' };
      if (inCellar(pos[0])) return pos[2] > CELLAR.end - 1.8 && Math.cos(yaw) < -0.5 ? { id: 'hatch', key: 'E', hand: { x: CELLAR.x, z: CELLAR.end - 0.1, wide: 0.6, tall: 1 }, text: 'go back up to the hall', act: goUp, said: 'You are in the great hall.' } : null;
      if (Math.abs(pos[1] - FLOORS[0] - WALK.eye) < 0.5 && Math.abs(pos[0] - HATCH.x) < 1 && pos[2] > HATCH.z && pos[2] < HATCH.z + 2.2 && Math.cos(yaw) > 0.5) return { id: 'hatch', key: 'E', hand: { x: HATCH.x, z: HATCH.z, wide: 0.6, tall: 1 }, text: 'open the iron door', act: goDown, said: 'A stair goes down under the house.' };
      const keys = things().find((q) => Math.abs(q.y - pos[1]) < 1.2 && aimAt(pos, yaw, 0, { x: q.x, z: q.z, wide: 0.8, reach: 2.2 }) < 1);
      if (keys) return { id: 'keys', key: 'E', x: keys.x, z: keys.z, wide: 0.8, text: `play the ${keys.of}`, act: () => play(keys.of), said: `You play the ${keys.of}.` };
      const door = leaves.offer(pos[0], pos[2], yaw, pos[1] - WALK.eye);
      if (door) return { ...door, said: /open/.test(door.text) ? 'The doors swing open.' : 'The doors swing shut.' };
      const e = end();
      const [x, z] = into(e, pos[0], pos[2]);
      if (Math.abs(pos[1] - WALK.eye) > 1) return null;
      const up = lift.side === 'bottom';
      if (Math.max(Math.abs(x), Math.abs(z)) < SHAFT.room) return ready() ? { key: 'E', hand: handle(e), text: `pull the lever · ride ${up ? 'up to the manor' : 'down to the tunnel'}`, act: () => ride(still), said: 'The cage runs on its chain.' } : { text: 'the old lift · its chain is still winding' };
      return z > 0 && z < 3.6 && Math.abs(x) < 1.6 && Math.cos(yaw - e.yaw) > 0.6 ? { text: 'the old lift · step in' } : null;
    },
    // one moment; returns what to draw, as view() does
    step(dt, ask = {}, opts = {}) {
      furnish();
      lift.step(dt);
      leaves.step(dt);
      let pose = now().step(dt, ask, opts);
      if (where === 'cage' && !lift.moving) (arrive(), (pose = { ...now().pose, steps: pose.steps }));
      walked = dt;
      return this.view(pose, opts.reduced);
    },
    // where your eyes are in the manor's metres, and where the cage hangs
    view(pose = now().pose, still = false) {
      const { yaw, pitch, speed, steps, swing } = pose;
      const more = { pitch, speed, steps: walked ? steps : [], swing, depth: 0, lamp: lift.swing };
      if (where === 'above') return { scene: 'valley', pos: pose.pos, yaw, ...more };
      const high = lift.deep - lift.depth;
      const e = where === 'cage' ? (high < SEAM ? FOOT : HEAD) : end();
      const y = e === FOOT ? high : high - lift.deep;
      const cage = { x: e.x, y, z: e.z, yaw: e.yaw, swing: lift.swing, arm: lift.arm };
      if (where === 'in') return { scene: 'manor', pos: pose.pos, yaw, cage, doors: leaves, ...more };
      // the cage shivers on its chain
      const s = still ? 0 : lift.pace;
      const [x, up, z] = pose.pos;
      const [wx, wz] = out(e, x, z);
      return { scene: 'manor', doors: leaves, ...more, pos: [wx, y + up + 0.012 * s * Math.sin(lift.depth * 5.3) * Math.sin(lift.depth * 1.7), wz], yaw: yaw + e.yaw, cage };
    },
    // puts you straight somewhere in it
    enter({ x, z, yaw, pitch = 0, feet = 0 }) {
      furnish();
      where = 'in';
      lift.put(inTunnel(x) ? 'bottom' : 'top');
      stand(walker(), x, z, yaw, pitch, inCellar(x) ? cellarFloor(x, z) : feet);
    },
    leave() {
      where = 'above';
    },
    // whether all of it is made that you see from anywhere, for those who come straight to a room
    ready: () => ready() && ROOMS.every((q) => there(q.id)),
    // open ground in front of the gate, for whoever comes down by other ways
    get door() {
      const [x, z] = siteToWorld(site, WICKET.x, 2.2);
      return { x, z, yaw: site.yaw + Math.PI };
    },
    // where you are, to be kept: the end of the ride you are on, or null in the valley
    get kept() {
      if (where === 'above') return null;
      const { pos, yaw, pitch } = now().pose;
      if (where === 'in') return { x: pos[0], z: pos[2], yaw, pitch, feet: pos[1] - WALK.eye, manor: true };
      const e = lift.side === 'bottom' ? HEAD : FOOT;
      const [x, z] = out(e, pos[0], pos[2]);
      return { x, z, yaw: yaw + e.yaw, pitch, feet: 0, manor: true };
    },
  };
}
