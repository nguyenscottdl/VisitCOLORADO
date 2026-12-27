// What stands along the ways of a northern mountain town: fences of boards, bamboo, block and plaster, lamps, concrete poles, guardrails, snow poles, gates and signs, each normal, snowed, crooked or destroyed

import { STATES } from './forge.js';
import { posts as stand, fallen } from './fences.js';
import { bolt, dab, drift, heap } from './works.js';
import { write } from './kanji.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};
export const ring = (rad, n = 20) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos((i / n) * TAU), rad * Math.sin((i / n) * TAU)]);
const disc = (rad, n = 28) => ring(rad, n).slice(0, -1);
// what sheet metal is painted: the colours of Japanese signs and poles
export const PAINT = { white: [1.12, 1.12, 1.08], red: [0.86, 0.07, 0.05], blue: [0.05, 0.15, 0.62], yellow: [1.15, 0.78, 0.05], orange: [1.15, 0.36, 0.04], green: [0.05, 0.4, 0.22], black: [0.05, 0.05, 0.055], grey: [0.55, 0.57, 0.58] };
// weathered cedar, bamboo gone yellow, and galvanised steel
const CEDAR = [0.95, 0.86, 0.8];
const CANE = [0.85, 1.75, 3.4];
const ZINC = [0.5, 0.56, 0.6];
// a box between two corners
export const box = (f, kind, [x0, x1], [y0, y1], [z0, z1], o = {}) => f.block(kind, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)], FLAT, { bevel: 0.008, ...o });

// a pole of bamboo from a to b with its joints
export function cane(f, a, b, rad = 0.02, tone = 1) {
  const l = Math.hypot(...add(b, a, -1));
  const n = Math.max(1, Math.round(l / 0.34));
  const pts = [a];
  const rads = [rad];
  for (let i = 1; i < n; i++) for (const [d, k] of [[-0.012, 1], [0, 1.18], [0.012, 1]]) (pts.push(lerp(a, b, i / n + d / l)), rads.push(rad * k));
  f.tube('ochre', [...pts, b], [...rads, rad * 0.94], 7, { tone: CANE.map((v) => v * tone), capTone: 0.4 });
}
// the black rope that ties two canes
const tie = (f, p, s = 0.034) => f.block('rubber', p, [s, s, s * 1.5], [0, 0, 0.78], { bevel: 0.008, tone: 1.4 });

// rows of round tiles over a gable W long, each slope L down at angle a from the ridge at the frame's origin: its ribs, its eave ends and the ridge
export function tiled(f, W, a, L, { rib = 0.3, tone = [0.5, 0.54, 0.6], ridge = 0.12, courses = 0.34, curl = 0, under = 'dark', lift = 0.02 } = {}) {
  const m = Math.max(2, Math.round(W / rib));
  const drop = (q) => q * Math.sin(a) - curl * (q / L) ** 2.4 * L;
  for (const k of [-1, 1]) {
    const at = (u, v) => {
      const [x, q] = [(u - 0.5) * W, v * L];
      // broad backs with a narrow gutter between them, so snow lies across
      const wave = 0.5 + 0.5 * Math.cos(u * m * TAU);
      const step = 0.018 * (1 - ((q / courses) % 1));
      const up = lift + 0.05 * (1 - (1 - wave) ** 2.6) + step;
      return [x, -drop(q) + up * Math.cos(a), k * (q * Math.cos(a) + up * Math.sin(a))];
    };
    f.sheet('stone', at, m * 6, Math.max(2, Math.round((L / courses) * 2)), { w: W, d: L, tone, flip: k < 0, spread: 0.05 });
    // the boards they lie on, and the round ends along the eave
    const n = [0, Math.cos(a), k * Math.sin(a)];
    const seg = curl ? 5 : 1;
    for (let i = 0; i < seg; i++) {
      const [q0, q1] = [(i * L) / seg, ((i + 1) * L) / seg];
      f.plank(under, [0, -drop(q0) - 0.025, k * q0 * Math.cos(a)], [0, -drop(q1) - 0.025, k * q1 * Math.cos(a)], W, 0.05, { n, bevel: 0.006, tone: 0.9 });
      // the tiles that close its two ends
      for (const s of [-1, 1]) f.plank('stone', [s * (W / 2 - 0.02), -drop(q0) + lift + 0.025, k * q0 * Math.cos(a)], [s * (W / 2 - 0.02), -drop(q1) + lift + 0.025, k * q1 * Math.cos(a)], 0.05, 0.1, { n, bevel: 0.01, tone });
    }
    // the clay that fills the tiles' mouths along the eave
    f.sheet('stone', (u, v) => { const [x, y, z] = at(u, 1); return [x, mix(y, -drop(L) - 0.03, v), z - k * 0.008]; }, m * 6, 1, { w: W, d: 0.1, tone: 0.6, flip: k < 0, spread: 0 });
    f.fine(() => {
      for (let i = 0; i <= m; i++) {
        const [x, y, z] = at(i / m, 1);
        f.tube('stone', [[Math.max(-W / 2 + 0.05, Math.min(W / 2 - 0.05, x)), y - 0.045, z - k * 0.02], [Math.max(-W / 2 + 0.05, Math.min(W / 2 - 0.05, x)), y - 0.045, z + k * 0.025]], 0.055, 9, { tone });
      }
    });
  }
  if (ridge) {
    box(f, 'stone', [-W / 2 - 0.03, W / 2 + 0.03], [-0.02, ridge * 1.5], [-ridge * 0.62, ridge * 0.62], { tone, bevel: 0.02 });
    f.tube('stone', [[-W / 2 - 0.06, ridge * 1.55, 0], [W / 2 + 0.06, ridge * 1.55, 0]], ridge * 0.6, 10, { tone });
  }
}

// how steeply it goes up from a to b
const rise = (a, b) => Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]));

// a fence along path ([x, z] points): alternating 'board's, 'wire' for canes tied on posts, a 'block' wall, a 'plaster' wall under tiles, or wrought 'iron' on a stone kerb; ground(x, z) is its footing
export function fence(f, path, style, state = 'normal', ground = () => 0, slight = false) {
  if (style === 'iron') return railing(f, path, state, ground, slight);
  if (style === 'block' || style === 'plaster') return walled(f, path, style, state, ground);
  const S = STATES[state];
  const { r, jit } = f;
  const pts = stand(path, style);
  const boards = style === 'board';
  const H = boards ? 1.32 : 1.12;
  const sway = r() * 9;
  const posts = pts.map(([x, z], i) => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const dir = unit([b[0] - a[0], 0, b[1] - a[1]]);
    const nor = [-dir[2], 0, dir[0]];
    const lean = S.lean * 1.4 * (Math.sin(i * 1.1 + sway) + 0.5 * jit(1));
    const up = unit([nor[0] * lean + dir[0] * jit(S.lean * 0.5), 1, nor[2] * lean + dir[2] * jit(S.lean * 0.5)]);
    const broken = r() < S.snap * 0.7;
    return { base: [x, ground(x, z), z], up, dir, nor, broken, h: broken ? H * (0.35 + 0.35 * r()) : H + (boards ? 0.02 : 0.1) };
  });
  const on = (q, h, k = 0) => add(add(q.base, q.up, h), q.nor, k);
  for (const q of posts) {
    f.plank('dark', on(q, -0.35), on(q, q.h), 0.115, 0.115, { n: q.nor, snapB: q.broken ? 0.3 : 0, bevel: 0.012, tone: 1.35 });
    if (!q.broken && !boards) dab(f, add(on(q, q.h), q.up, 0.005), 0.13, 0.13, 0.08 * S.snow);
  }
  for (let i = 0; i < posts.length - 1; i++) {
    let [a, b] = [posts[i], posts[i + 1]];
    const span = Math.hypot(...add(b.base, a.base, -1));
    const yaw = -Math.atan2(b.base[2] - a.base[2], b.base[0] - a.base[0]);
    const down = fallen(pts[i], pts[i + 1], state);
    if (down) {
      const side = r() < 0.5 ? 1 : -1;
      const flat = (q) => ({ ...q, base: add(q.base, [q.nor[0] * 0.15 * side, 0.02, q.nor[2] * 0.15 * side]), up: unit([q.nor[0] * side, 0.02 + 0.03 * r(), q.nor[2] * side]) });
      [a, b] = [flat(a), flat(b)];
    }
    const lay = (p) => (down ? [p[0], ground(p[0], p[2]) + 0.05, p[2]] : p);
    const at = (t, h, k = 0) => {
      const p = lerp(on(a, h, k), on(b, h, k), t);
      p[1] -= 4 * t * (1 - t) * S.sag * 0.3 * (0.3 + h / H);
      return lay(p);
    };
    const nor = unit(add(a.nor, b.nor));
    if (boards) {
      // three rails, the boards nailed to one side of them and the other by turns, and a cap to shed the snow
      for (const h of [0.24, 0.72, 1.16]) f.plank('dark', at(-0.02, h), at(1.02, h + jit(S.loose)), 0.07, 0.034, { n: nor, seg: 2, tone: 1.2 });
      const n = Math.round(span / 0.125);
      for (let k = 0; k < n; k++) {
        if (r() < S.gone * 0.7) continue;
        const t = (k + 0.5) / n;
        const side = k % 2 ? 0.031 : -0.031;
        const cut = r() < S.snap ? 0.35 : 0;
        f.plank('wood', at(t, 0.05 + jit(0.015), side), at(t + jit(S.loose), H - 0.05, side), 0.158, 0.02, { n: nor, snapB: cut, snapA: 0, tone: [0.7, 0.72, 0.76].map((v) => v * (1 + jit(0.22))), bevel: 0.004 });
      }
      if (!down) {
        const [p, q] = [at(-0.03, H, 0), at(1.03, H, 0)];
        f.plank('dark', p, q, 0.2, 0.034, { n: [0, 1, 0], seg: 2, tone: 1.4, snap: S.snap * 0.3 });
        // the snow on the cap lies along it, up and down with the ground
        f.mantle(add(lerp(p, q, 0.5), [0, 0.02, 0]), span, 0.17, 0.034 * Math.min(1.2, S.snow), [0, yaw, rise(p, q)], { over: 0.005, sharp: 5, nu: 14, nv: 5 });
      }
    } else {
      // canes along and canes up, tied where they cross, in front of the rails and behind them by turns
      const rails = [0.26, 0.6, 0.94];
      for (const [j, h] of rails.entries()) if (r() > S.gone * 0.4) cane(f, at(-0.02, h, 0.03), at(1.02, h + jit(S.loose), 0.03), 0.021, 0.9 + 0.1 * j);
      const n = Math.round(span / 0.3);
      for (let k = 0; k < n; k++) {
        if (r() < S.gone) continue;
        const t = (k + 0.5) / n;
        const side = k % 2 ? 0.066 : -0.008;
        const slip = jit(S.loose * 0.8);
        cane(f, at(t, -0.04, side), at(t + slip, H + jit(0.03), side), 0.016, 1 + jit(0.2));
        f.fine(() => { for (const h of rails) if (r() > S.gone) tie(f, at(t + slip * (h / H), h, 0.03 + (k % 2 ? 0.02 : -0.02))); });
      }
    }
    const g = lerp(a.base, b.base, 0.5);
    drift(f, [g[0] + nor[0] * jit(0.15), g[1] - 0.03, g[2] + nor[2] * jit(0.15)], span * 1.08, 0.9 + 0.5 * S.snow * r(), (down ? 0.2 : 0.16) + 0.2 * S.snow * (0.5 + 0.5 * r()), yaw + jit(0.06));
  }
}

