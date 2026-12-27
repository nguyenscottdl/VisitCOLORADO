// What the monolith has put out: black limbs of plate and cable that reach through the air and wind round the towers, others that creep over the ground, lit circuits along all of them, and lines strung on to the towers beyond

import { TOWERS, OUTER } from './sites.js';
import { cityGirth } from './city.js';
import { inHouse } from './cityplan.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const sub = (a, b) => a.map((v, i) => v - b[i]);
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// a smooth way through points, about step(t) metres from one to the next
function smooth(pts, step) {
  const out = [];
  const long = pts.reduce((s, p, i) => s + (i ? Math.hypot(...sub(p, pts[i - 1])) : 0), 0);
  let walked = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    const l = Math.hypot(...sub(c, b));
    const n = Math.max(1, Math.round(l / step(walked / long)));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
    }
    walked += l;
  }
  out.push(pts.at(-1));
  return out;
}

// the limb itself along pts, rad thick at each: overlapping collars, a loose cable wound about it, thorns near its root, and circuits let into it
function limb(f, pts, rad, lit) {
  const { r } = f;
  f.tube('obsidian', pts, rad.map((q, i) => q * [1.1, 1.03, 0.9][i % 3]), 8, { rough: 0.1, tone: 1.1 });
  // a frame carried along it, so nothing on it twists
  const ways = pts.map((p, i) => unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])));
  let e = unit(cross(ways[0], Math.abs(ways[0][1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
  const frames = ways.map((d) => {
    const k = e[0] * d[0] + e[1] * d[1] + e[2] * d[2];
    e = unit(e.map((v, j) => v - k * d[j]));
    return [e, cross(d, e)];
  });
  const out = (i, a) => frames[i][0].map((v, j) => v * Math.cos(a) + frames[i][1][j] * Math.sin(a));
  const on = (i, a, up) => { const n = out(i, a); return pts[i].map((v, j) => v + n[j] * (rad[i] * 1.1 + up)); };
  for (let k = 0; k < lit; k++) {
    const [from, id, colour] = [(k / lit) * TAU + r(), r(), r() < 0.78 ? 'circuit' : 'vein'];
    let [a, along] = [from, 0];
    for (let i = 1; i < pts.length - 2; i++) {
      // straight runs, then a jog to the side, as a circuit goes
      const b = r() < 0.2 ? a + (r() < 0.5 ? -0.5 : 0.5) : a;
      const [p, q] = [on(i, a, 0.03), on(i + 1, b, 0.03)];
      const l = Math.hypot(...sub(p, q));
      if (r() > 0.05) f.ribbon(`glow:${colour}`, [p, q], Math.min(0.26, 0.08 + 0.09 * rad[i]), out(i, a), { from: along, id });
      along += l;
      a = b;
    }
  }
  const wound = pts.map((_, i) => on(i, i * 0.33, 0.06 + 0.1 * Math.sin(i * 0.7) ** 2)).filter((_, i) => i > 1 && rad[i] > 0.5);
  if (wound.length > 6) f.tube('rubber', wound, 0.11, 4, { cap: false });
  for (let i = 3; i < pts.length; i += 5) {
    if (rad[i] < 0.95) break;
    const a = r() * TAU;
    const [p, n, d] = [on(i, a, -0.35), out(i, a), ways[i]];
    const l = rad[i] * (0.9 + 0.8 * r());
    f.tube('obsidian', [p, p.map((v, j) => v + n[j] * l * 0.6 - d[j] * l * 0.2), p.map((v, j) => v + n[j] * l - d[j] * l * 0.7)], [rad[i] * 0.3, rad[i] * 0.16, 0.02], 5);
  }
}

// builds all of it round the monolith; ground(x, z) in its metres. Gives back each limb: { to: the tower it holds or null, pts, rad }
export function tentacles(f, ground = () => 0) {
  const { r, jit } = f;
  const made = [];
  const add = (to, way, thick, lit) => {
    const at = (t) => mix(thick, 0.26, t ** 0.75);
    const pts = smooth(way, (t) => Math.max(0.85, 0.74 * at(t)));
    const rad = pts.map((_, i) => at(i / (pts.length - 1)));
    limb(f, pts, rad, lit);
    made.push({ to, pts, rad });
    return pts;
  };

  // round the nearer towers
  const held = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10];
  held.forEach((to, n) => {
    const [x, z, w, d, h, turn, { style }] = TOWERS[to];
    const girth = cityGirth(style);
    const thick = 1.75 + 0.85 * r();
    const dir = Math.atan2(x, z) + jit(0.25);
    const y0 = 22 + ((n * 37) % 90) + 8 * r();
    const spin = n % 2 ? 1 : -1;
    const [turns, top] = [1.35 + 1.1 * r(), h * 0.92];
    const meet = Math.min(top - 8, Math.max(24, y0 + jit(26)));
    const rise = meet > top * 0.55 ? -Math.min(meet - 12, 30 + 34 * r()) : Math.min(top - meet, 30 + 40 * r());
    const facing = Math.atan2(-x, -z) - turn;
    const coil = [];
    const steps = Math.ceil(turns * 14);
    f.within([x, ground(x, z), z], [0, turn, 0], () => {
      for (let i = 0; i <= steps + 2; i++) {
        const t = Math.min(1, i / steps);
        const a = facing + spin * (1.05 + (i / steps) * turns * TAU);
        const y = meet + rise * t;
        const g = girth(Math.min(1, y / h));
        // round the corners of it, and off into the air at its tip
        const off = mix(thick, 0.4, t) + 0.75 + (i > steps ? 2.2 * (i - steps) : 0);
        const [s, c] = [Math.sin(a), Math.cos(a)];
        const bend = (v) => Math.sign(v) * Math.abs(v) ** 0.52;
        coil.push(f.out([((w * g) / 2 + off) * bend(s), y, ((d * g) / 2 + off) * bend(c)]));
      }
    });
    const p0 = [4 * Math.sin(dir), y0, 4 * Math.cos(dir)];
    const p1 = [16 * Math.sin(dir), y0 + 4 + 5 * r(), 16 * Math.cos(dir)];
    const far = Math.hypot(x, z);
    const [side, arch] = [jit(9), n % 3 === 1 ? -9 - 6 * r() : 7 + 9 * r()];
    const mid = [0.36, 0.7].map((t, k) => {
      const q = p1.map((v, j) => mix(v, coil[0][j], t));
      return [q[0] + (side * (k ? -0.7 : 1) * z) / far, Math.max(12, q[1] + arch * (k ? 0.7 : 1)), q[2] - (side * (k ? -0.7 : 1) * x) / far];
    });
    const pts = add(to, [p0, p1, ...mid, ...coil], thick, 4);
    // cables torn loose from its belly, a lamp at the end of some
    for (let k = 0; k < 5; k++) {
      const p = pts[Math.floor(pts.length * (0.08 + 0.2 * r()))];
      const l = Math.min(p[1] - 7, 5 + 15 * r());
      if (l < 4) continue;
      f.tube('rubber', [p, [p[0] + jit(0.4), p[1] - l * 0.5, p[2] + jit(0.4)], [p[0] + jit(1.2), p[1] - l, p[2] + jit(1.2)]], 0.07, 4);
      if (k < 2) f.block('glow:red', [p[0], p[1] - l * 0.5, p[2]], [0.24, 0.3, 0.24], [0, 0, 0], { bevel: 0.05 });
    }
    if (n % 3 === 0) f.mark('lamp', coil[Math.floor(steps * 0.3)], { colour: 'circuit', power: 26, reach: 34, halo: 0, beat: true });
  });
  // over the ground, out between the towers; the way in from the bunker and the sign's near arrow stay open
  for (let n = 0; n < 9; n++) {
    const a0 = 0.62 + ((TAU - 1.24) * (n + 0.5)) / 9 + jit(0.12);
    const thick = 1.25 + 0.7 * r();
    const long = 58 + 62 * r();
    const way = [[6 * Math.sin(a0), 6 + 3 * r(), 6 * Math.cos(a0)], [14 * Math.sin(a0), 5 + 2 * r(), 14 * Math.cos(a0)]];
    let [a, q] = [a0, 21];
    for (let k = 0; q < long; k++) {
      // bent away from the town's houses
      for (let i = 0; i < 40 && [0, 4, 8].some((l) => inHouse((q + l) * Math.sin(a), (q + l) * Math.cos(a) - 66, 4.5)); i++) a += a < Math.PI ? 0.08 : -0.08;
      const [x, z] = [q * Math.sin(a), q * Math.cos(a)];
      const near = TOWERS.find(([tx, tz, w, d]) => Math.hypot(x - tx, z - tz) < Math.hypot(w, d) / 2 + 3.5);
      const t = q / long;
      // now and then it rears up off the snow
      const up = k % 4 === 2 && t < 0.8 ? 1.6 + 2.2 * r() : 0.35 * mix(thick, 0.3, t);
      if (near) {
        // round a tower's foot, not through it
        const b = Math.atan2(x - near[0], z - near[1]);
        const R = Math.hypot(near[2], near[3]) / 2 + 4;
        const p = [near[0] + R * Math.sin(b), 0, near[1] + R * Math.cos(b)];
        way.push([p[0], ground(p[0], p[2]) + 0.4 * thick, p[2]]);
        a = Math.atan2(p[0], p[2]) + 0.12 * Math.sign(Math.sin(b - a));
      } else way.push([x, ground(x, z) + up, z]);
      q += 6.5 + 2 * r();
      a += jit(0.13);
    }
    // laid on the snow between its bends as well
    const pts = smooth(way, () => 2.4).map(([x, y, z]) => [x, Math.hypot(x, z) > 17 ? Math.max(y, ground(x, z) + 0.05) : y, z]);
    add(null, pts, thick, 3);
  }
  // lines strung on from the near towers to the ones beyond, a red lamp here and there
  const tie = ([x, z, , , h], k) => [x + jit(5), ground(x, z) + h * k, z + jit(5)];
  OUTER.forEach((o, i) => {
    const near = TOWERS.map((t) => [Math.hypot(t[0] - o[0], t[1] - o[1]), t]).sort((p, q) => p[0] - q[0]);
    for (let k = 0; k < 3; k++) {
      const [p, q] = [tie(near[k % 2][1], 0.3 + 0.35 * r()), tie(k === 2 ? OUTER[(i + 1) % OUTER.length] : o, 0.35 + 0.4 * r())];
      const l = Math.hypot(...sub(p, q));
      if (l > 170) continue;
      const at = (t) => [mix(p[0], q[0], t), mix(p[1], q[1], t) - 0.4 * l * t * (1 - t), mix(p[2], q[2], t)];
      f.tube('rubber', Array.from({ length: 11 }, (_, j) => at(j / 10)), 0.1 + 0.12 * r(), 4, { cap: false });
      for (const t of k ? [] : [0.3, 0.62]) { const c = at(t); f.block('glow:red', [c[0], c[1] - 0.3, c[2]], [0.24, 0.3, 0.24], [0, 0, 0], { bevel: 0.05 }); }
    }
  });
  return made;
}
