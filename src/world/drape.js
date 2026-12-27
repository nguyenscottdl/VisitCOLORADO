// Snow as it settles: it falls straight down on what stands there, stays where something level holds it, thins to nothing at every edge and banks against the foot of walls

const TILE = 2.5;
// how deep it lies on top of things and against walls, in metres
const CAP = 0.2;
// and how much deeper yet far in from every edge, as on a broad roof
const HEAP = 0.3;
const BANK = 0.34;
// how far apart the points of the snow on the ground are, in metres
const STEP = 0.24;
const NONE = -1e6;
const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// smooth noise in 0..1 over the plane
function lump(x, z) {
  const h = (i, j) => {
    let s = (Math.imul(i, 374761393) ^ Math.imul(j, 668265263)) >>> 0;
    s = Math.imul(s ^ (s >>> 13), 1274126177) >>> 0;
    return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
  };
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const u = x - i;
  const v = z - j;
  const [a, b] = [u * u * (3 - 2 * u), v * v * (3 - 2 * v)];
  return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
}

// the distance in metres from every point to the nearest where seed is 0, no further than most, only crossing where pass allows
function spread(d, w, h, c, pass) {
  const [near, far] = [c, 1.414 * c];
  for (const way of [1, -1]) {
    // one step along the row, one across it, and the two corners behind
    const [side, back] = [way, way * w];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = way > 0 ? y * w + x : w * h - 1 - y * w - x;
      let best = d[k];
      if (!(best > 0)) continue;
      if (x > 0 && d[k - side] + near < best && pass(k, k - side)) best = d[k - side] + near;
      if (y > 0) {
        if (d[k - back] + near < best && pass(k, k - back)) best = d[k - back] + near;
        if (x > 0 && d[k - back - side] + far < best && pass(k, k - back - side)) best = d[k - back - side] + far;
        if (x < w - 1 && d[k - back + side] + far < best && pass(k, k - back + side)) best = d[k - back + side] + far;
      }
      d[k] = best;
    }
  }
}