// snow over a little tiled roof from eave to eave, thick over its ridge and closed underneath
function ridgeSnow(f, W, a, L, thick) {
  const off = f.r() * 40;
  const line = (q) => 0.13 - Math.sin(a) * (Math.sqrt(q * q + 0.01) - 0.1);
  const at = (u, v, up) => {
    const [t, s] = [2 * u - 1, 2 * v - 1];
    const q = s * (L + 0.03);
    const e = Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 7) * Math.max(0, 1 - Math.abs(t) ** 50));
    const lump = 0.75 + 0.6 * f.lump(off + u * W * 1.3, off + q * 1.6);
    return [t * (W / 2 + 0.05), line(q) - 0.075 + up * e * (0.075 + thick * lump), q * Math.cos(a)];
  };
  f.sheet('snow', (u, v) => at(u, v, 1), Math.max(8, Math.round(W / 0.22)), 14, { w: W, d: 2 * L, spread: 0.02 });
  f.sheet('snow', (u, v) => at(u, v, 0), 4, 6, { w: W, d: 2 * L, flip: true, spread: 0 });
}

// a wall in panels: concrete blocks with a pierced one here and there, or plaster between posts on a stone foot under a little tiled roof; a panel that fell lies flat or is a stump of earth
function walled(f, path, style, state, ground) {
  const S = STATES[state];
  const { r, jit } = f;
  const pts = stand(path, style);
  const tone = [1.42, 1.4, 1.36];
  for (let i = 0; i < pts.length - 1; i++) {
    const [[ax, az], [bx, bz]] = [pts[i], pts[i + 1]];
    const [ya, yb] = [ground(ax, az), ground(bx, bz)];
    const l = Math.hypot(bx - ax, bz - az);
    const yaw = Math.atan2(az - bz, bx - ax);
    const down = fallen(pts[i], pts[i + 1], state);
    const lean = S.lean * 0.45 * (Math.sin(i * 1.3) + jit(0.4));
    // every panel stands level, its foot down past the lower end
    const y = Math.max(ya, yb);
    const deep = 0.35 + Math.abs(ya - yb);
    f.within([(ax + bx) / 2, y, (az + bz) / 2], [0, yaw, 0], () => {
      if (style === 'block') {
        box(f, 'concrete', [-l / 2, l / 2], [-deep, 0.06], [-0.11, 0.11], { tone: 1.1, bevel: 0.02 });
        const panel = () => {
          for (let c = 0; c < 6; c++) {
            const y0 = 0.06 + c * 0.2;
            const n = Math.max(2, Math.round(l / 0.4));
            const holes = c === 4 ? Array.from({ length: n }, (_, k) => k).filter((k) => (k + i) % 3 === 1) : [];
            // whole runs of the course between the pierced ones
            let from = 0;
            for (const k of [...holes, n]) {
              if (k > from) box(f, 'concrete', [-l / 2 + (from * l) / n, -l / 2 + (k * l) / n], [y0 + 0.004, y0 + 0.196], [-0.075, 0.075], { tone: tone.map((v) => v * (1 + jit(0.06))), bevel: 0.012 });
              from = k + 1;
            }
            for (const k of holes) f.within([-l / 2 + ((k + 0.5) * l) / n, y0 + 0.1, 0], FLAT, () => {
              const w = l / n;
              for (const e of [-1, 1]) (box(f, 'concrete', [e * (w / 2 - 0.035), e * w / 2], [-0.1, 0.1], [-0.07, 0.07], { tone }), box(f, 'concrete', [-w / 2, w / 2], e < 0 ? [-0.1, -0.072] : [0.072, 0.1], [-0.07, 0.07], { tone }));
              for (const e of [-1, 1]) f.plank('concrete', [-w / 2 + 0.03, -0.075 * e, 0], [w / 2 - 0.03, 0.075 * e, 0], 0.032, 0.11, { n: [0, 0, 1], tone, bevel: 0.006 });
            });
            f.fine(() => { for (let k = 1; k < n; k++) if (!holes.includes(k) && !holes.includes(k - 1)) for (const e of [-1, 1]) f.plank('concrete', [-l / 2 + ((k + (c % 2 ? 0.5 : 0)) * l) / n, y0 + 0.012, e * 0.0745], [-l / 2 + ((k + (c % 2 ? 0.5 : 0)) * l) / n, y0 + 0.188, e * 0.0745], 0.012, 0.004, { n: [0, 0, e], face: true, tone: 0.6, bevel: 0.001 }); });
          }
          box(f, 'concrete', [-l / 2, l / 2], [1.262, 1.33], [-0.1, 0.1], { tone: 1.5, bevel: 0.018 });
          f.mantle([0, 1.33, 0], l, 0.2, 0.17 * S.snow, FLAT, { over: 0.03, sharp: 4, nu: 10, nv: 5 });
        };
        f.within([0, 0, down ? 0.1 : 0], [down ? 1.45 : lean, 0, 0], panel);
        return;
      }
      // the stone foot, the earth wall and what is left of its plaster
      const n = Math.max(2, Math.round(l / 0.5));
      for (let k = 0; k < n; k++) f.block('stone', [-l / 2 + ((k + 0.5) * l) / n, (0.3 - deep) / 2, 0], [l / n - 0.012, 0.3 + deep, 0.44], [0, jit(0.02), 0], { bevel: 0.04, wear: 0.02, tone: 0.9 + jit(0.2) });
      f.within([0, 0.3, 0], [lean * 0.6, 0, 0], () => {
        if (down) {
          for (let k = 0; k < 5; k++) f.block('dirt', [-l / 2 + ((k + 0.5) * l) / 5, 0.16 + 0.1 * r(), 0], [l / 5 + 0.05, 0.45 + 0.3 * r(), 0.27], [jit(0.1), jit(0.1), jit(0.12)], { bevel: 0.06, wear: 0.06, tone: 1.6 });
          heap(f, [l * 0.2, 0.55], 0.5, () => -0.3);
          return;
        }
        box(f, 'plaster', [-l / 2, l / 2], [0, 1.08], [-0.13, 0.13], { tone: [1.02, 0.98, 0.9], bevel: 0.01 });
        for (const e of [-1, 1]) f.plank('dark', [e * l / 2, 0, 0], [e * l / 2, 1.1, 0], 0.13, 0.31, { n: [0, 0, 1], tone: 1.2 });
        for (const e of [-1, 1]) for (const h of [0.03, 1.06]) f.plank('dark', [-l / 2, h, e * 0.135], [l / 2, h, e * 0.135], 0.09, 0.03, { n: [0, 0, e], tone: 1.15 });
        if (state === 'crooked') for (let k = 0; k < 2; k++) f.block('dirt', [jit(l * 0.35), 0.3 + 0.4 * r(), 0.128], [0.35 + 0.3 * r(), 0.25 + 0.2 * r(), 0.012], [0, 0, jit(0.5)], { bevel: 0.004, wear: 0.003, tone: 1.8 });
        f.within([0, 1.32, 0], FLAT, () => {
          tiled(f, l + 0.02, 0.5, 0.42, { rib: 0.25, courses: 0.21, ridge: 0.09 });
          ridgeSnow(f, l, 0.5, 0.42, 0.06 + 0.12 * S.snow);
        });
        for (const e of [-1, 1]) for (let k = 0; k < 3; k++) f.plank('dark', [-l / 2 + ((k + 0.5) * l) / 3, 1.16, 0], [-l / 2 + ((k + 0.5) * l) / 3, 1.1, e * 0.33], 0.05, 0.06, { tone: 1.1 });
      });
    });
    const y2 = (ya + yb) / 2;
    drift(f, [(ax + bx) / 2 + jit(0.1), y2 - 0.03, (az + bz) / 2], l * 1.08, 1.3 + 0.4 * r(), 0.2 + 0.22 * S.snow * (0.5 + 0.5 * r()), yaw + jit(0.05));
  }
}

// a wrought fence on a stone kerb
function railing(f, path, state, ground, slight) {
  const S = STATES[state];
  const { r, jit } = f;
  const pts = stand(path, 'iron');
  const H = 1.65;
  const sway = r() * 9;
  const posts = pts.map(([x, z], i) => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const dir = unit([b[0] - a[0], 0, b[1] - a[1]]);
    const nor = [-dir[2], 0, dir[0]];
    const lean = S.lean * 1.4 * (Math.sin(i * 1.1 + sway) + 0.5 * jit(1));
    const up = unit([nor[0] * lean + dir[0] * jit(S.lean * 0.5), 1, nor[2] * lean + dir[2] * jit(S.lean * 0.5)]);
    const broken = r() < S.snap * 0.7;
    return { base: [x, ground(x, z), z], up, dir, nor, broken, h: broken ? H * (0.35 + 0.35 * r()) : H + 0.08 + jit(0.03) };
  });
  const on = (q, h, k = 0) => add(add(q.base, q.up, h), q.nor, k);
  for (const q of posts) {
    const top = on(q, q.h);
    f.plank('iron', on(q, -0.25), top, 0.07, 0.07, { n: q.nor, bevel: 0.008 });
    if (q.broken) continue;
    f.stone('iron', add(top, q.up, 0.05), [0.12, 0.13, 0.12], FLAT, { round: 1, rough: 0.02, n: 3 });
    dab(f, add(top, q.up, 0.1), 0.1, 0.1, 0.06 * S.snow);
  }
  for (let i = 0; i < posts.length - 1; i++) {
    let [a, b] = [posts[i], posts[i + 1]];
    const span = Math.hypot(...add(b.base, a.base, -1));
    const yaw = -Math.atan2(b.base[2] - a.base[2], b.base[0] - a.base[0]);
    const down = fallen(pts[i], pts[i + 1], state);
    if (down) {
      const side = r() < 0.5 ? 1 : -1;
      const flat = (q) => ({ ...q, base: add(q.base, [q.nor[0] * 0.15 * side, 0.02, q.nor[2] * 0.15 * side]), up: unit([q.nor[0] * side, 0.02 + 0.03 * r(), q.nor[2] * side]) });
      [a, b] = [flat(a), flat(b)];
    }
    const lay = (p) => (down ? [p[0], ground(p[0], p[2]) + 0.04, p[2]] : p);
    const at = (t, h, k = 0) => {
      const p = lerp(on(a, h, k), on(b, h, k), t);
      p[1] -= 4 * t * (1 - t) * S.sag * 0.35 * (0.3 + h / H);
      return lay(p);
    };
    const nor = unit(add(a.nor, b.nor));
    if (!down) {
      const n = Math.max(2, Math.round(span / 0.75));
      const up = rise(a.base, b.base);
      for (let k = 0; k < n; k++) {
        const p = lerp(a.base, b.base, (k + 0.5) / n);
        f.block('stone', [p[0], p[1] + 0.08, p[2]], [span / n - 0.015, 0.34, 0.34], [jit(S.lean * 0.15), yaw, up + jit(S.lean * 0.2)], { wear: 0.014, bevel: 0.03 });
      }
      const p = lerp(a.base, b.base, 0.5);
      f.mantle([p[0], p[1] + 0.25, p[2]], span, 0.32, 0.09 * S.snow, [0, yaw, up], { over: 0.02, sharp: 5, nu: 8, nv: 5 });
    }
    for (const h of [0.42, 1.28, 1.42]) f.plank('iron', at(0, h), at(1, h), 0.04, 0.018, { n: nor, seg: 2, bevel: 0.004 });
    const n = Math.round(span / 0.135);
    for (let k = 1; k < n; k++) {
      if (r() < S.gone * 0.6) continue;
      const t = k / n;
      const bent = r() < S.snap * 0.7 ? 0.16 : S.loose * 0.4;
      const top = add(at(t, H - 0.1 + (k % 2 ? 0.06 : 0)), [jit(bent), 0, jit(bent)]);
      const m = add(at(t, 0.85), nor, jit(bent));
      const u = unit(add(top, m, -1));
      f.tube('iron', slight ? [at(t, 0.3), top] : [at(t, 0.3), m, top], 0.011, slight ? 3 : 5, { cap: false });
      f.tube('iron', [add(top, u, -0.02), add(top, u, 0.03), add(top, u, 0.14)], [0.012, 0.026, 0.001], slight ? 3 : 5, { cap: false });
      if (k % 2 && !slight) f.fine(() => f.within(at(t + 0.5 / n, 1.35), [0, yaw, 0], () => f.tube('iron', ring(0.05, 8).map(([p, q]) => [p, q, 0]), 0.007, 4, { cap: false })));
    }
    const g = lerp(a.base, b.base, 0.5);
    drift(f, [g[0] + nor[0] * jit(0.15), g[1] - 0.03, g[2] + nor[2] * jit(0.15)], span * 1.08, 0.9 + 0.5 * S.snow * r(), (down ? 0.2 : 0.16) + 0.2 * S.snow * (0.5 + 0.5 * r()), yaw + jit(0.06));
  }
}

