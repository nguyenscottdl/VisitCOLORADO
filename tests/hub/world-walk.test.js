import { test, ok, eq, near } from './run.js';
import { WALK, groundHeight, createWalker } from '../../src/world/walk.js';

const EMPTY = { blocks: [], rubble: [] };
// steps the walker for seconds at 60 fps; returns every footfall
function hold(w, seconds, input, opts) {
  const steps = [];
  let pose = w.pose;
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    pose = w.step(1 / 60, input, opts);
    steps.push(...pose.steps);
  }
  return { pose, steps };
}
// how deep the walker's circle at (x, z) overlaps a block; > 0 means it does
function inside(b, x, z) {
  const dx = x - b.x;
  const dz = z - b.z;
  const c = Math.cos(b.yaw ?? 0);
  const s = Math.sin(b.yaw ?? 0);
  const lx = c * dx - s * dz;
  const lz = s * dx + c * dz;
  const ex = Math.max(Math.abs(lx) - b.w / 2, 0);
  const ez = Math.max(Math.abs(lz) - b.d / 2, 0);
  const out = ex || ez ? Math.hypot(ex, ez) : -Math.min(b.w / 2 - Math.abs(lx), b.d / 2 - Math.abs(lz));
  return WALK.radius - out;
}

test('walk: a drone-sized walker: the eye stands 1.1 m over the snow, drifts included', () => {
  eq(WALK.eye, 1.1, 'eye height');
  let rough = 0;
  for (const [x, z] of [[0, 0], [200, -300], [-410, 90], [77, -612]]) {
    const w = createWalker({ plan: EMPTY, x, z });
    near(w.pose.pos[1], groundHeight(x, z) + WALK.eye, 1e-9, `at ${x}, ${z}`);
    rough = Math.max(rough, Math.abs(groundHeight(x, z)));
  }
  ok(rough > 0.3, `the drifts have height: ${rough}`);
  eq(groundHeight(0, 0), 0, 'flat where you land');
});

test('walk: forward is −z at 1.5 m/s; running 4 m/s', () => {
  const w = createWalker({ plan: EMPTY });
  hold(w, 0.25, { fwd: 1 });
  const z0 = w.pose.pos[2];
  hold(w, 1, { fwd: 1 });
  near(w.pose.pos[2] - z0, -1.5, 0.05, 'walking');
  near(w.pose.pos[0], 0, 1e-9, 'straight');
  const r = createWalker({ plan: EMPTY });
  hold(r, 0.25, { fwd: 1, run: true });
  const r0 = r.pose.pos[2];
  hold(r, 1, { fwd: 1, run: true });
  near(r.pose.pos[2] - r0, -4, 0.12, 'running');
});

test('walk: strafing, turning and the pitch limit', () => {
  const w = createWalker({ plan: EMPTY });
  hold(w, 1, { side: 1 });
  ok(w.pose.pos[0] > 1, `steps right: x ${w.pose.pos[0]}`);
  const t = createWalker({ plan: EMPTY });
  hold(t, 1, { turn: 1 });
  near(t.pose.yaw, -WALK.turn, 0.02, 'turns right');
  hold(t, 1, { fwd: 1 });
  ok(t.pose.pos[0] > 0.5, `then walks to the right: x ${t.pose.pos[0]}`);
  t.look(0, -1e4);
  near(t.pose.pitch, WALK.pitchMax, 1e-9, 'up');
  t.look(0, 1e4);
  near(t.pose.pitch, -WALK.pitchMax, 1e-9, 'down');
  const y = t.pose.yaw;
  t.look(100, 0);
  near(t.pose.yaw, y - 100 * WALK.look, 1e-9, 'dragging right turns right');
});

