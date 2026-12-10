/* Walk mode: trees, shrubs, grass, flowers, boulders and snow patches.

   Placed from biome.js on jittered grids around the walker (one candidate a
   cell, kept in a cache so walking only evaluates the new edge), and drawn
   as instanced low-poly shapes. Every material writes a land-cover class, so
   the walk pass draws trees with the site's tree glyphs, grass with meadow
   glyphs, snow with snow glyphs and boulders with the density ramp.

   The shapes follow the real trees of the range:
   - Engelmann spruce / subalpine fir: a narrow spire of drooping, ragged
     tiers, dark inside and lighter at the tips (a simpler three-tier shape
     past 140 m, where a tree is a few cells tall);
   - ponderosa pine: a tall orange-brown trunk under a few open clumps;
   - aspen: a white trunk with dark marks, a narrow crown of leaf clumps
     (gold in autumn), bare grey branches in winter;
   - snags: dead grey trunks, now and then near the tree line;
   - krummholz and willow: low, wind-cropped clumps;
   - grass: tufts of curved blades, darker at the root, paler at the tips.

   Everything moves in the wind and takes snow and rain (shading.js), and
   every tree and big boulder paints its shadow, cast away from the sun or the
   moon, into a map the ground, the grass and the path read. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { biome, hash2, CLS } from './biome.js';
import { lin } from './materials.js';
import { surfaced, U } from './shading.js';

const P = (v) => Math.pow(v, 2.2); // sRGB multiplier → linear
const BARK = [0.3, 0.22, 0.16]; // spruce
const PONDEROSA = [0.6, 0.36, 0.22]; // orange plates
const ASPEN = [0.88, 0.88, 0.82];
const SNAG = [0.6, 0.58, 0.54];
const FOLIAGE = [0.9, 0.93, 0.9]; // crowns: one even tone, tinted per tree by its instance colour

/** Non-indexed, coloured (sRGB multipliers per vertex), and aRaw = 1 where the colour is its own. */
function finish(geo, colorFn, raw = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = colorFn(p.getX(i), p.getY(i), p.getZ(i), i);
    c[i * 3] = P(k[0]);
    c[i * 3 + 1] = P(k[1]);
    c[i * 3 + 2] = P(k[2]);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setAttribute('aRaw', new THREE.BufferAttribute(new Float32Array(p.count).fill(raw), 1));
  return g;
}
const solid = (rgb) => () => rgb;
const fr = (a) => a - Math.floor(a);
const rnd = (i, k) => fr(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);

/** Push the rim of a shape in and out (ragged branch tips). */
function ragged(g, amt, seed, below = 0) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > below) continue;
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const j = 1 + amt * Math.sin(a * 3 + seed * 1.9) * Math.cos(a * 5 + seed);
    p.setX(i, p.getX(i) * j);
    p.setZ(i, p.getZ(i) * j);
    p.setY(i, p.getY(i) - 0.14 * Math.abs(j));
  }
  return g;
}

/** Lumpy rock: an icosahedron pushed in and out. */
function rock(seed) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 0.82 + 0.3 * fr(Math.sin(x * 4.1 + y * 7.3 + z * 3.7 + seed) * 4375.85);
    p.setXYZ(i, x * k, y * k * (y < 0 ? 0.6 : 1), z * k);
  }
  g.computeVertexNormals();
  return g;
}

