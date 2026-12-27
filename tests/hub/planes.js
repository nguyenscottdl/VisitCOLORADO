// Where two surfaces of a built thing lie in one plane and look the same way, so neither can be drawn before the other and they flicker

import { BOTH } from '../../src/world/stuff.js';

// parts: [{ kind, position, index, color }]; returns [{ kinds, at, area, tone }], the widest first; under(x, z) is the ground, what lies below it is not looked at
export function fights(parts, { step = 0.03, near = 0.00005, under = () => -1e9, least = 0.004, seen = () => true } = {}) {
  const first = new Map();
  const [next, deep, who] = [[], [], []];
  const [tris, found] = [[], new Map()];
  const p = new Float64Array(9);
  for (const { kind, position: q, index, color } of parts) {
    const sides = BOTH.has(kind) ? 2 : 1;
    for (let k = 0; k < index.length; k += 3) {
      for (let i = 0; i < 3; i++) for (let c = 0; c < 3; c++) p[i * 3 + c] = q[index[k + i] * 3 + c];
      const [ax, ay, az, bx, by, bz] = [p[3] - p[0], p[4] - p[1], p[5] - p[2], p[6] - p[0], p[7] - p[1], p[8] - p[2]];
      const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const l = Math.hypot(...n);
      if (l < 1e-5) continue;
      for (let c = 0; c < 3; c++) n[c] /= l;
      const c = Math.abs(n[0]) > Math.abs(n[1]) && Math.abs(n[0]) > Math.abs(n[2]) ? 0 : Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2;
      const [u, v] = [(c + 1) % 3, (c + 2) % 3];
      const id = tris.length;
      const [u0, u1, u2, v0, v1, v2] = [p[u], p[3 + u], p[6 + u], p[v], p[3 + v], p[6 + v]];
      const d = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
      let used = false;
      const [i0, i1, j0, j1] = [Math.min(u0, u1, u2), Math.max(u0, u1, u2), Math.min(v0, v1, v2), Math.max(v0, v1, v2)].map((w, i) => (i % 2 ? Math.floor : Math.ceil)(w / step - 0.3719));
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const [x, y] = [(i + 0.3719) * step, (j + 0.3719) * step];
        const a = ((x - u0) * (v2 - v0) - (u2 - u0) * (y - v0)) / d;
        const b = ((u1 - u0) * (y - v0) - (x - u0) * (v1 - v0)) / d;
        if (a <= 0 || b <= 0 || a + b >= 1) continue;
        const at = p[c] + a * (p[3 + c] - p[c]) + b * (p[6 + c] - p[c]);
        for (let s = 0; s < sides; s++) {
          const key = ((i + 40000) * 80000 + j + 40000) * 6 + c * 2 + ((n[c] > 0) !== (s === 1) ? 1 : 0);
          for (let o = first.get(key) ?? -1; o >= 0; o = next[o]) {
            if (Math.abs(deep[o] - at) > near || who[o] === id) continue;
            const t = tris[who[o]];
            const dot = t.n[0] * n[0] + t.n[1] * n[1] + t.n[2] * n[2];
            if (Math.abs(dot) < 0.9998) continue;
            const w = [0, 0, 0];
            [w[c], w[u], w[v]] = [at, x, y];
            if (w[1] < under(w[0], w[2]) || !(seen(w, n) || (sides > 1 && seen(w, n.map((e) => -e))))) continue;
            const kinds = [t.kind, kind].sort().join(' + ');
            const name = `${kinds}|${w.map((e) => Math.round(e / 0.6)).join()}`;
            const e = found.get(name) ?? { kinds, at: w.map((e) => +e.toFixed(2)), n: n.map((e) => +e.toFixed(1)), area: 0, tone: 0, top: (at - deep[o]) * n[c] > 0 ? kind : t.kind, by: Math.abs(at - deep[o]) };
            e.area += (step * step) / Math.abs(n[c]);
            if (color && t.color) for (let q = 0; q < 3; q++) e.tone = Math.max(e.tone, Math.abs(color[index[k] * 3 + q] - t.color[q]));
            found.set(name, e);
          }
          next.push(first.get(key) ?? -1), deep.push(at), who.push(id), first.set(key, next.length - 1);
          used = true;
        }
      }
      if (used) tris.push({ n, kind, color: color && [color[index[k] * 3], color[index[k] * 3 + 1], color[index[k] * 3 + 2]] });
    }
  }
  return [...found.values()].filter((e) => e.area >= least).sort((a, b) => b.area - a.area);
}

// what the open air about start reaches in a built thing, by cells; the answer tells whether a surface at p looking along n is met by it
export function airFrom(parts, start, { cell = 0.1, room = 0.4, box = null } = {}) {
  const [lo, hi] = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
  if (box) for (let c = 0; c < 3; c++) (lo[c] = box[0][c]), (hi[c] = box[1][c]);
  else for (const { position: q } of parts) for (let i = 0; i < q.length; i++) (lo[i % 3] = Math.min(lo[i % 3], q[i] - room)), (hi[i % 3] = Math.max(hi[i % 3], q[i] + room));
  const n = lo.map((v, c) => Math.ceil((hi[c] - v) / cell) + 1);
  const grid = new Uint8Array(n[0] * n[1] * n[2]);
  const at = (x, y, z) => {
    const [i, j, k] = [Math.floor((x - lo[0]) / cell), Math.floor((y - lo[1]) / cell), Math.floor((z - lo[2]) / cell)];
    return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : (i * n[1] + j) * n[2] + k;
  };
  for (const { position: p, index } of parts) {
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = [index[k] * 3, index[k + 1] * 3, index[k + 2] * 3];
      let most = 0;
      for (let e = 0; e < 3; e++) most = Math.max(most, Math.max(p[a + e], p[b + e], p[c + e]) - Math.min(p[a + e], p[b + e], p[c + e]));
      const m = Math.max(1, Math.ceil(most / (0.7 * cell)));
      for (let s = 0; s <= m; s++) for (let t = 0; s + t <= m; t++) {
        const [e, g, h] = [s / m, t / m, (m - s - t) / m];
        const o = at(p[a] * e + p[b] * g + p[c] * h, p[a + 1] * e + p[b + 1] * g + p[c + 1] * h, p[a + 2] * e + p[b + 2] * g + p[c + 2] * h);
        if (o >= 0) grid[o] = 1;
      }
    }
  }
  const from = at(...(start ?? [lo[0] + cell / 2, hi[1] - cell / 2, lo[2] + cell / 2]));
  const todo = from < 0 ? [] : [from];
  if (from >= 0) grid[from] = 2;
  const steps = [n[1] * n[2], n[2], 1];
  while (todo.length) {
    const o = todo.pop();
    const where = [Math.floor(o / steps[0]), Math.floor(o / n[2]) % n[1], o % n[2]];
    for (let c = 0; c < 3; c++) for (const s of [-1, 1]) {
      if (where[c] + s < 0 || where[c] + s >= n[c]) continue;
      const q = o + s * steps[c];
      if (!grid[q]) (grid[q] = 2), todo.push(q);
    }
  }
  return (p, d) => [1.1, 1.8].some((k) => grid[at(p[0] + d[0] * k * cell, p[1] + d[1] * k * cell, p[2] + d[2] * k * cell)] === 2);
}