// a low wooden gate between two square posts under a beam, its opening w wide, its two slatted leaves drawn back by open
export function gateway(f, x, z, turn, state = 'normal', { w = 3.4, h = 2.5, open = null } = {}) {
  const S = STATES[state];
  const { jit } = f;
  f.within([x, 0, z], [0, turn, 0], () => {
    const P = w / 2 + 0.12;
    const lean = jit(S.lean * 0.3);
    for (const k of [-1, 1]) {
      f.block('stone', [k * P, 0.02, 0], [0.44, 0.36, 0.44], [0, jit(0.1), 0], { bevel: 0.04, wear: 0.02 });
      f.plank('dark', [k * P, -0.3, 0], [k * P + lean, h + 0.42, 0], 0.22, 0.22, { n: [0, 0, 1], tone: 1.3, bevel: 0.02 });
      // the brace post behind it
      f.plank('dark', [k * P, -0.2, -0.75], [k * P + lean * 0.8, h * 0.72, -0.75], 0.13, 0.13, { n: [0, 0, 1], tone: 1.1 });
      for (const v of [0.4, h * 0.64]) f.plank('dark', [k * P, v, -0.8], [k * P, v, 0.02], 0.1, 0.06, { n: [0, 1, 0], tone: 1.15 });
    }
    f.plank('dark', [-P - 0.42 + lean, h + 0.18, 0], [P + 0.42 + lean, h + 0.18, 0], 0.24, 0.17, { n: [0, 0, 1], tone: 1.25, bevel: 0.02 });
    dab(f, [lean, h + 0.3, 0], 2 * P + 0.8, 0.17, 0.16 * S.snow);
    for (const k of [-1, 1]) {
      const swing = { normal: 0.32, snowed: 0.12, crooked: 0.6, destroyed: 1.1 }[state] + (open ?? 0);
      const L = w / 2 - 0.03;
      const top = Math.min(1.5, h - 0.4);
      f.within([k * (w / 2), 0.08, 0], [0, k < 0 ? swing : Math.PI - swing, state === 'crooked' ? -0.05 : 0], () => {
        for (const px of [0.04, L - 0.04]) f.plank('wood', [px, 0, 0], [px, top, 0], 0.08, 0.055, { n: [0, 0, 1], tone: 0.72 });
        for (const y of [0.12, top * 0.5, top - 0.1]) f.plank('wood', [0.02, y, 0], [L - 0.02, y, 0], 0.09, 0.04, { n: [0, 0, 1], tone: 0.7 });
        const n = Math.round(L / 0.15);
        for (let i = 1; i < n; i++) if (f.r() > S.gone) f.plank('wood', [0.04 + (i * (L - 0.08)) / n, 0.05, 0.028], [0.04 + (i * (L - 0.08)) / n, top + 0.04, 0.028], 0.075, 0.018, { n: [0, 0, 1], tone: 0.8 + jit(0.12) });
        f.block('iron', [L - 0.08, top * 0.55, 0.045], [0.05, 0.14, 0.02], FLAT, { bevel: 0.006, tone: 1.5 });
      });
    }
    if (S.snow > 1) drift(f, [0, -0.02, 0.4], w, 1.4, 0.32, 0);
  });
}

// a street lamp whose arm reaches out along +z over the way: a wooden pole with an enamel shade in the lanes, a tall steel one on the road; destroyed, it has snapped and its head lies in the snow
export function mast(f, x, z, turn, state = 'normal', { h = 6.4, colour = 'sodium', y = 0, on = true, low = () => 0, words = null } = {}) {
  const S = STATES[state];
  const { jit } = f;
  const broken = state === 'destroyed';
  const lane = h < 5.8;
  // a white shade under its cap, a bulb in it
  const shade = (p, rot, lit) => f.within(p, rot, () => {
    f.tube('iron', [[0, 0.16, 0], [0, 0.05, 0]], 0.035, 9, { tone: 1.4 });
    f.tube('hull', [[0, 0.07, 0], [0, 0.05, 0], [0, 0.0, 0], [0, -0.05, 0], [0, -0.065, 0], [0, -0.05, 0], [0, 0.0, 0], [0, 0.03, 0]], [0.05, 0.08, 0.2, 0.3, 0.3, 0.28, 0.17, 0.02], 22, { cap: false, tone: [0.92, 1.0, 0.94] });
    f.stone(lit ? `glow:${colour}` : 'glow:dead', [0, -0.045, 0], [0.13, 0.16, 0.13], FLAT, { round: 1, rough: 0, n: 5 });
    if (!broken) f.mantle([0, 0.03, 0], 0.44, 0.44, 0.1 * S.snow, FLAT, { nu: 9, nv: 9, sharp: 2.4, over: 0.01 });
    if (S.snow > 1.2) f.icicles([-0.2, -0.06, 0.2], [0.2, -0.06, 0.2], 4, 0.26);
  });
  // the road's: a flat silver head, its glass below
  const head = (p, rot, lit) => f.within(p, rot, () => {
    f.block('hull', [0, 0.05, 0.02], [0.3, 0.1, 0.78], FLAT, { bevel: 0.035, taper: 0.66, tone: 0.72 });
    f.block('iron', [0, -0.02, 0.06], [0.32, 0.05, 0.6], FLAT, { bevel: 0.015, tone: 1.6 });
    f.block(lit ? `glow:${colour}` : 'glow:dead', [0, -0.055, 0.08], [0.24, 0.05, 0.48], FLAT, { bevel: 0.015 });
    if (!broken) f.mantle([0, 0.1, 0.02], 0.32, 0.8, 0.12 * S.snow, FLAT, { nu: 7, nv: 10, sharp: 3, over: 0.02 });
    if (S.snow > 1.2) f.icicles([-0.15, -0.05, 0.38], [0.15, -0.05, 0.38], 5, 0.3);
  });
  const lamp = lane ? shade : head;
  f.within([x, y, z], [jit(S.lean * 0.35), turn, jit(S.lean * 0.45)], () => {
    const cut = broken ? 2.3 : h;
    const bend = state === 'crooked' ? 0.4 : 0;
    const at = (v) => [bend * Math.max(0, (v - 1.5) / (h - 1.5)) ** 2, v, 0];
    const [ax] = at(h);
    if (lane) {
      const ys = [-0.4, 0.4, 1.4, 2.4, 3.6, h].filter((v) => v < cut).concat(cut);
      f.tube('dark', ys.map(at), ys.map((v) => 0.115 - 0.035 * (v / h)), 11, { rough: 0.05, tone: 1.5, capTone: 0.8 });
      for (const v of [0.22, 1.9]) f.tube('iron', [at(v), at(v + 0.05)], 0.118, 11, { tone: 1.3 });
      // the lane's name on an enamel plate
      f.within([0, 1.62, 0.115], FLAT, () => {
        f.block('hull', [0, 0, 0], [0.15, 0.56, 0.012], FLAT, { bevel: 0.004, tone: PAINT.blue });
        write(f, words ?? '黒野町', [0, 0, 0.0075], 0.12, { down: true, tone: 0.95 });
      });
    } else {
      f.block('concrete', [0, 0.0, 0], [0.5, 0.5, 0.5], [0, 0.1, 0], { bevel: 0.05, wear: 0.02 });
      f.block('hull', [0, 0.28, 0], [0.36, 0.04, 0.36], FLAT, { bevel: 0.01, tone: 0.6 });
      for (const a of [-1, 1]) for (const b of [-1, 1]) bolt(f, [a * 0.13, 0.3, b * 0.13], [0, 1, 0], 0.024);
      const ys = [0.28, 0.4, 1.5, 3, 4.6, h].filter((v) => v < cut).concat(cut);
      f.tube('hull', ys.map(at), ys.map((v) => 0.1 - 0.045 * (v / h)), 14, { tone: 0.7 });
      // black and yellow round its foot, a hatch and a number
      for (let i = 0; i < 6; i++) f.tube('hull', [at(0.7 + i * 0.12), at(0.82 + i * 0.12)], 0.103, 14, { cap: false, tone: i % 2 ? PAINT.black : PAINT.yellow });
      f.block('iron', [0, 0.5, 0.098], [0.1, 0.26, 0.02], FLAT, { bevel: 0.008, tone: 1.6 });
      f.block('hull', [0, 1.7, 0.092], [0.11, 0.2, 0.01], FLAT, { bevel: 0.003, tone: PAINT.white });
      write(f, String(100 + Math.floor(Math.abs(x * 7 + z * 3 + h * 11) % 800)), [0, 1.7, 0.099], 0.06, { down: true });
    }
    if (broken) {
      const k = h / 6.4;
      const [a, b] = [low(3.9 * k, 0.95 * k), low(5 * k, 1.2 * k)];
      if (lane) for (let i = 0; i < 6; i++) f.plank('dark', [0.06 * Math.cos(i), cut - 0.1, 0.06 * Math.sin(i)], [0.06 * Math.cos(i), cut + 0.1 + 0.3 * f.r(), 0.06 * Math.sin(i)], 0.05, 0.03, { snapB: 0.2, tone: 2 });
      f.tube(lane ? 'dark' : 'hull', [[0, 2.2, 0], [0.35 * k, 2.5, 0.12], [2 * k, 1.35 + 0.5 * a, 0.5 * k], [3.9 * k, 0.16 + a, 0.95 * k], [4.7 * k, 0.1 + b, 1.15 * k]], [0.09, 0.085, 0.08, 0.07, 0.06], 10, { tone: lane ? 1.5 : 0.7 });
      lamp([5.05 * k, 0.16 + b, 1.25 * k], lane ? [1.3, 0.4, 0.5] : [0.12, 1.2, 0.35], false);
      drift(f, [4.6 * k, b - 0.05, 1.2 * k], 2.2, 1.3, 0.3, 0.3);
      return;
    }
    if (lane) {
      // a bent iron arm with a stay, off the side of the pole, and the pole's own little tin cap
      f.tube('iron', [[ax, h - 0.5, 0.05], [ax, h - 0.26, 0.2], [ax, h - 0.16, 0.55], [ax, h - 0.2, 0.9], [ax, h - 0.3, 1.02]], 0.02, 8, { tone: 1.4 });
      f.tube('iron', [[ax, h - 0.86, 0.05], [ax, h - 0.2, 0.62]], 0.011, 6, { tone: 1.4 });
      f.cone('hull', [ax, h - 0.02, 0], 0.13, 0.1, 11, 0.01, { tone: 0.5 });
      dab(f, [ax, h + 0.04, 0], 0.2, 0.2, 0.09 * S.snow);
      shade([ax, h - 0.44, 1.02], [0.05, 0, jit(S.lean)], on);
      if (on) f.mark('lamp', [ax, h - 0.78, 1.05], { colour, power: 58 * (h / 6.4) ** 2, reach: 24, halo: 1.6, down: h - 0.5, up: 0.3 });
    } else {
      f.tube('hull', [[ax, h - 0.05, 0], [ax, h + 0.28, 0.14], [ax, h + 0.46, 0.6], [ax, h + 0.52, 1.3], [ax, h + 0.5, 1.75]], [0.055, 0.05, 0.045, 0.04, 0.038], 10, { tone: 0.7 });
      head([ax, h + 0.47, 2.05], [0.06, 0, jit(S.lean)], on);
      if (on) f.mark('lamp', [ax, h + 0.1, 2.1], { colour, power: 58 * (h / 6.4) ** 2, reach: 24, halo: 1.9, down: h, up: 0.32 });
    }
  });
  drift(f, [x, y - 0.03, z], 1.6, 1.5, 0.14 + 0.12 * S.snow, jit(2));
}

