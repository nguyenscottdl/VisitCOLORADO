// The floor plans of the houses you can go into: each cut to its own front, with its entrance a step down, its rooms, the ways between them and what stands in each

import { FRONTS } from './fronts.js';
import { SIZE } from './sizes.js';

const T = Math.PI / 2;
// how far the floor of an entrance lies under the rooms' floor, and half an inner wall
export const LOW = 0.15;
export const HALF = 0.06;
// the kinds of way through a wall: how high, and how far it goes to each side of what is clear, in widths
export const WAYS = { step: [2.1, 0], open: [2.05, 0], whole: [9, 0], noren: [2.05, 0], slide: [1.95, 0], glass: [1.95, 0], bath: [1.95, 0], fusuma: [1.82, 1] };
const TURN = { back: 0, left: T, right: -T, front: Math.PI };

// one floor of a house at height y: things and what hangs, told by room and wall, are put where they go
function floor(F, { rooms, ways, things = [], hung = [] }, y, windows) {
  const [X, Z] = [F.w / 2 - 0.15, F.d / 2 - 0.15];
  const by = Object.fromEntries(rooms.map((r) => [r[0], r]));
  const spot = (name, side, along, off) => {
    const [, x0, z0, x1, z1] = by[name] ?? (() => { throw new Error(`no room ${name}`); })();
    const e = { back: z0, front: z1, left: x0, right: x1 }[side];
    const q = off + (Math.abs(Math.abs(e) - (side === 'back' || side === 'front' ? Z : X)) < 0.02 ? 0 : HALF);
    return { back: [along, e + q], front: [along, e - q], left: [e + q, along], right: [e - q, along] }[side];
  };
  return {
    y, rooms, ways, windows,
    things: things.map((it) => {
      if (typeof it[1] !== 'string') return it;
      const [what, name, side, along, more = {}] = it;
      const [x, z] = spot(name, side, along, SIZE[what][1] / 2 + 0.03 + (more.off ?? 0));
      return [what, x, z, TURN[side], more];
    }),
    hung: hung.map(([what, name, side, along, high, more = {}]) => { const [x, z] = spot(name, side, along, 0.004); return [what, [x, y + high, z], TURN[side], { ...more, room: name }]; }),
  };
}
// a house behind the front called of; what: its plan downstairs, up: the one upstairs
export function house(of, name, look, what, up = null) {
  const F = FRONTS[of];
  const sunk = (list, y = 0) => list.map(([wall, u, sill, wide, high, ...more]) => [wall, u, sill - LOW - y, wide, high, ...more]);
  const ground = floor(F, what, 0, sunk(F.windows));
  const h = F.h - LOW - 0.05;
  return { kind: 'house', of, name, leaf: LEAF[of], w: F.w - 0.3, d: F.d - 0.3, h, rise: 0, door: F.door, gate: F.gate, look, ...ground, ...(up && { up: floor(F, up, UP, sunk(F.up, UP)) }) };
}
const LEAF = { flat: 'metal', flatr: 'metal', single: 'metal', unit: 'metal', shop: 'plastic', office: 'plastic', store: 'plastic', pumps: 'plastic', signal: 'plastic' };
// how high the upper floor lies
export const UP = 2.78;
export const and = (...plans) => Object.fromEntries(['rooms', 'ways', 'things', 'hung'].map((k) => [k, plans.flatMap((p) => p[k] ?? [])]));

// ---- the cottages: an entrance, a hall to the toilet at its end, the bath behind the wash room on the left ----

const CORE = {
  rooms: [
    ['entrance', -1.35, 1.75, 0.15, 3.15, 'entry'], ['hall', -1.35, -1.75, 0.15, 1.75, 'hall'], ['toilet', -1.35, -3.15, 0.15, -1.75, 'loo'],
    ['wash room', -3.95, -1.3, -1.35, 0.2, 'wash'], ['bath', -3.95, -3.15, -1.35, -1.3, 'bath'],
  ],
  ways: [[-0.6, 1.75, 1.38, 'step'], [-0.6, -1.75, 0.75, 'slide', { side: -1 }], [-1.35, -0.55, 0.8, 'slide', { side: 1 }], [-2.05, -1.3, 0.75, 'bath']],
  things: [
    ['toilet', 'toilet', 'back', -0.6], ['bathtub', 'bath', 'left', -2.45], ['washplace', 'bath', 'back', -2.2],
    ['washer', 'wash room', 'back', -3.6], ['washstand', 'wash room', 'back', -2.92], ['basket', 'wash room', 'front', -3.66],
  ],
  hung: [['paper', 'toilet', 'right', -2.62, 0.72], ['shower', 'bath', 'back', -2.25, 1.3], ['towels', 'wash room', 'front', -2.4, 1.35], ['breakers', 'entrance', 'left', 2.86, 2.2], ['panel', 'wash room', 'back', -1.5, 1.35]],
};
// a big room to live in on the right, the kitchen behind it, a mat room in front on the left
const FAMILY = {
  rooms: [['living room', 0.15, -0.45, 3.95, 3.15, 'room'], ['kitchen', 0.15, -3.15, 3.95, -0.45, 'kitchen'], ['mat room', -3.95, 0.2, -1.35, 3.15, 'mats']],
  ways: [[0.15, 0.6, 0.85, 'glass', { side: -1 }], [2.1, -0.45, 1.6, 'open'], [0.15, -1.15, 0.8, 'noren'], [-1.35, 1.0, 0.8, 'fusuma', { side: 1 }]],
};
// two mat rooms on the right, one opening into the other, the kitchen in front on the left
const OLD = {
  rooms: [['front room', 0.15, -0.1, 3.95, 3.15, 'mats'], ['back room', 0.15, -3.15, 3.95, -0.1, 'mats'], ['kitchen', -3.95, 0.2, -1.35, 3.15, 'kitchen']],
  ways: [[0.15, 1.25, 0.8, 'fusuma', { side: -1 }], [2.05, -0.1, 1.6, 'fusuma', { side: 0 }], [-1.35, 1.0, 0.8, 'noren']],
};
// one long room for all of it on the right, a bedroom in front on the left
const MODERN = {
  rooms: [['living room', 0.15, -3.15, 3.95, 3.15, 'room', { wood: 1 }], ['bedroom', -3.95, 0.2, -1.35, 3.15, 'room']],
  ways: [[0.15, 0.6, 0.85, 'glass', { side: -1 }], [-1.35, 1.0, 0.8, 'slide', { side: -1 }]],
};
const SEA = { cloth: [0.2, 0.36, 0.36] };
const RED = { cloth: [0.62, 0.22, 0.18] };
const BLUE = { cloth: [0.24, 0.32, 0.5] };
const DUN = { cloth: [0.42, 0.34, 0.24] };
const entrance = (more = {}) => ({ things: [['getabako', 'entrance', 'left', 2.38, more], ['umbrellas', 'entrance', 'right', 2.0]], hung: [['coats', 'entrance', 'right', 2.62, 1.75, { tones: more.coats }]] });

