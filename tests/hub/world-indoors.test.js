import { test, ok, eq } from './run.js';
import { power, stirred } from '../../src/world/power.js';
import { roomSky } from '../../src/world/indoorsky.js';
import { skyAt, emAt } from '../../src/world/sky.js';
import { createIndoors } from '../../src/world/indoors.js';
import { DOORS, INSIDES, floorIn, insideSolids, levelsOf } from '../../src/world/rooms.js';
import { makeRoom } from '../../src/world/make.js';
import * as tiny from '../../src/world/tiny.js';
const THREE = await import('three');

const CALM = { aurora: 0, surge: 0, flash: 0 };
const FAINT = { aurora: 0.45, surge: 0.05, flash: 0 };
const STORM = { aurora: 1, surge: 1, flash: 0 };

test('house lights: steady until there is a real magnetic event', () => {
  const least = (em) => { let k = 9; for (let s = 0; s < 400; s += 0.07) k = Math.min(k, power(48, s, stirred(em))); return k; };
  eq(least(CALM), 1);
  eq(least(FAINT), 1);
  ok(least(STORM) < 0.6, `${least(STORM)}`);
  // most of the time nothing goes on
  let n = 0;
  for (let i = 0; i < 4000; i++) if (stirred(emAt(i * 31))) n++;
  ok(n < 1000 && n > 40, `${n} of 4000`);
});

test('house windows: pale daylight, green only while an aurora burns at night', () => {
  const green = ([r, g, b]) => g / Math.max(0.001, r, b);
  for (const time of [0.3, 0.42, 0.5, 0.62]) for (const em of [CALM, FAINT, STORM]) {
    const { glow, colour } = roomSky(skyAt(time), em);
    ok(green(glow) < 1.04 && green(colour) < 1.06, `${time}: ${glow.map((v) => v.toFixed(2))} and ${colour.map((v) => v.toFixed(2))}`);
  }
  ok(green(roomSky(skyAt(0.9), CALM).glow) < 1.04, 'a quiet night');
  ok(green(roomSky(skyAt(0.9), STORM).glow) > 1.3, 'a storm by night');
  ok(roomSky(skyAt(0.42), STORM).more === 0 && roomSky(skyAt(0.9), STORM).more > 0, 'and brighter by it');
});

// a house by itself: walk(points) steps through it and tells how bright each of its lamps burns
const INSIDE = DOORS.filter((q) => INSIDES[q.inside].kind === 'house');
function house(id) {
  const q = DOORS.find((d) => d.id === id);
  const made = Object.fromEntries(DOORS.map((d) => [d.inside, { marks: [], parts: [] }]));
  made[q.inside] = makeRoom(tiny, q.inside);
  const rooms = createIndoors(THREE, { made, air: { fogged: (m) => m, brush: { value: null } } });
  const sky = { dir: new THREE.Vector3(0, 1, 0), colour: new THREE.Color(1, 1, 1), glow: new THREE.Color(1, 1, 1), strength: 0, level: 0 };
  let s = 100;
  const at = (x, y, z, em = CALM) => { s += 1 / 60; return rooms.update({ door: q, pos: [q.x + x, y, q.z + z], s, still: false, sky, em }); };
  // what shines from each spot: its light and whether it casts shadows
  const shining = () => rooms.scene.children.filter((l) => l.isPointLight && l.intensity > 0.001).map((l) => ({ key: l.position.toArray().map((v) => v.toFixed(2)).join(), k: l.intensity, cast: l.castShadow, l }));
  return { q, R: INSIDES[q.inside], rooms, at, shining };
}
const sums = (list) => list.reduce((m, q) => m.set(q.key, (m.get(q.key) ?? 0) + q.k), new Map());

test('house lights: none jumps as you go from room to room', () => {
  const bad = [];
  for (const id of ['square-1', 'bank-1', 'halt-1']) {
    const { R, at, shining } = house(id);
    const mid = ([, x0, z0, x1, z1]) => [(x0 + x1) / 2, 1.1, (z0 + z1) / 2];
    const stops = [...R.rooms, ...R.rooms].map(mid);
    for (let i = 0; i < 90; i++) at(...stops[0]);
    let was = sums(shining());
    const [full, steps] = [new Map(was), []];
    for (const to of stops.slice(1)) for (let i = 0; i < 45; i++) {
      at(...to);
      const now = sums(shining());
      for (const key of new Set([...was.keys(), ...now.keys()])) {
        const [a, b] = [was.get(key) ?? 0, now.get(key) ?? 0];
        full.set(key, Math.max(full.get(key) ?? 2, a, b));
        steps.push([key, a, b]);
      }
      was = now;
    }
    for (const [key, a, b] of steps) if (Math.abs(a - b) > 0.12 * full.get(key)) bad.push(`${id} ${key}: ${a.toFixed(1)} to ${b.toFixed(1)}`);
  }
  eq(bad.length, 0, bad.slice(0, 6).join(' | '));
});

