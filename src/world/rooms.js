// The rooms behind the doors: each far off the map with its own floor and walls, and the door that leads to it, always the same one

import { BATHHOUSE, HALL, ROW, SITES, siteToWorld } from './sites.js';
import { CABIN, FAR, HOMES, MOTEL, PLANS, STORE } from './homes.js';
import { FRONTS } from './fronts.js';
import { FLATS_IN } from './flatplans.js';
import { FLATS, HIGH, doorway, onSite, openFlats } from './highplan.js';
import { HALF, HOUSES_IN, LOW, UP } from './houseplans.js';
import { CUSTOMS_IN } from './folkplans.js';
import { SIZE, SOFT, LYING, TALL } from './sizes.js';

export { FAR, LOW, SIZE, SOFT };
// where the rooms stand: past x = FAR, one every STEP metres
const FIRST = 4000;
const STEP = 60;
// how near a door you must be, in metres
const REACH = 1.75;

// how big a table is without its quilt
const BARE = { table: [0.98, 0.74] };
const T = Math.PI / 2;
const RED = { cloth: [0.62, 0.22, 0.18] };
const BLUE = { cloth: [0.24, 0.32, 0.5] };
const DUN = { cloth: [0.42, 0.34, 0.24] };
const SEA = { cloth: [0.2, 0.36, 0.36] };
const [ON_SIDE, ON_FACE] = [{ fall: 'side' }, { fall: 'face' }];
// each inside: w across and d deep, h to the eaves and rise more to the ridge, the door in its front wall at x, windows [wall, along it, sill, wide, high], and its things [what, x, z, turn, more].
// ravaged: turned over and left, one lamp in it at most, smashed the windows that are broken, snow [x, z, wide, deep, high] blown in; like: the room it is dressed as
const cut = (of) => { const F = FRONTS[of]; return { of, kind: 'log', w: F.w - 0.3, d: F.d - 0.3, h: F.h - 0.05, rise: F.rise - 0.2, door: F.door, windows: F.windows }; };
const HUT = { things: [['stove', -1.98, -1.28, T], ['wood', -2.18, 1.28, T]] };
export const INSIDES = {
  ...HOUSES_IN,
  ...CUSTOMS_IN,
  ...FLATS_IN,
  // a trapper's, still lived in
  trapper: {
    ...cut('cabin'), mats: [-1.45, 2.45, -1.95, 0.75], name: 'cabin',
    things: [...HUT.things, ['bed', 1.82, -0.86, 0, RED], ['chest', 2.18, 0.76, -T, { fir: [-0.08, 0.56, 0.02] }], ['table', -0.1, -0.72, 0], ['zabuton', -0.1, 0.24, 0.1], ['zabuton', -0.95, -1.1, T, BLUE], ['armchair', -1.05, 1.28, -2.5, DUN]],
  },
  trapperless: {
    ...cut('cabin'), mats: [-1.45, 2.45, -1.95, 0.75], name: 'cabin', ravaged: true, like: 'trapper',
    things: [HUT.things[0], ['bed', 1.8, -0.86, 0.06, { ...RED, bare: true }], ['chest', 2.14, 0.76, -T - 0.12, { fir: [-0.06, 0.56, 0.0, { over: true, dead: true }] }], ['table', -0.35, -1.62, 0, ON_FACE], ['chair', -0.5, 0.72, 0.8, ON_SIDE], ['armchair', -1.55, 1.12, 2.3, DUN]],
  },
  reader: {
    ...cut('cabin'), mats: [-1.45, 2.05, -1.95, 0.7], name: 'cabin',
    things: [HUT.things[0], ['bookcase', 2.26, -1.24, -T], ['bookcase', 2.26, 0.06, -T], ['desk', 0.05, -1.58, 0, { fir: [-0.52, 0.783, -0.2] }], ['chair', 0.05, -0.92, Math.PI - 0.3], ['bed', -1.34, 1.34, T, BLUE], ['armchair', 1.4, -0.55, -0.5, SEA], ['clock', 2.24, 1.1, -T]],
  },
  readerless: {
    ...cut('cabin'), mats: [-1.45, 2.05, -1.95, 0.7], name: 'cabin', ravaged: true, like: 'reader',
    things: [HUT.things[0], ['bookcase', 2.26, -1.3, -T, ON_FACE], ['bookcase', 2.26, 0.06, -T], ['desk', -0.55, -1.52, 0.06, { fir: [0.5, 0.783, -0.2, { over: true, dead: true }] }], ['chair', -0.55, 0.6, 1.1, ON_SIDE], ['bed', -1.34, 1.32, T, { ...BLUE, bare: true }], ['armchair', -1.3, -0.15, 1.9, SEA]],
  },
  // the camp's biggest cabin, where its leader sleeps by the radio
  radio: {
    ...cut('cabin'), mats: [-1.45, 1.5, -1.05, 0.72], name: 'cabin',
    things: [HUT.things[0], ['sink', 0.42, -1.6, 0, { tone: [0.86, 0.78, 0.6] }], ['radio', 2.1, -1.1, -T], ['chair', 1.5, -1.05, T], ['bed', -1.34, 1.34, T, DUN], ['table', -0.1, -0.12, 0.05], ['zabuton', 0.92, -0.05, -T, BLUE], ['chest', 2.18, 0.2, -T, { fir: [-0.08, 0.56, 0.02] }]],
  },
  radioless: {
    ...cut('cabin'), mats: [-1.45, 1.5, -1.05, 0.72], name: 'cabin', ravaged: true, like: 'hut',
    things: [HUT.things[0], ['bunk', 1.86, -0.86, 0], ['table', -0.35, -0.75, 0.55, ON_FACE], ['chair', -0.5, 0.75, 0.6, ON_SIDE], ['sacks', 0.25, -1.5, 0.1], ['chest', -1.85, 1.1, T + 0.1, { fir: [-0.06, 0.56, 0.0, { over: true, dead: true }] }]],
  },
  boatless: {
    ...cut('cabin'), name: 'cabin', ravaged: true, like: 'boat',
    things: [['boat', 0.42, -1.24, T + 0.03], ['bench', -1.1, 1.52, Math.PI, { fir: [0.9, 0.9, -0.12, { dead: true }] }], ['drum', -2.0, -1.36, T], ['barrel', 2.08, 0.42, 0.2], ['crate', -1.0, 0.3, 0.5]],
  },
  // where the radio base sleeps
  bunks: {
    ...cut('cabin'), mats: [-1.35, 1.35, -1.95, 0.6], name: 'bunkhouse',
    things: [['bunk', 1.9, -0.86, 0], ['bed', -1.85, -0.86, 0, BLUE], ['table', 0.02, -0.72, T, { fir: [0.34, 0.374, -0.26] }], ['zabuton', 0.02, 0.36, Math.PI, DUN], ['barfire', -2.24, 0.82, T], ['chest', -0.4, 1.66, Math.PI], ['bags', -1.6, 1.45, 0.4]],
  },
  // the radio base's generator, shaken to bits
  power: {
    ...cut('cabin'), name: 'generator shed', ravaged: true,
    things: [['generator', 0.15, -1.18, 0.05], ['batteries', -2.18, 1.2, T], ['drum', -1.98, -1.35, T], ['cans', 2.02, -0.6, -T], ['barrel', -0.75, 0.62, 0.1, ON_SIDE], ['crate', 2.05, 0.6, 0.3]],
  },
  // the Redline lab, an old hospital: parts are its inner walls, [x0, z0, x1, z1, the ways through them [how far along, how wide]], back the second door, down to the lift
  redline: {
    kind: 'ward', w: 22, d: 15, h: 2.75, rise: 0, door: 0, wide: 0.25, back: { x: 0 }, name: 'hospital', leaf: 'metal',
    parts: [
      [-5.2, 1.3, -5.2, 7.5, []], [5.2, 1.3, 5.2, 7.5, []], [-11, 1.3, -5.2, 1.3, [[2.7, 1.3]]], [5.2, 1.3, 11, 1.3, [[3.1, 1.3]]],
      [-11, -1.1, -1.5, -1.1, [[5.4, 1.3]]], [1.5, -1.1, 11, -1.1, [[4.1, 1.3]]], [-1.5, -7.5, -1.5, -1.1, []], [1.5, -7.5, 1.5, -1.1, []],
    ],
    // the glass room behind the front door
    glass: [[-1.7, 4.7, -1.7, 7.5, []], [1.7, 4.7, 1.7, 7.5, []], [-1.7, 4.7, 1.7, 4.7, [[1.7, 1.7]]]],
    windows: [['front', -8.1, 1.15, 2.2, 1.2], ['front', -3.3, 1.15, 1.6, 1.2], ['front', 3.2, 1.15, 1.8, 1.2], ['front', 8.1, 1.15, 2.2, 1.2], ['back', -8.6, 1.15, 1.8, 1.2], ['back', -4.6, 1.15, 1.8, 1.2], ['left', 0.1, 1.15, 1.2, 1.2], ['right', 0.1, 1.15, 1.2, 1.2]],
    things: [
      // the lobby
      ['counter', -3.55, 3.2, T, { desk: true }], ['cabinet', -4.85, 2.6, T, { loot: 0.3 }], ['chair', -4.4, 4.0, T], ['shoes', -3.0, 7.28, Math.PI], ['seats', 2.0, 3.7, -T], ['seats', 3.5, 3.7, -T], ['vending', 4.66, 6.6, -T], ['wheelchair', 2.6, 6.4, 2.6],
      // where you were looked at
      ['cot', -10.4, 5.9, 0, { white: true }], ['partition', -9.7, 4.3, 0], ['clerk', -5.72, 4.4, -T], ['chair', -6.55, 4.4, T], ['chair', -6.8, 5.7, 2.2], ['cabinet', -6.2, 7.22, Math.PI, { loot: 0.6 }], ['trolley', -8.9, 5.9, T], ['heater', -8.1, 7.34, Math.PI],
      // a ward of three
      ['hbed', 9.83, 2.9, -T, { drip: true }], ['hbed', 9.83, 5.7, -T, { made: false, shut: 0.7 }], ['hbed', 6.42, 5.9, T, { side: -1, shut: 0.2 }], ['stand', 10.68, 4.3, -T], ['monitor', 5.6, 4.7, T, { live: false }], ['heater', 8.1, 7.34, Math.PI],
      // the laboratory
      ['labbench', -8.6, -7.06, 0, { wall: false, sink: true }], ['labbench', -4.6, -7.06, 0, { wall: false, scope: false, n: 1 }], ['labbench', -10.56, -4.2, T], ['labbench', -6.3, -4.2, 0, { wall: false }], ['hood', -2.03, -3.3, -T], ['cabinet', -1.82, -5.5, -T, { loot: 0.8 }], ['cabinet', -9.9, -1.42, Math.PI, { loot: 0.7 }], ['chair', -8.4, -6.1, 2.9], ['chair', -4.2, -6.1, 3.4],
      // the theatre
      ['theatre', 6.4, -4.6, 0], ['trolley', 5.3, -4.5, T], ['trolley', 7.5, -5.4, 0.4], ['monitor', 7.45, -3.7, -2.2], ['cabinet', 10.76, -4.0, -T, { loot: 0.6 }], ['cabinet', 10.76, -5.4, -T, { loot: 0.4 }], ['labbench', 3.3, -7.06, 0, { sink: true, scope: false }], ['gurney', 2.1, -4.6, 0],
      // the corridor
      ['gurney', 9.6, -0.6, T], ['wheelchair', -10.3, 0.75, 1.9],
    ],
  },
  chapel: {
    kind: 'nave', w: 11.2, d: 22, h: 5.9, rise: 0, door: 0, name: 'chapel',
    windows: [...['left', 'right'].flatMap((k) => [-7, -3, 1, 5].map((z) => [k, z, 1.25, 2.4, 2.5])), ['back', -3, 1.25, 1.8, 2.5], ['back', 3, 1.25, 1.8, 2.5], ['front', -4.55, 1.25, 1.6, 2.5], ['front', 4.55, 1.25, 1.6, 2.5]],
    things: [['altar', 0, -9.4, 0], ['post', -3.3, -8, 0], ['post', 3.3, -8, 0], ['pulpit', -4.5, -7.2, 0.6], ['organ', 4.1, -9.8, -0.25], ['tomb', -4.5, -9.3, 0], ...[-2.3, 2.3].flatMap((x) => [['candles', x, -9, 0], ['candles', x * 0.62, -7.3, 0]]), ...[-5.4, -4.05, -2.7, -1.35, 0, 1.35, 2.7, 4.05, 5.4].flatMap((z, i) => [-1, 1].filter((k) => !(k > 0 && i === 5)).map((k) => ['pew', k * 3.05, z, Math.PI + (i === 7 && k < 0 ? 0.3 : 0)])), ['candles', -5.1, 6.9, 0], ['candles', 5.1, 6.9, 0], ['font', 2.6, 8.9, 0], ['brazier', -3.6, 8.9, 0], ['wood', -5, 9.7, T], ['narthex', -3.4, 7.55, 0, { side: -1 }], ['narthex', 3.4, 7.55, 0, { side: 1 }],
      ...[[-0.62, -6.4, 0.3], [0.62, -6.4, 0.14], [2.75, -6.7, 0.24], [1.95, 1.35, 0.18], [3.7, 1.35, 0.26]].map(([x, z, bow], i) => ['kneeler', x, z, Math.PI, { bow, black: i % 2 > 0 }])],
  },
};

