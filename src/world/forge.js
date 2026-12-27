// The forge: pieces of timber, stone, metal, snow and ice, each cut with real edges and wear, gathered into one mesh per material

const TAU = Math.PI * 2;
// how a structure has fared: how far it leans, how many pieces are gone or snapped, how much it sags, how deep the snow lies on it, and how loose its pieces sit
export const STATES = {
  normal: { lean: 0.012, gone: 0, snap: 0.04, sag: 0.02, snow: 0.7, loose: 0.004 },
  snowed: { lean: 0.025, gone: 0.01, snap: 0.05, sag: 0.05, snow: 1.7, loose: 0.006 },
  crooked: { lean: 0.13, gone: 0.09, snap: 0.16, sag: 0.16, snow: 0.9, loose: 0.022 },
  destroyed: { lean: 0.3, gone: 0.42, snap: 0.6, sag: 0.4, snow: 1.1, loose: 0.05 },
};
// metres per texture repeat; wood kinds lay one board of the texture's thirteen along each piece
const TILE = { concrete: 3, slab: 3, stone: 2.6, rock: 4, steel: 2.4, rust: 1.6, iron: 2, corr: 2, snow: 2.5, container: 3 };
const WOOD = new Set(['wood', 'paint', 'dark', 'log', 'shingle', 'bark']);
const ROWS = 13;
const REPEAT = 2.2;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// the triangles of a flat outline [x, y, …]: a fan where it only bulges, cut ear by ear where it has a notch
function ears(pts) {
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  const n = pts.length;
  let all = 0;
  for (let i = 1; i < n - 1; i++) all += turn(pts[0], pts[i], pts[i + 1]);
  const way = Math.sign(all) || 1;
  const fan = [];
  let clean = true;
  for (let i = 1; i < n - 1; i++) (clean &&= way * turn(pts[0], pts[i], pts[i + 1]) >= -1e-9), fan.push([0, i, i + 1]);
  if (clean) return fan;
  const left = pts.map((_, i) => i);
  const out = [];
  while (left.length > 3) {
    const m = left.length;
    const at = left.findIndex((b, i) => {
      const [a, c] = [left[(i + m - 1) % m], left[(i + 1) % m]];
      if (way * turn(pts[a], pts[b], pts[c]) <= 1e-12) return false;
      return !left.some((q) => q !== a && q !== b && q !== c && way * turn(pts[a], pts[b], pts[q]) >= 0 && way * turn(pts[b], pts[c], pts[q]) >= 0 && way * turn(pts[c], pts[a], pts[q]) >= 0);
    });
    const i = at < 0 ? 0 : at;
    out.push([left[(i + m - 1) % m], left[i], left[(i + 1) % m]]);
    left.splice(i, 1);
  }
  return [...out, left];
}

// seeded random numbers in 0..1
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// drape: the snow is settled on the finished pieces afterwards, so only small caps are laid here; dry: no snow at all
// keeps only the largest joined patch of a grid's kept corners, w by h of them
function largest(kept, w, h, loop) {
  const patch = new Int32Array(kept.length);
  let [best, most, id] = [0, 0, 0];
  for (let s = 0; s < kept.length; s++) {
    if (!kept[s] || patch[s]) continue;
    const queue = [s];
    patch[s] = ++id;
    for (let q = 0; q < queue.length; q++) {
      const [i, j] = [queue[q] % w, Math.floor(queue[q] / w)];
      const next = [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]];
      if (loop && (i === 0 || i === w - 1)) next.push([w - 1 - i, j]);
      for (const [a, b] of next) {
        const k = b * w + a;
        if (a >= 0 && a < w && b >= 0 && b < h && kept[k] && !patch[k]) (patch[k] = id), queue.push(k);
      }
    }
    if (queue.length > most) [best, most] = [id, queue.length];
  }
  for (let k = 0; k < kept.length; k++) if (patch[k] !== best) kept[k] = 0;
}

