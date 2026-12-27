// What is built stops you where it stands: the columns of it at waist height, found from its own shapes

const CELL = 0.15;
const [LOW, HIGH] = [0.45, 1.2];
// how many of the band's steps a column must fill to be in your way
const FULL = 3;
const SOFT = new Set(['snow', 'ice', 'blanket', 'cloth', 'china', 'circuit']);

// parts of a built thing where at (a matrix's elements) puts it; floor(x, z) is what you stand on there, walls the blocks that already stop you; returns [x, z, x, z…]
export function columns(parts, at, floor, walls = []) {
  const m = at;
  // the ground and what fills it, in squares of 64 cells: { g: heights, b: the steps filled }
  const tiles = new Map();
  let [last, here] = [NaN, null];
  const tile = (i, j) => {
    const k = (i >> 6) * 65536 + (j >> 6);
    if (k === last) return here;
    here = tiles.get(k);
    if (!here) tiles.set(k, (here = { g: new Float64Array(4096).fill(NaN), b: new Int32Array(4096) }));
    last = k;
    return here;
  };
  const under = (i, j) => {
    const { g } = tile(i, j);
    const q = ((i & 63) << 6) | (j & 63);
    return g[q] === g[q] ? g[q] : (g[q] = floor((i + 0.5) * CELL, (j + 0.5) * CELL));
  };
  const seen = [];
  for (const { kind, position: p, index } of parts) {
    if (SOFT.has(kind) || kind.startsWith('glow:')) continue;
    const w = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) {
      const [x, y, z] = [p[i], p[i + 1], p[i + 2]];
      w[i] = m[0] * x + m[4] * y + m[8] * z + m[12];
      w[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      w[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    }
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = [w[a], w[a + 1], w[a + 2], w[b], w[b + 1], w[b + 2], w[c], w[c + 1], w[c + 2]];
      const [y0, y1] = [Math.min(ay, by, cy), Math.max(ay, by, cy)];
      const g = under(Math.floor(ax / CELL), Math.floor(az / CELL));
      if (y1 < g - 3 || y0 > g + 5) continue;
      const [x0, x1, z0, z1] = [Math.min(ax, bx, cx), Math.max(ax, bx, cx), Math.min(az, bz, cz), Math.max(az, bz, cz)];
      const q = Math.max(1, Math.ceil(Math.max(y1 - y0, x1 - x0, z1 - z0) / CELL));
      // of a tall face only the part near the ground counts
      let [lo, hi] = [-Infinity, Infinity];
      if (y1 - y0 > 6) {
        [lo, hi] = [Infinity, -Infinity];
        for (let i = Math.floor(x0 / CELL) - 3; i <= x1 / CELL + 3; i += 3) for (let j = Math.floor(z0 / CELL) - 3; j <= z1 / CELL + 3; j += 3) { const v = under(i, j); if (v < lo) lo = v; if (v > hi) hi = v; }
        (lo += LOW - 1), (hi += HIGH + 1);
      }
      for (let s = 0; s <= q; s++) {
        const e = s / q;
        let [from, to] = [0, q - s];
        if (hi < Infinity) {
          const [y, d] = [ay * e + cy * ((q - s) / q), (by - cy) / q];
          if (Math.abs(d) < 1e-9) { if (y < lo || y > hi) continue; } else {
            const [u0, u1] = d > 0 ? [(lo - y) / d, (hi - y) / d] : [(hi - y) / d, (lo - y) / d];
            (from = Math.max(from, Math.floor(u0))), (to = Math.min(to, Math.ceil(u1)));
          }
        }
        for (let u = from; u <= to; u++) {
          const f = u / q;
          const h = (q - s - u) / q;
          const i = Math.floor((ax * e + bx * f + cx * h) / CELL);
          const j = Math.floor((az * e + bz * f + cz * h) / CELL);
          const up = ay * e + by * f + cy * h - under(i, j);
          if (up <= LOW || up >= HIGH) continue;
          const { b: bits } = tile(i, j);
          const k = ((i & 63) << 6) | (j & 63);
          if (!bits[k]) seen.push(i, j);
          bits[k] |= 1 << Math.floor(up / CELL);
        }
      }
    }
  }
  const out = [];
  const near = walls.filter((q) => q.lo === undefined && q.hi === undefined).map((q) => [q.x, q.z, Math.cos(q.yaw ?? 0), Math.sin(q.yaw ?? 0), q.w / 2, q.d / 2]);
  for (let n = 0; n < seen.length; n += 2) {
    const [i, j] = [seen[n], seen[n + 1]];
    let full = 0;
    for (let b = tile(i, j).b[((i & 63) << 6) | (j & 63)]; b; b &= b - 1) full++;
    if (full < FULL) continue;
    const [x, z] = [(i + 0.5) * CELL, (j + 0.5) * CELL];
    if (!near.some(([a, b, c, s, w, d]) => Math.abs(c * (x - a) - s * (z - b)) < w && Math.abs(s * (x - a) + c * (z - b)) < d)) out.push(x, z);
  }
  return Float32Array.from(out);
}