const COTTAGES = {
  // the house at the workshop: a family's
  family: house('cottage', 'house', { paper: [1.06, 1.0, 0.86], tile: [0.92, 1.06, 1.1] }, and(CORE, FAMILY, entrance(), {
    things: [
      ['phone', 'hall', 'right', -0.27], ['tvset', 'living room', 'left', 2.4], ['sofa', 'living room', 'front', 2.35, SEA], ['table', 2.1, 1.2, 0, { cloth: [0.62, 0.34, 0.26] }], ['zabuton', 2.1, 0.32, 0.1, RED], ['zabuton', 1.05, 1.2, T, RED], ['quartz', 'living room', 'right', 0.85], ['roomfir', 3.5, 1.72, 0], ['cubes', 'living room', 'right', 2.55], ['plant', 3.62, -0.1, 0],
      ['sink', 'kitchen', 'back', 2.9, { tone: [1.02, 0.9, 0.66] }], ['icebox', 'kitchen', 'back', 1.5], ['cupboard', 'kitchen', 'left', -2.45], ['diner', 2.95, -1.42, 0, { laid: 3, cloth: [0.92, 0.6, 0.42] }], ['seat', 2.65, -0.74, Math.PI], ['seat', 2.65, -2.06, 0], ['seat', 3.25, -2.06, 0],
      ['closet', 'mat room', 'back', -3.07], ['bed', -2.86, 2.5, T, BLUE],
    ],
    hung: [['aircon', 'living room', 'right', 0.9, 2.2], ['clock', 'living room', 'back', 3.45, 1.95], ['drawings', 'living room', 'left', 1.45, 1.35], ['calendar', 'kitchen', 'left', -1.75, 1.5], ['shelf', 'mat room', 'right', 2.7, 1.5, { w: 0.7 }], ['coats', 'mat room', 'front', -1.75, 1.75, { tones: [[0.5, 0.6, 0.8]] }]],
  })),
  // the house on the square: everything new
  home: house('cottage', 'house', { paper: [1.16, 1.14, 1.06], tile: [1.1, 1.12, 1.08], wood: [0.92, 0.66, 0.44] }, and(CORE, MODERN, entrance({ tone: [1.1, 0.96, 0.76] }), {
    things: [
      ['phone', 'hall', 'right', -0.27], ['tvset', 'living room', 'right', 2.45], ['sofa', 'living room', 'left', 2.08, DUN], ['lowtable', 1.98, 2.1, T], ['panelheat', 'living room', 'right', 0.8], ['roomfir', 3.5, 1.58, 0, { high: 1.65, tone: [0.62, 0.8, 0.74], colours: ['fairygold'], chain: false, wadding: false }],
      ['sink', 'living room', 'back', 2.9, { tone: [1.12, 1.1, 1.0] }], ['icebox', 'living room', 'back', 1.5], ['cupboard', 'living room', 'left', -2.45, { tone: [1.0, 0.78, 0.54] }], ['diner', 2.5, -0.95, 0, { laid: 2, tone: [1.12, 0.9, 0.62] }], ['seat', 2.2, -0.27, Math.PI, { pad: [0.3, 0.44, 0.46] }], ['seat', 2.8, -0.27, Math.PI, { pad: [0.3, 0.44, 0.46] }], ['seat', 2.2, -1.63, 0, { pad: [0.3, 0.44, 0.46] }], ['seat', 2.8, -1.63, 0, { pad: [0.3, 0.44, 0.46] }], ['cubes', 'living room', 'left', -0.55],
      ['westbed', -3.38, 1.29, 0, { cloth: [0.3, 0.44, 0.52] }], ['studydesk', 'bedroom', 'front', -2.35, { on: true }], ['swivel', -2.3, 2.1, 0.3], ['wardrobe', 'bedroom', 'back', -2.3],
    ],
    hung: [['aircon', 'living room', 'right', 0.9, 2.2], ['clock', 'living room', 'left', -1.45, 1.95, { tone: [1.1, 1.08, 1.0] }], ['picture', 'living room', 'left', 2.1, 1.7], ['shelf', 'bedroom', 'left', 0.72, 1.55, { w: 0.8 }], ['poster', 'bedroom', 'right', 2.2, 1.55, { words: '雪まつり' }]],
  })),
  // the priest's, the last yard before his temple: an old house, two rooms in one
  priest: house('cottage', 'house', { paper: [1.0, 0.93, 0.76], tile: [0.94, 0.92, 0.82], mats: [0.3, 0.1, 0.2] }, and(CORE, OLD, entrance({ tone: [0.6, 0.38, 0.26], coats: [[0.1, 0.09, 0.1], [0.4, 0.2, 0.1]] }), {
    things: [
      ['table', 2.3, 1.35, 0, { cloth: [0.26, 0.07, 0.07] }], ['zabuton', 1.25, 1.35, T, { cloth: [0.3, 0.1, 0.24] }], ['zabuton', 2.3, 2.22, Math.PI, { cloth: [0.3, 0.1, 0.24] }], ['bookcase', 'front room', 'left', 2.45], ['studydesk', 'front room', 'front', 3.05, { pc: false, on: true, fir: [-0.44, 0.725, -0.2] }], ['chair', 3.05, 2.2, 0], ['bowl', 'front room', 'right', 1.55],
      ['oratory', 1.05, -2.3, 0], ['bed', 2.62, -2.05, 0, { cloth: [0.16, 0.14, 0.15] }], ['alcove', 'back room', 'right', -2.2, { words: '無一物' }], ['vestments', 'back room', 'left', -0.78],
      ['sink', 'kitchen', 'back', -2.9, { tone: [0.86, 0.8, 0.62] }], ['icebox', 'kitchen', 'right', 2.78], ['cupboard', 'kitchen', 'right', 1.92], ['diner', -3.12, 2.25, 0, { laid: 1 }], ['seat', -3.12, 1.6, 0], ['seat', -3.12, 2.9, Math.PI],
    ],
    hung: [['scroll', 'front room', 'back', 3.62, 1.35, { words: '和敬清寂' }], ['clock', 'front room', 'right', 2.3, 1.9, { tone: [0.4, 0.24, 0.16] }], ['calendar', 'kitchen', 'left', 2.75, 1.5], ['aircon', 'front room', 'right', 0.9, 2.2]],
  })),
  // the green house by the bank: somebody's grandmother's
  green: house('cottage', 'house', { paper: [1.02, 1.04, 0.86], tile: [0.86, 1.0, 0.84], mats: [0.14, 0.24, 0.12] }, and(CORE, FAMILY, entrance({ tone: [0.72, 0.46, 0.3], coats: [[0.44, 0.3, 0.42], [0.3, 0.34, 0.26]] }), {
    things: [
      ['phone', 'hall', 'right', -0.27], ['tvset', 'living room', 'right', 2.45, { on: false }], ['table', 1.72, 1.55, 0, { cloth: [0.36, 0.46, 0.3] }], ['zabuton', 1.72, 0.66, 0.05, { cloth: [0.5, 0.2, 0.3] }], ['zabuton', 0.72, 1.62, T, { cloth: [0.5, 0.2, 0.3] }], ['zabuton', 1.72, 2.45, Math.PI, { cloth: [0.5, 0.2, 0.3] }], ['twobar', 'living room', 'right', 0.85, { tone: [0.44, 0.62, 0.42] }], ['roomfir', 3.5, 1.56, 0, { high: 1.3, chain: false, gifts: 2 }], ['sewing', 'living room', 'left', 2.6], ['altarcase', 'living room', 'back', 3.5],
      ['sink', 'kitchen', 'back', 2.9, { tone: [0.7, 0.88, 0.66] }], ['icebox', 'kitchen', 'back', 1.5, { tone: [0.72, 0.9, 0.74] }], ['cupboard', 'kitchen', 'left', -2.45], ['diner', 2.9, -1.42, 0, { laid: 1, cloth: [0.7, 0.86, 0.6] }], ['seat', 2.9, -0.76, Math.PI, { pad: [0.4, 0.5, 0.3] }], ['seat', 2.9, -2.08, 0, { pad: [0.4, 0.5, 0.3] }],
      ['closet', 'mat room', 'back', -3.07, { stripe: [0.4, 0.5, 0.34] }], ['bed', -2.86, 2.5, T, { cloth: [0.62, 0.34, 0.4] }],
    ],
    hung: [['aircon', 'living room', 'right', 0.9, 2.2], ['clock', 'living room', 'left', 1.6, 1.85], ['folkshelf', 'living room', 'left', 2.6, 1.86], ['calendar', 'kitchen', 'left', -1.75, 1.5], ['picture', 'mat room', 'right', 2.7, 1.6], ['shelf', 'kitchen', 'right', -1.3, 1.5, { w: 0.9, what: 'jars' }]],
  })),
  // the house at the turning: half packed, its owners gone to the city
  turning: house('cottage', 'house', { paper: [1.04, 0.98, 0.9], tile: [1.02, 0.94, 0.88], mats: [0.12, 0.14, 0.24] }, and(CORE, OLD, {
    things: [
      ['umbrellas', 'entrance', 'right', 2.0], ['getabako', 'entrance', 'left', 2.38], ['boxes', 'front room', 'left', 2.45], ['boxes', 2.1, 2.55, 0.12], ['sheeted', 'front room', 'right', 1.0], ['zabuton', 1.6, 0.9, 0.3, BLUE], ['heatfan', 'front room', 'front', 3.3], ['roomfir', 3.5, 2.22, 0, { high: 1.4, gifts: 0, wadding: false }],
      ['closet', 'back room', 'left', -2.2, { stripe: [0.36, 0.44, 0.6] }], ['piano', 'back room', 'right', -1.85], ['boxes', 2.0, -2.7, 0.2], ['wardrobe', 'back room', 'left', -0.72],
      ['sink', 'kitchen', 'back', -2.9, { tone: [0.94, 0.84, 0.76] }], ['icebox', 'kitchen', 'right', 2.78, { tone: [1.1, 1.0, 0.8] }], ['cupboard', 'kitchen', 'right', 1.92], ['diner', -3.12, 2.3, 0, { laid: 0 }], ['boxes', -3.38, 1.42, 0.05],
    ],
    hung: [['clock', 'kitchen', 'right', 1.92, 2.1], ['aircon', 'front room', 'right', 0.9, 2.2], ['calendar', 'front room', 'front', 0.62, 1.5]],
  })),
  // the house on the slope: two who work from home
  slope: house('cottage', 'house', { paper: [1.14, 1.08, 0.96], tile: [0.78, 0.9, 1.04], wood: [0.62, 0.42, 0.3] }, and(CORE, MODERN, entrance({ tone: [0.5, 0.34, 0.26], coats: [[0.72, 0.52, 0.2], [0.24, 0.3, 0.42]] }), {
    things: [
      ['plant', 'hall', 'right', -0.27], ['tvset', 'living room', 'left', 2.45], ['sofa', 'living room', 'front', 2.35, { cloth: [0.56, 0.3, 0.2] }], ['lowtable', 2.35, 1.72, 0, { fir: [-0.42, 0.36, -0.14, { high: 0.42, colours: ['fairygold'] }] }], ['cubes', 'living room', 'right', 2.55], ['floorlamp', 3.65, 1.85, 0], ['carbon', 'living room', 'right', 0.85],
      ['sink', 'living room', 'back', 2.9, { tone: [0.62, 0.7, 0.74] }], ['icebox', 'living room', 'back', 1.5], ['cupboard', 'living room', 'left', -2.45], ['diner', 2.75, -0.85, T, { laid: 2, tone: [0.7, 0.46, 0.32] }], ['seat', 2.05, -0.85, T, { pad: [0.7, 0.5, 0.24] }], ['seat', 3.45, -0.85, -T, { pad: [0.7, 0.5, 0.24] }], ['bookcase', 'living room', 'left', -0.62],
      ['studydesk', 'bedroom', 'left', 1.0, { on: true }], ['swivel', -3.0, 1.0, -T + 0.2], ['bed', -2.86, 2.52, T, { cloth: [0.7, 0.52, 0.26] }],
    ],
    hung: [['aircon', 'living room', 'right', 0.9, 2.2], ['guitar', 'living room', 'left', 1.5, 1.45], ['clock', 'living room', 'left', -1.5, 1.95], ['shelf', 'bedroom', 'back', -2.9, 1.5, { w: 1.2 }], ['poster', 'bedroom', 'back', -1.85, 1.55, { words: '冬の湖', tone: [0.08, 0.26, 0.32] }]],
  })),
};

