// The valley's electricity: where the power poles stand, which wires join them, and how each house with electricity is joined on
import { HOMES, MOTEL, PLANS, STORE } from './homes.js';
import { FORM, FRONTS } from './fronts.js';
import { BATHHOUSE, HALL, ROW, SITES } from './sites.js';
import { wire } from './works.js';
import { pylon } from './street.js';

const T = Math.PI / 2;
const FLAT = [0, 0, 0];
const HIGH = 8.4;
// poles that stand in the places themselves, [x, z, turn] in their metres
export const WITHIN = { camp: [[20, 16, 0.5], [8, 22, 0.2], [-6, 24, -0.1], [-19, 20, -0.4], [-24.6, -3, 0.1]], lab: [[-13.6, -5, 0.3]], row: [[12.7, -2.7, 0.2], [5.1, -7.4, 0.1], [-5.1, -7.4, -0.1], [-12.7, -2.7, -0.2]], gate: [[17, 14, 0.2]] };
const into = (o, x, z) => [o.x + x * Math.cos(o.yaw) + z * Math.sin(o.yaw), o.z - x * Math.sin(o.yaw) + z * Math.cos(o.yaw)];

// where the wires hang on a pole that stands straight: three on its upper arm, two on its lower
export function hangsOf({ x, y, z, turn, h = HIGH }) {
  const at = (px, v) => [x + px * Math.cos(turn) + 0.17 * Math.sin(turn), y + v + 0.18, z - px * Math.sin(turn) + 0.17 * Math.cos(turn)];
  return [...[-1, -0.32, 1].map((k) => at(k * 0.77, h - 0.22)), ...[-1, 1].map((k) => at(k * 0.495, h - 1.3))];
}

// every building by the roads and on the row, whether it has electricity, and the way its roof lies: { id, x, z, yaw, w, d, h, rise, ridge, front, power }
export function buildings() {
  const out = [];
  for (const s of HOMES) {
    if (s.what === 'grounds') continue;
    if (s.what === 'yard') for (const q of s.houses) {
      const F = FORM[q.shape] ?? { h: 2.5, rise: 1.75, ridge: 'x' };
      const [x, z] = into(s, q.x, q.z);
      const down = q.state === 'ruin' || q.state === 'burnt';
      out.push({ id: `${s.id}-${q.shape}${q.n ?? ''}`, home: s.id, x, z, yaw: s.yaw + (q.yaw ?? 0), w: PLANS[q.shape].w, d: PLANS[q.shape].d, h: q.shape === 'signal' ? 2.85 : F.h, rise: F.rise ?? 1.6, ridge: F.ridge ?? 'x', front: q.shape === 'lone' ? 'cabin' : q.shape, power: !down && Boolean(q.lights || (q.inside && (s.town || s.id === 'halfway' || s.id === 'watch'))) });
    } else {
      const inn = s.what === 'motel';
      out.push({ id: s.id, home: s.id, x: s.x, z: s.z, yaw: s.yaw, w: inn ? MOTEL.rooms * MOTEL.unit + MOTEL.office : STORE.w, d: inn ? MOTEL.d : STORE.d, h: inn ? MOTEL.h : STORE.h, rise: inn ? 1.5 : 0.2, ridge: 'x', front: inn ? 'motel' : 'store', power: true });
    }
  }
  const row = SITES.find((s) => s.id === 'row');
  ROW.forEach(([x, z, t], i) => {
    const [a, b] = into(row, x, z);
    const o = i === 2 ? HALL : { w: 4.4, d: 3.9, h: 2.25, rise: 1.65 };
    out.push({ id: `row-${i + 1}`, home: 'row', x: a, z: b, yaw: row.yaw + t, w: o.w, d: o.d, h: o.h, rise: o.rise, ridge: 'x', front: i === 2 ? 'rowhall' : 'row', power: true });
  });
  const camp = SITES.find((s) => s.id === 'camp');
  const [a, b] = into(camp, BATHHOUSE[0], BATHHOUSE[1]);
  const [c, e] = into(camp, -12, -8);
  out.push({ id: 'camp-1', home: 'camp', x: c, z: e, yaw: camp.yaw + 0.2, w: 5.2, d: 4.2, h: 2.5, rise: 1.75, ridge: 'x', front: 'cabin', power: true });
  out.push({ id: 'camp-bath', home: 'camp', x: a, z: b, yaw: camp.yaw + BATHHOUSE[2], w: PLANS.sento.w, d: PLANS.sento.d, h: FORM.sento.h, rise: FORM.sento.rise, ridge: 'x', front: 'sento', power: true });
  return out;
}

