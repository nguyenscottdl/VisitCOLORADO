// The lift of the apartment house: how it runs from floor to floor and waits for whoever stands in its door, its cab, its sliding leaves and its buttons; metres, its door toward +z

import { HIGH, LIFT } from './highplan.js';
import { write } from './kanji.js';
import { mirror } from './fitted.js';

const { n: N, floor: F } = HIGH;
const FLAT = [0, 0, 0];
const T = Math.PI / 2;
// metres a second, how soon it reaches that, seconds its doors take, and how long it waits with them shut
const RUN = { speed: 2.4, gain: 1.3, doors: 0.9, wait: 0.35 };
// where its buttons are in the cab: two columns in the wall on your right as you walk in
export const BUTTONS = Array.from({ length: N + 1 }, (_, k) => ({ k, x: LIFT.w / 2 - 0.045, y: 0.86 + Math.floor(k / 2) * 0.09, z: 0.36 - (k % 2) * 0.1 }));
export const nameOf = (k) => (k === N ? 'the roof' : k ? `floor ${k + 1}` : 'the hall');

export function createTowerLift({ sound = () => {} } = {}) {
  let [at, y, gate, to, speed, wait] = [0, 0, 0, null, 0, 0];
  const next = [];
  return {
    // the floor it is at or last left, how high its own floor is over the lowest, how far its doors are shut, and where it is going
    get at() { return at; },
    get y() { return y; },
    get gate() { return gate; },
    get to() { return to; },
    get moving() { return speed > 0; },
    // whether you can step in or out on storey k
    open: (k) => at === k && speed === 0 && gate < 0.3,
    put(k) { [at, y, gate, to, speed, wait] = [k, k * F, 0, null, 0, 0]; next.length = 0; },
    // sends it to storey k, or lets it know it is wanted there after
    go(k) {
      if (to === null && at === k) return false;
      if (to === null) (to = k), (wait = RUN.wait), sound('shut');
      else if (to !== k && !next.includes(k)) next.push(k);
      return true;
    },
    // blocked: somebody stands in its door
    step(dt, blocked = false) {
      if (to === null) {
        if (gate > 0) gate = Math.max(0, gate - dt / RUN.doors);
        else if (next.length && !blocked) this.go(next.shift());
        return;
      }
      if (speed === 0 && gate < 1) {
        gate = blocked ? Math.max(0, gate - dt / RUN.doors) : Math.min(1, gate + dt / RUN.doors);
        return;
      }
      if (speed === 0 && wait > 0) return void (wait -= dt);
      const goal = to * F;
      const left = Math.abs(goal - y);
      speed = Math.min(RUN.speed, speed + RUN.gain * dt, Math.max(0.12, Math.sqrt(2 * RUN.gain * 0.8 * left)));
      y += Math.sign(goal - y) * Math.min(left, speed * dt);
      if (Math.abs(goal - y) > 1e-4) return;
      [at, y, speed, to] = [to, goal, 0, null];
      sound('open');
    },
  };
}

// ---- its pieces, each about its own origin ----

