// Where everything of the soldiers' research camp stands before the Stacks' lift, in that place's own metres: [what, x, z, turn, w, d]

const T = Math.PI / 2;
export const TENT = { w: 6, l: 9, h: 2.9, door: 1.7 };
export const TUNNEL = { w: 2.7, l: 6.6, h: 2.35 };
export const LAB = { w: 6.1, d: 2.45, h: 2.65 };
const TURN = -0.46;

const things = [
  // washed down on the way in, then the tents either side and the two labs by the bunker
  ['tunnel', -4.6, 12.6, TURN, TUNNEL.w, TUNNEL.l],
  ['tent', -16, 4.5, T, TENT.w, TENT.l],
  ['tent', 16, 6, -T, TENT.w, TENT.l],
  ['lab', -11.2, -5.4, 0, LAB.w, LAB.d],
  ['lab', 9.8, -5.4, 0, LAB.w, LAB.d],
  ['generator', 11.4, -1.2, 0.04, 2.6, 1.3],
  ['drums', 4.9, 9.8, 0.3, 2.2, 1.5],
  ['drums', -8.2, -1.4, 1.2, 2.2, 1.5],
  ['cases', 5.8, 1.6, 0.4, 1.9, 1.1],
  ['cases', -9.2, 9.8, -0.5, 1.9, 1.1],
  ['load', 9.1, 12.4, 0.2, 1.7, 1.5],
  ['load', 11.6, 12.9, -0.3, 1.7, 1.5],
  ['flood', -10.2, 13.2, 0.9, 1.7, 1.2],
  ['flood', 11.6, 16.6, -2.5, 1.7, 1.2],
  ['flood', 27.6, -11.6, 1.2, 1.7, 1.2],
  ['sandbags', -15.2, 24.4, 0.35, 3.4, 0.6],
  ['sandbags', -6.4, 24.8, -0.3, 3, 0.6],
  ['sandbags', -4.1, -7.2, T, 2.6, 0.6],
  ['sandbags', 4.1, -7.2, T, 2.6, 0.6],
  ['barrier', -14.2, 28, 0.3, 2.2, 0.7],
  ['bodies', 17.2, 0.2, 0.06, 2.8, 2],
  ['dish', 3.4, 16.4, 2.4, 1.3, 1.3],
  ['dish', -22.8, -2.4, 0.6, 1.3, 1.3],
  ['reel', 22.4, -1.2, 0.5, 1, 0.8],
  ['lorry', -20.8, 21, 1.05, 2.6, 7.5],
  ['carrier', 17.4, 20.4, -0.75, 3, 7],
];
// wire panels on concrete feet, points along the ground; the road comes in between the first two
const fences = [[[-27, 17.4], [-25.6, 24.6], [-17.6, 27.2]], [[-3.4, 26.4], [6, 27.4], [13, 25.6]], [[23.6, 17], [27.4, 10.4], [27.6, 4.6]],
  // shut off from the monolith: the bunker to the slope, the bunker to the broken tower in two runs, one behind the other, and the tower to the far slope
  [[-13, -15.6], [-30, -18], [-48, -18.5], [-68, -18]], [[13, -15.6], [21.4, -15.2], [26.4, -16.4]], [[24.6, -16.95], [30.3, -18.6]], [[45.9, -18.2], [58, -18.5], [70, -18], [84, -18]]];
// the way through between the two runs, one person wide
const gap = { at: [25.5, -16.66], way: [[23.4, -12], [28.6, -15.4], [27.4, -17.1], [23.6, -16.24], [22.6, -20]] };
// boards laid over the snow, and the lamps on stakes beside them
const boards = [[[-2, 7.6], [0.4, 3]], [[3, 1], [14.6, -2.7], [23, -4.4], [28.6, -7.9]]];

const world = ([, x, z, t], a, b, w, d, turn = 0, of) => [x + a * Math.cos(t) + b * Math.sin(t), z - a * Math.sin(t) + b * Math.cos(t), w, d, t + turn, of];
const solids = things.flatMap((q, i) => {
  const [what, , , , w, d] = q;
  const of = `${what} ${i}`;
  if (what === 'tunnel') return [-1, 1].map((k) => world(q, (k * w) / 2, 0, 0.14, d, 0, of));
  if (what === 'tent') return [
    ...[-1, 1].map((k) => world(q, (k * w) / 2, 0, 0.3, d, 0, of)),
    world(q, 0, -d / 2, w, 0.2, 0, of),
    ...[-1, 1].map((k) => world(q, (k * (w + TENT.door)) / 4, d / 2, (w - TENT.door) / 2, 0.2, 0, of)),
    // the benches or beds down both its sides
    ...[-1, 1].map((k) => world(q, k * (w / 2 - 0.62), -0.5, 0.8, d - 2.2, 0, of)),
  ];
  // the second lab stands open at its end
  if (what === 'lab' && x2(q)) return [world(q, 0, -d / 2, w, 0.16, 0, of), world(q, 0, d / 2, w, 0.16, 0, of), world(q, w / 2, 0, 0.16, d, 0, of), world(q, 0.5, -d / 2 + 0.42, w - 1.2, 0.68, 0, of)];
  return [world(q, 0, 0, w, d, 0, of)];
});
function x2(q) {
  return q[1] > 0;
}
for (const [i, path] of fences.entries()) for (let k = 1; k < path.length; k++) {
  const [[ax, az], [bx, bz]] = [path[k - 1], path[k]];
  solids.push([(ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) + 0.1, 0.16, Math.atan2(az - bz, bx - ax), `fence ${i}`]);
}

export const LABCAMP = {
  things,
  fences,
  gap,
  boards,
  solids,
  // what keeps the snow off, [x, z, w, d, turn, how high over the floor]
  covers: things.filter((q) => ['tent', 'tunnel'].includes(q[0]) || (q[0] === 'lab' && x2(q))).map(([what, x, z, t, w, d]) => [x, z, w + 0.1, d + (what === 'tunnel' ? 0.3 : 0.1), t, what === 'lab' ? 2.7 : 1.6]),
  // the ways a person takes through it
  ways: {
    in: [[-11.6, 29], [-10, 23.6], [-6.7, 17.2], [-2.8, 9], [0, 3], [0, -9], [0, -12.3]],
    round: [[-10, 23.6], [0, 19.4], [1.6, 9], [0, 1]],
    research: [[-2, 4.5], [-9.6, 4.5], [-18.4, 4.5]],
    ward: [[2, 6], [9.6, 6], [18.4, 6]],
    lab: [[3, -1.6], [5, -4.9], [11.6, -4.9]],
    tower: [[3, 1], [14.6, -2.7], [23, -4.4], [28.4, -8], [32, -8]],
  },
};
