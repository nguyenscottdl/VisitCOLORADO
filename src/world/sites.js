// The landmarks on the Copper 9 surface: where each stands, the room it keeps clear, and the walls you bump into

import { FENCES, fenceWalls } from './fences.js';
import { FAR, ruinWalls } from './homes.js';
import { HIGH, HIGH_WALLS } from './highplan.js';
import { LABCAMP } from './campplan.js';
import { HOUSES, STREET, PARK_SOLIDS, inHouse, inStreet } from './cityplan.js';
import { BLOCK, LABWORK, labYardSolids, POSTS } from './labplan.js';
import { postSolids } from './postplan.js';

export const SITES = [
  { id: 'gate', name: 'the Raven Gate', x: 0, z: -560, yaw: 0, r: 36 },
  { id: 'lab', name: 'Redline lab', x: -95, z: -110, yaw: Math.PI / 2, r: 20 },
  { id: 'chapel', name: 'Ridge chapel', x: 150, z: -330, yaw: Math.atan2(-150, 330), r: 34 },
  { id: 'camp', name: 'Highfrost camp', x: -70, z: 150, yaw: Math.atan2(70, -150), r: 34 },
  { id: 'crash', name: 'the pod crater', x: 210, z: 40, yaw: Math.atan2(-210, -40), r: 26 },
  // the later places, their pads levelled and their trails graded when the land loads
  { id: 'tarn', name: 'Stillwater house', x: -261, z: 265, yaw: Math.atan2(76, -25), r: 17, late: true, lift: 9 },
  { id: 'row', name: 'Lantern Row', x: -230, z: 334, yaw: Math.atan2(45, -94), r: 24, late: true },
  { id: 'stacks', name: 'the Stacks', x: -126, z: -684, yaw: Math.atan2(80, 60), r: 32, late: true, lift: 9, n: 8 },
];

// the clearing behind the Stacks' bunker, on a level with its yard, where the monolith stands among the towers; it is part of that place, not one of its own
export const SPIRE = { id: 'spire', x: -126 - 66 * 0.8, z: -684 - 66 * 0.6, yaw: Math.atan2(80, 60), r: 46, tall: true };
const Q = Math.PI / 2;
const BANK = [{ name: '黒野銀行', tone: [0.3, 0.3, 0.3] }, { name: '貸室', tone: [0.3, 0.3, 0.3] }];
// the towers in rows along the streets round it, each facing its street, in its own metres: [x, z, width, depth, height, turn, how it is built]
export const TOWERS = [
  [-60, 33, 23, 18, 92, Q, { style: 'stone', mast: 12, shops: BANK }],
  [-60, 9, 21, 18, 64, Q, { style: 'flats', shops: [{ name: '薬' }, { name: '質' }] }],
  [-60.4, -14.4, 22, 18, 126, Q, { style: 'glass', mast: 18 }],
  [-59.6, -33.9, 16, 16, 78, Q, { style: 'stone', look: 1 }],
  [-34, -57, 23, 18, 148, 0, { style: 'glass', look: 1, mast: 20 }],
  [-9, -57.4, 24, 18.6, 104, 0, { style: 'stone', look: 2, mast: 10, shops: BANK }],
  [15.6, -57, 22, 18, 136, 0, { style: 'glass', mast: 16 }],
  [39, -56.4, 21, 17, 88, 0, { style: 'glass', look: 2 }],
  [60.4, 27, 21, 17, 78, -Q, { style: 'stone', look: 1 }],
  [60.6, 4.4, 21, 17.4, 112, -Q, { style: 'stone', mast: 12, shops: BANK }],
  [60, -17.6, 20, 16.4, 60, -Q, { style: 'flats', look: 2, shops: [{ name: '酒' }, { name: '米' }] }],
  [60.4, -35.2, 14.6, 17, 96, -Q, { style: 'glass', mast: 9 }],
];
// more of them in the streets beyond
export const OUTER = [
  [-20, -92, 20, 17, 84, 0, { style: 'stone', mast: 9 }],
  [5, -93, 22, 18, 110, 0, { style: 'glass', mast: 14 }],
  [31, -92, 20, 17, 66, 0, { style: 'flats' }],
  [-19, -124, 19, 17, 96, 0, { style: 'glass', look: 1, mast: 10 }],
  [6, -126, 22, 18, 118, 0, { style: 'glass', look: 2, mast: 16 }],
  [33, -124, 20, 17, 92, 0, { style: 'stone', look: 2 }],
  [-12, -156, 20, 17, 70, 0, { style: 'stone' }],
  [13, -158, 20, 17, 88, 0, { style: 'stone', look: 1 }],
  [37, -154, 19, 16, 58, 0, { style: 'flats', look: 1 }],
];

