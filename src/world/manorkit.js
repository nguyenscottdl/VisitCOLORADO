// What the manor's rooms are made with: walls with pointed openings, panelling, vaults and coffers, glass, curtains, candles and chandeliers

import { DOORS, WINDOWS, OUTER } from './manorplan.js';
import { ring } from './halls.js';
import { chain } from './works.js';

export const TAU = Math.PI * 2;
export const FLAT = [0, 0, 0];
export const mix = (a, b, t) => a + (b - a) * t;
export const tint = (t, k) => (Array.isArray(t) ? t.map((v) => v * k) : t * k);
// brass long gone dull
export const GILT = [0.5, 0.43, 0.3];

// how high a pointed head stands at t, 0 in its middle to 1 at its foot, as a part of its rise
export const point = (t) => Math.sqrt(Math.max(0, 1 - (0.5 * Math.min(1, Math.abs(t)) + 0.5) ** 2)) / 0.8660254;
// an opening's rise, how high it is at x from its middle, and its outline
export const riseOf = (o) => (o.flat ? 0 : Math.min(0.78 * o.w, 0.55 * o.h));
export const headAt = (o, x) => o.h - riseOf(o) * (1 - point((2 * x) / o.w));
export function outline(o, e = 0, n = 8) {
  const [w, h] = [o.w + 2 * e, o.h + e];
  const p = { w, h, flat: o.flat };
  const xs = o.flat ? [-w / 2, w / 2] : Array.from({ length: 2 * n + 1 }, (_, i) => (-w / 2) * Math.cos((i / (2 * n)) * Math.PI));
  return [[-w / 2, 0], ...xs.map((x) => [x, headAt(p, x)]), [w / 2, 0]].filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 1e-4);
}

