// Red Rocks hero: the bowl between the rocks in coloured ASCII

import { Cells, K, paint, cellSize, mix, hex, hash, scale } from '../denver/mosaic.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => t * t * (3 - 2 * t);
const prefersReduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// dusk by day, the show by night
const LOOK = {
  day: {
    zenith: '#27335e', mid: '#a05a64', low: '#f3a65c', glow: '#f3a65c',
    plains: '#8a5e50', hog: '#4a2e28', ground: '#6a3424',
    rockLo: '#7a2a14', rockHi: '#d65c2c', rim: '#ffb57a',
    seat: '#d6a878', step: '#4a2c20', roof: '#2a201c', back: '#3a2a22', deck: '#ffd9a8',
    light: '#ffd690', lights: 0.35, wash: ['#ffcf9a', 0.15], snow: '#f4ecf0',
  },
  night: {
    zenith: '#060a16', mid: '#11162a', low: '#2c2232', glow: '#5a3a30',
    plains: '#1a1620', hog: '#0f0b0e', ground: '#1e120e',
    rockLo: '#26100a', rockHi: '#5b1d10', rim: '#8a3a20',
    seat: '#6a4434', step: '#140d0a', roof: '#0e0a09', back: '#140e0c', deck: '#fff3df',
    light: '#ffd690', lights: 1, wash: ['#ffa860', 0.5], snow: '#9aa2b4',
  },
};

const GREEN = { spring: '#6f8f4a', summer: '#4f6b4a', autumn: '#b0682a', winter: '#53604f' };
const STAGE_LIGHTS = ['#ffd8a0', '#ff6a3a', '#7ad0ff', '#fff3df'];

