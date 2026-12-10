/* Field gallery: photos rendered as live ASCII that develop into the real
   image on hover, plus procedural ASCII plates. Lightbox with arrows/Esc. */

import { fetchJSON, esc, pad2 } from './util.js';
import { observe } from './reveal.js';
import { PhotoAscii } from '../ascii/photo.js';
import { AsciiField } from '../ascii/field.js';

const images = new Map();
let items = [];
let current = 0;
let lbParts = [];

function loadImage(src) {
  if (!images.has(src)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    images.set(src, img);
  }
  return images.get(src);
}

function tileHTML(it, i) {
  const layout = it.layout ? ` gal--${esc(it.layout)}` : '';
  return `
  <button class="gal${layout}" type="button" data-i="${i}" data-cursor="View" data-reveal style="--d:${i % 3}"
          aria-label="View ${esc(it.title)}, ${esc(it.place)}" aria-haspopup="dialog">
    <canvas class="gal__ascii" aria-hidden="true"></canvas>
    ${it.type === 'photo' ? '<canvas class="gal__photo" aria-hidden="true"></canvas>' : ''}
    <span class="gal__cap mono" aria-hidden="true"><span class="t">${esc(it.title)}</span><span class="p">${esc(it.place)}</span></span>
  </button>`;
}

function lightboxHTML(it, i) {
  return `
  <div class="lightbox__inner">
    <div class="lightbox__top">
      <p class="mono">RM—G${pad2(i + 1)} / ${pad2(items.length)}</p>
      <div class="lightbox__nav">
        ${it.type === 'photo' ? '<button class="pill" type="button" data-mode aria-pressed="false">View as ASCII</button>' : ''}
        <button class="pill" type="button" data-close>Close <span aria-hidden="true">✕</span></button>
      </div>
    </div>
    <figure class="lightbox__figure">
      <canvas class="lb__ascii" aria-hidden="true"${it.type === 'photo' ? ' hidden' : ''}></canvas>
      ${it.type === 'photo' ? `<canvas class="lb__photo" role="img" aria-label="${esc(it.title)}, ${esc(it.place)}"></canvas>` : ''}
    </figure>
    <div class="lightbox__bottom">
      <div>
        <p class="lightbox__title">${esc(it.title)}</p>
        <p class="mono">${esc(it.place)}</p>
      </div>
      <div class="lightbox__nav">
        <button class="pill" type="button" data-step="-1"><span aria-hidden="true">←</span> Prev</button>
        <button class="pill" type="button" data-step="1">Next <span aria-hidden="true">→</span></button>
      </div>
    </div>
  </div>`;
}

function sizeFigure(figure, aspect) {
  const r = figure.getBoundingClientRect();
  let w = r.width;
  let h = w / aspect;
  if (h > r.height) {
    h = r.height;
    w = h * aspect;
  }
  figure.querySelectorAll('canvas').forEach((c) => {
    c.style.width = `${Math.floor(w)}px`;
    c.style.height = `${Math.floor(h)}px`;
  });
}

function closeParts() {
  lbParts.forEach((p) => p.destroy?.());
  lbParts = [];
}

function openLightbox(i, dialog) {
  current = i;
  const it = items[i];
  closeParts();
  dialog.innerHTML = lightboxHTML(it, i);
  if (!dialog.open) dialog.showModal();
  const figure = dialog.querySelector('.lightbox__figure');
  const asciiCanvas = dialog.querySelector('.lb__ascii');

  if (it.type === 'photo') {
    const img = loadImage(it.src);
    const photoCanvas = dialog.querySelector('.lb__photo');
    const ready = img.complete && img.naturalWidth ? Promise.resolve() : img.decode().catch(() => null);
    ready.then(() => {
      if (current !== i || !dialog.open) return;
      const aspect = Math.min(2.2, Math.max(0.7, (img.naturalWidth * it.crop[2]) / (img.naturalHeight * it.crop[3])));
      sizeFigure(figure, aspect);
      const pa = new PhotoAscii(asciiCanvas, img, { crop: it.crop, photoCanvas });
      lbParts.push(pa);
    });
    const modeBtn = dialog.querySelector('[data-mode]');
    modeBtn?.addEventListener('click', () => {
      const ascii = modeBtn.getAttribute('aria-pressed') !== 'true';
      modeBtn.setAttribute('aria-pressed', String(ascii));
      modeBtn.textContent = ascii ? 'View photo' : 'View as ASCII';
      asciiCanvas.hidden = !ascii;
      photoCanvas.hidden = ascii;
      if (ascii) lbParts.forEach((p) => p.layout?.());
    });
  } else {
    sizeFigure(figure, 16 / 10);
    const f = new AsciiField(asciiCanvas, {
      scene: 'card',
      landmark: it.landmark,
      valley: it.valley,
      seed: it.seed,
      drift: 0,
      animate: 'always',
      interactive: true,
      target: figure,
      maxCells: 48000,
    });
    lbParts.push(f);
  }
  dialog.querySelector('[data-close]')?.focus();
}

export async function initGallery({ sound } = {}) {
  const grid = document.getElementById('galleryGrid');
  const dialog = document.getElementById('lightbox');
  if (!grid || !dialog) return;

  try {
    items = await fetchJSON('Assets/Data/gallery.json');
  } catch (err) {
    grid.innerHTML = `<p class="lead">Gallery failed to load: ${esc(err.message)}</p>`;
    return;
  }

  grid.innerHTML = items.map(tileHTML).join('');

  grid.querySelectorAll('.gal').forEach((tile, i) => {
    const it = items[i];
    observe(tile);
    const ascii = tile.querySelector('.gal__ascii');
    if (it.type === 'photo') {
      const img = loadImage(it.src);
      new PhotoAscii(ascii, img, { crop: it.crop, photoCanvas: tile.querySelector('.gal__photo') });
    } else {
      const field = new AsciiField(ascii, {
        scene: it.layout === 'tall' ? 'portrait' : 'card',
        landmark: it.landmark,
        valley: it.valley,
        seed: it.seed,
        drift: 0,
        animate: 'hover',
        fps: 24,
        maxCells: 20000,
      });
      tile.addEventListener('pointerenter', () => (field.hovering = true));
      tile.addEventListener('pointerleave', () => (field.hovering = false));
      tile.addEventListener('focus', () => (field.hovering = true));
      tile.addEventListener('blur', () => (field.hovering = false));
    }
  });

  grid.addEventListener('click', (e) => {
    const tile = e.target.closest('.gal');
    if (!tile) return;
    sound?.woosh();
    openLightbox(Number(tile.dataset.i), dialog);
  });

  const step = (d) => openLightbox((current + d + items.length) % items.length, dialog);

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) {
      dialog.close();
      return;
    }
    const s = e.target.closest('[data-step]');
    if (s) step(Number(s.dataset.step));
  });

  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return; // late 'close' after a quick reopen
    closeParts();
    grid.querySelector(`.gal[data-i="${current}"]`)?.focus({ preventScroll: true });
  });
}