// ---- the tall houses: two floors, the stairs across the middle ----

const STAIRS = ['stairs', -3.15, -0.25, -0.1, 0.6, 'stairs'];
const TALL = {
  rooms: [['entrance', -3.15, 2.3, -0.1, 3.55, 'entry'], ['hall', -3.15, 0.6, -0.1, 2.3, 'hall'], STAIRS, ['living room', -0.1, -0.25, 3.15, 3.55, 'room'], ['kitchen', -0.1, -3.55, 3.15, -0.25, 'kitchen'], ['wash room', -3.15, -1.9, -0.1, -0.25, 'wash'], ['bath', -3.15, -3.55, -1.05, -1.9, 'bath'], ['toilet', -1.05, -3.55, -0.1, -1.9, 'loo']],
  ways: [[-1.62, 2.3, 2.9, 'step'], [-0.1, 1.45, 0.85, 'glass', { side: -1 }], [-2.66, 0.6, 0.82, 'open'], [1.5, -0.25, 1.6, 'open'], [-0.1, -1.05, 0.75, 'slide', { side: -1 }], [-1.72, -1.9, 0.75, 'bath'], [-0.575, -1.9, 0.75, 'slide', { side: -1 }]],
  things: [
    ['getabako', 'entrance', 'right', 2.94], ['umbrellas', 'entrance', 'left', 2.55], ['phone', 'hall', 'back', -0.45], ['toilet', 'toilet', 'back', -0.575], ['bathtub', 'bath', 'left', -2.84], ['washplace', 'bath', 'right', -3.1], ['washer', 'wash room', 'front', -2.26], ['washstand', 'wash room', 'front', -1.55], ['basket', 'wash room', 'front', -2.84],
    ['sink', 'kitchen', 'back', 2.0], ['icebox', 'kitchen', 'back', 0.5], ['cupboard', 'kitchen', 'right', -1.2],
  ],
  hung: [['paper', 'toilet', 'left', -2.95, 0.72], ['shower', 'bath', 'right', -3.02, 1.3], ['towels', 'wash room', 'back', -2.66, 1.35], ['breakers', 'entrance', 'right', 2.7, 2.24], ['coats', 'entrance', 'left', 3.1, 1.75, { tones: [[0.34, 0.26, 0.18], [0.3, 0.4, 0.54]] }], ['aircon', 'living room', 'right', 1.6, 2.2], ['calendar', 'kitchen', 'left', -2.2, 1.5]],
};
const ABOVE = {
  rooms: [STAIRS, ['landing', -0.1, -0.25, 3.15, 0.75, 'hall'], ['bedroom', -0.1, 0.75, 3.15, 3.55, 'room'], ['mat room', -3.15, 0.6, -0.1, 3.55, 'mats'], ['back room', -3.15, -3.55, 1.0, -0.25, 'mats'], ['study', 1.0, -3.55, 3.15, -0.25, 'room']],
  ways: [[-0.1, 0.175, 0.7, 'open'], [1.35, 0.75, 0.8, 'slide', { side: 1 }], [0.47, -0.25, 0.8, 'slide', { side: -1 }], [1.95, -0.25, 0.8, 'slide', { side: 1 }], [-0.1, 2.1, 0.9, 'fusuma', { side: 0 }]],
};
const TALLS = {
  // the red house by the bank: three generations
  rose: house('tall', 'house', { paper: [1.1, 1.0, 0.92], tile: [1.12, 0.94, 0.92] }, and(TALL, {
    things: [['tvset', 'living room', 'right', 0.35], ['sofa', 'living room', 'front', 1.75, RED], ['table', 1.75, 1.55, 0, { cloth: [0.5, 0.2, 0.18] }], ['zabuton', 0.72, 1.62, T, SEA], ['zabuton', 1.75, 0.62, 0, SEA], ['oilfins', 'living room', 'back', 0.33], ['diner', 1.95, -1.72, 0, { laid: 4, fir: [0, 0.718, -0.02] }], ['seat', 1.65, -1.04, Math.PI], ['seat', 2.25, -1.04, Math.PI], ['seat', 1.65, -2.4, 0], ['seat', 2.25, -2.4, 0]],
    hung: [['clock', 'living room', 'left', 0.3, 1.9], ['drawings', 'living room', 'left', 2.7, 1.35]],
  }), and(ABOVE, {
    things: [['cubes', 'landing', 'right', 0.25], ['westbed', 2.56, 2.4, 0, { cloth: [0.5, 0.3, 0.36] }], ['wardrobe', 'bedroom', 'left', 1.34], ['studydesk', 'bedroom', 'front', 1.1, { pc: false }], ['closet', 'mat room', 'back', -1.05], ['double', -2.0, 2.42, -T, { cloth: [0.36, 0.44, 0.62] }], ['roomfir', -2.7, 1.06, 0],
      ['closet', 'back room', 'left', -1.2], ['alcove', 'back room', 'back', -0.0, { words: '福寿' }], ['altarcase', 'back room', 'right', -2.1], ['bed', -1.75, -2.45, 0, { cloth: [0.44, 0.34, 0.5] }], ['studydesk', 'study', 'back', 2.1, { on: true }], ['swivel', 2.1, -2.6, 0.4], ['bookcase', 'study', 'left', -1.75], ['boxes', 'study', 'right', -0.85]],
    hung: [['poster', 'bedroom', 'right', 1.05, 1.5, { words: '星の列車', tone: [0.1, 0.1, 0.3] }], ['shelf', 'study', 'back', 2.1, 1.6, { w: 1.2 }], ['clock', 'back room', 'front', -2.2, 1.85]],
  })),
  // the ochre house on the terrace: a pensioner who paints
  ochre: house('tall', 'house', { paper: [1.08, 1.0, 0.8], tile: [0.92, 0.98, 0.94], wood: [0.66, 0.46, 0.32] }, and(TALL, {
    things: [['tvset', 'living room', 'right', 0.35, { on: false }], ['armchair', 0.72, 2.75, 2.5, DUN], ['lowtable', 1.75, 2.0, 0], ['bookcase', 'living room', 'front', 2.42], ['quartz', 'living room', 'back', 0.33, { tone: [0.8, 0.52, 0.4] }], ['roomfir', 2.72, 1.24, 0, { high: 1.45, colours: ['fairyred', 'fairygold'], gifts: 1 }], ['diner', 1.95, -1.72, 0, { laid: 1 }], ['seat', 1.95, -1.04, Math.PI], ['seat', 1.95, -2.4, 0]],
    hung: [['clock', 'living room', 'left', 0.3, 1.9], ['picture', 'living room', 'left', 2.6, 1.6]],
  }), and(ABOVE, {
    things: [['plant', 'landing', 'right', 0.25], ['easel', 1.25, 2.3, 0.5], ['worktable', 'bedroom', 'right', 2.3, { dough: false }], ['barstool', 0.95, 1.72, 0], ['boxes', 'bedroom', 'front', 0.45], ['closet', 'mat room', 'back', -1.05], ['bed', -2.1, 2.42, -T, { cloth: [0.6, 0.46, 0.24] }], ['stand', -0.62, 3.1, 0, { lamp: true }],
      ['closet', 'back room', 'left', -1.2], ['chest', 'back room', 'back', -2.6], ['sheeted', 'back room', 'right', -2.2], ['bookcase', 'study', 'left', -1.75], ['bookcase', 'study', 'right', -0.95], ['studydesk', 'study', 'back', 2.1, { pc: false }], ['swivel', 2.1, -2.6, -0.3]],
    hung: [['picture', 'bedroom', 'left', 2.95, 1.5], ['picture', 'mat room', 'left', 2.55, 1.6], ['scroll', 'back room', 'back', -0.1, 1.3, { words: '山水' }]],
  })),
};

