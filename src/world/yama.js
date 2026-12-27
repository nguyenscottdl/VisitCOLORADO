// How a house in the snow country is put together: cedar boards, plaster between dark timbers, ribbed tin, sliding windows and doors, ridged metal roofs, stove pipes, hoods and curtains, and the mountain hut made of them

import { STATES } from './forge.js';
import { PANES } from './fronts.js';
import { core, dab, drift, firewood, roofSnow } from './works.js';
import { box, cane, PAINT, paperLamp, tiled } from './street.js';
import { write } from './kanji.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
// snow laid on by hand where the settled snow would be too thin to hold together
const WHITE = [1, 1, 1];
const mix = (a, b, t) => a + (b - a) * t;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
export const tint = (t, k) => (Array.isArray(t) ? t.map((v) => v * k) : t * k);
// anodised window frames, silver and bronze; cedar left to go grey; roofs painted red, blue, green, brown or left dark
export const ALU = [0.52, 0.58, 0.62];
export const BRONZE = [0.2, 0.155, 0.12];
export const GREY = [0.74, 0.76, 0.8];
export const LIME = [1.3, 1.26, 1.16];
export const ROOFS = { red: [0.5, 0.1, 0.07], blue: [0.09, 0.2, 0.42], green: [0.09, 0.27, 0.2], brown: [0.24, 0.13, 0.09], dark: [0.14, 0.16, 0.18] };
export const roofOf = (k) => Object.values(ROOFS)[((Math.floor(Math.abs(k)) % 5) + 5) % 5];

// a wall W wide under the line peak(u) cut into upright strips clear of its holes [x, w, y0, y1]: { a, b, y0, ya, yb }, from height from up to to
export function strips(W, peak, holes, { from = 0, to = Infinity, cuts = [] } = {}) {
  const at = [...new Set([-W / 2, 0, W / 2, ...cuts, ...holes.flatMap(([x, w]) => [x - w / 2, x + w / 2])])].filter((u) => u >= -W / 2 && u <= W / 2).sort((p, q) => p - q);
  const out = [];
  for (let i = 1; i < at.length; i++) {
    const [a, b] = [at[i - 1], at[i]];
    if (b - a < 0.004) continue;
    const mine = holes.filter(([x, w]) => Math.abs((a + b) / 2 - x) < w / 2).sort((p, q) => p[2] - q[2]);
    let y = from;
    for (const [, , y0, y1] of mine) {
      if (Math.min(y0, to) > y + 0.004) out.push({ a, b, y0: y, ya: Math.min(y0, to), yb: Math.min(y0, to) });
      y = Math.max(y, y1);
    }
    const [ya, yb] = [Math.max(y, Math.min(to, peak(a))), Math.max(y, Math.min(to, peak(b)))];
    if (Math.max(ya, yb) > y + 0.004) out.push({ a, b, y0: y, ya, yb });
  }
  return out;
}
// a smooth face over those strips, thick metres deep
export function faced(f, kind, W, peak, holes, { z = 0, thick = 0.03, tone = 1, ...o } = {}) {
  f.within([0, 0, z], FLAT, () => {
    for (const { a, b, y0, ya, yb } of strips(W, peak, holes, o)) f.slab(kind, [[a, y0], [b, y0], ...(yb > y0 ? [[b, yb]] : []), ...(ya > y0 ? [[a, ya]] : [])], thick, { tone, spread: 0 });
  });
}
// upright boards edge to edge, or some gone and snapped, up to top(u); batten: a strip over every joint
export function uprights(f, W, top, holes, { kind = 'wood', tone = GREY, wide = 0.18, from = 0, z = 0.012, gone = 0, snap = 0, vary = 0.16, batten = true, both = false } = {}) {
  const { r, jit } = f;
  const n = Math.max(1, Math.round(W / wide));
  const w = W / n;
  const cut = (u, y1) => {
    const out = [];
    let y = from;
    for (const [, , a, b] of holes.filter(([x, q]) => Math.abs(u - x) < q / 2 - 0.004).sort((p, q) => p[2] - q[2])) {
      if (a > y + 0.02 && !(snap && y > from)) out.push([y, Math.min(a, y1)]);
      y = Math.max(y, b);
    }
    // over an opening in a broken wall nothing is left to hold them
    if (y1 > y + 0.02 && !(snap && y > from)) out.push([y, y1]);
    return out.filter(([a, b]) => b > a + 0.02);
  };
  // boards narrow where an opening begins inside one
  const edges = [...new Set([...Array.from({ length: n + 1 }, (_, i) => -W / 2 + i * w), ...holes.flatMap(([x, q]) => [x - q / 2, x + q / 2])].map((u) => Number(u.toFixed(4))))].filter((u) => u >= -W / 2 - 1e-6 && u <= W / 2 + 1e-6).sort((a, b) => a - b);
  for (let i = 1; i < edges.length; i++) {
    const [a, b] = [edges[i - 1], edges[i]];
    if (b - a < 0.006 || r() < gone) continue;
    const u = (a + b) / 2;
    const t = tint(tone, 1 + jit(vary));
    const whole = top(u);
    for (const [y0, y1] of cut(u, whole)) {
      const broken = snap && y1 === whole && r() < snap;
      f.plank(kind, [u, y0, z], [u + jit(broken ? 0.02 : 0), y1, z], b - a - 0.003, 0.022, { n: [0, 0, 1], face: !both, bevel: 0.003, tone: t, snapA: 0, snapB: broken ? 0.35 : 0 });
    }
    if (batten && i < edges.length - 1 && (i % 2 || !snap)) for (const [y0, y1] of cut(b, Math.min(whole, top(b)))) if (cut(b - 0.02, y1).length && cut(b + 0.02, y1).length) f.plank(kind, [b, y0, z + 0.017], [b, y1, z + 0.017], 0.034, 0.016, { n: [0, 0, 1], face: true, bevel: 0.003, tone: tint(t, 0.85), snapA: 0, snapB: 0 });
  }
}
// dark timbers over a plastered wall: posts at its corners, beside every opening and between, rails across, and up in a gable from h the short struts between its beams
export function timbers(f, W, h, holes, { from = 0, rails = [], rise = 0, tone = 1.15, kind = 'dark', every = 1.85, z = 0.022 } = {}) {
  const wants = [-W / 2 + 0.07, W / 2 - 0.07, ...holes.flatMap(([x, w]) => [x - w / 2 - 0.05, x + w / 2 + 0.05])].filter((u) => Math.abs(u) <= W / 2 - 0.06).sort((a, b) => a - b);
  const posts = wants.filter((u, i) => !i || u - wants[i - 1] > 0.16);
  for (let i = posts.length - 1; i > 0; i--) {
    const n = Math.ceil((posts[i] - posts[i - 1]) / every);
    for (let k = n - 1; k > 0; k--) posts.splice(i, 0, mix(posts[i - 1], posts[i], k / n));
  }
  const post = (u, y0, y1, w = 0.115) => {
    let y = y0;
    for (const [, , a, b] of [...holes.filter(([x, q]) => Math.abs(u - x) < q / 2 + 0.01).sort((p, q) => p[2] - q[2]), [0, 0, y1, y1]]) {
      if (Math.min(a, y1) > y + 0.05) f.plank(kind, [u, y, z], [u, Math.min(a, y1), z], w, 0.05, { n: [0, 0, 1], face: true, bevel: 0.008, tone });
      y = Math.max(y, b);
    }
  };
  const rail = (y, w, a = -W / 2, b = W / 2) => {
    let u = a;
    for (const [x, q] of [...holes.filter(([, , y0, y1]) => y > y0 - w / 2 && y < y1 + w / 2).sort((p, q) => p[0] - q[0]), [b, 0]]) {
      if (x - q / 2 > u + 0.05) f.plank(kind, [u, y, z + 0.004], [x - q / 2, y, z + 0.004], w, 0.055, { n: [0, 0, 1], face: true, bevel: 0.008, tone });
      u = Math.max(u, x + q / 2);
    }
  };
  for (const u of posts) post(u, from, h);
  for (const y of rails) rail(y, 0.11);
  if (!rise) return;
  // beams laid one over another on struts, each shorter than the one below
  const half = (y) => (W / 2) * (1 - (y - h) / rise);
  const n0 = Math.max(2, Math.round(rise / 0.62));
  const levels = Array.from({ length: n0 }, (_, i) => h + (i * rise * 0.86) / n0);
  levels.forEach((y, i) => {
    rail(y, i ? 0.13 : 0.2, -half(y) + 0.02, half(y) - 0.02);
    const up = levels[i + 1] ?? h + rise * 0.94;
    const n = Math.max(1, Math.round((2 * half(up)) / 0.62));
    for (let k = 0; k <= n; k++) { const u = n === 1 ? 0 : mix(-half(up) + 0.12, half(up) - 0.12, k / n); post(u, y, up, 0.095); if (n === 1) break; }
  });
}
// ribbed tin sheets
export function tin(f, W, peak, holes, { tone = [0.4, 0.5, 0.56], kind = 'hull', rib = 0.17, z = 0.005, ...o } = {}) {
  const line = [[0, 1], [0.42, 1], [0.52, 0], [0.9, 0]];
  for (const { a, b, y0, ya, yb } of strips(W, peak, holes, o)) {
    const m = Math.max(1, Math.round((b - a) / rib));
    f.sheet(kind, (u, v) => {
      const k = Math.min(m * 4, Math.round(u * m * 4));
      const [q, up] = k === m * 4 ? [0, 1] : line[k % 4];
      const t = (Math.floor(k / 4) + q) / m;
      return [mix(a, b, t), mix(y0, mix(ya, yb, t), v), z + 0.022 * up];
    }, m * 4, 2, { flip: true, w: b - a, d: Math.max(ya, yb) - y0, tone, spread: 0, shade: (_, v) => 0.72 + 0.28 * Math.min(1, v * 2.4 + y0) });
  }
}
// a concrete footing round a house w × d, broken where its doors are [x, wide]
export function base(f, w, d, ways = [], high = 0.24) {
  const [X, Z] = [w / 2 + 0.03, d / 2 + 0.03];
  const o = { bevel: 0.02, tone: 1.15 };
  let u = -X;
  for (const [x, q] of [...ways, [X, 0]]) (x - q / 2 > u + 0.03 && box(f, 'concrete', [u, x - q / 2], [-0.4, high], [Z - 0.2, Z], o), (u = x + q / 2));
  for (const [x, q] of ways) box(f, 'concrete', [x - q / 2 - 0.02, x + q / 2 + 0.02], [-0.4, 0.02], [Z - 0.3, Z + 0.02], o);
  box(f, 'concrete', [-X, X], [-0.4, high], [-Z, -Z + 0.2], o);
  for (const k of [-1, 1]) box(f, 'concrete', [k * X, k * (X - 0.2)], [-0.4, high], [-Z + 0.2, Z - 0.2], o);
}

