/* AsciiField — paints a flowing ASCII mountain scene into a canvas.

   The scene itself (terrain, weather, wildlife, seasons) is simulated by
   FieldSim (sim.js) in a worker, so a dense grid costs the page's main thread
   only the painting. Each frame the worker returns every cell as (glyph,
   colour bucket, block bucket); this painter maps buckets to the palette of
   the current season and time of day, and draws text one string per
   (row, colour) run, so a full-screen frame is a few hundred fillText calls
   rather than one per cell. If workers are unavailable the same FieldSim runs
   here instead. */

import { hash2, clamp } from './noise.js';
import { C, NC, NB, NP, PAL_LIST, paletteIndex } from './palettes.js';
import { FieldSim } from './sim.js';
import { convertText } from '../modules/units.js';

const SP = 32;
const TILE = 12; // columns per paint tile (see render)
const root = document.documentElement;
const pageSeason = () => root.dataset.season || 'summer';

/* ---------- simulation host: one shared worker ---------- */
let worker; // undefined: not tried yet; null: unavailable
const byId = new Map();
let nextId = 1;

function getWorker() {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./sim.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => byId.get(e.data.id)?.onFrame(e.data);
    worker.onerror = (err) => {
      console.warn('[ascii] scene worker failed; simulating on the main thread instead.', err.message || err);
      worker = null;
      for (const f of byId.values()) f.goLocal();
    };
  } catch {
    worker = null;
  }
  return worker;
}

/* ---------- shared animation loop ---------- */
const fields = new Set();
let raf = 0;

function loop(now) {
  raf = requestAnimationFrame(loop);
  for (const f of fields) f.tick(now);
}

function ensureLoop() {
  if (!raf && !document.hidden && fields.size) raf = requestAnimationFrame(loop);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(raf);
    raf = 0;
  } else {
    for (const f of fields) f.lastNow = 0;
    ensureLoop();
  }
});

/* Page-wide snowfall (src/modules/snow.js): <html data-snow-rate> is flakes per
   100 columns per second; data-snow="on" means the visitor asked for snow, so it
   also settles on the ridges. */
const pageSnowRate = () => Number(root.dataset.snowRate || 0);
const pageSnowOn = () => root.dataset.snow === 'on';
document.addEventListener('rm:snowfall', () => {
  for (const f of fields) f.syncSnow();
});
// peak labels carry elevations: redraw them in the new units
document.addEventListener('rm:unit', () => {
  for (const f of fields) if (f.o.labels) f.render();
});
document.addEventListener('rm:season', (e) => {
  for (const f of fields) f.setSeason(e.detail.season);
});
// a bird call from the soundscape: let one cross the sky
document.addEventListener('rm:critter', (e) => {
  if (!e.detail?.bird) return;
  for (const f of fields) if (f.o.critters) f.flock(e.detail.pan < 0 ? 1 : -1);
});

let fontReady = null;
function whenFontReady() {
  if (!fontReady) {
    fontReady = document.fonts ? document.fonts.load('13px "JetBrains Mono"').catch(() => null) : Promise.resolve();
  }
  return fontReady;
}

