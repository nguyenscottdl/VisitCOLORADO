// Pipes, ducts, cables and machines from the asset pack, put together piece by piece in the lab and at the shelter's gate

import { TUNNELS, STANDS, at } from './drifts.js';
import { wayFloor } from './cave.js';
import { labRuns } from './mines.js';

const PIPES = 'modular_industrial_pipes_01';
const DUCTS = 'modular_airduct_rectangular_01';
const CABLES = 'modular_electric_cables';
const GLASS = 'chemistry_set';
const H = Math.PI / 2;
// models that stand off their own origin
const PIVOT = { old_military_compressor: [-0.422, 0, -4.219] };

// where a run comes into each piece and where it leaves, [x, y, z, turn about z] or a duct's turn about y
const up = (h) => [[0, -h, 0, 0], [0, h, 0, 0]];
const on = (l) => [[0, 0, 0, 0], [0, l, 0, 0]];
const out = (l) => [[0, 0, 0, 0], [0, 0, l, 0]];
const hang = [[0, 0, 0, 2 * H], [0, 0, 0, 2 * H]];
const JOINTS = {
  [PIPES]: { pipe01: up(0.43), pipe02: up(0.977), pipe03: [[0.188, -0.67, 0, 0], [-0.204, 0.644, 0, 0]], pipe06: up(0.179), pipe07: up(0.205), pipe08: up(0.189) },
  [DUCTS]: { half_01: out(0.4), single_01: out(0.6), double_01: out(1.2), tripple_01: out(1.8), splitter_01: out(0.8), vent_02: out(0) },
  [CABLES]: {
    cable_straight_long: on(0.6), cable_straight_medium: on(0.2), cable_scurve_1: [[0, 0, 0, 0], [0.1, 0.1, 0, 0]],
    cable_double_alt_long: on(0.6), cable_double_alt_short: on(0.2), cable_double_alt_turn: [[0, 0, 0, 0], [0.1, 0.1, 0, -H]], cable_double_end: on(0.1),
    cable_box_double: on(0.2), cable_box_double_to_single: on(0.2), cable_plug_4x: hang, cable_lightswitch_2: hang,
  },
};

// how much of the pack's own colour the tunnels' things keep
const MINE_TONES = { all: 0.62, modular_industrial_pipes_01: 0.7, modular_airduct_rectangular_01: 0.5, utility_box_02: 0.42, old_military_crate: 0.75 };
// what the pack lends the mine: { list: [{ model, piece, m, id, s }], tone }: its machines, pipes down the lab's wall and a duct over them
export function mineFittings(THREE) {
  const { Matrix4: M, Vector3: V, Quaternion: Q, Euler } = THREE;
  const list = [];
  for (const t of TUNNELS) {
    // a thing s metres along, turned from the way it runs
    const put = (model, piece, s, side, up, turn, size = 1, pivot = [0, 0, 0]) => {
      const p = at(t, s);
      const place = new M().compose(new V(p.x + side * Math.cos(p.yaw), wayFloor({ t, s }) + up, p.z - side * Math.sin(p.yaw)), new Q().setFromEuler(new Euler(0, p.yaw, 0)), new V(1, 1, 1));
      list.push({ model, piece, id: t.id, s, m: place.multiply(new M().compose(new V(), new Q().setFromEuler(new Euler(...turn, 'YXZ')), new V(size, size, size))).multiply(new M().makeTranslation(-pivot[0], -pivot[1], -pivot[2])) });
    };
    for (const [s, side, turn, model, , , size] of STANDS[t.id]) if (model !== 'cart') put(model, null, s, side, 0.03, [0, turn, 0], size, PIVOT[model]);
    // a piece on the way from p to q, down by drop; a duct lies along its own z, a pipe along its y with its handle to the room
    const lay = (model, piece, s, p, q, size, drop = 0) => {
      const d = new V(...q).sub(new V(...p)).normalize();
      const left = new V(0, 1, 0).cross(d).normalize();
      const on = new V(...p).lerp(new V(...q), piece === 'tripple_01' ? 0 : 0.5);
      const top = d.clone().cross(left);
      const turn = model === DUCTS ? new M().makeBasis(left, top, d) : new M().makeBasis(d.clone().cross(left.clone().negate()), d, left.clone().negate());
      list.push({ model, piece, id: t.id, s, m: turn.setPosition(on.addScaledVector(top, drop)).multiply(new M().makeScale(size, size, size)) });
    };
    for (const { id, size, pts, s } of labRuns(t)) for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]];
      if (id === 'duct') {
        lay(DUCTS, 'tripple_01', s[i - 1], p, q, 1);
        lay(DUCTS, 'brace_01', s[i - 1], p, q, 1, -0.29);
        lay(DUCTS, 'brace_wire_01', s[i - 1], p, q, 1, 0.27);
        continue;
      }
      lay(PIPES, 'pipe02', s[i - 1], p, q, size);
      if (size === 1 && i % 3 === 1 && pts[i + 1]) lay(PIPES, i % 2 ? 'pipe08' : 'pipe06', s[i], q.map((v, c) => v - 0.1 * (pts[i + 1][c] - p[c])), q.map((v, c) => v + 0.1 * (pts[i + 1][c] - p[c])), 1);
    }
  }
  return { list, tone: MINE_TONES };
}

