/* Pikes Peak racing sub-site: the photographs.

   Every photo here is freely licensed on Wikimedia Commons (Creative Commons
   or public domain) and is credited where it is shown, with its author, its
   licence and a link to its Commons page. They load straight from Commons
   (upload servers send CORS, so they can be read into colour ASCII), unless
   LOCAL is true: then the same files are read from Assets/Photos/pikes/,
   saved under their id, which works offline.

   Each photo is drawn first as a "plate" of coloured characters (the shared
   PhotoAscii renderer, always in its night style on this dark page), which
   develops when it comes into view; hovering, focusing or tapping a tile
   shows the photograph itself. */

import { PhotoAscii } from '../ascii/photo.js';
import { hash2 } from '../ascii/noise.js';
import { esc } from '../modules/util.js';

/** true once the files are saved in Assets/Photos/pikes/ as `${id}.jpg` */
export const LOCAL = true;
const LOCAL_DIR = 'Assets/Photos/pikes/';
const UP = 'https://upload.wikimedia.org/wikipedia/commons/';
const TH = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/';
const PAGE = 'https://commons.wikimedia.org/wiki/File:';
const BY_SA_2 = ['CC BY-SA 2.0', 'https://creativecommons.org/licenses/by-sa/2.0/'];
const BY_SA_3 = ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'];
const BY_SA_4 = ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'];
const BY_2 = ['CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0/'];
const BY_3 = ['CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/'];
const BY_4 = ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'];
const CC0 = ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/'];
const PD = ['Public domain', ''];

// path: the Commons hash path and file name; w: the thumbnail width used
const P = (id, path, w, file, by, lic, title, note, o = {}) => ({ id, path, w, file, by, lic: lic[0], licUrl: lic[1], title, note, ...o });

