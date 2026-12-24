// What is built stops you where it stands: the columns of it at waist height, found from its own shapes

const CELL = 0.15;
const [LOW, HIGH] = [0.45, 1.2];
// how many of the band's steps a column must fill to be in your way
const FULL = 3;
const SOFT = new Set(['snow', 'ice', 'blanket', 'cloth', 'china', 'circuit']);

// parts of a built thing where at (a matrix's elements) puts it; floor(x, z) is what you stand on there, walls the blocks that already stop you; returns [x, z, x, z…]
export function columns(parts, at, floor, walls = []) {
  const m = at;
  const found = new Map();
  const heights = new Map();
  const under = (i, j) => {
    const k = i * 65536 + j;
    if (!heights.has(k)) heights.set(k, floor((i + 0.5) * CELL, (j + 0.5) * CELL));
    return heights.get(k);
  };
  for (const { kind, position: p, index } of parts) {
    if (SOFT.has(kind) || kind.startsWith('glow:')) continue;
    const n = p.length / 3;
    const w = new Float32Array(p.length);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) w[i * 3 + c] = m[c] * p[i * 3] + m[4 + c] * p[i * 3 + 1] + m[8 + c] * p[i * 3 + 2] + m[12 + c];
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      const [y0, y1] = [Math.min(w[a + 1], w[b + 1], w[c + 1]), Math.max(w[a + 1], w[b + 1], w[c + 1])];
      const g = under(Math.floor(w[a] / CELL), Math.floor(w[a + 2] / CELL));
      if (y1 < g - 3 || y0 > g + 5) continue;
      const long = Math.max(y1 - y0, Math.max(w[a], w[b], w[c]) - Math.min(w[a], w[b], w[c]), Math.max(w[a + 2], w[b + 2], w[c + 2]) - Math.min(w[a + 2], w[b + 2], w[c + 2]));
      const q = Math.max(1, Math.ceil(long / CELL));
      for (let s = 0; s <= q; s++) for (let u = 0; s + u <= q; u++) {
        const [e, f, h] = [s / q, u / q, (q - s - u) / q];
        const x = w[a] * e + w[b] * f + w[c] * h;
        const z = w[a + 2] * e + w[b + 2] * f + w[c + 2] * h;
        const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
        const up = w[a + 1] * e + w[b + 1] * f + w[c + 1] * h - under(i, j);
        if (up <= LOW || up >= HIGH) continue;
        const k = i * 65536 + j;
        found.set(k, (found.get(k) ?? 0) | (1 << Math.floor(up / CELL)));
      }
    }
  }
  const out = [];
  for (const [k, bits] of found) {
    let full = 0;
    for (let b = bits; b; b &= b - 1) full++;
    if (full < FULL) continue;
    const i = Math.round(k / 65536);
    const j = k - i * 65536;
    const [x, z] = [(i + 0.5) * CELL, (j + 0.5) * CELL];
    const held = walls.some((q) => {
      if (q.lo !== undefined || q.hi !== undefined) return false;
      const [dx, dz, c, s] = [x - q.x, z - q.z, Math.cos(q.yaw ?? 0), Math.sin(q.yaw ?? 0)];
      return Math.abs(c * dx - s * dz) < q.w / 2 && Math.abs(s * dx + c * dz) < q.d / 2;
    });
    if (!held) out.push(x, z);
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
