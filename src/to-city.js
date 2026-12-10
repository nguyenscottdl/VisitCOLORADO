/* Main page → Denver. Kept apart from main.js so the main page's own code is
   untouched; index.html loads it as a second module.

   - The menu's "Denver" item and the "Go to Denver" button zoom out of the
     forest to the city (src/denver/zoom.js), then open Denver.html.
   - At the very bottom of the page, scrolling a little further (wheel, swipe
     or the keyboard) fills a meter; when it is full the zoom plays. The meter
     drains when you stop. */

import { bindZoomLinks, playZoom, paintWorld, lookFor, bandCam } from './denver/zoom.js';

const HREF = 'Denver.html';
const NEED_PX = 700; // extra scrolling it takes, about a second
const SETTLE_MS = 350; // ignore the momentum that brought you to the bottom

bindZoomLinks(document);

const section = document.getElementById('toCity');
if (section) initBottomExit(section);

function initBottomExit(section) {
  const canvas = section.querySelector('.to-city__art');
  const meter = section.querySelector('.to-city__meter');
  const hint = section.querySelector('.to-city__hint');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let progress = 0;
  let lastInput = 0;
  let bottomSince = 0;
  let fired = false;
  let raf = 0;
  let last = 0;
  let seen = false;

  /* ---------- the strip: forest, plains and the city far off ---------- */

  const paint = () => {
    if (!canvas || !seen) return;
    const rect = canvas.getBoundingClientRect();
    const W = Math.max(1, Math.round(rect.width));
    const H = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const root = document.documentElement;
    const look = lookFor({
      theme: 'night', // it sits on the dark band
      season: root.dataset.season || 'winter',
      paper: getComputedStyle(canvas).getPropertyValue('--paper').trim() || '#0c1510',
    });
    paintWorld(ctx, W, H, bandCam(W / H, reduced ? 0 : progress), { ...look, fs: W < 640 ? 5.4 : 6.2 });
  };

  if (canvas && 'IntersectionObserver' in window) {
    new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting) && !seen) {
          seen = true;
          paint();
        }
      },
      { rootMargin: '200px' },
    ).observe(canvas);
  } else {
    seen = true;
    paint();
  }
  let rt = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(paint, 150);
  });
  document.addEventListener('rm:season', paint);
  document.addEventListener('rm:theme', () => requestAnimationFrame(paint));

  /* ---------- keep scrolling to go ---------- */

  const atBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  const blocked = () => fired || !!document.querySelector('dialog[open]');

  const show = () => {
    meter?.style.setProperty('--p', progress.toFixed(3));
    meter?.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
    section.classList.toggle('is-pulling', progress > 0.02);
    if (hint) hint.textContent = progress >= 1 ? 'Going to the city…' : progress > 0.02 ? 'Keep going…' : 'Keep scrolling to go to the city ↓';
  };

  const fire = () => {
    fired = true;
    progress = 1;
    show();
    playZoom({ direction: 'out', href: HREF });
    // Escape cancels the zoom: let the visitor try again
    setTimeout(() => {
      fired = false;
      progress = 0;
      show();
      paint();
    }, 4000);
  };

  const tick = (now) => {
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    if (!fired && now - lastInput > 450) progress = Math.max(0, progress - dt * 0.9);
    show();
    paint();
    if (progress > 0 && !fired) raf = requestAnimationFrame(tick);
    else {
      raf = 0;
      last = 0;
    }
  };

  const push = (amount) => {
    if (blocked() || amount <= 0) return;
    const now = performance.now();
    if (!atBottom()) {
      bottomSince = 0;
      return;
    }
    if (!bottomSince) bottomSince = now;
    if (now - bottomSince < SETTLE_MS) return;
    progress = Math.min(1, progress + amount);
    lastInput = now;
    if (progress >= 1) {
      fire();
      return;
    }
    show();
    if (!raf) raf = requestAnimationFrame(tick);
  };

  window.addEventListener(
    'scroll',
    () => {
      if (atBottom()) {
        if (!bottomSince) bottomSince = performance.now();
      } else bottomSince = 0;
    },
    { passive: true },
  );

  window.addEventListener(
    'wheel',
    (e) => {
      if (e.deltaY <= 0) return;
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
      push(Math.min(px, 120) / NEED_PX);
    },
    { passive: true },
  );

  let ty = null;
  window.addEventListener(
    'touchstart',
    (e) => {
      ty = e.touches[0]?.clientY ?? null;
    },
    { passive: true },
  );
  window.addEventListener(
    'touchmove',
    (e) => {
      const y = e.touches[0]?.clientY;
      if (ty == null || y == null) return;
      push(Math.min(ty - y, 80) / 320);
      ty = y;
    },
    { passive: true },
  );

  window.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'PageDown', 'End', ' '].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    if (t.closest?.('input, textarea, select, [contenteditable], dialog, button, a, [role="slider"]')) return;
    push(0.26);
  });

  show();
}
