import { test, ok, eq } from './run.js';
import * as tiny from '../../src/world/tiny.js';
import { createForge } from '../../src/world/forge.js';
import { makeRoom, pack } from '../../src/world/make.js';
import { SHAPES } from '../../src/world/houses.js';
import { cabin } from '../../src/world/yama.js';
import { motel, store } from '../../src/world/stopover.js';
import { sento } from '../../src/world/sento.js';
import { FLAT_FRONTS } from '../../src/world/highplan.js';
import { FRONTS, PANES } from '../../src/world/fronts.js';
import { HOMES, MOTEL } from '../../src/world/homes.js';
import { DOORS, INSIDES, LOW, floorIn, footprint, insideSolids, levelsOf } from '../../src/world/rooms.js';

// the panes of a wall, gathered into windows: { front: [[middle, from, wide, high]…] … }, across w and d deep, shifted by x
const GLASS = /^glow:(window|windowcold|dead|frost|dull|nightglass)\d*$/;
function windowsOf(parts, w, d, { x = 0, reach = 0.6, glass = GLASS } = {}) {
  const found = { front: [], back: [], left: [], right: [] };
  for (const p of parts) if (glass.test(p.kind)) for (let t = 0; t < p.index.length; t += 3) {
    const pts = [0, 1, 2].map((k) => [0, 1, 2].map((a) => p.position[3 * p.index[t + k] + a] - (a ? 0 : x)));
    const flat = (a) => Math.max(...pts.map((q) => q[a])) - Math.min(...pts.map((q) => q[a])) < 0.02;
    const mid = (a) => (pts[0][a] + pts[1][a] + pts[2][a]) / 3;
    const wall = flat(2) && Math.abs(Math.abs(mid(2)) - d / 2) < reach && Math.abs(mid(0)) < w / 2 ? (mid(2) > 0 ? 'front' : 'back') : flat(0) && Math.abs(Math.abs(mid(0)) - w / 2) < reach && Math.abs(mid(2)) < d / 2 ? (mid(0) > 0 ? 'right' : 'left') : null;
    if (!wall) continue;
    const a = wall === 'front' || wall === 'back' ? 0 : 2;
    let box = [Math.min(...pts.map((q) => q[a])), Math.max(...pts.map((q) => q[a])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[1]))];
    const near = (q) => q[0] < box[1] + 0.25 && q[1] > box[0] - 0.25 && q[2] < box[3] + 0.25 && q[3] > box[2] - 0.25;
    for (let hit = found[wall].findIndex(near); hit >= 0; hit = found[wall].findIndex(near)) {
      const [q] = found[wall].splice(hit, 1);
      box = [Math.min(box[0], q[0]), Math.max(box[1], q[1]), Math.min(box[2], q[2]), Math.max(box[3], q[3])];
    }
    found[wall].push(box);
  }
  return Object.entries(found).flatMap(([wall, list]) => list.filter(([a, b, p, q]) => (b - a) * (q - p) > 0.12).map(([a, b, p, q]) => [wall, (a + b) / 2, p, b - a, q - p]));
}
// what of a has no like in b: the same wall, the same place, about the same size
const alone = (a, b, slack = 0.3) => a.filter(([w, u, y, wide, high]) => !b.some(([w2, u2, y2, a2, h2]) => w2 === w && Math.abs(u - u2) < slack && Math.abs(y + high / 2 - y2 - h2 / 2) < slack && Math.abs(wide - a2) < 0.5));
const say = (list) => list.map(([w, u, y]) => `${w} ${u.toFixed(1)} at ${y.toFixed(1)}`).join(', ');

const forge = (fn) => { const f = createForge(tiny, 5, { dry: true }); fn(f); return pack(f).parts; };
const outsides = {
  cabin: () => [cabinOf({}), {}], row: () => [cabinOf({ w: 4.4, d: 3.9, h: 2.25, rise: 1.65 }), {}],
  rowhall: () => [cabinOf({ w: 7.8, d: 6, h: 2.8, rise: 2.3, panes: PANES.hall }), {}],
  ...Object.fromEntries(['cottage', 'tall', 'shop', 'works', 'hall', 'signal', 'halt', 'kura'].map((shape) => [shape, () => [forge((f) => SHAPES[shape].build(f, { shape, state: 'sound', inside: 'x', n: 1, up: true })), {}]])),
  store: () => [forge((f) => store(f, { id: 'store' })), { reach: 0.2 }], pumps: () => [forge((f) => store(f, { id: 'fuel', pumps: true })), { reach: 0.2 }],
  sento: () => [forge((f) => sento(f, { n: 1 })), { reach: 0.2 }],
  unit: () => [forge((f) => motel(f)), { x: -(MOTEL.rooms * MOTEL.unit + MOTEL.office) / 2 + MOTEL.unit / 2 }],
  office: () => [forge((f) => motel(f)), { x: (MOTEL.rooms * MOTEL.unit) / 2 }],
};
const cabinOf = (o) => forge((f) => cabin(f, 0, 0, 0, 'normal', { lit: true, ...o }));