// what is advertised down the side of a pole
const POSTERS = ['黒野診療所', '灯油', '雪見旅館', '北線ストア', '酒', '半道給油所', '黒野製パン'];
// a concrete power pole: steel arms with white insulators, a rack for the house wires, the telephone's cable, step bolts, black and yellow round its foot; can: a transformer hangs on it; returns where its wires hang from
export function pylon(f, x, z, turn, state = 'normal', { h = 8, y = 0, can = false, straight = false } = {}) {
  const S = straight ? { ...STATES[state], lean: 0 } : STATES[state];
  const { r, jit } = f;
  const hang = [];
  const broken = state === 'destroyed';
  const rad = (v) => mix(0.175, 0.105, v / h);
  f.within([x, y, z], [jit(S.lean * 0.4), turn, jit(S.lean * 0.55)], () => {
    const shaft = (a, b) => f.tube('concrete', Array.from({ length: 5 }, (_, i) => [0, mix(a, b, i / 4), 0]), (t) => rad(mix(a, b, t)), 16, { tone: 1.15 });
    const cut = 2.6;
    // a white insulator, its skirts one over another
    const pot = (p, k = 1) => f.tube('china', [[0, 0, 0], [0, 0.03, 0], [0, 0.05, 0], [0, 0.08, 0], [0, 0.1, 0], [0, 0.14, 0], [0, 0.17, 0]].map((q) => add(p, q, k)), [0.03, 0.06, 0.035, 0.055, 0.032, 0.045, 0.012].map((v) => v * k), 9, { tone: [3.1, 2.2, 2.3] });
    const top = () => {
      for (const [j, v] of [h - 0.22, h - 1.3].entries()) {
        const W = j ? 1.15 : 1.7;
        f.block('hull', [0, v, 0.17], [W, 0.08, 0.07], [0, 0, broken ? 0.1 : jit(S.lean * 0.2)], { bevel: 0.01, tone: ZINC });
        for (const k of [-1, 1]) f.plank('hull', [0, v - 0.42, 0.13], [k * W * 0.34, v - 0.04, 0.17], 0.04, 0.012, { n: [0, 0, 1], tone: ZINC });
        f.tube('hull', [[0, v - 0.03, 0], [0, v + 0.03, 0]], rad(v) + 0.012, 14, { tone: ZINC });
        dab(f, [0, v + 0.04, 0.17], W, 0.09, 0.09 * S.snow);
        for (const k of j ? [-1, 1] : [-1, -0.32, 1]) {
          const px = (k * (W - 0.16)) / 2;
          pot([px, v + 0.04, 0.17]);
          if (S.snow > 1) f.icicles([px - 0.13, v - 0.04, 0.17], [px + 0.13, v - 0.04, 0.17], 2, 0.24);
          hang.push(f.out([px, v + 0.18, 0.17]));
        }
      }
      if (can) {
        // the transformer: a ribbed grey pot on two arms, its bushings and its lid
        for (const v of [h - 3.0, h - 2.35]) f.block('hull', [0, v, -0.3], [0.1, 0.07, 0.5], FLAT, { bevel: 0.01, tone: ZINC });
        f.tube('hull', [h - 3.12, h - 3.08, h - 2.24, h - 2.18, h - 2.12].map((v) => [0, v, -0.56]), [0.25, 0.28, 0.28, 0.3, 0.1], 18, { tone: [0.6, 0.68, 0.72] });
        for (let i = 0; i < 12; i++) f.within([0, h - 2.66, -0.56], [0, 1.65 + i * 0.27, 0], () => f.plank('hull', [0, -0.34, 0.31], [0, 0.34, 0.31], 0.012, 0.08, { n: [0, 0, 1], tone: ZINC }));
        for (const k of [-1, 1]) pot([0.13 * k, h - 2.16, -0.56], 0.8);
        f.block('hull', [0, h - 2.5, -0.855], [0.2, 0.14, 0.01], FLAT, { bevel: 0.003, tone: PAINT.white });
        f.within([0, h - 2.5, -0.862], [0, Math.PI, 0], () => write(f, '危険', [0, 0, 0], 0.09, { tone: [0.6, 0.04, 0.03] }));
        for (const k of [-1, 1]) f.tube('rubber', [[0.13 * k, h - 2.02, -0.56], [0.2 * k, h - 1.8, -0.4], [0.24 * k, h - 1.36, 0.1]], 0.012, 5);
        dab(f, [0, h - 2.12, -0.56], 0.46, 0.46, 0.13 * S.snow);
      }
      // the telephone's box on its bracket
      f.block('hull', [0.16, h - 2.9, 0.16], [0.13, 0.34, 0.12], FLAT, { bevel: 0.02, tone: 0.34 });
      f.tube('hull', [[0, h - 2.76, 0], [0, h - 2.72, 0]], rad(h - 2.8) + 0.014, 14, { tone: 0.5 });
      f.tube('concrete', [[0, h - 0.02, 0], [0, h + 0.03, 0]], [0.105, 0.09], 16, { tone: 0.8 });
      dab(f, [0, h + 0.03, 0], 0.18, 0.18, 0.1 * S.snow);
    };
    const foot = (tall) => {
      // the striped sleeve, the plates with its number and whose sign it carries
      for (let i = 0; i < 8; i++) f.tube('hull', [[0, 0.55 + i * 0.15, 0], [0, 0.7 + i * 0.15, 0]], (t) => rad(0.55 + (i + t) * 0.15) + 0.006, 16, { cap: false, tone: i % 2 ? PAINT.black : PAINT.yellow });
      f.within([0, 2.05, rad(2) + 0.004], FLAT, () => {
        f.block('hull', [0, 0, 0], [0.13, 0.24, 0.008], FLAT, { bevel: 0.003, tone: PAINT.white });
        write(f, '黒野', [0, 0.05, 0.006], 0.05);
        write(f, String(10 + Math.floor(r() * 89)), [0, -0.04, 0.006], 0.07);
      });
      if (r() < 0.6 && tall > 4) f.within([rad(3), 3.1, 0], [0, Math.PI / 2, 0], () => {
        const text = POSTERS[Math.floor(r() * POSTERS.length)];
        const tall = Math.max(0.6, text.length * 0.2 + 0.16);
        const [bg, ink] = [[PAINT.white, 0.06], [PAINT.yellow, 0.05], [PAINT.blue, 0.95], [PAINT.white, [0.62, 0.04, 0.03]]][Math.floor(r() * 4)];
        f.block('hull', [0, 0, 0.01], [0.27, tall, 0.014], FLAT, { bevel: 0.005, tone: bg });
        write(f, text, [0, 0, 0.0185], 0.19, { down: true, tone: ink });
        for (const k of [-1, 1]) f.tube('hull', [[0, k * tall * 0.36 - 0.012, -rad(3)], [0, k * tall * 0.36 + 0.012, -rad(3)]], rad(3) + 0.008, 14, { tone: 0.5 });
      });
      f.fine(() => { for (let i = 0; i < Math.floor((Math.min(h, tall + 1) - 3.4) / 0.42); i++) f.tube('iron', [[(i % 2 ? 1 : -1) * rad(2.6), 2.4 + i * 0.42, 0], [(i % 2 ? 1 : -1) * (rad(2.6) + 0.15), 2.4 + i * 0.42, 0]], 0.009, 5, { tone: 1.6 }); });
    };
    if (broken) {
      shaft(-0.4, cut);
      foot(cut);
      // its steel stands out of the break
      for (let i = 0; i < 9; i++) f.tube('rust', [[0.09 * Math.cos(i * 0.7), cut - 0.05, 0.09 * Math.sin(i * 0.7)], [0.1 * Math.cos(i * 0.7) + 0.04, cut + 0.12, 0.1 * Math.sin(i * 0.7)], [0.14 * Math.cos(i * 0.7) + 0.12 * r(), cut + 0.2 + 0.2 * r(), 0.12 * Math.sin(i * 0.7)]], 0.009, 5);
      f.within([0.24, cut - 0.05, 0.1], [0, 0.5, -1.95], () => f.within([0, -cut, 0], FLAT, () => {
        shaft(cut + 0.12, h);
        top();
      }));
    } else {
      shaft(-0.4, h);
      foot(h);
      top();
    }
  });
  drift(f, [x, y - 0.03, z], 1.6, 1.4, 0.15 + 0.16 * S.snow, jit(2));
  return hang;
}

// a white guardrail through pts ([x, y, z] on the ground): a pressed beam with two waves on round posts, its end turned back, a reflector on every post
export function guardrail(f, pts, state = 'normal') {
  const S = STATES[state];
  const { r, jit } = f;
  const run = [];
  for (let i = 1; i < pts.length; i++) {
    const n = Math.max(1, Math.round(Math.hypot(...add(pts[i], pts[i - 1], -1)) / 0.5));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) run.push(lerp(pts[i - 1], pts[i], k / n));
  }
  const phase = r() * 9;
  const nor = run.map((_, i) => {
    const d = unit(add(run[Math.min(run.length - 1, i + 1)], run[Math.max(0, i - 1)], -1));
    return unit([-d[2], 0, d[0]]);
  });
  // the line bends away from the road and sinks where it was struck
  const dent = (i) => -(S.lean > 0.1 ? S.lean * 1.3 * Math.max(0, Math.sin(i * 0.23 + phase)) ** 3 : 0) + S.lean * 0.12 * Math.sin(i * 0.9);
  const mid = run.map((p, i) => add(add(p, nor[i], dent(i)), [0, 0.62 - Math.abs(dent(i)) * 0.45, 0]));
  // its section, once round: the road's face up, then its back down
  const W = [[-0.175, 0.012], [-0.15, 0.05], [-0.105, 0.075], [-0.06, 0.05], [-0.03, 0.012], [0.03, 0.012], [0.06, 0.05], [0.105, 0.075], [0.15, 0.05], [0.175, 0.012]];
  const loop = [...W, ...[...W].reverse().map(([h, d]) => [h * 0.985, d - 0.014]), W[0]];
  const pieces = state === 'destroyed' ? [[0, 0.38], [0.6, 1]] : [[0, 1]];
  const white = PAINT.white.map((v) => v * 0.86);
  for (const [t0, t1] of pieces) {
    const [a, b] = [Math.round(t0 * (run.length - 1)), Math.round(t1 * (run.length - 1))];
    if (b <= a) continue;
    const spot = (u) => {
      const k = mix(a, b, u);
      const i = Math.min(run.length - 2, Math.floor(k));
      const droop = state === 'destroyed' ? 0.5 * Math.abs(u - (t0 ? 1 : 0)) ** 3 : 0;
      return [add(lerp(mid[i], mid[i + 1], k - i), [0, -droop, 0]), nor[i]];
    };
    f.sheet('hull', (u, v) => {
      const [p, n] = spot(u);
      const [h, d] = loop[Math.round(v * (loop.length - 1))];
      return add(add(p, n, 0.08 + d), [0, h, 0]);
    }, b - a, loop.length - 1, { w: (b - a) * 0.5, d: 0.8, tone: white, spread: 0.04 });
    // the rounded sleeve over each end
    for (const e of [0, 1]) if (!(state === 'destroyed' && e !== (t0 ? 1 : 0))) {
      const [p, n] = spot(e);
      const c = add(p, n, 0.045);
      f.tube('hull', [add(c, [0, -0.18, 0]), add(c, [0, -0.17, 0]), add(c, [0, 0.17, 0]), add(c, [0, 0.18, 0])], [0.05, 0.07, 0.07, 0.05], 12, { tone: white });
    }
    crest(f, (u) => { const [p, n] = spot(u); return [add(add(p, n, 0.115), [0, 0.158, 0]), n]; }, (b - a) * 0.5, 0.1, 0.06 * S.snow);
  }
  for (let i = 0; i < run.length; i += 4) {
    if (r() < S.gone * 0.5) continue;
    const p = add(run[i], nor[i], dent(i) * 0.6);
    const yaw = Math.atan2(nor[i][0], nor[i][2]);
    const tip = add(add(p, nor[i], dent(i) * 0.4), [jit(S.lean * 0.1), 0.86 - Math.abs(dent(i)) * 0.4, jit(S.lean * 0.1)]);
    f.tube('hull', [add(p, [0, -0.3, 0]), lerp(p, tip, 0.5), tip, add(tip, [0, 0.03, 0])], [0.058, 0.058, 0.058, 0.02], 12, { tone: white });
    f.block('hull', add(mid[i], nor[i], 0.035), [0.09, 0.2, 0.1], [0, yaw, 0], { bevel: 0.012, tone: white });
    // the reflector on its top
    f.within(add(tip, [0, 0.075, 0]), [0, yaw, 0], () => {
      f.tube('hull', [[0, 0, -0.012], [0, 0, 0.012]], 0.05, 12, { tone: 0.5 });
      for (const k of [-1, 1]) f.tube('hull', [[0, 0, k * 0.012], [0, 0, k * 0.017]], 0.04, 12, { tone: k > 0 ? PAINT.orange : PAINT.white });
    });
    f.fine(() => { for (const v of [-0.02, 0.02]) bolt(f, add(add(mid[i], [0, v, 0]), nor[i], 0.092), nor[i], 0.016); });
    dab(f, add(tip, [0, 0.12, 0]), 0.09, 0.05, 0.05 * S.snow, [0, yaw, 0]);
  }
}
// snow lying along a narrow rail through at(k), k 0..1, l metres long and w wide, thin in places and gone in others
function crest(f, at, l, w, t) {
  if (f.dry || !(t > 0)) return;
  const sx = f.r() * 60;
  const bare = (u) => Math.max(0, Math.min(1, (f.lump(sx + u * l * 0.55, 3) - 0.3) * 4)) * Math.min(1, u * l * 3, (1 - u) * l * 3);
  f.sheet('snow', (u, v) => {
    const [p, n] = at(u);
    const s = 2 * v - 1;
    const k = bare(u);
    const h = t * k * Math.sqrt(Math.max(0, 1 - s ** 4)) * (0.7 + 0.6 * f.lump(sx + u * l * 2.4, 9 + v));
    return add(add(p, n, s * (w / 2) * (0.6 + 0.5 * k)), [0, h - 0.012, 0]);
  }, Math.max(6, Math.round(l / 0.16)), 6, { w: l, d: w, spread: 0.02 });
}

