// Keeping warm on the ground: the cold takes your warmth and fires give it back; E picks up sticks, feeds and lights fires, F builds one, R rests by one, and freezing you wake by the nearest fire
import { WARM, felt, createWarmth, createHearths, createWoods, woodsOf } from '../world/warmth.js';
import { indoors } from '../world/sites.js';
import { planScenery } from '../world/scenery.js';
import { shelterAt } from '../world/weather.js';
import { AWAKE, bootAt } from '../world/descent.js';

// seconds until the dark has closed, until you wake, and until the picture is back and sharp
const FAINT = { shut: 1.4, wake: 1.8, open: 1.8 + AWAKE.sharp };
// the same for a rest, how near its fire you lie down, and what the fire has left after, in metres and seconds
const NAP = { shut: 1.1, wake: 1.6, open: 1.6 + AWAKE.sharp - AWAKE.short, near: 3.6, left: 60 };
const RANK = { warm: 0, chilly: 1, cold: 2, freezing: 3 };
const AHEAD = 1.6;
// the air in the mine, in °C
const MILD = -4;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => clamp01(x) ** 2 * (3 - 2 * clamp01(x));
const sticks = (n) => `${n} stick${n === 1 ? '' : 's'}`;
const lasts = (f) => (f.fuel < 75 ? 'burning low' : `burns ${Math.round(f.fuel / 60)} min`);

