// What stands between the places: the covered bridge, the water tower, rock shelters, stranded cars, power lines, roadside fences and guardrails

import { bridge, bridgeRamp, waterTower, shelter, car, fallen, corduroy, LOGS } from './relics.js';
import { planMains, mainsPole } from './mains.js';
import { fence, guardrail, signboard, mast } from './works.js';
import { busStop, direction, hydrant, jizo, limitSign, mirror, postBox, stoneLantern, stopSign, torii, townSign, warning } from './street.js';
import { planPoles } from './poles.js';
import { SITES, siteSolids } from './sites.js';
import { NAMES } from './kanji.js';
import { fenceWalls } from './fences.js';
import { traffic } from './traffic.js';
import { SIZES, parked, barrier } from './vehicles.js';
import { CABIN, HOMES, MOTEL, STORE } from './homes.js';
import { graveKeep, graveSolids, graveyard } from './graves.js';
import { cabinSolids, loneCabin } from './roadside.js';
import { motel, motelSolids, store, storeSolids } from './stopover.js';
import { yard, yardSolids } from './houses.js';
import { batoKannon, bellTower, BELL_SOLIDS, dosojin, gritBox, hutSolids, iceCamp, ICE_SOLIDS, instrumentScreen, kamakura, KANNON_SOLIDS, koshin, little, vegetableStand } from './customs.js';
import { stage } from './halt.js';
import { shrine, shrineFloor, shrineSolids } from './jinja.js';
import { cityDeck } from './cityfloor.js';
import { LOT, carpark, carparkKeep, carparkSolids } from './carpark.js';

// the covered bridge: its deck over the shore, the foot of the log road up to it, and how far out you can walk, in its own metres
export const BRIDGE = { x: -196, z: 178.5, yaw: Math.PI, deck: 1.15, foot: 12.4, end: -11.6 };
// whether nothing of spots [x, z, r] lies within rad of (x, z), looked up on a grid
function clearOf(spots) {
  const [W, REACH] = [16, 6];
  const key = (i, j) => (i + 4096) * 8192 + j + 4096;
  const grid = new Map();
  for (const s of spots) {
    const r = s[2] + REACH;
    for (let i = Math.floor((s[0] - r) / W); i <= Math.floor((s[0] + r) / W); i++) for (let j = Math.floor((s[1] - r) / W); j <= Math.floor((s[1] + r) / W); j++) { const k = key(i, j); const at = grid.get(k); if (at) at.push(s); else grid.set(k, [s]); }
  }
  const free = (list, x, z, rad) => !list?.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + rad);
  return (x, z, rad = 0) => free(rad > REACH ? spots : grid.get(key(Math.floor(x / W), Math.floor(z / W))), x, z, rad);
}
const plans = new WeakMap();
const local = (it, x, z) => {
  const [dx, dz, c, s] = [x - it.x, z - it.z, Math.cos(it.yaw), Math.sin(it.yaw)];
  return [dx * c - dz * s, dx * s + dz * c];
};
const world = (it, x, z) => [it.x + x * Math.cos(it.yaw) + z * Math.sin(it.yaw), it.z - x * Math.sin(it.yaw) + z * Math.cos(it.yaw)];

// points beside a road, off metres to one side and gap apart, from a to b metres along it (from its far end when negative), clear of places by room metres and of other roads
function beside(land, to, off, gap, a, b, room = 0) {
  const p = land.roads.find((r) => r.to === to)?.points;
  if (!p) return [];
  const out = [];
  const long = p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
  [a, b] = [a, b].map((v) => (v < 0 ? long + v : v));
  let [walked, next] = [0, a];
  for (let i = 1; i < p.length - 1; i++) {
    walked += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (walked < next || walked > b) continue;
    next += gap;
    const [dx, dz] = [p[i + 1][0] - p[i - 1][0], p[i + 1][1] - p[i - 1][1]];
    const l = Math.hypot(dx, dz) || 1;
    const [x, z] = [p[i][0] - (dz / l) * off, p[i][1] + (dx / l) * off];
    if (SITES.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + room)) continue;
    if (land.roads.some((r) => r.points.some(([px, pz]) => Math.hypot(px - x, pz - z) < Math.abs(off) - 1.5))) continue;
    out.push([x, z, Math.atan2(dx, dz)]);
  }
  return out;
}