// ---- shops, the garage, the town hall ----

const PUBLIC = {
  // the baker's: the shop in front, the bakehouse behind it
  bakery: house('shop', 'bakery', { flat: true, paper: [1.16, 1.02, 0.82], tile: [1.12, 0.9, 0.7], dado: [0.72, 0.42, 0.28] }, {
    rooms: [['shop', -3.65, -0.9, 3.65, 3.05, 'shop'], ['bakehouse', -3.65, -3.05, 1.6, -0.9, 'work'], ['toilet', 1.6, -3.05, 3.65, -0.9, 'loo']],
    ways: [[0.75, -0.9, 0.95, 'noren', { text: 'パン' }], [2.6, -0.9, 0.75, 'slide', { side: 1 }]],
    things: [
      ['breadtable', -1.7, 1.55, 0], ['breadrack', 'shop', 'left', 2.35], ['breadrack', 'shop', 'left', 0.32], ['breadrack', 'shop', 'back', -2.45], ['breadrack', 'shop', 'back', -1.15], ['till', 1.45, 0.62, 0, { name: '黒野製パン' }], ['drinkfridge', 'shop', 'right', 0.3], ['stool', 3.3, 1.5, 0], ['plant', 3.35, 2.75, 0], ['roomfir', -2.62, 2.62, 0, { high: 1.6, chain: false }], ['umbrellas', 0.75, 2.8, 0],
      ['oven', 'bakehouse', 'left', -1.75], ['worktable', -1.3, -2.55, 0], ['mixer', 'bakehouse', 'back', 0.25], ['tinshelf', 'bakehouse', 'front', -1.3], ['sacks', 'bakehouse', 'right', -2.42], ['toilet', 'toilet', 'back', 2.1], ['washstand', 'toilet', 'back', 2.95],
    ],
    hung: [['clock', 'shop', 'right', 1.45, 2.0], ['aircon', 'shop', 'right', 2.3, 2.3], ['chalk', 'shop', 'back', 1.9, 1.75, { words: ['本日の', 'おすすめ', 'あんぱん'] }], ['paper', 'toilet', 'left', -2.62, 0.72], ['calendar', 'bakehouse', 'right', -2.5, 1.55], ['extinguisher', 'bakehouse', 'front', 0.05, 0.9]],
  }),
  // the post office: its windows, the forms, the boxes, the sorting room behind
  post: house('shop', 'post office', { flat: true, paper: [1.14, 1.12, 1.04], tile: [1.0, 1.02, 0.98], dado: [0.86, 0.84, 0.76] }, {
    rooms: [['hall', -3.65, -0.9, 3.65, 3.05, 'shop'], ['sorting room', -3.65, -3.05, 1.6, -0.9, 'office'], ['toilet', 1.6, -3.05, 3.65, -0.9, 'loo']],
    ways: [[-0.2, -0.9, 0.9, 'slide', { side: 1 }], [1.6, -1.55, 0.75, 'slide', { side: -1 }]],
    things: [
      ['postcounter', -2.38, 0.75, 0], ['postcounter', 0.06, 0.75, 0, { words: ['保険', '荷物'] }], ['formdesk', 'hall', 'front', -1.5], ['teller', 'hall', 'right', 1.75], ['poboxes', 'hall', 'right', 0.5], ['seats', 2.55, -0.52, 0], ['plant', 3.35, 2.75, 0], ['swivel', -2.4, 0.05, 0.2], ['swivel', 0.0, 0.1, -0.3], ['safe', 'hall', 'back', -3.2], ['files', 'hall', 'back', -2.2],
      ['officedesk', 'sorting room', 'back', -1.3, { pc: true, on: true, fir: [0.42, 0.728, -0.26, { colours: ['fairyblue', 'fairygold'] }] }], ['swivel', -1.3, -1.95, 0.2], ['mailbags', 'sorting room', 'left', -2.35], ['pigeon', 'sorting room', 'back', 0.55], ['copier', 'sorting room', 'front', -2.6], ['toilet', 'toilet', 'back', 2.35], ['washstand', 'toilet', 'back', 3.15],
    ],
    hung: [['clock', 'hall', 'right', 2.65, 2.05, { tone: [0.6, 0.62, 0.64], r: 0.19 }], ['aircon', 'hall', 'left', 2.2, 2.3], ['poster', 'hall', 'left', 1.55, 1.5, { words: '年賀状' }], ['poster', 'hall', 'back', 1.0, 1.55, { words: '貯金の日', tone: [0.5, 0.1, 0.1] }], ['paper', 'toilet', 'left', -2.62, 0.72], ['calendar', 'sorting room', 'right', -2.55, 1.55], ['extinguisher', 'hall', 'back', -1.45, 0.9]],
  }),
  // the doctor's: where you wait, the window you speak at, where you are looked at
  clinic: house('shop', 'doctor’s', { flat: true, paper: [1.12, 1.14, 1.08], tile: [0.94, 1.06, 1.0], dado: [0.62, 0.78, 0.74] }, {
    rooms: [['waiting room', -3.65, 1.15, 3.65, 3.05, 'shop'], ['reception', -0.2, -0.9, 3.65, 1.15, 'office'], ['consulting room', -3.65, -3.05, -0.2, 1.15, 'office'], ['dispensary', -0.2, -3.05, 1.6, -0.9, 'office'], ['toilet', 1.6, -3.05, 3.65, -0.9, 'loo']],
    ways: [[2.95, 1.15, 0.9, 'open'], [-0.9, 1.15, 0.85, 'slide', { side: -1 }], [0.7, -0.9, 0.8, 'slide', { side: -1 }], [2.6, -0.9, 0.75, 'slide', { side: 1 }], [-0.2, -1.6, 0.8, 'slide', { side: -1 }]],
    things: [
      ['seats', 'waiting room', 'back', -2.55], ['shoes', 'waiting room', 'front', 2.95, { off: 0.0 }], ['magstand', 'waiting room', 'back', 0.35], ['plant', 0.95, 2.75, 0], ['roomfir', -3.21, 2.6, 0, { high: 1.4, chain: false, colours: ['fairygold', 'fairyblue'] }],
      ['clerk', 'reception', 'front', 1.55], ['swivel', 1.55, 0.05, 0], ['files', 'reception', 'right', -0.3], ['files', 'reception', 'left', 0.5],
      ['cot', -3.18, -2.0, 0, { white: true }], ['partition', -2.48, -1.6, T], ['officedesk', 'consulting room', 'left', 0.42], ['swivel', -2.6, 0.42, -T], ['barstool', -2.0, 0.35, 0], ['cabinet', 'consulting room', 'right', -0.35, { loot: 0.9 }], ['trolley', -1.5, -2.7, 0], ['scales', -0.62, -2.65, 0],
      ['cabinet', 'dispensary', 'back', 0.7, { loot: 1 }], ['icebox', 'dispensary', 'right', -1.65], ['toilet', 'toilet', 'back', 2.35], ['washstand', 'toilet', 'back', 3.15],
    ],
    hung: [['clock', 'waiting room', 'back', 1.65, 2.05, { tone: [1.1, 1.1, 1.06] }], ['aircon', 'waiting room', 'right', 2.0, 2.3], ['poster', 'waiting room', 'back', -1.6, 1.6, { words: '手洗い', tone: [0.2, 0.5, 0.46] }], ['eyechart', 'consulting room', 'back', -2.4, 1.6], ['paper', 'toilet', 'left', -2.62, 0.72], ['calendar', 'consulting room', 'right', 0.75, 1.55]],
  }),
  // the garage: its rolling gate, a truck in for the winter, the office and the room where they eat
  workshop: house('works', 'workshop', { flat: true, high: 2.95, paper: [0.96, 0.96, 0.9], tile: [0.9, 0.92, 0.9], dado: [0.44, 0.5, 0.54] }, {
    rooms: [['garage', -4.05, -3.35, 1.05, 3.35, 'works'], ['office', 1.05, 0.6, 4.05, 3.35, 'office', { low: true }], ['break room', 1.05, -1.9, 4.05, 0.6, 'mats'], ['toilet', 1.05, -3.35, 2.65, -1.9, 'loo'], ['wash room', 2.65, -3.35, 4.05, -1.9, 'wash']],
    ways: [[1.05, 1.5, 0.9, 'slide', { side: 1 }], [2.6, 0.6, 0.9, 'glass', { side: 1 }], [3.4, -1.9, 0.8, 'slide', { side: -1 }], [2.65, -2.5, 0.85, 'slide', { side: -1 }]],
    things: [
      ['keitruck', -1.5, 0.35, 0], ['bench', 'garage', 'left', -0.1, { wall: 1.5 }], ['tinshelf', 'garage', 'back', -2.95], ['tyres', 'garage', 'back', -1.6], ['tyres', 'garage', 'back', -0.78], ['oildrum', 0.6, -2.98, 0], ['oildrum', 0.6, -2.3, 0.4], ['compressor', 'garage', 'right', -1.3], ['toolchest', 'garage', 'right', 0.15], ['crate', -3.6, 2.2, 0.2],
      ['officedesk', 'office', 'right', 1.65, { pc: true, fir: [0.44, 0.728, -0.24] }], ['swivel', 3.0, 1.65, T - 0.2], ['files', 'office', 'right', 2.75], ['lockbox', 'office', 'left', 2.72],
      ['table', 2.4, -0.84, 0, { cloth: [0.3, 0.36, 0.42] }], ['zabuton', 1.6, -0.7, T, DUN], ['tvstool', 'break room', 'left', -1.35], ['heatfan', 'break room', 'left', 0.12], ['toilet', 'toilet', 'back', 1.5], ['sinklet', 'wash room', 'back', 3.36],
    ],
    hung: [['clock', 'office', 'back', 1.6, 2.0], ['calendar', 'office', 'left', 2.15, 1.55], ['folkshelf', 'office', 'left', 2.8, 2.06], ['aircon', 'break room', 'right', -1.0, 2.15], ['paper', 'toilet', 'left', -2.95, 0.72], ['tools', 'garage', 'left', 0.0, 1.45], ['extinguisher', 'garage', 'right', 0.85, 0.9], ['poster', 'garage', 'right', -2.4, 1.6, { words: '安全第一', tone: [0.1, 0.36, 0.2] }]],
  }),
  // the town hall: the long counter, the valley in plaster, the council's room
  townhall: house('hall', 'town hall', { flat: true, paper: [1.1, 1.05, 0.92], tile: [0.9, 0.84, 0.76], dado: [0.62, 0.42, 0.28], wood: [0.74, 0.5, 0.34], high: 3.6 }, {
    rooms: [['lobby', -4.25, -1.3, 4.25, 5.05, 'grand'], ['council room', -4.25, -5.05, 0.8, -1.3, 'room', { high: 3.3 }], ['washroom', 0.8, -5.05, 2.9, -1.3, 'loo', { high: 3.3 }], ['records', 2.9, -5.05, 4.25, -1.3, 'office', { high: 3.3 }]],
    ways: [[-0.35, -1.3, 1.2, 'glass', { side: -1 }], [1.6, -1.3, 0.85, 'slide', { side: -1 }], [3.55, -1.3, 0.85, 'slide', { side: -1 }]],
    things: [
      ['hallcounter', -2.6, 1.45, 0], ['hallcounter', 'lobby', 'right', 1.1, { words: ['福祉課', '水道課', '観光課'], off: 1.6 }], ['officedesk', -3.3, 0.1, 0, { pc: true, on: true }], ['officedesk', -1.95, 0.1, 0, { pc: true, fir: [0.44, 0.728, -0.24] }], ['swivel', -3.3, 0.8, Math.PI], ['swivel', -1.95, 0.8, Math.PI], ['files', 'lobby', 'back', -3.65], ['files', 'lobby', 'back', -2.65], ['officedesk', 'lobby', 'right', 1.1, { pc: true, on: true }], ['copier', 'lobby', 'back', 2.58],
      ['valleymodel', -2.75, 3.6, T], ['seats', 'lobby', 'right', 3.45], ['banner', -1.35, 4.7, 0], ['banner', 1.35, 4.7, 0, { tone: [0.7, 0.68, 0.62] }], ['roomfir', 3.1, 4.56, 0, { high: 2.0 }], ['plant', -3.98, 4.75, 0], ['plant', 3.95, 4.75, 0], ['formdesk', 'lobby', 'front', -2.9, { off: 0.0 }],
      ['council', -1.75, -3.35, 0], ...[-0.85, 0, 0.85].flatMap((x) => [['seat', -1.75 + x, -2.45, Math.PI, { pad: [0.3, 0.12, 0.12] }], ['seat', -1.75 + x, -4.25, 0, { pad: [0.3, 0.12, 0.12] }]]), ['banner', 'council room', 'right', -4.7], ['bookcase', 'council room', 'left', -1.95],
      ['toilet', 'washroom', 'back', 1.35], ['partition', 1.95, -4.1, T], ['toilet', 'washroom', 'back', 2.5], ['washstand', 'washroom', 'left', -2.55], ['washstand', 'washroom', 'left', -3.25], ['files', 'records', 'back', 3.6], ['files', 'records', 'left', -4.0], ['boxes', 'records', 'left', -2.7],
    ],
    hung: [['hallclock', 'lobby', 'back', 1.0, 2.75], ['poster', 'lobby', 'left', 1.45, 1.75, { words: '冬まつり' }], ['valleymap', 'lobby', 'front', -2.8, 2.0], ['paper', 'washroom', 'left', -4.6, 0.72], ['paper', 'washroom', 'right', -4.6, 0.72], ['portraits', 'council room', 'back', -3.6, 2.2], ['clock', 'council room', 'right', -3.4, 2.4], ['extinguisher', 'lobby', 'back', 0.55, 0.9]],
  }),
};

