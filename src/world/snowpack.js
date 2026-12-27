// The deep snow round the walker: trenches and berms the steps plough into a window that follows them, filled again by falling snow
import { SITES, SPIRE } from './sites.js';
import { waysOf } from './ways.js';
import { SOLE, pressed } from './sole.js';

// the window's width and cells, the trench's depth, the berm's height and the eye's sink in metres, and how fast falling snow fills
export const PACK = { span: 24, n: 1024, deep: 0.34, berm: 0.11, sink: 0.26, fill: 0.028 };

const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// how deep the snow lies at (x, z), 0..1: full in the open, packed on the road beds and the places, a dusting on the lake ice, none to dig where firm(x, z) is 1
export function softness(land, firm = () => 0) {
  const { res, size } = land;
  const cell = size / (res - 1);
  const v = new Float32Array(res * res).fill(1);
  const stamp = (x, z, reach, at) => {
    for (let j = Math.max(0, Math.floor((z + size / 2 - reach) / cell)); j <= Math.min(res - 1, Math.ceil((z + size / 2 + reach) / cell)); j++)
      for (let i = Math.max(0, Math.floor((x + size / 2 - reach) / cell)); i <= Math.min(res - 1, Math.ceil((x + size / 2 + reach) / cell)); i++) {
        const k = j * res + i;
        v[k] = Math.min(v[k], at(Math.hypot(-size / 2 + i * cell - x, -size / 2 + j * cell - z)));
      }
  };
  for (const road of waysOf(land)) for (const [x, z] of road.points) stamp(x, z, 9, (d) => 0.25 + 0.75 * sm(5, 8, d));
  for (const s of [...SITES, SPIRE, { x: 0, z: 0, r: 30 }]) stamp(s.x, s.z, s.r * 1.3 + 8, (d) => 0.3 + 0.7 * sm(s.r * 1.1, s.r * 1.3 + 8, d));
  if (land.lake) stamp(land.lake.x, land.lake.z, land.lake.r + 8, (d) => 0.1 + 0.9 * sm(land.lake.r + 1, land.lake.r + 8, d));
  return (x, z) => {
    const gx = Math.min(res - 1.001, Math.max(0, (x + size / 2) / cell));
    const gz = Math.min(res - 1.001, Math.max(0, (z + size / 2) / cell));
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const a = v[j * res + i];
    const b = v[j * res + i + 1];
    const c = v[(j + 1) * res + i];
    const d = v[(j + 1) * res + i + 1];
    return ((a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz) * (1 - firm(x, z));
  };
}

// fresh cover from 0 to 1 after dt seconds: snow beyond a light fall builds it, the rest of the time it settles
export const settle = (cover, snow, dt) => Math.min(1, Math.max(0, cover + dt * (Math.max(0, snow - 0.2) / 100 - (1 - snow) / 480)));

// how much falls or drifts into marks in dt seconds: what the sky sends, and what the wind and the frost carry even when it sends none
export const covered = ({ snow, wind = 0 }, dt) => dt * (snow + 0.36 + 0.03 * wind);

// The field of scooped and heaped snow in a window that goes with the walker, its cells reused as it moves. tread(side, x, z) drags a foot there, press() sets it down, fill(snowfall) as snow falls; at(x, z) gives [trench, heap] in metres
export function createSnowpack({ soft = () => 1, bare = () => 0 } = {}) {
  const { span, n } = PACK;
  const cell = span / n;
  const half = n / 2;
  const trench = new Float32Array(n * n);
  const heap = new Float32Array(n * n);
  // what is drawn: trench and heap, each byte 0..1.5 of its full depth or height
  const bytes = new Uint8Array(n * n * 4);
  // falling snow thins the whole field at once, so the cells are kept as they were and this says how much is left
  let thin = 1;
  let ci = 0;
  let cj = 0;
  let version = 0;
  let all = true;
  // how many trodden cells each patch of 16 by 16 holds
  const [PATCH, across] = [16, n / 16];
  const trod = new Uint16Array(across * across);
  // the changed cells of each row, first and last
  const lo = new Int16Array(n).fill(n);
  const hi = new Int16Array(n).fill(-1);
  const feet = { [-1]: null, 1: null };
  const wrap = (i) => ((i % n) + n) % n;
  const noise = (i, j) => {
    let s = Math.imul(i, 374761393) ^ Math.imul(j, 668265263);
    s = Math.imul(s ^ (s >>> 13), 1274126177);
    return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
  };
  // the same noise in lumps of a size, a hand wide by default
  const lumps = (x, z, wide = 0.11) => {
    const [a, b] = [x / wide, z / wide];
    const [i, j] = [Math.floor(a), Math.floor(b)];
    const [u, v] = [a - i, b - j];
    return (noise(i, j) * (1 - u) + noise(i + 1, j) * u) * (1 - v) + (noise(i, j + 1) * (1 - u) + noise(i + 1, j + 1) * u) * v;
  };
  const draw = (I, J) => {
    const k = J * n + I;
    const was = bytes[k * 4] + bytes[k * 4 + 1] > 0;
    bytes[k * 4] = Math.min(255, (trench[k] / (1.5 * PACK.deep)) * 255 + 0.5);
    bytes[k * 4 + 1] = Math.min(255, (heap[k] / (1.5 * PACK.berm)) * 255 + 0.5);
    const is = bytes[k * 4] + bytes[k * 4 + 1] > 0;
    if (is !== was) trod[(J >> 4) * across + (I >> 4)] += is ? 1 : -1;
    if (I < lo[J]) lo[J] = I;
    if (I > hi[J]) hi[J] = I;
  };
  const inside = (i, j) => i >= ci - half && i < ci + half && j >= cj - half && j < cj + half;

  // moves the window over (x, z) a step of cells at a time, wiping the cells that come round again
  function follow(x, z) {
    const step = 32;
    const [i, j] = [Math.round(x / cell / step) * step, Math.round(z / cell / step) * step];
    if (i === ci && j === cj) return;
    const wipe = (I, J) => {
      const k = J * n + I;
      if (!trench[k] && !heap[k]) return;
      trench[k] = heap[k] = 0;
      draw(I, J);
    };
    const [di, dj] = [i - ci, j - cj];
    if (Math.abs(di) >= n || Math.abs(dj) >= n) {
      trench.fill(0);
      heap.fill(0);
      bytes.fill(0);
      trod.fill(0);
      all = true;
    } else {
      for (let q = 0; q < Math.abs(di); q++) for (let J = 0; J < n; J++) wipe(wrap(di > 0 ? ci + half + q : ci - half - 1 - q), J);
      for (let q = 0; q < Math.abs(dj); q++) for (let I = 0; I < n; I++) wipe(I, wrap(dj > 0 ? cj + half + q : cj - half - 1 - q));
    }
    [ci, cj] = [i, j];
    version++;
  }

  // one bite: a leg at (x, z) going (ux, uz) digs to deep metres and shoves what it moves ahead and to its sides; still, a boot pointing that way is set straight down; returns the litres moved
  const ring = [];
  // how much snow lies on the patch of cells (i, j) is in: none where bare(x, z) says it is clear
  const lying = new Map();
  const lies = (i, j) => {
    const [a, b] = [i >> 2, j >> 2];
    const key = a * 65536 + b;
    let v = lying.get(key);
    if (v === undefined) lying.set(key, (v = 1 - sm(0.2, 0.6, bare((4 * a + 2) * cell, (4 * b + 2) * cell))));
    return v;
  };
  function bite(x, z, ux, uz, deep, tall, still = false) {
    const reach = still ? 0.3 : 0.36;
    const [i0, i1, j0, j1] = [Math.floor((x - reach) / cell), Math.ceil((x + reach) / cell), Math.floor((z - reach) / cell), Math.ceil((z + reach) / cell)];
    let moved = 0;
    let share = 0;
    ring.length = 0;
    lying.clear();
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        if (!inside(i, j)) continue;
        const [dx, dz] = [(i + 0.5) * cell - x, (j + 0.5) * cell - z];
        const a = dx * ux + dz * uz;
        const b = dz * ux - dx * uz;
        const rough = lumps((i + 0.5) * cell, (j + 0.5) * cell);
        const e = still ? Math.hypot(a / (0.56 * SOLE.long), b / (0.6 * SOLE.wide)) + 0.35 * (rough - 0.5) : Math.hypot(a / 0.13, b / 0.085) + 0.9 * (rough - 0.5);
        const I = wrap(i);
        const J = wrap(j);
        const k = J * n + I;
        const want = (deep * (still ? pressed(a, b) * (0.97 + 0.05 * rough) : (0.86 + 0.2 * rough) * (1 - sm(0.7, 1.3, e))) * lies(i, j)) / thin;
        let touched = false;
        if (want > trench[k]) {
          moved += want - trench[k];
          trench[k] = want;
          touched = true;
        }
        if (e < 1.05 && heap[k] > 0) {
          moved += heap[k];
          heap[k] = 0;
          touched = true;
        }
        if (touched) draw(I, J);
        if (e >= 1.05) {
          const far = Math.hypot(dx, dz);
          const ahead = still ? 0.4 : Math.max(0, a / (far || 1));
          // clods: some lumps catch much of it, others none
          const w = Math.exp(-(((e - 1.05) / 0.75) ** 2)) * (0.16 + 1.3 * ahead * ahead) * (0.12 + 1.9 * (sm(0.3, 0.75, 0.45 * rough + 0.55 * lumps((i + 0.5) * cell + 40, (j + 0.5) * cell, 0.29)) * (0.6 + 0.8 * noise(i, j)))) * (trench[k] * thin > 0.5 * deep ? 0.05 : 1);
          if (w > 0.02 && lies(i, j) > 0.1) (share += w), ring.push(I, J, w);
        }
      }
    if (moved > 0 && share > 0) {
      const top = (1.5 * tall) / thin;
      for (let q = 0; q < ring.length; q += 3) {
        const k = ring[q + 1] * n + ring[q];
        if (heap[k] >= top) continue;
        heap[k] += (((still ? 0.35 : 0.98) * moved * ring[q + 2]) / share) * (1 - heap[k] / top);
        draw(ring[q], ring[q + 1]);
      }
    }
    return moved * thin * cell * cell * 1000;
  }

  // drags the foot on that side from where it was to (x, z), digging down to part of the full depth all the way; returns the litres moved
  function tread(side, x, z, down = 1) {
    follow(x, z);
    const s = soft(x, z);
    const was = feet[side];
    const d = was ? Math.hypot(x - was.x, z - was.z) : 1e9;
    const deep = PACK.deep * s;
    const tall = PACK.berm * Math.min(1, 0.25 + s);
    feet[side] = { x, z, down };
    version++;
    if (d > 2.4 || d < 1e-4) return 0;
    const [ux, uz] = [(x - was.x) / d, (z - was.z) / d];
    const bites = Math.max(1, Math.ceil(d / 0.05));
    let litres = 0;
    for (let q = 1; q <= bites; q++) {
      const t = q / bites;
      // over a whole step the foot lifts a little on its way
      const lift = d > 0.3 ? 1 - 0.5 * Math.sin(Math.PI * t) : 1;
      litres += bite(was.x + (x - was.x) * t, was.z + (z - was.z) * t, ux, uz, deep * (was.down + (down - was.down) * t) * lift, tall);
    }
    return litres;
  }

  return {
    follow,
    tread,
    // sets a boot down at (x, z), toes toward yaw, sinking to its full depth
    press(x, z, yaw = 0, side = 1) {
      follow(x, z);
      const s = soft(x, z);
      feet[side < 0 ? -1 : 1] = { x, z, down: 0.45 };
      version++;
      return bite(x, z, -Math.sin(yaw), -Math.cos(yaw), PACK.deep * s, PACK.berm * Math.min(1, 0.25 + s), true);
    },
    // falling snow fills trench and heap alike, snowfall being the snow rate times seconds
    fill(snowfall) {
      if (!(snowfall > 0)) return;
      thin *= Math.exp(-snowfall * PACK.fill);
      if (thin > 0.7) return;
      for (let k = 0; k < n * n; k++) {
        if (!trench[k] && !heap[k]) continue;
        trench[k] = trench[k] * thin < 0.002 ? 0 : trench[k] * thin;
        heap[k] = heap[k] * thin < 0.002 ? 0 : heap[k] * thin;
        draw(k % n, Math.floor(k / n));
      }
      thin = 1;
      all = true;
      version++;
    },
    // [trench, heap] in metres at (x, z), between cell centres; none outside the window
    at(x, z) {
      const gx = x / cell - 0.5;
      const gz = z / cell - 0.5;
      const i = Math.floor(gx);
      const j = Math.floor(gz);
      if (!inside(i, j) || !inside(i + 1, j + 1)) return [0, 0];
      const [u, v] = [gx - i, gz - j];
      return [trench, heap].map((f) => {
        const c = (a, b) => f[wrap(j + b) * n + wrap(i + a)];
        return thin * ((c(0, 0) * (1 - u) + c(1, 0) * u) * (1 - v) + (c(0, 1) * (1 - u) + c(1, 1) * u) * v);
      });
    },
    // the field as RGBA bytes for a repeating texture span metres wide
    bytes,
    // what changed since last asked: null, 'all', or [first byte, how many] for each row
    changed() {
      const rows = [];
      for (let J = 0; J < n; J++) {
        if (hi[J] < 0) continue;
        rows.push([(J * n + lo[J]) * 4, (hi[J] - lo[J] + 1) * 4]);
        lo[J] = n;
        hi[J] = -1;
      }
      const whole = all || rows.length > n / 4;
      all = false;
      return whole ? 'all' : rows.length ? rows : null;
    },
    // whether any snow is trodden between x0 and x1, z0 and z1
    trodden(x0, x1, z0, z1) {
      const [a0, a1] = [Math.max(x0 / cell, ci - half), Math.min(x1 / cell, ci + half - 1)].map((v) => Math.floor(v / PATCH));
      const [b0, b1] = [Math.max(z0 / cell, cj - half), Math.min(z1 / cell, cj + half - 1)].map((v) => Math.floor(v / PATCH));
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) if (trod[(((b % across) + across) % across) * across + (((a % across) + across) % across)]) return true;
      return false;
    },
    // the window's middle, its width and how much a byte's 0..1 stands for
    window: () => [ci * cell, cj * cell, span, 1.5 * thin],
    get version() {
      return version;
    },
  };
}