export class AsciiField {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} opts
   */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.o = {
      seed: 7,
      scene: 'panorama',
      landmark: null,
      valley: undefined,
      theme: 'auto',
      drift: 0.8,
      fps: 30,
      animate: 'always', // 'always' | 'hover'
      interactive: false,
      target: null,
      labels: false,
      fontSize: null,
      // grid density relative to the reference 11–13px cell: 2.9 ≈ 8× the characters
      res: 2.9,
      stars: true,
      critters: false,
      maxCells: 160000,
      ...opts,
    };
    this.id = nextId++;
    this.k = 1;
    this.textGap = 8; // blank cells allowed inside one fillText run
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.theme = this.o.theme === 'auto' ? root.dataset.theme || 'day' : this.o.theme;
    this.season = pageSeason();
    this.pal = paletteIndex(this.season, this.theme);
    this.prevPal = this.pal;
    this.trans = 1;
    this.lastNow = 0;
    this.acc = 0;
    this.visible = true;
    this.hovering = false;
    this.dim = false;
    this.gen = 0;
    this.inflight = false;
    this.wantFrame = false;
    this.recycle = null;
    this.scrollSent = -1;
    this.windDir = 1;
    this.pointer = null;
    this.local = null;
    this.labels = [];

    byId.set(this.id, this);
    this.send({
      t: 'create',
      id: this.id,
      opts: {
        seed: this.o.seed, scene: this.o.scene, landmark: this.o.landmark, valley: this.o.valley, drift: this.o.drift,
        labels: this.o.labels, stars: this.o.stars, critters: this.o.critters, reduced: this.reduced,
      },
    });
    this.send({ t: 'set', id: this.id, s: { theme: this.theme, season: this.season } });

    this.resize();
    whenFontReady().then(() => this.resize());

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);

    this.io = new IntersectionObserver((entries) => {
      this.visible = entries[entries.length - 1].isIntersecting;
    });
    this.io.observe(canvas);

    if (this.o.theme === 'auto') {
      this.onTheme = (e) => this.setTheme(e.detail.theme);
      document.addEventListener('rm:theme', this.onTheme);
    }

    if (this.o.interactive && this.o.target && !this.reduced) this.bindPointer(this.o.target);

    fields.add(this);
    this.syncSnow();
    ensureLoop();
  }

  destroy() {
    fields.delete(this);
    byId.delete(this.id);
    this.send({ t: 'destroy', id: this.id });
    this.ro.disconnect();
    this.io.disconnect();
    if (this.onTheme) document.removeEventListener('rm:theme', this.onTheme);
  }

  /* ---------- talking to the simulation ---------- */

  send(m, transfer) {
    if (this.local) {
      this.handleLocal(m);
      return;
    }
    const w = getWorker();
    if (w) w.postMessage(m, transfer || []);
    else {
      this.goLocal();
      this.handleLocal(m);
    }
  }

  /** No worker: run the same simulation on this thread, replaying our state. */
  goLocal() {
    if (this.local) return;
    this.local = new FieldSim({
      seed: this.o.seed, scene: this.o.scene, landmark: this.o.landmark, valley: this.o.valley, drift: this.o.drift,
      labels: this.o.labels, stars: this.o.stars, critters: this.o.critters, reduced: this.reduced,
    });
    this.local.set({ theme: this.theme, season: this.season, snowSettle: pageSnowOn(), ambientSnow: pageSnowRate() });
    if (this.cols) {
      this.local.resize(this.cols, this.rows, this.k, this.cw / this.ch);
      this.local.gen = this.gen;
    }
    this.inflight = false;
    this.requestFrame(0);
  }

  handleLocal(m) {
    const s = this.local;
    switch (m.t) {
      case 'resize':
        s.resize(m.cols, m.rows, m.k, m.aspect);
        s.gen = m.gen;
        break;
      case 'set':
        s.set(m.s);
        break;
      case 'stamp':
        s.stamp(m.x, m.y, m.s, m.dir);
        break;
      case 'burst':
        s.burst(m.x, m.y, m.n);
        break;
      case 'flock':
        s.flock(m.dir, m.kind);
        break;
      case 'step':
        if (!s.cols) return;
        if (m.dt > 0) s.update(m.dt);
        s.classify();
        this.onFrame({ gen: s.gen, chars: s.chars, fg: s.fg, bg: s.bg, labels: s.labels, local: true });
        break;
      default:
    }
  }

  requestFrame(dt) {
    if (!this.cols) return;
    if (this.inflight) {
      this.wantFrame = true;
      return;
    }
    this.inflight = true;
    this.wantFrame = false;
    const r = this.recycle;
    this.recycle = null;
    this.send({ t: 'step', id: this.id, gen: this.gen, dt, recycle: r }, r ? [r.chars.buffer, r.fg.buffer, r.bg.buffer] : undefined);
  }

  onFrame(m) {
    this.inflight = false;
    if (m.gen === this.gen && this.cols && m.chars.length === this.cols * this.rows) {
      this.paint(m);
      if (!m.local) this.recycle = { chars: m.chars, fg: m.fg, bg: m.bg };
    }
    if (this.wantFrame) this.requestFrame(0);
  }

  /* ---------- public controls ---------- */

  setTheme(theme) {
    if (theme === this.theme) return;
    this.theme = theme;
    this.send({ t: 'set', id: this.id, s: { theme } });
    this.repalette();
  }

  setSeason(season) {
    if (season === this.season) return;
    this.season = season;
    this.send({ t: 'set', id: this.id, s: { season } });
    this.repalette();
  }

  repalette() {
    const next = paletteIndex(this.season, this.theme);
    if (next === this.pal) {
      this.requestFrame(0);
      return;
    }
    this.prevPal = this.pal;
    this.pal = next;
    this.trans = this.reduced ? 1 : 0;
    this.requestFrame(0);
  }

  /** Stop animating while something else covers the scene (main page: the
      mountain close-up, src/mountains/closeup.js); resume where it left off. */
  pause(on) {
    on = !!on;
    if (on === !!this.paused) return;
    this.paused = on;
    if (!on) this.lastNow = 0;
  }

  setScroll(f) {
    if (this.reduced) return;
    const v = clamp(f, 0, 1.5);
    if (Math.abs(v - this.scrollSent) < 0.002) return;
    this.scrollSent = v;
    this.send({ t: 'set', id: this.id, s: { scrollShift: v } });
  }

  setAmbientSnow(rate) {
    this.send({ t: 'set', id: this.id, s: { ambientSnow: this.reduced ? 0 : rate } });
  }

  /** Follow the page snowfall. With reduced motion nothing falls; the peaks just turn white. */
  syncSnow() {
    const s = { snowSettle: pageSnowOn(), ambientSnow: this.reduced ? 0 : pageSnowRate() };
    if (this.reduced) s.snowCover = s.snowSettle ? 0.85 : 0;
    this.send({ t: 'set', id: this.id, s });
    if (this.reduced) this.requestFrame(0);
  }

  /** Burst of snow at canvas-local pixel position. */
  burst(px, py, n) {
    if (this.reduced || !this.cols) return;
    this.send({ t: 'burst', id: this.id, x: px / this.cw, y: py / this.ch, n });
  }

  /** Send birds across the sky (daytime only; the simulation decides). */
  flock(dir) {
    if (this.reduced) return;
    this.send({ t: 'flock', id: this.id, dir });
  }

  /** Re-render the current state now (labels, palette, reduced-motion frames). */
  render() {
    this.requestFrame(0);
  }

  /* ---------- sizing ---------- */

  resize() {
    // layout size, not the drawn one: a CSS scale (the main page's zoom) must not resize the grid
    const rect = this.canvas.getBoundingClientRect();
    const W = Math.max(1, Math.round(this.canvas.offsetWidth || rect.width));
    const H = Math.max(1, Math.round(this.canvas.offsetHeight || rect.height));
    const fontOk = !!document.fonts?.check?.('13px "JetBrains Mono"');
    if (W === this.W && H === this.H && this.fontChecked === fontOk) return;
    this.fontChecked = fontOk;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Reference cell size (what every per-cell constant was tuned for), then the finer working size.
    // Sharper screens can take smaller glyphs and still show them as characters.
    let baseFs = typeof this.o.fontSize === 'function' ? this.o.fontSize(W, H) : this.o.fontSize;
    if (!baseFs) baseFs = W < 640 ? 11 : W < 1200 ? 12 : 13;
    const minFs = dpr >= 2 ? 4 : 4.6;
    let fs = Math.max(minFs, baseFs / Math.max(1, this.o.res));
    let cw, chh, cols, rows;
    for (;;) {
      ctx.font = `${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
      cw = ctx.measureText('MMMMMMMMMM').width / 10;
      chh = Math.max(5, Math.round(fs * 1.3));
      cols = Math.ceil(W / cw);
      rows = Math.ceil(H / chh);
      if (cols * rows <= this.o.maxCells || fs >= baseFs) break;
      fs = Math.min(baseFs, fs + 0.5);
    }
    this.baseFs = baseFs;
    this.k = Math.max(1, Math.round(baseFs * 1.3) / chh);
    this.fontSize = fs;
    this.font = ctx.font;
    this.cw = cw;
    this.ch = chh;
    this.W = W;
    this.H = H;
    this.cols = cols;
    this.rows = rows;
    const n = cols * rows;
    this.rowBuf = new Uint16Array(cols);
    this.keyBuf = new Uint8Array(cols);
    this.usedBuf = new Uint8Array(NC * NP);
    // block inset scales with the cell so small cells keep a tight pixel grid
    this.gap = Math.min(0.75, cw * 0.09);
    this.bw = cw - this.gap * 2;
    this.bh = chh - this.gap * 2;
    this.kf = new Uint8Array(n);
    this.kb = new Uint8Array(n);
    this.tilesX = Math.ceil(cols / TILE);
    this.tileDirty = new Uint8Array(this.tilesX * rows);
    this.prev = null; // forces a full paint
    this.labels = [];
    this.labelBoxes = null;
    this.recycle = null;
    this.gen++;
    this.send({ t: 'resize', id: this.id, gen: this.gen, cols, rows, k: this.k, aspect: cw / chh });
    this.inflight = false; // frames of the old size are dropped by generation
    this.requestFrame(0);
  }

  /* ---------- pointer ---------- */

  bindPointer(target) {
    const local = (e) => {
      const r = this.canvas.getBoundingClientRect();
      // undo any CSS scale on the canvas (the main page's zoom)
      const k = this.W && r.width ? this.W / r.width : 1;
      return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
    };
    target.addEventListener(
      'pointermove',
      (e) => {
        const p = local(e);
        const prev = this.pointer;
        this.pointer = p;
        if (!prev || !this.cols) return;
        const dx = p.x - prev.x;
        const dy = p.y - prev.y;
        const speed = Math.hypot(dx, dy);
        if (speed < 0.5) return;
        if (Math.abs(dx) > 0.5) this.windDir = dx > 0 ? 1 : -1;
        this.send({ t: 'stamp', id: this.id, x: p.x / this.cw, y: p.y / this.ch, s: Math.min(1, 0.25 + speed / 40), dir: this.windDir });
      },
      { passive: true },
    );
    target.addEventListener('pointerleave', () => (this.pointer = null));
    target.addEventListener('click', (e) => {
      if (e.target.closest('a, button, input, select, textarea, [data-no-snow]')) return;
      const p = local(e);
      this.burst(p.x, p.y);
      target.dispatchEvent(new CustomEvent('rm:snow', { bubbles: true }));
    });
  }

  /* ---------- animation ---------- */

  running() {
    return (
      !this.reduced &&
      !this.paused &&
      this.visible &&
      (this.o.animate === 'always' || this.hovering || this.trans < 1)
    );
  }

  tick(now) {
    if (!this.running()) {
      this.lastNow = 0;
      return;
    }
    if (!this.lastNow) {
      this.lastNow = now;
      return;
    }
    const dt = Math.min(0.1, (now - this.lastNow) / 1000);
    this.lastNow = now;
    this.acc += dt;
    if (this.trans < 1) {
      this.trans = Math.min(1, this.trans + dt / 0.9);
      // the dissolve just finished: make sure its last cells get the new palette
      if (this.trans >= 1) this.requestFrame(0);
    }
    const fps = this.dim ? this.o.fps * 0.5 : this.o.fps;
    if (this.acc < 1 / fps || this.inflight) return;
    const step = Math.min(0.1, this.acc);
    this.acc = 0;
    this.requestFrame(step);
  }

  /* ---------- drawing ---------- */

  /* The grid is painted in fixed tiles (TILE columns × 1 row), each clipped to
     its own pixel rect, so full paints and partial repaints give identical
     pixels. Only a few % of cells change between frames, so after the first
     full paint only tiles holding a changed cell (or under a moving label) are
     repainted. Paint keys include the palette, so a theme or season dissolve
     is incremental too: each frame repaints just the cells that flipped. */
  paint(frame) {
    const { chars, fg, bg } = frame;
    const pal = PAL_LIST[this.pal];
    const mixing = this.trans < 1 && this.prevPal !== this.pal;
    const { cols, rows, kf, kb } = this;
    const n = cols * rows;
    const TX = this.tilesX;
    const pNew = this.pal;
    const pOld = this.prevPal;

    // effective paint keys for this frame
    for (let y = 0, i = 0; y < rows; y++) {
      for (let c = 0; c < cols; c++, i++) {
        const p = mixing && this.useOld(c, y) ? pOld : pNew;
        const f = fg[i];
        kf[i] = f && chars[i] !== SP ? f + NC * p : 0;
        kb[i] = bg[i] ? bg[i] + NB * p : 0;
      }
    }
    this.chars = chars;

    this.labels = (frame.labels || []).map((l) => ({
      c: l.c,
      y: l.row * this.ch - 7,
      text: convertText(`+ ${l.name} · ${l.elev}`).toUpperCase(),
    }));
    this.layoutLabels();
    const labelKey = this.pal + this.labels.map((l) => `|${l.x.toFixed(1)},${l.y},${l.text}`).join('');

    const ctx = this.ctx;
    ctx.font = this.font;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    if (!this.prev) {
      ctx.clearRect(0, 0, this.W, this.H);
      for (let y = 0; y < rows; y++) {
        for (let tx = 0; tx < TX; tx++) this.paintTile(y, tx, null);
      }
      this.drawLabels(pal, null);
      this.prev = { chars: new Uint16Array(n), kf: new Uint8Array(n), kb: new Uint8Array(n) };
    } else {
      const dirty = this.tileDirty;
      dirty.fill(0);
      const pc = this.prev.chars;
      const pf = this.prev.kf;
      const pb = this.prev.kb;
      for (let y = 0, i = 0; y < rows; y++) {
        const rowT = y * TX;
        for (let c = 0; c < cols; c++, i++) {
          if (kf[i] !== pf[i] || kb[i] !== pb[i] || (kf[i] && chars[i] !== pc[i])) dirty[rowT + ((c / TILE) | 0)] = 1;
        }
      }
      if (labelKey !== this.labelKey) {
        this.markLabelTiles(this.labelBoxes);
        this.markLabelTiles(this.labels);
      }
      const rects = [];
      for (let y = 0; y < rows; y++) {
        for (let tx = 0; tx < TX; tx++) if (dirty[y * TX + tx]) this.paintTile(y, tx, rects);
      }
      if (rects.length) this.drawLabels(pal, rects);
    }

    this.labelKey = labelKey;
    this.labelBoxes = this.labels.map((l) => ({ x: l.x, y: l.y, w: l.w, h: l.h }));
    this.prev.chars.set(chars);
    this.prev.kf.set(kf);
    this.prev.kb.set(kb);
  }

  /** Paint one tile from the paint keys. rects = null for a full paint (canvas
      already cleared); otherwise the tile is cleared first and its rect recorded. */
  paintTile(y, tx, rects) {
    const { ctx, cols, cw, ch: chh, kf, kb, gap, bw, bh } = this;
    const c0 = tx * TILE;
    const c1 = Math.min(cols, c0 + TILE) - 1;
    const base = y * cols;
    if (!rects) {
      let empty = true;
      for (let c = c0; c <= c1 && empty; c++) if (kf[base + c] || kb[base + c]) empty = false;
      if (empty) return;
    }
    const x0 = Math.round(c0 * cw);
    const x1 = Math.round((c1 + 1) * cw);
    const y0 = y * chh;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, x1 - x0, chh);
    ctx.clip();
    if (rects) {
      ctx.clearRect(x0, y0, x1 - x0, chh);
      rects.push(x0, y0, x1 - x0, chh);
    }
    for (let c = c0; c <= c1; c++) {
      const key = kb[base + c];
      if (!key) continue;
      ctx.fillStyle = PAL_LIST[(key / NB) | 0].bg[key % NB];
      ctx.fillRect(c * cw + gap, y0 + gap, bw, bh);
    }
    this.drawRowText(y, c0, c1);
    ctx.restore();
  }

  markLabelTiles(boxes) {
    if (!boxes) return;
    const { rows, cw, ch: chh, tilesX: TX, tileDirty: dirty } = this;
    for (const b of boxes) {
      const r0 = Math.max(0, Math.floor((b.y - b.h) / chh));
      const r1 = Math.min(rows - 1, Math.floor((b.y + b.h) / chh));
      const t0 = Math.max(0, Math.floor(b.x / cw / TILE));
      const t1 = Math.min(TX - 1, Math.floor((b.x + b.w) / cw / TILE));
      for (let r = r0; r <= r1; r++) for (let t = t0; t <= t1; t++) dirty[r * TX + t] = 1;
    }
  }

  /** Text for columns s..e of row y: one fillText per (colour, run); long blank
      gaps split a run so the browser never shapes long stretches of padding. */
  drawRowText(y, s, e) {
    const kf = this.kf;
    const keys = this.keyBuf;
    const used = this.usedBuf;
    const base = y * this.cols;
    used.fill(0);
    let any = false;
    for (let c = s; c <= e; c++) {
      const key = kf[base + c];
      keys[c] = key;
      if (!key) continue;
      used[key] = 1;
      any = true;
    }
    if (!any) return;
    const ctx = this.ctx;
    const ty = y * this.ch + this.ch / 2;
    const GAP = this.textGap;
    for (let key = 1; key < NC * NP; key++) {
      if (!used[key]) continue;
      ctx.fillStyle = PAL_LIST[(key / NC) | 0].fg[key % NC];
      let start = -1;
      let last = -1;
      for (let c = s; c <= e; c++) {
        if (keys[c] !== key) continue;
        if (start < 0) start = c;
        else if (c - last > GAP) {
          this.flushRun(base, key, start, last, ty);
          start = c;
        }
        last = c;
      }
      if (start >= 0) this.flushRun(base, key, start, last, ty);
    }
  }

  flushRun(base, key, s, e, ty) {
    const buf = this.rowBuf;
    const keys = this.keyBuf;
    const chars = this.chars;
    for (let c = s; c <= e; c++) buf[c - s] = keys[c] === key ? chars[base + c] : SP;
    this.ctx.fillText(String.fromCharCode.apply(null, buf.subarray(0, e - s + 1)), s * this.cw, ty);
  }

  /** Position landmark labels (kept at a readable size whatever the grid density). */
  layoutLabels() {
    if (!this.labels.length) return;
    const ctx = this.ctx;
    const fs = Math.max(9, this.baseFs - 3);
    this.labelFont = `${fs}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.font = this.labelFont;
    for (const l of this.labels) {
      const w = ctx.measureText(l.text).width;
      let x = l.c * this.cw - 4;
      if (x + w > this.W - 8) x = l.c * this.cw + this.cw - w + 4;
      l.x = Math.max(6, x);
      l.w = w;
      l.h = fs;
    }
  }

  /** Draw labels; with rects, only inside those just-repainted areas. */
  drawLabels(pal, rects) {
    if (!this.labels.length) return;
    const ctx = this.ctx;
    ctx.font = this.labelFont;
    ctx.fillStyle = pal.fg[C.LABEL];
    for (const l of this.labels) {
      if (!rects) {
        ctx.fillText(l.text, l.x, l.y);
        continue;
      }
      const top = l.y - l.h;
      const bot = l.y + l.h;
      const right = l.x + l.w;
      let clip = null;
      for (let j = 0; j < rects.length; j += 4) {
        const rx = rects[j];
        const ry = rects[j + 1];
        if (rx > right || rx + rects[j + 2] < l.x || ry > bot || ry + rects[j + 3] < top) continue;
        (clip || (clip = new Path2D())).rect(rx, ry, rects[j + 2], rects[j + 3]);
      }
      if (!clip) continue;
      ctx.save();
      ctx.clip(clip);
      ctx.fillText(l.text, l.x, l.y);
      ctx.restore();
    }
    ctx.font = this.font;
  }

  useOld(c, y) {
    const v = (c / this.cols) * 0.7 + hash2(c, y, 5) * 0.3;
    return v > this.trans;
  }
}
