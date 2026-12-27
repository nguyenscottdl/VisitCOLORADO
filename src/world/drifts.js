// Where the mine's tunnels run: from their mouths in the cave to the lifts under the lab, the shelter's gate and the Stacks; metres from the lake house shaft's middle

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const STEP = 0.5;
const FRONT = 3;
const BACK = 5;
const REACH = 14;

// yaw is the way each mouth faces, via its bends, climb how much higher it ends; rooms are its stretches: how far along, half as wide and how high, and how far from the middle you can walk
const PLANS = [
  { id: 'lab', name: 'to-lab', x: -46, z: 8, yaw: 1.25, climb: 5, via: [[-60, 3.4], [-74, -4], [-82, -18], [-84, -36], [-95, -50], [-113, -54], [-132, -58]],
    foot: { hw: 3.4, h: 3.4 }, rooms: [{ id: 'timber', from: 0, to: 8 }, { id: 'lined', from: 13, to: 400, hw: 2.1, h: 3.05 }, { id: 'hall', from: 37, to: 49, hw: 4.4, h: 4.2 }] },
  { id: 'gate', name: 'to-gate', x: 44, z: 6, yaw: -1.2, climb: 4, via: [[58, 0.6], [74, -3], [90, -14], [98, -32], [96, -52], [106, -70], [126, -78], [146, -78]],
    rooms: [{ id: 'timber', from: 0, to: 36 }, { id: 'arches', from: 38, to: 54 }, { id: 'siding', from: 58, to: 76, hw: 4.6, h: 4.6 }, { id: 'arches', from: 80, to: 114 }, { id: 'lined', from: 117, to: -12, hw: 2.05, h: 3 }] },
  { id: 'stacks', name: 'to-stacks', x: -66, z: 58, yaw: 1.62, climb: -6, via: [[-82, 58.8], [-100, 61], [-114, 70], [-122, 86], [-128, 102], [-134, 118], [-147, 131], [-168, 136], [-190, 131]],
    rooms: [{ id: 'timber', from: 0, to: 64 }, { id: 'bridge', from: 72, to: 97, hw: 2.2, h: 3.4, walk: 1.2 }, { id: 'roots', from: 103, to: -11 }] },
  // the first and smallest: from the cave's near end to the lake house's lift
  { id: 'tarn', name: 'to-lake', x: 3, z: -12, yaw: 0, climb: 3, via: [[1, -25], [-8, -38], [-22, -47], [-38, -50], [-54, -58]],
    rooms: [{ id: 'timber', from: 0, to: 32, hw: 2.1, h: 3.2 }, { id: 'siding', from: 36, to: 48, hw: 4, h: 4.1 }, { id: 'timber', from: 51, to: -10, hw: 2.1, h: 3.2 }] },
];

// a smooth way through the points, a step apart
function trace({ x, z, yaw, via }) {
  const [dx, dz] = [-Math.sin(yaw), -Math.cos(yaw)];
  const last = via.at(-1);
  const [a, b] = [via.at(-2), last];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const on = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const knots = [[x, z], ...via];
  const q = (i) => (i < 0 ? [x - 14 * dx, z - 14 * dz] : i >= knots.length ? [last[0] + 14 * on[0], last[1] + 14 * on[1]] : knots[i]);
  const fine = [];
  for (let i = 0; i < knots.length - 1; i++)
    for (let k = 0; k < 60; k++) {
      const t = k / 60;
      fine.push([0, 1].map((c) => 0.5 * (2 * q(i)[c] + (q(i + 1)[c] - q(i - 1)[c]) * t + (2 * q(i - 1)[c] - 5 * q(i)[c] + 4 * q(i + 1)[c] - q(i + 2)[c]) * t * t + (3 * q(i)[c] - q(i - 1)[c] - 3 * q(i + 1)[c] + q(i + 2)[c]) * t ** 3)));
    }
  fine.push(last);
  const out = [];
  for (let s = -FRONT; s < 0; s += STEP) out.push([x + dx * s, z + dz * s]);
  let [walked, next] = [0, 0];
  for (let i = 1; i < fine.length; i++) {
    const [p, r] = [fine[i - 1], fine[i]];
    const d = Math.hypot(r[0] - p[0], r[1] - p[1]);
    while (next <= walked + d) {
      const t = (next - walked) / d;
      out.push([mix(p[0], r[0], t), mix(p[1], r[1], t)]);
      next += STEP;
    }
    walked += d;
  }
  for (; next <= walked + BACK; next += STEP) out.push([last[0] + on[0] * (next - walked), last[1] + on[1] * (next - walked)]);
  return { long: walked, X: Float64Array.from(out, (p) => p[0]), Z: Float64Array.from(out, (p) => p[1]) };
}

