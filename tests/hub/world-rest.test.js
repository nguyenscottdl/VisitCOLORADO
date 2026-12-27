import { test, ok, eq } from './run.js';
import { things, standing, pack } from '../../src/world/make.js';
import { createForge } from '../../src/world/forge.js';
import * as tiny from '../../src/world/tiny.js';
import { loadLand } from '../../src/world/land.js';
import { built, touching } from './touch.js';
import { columns, bulk } from '../../src/world/bulk.js';
import { planScenery } from '../../src/world/scenery.js';
import { FIRS_OUT, SITES, YULE, siteSolids, deckAt, worldToSite } from '../../src/world/sites.js';
import { HOMES } from '../../src/world/homes.js';
import { KERB, pavedAt } from '../../src/world/cityplan.js';

const land = await loadLand('/Assets/World/land/');
const height = (x, z) => land.height(x, z);

// whether p, in the metres of what stands there, is on a spruce hung with lamps: the forest grows those, built apart
const onSpruce = (id, p) => (id === 'chapel' ? [YULE] : (FIRS_OUT[id] ?? HOMES.find((h) => h.id === id)?.firs ?? [])).some(([x, z, h]) => Math.hypot(p[0] - x, p[2] - z) < h / 3 && p[1] > 0.02 * h - 1);

const STACKS = SITES.find((s) => s.id === 'stacks');
// the ground under a built thing in its own metres; the town stands on its pavement, built apart, and knows of it itself: bare to build it
function groundOf(t, bare = false) {
  const at = standing(tiny, t.it, height);
  const paved = !bare && ['quarter', 'park', 'arcade'].includes(t.it.id);
  return (a, b) => {
    const p = new tiny.Vector3(a, 0, b).applyMatrix4(at);
    return height(p.x, p.z) - p.y + (paved ? KERB * pavedAt(...worldToSite(STACKS, p.x, p.z)) : 0);
  };
}
// a built thing's separate pieces as boxes: [x0, y0, z0, x1, y1, z1, gap to the ground below]
function pieces(t) {
  const f = createForge(tiny, 3050 + 101 * (t.n + 1), { drape: true });
  const under = groundOf(t);
  t.build(f, groundOf(t, true));
  const boxes = [];
  for (const part of pack(f).parts) {
    const { position: p, index } = part;
    const n = p.length / 3;
    const up = Int32Array.from({ length: n }, (_, i) => i);
    const root = (i) => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    };
    const seen = new Map();
    for (let i = 0; i < n; i++) {
      const key = `${Math.round(p[i * 3] * 500)},${Math.round(p[i * 3 + 1] * 500)},${Math.round(p[i * 3 + 2] * 500)}`;
      const o = seen.get(key);
      if (o === undefined) seen.set(key, i);
      else up[root(i)] = root(o);
    }
    for (let k = 0; k < index.length; k += 3) (up[root(index[k])] = root(index[k + 1])), (up[root(index[k + 1])] = root(index[k + 2]));
    const by = new Map();
    for (let i = 0; i < n; i++) {
      const r = root(i);
      let b = by.get(r);
      if (!b) by.set(r, (b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity, Infinity])), (b.kind = part.kind), (b.sum = b.n = 0), boxes.push(b);
      (b.sum += p[i * 3 + 1] - under(p[i * 3], p[i * 3 + 2])), b.n++;
      const [x, y, z] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
      (b[0] = Math.min(b[0], x)), (b[1] = Math.min(b[1], y)), (b[2] = Math.min(b[2], z)), (b[3] = Math.max(b[3], x)), (b[4] = Math.max(b[4], y)), (b[5] = Math.max(b[5], z));
      if (y < b[6] + 40) b[6] = Math.min(b[6], y - under(x, z));
    }
  }
  return boxes;
}
// the monolith's limbs start inside it, and the long lines run from tower to tower
const rooted = (b) => (b.kind === 'rubber' && Math.hypot(b[3] - b[0], b[5] - b[2]) > 40) || (b.kind === 'obsidian' && b[0] < 11 && b[3] > -11 && b[2] < 11 && b[5] > -11 && b[3] - b[0] + b[5] - b[2] > 20);
// the pieces that neither reach the ground nor hang on anything that does
function floating(boxes, limbs = false, near = 0.05) {
  const held = boxes.map((b) => b[6] < 0.06 || (limbs && rooted(b)));
  const queue = boxes.map((_, i) => i).filter((i) => held[i]);
  // the boxes by the 2 m squares they reach into, the widest apart from the rest
  const [by, wide] = [new Map(), []];
  const squares = (b) => [Math.floor((b[0] - near) / 2), Math.floor((b[3] + near) / 2), Math.floor((b[2] - near) / 2), Math.floor((b[5] + near) / 2)];
  boxes.forEach((b, i) => {
    const [x0, x1, z0, z1] = squares(b);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 200) return void wide.push(i);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const k = x * 8192 + z;
      by.has(k) ? by.get(k).push(i) : by.set(k, [i]);
    }
  });
  const about = (b) => {
    const [x0, x1, z0, z1] = squares(b);
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 4000) return boxes.map((_, i) => i);
    const out = [...wide];
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (const i of by.get(x * 8192 + z) ?? []) if (!held[i]) out.push(i);
    return out;
  };
  const touch = (a, b) => a[0] - near < b[3] && b[0] - near < a[3] && a[1] - near < b[4] && b[1] - near < a[4] && a[2] - near < b[5] && b[2] - near < a[5];
  while (queue.length) {
    const a = boxes[queue.pop()];
    for (const i of about(a)) {
      if (held[i] || !touch(a, boxes[i])) continue;
      held[i] = true;
      queue.push(i);
    }
  }
  // crumbs under 3 cm do not show
  return boxes.filter((b, i) => !held[i] && Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) > 0.03);
}

