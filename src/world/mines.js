// The mine's tunnels, built: hacked rock, the timber, steel and concrete that hold it up, rails, lights, a trestle over a drop and the lifts' landings

import { TUNNELS, STANDS, STOPS, at, size, room } from './drifts.js';
import { noise, wayFloor, FEET, shaft, cart } from './cave.js';
import { tubes, wire, chain } from './works.js';
import { circuits, sign } from './monolith.js';
import { stripes } from './blast.js';

const TAU = Math.PI * 2;
const H = Math.PI / 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const FLAT = [0, 0, 0];

// a point side metres left of the way's middle and up over its floor
export function spot(t, s, side = 0, up = 0) {
  const p = at(t, s);
  return [p.x + side * Math.cos(p.yaw), wayFloor({ t, s }) + up, p.z - side * Math.sin(p.yaw)];
}
// builds s metres along: +z runs on toward the lift, +x is the left wall
const here = (f, t, s, fn) => f.within(spot(t, s), [0, at(t, s).yaw, 0], fn);
// a line along the tunnel at side(s), up(s)
const line = (t, a, b, side, up, step = 1.2) => {
  const n = Math.max(1, Math.round((b - a) / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = mix(a, b, i / n);
    const { hw, h } = size(t, s);
    return spot(t, s, typeof side === 'number' ? side : side(hw, h), typeof up === 'number' ? up : up(hw, h));
  });
};
// every stretch of a kind, [from, to]
const spans = (t, id) => t.rooms.filter((q) => q.id === id).map((q) => [q.from, q.to]);

// the hollow the trestle crosses: its middle and how far it reaches along, across, up and down
function hollow(t) {
  const q = room(t, 85);
  if (q?.id !== 'bridge') return null;
  const s = (q.from + q.to) / 2;
  const p = at(t, s);
  return { s, x: p.x, z: p.z, y: wayFloor({ t, s }), yaw: p.yaw, long: (q.to - q.from) / 2 + 1.5, wide: 11, up: 10.5, down: 18 };
}

// the hacked rock all round the way, its floor, and stone fallen from it
function bore(f, t) {
  const { r, jit } = f;
  const [from, to] = [-0.2, t.long + 3.4];
  const foot = FEET.find((q) => q.id === t.id);
  const gap = hollow(t);
  const [lined] = spans(t, 'lined');
  const open = (s, m) => (lined && s > lined[0] + m && s < lined[1] - m) || (gap && Math.abs(s - gap.s) < gap.long - 1.4 + m);
  const nv = Math.round((to - from) / 0.5);
  const rock = (u, v) => {
    const s = mix(from, to, v);
    const { hw, h } = size(t, s);
    const a = clamp01((u - 0.04) / 0.92) * Math.PI;
    const [c, q] = [Math.cos(a), Math.sin(a)];
    const [nx, ny] = [Math.sign(c) * Math.abs(c) ** 0.6, q ** 0.72];
    const shut = s > t.long + 1.4 ? Math.sqrt(Math.max(0, 1 - ((s - t.long - 1.4) / 2) ** 2)) : 1;
    const low = u < 0.04 ? 1 - u / 0.04 : u > 0.96 ? (u - 0.96) / 0.04 : 0;
    const p = spot(t, s, nx * hw * shut, ny * h * shut - 0.5 * low);
    const d = shut * (0.62 * noise(p[0] / 1.7, p[1] / 1.4, p[2] / 1.7) + 0.34 * noise(p[0] / 0.62 + 9, p[1] / 0.6, p[2] / 0.62) + 0.9 * noise(p[0] / 5.5, p[1] / 5, p[2] / 5.5 + 4) - 0.42);
    const yaw = at(t, s).yaw;
    const l = Math.hypot(nx, ny) || 1;
    return [p[0] + (d * nx * Math.cos(yaw)) / l, p[1] + (d * ny) / l, p[2] - (d * nx * Math.sin(yaw)) / l];
  };
  f.sheet('cavern', rock, 34, nv, { w: 10, d: to - from, spread: 0, tone: 0.95, skip: (u, v) => {
    const s = mix(from, to, v);
    if (open(s, 0.5)) return true;
    if (s < t.long - 4) return false;
    const p = rock(u, v);
    return p[1] > foot.y + 3.6 && Math.hypot(p[0] - foot.x, p[2] - foot.z) < 2.7;
  } });
  // trodden dirt and broken stone, banked up against the walls
  f.sheet('cavern', (u, v) => {
    // it starts out in the cave, a little under the cave's own ground
    const s = mix(from - 1.8, to, v);
    const { hw } = size(t, s);
    const k = 2 * u - 1;
    const p = spot(t, s, k * (hw + 0.9), -0.12 * clamp01((from + 0.5 - s) / 1.2));
    return [p[0], p[1] + 0.07 * (noise(p[0] / 0.9, 3, p[2] / 0.9) - 0.5) + 0.3 * clamp01((Math.abs(k) - 0.62) / 0.38) * noise(p[0] / 1.6, 8, p[2] / 1.6), p[2]];
  }, 14, nv + 4, { w: 6, d: to - from + 1.8, spread: 0, tone: 0.66, skip: (u, v) => open(mix(from - 1.8, to, v), 0.5) });
  for (let s = 3; s < t.long - 2; s += 1.5 + 1.6 * r()) {
    if (open(s, -1.5)) continue;
    const { hw } = size(t, s);
    // rock standing out of the wall, and what has come off it
    const w = 1 + 1.5 * r();
    const a = 0.05 + 0.24 * r();
    const p = rock(r() < 0.5 ? a : 1 - a, (s - from) / (to - from));
    const m = spot(t, s, 0, p[1] - spot(t, s)[1]);
    const out = Math.hypot(p[0] - m[0], p[2] - m[2]);
    if (out > hw - 0.4) f.crag('cavern', p.map((v, i) => v + ((v - m[i]) / out) * (0.3 * w - 0.1)), [w, w * (0.8 + 0.5 * r()), w * 1.2], [jit(0.4), jit(3), jit(0.4)], { n: 5, sharp: 24, tone: 0.95 });
    here(f, t, s, () => {
      for (let i = 0; i < 2; i++) {
        const q = 0.12 + 0.3 * r() ** 2;
        f.crag('cavern', [(r() < 0.5 ? -1 : 1) * (hw - 0.05 - 0.4 * r()), 0.05 + 0.2 * q, jit(1.2)], [q * 1.3, q * 0.8, q], [jit(0.4), r() * TAU, jit(0.4)], { n: 3, sharp: 20 });
      }
    });
  }
}

