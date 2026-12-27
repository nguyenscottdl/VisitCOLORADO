// Your left wrist, raised like looking at a watch: how far up it is, and how far its small gold hologram has grown over the view

// seconds to come up and to go down, and for the map to grow and shrink
const [RAISE, LOWER, GROW, SHRINK] = [1.15, 0.8, 0.95, 0.45];
// the hologram begins to grow, straight to the map, when the hand is nearly there
const READY = 0.88;
// slow to start, slower to settle
const ease = (t) => t * t * t * (10 - 15 * t + 6 * t * t);

export function createWrist({ still = false } = {}) {
  let goal = null;
  let up = 0;
  let grow = 0;
  return {
    // 'menu' keeps it at the wrist, 'map' lets it grow, null puts it away
    want(to) {
      goal = to;
    },
    // puts it away at once
    drop() {
      goal = null;
      up = grow = 0;
    },
    step(dt) {
      if (still) return void ((up = goal ? 1 : 0), (grow = goal === 'map' ? 1 : 0));
      const [tall, wide] = [goal || grow > 0 ? 1 : 0, goal === 'map' && up >= READY ? 1 : 0];
      up = tall ? Math.min(1, up + dt / RAISE) : Math.max(0, up - dt / LOWER);
      grow = wide ? Math.min(1, grow + dt / GROW) : goal === 'map' ? grow : Math.max(0, grow - dt / SHRINK);
    },
    get goal() {
      return goal;
    },
    get up() {
      return ease(up);
    },
    get grow() {
      return ease(grow);
    },
    get open() {
      return up > 0 || goal !== null;
    },
    get full() {
      return grow === 1;
    },
    // at rest: nothing of it is moving
    get idle() {
      return goal === null ? up === 0 : up === 1 && grow === (goal === 'map' ? 1 : 0);
    },
  };
}
