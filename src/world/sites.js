// The landmarks on the Copper 9 surface: where each stands, the room it keeps clear, and the walls you bump into

import { FENCES, fenceWalls } from './fences.js';

export const SITES = [
  { id: 'gate', name: 'Shelter 12 gate', x: 0, z: -560, yaw: 0, r: 36 },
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
// the towers round it in its own metres: [x, z, width, depth, height, turn, how it is built]
export const TOWERS = [
  [-40, 32, 24, 20, 214, 0.3, { style: 'fins', ribs: 8, taper: 0.06, bite: 0.12, spike: 22, lean: 0.012 }],
  [41, 27, 22, 21, 158, -0.24, { ribs: 7, bite: 0.42, lean: -0.022 }],
  [-61, -10, 26, 22, 262, 0.12, { style: 'fins', ribs: 8, taper: 0.05, bite: 0.08, spike: 40, lean: 0.01 }],
  [62, -14, 24, 20, 196, 0.42, { style: 'frame', ribs: 7, bite: 0.4 }],
  [-37, -52, 28, 23, 308, -0.2, { style: 'fins', ribs: 8, taper: 0.05, bite: 0.07, spike: 46, lean: -0.012 }],
  [9, -66, 30, 24, 236, 0.1, { ribs: 8, bite: 0.32, lean: 0.016 }],
  [48, -54, 23, 21, 204, -0.5, { style: 'frame', ribs: 7, bite: 0.5, lean: -0.03 }],
  [-96, 28, 22, 20, 148, 0.7, { style: 'frame', ribs: 6, bite: 0.46, lean: 0.05 }],
  [-102, -52, 24, 22, 186, 0.35, { ribs: 7, bite: 0.36, lean: -0.02 }],
  [-58, -106, 26, 22, 254, 0.15, { style: 'fins', ribs: 8, taper: 0.07, bite: 0.2, spike: 24, lean: 0.02 }],
  [30, -112, 27, 24, 288, -0.12, { style: 'fins', ribs: 8, taper: 0.05, bite: 0.09, spike: 38, lean: -0.008 }],
  [98, -58, 22, 20, 152, 0.2, { ribs: 6, bite: 0.44, lean: 0.03 }],
  [92, 26, 20, 18, 126, -0.4, { ribs: 6, bite: 0.5, lean: -0.05 }],
  [-74, 78, 20, 18, 112, 0.5, { style: 'frame', ribs: 6, bite: 0.55, lean: 0.05 }],
  [70, 74, 21, 18, 98, -0.62, { style: 'frame', ribs: 6, bite: 0.6, lean: -0.04 }],
];

// the way on foot to each later place: the road it leaves, the last point it shares with it, then its bends
export const TRAILS = [
  { to: 'tarn', from: 'lake', at: [-144, 170], via: [[-168, 165], [-194, 163], [-222, 169], [-247, 187], [-262, 214], [-259, 250]] },
  { to: 'row', from: 'tarn', at: [-263, 214], via: [[-280, 236], [-289, 264], [-281, 290], [-256, 308], [-240, 318]] },
  { to: 'stacks', from: 'gate', at: [34, -540], via: [[14, -532], [-14, -531], [-38, -540], [-58, -560], [-76, -588], [-90, -616], [-104, -642], [-112, -660]] },
];

// gravestones by the chapel, [x, z, yaw]
export const GRAVES = [
  [-11, 6, 0.1],
  [-13.5, 7.5, -0.15],
  [-9, 9, 0.05],
  [-12, 11, 0.2],
  [-15, 12.5, -0.1],
  [-10, 14, 0.12],
  [-13, 16, -0.05],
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
  [-20, -16],
  [22, 4],
  [24, -14],
  [-6, -22],
  [8, -24],
  [-26, 14],
];

// Lantern Row's cabins, [x, z, turn]
export const ROW = [
  [-16.5, 1.5, 0.42],
  [-8.6, -2.2, 0.2],
  [0, -3.6, 0],
  [8.6, -2.2, -0.2],
  [16.5, 1.5, -0.42],
];

// Lantern Row's fire, and the log seats round it: [x, z, turn]
export const BONFIRE = { x: 0, z: 2.2 };
export const SEATS = [0.62, 1.75, 2.9, 4.05, 5.2].map((a) => [BONFIRE.x + 3.15 * Math.sin(a), BONFIRE.z + 3.15 * Math.cos(a), a]);
// trees set by hand on a place's level ground, in its metres: [x, z, height, model]
export const PLANTED = {
  row: [
    [-21.6, -4.6, 13, 0], [-14.6, -7.9, 15.5, 8], [-9.4, -9.8, 11, 2], [-4.3, -10, 12.5, 4], [0.4, -11.6, 17, 8], [4.7, -9.6, 10.5, 1], [9.6, -9.9, 14, 3], [14.8, -7.8, 12, 0], [21.8, -4.2, 13.5, 5],
    [-18.4, -11.8, 12, 2], [-11.6, -15.4, 14.5, 4], [-5.4, -16.8, 11, 0], [2.6, -18, 16, 8], [8, -15.6, 12, 2], [13.8, -14.8, 13, 1], [19.4, -11.2, 11, 4], [-16.2, -17.6, 13, 8], [-1.6, -21.4, 14, 3], [11.8, -20.4, 15, 8], [18.6, -17.2, 12, 5],
    [-23.4, 4.4, 9.5, 9], [-24.6, 7.6, 8, 9], [-22.6, 9.6, 10, 9], [23.4, 3.6, 9, 9], [25.2, 5.6, 10.5, 9],
    [-18, 16, 10, 0], [-13.4, 18.4, 8.4, 2], [-20.6, 19.4, 13, 8], [-9.6, 21.8, 11, 4], [8.8, 21.6, 10, 5], [13.6, 18.6, 8.8, 1], [19.4, 19.8, 12.5, 8], [16.4, 15.8, 7.4, 3],
    [-12.4, -6.6, 2.4, 1], [12.2, -6.8, 2, 3], [-6.8, 17.6, 2.2, 0], [7, 17.2, 1.8, 2], [-23.8, -0.8, 2.6, 4], [24.2, -0.4, 2.2, 1],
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

// each site's walls in its own metres, [x, z, w, d, yaw]; +z is the site's front
export const WALLS = {
  gate: [
    [0, -15, 44, 20],
    [0, -4, 24, 2],
    [-6.6, -0.5, 2.6, 5],
    [6.6, -0.5, 2.6, 5],
    [0, -0.5, 10.6, 1],
    [-14, 1.5, 12, 1.6, 0.35],
    [14, 1.5, 12, 1.6, -0.35],
    [-21, 9, 2.45, 6.1, 0.25],
    // the lift house and the shaft in it
    [12.5, 8, 0.7, 5.2],
    [17.5, 8, 0.7, 5.2],
    [15, 5.7, 5.7, 0.6],
    [12.95, 10.3, 1.1, 0.6],
    [17.05, 10.3, 1.1, 0.6],
    [13.59, 7.6, 0.14, 2.9],
    [16.41, 7.6, 0.14, 2.9],
    [15, 6.19, 2.9, 0.14],
  ],
  lab: [
    [0, -6, 14.5, 0.5],
    [-7, 0, 0.5, 12.5],
    [7, 0, 0.5, 12.5],
    [-4.75, 6, 4.5, 0.5],
    [4.75, 6, 4.5, 0.5],
    // the leaning walls round it, the portal, the towers, the curtain wall and the gateposts
    [-8.2, -0.5, 2.6, 15.6],
    [8.2, -0.5, 2.6, 15.6],
    [-6, 7.7, 6.6, 3],
    [6, 7.7, 6.6, 3],
    [0, -7.5, 17, 2.8],
    [-10.5, 9.2, 4.6, 4.6],
    [10.5, 9.2, 4.6, 4.6],
    [8.9, 14.5, 9.2, 1.4],
    [-6.1, 14.5, 3.8, 1.4],
    [-16.1, 2, 1.4, 8.2],
    [15.7, 6.5, 1.4, 9.2],
    [-3.95, 14.5, 1.2, 1.2],
    [3.95, 14.5, 1.2, 1.2],
    [9.9, 17.6, 9.8, 2.4],
    [4.9, 12, 3, 1.6],
    [-5.9, 12.3, 3, 1.6, -0.5],
    // inside: the tanks, the cabinets, the controls and the girder under the door
    [-5.65, -1.4, 1.4, 1.4],
    [-5.65, 1.2, 1.4, 1.4],
    [-5.65, 3.5, 1.4, 1.4],
    [6.25, 2.3, 0.9, 4],
    [0.6, -5.2, 2.8, 0.8],
    // the pipes, the switch cabinet and the compressor
    [-6.45, -3.35, 0.4, 2],
    [6.36, -0.5, 0.52, 1.06],
    [4.1, 5.1, 1.68, 0.6],
    [1.95, 6.8, 0.3, 0.6],
    // round the mine's shaft
    [2.49, -3.75, 0.14, 2.9],
    [5.31, -3.75, 0.14, 2.9],
    [3.9, -5.16, 2.9, 0.14],
  ],
  chapel: [
    [0, -6, 12.4, 24],
    [0, 9, 6.5, 6.5],
    ...GRAVES.map(([x, z, t]) => [x, z, 0.8, 0.3, t]),
    ...heaped('chapel'),
  ],
  camp: [
    [-12, -8, 5.9, 4.9, 0.2],
    [12, -10, 5.9, 4.9, -0.3],
    [-15, 9, 5.9, 4.9, 1.2],
    [13, 11, 5.9, 4.9, -1.4],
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
  ],
  crash: [...heaped('crash'), [0, 0, 3.6, 8, 0.6], [-6.8, 4.6, 2.2, 3.6, -1.05], [6.6, 4.2, 3.4, 2.7, 0.75], [-5.2, -6.6, 1.5, 1.5], [7.4, -5.8, 0.6, 1.8, 0.8], [2.6, 8.6, 1.2, 1.2], [-2.4, 9.4, 2.4, 0.9, 0.5], ...RIM.map(([x, z, s, a]) => [x, z, 1.45 * s, 0.95 * s, a])],
  tarn: [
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
    // the door leant outside, the balcony's rail, the chimney, the logs, the pallets, the boat and the lamp
    [5.6, 3.15, 0.5, 1.3],
    [2.45, 6.55, 5.5, 0.15],
    [5.25, 5.5, 0.12, 2.1],
    [5.8, -3.3, 1.2, 1.2],
    [5.75, -1.3, 0.6, 1.8],
    [10.6, 6, 1.3, 1.3, 0.3],
    [-10.4, -1.5, 1.5, 4, 0.3],
    [11.6, -2.4, 0.3, 0.3],
  ],
  row: [
    ...ROW.map(([x, z, t]) => [x, z, 5, 4.6, t]),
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
    // the monolith, and the towers round it
    ...[0, 0.524, 1.047].map((t) => [0, -66, 21, 21, t]),
    ...TOWERS.map(([x, z, w, d, , t]) => [x, z - 66, w + 1.2, d + 1.2, t]),
    [12, 7.5, 6.1, 2.45, 0.5],
    [-12, 8.5, 5.4, 3.4, 0.8],
    [-8.6, 14.6, 3.6, 2.4, 0.2],
    [11.2, -1.5, 1.6, 1.6, 0.2],
  ],
};

// what stands at each site from the asset pack, [model, x, z, yaw, scale, y, tilt]
export const PROPS = {
  gate: [
    ['security_camera_01', -7.6, 2.1, 0.5, 1.5, 8.2],
    ['security_camera_01', 7.6, 2.1, -0.5, 1.5, 8.2],
    ['utility_box_02', -9.5, 1.25, 0.35, 1.25],
  ],
  lab: [
    ['metal_office_desk', -5.5, -5.25, 0],
    ['metal_office_desk', -3.45, -5.25, 0],
    ['steel_frame_shelves_01', 6.45, -4, Math.PI / 2, 0.1],
    ['steel_frame_shelves_01', 6.45, -2.85, Math.PI / 2, 0.1],
    ['steel_frame_shelves_01', 6.45, -1.7, Math.PI / 2, 0.1],
    ['mounted_fluorescent_lights', 0, -1.5, Math.PI / 2, 1, 3.36],
    ['security_camera_01', 2.95, 9.6, 0.5, 1.5, 3.1],
  ],
  chapel: [
    ['dry_branches_medium_01', -7, 14, 0.4],
    ['dry_branches_medium_01', 8, 10, 2.1],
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

// the roofed rooms you can walk into, [x, z, w, d] in their site's metres
export const ROOFS = { gate: [[15, 8, 4.4, 4.2]], lab: [[0, 0, 13.5, 11.5]], tarn: [[0, -0.1, 10.4, 9]], stacks: [[0, -13.8, 5.2, 4.6]] };
// how high the ceilings are over the mine's lifts
const CEILINGS = { gate: 3.72, lab: 3.42, stacks: 3.62, tarn: 3 };
// the closed room nearest world (x, z) that a lift stands in: its middle, size, turn and ceiling over ground(x, z), or null
export function roomNear(x, z, ground = () => 0) {
  const id = shaftNear(x, z).site;
  const s = SITES.find((q) => q.id === id);
  // under the lake house it is the cellar, and daylight hardly comes down there
  if (id === CELLAR.site) {
    const { x0, x1, z1 } = CELLAR;
    const z0 = SHAFT.z - SHAFT.w / 2;
    const [cx, cz] = siteToWorld(s, (x0 + x1) / 2, (z0 + z1) / 2);
    const [lx, lz, w, d] = ROOFS[id][0];
    const [hx, hz] = siteToWorld(s, lx, lz);
    // and no snow settles in the house over it but what blows in
    const lid = { x: hx, z: hz, w, d, yaw: s.yaw, top: ground(s.x, s.z) + CEILINGS[id] };
    return { x: cx, z: cz, w: x1 - x0 + 0.9, d: z1 - z0 + 0.9, yaw: s.yaw, top: ground(s.x, s.z) + 0.09, dim: 0.03, lid };
  }
  const [lx, lz, w, d] = ROOFS[id][0];
  const [rx, rz] = siteToWorld(s, lx, lz);
  return { x: rx, z: rz, w: w + 0.6, d: d + 0.5, yaw: s.yaw, top: ground(s.x, s.z) + CEILINGS[id], dim: { gate: 0.1, stacks: 0.1 }[id] };
}
// floors raised off the ground, [x, z, w, d, height] in their site's metres
export const FLOORS = { gate: [[15, 8, 4.4, 4.2, 0.1]], lab: [[3.9, -3.75, 2.9, 2.9, 0.03]], stacks: [[0, -13.8, 5.2, 4.6, 0.1]], tarn: [[0, -0.1, 10.5, 9.1, 0.1], [1.8, 5.5, 6.9, 2.2, 0.1]] };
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
export const SHAFTS = [SHAFT, { ...SHAFT, site: 'lab', x: 3.9, z: -3.75, floor: 0.03 }, { ...SHAFT, site: 'gate', x: 15, z: 7.6, floor: 0.1 }, { ...SHAFT, site: 'stacks', x: 0, z: -14.1, floor: 0.1 }];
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
    const q = table[s.id].find(([rx, rz, w, d]) => Math.abs(lx - rx) < w / 2 && Math.abs(lz - rz) < d / 2);
    if (q) return [s, q];
  }
  return null;
}
// snow the wind has carried in through an opening: tongues over a floor, [x, z, how far], in their site's metres
export const BLOWN = { tarn: [[-4.7, 3.9, 2.9], [-2.9, 2.3, 1.9], [-4.8, 1.3, 1.5]], gate: [[15, 10.2, 1.7]], stacks: [[0.4, -11.4, 1.9]] };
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
export const indoors = (x, z) => Boolean(within(ROOFS, x, z));
// the height of the floor at (x, z), or -Infinity where there is none
export function deckAt(x, z, ground = () => 0) {
  const q = within(FLOORS, x, z);
  return q ? ground(q[0].x, q[0].z) + q[1][4] : -Infinity;
}

// the site (x, z) is in, or undefined
export const siteAt = (x, z) => SITES.find((s) => Math.hypot(x - s.x, z - s.z) < s.r + 2);
// whether (x, z) with clearance rad stands in a site
export const inSite = (x, z, rad = 0) => Math.hypot(x - SPIRE.x, z - SPIRE.z) - rad < SPIRE.r || SITES.some((s) => Math.hypot(x - s.x, z - s.z) - rad < s.r);
