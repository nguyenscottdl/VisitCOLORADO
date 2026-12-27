// The manor's plan, in its own metres: its rooms and doors on three floors, its stairs and windows, the grounds round it, the tunnel under it, and what you stand on and bump into

// the three floors' heights, and how high a room is under its ceiling
export const FLOORS = [1.2, 8.2, 15.2];
export const TALL = 6.2;
export const STOREY = 7;
const WALL = 0.6;

// what each kind of room is called
export const KINDS = {
  throne: 'the grand throne room', banquet: 'a great banquet hall', dining: 'a royal dining room', ballroom: 'a ballroom', audience: 'an audience chamber', reception: 'a reception room', meeting: 'a royal meeting room',
  council: 'a council chamber', ceremony: 'a ceremony room', music: 'a music room', theatre: 'the indoor theatre', gallery: 'an art gallery', trophy: 'a trophy room', hall: 'the great stair hall', corridor: 'a corridor', stairs: 'a stair tower',
};

// rows of rooms on the south front, west to east, by their floors
const CUTS = [[[-56, -44, -33, -21, -10], [10, 21, 33, 44, 56]], [[-56, -44, -33, -21, -10], [10, 21, 33, 44, 56]], [[-56, -46.8, -37.6, -28.4, -19.2, -10], [10, 19.2, 28.4, 37.6, 46.8, 56]]];
const SOUTH = [
  [['dining', 'reception', 'audience', 'reception'], ['reception', 'audience', 'reception', 'dining']],
  [['dining', 'audience', 'meeting', 'audience'], ['audience', 'meeting', 'music', 'dining']],
  [['music', 'reception', 'meeting', 'reception', 'trophy'], ['reception', 'meeting', 'reception', 'music', 'music']],
];

// every room: { id, kind, n, floor, x0, x1, z0, z1, high }, its lines running down the middle of its walls
export const ROOMS = (() => {
  const out = [];
  const count = {};
  const add = (kind, floor, x0, x1, z0, z1, high = TALL) => {
    const n = (count[kind] = (count[kind] ?? 0) + 1);
    out.push({ id: `${kind}${n}`, kind, n, floor, x0, x1, z0, z1, high, y: FLOORS[floor] });
  };
  add('hall', 0, -10, 10, 8, 28, 13.2);
  for (const f of [0, 1, 2]) for (const [a, b] of [[-56, -10], [-10, 10], [10, 56]]) add('corridor', f, a, b, 3, 8);
  add('throne', 0, -11, 11, -41, 3, 13.2);
  for (const k of [-1, 1]) {
    const add2 = (kind, floor, a, b, z0, z1, high) => add(kind, floor, k < 0 ? -b : a, k < 0 ? -a : b, z0, z1, high);
    add2('council', 0, 11, 30, -11, 3);
    add2('ballroom', 0, 30, 56, -19, 3, 13.2);
    add2(k > 0 ? 'banquet' : 'theatre', 0, 30, 56, k > 0 ? -33 : -37, -19, k > 0 ? 9.6 : 11.6);
    add2('ceremony', 1, 11, 30, -11, 3);
    add2(k > 0 ? 'ceremony' : 'trophy', 2, 11, 30, -11, 3);
    add2('gallery', 2, 30, 56, -5, 3);
    add2('banquet', 2, 30, 56, -19, -5);
    add2('gallery', 2, 0, 11, -27, 3);
    add2('stairs', 0, 56, 66, 0.5, 10.5, 20.2);
  }
  SOUTH.forEach((sides, f) => sides.forEach((kinds, s) => kinds.forEach((kind, i) => add(kind, f, CUTS[f][s][i], CUTS[f][s][i + 1], 8, 20))));
  add('trophy', 2, -10, 10, 8, 28);
  return out;
})();
export const roomBy = (id) => ROOMS.find((q) => q.id === id);
// the rooms asked for, without the ways between them
export const HALLS = ROOMS.filter((q) => !['hall', 'corridor', 'stairs'].includes(q.kind));