// a set of timber: two leaning posts, a cap over them, braces, and boards holding the rock back as far as the next
function timber(f, t, s, gap, i) {
  const { r, jit } = f;
  const { hw, h } = size(t, s);
  const [X, Y] = [hw - 0.17, h - 0.42];
  here(f, t, s, () => {
    const sag = i % 7 === 4;
    const lean = jit(0.07);
    for (const k of [-1, 1]) {
      f.plank('log', [k * X + jit(0.05), -0.25, jit(0.06)], [k * (X - 0.3) + lean, Y, 0], 0.27, 0.26, { n: [0, 0, 1], tone: 0.72 + jit(0.08), bevel: 0.04 });
      f.plank('log', [k * (X - 0.12) + lean, Y - 0.75, 0], [k * (X - 0.95) + lean, Y + 0.02, 0], 0.16, 0.15, { n: [0, 0, 1], tone: 0.68 });
      f.fine(() => {
        for (const y of [Y - 0.14, Y - 0.3]) f.tube('iron', [[k * (X - 0.3) + lean, y, 0.13], [k * (X - 0.3) + lean, y, 0.17]], 0.026, 6, { tone: 1.6 });
      });
    }
    if (sag) {
      // a cap that has cracked, held up again
      const c = 0.5 * jit(1);
      f.plank('log', [-X - 0.15, Y + 0.13, 0], [c, Y - 0.12, 0], 0.27, 0.27, { tone: 0.66, snapB: 0.5 });
      f.plank('log', [X + 0.15, Y + 0.13, 0.02], [c, Y - 0.1, 0.02], 0.27, 0.27, { tone: 0.66, snapB: 0.5 });
      for (const k of [-1, 1]) f.plank('log', [k * (X - 0.42), -0.2, 0.32], [k * (X - 0.55), Y - 0.05, 0.3], 0.2, 0.2, { n: [0, 0, 1], tone: 0.95 });
      f.plank('log', [-X + 0.3, Y + 0.02, 0.3], [X - 0.3, Y + 0.03, 0.3], 0.22, 0.2, { tone: 0.95 });
    } else f.plank('log', [-X - 0.2, Y + 0.13 + jit(0.03), 0], [X + 0.2, Y + 0.13 + jit(0.03), 0], 0.29, 0.28, { tone: 0.68 + jit(0.06), bevel: 0.04 });
    for (let x = -X + 0.1; x < X; x += 0.37) if (r() < 0.84) f.plank('dark', [x + jit(0.03), Y + 0.31, -0.12], [x + jit(0.05), Y + 0.31 + jit(0.03), r() < 0.1 ? gap * 0.6 : gap + 0.12], 0.3 + jit(0.03), 0.05, { tone: 1.05 + jit(0.25), snapB: r() < 0.12 ? 0.4 : 0 });
    for (const k of [-1, 1]) if (r() < 0.62) for (let y = 0.35 + jit(0.1); y < Y - 0.3; y += 0.34) if (r() < 0.8) {
      const x = k * (X + 0.13 - (0.3 * y) / Y);
      f.plank('dark', [x, y, -0.1], [x + jit(0.02), y + jit(0.04), gap + 0.1], 0.27, 0.05, { n: [k, 0, 0], tone: 1 + jit(0.25), snapB: r() < 0.15 ? 0.5 : 0 });
    }
  });
}