// a snow pole at the road's edge, red and white from foot to top so the plough can find it, a reflector near its top; arrow: tall, with a striped arrow pointing down at the edge of the road, toward the frame's +z
export function marker(f, x, z, turn, state = 'normal', { y = 0, arrow = false } = {}) {
  const S = STATES[state];
  const { jit } = f;
  const h = (arrow ? 4.4 : 2.5) * (state === 'destroyed' ? 0.42 : 1);
  const rad = arrow ? 0.045 : 0.03;
  f.within([x, y, z], [jit(S.lean * 0.7), turn, jit(S.lean * 0.7)], () => {
    const n = arrow ? 1 : Math.round(h / 0.32);
    f.tube('hull', [[0, -0.4, 0], [0, 0.12, 0]], rad * 1.5, 11, { tone: 0.5 });
    if (arrow) f.tube('hull', [[0, 0, 0], [0, h, 0], [0, h + 0.03, 0]], [rad, rad, 0.01], 12, { tone: 0.8 });
    else for (let i = 0; i < n; i++) f.tube('hull', [[0, (i * h) / n, 0], [0, ((i + 1) * h) / n, 0]], rad, 11, { cap: i === n - 1, tone: i % 2 ? PAINT.white : PAINT.red });
    if (state === 'destroyed') {
      // the rest of it lies where the plough threw it
      f.tube('hull', [[0.3, 0.1, 0.25], [1.5, 0.14, 0.7]], rad, 10, { tone: PAINT.red });
      if (arrow) f.within([1.9, 0.12, 0.9], [-1.4, 0.4, 0.2], () => dart(f));
    } else if (arrow) {
      f.tube('hull', [[0, h - 0.25, 0], [0, h - 0.25, 0.62]], 0.03, 9, { tone: 0.8 });
      f.within([0, h - 0.86, 0.66], [0, Math.PI / 2, 0], () => dart(f));
      f.within([0, h - 0.86, 0.66], [0, -Math.PI / 2, 0], () => dart(f, true));
      dab(f, [0, h - 0.22, 0.4], 0.07, 0.7, 0.06 * S.snow);
    } else {
      f.tube('hull', [[0, h - 0.42, 0], [0, h - 0.34, 0]], rad + 0.006, 11, { tone: PAINT.yellow });
      dab(f, [0, h, 0], 0.07, 0.07, 0.06 * S.snow);
    }
  });
  drift(f, [x, y - 0.03, z], 1, 0.9, 0.12 + 0.12 * S.snow, jit(2));
}
// the arrow: 0.36 wide and 1.2 high, its point down, red and white in slanting bands
function dart(f, back = false) {
  const [w, h, head] = [0.18, 0.6, 0.3];
  const shape = [[-w, h], [-w, -h + head], [0, -h], [w, -h + head], [w, h]];
  if (!back) f.tablet('hull', shape, 0.02, { z: 0.01, bevel: 0.004, tone: PAINT.white });
  // cut each band to the arrow's outline
  const inside = (pts, [a, b, c]) => pts.flatMap((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const [dp, dq] = [a * p[0] + b * p[1] + c, a * q[0] + b * q[1] + c];
    return [...(dp >= 0 ? [p] : []), ...(dp >= 0 !== dq >= 0 ? [[p[0] + ((q[0] - p[0]) * dp) / (dp - dq), p[1] + ((q[1] - p[1]) * dp) / (dp - dq)]] : [])];
  });
  for (let i = 0; i < 4; i++) {
    const y = -h - 0.05 + i * 0.36;
    const band = inside(inside(shape.map(([a, b]) => [a * 0.94, b * 0.98]), [-0.8, 1, -y]), [0.8, -1, y + 0.18]);
    if (band.length > 2) f.within([0, 0, back ? 0.0135 : 0.0125], FLAT, () => f.slab('hull', band, 0.002, { tone: PAINT.red }));
  }
}

// a wooden sign under a little roof of its own: two square posts, a beam and the name in black on a pale board, both sides; lit: a lamp under each end of the roof
export function signboard(f, x, z, turn, state = 'normal', { w = 3.6, h = 1.15, y = 2.5, text = '静水湖', lit = false } = {}) {
  const S = STATES[state];
  const { jit } = f;
  const wreck = state === 'destroyed';
  f.within([x, 0, z], [0, turn, 0], () => {
    const P = w / 2 + 0.2;
    const top = y + h / 2 + 0.3;
    for (const k of [-1, 1]) {
      const cut = wreck && k > 0;
      const l = [jit(S.lean * 0.3), jit(S.lean * 0.3)];
      const at = (v) => [k * P + l[0] * v, v, l[1] * v];
      f.block('stone', [k * P, 0.0, 0], [0.5, 0.4, 0.5], [0, jit(0.2), 0], { bevel: 0.05, wear: 0.03 });
      f.plank('dark', at(-0.4), at(cut ? 1.3 : top), 0.2, 0.2, { n: [0, 0, 1], tone: 1.3, bevel: 0.016, snapB: cut ? 0.35 : 0 });
      for (const v of [0.24, 0.42]) f.block('iron', at(v), [0.22, 0.05, 0.22], FLAT, { bevel: 0.006, tone: 1.3 });
      drift(f, [k * P, -0.03, 0], 1.6, 1.3, 0.18 + 0.15 * S.snow, jit(1));
    }
    if (!wreck) {
      f.plank('dark', [-P - 0.35, top - 0.12, 0], [P + 0.35, top - 0.12, 0], 0.17, 0.13, { n: [0, 0, 1], tone: 1.2 });
      f.within([0, top + 0.22, 0], [0, 0, jit(S.lean * 0.2)], () => {
        const [W, a, L] = [2 * P + 1, 0.46, 0.72];
        for (const k of [-1, 1]) for (let i = 0; i < 4; i++) f.plank('dark', [-W / 2, -(i + 0.5) * 0.18 * Math.sin(a) + i * 0.012, k * (i + 0.5) * 0.18 * Math.cos(a)], [W / 2, -(i + 0.5) * 0.18 * Math.sin(a) + i * 0.012, k * (i + 0.5) * 0.18 * Math.cos(a)], 0.215, 0.026, { n: [0, Math.cos(a), k * Math.sin(a)], tone: 1.05, seg: 2 });
        for (const e of [-1, 1]) f.plank('dark', [(e * W) / 2 - e * 0.16, -0.1, 0], [(e * W) / 2 - e * 0.16, -0.34, 0], 0.12, 0.1, { n: [0, 0, 1], tone: 1.2 });
        f.tube('dark', [[-W / 2 - 0.03, 0.05, 0], [W / 2 + 0.03, 0.05, 0]], 0.05, 8, { tone: 1.3 });
        f.mantle([0, 0.02, 0], W, 2 * L * Math.cos(a), 0.26 * S.snow, FLAT, { nu: 26, nv: 10, over: 0.05, sharp: 4 });
        if (S.snow > 1) for (const k of [-1, 1]) f.icicles([-W / 2 + 0.1, -L * Math.sin(a), k * L * Math.cos(a)], [W / 2 - 0.1, -L * Math.sin(a), k * L * Math.cos(a)], Math.round(w * 3), 0.35);
      });
      if (lit) for (const k of [-1, 1]) {
        paperLamp(f, [k * (P + 0.02), top - 0.62, 0.32], { r: 0.13, h: 0.34, text: null, on: true, arm: [-k * 0.02, 0, -0.24] });
        f.mark('lamp', [k * (P - 0.1), top - 0.7, 0.75], { colour: 'lantern', power: 7, reach: 8, halo: 0.8, up: 0.1 });
      }
    }
    const board = () => plaque(f, text, w, h, { part: wreck ? [0, 0.62] : [0, 1], snow: S.snow });
    // what is left of it leans on the post that stands
    if (wreck) f.within([-P + 0.7 + 0.12 * w, 0.3 + h * 0.32, 0.42], [-0.5, 0.12, -0.13], board);
    else f.within([0, y - (state === 'crooked' ? 0.12 : 0), 0], [0, 0, state === 'crooked' ? -0.1 : jit(S.lean * 0.1)], () => {
      board();
      for (const k of [-1, 1]) for (const v of [-0.3, 0.3]) f.plank('dark', [k * (w / 2 - 0.05), v * h, 0], [k * (P + 0.02), v * h, 0], 0.07, 0.05, { n: [0, 0, 1], tone: 1.1 });
    });
  });
}
// a thick board w × h in a dark frame, centred at the origin, the name brushed on both its faces; part: how much of its length is left
export function plaque(f, text, w, h, { part = [0, 1], thick = 0.09, tone = [0.6, 0.5, 0.38], ink = 0.03, kind = 'paint', frame = true, snow = 1, back = true, down = false } = {}) {
  const { jit } = f;
  const whole = w / (part[1] - part[0]);
  const from = (part[0] - 0.5) * whole;
  const mid = from + w / 2;
  f.within([-mid, 0, 0], FLAT, () => {
    const n = down ? 1 : Math.max(2, Math.round(h / 0.32));
    for (let i = 0; i < n; i++) f.plank(kind, [from, -h / 2 + ((i + 0.5) * h) / n, 0], [from + w, -h / 2 + ((i + 0.5) * h) / n, 0], h / n - 0.004, thick, { n: [0, 0, 1], tone: tone.map((v) => v * (1 + jit(0.05))), snapA: part[0] > 0 ? 0.3 : 0, snapB: part[1] < 1 ? 0.35 : 0, seg: 2, bevel: 0.006 });
    if (frame) for (const k of [-1, 1]) {
      f.plank('dark', [from, k * (h / 2 + 0.02), 0], [from + w, k * (h / 2 + 0.02), 0], 0.07, thick + 0.05, { n: [0, 0, 1], tone: 1.05 });
      if (k < 0 ? part[0] === 0 : part[1] === 1) f.plank('dark', [k * (whole / 2 + 0.01), -h / 2 - 0.05, 0], [k * (whole / 2 + 0.01), h / 2 + 0.05, 0], 0.07, thick + 0.06, { n: [0, 0, 1], tone: 1.05 });
    }
    const size = down ? Math.min(w * 0.8, (h * 0.9) / [...text].length) : Math.min(h * 0.74, (whole * 0.86) / [...text].length);
    const keep = [...text].map((c, i) => ((i + 0.5) / [...text].length < part[1] - 0.02 && (i + 0.5) / [...text].length > part[0] ? c : ' '));
    for (const k of back ? [0, 1] : [0]) f.within([0, 0, 0], [0, k * Math.PI, 0], () => keep.forEach((c, i) => {
      if (c === ' ' || (k && part[1] < 1)) return;
      const s = (i - (keep.length - 1) / 2) * size * 1.06;
      write(f, c, down ? [0, -s, thick / 2 + 0.004] : [s, 0, thick / 2 + 0.004], size, { brush: true, tone: ink });
    }));
    if (snow) dab(f, [mid, h / 2 + 0.055, 0], w * 0.98, thick + 0.05, 0.12 * snow, [0, 0, jit(0.01)]);
  });
}

