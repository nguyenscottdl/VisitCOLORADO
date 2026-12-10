/* The drive (vehicle 'car' only): the road benched into the mountain.

   The near ground is a 16 m lattice (geo.js), and a 7.5 m road laid on it
   took the slope of whatever it crossed: high on the peak, where the road
   runs across 30–40° scree, it leaned like a roof. A real mountain road is
   cut into the slope and built up on the outside, nearly level across, and
   it climbs steadily rather than with every bump of the elevation model.

   So, for the car:
   - smoothRoad() gives the line back its hairpins and makes every bend a curve
     (trail.js uses it for drives);
   - the road has its own height (roadHeight): the elevation along its line,
     averaged over ±SMOOTH metres and graded to MAX_GRADE, so it climbs
     steadily. The road, its paint and rails and the car are drawn there,
     level across and never under the ground (surface());
   - the ground is reshaped around it before anything is built on it (at(),
     through geo.js): lattice points within FLAT metres take the road's height,
     and from FLAT to FADE it goes back to the natural slope (a cut bank
     uphill, a fill slope downhill). Where the switchbacks bring other legs
     within reach, the ground is also kept from rising over any of them.

   FLAT covers the farthest a point can be from its nearest lattice point
   (11.3 m), so every triangle the road crosses has its near corners on the
   shelf. */

const STEP = 8; // between height samples along the road (m)
// The highway is graded to about 10% (7% on average). The simplified line runs
// shorter than the road and strays off it on steep ground, so its elevation
// climbs faster in places (1 in 20 of it over 17%); 15% keeps the drive gentle
// without cutting the road deep into the mountain.
const MAX_GRADE = 0.15;
const SMOOTH = 40; // the climb is averaged over this much road either side (m)
const FLAT = 14; // level out to here from the centre line (m)
const FADE = 32; // natural ground again from here (m)
const CELL = 32; // the segment grid (m)
const CAP = 0.75; // near any road, the ground rises at most this steeply above it (m/m past FLAT)
const CAP_R = 24; // ... out to here: a lattice triangle under the road reaches no further (m)

const HAIRPIN = (135 * Math.PI) / 180; // a corner sharper than this was a hairpin
const TURN_R = 12; // the hairpin's radius (m)
const EVERY = 3; // the smoothed road's point spacing (m)

/**
 * The road as a car drives it. The site's route lines are simplified OSM
 * polylines with points ~55 m apart: a hairpin is left as one sharp corner
 * (up to 169° at the W's), which a 7.5 m road cannot turn, its inside edge
 * folding over itself. So:
 *  1. a corner sharper than HAIRPIN gets its turn back, a half circle of
 *     TURN_R round the tip (the simplification kept the tip and dropped the
 *     round end), joined to the legs;
 *  2. the line is rounded (three passes of corner cutting) so every bend is
 *     a curve, then
 *  3. resampled every EVERY metres.
 * @returns {{xs: Float64Array, zs: Float64Array, ms: Float64Array, n: number, length: number}}
 */
