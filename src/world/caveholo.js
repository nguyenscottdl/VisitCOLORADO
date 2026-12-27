// The caves as a hologram: a gold net over their floor, the cathedral, the clock tower, the tunnels and their lifts in wire, and you
import { CAVE, FEET, caveDeck, caveLand, rim, wayFloor, TUNNELS } from './cave.js';
import { CHURCH } from './cathedral.js';
import { at, size } from './drifts.js';
import { CHOIR, CLOCK, STEPS } from './caveplan.js';
import { stairAt } from './hill.js';
import { holoOf } from './holo.js';

// what a metre is drawn as, and the point it is all drawn round
const K = 2.6;
const [CX, CZ] = [-22, 42];
const LOW = -6;
const TOP = 60;
const mix = (a, b, t) => a + (b - a) * t;

// the net over the cave's floor and the hill the cathedral stands on
function floorNet(THREE, height, step = 3.2) {
  const spot = new Map();
  const at = [];
  const nx = Math.ceil((2 * CAVE.rx) / step);
  const nz = Math.ceil((2 * CAVE.rz) / step);
  const put = (i, j) => {
    const key = i * 1000 + j;
    if (spot.has(key)) return spot.get(key);
    const [x, z] = [CAVE.x - CAVE.rx + i * step, CAVE.z - CAVE.rz + j * step];
    const n = rim(x, z) > 1.02 ? -1 : at.push([(x - CX) * K, (height(x, z) - LOW) * K, (z - CZ) * K]) - 1;
    spot.set(key, n);
    return n;
  };
  const [fill, wire] = [[], []];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const [a, b, c, d] = [put(i, j), put(i + 1, j), put(i, j + 1), put(i + 1, j + 1)];
      if (a >= 0 && b >= 0) wire.push(a, b);
      if (a >= 0 && c >= 0) wire.push(a, c);
      if (a >= 0 && b >= 0 && c >= 0 && d >= 0) fill.push(a, c, b, b, c, d);
    }
  const spots = new THREE.Float32BufferAttribute(at.flat(), 3);
  const made = (index) => new THREE.BufferGeometry().setAttribute('position', spots).setIndex(index);
  return { fill: made(fill), wire: made(wire) };
}

