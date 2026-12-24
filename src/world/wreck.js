// The drop pod that came down hard: its hull broken open on its ribs, the engine and a frame section torn off, plates, struts and cables flung about, all of it burning
import { RIM, HEAPS } from './sites.js';
import { heap } from './works.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const ring = (rad, n = 24, from = 0, to = TAU) => Array.from({ length: n + 1 }, (_, i) => [rad * Math.cos(from + (i / n) * (to - from)), rad * Math.sin(from + (i / n) * (to - from))]);

// where the pieces fell and how far the ground has thawed round each: [x, z, metres]
export const PIECES = { hull: [0, 0, 7.5], engine: [-6.8, 4.6, 3.6], frame: [6.6, 4.2, 3], tank: [-5.2, -6.6, 2.6], fin: [7.4, -5.8, 2.2], hatch: [2.6, 8.6, 1.7], strut: [-2.4, 9.4, 1.6] };
// its fires: [x, z, metres over the ground, size of the flames]; the first is the big one
export const FLAMES = [[0.9, -0.6, 0.7, 2.7], [-0.9, 0.9, 0.5, 1.7], [1.9, 1.5, 0.1, 1.2], [-6.2, 3.6, 0.25, 1.15], [-5.2, -6, 0.1, 0.95], [6.2, 3.4, 0.1, 0.7], [7, -5.2, 0.05, 0.55], [2.7, 8.1, 0.05, 0.42], [-3.6, -2.9, 0.05, 0.6]];

// a skin both sides of which show: fn(u, v) its surface, skip the cells torn out
function skin(f, kind, fn, nu, nv, o = {}) {
  f.sheet(kind, fn, nu, nv, o);
  f.sheet('char', fn, nu, nv, { ...o, tone: 0.7, flip: !o.flip, shade: null });
}
// one torn, curled plate of hull on its stiffeners, w by l metres
function plate(f, w, l, { curl = 0.4, kind = 'hull', tone = 1 } = {}) {
  const { r, jit, lump } = f;
  const [sx, k, twist] = [r() * 50, curl * (0.5 + r()), jit(0.5)];
  const n = 12;
  const at = (u, v) => {
    const x = (u - 0.5) * w;
    return [x, k * (u - 0.5) ** 2 * w + twist * (u - 0.5) * (v - 0.5) * l * 0.6 + 0.05 * (lump(sx + u * 5, v * 5) - 0.5), (v - 0.5) * l];
  };
  const torn = (u, v) => Math.min(u, 1 - u, v, 1 - v) * 2.4 < 0.55 * lump(sx + u * 9, sx + v * 9) - 0.08;
  skin(f, kind, at, n, n, { w, d: l, whole: true, skip: torn, tone, shade: (u, v) => 0.35 + 0.65 * sm(0, 0.35, Math.min(u, 1 - u, v, 1 - v) + 0.2 * lump(u * 4 + sx, v * 4)) });
  for (const u of [0.28, 0.5, 0.72]) f.tube('steel', [0.12, 0.35, 0.6, 0.86].map((v) => { const p = at(u, v); return [p[0], p[1] - 0.035, p[2]]; }), 0.028, 6);
  f.fine(() => {
    for (const u of [0.25, 0.75]) for (let i = 0; i < 7; i++) { const p = at(u, 0.16 + i * 0.11); f.stone('steel', [p[0], p[1] + 0.012, p[2]], [0.035, 0.02, 0.035], [0, 0, 0], { round: 1, rough: 0, n: 2 }); }
  });
}
// a bundle of cables from a along the ground to b
function cables(f, a, b, g, n = 4) {
  const { r, jit } = f;
  for (let i = 0; i < n; i++) {
    const pts = [a];
    for (let k = 1; k <= 7; k++) {
      const t = k / 7;
      const [x, z] = [mix(a[0], b[0], t) + jit(0.5) * Math.sin(Math.PI * t) + jit(0.12), mix(a[2], b[2], t) + jit(0.5) * Math.sin(Math.PI * t) + jit(0.12)];
      pts.push([x, Math.max(g(x, z) + 0.03, mix(a[1], g(x, z), Math.min(1, t * 1.9)) - 0.2 * t), z]);
    }
    f.tube(i % 3 ? 'rubber' : 'copper', pts, 0.016 + 0.014 * r(), 6);
  }
}

