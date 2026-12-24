// Walking on Copper 9: the ground's height, the player's body, and what stops it

import { siteFlat, indoors } from './sites.js';
import { planScenery } from './scenery.js';
import { SOLE } from './sole.js';
import { POD } from './descent.js';

export const WALK = { eye: 1.1, walk: 1.5, run: 4.0, turn: 1.8, look: 0.005, pitchMax: 1.2, radius: 0.3, stride: 0.8, runStride: 1.5, foot: [SOLE.wide, SOLE.long], edge: { x: 620, zMin: -740, zMax: 380 } };
const EASE = 0.08;
const BOB = 0.03;
const FOOT = 0.09;
// how far you go before the first foot is down, and how much of a stride each lands ahead of you
const FIRST = 0.1;
const LEAD = 0.3;
const PUSHES = 8;
const CLIMB = Math.tan((38 * Math.PI) / 180);
const LAND_EDGE = 64;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// the snow's height at (x, z): soft drifts, flat within 60 m of where you land
export function groundHeight(x, z) {
  const flat = Math.min(1, Math.hypot(x, z) / 60) * siteFlat(x, z);
  return flat * (1.6 * Math.sin(x * 0.021 + 0.4) * Math.sin(z * 0.017) + 0.8 * Math.sin(x * 0.07 + z * 0.05));
}

// moves (x, z) out of a block's turned footprint grown by r; returns the new point
function outOfBlock(b, x, z, r) {
  const c = Math.cos(b.yaw ?? 0);
  const s = Math.sin(b.yaw ?? 0);
  const dx = x - b.x;
  const dz = z - b.z;
  let lx = c * dx - s * dz;
  let lz = s * dx + c * dz;
  const hw = b.w / 2;
  const hd = b.d / 2;
  const qx = clamp(lx, -hw, hw);
  const qz = clamp(lz, -hd, hd);
  const ex = lx - qx;
  const ez = lz - qz;
  const d = Math.hypot(ex, ez);
  if (d >= r) return null;
  if (d > 1e-9) {
    lx = qx + (ex / d) * r;
    lz = qz + (ez / d) * r;
  } else if (hw - Math.abs(lx) < hd - Math.abs(lz)) lx = Math.sign(lx || 1) * (hw + r);
  else lz = Math.sign(lz || 1) * (hd + r);
  return [b.x + c * lx + s * lz, b.z - s * lx + c * lz];
}