// ---- Lantern Row: small houses of one room each, and the hall they share ----

const LANE = {
  rooms: [['entrance', 0.5, 0.72, 2.05, 1.8, 'entry'], ['kitchen', 0.5, -0.55, 2.05, 0.72, 'kitchen'], ['toilet', 0.5, -1.8, 2.05, -0.55, 'loo'], ['room', -2.05, -1.8, 0.5, 1.8, 'mats']],
  ways: [[1.275, 0.72, 1.43, 'step'], [1.2, -0.55, 0.72, 'slide', { side: 1 }], [0.5, 0.18, 0.8, 'fusuma', { side: -1 }]],
  things: [['toilet', 'toilet', 'back', 0.82], ['washstand', 'toilet', 'back', 1.55], ['sinklet', 'kitchen', 'right', 0.06]],
  hung: [['paper', 'toilet', 'left', -1.42, 0.72], ['breakers', 'entrance', 'right', 1.3, 2.0]],
};
const ROWS = {
  // two old people's
  lane1: house('row', 'cabin', { paper: [1.02, 0.95, 0.8], tile: [0.96, 0.98, 0.9], mats: [0.24, 0.1, 0.1], high: 2.05 }, and(LANE, {
    things: [['closet', 'room', 'front', -0.42, { high: 1.98 }], ['tvstool', 'room', 'back', -0.2], ['table', -1.12, -0.35, 0, { cloth: [0.5, 0.2, 0.16], fir: [-0.38, 0.374, -0.26, { high: 0.3 }] }], ['zabuton', -1.12, -1.22, 0, RED], ['zabuton', -1.12, 0.52, Math.PI, RED], ['chest', 'room', 'left', 1.2]],
    hung: [['calendar', 'room', 'right', -1.35, 1.45], ['clock', 'room', 'front', -1.8, 1.8, { r: 0.12 }]],
  })),
  // one who reads
  lane2: house('row', 'cabin', { paper: [0.98, 1.0, 0.92], tile: [0.9, 0.98, 1.06], mats: [0.1, 0.16, 0.24], high: 2.05 }, and(LANE, {
    things: [['bookcase', 'room', 'front', -0.2], ['bookcase', 'room', 'right', -1.12], ['studydesk', 'room', 'left', 0.75, { on: true, fir: [0.45, 0.725, 0.0, { high: 0.32, colours: ['fairygold'] }] }], ['zabuton', -1.1, 0.75, T, BLUE], ['bed', -0.98, -1.15, T, BLUE], ['bowl', 'room', 'front', -1.7, { tone: [0.7, 0.36, 0.26] }]],
    hung: [['shelf', 'room', 'left', 1.45, 1.55, { w: 0.6 }], ['scroll', 'room', 'back', -1.5, 1.25, { words: '読書' }]],
  })),
  // one who mends nets and carves
  lane4: house('row', 'cabin', { paper: [0.98, 0.9, 0.74], tile: [0.94, 0.9, 0.84], high: 2.05 }, and(LANE, {
    things: [['worktable', 'room', 'left', -0.35, { dough: false, carve: true, fir: [-0.68, 0.83, -0.26] }], ['stool', -0.95, -0.35, 0], ['crate', 'room', 'back', -1.7], ['bed', -0.72, 1.16, T, DUN], ['chest', 'room', 'right', -1.2], ['twobar', 'room', 'back', -0.7]],
    hung: [['floats', 'room', 'back', -1.4, 1.7], ['tools', 'room', 'left', 1.25, 1.35, { small: true }], ['kanjiki', 'room', 'right', 1.25, 1.6]],
  })),
  // the last one: a bar with room for four
  lane5: house('row', 'bar', { flat: true, paper: [0.72, 0.42, 0.34], tile: [0.8, 0.7, 0.6], wood: [0.5, 0.3, 0.2], high: 2.05 }, {
    rooms: [['bar', -2.05, -0.55, 2.05, 1.8, 'bar'], ['kitchen', -2.05, -1.8, 0.5, -0.55, 'kitchen'], ['toilet', 0.5, -1.8, 2.05, -0.55, 'loo']],
    ways: [[1.45, -0.55, 0.72, 'slide', { side: -1 }], [-1.62, -0.55, 0.72, 'noren']],
    things: [['barcounter', -0.65, 0.76, 0, { fir: [-1.0, 1.02, -0.14, { high: 0.32, colours: ['fairyred', 'fairygold'] }] }], ['barstool', -1.5, 1.32, 0], ['barstool', -0.95, 1.37, 0], ['barstool', -0.4, 1.32, 0], ['barstool', 0.15, 1.37, 0], ['bottleshelf', 'bar', 'back', 0.02, { w: 1.45 }], ['sinklet', 'kitchen', 'back', -1.3], ['icebox', 'kitchen', 'right', -1.42], ['toilet', 'toilet', 'back', 0.95], ['washstand', 'toilet', 'back', 1.66], ['umbrellas', 1.85, 0.3, 0]],
    hung: [['paper', 'toilet', 'left', -1.42, 0.72], ['menus', 'bar', 'back', -0.05, 1.86], ['calendar', 'bar', 'right', 0.9, 1.5], ['clock', 'bar', 'right', 0.35, 1.75, { r: 0.12 }]],
  }),
  // where they eat, bathe and sit together
  rowhall: house('rowhall', 'hall', { paper: [1.02, 0.94, 0.78], tile: [0.86, 0.96, 0.98], dado: [0.6, 0.42, 0.3], high: 2.55 }, {
    rooms: [['entrance', 0.35, 1.5, 1.95, 2.85, 'entry'], ['hall', 0.35, -0.5, 1.95, 1.5, 'hall'], ['common room', -3.75, -0.5, 0.35, 2.85, 'mats'], ['kitchen', -0.1, -2.85, 2.7, -0.5, 'kitchen'], ['guest room', -3.75, -2.85, -0.1, -0.5, 'mats'], ['wash room', 1.95, -0.5, 3.75, 1.1, 'wash'], ['bath', 1.95, 1.1, 3.75, 2.85, 'bath'], ['toilet', 2.7, -2.85, 3.75, -0.5, 'loo']],
    ways: [[1.15, 1.5, 1.48, 'step'], [0.35, 0.85, 0.8, 'fusuma', { side: -1 }], [1.15, -0.5, 0.9, 'noren'], [1.95, 0.52, 0.8, 'slide', { side: 1 }], [2.6, 1.1, 0.75, 'bath'], [3.2, -0.5, 0.75, 'slide', { side: -1 }], [-1.9, -0.5, 1.4, 'fusuma', { side: 0 }]],
    things: [
      ['longtable', -1.75, 1.35, 0, { fir: [0, 0.785, -0.22, { high: 0.44 }] }], ...[-2.6, -1.75, -0.9].flatMap((x) => [['zabuton', x, 0.55, 0, SEA], ['zabuton', x, 2.15, Math.PI, SEA]]), ['tvset', 'common room', 'left', 2.2], ['oilfins', 'common room', 'left', -0.05],
      ['sink', 'kitchen', 'back', 1.45, { tone: [0.8, 0.84, 0.76] }], ['icebox', 'kitchen', 'left', -1.72], ['cupboard', 'kitchen', 'right', -1.35], ['closet', 'guest room', 'left', -1.75, { w: 1.7 }], ['bed', -1.5, -2.2, T, BLUE],
      ['washstand', 'wash room', 'right', 0.75], ['washer', 'wash room', 'back', 2.36], ['bathtub', 'bath', 'right', 2.1], ['washplace', 'bath', 'front', 2.35], ['toilet', 'toilet', 'back', 3.22], ['shoes', 'entrance', 'left', 2.18],
    ],
    hung: [['menus', 'common room', 'back', -3.05, 1.95], ['clock', 'common room', 'right', 2.38, 1.76], ['folkshelf', 'common room', 'right', 1.74, 1.68], ['paper', 'toilet', 'right', -2.35, 0.72], ['shower', 'bath', 'front', 2.35, 1.3], ['towels', 'wash room', 'back', 2.35, 1.35], ['calendar', 'kitchen', 'right', -2.4, 1.5], ['breakers', 'entrance', 'right', 1.85, 2.2]],
  }),
};

