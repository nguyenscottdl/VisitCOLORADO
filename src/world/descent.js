// Descent to the ice planet: one timeline in seconds, the dive camera in orbit and the camera over the town

import { cameraBasis } from '../terminal/view-camera.js';
import { layout } from '../terminal/bodies.js';

// hold: where it waits inside the cloud until the ground is made; load and woke: where the boot screen waits for it, and when you are up, once the pod is down for good
export const DESCENT = { dive: 5.0, heat: [3.4, 5.0], thick: [4.1, 4.9], hold: 5.3, base: 6.4, burn: [8.7, 10.4], land: 10.4, hatch: [12.0, 13.3], out: [13.2, 15.7], title: 13.9, end: 15.9, load: 6.6, woke: 11.6, reduced: 0.6, back: 0.6 };
// the pod, in metres: how high it starts, its floor, the seat's eye over the floor, yours standing, how far it leans forward falling, how deep it rams itself in, and how it is left leaning, [forward, sideways]
export const POD = { top: 520, floor: 0.55, seat: 0.76, eye: 1.1, back: 0.44, lean: 0.34, clear: 3.4, sunk: 0.32, tip: [0.075, 0.14] };

const PLANET_R = 4.4;
const LAND_ALT = 0.12;
const PITCH = (25 * Math.PI) / 180;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a, k) => a.map((x) => x * k);
const add = (a, b, k = 1) => a.map((x, i) => x + k * b[i]);
const unit = (a) => scale(a, 1 / Math.hypot(...a));

// unit vector part-way from a to b along the great circle
function slerp(a, b, t) {
  const c = Math.min(1, Math.max(-1, dot(a, b)));
  const w = Math.acos(c);
  if (w < 1e-9) return a.slice();
  const s = Math.sin(w);
  return add(scale(a, Math.sin((1 - t) * w) / s), b, Math.sin(t * w) / s);
}

// where the dive comes down: on the ice beside the crater, on the home camera's side, facing the crater
export function landing(lay = layout()) {
  const C = lay.earth.crater.dir;
  const H = unit(cameraBasis(16).pos);
  const toward = unit(add(H, C, -dot(C, H)));
  const th = 0.75 * lay.earth.crater.size;
  const dir = add(scale(C, Math.cos(th)), toward, Math.sin(th));
  const ahead = unit(add(C, dir, -dot(C, dir)));
  return { dir, ahead };
}

export const PLANET = 'Copper 9';

// where the landing spot shows on screen, in CSS px from the top left; null when it faces away, is behind the camera or off the frame
export function pinAt(cam, tan, W, H, { land = landing(), r = PLANET_R } = {}) {
  const p = scale(land.dir, r);
  const d = add(p, cam.pos, -1);
  if (dot(land.dir, d) >= 0) return null;
  const z = dot(d, cam.fwd);
  if (z <= 1e-6) return null;
  const nx = dot(d, cam.right) / (z * tan[0]);
  const ny = dot(d, cam.up) / (z * tan[1]);
  if (Math.abs(nx) > 1 || Math.abs(ny) > 1) return null;
  return { x: (nx * 0.5 + 0.5) * W, y: (0.5 - ny * 0.5) * H };
}

// camera on the dive, u from 0 (the orbit view) to 1 (just above the ice)
export function diveCamera(u, { home = cameraBasis(16), land = landing(), r = PLANET_R, alt = LAND_ALT } = {}) {
  u = clamp01(u);
  const r0 = Math.hypot(...home.pos);
  const r1 = r + alt;
  const where = slerp(scale(home.pos, 1 / r0), land.dir, sm(0, 1, u));
  const dist = Math.exp(Math.log(r0) + (Math.log(r1) - Math.log(r0)) * u * u);
  const fwdEnd = add(scale(land.ahead, Math.cos(PITCH)), land.dir, -Math.sin(PITCH));
  const upEnd = unit(add(land.dir, fwdEnd, -dot(land.dir, fwdEnd)));
  const k = sm(0.35, 1, u);
  const fwd = slerp(home.fwd, fwdEnd, k);
  const upRaw = slerp(home.up, upEnd, k);
  const up = unit(add(upRaw, fwd, -dot(upRaw, fwd)));
  return { pos: scale(where, dist), fwd, right: cross(fwd, up), up };
}