// the player: step(dt, { fwd, side, turn, run, pace }) walks; look(dx, dy) turns the head by a drag in px; on a land, its slopes, edge and tree trunks hold you; deck(x, z) is the height of any floor there, and under is the cellar below one
export function createWalker({ plan = { blocks: [], rubble: [] }, land = null, trunks = null, deck = null, under = null, x = 0, z = 0, yaw = 0, pitch = -0.04 } = {}) {
  const earth = land ? (px, pz) => land.height(px, pz) : groundHeight;
  const over = deck ? (px, pz) => Math.max(earth(px, pz), deck(px, pz)) : earth;
  // how high you stand, which says which of two floors you are on
  let level = Infinity;
  const ground = under ? (px, pz) => under.height(px, pz, level) ?? over(px, pz) : over;
  const half = land ? land.size / 2 - LAND_EDGE : 0;
  const edge = land ? (land.edge ?? { x: half, zMin: -half, zMax: half }) : WALK.edge;
  const blocks = [...(plan.blocks ?? []), ...(plan.solids ?? []), ...(land?.below ? [] : planScenery(land).solids)];
  const rocks = (plan.rubble ?? []).map((q) => ({ x: q.x, z: q.z, r: 0.5 * q.s }));
  let vx = 0;
  let vz = 0;
  let walked = 0;
  let nextStep = FIRST;
  let side = 1;
  let pose = null;
  // where each foot last stood, and the free foot on its way
  const stood = {};
  let swing = null;
  let gap = FIRST;
  const foot = (px, pz, s, way, ahead = 0) => [px + s * FOOT * Math.cos(way) - ahead * Math.sin(way), pz - s * FOOT * Math.sin(way) - ahead * Math.cos(way)];

  // whether a block stands in the way of feet at height y: some only do from lo up to hi
  const bars = (b, y) => (b.lo === undefined || y >= b.lo) && (b.hi === undefined || y < b.hi);
  // pushes the body out of every block, rock and trunk it overlaps, then keeps it inside the edge
  function settle(px, pz, feet = ground(x, z)) {
    const below = under?.walls(px, pz, feet);
    const round = below ? [] : trunks ? [...rocks, ...trunks.near(px, pz, WALK.radius + 1)] : rocks;
    for (let k = 0; k < PUSHES; k++) {
      let moved = false;
      for (const list of below ? [below] : under ? [blocks, under.rim] : [blocks]) for (const b of list) {
        if (Math.abs(px - b.x) > b.w + b.d + 2 || Math.abs(pz - b.z) > b.w + b.d + 2 || !bars(b, feet)) continue;
        const p = outOfBlock(b, px, pz, WALK.radius);
        if (p) {
          [px, pz] = p;
          moved = true;
        }
      }
      for (const q of round) {
        const dx = px - q.x;
        const dz = pz - q.z;
        const d = Math.hypot(dx, dz);
        const min = q.r + WALK.radius;
        if (d >= min) continue;
        const ux = d > 1e-9 ? dx / d : 0;
        const uz = d > 1e-9 ? dz / d : 1;
        px = q.x + ux * min;
        pz = q.z + uz * min;
        moved = true;
      }
      if (!moved) break;
    }
    if (land?.hold) [px, pz] = land.hold(px, pz);
    return [clamp(px, -edge.x, edge.x), clamp(pz, edge.zMin, edge.zMax)];
  }

  // the ground's rise per metre at (px, pz), x and z
  const e = 0.1;
  const grad = (px, pz) => [(ground(px + e, pz) - ground(px - e, pz)) / (2 * e), (ground(px, pz + e) - ground(px, pz - e)) / (2 * e)];
  // keeps a move from (x, z) to (nx, nz) off ground steeper than 38° on the way up: slides along the contour, else along one axis, else stays
  function climb(nx, nz) {
    const h0 = ground(x, z);
    const fine = (ax, az) => under?.height(ax, az, level) != null || ground(ax, az) - h0 <= 1e-9 || Math.hypot(...grad(ax, az)) <= CLIMB;
    if (!land || fine(nx, nz)) return [nx, nz];
    const [gx, gz] = grad(x, z);
    const g = Math.hypot(gx, gz);
    const mx = nx - x;
    const mz = nz - z;
    if (g > 1e-9) {
      const up = (mx * gx + mz * gz) / g;
      if (up > 0) {
        const sx = x + mx - (up * gx) / g;
        const sz = z + mz - (up * gz) / g;
        if (fine(sx, sz) || ground(sx, sz) - h0 <= 0.2 * Math.hypot(sx - x, sz - z)) return [sx, sz];
      }
    }
    const [ax, az] = Math.abs(mx) >= Math.abs(mz) ? [[nx, z], [x, nz]] : [[x, nz], [nx, z]];
    if (fine(...ax)) return ax;
    if (fine(...az)) return az;
    return [x, z];
  }

  // what is left of a step up or down, eased away
  let lag = 0;
  const make = (bob, speed, steps) => ({ pos: [x, ground(x, z) + WALK.eye + bob + lag, z], yaw, pitch, speed, bob, steps, swing });
  [x, z] = settle(x, z);
  level = ground(x, z);
  pose = make(0, 0, []);

  return {
    // stands you at (px, pz), still, facing nyaw, on the floor at height feet if there are two
    place(px, pz, nyaw = yaw, feet = Infinity) {
      level = feet;
      [x, z] = settle(px, pz, ground(px, pz));
      level = ground(x, z);
      yaw = nyaw;
      vx = vz = walked = 0;
      swing = stood[1] = stood[-1] = null;
      lag = 0;
      pose = make(0, 0, []);
    },
    // whether something r metres round fits at (px, pz)
    fits(px, pz, r) {
      if (Math.abs(px) > edge.x || pz < edge.zMin || pz > edge.zMax) return false;
      const feet = ground(px, pz);
      const hit = (b) => bars(b, feet) && Math.abs(px - b.x) < b.w + b.d + 2 + r && Math.abs(pz - b.z) < b.w + b.d + 2 + r && outOfBlock(b, px, pz, r);
      return !blocks.some(hit) && ![...rocks, ...(trunks?.near(px, pz, r + 1) ?? [])].some((q) => Math.hypot(q.x - px, q.z - pz) < q.r + r);
    },
    get pose() {
      return pose;
    },
    // turns by a drag of dx, dy px: right turns right, up looks up
    look(dx, dy) {
      yaw -= dx * WALK.look;
      pitch = clamp(pitch - dy * WALK.look, -WALK.pitchMax, WALK.pitchMax);
      pose = { ...pose, yaw, pitch };
    },
    step(dt, input = {}, { reduced = false } = {}) {
      const fwd = Number(input.fwd) || 0;
      const sd = Number(input.side) || 0;
      yaw -= (Number(input.turn) || 0) * WALK.turn * dt;
      const len = Math.hypot(fwd, sd);
      const k = len > 1 ? 1 / len : 1;
      // steep stairs slow you
      const stairs = under && under.height(x, z, level) !== null && Math.hypot(...grad(x, z)) > 0.8 ? 0.55 : 1;
      const speed = (input.run ? WALK.run : WALK.walk) * (input.pace ?? 1) * stairs;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      const tx = (fx * fwd + rx * sd) * k * speed;
      const tz = (fz * fwd + rz * sd) * k * speed;
      const a = 1 - Math.exp(-dt / EASE);
      vx += (tx - vx) * a;
      vz += (tz - vz) * a;
      const [nx, nz] = climb(...settle(x + vx * dt, z + vz * dt));
      const moved = Math.hypot(nx - x, nz - z);
      const rise = ground(nx, nz) - ground(x, z);
      level = ground(nx, nz);
      lag = (lag - (Math.abs(rise) > 0.1 ? rise : 0)) * Math.exp(-dt / 0.09);
      if (Math.abs(lag) < 1e-4) lag = 0;
      const heading = Math.atan2(-(nx - x), -(nz - z));
      x = nx;
      z = nz;
      const v = dt > 0 ? moved / dt : 0;
      const stride = WALK.stride + (WALK.runStride - WALK.stride) * clamp((v - WALK.walk) / (WALK.run - WALK.walk), 0, 1);
      const steps = [];
      if (moved > 1e-6) {
        walked += moved;
        while (walked >= nextStep) {
          nextStep += stride;
          gap = stride;
          side = -side;
          const [fx, fz] = foot(x, z, side, heading, LEAD * stride);
          steps.push({ x: fx, y: ground(fx, fz), z: fz, yaw: heading, side });
          stood[side] = [fx, fz];
        }
        const left = nextStep - walked;
        const from = (stood[-side] ??= foot(x, z, -side, heading));
        const to = foot(x - left * Math.sin(heading), z - left * Math.cos(heading), -side, heading, LEAD * stride);
        const u = clamp(1 - left / gap, 0, 1);
        const go = u * u * (3 - 2 * u);
        swing = { side: -side, x: from[0] + (to[0] - from[0]) * go, z: from[1] + (to[1] - from[1]) * go, yaw: heading, lift: Math.sin(Math.PI * u) };
      } else {
        walked = 0;
        nextStep = gap = FIRST;
        if (swing) stood[swing.side] = [swing.x, swing.z];
        swing = null;
      }
      const bob = reduced || moved <= 1e-6 ? 0 : -BOB * Math.min(1.5, v / WALK.walk) * Math.min(1, walked / 0.3) * 0.5 * (1 + Math.cos((2 * Math.PI * (walked - FIRST)) / stride));
      pose = make(bob, v, steps);
      return pose;
    },
  };
}

