// Your breath for running: spent in seconds, back only slowly, and once spent you must rest before you can run again

// run: seconds of running it holds; wait: before it starts to come back; rest, walk: seconds to fill standing and walking; again: how much you need to run once winded
export const STAMINA = { run: 16, wait: 2.5, rest: 60, walk: 105, again: 0.3 };

export function createStamina(level = 1) {
  let winded = false;
  let idle = Infinity;
  return {
    get level() {
      return level;
    },
    get winded() {
      return winded;
    },
    get can() {
      return !winded && level > 0;
    },
    // dt seconds of running, walking or standing; cold 0..1 slows its return
    step(dt, { run = false, moving = false, cold = 0 } = {}) {
      if (run && !winded) {
        level = Math.max(0, level - dt / STAMINA.run);
        idle = 0;
        if (level === 0) winded = true;
      } else {
        const free = Math.min(dt, Math.max(0, idle + dt - STAMINA.wait));
        idle += dt;
        level = Math.min(1, level + ((1 - 0.4 * cold) * free) / (moving ? STAMINA.walk : STAMINA.rest));
        if (level >= STAMINA.again) winded = false;
      }
      return level;
    },
  };
}