// a hood of painted tin over an opening, w wide and out metres deep, its back edge at y, on two brackets
export function hood(f, [x, y, z], w, out = 0.5, { tone = ROOFS.dark, snow = 1, bracket = true, ice = true } = {}) {
  f.within([x, y, z], FLAT, () => {
    const drop = out * 0.36;
    f.plank('hull', [-w / 2, -drop / 2 + 0.012, out / 2], [w / 2, -drop / 2 + 0.012, out / 2], Math.hypot(out, drop) + 0.04, 0.03, { n: [0, 1, 0.36], bevel: 0.006, tone });
    f.plank('dark', [-w / 2 + 0.03, -drop / 2 - 0.03, out / 2 - 0.02], [w / 2 - 0.03, -drop / 2 - 0.03, out / 2 - 0.02], out - 0.03, 0.03, { n: [0, 1, 0.36], bevel: 0.004, tone: 1.1 });
    if (bracket) for (const k of w > 2.4 ? [-1, 0, 1] : [-1, 1]) {
      f.plank('dark', [k * (w / 2 - 0.1), -0.06, 0], [k * (w / 2 - 0.1), -drop - 0.02, out - 0.06], 0.05, 0.06, { n: [1, 0, 0], tone: 1.2 });
      f.plank('dark', [k * (w / 2 - 0.1), -0.42, 0.01], [k * (w / 2 - 0.1), -drop + 0.0, out * 0.7], 0.045, 0.05, { n: [1, 0, 0], tone: 1.2 });
    }
    f.within([0, -drop / 2 + 0.03, out / 2], [0.345, 0, 0], () => f.mantle(FLAT, w, out, 0.2 * snow, FLAT, { nu: Math.max(8, Math.round(w / 0.2)), nv: 6, sharp: 4, over: -0.02, tone: WHITE }));
    if (ice && snow > 0.5) f.icicles([-w / 2 + 0.05, -drop - 0.01, out + 0.01], [w / 2 - 0.05, -drop - 0.01, out + 0.01], Math.round(w * 3.4), 0.3);
  });
}