// every fitting by its site: { model, piece or the whole of it, m: where it stands, run, desk }
export function fittings(THREE) {
  const { Matrix4: M, Vector3: V, Quaternion: Q, Euler } = THREE;
  const place = ([x, y, z], turn = [0, 0, 0], size = 1) => new M().compose(new V(x, y, z), new Q().setFromEuler(new Euler(...turn, 'YXZ')), new V(size, size, size));
  const joint = ([x, y, z, t]) => place([x, y, z], [0, 0, t]);
  const site = () => {
    const list = [];
    let n = 0;
    // one thing: a named piece of a pack, or a whole model turned about pivot
    const put = (model, piece, at, turn, size = 1, { pivot = [0, 0, 0], ...more } = {}) => list.push({ model, piece, m: place(at, turn, size).multiply(new M().makeTranslation(-pivot[0], -pivot[1], -pivot[2])), ...more });
    // pieces laid end to end from a point; a step is a piece, or [piece, roll about the run, mirrored]
    const run = (model, at, turn, size, steps) => {
      const spot = place(at, turn);
      const name = `${model} ${++n}`;
      for (const step of steps) {
        const [piece, roll = 0, flip = false] = [step].flat();
        const [from, to] = JOINTS[model][piece];
        const s = new M().makeScale(flip ? -size : size, size, size);
        const m = spot.clone().multiply(model === DUCTS ? new M().makeRotationZ(roll) : new M().makeRotationY(roll)).multiply(s).multiply(joint(from).invert());
        list.push({ model, piece, m, run: name });
        spot.copy(m).multiply(joint(to)).multiply(s.invert());
      }
    };
    return { list, put, run };
  };
  return { lab: lab(site()), gate: gate(site()) };
}