test('fronts: every building has its windows where the plan of its front says', () => {
  for (const [name, F] of Object.entries(FRONTS).filter(([k]) => !FLAT_FRONTS[k])) {
    const [parts, o] = outsides[name]();
    const there = windowsOf(parts, F.w, F.d, { reach: 0.35, ...o }).filter(([, , y]) => F.up || y < 3);
    const told = [...F.windows, ...(F.up ?? [])];
    // of a smashed one hardly any glass is left
    eq(say(alone(told.filter((q) => !q[5]), there)), '', `${name}: not there`);
    const shards = told.filter((q) => q[5]);
    eq(say(alone(there, told).filter(([w, u]) => !shards.some((q) => q[0] === w && Math.abs(q[1] - u) < q[3] / 2))), '', `${name}: not in the plan`);
  }
});

test('interiors: behind every door is the inside of the house it belongs to', () => {
  const wants = (q) => {
    const h = HOMES.find((s) => q.id === s.id || q.id.startsWith(`${s.id}-`));
    if (!h) return q.id.startsWith('row') ? (q.id === 'row-3' ? 'rowhall' : 'row') : q.id === 'camp-4' ? 'sento' : q.id.startsWith('camp') ? 'cabin' : null;
    if (h.what === 'motel') return q.id.endsWith(`-${MOTEL.rooms + 1}`) ? 'office' : 'unit';
    if (h.what === 'store') return h.id === 'fuel' ? 'pumps' : 'store';
    const { shape } = h.houses.find((s) => s.inside === q.inside && `${h.id}${s.n ? `-${s.n}` : ''}` === q.id);
    return shape === 'lone' ? 'cabin' : shape;
  };
  for (const q of DOORS) if (wants(q)) eq(INSIDES[q.inside].of, wants(q), q.id);
});

test('interiors: every room has the size, the door and the windows its house has outside', () => {
  for (const [id, R] of Object.entries(INSIDES)) {
    if (!R.of) continue;
    const F = FRONTS[R.of];
    ok(F.w - R.w > 0.1 && F.w - R.w < 0.65 && F.d - R.d > 0.1 && F.d - R.d < 0.65, `${id}: ${R.w} × ${R.d} in a house of ${F.w} × ${F.d}`);
    ok(R.h < F.h + 0.05, `${id}: ${R.h} m high under eaves at ${F.h}`);
    const { parts, marks } = makeRoom(tiny, id);
    const door = marks.find((m) => m.name === 'door');
    ok(door && Math.abs(door.at[12] - F.door) < 0.12, `${id}: its door is at ${door?.at[12]}, outside at ${F.door}`);
    const low = R.kind === 'house' ? LOW : 0;
    // the glass of the door itself is not a window
    const there = windowsOf(parts, R.w, R.d, { reach: 0.45, glass: /^glow:frost$/ }).filter(([w, u, y, , high]) => !(w === 'front' && Math.abs(u - F.door) < 0.3 && high > 1.8)).map(([w, u, y, a, b]) => [w, u, y + low, a, b]);
    const told = [...F.windows, ...(R.up ? F.up : [])];
    eq(say(alone(told.filter((q) => !q[5]), there, 0.35)), '', `${id}: outside but not inside`);
    eq(say(alone(there, told, 0.35)), '', `${id}: inside but not outside`);
  }
});

test('interiors: the rooms of a house join up, hold what they should, and nothing stands in anything', () => {
  const bad = [];
  // what is pushed in under a table
  const tucked = new Set(['zabuton', 'seat', 'chair', 'swivel', 'barstool']);
  const clash = (a, b, slack = 0.03) => {
    const reach = (q, w) => 0.5 * (q[2] * Math.abs(Math.cos((q[4] ?? 0) - w)) + q[3] * Math.abs(Math.sin((q[4] ?? 0) - w)));
    return ![a[4] ?? 0, (a[4] ?? 0) + Math.PI / 2, b[4] ?? 0, (b[4] ?? 0) + Math.PI / 2].some((w) => Math.abs((a[0] - b[0]) * Math.cos(w) - (a[1] - b[1]) * Math.sin(w)) > reach(a, w) + reach(b, w) - slack);
  };
  for (const [id, R] of Object.entries(INSIDES)) {
    if (R.kind !== 'house') continue;
    levelsOf(R).forEach((L, k) => {
      const solid = insideSolids(id).filter((b) => b[5] === undefined || (k ? b[5] > 1 : b[5] < 1));
      const walls = solid.filter((b) => b.wall);
      const boxes = L.things.map((it) => { const [, x, z, turn] = it; const [a, b, w, d] = footprint(it); return Object.assign([x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn), w, d, turn], { what: it[0] }); });
      boxes.forEach((a, i) => {
        for (const b of boxes.slice(0, i)) if (!(tucked.has(a.what) && /table|desk|diner|counter|council/.test(b.what)) && !(tucked.has(b.what) && /table|desk|diner|counter|council/.test(a.what)) && clash(a, b)) bad.push(`${id}: ${a.what} in ${b.what} at ${a[0].toFixed(1)},${a[1].toFixed(1)}`);
        for (const b of walls) if (clash(a, b, 0.05)) bad.push(`${id}: ${a.what} in a wall at ${a[0].toFixed(1)},${a[1].toFixed(1)}`);
        if (Math.abs(a[0]) + 0.5 * (a[2] * Math.abs(Math.cos(a[4])) + a[3] * Math.abs(Math.sin(a[4]))) > R.w / 2 + 0.03 || Math.abs(a[1]) + 0.5 * (a[2] * Math.abs(Math.sin(a[4])) + a[3] * Math.abs(Math.cos(a[4]))) > R.d / 2 + 0.03) bad.push(`${id}: ${a.what} outside`);
      });
    });
  }
  eq(bad.join(' | '), '');
});

