// Where every house of the town round the Stacks stands, in that place's own metres: [x, z, w, d, h, turn, how it looks]

// houses side by side with their fronts along the line from a to b, each facing the line's left hand
const rowOf = (a, b, list) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const [nx, nz] = [uz, -ux];
  let at = 0;
  return list.map(([w, d, h, o = {}]) => {
    const mid = at + w / 2;
    at += w + (o.gap ?? 0.12);
    return [a[0] + ux * mid - (nx * d) / 2, a[1] + uz * mid - (nz * d) / 2, w, d, h, Math.atan2(nx, nz), o];
  });
};
const [RED, GREEN, BLUE, OCHRE] = [[0.34, 0.12, 0.09], [0.14, 0.26, 0.21], [0.16, 0.22, 0.34], [0.46, 0.32, 0.13]];
const [REDS, GREENS, BLUES, OCHRES] = [[0.55, 0.12, 0.1], [0.12, 0.3, 0.24], [0.16, 0.22, 0.4], [0.6, 0.42, 0.12]];

// up the road in, on its two sides
const WEST = rowOf([-30.4, 50.6], [-51.4, 93.6], [
  [13, 11, 18, { style: 'brick', look: 1, climb: true, shops: [{ name: '定食', lit: true, tone: RED, awning: REDS }, { tone: RED }], shy: 1 }],
  [10.5, 11, 25, { style: 'stone', shops: [{ name: '黒野銀行', tone: [0.3, 0.3, 0.3] }] }],
  [11, 10, 22, { style: 'shop', look: 2, shops: [{ name: '時計店', tone: BLUE }, { name: '靴', tone: OCHRE, awning: OCHRES }], shy: 2 }],
  [12, 10, 28, { style: 'brick', shops: [{ name: '洗濯', tone: GREEN }] }],
]);
const EAST = rowOf([-40.6, 98.6], [-19.6, 55.6], [
  [12, 8, 30, { style: 'flats', look: 2, shops: [{ name: '青果', tone: GREEN, awning: GREENS }, { tone: GREEN }] }],
  [11, 8, 26, { style: 'shop', shops: [{ name: '電気', tone: OCHRE }, {}] }],
  [12, 9, 25, { style: 'brick', look: 2, shops: [{ name: 'パン', lit: true, tone: BLUE, awning: BLUES }, { name: '茶', tone: RED }], shy: 3 }],
  [11, 10, 15, { style: 'shop', look: 3, shops: [{ name: '郵便局', tone: RED }] }],
]);
// round the camp's square: its left side, its near side and its right
const LEFT = rowOf([-41, -14.6], [-41, 40], [
  [14, 11, 24, { style: 'brick', shops: [{ name: '書店', tone: GREEN }, { name: '地図', tone: BLUE }], climb: true, shy: 4 }],
  [11, 11, 16, { style: 'shop', look: 1, shops: [{ name: '精肉', tone: RED, awning: REDS }, { tone: RED }] }],
  [16, 12, 33, { style: 'flats', shops: [{ name: '薬局', tone: GREEN, lit: true }, {}, { name: '玩具', tone: OCHRE }], shy: 5 }],
  [12.4, 11, 20, { style: 'brick', look: 2, sign: '塔ヶ原荘', shops: [{ name: '喫茶', tone: BLUE, awning: BLUES }, { tone: BLUE }] }],
]);
const NEAR = rowOf([-7.6, 47], [45, 47], [
  [11.4, 9.6, 19, { style: 'shop', look: 1, shops: [{ name: '二十四時間', lit: true, tone: BLUE }], shy: 8, roof: '北星電機' }],
  [13, 11, 22, { style: 'stone', look: 2, shops: [{ name: '図書館', tone: [0.22, 0.2, 0.18] }] }],
  [12, 11, 27, { style: 'brick', look: 1, shops: [{ name: '楽器', tone: OCHRE }, { name: 'レコード', tone: RED }], shy: 6 }],
  [15, 11, 24, { style: 'flats', look: 1, shops: [{ name: '自転車', tone: BLUE, awning: OCHRES }, { tone: BLUE }] }],
]);
const RIGHT = rowOf([44, 42.7], [44, 9.6], [
  [11, 11, 32, { style: 'flats', look: 1, sign: '塔ヶ原ホテル', shops: [{ name: '受付', tone: RED, lit: true }], roof: '黒野麦酒' }],
  [11.4, 10, 19, { style: 'brick', shops: [{ name: '理容', tone: RED }, { tone: RED }], shy: 7 }],
  [10, 10, 14, { style: 'shop', look: 2, shops: [{ name: '生花', tone: GREEN, awning: GREENS }] }],
]);
// two blocks of flats all alike, one behind the other up the bank beside the way to the town, their numbers on their ends
export const DANCHI = [[-76, 106], [-96, 105]].map(([x, z], i) => [x, z, 23, 10.4, 17, 1.37, { style: 'flats', look: i, danchi: 5 + i, lit: 0.09 }]);
export const QUARTERS = [[...WEST, ...LEFT], [...EAST, ...NEAR, ...RIGHT], DANCHI];
// the paved streets besides the road in, points along the middle of each: round the park, and round the clearing behind it
export const STREETS = [
  [[-38, 41.4], [39.6, 41.4]],
  [[-35, 41.4], [-35, -8], [-37, -14], [-43.4, -24], [-45, -34], [-45.6, -108]],
  [[37.8, 41.4], [37.8, 9]],
  [[-48, -108.6], [47, -108.6]],
  [[45.6, -108], [45.6, -26]],
];
export const HOUSES = QUARTERS.flat();
// whether (x, z) is within room metres of a paved street or a pavement
export const inStreet = (x, z, room = 0) => STREETS.some((pts) => pts.slice(1).some((q, i) => { const p = pts[i]; const l = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; const t = Math.min(1, Math.max(0, ((x - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1])) / l)); return Math.hypot(x - p[0] - t * (q[0] - p[0]), z - p[1] - t * (q[1] - p[1])) < 5.5 + room; }));
// what stands in the streets: [what, x, z, turn, w, d, more]; those with no size are stepped over
const L = Math.PI / 2;
export const STREET = [
  ['lamp', -38.6, 28, L, 0.5, 0.5], ['lamp', -38.6, 2, L, 0.5, 0.5], ['lamp', 16.6, 44.4, Math.PI, 0.5, 0.5], ['lamp', 40, 44.4, Math.PI, 0.5, 0.5],
  ['lamp', -39.8, 73.5, 1.12, 0.5, 0.5], ['lamp', -37.8, 89.9, -2.02, 0.5, 0.5], ['lamp', -22.7, 58.9, -2.02, 0.5, 0.5],
  ['estate', -36.9, 14.6, 0.05, 1.9, 4.7, { tone: 1 }], ['saloon', -37, -7.4, 3.1, 1.9, 4.7, { tone: 4 }], ['hatch', 40, 20.4, 0.04, 1.8, 3.8, { tone: 0 }], ['saloon', 33.4, 42.9, 1.54, 1.9, 4.7, { tone: 5 }],
  ['kiosk', 8, 35.2, 0, 2.5, 1.9], ['phone', -39, 21.6, L, 0.95, 0.95], ['bench', -39.3, -1.6, L, 0.6, 1.9], ['bench', 22.6, 45.4, Math.PI, 1.9, 0.6], ['stop', 12, 44.7, Math.PI, 0.3, 0.3],
  ['stall', -38.9, 24.8, L, 2.3, 1.5], ['bicycles', 41.6, 45.7, Math.PI, 0], ['cases', 13.4, 45.4, 0.5, 0], ['bags', -39.2, 7.4, L, 0], ['bulbs', 0, 0, 0, 0],
  ['lamp', 41.6, 34, -L, 0.5, 0.5], ['lamp', 41.6, 14, -L, 0.5, 0.5],
  // traffic lights at the corners, standing on end as they do where snow falls
  ['signal', -29.6, 36.2, 0, 0.4, 0.4], ['signal', -39.2, 44.2, Math.PI, 0.4, 0.4], ['signal', 32.2, 36.2, -L, 0.4, 0.4], ['signal', -14.6, 45.4, Math.PI, 0.4, 0.4],
  ['koban', -11.6, 48.2, Math.PI, 3, 2.2], ['vend', -40.42, 9.2, L, 1.05, 0.8], ['taxi', 24, 38.6, 1.57, 1.84, 4.7], ['taxi', 29.6, 38.7, 1.56, 1.84, 4.7],
];
// the pavements before the houses and round the park: [from, to, which way it lies from that line, how wide]
export const PAVED = [
  [[-30.4, 50.6], [-51.4, 93.6], [0.8986, 0.4388], 1.9], [[-40.6, 98.6], [-19.6, 55.6], [-0.8986, -0.4388], 1.9],
  [[-41, 45], [-41, -14.6], [1, 0], 2.8], [[-15.4, 47], [45, 47], [0, -1], 2.8], [[44, 44.2], [44, 9.6], [-1, 0], 2.8],
  [[-28.4, -11], [-28.4, 36.3], [-1, 0], 1.9], [[-28.4, 34.4], [-21.6, 34.4], [0, 1], 1.9], [[-10, 34.4], [30.9, 34.4], [0, 1], 1.9], [[30.9, 36.3], [30.9, 6], [1, 0], 1.9],
  [[-51, -22], [-51, -108], [1, 0], 2.8], [[-46, -114], [50, -114], [0, 1], 2.8], [[52, -108], [52, -28], [-1, 0], 2.8],
];
// how far onto a pavement (x, z) is, 0..1 over its kerb
export function pavedAt(x, z, edge = 0.12) {
  let k = 0;
  for (const [a, b, n, w] of PAVED) {
    const [dx, dz] = [x - a[0], z - a[1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [s, v] = [(dx * (b[0] - a[0]) + dz * (b[1] - a[1])) / l, dx * n[0] + dz * n[1]];
    if (s > -edge && s < l + edge && v > -0.4 && v < w + edge) k = Math.max(k, Math.min(1, (Math.min(s, l - s, w - v) + edge) / edge));
  }
  return k;
}
export const KERB = 0.11;
// where people cross: [x, z, turn, how wide the road is there]
export const CROSSINGS = [[-35, 34.4, 0, 8.4], [-24.6, 41.4, L, 8.4], [24.4, 41.4, L, 8.4], [37.4, 33.6, 0, 8], [-35, -4, 0, 8.4]];
// the park the soldiers shut: its low wall, open where the way in passes, and what stood in it before them, [what, x, z, turn, w, d]
export const PARK = {
  // broken where one of the stone's limbs came down on it, with what fell out of it
  fallen: [[-27.5, -3.1, 0.5], [-28.5, 22.6, -0.3], [-27.2, 23.4, 1.2]],
  wall: [[[-28.2, -11], [-28.2, -2.6]], [[-28.2, 23.2], [-28.2, 34.2], [-22, 34.2]], [[-10, 34.2], [6.4, 34.2]], [[9.6, 34.2], [30.7, 34.2], [30.7, 6.2]]],
  things: [
    ['fountain', 1.8, 30.6, 0, 5.4, 5.4], ['castle', 17.6, 30.2, 0, 8.2, 6], ['snowman', 11.9, 32.6, 0.2, 0.8, 0.8], ['metro', 27.2, 25.2, -L, 2.2, 4.5], ['arbour', 27.4, 30.4, 0.06, 3.4, 3.4], ['founder', -25.8, -3.9, L, 1.5, 1.5],
    ['toilets', -25.9, -9.1, L, 3.6, 2.5], ['swings', -26, 11.4, L, 3.2, 1.4], ['slide', -25.6, 6.4, 0.1, 1.2, 3.4], ['frame', -23.6, 14.4, 0.3, 1.9, 1.9],
    ['name', -21.55, 34.2, 0, 0.7, 0.5], ['name', -10.45, 34.2, 0, 0.7, 0.5], ['map', -8.4, 33, 0, 1.9, 0.4], ['clock', 9.4, 31.8, 0, 0.4, 0.4],
    ['pine', -6.6, 31.2, 0, 0.8, 0.8], ['pine', 9.6, 29, 1, 0.8, 0.8], ['pine', 23.4, 29.4, 2, 0.8, 0.8], ['pine', 28, 20.4, 3, 0.8, 0.8],
    ['seat', 6.2, 32.9, Math.PI, 1.9, 0.6], ['seat', -2.4, 32.9, Math.PI, 1.9, 0.6],
    ['post', -25, 30.7, 2.4, 3.6, 3.6], ['post', 28.5, 16.6, -2.2, 3.6, 3.6],
  ],
  // bare trees in the pavement round it, [x, z, how high]
  trees: [[-29.4, 30.4, 8.2], [-29.4, 24.2, 7.4], [-29.4, -9.8, 8.6], [-6, 35.4, 8], [2.6, 35.4, 7.4], [12.4, 35.4, 8.4], [20.6, 35.4, 7.6], [28.6, 35.4, 8.2], [31.8, 27.8, 7.4], [31.8, 19.4, 8.4], [31.8, 10.8, 7.8]],
  arch: { x: -25.86, z: 54.86, turn: -0.455, w: 9.7 },
};
const lined = PARK.wall.flatMap((pts) => pts.slice(1).map((q, i) => [(q[0] + pts[i][0]) / 2, (q[1] + pts[i][1]) / 2, Math.abs(q[0] - pts[i][0]) + 0.5, Math.abs(q[1] - pts[i][1]) + 0.5, 0]));
export const PARK_SOLIDS = [
  ...lined, ...PARK.things.map(([, x, z, t, w, d]) => [x, z, w, d, t]), ...PARK.trees.map(([x, z]) => [x, z, 0.5, 0.5, 0]),
  ...[-1, 1].map((k) => [PARK.arch.x + k * (PARK.arch.w / 2) * Math.cos(PARK.arch.turn), PARK.arch.z - k * (PARK.arch.w / 2) * Math.sin(PARK.arch.turn), 0.6, 0.6, PARK.arch.turn]),
];
// whether (x, z) is in a house or within room metres of one
export const inHouse = (x, z, room = 0) => HOUSES.some(([a, b, w, d, , t]) => {
  const [dx, dz, c, s] = [x - a, z - b, Math.cos(t), Math.sin(t)];
  return Math.abs(dx * c - dz * s) < w / 2 + room && Math.abs(dx * s + dz * c) < d / 2 + room;
});