// say: a line for screen readers; show: the same line in the middle of the view; sound: 'snap' as wood is handled; placeAt: the place at (x, z) or null; extra(x, z, yaw): something else E does here, or null; rest: { to(): what you would rest until, go(): lets that time pass }
export function createKeepWarm(doc, { say = () => {}, show = () => {}, sound = () => {}, placeAt = () => null, extra = () => null, rest = null, still = false } = {}) {
  const el = doc.createElement('div');
  el.innerHTML = '<p class="term-use mono" hidden><kbd></kbd> <span></span> <kbd>R</kbd> <span></span></p>';
  const useEl = el.querySelector('.term-use');
  const [keyEl, restKey] = useEl.querySelectorAll('kbd');
  const [useText, restText] = useEl.querySelectorAll('span');
  const warmth = createWarmth();
  let town = null;
  let land = null;
  let walker = null;
  let hearths = createHearths();
  let woods = createWoods();
  let solids = [];
  let wood = 0;
  let clock = 0;
  let last = null;
  let frost = 0;
  let told = 0;
  let gathered = -Infinity;
  let faint = null;
  let woken = false;
  let nap = null;
  let offer = null;
  let air = 0;
  let deep = false;
  const written = {};

  const tell = (text) => {
    say(`${text}.`);
    show(text);
  };
  // writes to the page only what changed
  const put = (key, value, write) => {
    if (written[key] !== value) write((written[key] = value));
  };
  const at = () => walker.pose.pos;
  const burning = (f) => f.on && f.fuel > 0;

  // where a new fire would stand, a step ahead of you, or null
  function spot() {
    const [x, , z] = at();
    const [px, pz] = [x - Math.sin(walker.pose.yaw) * AHEAD, z - Math.cos(walker.pose.yaw) * AHEAD];
    const free = walker.fits(px, pz, 0.9) && !indoors(px, pz) && !(land && land.slope(px, pz) > 0.45);
    return free && !hearths.fires.some((f) => f.on && Math.hypot(f.x - px, f.z - pz) < 3) ? [px, pz] : null;
  }
  // the fire you could lie down by, or null
  function bedside() {
    const [x, , z] = at();
    if (!rest || deep) return null;
    return hearths.fires.filter((f) => burning(f) && f.fuel > NAP.left / 2 && Math.hypot(f.x - x, f.z - z) < NAP.near)[0] ?? null;
  }
  // lies down by it until dawn or dusk
  function lie() {
    const f = bedside();
    const until = f && rest.to();
    if (!until) return say('You need a burning fire to rest by.');
    nap = { t: 0, f, until, gone: false };
    say(`You lie down by the fire until ${until}.`);
  }
  // the time gone by: you are warm and the fire has burnt low
  function rise() {
    nap.gone = true;
    rest.go();
    if (nap.f.fuel !== Infinity) nap.f.fuel = Math.min(nap.f.fuel, NAP.left);
    warmth.heat = 1;
    frost = told = 0;
    tell(`You wake at ${nap.until}`);
  }
  // what your hands could do here: { key, text, act }, key and act missing when it only tells you something
  function choose() {
    const [x, , z] = at();
    const more = extra(x, z, walker.pose.yaw);
    if (more || deep) return more;
    const f = hearths.near(x, z);
    if (f) {
      const lit = f.fuel > 0;
      if (wood >= (lit ? 1 : WARM.kindle) && f.fuel <= WARM.most - WARM.stick / 2) return { key: 'E', text: lit ? `add wood · ${lasts(f)}` : 'light the fire', act: () => feed(f) };
    }
    const pile = woods.near(x, z, clock);
    if (pile && wood < WARM.carry) return { key: 'E', text: `take ${sticks(Math.min(pile.n, WARM.carry - wood))}`, act: () => take(pile) };
    if (f) return { text: f.fuel > 0 ? lasts(f) : `the fire is out · ${sticks(WARM.kindle)} would light it` };
    if (wood >= WARM.build && (warmth.heat < 0.6 || clock - gathered < 10) && spot()) return { key: 'F', text: 'build a fire', act: build };
    return null;
  }
  function take(pile) {
    wood += woods.take(pile, wood, clock);
    gathered = clock;
    sound('snap');
    say(`You carry ${sticks(wood)}.`);
  }
  function feed(f) {
    const dead = f.fuel <= 0;
    const n = hearths.feed(f, wood);
    if (!n) return;
    wood -= n;
    sound('snap');
    say(`${dead ? 'The fire is lit' : 'You add wood'}. It ${lasts(f).replace('burning low', 'burns low')}.`);
  }
  function build() {
    if (wood < WARM.build) return tell(`A fire takes ${sticks(WARM.build)}. You have ${wood}`);
    const p = spot();
    const f = p && hearths.build(...p);
    if (!f) return tell('There is no room for a fire here');
    wood -= WARM.build;
    town.fire?.(f.i, f.level, p);
    sound('snap');
    say(`You build a fire. It ${lasts(f)}.`);
  }

  // stands you by a fire, on its most open side, facing it
  function wake() {
    const [x, , z] = at();
    const f = hearths.haven(x, z);
    f.fuel = Math.max(f.fuel, 240);
    f.level = Math.max(f.level, 0.6);
    let best = [-Infinity, f.x, f.z + 2.2];
    for (let k = 0; k < 16; k++) {
      const [px, pz] = [f.x + 2.2 * Math.sin((k * Math.PI) / 8), f.z + 2.2 * Math.cos((k * Math.PI) / 8)];
      const room = [0.35, 0.8, 1.3].filter((r) => walker.fits(px, pz, r)).length;
      const score = room - (land ? land.slope(px, pz) + Math.abs(land.height(px, pz) - land.height(f.x, f.z)) : 0);
      if (score > best[0]) best = [score, px, pz];
    }
    const [, px, pz] = best;
    walker.place(px, pz, Math.atan2(px - f.x, pz - f.z));
    warmth.heat = WARM.wake;
    frost = warmth.frost;
    told = 1;
    woken = true;
    const name = placeAt(f.x, f.z)?.name;
    tell(name ? `You wake by the fire at ${name}` : 'You wake by a fire');
  }

  // tells you once each time you get colder, and when you are warm again
  function warn() {
    const rank = RANK[warmth.word];
    if (rank > told && rank !== 2) tell(rank === 3 ? 'You are freezing. Find a fire' : 'You are getting cold');
    if (rank > told) told = rank;
    else if (told && warmth.heat > 0.8) {
      told = 0;
      say('You are warm again.');
    }
  }

  return {
    el,
    // on landing: the fires and wood of this town, as you left them, and you warm
    start(o) {
      if (town !== o.town) {
        hearths = createHearths(o.town.hearths ?? []);
        woods = createWoods(woodsOf(o.land), o.town.wood ?? []);
        solids = o.land ? planScenery(o.land).solids.map((b) => ({ h: 3, ...b })) : [];
      }
      ({ town, land, walker } = o);
      warmth.heat = 1;
      frost = told = 0;
      last = faint = nap = offer = null;
    },
    hide() {
      useEl.hidden = true;
      faint = nap = offer = null;
    },
    // one moment on the ground at now ms, or below it in the mine's mild air; idle while a menu holds the clock, hold pins your warmth; returns the pace you walk at and what the cold does to the view
    step(now, { weather, shelter = 1, run = false, hold = null, idle = false, below = false }) {
      const dt = last === null || idle ? 0 : Math.max(0, (now - last) / 1000);
      last = now;
      clock += dt;
      let [x, , z] = at();
      hearths.burn(dt, clamp01(weather.wind / 20));
      deep = below;
      const near = below ? 0 : hearths.glow(x, z);
      const inside = below || indoors(x, z) || Boolean(town.inside?.(x, z));
      const trees = land ? land.mask(x, z)[2] : 0;
      air = felt(weather, inside ? 0.15 : Math.min(shelter, shelterAt(x, z, weather.dir, solids)) * (1 - 0.4 * trees)) + (inside ? 10 : 0);
      if (below) air = MILD;
      if (nap) {
        nap.t += dt;
        if (!nap.gone && nap.t >= NAP.wake) rise();
        if (nap.t >= NAP.open) nap = null;
      } else if (faint === null) {
        warmth.step(dt, { felt: air, fire: below ? 0.35 : near, run });
        if (hold !== null) warmth.heat = hold;
        else if (warmth.heat <= 0 && hearths.haven(x, z)) {
          faint = 0;
          woken = false;
          say('The cold takes you.');
        } else warn();
      } else {
        faint += dt;
        if (!woken && faint >= FAINT.wake) wake();
        if (faint >= FAINT.open) faint = null;
      }
      for (const f of hearths.fires) town.fire?.(f.i, f.level, null, f.gone ?? 0);
      frost += (warmth.frost - frost) * (still ? 1 : 1 - Math.exp(-dt / 2.5));
      // you come to as a machine starting up, after a rest without its self-test
      const boot = still ? null : nap?.gone ? bootAt(AWAKE.short + nap.t - NAP.wake) : faint !== null && woken ? bootAt(faint - FAINT.wake) : null;
      const dark = nap ? (still ? +!nap.gone : nap.gone ? 0 : ease(nap.t / NAP.shut)) : faint === null || woken ? 0 : still ? 1 : ease(faint / FAINT.shut);
      offer = faint === null && !nap && !idle ? choose() : null;
      const until = faint === null && !nap && !idle && bedside() ? rest.to() : null;
      put('key', offer?.key ?? '', (v) => {
        keyEl.textContent = v;
        keyEl.hidden = !v;
      });
      put('use', offer?.text ?? '', (v) => (useText.textContent = v));
      put('rest', until ? `rest until ${until}` : '', (v) => {
        restText.textContent = v;
        restText.hidden = restKey.hidden = !v;
      });
      useEl.hidden = !offer && !until;
      return {
        pace: faint === null && !nap ? warmth.pace : 0,
        boot,
        near,
        wind: inside ? 0 : weather.wind * (0.7 + 0.6 * (weather.gust ?? 0.5)) * Math.min(shelter, shelterAt(x, z, weather.dir, solids)),
        cold: { frost, dark, breath: (inside ? 0.2 : run ? 0.8 : 0.45) * (1 - near), shiver: still ? 0 : clamp01((0.3 - warmth.heat) / 0.3) * (1 - near) },
      };
    },
    // E does what is offered here, F builds a fire, R rests by one; false for any other key
    use(code) {
      if (code !== 'KeyE' && code !== 'KeyF' && code !== 'KeyR') return false;
      if (faint !== null || nap) return true;
      if (code === 'KeyF') build();
      else if (code === 'KeyR') lie();
      else {
        const now = choose();
        if (now?.key === 'E') now.act();
      }
      return true;
    },
    // what the circles show: your warmth 0..1 and its word, how cold it feels in °C, your sticks, and whether something is offered
    get now() {
      return { heat: warmth.heat, word: warmth.word, feels: air, wood, offer: Boolean(offer?.key) };
    },
    // the fires burning now
    lit: () => hearths.fires.filter(burning),
    // true from passing out until your eyes are open again
    get busy() {
      return faint !== null || nap !== null;
    },
    get wood() {
      return wood;
    },
    get heat() {
      return warmth.heat;
    },
    set heat(v) {
      warmth.heat = v;
    },
  };
}
