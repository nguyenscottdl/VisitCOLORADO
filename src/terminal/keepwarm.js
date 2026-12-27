// Keeping warm on the ground, and the list of what your hands can do where you stand: what you look at first, the mouse wheel for the rest, E or a click to do it; F builds a fire, R rests by one, and freezing you wake by the nearest
import { WARM, felt, pace, createWarmth, createHearths, createWoods, woodsOf } from '../world/warmth.js';
import { indoors, roofedAt } from '../world/sites.js';
import { aimAt } from '../world/aim.js';
import { WALK } from '../world/walk.js';
import { FAR } from '../world/homes.js';
import { planScenery } from '../world/scenery.js';
import { shelterAt, leeAt } from '../world/weather.js';
import { AWAKE, bootAt } from '../world/descent.js';

// seconds until the dark has closed, until you wake, and until the picture is back and sharp
const FAINT = { shut: 1.4, wake: 1.8, open: 1.8 + AWAKE.sharp };
// the same for a rest, how near its fire you lie down, and what the fire has left after, in metres and seconds
const NAP = { shut: 1.1, wake: 1.6, open: 1.6 + AWAKE.sharp - AWAKE.short, near: 3.6, left: 60 };
const RANK = { warm: 0, chilly: 1, cold: 2, freezing: 3 };
const AHEAD = 1.6;
// how many things the list shows at once, and how much wider the one you look at gets, so it does not flicker at its edge
const ROWS = 5;
const HOLD = 1.2;
// the air in the mine, in °C
const MILD = -4;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => clamp01(x) ** 2 * (3 - 2 * clamp01(x));
const sticks = (n) => `${n} stick${n === 1 ? '' : 's'}`;
const lasts = (f) => (f.catching < 1 ? 'catching' : f.fuel / pace(f) < 75 ? 'burning low' : `burns ${Math.round(f.fuel / pace(f) / 60)} min`);
// what the wind at a fire means for lighting it
const windy = (w) => (w > WARM.blow ? 'too windy here' : w > 0.72 * WARM.blow ? 'windy, it may blow out' : w > 0.4 * WARM.blow ? 'breezy' : 'sheltered');