export function createCaveHolo(THREE, renderer) {
  const land = caveLand();
  const height = (x, z) => Math.max(land.height(x, z), caveDeck(x, z));
  const h = holoOf(THREE, renderer, floorNet(THREE, height), { span: [600, 580, 100, 10.4], tall: (x, z) => (height(x / K + CX, z / K + CZ) - LOW) * K });
  const { pairs, chain, crystal, bright, mid } = h;
  const p = (x, y, z) => [(x - CX) * K, (y - LOW) * K, (z - CZ) * K];
  const loop = (pts, y) => chain([...pts, pts[0]].map(([x, z]) => p(x, y, z)));
  const square = (x, z, a, b = a) => [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]];
  // a body with straight walls: its outline at each height, and its corners up
  const body = (pts, ys, mat = mid) => pairs([...ys.flatMap((y) => loop(pts, y)), ...pts.flatMap(([x, z]) => [p(x, ys[0], z), p(x, ys.at(-1), z)])], mat);
  const cone = (pts, y, tip, mat = mid) => pairs(pts.flatMap(([x, z]) => [p(x, y, z), p(...tip)]), mat);
  const { y: Y, z: Z } = CHURCH;
  // the cathedral: two towers and their spires, the nave between its aisles, the round choir and its broken roof
  for (const k of [-1, 1]) {
    body(square(k * 13, Z + 4.5, 5.5), [Y, Y + 16.7, Y + 33.7, Y + 52], bright);
    cone([...square(k * 13, Z + 4.5, 5), ...square(k * 13, Z + 4.5, 5).map(([x, z], i, all) => [(x + all[(i + 1) % 4][0]) / 2, (z + all[(i + 1) % 4][1]) / 2])], Y + 52, [k * 13, Y + 82, Z + 4.5], bright);
  }
  body([[-15.7, Z + 10], [15.7, Z + 10], [15.7, Z + 58], [-15.7, Z + 58]], [Y, Y + 14]);
  body([[-7.2, Z + 0.5], [7.2, Z + 0.5], [7.2, Z + 58], [-7.2, Z + 58]], [Y, Y + 30], bright);
  const ribs = Array.from({ length: 9 }, (_, i) => Z + 10 + 6 * i);
  pairs([p(0, Y + 45, Z + 0.5), p(0, Y + 45, Z + 58), ...[Z + 0.5, ...ribs].flatMap((z) => [p(-7.2, Y + 30, z), p(0, Y + 45, z), p(0, Y + 45, z), p(7.2, Y + 30, z)])], mid);
  pairs([-1, 1].flatMap((k) => ribs.flatMap((z) => [p(k * 15.7, Y + 14, z), p(k * 7.2, Y + 26, z), p(k * 7.2, Y, z), p(k * 7.2, Y + 30, z)])), mid);
  const ring = (r, n) => Array.from({ length: n }, (_, i) => [CHOIR.x + r * Math.cos((i / n) * Math.PI * 2), CHOIR.z + r * Math.sin((i / n) * Math.PI * 2)]);
  body(ring(CHOIR.r, 18), [Y, Y + 14, Y + 30], bright);
  pairs(ring(CHOIR.r, 18).flatMap(([x, z], i) => [p(x, Y + 30, z), p(...((q) => [q[0], Y + 42, q[1]])(ring(8, 18)[i]))]), mid);
  // the door, the rose over it, and the steps up to it
  const arch = [[-4.4, 0], [-4.4, 6], [-2.9, 10], [0, 12.4], [2.9, 10], [4.4, 6], [4.4, 0]];
  const rose = Array.from({ length: 21 }, (_, i) => [4.3 * Math.cos((i / 20) * Math.PI * 2), 20.5 + 4.3 * Math.sin((i / 20) * Math.PI * 2)]);
  pairs([...chain(arch.map(([x, y]) => p(x, Y + y, Z + 0.4))), ...chain(rose.map(([x, y]) => p(x, Y + y, Z + 0.4)))], bright);
  pairs([...STEPS.flatMap(([a, b]) => [p(a[0], stairAt(a[1]) + 0.3, a[1]), p(b[0], stairAt(b[1]) + 0.3, b[1])]), ...[0, 1].flatMap((n) => chain(STEPS.map((q) => p(q[n][0], stairAt(q[n][1]) + 0.3, q[n][1]))))], bright);
  // the drowned clock tower
  const foot = CHURCH.clock.foot;
  body(square(CLOCK.x, CLOCK.z, 4), [foot, foot + 18, foot + 47]);
  cone(square(CLOCK.x, CLOCK.z, 4), foot + 47, [CLOCK.x, foot + 71, CLOCK.z]);
  // each tunnel as the hoops of its roof, and its lift's shaft going up
  const names = [{ id: 'cathedral', at: new THREE.Vector3(...p(0, Y + 88, Z + 30)) }, { id: 'clock', at: new THREE.Vector3(...p(CLOCK.x, foot + 78, CLOCK.z)) }];
  for (const t of TUNNELS) {
    const n = Math.ceil(t.long / 3.5);
    const hoops = Array.from({ length: n + 1 }, (_, i) => {
      const s = (i / n) * t.long;
      const [q, { hw, h: high }, y] = [at(t, s), size(t, s), wayFloor({ t, s })];
      return [[-1, 0], [-1, 0.6], [-0.55, 0.94], [0.55, 0.94], [1, 0.6], [1, 0]].map(([a, b]) => p(q.x + a * hw * Math.cos(q.yaw), y + b * high, q.z - a * hw * Math.sin(q.yaw)));
    });
    pairs(hoops.flatMap((q) => [...chain(q), q.at(-1), q[0]]), mid);
    pairs([0, 2, 3, 5].flatMap((c) => chain(hoops.map((q) => q[c]))), bright);
    const end = FEET.find((q) => q.id === t.id);
    const cage = square(end.x, end.z, 1.6);
    pairs([...[0, 1, 2, 3].flatMap((i) => [p(cage[i][0], end.y, cage[i][1]), p(cage[i][0], end.y + TOP, cage[i][1])]), ...Array.from({ length: 9 }, (_, i) => mix(0, TOP, i / 8)).flatMap((y) => loop(cage, end.y + y))], mid);
    crystal(p(end.x, end.y + TOP + 3.4, end.z));
    names.push({ id: t.id, at: new THREE.Vector3(...p(end.x, end.y + TOP + 8.5, end.z)) });
  }
  return {
    // the same as the valley's: you { pos, yaw } in the cave's metres; returns where each name stands
    render({ you, ...o }) {
      const [x, y, z] = p(...you.pos);
      return h.draw(names, { ...o, me: { x, y: Math.max(y - 1.1 * K, 0), z, yaw: you.yaw } });
    },
    dispose: h.dispose,
  };
}