function shapes() {
  // spruce / fir: a narrow spire of drooping tiers
  const spruce = [finish(new THREE.CylinderGeometry(0.08, 0.17, 2.4, 6, 1, true).translate(0, 1.0, 0), solid(BARK), 1)];
  const TIERS = 7;
  for (let k = 0; k < TIERS; k++) {
    const t = k / (TIERS - 1);
    const r = 1.45 * (1 - t) ** 0.95 + 0.2;
    const h = 1.35 - 0.45 * t;
    const y = 0.75 + t * 4.7 + h / 2;
    const g = ragged(new THREE.ConeGeometry(r, h, 9, 1, true).rotateY(k * 0.7), 0.16, k, 0);
    g.translate(0, y, 0);
    // one even tone for the whole crown (the tree's own colour comes from its instance)
    spruce.push(finish(g, solid(FOLIAGE)));
  }
  spruce.push(finish(new THREE.ConeGeometry(0.13, 1.0, 5, 1, true).translate(0, 6.6, 0), solid(FOLIAGE)));
  const coniferNear = mergeGeometries(spruce);

  const coniferFar = mergeGeometries([
    finish(new THREE.CylinderGeometry(0.1, 0.16, 1.6, 5, 1, true).translate(0, 0.6, 0), solid(BARK), 1),
    finish(new THREE.ConeGeometry(1.3, 2.6, 7).translate(0, 2.4, 0), solid(FOLIAGE)),
    finish(new THREE.ConeGeometry(1.0, 2.3, 7).translate(0, 3.7, 0), solid(FOLIAGE)),
    finish(new THREE.ConeGeometry(0.66, 2.0, 7).translate(0, 4.9, 0), solid(FOLIAGE)),
  ]);

  // ponderosa: a tall bare trunk and a few open clumps of needles at the top
  const pineParts = [finish(new THREE.CylinderGeometry(0.12, 0.22, 4.6, 6, 1, true).translate(0, 2.1, 0), solid(PONDEROSA), 1)];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4;
    const y = 4.3 + (i % 3) * 0.75 + rnd(i, 1) * 0.3;
    const d = i === 5 ? 0 : 0.55 + rnd(i, 2) * 0.45;
    const s = 0.62 + rnd(i, 3) * 0.35;
    const g = new THREE.IcosahedronGeometry(1, 0).scale(s * 1.15, s * 0.72, s * 1.15).translate(Math.cos(a) * d, i === 5 ? 6.5 : y, Math.sin(a) * d);
    pineParts.push(finish(g, solid(FOLIAGE)));
  }
  // a couple of bare lower branches
  for (let i = 0; i < 2; i++) {
    const g = new THREE.CylinderGeometry(0.02, 0.04, 1.1, 3, 1, true).rotateZ(1.1).rotateY(i * 2.6 + 0.4).translate(0, 3.2 + i * 0.5, 0);
    pineParts.push(finish(g, solid([0.4, 0.3, 0.22]), 1));
  }
  const pine = mergeGeometries(pineParts);

  // aspen: white bark with dark marks (darker at the foot)
  const trunk = new THREE.CylinderGeometry(0.07, 0.12, 5.4, 6, 9, true).translate(0, 2.55, 0);
  const aspenTrunk = finish(trunk, (x, y, z) => {
    const ring = Math.floor(y * 2.2);
    const a = Math.floor((Math.atan2(z, x) + Math.PI) * 1.2);
    const mark = rnd(ring, a) > 0.78 || y < 0.35;
    const v = mark ? 0.32 : 1 - 0.08 * rnd(ring, a + 9);
    return [ASPEN[0] * v, ASPEN[1] * v, ASPEN[2] * v];
  }, 1);
  const crown = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 2.1;
    const d = i === 4 ? 0 : 0.35 + rnd(i, 7) * 0.3;
    const y = 3.6 + i * 0.62;
    const s = 0.85 - i * 0.08;
    const g = new THREE.IcosahedronGeometry(1, 0).scale(s, s * 1.25, s).translate(Math.cos(a) * d, y, Math.sin(a) * d);
    crown.push(finish(g, solid(FOLIAGE)));
  }
  const aspenCrown = mergeGeometries(crown);
  // winter: bare grey branches reaching up
  const bare = [];
  for (let i = 0; i < 7; i++) {
    const len = 1.1 + rnd(i, 13) * 0.8;
    const g = new THREE.CylinderGeometry(0.012, 0.03, len, 3, 1, true)
      .translate(0, len / 2, 0)
      .rotateZ(0.45 + rnd(i, 14) * 0.4)
      .rotateY(i * 2.3)
      .translate(0, 3.3 + i * 0.36, 0);
    bare.push(finish(g, solid([0.62, 0.6, 0.57]), 1));
  }
  const aspenBare = mergeGeometries(bare);

  // a snag: a dead grey trunk with a few broken stubs
  const snagParts = [finish(new THREE.CylinderGeometry(0.05, 0.16, 5.6, 5, 1, true).translate(0, 2.6, 0), solid(SNAG), 1)];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.CylinderGeometry(0.015, 0.035, 0.7, 3, 1, true).translate(0, 0.35, 0).rotateZ(1.25).rotateY(i * 1.9).translate(0, 2.2 + i * 0.8, 0);
    snagParts.push(finish(g, solid([0.52, 0.5, 0.47]), 1));
  }
  const snag = mergeGeometries(snagParts);

  // krummholz / willow: low, lumpy, wind-cropped
  const shrubParts = [];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2;
    const g = new THREE.IcosahedronGeometry(1, 0).scale(0.9 - i * 0.15, 0.55 - i * 0.08, 0.8 - i * 0.12).translate(Math.cos(a) * 0.45 * i, 0.26 + i * 0.05, Math.sin(a) * 0.4 * i);
    shrubParts.push(finish(g, solid(FOLIAGE)));
  }
  const shrub = mergeGeometries(shrubParts);

  // grass: curved blades, dark at the root, light and warmer at the tip
  const pos = [];
  const col = [];
  const BL = 7;
  for (let b = 0; b < BL; b++) {
    const a = (b / BL) * Math.PI * 2 + rnd(b, 21) * 0.6;
    const h = 0.26 + 0.24 * rnd(b, 22);
    const lean = 0.06 + 0.12 * rnd(b, 23);
    const w = 0.032 + 0.016 * rnd(b, 24);
    const ox = Math.cos(a) * 0.07;
    const oz = Math.sin(a) * 0.07;
    const dx = Math.cos(a) * lean;
    const dz = Math.sin(a) * lean;
    const px = -Math.sin(a) * w;
    const pz = Math.cos(a) * w;
    const r0 = [ox - px, 0, oz - pz];
    const r1 = [ox + px, 0, oz + pz];
    const m0 = [ox + dx * 0.35 - px * 0.7, h * 0.55, oz + dz * 0.35 - pz * 0.7];
    const m1 = [ox + dx * 0.35 + px * 0.7, h * 0.55, oz + dz * 0.35 + pz * 0.7];
    const tip = [ox + dx, h, oz + dz];
    const C0 = [0.5, 0.55, 0.5];
    const C1 = [0.85, 0.88, 0.8];
    const C2 = [1.12, 1.1, 0.86];
    const tris = [
      [r0, C0, r1, C0, m1, C1],
      [r0, C0, m1, C1, m0, C1],
      [m0, C1, m1, C1, tip, C2],
    ];
    for (const [A, ca, Bv, cb, Cv, cc] of tris) {
      // both windings, front-side only: a double-sided material would light the back from below
      pos.push(...A, ...Bv, ...Cv, ...Bv, ...A, ...Cv);
      col.push(...ca, ...cb, ...cc, ...cb, ...ca, ...cc);
    }
  }
  const grass = new THREE.BufferGeometry();
  grass.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  grass.setAttribute('color', new THREE.Float32BufferAttribute(col.map(P), 3));
  // blades face every way: an upward normal lights them like the ground
  grass.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));

  // flowers: a small clump of heads at different heights
  const fl = [];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    fl.push(finish(new THREE.IcosahedronGeometry(0.06, 0).scale(1, 0.8, 1).translate(Math.cos(a) * 0.07, 0.2 + i * 0.07, Math.sin(a) * 0.07), solid([1, 1, 1])));
  }
  const flower = mergeGeometries(fl);
  const boulder = finish(rock(3.1), (x, y) => {
    const v = 0.82 + 0.22 * fr(Math.sin(x * 9.1 + y * 5.3) * 437.5) + (y > 0.5 ? 0.06 : 0);
    return [v, v, v * 0.98];
  });
  const patch = snowPatch();
  return { coniferNear, conifer: coniferFar, pine, aspenTrunk, aspenCrown, aspenBare, snag, shrub, grass, flower, boulder, patch };
}

