// The floor plans of the station at the end of the line and of the fire watch's storehouse

import { house } from './houseplans.js';

const T = Math.PI / 2;

export const CUSTOMS_IN = {
  // the station: where you wait, the window you buy at, the office of the man who was all of its staff, his room for the night shift
  station9: house('halt', 'station', { flat: true, paper: [1.12, 1.06, 0.92], tile: [0.92, 0.88, 0.8], dado: [0.46, 0.34, 0.26], high: 2.6 }, {
    rooms: [['waiting room', -4.15, -2.45, 1, 2.45, 'shop'], ['office', 1, -0.75, 4.15, 2.45, 'office'], ['toilet', 1, -2.45, 2.35, -0.75, 'loo'], ['duty room', 2.35, -2.45, 4.15, -0.75, 'mats']],
    ways: [[1, 1.92, 0.8, 'slide', { side: -1 }], [1, -1.55, 0.75, 'slide', { side: 1 }], [3.0, -0.75, 0.8, 'fusuma', { side: 1 }]],
    things: [
      ['depotbench', 'waiting room', 'left', 0], ['depotbench', 'waiting room', 'back', -2.3], ['depotbench', -1.9, 0.25, 0, { both: true }], ['vending', 'waiting room', 'back', -0.35], ['twobar', -0.42, 0.25, T, { tone: [0.4, 0.5, 0.42] }], ['magstand', 'waiting room', 'front', -2.2], ['umbrellas', -0.78, 2.22, 0], ['roomfir', -3.71, 2.0, 0, { high: 1.6 }],
      ['clerk', 'office', 'left', 0.42], ['swivel', 2.08, 0.5, -T + 0.2], ['officedesk', 'office', 'right', 1.35], ['swivel', 3.14, 1.35, T - 0.3], ['leverframe', 'office', 'front', 2.35], ['tokenbox', 'office', 'right', 0.05],
      ['toilet', 'toilet', 'back', 1.92], ['washstand', 'toilet', 'front', 1.98], ['closet', 'duty room', 'back', 3.25, { w: 1.6 }],
    ],
    hung: [
      ['ticketwin', 'waiting room', 'right', 0.35, 1.36], ['faretable', 'waiting room', 'back', -0.95 + 0.0, 2.12], ['timetable', 'waiting room', 'left', 1.62, 1.5], ['msgboard', 'waiting room', 'front', -1.12, 1.5], ['clock', 'waiting room', 'right', -0.62, 2.12, { tone: [0.4, 0.24, 0.16], r: 0.2 }], ['poster', 'waiting room', 'left', -1.75, 1.5, { words: '冬の湖', tone: [0.08, 0.26, 0.32] }],
      ['clock', 'office', 'back', 3.75, 2.05], ['calendar', 'office', 'right', 2.2, 1.55], ['keyrules', 'office', 'left', 1.22, 1.55], ['paper', 'toilet', 'left', -2.2, 0.72],
    ],
  }),
  // the storehouse: what the town carries at its feast, and what its firemen wear
  kura: house('kura', 'storehouse', { flat: true, high: 3.3, wood: [0.62, 0.42, 0.3], paper: [1.2, 1.16, 1.06] }, {
    rooms: [['storehouse', -2.25, -2.95, 2.25, 2.95, 'works']],
    ways: [],
    things: [['mikoshi', -0.1, -1.5, 0], ['taiko', 1.35, 0.75, -0.7], ['nagamochi', 'storehouse', 'left', 0.55], ['nagamochi', 'storehouse', 'right', -0.95, { n: 1 }], ['matoi', -1.85, 2.45, 0.4], ['chest', 'storehouse', 'back', -1.65], ['crate', 1.8, 2.5, 0.2]],
    hung: [['hanten', 'storehouse', 'left', -1.45, 1.62], ['kanjiki', 'storehouse', 'left', 1.55, 1.6], ['mino', 'storehouse', 'back', 1.55, 1.7], ['lanternrack', 'storehouse', 'right', 2.05, 1.95], ['extinguisher', 'storehouse', 'front', 0.85, 0.9]],
  }),
};
