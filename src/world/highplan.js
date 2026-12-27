// The apartment house beside the Stacks that you can climb: its walls, its stairs, its lift, its flats and what stands on each storey, in its own metres, its door toward +z

export const HIGH = {
  site: 'stacks', x: 38, z: -8, turn: -Math.PI / 2, w: 22, d: 15, floor: 3, base: 0.5, n: 12, name: '塔ヶ原ハイツ',
  door: { x: 0, w: 2.4 },
  // up the one flight on the left, back over the landing and up the other
  stair: { x: -4, w: 3, z0: -7.3, z1: -1.7, land: 1.3 },
};
const { w: W, d: D, n: N, stair } = HIGH;
const T = Math.PI / 2;
// the lift: the middle of its cab's floor, how big that is, how wide its door, and where its landing doors stand
export const LIFT = { x: -1.2, z: -5.95, w: 1.5, d: 1.5, door: 0.9, sill: -4.8 };
// the pipes and meters beside it
export const PIPES = [0.55, -6.15, 1.3, 2.7];
// how deep the balconies in front are, and where the corridor runs
export const BALCONY = 1;
export const CORRIDOR = [-1.7, 0];
// the glass inside the entrance, and the walls of the hall: a caretaker on the left, bicycles on the right
export const HALLWAY = { glass: 5.4, left: -3.6, right: 3.65, way: [2.2, 4.2] };

// what each kind of flat is like outside: how big, where its door is, and its windows [wall, along it, from the corridor's floor, wide, high]
const front = [['front', -2.1, 1.3, 1.5, 0.85], ['front', 2.75, 1.62, 0.7, 0.5], ['back', 1.6, 0.17, 2.6, 1.95], ['back', -1.95, 0.17, 1.7, 1.95]];
export const FLAT_FRONTS = {
  flat: { w: 7.3, d: 6.5, h: 2.72, door: 0, windows: front },
  flatr: { w: 7.3, d: 6.5, h: 2.72, door: 0, windows: front.map(([wall, u, ...q]) => [wall, -u, ...q]) },
  single: { w: 4.8, d: 5.6, h: 2.72, door: 0.25, windows: [['front', -1.3, 1.3, 1.1, 0.8], ['back', 0.3, 0.9, 2.4, 1.25]] },
};
// the flats of one storey: number, kind, their middle and the way their door faces
export const FLATS = [
  [1, 'flat', -7.33, 3.25, Math.PI], [2, 'flatr', 0, 3.25, Math.PI], [3, 'flat', 7.33, 3.25, Math.PI],
  [4, 'single', -8.3, -4.5, 0], [5, 'single', 3.7, -4.5, 0], [6, 'single', 8.5, -4.5, 0],
].map(([n, of, x, z, turn]) => ({ n, of, x, z, turn, w: FLAT_FRONTS[of].w, d: FLAT_FRONTS[of].d }));
// a spot on a flat's own floor in the house's metres
export const inFlat = ({ x, z, turn }, u, v) => (turn ? [x - u, z - v] : [x + u, z + v]);
// where a flat's door is in the corridor: [x, z, which way out is along z]
export const doorway = (q) => [...inFlat(q, FLAT_FRONTS[q.of].door, q.d / 2), q.turn ? -1 : 1];
// the flats whose doors open: [storey, number, what is inside, whose it is]
export const openFlats = [
  [1, 2, 'flatfamily', 'flat 202'], [2, 1, 'flatgran', 'flat 301'], [3, 5, 'flatstudent', 'flat 405'], [4, 3, 'flatmusic', 'flat 503'], [5, 4, 'flatnight', 'flat 604'],
  [6, 2, 'flatmoving', 'flat 702'], [7, 1, 'flatwatch', 'flat 801'], [8, 6, 'flatcomics', 'flat 906'], [9, 3, 'flatnew', 'flat 1003'], [11, 2, 'flatchief', 'flat 1202'],
];
export const isOpen = (k, n) => openFlats.find((q) => q[0] === k && q[1] === n) ?? null;

