// Singularity view: full-screen black hole behind a glass frame

import { SHAPE, clumps } from './hole.js';
import { INTRO, introAt } from './intro.js';
import { bob, tremor, createZoom, createQuality, cameraBasis, bandNormal } from './view-camera.js';
import { createCosmos, createVoomClock, createZoomVoom } from './cosmos.js';
import { createScore, EVENTS } from './score.js';
import { createFirsts } from './firsts.js';
import { createSpaceRenderer, glyphAtlas } from './space-render.js';
import { bakeSky } from './sky.js';
import { STOPS, SEG, HOME_STOP, eraAt, crossed, createTimeline } from './eras.js';
import { loadBodies } from './bodies.js';
import { rocksFor } from './debris.js';
import { createCompass } from './compass.js';
import { createDescend } from './descend.js';
import { AWAKE, DESCENT, descentAt, diveCamera, podAt, podCamera, wakeCamera, returnAt, pinAt, PLANET } from '../world/descent.js';
import { createWalker, touchdown, clearNear, WALK } from '../world/walk.js';
import { createDoors } from './rooms.js';
import { DOORS, FAR, roomAt } from '../world/rooms.js';
import { createCellar } from '../world/cellar.js';
import { createSwings, valleySwings } from '../world/swings.js';
import { chimeAt, createRites, HORNS, ritesOf } from '../world/rites.js';
import { createHighrise, either } from '../world/towerwalk.js';
import { HIGH } from '../world/highplan.js';
import { aimAt } from '../world/aim.js';

import { weatherAt, laidBy, seedOf, shelterAt, describe, clearedBy, dayAt, outlook, WEATHERS } from '../world/weather.js';
import { createDotLine } from './dots.js';
import { inJapanese } from './placenames.js';
import { createTongue, translate } from './tongue.js';
import { loadDotFont } from './dotfont.js';
import { DAY, dayTime, emAt, skyAt } from '../world/sky.js';
import { SHOWER, FIREBALLS, strengthAt, createShower } from '../world/meteors.js';
import { createDevPanel } from './devpanel.js';
import { createMeter } from './meter.js';
import { createKeepWarm } from './keepwarm.js';
import { createWheel } from './wheel.js';
import { WARM } from '../world/warmth.js';
import { createHeld } from './held.js';
import { createHud } from './hud.js';
import { stops, roomStops, nameAt, GROUPS } from './stops.js';
import { createStamina } from '../world/stamina.js';
import { LENS, lensAt, sweepAt, createSteady } from '../world/lens.js';
import { createHolo } from '../world/holo.js';
import { createGoldMap, placeAt } from './goldmap.js';
import { createWrist } from './wristwatch.js';
import { paintWheel, paintClock, DIAL } from './goldwheel.js';
import { createSway } from './sway.js';
import { createLastPlace } from './lastplace.js';
import { createWakeScreen } from './wakeup.js';
import { gst } from './gst.js';

const NCLUMP = 28;
const HINT = 'Singularity open. Scroll or press plus and minus to zoom. At 3050, D descends to the planet. Escape closes.';
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape']);
const ZOOM_KEYS = new Set(['+', '=', '-', '_', '0']);
const WALK_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
const STICK = 50;
const TOWN_SEED = 3050;

// how long the page may work on the ground between two frames, resting in orbit or diving, inside the storm that hides it, and behind the boot screen, in ms; and how long either waits for the last textures
const EASE = 5;
const HASTE = 20;
const RUSH = 80;
const PATIENCE = 60000;
// where you land the first time, and how often where you stand is kept, in ms
const FIRST = { x: 0, z: 0, yaw: 0, pitch: -0.04 };
const KEEP_EVERY = 2000;

// the town and cloud modules, and the mountain valley
async function loadWorld() {
  const [a, b, c] = await Promise.all([import('../world/town.js'), import('../world/clouds.js'), import('../world/land.js')]);
  return { createTown: a.createTown, growTown: a.growTown, createClouds: b.createClouds, planTown: a.planTown, land: c.loadLand().catch(() => null) };
}

// the camera turned a little by the entry shake
function shaken(c, k, ms) {
  if (!k) return c;
  const s = ms / 1000;
  const a = 0.006 * k * Math.sin(s * 37);
  const b = 0.006 * k * Math.sin(s * 53 + 1.3);
  const unit = (v) => v.map((x) => x / Math.hypot(...v));
  const fwd = unit(c.fwd.map((f, i) => f + a * c.up[i] + b * c.right[i]));
  const d = c.up[0] * fwd[0] + c.up[1] * fwd[1] + c.up[2] * fwd[2];
  const up = unit(c.up.map((u, i) => u - d * fwd[i]));
  const right = [fwd[1] * up[2] - fwd[2] * up[1], fwd[2] * up[0] - fwd[0] * up[2], fwd[0] * up[1] - fwd[1] * up[0]];
  return { pos: c.pos, fwd, right, up };
}