// the outline of the rock's own arch, in metres in from it
const arch = (hw, h, a0 = 0, a1 = Math.PI, n = 15) => Array.from({ length: n }, (_, i) => {
  const a = mix(a0, a1, i / (n - 1));
  const c = Math.cos(a);
  return [Math.sign(c) * hw * Math.abs(c) ** 0.6, h * Math.max(0, Math.sin(a)) ** 0.72, 0];
});
// a rolled steel arch, tied to the next one, with sheets of iron over the crown between them
function ring(f, t, s, gap, i) {
  const { r, jit } = f;
  const { hw, h } = size(t, s);
  here(f, t, s, () => {
    const kind = i % 5 === 2 ? 'steel' : 'rust';
    const [X, Y] = [hw - 0.06, h - 0.08];
    f.sweep(kind, arch(X, Y), 0.035, 0.17, [0, 0, 1], { tone: 0.9 });
    f.sweep(kind, arch(X - 0.14, Y - 0.14), 0.035, 0.17, [0, 0, 1], { tone: 1 });
    f.sweep(kind, arch(X - 0.07, Y - 0.07), 0.13, 0.03, [0, 0, 1], { tone: 0.8 });
    for (const k of [-1, 1]) {
      f.block('concrete', [k * (X - 0.08), 0.05, 0], [0.42, 0.34, 0.5], FLAT, { bevel: 0.05, wear: 0.02 });
      // the clamps where its three lengths overlap
      const [x, y] = arch(X - 0.08, Y - 0.08)[k > 0 ? 4 : 10];
      f.within([x, y, 0], [0, 0, k * 0.7], () => (f.block('iron', FLAT, [0.24, 0.12, 0.26], FLAT, { bevel: 0.02, tone: 1.5 }), f.block('iron', [0, 0.3, 0], [0.24, 0.12, 0.26], FLAT, { bevel: 0.02, tone: 1.5 })));
    }
    for (const j of [2, 5, 9, 12]) {
      const [x, y] = arch(X - 0.05, Y - 0.05)[j];
      f.tube('iron', [[x, y, 0], [x, y, gap]], 0.018, 5, { cap: false, tone: 1.5 });
    }
    // the sheets, one here and there rusted through or slipped
    const over = arch(X + 0.05, Y + 0.05, 0.12 * Math.PI, 0.88 * Math.PI, 8);
    for (let j = 0; j < 7; j++) {
      if (r() < 0.16) continue;
      const [a, b] = [over[j], over[j + 1]];
      const drop = r() < 0.08 ? 0.14 : 0;
      f.sheet(r() < 0.6 ? 'corr' : 'rust', (u, v) => [mix(a[0], b[0], u), mix(a[1], b[1], u) - drop * v + 0.016 * Math.sin(v * gap * 42), v * gap], 1, Math.round(gap * 14), { w: Math.hypot(b[0] - a[0], b[1] - a[1]), d: gap, tone: 0.75 + jit(0.12), spread: 0.1 });
    }
  });
}

