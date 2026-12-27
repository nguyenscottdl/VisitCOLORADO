// The Redline lab's measures and what stands round it and in its hall, for the builders and for the walker

// the hospital's walls in its own metres, how high a storey is and how many there are
export const BLOCK = { x: 12, back: -10, front: 7.2, storey: 3.5, floors: 3 };
// the guard towers at the corners of its wall, [x, z, how high the deck stands, what its light looks at]
export const POSTS = [[13.6, 12.2, 6.9, [1.5, 0, 19]], [-15.2, 7.8, 6.1, [-3, 0, 18]]];
// how high and where the loading dock stands, in the frame of the back wall: u along it, d out from it
export const DOCK = { u0: -7.9, u1: -2, d: 2.7, h: 0.98 };
// what of it stands in your way, [x, z, w, d] in the lab's metres
export const labYardSolids = ({ x: X, back, front }) => {
  const mid = (back + front) / 2;
  const behind = [[(DOCK.u0 + DOCK.u1) / 2, DOCK.d / 2, DOCK.u1 - DOCK.u0, DOCK.d], [DOCK.u1 + 0.8, 0.75, 1.6, 1.3], [3.6, 3.1, 3.9, 1.9], [9.35, 2.65, 4.6, 3.6], [6.3, 3.6, 1.3, 1.7], [-10.6, 0.75, 1.5, 0.9], [-8.65, 0.75, 0.8, 0.9], [-10.7, 3.1, 0.8, 1.2], [-4.4, 4.6, 1.1, 1.6], [0.2, 5.6, 0.7, 0.7], [4.8, 0.4, 0.6, 0.8]];
  const side = (list, k) => list.map(([u, d, w, deep]) => [k * (X + d), mid - k * u, deep, w]);
  return [...behind.map(([u, d, w, deep]) => [-u, back - d, w, deep]), ...side([[-6.9, 1, 3.4, 1.8], [0.55, 0.75, 0.7, 0.8], [3.69, 0.4, 0.6, 0.8], [5.6, 1.2, 1.4, 1.1]], -1), ...side([[-6.1, 1.7, 2.7, 1.4], [6.6, 0.75, 1.6, 0.9], [4.7, 0.9, 1.2, 1.2]], 1)];
};
// what they worked at in the hall and stands in your way, [x, z, w, d, turn]
export const LABWORK = [[-4.55, 5.28, 3, 0.8], [6.5, 5.2, 0.5, 1.1], [-2.5, 1.9, 0.8, 1.95, 0.35]];
