// The monolith amid the Stacks: a crooked spire nearly two hundred metres tall, machine crammed on machine, dead robots heaped at its foot and grown into its sides, links of gold and red running up it wherever they find a way, over the sign burnt into its floor

import { body, heap } from './bodies.js';

const TAU = Math.PI * 2;
export const MONOLITH = { x: 0, z: 0, h: 196, sign: 48 };
const PITCH = 0.24;
const FOOT = 0.14;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;

// ---- the sign: a hexagon and three arrows ----

// one arrow by [half width, distance out], both in hexagon radii: a stem flared where it leaves the corner, then a long head with round shoulders
const ARROW = [[0.2, 0.9], [0.15, 1.04], [0.115, 1.24], [0.09, 1.7], [0.082, 2.08], [0.12, 2.2], [0.25, 2.27], [0.4, 2.29], [0.475, 2.36], [0.49, 2.46], [0.455, 2.62], [0.07, 3.58], [0.03, 3.65], [0.004, 3.67]];
const TIP = 3.67;
const corner = (k, i) => [k * Math.sin((i / 6) * TAU), k * Math.cos((i / 6) * TAU)];

// the sign's parts as convex outlines, its arrows' tips R metres from its middle
export function signed(R) {
  const h = R / TIP;
  const out = [];
  out.push(Array.from({ length: 6 }, (_, i) => corner(0.73 * h, i)));
  for (let i = 0; i < 6; i++) out.push([corner(0.83 * h, i), corner(h, i), corner(h, i + 1), corner(0.83 * h, i + 1)]);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    const at = (x, y) => [h * (x * Math.cos(a) + y * Math.sin(a)), h * (y * Math.cos(a) - x * Math.sin(a))];
    for (let i = 1; i < ARROW.length; i++) {
      const [[w0, y0], [w1, y1]] = [ARROW[i - 1], ARROW[i]];
      out.push([at(-w0, y0), at(w0, y0), at(w1, y1), at(-w1, y1)]);
    }
  }
  return out;
}
// the sign lit in gold in the frame's xy plane, facing +z, one arrow up; the beat runs out from its middle
export function sign(f, R) {
  for (const pts of signed(R)) f.flat('glow:circuit', pts, { run: (p) => 0.6 * Math.hypot(p[0], p[1]), id: 0.35 });
}
// the black stone it is let into, thick metres deep, cracked across
function signStone(f, R, thick, edge) {
  const { r, jit } = f;
  const h = R / TIP;
  const low = () => -0.045 * r();
  for (let i = 0; i < 6; i++) {
    const [a, b] = [corner(h + edge, i), corner(h + edge, i + 1)];
    f.tablet('obsidian', [[jit(0.05), jit(0.05)], a, b], thick, { z: low(), bevel: 0.03 });
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    const at = (x, y) => [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)];
    const cuts = R > 20 ? [0.95, 1.2 + jit(0.05), 1.45 + jit(0.06), 1.72 + jit(0.06), 1.95 + jit(0.05), 2.16, 2.5, 2.8 + jit(0.06), 3.1 + jit(0.08), 3.42, 3.78] : [0.95, 1.45 + jit(0.15), 2.05 + jit(0.08), 2.5, 2.95 + jit(0.1), 3.78];
    const wide = (y) => (y < 2.15 ? 0.13 : y < 2.5 ? 0.5 : mix(0.5, 0.03, (y - 2.5) / 1.28)) * h + edge;
    for (let i = 1; i < cuts.length; i++) {
      const [y0, y1] = [cuts[i - 1], cuts[i]];
      const [s0, s1] = [jit(0.12) * edge, jit(0.12) * edge];
      f.tablet('obsidian', [at(-wide(y0) + s0, y0 * h + 0.02), at(wide(y0) + s1, y0 * h + 0.02 + jit(0.08)), at(wide(y1) + s0, y1 * h - 0.02), at(-wide(y1) + s1, y1 * h - 0.02 + jit(0.08))], thick, { z: low(), bevel: 0.03 });
    }
  }
}

