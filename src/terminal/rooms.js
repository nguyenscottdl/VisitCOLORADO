// Going through a door: E, the view goes black, and you stand on its other side; coming out you stand where you were

import { DOORS, comeIn, doorAt, roomAt } from '../world/rooms.js';

// seconds until it is black, until you are through, and until you see again; the leaf itself stays shut
export const PASS = { shut: 0.4, through: 0.55, open: 1.2 };
const ease = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

// walker: who walks through; sound('open' or 'shut', of what the door is); through(door or null) once you stand on the other side
// feet(door): how high its floor is, or undefined for the ground; on(door): whether you are on that floor
export function createDoors({ walker, still = false, sound = () => {}, through = () => {}, feet = () => undefined, on = () => true }) {
  // where you stood before the door you came in by
  let from = null;
  let pass = null;
  const pose = () => walker.pose;
  const room = () => roomAt(pose().pos[0], pose().pos[2]);
  const outOf = (q) => (from?.id === q.id ? from : { id: q.id, x: q.out.x, z: q.out.z });
  function go() {
    const { q, way } = pass;
    pass.done = true;
    if (pass.slip) return pass.slip();
    if (way === 'in' || way === 'up') {
      const [x, , z] = way === 'in' ? pose().pos : [q.out.x, 0, q.out.z];
      from = { id: q.id, x, z };
      const at = comeIn(q, way === 'up');
      walker.place(at.x, at.z, at.yaw);
    } else if (way === 'down') {
      walker.place(q.back.out.x, q.back.out.z, q.back.out.yaw);
      from = null;
    } else {
      const at = outOf(q);
      walker.place(at.x, at.z, q.out.yaw, feet(q));
      from = null;
    }
    sound('shut', q.leaf);
    through(way === 'in' || way === 'up' ? q : null, way);
  }
  return {
    get room() {
      return room();
    },
    get busy() {
      return pass !== null;
    },
    // how dark it is, 0..1
    get dark() {
      if (!pass) return 0;
      if (still) return pass.done ? 0 : 1;
      return pass.t < PASS.through ? ease(pass.t / PASS.shut) : 1 - ease((pass.t - PASS.through) / (PASS.open - PASS.through));
    },

    // through some other way: go is done once it is black, and it stays black until ready() says so; now: it is black at once
    slip({ go: slip, ready = () => true, now = false }) {
      if (!now && !pass) sound('open', 'wood');
      pass = { t: now ? PASS.through : 0, slip, ready };
    },
    // what E does at a door you look at, or null
    offer(x, z, yaw) {
      const at = pass ? null : doorAt(x, z, yaw, on);
      if (!at) return null;
      return { id: 'door', key: 'E', x: at.at[0], z: at.at[1], wide: 0.6, text: { in: `go into ${at.q.name}`, out: 'go outside', down: 'go through to the lift', up: `go back into ${at.q.name}` }[at.go], act: () => ((pass = { q: at.q, way: at.go, t: 0, done: false }), sound('open', at.q.leaf)) };
    },
    step(dt) {
      if (!pass) return;
      pass.t += dt;
      if (!pass.done && pass.slip && !pass.ready()) return void (pass.t = Math.min(pass.t, PASS.through));
      if (!pass.done && pass.t >= (still ? 0 : PASS.through)) go();
      if (pass.t >= (still ? 0 : PASS.open)) pass = null;
    },
    // where that is out in the valley: { x, z, yaw }, you yourself when you are not in a room
    outside() {
      const [x, , z] = pose().pos;
      const q = room();
      return q ? { ...outOf(q), yaw: pose().yaw + q.turn } : { x, z, yaw: pose().yaw };
    },
    // what is kept of it, or null; and taking it up again
    get kept() {
      const q = room();
      return q ? [outOf(q).x, outOf(q).z] : null;
    },
    // straight into the room behind the door of that name, as if you had come in by it
    enter(id) {
      const q = DOORS.find((d) => d.id === id);
      if (!q) return;
      pass = null;
      from = { id: q.id, x: q.out.x, z: q.out.z };
      const at = comeIn(q);
      walker.place(at.x, at.z, at.yaw);
      through(q, 'in');
    },
    take(at) {
      const q = room();
      pass = null;
      from = q && at ? { id: q.id, x: at[0], z: at[1] } : null;
    },
  };
}
