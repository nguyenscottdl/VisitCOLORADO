// What stands between the places: the covered bridge, the water tower, rock shelters, stranded cars, power lines, roadside fences and guardrails

import { bridge, bridgeRamp, waterTower, shelter, car, fallen, corduroy, LOGS } from './relics.js';
import { pylon, wire, fence, guardrail, signboard, mast } from './works.js';
import { SITES } from './sites.js';
import { fenceWalls } from './fences.js';

// the covered bridge: its deck over the shore, the foot of the log road up to it, and how far out you can walk, in its own metres
export const BRIDGE = { x: -196, z: 178.5, yaw: Math.PI, deck: 1.15, foot: 12.4, end: -11.6 };
const plans = new WeakMap();
const local = (it, x, z) => {
  const [dx, dz, c, s] = [x - it.x, z - it.z, Math.cos(it.yaw), Math.sin(it.yaw)];
  return [dx * c - dz * s, dx * s + dz * c];
};
const world = (it, x, z) => [it.x + x * Math.cos(it.yaw) + z * Math.sin(it.yaw), it.z - x * Math.sin(it.yaw) + z * Math.cos(it.yaw)];

// points beside a road, off metres to one side and gap apart, from a to b metres along it (from its far end when negative), clear of places by room metres and of other roads
function beside(land, to, off, gap, a, b, room = 0) {
  const p = land.roads.find((r) => r.to === to)?.points;
  if (!p) return [];
  const out = [];
  const long = p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
  [a, b] = [a, b].map((v) => (v < 0 ? long + v : v));
  let [walked, next] = [0, a];
  for (let i = 1; i < p.length - 1; i++) {
    walked += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (walked < next || walked > b) continue;
    next += gap;
    const [dx, dz] = [p[i + 1][0] - p[i - 1][0], p[i + 1][1] - p[i - 1][1]];
    const l = Math.hypot(dx, dz) || 1;
    const [x, z] = [p[i][0] - (dz / l) * off, p[i][1] + (dx / l) * off];
    if (SITES.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + room)) continue;
    if (land.roads.some((r) => r.points.some(([px, pz]) => Math.hypot(px - x, pz - z) < Math.abs(off) - 1.5))) continue;
    out.push([x, z, Math.atan2(dx, dz)]);
  }
  return out;
}

// a line of points cut wherever one is missing, short bits dropped
function runs(points) {
  const out = [[]];
  for (const p of points) {
    const last = out.at(-1).at(-1);
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) > 6) out.push([]);
    out.at(-1).push(p);
  }
  return out.filter((r) => r.length > 2);
}

