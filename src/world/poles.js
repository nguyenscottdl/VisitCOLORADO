// Marker poles along the roads: weathered posts with a red top
import { SITES } from './sites.js';
import { createForge, STATES } from './forge.js';
import { dab, drift } from './works.js';

const EVERY = 40;
const OFF = 7.5;
const CLEAR = 6;

// where each pole stands: [x, y, z, lean, dir], every 40 m along each road, side to side, clear of places, the lake and other roads
export function planPoles(land) {
  const roads = land.roads ?? [];
  const pads = [...SITES.map((s) => ({ x: s.x, z: s.z, r: s.r + 4 })), { x: 0, z: 0, r: 28 }];
  const lake = land.lake;
  const near = (x, z) => roads.some((r) => r.points.some(([px, pz]) => Math.hypot(px - x, pz - z) < CLEAR));
  const poles = [];
  let n = 0;
  for (const road of roads) {
    const p = road.points;
    let walked = 0;
    let next = 30;
    for (let i = 1; i < p.length - 1; i++) {
      walked += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (walked < next) continue;
      next += EVERY;
      const dx = p[i + 1][0] - p[i - 1][0];
      const dz = p[i + 1][1] - p[i - 1][1];
      const l = Math.hypot(dx, dz) || 1;
      const side = n++ % 2 ? 1 : -1;
      const x = p[i][0] - (dz / l) * OFF * side;
      const z = p[i][1] + (dx / l) * OFF * side;
      if (pads.some((s) => Math.hypot(x - s.x, z - s.z) < s.r)) continue;
      if (lake && Math.hypot(x - lake.x, z - lake.z) < lake.r + 4) continue;
      if (near(x, z)) continue;
      const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
      const r = h - Math.floor(h);
      poles.push([x, land.height(x, z) - 0.3, z, 0.02 + 0.05 * r, r * 6.28]);
    }
  }
  return poles;
}

// one marker pole: a squared weathered post, its head banded red, with a tin reflector and a cap of snow
function marker(f, state) {
  const { r, jit } = f;
  const S = STATES[state];
  const h = { normal: 2.7, snowed: 2.7, crooked: 2.7, destroyed: 1.25 }[state];
  f.within([0, state === 'snowed' ? -0.5 : 0, 0], [S.lean * 0.9, 0, S.lean * 0.6], () => {
    f.plank('wood', [0, -0.2, 0], [0, h, 0], 0.11, 0.1, { n: [0, 0, 1], bevel: 0.014, snapB: state === 'destroyed' ? 0.5 : 0, bow: state === 'crooked' ? 0.05 : 0.01, seg: 4 });
    if (state !== 'destroyed') {
      f.plank('red', [0, h - 0.62, 0], [0, h - 0.24, 0], 0.122, 0.112, { n: [0, 0, 1], bevel: 0.01 });
      f.plank('paint', [0, h - 0.2, 0], [0, h - 0.1, 0], 0.122, 0.112, { n: [0, 0, 1], bevel: 0.01 });
      for (const k of [0, 1]) f.within([0, h - 0.82, 0], [0, k * Math.PI, 0], () => f.tube('steel', [[0, 0, 0.05], [0, 0, 0.066]], 0.042, 10));
    } else {
      f.plank('red', [0.35, 0.06, 0.2], [1.25, 0.1, 0.62], 0.11, 0.1, { snapA: 0.5, bevel: 0.012 });
      f.mantle([0.8, 0.13, 0.42], 0.8, 0.1, 0.05, [0, -0.44, 0], { nu: 6, nv: 4 });
    }
    dab(f, [0, h, 0], 0.14, 0.13, 0.05 + 0.05 * S.snow);
    // a turn of wire where a sign once hung
    if (r() < 0.6) f.tube('iron', Array.from({ length: 11 }, (_, i) => [0.075 * Math.cos(i * 1.2), 1.1 + i * 0.012, 0.075 * Math.sin(i * 1.2)]), 0.006, 4, { cap: false });
  });
  drift(f, [jit(0.05), -0.02, jit(0.05)], 0.95, 0.85, 0.12 + 0.12 * S.snow, jit(2));
}

// the poles, instanced by state and by what they are made of; stuff gives the materials
// how far a post shows, and how far you go before they are picked again
const [SHOWN, AGAIN] = [200, 10];
export function createPoles(THREE, land, { stuff, seed = 3050 }) {
  const poles = planPoles(land);
  const group = new THREE.Group();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const at = new THREE.Vector3();
  const names = ['normal', 'crooked', 'snowed', 'destroyed'];
  // mostly sound ones, a few of each other kind
  const of = (i) => [0, 1, 0, 2, 0, 1, 2, 3][(i * 5) % 8];
  const kinds = new Set();
  const rows = [];
  const states = names.map((state, k) => {
    const mine = poles.filter((_, i) => of(i) === k);
    const f = createForge(THREE, seed + 7 * k);
    marker(f, state);
    for (const { kind, geometry } of f.build()) {
      kinds.add(kind);
      const mesh = new THREE.InstancedMesh(geometry, stuff.mats[kind], Math.max(1, mine.length));
      mesh.castShadow = mesh.receiveShadow = true;
      rows.push({ mesh, mine });
      group.add(mesh);
    }
    return mine.length;
  });
  let last = [Infinity, Infinity];
  return {
    group,
    // stands up the posts near you
    update([x, , z]) {
      if (Math.hypot(x - last[0], z - last[1]) < AGAIN) return;
      last = [x, z];
      for (const { mesh, mine } of rows) {
        let n = 0;
        for (const [a, y, b, lean, dir] of mine) if (Math.hypot(a - x, b - z) < SHOWN) mesh.setMatrixAt(n++, m4.compose(at.set(a, y + 0.27, b), q.setFromAxisAngle(axis.set(Math.cos(dir), 0, Math.sin(dir)), lean), one));
        mesh.count = n;
        mesh.visible = n > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (n) mesh.computeBoundingSphere();
      }
    },
    count: poles.length,
    states,
    kinds: [...kinds],
    dispose() {
      for (const m of group.children) (m.geometry.dispose(), m.dispose());
    },
  };
}
