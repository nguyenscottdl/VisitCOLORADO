/* Colour buckets and palettes for the ASCII scenes: one palette per season ×
   time of day. The scene simulation (sim.js) only picks buckets; the painter
   (field.js) maps buckets to colours, so a palette swap is a repaint, not a
   re-simulation. */

/* Foreground colour buckets */
export const C = {
  NONE: 0, CLOUD: 1, STAR: 2, MOON: 3, SNOW: 4, SNOW_SH: 5, ROCK_FAR: 6, ROCK: 7, ROCK_DK: 8,
  EDGE_FAR: 9, EDGE: 10, FOREST: 11, FOREST_DK: 12, ASPEN: 13, LIME: 14, MEADOW: 15,
  WATER: 16, WATER_LT: 17, MIST: 18, PART: 19, LEAF: 20, WAKE: 21, SUN: 22, LABEL: 23,
  FLOWER: 24, BIRD: 25, BARK: 26, ICE: 27,
};
export const NC = 28;

/* Block (cell background) buckets */
export const B = { NONE: 0, SNOW: 1, FOREST: 2, FOREST_DK: 3, ASPEN: 4, WATER: 5, WAKE: 6, ROCK: 7, FLOWER: 8 };
export const NB = 9;

export const SEASONS = ['autumn', 'winter', 'spring', 'summer'];

const BASE = {
  day: {
    fg: {
      CLOUD: 'rgba(90,104,95,.45)', STAR: 'rgba(19,32,26,.3)', MOON: '#c9b37a', SNOW: '#7f99a5', SNOW_SH: '#4f6b78',
      ROCK_FAR: '#7a897f', ROCK: '#55665b', ROCK_DK: '#2f3d35', EDGE_FAR: '#3b4a41', EDGE: '#13201a',
      FOREST: '#4f8a55', FOREST_DK: '#245a3b', ASPEN: '#c58f17', LIME: '#86a83a', MEADOW: '#7d9a5c',
      WATER: '#3e6f86', WATER_LT: '#86aebf', MIST: 'rgba(90,104,95,.42)', PART: '#6f93a3', LEAF: '#d39a1f',
      WAKE: '#2f9e57', SUN: 'rgba(217,163,37,.6)', LABEL: '#4a5a50', FLOWER: '#8a63c4', BIRD: '#26332b',
      BARK: '#5b4632', ICE: '#9fbccb',
    },
    bg: {
      SNOW: 'rgba(255,255,255,.92)', FOREST: 'rgba(63,122,69,.08)', FOREST_DK: 'rgba(30,77,51,.13)',
      ASPEN: 'rgba(217,163,37,.18)', WATER: 'rgba(62,111,134,.12)', WAKE: 'rgba(255,255,255,.6)',
      ROCK: 'rgba(19,32,26,.05)', FLOWER: 'rgba(138,99,196,.12)',
    },
  },
  night: {
    fg: {
      CLOUD: 'rgba(143,162,148,.32)', STAR: '#e4eee3', MOON: '#eef4f1', SNOW: '#eef4f1', SNOW_SH: '#9fb4bc',
      ROCK_FAR: 'rgba(143,162,148,.5)', ROCK: '#6f8577', ROCK_DK: '#46594d', EDGE_FAR: 'rgba(207,224,195,.55)',
      EDGE: '#cfe0c3', FOREST: '#4e9a5c', FOREST_DK: '#2f6a40', ASPEN: '#e9b949', LIME: '#9cc24a',
      MEADOW: '#4d6b45', WATER: '#4f8fa8', WATER_LT: '#9ccfe0', MIST: 'rgba(143,162,148,.3)', PART: '#ffffff',
      LEAF: '#e9b949', WAKE: '#7fcb8f', SUN: 'rgba(238,244,241,.35)', LABEL: '#8fa294', FLOWER: '#b49cf0',
      BIRD: '#cfe0c3', BARK: '#7a6450', ICE: '#c3dbe6',
    },
    bg: {
      SNOW: 'rgba(238,244,241,.085)', FOREST: 'rgba(127,203,143,.05)', FOREST_DK: 'rgba(127,203,143,.09)',
      ASPEN: 'rgba(233,185,73,.12)', WATER: 'rgba(79,143,168,.13)', WAKE: 'rgba(127,203,143,.18)',
      ROCK: 'rgba(228,238,227,.03)', FLOWER: 'rgba(180,156,240,.1)',
    },
  },
};