// a sliding window with its middle at p in a wall turned by ry: a frame, two panes one before the other, a slatted paper screen glowing behind them when lit, a tin hood; shutters: the box its rain doors slide into; unlit and low down it may be boarded against the snow
export function windowed(f, p, ry, w, h, { lit = true, state = 'normal', shutters = false, bars = [2, 2], kind = 'wood', tone = null, colour = 'window', glass = true, paper = lit && kind !== 'steel' && w < 2.2, boarded = null, hooded = true } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const wreck = state === 'destroyed';
  const [K, T] = kind === 'char' ? ['char', 0.8] : kind === 'wood' ? ['dark', 1.35] : ['hull', Array.isArray(tone) ? tone : kind === 'steel' ? tint(ALU, 0.8) : ALU];
  f.within(p, [0, ry, 0], () => {
    if (glass) f.within([0, 0, -0.07], FLAT, () => f.pane(lit ? colour : 'dead', [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]));
    const o = { n: [0, 0, 1], tone: T, bevel: 0.005 };
    // the thin strips the paper is glued to
    if (paper && glass && !wreck) {
      const [nx, ny] = [Math.max(3, Math.round(w / 0.24)), Math.max(3, Math.round(h / 0.27))];
      for (let i = 1; i < nx; i++) f.plank('wood', [-w / 2 + (i * w) / nx, -h / 2, -0.06], [-w / 2 + (i * w) / nx, h / 2, -0.06], i * 2 === nx ? 0.04 : 0.013, 0.012, { n: [0, 0, 1], face: true, bevel: 0.002, tone: 0.95 });
      for (let i = 1; i < ny; i++) f.plank('wood', [-w / 2, -h / 2 + (i * h) / ny, -0.058], [w / 2, -h / 2 + (i * h) / ny, -0.058], 0.013, 0.012, { n: [0, 0, 1], face: true, bevel: 0.002, tone: 0.95 });
    }
    for (const k of [-1, 1]) {
      f.plank(K, [k * (w / 2 + 0.02), -h / 2 - 0.045, 0], [k * (w / 2 + 0.02), h / 2 + 0.045, 0], 0.075, 0.17, o);
      f.plank(K, [-w / 2, k * (h / 2 + 0.015), 0], [w / 2, k * (h / 2 + 0.015), 0], 0.065, 0.17, o);
    }
    // the panes' own frames, half the width each and one behind the other
    const n = Math.max(2, Math.min(4, bars[0]));
    const s = w / n;
    for (let i = 0; i < n; i++) {
      if (wreck && r() < 0.5) continue;
      const z = i % 2 ? 0.022 : -0.02;
      const [a, b] = [-w / 2 + i * s - (i ? 0.02 : 0), -w / 2 + (i + 1) * s + (i < n - 1 ? 0.02 : 0)];
      const tilt = wreck ? jit(0.12) : 0;
      f.within([(a + b) / 2, 0, z], [0, 0, tilt], () => {
        const W = b - a;
        for (const k of [-1, 1]) (f.plank(K, [k * (W / 2 - 0.018), -h / 2, 0], [k * (W / 2 - 0.018), h / 2, 0], 0.036, 0.03, o), f.plank(K, [-W / 2 + 0.03, k * (h / 2 - 0.022), 0], [W / 2 - 0.03, k * (h / 2 - 0.022), 0], 0.044, 0.03, o));
        if (h > 0.95 || bars[1] > 2) f.plank(K, [-W / 2 + 0.03, -h * 0.12, 0], [W / 2 - 0.03, -h * 0.12, 0], 0.034, 0.026, o);
      });
    }
    f.plank(K, [-w / 2 - 0.08, -h / 2 - 0.065, 0.06], [w / 2 + 0.08, -h / 2 - 0.065, 0.06], 0.2, 0.035, { ...o, n: [0, 1, 0.2] });
    f.mantle([0, -h / 2 - 0.045, 0.09], w + 0.1, 0.16, 0.1 * S.snow, FLAT, { nu: 9, nv: 5, sharp: 3.5, over: 0.012 });
    if (hooded && !wreck) hood(f, [0, h / 2 + 0.2, 0.02], w + 0.3, 0.3, { tone: kind === 'char' ? 0.1 : [0.2, 0.17, 0.15], snow: S.snow, ice: S.snow > 1 });
    if (wreck) for (let i = 0; i < 2; i++) f.plank('wood', [-w / 2 - 0.15, jit(h * 0.3), 0.13], [w / 2 + 0.15, jit(h * 0.3), 0.13], 0.17, 0.025, { n: [0, 0, 1], snap: 0.4, tone: GREY });
    if (shutters && !wreck) {
      const side = r() < 0.5 ? -1 : 1;
      const W = w * 0.52;
      f.within([side * (w / 2 + 0.06 + W / 2), 0, 0.03], FLAT, () => {
        box(f, 'dark', [-W / 2, W / 2], [-h / 2 - 0.05, h / 2 + 0.05], [-0.03, 0.06], { tone: 1.05 });
        const m = Math.max(3, Math.round(W / 0.11));
        for (let i = 0; i < m; i++) f.plank('wood', [-W / 2 + ((i + 0.5) * W) / m, -h / 2 - 0.05, 0.068], [-W / 2 + ((i + 0.5) * W) / m, h / 2 + 0.05, 0.068], W / m - 0.004, 0.014, { n: [0, 0, 1], face: true, bevel: 0.003, tone: tint(GREY, 0.7 + jit(0.1)) });
        for (const v of [-1, 1]) f.plank('dark', [-W / 2 - 0.02, v * (h / 2 + 0.03), 0.075], [W / 2 + 0.02, v * (h / 2 + 0.03), 0.075], 0.07, 0.04, { n: [0, 0, 1], tone: 1.2 });
      });
      // one of them left half drawn
      if (!lit && r() < 0.6) f.within([side * w * 0.24, 0, 0.05], FLAT, () => { for (let i = 0; i < 5; i++) f.plank('wood', [-w * 0.24 + (i + 0.5) * w * 0.096, -h / 2 + 0.01, 0], [-w * 0.24 + (i + 0.5) * w * 0.096, h / 2 - 0.01, 0], w * 0.096 - 0.004, 0.02, { n: [0, 0, 1], bevel: 0.003, tone: tint(GREY, 0.8 + jit(0.1)) }); });
    }
    if (boarded ?? (!lit && !wreck && !shutters && p[1] < 2.4 && S.snow > 0.8 && r() < 0.5)) snowBoards(f, w, h, p[1]);
  });
}
// planks slid between posts before a window, its sill low metres over the ground, to keep the snow off its glass
export function snowBoards(f, w, h, low) {
  const { jit } = f;
  for (const k of [-1, 1]) f.plank('dark', [k * (w / 2 + 0.14), -low - 0.1, 0.2], [k * (w / 2 + 0.14), h * 0.34, 0.17], 0.08, 0.07, { n: [0, 0, 1], tone: 1.3 });
  const n = Math.round((h * 0.72 + Math.min(0.5, low - h / 2)) / 0.19);
  for (let i = 0; i < n; i++) f.plank('wood', [-w / 2 - 0.24 + jit(0.03), h * 0.26 - i * 0.19, 0.225], [w / 2 + 0.24 + jit(0.03), h * 0.26 - i * 0.19 + jit(0.012), 0.225], 0.145, 0.024, { n: [0, 0, 1], tone: tint(GREY, 0.95 + jit(0.14)) });
}

// one sliding door leaf w × h, its hinge edge at x 0 and its foot at 0, seen from both sides: a frame, close slats over clouded glass, a board below and a hollow to pull it by
export function slider(f, w, h, { wood = 'leafwood', glass = 'puddle', tone = 1, slats = Math.round(w / 0.075), low = 0.3 } = {}) {
  const o = { n: [0, 0, 1], bevel: 0.005 };
  for (const x of [0.04, w - 0.04]) f.plank(wood, [x, 0, 0], [x, h, 0], 0.08, 0.044, { ...o, tone });
  for (const [y, t] of [[0.07, 0.14], [low * h, 0.075], [0.66 * h, 0.05], [h - 0.045, 0.09]]) f.plank(wood, [0.07, y, 0], [w - 0.07, y, 0], t, 0.042, { ...o, tone: tint(tone, 0.95) });
  f.block(glass, [w / 2, (low * h + h) / 2, 0], [w - 0.13, h * (1 - low) - 0.06, 0.007], FLAT, { bevel: 0.001, tone: [15, 14, 12] });
  f.block(wood, [w / 2, (0.12 + low * h) / 2, 0], [w - 0.13, low * h - 0.12, 0.018], FLAT, { bevel: 0.002, tone: tint(tone, 0.8) });
  for (let i = 1; i < slats; i++) for (const k of [-1, 1]) f.plank(wood, [0.07 + (i * (w - 0.14)) / slats, low * h + 0.03, k * 0.012], [0.07 + (i * (w - 0.14)) / slats, h - 0.08, k * 0.012], 0.017, 0.016, { ...o, n: [0, 0, k], face: true, bevel: 0.002, tone: tint(tone, 0.9) });
  for (const k of [-1, 1]) {
    f.block('iron', [w - 0.04, 0.48 * h, k * 0.0225], [0.038, 0.13, 0.006], FLAT, { bevel: 0.002, tone: 1.4 });
    f.block('void', [w - 0.04, 0.48 * h, k * 0.0258], [0.02, 0.1, 0.002], FLAT, { bevel: 0.001 });
  }
}
// a flush steel door leaf with a small wired pane
export function flush(f, w, h, { metal = 'steel', tone = 1.1 } = {}) {
  f.block(metal, [w / 2, h / 2, 0], [w, h, 0.05], FLAT, { bevel: 0.006, tone });
  for (const k of [-1, 1]) {
    f.block('iron', [w * 0.5, h * 0.76, k * 0.022], [0.3, 0.42, 0.02], FLAT, { bevel: 0.006, tone: 1.6 });
    f.block('puddle', [w * 0.5, h * 0.76, k * 0.034], [0.22, 0.34, 0.004], FLAT, { bevel: 0.001, tone: 6 });
    f.block('steel', [w - 0.09, 1.0, k * 0.03], [0.05, 0.2, 0.012], FLAT, { bevel: 0.004, tone: 1.8 });
    f.tube('steel', [[w - 0.09, 1.03, k * 0.03], [w - 0.09, 1.03, k * 0.08], [w - 0.21, 1.03, k * 0.08]], 0.011, 7, { tone: 2 });
    f.block('steel', [w / 2, 0.13, k * 0.027], [w - 0.06, 0.2, 0.006], FLAT, { bevel: 0.002, tone: 1.7 });
  }
}