// openings from one room to another: { a, b, axis, at, c, y, w, h, look }: along x or z, the wall's line, the middle, the sill's height, and look where there is only a railing
export const DOORS = (() => {
  const out = [];
  const by = (kind, floor, x, z) => ROOMS.find((q) => (kind === null || q.kind === kind) && q.floor === floor && x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1);
  const add = (p, q, axis, at, c, floor, w = 2.2, h = 3.5, more = {}) => out.push({ a: p.id, b: q.id, axis, at, c, floor, y: FLOORS[floor], w, h, ...more });
  for (const q of ROOMS) {
    const mid = (q.x0 + q.x1) / 2;
    if (q.kind === 'corridor' || q.kind === 'stairs' || q.kind === 'hall') continue;
    // onto the corridor, from the south row and from the north
    if (q.z0 === 8) add(q, by('corridor', q.floor, mid, 5), 'x', 8, mid, q.floor, q.kind === 'trophy' && q.x0 === -10 ? 3 : 2.2);
    else if (q.z1 === 3) {
      if (q.kind === 'throne') add(q, by('corridor', 0, 0, 5), 'x', 3, 0, 0, 4.4, 5.7);
      else if (q.kind === 'ballroom') for (const u of [-7, 7]) add(q, by('corridor', 0, mid, 5), 'x', 3, mid + u, 0, 2.6, 4.2);
      else add(q, by('corridor', q.floor, mid, 5), 'x', 3, q.kind === 'gallery' && q.x1 - q.x0 < 12 ? mid : q.kind === 'gallery' ? mid - Math.sign(mid) * 9 : mid, q.floor);
    }
  }
  // the halls behind others
  const room = (kind, floor, k, deep) => ROOMS.find((q) => q.kind === kind && q.floor === floor && Math.sign(q.x0 + q.x1) === k && (deep === undefined || q.z0 === deep));
  for (const k of [-1, 1]) {
    add(room(k > 0 ? 'banquet' : 'theatre', 0, k), room('ballroom', 0, k), 'x', -19, k * 43, 0, 3, 4.6);
    add(room('banquet', 2, k), room('gallery', 2, k, -5), 'x', -5, k * 43, 2, 3, 4.4);
    // a door between council chamber and ballroom, and between the two long galleries
    add(room('council', 0, k), room('ballroom', 0, k), 'z', k * 30, -6, 0);
  }
  add(room('gallery', 2, -1, -27), room('gallery', 2, 1, -27), 'z', 0, -22, 2, 2.6, 3.8);
  // the corridor's three lengths, open through arches, and on to the stairs
  for (const f of [0, 1, 2]) for (const k of [-1, 1]) {
    add(by('corridor', f, k * 20, 5), by('corridor', f, 0, 5), 'z', k * 10, 5.5, f, 4, 5.2, { arch: true });
    const tower = ROOMS.find((q) => q.kind === 'stairs' && Math.sign(q.x0) === k);
    add(tower, by('corridor', f, k * 20, 5), 'z', k * 56, 5.5, f, 3, 4.4);
  }
  const hall = ROOMS.find((q) => q.kind === 'hall');
  add(hall, by('corridor', 0, 0, 5), 'x', 8, 0, 0, 15.6, 3.1, { arch: true, plain: true });
  add(hall, by('corridor', 1, 0, 5), 'x', 8, 0, 1, 17.6, 5.6, { arch: true, rail: true });
  // windows from the corridor over the throne room and the ballrooms
  const throne = ROOMS.find((q) => q.kind === 'throne');
  for (const x of [-6, 0, 6]) add(throne, by('corridor', 1, 0, 5), 'x', 3, x, 1, 3.6, 4.4, { look: true });
  for (const k of [-1, 1]) for (const u of [-7, 0, 7]) add(room('ballroom', 0, k), by('corridor', 1, k * 43, 5), 'x', 3, k * 43 + u, 1, 3.4, 4.4, { look: true });
  return out;
})();
// the front door and the small ones to the gardens, on outer walls: [room, side, middle, floor, wide, high]
export const FRONT = { x: 0, z: 28, w: 3.4, h: 5.2 };
export const OUTER = [{ room: 'hall1', side: 's', c: 0, w: FRONT.w, h: FRONT.h }, { room: 'stairs1', side: 's', c: -61, w: 1.8, h: 3 }, { room: 'stairs2', side: 's', c: 61, w: 1.8, h: 3 }];