export function createForge(THREE, seed = 1, { drape = false, dry = false } = {}) {
  const r = rng(seed);
  const bins = new Map();
  const count = {};
  const marks = [];
  let frame = new THREE.Matrix4();
  let layer = 'main';
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const quat = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const ONE = new THREE.Vector3(1, 1, 1);
  const jit = (k) => (r() - 0.5) * 2 * k;
  // a hair of its own that each board and block is thicker by, less on a thin one, so no two faces share one plane and flicker
  let nth = 0;
  const hair = (thick) => (0.0001 + 0.000055 * ((nth++ * 7) % 16)) * Math.min(1, thick / 0.02);
  // smooth noise in 0..1 on the plane, for lumps in the snow
  const table = Float32Array.from({ length: 4096 }, () => r());
  const lump = (x, z) => {
    const [i, j] = [Math.floor(x), Math.floor(z)];
    const [u, v] = [x - i, z - j].map((f) => f * f * (3 - 2 * f));
    const h = (a, b) => table[(((i + a) & 63) * 64 + ((j + b) & 63)) & 4095];
    return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v;
  };

  const bin = (kind) => {
    const key = `${layer}|${kind}`;
    count[kind] = (count[kind] ?? 0) + 1;
    return bins.get(key) ?? bins.set(key, { layer, kind, even: kind.startsWith('glow:') && kind !== 'glow:ooze', p: [], n: [], uv: [], c: [], idx: [] }).get(key);
  };
  // a vertex in the current frame, tinted
  function vert(B, p, n, u, v, tone) {
    const e = frame.elements;
    B.p.push(e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]);
    const x = e[0] * n[0] + e[4] * n[1] + e[8] * n[2];
    const y = e[1] * n[0] + e[5] * n[1] + e[9] * n[2];
    const z = e[2] * n[0] + e[6] * n[1] + e[10] * n[2];
    const l = Math.hypot(x, y, z) || 1;
    B.n.push(x / l, y / l, z / l);
    if (B.even) B.uv.push(0.5, 0.42);
    else B.uv.push(u, v);
    if (typeof tone === 'number') B.c.push(tone, tone, tone);
    else B.c.push(tone[0], tone[1], tone[2]);
    return B.p.length / 3 - 1;
  }
  // a flat polygon through pts (counter-clockwise from its front), with one uv each
  function poly(B, pts, uvs, tone, normal = null, tris = null) {
    const n = normal ?? unit(cross(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0])));
    const first = B.p.length / 3;
    pts.forEach((p, i) => vert(B, p, n, uvs[i][0], uvs[i][1], tone));
    if (tris) for (const [a, b, c] of tris) B.idx.push(first + a, first + b, first + c);
    else for (let i = 1; i < pts.length - 1; i++) B.idx.push(first, first + i, first + i + 1);
  }
  const shade = (o, spread = 0.13) => {
    const k = 1 - spread + 2 * spread * r();
    const t = o?.tone ?? 1;
    return typeof t === 'number' ? t * k : t.map((c) => c * k);
  };
  const dim = (t, k) => (typeof t === 'number' ? t * k : t.map((c) => c * k));

  // a board or beam from a to b, w wide and t thick across n: edges bevelled, ends sawn or snapped into splinters, bowed by bow metres; face: only its front, for siding, endA, endB: with that end closed
  function plank(kind, a, b, w, t, o = {}) {
    const B = bin(kind);
    const d = unit(sub(b, a));
    const e = hair(Math.min(w, t));
    [a, b, w, t] = [add(a, d, -e), add(b, d, e), w + 2 * e, t + 2 * e];
    const len = Math.hypot(...sub(b, a));
    let n = o.n ?? (Math.abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]);
    n = unit(add(n, d, -dot(n, d)));
    const s = cross(d, n);
    const c = Math.min(o.bevel ?? 0.012, t * 0.32, w * 0.22);
    const ring = [[-w / 2 + c, t / 2], [w / 2 - c, t / 2], [w / 2, t / 2 - c], [w / 2, -t / 2 + c], [w / 2 - c, -t / 2], [-w / 2 + c, -t / 2], [-w / 2, -t / 2 + c], [-w / 2, t / 2 - c]];
    const seg = o.seg ?? (o.bow ? 3 : 1);
    const chance = o.snap ?? 0;
    const snapA = o.snapA ?? (r() < chance ? 0.35 : 0);
    const snapB = o.snapB ?? (r() < chance ? 0.35 : 0);
    // splinters: each edge of the end runs on by its own length
    const teeth = (k) => ring.map(() => (k ? Math.min(k, len * 0.4) * r() ** 1.6 : 0));
    const [ea, eb] = [teeth(snapA), teeth(snapB)];
    const wood = WOOD.has(kind);
    const tile = wood ? REPEAT : TILE[kind] ?? 2;
    const row = Math.floor(r() * ROWS);
    const u0 = r();
    const tone = shade(o);
    const at = [];
    for (let k = 0; k <= seg; k++) {
      const f = k / seg;
      const bend = (o.bow ?? 0) * 4 * f * (1 - f);
      at.push(ring.map(([x, y], i) => {
        const along = f * len + (k === 0 ? ea[i] : 0) - (k === seg ? eb[i] : 0);
        let p = add(add(add(a, d, along), s, x), n, y);
        p = [p[0], p[1] - bend, p[2]];
        return [p, u0 + along / tile];
      }));
    }
    const v = (i) => (wood ? (row + 0.1 + 0.8 * (ring[i][0] / w + 0.5)) / ROWS : (ring[i][0] + ring[i][1]) / tile);
    for (let k = 0; k < seg; k++)
      for (let i = 0; i < 8; i++) {
        if (o.face && i > 2 && i < 6) continue;
        const j = (i + 1) % 8;
        const [p0, p1, p2, p3] = [at[k][i], at[k][j], at[k + 1][j], at[k + 1][i]];
        poly(B, [p0[0], p1[0], p2[0], p3[0]], [[p0[1], v(i)], [p1[1], v(j)], [p2[1], v(j)], [p3[1], v(i)]], tone);
      }
    const cap = (k, end, snapped) => {
      const list = at[k].map((q) => q[0]);
      const order = end ? list : [...list].reverse();
      poly(B, order, order.map((_, i) => [u0 + i * 0.01, (row + 0.5) / ROWS]), dim(tone, snapped ? 1.5 : 0.7));
    };
    if (!o.face || snapA || o.endA) cap(0, false, snapA);
    if (!o.face || snapB || o.endB) cap(seg, true, snapB);
  }

  // a block with chamfered edges, its corners worn by wear metres, its top narrower by taper
  function block(kind, p, [w, h, d], rot = [0, 0, 0], o = {}) {
    within(p, rot, () => {
      const B = bin(kind);
      const c = Math.min(o.bevel ?? 0.04, 0.24 * Math.min(w, h, d));
      const tile = TILE[kind] ?? 2;
      const tone = shade(o, 0.08);
      const e = hair(Math.min(w, h, d));
      const [X, Y, Z] = [w / 2 + e, h / 2 + e, d / 2 + e];
      const wear = o.wear ?? 0;
      const taper = o.taper ?? 0;
      const off = Array.from({ length: 8 }, () => [jit(wear), jit(wear), jit(wear)]);
      const [ou, ov] = [r() * 4, r() * 4];
      // corner (sx, sy, sz) pulled in along every axis but the face's own
      const at = (sx, sy, sz, axis) => {
        const o3 = off[(sx > 0 ? 1 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 4 : 0)];
        const y = sy * (Y - (axis === 1 ? 0 : c));
        const k = 1 - taper * (y / h + 0.5);
        return [sx * (X - (axis === 0 ? 0 : c)) * k + o3[0], y + o3[1], sz * (Z - (axis === 2 ? 0 : c)) * k + o3[2]];
      };
      const wood = WOOD.has(kind);
      const uvOf = (q, axis) => {
        const [a, b] = axis === 0 ? [q[2], q[1]] : axis === 1 ? [q[0], q[2]] : [q[0], q[1]];
        return wood ? [ou + (h > w && h > d ? b : a) / REPEAT, ov + (h > w && h > d ? a : b) / REPEAT] : [ou + a / tile, ov + b / tile];
      };
      const quad = (pts, axis, k = 1) => {
        const n = cross(sub(pts[1], pts[0]), sub(pts[3] ?? pts[2], pts[0]));
        const mid = pts.reduce((m, q) => add(m, q, 1 / pts.length), [0, 0, 0]);
        const good = dot(n, mid) > 0 ? pts : [...pts].reverse();
        poly(B, good, good.map((q) => uvOf(q, axis)), dim(tone, k));
      };
      for (const s of [-1, 1]) {
        quad([at(s, -1, -1, 0), at(s, 1, -1, 0), at(s, 1, 1, 0), at(s, -1, 1, 0)], 0);
        quad([at(-1, s, -1, 1), at(1, s, -1, 1), at(1, s, 1, 1), at(-1, s, 1, 1)], 1);
        quad([at(-1, -1, s, 2), at(1, -1, s, 2), at(1, 1, s, 2), at(-1, 1, s, 2)], 2);
        for (const t of [-1, 1]) {
          quad([at(s, t, -1, 0), at(s, t, 1, 0), at(s, t, 1, 1), at(s, t, -1, 1)], 0, 1.12);
          quad([at(s, -1, t, 0), at(s, 1, t, 0), at(s, 1, t, 2), at(s, -1, t, 2)], 0, 1.12);
          quad([at(-1, s, t, 1), at(1, s, t, 1), at(1, s, t, 2), at(-1, s, t, 2)], 2, 1.12);
          for (const q of [-1, 1]) quad([at(s, t, q, 0), at(s, t, q, 1), at(s, t, q, 2)], 0, 1.12);
        }
      }
    });
  }

  // a grid of points fn(u, v) over 0..1 each way, shaded smooth; w and d are its size in metres for the texture, skip(u, v) leaves a cell open, and whole drops the scraps an opening cuts loose
  function sheet(kind, fn, nu, nv, o = {}) {
    // seen from both its sides
    if (o.both) sheet(kind, fn, nu, nv, { ...o, both: false, flip: !o.flip });
    const B = bin(kind);
    const tile = WOOD.has(kind) ? REPEAT : TILE[kind] ?? 2;
    const [w, d] = [o.w ?? 1, o.d ?? 1];
    const tone = shade(o, o.spread ?? 0.04);
    const [ou, ov] = o.at ?? [r() * 3, r() * 3];
    const P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv));
    const g = (i, j) => P[(o.loop ? (j * (nu + 1) + (((i % nu) + nu) % nu)) : j * (nu + 1) + Math.min(nu, Math.max(0, i)))];
    const G = (i, j) => g(i, Math.min(nv, Math.max(0, j)));
    const normal = (i, j) => {
      const n = cross(sub(G(i, j + 1), G(i, j - 1)), sub(G(i + 1, j), G(i - 1, j)));
      if (Math.hypot(...n) < 1e-9) return o.pole ?? [0, 1, 0];
      return o.flip ? n.map((c) => -c) : n;
    };
    const put = (u, v, p, n) => vert(B, p, n, ou + (u * w) / tile, ov + (v * d) / tile, o.shade ? dim(tone, o.shade(u, v)) : tone);
    // corners left open are cut away, and the edge between a kept and an open one ends where the opening does
    const kept = new Uint8Array((nu + 1) * (nv + 1)).fill(1);
    if (o.skip) for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) kept[k] = o.skip(i / nu, j / nv) ? 0 : 1;
    if (o.skip && o.whole) largest(kept, nu + 1, nv + 1, o.loop);
    const ids = new Map();
    const corner = (i, j) => {
      const k = j * (nu + 1) + i;
      if (!ids.has(k)) ids.set(k, put(i / nu, j / nv, P[k], normal(i, j)));
      return ids.get(k);
    };
    const cut = (i, j, a, b) => {
      const key = `${Math.min(i, a)},${Math.min(j, b)},${i === a ? 1 : 0}`;
      if (ids.has(key)) return ids.get(key);
      let [lo, hi] = [0, 1];
      for (let q = 0; q < 6; q++) {
        const m = (lo + hi) / 2;
        if (o.skip((i + (a - i) * m) / nu, (j + (b - j) * m) / nv)) hi = m;
        else lo = m;
      }
      const [u, v] = [(i + (a - i) * lo) / nu, (j + (b - j) * lo) / nv];
      const id = put(u, v, fn(u, v), normal(i, j));
      ids.set(key, id);
      return id;
    };
    if (!o.skip) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) corner(i, j);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const round = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
        const on = round.map(([a, b]) => kept[b * (nu + 1) + a]);
        const sum = on[0] + on[1] + on[2] + on[3];
        if (!sum) continue;
        if (sum === 4) {
          const [a, c, e, b] = round.map(([x, y]) => corner(x, y));
          if (o.flip) B.idx.push(a, b, c, b, e, c);
          else B.idx.push(a, c, b, b, c, e);
          continue;
        }
        const list = [];
        round.forEach((q, k) => {
          const next = round[(k + 1) % 4];
          if (on[k]) list.push(corner(...q));
          if (on[k] !== on[(k + 1) % 4]) list.push(on[k] ? cut(...q, ...next) : cut(...next, ...q));
        });
        for (let k = 1; k < list.length - 1; k++) o.flip ? B.idx.push(list[0], list[k + 1], list[k]) : B.idx.push(list[0], list[k], list[k + 1]);
      }
  }

  // the way the axis of a turned piece points, or null where its points only ever go one way or bend
  function turnedOn(pts, R) {
    const far = pts.reduce((m, p) => (Math.hypot(...sub(p, pts[0])) > Math.hypot(...sub(m, pts[0])) ? p : m), pts[0]);
    const a = unit(sub(far, pts[0]));
    let [on, back, vol] = [false, false, 0];
    for (let k = 1; k < pts.length; k++) {
      const s = sub(pts[k], pts[k - 1]);
      const h = dot(s, a);
      if (Math.hypot(...add(s, a, -h)) > 1e-6) return null;
      if (h > 1e-7) on = true;
      else back = true;
      vol += h * (R(k) ** 2 + R(k) * R(k - 1) + R(k - 1) ** 2);
    }
    return on && back ? (vol < 0 ? a.map((c) => -c) : a) : null;
  }

  // a round piece along points, its radius one number, one per point, or a function of 0..1; ends closed unless cap is false
  function tube(kind, pts, rad, sides = 8, o = {}) {
    const B = bin(kind);
    const wood = WOOD.has(kind);
    const tile = wood ? REPEAT : TILE[kind] ?? 2;
    const tone = shade(o);
    // a list shorter than the points is spread along them
    const spreadOut = (k) => { const s = (k / (pts.length - 1)) * (rad.length - 1); const i = Math.min(rad.length - 2, Math.floor(s)); return rad[i] + (rad[i + 1] - rad[i]) * (s - i); };
    const R = (k) => (typeof rad === 'number' ? rad : Array.isArray(rad) ? (rad.length < pts.length ? spreadOut(k) : rad[k]) : rad(k / (pts.length - 1)));
    let e = null;
    let along = r();
    const v0 = r();
    const first = B.p.length / 3;
    const rings = [];
    // a bowl or a cup turned on one straight axis, up its wall and down again: the axis keeps one way, so its outside looks out and its inside in
    const axis = turnedOn(pts, R);
    pts.forEach((p, k) => {
      const d = axis ?? unit(sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)]));
      e = e ? unit(add(e, d, -dot(e, d))) : unit(Math.abs(d[1]) > 0.9 ? cross(d, [0, 0, 1]) : cross(d, [0, 1, 0]));
      const f = cross(d, e);
      if (k) along += Math.hypot(...sub(p, pts[k - 1])) / tile;
      const [before, after] = [R(Math.max(0, k - 1)), R(Math.min(pts.length - 1, k + 1))];
      const run = axis ? dot(sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)]), axis) || 1e-9 : 1;
      const slope = (before - after) / Math.max(1e-6, Math.hypot(...sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)])));
      const ring = [];
      for (let s = 0; s <= sides; s++) {
        const t = (s / sides) * TAU;
        const out = add(e.map((c) => c * Math.cos(t)), f, Math.sin(t));
        const q = add(p, out, R(k) * (1 + (o.rough ? o.rough * (table[((s % sides) * 37 + k * 11) & 4095] - 0.5) : 0)));
        ring.push(q);
        vert(B, q, axis ? add(out.map((c) => c * run), d, before - after) : add(out, d, slope), along, wood ? v0 + ((s / sides) * 4) / ROWS : v0 + (s / sides) * Math.max(0.25, (R(k) * TAU) / tile), tone);
      }
      rings.push([ring, d]);
    });
    for (let k = 0; k < pts.length - 1; k++)
      for (let s = 0; s < sides; s++) {
        const a = first + k * (sides + 1) + s;
        const c = a + sides + 1;
        B.idx.push(a, a + 1, c, a + 1, c + 1, c);
      }
    if (o.cap === false) return;
    for (const [k, end] of [[0, false], [pts.length - 1, true]]) {
      if (R(k) < 0.004) continue;
      const ring = rings[k][0].slice(0, sides);
      const list = end ? ring : [...ring].reverse();
      const n = end ? rings[k][1] : rings[k][1].map((c) => -c);
      poly(B, list, list.map((q, i) => [Math.cos((i / sides) * TAU) * 0.03, (6.5 + 0.35 * Math.sin((i / sides) * TAU)) / ROWS]), dim(tone, o.capTone ?? 1.35), n);
    }
  }

  // a moulding w wide and d deep swept along points lying in the plane facing n, mitred at each bend; back closes the side it lies on
  function sweep(kind, pts, w, d, n = [0, 0, 1], o = {}) {
    const B = bin(kind);
    const wood = WOOD.has(kind);
    const tile = wood ? REPEAT : TILE[kind] ?? 2;
    const row = Math.floor(r() * ROWS);
    const tone = shade(o);
    const last = pts.length - 1;
    const closed = o.closed;
    const c = Math.min(0.3 * d, 0.2 * w);
    const ring = [[-w / 2, 0], [-w / 2, d - c], [-w / 2 + c, d], [w / 2 - c, d], [w / 2, d - c], [w / 2, 0]];
    let along = r();
    const at = pts.map((p, k) => {
      const a = pts[k === 0 ? (closed ? last - 1 : 0) : k - 1];
      const b = pts[k === last ? (closed ? 1 : last) : k + 1];
      const t = unit(add(k === 0 && !closed ? [0, 0, 0] : unit(sub(p, a)), k === last && !closed ? [0, 0, 0] : unit(sub(b, p))));
      const s = cross(t, n);
      const seg = unit(k === last ? sub(p, a) : sub(b, p));
      const stretch = 1 / Math.max(0.4, dot(t, seg));
      if (k) along += Math.hypot(...sub(p, pts[k - 1])) / tile;
      return { ring: ring.map(([x, y]) => add(add(p, s, x * stretch), n, y)), u: along };
    });
    const v = (i) => (wood ? (row + 0.15 + (0.7 * i) / 5) / ROWS : (i * 0.1) / tile);
    for (let k = 0; k < last; k++)
      for (let i = 0; i < (o.back ? 6 : 5); i++) {
        const [p, q, j] = [at[k], at[k + 1], (i + 1) % 6];
        poly(B, [p.ring[i], p.ring[j], q.ring[j], q.ring[i]], [[p.u, v(i)], [p.u, v(i + 1)], [q.u, v(i + 1)], [q.u, v(i)]], tone);
      }
    if (!closed) {
      const e0 = [...at[0].ring].reverse();
      poly(B, e0, e0.map((_, i) => [0, v(i)]), dim(tone, 0.8));
      const e = at[last].ring;
      poly(B, e, e.map((_, i) => [0, v(i)]), dim(tone, 0.8));
    }
  }

  // a stone: a cube rounded to round (0 a cube, 1 a ball) and roughened
  function stone(kind, p, [w, h, d], rot = [0, 0, 0], o = {}) {
    within(p, rot, () => {
      const B = bin(kind);
      const n = o.n ?? 3;
      const round = o.round ?? 0.35;
      const rough = o.rough ?? 0.06;
      const tile = TILE[kind] ?? 2;
      const tone = shade(o, 0.16);
      const salt = Math.floor(r() * 4096);
      const at = (x, y, z) => {
        const l = Math.hypot(x, y, z);
        const m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) || 1;
        const q = [x, y, z].map((c) => (c / m) * (1 - round) + (c / l) * round);
        const k = 1 + rough * (2 * table[(Math.round(q[0] * 9) * 131 + Math.round(q[1] * 9) * 17 + Math.round(q[2] * 9) * 53 + salt + 8192) & 4095] - 1);
        return [q[0] * k * w * 0.5, q[1] * k * h * 0.5, q[2] * k * d * 0.5];
      };
      globe(B, at, n, tile, tone);
    });
  }

  // six grids closed round the origin: at(x, y, z) gives the surface point for a point of the unit cube's face, and turn(x, y, z) its normal if known
  function globe(B, at, n, tile, tone, turn = null) {
    const [ou, ov] = [r() * 4, r() * 4];
    for (const axis of [0, 1, 2])
      for (const s of [-1, 1]) {
        const on = (i, j) => {
          const [a, b] = [(2 * i) / n - 1, (2 * j) / n - 1];
          return axis === 0 ? [s, a, b] : axis === 1 ? [b, s, a] : [a, b, s];
        };
        const first = B.p.length / 3;
        for (let j = 0; j <= n; j++)
          for (let i = 0; i <= n; i++) {
            const c = on(i, j);
            const q = at(...c);
            const e = 0.5;
            const nn = turn ? turn(...c) : cross(sub(at(...on(i + e, j)), at(...on(i - e, j))), sub(at(...on(i, j + e)), at(...on(i, j - e)))).map((v) => v * s);
            const u = axis === 0 ? [q[2], q[1]] : axis === 1 ? [q[0], q[2]] : [q[0], q[1]];
            vert(B, q, nn, ou + u[0] / tile, ov + u[1] / tile, tone);
          }
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            const a = first + j * (n + 1) + i;
            const c = a + n + 1;
            if (s > 0) B.idx.push(a, a + 1, c, a + 1, c + 1, c);
            else B.idx.push(a, c, a + 1, a + 1, c, c + 1);
          }
      }
  }

  // an angular boulder: flat planes meeting at worn edges, a shell of snow lying deep on what faces up
  function crag(kind, p, [w, h, d], rot = [0, 0, 0], o = {}) {
    const n = o.n ?? 9;
    const k = o.sharp ?? 20;
    const m = o.planes ?? 12;
    const P = Array.from({ length: m }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / m;
      const a = i * 2.39996 + jit(0.5);
      const c = Math.sqrt(1 - y * y);
      return [unit([c * Math.cos(a) + jit(0.25), y + jit(0.25), c * Math.sin(a) + jit(0.25)]), 0.68 + 0.3 * r()];
    });
    P.push([unit([jit(0.35), 1, jit(0.35)]), o.top ?? 0.62 + 0.25 * r()]);
    const pull = (c) => {
      const l = unit(c);
      let s = 0;
      const g = [0, 0, 0];
      for (const [q, dist] of P) {
        const t = dot(q, l) / dist;
        if (t <= 0) continue;
        const e = t ** (k - 1);
        s += e * t;
        for (let i = 0; i < 3; i++) g[i] += (e / dist) * q[i];
      }
      return [l, s ** (-1 / k), g];
    };
    const size = [w / 2, h / 2, d / 2];
    within(p, rot, () => {
      const tone = shade(o, 0.14);
      const at = (...c) => {
        const [l, rad] = pull(c);
        return l.map((v, i) => v * rad * size[i]);
      };
      const turn = (...c) => pull(c)[2].map((v, i) => v / size[i]);
      globe(bin(kind), at, n, TILE[kind] ?? 2, tone, turn);
      const deep = drape || dry ? 0 : (o.snow ?? 0.14);
      if (!deep) return;
      const e = frame.elements;
      const up = unit([e[1], e[5], e[9]]);
      const [sx, sz] = [r() * 60, r() * 60];
      const shell = (...c) => {
        const q = at(...c);
        const nn = unit(turn(...c));
        const t = Math.min(1, Math.max(0, (dot(nn, up) - 0.5) / 0.28));
        const s = t * t * (3 - 2 * t);
        const thick = deep * s * (0.65 + 0.7 * lump(sx + q[0] * 1.3, sz + q[2] * 1.3));
        return add(add(q, up, thick), nn, -0.07 * (1 - s) * Math.min(1, h));
      };
      globe(bin('snow'), shell, n, TILE.snow, 1);
    });
  }

  // settled snow over a w × d rectangle centred at p: rounded and lumpy, thick in the middle, curling over its rim
  function mantle(p, w, d, thick, rot = [0, 0, 0], o = {}) {
    if (dry) return;
    if (drape && !Array.isArray(o.tone) && Math.min(w, d) >= 0.24) return;
    const over = o.over ?? 0.05;
    const [sx, sz] = [r() * 60, r() * 60];
    const fine = o.lump ?? 1.4;
    const nu = o.nu ?? Math.min(40, Math.max(6, Math.round(w / 0.45)));
    const nv = o.nv ?? Math.min(24, Math.max(6, Math.round(d / 0.45)));
    // rim points gather at the edges, and the last one tucks under; a soft one runs out to nothing
    const run = (t) => {
      const s = 2 * t - 1;
      if (o.soft) return s;
      return Math.sign(s) * (1 - (1 - Math.abs(s)) ** 1.5);
    };
    const edge = o.soft ? (s) => (1 - s * s) ** 1.6 : (s) => Math.sqrt(Math.max(0, 1 - Math.abs(s) ** (o.sharp ?? 7)));
    within(p, rot, () =>
      sheet('snow', (u, v) => {
        const [s, t] = [run(u), run(v)];
        const wob = 1 + 0.12 * (lump(sx + s * w * 0.8, sz + 31 + t * d * 0.8) - 0.5);
        const x = s * (w / 2 + over * wob);
        const z = t * (d / 2 + over * wob);
        const h = edge(s) * edge(t);
        const k = 0.72 + 0.75 * (lump(sx + (x * fine) / 1.6, sz + (z * fine) / 1.6) - 0.35) + 0.25 * (lump(sx + x * 3.1, sz + 9 + z * 3.1) - 0.5);
        const bare = o.bare ? o.bare(x, z) : 1;
        return [x, h * thick * Math.max(0.25, k) * bare - (1 - h) * 0.35 * Math.min(0.12, thick) - (1 - bare) * 0.08, z];
      }, nu, nv, { w, d, tone: o.tone ?? 1, spread: 0.02 })
    );
    // its underside, seen where it hangs over
    const [x, y, z] = [w / 2 + over, -0.36 * Math.min(0.12, thick), d / 2 + over];
    if (!o.soft && !o.bare) within(p, rot, () => strip('snow', [[-x, y, -z], [x, y, -z]], [[-x, y, z], [x, y, z]], 0.8));
  }

  // a band between two lines of points as many as each other, facing the side they run anticlockwise on
  function strip(kind, a, b, tone = 1) {
    const B = bin(kind);
    const tile = TILE[kind] ?? 2;
    const uv = ([x, y, z]) => [(x + y) / tile, (z + y) / tile];
    for (let i = 1; i < a.length; i++) {
      const pts = [a[i - 1], a[i], b[i], b[i - 1]];
      poly(B, pts, pts.map(uv), tone);
    }
  }

  // icicles hanging along the edge from a to b, n of them, up to len metres long
  function icicles(a, b, n, len) {
    for (let i = 0; i < n; i++) {
      const t = (i + r()) / n;
      const p = add(a, sub(b, a), t);
      const l = len * (0.15 + 0.85 * r() ** 2);
      const w = 0.012 + 0.03 * Math.sqrt(l);
      const q = [jit(0.012), jit(0.012)];
      tube('ice', [p, [p[0] + q[0], p[1] - l * 0.35, p[2] + q[1]], [p[0] + q[0] * 1.6, p[1] - l * 0.75, p[2]], [p[0] + q[0], p[1] - l, p[2] + q[1]]], [w, w * 0.62, w * 0.3, 0.001], 6, { cap: false });
    }
  }

  // how far writing, panes and painted lines stand before what they lie on
  const FORE = 0.0012;
  // a lit pane of a colour with the outline pts ([x, y] pairs, convex) in the current frame, facing +z
  function pane(colour, pts, z = 0, [su, sv] = [0, 0]) {
    const B = bin(`glow:${colour}`);
    B.even = false;
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const mid = [(x0 + x1) / 2, (y0 + y1) / 2];
    const at = ([x, y]) => vert(B, [x, y, z + FORE], [0, 0, 1], su + 0.001 + (0.998 * (x - x0)) / (x1 - x0), sv + 0.001 + (0.998 * (y - y0)) / (y1 - y0), 1);
    const c = at(mid);
    const ring = pts.map(at);
    B.even = true;
    // either way round the outline runs, it faces +z
    const area = pts.reduce((s, [x, y], k) => s + x * pts[(k + 1) % pts.length][1] - y * pts[(k + 1) % pts.length][0], 0);
    ring.forEach((i, k) => (area < 0 ? B.idx.push(c, ring[(k + 1) % ring.length], i) : B.idx.push(c, i, ring[(k + 1) % ring.length])));
  }

  // a flat convex outline pts ([x, y] pairs) in the current frame, facing +z, its glow running by o.run(point) and told from others by o.id
  function flat(kind, pts, o = {}) {
    const B = bin(kind);
    const was = B.even;
    B.even = false;
    const list = turning(pts) < 0 ? [...pts].reverse() : pts;
    poly(B, list.map(([x, y]) => [x, y, (o.z ?? 0) + FORE]), list.map((p) => [o.run ? o.run(p) : 0, o.id ?? 0.5]), 1, [0, 0, 1], ears(list));
    B.even = was;
  }
  const turning = (pts) => pts.reduce((s, [x, y], k) => s + x * pts[(k + 1) % pts.length][1] - y * pts[(k + 1) % pts.length][0], 0);
  // one picture [u0, v0, u1, v1] of a sheet on the rectangle [x0, y0, x1, y1] at z, facing +z; turned: a quarter round
  function stamp(kind, [x0, y0, x1, y1], z, [u0, v0, u1, v1], tone = 1, turned = false) {
    const B = bin(kind);
    const was = B.even;
    B.even = false;
    z += FORE;
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    poly(B, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], turned ? [uv[1], uv[2], uv[3], uv[0]] : uv, tone, [0, 0, 1]);
    B.even = was;
  }
  // a slab with a convex outline pts ([x, y] pairs), its face at z = o.z and thick metres of it behind, the edge of its face bevelled
  function tablet(kind, pts, thick, o = {}) {
    const B = bin(kind);
    const tile = TILE[kind] ?? 2;
    const tone = shade(o, 0.1);
    const e = hair(thick);
    const [z, c] = [(o.z ?? 0) + e, o.bevel ?? 0.03];
    thick += 2 * e;
    const list = turning(pts) < 0 ? [...pts].reverse() : pts;
    const mid = list.reduce((m, p) => [m[0] + p[0] / list.length, m[1] + p[1] / list.length], [0, 0]);
    const inner = list.map(([x, y]) => {
      const d = Math.hypot(x - mid[0], y - mid[1]) || 1;
      const k = 1 - Math.min(0.4, (c * 1.4) / d);
      return [mid[0] + (x - mid[0]) * k, mid[1] + (y - mid[1]) * k];
    });
    const [ou, ov] = [r() * 3, r() * 3];
    const uv = ([x, y]) => [ou + x / tile, ov + y / tile];
    poly(B, inner.map(([x, y]) => [x, y, z]), inner.map(uv), tone, [0, 0, 1], ears(inner));
    const behind = [...list].reverse();
    poly(B, behind.map(([x, y]) => [x, y, z - thick]), behind.map(uv), dim(tone, 0.8), [0, 0, -1], ears(behind));
    list.forEach((p, i) => {
      const j = (i + 1) % list.length;
      const q = list[j];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) / tile;
      poly(B, [[...inner[i], z], [...p, z - c], [...q, z - c], [...inner[j], z]], [[ou, ov], [ou, ov + 0.02], [ou + l, ov + 0.02], [ou + l, ov]], dim(tone, 1.15));
      poly(B, [[...p, z - c], [...p, z - thick], [...q, z - thick], [...q, z - c]], [[ou, ov], [ou, ov + thick / tile], [ou + l, ov + thick / tile], [ou + l, ov]], tone);
    });
  }

  // a flat line w wide along pts, mitred at its bends, facing n: its texture runs in metres along it from o.from, or by o.run(point), and o.id tells it from its neighbours
  function ribbon(kind, pts, w, n, o = {}) {
    const B = bin(kind);
    const was = B.even;
    B.even = false;
    const last = pts.length - 1;
    let along = o.from ?? 0;
    const first = B.p.length / 3;
    pts.forEach((p, k) => {
      const a = k ? unit(sub(p, pts[k - 1])) : null;
      const b = k < last ? unit(sub(pts[k + 1], p)) : null;
      const t = unit(add(a ?? b, b ?? a));
      const s = cross(t, n);
      const stretch = 1 / Math.max(0.4, dot(t, b ?? a));
      if (k) along += Math.hypot(...sub(p, pts[k - 1]));
      for (const e of [-1, 1]) vert(B, add(p, s, (e * w * stretch) / 2), n, o.run ? o.run(p) : along, o.id ?? 0.5, 1);
      if (k) {
        const i = first + k * 2;
        B.idx.push(i - 2, i - 1, i, i - 1, i + 1, i);
      }
    });
    B.even = was;
  }

  // builds inside a frame moved to p, turned by rot and scaled by k
  function within(p, rot, fn, k = 1) {
    const keep = frame;
    frame = keep.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), quat.setFromEuler(euler.set(rot[0], rot[1], rot[2], 'YXZ')), k === 1 ? ONE : new THREE.Vector3(k, k, k)));
    fn();
    frame = keep;
  }
  // builds inside a frame whose y axis points along dir
  function along(p, dir, fn) {
    const keep = frame;
    frame = keep.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), quat.setFromUnitVectors(UP, new THREE.Vector3(...dir).normalize()), ONE));
    fn();
    frame = keep;
  }

  const forge = {
    r,
    jit,
    lump,
    plank,
    block,
    sheet,
    tube,
    sweep,
    strip,
    stone,
    crag,
    mantle,
    icicles,
    pane,
    stamp,
    ribbon,
    flat,
    tablet,
    within,
    along,
    marks,
    // remembers a named spot in the current frame, for a light, a sign's lettering or a wire
    mark(name, p = [0, 0, 0], more = {}) {
      marks.push({ name, matrix: frame.clone().multiply(new THREE.Matrix4().makeTranslation(...p)), ...more });
    },
    // a point of the current frame in the forge's own metres
    out(p) {
      return new THREE.Vector3(...p).applyMatrix4(frame).toArray();
    },
    // how high the lowest thing built so far is over a point of the current frame, in that frame's metres, or null
    over(q) {
      const [x, y, z] = new THREE.Vector3(...q).applyMatrix4(frame).toArray();
      let best = Infinity;
      for (const { p, idx } of bins.values()) for (let i = 0; i < idx.length; i += 3) {
        const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
        const [ax, bx, cx] = [p[a] - x, p[b] - x, p[c] - x];
        if ((ax > 0 && bx > 0 && cx > 0) || (ax < 0 && bx < 0 && cx < 0)) continue;
        const [az, bz, cz] = [p[a + 2] - z, p[b + 2] - z, p[c + 2] - z];
        const [u, v, w] = [bx * cz - cx * bz, cx * az - ax * cz, ax * bz - bx * az];
        if ((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) continue;
        const s = u + v + w;
        if (!s) continue;
        const h = (u * p[a + 1] + v * p[b + 1] + w * p[c + 1]) / s;
        if (h > y && h < best) best = h;
      }
      return best < Infinity ? q[1] + best - y : null;
    },
    // what is built so far within box { x0, x1, z0, z1 } between the heights y0 and y1: (x, z, r) says whether any of it lies in that circle
    crowded({ x0, x1, z0, z1 }, y0, y1, cell = 0.12) {
      const [nx, nz] = [Math.ceil((x1 - x0) / cell), Math.ceil((z1 - z0) / cell)];
      const full = new Uint8Array(nx * nz);
      for (const { p, idx } of bins.values()) for (let i = 0; i < idx.length; i += 3) {
        const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
        if (Math.max(p[a + 1], p[b + 1], p[c + 1]) < y0 || Math.min(p[a + 1], p[b + 1], p[c + 1]) > y1) continue;
        const [i0, i1] = [Math.max(0, Math.floor((Math.min(p[a], p[b], p[c]) - x0) / cell)), Math.min(nx - 1, Math.floor((Math.max(p[a], p[b], p[c]) - x0) / cell))];
        const [j0, j1] = [Math.max(0, Math.floor((Math.min(p[a + 2], p[b + 2], p[c + 2]) - z0) / cell)), Math.min(nz - 1, Math.floor((Math.max(p[a + 2], p[b + 2], p[c + 2]) - z0) / cell))];
        for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) full[j * nx + k] = 1;
      }
      return (x, z, r) => {
        for (let j = Math.max(0, Math.floor((z - r - z0) / cell)); j <= Math.min(nz - 1, (z + r - z0) / cell); j++) for (let k = Math.max(0, Math.floor((x - r - x0) / cell)); k <= Math.min(nx - 1, (x + r - x0) / cell); k++) {
          if (full[j * nx + k] && Math.hypot(x0 + (k + 0.5) * cell - x, z0 + (j + 0.5) * cell - z) < r) return true;
        }
        return false;
      };
    },
    // builds fn, then lowers or lifts all of it until the lowest part of it is in the ground g(x, z), sink metres deep
    settle(fn, g, { part = 0.06, sink = 0.03 } = {}) {
      const from = new Map([...bins].map(([k, B]) => [k, B.p.length]));
      const m0 = marks.length;
      fn();
      const mine = [...bins].map(([k, B]) => [B, from.get(k) ?? 0]);
      const gaps = mine.flatMap(([B, a]) => { const out = []; for (let i = a; i < B.p.length; i += 3) out.push(B.p[i + 1] - g(B.p[i], B.p[i + 2])); return out; }).sort((a, b) => a - b);
      if (!gaps.length) return;
      const by = gaps[Math.floor(part * (gaps.length - 1))] + sink;
      for (const [B, a] of mine) for (let i = a + 1; i < B.p.length; i += 3) B.p[i] -= by;
      for (const m of marks.slice(m0)) m.matrix.elements[13] -= by;
    },
    get dry() {
      return dry;
    },
    // small things drawn only close by
    fine(fn) {
      const keep = layer;
      layer = 'fine';
      fn();
      layer = keep;
    },
    // a flat convex slab: the outline pts in the frame's x, y, depth d back from z = o.z
    slab(kind, pts, d, o = {}) {
      const B = bin(kind);
      const tile = WOOD.has(kind) ? REPEAT : TILE[kind] ?? 2;
      const tone = shade(o, o.spread ?? 0.06);
      const uv = (q) => [q[0] / tile, q[1] / tile];
      const e = hair(d);
      const z = (o.z ?? 0) + e;
      d += 2 * e;
      const way = Math.sign(turning(pts)) || 1;
      poly(B, pts.map(([x, y]) => [x, y, z]), pts.map(uv), tone, [0, 0, way], ears(pts));
      const back = [...pts].reverse();
      poly(B, back.map(([x, y]) => [x, y, z - d]), back.map(uv), tone, [0, 0, -way], ears(back));
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length];
        poly(B, [[a[0], a[1], z], [a[0], a[1], z - d], [b[0], b[1], z - d], [b[0], b[1], z]], [[a[0] / tile, 0], [a[0] / tile, d / tile], [b[0] / tile, d / tile], [b[0] / tile, 0]], dim(tone, 0.85));
      });
    },
    // a cone or a truncated one, standing on p
    cone: (kind, p, r0, h, sides = 8, r1 = 0.001, o = {}) => tube(kind, [p, [p[0], p[1] + h, p[2]]], [r0, r1], sides, o),
    get count() {
      return { ...count };
    },
    // the finished meshes: one geometry per layer and kind
    build() {
      return [...bins.values()].map((B) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
        g.setIndex(B.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(B.idx, 1) : new THREE.Uint16BufferAttribute(B.idx, 1));
        g.computeBoundingSphere();
        return { layer: B.layer, kind: B.kind, geometry: g };
      });
    },
  };
  return forge;
}