// of what the door of a room is
const leafOf = ({ leaf, kind }) => leaf ?? { log: 'wood', house: 'wood', nave: 'temple' }[kind];

// how high the things are that can fall over
const TOPS = { ...TALL, shelves: 2.28, aisle: 1.84, fridge: 2.1, chair: 0.95, stand: 0.62, table: 0.38, barrel: 0.88, tyres: 0.8, armchair: 0.65 };
// how far one leans that something stopped
export const LEAN = 0.74;
// how a thing that fell lies: [how it turns about x, about z, and the edge it turned on, x and z]
export function fallen(what, fall) {
  const [w, d] = BARE[what] ?? SIZE[what];
  return { face: [T, 0, 0, d / 2], lean: [LEAN, 0, 0, d / 2], side: [0, -T, w / 2, 0] }[fall] ?? [0, 0, 0, 0];
}
// the floor a thing takes, in its own metres: [x, z, w, d]
export function footprint([what, , , , more = {}]) {
  const [w, d] = (more.fall && BARE[what]) || SIZE[what];
  const h = TOPS[what];
  if (more.fall === 'face') return [0, d / 2 + h / 2, w, h];
  if (more.fall === 'side') return [w / 2 + h / 2, 0, h, d];
  // its upper half hangs over what it leans on
  if (more.fall === 'lean') return [0, 0.36 * h * Math.sin(LEAN), w, d + 0.72 * h * Math.sin(LEAN)];
  return [0, 0, w, d];
}

