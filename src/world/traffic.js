// Where what was left on the roads stands: jams of cars on their way out, police across the road, an army convoy

import { SITES, siteToWorld } from './sites.js';
import { SIZES, PAINTS } from './vehicles.js';

const ARMY = new Set(['lorry', 'carrier', 'jeep']);
// road, metres along it, side, which way they head (1 out, -1 back), who, one behind the other
const LINES = [
  ['gate', 112, 1, 1, 'saloon van hatch estate'],
  ['gate', 116, -1, 1, 'pickup saloon estate'],
  ['gate', 206, 1, 1, 'estate hatch saloon van saloon'],
  ['gate', 210, -1, 1, 'coach pickup hatch'],
  ['gate', 262, 1, 1, 'saloon estate pickup'],
  ['gate', 268, -1, 1, 'hatch saloon'],
  ['gate', 352, 1, 1, 'police van saloon'],
  ['gate', 404, -1, 1, 'saloon coach estate hatch'],
  ['gate', 446, 1, 1, 'pickup saloon'],
  ['gate', 484, 1, -1, 'jeep lorry lorry carrier lorry'],
  ['gate', 588, 1, -1, 'carrier jeep'],
  ['stacks', 724, 1, -1, 'lorry carrier'],
  ['stacks', 768, -1, 1, 'jeep lorry'],
  ['camp', 98, 1, 1, 'jeep'],
  ['camp', 100, -1, 1, 'estate'],
  ['lab', 100, -1, 1, 'lorry'],
  ['crash', 196, -1, 1, 'police estate'],
  ['lake', 158, 1, -1, 'hatch pickup'],
  ['chapel', 392, -1, 1, 'saloon van'],
  ['chapel', 432, 1, -1, 'plow'],
  ['row', 398, -1, 1, 'pickup estate'],
  ['crash', 236, -1, 1, 'hatch saloon'],
];
// the streets of the town round the Stacks, in that place's own metres, group by group: [what, x, z, turn, more]; front toward -z
const [UP, H] = [-0.454, Math.PI / 2];
const curb = (x0, z0, k, list) => list.map(([type, t, turn = 0, more]) => [type, x0 - 0.439 * t, z0 + 0.899 * t, UP + (k > 0 ? Math.PI : 0) + turn, more]);
export const TOWN = [
  // nose to tail along the way in, on its two sides
  curb(-27.57, 51.61, -1, [['saloon', 2.5], ['hatch', 12], ['van', 16.7], ['estate', 25.2], ['saloon', 34.2, 0.03], ['pickup', 40.6]]),
  curb(-22.24, 54.25, 1, [['estate', 9.4], ['hatch', 20.6, 0.04], ['van', 33.1], ['saloon', 45.3]]),
  // parked under the lamps on the left of the square
  [['hatch', -37.35, 9.3, 0.03], ['saloon', -37.1, 2.6, Math.PI], ['pickup', -36.6, 26.2, 0.02], ['estate', -37.1, 32.4, Math.PI - 0.04]],
  // a jam of those who tried to get out, engines left running until they were dry
  [['saloon', -33.0, 0.4, Math.PI + 0.06], ['estate', -33.3, 6.6, Math.PI - 0.05], ['hatch', -32.8, 12.2, Math.PI + 0.12], ['van', -33.1, 18.2, Math.PI], ['police', -32.4, 24.8, Math.PI + 0.2], ['saloon', -32.9, 31.4, Math.PI + 0.12]],
  // the last bus at its stop, and cars along the near side
  [['coach', 14.4, 38, H + 0.02], ['hatch', 27.4, 43.35, H], ['estate', 21.2, 43.1, -H + 0.02], ['saloon', -2.4, 38.5, H + 0.03]],
  [['saloon', 40.1, 14.4, 0.02], ['police', 36.6, 33.4, 0.9]],
  // round the black stone: those who drove to see it, and never drove back
  [['saloon', -5.6, -27.6, 0.05], ['van', -5.4, -34.4, -0.04], ['estate', 5.8, -30.4, Math.PI + 0.06], ['hatch', 5.5, -36.4, Math.PI - 0.1]],
  [['police', -21.6, -44.4, 0.7], ['saloon', -28, -53.2, 1.6], ['estate', -33.2, -60.6, 1.35], ['pickup', -31.6, -69.3, 1.4], ['hatch', -27.2, -81.1, 1.95]],
  [['saloon', -21.4, -92.5, 2.8], ['lorry', -7.8, -101.2, 3.1], ['saloon', 3.0, -103.6, 3.2], ['estate', 15.4, -99.4, 3.6]],
  [['police', 25.4, -89.4, 4.1], ['hatch', 30.4, -79.6, 4.55], ['saloon', 31.2, -70.0, 4.7], ['van', 28.4, -57.6, 4.8], ['saloon', 17.6, -45.4, 5.45]],
  // left standing in the streets between the towers
  [['saloon', -46.9, -44.6, 0.03], ['taxi', -47.1, -52.2, -0.02], ['van', -44.8, -71, Math.PI + 0.35], ['estate', -47.1, -87.9, 0.04]],
  [['coach', -27.5, -109.8, H], ['hatch', 9.6, -106.9, -H + 0.04], ['taxi', 47.4, -88.2, Math.PI - 0.15], ['saloon', 44, -62.8, 0.05], ['pickup', 47.2, -40.6, Math.PI - 0.04]],
];
// where police closed a road: cars set across it on both sides, and striped boards
const BLOCKS = [['gate', 287], ['row', 344]];

