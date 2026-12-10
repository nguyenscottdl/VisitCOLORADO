/* PhotoAscii — samples a photo into a grid of coloured ASCII cells.
   Used by gallery tiles: the tile shows the ASCII "plate" and
   cross-fades to the real photograph on hover/focus. */

import { hash2 } from './noise.js';

const RAMP = ' .,:;-=+*xX#%@';
const SCRAMBLE = '/\\|-+*#=:';

export class PhotoAscii {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLImageElement} img  remote images need img.crossOrigin = 'anonymous' set before src
   * @param {{crop?: number[], photoCanvas?: HTMLCanvasElement, onTaint?: () => void}} o
   *   onTaint: the image could not be read (no CORS), so the plate is flat grey
   */
  constructor(canvas, img, o = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.img = img;
    this.crop = o.crop || [0, 0, 1, 1];
    this.photoCanvas = o.photoCanvas || null;
    this.onTaint = o.onTaint || null;
    this.theme = document.documentElement.dataset.theme || 'day';
    this.progress = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.ready = false;
    this.destroyed = false;
    this.io = null;
    this.raf = 0;

    this.onTheme = (e) => {
      this.theme = e.detail?.theme || document.documentElement.dataset.theme || 'day';
      if (this.ready) this.draw(this.progress);
    };
    document.addEventListener('rm:theme', this.onTheme);

    this.ro = new ResizeObserver(() => this.layout());
    const loaded = img.complete && img.naturalWidth ? Promise.resolve() : img.decode().catch(() => null);
    // measure glyphs with the real font: the observer won't fire again when it arrives
    const font = document.fonts?.load ? document.fonts.load('10px "JetBrains Mono"').catch(() => null) : null;
    Promise.all([loaded, font]).then(() => {
      if (this.destroyed || !img.naturalWidth) return;
      this.ready = true;
      this.layout();
      this.ro.observe(canvas);
      this.io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          this.io.disconnect();
          this.develop();
        }
      }, { threshold: 0.2 });
      this.io.observe(canvas);
    });
  }

  /** Layout size in CSS px: unaffected by transforms (a tile mid-flip or mid-zoom). */
  static size(canvas) {
    let w = canvas.clientWidth;
    let h = canvas.clientHeight;
    if (!w || !h) ({ width: w, height: h } = canvas.getBoundingClientRect());
    return [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
  }

  layout() {
    if (!this.ready) return;
    const [W, H] = PhotoAscii.size(this.canvas);
    if (W === this.W && H === this.H) return;
    this.W = W;
    this.H = H;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // fine mosaic; coarsen only if a very large view would get too many glyphs to draw per frame
    let fs = W < 360 ? 6 : 6.5;
    for (;;) {
      ctx.font = `${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
      this.cw = ctx.measureText('MMMMMMMMMM').width / 10;
      this.ch = Math.round(fs * 1.3);
      this.cols = Math.ceil(W / this.cw);
      this.rows = Math.ceil(H / this.ch);
      if (this.cols * this.rows <= 26000 || fs >= 10) break;
      fs += 0.5;
    }
    this.font = ctx.font;
    this.sample();
    this.draw(this.progress);
    if (this.photoCanvas) this.drawPhoto(this.photoCanvas);
  }

  /** Source rect of the crop, cover-fitted to a W×H target. */
  coverRect(W, H) {
    const iw = this.img.naturalWidth;
    const ih = this.img.naturalHeight;
    const [cx, cy, cw, chh] = this.crop;
    let sx = cx * iw;
    let sy = cy * ih;
    let sw = cw * iw;
    let sh = chh * ih;
    const target = W / H;
    if (sw / sh > target) {
      const nw = sh * target;
      sx += (sw - nw) / 2;
      sw = nw;
    } else {
      const nh = sw / target;
      sy += (sh - nh) / 2;
      sh = nh;
    }
    return [sx, sy, sw, sh];
  }

  /** Draw the real (cropped) photograph into another canvas. */
  drawPhoto(canvas) {
    const [W, H] = PhotoAscii.size(canvas);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.img, ...this.coverRect(W, H), 0, 0, canvas.width, canvas.height);
  }

  destroy() {
    this.destroyed = true;
    this.ro.disconnect();
    this.io?.disconnect();
    cancelAnimationFrame(this.raf);
    document.removeEventListener('rm:theme', this.onTheme);
    this.ready = false;
  }

  sample() {
    const { img, cols, rows } = this;
    const [sx, sy, sw, sh] = this.coverRect(this.W, this.H);
    const off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    const octx = off.getContext('2d', { willReadFrequently: true });
    octx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
    let data;
    try {
      data = octx.getImageData(0, 0, cols, rows).data;
    } catch {
      data = new Uint8ClampedArray(cols * rows * 4).fill(128);
      if (!this.tainted) {
        this.tainted = true;
        this.onTaint?.();
      }
    }
    const n = cols * rows;
    this.lum = new Float32Array(n);
    this.colDay = new Array(n);
    this.colNight = new Array(n);
    this.block = new Array(n);
    for (let i = 0; i < n; i++) {
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      this.lum[i] = L;
      // glyphs: a darker (day) / lighter (night) shade of the cell's own colour
      const k = L > 0.55 ? 0.55 : 1.35;
      this.colDay[i] = `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`;
      this.colNight[i] = `rgb(${Math.min(255, r * 1.25 + 30) | 0},${Math.min(255, g * 1.25 + 30) | 0},${Math.min(255, b * 1.25 + 30) | 0})`;
      this.block[i] = `rgb(${r},${g},${b})`;
    }
  }

  draw(progress) {
    if (!this.lum) return;
    const { ctx, cols, rows, cw, ch } = this;
    const night = this.theme === 'night';
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.font = this.font;
    ctx.textBaseline = 'middle';
    const cols2 = night ? this.colNight : this.colDay;
    ctx.globalAlpha = night ? 0.5 : 0.62;
    const gap = Math.min(0.75, cw * 0.09);
    for (let y = 0; y < rows; y++) {
      for (let c = 0; c < cols; c++) {
        const i = y * cols + c;
        if (hash2(c, y, 13) < progress) {
          ctx.fillStyle = this.block[i];
          ctx.fillRect(c * cw + gap, y * ch + gap, cw - gap * 2, ch - gap * 2);
        }
      }
    }
    ctx.globalAlpha = 1;
    for (let y = 0; y < rows; y++) {
      for (let c = 0; c < cols; c++) {
        const i = y * cols + c;
        const h = hash2(c, y, 13);
        // glyph density follows local contrast with the left neighbour + luminance
        const L = this.lum[i];
        const edge = Math.abs(L - this.lum[c > 0 ? i - 1 : i]) * 3;
        const dens = Math.min(1, (night ? L * 0.7 : (1 - L) * 0.55) + edge);
        let glyph;
        if (h < progress) {
          glyph = RAMP[Math.min(RAMP.length - 1, (dens * RAMP.length) | 0)];
        } else if (h < progress + 0.25) {
          glyph = SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0];
        } else continue;
        if (glyph === ' ') continue;
        ctx.fillStyle = cols2[i];
        ctx.fillText(glyph, c * cw, y * ch + ch / 2);
      }
    }
  }

  develop() {
    if (this.reduced) {
      this.progress = 1;
      this.draw(1);
      return;
    }
    const start = performance.now();
    const dur = 1300;
    const step = (now) => {
      if (this.destroyed) return;
      const p = Math.min(1, (now - start) / dur);
      this.progress = 1 - (1 - p) ** 3;
      this.draw(this.progress);
      if (p < 1) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
}