test('house lights: a lamp that moves to another light gets its own shadows drawn', () => {
  const { R, rooms, at, shining } = house('square-1');
  const at2 = (r) => at((r[1] + r[3]) / 2, 1.1, (r[2] + r[4]) / 2);
  const late = [];
  const drawn = new Map();
  const key = (l) => l.position.toArray().map((v) => v.toFixed(2)).join();
  for (const r of R.rooms) for (let i = 0; i < 60; i++) {
    if (at2(r)) for (const l of rooms.scene.children) if (l.isPointLight && l.castShadow && l.shadow.needsUpdate) (drawn.set(l, key(l)), (l.shadow.needsUpdate = false));
    for (const q of shining()) if (q.cast && drawn.get(q.l) !== q.key) late.push(`${r[0]}: ${q.key}`);
  }
  eq(late.length, 0, late.slice(0, 5).join(' | '));
});

test('house lights: a faint aurora you cannot see leaves the lamps alone', () => {
  const { at, shining } = house('square-1');
  for (let i = 0; i < 60; i++) at(0, 1.1, 0, FAINT);
  const first = [...sums(shining()).values()].join();
  for (let i = 0; i < 900; i++) { at(0, 1.1, 0, FAINT); if (i % 7 === 0) eq([...sums(shining()).values()].join(), first); }
});

// every house as it is made, once
const made = new Map();
const madeOf = (inside) => (made.has(inside) ? made : made.set(inside, makeRoom(tiny, inside))).get(inside);
const HOUSES = [...new Set(INSIDE.map((q) => q.inside))];
const where = (m) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(m.at));

test('ceiling lamps: those with a string can be pulled on and off', () => {
  const { q, rooms } = house(INSIDE.find((d) => madeOf(d.inside).marks.some((m) => m.name === 'cord'))?.id ?? 'square-1');
  const cords = madeOf(q.inside).marks.filter((m) => m.name === 'cord');
  ok(cords.length > 0, 'no string');
  for (const m of cords) {
    const p = where(m);
    const find = () => rooms.fittings(q, [q.x + p.x + 0.4, p.y - 0.4, q.z + p.z]).find((it) => it.id.startsWith('cord') && Math.hypot(it.x - q.x - p.x, it.y - p.y, it.z - q.z - p.z) < 0.02);
    const was = find()?.on;
    ok(was !== undefined, 'nothing to pull');
    find().flip();
    eq(find().on, !was);
    find().flip();
  }
  // each hanging shade has its string
  for (const id of HOUSES) for (const m of madeOf(id).marks.filter((k) => k.name === 'cord')) ok(m.lamp && where(m).y > 1.2 && where(m).y < 4.6, `${id}: ${m.lamp} at ${where(m).y}`);
});

test('switches: nothing runs through one', () => {
  const [bad, ray, hit] = [[], new THREE.Ray(), new THREE.Vector3()];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let n = 0;
  for (const id of HOUSES) {
    const { parts, marks } = madeOf(id);
    for (const m of marks.filter((k) => k.name === 'switch')) {
      n++;
      const M = new THREE.Matrix4().fromArray(m.at);
      const o = where(m);
      const near = [];
      for (const { kind, position: p, index } of parts) for (let i = 0; i < index.length; i += 3) {
        const k = [index[i], index[i + 1], index[i + 2]].map((j) => 3 * j);
        if ([0, 1, 2].some((e) => Math.min(...k.map((j) => p[j + e])) > o.getComponent(e) + 0.2 || Math.max(...k.map((j) => p[j + e])) < o.getComponent(e) - 0.2)) continue;
        near.push([kind, ...k.map((j) => [p[j], p[j + 1], p[j + 2]])]);
      }
      for (const u of [-0.03, 0, 0.03]) for (const v of [-0.052, -0.03, 0, 0.03, 0.052]) {
        ray.origin.set(u, v, 0.15).applyMatrix4(M);
        ray.direction.set(0, 0, -1).transformDirection(M);
        let [first, kind] = [9, null];
        for (const [what, A, B, C] of near) if (ray.intersectTriangle(a.set(...A), b.set(...B), c.set(...C), false, hit) && hit.distanceTo(ray.origin) < first) [first, kind] = [hit.distanceTo(ray.origin), what];
        if (kind !== 'leafplastic' || 0.15 - first > 0.03) { bad.push(`${id} ${m.zone}: ${kind} at ${u},${v}, ${(0.15 - first).toFixed(3)} out (${o.x.toFixed(2)},${o.z.toFixed(2)})`); break; }
      }
    }
  }
  ok(n > 60, `${n}`);
  eq(bad.length, 0, [...new Set(bad)].slice(0, 8).join(' | '));
});

