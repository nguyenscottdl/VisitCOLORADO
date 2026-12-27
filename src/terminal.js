// Terminal page entry

import { initSound } from './modules/sound.js';
import { declareSetting, setting, openMixer, closeMixer, mixerOpen } from './modules/mixer.js';
import { initTerminal } from './terminal/terminal.js';
import { createFs } from './terminal/fs.js';
import { grid, compose } from './terminal/screen.js';
import { paint } from './terminal/paint.js';
import { createFlat } from './terminal/flat.js';
import { prefetchTapes, decodeTapes, terminalScape } from './terminal/scape.js';
import { createBoot, bootRows } from './terminal/boot.js';
import { gst } from './terminal/gst.js';
import { cellAt, hitOf } from './terminal/hit.js';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const box = document.getElementById('termScreen');
const glCanvas = document.getElementById('termCrt');
const clockText = document.getElementById('termClock');
const source = document.createElement('canvas');
source.setAttribute('aria-hidden', 'true');
const ctx = source.getContext('2d');
const params = new URLSearchParams(location.search);
const capture = params.has('capture');
// ?quick (or data-quick) skips the power gate and the boot
const quick = params.has('quick') || root.hasAttribute('data-quick');

// Page soundscape: the user's tapes, plus a Space bus for the singularity
const bytes = quick ? null : prefetchTapes();
let space = null;
let scape = null;
const ambience = (AC, master, mix) => {
  const tapes = decodeTapes(AC, bytes ?? prefetchTapes());
  space = {
    AC,
    out: mix.bus('space', master),
    music: mix.bus('music', master),
    get bed() {
      return tapes.get('planet');
    },
    get blizzard() {
      return tapes.get('blizzard');
    },
    get steps() {
      return tapes.get('steps');
    },
    get door() {
      return tapes.get('door');
    },
    later: (k) => tapes.later(k),
  };
  scape = terminalScape(AC, { scene: mix.bus('scene', master), ui: mix.bus('ui', master) }, tapes);
  return scape;
};
ambience.channels = ['scene', 'space', 'music'];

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
// CRT switch-on start; far in the past while the power gate shows
let start = quick ? 0 : -1e9;
// words a tap can pick in the last frame drawn
let hits = [];

// Uzi Server Control while it is open: it draws the screen instead of the shell
let app = null;

// Opens Uzi Server Control inside the CRT, in the terminal's own text
async function openUzi({ token, user, role, note }) {
  const [{ createUziApp }, { createAsciiView }] = await Promise.all([import('./terminal/uzi-app.js'), import('./terminal/uzi-ascii.js')]);
  const view = await createAsciiView({ reduced, cellAspect: () => (g ? g.cw / g.ch : 0.5) }).catch(() => null);
  app = createUziApp({
    root: box,
    token,
    note,
    who: `${user} · ${role}`,
    view,
    tick: () => scape?.click(),
    onChange: () => {
      dirty = true;
    },
  });
  app.closed.then(() => {
    app = null;
    view?.dispose();
    dirty = true;
  });
  dirty = true;
  return { ok: true, closed: app.closed };
}

// Opens a program: Uzi Server Control in the CRT, or the singularity view, which rests the CRT
async function launch(name, ctx = {}) {
  if (name === 'uzi') return openUzi(ctx);
  const m = await import('./terminal/singularity.js');
  const view = await m.openSingularity({
    reduced,
    capture,
    snapshot: source,
    audio: () => (sound?.on ? space : null),
    ascii: setting('ascii'),
    openMixer: (b) => openMixer(b),
    mixerOpen,
    where: ctx.where,
    // a skipped login stands where darkxwolf17 stands
    who: () => (ctx.user === 'guest' ? 'darkxwolf17' : ctx.user),
  });
  if (view.ok) {
    paused = true;
    scape?.duck(true);
    view.closed.then(() => {
      if (mixerOpen()) closeMixer();
      scape?.duck(false);
      paused = false;
      dirty = true;
    });
  }
  return view;
}