// the way in and out on each building's own floor: [x, z] of its door and the way it looks
const doorsOf = (h) => {
  if (h.houses) return h.houses.filter((q) => q.inside).map((q) => {
    const [x, z, t] = [PLANS[q.shape].door, PLANS[q.shape].d / 2 + 0.1, q.yaw ?? 0];
    return { n: q.n ?? 0, at: [q.x + x * Math.cos(t) + z * Math.sin(t), q.z - x * Math.sin(t) + z * Math.cos(t)], turn: t, name: q.name ?? h.name, inside: q.inside, late: q.late };
  });
  if (h.what === 'motel') return Object.keys(h.inside).map((n) => ({ n: Number(n), at: [motelDoor(n - 1), MOTEL.d / 2 + 0.08], name: n > MOTEL.rooms ? `the reception of ${h.name}` : `room ${n} of ${h.name}`, inside: h.inside[n] }));
  return [{ n: 0, at: h.what === 'store' ? [0, STORE.d / 2 + 0.1] : [CABIN.door, CABIN.d / 2 + 0.1], name: h.name, inside: h.inside }];
};
// where along the motel's front its room i has its door, the office after the last
export const motelDoor = (i) => -(MOTEL.rooms * MOTEL.unit + MOTEL.office) / 2 + i * MOTEL.unit + (i < MOTEL.rooms ? 1.05 : 0.95);