// say: a line for screen readers; show: the same line in the middle of the view; sound: 'snap' as wood is handled; placeAt: the place at (x, z) or null; extra(x, z, yaw): what else can be done here, one or a list of { id, key, text, act, x, z, last }; valley(): where you are out in the valley, [x, z]; rest: { to(): what you would rest until, go(): lets that time pass }
export function createKeepWarm(doc, { say = () => {}, show = () => {}, sound = () => {}, placeAt = () => null, extra = () => null, valley = null, rest = null, still = false, read = (text) => text } = {}) {
  const el = doc.createElement('div');
  el.innerHTML = '<div class="term-use mono" hidden></div>';
  const useEl = el.querySelector('.term-use');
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
  // when it was last looked whether taken wood has come back
  let whole = 0;
  let faint = null;
  let woken = false;
  let nap = null;
  // what can be done here, the one chosen of them, the one you look at, and the one you scrolled to
  let list = [];
  let sel = 0;
  let top = null;
  let picked = null;
  let air = 0;
  let deep = false;
  let gust = { speed: 0, dir: 0, shelter: 1 };
  const lees = new Map();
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
  // how much of the wind gets to (x, z): walls, banks and trees keep it off
  const exposed = (x, z, y) => (indoors(x, z) || town.inside?.(x, z, y) ? 0 : Math.min(gust.shelter, shelterAt(x, z, gust.dir, solids), land ? leeAt(land, x, z, gust.dir) : 1) * (1 - 0.4 * (land ? land.mask(x, z)[2] : 0)));
  // the wind at a fire, its cover worked out again only as the wind turns
  function windAt(f) {
    const was = lees.get(f.i);
    if (was && was.x === f.x && was.z === f.z && Math.abs(was.dir - gust.dir) < 0.06 && was.shelter === gust.shelter) return gust.speed * was.k;
    const k = exposed(f.x, f.z);
    lees.set(f.i, { x: f.x, z: f.z, dir: gust.dir, shelter: gust.shelter, k });
    return gust.speed * k;
  }
  // throws n sticks from your hands onto fire f
  const toss = (f, n) => {
    const [x, y, z] = at();
    if (n) town.toss?.(f.i, n, [x - 0.25 * Math.sin(walker.pose.yaw), y - 0.55, z - 0.25 * Math.cos(walker.pose.yaw)]);
  };
  const burning = (f) => f.on && f.fuel > 0;

  // where a new fire would stand, a step ahead of you, or null
  function spot() {
    const [x, , z] = at();
    const [px, pz] = [x - Math.sin(walker.pose.yaw) * AHEAD, z - Math.cos(walker.pose.yaw) * AHEAD];
    const free = walker.fits(px, pz, 0.9) && !indoors(px, pz) && !roofedAt(px, -Infinity, pz) && !(land && land.slope(px, pz) > 0.45);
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
  // what a fire in reach lets you do, act missing when it only tells you something
  function atFire(f) {
    const it = { id: `fire:${f.i}`, x: f.x, z: f.z };
    if (town.shut?.(f.i)) return { ...it, text: f.fuel > 0 ? `the stove is shut · ${lasts(f)}` : 'the stove is shut' };
    if (wood >= hearths.needs(f) && f.fuel <= WARM.most - WARM.stick / 2) {
      if (f.fuel > 0) return { ...it, key: 'E', text: `add wood · ${lasts(f)}`, act: () => feed(f) };
      if (f.heat <= 0.2 && windAt(f) > WARM.blow) return { ...it, text: 'too windy to light the fire' };
      return { ...it, key: 'E', text: `${f.laid ? 'light it again' : f.heat > 0.2 ? 'add wood to the embers' : 'light the fire'} · ${windy(windAt(f))}`, act: () => feed(f) };
    }
    return { ...it, text: f.fuel > 0 ? lasts(f) : f.heat > 0.2 ? 'only embers · 1 stick would wake them' : `the fire is out · ${sticks(hearths.needs(f))} would light it` };
  }
  // how far off your gaze a thing is, 0 dead on and 1 at its edge; low: what lies on the ground, that much over it
  function aside(o, low = null) {
    const feet = at()[1] - WALK.eye;
    const under = low !== null && land && !town.inside?.(o.x, o.z) ? land.height(o.x, o.z) : feet;
    return aimAt(at(), walker.pose.yaw, walker.pose.pitch, low === null ? o : { ...o, y: (Math.abs(under - feet) < 0.7 ? under : feet) + low });
  }
  // everything your hands could do here, what you look at first and what only tells you something last
  function choose() {
    const [x, , z] = at();
    // only what your gaze meets
    const met = (o, low) => {
      const off = o.x === undefined ? 0 : aside(o, low);
      // a lever is offered all over its cage, but a click must be aimed at it
      const past = o.x === undefined && o.hand && aside({ wide: 0.3, tall: 0.42, reach: 2.3, ...o.hand }) > 1;
      return off <= (o.id === top ? HOLD : 1) ? [{ ...o, off, past }] : [];
    };
    const out = [extra(x, z, walker.pose.yaw) ?? []].flat().flatMap((o) => met(o, null));
    if (!deep) {
      const by = hearths.around(x, z, WARM.reach);
      const fires = by.flatMap((f) => met({ ...atFire(f), wide: 0.5, tall: 0.72, reach: 2.3 }, 0.42));
      out.push(...fires);
      if (wood < WARM.carry) out.push(...woods.around(x, z).flatMap((p) => met({ id: `wood:${p.x},${p.z}`, key: 'E', text: `take ${sticks(Math.min(p.n, WARM.carry - wood))}`, x: p.x, z: p.z, half: p.half * 0.85, yaw: p.yaw, wide: p.pile ? 0.42 : 0.3, tall: 0.55, act: () => take(p) }, p.pile ? 0.45 : 0.15)));
      const p = !by.length && wood >= WARM.build && (warmth.heat < 0.6 || clock - gathered < 10) && spot();
      if (p) {
        const w = gust.speed * exposed(...p);
        out.push({ id: 'build', last: true, ...(w > WARM.blow ? { text: 'too windy for a fire · find cover' } : { key: 'F', text: `build a fire · ${windy(w)}`, act: build }) });
      }
      const bed = bedside();
      const until = bed && (fires.length || aside({ x: bed.x, z: bed.z, wide: 0.7, reach: NAP.near }) <= 1) ? rest.to() : null;
      if (until) out.push({ id: 'rest', last: true, key: 'R', text: `rest until ${until}`, act: lie });
    }
    const score = (o) => (o.act ? 0 : 100) + (o.last ? 50 : o.x === undefined ? -1 : o.off) - (idOf(o) === top ? 0.12 : 0);
    return out.map((o) => [score(o), o]).sort((a, b) => a[0] - b[0]).map(([, o]) => o).slice(0, ROWS);
  }
  const idOf = (o) => o?.id ?? o?.text ?? null;
  // looks again at what is here; where you scrolled to stays while you look at the same thing
  function look() {
    list = choose();
    if (idOf(list[0]) !== top) (top = idOf(list[0])), (picked = null);
    sel = Math.max(0, list.findIndex((o) => o.act && idOf(o) === picked));
  }
  // the list on the page, an arrow at the one chosen; what only tells you something shows when there is nothing to do
  function write() {
    const can = list.filter((o) => o.act);
    const rows = can.length ? can : list.slice(0, 1);
    const lines = rows.map((o) => read(o.text));
    put('list', JSON.stringify([lines, can.indexOf(list[sel])]), () => {
      useEl.replaceChildren(...rows.map((o, i) => Object.assign(doc.createElement('p'), { className: `term-use__row${o === list[sel] && o.act ? ' is-on' : ''}`, textContent: lines[i] })));
    });
    useEl.hidden = !rows.length;
  }
  function take(pile) {
    wood += woods.take(pile, wood, clock);
    if (pile.ref) town.wooded?.(pile.ref, pile.n);
    gathered = clock;
    sound('snap');
    say(`You carry ${sticks(wood)}.`);
  }
  function feed(f) {
    const dead = f.fuel <= 0;
    const n = hearths.feed(f, wood);
    if (n === null) return;
    wood -= n;
    toss(f, n);
    sound('snap');
    say(dead ? 'You light the fire. It is catching.' : `You add wood. It ${lasts(f).replace('burning low', 'burns low').replace('catching', 'is catching')}.`);
  }
  function build() {
    if (wood < WARM.build) return tell(`A fire takes ${sticks(WARM.build)}. You have ${wood}`);
    const p = spot();
    if (p && gust.speed * exposed(...p) > WARM.blow) return tell('It is too windy for a fire here. Find a wall, a bank or trees');
    const f = p && hearths.build(...p);
    if (!f) return tell('There is no room for a fire here');
    wood -= WARM.build;
    town.fire?.(f.i, f.level, p);
    toss(f, WARM.build);
    sound('snap');
    say('You build a fire. It is catching.');
  }

  // stands you by a fire, on its most open side, facing it
  function wake() {
    const [x, z] = valley?.() ?? [at()[0], at()[2]];
    const f = hearths.haven(x, z);
    f.fuel = Math.max(f.fuel, 240);
    f.level = Math.max(f.level, 0.6);
    if (!f.wild) Object.assign(f, { catching: 1, heat: 1, laid: 0 });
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
        whole = 0;
        solids = o.land ? planScenery(o.land).solids.map((b) => ({ h: 3, ...b })) : [];
        lees.clear();
      }
      ({ town, land, walker } = o);
      warmth.heat = 1;
      frost = told = 0;
      last = faint = nap = null;
      list = [];
    },
    hide() {
      useEl.hidden = true;
      faint = nap = null;
      list = [];
    },
    // one moment on the ground at now ms, or below it in the mine's mild air, or in air of below degrees; idle while a menu holds the clock, hold pins your warmth; returns the pace you walk at and what the cold does to the view
    step(now, { weather, shelter = 1, run = false, hold = null, idle = false, below = false }) {
      const dt = last === null || idle ? 0 : Math.max(0, (now - last) / 1000);
      last = now;
      clock += dt;
      let [x, , z] = at();
      gust = { speed: weather.wind * (0.7 + 0.6 * (weather.gust ?? 0.5)), dir: weather.dir, shelter };
      if (town.shut) for (const f of hearths.fires) f.shut = town.shut(f.i);
      hearths.burn(dt, windAt);
      deep = below;
      if (clock - whole > 5) {
        whole = clock;
        for (const t of woods.due(clock, x, z)) if (t.ref) town.wooded?.(t.ref, t.n);
      }
      const near = below ? 0 : Math.max(hearths.glow(x, z), town.heat?.(x, z) ?? 0);
      const inside = below || indoors(x, z) || Boolean(town.inside?.(x, z, at()[1]));
      const open = exposed(x, z, at()[1]);
      air = x > FAR ? Math.max(6, felt(weather, 0) + 20) : felt(weather, inside ? 0.15 : open) + (inside ? 10 : 0);
      if (below) air = below === true ? MILD : below;
      if (nap) {
        nap.t += dt;
        if (!nap.gone && nap.t >= NAP.wake) rise();
        if (nap.t >= NAP.open) nap = null;
      } else if (faint === null) {
        warmth.step(dt, { felt: air, fire: below === true ? 0.35 : below ? 0.8 : near, run });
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
      for (const f of hearths.fires) {
        if (f.blown && !f.told) tell('The wind blew it out');
        f.told = f.blown;
        town.fire?.(f.i, f.level, null, f.gone ?? 0, f.wild ? null : { wood: f.fuel + f.laid, heat: f.heat, wind: f.wind, catching: f.fuel > 0 && f.catching < 1 });
      }
      frost += (warmth.frost - frost) * (still ? 1 : 1 - Math.exp(-dt / 2.5));
      // you come to as a machine starting up, after a rest without its self-test
      const boot = still ? null : nap?.gone ? bootAt(AWAKE.short + nap.t - NAP.wake, AWAKE.short) : faint !== null && woken ? bootAt(faint - FAINT.wake, AWAKE.short) : null;
      const dark = nap ? (still ? +!nap.gone : nap.gone ? 0 : ease(nap.t / NAP.shut)) : faint === null || woken ? 0 : still ? 1 : ease(faint / FAINT.shut);
      if (faint === null && !nap && !idle) look();
      else list = [];
      write();
      return {
        pace: faint === null && !nap ? warmth.pace : 0,
        boot,
        near,
        wind: inside ? 0 : gust.speed * open,
        cold: { frost, dark, shiver: still ? 0 : clamp01((0.3 - warmth.heat) / 0.3) * (1 - near) },
      };
    },
    // moves the choice down the list by d, or up; false when there is nothing else to choose
    scroll(d) {
      const can = list.filter((o) => o.act);
      if (can.length < 2 || faint !== null || nap) return false;
      picked = idOf(can[(can.indexOf(list[sel]) + Math.sign(d) + can.length) % can.length]);
      look();
      write();
      return true;
    },
    // does what is chosen, as E does; false when there is nothing to do here, or a click went past what it works
    click(key = false) {
      if (faint !== null || nap) return false;
      look();
      const now = list[sel];
      if (!now?.act || (now.past && !key)) return false;
      now.act();
      return true;
    },
    // the row a loose mouse clicks: it is chosen and done
    row(at) {
      const can = list.filter((o) => o.act);
      const i = [...useEl.children].indexOf(at);
      if (!can[i] || faint !== null || nap) return false;
      picked = idOf(can[i]);
      return this.click(true);
    },
    // E does what is chosen here, F builds a fire, R rests by one; false for any other key
    use(code) {
      if (code !== 'KeyE' && code !== 'KeyF' && code !== 'KeyR') return false;
      if (faint !== null || nap) return true;
      if (code === 'KeyF') build();
      else if (code === 'KeyR') lie();
      else this.click(true);
      return true;
    },
    // what the circles show: your warmth 0..1 and its word, how cold it feels in °C, your sticks, and whether something is offered
    get now() {
      return { heat: warmth.heat, word: warmth.word, feels: air, wood, offer: list.some((o) => o.act) };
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
