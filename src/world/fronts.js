// Every kind of building you can go into, as it is outside: its size, its door and its windows; the room behind the door is cut to these

import { CABIN, MOTEL, PLANS, STORE } from './homes.js';
import { HALL } from './sites.js';
import { FLAT_FRONTS } from './highplan.js';

// the town's houses: eaves, ridge, doorway [along, wide, from, to], a tall front, a rolling gate, and the openings of each wall in its own frame, [along, wide, from, to]
export const FORM = {
  cottage: {
    h: 2.8, rise: 2.2, ridge: 'x', way: [-0.6, 1, 0, 2.2], stack: [-4.75, -0.6],
    front: [[-2.75, 1.5, 0.95, 2.1], [2.35, 2.5, 0.42, 2.15]], back: [[0.55, 0.62, 1.4, 2.05], [-2.6, 1, 1.2, 2.05]], left: [[1.6, 1, 0.95, 2.05], [-2.25, 0.8, 1.45, 2.05]], right: [[-0.9, 1.1, 0.95, 2.05], [0, 0.7, 3.25, 3.95]],
  },
  tall: {
    h: 5.3, rise: 2.5, ridge: 'z', way: [-1.7, 1, 0, 2.2], stack: [3.95, -0.6],
    front: [[1.2, 2.3, 0.7, 2.2], [-1.5, 1.4, 3.35, 4.6], [1.5, 1.4, 3.35, 4.6]], back: [[-1.4, 1, 1.15, 2.1], [0.5, 0.6, 1.4, 2.05], [2.1, 0.8, 1.45, 2.05], [1.2, 1.1, 3.45, 4.6]],
    left: [[-1.05, 0.9, 1.1, 2.1], [1.6, 1, 0.95, 2.15], [-1.8, 0.95, 3.45, 4.7], [1.6, 0.95, 3.45, 4.7]], right: [[2.3, 1, 1.15, 2.15], [1.9, 0.95, 3.45, 4.7], [-2.2, 0.95, 3.45, 4.7]],
  },
  shop: {
    h: 3.1, rise: 1.3, ridge: 'z', way: [1.75, 1.05, 0, 2.25], stack: null, face: 4.9,
    front: [[-1.5, 3.7, 0.36, 2.35]], back: [[1.3, 1.1, 1.1, 2.05]], left: [[0.6, 0.9, 1.1, 2]], right: [[2, 0.9, 1.1, 2]],
  },
  works: {
    h: 3.2, rise: 1.9, ridge: 'z', way: [2.4, 1, 0, 2.2], stack: null, gate: [-1.5, 3.4, 2.75],
    front: [[2.4, 1.2, 2.55, 3.05]], back: [[0, 1.2, 1.3, 2.2]], left: [[-1.6, 1.2, 1, 1.95], [1.4, 1.2, 1, 1.95]], right: [[1, 1.2, 1, 1.95]],
  },
  hall: {
    h: 4.1, rise: 3.3, ridge: 'z', way: [0, 1.7, 0, 2.7], stack: null,
    front: [[-2.8, 1.2, 1, 3.1], [2.8, 1.2, 1, 3.1]], back: [[-2, 1.2, 1, 3.1], [2, 1.2, 1, 3.1]], left: [[-3.2, 1.2, 1, 3.1], [0, 1.2, 1, 3.1], [3.2, 1.2, 1, 3.1]], right: [[-3.2, 1.2, 1, 3.1], [0, 1.2, 1, 3.1], [3.2, 1.2, 1, 3.1]],
  },
  sento: {
    h: 3.3, rise: 2.7, ridge: 'x', way: [0, 1.3, 0, 2.25], stack: null,
    front: [[-3.75, 1.5, 1.5, 2.35], [3.75, 1.5, 1.5, 2.35]], back: [[-2.7, 2.6, 2.42, 2.98], [2.7, 2.6, 2.42, 2.98]], left: [[2.3, 1.3, 1.5, 2.35], [-2.4, 1.6, 1.8, 2.6]], right: [[-2.3, 1.3, 1.5, 2.35], [2.4, 1.6, 2.48, 2.98]],
  },
  // the station: low and long, a window to each side of its porch; the storehouse: hardly a window at all
  halt: {
    h: 2.95, rise: 1.8, ridge: 'x', way: [0, 1.1, 0, 2.2], stack: null,
    front: [[-2.75, 2, 0.95, 2.15], [2.75, 1.8, 0.95, 2.15]], back: [[2.3, 2.2, 0.95, 2.15], [-3.3, 0.8, 1.35, 2.05]], left: [[0, 1.2, 0.95, 2.15]], right: [[-1.3, 1.1, 0.95, 2.15]],
  },
  kura: { h: 3.8, rise: 1.6, ridge: 'z', way: [0, 1.1, 0, 2.2], stack: null, front: [[0, 0.8, 3.05, 3.65]], back: [[0, 0.8, 3.05, 3.65]], left: [[0.9, 0.7, 1.95, 2.5]], right: [[-0.9, 0.7, 1.95, 2.5]] },
  shed: { h: 2.25, rise: 0.95, ridge: 'x', way: [0, 0.95, 0, 1.95], stack: null, front: [], back: [], left: [[0, 0.6, 1.2, 1.7]], right: [] },
};
for (const [name, F] of Object.entries(FORM)) Object.assign(F, { w: PLANS[name].w, d: PLANS[name].d });