// the doors of the places: [site, x, z, turn, half its depth, across to its door, what is inside, what it is called]
const OF_PLACES = [
  ['camp', -12, -8, 0.2, 2.1, 1.1, 'radio', 'the camp cabin', 1],
  ['camp', 13, 11, -1.4, 2.1, 1.1, 'trapperless', 'the snowed-in cabin', 3],
  ...[['lane1', 'the first cabin of Lantern Row'], ['lane2', 'the second cabin of Lantern Row'], ['rowhall', 'the hall of Lantern Row'], ['lane4', 'the fourth cabin of Lantern Row'], ['lane5', 'the last cabin of Lantern Row']].map(([inside, name], i) => ['row', ...ROW[i], (i === 2 ? HALL.d : 3.9) / 2, 1.1, inside, name, i + 1]),
  ['camp', ...BATHHOUSE, PLANS.sento.d / 2, 0, 'bathhouse', 'the camp’s bath house', 4],
  ['chapel', 0, 9, 0, 3.25, 0, 'chapel', 'the Ridge chapel', 1],
];

// the rooms where somebody left lamps burning, and how many
const LIT = { shore: 1, 'lab-1': true };
// the lab's glass front, and the armoured door behind it into the hall the lift stands in, in its site's metres
const LAB = { front: [0, 7.32], back: [0, 5.72] };

