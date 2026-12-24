// The small works of people: fences, gates, lamps, power poles, guardrails, markers, signs, windows, doors, roofs and cabins, each normal, snowed, crooked or destroyed

import { STATES } from './forge.js';
import { posts as stand, fallen } from './fences.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};

// a small cap of snow on a post, ledge or beam
export const dab = (f, p, w, d, t, rot = [0, 0, 0]) => f.mantle(p, w, d, t, rot, { nu: Math.min(14, Math.max(4, Math.round(w / 0.3))), nv: Math.min(10, Math.max(4, Math.round(d / 0.3))), over: 0.012, sharp: 4, lump: 3 });
// a drift banked along the foot of something
export const drift = (f, p, w, d, h, turn = 0) => f.mantle([p[0], p[1], p[2]], w * 1.12, d * 1.2, h * 1.15, [0, turn, 0], { over: 0, soft: true, lump: 0.9, nu: Math.min(26, Math.max(8, Math.round(w / 0.45))), nv: 9 });
// a bolt head on a face
const bolt = (f, p, dir, s = 0.018) => f.tube('iron', [p, add(p, dir, s * 0.7)], s, 6);
// a heap of broken boulders about p, s metres across, each sunk in the ground g(x, z)
export function heap(f, [x, z], s, g = () => 0) {
  const { r, jit } = f;
  for (const [a, d, k, tall] of [[0, 0, 1, 0.95], [0.6, 0.62, 0.62, 0.8], [2.5, 0.6, 0.7, 0.7], [4.1, 0.58, 0.55, 0.9], [5.3, 0.72, 0.4, 0.7], [1.6, 0.85, 0.3, 0.7], [3.3, 0.92, 0.26, 0.8]]) {
    const [px, pz, w] = [x + d * s * Math.cos(a), z + d * s * Math.sin(a), k * s];
    f.crag('rock', [px, g(px, pz) + 0.16 * w, pz], [w * (1.05 + jit(0.15)), w * tall, w * (0.85 + jit(0.12))], [jit(0.3), r() * TAU, jit(0.3)], { n: k > 0.5 ? 10 : 6, planes: 12 });
  }
}
// a wire hanging between two points
export function wire(f, p, q, sag, rad = 0.012, kind = 'iron') {
  const n = Math.max(6, Math.round(Math.hypot(...add(p, q, -1)) / 2.2));
  f.tube(kind, Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const m = lerp(p, q, t);
    return [m[0], m[1] - 4 * sag * t * (1 - t), m[2]];
  }), rad, 4, { cap: false });
}
// black rock behind a shaft's lining and across its foot, so no daylight gets in: h half its width, from y a down to b about the frame's middle
export function lightproof(f, h, a, b) {
  for (let s = 0; s < 4; s++) f.within([0, 0, 0], [0, (s * Math.PI) / 2, 0], () => f.block('void', [0, (a + b) / 2, h + 0.24], [2 * h + 0.6, a - b, 0.1], [0, 0, 0], { bevel: 0.002 }));
  f.block('void', [0, b, 0], [2 * h + 0.6, 0.1, 2 * h + 0.6], [0, 0, 0], { bevel: 0.002 });
}
// a chain of links from p to q
export function chain(f, p, q, size = 0.035) {
  const n = Math.max(2, Math.round(Math.hypot(...add(p, q, -1)) / (size * 1.55)));
  const d = unit(add(q, p, -1));
  for (let i = 0; i < n; i++) {
    const c = lerp(p, q, (i + 0.5) / n);
    f.along(c, d, () => f.within([0, 0, 0], [0, i % 2 ? Math.PI / 2 : 0, 0], () => f.tube('iron', Array.from({ length: 9 }, (_, k) => [0.45 * size * Math.cos((k / 8) * TAU), size * Math.sin((k / 8) * TAU), 0]), size * 0.14, 4, { cap: false })));
  }
}

// a fence along path ([x, z] points): 'board' pickets, wrought 'iron' on a stone kerb, or barbed 'wire'; ground(x, z) is its footing
export function fence(f, path, style, state = 'normal', ground = () => 0) {
  const S = STATES[state];
  const { r, jit } = f;
  const pts = stand(path, style);
  const H = style === 'board' ? 1.2 : style === 'iron' ? 1.65 : 1.25;
  const sway = r() * 9;
  const posts = pts.map(([x, z], i) => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const dir = unit([b[0] - a[0], 0, b[1] - a[1]]);
    const nor = [-dir[2], 0, dir[0]];
    // neighbours lean the same way
    const lean = S.lean * 1.4 * (Math.sin(i * 1.1 + sway) + 0.5 * jit(1));
    const up = unit([nor[0] * lean + dir[0] * jit(S.lean * 0.5), 1, nor[2] * lean + dir[2] * jit(S.lean * 0.5)]);
    const broken = r() < S.snap * 0.7;
    return { base: [x, ground(x, z), z], up, dir, nor, broken, h: broken ? H * (0.35 + 0.35 * r()) : H + 0.08 + jit(0.03) };
  });
  const on = (q, h, k = 0) => add(add(q.base, q.up, h), q.nor, k);
  for (const q of posts) {
    const top = on(q, q.h);
    if (style === 'iron') {
      f.plank('iron', on(q, -0.25), top, 0.07, 0.07, { n: q.nor, bevel: 0.008 });
      if (!q.broken) {
        f.stone('iron', add(top, q.up, 0.05), [0.12, 0.13, 0.12], [0, 0, 0], { round: 1, rough: 0.02, n: 3 });
        dab(f, add(top, q.up, 0.1), 0.1, 0.1, 0.06 * S.snow);
      }
    } else {
      if (style === 'wire') f.tube('bark', [on(q, -0.3), on(q, H * 0.4), top], [0.075, 0.068, 0.06], 8, { rough: 0.2 });
      else f.plank('wood', on(q, -0.3), top, 0.13, 0.13, { n: q.nor, snapB: q.broken ? 0.3 : 0, bevel: 0.014, tone: 0.8 });
      if (!q.broken) dab(f, add(top, q.up, 0.005), 0.16, 0.16, 0.09 * S.snow);
    }
  }
  for (let i = 0; i < posts.length - 1; i++) {
    let [a, b] = [posts[i], posts[i + 1]];
    const span = Math.hypot(...add(b.base, a.base, -1));
    const yaw = -Math.atan2(b.base[2] - a.base[2], b.base[0] - a.base[0]);
    const down = fallen(pts[i], pts[i + 1], state);
    if (down) {
      // this panel has fallen flat into the snow
      const side = r() < 0.5 ? 1 : -1;
      const flat = (q) => ({ ...q, base: add(q.base, [q.nor[0] * 0.15 * side, 0.02, q.nor[2] * 0.15 * side]), up: unit([q.nor[0] * side, 0.02 + 0.03 * r(), q.nor[2] * side]) });
      [a, b] = [flat(a), flat(b)];
    }
    // a fallen panel lies on the ground wherever that runs
    const lay = (p) => (down ? [p[0], ground(p[0], p[2]) + 0.04, p[2]] : p);
    const at = (t, h, k = 0) => {
      const p = lerp(on(a, h, k), on(b, h, k), t);
      p[1] -= 4 * t * (1 - t) * S.sag * 0.35 * (0.3 + h / H);
      return lay(p);
    };
    const nor = unit(add(a.nor, b.nor));
    if (style === 'board') {
      for (const h of [0.32, 0.9]) if (r() > S.gone * 0.5) f.plank('wood', at(-0.03, h, -0.085), at(1.03, h + jit(S.loose), -0.085), 0.09, 0.04, { n: nor, snap: S.snap * 0.5, seg: 2, tone: 0.85 });
      const n = Math.round(span / 0.142);
      for (let k = 0; k < n; k++) {
        if (r() < S.gone) continue;
        const t = (k + 0.5) / n;
        const slip = jit(S.loose);
        const h = H - 0.08 + jit(0.03);
        const top = at(t + slip * 0.9 + jit(S.loose * 0.6), h, -0.045);
        let cut = 0;
        f.plank('wood', at(t, 0.05 + jit(0.02), -0.045), top, 0.115 + jit(0.008), 0.022, { n: nor, snapB: (cut = r() < S.snap ? 0.35 : 0), snapA: 0, tone: 1 + jit(0.18) });
        if (!down && r() < 0.4 * S.snow && !cut) dab(f, top, 0.11, 0.05, 0.05 * S.snow, [0, yaw, 0]);
      }
    } else if (style === 'iron') {
      if (!down) {
        const n = Math.max(2, Math.round(span / 0.75));
        for (let k = 0; k < n; k++) {
          const p = lerp(a.base, b.base, (k + 0.5) / n);
          f.block('stone', [p[0], p[1] + 0.08, p[2]], [span / n - 0.015, 0.34, 0.34], [jit(S.lean * 0.15), yaw, jit(S.lean * 0.2)], { wear: 0.014, bevel: 0.03 });
        }
        const p = lerp(a.base, b.base, 0.5);
        f.mantle([p[0], p[1] + 0.25, p[2]], span, 0.32, 0.09 * S.snow, [0, yaw, 0], { over: 0.02, sharp: 5, nu: 8, nv: 5 });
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
        f.tube('iron', [at(t, 0.3), m, top], 0.011, 5, { cap: false });
        f.tube('iron', [add(top, u, -0.02), add(top, u, 0.03), add(top, u, 0.14)], [0.012, 0.026, 0.001], 5, { cap: false });
        // a ring between the two upper rails
        if (k % 2) f.fine(() => f.within(at(t + 0.5 / n, 1.35), [0, yaw, 0], () => f.tube('iron', Array.from({ length: 9 }, (_, j) => [0.05 * Math.cos((j / 8) * TAU), 0.05 * Math.sin((j / 8) * TAU), 0]), 0.007, 4, { cap: false })));
      }
    } else {
      for (const [j, h] of [0.35, 0.65, 0.95, 1.2].entries()) {
        const cut = r() < S.gone * 0.8;
        const [p, q] = [lay(on(a, Math.min(h, a.h - 0.03), 0.07)), lay(on(b, Math.min(h, b.h - 0.03), 0.07))];
        const end = cut ? lerp(p, q, 0.25 + 0.4 * r()) : q;
        if (cut) end[1] = ground(end[0], end[2]) + 0.02;
        const slack = (0.03 + S.sag * 0.7 * r() + 0.02 * j) * (down ? 0.1 : 1);
        wire(f, p, end, slack, 0.005);
        f.fine(() => {
          for (let t = 0.06; t < 1; t += 0.09) {
            const c = lerp(p, end, t);
            c[1] -= 4 * slack * t * (1 - t);
            for (const s of [-1, 1]) f.tube('iron', [add(c, [0.02 * s, -0.022, 0.01]), add(c, [-0.02 * s, 0.022, -0.01])], 0.0025, 3, { cap: false });
          }
        });
      }
    }
    const g = lerp(a.base, b.base, 0.5);
    drift(f, [g[0] + nor[0] * jit(0.15), g[1] - 0.03, g[2] + nor[2] * jit(0.15)], span * 1.08, 0.9 + 0.5 * S.snow * r(), (down ? 0.2 : 0.16) + 0.2 * S.snow * (0.5 + 0.5 * r()), yaw + jit(0.06));
  }
}