export function smoothRoad(xs0, zs0) {
  const P = [];
  for (let i = 0; i < xs0.length; i++) {
    const q = P[P.length - 1];
    if (!q || Math.hypot(xs0[i] - q[0], zs0[i] - q[1]) > 0.5) P.push([xs0[i], zs0[i]]);
  }
  // a hairpin the simplification left as two corners a short way apart, turning
  // the same way (98° and 81° at the W's): one corner, at their middle
  const turnAt = (Q, i) => {
    const [ax, az] = Q[i - 1];
    const [vx, vz] = Q[i];
    const [bx, bz] = Q[i + 1];
    const ix = vx - ax;
    const iz = vz - az;
    const ox = bx - vx;
    const oz = bz - vz;
    return Math.atan2(ix * oz - iz * ox, ix * ox + iz * oz);
  };
  for (let i = 1; i + 2 < P.length; i++) {
    const t1 = turnAt(P, i);
    const t2 = turnAt(P, i + 1);
    const gap = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
    if (gap < 32 && Math.sign(t1) === Math.sign(t2) && Math.abs(t1 + t2) > HAIRPIN) {
      P.splice(i, 2, [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]);
    }
  }
  // 1. hairpins
  let out = [P[0]];
  for (let i = 1; i + 1 < P.length; i++) {
    const [ax, az] = P[i - 1];
    const [vx, vz] = P[i];
    const [bx, bz] = P[i + 1];
    const la = Math.hypot(vx - ax, vz - az);
    const lb = Math.hypot(bx - vx, bz - vz);
    const uix = (vx - ax) / la;
    const uiz = (vz - az) / la;
    const uox = (bx - vx) / lb;
    const uoz = (bz - vz) / lb;
    const turn = Math.atan2(uix * uoz - uiz * uox, uix * uox + uiz * uoz);
    const R = Math.min(TURN_R, 0.4 * Math.min(la, lb)); // room on the legs for the turn
    if (Math.abs(turn) < HAIRPIN || R < 5) {
      out.push(P[i]);
      continue;
    }
    // the centre lies back between the legs; the half circle runs through the
    // tip, and the legs run straight from their far ends to its two ends: they
    // spread apart toward the turn (2R across it) instead of meeting at a point
    let cx = uox - uix;
    let cz = uoz - uiz;
    const cl = Math.hypot(cx, cz) || 1;
    cx /= cl;
    cz /= cl;
    const ox = vx + cx * R;
    const oz = vz + cz * R;
    const px = -cz; // across the legs
    const pz = cx;
    const side = Math.sign(-uix * px - uiz * pz) || 1; // the side the road comes in on
    const K = Math.ceil((Math.PI * R) / EVERY);
    for (let k = 0; k <= K; k++) {
      const phi = side * (Math.PI / 2) * (1 - (2 * k) / K);
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      out.push([ox + R * (-c * cx + s * px), oz + R * (-c * cz + s * pz)]);
    }
  }
  out.push(P[P.length - 1]);
  // 2. rounded: each pass cuts every corner at a quarter of its two sides
  for (let pass = 0; pass < 3; pass++) {
    const next = [out[0]];
    for (let i = 0; i + 1 < out.length; i++) {
      const [x0, z0] = out[i];
      const [x1, z1] = out[i + 1];
      if (i > 0) next.push([x0 * 0.75 + x1 * 0.25, z0 * 0.75 + z1 * 0.25]);
      if (i + 2 < out.length) next.push([x0 * 0.25 + x1 * 0.75, z0 * 0.25 + z1 * 0.75]);
    }
    next.push(out[out.length - 1]);
    out = next;
  }
  // 3. a point every EVERY metres along it
  let total = 0;
  const cum = [0];
  for (let i = 1; i < out.length; i++) cum.push((total += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1])));
  const n = Math.max(2, Math.round(total / EVERY) + 1);
  const xs = new Float64Array(n);
  const zs = new Float64Array(n);
  for (let k = 0, i = 0; k < n; k++) {
    const m = (total * k) / (n - 1);
    while (i + 2 < out.length && cum[i + 1] < m) i++;
    const t = (m - cum[i]) / (cum[i + 1] - cum[i] || 1);
    xs[k] = out[i][0] + (out[i + 1][0] - out[i][0]) * t;
    zs[k] = out[i][1] + (out[i + 1][1] - out[i][1]) * t;
  }
  // 4. the small kinks left where a turn meets its legs, eased (the ends stay put)
  for (let pass = 0; pass < 4; pass++) {
    let px = xs[0];
    let pz = zs[0];
    for (let k = 1; k + 1 < n; k++) {
      const x = xs[k];
      const z = zs[k];
      xs[k] = 0.25 * px + 0.5 * x + 0.25 * xs[k + 1];
      zs[k] = 0.25 * pz + 0.5 * z + 0.25 * zs[k + 1];
      px = x;
      pz = z;
    }
  }
  const ms = new Float64Array(n);
  for (let k = 1; k < n; k++) ms[k] = ms[k - 1] + Math.hypot(xs[k] - xs[k - 1], zs[k] - zs[k - 1]);
  return { xs, zs, ms, n, length: ms[n - 1] };
}

/**
 * @param {{xs: Float64Array, zs: Float64Array, ms: Float64Array, n: number, length: number}} line
 *   the road, in the walk's local frame (trail.lines[i])
 * @param {{sample: (x: number, z: number, zoom: number) => number}} heights
 */
