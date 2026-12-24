// Where each player last stood on Copper 9, kept on this computer

const KEY = 'vc-copper9';
const DAYS = 'vc-copper9-days';
const PODS = 'vc-copper9-pod';
const round = (v) => Math.round(v * 100) / 100;

export function createLastPlace(storage = null) {
  const store = () => storage ?? window.localStorage;
  const all = (key = KEY) => {
    try {
      const v = JSON.parse(store().getItem(key));
      return v && typeof v === 'object' ? v : {};
    } catch {
      return {};
    }
  };
  // changes what is kept of a player's days: { first, rested }
  const keepDays = (who, more) => {
    try {
      store().setItem(DAYS, JSON.stringify({ ...all(DAYS), [who]: { ...all(DAYS)[who], ...more } }));
    } catch {
      // a shut store keeps nothing
    }
  };
  return {
    // which day of theirs it is when the sky is on its day n, 1 being the first landing
    day(who, n) {
      if (!who) return 1;
      const first = all(DAYS)[who]?.first;
      if (Number.isFinite(first) && first <= n) return n - first + 1;
      keepDays(who, { first: n });
      return 1;
    },
    // the seconds they have rested away in all, and adding to them
    rested: (who) => Math.max(0, +(who && all(DAYS)[who]?.rested) || 0),
    rest(who, s) {
      if (who) keepDays(who, { rested: Math.round(this.rested(who) + s) });
    },
    // where their pod came down, { x, y, z, yaw }, or null while it has yet to; and keeping it
    pod(who) {
      const p = who ? all(PODS)[who] : null;
      return p && ['x', 'y', 'z', 'yaw'].every((k) => Number.isFinite(p[k])) ? { x: p.x, y: p.y, z: p.z, yaw: p.yaw } : null;
    },
    keepPod(who, { x, y, z, yaw }) {
      if (!who) return;
      try {
        store().setItem(PODS, JSON.stringify({ ...all(PODS), [who]: { x: round(x), y: round(y), z: round(z), yaw: round(yaw) } }));
      } catch {
        // a shut store keeps nothing
      }
    },
    // { x, z, yaw, pitch, below } or null; below is down in the cave
    load(who) {
      const p = who ? all()[who] : null;
      return p && ['x', 'z', 'yaw', 'pitch'].every((k) => Number.isFinite(p[k])) ? { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch, below: Boolean(p.below) } : null;
    },
    save(who, { x, z, yaw, pitch, below = false }) {
      if (!who) return;
      try {
        store().setItem(KEY, JSON.stringify({ ...all(), [who]: { x: round(x), z: round(z), yaw: round(yaw), pitch: round(pitch), below: Boolean(below) } }));
      } catch {
        // a shut store keeps nothing
      }
    },
  };
}