// the stretch cast in concrete: chamfered walls between ribs, plates, pipes and conduit, a red line down it by the lab and hazard paint by the shelter
function lining(f, t, [a, b]) {
  const { r, jit } = f;
  const { hw, h } = size(t, (a + b) / 2);
  const C = 0.6;
  const faces = [[[hw, -0.3], [hw, h - C]], [[hw, h - C], [hw - C, h]], [[hw - C, h], [C - hw, h]], [[C - hw, h], [-hw, h - C]], [[-hw, h - C], [-hw, -0.3]]];
  const nv = Math.round((b - a) / 0.65);
  for (const [p, q] of faces) f.sheet('concrete', (u, v) => spot(t, mix(a, b, v), mix(p[0], q[0], u), mix(p[1], q[1], u)), 2, nv, { w: Math.hypot(q[0] - p[0], q[1] - p[1]), d: b - a, tone: 0.8, spread: 0.02 });
  f.sheet('flag', (u, v) => spot(t, mix(a, b, v), mix(-hw, hw, u), 0.012), 3, nv, { w: 2 * hw, d: b - a, tone: 1.1, spread: 0 });
  const lab = t.id === 'lab';
  const gap = 2.6;
  const n = Math.round((b - a) / gap);
  for (let i = 0; i <= n; i++) {
    const s = mix(a, b, i / n);
    const len = (b - a) / n;
    here(f, t, s, () => {
      const end = i === 0 || i === n;
      const [w, d] = end ? [1.5, 0.9] : [0.24, 0.4];
      for (const k of [-1, 1]) {
        f.block('concrete', [k * (hw - 0.16 + w / 2), h / 2 - 0.2, 0], [w, h + 0.2, d], FLAT, { bevel: 0.05, wear: 0.012, tone: 0.92 });
        f.plank('concrete', [k * (hw - 0.02), h - C - 0.12, 0], [k * (hw - C - 0.12), h - 0.02, 0], d - 0.02, 0.24, { n: [-k * 0.7, -0.7, 0], tone: 0.92 });
      }
      f.block('concrete', [0, h - 0.12 + (end ? 0.6 : 0.1), 0], [2 * hw + (end ? 2.6 : -0.6), end ? 1.4 : 0.24, d], FLAT, { bevel: 0.05, wear: 0.012, tone: 0.92 });
      if (end) {
        f.block('steel', [0, h - 0.86, i ? 0.47 : -0.47], [2 * hw - 0.9, 0.12, 0.05], FLAT, { bevel: 0.01 });
        for (const k of [-1, 1]) f.within([k * (hw + 0.28), 0.1, i ? 0.46 : -0.46], [0, i ? 0 : Math.PI, 0], () => stripes(f, 0.72, 2.3, 0.42, [0.62, 0.4, 0.07]));
      }
      if (i === n) return;
      for (const k of [-1, 1]) {
        // plates low on the walls, the line, and seams between the castings
        f.block('armour', [k * (hw - 0.03), 0.42, len / 2], [0.05, 0.62, len - 0.62], FLAT, { bevel: 0.02, tone: 0.8 + jit(0.15) });
        f.fine(() => { for (const y of [0.18, 0.66]) for (const z of [0.42, len - 0.42]) f.tube('iron', [[k * (hw - 0.055), y, z], [k * (hw - 0.075), y, z]], 0.024, 6, { tone: 1.6 }); });
        if (lab) f.block('glow:red', [k * (hw - 0.012), 1, len / 2], [0.02, 0.07, len - 0.42], FLAT, { bevel: 0.004 });
        else f.block('paint', [k * (hw - 0.006), 1, len / 2], [0.012, 0.14, len - 0.42], FLAT, { bevel: 0.002, tone: [0.6, 0.4, 0.09] });
        f.block('void', [k * (hw - 0.002), 1.7, len / 2 + jit(0.1)], [0.006, 1.2, 0.014], FLAT, { bevel: 0.001 });
      }
      if (i % 4 === 1) tubes(f, [0, h - 0.1, len / 2], [H, H, 0], 1.5, { power: 11, reach: 12 });
      else if (lab && i % 4 === 3) (f.block('steel', [0, h - 0.06, len / 2], [0.3, 0.1, 0.5], FLAT, { bevel: 0.02 }), f.block('glow:red', [0, h - 0.12, len / 2], [0.16, 0.05, 0.36], FLAT, { bevel: 0.01 }), f.mark('lamp', [0, h - 0.5, len / 2], { colour: 'red', power: 6, reach: 8, halo: 0.6 }));
    });
  }
  // conduit and pipe along the shoulders
  for (const [side, y, q, kind] of [[-hw + 0.13, 2.02, 0.045, 'steel'], [-hw + 0.13, 2.16, 0.03, 'steel'], [-hw + 0.13, 2.26, 0.03, 'copper'], [hw - 0.17, 1.9, 0.085, 'rust']]) {
    // each turns into the wall at its ends
    const run = line(t, a - 0.75, b + 0.75, side, y);
    f.tube(kind, [spot(t, a - 0.75, side + Math.sign(side) * 0.9, y), ...run, spot(t, b + 0.75, side + Math.sign(side) * 0.9, y)], q, 8, { tone: 0.85 });
  }
}

// sleepers, two rails and the plates that join them, ending in a stop
function track(f, t) {
  const { r, jit } = f;
  const end = t.long - 4.6;
  const gap = hollow(t);
  const lay = (a, b, side = 0) => {
    for (let s = a; s < b; s += 0.82) {
      if (gap && Math.abs(s - gap.s) < gap.long - 1.2) continue;
      here(f, t, s, () => f.plank('dark', [side - 0.82, 0.025, 0], [side + 0.82, 0.03 + jit(0.02), jit(0.06)], 0.22, 0.12, { tone: 0.8 + jit(0.2) }));
    }
    for (const k of [-0.42, 0.42]) {
      f.sweep('steel', line(t, a, b, side + k, 0.15, 1.5), 0.06, 0.035, [0, 1, 0], { tone: 1.1 });
      f.sweep('rust', line(t, a, b, side + k, 0.105, 1.5), 0.022, 0.08, [0, 1, 0], { tone: 0.8 });
      for (let s = a + 3; s < b; s += 6) here(f, t, s, () => f.fine(() => f.block('iron', [side + k, 0.11, 0], [0.06, 0.06, 0.5], FLAT, { bevel: 0.01, tone: 1.4 })));
    }
  };
  lay(-0.4, end);
  const [siding] = spans(t, 'siding');
  if (siding) lay(siding[0] + 1, siding[1] - 1, 2.5);
  for (const [s, side, way] of STOPS[t.id]) here(f, t, s, () => {
    for (const k of [-0.42, 0.42]) {
      f.plank('rust', [side + k, 0.06, 0.05 * way], [side + k, 0.7, 0.05 * way], 0.09, 0.09, { n: [1, 0, 0], tone: 1.1 });
      f.plank('rust', [side + k, 0.08, 0.75 * way], [side + k, 0.62, 0.05 * way], 0.07, 0.09, { n: [1, 0, 0], tone: 1.1 });
    }
    f.plank('log', [side - 0.75, 0.62, -0.05 * way], [side + 0.75, 0.62, -0.05 * way], 0.24, 0.22, { tone: 0.8 });
  });
}