// a doorway at p (its foot) in a wall turned by ry with the door that shuts it; leaf: of what the one that moves is, drawn apart in colour paint, over a dim passage unless shallow; in a wreck it stands askew, lies in the snow or is gone
export function door(f, p, ry, w, h, state = 'normal', { ajar = null, kind = 'wood', tone = 1.2, leaf: swings = null, paint = 1, shallow = false, right = false, left = null, step = true, dry = false } = {}) {
  const S = STATES[state];
  const wreck = state === 'destroyed' && !swings;
  const rest = !wreck ? 'hung' : left ?? ['hung', 'hung', 'fallen', 'gone'][Math.floor(4 * f.r())];
  const open = ajar ?? (wreck ? 0.3 + 0.5 * f.r() : 0);
  const steel = kind === 'steel';
  const [K, T] = steel ? ['steel', tone] : ['dark', 1.35];
  f.within(p, [0, ry, 0], () => {
    if (swings) {
      // it slides within the wall, behind the frame and before the passage
      f.mark('door', [0, 0.012, steel ? 0 : -0.115], { leaf: swings, w, h, tone: paint, right });
      if (!shallow) {
        const o = { bevel: 0.002, tone: 0.75 };
        for (const k of [-1, 1]) f.block('lining', [k * (w / 2 + 0.03), h / 2, -0.64], [0.04, h + 0.1, 0.94], FLAT, o);
        for (const [y, t] of [[h + 0.03, 0.6], [-0.02, 1.1]]) f.block('lining', [0, y, -0.58], [w + 0.1, 0.04, 1.06], FLAT, { ...o, tone: t });
        f.block('lining', [0, h / 2, -1.09], [w + 0.1, h + 0.1, 0.05], FLAT, { ...o, tone: 0.5 });
      }
    }
    for (const k of [-1, 1]) f.plank(K, [k * (w / 2 + 0.05), -0.02, 0.01], [k * (w / 2 + 0.05), h + 0.02, 0.01], 0.11, 0.2, { n: [0, 0, 1], tone: T });
    f.plank(K, [-w / 2 - 0.16, h + 0.06, 0.015], [w / 2 + 0.16, h + 0.06, 0.015], 0.13, 0.22, { n: [0, 0, 1], tone: T });
    if (!dry) dab(f, [0, h + 0.13, 0.05], w + 0.3, 0.16, 0.07 * S.snow);
    // the groove it runs in and the step before it
    f.plank(K, [-w / 2, 0.0, 0.01], [w / 2, 0.0, 0.01], 0.18, 0.03, { n: [0, 1, 0], tone: T });
    if (step) f.block('stone', [0, -0.07, 0.3], [w + 0.3, 0.16, 0.42], FLAT, { wear: 0.02, bevel: 0.03, tone: 1.1 });
    if (swings) return;
    const leaf = () => (steel ? flush(f, w, h - 0.03, { tone: tint(tone, 1.05) }) : slider(f, w, h - 0.02, { wood: kind === 'char' ? 'char' : 'wood', tone: Array.isArray(tone) ? tone : [0.62, 0.5, 0.42] }));
    if (rest === 'gone') return;
    if (rest === 'fallen') f.within([-w * 0.2, 0.12, 0.5], [-1.45, 0.3, 0.1], leaf);
    else f.within([-w / 2 - open * w * 0.7, 0, wreck ? 0.1 : -0.02], [0, 0, { normal: 0, snowed: 0, crooked: -0.012, destroyed: -0.07 }[state]], leaf);
  });
}

// the timber and metal of a gable roof under its snow, in the ridge's frame: rafter tails, boards, painted sheets with standing seams, a cap along the ridge with the fin that splits the snow, and barge boards; open wherever hole(x, q) says; tiles: rows of tiles in its place
export function roofDeck(f, W, a, L, state = 'normal', { hole = () => false, sag = 0, clean = false, tone = ROOFS.dark, tiles = false, seam = 0.44 } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const dip = (x) => sag * Math.max(0, 1 - ((2 * x) / W) ** 2);
  for (const k of [-1, 1]) {
    const on = (x, q, up = 0) => [x, -q * Math.sin(a) - dip(x) * (1 - (q / L) * 0.4) + up * Math.cos(a), k * (q * Math.cos(a) + up * Math.sin(a))];
    const n = [0, Math.cos(a), k * Math.sin(a)];
    const m = Math.round(W / 0.55);
    // too far out over a hole for anything to hold on
    const lost = (x) => [-0.6, -0.3, 0, 0.6].every((v) => hole(x + v, 0.2 * k));
    for (let i = 0; i <= m; i++) {
      const x = -W / 2 + 0.12 + (i * (W - 0.24)) / m;
      const open = hole(x, L * 0.5 * k);
      if (open && (lost(x) || (clean && hole(x, 0.2 * k)))) continue;
      f.plank('dark', on(x, open ? 0 : L * 0.55, -0.12), on(x + jit(S.loose), open && r() < S.snap ? L * (0.4 + 0.3 * r()) : L + 0.02, -0.12), 0.075, 0.11, { n, snap: open ? 0.5 : 0, seg: 2, tone: 1.2 });
    }
    // boards in lengths, left out over a hole
    const step = 0.42;
    for (let q = step / 2; q < L; q += step) {
      const c = Math.max(2, Math.round(W / 2.2));
      for (let i = 0; i < c; i++) {
        const [x0, x1] = [-W / 2 + (i * W) / c, -W / 2 + ((i + 1) * W) / c];
        if (hole((x0 + x1) / 2, q * k)) {
          if (!clean && r() < 0.25 && !lost((x0 + x1) / 2)) f.plank('dark', on(x0, q, -0.03), on(mix(x0, x1, 0.3 + 0.4 * r()), q + jit(0.2), -0.05), 0.2, 0.03, { n, snapB: 0.5 });
          continue;
        }
        f.plank('dark', on(x0, q, -0.03), on(x1, q, -0.03), Math.min(step, L - q + step / 2) + 0.02, 0.035, { n, bevel: 0.004, tone: 1.1 });
      }
    }
    if (!tiles) {
      const c = Math.max(2, Math.round(W / seam));
      const s = W / c;
      // how far a sheet runs between holes
      const runs = (x) => {
        const out = [];
        let from = null;
        for (let i = 0; i <= 14; i++) {
          const q = (i / 14) * (L + 0.07);
          const on2 = !hole(x, Math.min(L, q) * k);
          if (on2 && from === null) from = q;
          if ((!on2 || i === 14) && from !== null) (out.push([from, on2 ? q : q - (L + 0.07) / 28]), (from = null));
        }
        return out.filter(([p, q]) => q - p > 0.12);
      };
      for (let i = 0; i < c; i++) {
        const x = -W / 2 + (i + 0.5) * s;
        const old = S.gone > 0.05 && r() < 0.32;
        for (const [p, q] of runs(x)) f.plank(old ? 'rust' : 'hull', on(x, p, 0.006), on(x, q, 0.006), s, 0.018, { n, seg: sag ? 3 : 1, bevel: 0.002, snap: 0, tone: old ? 1 : tint(tone, 1 + jit(0.05)) });
      }
      for (let i = 0; i <= c; i++) for (const [p, q] of runs(Math.max(-W / 2 + 0.05, Math.min(W / 2 - 0.05, -W / 2 + i * s)))) f.plank('hull', on(-W / 2 + i * s, p, 0.03), on(-W / 2 + i * s, q, 0.03), 0.034, 0.05, { n, seg: sag ? 3 : 1, bevel: 0.008, snap: 0, tone: tint(tone, 0.92) });
    }
    // its barge boards, only as far as the roof beside them still stands
    for (const s of [-1, 1]) for (let from = null, i = 0; i <= 12; i++) {
      const q = -0.03 + (i / 12) * (L + 0.1);
      const gone = hole(s * (W / 2 - 0.2), Math.min(L, Math.max(0.02, q)) * k);
      if (!gone && from === null) from = q;
      if ((gone || i === 12) && from !== null) { if (q - from > 0.3) f.plank('dark', on((s * W) / 2, from, -0.05), on((s * W) / 2, q, -0.05), 0.05, 0.2, { n, seg: sag ? 3 : 1, tone: 1.15 }); from = null; }
    }
  }
  if (tiles) return tiled(f, W, a, L, { ridge: 0.13, lift: 0.0 });
  const cap = [];
  for (let i = 0; i <= 8; i++) { const x = -W / 2 + (i * W) / 8; if (!hole(x * 0.98, 0.05) || !hole(x * 0.98, -0.05)) cap.push([x, 0.05 - dip(x), 0]); else break; }
  for (let i = 1; i < cap.length; i++) {
    f.plank('hull', cap[i - 1], cap[i], 0.3, 0.07, { n: [0, 1, 0], bevel: 0.03, tone: tint(tone, 0.9) });
    f.plank('hull', add(cap[i - 1], [0, 0.1, 0]), add(cap[i], [0, 0.1, 0]), 0.05, 0.16, { n: [0, 1, 0], bevel: 0.015, tone: tint(tone, 0.9) });
  }
}