// one face of a slab, wide metres across: printed lines climbing it in bundles, turning at 45 degrees and ending in pads; at(u, y) is a point of the face, n its normal, up how high the face starts
export function circuits(f, wide, H, at, n, up = 0) {
  const { r } = f;
  const half = Math.floor((wide / 2 - 0.35) / PITCH);
  const rows = Math.floor((H - 1) / PITCH);
  const lanes = 2 * half + 1;
  const used = new Uint8Array(lanes * (rows + 2));
  const free = (l, j) => l >= 0 && l < lanes && j <= rows && !used[j * lanes + l];
  const point = (l, j) => at((l - half) * PITCH, 0.6 + j * PITCH);
  const pad = (l, j, s, id) => {
    const [x, y] = [(l - half) * PITCH, 0.6 + j * PITCH];
    f.ribbon('glow:circuit', [at(x, y - s), at(x, y + s)], s * 2, n, { from: up + y - s, id });
  };
  const climb = (from, count, j0, most) => {
    const w = count === 1 ? 0.13 : 0.085;
    const id = r();
    const ways = Array.from({ length: count }, (_, i) => [[from + i, j0]]);
    let [l, j, run] = [from, j0, 0];
    for (let i = 0; i < count; i++) used[j0 * lanes + l + i] = 1;
    while (j < rows && run < most) {
      const side = r() < 0.16 ? (r() < 0.5 ? -1 : 1) : 0;
      const ok = (s) => Array.from({ length: count }, (_, i) => free(l + i + s, j + 1) && (!s || free(l + i + s, j) || (l + i + s >= l && l + i + s < l + count))).every(Boolean);
      const s = side && ok(side) ? side : ok(0) ? 0 : ok(1) ? 1 : ok(-1) ? -1 : null;
      if (s === null) break;
      l += s;
      j++;
      run++;
      for (let i = 0; i < count; i++) (used[j * lanes + l + i] = 1), ways[i].push([l + i, j]);
    }
    ways.forEach((way, i) => {
      // only the bends are kept
      const cut = way.filter((p, k) => !k || k === way.length - 1 || way[k - 1][0] + way[k + 1][0] !== 2 * p[0]);
      const end = Math.max(1, cut.length);
      if (end < 2) return;
      f.ribbon('glow:circuit', cut.map(([a, b]) => point(a, b)), w, n, { from: up + 0.6 + j0 * PITCH, id });
      const [a, b] = cut.at(-1);
      if (b < rows) pad(a, b, count === 1 ? 0.17 : 0.1, id);
      if (j0 > 0) pad(...cut[0], count === 1 ? 0.17 : 0.1, id);
    });
  };
  for (let l = 0; l < lanes; ) {
    const count = Math.min([1, 3, 4, 6][Math.floor(r() * 4)], lanes - l);
    climb(l, count, 0, rows * (0.3 + 0.9 * r()));
    l += count + (count > 1 ? 1 : 0) + (r() < 0.3 ? 1 : 0);
  }
  for (let k = 0; k < lanes * 9; k++) {
    const [l, j, count] = [Math.floor(r() * (lanes - 5)), 6 + Math.floor(r() * (rows - 14)), r() < 0.5 ? 1 : 2 + Math.floor(r() * 3)];
    if (Array.from({ length: count + 2 }, (_, i) => free(l + i - 1, j) && free(l + i - 1, j + 1)).every(Boolean)) climb(l, count, j, 8 + rows * 0.4 * r());
  }
}

// ---- what runs out of it ----

// a strand hanging from p, l metres long, thin in the middle with a drop at its end
function strand(f, p, l, rad = 0.09) {
  const { jit } = f;
  const n = Math.max(5, Math.round(l * 1.4));
  f.tube('glow:ooze', Array.from({ length: n + 1 }, (_, i) => [p[0] + jit(0.012), p[1] + 0.12 - (l * i) / n, p[2] + jit(0.012)]), (t) => rad * (0.24 + 1.5 * (1 - t) ** 5 + 0.75 * Math.exp(-(((t - 0.93) / 0.045) ** 2)) + 0.2 * Math.exp(-(((t - 0.55) / 0.05) ** 2))) * (t > 0.995 ? 0.1 : 1), 8);
}
// a pool lying at p, about R metres across, its edge in lobes
function pool(f, p, R) {
  const { r, lump } = f;
  const [a, b, sx] = [r() * 6, r() * 6, r() * 40];
  const rim = (t) => R * (0.72 + 0.2 * Math.sin(t * 2 + a) + 0.13 * Math.sin(t * 3 + b) + 0.12 * Math.sin(t * 7 + a * 2));
  f.sheet('glow:ooze', (u, v) => {
    const t = v * TAU;
    const d = u * rim(t);
    // it spills over the edge of the stone
    const over = Math.min(1, Math.max(0, (Math.hypot(p[0] + d * Math.sin(t), p[2] + d * Math.cos(t)) - 4.1) / 0.35));
    return [p[0] + d * Math.sin(t), p[1] - 0.12 * over + 0.085 * Math.sqrt(Math.max(0, 1 - u ** 5)) + 0.03 * (lump(sx + d * Math.sin(t), sx + d * Math.cos(t)) - 0.5) * (1 - u) - 0.02, p[2] + d * Math.cos(t)];
  }, 9, 44, { w: R * 1.2, d: 2, flip: true });
}