/** Builds the bowl: sky, the plains and the hogback, the stage, the rows and the two rocks. */
export function buildScene(cols, rows, { theme = 'night', season = 'summer', seed = 1, aspect = 2.1, dim = false } = {}) {
  const P = LOOK[theme === 'night' ? 'night' : 'day'];
  const night = theme === 'night';
  const green = hex(GREEN[season] || GREEN.summer);
  const g = new Cells(cols, rows);
  const h = (c, r, k) => hash(c, r, seed * 31 + k);

  const hR = Math.round(rows * 0.46);
  const hogBot = Math.round(rows * 0.6);
  const hogTop = (c) => Math.round(hR + rows * 0.055 + rows * 0.025 * Math.sin((c / cols) * 9 + 1) + (h(c >> 2, 0, 1) - 0.5) * 1.4);

  const cx = cols / 2;
  const half = Math.max(3, Math.round(cols * 0.075));
  const stage = { c0: Math.round(cx - half), c1: Math.round(cx + half), r: Math.round(rows * 0.78) };
  const roofTop = stage.r - Math.max(4, Math.round(rows * 0.08));

  // the rows: arcs around the stage, rising towards the sides
  const rise = rows * 0.55 * aspect;
  const arc = (c, r) => (r - stage.r) * aspect - (4 * rise * (c - cx) * (c - cx)) / (cols * cols);

  // Creation Rock: a leaning slab on the left, its face dropping towards the rows
  const cPeak = Math.round(rows * 0.12);
  const creationTop = (c) => {
    const p = c / cols;
    const t = p < 0.2 ? 0.2 - 0.08 * smooth(p / 0.2) : 0.12;
    return Math.round(rows * t + (h(c >> 1, 1, 2) - 0.5) * 1.2);
  };
  const creationFace = (r) => cols * (0.22 + 0.15 * Math.pow(clamp((r / rows - 0.12) / 0.88, 0, 1), 1.25)) + (h(0, r >> 1, 3) - 0.5) * 2;
  const inCreation = (c, r) => c < creationFace(r) && r >= Math.max(cPeak, creationTop(c));

  // Ship Rock: a long prow on the right, its bow running down towards the stage
  const sPeak = Math.round(rows * 0.3);
  const shipTop = (c) => {
    const p = c / cols;
    if (p < 0.69) return rows + 1;
    return Math.max(sPeak, Math.round(rows * (0.3 + 0.46 * Math.pow((1 - p) / 0.31, 1.6)) + (h(c >> 1, 2, 4) - 0.5) * 1.2));
  };

  const rockColour = (c, r, top) => {
    const depth = r - top;
    if (depth < 1) return hex(P.rim);
    const stripe = 0.5 + 0.5 * Math.sin((c * 0.6 + r * aspect * 0.5) * 0.45 + h(c >> 2, r >> 1, 5) * 1.5);
    let col = mix(P.rockLo, P.rockHi, clamp(0.2 + 0.5 * stripe + 0.3 * h(c, r, 6) - depth * 0.004, 0, 1));
    if (!night) col = mix(col, P.rim, 0.3 * (1 - r / rows));
    return col;
  };

  const lights = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // sky
      if (r < hR) {
        const t = r / hR;
        let col = t < 0.6 ? mix(P.zenith, P.mid, t / 0.6) : mix(P.mid, P.low, (t - 0.6) / 0.4);
        if (t > 0.7) col = mix(col, P.glow, 0.35 * ((t - 0.7) / 0.3) ** 2);
        g.set(c, r, col, K.SKY);
        continue;
      }
      // the plains, with Denver's lights towards the horizon
      const ht = hogTop(c);
      if (r < ht) {
        const t = (r - hR) / Math.max(1, ht - hR);
        g.set(c, r, mix(P.low, P.plains, 0.45 + 0.55 * t), K.SKY);
        const near = Math.exp(-(r - hR) / 2.5);
        const city = 0.05 + 0.3 * Math.exp(-((c / cols - 0.42) ** 2) / 0.03);
        if (h(c, r, 7) < city * near * P.lights) {
          const i = g.set(c, r, mix(P.light, '#fff3df', h(c, r, 8)), K.EDGE, ".'+:"[(h(c, r, 9) * 4) | 0]);
          lights.push(i);
        }
        continue;
      }
      // the hogback ridge beyond the stage
      if (r < hogBot) {
        g.set(c, r, mix(P.hog, P.ground, (r - ht) / Math.max(1, hogBot - ht) * 0.5), K.GEN);
        if (h(c, r, 10) < 0.14) g.set(c, r, scale(green, night ? 0.45 : 0.85), K.TREE);
        continue;
      }
      // the rows
      const v = arc(c, r);
      if (r > stage.r && v > aspect * 1.2) {
        const band = (v - aspect * 1.2) / (aspect * 2);
        const seat = band - Math.floor(band) < 0.5;
        const theta = Math.atan2(c - cx, v / aspect + 6);
        const aisle = Math.abs(Math.abs(theta) - 0.55) < 0.035;
        if (aisle) g.set(c, r, P.step, K.EDGE, ':');
        else g.set(c, r, seat ? mix(P.seat, P.step, h(c, r, 11) * 0.25) : P.step, K.GEN);
        continue;
      }
      // the ground round the stage
      g.set(c, r, mix(P.ground, P.hog, h(c, r, 12) * 0.4), K.GEN);
      if (h(c, r, 13) < 0.22) g.set(c, r, scale(green, night ? 0.5 : 0.9), K.TREE);
    }
  }

  // the stage: a roof on two posts, the back wall, the lit deck
  for (let c = stage.c0 - 2; c <= stage.c1 + 2; c++) {
    for (let r = roofTop; r < roofTop + 2; r++) g.set(c, r, P.roof, K.FLAT);
  }
  for (let r = roofTop + 2; r <= stage.r; r++) {
    g.set(stage.c0 - 1, r, P.roof, K.EDGE, '|');
    g.set(stage.c1 + 1, r, P.roof, K.EDGE, '|');
    for (let c = stage.c0; c <= stage.c1; c++) {
      if (r === stage.r) g.set(c, r, P.deck, K.FLAT);
      else if (r === roofTop + 2 && h(c, r, 14) < (night ? 0.6 : 0.25)) g.set(c, r, STAGE_LIGHTS[(h(c, r, 15) * 4) | 0], K.EDGE, '*');
      else g.set(c, r, P.back, K.GEN);
    }
  }

  // the two rocks, over everything behind them
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (inCreation(c, r)) {
        const top = Math.max(cPeak, creationTop(c));
        g.set(c, r, rockColour(c, r, top), K.GEN);
        if (season === 'winter' && r - top < 2 && h(c, r, 16) < 0.65) g.set(c, r, P.snow, K.SNOW);
        else if (r > rows * 0.7 && h(c, r, 17) < 0.06) g.set(c, r, scale(green, night ? 0.45 : 0.8), K.TREE);
        continue;
      }
      const st = shipTop(c);
      if (r >= st) {
        g.set(c, r, rockColour(c, r, st), K.GEN);
        if (season === 'winter' && r - st < 2 && h(c, r, 18) < 0.65) g.set(c, r, P.snow, K.SNOW);
        else if (r > rows * 0.8 && h(c, r, 19) < 0.06) g.set(c, r, scale(green, night ? 0.45 : 0.8), K.TREE);
      }
    }
  }

  // the light off the stage
  g.glow(cx, stage.r + rows * 0.04, cols * 0.3, rows * 0.3, P.wash[0], P.wash[1]);

  // keep the corner under the title dark
  if (dim) {
    for (let r = Math.round(rows * 0.5); r < rows; r++) {
      for (let c = 0; c < Math.round(cols * 0.55); c++) {
        const i = g.at(c, r);
        if (g.col[i] >= 0) g.col[i] = scale(g.col[i], 0.72);
      }
    }
  }

  // stars in whatever sky the rocks leave open
  const stars = [];
  if (night) {
    for (let r = 0; r < hR; r++) {
      for (let c = 0; c < cols; c++) {
        const i = g.at(c, r);
        if (g.kind[i] !== K.SKY || h(c, r, 20) > 0.03 * (1 - r / hR)) continue;
        g.set(c, r, mix('#8a90a8', '#fff3df', h(c, r, 21)), K.EDGE, ".'*+"[(h(c, r, 22) * 4) | 0]);
        stars.push(i);
      }
    }
  }

  return { g, top: { creation: cPeak, ship: sPeak }, stage, stars, lights };
}