// how much floor each thing takes, [w, d]
export const KIT = {
  scope: [1.1, 1.1], radio: [1.5, 0.75], bags: [1.9, 0.55], lamp: [0.95, 0.95], beacon: [0.7, 0.7], drums: [1.3, 0.75], barrel: [0.65, 0.65], tarp: [3.4, 2.6], reel: [1, 0.8], cot: [0.9, 2], crate: [0.95, 0.65],
  // what measures the monolith
  dish: [2.5, 2.5], array: [2.4, 1.5], racks: [2.1, 0.85], mast: [1.4, 1.4], genset: [2, 0.95], magnet: [0.9, 0.9], console: [1.7, 0.8], cooler: [1.2, 0.95],
  // what people leave in a corridor and in the hall
  plant: [0.38, 0.38], bike: [1.62, 0.42], cases: [0.42, 0.34], boxes: [0.62, 0.42], umbrellas: [0.26, 0.26], trike: [0.6, 0.42], bowls: [0.42, 0.32], shovel: [0.5, 0.24], washer: [0.6, 0.58], extinguisher: [0.28, 0.22],
  vending: [1.04, 0.8], seat: [1.7, 0.6], postboxes: [2.8, 0.3], bikerack: [3.9, 1.8], rubber: [1.1, 0.5],
};
export const takes = (what) => KIT[what];

// where the hall's things and the lookout's stand, [what, x, z, turn]
const LOBBY = [['postboxes', -3.36, 2, T], ['seat', -3.22, 4.4, T], ['vending', 3.1, 0.62, -T], ['plant', 3.3, 1.5, 0], ['plant', -3.3, 6.9, 0.4], ['umbrellas', 3.36, 6.2, 0], ['extinguisher', -3.4, 0.24, 0], ['bikerack', 8.9, 6.3, 0], ['bikerack', 8.9, 1.2, Math.PI], ['bike', 5.1, 6.9, 0.05], ['trike', 4.2, 0.6, 0.5], ['rubber', 5.6, 3.1, 1.2], ['boxes', 1.7, -1.44, 0], ['shovel', 9.7, -0.2, 0]];
const TOP = [
  ['scope', -9.2, 5.6, -0.98], ['radio', -5.9, 6.6, Math.PI], ['bags', -10.2, 3, T], ['bags', -7.2, 4.4, 0.7], ['crate', -9.9, 0.9, T], ['crate', -8.6, 0.6, 0.3], ['lamp', -3, 6.4, 2.7], ['tarp', 4.6, 5.4, 0.05], ['cot', 10.1, 5.6, 0.1], ['barrel', 2.1, 6.7, 0], ['drums', 7.6, 6.7, 0], ['beacon', 10, -6.6, 0], ['reel', 1.2, 4, 0.6],
  ['dish', 8.9, 2.3, -1.1], ['dish', 5.4, 1.5, -1.35], ['array', -8.9, -3.2, -0.9], ['racks', 2.75, -2.4, T], ['racks', 2.75, -4.7, T], ['mast', 6.3, -6, 0.2], ['genset', 8.4, -3.6, 0.04], ['magnet', -1.2, 3.1, 0.3], ['console', -4.4, 1.5, 2.9], ['cooler', 4.6, -4.6, 0], ['cooler', 4.6, -6.4, 0], ['cooler', -9.8, -6.3, T],
];
// along the corridor, clear of the doors: [x, whether it stands on the flats' side in front]
const SPOTS = [[-9.7, 1], [-4.6, 1], [-2.6, 1], [2.7, 1], [4.7, 1], [9.7, 1], [-10.3, 0], [-6.4, 0], [1.9, 0], [6.1, 0], [10.3, 0]];
const LEFT = ['plant', 'bike', 'cases', 'boxes', 'umbrellas', 'trike', 'bowls', 'shovel', 'washer', 'plant', 'cases', 'umbrellas'];