// a stone pier of coursed blocks, h high, with a moulded cap; broken ones end ragged with their stones at the foot
export function pier(f, x, z, w, h, state = 'normal', cap = true) {
  const S = STATES[state];
  const { r, jit } = f;
  const broken = state === 'destroyed' && r() < 0.75;
  const top = broken ? h * (0.45 + 0.2 * r()) : h;
  const lean = [jit(S.lean * 0.5), jit(0.02), jit(S.lean * 0.5)];
  f.within([x, 0, z], lean, () => {
    f.block('stone', [0, 0.1, 0], [w + 0.2, 0.5, w + 0.2], [0, 0, 0], { wear: 0.02, bevel: 0.05 });
    let y = 0.35;
    for (let c = 0; y < top - 0.05; c++) {
      const s = Math.min(0.26 + 0.12 * r(), top - y);
      const cut = 0.38 + 0.24 * r();
      for (const [m, len] of [[-w / 2 + (w * cut) / 2, w * cut], [w / 2 - (w * (1 - cut)) / 2, w * (1 - cut)]]) {
        if (broken && y > top - 0.4 && r() < 0.45) continue;
        const p = c % 2 ? [m, y + s / 2, jit(0.006)] : [jit(0.006), y + s / 2, m];
        const size = c % 2 ? [len - 0.012, s - 0.012, w] : [w, s - 0.012, len - 0.012];
        f.block('stone', p, size, [0, jit(S.loose), 0], { wear: 0.012, bevel: 0.025 });
      }
      y += s;
    }
    if (broken) {
      dab(f, [0, y - 0.02, 0], w * 0.9, w * 0.9, 0.14 * S.snow);
      return;
    }
    if (!cap) return;
    f.block('stone', [0, y + 0.06, 0], [w + 0.14, 0.12, w + 0.14], [0, 0, 0], { wear: 0.008 });
    f.block('stone', [0, y + 0.19, 0], [w + 0.28, 0.14, w + 0.28], [0, 0, 0], { wear: 0.01, bevel: 0.045 });
    f.block('stone', [0, y + 0.42, 0], [w + 0.1, 0.32, w + 0.1], [0, 0, 0], { taper: 0.72, wear: 0.006, bevel: 0.02 });
    f.stone('stone', [0, y + 0.7, 0], [0.3, 0.32, 0.3], [0, 0, 0], { round: 1, rough: 0.03, n: 4 });
    f.mantle([0, y + 0.25, 0], w + 0.24, w + 0.24, 0.15 * S.snow, [0, 0, 0], { over: 0.03, sharp: 5, nu: 7, nv: 7, bare: (a, b) => (Math.hypot(a, b) < 0.13 ? 0.6 : 1) });
    dab(f, [0, y + 0.83, 0], 0.22, 0.22, 0.08 * S.snow);
    if (S.snow > 1) for (const k of [-1, 1]) f.icicles([-w / 2, y + 0.13, k * (w / 2 + 0.12)], [w / 2, y + 0.13, k * (w / 2 + 0.12)], 5, 0.35);
  });
  if (broken) for (let i = 0; i < 9; i++) f.block('stone', [x + jit(1.3), 0.08 + 0.05 * r(), z + jit(1.3)], [0.2 + 0.3 * r(), 0.18 + 0.12 * r(), 0.2 + 0.2 * r()], [jit(0.6), r() * 3, jit(0.6)], { wear: 0.03, bevel: 0.035 });
  drift(f, [x, -0.02, z], w * 2.6, w * 2.4, 0.2 + 0.16 * S.snow, jit(1));
}