// a paper lantern hanging from p: ribs round it, black rims, its word down the front; on: how it burns, by the name of its glass or not at all
export function paperLamp(f, [x, y, z], { r = 0.2, h = 0.5, text = '酒', on = true, night = false, red = true, door = '', kind = null, arm = null } = {}) {
  // the iron arm it hangs from, reaching by arm to what holds that
  if (arm) (f.tube('iron', [[x, y + 0.1, z], [x, y + 0.13, z], [x + arm[0], y + 0.13 + arm[1], z + arm[2]]], 0.012, 6, { tone: 1.3 }), f.block('iron', [x + arm[0] * 0.97, y + 0.13 + arm[1], z + arm[2] * 0.97], [0.05, 0.12, 0.05], FLAT, { bevel: 0.008, tone: 1.2 }));
  f.within([x, y, z], [0, f.jit(0.3), f.jit(0.02)], () => {
    f.tube('iron', [[0, 0.12, 0], [0, 0, 0]], 0.007, 5);
    const n = Math.max(5, Math.round(h / 0.05));
    const swell = (t) => r * (0.62 + 0.38 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) ** 0.8);
    const pts = [];
    const rads = [];
    for (let i = 0; i <= n; i++) (pts.push([0, -0.04 - (i * h) / n, 0]), rads.push(swell(i / n) * (i % 2 ? 0.97 : 1)));
    f.tube(kind ?? (night ? `glow:${red ? 'fairyred' : 'fairygold'}` : on ? `glow:${red ? 'lantern' : 'akari'}${door}` : 'cloth'), pts, rads, 14, { cap: false, tone: on ? 1 : red ? [0.8, 0.12, 0.08] : [1.3, 1.2, 1] });
    for (const v of [0, 1]) f.tube('rubber', [[0, -0.045 - v * h + 0.018, 0], [0, -0.045 - v * h - 0.018, 0]], r * 0.66, 14, { tone: 1.2 });
    f.tube('ochre', [[0, -0.07 - h, 0], [0, -0.12 - h, 0], [0, -0.2 - h, 0]], [0.012, 0.02, 0.012], 7, { tone: [0.6, 0.3, 0.2] });
    if (text) write(f, text, [0, -0.04 - h / 2, r * 1.02], Math.min(r * 1.05, (h * 0.8) / [...text].length), { down: true, brush: true, tone: 0.02 });
  });
}