// the two towers of the front, x0…x1 out from the middle and z0…z1, and how high they are to their crowns
export const FACE = { x0: 10.9, x1: 17.1, z0: 20.6, z1: 28.4, high: 41 };
// how far out of a wall's line the house's outer face is
export const SKIN = 0.9;
// the round turrets standing at the wings' corners, on both sides: x, z, how high, their cones, how thick
export const TURRETS = [[57.2, 21.2, 27, 10, 2.1], [57.9, -20.6, 26, 9.5, 2.1], [29.2, -12.4, 26, 7, 1.35]];

// tall windows on the outer walls: { room, side, c, y, w, h, open }: side n s e w, the middle along the wall, the sill's height
export const WINDOWS = (() => {
  const out = [];
  // whether another room or roof stands against that wall there
  const free = (q, side, c, y) => {
    const [x, z] = { n: [c, q.z0 - 1.5], s: [c, q.z1 + 1.5], w: [q.x0 - 1.5, c], e: [q.x1 + 1.5, c] }[side];
    if (Math.abs(x) > FACE.x0 - 1 && Math.abs(x) < FACE.x1 + 0.3 && z > FACE.z0 - 1 && z < FACE.z1) return false;
    return !ROOMS.some((r) => r !== q && x > r.x0 - 0.5 && x < r.x1 + 0.5 && z > r.z0 - 0.5 && z < r.z1 + 0.5 && y > r.y - 3 && y < r.y + r.high + 1.4);
  };
  // whether its frame has room at both sides, short of a wall standing out there
  const roomy = (q, side, c, w, y, h) => [-1, 1].every((s) => {
    const e = c + s * (w / 2 + 0.55);
    const [x, z] = { n: [e, q.z0 - SKIN - 0.6], s: [e, q.z1 + SKIN + 0.6], w: [q.x0 - SKIN - 0.6, e], e: [q.x1 + SKIN + 0.6, e] }[side];
    if (TURRETS.some(([tx, tz, high, , r]) => y < high && Math.hypot(Math.abs(x) - tx, z - tz) < r + 0.5)) return false;
    return !ROOMS.some((r) => r !== q && x > r.x0 - SKIN && x < r.x1 + SKIN && z > r.z0 - SKIN && z < r.z1 + SKIN && y < r.y + r.high && y + h > r.y - 1);
  });
  let n = 0;
  for (const q of ROOMS) {
    if (q.kind === 'stairs' || q.kind === 'corridor') continue;
    for (const side of ['n', 's', 'e', 'w']) {
      let [a, b] = side === 'n' || side === 's' ? [q.x0, q.x1] : [q.z0, q.z1];
      // the front's two towers stand against the ends of the south rooms
      if (side === 's' && q.z1 === 20 && Math.min(Math.abs(a), Math.abs(b)) < FACE.x1) a > 0 ? (a = FACE.x1 + 0.3) : (b = -FACE.x1 - 0.3);
      const big = q.high > 8;
      const [w, h, sill, gap] = big ? [2.1, 8.2, 2.1, 5.4] : [1.5, 4.1, 0.95, 3.7];
      const k = Math.max(1, Math.floor((b - a - 2.6) / gap));
      for (let i = 0; i < k; i++) {
        const c0 = b - a < 3 ? (a + b) / 2 : a + ((i + 0.5) * (b - a - 2)) / k + 1;
        const high = q.kind === 'banquet' && big ? 5.4 : q.kind === 'theatre' ? 6.6 : h;
        // moved aside a little where a wall would stand in its frame
        const aside = [0, -0.35, 0.35, -0.7, 0.7, -1.05, 1.05, -1.4, 1.4, -1.75, 1.75].find((s) => roomy(q, side, c0 + s, w, q.y + sill, high));
        if (aside === undefined) continue;
        const c = c0 + aside;
        if (OUTER.some((d) => d.room === q.id && d.side === side && Math.abs(d.c - c) < 3.4)) continue;
        if (!free(q, side, c, q.y + sill) || !free(q, side, c, q.y + sill + high)) continue;
        out.push({ room: q.id, side, c, y: q.y + sill, w, h: high, open: false, n: n++ });
      }
    }
  }
  // the great window over the door, in the front of the stair hall
  out.push({ room: 'hall1', side: 's', c: 0, y: 8, w: 6.4, h: 5.7, open: false, n: n++, great: true });
  // some left standing open, their curtains blown about
  out.forEach((q) => (q.open = !q.great && q.h < 5 && (q.n * 7) % 5 === 0));
  return out;
})();

