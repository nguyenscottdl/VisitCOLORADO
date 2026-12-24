// Whether a hill stands between you and a whole place or piece of ground, so it need not be drawn

// metres within which a place always shows, how far the ground must clear the line, and steps along it
const NEAR = 90;
const CLEAR = 1.5;
const STEP = 9;

// height(x, z): the ground; eye [x, y, z]; it: { x, z, r, top } with top its highest point; lift: metres you may climb before the next look, gap: metres between lines
export function behind(height, [ex, y, ez], { x, z, r, top }, { lift = 0, gap = 6 } = {}) {
  const ey = y + lift;
  const d = Math.hypot(x - ex, z - ez);
  if (d <= r + NEAR) return false;
  const [nx, nz] = [(x - ex) / d, (z - ez) / d];
  // lines to its near edge at its top: across its width, close enough together that no gap slips between
  const lines = Math.max(r < 9 ? 3 : 5, Math.ceil((2 * r) / gap) | 1);
  for (let i = 0; i < lines; i++) {
    const side = r * ((2 * i) / (lines - 1) - 1);
    const [tx, tz] = [x - nz * side, z + nx * side];
    const far = Math.hypot(tx - ex, tz - ez);
    let blocked = false;
    for (let s = STEP; s < far - r; s += STEP) {
      const k = s / far;
      if (height(ex + (tx - ex) * k, ez + (tz - ez) * k) > ey + (top - ey) * k + CLEAR) {
        blocked = true;
        break;
      }
    }
    if (!blocked) return false;
  }
  return true;
}

// a structure's pieces, standing by the matrix at, as heaps SQUARE metres wide, each { x, z, r, top }, the tallest first; it: { x, z, r }, for what else lies about it up to a car's height
const SQUARE = 10;
export function heaps(parts, at, it) {
  const by = new Map();
  const put = (x, y, z) => {
    const k = Math.floor(x / SQUARE) * 65536 + Math.floor(z / SQUARE);
    const b = by.get(k);
    if (!b) by.set(k, [x, x, z, z, y]);
    else (b[0] = Math.min(b[0], x)), (b[1] = Math.max(b[1], x)), (b[2] = Math.min(b[2], z)), (b[3] = Math.max(b[3], z)), (b[4] = Math.max(b[4], y));
  };
  for (const { layer, position: p, index } of parts) {
    if (layer !== 'main') continue;
    const w = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) for (let c = 0; c < 3; c++) w[i + c] = at[c] * p[i] + at[4 + c] * p[i + 1] + at[8 + c] * p[i + 2] + at[12 + c];
    for (let t = 0; t < index.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const [a, b] = [index[t + e] * 3, index[t + ((e + 1) % 3)] * 3];
        // long edges leave their mark in every square they cross
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(w[b] - w[a]), Math.abs(w[b + 2] - w[a + 2])) / (SQUARE / 2)));
        for (let q = 0; q < n; q++) put(w[a] + ((w[b] - w[a]) * q) / n, w[a + 1] + ((w[b + 1] - w[a + 1]) * q) / n, w[a + 2] + ((w[b + 2] - w[a + 2]) * q) / n);
      }
  }
  const out = [...by.values()].map(([x0, x1, z0, z1, top]) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 + 0.5, top }));
  out.push({ x: it.x, z: it.z, r: 0.8 * it.r, top: at[13] + 3 });
  return out.sort((a, b) => b.top - a.top);
}

// how much of a thing's own light comes through the air to an eye at height ey from height y, d metres off: air [density, fall] for the ground fog and the haze in turn
export function through(ey, y, d, air) {
  let tau = 0;
  for (let i = 0; i < air.length; i += 2) {
    const k = air[i + 1] * (y - ey);
    tau += air[i] * Math.hypot(d, y - ey) * Math.exp(-air[i + 1] * Math.max(ey, 0)) * (Math.abs(k) > 1e-4 ? (1 - Math.exp(-k)) / k : 1);
  }
  return Math.exp(-tau);
}
