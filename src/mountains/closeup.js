/* Scrolling the main page zooms in on the mountains, the way the Denver page
   zooms in on its towers (src/denver/skyline.js):

   - First screen of scrolling: the hero's scene (#terrain, an AsciiField)
     grows about a point a little above the middle of the screen, its pixels
     kept square and sharp.
   - Then a close-up of one mountain face (face.js), drawn at a bigger cell and
     far more detail, fades in over it while the hero fades out and stops.
   - The rest of the page slides down that face, from the summits at the top
     of the page to the valley at the bottom, as it drifts slowly sideways.
     Behind the page's content it dims, so the text stays readable.
   - Water runs, stars twinkle and the campfire flickers in the cells in view;
     leaves, petals or snow fall, fireflies blink, birds cross by day.
   - Reduced motion: nothing grows, slides, drifts or falls; the hero and a
     still close-up crossfade as the page scrolls.

   It sets the hero's --terrain-o (main.js used to fade it directly). */

import { clamp } from '../ascii/noise.js';
import { C } from '../ascii/palettes.js';
import { genFace, paintFace, paintCell, colours, X } from './face.js';

const root = document.documentElement;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const yieldTask = () => new Promise((r) => setTimeout(r, 0));
const FONT = '"JetBrains Mono", ui-monospace, Consolas, monospace';
const CANCEL = Symbol('cancel');
const codes = (s) => [...s].map((c) => c.charCodeAt(0));

const ZOOM = 2.6; // the hero grows to 1 + ZOOM times by the end of the zoom
const ZOOM_END = 0.85; // the zoom takes this much of a screen's height of scrolling
const FX = 0.5; // the zoom's focus, as fractions of the screen
const FY = 0.42;
const HERO_FLOOR = 0.14; // the hero's old fade behind the content
// the close-up behind the content: strong enough to see, faint enough that the grey
// secondary text keeps 4.5:1 over all but the brightest few glyph pixels
const FLOOR = { day: 0.22, night: 0.24 };
const FLOW = codes('~≈~-~=~-');
const FALL = codes("|:|'|!|.");
const TWINKLE = codes('.+*+. ');
const FLAME = codes("^()*'^");

const lowerBound = (a, v) => {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (a[m] < v) lo = m + 1;
    else hi = m;
  }
  return lo;
};