// the doors of the houses by the roads, those opened up later apart
const ofHomes = (late) => HOMES.filter((h) => h.inside || h.houses).flatMap((h) => doorsOf(h).filter((q) => Number(q.late ?? 0) === late).map(({ n, at, name, inside, turn = 0 }) => ({ id: n ? `${h.id}-${n}` : h.id, inside, name, at: siteToWorld(h, ...at), turn: h.yaw + turn })));
// the flats that open, each on its storey of the house by the Stacks
const ofFlats = () => {
  const s = SITES.find((q) => q.id === HIGH.site);
  return openFlats.map(([storey, n, inside, name]) => {
    const [x, z, out] = doorway(FLATS.find((q) => q.n === n));
    return { id: `flat-${storey + 1}0${n}`, n, storey, inside, name, at: siteToWorld(s, ...onSite(x, z + 0.08 * out)), turn: s.yaw + HIGH.turn + (out > 0 ? 0 : Math.PI) };
  });
};
// every door you can open: its id, the room behind it, where it stands and the way it looks out, and where you stand before it
export const DOORS = [
  ...OF_PLACES.map(([site, x, z, turn, half, along, inside, name, n9]) => {
    const s = SITES.find((q) => q.id === site);
    const [c, n] = [Math.cos(turn), Math.sin(turn)];
    const [lx, lz] = [x + along * c + (half + 0.08) * n, z - along * n + (half + 0.08) * c];
    return { id: `${site}-${n9}`, inside, name, at: siteToWorld(s, lx, lz), turn: s.yaw + turn };
  }),
  ...ofHomes(0),
  ...SITES.filter((s) => s.id === 'lab').map((s) => ({ id: 'lab-1', inside: 'redline', name: 'the Redline lab', at: siteToWorld(s, ...LAB.front), turn: s.yaw, back: { at: siteToWorld(s, ...LAB.back), turn: s.yaw + Math.PI } })),
  ...ofHomes(1),
  ...ofFlats(),
  ...ofHomes(2),
].map((d, k) => {
  const [sx, sz] = [Math.sin(d.turn), Math.cos(d.turn)];
  // the door is behind you as you come out
  if (d.back) d.back.out = { x: d.back.at[0] + 1.15 * Math.sin(d.back.turn), z: d.back.at[1] + 1.15 * Math.cos(d.back.turn), yaw: d.back.turn + Math.PI };
  return { ...d, k, leaf: leafOf(INSIDES[d.inside]), lit: LIT[d.id] ?? (INSIDES[d.inside].kind === 'house' ? 'home' : 0), x: FIRST + STEP * k, z: 0, out: { x: d.at[0] + 1.15 * sx, z: d.at[1] + 1.15 * sz, yaw: d.turn + Math.PI } };
});