// how far (x, z) is outside a room [x, z, w, d, turn]
const beyond = ([a, b, w, d, t = 0], x, z) => Math.max(Math.abs((x - a) * Math.cos(t) - (z - b) * Math.sin(t)) - w / 2, Math.abs((x - a) * Math.sin(t) + (z - b) * Math.cos(t)) - d / 2);
// parts: [{ layer, kind, position, index }] in metres; ground(x, z) is the ground there; bare: [[x, y, z, r]] are warm spots it never lies on; rooms: [[x, z, w, d, turn]] are floors it never banks up on, blown: { floor, at(x, z) } is how much the wind has carried onto them; returns the snow as one mesh with each point's depth and how boots press it (low), or null if none lies
export function drape(parts, { ground = () => 0, cell = null, seed = 0, bare = [], rooms = [], drifts = [], blown = null, reach = Infinity } = {}) {
  const solid = parts.filter((p) => p.layer === 'main' && !p.kind.startsWith('glow:'));
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { position: p } of solid)
    for (let i = 0; i < p.length; i += 3) {
      if (p[i] < x0) x0 = p[i];
      if (p[i] > x1) x1 = p[i];
      if (p[i + 2] < z0) z0 = p[i + 2];
      if (p[i + 2] > z1) z1 = p[i + 2];
    }
  if (!(x1 > x0)) return null;
  // no further from the middle than reach
  [x0, x1, z0, z1] = [Math.max(x0, -reach), Math.min(x1, reach), Math.max(z0, -reach), Math.min(z1, reach)];
  const c = cell ?? Math.min(0.16, Math.max(0.06, Math.max(x1 - x0, z1 - z0) / 520));
  (x0 -= 1.8), (z0 -= 1.8);
  const w = Math.ceil((x1 + 1.8 - x0) / c) + 1;
  const h = Math.ceil((z1 + 1.8 - z0) / c) + 1;
  const N = w * h;
  // the highest thing over each point, whether that is old snow, and the lowest thing near the ground
  const top = new Float32Array(N).fill(NONE);
  const old = new Uint8Array(N);
  const foot = new Uint8Array(N);
  // the highest face turned up within a shin of the ground, whatever hangs over it
  const nigh = new Float32Array(N).fill(NONE);
  const G = new Float32Array(N);
  // the ground read every few points and filled in between
  const E = 6;
  const gw = Math.ceil(w / E) + 1;
  const rough = Float32Array.from({ length: gw * (Math.ceil(h / E) + 1) }, (_, k) => ground(x0 + (k % gw) * E * c, z0 + Math.floor(k / gw) * E * c));
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++, k++) {
      const [a, b] = [Math.floor(i / E), Math.floor(j / E)];
      const [u, v, n] = [i / E - a, j / E - b, b * gw + a];
      G[k] = (rough[n] * (1 - u) + rough[n + 1] * u) * (1 - v) + (rough[n + gw] * (1 - u) + rough[n + gw + 1] * u) * v;
    }
  for (const { position: p, index, kind } of solid) {
    const snow = kind === 'snow' ? 1 : 0;
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, q] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      const [ax, ay, az, bx, by, bz, qx, qy, qz] = [(p[a] - x0) / c, p[a + 1], (p[a + 2] - z0) / c, (p[b] - x0) / c, p[b + 1], (p[b + 2] - z0) / c, (p[q] - x0) / c, p[q + 1], (p[q + 2] - z0) / c];
      const i0 = Math.ceil(Math.min(ax, bx, qx));
      const i1 = Math.floor(Math.max(ax, bx, qx));
      const j0 = Math.ceil(Math.min(az, bz, qz));
      const j1 = Math.floor(Math.max(az, bz, qz));
      if (i0 > i1 || j0 > j1) continue;
      const area = (bx - ax) * (qz - az) - (qx - ax) * (bz - az);
      if (Math.abs(area) < 1e-9) continue;
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const u = ((i - ax) * (qz - az) - (qx - ax) * (j - az)) / area;
          const v = ((bx - ax) * (j - az) - (i - ax) * (bz - az)) / area;
          if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
          const y = ay + u * (by - ay) + v * (qy - ay);
          const k = j * w + i;
          if (y > top[k]) (top[k] = y), (old[k] = snow);
          if (y < G[k] + 0.45 && y > G[k] - 1.2) (foot[k] = 1), area < 0 && !snow && y > nigh[k] && (nigh[k] = y);
        }
    }
  }
  const around = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
  const inner = (k) => k % w > 0 && k % w < w - 1 && k >= w && k < N - w;
  // snow spans a crack a hand wide between two things as high as each other
  const R = Math.max(1, Math.round(0.14 / c));
  for (const at of [top, nigh]) {
    const was = at.slice();
    for (let j = R; j < h - R; j++)
      for (let i = R; i < w - R; i++) {
        const k = j * w + i;
        const from = Math.max(was[k], G[k]);
        for (let n = 0; n < 4; n++) {
          const o = n === 0 ? 1 : n === 1 ? w : n === 2 ? w + 1 : w - 1;
          for (let a = 1; a <= R; a++) {
            const p = was[k - o * a];
            if (!(p > NONE)) continue;
            for (let b = 1; a + b <= R + 1; b++) {
              const q = was[k + o * b];
              const y = Math.min(p, q);
              if (y > NONE && Math.abs(p - q) < 0.04 && y > at[k] + 0.012 && y - from < 0.35) at[k] = y;
            }
          }
        }
      }
  }
  const joined = (k, n) => top[n] > NONE && Math.abs(top[n] - top[k]) < 1.25 * c + 0.015;

  // on top of things: held where the surface runs on round a point, deeper the further from its edge
  const deepIn = new Float32Array(N);
  const held = new Uint8Array(N);
  for (let k = 0; k < N; k++) {
    if (top[k] < G[k] + 0.07 || old[k] || !inner(k)) continue;
    let n = 0;
    for (const o of around) if (joined(k, k + o)) n++;
    held[k] = n >= 5 ? 1 : 0;
    deepIn[k] = n >= 8 ? 1e3 : 0;
  }
  spread(deepIn, w, h, c, (k, n) => held[k] && held[n] && joined(k, n));
  let thick = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    if (!held[k]) continue;
    const [i, j] = [k % w, Math.floor(k / w)];
    const steep = Math.hypot(joined(k, k + 1) && joined(k, k - 1) ? top[k + 1] - top[k - 1] : 0, joined(k, k + w) && joined(k, k - w) ? top[k + w] - top[k - w] : 0) / (2 * c);
    const q = Math.min(1, deepIn[k] / 0.3);
    const wave = 0.72 + 0.56 * lump((x0 + i * c) * 1.1 + seed, (z0 + j * c) * 1.1);
    thick[k] = Math.min(CAP * wave * Math.sqrt(1 - (1 - q) ** 2) + HEAP * wave * (1 - Math.exp(-(Math.min(9, deepIn[k]) ** 1.5) / 1.1)), 0.7 * deepIn[k]) * (1 - sm(0.45, 0.95, steep));
  }
  for (let n = 0; n < 2; n++) {
    const was = thick;
    thick = new Float32Array(was);
    for (let k = 0; k < N; k++) if (held[k] && deepIn[k] > 0) thick[k] = 0.4 * was[k] + 0.15 * (was[k - 1] + was[k + 1] + was[k - w] + was[k + w]);
  }

  // on the ground: banks round the foot of whatever stands on it
  const away = new Float32Array(N).fill(1e3);
  for (let k = 0; k < N; k++) if (foot[k] && top[k] > G[k] + 0.22 && !(nigh[k] > NONE && nigh[k] <= G[k] + 0.22)) away[k] = 0;
  // how much stands round each point, from running sums: a post gathers little, a wall a lot
  const sums = new Float32Array((w + 1) * (h + 1));
  for (let j = 0; j < h; j++) for (let i = 0, row = 0; i < w; i++) (row += away[j * w + i] === 0 ? 1 : 0), (sums[(j + 1) * (w + 1) + i + 1] = sums[j * (w + 1) + i + 1] + row);
  const E2 = Math.round(1.2 / c);
  const mass = (i, j) => {
    const [a, b, d, e] = [Math.max(0, i - E2), Math.max(0, j - E2), Math.min(w, i + E2 + 1), Math.min(h, j + E2 + 1)];
    return (sums[e * (w + 1) + d] - sums[b * (w + 1) + d] - sums[e * (w + 1) + a] + sums[b * (w + 1) + a]) / (2 * E2 + 1) ** 2;
  };
  spread(away, w, h, c, () => true);
  const bank = new Float32Array(N);
  for (let k = 0; k < N; k++) {
    if (away[k] > 1.7) continue;
    const [x, z] = [x0 + (k % w) * c, z0 + Math.floor(k / w) * c];
    if (rooms.some((q) => beyond(q, x, z) < STEP)) continue;
    const wave = 0.35 + 1.15 * lump(x * 0.55 + seed, z * 0.55 + 9);
    const big = 0.2 + 0.8 * sm(0.008, 0.09, mass(k % w, Math.floor(k / w)));
    bank[k] = BANK * wave * big * Math.exp(-((away[k] / (0.3 + 0.28 * wave)) ** 1.5));
  }
  // what the wind has laid up beside it: [x, z, sin, cos of its turn, across, along, how high]
  const laid = new Uint8Array(N);
  for (const [dx, dz, s, q, wide, long, high] of drifts) {
    const R = 0.62 * Math.hypot(wide, long);
    for (let j = Math.max(0, Math.floor((dz - R - z0) / c)); j <= Math.min(h - 1, Math.ceil((dz + R - z0) / c)); j++)
      for (let i = Math.max(0, Math.floor((dx - R - x0) / c)); i <= Math.min(w - 1, Math.ceil((dx + R - x0) / c)); i++) {
        const [x, z] = [x0 + i * c - dx, z0 + j * c - dz];
        const wob = 0.82 + 0.36 * lump((x + dx) * 0.9 + seed + 3, (z + dz) * 0.9);
        const [a, b] = [(x * q - z * s) / (0.5 * wide * wob), (x * s + z * q) / (0.5 * long * wob)];
        const l = a * a + b * b;
        if (l >= 1) continue;
        const k = j * w + i;
        laid[k] = 1;
        bank[k] = Math.max(bank[k], high * (1 - l) ** 1.5 * (0.65 + 0.7 * lump((x + dx) * 1.3 + 7, (z + dz) * 1.3 + seed)));
      }
  }

  for (const [bx, by, bz, br] of bare) {
    const reach = 1.35 * br;
    for (let j = Math.max(0, Math.floor((bz - reach - z0) / c)); j <= Math.min(h - 1, Math.ceil((bz + reach - z0) / c)); j++)
      for (let i = Math.max(0, Math.floor((bx - reach - x0) / c)); i <= Math.min(w - 1, Math.ceil((bx + reach - x0) / c)); i++) {
        const k = j * w + i;
        const [x, z] = [x0 + i * c, z0 + j * c];
        const left = sm(0.8 * br, reach, Math.hypot(x - bx, z - bz) + 0.4 * br * (lump(x * 1.7, z * 1.7) - 0.5));
        if (Math.abs(top[k] - by) < Math.max(1.4, 0.5 * br)) thick[k] *= left;
        bank[k] *= left;
      }
  }

  // what lies no higher than a bank is buried in it, and the snow slopes off its edges
  const bed = new Float32Array(N).fill(NONE);
  let buried = false;
  for (let k = 0; k < N; k++) {
    if (away[k] === 0 || away[k] > 1.7 || bank[k] < 0.03 || nigh[k] < G[k] - 0.02 || nigh[k] > G[k] + bank[k] + 0.06) continue;
    (bed[k] = nigh[k] + 0.012), (buried = true);
    if (top[k] < G[k] + 0.45) held[k] = 0;
  }
  const B = Math.max(1, Math.round(STEP / c));
  if (buried) {
    // each point of the coarse sheet clears the highest thing round it
    const was = bed.slice();
    for (let j = B; j < h - B; j++)
      for (let i = B; i < w - B; i++) {
        let m = NONE;
        for (let b = -B; b <= B; b++) for (let a = -B; a <= B; a++) m = Math.max(m, was[(j + b) * w + i + a]);
        bed[j * w + i] = m;
      }
    for (const way of [1, -1])
      for (let q = 0; q < N; q++) {
        const k = way > 0 ? q : N - 1 - q;
        if (!inner(k)) continue;
        bed[k] = Math.max(bed[k], bed[k - way] - 0.9 * c, bed[k - way * w] - 0.9 * c, bed[k - way * (w + 1)] - 1.27 * c, bed[k - way * (w - 1)] - 1.27 * c);
      }
  }
  const under = (k) => Math.max(G[k], bed[k]);
  for (let k = 0; k < N; k++) if (bed[k] > G[k]) bank[k] = Math.max(G[k] + bank[k] - bed[k], 0.1 * sm(0, 0.05, bed[k] - G[k]));

  // the sheets, each with only the points it uses; low: 1 on the ground, 0.5 over a floor or something low, 0 out of a boot's reach
  const out = { p: [], n: [], uv: [], deep: [], low: [], idx: [] };
  const sheet = (use, base, deep, sink, low, B = 1) => {
    const at = new Int32Array(N).fill(-1);
    const S = (k) => base(k) + deep[k];
    const point = (k) => {
      if (at[k] >= 0) return at[k];
      const [x, z] = [x0 + (k % w) * c, z0 + Math.floor(k / w) * c];
      const slope = (o) => (use(k + o) && use(k - o) ? S(k - o) - S(k + o) : use(k + o) ? 2 * (S(k) - S(k + o)) : use(k - o) ? 2 * (S(k - o) - S(k)) : 0);
      const [nx, nz] = [slope(B), slope(w * B)];
      const l = Math.hypot(nx, 2 * c * B, nz);
      out.p.push(x, S(k) - sink(k), z);
      out.n.push(nx / l, (2 * c * B) / l, nz / l);
      out.uv.push(x / TILE, z / TILE);
      out.deep.push(deep[k]);
      out.low.push(low(k));
      return (at[k] = out.deep.length - 1);
    };
    for (let j = B; j < h - 2 * B; j += B)
      for (let i = B; i < w - 2 * B; i += B) {
        const k = j * w + i;
        if (!use(k)) continue;
        const q = [k, k + B, k + w * B, k + w * B + B];
        if (!q.every(use) || !q.some((n) => deep[n] > 0.012)) continue;
        if (Math.max(...q.map(base)) - Math.min(...q.map(base)) > 2.2 * c * B + 0.03) continue;
        const [a, b, d, e] = q.map(point);
        out.idx.push(a, d, b, b, d, e);
      }
  };
  sheet((k) => held[k] === 1, (k) => top[k], thick, (k) => (thick[k] < 0.004 ? 0.006 : 0), (k) => (top[k] < G[k] + 0.45 ? 0.5 : 0));
  sheet((k) => (away[k] < 1.7 || laid[k]) && (away[k] > 0 || around.some((o) => away[k + o * B] > 0)), under, bank, (k) => 0.045 * sm(0.09, 0.02, bank[k]), () => 1, B);
  if (blown) {
    // carried in over a floor, burying what lies flat on it
    const lies = new Float32Array(N);
    const sill = new Float32Array(N);
    for (let k = 0; k < N; k++) {
      const [x, z] = [x0 + (k % w) * c, z0 + Math.floor(k / w) * c];
      // and a step out over the sill, down to the ground's own
      const out = Math.min(...rooms.map((q) => Math.max(0, beyond(q, x, z))));
      sill[k] = sm(0.1, 1, out);
      if (out < 1) lies[k] = 0.3 * blown.at(x, z) * (0.6 + 0.8 * lump(x * 1.3 + seed, z * 1.3));
    }
    sheet((k) => lies[k] > 0, (k) => Math.max(blown.floor * (1 - sill[k]) + (under(k) - 0.05) * sill[k], nigh[k] < blown.floor + 0.1 ? nigh[k] : NONE), lies, (k) => 0.02 * sm(0.03, 0.005, lies[k]), () => 0.5, Math.max(1, Math.round(0.16 / c)));
  }
  if (!out.idx.length) return null;
  return { position: new Float32Array(out.p), normal: new Float32Array(out.n), uv: new Float32Array(out.uv), deep: new Float32Array(out.deep), low: new Float32Array(out.low), index: new Uint32Array(out.idx) };
}