// the four walls of a room as frames looking in: where, which way, how wide, and where a place along the wall comes to
export function wallsOf(q, back = 0.3) {
  const [cx, cz] = [(q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2];
  return {
    n: { p: [cx, q.y, q.z0 + back], ry: 0, W: q.x1 - q.x0 - 2 * back, u: (x) => x - cx },
    s: { p: [cx, q.y, q.z1 - back], ry: Math.PI, W: q.x1 - q.x0 - 2 * back, u: (x) => cx - x },
    w: { p: [q.x0 + back, q.y, cz], ry: Math.PI / 2, W: q.z1 - q.z0 - 2 * back, u: (z) => cz - z },
    e: { p: [q.x1 - back, q.y, cz], ry: -Math.PI / 2, W: q.z1 - q.z0 - 2 * back, u: (z) => z - cz },
  };
}
// the openings in each of a room's walls: { u, y, w, h, what, flat, open, d }
export function holesOf(q) {
  const walls = wallsOf(q);
  const out = { n: [], s: [], e: [], w: [] };
  for (const d of DOORS) {
    if (d.a !== q.id && d.b !== q.id) continue;
    const side = d.axis === 'x' ? (d.at === q.z0 ? 'n' : 's') : d.at === q.x0 ? 'w' : 'e';
    out[side].push({ u: walls[side].u(d.c), y: d.y - q.y, w: d.w, h: d.h, what: d.look ? 'look' : d.arch ? 'arch' : 'door', flat: d.plain || d.rail, d });
  }
  for (const w of WINDOWS) if (w.room === q.id) out[w.side].push({ u: walls[w.side].u(w.c), y: w.y - q.y, w: w.w, h: w.h, what: 'window', open: w.open, great: w.great, n: w.n });
  for (const d of OUTER) if (d.room === q.id) out[d.side].push({ u: walls[d.side].u(d.c), y: 0, w: d.w, h: d.h, what: 'out' });
  return out;
}

// a wall's face from y0 to y1, open where its holes are
export function skin(f, kind, W, y0, y1, holes, o = {}) {
  const cuts = [...new Set([-W / 2, W / 2, ...holes.flatMap((h) => [h.u - h.w / 2, h.u + h.w / 2])])].filter((v) => v >= -W / 2 && v <= W / 2).sort((a, b) => a - b);
  const cell = o.cell ?? 1.6;
  const rect = (a, b, lo, hi, nu) => hi(a) + hi((a + b) / 2) > lo + lo + 0.02 && f.sheet(kind, (s, t) => [mix(a, b, s), mix(lo, hi(mix(a, b, s)), t), o.z ?? 0], nu ?? Math.max(1, Math.round((b - a) / cell)), Math.max(1, Math.round((hi((a + b) / 2) - lo) / cell)), { w: b - a, d: hi((a + b) / 2) - lo, tone: o.tone ?? 1, spread: 0, flip: true });
  for (let i = 1; i < cuts.length; i++) {
    const [a, b] = [cuts[i - 1], cuts[i]];
    if (b - a < 0.004) continue;
    const over = holes.filter((h) => Math.abs((a + b) / 2 - h.u) < h.w / 2).sort((p, q) => p.y - q.y);
    let low = y0;
    for (const h of over) {
      if (h.y > low + 0.01) rect(a, b, low, () => Math.min(y1, h.y));
      // over its head, down to the arch
      const next = over.find((q) => q.y > h.y + 0.1);
      const top = Math.min(y1, next ? next.y : y1);
      if (h.y + h.h - riseOf(h) < top && h.y + h.h > y0) {
        const n = h.flat ? 1 : 14;
        f.sheet(kind, (s, t) => {
          const x = mix(a, b, h.flat ? s : 0.5 - 0.5 * Math.cos(s * Math.PI));
          return [x, mix(Math.max(y0, h.y + headAt(h, x - h.u)), top, t), o.z ?? 0];
        }, n, Math.max(1, Math.round((top - h.y - h.h) / cell)), { w: b - a, d: top - h.y - h.h, tone: o.tone ?? 1, spread: 0, flip: true });
      }
      low = Math.max(low, top === y1 ? y1 : top);
      if (h.y + h.h > low) low = Math.max(low, Math.min(y1, h.y + h.h));
      if (!next) low = y1;
    }
    if (low < y1 - 0.01) rect(a, b, low, () => y1);
  }
}
// the stone over an opening's head that a vault comes lower than, seen from the other side: rise and bays of that vault along a wall W wide, its springing at y0
export function overVault(f, kind, W, holes, { y0, rise, bays = 1, tone = 1 }) {
  const up = (u) => { const k = (u / W + 0.5) * bays; return y0 + rise * point(2 * (k - Math.min(bays - 1, Math.floor(k))) - 1); };
  for (const h of holes) {
    const n = Math.max(6, Math.round(h.w / 0.2));
    const head = (u) => h.y + headAt(h, u - h.u);
    const at = (s) => mix(h.u - h.w / 2, h.u + h.w / 2, s);
    if (!Array.from({ length: n + 1 }, (_, i) => at(i / n)).some((u) => head(u) > up(u) - 0.02)) continue;
    f.sheet(kind, (s, t) => { const u = at(s); const top = head(u) + 0.02; return [u, mix(Math.min(top, up(u) - 0.03), top, t), 0]; }, n, 1, { w: h.w, d: 1, tone, spread: 0 });
  }
}
// the inner faces of an opening, deep metres back from the wall's face
export function reveal(f, kind, h, deep, o = {}) {
  const pts = outline(h);
  f.sheet(kind, (s, t) => {
    const k = s * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(k));
    return [h.u + mix(pts[i][0], pts[i + 1][0], k - i), h.y + mix(pts[i][1], pts[i + 1][1], k - i), -deep * t];
  }, pts.length - 1, 1, { w: 2 * h.h, d: deep, tone: o.tone ?? 1, flip: Boolean(o.flip), spread: 0 });
  if (h.y > 0.05 || o.sill) f.sheet(kind, (s, t) => [h.u + mix(-h.w / 2, h.w / 2, s), h.y, -deep * (1 - t)], 1, 1, { w: h.w, d: deep, tone: o.tone ?? 1, spread: 0 });
}
// a doorway's floor: worn slabs side by side from just inside the room to deep metres back into the wall
export function threshold(f, h, deep, { lift = 0.014, tone = 0.5 } = {}) {
  const n = Math.max(1, Math.round(h.w / 1.7));
  const w = (h.w + 0.04) / n;
  for (let i = 0; i < n; i++) f.block('stone', [h.u + (i - (n - 1) / 2) * w, h.y + lift - 0.04, (0.03 - deep) / 2], [w + 0.006, 0.08, deep + 0.03], FLAT, { bevel: 0.008, tone: tone * (0.94 + 0.12 * f.r()) });
}
// a moulding round an opening
export const mould = (f, kind, h, e, w, d, o = {}) => f.sweep(kind, outline(h, e).map(([x, y]) => [h.u + x, h.y + y, o.z ?? 0]), w, d, [0, 0, 1], o);

