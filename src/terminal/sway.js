// The readouts and the hologram going with the camera: down at each footfall, over from foot to foot, and trailing a turn

// in parts of the view's height: per metre of head bob, from side to side, per rad/s of turning, and the most a turn moves it
const [DIP, SIDE, TRAIL, MOST] = [0.075, 0.001, 0.001, 0.003];
// seconds it takes to follow a step, and a turn
const [STEP, TURN] = [0.045, 0.11];
const lim = (v) => Math.max(-MOST, Math.min(MOST, v));

// els: what is moved on the page
export function createSway({ still = false, els = [] } = {}) {
  let last = null;
  let put = '';
  const [walk, drag, now] = [[0, 0], [0, 0], [0, 0]];
  return {
    // how far it is moved, right and up, in parts of the view's height
    get now() {
      return now;
    },
    // pose: the walker's; h: the view's height in px
    step(dt, pose, h) {
      if (still || !(dt > 0)) return now;
      const { yaw, pitch, bob = 0, swing } = pose;
      const [dy, dp] = last ? [yaw - last[0], pitch - last[1]] : [0, 0];
      last = [yaw, pitch];
      // a door or a jump that sets you facing elsewhere is no turn
      const turned = Math.abs(dy) < 0.6 ? [lim((dy / dt) * TRAIL), lim((-dp / dt) * TRAIL)] : [0, 0];
      const stepped = [bob && swing ? -swing.side * swing.lift * SIDE : 0, bob * DIP];
      for (const i of [0, 1]) {
        walk[i] += (stepped[i] - walk[i]) * (1 - Math.exp(-dt / STEP));
        drag[i] += (turned[i] - drag[i]) * (1 - Math.exp(-dt / TURN));
        now[i] = walk[i] + drag[i];
      }
      const to = `${(now[0] * h).toFixed(1)}px ${(-now[1] * h).toFixed(1)}px`;
      if (to !== put) for (const el of els) el.style.translate = to;
      put = to;
      return now;
    },
  };
}