test('walk: a wall stops you and you slide along it', () => {
  const b = { x: 0, z: -6, w: 10, d: 4, h: 10, yaw: 0 };
  const w = createWalker({ plan: { blocks: [b], rubble: [] } });
  for (let i = 0; i < 300; i++) {
    const p = w.step(1 / 60, { fwd: 1 }).pos;
    ok(inside(b, p[0], p[2]) <= 1e-6, `inside the wall at ${p[0]}, ${p[2]}`);
  }
  near(w.pose.pos[2], -4 + WALK.radius, 1e-3, 'against the face');
  hold(w, 3, { fwd: 1, side: 1 });
  ok(w.pose.pos[0] > 1.5, `slides along: x ${w.pose.pos[0]}`);
  ok(inside(b, w.pose.pos[0], w.pose.pos[2]) <= 1e-6, 'still outside');
});

test('walk: a turned block blocks you too', () => {
  const b = { x: 0, z: -10, w: 10, d: 4, h: 10, yaw: 0.6 };
  const w = createWalker({ plan: { blocks: [b], rubble: [] } });
  for (let i = 0; i < 400; i++) {
    const p = w.step(1 / 60, { fwd: 1 }).pos;
    ok(inside(b, p[0], p[2]) <= 1e-6, `inside at ${p[0].toFixed(3)}, ${p[2].toFixed(3)}`);
  }
});

test('walk: a corner between two blocks holds you still, without jitter', () => {
  const a = { x: 0, z: -10, w: 10, d: 4, h: 10, yaw: 0 };
  const b = { x: 6, z: -4, w: 4, d: 10, h: 10, yaw: 0 };
  const w = createWalker({ plan: { blocks: [a, b], rubble: [] } });
  hold(w, 12, { fwd: 1, side: 1 });
  const p0 = w.pose.pos.slice();
  const { pose } = hold(w, 0.5, { fwd: 1, side: 1 });
  ok(Math.hypot(pose.pos[0] - p0[0], pose.pos[2] - p0[2]) < 1e-3, `moved ${Math.hypot(pose.pos[0] - p0[0], pose.pos[2] - p0[2])}`);
  ok(inside(a, pose.pos[0], pose.pos[2]) <= 1e-6 && inside(b, pose.pos[0], pose.pos[2]) <= 1e-6, `in a wall at ${pose.pos}`);
  near(pose.pos[0], 4 - WALK.radius, 1e-3, 'in the corner (x)');
  near(pose.pos[2], -8 + WALK.radius, 1e-3, 'in the corner (z)');
});

test('walk: rubble blocks you, and the edge holds you', () => {
  const w = createWalker({ plan: { blocks: [], rubble: [{ x: 0, y: 0.4, z: -5, s: 2 }] } });
  for (let i = 0; i < 300; i++) {
    const p = w.step(1 / 60, { fwd: 1 }).pos;
    ok(Math.hypot(p[0], p[2] + 5) >= 1 + WALK.radius - 1e-6, `in the rubble at ${p}`);
  }
  const e = createWalker({ plan: EMPTY, x: 615, z: 0 });
  hold(e, 5, { side: 1 });
  near(e.pose.pos[0], WALK.edge.x, 1e-9, 'east edge');
  const n = createWalker({ plan: EMPTY, x: 0, z: WALK.edge.zMin + 5 });
  hold(n, 5, { fwd: 1 });
  near(n.pose.pos[2], WALK.edge.zMin, 1e-9, 'before the crater rim');
});

test('walk: unhurried steps, two a second while walking and three running, alternating sides, along the way you go', () => {
  const w = createWalker({ plan: EMPTY });
  hold(w, 0.5, { fwd: 1 });
  const { steps } = hold(w, 3, { fwd: 1 });
  ok(steps.length >= 5 && steps.length <= 6, `${steps.length} steps in 3 s`);
  near(Math.hypot(steps[2].x - steps[1].x, steps[2].z - steps[1].z), Math.hypot(0.8, 0.18), 0.02, 'an 80 cm stride');
  for (let i = 1; i < steps.length; i++) eq(steps[i].side, -steps[i - 1].side, 'alternate');
  for (const s of steps) near(s.yaw, 0, 1e-6, 'pointing the way you walk');
  near(Math.abs(steps[0].x), 0.09, 1e-6, 'beside your path');
  near(WALK.foot[1], 0.264, 1e-9, 'the boot of the model at your height');
  const r = createWalker({ plan: EMPTY });
  hold(r, 0.5, { fwd: 1, run: true });
  const run = hold(r, 3, { fwd: 1, run: true }).steps.length;
  ok(run >= 7 && run <= 9, `${run} running steps in 3 s`);
  eq(hold(createWalker({ plan: EMPTY }), 2, {}).steps.length, 0, 'none standing');
});