// the air duct and the two pipes by the lab, each as the points its lengths run between: [{ id, side, up, size, pts, s }]
export function labRuns(t) {
  if (t.id !== 'lab') return [];
  return [['duct', 0.95, 2.46, 1, 1.8, 54.6, 81.6], ['pipe', 1.86, 1.42, 1, 1.954, 53.9, 81.8], ['pipe', 1.8, 1.72, 0.7, 1.954 * 0.7, 54.5, 81.5]].map(([id, side, up, big, l, a, b]) => {
    const [pts, on] = [[spot(t, a, side, up)], [a]];
    for (;;) {
      const p = pts.at(-1);
      let s = on.at(-1) + l;
      let q = spot(t, s, side, up);
      for (let i = 0; i < 9; i++) q = spot(t, (s += l - Math.hypot(...q.map((v, c) => v - p[c]))), side, up);
      if (s > b) return { id, side, up, size: big, pts, s: on };
      pts.push(q);
      on.push(s);
    }
  });
}
// what holds them: collars where the duct's lengths meet, clamps from the pipes to the wall, and each end carried on into the rock
function held(f, t) {
  for (const { id, side, up, size: big, pts, s: on } of labRuns(t)) for (const [i, s] of on.entries()) {
    const end = i === 0 ? -1 : i === on.length - 1 ? 1 : 0;
    here(f, t, s, () => {
      if (id === 'duct') {
        for (const k of [-1, 1]) (f.block('steel', [side + k * 0.34, up, 0], [0.05, 0.6, 0.1], FLAT, { bevel: 0.01, tone: 0.75 }), f.block('steel', [side, up + k * 0.27, 0], [0.72, 0.05, 0.1], FLAT, { bevel: 0.01, tone: 0.75 }));
        if (!end) return;
        f.block('steel', [side, up, 0.3 * end], [0.7, 0.56, 0.62], FLAT, { bevel: 0.03, tone: 0.8 });
        f.block('steel', [side, up + 0.75, 0.3 * end], [0.62, 1.3, 0.54], FLAT, { bevel: 0.02, tone: 0.72 });
        f.block('steel', [side, up + 0.33, 0.3 * end], [0.74, 0.06, 0.66], FLAT, { bevel: 0.01, tone: 0.65 });
        return;
      }
      const rad = 0.075 * big;
      if (end) {
        const z = (v) => 0.02 * -end + v * end;
        f.tube('rust', [[side, up, z(0)], [side, up, z(0.1)], [side + 0.05, up, z(0.2)], [side + 0.16, up, z(0.26)], [side + 1, up, z(0.27)]], rad * 1.12, 10, { tone: 0.85 });
        f.tube('rust', [[side, up, z(-0.03)], [side, up, z(0.05)]], rad * 1.9, 12, { tone: 1 });
      } else if (i % 2 === 0) {
        f.tube('iron', [[side, up, -0.03], [side, up, 0.03]], rad * 1.55, 12, { tone: 1.5 });
        f.plank('iron', [side, up, 0], [side + 0.7, up, 0], 0.05, 0.05, { n: [0, 1, 0], tone: 1.4 });
      }
    });
  }
}

// what runs along the whole way: cables slung from hook to hook, and an old air main low on the other wall
function lines(f, t) {
  const { r } = f;
  const gap = hollow(t);
  const clear = (s) => !gap || Math.abs(s - gap.s) > gap.long;
  const [lined] = spans(t, 'lined');
  const until = lined ? lined[0] : t.long - 5;
  for (let s = 1.4; s < until - 2.7; s += 2.7) {
    if (!clear(s) || !clear(s + 2.7)) continue;
    for (const [o, y, q] of [[0.52, 0.62, 0.022], [0.44, 0.74, 0.016], [0.56, 0.84, 0.016]]) {
      const p = (v) => { const { hw, h } = size(t, v); return spot(t, v, -(hw - o), h - y); };
      wire(f, p(s), p(s + 2.7), 0.09 + 0.12 * r(), q, 'rubber');
    }
  }
  const low = (hw) => hw - 0.36;
  for (const [a, b] of gap ? [[1, gap.s - gap.long], [gap.s + gap.long, until]] : [[1, until]]) {
    // it comes up out of the floor and goes back into it
    const run = line(t, a, b, low, 0.46);
    f.tube('rust', [[run[0][0], run[0][1] - 0.9, run[0][2]], ...run, [run.at(-1)[0], run.at(-1)[1] - 0.9, run.at(-1)[2]]], 0.085, 9, { tone: 0.85 });
    for (const p of [run[0], run.at(-1)]) f.stone('rust', p, [0.24, 0.24, 0.24], FLAT, { round: 1, rough: 0.02, n: 3 });
    for (let s = a + 1.5; s < b; s += 3.1) here(f, t, s, () => {
      const x = low(size(t, s).hw);
      f.tube('rust', [[x, 0.46, -0.05], [x, 0.46, 0.05]], 0.14, 10, { tone: 1.05 });
      f.block('concrete', [x, 0.16, 0.5], [0.22, 0.42, 0.2], FLAT, { bevel: 0.03, wear: 0.02 });
    });
  }
}