// a tall window seen from inside: tracery of iron or stone, coloured glass, a deep sill; open ones have their leaves thrown back and nothing in them
export function glass(f, h, { deep = 0.55, colour = 'nightglass', kind = 'stone', tone = 0.7 } = {}) {
  const rise = riseOf(h);
  const spring = h.h - rise;
  f.within([h.u, h.y, -deep], FLAT, () => {
    const half = { w: h.w / 2, h: spring + rise * 0.34 };
    if (!h.open) {
      f.pane(colour, outline({ w: h.w, h: h.h }), 0, [h.n, 0]);
      f.sweep(kind, outline({ w: h.w, h: h.h }, -0.05).map(([x, y]) => [x, y, 0.01]), 0.1, 0.1, [0, 0, 1], { tone });
      f.block(kind, [0, (spring + rise * 0.2) / 2, 0.055], [0.1, spring + rise * 0.2, 0.14], FLAT, { bevel: 0.02, tone });
      for (const k of [-1, 1]) f.sweep(kind, outline(half, -0.03, 6).map(([x, y]) => [x + (k * h.w) / 4, y, 0.02]), 0.07, 0.09, [0, 0, 1], { tone });
      f.sweep(kind, ring(h.w * 0.17, 12).map(([x, y]) => [x, y + spring + rise * 0.55, 0.02]), 0.07, 0.09, [0, 0, 1], { closed: true, back: true, tone });
      for (let y = 0.55; y < spring; y += 0.62) f.block('iron', [0, y, 0.03], [h.w - 0.08, 0.03, 0.035], FLAT, { bevel: 0.006, tone: 1.3 });
    } else {
      f.sweep(kind, outline({ w: h.w, h: h.h }, -0.04).map(([x, y]) => [x, y, 0.01]), 0.08, 0.1, [0, 0, 1], { tone });
      f.block(kind, [0, spring, 0.05], [h.w, 0.1, 0.1], FLAT, { bevel: 0.02, tone });
      const head = { w: h.w, h: h.h };
      f.pane('nightglass', outline(head).map(([x, y]) => [x, Math.max(spring, y)]), 0.004, [h.n, 0]);
    }
    f.block(kind, [0, -0.06, deep / 2 + 0.1], [h.w + 0.3, 0.12, deep + 0.26], FLAT, { bevel: 0.03, tone: tone * 1.15 });
  });
}
// heavy curtains drawn back at a window's sides, a pelmet over them; at an open one the wind has the light inner ones
export function curtains(f, h, tone, { high = h.h + 0.35, wide = 0.42 } = {}) {
  const top = h.y + high;
  f.tube('brass', [[h.u - h.w / 2 - 0.5, top, 0.14], [h.u + h.w / 2 + 0.5, top, 0.14]], 0.03, 8, { tone: 1.1 });
  for (const k of [-1, 1]) {
    f.stone('brass', [h.u + k * (h.w / 2 + 0.55), top, 0.14], [0.12, 0.12, 0.12], FLAT, { n: 3, round: 1, rough: 0 });
    const x = h.u + k * (h.w / 2 + 0.2);
    // gathered at a tie, falling full to the floor
    f.sheet('velvet', (s, t) => {
      const y = mix(top, Math.max(0.03, h.y - 0.9), t);
      const tied = Math.exp(-(((t - 0.62) / 0.16) ** 2));
      const w = wide * (1 - 0.5 * tied) * (0.9 + 0.35 * t);
      return [x + k * 0.1 * tied + (s - 0.5) * 2 * w * 0.75, y, 0.15 + 0.055 * Math.sin(s * 30 + k) * (1 - 0.5 * tied) + 0.05 * t];
    }, 20, 12, { w: 1, d: high, tone, flip: false, spread: 0.02 });
    f.tube('brass', [[x - 0.2, mix(top, h.y - 0.9, 0.62), 0.24], [x, mix(top, h.y - 0.9, 0.62) - 0.05, 0.27], [x + 0.2, mix(top, h.y - 0.9, 0.62), 0.24]], 0.022, 6, { tone: 1.2 });
  }
  f.sheet('velvet', (s, t) => [h.u + mix(-h.w / 2 - 0.5, h.w / 2 + 0.5, s), top + 0.05 - t * (0.42 + 0.16 * Math.abs(Math.sin(s * Math.PI * 4))), 0.24 + 0.02 * Math.sin(s * 60)], 40, 3, { w: 2, d: 0.6, tone: tint(tone, 0.9), spread: 0.02 });
}
// the two leaded leaves of an open window, swung back outside it; z faces out
export function casements(f, h) {
  const spring = h.h - riseOf(h);
  for (const k of [-1, 1]) f.within([h.u + (k * h.w) / 2, h.y + 0.02, -0.06], [0, -k * (1.95 + 0.3 * Math.sin(h.n * 3 + k)), 0], () => {
    const w = h.w / 2 - 0.03;
    const X = (x) => -k * x;
    f.sweep('iron', [[0, 0], [w, 0], [w, spring - 0.05], [0, spring - 0.05], [0, 0]].map(([x, y]) => [X(x), y, 0]), 0.06, 0.05, [0, 0, 1], { closed: true, tone: 1.5 });
    for (const [z, ry] of [[0.028, 0], [0.02, Math.PI]]) f.within([X(w / 2), spring / 2, z], [0, ry, 0], () => f.pane('nightglass', [[-w / 2, -spring / 2], [w / 2, -spring / 2], [w / 2, spring / 2 - 0.05], [-w / 2, spring / 2 - 0.05]], 0, [h.n, 0]));
    for (let y = 0.5; y < spring - 0.2; y += 0.5) f.block('iron', [X(w / 2), y, 0.03], [w, 0.022, 0.02], FLAT, { bevel: 0.004, tone: 1.5 });
  });
  for (const k of [-1, 1]) f.mark('drape', [h.u + (k * h.w) / 2, h.y + h.h - riseOf(h) * 0.55, -0.3], { w: h.w * 0.62, h: h.h * 0.95, side: k, n: h.n });
}