function lab({ list, put, run }) {
  // the duct from the back wall, one length of it torn loose and swinging on its wires
  const [dx, dy] = [-3.6, 2.84];
  run(DUCTS, [dx, dy, -5.74], [0, 0, 0], 1, ['half_01', 'tripple_01', 'splitter_01', 'tripple_01']);
  run(DUCTS, [dx + 0.4, dy, -3.14], [0, H, 0], 1, ['double_01', 'vent_02']);
  put(DUCTS, 'vent_closed_01', [dx - 0.4, dy, -3.14], [0, -H, 0]);
  put(DUCTS, 'tripple_01', [dx, dy - 0.05, -0.9], [0.42, 0.06, 0.04]);
  put(DUCTS, 'brace_wire_01', [dx + 0.09, dy + 0.02, 0.66], [0.05, 0, 0.03]);
  run(DUCTS, [dx, dy, 0.95], [0, 0, 0], 1, ['tripple_01', 'double_01', 'tripple_01']);
  for (const z of [-4.35, -1.8, 1.5, 3.2, 5.1]) {
    put(DUCTS, 'brace_01', [dx, dy - 0.29, z], [0, 0, 0]);
    put(DUCTS, 'brace_wire_01', [dx, dy + 0.27, z], [0, 0, 0]);
  }
  // stacks of pipe with their valves, and the line that feeds the tanks
  const [px, ps] = [-6.45, 1.02];
  run(PIPES, [px, 0, -2.5], [0, 0, 0], ps, ['pipe01', ['pipe08', H], 'pipe01', ['pipe06', -H], 'pipe01']);
  run(PIPES, [px, 0, -3.2], [0, 0, 0], ps, [['pipe03', -H], ['pipe08', H], 'pipe01', 'pipe01']);
  run(PIPES, [px, 0, -4.2], [0, 0, 0], ps, ['pipe01', ['pipe08', H], 'pipe01', ['pipe08', H], 'pipe01']);
  run(PIPES, [px, 2.324, -2.291], [H, 0, 0], ps, ['pipe02', ['pipe08', H], 'pipe02', 'pipe06', 'pipe02', ['pipe08', H], 'pipe01']);
  // the power box by the controls, wired over to the desks, down to the floor and up through the roof
  const [bx, back] = [-1.03, -5.715];
  put('power_box_01', null, [bx, 1.62, -5.655], [0, 0, 0], 1.35);
  const L = 'cable_double_alt_long';
  run(CABLES, [bx, 1.955, back], [0, 0, 0], 1.5, [L, ['cable_double_alt_turn', 0, true], L, L, 'cable_double_alt_short', ['cable_double_alt_turn', 0, true], L, 'cable_box_double_to_single', 'cable_plug_4x']);
  run(CABLES, [bx, 1.285, back], [0, 0, 2 * H], 1.5, [L, ['cable_double_alt_turn', 0, true], 'cable_double_alt_short']);
  run(CABLES, [bx + 0.13, 1.955, back], [0, 0, 0], 1.5, ['cable_straight_long', 'cable_straight_medium', 'cable_straight_medium']);
  // the switch cabinet between the shelves and the machines
  put('utility_box_02', null, [6.36, 0.02, -0.5], [0, -H, 0], 1.15);
  run(CABLES, [6.585, 1.29, -0.62], [0, -H, 0], 1.5, [L, 'cable_box_double', L]);
  run(CABLES, [6.585, 1.29, -0.36], [0, -H, 0], 1.5, ['cable_straight_long', 'cable_scurve_1', 'cable_straight_long', 'cable_straight_medium']);
  // what somebody tried to lift the door with
  put('old_military_compressor', null, [4.1, 0.03, 5.1], [0, H, 0], 1, { pivot: [-0.422, 0, -4.219] });
  desks(put);
  return list;
}

// the glass, the burner and the microscope left on the desks, some of it knocked over
function desks(put) {
  const [top, s] = [0.79, 1.25];
  const set = (piece, x, z, turn = 0, y = 0) => put(GLASS, `${GLASS}_${piece}`, [x, top + y, z], [0, turn, 0], s, { desk: !y });
  const lying = (piece, x, z, turn, rad = 0.02) => put(GLASS, `${GLASS}_${piece}`, [x, top + rad * s, z], [0, turn, H], s, { desk: true });
  put('industrial_microscope', null, [-2.95, top, -5.18], [0, 0.35, 0], s, { desk: true });
  set('bottle_dark_a', -3.45, -5.4);
  set('bottle_dark_a_lid', -3.45, -5.4, 0, 0.0001);
  set('bottle_dark_e', -3.56, -5.33);
  set('bottle_dark_e_dropper', -3.56, -5.33, 0, 0.0001);
  set('bottle_clear_d', -3.68, -5.42);
  set('bottle_content_d', -3.68, -5.42, 0, 0.004);
  set('bottle_clear_d_cork', -3.68, -5.42, 0, 0.0001);
  lying('bottle_dark_c', -3.75, -5.1, 0.7, 0.0225);
  lying('bottle_dark_c_lid', -3.98, -5.02, 2.1, 0.0125);
  set('test_tube_stand_a', -4.05, -5.35, 0.12);
  lying('test_tube_a', -4.2, -5.08, -0.5, 0.0085);
  set('clamp_stand', -5.2, -5.38);
  set('bunsen_burner', -5.12, -5.2);
  set('beaker_large', -5.45, -5.3);
  set('beaker_med', -5.62, -5.38);
  set('beaker_small', -5.6, -5.18);
  set('test_tube_stand_b', -5.95, -5.32, -0.4);
  lying('beaker_med', -4.85, -5.08, 1.2, 0.045);
  lying('bottle_clear_c', -5.85, -5.02, 2.4, 0.0225);
  set('bottle_dark_b', -5.35, -5.12);
  set('bottle_dark_b_cork', -5.35, -5.12, 0, 0.0001);
}

