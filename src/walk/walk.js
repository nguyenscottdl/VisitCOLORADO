/* "Walk this hike": a calm first-person walk along a route, on its real
   terrain, drawn through the site's coloured character mosaic.

   Opened from the route dialog's 3D view (tours.js), lazily: nothing here
   loads until someone presses the button. It is a modal <dialog> of its own,
   so focus stays inside, Escape closes it, and focus goes back to the button.

   - The ground: open elevation tiles (geo.js) as nested grids (terrain.js).
   - What grows: forest, aspen, krummholz, meadow, talus and snow from the
     elevation, slope, aspect, the route's tree line and the season
     (biome.js), as instanced trees, grass, flowers, boulders (flora.js).
   - The route: the OSM line as a path on the ground and a guide line of
     marching dashes (trail.js); stay near it (a soft leash), follow it on
     your own (F), or jump between stops (N / B).
   - Stops: the route's waypoints get trail signs; walk up and look at one
     for its card. Summits (or the trail's end) get a moment of their own.
   - Distant peaks from the route view are labelled on the horizon.
   - Sky, sun, moon and stars follow the site's day/night theme (sky.js);
     the sun and moon stand where they really are and the moon's light is
     as strong as its phase. Mountains cast baked shadows (terrain.js), trees
     cast theirs on the ground (flora.js).
   - Weather (weather.js): live at the route's station, typical for the
     season, or picked (R): wind in the trees and grass, rain, snow that
     settles, thunderstorms.
   - At night a torch (T) throws a cone of light where you look; the trail
     signs carry lanterns.
   - Each stop's notes (E, or "About this place"): the life zone, the trees
     and peaks around it, animals likely here now with their calls, and
     local things to know (lore.js).
   - Sound only while the site's sound toggle is on (audio.js).
   - Reduced motion: no head bob, still clouds, water, dashes, trees and
     grass, no lightning flashes, no camera pans, instant jumps. Pixel ratio
     capped at 1.5. The loop pauses while the tab is hidden. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { routeLines, pointAt as linePoint } from '../modules/routes.js';
import { elev, isMetric } from '../modules/units.js';
import { esc } from '../modules/util.js';
import { makeFrame, createHeights, createGround } from './geo.js';
import { makeEnv, biome, CLS } from './biome.js';
import { createTerrain, NEAR_HALF } from './terrain.js';
import { createFlora } from './flora.js';
import { createTrail } from './trail.js';
import { createRoadside } from './roadside.js';
import { createBench } from './bench.js';
import { createSky, moonPhase } from './sky.js';
import { WalkPass } from './walk-pass.js';
import { createControls } from './controls.js';
import { createAudio } from './audio.js';
import { classed, lin } from './materials.js';
import { U as SHARED, surfaced } from './shading.js';
import { createWeather } from './weather.js';
import { createPrecip } from './precip.js';
import { toggleMixer, closeMixer, mixerOpen, MIXER_ICON } from '../modules/mixer.js';
import { ZONES, zoneOf, animalsFor, localFor, stateOf, airAt, boilF } from './lore.js';

const EYE = 1.65;
const WALK = 3.2; // m/s: a brisk game pace, not a real one
const STRIDE = 8;
const LEASH = 200; // metres from the route before it holds you back
const FT = 0.3048;
// [day, night] route accents per season: the same as the route view
const ROUTE_COLOURS = {
  autumn: ['#c2410c', '#fb923c'],
  winter: ['#1d4ed8', '#7dd3fc'],
  spring: ['#be185d', '#f9a8d4'],
  summer: ['#0369a1', '#38bdf8'],
};
const KIND = {
  trailhead: 'Trailhead', falls: 'Waterfall', lake: 'Lake', view: 'Viewpoint', pass: 'Pass', visitor: 'Visitor center',
  town: 'Town', camp: 'Camp', summit: 'Summit', junction: 'Junction',
};
const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const SEASON_GLYPH = { autumn: '❦', winter: '❄︎', spring: '✿', summer: '☘︎' };

const html = document.documentElement;
const season = () => html.dataset.season || 'summer';
const isNight = () => html.dataset.theme === 'night';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bearingOf = (dx, dz) => (Math.atan2(dx, -dz) + Math.PI * 2) % (Math.PI * 2);
const compassWord = (b) => POINTS[Math.round(b / (Math.PI / 4)) % 8];

/** "120 m", "1.4 km" or "390 ft", "1.4 mi". */
function dist(m) {
  if (isMetric()) return m < 1000 ? `${Math.round(m / 5) * 5} m` : `${(m / 1000).toFixed(1)} km`;
  const ft = m / FT;
  return ft < 1000 ? `${Math.round(ft / 10) * 10} ft` : `${(m / 1609.344).toFixed(1)} mi`;
}

/* The car (vehicle: 'car', from the Pikes Peak page): the same world from a
   driver's seat. It keeps to its lane on the route's first line; W/S (or the
   stick) are throttle and brake, A/D and the arrows turn your head, F is
   cruise, which slows for the bends by itself. */
const CAR_KEYS_TOUCH = [
  ['Left thumb', 'up: throttle · down: brake · sideways: look'],
  ['Drag elsewhere', 'look around'],
  ['Cruise', 'the car drives on, slowing for the bends'],
  ['Race pace', 'race-car grip and power, timed from Mile 7 to the top'],
  ['Next · Prev', 'jump between stops'],
  ['About this place', 'on a sign: the place, its animals, local notes'],
  ['☀ ☂ ❄', 'change the weather'],
  ['✶', 'headlights, at night'],
];
const CAR_KEYS = [
  ['W · ↑', 'throttle (Shift: harder)'],
  ['S · ↓', 'brake'],
  ['A D · ← → · drag', 'look around'],
  ['F', 'cruise: the car drives on, slowing for the bends'],
  ['P', 'race pace: race-car grip and power, timed from the start line at Mile 7 to the top'],
  ['N · B', 'next · previous stop'],
  ['E', 'notes on the sign in view (or the nearest one)'],
  ['R', 'change the weather'],
  ['T', 'headlights, at night'],
  ['M', 'map'],
  ['Esc', 'close the notes · leave the car'],
];
const CAR_WHEEL = ['   .-"""-.   ', " .'   |   '. ", '|====( )====|', " '.  / \\  .' ", "   '-...-'   "].join('\n');

function template(route, code, touch, car = false) {
  const keys = car
    ? touch
      ? CAR_KEYS_TOUCH
      : CAR_KEYS
    : touch
    ? [
        ['Left thumb', 'walk (push to the rim to stride)'],
        ['Drag elsewhere', 'look around'],
        ['Follow', 'walk the trail on its own'],
        ['Next · Prev', 'jump between stops'],
        ['About this place', 'on a sign: the place, its animals, local notes'],
        ['☀ ☂ ❄', 'change the weather'],
        ['✶', 'the torch, at night'],
      ]
    : [
        ['W A S D · ↑ ↓', 'walk'],
        ['Drag · ← →', 'look around'],
        ['Shift', 'stride'],
        ['F', 'follow the trail on its own'],
        ['N · B', 'next · previous stop'],
        ['E', 'notes on the sign in view (or the nearest one)'],
        ['R', 'change the weather'],
        ['T', 'torch, at night'],
        ['M', 'map'],
        ['Esc', 'close the notes · leave the walk'],
      ];
  const label = car
    ? `Driver's view of ${esc(route.title)}. W or the up arrow is the throttle, S brakes; F is cruise; N jumps to the next stop.`
    : `First-person view of ${esc(route.title)}. Walk with W A S D or the arrow keys; F follows the trail; N jumps to the next stop.`;
  const dash = car
    ? `<div class="walk__dash" aria-hidden="true">
    <pre class="walk__wheel">${CAR_WHEEL}</pre>
    <div class="walk__gauge"><b data-d-spd>0</b><small data-d-unit>mph</small><span class="walk__blocks" data-d-bar></span></div>
    <dl class="walk__dial mono">
      <div><dt>Mile</dt><dd data-d-mile>0.0</dd></div>
      <div><dt>Elev</dt><dd data-d-elev>…</dd></div>
      <div><dt>Grade</dt><dd data-d-grade>0%</dd></div>
      <div><dt>Next</dt><dd data-d-next>…</dd></div>
    </dl>
    <p class="walk__clock mono" data-d-clock hidden></p>
  </div>`
    : '';
  return `
  <canvas class="walk__canvas" tabindex="0" data-cursor="${car ? 'Drive' : 'Look'}" aria-label="${label}"></canvas>
  <div class="walk__marks" aria-hidden="true"></div>
  ${dash}
  <div class="walk__stick" aria-hidden="true"><span></span></div>
  <div class="walk__fade" aria-hidden="true"></div>
  <header class="walk__top">
    <div class="walk__id">
      <p class="kicker">/ ${car ? 'drive' : 'walk'} · ${esc(code)}</p>
      <p class="walk__name">${esc(route.title)}</p>
      <p class="walk__read mono" data-read>…</p>
    </div>
    <canvas class="walk__compass" aria-hidden="true"></canvas>
    <div class="walk__tools">
      <button class="icon-btn walk__btn" type="button" data-act="sound" aria-pressed="false" aria-label="Sound off. Turn sound on"><span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>
      <button class="icon-btn walk__btn" type="button" data-act="mixer" aria-label="Sound mixer" aria-haspopup="dialog" aria-expanded="false" aria-controls="soundMixer">${MIXER_ICON}</button>
      <button class="icon-btn walk__btn" type="button" data-act="theme" aria-label="Switch to night"><span aria-hidden="true">☼</span></button>
      <button class="icon-btn walk__btn" type="button" data-act="season" aria-label="Season colours"><span aria-hidden="true">☘︎</span></button>
      <button class="icon-btn walk__btn" type="button" data-act="weather" aria-label="Weather. Change the weather"><span aria-hidden="true">◌</span></button>
      <button class="icon-btn walk__btn walk__lamp" type="button" data-act="lantern" aria-pressed="false" aria-label="${car ? 'Headlights' : 'Torch'}" hidden><span aria-hidden="true">✶</span></button>
      <button class="icon-btn walk__btn" type="button" data-act="map" aria-pressed="false" aria-label="Map"><span aria-hidden="true">⌖</span></button>
      <button class="icon-btn walk__btn" type="button" data-act="help" aria-label="Controls"><span aria-hidden="true">?</span></button>
      <button class="pill walk__exit" type="button" data-act="exit">${car ? 'Leave the car' : 'Leave walk'} <span aria-hidden="true">✕</span></button>
    </div>
  </header>
  <div class="walk__card" role="status" aria-live="polite"></div>
  <section class="walk__info" hidden aria-labelledby="walkInfoTitle">
    <div class="walk__info-in">
      <header class="walk__info-head">
        <p class="kicker" data-i-kicker></p>
        <h2 class="walk__info-title" id="walkInfoTitle" tabindex="-1"></h2>
        <button class="icon-btn walk__btn walk__info-close" type="button" data-act="info-close" aria-label="Close the notes"><span aria-hidden="true">✕</span></button>
      </header>
      <div class="walk__tabs" role="tablist" aria-label="Notes">
        <button class="walk__tab" type="button" role="tab" id="walkTabPlace" aria-controls="walkPanePlace" aria-selected="true" data-tab="place">Place</button>
        <button class="walk__tab" type="button" role="tab" id="walkTabLife" aria-controls="walkPaneLife" aria-selected="false" tabindex="-1" data-tab="life">Wildlife</button>
        <button class="walk__tab" type="button" role="tab" id="walkTabLocal" aria-controls="walkPaneLocal" aria-selected="false" tabindex="-1" data-tab="local">Local</button>
      </div>
      <div class="walk__pane" role="tabpanel" id="walkPanePlace" aria-labelledby="walkTabPlace" tabindex="0" data-pane="place"></div>
      <div class="walk__pane" role="tabpanel" id="walkPaneLife" aria-labelledby="walkTabLife" tabindex="0" data-pane="life" hidden></div>
      <div class="walk__pane" role="tabpanel" id="walkPaneLocal" aria-labelledby="walkTabLocal" tabindex="0" data-pane="local" hidden></div>
      <p class="mono walk__info-foot" data-i-foot></p>
    </div>
  </section>
  <p class="walk__hint mono" aria-hidden="true"></p>
  <div class="walk__bar">
    <button class="pill walk__act" type="button" data-act="prev"><span aria-hidden="true">←</span> Prev stop</button>
    <button class="pill walk__act" type="button" data-act="follow" aria-pressed="false">${car ? 'Cruise' : 'Follow the trail'}</button>
    ${car ? '<button class="pill walk__act walk__pace" type="button" data-act="pace" aria-pressed="false">Race pace</button>' : ''}
    <button class="pill walk__act" type="button" data-act="next">Next stop <span aria-hidden="true">→</span></button>
  </div>
  <figure class="walk__map" hidden>
    <canvas aria-hidden="true"></canvas>
    <figcaption class="mono" data-stops></figcaption>
  </figure>
  <p class="walk__credit mono">Elevation: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Mapzen Terrain Tiles on AWS</a> · USGS 3DEP, SRTM, GMTED2010 · Route <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></p>
  <p class="walk__status mono" role="status">${car ? 'Loading the road…' : 'Loading the trail…'}</p>
  <section class="walk__moment" hidden aria-live="polite">
    <p class="kicker" data-m-kicker></p>
    <h2 class="walk__moment-title" data-m-title></h2>
    <p class="walk__moment-sub" data-m-sub></p>
    <p class="mono walk__moment-hint">${car ? 'Any key or tap to drive on' : 'Any key or tap to walk on'}</p>
  </section>
  <section class="walk__help" aria-labelledby="walkHelpTitle">
    <div class="walk__panel">
      <p class="kicker">/ ${car ? 'drive this road' : `walk this ${/drive|byway/i.test(route.type || '') ? 'route' : 'hike'}`} · ${esc(code)}</p>
      <h2 class="walk__panel-title" id="walkHelpTitle">${esc(route.title)}</h2>
      <p class="walk__lede">${
        car
          ? 'The real road on the real mountain, drawn in characters, from an ordinary car at an ordinary pace; P switches to race pace, timed from the start line at Mile 7 to the top. Forest, tundra, rock and snow come from the elevation, slope, aspect and season. The stops have signs by the road.'
          : 'The real line on the real ground, drawn in characters. Forest, meadow, rock and snow come from the elevation, slope, aspect and season. Walk up to a sign to read it.'
      }</p>
      <dl class="walk__keys mono">${keys.map(([k, d]) => `<div><dt>${k}</dt><dd>${d}</dd></div>`).join('')}</dl>
      <p class="walk__note mono">${
        car
          ? "Sound follows the site's sound button. The car keeps to its lane; you set the pace. The weather is live from the route's station when the site has a fresh reading, else typical for the season."
          : "Sound follows the site's sound button. Stay near the trail; it gently holds you back. The weather is live from the route's station when the site has a fresh reading, else typical for the season."
      }</p>
      <button class="pill pill--dark walk__start" type="button" data-act="start">${car ? 'Start the engine' : 'Start walking'} <span aria-hidden="true">→</span></button>
    </div>
  </section>
  <p class="walk__sr" aria-live="polite" data-announce></p>`;
}

