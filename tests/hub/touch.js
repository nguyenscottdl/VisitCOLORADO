// What a built thing's pieces touch, by 6 cm cells of their real surfaces: which hang in the air, and which wires end in it

let CELL = 0.06;
const SIZE = 1 << 24;
const KEY = new Float64Array(SIZE);
const OWN = new Int32Array(SIZE);

// builds one thing on a forge made by make(), noting where each wire and cable runs
export function built(make, build, under, kinds = ['rubber']) {
  const f = make();
  const wires = [];
  const tube = f.tube;
  f.tube = (kind, pts, rad, n, o = {}) => {
    const long = Math.hypot(...pts[0].map((v, i) => pts.at(-1)[i] - v));
    // a sleeve round a post is no wire
    if (typeof rad === 'number' && rad > 0.12) return tube(kind, pts, rad, n, o);
    if (kinds.includes(kind) || (n === 4 && o.cap === false && Array.isArray(pts) && pts.length > 5)) if (long > 0.5) wires.push({ kind, n: pts.length, ends: [f.out(pts[0]), f.out(pts.at(-1))], rad: Array.isArray(rad) ? rad[0] : rad });
    return tube(kind, pts, rad, n, o);
  };
  build(f, under);
  return { f, wires };
}

// parts: [{ kind, position, index }], machine(x, z) where a loaded model stands; returns { loose: pieces that hang on nothing, free: wire ends that reach nothing }
export function touching(parts, under, wires = [], machine = () => false, cell = 0.06) {
  CELL = cell;
  KEY.fill(0);
  const up = [];
  const root = (i) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  const join = (a, b) => ((a = root(a)), (b = root(b)), a !== b && (up[a] = b));
  const boxes = [];
  const slot = (key) => {
    let h = Math.imul(key % 4294967291 | 0, 2654435761) >>> 8;
    while (KEY[h] && KEY[h] !== key) h = (h + 1) & (SIZE - 1);
    return h;
  };
  const keyOf = (x, y, z) => ((Math.floor(x / CELL) + 16384) * 32768 + (Math.floor(y / CELL) + 4096)) * 32768 + (Math.floor(z / CELL) + 16384) + 1;
  for (const { kind, position: p, index } of parts) {
    const n = p.length / 3;
    const to = Int32Array.from({ length: n }, (_, i) => i);
    const top = (i) => {
      while (to[i] !== i) i = to[i] = to[to[i]];
      return i;
    };
    const seen = new Map();
    for (let i = 0; i < n; i++) {
      const key = ((Math.round(p[i * 3] * 400) + 65536) * 131072 + (Math.round(p[i * 3 + 1] * 400) + 65536)) * 131072 + Math.round(p[i * 3 + 2] * 400) + 65536;
      const o = seen.get(key);
      if (o === undefined) seen.set(key, i);
      else to[top(i)] = top(o);
    }
    for (let k = 0; k < index.length; k += 3) (to[top(index[k])] = top(index[k + 1])), (to[top(index[k + 1])] = top(index[k + 2]));
    const ids = new Map();
    for (let k = 0; k < index.length; k += 3) {
      const r = top(index[k]);
      let id = ids.get(r);
      if (id === undefined) {
        ids.set(r, (id = up.length));
        up.push(id);
        boxes.push({ kind, lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], held: false });
      }
      const b = boxes[id];
      const [i, j, l] = [index[k] * 3, index[k + 1] * 3, index[k + 2] * 3];
      let most = 0;
      for (let c = 0; c < 3; c++) {
        const [u, v, w] = [p[i + c], p[j + c], p[l + c]];
        const [a, d] = [Math.min(u, v, w), Math.max(u, v, w)];
        if (a < b.lo[c]) b.lo[c] = a;
        if (d > b.hi[c]) b.hi[c] = d;
        most = Math.max(most, d - a);
      }
      for (const q of [i, j, l]) if (!b.held && p[q + 1] - under(p[q], p[q + 2]) < 0.05) b.held = true;
      const m = Math.max(1, Math.ceil(most / (0.8 * CELL)));
      for (let s = 0; s <= m; s++)
        for (let t = 0; s + t <= m; t++) {
          const [e, g, h] = [s / m, t / m, (m - s - t) / m];
          const key = keyOf(p[i] * e + p[j] * g + p[l] * h, p[i + 1] * e + p[j + 1] * g + p[l + 1] * h, p[i + 2] * e + p[j + 2] * g + p[l + 2] * h);
          const at = slot(key);
          if (KEY[at]) OWN[at] !== id && join(OWN[at], id);
          else (KEY[at] = key), (OWN[at] = id);
        }
    }
  }
  const near = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) near.push((a * 32768 + b) * 32768 + c);
  const half = near.slice(14);
  for (let h = 0; h < SIZE; h++) if (KEY[h]) for (const d of half) {
    const at = slot(KEY[h] + d);
    if (KEY[at]) join(OWN[h], OWN[at]);
  }
  const held = new Set(boxes.map((b, i) => (b.held ? root(i) : -1)));
  const loose = boxes.filter((b, i) => !held.has(root(i)) && Math.max(...b.hi.map((v, c) => v - b.lo[c])) > 0.03);
  // a wire's end is caught where something that is not that wire lies within a hand of it, or it lies on the ground, or hangs straight down from its other end
  const free = [];
  for (const w of wires) {
    const caught = w.ends.map(([x, y, z]) => {
      if (y - under(x, z) < 0.1 || machine(x, z)) return true;
      const near2 = new Set();
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) {
        const at = slot(keyOf(x + a * CELL, y + b * CELL, z + c * CELL));
        if (KEY[at]) near2.add(OWN[at]);
      }
      w.own ??= boxes.findIndex((b) => b.kind === w.kind && w.ends.every((e) => e.every((v, c) => v > b.lo[c] - 0.06 && v < b.hi[c] + 0.06)) && [0, 1, 2].every((c) => b.hi[c] - b.lo[c] < Math.abs(w.ends[0][c] - w.ends[1][c]) + 2.5));
      near2.delete(w.own);
      return near2.size > 0;
    });
    const [p, q] = w.ends;
    const hangs = (a, b) => b[1] < a[1] - 0.3 && Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.45 * (a[1] - b[1]);
    if (caught[0] && caught[1]) continue;
    if ((caught[0] && hangs(p, q)) || (caught[1] && hangs(q, p))) continue;
    free.push({ kind: w.kind, n: w.n, end: caught[0] ? q : p, other: caught[0] ? p : q, both: !caught[0] && !caught[1] });
  }
  return { loose, free };
}
