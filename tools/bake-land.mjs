// Bakes Copper 9's land once: an eroded mountain valley into Assets/World/land/ and a Unity RAW into deliver/unity/
// Node: docker run --rm -v "<repo>:/w" -w /w node:22-alpine node tools/bake-land.mjs [preview.png]; a browser: bakeLand({ deflate })

import { SITES } from '../src/world/sites.js';

const SIZE = 4096;
const RES = 1025;
const CELL = SIZE / (RES - 1);
const SEED = 3050;
const DROPS = 450000;
const OUT = 'Assets/World/land/';
const UNITY = 'deliver/unity/';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const unit = (v) => v.map((x) => x / Math.hypot(...v));
const SUN = unit([0.432, 0.391, 0.813]);
const PADS = [...SITES.map((s) => ({ x: s.x, z: s.z, r: s.r })), { x: 0, z: 0, r: 30 }];
// the frozen lake beside the camp: centre and radius of the ice in metres
const LAKE = { x: -185, z: 240, r: 62 };
// the level ring round a place: at least two samples past its radius
const flatOf = (r) => Math.max(r * 1.15, r + 8);

// small seeded random numbers in [0, 1)
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// the land, its masks and the files that hold them; deflate(bytes) gives zlib bytes
export async function bakeLand({ deflate, preview = false, drops = DROPS, frost = true, shape = {} }) {
  const S = { foot: 110, near: 260, span: 500, base: 250, amp: 1500, bias: 0.25, soft: 120, pow: 1, scale: 1500, oct: 9, rim: 150, warp: 380, butt: 140, grain: 22, brush: 6, hill: 200, hillScale: 700, hillRidge: 260, ridgeScale: 420, ridgeOct: 5, fill: 0.4, patch: -0.1, ...shape };
  const rand = rng(SEED);

  // seeded 2D gradient noise in about [-1, 1]
  const PERM = new Uint16Array(512);
  const GX = new Float64Array(256);
  const GY = new Float64Array(256);
  {
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const k = Math.floor(rand() * (i + 1));
      [p[i], p[k]] = [p[k], p[i]];
    }
    for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
    for (let i = 0; i < 256; i++) {
      const a = rand() * 2 * Math.PI;
      GX[i] = Math.cos(a);
      GY[i] = Math.sin(a);
    }
  }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  function noise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const X = xi & 255;
    const Y = yi & 255;
    const g = (ix, iy, dx, dy) => {
      const h = PERM[PERM[ix] + iy];
      return GX[h] * dx + GY[h] * dy;
    };
    const n00 = g(X, Y, xf, yf);
    const n10 = g(X + 1, Y, xf - 1, yf);
    const n01 = g(X, Y + 1, xf, yf - 1);
    const n11 = g(X + 1, Y + 1, xf - 1, yf - 1);
    const u = fade(xf);
    const v = fade(yf);
    const a = n00 + u * (n10 - n00);
    const b = n01 + u * (n11 - n01);
    return (a + v * (b - a)) * 1.41;
  }
  function fbm(x, y, oct) {
    let s = 0;
    let amp = 0.5;
    let f = 1;
    let n = 0;
    for (let o = 0; o < oct; o++) {
      s += amp * noise(x * f + o * 31.7, y * f - o * 17.3);
      n += amp;
      amp *= 0.5;
      f *= 2.03;
    }
    return s / n;
  }
  // sharp-crested ridges in 0..1, rougher where already high
  function ridged(x, y, oct, gain = 0.5) {
    let s = 0;
    let amp = 0.5;
    let f = 1;
    let w = 1;
    let n = 0;
    for (let o = 0; o < oct; o++) {
      let r = 1 - Math.abs(noise(x * f + o * 13.1, y * f - o * 7.9));
      r *= r * w;
      w = clamp(r * 1.7, 0, 1);
      s += r * amp;
      n += amp;
      amp *= gain;
      f *= 2.07;
    }
    return s / n;
  }
  // value noise in [-1, 1] with its two derivatives
  const hash = (i, j) => PERM[(PERM[i & 255] + (j & 255)) & 511] / 127.5 - 1;
  function noised(x, y) {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const du = 30 * fx * fx * (fx * (fx - 2) + 1);
    const dv = 30 * fy * fy * (fy * (fy - 2) + 1);
    const a = hash(i, j);
    const b = hash(i + 1, j);
    const c = hash(i, j + 1);
    const e = hash(i + 1, j + 1);
    const k1 = b - a;
    const k2 = c - a;
    const k4 = a - b - c + e;
    return [a + k1 * u + k2 * v + k4 * u * v, du * (k1 + k4 * v), dv * (k2 + k4 * u)];
  }
  // fBm whose finer layers fade where the coarser ones are steep: sharp ridges, smooth valleys, in about [-1, 1]
  function eroded(x, y, oct) {
    let a = 0;
    let b = 0.5;
    let dx = 0;
    let dy = 0;
    for (let o = 0; o < oct; o++) {
      const [n, nx, ny] = noised(x, y);
      dx += nx;
      dy += ny;
      a += (b * n) / (1 + dx * dx + dy * dy);
      b *= 0.5;
      const qx = 1.6 * x - 1.2 * y;
      y = 1.2 * x + 1.6 * y + 0.37;
      x = qx + 0.71;
    }
    return a;
  }
  // polynomial smooth maximum of a and b over k metres
  function smax(a, b, k) {
    const h = clamp(0.5 + (0.5 * (a - b)) / k, 0, 1);
    return b + (a - b) * h + k * h * (1 - h);
  }

  // the valley: its centre line, half width and floor height along z, and where its head wall stands
  const valleyX = (z) => 50 + 40 * Math.sin(z / 600) + 260 * sm(500, 2000, z) * Math.sin((z - 500) / 900);
  const halfW = (z) => 310 + 40 * Math.sin(z / 330 + 1.1) - 120 * sm(700, 1900, z);
  const floorH = (z) => -0.006 * z;
  const headZ = (x) => -660 + 30 * Math.sin(x / 200);
  // metres beyond the valley floor's edge (negative inside it)
  function beyond(x, z) {
    const side = Math.abs(x - valleyX(z)) - halfW(z);
    return smax(side, headZ(x) - z, 90) + 45 * fbm(x / 500, z / 500, 3);
  }

  const N = RES * RES;
  const H = new Float64Array(N);
  const at = (i) => -SIZE / 2 + i * CELL;

  // stage 1: the mountains, everywhere
  for (let j = 0; j < RES; j++)
    for (let i = 0; i < RES; i++) {
      const x = at(i);
      const z = at(j);
      const wx = x + S.warp * fbm(x / 1300, z / 1300, 3);
      const wz = z + S.warp * fbm(x / 1300 + 7.3, z / 1300 - 2.1, 3);
      const d = beyond(x, z);
      // hill-scale ridges and gullies everywhere, foothills rising off the old valley's edge, then the high range from a distance the noise moves
      let calm = sm(LAKE.r + 40, LAKE.r + 320, Math.hypot(x - LAKE.x, z - LAKE.z));
      for (const p of PADS) calm = Math.min(calm, sm(p.r * 1.3, p.r * 6, Math.hypot(x - p.x, z - p.z)));
      const hill = S.hill * 0.55 + (0.2 + 0.8 * calm) * (S.hill * 0.45 * eroded(wx / S.hillScale + 2.7, wz / S.hillScale - 6.2, 7) + S.hillRidge * (ridged(wx / S.ridgeScale - 3.1, wz / S.ridgeScale + 4.4, S.ridgeOct) - 0.35));
      const foot = sm(-30, 280, d) * S.foot * clamp(0.8 + 1.6 * fbm(wx / 460 + 3.3, wz / 460 - 1.7, 4), 0.15, 1.8);
      const start = S.near + 300 * fbm(x / 900 - 5.1, z / 900 + 2.2, 2);
      const m = sm(start, start + S.span, d);
      const e = eroded(wx / S.scale + 11.3, wz / S.scale - 4.1, S.oct);
      const edge = Math.max(Math.abs(x), Math.abs(z));
      const lift = S.base + S.amp * (e + S.bias);
      let h = floorH(z) + hill + foot + m ** S.pow * (S.soft * Math.log1p(Math.exp(lift / S.soft))) + S.rim * sm(900, 2048, edge) * m;
      h += m * S.butt * (ridged(wx / 280 + 1.3, wz / 280 - 2.7, 3) - 0.35) + m * S.grain * fbm(wx / 70 - 4.4, wz / 70 + 8.1, 3);
      H[j * RES + i] = h;
    }

  // stage 2: water: droplets that carve on the way down and drop their load where they slow (heights in units of 300 m)
  const FLOW = new Float32Array(N);
  {
    const K = 300;
    for (let k = 0; k < N; k++) H[k] /= K;
    const R = S.brush;
    const brush = [];
    let wsum = 0;
    for (let dj = -R; dj <= R; dj++)
      for (let di = -R; di <= R; di++) {
        const d = Math.hypot(di, dj);
        if (d > R) continue;
        brush.push([dj * RES + di, 1 - d / R]);
        wsum += 1 - d / R;
      }
    const BO = new Int32Array(brush.map((b) => b[0]));
    const BW = new Float64Array(brush.map((b) => b[1] / wsum));
    const INERTIA = 0.05;
    const CAP = 4;
    const MIN_CAP = 0.01;
    const DEPOSIT = 0.3;
    const ERODE = 0.3;
    const EVAP = 0.012;
    const GRAV = 4;
    const STEPS = 90;
    const sample = (px, pz) => {
      const i = px | 0;
      const j = pz | 0;
      const fx = px - i;
      const fz = pz - j;
      const k = j * RES + i;
      return H[k] * (1 - fx) * (1 - fz) + H[k + 1] * fx * (1 - fz) + H[k + RES] * (1 - fx) * fz + H[k + RES + 1] * fx * fz;
    };
    for (let n = 0; n < drops; n++) {
      let px = R + rand() * (RES - 2 * R - 2);
      let pz = R + rand() * (RES - 2 * R - 2);
      let dx = 0;
      let dz = 0;
      let speed = 1;
      let water = 1;
      let load = 0;
      for (let s = 0; s < STEPS; s++) {
        const i = px | 0;
        const j = pz | 0;
        const fx = px - i;
        const fz = pz - j;
        const k = j * RES + i;
        const a = H[k];
        const b = H[k + 1];
        const c = H[k + RES];
        const e = H[k + RES + 1];
        const gx = (b - a) * (1 - fz) + (e - c) * fz;
        const gz = (c - a) * (1 - fx) + (e - b) * fx;
        const h = a * (1 - fx) * (1 - fz) + b * fx * (1 - fz) + c * (1 - fx) * fz + e * fx * fz;
        dx = dx * INERTIA - gx * (1 - INERTIA);
        dz = dz * INERTIA - gz * (1 - INERTIA);
        const len = Math.hypot(dx, dz);
        if (len < 1e-12) break;
        dx /= len;
        dz /= len;
        px += dx;
        pz += dz;
        if (px < R || pz < R || px >= RES - R - 1 || pz >= RES - R - 1) break;
        FLOW[k] += water;
        const dh = sample(px, pz) - h;
        const cap = Math.max(-dh * speed * water * CAP, MIN_CAP);
        if (load > cap || dh > 0) {
          const put = dh > 0 ? Math.min(dh * S.fill, load) : (load - cap) * DEPOSIT;
          load -= put;
          H[k] += put * (1 - fx) * (1 - fz);
          H[k + 1] += put * fx * (1 - fz);
          H[k + RES] += put * (1 - fx) * fz;
          H[k + RES + 1] += put * fx * fz;
        } else {
          const take = Math.min((cap - load) * ERODE, -dh);
          for (let q = 0; q < BO.length; q++) {
            const kk = k + BO[q];
            const w = take * BW[q];
            const got = H[kk] < w ? H[kk] : w;
            H[kk] -= got;
            load += got;
          }
        }
        speed = Math.sqrt(Math.max(0, speed * speed - dh * GRAV));
        water *= 1 - EVAP;
      }
    }
    for (let k = 0; k < N; k++) H[k] *= K;
  }

  // stage 3: frost: rock steeper than about 52° crumbles to scree below it
  {
    const talus = Math.tan((52 * Math.PI) / 180) * CELL;
    const nb = [1, -1, RES, -RES];
    for (let it = 0; it < (frost ? 6 : 0); it++)
      for (let j = 1; j < RES - 1; j++)
        for (let i = 1; i < RES - 1; i++) {
          const k = j * RES + i;
          let lo = k;
          let drop = 0;
          for (const o of nb) {
            const d = H[k] - H[k + o];
            if (d > drop) {
              drop = d;
              lo = k + o;
            }
          }
          if (drop > talus) {
            const move = 0.25 * (drop - talus);
            H[k] -= move;
            H[lo] += move;
          }
        }
  }

  // stage 4: the landing at 0 m, the frozen lake in its hollow, flat pads under the places, and roads from the landing to each
  const ROADS = [];
  let LAKE_H = 0;
  let ROAD_DIST = null;
  {
    const near = (x, z) => {
      const i = clamp(Math.round((x + SIZE / 2) / CELL), 0, RES - 1);
      const j = clamp(Math.round((z + SIZE / 2) / CELL), 0, RES - 1);
      return H[j * RES + i];
    };
    const shift = near(0, 0);
    for (let k = 0; k < N; k++) H[k] -= shift;
    // the lake: ice at the low of its basin, a near-level shore, then blended back into the slopes
    {
      const L = LAKE;
      const round = [];
      for (let a = 0; a < 6.28; a += 0.2) for (const f of [0, 0.4, 0.8, 1.2]) round.push(near(L.x + Math.cos(a) * (L.r + 60) * f, L.z + Math.sin(a) * (L.r + 60) * f));
      round.sort((a, b) => a - b);
      LAKE_H = round[Math.floor(round.length * 0.1)] - 2;
      for (let j = 0; j < RES; j++)
        for (let i = 0; i < RES; i++) {
          const d = Math.hypot(at(i) - L.x, at(j) - L.z);
          if (d > L.r + 170) continue;
          const k = j * RES + i;
          const shore = LAKE_H + 1.6 * sm(L.r, L.r + 35, d);
          H[k] = d <= L.r ? LAKE_H : shore + (H[k] - shore) * sm(L.r + 35, L.r + 170, d);
        }
    }
    const level = PADS.map((p) => {
      let s = 0;
      let n = 0;
      for (let a = 0; a < 6.28; a += 0.4) for (const f of [0, 0.5, 1]) (s += near(p.x + Math.cos(a) * p.r * f, p.z + Math.sin(a) * p.r * f)), n++;
      return s / n;
    });
    level[PADS.length - 1] = 0;
    for (let j = 0; j < RES; j++)
      for (let i = 0; i < RES; i++) {
        const k = j * RES + i;
        PADS.forEach((p, q) => {
          const w = 1 - sm(flatOf(p.r), flatOf(p.r) + 1.25 * p.r, Math.hypot(at(i) - p.x, at(j) - p.z));
          if (w > 0) H[k] += (level[q] - H[k]) * w;
        });
      }
    // roads: a tree from the landing, each the cheapest way on a 16 m grid from the roads so far, cost rising steeply with grade and off other pads and the lake
    const G = 16;
    const GN = Math.floor(2400 / G) + 1;
    const gx = (c) => -1200 + c * G;
    const STEPS = [];
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if ((di || dj) && (Math.abs(di) !== 2 || Math.abs(dj) !== 2) && !(Math.abs(di) === 2 && dj === 0) && !(Math.abs(dj) === 2 && di === 0)) STEPS.push([di, dj]);
    const GRADE = Math.tan((12 * Math.PI) / 180);
    function route(to, avoid, starts) {
      const cost = new Float64Array(GN * GN).fill(Infinity);
      const from = new Int32Array(GN * GN).fill(-1);
      const cell = (x, z) => clamp(Math.round((z + 1200) / G), 0, GN - 1) * GN + clamp(Math.round((x + 1200) / G), 0, GN - 1);
      const goal = cell(to.x, to.z);
      const heap = [];
      for (const s of starts) {
        const c = cell(s.x, s.z);
        if (cost[c] !== 0) (cost[c] = 0), heap.push([0, c]);
      }
      const push = (f, c) => {
        heap.push([f, c]);
        let q = heap.length - 1;
        while (q > 0 && heap[(q - 1) >> 1][0] > heap[q][0]) ([heap[q], heap[(q - 1) >> 1]] = [heap[(q - 1) >> 1], heap[q]]), (q = (q - 1) >> 1);
      };
      const pop = () => {
        const top = heap[0];
        const last = heap.pop();
        if (heap.length) {
          heap[0] = last;
          let q = 0;
          for (;;) {
            const l = 2 * q + 1;
            const r = l + 1;
            let m = q;
            if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
            if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
            if (m === q) break;
            [heap[q], heap[m]] = [heap[m], heap[q]];
            q = m;
          }
        }
        return top;
      };
      const hx = (c) => gx(c % GN);
      const hz = (c) => gx(Math.floor(c / GN));
      while (heap.length) {
        const [, c] = pop();
        if (c === goal) break;
        const ci = c % GN;
        const cj = Math.floor(c / GN);
        const h0 = near(hx(c), hz(c));
        for (const [di, dj] of STEPS) {
          const ni = ci + di;
          const nj = cj + dj;
          if (ni < 0 || nj < 0 || ni >= GN || nj >= GN) continue;
          const nc = nj * GN + ni;
          const x = gx(ni);
          const z = gx(nj);
          const len = G * Math.hypot(di, dj);
          const grade = Math.abs(near(x, z) - h0) / len;
          let step = len * (1 + (grade / GRADE) ** 4);
          if (avoid(x, z)) step += 4000;
          if (cost[c] + step < cost[nc]) {
            cost[nc] = cost[c] + step;
            from[nc] = c;
            push(cost[nc] + Math.hypot(x - to.x, z - to.z), nc);
          }
        }
      }
      const path = [];
      for (let c = goal; c !== -1; c = from[c]) path.push([hx(c), hz(c)]);
      return path.reverse();
    }
    // a path resampled every 4 m after rounding its corners
    function smooth(path) {
      let p = path.map((q) => [...q]);
      for (let it = 0; it < 6; it++) p = p.map((q, n) => (n === 0 || n === p.length - 1 ? q : [(p[n - 1][0] + 2 * q[0] + p[n + 1][0]) / 4, (p[n - 1][1] + 2 * q[1] + p[n + 1][1]) / 4]));
      const out = [p[0]];
      let carry = 0;
      for (let n = 1; n < p.length; n++) {
        const [ax, az] = p[n - 1];
        const [bx, bz] = p[n];
        const len = Math.hypot(bx - ax, bz - az);
        for (let s = 4 - carry; s <= len; s += 4) out.push([ax + ((bx - ax) * s) / len, az + ((bz - az) * s) / len]);
        carry = (carry + len) % 4;
      }
      if (Math.hypot(out.at(-1)[0] - p.at(-1)[0], out.at(-1)[1] - p.at(-1)[1]) > 2) out.push(p.at(-1));
      else out[out.length - 1] = p.at(-1);
      return out;
    }
    const ends = [...SITES.map((s, q) => ({ id: s.id, x: s.x, z: s.z, r: s.r, h: level[q] })), { id: 'lake', x: LAKE.x, z: LAKE.z, r: LAKE.r + 30, h: LAKE_H + 1.6 }].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    const ROAD_HALF = 4;
    const ROAD_BANK = 19;
    const best = new Float64Array(N).fill(Infinity);
    const BED = new Float32Array(N);
    // points a new road may branch from: { x, z, h, road, q } with road.points[q] the point itself
    const NET = [{ x: 0, z: 0, h: 0, road: null, q: 0 }];
    for (const e of ends) {
      const raw = route(e, (x, z) => (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 25 && e.id !== 'lake') || SITES.some((s) => s.id !== e.id && Math.hypot(x - s.x, z - s.z) < s.r * 1.3), NET);
      let src = NET[0];
      for (const s of NET) if (Math.hypot(s.x - raw[0][0], s.z - raw[0][1]) < Math.hypot(src.x - raw[0][0], src.z - raw[0][1])) src = s;
      let pts = smooth([[src.x, src.z], ...raw.slice(1, -1), [e.x, e.z]]);
      // from the landing pad's edge to the place's pad edge
      const cut = pts.findIndex((q) => Math.hypot(q[0] - e.x, q[1] - e.z) < e.r * 0.9);
      if (cut > 0) pts = pts.slice(0, cut + 1);
      // heights along it: the ground, eased, then held inside the band 12° grades from the pinned points allow
      const n = pts.length;
      let prof = pts.map(([x, z]) => near(x, z));
      for (let it = 0; it < 8; it++) prof = prof.map((h, q) => (q === 0 || q === n - 1 ? h : (prof[q - 1] + 2 * h + prof[q + 1]) / 4));
      const run = [0];
      for (let q = 1; q < n; q++) run.push(run[q - 1] + Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1]));
      const pins = [];
      pts.forEach(([x, z], q) => {
        if (q === 0) pins.push([run[q], src.h]);
        else if (Math.hypot(x, z) < flatOf(30)) pins.push([run[q], 0]);
        else if (q === n - 1 || (e.id !== 'lake' && Math.hypot(x - e.x, z - e.z) < flatOf(e.r))) pins.push([run[q], e.h]);
        else if (PADS.some((p) => Math.hypot(x - p.x, z - p.z) < flatOf(p.r))) pins.push([run[q], level[PADS.findIndex((p) => Math.hypot(x - p.x, z - p.z) < flatOf(p.r))]]);
        else if (best[clamp(Math.round((z + SIZE / 2) / CELL), 0, RES - 1) * RES + clamp(Math.round((x + SIZE / 2) / CELL), 0, RES - 1)] < 8) pins.push([run[q], BED[clamp(Math.round((z + SIZE / 2) / CELL), 0, RES - 1) * RES + clamp(Math.round((x + SIZE / 2) / CELL), 0, RES - 1)]]);
      });
      const g = GRADE * 0.92;
      for (let q = 0; q < n; q++) {
        let lo = -Infinity;
        let hi = Infinity;
        for (const [r, h] of pins) (lo = Math.max(lo, h - Math.abs(run[q] - r) * g)), (hi = Math.min(hi, h + Math.abs(run[q] - r) * g));
        const step = q ? (run[q] - run[q - 1]) * g : Infinity;
        prof[q] = clamp(clamp(prof[q], lo, hi), q ? prof[q - 1] - step : -Infinity, q ? prof[q - 1] + step : Infinity);
      }
      // the bed and its banks, nearest stretch of this road winning, carved now so later roads can share it
      const near2 = new Float32Array(N).fill(Infinity);
      const bed = new Float32Array(N);
      const touched = [];
      for (let q = 0; q < n - 1; q++) {
        const [ax, az] = pts[q];
        const [bx, bz] = pts[q + 1];
        const i0 = clamp(Math.floor((Math.min(ax, bx) - ROAD_BANK + SIZE / 2) / CELL), 0, RES - 1);
        const i1 = clamp(Math.ceil((Math.max(ax, bx) + ROAD_BANK + SIZE / 2) / CELL), 0, RES - 1);
        const j0 = clamp(Math.floor((Math.min(az, bz) - ROAD_BANK + SIZE / 2) / CELL), 0, RES - 1);
        const j1 = clamp(Math.ceil((Math.max(az, bz) + ROAD_BANK + SIZE / 2) / CELL), 0, RES - 1);
        const len2 = (bx - ax) ** 2 + (bz - az) ** 2;
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const x = at(i);
            const z = at(j);
            const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / len2, 0, 1);
            const d = Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az));
            const k = j * RES + i;
            if (d >= ROAD_BANK) continue;
            if (near2[k] === Infinity) touched.push(k);
            if (d < near2[k]) (near2[k] = d), (bed[k] = prof[q] + t * (prof[q + 1] - prof[q]));
          }
      }
      for (const k of touched) {
        const x = at(k % RES);
        const z = at(Math.floor(k / RES));
        if (near2[k] >= best[k] || PADS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 6) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 5) continue;
        H[k] = bed[k] + (H[k] - bed[k]) * sm(ROAD_HALF, ROAD_BANK, near2[k]);
        best[k] = near2[k];
        BED[k] = bed[k];
      }
      const road = { to: e.id, from: src.road?.to ?? 'landing', points: [...(src.road ? src.road.points.slice(0, src.q) : []), ...pts.map(([x, z], q) => [+x.toFixed(2), +z.toFixed(2), +prof[q].toFixed(2)])] };
      ROADS.push(road);
      const head = src.road ? src.q : 0;
      pts.forEach(([x, z], q) => q && NET.push({ x, z, h: prof[q], road, q: head + q }));
    }
    ROAD_DIST = best;
  }

  // slope in radians from central differences
  const slopeAt = (i, j) => {
    const i0 = Math.max(0, i - 1);
    const i1 = Math.min(RES - 1, i + 1);
    const j0 = Math.max(0, j - 1);
    const j1 = Math.min(RES - 1, j + 1);
    const gx = (H[j * RES + i1] - H[j * RES + i0]) / ((i1 - i0) * CELL);
    const gz = (H[j1 * RES + i] - H[j0 * RES + i]) / ((j1 - j0) * CELL);
    return Math.atan(Math.hypot(gx, gz));
  };
  const bil = (u, v) => {
    u = clamp(u, 0, RES - 1.001);
    v = clamp(v, 0, RES - 1.001);
    const i = u | 0;
    const j = v | 0;
    const fx = u - i;
    const fz = v - j;
    const k = j * RES + i;
    return H[k] * (1 - fx) * (1 - fz) + H[k + 1] * fx * (1 - fz) + H[k + RES] * (1 - fx) * fz + H[k + RES + 1] * fx * fz;
  };

  // the masks: R gullies, G open sky, B forest, A sunlight
  const MASK = new Uint8Array(N * 4);
  {
    const sorted = Float32Array.from(FLOW).sort();
    const top = Math.max(1e-6, Math.log1p(sorted[Math.floor(N * 0.995)]));
    const dirs = Array.from({ length: 8 }, (_, d) => [Math.cos((d * Math.PI) / 4), Math.sin((d * Math.PI) / 4)]);
    const sx = SUN[0] / Math.hypot(SUN[0], SUN[2]);
    const sz = SUN[2] / Math.hypot(SUN[0], SUN[2]);
    const tanSun = SUN[1] / Math.hypot(SUN[0], SUN[2]);
    for (let j = 0; j < RES; j++)
      for (let i = 0; i < RES; i++) {
        const k = j * RES + i;
        const x = at(i);
        const z = at(j);
        const h0 = H[k];
        const slope = slopeAt(i, j);
        const flow = sm(0.35, 0.8, Math.log1p(FLOW[k]) / top) * sm(0.06, 0.16, slope);
        let sky = 0;
        for (const [dx, dz] of dirs) {
          let worst = 0;
          for (let t = 1; t < 160; t *= 1.25) {
            const rise = (bil(i + dx * t, j + dz * t) - h0) / (t * CELL);
            if (rise > worst) worst = rise;
          }
          sky += 1 - worst / Math.hypot(1, worst);
        }
        sky /= 8;
        let sun = 1;
        for (let t = 1; t < 750; t *= 1.06) {
          const ray = h0 + 1.5 + t * CELL * tanSun;
          const gap = ray - bil(i + sx * t, j + sz * t);
          sun = Math.min(sun, (10 * gap) / (t * CELL));
          if (sun <= 0) break;
        }
        sun = clamp(sun, 0, 1);
        const rel = h0 - floorH(z);
        let forest = (1 - sm(450, 750, rel)) * (1 - sm(0.68, 0.84, slope)) * (1 - sm(0.55, 0.85, flow)) * sm(S.patch - 0.3, S.patch, fbm(x / 230, z / 230, 4) + 0.25 * fbm(x / 60, z / 60, 2));
        for (const p of PADS) forest *= sm(p.r * 1.6, p.r * 2.8, Math.hypot(x - p.x, z - p.z));
        forest *= sm(6, 14, ROAD_DIST[k]) * sm(LAKE.r + 30, LAKE.r + 50, Math.hypot(x - LAKE.x, z - LAKE.z));
        MASK[k * 4] = Math.round(255 * flow);
        MASK[k * 4 + 1] = Math.round(255 * sky);
        MASK[k * 4 + 2] = Math.round(255 * clamp(forest, 0, 1));
        MASK[k * 4 + 3] = Math.round(255 * sun);
      }
  }


  // PNG writing: CRC, chunks, and the best of the five row filters
  const CRC = new Uint32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const join = (parts) => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) (out.set(p, o), (o += p.length));
    return out;
  };
  function chunk(type, data) {
    const out = new Uint8Array(12 + data.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  }
  async function png(w, h, depth, colour, bpp, rows) {
    const stride = w * bpp;
    const raw = new Uint8Array(h * (stride + 1));
    let prev = new Uint8Array(stride);
    const paeth = (a, b, c) => {
      const p = a + b - c;
      const pa = Math.abs(p - a);
      const pb = Math.abs(p - b);
      const pc = Math.abs(p - c);
      return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    };
    const o = new Uint8Array(stride);
    for (let y = 0; y < h; y++) {
      const cur = rows(y);
      let bestF = 0;
      let bestSum = Infinity;
      for (let f = 0; f < 5; f++) {
        let sum = 0;
        for (let x = 0; x < stride; x++) {
          const a = x >= bpp ? cur[x - bpp] : 0;
          const b = prev[x];
          const c = x >= bpp ? prev[x - bpp] : 0;
          const p = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paeth(a, b, c);
          const v = (cur[x] - p) & 255;
          sum += v < 128 ? v : 256 - v;
        }
        if (sum < bestSum) (bestSum = sum), (bestF = f);
      }
      const base = y * (stride + 1);
      raw[base] = bestF;
      for (let x = 0; x < stride; x++) {
        const a = x >= bpp ? cur[x - bpp] : 0;
        const b = prev[x];
        const c = x >= bpp ? prev[x - bpp] : 0;
        const p = bestF === 0 ? 0 : bestF === 1 ? a : bestF === 2 ? b : bestF === 3 ? (a + b) >> 1 : paeth(a, b, c);
        o[x] = (cur[x] - p) & 255;
      }
      raw.set(o, base + 1);
      prev = Uint8Array.from(cur);
    }
    const ihdr = new Uint8Array(13);
    const dv = new DataView(ihdr.buffer);
    dv.setUint32(0, w);
    dv.setUint32(4, h);
    ihdr[8] = depth;
    ihdr[9] = colour;
    return join([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', await deflate(raw)), chunk('IEND', new Uint8Array(0))]);
  }

  let min = Infinity;
  let max = -Infinity;
  for (const h of H) (min = Math.min(min, h)), (max = Math.max(max, h));
  const RAW = new Uint16Array(N);
  for (let k = 0; k < N; k++) RAW[k] = Math.round(((H[k] - min) / (max - min)) * 65535);

  const files = {};
  files[OUT + 'height.png'] = await png(RES, RES, 16, 0, 2, (y) => {
    const row = new Uint8Array(RES * 2);
    for (let x = 0; x < RES; x++) {
      const v = RAW[y * RES + x];
      row[2 * x] = v >> 8;
      row[2 * x + 1] = v & 255;
    }
    return row;
  });
  files[OUT + 'mask.png'] = await png(RES, RES, 8, 6, 4, (y) => MASK.subarray(y * RES * 4, (y + 1) * RES * 4));
  const pick = rng(SEED + 9);
  const checks = Array.from({ length: 64 }, () => {
    const i = Math.floor(pick() * RES);
    const j = Math.floor(pick() * RES);
    return [i, j, RAW[j * RES + i]];
  });
  files[OUT + 'land.json'] = new TextEncoder().encode(JSON.stringify({ size: SIZE, res: RES, min: +min.toFixed(4), max: +max.toFixed(4), sun: SUN, seed: SEED, checks, lake: { ...LAKE, h: +LAKE_H.toFixed(3) }, roads: ROADS }));
  const le = new Uint8Array(N * 2);
  for (let k = 0; k < N; k++) (le[2 * k] = RAW[k] & 255), (le[2 * k + 1] = RAW[k] >> 8);
  files[UNITY + 'copper9-height.r16'] = le;
  files[UNITY + 'README.txt'] = new TextEncoder().encode(
    `Copper 9 land for Unity's terrain (Terrain > Import Raw)\r\n\r\nFile: copper9-height.r16\r\nDepth: 16 bit, Byte Order: Windows (little endian)\r\nResolution: ${RES} x ${RES}\r\nTerrain Size: ${SIZE} x ${(max - min).toFixed(1)} x ${SIZE} metres (width x height x length)\r\nRows run north (z = -${SIZE / 2}) to south; tick Flip Vertically if the gate ends up at the south.\r\nThe landing spot sits ${(-min).toFixed(1)} m above the terrain's base.\r\n`,
  );

  // a shaded picture of the land for looking at, if asked
  if (preview)
    files.preview = await png(RES, RES, 8, 2, 3, (y) => {
      const row = new Uint8Array(RES * 3);
      for (let x = 0; x < RES; x++) {
        const k = y * RES + x;
        const x0 = Math.max(0, x - 1);
        const x1 = Math.min(RES - 1, x + 1);
        const y0 = Math.max(0, y - 1);
        const y1 = Math.min(RES - 1, y + 1);
        const gx = (H[y * RES + x1] - H[y * RES + x0]) / ((x1 - x0) * CELL);
        const gz = (H[y1 * RES + x] - H[y0 * RES + x]) / ((y1 - y0) * CELL);
        const n = unit([-gx, 1, -gz]);
        const lit = Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]) * (MASK[k * 4 + 3] / 255);
        const shade = 0.3 + 0.7 * Math.min(1, lit * 1.8) * (0.4 + 0.6 * (MASK[k * 4 + 1] / 255));
        const steep = Math.hypot(gx, gz) > 0.84;
        const f = MASK[k * 4 + 2] / 255;
        const base = steep ? [0.45, 0.42, 0.4] : [0.95, 0.97, 1];
        const col = base.map((c, q) => c * (1 - 0.6 * f) + [0.1, 0.22, 0.12][q] * 0.6 * f);
        col[2] = Math.min(1, col[2] + (MASK[k * 4] / 255) * 0.5);
        for (let q = 0; q < 3; q++) row[3 * x + q] = Math.round(255 * clamp(col[q] * shade, 0, 1));
      }
      return row;
    });

  let steep = 0;
  let forest = 0;
  for (let j = 1; j < RES - 1; j += 2) for (let i = 1; i < RES - 1; i += 2) (steep += slopeAt(i, j) > Math.PI / 4 ? 1 : 0), (forest += MASK[(j * RES + i) * 4 + 2] > 127 ? 1 : 0);
  const all = ((RES - 2) / 2) ** 2;
  const note = `land: ${min.toFixed(1)}..${max.toFixed(1)} m, steeper than 45°: ${((100 * steep) / all).toFixed(2)} %, forest: ${((100 * forest) / all).toFixed(1)} %`;
  return { files, note, H, MASK, FLOW, RES, CELL };
}

// run from Node: writes the files under the working folder, and the picture where asked
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('bake-land.mjs')) {
  const fs = await import('node:fs');
  const zlib = await import('node:zlib');
  const { files, note } = await bakeLand({ deflate: async (b) => new Uint8Array(zlib.deflateSync(b, { level: 9 })), preview: Boolean(process.argv[2]) });
  for (const [path, bytes] of Object.entries(files)) {
    const to = path === 'preview' ? process.argv[2] : path;
    fs.mkdirSync(to.replace(/[^/]*$/, '') || '.', { recursive: true });
    fs.writeFileSync(to, bytes);
  }
  console.log(note);
}