export const PHOTOS = [
  /* ---------- on the mountain, race day ---------- */
  P('tajima-2011', '0/0e/Tajima2011pikespeak.jpg', 1280, 'Tajima2011pikespeak.jpg', 'Ninjalectual', BY_SA_3,
    "Nobuhiro Tajima at Devil's Playground", 'June 2011, on his way to the first run under ten minutes.', { year: 2011, set: 'race' }),
  P('zwart-porsche-mile13', '9/9d/Jeff_Zwart_Porsche_997_GT2_RS_PPIHC_2011_%28Mile_13%29_%28cropped%29.jpg', 1280,
    'Jeff_Zwart_Porsche_997_GT2_RS_PPIHC_2011_(Mile_13)_(cropped).jpg', 'Jasen Miller', BY_SA_2,
    'Jeff Zwart, Porsche 911 GT2 RS', 'Mile 13, race day 2011.', { year: 2011, set: 'race' }),
  P('gronholm-fiesta-2009', '1/19/Marcus_Gr%C3%B6nholm_Ford_Fiesta_Pikes_Peak_2009_002.jpg', 1280,
    'Marcus_Grönholm_Ford_Fiesta_Pikes_Peak_2009_002.jpg', 'Daniel Byrne / Ford Motor Company', BY_3,
    'Marcus Grönholm, Ford Fiesta', 'An 800 hp Fiesta prepared by Olsbergs MSE, 2009.', { year: 2009, set: 'race' }),
  P('open-wheel-2017', 'b/b7/DSC01747_%2835576386846%29.jpg', 1280, 'DSC01747_(35576386846).jpg', 'Powhusku', BY_SA_2,
    'Race day 2017, below the tree line', 'An open-wheeler through the pines, June 25, 2017.', { year: 2017, set: 'race' }),
  P('murdock-camaro-2011', '6/61/Ralph_Murdock_1970_Chevrolet_Camaro.jpg', 1280, 'Ralph_Murdock_1970_Chevrolet_Camaro.jpg', 'Ninjalectual', BY_SA_4,
    'Ralph Murdock, 1970 Chevrolet Camaro', 'A vintage-class record in 2011: 12:51.004.', { year: 2011, set: 'race' }),
  P('motorcycle-lean', '3/30/Motorcycle_Lean_PPIHC.jpg', 1280, 'Motorcycle_Lean_PPIHC.jpg', 'Hustvedt', BY_SA_3,
    'A motorcycle at the end of the pavement', '2007, when the upper course was still gravel.', { year: 2007, set: 'race' }),
  P('gt-2017', '5/5e/DSC01788_%2834806826873%29.jpg', 1280, 'DSC01788_(34806826873).jpg', 'Powhusku', BY_SA_2,
    'Race day 2017, a GT car in the pines', 'June 25, 2017.', { year: 2017, set: 'race' }),
  P('wells-coyote-2011', '6/64/2011_PPIHC_Wood%2C_Wells_Coyote.jpg', 1280, '2011_PPIHC_Wood,_Wells_Coyote.jpg', 'Jasen Miller', BY_SA_2,
    'Dave Wood, Wells Coyote No. 11', 'Race day 2011.', { year: 2011, set: 'race' }),
  P('windle-f2-2011', 'f/f3/2011_PPIHC%2C_John-Thomas_Wood%2C_Windle_Formula_2.jpg', 1280, '2011_PPIHC,_John-Thomas_Wood,_Windle_Formula_2.jpg',
    'Jasen Miller', BY_SA_2, 'John-Thomas Wood, 1991 Windle Formula 2', 'First in class in 13:09.04, 2011.', { year: 2011, set: 'race' }),
  P('eo-pp01-2013', '9/98/Electric_eO_PP01_at_Pikes_Peak_2013.jpg', 1280, 'Electric_eO_PP01_at_Pikes_Peak_2013.jpg',
    'Drive eO, photo by Linhbergh Nguyen', BY_2, 'Electric eO PP01', 'Pikes Peak, 2013.', { year: 2013, set: 'race' }),
  P('ward-hairpin', 'e/e7/PPIHC.jpg', 0, 'PPIHC.jpg', 'Brandonward92', BY_4, 'Brandon Ward on the mountain', 'Pikes Peak International Hill Climb.', { set: 'race' }),
  P('lexington-car', '2/26/Lexington%2C_Pikes_Peak_car_LCCN2016823423.jpg', 1280, 'Lexington,_Pikes_Peak_car_LCCN2016823423.jpg',
    'National Photo Company Collection, Library of Congress', PD, 'The Lexington Pikes Peak car', 'The 1920s.', { set: 'race' }),

  /* ---------- the record cars ---------- */
  P('vw-idr', '3/38/VW_I.D._R.jpg', 1280, 'VW_I.D._R.jpg', 'Setan99', BY_SA_4,
    'Volkswagen I.D. R', 'The 7:57.148 car of 2018, at Goodwood in 2019.', { year: 2018, set: 'cars' }),
  P('peugeot-405-t16', 'e/e8/Peugeot_405_T-16_GR_Pikes_Peak_-_Flickr_-_andrewbasterfield.jpg', 1280,
    'Peugeot_405_T-16_GR_Pikes_Peak_-_Flickr_-_andrewbasterfield.jpg', 'Andrew Basterfield', BY_SA_2,
    'Peugeot 405 T16 GR', "Ari Vatanen's 1988 record car.", { year: 1988, set: 'cars' }),
  P('audi-s1-1987', '0/09/1987AudiSportQuattroS1PikesPeak.jpg', 1280, '1987AudiSportQuattroS1PikesPeak.jpg', 'Brian Snelson', BY_2,
    'Audi Sport quattro S1 Pikes Peak', "Walter Röhrl's 1987 record car, pictured in 2009.", { year: 1987, set: 'cars' }),
  P('hoonicorn', '4/40/The_Hoonigan_%2819382791173%29.jpg', 1280, 'The_Hoonigan_(19382791173).jpg', 'Neil', BY_2,
    "Ken Block's Mustang “Hoonicorn”", 'At Goodwood in 2015; the Pikes Peak film used its twin-turbo second version.', { set: 'cars' }),

  /* ---------- the road and the view ---------- */
  P('highway-switchback', '9/95/Pikes_Peak_Highway_%282%29_%285911317563%29.jpg', 1920, 'Pikes_Peak_Highway_(2)_(5911317563).jpg',
    'Alan Stark', BY_SA_2, 'The highway above the trees', 'Switchbacks and guardrail, July 2011.', { year: 2011, set: 'road' }),
  P('highway-panorama', '9/96/Pikes_Peak_Highway_Massive_Panorama_%285911878386%29.jpg', 1920,
    'Pikes_Peak_Highway_Massive_Panorama_(5911878386).jpg', 'Alan Stark', BY_SA_2,
    'The road to the summit', 'The Pikes Peak Highway winding up the last miles, July 2011.', { year: 2011, set: 'road', wide: true }),
  P('summit-from-highway', '0/00/Pikes_Peak_Summit_viewed_from_Pikes_Peak_Highway%2C_July_2016.jpg', 1280,
    'Pikes_Peak_Summit_viewed_from_Pikes_Peak_Highway,_July_2016.jpg', 'Thomson200', CC0, 'The summit from the highway', 'July 2016.', { year: 2016, set: 'road' }),
  P('view-north-summit', '3/36/Pikes_Peak_view_nearing_summit.JPG', 1920, 'Pikes_Peak_view_nearing_summit.JPG', 'Fredlyfish4', BY_SA_3,
    'North from below the summit', 'The view from the highway near the top, August 2013.', { year: 2013, set: 'road', wide: true }),

  /* ---------- tracks around Colorado ---------- */
  P('ppir-aerial', 'd/dc/Pikes_Peak_International_Raceway.jpg', 1280, 'Pikes_Peak_International_Raceway.jpg', 'Quintin Soloviev', BY_4,
    'Pikes Peak International Raceway', 'From the air, March 2026.', { set: 'tracks' }),
  P('bandimere-start', '0/01/Bandimere_Speedway.jpg', 1280, 'Bandimere_Speedway.jpg', 'BUTTON74', BY_SA_4,
    'Bandimere Speedway', 'The starting line and the stands, 2023.', { set: 'tracks' }),
];

