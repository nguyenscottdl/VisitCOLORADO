import { test, ok, eq } from './run.js';
import * as tiny from '../../src/world/tiny.js';
import { createForge } from '../../src/world/forge.js';
import { shelter, car } from '../../src/world/relics.js';
import { loadLand } from '../../src/world/land.js';
import { premake, things, makeThing, jobs, finish } from '../../src/world/make.js';
import { planScatter } from '../../src/world/scatter.js';
import { planForest } from '../../src/world/forest.js';
import { createTown, growTown } from '../../src/world/town.js';

const THREE = await import('three');
let landP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));
const gap = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);

test('make: the small maths builds the same pieces as three', () => {
  const [a, b] = [THREE, tiny].map((T) => {
    const f = createForge(T, 9);
    shelter(f, () => 0);
    car(f, 9, 0, 0.4, 'crooked');
    return { parts: f.build(), marks: f.marks };
  });
  eq(a.parts.length, b.parts.length);
  a.parts.forEach((p, i) => ok(gap(p.geometry.attributes.position.array, b.parts[i].geometry.attributes.position.array) < 1e-4, `${p.kind} differs`));
  a.marks.forEach((m, i) => ok(gap(m.matrix.elements, b.marks[i].matrix.elements) < 1e-5, `mark ${m.name} differs`));
});

test('make: workers share out the whole valley off the page, and say how far they are', async () => {
  const land = await theLand();
  const Real = window.Worker;
  let hands = 0;
  window.Worker = class extends Real {
    constructor(...a) {
      super(...a);
      hands++;
    }
  };
  const far = [];
  const made = await premake(land, (k) => far.push(k)).finally(() => (window.Worker = Real));
  ok(made, 'the workers answered');
  ok(hands > 1 && hands < navigator.hardwareConcurrency, `${hands} workers`);
  ok(far.length > 20 && far.every((k, i) => !i || k > far[i - 1]) && Math.abs(far.at(-1) - 1) < 1e-9, `${far.length} times, up to ${far.at(-1)}`);
  // the same as made alone, on ground nothing has been worked out for
  const alone = await loadLand('/Assets/World/land/');
  eq(gap(planScatter(alone).data, made.scatter), 0, 'the rocks');
  eq(gap(planForest(alone).data, made.trees), 0, 'the trees');
  eq(made.things.length, things(land).length);
  ok(made.trees.length > 1e5 && made.grass.length === land.res ** 2 && made.scatter.length > 1000, 'trees, grass and rocks');
  ok(made.things.every((t) => t.parts.every((p) => p.position instanceof Float32Array && p.index.length)), 'typed arrays');
});

test('make: big pieces come with coarser versions for far off, over the same points', async () => {
  const made = await premake(await theLand());
  const big = made.things.flatMap((t) => t.parts).filter((p) => p.layer === 'main' && p.index.length > 30000);
  ok(big.length > 20, `${big.length} big pieces`);
  const sum = (key) => big.reduce((n, p) => n + (p[key] ?? p.index).length / 3, 0);
  ok(sum('mid') < 0.5 * sum('index') && sum('far') < 0.2 * sum('index'), `${sum('index')} triangles, then ${sum('mid')}, then ${sum('far')}`);
  // the towers are still in sight a valley away, on their last version
  const last = big.reduce((n, p) => n + (p.away ?? p.far ?? p.mid ?? p.index).length / 3, 0);
  ok(last < 0.12 * sum('index'), `then ${last}`);
  // a tower's top keeps its own points apart, however high
  const tall = made.things.find((t) => t.it?.id === 'towers' || t.id === 'towers')?.parts.find((p) => p.kind === 'concrete') ?? big.reduce((a, p) => (p.sphere[3] > a.sphere[3] ? p : a));
  const reach = (i) => Math.max(...Array.from({ length: Math.min(9000, i.length / 3) }, (_, k) => k * 3).map((k) => { const at = (j) => [0, 1, 2].map((c) => tall.position[i[k + j] * 3 + c]); const [a, b, c] = [0, 1, 2].map(at); return Math.max(Math.hypot(...a.map((v, q) => v - b[q])), Math.hypot(...a.map((v, q) => v - c[q]))); }));
  ok(reach(tall.mid) < 36, `no edge torn across the sky: ${reach(tall.mid).toFixed(0)} m`);
  ok(big.every((p) => !p.far || p.far.every((i) => i < p.position.length / 3)), 'all on their own points');
});

test('make: from afar a place of many stuffs is one coloured piece, without its lamps and its snow', async () => {
  const land = await theLand();
  const made = await premake(land);
  const list = things(land).map((t, i) => [t.it.id, made.things[i]]);
  for (const [id, t] of list) {
    const solid = t.parts.filter((p) => p.layer === 'main' && p.kind !== 'blanket' && !p.kind.startsWith('glow:'));
    if (solid.length < 3 || ['pit', 'spire', 'towers', 'pod', 'hatch', 'bed'].includes(id)) continue;
    ok(t.whole, `${id} has ${solid.length} pieces and no whole`);
    const [w, n] = [t.whole, t.whole.position.length / 3];
    ok(w.normal.length === 3 * n && w.color.length === 3 * n && w.index.every((i) => i < n), `${id}: arrays`);
    const tris = (key) => solid.reduce((q, p) => q + (p[key] ?? p.index).length / 3, 0);
    ok(w.index.length / 3 <= tris('far') && (w.away ?? w.index).length <= w.index.length, `${id}: ${w.index.length / 3} of ${tris('far')}`);
    const box = (ps) => [0, 1, 2].map((k) => ps.reduce((m, p) => { for (let i = 0; i < p.index.length; i++) m = Math.max(m, p.position[p.index[i] * 3 + k]); return m; }, -Infinity));
    ok(box([w]).every((v, k) => Math.abs(v - box(solid.map((p) => ({ position: p.position, index: p.far ?? p.index })))[k]) < 0.01), `${id}: as big as its pieces`);
  }
  ok(list.filter(([, t]) => t.whole).length > 25, 'most of them');
});