/* What each season changes */
const SEASON = {
  autumn: {
    day: {
      fg: {
        CLOUD: 'rgba(111,94,79,.45)', STAR: 'rgba(42,27,16,.3)', SNOW: '#8f99a0', SNOW_SH: '#5f6b72',
        ROCK_FAR: '#8a7d70', ROCK: '#665a4e', ROCK_DK: '#3a2f26', EDGE_FAR: '#4a3d32', EDGE: '#2a1b10',
        FOREST: '#4d7a48', FOREST_DK: '#2a4f33', ASPEN: '#d98a1c', LIME: '#c4471d', MEADOW: '#a8874f',
        WATER: '#3d6a80', MIST: 'rgba(111,94,79,.42)', LEAF: '#d0601c', WAKE: '#c4571d',
        SUN: 'rgba(217,120,37,.6)', LABEL: '#5e4c3d', FLOWER: '#b5462b', BIRD: '#2a1b10',
      },
      bg: { FOREST: 'rgba(77,122,72,.08)', FOREST_DK: 'rgba(42,79,51,.12)', ASPEN: 'rgba(217,138,28,.2)', FLOWER: 'rgba(196,71,29,.12)', ROCK: 'rgba(42,27,16,.05)' },
    },
    night: {
      fg: {
        CLOUD: 'rgba(178,155,133,.3)', STAR: '#f4e7d8', MOON: '#f6eee6', SNOW: '#f6eee6', SNOW_SH: '#b8ab9c',
        ROCK_FAR: 'rgba(178,155,133,.5)', ROCK: '#8a7a6a', ROCK_DK: '#5a4c40', EDGE_FAR: 'rgba(236,217,196,.55)',
        EDGE: '#ecd9c4', FOREST: '#5f8a4f', FOREST_DK: '#3a5a33', ASPEN: '#f2a43c', LIME: '#e0642a',
        MEADOW: '#7a6040', MIST: 'rgba(178,155,133,.3)', LEAF: '#f28a3c', WAKE: '#f2944a',
        SUN: 'rgba(246,238,230,.35)', LABEL: '#b29b85', FLOWER: '#e0642a', BIRD: '#ecd9c4',
      },
      bg: { FOREST: 'rgba(242,148,74,.04)', FOREST_DK: 'rgba(95,138,79,.08)', ASPEN: 'rgba(242,164,60,.14)', WAKE: 'rgba(242,148,74,.18)', ROCK: 'rgba(244,231,216,.03)', FLOWER: 'rgba(224,100,42,.1)' },
    },
  },
  winter: {
    day: {
      fg: {
        CLOUD: 'rgba(88,100,114,.45)', STAR: 'rgba(18,24,33,.3)', MOON: '#b9c4d0', SNOW: '#8ea3b5', SNOW_SH: '#566b80',
        ROCK_FAR: '#8a95a2', ROCK: '#5d6876', ROCK_DK: '#2e3742', EDGE_FAR: '#3d4855', EDGE: '#121821',
        FOREST: '#3f5f55', FOREST_DK: '#22352f', ASPEN: '#8a8f96', LIME: '#b0b6bd', MEADOW: '#9fb0c0',
        WATER: '#4b6c86', WATER_LT: '#a9c2d6', MIST: 'rgba(88,100,114,.42)', PART: '#7e93a8', LEAF: '#9aa7b4',
        WAKE: '#5a7a99', SUN: 'rgba(180,196,214,.7)', LABEL: '#4a5563', FLOWER: '#c9d3de', BIRD: '#1d2530',
        BARK: '#4a4036', ICE: '#9fb6cc',
      },
      bg: {
        SNOW: 'rgba(255,255,255,.95)', FOREST: 'rgba(63,95,85,.07)', FOREST_DK: 'rgba(34,53,47,.12)',
        ASPEN: 'rgba(138,143,150,.1)', WATER: 'rgba(75,108,134,.12)', WAKE: 'rgba(255,255,255,.6)',
        ROCK: 'rgba(18,24,33,.05)', FLOWER: 'rgba(255,255,255,.7)',
      },
    },
    night: {
      fg: {
        CLOUD: 'rgba(151,162,176,.32)', STAR: '#f2f5f9', MOON: '#ffffff', SNOW: '#ffffff', SNOW_SH: '#b4c3d2',
        ROCK_FAR: 'rgba(151,162,176,.5)', ROCK: '#7d8896', ROCK_DK: '#4b5562', EDGE_FAR: 'rgba(232,238,245,.55)',
        EDGE: '#e8eef5', FOREST: '#4f7266', FOREST_DK: '#2e463f', ASPEN: '#9aa3ad', LIME: '#c5ccd4',
        MEADOW: '#8d9bab', WATER: '#5d83a3', WATER_LT: '#b9d3e8', MIST: 'rgba(151,162,176,.3)', LEAF: '#c5ccd4',
        WAKE: '#ffffff', SUN: 'rgba(255,255,255,.4)', LABEL: '#97a2b0', FLOWER: '#e1e8f0', BIRD: '#e8eef5',
        BARK: '#6f6458', ICE: '#d5e3f0',
      },
      bg: {
        SNOW: 'rgba(255,255,255,.12)', FOREST: 'rgba(200,215,230,.04)', FOREST_DK: 'rgba(79,114,102,.08)',
        ASPEN: 'rgba(154,163,173,.08)', WATER: 'rgba(93,131,163,.12)', WAKE: 'rgba(255,255,255,.18)',
        ROCK: 'rgba(242,245,249,.03)', FLOWER: 'rgba(255,255,255,.1)',
      },
    },
  },
  spring: {
    day: {
      fg: {
        FOREST: '#4f9446', FOREST_DK: '#2a6236', ASPEN: '#8fcf5a', LIME: '#b5e07a', MEADOW: '#79b55a',
        WATER: '#3a79a0', WATER_LT: '#8cc3df', LEAF: '#e86fa3', WAKE: '#e05a95', SUN: 'rgba(232,160,190,.6)',
        LABEL: '#4d5f4f', FLOWER: '#e05a95',
      },
      bg: { ASPEN: 'rgba(143,207,90,.16)', FLOWER: 'rgba(228,106,156,.16)', FOREST: 'rgba(79,148,70,.08)', WAKE: 'rgba(255,240,246,.6)' },
    },
    night: {
      fg: {
        EDGE: '#d9ecd0', FOREST: '#5aa85a', FOREST_DK: '#326e3c', ASPEN: '#a5e08a', LIME: '#c7ef9e',
        MEADOW: '#4f7a48', LEAF: '#f49ac0', WAKE: '#f49ac0', LABEL: '#98ab96', FLOWER: '#f49ac0',
      },
      bg: { ASPEN: 'rgba(165,224,138,.1)', FLOWER: 'rgba(244,154,192,.12)', WAKE: 'rgba(244,154,192,.16)' },
    },
  },
  summer: {
    day: {
      fg: {
        FOREST: '#3f8f4a', FOREST_DK: '#1d5e34', ASPEN: '#5aa63c', LIME: '#8cc63f', MEADOW: '#5f9a45',
        WATER: '#1f6fa8', WATER_LT: '#5aa9d6', LEAF: '#7ab648', WAKE: '#2d86c4', LABEL: '#46584c',
        FLOWER: '#6f63c9', PART: '#5a8fb0',
      },
      bg: {
        WATER: 'rgba(31,111,168,.14)', FOREST: 'rgba(46,139,71,.09)', FOREST_DK: 'rgba(23,96,47,.14)',
        ASPEN: 'rgba(90,166,60,.14)', FLOWER: 'rgba(111,99,201,.12)',
      },
    },
    night: {
      fg: {
        FOREST: '#3fae5f', FOREST_DK: '#23733d', ASPEN: '#6fcf6a', LIME: '#a6e05a', MEADOW: '#3f7a45',
        WATER: '#3a98d0', WATER_LT: '#8fd2f5', LEAF: '#6fcf6a', WAKE: '#5bb4ea', LABEL: '#8aa491', FLOWER: '#9d8cf0',
      },
      bg: { WATER: 'rgba(58,152,208,.16)', ASPEN: 'rgba(111,207,106,.1)', WAKE: 'rgba(91,180,234,.18)', FLOWER: 'rgba(157,140,240,.1)' },
    },
  },
};

function build(fgMap, bgMap) {
  const fg = new Array(NC).fill('');
  const bg = new Array(NB).fill('');
  for (const [k, i] of Object.entries(C)) if (i) fg[i] = fgMap[k] || '';
  for (const [k, i] of Object.entries(B)) if (i) bg[i] = bgMap[k] || '';
  return { fg, bg };
}

/* PAL_LIST[index] with index = season * 2 + (night ? 1 : 0) */
export const PAL_LIST = [];
for (const s of SEASONS) {
  for (const t of ['day', 'night']) {
    const o = SEASON[s][t];
    PAL_LIST.push(build({ ...BASE[t].fg, ...o.fg }, { ...BASE[t].bg, ...o.bg }));
  }
}

export const NP = PAL_LIST.length;

export function paletteIndex(season, theme) {
  const si = Math.max(0, SEASONS.indexOf(season));
  return si * 2 + (theme === 'night' ? 1 : 0);
}
