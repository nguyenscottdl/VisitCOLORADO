// The flats of the house by the Stacks that you can go into: two kinds of plan, one of them also the other way round, each lived in by somebody else

import { and, house } from './houseplans.js';

const T = Math.PI / 2;
const RED = { cloth: [0.62, 0.22, 0.18] };
const BLUE = { cloth: [0.24, 0.32, 0.5] };
const DUN = { cloth: [0.42, 0.34, 0.24] };
const SEA = { cloth: [0.2, 0.36, 0.36] };
const PINE = { cloth: [0.26, 0.34, 0.2] };

// a flat for a family: the living room and a mat room by the balcony, a bedroom by the corridor, the toilet and the bath on the other side of the hall
const wide = ({ living = 'room', mats = 'mats', bed = 'room', liveIn = {}, bedIn = {} } = {}) => ({
  rooms: [
    ['entrance', -0.75, 2.1, 0.55, 3.1, 'entry'], ['hall', -0.75, 0.4, 0.55, 2.1, 'hall'], ['bedroom', -3.5, 0.4, -0.75, 3.1, bed, bedIn],
    ['wash room', 0.55, 1.35, 1.93, 3.1, 'wash'], ['bath', 1.93, 1.35, 3.5, 3.1, 'bath'], ['toilet', 0.55, 0.4, 2.1, 1.35, 'loo'], ['kitchen', 2.1, 0.4, 3.5, 1.35, 'kitchen'],
    ['living room', -0.35, -3.1, 3.5, 0.4, living, liveIn], ['mat room', -3.5, -3.1, -0.35, 0.4, mats],
  ],
  ways: [
    [-0.1, 2.1, 1.2, 'step'], [-0.75, 1.3, 0.8, 'slide', { side: 1 }], [0.55, 1.72, 0.7, 'slide', { side: 1 }], [0.55, 0.87, 0.7, 'bath'], [1.93, 2.25, 0.74, 'bath'],
    [0.08, 0.4, 0.78, 'glass', { side: 1 }], [2.8, 0.4, 1.28, 'whole'], [-0.35, -1.35, 1.7, 'fusuma', { side: 0 }],
  ],
  things: [
    ['toilet', 'toilet', 'right', 0.87], ['bathtub', 'bath', 'right', 2.4], ['washplace', 'bath', 'back', 2.34], ['washer', 'wash room', 'front', 0.92], ['basket', 'wash room', 'back', 1.56], ['washstand', 'wash room', 'front', 1.54],
    ['icebox', 'kitchen', 'right', 0.9],
  ],
  hung: [['paper', 'toilet', 'back', 1.55, 0.72], ['shower', 'bath', 'back', 2.34, 1.3], ['towels', 'wash room', 'left', 2.62, 1.35], ['breakers', 'entrance', 'left', 2.72, 2.2]],
});
const step = (more = {}) => ({ things: [['getabako', 'entrance', 'left', 2.6, more]], hung: [['coats', 'entrance', 'right', 2.76, 1.75, { tones: more.coats }]] });

// one room and a kitchen for somebody alone, the bath and the toilet in one
const small = ({ main = 'room', mainIn = {} } = {}) => ({
  rooms: [
    ['entrance', -0.35, 1.75, 0.85, 2.65, 'entry'], ['hall', -0.35, 0.25, 0.85, 1.75, 'hall'], ['kitchen', -2.25, 0.25, -0.35, 2.65, 'kitchen'], ['bath', 0.85, 0.25, 2.25, 2.65, 'unit'], ['living room', -2.25, -2.65, 2.25, 0.25, main, mainIn],
  ],
  ways: [[0.25, 1.75, 1.1, 'step'], [-0.35, 1.0, 0.8, 'open'], [0.85, 1.0, 0.7, 'bath'], [0.25, 0.25, 0.78, 'glass', { side: -1 }]],
  things: [['bathtub', 'bath', 'front', 1.57], ['toilet', 'bath', 'back', 1.95], ['sinklet', 'kitchen', 'front', -1.6], ['icebox', 'kitchen', 'left', 1.5], ['washer', 'kitchen', 'left', 0.66], ['umbrellas', 'entrance', 'left', 2.46]],
  hung: [['shower', 'bath', 'right', 2.2, 1.35], ['paper', 'bath', 'right', 0.74, 0.72], ['breakers', 'entrance', 'right', 2.2, 2.2], ['towels', 'kitchen', 'back', -0.86, 1.35]],
});