// the ways up in the stair towers, in the tower's own metres: u out from the corridor, v across it
export const DOG = { strip: 2.6, turn: 7.4, wide: 2.5 };
// the way through under the great hall's landing
export const UNDER = { x: -6.2, w: 1.9, h: 2.8 };
// and in the great hall: one flight up the middle, then two on to the floor above
export const GRAND = { x: 2.6, z0: 21, z1: 15.5, back: 12.5, x0: 4.6, x1: 8.4, rise: 3.5 };

// the throne's steps, and the theatre's stage with a few steps up at each side
export const DAIS = { x: 6.2, z: -35.2, steps: 4, tread: 0.42, high: 0.8 };
export const STAGE = { d: 5.6, high: 1.05 };

const inside = (q, x, z, e = 0.01) => x > q.x0 - e && x < q.x1 + e && z > q.z0 - e && z < q.z1 + e;
const TOWERS = ROOMS.filter((q) => q.kind === 'stairs');
// the heights you could stand at in the house at (x, z)
export function floorsAt(x, z) {
  const out = [];
  if (Math.abs(x) > 67 || z < -42 || z > 32) return out;
  for (const t of TOWERS) if (inside(t, x, z)) {
    const [u, v] = [Math.abs(x) - 56, z - t.z0];
    if (u < DOG.strip) out.push(...FLOORS);
    else if (u >= DOG.turn) out.push(FLOORS[0], FLOORS[0] + 3.5, FLOORS[1] + 3.5);
    else {
      const up = (u - DOG.strip) / (DOG.turn - DOG.strip);
      out.push(FLOORS[0]);
      if (v > 10 - DOG.wide) out.push(...[0, 1].map((f) => FLOORS[f] + 3.5 * up));
      else if (v < DOG.wide) out.push(...[0, 1].map((f) => FLOORS[f] + 7 - 3.5 * up));
    }
    return out;
  }
  for (const q of ROOMS) if (q.kind !== 'stairs' && inside(q, x, z)) {
    let y = q.y;
    // its steps go down in front and at both sides
    if (q.kind === 'throne' && z < DAIS.z && Math.abs(x) < DAIS.x) y += Math.min(DAIS.high, (Math.min((DAIS.z - z) / DAIS.tread, (DAIS.x - Math.abs(x)) / 0.35) / DAIS.steps) * DAIS.high + 0.1);
    if (q.kind === 'theatre') {
      const edge = q.z0 + STAGE.d + 0.3;
      if (z < edge) y += STAGE.high;
      else if (z < edge + 1.5 && Math.min(x - q.x0, q.x1 - x) < 1.65) y += Math.min(STAGE.high, STAGE.high * Math.ceil((edge + 1.5 - z) / 0.3) / 5);
    }
    out.push(y);
  }
  if (Math.abs(x) < 10 && z > 8 && z < 28) {
    const g = GRAND;
    if (Math.abs(x) < g.x && z >= g.z1 && z < g.z0) out.push(FLOORS[0] + (g.rise * (g.z0 - z)) / (g.z0 - g.z1));
    else if (Math.abs(x) < 9.7 && z >= g.back && z < g.z1) out.push(FLOORS[0] + g.rise);
    else if (Math.abs(x) > g.x0 && Math.abs(x) < g.x1 && z < g.back) out.push(FLOORS[0] + g.rise + (g.rise * (g.back - z)) / (g.back - 8));
  }
  // the steps up to the front door
  if (Math.abs(x) < 4.6 && z >= 28 && z < 31.6) out.push(Math.min(FLOORS[0], ((31.6 - z) / 2.4) * FLOORS[0]));
  for (const d of OUTER.slice(1)) if (Math.abs(x - d.c) < 1.6 && z >= 10.5 && z < 13.4) out.push(Math.min(FLOORS[0], ((13.4 - z) / 2) * FLOORS[0]));
  return out;
}
// the floor under feet at height level, or null out of the house
export function floorUnder(x, z, level) {
  let best = null;
  for (const y of floorsAt(x, z)) if (y <= level + 0.6 && (best === null || y > best)) best = y;
  return best ?? (floorsAt(x, z).length ? Math.min(...floorsAt(x, z)) : null);
}