// dark panelling to shoulder height round the openings, with a rail and a skirting
export function panelling(f, W, holes, { high = 1.25, tone = 0.7, kind = 'dark' } = {}) {
  let runs = [[-W / 2, W / 2]];
  for (const h of holes) if (h.y < high) runs = runs.flatMap(([a, b]) => (h.u + h.w / 2 + 0.16 <= a || h.u - h.w / 2 - 0.16 >= b ? [[a, b]] : [[a, h.u - h.w / 2 - 0.16], [h.u + h.w / 2 + 0.16, b]].filter(([p, q]) => q - p > 0.12)));
  const under = holes.filter((h) => h.y < high && h.y > 0.6);
  for (const h of under) runs.push([h.u - h.w / 2 - 0.16, h.u + h.w / 2 + 0.16, h.y - 0.02]);
  for (const [a, b, cap] of runs) {
    const H = cap ?? high;
    f.block(kind, [(a + b) / 2, H / 2, 0.012], [b - a, H, 0.024], FLAT, { bevel: 0.003, tone: tone * 0.8 });
    f.block(kind, [(a + b) / 2, 0.11, 0.045], [b - a, 0.22, 0.09], FLAT, { bevel: 0.025, tone });
    f.block(kind, [(a + b) / 2, H - 0.04, 0.05], [b - a, 0.09, 0.1], FLAT, { bevel: 0.025, tone: tone * 1.1 });
    const n = Math.max(1, Math.round((b - a) / 0.95));
    for (let i = 0; i < n; i++) f.block(kind, [a + ((i + 0.5) * (b - a)) / n, 0.24 + (H - 0.36) / 2, 0.034], [(b - a) / n - 0.16, H - 0.46, 0.03], FLAT, { bevel: 0.014, tone: tone * 1.06 });
  }
}
// a cornice along the top of a wall, stepped, with a gilt line
export function cornice(f, W, H, { kind = 'plaster', tone = 0.8, big = 1 } = {}) {
  f.block(kind, [0, H - 0.1 * big, 0.14 * big], [W, 0.2 * big, 0.28 * big], FLAT, { bevel: 0.05, tone });
  f.block(kind, [0, H - 0.29 * big, 0.08 * big], [W, 0.18 * big, 0.16 * big], FLAT, { bevel: 0.05, tone: tone * 0.92 });
  f.block('brass', [0, H - 0.41 * big, 0.05 * big], [W, 0.05 * big, 0.1 * big], FLAT, { bevel: 0.012, tone: GILT });
}
// a shaft of three on the wall from the floor to y, with its base and gilt capital
export function pilaster(f, u, y, { kind = 'stone', tone = 0.8, rad = 0.09, from = 0 } = {}) {
  for (const [x, z, k] of [[-1.35, 0.4, 0.8], [1.35, 0.4, 0.8], [0, 1.2, 1.1]]) f.tube(kind, [[u + x * rad, from, z * rad], [u + x * rad, y, z * rad]], rad * k, 7, { cap: false, tone });
  f.block(kind, [u, from + 0.16, rad * 0.9], [rad * 5.4, 0.32, rad * 4], FLAT, { bevel: 0.04, tone: tone * 1.05 });
  f.tube('brass', [[u, y - 0.34, rad], [u, y - 0.26, rad], [u, y - 0.08, rad], [u, y, rad]], [rad * 2.1, rad * 2, rad * 3, rad * 3.1], 8, { tone: GILT });
}