test('walk: the first foot comes down at once, and each lands ahead of you', () => {
  for (const run of [false, true]) {
    const w = createWalker({ plan: EMPTY });
    let gone = 0;
    let first = null;
    for (let i = 0; i < 120; i++) {
      const { steps, pos } = w.step(1 / 60, { fwd: 1, run });
      gone = -pos[2];
      for (const s of steps) {
        first ??= gone;
        const ahead = pos[2] - s.z;
        ok(ahead > 0.15 && ahead < 0.6, `${ahead.toFixed(2)} m ahead`);
      }
    }
    ok(first < 0.16, `after ${first.toFixed(2)} m`);
  }
});

test('walk: the head bobs only while walking, and never with reduced motion', () => {
  const w = createWalker({ plan: EMPTY });
  eq(hold(w, 1, {}).pose.bob, 0, 'standing');
  let lo = 0;
  for (let i = 0; i < 120; i++) lo = Math.min(lo, w.step(1 / 60, { fwd: 1 }).bob);
  ok(lo < -0.02, `walking bob ${lo}`);
  const r = createWalker({ plan: EMPTY });
  let any = 0;
  for (let i = 0; i < 120; i++) any = Math.max(any, Math.abs(r.step(1 / 60, { fwd: 1 }, { reduced: true }).bob));
  eq(any, 0, 'reduced motion');
});

test('walk: slanted corners between turned blocks never let you in', () => {
  for (const yb of [-0.9, -0.6, -0.3, 0.3, 0.6, 0.9]) {
    for (const ya of [0, 0.4, -0.4]) {
      const a = { x: 0, z: -10, w: 10, d: 4, h: 10, yaw: ya };
      const b = { x: 5, z: -6, w: 4, d: 10, h: 10, yaw: yb };
      const w = createWalker({ plan: { blocks: [a, b], rubble: [] } });
      for (let i = 0; i < 600; i++) {
        const p = w.step(1 / 60, { fwd: 1, side: i < 300 ? 1 : 0.4 }).pos;
        const deep = Math.max(inside(a, p[0], p[2]), inside(b, p[0], p[2]));
        if (deep > 1e-6) ok(false, `${deep.toFixed(4)} m inside at ${p[0].toFixed(3)}, ${p[2].toFixed(3)} (a ${ya}, b ${yb})`);
      }
    }
  }
});

// a stand-in land: flat for x < 0, then a ramp of the given angle up toward +x; size 4096 m
function ramp(deg) {
  const k = Math.tan((deg * Math.PI) / 180);
  return { size: 4096, height: (x) => (x > 0 ? x * k : 0) };
}

test('walk: on the land the eye stands 1.1 m over it, wherever you go', async () => {
  const { loadLand } = await import('../../src/world/land.js');
  const land = await loadLand('/Assets/World/land/');
  const w = createWalker({ plan: EMPTY, land, x: 40, z: -30 });
  near(w.pose.pos[1], land.height(40, -30) + WALK.eye, 1e-9, 'standing');
  for (const yaw of [0, 1.3, 2.6, 4.1]) {
    const k = createWalker({ plan: EMPTY, land, x: -60, z: 120, yaw });
    const { pose } = hold(k, 3, { fwd: 1 }, { reduced: true });
    near(pose.pos[1], land.height(pose.pos[0], pose.pos[2]) + WALK.eye, 0.04, `after walking at yaw ${yaw}`);
  }
});