// the nearest spot to want = { x, z } that you fit in, out to 12 m
export function clearNear(walker, want) {
  for (let ring = 0; ring <= 24; ring++)
    for (let i = 0; i < (ring ? 12 : 1); i++) {
      const [x, z] = [want.x + 0.5 * ring * Math.sin((i * Math.PI) / 6 + ring), want.z + 0.5 * ring * Math.cos((i * Math.PI) / 6 + ring)];
      if (walker.fits(x, z, 0.3)) return { ...want, x, z };
    }
  return want;
}
// level open ground for the pod near want = { x, z, yaw }, and where you step out in front of it; each { x, y, z, yaw }
export function touchdown(walker, land, want, { room = 2.4, clear = 3.4 } = {}) {
  const h = (x, z) => (land ? land.height(x, z) : groundHeight(x, z));
  let best = null;
  for (let ring = 0; ring < 14; ring++)
    for (let i = 0; i < (ring ? 10 : 1); i++) {
      const a = (i / 10) * 2 * Math.PI + ring;
      const [ox, oz] = [want.x + 3 * ring * Math.sin(a), want.z + 3 * ring * Math.cos(a)];
      if (!walker.fits(ox, oz, 0.5) || indoors(ox, oz)) continue;
      for (let k = 0; k < 8; k++) {
        const yaw = (want.yaw ?? 0) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 4);
        const at = (d) => [ox + d * Math.sin(yaw), oz + d * Math.cos(yaw)];
        const [px, pz] = at(clear);
        if (!walker.fits(px, pz, room) || !walker.fits(...at(clear / 2), 0.5) || indoors(px, pz)) continue;
        const p = [h(px, pz), h(px + 1.8, pz), h(px - 1.8, pz), h(px, pz + 1.8), h(px, pz - 1.8), h(ox, oz)];
        const tilt = Math.max(...p) - Math.min(...p);
        const cost = tilt * 3 + 0.12 * ring + 0.05 * k;
        // rammed in to the same depth on its high side, so no ground comes up through its floor
        const top = Math.max(p[0], ...[0, 1, 2, 3, 4, 5].map((q) => h(px + 1.1 * Math.sin(q * 1.047), pz + 1.1 * Math.cos(q * 1.047))));
        if (!best || cost < best.cost) best = { cost, pod: { x: px, y: top - POD.sunk, z: pz, yaw }, out: { x: ox, y: p[5], z: oz, yaw } };
      }
      if (best && best.cost < 0.9 + 0.12 * ring) return best;
    }
  return best ?? { pod: { x: want.x, y: h(want.x, want.z + clear) - POD.sunk, z: want.z + clear, yaw: 0 }, out: { x: want.x, y: h(want.x, want.z), z: want.z, yaw: 0 } };
}