// the way on foot to each later place: the road it leaves, the last point it shares with it, then its bends
export const TRAILS = [
  { to: 'tarn', from: 'lake', at: [-144, 170], via: [[-168, 165], [-194, 163], [-222, 169], [-247, 187], [-262, 214], [-259, 250]] },
  { to: 'row', from: 'tarn', at: [-263, 214], via: [[-280, 236], [-289, 264], [-281, 290], [-256, 308], [-240, 318]] },
  { to: 'stacks', from: 'gate', at: [34, -540], via: [[14, -532], [-14, -531], [-38, -540], [-58, -560], [-76, -588], [-90, -616], [-104, -642], [-112, -660]] },
];

// the faithful kneeling along the way to the chapel's door, [x, z, yaw]
export const KNEEL = [[-2.7, 19.4], [2.7, 18.6], [-2.6, 17.2], [2.6, 15.6], [-2.7, 14.9]].map(([x, z]) => [x, z, Math.PI + 0.12 * Math.sign(x)]);
// the great spruce by the chapel: x, z, how tall
export const YULE = [13.2, 9.4, 21];
// the spruces hung with lamps out on the places, in their metres, [x, z, height]; those of the yards are in homes.js
export const FIRS_OUT = { row: [[-5.4, 9.8, 5.2]], tarn: [[8.8, -1.2, 4.6]], camp: [[-2.2, 7.6, 5]] };
// the way the great spruce's outline was measured, and the two crowns that make it up, [yaw, model]
export const CROWNS = [[2.6, 0], [4.64, 1]];
const lit = (id) => FIRS_OUT[id].map(([x, z]) => [x, z, 0.5, 0.5]);
// gravestones by the chapel, [x, z, yaw]
export const GRAVES = [
  [-11, 6, 0.1],
  [-13.5, 7.5, -0.15],
  [-9, 9, 0.05],
  [-12, 11, 0.2],
  [-15, 12.5, -0.1],
  [-8.4, 12.4, 0.12],
  [-14.4, 19.2, -0.05],
  [-16, 9.5, 0.3],
];
// dead trees round the camp, [x, z]
// the fence round the camp, a run at a time from one side of its gate to the other: [x0, z0, x1, z1, what is left of it]
export const PALING = (() => {
  const [n, gate, half] = [22, -0.355, 0.088];
  const at = (i) => {
    const a = gate + half + (i / n) * (2 * Math.PI - 2 * half);
    const q = 30 + (i % n ? 0.9 * Math.sin(i * 2.3) : 0);
    return [q * Math.sin(a), q * Math.cos(a)];
  };
  const states = ['normal', 'crooked', 'normal', 'snowed', 'destroyed', 'crooked', 'normal'];
  return Array.from({ length: n }, (_, i) => [...at(i), ...at(i + 1), states[i % 7]]);
})();
export const TREES = [
  [-22, -2],
  [-27, 2.4],
  [22, 4],
  [24, -14],
  [-6, -22],
  [8, -24],
  [-26, 14],
];

// Lantern Row's cabins, [x, z, turn]; the middle one is its hall, bigger than the rest
export const HALL = { w: 7.8, d: 6, h: 2.8, rise: 2.3 };
// two more across the way that nobody can open, [x, z, turn, state], and the wood kept by them, [x, z, turn, how many across]
export const ACROSS = [[-15.6, 13.2, 2.18, 'snowed'], [15.6, 13.2, -2.18, 'destroyed']];
// the broken cabins of the camp and the row, [x, z, turn, what is left of the door: hung, fallen or gone]
export const FALLEN = { camp: [12, -10, -0.3, 'fallen'], row: [15.6, 13.2, -2.18, 'hung'] };
export const WOODS = { row: [[-11, 17.4, 2.6, 11], [10.4, 17.6, -2.7, 9]], camp: [[-8.2, 17, 2.6, 11], [17.4, 5, -1.2, 9]] };
export const PARKED = { lab: [['van', 7.4, 9.0, -1.35, { tone: [0.86, 0.88, 0.87], flat: [] }]], row: [['pickup', -5.4, 17.6, 0.3, { tone: [0.4, 0.46, 0.36], flat: [2] }]], camp: [['estate', 5.4, 20.4, 0.5, { tone: [0.56, 0.42, 0.28], flat: [1, 2] }]] };
export const ROW = [
  [-16.5, 1.5, 0.42],
  [-8.6, -2.2, 0.2],
  [0, -6.6, 0],
  [8.6, -2.2, -0.2],
  [16.5, 1.5, -0.42],
];

