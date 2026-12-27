// The hands of the valley's clocks, which go with the time of day
const TAU = 2 * Math.PI;
// how far the short and the long hand have turned past twelve at a time of day 0..1, noon at 0.5
export const handsAt = (time) => [(time * 2 * TAU) % TAU, (time * 24 * TAU) % TAU];
// each hand: how long, how far past the middle, how wide and how far off the face, by the dial's radius
const HANDS = [[0.52, 0.1, 0.075, 0.012], [0.8, 0.13, 0.05, 0.026]];

// faces: [{ matrix, r }], each matrix the middle of a dial looking along its z
export function createHands(THREE, { faces, material, keep = (x) => x }) {
  const mesh = keep(new THREE.InstancedMesh(keep(new THREE.BoxGeometry(1, 1, 1)), material, Math.max(1, 2 * faces.length)));
  mesh.count = 2 * faces.length;
  mesh.frustumCulled = false;
  const [at, turn] = [new THREE.Matrix4(), new THREE.Matrix4()];
  let last = null;
  return {
    mesh,
    // turns them to a time of day, once a game minute has gone by
    set(time) {
      if (last !== null && Math.abs(time - last) < 1 / 2880) return;
      last = time;
      faces.forEach(({ matrix, r }, i) => handsAt(time).forEach((a, k) => {
        const [long, tail, wide, off] = HANDS[k].map((v) => v * r);
        at.makeScale(wide, long + tail, 0.008 * r + 0.001).setPosition(0, (long - tail) / 2, off);
        mesh.setMatrixAt(2 * i + k, at.premultiply(turn.makeRotationZ(-a)).premultiply(matrix));
      }));
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