// the radio station's openings, the same way
export const SIGNAL = { front: [[-2.35, 4.5, 1.02, 2.5]], back: [[2.3, 1.7, 1.5, 2.2], [-1.4, 1.1, 1.5, 2.2]], left: [[1.5, 1.8, 1.05, 2.4]], right: [[-0.5, 2.6, 1.2, 2.3]] };
// a cabin's panes: where along each wall, and how wide and high they are, about the middle height 1.4
export const PANES = { cabin: { front: [-1.25], back: [0], left: [0] }, hall: { front: [-2.5, -0.6, 2.8], back: [-2, 2], left: [0.6] } };
export const PANE = { front: [1, 0.76], back: [1.1, 0.76], left: [1.1, 0.66], mid: 1.4 };

// openings of a wall in its own frame as windows of the room behind: [wall, along x or z, from the ground, wide, high]
const WAY = { front: 1, back: -1, left: 1, right: -1 };
const seen = (F, keep = () => true) => ['front', 'back', 'left', 'right'].flatMap((wall) => F[wall].filter(keep).map(([u, wide, a, b]) => [wall, WAY[wall] * u, a, wide, b - a]));
const panes = (P) => ['front', 'back', 'left'].flatMap((wall) => P[wall].map((u) => [wall, u, PANE.mid - PANE[wall][1] / 2, ...PANE[wall]]));
const town = (name) => ({ w: FORM[name].w, d: FORM[name].d, h: FORM[name].h, door: FORM[name].way[0], windows: seen(FORM[name], ([, , a]) => a < 3), gate: FORM[name].gate });

// each kind of front: how big it is, where along it the door is, and its windows downstairs and up
export const FRONTS = {
  ...FLAT_FRONTS,
  cabin: { ...CABIN, windows: panes(PANES.cabin) },
  row: { ...CABIN, w: 4.4, d: 3.9, h: 2.25, rise: 1.65, windows: panes(PANES.cabin) },
  rowhall: { ...HALL, door: CABIN.door, windows: panes(PANES.hall) },
  cottage: town('cottage'),
  tall: { ...town('tall'), up: seen(FORM.tall, ([, , a]) => a > 3) },
  shop: town('shop'),
  works: town('works'),
  hall: town('hall'),
  sento: town('sento'),
  halt: town('halt'),
  kura: town('kura'),
  signal: { w: PLANS.signal.w, d: PLANS.signal.d, h: 2.85, door: PLANS.signal.door, windows: seen(SIGNAL) },
  store: { ...STORE, door: 0, windows: [['front', -2.78, 0.34, 3.54, 2.06], ['front', 2.78, 0.34, 3.54, 2.06, true], ['back', -2.2, 1.4, 0.8, 0.6], ['left', 0, 1.29, 0.86, 0.66]], rear: 2.4 },
  pumps: { ...STORE, door: 0, windows: [['front', -2.78, 0.34, 3.54, 2.06], ['back', -2.2, 1.4, 0.8, 0.6], ['left', 0, 1.29, 0.86, 0.66]], rear: 2.4, gate: [2.85, 3.1, 2.42] },
  unit: { w: MOTEL.unit, d: MOTEL.d, h: MOTEL.h, door: 1.05 - MOTEL.unit / 2, windows: [['front', 3.3 - MOTEL.unit / 2, 1, 1.44, 1.02], ['back', 2.45 - MOTEL.unit / 2, 1.42, 0.66, 0.56]] },
  office: { w: MOTEL.office, d: MOTEL.d, h: MOTEL.h, door: 0.95 - MOTEL.office / 2, windows: [['front', 0.85, 0.79, 1.74, 1.24]] },
};