// Lantern Row's fire, and the log seats round it: [x, z, turn]
export const BONFIRE = { x: 0, z: 2.2 };
export const SEATS = [0.62, 1.75, 2.9, 4.05, 5.2].map((a) => [BONFIRE.x + 3.15 * Math.sin(a), BONFIRE.z + 3.15 * Math.cos(a), a]);
// trees set by hand on a place's level ground, in its metres: [x, z, height, model]
export const PLANTED = {
  row: [
    [-21.6, -4.6, 13, 0], [-14.6, -7.9, 15.5, 8], [-9.4, -9.8, 11, 2], [-4.6, -13.4, 12.5, 4], [0.2, -14.8, 17, 8], [4.9, -13, 10.5, 1], [9.8, -10.4, 14, 3], [14.8, -7.8, 12, 0], [21.8, -4.2, 13.5, 5],
    [-18.4, -11.8, 12, 2], [-11.6, -15.4, 14.5, 4], [-5.4, -16.8, 11, 0], [2.6, -18, 16, 8], [8, -15.6, 12, 2], [13.8, -14.8, 13, 1], [19.4, -11.2, 11, 4], [-16.2, -17.6, 13, 8], [-1.6, -21.4, 14, 3], [11.8, -20.4, 15, 8], [18.6, -17.2, 12, 5],
    [-23.4, 4.4, 9.5, 9], [-24.6, 7.6, 8, 9], [23.4, 3.6, 9, 9], [25.2, 5.6, 10.5, 9],
    [-15.2, 20.6, 8.4, 2], [-20.6, 19.4, 13, 8], [-9.6, 21.8, 11, 4], [8.8, 21.6, 10, 5], [14.6, 20.4, 8.8, 1], [20, 19.8, 12.5, 8],
    [-12.4, -6.6, 2.4, 1], [12.2, -6.8, 2, 3], [7, 17.2, 1.8, 2], [-23.8, -0.8, 2.6, 4], [24.2, -0.4, 2.2, 1],
  ],
  // old cedars close round the temple's hall and along its wall, as they stand round a mountain temple
  chapel: [
    [-12.8, 1.4, 19, 8], [-15.8, -3.4, 22, 3], [-12.4, -6.2, 17, 0], [-17.4, -10.4, 20, 8], [-12.2, -13.6, 23, 4], [-16.6, -17, 16, 2], [-21.6, -7, 14, 1], [-23.8, -13.8, 19, 8],
    [12.9, 1.2, 18, 3], [16.8, -2.2, 21, 8], [12.2, -5.4, 16, 1], [17.4, -9.2, 19, 4], [12.4, -12.4, 22, 8], [22.8, -5.4, 15, 0], [23.6, -13.2, 20, 3], [18.2, -15.8, 17, 5],
    [-17.8, 4.4, 15, 8], [17.8, 15.2, 16, 2], [8.6, 19.4, 13, 0], [-17.4, 20.2, 14, 4], [-6.6, 19.6, 11.5, 1], [22.8, 3.2, 17, 8], [23.4, 17.6, 14, 4], [25.6, 10.4, 19, 3],
    [5.6, 25.6, 15, 8], [-5.8, 25.8, 16.5, 3], [11.4, 26.4, 13, 0], [-12.2, 26.2, 14.5, 2], [17.8, 25.4, 18, 8], [-18.6, 26.8, 17, 5], [-24.4, 22.4, 20, 8], [8.4, 30.4, 17, 4], [-8.8, 30.8, 18.5, 8],
    [-14.2, 9.6, 2.6, 1], [15.4, 5.8, 2.2, 3], [19.4, 19.4, 3, 2], [-7.4, 23.6, 2.4, 4], [20.6, 8.4, 2.8, 1],
  ],
};

