// The spur of the mountains the lift comes out of: rock standing round and over the lodge, back to the ridges behind

import { spurAt, noise, LODGE } from './gardenplan.js';
import { mix } from './manorkit.js';

const ridged = (a, b) => 1 - Math.abs(2 * noise(a, b) - 1);
const soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// how far (x, y) lies outside the lodge's gabled front, below 0 on it
const HALF = LODGE.x1 - 0.1;
const beside = (x, y) => Math.max(Math.abs(x) - HALF, (y - (4.75 + 5.1 * (1 - Math.abs(x) / LODGE.x1))) * 0.59);

// the rock's face where s runs -1..1 along its foot and t up it
export function rockAt(s, t) {
  const { x, z, nx, nz, l } = spurAt(s);
  const a = Math.abs(s);
  const wall = mix(15, 11, a) + 5 * (noise(l * 0.09, 4) - 0.5);
  const crest = mix(27, 46, a ** 0.8) + 9 * (noise(l * 0.07, 9) - 0.5);
  const [cx, cz] = [x * 0.1, mix(150, 244, a ** 1.15)];
  // up in ledges, then back over its top
  const k = 0.62;
  const step = t < k ? t / k : 1;
  const ledge = step + 0.045 * Math.sin(step * 22 + 5 * noise(l * 0.2, 2));
  const y = t < k ? -1.2 + (wall + 1.2) * step : mix(wall, crest, Math.sin(((t - k) / (1 - k)) * Math.PI * 0.5));
  const back = t < k ? 0.11 * ledge * ledge : 0.11 + 0.89 * ((t - k) / (1 - k)) ** 1.25;
  let [px, pz] = [mix(x, cx, back), mix(z, cz, back)];
  // broken faces: big buttresses, then blocks, then cracks
  const rise = soft(0, 0.12, t) * (1 - 0.6 * soft(0.8, 1, t));
  const cut = (2.9 * (1 - ridged(l * 0.13, y * 0.05 + 3)) + 1.3 * (1 - ridged(l * 0.34 + 7, y * 0.16)) + 0.55 * noise(l * 1.1, y * 0.8) + 0.22 * noise(l * 2.6, y * 2.1)) * mix(0.35, 1, rise) - 0.5;
  // round the lodge's front the rock stands out a little, then turns in to meet the wall
  const off = beside(px, y);
  const near = soft(2.6, 0.2, off) * (y < 13 ? 1 : 0);
  const d = mix(cut, -0.25 + 0.3 * noise(l * 1.7, y * 1.3), near);
  px += nx * d;
  pz += nz * d;
  if (near > 0) pz = mix(pz, 124.12, soft(0.55, 0.02, off));
  return [px, y + 0.5 * (noise(l * 0.9, y * 0.5 + 20) - 0.5) * rise * (1 - near), pz];
}
const along = (u) => { const q = 2 * u - 1; return Math.sign(q) * Math.abs(q) ** 1.45; };

export function cliff(f) {
  f.sheet('heath', (u, v) => rockAt(along(u), v), 190, 62, { w: 160, d: 40, spread: 0, skip: (u, v) => { const [x, y] = rockAt(along(u), v); return y < 12 && beside(x, y) < 0; } });
  // stones that came down, against its foot
  for (let i = 0; i < 46; i++) {
    const s = (i % 2 ? 1 : -1) * (0.17 + 0.5 * f.r());
    const { x, z, nx, nz } = spurAt(s);
    const [q, out] = [0.25 + 0.9 * f.r() ** 3, 0.1 + 0.9 * f.r()];
    f.stone('heath', [x - nx * out, 0.16 * q, z - nz * out], [q * 1.3, q, q * 1.1], [f.r(), f.r() * 6, f.r()], { n: 3, round: 0.35, rough: 0.22 });
  }
}