// how far out it goes at height y, the way its middle wanders there, and a number in 0..1 for any two
const PROFILE = [[-3, 13.4], [0, 12.6], [8, 11], [24, 9.7], [60, 8.6], [100, 7], [140, 5.3], [168, 3.8], [186, 2], [196, 0.6]];
const girth = (y) => {
  const k = Math.max(1, PROFILE.findIndex((p) => p[0] > y));
  const [[y0, a], [y1, b]] = y >= 196 ? PROFILE.slice(-2) : [PROFILE[k - 1], PROFILE[k]];
  return mix(a, b, Math.min(1, Math.max(0, (y - y0) / (y1 - y0))));
};
const middle = (y) => {
  const k = Math.min(1, Math.max(0, y / 26));
  return [k * (2.9 * Math.sin(y * 0.034 + 0.4) + 1.3 * Math.sin(y * 0.083)), k * (2.4 * Math.sin(y * 0.029 + 2) + 0.9 * Math.sin(y * 0.071 + 1))];
};
const KINDS = ['obsidian', 'obsidian', 'obsidian', 'obsidian', 'char', 'char', 'iron', 'steel', 'iron', 'obsidian', 'rust', 'obsidian', 'char'];

// the whole of it round the origin; gives back the points of its skin, from(y, way round, how far out)
export function monolith(f) {
  const { r, jit } = f;
  const { h: H, sign: R } = MONOLITH;
  // ---- its mass: cabinets and slabs driven in on each other, no two level ----
  const mass = [];
  const rows = Array.from({ length: Math.ceil(H / 8) + 2 }, () => []);
  const frameAt = (a, y, out, tilt = 0, roll = 0, turn = 0) => {
    const [cx, cz] = middle(y);
    return [[cx + out * Math.sin(a), y, cz + out * Math.cos(a)], [tilt, a + turn, roll]];
  };
  const lay = (a, y, w, h, out, kind, o = {}) => {
    const [tilt, roll] = [jit(0.07) + (o.tilt ?? 0), jit(o.roll ?? 0.09)];
    const deep = 3.2 + 1.5 * r();
    f.within(...frameAt(a, y, out, tilt, roll), () => f.block(kind, [0, 0, -deep / 2], [w, h, deep], FLAT, { bevel: 0.07 + 0.1 * r(), wear: 0.03, tone: kind === 'obsidian' ? 1 + jit(0.35) : 0.75 + jit(0.3) }));
    const b = { a, y, w, h, out, tilt, roll, kind };
    mass.push(b);
    for (let j = Math.floor(Math.max(0, y - h / 2) / 8); j <= Math.min(rows.length - 1, Math.floor(Math.max(0, y + h / 2) / 8)); j++) rows[j].push(b);
  };
  for (let y = -1.6; y < H - 9; ) {
    const k = 0.45 + (0.55 * girth(y)) / 12;
    const row = (2.4 + 6.4 * r() ** 1.7) * k;
    const Q = girth(y + row / 2);
    const n = Math.max(5, Math.round((TAU * Q) / ((2.1 + 2.7 * r()) * k)));
    const from = r() * TAU;
    for (let i = 0; i < n; i++) {
      const thrust = r() < 0.09 ? 0.8 + 2.4 * r() * k : 0;
      lay(from + ((i + jit(0.22)) / n) * TAU, y + row / 2 + jit(0.5), ((TAU * Q) / n) * (1 + 0.5 * r()), row * (0.8 + 0.75 * r()), Q * (0.84 + 0.24 * r()) + thrust, KINDS[Math.floor(r() * KINDS.length)], { roll: r() < 0.12 ? 0.45 : 0.07 });
    }
    y += row * 0.86;
  }
  // the skin: how far out it stands at (a, y)
  const skin = (a, y) => {
    const Q = girth(y);
    let out = Q * 0.84;
    for (const b of rows[Math.min(rows.length - 1, Math.max(0, Math.floor(y / 8)))]) {
      if (b.out <= out || Math.abs(y - b.y) > b.h / 2) continue;
      const d = Math.atan2(Math.sin(a - b.a), Math.cos(a - b.a));
      if (Math.abs(d) * b.out < b.w / 2) out = b.out;
    }
    return out;
  };
  const at = (a, y, up = 0) => frameAt(a, y, skin(a, y) + up)[0];
  // great splinters thrust up out of it, and its broken crown
  const shard = (p, dir, l, w) => f.along(p, dir, () => f.crag('obsidian', [0, l * 0.42, 0], [w, l * 1.25, w * (0.35 + 0.4 * r())], [0, r() * 6, 0], { n: 9, planes: 9, sharp: 34, snow: 0.03 }));
  for (let i = 0; i < 40; i++) {
    const y = 5 + (H - 26) * ((i + r()) / 40);
    const a = i * 2.4 + jit(0.6);
    const k = girth(y) / 9;
    shard(frameAt(a, y, girth(y) * 0.7)[0], [Math.sin(a), 0.9 + 2.4 * r() * (r() < 0.16 ? -0.5 : 1), Math.cos(a)], (9 + 14 * r()) * (0.5 + 0.5 * k), (1.1 + 1.7 * r()) * (0.4 + 0.6 * k));
  }
  for (let i = 0; i < 11; i++) shard(frameAt(i * 1.9, H - 26 + i * 1.5, 0.8)[0], [0.35 * Math.sin(i * 1.9) + jit(0.2), 1, 0.35 * Math.cos(i * 1.9) + jit(0.2)], 11 + 8 * r(), 1.2 + 1.6 * r());

  // ---- what is bolted to it ----
  const on = (b, fn) => f.within(...frameAt(b.a, b.y, b.out + 0.02, b.tilt, b.roll), fn);
  const quad = (colour, x, y, w, h, z = 0.02) => f.flat(`glow:${colour}`, [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], { z, id: r() });
  for (const b of mass) {
    if (b.y < 1 || b.w < 1.1) continue;
    // plainer where nobody can climb to see
    const high = b.y > 46;
    const t = r();
    const [X, Y] = [b.w / 2, b.h / 2];
    if (t < 0.3) on(b, () => {
      // rows of small lamps, most of them out, never a full row
      const [cols, lines] = [Math.min(9, Math.floor(b.w / 0.22)), Math.min(14, Math.floor(b.h / 0.3))];
      const big = b.y > 60 ? 2.4 : 1;
      for (let j = 0; j < lines; j += big > 1 ? 2 : 1) for (let i = 0; i < cols; i += big > 1 ? 2 : 1) if (r() < 0.3) quad(r() < 0.66 ? 'red' : r() < 0.7 ? 'amber' : 'tube', -X * 0.8 + ((i + 0.5) * b.w * 0.8) / cols + jit(0.03), -Y * 0.8 + ((j + 0.5) * b.h * 0.8) / lines, 0.075 * big, 0.045 * big);
    });
    else if (t < 0.46) on(b, () => {
      // vents, a slat or two gone
      const lines = Math.min(high ? 4 : 11, Math.floor(b.h / (high ? 0.9 : 0.34)));
      for (let j = 0; j < lines; j++) if (r() > 0.14) f.plank(r() < 0.3 ? 'rust' : 'iron', [-X * 0.82, -Y * 0.8 + (j * b.h * 0.8) / lines, 0.06], [X * 0.82, -Y * 0.8 + (j * b.h * 0.8) / lines + jit(0.05), 0.06], high ? 0.42 : 0.17, 0.03, { n: [0, 0.6, 0.8], snap: r() < 0.12 ? 0.5 : 0, tone: 1.2 });
    });
    else if (t < 0.6) on(b, () => {
      // boxes and boards let into it
      for (let i = 0; i < (high ? 2 : 4); i++) f.block(['iron', 'steel', 'rust', 'copper'][Math.floor(r() * 4)], [jit(X * 0.6), jit(Y * 0.7), 0.1], [0.3 + b.w * 0.35 * r(), 0.3 + b.h * 0.3 * r(), 0.24 + 0.5 * r()], [jit(0.08), jit(0.08), r() < 0.2 ? jit(0.5) : 0], { bevel: 0.03, tone: 1 + jit(0.4) });
    });
    else if (t < 0.66) on(b, () => {
      // a drum with a fan behind its guard
      const q = Math.min(X, Y) * 0.8;
      f.tube('iron', [[0, 0, -0.1], [0, 0, 0.42]], q, 18, { cap: false, tone: 1.4 });
      f.tube('void', [[0, 0, 0.02], [0, 0, 0.05]], q * 0.97, 18);
      for (let i = 0; i < 5; i++) f.plank('steel', [0, 0, 0.2], [q * 0.9 * Math.cos((i / 5) * TAU + b.a), q * 0.9 * Math.sin((i / 5) * TAU + b.a), 0.2], q * 0.42, 0.03, { n: [0.4, 0.2, 0.9], tone: 0.8 });
      for (let i = 0; i < 4; i++) f.tube('rust', Array.from({ length: 13 }, (_, k) => [q * (0.25 + i * 0.25) * Math.cos((k / 12) * TAU), q * (0.25 + i * 0.25) * Math.sin((k / 12) * TAU), 0.43]), 0.022, 4, { cap: false });
    });
    else if (t < 0.71) on(b, () => {
      // a cracked screen still talking to itself
      const [w, h] = [Math.min(b.w * 0.7, 2.6), Math.min(b.h * 0.5, 1.9)];
      f.block('iron', [0, 0, 0.08], [w + 0.3, h + 0.3, 0.3], [0, 0, jit(0.1)], { bevel: 0.06, tone: 1.3 });
      f.within([0, 0, 0.245], [0, 0, 0], () => f.pane(r() < 0.55 ? 'log' : 'screen', [[-w / 2, -h / 2], [w / 2, -h / 2 + 0.05], [w / 2 - 0.04, h / 2], [-w / 2 + 0.02, h / 2]]));
    });
    else if (t < 0.76) on(b, () => {
      // insulators stacked out from it
      for (const x of [-X * 0.4, X * 0.4]) for (let i = 0; i < 5; i++) f.tube(i % 2 ? 'copper' : 'china', [[x, 0, 0.1 + i * 0.22], [x, 0, 0.24 + i * 0.22]], 0.3 - 0.03 * i, 10, { tone: 1.1 });
    });
  }
  // girders, plates and torn sheet hanging out of the joints
  for (let i = 0; i < 74; i++) {
    const y = 6 + (H - 40) * ((i + r()) / 74);
    const a = i * 2.17 + jit(0.4);
    const p = at(a, y, -0.8);
    const l = (2.6 + 5 * r()) * (0.5 + girth(y) / 18);
    const q = [p[0] + Math.sin(a + jit(0.5)) * l, p[1] + jit(0.7) * l, p[2] + Math.cos(a + jit(0.5)) * l];
    if (i % 3 === 0) for (const k of [-0.2, 0.2]) f.plank(i % 2 ? 'rust' : 'steel', [p[0], p[1] + k, p[2]], [q[0], q[1] + k, q[2]], 0.34, 0.05, { n: [0, 1, 0], snapB: 0.5 });
    if (i % 3 === 0) f.plank(i % 2 ? 'rust' : 'steel', p, q, 0.4, 0.04, { n: [Math.cos(a), 0, -Math.sin(a)], snapB: 0.5 });
    else if (i % 3 === 1) {
      f.tube('steel', [p, p.map((v, c) => mix(v, q[c], 0.6)), [q[0], q[1] - 0.5, q[2]]], [0.26, 0.26, 0.28], 10, { cap: false });
      f.tube('void', [p, p.map((v, c) => mix(v, q[c], 0.6)), [q[0], q[1] - 0.5, q[2]]], [0.22, 0.22, 0.24], 8, { cap: false });
    } else f.within(...frameAt(a, y, skin(a, y) + 0.2, jit(0.4), jit(0.6), jit(0.5)), () => {
      const [w, h, c] = [1.6 + 2.6 * r(), 2 + 3 * r(), 0.8 + 1.2 * r()];
      for (const flip of [false, true]) f.sheet(i % 2 ? 'rust' : 'steel', (u, v) => [(u - 0.5) * w * (1 - 0.3 * v), (h / c) * Math.sin(v * c), (h / c) * (1 - Math.cos(v * c)) + 0.05 * Math.sin(u * 7 + i)], 8, 9, { w, d: h, flip, skip: (u, v) => v > 0.74 + 0.26 * Math.sin(u * 9 + i) });
    });
  }
  // cables: bundles that climb it, and loops hung from one part to another
  const climb = (a, y0, y1, up, wild) => {
    const n = Math.max(4, Math.round((y1 - y0) / 2.4));
    let b = a;
    return Array.from({ length: n + 1 }, (_, i) => {
      const y = mix(y0, y1, i / n);
      b += (jit(wild) * 2) / girth(y);
      return at(b, y, up + 0.14 * r());
    });
  };
  for (let i = 0; i < 34; i++) {
    const [a, y0] = [r() * TAU, r() < 0.5 ? 0.4 : r() * H * 0.6];
    const rad = 0.07 + 0.13 * r();
    const pts = climb(a, y0, Math.min(H - 16, y0 + 14 + 60 * r()), rad, 0.5);
    for (let k = 0; k < 1 + Math.floor(r() * 3); k++) f.tube(r() < 0.72 ? 'rubber' : 'copper', pts.map((p) => [p[0] + jit(0.12) + k * 0.2, p[1], p[2] + jit(0.12) - k * 0.16]), rad, 5, { cap: false, tone: 1.2 });
  }
  for (let i = 0; i < 9; i++) f.tube(i % 3 ? 'iron' : 'steel', climb(i * 0.72 + jit(0.2), 0.2, 26 + 74 * r(), 0.5, 0.16), 0.38 + 0.3 * r(), 10, { tone: 1.1 });
  // a cable's end, in the lowest wall about it
  const sunk = (a, y) => frameAt(a, y, Math.min(...[[0, 0], [0.05, 0], [-0.05, 0], [0, 0.5], [0, -0.5]].map(([b, z]) => skin(a + b, y + z))) - 0.18)[0];
  for (let i = 0; i < 76; i++) {
    const [a, y] = [r() * TAU, 8 + (H - 44) * r()];
    const [p, q] = [sunk(a, y), sunk(a + 0.3 + 0.9 * r(), y + jit(9))];
    const [ox, oz] = [Math.sin(a + 0.5), Math.cos(a + 0.5)];
    const sag = 1.5 + 5 * r();
    f.tube('rubber', Array.from({ length: 9 }, (_, k) => { const t = k / 8; const c = 4 * t * (1 - t); return [mix(p[0], q[0], t) + ox * c * 1.6, mix(p[1], q[1], t) - sag * c, mix(p[2], q[2], t) + oz * c * 1.6]; }), 0.05 + 0.09 * r(), 5, { cap: false, tone: 1.2 });
  }

  // ---- the links: light hunting its way up, no two alike ----
  const link = (kind, a0, y0, long, w) => {
    const id = r();
    let [a, y, run] = [a0, y0, y0];
    let last = null;
    // one bit of it, over whatever step the skin makes there
    const go = (b, z, wide) => {
      const out = skin(b, z);
      const p = frameAt(b, z, out + 0.09)[0];
      if (last) {
        const n = [Math.sin((b + last.b) / 2), 0, Math.cos((b + last.b) / 2)];
        const bits = Math.abs(out - last.out) > 0.12 ? [last.p, frameAt(b, z, last.out + 0.09)[0], p] : [last.p, p];
        for (let i = 1; i < bits.length; i++) {
          const d = Math.hypot(...bits[i].map((v, c) => v - bits[i - 1][c]));
          if (d < 0.02) continue;
          const flatOut = i === 1 ? n : [Math.cos(b), 0, -Math.sin(b)];
          f.ribbon(kind, [bits[i - 1], bits[i]], wide, flatOut, { from: run, id });
          run += d;
        }
      }
      last = { p, out, b };
    };
    const node = (s) => f.within(...frameAt(a, y, skin(a, y) + 0.05), () => {
      f.block('iron', [0, 0, 0.02], [s * 3.4, s * 2.6, 0.24], [0, 0, jit(0.2)], { bevel: 0.03, tone: 1.4 });
      f.flat(kind, [[-s, -s * 0.6], [s, -s * 0.6], [s, s * 0.6], [-s, s * 0.6]], { z: 0.15, id });
    });
    node(w * 1.7);
    go(a, y);
    for (let gone = 0; gone < long && y < H - 14 && y > 0.5; ) {
      const t = r();
      const l = t < 0.52 ? 0.8 + 5.5 * r() ** 2 : 0.4 + 2.4 * r();
      const [dy, da] = t < 0.52 ? [l, jit(0.04)] : t < 0.8 ? [jit(0.12), r() < 0.5 ? l : -l] : t < 0.94 ? [l * 0.7, r() < 0.5 ? l * 0.7 : -l * 0.7] : [-l * 0.6, jit(0.2)];
      const n = Math.ceil(l / 0.8);
      // now and then a piece has burnt out
      const out = r() < 0.09;
      for (let i = 1; i <= n; i++) {
        a += da / n / girth(y);
        y += dy / n;
        if (out) last = null;
        else go(a, y, w * (0.8 + 0.4 * r()));
      }
      if (!out && r() < 0.11) node(w * (1 + r()));
      gone += l;
    }
    node(w * 1.4);
  };
  for (let i = 0; i < 230; i++) {
    const y = i < 70 ? 1 + 9 * r() : (H - 24) * r() ** 1.15;
    link(r() < 0.56 ? 'glow:circuit' : 'glow:vein', r() * TAU, y, 9 + 46 * r() ** 1.5, (0.05 + 0.14 * r() ** 2) * (1 + y / 90));
  }
  // a few wide ones, seen across the valley
  for (let i = 0; i < 9; i++) link(i % 3 ? 'glow:vein' : 'glow:circuit', i * 0.7 + jit(0.3), 6 + 18 * i, 60 + 50 * r(), 0.42 + 0.2 * r());

  // ---- the robots ----
  heap(f, { n: 84, r0: 10.4, r1: 19, high: 5.4 });
  // hauled up into it, hung on its cables, pressed into its sides
  for (let i = 0; i < 46; i++) {
    const y = 5 + 62 * r() ** 1.5;
    const a = r() * TAU;
    f.within(...frameAt(a, y, skin(a, y) + 0.12, jit(0.5), jit(1.4)), () => body(f, [0, 0, 0], [0, jit(0.5), 0], { whole: r() < 0.55, lit: r() < 0.4, reach: 0.3 + 0.7 * r(), size: 1 + 0.35 * r() }));
    if (r() < 0.5) f.tube('rubber', [at(a, y + 0.2, 0.1), at(a + 0.05, y + 2, 0.5), at(a + 0.1, y + 5, 0.1)], 0.05, 5, { cap: false });
  }
  // and some that were never a person's size, reaching out of it
  for (const [a, y, size, lean] of [[0.35, 21, 9.5, 0.3], [-0.85, 47, 11, -0.35], [2.3, 33, 9, 0.2], [-2.4, 26, 8, -0.2], [0.9, 78, 10, 0.5], [-0.25, 104, 8.5, -0.4], [3.1, 70, 10, 0.3], [-1.7, 92, 9, 0.35], [0.5, 137, 6.5, -0.3], [2.1, 121, 7, 0.4]]) f.within(...frameAt(a, y, girth(y) * 1.02, 0.42 + jit(0.12), lean), () => body(f, [0, 0, 0], [0, jit(0.3), 0], { size, whole: false, lit: true, reach: 0.95 }));

  // ---- what runs out of it ----
  for (let i = 0; i < 12; i++) {
    const [y0, a0] = [16 + 60 * ((i * 0.37) % 1), (i / 12) * TAU + 0.3];
    const n = Math.round(y0 / 1.3);
    const pts = Array.from({ length: n + 1 }, (_, k) => at(a0 + 0.2 * Math.sin(k * 0.31 + i), mix(y0, 0.4, k / n), 0.12));
    f.tube('glow:ooze', pts, (t) => 0.14 + 0.16 * Math.abs(Math.sin(t * n * 0.55 + i)) + 0.3 * t ** 8, 8);
    for (const k of [0.25, 0.6]) strand(f, pts[Math.floor(k * n)], 1.5 + 4 * r(), 0.14);
    const q = 18.5 + 3 * r();
    if (i % 2) pool(f, [q * Math.sin(a0), FOOT + 0.02, q * Math.cos(a0)], 1 + 0.9 * r());
  }

  // ---- the sign burnt into its floor, an arrow to the way you come ----
  f.within([0, FOOT - 0.06, 0], [-Math.PI / 2, 0, 0], () => f.within(FLAT, [0, 0, Math.PI], () => {
    signStone(f, R, 0.8, 0.9);
    f.within([0, 0, 0.022], FLAT, () => etched(f, R));
  }));
  // and again on a slab hung crooked over it
  f.within(...frameAt(0.04, 33, skin(0.04, 33) + 1.6, 0.14, -0.12), () => {
    signStone(f, 9.5, 0.7, 0.5);
    f.within([0, 0, 0.03], FLAT, () => sign(f, 9.5));
    for (const x of [-1, 0.9]) f.plank('rust', [x, 0.4, -0.5], [x * 0.7, 0, -4], 0.5, 0.4, { n: [0, 1, 0] });
    for (const x of [1.9, -1.4]) strand(f, [x, -1.9, 0.05], 3 + 4 * r(), 0.16);
  });

  // ---- its light ----
  for (const [a, colour, power] of [[0.2, 'vein', 90], [2.3, 'vein', 60], [-2.1, 'circuit', 60], [-0.5, 'circuit', 34]]) f.mark('light', [21 * Math.sin(a), 6, 21 * Math.cos(a)], { colour, power, reach: 44, beat: true });
  for (let i = 0; i < 17; i++) {
    const y = i < 16 ? 10 + 10.6 * i : H - 6;
    const c = at(i * 2.4, Math.min(y, H - 16), 1.4);
    f.mark('lamp', [c[0], y, c[2]], { colour: i % 3 === 1 ? 'circuit' : 'vein', power: 16, reach: 26, halo: 5 + 5 * r(), beat: true });
  }
  f.mark('thaw', FLAT, { reach: 24 });
  for (let k = 0; k < 3; k++) for (const [q, reach] of [[29, 9], [41, 11]]) f.mark('thaw', [q * Math.sin((k / 3) * TAU), 0, q * Math.cos((k / 3) * TAU)], { reach });
  return { from: (y, a, out = 0) => at(a, y, out) };
}