// every wall of the house as turned blocks { x, z, w, d, lo, hi }, with gaps where its doors are
export function houseSolids() {
  const out = [];
  const lines = new Map();
  for (const q of ROOMS) for (let f = q.floor; f < 3 && FLOORS[f] < q.y + q.high; f++) {
    for (const [axis, at, a, b] of [['x', q.z0, q.x0, q.x1], ['x', q.z1, q.x0, q.x1], ['z', q.x0, q.z0, q.z1], ['z', q.x1, q.z0, q.z1]]) {
      const key = `${axis}|${at}|${f}`;
      lines.set(key, [...(lines.get(key) ?? []), [a, b]]);
    }
  }
  const put = (axis, at, a, b, f, thick = WALL) => b - a > 0.02 && out.push({ x: axis === 'x' ? (a + b) / 2 : at, z: axis === 'x' ? at : (a + b) / 2, w: axis === 'x' ? b - a : thick, d: axis === 'x' ? thick : b - a, lo: FLOORS[f] - 1.5, hi: FLOORS[f] + STOREY - 1.5 });
  for (const [key, runs] of lines) {
    const [axis, at, f] = key.split('|');
    const gaps = [
      ...DOORS.filter((d) => !d.look && d.axis === axis && d.at === Number(at) && d.floor === Number(f)).map((d) => [d.c - d.w / 2, d.c + d.w / 2]),
      ...OUTER.filter((d) => Number(f) === 0 && axis === 'x' && Number(at) === roomBy(d.room).z1).map((d) => [d.c - d.w / 2, d.c + d.w / 2]),
    ];
    let pieces = [];
    for (const [a, b] of runs.sort((p, q) => p[0] - q[0])) pieces.length && a <= pieces.at(-1)[1] ? (pieces.at(-1)[1] = Math.max(pieces.at(-1)[1], b)) : pieces.push([a, b]);
    for (const [g, h] of gaps) pieces = pieces.flatMap(([a, b]) => (h <= a || g >= b ? [[a, b]] : [[a, g], [h, b]]));
    for (const [a, b] of pieces) put(axis, Number(at), a - 0.3, b + 0.3 * (b === a ? 0 : 1), Number(f));
  }
  // the walls' ends at a door stand back to its sides
  for (const w of out) w.wall = true;
  // the stair towers: walls beside the flights, railings round the well
  for (const t of TOWERS) {
    const k = Math.sign(t.x0);
    const X = (u) => k * (56 + u);
    const rail = (u0, u1, v0, v1, lo, hi) => out.push({ x: X((u0 + u1) / 2), z: t.z0 + (v0 + v1) / 2, w: Math.max(0.14, u1 - u0), d: Math.max(0.14, v1 - v0), lo, hi });
    for (const f of [0, 1]) {
      const y = FLOORS[f];
      rail(DOG.strip, DOG.turn, 10 - DOG.wide, 10 - DOG.wide, y - 0.5, y + 3.7);
      rail(DOG.strip, DOG.turn, DOG.wide, DOG.wide, y + 3.2, y + 7.4);
      rail(DOG.turn, DOG.turn, DOG.wide, 10 - DOG.wide, y + 3.2, y + 4);
      rail(DOG.strip, DOG.strip, DOG.wide, 10 - DOG.wide, y + 6.7, y + 7.4);
    }
    rail(DOG.turn, DOG.turn, 10 - DOG.wide, 10, FLOORS[0] - 0.5, FLOORS[0] + 1.6);
    rail(DOG.strip, DOG.strip, 10 - DOG.wide, 10, FLOORS[2] - 0.3, FLOORS[2] + 0.4);
  }
  const g = GRAND;
  const y = FLOORS[0];
  const bar = (x, z, w, d, lo, hi) => out.push({ x, z, w, d, lo, hi });
  for (const k of [-1, 1]) {
    bar(k * g.x, (g.z0 + g.z1) / 2, 0.2, g.z0 - g.z1, y - 0.5, y + 3.8);
    bar(k * (g.x + 9.7) / 2, g.z1, 9.7 - g.x, 0.2, y + 3, y + 4.2);
    bar(k * 9.05, g.back, 1.3, 0.2, y + 3, y + 4.2);
    for (const x of [g.x0, g.x1]) bar(k * x, (g.back + 8) / 2, 0.2, g.back - 8, y + 3.2, y + 7.4);
    bar(k * 9.2, 8, 1.4, 0.2, y + 6.6, y + 7.6);
  }
  // the landing's own stone, but for the way through under it
  for (const [a, b] of [[-9.8, UNDER.x - UNDER.w / 2], [UNDER.x + UNDER.w / 2, 9.8]]) bar((a + b) / 2, (g.z1 + g.back) / 2, b - a, g.z1 - g.back, y - 0.5, y + 2.9);
  bar(0, g.back, 2 * g.x0, 0.2, y + 3, y + 4.2);
  bar(0, 8, 2 * g.x0, 0.2, y + 6.6, y + 7.6);
  return out;
}