const plate = (f, x, y, w, h, kind, tone, d = 0.016) => f.block(kind, [x, y, 0], [w, h, d], FLAT, { bevel: 0.004, tone });
// the cab about the middle of its floor: laminate walls over a steel foot, a rail, a mirror, a lit ceiling, the plate of buttons, a row of numbers over its door
export function towerCab(f) {
  const [w, d, h] = [LIFT.w, LIFT.d, 2.24];
  f.block('steel', [0, -0.06, 0.02], [w + 0.04, 0.1, d + 0.06], FLAT, { bevel: 0.01, tone: 0.7 });
  f.sheet('leafplastic', (u, v) => [(u - 0.5) * w, 0.002, (v - 0.5) * d], 6, 6, { w, d, tone: [0.36, 0.3, 0.26], shade: (u, v) => 0.86 + 0.24 * f.lump(u * 9, v * 9) });
  // the back and the sides
  for (const [turn, deep, wide] of [[0, d / 2, w], [T, w / 2, d], [-T, w / 2, d]]) f.within([0, 0, 0], [0, turn, 0], () => f.within([0, 0, -deep], FLAT, () => {
    plate(f, 0, h / 2, wide, h, 'hull', 0.5, 0.03);
    f.within([0, 0, 0.018], FLAT, () => {
      for (let i = 0; i < 3; i++) plate(f, (i - 1) * (wide / 3), 1.24, wide / 3 - 0.008, 1.94, 'leafplastic', [[0.78, 0.66, 0.5], [0.82, 0.7, 0.54], [0.76, 0.65, 0.5]][i]);
      plate(f, 0, 0.14, wide - 0.004, 0.25, 'brushed', 0.7);
      // the rail ends short of the buttons
      const [a, b] = [-wide / 2 + 0.12, turn === -T ? 0.12 : wide / 2 - 0.12];
      f.tube('brushed', [[a, 0.9, 0.05], [b, 0.9, 0.05]], 0.016, 10, { tone: 0.95 });
      for (const s of [a + 0.04, (a + b) / 2, b - 0.04]) f.tube('brushed', [[s, 0.9, 0.005], [s, 0.9, 0.05]], 0.009, 7, { tone: 0.8 });
    });
  }));
  // a mirror to see who stands behind you
  f.within([0, 1.5, -d / 2 + 0.03], FLAT, () => { mirror(f, 0.62, 0.86); for (const s of [-1, 1]) { plate(f, s * 0.31, 0, 0.02, 0.88, 'brushed', 0.7, 0.014); plate(f, 0, s * 0.43, 0.64, 0.02, 'brushed', 0.7, 0.014); } });
  // beside its door and over it
  const side = (w - LIFT.door) / 2;
  for (const s of [-1, 1]) { f.within([s * (LIFT.door / 2 + side / 2), h / 2, d / 2], FLAT, () => f.block('brushed', FLAT, [side + 0.02, h, 0.04], FLAT, { bevel: 0.006, tone: 0.72 })); }
  f.block('brushed', [0, 2.18, d / 2], [w, 0.2, 0.04], FLAT, { bevel: 0.006, tone: 0.72 });
  f.block('brushed', [0, 0.004, d / 2 + 0.03], [LIFT.door, 0.014, 0.12], FLAT, { bevel: 0.003, tone: 0.9 });
  f.within([0, 2.17, d / 2 - 0.022], [0, Math.PI, 0], () => {
    f.block('rubber', [0, 0, 0.004], [0.96, 0.11, 0.014], FLAT, { bevel: 0.004, tone: 0.5 });
    for (let k = 0; k <= N; k++) write(f, k === N ? 'R' : String(k + 1), [-0.42 + k * 0.07, 0.018, 0.013], k > 8 && k < N ? 0.034 : 0.045, { tone: [0.9, 0.86, 0.74] });
  });
  // the plate of buttons on the wall
  const [x, z0, y0, y1] = [w / 2 - 0.026, 0.31, 0.72, 1.86];
  f.within([x, 0, z0], [0, -T, 0], () => {
    f.block('brushed', [0, (y0 + y1) / 2, 0], [0.27, y1 - y0, 0.012], FLAT, { bevel: 0.004, tone: 0.9 });
    for (const q of BUTTONS) {
      const u = q.z - z0;
      f.tube('leafplastic', [[u, q.y, 0.005], [u, q.y, 0.017]], 0.03, 18, { tone: [1.02, 0.98, 0.86] });
      f.tube('brushed', Array.from({ length: 19 }, (_, i) => [u + 0.032 * Math.cos((i * Math.PI) / 9), q.y + 0.032 * Math.sin((i * Math.PI) / 9), 0.008]), 0.003, 5, { cap: false, tone: 0.6 });
      write(f, q.k === N ? 'R' : String(q.k + 1), [u, q.y, 0.018], q.k > 8 && q.k < N ? 0.024 : 0.032, { tone: 0.05 });
    }
    for (const [u, word, tone] of [[-0.05, '開', [0.3, 0.7, 0.4]], [0.05, '閉', [1.02, 0.98, 0.86]]]) { f.block('leafplastic', [u, 0.77, 0.01], [0.055, 0.045, 0.014], FLAT, { bevel: 0.006, tone }); write(f, word, [u, 0.77, 0.0175], 0.03, { tone: 0.05 }); }
    f.tube('leafplastic', [[0, 1.52, 0.005], [0, 1.52, 0.02]], 0.026, 16, { tone: [0.95, 0.12, 0.08] });
    write(f, '非常', [0, 1.57, 0.007], 0.03, { tone: [0.6, 0.05, 0.04] });
    for (let i = 0; i < 6; i++) f.block('void', [0, 1.62 + i * 0.012, 0.0065], [0.09, 0.005, 0.002], FLAT, { bevel: 0.0005 });
    f.block('leafplastic', [0, 1.77, 0.008], [0.2, 0.1, 0.006], FLAT, { bevel: 0.002, tone: [1.0, 0.98, 0.9] });
    write(f, '定員九名', [0, 1.77, 0.012], 0.036, { tone: 0.08 });
  });
  // the ceiling: a frame round a lit panel, a grille
  f.block('hull', [0, h + 0.05, 0], [w + 0.03, 0.08, d + 0.03], FLAT, { bevel: 0.008, tone: 0.6 });
  f.block('leafplastic', [0, h + 0.002, 0], [w, 0.02, d], FLAT, { bevel: 0.003, tone: [0.86, 0.84, 0.76] });
  f.block('glow:tube', [0, h - 0.012, 0.08], [w - 0.5, 0.012, d - 0.6], FLAT, { bevel: 0.003 });
  for (const s of [-1, 1]) { f.block('brushed', [s * (w / 2 - 0.24), h - 0.012, 0.08], [0.03, 0.02, d - 0.56], FLAT, { bevel: 0.004, tone: 0.8 }); f.block('brushed', [0, h - 0.012, 0.08 + s * (d / 2 - 0.29)], [w - 0.46, 0.02, 0.03], FLAT, { bevel: 0.004, tone: 0.8 }); }
  for (let i = 0; i < 5; i++) f.block('void', [0, h - 0.009, -0.6 + i * 0.022], [0.5, 0.004, 0.01], FLAT, { bevel: 0.001 });
}
// one half of its doors, its closing edge at 0, reaching toward +x; the hall's side faces +z
export function towerLeaf(f) {
  // it runs on behind the frame at its side and over its top
  const [w, h] = [LIFT.door / 2 + 0.085, 2.13];
  f.block('paint', [w / 2 + 0.002, h / 2, 0], [w - 0.002, h - 0.012, 0.028], FLAT, { bevel: 0.004, tone: [0.5, 0.56, 0.54] });
  for (const s of [-1, 1]) f.within([0, 0, s * 0.0145], [0, s > 0 ? 0 : Math.PI, 0], () => {
    f.block('leafmetal', [(s * w) / 2, 1.0, 0], [w - 0.012, 0.05, 0.004], FLAT, { bevel: 0.001, tone: [1.6, 0.7, 0.24] });
    f.block('brushed', [(s * w) / 2, 0.1, 0], [w - 0.012, 0.18, 0.004], FLAT, { bevel: 0.001, tone: 0.8 });
  });
  f.block('rubber', [0.002, h / 2, 0], [0.004, h - 0.012, 0.029], FLAT, { bevel: 0.001, tone: 2 });
}
// what lights up: a button's ring, and a number over the doors
export function towerRing(f) {
  f.tube('glow:sodium', Array.from({ length: 19 }, (_, i) => [0.0245 * Math.cos((i * Math.PI) / 9), 0.0245 * Math.sin((i * Math.PI) / 9), 0]), 0.0032, 5, { cap: false });
}
export function towerDot(f) {
  f.block('glow:sodium', FLAT, [0.04, 0.012, 0.004], FLAT, { bevel: 0.0015 });
}
// where its doors run, from the middle of the cab: its own and the hall's
export const LEAFZ = { cab: LIFT.d / 2 + 0.04, hall: LIFT.sill - 0.2 - 0.019 - LIFT.z };
// one half of the glass doors of the entrance, its closing edge at 0, reaching toward +x, 自動 on both its faces
export function towerSlide(f) {
  const [w, h, tone] = [1.27, 2.33, [0.52, 0.48, 0.42]];
  f.block('glasspane', [w / 2, h / 2, 0], [w - 0.08, h - 0.1, 0.008], FLAT, { bevel: 0.001 });
  for (const x of [0.027, w - 0.025]) f.block('hull', [x, h / 2, 0], [0.05, h, 0.045], FLAT, { bevel: 0.006, tone });
  for (const [y, d] of [[0.065, 0.12], [1.0, 0.045], [h - 0.035, 0.07]]) f.block('hull', [w / 2, y, 0], [w - 0.06, d, 0.04], FLAT, { bevel: 0.006, tone });
  f.block('rubber', [0.002, h / 2, 0], [0.005, h - 0.01, 0.03], FLAT, { bevel: 0.001, tone: 1.2 });
  f.fine(() => { for (const s of [1, -1]) f.within([0.42, 1.34, s * 0.006], [0, s > 0 ? 0 : Math.PI, 0], () => write(f, '自動', FLAT, 0.12, { tone: [0.7, 0.08, 0.06] })); });
}
// where its two halves stand, [x, z, turn], open 0..1
export const slideAt = (open) => [1, -1].map((k) => [HIGH.door.x + k * open * (HIGH.door.w / 2 - 0.04), HIGH.d / 2 - 0.07, k > 0 ? 0 : Math.PI]);