// a sign of painted metal w × h or round, on a steel pole h high: face(f) paints it, its middle at the origin
function posted(f, x, z, turn, high, face, { y = 0, state = 'normal', poles = [0], tone = 0.75 } = {}) {
  const S = STATES[state];
  const { jit } = f;
  f.within([x, y, z], [jit(S.lean * 0.4), turn, jit(S.lean * 0.5)], () => {
    for (const k of poles) f.tube('hull', [[k, -0.4, 0], [k, high, 0], [k, high + 0.03, 0]], [0.032, 0.032, 0.02], 12, { tone });
    f.within([0, high - 0.36, 0.045], FLAT, () => face(f));
  });
  for (const k of poles) drift(f, [x + k * Math.cos(turn), y - 0.03, z - k * Math.sin(turn)], 1, 0.9, 0.16 + 0.1 * S.snow, jit(2));
}
const plate = (f, pts, tone, z = 0) => f.tablet('hull', pts, 0.012, { z: z + 0.006, bevel: 0.003, tone });
const oblong = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
const rounded = (w, h, r = 0.05) => [[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([a, b], q) => Array.from({ length: 4 }, (_, i) => { const t = ((q - 1) * Math.PI) / 2 + (i / 3) * (Math.PI / 2); return [a * (w / 2 - r) + r * Math.cos(t), b * (h / 2 - r) + r * Math.sin(t)]; }));
// snow along the top edge of a sign, following it: straight and w wide at y, or round a disc of radius r
const caps = (f, w, y, k = 1, r = 0) => {
  const n = 13;
  const at = (t) => (r ? [r * Math.sin(t * (w / 2 / r)), r * Math.cos(t * (w / 2 / r)), 0.004] : [(t * w) / 2, y - (w < 0.12 ? Math.abs(t) * w * 0.5 : 0), 0.004]);
  const pts = Array.from({ length: n }, (_, i) => at((2 * i) / (n - 1) - 1));
  f.tube('snow', pts, pts.map((_, i) => 0.004 + 0.022 * k * Math.sqrt(Math.max(0, 1 - Math.abs((2 * i) / (n - 1) - 1) ** 3)) * (0.75 + 0.5 * f.lump(i * 0.6 + w * 9, y * 7))), 9);
};

// the red triangle standing on its point that says stop
export const stopSign = (f, x, z, turn, o = {}) => posted(f, x, z, turn, 2.3, () => {
  const tri = (s) => [[-0.4 * s, 0.24 * s], [0.4 * s, 0.24 * s], [0, -0.46 * s]].reverse();
  plate(f, tri(1), PAINT.white);
  plate(f, tri(0.93), PAINT.red, 0.004);
  write(f, '止まれ', [0, 0.1, 0.015], 0.155, { tone: 0.95 });
  caps(f, 0.78, 0.245);
}, o);
// a white disc ringed in red with a blue number
export const limitSign = (f, x, z, turn, n = '40', o = {}) => posted(f, x, z, turn, 2.3, () => {
  plate(f, disc(0.3), PAINT.white);
  plate(f, disc(0.285), PAINT.red, 0.003);
  plate(f, disc(0.215), PAINT.white, 0.006);
  write(f, n, [0, 0, 0.016], 0.3, { tone: [0.02, 0.05, 0.4], gap: 0.98 });
  caps(f, 0.4, 0.3, 0.9, 0.3);
}, o);
// a yellow lozenge with what to beware of drawn in black, its words on a plate under it
export function warning(f, x, z, turn, what = 'bear', o = {}) {
  const words = { bear: '熊出没注意', rocks: '落石注意', slip: '凍結注意' }[what];
  posted(f, x, z, turn, 2.5, () => {
    const d = (s) => [[0, -s], [s, 0], [0, s], [-s, 0]];
    plate(f, d(0.42), PAINT.black);
    plate(f, d(0.4), PAINT.yellow, 0.003);
    const ink = (pts) => f.slab('hull', pts, 0.002, { tone: PAINT.black });
    f.within([0, 0, 0.0135], FLAT, () => {
      if (what === 'bear') {
        // a bear on all fours
        ink([[-0.2, -0.02], [0.1, -0.02], [0.13, 0.1], [0.02, 0.15], [-0.14, 0.13], [-0.21, 0.06]]);
        ink([[0.08, 0.02], [0.24, 0.0], [0.25, 0.06], [0.17, 0.13], [0.09, 0.12]]);
        ink(disc(0.025, 8).map(([a, b]) => [a + 0.13, b + 0.135]));
        for (const px of [-0.18, -0.08, 0.01, 0.09]) ink([[px, -0.13], [px + 0.06, -0.13], [px + 0.055, 0], [px - 0.005, 0]]);
      } else if (what === 'rocks') {
        ink([[-0.24, -0.16], [-0.02, -0.16], [-0.12, 0.06], [-0.2, 0.16], [-0.24, 0.16]]);
        for (const [a, b, s] of [[-0.02, 0.09, 0.045], [0.09, 0.0, 0.055], [0.14, -0.13, 0.05], [0.03, -0.11, 0.035]]) ink(disc(s, 7).map(([p, q]) => [p + a, q * 0.85 + b]));
      } else {
        ink([[-0.1, 0.02], [0.1, 0.02], [0.12, 0.09], [-0.12, 0.09]]);
        ink([[-0.08, 0.09], [0.08, 0.09], [0.055, 0.17], [-0.055, 0.17]]);
        for (const s of [-0.08, 0.08]) for (let i = 0; i < 4; i++) { const q = (v) => s + 0.03 * Math.sin(v * 20); const [a, b] = [-0.02 - i * 0.045, -0.065 - i * 0.045]; ink([[q(b) - 0.012, b], [q(b) + 0.012, b], [q(a) + 0.012, a], [q(a) - 0.012, a]]); }
      }
    });
    f.within([0, -0.62, 0], FLAT, () => {
      plate(f, oblong(0.72, 0.2), PAINT.white);
      write(f, words, [0, 0, 0.0085], 0.13, { room: 0.66 });
    });
    caps(f, 0.09, 0.41, 0.9);
  }, o);
}
// a blue board that says which way is what: lines [name, km, 'left' | 'right' | 'on'], on two poles
export function direction(f, x, z, turn, lines, o = {}) {
  const [w, h] = [2.3, 0.44 * lines.length + 0.2];
  posted(f, x, z, turn, 2.4 + h / 2 + 0.36, () => {
    plate(f, rounded(w, h, 0.07), PAINT.white);
    plate(f, rounded(w - 0.05, h - 0.05, 0.055), PAINT.blue, 0.003);
    lines.forEach(([name, km, way], i) => {
      const y = h / 2 - 0.32 - i * 0.44;
      f.within([way === 'right' ? w / 2 - 0.24 : -w / 2 + 0.24, y, 0.0125], [0, 0, { left: Math.PI / 2, right: -Math.PI / 2, on: 0 }[way]], () => {
        f.slab('hull', [[-0.035, -0.14], [0.035, -0.14], [0.035, 0.04], [-0.035, 0.04]], 0.002, { tone: PAINT.white });
        f.slab('hull', [[-0.11, 0.03], [0.11, 0.03], [0, 0.15]], 0.002, { tone: PAINT.white });
      });
      write(f, name, [way === 'right' ? -0.28 : 0.02, y, 0.0125], 0.27, { tone: 0.95, room: 1.18 });
      write(f, String(km), [way === 'right' ? w / 2 - 0.62 : w / 2 - 0.36, y, 0.0125], 0.24, { tone: 0.95 });
    });
    caps(f, w - 0.1, h / 2);
  }, { poles: [-0.8, 0.8], ...o });
}
// the board where a town begins
export const townSign = (f, x, z, turn, name = '黒野町', o = {}) => posted(f, x, z, turn, 2.9, () => {
  plate(f, rounded(1.7, 0.72, 0.05), PAINT.white);
  // the town's own mark: a peak over a snow crystal's three strokes
  f.within([-0.58, 0, 0.007], FLAT, () => {
    f.slab('hull', [[-0.2, -0.05], [0.2, -0.05], [0.05, 0.2], [0, 0.13], [-0.06, 0.22]], 0.002, { tone: PAINT.blue });
    for (const a of [0, 1.047, 2.094]) f.plank('hull', [-0.1 * Math.cos(a), -0.16 - 0.1 * Math.sin(a), 0.001], [0.1 * Math.cos(a), -0.16 + 0.1 * Math.sin(a), 0.001], 0.02, 0.003, { n: [0, 0, 1], tone: PAINT.blue, bevel: 0.0005 });
  });
  write(f, name, [0.22, 0, 0.008], 0.34, { room: 1.1 });
  caps(f, 1.6, 0.36);
}, { poles: [-0.6, 0.6], ...o });
// an orange post with a round mirror that shows what is coming round the bend
export function mirror(f, x, z, turn, { y = 0, state = 'normal', two = false } = {}) {
  const S = STATES[state];
  const { jit } = f;
  f.within([x, y, z], [jit(S.lean * 0.4), turn, jit(S.lean * 0.5)], () => {
    f.tube('hull', [[0, -0.4, 0], [0, 2.9, 0], [0, 2.93, 0]], [0.045, 0.045, 0.02], 13, { tone: PAINT.orange });
    if (two) f.tube('hull', [[-0.36, 2.45, 0.05], [0, 2.45, 0.02], [0.36, 2.45, 0.05]], 0.022, 8, { tone: PAINT.orange });
    for (const k of two ? [-1, 1] : [0]) f.within([k * 0.36, 2.45, 0.09], [0.14, k * 0.5, 0], () => {
      f.tube('hull', [[0, 0, -0.05], [0, 0, 0], [0, 0, 0.035], [0, 0, 0.04], [0, 0, 0.02]], [0.12, 0.33, 0.36, 0.33, 0.325], 30, { tone: PAINT.orange, cap: false });
      f.tube('hull', [[0, 0, -0.052], [0, 0, -0.05]], 0.12, 16, { tone: PAINT.orange });
      f.sheet('puddle', (u, v) => { const [q, a] = [0.33 * v, u * TAU]; return [q * Math.cos(a), q * Math.sin(a), 0.02 + 0.045 * (1 - v * v)]; }, 30, 5, { w: 2, d: 0.4, tone: [5, 6.4, 7], spread: 0 });
      // its little hood
      f.sheet('hull', (u, v) => { const a = 0.35 + u * 2.44; return [0.375 * Math.cos(a), 0.375 * Math.sin(a), -0.02 + v * 0.17]; }, 16, 1, { w: 1, d: 0.2, tone: PAINT.orange });
      f.sheet('hull', (u, v) => { const a = 0.35 + u * 2.44; return [0.365 * Math.cos(a), 0.365 * Math.sin(a), -0.02 + v * 0.17]; }, 16, 1, { w: 1, d: 0.2, tone: PAINT.orange, flip: true });
      f.mantle([0, 0.37, 0.06], 0.42, 0.17, 0.09 * S.snow, FLAT, { nu: 9, nv: 5, sharp: 2.4, over: 0.01 });
    });
    f.within([0, 1.72, 0.05], FLAT, () => { plate(f, oblong(0.12, 0.44), PAINT.white); write(f, '注意', [0, 0, 0.008], 0.11, { down: true, tone: [0.6, 0.04, 0.03] }); });
  });
  drift(f, [x, y - 0.03, z], 1.1, 1, 0.2 + 0.1 * S.snow, jit(2));
}

// a round red post box on its foot, its slot under a hood
// a small letterbox on a wall, its middle at the frame's: painted tin, a flap over its slot, a lid with snow on it
export function letterbox(f, { tone = [0.62, 0.12, 0.09] } = {}) {
  f.block('hull', [0, 0, 0.07], [0.32, 0.24, 0.12], [0, 0, 0], { bevel: 0.015, tone });
  f.plank('hull', [-0.18, 0.125, 0.07], [0.18, 0.125, 0.07], 0.17, 0.014, { n: [0, 1, 0.3], bevel: 0.004, tone });
  f.block('hull', [0, 0.05, 0.136], [0.24, 0.05, 0.01], [-0.16, 0, 0], { bevel: 0.003, tone: tone.map((v) => v * 1.25) });
  f.block('void', [0, 0.022, 0.1315], [0.22, 0.014, 0.003], [0, 0, 0], { bevel: 0.001 });
  write(f, '郵便', [0, -0.055, 0.1312], 0.055, { tone: [1.1, 1.08, 1] });
  f.block('steel', [0.11, -0.06, 0.134], [0.022, 0.03, 0.006], [0, 0, 0], { bevel: 0.002, tone: 1.8 });
}

export function postBox(f, x, z, turn, y = 0) {
  f.within([x, y, z], [0, turn, 0], () => {
    const red = [0.95, 0.09, 0.06];
    f.tube('hull', [0, 0.05, 0.08, 0.1, 1.04, 1.07, 1.12, 1.15, 1.25, 1.31, 1.33].map((v) => [0, v, 0]), [0.24, 0.25, 0.24, 0.195, 0.195, 0.225, 0.23, 0.21, 0.17, 0.08, 0.02], 26, { tone: red });
    f.block('hull', [0, 0.98, 0.19], [0.24, 0.05, 0.08], FLAT, { bevel: 0.015, tone: red });
    f.block('void', [0, 0.935, 0.188], [0.18, 0.03, 0.03], FLAT, { bevel: 0.004 });
    f.sheet('hull', (u, v) => { const a = -0.42 + 0.84 * u; return [0.202 * Math.sin(a), 0.36 + 0.42 * v, 0.202 * Math.cos(a)]; }, 8, 1, { w: 0.2, d: 0.4, tone: red.map((c) => c * 0.8) });
    write(f, '郵便', [0, 0.72, 0.21], 0.1, { down: true, tone: 0.95 });
    write(f, '〒', [0, 0.52, 0.21], 0.12, { tone: 0.95 });
    f.mantle([0, 1.27, 0], 0.4, 0.4, 0.24, FLAT, { nu: 9, nv: 9, sharp: 2.2, over: 0.02 });
  });
  drift(f, [x, y - 0.03, z], 1.1, 1, 0.24, 1);
}
// a red hydrant tall enough to find in deep snow, its round sign on a pole over it
export function hydrant(f, x, z, turn, y = 0) {
  f.within([x, y, z], [0, turn, 0], () => {
    f.tube('hull', [0, 0.06, 0.08, 0.9, 0.93, 1.0, 1.06, 1.1].map((v) => [0, v, 0]), [0.15, 0.15, 0.085, 0.085, 0.12, 0.12, 0.08, 0.03], 18, { tone: PAINT.red });
    for (const k of [-1, 1]) f.tube('hull', [[0, 0.78, 0], [k * 0.13, 0.78, 0], [k * 0.14, 0.78, 0], [k * 0.19, 0.78, 0]], [0.05, 0.05, 0.065, 0.065], 13, { tone: PAINT.red });
    dab(f, [0, 1.09, 0], 0.2, 0.2, 0.14);
    f.tube('hull', [[0.42, -0.3, 0], [0.42, 2.75, 0]], 0.028, 10, { tone: PAINT.red });
    f.within([0.42, 2.45, 0.035], FLAT, () => {
      plate(f, disc(0.29), PAINT.white);
      plate(f, disc(0.27), PAINT.red, 0.003);
      write(f, '消火栓', [0, 0, 0.0125], 0.165, { tone: 0.95 });
      caps(f, 0.38, 0.29, 0.9, 0.29);
    });
  });
  drift(f, [x, y - 0.03, z], 1.2, 1, 0.2, 0.4);
}
// where the bus used to stop: a round sign on a pole in a block, its times on a plate, and a shelter of boards with a bench; solid at [0, -0.95, 2.6, 1.7]
export function busStop(f, x, z, turn, y = 0, name = '黒野町') {
  f.within([x, y, z], [0, turn, 0], () => {
    f.within([1.75, 0, 0.1], [0, 0.25, 0.02], () => {
      f.tube('concrete', [[0, -0.06, 0], [0, 0.1, 0], [0, 0.16, 0]], [0.28, 0.27, 0.2], 20);
      f.tube('hull', [[0, 0.1, 0], [0, 2.3, 0]], 0.026, 10, { tone: 0.8 });
      for (const k of [0, 1]) f.within([0, 2.02, k ? -0.03 : 0.03], [0, k * Math.PI, 0], () => {
        plate(f, disc(0.27), PAINT.white);
        plate(f, disc(0.25), PAINT.orange, 0.003);
        f.within([0, 0, 0.0115], FLAT, () => f.slab('hull', oblong(0.54, 0.15), 0.004, { tone: PAINT.white }));
        write(f, name, [0, 0, 0.0145], 0.11);
        write(f, 'バス', [0, 0.155, 0.012], 0.085, { tone: 0.95 });
      });
      f.block('hull', [0, 1.35, 0.034], [0.3, 0.46, 0.014], FLAT, { bevel: 0.004, tone: PAINT.white });
      f.fine(() => { for (let i = 0; i < 9; i++) f.plank('void', [-0.11, 1.5 - i * 0.038, 0.043], [-0.02 + 0.12 * f.r(), 1.5 - i * 0.038, 0.043], 0.011, 0.001, { n: [0, 0, 1], bevel: 0.0003 }); });
      dab(f, [0, 2.29, 0], 0.4, 0.08, 0.1);
    });
    // the shelter
    const [w, d] = [2.6, 1.5];
    f.within([0, 0, -0.95], FLAT, () => {
      box(f, 'concrete', [-w / 2 - 0.1, w / 2 + 0.1], [-0.3, 0.07], [-d / 2 - 0.1, d / 2 + 0.15], { bevel: 0.03 });
      for (const a of [-1, 1]) for (const b of [-1, 1]) f.plank('dark', [a * w / 2, 0, b * d / 2], [a * w / 2, b > 0 ? 2.35 : 2.12, b * d / 2], 0.11, 0.11, { n: [0, 0, 1], tone: 1.25 });
      for (let i = 0; i < 14; i++) f.plank('wood', [-w / 2 + ((i + 0.5) * w) / 14, 0.05, -d / 2], [-w / 2 + ((i + 0.5) * w) / 14, 2.12, -d / 2], w / 14 - 0.004, 0.024, { n: [0, 0, 1], tone: CEDAR.map((v) => v * (0.66 + f.jit(0.1))) });
      for (const k of [-1, 1]) for (let i = 0; i < 7; i++) f.plank('wood', [k * w / 2, 0.05, -d / 2 + ((i + 0.5) * d) / 8], [k * w / 2, 2.12 + 0.03 * i, -d / 2 + ((i + 0.5) * d) / 8], d / 8 - 0.004, 0.024, { n: [1, 0, 0], tone: CEDAR.map((v) => v * (0.66 + f.jit(0.1))) });
      f.plank('dark', [-w / 2 - 0.1, 2.36, d / 2], [w / 2 + 0.1, 2.36, d / 2], 0.13, 0.1, { n: [0, 0, 1], tone: 1.2 });
      f.within([0, 2.36, 0.1], [0.14, 0, 0], () => {
        box(f, 'corr', [-w / 2 - 0.3, w / 2 + 0.3], [0, 0.05], [-d / 2 - 0.3, d / 2 + 0.35], { bevel: 0.01, tone: 0.8 });
        f.mantle([0, 0.05, 0], w + 0.6, d + 0.6, 0.55, FLAT, { nu: 20, nv: 14, sharp: 5, over: 0.09 });
        f.icicles([-w / 2 - 0.25, 0, d / 2 + 0.36], [w / 2 + 0.25, 0, d / 2 + 0.36], 15, 0.4);
      });
      for (let i = 0; i < 3; i++) f.plank('wood', [-w / 2 + 0.12, 0.46, -d / 2 + 0.18 + i * 0.13], [w / 2 - 0.12, 0.46, -d / 2 + 0.18 + i * 0.13], 0.12, 0.035, { tone: 0.9 });
      for (const k of [-0.9, 0.9]) f.plank('dark', [k, 0.05, -d / 2 + 0.3], [k, 0.44, -d / 2 + 0.3], 0.3, 0.05, { n: [1, 0, 0], tone: 1.1 });
      f.within([0, 1.86, -d / 2 + 0.02], FLAT, () => { f.block('hull', [0, 0, 0], [1.3, 0.2, 0.012], FLAT, { bevel: 0.004, tone: PAINT.white }); write(f, '黒野町停留所', [0, 0, 0.0085], 0.15); });
    });
  });
  drift(f, [x + 1.7 * Math.sin(turn), y - 0.03, z], 2.6, 1.6, 0.3, turn);
}

// a small stone figure of the one who looks after travellers, in a red bib and cap, snow on its head
export function jizo(f, [x, y, z], turn = 0, k = 1) {
  f.within([x, y, z], [0, turn, 0], () => {
    f.block('stone', [0, 0.03, 0], [0.42, 0.24, 0.36], [0, f.jit(0.1), 0], { bevel: 0.03, wear: 0.02 });
    f.tube('stone', [0.14, 0.2, 0.36, 0.52, 0.6, 0.64].map((v) => [0, v, 0]), [0.13, 0.14, 0.125, 0.11, 0.085, 0.05], 15, { tone: 1.1 });
    f.stone('stone', [0, 0.74, 0.005], [0.19, 0.22, 0.19], FLAT, { round: 1, rough: 0.01, n: 6, tone: 1.15 });
    for (const s of [-1, 1]) f.stone('stone', [s * 0.095, 0.73, 0], [0.025, 0.07, 0.04], FLAT, { round: 1, n: 2, tone: 1.1 });
    // closed eyes, a small mouth
    f.fine(() => { for (const s of [-1, 1]) f.tube('void', [[s * 0.055, 0.745, 0.083], [s * 0.036, 0.738, 0.091], [s * 0.017, 0.744, 0.094]], 0.0035, 4); f.tube('void', [[-0.015, 0.69, 0.086], [0.015, 0.69, 0.086]], 0.003, 4); });
    f.sheet('cloth', (u, v) => { const a = -1.15 + 2.3 * u; const q = 0.1 + 0.055 * v; return [q * Math.sin(a), 0.63 - 0.2 * v * (1 - 0.4 * (2 * u - 1) ** 2), q * Math.cos(a) + 0.012]; }, 14, 5, { w: 0.3, d: 0.2, tone: [1.25, 0.12, 0.09] });
    f.tube('cloth', [0.77, 0.8, 0.85, 0.875].map((v) => [0, v, 0]), [0.102, 0.105, 0.075, 0.02], 15, { tone: [1.25, 0.12, 0.09] });
    f.stone('snow', [0, 0.885, 0], [0.2, 0.1, 0.2], FLAT, { round: 1, n: 5, rough: 0.04 });
  }, k);
}

// a beam lying along x, l metres each way, its middle at height at(t), t -1..1, deep across and tall
export function curved(f, kind, l, at, deep, tall, o = {}, n = 10) {
  for (let i = 0; i < n; i++) {
    const [a, b] = [(2 * i) / n - 1, (2 * (i + 1)) / n - 1];
    f.plank(kind, [a * l, at(a), 0], [b * l, at(b), 0], deep, tall, { n: [0, 1, 0], bevel: 0.008, ...o });
  }
}
// a gate of two pillars and two beams that a holy place begins with, w between its pillars and h under its lower beam; stone or painted red, a rope of straw with paper across it
export function torii(f, x, z, turn, { w = 3.6, h = 3.3, y = 0, red = true, rope = true, name = null, big = 1, feet = [0, 0] } = {}) {
  const { jit } = f;
  const [kind, tone] = red ? ['paint', [0.62, 0.105, 0.06]] : ['stone', 1];
  f.within([x, y, z], [0, turn, 0], () => {
    const P = w / 2;
    const R = (red ? 0.15 : 0.19) * big;
    for (const k of [-1, 1]) {
      const at = (v) => [k * (P + 0.16 * (1 - v / h)), v, 0];
      f.tube(kind, [at(Math.min(0, feet[(k + 1) / 2]) - 0.3), at(0.5), at(h * 0.6), at(h + 0.5)], [R * 1.12, R * 1.08, R, R * 0.93], 18, { tone, rough: 0.015 });
      f.tube(red ? 'rubber' : 'stone', [at(Math.min(0, feet[(k + 1) / 2]) - 0.2), at(0.34 * big)], R * 1.24, 18, { tone: 0.9 });
      if (red) f.block(kind, [k * (P + 0.02), h + 0.1, 0.09 + R * 0.6], [0.05, 0.22, 0.12], FLAT, { bevel: 0.01, tone });
    }
    f.block(kind, [0, h, 0], [w + 1.0, 0.24 * big, 0.17 * big], FLAT, { bevel: 0.02, tone });
    f.block(kind, [0, h + 0.36, 0], [0.24 * big, 0.5, 0.12 * big], FLAT, { bevel: 0.015, tone });
    // the two beams on top, curving up at their ends
    const L = w / 2 + 0.95;
    const rise = (t) => 0.24 * Math.abs(t) ** 2.6;
    for (const [v, tall, deep, l] of [[h + 0.7, 0.2, 0.22, L - 0.12], [h + 0.88, 0.17, 0.32, L]]) curved(f, kind, l, (t) => v + rise(t), deep * big, tall * (0.5 + 0.5 * big), { tone });
    curved(f, 'dark', L + 0.06, (t) => h + 0.985 + 0.06 * (big - 1) + rise(t), 0.42 * big, 0.05, { tone: 0.8 });
    f.sheet('snow', (u, v) => { const [t, s] = [2 * u - 1, 2 * v - 1]; const e = Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 5)) * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 14)); return [t * (L + 0.08), h + 0.98 + 0.06 * (big - 1) + rise(t) + 0.3 * e * (0.8 + 0.4 * f.lump(t * 4 + 7, 3)), s * 0.23 * big]; }, 34, 8, { w: 2 * L, d: 0.5, spread: 0.02 });
    f.icicles([-L * 0.55, h + 0.63, 0.06], [L * 0.55, h + 0.63, 0.06], 11, 0.35);
    if (rope) strawRope(f, [-P + 0.05, h - 0.06, 0.1 * big], [P - 0.05, h - 0.06, 0.1 * big], 0.26 * big, 0.055 * big, { n: Math.round(4 * big) });
    if (name) f.within([0, h + 0.35, 0.12 * big], [0.1, 0, 0], () => plaque(f, name, 0.36 * big, 0.66 * big, { down: true, thick: 0.04, snow: 0, back: false, tone: [0.3, 0.26, 0.24], ink: [0.8, 0.6, 0.22] }));
    for (const k of [-1, 1]) drift(f, [k * P, -0.03, 0.1], 1.6, 1.4, 0.3, jit(1));
  });
}
// a thick twisted rope of straw from a to b, zigzags of white paper hung from it
// paper lamps hung along a wire from p to q, lit at night
export function lanternLine(f, p, q, sag = 0.5, { gap = 1.5, r = 0.15, from = 0, burns = false } = {}) {
  const at = (t) => [mix(p[0], q[0], t), mix(p[1], q[1], t) - 4 * sag * t * (1 - t), mix(p[2], q[2], t)];
  f.tube('iron', Array.from({ length: 19 }, (_, i) => at(i / 18)), 0.008, 5, { cap: false });
  const n = Math.max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / gap));
  for (let i = 0; i < n; i++) { const [x, y, z] = at((i + 0.5) / n); paperLamp(f, [x, y - 0.11, z], { r, h: r * 2.5, text: null, night: !burns, red: (i + from) % 3 !== 1 }); }
}
export function strawRope(f, a, b, sag = 0.2, rad = 0.055, { paper = true, n = 4 } = {}) {
  const at = (t) => { const p = lerp(a, b, t); p[1] -= 4 * sag * t * (1 - t); return p; };
  for (const k of [0, 1, 2]) f.tube('ochre', Array.from({ length: 33 }, (_, i) => { const t = i / 32; const p = at(t); const q = t * 34 + (k * TAU) / 3; const s = rad * 0.55 * (0.45 + 0.55 * Math.sin(t * Math.PI)); return [p[0], p[1] + s * Math.sin(q), p[2] + s * Math.cos(q)]; }), (t) => rad * (0.45 + 0.5 * Math.sin(t * Math.PI)), 7, { tone: [1.15, 1.75, 2.7] });
  if (paper) for (let i = 0; i < n; i++) {
    const [x, y, z] = at((i + 0.5) / n);
    for (let j = 0; j < 4; j++) f.block('linen', [x + (j % 2 ? 0.045 : -0.02) + 0.02 * j, y - 0.12 - j * 0.1, z + 0.02], [0.1, 0.11, 0.003], [0.1, f.jit(0.4), j % 2 ? 0.32 : -0.32], { bevel: 0.001, tone: 1.6 });
  }
}
// a stone lantern: a foot, a round shaft, the box the flame stands in, a broad roof with turned-up corners and a drop on top; lit: a small flame in it
export function stoneLantern(f, [x, y, z], turn = 0, { k = 1, lit = true, snow = 1 } = {}) {
  f.within([x, y, z], [f.jit(0.02), turn, f.jit(0.02)], () => {
    const six = (pts, rads, o) => f.tube('stone', pts, rads, 6, o);
    six([[0, -0.2, 0], [0, 0.12, 0], [0, 0.18, 0]], [0.36, 0.35, 0.24]);
    f.tube('stone', [0.16, 0.2, 0.24, 0.62, 0.66, 0.7, 1.08, 1.12, 1.16].map((v) => [0, v, 0]), [0.19, 0.185, 0.14, 0.135, 0.165, 0.135, 0.14, 0.18, 0.2], 14);
    six([[0, 1.14, 0], [0, 1.24, 0], [0, 1.3, 0]], [0.2, 0.31, 0.31]);
    // the fire box: six posts between a floor and a lid, open between
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; f.block('stone', [0.2 * Math.cos(a), 1.46, 0.2 * Math.sin(a)], [0.07, 0.34, 0.07], [0, -a, 0], { bevel: 0.01 }); }
    f.tube(lit ? 'glow:akari' : 'void', [[0, 1.3, 0], [0, 1.62, 0]], 0.14, 6, { cap: false });
    six([[0, 1.6, 0], [0, 1.64, 0], [0, 1.68, 0], [0, 1.76, 0], [0, 1.88, 0], [0, 1.92, 0]], [0.3, 0.45, 0.46, 0.3, 0.13, 0.1], { tone: 0.95 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; f.stone('stone', [0.45 * Math.cos(a), 1.72, 0.45 * Math.sin(a)], [0.1, 0.11, 0.1], [0, -a, 0.4], { round: 0.8, n: 2 }); }
    f.tube('stone', [1.9, 1.96, 2.0, 2.06, 2.14, 2.22].map((v) => [0, v, 0]), [0.08, 0.13, 0.09, 0.1, 0.075, 0.01], 12);
    if (snow) f.tube('snow', [1.69, 1.7, 1.75, 1.8 + 0.06 * snow, 1.84 + 0.12 * snow, 1.86 + 0.13 * snow].map((v) => [0, v, 0]), [0.36, 0.42, 0.445, 0.38, 0.22, 0.06], 20, { rough: 0.05 });
    if (lit) f.mark('light', [0, 1.45, 0.5], { colour: 'candle', power: 1.6, reach: 5 });
  }, k);
  drift(f, [x, y - 0.03, z], 1.2 * k, 1.1 * k, 0.22, f.jit(1));
}

