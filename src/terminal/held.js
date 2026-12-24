// What you hold for light: an oil lamp or a candle, how far it is raised, how its flame burns, and the oil left

// last: seconds a full lamp burns; fill: seconds to fill it; raise: seconds to bring it up; gale: m/s a candle stands
export const HELD = { last: 900, fill: 2.4, raise: 0.5, gale: 11 };
const LIGHTS = { lamp: { colour: 'oil', power: 8, reach: 17 }, candle: { colour: 'candle', power: 3.1, reach: 9 } };
// seconds each flame takes to catch and to die
const CATCH = { lamp: [0.75, 0.45], candle: [0.45, 0.16] };

const clamp01 = (x) => Math.min(1, Math.max(0, x));

// still: with reduced motion it is simply there or gone
export function createHeld({ still = false } = {}) {
  const raise = still ? 0.01 : HELD.raise;
  let item = null;
  let wanted = null;
  let up = 0;
  let on = false;
  let oil = 1;
  let filling = 0;
  let since = 9;
  let blown = 0;
  let clock = 0;
  // how far the flame has caught, and how bright it is
  let caught = 0;
  let level = 0;
  function burning() {
    if (!item || up < 0.35) return 0;
    const wave = Math.sin(clock * 9) * Math.sin(clock * 5.3);
    if (item === 'candle') return clamp01(caught * (0.95 + 0.05 * wave) - 0.6 * blown * (0.6 + 0.4 * Math.sin(clock * 31)));
    const low = oil < 0.06 ? 0.4 + 10 * oil - 0.12 * Math.max(0, Math.sin(clock * 13)) : 1;
    // it leaps as the wick takes, then settles
    const leap = on && caught < 1 ? 0.25 * Math.sin(caught * Math.PI) * (0.5 + 0.5 * Math.sin(clock * 27)) : 0;
    return clamp01(caught * caught * (0.965 + 0.035 * wave) * clamp01(low) + leap);
  }
  return {
    // brings a light up in your hand, putting away the other; the one you hold goes away
    take(id) {
      wanted = wanted === id ? null : id;
    },
    // empties your hand; false if it was empty
    clear() {
      if (wanted === null) return false;
      wanted = null;
      return true;
    },
    // lights it or puts it out; a dry lamp is filled instead
    click() {
      if (!item || item !== wanted || filling > 0) return null;
      if (item === 'lamp' && oil <= 0) {
        filling = 1e-6;
        return 'fill';
      }
      on = !on;
      since = blown = 0;
      return on ? 'on' : 'off';
    },
    // dt seconds in a wind of m/s; returns what just happened to it, or null
    step(dt, { wind = 0 } = {}) {
      clock += dt;
      since += dt;
      let told = null;
      if (item !== wanted) {
        up = Math.max(0, up - dt / raise);
        if (up === 0) {
          item = wanted;
          on = item !== null;
          filling = blown = caught = 0;
          since = 0;
        }
      } else if (item) up = Math.min(1, up + dt / raise);
      if (filling > 0) {
        filling = Math.min(1, filling + dt / HELD.fill);
        if (filling === 1) {
          filling = since = 0;
          oil = 1;
          on = true;
          told = 'filled';
        }
      } else if (item === 'lamp' && on && oil > 0) {
        oil = Math.max(0, oil - dt / HELD.last);
        if (!oil) told = 'dry';
      }
      if (item === 'candle' && on) {
        blown = Math.max(0, blown + dt * (wind > HELD.gale ? (wind - HELD.gale) / 4 : -0.8));
        if (blown >= 1) {
          on = false;
          told = 'blown';
        }
      }
      const lit = on && up > 0.5 && !filling && !(item === 'lamp' && oil <= 0);
      const [quick, slow] = CATCH[item] ?? CATCH.candle;
      caught = clamp01(caught + (lit ? dt / quick : -dt / slow));
      level = burning();
      return told;
    },
    // the light it gives now, or null
    get light() {
      return item && level > 0.02 ? { ...LIGHTS[item], level } : null;
    },
    get now() {
      return { item, up, on, oil, filling, since, level, flat: item === 'lamp' && oil <= 0 };
    },
  };
}