// a ribbed vault over a room's rectangle, bays along its length, its foot at y0 and rise over it
export function vault(f, q, y0, rise, { bays = 1, along = q.x1 - q.x0 > q.z1 - q.z0 ? 'x' : 'z', kind = 'plaster', tone = 0.62, rib = 'stone', boss = true, joined = false } = {}) {
  const e = 0.3;
  const [x0, x1, z0, z1] = [q.x0 + e, q.x1 - e, q.z0 + e, q.z1 - e];
  for (let b = 0; b < bays; b++) {
    const [ax, bx] = along === 'x' ? [mix(x0, x1, b / bays), mix(x0, x1, (b + 1) / bays)] : [x0, x1];
    const [az, bz] = along === 'z' ? [mix(z0, z1, b / bays), mix(z0, z1, (b + 1) / bays)] : [z0, z1];
    const [cx, cz, hx, hz] = [(ax + bx) / 2, (az + bz) / 2, (bx - ax) / 2, (bz - az) / 2];
    const up = (x, z) => y0 + rise * Math.max(point((x - cx) / hx), point((z - cz) / hz));
    const n = 16;
    const ease = (t) => 0.5 - 0.5 * Math.cos(t * Math.PI);
    f.sheet(kind, (s, t) => { const [x, z] = [mix(ax, bx, ease(s)), mix(az, bz, 1 - ease(t))]; return [x, up(x, z), z]; }, n, n, { w: bx - ax, d: bz - az, tone, spread: 0 });
    // ribs across its corners and round its edges
    const run = (p, r, w) => f.tube(rib, Array.from({ length: 15 }, (_, i) => { const t = ease(i / 14); const [x, z] = [mix(p[0], r[0], t), mix(p[1], r[1], t)]; return [x, up(x, z) - 0.05, z]; }), w, 6, { cap: false, tone: 0.75 });
    run([ax, az], [bx, bz], 0.11);
    run([bx, az], [ax, bz], 0.11);
    const over = (p, r, w) => f.tube(rib, Array.from({ length: 13 }, (_, i) => { const t = ease(i / 12); return [mix(p[0], r[0], t), y0 + rise * point(2 * t - 1) - 0.04, mix(p[1], r[1], t)]; }), w, 6, { cap: false, tone: 0.75 });
    // the rib two bays share is made once; joined: so is the one it shares with the vault before it
    const had = (k) => (along === k ? b > 0 : joined);
    for (const [p, r, made] of [[[ax, az], [bx, az], had('z')], [[ax, bz], [bx, bz]], [[ax, az], [ax, bz], had('x')], [[bx, az], [bx, bz]]]) if (!made) over(p, r, 0.13);
    if (boss) f.tube('brass', [[cx, y0 + rise + 0.02, cz], [cx, y0 + rise - 0.1, cz], [cx, y0 + rise - 0.2, cz], [cx, y0 + rise - 0.26, cz]], [0.42, 0.4, 0.2, 0.05], 10, { tone: GILT });
  }
}
// a flat ceiling in deep square coffers of dark wood, gilt in their middles
export function coffers(f, q, H, { step = 2.4, tone = 0.6, panel = 'plaster', shade = 0.6 } = {}) {
  const e = 0.3;
  const [w, d, cx, cz] = [q.x1 - q.x0 - 2 * e, q.z1 - q.z0 - 2 * e, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2];
  const [n, m] = [Math.max(2, Math.round(w / step)), Math.max(2, Math.round(d / step))];
  const y = q.y + H;
  f.sheet(panel, (s, t) => [cx + (s - 0.5) * w, y, cz + (0.5 - t) * d], n, m, { w, d, tone: shade, spread: 0 });
  for (let i = 0; i <= n; i++) f.block('dark', [cx - w / 2 + (i * w) / n, y - 0.14, cz], [i % n ? 0.2 : 0.3, 0.3, d], FLAT, { bevel: 0.04, tone });
  for (let j = 0; j <= m; j++) f.block('dark', [cx, y - 0.12, cz - d / 2 + (j * d) / m], [w, 0.26, j % m ? 0.18 : 0.3], FLAT, { bevel: 0.04, tone: tone * 1.05 });
  for (let i = 1; i < n; i++) for (let j = 1; j < m; j++) f.stone('brass', [cx - w / 2 + (i * w) / n, y - 0.32, cz - d / 2 + (j * d) / m], [0.2, 0.13, 0.2], FLAT, { n: 2, round: 1, rough: 0, tone: GILT });
}

