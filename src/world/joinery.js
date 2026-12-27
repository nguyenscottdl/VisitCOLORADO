// What moves or runs out: doors on their hinges, the two doors of a stove, and the logs of a stack

import { createForge } from './forge.js';
import { write } from './kanji.js';
import { flush, slider } from './yama.js';
import { gateLeaf } from './temple.js';

// the size a door is made at, before it is fitted to its frame
export const LEAF = { w: 0.92, h: 2 };
// how far a door swings, in radians, and which slide along the wall instead, how much of their width
export const WIDE = 1.45;
const SLIDES = { wood: 0.92, plastic: 0.9 };
const TAU = Math.PI * 2;

// the doors, each at the origin, reaching toward +x, its outside toward +z
const LEAVES = {
  // a hinged door of upright boards with a small pane, braced behind, on two strap hinges, with a lever
  board(f) {
    const { w, h } = LEAF;
    const n = 6;
    const [a, b] = [0.24, w - 0.24];
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * w;
      const pane = x > a && x < b;
      for (const [p, q] of pane ? [[0.012, 1.3], [1.72, h - 0.012]] : [[0.012, h - 0.012]]) f.plank('leafwood', [x, p, 0], [x, q, 0], w / n - 0.004, 0.036, { n: [0, 0, 1], bevel: 0.005, tone: 0.86 + f.jit(0.1) });
    }
    f.block('puddle', [w / 2, 1.51, 0], [b - a - 0.02, 0.44, 0.008], [0, 0, 0], { bevel: 0.001, tone: [15, 16, 16] });
    for (const z of [-0.022, 0.022]) {
      for (const y of [1.29, 1.73]) f.block('leafwood', [w / 2, y, z], [b - a + 0.1, 0.05, 0.022], [0, 0, 0], { bevel: 0.004, tone: 0.62 });
      for (const x of [a - 0.02, b + 0.02]) f.block('leafwood', [x, 1.51, z], [0.05, 0.48, 0.022], [0, 0, 0], { bevel: 0.004, tone: 0.62 });
      f.block('leafwood', [w / 2, 1.51, z * 0.7], [0.022, 0.44, 0.012], [0, 0, 0], { bevel: 0.002, tone: 0.62 });
      f.block('iron', [w - 0.09, 1.0, z], [0.045, 0.19, 0.012], [0, 0, 0], { bevel: 0.004, tone: 1.8 });
      f.tube('iron', [[w - 0.09, 1.03, z], [w - 0.09, 1.03, z * 3.2], [w - 0.21, 1.03, z * 3.2]], 0.011, 7, { tone: 2 });
    }
    for (const y of [0.24, h - 0.22]) {
      f.plank('leafwood', [0.03, y, -0.03], [w - 0.03, y, -0.03], 0.11, 0.024, { n: [0, 0, 1], bevel: 0.005, tone: 0.7 });
      f.plank('iron', [0, y, 0.022], [w * 0.62, y, 0.022], 0.045, 0.008, { n: [0, 0, 1], bevel: 0.002, tone: 1.8 });
      f.tube('iron', [[0.004, y - 0.05, 0.026], [0.004, y + 0.05, 0.026]], 0.013, 7, { tone: 1.9 });
    }
    f.plank('leafwood', [0.09, 0.3, -0.03], [w - 0.09, 1.22, -0.03], 0.1, 0.022, { n: [0, 0, 1], bevel: 0.005, tone: 0.7 });
  },
  // a sliding door of thin bars over clouded glass
  wood: (f) => slider(f, LEAF.w, LEAF.h),
  // pressed steel with a small pane
  metal: (f) => f.within([0, 0.008, 0], [0, 0, 0], () => flush(f, LEAF.w, LEAF.h - 0.016, { metal: 'leafmetal', tone: 1 })),
  // a shop's glass door in an aluminium frame, a line across it at the height of the eye
  plastic(f) {
    const { w, h } = LEAF;
    const c = w / 2;
    for (const [x, y, a, b] of [[0.03, h / 2, 0.06, h - 0.016], [w - 0.03, h / 2, 0.06, h - 0.016], [c, 0.075, w - 0.11, 0.13], [c, h - 0.05, w - 0.11, 0.084]]) f.block('leafmetal', [x, y, 0], [a, b, 0.05], [0, 0, 0], { bevel: 0.006, tone: [0.62, 0.58, 0.54] });
    f.block('puddle', [c, (0.14 + h - 0.09) / 2, 0], [w - 0.11, h - 0.2, 0.01], [0, 0, 0], { bevel: 0.001, tone: [15, 16, 16] });
    for (const k of [-1, 1]) f.within([0, 0, 0], [0, k < 0 ? Math.PI : 0, 0], () => {
      f.block('leafplastic', [k * c, 1.02, 0.0075], [w - 0.11, 0.06, 0.004], [0, 0, 0], { bevel: 0.001, tone: [0.72, 0.06, 0.12] });
      f.block('leafplastic', [k * c, 1.28, 0.0075], [0.2, 0.2, 0.004], [0, 0, 0], { bevel: 0.001, tone: 1.1 });
      write(f, k < 0 ? '引' : '自動', [k * c, 1.28, 0.012], 0.085, { tone: [0.6, 0.04, 0.04] });
      f.block('steel', [k * (w - 0.03), 0.98, 0.027], [0.028, 0.3, 0.008], [0, 0, 0], { bevel: 0.003, tone: 1.5 });
    });
  },
  // one half of the temple gate's door
  temple: (f) => gateLeaf(f, LEAF),
  // the two halves of a stove's front, hung on its left and on its right
  flap: (f) => flap(f, 1),
  flapright: (f) => flap(f, -1),
};
// cast iron with slots the fire shows through, reaching to side s of its hinge
function flap(f, s) {
  const [w, h] = [0.355, 0.56];
  for (const [y, b] of [[0.045, 0.09], [h - 0.045, 0.09]]) f.block('iron', [(s * w) / 2, y, 0], [w, b, 0.026], [0, 0, 0], { bevel: 0.008, tone: 1.6 });
  for (const x of [0.03, w - 0.03]) f.block('iron', [s * x, h / 2, 0], [0.06, h - 0.02, 0.026], [0, 0, 0], { bevel: 0.008, tone: 1.6 });
  for (let i = 0; i < 4; i++) f.block('iron', [(s * w) / 2, 0.135 + i * 0.097, 0], [w - 0.09, 0.066, 0.02], [0, 0, 0], { bevel: 0.006, tone: 1.5 });
  f.stone('brass', [s * (w - 0.03), h / 2, 0.028], [0.036, 0.036, 0.036], [0, 0, 0], { round: 1, n: 2 });
  for (const y of [0.09, h - 0.09]) f.tube('iron', [[0, y - 0.03, 0.014], [0, y + 0.03, 0.014]], 0.012, 7, { tone: 1.9 });
}
export const DOORKINDS = ['wood', 'metal', 'plastic'];