// what a stove smokes through: a steel pipe from its elbow in the wall up past the roof on brackets, a cap over its mouth, a block at its foot; broad: a square stack of concrete blocks; from y0 to y1
export function chimney(f, x, z, y0, y1, w, state = 'normal', way = 0, eaves = Infinity) {
  const S = STATES[state];
  const { jit } = f;
  const H = state === 'destroyed' ? (y1 - y0) * 0.62 : y1 - y0;
  f.within([x, y0, z], [jit(S.lean * 0.2), 0, jit(S.lean * 0.2)], () => {
    if (w > 0.95) {
      for (let y = 0; y < H - 0.01; y += 0.4) {
        const s = Math.min(0.4, H - y);
        box(f, 'concrete', [-w / 2, w / 2], [y + 0.004, y + s - 0.004], [-w / 2, w / 2], { tone: 1.25 + jit(0.12), bevel: 0.014 });
      }
      f.fine(() => { for (let y = 0.2; y < H; y += 0.2) for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) f.plank('concrete', [a * (w / 2 + 0.001) - (b ? w / 2 - 0.02 : 0), y, b * (w / 2 + 0.001) - (a ? w / 2 - 0.02 : 0)], [a * (w / 2 + 0.001) + (b ? w / 2 - 0.02 : 0), y, b * (w / 2 + 0.001) + (a ? w / 2 - 0.02 : 0)], 0.012, 0.004, { n: [a, 0, b], face: true, tone: 0.55, bevel: 0.001 }); });
      for (let y = 1; y < H - 0.6; y += 0.36) f.tube('iron', [[-0.16, y, w / 2 + 0.005], [-0.16, y, w / 2 + 0.12], [0.16, y, w / 2 + 0.12], [0.16, y, w / 2 + 0.005]], 0.011, 5, { tone: 1.4 });
      f.block('concrete', [0, H + 0.06, 0], [w + 0.16, 0.12, w + 0.16], FLAT, { bevel: 0.03, tone: 1.3 });
    } else {
      f.block('concrete', [0, 0.14, 0], [0.5, 0.5, 0.5], [0, jit(0.05), 0], { bevel: 0.03, tone: 1.2 });
      f.tube('hull', [[0, 0.36, 0], [0, 0.42, 0], [0, 0.46, 0], [0, H, 0]], [0.13, 0.13, 0.095, 0.095], 16, { tone: [0.62, 0.66, 0.68] });
      for (let y = 1.2; y < H - 0.3; y += 0.95) f.tube('hull', [[0, y - 0.03, 0], [0, y + 0.03, 0]], 0.107, 16, { tone: 0.42 });
      // the pipe that comes out of the wall, and the straps that hold it there
      const to = Math.sign(-x) || 1;
      f.tube('hull', [[to * 0.72, 1.66, 0], [0, 1.6, 0]], 0.08, 14, { tone: [0.62, 0.66, 0.68] });
      for (let y = 2.1; y < Math.min(eaves, H - 0.9); y += 1.3) f.plank('iron', [0, y, 0.0], [to * 0.72, y, 0], 0.05, 0.02, { n: [0, 1, 0], tone: 1.5 });
    }
    if (state === 'destroyed') return void dab(f, [0, H + 0.02, 0], w * 0.7, w * 0.7, 0.16);
    const m = w > 0.95 ? H + 0.12 : H;
    const q = w > 0.95 ? 0.17 : 0.095;
    f.tube('hull', [[0, m, 0], [0, m + 0.22, 0]], q, 14, { cap: false, tone: 0.5 });
    f.tube('void', [[0, m + 0.19, 0], [0, m + 0.2, 0]], q * 0.9, 14);
    for (let i = 0; i < 3; i++) f.tube('iron', [[q * Math.cos(i * 2.1), m + 0.1, q * Math.sin(i * 2.1)], [q * 1.1 * Math.cos(i * 2.1), m + 0.4, q * 1.1 * Math.sin(i * 2.1)]], 0.009, 5);
    f.tube('hull', [[0, m + 0.38, 0], [0, m + 0.41, 0], [0, m + 0.52, 0]], [q * 1.9, q * 1.95, 0.02], 16, { tone: 0.5 });
    if (way >= 0) f.mark('flue', [0, m + 0.5, 0], { door: way });
  });
}

// split curtains hung on a pole across a doorway, w wide and drop deep from the middle of their top edge, a word over them
export function noren(f, [x, y, z], w, drop = 0.7, { text = null, tone = [0.16, 0.2, 0.42], panels = Math.max(2, Math.round(w / 0.4)), ink = 0.95 } = {}) {
  const { r } = f;
  f.within([x, y, z], FLAT, () => {
    cane(f, [-w / 2 - 0.1, 0.0, 0], [w / 2 + 0.1, 0.0, 0], 0.016);
    const s = w / panels;
    const seed = r() * 9;
    const at = (q, v) => 0.03 * v * Math.sin(q * 11 + seed) + 0.012 * v * Math.sin(q * 29 + seed);
    for (let i = 0; i < panels; i++) f.sheet('linen', (u, v) => { const q = -w / 2 + (i + 0.02 + 0.96 * u) * s; return [q, 0.012 - v * drop, 0.018 + at(q, v)]; }, 6, 5, { w: s, d: drop, tone, spread: 0.02 });
    if (text) { const n = [...text].length; const q = Math.min(drop * 0.52, (w * 0.86) / n); [...text].forEach((c, i) => { const px = (i - (n - 1) / 2) * Math.min(w / n, q * 1.5); write(f, c, [px, -drop * 0.5, 0.03 + Math.max(0, at(px, 0.5)) + 0.014], q, { brush: true, tone: ink }); }); }
  });
}