// an inner wall between its ways as [from, to] along it
export const runsOf = ([x0, z0, x1, z1, ways]) => {
  const cuts = [0, ...ways.flatMap(([u, w]) => [u - w / 2, u + w / 2]), Math.hypot(x1 - x0, z1 - z0)];
  return Array.from({ length: cuts.length / 2 }, (_, i) => [cuts[2 * i], cuts[2 * i + 1]]);
};
// the inner walls of a room as what stops you
export const partSolids = (id) => [...(INSIDES[id].parts ?? []), ...(INSIDES[id].glass ?? [])].flatMap((p) => {
  const [x0, z0, x1, z1] = p;
  const l = Math.hypot(x1 - x0, z1 - z0);
  return runsOf(p).map(([a, b]) => {
    const m = (a + b) / 2 / l;
    return [x0 + (x1 - x0) * m, z0 + (z1 - z0) * m, x1 === x0 ? 0.18 : b - a, x1 === x0 ? b - a : 0.18];
  });
});
// the floors of a room, the ground first
export const levelsOf = (R) => (R.up ? [R, R.up] : [R]);
// whether a room of a house lies a step down, at the height of the street
export const sunken = (R, [, , , , , style, o]) => o?.low ?? (R.look.flat ? style !== 'mats' : style === 'entry');
// where the stairs of a house begin
export const STAIR = -2.3;
// how much higher you stand at (x, z) for the futons laid out there, sloping at their edges
const laid = new Map();
function lying(L, x, z) {
  if (!laid.has(L)) laid.set(L, L.things.filter(([what]) => LYING[what]).map((it) => { const [what, cx, cz, turn = 0] = it; const [a, b, w, d] = footprint(it); return [LYING[what], cx + a * Math.cos(turn) + b * Math.sin(turn), cz - a * Math.sin(turn) + b * Math.cos(turn), w / 2, d / 2, Math.cos(turn), Math.sin(turn)]; }));
  let up = 0;
  for (const [high, cx, cz, w, d, c, s] of laid.get(L)) {
    const [dx, dz] = [x - cx, z - cz];
    const over = Math.min(w - Math.abs(dx * c - dz * s), d - Math.abs(dx * s + dz * c));
    if (over > 0) up = Math.max(up, high * Math.min(1, over / 0.12));
  }
  return up;
}
// the floor at (x, z) of room R for feet at that height, or null outside
export function floorIn(R, x, z, feet = 0) {
  if (Math.abs(x) > R.w / 2 || Math.abs(z) > R.d / 2) return null;
  if (R.kind !== 'house') return lying(R, x, z);
  const at = R.rooms.find(([, x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
  if (R.up && at?.[0] === 'stairs') return UP * Math.min(1, Math.max(0, (x - STAIR) / (at[3] - STAIR)));
  if (R.up && feet > UP - 0.5 && feet < 1e6) return UP + lying(R.up, x, z);
  return (at && sunken(R, at) ? -LOW : 0) + lying(R, x, z);
}
// the room of a house that has (x, z) at height y in it, or null; a place of one room is all one
export function partOf(R, x, y, z) {
  if (R.kind !== 'house') return R;
  const L = R.up && y > UP - 0.25 ? R.up : R;
  return L.rooms.find(([, x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1) ?? null;
}
// the inner walls of one floor of a house: [along x?, where, from, to, the ways through it]
export function wallsIn(R, L) {
  const lines = new Map();
  for (const [, x0, z0, x1, z1] of L.rooms) for (const [flat, c, a, b, end] of [[true, z0, x0, x1, R.d / 2], [true, z1, x0, x1, R.d / 2], [false, x0, z0, z1, R.w / 2], [false, x1, z0, z1, R.w / 2]]) {
    if (Math.abs(Math.abs(c) - end) < 0.02) continue;
    const key = `${flat}${c.toFixed(2)}`;
    if (!lines.has(key)) lines.set(key, { flat, c, runs: [] });
    lines.get(key).runs.push([a, b]);
  }
  return [...lines.values()].flatMap(({ flat, c, runs }) => {
    const out = [];
    for (const [a, b] of runs.sort((p, q) => p[0] - q[0])) { const last = out.at(-1); if (last && a <= last[1] + 0.01) last[1] = Math.max(last[1], b); else out.push([a, b]); }
    return out.map(([a, b]) => [flat, c, a, b, L.ways.filter(([x, z]) => Math.abs((flat ? z : x) - c) < 0.02 && (flat ? x : z) > a && (flat ? x : z) < b)]);
  });
}
const solidWalls = (R, L) => wallsIn(R, L).flatMap(([flat, c, a, b, ways]) => {
  const cuts = [a, ...ways.map((q) => [flat ? q[0] : q[1], q[2]]).sort((p, q) => p[0] - q[0]).flatMap(([u, w]) => [u - w / 2, u + w / 2]), b];
  return Array.from({ length: cuts.length / 2 }, (_, i) => [cuts[2 * i], cuts[2 * i + 1]]).filter(([p, q]) => q - p > 0.01)
    .map(([p, q]) => (flat ? [(p + q) / 2, c, q - p, 2 * HALF, 0] : [c, (p + q) / 2, 2 * HALF, q - p, 0]));
});
// what of a room stands in your way, in its own metres: [x, z, w, d, turn, from and up to what height]
export function insideSolids(id) {
  const R = INSIDES[id];
  const { w, d } = R;
  const t = 1;
  const inner = levelsOf(R).flatMap((L, k) => {
    const span = R.up ? (k ? [UP - 0.5, 99] : [-9, UP - 0.5]) : [];
    return [
      ...L.things.filter(([what]) => !SOFT.has(what)).map((it) => {
        const [, x, z, turn] = it;
        const [a, b, wide, deep] = footprint(it);
        return [x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn), wide, deep, turn, ...span];
      }),
      ...(R.kind === 'house' ? solidWalls(R, L).map((b) => Object.assign([...b, ...span], { wall: true })) : []),
    ];
  });
  return [[0, -d / 2 - t / 2, w + 2 * t, t], [0, d / 2 + t / 2, w + 2 * t, t], [-w / 2 - t / 2, 0, t, d], [w / 2 + t / 2, 0, t, d], ...inner, ...partSolids(id)];
}

// the same of every room, in world metres
export const roomSolids = () => DOORS.flatMap((q) => insideSolids(q.inside).map(([x, z, w, d, turn = 0, lo, hi]) => ({ x: q.x + x, z: q.z + z, w, d, yaw: turn, lo, hi })));
// the floor of the room at (x, z) under feet at that height, or null where there is none
export function floorAt(x, z, feet) {
  const q = roomAt(x, z);
  return q && floorIn(INSIDES[q.inside], x - q.x, z - q.z, feet);
}

// the door whose room (x, z) is in, or null
export function roomAt(x, z) {
  if (x < FAR) return null;
  const q = DOORS[Math.round((x - FIRST) / STEP)];
  if (!q) return null;
  const { w, d } = INSIDES[q.inside];
  return Math.abs(x - q.x) <= w / 2 && Math.abs(z - q.z) <= d / 2 ? q : null;
}
// where you stand as you come in by door q, the door behind you; up: by its other door, from the lift
export const comeIn = (q, up = false) => {
  const { d, door, back } = INSIDES[q.inside];
  if (up) return { x: q.x + back.x, z: q.z - d / 2 + 0.75, yaw: Math.PI };
  return { x: q.x + door, z: q.z + d / 2 - 0.75, yaw: 0 };
};
// whether you are at a door and look at it: from (x, z) towards yaw, the door at [a, b]
const facing = (x, z, yaw, a, b, reach = REACH) => {
  const [dx, dz] = [a - x, b - z];
  const l = Math.hypot(dx, dz);
  return l < reach && (l < 0.4 || (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / l > 0.45);
};
// on(door): whether you are on its floor. The door you could open from where you stand: { q, go: 'in' or 'out', by a room's other door 'down' to the lift or 'up' from it }, or null
export function doorAt(x, z, yaw, on = () => true) {
  const here = roomAt(x, z);
  if (here) {
    const { d, door, back } = INSIDES[here.inside];
    const at = [here.x + door, here.z + d / 2];
    if (facing(x, z, yaw, ...at)) return { q: here, go: 'out', at };
    const far = back && [here.x + back.x, here.z - d / 2];
    return far && facing(x, z, yaw, ...far) ? { q: here, go: 'down', at: far } : null;
  }
  const before = (d) => on(d) && ahead(d);
  const ahead = ({ at, turn }) => facing(x, z, yaw, ...at) && (x - at[0]) * Math.sin(turn) + (z - at[1]) * Math.cos(turn) > 0;
  const q = DOORS.find(before);
  if (q) return { q, go: 'in', at: q.at };
  const up = DOORS.find((k) => k.back && before(k.back));
  return up ? { q: up, go: 'up', at: up.back.at } : null;
}