// lists of columns as round posts for the walker: near(x, z, r)
export function bulk(lists) {
  const cells = new Map();
  for (const list of lists) for (let i = 0; i < list.length; i += 2) {
    const k = Math.floor(list[i] / 2) * 65536 + Math.floor(list[i + 1] / 2);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push({ x: list[i], z: list[i + 1], r: 0.7 * CELL });
  }
  return {
    near(x, z, r) {
      const hit = [];
      for (let i = Math.floor((x - r - CELL) / 2); i <= Math.floor((x + r + CELL) / 2); i++)
        for (let j = Math.floor((z - r - CELL) / 2); j <= Math.floor((z + r + CELL) / 2); j++) for (const q of cells.get(i * 65536 + j) ?? []) if (Math.hypot(q.x - x, q.z - z) < q.r + r) hit.push(q);
      return hit;
    },
  };
}

// what you can step on low over the ground: the kinds of it that sound of wood and of metal
const [WOOD, METAL] = [/^(wood|dark|plank|shingle|log|bark|tatami|cedar|leafwood)/, /^(steel|iron|rust|corr|armour|hull|lead|brass)/];
const TREAD = 0.15;
const cellOf = (x, z) => (Math.floor(x / TREAD) + 8192) * 16384 + Math.floor(z / TREAD) + 8192;
// the squares of ground under boards, plates and slabs lying on it, for trodden(): from a hair over the ground up to a high step
export function treads(parts, at, ground) {
  const m = at;
  const found = new Map();
  for (const { kind, position: p, index } of parts) {
    if (SOFT.has(kind) || kind.startsWith('glow:') || /^(heath|hedge|vine|needles|leaf(?!wood)|rock|cobweb|petal|rope|void|dirt|scrap|glasspane|puddle|lining)/.test(kind)) continue;
    const what = WOOD.test(kind) ? 0 : METAL.test(kind) ? 1 : 2;
    for (let t = 0; t < index.length; t += 3) {
      const [i, j, k] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      const [ix, iy, iz, jx, jy, jz, kx, ky, kz] = [p[i], p[i + 1], p[i + 2], p[j], p[j + 1], p[j + 2], p[k], p[k + 1], p[k + 2]];
      // flat ones only
      const flat = Math.max(iy, jy, ky) - Math.min(iy, jy, ky);
      const wide = Math.max(Math.abs(ix - jx), Math.abs(ix - kx), Math.abs(iz - jz), Math.abs(iz - kz));
      if (flat > 0.35 * wide || Math.abs((jx - ix) * (kz - iz) - (kx - ix) * (jz - iz)) < 0.004) continue;
      const ay = m[1] * ix + m[5] * iy + m[9] * iz + m[13];
      const [ax, az] = [m[0] * ix + m[4] * iy + m[8] * iz + m[12], m[2] * ix + m[6] * iy + m[10] * iz + m[14]];
      if (Math.abs(ay - ground(ax, az) - 0.25) > 0.9) continue;
      const [bx, by, bz] = [m[0] * jx + m[4] * jy + m[8] * jz + m[12], m[1] * jx + m[5] * jy + m[9] * jz + m[13], m[2] * jx + m[6] * jy + m[10] * jz + m[14]];
      const [cx, cy, cz] = [m[0] * kx + m[4] * ky + m[8] * kz + m[12], m[1] * kx + m[5] * ky + m[9] * kz + m[13], m[2] * kx + m[6] * ky + m[10] * kz + m[14]];
      const q = Math.max(1, Math.ceil((2 * wide) / TREAD));
      for (let s = 0; s <= q; s++) for (let u = 0; s + u <= q; u++) {
        const e = s / q;
        const f = u / q;
        const h = (q - s - u) / q;
        const x = ax * e + bx * f + cx * h;
        const z = az * e + bz * f + cz * h;
        const up = ay * e + by * f + cy * h - ground(x, z);
        if (up > 0.005 && up < 0.5) found.set(cellOf(x, z), what);
      }
    }
  }
  const out = new Int32Array(found.size);
  let n = 0;
  for (const [k, what] of found) out[n++] = k * 4 + what;
  return out;
}
// lists of treads as one: (x, z) → 'wood', 'metal' or 'stone', null where snow or earth is under you
export function trodden(lists) {
  const all = new Map();
  for (const list of lists) for (const q of list) all.set(q >> 2, q & 3);
  return (x, z) => ['wood', 'metal', 'stone'][all.get(cellOf(x, z))] ?? null;
}