// a floor over a rectangle at y
export const ground = (f, kind, [x0, x1, z0, z1], y, o = {}) => f.sheet(kind, (s, t) => [mix(x0, x1, s), y, mix(z0, z1, t)], Math.max(1, Math.round((x1 - x0) / 2.4)), Math.max(1, Math.round((z1 - z0) / 2.4)), { w: x1 - x0, d: z1 - z0, tone: 1, spread: 0, ...o });
// a carpet with a gilt border and a fringe
export function carpet(f, [x0, x1, z0, z1], y, tone, { inner = null } = {}) {
  ground(f, 'velvet', [x0, x1, z0, z1], y + 0.012, { tone: tint(tone, 0.8) });
  const b = Math.min(0.22, (x1 - x0) * 0.12);
  ground(f, 'velvet', [x0 + b * 0.6, x1 - b * 0.6, z0 + b * 0.6, z1 - b * 0.6], y + 0.016, { tone: [0.13, 0.095, 0.05] });
  ground(f, 'velvet', [x0 + b, x1 - b, z0 + b, z1 - b], y + 0.02, { tone: inner ?? tone });
}

// a candle and its flame, burnt down by its own amount, its wax run over; out: it has no flame
export function candle(f, p, h = 0.22, r = 0.022, out = f.r() < 0.3) {
  const l = h * (out ? 0.3 + 0.4 * f.r() : 0.55 + 0.45 * f.r());
  const tone = [0.62, 0.52, 0.36];
  f.tube('wax', [p, [p[0], p[1] + 0.012, p[2]], [p[0], p[1] + l, p[2]]], [r * 2.1, r * 1.15, r * 0.9], 6, { rough: 0.15, tone, capTone: 1.4 });
  for (let i = 0; i < 2; i++) { const a = f.r() * TAU; const [x, z] = [p[0] + r * Math.cos(a), p[2] + r * Math.sin(a)]; f.tube('wax', [[x, p[1] + l * 0.96, z], [x, p[1] + l * (0.2 + 0.5 * f.r()), z]], [r * 0.3, r * 0.5], 4, { tone }); }
  if (!out) f.mark('wick', [p[0], p[1] + l, p[2]], { size: 0.55 });
}
// a branched candlestick standing at p
export function candelabrum(f, p, h, { arms = 4, spread = 0.2, light = 1 } = {}) {
  const [x, y, z] = p;
  f.tube('brass', [[x, y, z], [x, y + 0.03, z], [x, y + h * 0.2, z], [x, y + h * 0.5, z], [x, y + h * 0.55, z], [x, y + h, z]], [0.32 * spread + 0.06, 0.2 * spread + 0.03, 0.02, 0.018, 0.04, 0.02], 8, { tone: GILT });
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * TAU;
    const at = (r, dy) => [x + r * spread * Math.cos(a), y + h + dy, z + r * spread * Math.sin(a)];
    f.tube('brass', [at(0, -0.12 * h), at(0.5, -0.22 * h), at(1, -0.1 * h), at(1, 0.02)], 0.012 + 0.02 * spread, 5, { cap: false, tone: GILT });
    f.tube('brass', [at(1, 0), at(1, 0.02)], [0.02 + 0.06 * spread, 0.03 + 0.09 * spread], 7, { tone: GILT });
    candle(f, at(1, 0.02), 0.16 + 0.08 * f.r(), 0.016, light ? undefined : true);
  }
  candle(f, [x, y + h, z], 0.22, 0.017, !light);
  if (light) f.mark('lamp', [x, y + h + 0.3, z], { power: 0.36 * light, reach: 3.8 });
}
// a sconce on a wall at u, y, lit
export function sconce(f, u, y, { power = 0.34, reach = 3.3, z = 0, within = false } = {}) {
  f.within([u, y, z], FLAT, () => {
    // one in a passage hangs on none of the room's own walls
    if (!within) f.mark('bracket', FLAT, { w: 0.55, h: 0.6 });
    f.tablet('brass', [[-0.1, -0.24], [0.1, -0.24], [0.13, 0.12], [0, 0.3], [-0.13, 0.12]], 0.03, { z: 0.04, bevel: 0.015, tone: GILT });
    for (const k of [-1, 0, 1]) {
      f.tube('brass', [[0, -0.08, 0.04], [k * 0.12, -0.16, 0.14], [k * 0.21, -0.06, 0.2 + (k ? 0 : 0.06)], [k * 0.21, 0.02, 0.2 + (k ? 0 : 0.06)]], 0.013, 5, { cap: false, tone: GILT });
      f.tube('brass', [[k * 0.21, 0.01, 0.2 + (k ? 0 : 0.06)], [k * 0.21, 0.035, 0.2 + (k ? 0 : 0.06)]], [0.03, 0.05], 7, { tone: GILT });
      candle(f, [k * 0.21, 0.035, 0.2 + (k ? 0 : 0.06)], 0.17 + 0.05 * f.r(), 0.016, k ? undefined : !power);
    }
    f.mark('lamp', [0, 0.3, 0.42], { power, reach });
  });
}
// a chandelier hung from y1 at p, tiers of candles R wide, dressed with strings of glass
export function chandelier(f, [x, y, z], y1, R, { tiers = 2, n = 10, power = 0.55, reach = 4 + 1.5 * R, kind = 'iron' } = {}) {
  const tone = kind === 'brass' ? GILT : 0.8;
  // it hangs from whatever ceiling is over it
  y1 = (f.over([x, y + 1.7 * R, z]) ?? y1) + 0.02;
  chain(f, [x, y1, z], [x, y + 0.55 * R + 0.5, z], 0.035);
  f.tube(kind, [[x, y1, z], [x, y1 - 0.12, z]], [0.2, 0.06], 10, { tone });
  f.tube(kind, [-0.62, -0.5, -0.34, -0.1, 0.15, 0.4, 0.55].map((d) => [x, y + d * R + (d > 0.5 ? 0.5 : 0), z]), [0.02, 0.1, 0.16, 0.05, 0.12, 0.05, 0.03].map((k) => k * (0.6 + 0.4 * R)), 10, { tone });
  for (let t = 0; t < tiers; t++) {
    const [rad, h, m] = [R * (1 - 0.42 * t), y + t * R * 0.46, Math.round(n * (1 - 0.32 * t))];
    f.sweep(kind, ring(rad, 30).map(([a, b]) => [x + a, h, z + b]), 0.05, 0.05, [0, 1, 0], { closed: true, back: true, tone });
    for (let i = 0; i < m; i++) {
      const a = ((i + 0.5 * t) / m) * TAU;
      const at = (k, d) => [x + rad * k * Math.cos(a), h + d, z + rad * k * Math.sin(a)];
      if (i % 2 === 0) f.tube(kind, [at(0.08, 0.1 * R), at(0.45, -0.16 * R), at(0.85, -0.1 * R), at(1, 0.02)], 0.018 + 0.008 * R, 5, { cap: false, tone });
      f.tube(kind, [at(1, 0.03), at(1, 0.06)], [0.035, 0.075], 7, { tone });
      candle(f, at(1, 0.06), 0.18 + 0.07 * f.r(), 0.02, power ? undefined : true);
      // a string of glass to the next arm
      const b = ((i + 1 + 0.5 * t) / m) * TAU;
      const bead = (u) => [x + rad * mix(Math.cos(a), Math.cos(b), u), h - (0.08 + 0.14 * R) * Math.sin(u * Math.PI) ** 0.6, z + rad * mix(Math.sin(a), Math.sin(b), u)];
      f.tube(kind, [0, 0.06, 0.2, 0.4, 0.6, 0.8, 0.94, 1].map(bead), 0.004, 3, { cap: false, tone });
      for (let j = 1; j < 5; j++) {
        const u = j / 5;
        f.stone('ice', bead(u), [0.05, 0.075, 0.05], [0.4, j, 0], { n: 1, round: 0.4, rough: 0, tone: [0.3, 0.28, 0.26] });
      }
      // wax hangs from its arms, and webs between some of them
      if (i % 3 === 1) f.tube('wax', [at(1, 0.02), at(1.01, -0.06 - 0.12 * f.r())], [0.016, 0.003], 4, { tone: [0.62, 0.52, 0.36] });
      if (i % 4 === 2) f.sheet('cobweb', (s, v) => { const c = mix(a, b, s); return [x + rad * v * Math.cos(c), h + 0.02 + (1 - v) * 0.5 * R - 0.1 * R * Math.sin(v * Math.PI), z + rad * v * Math.sin(c)]; }, 5, 4, { w: 2, d: 2, at: [0, 0], tone: 0.5, spread: 0 });
    }
  }
  // its few flames light it as small lamps round the ring
  const m = R > 1.3 ? 3 : 1;
  for (let i = 0; power && i < m; i++) { const a = (i / m) * TAU + 0.6; f.mark('lamp', [x + (m > 1 ? 0.7 * R * Math.cos(a) : 0), y + 0.2 * R, z + (m > 1 ? 0.7 * R * Math.sin(a) : 0)], { power: power / m ** 0.5, reach }); }
}