// the hull: nose buried, its back broken, daylight through its ribs
function hull(f) {
  const { r, jit, lump } = f;
  const [Z0, Z1] = [-4.6, 3.5];
  const rad = (z) => (z < -2.6 ? 1.86 * Math.sqrt(Math.max(0.004, 1 - ((z + 2.6) / 2.02) ** 2)) : 1.86 - 0.05 * sm(1, 3.4, z));
  const seams = [-2.55, -1.3, 0, 1.3, 2.5];
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // torn open over the back and left side, and ragged where the engine broke off
  const gone = (a, z) => {
    const hole = Math.hypot(wrap(a - 1.75) / 0.95, (z - 0.55) / 1.75) + 0.55 * (lump(a * 3.1 + 7, z * 2.6) - 0.5);
    const small = Math.hypot(wrap(a - 0.15) / 0.34, (z + 1.7) / 0.6) + 0.5 * (lump(a * 5, z * 4) - 0.5);
    return hole < 1 || small < 1 || z > 2.9 - 1.5 * (lump(a * 3.6 + 20, 3) - 0.25);
  };
  const [nu, nv] = [64, 60];
  const at = (k) => (u, v) => {
    const [a, z] = [u * TAU, mix(Z0, Z1, v)];
    const near = gone(a + 0.12, z) || gone(a - 0.12, z) || gone(a, z + 0.18) || gone(a, z - 0.18);
    const q = rad(z) * k + (near ? 0.16 * (lump(a * 6, z * 5) - 0.35) : 0) - 0.09 * sm(0.62, 0.8, lump(a * 1.7 + 3, z * 0.9));
    return [q * Math.cos(a), q * Math.sin(a), z];
  };
  const burnt = (u, v) => {
    const [a, z] = [u * TAU, mix(Z0, Z1, v)];
    let k = 1;
    for (const d of [0.2, 0.4, 0.62]) if ([0, 1.57, 3.14, 4.71].some((t) => gone(a + d * Math.cos(t), z + 1.5 * d * Math.sin(t)))) { k = d / 0.75; break; }
    return Math.min(k, 0.25 + 0.75 * sm(-4.3, -2.2, z)) * (0.75 + 0.45 * lump(a * 2.2, z * 1.4));
  };
  f.sheet('hull', at(1), nu, nv, { w: 11.6, d: 8.1, loop: true, flip: true, whole: true, skip: (u, v) => gone(u * TAU, mix(Z0, Z1, v)), shade: burnt });
  f.sheet('char', at(0.965), nu, nv, { w: 11.6, d: 8.1, loop: true, whole: true, skip: (u, v) => gone(u * TAU, mix(Z0, Z1, v)), tone: 0.8 });
  // hoops and stringers, whole where the skin is gone
  for (let z = -2.6; z < 3; z += 0.62) f.tube('steel', ring(rad(z) * 0.945, 40).map(([a, b]) => [a, b, z + jit(0.01)]), 0.045, 6, { cap: false });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const end = 2.5 + 0.9 * r();
    f.tube('steel', [-2.6, -1.2, 0.2, 1.6, end].map((z, k) => [rad(z) * 0.955 * Math.cos(a) + (k === 4 ? jit(0.16) : 0), rad(z) * 0.955 * Math.sin(a) + (k === 4 ? jit(0.16) : 0), z]), 0.026, 5);
  }
  // raised seams, their bolts and long ribs outside
  for (const z of seams) {
    const run = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * TAU;
      if (gone(a, z)) { if (run.length > 2) f.tube('steel', run.splice(0), 0.032, 5); run.length = 0; continue; }
      run.push([(rad(z) + 0.012) * Math.cos(a), (rad(z) + 0.012) * Math.sin(a), z]);
    }
    if (run.length > 2) f.tube('steel', run, 0.032, 5);
    f.fine(() => { for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; if (!gone(a, z + 0.09)) f.stone('steel', [(rad(z) + 0.012) * Math.cos(a), (rad(z) + 0.012) * Math.sin(a), z + 0.09], [0.04, 0.04, 0.04], [0, 0, 0], { round: 1, rough: 0, n: 2 }); } });
  }
  // portholes, one of them still lit from inside by the fire
  for (const [a, z, lit] of [[-0.35, -0.6, 0], [-0.35, 0.7, 1], [3.5, -0.6, 0], [3.5, 0.7, 0]]) f.within([rad(z) * Math.cos(a), rad(z) * Math.sin(a), z], [0, 0, 0], () => f.along([0, 0, 0], [Math.cos(a), Math.sin(a), 0], () => {
    f.tube('steel', ring(0.25, 18).map(([p, q]) => [p, 0.03, q]), 0.05, 7, { cap: false });
    f.tube(lit ? 'glow:ember' : 'glow:dead', [[0, 0, 0], [0, 0.02, 0]], 0.23, 16);
    f.fine(() => { for (let i = 0; i < 8; i++) f.stone('iron', [0.25 * Math.cos((i / 8) * TAU), 0.075, 0.25 * Math.sin((i / 8) * TAU)], [0.03, 0.025, 0.03], [0, 0, 0], { round: 1, rough: 0, n: 2 }); });
  }));
  // inside: the deck, a flight couch hanging off its rail, racks, pipes and what burns between them
  f.block('char', [0, -0.95, 0.2], [2.7, 0.07, 5.2], [0, 0, 0], { bevel: 0.02 });
  for (let i = 0; i < 7; i++) f.plank('steel', [-1.3, -0.9, -2 + i * 0.75], [1.3, -0.9, -2 + i * 0.75], 0.07, 0.05, {});
  f.within([0.35, -0.55, -0.9], [-0.5, 0.4, 0.5], () => {
    f.block('rubber', [0, 0, 0], [0.62, 0.16, 0.6], [0, 0, 0], { bevel: 0.06, tone: 1.6 });
    f.block('rubber', [0, 0.45, 0.36], [0.6, 0.95, 0.15], [0.25, 0, 0], { bevel: 0.06, tone: 1.6 });
    for (const k of [-1, 1]) f.tube('steel', [[k * 0.3, -0.35, 0.2], [k * 0.33, 0.1, 0.24], [k * 0.33, 0.8, 0.5]], 0.025, 6);
  });
  for (const k of [-1, 1]) {
    f.block('char', [k * 1.28, 0.1, -1.6], [0.35, 1.3, 0.8], [0, 0, k * 0.06], { bevel: 0.03 });
    for (let i = 0; i < 4; i++) f.block('glow:dead', [k * 1.09, -0.3 + i * 0.27, -1.6], [0.02, 0.16, 0.55], [0, 0, 0]);
    for (let i = 0; i < 3; i++) f.tube('copper', [[k * (1.45 - i * 0.12), -0.7, -2.3], [k * (1.5 - i * 0.12), -0.5 + i * 0.13, 0], [k * (1.35 - i * 0.12), -0.4 + i * 0.16, 1.9], [k * (0.9 + 0.3 * r()), -0.9 + jit(0.3), 3.1 + 0.5 * r()]], 0.035, 7);
  }
  for (let i = 0; i < 26; i++) {
    const [a, z] = [Math.PI * (1.15 + 0.7 * r()), -1.8 + 4.4 * r()];
    f.stone('glow:ember', [1.3 * r() ** 0.5 * Math.cos(a), -0.88, z], [0.1 + 0.2 * r(), 0.05, 0.1 + 0.2 * r()], [0, r() * 3, 0], { n: 2, rough: 0.3 });
  }
  // cables and lagging hanging out of the breach and the tail
  for (let i = 0; i < 14; i++) {
    const [z, a] = [i < 8 ? -0.7 + 2.4 * r() : 2.6, i < 8 ? 2.6 + 0.35 * r() : r() * TAU];
    const [x, y] = [1.75 * Math.cos(a), 1.75 * Math.sin(a)];
    const l = 0.4 + 0.9 * r();
    f.tube(i % 3 ? 'rubber' : 'copper', [[x * 0.9, y, z], [x * 1.06 + jit(0.1), y - l * 0.3, z + jit(0.1) + (i < 8 ? 0 : 0.25 * l)], [x * 1.04 + jit(0.1), y - l, z + jit(0.1) + (i < 8 ? 0 : 0.3 * l)]], 0.014 + 0.014 * r(), 5);
  }
  // thrusters round the shoulder, and the fin still on it
  for (let i = 0; i < 4; i++) {
    const a = 0.45 + (i / 4) * TAU;
    if (gone(a, -2)) continue;
    f.within([rad(-2) * Math.cos(a), rad(-2) * Math.sin(a), -2], [0, 0, a], () => {
      f.block('char', [0.05, 0, 0], [0.18, 0.42, 0.5], [0, 0, 0], { bevel: 0.05 });
      for (const s of [-1, 1]) f.tube('iron', [[0.1, s * 0.16, 0], [0.12, s * 0.24, 0], [0.13, s * 0.34, 0]], [0.04, 0.06, 0.1], 10, { cap: false });
    });
  }
  fin(f, [1.8 * Math.cos(-0.9), 1.8 * Math.sin(-0.9), 1.5], -0.9);
}
// a tail fin standing out from p at the angle a round the hull
function fin(f, p, a, bent = 0) {
  f.within(p, [0, 0, a], () => {
    for (const s of [-1, 1])
      f.sheet('hull', (u, v) => {
        const z = mix(mix(-1.15, 0.1, v), mix(1, 1.15, v), u);
        return [1.7 * v, s * 0.1 * Math.sin(Math.PI * u) ** 0.7 * (1 - 0.55 * v) + bent * v * v, z];
      }, 12, 8, { w: 2, d: 1.7, flip: s > 0, shade: (u, v) => 0.4 + 0.6 * sm(0, 0.5, v) });
    f.tube('iron', [[0, 0, -1.1], [1.7, bent, 0.12]], 0.04, 6);
    f.fine(() => { for (let i = 0; i < 9; i++) f.stone('steel', [0.15 + i * 0.16, 0.1 * (1 - i * 0.05) + bent * (i / 10) ** 2, 0.05 + i * 0.05], [0.035, 0.02, 0.035], [0, 0, 0], { round: 1, rough: 0, n: 2 }); });
  });
}
// the engine: chamber, pumps and a bell ribbed with cooling tubes, on what is left of its frame
function engine(f) {
  const { r, jit, lump } = f;
  const bell = (t) => 0.3 + 0.86 * t ** 0.62;
  const L = 1.9;
  const dent = (a, t) => 1 - 0.22 * t * Math.max(0, Math.cos(a - 4.4)) ** 3 + 0.02 * (lump(a * 2, t * 4) - 0.5);
  const at = (k) => (u, v) => [bell(v) * k * dent(u * TAU, v) * Math.cos(u * TAU), bell(v) * k * dent(u * TAU, v) * Math.sin(u * TAU), v * L];
  const torn = (u, v) => v > 0.8 && lump(u * 14, 5) > 0.6 + (1 - v);
  f.sheet('char', at(1), 40, 18, { w: 5, d: 2, loop: true, flip: true, whole: true, skip: torn, tone: 1.5 });
  f.sheet('rust', at(0.95), 40, 18, { w: 5, d: 2, loop: true, whole: true, skip: torn, tone: 0.8 });
  for (let i = 0; i < 26; i++) f.tube('steel', [0.04, 0.2, 0.42, 0.7, 0.96].map((t) => { const p = at(1.02)(i / 26, t); return p; }), 0.024, 5);
  for (const t of [0.25, 0.55, 0.98]) f.tube('steel', ring(1, 36).map((_, i) => at(1.035)(i / 36, t)), t > 0.9 ? 0.05 : 0.035, 7, { cap: false });
  f.tube('glow:ember', [[0, 0, 0.12], [0, 0, 0.16]], 0.3, 18);
  // chamber, dome and the ring main feeding it
  f.tube('steel', [[0, 0, 0.1], [0, 0, -0.15], [0, 0, -0.5], [0, 0, -0.85], [0, 0, -1.02]], [0.31, 0.42, 0.47, 0.44, 0.2], 22);
  f.tube('copper', ring(0.62, 28).map(([a, b]) => [a, b, -0.3]), 0.075, 8, { cap: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; f.tube('copper', [[0.62 * Math.cos(a), 0.62 * Math.sin(a), -0.3], [0.46 * Math.cos(a), 0.46 * Math.sin(a), -0.55]], 0.035, 6); }
  for (const [x, y, k] of [[0.95, 0.15, 1], [-0.85, 0.4, 0.8]]) {
    f.tube('iron', [[x, y, -0.9], [x, y, -0.62], [x, y, -0.2], [x, y, 0.1]], [0.16 * k, 0.27 * k, 0.27 * k, 0.15 * k], 14);
    f.tube('steel', ring(0.29 * k, 18).map(([a, b]) => [x + a, y + b, -0.42]), 0.035, 6, { cap: false });
    f.tube('copper', [[x, y, -0.88], [x * 0.95, y + 0.15, -1.25], [x * 0.4, y * 0.6, -1.35], [0, 0, -1]], 0.09, 9);
    f.tube('steel', [[x, y, 0.05], [x * 0.9, y - 0.2, 0.35], [x * 0.62, y * 0.5 - 0.2, 0.3]], 0.06, 8);
  }
  // the thrust frame, its struts snapped
  const hub = ring(1.5, 8, 0.2, TAU + 0.2);
  f.tube('steel', hub.slice(0, 7).map(([a, b]) => [a, b, -1.75]), 0.07, 7);
  for (let i = 0; i < 7; i++) {
    const [a, b] = hub[i];
    const cut = r() < 0.4 ? 0.55 : 1;
    f.tube('steel', [[a * 0.22, b * 0.22, -0.95], [mix(a * 0.22, a, cut) + jit(0.05), mix(b * 0.22, b, cut) + jit(0.05), mix(-0.95, -1.75, cut)]], 0.045, 6);
  }
  for (let i = 0; i < 9; i++) f.tube(i % 2 ? 'rubber' : 'copper', [[jit(0.3), jit(0.3), -0.98], [jit(0.5), -0.45 + jit(0.2), -1.4], [jit(0.7), -1.35, -1.45 - 0.35 * r()]], 0.02, 5);
}
// a length of the hull's frame lying open like a rib cage, half its skin gone
function frame(f) {
  const { r, jit, lump } = f;
  const R = 1.84;
  const L = 2.7;
  const at = (k) => (u, v) => [R * k * Math.cos(-0.35 + u * 4.1), R * k * Math.sin(-0.35 + u * 4.1), (v - 0.5) * L];
  const gone = (u, v) => 0.62 * lump(u * 7 + 2, v * 4) + 0.5 * lump(u * 17, v * 9) > 0.32 + 0.9 * Math.min(1, 2.4 * Math.min(u, 1.02 - u));
  f.sheet('hull', at(1), 40, 16, { w: 7.5, d: L, whole: true, skip: gone, flip: true, shade: (u, v) => 0.45 + 0.6 * lump(u * 5, v * 3) });
  f.sheet('char', at(0.97), 40, 16, { w: 7.5, d: L, whole: true, skip: gone });
  for (let i = 0; i < 6; i++) {
    const z = (i / 5 - 0.5) * L;
    f.tube('steel', ring(R * 0.94, 26, -0.35, 3.75 - 0.5 * r()).map(([a, b]) => [a, b, z + jit(0.02)]), 0.055, 7);
  }
  for (let i = 0; i < 9; i++) { const a = -0.3 + i * 0.48; f.tube('steel', [[R * 0.95 * Math.cos(a), R * 0.95 * Math.sin(a), -L / 2 - 0.3 * r()], [R * 0.95 * Math.cos(a), R * 0.95 * Math.sin(a), 0], [R * 0.95 * Math.cos(a) + jit(0.15), R * 0.95 * Math.sin(a) + jit(0.15), L / 2 + 0.35 * r()]], 0.028, 5); }
}

// the crater: g(x, z) is the ground
export function crash(f, g = () => 0) {
  const { r, jit } = f;
  const on = (x, z, y = 0) => [x, g(x, z) + y, z];
  // a piece thrown to (x, z), turned by yaw, lying as the ground lies there and tipped a little by [tx, tz], sunk where it touches
  const thrown = (x, z, yaw, [tx, tz], build, o) => {
    const [gx, gz] = [(g(x + 0.6, z) - g(x - 0.6, z)) / 1.2, (g(x, z + 0.6) - g(x, z - 0.6)) / 1.2];
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const [ax, az] = [Math.atan(gx * c - gz * s), Math.atan(gx * s + gz * c)];
    f.settle(() => f.within(on(x, z), [tx - az, yaw, tz + ax], build), g, o);
  };
  // rock and frozen earth heaved up round the rim, leaning outwards, with a way in at the front
  for (const [x, z, s, a] of RIM) {
    f.within(on(x, z, 0.12 * s), [0, a, 0], () => f.crag('rock', [0, 0, 0], [1.7 * s, 1.25 * s, 1.1 * s], [0.55 + jit(0.3), jit(0.6), jit(0.3)], { n: 7, snow: 0 }));
  }
  for (let i = 0; i < 70; i++) {
    const a = r() * TAU;
    const d = 3 + 9 * r();
    const s = 0.1 + 0.3 * r() ** 2;
    f.crag('rock', on(d * Math.sin(a), d * Math.cos(a), 0.05), [1.5 * s, s, 1.2 * s], [jit(0.8), r() * 6, jit(0.8)], { n: 4, planes: 8, snow: 0, tone: 0.6 });
  }
  f.settle(() => f.within([0, 1.35, 0], [0.2, 0.6, 0.14], () => hull(f)), g, { part: 0.13, sink: 0 });
  const [ex, ez] = PIECES.engine;
  thrown(ex, ez, -1.05, [0.14, 0.5], () => engine(f), { part: 0.07 });
  const [qx, qz] = PIECES.frame;
  thrown(qx, qz, 0.75, [0, -0.13], () => frame(f), { part: 0.1 });
  const [fx, fz] = PIECES.fin;
  f.within(on(fx, fz, -0.35), [0.25, 0.8, 0.35], () => fin(f, [0, 0, 0], 1.35, 0.22));
  // the burst tank in its straps
  const [tx, tz] = PIECES.tank;
  thrown(tx, tz, 1.1, [0.4, 0.5], () => {
    const gone = (u, v) => Math.hypot((u - 0.3) * 5.2, (v - 0.62) * 3.4) + 0.5 * (f.lump(u * 16, v * 9) - 0.5) < 0.9;
    const at = (k) => (u, v) => { const [a, b] = [u * TAU, (v - 0.5) * Math.PI]; return [0.82 * k * Math.cos(b) * Math.cos(a), 0.82 * k * Math.sin(b), -0.82 * k * Math.cos(b) * Math.sin(a)]; };
    f.sheet('steel', at(1), 32, 20, { w: 5, d: 2.5, loop: true, flip: true, whole: true, skip: gone, tone: 1.2, shade: (u, v) => 0.4 + 0.6 * sm(0.1, 0.35, Math.hypot(u - 0.3, v - 0.62)) });
    f.sheet('char', at(0.96), 32, 20, { w: 5, d: 2.5, loop: true, whole: true, skip: gone });
    for (const t of [0, 1.57]) f.within([0, 0, 0], [0, t, 0], () => f.tube('iron', ring(0.85, 34).map(([a, b]) => [a, b, 0]), 0.04, 6, { cap: false }));
    f.tube('copper', [[0, 0.8, 0], [0, 1.05, 0.05], [0.3, 1.2, 0.2], [0.75, 1.02, 0.35]], 0.06, 8);
  }, { part: 0.12 });
  // the hatch, blown clear, and its ring
  const [hx, hz] = PIECES.hatch;
  thrown(hx, hz, 0.7, [0.05, -0.04], () => {
    f.tube('hull', [[0, -0.07, 0], [0, 0.03, 0], [0, 0.09, 0], [0, 0.12, 0]], [0.72, 0.72, 0.62, 0.2], 26);
    f.tube('steel', ring(0.7, 26).map(([a, b]) => [a, 0, b]), 0.05, 7, { cap: false });
    f.tube('iron', ring(0.24, 18).map(([a, b]) => [a, 0.2, b]), 0.025, 6, { cap: false });
    for (let i = 0; i < 4; i++) f.tube('iron', [[0, 0.17, 0], [0.24 * Math.cos(i * 1.57), 0.2, 0.24 * Math.sin(i * 1.57)]], 0.018, 5);
    for (let i = 0; i < 6; i++) f.block('steel', [0.6 * Math.cos(i * 1.05), 0.06, 0.6 * Math.sin(i * 1.05)], [0.16, 0.07, 0.09], [0, -i * 1.05, 0], { bevel: 0.015 });
  });
  // a landing leg: piston, drag struts and foot
  const [sx, sz] = PIECES.strut;
  thrown(sx, sz, 0.5, [0, 0.3], () => {
    f.tube('steel', [[-1.3, 0.25, 0], [0, 0.05, 0]], 0.13, 12);
    f.tube('iron', [[0, 0.05, 0], [0.95, -0.1, 0]], 0.075, 10);
    for (const x of [-1.25, -0.6, -0.02]) f.tube('iron', [[x - 0.04, 0.25 - (x + 1.3) * 0.154 + 0.006, 0], [x + 0.04, 0.25 - (x + 1.3) * 0.154 - 0.006, 0]], 0.165, 12);
    for (const k of [-1, 1]) f.tube('steel', [[-0.15, 0.07, 0], [-0.7, 0.06, k * 0.55], [-1.25, 0.1, k * 0.75]], 0.045, 7);
    f.along([1.05, -0.06, 0], [1, 0.25, 0.1], () => f.tube('char', [[0, -0.08, 0], [0, 0.02, 0], [0, 0.07, 0]], [0.2, 0.52, 0.5], 20, { tone: 1.6 }));
  }, { part: 0.16 });
  // plates, bent beams and cable all the way out
  for (let i = 0; i < 24; i++) {
    const a = r() * TAU;
    const d = 3.4 + 9.5 * r() ** 0.8;
    const [x, z] = [d * Math.sin(a), d * Math.cos(a)];
    const s = 0.7 + 1.1 * r() ** 2;
    thrown(x, z, r() * 6, [jit(0.1), jit(0.1)], () => plate(f, s, s * (0.8 + 0.8 * r()), { curl: 0.24, kind: r() < 0.7 ? 'hull' : 'rust', tone: 0.6 + 0.5 * r() }), { part: 0.3, sink: 0.05 });
  }
  for (let i = 0; i < 9; i++) {
    const a = r() * TAU;
    const d = 3.6 + 7 * r();
    const [x, z] = [d * Math.sin(a), d * Math.cos(a)];
    const l = 0.8 + 1.2 * r();
    thrown(x, z, r() * 6, [jit(0.1), jit(0.04)], () => {
      const pts = [[-l, 0, 0], [-l * 0.3, 0.05, 0.03], [l * 0.35, 0.05 + 0.08 * r(), jit(0.25)], [l, 0.02 + 0.2 * r(), jit(0.4)]];
      for (const y of [-0.06, 0.06]) for (let k = 0; k < 3; k++) f.plank('steel', pts[k].map((v, j) => v + (j === 1 ? y : 0)), pts[k + 1].map((v, j) => v + (j === 1 ? y : 0)), 0.11, 0.022, { n: [0, 1, 0] });
      for (let k = 0; k < 3; k++) f.plank('steel', pts[k], pts[k + 1], 0.12, 0.018, { n: [0, 0, 1] });
    }, { part: 0.22 });
  }
  cables(f, [1.2, g(1.2, 1.8) + 1.2, 1.8], [5.2, 0, 3.4], g, 5);
  cables(f, [-1.6, g(-1.6, 2) + 0.9, 2], [ex + 1.2, 0, ez - 0.8], g, 6);
  cables(f, [-1.2, g(-1.2, -2.4) + 1, -2.4], [tx + 0.8, 0, tz + 0.6], g, 4);
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU;
    const d = 2.4 + 6.4 * r() ** 1.4;
    f.stone('glow:ember', on(d * Math.sin(a), d * Math.cos(a), 0.02), [0.06 + 0.13 * r(), 0.05, 0.06 + 0.11 * r()], [0, r() * 3, 0], { n: 2, rough: 0.3 });
  }
  FLAMES.forEach(([x, z, y, size], i) => {
    f.mark('fire', on(x, z, y), { size, wild: true, decor: i > 0 });
    if (i !== 1) f.mark('light', on(x, z, y + 0.6 * size + 0.3), { colour: 'ember', power: 22 * size, reach: 9 + 7 * size, fire: true });
  });
  for (const [x, z, k] of [[0, 0, 2.7], [ex, ez, 1.3], [tx, tz, 1]]) f.mark('fume', on(x, z, 1.4), { k });
  for (const [x, z, reach] of Object.values(PIECES)) f.mark('thaw', on(x, z), { reach });
  for (const [x, z, s] of HEAPS.crash) heap(f, [x, z], s, g);
}