// the tunnel in under the mountain, off to one side of everything: how long, how wide and how high it is, and the lift at its end
export const TUNNEL = { x: 600, long: 96, w: 7.2, h: 6.6, niche: 12 };
export const SHAFT = { deep: 64, room: 1.55 };
// the lift's foot at the tunnel's end, and its head in the lodge at the plateau's edge
export const FOOT = { x: TUNNEL.x, z: -TUNNEL.long - 2.4, yaw: 0 };
export const HEAD = { x: 0, z: 128, yaw: Math.PI };
export const inTunnel = (x) => x > 560;

// the cellar of computers under the great stair, off on its own like the tunnel, in metres from its middle line x: its room, the foot and the head of the stair down to it, how high that climbs, and its piers
export const CELLAR = { x: 520, w: 10, z0: -12, z1: 8, high: 5, way: { w: 2.4, h: 2.75 }, foot: 11, head: 18.4, end: 21, top: 4.4, piers: [-3.33, 3.33].flatMap((x) => [-5.33, 1.33].map((z) => [x, z])) };
// the iron door to it in the front of the hall's landing, and the desk down there with the manor's map
export const HATCH = { x: 6.2, z: 15.5, w: 1.3, h: 2.4 };
export const DESK = { x: CELLAR.x, z: -9.5, y: 1.1 };
export const inCellar = (x) => x > 400 && x < 560;
export const cellarFloor = (x, z) => CELLAR.top * Math.min(1, Math.max(0, (z - CELLAR.foot) / (CELLAR.head - CELLAR.foot)));
// its walls and piers
export function cellarSolids() {
  const { x, w, z0, z1, way, end, piers } = CELLAR;
  const half = way.w / 2;
  const out = [{ x, z: z0, w: 2 * w + 1, d: 0.6 }, { x, z: end, w: 4, d: 0.3 }];
  for (const k of [-1, 1]) out.push({ x: x + k * w, z: (z0 + z1) / 2, w: 0.6, d: z1 - z0 + 1 }, { x: x + k * (half + (w + 0.5 - half) / 2), z: z1, w: w + 0.5 - half, d: 0.6 }, { x: x + k * (half + 0.3), z: (z1 + end) / 2, w: 0.6, d: end - z1 });
  for (const [a, b] of piers) out.push({ x: x + a, z: b, w: 0.95, d: 0.95 });
  return out;
}