// the tower you climb as one with what stands on its floors
const whole = (list) => list.filter((q) => q.it.id !== 'storeys').map((t) => (t.it.id !== 'highrise' ? t : { ...t, build: (f, g) => (t.build(f, g), list.forEach((q) => q.it.id === 'storeys' && q.build(f, g))) }));
for (const half of [0, 1])
  test(`rest: no piece of any place floats (${half + 1} of 2)`, () => {
    const bad = [];
    for (const t of whole(things(land)).filter((q, i) => !q.it.pit && !q.it.craft && i % 2 === half))
      for (const b of floating(pieces(t), t.it.id === 'tentacles')) if (!onSpruce(t.it.id, [0, 1, 2].map((k) => (b[k] + b[k + 3]) / 2))) bad.push(`${t.it.id} ${b.kind} at ${[0, 1, 2].map((k) => ((b[k] + b[k + 3]) / 2).toFixed(1))} size ${[0, 1, 2].map((k) => (b[k + 3] - b[k]).toFixed(2))} gap ${b[6].toFixed(2)}`);
    ok(!bad.length, `${bad.length} pieces: ${bad.slice(0, 6).join(' | ')}`);
  });

test('rest: what the crash threw about lies on the ground, not on one corner', async () => {
  const { PIECES } = await import('../../src/world/wreck.js');
  const t = things(land).find((q) => q.it.id === 'crash');
  const big = ['hull', 'engine', 'frame', 'tank', 'fin'].map((k) => PIECES[k]);
  const loose = pieces(t).filter((b) => {
    const [cx, cz] = [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2];
    return ['hull', 'rust', 'steel'].includes(b.kind) && b[3] - b[0] + b[5] - b[2] > 0.9 && !big.some(([x, z], i) => Math.hypot(cx - x, cz - z) < (i ? 2.2 : 5));
  });
  ok(loose.length > 15, `${loose.length} pieces`);
  const bad = loose.filter((b) => b.sum / b.n > 0.3).map((b) => `${b.kind} at ${((b[0] + b[3]) / 2).toFixed(1)},${((b[2] + b[5]) / 2).toFixed(1)} ${(b.sum / b.n).toFixed(2)} up`);
  ok(!bad.length, `${bad.length} of ${loose.length}: ${bad.join(' | ')}`);
});