// the tank of lamp oil beside a house: a white box on four legs, its gauge and its tap
export function oilTank(f, x, z, turn, y = 0) {
  f.within([x, y, z], [0, turn, 0], () => {
    const tone = [1.02, 1.04, 0.98];
    for (const a of [-0.38, 0.38]) for (const b of [-0.12, 0.12]) f.tube('hull', [[a, -0.2, b], [a, 0.72, b]], 0.022, 8, { tone: 0.6 });
    f.block('hull', [0, 1.08, 0], [1.1, 0.8, 0.36], FLAT, { bevel: 0.07, tone });
    for (const a of [-0.3, 0.3]) f.block('hull', [a, 1.08, 0], [0.03, 0.82, 0.38], FLAT, { bevel: 0.01, tone: 0.86 });
    f.tube('hull', [[0.35, 1.46, 0], [0.35, 1.54, 0], [0.35, 1.58, 0]], [0.05, 0.05, 0.03], 11, { tone: 0.5 });
    f.tube('hull', [[-0.42, 1.44, 0], [-0.42, 1.7, 0], [-0.42, 1.74, 0.06], [-0.42, 1.68, 0.08]], 0.014, 7, { tone: 0.5 });
    f.tube('copper', [[-0.2, 0.68, 0.1], [-0.2, 0.52, 0.1], [-0.2, 0.5, -0.1], [-0.2, 0.5, -0.34]], 0.012, 6);
    f.block('red', [-0.2, 0.6, 0.1], [0.05, 0.05, 0.06], FLAT, { bevel: 0.01, tone: 1.6 });
    write(f, '灯油', [0, 1.1, 0.184], 0.2, { tone: [0.6, 0.04, 0.03] });
    f.mantle([0, 1.48, 0], 1.06, 0.36, 0.2, FLAT, { nu: 12, nv: 7, sharp: 4, over: 0.02, tone: WHITE });
    drift(f, [0, -0.03, 0.1], 1.6, 1.1, 0.24);
  });
}
// two bottles of gas chained to the wall under their meter
export function gasBottles(f, x, z, turn, y = 0) {
  f.within([x, y, z], [0, turn, 0], () => {
    box(f, 'concrete', [-0.46, 0.46], [-0.2, 0.08], [0, 0.42], { bevel: 0.02, tone: 1.1 });
    for (const k of [-0.21, 0.21]) {
      f.tube('hull', [0.08, 0.12, 0.16, 1.08, 1.2, 1.24].map((v) => [k, v, 0.21]), [0.15, 0.17, 0.18, 0.18, 0.1, 0.05], 18, { tone: [0.62, 0.66, 0.64] });
      f.tube('hull', [[k, 1.2, 0.21], [k, 1.36, 0.21]], 0.1, 14, { cap: false, tone: 0.5 });
      f.tube('rubber', [[k, 1.3, 0.21], [k, 1.42, 0.14], [k * 0.4, 1.5, 0.05]], 0.012, 6);
      f.stone('snow', [k, 1.37, 0.21], [0.22, 0.1, 0.22], FLAT, { round: 1, n: 4, rough: 0.05 });
    }
    f.block('hull', [0, 1.56, 0.06], [0.24, 0.2, 0.14], FLAT, { bevel: 0.025, tone: 0.9 });
    f.tube('iron', [[-0.44, 0.86, 0.02], [-0.21, 0.86, 0.4], [0.21, 0.86, 0.4], [0.44, 0.86, 0.02]], 0.008, 5, { tone: 1.6 });
    drift(f, [0, -0.02, 0.4], 1.3, 0.8, 0.22);
  });
}
// the outside half of a heater on its bracket: a white case, a grille and the fan behind it
export function fanBox(f, x, z, turn, y = 0, hung = false) {
  f.within([x, y, z], [0, turn, 0], () => {
    for (const k of [-0.28, 0.28]) {
      if (!hung) box(f, 'concrete', [k - 0.06, k + 0.06], [-0.2, 0.3], [0.03, 0.36], { bevel: 0.01, tone: 1.1 });
      else for (const [a, b] of [[[k, 0.28, -0.14], [k, 0.28, 0.38]], [[k, 0.0, -0.12], [k, 0.26, 0.34]], [[k, 0.36, -0.12], [k, -0.04, -0.12]]]) f.plank('steel', a, b, 0.045, 0.03, { n: [1, 0, 0], tone: 1.3 });
    }
    f.block('hull', [0, 0.6, 0.2], [0.8, 0.58, 0.29], FLAT, { bevel: 0.025, tone: [1.05, 1.06, 1.0] });
    f.tube('void', [[-0.1, 0.6, 0.335], [-0.1, 0.6, 0.348]], 0.235, 26);
    for (let i = 0; i < 5; i++) f.within([-0.1, 0.6, 0.35], [0, 0, i * 1.257], () => f.plank('hull', [0.03, 0, 0], [0.21, 0.03, 0.002], 0.1, 0.004, { n: [0.2, 0.3, 1], tone: 0.3 }));
    f.fine(() => { for (const q of [0.06, 0.12, 0.18, 0.235]) f.tube('hull', Array.from({ length: 21 }, (_, i) => [-0.1 + q * Math.cos((i / 20) * TAU), 0.6 + q * Math.sin((i / 20) * TAU), 0.362]), 0.004, 4, { cap: false, tone: 0.9 }); for (let i = 0; i < 4; i++) f.plank('hull', [-0.1 - 0.235 * Math.cos(i * 0.785), 0.6 - 0.235 * Math.sin(i * 0.785), 0.36], [-0.1 + 0.235 * Math.cos(i * 0.785), 0.6 + 0.235 * Math.sin(i * 0.785), 0.36], 0.008, 0.004, { n: [0, 0, 1], tone: 0.9 }); });
    f.mantle([0, 0.89, 0.2], 0.78, 0.28, 0.2, FLAT, { nu: 9, nv: 6, sharp: 4, over: 0.02, tone: WHITE });
  });
}
// a snow shovel, its broad pan of tin on a cedar pole with a grip across its end, leaning at p against a wall behind it
export function shovel(f, [x, y, z], turn = 0) {
  f.within([x, y, z], [0, turn, 0], () => f.within(FLAT, [-0.2, 0, f.jit(0.05)], () => {
    f.tube('wood', [[0, 0.34, 0], [0, 1.4, 0]], 0.016, 8, { tone: 1.1 });
    f.tube('wood', [[-0.08, 1.4, 0], [0.08, 1.4, 0]], 0.016, 8, { tone: 1.1 });
    f.block('hull', [0, 0.2, 0], [0.4, 0.4, 0.012], FLAT, { bevel: 0.004, tone: [0.75, 0.1, 0.08] });
    for (const k of [-1, 1]) f.block('hull', [k * 0.2, 0.2, 0.03], [0.012, 0.4, 0.06], FLAT, { bevel: 0.003, tone: [0.75, 0.1, 0.08] });
  }));
}
// a sign over a shop, w × h, painted tin with its name; lit: a box of light
export function kanban(f, text, w, h, { tone = PAINT.white, ink = [0.06, 0.07, 0.3], lit = false, brush = false, small = null, deep = 0.1, stripe = null, size = 0.62 } = {}) {
  if (lit) {
    f.block('hull', [0, 0, -deep / 2 - 0.004], [w + 0.05, h + 0.05, deep], FLAT, { bevel: 0.012, tone: 0.8 });
    f.within([0, 0, 0.003], FLAT, () => f.pane(lit === true ? 'neonsign' : lit, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]));
  } else f.block('hull', [0, 0, -deep / 2], [w, h, deep], FLAT, { bevel: 0.012, tone });
  if (stripe) stripe.forEach((t, i) => f.within([0, -h / 2 + (0.08 + 0.1 * i) * h, 0.006], FLAT, () => f.slab('hull', [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.075], [-w / 2, h * 0.075]], 0.003, { tone: t, spread: 0 })));
  write(f, text, [0, small ? h * 0.13 : stripe ? h * 0.1 : 0, 0.009], h * (small ? size * 0.8 : size), { brush, tone: ink, room: w * 0.9 });
  if (small) write(f, small, [0, -h * 0.31, 0.009], h * 0.17, { tone: ink, room: w * 0.9 });
}
// a tall sign standing out from a wall at p, read down from both sides; its own +z is the wall's
export function blade(f, [x, y, z], text, { w = 0.46, h = [...text].length * 0.42 + 0.2, tone = PAINT.white, ink = [0.62, 0.04, 0.03], lit = false } = {}) {
  f.within([x, y, z + 0.14 + w / 2], [0, Math.PI / 2, 0], () => {
    f.block('hull', [0, 0, 0], [w, h, 0.12], FLAT, { bevel: 0.012, tone: lit ? 0.7 : tone });
    for (const k of [0, 1]) f.within([0, 0, 0], [0, k * Math.PI, 0], () => {
      if (lit) f.within([0, 0, 0.0635], FLAT, () => f.pane(lit === true ? 'neonsign' : lit, [[-w / 2 + 0.03, -h / 2 + 0.03], [w / 2 - 0.03, -h / 2 + 0.03], [w / 2 - 0.03, h / 2 - 0.03], [-w / 2 + 0.03, h / 2 - 0.03]]));
      write(f, text, [0, 0, 0.069], Math.min(w * 0.8, ((h - 0.12) / [...text].length) * 0.95), { down: true, tone: ink });
    });
    for (const v of [-0.36, 0.36]) f.tube('iron', [[w / 2, v * h, 0], [w / 2 + 0.16, v * h, 0]], 0.018, 7, { tone: 1.5 });
    dab(f, [0, h / 2 + 0.002, 0], w, 0.13, 0.1);
  });
}

