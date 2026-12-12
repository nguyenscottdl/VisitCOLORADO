// Singularity view: full-screen black hole behind a glass frame

import { SHAPE, clumps } from './hole.js';
import { INTRO, introAt } from './intro.js';
import { bob, tremor, createZoom, createQuality, cameraBasis, bandNormal } from './view-camera.js';
import { createCosmos, createVoomClock, createZoomVoom } from './cosmos.js';
import { createSpaceRenderer, glyphAtlas } from './space-render.js';
import { bakeSky } from './sky.js';
import { STOPS, SEG, HOME_STOP, eraAt, crossed, createTimeline } from './eras.js';
import { loadBodies } from './bodies.js';
import { rocksFor } from './debris.js';
import { createCompass } from './compass.js';

const NCLUMP = 28;
const HINT = 'Singularity open. Scroll or press plus and minus to zoom. Escape closes.';
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape']);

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
  el.innerHTML = `<canvas class="term-game__view" aria-hidden="true"></canvas><div class="term-game__glass" aria-hidden="true"></div><p class="term-game__tag mono">CYN // SINGULARITY</p><p class="sr-only" id="termGameHint">${HINT}</p>${
    openMixer ? '<button type="button" class="term-game__mix mono" aria-haspopup="dialog" aria-label="Sound mixer and picture settings">mixer</button>' : ''
  }<button type="button" class="term-game__close mono" aria-label="Close the singularity (Escape)">✕ esc</button>`;
  const canvas = el.querySelector('canvas');
  const mixBtn = el.querySelector('.term-game__mix');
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
  let phase = null;
  let cosmos = null;
  let state = { phase: 'done', dist: SHAPE.camDist, target: SHAPE.camDist, scale: quality.scale };
  let timeline = createTimeline({ start: era });
  let cam = home;
  let draws = 0;
  let fade = 1;
  let fadeFrom = -1;
  bodies.ready.then(() => {
    needs = true;
  });
  const compass = createCompass({
    onGo: (i) => {
      if (mixerOpen()) return;
      skip();
      goTo(i);
    },
  });
  el.append(compass.el);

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
    needs = true;
  }

  function draw(dt) {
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
    draws++;
    state = { phase: st.phase, dist: d, target: zoom.target, scale: quality.scale };
  }

  // Starts or stops the sound with the page's sound switch
  function syncAudio(dt) {
    let a = null;
    try {
      a = audio();
    } catch {
      a = null;
    }
    if (a && !cosmos) {
      cosmos = createCosmos(a.AC, a.out, { bed: a.bed ?? null });
      if (phase && phase !== 'done') cosmos.cue(phase);
    } else if (!a && cosmos) {
      cosmos.stop();
      cosmos = null;
    }
    if (!cosmos) return;
    clock += dt / 1000;
    if (phase === 'warp' || phase === 'arrive' || phase === 'done') cosmos.start();
    if (phase !== 'done') return;
    cosmos.setDist(state.dist);
    if (voomClock.due(clock)) cosmos.voom(0.6 + 0.4 * Math.random(), Math.random() * 1.6 - 0.8);
    const z = zoomVoom.feed(clock, state.dist);
    if (z) cosmos.voom(z, Math.random() * 1.2 - 0.6);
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
    syncAudio(dt);
    if (reduced) {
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
    if (now - lastDraw < 15) return;
    const gap = now - lastDraw;
    lastDraw = now;
    if (gap < 100) space.setScale(quality.sample(gap));
    needs = false;
    draw(Math.min(gap, 100) / 1000);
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
    if (e.key === 'Tab') {
      // Tab cycles through the view's buttons
      e.preventDefault();
      const bs = [...el.querySelectorAll('button')];
      const i = bs.indexOf(document.activeElement);
      const next = i < 0 ? (e.shiftKey ? bs.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + bs.length) % bs.length;
      bs[next].focus({ preventScroll: true });
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(null);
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
  const onWheel = (e) => {
    if (e.target.closest?.('.mixer')) return;
    e.preventDefault();
    skip();
    zoom.wheel(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1));
    needs = true;
  };
  const pointers = new Map();
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  let pinchFrom = 0;
  const onDown = (e) => {
    if (e.target.closest('button, .mixer')) return;
    skip();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) pinchFrom = spread();
  };
  const onMove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size !== 2) return;
    const now = spread();
    if (pinchFrom > 0 && now > 0) zoom.pinch(now / pinchFrom);
    pinchFrom = now;
    needs = true;
  };
  const onUp = (e) => {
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
    else if (wasFull) close(null);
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
    done = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('rm:setting', onSetting);
    document.removeEventListener('fullscreenchange', onFs);
    canvas.removeEventListener('webglcontextlost', onLost);
    el.removeEventListener('wheel', onWheel);
    if (document.fullscreenElement === el) document.exitFullscreen?.().catch(() => {});
    cosmos?.stop();
    cosmos = null;
    compass.dispose();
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
  window.addEventListener('resize', onResize);
  window.addEventListener('rm:setting', onSetting);
  document.addEventListener('fullscreenchange', onFs);
  canvas.addEventListener('webglcontextlost', onLost);
  el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.querySelector('.term-game__close').addEventListener('click', () => close(null));
  mixBtn?.addEventListener('click', () => openMixer(mixBtn));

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
      get size() {
        return { w: W, h: H };
      },
      get ascii() {
        return asciiOn;
      },
      get state() {
        return { ...state, target: zoom.target };
      },
      get audio() {
        return cosmos ? 'on' : 'off';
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