// what stands in the tunnel: the lift's sides, and the pillars by its walls
export function tunnelSolids() {
  const out = [];
  const X = TUNNEL.x;
  for (const k of [-1, 1]) {
    out.push({ x: X + k * (TUNNEL.w / 2 + 0.75), z: -TUNNEL.long / 2, w: 1.5, d: TUNNEL.long + 14 });
    for (let z = -6; z > -TUNNEL.long + 3; z -= 6) out.push({ x: X + k * (TUNNEL.w / 2 - 0.12), z, w: 0.62, d: 0.9 });
    out.push({ x: X + k * 2.75, z: FOOT.z, w: 2.2, d: 4.4 }, { x: X + k * 1.72, z: FOOT.z, w: 0.12, d: 3.3 });
  }
  out.push({ x: X, z: 1, w: 9, d: 1 }, { x: X, z: FOOT.z - 1.72, w: 4, d: 0.12 });
  return out;
}

// what is marked as solid among made pieces, as turned blocks to bump into; at: a mark's matrix as sixteen numbers
export const furnitureOf = (marks) => marks.filter((m) => m.name === 'solid' && m.w > 0).map((m) => {
  const at = m.at;
  const k = Math.hypot(at[0], at[2]);
  return { x: at[12], z: at[14], w: m.w * k, d: m.d * k, yaw: Math.atan2(-at[2], at[0]), lo: at[13] - 1, hi: at[13] + m.high * k };
});

// which room you stand in, by its id; 'tunnel' under the mountain, 'cellar' under the house, 'out' in the open
export function placeAt(x, y, z) {
  if (inTunnel(x)) return 'tunnel';
  if (inCellar(x)) return 'cellar';
  if (Math.abs(x) > 67 || z < -42 || z > 29) return 'out';
  const q = ROOMS.find((r) => inside(r, x, z) && y > r.y - 0.4 && y < r.y + r.high + 0.6);
  return q ? q.id : 'out';
}
// every opening seen through: doors, arches, railings, open windows and the ways out, each with its four corners; door: the number of the leaves that shut it
export function openings() {
  const out = [];
  const quad = (axis, at, c, y, w, h) => [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([k, v]) => (axis === 'x' ? [c + (k * w) / 2, y + v * h, at] : [at, y + v * h, c + (k * w) / 2]));
  let n = 0;
  const add = (a, b, axis, at, c, y, w, h, far, door) => out.push({ a, b, corners: quad(axis, at, c, y, w, h), r: Math.max(w, h) / 2, far, door });
  for (const d of DOORS) add(d.a, d.b, d.axis, d.at, d.c, d.y, d.w, d.h, undefined, d.look || d.arch || d.rail || d.plain ? undefined : n++);
  const wall = (q, side) => ({ n: ['x', q.z0], s: ['x', q.z1], w: ['z', q.x0], e: ['z', q.x1] })[side];
  for (const d of OUTER) add(d.room, 'out', ...wall(roomBy(d.room), d.side), d.c, roomBy(d.room).y, d.w, d.h, 120, n++);
  for (const w of WINDOWS) if (w.open) add(w.room, 'out', ...wall(roomBy(w.room), w.side), w.c, w.y, w.w, w.h, 30);
  return out;
}
// whether a bit of the house's front ('s') or of its back ('n') can be seen from out there at (x, z)
export const shows = (side, [x, , z]) => (side === 's' ? z > 19 || Math.abs(x) > 54 : z < 10 || Math.abs(x) > 54);
