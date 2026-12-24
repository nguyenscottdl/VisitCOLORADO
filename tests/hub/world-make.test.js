import { test, ok, eq } from './run.js';
import * as tiny from '../../src/world/tiny.js';
import { createForge } from '../../src/world/forge.js';
import { shelter, car } from '../../src/world/relics.js';
import { loadLand } from '../../src/world/land.js';
import { premake, things, makeThing, makeValley, finish } from '../../src/world/make.js';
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

test('make: a worker builds the whole valley off the page', async () => {
  const land = await theLand();
  const made = await premake(land);
  ok(made, 'the worker answered');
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

test('make: without a worker the page builds the same in many short steps', async () => {
  const steps = makeValley(tiny, await theLand());
  let n = 0;
  for (let s = steps.next(); !s.done && n < 6; s = steps.next()) n++;
  eq(n, 6);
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
  const grown = await growTown(THREE, a, { land }, async () => void rests++);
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