// how high a building's roof is over (x, z), or -1 beside it
function roofAt(b, x, z, more = 0.35) {
  const [dx, dz, c, s] = [x - b.x, z - b.z, Math.cos(b.yaw), Math.sin(b.yaw)];
  const [a, q] = [dx * c - dz * s, dx * s + dz * c];
  return Math.abs(a) < b.w / 2 + more && Math.abs(q) < b.d / 2 + more ? b.h + b.rise * (1 - Math.abs(b.ridge === 'x' ? q / (b.d / 2 + more) : a / (b.w / 2 + more))) + 0.5 : -1;
}
const ARM = 0.95;
// the places on a building's walls a cable may come to: { wall, along, y, at: the arm's end, n: the way it looks }
function eyes(b) {
  const shut = b.front === 'motel' ? [] : [...FRONTS[b.front].windows, ...(FRONTS[b.front].up ?? [])];
  const door = b.front === 'motel' ? 0 : FRONTS[b.front].door;
  const gate = FRONTS[b.front]?.gate;
  const out = [];
  for (const [wall, W, n] of [['front', b.w, [0, 1]], ['right', b.d, [1, 0]], ['left', b.d, [-1, 0]]]) {
    // the motel hangs it on its ends only
    if (b.front === 'motel' && wall === 'front') continue;
    const gable = (b.ridge === 'x') === (wall !== 'front');
    for (const t of gable ? [0.16, -0.16, 0.34, -0.34, 0.42, -0.42] : [0.46, -0.46, 0.42, -0.42, 0.3, -0.3]) {
      const u = t * W;
      if (shut.some((q) => q[0] === wall && Math.abs(q[1] - u) < q[3] / 2 + 0.3)) continue;
      if (wall === 'front' && (Math.abs(u - door) < 1.1 || (gate && Math.abs(u - gate[0]) < gate[1] / 2 + 0.4))) continue;
      const y = gable ? Math.min(b.h + b.rise * (1 - 2 * Math.abs(t)) - 0.6, b.h + 1.1) : b.h - 0.42;
      const [x, z] = n[0] ? [n[0] * (b.w / 2 + 0.05), u] : [u, b.d / 2 + 0.05];
      const [nx, nz] = [n[0] * Math.cos(b.yaw) + n[1] * Math.sin(b.yaw), -n[0] * Math.sin(b.yaw) + n[1] * Math.cos(b.yaw)];
      const [ax, az] = into(b, x, z);
      out.push({ wall, along: u, high: y, foot: [x, z], turn: Math.atan2(n[0], n[1]), at: [ax + nx * ARM, y, az + nz * ARM], n: [nx, nz] });
    }
  }
  return out;
}