// how the pod leans at a moment, [forward, sideways] in radians
const leanAt = (d) => [POD.lean * sm(3, 120, d.fall) + POD.tip[0] * d.tip, POD.tip[1] * d.tip];
// a point of the pod's own, h up and ahead of its middle, in metres from its foot: [right, up, ahead] before it is turned to its yaw
function inPod([lean, roll], h, ahead) {
  const [c, k] = [Math.cos(lean), Math.sin(lean)];
  const y = h * Math.cos(roll);
  return [-h * Math.sin(roll), y * c - ahead * k, ahead * c + y * k];
}

// where the pod is and what it is doing at a moment d of the descent, over spot = { pod, out }, each { x, y, z, yaw } on the ground
export function podAt(d, { pod }) {
  const [lean, roll] = leanAt(d);
  return { x: pod.x, y: pod.y, z: pod.z, yaw: pod.yaw, fall: d.fall, lean, roll, hatch: d.hatch, burn: d.burn };
}

// your eyes at that moment: in the seat, then up, out over the hatch and into the snow
export function podCamera(d, { pod, out }, ms = 0) {
  const u = d.out;
  const tilt = leanAt(d);
  const step = (a, b) => sm(a, b, u);
  const ahead = -POD.back + (POD.clear + POD.back) * (0.35 * step(0, 0.45) + 0.65 * step(0.3, 1));
  const sit = POD.seat + (POD.eye - POD.seat) * step(0, 0.35);
  const down = sm(0.9, POD.clear - 0.5, ahead);
  const bob = 0.035 * Math.sin(u * Math.PI * 5) * step(0.1, 0.3) * (1 - step(0.8, 1));
  const shake = 0.014 * d.burn + 0.09 * d.jolt;
  const s = ms / 1000;
  // tipped, the seat swings with the hull
  const [px, py, pa] = inPod(tilt, POD.floor + sit, ahead);
  const [side, on] = [px * (1 - down), pa * (1 - down) + ahead * down];
  const [c, k] = [Math.cos(pod.yaw), Math.sin(pod.yaw)];
  return {
    pos: [pod.x + side * c - k * on, (pod.y + d.fall + py) * (1 - down) + (out.y + POD.eye) * down + bob + shake * Math.sin(s * 71), pod.z - side * k - c * on],
    yaw: pod.yaw + 0.4 * shake * Math.sin(s * 53 + 1),
    pitch: -0.1 - tilt[0] * (1 - down) + 0.06 * step(0.2, 0.8) + 0.5 * shake * Math.sin(s * 61 + 2),
    roll: down === 1 ? 0 : tilt[1] * (1 - down) + 0.5 * shake * Math.sin(s * 43),
    inside: ahead < 1.0,
  };
}

// your eyes as you come to: on your side in the snow, then on your knees, then up at pose = { pos, yaw, pitch }
export function wakeCamera(d, { pos, yaw, pitch }, ms = 0) {
  const [knees, up] = [sm(0, 0.5, d.rise), sm(0.42, 1, d.rise)];
  const s = ms / 1000;
  const breath = 0.012 * Math.sin(s * 2.4) * (1 - up);
  const h = 0.24 + 0.4 * knees + (POD.eye - 0.64) * up;
  return {
    pos: [pos[0], pos[1] - POD.eye + h + breath, pos[2]],
    yaw: yaw + 0.35 * (1 - knees) - 0.12 * Math.sin(Math.PI * up) * (1 - up),
    pitch: pitch * up + 0.34 * (1 - knees) - 0.4 * Math.sin(Math.PI * knees) * (1 - up),
    roll: 1.15 * (1 - knees) + 0.1 * Math.sin(Math.PI * up),
  };
}

// coming to like a machine starting up: how long its self-test runs, then how far the picture is off as it switches on, is lost once and holds, and the blocks it sharpens through, in px
const BOOT = {
  log: DESCENT.load + 1.6,
  lids: [[0.15, 1], [0.28, 0.8], [0.36, 0.74], [0.62, 0], [0.86, 0], [0.89, 1], [1.06, 1], [1.12, 0.76], [1.32, 0]],
  blocks: [28, 20, 14, 10, 7, 5, 4, 3],
  each: 0.26,
};
// a restart after the cold took you: how long its shorter self-test runs, and when the picture is sharp again
const RESTART = 3;
export const AWAKE = { long: BOOT.log, short: RESTART, sharp: RESTART + BOOT.lids[0][0] + BOOT.blocks.length * BOOT.each };
// s seconds after you begin to come to, behind a self-test log seconds long: { log 0..1 through it, lids 1 off to 0 on, grain in px }
export function bootAt(at, log = BOOT.log) {
  const s = at - log;
  const k = BOOT.lids.findIndex(([t]) => t > s);
  let lids = k < 0 ? 0 : 1;
  if (k > 0) {
    const [[a, p], [b, q]] = [BOOT.lids[k - 1], BOOT.lids[k]];
    lids = p + (q - p) * sm(a, b, s);
  }
  return { log: at > 0 && s < BOOT.lids[0][0] ? Math.min(1, at / log) : 0, lids, grain: s < BOOT.lids[0][0] ? 0 : (BOOT.blocks[Math.floor((s - BOOT.lids[0][0]) / BOOT.each)] ?? 0) };
}

