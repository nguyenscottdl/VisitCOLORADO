import { test, ok, eq } from './run.js';
import { createPile, STICK } from '../../src/world/pile.js';

const run = (p, s) => { for (let t = 0; t < s; t += 1 / 60) p.step(1 / 60); };
const low = (l) => Math.min(l.a[1], l.b[1]) - l.r;
const mid = (l) => [0, 1, 2].map((k) => (l.a[k] + l.b[k]) / 2);
// the least gap between two sticks' middles lines
function gap(p, q) {
  let least = 9;
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) {
    const at = (l, t) => [0, 1, 2].map((k) => l.a[k] + ((l.b[k] - l.a[k]) * t) / 12);
    const [u, v] = [at(p, i), at(q, j)];
    least = Math.min(least, Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]));
  }
  return least;
}

test('pile: logs thrown on fly in an arc, land in the ring and lie on one another', () => {
  const p = createPile({ seed: 3 });
  p.toss(4, [0, 1.1, 1.7], 90);
  run(p, 0.2);
  ok(p.logs[0].a[1] > 0.5 && mid(p.logs[0])[2] > 0.3, 'in the air');
  run(p, 5);
  eq(p.awake, false, 'at rest');
  for (const l of p.logs) {
    ok(Math.hypot(mid(l)[0], mid(l)[2]) < 0.34, `${mid(l).map((v) => v.toFixed(2))}`);
    ok(low(l) > p.bed - 0.03, `under the ground: ${low(l).toFixed(3)}`);
  }
  for (const a of p.logs) for (const b of p.logs) if (a !== b) ok(gap(a, b) > 0.75 * (a.r + b.r), `through each other: ${gap(a, b).toFixed(3)}`);
  ok(Math.max(...p.logs.map((l) => mid(l)[1])) > p.bed + 0.09, 'stacked');
});

test('pile: burning, the logs thin and char and sink, then only charcoal is left, hot and then cold', () => {
  const p = createPile({ seed: 5 });
  p.toss(4, null, STICK.wood);
  const high = Math.max(...p.logs.map((l) => mid(l)[1]));
  const thick = p.logs[0].r;
  p.hold(2 * STICK.wood);
  run(p, 3);
  ok(p.logs[0].r < 0.8 * thick && p.logs[0].char > 0.9, `${p.logs[0].r}`);
  ok(p.logs.at(-1).char < p.logs[0].char, 'the newest burns last');
  ok(Math.max(...p.logs.map((l) => mid(l)[1])) < high, 'sunk');
  p.hold(0);
  run(p, 40);
  ok(p.logs.length <= 3 && p.logs.every((l) => l.char === 1), `${p.logs.length} charred ends`);
  ok(p.coals >= 6, `${p.coals} coals`);
  const warm = (heat) => p.look(heat).filter((c) => c.heat > 0.05).length;
  ok(warm(1) > warm(0.4) && warm(0.4) > 0, `${warm(1)}, ${warm(0.4)}`);
  eq(warm(0), 0, 'cold');
});

test('pile: wood it was not thrown lies there at once', () => {
  const p = createPile({ seed: 8 });
  p.hold(240);
  ok(p.logs.length >= 2 && !p.awake, `${p.logs.length}`);
});

test('fires: no flame is wider than the basket, bowl or stove it burns in, nor sparks past a stove', async () => {
  const [{ deepThing, makeRoom }, { INSIDES }, { flameSize }, { createPiles }, THREE, tiny] = await Promise.all(['../../src/world/make.js', '../../src/world/rooms.js', '../../src/world/fires.js', '../../src/world/pile.js', 'three', '../../src/world/tiny.js'].map((u) => import(u)));
  const made = { deep: ['cathedral', 'forecourt'].map((id) => deepThing(tiny, id)), inside: Object.keys(INSIDES).filter((id) => INSIDES[id].kind !== 'house' && /stove|hearth|drum|brazier|tub/.test(JSON.stringify(INSIDES[id].things))).slice(0, 7).map((id) => makeRoom(tiny, id)) };
  // what holds a fire here: a basket, a bowl, a stove or a drum
  const all = [...made.inside, ...made.deep].flatMap((q) => q.marks).filter((m) => m.name === 'fire');
  const held = all.filter((m) => m.wide);
  ok(held.length >= 12, `${held.length} held fires`);
  for (const m of held) {
    const [w, h] = flameSize(m, 1);
    ok(0.57 * w <= m.wide + 1e-6 && h <= 2.4 * w + 1e-6, `${m.size}: ${w} in ${m.wide}`);
    if (m.high) ok(h - 0.08 <= m.high, `${h} under ${m.high}`);
  }
  ok(held.some((m) => m.high), 'a stove has a lid');
  const f = { at: new THREE.Vector3(0, 0.33, 0), size: 0.42, ring: 0.25, wall: 0.24, bed: 0.02, wide: 0.24, high: 0.52 };
  const piles = createPiles(THREE, { fires: [f], keep: (x) => x });
  piles.set(0, { wood: 400, heat: 1, level: 1 });
  let [seen, out] = [0, 0];
  const pts = piles.group.children[1];
  for (let i = 0; i < 1800; i++) {
    piles.update([0, 1, 1], i / 60, false);
    const p = pts.geometry.attributes.position;
    if (pts.visible) for (let k = 0; k < pts.geometry.drawRange.count; k++) (seen++, (out += p.getY(k) > 0.33 + 0.53 || Math.hypot(p.getX(k), p.getZ(k)) > 0.27));
  }
  ok(seen > 20 && !out, `${out} of ${seen} sparks outside the stove`);
});

test('pile: in a drum or a stove no stick comes through the side', () => {
  for (const seed of [2, 9, 31]) {
    const p = createPile({ bed: 0.02, ring: 0.24, wall: 0.26, seed });
    for (let k = 0; k < 3; k++) {
      p.toss(3, [0.2, 0.9, 1.1]);
      for (let i = 0; i < 240; i++) p.step(1 / 60);
    }
    ok(p.logs.length >= 6, `${p.logs.length} sticks`);
    const out = Math.max(...p.logs.flatMap((l) => [l.a, l.b].map((e) => Math.hypot(e[0], e[2]) + l.r)));
    ok(out < 0.285, `one reaches ${out.toFixed(3)} m out`);
  }
});