// a timber trestle over a drop: rock falling away under it, bents standing down in the dark, water and a cold light far below
function trestle(f, t) {
  const { r, jit } = f;
  const g = hollow(t);
  f.within([g.x, g.y, g.z], [0, g.yaw, 0], () => {
    const wall = (u, v) => {
      const [a, e] = [u * TAU, (v - 0.5) * Math.PI];
      const k = Math.cos(e) ** 0.7;
      const p = [g.wide * k * Math.cos(a), Math.sin(e) > 0 ? 1.5 + (g.up - 1.5) * Math.sin(e) : 1.5 + (g.down + 1.5) * Math.sin(e), g.long * k * Math.sin(a)];
      const d = 1 + 0.42 * (noise(p[0] / 6 + g.x, p[1] / 5, p[2] / 6) - 0.5) + 0.14 * (noise(p[0] / 1.7, p[1] / 1.9 + 5, p[2] / 1.7) - 0.5);
      return [p[0] * d, p[1] * (0.4 + 0.6 * d), p[2] * (Math.abs(p[0]) < 4.5 && Math.abs(p[1] - 1.5) < 4 ? Math.max(0.97, d) : d)];
    };
    f.sheet('cavern', wall, 84, 56, { w: 70, d: 40, spread: 0, flip: true, tone: 0.9, skip: (u, v) => {
      const p = wall(u, v);
      return Math.abs(p[0]) < 2.1 && p[1] > -0.35 && p[1] < 3.1 && Math.abs(p[2]) > 6;
    } });
    // rough rock round both ways in
    for (const e of [-1, 1]) for (let i = 0; i < 11; i++) {
      const a = mix(-0.35, Math.PI + 0.35, i / 10);
      f.crag('cavern', [3.7 * Math.cos(a) + jit(0.3), 1 + 3.7 * Math.sin(a), e * (g.long - 0.9 + jit(0.4))], [2.3 + r(), 2.2 + r(), 2.6], [jit(0.5), jit(2), jit(0.5)], { n: 6 });
    }
    for (const e of [-1, 1]) f.crag('cavern', [0, -2.35, e * (g.long + 0.3)], [6.5, 4, 4.4], [0, jit(0.2), 0], { n: 9 });
    const L = g.long + 0.5;
    // stringers, ties, a plank walk between the rails and a rope rail
    for (const k of [-1, 1]) {
      f.plank('log', [k * 0.62, -0.32, -L], [k * 0.62, -0.34, 0.2], 0.3, 0.34, { tone: 0.66 });
      f.plank('log', [k * 0.62, -0.34, -0.1], [k * 0.62, -0.32, L], 0.3, 0.34, { tone: 0.72 });
    }
    for (let z = -L; z < L; z += 0.44) if (r() < 0.95) f.plank('log', [-1.55 + jit(0.08), -0.09, z], [1.55 + jit(0.08), -0.09, z + jit(0.05)], 0.25, 0.17, { tone: 0.75 + jit(0.15), snapA: r() < 0.08 ? 0.5 : 0 });
    for (const x of [-0.13, 0.15, -0.95, -1.2, 0.93, 1.19]) for (let z = -L; z < L; z += 2.9) if (Math.abs(x) < 0.5 || r() < 0.8) f.plank('dark', [x, 0.03, z], [x + jit(0.02), 0.035, z + 2.85], 0.24, 0.045, { tone: 1.1 + jit(0.25), snapB: r() < 0.15 ? 0.5 : 0 });
    const posts = [];
    for (let z = -L + 0.6; z <= L; z += 2.35) posts.push(z);
    for (const k of [-1, 1]) {
      for (const z of posts) f.plank('log', [k * 1.52, -0.25, z], [k * (1.55 + 0.03 * r()), 1.08, z + jit(0.05)], 0.11, 0.11, { n: [0, 0, 1], tone: 0.8 });
      for (let i = 1; i < posts.length; i++) for (const y of [0.55, 1]) if (r() < 0.94) wire(f, [k * 1.55, y, posts[i - 1]], [k * 1.55, y, posts[i]], 0.06 + 0.08 * r(), 0.019, 'dark');
    }
    // the bents, each a frame of raking legs crossed with boards, standing on the rock below
    for (const z of [-10.4, -5.2, 0, 5.2, 10.4]) {
      const deep = 14.5 * Math.sqrt(Math.max(0.12, 1 - (z / (g.long + 0.5)) ** 2)) + 0.6;
      const leg = (k, y) => [k * (0.95 - y * 0.16), y, z];
      f.plank('log', [-1.7, -0.62, z], [1.7, -0.62, z], 0.3, 0.3, { tone: 0.7 });
      for (const k of [-1, -0.36, 0.36, 1]) f.plank('log', leg(k, -0.7), leg(k, -deep), 0.27, 0.27, { n: [0, 0, 1], tone: 0.62 + jit(0.08) });
      for (let y = -0.9, i = 0; y - 3.1 > -deep; y -= 3.1, i++) {
        f.plank('log', leg(-1.1, y - 3.1), leg(1.1, y - 3.1), 0.22, 0.2, { tone: 0.66 });
        for (const k of [-1, 1]) f.plank('dark', leg(k, y), leg(-k, y - 3.05).map((v, j) => v + (j === 2 ? 0.17 * k : 0)), 0.18, 0.07, { n: [0, 0, 1], tone: 1.05 });
      }
      for (const k of [-1, 1]) f.crag('cavern', leg(k, -deep - 0.1), [1.4, 0.9, 1.4], [0, jit(3), 0], { n: 5 });
    }
    for (const k of [-1, 1]) for (const [a, b] of [[-10.4, -5.2], [-5.2, 0], [0, 5.2], [5.2, 10.4]]) f.plank('dark', [k * 1.05, -0.9, a], [k * 1.3, -3.9, b], 0.18, 0.07, { n: [1, 0, 0], tone: 1 });
    // spikes over it, and water falling past
    for (let i = 0; i < 16; i++) {
      const [a, q] = [r() * TAU, 2 + 6 * Math.sqrt(r())];
      const [x, z] = [q * Math.cos(a), q * Math.sin(a)];
      const y = 0.4 + 9 * Math.sqrt(Math.max(0, 1 - (x / g.wide) ** 2 - (z / g.long) ** 2));
      const l = 0.8 + 2.4 * r();
      f.tube('cavern', [[x, y + 1.4, z], [x, y, z], [x + jit(0.1), y - l * 0.6, z], [x + jit(0.15), y - l, z]], [0.5, 0.3, 0.14, 0.01], 8, { rough: 0.3, cap: false, tone: 0.9 });
      if (i % 2) f.mark('drip', [x, y - l, z], {});
    }
    f.sheet('lead', (u, v) => [mix(-9, 9, u), -g.down + 3.1, mix(-11, 11, v)], 2, 2, { w: 18, d: 22, tone: 0.55 });
    f.mark('lamp', [-3.4, -g.down + 6.5, -3], { colour: 'deep', power: 30, reach: 21, halo: 9 });
    f.mark('lamp', [4, -g.down + 6.5, 5], { colour: 'deep', power: 24, reach: 19, halo: 7 });
    // a light at each end and one hung over the middle
    for (const e of [-1, 1]) f.within([e * 1.62, 1.95, e * (L - 2.6)], [0, -e * H, 0], () => {
      f.plank('log', [0, -2.2, -0.1], [0, 0.35, -0.1], 0.13, 0.13, { n: [0, 0, 1], tone: 0.8 });
      tubes(f, [0, 0.1, 0], [0.35, 0, 0], 1.3, { power: 10, reach: 13 });
    });
    chain(f, [-0.65, 9.4, 0], [-0.65, 3.3, 0], 0.03);
    chain(f, [0.65, 9.4, 0], [0.65, 3.3, 0], 0.03);
    tubes(f, [0, 3.25, 0], [H, 0, 0], 1.7, { power: 13, reach: 17 });
  });
}