// ---- the roadside: the motel, the stores, the radio station ----

const UNIT = {
  rooms: [['entrance', -2.2, 1.75, -0.4, 2.85, 'entry'], ['room', -2.2, -1.2, 2.2, 1.75, 'room'], ['window side', -0.4, 1.75, 2.2, 2.85, 'room', { lamp: null }], ['bathroom', -2.2, -2.85, 0.55, -1.2, 'unit'], ['alcove', 0.55, -2.85, 2.2, -1.2, 'room', { lamp: null }]],
  ways: [[-1.3, 1.75, 1.68, 'step'], [0.9, 1.75, 2.56, 'whole'], [1.375, -1.2, 1.6, 'whole'], [-0.95, -1.2, 0.8, 'slide', { side: 1 }]],
  things: [['bathtub', 'bathroom', 'left', -2.0], ['toilet', 'bathroom', 'back', -0.75], ['washstand', 'bathroom', 'back', 0.05]],
  hung: [['paper', 'bathroom', 'right', -2.5, 0.72], ['towels', 'bathroom', 'front', 0.12, 1.35], ['shower', 'bathroom', 'left', -1.75, 1.35], ['aircon', 'window side', 'front', 0.95, 2.12], ['keyrules', 'entrance', 'right', 2.3, 1.45]],
};
const ROADSIDE = {
  // room one: made up for a guest who did not come
  motel: house('unit', 'motel room', { paper: [1.08, 0.98, 0.8], tile: [1.06, 1.0, 0.86], wood: [0.66, 0.44, 0.3], high: 2.38 }, and(UNIT, {
    things: [['double', 'room', 'right', 0.36, { cloth: [0.62, 0.3, 0.16] }], ['tvset', 'room', 'left', 0.45, { fir: [0.39, 0.435, 0.02, { high: 0.3 }] }], ['barfire', 'window side', 'front', 0.95, { off: 0.04 }], ['drinkfridge', 'alcove', 'back', 1.75]],
    hung: [['picture', 'room', 'right', 0.3, 1.7], ['clock', 'room', 'left', -0.6, 1.8]],
  })),
  // room four: somebody has lived here since the road shut
  holed: house('unit', 'motel room', { paper: [0.96, 0.96, 0.86], tile: [0.92, 1.0, 0.92], wood: [0.6, 0.42, 0.3], high: 2.38 }, and(UNIT, {
    things: [['double', 'room', 'right', 0.3, { cloth: [0.3, 0.38, 0.3] }], ['tvset', 'room', 'left', 0.6, { on: false }], ['bags', -1.75, -0.62, 1.2], ['barfire', 'window side', 'front', 0.95, { off: 0.04 }], ['cans', 'alcove', 'right', -2.1], ['stool', 0.98, -2.5, 0], ['crate', 1.85, 1.5, 0.2, { fir: [0.08, 0.56, -0.04] }], ['boxes', 0.14, 2.2, 0.3]],
    hung: [['tally', 'room', 'left', -0.35, 1.4], ['clothesline', 'room', 'right', 0.2, 2.0]],
  })),
  // the reception, and the room behind it where the owner lives
  lobby: house('office', 'reception', { flat: true, paper: [1.1, 0.98, 0.76], tile: [0.86, 0.7, 0.56], dado: [0.66, 0.44, 0.3], wood: [0.66, 0.44, 0.3], high: 2.38 }, {
    rooms: [['reception', -2.15, -0.4, 2.15, 2.85, 'shop'], ['back room', -2.15, -2.85, 0.85, -0.4, 'mats'], ['toilet', 0.85, -2.85, 2.15, -0.4, 'loo']],
    ways: [[-1.55, -0.4, 0.8, 'noren', { text: '事務所' }], [1.5, -0.4, 0.75, 'slide', { side: -1 }]],
    things: [['till', -0.2, 0.78, 0, { name: '寒灯', fir: [-0.08, 0.92, -0.2, { high: 0.34 }] }], ['keyrack', 'reception', 'back', -0.3], ['seats', 'reception', 'front', 0.95], ['vending', 'reception', 'right', 1.72], ['magstand', 'reception', 'left', 0.55], ['table', -0.9, -1.55, 0, { cloth: [0.56, 0.3, 0.2] }], ['zabuton', -0.9, -2.45, 0, RED], ['tvstool', 'back room', 'left', -2.5], ['quartz', 'back room', 'right', -2.4], ['chest', 'back room', 'left', -1.7], ['toilet', 'toilet', 'back', 1.5], ['barfire', 'reception', 'right', 0.42, { off: 0.04 }]],
    hung: [['clock', 'reception', 'right', 0.42, 2.0], ['poster', 'reception', 'left', 0.5, 1.55, { words: '湖の宿' }], ['paper', 'toilet', 'right', -2.35, 0.72], ['calendar', 'back room', 'right', -0.95, 1.5]],
  }),
  // the convenience store by the lake road
  store: house('store', 'store', { flat: true, paper: [1.14, 1.16, 1.12], tile: [1.12, 1.14, 1.1], dado: [0.5, 0.72, 0.7], high: 2.75 }, {
    rooms: [['store', -4.55, -1.85, 4.55, 3.65, 'shop'], ['stock room', -4.55, -3.65, 1.4, -1.85, 'work'], ['back door', 1.4, -3.65, 3.3, -1.85, 'work'], ['toilet', 3.3, -3.65, 4.55, -1.85, 'loo']],
    ways: [[-3.7, -1.85, 0.9, 'open'], [2.35, -1.85, 0.9, 'slide', { side: -1 }], [3.3, -2.75, 0.75, 'slide', { side: 1 }], [1.4, -2.75, 0.9, 'open']],
    things: [
      ['aisle', -0.55, 0.25, 0, { loot: 0.85 }], ['aisle', -0.55, 1.75, 0, { loot: 0.7 }], ['fridge', 'store', 'back', -1.4], ['till', 3.35, 0.9, -T, { name: null }], ['till', 3.35, 2.3, -T, { name: null }], ['tinshelf', 'store', 'right', 1.6, { full: 0.9 }], ['vending', 'store', 'right', -0.3], ['magazines', 'store', 'front', -2.75], ['drinkfridge', 'store', 'left', -1.2], ['tinshelf', 'store', 'left', 1.65, { full: 0.8 }], ['copier', 'store', 'front', 1.3], ['oden', 3.35, -0.62, -T], ['roomfir', 4.08, 3.18, 0, { high: 1.55, chain: false, colours: ['fairyblue', 'fairygold'] }],
      ['tinshelf', 'stock room', 'back', -3.6, { full: 0.7 }], ['boxes', 'stock room', 'back', -0.4], ['boxes', 'stock room', 'front', -0.9], ['officedesk', 'stock room', 'front', -2.35, { pc: true, on: true }], ['toilet', 'toilet', 'back', 3.95], ['crate', 1.75, -3.3, 0.1],
    ],
    hung: [['clock', 'store', 'back', 0.75, 2.2, { tone: [0.6, 0.62, 0.64], r: 0.18 }], ['aircon', 'store', 'left', 0.2, 2.45], ['rear', 'back door', 'back', 2.4, 0], ['paper', 'toilet', 'right', -3.2, 0.72], ['extinguisher', 'store', 'back', 1.2, 0.9], ['poster', 'store', 'back', 3.6, 1.6, { words: 'おでん', tone: [0.5, 0.14, 0.08] }]],
  }),
  // the petrol station: its shop, its stores, and the bay behind the gate
  fuel: house('pumps', 'petrol station', { flat: true, paper: [1.12, 1.08, 1.0], tile: [1.06, 1.0, 0.92], dado: [0.72, 0.34, 0.26], high: 2.75 }, {
    rooms: [['shop', -4.55, -1.85, 1.1, 3.65, 'shop'], ['store room', -4.55, -3.65, -0.95, -1.85, 'work'], ['toilet', -0.95, -3.65, 1.1, -1.85, 'loo'], ['bay', 1.1, -3.65, 4.55, 3.65, 'works']],
    ways: [[-3.9, -1.85, 0.9, 'slide', { side: 1 }], [0.1, -1.85, 0.75, 'slide', { side: -1 }], [1.1, 0.6, 0.95, 'glass', { side: -1 }]],
    things: [
      ['till', -0.55, 0.55, 0, { name: null, fir: [-0.08, 0.92, -0.2] }], ['tinshelf', 'shop', 'back', -1.85, { full: 0.9 }], ['aisle', -2.55, 0.55, T, { loot: 0.8 }], ['magazines', 'shop', 'front', -2.75], ['drinkfridge', 'shop', 'left', -0.52], ['seats', 'shop', 'left', 2.2], ['drinkfridge', 'shop', 'left', 0.75], ['cans', 'store room', 'back', -3.8], ['boxes', 'store room', 'back', -1.5], ['toilet', 'toilet', 'back', -0.35], ['washstand', 'toilet', 'back', 0.6],
      ['tyres', 'bay', 'right', -3.1], ['tyres', 'bay', 'right', -2.3], ['tyres', 'bay', 'right', -1.5], ['toolchest', 'bay', 'left', -0.9], ['compressor', 'bay', 'left', -2.3], ['bench', 'bay', 'right', 0.6], ['oildrum', 4.15, 2.5, 0], ['oildrum', 4.12, 3.22, 0.5],
    ],
    hung: [['clock', 'shop', 'back', -0.55, 2.2], ['aircon', 'shop', 'left', 0.0, 2.45], ['rear', 'bay', 'back', 2.4, 0], ['paper', 'toilet', 'left', -3.2, 0.72], ['tools', 'bay', 'right', 0.6, 1.45], ['extinguisher', 'bay', 'left', 1.4, 0.9], ['poster', 'shop', 'right', -0.9, 1.6, { words: '灯油あり', tone: [0.08, 0.2, 0.42] }], ['tally', 'store room', 'right', -2.5, 1.45]],
  }),
  // the radio station: the room it speaks from, the sets behind it, the map of the island
  station: house('signal', 'radio station', { flat: true, paper: [1.0, 1.02, 0.98], tile: [0.9, 0.96, 0.98], dado: [0.34, 0.42, 0.42], wood: [0.62, 0.46, 0.34], high: 2.5 }, {
    rooms: [['control room', -5.05, -0.3, 0.4, 3.25, 'studio'], ['equipment', -5.05, -3.25, -0.5, -0.3, 'work'], ['lounge', 0.4, -1.1, 5.05, 3.25, 'shop'], ['kitchen', -0.5, -3.25, 2.65, -1.1, 'kitchen'], ['toilet', 2.65, -3.25, 5.05, -1.1, 'loo']],
    ways: [[0.4, 1.2, 0.9, 'glass', { side: -1 }], [-1.6, -0.3, 0.85, 'slide', { side: -1 }], [1.6, -1.1, 0.9, 'noren'], [3.4, -1.1, 0.75, 'slide', { side: 1 }]],
    things: [
      ['console', 'control room', 'front', -2.35, { off: 0.05 }], ['chair', -2.35, 1.85, 0], ['radio', 'control room', 'left', 0.55, { lead: false }], ['swivel', -3.95, 0.55, T], ['barfire', 'control room', 'back', -3.3, { off: 0.03 }], ['records', 'control room', 'right', 2.35],
      ['rack19', 'equipment', 'left', -0.75], ['rack19', 'equipment', 'left', -1.45], ['rack19', 'equipment', 'left', -2.15], ['rack19', 'equipment', 'left', -2.85], ['batteries', 'equipment', 'back', -3.3], ['lockers', 'equipment', 'right', -2.4], ['officedesk', 'equipment', 'back', -1.9],
      ['lowtable', 3.85, 2.2, T], ['seats', 'lounge', 'right', 2.2], ['plant', 4.75, -0.75, 0], ['roomfir', 4.58, 0.3, 0], ['magstand', 'lounge', 'back', 2.6], ['lockbox', 'lounge', 'left', -0.55],
      ['sinklet', 'kitchen', 'back', 1.4], ['icebox', 'kitchen', 'left', -2.7], ['toilet', 'toilet', 'back', 3.2], ['washstand', 'toilet', 'back', 4.1],
    ],
    hung: [['islandmap', 'lounge', 'front', 1.05, 1.55], ['aircon', 'lounge', 'right', 0.5, 2.3], ['clock', 'control room', 'right', 2.35, 2.05, { tone: [0.6, 0.62, 0.64] }], ['onair', 'control room', 'back', -1.6, 2.22], ['poster', 'lounge', 'back', 0.85, 1.6, { words: '深夜放送', tone: [0.12, 0.08, 0.26] }], ['paper', 'toilet', 'left', -2.7, 0.72]],
  }),
};