export function createBench(line, heights) {
  const length = line.ms[line.n - 1] || line.length;
  // the road every STEP metres is plenty for the ground (the line itself is denser)
  const xs = [];
  const zs = [];
  const ms = [];
  {
    let i = 0;
    for (let m = 0; ; m = Math.min(length, m + STEP)) {
      while (i + 2 < line.n && line.ms[i + 1] <= m) i++;
      const t = (m - line.ms[i]) / (line.ms[i + 1] - line.ms[i] || 1);
      xs.push(line.xs[i] + (line.xs[i + 1] - line.xs[i]) * t);
      zs.push(line.zs[i] + (line.zs[i + 1] - line.zs[i]) * t);
      ms.push(m);
      if (m >= length) break;
    }
  }
  const n = xs.length;

  // segments by grid cell, each in every cell its reach (FADE) touches
  const grid = new Map();
  const gk = (i, j) => (i + 40000) * 80021 + (j + 40000);
  for (let s = 0; s + 1 < n; s++) {
    const i0 = Math.floor((Math.min(xs[s], xs[s + 1]) - FADE) / CELL);
    const i1 = Math.floor((Math.max(xs[s], xs[s + 1]) + FADE) / CELL);
    const j0 = Math.floor((Math.min(zs[s], zs[s + 1]) - FADE) / CELL);
    const j1 = Math.floor((Math.max(zs[s], zs[s + 1]) + FADE) / CELL);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const k = gk(i, j);
        let a = grid.get(k);
        if (!a) grid.set(k, (a = []));
        a.push(s);
      }
    }
  }

  // the road's height every STEP metres (the profile), worked out for the whole
  // road at once: see profile()
  const N = n;
  const W = Math.round(SMOOTH / STEP);
  let prof = null;

  function pointAt(m) {
    const k = Math.max(0, Math.min(n - 2, Math.floor(m / STEP)));
    const t = Math.max(0, Math.min(1, (m - ms[k]) / (ms[k + 1] - ms[k] || 1)));
    return [xs[k] + (xs[k + 1] - xs[k]) * t, zs[k] + (zs[k + 1] - zs[k]) * t];
  }
  /** A triangle-weighted moving average over ±w samples. */
  function smooth(h, w) {
    const out = new Float64Array(h.length);
    for (let k = 0; k < h.length; k++) {
      let sum = 0;
      let wsum = 0;
      for (let q = Math.max(0, k - w); q <= Math.min(h.length - 1, k + w); q++) {
        const wt = w + 1 - Math.abs(q - k);
        sum += h[q] * wt;
        wsum += wt;
      }
      out[k] = sum / wsum;
    }
    return out;
  }
  /**
   * The road's profile: the elevation along it (the finest loaded; the
   * mountain's coarse tiles always cover it), averaged over ±SMOOTH metres,
   * then held to MAX_GRADE either way, as a highway is graded: a bump the
   * elevation model puts under the line (a hairpin swinging out over a spur,
   * the line a few metres off the real road on a steep slope) becomes a cut,
   * a dip a fill. Null until there is elevation for the whole road.
   */
  function profile() {
    if (prof) return prof;
    const raw = new Float64Array(N);
    for (let k = 0; k < N; k++) {
      const v = heights.sample(xs[k], zs[k], 13);
      if (v !== v) return null;
      raw[k] = v;
    }
    let h = smooth(raw, W);
    const rise = MAX_GRADE * STEP;
    for (let it = 0; it < 3; it++) {
      for (let k = 1; k < N; k++) h[k] = Math.min(h[k - 1] + rise, Math.max(h[k - 1] - rise, h[k]));
      for (let k = N - 2; k >= 0; k--) h[k] = Math.min(h[k + 1] + rise, Math.max(h[k + 1] - rise, h[k]));
    }
    h = smooth(h, 2); // no corners where the grade limit took hold
    prof = h;
    return prof;
  }
  /** The road's height m metres along it (NaN until the elevation loads). */
  function roadHeight(m) {
    const h = profile();
    if (!h) return NaN;
    const f = Math.max(0, Math.min(length, m)) / STEP;
    const k = Math.min(N - 2, Math.floor(f));
    return h[k] + (h[k + 1] - h[k]) * (f - k);
  }

  return {
    roadHeight,
    /** What the road is drawn on at x/z, m metres along it: its own height, never under the ground. */
    surface(x, z, ground, m) {
      const g = ground.height(x, z);
      const hr = roadHeight(m);
      return hr === hr ? Math.max(g, hr) : g;
    },
    /**
     * The ground height at x/z, given the natural height h there: the shelf
     * near the road, h elsewhere, NaN while the road's height isn't known.
     */
    at(x, z, h) {
      const a = grid.get(gk(Math.floor(x / CELL), Math.floor(z / CELL)));
      if (!a) return h;
      let best = FADE;
      let bm = 0;
      // the switchbacks: other legs of the road pass within reach too. The
      // ground must not rise over any of them (the road is drawn at its own
      // height, never below the ground, so a leg it rose over would tilt and drop)
      let cap = Infinity;
      for (const s of a) {
        const ax = xs[s];
        const az = zs[s];
        const dx = xs[s + 1] - ax;
        const dz = zs[s + 1] - az;
        const len2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d >= FADE) continue;
        const m = ms[s] + (ms[s + 1] - ms[s]) * t;
        if (d < best) {
          best = d;
          bm = m;
        }
        // (only as far as a lattice triangle under the road can reach)
        if (d < CAP_R) {
          const hr = roadHeight(m);
          if (hr !== hr) return NaN;
          cap = Math.min(cap, hr + Math.max(0, d - FLAT) * CAP);
        }
      }
      if (best >= FADE) return h;
      const hr = roadHeight(bm);
      if (hr !== hr) return NaN;
      const u = best <= FLAT ? 1 : (FADE - best) / (FADE - FLAT);
      const w = u * u * (3 - 2 * u);
      return Math.min(cap, h + (hr - h) * w);
    },
    /** Finer elevation arrived: work the profile out again. */
    reset() {
      prof = null;
    },
  };
}