export const photo = (id) => PHOTOS.find((p) => p.id === id);

/** Where the image is read from: the local copy, or the Commons thumbnail. */
export function photoUrl(p) {
  if (LOCAL) return `${LOCAL_DIR}${p.id}.jpg`;
  if (!p.w) return UP + p.path; // small originals have no thumbnail
  const name = p.path.slice(p.path.lastIndexOf('/') + 1);
  return `${TH}${p.path}/${p.w}px-${name}`;
}

export const pageUrl = (p) => PAGE + encodeURI(p.file).replace(/,/g, '%2C');

/** The credit line: "Photo: Author · CC BY-SA 2.0 · Commons ↗" */
export function creditHTML(p) {
  const lic = p.licUrl ? `<a href="${esc(p.licUrl)}" target="_blank" rel="noopener license">${esc(p.lic)}</a>` : esc(p.lic);
  return `Photo: ${esc(p.by)} · ${lic} · <a href="${esc(pageUrl(p))}" target="_blank" rel="noopener">Commons <span aria-hidden="true">↗</span></a>`;
}

/** An <img> ready for the canvas (CORS-clean), loading lazily. */
export function photoImg(p) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.alt = '';
  img.src = photoUrl(p);
  return img;
}

const CELLS = 9000; // at most this many characters a plate
const BAND = 0.25; // the scrambled band ahead of the developed cells (as PhotoAscii)
const SCRAMBLE = '/\\|-+*#=:';
const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 2500 }) : (f) => setTimeout(f, 200);

/* The shared renderer, kept in its night style here (the page is dark in both
   themes), able to wait for a cue before developing, and cheap to animate.

   PhotoAscii redraws every cell of the plate on every frame of its 1.3 s
   develop: up to 26,000 characters, each in its own colour, 85–135 ms a frame
   for a big plate, and the hero replays it on every slide. Here the plate
   (fewer, slightly larger cells) and a scrambled copy are drawn once, in idle
   time, and the develop reveals them cell by cell through a small mask: a few
   image draws a frame. */
class RacePhoto extends PhotoAscii {
  constructor(canvas, img, o = {}) {
    super(canvas, img, o);
    document.removeEventListener('rm:theme', this.onTheme);
    this.theme = 'night';
    this.waiting = !!o.wait;
  }