export class MountainZoom {
  /**
   * @param {HTMLCanvasElement} hero  the hero's fixed canvas (#terrain)
   * @param {import('../ascii/field.js').AsciiField} field  its scene
   * @param {{ seed?: number }} o
   */
  constructor(hero, field, o = {}) {
    this.hero = hero;
    this.field = field;
    this.o = { seed: 14, ...o };
    const cv = document.createElement('canvas');
    cv.className = 'terrain'; // fixed, full screen, behind <main>
    cv.setAttribute('aria-hidden', 'true');
    cv.style.opacity = '0';
    hero.after(cv);
    this.canvas = cv;
    this.ctx = cv.getContext('2d');
    hero.style.transformOrigin = `${FX * 100}% ${FY * 100}%`;
    hero.style.imageRendering = 'pixelated';

    this.close = null;
    this.zp = 0; // the zoom, 0..1
    this.down = 0; // how far down the face, 0..1
    this.ca = 0; // the close-up's arrival, 0..1
    this.cs = 1; // its scale while it arrives
    this.t = 0;
    this.raf = 0;
    this.running = false;
    this.dirty = false;
    this.buildId = 0;
    this.building = 0;
    this.parts = [];
    this.birdIn = 6;
    this.fadeFrom = null;
    this.animAt = 0;
    this.phase = 0;
    this.queued = 0;

    this.fontReady = (document.fonts?.load?.('10px "JetBrains Mono"') ?? Promise.resolve()).catch(() => {});
    // build once the page has settled, or as soon as the zoom gets going
    this.fontReady.then(() => setTimeout(() => !this.close && !this.building && this.rebuild(false), 1200));

    let rt = 0;
    window.addEventListener('resize', () => {
      this.update();
      clearTimeout(rt);
      rt = setTimeout(() => {
        const c = this.close;
        if (c && (Math.abs(this.canvas.clientWidth - c.W) > 2 || Math.abs(this.canvas.clientHeight - c.H) > 80)) this.rebuild(false);
      }, 250);
    });
    const recolour = () => (this.close || this.building) && this.rebuild(true);
    document.addEventListener('rm:theme', recolour);
    document.addEventListener('rm:season', recolour);
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.update()));
    this.update();
  }

  /** Follow the page: called on scroll and resize. */
  update() {
    const y = window.scrollY;
    const vh = window.innerHeight || 1;
    const f = y / vh;
    const z1 = vh * ZOOM_END;
    this.zp = clamp(y / z1, 0, 1);
    const max = Math.max(z1 + 1, document.documentElement.scrollHeight - vh);
    this.down = clamp((y - z1) / (max - z1), 0, 1);
    const red = reduced();
    const close = this.close;
    this.ca = close ? (red ? smooth((this.zp - 0.3) / 0.55) : smooth((this.zp - 0.45) / 0.45)) : 0;
    this.cs = red ? 1 : 0.55 + 0.45 * smooth((this.zp - 0.3) / 0.7);
    // the content arrives over the first screen's end: dim to a readable floor
    const dim = smooth((f - 0.8) / 0.5);
    const heroO = close ? (1 - (1 - HERO_FLOOR) * dim) * (1 - this.ca) : Math.max(HERO_FLOOR, 1 - f * 0.95);
    root.style.setProperty('--terrain-o', heroO.toFixed(3));
    const s = red ? 1 : 1 + ZOOM * Math.pow(this.zp, 1.6);
    this.hero.style.transform = s > 1.0005 ? `scale(${s.toFixed(4)})` : '';
    const floor = FLOOR[close?.night ? 'night' : 'day'];
    this.canvas.style.opacity = (this.ca * (1 - (1 - floor) * dim)).toFixed(3);
    this.field?.pause?.(heroO < 0.004);
    if (!close && !this.building && this.zp > 0.12) this.rebuild(false);
    this.dirty = true;
    if (this.ca > 0 && !red && !document.hidden) this.start();
    else {
      this.stop();
      if (close && !this.queued) {
        this.queued = requestAnimationFrame(() => {
          this.queued = 0;
          this.draw();
        });
      }
    }
  }

  async rebuild(fade) {
    const id = ++this.buildId;
    this.building = id;
    let snap = null;
    if (fade && this.close && this.ca > 0 && !reduced()) {
      snap = document.createElement('canvas');
      snap.width = this.canvas.width;
      snap.height = this.canvas.height;
      snap.getContext('2d').drawImage(this.canvas, 0, 0);
    }
    let close = null;
    try {
      await this.fontReady;
      close = await this.build(id);
    } catch (err) {
      if (err !== CANCEL) console.warn('[mountains] close-up failed', err);
    }
    if (id !== this.buildId) return;
    this.building = 0;
    if (!close) return;
    this.close = close;
    this.canvas.width = Math.round(close.W * close.dpr);
    this.canvas.height = Math.round(close.H * close.dpr);
    this.parts = [];
    if (snap) this.fadeFrom = { cv: snap, at: performance.now() };
    this.update();
    this.draw();
  }

  /**
   * The face: about two and a half screens tall and a few wide, at a cell a
   * quarter bigger than the hero's, painted in column slices so no task runs
   * long. Memory is capped (iOS refuses canvases past ~16.7 M pixels) by
   * narrowing the strip, then by lowering its pixel ratio.
   */
  async build(id) {
    const W = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const H = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, W * H > 0.9e6 ? 1.5 : 2);
    const hCss = H * 2.5;
    let wCss = Math.min(clamp(W * 2.4, 1800, 4200), 15e6 / (dpr * dpr * hCss));
    if (wCss < W * 1.3) {
      wCss = W * 1.3;
      dpr = Math.max(1, Math.sqrt(15e6 / (wCss * hCss)));
    }
    const fs = clamp((this.field?.fontSize || 4.6) * 1.25, 5, 8);
    const font = `${fs}px ${FONT}`;
    this.ctx.font = font;
    const cw = this.ctx.measureText('MMMMMMMMMM').width / 10 || fs * 0.6;
    const ch = Math.max(5, Math.round(fs * 1.3 * dpr)) / dpr;
    const cols = Math.max(64, Math.round(wCss / cw));
    const rows = Math.ceil(hCss / ch);
    const night = root.dataset.theme === 'night';
    const season = root.dataset.season || 'summer';
    const pause = async () => {
      await yieldTask();
      if (id !== this.buildId) throw CANCEL;
    };
    await pause();
    const g = await genFace({ cols, rows, Rs: H / ch, Ws: W / cw, A: cw / ch, seed: this.o.seed, season, night, pause });
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(cols * cw * dpr);
    cv.height = Math.ceil(rows * ch * dpr);
    const sctx = cv.getContext('2d');
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const col = colours(season, night);
    const opts = { cw, ch, font, dpr, fgCols: col.fg, bgCols: col.bg };
    // ~8k cells a slice: bigger slices make the canvas flush in one long stall
    const step = Math.max(16, Math.round(8000 / rows));
    for (let c0 = 0; c0 < cols; c0 += step) {
      await pause();
      paintFace(sctx, g, opts, c0, c0 + step);
    }
    const w = cols * cw;
    // arrive with the highest summit under the zoom's focus
    const drift0 = (((g.summit + 0.5) * cw - W * FX) % w + w) % w;
    return { g, cv, sctx, opts, cw, ch, font, w, h: rows * ch, dpr, W, H, night, season, col, drift0 };
  }

  start() {
    if (this.running || !this.close || document.hidden || reduced()) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const dt = now - this.last;
      if (dt < 1000 / 31 && !this.dirty) return; // ~30 fps, but follow the scroll at full rate
      this.last = now;
      this.dirty = false;
      const s = Math.min(dt, 100) / 1000;
      this.t += s;
      this.stepParts(s);
      this.animate(now);
      this.draw(now);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Where the strip sits on screen now. */
  view() {
    const c = this.close;
    const d = c.dpr;
    const snap = (v) => Math.round(v * d) / d;
    const red = reduced();
    const span = Math.max(0, c.h - c.H);
    const top = snap(-(red ? span * 0.45 : this.down * span));
    const drift = (((c.drift0 + (red ? 0 : this.t * 5)) % c.w) + c.w) % c.w;
    return { top, drift, snap };
  }

  draw(now = performance.now()) {
    const close = this.close;
    if (!close) return;
    const { ctx } = this;
    const { W, H, dpr: d } = close;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (this.ca <= 0) return;
    const { top, drift, snap } = this.view();
    const s = this.cs;
    const fx = W * FX;
    const fy = H * FY;
    ctx.save();
    const scaled = s < 0.999;
    if (scaled) {
      ctx.translate(fx, fy);
      ctx.scale(s, s);
      ctx.translate(-fx, -fy);
    }
    ctx.imageSmoothingEnabled = scaled;
    const wx0 = scaled ? fx - fx / s : 0;
    const wx1 = scaled ? fx + (W - fx) / s : W;
    const wy0 = scaled ? fy - fy / s : 0;
    const wy1 = scaled ? fy + (H - fy) / s : H;
    const y0 = Math.max(wy0, top);
    const y1 = Math.min(wy1, top + close.h);
    if (y1 > y0) {
      let x = snap(-drift);
      while (x > wx0) x -= close.w;
      for (; x < wx1; x += close.w) {
        const xa = Math.max(wx0, x);
        const xb = Math.min(wx1, x + close.w);
        if (xb <= xa) continue;
        ctx.drawImage(close.cv, (xa - x) * d, (y0 - top) * d, (xb - xa) * d, (y1 - y0) * d, xa, y0, xb - xa, y1 - y0);
      }
    }
    ctx.restore();
    if (this.parts.length) this.drawParts(close);
    if (this.fadeFrom) {
      const a = 1 - clamp((now - this.fadeFrom.at) / 700, 0, 1);
      if (a <= 0) this.fadeFrom = null;
      else {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = a;
        ctx.drawImage(this.fadeFrom.cv, 0, 0);
        ctx.globalAlpha = 1;
      }
    }
  }

  /* ---------- the cells that move ---------- */

  animate(now) {
    const close = this.close;
    if (!close || this.ca < 0.05 || now - this.animAt < 110) return;
    this.animAt = now;
    this.phase++;
    const { g, sctx, opts } = close;
    const cols = g.cols;
    const { top } = this.view();
    const r0 = Math.max(0, Math.floor(-top / close.ch) - 1);
    const r1 = Math.min(g.rows, Math.ceil((-top + close.H) / close.ch) + 1);
    const lo = r0 * cols;
    const hi = r1 * cols;
    const ph = this.phase;
    let left = 700;
    // running water: a third of the cells in view each tick, the pattern stepping on
    const move = (list, set, rule) => {
      const a = lowerBound(list, lo);
      const b = lowerBound(list, hi);
      for (let k = a + (ph % 3); k < b && left > 0; k += 3) {
        const i = list[k];
        const glyph = set[rule(i % cols, (i / cols) | 0) & 7];
        if (g.ch[i] === glyph) continue;
        g.ch[i] = glyph;
        paintCell(sctx, g, i, opts);
        left--;
      }
    };
    move(g.anim.flow, FLOW, (c, r) => c + r * 3 - ph);
    move(g.anim.fall, FALL, (c, r) => r - ph * 2 + c * 5);
    // a few stars twinkle
    const sa = lowerBound(g.anim.stars, lo);
    const sb = lowerBound(g.anim.stars, hi);
    for (let k = 0; k < 6 && sb > sa; k++) {
      const i = g.anim.stars[sa + ((Math.random() * (sb - sa)) | 0)];
      g.ch[i] = TWINKLE[(Math.random() * TWINKLE.length) | 0];
      paintCell(sctx, g, i, opts);
    }
    // the campfire and the headlamps flicker
    for (const i of g.anim.fire) {
      if (i < lo || i >= hi || Math.random() < 0.5) continue;
      if (g.fg[i] !== X.LAMP) {
        g.ch[i] = FLAME[(Math.random() * FLAME.length) | 0];
        g.fg[i] = Math.random() < 0.5 ? X.FIRE : X.EMBER;
      }
      paintCell(sctx, g, i, opts);
    }
  }

  /* ---------- things in the air: leaves, petals, snow, fireflies, birds ---------- */

  stepParts(dt) {
    const close = this.close;
    if (!close || this.ca < 0.2) {
      this.parts.length = 0;
      return;
    }
    const { W, H, season, night } = close;
    const parts = this.parts;
    const rate = Number(root.dataset.snowRate || 0);
    const spawn = (n, make) => {
      for (let k = 0; k < n && parts.length < 70; k++) parts.push(make());
    };
    const fall = (glyphs, f, vy) => () => ({
      x: Math.random() * W * 1.2 - W * 0.1,
      y: -8,
      vx: (Math.random() - 0.3) * 24,
      vy: vy * (0.7 + Math.random() * 0.6),
      sway: Math.random() * 6,
      g: glyphs[(Math.random() * glyphs.length) | 0],
      f,
      life: 40,
    });
    const chance = (perSec) => Math.random() < perSec * dt;
    if (season === 'autumn' && chance(3.2)) spawn(1, fall("°,'°*", C.LEAF, 30));
    if (season === 'spring' && chance(2.2)) spawn(1, fall("*'.", C.LEAF, 22));
    if (rate > 0 && chance(Math.min(12, rate * 4))) spawn(1, fall("*+.'", C.SNOW, 40));
    // fireflies over the forest and the meadow, summer nights
    if (season === 'summer' && night && this.down > 0.45 && parts.filter((p) => p.fly).length < 14 && chance(2)) {
      spawn(1, () => ({ x: Math.random() * W, y: H * (0.35 + Math.random() * 0.6), vx: 0, vy: 0, fly: true, ph: Math.random() * 6, g: '.', f: C.LIME, life: 6 + Math.random() * 6 }));
    }
    // birds, by day, while the sky is in view
    this.birdIn -= dt;
    if (!night && this.birdIn <= 0 && this.down < 0.3) {
      this.birdIn = 14 + Math.random() * 18;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const y = H * (0.08 + Math.random() * 0.2);
      const n = 3 + ((Math.random() * 4) | 0);
      for (let k = 0; k < n; k++) {
        parts.push({ x: dir > 0 ? -20 - k * 14 : W + 20 + k * 14, y: y + (k % 2) * 9 + k * 3, vx: dir * (46 + Math.random() * 8), vy: 0, bird: true, ph: Math.random() * 6, g: 'v', f: C.BIRD, life: (W + 120) / 46 + 2 });
      }
    }
    for (const p of parts) {
      p.life -= dt;
      if (p.fly) {
        p.ph += dt * 3;
        p.x += Math.sin(p.ph * 0.7) * 8 * dt;
        p.y += Math.cos(p.ph * 0.5) * 5 * dt;
      } else if (p.bird) {
        p.ph += dt * 7;
        p.x += p.vx * dt;
        p.g = Math.sin(p.ph) > 0 ? 'v' : '-';
      } else {
        p.sway += dt * 1.7;
        p.x += (p.vx + Math.sin(p.sway) * 14) * dt;
        p.y += p.vy * dt;
      }
    }
    this.parts = parts.filter((p) => p.life > 0 && p.y < H + 10 && p.x > -60 && p.x < W + 60);
  }

  drawParts(close) {
    const { ctx } = this;
    ctx.setTransform(close.dpr, 0, 0, close.dpr, 0, 0);
    ctx.font = close.font;
    ctx.textBaseline = 'middle';
    for (const p of this.parts) {
      if (p.fly) {
        const a = Math.sin(p.ph);
        if (a < 0.2) continue;
        ctx.globalAlpha = a;
      }
      ctx.fillStyle = close.col.fg[p.f];
      ctx.fillText(p.g, p.x, p.y);
      ctx.globalAlpha = 1;
    }
  }
}