test('interiors: you can walk from the door into every room of a house, up its stairs too', () => {
  for (const [id, R] of Object.entries(INSIDES)) {
    if (R.kind !== 'house') continue;
    const solid = insideSolids(id);
    const free = (x, z, y) => solid.every(([bx, bz, w, d, t = 0, lo = -9, hi = 99]) => {
      if (y < lo || y >= hi) return true;
      const [dx, dz] = [x - bx, z - bz];
      const [u, v] = [dx * Math.cos(t) - dz * Math.sin(t), dx * Math.sin(t) + dz * Math.cos(t)];
      return Math.hypot(Math.max(0, Math.abs(u) - w / 2), Math.max(0, Math.abs(v) - d / 2)) >= 0.25;
    });
    const step = 0.1;
    const seen = new Map();
    const queue = [[Math.round(R.door / step), Math.round((R.d / 2 - 0.7) / step), 0]];
    while (queue.length) {
      const [i, j, from] = queue.pop();
      const [x, z] = [i * step, j * step];
      const y = floorIn(R, x, z, from);
      if (y === null || y - from > 0.42) continue;
      const k = `${i},${j},${Math.round(y)}`;
      if (seen.has(k) || !free(x, z, y)) continue;
      seen.set(k, y);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) queue.push([i + a, j + b, y]);
    }
    const at = [...seen.keys()].map((k) => k.split(',').map(Number));
    levelsOf(R).forEach((L, n) => {
      for (const [name, x0, z0, x1, z1] of L.rooms) ok(at.some(([i, j, y]) => (n ? y > 1 : y < 2) && i * step > x0 + 0.15 && i * step < x1 - 0.15 && j * step > z0 + 0.15 && j * step < z1 - 0.15), `${id}: no way into the ${name}`);
    });
  }
});

test('interiors: a home has a kitchen, a bath and a toilet, and lights you can switch', () => {
  let [homes, tall] = [0, 0];
  for (const [id, R] of Object.entries(INSIDES)) {
    if (!['cottage', 'tall'].includes(R.of)) continue;
    homes++;
    if (R.up) tall++;
    const has = (...what) => ok(levelsOf(R).some((L) => L.things.some(([k]) => what.includes(k))), `${id}: no ${what[0]}`);
    has('sink', 'galley');
    has('bathtub');
    has('toilet', 'squat');
    has('washstand');
    const { marks } = makeRoom(tiny, id);
    const lamps = marks.filter((m) => m.zone && (m.name === 'light' || m.name === 'lamp'));
    for (const L of levelsOf(R)) for (const [name] of L.rooms) if (name !== 'stairs') ok(lamps.some((m) => m.zone === name), `${id}: the ${name} is dark`);
    for (const m of lamps) ok(marks.some((s) => s.name === 'switch' && s.lamps.includes(m.lamp)), `${id}: nothing switches the light of the ${m.zone}`);
  }
  ok(homes >= 7 && tall >= 1, `${homes} homes, ${tall} of two floors`);
});

test('interiors: oil lamps only in the cabins out by the camp and the roads, a radio only where they speak on it', () => {
  const wild = new Set(DOORS.filter((q) => /^(camp-3|shore|reeds|bluff|ridge|bend|far|chapel)/.test(q.id)).map((q) => q.inside));
  for (const q of DOORS) {
    const { marks } = makeRoom(tiny, q.inside);
    const oil = marks.some((m) => m.what === 'oil lamp' || m.colour === 'oil');
    if (!wild.has(q.inside)) ok(!oil, `${q.id}: an oil lamp`);
  }
  const sets = DOORS.filter((q) => INSIDES[q.inside].things.some(([k]) => k === 'radio' || k === 'console')).map((q) => q.id);
  ok(sets.length <= 2 && sets.includes('halfway-1'), sets.join());
});