// the sign at full size: its edges cut twice in gold, and short links run between them
function etched(f, R) {
  const { r, jit } = f;
  const h = R / TIP;
  const round = (pts, w, k) => {
    const mid = pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length], [0, 0]);
    const q = pts.map((p) => [mid[0] + (p[0] - mid[0]) * k, mid[1] + (p[1] - mid[1]) * k, 0]);
    f.ribbon('glow:circuit', [...q, q[0]], w, [0, 0, 1], { run: (p) => 0.6 * Math.hypot(p[0], p[1]), id: 0.35 });
  };
  const six = (k) => Array.from({ length: 6 }, (_, i) => corner(k * h, i));
  for (const [k, w] of [[1.0, 0.55], [0.93, 0.16]]) round(six(k), w, 1);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU;
    const at = (x, y) => [h * (x * Math.cos(a) + y * Math.sin(a)), h * (y * Math.cos(a) - x * Math.sin(a)), 0];
    const run = (p) => 0.6 * Math.hypot(p[0], p[1]);
    for (const [inset, w] of [[1, 0.42], [0.72, 0.13]]) for (const s of [-1, 1]) f.ribbon('glow:circuit', ARROW.slice(1).map(([x, y]) => at(s * Math.max(0, x * inset), y < 2.3 ? y : 2.3 + (y - 2.3) * (inset < 1 ? 0.93 : 1))), w, [0, 0, 1], { run, id: 0.35 });
    // links up the shaft and across the head
    for (let i = 0; i < 26; i++) {
      const y = 1.08 + 2.25 * r();
      const half = (y < 2.2 ? 0.07 : y < 2.62 ? 0.36 : mix(0.4, 0.04, (y - 2.62) / 0.96)) * 0.8;
      const x = jit(half);
      const l = 0.04 + 0.2 * r();
      const x1 = Math.max(-half, Math.min(half, x + jit(0.16)));
      f.ribbon('glow:circuit', [at(x, y), at(x, y + l * 0.5), at(x1, y + l * 0.7), at(x1 * 0.8, y + l)], 0.1 + 0.08 * r(), [0, 0, 1], { from: y * 9, id: r() });
    }
  }
}