/** The canvas that shows the bowl: sized to its box, animated while on screen. */
export class Scene {
  constructor(canvas, o = {}) {
    this.canvas = canvas;
    this.o = o;
    this.ctx = canvas.getContext('2d');
    this.reduced = o.reduced ?? prefersReduced();
    this.n = 0;
    this.raf = 0;
    this.last = 0;
    this.tick = 0;
    this.visible = false;
    this.built = null;

    this.onChange = () => this.repaint();
    this.onVisibility = () => (document.hidden ? this.stop() : this.start());
    document.addEventListener('rm:theme', this.onChange);
    document.addEventListener('rm:season', this.onChange);
    document.addEventListener('visibilitychange', this.onVisibility);

    let size = this.sizeKey();
    let timer = 0;
    this.ro = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
          const k = this.sizeKey();
          if (k === size) return;
          size = k;
          clearTimeout(timer);
          timer = setTimeout(() => this.repaint(), 150);
        })
      : null;
    this.ro?.observe(canvas);
    this.io = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((es) => {
          this.visible = es[es.length - 1].isIntersecting;
          this.visible ? this.start() : this.stop();
        })
      : null;
    this.io?.observe(canvas);

    this.repaint();
  }

  get frames() {
    return this.n;
  }

  sizeKey() {
    return `${this.canvas.clientWidth}x${this.canvas.clientHeight}`;
  }

  theme() {
    if (this.o.theme) return this.o.theme;
    return document.documentElement.getAttribute('data-theme') === 'night' ? 'night' : 'day';
  }

  /** Rebuilds the grid for the box, the theme and the season, then draws once. */
  repaint() {
    const W = Math.round(this.canvas.clientWidth);
    const H = Math.round(this.canvas.clientHeight);
    if (W < 1 || H < 1) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const fs = this.o.band || W < 640 ? 7 : 9;
    const { cw, ch, font } = cellSize(fs, dpr);
    const cols = Math.ceil(W / cw);
    const rows = Math.ceil(H / ch);
    const docNight = document.documentElement.getAttribute('data-theme') === 'night';
    const paper = this.o.band ? (docNight ? '#120d0b' : '#1c1613') : '#1c1613';
    const season = this.o.season || document.documentElement.getAttribute('data-season') || 'summer';
    const seed = this.o.band ? 23 : 11;
    const s = buildScene(cols, rows, { theme: this.theme(), season, seed, aspect: ch / cw, dim: !this.o.band });

    const base = document.createElement('canvas');
    base.width = Math.round(W * dpr);
    base.height = Math.round(H * dpr);
    const bctx = base.getContext('2d');
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(bctx, s.g, { cw, ch, paper, night: true, font, seed, alpha: this.o.band ? 0.55 : 0.92 });

    this.canvas.width = base.width;
    this.canvas.height = base.height;
    this.built = { ...s, base, cw, ch, dpr, W, H, paper, night: this.theme() === 'night' };
    this.draw(0);
    this.start();
  }

  /** One frame: the still scene, the stage beams, stars and city lights catching. */
  draw(t) {
    const b = this.built;
    if (!b) return;
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(b.base, 0, 0);
    ctx.setTransform(b.dpr, 0, 0, b.dpr, 0, 0);
    const cols = b.g.cols;

    if (b.night && !this.o.band) {
      const ox = (b.stage.c0 + b.stage.c1 + 1) * 0.5 * b.cw;
      const oy = (b.stage.r - 2) * b.ch;
      const len = b.H * 0.95;
      ctx.globalCompositeOperation = 'lighter';
      for (const [base, phase] of [[-0.42, 0], [0.42, 2.1]]) {
        const a = base + 0.16 * Math.sin(t * 0.45 + phase);
        const grad = ctx.createLinearGradient(ox, oy, ox + Math.sin(a) * len, oy - Math.cos(a) * len);
        grad.addColorStop(0, 'rgba(255,243,223,0.2)');
        grad.addColorStop(1, 'rgba(255,243,223,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + Math.sin(a - 0.05) * len, oy - Math.cos(a - 0.05) * len);
        ctx.lineTo(ox + Math.sin(a + 0.05) * len, oy - Math.cos(a + 0.05) * len);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // a few stars and lights dim each frame: the twinkle
    ctx.fillStyle = b.paper;
    ctx.globalAlpha = 0.7;
    for (const i of b.stars) {
      if (hash(i, this.tick >> 1, 5) < 0.12) ctx.fillRect((i % cols) * b.cw, ((i / cols) | 0) * b.ch, b.cw, b.ch);
    }
    for (const i of b.lights) {
      if (hash(i, this.tick, 9) < 0.1) ctx.fillRect((i % cols) * b.cw, ((i / cols) | 0) * b.ch, b.cw, b.ch);
    }
    ctx.globalAlpha = 1;
    this.n++;
  }

  start() {
    if (this.reduced || this.raf || !this.visible || document.hidden || !this.built) return;
    const step = (now) => {
      this.raf = requestAnimationFrame(step);
      if (now - this.last < 1000 / 12) return;
      this.last = now;
      this.tick++;
      this.draw(now / 1000);
    };
    this.raf = requestAnimationFrame(step);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  destroy() {
    this.stop();
    this.ro?.disconnect();
    this.io?.disconnect();
    document.removeEventListener('rm:theme', this.onChange);
    document.removeEventListener('rm:season', this.onChange);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }
}