/**
 * @param {{route: object, sound?: {on: boolean} | null, opener?: HTMLElement | null,
 *          start?: {line: number, p: number} | null, code?: string, onClose?: () => void}} o
 */
export function openWalk(o) {
  const { route, sound = null, opener = null, start = null, code = '', onClose, vehicle = '' } = o;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const small = touch || innerWidth < 720;
  const car = vehicle === 'car';
  const drive = car || /drive|byway/i.test(route.type || '');
  const v = route.view3d || {};

  const dlg = document.createElement('dialog');
  dlg.className = car ? 'walk walk--car' : 'walk';
  dlg.setAttribute('aria-label', `${car ? 'Drive' : 'Walk'}: ${route.title}`);
  dlg.innerHTML = template(route, code, touch, car);
  document.body.appendChild(dlg);
  const $ = (s) => dlg.querySelector(s);
  const canvas = $('.walk__canvas');
  const marksEl = $('.walk__marks');
  const readEl = $('[data-read]');
  const statusEl = $('.walk__status');
  const cardEl = $('.walk__card');
  const hintEl = $('.walk__hint');
  const helpEl = $('.walk__help');
  const momentEl = $('.walk__moment');
  const fadeEl = $('.walk__fade');
  const mapFig = $('.walk__map');
  const mapCv = mapFig.querySelector('canvas');
  const stopsEl = $('[data-stops]');
  const compassCv = $('.walk__compass');
  const announceEl = $('[data-announce]');
  const btn = (a) => dlg.querySelector(`[data-act="${a}"]`);
  // touch moves on the walk must not scroll or swipe the page underneath
  for (const t of ['touchstart', 'touchmove']) dlg.addEventListener(t, (e) => e.stopPropagation(), { passive: true });

  let closed = false;
  let world = null; // everything three.js, once the route line is in
  dlg.showModal();
  $('.walk__start').focus();

  const announce = (s) => {
    announceEl.textContent = '';
    requestAnimationFrame(() => (announceEl.textContent = s));
  };
  let hintTimer = 0;
  const hint = (s, ms = 2600) => {
    hintEl.textContent = s;
    hintEl.classList.add('is-on');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hintEl.classList.remove('is-on'), ms);
  };

  /* ---------- the site's own toggles, mirrored (the nav is behind this dialog) ---------- */
  const siteBtn = (id) => document.getElementById(id);
  function syncTools() {
    const s = siteBtn('soundToggle');
    const on = s ? s.getAttribute('aria-pressed') === 'true' : Boolean(sound?.on);
    btn('sound').setAttribute('aria-pressed', String(on));
    btn('sound').setAttribute('aria-label', on ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on');
    btn('sound').hidden = !s;
    btn('mixer').hidden = !s;
    const night = isNight();
    btn('theme').firstElementChild.textContent = night ? '☾' : '☼';
    btn('theme').setAttribute('aria-label', night ? 'Night. Switch to day' : 'Day. Switch to night');
    btn('theme').hidden = !siteBtn('themeToggle');
    btn('season').firstElementChild.textContent = SEASON_GLYPH[season()] || '☘︎';
    btn('season').setAttribute('aria-label', siteBtn('seasonToggle')?.getAttribute('aria-label') || 'Season colours');
    btn('season').hidden = !siteBtn('seasonToggle');
    world?.audio.setEnabled(on);
  }
  const soundObs = new MutationObserver(syncTools);
  if (siteBtn('soundToggle')) soundObs.observe(siteBtn('soundToggle'), { attributes: true, attributeFilter: ['aria-pressed'] });
  syncTools();

  /* ---------- dialog wiring ---------- */
  function startWalking() {
    helpEl.hidden = true;
    canvas.focus({ preventScroll: true });
  }
  dlg.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]')?.dataset.tab;
    if (tab) return world?.tab(tab, true);
    const call = e.target.closest('[data-call]');
    if (call) return world?.listen(call);
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (!a) return;
    if (a === 'exit') dlg.close();
    else if (a === 'start') startWalking();
    else if (a === 'help') {
      helpEl.hidden = false;
      $('.walk__start').focus();
    } else if (a === 'sound') siteBtn('soundToggle')?.click();
    else if (a === 'mixer') toggleMixer(e.target.closest('[data-act]'));
    else if (a === 'theme') siteBtn('themeToggle')?.click();
    else if (a === 'season') siteBtn('seasonToggle')?.click();
    else world?.action(a);
  });
  dlg.addEventListener('close', teardown);
  // Escape leaves the walk only. Left to the browser, a dialog opened without
  // user activation (a slow first load can outlast it) shares its close
  // request with the route dialog beneath, and one Escape would close both.
  dlg.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    e.stopPropagation();
    // the sound mixer and the notes close first; the next Escape leaves
    if (mixerOpen()) return closeMixer();
    if (world?.closeInfo()) return;
    dlg.close();
  });
  // arrow keys move between the notes' tabs (and don't turn the walker)
  $('.walk__tabs').addEventListener('keydown', (e) => {
    const order = ['place', 'life', 'local'];
    const cur = order.indexOf(e.target.dataset.tab);
    if (cur < 0) return;
    let next = -1;
    if (e.key === 'ArrowRight') next = (cur + 1) % 3;
    else if (e.key === 'ArrowLeft') next = (cur + 2) % 3;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = 2;
    if (next < 0) return;
    e.preventDefault();
    e.stopPropagation();
    world?.tab(order[next], true);
  });

  function teardown() {
    if (closed) return;
    closed = true;
    closeMixer(); // it may be open inside this dialog
    soundObs.disconnect();
    clearTimeout(hintTimer);
    world?.dispose();
    world = null;
    dlg.remove();
    onClose?.();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }

  routeLines(route.id)
    .then((r) => {
      if (closed) return;
      if (!r.lines.length) {
        statusEl.textContent = 'No trail line for this route yet.';
        return;
      }
      if (!('WebGL2RenderingContext' in window)) {
        statusEl.textContent = 'This walk needs WebGL2, which this browser does not offer.';
        return;
      }
      world = createWorld(r.lines);
      syncTools();
    })
    .catch((err) => {
      console.warn('[walk] could not start:', err);
      if (!closed) statusEl.textContent = 'The walk could not start here.';
    });

  /* ====================================================================== */

  function createWorld(lines) {
    // where the walk begins: the profile/trail marker if one is set, else the line's start
    let li0 = 0;
    let p0 = 0;
    if (start) {
      const i = lines.findIndex((l) => l.index === start.line);
      if (i >= 0) {
        li0 = i;
        p0 = clamp(start.p, 0, 1);
      }
    }
    const s0 = linePoint(lines[li0], p0);
    const frame = makeFrame(s0.lat, s0.lon);
    let env = makeEnv(route, season());
    let raf = 0;
    let last = 0;
    let lastSense = 0;
    let lastHud = 0;
    let lastMap = 0;
    let lastPeaks = 0;
    let readyAt = 0;

    let tilesDirty = false;
    let lastTileAt = 0;
    // Where the tiles loaded since the last refresh changed the heights (local
    // x0, z0, x1, z1, a pixel wider for the sampling across tile edges): the
    // trees, trail and roadside are placed again only if that reaches them.
    let tileBox = null;
    let tileFailed = false;
    const tileArea = (t) => {
      const n = 2 ** t.z;
      const lon = (x) => (x / n) * 360 - 180;
      const lat = (y) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
      const x0 = frame.x(lon(t.x));
      const x1 = frame.x(lon(t.x + 1));
      const pad = (x1 - x0) / 128 + 16;
      return [x0 - pad, frame.z(lat(t.y)) - pad, x1 + pad, frame.z(lat(t.y + 1)) + pad];
    };
    const heights = createHeights(frame, {
      onLoad: (t) => {
        tilesDirty = true;
        lastTileAt = performance.now();
        terrain?.tileLoaded(t.z);
        if (t.state !== 2) tileFailed = true;
        else {
          const b = tileArea(t);
          tileBox = tileBox ? [Math.min(tileBox[0], b[0]), Math.min(tileBox[1], b[1]), Math.max(tileBox[2], b[2]), Math.max(tileBox[3], b[3])] : b;
        }
      },
    });
    const ground = createGround(heights);
    ground.fallback = v.height || 3000;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
    const pass = new WalkPass(renderer, { reduced });
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, 2, 0.25, 120000);
    camera.rotation.order = 'YXZ';
    const hemi = new THREE.HemisphereLight(0xffffff, 0x3a4a3f, 0.6);
    const sunL = new THREE.DirectionalLight(0xfff3dc, 2.8);
    scene.add(hemi, sunL, sunL.target);
    scene.fog = new THREE.FogExp2(0xffffff, 1 / 30000);

    const terrain = createTerrain({ heights, ground, scene, env, fallbackH: ground.fallback || 3000 });
    const trail = createTrail({ scene, frame, lines, ground, heights, env, drive });
    // the car only: the road cut level into the slope (before anything reads the ground),
    // then paint, guardrails and reflector posts along it
    const bench = car ? createBench(trail.lines[li0], heights) : null;
    if (bench) {
      ground.carve = bench;
      trail.setRoadHeight(li0, bench.roadHeight);
    }
    // what the car rides on: the road's own surface on its road, else the ground
    const roadY = (x, z, li, m) => (bench && li === li0 ? bench.surface(x, z, ground, m) : ground.height(x, z));
    const roadside = car ? createRoadside({ scene, trail, ground, heights, bench, line: li0 }) : null;
    if (location.search.includes('dbgwalk')) window.__walk = { scene, trail, ground, heights, roadside, terrain, renderer, bench, li0, pass, get flora() { return flora; }, get sky() { return sky; }, get audio() { return audio; }, get precip() { return precip; }, get P() { return P; }, get camera() { return camera; } }; // TEMP debug, remove
    const flora = createFlora({
      scene,
      ground,
      env,
      small,
      blocked: (x, z, layer) => terrain.isWater(x, z) || trail.onTrail(x, z, layer === 'grass' ? 0.1 : layer === 'tree' ? 2.2 : 0.8),
    });
    const sky = createSky(scene, { lat: s0.lat, lon: s0.lon, reduced });
    const audio = createAudio({ reduced, car });
    const weather = createWeather({ route, reduced, season, onThunder: (d, k) => audio.thunder(d, k) });
    weather.ready.then(() => !closed && syncWeather());
    const precip = createPrecip(scene, { reduced }); // rain and snow falling around you

    /* ---------- the torch: a warm beam, a cone of light where you look ---------- */
    // always in the scene (adding a light later would recompile every material); dark when off
    const lamp = car ? new THREE.SpotLight(0xfff1d6, 0, 120, 0.52, 0.5, 1.4) : new THREE.SpotLight(0xffc27a, 0, 48, 0.42, 0.6, 1.6);
    scene.add(lamp, lamp.target);
    let lampOn = false;
    let lampLevel = 0;
    let lampAuto = true; // switched on by itself when night falls, until you choose
    function setLamp(on, quiet = false) {
      lampOn = on;
      btn('lantern').setAttribute('aria-pressed', String(on));
      const [name, it] = car ? ['Headlights', 'them'] : ['Torch', 'it'];
      btn('lantern').setAttribute('aria-label', on ? `${name} on. Switch ${it} off` : `${name} off. Switch ${it} on`);
      if (!car) audio.setLantern(on);
      if (!quiet) announce(car ? (on ? 'Headlights on.' : 'Headlights off.') : on ? 'Torch on.' : 'Torch off.');
    }
    // and one at the nearest trail sign
    const signLamp = new THREE.PointLight(0xffc06e, 0, 22, 1.8);
    scene.add(signLamp);

    /* ---------- stops, signs and peaks ---------- */
    const nearTmp = {};
    const pois = (route.waypoints || [])
      .map((w) => {
        const x = frame.x(w.lon);
        const z = frame.z(w.lat);
        const n = trail.nearest(x, z, nearTmp);
        return { name: w.name, kind: w.kind || 'view', note: w.note || '', ft: w.ft, x, z, li: n.li, m: n.m, dRoute: n.d, visited: false };
      })
      .sort((a, b) => a.li - b.li || a.m - b.m);
    for (const p of pois) if (p.kind === 'lake') terrain.addLake(p);
    // the moment: summits; else a pass with a height; else, on a hike, the last stop on the main line
    let goals = pois.filter((p) => p.kind === 'summit').map((p) => ((p.goal = 'summit'), p));
    if (!goals.length) goals = pois.filter((p) => p.kind === 'pass' && p.ft).map((p) => ((p.goal = 'pass'), p));
    if (!goals.length && !drive) {
      const end = pois.filter((p) => p.li === 0).at(-1);
      if (end) goals = [((end.goal = 'end'), end)];
    }
    const peaks = (v.points || []).map((p) => ({ name: p.name, ft: p.ft, x: frame.x(p.lon), z: frame.z(p.lat), y: p.ft * FT, hidden: false }));

    // trail signs (a post and a board) beside the trail at each stop; a cairn on summits
    const paint = (g, rgb) => {
      const c = lin(rgb);
      const n = g.attributes.position.count;
      const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set(c, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return g.index ? g.toNonIndexed() : g;
    };
    const signGeo = mergeGeometries([
      paint(new THREE.BoxGeometry(0.14, 1.8, 0.14).translate(0, 0.9, 0), [0.42, 0.3, 0.19]),
      paint(new THREE.BoxGeometry(1.25, 0.44, 0.08).translate(0, 1.5, 0.06), [0.66, 0.5, 0.3]),
      paint(new THREE.BoxGeometry(1.0, 0.06, 0.09).translate(0, 1.5, 0.07), [0.92, 0.88, 0.78]),
    ]);

    const signMat = surfaced(new THREE.MeshLambertMaterial({ vertexColors: true }), CLS.SIGN, { canopy: 0.8, cover: 0.9, key: 'sign' });
    const cairnGeo = mergeGeometries([
      paint(new THREE.IcosahedronGeometry(0.7, 0).scale(1.2, 0.55, 1.1).translate(0, 0.3, 0), [0.6, 0.58, 0.55]),
      paint(new THREE.IcosahedronGeometry(0.5, 0).scale(1.1, 0.6, 1).translate(0.05, 0.85, 0), [0.55, 0.53, 0.5]),
      paint(new THREE.IcosahedronGeometry(0.34, 0).scale(1, 0.7, 1).translate(-0.04, 1.25, 0.02), [0.62, 0.6, 0.57]),
    ]);
    const cairnMat = surfaced(new THREE.MeshLambertMaterial({ vertexColors: true }), CLS.ROCK, { canopy: 0.5, cover: 0.9, key: 'cairn' });
    // a lantern hangs under each sign's board at night: a hook, a cap and the glass
    const hookGeo = mergeGeometries([
      paint(new THREE.BoxGeometry(0.03, 0.16, 0.03).translate(0.5, 1.2, 0.13), [0.2, 0.2, 0.2]),
      paint(new THREE.BoxGeometry(0.2, 0.05, 0.2).translate(0.5, 1.1, 0.13), [0.22, 0.2, 0.18]),
    ]);
    const glassGeo = new THREE.BoxGeometry(0.15, 0.2, 0.15).translate(0.5, 0.97, 0.13);
    const glassMat = classed(new THREE.MeshBasicMaterial({ color: 0xffc06e }), CLS.LIGHT);
    const tp = {};
    for (const p of pois) {
      p.sign = new THREE.Mesh(signGeo, signMat);
      p.lamp = new THREE.Group();
      p.lamp.add(new THREE.Mesh(hookGeo, signMat), new THREE.Mesh(glassGeo, glassMat));
      p.lamp.visible = false;
      p.sign.add(p.lamp);
      scene.add(p.sign);
      if (p.kind === 'summit') {
        p.cairn = new THREE.Mesh(cairnGeo, cairnMat);
        scene.add(p.cairn);
      }
    }
    function placeSigns() {
      for (const p of pois) {
        // beside the trail if the stop is on it, else at the stop itself
        let x = p.x;
        let z = p.z;
        let face = 0;
        if (p.dRoute < 250 || terrain.isWater(x, z)) {
          trail.pointAt(p.li, p.m, tp);
          const side = Math.sign((p.x - tp.x) * -tp.tz + (p.z - tp.z) * tp.tx) || 1;
          const off = trail.width / 2 + 1.6;
          x = tp.x - tp.tz * off * side;
          z = tp.z + tp.tx * off * side;
          face = Math.atan2(tp.x - x, tp.z - z); // the board looks at the trail
        }
        p.sx = x;
        p.sz = z;
        p.sy = ground.height(x, z);
        p.sign.position.set(x, p.sy - 0.1, z);
        p.sign.rotation.y = face;
        if (p.cairn) {
          const cx = x + Math.cos(face) * 2.2;
          const cz = z - Math.sin(face) * 2.2;
          p.cairn.position.set(cx, ground.height(cx, cz) - 0.15, cz);
        }
      }
    }
    placeSigns();

    /* ---------- the walker ---------- */
    const tan = trail.pointAt(li0, p0 * lines[li0].length, {});
    const P = {
      x: tan.x,
      z: tan.z,
      h: 0,
      yaw: Math.atan2(-tan.tx, -tan.tz),
      pitch: -0.04,
      vx: 0,
      vz: 0,
      follow: false,
      fdir: 1,
      phase: 0,
      walked: 0,
      t0: performance.now(),
      near: {},
      // the car: line, metres along it, direction, speed (m/s), head turn, body
      li: li0,
      s: p0 * lines[li0].length,
      dir: 1,
      spd: 0,
      head: 0,
      look: 0,
      lookT: 0,
      grade: 0,
      steer: 0,
      warnT: 0,
    };
    if (car) {
      // drive toward the summit, whichever end of the line it is at
      const top = pois.find((p) => p.kind === 'summit' && p.li === li0);
      if (top && top.m < P.s) {
        P.dir = -1;
        P.yaw += Math.PI;
      }
      P.head = P.yaw;
    }
    let reqX = NaN;
    let reqZ = NaN;
    function requestAround(x, z) {
      reqX = x;
      reqZ = z;
      heights.need(x, z, NEAR_HALF + 300, 13);
      heights.need(x, z, 4500, 11);
      heights.need(x, z, 17000, 9);
      heights.need(x, z, 50000, 7);
    }
    requestAround(P.x, P.z);

    const controls = createControls(dlg, canvas, $('.walk__stick'), {
      onAction: (a) => action(a),
      onInput: () => {
        if (!helpEl.hidden) startWalking();
        if (moment) endMoment();
      },
    });

    function setFollow(on) {
      P.follow = on;
      btn('follow').setAttribute('aria-pressed', String(on));
      if (car) {
        announce(on ? 'Cruise on: the car keeps a steady pace and slows for the bends. The throttle or brake takes over.' : 'Cruise off.');
        return;
      }
      if (on) {
        // follow in the direction you are facing
        const n = trail.nearest(P.x, P.z, P.near);
        const fx = -Math.sin(P.yaw);
        const fz = -Math.cos(P.yaw);
        P.fdir = fx * n.tx + fz * n.tz >= 0 ? 1 : -1;
        announce('Following the trail. Any move key takes over.');
      } else announce('Walking on your own.');
    }

    let fadeTimer = 0;
    function jump(dir) {
      if (!pois.length) return;
      closeInfo();
      const cur = trail.nearest(P.x, P.z, {});
      const after = (p) => p.li > cur.li || (p.li === cur.li && p.m > cur.m + 45);
      const before = (p) => p.li < cur.li || (p.li === cur.li && p.m < cur.m - 45);
      const target = dir > 0 ? pois.find(after) || pois[0] : [...pois].reverse().find(before) || pois.at(-1);
      const go = () => {
        if (car) {
          carJump(target);
          fadeTimer = setTimeout(() => fadeEl.classList.remove('is-on'), reduced ? 0 : 450);
          return;
        }
        let x;
        let z;
        if (target.dRoute < 250) {
          const back = Math.min(24, target.m);
          trail.pointAt(target.li, target.m - back, tp);
          x = tp.x;
          z = tp.z;
        } else {
          x = target.x - 18;
          z = target.z;
        }
        if (Math.hypot(target.sx - x, target.sz - z) < 3) x += 6;
        P.x = x;
        P.z = z;
        P.vx = 0;
        P.vz = 0;
        P.yaw = Math.atan2(-(target.sx - x), -(target.sz - z));
        P.pitch = -0.03;
        requestAround(P.x, P.z);
        fadeTimer = setTimeout(() => fadeEl.classList.remove('is-on'), reduced ? 0 : 450);
      };
      if (P.follow) setFollow(false);
      announce(`${dir > 0 ? 'Next' : 'Previous'} stop: ${target.name}.`);
      if (reduced) go();
      else {
        fadeEl.classList.add('is-on');
        clearTimeout(fadeTimer);
        fadeTimer = setTimeout(go, 320);
      }
    }

    function action(a) {
      if (moment && a !== 'map') endMoment();
      if (!helpEl.hidden && a !== 'help') startWalking();
      if (a === 'follow') setFollow(!P.follow);
      else if (a === 'next') jump(1);
      else if (a === 'prev') jump(-1);
      else if (a === 'map') toggleMap();
      else if (a === 'help') {
        helpEl.hidden = !helpEl.hidden;
        if (!helpEl.hidden) $('.walk__start').focus();
      } else if (a === 'interact' || a === 'info') {
        if (infoPoi) closeInfo();
        else if (cardPoi) openInfo(cardPoi);
        else {
          const n = pois.filter((p) => p.sx != null).sort((a2, b2) => Math.hypot(a2.sx - P.x, a2.sz - P.z) - Math.hypot(b2.sx - P.x, b2.sz - P.z))[0];
          if (n) {
            hint(`Nearest sign: ${n.name}, ${dist(Math.hypot(n.sx - P.x, n.sz - P.z))} ${compassWord(bearingOf(n.sx - P.x, n.sz - P.z))}`, 3200);
            openInfo(n);
          }
        }
      } else if (a === 'info-close') closeInfo();
      else if (a === 'weather') {
        weather.cycle();
        syncWeather();
        hint(`Weather: ${weather.label}`, 2600);
        announce(`Weather: ${weather.label}.`);
      } else if (a === 'lantern') {
        if (!isNight()) hint(car ? 'Headlights are for the dark: switch to night with the ☼ button' : 'The torch is for the dark: switch to night with the ☼ button', 3000);
        else {
          lampAuto = false;
          setLamp(!lampOn);
        }
      } else if (a === 'level') P.pitch = 0;
      else if (a === 'theme') siteBtn('themeToggle')?.click();
      else if (a === 'pace' && car) setRace(!race.on);
    }

    function syncWeather() {
      const b = btn('weather');
      b.firstElementChild.textContent = weather.glyph;
      b.setAttribute('aria-label', `Weather: ${weather.label}. Change the weather`);
      if (infoPoi) fillInfo(infoPoi);
    }

    /* ---------- cards and the moment ---------- */
    let cardPoi = null;
    let cardSince = 0;
    function showCard(p, force = false) {
      if (!p) {
        cardEl.classList.remove('is-on');
        cardPoi = null;
        return;
      }
      if (p === cardPoi && !force) return;
      cardPoi = p;
      cardSince = performance.now();
      const hm = heights.sample(p.x, p.z, 13); // NaN until its tile is in
      const h = p.ft ? elev(p.ft) : hm === hm ? `≈ ${elev(hm / FT)}` : '';
      const L = trail.lines[p.li];
      let along = L ? `${dist(p.m)} along ${esc(L.name || 'the route')}` : '';
      if (L && car && route.roadMiles) {
        // a road with mile markers: name the marker, scaled to the road's real length
        const mi = ((P.dir > 0 ? p.m : L.length - p.m) / L.length) * route.roadMiles;
        along = `${isMetric() ? `Km ${(mi * 1.609344).toFixed(1)}` : `Mile ${mi.toFixed(1)}`} · ${esc(L.name || 'the road')}`;
      }
      const keyHint = controls.coarse ? '' : ' · E';
      cardEl.innerHTML = `<p class="kicker">/ ${esc(KIND[p.kind] || 'Stop')}${h ? ` · ${esc(h)}` : ''}</p><h3 class="walk__card-title">${esc(p.name)}</h3>${p.note ? `<p>${esc(p.note)}</p>` : ''}<div class="walk__card-foot"><p class="mono">${along}</p><button class="pill walk__more" type="button" data-act="info">About this place${keyHint} <span aria-hidden="true">→</span></button></div>`;
      cardEl.classList.add('is-on');
    }

    /* ---------- a stop's notes: the place, its wildlife, local things ---------- */
    const infoEl = $('.walk__info');
    const state = stateOf(route);
    let infoPoi = null;
    let infoTab = 'place';
    const deg = (f) => (isMetric() ? `${Math.round(((f - 32) * 5) / 9)} °C` : `${Math.round(f)} °F`);
    const TREE_WORDS = {
      conifer: (z) => (z === 'montane' || z === 'foothills' ? 'Douglas-fir and lodgepole pine' : 'Engelmann spruce and subalpine fir'),
      pine: () => 'ponderosa pine',
      aspen: () => 'aspen',
      snag: () => 'standing dead trees (snags)',
      shrub: () => 'willow and other shrubs',
    };
    const PHASES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];

    /** Everything the notes need about a stop, read from the world around it. */
    function survey(p) {
      const x = p.sx ?? p.x;
      const z = p.sz ?? p.z;
      const hm = heights.sample(p.x, p.z, 13);
      const h = p.ft ? p.ft * FT : hm === hm ? hm : ground.height(x, z);
      ground.ground(x, z, G);
      biome(G.h, G.nx, G.ny, G.nz, x, z, env, B);
      const T = B.T || env.tree;
      const zone = zoneOf(h, T);
      // habitats within a couple of hundred metres
      const hab = new Set();
      const tally = {};
      for (const r of [0, 40, 120, 220]) {
        for (let a = 0; a < (r ? 10 : 1); a++) {
          const sx = x + Math.cos((a * Math.PI) / 5) * r;
          const sz = z + Math.sin((a * Math.PI) / 5) * r;
          ground.ground(sx, sz, G);
          biome(G.h, G.nx, G.ny, G.nz, sx, sz, env, B);
          tally[B.cls] = (tally[B.cls] || 0) + 1;
          if (B.cls === CLS.ROCK || B.slope > 32) hab.add('rock');
          if (B.cls === CLS.MEADOW || B.cls === CLS.FLOWER || B.cls === CLS.GRASS) hab.add('meadow');
        }
      }
      const trees = flora.cover(x, z, 70);
      if (trees.share > 0.12 || (tally[CLS.FOREST] || 0) > 6) hab.add('forest');
      const w = terrain.waterNearest(x, z, {});
      if (p.kind === 'lake' || p.kind === 'falls' || w.d < 350 || /creek|river|lake|pond|falls|brook|spring/i.test(`${p.name} ${p.note}`)) hab.add('water');
      if (!hab.size) hab.add(zone === 'alpine' ? 'rock' : 'meadow');
      return { x, z, h, T, zone, hab, trees, water: w };
    }

    function fillInfo(p) {
      const s = survey(p);
      const night = isNight();
      const sea = env.season;
      const ix = pois.indexOf(p);
      $('[data-i-kicker]').textContent = `/ ${KIND[p.kind] || 'Stop'} · ${elev(s.h / FT)} · ${ZONES[s.zone].name}`;
      $('#walkInfoTitle').textContent = p.name;

      // the place: life zone, tree line, trees, peaks, air, the sky now
      const rel = s.h - s.T;
      const treeLine = Math.abs(rel) < 60 ? 'right at the tree line' : `${elev(Math.abs(rel) / FT)} ${rel > 0 ? 'above' : 'below'} the tree line (about ${elev(s.T / FT)} here)`;
      const kinds = Object.entries(s.trees.kinds)
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => TREE_WORDS[k]?.(s.zone))
        .filter(Boolean);
      const treeText = s.trees.share < 0.04
        ? 'Open ground: no trees close by.'
        : `About ${Math.round(s.trees.share * 100)}% of the ground within 70 m is under trees: mostly ${kinds[0] || 'conifers'}${kinds[1] ? `, with ${kinds.slice(1, 3).join(' and ')}` : ''}.`;
      const inView = peaks
        .map((k) => ({ k, d: Math.hypot(k.x - s.x, k.z - s.z) }))
        .filter(({ k, d }) => !k.hidden && d > 400)
        .sort((a, b) => a.d - b.d)
        .slice(0, 5);
      const air = airAt(s.h);
      const ph = moonPhase();
      const phase = PHASES[Math.round(ph * 8) % 8];
      const place = [
        `<p class="walk__zone"><b>${esc(ZONES[s.zone].name)}</b> · ${esc(treeLine)}.</p>`,
        `<p>${esc(ZONES[s.zone].text)}</p>`,
        `<p>${esc(treeText)}</p>`,
        inView.length
          ? `<h3 class="walk__h">In view</h3><ul class="walk__list mono">${inView.map(({ k, d }) => `<li><span>${esc(k.name)}</span><span>${esc(elev(k.ft))} · ${esc(dist(d))} ${compassWord(bearingOf(k.x - s.x, k.z - s.z))}</span></li>`).join('')}</ul>`
          : '',
        `<h3 class="walk__h">Up here</h3><ul class="walk__list mono">
          <li><span>Air</span><span>${Math.round(air * 100)}% of sea-level pressure: each breath holds about ${Math.round((1 - air) * 100)}% less oxygen</span></li>
          <li><span>Water boils at</span><span>about ${deg(boilF(s.h))}, so food takes longer to cook</span></li>
          <li><span>Weather</span><span>${esc(weather.label)}</span></li>
          ${night ? `<li><span>Moon</span><span>${phase}, ${Math.round(sky.moonLit * 100)}% lit</span></li>` : ''}
        </ul>`,
      ].join('');

      // wildlife: likely here, now
      const life = animalsFor({ zone: s.zone, hab: s.hab, season: sea, night, state, seed: ix * 3.7 + 1 }, 4);
      const habWords = [...s.hab].map((h) => ({ rock: 'rock and talus', meadow: 'meadow', forest: 'forest', water: 'water' })[h]).join(', ');
      const lifeHtml = life.length
        ? `<p class="walk__sub mono">Likely around here${night ? ' tonight' : ` in ${sea}`} · ${esc(habWords)}</p>${life
            .map(
              (a) => `<article class="walk__animal">
              <h3 class="walk__h">${esc(a.name)}</h3>
              <p>${esc(a.text)}</p>
              ${a.now ? `<p class="walk__now">${esc(a.now)}</p>` : ''}
              ${a.hint ? `<p class="walk__tip">${esc(a.hint)}</p>` : ''}
              ${a.call ? `<button class="pill walk__listen" type="button" data-call="${a.call}" aria-label="Listen: a sketch of the ${esc(a.name)}'s call"><span aria-hidden="true">♪</span> Listen</button>` : ''}
            </article>`,
            )
            .join('')}<p class="walk__fine mono">Calls are rough synthesised sketches, not recordings. Watch wildlife from a distance and never feed it.</p>`
        : '<p>Few animals stay up here in this season and weather; look for tracks.</p>';

      // local things
      const local = localFor({ kind: p.kind, zone: s.zone, season: sea, night, h: s.h, T: s.T, route, cold: sea === 'winter' });
      const localHtml = `<ul class="walk__notes">${local.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;

      $('[data-pane="place"]').innerHTML = place;
      $('[data-pane="life"]').innerHTML = lifeHtml;
      $('[data-pane="local"]').innerHTML = localHtml;
      const read = pois.filter((q) => q.read).length;
      $('[data-i-foot]').textContent = `Field notes ${read} / ${pois.length}${p.note ? ` · ${p.note}` : ''}`;
    }

    function tab(name, focus = false) {
      infoTab = name;
      for (const t of dlg.querySelectorAll('[data-tab]')) {
        const on = t.dataset.tab === name;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      }
      for (const pane of dlg.querySelectorAll('[data-pane]')) pane.hidden = pane.dataset.pane !== name;
    }

    function openInfo(p) {
      if (moment) endMoment();
      if (P.follow) setFollow(false);
      p.read = true;
      infoPoi = p;
      fillInfo(p);
      tab(infoTab);
      infoEl.hidden = false;
      dlg.classList.add('is-reading');
      requestAnimationFrame(() => infoEl.classList.add('is-on'));
      $('#walkInfoTitle').focus({ preventScroll: true });
      audio.found();
    }
    function closeInfo() {
      if (!infoPoi) return false;
      infoPoi = null;
      infoEl.classList.remove('is-on');
      infoEl.hidden = true;
      dlg.classList.remove('is-reading');
      canvas.focus({ preventScroll: true });
      return true;
    }
    function listen(el) {
      if (!audio.call(el.dataset.call)) {
        hint(siteBtn('soundToggle') ? 'Sound is off: turn it on with the sound button to listen' : 'Sound is not available here', 3200);
        return;
      }
      el.classList.add('is-playing');
      setTimeout(() => el.classList.remove('is-playing'), 2600);
    }

    let moment = null;
    function startMoment(g) {
      g.done = true;
      const mins = Math.max(1, Math.round((performance.now() - P.t0) / 60000));
      const h = g.ft ? elev(g.ft) : elev(P.h / FT);
      const [kicker, title] =
        g.goal === 'summit'
          ? [`/ summit · ${h}`, 'You reached the summit.']
          : g.goal === 'pass'
            ? [`/ high point · ${h}`, 'You made it to the top.']
            : [`/ end of the trail · ${h}`, `You made it to ${g.name}.`];
      $('[data-m-kicker]').textContent = kicker;
      $('[data-m-title]').textContent = title;
      // jumps don't count as walking; say it only when there was some
      const walked = P.walked > 200 ? ` ${dist(P.walked)} ${car ? 'driven' : 'walked'} in ${mins} min.` : '';
      if (car) P.spd = 0;
      $('[data-m-sub]').textContent = `${g.name}.${walked} Take a look around.`;
      momentEl.hidden = false;
      requestAnimationFrame(() => momentEl.classList.add('is-on'));
      moment = { t0: performance.now(), yaw0: P.yaw };
      if (P.follow) setFollow(false);
      audio.summit();
    }
    function endMoment() {
      if (!moment) return;
      moment = null;
      momentEl.classList.remove('is-on');
      setTimeout(() => {
        if (!moment) momentEl.hidden = true;
      }, 500);
    }
    momentEl.addEventListener('click', endMoment);

    /* ---------- the map and the compass ---------- */
    let mapOn = !small;
    function toggleMap(on = !mapOn) {
      mapOn = on;
      mapFig.hidden = !on;
      btn('map').setAttribute('aria-pressed', String(on));
      lastMap = 0;
    }
    toggleMap(mapOn);
    let mapBox = null;
    function drawMap() {
      const dpr = Math.min(2, devicePixelRatio || 1);
      const W = mapCv.clientWidth;
      const H = mapCv.clientHeight;
      if (!W || !H) return;
      if (mapCv.width !== Math.round(W * dpr) || mapCv.height !== Math.round(H * dpr)) {
        mapCv.width = Math.round(W * dpr);
        mapCv.height = Math.round(H * dpr);
      }
      if (!mapBox) {
        mapBox = [Infinity, Infinity, -Infinity, -Infinity];
        for (const L of trail.lines) {
          for (let i = 0; i < L.n; i++) {
            mapBox[0] = Math.min(mapBox[0], L.xs[i]);
            mapBox[1] = Math.min(mapBox[1], L.zs[i]);
            mapBox[2] = Math.max(mapBox[2], L.xs[i]);
            mapBox[3] = Math.max(mapBox[3], L.zs[i]);
          }
        }
      }
      const cs = getComputedStyle(html);
      const ink = cs.getPropertyValue('--ink').trim() || '#13201a';
      const graphite = cs.getPropertyValue('--graphite').trim() || '#5a685f';
      const accent = (ROUTE_COLOURS[season()] || ROUTE_COLOURS.summer)[isNight() ? 1 : 0];
      const ctx = mapCv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const pad = 14;
      const [x0, z0, x1, z1] = mapBox;
      const k = Math.min((W - pad * 2) / Math.max(1, x1 - x0), (H - pad * 2) / Math.max(1, z1 - z0));
      const ox = (W - (x1 - x0) * k) / 2;
      const oz = (H - (z1 - z0) * k) / 2;
      const X = (x) => ox + (x - x0) * k;
      const Z = (z) => oz + (z - z0) * k;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      for (const L of trail.lines) {
        ctx.beginPath();
        for (let i = 0; i < L.n; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, X(L.xs[i]), Z(L.zs[i]));
        ctx.stroke();
      }
      ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const p of pois) {
        const x = X(p.x);
        const y = Z(p.z);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = p.visited ? ink : 'transparent';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.2;
        ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
        ctx.strokeRect(-2.6, -2.6, 5.2, 5.2);
        ctx.restore();
      }
      // you: an arrow along your heading
      const px = X(P.x);
      const py = Z(P.z);
      const fx = -Math.sin(P.yaw);
      const fz = -Math.cos(P.yaw);
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(px + fx * 8, py + fz * 8);
      ctx.lineTo(px - fx * 4 - fz * 4.5, py - fz * 4 + fx * 4.5);
      ctx.lineTo(px - fx * 4 + fz * 4.5, py - fz * 4 - fx * 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = graphite;
      ctx.fillText('N', W - 10, 10);
      const seen = pois.filter((p) => p.visited).length;
      stopsEl.textContent = pois.length ? `Stops ${seen} / ${pois.length}` : '';
    }

    // Reading the strip's size and the page's colours after the frame's style
    // writes forced a style and layout pass of the whole page under the dialog
    // every frame (7 ms of a frame on the drive): the size comes from a
    // ResizeObserver, the colours once per theme or season (applyLook), and
    // the strip is drawn only when it changes.
    const compassMemo = { W: compassCv.clientWidth, H: compassCv.clientHeight, look: true, ink: '', graphite: '', key: '' };
    const compassRo = new ResizeObserver(() => {
      compassMemo.W = compassCv.clientWidth;
      compassMemo.H = compassCv.clientHeight;
    });
    compassRo.observe(compassCv);
    function drawCompass(bearing, nextStop) {
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (compassMemo.look) {
        // the strip's own colours (a sub-site can set its tokens below <html>)
        const cs = getComputedStyle(compassCv);
        compassMemo.look = false;
        compassMemo.ink = cs.getPropertyValue('--ink').trim() || '#13201a';
        compassMemo.graphite = cs.getPropertyValue('--graphite').trim() || '#5a685f';
      }
      const { W, H, ink, graphite } = compassMemo;
      if (!W || !H) return;
      const accent = (ROUTE_COLOURS[season()] || ROUTE_COLOURS.summer)[isNight() ? 1 : 0];
      const nb = nextStop ? bearingOf(nextStop.sx - P.x, nextStop.sz - P.z) : NaN;
      const key = `${Math.round(bearing * 600)} ${Math.round(nb * 120)} ${W}x${H} ${ink} ${graphite} ${accent}`;
      if (key === compassMemo.key) return;
      compassMemo.key = key;
      if (compassCv.width !== Math.round(W * dpr) || compassCv.height !== Math.round(H * dpr)) {
        compassCv.width = Math.round(W * dpr);
        compassCv.height = Math.round(H * dpr);
      }
      // text on a canvas in the page restyles the page first: draw off-page, then copy
      const buf = (compassMemo.buf ||= document.createElement('canvas'));
      if (buf.width !== compassCv.width || buf.height !== compassCv.height) {
        buf.width = compassCv.width;
        buf.height = compassCv.height;
      }
      const ctx = buf.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const span = Math.PI * 0.75; // 135° across the strip
      const X = (b) => W / 2 + (wrap(b - bearing) / span) * W;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let d = 0; d < 360; d += 15) {
        const b = (d * Math.PI) / 180;
        const x = X(b);
        if (x < 4 || x > W - 4) continue;
        const fade = 1 - Math.abs(x - W / 2) / (W / 2);
        ctx.globalAlpha = 0.25 + 0.75 * fade;
        if (d % 45 === 0) {
          ctx.fillStyle = d === 0 ? accent : ink;
          ctx.font = `${d % 90 === 0 ? 12 : 10}px "JetBrains Mono", ui-monospace, monospace`;
          ctx.fillText(POINTS[d / 45], x, H * 0.58);
        } else {
          ctx.fillStyle = graphite;
          ctx.fillRect(x - 0.5, H * 0.5, 1, 4);
        }
      }
      if (nextStop) {
        const x = clamp(X(nb), 8, W - 8);
        ctx.globalAlpha = 1;
        ctx.fillStyle = accent;
        ctx.font = '11px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText('◆', x, H * 0.18);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = ink;
      ctx.fillRect(W / 2 - 0.5, H - 6, 1, 6);
      const vis = compassCv.getContext('2d');
      vis.clearRect(0, 0, compassCv.width, compassCv.height);
      vis.drawImage(buf, 0, 0);
    }

    /* ---------- labels over the view ---------- */
    const mk = (cls, text) => {
      const el = document.createElement('span');
      el.className = `walk__mark ${cls}`;
      el.innerHTML = `<b></b><span></span>`;
      el.firstChild.textContent = text;
      marksEl.appendChild(el);
      return el;
    };
    for (const p of pois) p.el = mk('walk__mark--stop', '◆');
    for (const k of peaks) k.el = mk('walk__mark--peak', '+');
    const ndc = new THREE.Vector3();
    function placeMark(el, x, y, z, text, show) {
      if (show) {
        ndc.set(x, y, z).project(camera);
        show = ndc.z > -1 && ndc.z < 1 && Math.abs(ndc.x) < 0.98 && Math.abs(ndc.y) < 0.95;
      }
      el.classList.toggle('is-on', show);
      if (!show) return;
      if (el.lastChild.textContent !== text) el.lastChild.textContent = text;
      const sx = (ndc.x * 0.5 + 0.5) * pass.gridW;
      const sy = (1 - (ndc.y * 0.5 + 0.5)) * pass.gridH;
      el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    }
    const fwd = new THREE.Vector3();
    function updateMarks(nextStop) {
      camera.getWorldDirection(fwd);
      for (const p of pois) {
        if (p.sx == null) continue;
        const d = Math.hypot(p.sx - P.x, p.sz - P.z);
        const isNext = p === nextStop;
        p.el.classList.toggle('is-next', isNext);
        p.el.classList.toggle('is-visited', p.visited);
        placeMark(p.el, p.sx, p.sy + 2.3, p.sz, `${p.name} · ${dist(d)}`, (d < 1600 || isNext) && d > 6);
      }
      for (const k of peaks) {
        const dx = k.x - P.x;
        const dz = k.z - P.z;
        const d = Math.hypot(dx, dz);
        const y = Math.max(k.y, heights.sample(k.x, k.z, 11) || 0) - d * d * 6.83e-8 + 30;
        const dy = y - camera.position.y;
        const ang = Math.acos(clamp((dx * fwd.x + dy * fwd.y + dz * fwd.z) / Math.hypot(dx, dy, dz), -1, 1));
        const label = ang < 0.07 ? `${k.name} · ${elev(k.ft)} · ${dist(d)} ${compassWord(bearingOf(dx, dz))}` : `${k.name} · ${elev(k.ft)}`;
        k.el.classList.toggle('is-hidden', k.hidden);
        k.el.classList.toggle('is-focus', ang < 0.07);
        placeMark(k.el, k.x, y, k.z, label, d > 400);
      }
    }
    // a peak behind a ridge keeps a faint label
    function checkPeaks() {
      for (const k of peaks) {
        const ex = P.x;
        const ez = P.z;
        const ey = P.h + EYE;
        const d = Math.hypot(k.x - ex, k.z - ez);
        let hidden = false;
        for (let s = 1; s < 28 && !hidden; s++) {
          const t = s / 28;
          const x = ex + (k.x - ex) * t;
          const z = ez + (k.z - ez) * t;
          const line = ey + (k.y - 40 - ey) * t;
          const dd = d * t;
          const g = heights.sample(x, z, dd < 1000 ? 13 : dd < 4000 ? 11 : 9) - dd * dd * 6.83e-8;
          if (g > line + 8) hidden = true;
        }
        k.hidden = hidden;
      }
    }

    /* ---------- look: theme and season ---------- */
    // the light before the weather has its say (applyLook), and with it (applyWeather, each frame)
    const look = { fog: 1 / 34000, hemi: 0.75, sun: 2.6, shadow: 0.55 };
    let lastOvercast = -1;
    function applyLook() {
      const night = isNight();
      compassMemo.look = true; // its colours, read again
      pass.night = night;
      sky.apply(season(), night);
      look.fog = night ? 1 / 24000 : season() === 'winter' ? 1 / 26000 : 1 / 34000;
      if (night) {
        // moonlight is as strong as the moon is full; a new moon leaves only starlight
        const m = sky.moonLit;
        hemi.color.setRGB(0.55, 0.62, 0.8);
        hemi.groundColor.setRGB(0.12, 0.14, 0.16);
        look.hemi = 0.42 + 0.3 * m;
        sunL.color.setRGB(0.72, 0.8, 1);
        look.sun = 0.25 + 1.85 * m;
        look.shadow = 0.15 + 0.35 * m;
      } else {
        hemi.color.setRGB(0.86, 0.92, 1);
        hemi.groundColor.setRGB(0.3, 0.3, 0.26);
        look.hemi = 0.75;
        // the sun's own colour: warm and lower when it is low
        const c = sky.sunColor;
        sunL.color.setRGB(c[0], c[1], c[2]);
        look.sun = 2.6 * (0.7 + 0.3 * Math.min(1, sky.sunEl / 0.5));
        look.shadow = 0.55;
      }
      sunL.position.copy(sky.lightDir).multiplyScalar(1000);
      terrain.setLight(sky.lightDir);
      lastOvercast = -1; // the trees' shadows are painted again
      for (const p of pois) p.lamp.visible = night;
      btn('lantern').hidden = !night;
      if (night && lampAuto && !lampOn) setLamp(true, true);
      if (!night && lampOn) setLamp(false, true);
      pass.routeColor = (ROUTE_COLOURS[season()] || ROUTE_COLOURS.summer)[night ? 1 : 0];
      lastMap = 0;
      applyWeather(0, performance.now() / 1000, true);
    }

    /** The weather on everything: shared uniforms, the pass, the sky, the light and fog. */
    const right = new THREE.Vector3();
    function applyWeather(dt, t, force = false) {
      if (dt || force) weather.update(dt, t);
      const s = weather.s;
      const winter = env.season === 'winter';
      // how grey and low the sky is: cloud, and above all rain, snow and fog
      const overcast = clamp((s.cloud - 0.45) / 0.5, 0, 1) * 0.7 + Math.max(s.rain, s.snow, s.fog) * 0.3;
      SHARED.uWind.value.set(s.dirX, s.dirZ, s.gust, 0);
      SHARED.uCover.value = Math.max(s.cover, winter ? 0.45 : 0);
      SHARED.uWet.value = s.wet;
      SHARED.uShadowK.value = 1 - 0.8 * overcast;
      pass.snow = 0; // the flakes fall in the world (precip.js), not across the screen
      precip.update(camera, dt, t, s);
      // (the pass only splashes rain on the ground; the drops fall in precip.js)
      right.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
      pass.setWeather(s.rain, s.gust, (s.dirX * right.x + s.dirZ * right.z) * s.gust, s.flash);
      sky.setWeather({ overcast, cloud: Math.max(s.cloud * 0.9, 0), grey: Math.max(s.rain, s.snow * 0.6, s.storm ? 1 : 0), flash: s.flash });
      hemi.intensity = look.hemi * (1 - 0.18 * overcast) + s.flash * 1.5;
      sunL.intensity = look.sun * (1 - 0.7 * overcast) + s.flash * 3;
      const hz = lin(sky.horizon);
      scene.fog.color.setRGB(hz[0], hz[1], hz[2]);
      scene.fog.density = look.fog * (1 + 2.2 * s.fog + 1.4 * s.rain + 2.2 * s.snow);
      if (Math.abs(overcast - lastOvercast) > 0.05) {
        lastOvercast = overcast;
        flora.setLight(sky.lightDir, look.shadow * (1 - 0.8 * overcast));
      }
    }
    function applySeason() {
      env = makeEnv(route, season());
      terrain.setEnv(env);
      flora.setEnv(env);
      trail.setEnv(env);
      applyLook();
      syncTools();
    }
    const onTheme = () => {
      applyLook();
      syncTools();
    };
    document.addEventListener('rm:theme', onTheme);
    document.addEventListener('rm:season', applySeason);
    applyLook();

    /* ---------- sizing ---------- */
    function resize() {
      const W = Math.max(1, dlg.clientWidth);
      const H = Math.max(1, dlg.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
      pass.setSize(W, H, dpr);
      camera.aspect = pass.gridW / pass.gridH;
      camera.fov = camera.aspect < 1 ? 80 : 62;
      camera.updateProjectionMatrix();
      trail.setResolution(pass.cols * 2, pass.rows * 2);
      lastMap = 0;
    }
    const ro = new ResizeObserver(resize);
    ro.observe(dlg);
    resize();
    document.fonts?.load('10px "JetBrains Mono"').then(() => {
      if (closed) return;
      pass.atlasKey = '';
      resize();
    });

    /* ---------- surface, creek, exposure (sampled a few times a second) ---------- */
    const B = {};
    const G = {};
    let here = { surface: 'path', forest: 0, exposure: 0, creek: null, lake: null, cold: false };
    function sense() {
      ground.ground(P.x, P.z, G);
      biome(G.h, G.nx, G.ny, G.nz, P.x, P.z, env, B);
      const winter = env.season === 'winter';
      let surface;
      const wx = weather.s;
      if (trail.onTrail(P.x, P.z, 0.4)) surface = winter || wx.cover > 0.4 ? 'snow' : drive ? 'road' : wx.wet > 0.5 ? 'wet' : 'path';
      else if (wx.cover > 0.5) surface = 'snow';
      else if (B.snow > 0.45 || (winter && B.snow > 0.15)) surface = 'snow';
      else if (B.cls === CLS.ROCK || B.slope > 30) surface = 'gravel';
      else if (B.fW > 0.45) surface = 'needles';
      else surface = 'grass';
      if (env.frozen && terrain.isWater(P.x, P.z)) surface = 'ice';
      // ridges and the open tundra are windy
      let ring = 0;
      for (let a = 0; a < 8; a++) ring += ground.height(P.x + Math.cos(a * 0.785) * 60, P.z + Math.sin(a * 0.785) * 60);
      const tpi = G.h - ring / 8;
      const exposure = clamp((G.h - (B.T - 150)) / 500, 0, 1) * 0.75 + clamp(tpi / 25, 0, 0.35);
      // a creek: the lowest ground nearby, if it lies in a real channel
      let low = null;
      for (const r of [20, 55, 100, 150]) {
        for (let a = 0; a < 12; a++) {
          const x = P.x + Math.cos((a * Math.PI) / 6) * r;
          const z = P.z + Math.sin((a * Math.PI) / 6) * r;
          const h = ground.height(x, z);
          if (!low || h < low.h) low = { x, z, h };
        }
      }
      let creek = null;
      if (low) {
        let rr = 0;
        for (let a = 0; a < 8; a++) rr += ground.height(low.x + Math.cos(a * 0.785) * 45, low.z + Math.sin(a * 0.785) * 45);
        const c = low.h - rr / 8;
        if (c < -2.5 && low.h < B.T + 380) creek = { x: low.x, y: low.h, z: low.z, k: clamp((-c - 2.5) / 8, 0.25, 1) };
      }
      const w = terrain.waterNearest(P.x, P.z, {});
      here = {
        surface,
        forest: clamp(B.fW, 0, 1),
        exposure,
        creek,
        lake: w.d < 600 ? { x: w.x, y: w.y, z: w.z } : null,
        cold: winter || G.h > B.T + 500,
        T: B.T,
      };
    }

    /* ---------- the loop ---------- */
    const started = performance.now();
    const collide = {};
    const ahead = {};

    function stepWalker(dt, now) {
      const [lx, ly] = controls.takeLook();
      if (lx || ly) {
        P.yaw -= lx * 0.0042;
        P.pitch = clamp(P.pitch - ly * 0.0036, -1.25, 1.1);
        if (moment) endMoment();
      }
      // walking pauses while the help or a stop's notes are open
      const ax = helpEl.hidden && !infoPoi ? controls.axes() : { fwd: 0, side: 0, turn: 0, run: false };
      P.yaw -= ax.turn * 1.7 * dt;
      const fx = -Math.sin(P.yaw);
      const fz = -Math.cos(P.yaw);
      let mx = fx * ax.fwd - fz * ax.side;
      let mz = fz * ax.fwd + fx * ax.side;
      const manual = Math.hypot(mx, mz) > 0.05;
      if (manual && P.follow) setFollow(false);
      if (manual && moment) endMoment();
      if (P.follow) {
        const n = trail.nearest(P.x, P.z, P.near);
        const L = trail.lines[n.li];
        trail.pointAt(n.li, n.m + P.fdir * 9, ahead);
        mx = ahead.x - P.x;
        mz = ahead.z - P.z;
        const len = Math.hypot(mx, mz);
        if (len < 0.4 || (P.fdir > 0 ? n.m >= L.length - 1.5 : n.m <= 1.5)) {
          setFollow(false);
          hint('End of the line');
          mx = 0;
          mz = 0;
        } else {
          mx /= len;
          mz /= len;
          // turn the view along the trail, gently, unless you've been looking around
          if (!reduced && now - controls.lookedAt > 2500) P.yaw += wrap(Math.atan2(-mx, -mz) - P.yaw) * Math.min(1, dt * 1.1);
        }
      }
      let mag = Math.hypot(mx, mz);
      if (mag > 1) {
        mx /= mag;
        mz /= mag;
        mag = 1;
      }
      let speed = ax.run ? STRIDE : WALK;
      const h0 = ground.height(P.x, P.z);
      if (mag > 0.05) {
        const grade = (ground.height(P.x + (mx / mag) * 1.5, P.z + (mz / mag) * 1.5) - h0) / 1.5;
        speed *= clamp(1 - Math.max(0, grade) * 0.55, 0.4, 1.1);
        if (grade > 0.95 && !trail.onTrail(P.x, P.z, 3)) {
          mx = 0;
          mz = 0;
          hint('Too steep to climb here');
        }
      }
      if (moment) {
        mx = 0;
        mz = 0;
        if (!reduced) P.yaw += dt * 0.22; // a slow look around
      }
      const k = Math.min(1, dt * 7);
      P.vx += (mx * speed - P.vx) * k;
      P.vz += (mz * speed - P.vz) * k;
      let nx = P.x + P.vx * dt;
      let nz = P.z + P.vz * dt;
      // around lakes (a trail across the water, like a boat crossing, still goes)
      if (terrain.isWater(nx, nz) && !trail.onTrail(nx, nz, 3)) {
        if (!terrain.isWater(nx, P.z)) nz = P.z;
        else if (!terrain.isWater(P.x, nz)) nx = P.x;
        else {
          nx = P.x;
          nz = P.z;
        }
      }
      flora.collide(nx, nz, 0.35, collide);
      nx = collide.x;
      nz = collide.z;
      // the leash: past LEASH metres from the route you can walk along it, not away from it
      const n = trail.nearest(nx, nz, P.near);
      if (n.d > LEASH) {
        const s = LEASH / n.d;
        nx = n.x + (nx - n.x) * s;
        nz = n.z + (nz - n.z) * s;
      }
      if (n.d > LEASH * 0.7 && !hintEl.classList.contains('is-on')) {
        hint(`The trail is ${compassWord(bearingOf(n.x - nx, n.z - nz))} · ${dist(n.d)}`);
      }
      const moved = Math.hypot(nx - P.x, nz - P.z);
      P.x = nx;
      P.z = nz;
      P.walked += moved;
      P.h = ground.height(P.x, P.z);
      if (moved > 1e-4) {
        const strideLen = ax.run ? 2.3 : 1.45;
        const before = Math.floor(P.phase / Math.PI);
        P.phase += (moved / strideLen) * Math.PI;
        if (Math.floor(P.phase / Math.PI) !== before) audio.step(here.surface, ax.run, here.cold);
      }
      const sp = Math.hypot(P.vx, P.vz);
      const bob = reduced ? 0 : (Math.abs(Math.sin(P.phase)) - 0.5) * 0.07 * Math.min(1, sp / 2);
      camera.position.set(P.x, P.h + EYE + bob, P.z);
      camera.rotation.set(P.pitch, P.yaw, 0);
    }

    /* ---------- the car: in its lane, throttle, brake and cruise ---------- */
    const CAR_EYE = 1.2; // a driver's eyes, a little lower than a walker's
    const CRUISE = 11.2; // m/s, about 25 mph
    const VMAX = 24.6; // m/s, about 55 mph
    /* Race pace: an unlimited-class car. Grip with downforce near 1.6 g in the
       bends, about 240 km/h flat out, hard acceleration and braking; cruise then
       drives the racing pace by itself. The clock runs from the start line at
       Mile 7 to the finish at the summit, going up. */
    const RACE = { grip: 15.5, vmax: 66, acc: 9, accHard: 13, brake: 17, eye: 0.95 };
    const race = { on: false, t0: 0, best: 0, startM: NaN, running: false, shown: '' };
    const RECORD = 477.148; // 7:57.148, Romain Dumas, 2018
    const clockEl = car ? $('[data-d-clock]') : null;
    const fmtClock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
    function setRace(on) {
      race.on = on;
      race.running = false;
      const b = btn('pace');
      b?.setAttribute('aria-pressed', String(on));
      const L = trail.lines[P.li];
      race.startM = route.roadMiles && L ? (7 / route.roadMiles) * L.length : NaN;
      if (clockEl) {
        clockEl.hidden = !on;
        clockEl.textContent = !on ? '' : P.dir > 0 && P.s > race.startM + 25 ? 'Timed from Mile 7: start there' : 'To the start line';
      }
      hint(on ? 'Race pace: the clock starts at the line at Mile 7' : 'Back to an ordinary pace', 2600);
      announce(on ? 'Race pace on. Race-car grip and power; the clock runs from the start line at Mile 7 to the summit.' : 'Race pace off.');
    }
    function raceClock(now, prevS) {
      if (!race.on || !clockEl || !(race.startM === race.startM)) return;
      const L = trail.lines[P.li];
      const up = P.dir > 0;
      // the clock starts on crossing the line going up, or on pulling away from a car
      // standing on it (the drive can start right on the line)
      if (!race.running && up && P.s > prevS && prevS <= race.startM + 25 && P.s >= race.startM) {
        race.running = true;
        race.t0 = now;
        announce('Green flag. The clock is running.');
      }
      if (race.running && (!up || P.s < race.startM - 5)) {
        race.running = false; // turned back: the run is off
        clockEl.textContent = 'Run off: the clock starts again at Mile 7';
      }
      // the finish line: just below the summit sign, where the car pulls up
      if (race.running && P.s >= L.length - 40) {
        race.running = false;
        const t = (now - race.t0) / 1000;
        race.best = race.best ? Math.min(race.best, t) : t;
        const gap = t - RECORD;
        const msg = `Finish: ${fmtClock(t)} · ${gap >= 0 ? `+${fmtClock(gap)} on` : `${fmtClock(-gap)} under`} the record (7:57.1)`;
        clockEl.textContent = msg;
        hint(msg, 6000);
        announce(msg);
        return;
      }
      if (race.running) {
        const txt = `▚ ${fmtClock((now - race.t0) / 1000)}`;
        if (txt !== race.shown) clockEl.textContent = race.shown = txt;
      }
    }
    const carPt = {};
    const carAhead = {};
    const carFar = {};
    function carJump(target) {
      const L = trail.lines[P.li];
      const m = target.li === P.li ? target.m : P.s;
      P.s = clamp(m - P.dir * 40, 0, L.length);
      P.spd = 0;
      P.look = 0;
      P.lookT = 0;
      P.pitch = -0.04;
      trail.pointAt(P.li, P.s, carPt);
      P.x = carPt.x;
      P.z = carPt.z;
      P.head = P.yaw = Math.atan2(-carPt.tx * P.dir, -carPt.tz * P.dir);
      requestAround(P.x, P.z);
    }
    function stepCar(dt, now) {
      const L = trail.lines[P.li];
      const [lx, ly] = controls.takeLook();
      if (lx || ly) {
        P.look = clamp(P.look - lx * 0.0042, -2.9, 2.9);
        P.pitch = clamp(P.pitch - ly * 0.0036, -0.9, 0.8);
        P.lookT = now;
        if (moment) endMoment();
      }
      const ax = helpEl.hidden && !infoPoi ? controls.axes() : { fwd: 0, side: 0, turn: 0, run: false };
      const turn = ax.turn + ax.side;
      if (Math.abs(turn) > 0.05) {
        P.look = clamp(P.look - turn * 1.6 * dt, -2.9, 2.9);
        P.lookT = now;
      }
      // the view drifts back to the road ahead when you stop looking around
      if (!reduced && now - P.lookT > 2500 && now - controls.lookedAt > 2500) P.look *= 1 - Math.min(1, dt * 1.4);
      if (Math.abs(ax.fwd) > 0.05 && moment) endMoment();
      // how sharply the road bends over the next 35 m sets a comfortable speed
      trail.pointAt(P.li, P.s, carPt);
      trail.pointAt(P.li, clamp(P.s + P.dir * 35, 0, L.length), carFar);
      const bend = Math.abs(wrap(Math.atan2(carFar.tx, carFar.tz) - Math.atan2(carPt.tx, carPt.tz))) / 35;
      const R = race.on;
      const vmax = R ? RACE.vmax : VMAX;
      const safe = clamp(Math.sqrt((R ? RACE.grip : 2.6) / Math.max(bend, 1e-4)), 5, vmax);
      // at race pace, look further ahead: brake for the bend before it comes
      let safeAhead = safe;
      if (R) {
        for (const d of [60, 110, 170]) {
          trail.pointAt(P.li, clamp(P.s + P.dir * d, 0, L.length), carAhead);
          trail.pointAt(P.li, clamp(P.s + P.dir * (d + 35), 0, L.length), carFar);
          const b2 = Math.abs(wrap(Math.atan2(carFar.tx, carFar.tz) - Math.atan2(carAhead.tx, carAhead.tz))) / 35;
          const v2 = Math.sqrt(RACE.grip / Math.max(b2, 1e-4));
          // the speed from which the brakes bring the car down to v2 in d metres
          safeAhead = Math.min(safeAhead, Math.sqrt(v2 * v2 + 2 * RACE.brake * 0.8 * d));
        }
        trail.pointAt(P.li, clamp(P.s + P.dir * 35, 0, L.length), carFar);
      }
      const prevS = P.s;
      if (Math.abs(ax.fwd) > 0.05 && P.follow) setFollow(false);
      if (moment) P.spd = Math.max(0, P.spd - 6 * dt);
      else if (ax.fwd > 0.05) P.spd += ax.fwd * (R ? (ax.run ? RACE.accHard : RACE.acc) : ax.run ? 4.2 : 2.6) * dt;
      else if (ax.fwd < -0.05) P.spd += ax.fwd * (R ? RACE.brake : 7) * dt;
      else if (P.follow) P.spd += R ? clamp(Math.min(vmax, safeAhead) - P.spd, -RACE.brake * dt, RACE.acc * dt) : clamp(Math.min(CRUISE, safe) - P.spd, -4.5 * dt, 1.8 * dt);
      else P.spd -= (0.25 + P.spd * 0.03) * dt; // rolling, in gear
      P.spd = clamp(P.spd, 0, vmax);
      P.load = moment ? 0 : ax.fwd > 0.05 ? ax.fwd * (ax.run ? 1 : 0.75) : P.follow ? clamp((Math.min(R ? vmax : CRUISE, R ? safeAhead : safe) - P.spd) * 0.4 + 0.25, 0, 1) : 0.05;
      if (P.spd > safe * 1.35 && now - P.warnT > 4000) {
        P.warnT = now;
        hint('Ease off for the bend');
      }
      // past what the tyres hold, the extra just scrubs away
      if (P.spd > safe * 1.6) P.spd += (safe * 1.6 - P.spd) * Math.min(1, dt * 3);
      P.s += P.dir * P.spd * dt;
      if (P.s <= 0 || P.s >= L.length) {
        P.s = clamp(P.s, 0, L.length);
        if (P.spd > 0.5) hint(P.dir > 0 === P.s >= L.length ? 'End of the road' : 'Back at the start');
        P.spd = 0;
        if (P.follow) setFollow(false);
      }
      trail.pointAt(P.li, P.s, carPt);
      trail.pointAt(P.li, clamp(P.s + P.dir * 7, 0, L.length), carAhead);
      const fx = carPt.tx * P.dir;
      const fz = carPt.tz * P.dir;
      // keep right: the lane is a quarter of the road over from its middle
      const lane = Math.min(1.9, trail.width * 0.24);
      const nx = carPt.x - fz * lane;
      const nz = carPt.z + fx * lane;
      const moved = Math.hypot(nx - P.x, nz - P.z);
      P.vx = fx * P.spd;
      P.vz = fz * P.spd;
      P.x = nx;
      P.z = nz;
      if (moved < 60) P.walked += moved; // a jump is not a drive
      // where on the road the car is, for the next stop, the map and the HUD
      P.near.li = P.li;
      P.near.m = P.s;
      P.near.d = lane;
      P.near.x = carPt.x;
      P.near.z = carPt.z;
      P.near.tx = carPt.tx;
      P.near.tz = carPt.tz;
      P.h = roadY(P.x, P.z, P.li, P.s);
      const hx = carAhead.x - carPt.x;
      const hz = carAhead.z - carPt.z;
      const hl = Math.hypot(hx, hz);
      if (hl > 0.5) P.head += wrap(Math.atan2(-hx, -hz) - P.head) * Math.min(1, dt * 5);
      // the body leans back on the climb, forward on the way down
      const sAhead = clamp(P.s + P.dir * 7, 0, L.length);
      const grade = hl > 0.5 ? (roadY(carAhead.x, carAhead.z, P.li, sAhead) - roadY(carPt.x, carPt.z, P.li, P.s)) / hl : 0;
      P.grade += (grade - P.grade) * Math.min(1, dt * 3);
      const turnAhead = wrap(Math.atan2(carFar.tx * P.dir, carFar.tz * P.dir) - Math.atan2(fx, fz));
      P.steer += (turnAhead - P.steer) * Math.min(1, dt * 4);
      if (moment && !reduced) P.look += dt * 0.22; // a slow look around at the top
      P.yaw = P.head + P.look;
      const hum = reduced ? 0 : Math.sin(now * 0.09) * 0.006 * Math.min(1, P.spd / 4) + (R ? Math.sin(now * 0.21) * 0.004 * Math.min(1, P.spd / 20) : 0);
      const roll = reduced ? 0 : clamp(P.steer * P.spd * (R ? 0.0016 : 0.004), -0.04, 0.04);
      camera.position.set(P.x, P.h + (R ? RACE.eye : CAR_EYE) + hum, P.z);
      camera.rotation.set(P.pitch + Math.atan(P.grade) * 0.6, P.yaw, roll);
      raceClock(now, prevS);
      // the engine: a six-speed box, shifting near 7,000 rpm (taller gears at race pace)
      const top = R ? 66 : 42;
      const gears = [0.2, 0.34, 0.48, 0.62, 0.8, 1].map((k) => k * top);
      let g = 0;
      while (g < 5 && P.spd > gears[g] * 0.97) g++;
      const lo = g ? gears[g - 1] * 0.6 : 0;
      const rpm = 900 + clamp((P.spd - lo) / (gears[g] - lo), 0, 1) * (R ? 7400 : 4600);
      audio.engine(rpm, P.load || 0, P.spd);
    }

    /* the dashboard: speed, mile, elevation, grade, next stop, and the wheel */
    const dashEl = car ? $('.walk__dash') : null;
    const dash = dashEl
      ? {
          spd: dashEl.querySelector('[data-d-spd]'),
          unit: dashEl.querySelector('[data-d-unit]'),
          bar: dashEl.querySelector('[data-d-bar]'),
          mile: dashEl.querySelector('[data-d-mile]'),
          elev: dashEl.querySelector('[data-d-elev]'),
          grade: dashEl.querySelector('[data-d-grade]'),
          next: dashEl.querySelector('[data-d-next]'),
        }
      : null;
    // the wheel turns with the steering: set on the wheel alone (on the dash,
    // the whole dash was restyled every frame), and only when it moves
    const wheelEl = dashEl?.querySelector('.walk__wheel') || dashEl;
    let wheelAt = '';
    function updateDash(nextStop) {
      const L = trail.lines[P.li];
      const metric = isMetric();
      const v = P.spd * (metric ? 3.6 : 2.236936);
      dash.spd.textContent = String(Math.round(v));
      dash.unit.textContent = metric ? 'km/h' : 'mph';
      // the bar fills to the pace's own top speed
      const n = clamp(Math.round((P.spd / (race.on ? RACE.vmax : VMAX)) * 12), 0, 12);
      dash.bar.textContent = '▮'.repeat(n) + '▯'.repeat(12 - n);
      // mile markers count up the road; the line is scaled to the road's real length
      const along = P.dir > 0 ? P.s : L.length - P.s;
      const miles = route.roadMiles || L.length / 1609.344;
      const mi = (along / L.length) * miles;
      dash.mile.textContent = (metric ? mi * 1.609344 : mi).toFixed(1);
      dash.mile.previousElementSibling.textContent = metric ? 'Km' : 'Mile';
      dash.elev.textContent = elev(P.h / FT);
      dash.grade.textContent = `${Math.round(P.grade * 100)}%`;
      dash.next.textContent = nextStop ? nextStop.name : '—';
      readEl.textContent = `${metric ? `km ${(mi * 1.609344).toFixed(1)}` : `Mile ${mi.toFixed(1)}`} · ${elev(P.h / FT)} · ${Math.round(v)} ${metric ? 'km/h' : 'mph'}`;
    }

    /** The torch in your hand, and the lantern at the nearest sign. */
    const lampRight = new THREE.Vector3();
    function updateLamps(dt, t) {
      const target = lampOn && isNight() ? 1 : 0;
      lampLevel = reduced ? target : lampLevel + (target - lampLevel) * Math.min(1, dt * 6);
      // held at the chest, a little right of centre, aimed where you look (a touch lower,
      // onto the path ahead); the beam sways a little with each stride
      if (car) {
        // headlights: low on the car's nose, along the road, not where you look
        const hx = -Math.sin(P.head);
        const hz = -Math.cos(P.head);
        lamp.position.set(P.x + hx * 1.8, P.h + 0.75, P.z + hz * 1.8);
        lamp.target.position.set(P.x + hx * 30, P.h + 0.75 + P.grade * 30 - 2.4, P.z + hz * 30);
        lamp.target.updateMatrixWorld();
        lamp.intensity = 190 * lampLevel;
      } else {
        lampRight.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
        const sway = reduced ? 0 : Math.sin(P.phase) * 0.025 * Math.min(1, Math.hypot(P.vx, P.vz) / 2);
        const pitch = P.pitch - 0.14;
        const yaw = P.yaw + sway;
        lamp.position.set(P.x + lampRight.x * 0.25, P.h + 1.35, P.z + lampRight.z * 0.25);
        lamp.target.position.set(
          lamp.position.x - Math.sin(yaw) * Math.cos(pitch) * 10,
          lamp.position.y + Math.sin(pitch) * 10,
          lamp.position.z - Math.cos(yaw) * Math.cos(pitch) * 10,
        );
        lamp.target.updateMatrixWorld();
        lamp.intensity = 80 * lampLevel;
      }
      // the nearest sign's lantern lights its post and the ground around it
      let best = null;
      let bd = 70;
      if (isNight()) {
        for (const p of pois) {
          if (p.sx == null) continue;
          const d = Math.hypot(p.sx - P.x, p.sz - P.z);
          if (d < bd) [best, bd] = [p, d];
        }
      }
      if (best) {
        const c = Math.cos(best.sign.rotation.y);
        const sn = Math.sin(best.sign.rotation.y);
        // the glass hangs 0.5 m along the board, 0.13 m in front
        signLamp.position.set(best.sx + c * 0.5 + sn * 0.13, best.sy + 0.85, best.sz - sn * 0.5 + c * 0.13);
        signLamp.intensity = 18 * (reduced ? 1 : 0.94 + 0.06 * Math.sin(t * 11.3 + 2));
      } else signLamp.intensity = 0;
    }

    function nextStopOf() {
      const cur = P.near.li == null ? trail.nearest(P.x, P.z, P.near) : P.near;
      const dir = car ? P.dir : P.follow ? P.fdir : 1;
      if (dir > 0) return pois.find((p) => !p.visited && (p.li > cur.li || (p.li === cur.li && p.m > cur.m - 10))) || null;
      return [...pois].reverse().find((p) => !p.visited && (p.li < cur.li || (p.li === cur.li && p.m < cur.m + 10))) || null;
    }

    function loop(now) {
      raf = 0;
      if (closed || document.hidden) {
        last = 0;
        return;
      }
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const __T = window.__walkT; let __t = __T ? performance.now() : 0; const __m = __T ? (k) => { const n = performance.now(); __T[k] = (__T[k] || 0) + n - __t; __t = n; } : () => {}; // TEMP debug, remove

      if (car) stepCar(dt, now);
      else stepWalker(dt, now);
      if (wheelEl && !reduced) {
        const a = `${clamp(P.steer * 95, -200, 200).toFixed(1)}deg`;
        if (a !== wheelAt) wheelEl.style.setProperty('--steer', (wheelAt = a));
      }
      __m('step'); // TEMP debug, remove

      // keep the world around the walker; one heavy rebuild a frame at most
      if (Math.hypot(P.x - reqX, P.z - reqZ) > 300) requestAround(P.x, P.z);
      let busy = terrain.update(P.x, P.z, now, flora.radius * 0.85) >= 0;
      if (tilesDirty && now - lastTileAt > 350) {
        tilesDirty = false;
        const box = tileFailed ? null : tileBox;
        const r = Math.max(flora.radius, 700) + 60; // the trees, and the trail's ribbon (700 m)
        const near = !box || (P.x + r > box[0] && P.x - r < box[2] && P.z + r > box[1] && P.z - r < box[3]);
        tileBox = null;
        tileFailed = false;
        ground.invalidate();
        flora.invalidate(box);
        if (near) {
          trail.update(P.x, P.z, true);
          roadside?.update(P.x, P.z, true);
          busy = true;
        }
        placeSigns();
        if (cardPoi) showCard(cardPoi, true); // its height may have come in
      }
      if (!busy) busy = flora.update(P.x, P.z);
      // (the roadside waits for a frame without a trail rebuild)
      if (!busy && !trail.update(P.x, P.z)) roadside?.update(P.x, P.z);
      __m('world'); // TEMP debug, remove

      sky.update(camera, now / 1000);
      pass.time = now / 1000;
      if (!reduced) SHARED.uTime.value = now / 1000; // wind in the trees and grass
      applyWeather(dt, now / 1000);
      updateLamps(dt, now / 1000);
      __m('weather'); // TEMP debug, remove
      camera.updateMatrixWorld();
      pass.render(scene, camera);
      __m('render'); // TEMP debug, remove

      if (now - lastSense > 450) {
        lastSense = now;
        sense();
      }
      __m('sense'); // TEMP debug, remove
      if (now - lastPeaks > 900) {
        lastPeaks = now;
        checkPeaks();
      }
      __m('peaks'); // TEMP debug, remove
      const nextStop = nextStopOf();
      updateMarks(nextStop);
      __m('marks'); // TEMP debug, remove
      const bearing = bearingOf(-Math.sin(P.yaw), -Math.cos(P.yaw));
      drawCompass(bearing, nextStop);
      __m('compass'); // TEMP debug, remove

      // the stop in front of you
      let best = null;
      let bestScore = Infinity;
      for (const p of pois) {
        if (p.sx == null) continue;
        const dx = p.sx - P.x;
        const dz = p.sz - P.z;
        const d = Math.hypot(dx, dz);
        if (d > 45) continue;
        const ang = Math.acos(clamp((dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw)) / (d || 1), -1, 1));
        if (d > 14 && ang > 0.95) continue;
        const score = d + ang * 20;
        if (score < bestScore) [best, bestScore] = [p, score];
      }
      if (best !== cardPoi) showCard(best);
      if (best && !best.visited && (Math.hypot(best.sx - P.x, best.sz - P.z) < 20 || now - cardSince > 1500)) {
        best.visited = true;
        audio.found();
        lastMap = 0;
      }
      for (const g of goals) {
        if (!g.done && g.sx != null && Math.min(Math.hypot(g.x - P.x, g.z - P.z), Math.hypot(g.sx - P.x, g.sz - P.z)) < 30) startMoment(g);
      }
      if (moment && now - moment.t0 > 14000) endMoment();

      if (now - lastHud > 250) {
        lastHud = now;
        const n = P.near;
        const L = trail.lines[n.li];
        if (dash) updateDash(nextStop);
        else readEl.textContent = `${L ? `${dist(n.m)} / ${dist(L.length)}` : ''} · ${elev(P.h / FT)} · ${compassWord(bearing)}`;
        const ready = terrain.ready && heights.need(P.x, P.z, 400, 13);
        if (ready && !readyAt) readyAt = now;
        if (heights.stats.ready === 0 && heights.stats.failed > 3) statusEl.textContent = 'Could not load the terrain. Check the connection and try again.';
        else if (!ready && now - started < 15000) statusEl.textContent = `Loading terrain · ${heights.busy} tiles to go`;
        else statusEl.textContent = '';
        statusEl.classList.toggle('is-on', Boolean(statusEl.textContent));
        audio.update({
          x: P.x,
          y: P.h + EYE,
          z: P.z,
          fx: -Math.sin(P.yaw),
          fz: -Math.cos(P.yaw),
          exposure: here.exposure,
          forest: here.forest,
          season: env.season,
          night: isNight(),
          lake: here.lake,
          creek: here.creek,
          wind: weather.s.gust,
          rain: weather.s.rain,
          snow: weather.s.snow,
          wet: weather.s.wet,
          now: now / 1000,
          birdAt: () => (here.forest > 0.2 || here.surface === 'grass') && P.h < (here.T || 3500) + 250 ? flora.treeNear(P.x, P.z, 45, Math.random) : null,
        });
      }
      if (mapOn && now - lastMap > 200) {
        lastMap = now;
        drawMap();
      }
      __m('rest'); // TEMP debug, remove
      raf = requestAnimationFrame(loop);
    }
    const kick = () => {
      if (!raf && !closed) raf = requestAnimationFrame(loop);
    };
    const onVis = () => {
      audio.pause(document.hidden);
      kick();
    };
    document.addEventListener('visibilitychange', onVis);
    audio.setFalls(pois.filter((p) => p.kind === 'falls').map((p) => ({ x: p.x, y: ground.height(p.x, p.z), z: p.z })));
    kick();

    return {
      action,
      audio,
      tab,
      listen,
      closeInfo,
      dispose() {
        cancelAnimationFrame(raf);
        clearTimeout(fadeTimer);
        ro.disconnect();
        compassRo.disconnect();
        document.removeEventListener('rm:theme', onTheme);
        document.removeEventListener('rm:season', applySeason);
        document.removeEventListener('visibilitychange', onVis);
        controls.dispose();
        audio.dispose();
        heights.dispose();
        terrain.dispose();
        flora.dispose();
        trail.dispose();
        roadside?.dispose();
        sky.dispose();
        precip.dispose();
        for (const p of pois) {
          scene.remove(p.sign);
          if (p.cairn) scene.remove(p.cairn);
        }
        signGeo.dispose();
        signMat.dispose();
        cairnGeo.dispose();
        cairnMat.dispose();
        hookGeo.dispose();
        glassGeo.dispose();
        glassMat.dispose();
        scene.remove(lamp, lamp.target, signLamp);
        pass.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
      },
    };
  }

  return {
    close: () => dlg.close(),
  };
}