test('walk: a slope over 38° stops you and you slide along it; a gentle slope you climb', () => {
  const steep = ramp(45);
  const up = createWalker({ plan: EMPTY, land: steep, x: -2, z: 0, yaw: -Math.PI / 2 });
  let { pose } = hold(up, 4, { fwd: 1 });
  ok(pose.pos[0] < 0.25, `stopped at the foot of a 45° slope: x ${pose.pos[0].toFixed(3)}`);
  const xs = [];
  for (let i = 0; i < 30; i++) xs.push(up.step(1 / 60, { fwd: 1 }).pos[0]);
  ok(Math.max(...xs) - Math.min(...xs) < 1e-6, 'pushing on holds still, without jitter');
  const slide = createWalker({ plan: EMPTY, land: steep, x: -1, z: 0, yaw: -Math.PI / 4 });
  ({ pose } = hold(slide, 4, { fwd: 1 }));
  ok(pose.pos[0] < 0.25, `still at the foot: x ${pose.pos[0].toFixed(3)}`);
  ok(pose.pos[2] < -3, `slid along it: z ${pose.pos[2].toFixed(2)}`);
  const gentle = createWalker({ plan: EMPTY, land: ramp(30), x: -1, z: 0, yaw: -Math.PI / 2 });
  ({ pose } = hold(gentle, 4, { fwd: 1 }));
  ok(pose.pos[0] > 3, `climbed a 30° slope: x ${pose.pos[0].toFixed(2)}`);
  near(pose.pos[1] - pose.bob, ramp(30).height(pose.pos[0]) + WALK.eye, 1e-6, "on it");
  const down = createWalker({ plan: EMPTY, land: steep, x: 6, z: 0, yaw: Math.PI / 2 });
  ({ pose } = hold(down, 6, { fwd: 1 }));
  ok(pose.pos[0] < -1, `came down the steep slope: x ${pose.pos[0].toFixed(2)}`);
  // a 50° cliff whose foot runs 30° off the axes: you slide along it, neither stuck nor climbing
  const a = Math.PI / 6;
  const nxo = Math.cos(a);
  const nzo = Math.sin(a);
  const turned = { size: 4096, height: (x, z) => Math.max(0, x * nxo + z * nzo) * Math.tan((50 * Math.PI) / 180) };
  const along = createWalker({ plan: EMPTY, land: turned, x: -1, z: 0, yaw: -Math.PI / 2 });
  ({ pose } = hold(along, 4, { fwd: 1 }));
  const into = pose.pos[0] * nxo + pose.pos[2] * nzo;
  const slid = -pose.pos[0] * nzo + pose.pos[2] * nxo;
  ok(into < 0.25, `still at the foot of the turned cliff: ${into.toFixed(3)}`);
  ok(Math.abs(slid) > 1.5, `slid along it: ${slid.toFixed(2)} m`);
});

test("walk: the land's edge holds you", () => {
  const flat = { size: 4096, height: () => 0 };
  const w = createWalker({ plan: EMPTY, land: flat, x: 1900, z: -1900, yaw: -Math.PI / 2 });
  let { pose } = hold(w, 120, { fwd: 1, run: true });
  ok(pose.pos[0] < 2048 - 30 && pose.pos[0] > 1900, `east: x ${pose.pos[0].toFixed(1)}`);
  w.look(-Math.PI / 2 / WALK.look, 0);
  ({ pose } = hold(w, 120, { fwd: 1, run: true }));
  ok(pose.pos[2] > -2048 + 30, `north: z ${pose.pos[2].toFixed(1)}`);
  ok(pose.pos[0] > 1000, 'the old valley edge no longer holds you on the land');
});