function gate({ list, put, run }) {
  const L = 'cable_double_alt_long';
  // big pipes up the wall either side of the portal, into its coping
  for (const k of [-1, 1]) {
    run(PIPES, [8.7 * k, 0, -2.7], [0, 0, 0], 1.9, ['pipe02', 'pipe08', 'pipe01', ['pipe03', k > 0 ? 2 * H : 0], 'pipe02']);
    run(PIPES, [10.4 * k, 0, -2.78], [0, 0, 0], 1.4, ['pipe02', 'pipe02', 'pipe01', 'pipe02', 'pipe02']);
  }
  // the door's power on one jamb, its switch on the other
  const front = 2.012;
  put('power_box_01', null, [7.38, 1.75, front + 0.07], [0, 0, 0], 1.5);
  run(CABLES, [7.38, 2.125, front], [0, 0, 0], 1.6, [L, L, 'cable_box_double', L, ['cable_double_alt_turn', 0, true], 'cable_double_alt_short', 'cable_double_end']);
  run(CABLES, [7.38, 1.375, front], [0, 0, 2 * H], 1.6, ['cable_double_alt_short', 'cable_double_alt_short']);
  run(CABLES, [-7.38, 5.72, front], [0, 0, 2 * H], 1.6, ['cable_straight_long', 'cable_straight_long', 'cable_straight_long', 'cable_straight_long', 'cable_lightswitch_2']);
  return list;
}

// a list of fittings as one mesh's worth of geometry for each material, [{ model, material, geometry }]; what the kit lacks is left out
export function joined(THREE, kit, list) {
  const packs = new Map();
  const by = new Map();
  const [m, n] = [new THREE.Matrix4(), new THREE.Matrix3()];
  for (const p of list) {
    if (!packs.has(p.model)) {
      const s = kit.model(p.model);
      s?.updateMatrixWorld(true);
      packs.set(p.model, s);
    }
    const pack = packs.get(p.model);
    const node = p.piece ? (pack?.getObjectByName(p.piece) ?? pack?.getObjectByName(`${p.model}_${p.piece}`)) : pack;
    if (!node) continue;
    // a piece keeps its own turn but not its place in the pack
    const home = node.matrixWorld.clone().invert().premultiply(p.piece ? new THREE.Matrix4().makeRotationFromQuaternion(node.quaternion) : new THREE.Matrix4()).premultiply(p.m);
    node.traverse((o) => {
      if (!o.isMesh) return;
      const key = o.material.uuid;
      if (!by.has(key)) by.set(key, { model: p.model, material: o.material, parts: [], verts: 0, count: 0 });
      const g = by.get(key);
      const { position, normal, uv } = o.geometry.attributes;
      g.parts.push({ position, normal, uv, index: o.geometry.index, m: m.multiplyMatrices(home, o.matrixWorld).clone() });
      g.verts += position.count;
      g.count += o.geometry.index.count;
    });
  }
  const v = new THREE.Vector3();
  return [...by.values()].map(({ model, material, parts, verts, count }) => {
    const [P, N, U, I] = [new Float32Array(verts * 3), new Float32Array(verts * 3), new Float32Array(verts * 2), new Uint32Array(count)];
    let [a, b] = [0, 0];
    for (const q of parts) {
      n.getNormalMatrix(q.m);
      for (let i = 0; i < q.position.count; i++) {
        v.fromBufferAttribute(q.position, i).applyMatrix4(q.m).toArray(P, (a + i) * 3);
        v.fromBufferAttribute(q.normal, i).applyMatrix3(n).normalize().toArray(N, (a + i) * 3);
        U[(a + i) * 2] = q.uv.getX(i);
        U[(a + i) * 2 + 1] = q.uv.getY(i);
      }
      // a mirrored piece's triangles are wound the other way
      const flip = q.m.determinant() < 0;
      for (let i = 0; i < q.index.count; i += 3) for (let k = 0; k < 3; k++) I[b + i + k] = a + q.index.getX(i + (flip ? 2 - k : k));
      a += q.position.count;
      b += q.index.count;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    geometry.setIndex(new THREE.BufferAttribute(I, 1));
    return { model, material, geometry };
  });
}
