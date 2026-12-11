// Terminal page entry

import { initSound } from './modules/sound.js';
import { declareSetting, setting, openMixer, closeMixer, mixerOpen } from './modules/mixer.js';
import { initTerminal } from './terminal/terminal.js';
import { createFs } from './terminal/fs.js';
import { grid, compose } from './terminal/screen.js';
import { paint } from './terminal/paint.js';
import { createFlat } from './terminal/flat.js';
import { crtHum } from './terminal/hum.js';
import { gst } from './terminal/gst.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const box = document.getElementById('termScreen');
const glCanvas = document.getElementById('termCrt');
const clockText = document.getElementById('termClock');
const source = document.createElement('canvas');
source.setAttribute('aria-hidden', 'true');
const ctx = source.getContext('2d');

// Page soundscape: the CRT hum, plus a Space bus kept for the singularity
let space = null;
const ambience = (AC, master, mix) => {
  space = { AC, out: mix.bus('space', master) };
  return crtHum(AC, mix.bus('scene', master));
};
ambience.channels = ['scene', 'space'];

let sound = null;
try {
  sound = initSound({ ambience });
} catch (err) {
  console.warn('Terminal: the shared sound module did not start.', err);
}
try {
  declareSetting('ascii', { label: 'ASCII filter', group: 'Picture', value: true });
} catch {
  // the view keeps its ASCII filter on
}

let dirty = true;
let cursorOn = true;
let paused = false;
let g = null;
const capture = new URLSearchParams(location.search).has('capture');

// Opens the singularity view; the CRT rests while it is open
async function launch() {
  const m = await import('./terminal/singularity.js');
  const view = await m.openSingularity({
    reduced,
    capture,
    snapshot: source,
    audio: () => (sound?.on ? space : null),
    ascii: setting('ascii'),
    openMixer: (b) => openMixer(b),
    mixerOpen,
  });
  if (view.ok) {
    paused = true;
    view.closed.then(() => {
      if (mixerOpen()) closeMixer();
      paused = false;
      dirty = true;
    });
  }
  return view;
}

const term = initTerminal(box, {
  onChange: () => {
    dirty = true;
    cursorOn = true;
  },
  tick: () => sound?.tick(),
  fs: createFs(),
  cols: () => (g ? g.cols - 4 : 76),
  cellAspect: () => (g ? g.cw / g.ch : 0.5),
  pageRows: () => (g ? g.rows - 3 : 10),
  launch,
});
// CRT loads lazily; flat screen if Three.js fails
let crt = null;
const crtReady = import('./terminal/crt.js')
  .then((m) => m.createCrt(glCanvas, source, { reduced, preserve: capture }))
  .catch((err) => {
    console.warn('Terminal: the CRT effect did not load; showing a flat screen.', err);
    return createFlat(glCanvas, source);
  });

let charW = 0.6;

function measure() {
  ctx.font = '100px "JetBrains Mono", ui-monospace, monospace';
  charW = ctx.measureText('M').width / 100 || 0.6;
}

function layout() {
  const vv = window.visualViewport;
  root.style.setProperty('--term-vh', `${Math.round(vv ? vv.height : innerHeight)}px`);
  const r = box.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pad = Math.max(10, Math.min(r.width, r.height) * 0.035); // margin off the curved edge
  g = grid(r.width - pad * 2, r.height - pad * 2, charW);
  g.dpr = dpr;
  g.ox = (r.width - g.cols * g.cw) / 2;
  g.oy = (r.height - g.rows * g.ch) / 2;
  source.width = Math.max(1, Math.round(r.width * dpr));
  source.height = Math.max(1, Math.round(r.height * dpr));
  crt.resize(r.width, r.height, dpr);
  dirty = true;
}

function render() {
  const rows = compose({
    cols: g.cols,
    rows: g.rows,
    clock: gst(new Date()),
    session: term.session(),
    body: term.body(),
    prompt: term.input() ?? undefined,
    scroll: term.scroll(),
  });
  term.clampScroll(rows.maxScroll);
  paint(ctx, rows, g, cursorOn);
  crt.update();
  dirty = false;
}

let start = 0;
let last = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (!g || paused) return;
  if (!start) start = t;
  crt.power = reduced ? 1 : Math.min(1, (t - start) / 500);
  const moving = !reduced && crt.mode === 'gl';
  const due = dirty || crt.power < 1 || (moving && t - last >= 33);
  if (!due) return;
  if (dirty) render();
  crt.draw(t);
  last = t;
}

function tickClock() {
  clockText.textContent = `Galactic Standard Time: ${gst(new Date())}`;
  dirty = true;
}

const fontReady = document.fonts?.load
  ? Promise.race([document.fonts.load('16px "JetBrains Mono"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => null)
  : Promise.resolve();

Promise.all([fontReady, crtReady]).then(([, made]) => {
  crt = made;
  measure();
  layout();
  tickClock();
  setInterval(tickClock, 1000);
  if (!reduced) {
    setInterval(() => {
      cursorOn = !cursorOn;
      dirty = true;
    }, 530);
  }
  addEventListener('resize', layout);
  window.visualViewport?.addEventListener('resize', layout);
  addEventListener('focus', () => paused || term.focus());
  // wheel up goes back through the output
  box.addEventListener(
    'wheel',
    (e) => {
      if (!e.deltaY) return;
      term.scrollBy(Math.sign(e.deltaY) * -3);
      dirty = true;
    },
    { passive: true },
  );
  requestAnimationFrame(frame);
});