test('walk: a tree trunk stops you and you slide round it', () => {
  // two trunks, the near one straight ahead and slightly to the left, found only through near()
  const trees = [
    { i: 0, x: -0.1, z: -5, r: 0.35 },
    { i: 1, x: 30, z: -40, r: 0.4 },
  ];
  let asked = 0;
  const trunks = { near: (x, z, r) => (asked++, trees.filter((t) => Math.hypot(t.x - x, t.z - z) <= r)) };
  const w = createWalker({ plan: EMPTY, trunks });
  for (let i = 0; i < 480; i++) {
    const p = w.step(1 / 60, { fwd: 1 }).pos;
    ok(Math.hypot(p[0] + 0.1, p[2] + 5) >= 0.35 + WALK.radius - 1e-6, `in the trunk at ${p}`);
  }
  ok(w.pose.pos[2] < -6, `slid round it and walked on: z ${w.pose.pos[2].toFixed(2)}`);
  ok(asked > 0, 'asked for the trunks near');
});

test('walk: on the land, following a road from the landing on foot you reach every place and the lake, trees and all', async () => {
  const { loadLand } = await import('../../src/world/land.js');
  const { planForest } = await import('../../src/world/forest.js');
  const land = await loadLand('/Assets/World/land/');
  const trunks = planForest(land);
  const roads = land.roads ?? [];
  const { SITES } = await import('../../src/world/sites.js');
  const missing = [...SITES.map((s) => s.id), 'lake'].filter((id) => !roads.some((r) => r.to === id));
  eq(missing.join(), '', 'places with no road');
  const dt = 1 / 30;
  for (const road of roads) {
    const p = road.points;
    const w = createWalker({ plan: EMPTY, land, trunks, x: p[0][0], z: p[0][1] });
    let k = 1;
    let pose = w.pose;
    let length = 0;
    for (let q = 1; q < p.length; q++) length += Math.hypot(p[q][0] - p[q - 1][0], p[q][1] - p[q - 1][1]);
    for (let i = 0; i < ((length / WALK.run) * 2 + 30) / dt && k < p.length; i++) {
      const [x, , z] = pose.pos;
      while (k < p.length - 1 && Math.hypot(p[k][0] - x, p[k][1] - z) < 5) k++;
      if (k === p.length - 1 && Math.hypot(p[k][0] - x, p[k][1] - z) < 3) k++;
      const want = Math.atan2(-(p[Math.min(k, p.length - 1)][0] - x), -(p[Math.min(k, p.length - 1)][1] - z));
      const diff = Math.atan2(Math.sin(want - pose.yaw), Math.cos(want - pose.yaw));
      pose = w.step(dt, { fwd: 1, run: true, turn: Math.max(-1, Math.min(1, -diff / (WALK.turn * dt))) });
    }
    const end = p.at(-1);
    ok(Math.hypot(pose.pos[0] - end[0], pose.pos[2] - end[1]) < 6, `reached ${road.to}: ${Math.hypot(pose.pos[0] - end[0], pose.pos[2] - end[1]).toFixed(1)} m short`);
  }
});

test('walk: the free foot swings from where it stood to where it lands', () => {
  const w = createWalker({ plan: EMPTY });
  let was = null;
  let landed = 0;
  for (let i = 0; i < 180; i++) {
    const { swing, steps } = w.step(1 / 60, { fwd: 1 });
    ok(swing && Number.isFinite(swing.x), 'a foot is always on its way');
    if (was && was.side === swing.side) ok(Math.hypot(swing.x - was.x, swing.z - was.z) < 0.12, 'no jumps');
    for (const s of steps) {
      if (!was) continue;
      near(Math.hypot(s.x - was.x, s.z - was.z), 0, 0.12, 'it lands where it was heading');
      eq(s.side, was.side);
      landed++;
    }
    was = swing;
  }
  ok(landed >= 4, `${landed} landings`);
  for (let i = 0; i < 60; i++) w.step(1 / 60, {});
  eq(w.pose.swing, null, 'none while you stand');
});

