// The manor as a hologram: a net over its grounds, the house's three floors drawn apart from each other, the cellar under it, the gardens round it, and you
import { CELLAR, DOG, DOORS, FLOORS, HATCH, HEAD, FOOT, ROOMS, SHAFT, inCellar, inTunnel } from './manorplan.js';
import { BYRE, COACHES, GAZEBOS, GREENHOUSE, HEDGES, LODGE, PALMS, PLOTS, STABLE, TOMB, YARD, groundAt } from './gardenplan.js';
import { holoOf } from './holo.js';

// what a metre is drawn as, how much taller than wide, and the point it is all drawn round
const K = 4.5;
const TALL = 3;
const CZ = 24;
// the cellar hangs this far under the ground
const DEEP = -9;
const mix = (a, b, t) => a + (b - a) * t;

// the net over the grounds, open where the house stands
function groundNet(THREE, step = 5.9) {
  const nx = Math.round((YARD.x1 - YARD.x0) / step);
  const nz = Math.round((YARD.z1 - YARD.z0) / step);
  const at = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const [x, z] = [mix(YARD.x0, YARD.x1, i / nx), mix(YARD.z0, YARD.z1, j / nz)]; at.push(x * K, (groundAt(x, z) - 0.6) * K, (z - CZ) * K); }
  const [fill, wire] = [[], []];
  const house = (i, j) => { const [x, z] = [mix(YARD.x0, YARD.x1, i / nx), mix(YARD.z0, YARD.z1, j / nz)]; return Math.abs(x) < 64 && z > -40 && z < 26; };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const a = j * (nx + 1) + i;
    if (i < nx && !(house(i, j) && house(i + 1, j))) wire.push(a, a + 1);
    if (j < nz && !(house(i, j) && house(i, j + 1))) wire.push(a, a + nx + 1);
    if (i < nx && j < nz && !(house(i, j) && house(i + 1, j + 1))) fill.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
  }
  const spots = new THREE.Float32BufferAttribute(at, 3);
  const made = (index) => new THREE.BufferGeometry().setAttribute('position', spots).setIndex(index);
  return { fill: made(fill), wire: made(wire) };
}
// where a spot of the manor is drawn: the tunnel runs out under the lodge, the cellar lies under the great hall
export function placed(x, y, z) {
  if (inTunnel(x)) return [x - FOOT.x + HEAD.x, y - SHAFT.deep * 0.35, HEAD.z + (FOOT.z - z) * -0.2];
  if (inCellar(x)) return [x - CELLAR.x + HATCH.x - 6, DEEP + y * 0.5, z + 6];
  return [x, y, z];
}

// the names it has: the room each hangs over by its kind, floor and side, and how high
const NAMED = [['hall', 'hall', 0, 0, 21], ['throne', 'throne', 0, 0, 20], ['ballroom', 'ballroom', 0, -1, 18], ['ballroom2', 'ballroom', 0, 1, 18], ['theatre', 'theatre', 0, -1, 16], ['banquet', 'banquet', 0, 1, 16], ['ceremony', 'ceremony', 1, -1, 13], ['gallery', 'gallery', 2, 1, 6], ['trophy', 'trophy', 2, 0, 6]];
const OUTSIDE = [['maze', PLOTS.maze], ['tombs', PLOTS.tombs], ['roses', PLOTS.roses], ['kitchen', PLOTS.kitchen], ['palms', PALMS], ['lodge', LODGE], ['stable', STABLE]];