const rand = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// what of the building itself stands on storey k, [x, z, w, d]
export function fixed(k) {
  const mid = (stair.z0 + stair.z1) / 2;
  const out = [-1, 1].map((s) => [stair.x + s * (stair.w / 2 + 0.1), mid - 0.1, 0.2, stair.z1 - stair.z0 + 0.2]);
  // the shaft: its back, its sides and the wall its landing doors stand in
  const { x, sill, door } = LIFT;
  out.push([x, -7.1, 2.2, 0.8], [x - 0.925, -6.15, 0.35, 2.7], [x + 0.925, -6.15, 0.35, 2.7]);
  for (const s of [-1, 1]) out.push([x + s * (door / 2 + 0.325), sill - 0.1, 0.65, 0.2]);
  out.push(PIPES);
  if (k === N) {
    // the house over the stairs and the lift, open in front of both
    for (const [a, b] of [[-5.6, -5.05], [-2.95, -2.1], [0.4, 1.2]]) out.push([(a + b) / 2, stair.z1 - 0.1, b - a, 0.2]);
    out.push([1.1, -4.6, 0.2, 5.8]);
    return out;
  }
  // the flats behind; downstairs the pump room, the meters and the rubbish
  out.push([-8.3, -4.6, 5.4, 5.8], [6.1, -4.6, 9.8, 5.8]);
  if (k) return [...out, [0, D / 4, W, D / 2]];
  const { glass, left, right, way } = HALLWAY;
  out.push([(left - W / 2) / 2, D / 4, W / 2 + left, D / 2], [right, way[0] / 2, 0.16, way[0]], [right, (way[1] + D / 2) / 2, 0.16, D / 2 - way[1]], [(right + W / 2) / 2, 0.02, W / 2 - right, 0.16]);
  for (const s of [-1, 1]) out.push([s * 2.45, glass, 2.3, 0.1]);
  return out;
}

const made = [];
// storey k: what it is, and the things on it, [what, x, z, turn]
export function storey(k) {
  if (made[k]) return made[k];
  if (!k || k === N) return (made[k] = { kind: k ? 'top' : 'hall', things: k ? TOP : LOBBY });
  const r = rand(977 * k + 41);
  const [from, to] = CORRIDOR;
  const things = [['extinguisher', -2.12, from - 2.9, T]];
  const from0 = Math.floor(r() * SPOTS.length);
  const many = 4 + Math.floor(r() * 3);
  for (let i = 0; i < many; i++) {
    const [x, ahead] = SPOTS[(from0 + i * 4) % SPOTS.length];
    const what = LEFT[Math.floor(r() * LEFT.length)];
    const [w, d] = KIT[what];
    if (things.some((q) => q[0] === what && r() < 0.8)) continue;
    // a bicycle only where the wall is long enough
    if (w > 1 && ![-10.3, -4.6, 2.7, 9.7].includes(x)) continue;
    const at = w > 1 ? { '-10.3': -10, '-4.6': -3.7, '2.7': 3.6, '9.7': 9.9 }[x] : x;
    things.push([what, at, ahead ? to - d / 2 - 0.07 : from + d / 2 + 0.07, ahead ? Math.PI : 0]);
  }
  return (made[k] = { kind: 'flats', things });
}

// the walls you meet from outside, [x, z, w, d], its door left open
export const SHELL = [
  [0, -D / 2 - 0.1, W + 0.8, 0.5],
  [-W / 2 - 0.1, 0, 0.5, D + 0.8],
  [W / 2 + 0.1, 0, 0.5, D + 0.8],
  ...[-1, 1].map((s) => [s * (HIGH.door.w / 2 + W / 2) / 2, D / 2 + 0.1, (W - HIGH.door.w) / 2, 0.5]),
];
// the same in the place's own metres, [x, z, w, d, turn]
const [C, S] = [Math.cos(HIGH.turn), Math.sin(HIGH.turn)];
export const onSite = (x, z) => [HIGH.x + x * C + z * S, HIGH.z - x * S + z * C];
export const HIGH_WALLS = SHELL.map(([x, z, w, d]) => [...onSite(x, z), w, d, HIGH.turn]);