export const TUNNELS = PLANS.map((p) => {
  const t = { ...p, ...trace(p) };
  // a stretch's end counts back from the lift when negative; the last room is where the lift comes down
  t.rooms = [...p.rooms.map((q) => ({ ...q, to: q.to < 0 ? t.long + q.to : q.to })), { id: 'station', from: t.long - 7, to: t.long + BACK, hw: 4.3, h: 5.7, ...p.foot }];
  t.box = [Math.min(...t.X) - REACH, Math.max(...t.X) + REACH, Math.min(...t.Z) - REACH, Math.max(...t.Z) + REACH];
  return t;
});

// the middle of the way s metres along, and which way it runs
export function at(t, s) {
  const k = Math.min(t.X.length - 1.001, Math.max(0, (s + FRONT) / STEP));
  const i = Math.floor(k);
  const j = Math.min(t.X.length - 2, Math.max(0, Math.round(k) - 1));
  return { x: mix(t.X[i], t.X[i + 1], k - i), z: mix(t.Z[i], t.Z[i + 1], k - i), yaw: Math.atan2(t.X[j + 1] - t.X[j], t.Z[j + 1] - t.Z[j]) };
}

// the tunnel (x, z) is in or beside: how far along, and how far to the left of its middle; null away from them all
export function near(x, z) {
  let best = null;
  let least = REACH * REACH;
  for (const t of TUNNELS) {
    if (x < t.box[0] || x > t.box[1] || z < t.box[2] || z > t.box[3]) continue;
    const { X, Z } = t;
    const d2 = (i) => (X[i] - x) ** 2 + (Z[i] - z) ** 2;
    let k = 0;
    for (let i = 8; i < X.length; i += 8) if (d2(i) < d2(k)) k = i;
    for (let i = Math.max(0, k - 8), end = Math.min(X.length - 1, k + 8); i <= end; i++) if (d2(i) < d2(k)) k = i;
    if (d2(k) >= least) continue;
    least = d2(k);
    // onto the nearer of the two spans that meet there
    let hit = null;
    for (const i of [k - 1, k]) {
      if (i < 0 || i > X.length - 2) continue;
      const [ex, ez] = [X[i + 1] - X[i], Z[i + 1] - Z[i]];
      const l = Math.hypot(ex, ez);
      const u = Math.min(1, Math.max(0, ((x - X[i]) * ex + (z - Z[i]) * ez) / (l * l)));
      const [px, pz] = [x - X[i] - u * ex, z - Z[i] - u * ez];
      const d = Math.hypot(px, pz);
      if (!hit || d < Math.abs(hit.side)) hit = { t, s: (i + u) * STEP - FRONT, side: Math.sign(px * ez - pz * ex) * d };
    }
    best = hit;
  }
  return best;
}

