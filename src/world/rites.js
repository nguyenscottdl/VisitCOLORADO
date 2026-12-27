// What your hands do at the shrine, at the temple's bell and at the big drum, and when the horns of the fire tower play

import { STRIKE } from './customs.js';
import { FORTUNES } from './fortunes.js';
import { HOMES } from './homes.js';
import { BELL, LOTS } from './jinja.js';
import { DOORS, INSIDES } from './rooms.js';
import { planScenery } from './scenery.js';

export { FORTUNES };
// what each does, and the seconds until it can be done again
const DOES = { bell: ['ring the bell', 5], lots: ['draw a fortune', 6], strike: ['strike the temple bell', 9], drum: ['beat the drum', 0.35] };

// where you stand for each, and the way you look: { id, x, z, yaw, room }
export function ritesOf(land) {
  const { items } = planScenery(land);
  const at = (id, of, [a, b]) => {
    const it = items.find((q) => q.id === of);
    return it && { id, x: it.x + a * Math.cos(it.yaw) + b * Math.sin(it.yaw), z: it.z - a * Math.sin(it.yaw) + b * Math.cos(it.yaw), yaw: it.yaw };
  };
  const door = DOORS.find((q) => INSIDES[q.inside].things.some(([what]) => what === 'taiko'));
  const [, x, z, turn] = door ? INSIDES[door.inside].things.find(([what]) => what === 'taiko') : [];
  return [at('bell', 'jinja', BELL), at('lots', 'jinja', LOTS), at('strike', 'bell', STRIKE), door && { id: 'drum', x: door.x + x + Math.sin(turn), z: door.z + z + Math.cos(turn), yaw: turn, room: true }].filter(Boolean);
}

export function createRites(all, { sound = () => {}, tell = () => {}, pick = Math.random } = {}) {
  const done = {};
  return {
    all,
    // what E does where you stand and look, t in seconds, or null
    offer(x, z, yaw, t) {
      const q = all.find((k) => Math.hypot(k.x - x, k.z - z) < 1.15 && Math.cos(k.yaw - yaw) > 0.55 && t >= (done[k.id] ?? -Infinity));
      if (!q) return null;
      const [text, rest] = DOES[q.id];
      return {
        id: `rite-${q.id}`, key: 'E', x: q.x - Math.sin(q.yaw), z: q.z - Math.cos(q.yaw), wide: 0.6, text,
        act: () => {
          done[q.id] = t + rest;
          sound(q.id);
          if (q.id === 'lots') tell(FORTUNES[Math.min(FORTUNES.length - 1, Math.floor(pick() * FORTUNES.length))][1]);
        },
      };
    },
  };
}

// where the horns hang: on the fire watch's tower
const WATCH = HOMES.find((h) => h.id === 'watch');
export const HORNS = { x: WATCH.x + 3 * Math.cos(WATCH.yaw) + Math.sin(WATCH.yaw), z: WATCH.z - 3 * Math.sin(WATCH.yaw) + Math.cos(WATCH.yaw) };
// which tune begins between two times of day, or null; a clock that jumps plays none
export function chimeAt(from, to) {
  if (to <= from || to - from > 0.02) return null;
  const met = (h) => from < h / 24 && to >= h / 24;
  return met(7) ? 'morning' : met(17) ? 'evening' : null;
}
