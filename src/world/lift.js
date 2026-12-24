// The mine lift: where its cage hangs, how it runs, and how its lamp swings

// metres down to the cave's floor, the cage's top speed, and how long it takes to reach it
export const LIFT = { depth: 132, speed: 7.4, ease: 3.2 };

const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function createLift({ side = 'top' } = {}) {
  let deep = LIFT.depth;
  let depth = side === 'top' ? 0 : deep;
  let going = 0;
  let speed = 0;
  let clock = 0;
  // the lamp as a pendulum: angle and rate across and along the cage
  const swing = [0, 0];
  const rate = [0, 0];
  return {
    get side() {
      return side;
    },
    get depth() {
      return depth;
    },
    get moving() {
      return going !== 0;
    },
    // the shaft it runs in, by how deep that is; it stays at the end it is at
    use(d) {
      if (!going) (deep = d), (depth = side === 'top' ? 0 : d);
    },
    get deep() {
      return deep;
    },
    // how fast it runs, 0..1
    get pace() {
      return speed / LIFT.speed;
    },
    get swing() {
      return [...swing];
    },
    // sets it off to its other end; false if it is on its way already
    ride({ still = false } = {}) {
      if (going) return false;
      going = side === 'top' ? 1 : -1;
      if (still) (depth = side === 'top' ? deep : 0), (side = going > 0 ? 'bottom' : 'top'), (going = 0);
      else rate[0] += 0.5;
      return true;
    },
    // puts it at one end
    put(end) {
      side = end;
      going = speed = 0;
      depth = end === 'top' ? 0 : deep;
    },
    step(dt) {
      clock += dt;
      if (going) {
        const left = going > 0 ? deep - depth : depth;
        const accel = LIFT.speed / LIFT.ease;
        // slows in time to touch down gently
        speed = Math.min(LIFT.speed, speed + accel * dt, Math.max(0.35, Math.sqrt(2 * accel * 0.8 * left)));
        depth += going * Math.min(left, speed * dt);
        if (left - speed * dt <= 1e-6) {
          depth = going > 0 ? deep : 0;
          side = going > 0 ? 'bottom' : 'top';
          going = speed = 0;
          rate[1] += 0.35;
        }
      }
      const run = clamp01(speed / LIFT.speed);
      const push = [run * 1.5 * Math.sin(clock * 3.1) * Math.sin(clock * 0.9 + 1), run * 1.1 * Math.sin(clock * 3.9 + 2) * Math.sin(clock * 1.3)];
      for (const i of [0, 1]) {
        rate[i] += (push[i] - 14 * swing[i] - 0.5 * rate[i]) * dt;
        swing[i] += rate[i] * dt;
      }
    },
  };
}