test('make: without a worker the page builds the same in many short steps', async () => {
  const land = await theLand();
  const made = await premake(land);
  const steps = jobs(tiny, land);
  ok(steps.length > 60, `${steps.length} steps`);
  for (const id of ['camp', 'car', 'cage']) {
    const { to, make } = steps.find((q) => q.name === id);
    const [a, b] = [make(), made[to[0]][to[1]]];
    ok(a.parts.length && a.parts.every((q, i) => gap(q.position, b.parts[i].position) === 0), id);
  }
  eq(typeof finish, 'function');
});

test('make: a grown town lets the page breathe and is the same town', async () => {
  const land = await theLand();
  const [a, b] = [0, 1].map(() => {
    const r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') });
    r.setSize(64, 40, false);
    return r;
  });
  let rests = 0;
  const far = [];
  const grown = await growTown(THREE, a, { land, tell: (k) => far.push(k) }, async () => void rests++);
  ok(far.every((k, i) => k >= 0 && k <= 1 && (!i || k >= far[i - 1])) && far.at(-1) > 0.95, `it says how far: ${far.at(-1)}`);
  const once = createTown(THREE, b, { land });
  ok(rests >= 20, `${rests} rests`);
  eq(JSON.stringify(grown.stats.places.parts), JSON.stringify(once.stats.places.parts));
  for (const [t, r] of [[grown, a], [once, b]]) (t.dispose(), r.dispose(), r.forceContextLoss());
});

test('make: thin legs and masts are still there from far off', async () => {
  const made = await premake(await theLand());
  const i = things(await theLand()).findIndex((t) => t.it.id === 'watertower');
  const legs = made.things[i].parts.find((p) => p.kind === 'steel' && p.layer === 'main');
  // how much of each leg's surface is left
  const left = (index, i) => {
    let area = 0;
    for (let t = 0; t < index.length; t += 3) {
      const v = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(legs.position, index[t + k] * 3));
      const on = (p) => {
        const q = 4.6 - (1.7 * p.y) / 21;
        const a = (i / 6) * Math.PI * 2;
        return p.y < 21.5 && Math.hypot(p.x - q * Math.cos(a), p.z - q * Math.sin(a)) < 0.4;
      };
      if (v.every(on)) area += new THREE.Triangle(...v).getArea();
    }
    return area;
  };
  const kept = [0, 1, 2, 3, 4, 5].map((i) => left(legs.far, i) / left(legs.index, i));
  ok(kept.every((k) => k > 0.5), kept.map((k) => k.toFixed(2)).join());
});

test('make: across the valley the Stacks show a far simpler shape, as tall and as wide', async () => {
  const at = things(await loadLand('/Assets/World/land/')).find((q) => q.it.id === 'towers');
  const parts = makeThing(tiny, at).parts.filter((p) => p.far);
  const n = (k) => parts.reduce((a, p) => a + (p[k] ?? p.far).length / 3, 0);
  ok(n('away') < 0.45 * n('far'), `${n('far')} to ${n('away')} triangles`);
  const span = (k, q) => {
    let [lo, hi] = [Infinity, -Infinity];
    for (const p of parts) for (const i of p[k] ?? p.far) (lo = Math.min(lo, p.position[i * 3 + q])), (hi = Math.max(hi, p.position[i * 3 + q]));
    return hi - lo;
  };
  for (const q of [0, 1, 2]) ok(span('away', q) > 0.93 * span('far', q), `axis ${q}: ${span('far', q).toFixed(0)} to ${span('away', q).toFixed(0)} m`);
});

test('make: every piece of the valley, the caves, the rooms and the manor builds without a slip', async () => {
  const land = await theLand();
  const [{ DEEP }, { INSIDES }, { room }, { MANOR }] = await Promise.all([import('../../src/world/make.js'), import('../../src/world/rooms.js'), import('../../src/world/interiors.js'), import('../../src/world/manormake.js')]);
  const slips = new Set();
  const build = (name, go) => {
    try {
      const f = createForge(tiny, 5, { dry: true });
      go(f);
      for (const { kind, geometry: g } of f.build()) if (!g.attributes.position.array.every(Number.isFinite)) slips.add(`${name}: broken points in its ${kind}`);
      for (const m of f.marks) if (![...m.matrix.elements].every(Number.isFinite)) slips.add(`${name}: its ${m.name} stands nowhere`);
    } catch (e) { slips.add(`${name}: ${e.message}`); }
  };
  for (const { it, build: b } of things(land)) build(it.id, (f) => b?.(f, (x, z) => 0.01 * x + 0.01 * z));
  for (const [id, b] of Object.entries(DEEP)) build(id, b);
  for (const id of Object.keys(INSIDES)) build(id, (f) => room(f, id));
  for (const [id, b] of Object.entries(MANOR)) build(id, b);
  eq([...slips].join(' | '), '');
});