// everything the descent shows at t seconds after the press; again: the pod is down already and you come to where you last stood
export function descentAt(t, { reduced = false, again = false } = {}) {
  const D = DESCENT;
  const still = { u: 0, heat: 0, shake: 0, cloud: 0, thick: 0, white: 0, lids: 0, log: 0, grain: 0, rise: 1, fall: 0, burn: 0, jolt: 0, tip: 1, hatch: 1, out: 1 };
  if (reduced && again) {
    const dark = t <= D.reduced / 2;
    const done = t >= D.reduced;
    return { ...still, phase: done ? 'done' : 'below', scene: 'town', chrome: 0, lids: dark ? 1 : 0, log: dark ? D.load / BOOT.log : 0, title: dark ? 0 : 1, done };
  }
  if (again) {
    const done = t >= D.woke;
    return { ...still, phase: done ? 'done' : 'below', scene: 'town', chrome: 0, ...bootAt(t), rise: sm(BOOT.log + 0.5, D.woke, t), title: sm(D.woke - 1.6, D.woke, t), done };
  }
  if (reduced) {
    const half = D.reduced / 2;
    const town = t >= half;
    const white = t >= D.reduced ? 0 : clamp01(1 - Math.abs(t - half) / half);
    const done = t >= D.reduced;
    return { phase: done ? 'done' : town ? 'below' : 'dive', scene: town ? 'town' : 'orbit', chrome: town ? 0 : 1 - t / half, u: 0, heat: 0, shake: 0, cloud: 0, thick: 0, white, lids: 0, rise: 1, fall: 0, burn: 0, jolt: 0, tip: 1, hatch: 1, out: 1, title: town ? 1 : 0, done };
  }
  const [h0, h1] = D.heat;
  const heat = t > h0 && t < h1 ? Math.sin((Math.PI * (t - h0)) / (h1 - h0)) : 0;
  const before = t < D.dive;
  const s = clamp01((D.land - t) / (D.land - D.dive));
  const since = t - D.land;
  const all = {
    phase: t < h0 ? 'dive' : t < D.base ? 'clouds' : 'below',
    scene: before ? 'orbit' : 'town',
    chrome: 1 - sm(0, 0.6, t),
    u: clamp01(t / D.dive),
    heat,
    shake: heat,
    cloud: before ? sm(3.6, D.dive, t) : 1 - sm(D.hold, D.base, t),
    thick: before ? sm(...D.thick, t) : 1 - sm(D.hold, D.base, t),
    white: 0,
    lids: 0,
    rise: 1,
  };
  return {
    ...all,
    phase: t >= D.end ? 'done' : all.phase,
    // the snow it throws up over the window
    white: since < 0 ? 0 : 0.85 * Math.exp(-since * 2.8) * (1 - sm(1.4, 2, since)),
    fall: t >= D.land ? 0 : POD.top * s ** 1.45,
    burn: t >= D.land ? Math.max(0, 1 - since / 0.25) : sm(D.burn[0], D.burn[0] + 0.5, t),
    jolt: since < 0 ? 0 : Math.exp(-since * 5),
    // it rocks once as it bites, and stays leaning
    tip: since < 0 ? 0 : 1 - Math.exp(-since * 3.4) * Math.cos(since * 8),
    hatch: sm(D.hatch[0], D.hatch[1], t),
    out: sm(D.out[0], D.out[1], t),
    title: sm(D.title, D.end, t),
    done: t >= D.end,
  };
}

// going back up: a white fade with the switch half-way
export function returnAt(t) {
  const half = DESCENT.back / 2;
  const done = t >= DESCENT.back;
  return { scene: t < half ? 'town' : 'orbit', white: done ? 0 : clamp01(1 - Math.abs(t - half) / half), done };
}