// ---- the camp's bath house: the men's side on the left, the women's on the right ----

const washers = (name, spots) => ({ things: spots.map(([side, u]) => ['washplace', name, side, u]), hung: spots.map(([side, u]) => ['washtaps', name, side, u, 0.72]) });
const PUBLIC_BATH = {
  bathhouse: house('sento', 'bath house', { flat: true, high: 3.0, paper: [1.14, 1.08, 0.92], tile: [0.84, 1.04, 1.08], dado: [0.64, 0.44, 0.28], wood: [0.8, 0.56, 0.36] }, and({
    rooms: [
      ['entrance', -1.3, 2.45, 1.3, 4.15, 'entry', { high: 2.6 }], ['front hall', -1.3, 0.95, 1.3, 2.45, 'hall', { high: 2.6 }], ['men’s toilet', -1.3, -0.35, 0, 0.95, 'loo', { high: 2.6 }], ['women’s toilet', 0, -0.35, 1.3, 0.95, 'loo', { high: 2.6 }],
      ['men’s changing room', -5.25, -0.35, -1.3, 4.15, 'changing'], ['women’s changing room', 1.3, -0.35, 5.25, 4.15, 'changing'], ['men’s bath', -5.25, -4.15, 0, -0.35, 'baths'], ['women’s bath', 0, -4.15, 5.25, -0.35, 'baths'],
    ],
    ways: [[0, 2.45, 2.4, 'step'], [-1.3, 1.95, 0.85, 'noren', { text: '男', tone: [0.08, 0.16, 0.42] }], [1.3, 1.95, 0.85, 'noren', { text: '女', tone: [0.5, 0.08, 0.07] }], [-1.3, 0.42, 0.75, 'slide', { side: 1 }], [1.3, 0.42, 0.75, 'slide', { side: 1 }], [-3.2, -0.35, 1.0, 'glass', { side: -1 }], [3.2, -0.35, 1.0, 'glass', { side: 1 }]],
    things: [
      ['lockbox', 'entrance', 'left', 3.35], ['lockbox', 'entrance', 'right', 3.35], ['umbrellas', 1.0, 3.98, 0], ['bandai', 'front hall', 'back', 0, { fir: [-0.62, 1.046, -0.16] }],
      ['toilet', 'men’s toilet', 'back', -0.34], ['toilet', 'women’s toilet', 'back', 0.34],
      ['basketshelf', 'men’s changing room', 'left', 0.6], ['longbench', -3.3, 1.75, T], ['washstand', 'men’s changing room', 'front', -4.86], ['washstand', 'men’s changing room', 'front', -2.6], ['drinkfridge', 'men’s changing room', 'right', 3.45], ['scales', 'men’s changing room', 'back', -4.55], ['carbon', 'men’s changing room', 'front', -3.73], ['kneader', -4.45, 2.35, T],
      ['basketshelf', 'women’s changing room', 'right', 0.6], ['basketshelf', 'women’s changing room', 'right', 2.2], ['longbench', 3.2, 1.75, T], ['washstand', 'women’s changing room', 'front', 4.86], ['washstand', 'women’s changing room', 'front', 2.6], ['plant', 1.62, 3.8, 0], ['scales', 'women’s changing room', 'back', 4.5], ['panelheat', 'women’s changing room', 'front', 3.73, { tone: [1.1, 0.96, 0.9] }], ['armchair', 1.95, 2.95, T, { cloth: [0.5, 0.24, 0.2] }],
      ['pool', 'men’s bath', 'back', -3.1], ['pool', 'women’s bath', 'back', 3.1],
    ],
    hung: [
      ['mural', 'men’s bath', 'back', -2.62, 1.5, { side: 1 }], ['mural', 'women’s bath', 'back', 2.62, 1.5, { side: -1 }], ['paper', 'men’s toilet', 'right', 0.02, 0.72], ['paper', 'women’s toilet', 'left', 0.02, 0.72],
      ['clock', 'men’s changing room', 'back', -2.1, 2.3], ['clock', 'women’s changing room', 'back', 2.1, 2.3], ['towels', 'men’s changing room', 'back', -2.1, 1.35], ['towels', 'women’s changing room', 'back', 2.1, 1.35], ['calendar', 'men’s changing room', 'right', 2.75, 1.6], ['calendar', 'women’s changing room', 'left', 1.2, 1.6], ['picture', 'front hall', 'back', 0, 1.8, { w: 0.9, h: 0.5 }],
    ],
  }, washers('men’s bath', [['left', -0.85], ['left', -1.65], ['right', -0.85], ['right', -1.65], ['front', -1.6]]), washers('women’s bath', [['right', -0.85], ['right', -1.65], ['left', -0.85], ['left', -1.65], ['front', 1.6]]))),
};

export const HOUSES_IN = { ...COTTAGES, ...TALLS, ...PUBLIC, ...ROWS, ...ROADSIDE, ...PUBLIC_BATH };