// half as wide and how high the tunnel is s metres along, and how far from its middle you can walk
export function size(t, s) {
  let [hw, h, walk] = [2.2, 3.3, null];
  for (const q of t.rooms) {
    if (!q.hw) continue;
    const k = smooth(q.from - 3, q.from, s) * (1 - smooth(q.to, q.to + 3, s));
    hw = mix(hw, q.hw, k);
    h = mix(h, q.h, k);
    if (q.walk && s > q.from - 1.5 && s < q.to + 1.5) walk = q.walk;
  }
  return { hw, h, walk: walk ?? hw - 0.42 };
}
// how far the floor has climbed s metres along, level over a bridge
export function climbed(t, s) {
  const q = t.rooms.find((p) => p.id === 'bridge');
  return t.climb * (q ? 0.5 * smooth(12, q.from - 4, s) + 0.5 * smooth(q.to + 4, t.long - 9, s) : smooth(12, t.long - 9, s));
}
// the stretch of the tunnel s metres along
export const room = (t, s) => t.rooms.find((q) => s >= q.from && s <= q.to) ?? null;

// the contamination doors across the lab's way: how far along, which leaves, and how wide and high the way through is
export const DOORS = [
  { s: 13.4, leaf: 'lock-steel', off: 0.42 },
  { s: 18.6, leaf: 'lock-glass', off: 0.12 },
  { s: 33.4, leaf: 'lock-glass', off: 0.12 },
  { s: 52.8, leaf: 'lock-glass', off: -0.12 },
];
export const WAY = { w: 1.84, h: 2.3 };
// the chamber between the first two, where the sprays come on
export const CHAMBER = [DOORS[0].s + 0.5, DOORS[1].s - 0.2];

const H = Math.PI / 2;
// what was left standing in the tunnels, [s, side, turn, what, w, d, size]: forged ore carts, and machines from the asset pack; you bump into all of it; s counts back from the lift when negative
export const STANDS = {
  lab: [
    [38.4, 3.6, -H, 'tank', 1.2, 1.2],
    [41.4, 3.6, -H, 'tank', 1.2, 1.2],
    [44.4, 3.6, -H, 'tank', 1.2, 1.2],
    [47.4, 3.6, -H, 'tank', 1.2, 1.2],
    [39.6, -3.9, H, 'bench', 2.2, 0.75],
    [43.2, -3.8, H, 'servers', 2.8, 1.0],
    [46.8, -3.9, H, 'bench', 2.2, 0.75],
    [21.4, -1.72, H, 'suits', 1.9, 0.4],
    [70.2, 1.3, 0.12, 'gurney', 0.7, 1.9],
    [-3.6, 2.98, -H, 'lockers', 1.8, 0.5],
    [-3.6, -2.98, H, 'lockers', 1.8, 0.5],
  ],
  gate: [
    [63.4, 2.5, 0, 'cart', 1.3, 1.9],
    [66.1, 2.5, 0, 'cart', 1.3, 1.9],
    [71.6, 2.5, Math.PI, 'cart', 1.3, 1.9],
    [62.4, -3.4, 0.1, 'old_military_crate', 1.1, 1.1, 1],
    [70.8, -3.6, 0.4, 'barrel_03', 0.75, 0.75, 1.1],
    [71.7, -3.5, 1.7, 'barrel_03', 0.75, 0.75, 1.1],
    [71.2, -2.85, 3, 'barrel_03', 0.75, 0.75, 1.1],
  ],
  stacks: [],
  tarn: [
    [39.4, 2.5, 0, 'cart', 1.3, 1.9],
    [42.2, 2.5, 0, 'cart', 1.3, 1.9],
    [45.4, -3, 0.5, 'barrel_03', 0.75, 0.75, 1.1],
    [44.5, -3.2, 1.9, 'barrel_03', 0.75, 0.75, 1.1],
    [40.6, -3, 0.2, 'old_military_crate', 1.1, 1.1, 1],
  ],
};

for (const t of TUNNELS) for (const q of STANDS[t.id]) if (q[0] < 0) q[0] += t.long;

// the stops at the ends of the rails: [s, side, which way each faces]
export const STOPS = Object.fromEntries(TUNNELS.map((t) => {
  const q = t.rooms.find((r) => r.id === 'siding');
  return [t.id, [[t.id === 'lab' ? 8.6 : t.long - 4.6, 0, 1], ...(q ? [[q.to - 1, 2.5, 1], [q.from + 1, 2.5, -1]] : [])]];
}));
