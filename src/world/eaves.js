// Roofs that sweep: one long curve from eave to eave, and four slopes meeting in a point, each closed all round with its snow on it

const mix = (a, b, t) => a + (b - a) * t;
const ease = (s, n) => Math.sqrt(Math.max(0, 1 - Math.abs(s) ** n));

// the line of a roof from its back eave [y, z] over the ridge to its front eave, hollow in its slopes; v 0..1
export function slope(back, ridge, front, { hollow = 1.45 } = {}) {
  const [b, a] = [Math.abs(ridge[1] - back[1]), Math.abs(front[1] - ridge[1])];
  const at = b / (a + b);
  const line = (v) => {
    const [e, s] = v < at ? [back, 1 - v / at] : [front, (v - at) / (1 - at)];
    return [mix(e[0], ridge[0], (1 - s) ** hollow), mix(ridge[1], e[1], s)];
  };
  line.at = at;
  // how high it is at z
  line.over = (z) => {
    const e = z < ridge[1] ? back : front;
    return mix(e[0], ridge[0], Math.max(0, 1 - Math.abs(z - ridge[1]) / Math.abs(e[1] - ridge[1])) ** hollow);
  };
  return line;
}

// a roof W wide along that line, t thick, its ends lifted; ribs: how far apart its seams are; bare: no snow
export function swept(f, W, line, { t = 0.12, kind = 'copper', tone = 1, under = 'dark', edge = tone, lift = 0.1, snow = 0.3, ribs = 0.42, rafters = 0.3, ice = 0.45, n = 22 } = {}) {
  const at = (u, v, off = 0) => { const [y, z] = line(v); return [(u - 0.5) * W, y + lift * Math.abs(2 * u - 1) ** 4 + off, z]; };
  const nu = Math.max(8, Math.round(W / 0.4));
  const [z0, z1] = [line(0)[1], line(1)[1]];
  const o = { w: W, d: z1 - z0, spread: 0 };
  f.sheet(kind, (u, v) => at(u, v), nu, n, { ...o, tone });
  f.sheet(under, (u, v) => at(u, v, -t), nu, n, { ...o, flip: true, tone: 0.95 });
  for (const k of [0, 1]) {
    f.sheet(kind, (u, v) => at(k, u, -t * v), n, 1, { w: z1 - z0, d: t, flip: k > 0, tone: edge, spread: 0 });
    f.sheet(kind, (u, v) => at(u, k, -t * (1 - v)), nu, 1, { w: W, d: t, flip: k > 0, tone: edge, spread: 0 });
  }
  // the seams of its sheets, and the rafters under its eaves
  if (ribs) for (let i = 0, c = Math.round(W / ribs); i <= c; i++) {
    const u = Math.max(0.006, Math.min(0.994, i / c));
    for (const [a, b] of [[0, line.at], [line.at, 1]]) f.tube(kind, Array.from({ length: 9 }, (_, j) => at(u, mix(a, b, j / 8), 0.006)), 0.02, 5, { cap: false, tone });
  }
  if (rafters) for (let i = 0, c = Math.round((W - 0.2) / rafters); i <= c; i++) for (const [a, b] of [[0, line.at * 0.55], [mix(1, line.at, 0.55), 1]]) {
    const u = 0.5 + ((i / c - 0.5) * (W - 0.2)) / W;
    const p = Array.from({ length: 4 }, (_, j) => at(u, mix(a, b, j / 3), -t - 0.03));
    if (a === 0) p[0][2] += 0.07; else p[3][2] -= 0.07;
    for (let j = 1; j < 4; j++) f.plank('dark', p[j - 1], p[j], 0.06, 0.08, { bevel: 0.008, tone: 1.2 });
  }
  if (snow) {
    const s0 = f.r() * 50;
    f.sheet('snow', (u, v) => {
      const e = ease(2 * u - 1, 12) * ease(2 * v - 1, 7);
      const p = at(u, v);
      return [p[0], p[1] + 0.003 + snow * e * (0.72 + 0.5 * f.lump(s0 + u * W * 0.8, v * (z1 - z0) * 0.8)), p[2]];
    }, Math.max(12, Math.round(W / 0.22)), 28, { w: W, d: z1 - z0 });
  }
  if (ice) for (const v of [0, 1]) for (let i = 0, c = Math.ceil(W / 0.9); i < c; i++) f.icicles(at(mix(0.04, 0.96, i / c), v, 0.01 - t), at(mix(0.04, 0.96, (i + 1) / c), v, 0.01 - t), Math.max(1, Math.round((W * 1.8) / c)), ice);
}

// a roof of four slopes over a square R to each side, its eaves at 0 and its point H up, corners lifted
export function pointed(f, R, H, { t = 0.1, kind = 'copper', tone = 1, lift = 0.16, snow = 0.24, hollow = 1.4, top = 0.02, ribs = 5, ice = 0.4 } = {}) {
  const at = (u, v, off = 0, small = 1) => {
    const k = Math.min(3, Math.floor(u * 4));
    const s = 2 * (u * 4 - k) - 1;
    const q = mix(top, R, 1 - v) * small;
    const [x, z] = [[s * q, q], [q, -s * q], [-s * q, -q], [-q, s * q]][k];
    return [x, H * v ** hollow + lift * Math.abs(s) ** 3 * (1 - v) ** 2 + off, z];
  };
  // each slope apart, so its edges stay sharp
  for (let k = 0; k < 4; k++) {
    const u4 = (u) => (k + 0.0001 + 0.9998 * u) / 4;
    const o = { w: 2 * R, d: Math.hypot(R, H), spread: 0 };
    f.sheet(kind, (u, v) => at(u4(u), v), 12, 10, { ...o, tone, flip: true });
    f.sheet('dark', (u, v) => at(u4(u), v, -t), 12, 10, { ...o, tone: 0.95 });
    f.sheet(kind, (u, v) => at(u4(u), 0, -t * (1 - v)), 12, 1, { ...o, d: t, tone, flip: true });
    for (let i = 0; i < ribs; i++) { const u = u4((i + 0.5) / ribs); f.tube(kind, Array.from({ length: 7 }, (_, j) => at(u, (j / 6) * 0.94, 0.005)), 0.016, 5, { cap: false, tone }); }
    f.tube(kind, Array.from({ length: 8 }, (_, j) => at(u4(0), (j / 7) * 0.97, 0.012)), 0.045, 7, { tone });
    if (ice) { const [a, b] = [at(u4(0.08), 0, -t), at(u4(0.92), 0, -t)]; const m = at(u4(0.5), 0, -t); for (const [p, q] of [[a, m], [m, b]]) f.icicles(p, q, Math.round(R * 2), ice); }
  }
  if (snow) {
    const s0 = f.r() * 50;
    f.sheet('snow', (u, v) => { const p = at(Math.min(0.99999, u), v * 0.97, 0.003 + snow * Math.min(1, 9 * v) ** 0.5 * (1 - v ** 3) * (0.7 + 0.5 * f.lump(s0 + Math.cos(u * 6.283) * 2.4 + 5, s0 + Math.sin(u * 6.283) * 2.4 + v * 2)), 0.985); return p; }, 48, 12, { w: 8 * R, d: Math.hypot(R, H), loop: true, flip: true });
  }
}