test('rest: boulders sit in the ground on every side', () => {
  const bad = [];
  for (const t of things(land).filter((q) => q.it.id === 'shelter'))
    for (const b of pieces(t).filter((q) => q.kind === 'rock' && q[6] < 1 && q[3] - q[0] > 0.7)) {
      const at = standing(tiny, t.it, height);
      const floor = (a, c) => {
        const p = new tiny.Vector3(a, 0, c).applyMatrix4(at);
        return height(p.x, p.z) - p.y;
      };
      const [cx, cz, w, d] = [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2, b[3] - b[0], b[5] - b[2]];
      for (let k = 0; k < 8; k++) {
        const g = b[1] - floor(cx + 0.3 * w * Math.cos((k * Math.PI) / 4), cz + 0.3 * d * Math.sin((k * Math.PI) / 4));
        if (g > -0.05) bad.push(`${t.it.x},${t.it.z} rock at ${cx.toFixed(1)},${cz.toFixed(1)} ${g.toFixed(2)} over the snow`);
      }
    }
  ok(!bad.length, `${bad.length}: ${bad.slice(0, 6).join(' | ')}`);
});

const HUNG = /lamp|light|camera/;
test('rest: every prop stands on the ground or on something, and nothing hangs in the air', async () => {
  const THREE = await import('three');
  const { createPlaces } = await import('../../src/world/places.js');
  const { loadKit } = await import('../../src/world/kit.js');
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') });
  const scene = new THREE.Scene();
  const places = createPlaces(THREE, scene, { fogged: (m) => m, keep: (x) => x, ground: height, land });
  const kit = await loadKit(THREE, renderer, { base: '/Assets/World/' });
  places.upgrade(kit);
  scene.updateMatrixWorld(true);
  const props = [];
  scene.traverse((o) => o.userData.prop && props.push(o));
  ok(props.length >= 8, `${props.length} props`);
  const solid = [];
  scene.traverse((o) => o.isMesh && !o.isInstancedMesh && solid.push(o));
  const boxes = new Map(solid.map((m) => [m, new THREE.Box3().setFromObject(m)]));
  const ray = new THREE.Raycaster();
  const bad = [];
  for (const o of props) {
    const box = new THREE.Box3().setFromObject(o, true);
    const c = box.getCenter(new THREE.Vector3());
    const s = box.getSize(new THREE.Vector3());
    const mine = new Set();
    o.traverse((m) => mine.add(m));
    const others = solid.filter((m) => !mine.has(m) && m.material.side !== undefined && boxes.get(m).clone().expandByScalar(1).intersectsBox(box));
    const name = `${o.userData.prop} at ${o.userData.site} ${o.position.toArray().map((v) => v.toFixed(1))}`;
    // the gap from a point of the prop's own surface to whatever lies beyond it that way
    const gap = (from, dir) => {
      ray.set(from, dir);
      ray.far = 6;
      const hit = ray.intersectObjects(others, false)[0];
      return hit ? hit.distance : 9;
    };
    let near = 9;
    if (HUNG.test(o.userData.prop)) {
      const dirs = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map((d) => new THREE.Vector3(...d));
      for (const d of dirs) {
        const from = c.clone();
        const half = Math.abs(d.x * s.x + d.y * s.y + d.z * s.z) / 2;
        near = Math.min(near, gap(from.addScaledVector(d, half * 0.98), d), Math.max(0, gap(c, d) - half));
        for (const k of [-0.35, 0.35]) near = Math.min(near, gap(c.clone().addScaledVector(d, half * 0.98).add(new THREE.Vector3(d.x ? 0 : k * s.x, d.y ? 0 : k * s.y, d.z ? 0 : k * s.z)), d));
      }
      if (near > 0.16) bad.push(`${name} hangs ${near.toFixed(2)} off`);
    } else {
      const down = new THREE.Vector3(0, -1, 0);
      for (const [kx, kz] of [[0, 0], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4], ...Array.from({ length: 12 }, (_, i) => [0.44 * Math.cos((i * Math.PI) / 6), 0.44 * Math.sin((i * Math.PI) / 6)])]) {
        const p = new THREE.Vector3(c.x + kx * s.x, box.min.y + 0.06, c.z + kz * s.z);
        near = Math.min(near, p.y - 0.06 - height(p.x, p.z), gap(p, down) - 0.06);
      }
      if (near > 0.035) bad.push(`${name} floats ${near.toFixed(2)}`);
      if (box.min.y - height(c.x, c.z) < -0.45 && !/rock|branches|shelves|car/.test(o.userData.prop)) bad.push(`${name} is buried`);
    }
  }
  places.dispose?.();
  kit.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  ok(!bad.length, `${bad.length}: ${bad.join(' | ')}`);
});