// the same plan seen in a mirror
const LEFT = { left: 'right', right: 'left' };
const turned = (list) => list.map(([what, a, b, c, ...more]) => {
  if (typeof a !== 'string') return [what, -a, b, -c, ...more];
  return LEFT[b] ? [what, a, LEFT[b], c, ...more] : [what, a, b, -c, ...more];
});
const mirrored = ({ rooms, ways, things = [], hung = [] }) => ({
  rooms: rooms.map(([name, x0, z0, x1, z1, ...more]) => [name, -x1, z0, -x0, z1, ...more]),
  // a door slides the other way only where its wall runs across the flat
  ways: ways.map(([x, z, w, kind, o]) => [-x, z, w, kind, ...(o || kind === 'slide' ? [{ ...o, side: (rooms.some(([, x0, z0, x1, z1]) => x > x0 && x < x1 && (Math.abs(z0 - z) < 0.02 || Math.abs(z1 - z) < 0.02)) ? -1 : 1) * (o?.side ?? 1) }] : [])]),
  things: turned(things), hung: turned(hung),
});
// a flat, the other way round where its front is
const flat = (of, name, look, ...plans) => { const all = and(...plans); return house(of, name, look, of === 'flatr' ? mirrored(all) : all); };

export const FLATS_IN = {
  // two children, their drawings on the wall
  flatfamily: flat('flatr', 'flat', { paper: [1.12, 1.06, 0.92], tile: [1.02, 1.08, 1.08] }, wide(), step({ coats: [[0.7, 0.4, 0.2], [0.3, 0.44, 0.6]] }), {
    things: [
      ['sink', 'living room', 'right', -0.72, { tone: [1.02, 0.94, 0.74] }], ['table', 1.0, -1.9, 0, { cloth: [0.62, 0.34, 0.26] }], ['zabuton', 1.0, -0.98, 0.1, RED], ['zabuton', 2.02, -1.95, T, BLUE], ['tvset', 'living room', 'right', -2.5], ['roomfir', 2.5, -2.62, 0], ['cupboard', 'living room', 'front', 1.45],
      ['closet', 'mat room', 'front', -2.55, { stripe: [0.36, 0.44, 0.6] }], ['double', -2.5, -1.75, 0, { cloth: [0.44, 0.5, 0.66] }], ['oilfins', 'mat room', 'back', -0.8],
      ['bunk', -2.92, 1.56, 0], ['studydesk', 'bedroom', 'front', -1.62, { on: true, pc: false }], ['swivel', -1.6, 2.1, 0.3], ['cubes', 'bedroom', 'back', -1.55],
    ],
    hung: [['aircon', 'living room', 'left', 0.05, 2.2], ['clock', 'living room', 'right', -2.5, 1.95], ['drawings', 'living room', 'front', 1.45, 2.12], ['drawings', 'bedroom', 'right', 2.5, 1.35], ['calendar', 'hall', 'left', 0.66, 1.5], ['poster', 'bedroom', 'back', -1.55, 1.55, { words: '星の列車', tone: [0.1, 0.1, 0.3] }]],
  }),
  // somebody's grandmother, who has sewn here for forty years
  flatgran: flat('flat', 'flat', { paper: [1.02, 1.0, 0.84], tile: [0.9, 1.02, 0.86], mats: [0.14, 0.24, 0.12] }, wide({ bed: 'mats' }), step({ tone: [0.72, 0.46, 0.3], coats: [[0.44, 0.3, 0.42]] }), {
    things: [
      ['sink', 'living room', 'right', -0.72, { tone: [0.7, 0.88, 0.66] }], ['table', 0.95, -1.8, 0, { cloth: [0.36, 0.46, 0.3], fir: [0.34, 0.374, -0.26] }], ['zabuton', 0.95, -0.88, 0.05, { cloth: [0.5, 0.2, 0.3] }], ['tvset', 'living room', 'right', -2.5, { on: false }], ['cupboard', 'living room', 'front', 1.45], ['plant', 2.3, -2.86, 0],
      ['altarcase', 'mat room', 'front', -2.9], ['chest', 'mat room', 'front', -1.8], ['bed', -2.4, -1.9, 0, { cloth: [0.62, 0.34, 0.4] }], ['twobar', 'mat room', 'left', -0.55, { tone: [0.86, 0.62, 0.42] }],
      ['sewing', 'bedroom', 'back', -2.0], ['closet', 'bedroom', 'left', 2.0, { stripe: [0.4, 0.5, 0.34] }], ['zabuton', -1.9, 1.5, 0, DUN], ['boxes', 'bedroom', 'front', -1.25],
    ],
    hung: [['aircon', 'living room', 'left', 0.05, 2.2], ['clock', 'living room', 'front', 1.45, 2.14], ['calendar', 'hall', 'left', 0.66, 1.5], ['scroll', 'mat room', 'left', -1.75, 1.3, { words: '福寿' }], ['picture', 'bedroom', 'right', 2.6, 1.55]],
  }),
  // a student
  flatstudent: flat('single', 'flat', { paper: [1.1, 1.08, 1.0], tile: [0.96, 1.02, 1.08], wood: [0.9, 0.66, 0.44] }, small(), {
    things: [['westbed', -1.7, -1.55, 0, { cloth: [0.3, 0.44, 0.52] }], ['studydesk', 'living room', 'back', 0.95, { on: true, fir: [0.45, 0.725, 0.0, { high: 0.3 }] }], ['swivel', 0.9, -1.62, 0.4], ['bookcase', 'living room', 'right', -0.85], ['cubes', 'living room', 'right', -1.95], ['zabuton', 0.1, -0.9, 0.3, RED], ['tvstool', 'living room', 'front', 1.75], ['boxes', 'living room', 'front', -1.2]],
    hung: [['poster', 'living room', 'left', -1.2, 1.6, { words: '北の空' }], ['poster', 'living room', 'left', -0.3, 1.5, { words: '冬の湖', tone: [0.08, 0.26, 0.32] }], ['clock', 'living room', 'right', -1.95, 1.9], ['guitar', 'living room', 'left', -2.2, 1.4], ['calendar', 'hall', 'right', 0.5, 1.5]],
  }),
  // a teacher of the piano; the neighbours asked for soft walls
  flatmusic: flat('flat', 'flat', { paper: [1.08, 1.0, 0.94], tile: [1.06, 0.98, 0.96], wood: [0.62, 0.42, 0.3], dado: [0.36, 0.26, 0.3] }, wide({ bed: 'studio' }), step({ tone: [0.5, 0.34, 0.26], coats: [[0.16, 0.14, 0.2], [0.5, 0.42, 0.3]] }), {
    things: [
      ['sink', 'living room', 'right', -0.72, { tone: [0.86, 0.8, 0.74] }], ['sofa', 1.35, -2.55, Math.PI, { cloth: [0.4, 0.2, 0.26] }], ['lowtable', 1.35, -1.5, 0], ['floorlamp', 2.75, -2.7, 0], ['records', 'living room', 'front', 1.4], ['plant', 3.2, -2.1, 0],
      ['closet', 'mat room', 'front', -2.55], ['bed', -2.4, -1.8, 0, { cloth: [0.42, 0.34, 0.5] }], ['stand', -1.3, -2.6, 0, { lamp: true }],
      ['piano', 'bedroom', 'left', 1.6, { fir: [0.5, 1.215, -0.12, { high: 0.42, colours: ['fairygold'] }] }], ['stool', -2.35, 1.6, 0], ['bookcase', 'bedroom', 'back', -1.55], ['chair', -1.2, 2.6, -2.4],
    ],
    hung: [['aircon', 'living room', 'left', 0.05, 2.2], ['clock', 'living room', 'right', -2.4, 1.9], ['picture', 'living room', 'front', 1.4, 1.85], ['guitar', 'bedroom', 'right', 2.5, 1.45], ['calendar', 'hall', 'left', 0.66, 1.5]],
  }),
  // a night porter at the hotel, asleep by day
  flatnight: flat('single', 'flat', { paper: [0.98, 0.94, 0.86], tile: [0.88, 0.9, 0.86], mats: [0.12, 0.14, 0.24] }, small({ main: 'mats' }), {
    things: [['bed', -1.45, -1.5, 0, { cloth: [0.2, 0.24, 0.34] }], ['tvstool', 'living room', 'right', -1.7], ['lowtable', 0.55, -1.7, T, { fir: [-0.42, 0.36, -0.12, { high: 0.3 }] }], ['zabuton', -0.25, -1.75, T, DUN], ['wardrobe', 'living room', 'front', -1.65], ['bowl', 'living room', 'right', -0.5], ['stool', 'living room', 'front', 1.6]],
    hung: [['coats', 'living room', 'left', -0.32, 1.75, { tones: [[0.1, 0.12, 0.3], [0.1, 0.12, 0.3]] }], ['clock', 'living room', 'left', -1.5, 1.9], ['calendar', 'hall', 'right', 0.5, 1.5]],
  }),
  // half packed; the lorry never came
  flatmoving: flat('flatr', 'flat', { paper: [1.04, 0.98, 0.9], tile: [1.02, 0.94, 0.88], mats: [0.12, 0.14, 0.24] }, wide(), {
    things: [
      ['umbrellas', 'entrance', 'left', 2.36], ['sink', 'living room', 'right', -0.72, { tone: [0.94, 0.84, 0.76] }], ['boxes', 0.6, -2.55, 0.2], ['boxes', 0.55, -1.7, -0.1], ['boxes', 1.7, -1.35, 0.3], ['sheeted', 'living room', 'back', 2.6], ['cupboard', 'living room', 'front', 1.45],
      ['closet', 'mat room', 'front', -2.55, { stripe: [0.36, 0.44, 0.6] }], ['boxes', -2.9, -2.5, 0.1], ['boxes', -2.95, -1.7, -0.06], ['zabuton', -1.6, -1.5, 0.4, BLUE], ['carbon', -1.4, -2.7, 0],
      ['boxes', 'bedroom', 'left', 1.1], ['boxes', 'bedroom', 'left', 2.12], ['wardrobe', 'bedroom', 'back', -1.6], ['roomfir', -1.44, 2.62, 0.3, { high: 1.2, gifts: 0, chain: false, wadding: false }],
    ],
    hung: [['calendar', 'living room', 'left', 0.05, 1.5], ['clock', 'living room', 'front', 1.45, 2.14]],
  }),
  // taken over by those who watch the monolith by turns
  flatwatch: flat('flat', 'flat', { paper: [0.96, 0.98, 0.92], tile: [0.9, 0.94, 0.92], dado: [0.3, 0.34, 0.26] }, wide({ living: 'office', bed: 'office' }), {
    things: [
      ['umbrellas', 'entrance', 'left', 2.36], ['sink', 'living room', 'right', -0.72, { tone: [0.8, 0.82, 0.74] }], ['scope', 2.6, -2.72, 0.4], ['studydesk', 'living room', 'back', 1.2, { on: true }], ['swivel', 1.2, -2.0, 0.5], ['rack19', 'living room', 'front', 1.3],
      ['bunk', -2.9, -2.0, 0], ['bed', -1.55, -2.0, 0, PINE], ['chest', 'mat room', 'front', -2.7], ['bags', -1.4, 0.0, 0.1],
      ['studydesk', 'bedroom', 'left', 1.8, { on: true, fir: [0.45, 0.725, 0.0, { high: 0.28, colours: ['fairyred'] }] }], ['chair', -2.5, 1.8, T], ['batteries', 'bedroom', 'back', -1.6], ['files', 'bedroom', 'front', -1.32],
    ],
    hung: [['islandmap', 'bedroom', 'right', 2.55, 1.5], ['clock', 'living room', 'left', 0.05, 1.9], ['calendar', 'hall', 'left', 0.66, 1.5]],
  }),
  // two brothers who draw comics by night, and hand them in late
  flatcomics: flat('single', 'flat', { paper: [1.06, 1.02, 0.92], tile: [1.0, 0.98, 0.94], wood: [0.74, 0.52, 0.36] }, small(), {
    things: [['studydesk', 'living room', 'back', 0.95, { on: true, pc: false }], ['swivel', 0.95, -1.62, 0.2], ['studydesk', 'living room', 'back', -0.55, { on: true, pc: false, fir: [-0.44, 0.725, -0.2] }], ['swivel', -0.55, -1.62, -0.3], ['bookcase', 'living room', 'left', -1.75], ['bookcase', 'living room', 'right', -1.72], ['bookcase', 'living room', 'right', -0.42], ['bed', -1.1, -0.36, T, SEA]],
    hung: [['poster', 'living room', 'front', -1.4, 1.6, { words: '雪まつり' }], ['clock', 'living room', 'right', -1.07, 2.0], ['calendar', 'hall', 'right', 0.5, 1.5]],
  }),
  // just married, everything new
  flatnew: flat('flat', 'flat', { paper: [1.18, 1.16, 1.1], tile: [1.14, 1.14, 1.12], wood: [0.96, 0.7, 0.48] }, wide({ mats: 'room' }), step({ tone: [1.1, 0.96, 0.76], coats: [[0.6, 0.5, 0.36], [0.3, 0.34, 0.4]] }), {
    things: [
      ['sink', 'living room', 'right', -0.72, { tone: [1.14, 1.12, 1.04] }], ['diner', 1.35, -1.0, 0, { laid: 2, tone: [1.12, 0.9, 0.62] }], ['seat', 1.05, -1.7, 0, { pad: [0.3, 0.44, 0.46] }], ['seat', 1.65, -0.32, Math.PI, { pad: [0.3, 0.44, 0.46] }], ['cupboard', 'living room', 'front', 1.4, { tone: [1.0, 0.78, 0.54] }], ['plant', 3.2, -2.87, 0], ['cubes', 'living room', 'right', -2.2], ['roomfir', 2.5, -2.64, 0, { high: 1.7, colours: ['fairygold'], chain: false }],
      ['tvset', 'mat room', 'left', -2.0], ['sofa', 'mat room', 'front', -2.3, { cloth: [0.5, 0.46, 0.4] }], ['lowtable', -2.0, -1.45, 0], ['floorlamp', -0.85, -2.75, 0],
      ['double', -2.55, 1.6, 0, { cloth: [0.5, 0.42, 0.44] }], ['stand', -1.3, 0.72, 0, { lamp: true }],
    ],
    hung: [['aircon', 'living room', 'left', 0.05, 2.2], ['clock', 'living room', 'right', -2.2, 1.9, { tone: [1.1, 1.08, 1.0] }], ['picture', 'mat room', 'left', -0.75, 1.6], ['picture', 'bedroom', 'back', -2.55, 1.6], ['calendar', 'hall', 'left', 0.66, 1.5]],
  }),
  // whoever gives the orders up here
  flatchief: flat('flatr', 'flat', { paper: [0.94, 0.96, 0.9], tile: [0.86, 0.9, 0.86], dado: [0.24, 0.3, 0.22], wood: [0.6, 0.42, 0.3] }, wide({ living: 'office', bed: 'office' }), {
    things: [
      ['umbrellas', 'entrance', 'left', 2.36], ['sink', 'living room', 'right', -0.72, { tone: [0.74, 0.76, 0.68] }], ['valleymodel', 1.25, -1.5, 0], ['files', 'living room', 'front', 1.1], ['safe', 'living room', 'right', -2.6], ['banner', 0.0, -2.8, 0],
      ['cot', -2.95, -1.9, 0, { blanket: PINE.cloth }], ['altarcase', 'mat room', 'front', -2.9], ['zabuton', -1.6, -1.6, 0, DUN], ['lowtable', -1.6, -2.4, 0],
      ['officedesk', -2.7, 1.7, T, { fir: [0.44, 0.728, -0.24, { colours: ['fairygold'] }] }], ['swivel', -1.9, 1.7, T], ['rack19', 'bedroom', 'back', -1.1], ['lockers', 'bedroom', 'front', -1.6],
    ],
    hung: [['islandmap', 'living room', 'left', 0.05, 1.5], ['clock', 'living room', 'front', 1.1, 2.1], ['scroll', 'mat room', 'left', -0.5, 1.3, { words: '無一物' }]],
  }),
};