test('walk: the pod finds level open ground by where you were', async () => {
  const { loadLand } = await import('../../src/world/land.js');
  const { touchdown } = await import('../../src/world/walk.js');
  const land = await loadLand('/Assets/World/land/');
  const w = createWalker({ land });
  for (const want of [{ x: 0, z: 0, yaw: 0 }, { x: -95, z: -112, yaw: 1 }, { x: 208, z: 42, yaw: 2 }, { x: 5, z: -520, yaw: 3 }]) {
    const { pod, out } = touchdown(w, land, want);
    ok(w.fits(pod.x, pod.z, 2.3) && w.fits(out.x, out.z, 0.4), `room at ${want.x},${want.z}`);
    ok(Math.hypot(out.x - want.x, out.z - want.z) < 45, `${Math.hypot(out.x - want.x, out.z - want.z).toFixed(0)} m off`);
    ok(Math.abs(land.height(pod.x, pod.z) - land.height(out.x, out.z)) < 1.2, 'level');
  }
});

test('walk: the stones round the crater stop you', async () => {
  const { RIM, SITES, siteSolids, siteToWorld } = await import('../../src/world/sites.js');
  const crater = SITES.find((s) => s.id === 'crash');
  const solids = siteSolids();
  ok(RIM.length > 40, `${RIM.length} stones`);
  for (const [x, z, s] of RIM) {
    const [a, b] = siteToWorld(crater, x, z);
    ok(solids.some((q) => inside(q, a, b) > 0), `a stone ${s.toFixed(1)} m at ${x.toFixed(1)}, ${z.toFixed(1)} is air`);
  }
  // the way in at the front stays open
  const w = createWalker({ plan: { solids }, x: 0, z: 0 });
  const [x, z] = siteToWorld(crater, 0, 13);
  ok(w.fits(x, z, 0.5) || Math.abs(x) > WALK.edge.x, 'the way in');
});

test('walk: sprinting through fresh snow neither jerks the eye nor pumps the speed', async () => {
  const { loadLand } = await import('../../src/world/land.js');
  const { createSnowpack, softness, PACK } = await import('../../src/world/snowpack.js');
  const land = await loadLand('/Assets/World/land/');
  const soft = softness(land);
  const bad = [];
  for (const [x, z, yaw] of [[60, 60, 0.4], [-80, 90, 2.2], [120, -100, 1.1]]) {
    const w = createWalker({ land, x, z, yaw });
    const pack = createSnowpack({ soft });
    const mire = (a, b) => soft(a, b) * (1 - Math.min(1, pack.at(a, b)[0] / (0.5 * PACK.deep * Math.max(0.1, soft(a, b)))));
    const [v, y] = [[], []];
    for (let i = 0; i < 300; i++) {
      const q = w.step(1 / 60, { fwd: 1, run: true, mire });
      if (q.swing) pack.tread(q.swing.side, q.swing.x, q.swing.z, 0.45 - 0.2 * q.swing.lift);
      for (const s of q.steps) pack.press(s.x, s.z, s.yaw, s.side);
      if (i > 60) (v.push(q.speed), y.push(q.pos[1] - q.bob));
    }
    const rise = y.slice(1).map((a, i) => (a - y[i]) * 60);
    const jerk = Math.max(...rise.slice(1).map((a, i) => Math.abs(a - rise[i])));
    // how often it slows and quickens again
    let turns = 0;
    let [end, way] = [v[0], 0];
    for (const s of v) if (way >= 0 ? s < end * 0.97 : s > end * 1.03) (turns++, (way = way >= 0 ? -1 : 1), (end = s)); else end = way >= 0 ? Math.max(end, s) : Math.min(end, s);
    if (jerk > 0.7 || turns > 2) bad.push(`from ${x},${z}: the eye jerks ${jerk.toFixed(2)} m/s in a frame, the speed pumps ${turns} times`);
  }
  ok(!bad.length, bad.join(' | '));
});