// a double wrought-iron gate between stone piers, its opening w wide
export function gateway(f, x, z, turn, state = 'normal', { w = 3.4, h = 2.5 } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  f.within([x, 0, z], [0, turn, 0], () => {
    for (const k of [-1, 1]) pier(f, k * (w / 2 + 0.42), 0, 0.72, h, state);
    for (const k of [-1, 1]) {
      const fallen = state === 'destroyed' && k > 0;
      const slack = state === 'normal' ? 0 : state === 'snowed' ? 0.02 : 0.11;
      const swing = { normal: 0.32, snowed: 0.12, crooked: 0.7, destroyed: 1.1 }[state] * (k > 0 ? 1 : 0.7);
      const L = w / 2 - 0.05;
      const place = fallen ? [[0.3, 0.14, 1.2], [-Math.PI / 2 + 0.1, 0.5, 0.05]] : [[k * (w / 2), 0.06, 0], [slack * k * 0.6, k < 0 ? swing : Math.PI - swing, -slack]];
      f.within(...place, () => {
        const top = (t) => h - 0.62 + 0.42 * t * t;
        const bar = (pts, rad = 0.02) => f.tube('iron', pts, rad, 6);
        bar([[0.04, 0.02, 0], [0.04, top(0) + 0.12, 0]], 0.028);
        bar([[L, 0.02, 0], [L, top(1) + 0.06, 0]], 0.026);
        for (const y of [0.1, 0.52, 1.12, 1.34]) f.plank('iron', [0.04, y, 0], [L, y, 0], 0.045, 0.022, { n: [0, 0, 1], bevel: 0.005 });
        bar(Array.from({ length: 11 }, (_, i) => [mix(0.04, L, i / 10), top(i / 10), 0]), 0.019);
        const n = Math.round(L / 0.125);
        for (let i = 1; i < n; i++) {
          if (r() < S.gone * 0.4) continue;
          const px = mix(0.04, L, i / n);
          const y = top(i / n) + 0.1 + (i % 2) * 0.07;
          const bend = jit(r() < S.snap * 0.5 ? 0.1 : S.loose * 0.3);
          f.tube('iron', [[px, 0.1, 0], [px + bend * 0.4, 0.9, bend], [px, y, 0]], 0.0115, 5, { cap: false });
          f.tube('iron', [[px, y - 0.02, 0], [px, y + 0.035, 0], [px, y + 0.17, 0]], [0.012, 0.03, 0.001], 5, { cap: false });
        }
        f.plank('iron', [0.05, 0.31, -0.008], [L - 0.01, 0.31, -0.008], 0.4, 0.008, { n: [0, 0, 1], bevel: 0.002, tone: 0.85 });
        // rings between the middle rails, and a pair of scrolls under the arch
        const m = Math.max(3, Math.round(L / 0.21));
        for (let i = 0; i < m; i++) f.within([mix(0.04, L, (i + 0.5) / m), 1.23, 0], [0, 0, 0], () => f.tube('iron', Array.from({ length: 13 }, (_, j) => [0.088 * Math.cos((j / 12) * TAU), 0.088 * Math.sin((j / 12) * TAU), 0]), 0.009, 5, { cap: false }));
        for (const s of [-1, 1]) f.tube('iron', Array.from({ length: 22 }, (_, j) => {
          const a = (j / 21) * 2.6 * Math.PI;
          const q = 0.2 * (1 - (j / 21) * 0.8);
          return [L / 2 + s * (0.21 - q * Math.cos(a)), 1.62 + q * Math.sin(a), 0.012];
        }), 0.01, 5, { cap: false });
        f.block('iron', [L - 0.05, 1.23, 0], [0.13, 0.19, 0.07], [0, 0, 0], { bevel: 0.01 });
        f.tube('iron', Array.from({ length: 11 }, (_, j) => [L - 0.05 + 0.055 * Math.sin((j / 10) * TAU), 1.12 - 0.055 + 0.055 * Math.cos((j / 10) * TAU), 0.05]), 0.008, 5, { cap: false });
        for (const y of [0.4, 1.5]) f.tube('iron', [[0.04, y - 0.06, 0], [0.04, y + 0.06, 0]], 0.042, 8);
        for (const y of [0.545, 1.365]) f.mantle([L / 2, y, 0], L - 0.05, 0.04, 0.035 * S.snow, [0, 0, 0], { nu: 12, nv: 4, over: 0.01, sharp: 3 });
        if (S.snow > 1) f.icicles([0.1, 1.1, 0], [L - 0.1, 1.1, 0], 9, 0.22);
      });
    }
    if (S.snow > 1) drift(f, [0, -0.02, 0.4], w, 1.4, 0.32, 0);
  });
}

