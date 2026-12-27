// What shows a snowed-up road's edge: steel poles holding striped arrows over it, and banded canes
import { SITES } from './sites.js';
import { createForge, STATES } from './forge.js';
import { dab, drift } from './works.js';

const EVERY = 80;
const OFF = 7.5;
// the roads kept open
const PLOUGHED = new Set(['gate', 'chapel', 'stacks', 'row']);
const CLEAR = 6;

// where each pole stands: [x, y, z, lean, which way it leans, its turn to the road], every 40 m along each road, side to side, clear of places, the lake and other roads
export function planPoles(land) {
  const roads = land.roads ?? [];
  const pads = [...SITES.map((s) => ({ x: s.x, z: s.z, r: s.r + 4 })), { x: 0, z: 0, r: 28 }];
  const lake = land.lake;
  const near = (x, z) => roads.some((r) => r.points.some(([px, pz]) => Math.hypot(px - x, pz - z) < CLEAR));
  const poles = [];
  let n = 0;
  // only along the roads a plough keeps open, where no lamp shows the edge
  for (const road of roads) {
    if (!PLOUGHED.has(road.to)) continue;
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
      const side = n % 2 ? 1 : -1;
      const x = p[i][0] - (dz / l) * OFF * side;
      const z = p[i][1] + (dx / l) * OFF * side;
      if (pads.some((s) => Math.hypot(x - s.x, z - s.z) < s.r)) continue;
      if (lake && Math.hypot(x - lake.x, z - lake.z) < lake.r + 4) continue;
      if (near(x, z) || poles.some(([a, , b]) => Math.hypot(a - x, b - z) < 0.6 * EVERY)) continue;
      n++;
      const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
      const r = h - Math.floor(h);
      poles.push([x, land.height(x, z) - 0.3, z, 0.02 + 0.05 * r, r * 6.28, Math.atan2((dz / l) * side, (-dx / l) * side)]);
    }
  }
  return poles;
}

// one marker: a tall steel pole that holds a striped arrow over the road's edge, so a plough finds it in a whiteout; or a plain banded cane, leaning or snapped. The road lies toward +z
const [RED, WHITE] = [[0.86, 0.08, 0.05], [1.1, 1.1, 1.04]];
function marker(f, state) {
  const { jit } = f;
  const S = STATES[state];
  const cane = state === 'crooked' || state === 'destroyed';
  f.within([0, state === 'snowed' ? -0.5 : 0, 0], [S.lean * 0.9, 0, S.lean * 0.6], () => {
    if (cane) {
      const h = state === 'destroyed' ? 1.1 : 2.8;
      for (let i = 0; i < h / 0.35; i++) f.tube('hull', [[0, i ? i * 0.35 : -0.2, 0], [0, Math.min(h, (i + 1) * 0.35), 0]], 0.034, 9, { tone: i % 2 ? RED : WHITE });
      for (const v of [0.72, 0.9]) f.tube('hull', [[0, h * v, 0], [0, h * v + 0.05, 0]], 0.037, 9, { tone: [1.2, 0.9, 0.2] });
      if (state === 'destroyed') for (let i = 0; i < 4; i++) f.tube('hull', [[0.35 + i * 0.32, 0.07, 0.2 + i * 0.13], [0.35 + (i + 1) * 0.32, 0.07, 0.2 + (i + 1) * 0.13]], 0.034, 9, { tone: i % 2 ? RED : WHITE });
      dab(f, [0, h, 0], 0.08, 0.08, 0.05 + 0.04 * S.snow);
      return;
    }
    const H = 4.1;
    f.block('concrete', [0, -0.12, 0], [0.4, 0.34, 0.4], [0, 0, 0], { bevel: 0.03, wear: 0.01 });
    f.tube('hull', [[0, 0, 0], [0, H - 0.5, 0], [0, H - 0.14, 0.12], [0, H, 0.5], [0, H + 0.02, 2.2]], [0.055, 0.05, 0.05, 0.045, 0.035], 11, { tone: [0.6, 0.62, 0.62] });
    f.mantle([0, H + 0.03, 1.3], 0.09, 1.7, 0.07 * S.snow, [0, 0, 0], { nu: 4, nv: 16, sharp: 3, tone: [1, 1, 1] });
    // the arrow, both sides of it: red and white feathers one over another, their points down
    f.within([0, H - 0.68, 2.0], [0, Math.PI / 2, 0], () => {
      f.tube('hull', [[0, 0.72, 0], [0, 0.45, 0]], 0.02, 6, { tone: 0.7 });
      for (let i = 0; i < 4; i++) {
        const [a, b, w, k] = [0.5 - i * 0.25, 0.25 - i * 0.25, 0.17, 0.16];
        for (const pts of [[[0, b - k], [w, b], [w, a], [0, a - k]], [[-w, b], [0, b - k], [0, a - k], [-w, a]]]) f.slab('hull', pts, 0.022, { tone: i % 2 ? WHITE : RED });
      }
    });
    f.tube('hull', [[0, 1.3, 0], [0, 1.42, 0]], 0.062, 11, { tone: [1.2, 0.9, 0.2] });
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
  const [yaw, up] = [new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)];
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
    for (const { kinds: of, material, geometry } of stuff.fewer(f.build())) {
      for (const kind of of) kinds.add(kind);
      const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, mine.length));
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
        for (const [a, y, b, lean, dir, turn] of mine) if (Math.hypot(a - x, b - z) < SHOWN) mesh.setMatrixAt(n++, m4.compose(at.set(a, y + 0.27, b), q.setFromAxisAngle(axis.set(Math.cos(dir), 0, Math.sin(dir)), lean).multiply(yaw.setFromAxisAngle(up, turn)), one));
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