// the whole of it. beside: points along a road; room(x, z, r): whether nothing stands there
export function planMains(land, beside, room) {
  const all = buildings().map((b) => ({ ...b, y: land.height(b.x, b.z) }));
  const road = land.roads.flatMap((r) => r.points);
  // the squares of ground 4 m wide with a road on them or beside them
  const cell = (x, z) => Math.round(x / 4) * 4096 + Math.round(z / 4);
  const paved = new Set(road.flatMap(([a, b]) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].filter((j) => !i || !j).map((j) => cell(a + i * 4, b + j * 4)))));
  const nearRoad = (x, z) => paved.has(cell(x, z));
  const poles = [];
  const add = (x, z, turn, more = {}) => (poles.push({ x, z, y: land.height(x, z), turn, h: HIGH, to: [], drops: [], ...more }), poles.length - 1);
  // whether a wire from p to q, sagging, stays clear of the roofs and high enough over the ground; own: the house it goes to
  const clear = (p, q, sag, own = null) => {
    const n = 14;
    const by = all.filter((b) => Math.hypot(b.x - (p[0] + q[0]) / 2, b.z - (p[2] + q[2]) / 2) < Math.hypot(p[0] - q[0], p[2] - q[2]) / 2 + 9);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const [x, y, z] = [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * t);
      const v = y - 4 * sag * t * (1 - t);
      const up = v - land.height(x, z);
      if (up < (nearRoad(x, z) ? 4.4 : 2.1)) return false;
      if (by.some((b) => (b !== own || t < 0.9) && v < b.y + roofAt(b, x, z, b === own ? 0.1 : 0.6))) return false;
    }
    return true;
  };
  // the lines beside the roads, each next pole a good way from the last, from a side that is free
  const lines = [['camp', 9.4, 30, 122, 30], ['chapel', -9.4, 30, 447, 33], ['row', 9.4, 60, 508, 33], ['gate', -9.4, 200, 650, 34], ['stacks', -9.4, 560, 850, 34]];
  for (const [to, off, a, b, gap] of lines) {
    const spots = [0, 1.6, -1, 3.2].map((more) => beside(to, off + Math.sign(off) * more, 4, a, b));
    let last = null;
    for (const [x0, z0] of spots[0]) {
      if (last !== null && Math.hypot(poles[last].x - x0, poles[last].z - z0) < gap) continue;
      const near = poles.findIndex((p) => Math.hypot(p.x - x0, p.z - z0) < gap * 0.75);
      if (near >= 0) { last = near; continue; }
      const spot = spots.flatMap((list) => list.filter(([x, z]) => Math.hypot(x - x0, z - z0) < 5 && room(x, z, 0.5))).sort((p, q) => Math.hypot(p[0] - x0, p[1] - z0) - Math.hypot(q[0] - x0, q[1] - z0))[0];
      if (!spot) continue;
      const k = add(...spot, { line: to });
      // the first of a line hangs on whichever pole stands nearest
      if (last === null) { const [, j] = poles.slice(0, k).reduce((m, p, i) => { const d = Math.hypot(p.x - spot[0], p.z - spot[1]); return d < m[0] ? [d, i] : m; }, [62, null]); last = j; }
      if (last !== null) poles[last].to.push(k);
      last = k;
    }
  }
  // and those within the camp and by the lab
  for (const [id, list] of Object.entries(WITHIN)) {
    const site = SITES.find((s) => s.id === id);
    list.forEach(([a, b, turn], n) => {
      const [x, z] = into(site, a, b);
      const near = n ? poles.length - 1 : poles.reduce((m, p, i) => { const d = Math.hypot(p.x - x, p.z - z); return d < m[0] ? [d, i] : m; }, [70, null])[1];
      const k = add(x, z, site.yaw + turn, { line: id, h: id === 'camp' ? 7.4 : HIGH });
      if (near !== null) poles[near].to.push(k);
    });
  }
  // each house with electricity: the best way from a pole to its wall, over a pole of its own if there is none
  const left = [];
  const join = (b, from) => {
    let best = null;
    for (const i of from) {
      const p = poles[i];
      if (Math.hypot(p.x - b.x, p.z - b.z) > 46) continue;
      for (const e of eyes(b)) {
        const at = [e.at[0], b.y + e.high, e.at[2]];
        for (const hang of hangsOf(p).slice(3)) {
          const long = Math.hypot(hang[0] - at[0], hang[2] - at[2]);
          const face = ((hang[0] - at[0]) * e.n[0] + (hang[2] - at[2]) * e.n[1]) / long;
          const sag = 0.03 * long;
          if (long > 40 || face < 0.3 || (best && long - 4 * face > best.score) || !clear(hang, at, sag, b)) continue;
          best = { score: long - 4 * face, pole: i, from: hang, at, eye: e, sag, house: b };
        }
      }
    }
    if (best) poles[best.pole].drops.push(best);
    return Boolean(best);
  };
  const lit = all.filter((b) => b.power);
  for (const b of lit) if (!join(b, poles.map((_, i) => i))) left.push(b);
  for (const b of left) {
    const spots = [];
    for (let r = 4; r < 22; r += 1.5) for (let i = 0; i < 24; i++) {
      const [x, z] = [b.x + (r + Math.max(b.w, b.d) / 2) * Math.cos((i / 24) * 2 * Math.PI), b.z + (r + Math.max(b.w, b.d) / 2) * Math.sin((i / 24) * 2 * Math.PI)];
      if (nearRoad(x, z) || !room(x, z, 0.45, true) || all.some((q) => roofAt(q, x, z, 0.9) > 0)) continue;
      for (const [k, p] of poles.entries()) { const d = Math.hypot(p.x - x, p.z - z); if (d > 12 && d < 44) spots.push([d + r, x, z, k]); }
    }
    spots.sort((p, q) => p[0] - q[0]);
    let tries = 0;
    b.alone = !spots.some(([, x, z, k]) => {
      if (tries++ > 600) return false;
      const p = poles[k];
      const i = add(x, z, Math.atan2(p.x - x, p.z - z), { line: 'yard' });
      const ok = hangsOf(p).every((h, j) => clear(h, hangsOf(poles[i])[j], 0.5)) && join(b, [i]);
      if (ok) p.to.push(i); else poles.pop();
      return ok;
    });
  }
  // a transformer on a pole that serves houses, unless there is one near
  poles.forEach((p) => { if (p.drops.length && !poles.some((q) => q.can && Math.hypot(q.x - p.x, q.z - p.z) < 36)) p.can = true; });
  return { poles, houses: lit, missing: lit.filter((b) => b.alone) };
}