  /** As PhotoAscii's, with a smaller cell budget; the cached drawings start again. */
  layout() {
    if (!this.ready) return;
    const [W, H] = PhotoAscii.size(this.canvas);
    if (W === this.W && H === this.H) return;
    this.W = W;
    this.H = H;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let fs = W < 360 ? 6 : 6.5;
    for (;;) {
      ctx.font = `${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
      this.cw = ctx.measureText('MMMMMMMMMM').width / 10;
      this.ch = Math.round(fs * 1.3);
      this.cols = Math.ceil(W / this.cw);
      this.rows = Math.ceil(H / this.ch);
      if (this.cols * this.rows <= CELLS || fs >= 14) break;
      fs += 0.5;
    }
    this.font = ctx.font;
    this.sample();
    this.cache = null;
    this.draw(this.progress);
    if (this.photoCanvas) this.drawPhoto(this.photoCanvas);
    // the drawings, ahead of time
    idle(() => {
      if (!this.destroyed && this.ready) this.prepare();
    });
  }

  /** The developed plate, a scrambled copy, the cells' reveal order and a mask canvas. */
  prepare() {
    if (this.cache || !this.lum) return this.cache;
    const { cols, rows, cw, ch, W, H, dpr } = this;
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = this.canvas.width;
      c.height = this.canvas.height;
      const x = c.getContext('2d');
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      return [c, x];
    };
    // the developed plate: PhotoAscii's own drawing, into a canvas of its own
    const [plate, pctx] = mk();
    const keep = this.ctx;
    this.ctx = pctx;
    super.draw(1);
    this.ctx = keep;
    // a scrambled copy: a random scramble glyph in every cell, in its colour
    const [scr, sctx] = mk();
    sctx.font = this.font;
    sctx.textBaseline = 'middle';
    for (let y = 0; y < rows; y++) {
      for (let c = 0; c < cols; c++) {
        sctx.fillStyle = this.colNight[y * cols + c];
        sctx.fillText(SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0], c * cw, y * ch + ch / 2);
      }
    }
    const order = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let c = 0; c < cols; c++) order[y * cols + c] = hash2(c, y, 13);
    const mask = document.createElement('canvas');
    mask.width = cols;
    mask.height = rows;
    const mctx = mask.getContext('2d');
    const [tmp, tctx] = mk();
    this.cache = { plate, scr, order, mask, mctx, img: mctx.createImageData(cols, rows), tmp, tctx, W, H };
    return this.cache;
  }

  /** Cells revealed (h < p) or in the band (p <= h < p + BAND) into the mask. */
  maskOf(k, p, band) {
    const { order, img, mctx } = k;
    const d = img.data;
    for (let i = 0; i < order.length; i++) d[i * 4 + 3] = (band ? order[i] >= p && order[i] < p + BAND : order[i] < p) ? 255 : 0;
    mctx.putImageData(img, 0, 0);
  }

  draw(progress) {
    if (!this.lum) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);
    if (progress <= 0) return; // nothing shows before it develops
    const k = this.prepare();
    const gw = this.cols * this.cw;
    const gh = this.rows * this.ch;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(k.plate, 0, 0, this.W, this.H);
    if (progress >= 1) return;
    // keep the developed cells only
    this.maskOf(k, progress, false);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(k.mask, 0, 0, gw, gh);
    // the scrambled band just ahead of them
    this.maskOf(k, progress, true);
    const t = k.tctx;
    t.globalCompositeOperation = 'copy';
    t.drawImage(k.scr, 0, 0, this.W, this.H);
    t.globalCompositeOperation = 'destination-in';
    t.imageSmoothingEnabled = false;
    t.drawImage(k.mask, 0, 0, gw, gh);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(k.tmp, 0, 0, this.W, this.H);
  }

  develop() {
    if (this.waiting) {
      this.due = true;
      return;
    }
    super.develop();
  }

  /** Develop now (again, from scratch). */
  play() {
    this.waiting = false;
    if (!this.ready) return;
    cancelAnimationFrame(this.raf);
    this.progress = 0;
    super.develop();
  }
}

/** A plate (and the photo behind it) in `figure`, which holds canvas.pk-ph__ascii and canvas.pk-ph__photo. */
export function mountPhoto(figure, p, o = {}) {
  const ascii = figure.querySelector('.pk-ph__ascii');
  const real = figure.querySelector('.pk-ph__photo');
  const img = photoImg(p);
  const pa = new RacePhoto(ascii, img, {
    crop: o.crop || p.crop,
    photoCanvas: real,
    wait: o.wait,
    onTaint: () => figure.classList.add('is-flat'),
  });
  img.addEventListener('error', () => figure.classList.add('is-missing'), { once: true });
  return pa;
}

const plateHTML = (p, cls = '') => `<canvas class="pk-ph__ascii ${cls}" aria-hidden="true"></canvas><canvas class="pk-ph__photo" aria-hidden="true"></canvas>`;

/* ---------- the hero: a race photo behind each slide ---------- */
export function initHeroPhotos(root) {
  const slides = [...root.querySelectorAll('.pk-slide[data-photo]')];
  const plates = slides.map((s) => {
    const p = photo(s.dataset.photo);
    if (!p) return null;
    const fig = document.createElement('figure');
    fig.className = 'pk-ph pk-hero__ph';
    fig.setAttribute('aria-hidden', 'true');
    fig.innerHTML = plateHTML(p);
    s.prepend(fig);
    const cap = s.querySelector('.pk-slide__credit');
    if (cap) cap.innerHTML = creditHTML(p);
    return mountPhoto(fig, p, { wait: true, crop: s.dataset.crop ? s.dataset.crop.split(',').map(Number) : undefined });
  });
  // the active slide develops; the carousel says which (race.js adds .is-on)
  const sync = () => {
    slides.forEach((s, k) => {
      const pa = plates[k];
      if (!pa) return;
      const on = s.classList.contains('is-on');
      if (on && !s.dataset.played) {
        s.dataset.played = '1';
        pa.play();
      }
      if (!on) delete s.dataset.played;
    });
  };
  new MutationObserver(sync).observe(root, { subtree: true, attributes: true, attributeFilter: ['class'] });
  sync();
}

/* ---------- the photo wall ---------- */
export function initWall(root) {
  const grid = root.querySelector('[data-wall]');
  const chips = root.querySelector('[data-wall-chips]');
  const count = root.querySelector('[data-wall-count]');
  const sets = [
    ['race', 'Race day'],
    ['cars', 'Record cars'],
    ['road', 'The road'],
  ];
  const items = PHOTOS.filter((p) => p.set !== 'tracks');
  grid.innerHTML = items
    .map(
      (p, i) => `<li class="pk-wall__item${p.wide ? ' pk-wall__item--wide' : ''}" data-set="${p.set}">
        <figure class="pk-ph pk-wall__fig" tabindex="0" aria-label="${esc(p.title)}. ${esc(p.note)} Shows the photograph on focus.">
          ${plateHTML(p)}
          <span class="pk-wall__tag mono" aria-hidden="true">${String(i + 1).padStart(2, '0')}${p.year ? ` · ${p.year}` : ''}</span>
        </figure>
        <div class="pk-wall__cap">
          <p class="pk-wall__title">${esc(p.title)}</p>
          <p class="pk-wall__note">${esc(p.note)}</p>
          <p class="pk-wall__credit mono">${creditHTML(p)}</p>
        </div>
      </li>`,
    )
    .join('');
  const figs = [...grid.querySelectorAll('.pk-wall__fig')];
  figs.forEach((f, i) => mountPhoto(f, items[i]));
  // a tap shows the photo (hover and focus do it too, in CSS)
  grid.addEventListener('click', (e) => {
    const f = e.target.closest('.pk-wall__fig');
    if (f) f.classList.toggle('is-shown');
  });
  chips.innerHTML = [['all', 'All'], ...sets]
    .map(([k, label]) => `<button class="chip" type="button" data-set="${k}" aria-pressed="${k === 'all'}">${label}</button>`)
    .join('');
  const apply = (k) => {
    let n = 0;
    for (const li of grid.children) {
      const show = k === 'all' || li.dataset.set === k;
      li.hidden = !show;
      if (show) n++;
    }
    for (const b of chips.children) b.setAttribute('aria-pressed', String(b.dataset.set === k));
    if (count) count.textContent = `${n} photo${n === 1 ? '' : 's'}`;
  };
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('[data-set]');
    if (b) apply(b.dataset.set);
  });
  apply('all');
}

/* ---------- a wide photo band: the view near the top ---------- */
export function initBand(fig, id) {
  if (!fig) return;
  fig.dataset.ph = id;
  mountPlates(fig.parentElement);
}

/** Plates for every `figure[data-ph]` in scope (track cards, timeline cards). */
export function mountPlates(scope = document) {
  for (const fig of scope.querySelectorAll('figure[data-ph]')) {
    const p = photo(fig.dataset.ph);
    if (!p || fig.querySelector('.pk-ph__ascii')) continue;
    fig.insertAdjacentHTML('afterbegin', plateHTML(p));
    const cap = fig.querySelector('[data-credit]');
    if (cap) cap.innerHTML = creditHTML(p);
    if (!('phStatic' in fig.dataset)) {
      fig.tabIndex = 0;
      fig.setAttribute('aria-label', `${p.title}. ${p.note} Shows the photograph on focus.`);
      fig.addEventListener('click', (e) => {
        if (!e.target.closest('a')) fig.classList.toggle('is-shown');
      });
    }
    mountPhoto(fig, p);
  }
}