// every item with its place and builder, its walls in world metres, and whether a point lies on one
export function planScenery(land) {
  if (!land?.lake || !land.roads?.length || land.size < 2000) return { items: [], solids: [], clear: () => true, logs: () => 0, deck: () => -Infinity };
  if (plans.has(land)) return plans.get(land);
  const items = [];
  const walls = [];
  const put = (id, x, z, yaw, r, build, solid = [], keep = []) => {
    const it = { id, x, z, yaw, r, build, keep: keep.map(([a, b, q]) => [...world({ x, z, yaw }, a, b), q]) };
    items.push(it);
    for (const [a, b, w, d, t = 0, only = null] of solid) {
      const [wx, wz] = world(it, a, b);
      walls.push({ x: wx, z: wz, w, d, yaw: yaw + t, ...only });
    }
    return it;
  };
  const on = (it) => {
    const h = land.height(it.x, it.z);
    return (a, b) => land.height(...world(it, a, b)) - h;
  };
  const { deck, foot, end } = BRIDGE;
  const shore = land.height(BRIDGE.x, BRIDGE.z);
  // the piers hold you on the ice, the rails and the break up on the deck
  const [onIce, onDeck] = [{ hi: shore + 0.7 }, { lo: shore + 0.7 }];
  const over = put('bridge', BRIDGE.x, BRIDGE.z, BRIDGE.yaw, 40, (f, g) => bridge(f, { deck, foot, g, ice: land.lake.h - shore }), [[-2.6, 1.2, 1.3, 3], [2.6, 1.2, 1.3, 3], [0, 0, 4, 1.4, 0, onIce], [0, -11, 5.6, 1.9, 0, onIce], [0, -24, 5.6, 1.9], [0.7, -28, 5, 5], [-2.45, -6, 0.3, 14], [2.45, -6, 0.3, 14], [0, end - 0.5, 5.2, 0.4, 0, onDeck], [-2.13, 7.2, 0.16, 10.4], [2.13, 7.2, 0.16, 10.4]], [[0, 4, 9], [0, 12, 4]]);
  const up = on(over);
  put('watertower', -106, 108, 0.3, 11, (f, g) => waterTower(f, 'snowed', { g }), Array.from({ length: 6 }, (_, i) => [4.6 * Math.cos((i / 6) * Math.PI * 2), 4.6 * Math.sin((i / 6) * Math.PI * 2), 0.8, 0.8]).concat([[0, 0, 0.9, 0.9]]), [[0, 0, 9]]);
  const rocks = [[-2.6, -1.4, 3, 3.6], [2.7, -1.2, 2.8, 3.2], [0, -3.6, 5, 2.2], [3.9, 0.9, 1.9, 1.7], [-4.1, 0.7, 2.2, 1.9], [5.4, -1.6, 2.8, 2.6], [-5.6, -2, 3, 2.8], [-1.5, 5.4, 7.4, 0.6, 0.35]];
  put('shelter', 40, 25, -2.1, 12, shelter, rocks, [[0, 0, 11]]);
  // the far one's fire has gone out
  put('shelter', 122, -300, 2.2, 12, shelter, rocks, [[0, 0, 11]]).out = true;
  const cars = [[-23.5, 37, 0.4, 'crooked'], [-52, 106, 2.4, 'snowed'], [-65, -65, 0.9, 'normal'], [206, 2, -0.6, 'destroyed'], [96, -470, 0.2, 'snowed']];
  for (const [x, z, t, s] of cars) put('car', x, z, t, 5, (f) => car(f, 0, 0, 0, s, { kind: s === 'normal' ? 'steel' : 'car', tone: s === 'snowed' ? 1.4 : 1 }), [[0, 0, 1.9, 4.6]], [[0, 0, 4]]);
  // things that lie along the slope they stand on
  for (const it of items) it.lies = it.id === 'car';
  // power lines along the camp and lab roads, wires from pole to pole
  for (const [to, off, a, b, states] of [['camp', 10, 34, 118, ['normal', 'crooked', 'snowed', 'normal']], ['lab', -10, 30, 112, ['snowed', 'normal', 'destroyed', 'crooked']]]) {
    const p = beside(land, to, off, 27, a, b);
    if (p.length < 2) continue;
    const it = put('line', p[0][0], p[0][1], 0, 120, (f) => {
      const g = on(it);
      const hangs = p.map(([x, z, t], i) => {
        const [lx, lz] = local(it, x, z);
        return pylon(f, lx, lz, t, states[i % states.length], { h: 8.4, y: g(lx, lz), can: i === 1 });
      });
      for (let i = 1; i < hangs.length; i++) for (let k = 0; k < 5; k++) {
        const down = states[(i - 1) % states.length] === 'destroyed' || states[i % states.length] === 'destroyed';
        if (down && k % 2) continue;
        wire(f, hangs[i - 1][k], hangs[i][k], down ? 1.1 : 0.55 + 0.1 * k, 0.012);
      }
    });
    it.keep = p.map(([x, z]) => [x, z, 3]);
    for (const [x, z] of p) walls.push({ x, z, w: 0.4, d: 0.4, yaw: 0 });
  }
  // fences and rails beside the roads
  const logged = [];
  // one item for each unbroken run of it, so none crosses another road
  const strip = (id, to, off, a, b, build) => runs(beside(land, to, off, 3, a, b)).map((p) => {
    const it = put(id, p[0][0], p[0][1], 0, 60, (f) => build(f, p.map(([x, z]) => local(it, x, z)), on(it)));
    it.keep = p.map(([x, z]) => [x, z, 2]);
    // its snow is part of it
    if (id === 'corduroy') (it.plain = true), logged.push(p);
    return it;
  });
  for (const [to, off, a, b, style, state] of [['camp', -8.5, 40, 74, 'wire', 'crooked'], ['camp', -8.5, 80, 100, 'board', 'snowed'], ['lab', 8.5, 34, 62, 'board', 'crooked'], ['chapel', 9, 60, 96, 'wire', 'normal']]) {
    for (const it of strip('fence', to, off, a, b, (f, p, g) => fence(f, p, style, state, g))) {
      it.fence = [it.keep.map(([x, z]) => local(it, x, z)), style, state];
      for (const [x, z, w, d, yaw] of fenceWalls(it.fence)) walls.push({ x: it.x + x, z: it.z + z, w, d, yaw });
    }
  }
  // a log road over the soft ground by the lake
  strip('corduroy', 'tarn', 0, -82, -48, (f, p, g) => corduroy(f, p, g));
  strip('corduroy', 'row', 0, -78, -50, (f, p, g) => corduroy(f, p, g));
  // the main road: rails on both sides in stretches, and street lamps down it, first on one side and then on the other
  const S4 = ['normal', 'snowed', 'crooked', 'destroyed'];
  const whole = 640;
  const posts = [];
  const railed = [];
  for (let from = 26, n = 0; from < whole; from += 88, n++) {
    const rails = [];
    for (const [off, a, b, state] of [[5.5, 0, 52, S4[n % 3]], [-5.5, 30, 82, S4[(n + 1) % 4]]])
      for (const p of runs(beside(land, 'gate', off, 3, from + a, Math.min(whole, from + b), 5))) rails.push([off > 0 ? p.reverse() : p, state]);
    railed.push(...rails.map(([p]) => p));
    const lamps = [[6.7, 8], [-6.7, 41], [6.7, 72]].flatMap(([off, a], i) => beside(land, 'gate', off, 99, from + a, from + a + 24).slice(0, 1).map((p) => [p, off, (n * 3 + i) % 11 === 7 ? 'destroyed' : S4[(n * 2 + i) % 3]]));
    const first = rails[0]?.[0][0] ?? lamps[0]?.[0];
    if (!first) continue;
    const it = put('road', first[0], first[1], 0, 62, (f) => {
      const g = on(it);
      for (const [p, state] of rails) guardrail(f, p.map(([x, z]) => local(it, x, z)).map(([x, z]) => [x, g(x, z), z]), state);
      for (const [[x, z, t], off, state] of lamps) {
        const [lx, lz] = local(it, x, z);
        const q = t + (Math.sign(off) * Math.PI) / 2;
        mast(f, lx, lz, q, state, { y: g(lx, lz), low: (a, b) => g(lx + a * Math.cos(q) + b * Math.sin(q), lz - a * Math.sin(q) + b * Math.cos(q)) - g(lx, lz) });
      }
    });
    it.keep = [...rails.flatMap(([p]) => p.map(([x, z]) => [x, z, 2])), ...lamps.map(([[x, z]]) => [x, z, 3])];
    for (const [p, state] of rails)
      for (let i = 1; i < p.length && state !== 'destroyed'; i++) {
        const [a, b] = [p[i - 1], p[i]];
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        walls.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, w: 0.25, d: Math.hypot(dx, dz), yaw: Math.atan2(dx, dz), rail: true });
      }
    for (const [[x, z]] of lamps) walls.push({ x, z, w: 0.5, d: 0.5, yaw: 0 }), posts.push([x, z]);
  }
  // the same lamps, shorter, down the other trails
  for (const [to, off, gap, a, b] of [['camp', 6.4, 34, 46, 112], ['lab', -6.4, 22, 30, 112], ['lake', 6, 42, 66, 210], ['chapel', -6, 48, 96, 410], ['row', 6, 44, 380, 500]])
    beside(land, to, off, gap, a, b).forEach(([x, z, t], i) => {
      // the cars are left in the dark, and the main road has its own
      if (cars.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 24) || posts.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 9)) return;
      const state = i % 5 === 3 ? 'destroyed' : S4[(i * 2 + to.length) % 3];
      put('lantern', x, z, t + (Math.sign(off) * Math.PI) / 2, 4, (f, g) => mast(f, 0, 0, 0, state, { h: 5, low: g }), [[0, 0, 0.5, 0.5]], [[0, 0, 2.6]]);
    });
  // signs where the later trails leave the old roads
  for (const [to, off, a, name] of [['lake', 6.5, 196, 'to-lake']]) {
    const [q] = beside(land, to, off, 9, a, a + 60);
    if (q) put(name, q[0], q[1], q[2] + Math.PI, 5, (f) => signboard(f, 0, 0, 0, 'snowed', { w: 2.2, h: 0.6, y: 2, name }), [[-1.55, 0, 0.3, 0.3], [1.55, 0, 0.3, 0.3]], [[0, 0, 4]]);
  }
  for (const [x, z, t, l] of [[-52, 78, 0.7, 9], [66, -270, 2, 8], [-210, 152, 1.1, 10], [240, 28, 0.3, 9]]) {
    const it = put('log', x, z, t, 7, (f, g) => fallen(f, 0, 0, 0, l, g), [[0, 0, l, 0.7]], [[0, 0, 5]]);
    it.lies = true;
  }
  const spots = items.flatMap((it) => it.keep);
  // how far you are onto a log road at (x, z), 0..1, up over its edge in a step
  const logs = (x, z, edge = 0.7) => {
    let k = 0;
    for (const p of logged) for (let i = 1; i < p.length; i++) {
      const [[ax, az], [bx, bz]] = [p[i - 1], p[i]];
      const l = Math.hypot(bx - ax, bz - az);
      const [dx, dz] = [(bx - ax) / l, (bz - az) / l];
      const s = (x - ax) * dx + (z - az) * dz;
      const off = Math.abs((x - ax) * dz - (z - az) * dx);
      const past = Math.max(i === 1 ? -s : -s - 0.4, i === p.length - 1 ? s - l : s - l - 0.4, 0);
      if (off < LOGS.wide / 2 + edge && past < edge) k = Math.max(k, Math.min(1, (LOGS.wide / 2 + edge - off) / edge) * (1 - past / edge));
    }
    return k;
  };
  // the height of the bridge, the log road up to it and the others at (x, z)
  const deckAt = (x, z) => {
    const [a, b] = local(over, x, z);
    const on = logs(x, z);
    if (on) return land.height(x, z) + LOGS.top * on;
    if (Math.abs(a) > 2.3 || b < end - 0.6 || b > foot) return -Infinity;
    return shore + (b < 1.2 ? deck + 0.04 : bridgeRamp(b, deck, foot, up));
  };
  const plan = { items, rails: railed, solids: walls, logs, deck: deckAt, clear: (x, z, rad = 0) => !spots.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + rad) };
  plans.set(land, plan);
  return plan;
}