test('futons: you walk over them, a hand higher than the floor', () => {
  let n = 0;
  for (const [id, R] of Object.entries(INSIDES)) for (const L of levelsOf(R)) for (const it of L.things) {
    if (!['bed', 'double'].includes(it[0])) continue;
    n++;
    const [, x, z] = it;
    ok(!insideSolids(id).slice(4).some(([bx, bz, w, d]) => Math.hypot(bx - x, bz - z) < 0.05 && w * d > 1.5), `${id}: in the way`);
    const [up, low] = [floorIn(R, x, z, L.y ?? 0), L.y ?? 0];
    ok(up - low > 0.06 && up - low < 0.2, `${id}: ${up}`);
    // no step at its edge
    for (let k = 0; k < 160; k++) { const [p, q] = [k, k + 1].map((i) => floorIn(R, x + i * 0.01, z, L.y ?? 0)); if (p !== null && q !== null) ok(Math.abs(p - q) < 0.03 || Math.abs(p - q) > 0.13, `${id}: a step of ${p - q}`); }
  }
  ok(n > 12, `${n}`);
});

const REST = new Set(['bed', 'double', 'westbed', 'bunk', 'cot']);
const inside = (id) => levelsOf(INSIDES[id]).flatMap((l) => l.things);
const PLACES = [...new Set(DOORS.map((q) => q.inside))].filter((id) => !['ward', 'nave'].includes(INSIDES[id].kind));

test('heaters: eight sorts about the houses, each warm and no two makes in one house', () => {
  const HEAT = ['heatfan', 'barfire', 'quartz', 'bowl', 'carbon', 'twobar', 'oilfins', 'panelheat'];
  const seen = new Map();
  for (const id of PLACES) for (const [what] of inside(id)) if (HEAT.includes(what)) seen.set(what, (seen.get(what) ?? 0) + 1);
  eq(HEAT.filter((k) => !seen.has(k)).join(), '', 'sorts nobody has');
  ok(Math.max(...seen.values()) <= 6, [...seen].join(' '));
  for (const [id, what] of [['family', 'quartz'], ['rose', 'oilfins'], ['slope', 'carbon'], ['green', 'twobar'], ['priest', 'bowl'], ['home', 'panelheat']]) {
    const m = makeRoom(tiny, id).marks.find((q) => q.name === 'light' && q.what === 'electric heater');
    ok(m?.lamp && m.hot >= 2, `${what} at ${id}: ${JSON.stringify(m ?? null)}`);
  }
});

test('christmas trees: one in every home, one lit in every yard and place', async () => {
  const { HOMES } = await import('../../src/world/homes.js');
  const { FIRS_OUT } = await import('../../src/world/sites.js');
  const has = ([what, , , , more = {}]) => (what === 'roomfir' ? 'room' : more.fir ? 'table' : '');
  const sorts = PLACES.map((id) => [id, inside(id).map(has).filter(Boolean)]);
  const home = (id) => INSIDES[id].kind === 'log' || inside(id).some(([w]) => REST.has(w)) || ['turning', 'flatmoving', 'lane1'].includes(id);
  eq(sorts.filter(([id, q]) => !q.length && home(id) && id !== 'power').map(([id]) => id).join(), '', 'homes without one');
  for (const sort of ['room', 'table']) ok(sorts.filter(([, q]) => q.includes(sort)).length > 12, sort);
  eq(HOMES.filter((h) => h.what === 'yard' && h.id !== 'watch' && !h.firs?.length).map((h) => h.id).join(), '', 'yards without one');
  ok(Object.keys(FIRS_OUT).length >= 3, 'out on the places');
});