// a line of points cut wherever one is missing, short bits dropped
function runs(points) {
  const out = [[]];
  for (const p of points) {
    const last = out.at(-1).at(-1);
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) > 6) out.push([]);
    out.at(-1).push(p);
  }
  return out.filter((r) => r.length > 2);
}

// every item with its place and builder, its walls in world metres, and whether a point lies on one
export function planScenery(land) {
  if (!land?.lake || !land.roads?.length || land.size < 2000) return { items: [], solids: [], clear: () => true, logs: () => 0, deck: () => -Infinity };
  if (plans.has(land)) return plans.get(land);
  const items = [];
  const walls = [];
  const put = (id, x, z, yaw, r, build, solid = [], keep = []) => {
    const it = { id, x, z, yaw, r, build, keep: keep.map(([a, b, q]) => [...world({ x, z, yaw }, a, b), q]) };
    items.push(it);
    for (const [a, b, w, d, t = 0, only = null] of solid) {
      const [wx, wz] = world(it, a, b);
      walls.push({ x: wx, z: wz, w, d, yaw: yaw + t, of: id, ...only });
    }
    return it;
  };
  const on = (it) => {
    const h = land.height(it.x, it.z);
    return (a, b) => land.height(...world(it, a, b)) - h;
  };
  const { deck, foot, end } = BRIDGE;
  const shore = land.height(BRIDGE.x, BRIDGE.z);
  // the piers hold you on the ice, the rails and the break up on the deck
  const [onIce, onDeck] = [{ hi: shore + 0.7 }, { lo: shore + 0.7 }];
  const over = put('bridge', BRIDGE.x, BRIDGE.z, BRIDGE.yaw, 40, (f, g) => bridge(f, { deck, foot, g, ice: land.lake.h - shore }), [[-2.6, 1.2, 1.3, 3], [2.6, 1.2, 1.3, 3], [0, 0, 4, 1.4, 0, onIce], [0, -11, 5.6, 1.9, 0, onIce], [0, -24, 5.6, 1.9], [0.7, -28, 5, 5], [-2.45, -6, 0.3, 14], [2.45, -6, 0.3, 14], [0, end - 0.5, 5.2, 0.4, 0, onDeck], [-2.13, 7.2, 0.16, 10.4], [2.13, 7.2, 0.16, 10.4]], [[0, 4, 9], [0, 12, 4]]);
  const up = on(over);
  put('watertower', -106, 108, 0.3, 11, (f, g) => waterTower(f, 'snowed', { g }), Array.from({ length: 6 }, (_, i) => [4.6 * Math.cos((i / 6) * Math.PI * 2), 4.6 * Math.sin((i / 6) * Math.PI * 2), 0.8, 0.8]).concat([[0, 0, 0.9, 0.9]]), [[0, 0, 9]]);
  const rocks = [[-2.6, -1.4, 3, 3.6], [2.7, -1.2, 2.8, 3.2], [0, -3.6, 5, 2.2], [3.9, 0.9, 1.9, 1.7], [-4.1, 0.7, 2.2, 1.9], [5.4, -1.6, 2.8, 2.6], [-5.6, -2, 3, 2.8], [-1.5, 5.4, 7.4, 0.6, 0.35]];
  put('shelter', 40, 25, -2.1, 12, shelter, rocks, [[0, 0, 11]]);
  // the far one's fire has gone out
  put('shelter', 122, -300, 2.2, 12, shelter, rocks, [[0, 0, 11]]).out = true;
  const cars = [[-23.5, 37, 0.4, 'crooked'], [-52, 106, 2.4, 'snowed'], [-65, -65, 0.9, 'normal'], [206, 2, -0.6, 'destroyed'], [96, -470, 0.2, 'snowed']];
  for (const [x, z, t, s] of cars) put('car', x, z, t, 5, (f) => car(f, 0, 0, 0, s, { kind: s === 'normal' ? 'steel' : 'car', tone: s === 'snowed' ? 1.4 : 1 }), [[0, 0, 1.9, 4.6]], [[0, 0, 4]]);
  // things that lie along the slope they stand on
  for (const it of items) it.lies = it.id === 'car';
  // the first two poles of the power lines go in here later
  const held = items.length;
  // fences and rails beside the roads
  const logged = [];
  // one item for each unbroken run of it, so none crosses another road
  const strip = (id, to, off, a, b, build) => runs(beside(land, to, off, 3, a, b)).map((p) => {
    const it = put(id, p[0][0], p[0][1], 0, 60, (f) => build(f, p.map(([x, z]) => local(it, x, z)), on(it)));
    it.keep = p.map(([x, z]) => [x, z, 2]);
    // its snow is part of it
    if (id === 'corduroy') (it.plain = true), logged.push(p);
    return it;
  });
  for (const [to, off, a, b, style, state] of [['camp', -8.5, 40, 74, 'wire', 'crooked'], ['camp', -8.5, 80, 100, 'board', 'snowed'], ['lab', 8.5, 34, 62, 'board', 'crooked'], ['chapel', 9, 60, 96, 'wire', 'normal']]) {
    for (const it of strip('fence', to, off, a, b, (f, p, g) => fence(f, p, style, state, g))) {
      it.fence = [it.keep.map(([x, z]) => local(it, x, z)), style, state];
      for (const [x, z, w, d, yaw] of fenceWalls(it.fence)) walls.push({ x: it.x + x, z: it.z + z, w, d, yaw });
    }
  }
  // a log road over the soft ground by the lake
  strip('corduroy', 'tarn', 0, -82, -48, (f, p, g) => corduroy(f, p, g));
  strip('corduroy', 'row', 0, -78, -50, (f, p, g) => corduroy(f, p, g));
  // whether a house by the road is driven up to at (x, z), so no rail shuts it off
  const drive = ([x, z]) => HOMES.some((h) => {
    const wide = { store: STORE.w, motel: MOTEL.rooms * MOTEL.unit + MOTEL.office, yard: 1.3 * h.r, grounds: 1.3 * h.r }[h.what];
    const [a, b] = local(h, x, z);
    return wide && Math.abs(a) < wide / 2 + 3 && b > 0 && b < 26;
  });
  // the main road: rails on both sides in stretches, and street lamps down it, first on one side and then on the other
  const S4 = ['normal', 'snowed', 'crooked', 'destroyed'];
  const whole = 640;
  const posts = [];
  const railed = [];
  const markers = planPoles(land);
  // whether nothing else on a post stands within q metres of (x, z)
  const apart = (x, z, q) => !markers.some(([a, , b]) => Math.hypot(a - x, b - z) < q) && !posts.some(([a, b]) => Math.hypot(a - x, b - z) < q) && !items.some((it) => ['sign', 'lantern', 'to-lake', 'gateway'].includes(it.id) && Math.hypot(it.x - x, it.z - z) < q);
  // what the road tells you: signs on the left of whoever drives by, mirrors outside its sharp bends, bus stops, post boxes, hydrants, a stone figure for the road
  // no lamp's foot in a yard's fence or in what stands at a place
  const boards = HOMES.flatMap((h) => (h.fences ?? []).flatMap(([, , p]) => p.slice(1).map((q, i) => [p[i], q].map(([a, b]) => [h.x + a * Math.cos(h.yaw) + b * Math.sin(h.yaw), h.z - a * Math.sin(h.yaw) + b * Math.cos(h.yaw)]))));
  const built = siteSolids();
  const fenced = (x, z, near) => boards.some(([p, q]) => { const [dx, dz] = [q[0] - p[0], q[1] - p[1]]; const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z) < near; });
  const footing = (x, z) => !fenced(x, z, 0.7) && !built.some((w) => { const [c, s] = [Math.cos(w.yaw), Math.sin(w.yaw)]; const [a, b] = [(x - w.x) * c - (z - w.z) * s, (x - w.x) * s + (z - w.z) * c]; return Math.abs(a) < w.w / 2 + 0.6 && Math.abs(b) < w.d / 2 + 0.6; });
  const room = (x, z, r) => !items.some((it) => it.keep.some(([a, b, q]) => Math.hypot(a - x, b - z) < q * 0.8 + r)) && !walls.some((w) => Math.hypot(w.x - x, w.z - z) < Math.max(w.w, w.d) / 2 + r) && !markers.some(([a, , b]) => Math.hypot(a - x, b - z) < 1.6 + r)
    && !HOMES.some((h) => Math.hypot(h.x - x, h.z - z) < h.r * 0.8 + r) && !land.roads.some((q) => q.points.some(([a, b]) => Math.hypot(a - x, b - z) < 4.6 + Math.min(1, r)));
  const N = NAMES;
  const tells = [];
  let nth = 0;
  // way: 1 for those driving out, -1 for those coming back; the first free spot from a metres along
  const tell = (to, way, a, says, build, { r = 0.5, off = 6.9, solid = [[0, 0, 0.35, 0.35]], face = null } = {}) => {
    const spot = beside(land, to, -way * off, 1, a, a + 40).find(([x, z]) => room(x, z, r) && apart(x, z, 11));
    if (!spot) return;
    const [x, z, t] = spot;
    const [nx, nz] = land.roads.flatMap((q) => q.points).reduce((m, q) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(m[0] - x, m[1] - z) ? q : m));
    const yaw = face === 'road' ? Math.atan2(nx - x, nz - z) : way > 0 ? t + Math.PI : t;
    put('sign', x, z, yaw, 4, build, solid, [[0, 0, r + 1.4]]).n = 300 + nth++;
    tells.push({ x, z, yaw, says, faces: face === 'road' ? 'road' : 'traffic' });
  };
  const two = [[-0.8, 0, 0.25, 0.25], [0.8, 0, 0.25, 0.25]];
  const shelterAt = { r: 1.9, off: 7.6, face: 'road', solid: [[0, -0.95, 2.7, 1.8], [1.75, 0.1, 0.5, 0.5]] };
  const S5 = (i) => ['normal', 'crooked', 'snowed'][i % 3];
  // which way before a fork, how fast at the start of a stretch, what to beware of a good way before it, each once
  for (const [to, way, a, says, build, more] of [
    ['gate', 1, 36, 'ways', (f) => direction(f, 0, 0, 0, [[N['to-gate'], 9, 'on'], [N['to-stacks'], 7, 'left'], [N.chapel, 5, 'right']]), { r: 1.1, solid: two }],
    ['gate', 1, 110, '40 out', (f) => limitSign(f, 0, 0, 0, '40')],
    ['gate', -1, 64, 'town', (f) => townSign(f, 0, 0, 0), { r: 0.9, solid: [[-0.6, 0, 0.25, 0.25], [0.6, 0, 0.25, 0.25]] }],
    ['gate', 1, 300, 'bear', (f) => warning(f, 0, 0, 0, 'bear')],
    ['gate', -1, 240, '40 in', (f) => limitSign(f, 0, 0, 0, '40')],
    ['gate', -1, 430, 'rocks', (f) => warning(f, 0, 0, 0, 'rocks', { state: 'crooked' })],
    ['gate', 1, 520, 'ways on', (f) => direction(f, 0, 0, 0, [[N['to-gate'], 2, 'right'], [N['to-stacks'], 3, 'on']]), { r: 1.1, solid: two }],
    ['camp', -1, 24, 'stop', (f) => stopSign(f, 0, 0, 0)],
    ['lake', 1, 112, 'ice', (f) => warning(f, 0, 0, 0, 'slip')],
    ['lake', 1, 150, 'bus', (f) => busStop(f, 0, 0, 0, 0, '静水湖'), shelterAt],
    ['chapel', -1, 330, 'stop', (f) => stopSign(f, 0, 0, 0, { state: 'snowed' })],
    ['chapel', 1, 376, 'jizo', (f) => { for (let i = 0; i < 4; i++) jizo(f, [-0.9 + i * 0.6, -0.04, 0], 0.1 * (i - 1.5), 0.9 + 0.12 * (i % 2)); }, { r: 1.2, off: 6.4, face: 'road', solid: [[0, 0, 2.4, 0.5]] }],
    ['row', 1, 420, 'bus', (f) => busStop(f, 0, 0, 0, 0, '灯籠横丁'), shelterAt],
    ['row', 1, 508, 'post', (f) => postBox(f, 0, 0, 0), { r: 0.7, face: 'road', solid: [[0, 0, 0.5, 0.5]] }],
    ['row', -1, 480, 'hydrant', (f) => hydrant(f, 0, 0, 0), { r: 0.7, face: 'road', solid: [[0, 0, 0.35, 0.35], [0.42, 0, 0.2, 0.2]] }],
    ['stacks', -1, 640, 'stacks', (f) => townSign(f, 0, 0, 0, N['to-stacks']), { r: 0.9, solid: [[-0.6, 0, 0.25, 0.25], [0.6, 0, 0.25, 0.25]] }],
    ['tarn', 1, 150, 'shrine', (f, g) => { torii(f, 0, 0, 0, { w: 1.5, h: 1.7, name: null }); jizo(f, [0, g(0, -0.9) - 0.05, -0.9], 0, 1.05); }, { r: 1.3, off: 7.4, face: 'road', solid: [[-0.75, 0, 0.35, 0.35], [0.75, 0, 0.35, 0.35], [0, -0.9, 0.5, 0.5]] }],
    // stones and boxes of the country: a couple where the town begins, three monkeys at the fork, the horse's Kannon on the climb, sand for the hill, a stand nobody minds
    ['chapel', -1, 150, 'couple', (f) => dosojin(f), { r: 0.9, off: 6.6, face: 'road', solid: [[0, 0, 1, 0.7]] }],
    ['gate', -1, 556, 'monkeys', (f) => koshin(f), { r: 0.9, off: 6.6, face: 'road', solid: [[0, 0, 0.9, 0.7]] }],
    ['camp', 1, 86, 'kannon', (f, g) => batoKannon(f, g), { r: 1.3, off: 7, face: 'road', solid: KANNON_SOLIDS }],
    ['camp', -1, 104, 'sand', (f) => gritBox(f), { r: 0.9, off: 6.2, face: 'road', solid: [[0, 0, 1.4, 0.8]] }],
    ['chapel', -1, 214, 'stand', (f) => vegetableStand(f), { r: 1.3, off: 6.8, face: 'road', solid: [[0, 0, 2.1, 1]] }],
  ]) tell(to, way, a, says, build, more);
  for (let from = 26, n = 0; from < whole; from += 88, n++) {
    const rails = [];
    for (const [off, a, b, state] of [[5.5, 0, 52, S4[n % 3]], [-5.5, 30, 82, S4[(n + 1) % 4]]])
      for (const p of runs(beside(land, 'gate', off, 3, from + a, Math.min(whole, from + b), 5).filter((q) => !drive(q) && !fenced(q[0], q[1], 1) && !tells.some((s) => s.faces === 'road' && Math.hypot(s.x - q[0], s.z - q[1]) < 4)))) rails.push([off > 0 ? p.reverse() : p, state]);
    railed.push(...rails.map(([p]) => p));
    const lamps = [[6.7, 10], [-6.7, 54]].flatMap(([off, a], i) => beside(land, 'gate', off, 2, from + a, from + a + 30).filter(([x, z]) => apart(x, z, 11) && footing(x, z)).slice(0, 1).map((p) => [p, off, (n * 3 + i) % 11 === 7 ? 'destroyed' : S4[(n * 2 + i) % 3]]));
    const first = rails[0]?.[0][0] ?? lamps[0]?.[0];
    if (!first) continue;
    const it = put('road', first[0], first[1], 0, 62, (f) => {
      const g = on(it);
      for (const [p, state] of rails) guardrail(f, p.map(([x, z]) => local(it, x, z)).map(([x, z]) => [x, g(x, z), z]), state);
      for (const [[x, z, t], off, state] of lamps) {
        const [lx, lz] = local(it, x, z);
        const q = t + (Math.sign(off) * Math.PI) / 2;
        mast(f, lx, lz, q, state, { y: g(lx, lz), low: (a, b) => g(lx + a * Math.cos(q) + b * Math.sin(q), lz - a * Math.sin(q) + b * Math.cos(q)) - g(lx, lz) });
      }
    });
    it.keep = [...rails.flatMap(([p]) => p.map(([x, z]) => [x, z, 2])), ...lamps.map(([[x, z]]) => [x, z, 3])];
    for (const [p, state] of rails)
      for (let i = 1; i < p.length && state !== 'destroyed'; i++) {
        const [a, b] = [p[i - 1], p[i]];
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        walls.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, w: 0.25, d: Math.hypot(dx, dz), yaw: Math.atan2(dx, dz), rail: true });
      }
    for (const [[x, z]] of lamps) walls.push({ x, z, w: 0.5, d: 0.5, yaw: 0 }), posts.push([x, z]);
  }
  // a great red gate over the road up to the camp, where its ground begins
  const [post] = beside(land, 'camp', 0.01, 1, 71, 80);
  if (post) put('gateway', post[0], post[1], post[2] + Math.PI, 8, (f, g) => {
    torii(f, 0, 0, 0, { w: 8.6, h: 5.4, big: 1.75, name: NAMES.shrine, feet: [g(-4.3, 0), g(4.3, 0)] });
    // a stone lantern alight before each pillar
    for (const k of [-1, 1]) stoneLantern(f, [k * 5.3, g(k * 5.3, 1.7), 1.7], 0, { k: 1.15 });
  }, [[-4.4, 0, 0.7, 0.7], [4.4, 0, 0.7, 0.7], [-5.3, 1.7, 0.7, 0.7], [5.3, 1.7, 0.7, 0.7]], [[-4.4, 0, 2.6], [4.4, 0, 2.6]]);
  // the same lamps, shorter, down the other trails
  for (const [to, off, gap, a, b] of [['camp', 6.4, 26, 30, 118], ['lab', -6.4, 22, 30, 112], ['lake', 6, 42, 66, 210], ['chapel', -6, 48, 96, 410], ['row', 6, 44, 380, 500]])
  {
    let [i, last] = [0, null];
    for (const [x, z, t] of beside(land, to, off, 4, a, b)) {
      // the cars are left in the dark, and the main road has its own
      if ((last && Math.hypot(last[0] - x, last[1] - z) < gap - 2) || cars.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 24) || !apart(x, z, 11) || !footing(x, z) || HOMES.some((h) => Math.hypot(h.x - x, h.z - z) < h.r)) continue;
      last = [x, z];
      const state = i % 5 === 3 ? 'destroyed' : S4[(i++ * 2 + to.length) % 3];
      put('lantern', x, z, t + (Math.sign(off) * Math.PI) / 2, 4, (f, g) => mast(f, 0, 0, 0, state, { h: 5, low: g }), [[0, 0, 0.5, 0.5]], [[0, 0, 2.6]]);
    }
  }
  // signs where the later trails leave the old roads
  for (const [to, off, a] of [['lake', 6.5, 196]]) {
    const q = beside(land, to, off, 1, a, a + 60).find(([x, z]) => apart(x, z, 11));
    if (q) put('to-lake', q[0], q[1], q[2] + Math.PI, 5, (f) => signboard(f, 0, 0, 0, 'snowed', { text: NAMES['to-lake'] }), [[-2.25, 0, 0.3, 0.3], [2.25, 0, 0.3, 0.3]], [[0, 0, 4]]);
  }
  for (const [x, z, t, l] of [[-52, 78, 0.7, 9], [66, -270, 2, 8], [-210, 152, 1.1, 10], [240, 28, 0.3, 9]]) {
    const it = put('log', x, z, t, 7, (f, g) => fallen(f, 0, 0, 0, l, g), [[0, 0, l, 0.7]], [[0, 0, 5]]);
    it.lies = true;
  }
  // what was left on the roads, off the bridge and the log roads
  const span = [-18, -14, -10, -6, -2, 2, 6, 10, 14, 18].map((k) => world(BRIDGE, 0, k));
  const laid = logged.flatMap((p) => p.slice(1).flatMap(([x, z], i) => [0, 0.25, 0.5, 0.75, 1].map((t) => [p[i][0] + (x - p[i][0]) * t, p[i][1] + (z - p[i][1]) * t])));
  for (const { x, z, r, cars: list, boards } of traffic(land, [...cars, ...span, ...laid])) {
    const it = put('queue', x, z, 0, r, (f) => {
      const g = on(it);
      for (const c of list) parked(f, c.type, c.x - x, c.z - z, c.turn, g, c.look);
      for (const [a, b, t] of boards) barrier(f, a - x, b - z, t, 2.2, g(a - x, b - z));
    });
    it.keep = [...list.map((c) => [c.x, c.z, SIZES[c.type][1] / 2 + 1]), ...boards.map(([a, b]) => [a, b, 2])];
    for (const c of list) walls.push({ x: c.x, z: c.z, w: SIZES[c.type][0], d: SIZES[c.type][1], yaw: c.turn });
    for (const [a, b, t] of boards) walls.push({ x: a, z: b, w: 2.2, d: 0.4, yaw: t });
  }
  // houses you can go into: lone cabins, stores and the motel, the ground before their doors kept open
  HOMES.forEach((h, i) => {
    const [build, solid, w, d] = {
      cabin: () => [(f, g) => loneCabin(f, h, g), cabinSolids, CABIN.w, CABIN.d],
      store: () => [(f) => store(f, { ...h, pumps: h.id === 'fuel' }), storeSolids({ ...h, pumps: h.id === 'fuel' }), STORE.w, STORE.d],
      motel: () => [(f, g) => motel(f, g), motelSolids(), MOTEL.rooms * MOTEL.unit + MOTEL.office, MOTEL.d],
      yard: () => [(f, g) => yard(f, h, g), yardSolids(h).map((b) => (b[5]?.under === undefined ? b : [...b.slice(0, 5), { hi: land.height(h.x, h.z) + b[5].under }])), 0, 0],
      grounds: () => [(f, g) => shrine(f, g), shrineSolids(), 0, 0],
    }[h.what]();
    const keep = h.houses || h.what === 'grounds' ? [[0, 0, h.r + 1], [0, h.r, 5]] : [];
    for (let x = -w / 2; w && x <= w / 2 + 0.1; x += w / Math.ceil(w / 4)) for (const z of [-d / 2 + 1, d / 2, d / 2 + 5]) keep.push([x, z, 4.2]);
    put(h.id, h.x, h.z, h.yaw, h.r, build, typeof solid === 'function' ? solid(h) : solid, keep).n = 200 + i;
  });

  // mirrors where a road turns sharply, on the outside of the bend
  const bends = [];
  for (const { points: p } of land.roads) for (let i = 6; i < p.length - 6; i++) {
    const [a, b] = [[p[i][0] - p[i - 5][0], p[i][1] - p[i - 5][1]], [p[i + 5][0] - p[i][0], p[i + 5][1] - p[i][1]]];
    const turn = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
    if (Math.abs(turn) < 0.62 || bends.some(([x, z]) => Math.hypot(x - p[i][0], z - p[i][1]) < 130) || SITES.some((s) => Math.hypot(p[i][0] - s.x, p[i][1] - s.z) < s.r + 6)) continue;
    const t = Math.atan2(p[i + 1][0] - p[i - 1][0], p[i + 1][1] - p[i - 1][1]);
    const k = turn > 0 ? -1 : 1;
    const [x, z] = [p[i][0] - Math.cos(t) * 6.6 * k, p[i][1] + Math.sin(t) * 6.6 * k];
    if (!room(x, z, 0.6) || !apart(x, z, 11)) continue;
    bends.push([x, z]);
    const i5 = bends.length;
    put('sign', x, z, t + (k * Math.PI) / 2, 4, (f) => mirror(f, 0, 0, 0, { two: i5 % 2 > 0, state: S5(i5) }), [[0, 0, 0.35, 0.35]], [[0, 0, 2]]).n = 340 + i5;
  }

  // the power lines: a pole at a time, each with the wires that leave it, the wood kept off them
  const free = (x, z, r, yard) => (yard ? !walls.some((w) => Math.hypot(w.x - x, w.z - z) < Math.max(w.w, w.d) / 2 + r) : room(x, z, r) && apart(x, z, 5));
  const mains = planMains(land, (...q) => beside(land, ...q), free);
  const poles = mains.poles.map((p, i) => {
    const it = put('line', p.x, p.z, 0, 46, (f) => mainsPole(f, mains, i), [[0, 0, 0.42, 0.42]], [[0, 0, 2.4]]);
    it.n = 400 + i;
    for (const q of p.to.map((j) => mains.poles[j])) for (let s = 3, l = Math.hypot(q.x - p.x, q.z - p.z); s < l; s += 3) it.keep.push([p.x + ((q.x - p.x) * s) / l, p.z + ((q.z - p.z) * s) / l, 2.8]);
    for (const { at, from } of p.drops) for (let s = 2, l = Math.hypot(at[0] - from[0], at[2] - from[2]); s < l; s += 3) it.keep.push([from[0] + ((at[0] - from[0]) * s) / l, from[2] + ((at[2] - from[2]) * s) / l, 1.8]);
    return it;
  });
  items.splice(items.length - poles.length, poles.length);
  items.splice(held, 0, ...poles.slice(0, 2));
  items.push(...poles.slice(2));

  // the graveyard behind the chapel, in two halves
  const chapel = SITES.find((s) => s.id === 'chapel');
  [28, 48].forEach((mid, part) => {
    const [x, z] = world(chapel, 0, -mid);
    const near = (list) => (part ? [] : list.map(([a, b, ...more]) => [a, b + mid, ...more]));
    const it = put('graves', x, z, chapel.yaw, 34, (f) => f.within([0, 0, mid], [0, 0, 0], () => graveyard(f, part, (a, b) => on(it)(a, b + mid))), near(graveSolids()), near(graveKeep()));
    it.sooner = 26;
    Object.assign(it, { plain: true, n: 240 + part });
  });
  // the car park where its road ends
  put('carpark', ...world(chapel, LOT.x, LOT.z), chapel.yaw, 14, carpark, carparkSolids(), carparkKeep()).n = 244;
  // the temple's bell among its trees, the box that measures the weather by the radio station
  put('bell', ...world(chapel, 28.4, 8.6), chapel.yaw + Math.PI / 2, 5, (f, g) => bellTower(f, g), BELL_SOLIDS, [[0, 0, 5]]).n = 250;
  const radio = HOMES.find((h) => h.id === 'halfway');
  put('screen', ...world(radio, -11.4, -0.4), radio.yaw + 0.3, 3, (f) => instrumentScreen(f), [[0, 0, 0.9, 0.8]], [[0, 0, 1.6]]).n = 251;
  // huts of snow with a candle in them, small ones along the way in; tents and holes for fishing out on the ice
  const HUTS = [[-1.9, -1.4, 0.35], [3.1, -2.6, -0.3]];
  const small = [[-3.4, 2.8], [-2.2, 4.2], [-0.6, 5.2], [1.4, 5.3], [3.0, 4.4], [4.4, 3.0]];
  const huts = put('snowhuts', 11, 22, -1.97, 8, (f, g) => {
    for (const [x, z, t] of HUTS) kamakura(f, x, z, t, g);
    for (const [x, z] of small) little(f, x, z, -Math.atan2(x, 9), g(x, z));
  }, HUTS.flatMap((q) => hutSolids(...q)).concat(small.map(([x, z]) => [x, z, 0.4, 0.4])), [[0, 0, 7]]);
  Object.assign(huts, { plain: true, n: 252, hut: [...world(huts, HUTS[0][0], HUTS[0][1]), huts.yaw + HUTS[0][2]] });
  Object.assign(put('icefishing', -212, 191, -2.68, 7, (f) => iceCamp(f), ICE_SOLIDS, [[0, 0, 6]]), { plain: true, n: 253 });
  const spots = items.flatMap((it) => it.keep);
  // how far you are onto a log road at (x, z), 0..1, up over its edge in a step
  const logs = (x, z, edge = 0.7) => {
    let k = 0;
    for (const p of logged) for (let i = 1; i < p.length; i++) {
      const [[ax, az], [bx, bz]] = [p[i - 1], p[i]];
      const l = Math.hypot(bx - ax, bz - az);
      const [dx, dz] = [(bx - ax) / l, (bz - az) / l];
      const s = (x - ax) * dx + (z - az) * dz;
      const off = Math.abs((x - ax) * dz - (z - az) * dx);
      const past = Math.max(i === 1 ? -s : -s - 0.4, i === p.length - 1 ? s - l : s - l - 0.4, 0);
      if (off < LOGS.wide / 2 + edge && past < edge) k = Math.max(k, Math.min(1, (LOGS.wide / 2 + edge - off) / edge) * (1 - past / edge));
    }
    return k;
  };
  // the height of the bridge, the log road up to it and the others at (x, z)
  const halt = items.find((it) => it.id === 'halt');
  const jinja = items.find((it) => it.id === 'jinja');
  const deckAt = (x, z) => {
    if (jinja && Math.hypot(x - jinja.x, z - jinja.z) < 10) {
      const up = shrineFloor(...local(jinja, x, z));
      if (up >= 0) return land.height(jinja.x, jinja.z) + up;
    }
    if (Math.hypot(x - halt.x, z - halt.z) < 17) {
      const up = stage(...local(halt, x, z));
      if (up >= 0) return land.height(halt.x, halt.z) + up;
    }
    const town = cityDeck(land, x, z);
    if (town > -Infinity) return town;
    const [a, b] = local(over, x, z);
    const on = logs(x, z);
    if (on) return land.height(x, z) + LOGS.top * on;
    if (Math.abs(a) > 2.3 || b < end - 0.6 || b > foot) return -Infinity;
    return shore + (b < 1.2 ? deck + 0.04 : bridgeRamp(b, deck, foot, up));
  };
  const plan = { items, tells, posts, mains, rails: railed, solids: walls, logs, deck: deckAt, clear: clearOf(spots) };
  plans.set(land, plan);
  return plan;
}