// the stones heaved up round the crater, a way in at the front: [x, z, size, turn]
export const RIM = Array.from({ length: 46 }, (_, i) => {
  const r = (n) => ((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1;
  const a = 0.5 + (i / 45) * (Math.PI * 2 - 1) + 0.05 * (r(1) - 0.5);
  const d = 11.6 + 2.6 * r(2);
  return [d * Math.sin(a), d * Math.cos(a), 0.6 + 1.3 * r(3) ** 2, a];
});

// heaps of boulders at a site's edge, in its metres: [x, z, size]
export const HEAPS = { crash: [[-13.4, -17.6, 3.6], [16.2, 13.4, 3]], chapel: [[10.5, -22.5, 4.2]] };
const heaped = (id) => HEAPS[id].map(([x, z, s]) => [x, z, 1.15 * s, 0.95 * s]);

// the camp's crooked cabin stands open, [x, z, turn]: its walls either side of the way in, its chimney, its wood and what is inside
export const OPENED = [-15, 9, 1.2];
const turned = ([x, z, t], list) => list.map(([a, b, w, d, q = 0]) => [x + a * Math.cos(t) + b * Math.sin(t), z - a * Math.sin(t) + b * Math.cos(t), w, d, t + q]);
const shell = (at) => turned(at, [[-1.4, 2.1, 3.7, 0.36], [2.3, 2.1, 1.2, 0.36], [0, -2.1, 5.8, 0.36], [-2.6, 0, 0.36, 4.6], [2.6, 0, 0.36, 4.6], [-3.12, -0.85, 0.9, 0.9], [3.25, -0.7, 0.6, 2.1], [-1.95, -0.9, 1, 2.1], [-0.35, -1.55, 1.05, 0.7], [0.72, -1.72, 1.1, 0.5], [1.5, -0.55, 1, 0.76], [-2.1, 1.35, 0.6, 0.6]]);
// the camp's bath house, [x, z, turn]
export const BATHHOUSE = [-14, -19.2, 0.63];
// more houses at the camp nobody can open, [shape, x, z, turn, state]
export const MORE = [['cabin', -22.6, -8.6, 1.13, 'worn'], ['shed', 1.6, -21, 0.05, 'sound']];
const stacked = (id) => [...WOODS[id].map(([x, z, t, n]) => [x, z, n * 0.175 + 0.6, 0.95, t]), ...PARKED[id].map(([, x, z, t]) => [x, z, 1.9, 4.9, t])];

// each site's walls in its own metres, [x, z, w, d, yaw]; +z is the site's front
export const WALLS = {
  gate: [
    [0, -15, 44, 20],
    [0, -4, 24, 5],
    // the gatehouse: its leaves, wall, turrets and buttresses, the fire bowls and the coach
    [0, -1.2, 10.6, 0.9],
    ...[-1, 1].flatMap((k) => [[k * 9.2, -0.6, 7.6, 2.5], [k * 7.5, 0.5, 3.3, 3.3], [k * 12.75, 1.3, 1.3, 1.8], [k * 6.5, 7.6, 1.5, 1.5]]),
    [18.6, -5, 8, 5],
    [-18.6, -5, 8, 5],
    [-20.4, 9, 2.1, 3.9, 0.5],
    // the cliff to its right
    [38, -11, 30, 9, -0.19],
    [62, -5, 24, 10, -0.17],
    // an old power pole
    [17, 14, 0.3, 0.3],
  ],
  lab: [
    [0, -6, 14.5, 0.5],
    [-7, 0, 0.5, 12.5],
    [7, 0, 0.5, 12.5],
    // the hospital round it, the pillars of its canopy, its iron stair, the towers, the curtain wall, the gateposts and the ambulance
    [-9.62, -1.4, 4.9, 17.3],
    [9.62, -1.4, 4.9, 17.3],
    [0, -8.12, 24.1, 3.8],
    [0, 6.62, 24.1, 1.25],
    [-3.3, 10.7, 0.5, 0.5],
    [3.3, 10.7, 0.5, 0.5],
    // the glass room under it
    [-1.7, 8.72, 0.16, 2.9], [1.7, 8.72, 0.16, 2.9], [-1.28, 10.12, 0.9, 0.16], [1.28, 10.12, 0.9, 0.16],
    [12.95, -2.4, 1.5, 6.6],
    ...POSTS.flatMap(([x, z, h]) => postSolids(x, z, h)),
    ...PARKED.lab.map(([, x, z, t]) => [x, z, 2, 5.2, t]),
    [8.9, 14.5, 9.2, 1.4],
    [-6.1, 14.5, 3.8, 1.4],
    [-16.3, 1, 1.4, 8.2],
    [15.7, 6.5, 1.4, 9.2],
    [-3.95, 14.5, 1.2, 1.2],
    [3.95, 14.5, 1.2, 1.2],
    [9.9, 17.6, 9.8, 2.4],
    [7.3, 12.8, 3, 1.6],
    [-7, 12.7, 3, 1.6, -0.5],
    // the yard behind it and at its sides, and what they worked at inside
    ...labYardSolids(BLOCK),
    ...LABWORK,
    // inside: the tanks, the cabinets and the controls
    [-5.65, -1.4, 1.4, 1.4],
    [-5.65, 1.2, 1.4, 1.4],
    [-5.65, 3.5, 1.4, 1.4],
    [6.25, 2.3, 0.9, 4],
    [0.6, -5.2, 2.8, 0.8],
    // the pipes, the switch cabinet and the compressor
    [-6.45, -3.35, 0.4, 2],
    [6.36, -0.5, 0.52, 1.06],
    [4.1, 5.1, 1.68, 0.6],
    // round the mine's shaft
    [2.45, -3.75, 0.2, 3.08],
    [5.35, -3.75, 0.2, 3.08],
    [3.9, -5.2, 3.08, 0.2],
  ],
  chapel: [
    [0, -6, 14, 24.4],
    [0, 9, 6.9, 6.7],
    ...KNEEL.map(([x, z, t]) => [x, z, 0.75, 0.9, t]),
    [YULE[0], YULE[1], 1.2, 1.2],
    ...GRAVES.map(([x, z, t]) => [x, z, 0.76, 0.76, t]),
    ...heaped('chapel'),
  ],
  camp: [
    [-12, -8, 5.9, 4.9, 0.2],
    ...turned(FALLEN.camp, ruinWalls()),
    ...shell(OPENED),
    [13, 11, 5.9, 4.9, -1.4],
    [-22.6, -8.6, 5.9, 4.9, 1.13],
    [1.6, -21, 4, 3.3, 0.05],
    ...turned(BATHHOUSE, [[0, 0, 11.1, 8.9], [-1.72, 6.1, 0.3, 0.3], [1.72, 6.1, 0.3, 0.3], [6.5, -2.4, 2.2, 3], [6.5, -4.9, 1.2, 1.2], [6.5, 0, 2.1, 0.9], [-2.9, 4.85, 1.5, 0.45]]),
    ...stacked('camp'),
    [20, 16, 0.3, 0.3],
    [8, 22, 0.3, 0.3],
    [-6, 24, 0.3, 0.3],
    [-19, 20, 0.3, 0.3],
    // the fence where it stands, the sign's posts and fallen half, the canoes, what lies under the canopies
    ...PALING.flatMap(([x0, z0, x1, z1, state]) => fenceWalls([[[x0, z0], [x1, z1]], 'board', state])),
    [-3.2, 16, 0.4, 0.4],
    [3.2, 16, 0.4, 0.4],
    [1.35, 17.3, 2.7, 0.7, 0.34],
    [3.6, -14.2, 1.2, 4.7, 0.5],
    [6.8, 5.8, 0.95, 4.6, 0.95],
    [20.4, -19.2, 0.9, 4.4, -0.78],
    [-6.2, -4, 2.2, 0.8, 0.3],
    [-4, -14.8, 1.9, 0.7, 0.12],
    ...TREES.map(([x, z]) => [x, z, 0.5, 0.5]),
    ...lit('camp'),
  ],
  crash: [...heaped('crash'), [0, 0, 3.6, 8, 0.6], [-6.8, 4.6, 2.2, 3.6, -1.05], [6.6, 4.2, 3.4, 2.7, 0.75], [-5.2, -6.6, 1.5, 1.5], [7.4, -5.8, 0.6, 1.8, 0.8], [2.6, 8.6, 1.2, 1.2], [-2.4, 9.4, 2.4, 0.9, 0.5], ...RIM.map(([x, z, s, a]) => [x, z, 1.45 * s, 0.95 * s, a])],
  tarn: [
    ...lit('tarn'),
    // the front wall short of the torn corner, the left one, the back, and the right either side of the door
    [1.65, 4.4, 7.1, 0.3],
    [-5.2, -1.6, 0.3, 6],
    [0, -4.6, 10.7, 0.3],
    [5.2, -1.83, 0.3, 5.55],
    [5.2, 3.33, 0.3, 2.15],
    // what is in the house: sofa, fallen bookcase, stove, kitchen, bed, trunk, the standing bookcase, table, crates, workbench, posts
    [1.9, 3.75, 2.1, 0.9, 2.95],
    [3.05, -0.85, 1.25, 2, 0.35],
    [2.2, -3.95, 0.8, 0.7],
    [4.7, -2.65, 0.7, 3.5],
    [-3.55, -3.05, 1.5, 2.1, 0.3],
    [-1.75, -4.1, 1, 0.6],
    [0.35, -4.3, 1.25, 0.4],
    [-2.25, 0.35, 1.1, 1, 0.5],
    [4.45, 3.8, 1.2, 0.8],
    [-4.7, -1.05, 0.8, 1.5],
    [-1.9, -0.7, 0.22, 0.22],
    [0.75, -0.7, 0.22, 0.22],
    // armchair, side table, drawers, suitcases, barrel, ladder's foot
    [0.2, -2.45, 0.85, 0.8, 0.5],
    [0.4, 3.9, 0.6, 0.5],
    [-0.95, 4.05, 1.1, 0.5],
    [-1.6, -1.35, 0.75, 0.5, 0.3],
    [4.72, 2.85, 0.6, 0.6],
    [-0.6, 0.15, 0.5, 0.4],
    // the balcony's rail, the chimney, the logs, the pallets, the boat and the lamp
    [2.45, 6.55, 5.5, 0.15],
    [5.25, 5.5, 0.12, 2.1],
    [5.8, -3.3, 1.2, 1.2],
    [5.75, -1.3, 0.6, 1.8],
    [10.6, 6, 1.3, 1.3, 0.3],
    [-10.4, -1.5, 1.5, 4, 0.3],
    [11.6, -2.4, 0.3, 0.3],
  ],
  row: [
    ...lit('row'),
    ...ROW.map(([x, z, t], i) => (i === 2 ? [x, z, HALL.w + 0.6, HALL.d + 0.7, t] : [x, z, 5, 4.6, t])),
    ...ACROSS.map(([x, z, t]) => [x, z, 5, 4.6, t]),
    ...[-3.7, 3.7].map((x) => [x, -2.15, 0.2, 0.2]),
    ...stacked('row'),
    [-3.4, 11, 0.3, 0.3],
    [3.4, 11, 0.3, 0.3],
    [BONFIRE.x, BONFIRE.z, 1.9, 1.9],
    ...SEATS.map(([x, z, t]) => [x, z, 2, 0.46, t]),
    [-5.4, 0.6, 2.6, 1.1, 0.5],
  ],
  stacks: [
    // the bunker's wall, open where its shutter is up, and the shaft behind it
    [-7.8, -14, 10.4, 5],
    [7.8, -14, 10.4, 5],
    [0, -16.4, 5.4, 0.4],
    [-1.41, -14.1, 0.14, 2.9],
    [1.41, -14.1, 0.14, 2.9],
    [0, -15.51, 2.9, 0.14],
    [-18.4, -10, 5, 8, 0.4],
    [18.8, -9.5, 5, 9, -0.35],
    // the research camp before it, and the broken tower you can climb
    ...LABCAMP.solids.map((b) => b.slice(0, 5)),
    ...HIGH_WALLS,
    // the monolith, and the towers round it
    ...[0, 0.524, 1.047].map((t) => [0, -66, 21, 21, t]),
    ...[...TOWERS, ...OUTER].map(([x, z, w, d, , t]) => [x, z - 66, w + 1.2, d + 1.2, t]),
    // the town's houses and what stands in its streets
    ...HOUSES.map(([x, z, w, d, , t]) => [x, z, w + 0.5, d + 0.5, t]),
    ...PARK_SOLIDS,
    ...STREET.filter((q) => q[4]).map(([, x, z, t, w, d]) => [x, z, w, d, t]),
    [-25.4, 2, 3.6, 2.4, 0.2],
  ],
};

// what stands at each site from the asset pack, [model, x, z, yaw, scale, y, tilt]
export const PROPS = {
  gate: [],
  lab: [
    ['metal_office_desk', -5.5, -5.25, 0],
    ['metal_office_desk', -3.45, -5.25, 0],
    ['steel_frame_shelves_01', 6.45, -4, Math.PI / 2, 0.1],
    ['steel_frame_shelves_01', 6.45, -2.85, Math.PI / 2, 0.1],
    ['steel_frame_shelves_01', 6.45, -1.7, Math.PI / 2, 0.1],
    ['mounted_fluorescent_lights', 0, -1.5, Math.PI / 2, 1, 3.36],
    ['security_camera_01', 2.95, 7.3, 0.5, 1.5, 2.9],
  ],
  chapel: [
    ['dry_branches_medium_01', -7, 14, 0.4],
    ['dry_branches_medium_01', 9.5, 18.8, 2.1],
  ],
  camp: [['covered_car', 17, 0, 0.6]],
  crash: [],
  tarn: [],
  row: [],
  stacks: [],
};

// the solid props' footprints at scale 1, [w, d, h, x, z]: size, height and the footprint's centre in the model
export const FOOT = {
  barrel_03: [0.64, 0.64, 0.93, 0, 0],
  portable_generator: [0.82, 0.56, 0.6, 0, 0],
  covered_car: [1.8, 4.4, 1.7, 0, 0],
  metal_office_desk: [2, 0.95, 0.79, 0, 0],
  steel_frame_shelves_01: [11, 5, 21.4, 0, 0],
  utility_box_02: [0.92, 0.43, 1.12, 0, 0],
};

// a site's local point (lx, lz) in world metres
export function siteToWorld(s, lx, lz) {
  const c = Math.cos(s.yaw);
  const n = Math.sin(s.yaw);
  return [s.x + lx * c + lz * n, s.z - lx * n + lz * c];
}

// a prop's footprint in its site's metres, [x, z, w, d, yaw]
export function propFoot([id, x, z, yaw = 0, scale = 1]) {
  const [w, d, , ox, oz] = FOOT[id];
  return [x + scale * (ox * Math.cos(yaw) + oz * Math.sin(yaw)), z + scale * (-ox * Math.sin(yaw) + oz * Math.cos(yaw)), w * scale, d * scale, yaw];
}

// the props you bump into: solid ones standing on the ground
export const solidProps = (id) => PROPS[id].filter(([m, , , , , y = 0]) => FOOT[m] && y < 0.2);

// every site's walls as turned blocks in world metres, for the walker
export function siteSolids() {
  const out = [];
  for (const s of SITES)
    for (const [lx, lz, w, d, turn = 0] of [...WALLS[s.id], ...(FENCES[s.id] ?? []).flatMap(fenceWalls), ...solidProps(s.id).map(propFoot)]) {
      const [x, z] = siteToWorld(s, lx, lz);
      out.push({ x, z, w, d, yaw: s.yaw + turn });
    }
  return out;
}

// how much of the snow's drift stands at (x, z): 0 within a site, easing to 1 half its radius beyond
export function siteFlat(x, z) {
  let k = 1;
  for (const s of [...SITES, SPIRE]) {
    const t = Math.min(1, Math.max(0, (Math.hypot(x - s.x, z - s.z) - s.r) / (0.5 * s.r)));
    k = Math.min(k, t * t * (3 - 2 * t));
  }
  return k;
}

// the roofed rooms you can walk into, [x, z, w, d, turn] in their site's metres
export const ROOFS = { lab: [[0, 0.35, 13.5, 12.2], [0, 8.4, 4.4, 3.6]], tarn: [[0, -0.1, 10.4, 9]], stacks: [[0, -13.8, 5.2, 4.6]], camp: [[OPENED[0], OPENED[1], 5.4, 4.4, OPENED[2]], ...turned(BATHHOUSE, [[0, 5.35, 4.4, 2.1], [6.5, -2.4, 2.2, 3]])] };
// how high the ceilings are over the mine's lifts
const CEILINGS = { lab: 3.42, stacks: 3.62, tarn: 3 };
// the closed room nearest world (x, z) that a lift stands in: its middle, size, turn and ceiling over ground(x, z), or null
export function roomNear(x, z, ground = () => 0) {
  // the camp's open cabin, while you are about it
  const camp = SITES.find((q) => q.id === 'camp');
  const [ox, oz, ow, od, turn] = ROOFS.camp[0];
  const [cx, cz] = siteToWorld(camp, ox, oz);
  if (Math.hypot(cx - x, cz - z) < 50) return { x: cx, z: cz, w: ow + 0.4, d: od + 0.4, yaw: camp.yaw + turn, top: ground(cx, cz) + 2.62, dim: 0.75 };
  const id = shaftNear(x, z).site;
  const s = SITES.find((q) => q.id === id);
  if (id === HIGH.site) {
    // the tent you are in is the room, or the tower beside you, or the lift's bunker; the others near you are kept clear of snow too
    const [lx, lz, w, d] = ROOFS[id][0];
    const box = (a, b, wide, deep, turn, top, more) => {
      const [px, pz] = siteToWorld(s, a, b);
      return { x: px, z: pz, w: wide, d: deep, yaw: s.yaw + turn, top: ground(px, pz) + top, far: Math.hypot(px - x, pz - z), ...more };
    };
    const all = [
      box(HIGH.x, HIGH.z, HIGH.w - 0.3, HIGH.d - 0.3, HIGH.turn, HIGH.base + HIGH.n * HIGH.floor - 0.1, { dim: 0.9, near: 17 }),
      ...LABCAMP.covers.map(([a, b, wide, deep, turn, top]) => box(a, b, wide, deep, turn, top, { dim: 0.6 })),
      box(lx, lz, w + 0.6, d + 0.5, 0, CEILINGS[id], { dim: 0.1, near: Infinity }),
    ];
    const inside = (q) => {
      const [a, b] = worldToSite(q, x, z);
      return Math.abs(a) < q.w / 2 && Math.abs(b) < q.d / 2;
    };
    const here = all.find((q) => !q.near && inside(q)) ?? all.find((q) => q.far < q.near);
    return { ...here, top: here.near ? here.top : here.top + 1.4, lids: all.filter((q) => q !== here).sort((a, b) => a.far - b.far).slice(0, 5) };
  }
  // under the lake house it is the cellar, and daylight hardly comes down there
  if (id === CELLAR.site) {
    const { x0, x1, z1 } = CELLAR;
    const z0 = SHAFT.z - SHAFT.w / 2;
    const [cx, cz] = siteToWorld(s, (x0 + x1) / 2, (z0 + z1) / 2);
    const [lx, lz, w, d] = ROOFS[id][0];
    const [hx, hz] = siteToWorld(s, lx, lz);
    // and no snow settles in the house over it but what blows in
    const lids = [{ x: hx, z: hz, w, d, yaw: s.yaw, top: ground(s.x, s.z) + CEILINGS[id] }];
    return { x: cx, z: cz, w: x1 - x0 + 0.9, d: z1 - z0 + 0.9, yaw: s.yaw, top: ground(s.x, s.z) + 0.09, dim: 0.03, lids };
  }
  const [lx, lz, w, d] = ROOFS[id][0];
  const [rx, rz] = siteToWorld(s, lx, lz);
  return { x: rx, z: rz, w: w + 0.6, d: d + 0.5, yaw: s.yaw, top: ground(s.x, s.z) + CEILINGS[id], dim: { stacks: 0.1, lab: 0.32 }[id] };
}
// floors raised off the ground, [x, z, w, d, height, turn] in their site's metres
export const FLOORS = { lab: [[3.9, -3.75, 2.9, 2.9, 0.03], [0, 8.72, 3.5, 2.9, 0.07]], stacks: [[0, -13.8, 5.2, 4.6, 0.1]], tarn: [[0, -0.1, 10.5, 9.1, 0.1], [1.8, 5.5, 6.9, 2.2, 0.1]], camp: [[OPENED[0], OPENED[1], 5, 4, 0.14, OPENED[2]]] };
// the cellar under the lake house, in that site's metres: its walls and floor, its stairs and how much of them the trapdoor opens over, its posts, and the footprints of what is kept there
export const CELLAR = {
  site: 'tarn', x0: -2.5, x1: 2.5, z0: -1.95, z1: 2.35, floor: -3.7,
  stair: { x: 1.75, w: 1.1, top: 2.1, foot: -1.1, mouth: 2 },
  posts: [[0.98, -0.75], [0.98, 1.8], [-1.35, -0.75]],
  kept: [[-2.1, 0.05, 0.5, 1.7], [-1.95, 1.75, 1.1, 1.1], [0.05, 2, 0.7, 0.6]],
};
// the old mine's shaft down in that cellar: its middle, how wide it and its cage are, and how high the floor round it is
export const SHAFT = { site: 'tarn', x: -0.7, z: -3.3, w: 2.7, cage: 2.2, floor: CELLAR.floor };

// every shaft of the mine, the lake house's first; each cage's open side faces its site's front
export const SHAFTS = [SHAFT, { ...SHAFT, site: 'lab', x: 3.9, z: -3.75, floor: 0.03 }, { ...SHAFT, site: 'stacks', x: 0, z: -14.1, floor: 0.1 }];
// the shaft nearest world (x, z)
export function shaftNear(x, z) {
  const far = (s) => {
    const q = SITES.find((p) => p.id === s.site);
    const [a, b] = siteToWorld(q, s.x, s.z);
    return Math.hypot(a - x, b - z);
  };
  return SHAFTS.reduce((a, b) => (far(b) < far(a) ? b : a));
}

// world (x, z) in a site's own metres
export function worldToSite(s, x, z) {
  const [dx, dz, c, n] = [x - s.x, z - s.z, Math.cos(s.yaw), Math.sin(s.yaw)];
  return [dx * c - dz * n, dx * n + dz * c];
}
// the first of a table's rectangles that (x, z) is in, and its site
function within(table, x, z) {
  for (const s of SITES) {
    if (!table[s.id] || Math.hypot(x - s.x, z - s.z) > s.r + 2) continue;
    const [lx, lz] = worldToSite(s, x, z);
    const q = table[s.id].find((r) => {
      const [rx, rz, w, d] = r;
      const t = r[table === FLOORS ? 5 : 4] ?? 0;
      const [a, b, c, n] = [lx - rx, lz - rz, Math.cos(t), Math.sin(t)];
      return Math.abs(a * c - b * n) < w / 2 && Math.abs(a * n + b * c) < d / 2;
    });
    if (q) return [s, q];
  }
  return null;
}
// snow the wind has carried in through an opening: tongues over a floor, [x, z, how far], in their site's metres
export const BLOWN = { tarn: [[-4.7, 3.9, 2.9], [-2.9, 2.3, 1.9], [-4.8, 1.3, 1.5]], stacks: [[0.4, -11.4, 1.9]] };
// how much of it lies at (lx, lz), 0..1
export function blownIn(id, lx, lz) {
  let k = 0;
  for (const [x, z, r] of BLOWN[id] ?? []) {
    const a = Math.atan2(lz - z, lx - x);
    k = Math.max(k, 1 - Math.hypot(lx - x, lz - z) / (r * (1 + 0.16 * Math.sin(a * 3 + x) + 0.08 * Math.sin(a * 7 + z))));
  }
  return k * k * (3 - 2 * k) * (k > 0);
}
// whether (x, z) is under a roof
export const indoors = (x, z) => x > FAR || Boolean(within(ROOFS, x, z));
// whether (x, y, z) has a roof or a floor of the broken tower over it
export function roofedAt(x, y, z, ground = () => 0) {
  if (indoors(x, z)) return true;
  const s = SITES.find((q) => q.id === HIGH.site);
  const [hx, hz] = siteToWorld(s, HIGH.x, HIGH.z);
  const [lx, lz] = worldToSite({ x: hx, z: hz, yaw: s.yaw + HIGH.turn }, x, z);
  return Math.abs(lx) < HIGH.w / 2 && Math.abs(lz) < HIGH.d / 2 && y < ground(hx, hz) + HIGH.base + HIGH.n * HIGH.floor + 0.5;
}
// the height of the floor at (x, z), or -Infinity where there is none
export function deckAt(x, z, ground = () => 0) {
  const q = within(FLOORS, x, z);
  return q ? ground(q[0].x, q[0].z) + q[1][4] : -Infinity;
}

// the site (x, z) is in, or undefined
export const siteAt = (x, z) => SITES.find((s) => Math.hypot(x - s.x, z - s.z) < s.r + 2);
// whether (x, z) with clearance rad stands in a site
// whether (x, z) is within room metres of a house by the Stacks
export const inTown = (x, z, room = 0) => {
  const s = SITES.find((q) => q.id === 'stacks');
  if (Math.hypot(x - s.x, z - s.z) > 260) return false;
  const [a, b] = worldToSite(s, x, z);
  return inHouse(a, b, room) || inStreet(a, b, room) || [...TOWERS, ...OUTER].some(([tx, tz, w, d]) => Math.abs(a - tx) < w / 2 + room && Math.abs(b + 66 - tz) < d / 2 + room);
};
export const inSite = (x, z, rad = 0) => Math.hypot(x - SPIRE.x, z - SPIRE.z) - rad < SPIRE.r || SITES.some((s) => Math.hypot(x - s.x, z - s.z) - rad < s.r);
