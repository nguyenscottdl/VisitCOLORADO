/* Walk mode: what grows where.

   Land cover is read from the elevation data itself, with the route's own
   tree line (tours.json view3d.treeline), the season (<html data-season>),
   slope and aspect:

   - forest between about 1,250 m below the tree line and the tree line;
     north faces stay dense, warm south faces open up into grass and scattered
     pines, flat valley floors are meadows ("parks"), and value noise cuts
     natural openings into the stands;
   - aspen stands in the lower forest (gold in autumn, bare in winter);
   - krummholz and tundra just above the tree line, then talus and rock;
   - cliffs on anything steeper than about 35°;
   - snow from a season-dependent snowline, lower on north faces, patches in
     summer.

   The colour bands match route3d.js (SEASON_TERRAIN), so the walk and the
   orbit view show the same mountain. Colours are sRGB here. */

const DEG = Math.PI / 180;

/* Same colours as route3d.js SEASON_TERRAIN; plus what the walk needs up close.
   The snowline differs in summer and autumn: the orbit view keeps white
   summits from afar, but on foot a July 14er is bare rock with a few
   snowfields on its north faces (the snow patches in flora.js). */
export const SEASON = {
  summer: {
    meadow: [0.55, 0.72, 0.38], forest: [0.16, 0.4, 0.22], tundra: [0.52, 0.62, 0.38], snowShift: 750, treeSnow: 0, aspenGold: 0,
    floor: [0.27, 0.32, 0.19], conifer: [0.15, 0.36, 0.2], aspen: [[0.42, 0.62, 0.26], [0.36, 0.58, 0.24]],
    willow: [0.45, 0.56, 0.3], path: [0.62, 0.53, 0.4], road: [0.38, 0.39, 0.4], water: [0.16, 0.44, 0.62], frozen: false,
    flowers: [[0.56, 0.5, 0.92], [0.88, 0.26, 0.22], [0.96, 0.82, 0.22], [0.95, 0.95, 0.95]], flowerAmt: 0.7, grassAmt: 1,
  },
  spring: {
    meadow: [0.68, 0.82, 0.5], forest: [0.2, 0.44, 0.26], tundra: [0.6, 0.6, 0.46], snowShift: -500, treeSnow: 0, aspenGold: 0,
    floor: [0.32, 0.37, 0.22], conifer: [0.19, 0.42, 0.24], aspen: [[0.62, 0.8, 0.4], [0.7, 0.85, 0.46]],
    willow: [0.52, 0.66, 0.36], path: [0.5, 0.42, 0.33], road: [0.38, 0.39, 0.4], water: [0.2, 0.48, 0.62], frozen: false,
    flowers: [[0.92, 0.46, 0.66], [0.97, 0.96, 0.94], [0.95, 0.8, 0.3]], flowerAmt: 0.55, grassAmt: 0.9,
  },
  autumn: {
    meadow: [0.8, 0.64, 0.34], forest: [0.22, 0.38, 0.22], tundra: [0.68, 0.5, 0.34], snowShift: 380, treeSnow: 0, aspenGold: 0.55,
    floor: [0.42, 0.33, 0.2], conifer: [0.19, 0.34, 0.2], aspen: [[0.93, 0.66, 0.15], [0.96, 0.5, 0.12], [0.9, 0.76, 0.2]],
    willow: [0.76, 0.54, 0.24], path: [0.6, 0.48, 0.36], road: [0.38, 0.39, 0.4], water: [0.2, 0.4, 0.5], frozen: false,
    flowers: [[0.6, 0.46, 0.8]], flowerAmt: 0.15, grassAmt: 0.85,
  },
  winter: {
    meadow: [0.93, 0.95, 0.97], forest: [0.13, 0.27, 0.2], tundra: [0.9, 0.93, 0.96], snowShift: -1600, treeSnow: 0.35, aspenGold: 0,
    floor: [0.92, 0.94, 0.97], conifer: [0.14, 0.27, 0.21], aspen: [[0.8, 0.8, 0.78]],
    willow: [0.55, 0.3, 0.24], path: [0.8, 0.83, 0.87], road: [0.62, 0.64, 0.67], water: [0.86, 0.91, 0.95], frozen: true,
    flowers: [], flowerAmt: 0, grassAmt: 0.25,
  },
};

const SNOW = [0.97, 0.98, 0.99];
const GOLD = [0.86, 0.6, 0.16];
// rock colour by range: maroon mudstone, San Juan iron, Pikes Peak granite, Glacier argillite
const ROCK = {
  'maroon-bells': [0.56, 0.39, 0.36],
  'san-juan-skyway': [0.6, 0.43, 0.37],
  'pikes-peak': [0.63, 0.51, 0.45],
  'going-to-the-sun': [0.53, 0.46, 0.43],
};
const GRANITE = [0.55, 0.52, 0.49];

/** Everything the classifier needs for one route in one season. */
export function makeEnv(route, season) {
  const s = SEASON[season] || SEASON.summer;
  return { ...s, season, tree: route.view3d?.treeline ?? 3500, rock: ROCK[route.id] || GRANITE };
}

/* ---------- noise ---------- */

export function hash2(x, z) {
  // the seed keeps (0, 0), where every walk starts, from hashing to 0
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + 0x2545f491) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function vnoise(x, z) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const fx = x - i;
  const fz = z - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j);
  const b = hash2(i + 1, j);
  const c = hash2(i, j + 1);
  const d = hash2(i + 1, j + 1);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

