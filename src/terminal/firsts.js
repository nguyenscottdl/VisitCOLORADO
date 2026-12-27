// The first times that have a song: the last army lorry on the road before the Stacks, the lake seen over its hill, and the step out of a tunnel into the cathedral's cave


const TAU = Math.PI * 2;
// how much of each place's ground must be in sight, how far off at most, and how far to the side of where you look
const SIGHTS = { lake: { part: 0.6, far: 260 } };
// where the Stacks' own begins, in world metres, and how near you must come
const SPOTS = { stacks: { x: 105, z: -441, r: 12 } };
const AHEAD = Math.cos(0.9);
const STEP = 4;

// twelve spots on each of two rings about (x, z)
const rings = (x, z, radii, high) => radii.flatMap((r) => Array.from({ length: 12 }, (_, i) => [x + r * Math.sin((i / 12) * TAU), z + r * Math.cos((i / 12) * TAU)])).map(([a, b]) => [a, high(a, b), b]);

export function createFirsts(land) {
  const places = {};
  if (land) {

    if (land.lake) places.lake = { x: land.lake.x, z: land.lake.z, spots: rings(land.lake.x, land.lake.z, [0.35 * land.lake.r, 0.8 * land.lake.r], () => land.lake.h + 0.2) };
  }
  // whether no ground stands between two points
  const clear = ([x, y, z], [a, b, c]) => {
    const n = Math.ceil(Math.hypot(a - x, c - z) / STEP);
    for (let i = 1; i < n; i++) if (land.height(x + ((a - x) * i) / n, z + ((c - z) * i) / n) > y + ((b - y) * i) / n) return false;
    return true;
  };
  let dug = false;
  return {
    // what you meet now, or null; shut: in a room, below: under the valley, tunnel: the one you are in
    look({ pos, yaw, shut = false, below = false, tunnel = null }) {
      const out = dug && below && !tunnel;
      dug = Boolean(below && tunnel);
      if (out) return 'cathedral';
      if (below || shut) return null;
      if (land) for (const [id, p] of Object.entries(SPOTS)) if (Math.hypot(p.x - pos[0], p.z - pos[2]) < p.r) return id;
      for (const [id, p] of Object.entries(places)) {
        const [dx, dz] = [p.x - pos[0], p.z - pos[2]];
        const d = Math.hypot(dx, dz);
        if (d > SIGHTS[id].far || (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / (d || 1) < AHEAD) continue;
        if (p.spots.filter((q) => clear(pos, q)).length >= SIGHTS[id].part * p.spots.length) return id;
      }
      return null;
    },
  };
}
