// VisitCOLORADO hub: the radio's stations

const TRITON = 'https://playerservices.streamtheworld.com/api/livestream-redirect/';
const IHEART = 'https://stream.revma.ihrhls.com/';

export const RATED = 'Nielsen, Nov 2026';

export const STATIONS = [
  {
    id: 'cpr',
    call: 'KCFR',
    name: 'CPR News',
    freq: 90.1,
    format: 'Public radio news',
    rank: 4,
    site: 'https://www.cpr.org/',
    streams: ['https://stream1.cprnetwork.org/cpr1_lo'],
  },
  {
    id: 'kool',
    call: 'KXKL',
    name: 'KOOL 105',
    freq: 105.1,
    format: 'Classic hits',
    rank: 4,
    site: 'https://www.kool105.com/',
    streams: [`${TRITON}KXKLFM.mp3`, `${TRITON}KXKLFMAAC.aac`],
  },
  {
    id: 'kbco',
    call: 'KBCO',
    name: 'KBCO 97.3',
    freq: 97.3,
    format: 'Adult album alternative',
    rank: 7,
    site: 'https://kbco.iheart.com/',
    streams: [`${IHEART}zc2804`],
  },
  {
    id: 'altitude',
    call: 'KKSE',
    name: 'Altitude 92.5',
    freq: 92.5,
    format: 'Sports talk',
    rank: 8,
    site: 'https://www.altitudesportsradio.com/',
    streams: [`${TRITON}KKSEFM.mp3`, `${TRITON}KKSEFMAAC.aac`],
  },
  {
    id: 'koa',
    call: 'KOA',
    name: 'KOA',
    freq: 94.1,
    format: 'News, talk & sports',
    rank: 8,
    site: 'https://koacolorado.iheart.com/',
    streams: [`${IHEART}zc389`],
  },
];

/** Where a frequency sits on the 88–108 MHz dial, 0..1. */
export const dialPos = (freq) => Math.min(1, Math.max(0, (freq - 88) / 20));