// roots of the monolith far above: black slabs pushed through the rock, gold circuits beating down them, thicker toward the lift
function roots(f, t) {
  const { r, jit } = f;
  const [[a, b]] = spans(t, 'roots');
  const root = (w, l, d) => {
    f.block('obsidian', [0, l / 2, 0], [w, l, d], FLAT, { bevel: 0.1 });
    circuits(f, w, l - 0.4, (u, y) => [u, y, d / 2 + 0.008], [0, 0, 1]);
  };
  for (let s = a, i = 0; s < b; s += 4.6 - (2.4 * (s - a)) / (b - a), i++) here(f, t, s, () => {
    const k = i % 2 ? 1 : -1;
    const big = clamp01((s - a) / (b - a));
    const { hw } = size(t, s);
    const w = 1 + 1.1 * big * r() + 0.3 * r();
    f.within([k * (hw + 0.42), -0.5, 0], [0.13 + jit(0.05), -k * H + jit(0.22), jit(0.12)], () => root(w, 4.6, 0.9));
    if (r() < 0.35 + 0.5 * big) f.within([k * (hw + 0.5), -0.5, w * 0.8], [0.2 + jit(0.06), -k * H + jit(0.4), jit(0.3)], () => f.block('obsidian', [0, 1.2, 0], [0.5 + 0.4 * r(), 2 + 1.4 * r(), 0.6], FLAT, { bevel: 0.08, taper: 0.5 }));
    if (i % 2 === 0) f.mark('lamp', [k * (hw - 0.7), 1.5, 0], { colour: 'circuit', power: 5 + 3 * big, reach: 7.5, halo: 0 });
  });
}