test('rest: rocks are whole, none a face with nothing behind it', async () => {
  const { PROPS } = await import('../../src/world/sites.js');
  eq(Object.values(PROPS).flat().filter(([id]) => id === 'rock_face_01').length, 0, 'scanned faces');
  const { siteSolids, SITES, siteToWorld, HEAPS } = await import('../../src/world/sites.js');
  for (const [id, list] of Object.entries(HEAPS)) for (const [x, z] of list) {
    const [a, b] = siteToWorld(SITES.find((s) => s.id === id), x, z);
    ok(siteSolids().some((q) => Math.hypot(q.x - a, q.z - b) < 0.5 && q.w > 1.5), `${id}: you walk through the rocks at ${x},${z}`);
  }
});

const spot = (v) => v.map((n) => n.toFixed(1)).join();
for (const ids of [['gate', 'lab'], ['chapel', 'camp', 'crash'], ['tarn', 'row'], ['stacks'], ['spire'], ['towers'], 0, 1, 2, 3])
  test(`rest: every piece really touches what holds it, and every wire ends on something: ${ids.join?.(', ') ?? `the scenery ${ids + 1} of 4`}`, () => {
    const bad = [];
    // the limbs hang on the monolith, and world-tentacles sees to them; the tall things are felt over in bigger steps
    const all = whole(things(land)).filter((t) => !t.it.pit && !t.it.craft && t.it.id !== 'tentacles');
    const step = { towers: 0.45, spire: 0.16, stack: 0.24, highrise: 0.12 };
    const named = ['gate', 'lab', 'chapel', 'camp', 'crash', 'tarn', 'row', 'stacks', 'spire', 'towers'];
    for (const t of all.filter((q, i) => (ids.join ? ids.includes(q.it.id) : !named.includes(q.it.id) && i % 4 === ids))) {
      const under = groundOf(t);
      const { f, wires } = built(() => createForge(tiny, 3050 + 101 * (t.n + 1), { drape: !t.it.tall && !t.it.plain }), t.build, groundOf(t, true));
      const { loose, free } = touching(pack(f).parts, under, wires, (x, z) => t.it.id === 'lab' && Math.abs(x - 4.1) < 0.9 && Math.abs(z - 5.1) < 0.4, step[t.it.id]);
      // what hangs on the cables between the towers is held by those, and the dead there have lost their hands
      const onTree = (p) => onSpruce(t.it.id, p);
      // a power line's cables end on the next pole
      const line = t.it.id === 'line';
      for (const b of loose) if (onTree(b.lo) || onTree(b.hi) || (line && b.kind === 'rubber')) continue; else if (t.it.id !== 'spire' || (Math.hypot(b.lo[0], b.lo[2]) < 24 && b.lo[1] < 60)) bad.push(`${t.it.id} ${b.kind} ${spot(b.lo)} to ${spot(b.hi)}`);
      // the far end of a string of bulbs is held by the houses across the street, built apart
      for (const w of free) if (onTree(w.end) || line || (t.it.id === 'quarter' && !w.both)) continue; else if (t.it.id !== 'spire' || (w.n > 3 && [w.end, w.other].every((p) => Math.hypot(p[0], p[2]) < 24))) bad.push(`${t.it.id} ${w.kind} wire ends in the air at ${spot(w.end)}${w.both ? ' and' : ' from'} ${spot(w.other)}`);
    }
    ok(!bad.length, `${bad.length}: ${bad.join(' | ')}`);
  });