const plans = new WeakMap();
const some = (n, k) => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

// the point d metres along a road and off metres to its side, with the way it runs there
export function pointOn(points, d, off = 0) {
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
    const l = Math.hypot(bx - ax, bz - az);
    if (walked + l < d) { walked += l; continue; }
    const t = (d - walked) / l;
    // turned smoothly from one stretch to the next
    const [px, pz] = points[Math.max(0, i - 2)];
    const [nx, nz] = points[Math.min(points.length - 1, i + 1)];
    const [dx, dz] = [(bx - px) * (1 - t) + (nx - ax) * t, (bz - pz) * (1 - t) + (nz - az) * t];
    const k = Math.hypot(dx, dz) || 1;
    return [ax + (bx - ax) * t - (dz / k) * off, az + (bz - az) * t + (dx / k) * off, Math.atan2(dx, dz)];
  }
  return null;
}

// groups of what stands together: { x, z, r, cars: [{ type, x, z, turn, look }], boards: [[x, z, turn]] }
export function traffic(land, taken = []) {
  if (!land?.roads?.length) return [];
  if (plans.has(land)) return plans.get(land);
  const groups = [];
  const all = [];
  let n = 0;
  const lookOf = (type) => ({ tone: ARMY.has(type) ? undefined : PAINTS[Math.floor(some(n, 3) * PAINTS.length)], flat: some(n, 4) < 0.5 ? [Math.floor(some(n, 5) * 4)] : [], snow: 0.24 + 0.16 * some(n, 6), sink: 0.12 + 0.16 * some(n, 7), turn: 0.4 + some(n, 8), bare: some(n, 9) < 0.4 });
  const free = (type, x, z, turn) => {
    const [w, l] = SIZES[type].map((v) => v / 2);
    const local = (px, pz) => [(px - x) * Math.cos(turn) - (pz - z) * Math.sin(turn), (px - x) * Math.sin(turn) + (pz - z) * Math.cos(turn)];
    const gap = (px, pz) => { const [a, b] = local(px, pz); return Math.hypot(Math.max(0, Math.abs(a) - w), Math.max(0, Math.abs(b) - l)); };
    if (SITES.some((s) => gap(s.x, s.z) < s.r + 2)) return false;
    if (taken.some(([a, b]) => gap(a, b) < 4)) return false;
    if (all.some((c) => Math.hypot(c.x - x, c.z - z) < l + SIZES[c.type][1] / 2 && gap(c.x, c.z) < SIZES[c.type][0] / 2 + 0.6)) return false;
    return !land.roads.some((r) => r.points.some(([ax, az], i) => Math.hypot(ax - x, az - z) < 14 && [0, 0.34, 0.67].some((t) => { const q = r.points[i + 1] ?? r.points[i]; return gap(ax + (q[0] - ax) * t, az + (q[1] - az) * t) < 1.4; })));
  };
  const put = (list, type, x, z, turn) => {
    if (!free(type, x, z, turn)) return;
    const c = { type, x, z, turn, look: lookOf(type) };
    list.push(c);
    all.push(c);
  };
  const road = (to) => land.roads.find((r) => r.to === to)?.points;
  const close = (cars, boards = []) => {
    if (!cars.length) return;
    const [x, z] = [0, 1].map((k) => cars.reduce((s, c) => s + [c.x, c.z][k], 0) / cars.length);
    groups.push({ x, z, r: Math.max(...cars.map((c) => Math.hypot(c.x - x, c.z - z) + SIZES[c.type][1] / 2 + 1)), cars, boards });
  };
  for (const [to, d] of BLOCKS) {
    const p = road(to);
    if (!p) continue;
    const [cars, boards] = [[], []];
    for (const side of [-1, 1]) {
      const [x, z, t] = pointOn(p, d, side * 4.05);
      put(cars, 'police', x, z, t + Math.PI + side * 1.15);
      const q = pointOn(p, d + side * 5.4, side * 3.1);
      boards.push([q[0], q[1], q[2] + 0.12 * side]);
    }
    n++;
    const [x, z, t] = pointOn(p, d + 9.5, -2.95);
    put(cars, 'police', x, z, t + Math.PI);
    close(cars, boards);
  }
  for (const [to, from, side, way, who] of LINES) {
    const p = road(to);
    if (!p) continue;
    const cars = [];
    let d = from;
    for (const type of who.split(' ')) {
      n++;
      const [w, l] = SIZES[type];
      d += l / 2;
      const q = pointOn(p, d, side * (1.95 + w / 2 + 0.3 * some(n, 1)));
      if (q) put(cars, type, q[0], q[1], q[2] + (way > 0 ? Math.PI : 0) + (some(n, 2) - 0.5) * (l > 6 ? 0.08 : 0.3));
      d += l / 2 + 1.3 + 2.6 * some(n, 10);
    }
    close(cars);
  }
  // the town's own, set down as they stand
  const s = SITES.find((q) => q.id === 'stacks');
  for (const list of TOWN) close(list.map(([type, a, b, t, more]) => {
    n++;
    const [x, z] = siteToWorld(s, a, b);
    return { type, x, z, turn: s.yaw + t, town: true, look: { ...lookOf(type), ...more } };
  }));
  plans.set(land, groups);
  return groups;
}