// a tall steel street lamp whose arm reaches out along +z over the way; destroyed, it has snapped and its head lies in the snow
export function mast(f, x, z, turn, state = 'normal', { h = 6.4, colour = 'sodium', y = 0, on = true, low = () => 0 } = {}) {
  const S = STATES[state];
  const { jit } = f;
  const broken = state === 'destroyed';
  const head = (p, rot, lit) => f.within(p, rot, () => {
    // a flat hood with a ribbed back, a deep rim and the lamp glass under it
    f.block('steel', [0, 0.05, 0.02], [0.34, 0.1, 0.78], [0, 0, 0], { bevel: 0.035, taper: 0.72 });
    f.block('iron', [0, -0.02, 0.06], [0.38, 0.05, 0.64], [0, 0, 0], { bevel: 0.015 });
    for (let i = 0; i < 5; i++) f.plank('steel', [-0.1, 0.11, -0.2 + i * 0.1], [0.1, 0.11, -0.2 + i * 0.1], 0.03, 0.05, { bevel: 0.006 });
    f.block(lit ? `glow:${colour}` : 'glow:dead', [0, -0.055, 0.08], [0.27, 0.05, 0.5], [0, 0, 0], { bevel: 0.015 });
    if (!broken) f.mantle([0, 0.1, 0.02], 0.36, 0.8, 0.1 * S.snow, [0, 0, 0], { nu: 7, nv: 10, sharp: 3, over: 0.02 });
    if (S.snow > 1.2) f.icicles([-0.17, -0.05, 0.38], [0.17, -0.05, 0.38], 5, 0.3);
  });
  f.within([x, y, z], [jit(S.lean * 0.35), turn, jit(S.lean * 0.45)], () => {
    f.block('concrete', [0, 0.02, 0], [0.62, 0.56, 0.62], [0, 0.1, 0], { bevel: 0.05, wear: 0.02 });
    f.block('steel', [0, 0.32, 0], [0.4, 0.05, 0.4], [0, 0, 0], { bevel: 0.01 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) bolt(f, [a * 0.15, 0.34, b * 0.15], [0, 1, 0], 0.026);
    const cut = broken ? 2.3 : h;
    const bend = state === 'crooked' ? 0.5 : 0;
    const at = (v) => [bend * Math.max(0, (v - 1.5) / (h - 1.5)) ** 2, v, 0];
    const ys = [0.3, 0.42, 0.46, 1.3, 1.36, 1.42, 2.3, 3.6, 5, h].filter((v) => v <= cut + 1e-6);
    f.tube('steel', ys.map(at), ys.map((v) => (v < 0.45 ? 0.15 : v < 1.35 ? 0.118 : 0.1 - 0.045 * (v / h))), 12);
    // the hatch, the band and the number plate
    f.block('iron', [0, 0.86, 0.115], [0.13, 0.42, 0.03], [0, 0, 0], { bevel: 0.01 });
    f.tube('iron', [[0, 2.02, 0], [0, 2.1, 0]], 0.1, 12);
    f.block('paint', [0, 1.72, 0.1], [0.15, 0.2, 0.012], [0, 0, 0], { tone: [0.9, 0.62, 0.1] });
    if (broken) {
      const k = h / 6.4;
      const [a, b] = [low(3.9 * k, 0.95 * k), low(5 * k, 1.2 * k)];
      f.tube('steel', [[0, 2.2, 0], [0.35 * k, 2.5, 0.12], [2 * k, 1.35 + 0.5 * a, 0.5 * k], [3.9 * k, 0.16 + a, 0.95 * k], [4.7 * k, 0.1 + b, 1.15 * k]], [0.09, 0.085, 0.08, 0.07, 0.06], 10);
      head([5.05 * k, 0.1 + b, 1.25 * k], [0.12, 1.2, 0.35], false);
      drift(f, [4.6 * k, b - 0.05, 1.2 * k], 2.2, 1.3, 0.3, 0.3);
      return;
    }
    const [ax] = at(h);
    f.tube('steel', [[ax, h - 0.05, 0], [ax, h + 0.28, 0.16], [ax, h + 0.5, 0.62], [ax, h + 0.56, 1.3], [ax, h + 0.52, 1.75]], [0.055, 0.052, 0.046, 0.042, 0.04], 9);
    f.tube('iron', [[ax, h - 0.75, 0], [ax, h - 0.2, 0.36], [ax, h + 0.46, 0.7]], 0.018, 6);
    head([ax, h + 0.48, 2.05], [0.06, 0, jit(S.lean)], on);
    if (on) f.mark('lamp', [ax, h + 0.1, 2.1], { colour, power: 58 * (h / 6.4) ** 2, reach: 24, halo: 1.9, down: h, up: 0.32 });
  });
  drift(f, [x, y - 0.03, z], 1.6, 1.5, 0.14 + 0.12 * S.snow, jit(2));
}

// a fluorescent light: a steel channel l long with two bare tubes in it behind a wire guard, facing the frame's +z; dead ones stay dark
export function tubes(f, p, rot, l = 1.6, { colour = 'tube', power = 9, reach = 11, dead = false, guard = true, glow = 1 } = {}) {
  f.within(p, rot, () => {
    f.block('steel', [0, 0, 0.02], [l, 0.19, 0.07], [0, 0, 0], { bevel: 0.015 });
    for (const k of [-1, 1]) {
      f.tube(dead ? 'glow:dead' : `glow:${colour}`, [[-l / 2 + 0.07, k * 0.045, 0.085], [l / 2 - 0.07, k * 0.045, 0.085]], 0.02, 8);
      f.block('iron', [k * (l / 2 - 0.035), 0, 0.08], [0.06, 0.18, 0.08], [0, 0, 0], { bevel: 0.012 });
      f.block('iron', [k * l * 0.3, 0, -0.05], [0.05, 0.1, 0.12], [0, 0, 0], { bevel: 0.008 });
    }
    if (guard) f.fine(() => {
      const n = Math.max(3, Math.round(l / 0.22));
      for (let i = 1; i < n; i++) f.tube('iron', [[-l / 2 + (i * l) / n, -0.09, 0.05], [-l / 2 + (i * l) / n, -0.07, 0.13], [-l / 2 + (i * l) / n, 0.07, 0.13], [-l / 2 + (i * l) / n, 0.09, 0.05]], 0.005, 4, { cap: false });
      for (const y of [-0.05, 0.05]) f.tube('iron', [[-l / 2 + 0.05, y, 0.135], [l / 2 - 0.05, y, 0.135]], 0.005, 4, { cap: false });
    });
    if (!dead) f.mark('lamp', [0, 0, 0.4], { colour, power: power * Math.min(1.6, l), reach, halo: (0.5 + 0.45 * l) * glow, up: 0 });
  });
}

// a timber power pole with two cross arms, braces, insulators and step irons; returns where its wires hang from
export function pylon(f, x, z, turn, state = 'normal', { h = 8, y = 0, can = false } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const hang = [];
  const broken = state === 'destroyed';
  f.within([x, y, z], [jit(S.lean * 0.5), turn, jit(S.lean * 0.7)], () => {
    const shaft = (a, b, o) => f.tube('bark', Array.from({ length: 8 }, (_, i) => [0.03 * Math.sin(i * 1.7), mix(a, b, i / 7), 0.03 * Math.cos(i * 2.1)]), (t) => mix(0.17, 0.115, mix(a, b, t) / h), 10, { rough: 0.12, ...o });
    const cut = 2.6;
    const top = () => {
      for (const [j, v] of [h - 0.45, h - 1.35].entries()) {
        const W = j ? 1.5 : 2.1;
        f.plank('wood', [-W / 2, v, 0.15], [W / 2, v + jit(S.lean * 0.4), 0.15], 0.13, 0.1, { n: [0, 0, 1], snapB: broken ? 0.4 : 0, tone: 0.7 });
        for (const k of [-1, 1]) f.plank('iron', [0, v - 0.5, 0.15], [k * W * 0.32, v - 0.05, 0.19], 0.04, 0.01, { n: [0, 0, 1] });
        dab(f, [0, v + 0.065, 0.15], W, 0.11, 0.08 * S.snow);
        for (const k of j ? [-1, 1] : [-1, -0.45, 1]) {
          const px = (k * (W - 0.2)) / 2;
          f.tube('iron', [[px, v + 0.05, 0.15], [px, v + 0.14, 0.15]], 0.012, 5);
          f.tube('china', [[px, v + 0.12, 0.15], [px, v + 0.14, 0.15], [px, v + 0.17, 0.15], [px, v + 0.18, 0.15], [px, v + 0.21, 0.15], [px, v + 0.25, 0.15]], [0.035, 0.05, 0.05, 0.028, 0.042, 0.02], 8);
          if (S.snow > 1) f.icicles([px - 0.15, v - 0.06, 0.15], [px + 0.15, v - 0.06, 0.15], 2, 0.3);
          hang.push(f.out([px, v + 0.19, 0.15]));
        }
      }
      if (can) {
        f.tube('steel', [[0.02, h - 2.7, -0.42], [0.02, h - 2.66, -0.42], [0.02, h - 1.9, -0.42], [0.02, h - 1.84, -0.42], [0.02, h - 1.78, -0.42]], [0.24, 0.26, 0.26, 0.28, 0.12], 14);
        for (let i = 0; i < 9; i++) f.within([0.02, h - 2.3, -0.42], [0, 1.9 + i * 0.28, 0], () => f.plank('steel', [0, -0.28, 0.3], [0, 0.28, 0.3], 0.012, 0.09, { n: [0, 0, 1] }));
        for (const k of [-1, 1]) f.tube('china', [[0.02 + 0.1 * k, h - 1.8, -0.42], [0.02 + 0.1 * k, h - 1.7, -0.42], [0.02 + 0.1 * k, h - 1.62, -0.42]], [0.03, 0.04, 0.015], 7);
        dab(f, [0.02, h - 1.8, -0.42], 0.42, 0.42, 0.12 * S.snow);
      }
      dab(f, [0, h, 0], 0.2, 0.2, 0.1 * S.snow);
    };
    if (broken) {
      shaft(-0.4, cut, { rough: 0.2 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        f.plank('wood', [0.1 * Math.cos(a), cut - 0.15, 0.1 * Math.sin(a)], [0.09 * Math.cos(a), cut + 0.1 + 0.5 * r(), 0.09 * Math.sin(a)], 0.06, 0.03, { snapB: 0.25, tone: 1.5 });
      }
      f.within([0.2, cut - 0.1, 0.1], [0, 0.5, -1.95], () => f.within([0, -cut, 0], [0, 0, 0], () => {
        shaft(cut + 0.1, h);
        top();
      }));
    } else {
      shaft(-0.4, h);
      top();
      f.fine(() => {
        for (let i = 0; i < 9; i++) f.tube('iron', [[(i % 2 ? 1 : -1) * 0.12, 1.6 + i * 0.42, 0], [(i % 2 ? 1 : -1) * 0.3, 1.6 + i * 0.42, 0]], 0.01, 5);
        f.plank('steel', [0, 1.75, 0.165], [0, 2.02, 0.165], 0.18, 0.006, { n: [0, 0, 1] });
      });
    }
  });
  drift(f, [x, y - 0.03, z], 1.6, 1.4, 0.15 + 0.16 * S.snow, jit(2));
  return hang;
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
// a steel guardrail through pts ([x, y, z] on the ground): a pressed W beam on posts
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
  const W = [[-0.155, 0], [-0.13, 0.045], [-0.09, 0.075], [-0.055, 0.045], [-0.03, 0], [0, -0.012], [0.03, 0], [0.055, 0.045], [0.09, 0.075], [0.13, 0.045], [0.155, 0]];
  const pieces = state === 'destroyed' ? [[0, 0.38], [0.6, 1]] : [[0, 1]];
  for (const [t0, t1] of pieces) {
    const [a, b] = [Math.round(t0 * (run.length - 1)), Math.round(t1 * (run.length - 1))];
    if (b <= a) continue;
    for (const flip of [false, true])
      f.sheet('steel', (u, v) => {
        const k = mix(a, b, u);
        const i = Math.min(run.length - 2, Math.floor(k));
        const p = lerp(mid[i], mid[i + 1], k - i);
        const [h, d] = W[Math.round(v * 10)];
        const droop = state === 'destroyed' ? 0.5 * Math.abs(u - (t0 ? 1 : 0)) ** 3 : 0;
        return add(add(p, nor[i], 0.08 + d - (flip ? 0.005 : 0)), [0, h - droop, 0]);
      }, b - a, 10, { w: (b - a) * 0.5, d: 0.5, flip });
    crest(f, (u) => {
      const k = mix(a, b, u);
      const i = Math.min(run.length - 2, Math.floor(k));
      const droop = state === 'destroyed' ? 0.5 * Math.abs(u - (t0 ? 1 : 0)) ** 3 : 0;
      return [add(add(lerp(mid[i], mid[i + 1], k - i), nor[i], 0.1), [0, 0.155 - droop, 0]), nor[i]];
    }, (b - a) * 0.5, 0.1, 0.055 * S.snow);
  }
  for (let i = 0; i < run.length; i += 4) {
    if (r() < S.gone * 0.5) continue;
    const p = add(run[i], nor[i], dent(i) * 0.6);
    const yaw = Math.atan2(nor[i][0], nor[i][2]);
    f.block('steel', add(p, [0, 0.28, 0]), [0.1, 0.98, 0.14], [jit(S.lean * 0.4) + dent(i), yaw, jit(S.lean * 0.3)], { bevel: 0.012 });
    f.block('steel', add(add(p, [0, 0.62, 0]), nor[i], 0.06), [0.12, 0.28, 0.06], [0, yaw, 0], { bevel: 0.01 });
    for (const y of [0.56, 0.68]) f.fine(() => bolt(f, add(add(mid[i], [0, y - 0.62, 0]), nor[i], 0.07), nor[i], 0.02));
    dab(f, add(p, [0, 0.77, 0]), 0.14, 0.2, 0.09 * S.snow, [0, yaw, 0]);
  }
}

// a roadside marker: a squared post with red bands and a reflector, wedged in stones
export function marker(f, x, z, turn, state = 'normal', { y = 0 } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const h = state === 'destroyed' ? 1.15 : 2.2;
  f.within([x, y, z], [jit(S.lean * 0.8), turn, jit(S.lean * 0.8)], () => {
    f.plank('wood', [0, -0.4, 0], [0, h, 0], 0.11, 0.1, { n: [0, 0, 1], bevel: 0.012, snapB: state === 'destroyed' ? 0.3 : 0 });
    for (const [a, b] of [[1.45, 1.62], [1.78, 2.02]]) if (b < h) f.plank('paint', [0, a, 0], [0, b, 0], 0.118, 0.108, { n: [0, 0, 1], bevel: 0.012, tone: [1.15, 0.16, 0.1] });
    if (h > 2) {
      f.tube('iron', [[0, 1.7, 0.052], [0, 1.7, 0.066]], [0.045, 0.04], 10);
      f.within([0, 1.7, 0.068], [0, 0, 0], () => f.pane('sodium', Array.from({ length: 10 }, (_, i) => [0.03 * Math.cos((i / 10) * TAU), 0.03 * Math.sin((i / 10) * TAU)])));
      dab(f, [0, h, 0], 0.12, 0.11, 0.09 * S.snow);
    } else f.plank('wood', [0.2, 0.08, 0.3], [1.1, 0.12, 0.75], 0.11, 0.1, { snapA: 0.3, tone: 0.95 });
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + r();
    f.stone('rock', [x + 0.2 * Math.cos(a), y + 0.04, z + 0.2 * Math.sin(a)], [0.2 + 0.1 * r(), 0.18, 0.18 + 0.1 * r()], [r(), r() * 3, r()], { n: 2, round: 0.6, rough: 0.12 });
  }
  drift(f, [x, y - 0.03, z], 1, 0.9, 0.12 + 0.12 * S.snow, jit(2));
}

// a hanging board sign: two round posts, a beam, chains, four planks and icicles; marks 'sign' where its lettering goes
export function signboard(f, x, z, turn, state = 'normal', { w = 3, h = 0.8, y = 2.7, name = 'sign', lit = false } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const wreck = state === 'destroyed';
  f.within([x, 0, z], [0, turn, 0], () => {
    const P = w / 2 + 0.45;
    const top = y + 0.75;
    for (const k of [-1, 1]) {
      const cut = wreck && k > 0;
      const l = [jit(S.lean * 0.3), jit(S.lean * 0.3)];
      const at = (v) => [k * P + l[0] * v, v, l[1] * v];
      f.tube('bark', [at(-0.4), at(1), at(2), at(cut ? 1.3 : top + 0.12)], [0.15, 0.14, 0.13, 0.12], 10, { rough: 0.15 });
      if (!cut) f.plank('wood', [k * P - k * 0.03, top - 0.75, 0], [k * P - k * 0.6, top - 0.08, 0], 0.09, 0.08, { n: [0, 0, 1], tone: 0.75 });
      for (const v of [0.25, 0.4]) f.tube('iron', [at(v - 0.02), at(v + 0.02)], 0.152, 10);
      dab(f, at((cut ? 1.3 : top + 0.12)), 0.26, 0.26, 0.13 * S.snow);
      drift(f, [k * P, -0.03, 0], 1.6, 1.3, 0.18 + 0.15 * S.snow, jit(1));
    }
    if (wreck) f.tube('bark', [[-P - 0.2, top, 0], [0, top * 0.62, 0.15], [P * 0.9, 0.25, 0.5]], [0.1, 0.095, 0.09], 9, { rough: 0.15 });
    else {
      f.tube('bark', [[-P - 0.3, top, 0], [0, top - S.sag * 0.4, 0], [P + 0.3, top, 0]], 0.1, 9, { rough: 0.15 });
      f.mantle([0, top + 0.07, 0], 2 * P + 0.4, 0.17, 0.15 * S.snow, [0, 0, 0], { nu: 16, nv: 5, over: 0.02, sharp: 3 });
    }
    // two enamel shades on swan necks, leaning out from the beam to light the words
    if (lit && !wreck) for (const k of [-1, 1]) {
      const px = k * w * 0.27;
      f.tube('iron', [[px, top + 0.08, 0.02], [px, top + 0.36, 0.1], [px, top + 0.46, 0.38], [px, top + 0.36, 0.62], [px, top + 0.24, 0.68]], 0.018, 7);
      f.block('iron', [px, top + 0.1, 0.02], [0.14, 0.05, 0.14], [0, 0, 0], { bevel: 0.01 });
      f.within([px, top + 0.24, 0.68], [0.5, 0, 0], () => {
        f.tube('iron', [[0, 0.04, 0], [0, 0.02, 0], [0, -0.03, 0], [0, -0.1, 0], [0, -0.115, 0]], [0.03, 0.055, 0.075, 0.17, 0.175], 16, { cap: false });
        f.stone('glow:sodium', [0, -0.07, 0], [0.13, 0.12, 0.13], [0, 0, 0], { round: 1, rough: 0, n: 4 });
        f.mantle([0, 0.0, 0], 0.26, 0.26, 0.06 * S.snow, [0, 0, 0], { nu: 7, nv: 7, sharp: 2.4, over: 0.01 });
      });
      f.mark('lamp', [px, top - 0.02, 0.85], { colour: 'sodium', power: 7, reach: 8, halo: 0.8, up: 0.18 });
    }
    const board = () => {
      for (let i = 0; i < 4; i++) {
        const v = h / 2 - (i + 0.5) * (h / 4);
        if (wreck && i === 1) continue;
        f.plank('wood', [-w / 2 + jit(0.03), v, 0], [w / 2 + jit(0.03), v + jit(S.loose), 0], h / 4 - 0.012, 0.06, { n: [0, 0, 1], bevel: 0.012, snapB: r() < S.snap ? 0.4 : 0, tone: 0.72 });
      }
      for (const k of [-1, 1]) f.plank('iron', [k * (w / 2 - 0.22), -h / 2 - 0.02, 0.036], [k * (w / 2 - 0.22), h / 2 + 0.1, 0.036], 0.06, 0.01, { n: [0, 0, 1] });
      for (const k of [-1, 1]) for (const v of [-0.3, -0.1, 0.1, 0.3]) bolt(f, [k * (w / 2 - 0.22), v * h, 0.04], [0, 0, 1], 0.02);
      f.mantle([0, h / 2, 0], w, 0.07, 0.1 * S.snow, [0, 0, 0], { nu: 14, nv: 5, over: 0.02, sharp: 3 });
      if (!wreck) f.icicles([-w / 2 + 0.05, -h / 2, 0], [w / 2 - 0.05, -h / 2, 0], Math.round(w * 4), 0.5);
      f.mark(name, [0, 0, 0.034], { w, h });
    };
    if (wreck) f.within([0.3, 0.2, 0.9], [-1.25, 0.25, 0.06], board);
    else {
      const tilt = state === 'crooked' ? 0.3 : jit(S.lean * 0.3);
      const c = [0, y - (state === 'crooked' ? 0.25 : 0), 0];
      f.within(c, [jit(0.05), 0, -tilt], board);
      for (const k of [-1, 1]) {
        const ex = k * (w / 2 - 0.22);
        const q = [ex * Math.cos(tilt), c[1] - ex * Math.sin(tilt) + (h / 2 + 0.1) * Math.cos(tilt), 0];
        if (state === 'crooked' && k > 0) chain(f, [ex, top - 0.08, 0], [ex + 0.02, top - 0.6, 0.02]);
        else chain(f, [ex, top - 0.08, 0], q);
      }
    }
  });
}

// a framed window at p in a wall turned by ry: casings, a sill with snow, bars and a pane that glows when lit, shutters if wanted
export function windowed(f, p, ry, w, h, { lit = true, state = 'normal', shutters = false, bars = [2, 3], kind = 'wood', tone = 0.9, colour = 'window' } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const wreck = state === 'destroyed';
  f.within(p, [0, ry, 0], () => {
    f.within([0, 0, -0.07], [0, 0, 0], () => f.pane(lit ? colour : 'dead', [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]));
    const c = 0.12;
    for (const k of [-1, 1]) {
      f.plank(kind, [k * (w / 2 + c / 2 - 0.01), -h / 2 - 0.02, 0.02], [k * (w / 2 + c / 2 - 0.01), h / 2 + 0.02, 0.02], c, 0.17, { n: [0, 0, 1], tone });
      f.plank(kind, [k * (w / 2 - 0.02), -h / 2, -0.03], [k * (w / 2 - 0.02), h / 2, -0.03], 0.05, 0.06, { n: [0, 0, 1], tone: tone * 0.9 });
      f.plank(kind, [-w / 2, k * (h / 2 - 0.02), -0.03], [w / 2, k * (h / 2 - 0.02), -0.03], 0.05, 0.06, { n: [0, 0, 1], tone: tone * 0.9 });
    }
    f.plank(kind, [-w / 2 - c - 0.05, h / 2 + 0.07, 0.03], [w / 2 + c + 0.05, h / 2 + 0.07 + jit(S.loose), 0.03], 0.15, 0.2, { n: [0, 0, 1], tone });
    f.plank(kind, [-w / 2 - c - 0.05, -h / 2 - 0.05, 0.07], [w / 2 + c + 0.05, -h / 2 - 0.05, 0.07], 0.24, 0.06, { n: [0, 1, 0.15], tone });
    for (let i = 1; i < bars[0]; i++) if (!wreck || r() < 0.4) f.plank(kind, [-w / 2 + (i * w) / bars[0], -h / 2, -0.045], [-w / 2 + (i * w) / bars[0], h / 2, -0.045], 0.032, 0.035, { n: [0, 0, 1], tone, snap: S.snap });
    for (let i = 1; i < bars[1]; i++) if (!wreck || r() < 0.4) f.plank(kind, [-w / 2, -h / 2 + (i * h) / bars[1], -0.045], [w / 2, -h / 2 + (i * h) / bars[1], -0.045], 0.032, 0.035, { n: [0, 0, 1], tone, snap: S.snap });
    f.mantle([0, -h / 2 - 0.02, 0.09], w + 0.3, 0.19, 0.09 * S.snow, [0, 0, 0], { nu: 9, nv: 5, sharp: 3.5, over: 0.015 });
    dab(f, [0, h / 2 + 0.145, 0.05], w + 0.32, 0.17, 0.07 * S.snow);
    if (S.snow > 1) f.icicles([-w / 2, h / 2 + 0.02, 0.1], [w / 2, h / 2 + 0.02, 0.1], 4, 0.25);
    if (wreck) for (let i = 0; i < 2; i++) f.plank('wood', [-w / 2 - 0.15, jit(h * 0.3), 0.13], [w / 2 + 0.15, jit(h * 0.3), 0.13], 0.17, 0.025, { n: [0, 0, 1], snap: 0.4 });
    if (!shutters) return;
    for (const k of [-1, 1]) {
      if (r() < S.gone) continue;
      const hang = r() < S.snap * 1.5 ? jit(0.28) : 0;
      f.within([k * (w / 2 + c + w * 0.27), hang ? -0.08 : 0, 0.09], [0, k * -0.12, hang], () => {
        for (let i = 0; i < 3; i++) f.plank('wood', [(i - 1) * w * 0.17, -h / 2, 0], [(i - 1) * w * 0.17, h / 2, 0], w * 0.165, 0.028, { n: [0, 0, 1], tone: 0.8 });
        for (const v of [-0.32, 0.32]) f.plank('wood', [-w * 0.24, v * h, 0.026], [w * 0.24, v * h, 0.026], 0.09, 0.024, { n: [0, 0, 1], tone: 0.72 });
        f.plank('wood', [-w * 0.2, -0.27 * h, 0.026], [w * 0.2, 0.27 * h, 0.026], 0.07, 0.022, { n: [0, 0, 1], tone: 0.72 });
      });
    }
  });
}

// a ledged and braced board door with strap hinges at p (its foot) in a wall turned by ry
export function door(f, p, ry, w, h, state = 'normal', { ajar = null, kind = 'wood', tone = 0.75 } = {}) {
  const S = STATES[state];
  const { jit } = f;
  const open = ajar ?? { normal: 0, snowed: 0, crooked: 0.35, destroyed: 0 }[state];
  f.within(p, [0, ry, 0], () => {
    f.within([0, h / 2, -0.1], [0, 0, 0], () => f.pane('dark', [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]));
    for (const k of [-1, 1]) f.plank(kind, [k * (w / 2 + 0.07), -0.02, 0.02], [k * (w / 2 + 0.07), h + 0.02, 0.02], 0.15, 0.2, { n: [0, 0, 1], tone: tone * 1.15 });
    f.plank(kind, [-w / 2 - 0.2, h + 0.08, 0.03], [w / 2 + 0.2, h + 0.08 + jit(S.loose), 0.03], 0.18, 0.22, { n: [0, 0, 1], tone: tone * 1.15 });
    dab(f, [0, h + 0.17, 0.05], w + 0.36, 0.18, 0.08 * S.snow);
    f.block('stone', [0, -0.05, 0.12], [w + 0.3, 0.16, 0.42], [0, 0, 0], { wear: 0.015 });
    const leaf = () => {
      const n = Math.max(4, Math.round(w / 0.17));
      for (let i = 0; i < n; i++) f.plank(kind, [((i + 0.5) * w) / n, 0.03, 0], [((i + 0.5) * w) / n, h - 0.02 - Math.abs(jit(0.004)), 0], w / n - 0.006, 0.045, { n: [0, 0, 1], tone, snap: S.snap * 0.3 });
      for (const v of [0.18, 0.52, 0.84]) f.plank(kind, [0.04, v * h, 0.036], [w - 0.04, v * h, 0.036], 0.14, 0.03, { n: [0, 0, 1], tone: tone * 0.85 });
      f.plank(kind, [0.1, 0.22 * h, 0.034], [w - 0.1, 0.48 * h, 0.034], 0.11, 0.026, { n: [0, 0, 1], tone: tone * 0.85 });
      for (const v of [0.18, 0.84]) {
        f.plank('iron', [0, v * h, 0.056], [w * 0.72, v * h, 0.056], 0.05, 0.008, { n: [0, 0, 1] });
        for (let i = 0; i < 4; i++) bolt(f, [0.08 + i * w * 0.19, v * h, 0.06], [0, 0, 1], 0.016);
      }
      f.block('iron', [w - 0.1, 0.47 * h, 0.045], [0.07, 0.2, 0.015], [0, 0, 0], { bevel: 0.006 });
      f.tube('iron', Array.from({ length: 11 }, (_, j) => [w - 0.1 + 0.045 * Math.sin((j / 10) * TAU), 0.47 * h - 0.05 + 0.045 * Math.cos((j / 10) * TAU), 0.07]), 0.008, 5, { cap: false });
    };
    if (state === 'destroyed') f.within([-w * 0.2, 0.12, 0.5], [-1.45, 0.3, 0.1], leaf);
    else f.within([-w / 2, 0, 0], [0, -open, open ? -0.03 : 0], leaf);
  });
}

// snow lying over a gable roof from eave to eave: W along the ridge, each slope L long at angle a, the ridge at the frame's origin; bare(x, q) thins it, sag dips the ridge
export function roofSnow(f, W, a, L, thick, { bare = () => 1, sag = 0, from = -W / 2, to = W / 2, over = 0.12 } = {}) {
  const { r, lump } = f;
  const [sx, sz] = [r() * 60, r() * 60];
  const len = to - from;
  const nu = Math.min(64, Math.max(10, Math.round(len / 0.4)));
  const nv = Math.min(40, Math.max(14, Math.round((2 * L) / 0.36)));
  const run = (t) => {
    const s = 2 * t - 1;
    return Math.sign(s) * (1 - (1 - Math.abs(s)) ** 1.35);
  };
  const edge = (s) => Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 9));
  f.sheet('snow', (u, v) => {
    const [s, t] = [run(u), run(v)];
    const wob = 0.09 * (lump(sx + s * len, sz + 7) - 0.5) * 2;
    const x = (from + to) / 2 + s * (len / 2 + over * 0.6);
    const q = t * (L + over + wob);
    const m = Math.sqrt(q * q + 0.09) - 0.12;
    const n = q / Math.sqrt(q * q + 0.16);
    const dip = sag * Math.max(0, 1 - ((2 * x) / W) ** 2);
    const e = edge(s) * edge(t);
    const b = bare(x, q);
    const k = 0.7 + 0.8 * (lump(sx + x * 0.9, sz + q * 0.9) - 0.35) + 0.22 * (lump(sx + x * 2.6, sz + 19 + q * 2.6) - 0.5);
    // it slides thicker toward the eave
    const d = b * e * thick * Math.max(0.3, k) * (0.8 + 0.4 * Math.abs(t)) - (1 - b) * 0.12 - (1 - e) * 0.06;
    return [x, -m * Math.sin(a) - dip * (1 - Math.abs(t) * 0.4) + d * Math.cos(a) * 1.06, q * Math.cos(a) + n * d * Math.sin(a)];
  }, nu, nv, { w: len, d: 2 * L, spread: 0.02 });
}

// the timber of a gable roof under its snow, in the same frame: rafter tails, sheathing, courses of shingles at the eaves and wherever hole(x, q) says it is open, and barge boards
export function roofDeck(f, W, a, L, state = 'normal', { hole = () => false, sag = 0, rows = 3, kind = 'shingle' } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const dip = (x) => sag * Math.max(0, 1 - ((2 * x) / W) ** 2);
  for (const k of [-1, 1]) {
    const on = (x, q, up = 0) => [x, -q * Math.sin(a) - dip(x) * (1 - (q / L) * 0.4) + up * Math.cos(a), k * (q * Math.cos(a) + up * Math.sin(a))];
    const n = [0, Math.cos(a), k * Math.sin(a)];
    const m = Math.round(W / 0.62);
    for (let i = 0; i <= m; i++) {
      const x = -W / 2 + 0.12 + (i * (W - 0.24)) / m;
      const open = hole(x, L * 0.5 * k);
      f.plank('dark', on(x, open ? 0 : L * 0.55, -0.12), on(x + jit(S.loose), open && r() < S.snap ? L * (0.4 + 0.3 * r()) : L + 0.06, -0.12), 0.07, 0.13, { n, snap: open ? 0.5 : 0, seg: 2 });
    }
    // sheathing boards in lengths, left out over a hole
    const step = 0.42;
    for (let q = step / 2; q < L; q += step) {
      const c = Math.max(2, Math.round(W / 2.2));
      for (let i = 0; i < c; i++) {
        const [x0, x1] = [-W / 2 + (i * W) / c, -W / 2 + ((i + 1) * W) / c];
        if (hole((x0 + x1) / 2, q * k)) {
          if (r() < 0.25) f.plank('dark', on(x0, q, -0.03), on(mix(x0, x1, 0.3 + 0.4 * r()), q + jit(0.2), -0.05), 0.2, 0.03, { n, snapB: 0.5 });
          continue;
        }
        f.plank('dark', on(x0, q, -0.03), on(x1, q, -0.03), step + 0.02, 0.035, { n, bevel: 0.004 });
      }
    }
    for (let row = 0; row < rows; row++) {
      const q = L + 0.05 - row * 0.2;
      for (let x = -W / 2 - 0.02 + (row % 2) * 0.12; x < W / 2; ) {
        const w = 0.2 + 0.22 * r();
        if (!hole(x, q * k) && r() > S.gone * 0.4) f.plank(kind, on(x + w / 2, q - 0.34, 0.012 + row * 0.022), on(x + w / 2 + jit(S.loose), q + jit(0.015), 0.03 + row * 0.022), w - 0.014, 0.02, { n, bevel: 0.004, tone: 1 + jit(0.25) });
        x += w;
      }
    }
    for (const s of [-1, 1]) f.plank('dark', on((s * W) / 2, -0.03, -0.04), on((s * W) / 2, L + 0.1, -0.04), 0.045, 0.22, { n, seg: sag ? 3 : 1, tone: 1.1 });
  }
}

// a chimney of rough field stones from y0 to y1, its shaft w wide
export function chimney(f, x, z, y0, y1, w, state = 'normal') {
  const S = STATES[state];
  const { r, jit } = f;
  const lean = [jit(S.lean * 0.35), 0, jit(S.lean * 0.35)];
  f.within([x, y0, z], lean, () => {
    const H = state === 'destroyed' ? (y1 - y0) * 0.62 : y1 - y0;
    f.block('dark', [0, H / 2, 0], [w * 0.8, H, w * 0.8], [0, 0, 0], { tone: 0.35 });
    for (let y = 0.1, c = 0; y < H; c++) {
      const s = 0.2 + 0.1 * r();
      const q = w * (y < 1.1 ? 1.35 - 0.3 * (y / 1.1) : 1);
      const n = Math.max(6, Math.round((q * 4) / 0.34));
      for (let i = 0; i < n; i++) {
        const t = ((i + (c % 2) * 0.5) / n) * 4;
        const side = Math.floor(t) % 4;
        const e = (t % 1) - 0.5;
        const [px, pz] = [[e, 0.5], [0.5, -e], [-e, -0.5], [-0.5, e]][side].map((v) => v * q);
        f.stone('rock', [px, y + jit(0.03), pz], [side % 2 ? 0.22 : (q * 4) / n + 0.03, s + 0.03, side % 2 ? (q * 4) / n + 0.03 : 0.22], [jit(0.1), jit(0.1), jit(0.1)], { n: 2, round: 0.45, rough: 0.14, tone: 1 + jit(0.3) });
      }
      y += s;
    }
    if (state !== 'destroyed') {
      f.block('stone', [0, H + 0.08, 0], [w + 0.24, 0.13, w + 0.24], [0, jit(0.05), 0], { wear: 0.02, bevel: 0.03 });
      f.tube('iron', [[0, H + 0.1, 0], [0, H + 0.42, 0], [0, H + 0.45, 0]], [0.13, 0.115, 0.14], 10, { cap: false });
      f.mantle([0, H + 0.14, 0], w + 0.22, w + 0.22, 0.13 * S.snow, [0, 0, 0], { nu: 7, nv: 7, sharp: 4, over: 0.03, bare: (a, b) => (Math.hypot(a, b) < 0.2 ? 0 : 1) });
    } else dab(f, [0, H, 0], w, w, 0.2);
  });
}

// split logs stacked n long and rows high at p, turned by ry
export function firewood(f, p, ry, n, rows, snow = 1) {
  const { r, jit } = f;
  f.within(p, [0, ry, 0], () => {
    f.mark('wood');
    for (let row = 0; row < rows; row++)
      for (let i = 0; i < n - (row % 2); i++) {
        const s = 0.085 + 0.02 * r();
        const c = [(i + (row % 2) * 0.5 - (n - 1) / 2) * 0.175, 0.08 + row * 0.15, jit(0.03)];
        f.tube('log', [[c[0], c[1], c[2] - 0.24], [c[0] + jit(0.01), c[1], c[2] + 0.24]], s, 5 + Math.floor(r() * 3), { rough: 0.3, capTone: 1.9 });
      }
    for (const k of [-1, 1]) f.plank('bark', [k * (n * 0.0875 + 0.06), -0.2, 0], [k * (n * 0.0875 + 0.08), rows * 0.15 + 0.2, 0], 0.07, 0.07, {});
    f.mantle([0, rows * 0.15 + 0.03, 0], n * 0.175, 0.5, 0.17 * snow, [0, 0, 0], { nu: 10, nv: 6, sharp: 4 });
  });
}

// a log cabin, its door facing its own +z: notched logs, stone chimney, shuttered windows, a stoop, deep snow on the roof; ruined, one corner has fallen in
export function cabin(f, x, z, turn, state = 'normal', { w = 5.2, d = 4.2, h = 2.5, rise = 1.75, lit = state !== 'destroyed', stack = true } = {}) {
  const S = STATES[state];
  const { r, jit } = f;
  const wreck = state === 'destroyed';
  const LOG = 0.3;
  const step = 0.262;
  const a = Math.atan2(rise, d / 2);
  // how high the walls still stand at a point: they fall away to the ruined front right corner
  const reach = (y) => (wreck ? Math.max(0, (y / (h + rise) - 0.12) * 4.6) : 0);
  f.within([x, 0, z], [0, turn, 0], () => {
    f.within([0, 0, 0], [jit(S.lean * 0.12), 0, S.lean * 0.16 * (r() < 0.5 ? 1 : -1)], () => {
      const log = (p, q, snapped = false) => {
        const rad = (LOG / 2) * (0.92 + 0.16 * r());
        const m = lerp(p, q, 0.5);
        m[1] -= S.sag * 0.06;
        f.tube('log', [p, m, q], [rad, rad * 1.02, rad * 0.96], 9, { rough: 0.07, capTone: 1.7 });
        if (snapped) for (let i = 0; i < 4; i++) f.plank('wood', add(q, [jit(0.08), jit(0.08), jit(0.08)]), add(add(q, unit(add(q, p, -1)), 0.12 + 0.3 * r()), [jit(0.05), jit(0.05), jit(0.05)]), 0.05, 0.03, { snapB: 0.2, tone: 1.6 });
      };
      // a wall's logs between openings [from, to, low, high]
      const spans = (s, e, holes, y) => {
        let out = [[s, e]];
        for (const [h0, h1, y0, y1] of holes) if (y > y0 && y < y1) out = out.flatMap(([p, q]) => (h1 <= p || h0 >= q ? [[p, q]] : [[p, h0], [h1, q]].filter(([m, n]) => n - m > 0.22)));
        return out;
      };
      const [X, Z] = [w / 2, d / 2];
      const front = [[0.55, 1.65, 0, 2.18], [-1.85, -0.65, 0.92, 1.86]];
      const back = [[-0.65, 0.65, 0.92, 1.86]];
      const left = [[-0.65, 0.65, 0.98, 1.8]];
      for (let c = 0; c * step < h; c++) {
        const y = LOG / 2 + c * step;
        for (const k of [1, -1])
          for (const [s, e0] of spans(-X - 0.34 - jit(0.05), X + 0.34 + jit(0.05), k > 0 ? front : back, y)) {
            const e = k > 0 && wreck ? Math.min(e0, X + 0.34 - reach(y) + jit(0.3)) : e0;
            if (e - s > 0.25 && r() > S.gone * 0.15) log([s, y, k * Z + jit(S.loose * 0.6)], [e, y + jit(S.loose), k * Z + jit(S.loose)], e < e0 - 0.05);
          }
        const v = y + step / 2;
        for (const k of [1, -1])
          for (const [s, e0] of spans(-Z - 0.34 - jit(0.05), Z + 0.34 + jit(0.05), k < 0 ? left : [], v)) {
            const e = k > 0 && wreck ? Math.min(e0, Z + 0.34 - reach(v) + jit(0.3)) : e0;
            if (e - s > 0.25) log([k * X + jit(S.loose * 0.6), v, s], [k * X + jit(S.loose), v + jit(S.loose), e], e < e0 - 0.05);
          }
      }
      for (const k of [-1, 1]) {
        if (wreck && k > 0) continue;
        for (let y = h + step * 0.6; y < h + rise - 0.2; y += step) {
          const t = (Z + 0.2) * (1 - (y - h) / rise);
          log([k * X, y, -t], [k * X, y, t]);
        }
      }
      if (wreck) f.block('dark', [0, 0.04, 0], [w - 0.3, 0.12, d - 0.3], [0, 0, 0], { tone: 0.6 });
      else f.block('void', [0, h / 2 + 0.05, 0], [w - 0.24, h, d - 0.24], [0, 0, 0], {});
      windowed(f, [-1.25, 1.4, Z + 0.1], 0, 0.96, 0.78, { lit, state, shutters: true });
      windowed(f, [0, 1.4, -Z - 0.1], Math.PI, 1.04, 0.78, { lit, state, shutters: true });
      windowed(f, [-X - 0.1, 1.4, 0], -Math.PI / 2, 1.04, 0.66, { lit: lit && r() < 0.5, state });
      if (lit) f.mark('window', [-1.25, 1, Z + 0.85], { colour: 'window' });
      door(f, [1.1, 0.08, Z + 0.08], 0, 0.9, 2.0, state);
      // the stoop: two plank steps on log runners
      for (const [i, v] of [[0, 0.02], [1, -0.1]]) for (let j = 0; j < 2; j++) f.plank('wood', [0.4 + jit(0.03), v, Z + 0.5 + i * 0.36 + j * 0.17], [1.8 + jit(0.03), v + jit(S.loose), Z + 0.5 + i * 0.36 + j * 0.17], 0.16, 0.05, { snap: S.snap * 0.4 });
      dab(f, [1.1, 0.045, Z + 0.62], 1.3, 0.5, 0.05 * S.snow);
      // purlins, deck and snow
      const top = h + rise + 0.14;
      const L = (Z + 0.62) / Math.cos(a);
      const W = w + 1.05;
      const hole = wreck ? (px, q) => px > -0.4 + 0.5 * Math.sin(q * 2.2) && (q > -0.6 || px > 1) : () => false;
      f.within([0, top, 0], [0, 0, wreck ? -0.03 : 0], () => {
        for (const q of [0.12, L * 0.52]) for (const k of q < 0.2 ? [1] : [-1, 1]) if (!wreck || k < 0) f.tube('log', [[-W / 2 - 0.12, -q * Math.sin(a) - 0.24, k * q * Math.cos(a)], [wreck ? 0.6 : W / 2 + 0.12, -q * Math.sin(a) - 0.24, k * q * Math.cos(a)]], 0.1, 8, { capTone: 1.7 });
        roofDeck(f, W, a, L, state, { hole, sag: S.sag * 0.7 });
        roofSnow(f, W, a, L, 0.27 + 0.2 * S.snow, { sag: S.sag * 0.7, bare: wreck ? (px, q) => (hole(px + 0.35, q) ? 0 : 1) : state === 'crooked' ? (px, q) => (Math.hypot(px - 1.2, q - L * 0.75) < 0.8 ? 0 : 1) : undefined });
        const e = [L * Math.cos(a) + 0.05, -L * Math.sin(a) - 0.05];
        for (const k of [-1, 1]) f.icicles([-W / 2 + 0.1, e[1], k * e[0]], [wreck && k > 0 ? -0.8 : W / 2 - 0.1, e[1], k * e[0]], Math.round(7 + 9 * S.snow), 0.3 + 0.35 * S.snow);
      });
      if (wreck) {
        // the fallen corner: logs, rafters and stones heaped under snow
        for (let i = 0; i < 13; i++) {
          const p = [X - 0.6 + jit(1.3), 0.12 + 0.5 * r(), Z - 0.4 + jit(1.3)];
          const t = r() * 3;
          const len = 0.8 + 1.4 * r();
          log(p, add(p, [Math.cos(t) * len, jit(0.3) - 0.1, Math.sin(t) * len]), r() < 0.5);
        }
        for (let i = 0; i < 9; i++) f.plank('dark', [X - 0.7 + jit(1.4), 0.2 + 0.6 * r(), Z - 0.3 + jit(1.4)], [X - 0.4 + jit(1.8), 0.1 + 1.2 * r(), Z + jit(1.8)], 0.18, 0.04, { snap: 0.4 });
        f.mantle([X - 0.7, 0.12, Z - 0.4], 2.6, 2.4, 0.5, [0, 0.4, 0], { sharp: 2.2, over: 0.1 });
        f.mantle([-0.3, 0.1, 0], w - 1, d - 0.8, 0.22, [0, 0, 0], { sharp: 3 });
      }
    });
    chimney(f, -w / 2 - 0.52, -0.85, -0.1, h + rise + 0.95, 0.72, state);
    if (stack) firewood(f, [w / 2 + 0.62, 0, -0.7], Math.PI / 2, 11, wreck ? 2 : 5, S.snow);
    // snow blown up the walls
    drift(f, [0, -0.04, -d / 2 - 0.55], w + 1.6, 2, 0.35 + 0.4 * S.snow, jit(0.05));
    drift(f, [w / 2 + 0.6, -0.04, 0.9], 2.6, 1.7, 0.25 + 0.25 * S.snow, Math.PI / 2 + jit(0.1));
    drift(f, [-w / 2 - 0.5, -0.04, 1.1], 2.8, 1.5, 0.2 + 0.3 * S.snow, Math.PI / 2 + jit(0.1));
    drift(f, [-1.4, -0.04, d / 2 + 0.6], 2.6, 1.4, 0.2 + 0.25 * S.snow, jit(0.1));
  });
}