const HARD = new Set(['snow', 'ice', 'blanket', 'cloth']);
const C = 0.15;
let everything = null;
// every built thing's hard surfaces in one grid of cells: whose each is, where two share one, and what stands at your waist
function crowd() {
  if (everything) return everything;
  const waist = new Map();
  const lists = [];
  const plan = planScenery(land);
  const floor = (x, z) => Math.max(height(x, z), deckAt(x, z, height), plan.deck(x, z));
  const walls = [...siteSolids(), ...plan.solids];
  const key = (x, y, z) => ((Math.floor(x / C) + 32768) * 65536 + (Math.floor(z / C) + 32768)) * 16384 + Math.floor(y / C) + 4096;
  const own = new Map();
  const names = [];
  const bad = new Map();
  const note = (what, x, z) => bad.set(what, bad.get(what) ?? [0, x, z]) && bad.get(what)[0]++;
  for (const t of things(land).filter((q) => !q.it.pit && !q.it.craft && !['towers', 'stack', 'highrise', 'storeys'].includes(q.it.id))) {
    const at = standing(tiny, t.it, height);
    const under = (a, b) => {
      const p = new tiny.Vector3(a, 0, b).applyMatrix4(at);
      return height(p.x, p.z) - p.y;
    };
    const f = createForge(tiny, 3050 + 101 * (t.n + 1), {});
    t.build(f, under);
    const id = names.push(`${t.it.id} (${Math.round(t.it.x)}, ${Math.round(t.it.z)})`) - 1;
    const m = at.elements;
    lists.push(columns(pack(f).parts, m, floor, walls));
    for (const { kind, position: p, index } of pack(f).parts) {
      if (HARD.has(kind) || kind.startsWith('glow:')) continue;
      for (let k = 0; k < index.length; k += 3) {
        const q = [0, 1, 2].map((i) => index[k + i] * 3).map((i) => [m[0] * p[i] + m[4] * p[i + 1] + m[8] * p[i + 2] + m[12], m[1] * p[i] + m[5] * p[i + 1] + m[9] * p[i + 2] + m[13], m[2] * p[i] + m[6] * p[i + 1] + m[10] * p[i + 2] + m[14]]);
        // nothing meets anything far over your head
        if (Math.min(q[0][1], q[1][1], q[2][1]) > height(q[0][0], q[0][2]) + 8) continue;
        const n = Math.max(1, Math.ceil(Math.max(...[0, 1, 2].map((c) => Math.max(q[0][c], q[1][c], q[2][c]) - Math.min(q[0][c], q[1][c], q[2][c]))) / C));
        for (let s = 0; s <= n; s++) for (let u = 0; s + u <= n; u++) {
          const [a, b, c] = [s / n, u / n, (n - s - u) / n];
          const [x, y, z] = [0, 1, 2].map((i) => q[0][i] * a + q[1][i] * b + q[2][i] * c);
          const g = height(x, z);
          if (y < g + 0.13 || y > g + 8) continue;
          const cell = key(x, y, z);
          if (own.get(cell) === id) continue;
          const up = y - floor(x, z);
          if (up > 0.45 && up < 1.2) {
            const w = Math.floor(x / C) * 65536 + Math.floor(z / C);
            if (!waist.has(w)) waist.set(w, { x, z, id, at: new Set() });
            waist.get(w).at.add(Math.floor(up / C));
          }
          const o = own.get(cell);
          if (o === undefined) own.set(cell, id);
          else if (o !== id) note(`${names[o]} and ${names[id]}`, x, z);
        }
      }
    }
  }
  return (everything = { names, bad, note, waist, lists, hit: (x, y, z) => own.get(key(x, y, z)) });
}
test('rest: what stands at your waist stops you', async () => {
  const { createWalker } = await import('../../src/world/walk.js');
  const { waist, names, lists } = crowd();
  const w = createWalker({ land, plan: { solids: siteSolids() }, trunks: bulk(lists) });
  const spots = new Map();
  for (const { x, z, id, at } of waist.values()) {
    if (at.size < 4 || !w.fits(x, z, 0.02)) continue;
    const k = `${id},${Math.round(x / 3)},${Math.round(z / 3)}`;
    const q = spots.get(k) ?? spots.set(k, [0, x, z, id]).get(k);
    q[0]++;
  }
  const list = [...spots.values()].filter(([n]) => n > 4);
  ok(!list.length, `${list.length}: ${list.map(([n, x, z, id]) => `${names[id]} at ${x.toFixed(1)},${z.toFixed(1)} ×${n}`).join(' | ')}`);
});
test('rest: nothing that stops you shuts a way in', async () => {
  const { createWalker } = await import('../../src/world/walk.js');
  const { lists } = crowd();
  const [free, held] = [null, bulk(lists)].map((trunks) => createWalker({ land, plan: { solids: siteSolids() }, trunks }));
  const lost = [];
  // where you go at each place: lifts, fires, doors, rooms
  const GO = { gate: [[15, 9.8], [0, 3.5]], lab: [[0, 8.4], [-10.6, 9.4]], chapel: [[0, 14.8]], camp: [[0.2, 4], [-5, 0], [-14.2, 8.4], [12, -10]], crash: [[3, 6]], tarn: [[2, 1], [1, 6]], row: [[2.6, 2]], stacks: [[0, -12.2], [4, -6]] };
  for (const s of SITES) {
    // everywhere you get to on foot from outside, in 0.3 m steps, or finer through the doorways of the camp's open cabins
    const D = s.id === 'camp' ? 0.2 : 0.3;
    const n = Math.ceil((s.r + 8) / D);
    const at = (i, j) => (j + n) * (2 * n + 1) + i + n;
    const flood = (w) => {
      const seen = new Uint8Array((2 * n + 1) ** 2);
      const open = (i, j) => w.fits(s.x + i * D, s.z + j * D, 0.3);
      const queue = [];
      for (let i = -n; i <= n; i += 4) for (const [a, b] of [[i, -n], [i, n], [-n, i], [n, i]]) if (!seen[at(a, b)] && open(a, b)) (seen[at(a, b)] = 1), queue.push([a, b]);
      for (let q = 0; q < queue.length; q++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [i, j] = [queue[q][0] + a, queue[q][1] + b];
        if (Math.abs(i) > n || Math.abs(j) > n || seen[at(i, j)] || !open(i, j)) continue;
        seen[at(i, j)] = 1;
        queue.push([i, j]);
      }
      return seen;
    };
    const [a, b] = [flood(free), flood(held)];
    for (const [x, z] of GO[s.id]) {
      const near = (map) => [0, 1, -1, 2, -2].some((p) => [0, 1, -1, 2, -2].some((q) => map[at(Math.round((x * Math.cos(s.yaw) + z * Math.sin(s.yaw)) / D) + p, Math.round((z * Math.cos(s.yaw) - x * Math.sin(s.yaw)) / D) + q)]));
      if (!near(a) || !near(b)) lost.push(`${s.id} ${x},${z}${near(a) ? '' : ' was shut before'}`);
    }
    // places you could stand but can no longer get to
    const cut = [];
    for (let k = 0; k < a.length; k++) if (a[k] && !b[k]) {
      const [i, j] = [(k % (2 * n + 1)) - n, Math.floor(k / (2 * n + 1)) - n];
      if (held.fits(s.x + i * D, s.z + j * D, 0.3)) cut.push([i * D, j * D]);
    }
    const [c, q] = [Math.cos(s.yaw), Math.sin(s.yaw)];
    // the rock shuts the slopes beside the gate, the scrap in the yard its corners at the lab, boulders a gap on the bank by the lake, and gravestones the gaps between them
    if (cut.length > ({ gate: 900, lab: 150, tarn: 130, chapel: 300, stacks: 90 }[s.id] ?? 6 / D ** 2)) lost.push(`${s.id} ${cut.length} round ${[0, cut.length >> 1, cut.length - 1].map((k) => cut[k]).map(([x, z]) => `${(x * c - z * q).toFixed(1)},${(x * q + z * c).toFixed(1)}`).join(' and ')}`);
  }
  ok(!lost.length, lost.join(' | '));
});
test('rest: you can run every road past all that is built', async () => {
  const { createWalker, WALK } = await import('../../src/world/walk.js');
  const { planForest } = await import('../../src/world/forest.js');
  const { lists } = crowd();
  const { planScatter } = await import('../../src/world/scatter.js');
  const [trees, rocks, built] = [planForest(land), planScatter(land), bulk(lists)];
  const plan = planScenery(land);
  const deck = (x, z) => Math.max(deckAt(x, z, height), plan.deck(x, z));
  const stuck = [];
  for (const road of land.roads) {
    const p = road.points;
    const w = createWalker({ land, plan: { solids: siteSolids() }, deck, trunks: { near: (x, z, r) => [...trees.near(x, z, r), ...rocks.near(x, z, r), ...built.near(x, z, r)] }, x: p[0][0], z: p[0][1] });
    const dt = 1 / 20;
    let [k, pose, last] = [1, w.pose, 0];
    for (let i = 0; k < p.length && i - last < 8 / dt; i++) {
      const [x, , z] = pose.pos;
      const near = (q) => Math.hypot(p[q][0] - x, p[q][1] - z);
      while (k < p.length && near(k) < (k === p.length - 1 ? 3 : 5)) (k++, (last = i));
      const [a, b] = p[Math.min(k, p.length - 1)];
      const diff = Math.atan2(-(a - x), -(b - z)) - pose.yaw;
      pose = w.step(dt, { fwd: 1, run: true, turn: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(diff), Math.cos(diff)) / (WALK.turn * dt))) });
    }
    if (k < p.length) stuck.push(`${road.to} at ${pose.pos[0].toFixed(1)},${pose.pos[2].toFixed(1)}`);
  }
  ok(!stuck.length, stuck.join(' | '));
});
test('rest: no two things stand inside each other, and no tree or boulder in them', async () => {
  const { planForest } = await import('../../src/world/forest.js');
  const { planScatter, KINDS } = await import('../../src/world/scatter.js');
  const [forest, scatter] = [planForest(land), planScatter(land)];
  const { names, bad, note, hit } = crowd();
  const D = forest.data;
  for (let i = 0; i < D.length; i += 6) for (const up of [0.6, 1, 1.4, 1.8, 2.4]) {
    const o = hit(D[i], D[i + 1] + 0.3 + up, D[i + 2]);
    if (o !== undefined) note(`a tree and ${names[o]}`, D[i], D[i + 2]);
  }
  // a power pole in nothing else; its wires do end on the houses, down to the meter by the door
  for (const p of planScenery(land).items.filter((q) => q.id === 'line')) for (const up of [0.6, 1, 1.4, 1.8, 2.4]) {
    const o = hit(p.x, height(p.x, p.z) + up, p.z);
    if (o !== undefined && !names[o].startsWith('line ')) note('a power pole and ' + names[o], p.x, p.z);
  }
  const R = scatter.data;
  for (let i = 0; i < R.length; i += 7) {
    if (!['crag', 'ledge', 'stump', 'fallen', 'stub'].includes(KINDS[R[i + 5]])) continue;
    const s = R[i + 4];
    for (const [a, b] of [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) for (const up of [0.15, 0.35]) {
      const o = hit(R[i] + a * s, R[i + 1] + up * s, R[i + 2] + b * s);
      if (o !== undefined) note(`${KINDS[R[i + 5]]} and ${names[o]}`, R[i], R[i + 2]);
    }
  }
  // the monolith's cables do run into the bunker, gravestones lean on the chapel, the yard is one in two halves, and its fence ends at the wicket's pillars, its wall at the car park's corner, a bumper rests on a kerb;
  // strings of bulbs hook on across the street, the Stacks' fence runs up to a limb, the park is one in three parts, steps stand in the pavement, and rocks lean on the gate's cliff
  const list = [...bad].filter(([a, [n]]) => n > (/^(chapel|graves) .* and carpark /.test(a) ? 400 : /^quarter .* and quarter /.test(a) ? 100 : /^quarter .* and queue /.test(a) ? 20 : /^crag and gate /.test(a) ? 30 : /^stacks .* and tentacles /.test(a) ? 450 : /^park .* and park |^quarter .* and pavement |^tentacles .* and pavement /.test(a) ? 300 : 2) && !/^line | and line /.test(a) && !/^stacks .* and spire |^spire .* and tentacles |^(chapel|graves) .* and graves /.test(a));
  ok(!list.length, `${list.length}: ${list.map(([a, [n, x, z]]) => `${a} at ${Math.round(x)},${Math.round(z)} ×${n}`).join(' | ')}`);
});