// a picture in a carved gilt frame, w × h, its middle at (u, y) on the wall; id picks what is painted
export function painting(f, u, y, w, h, id, { tilt = 0.03, z = 0.02, askew = 0, hung = true } = {}) {
  f.within([u, y, z], [0, 0, askew], () => f.within(FLAT, [tilt, 0, 0], () => {
    if (hung) f.mark('picture', FLAT, { w, h });
    f.pane('canvas', [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], 0.05, [id, 0]);
    f.block('dark', [0, 0, 0.015], [w + 0.1, h + 0.1, 0.03], FLAT, { bevel: 0.004 });
    const o = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]];
    f.sweep('brass', o.map(([a, b]) => [a * (1 + 0.09 / w), b * (1 + 0.09 / h), 0.03]), 0.14, 0.09, [0, 0, 1], { closed: true, tone: GILT });
    f.sweep('brass', o.map(([a, b]) => [a, b, 0.05]), 0.035, 0.035, [0, 0, 1], { closed: true, tone: tint(GILT, 0.8) });
    for (const [a, b] of o.slice(0, 4)) f.stone('brass', [a * 1.04, b * 1.04, 0.09], [0.2, 0.2, 0.07], [0, 0, 0.78], { n: 2, round: 0.7, rough: 0.06, tone: GILT });
  }));
}
// what a pair of leaves shuts against: a stop round the pointed doorway o behind them, let deep into the wall, and the threshold under them
export function doorstop(f, o, thick, tone = 0.42) {
  const back = -0.05 - thick / 2 - 0.022;
  f.sweep('dark', outline(o, 0.065, 14).map(([x, y]) => [x, y, back - 0.08]), 0.43, 0.08, [0, 0, 1], { back: true, tone });
  // and what lines the opening between the stone of the one room and of the other
  f.sweep('dark', outline(o, 0.05).map(([x, y]) => [x, y, -0.36]), 0.06, 0.35, [0, 0, 1], { back: true, tone: tone * 0.9 });
  // a little lower than the stone sills, which cover it wherever they are drawn
  f.block('dark', [0, -0.019, -0.165], [o.w + 0.4, 0.054, 0.31], FLAT, { bevel: 0.006, tone: tone * 0.9 });
}
// half of a pointed doorway o as an open leaf, hung on side k of it: boards cut to the arch, iron straps, studs and a ring; turn: how far it stands open
export function leaf(f, o, k, { tone = 0.5, turn = 1.6, z = -0.05, thick = 0.07, stops = false, lap = false } = {}) {
  const edge = o.w / 2 - 0.06;
  const w = edge - 0.012;
  // how high the leaf is x metres from its hinge
  const top = (x) => (o.flat ? o.h : headAt(o, edge - x)) - 0.03;
  f.within([(o.u ?? 0) + k * edge, o.y ?? 0, z], [0, k * -turn, 0], () => {
    const at = (x) => -k * x;
    const n = Math.max(3, Math.round(w / 0.19));
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * w, ((i + 1) / n) * w + (i < n - 1 ? 0.005 : 0)];
      const c = [0, 0.5, 1].map((t) => mix(a, b, t));
      const pts = [[at(a), 0.015], [at(b), 0.015], ...c.reverse().map((x) => [at(x), top(x)])];
      f.tablet('dark', k > 0 ? pts.reverse() : pts, thick - 0.008 * (i % 2), { z: thick / 2 - 0.004 * (i % 2), bevel: 0.006, tone: tone * (0.85 + 0.3 * f.r()) });
    }
    for (const y of [0.42, Math.min(1.55, top(0) * 0.62), top(0) - 0.32]) for (const s of [-1, 1]) {
      f.block('iron', [at(w * 0.46), y, s * (thick / 2 + 0.008)], [w * 0.9, 0.075, 0.016], FLAT, { bevel: 0.005, tone: 1.1 });
      f.stone('iron', [at(w * 0.92), y, s * (thick / 2 + 0.006)], [0.09, 0.15, 0.02], FLAT, { n: 2, round: 0.7, rough: 0, tone: 1.1 });
      for (let i = 0; i < 4; i++) f.stone('iron', [at(w * (0.1 + 0.24 * i)), y, s * (thick / 2 + 0.018)], [0.032, 0.032, 0.02], FLAT, { n: 2, round: 1, rough: 0, tone: 1.4 });
    }
    // a lath down its edge that covers the slit between the two
    if (lap) f.block('dark', [at(w + 0.012), (top(w) + 0.015) / 2, -thick / 2 - 0.01], [0.08, top(w) - 0.02, 0.02], FLAT, { bevel: 0.005, tone: tone * 1.1 });
    if (stops) f.mark('solid', [at(w / 2), 0.5, 0], { w, d: thick, high: 2 });
    // its hinges, let into the stone
    for (const y of [0.42, top(0) - 0.32]) f.tube('iron', [[0, y - 0.09, 0], [0, y + 0.09, 0]], 0.026, 7, { tone: 1.1 });
    for (const s of [-1, 1]) f.sweep('iron', ring(0.075, 12).map(([a, b]) => [at(w - 0.13) + a, 1.03 + b, s * (thick / 2 + 0.022)]), 0.018, 0.018, [0, 0, 1], { closed: true, back: true, tone: 1.4 });
  });
}