// Opens the view; resolves to it, or to { ok: false, reason: 'nogl' }
export async function openSingularity({
  reduced = false,
  gl = true,
  capture = false,
  fullscreen = (el) => (navigator.userActivation?.isActive === false ? null : el.requestFullscreen?.()),
  root = document.body,
  snapshot = null,
  audio = () => null,
  ascii = true,
  intro = true,
  skySize,
  size = null,
  float = true,
  openMixer = null,
  mixerOpen = () => false,
  era = HOME_STOP,
  bodiesBase = 'Assets/Space/',
  where = () => null,
  world = null,
  weatherClock = () => Date.now() / 1000,
  // whose place on the ground is kept, and the storage it is kept in
  who = () => null,
  store = null,
  // what turns its words from Japanese into English, its own when none is given
  tongue = null,
} = {}) {
  const nogl = { ok: false, reason: 'nogl' };
  if (!gl) return nogl;
  let THREE;
  try {
    THREE = await import('three');
  } catch {
    return nogl;
  }

  const el = document.createElement('div');
  el.className = 'term-game';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Singularity');
  el.setAttribute('aria-describedby', 'termGameHint');
  el.tabIndex = -1;
  el.innerHTML = `<canvas class="term-game__view" aria-hidden="true"></canvas><div class="term-game__glass" aria-hidden="true"></div><p class="term-game__tag mono">CYN // SINGULARITY</p><p class="sr-only" id="termGameHint">${HINT}</p><p class="term-game__place mono" aria-hidden="true"><span class="term-game__planet"></span><span class="term-game__year"></span><span class="term-game__gst"></span></p><div class="term-stick" aria-hidden="true" hidden><span class="term-stick__knob"></span></div><p class="sr-only term-game__said" aria-live="polite"></p><div class="term-pause" role="group" aria-label="Paused" hidden><div class="term-pause__box"><p class="term-pause__title mono">paused</p><button type="button" class="term-pause__resume mono">resume</button>${
    openMixer ? '<button type="button" class="term-pause__mixer mono" aria-haspopup="dialog" aria-label="Sound mixer and picture settings">mixer</button>' : ''
  }<button type="button" class="term-pause__words mono" aria-label="Words on screen: Japanese the first time, then English">words: japanese, then english</button><button type="button" class="term-pause__orbit mono">back to orbit</button><button type="button" class="term-pause__leave mono">leave the singularity</button></div></div>${
    openMixer ? '<button type="button" class="term-game__mix mono" aria-haspopup="dialog" aria-label="Sound mixer and picture settings">mixer</button>' : ''
  }<button type="button" class="term-game__close mono" aria-label="Close the singularity (Escape)">✕ esc</button>`;
  const canvas = el.querySelector('.term-game__view');
  const placeEl = el.querySelector('.term-game__place');
  const wakeEl = createWakeScreen(document, { still: reduced });
  placeEl.before(wakeEl.el);
  const planetEl = el.querySelector('.term-game__planet');
  const yearEl = el.querySelector('.term-game__year');
  const gstEl = el.querySelector('.term-game__gst');
  const stickEl = el.querySelector('.term-stick');
  const knobEl = el.querySelector('.term-stick__knob');
  const said = el.querySelector('.term-game__said');
  const pauseEl = el.querySelector('.term-pause');
  const mixBtn = el.querySelector('.term-game__mix');
  let jumps = [];
  // where you were before the last jump
  let before = null;
  const dev = createDevPanel(document, {
    weathers: WEATHERS,
    copy: (text) => navigator.clipboard?.writeText(text).then(() => show('Copied'), () => {}),
    go: (id) => {
      const s = id === 'back' ? before : jumps.find((q) => q.id === id);
      if (!s) return;
      const { pos, yaw } = mine?.away ? mine.view() : walker.pose;
      before = { x: pos[0], z: pos[2], yaw, feet: pos[1] - WALK.eye, below: mine?.where === 'below', from: doors?.kept ?? undefined, ...(mine?.manor?.kept ?? {}) };
      dev.fly(false);
      if (s.manor) return void upTo(s);
      if (s.below) return void mine?.enter({ pitch: 0.06, ...s });
      if (s.door) return void (mine?.leave(), doors?.enter(s.door));
      mine?.leave();
      if (s.id === 'cellar') cellar?.put(true);
      walker?.place(s.x, s.z, s.yaw, s.feet);
      if (s.from) doors?.take(s.from);
      town.cage?.(0, [0, 0], mine?.at);
    },
  });
  el.append(dev.el, dev.corner);
  // straight to a spot of the manor, in the dark until it is all there
  function upTo(s) {
    if (!mine?.manor || !town.raise) return;
    town.raise();
    if (!mine.manor.ready()) show('The manor is being laid out');
    doors.slip({ now: true, ready: mine.manor.ready, go: () => (mine.enter(s), (minePlace = ''), (needs = true)) });
  }
  const lastPlace = createLastPlace(store);
  const arrive = createDotLine(document, { still: reduced });
  // every line on the glass comes in Japanese the first time
  void loadDotFont(document);
  tongue ??= createTongue({ stays: lastPlace.words(), keep: (k) => lastPlace.keepTold(player(), k), still: reduced });
  const read = (text) => tongue.text(text);
  const gold = createGoldMap(document, { read });
  let holo = null;
  let caveHolo = null;
  let manorHolo = null;
  const station = DOORS.find((d) => d.name === 'the radio station')?.out ?? null;
  // whether you have the map of the caves, and whether a map can be raised where you stand
  let charted = false;
  let planned = false;
  const atManor = () => Boolean(mine?.manor?.away);
  const mapped = () => (atManor() ? planned : mine?.away ? charted && mine.where === 'below' : Boolean(valley));
  // the doors you can go through; and how you stand out in the valley, at its door while you are in a room
  let doors = null;
  const outThere = () => {
    const o = doors?.room && doors.outside();
    return o ? { ...walker.pose, yaw: o.yaw, pos: [o.x, valley.height(o.x, o.z) + 1.7, o.z] } : walker.pose;
  };
  el.append(gold.el, arrive.el);
  // a line across the view for a few seconds, and a quieter one under it
  const show = (text, under) => {
    const japanese = translate(text);
    // a place's name waits until the landing title has gone
    unsaid = inJapanese(text) && mode === 'surface' && !mine?.away && mt < fadeAt + 700 ? text : '';
    if (unsaid) return;
    if (japanese && tongue.stays === 'japanese') return arrive.say(japanese, mt, (under && translate(under)) || under);
    // its Japanese comes the first time only
    const first = Boolean(japanese) && !tongue.knows(text);
    arrive.say(text, mt, under, first ? japanese : '', first && under ? translate(under) : '');
    if (first) tongue.learn(text);
  };
  let unsaid = '';
  function tellPlace() {
    if (unsaid && mt >= fadeAt + 700) show(unsaid);
    arrive.at(mt);
  }
  const keep = createKeepWarm(document, { say: (text) => say(text), show, sound: () => cosmos?.snap(), placeAt, extra: offerHere, valley: () => (doors?.room ? [doors.outside().x, doors.outside().z] : null), rest: { to: restTo, go: restGo }, still: reduced, read });
  // what is worked with E here besides the fires: the mine lift, and the pod's map terminal
  // what the apartment house's lift sounds like: its doors, and its bell as it comes
  function liftSound(name) {
    if (name === 'front') return cosmos?.glide?.('slide');
    const { pos } = walker.pose;
    const [lx, lz] = tower.local(pos[0], pos[2]);
    if (Math.abs(lx) > HIGH.w / 2 || Math.abs(lz) > HIGH.d / 2) return;
    if (Math.abs(pos[1] - tower.base - tower.lift.y - WALK.eye) < 2) (cosmos?.glide?.('slide'), name === 'open' && cosmos?.glide?.('bell'));
  }
  function offerHere(x, z, yaw) {
    const all = whatElse(x, z, yaw);
    // with a light in your hand, seeing to it comes last
    const { item, on, filling, flat } = inHand.now;
    if (item && all.length && !filling) all.push({ id: 'hand', key: 'E', last: true, text: flat ? 'fill the lamp' : `${on ? 'put out' : 'light'} the ${item}`, act: clickHeld });
    return all;
  }
  function whatElse(x, z, yaw) {
    const here = oneThing(x, z, yaw);
    return [here ?? [], (!mine?.away && (tower?.offer(walker.pose, WALK.eye) ?? doors?.offer(x, z, yaw) ?? swings?.offer(x, z, yaw, walker.pose.pos[1] - WALK.eye) ?? rites?.offer(x, z, yaw, mt / 1000))) || [], inRoom(x, z)].flat();
  }
  // a click on what your hand can work: a lever, a button, a switch, a lamp, a stove's door, a computer; false if you look at none
  function pressAimed() {
    const { pos, yaw, pitch } = (mine?.away ? mine.walker : walker).pose;
    const met = whatElse(pos[0], pos[2], yaw).filter((o) => o.act && (o.hand || o.y !== undefined)).map((o) => [aimAt(pos, yaw, pitch, { wide: 0.3, tall: 0.42, reach: 2.3, ...(o.hand ?? o) }), o]);
    const [off, best] = met.sort((a, b) => a[0] - b[0])[0] ?? [Infinity];
    if (off > 1) return false;
    best.act();
    needs = true;
    return true;
  }
  // the lamps you can reach in a room, and the door of its stove
  function inRoom(x, z) {
    const q = !doors?.busy && doors?.room;
    if (!q) return [];
    const says = { 'oil lamp': ['put out', 'light'], candle: ['put out', 'light'], stove: ['close', 'open'] };
    return (town.fittings?.(q, walker.pose.pos) ?? []).filter((it) => Math.hypot(it.x - x, it.z - z) < 1.9 && Math.abs(it.y - walker.pose.pos[1]) < 1.7).map((it) => ({
      id: it.id, key: 'E', x: it.x, y: it.y, z: it.z, tall: it.what === 'stove' ? 0.6 : it.id.startsWith('switch') ? 0.28 : 0.45, wide: it.what === 'stove' ? 0.42 : it.id.startsWith('switch') ? 0.26 : 0.32, text: `${(says[it.what] ?? ['turn off', 'turn on'])[it.on ? 0 : 1]} the ${it.what}`,
      act: () => (it.flip(), cosmos?.click?.(it.what), it.id.startsWith('switch') && cosmos?.tubes?.(!it.on)),
    }));
  }
  function oneThing(x, z, yaw) {
    const lift = mine?.offer(reduced);
    if (lift?.said) return { ...lift, act: () => (lift.act(), say(lift.said)) };
    if (lift?.act) return { ...lift, act: () => (lift.act(), cosmos?.click?.(/button/.test(lift.text) ? 'button' : 'lever'), say(mine.where === 'cage' ? 'The cage runs on its chain.' : mine.away ? 'You are down in the mine.' : `You are up at ${mine.names[mine.at]}.`)) };
    if (mine?.away) return lift ?? computerHere();
    const lid = walker && cellar?.offer(walker.pose, reduced);
    if (lift || lid) return lift ?? lid;
    const c = valley && town?.console;
    if (!c || Math.hypot(c.x - x, c.z - z) > 1.7) return null;
    return { id: 'console', key: 'E', x: c.x, z: c.z, wide: 0.55, hand: { x: c.x, z: c.z, wide: 0.4 }, text: 'light the map', act: () => toggleGold(true) };
  }
  // the computers by the cathedral's door and in the manor's cellar: each gives you the map of where it stands, and shows it whenever you ask
  function computerHere() {
    const { pos, yaw } = mine.walker.pose;
    if (!['below', 'cellar'].includes(mine.where) || aimAt(pos, yaw, 0, { x: mine.computer.x, z: mine.computer.z, wide: 0.6 }) > 1) return null;
    const hand = { x: mine.computer.x, z: mine.computer.z, wide: 0.5 };
    const house = atManor();
    if (mapped()) return { key: 'E', hand, text: house ? 'look at the map of the manor' : 'look at the cave map', act: () => toggleGold(true) };
    return { key: 'E', hand, text: house ? 'load the map of the manor' : 'load the cave map', act: () => {
      if (house) (planned = true), lastPlace.keepPlan(player());
      else (charted = true), lastPlace.keepChart(player());
      cosmos?.snap();
      show(house ? 'Manor map loaded' : 'Cave map loaded', 'M opens it');
      say(`You have the map of the ${house ? 'manor' : 'caves'}. M opens it.`);
      needs = true;
    } };
  }
  // what a rest by a fire lasts until, and letting that time go by; the panel's own time does not pass
  function restTo() {
    if (dev.state.time !== null || dev.state.fast) return null;
    const u = dayTime(skyClock());
    return u >= 0.24 && u < 0.74 ? 'dusk' : 'dawn';
  }
  function restGo() {
    const s = (((restTo() === 'dusk' ? 0.76 : 0.26) - dayTime(skyClock()) + 1) % 1) * DAY;
    lastPlace.rest(player(), s);
    rested += s;
    laid = null;
    hushed = mt + 4500;
  }
  // the light in your hand, and the wheel it comes from
  const inHand = createHeld({ still: reduced });
  const wheel = createWheel(document, { pick: pickWheel, say: (text) => say(text), read });
  function pickWheel(id) {
    needs = true;
    if (id === 'map') return toggleMap(true);
    if (id === 'fire' && mine?.manor?.away) return show('No fire of yours here'), say('The manor keeps its own fires.');
    if (id === 'fire') return mine?.away || cellar?.holds(walker.pose.pos) ? (show('No fire down here'), say('No fire would last down here.')) : void keep.use('KeyF');
    inHand.take(id);
    say(inHand.now.item === id ? `You put the ${id} away.` : `You take out the ${id}. A click lights it and puts it out, H puts it away.`);
  }
  // H empties your hand
  function clearHand() {
    if (!inHand.clear()) return;
    needs = true;
    say('Your hand is empty.');
  }
  // a click with the mouse held: the light in your hand is lit or put out, or a dry lamp is filled
  function clickHeld() {
    const did = inHand.click();
    if (!did) return;
    needs = true;
    cosmos?.snap();
    const { item } = inHand.now;
    say(did === 'fill' ? 'You fill the lamp with oil.' : `The ${item} is ${did === 'on' ? 'lit' : 'out'}.`);
  }
  // one moment of it, and what the view draws of it
  function handNow(dt, wind, speed) {
    const told = inHand.step(dt, { wind });
    if (told === 'blown') (show('The wind takes the candle'), say('The wind blows the candle out.'));
    if (told === 'dry') (show('The lamp is dry'), say('The lamp is dry. Click to fill it.'));
    if (told === 'filled') say('The lamp is full.');
    wheel.update({ wood: keep.wood, need: WARM.build, item: inHand.now.item, oil: inHand.now.oil });
    return inHand.now.item ? { ...inHand.now, light: inHand.light, speed } : null;
  }
  const hud = createHud(document, { read });
  el.insertBefore(keep.el, gold.el);
  el.insertBefore(hud.el, keep.el);
  el.insertBefore(wheel.el, gold.el);
  const sway = createSway({ still: reduced, els: [...hud.el.querySelectorAll('.term-hud__you, .term-hud__sky, .term-bearing, .term-song'), keep.el.querySelector('.term-use')].filter(Boolean) });
  // your left wrist: Tab and M raise it, whatever the right hand holds, and its hologram is the wheel, the clock and the map
  const wrist = createWrist({ still: reduced });
  const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const [face, dial] = [sheet(768, 768), sheet(...DIAL)];
  const drawn = { face: '', dial: '', versions: [0, 0], menu: 0 };
  // one moment of it, and what the view draws of it; the map only where there is one
  function wristNow(dt, pose) {
    sway.step(dt, mine?.away ? mine.walker.pose : walker.pose, H);
    if (wrist.goal === 'menu' && !wheel.open) wrist.want(null);
    wrist.step(dt);
    if (wrist.goal === 'map' && wrist.full && !gold.open) toggleGold(true);
    if (wrist.up <= 0) return void (drawn.menu = 0);
    if (wheel.open) {
      drawn.menu = 1;
      const { mark, ...v } = wheel.view;
      const now = JSON.stringify(v);
      if (now !== drawn.face) ((drawn.face = now), drawn.versions[0]++, paintWheel(face, v));
      const k = Math.max(1, Math.hypot(...mark) / (0.194 * H));
      const [u, w] = lensAt(0.5 + mark[0] / k / W, 0.5 - mark[1] / k / H, W / H, LENS.bend * (1 - 0.8 * zoomed));
      drawn.mark = mark[0] || mark[1] ? [((u - 0.5) * W) / H, w - 0.5] : null;
    } else drawn.mark = null;
    const { day, today } = dayNow();
    const told = { time: timeNow(), day, word: today, read };
    const now = `${Math.floor(told.time * 1440)} ${read(`day ${day}`)} ${today && read(today)}`;
    if (now !== drawn.dial) ((drawn.dial = now), drawn.versions[1]++, paintClock(dial, told));
    return { up: wrist.up, grow: wrist.grow, menu: drawn.menu, wheel: face, clock: dial, versions: drawn.versions, mark: drawn.mark, bend: LENS.bend * (1 - 0.8 * zoomed), sway: sway.now, map: mapped() ? () => drawMap(pose) : null };
  }
  // the valley or the caves in white wire over the whole canvas; where their names stand
  function drawMap(pose) {
    const o = { t: mt, ...gold.view, you: pose, still: reduced, aspect: W / H };
    if (atManor()) return (manorHolo ??= mine.hologram(THREE, renderer)).render(o);
    if (mine?.away) return (caveHolo ??= mine.hologram(THREE, renderer)).render(o);
    return (holo ??= createHolo(THREE, renderer, valley)).render({ ...o, fires: keep.lit(), pod: spot?.pod });
  }
  // your breath for running; looking closely is held by the right mouse button and eases from 0 to 1
  let stamina = createStamina();
  let peering = false;
  let zoomed = 0;
  // how fast the cold lets you walk, what it does to the view, and how near a fire is
  let chill = null;
  // a change in the panel redraws the ground
  for (const type of ['click', 'input']) dev.el.addEventListener(type, () => { needs = true; });
  root.append(el);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: capture, powerPreference: 'high-performance' });
  } catch {
    el.remove();
    return nogl;
  }

  // full screen first, while the keypress still counts
  try {
    const p = fullscreen(el);
    p?.catch?.(() => {});
  } catch {
    // stays a full-window overlay
  }

  const dpr0 = Math.min(window.devicePixelRatio || 1, 2);
  const canFloat = float && renderer.extensions.has('EXT_color_buffer_float');
  const home = cameraBasis(SHAPE.camDist);
  const core = home.fwd.map((v, i) => v + 0.6 * home.right[i]);
  const bodies = loadBodies(THREE, { base: bodiesBase });
  let sky = null;
  try {
    sky = bakeSky(THREE, renderer, {
      size: skySize ?? (Math.min(window.innerWidth, window.innerHeight) < 700 ? 512 : 1024),
      band: new THREE.Vector3(...bandNormal(home)),
      core: new THREE.Vector3(...core),
      float: canFloat,
    });
  } catch {
    // black sky
  }
  const atlas = await glyphAtlas(THREE, dpr0);
  const space = createSpaceRenderer(THREE, renderer, { sky, atlas, float: canFloat, bodies, rocks: rocksFor(window.innerWidth, window.innerHeight) });
  const snapTex = snapshot ? new THREE.CanvasTexture(snapshot) : null;

  const zoom = createZoom({ home: SHAPE.camDist });
  const quality = createQuality();
  const voomClock = createVoomClock(7);
  const zoomVoom = createZoomVoom();
  let asciiOn = Boolean(ascii);
  let skipped = !intro || reduced;
  let W = 1;
  let H = 1;
  let tan = [SHAPE.tanX.wide, SHAPE.tanX.wide];
  let fixed = false;
  let needs = true;
  let t = 0;
  let clock = 0;
  let last = 0;
  let lastDraw = -1e9;
  // the numbers of the dev panel, and when they were last written
  let meter = null;
  let told = -1e9;
  let phase = null;
  let cosmos = null;
  // the music, what first sets a song off, and the songs already heard
  let score = null;
  let firsts = null;
  let songsHeard = new Set();
  let lookedAt = 0;
  let state = { phase: 'done', dist: SHAPE.camDist, target: SHAPE.camDist, scale: quality.scale };
  let timeline = createTimeline({ start: era });
  let cam = home;
  let draws = 0;
  let fade = 1;
  let fadeFrom = -1;
  // the descent: mode, its clock in ms, and what was true at the press
  let mode = 'orbit';
  let mt = 0;
  let tBase = 0;
  let camPress = home;
  let place = null;
  let presses = 0;
  let town = null;
  let clouds = null;
  let building = null;
  // true from the press until the ground is made; whether Escape was pressed meanwhile, and how long the storm has rolled, in ms
  let asked = false;
  let skipping = false;
  let rolling = 0;
  // whether the pod is down already and you come to where you last stood
  let again = false;
  let scene = 'orbit';
  let heard = 'orbit';
  // walking on the surface: the walker, held keys, the touch stick, a look drag and the weather where you stand
  let walker = null;
  // the mine under the lake house: its lift and its cave; when you were put there, and what it was last called
  let mine = null;
  // the lake house's cellar, and its trapdoor
  let cellar = null;
  // the doors in the open that swing
  let swings = null;
  let [rites, struck] = [null, null];
  // the apartment house you can climb
  let tower = null;
  let createMine = null;
  let aloft = null;
  let minePlace = '';
  let rode = false;
  let plan = null;
  let valley = null;
  const held = new Set();
  let stick = null;
  let looking = null;
  // when the browser last let go of the mouse, in ms
  let freedAt = -Infinity;
  // when that shut the map or the wheel, in ms
  let mapShutAt = -Infinity;
  let paused = false;
  let outside = null;
  let fadeAt = Infinity;
  let sentWeather = -1;
  let footsteps = 0;
  let manual = false;
  let lastSurface = 0;
  let pinNow = null;
  // where the pod sets down and you step out, the sounds it has made on the way, and where you stood when last kept
  let spot = null;
  const heardPod = new Set();
  let keptAt = 0;
  let steady = createSteady();
  const settled = introAt(INTRO.end, { home: SHAPE.camDist, reduced });
  bodies.ready.then(() => {
    needs = true;
  });
  const compass = createCompass({
    onGo: (i) => {
      if (mixerOpen() || mode !== 'orbit') return;
      skip();
      goTo(i);
    },
  });
  el.append(compass.el);
  const descendBtn = createDescend({ onGo: () => press() });
  el.append(descendBtn.el);

  // the connected server's name, or null
  const whereNow = () => {
    try {
      return where() || null;
    } catch {
      return null;
    }
  };
  // resting on 3050 once the opening has played
  const atHome = () => phase === 'done' && !timeline.moving && timeline.target === HOME_STOP && Math.abs(timeline.s - HOME_STOP) < 1e-9;
  const say = (text) => {
    said.textContent = text;
  };
  function syncButton() {
    const show = mode === 'orbit' && atHome();
    const p = show ? pinAt(cam, tan, W, H) : null;
    pinNow = p ? [p.x, p.y] : null;
    descendBtn.set({ show, where: whereNow(), still: reduced, at: pinNow, frame: [W, H] });
  }
  // fades the compass and the button; hidden at 0
  function setChrome(c) {
    el.style.setProperty('--chrome', c.toFixed(3));
    compass.el.hidden = c <= 0;
  }

  // how much of the ground is there, 0..1: grown, then dressed
  let grown = 0;
  const loaded = () => (town ? 0.5 + 0.5 * (town.progress ?? 1) : 0.5 * grown);
  // waits for the next frame once this one's share of work is done, and while the ship is elsewhere
  let since = 0;
  async function rest() {
    if (performance.now() - since < (asked && waiting() ? (again ? RUSH : HASTE) : EASE)) return;
    do await new Promise((go) => (requestAnimationFrame(go), setTimeout(go, 60)));
    while (!done && !asked && !atHome());
    if (done) throw new Error('closed');
    since = performance.now();
  }
  // makes the ground ready ahead of time while there is a server to land on
  function ahead() {
    if (building || done || !whereNow() || (world && !world.growTown)) return;
    buildWorld().catch(() => {});
  }
  // builds the town and the cloud layer once, on the land or, if it fails to load, the flat snow; a failed build may be tried again
  function buildWorld() {
    building ??= (async () => {
      const w = world ?? (await loadWorld());
      if (done) return;
      const land = await Promise.resolve(w.land).catch(() => null);
      if (done) return;
      let tw = null;
      try {
        clouds ??= w.createClouds(THREE, renderer);
        const [kept, fell] = [lastPlace.load(player()), lastPlace.pod(player())];

        const how = { small: Math.min(W, H) < 700, kit: true, land, tell: (k) => (grown = k), ...(kept && fell && !kept.below && !kept.manor ? { start: { x: kept.from?.[0] ?? kept.x, z: kept.from?.[1] ?? kept.z, yaw: kept.yaw } } : {}) };
        tw = w.growTown ? await w.growTown(THREE, renderer, how, rest) : w.createTown(THREE, renderer, how);
        if (done) return tw.dispose();
        tw.setSize(W, H);
        if (land && tw.below) ({ createMine } = w.createMine ? w : await import('./mine.js'));
        if (createMine && tw.raise) aloft = await import('./manor.js');
        // whoever wakes in the manor finds it there
        if (aloft && kept?.manor && fell) await tw.raise();
      } catch (e) {
        tw?.dispose();
        throw e;
      }
      town = tw;
      valley = land;
      plan = w.planTown ? w.planTown(TOWN_SEED) : { blocks: [], rubble: [] };
    })().catch((e) => {
      building = null;
      throw e;
    });
    return building;
  }

  // whether the fall is held inside the storm, or the boot screen is up, until there is ground
  const waiting = () => mode === 'descent' && !spot && (again || mt >= holdAt());
  const holdAt = () => (reduced ? DESCENT.reduced / 2 : again ? DESCENT.load : clouds ? DESCENT.hold : DESCENT.thick[0]) * 1000;
  // the button, D or Enter: dives, or starts you up where you last stood, at once while the ground is made; a press during one does nothing
  async function press() {
    if (done || mode !== 'orbit' || mixerOpen() || !atHome()) return;
    const name = whereNow();
    if (!name) return;
    if (asked) return;
    asked = true;
    startDescent(name, { t, cam });
    try {
      await buildWorld();
      if (!world || world.growTown) await Promise.race([town?.ready, new Promise((go) => setTimeout(go, PATIENCE))]);
    } catch (e) {
      console.warn('surface', e);
      if (!done) giveUp();
      return;
    } finally {
      asked = false;
    }
    if (!done && mode === 'descent') setDown();
  }
  // no ground to land on: out of the storm and back to orbit
  function giveUp() {
    say('The surface could not be drawn.');
    mode = 'return';
    mt = (DESCENT.back / 2) * 1000;
    needs = true;
  }

  function startDescent(name, at) {
    place = name;
    again = Boolean(lastPlace.load(player()) && lastPlace.pod(player()));
    rested = lastPlace.rested(player());
    heardPod.clear();
    tBase = at.t;
    spot = null;
    skipping = false;
    rolling = 0;
    camPress = at.cam;
    presses++;
    planetEl.textContent = PLANET.toUpperCase();
    yearEl.textContent = STOPS[HOME_STOP].label;
    showTime();
    laid = null;
    placeEl.style.opacity = '0';
    say(again ? `Starting up on ${PLANET}, ${name} server.` : `Descending to ${PLANET}, ${name} server.`);
    const hadFocus = document.activeElement === descendBtn.button;
    stopWalking();
    mode = 'descent';
    mt = 0;
    scene = again ? 'town' : 'orbit';
    syncButton();
    if (hadFocus) el.focus({ preventScroll: true });
    needs = true;
    draw(0);
  }

  // the ground is there: where the pod comes down the first time, or where you come to with the pod still where it hit
  function setDown() {
    const [kept, fell] = [lastPlace.load(player()), lastPlace.pod(player())];
    again &&= Boolean(kept && fell);
    town?.pod?.(null);
    cellar = valley ? createCellar(valley) : null;
    tower = valley ? createHighrise(valley, { sound: (name) => liftSound(name) }) : null;
    swings = valley ? createSwings(valleySwings(valley), { still: reduced, sound: (name, kind) => cosmos?.door?.(name, kind) }) : null;
    rites = valley ? createRites(ritesOf(valley), { sound: (name) => cosmos?.rite?.(name), tell: (slip) => (show(...slip.split('. ')), say(`${slip}.`)) }) : null;
    struck = null;
    walker = createWalker({ plan: plan ?? undefined, land: valley, trunks: town?.trunks ?? null, deck: town?.deck ?? null, under: cellar && either(either(cellar, tower), swings), ...FIRST });
    const estate = createMine && valley && aloft ? aloft.createManor({ land: valley, top: walker, slip: (o) => doors.slip(o), there: town.raised, marks: town.manorMarks, things: () => town.manorLife.things, still: reduced, play: (of) => cosmos?.tune?.(of), sound: (name, kind) => cosmos?.door?.(name, kind) }) : null;
    mine = createMine && valley ? createMine({ land: valley, top: walker, manor: estate }) : null;
    if (estate) mine = aloft.eitherWay(mine, estate);
    doors = valley ? createDoors({ walker, still: reduced, sound: (name, kind) => cosmos?.door?.(name, kind), through: wentThrough, feet: (q) => (q.storey === undefined ? undefined : tower.base + q.storey * HIGH.floor), on: (q) => q.storey === undefined || q.storey === tower.storeyOf(walker.pose.pos[1] - WALK.eye) }) : null;
    charted = lastPlace.chart(player());
    planned = lastPlace.plan(player());
    firsts = createFirsts(valley);
    songsHeard = new Set(lastPlace.heard(player()));
    tongue.know(lastPlace.told(player()));
    town?.cage?.(0);
    town?.hatch?.(0);
    minePlace = '';
    if (again) {
      spot = { pod: fell };
      town?.pod?.({ ...fell, fall: 0, hatch: 1, burn: 0 });
      const under = kept.manor ? mine?.manor && mine : kept.below && mine;
      const at = under ? (kept.manor ? mine.manor.door : mine.door) : kept.below || kept.manor ? FIRST : clearNear(walker, kept);
      walker.place(at.x, at.z, at.yaw, kept.feet);
      doors?.take(kept.from);
      if (under) mine.enter(kept);
    } else {
      walker.place(FIRST.x, FIRST.z, FIRST.yaw);
      spot = touchdown(walker, valley, FIRST);
      walker.place(spot.out.x, spot.out.z, spot.out.yaw);
    }
    if (!jumps.length) dev.places((jumps = [...stops(valley), ...(tower ? [{ id: 'tower', name: 'lookout on the roof', group: 'the stacks', ...tower.top }] : []), ...(mine ? [{ id: 'cellar', name: 'lake house cellar', group: 'the lake', ...cellar.spot }, { id: 'cave', name: 'the cave', group: 'under the ground', x: 0, z: 3, yaw: Math.PI, below: true }, { id: 'cathedral', name: 'cathedral', group: 'under the ground', x: 0, z: 74, yaw: Math.PI, below: true }, ...mine.tunnels.map((t) => ({ ...t, group: 'under the ground' }))] : []), ...(mine?.manor ? aloft.manorStops() : []), ...(doors ? roomStops() : [])].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))));
    stamina = createStamina();
    needs = true;
    if (skipping) skipDown();
  }
  // you stand on the other side of a door: in room q, or out again
  function wentThrough(q, way) {
    needs = true;
    if (q) return show(q.name.replace(/^./, (c) => c.toUpperCase())), say(`You are inside ${q.name}. E at the door takes you out again.`);
    say(way === 'down' ? 'You are in the hall of the lift down to the caves.' : 'You are outside, where you stood.');
  }
  // straight to the ground
  function skipDown() {
    cosmos?.skipDive();
    mt = (reduced ? DESCENT.reduced : again ? DESCENT.woke : DESCENT.end) * 1000;
    draw(0);
  }

  // whose place is kept, or null
  function player() {
    try {
      return who() || null;
    } catch {
      return null;
    }
  }
  // keeps where you stand
  function keepPlace() {
    if (mode !== 'surface' || !walker) return;
    keptAt = performance.now();
    if (mine?.kept) return lastPlace.save(player(), mine.kept);
    if (mine?.rising) return lastPlace.save(player(), mine.rising);
    const p = walker.pose;
    lastPlace.save(player(), { x: p.pos[0], z: p.pos[2], yaw: p.yaw, pitch: p.pitch, from: doors?.kept, feet: p.pos[0] > FAR ? p.pos[1] - WALK.eye : tower?.feet(p.pos, WALK.eye) });
  }
  function land() {
    mode = 'surface';
    bootText(0);
    setChrome(0);
    placeEl.style.opacity = '1';
    fadeAt = mt + 4000;
    landedAt = mt;
    if (!again) lastPlace.keepPod(player(), spot.pod);
    dayTold = 0;
    lastSurface = performance.now();
    outside = weatherNow();
    keep.start({ town, land: valley, walker });
    chill = keep.step(mt, { weather: outside.w, shelter: outside.shelter, hold: dev.state.heat });
    showHud();
    say(`${again ? 'Awake' : 'Landed'} on ${PLANET}, ${place} server. W A S D or the arrow keys walk, click to hold the mouse and look, hold the right button to look closer, M opens the map, Tab opens the wheel of lights and survival, H empties your hand, Escape pauses. Weather: ${describe(outside.w).replaceAll(' · ', ', ')}. Keep warm: E picks up sticks and feeds fires, F builds one.`);
  }

  // the clock in seconds that the weather and the title card's Galactic Standard Time follow
  function clockNow() {
    try {
      const s = weatherClock();
      if (Number.isFinite(s)) return s;
    } catch {
      // a clock that throws falls back to the real one
    }
    return Date.now() / 1000;
  }
  // the title card's Galactic Standard Time, written only when its second changes
  function showTime() {
    const text = gst(new Date(Math.floor(clockNow()) * 1000));
    if (gstEl.textContent !== text) gstEl.textContent = text;
  }
  // the clock the sky and the days follow: ahead by what you have rested
  let rested = 0;
  // when the pause began; until it ends the sky stands still
  let pausedAt = 0;
  const skyClock = () => (paused ? pausedAt : clockNow()) + rested;
  // the time of day: the dev panel's, or the clock's
  const timeNow = () => dev.state.time ?? dayTime(skyClock());
  // the electromagnetic sky: the dev panel's preset, or the clock's
  const emNow = () => emAt(skyClock(), { level: dev.state.em });
  // opens or shuts the dev panel, freeing the mouse to use it
  function toggleDev(on = !dev.open) {
    dev.show(on);
    if (on) toggleMap(false);
    if (on) freeMouse();
    needs = true;
  }
  // raises your wrist until its map fills the view, or puts it away
  function toggleMap(on = wrist.goal !== 'map') {
    if (!on && !wrist.open && !gold.open && !wheel.open) return;
    if (on && mine?.away && !mapped()) {
      const of = mine.manor?.away ? 'manor' : 'mine';
      show(`No map of the ${of}`, of === 'manor' ? 'a computer in its cellar has one' : '');
      return say(of === 'manor' ? 'There is no map of the manor yet. A computer in its cellar has one.' : 'There is no map of the mine yet.');
    }
    if (on && !valley) return say('There is no map of this ground.');
    wheel.show(false);
    if (on) {
      dev.show(false);
      standStill();
      say(`The map of the ${atManor() ? 'manor' : mine?.away ? 'caves' : 'valley'} in white wire. M or Escape puts it away.`);
    } else if (gold.open) toggleGold(false);
    wrist.want(on ? 'map' : null);
    needs = true;
  }
  // lets go of the walk
  function standStill() {
    held.clear();
    stick = null;
    stickEl.hidden = true;
    peering = false;
  }
  // the gold map over the whole view, from the pod's terminal or your wrist; you stand still at it
  function toggleGold(on = !gold.open) {
    if (on && !valley) return say('There is no map of this ground.');
    if (on) {
      dev.show(false);
      standStill();
      gold.of(atManor() ? 'manor' : mine?.away ? 'cave' : 'valley');
      if (wrist.goal !== 'map') say(`The map of the ${atManor() ? 'manor' : mine?.away ? 'caves' : 'valley'} in white wire. E or Escape puts it out.`);
    } else if (wrist.goal === 'map') wrist.want(null);
    gold.show(on);
    el.classList.toggle('term-game--gold', on);
    needs = true;
  }
  // which day of yours it is, and what the sky says of it
  const dayNow = () => {
    const seed = seedOf(place ?? '');
    return { day: lastPlace.day(player(), dayAt(skyClock(), seed).n), ...outlook(skyClock(), seed) };
  };
  // each morning, and a while after landing, the day and its weather across the view
  let dayTold = 0;
  function tellDay() {
    if (mt - landedAt < 5200 || mt < hushed || unsaid || arrive.busy(mt) || keep.busy || dayTime(skyClock()) < 0.25) return;
    const d = dayNow();
    if (d.day === dayTold) return;
    dayTold = d.day;
    show(`Day ${d.day}`, d.today);
    say(`Day ${d.day}: ${d.today}. Tomorrow ${d.tomorrow}.`);
  }
  // the meteor shower that comes to each player once: seconds into it, or null
  let shower = null;
  let falling = null;
  let shown = null;
  let burst = 0;
  function meteorsNow(out) {
    shower ??= createShower({ load: () => lastPlace.shower(player()), save: (s) => lastPlace.keepShower(player(), s) });
    let t = shower.at(skyClock(), { out });
    // the panel's own, whenever you like, in the dark
    if (dev.state.shower) {
      if (shown === null) {
        shown = mt;
        if (skyAt(timeNow()).stars < 0.6) dev.state.time = 0.9;
      }
      t = (mt - shown) / 1000;
      if (t > SHOWER.long) (dev.showers(false), (t = null));
    }
    if (!dev.state.shower) shown = null;
    if (t !== null && falling === null && out) (show('A meteor shower', 'the whole sky is falling'), say('A meteor shower fills the whole sky with colour.'));
    // each fireball is heard a while after it bursts
    const past = t === null ? 0 : FIREBALLS.filter((b) => t > b.t + b.life + 1.6).length;
    if (past > burst && out) cosmos?.rumble?.(0.4);
    burst = past;
    falling = t;
  }
  // the weather where you stand: the server's sky by the clock, and how much the blocks nearby shelter you
  function weatherNow() {
    const live = weatherAt(skyClock(), seedOf(place ?? ''));
    const w = clearedBy(clearedBy(dev.state.weather ? { ...live, ...dev.state.weather } : live, emNow()), falling === null ? null : { aurora: 0.45 + 0.55 * strengthAt(falling) });
    const p = walker ? walker.pose.pos : [0, 0, 0];
    return { w, shelter: doors?.room ? 0.12 : tower?.cover(p) ? 0.3 : shelterAt(p[0], p[2], w.dir, plan?.blocks ?? []) };
  }
  // which way the pod lies from you, clockwise from north, or null where that means nothing
  function homeward() {
    const { pos } = outThere();
    const p = spot?.pod;
    return !p || mine?.away || Math.hypot(p.x - pos[0], p.z - pos[2]) < 3 ? null : Math.atan2(p.x - pos[0], pos[2] - p.z);
  }
  function showHud() {
    // a room is built facing its own way, so its door sets which way north is
    const heading = -(mine?.away ? mine.walker.pose.yaw : doors?.room ? outThere().yaw + walker.pose.yaw - Math.PI : walker.pose.yaw);
    hud.update({ tabbed: wheel.open, song: score?.now ?? null, home: homeward(), heading, ...keep.now, stamina: stamina.level, winded: stamina.winded, weather: outside.w, yaw: mine?.away ? mine.walker.pose.yaw : outThere().yaw, lamp: inHand.now.item === 'lamp' ? inHand.now.oil : null });
  }
  const running = () => held.has('ShiftLeft') || held.has('ShiftRight');
  // what the keys and the stick ask for: forward, sideways, turning and running
  function inputNow() {
    const k = (c) => (held.has(c) ? 1 : 0);
    const clamp1 = (x) => Math.max(-1, Math.min(1, x));
    return {
      fwd: clamp1(k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown') - (stick ? stick.dy : 0)),
      side: clamp1(k('KeyD') - k('KeyA') + (stick ? stick.dx : 0)),
      turn: k('ArrowRight') - k('ArrowLeft'),
      run: running(),
      ...(dev.state.fly && { fly: true, swift: dev.state.pace, up: k('Space') - k('KeyC') }),
    };
  }
  // lets go of every key, the stick, any look drag and the mouse
  function stopWalking() {
    held.clear();
    stick = null;
    looking = null;
    peering = false;
    stickEl.hidden = true;
    freeMouse();
  }
  // true while the view holds the mouse
  const mouseHeld = () => document.pointerLockElement === el;
  // locks with the mouse's own movement, unsmoothed, where the browser can
  const lock = (o) => {
    try {
      return el.requestPointerLock?.(o);
    } catch {
      return null;
    }
  };
  // asks the browser to hold the mouse; drag to look still works if it says no
  function holdMouse() {
    if (mouseHeld()) return;
    lock({ unadjustedMovement: true })?.catch?.((e) => (e?.name === 'NotSupportedError' ? lock()?.catch?.(() => {}) : null));
  }
  function freeMouse() {
    if (mouseHeld()) document.exitPointerLock?.();
  }
  const onLockChange = () => {
    looking = null;
    steady = createSteady();
    if (mouseHeld()) return;
    freedAt = performance.now();
    // the browser letting go of the mouse on the ground pauses
    if (gold.open || wheel.open || wrist.goal) {
      toggleMap(false);
      mapShutAt = freedAt;
    } else if (!mixerOpen() && !dev.open) pause();
  };
  // the pause menu on the ground: the walk and its clock stop, and the mouse goes free
  function pause() {
    if (paused || mode !== 'surface') return;
    paused = true;
    stopWalking();
    dev.show(false);
    toggleMap(false);
    pausedAt = clockNow();
    cosmos?.pause(true);
    score?.pause(true);
    pauseEl.hidden = false;
    // nothing of the wheel or the readouts stays over the menu
    el.classList.add('is-paused');
    wheel.show(false);
    wrist.drop();
    needs = true;
    pauseEl.querySelector('.term-pause__resume').focus({ preventScroll: true });
    tellMenu();
    say('Paused. Escape resumes.');
  }
  // the menu's words, turning into English while it is up
  const menuWords = [...pauseEl.querySelectorAll('.term-pause__title, button')].map((b) => [b, b.textContent]);
  function tellMenu() {
    for (const q of menuWords) {
      if (q[0].classList.contains('term-pause__words')) q[1] = tongue.stays === 'japanese' ? 'words: japanese' : 'words: japanese, then english';
      const now = read(q[1]);
      if (q[0].textContent !== now) q[0].textContent = now;
    }
    if (paused && !pauseEl.hidden) requestAnimationFrame(tellMenu);
  }
  // whether words stay Japanese or turn into English
  function turnWords() {
    tongue.stays = tongue.stays === 'japanese' ? 'english' : 'japanese';
    lastPlace.keepWords(tongue.stays);
    const said = tongue.stays === 'japanese' ? 'Words on screen: always Japanese' : 'Words on screen: Japanese the first time, then English';
    pauseEl.querySelector('.term-pause__words').setAttribute('aria-label', said);
    say(`${said}.`);
  }
  function resume(hold = false) {
    if (!paused) return;
    paused = false;
    rested -= clockNow() - pausedAt;
    cosmos?.pause(false);
    score?.pause(false);
    pauseEl.hidden = true;
    el.classList.remove('is-paused');
    el.focus({ preventScroll: true });
    if (hold) holdMouse();
    needs = true;
  }
  // from the ground back up to orbit
  function goUp() {
    keepPlace();
    resume();
    toggleMap(false);
    dev.show(false);
    arrive.clear();
    unsaid = '';
    stopWalking();
    keep.hide();
    hud.hide();
    zoomed = 0;
    mode = 'return';
    mt = 0;
    draw(0);
  }
  // the snow you land in is what the weather has left, unless the debug panel sets it
  let laid = null;
  function laySnow() {
    const want = dev.state.depth ?? 'live';
    if (want === 'live' && laid === 'live') return;
    town.lay?.(want === 'live' ? laidBy(skyClock(), seedOf(place ?? '')) : want);
    laid = want;
  }
  let landedAt = 0;
  // the day is not told before this moment
  let hushed = 0;
  // the air of the manor and the way to it, in degrees: cold by the door, warm above
  const manorAir = () => (mine.where === 'manor' ? (mine.manor.room === 'out' ? 17 : 21) : mine.where === 'cellar' ? 14 : 7);
  // the lightning over it, and its thunder a while after
  let stroke = null;
  function storm() {
    if (reduced) return 0;
    const l = aloft.lightning(mt / 1000);
    if (l.n >= 0 && l.late >= 0 && l.late < 1 && stroke !== l.n) (stroke = l.n), cosmos?.rumble(mine.manor.room === 'out' ? 0.9 : 0.35);
    return l.flash;
  }
  // one frame in the mine or the manor: riding a lift, or walking about
  function mineFrame(dt, ask) {
    const manor = Boolean(mine.manor?.away);
    if (mine.nearManor) town.raise?.();
    const v = mine.step(dt, { ...ask, fly: ask.fly && mine.where !== 'cage', pace: chill?.pace ?? 1 }, { reduced });
    if (!mine.away) (say(`You are up at ${mine.names[mine.at]}.`), (minePlace = ''), (hushed = mt + 6000));
    if (dt > 0) stamina.step(dt, { run: ask.run && v.speed > 1, moving: v.speed > 0.2, cold: 1 - keep.heat });
    zoomed = reduced ? +peering : zoomed + (+peering - zoomed) * (1 - Math.exp(-dt / 0.12));
    if (Math.abs(zoomed - peering) < 0.002) zoomed = +peering;
    meteorsNow(false);
    outside = weatherNow();
    // no weather of the valley's reaches the manor
    if (manor) outside = { ...outside, shelter: 0.1, w: { ...outside.w, temp: manorAir(), wind: 2.5, gust: 0.3, snow: 0 } };
    if ((gold.open || wrist.goal === 'map') && !mapped()) toggleMap(false);
    chill = keep.step(mt, { weather: outside.w, below: manor ? manorAir() : true, hold: dev.state.heat, idle: mixerOpen() || gold.open });
    if (dt > 0 && performance.now() - keptAt > KEEP_EVERY) keepPlace();
    const called = manor ? mine.manor.place : mine.where !== 'below' ? '' : mine.tunnel ? `The tunnel to ${mine.names[mine.tunnel]}` : v.pos[2] > 74 ? 'The black cathedral' : 'The cave under the lake';
    // the manor's places are only spoken, never written over the view
    if (called && called !== minePlace) (manor || show(called), say(`${called}.`));
    if (called) minePlace = called;
    if (called && !manor) gold.seen(mine.tunnel ?? (v.pos[2] > 74 ? 'cathedral' : ''));
    tellPlace();
    if (!manor) town.cage(v.depth, v.lamp, v.lift, v.works);
    for (const s of dt > 0 ? v.steps : []) {
      const ground = mine.where === 'cage' ? 'metal' : mine.underfoot(s.x, s.z);
      if (mine.where !== 'cage') tread(s, ground, town, manor ? 'manor' : true);
      if (cosmos?.step({ run: ask.run, ground, side: s.side })) footsteps++;
    }
    const raised = gold.open && wrist.goal !== 'map' ? null : wristNow(dt, v);
    if ((gold.open || wrist.goal === 'map') && !reduced) gold.drift(dt);
    const look = { hand: handNow(dt, 0, v.speed), wrist: raised, pos: v.pos, yaw: v.yaw, pitch: v.pitch, t: mt, still: reduced, ascii: asciiOn, zoom: zoomed, cold: chill.cold };
    if (gold.open) {
      gold.names(drawMap(v), W, H, LENS.bend);
      town.dither?.({ t: mt, still: reduced, dots: asciiOn, lens: 1 });
    } else if (v.scene === 'manor') town.above({ ...look, cage: v.cage, doors: v.doors, flash: storm(), cold: doors.dark ? { ...chill.cold, dark: Math.max(doors.dark, chill.cold.dark) } : chill.cold });
    else if (v.scene === 'cave') town.below({ ...look, lift: v.lift, depth: v.depth, swing: v.lamp, works: v.works, weather: outside.w, time: timeNow() });
    else town.render({ ...look, weather: outside.w, shelter: outside.shelter, time: timeNow(), em: emNow(), inside: true });
    const glides = town.glides ?? [0, 0];
    for (const i of [0, 1]) if (glides[i] > glided[i]) cosmos?.glide?.(i ? 'mist' : 'slide');
    glided = glides;
    placeEl.style.opacity = '0';
    showHud();
  }
  // how often the laboratory's doors and sprays had moved a frame ago
  let glided = [0, 0];
  // the snow on your boots, and what each footfall leaves: a print in the snow, or a few on a floor until they are clean
  let caked = 0;
  function tread(s, ground, town, below = false) {
    if (ground === 'deep' || ground === 'packed') {
      caked = 1;
      if (below === 'manor') town.press?.(s, ground === 'deep' ? 1 : 0.6);
      else town.print(s.x, s.z, s.yaw, s.side);
    } else if (caked > 0.05) {
      // asphalt and wet earth take it off the boots at once and show no print
      if (ground === 'road' || ground === 'earth') caked *= 0.4;
      else if (ground !== 'ice') town.track?.(s, caked, below);
      caked = caked < 0.4 ? 0 : caked * 0.72;
    }
  }
  // one frame on the surface: walk, read the sky, draw, and leave a print and a crunch at each footfall
  function walkFrame(dt) {
    if (mixerOpen()) stopWalking();
    dev.tick(dt, dayTime(skyClock()));
    el.classList.toggle('is-clean', dev.state.clean);
    if (dev.open) dev.at(mine?.away ? mine.view() : walker.pose);
    if (dt > 0) doors?.step(dt);

    const ask = gold.open || wrist.goal === 'map' || doors?.busy ? { fwd: 0, side: 0, turn: 0, run: false } : inputNow();
    if (dev.state.breath) stamina = createStamina();
    ask.run &&= stamina.can;
    if (mine?.away) return mineFrame(dt, ask);
    if (tower && dt > 0) tower.step(dt, walker.pose.pos, WALK.eye);
    let pose = dt > 0 ? walker.step(dt, { ...ask, pace: chill?.pace ?? 1, mire: town.mire }, { reduced }) : walker.pose;
    if (dt > 0) stamina.step(dt, { run: ask.run && pose.speed > 1, moving: pose.speed > 0.2, cold: 1 - keep.heat });
    zoomed = reduced ? +peering : zoomed + (+peering - zoomed) * (1 - Math.exp(-dt / 0.12));
    if (Math.abs(zoomed - peering) < 0.002) zoomed = +peering;
    const room = doors?.room ?? null;
    if (dt > 0) meteorsNow(outside.shelter > 0.2 && !cellar?.holds(pose.pos) && !room);
    outside = weatherNow();
    if (dt > 0) tellDay();
    if (cellar) cellar.step(dt);
    if (tower) {
      const [lx, lz] = tower.local(pose.pos[0], pose.pos[2]);
      town.entrance?.(tower.front);
      town.hoist?.(tower.lift, tower.storeyOf(pose.pos[1] - WALK.eye), Math.abs(lx) < 16 && Math.abs(lz) < 24);
    }
    if (swings?.step(dt)) (town.swings?.(swings), (needs = true));
    // the horns of the fire tower, morning and evening
    const [was, now] = [struck, timeNow()];
    struck = now;
    const tune = was !== null && !mine?.away && chimeAt(was, now);
    if (tune) cosmos?.chime?.(tune, Math.hypot(walker.pose.pos[0] - HORNS.x, walker.pose.pos[2] - HORNS.z));
    const down = cellar?.holds(pose.pos) ?? false;
    if (cellar) town.hatch?.(cellar.open, down);
    if (mine) (mine.lift.step(dt), town.cage(0, mine.lift.swing, mine.at, { arm: mine.lift.arm, gate: mine.lift.gate, way: 0 }));
    // the manor is made while you walk up to its gate
    if (mine?.manor?.near(pose.pos[0], pose.pos[2])) town.raise();
    const came = valley && !room ? gold.visit(pose.pos[0], pose.pos[2]) : null;
    if (came && !keep.busy) {
      show(came.name.replace(/^./, (c) => c.toUpperCase()));
      say(`${came.name.replace(/^./, (c) => c.toUpperCase())}.`);
    }
    chill = keep.step(mt, { weather: outside.w, shelter: outside.shelter, run: ask.run && pose.speed > 1, hold: dev.state.heat, idle: mixerOpen() || gold.open, below: cellar?.holds(pose.pos) ?? false });
    if (dt > 0 && performance.now() - keptAt > KEEP_EVERY) keepPlace();
    if (keep.busy) pose = walker.pose;
    if (dt > 0 && pose.swing && !down && !room) town.wade?.(pose.swing, pose.speed);
    for (const s of dt > 0 ? pose.steps : []) {
      const ground = down ? 'stone' : (town.underfoot?.(s.x, s.z) ?? 'packed');
      tread(s, ground, town);
      if (cosmos?.step({ run: ask.run, ground, side: s.side })) footsteps++;
      if (ground === 'ice') cosmos?.ice(1, ask.run ? 1 : 0.6);
      fadeAt = Math.min(fadeAt, mt);
    }
    tellPlace();
    const raised = gold.open && wrist.goal !== 'map' ? null : wristNow(dt, outThere());
    if (gold.open || wrist.goal === 'map') if (!reduced) gold.drift(dt);
    if (gold.open) {
      gold.names(drawMap(outThere()), W, H, LENS.bend);
      town.dither?.({ t: mt, still: reduced, dots: asciiOn, lens: 1 });
    } else town.render({ hand: handNow(dt, room ? 0 : chill.wind, pose.speed), wrist: raised, shower: falling, pos: pose.pos, yaw: pose.yaw, pitch: pose.pitch, t: mt, still: reduced, weather: outside.w, shelter: outside.shelter, ascii: asciiOn, time: timeNow(), em: emNow(), cold: doors?.dark ? { ...chill.cold, dark: Math.max(doors.dark, chill.cold?.dark ?? 0) } : chill.cold, zoom: zoomed });
    // passed out or rested, you start up again
    if (chill.boot) {
      clouds?.render({ lids: chill.boot.lids, t: mt });
      if (chill.boot.grain) town.dither({ t: mt, grain: chill.boot.grain });
    }
    bootText(chill.boot?.log ?? 0);
    placeEl.style.opacity = String(Math.max(0, Math.min(1, 1 - (mt - fadeAt) / 800)));
    if (+placeEl.style.opacity > 0) showTime();
    showHud();
  }

  // the dive from orbit, in the ASCII look when it is on
  function diveFrame(d) {
    const tt = tBase + mt;
    cam = shaken(diveCamera(d.u, { home: camPress }), reduced ? 0 : d.shake, mt);
    space.render({ t: tt, cam, tan, clumps: clumps(tt / 1000, NCLUMP), ascii: asciiOn, intro: settled, snap: snapTex, era: eraAt(HOME_STOP) });
  }

  // coming to where you last stood, above ground or below
  function wakeFrame(d) {
    const v = mine?.away ? mine.view() : null;
    const pose = v ?? walker.pose;
    const eye = reduced ? { pos: pose.pos, yaw: pose.yaw, pitch: pose.pitch } : wakeCamera(d, pose, mt);
    if (v?.scene === 'manor') town.above({ ...eye, t: mt, still: reduced, cage: v.cage, doors: v.doors });
    else if (v?.scene === 'cave') town.below({ ...eye, t: mt, still: reduced, lift: v.lift, depth: v.depth, swing: v.lamp, works: v.works, weather: weatherNow().w, time: timeNow() });
    else town.render({ ...eye, t: mt, still: reduced, weather: weatherNow().w, time: timeNow(), em: emNow() });
  }
  // what your self-test says of you, read once as it starts
  let woke = null;
  function bootText(k) {
    if (k <= 0) {
      if (woke) wakeEl.show(null);
      woke = null;
      return;
    }
    if (!woke) {
      const up = mode === 'surface';
      const at = up ? { x: walker.pose.pos[0], z: walker.pose.pos[2], below: mine?.away } : (lastPlace.load(player()) ?? FIRST);
      woke = { day: dayNow().day, place: at.manor ? 'the manor' : at.below ? 'the cave' : (roomAt(at.x, at.z)?.name ?? nameAt(at.x, at.z)), server: place ?? '', user: player() ?? 'cyn', temp: weatherNow().w.temp, heat: up ? (keep.heat ?? 1) : 1, load: up ? null : 0 };
    }
    const brief = woke.load === null;
    if (!brief) woke.load = spot ? 1 : Math.max(woke.load, 0.99 * loaded());
    // the log runs up to where it waits for the ground, then hands over to the picture
    const [log, hold] = brief ? [AWAKE.short, 0.6 * AWAKE.short] : [AWAKE.long, DESCENT.load];
    wakeEl.show({ s: brief ? k * log : Math.max(rolling, mt) / 1000, hold, end: Math.max(0, (k * log - hold) / (log - hold)), rate: 1 / (log - hold) }, woke);
  }

  // starting up, heard as the text begins and as the picture comes on
  function wakeSounds(d) {
    if (reduced) return;
    for (const [name, on] of [['boot', d.log > 0], ['picture', d.lids < 1]]) if (on && !heardPod.has(name)) (heardPod.add(name), cosmos?.pod?.(name));
  }
  // nothing to see yet
  const ink = new THREE.Color();
  function blackOut() {
    const a = renderer.getClearAlpha();
    renderer.getClearColor(ink);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.setClearColor(ink, a);
  }
  // the pod's engines, its touchdown and its hatch, each heard once
  function podSounds(d) {
    if (reduced) return;
    for (const [name, on] of [['burn', d.burn > 0.05 && d.fall > 0], ['thud', d.jolt > 0], ['hatch', d.hatch > 0]]) {
      if (!on || heardPod.has(name)) continue;
      heardPod.add(name);
      cosmos?.pod?.(name);
    }
  }
  // a frame of the descent, the surface or the way back up
  function drawWorld(dt) {
    el.classList.add('term-game--below');
    if (town) laySnow();
    if (mode === 'descent') {
      if (!spot) mt = Math.min(mt, holdAt());
      const d = descentAt(mt / 1000, { reduced, again });
      rolling += dt * 1000;
      setChrome(d.chrome);
      if (again) wakeSounds(d);
      if (again && !spot) blackOut();
      if (d.scene === 'orbit') diveFrame(d);
      else if (spot && again) wakeFrame(d);
      else if (spot) {
        podSounds(d);
        town.pod?.(podAt(d, spot));
        town.render({ ...podCamera(d, spot, mt), t: mt, still: reduced, weather: weatherNow().w, time: timeNow(), em: emNow() });
      }
      clouds?.render({ cloud: d.cloud, thick: d.thick, white: d.white, heat: d.heat, lids: d.lids, t: rolling });
      // below the clouds the ASCII look dithers the town and the clouds together
      if ((asciiOn || d.grain) && d.scene === 'town' && spot) town.dither({ t: mt, still: reduced, grain: d.grain });
      bootText(again ? d.log : 0);
      placeEl.style.opacity = d.title.toFixed(3);
      if (d.title > 0) showTime();
      scene = d.scene;
      if (d.done) land();
      return;
    }
    if (mode === 'surface') {
      walkFrame(dt);
      return;
    }
    bootText(0);
    const r = returnAt(mt / 1000);
    if (r.scene === 'town') {
      const p = walker?.pose;
      const v = mine?.away ? mine.view() : null;
      if (v?.scene === 'manor') town.above({ pos: v.pos, yaw: v.yaw, pitch: v.pitch, t: mt, still: reduced, cage: v.cage, doors: v.doors });
      else if (v?.scene === 'cave') town.below({ pos: v.pos, yaw: v.yaw, pitch: v.pitch, t: mt, still: reduced, lift: v.lift, depth: v.depth, swing: v.lamp, works: v.works, weather: outside?.w, time: timeNow() });
      else town.render(p ? { pos: p.pos, yaw: p.yaw, pitch: p.pitch, t: mt, still: reduced, weather: outside?.w, shelter: outside?.shelter ?? 1, time: timeNow(), em: emNow() } : { pos: [0, 1.1, 0], yaw: 0, pitch: FIRST.pitch, t: mt, still: reduced, time: timeNow(), em: emNow() });
      placeEl.style.opacity = (1 - r.white).toFixed(3);
    } else {
      placeEl.style.opacity = '0';
      setChrome(1);
      drawOrbit(dt);
    }
    clouds?.render({ white: r.white, t: mt });
    if (asciiOn && r.scene === 'town') town.dither({ t: mt, still: reduced });
    scene = r.scene;
    if (r.done) {
      mode = 'orbit';
      el.classList.remove('term-game--below');
      say(`Back in orbit, ${STOPS[HOME_STOP].label}.`);
      needs = true;
    }
  }

  // Sets off towards stop i
  function goTo(i) {
    const to = Math.min(STOPS.length - 1, Math.max(0, i));
    if (to === timeline.target) return;
    const dir = Math.sign(to - timeline.s);
    timeline.go(to);
    cosmos?.voom(0.7, dir * 0.5);
    if (reduced) fadeFrom = performance.now();
    needs = true;
  }

  // Sets the view to w×h CSS px
  function setSize(w, h) {
    W = Math.max(1, w);
    H = Math.max(1, h);
    space.setSize(W, H, Math.min(window.devicePixelRatio || 1, 2));
    const tx = W >= H ? SHAPE.tanX.wide : SHAPE.tanX.tall;
    tan = [tx, (tx * H) / W];
    town?.setSize(W, H);
    wakeEl.setSize(W, H, Math.min(window.devicePixelRatio || 1, 2));
    needs = true;
  }

  function draw(dt) {
    draws++;
    if (mode === 'orbit') drawOrbit(dt);
    else drawWorld(dt);
    syncButton();
  }

  function drawOrbit(dt) {
    const st = introAt(skipped ? INTRO.end : t / 1000, { home: SHAPE.camDist, reduced });
    let d;
    if (st.phase === 'done') d = zoom.step(dt, reduced);
    else {
      d = st.dist;
      zoom.set(d);
    }
    if (st.phase !== phase) {
      if (cosmos && st.phase !== 'done') cosmos.cue(st.phase);
      el.classList.toggle('term-game--intro', st.phase !== 'done');
      phase = st.phase;
    }
    el.style.setProperty('--power', st.power.toFixed(3));
    const prev = timeline.s;
    timeline.step(dt, reduced);
    const s = timeline.s;
    for (const ev of crossed(prev, s)) {
      if (ev === 'burst') cosmos?.rumble();
      else if (ev === 'feed') cosmos?.rise(SEG[2] / timeline.speed);
    }
    const e = eraAt(s);
    compass.set({ s, target: timeline.target, moving: timeline.moving });
    const b = bob(t / 1000, d, reduced);
    const q = tremor(t / 1000, e.shake, d, reduced);
    cam = cameraBasis(d * b.scale, { up: b.up + q.up, side: b.side + q.side, roll: b.roll + q.roll });
    const shown = fade < 1 ? { ...st, scene: st.scene * fade } : st;
    space.render({ t, cam, tan, clumps: clumps(t / 1000, NCLUMP), ascii: asciiOn, intro: shown, snap: snapTex, era: e });
    state ={ phase: st.phase, dist: d, target: zoom.target, scale: quality.scale };
  }

  // Starts or stops the sound with the page's sound switch
  // how loud the nearest fire is, 0..1
  const fireNear = () => mine?.manor?.away ? manorFire() : mine?.away ? 0 : keep.lit().reduce((k, f) => Math.max(k, f.level * Math.max(0, 1 - Math.hypot(f.x - walker.pose.pos[0], f.z - walker.pose.pos[2]) / 16)), 0);
  // the nearest of the manor's own fires on your floor
  function manorFire() {
    const [x, y, z] = mine.walker.pose.pos;
    return mine.where === 'cage' ? 0 : (town.manorLife?.fires ?? []).reduce((k, f) => (Math.abs(f.y - y) > 4 ? k : Math.max(k, Math.min(1, 1.6 * f.size) * Math.max(0, 1 - Math.hypot(f.x - x, f.z - z) / 13))), 0);
  }
  // what the crows say: each time they are startled, and now and then by themselves
  let cawed = 0;
  let nextCaw = 0;
  function crows() {
    const n = town.manorLife?.caws ?? 0;
    const near = mine.where === 'manor' ? (mine.manor.room === 'out' ? 1 : 0.16) : 0;
    if (!near) return void (cawed = n);
    if (n > cawed) (cosmos.caw?.(near, 4), (cawed = n), (nextCaw = clock + 7));
    else if (clock > nextCaw) (nextCaw && cosmos.caw?.(0.45 * near, 2), (nextCaw = clock + 6 + 16 * Math.random()));
  }
  function syncAudio(dt) {
    let a = null;
    try {
      a = audio();
    } catch {
      a = null;
    }
    if (a && !cosmos) {
      cosmos = createCosmos(a.AC, a.out, { bed: a.bed ?? null, wind: () => a.blizzard ?? null, steps: () => a.steps ?? null, door: () => a.door ?? null, later: (k) => a.later?.(k) ?? null });
      heard = 'orbit';
      sentWeather = -1;
      if (phase && phase !== 'done') cosmos.cue(phase);
    } else if (!a && cosmos) {
      cosmos.stop();
      cosmos = null;
      score?.close();
      score = null;
    }
    if (a?.music && !score) score = createScore(a.AC, a.music, a.songs);
    if (!cosmos) return;
    playMusic();
    clock += dt / 1000;
    if (phase === 'warp' || phase === 'arrive' || phase === 'done') cosmos.start();
    if (phase !== 'done') return;
    // the dive, the surface wind, and the drone again back in orbit
    const want = mode === 'orbit' || (mode === 'return' && scene === 'orbit') ? 'orbit' : mode === 'descent' && scene === 'orbit' ? 'dive' : 'surface';
    if (want !== heard) {
      if (want === 'dive') {
        if (heard === 'orbit' && !reduced) cosmos.descend();
      } else if (want === 'surface') cosmos.surface(true);
      else if (heard === 'surface') cosmos.surface(false);
      heard = want;
    }
    if (want === 'surface' && outside && (sentWeather < 0 || clock - sentWeather >= 0.25)) {
      sentWeather = clock;
      const manor = Boolean(mine?.manor?.away);
      const dug = manor && mine.where !== 'manor';
      const deep = manor ? (dug ? 1 : mine.manor.room === 'out' ? 0.35 : 0.9) : mine?.away ? Math.min(1, mine.lift.depth / 12) : 0;
      if (manor && !paused) crows();
      cosmos.weather({ wind: (outside.w.wind / 20) * outside.shelter * (1 - 0.94 * deep), gust: outside.w.gust * (1 - deep) });
      cosmos.fire(chill && !paused ? fireNear() : 0);
      cosmos.ice(paused || mine?.away ? 0 : (town.byLake?.(walker.pose.pos[0], walker.pose.pos[2]) ?? 0));
      if (!paused && !mine?.away) {
        const [x, , z] = outThere().pos;
        cosmos.wild({ wind: (outside.w.wind / 20) * (0.6 + 0.8 * outside.w.gust), wood: outside.shelter * Math.min(1, (town.trunks?.near(x, z, 16).length ?? 0) / 6) });
      }
      const under = !paused && mine?.away ? 1 : 0;
      // the radio station's call, from out in the street to its own room
      const { pos: ear } = outThere();
      cosmos.radio?.(paused || mine?.away || !station ? 0 : Math.max(0, 1 - Math.hypot(ear[0] - station.x, ear[2] - station.z) / 26) ** 1.5);
      cosmos.mine({ pace: under * (mine?.lift.pace ?? 0), below: under * (manor ? 0.3 * dug : deep), dug: under && mine.tunnel ? 1 : 0, church: under && mine.where === 'below' && !mine.tunnel ? Math.min(1, Math.max(0, (mine.walker.pose.pos[2] - 40) / 45)) : 0 });
      const nave = under && mine.where === 'below' && !mine.tunnel ? Math.min(1, Math.max(0, (mine.walker.pose.pos[2] - 74) / 9)) : 0;
      const tubes = !paused && doors?.room && !mine?.away && (town.fittings?.(doors.room) ?? []).some((q) => q.id.startsWith('switch') && q.on) ? 1 : under && mine.tunnel ? 0.6 : 0;
      cosmos.beds({ church: manor ? 0 : 0.18 * under * deep * (nave > 0 || mine?.tunnel ? 0 : 1) + nave, servers: mine?.where === 'cellar' ? 0.7 * under : nave, caveWind: manor ? under * (dug ? 0.7 : mine.manor.room === 'out' ? 0.2 : 0.06) : under * deep * (mine?.tunnel ? 0.45 : 1 - 0.85 * nave), buzz: tubes });
      if ((mine?.lift.moving ?? false) !== rode) (rode = !rode), cosmos.lift(rode ? 'go' : 'stop');
    }
    if (want !== 'orbit') return;
    cosmos.setDist(state.dist);
    if (voomClock.due(clock)) cosmos.voom(0.6 + 0.4 * Math.random(), Math.random() * 1.6 - 0.8);
    const z = zoomVoom.feed(clock, state.dist);
    if (z) cosmos.voom(z, Math.random() * 1.2 - 0.6);
  }

  // ambience while you stand on the ground, and a song the first time you meet something that has one
  function playMusic() {
    if (!score) return;
    const down = mode === 'surface' && Boolean(walker);
    if (down && !score.on) (score.start(), score.expect(Object.keys(EVENTS).filter((id) => !songsHeard.has(id))));
    else if (!down) score.stop();
    if (down && !paused && clock - lookedAt >= 0.3) {
      lookedAt = clock;
      const w = mine?.away ? mine.walker.pose : walker.pose;
      const id = firsts?.look({ pos: w.pos, yaw: w.yaw, shut: Boolean(doors?.room || mine?.manor?.away), below: Boolean(mine?.away && !mine.manor?.away), tunnel: mine?.tunnel ?? null });
      if (id && !songsHeard.has(id) && score.event(id)) {
        songsHeard.add(id);
        lastPlace.keepHeard(player(), id);
      }
    }
    score.step();
  }

  let done = false;
  let raf = 0;
  let wasFull = false;
  let resolveClosed;
  const closed = new Promise((r) => {
    resolveClosed = r;
  });

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(now - last, 100) : 0;
    last = now;
    if (document.hidden) return;
    ahead();
    syncButton();
    syncAudio(dt);
    if (paused) {
      // the clock stands still; a resize redraws the same moment
      if (needs) {
        needs = false;
        draw(0);
      }
      return;
    }
    if (manual && mode === 'surface') return;
    if (mode !== 'orbit') mt += dt;
    if (reduced) {
      // the descent and the way back fade through white, then the town stands still
      if (mode === 'descent' || mode === 'return') {
        needs = false;
        draw(0);
        return;
      }
      // on the ground the town redraws as you move or look, and every 2 s for the weather
      if (mode === 'surface') {
        const moving = held.size > 0 || inHand.now.item || wheel.open || stick || zoomed !== +peering || keep.busy || ((mine?.walker ?? walker)?.pose.speed ?? 0) > 1e-3;
        if (moving || needs || now - lastSurface > 2000) {
          needs = false;
          lastSurface = now;
          draw(Math.min(dt, 100) / 1000);
        }
        return;
      }
      // a stop change fades in over 0.3 s
      if (fadeFrom >= 0) {
        fade = Math.min(1, (now - fadeFrom) / 300);
        if (fade >= 1) fadeFrom = -1;
        needs = false;
        draw(0);
        return;
      }
      if (needs) {
        needs = false;
        draw(0);
      }
      return;
    }
    t += dt;
    if (now - lastDraw < 11.5) return;
    const gap = now - lastDraw;
    lastDraw = now;
    if (gap < 100 && mode === 'orbit') space.setScale(quality.sample(gap));
    needs = false;
    if (dev.counting && renderer) meter ??= createMeter(renderer);
    else if (meter) meter = void meter.stop();
    meter?.begin(now);
    draw(Math.min(gap, 100) / 1000);
    if (!meter) return;
    meter.end();
    if (now - told > 250) (told = now), dev.numbers(meter.read());
  }

  // jumps to the end of the opening
  const skip = () => {
    if (skipped) return;
    skipped = true;
    needs = true;
  };
  const onKey = (e) => {
    // keys aimed at the page behind stop here
    const t = e.target;
    const behind = !(t instanceof Node && (el.contains(t) || (t instanceof Element && t.closest('.mixer'))));
    if (behind) e.stopPropagation();
    if (mixerOpen()) return;
    if (behind) {
      if (!MODIFIERS.has(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) e.preventDefault();
      el.focus({ preventScroll: true });
    }
    // Tab opens the wheel on the ground, and shuts it
    if (e.key === 'Tab' && mode === 'surface' && !paused && !dev.open && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat || keep.busy) return;
      if (gold.open || wrist.goal === 'map') toggleMap(false);
      else {
        wheel.show(!wheel.open);
        wrist.want(wheel.open ? 'menu' : null);
      }
      needs = true;
      return;
    }
    if (e.key === 'Tab') {
      // elsewhere it cycles through the view's shown buttons
      e.preventDefault();
      const bs = [...el.querySelectorAll('button')].filter((b) => !b.closest('[hidden]') && b.getClientRects().length > 0);
      if (!bs.length) return;
      const i = bs.indexOf(document.activeElement);
      const next = i < 0 ? (e.shiftKey ? bs.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + bs.length) % bs.length;
      bs[next].focus({ preventScroll: true });
      return;
    }
    // ' opens and shuts the dev panel on the ground
    if (e.key === "'" && mode === 'surface' && !paused && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      toggleDev();
      return;
    }
    if (wheel.open && !e.ctrlKey && !e.metaKey && !e.altKey && wheel.key(e.code)) {
      e.preventDefault();
      e.stopPropagation();
      needs = true;
      return;
    }
    // V turns flying on and off; Space and C then lift and lower you
    if (mode === 'surface' && !paused && !e.ctrlKey && !e.metaKey && !e.altKey && (e.code === 'KeyV' || (dev.state.fly && (e.code === 'Space' || e.code === 'KeyC')))) {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'KeyV') held.add(e.code);
      else if (!e.repeat) (dev.fly(!dev.state.fly), say(dev.state.fly ? 'You fly. Space goes up, C goes down, V lets you down.' : 'You are back on your feet.'));
      needs = true;
      return;
    }
    if (e.code === 'KeyH' && mode === 'surface' && !paused && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) clearHand();
      return;
    }
    // E, F and R see to the fires on the ground
    if (mode === 'surface' && !paused && !e.ctrlKey && !e.metaKey && !e.altKey && (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'KeyR')) {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (gold.open || wrist.goal === 'map') toggleMap(false);
      else if (e.code === 'KeyE' || !mine?.away) keep.use(e.code);
      needs = true;
      return;
    }
    // with Tab open, O tells which song plays
    if (e.code === 'KeyO' && wheel.open && !paused && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) say(hud.tellSong());
      needs = true;
      return;
    }
    // M opens and shuts the map on the ground
    if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') {
      if (mode === 'surface' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        // while paused it carries on with the map open
        if (paused) resume();
        toggleMap(!(gold.open || wrist.goal === 'map'));
        return;
      }
    }
    if (e.key === 'Escape') {
      // skips the descent, leaves the surface, or closes from orbit
      e.preventDefault();
      e.stopPropagation();
      if (mode === 'descent') {
        if (spot) skipDown();
        else skipping = true;
      } else if (mode === 'surface') {
        // Escape pauses and again resumes; the press that made the browser let go only pauses
        if (dev.open && !paused) toggleDev(false);
        else if (wheel.open && !paused) wheel.show(false);
        else if ((gold.open || wrist.goal === 'map') && !paused) toggleMap(false);
        else if (!paused) {
          if (performance.now() - mapShutAt >= 300) pause();
        } else if (performance.now() - freedAt >= 300) resume();
      } else if (mode === 'orbit') close(null);
      return;
    }
    if (mode !== 'orbit') {
      // on the ground W A S D, the arrows and Shift walk while held
      if (mode === 'surface' && !paused && WALK_KEYS.has(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        held.add(e.code);
        needs = true;
        return;
      }
      // below orbit the arrows and zoom keys do nothing
      if (e.key.startsWith('Arrow') || ZOOM_KEYS.has(e.key)) {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }
    if ((e.key === 'd' || e.key === 'D') && !e.ctrlKey && !e.metaKey && !e.altKey && !descendBtn.el.hidden) {
      e.preventDefault();
      e.stopPropagation();
      press();
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      // the first press during the opening only skips it
      e.preventDefault();
      e.stopPropagation();
      if (!skipped && phase !== 'done') skip();
      else goTo(timeline.target + (e.key === 'ArrowRight' ? 1 : -1));
      return;
    }
    if (zoom.key(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      skip();
      needs = true;
      return;
    }
    if (!MODIFIERS.has(e.key)) skip();
  };
  const onKeyUp = (e) => {
    held.delete(e.code);
    if (e.key === 'Shift') {
      held.delete('ShiftLeft');
      held.delete('ShiftRight');
    }
  };
  const onBlur = () => {
    stopWalking();
    pause();
  };
  let rolled = 0;
  const onWheel = (e) => {
    if (e.target.closest?.('.mixer')) return;
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
    if (gold.open) {
      gold.zoom(px);
      needs = true;
    } else if (mode === 'surface' && !paused && !wheel.open && !mixerOpen()) {
      // a notch of the wheel moves the choice by one
      rolled = Math.sign(rolled) === Math.sign(px) ? rolled + px : px;
      if (Math.abs(rolled) >= 40 && keep.scroll(rolled)) needs = true;
      if (Math.abs(rolled) >= 40) rolled = 0;
    }
    if (mode !== 'orbit') return;
    skip();
    zoom.wheel(px);
    needs = true;
  };
  const pointers = new Map();
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  let pinchFrom = 0;
  // on the ground: a click holds the mouse, a touch on the left 45 % is a stick, any other drag looks around
  function surfaceDown(e) {
    if (mixerOpen()) return;
    // while paused a click on the view, not the menu, carries on
    if (paused) {
      if (e.target.closest('.term-pause__box')) return;
      resume();
    }
    if (wheel.open) {
      if (e.button === 2) wheel.back();
      else if (!e.button) wheel.choose();
      needs = true;
      return;
    }
    // a click on a row of the list, or with the mouse held on the one marked in it
    if (e.target.closest?.('.term-use__row')) return void ((needs = true), keep.row(e.target.closest('.term-use__row')));
    if (mouseHeld() && e.button === 0 && !gold.open && !keep.click() && !pressAimed()) clickHeld();
    if (e.pointerType === 'mouse') holdMouse();
    const r = el.getBoundingClientRect();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // a pointer the browser does not know
    }
    if (e.pointerType === 'touch' && !stick && e.clientX - r.left < 0.45 * r.width) {
      stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 };
      stickEl.style.transform = `translate(${(e.clientX - r.left).toFixed(1)}px, ${(e.clientY - r.top).toFixed(1)}px)`;
      knobEl.style.transform = '';
      stickEl.hidden = false;
      return;
    }
    looking = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  // turns your head, or the gold map while it is lit
  const lookBy = (dx, dy) => {
    if (gold.open) gold.turn(dx, dy);
    else (mine?.walker ?? walker)?.look(dx * sweepAt(zoomed), dy * sweepAt(zoomed));
    needs = true;
  };
  function surfaceMove(e) {
    // the wheel takes the mouse, and the view stays where it is
    if (wheel.open) {
      const r = el.getBoundingClientRect();
      if (mouseHeld()) wheel.glide(...steady(e.movementX, e.movementY, e.timeStamp));
      else wheel.point(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
      return;
    }
    if (stick && e.pointerId === stick.id) {
      let dx = e.clientX - stick.x0;
      let dy = e.clientY - stick.y0;
      const len = Math.hypot(dx, dy);
      if (len > STICK) {
        dx *= STICK / len;
        dy *= STICK / len;
      }
      stick.dx = dx / STICK;
      stick.dy = dy / STICK;
      knobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    } else if (mouseHeld()) {
      if (e.pointerType !== 'mouse') return;
      lookBy(...steady(e.movementX, e.movementY, e.timeStamp));
    } else if (looking && e.pointerId === looking.id) {
      lookBy(e.clientX - looking.x, e.clientY - looking.y);
      looking.x = e.clientX;
      looking.y = e.clientY;
    }
  }
  // the right mouse button held looks closer
  const onPeer = (e) => {
    if (e.button !== 2 || mode !== 'surface') return;
    peering = e.type === 'mousedown' && !paused && !wheel.open && !e.target.closest?.('button, .mixer, .term-dev');
    needs = true;
  };
  const onMenu = (e) => {
    if (mode !== 'orbit' && !e.target.closest?.('.mixer')) e.preventDefault();
  };
  const onDown = (e) => {
    if (e.target.closest('button, .mixer, .term-dev')) return;
    if (mode === 'surface') {
      surfaceDown(e);
      return;
    }
    if (mode !== 'orbit') return;
    skip();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) pinchFrom = spread();
  };
  const onMove = (e) => {
    if (mode === 'surface') {
      surfaceMove(e);
      return;
    }
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size !== 2 || mode !== 'orbit') return;
    const now = spread();
    if (pinchFrom > 0 && now > 0) zoom.pinch(now / pinchFrom);
    pinchFrom = now;
    needs = true;
  };
  const onUp = (e) => {
    if (stick && e.pointerId === stick.id) {
      stick = null;
      stickEl.hidden = true;
    }
    if (looking && e.pointerId === looking.id) looking = null;
    pointers.delete(e.pointerId);
    pinchFrom = pointers.size === 2 ? spread() : 0;
  };
  const onSetting = (e) => {
    if (e.detail?.id !== 'ascii') return;
    asciiOn = Boolean(e.detail.value);
    needs = true;
  };
  const onFs = () => {
    if (document.fullscreenElement === el) wasFull = true;
    else if (wasFull && mode === 'orbit') close(null);
    // below orbit, leaving fullscreen pauses instead of closing
    else if (wasFull) pause();
  };
  const onResize = () => {
    if (fixed) return;
    setSize(el.clientWidth || window.innerWidth, el.clientHeight || window.innerHeight);
  };
  const onLost = (e) => {
    e.preventDefault();
    close('lost');
  };

  function close(why = null) {
    if (done) return;
    keepPlace();
    done = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKeyUp, true);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('pagehide', keepPlace);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('rm:setting', onSetting);
    document.removeEventListener('fullscreenchange', onFs);
    document.removeEventListener('pointerlockchange', onLockChange);
    canvas.removeEventListener('webglcontextlost', onLost);
    el.removeEventListener('wheel', onWheel);
    freeMouse();
    if (document.fullscreenElement === el) document.exitFullscreen?.().catch(() => {});
    cosmos?.stop();
    cosmos = null;
    score?.close();
    score = null;
    compass.dispose();
    descendBtn.dispose();
    wakeEl.dispose();
    holo?.dispose();
    caveHolo?.dispose();
    manorHolo?.dispose();
    town?.dispose();
    clouds?.dispose();
    town = clouds = null;
    space.dispose();
    bodies.dispose();
    sky?.dispose();
    atlas.dispose();
    snapTex?.dispose();
    renderer.dispose();
    if (why !== 'lost') renderer.forceContextLoss();
    el.remove();
    resolveClosed(why);
  }

  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', onBlur);
  window.addEventListener('pagehide', keepPlace);
  window.addEventListener('resize', onResize);
  window.addEventListener('rm:setting', onSetting);
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('pointerlockchange', onLockChange);
  canvas.addEventListener('webglcontextlost', onLost);
  el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('mousedown', onPeer);
  el.addEventListener('mouseup', onPeer);
  el.addEventListener('contextmenu', onMenu);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.querySelector('.term-game__close').addEventListener('click', () => close(null));
  pauseEl.querySelector('.term-pause__resume').addEventListener('click', () => resume(true));
  pauseEl.querySelector('.term-pause__words').addEventListener('click', turnWords);
  pauseEl.querySelector('.term-pause__orbit').addEventListener('click', goUp);
  pauseEl.querySelector('.term-pause__leave').addEventListener('click', () => close(null));
  for (const b of [mixBtn, pauseEl.querySelector('.term-pause__mixer')]) b?.addEventListener('click', () => openMixer(b));

  if (document.fullscreenElement === el) wasFull = true;
  el.focus({ preventScroll: true });
  if (size) {
    fixed = true;
    setSize(size[0], size[1]);
  } else onResize();
  draw(0);
  needs = false;
  raf = requestAnimationFrame(frame);

  return {
    ok: true,
    el,
    closed,
    close: () => close(null),
    debug: {
      held: inHand,
      wrist,
      // seconds into the meteor shower, or null, and the weather as it is felt
      get shower() {
        return falling;
      },
      get weather() {
        return outside.w;
      },
      get size() {
        return { w: W, h: H };
      },
      get ascii() {
        return asciiOn;
      },
      get paused() {
        return paused;
      },
      get time() {
        return timeNow();
      },
      get em() {
        return emNow();
      },
      get state() {
        return { ...state, target: zoom.target };
      },
      get audio() {
        return cosmos ? 'on' : 'off';
      },
      // the music
      get score() {
        return score;
      },
      renderAt(ms) {
        t = ms;
        draw(0);
      },
      era: () => ({ s: timeline.s, target: timeline.target, stop: timeline.moving ? null : STOPS[timeline.target].id }),
      go: (i) => goTo(i),
      // puts the timeline at position s, at rest
      seek(s) {
        timeline = createTimeline({ start: s });
      },
      get cam() {
        return cam;
      },
      get draws() {
        return draws;
      },
      get mode() {
        return mode;
      },
      descend: () => press(),
      // the words on the boot screen
      get waking() {
        return wakeEl.text;
      },
      // whether the fall waits in the storm, and whether the pod was down already
      get waiting() {
        return waiting();
      },
      get again() {
        return again;
      },
      // draws the descent, or the surface after it, at that many seconds
      descendAt(seconds) {
        mt = seconds * 1000;
        draw(0);
      },
      get title() {
        return `${planetEl.textContent} / ${yearEl.textContent} / ${gstEl.textContent}`;
      },
      get button() {
        return descendBtn.button;
      },
      // where the pin stands, in view px, or null
      get pin() {
        return pinNow;
      },
      get walker() {
        const w = mine?.walker ?? walker;
        return w ? { ...w.pose, pos: [...w.pose.pos] } : null;
      },
      get weather() {
        return outside ? { ...outside.w, shelter: outside.shelter } : null;
      },
      // where the day stands, 0 and 1 at midnight
      get sky() {
        return skyClock();
      },
      get daylight() {
        return dayTime(skyClock());
      },
      // your warmth, wood and fires on the ground
      get keep() {
        return keep;
      },
      // the Japanese the last line began with
      get named() {
        return arrive.japanese;
      },
      // where the pod stands; and stands you at (x, z)
      get pod() {
        return spot?.pod ?? null;
      },
      stand: (x, z, yaw, feet) => (mine?.walker ?? walker)?.place(x, z, yaw, feet),
      // the doors into the houses
      get doors() {
        return doors;
      },
      // the mine under the lake house
      get mine() {
        return mine;
      },
      get prints() {
        return town?.stats.prints ?? 0;
      },
      get stamina() {
        return stamina.level;
      },
      // 0..1, how closely you look
      get zoomed() {
        return zoomed;
      },
      get footsteps() {
        return footsteps;
      },
      // true: the surface moves only by advance()
      get manual() {
        return manual;
      },
      set manual(on) {
        manual = Boolean(on);
      },
      // steps the surface by hand in 16 ms frames
      advance(ms) {
        for (let left = ms; left > 0 && mode === 'surface' && !paused; left -= 16) {
          const step = Math.min(16, left);
          mt += step;
          walkFrame(step / 1000);
        }
      },
      get presses() {
        return presses;
      },
      // what the sound was last told: 'orbit', 'dive' or 'surface'
      get sound() {
        return heard;
      },
      resize(w, h) {
        fixed = true;
        setSize(w, h);
        draw(0);
      },
      // the canvas as RGBA bytes, top row first
      screen() {
        const c = document.createElement('canvas');
        c.width = canvas.width;
        c.height = canvas.height;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(canvas, 0, 0);
        return { w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data };
      },
      readTrace: () => space.readTrace(),
    },
  };
}
