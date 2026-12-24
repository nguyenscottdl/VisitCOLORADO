// VisitCOLORADO hub: the six places, the highways and the map projection

// The map's data area: the whole state plus a rim
export const REGION = { lat0: 36.8, lat1: 41.2, lon0: -109.3, lon1: -101.8 };

/* Colorado's border (a lat/lon rectangle), drawn dotted. */
export const STATE = { lat0: 37, lat1: 41, lon0: -109.05, lon1: -102.05 };

// The six sites, at their real positions
export const PLACES = [
  {
    id: 'rocky', name: 'Rocky Mountains', href: 'RockyMountains.html', lat: 40.255, lon: -105.615, code: 'VC—01', side: 'l', vert: 'm',
    line: 'Field guide: live conditions, trail news, routes and a walk-through in 3D.',
  },
  {
    id: 'denver', name: 'Denver', href: 'Denver.html', lat: 39.739, lon: -104.99, code: 'VC—02', side: 'r', vert: 'u',
    line: 'The Mile High City in blocks: places, weather and air, traffic, news.',
  },
  {
    id: 'springs', name: 'Colorado Springs', href: 'ColoradoSprings.html', lat: 38.834, lon: -104.821, code: 'VC—03', side: 'r', vert: 'd',
    line: 'A South Park episode picker and watch tracker.',
  },
  {
    id: 'pikes', name: 'Pikes Peak', href: 'PikesPeak.html', lat: 38.841, lon: -105.044, code: 'VC—04', side: 'l', vert: 'u',
    line: "Racing on America's Mountain since 1916, and a drive up the highway.",
  },
  {
    id: 'aspen', name: 'Aspen', href: 'Aspen.html', lat: 39.191, lon: -106.818, code: 'VC—05', side: 'l', vert: 'm',
    line: 'An opera house for records: a vinyl library and the Maroon Bells.',
  },
  {
    id: 'redrocks', name: 'Red Rocks', href: 'RedRocks.html', lat: 39.665, lon: -105.206, code: 'VC—06', side: 'l', vert: 'd',
    line: 'An amphitheatre between two red rocks: the geology, the history and a night out.',
  },
];

// Interstates as polylines through real towns
export const HIGHWAYS = [
  {
    id: 'I-25',
    pts: [
      [40.998, -104.98], [40.7, -105.0], [40.585, -105.084], [40.4, -104.99], [40.1, -104.98],
      [39.739, -104.99], [39.55, -104.88], [39.372, -104.856], [39.1, -104.86], [38.834, -104.821],
      [38.55, -104.68], [38.254, -104.609], [37.95, -104.8], [37.62, -104.78], [37.17, -104.51], [36.99, -104.47],
    ],
  },
  {
    id: 'I-70',
    pts: [
      [39.3, -102.05], [39.3, -102.27], [39.26, -103.69], [39.75, -104.43], [39.74, -104.82], [39.739, -104.99],
      [39.756, -105.221], [39.743, -105.513], [39.71, -105.7], [39.68, -105.92], [39.63, -106.072],
      [39.64, -106.374], [39.65, -106.83], [39.64, -107.07], [39.55, -107.325], [39.53, -107.78],
      [39.45, -108.05], [39.09, -108.55], [39.16, -109.05],
    ],
  },
];

export const KM_LAT = 111.13;
export const kmPerLon = (lat) => 111.32 * Math.cos((lat * Math.PI) / 180);

const box = (() => {
  let la0 = 90, la1 = -90, lo0 = 180, lo1 = -180;
  for (const p of PLACES) {
    la0 = Math.min(la0, p.lat); la1 = Math.max(la1, p.lat);
    lo0 = Math.min(lo0, p.lon); lo1 = Math.max(lo1, p.lon);
  }
  return { la0, la1, lo0, lo1 };
})();

const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(Math.max(v, lo), hi));

// An equirectangular view of W×H px
export function makeView(W, H, { margin = 0.12 } = {}) {
  const midLat = (box.la0 + box.la1) / 2;
  const kmLon = kmPerLon(midLat);
  const placesW = (box.lo1 - box.lo0) * kmLon;
  const placesH = (box.la1 - box.la0) * KM_LAT;
  const fit = Math.min(((1 - 2 * margin) * W) / placesW, ((1 - 2 * margin) * H) / placesH);
  const cover = Math.max(W / ((REGION.lon1 - REGION.lon0) * kmLon), H / ((REGION.lat1 - REGION.lat0) * KM_LAT)) * 1.0005;
  const s = Math.max(fit, cover);

  const hx = W / 2 / s / kmLon;
  const hy = H / 2 / s / KM_LAT;
  const cLon = clamp((box.lo0 + box.lo1) / 2, REGION.lon0 + hx, REGION.lon1 - hx);
  const cLat = clamp((box.la0 + box.la1) / 2, REGION.lat0 + hy, REGION.lat1 - hy);
  const kx = kmLon * s;
  const ky = KM_LAT * s;

  return {
    W, H, pxPerKm: s, kmLon, cLat, cLon,
    x: (lon) => W / 2 + (lon - cLon) * kx,
    y: (lat) => H / 2 - (lat - cLat) * ky,
    lon: (x) => cLon + (x - W / 2) / kx,
    lat: (y) => cLat - (y - H / 2) / ky,
  };
}