// many of a few shapes, moved one by one: things are { kind, at: Vector3 }, place(i, matrix) says how thing i lies or false when it is not there
function movers(THREE, { stuff, things, shapes, seen, tone, place }) {
  const group = new THREE.Group();
  const own = [];
  const sets = [...new Set(things.map((t) => t.kind))].map((kind) => {
    const f = createForge(THREE, 31, { dry: true });
    shapes[kind](f);
    const mine = things.map((_, i) => i).filter((i) => things[i].kind === kind);
    const meshes = stuff.fewer(f.build(), (k) => /^leaf|^log/.test(k)).map(({ kind: k, material, geometry }) => {
      const m = new THREE.InstancedMesh(geometry, material, mine.length);
      m.castShadow = m.receiveShadow = true;
      m.count = 0;
      if (/^leaf|^log/.test(k)) for (let i = 0; i < mine.length; i++) m.setColorAt(i, new THREE.Color(1, 1, 1));
      own.push(geometry, m);
      group.add(m);
      return m;
    });
    return { mine, meshes };
  });
  const m4 = new THREE.Matrix4();
  let last = null;
  let stale = true;
  return {
    group,
    changed: () => (stale = true),
    // draws those near pos again once it has moved, or one of them has
    update(pos) {
      if (!stale && last && Math.hypot(pos[0] - last[0], pos[2] - last[2]) < 5) return false;
      last = [...pos];
      stale = false;
      for (const { mine, meshes } of sets) {
        let n = 0;
        for (const i of mine) {
          const { at } = things[i];
          if (Math.hypot(at.x - pos[0], at.z - pos[2]) > seen || place(i, m4) === false) continue;
          for (const m of meshes) (m.setMatrixAt(n, m4), m.instanceColor && m.setColorAt(n, tone(i)));
          n++;
        }
        for (const m of meshes) {
          m.count = n;
          m.visible = n > 0;
          m.boundingSphere = null;
          m.instanceMatrix.needsUpdate = true;
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        }
      }
      return true;
    },
    dispose: () => own.forEach((x) => x.dispose()),
  };
}

