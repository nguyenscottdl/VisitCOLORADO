/* Pikes Peak racing sub-site — entry.
   Reuses the main site's modules (theme, season, sound, nav, cursor, reveal,
   clock, units), its ASCII engine and the walk engine, which drives a car
   here (src/walk/walk.js, vehicle: 'car'). The page's own parts live in
   src/pikes/: the climbing background, the route map, the race sections and
   the facts they are built from. */

import { AsciiField } from './ascii/field.js';
import { initTheme } from './modules/theme.js';
import { initSeason } from './modules/season.js';
import { initSound } from './modules/sound.js';
import { initNav } from './modules/nav.js';
import { initCursor } from './modules/cursor.js';
import { initReveal } from './modules/reveal.js';
import { initClock } from './modules/clock.js';
import { initUnits, elev, applyUnits } from './modules/units.js';
import { routeLines, pointAt } from './modules/routes.js';
import { esc, fetchJSON } from './modules/util.js';
import { initClimb } from './pikes/climb.js';
import { initMap } from './pikes/map.js';
import { initHeroPhotos, initWall, initBand, mountPlates } from './pikes/photos.js';
import { initHero, initCountdown, initCounters, initRail, renderCorners, renderTimeline, renderKings, initHall, renderTracks, renderEvents, initVideo } from './pikes/race.js';
import { RACE, ROAD, STOPS, CORNERS, TIMELINE, KINGS, HALL, TRACKS, MOUNTAIN_EVENTS, VIDEO, SOURCES } from './pikes/data.js';

initUnits(); // heights and lengths follow the main site's °F / °C choice

let sound = null;
try {
  sound = initSound();
} catch (err) {
  console.warn('Pikes Peak: shared sound module did not start.', err);
}
initTheme();
initSeason();
initNav({ sound });
initCursor();
initClock();

/* ---------- the climb in the background ---------- */
initClimb(document.getElementById('climb'), { gauge: document.getElementById('gauge'), fmt: elev });

/* ---------- sections from data ---------- */
initHero(document.getElementById('top'));
initHeroPhotos(document.getElementById('top'));
initWall(document.getElementById('wallRoot'));
initBand(document.getElementById('pano'), 'view-north-summit');
initCountdown(document.querySelector('[data-countdown]'), RACE.next.date);
renderCorners(document.getElementById('corners'), CORNERS);
renderTimeline(document.getElementById('timeline'), TIMELINE);
for (const r of document.querySelectorAll('.pk-rail')) initRail(r);
renderKings(document.getElementById('kingsList'), KINGS);
initHall(document.getElementById('hallRoot'), HALL);
renderTracks(document.getElementById('tracks'), TRACKS);
renderEvents(document.getElementById('events'), MOUNTAIN_EVENTS);
document.getElementById('sources').innerHTML = SOURCES.map(
  ([label, url]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} <span aria-hidden="true">↗</span></a></li>`,
).join('');
document.querySelector('[data-video-note]').textContent = VIDEO.note;
initVideo(document.getElementById('video'), VIDEO);
// the track cards reveal like the rest
for (const li of document.querySelectorAll('#tracks > li')) li.setAttribute('data-reveal', '');
// photo plates on the track and timeline cards, and in the drive section
mountPlates(document);
applyUnits();
initCounters();
initReveal();

/* ---------- the footer band's ASCII scene (the video's poster is a photo plate) ---------- */
const bandField = new AsciiField(document.getElementById('bandArt'), {
  seed: 31,
  scene: 'band',
  theme: 'night',
  drift: 0.5,
  fps: 20,
  maxCells: 50000,
});
void bandField;

/* ---------- the drive: the walk engine, in a car, on the highway line ---------- */
let walk = null;
let toursP = null;
async function openDrive(fromMile, opener) {
  if (walk) return;
  opener?.setAttribute('aria-busy', 'true');
  try {
    toursP ??= fetchJSON('Assets/Data/tours.json').catch(() => []);
    const [{ openWalk }, r, tours] = await Promise.all([import('./walk/walk.js'), routeLines('pikes-peak'), toursP]);
    const hw = r.lines.find((l) => l.index === 0);
    if (!hw) throw new Error('no highway line');
    const t = (Array.isArray(tours) ? tours : tours?.tours || []).find((x) => x.id === 'pikes-peak') || {};
    // the stops sit on the road by mile marker (the line scaled to the road's 19 miles)
    const waypoints = STOPS.map((s) => {
      const p = pointAt(hw, s.mi / ROAD.miles);
      return { name: s.name, kind: s.kind, note: s.note, ft: s.ft, lat: p.lat, lon: p.lon };
    });
    const mile = Math.max(0, Math.min(ROAD.miles - 1, fromMile || 0));
    walk = openWalk({
      route: { ...t, id: 'pikes-peak', title: 'Pikes Peak Highway', type: 'Scenic drive', waypoints, roadMiles: ROAD.miles },
      sound,
      opener,
      start: { line: 0, p: mile / ROAD.miles },
      code: mile ? `PP—02 · mile ${mile}` : 'PP—02',
      vehicle: 'car',
      onClose: () => {
        walk = null;
      },
    });
  } catch (err) {
    console.warn('[pikes] the drive could not start:', err);
    const note = document.querySelector('[data-drive-note]');
    if (note) note.textContent = 'The drive could not start here. It needs WebGL2 and a connection for the terrain.';
  } finally {
    opener?.removeAttribute('aria-busy');
  }
}
document.querySelector('[data-drive-start]')?.addEventListener('click', (e) => openDrive(0, e.currentTarget));

/* ---------- PP—01: the mountain in 3D (the flat character map where there is no WebGL2) ---------- */
const mapOpts = {
  stops: STOPS,
  roadMiles: ROAD.miles,
  onDrive: (stop, btn) => openDrive(stop.mi, btn),
};
const peakEl = document.getElementById('peakMap');
import('./pikes/peak3d.js')
  .then(({ canRun3D, initPeak3D }) => {
    if (!canRun3D()) throw new Error('no WebGL2');
    initPeak3D(peakEl, mapOpts);
  })
  .catch((err) => {
    console.warn('[pikes] the 3D view is not available; using the flat map.', err?.message || err);
    peakEl.classList.remove('pk-map--3d');
    for (const g of peakEl.querySelectorAll('.pk-views')) g.remove();
    initMap(peakEl, mapOpts);
  });
