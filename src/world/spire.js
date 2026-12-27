// The clearing behind the bunker: the monolith in its middle, dead towers far over it on every side, and the cables strung between them

import { TOWERS } from './sites.js';
import { building, footing } from './city.js';

import { monolith, MONOLITH } from './monolith.js';

const TAU = Math.PI * 2;

// the towers, drawn more plainly than what stands close by
export function towers(f, ground) {
  for (const [x, z, w, d, h, turn, o] of TOWERS) {
    const { y, low } = footing(ground, x, z, w, d, turn);
    f.within([x, y, z], [0, turn, 0], () => building(f, { w, d, h, low, plain: true, ...o }));
  }
}

export function spire(f) {
  const { r, jit } = f;
  const { from } = monolith(f);
  // cables from it to the towers and from tower to tower, some of them lit along their length
  const string = (p, q, sag, rad, lamps = 0) => {
    const at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t];
    f.tube('rubber', Array.from({ length: 15 }, (_, i) => at(i / 14)), rad, 5, { cap: false });
    for (let i = 1; i <= lamps; i++) {
      const c = at(i / (lamps + 1));
      f.block('iron', [c[0], c[1] - 0.2, c[2]], [0.3, 0.7, 0.3], [0, 0, 0], { bevel: 0.05 });
      f.block('glow:red', [c[0], c[1] - 0.62, c[2]], [0.22, 0.2, 0.22], [0, 0, 0], { bevel: 0.04 });
    }
  };
  const side = ([x, z, w, , h], up) => {
    const a = Math.atan2(-x, -z);
    return [x + (w / 2) * Math.sin(a), Math.min(h * 0.86, up), z + (w / 2) * Math.cos(a)];
  };
  TOWERS.slice(0, 11).forEach((t, i) => {
    const a = Math.atan2(t[0], t[1]);
    for (let k = 0; k < (i < 7 ? 5 : 2); k++) {
      const y = 26 + r() * Math.min(150, t[4] * 0.8);
      string(from(y, a + jit(0.5), 0.2), side(t, y + 12 + jit(30)).map((v, c) => v + (c === 1 ? 0 : jit(6))), 5 + 11 * r(), 0.1 + 0.16 * r(), k < 2 ? 3 : 0);
    }
  });
  for (let i = 0; i < 9; i++) {
    const [a, b] = [TOWERS[i], TOWERS[(i * 3 + 2) % 11]];
    if (a !== b) string([a[0] + jit(6), a[4] * (0.4 + 0.4 * r()), a[1] + jit(6)], [b[0] + jit(6), b[4] * (0.4 + 0.4 * r()), b[1] + jit(6)], 14 + 14 * r(), 0.14, 2);
  }
  // fallen storeys and slabs lying about the clearing, clear of the sign
  for (let i = 0; i < 44; i++) {
    const [a, q] = [r() * TAU, 22 + 30 * Math.sqrt(r())];
    const [x, z] = [q * Math.sin(a), q * Math.cos(a)];
    const off = Math.min(...[0, 1, 2].map((k) => Math.abs(Math.atan2(Math.sin(a - (k * TAU) / 3), Math.cos(a - (k * TAU) / 3)))));
    if (off < 0.34 || TOWERS.some(([tx, tz, w]) => Math.hypot(x - tx, z - tz) < w * 0.8)) continue;
    const s = 0.7 + 2.6 * r() ** 2;
    f.block('concrete', [x, 0.12 * s, z], [s * (1 + r()), s * 0.5, s * (0.7 + r())], [jit(0.5), r() * 3, jit(0.5)], { bevel: 0.1, wear: 0.12, tone: 0.8 });
    if (r() < 0.6) f.tube('rust', [[x, s * 0.3, z], [x + jit(1.4), s * 0.7 + 0.8 * r(), z + jit(1.4)]], 0.035, 5);
  }
  // the bundle that feeds the bunker
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) f.tube('rubber', [[k * (8.4 + 0.5 * i), 1.6, 9.5], [k * (9 + 0.55 * i) + jit(0.4), 0.3, 16], [k * (10 + 0.6 * i) + jit(1), 0.24, 30], [k * (10.4 + 0.5 * i) + jit(0.6), 0.26, 44], [k * (9.6 + 0.5 * i), 1.8, 49.4]], 0.2 + 0.05 * (i % 2), 8);
}
export { MONOLITH };