// doors: { matrix: the middle of the sill, outside toward +z, kind, w, h, tone, right: hung on that side }; each shut until it is swung
export function createLeaves(THREE, { stuff, doors, seen = 150 }) {
  const open = doors.map(() => 0);
  const [hinge, turn, size, spin] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
  const white = new THREE.Color();
  const things = doors.map((d) => ({ kind: d.kind === 'flap' && d.right ? 'flapright' : d.kind, at: new THREE.Vector3().setFromMatrixPosition(d.matrix) }));
  const all = movers(THREE, {
    stuff,
    things,
    shapes: LEAVES,
    seen,
    tone(i) {
      const [r, g = r, b = r] = [doors[i].tone ?? 1].flat();
      return white.setRGB(r, g, b);
    },
    place(i, m) {
      const { matrix, w, h, right, kind } = doors[i];
      const flap = kind === 'flap';
      const k = right ? -1 : 1;
      // a door goes in, a stove's door comes out; one hung on the right is a left one turned about
      const slide = SLIDES[kind] ?? 0;
      const turned = slide ? 0 : open[i] * WIDE;
      const a = flap ? -k * open[i] * 2.05 : right ? Math.PI - turned : turned;
      hinge.compose(new THREE.Vector3((-k * w) / 2 - k * slide * w * open[i], 0, 0), turn.setFromAxisAngle(spin, a), size.set(w / (flap ? 0.355 : LEAF.w), h / (flap ? 0.56 : LEAF.h), 1));
      m.multiplyMatrices(matrix, hinge);
    },
  });
  return {
    group: all.group,
    update: all.update,
    dispose: all.dispose,
    // swings door i to open, 0 shut to 1; returns whether it moved
    swing(i, to) {
      if (i < 0 || Math.abs(open[i] - to) < 1e-4) return false;
      open[i] = to;
      all.changed();
      return true;
    },
    open: (i) => open[i],
  };
}

// where the logs of a stack n wide and rows high lie, the lowest first: [x, y, z, radius, turn, tone]
export function logsOf(n, rows, seed = 1) {
  let s = (Math.round(seed * 1000) % 2147483646) + 1;
  const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  r();
  return Array.from({ length: rows }, (_, row) => Array.from({ length: n - (row % 2) }, (_, i) => [(i + (row % 2) * 0.5 - (n - 1) / 2) * 0.175, 0.08 + row * 0.15, (r() - 0.5) * 0.06, 0.083 + 0.02 * r(), r() * TAU, 0.78 + 0.44 * r()])).flat();
}
const LOGS = {
  log(f) {
    f.tube('log', [[0, 0, -0.24], [0.02, 0.01, 0], [0, 0, 0.24]], [1, 0.97, 1], 9, { rough: 0.1, capTone: 1.9 });
    f.tube('log', [[0, 0, -0.2415], [0, 0, 0.2415]], 0.62, 9, { rough: 0.1, capTone: 1.5 });
  },
};
// stacks: { matrix: the middle of its foot, n, rows }; as many of its logs lie there as set says
export function createStacks(THREE, { stuff, stacks, seen = 120 }) {
  const left = [];
  const things = [];
  stacks.forEach((q, stack) => {
    const at = new THREE.Vector3().setFromMatrixPosition(q.matrix);
    const logs = logsOf(q.n, q.rows, 1 + Math.abs(at.x * 3.7 + at.z));
    left.push(logs.length);
    logs.forEach((l, i) => things.push({ kind: 'log', at, stack, i, l }));
  });
  const [own, tint] = [new THREE.Matrix4(), new THREE.Color()];
  const [turn, spin, at, size] = [new THREE.Quaternion(), new THREE.Vector3(0, 0, 1), new THREE.Vector3(), new THREE.Vector3()];
  const all = movers(THREE, {
    stuff,
    things,
    shapes: LOGS,
    seen,
    tone: (i) => tint.setScalar(things[i].l[5]),
    place(i, m) {
      const { stack, i: k, l } = things[i];
      if (k >= left[stack]) return false;
      own.compose(at.set(l[0], l[1], l[2]), turn.setFromAxisAngle(spin, l[4]), size.set(l[3], l[3], 1));
      m.multiplyMatrices(stacks[stack].matrix, own);
    },
  });
  return {
    group: all.group,
    update: all.update,
    dispose: all.dispose,
    full: (i) => logsOf(stacks[i].n, stacks[i].rows).length,
    set(i, n) {
      left[i] = n;
      all.changed();
    },
    left: (i) => left[i],
  };
}