// where the lift comes down: its shaft, steel and tubes round it, a stop, a bell and a board; the Stacks' has the black root through its back wall
function station(f, t) {
  const { r, jit } = f;
  const q = FEET.find((p) => p.id === t.id);
  f.within([q.x, q.y, q.z], [0, q.yaw, 0], () => {
    shaft(f, { y0: 5.5, mouth: 2.05, top: q.deep + 1, rise: 4 });
    for (const k of [-1, 1]) {
      f.plank('rust', [k * 2.35, -0.2, 2.1], [k * 2.35, 4.9, 2.1], 0.18, 0.18, { n: [0, 0, 1] });
      f.plank('rust', [k * 2.35, 3.6, 2.1], [k * 1.4, 4.75, 2.1], 0.1, 0.1, { n: [0, 0, 1] });
      tubes(f, [k * 2.35, 1.9, 2.22], [0, 0, H], 1.5, { power: t.id === 'tarn' ? 2.6 : 3.4, reach: 11 });
    }
    f.plank('rust', [-3.4, 4.9, 2.1], [3.4, 4.9, 2.1], 0.22, 0.2, { n: [0, 0, 1] });
    f.within([0, 5.3, 2.24], [0.08, 0, jit(0.02)], () => {
      for (const y of [-0.2, 0.2]) f.plank('dark', [-1.6, y, 0], [1.6, y, 0], 0.38, 0.05, { n: [0, 0, 1], tone: 1.3 });
      f.mark(t.name, [0, 0, 0.03], { w: 3, h: 0.7 });
    });
    // one more over the platform
    if (t.id === 'stacks') {
      for (const k of [-0.5, 0.5]) chain(f, [k, 5.9, 5.2], [k, 4.4, 5.2], 0.02);
      tubes(f, [0, 4.3, 5.2], [H, 0, 0], 1.6, { power: 4.5, reach: 12 });
    }
    // broken rock heaped up behind the shaft
    if (t.id !== 'stacks') for (const [x, y, w] of [[-1.5, 0.7, 3.1], [1.4, 0.9, 3.3], [0, 2.9, 3.2], [-2.6, 2.8, 2.6], [2.7, 2.9, 2.6], [0.1, 0.2, 2.4]]) f.crag('cavern', [x, y, -2.75 + jit(0.12)], [w, w * 0.95, 1.9], [jit(0.2), jit(0.3), jit(0.5)], { n: 9, sharp: 26 });
    // chequered plates in front of the cage
    for (const x of [-1.2, 0, 1.2]) f.block('steel', [x, 0.03, 4.5], [1.18, 0.03, 0.9], FLAT, { bevel: 0.008, tone: 0.8 + jit(0.1) });
    f.within([0, 0.047, 4.28], [-H, 0, 0], () => stripes(f, 3.5, 0.24, 0.36, [0.6, 0.4, 0.07]));
    if (t.id !== 'stacks') return;
    f.within([0, -1, -2.55], [-0.05, 0, 0.02], () => {
      f.block('obsidian', [0, 4.2, 0], [5.4, 8.6, 1], FLAT, { bevel: 0.14 });
      circuits(f, 5.4, 7.2, (u, y) => [u, y, 0.508], [0, 0, 1]);
    });
    for (const k of [-1, 1]) f.mark('lamp', [k * 2.6, 2.2, -1.2], { colour: 'circuit', power: 9, reach: 9, halo: 0 });
  });
  if (t.id === 'stacks') here(f, t, t.long - 6.6, () => f.within([0, 0.085, 0], [-H, 0, 0], () => sign(f, 1.9)));
}

// one tunnel, whole
export const mine = (id) => (f) => {
  const { r, jit } = f;
  const t = TUNNELS.find((q) => q.id === id);
  bore(f, t);
  for (const [a, b] of spans(t, 'timber')) {
    const from = Math.max(a, 1.4);
    const n = Math.round((b - from) / 2.6);
    const gap = (b - from) / n;
    for (let i = 0; i <= n; i++) {
      const s = from + 2.2 + i * gap;
      if (s > b + 0.5) break;
      timber(f, t, s, i === n ? 0.6 : gap, i);
      if (i % 12 === 5) here(f, t, s + gap / 2, () => tubes(f, [jit(0.3), size(t, s).h - 0.24, 0], [H, H, 0], 1.4, { power: 10, reach: 12 }));
      else if (i % 4 === 1 || (i % 4 === 3 && r() < 0.4)) here(f, t, s + gap / 2, () => tubes(f, [0.3, size(t, s).h - 0.24, 0], [H, H, 0.12], 1.4, { dead: true }));
    }
  }
  for (const [a, b] of [...spans(t, 'arches'), ...spans(t, 'pumps'), ...spans(t, 'siding')]) {
    const n = Math.round((b - a) / 1.9);
    for (let i = 0; i <= n; i++) {
      const s = mix(a, b, i / n);
      ring(f, t, s, i === n ? 0.3 : (b - a) / n, i);
      if (i % 5 === 2) here(f, t, s + 0.9, () => tubes(f, [0, size(t, s).h - 0.24, 0], [H, H, 0], 1.5, i % 15 === 7 ? { power: 11, reach: 13 } : { dead: true }));
    }
  }
  for (const q of spans(t, 'lined')) lining(f, t, q);
  track(f, t);
  lines(f, t);
  held(f, t);
  if (hollow(t)) trestle(f, t);
  if (spans(t, 'roots').length) {
    roots(f, t);
    const [[a, b]] = spans(t, 'roots');
    for (let s = a + 3, n = 0; s < b; s += 9.5, n++) here(f, t, s, () => {
      const { h } = size(t, s);
      for (const k of [-0.45, 0.45]) chain(f, [0, h + 0.5, k], [0, h - 0.5, k], 0.02);
      tubes(f, [0, h - 0.55, 0], [H, H, 0], 1.4, n % 3 !== 1 ? { dead: true } : { power: 9, reach: 12 });
    });
  }
  station(f, t);
  for (const [s, side, turn] of STANDS[id].filter((q) => q[3] === 'cart')) here(f, t, s, () => cart(f, [side, 0.02, 0], turn));
};