// a hut in the mountains, its door facing its own +z: thick boards let in between posts on a stone foot, thin battens over them, a steep metal roof under deep snow, a stove pipe, a lamp by the door; ruined, one corner has fallen in
// way below 0: nobody can open it; open: a shell you can walk into, its door slid aside; panes: where its windows are along the front, the back and the left
export function cabin(f, x, z, turn, state = 'normal', { w = 5.2, d = 4.2, h = 2.5, rise = 1.75, open = false, lit = state !== 'destroyed' && !open, stack = true, flue = true, door: way = open ? -1 : 0, paint = 1, rest = null, roof = null, panes = PANES.cabin } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const wreck = state === 'destroyed';
  // a ruin with no door left in it, that you can walk into
  const walked = wreck && rest && rest !== 'hung';
  const step = 0.25;
  const a = Math.atan2(rise, d / 2);
  // charred cedar, cedar gone grey, or oiled brown
  const char = [[0.95, 0.88, 0.84], [1.5, 1.5, 1.5], [1.55, 1.2, 0.95]][((Math.floor(Math.abs(x * 3.7 + z * 5.9)) % 3) + 3) % 3];
  const metal = roof ?? roofOf(x * 7.3 + z * 3.1 + 11);
  // how high the walls still stand at a point: they fall away to the ruined front right corner
  const reach = (y) => (wreck ? Math.max(0, (y / (h + rise) - 0.12) * 4.6) : 0);
  f.within([x, 0, z], [0, turn, 0], () => {
    f.within(FLAT, [jit(S.lean * 0.12), 0, S.lean * 0.16 * (r() < 0.5 ? 1 : -1)], () => {
      const [X, Z] = [w / 2, d / 2];
      const shade = 0.75 + 0.35 * r();
      // only a ruin's boards have come loose
      const slack = wreck ? S.loose : 0.004;
      const plank = (p, q, n, snapped = false) => f.plank('wood', p, q, step + 0.014, 0.07, { n, seg: S.sag > 0.1 ? 2 : 1, bow: S.sag * 0.05, bevel: 0.01, tone: tint(char, shade * (0.62 + jit(0.12))), snapB: snapped ? 0.4 : 0, snapA: 0 });
      // a wall's boards between openings [from, to, low, high]
      const spans = (s, e, holes, y) => {
        let out = [[s, e]];
        for (const [h0, h1, y0, y1] of holes) if (y > y0 && y < y1) out = out.flatMap(([p, q]) => (h1 <= p || h0 >= q ? [[p, q]] : [[p, h0], [h1, q]].filter(([m, n]) => n - m > 0.1)));
        return out;
      };
      const front = [[...(walked || open ? [0.45, 1.75] : [0.55, 1.65]), 0, 2.18], ...panes.front.map((v) => [v - 0.55, v + 0.55, 0.98, 1.82])];
      const back = panes.back.map((v) => [v - 0.6, v + 0.6, 0.98, 1.82]);
      const left = panes.left.map((v) => [v - 0.6, v + 0.6, 1.02, 1.76]);
      for (let c = 0; c * step < h - 0.01; c++) {
        const y = step / 2 + c * step;
        for (const k of [1, -1])
          for (const [s, e0] of spans(-X, X, k > 0 ? front : back, y)) {
            const e = k > 0 && wreck ? Math.min(e0, X - reach(y) + jit(0.3)) : e0;
            if (e - s > 0.12 && (!wreck || r() > S.gone * 0.15)) plank([s, y, k * Z + jit(slack * 0.6)], [e, y + jit(slack), k * Z + jit(slack)], [0, 0, k], e < e0 - 0.05);
          }
        for (const k of [1, -1])
          for (const [s, e0] of spans(-Z, Z, k < 0 ? left : [], y)) {
            const e = k > 0 && wreck ? Math.min(e0, Z - reach(y) + jit(0.3)) : e0;
            if (e - s > 0.12) plank([k * X + jit(slack * 0.6), y, s], [k * X + jit(slack), y + jit(slack), e], [k, 0, 0], e < e0 - 0.05);
          }
      }
      for (const k of [-1, 1]) {
        if (wreck && k > 0) continue;
        for (let y = h + step / 2; y < h + rise - 0.05; y += step) { const t = Math.max(0.12, Z * (1 - (y - step / 2 - h) / rise)); plank([k * X, y, -t], [k * X, y, t], [k, 0, 0]); }
      }
      // posts at the corners and beside every opening, thin battens between, the foot of stones and the beam the roof sits on
      const stands = (px, pz) => (wreck && px > 0 && pz > 0 ? Math.max(0.4, h - reach(h) * 0.9 + 1.2 * Math.max(0, X - px)) : h);
      const post = (px, pz, n, t = 0.13, thick = 0.13) => { const e = Math.min(h, stands(px, pz)); f.plank('dark', [px, -0.12, pz], [px + jit(S.loose), e, pz], t, thick, { n, tone: 1.3, snapB: e < h - 0.05 ? 0.4 : 0 }); };
      for (const s of [-1, 1]) for (const k of [-1, 1]) post(s * X, k * Z, [0, 0, 1], 0.17, 0.17);
      for (const [k, holes] of [[1, front], [-1, back]]) {
        for (const [p, q] of holes) for (const u of [p - 0.055, q + 0.055]) post(u, k * Z, [0, 0, 1]);
        for (let u = -X + 0.45; u < X - 0.2; u += 0.45) if (!holes.some(([p, q]) => u > p - 0.12 && u < q + 0.12) && !(wreck && u > 0 && k > 0)) f.plank('dark', [u, 0.02, k * (Z + 0.045)], [u, h, k * (Z + 0.045)], 0.045, 0.025, { n: [0, 0, k], tone: 1.05, bevel: 0.004 });
      }
      for (const [k, holes] of [[1, []], [-1, left]]) {
        for (const [p, q] of holes) for (const u of [p - 0.055, q + 0.055]) post(k * X, u, [1, 0, 0]);
        for (let u = -Z + 0.42; u < Z - 0.2; u += 0.42) if (!holes.some(([p, q]) => u > p - 0.12 && u < q + 0.12) && !(wreck && k > 0)) f.plank('dark', [k * (X + 0.045), 0.02, u], [k * (X + 0.045), h + rise * (1 - Math.abs(u) / Z) - 0.06, u], 0.045, 0.025, { n: [k, 0, 0], tone: 1.05, bevel: 0.004 });
      }
      for (const k of [-1, 1]) f.plank('dark', [-X - 0.3, h - 0.02, k * Z], [wreck && k > 0 ? 0.3 : X + 0.3, h - 0.02, k * Z], 0.17, 0.17, { n: [0, 0, 1], tone: 1.25, snapB: wreck && k > 0 ? 0.4 : 0 });
      for (const k of [-1, 1]) if (!wreck || k < 0) f.plank('dark', [k * X, h, -Z - 0.1], [k * X, h, Z + 0.1], 0.19, 0.17, { n: [1, 0, 0], tone: 1.25 });
      const stone = (px, pz, l) => f.stone('rock', [px, -0.02, pz], [l, 0.34, 0.34], [0, jit(0.4), 0], { n: 3, round: 0.45, rough: 0.12, tone: 1.1 + jit(0.3) });
      for (const k of [-1, 1]) { for (let u = -X; u <= X + 0.01; u += w / 11) if (k < 0 || Math.abs(u - 1.1) > 0.7) stone(u, k * Z, 0.5); for (let u = -Z + 0.35; u < Z; u += d / 9) stone(k * X, u, 0.42); }

      if (wreck || open) f.block('dark', [0, 0.04, 0], [w - 0.1, 0.12, d - 0.1], FLAT, { tone: 0.6 });
      else core(f, 'void', [0, 0.05, 0], [w - 0.24, h, d - 0.24], way < 0 ? [] : [[1.1, 1.02, 2.12]]);
      const colour = `window${way || ''}`;
      const o = { state, colour, glass: !wreck };
      if (way < 0) lit = false;
      for (const v of panes.front) windowed(f, [v, 1.4, Z + 0.03], 0, 1.0, 0.76, { ...o, lit, shutters: v < 0 });
      for (const v of panes.back) windowed(f, [-v, 1.4, -Z - 0.03], Math.PI, 1.1, 0.76, { ...o, lit });
      for (const v of panes.left) windowed(f, [-X - 0.03, 1.4, v], -Math.PI / 2, 1.1, 0.66, { ...o, lit: lit && r() < 0.5 });
      if (lit) for (const v of panes.front) f.mark('window', [v, 1, Z + 0.85], { colour: 'window', door: way });
      if (!open) door(f, [1.1, 0.08, Z + 0.06], 0, walked ? 1.24 : 0.96, 2.0, state, wreck || way < 0 ? { left: rest } : { leaf: 'wood', paint });
      else {
        // its frame, and the door slid along the wall inside
        for (const k of [-1, 1]) f.plank('dark', [1.1 + k * 0.69, 0.06, Z + 0.04], [1.1 + k * 0.69, 2.1, Z + 0.04], 0.13, 0.2, { n: [0, 0, 1], tone: 1.3 });
        f.plank('dark', [0.45, 2.16, Z + 0.05], [1.75, 2.13, Z + 0.05], 0.15, 0.22, { n: [0, 0, 1], tone: 1.3 });
        f.within([-0.54, 0.1, Z - 0.11], FLAT, () => slider(f, 0.92, 1.96, { wood: 'wood', tone: [0.62, 0.5, 0.42] }));
        for (const y of [0.1, 2.08]) f.plank('dark', [-0.6, y, Z - 0.11], [1.78, y, Z - 0.11], 0.09, 0.05, { n: [0, 1, 0], tone: 1.2, bevel: 0.006 });
      }
      // a paper lamp under the eaves when somebody is home, a shovel by the door
      if (!open && !wreck) {
        if (lit && way >= 0) paperLamp(f, [1.86, 2.24, Z + 0.3], { r: 0.13, h: 0.34, text: null, red: way % 3 === 0, door: way });
        shovel(f, [0.28, 0, Z + 0.3]);
      }
      // the step: planks on two bearers
      for (const [i, v] of [[0, 0.02], [1, -0.1]]) for (let j = 0; j < 2; j++) f.plank('wood', [0.4 + jit(0.03), v, Z + 0.56 + i * 0.36 + j * 0.17], [1.8 + jit(0.03), v + jit(S.loose), Z + 0.56 + i * 0.36 + j * 0.17], 0.16, 0.05, { snap: S.snap * 0.4, tone: tint(GREY, 0.9) });
      dab(f, [1.1, 0.045, Z + 0.62], 1.3, 0.5, 0.05 * S.snow);
      // purlins, deck and snow
      const top = h + rise + 0.14;
      const L = (Z + 0.62) / Math.cos(a);
      const W = w + 1.05;
      const hole = wreck ? (px, q) => px > -0.4 + 0.5 * Math.sin(q * 2.2) && (q > -0.6 || px > 1) : () => false;
      f.within([0, top, 0], [0, 0, wreck ? -0.03 : 0], () => {
        for (const q of [0.12, L * 0.52]) for (const k of q < 0.2 ? [1] : [-1, 1]) if (!wreck || k < 0) f.plank('dark', [-W / 2 - 0.05, -q * Math.sin(a) - 0.25, k * q * Math.cos(a)], [wreck ? 0.6 : W / 2 + 0.05, -q * Math.sin(a) - 0.25, k * q * Math.cos(a)], 0.15, 0.15, { n: [0, 1, 0], tone: 1.25, snapB: wreck ? 0.4 : 0 });
        roofDeck(f, W, a, L, state, { hole, sag: S.sag * 0.7, tone: metal });
        roofSnow(f, W, a, L, 0.27 + 0.2 * S.snow, { sag: S.sag * 0.7, bare: wreck ? (px, q) => (hole(px + 0.35, q) ? 0 : 1)  : state === 'crooked' ? (px, q) => (Math.hypot(px - 1.2, q - L * 0.75) < 0.8 ? 0 : 1) : undefined });
        const e = [L * Math.cos(a) + 0.05, -L * Math.sin(a) - 0.05];
        for (const k of [-1, 1]) f.icicles([-W / 2 + 0.1, e[1] + 0.05, k * e[0]], [wreck ? -0.8 : W / 2 - 0.1, e[1] + 0.06, k * e[0]], Math.round(7 + 9 * S.snow), 0.3 + 0.35 * S.snow);
      });
      if (wreck) {
        // the fallen corner: boards, rafters and sheets of roof heaped under snow, beside the way in where there is one
        const by = (v) => (walked ? 2 + 0.45 * Math.abs(v - X + 0.7) : v);
        for (let i = 0; i < 12; i++) {
          const p = [by(X - 0.6 + jit(1.3)), 0.04 + 0.4 * r(), Z - 0.4 + jit(1.3)];
          const t = r() * 3;
          const len = 0.8 + 1.4 * r();
          f.plank('wood', p, add(p, [(walked ? 0.6 * Math.abs(Math.cos(t)) : Math.cos(t)) * len, Math.abs(jit(0.12)) - p[1], Math.sin(t) * len]), 0.24, 0.07, { n: [jit(0.6), 1, jit(0.6)], snap: 0.5, tone: tint(char, 0.6 + jit(0.15)) });
        }
        for (let i = 0; i < 8; i++) f.plank('dark', [by(X - 0.7 + jit(1.4)), 0.03 + 0.1 * r(), Z - 0.3 + jit(1.4)], [by(X - 0.4 + jit(1.8)), 0.1 + 1.2 * r(), Z + jit(1.8)], 0.12, 0.1, { snap: 0.4, tone: 1.2 });
        for (let i = 0; i < 4; i++) f.block('hull', [by(X - 0.4 + jit(1.1)), 0.24 + 0.2 * r(), Z - 0.2 + jit(1.3)], [0.44, 0.016, 1.3], [jit(0.5), r() * 3, jit(0.5)], { bevel: 0.004, tone: metal });
        f.mantle([X - 0.7, 0.12, Z - 0.4], 2.6, 2.4, 0.5, [0, 0.4, 0], { sharp: 2.2, over: 0.1 });
        f.mantle([-0.3, 0.1, 0], w - 1, d - 0.8, 0.22, FLAT, { sharp: 3 });
      }
    });
    if (flue) chimney(f, -w / 2 - 0.7, -0.85, -0.1, h + rise + 0.95, 0.72, state, way, h + rise * 0.55);
    else if (!wreck) f.within([-w / 2, 0, -0.85], [0, -Math.PI / 2, 0], () => fanBox(f, 0, 0.06, 0));
    if (stack) firewood(f, [w / 2 + 0.62, 0, -0.7], Math.PI / 2, 11, wreck ? 2 : 5);
    // snow blown up the walls
    drift(f, [0, -0.04, -d / 2 - 0.55], w + 1.6, 2, 0.35 + 0.4 * S.snow, jit(0.05));
    drift(f, [w / 2 + 0.6, -0.04, 0.9], 2.6, 1.7, 0.25 + 0.25 * S.snow, Math.PI / 2 + jit(0.1));
    drift(f, [-w / 2 - 0.5, -0.04, 1.1], 2.8, 1.5, 0.2 + 0.3 * S.snow, Math.PI / 2 + jit(0.1));
    drift(f, [-1.4, -0.04, d / 2 + 0.6], 2.6, 1.4, 0.2 + 0.25 * S.snow, jit(0.1));
  });
}