const ZINC = [0.62, 0.68, 0.72];
// the end of a house's cable: a steel arm out of its wall on a stay, two white insulators, the cable down to the meter in its grey box
function arrival(f, { eye, house: b }, at) {
  const base = at[1] - eye.high;
  const [x, z] = into(b, ...eye.foot);
  f.within([x, base, z], [0, b.yaw + eye.turn, 0], () => {
    const y = eye.high;
    f.block('hull', [0, y, 0.02], [0.14, 0.3, 0.02], FLAT, { bevel: 0.005, tone: ZINC });
    f.block('hull', [0, y - 0.03, ARM / 2], [0.05, 0.05, ARM], FLAT, { bevel: 0.008, tone: ZINC });
    f.tube('hull', [[0, y - 0.42, 0.02], [0, y - 0.05, ARM * 0.72]], 0.014, 7, { tone: ZINC });
    for (const s of [0.55, 1]) f.tube('china', [0, 0.02, 0.035, 0.06, 0.075, 0.1].map((v) => [0, y - 0.005 + v, ARM * s - 0.03]), [0.022, 0.042, 0.026, 0.04, 0.024, 0.01], 8, { tone: [3.1, 2.2, 2.3] });
    // it loops off the insulators along the arm and down the wall
    const m = Math.max(1.25, Math.min(1.75, y - 0.9));
    f.tube('rubber', [[0, y + 0.08, ARM - 0.03], [0.02, y - 0.02, ARM * 0.8], [0.03, y + 0.07, ARM * 0.55], [0.05, y - 0.12, ARM * 0.3], [0.06, y - 0.3, 0.05], [0.06, m + 0.36, 0.045]], 0.012, 6, { cap: false });
    for (let v = m + 0.6; v < y - 0.35; v += 0.55) f.block('hull', [0.06, v, 0.03], [0.05, 0.025, 0.05], FLAT, { bevel: 0.004, tone: ZINC });
    f.block('leafplastic', [0.04, m + 0.16, 0.08], [0.24, 0.4, 0.15], FLAT, { bevel: 0.012, tone: [0.7, 0.74, 0.72] });
    f.within([0.04, m + 0.2, 0.156], [T, 0, 0], () => { f.tube('leafplastic', [[0, -0.004, 0], [0, 0.03, 0]], 0.075, 16, { tone: [0.5, 0.56, 0.56], capTone: [1.2, 1.24, 1.2] }); });
    f.block('rubber', [0.04, m + 0.2, 0.1885], [0.07, 0.018, 0.003], FLAT, { bevel: 0.001, tone: 1.2 });
    f.block('leafplastic', [0.04, m - 0.18, 0.06], [0.17, 0.2, 0.1], FLAT, { bevel: 0.01, tone: [0.84, 0.82, 0.74] });
    f.tube('leafplastic', [[0.04, m - 0.28, 0.05], [0.04, 0.02, 0.05]], 0.016, 7, { tone: [0.6, 0.62, 0.6] });
  });
}
// a pole, the wires from it to the poles after it, and those to the houses it serves; its own place is the frame's middle
export function mainsPole(f, plan, i, g) {
  const p = plan.poles[i];
  const off = (q) => [q[0] - p.x, q[1] - p.y, q[2] - p.z];
  pylon(f, 0, 0, p.turn, i % 3 ? 'normal' : 'snowed', { h: p.h, can: p.can, straight: true });
  const mine = hangsOf(p).map(off);
  for (const j of p.to) {
    const theirs = hangsOf(plan.poles[j]).map(off);
    // each wire keeps to its own side, so none crosses another
    const [a, b] = [mine[0], mine[2]];
    const same = Math.hypot(a[0] - theirs[0][0], a[2] - theirs[0][2]) + Math.hypot(b[0] - theirs[2][0], b[2] - theirs[2][2]) <= Math.hypot(a[0] - theirs[2][0], a[2] - theirs[2][2]) + Math.hypot(b[0] - theirs[0][0], b[2] - theirs[0][2]);
    const long = Math.hypot(plan.poles[j].x - p.x, plan.poles[j].z - p.z);
    const pair = same ? [0, 1, 2, 3, 4] : [2, 1, 0, 4, 3];
    pair.forEach((k, n) => wire(f, mine[n], theirs[k], 0.018 * long + 0.06 * n, 0.012));
  }
  for (const d of p.drops) {
    wire(f, off(d.from), off([d.at[0], d.at[1] + 0.09, d.at[2]]), d.sag, 0.011, 'rubber');
    f.within([-p.x, -p.y, -p.z], FLAT, () => arrival(f, d, d.at));
  }
}