/**
 * Snow lying late on a north slope: not a disc but a ragged, lobed snowfield
 * with tongues reaching down the fall line (+z; put() turns +z downhill),
 * where the snow lingers longest in the little gullies, and a few scraps
 * melted loose around it. White in the middle, a thin grey-blue rim where it
 * is wet and shallow, which the walk pass draws with sparser snow glyphs.
 */
function snowPatch() {
  const pos = [];
  const cols = [];
  const IN = [1, 1, 1];
  const MID = [0.94, 0.96, 0.98];
  const RIM = [0.78, 0.82, 0.88];
  const TAU = Math.PI * 2;
  const down = Math.PI / 2; // +z: the angle down the slope
  const bump = (a, at, amt, wid) => {
    let d = Math.abs(a - at) % TAU;
    if (d > Math.PI) d = TAU - d;
    return amt * Math.exp(-((d / wid) ** 2));
  };
  // the outline: lobes all round, two tongues downhill, the top edge pulled in a little
  const R = (a) =>
    1 +
    0.2 * Math.sin(2 * a + 0.9) +
    0.13 * Math.sin(3 * a + 2.4) +
    0.08 * Math.sin(5 * a + 0.3) +
    0.05 * Math.sin(9 * a + 1.1) +
    bump(a, down + 0.3, 1.25, 0.2) +
    bump(a, down - 0.45, 0.65, 0.15) -
    bump(a, -down, 0.18, 0.7);
  const tri = (a, ca, b, cb, c, cc) => {
    pos.push(...a, ...b, ...c);
    cols.push(ca, cb, cc);
  };
  const N = 44;
  for (let k = 0; k < N; k++) {
    const a0 = (k / N) * TAU;
    const a1 = ((k + 1) / N) * TAU;
    const r0 = R(a0);
    const r1 = R(a1);
    const o0 = [Math.cos(a0) * r0, 0, Math.sin(a0) * r0];
    const o1 = [Math.cos(a1) * r1, 0, Math.sin(a1) * r1];
    const i0 = [o0[0] * 0.62, 0, o0[2] * 0.62];
    const i1 = [o1[0] * 0.62, 0, o1[2] * 0.62];
    tri([0, 0, 0], IN, i0, MID, i1, MID);
    tri(i0, MID, o0, RIM, o1, RIM);
    tri(i0, MID, o1, RIM, i1, MID);
  }
  // scraps melted loose: small, ragged, just outside the edge (none on the tongues)
  for (const [a, gap, r, seed] of [
    [0.15, 0.3, 0.2, 1],
    [2.55, 0.22, 0.15, 2],
    [3.3, 0.45, 0.1, 3],
    [4.35, 0.28, 0.17, 4],
    [5.5, 0.38, 0.12, 5],
    [1.25, 0.25, 0.09, 6],
  ]) {
    const d = R(a) + gap + r;
    const cx = Math.cos(a) * d;
    const cz = Math.sin(a) * d;
    const n = 8;
    for (let k = 0; k < n; k++) {
      const b0 = (k / n) * TAU;
      const b1 = ((k + 1) / n) * TAU;
      const s0 = r * (1 + 0.3 * Math.sin(3 * b0 + seed));
      const s1 = r * (1 + 0.3 * Math.sin(3 * b1 + seed));
      tri([cx, 0, cz], MID, [cx + Math.cos(b0) * s0, 0, cz + Math.sin(b0) * s0 * 1.4], RIM, [cx + Math.cos(b1) * s1, 0, cz + Math.sin(b1) * s1 * 1.4], RIM);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.translate(0, 0.06, 0);
  return finish(g, (x, y, z, i) => cols[i]);
}

/* kind -> [geometry, class, grid layer, shading options, double-sided] */
// flat: a crown is lit as one piece (no light and dark tiers), frosted evenly in snow
const TREE = { wind: 1, cover: 0.85, raw: true, canopy: 0, flat: true };
const KINDS = {
  coniferNear: ['coniferNear', CLS.FOREST, 'near', TREE, true],
  conifer: ['conifer', CLS.FOREST, 'tree', TREE, false],
  pine: ['pine', CLS.FOREST, 'tree', TREE, false],
  aspenTrunk: ['aspenTrunk', CLS.FOREST, 'tree', TREE, false],
  aspenCrown: ['aspenCrown', CLS.FOREST, 'tree', TREE, false],
  aspenBare: ['aspenBare', CLS.FOREST, 'tree', TREE, false],
  snag: ['snag', CLS.FOREST, 'tree', TREE, false],
  shrub: ['shrub', CLS.FOREST, 'tree', { wind: 1, cover: 0.9, canopy: 0.6, flat: true }, false],
  grass: ['grass', CLS.GRASS, 'grass', { wind: 2, cover: 1, canopy: 1, coverCls: true, flatten: true }, false],
  flower: ['flower', CLS.FLOWER, 'grass', { wind: 2, cover: 1, canopy: 1, coverCls: true, flatten: true }, false],
  boulder: ['boulder', CLS.ROCK, 'rock', { cover: 0.9, canopy: 0.5 }, false],
  patch: ['patch', CLS.SNOW, 'rock', { cover: 0, canopy: 0.8 }, true],
};

/**
 * @param {{scene: THREE.Scene, ground: any, env: any, small: boolean,
 *          blocked?: (x: number, z: number, layer: string) => boolean}} o
 */
export function createFlora(o) {
  const { scene, ground } = o;
  let env = o.env;
  const R = {
    tree: o.small ? 340 : 540,
    near: o.small ? 100 : 140, // detailed spruce inside this
    rock: o.small ? 260 : 380,
    grass: o.small ? 36 : 54,
  };
  const CELL = { tree: 8, near: 8, rock: 11, grass: 1.25 };
  const cap = (layer) => Math.ceil((Math.PI * R[layer] * R[layer]) / (CELL[layer] * CELL[layer]) * 1.05);
  const geos = shapes();
  const meshes = {};
  for (const [kind, [g, cls, layer, sh, two]] of Object.entries(KINDS)) {
    const mat = surfaced(new THREE.MeshLambertMaterial({ vertexColors: true, side: two ? THREE.DoubleSide : THREE.FrontSide }), cls, { ...sh, key: kind });
    const m = new THREE.InstancedMesh(geos[g], mat, cap(layer));
    m.count = 0;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color(1, 1, 1)); // allocates instanceColor
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(m);
    meshes[kind] = m;
  }

  const caches = { tree: new Map(), rock: new Map(), grass: new Map() };
  const B = {};
  const G = { h: 0, nx: 0, ny: 1, nz: 0 };
  const key = (i, j) => (i + 200000) * 400003 + (j + 200000);
  const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];

  /** One candidate per cell: what stands there, or null. */
  function evaluate(layer, i, j) {
    const cs = CELL[layer];
    const h1 = hash2(i * 3 + 1, j * 7 + 2);
    const h2 = hash2(i * 5 + 3, j * 11 + 5);
    const h3 = hash2(i * 13 + 7, j * 3 + 11);
    const h4 = hash2(i * 17 + 9, j * 19 + 13);
    const x = (i + 0.1 + 0.8 * h1) * cs;
    const z = (j + 0.1 + 0.8 * h2) * cs;
    if (o.blocked?.(x, z, layer)) return null;
    ground.ground(x, z, G);
    biome(G.h, G.nx, G.ny, G.nz, x, z, env, B);
    const rot = h4 * Math.PI * 2;
    if (layer === 'tree') {
      const choices = [
        ['conifer', B.conifer * 0.92],
        ['aspen', B.aspenTree * 0.9],
        ['pine', B.pine],
        ['shrub', B.krumm + B.willow],
      ];
      let r = h3;
      for (const [t, p] of choices) {
        if (r < p) {
          const v = 0.86 + 0.28 * hash2(i * 23 + 1, j * 29 + 3);
          if (t === 'conifer') {
            // now and then a snag, more of them up by the tree line
            if (hash2(i * 31 + 5, j * 37 + 7) < 0.025 + 0.05 * Math.max(0, 1 - (B.T - G.h) / 300)) {
              return { t: 'snag', x, y: G.h - 0.2, z, s: 0.9 + 1.2 * h1, w: 1, rot, v };
            }
            // shorter and narrower near the tree line, taller in the sheltered forest below
            const k = 0.55 + 0.45 * Math.min(1, (B.T - G.h) / 400 + 0.3);
            const s = (1.1 + 1.5 * h1) * k;
            return { t, x, y: G.h - 0.3, z, s, w: s * (0.7 + 0.35 * h2) * (0.8 + 0.2 * k), rot, v };
          }
          if (t === 'pine') return { t, x, y: G.h - 0.3, z, s: 1.4 + 1.2 * h1, w: 1.2 + 0.8 * h2, rot, v };
          if (t === 'aspen') return { t, x, y: G.h - 0.2, z, s: 1.6 + 1.4 * h1, w: 1.1 + 0.6 * h2, rot, v, c: hash2(i, j) };
          const willow = B.willow > B.krumm;
          return { t: 'shrub', x, y: G.h - 0.1, z, s: (willow ? 1.1 : 0.7) + 0.7 * h1, w: (willow ? 1.4 : 1) + 0.8 * h2, rot, v, willow };
        }
        r -= p;
      }
      return null;
    }
    if (layer === 'rock') {
      if (h3 < B.boulder * 0.5) {
        const s = 0.35 + 1.7 * h1 * h1 * (0.4 + B.rW);
        return { t: 'boulder', x, y: G.h - s * 0.3, z, s: s * 0.8, w: s * (0.8 + 0.6 * h2), rot, v: 0.8 + 0.4 * hash2(i + 7, j - 3), tilt: h2 };
      }
      // w: half its width; s: half its length down the slope (longer on steeper ground)
      if (h3 > 1 - B.patch * 0.6) {
        const w = 1.1 + 3.2 * h2;
        return { t: 'patch', x, y: G.h, z, s: w * (1.1 + 1.1 * h1) * (0.85 + 0.6 * (1 - G.ny)), w, rot, nx: G.nx, ny: G.ny, nz: G.nz };
      }
      return null;
    }
    // grass layer
    if (h3 < B.flower * 0.5 && env.flowers.length) return { t: 'flower', x, y: G.h, z, s: 0.8 + 0.6 * h1, w: 0.8 + 0.5 * h1, rot, c: pick(env.flowers, h2) };
    if (h3 < B.grass * 0.9) {
      const tundra = G.h > B.T + 40;
      return { t: 'grass', x, y: G.h - 0.03, z, s: (tundra ? 0.5 : 0.75) + 0.75 * h1, w: 0.85 + 0.6 * h2, rot, v: 0.8 + 0.4 * h2, tundra };
    }
    return null;
  }

  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const qy = new THREE.Quaternion();
  const eul = new THREE.Euler();
  const up = new THREE.Vector3(0, 1, 0);
  const nrm = new THREE.Vector3();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const col = new THREE.Color();
  const tmp = [0, 0, 0];

  function colourOf(kind, it) {
    switch (kind) {
      case 'conifer':
      case 'coniferNear':
        return lin(env.conifer, tmp).map((c) => c * it.v);
      case 'pine':
        return lin(env.conifer, tmp).map((c, k) => c * it.v * [1.08, 1.04, 0.9][k]);
      case 'shrub':
        return lin(it.willow ? env.willow : env.conifer, tmp).map((c) => c * it.v * (it.willow ? 1 : 0.85));
      case 'aspenCrown':
        return lin(env.aspen[Math.floor(it.c * env.aspen.length) % env.aspen.length], tmp).map((c) => c * it.v);
      case 'grass':
        return lin(it.tundra ? env.tundra : env.meadow, tmp).map((c) => c * it.v * 0.85);
      case 'flower':
        return lin(it.c, tmp);
      case 'boulder':
        return lin(env.rock, tmp).map((c) => c * it.v);
      case 'patch':
        return lin([0.97, 0.98, 0.99], tmp);
      default: // trunks, bare branches and snags keep their own colour
        return [1, 1, 1];
    }
  }

  function put(kind, it, sy = it.s, sxz = it.w) {
    const m = meshes[kind];
    if (m.count >= m.instanceMatrix.count) return;
    qy.setFromAxisAngle(up, it.rot);
    if (kind === 'patch') {
      // its tongues (+z) down the fall line, give or take, then laid on the slope;
      // mirrored now and then (the material is two-sided)
      const flat = Math.hypot(it.nx, it.nz) < 0.05;
      qy.setFromAxisAngle(up, flat ? it.rot : Math.atan2(it.nx, it.nz) + (it.rot % 1 - 0.5) * 0.6);
      nrm.set(it.nx, it.ny, it.nz);
      q.setFromUnitVectors(up, nrm).multiply(qy);
      p.set(it.x, it.y, it.z);
      sc.set(it.rot % 2 < 1 ? it.w : -it.w, 1, it.s);
      mtx.compose(p, q, sc);
      m.setMatrixAt(m.count, mtx);
      const c = colourOf(kind, it);
      col.setRGB(c[0], c[1], c[2]);
      m.setColorAt(m.count, col);
      m.count++;
      return;
    } else if (kind === 'boulder') {
      q.setFromEuler(eul.set(it.tilt * 0.8, it.rot, it.tilt * 0.5));
    } else q.copy(qy);
    p.set(it.x, it.y, it.z);
    sc.set(sxz, sy, sxz);
    mtx.compose(p, q, sc);
    m.setMatrixAt(m.count, mtx);
    const c = colourOf(kind, it);
    col.setRGB(c[0], c[1], c[2]);
    m.setColorAt(m.count, col);
    m.count++;
  }

  /* ---------- tree shadows: painted into a map the ground reads ---------- */
  const SH = o.small ? 300 : 420; // metres across
  const shCv = document.createElement('canvas');
  shCv.width = 512;
  shCv.height = 512;
  const shCtx = shCv.getContext('2d');
  const shTex = new THREE.CanvasTexture(shCv);
  shTex.flipY = false;
  shTex.generateMipmaps = false;
  shTex.minFilter = THREE.LinearFilter;
  shTex.magFilter = THREE.LinearFilter;
  U.uCanopy.value = shTex;
  let light = { x: 0.4, y: 0.6, z: 0.3, k: 0.55 };

  /** Height and crown radius of what stands at a cache entry (metres). */
  function sizeOf(it) {
    switch (it.t) {
      case 'conifer':
        return [it.s * 6.6, it.w * 1.25];
      case 'pine':
        return [it.s * 6.8, it.w * 1.3];
      case 'aspen':
        return [it.s * 6.4, it.w * 0.95];
      case 'snag':
        return [it.s * 5.6, 0.35];
      case 'shrub':
        return [it.s * 0.8, it.w * 0.9];
      case 'boulder':
        return [it.s * 1.2, it.w * 0.9];
      default:
        return [0, 0];
    }
  }

  function paintShadows(px, pz) {
    const S = SH;
    const x0 = px - S / 2;
    const z0 = pz - S / 2;
    const k = 512 / S;
    shCtx.globalAlpha = 1;
    shCtx.fillStyle = '#fff';
    shCtx.fillRect(0, 0, 512, 512);
    const hl = Math.hypot(light.x, light.z) || 1e-3;
    if (light.y > 0.03) {
      const dx = -light.x / hl;
      const dz = -light.z / hl;
      const tanEl = light.y / hl;
      const ang = Math.atan2(dz, dx);
      shCtx.fillStyle = '#000';
      shCtx.globalAlpha = light.k;
      for (const layer of ['tree', 'rock']) {
        for (const it of caches[layer].values()) {
          if (!it) continue;
          if (Math.abs(it.x - px) > S / 2 + 40 || Math.abs(it.z - pz) > S / 2 + 40) continue;
          const [H, Rc] = sizeOf(it);
          if (!H) continue;
          const len = Math.min(H / tanEl, H * 5);
          // bare aspens in winter throw only thin, faint shadows
          const thin = it.t === 'aspen' && env.season === 'winter';
          const cx = (it.x + dx * len * 0.55 - x0) * k;
          const cz = (it.z + dz * len * 0.55 - z0) * k;
          shCtx.globalAlpha = light.k * (thin ? 0.35 : it.t === 'snag' ? 0.6 : 1);
          shCtx.beginPath();
          shCtx.ellipse(cx, cz, Math.max(0.6, (len * 0.5 + Rc * 0.5) * k), Math.max(0.6, Rc * k), ang, 0, Math.PI * 2);
          shCtx.fill();
        }
      }
    }
    shTex.needsUpdate = true;
    U.uCanopyBox.value.set(x0, z0, 1 / S, 1);
  }

  let cx = NaN;
  let cz = NaN;
  let shadowsDirty = true;
  // Placing a cell (biome, ground, the draw) is ~30 µs, and the whole ring is
  // ~25,000 cells: done at once after a terrain tile arrives, that froze the
  // walk for 0.7 s. So new cells are placed within a time budget a frame, the
  // rest on the frames after (pending); until a cell is placed again, what
  // stood there before the tile arrived (stale) stays.
  const BUDGET = 6; // ms of new cells a frame
  let pending = false;
  let stale = null;
  function rebuild(px, pz) {
    cx = px;
    cz = pz;
    let spent = 0; // ms placing new cells (the walk through the cached ones is not counted)
    pending = false;
    const nearR2 = R.near * R.near;
    for (const m of Object.values(meshes)) m.count = 0;
    for (const layer of ['tree', 'rock', 'grass']) {
      const cs = CELL[layer];
      const r = R[layer];
      const cache = caches[layer];
      const i0 = Math.floor((px - r) / cs);
      const i1 = Math.floor((px + r) / cs);
      const j0 = Math.floor((pz - r) / cs);
      const j1 = Math.floor((pz + r) / cs);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const dx = (i + 0.5) * cs - px;
          const dz = (j + 0.5) * cs - pz;
          const d2 = dx * dx + dz * dz;
          if (d2 > r * r) continue;
          const k = key(i, j);
          let it = cache.get(k);
          if (it === undefined) {
            if (spent < BUDGET) {
              const t0 = performance.now();
              it = evaluate(layer, i, j);
              cache.set(k, it);
              spent += performance.now() - t0;
            } else {
              pending = true;
              it = stale ? stale[layer].get(k) : null;
            }
          }
          if (!it) continue;
          if (it.t === 'aspen') {
            put('aspenTrunk', it, it.s, 1 + (it.s - 1.6) * 0.4);
            if (env.season === 'winter') put('aspenBare', it, it.s, 1 + (it.s - 1.6) * 0.3);
            else put('aspenCrown', it);
          } else if (it.t === 'conifer') put(d2 < nearR2 ? 'coniferNear' : 'conifer', it);
          else put(it.t, it);
        }
      }
      // forget cells well outside the ring
      if (cache.size > 60000) {
        for (const [k] of cache) {
          const i = Math.floor(k / 400003) - 200000;
          const j = (k % 400003) - 200000;
          if (Math.hypot((i + 0.5) * cs - px, (j + 0.5) * cs - pz) > r * 1.5) cache.delete(k);
        }
      }
    }
    for (const m of Object.values(meshes)) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (!pending) stale = null;
    paintShadows(px, pz);
    shadowsDirty = false;
  }

  return {
    radius: R.tree,
    /** Re-place around the walker after enough movement (or when forced). */
    update(px, pz, force = false) {
      const moved = Math.hypot(px - cx, pz - cz);
      if (!force && moved < 14 && !pending) {
        if (shadowsDirty && cx === cx) {
          paintShadows(cx, cz);
          shadowsDirty = false;
          return true;
        }
        return false;
      }
      rebuild(px, pz);
      return true;
    },
    /**
     * Place everything again (the heights changed), or with `box` (local
     * [x0, z0, x1, z1]) only the cells inside it. What stands now stays on
     * show until each cell is placed again (see BUDGET).
     */
    invalidate(box) {
      if (box) {
        let hit = false;
        for (const layer of ['tree', 'rock', 'grass']) {
          const cs = CELL[layer];
          const cache = caches[layer];
          for (const [k, it] of cache) {
            const x = (Math.floor(k / 400003) - 200000 + 0.5) * cs;
            const z = ((k % 400003) - 200000 + 0.5) * cs;
            if (x < box[0] - cs || x > box[2] + cs || z < box[1] - cs || z > box[3] + cs) continue;
            stale ||= { tree: new Map(), rock: new Map(), grass: new Map() };
            if (!stale[layer].has(k)) stale[layer].set(k, it);
            cache.delete(k);
            hit = true;
          }
        }
        if (hit) cx = NaN;
        return;
      }
      if (!stale) stale = { tree: caches.tree, rock: caches.rock, grass: caches.grass };
      caches.tree = new Map();
      caches.rock = new Map();
      caches.grass = new Map();
      cx = NaN;
    },
    setEnv(e) {
      env = e;
      this.invalidate();
    },
    /** Where the light comes from (unit vector towards it) and how dark its shadows are (0..1). */
    setLight(dir, k) {
      light = { x: dir.x, y: dir.y, z: dir.z, k };
      shadowsDirty = true;
    },
    /** Push a walker of radius r out of tree trunks and big boulders near x/z. */
    collide(x, z, r, out) {
      out.x = x;
      out.z = z;
      for (const layer of ['tree', 'rock']) {
        const cs = CELL[layer];
        const cache = caches[layer];
        const i0 = Math.floor((x - 3) / cs);
        const j0 = Math.floor((z - 3) / cs);
        for (let j = j0; j <= Math.floor((z + 3) / cs); j++) {
          for (let i = i0; i <= Math.floor((x + 3) / cs); i++) {
            const it = cache.get(key(i, j));
            if (!it || it.t === 'patch') continue;
            const rr = it.t === 'boulder' ? it.w * 0.8 : it.t === 'shrub' ? 0 : 0.35;
            if (it.t === 'boulder' && it.s < 0.7) continue; // step over small stones
            if (!rr) continue;
            const dx = out.x - it.x;
            const dz = out.z - it.z;
            const d = Math.hypot(dx, dz);
            const min = rr + r;
            if (d < min && d > 1e-4) {
              out.x = it.x + (dx / d) * min;
              out.z = it.z + (dz / d) * min;
            }
          }
        }
      }
      return out;
    },
    /** A tree near x/z (for a bird to sing from), or null. */
    treeNear(x, z, r, rand) {
      const cs = CELL.tree;
      for (let k = 0; k < 12; k++) {
        const a = rand() * Math.PI * 2;
        const d = 8 + rand() * r;
        const it = caches.tree.get(key(Math.floor((x + Math.cos(a) * d) / cs), Math.floor((z + Math.sin(a) * d) / cs)));
        if (it && it.t !== 'shrub' && it.t !== 'snag') return { x: it.x, y: it.y + it.s * 4, z: it.z };
      }
      return null;
    },
    /** Share of the ground within r of x/z under trees (0..1): for the checkpoint notes. */
    cover(x, z, r) {
      const cs = CELL.tree;
      let n = 0;
      let trees = 0;
      const kinds = {};
      for (let j = Math.floor((z - r) / cs); j <= Math.floor((z + r) / cs); j++) {
        for (let i = Math.floor((x - r) / cs); i <= Math.floor((x + r) / cs); i++) {
          n++;
          const it = caches.tree.get(key(i, j)) ?? evaluate('tree', i, j);
          if (!it) continue;
          trees++;
          kinds[it.t] = (kinds[it.t] || 0) + 1;
        }
      }
      return { share: n ? trees / n : 0, kinds };
    },
    dispose() {
      for (const m of Object.values(meshes)) {
        scene.remove(m);
        m.material.dispose();
        m.dispose();
      }
      for (const g of Object.values(geos)) g.dispose();
      shTex.dispose();
      if (U.uCanopy.value === shTex) U.uCanopyBox.value.w = 0;
    },
  };
}