export function createManorHolo(THREE, renderer) {
  const h = holoOf(THREE, renderer, groundNet(THREE), { span: [590, 590, 400, 60], tall: () => 0 });
  const { pairs, crystal, bright, mid } = h;
  const p = (x, y, z) => [x * K, (y - 1.2) * TALL * K * (y < 0 ? 0.8 : 1), (z - CZ) * K];
  const faint = mid.clone();
  faint.color.setHex(0x4a555d);
  const square = (q) => (q.x0 === undefined ? { x0: q.x - q.w / 2, x1: q.x + q.w / 2, z0: q.z - q.d / 2, z1: q.z + q.d / 2 } : q);
  const loop = (q, y) => { const c = [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]]; return c.flatMap(([x, z], i) => [p(x, y, z), p(...((n) => [n[0], y, n[1]])(c[(i + 1) % 4]))]); };
  const posts = (q, a, b) => [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]].flatMap(([x, z]) => [p(x, a, z), p(x, b, z)]);
  // each floor on its own, so the one you walk on can burn brighter: walls open at their doors, and low sides to every room
  const floors = FLOORS.map((y, n) => {
    const lines = [];
    for (const q of ROOMS) {
      if (q.floor !== n && !(q.kind === 'stairs' && n)) continue;
      for (const [axis, at, a, b] of [['x', q.z0, q.x0, q.x1], ['x', q.z1, q.x0, q.x1], ['z', q.x0, q.z0, q.z1], ['z', q.x1, q.z0, q.z1]]) {
        const spot = (c) => (axis === 'x' ? p(c, y, at) : p(at, y, c));
        let from = a;
        for (const [l, r] of [...DOORS.filter((d) => d.floor === n && !d.look && d.axis === axis && d.at === at && d.c > a && d.c < b).sort((s, t) => s.c - t.c).map((d) => [d.c - d.w / 2, d.c + d.w / 2]), [b, b]]) { if (l > from + 0.05) lines.push(spot(from), spot(l)); from = r; }
      }
      lines.push(...posts(q, y, y + 1.7));
    }
    // the way up from it, in the two towers and the great hall
    if (n < 2) for (const k of [-1, 1]) {
      const X = (u) => k * (56 + u);
      lines.push(...[[X(DOG.strip), y, 9.2], [X(DOG.turn), y + 3.5, 9.2], [X(DOG.turn), y + 3.5, 1.8], [X(DOG.strip), y + 7, 1.8]].flatMap((q, i, all) => (i ? [p(...all[i - 1]), p(...q)] : [])));
      if (!n) lines.push(...[[0, y, 21], [0, y + 3.5, 15.5], [k * 6.5, y + 3.5, 14], [k * 6.5, y + 3.5, 12.5], [k * 6.5, y + 7, 8]].flatMap((q, i, all) => (i ? [p(...all[i - 1]), p(...q)] : [])));
    }
    return pairs(lines, mid);
  });
  // the cellar, the stair to it, and the lift's shaft with the tunnel at its foot
  const under = { x0: -CELLAR.w, x1: CELLAR.w, z0: CELLAR.z0 + 6, z1: CELLAR.z1 + 6 };
  const pit = pairs([...loop(under, DEEP), ...loop(under, DEEP + 1.6), ...posts(under, DEEP, DEEP + 1.6), p(0, DEEP, under.z1), p(HATCH.x, FLOORS[0], HATCH.z)], mid);
  const down = -SHAFT.deep * 0.35;
  pairs([...posts({ x0: -1.6, x1: 1.6, z0: HEAD.z - 1.6, z1: HEAD.z + 1.6 }, down, 0), ...[0, 0.33, 0.66, 1].flatMap((t) => loop({ x0: -1.6, x1: 1.6, z0: HEAD.z - 1.6, z1: HEAD.z + 1.6 }, down * t)), ...[-1.6, 1.6].flatMap((x) => [p(x, down, HEAD.z + 1.6), p(x, down, HEAD.z + 20)])], mid);
  // the grounds: hedges, the houses in them, the round summer houses
  pairs(HEDGES.flatMap((q) => [p(q.x0, 1.2, q.z0), p(q.x1, 1.2, q.z1)]), faint);
  for (const q of [PALMS, GREENHOUSE, BYRE, STABLE, COACHES, TOMB, LODGE].map(square)) pairs([...loop(q, 1.2), ...loop(q, 2.6), ...posts(q, 1.2, 2.6)], mid);
  for (const [x, z, r] of GAZEBOS) pairs(Array.from({ length: 12 }, (_, i) => [i, i + 1].map((j) => p(x + r * Math.cos((j * Math.PI) / 6), 1.4, z + r * Math.sin((j * Math.PI) / 6)))).flat(), mid);
  const names = [];
  const pin = (id, x, y, z, high) => {
    pairs([p(x, y, z), p(x, y + high, z)], faint);
    crystal(p(x, y + high + 0.7, z));
    names.push({ id, at: new THREE.Vector3(...p(x, y + high + 2, z)) });
  };
  for (const [id, kind, floor, side, up] of NAMED) { const q = ROOMS.find((r) => r.kind === kind && r.floor === floor && Math.sign(r.x0 + r.x1) === side); pin(id, (q.x0 + q.x1) / 2, q.y, (q.z0 + q.z1) / 2, up); }
  for (const [id, plot] of OUTSIDE) { const q = square(plot); pin(id, (q.x0 + q.x1) / 2, 1.2, (q.z0 + q.z1) / 2, 4); }
  names.push({ id: 'cellar', at: new THREE.Vector3(...p(CELLAR.w + 3, DEEP + 0.5, under.z1)) });
  return {
    // the same as the valley's: you { pos, yaw } in the manor's metres, pos at your eyes; returns where each name stands
    render({ you, ...o }) {
      const [ex, ey, ez] = you.pos;
      const [x, y, z] = p(...placed(ex, ey - 1.1, ez));
      const inside = !inTunnel(ex) && !inCellar(ex) && ROOMS.some((q) => ex > q.x0 && ex < q.x1 && ez > q.z0 && ez < q.z1);
      floors.forEach((l, n) => { const on = inside && ey - 1.1 > FLOORS[n] - 1.6 && ey - 1.1 < FLOORS[n] + 5.4; l.material = on ? bright : inside ? faint : mid; });
      pit.material = inCellar(ex) ? bright : mid;
      return h.draw(names, { ...o, me: { x, y: y - 6, z, yaw: you.yaw } });
    },
    dispose() {
      faint.dispose();
      h.dispose();
    },
  };
}