// The word under a tap, through the CRT curve when it is on
function hitAt(e) {
  if (!g || !hits.length || !(e.clientX || e.clientY)) return null;
  const r = box.getBoundingClientRect();
  return hitOf(hits, cellAt(e.clientX - r.left, e.clientY - r.top, g, { w: r.width, h: r.height, curved: crt?.mode === 'gl' }));
}

let term = null;
function startTerminal() {
  term = initTerminal(box, {
    onChange: () => {
      dirty = true;
      cursorOn = true;
    },
    tick: () => scape?.click(),
    fs: createFs(),
    cols: () => (g ? g.cols - 4 : 76),
    cellAspect: () => (g ? g.cw / g.ch : 0.5),
    pageRows: () => (g ? g.rows - 3 : 10),
    launch,
    hitAt,
  });
  dirty = true;
}

// Power gate, then the boot log, then the terminal
const IGNORED = ['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock'];
const status = quick ? null : Object.assign(document.createElement('p'), { className: 'term-boot', textContent: 'Press any key or click to power on' });
const boot = quick
  ? null
  : createBoot({
      reduced,
      onPower() {
        if (sound && !sound.on) document.getElementById('soundToggle')?.click();
        scape?.startUp();
        status.textContent = 'Booting. Press any key or click to skip.';
        start = 0;
        dirty = true;
      },
      onDone({ skipped }) {
        if (skipped) scape?.stopStartUp();
        removeEventListener('keydown', onBootKey);
        removeEventListener('pointerdown', onBootPoint);
        status.remove();
        startTerminal();
      },
    });

function onBootKey(e) {
  if (IGNORED.includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
  // the mixer keeps its keys; a focused control keeps Enter and Space
  if (e.target.closest?.('.mixer')) return;
  if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('a, button, input')) return;
  e.preventDefault();
  // a held key powers on once and never skips
  if (e.repeat) return;
  if (e.key === 'Escape' && boot.phase() === 'power') location.assign('./#terminal');
  else boot.press();
}

function onBootPoint(e) {
  if (e.button > 0 || e.target.closest?.('a, button, input, .mixer')) return;
  boot.press();
}

if (quick) startTerminal();
else {
  status.setAttribute('role', 'status');
  box.append(status);
  addEventListener('keydown', onBootKey);
  addEventListener('pointerdown', onBootPoint);
}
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
  let rows;
  if (app) {
    rows = app.rows(g.cols, g.rows);
  } else if (boot && boot.phase() !== 'done') {
    rows = bootRows(g.cols, g.rows, boot.phase() === 'power' ? null : boot.elapsed(), { reduced, blink: cursorOn });
  } else {
    rows = compose({
      cols: g.cols,
      rows: g.rows,
      clock: gst(new Date()),
      session: term.session(),
      body: term.body(),
      prompt: term.input() ?? undefined,
      scroll: term.scroll(),
    });
    term.clampScroll(rows.maxScroll);
  }
  hits = rows.hits ?? [];
  paint(ctx, rows, g, cursorOn);
  crt.update();
  dirty = false;
}

let last = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (!g || paused) return;
  if (!start) start = t;
  crt.power = reduced ? 1 : Math.min(1, (t - start) / 500);
  const moving = !reduced && crt.mode === 'gl';
  // the boot log flows on its own
  if (!reduced && boot?.phase() === 'boot' && t - last >= 33) dirty = true;
  // the Uzi view turns
  if (!reduced && app && t - last >= 33) dirty = true;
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
  addEventListener('focus', () => paused || (app ? app.focus() : term?.focus()));
  // taps on the Uzi screen pick rows and actions
  box.addEventListener('click', (e) => {
    if (!app) return;
    const id = hitAt(e);
    if (id) app.tap(id);
    app?.focus();
  });
  // wheel up goes back through the output
  box.addEventListener(
    'wheel',
    (e) => {
      if (!e.deltaY) return;
      term?.scrollBy(Math.sign(e.deltaY) * -3);
      dirty = true;
    },
    { passive: true },
  );
  requestAnimationFrame(frame);
});