const ss = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix3 = (o, c, k) => {
  o[0] += (c[0] - o[0]) * k;
  o[1] += (c[1] - o[1]) * k;
  o[2] += (c[2] - o[2]) * k;
};

/* ---------- the classifier ---------- */

// land-cover classes, shared with walk-pass.js
// RAIN and FLAKE: falling drops and snowflakes (precip.js), drawn over whatever is behind them
export const CLS = { GUIDE: 1, SNOW: 2, ROCK: 3, MEADOW: 4, FOREST: 5, WATER: 6, SKY: 7, LIGHT: 8, PATH: 9, FLOWER: 10, CLOUD: 11, SIGN: 12, GRASS: 13, RAIN: 14, FLAKE: 15 };

/**
 * Land cover at a point. h: metres above sea level; n*: unit surface normal
 * (+y up, -z north); x/z: local metres (for the noise). Writes into `o`.
 */
export function biome(h, nx, ny, nz, x, z, env, o = {}) {
  const slope = Math.acos(Math.min(1, Math.max(-1, ny))) / DEG;
  // +1 = faces south (the normal leans towards +z), -1 = faces north
  const south = Math.max(-1, Math.min(1, nz / 0.35)) * ss(0.03, 0.15, 1 - ny);
  const T = env.tree + 60 * south; // warm faces hold trees a little higher
  const n1 = vnoise(x / 140, z / 140);
  const n2 = vnoise(x / 37 + 17.3, z / 37 - 5.1);
  const stand = vnoise(x / 220 + 41.7, z / 220 + 3.3);

  let fW = ss(T - 1250, T - 1050, h) * (1 - ss(T - 60, T + 60, h));
  fW *= 1 - 0.6 * Math.max(0, south) * (1 - ss(T - 800, T - 400, h));
  fW *= ss(0.18, 0.36, n1 * 0.75 + n2 * 0.25 + 0.12 * Math.max(0, -south)); // clearings
  // parks: some flat valley floors open up, not every flat spot (most trailheads sit in trees)
  if (h < T - 250) fW *= 1 - 0.75 * (1 - ss(2.5, 5, slope)) * (1 - ss(0.32, 0.5, n1));
  if (slope > 36) fW *= 1 - ss(36, 42, slope);
  const rW = Math.max(ss(T + 160, T + 320, h + (n2 - 0.5) * 120), ss(34, 44, slope));
  const snowAt = T + 380 + env.snowShift - 160 * Math.max(0, -south) + (n1 - 0.5) * 160;
  const snow = ss(snowAt, snowAt + 160, h) * (1 - ss(42, 55, slope));
  const canopySnow = snow * (1 - fW * (1 - env.treeSnow)); // the forest stays dark under snow, frosted at most

  const c = (o.col ||= [0, 0, 0]);
  c[0] = env.meadow[0];
  c[1] = env.meadow[1];
  c[2] = env.meadow[2];
  mix3(c, env.forest, ss(0.35, 0.65, fW));
  const aspen = h < T - 450 && stand > 0.58 ? ss(0.58, 0.7, stand) : 0;
  if (env.aspenGold) mix3(c, GOLD, env.aspenGold * aspen * ss(0.3, 0.6, fW));
  mix3(c, env.tundra, ss(T - 60, T + 60, h));
  mix3(c, env.rock, ss(T + 160, T + 320, h + (n2 - 0.5) * 120));
  const steep = ss(34, 44, slope);
  if (steep > 0) mix3(c, [env.rock[0] * 0.78, env.rock[1] * 0.78, env.rock[2] * 0.78], steep);
  mix3(c, SNOW, canopySnow);
  const shade = 0.93 + 0.14 * n2;
  c[0] *= shade;
  c[1] *= shade;
  c[2] *= shade;

  o.cls = canopySnow > 0.5 ? CLS.SNOW : rW > 0.5 ? CLS.ROCK : fW > 0.5 && slope < 34 ? CLS.FOREST : CLS.MEADOW;
  o.slope = slope;
  o.south = south;
  o.fW = fW;
  o.rW = rW;
  o.snow = snow;
  o.aspen = aspen;
  o.T = T;
  o.n2 = n2;
  // what the flora layer may place here (probabilities, 0..1)
  const open = (1 - rW) * (slope < 34 ? 1 : 0);
  o.conifer = fW * (1 - aspen * 0.85);
  o.aspenTree = fW * aspen * 0.85;
  o.krumm = open * ss(T - 80, T + 20, h) * (1 - ss(T + 120, T + 220, h)) * 0.32;
  o.willow = slope < 5 && h > T - 1000 && h < T + 60 ? 0.07 * (1 - fW) : 0;
  o.pine = fW < 0.3 && h < T - 300 && h > T - 1500 ? 0.05 * open * (0.5 + Math.max(0, south)) : 0; // scattered pines in open montane grass
  // the forest floor is mostly needles: grass thins out under the canopy
  o.grass = open * (1 - Math.max(snow, canopySnow * 0.7)) * env.grassAmt * (h < T + 420 ? 1 : 0.4) * (1 - 0.8 * ss(0.3, 0.8, fW));
  o.flower = o.grass * env.flowerAmt * ss(0.55, 0.75, n2) * (h < T + 300 ? 1 : 0.3);
  o.boulder = Math.min(1, rW * 0.55 + 0.05 + 0.1 * ss(T + 60, T + 200, h)) * (slope < 50 ? 1 : 0.3);
  o.patch = env.snowShift > 0 ? ss(snowAt - 720, snowAt - 320, h) * Math.max(0, -south * 1.4 + 0.2) * (1 - snow) : 0;
  return o;
}
