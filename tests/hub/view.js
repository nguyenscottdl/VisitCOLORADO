// Where a point in the world lands on the town's screen, through its lens
import { LENS, lensAt } from '../../src/world/lens.js';

// a camera like the town's, at pos, turned by yaw and pitch
export function townView(THREE, pos, yaw, pitch, aspect) {
  const c = new THREE.PerspectiveCamera(LENS.fov, aspect, 0.1, 9000);
  c.rotation.order = 'YXZ';
  c.position.set(...pos);
  c.rotation.set(pitch, yaw, 0);
  c.updateMatrixWorld();
  return c;
}
// the screen point, 0..1 from the bottom left, where the world point p shows
export function screenOf(THREE, c, p) {
  const q = new THREE.Vector3(...p).project(c);
  const [u, v] = [(q.x + 1) / 2, (q.y + 1) / 2];
  let [x, y] = [u, v];
  for (let i = 0; i < 30; i++) {
    const [a, b] = lensAt(x, y, c.aspect);
    x += u - a;
    y += v - b;
  }
  return [x, y];
}
