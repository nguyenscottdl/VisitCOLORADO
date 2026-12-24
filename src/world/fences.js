// Where every fence runs, which of its spans have fallen, and the walls the standing ones make

// each place's fences in its own metres: points, style and state
export const FENCES = {
  gate: [
    [[[-30, 14], [-19, 17], [-9, 18]], 'wire', 'crooked'],
    [[[9, 18], [19, 17], [29, 13]], 'wire', 'normal'],
  ],
  chapel: [
    [[[-20, 3], [-20, 8]], 'iron', 'crooked'],
    [[[-20, 8], [-20, 13]], 'iron', 'destroyed'],
    [[[-20, 13], [-20, 22], [-3, 22]], 'iron', 'normal'],
    [[[3, 22], [15, 22]], 'iron', 'snowed'],
    [[[15, 22], [20, 22], [20, 12]], 'iron', 'crooked'],
  ],
  tarn: [[[[9.2, 8.2], [12.4, 7.4], [14, 4.8]], 'board', 'crooked']],
  row: [
    [[[-20, 11], [-12, 12.5], [-5, 12]], 'board', 'normal'],
    [[[5, 12], [12, 12.5]], 'board', 'snowed'],
    [[[21.5, 13.4], [25.5, 15.4]], 'board', 'snowed'],
  ],
};
// how many of a state's spans lie flat, 0..1
const DOWN = { normal: 0, snowed: 0, crooked: 0.09, destroyed: 0.36 };

// the points of a path cut into even spans: [x, z] each
export function paced(path, gap) {
  const out = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}
export const posts = (path, style) => paced(path, style === 'wire' ? 3 : 2.25);
// whether the span from a to b has fallen
export function fallen(a, b, state) {
  const n = Math.sin((a[0] + b[0]) * 12.9898 + (a[1] + b[1]) * 78.233) * 43758.5453;
  return n - Math.floor(n) < DOWN[state];
}
// the standing spans as walls [x, z, w, d, yaw]
export function fenceWalls([path, style, state]) {
  const p = posts(path, style);
  const out = [];
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]];
    if (!fallen(a, b, state)) out.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.1, style === 'iron' ? 0.34 : 0.18, Math.atan2(a[1] - b[1], b[0] - a[0])]);
  }
  return out;
}
