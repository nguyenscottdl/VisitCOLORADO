/* Pikes Peak racing sub-site: the sections that are built from data.js.
   The hero carousel, the countdown to the next running, the counters, the
   corner names, the record timeline, the Kings of the Mountain, the Hall of
   Fame, the video (YouTube only on a press) and racing around Colorado. */

import { esc } from '../modules/util.js';
import { isMetric } from '../modules/units.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- hero carousel: segmented progress bars, like a race broadcast ---------- */
export function initHero(root) {
  const slides = [...root.querySelectorAll('.pk-slide')];
  const segs = [...root.querySelectorAll('[data-seg]')];
  const live = root.querySelector('[data-hero-live]');
  const pauseBtn = root.querySelector('[data-hero-pause]');
  let i = 0;
  let timer = 0;
  let paused = reduced();
  const DUR = 7000;
  function show(n, announce = false) {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => {
      s.classList.toggle('is-on', k === i);
      s.inert = k !== i;
      s.setAttribute('aria-hidden', String(k !== i));
    });
    segs.forEach((b, k) => {
      b.setAttribute('aria-current', k === i ? 'true' : 'false');
      b.classList.remove('is-run');
      b.classList.toggle('is-done', k < i);
    });
    if (announce && live) live.textContent = `Slide ${i + 1} of ${slides.length}: ${slides[i].querySelector('.pk-slide__title')?.textContent || ''}`;
    run();
  }
  function run() {
    clearTimeout(timer);
    const b = segs[i];
    if (!b) return;
    void b.offsetWidth;
    if (paused) return;
    b.classList.add('is-run');
    timer = setTimeout(() => show(i + 1), DUR);
  }
  function setPaused(p) {
    paused = p;
    pauseBtn?.setAttribute('aria-pressed', String(p));
    if (pauseBtn) pauseBtn.querySelector('[data-hero-pause-label]').textContent = p ? 'Play' : 'Pause';
    if (p) {
      clearTimeout(timer);
      segs[i]?.classList.remove('is-run');
      segs[i]?.classList.add('is-hold');
    } else {
      segs[i]?.classList.remove('is-hold');
      run();
    }
  }
  segs.forEach((b, k) => b.addEventListener('click', () => show(k, true)));
  pauseBtn?.addEventListener('click', () => setPaused(!paused));
  // hovering or focusing the slides holds them
  let held = false;
  const hold = (h) => {
    if (held === h || (paused && !held)) return;
    held = h;
    if (h) {
      clearTimeout(timer);
      segs[i]?.classList.add('is-hold');
    } else {
      segs[i]?.classList.remove('is-hold');
      run();
    }
  };
  root.addEventListener('pointerenter', () => hold(true));
  root.addEventListener('pointerleave', () => hold(false));
  root.addEventListener('focusin', () => hold(true));
  root.addEventListener('focusout', (e) => {
    if (!root.contains(e.relatedTarget)) hold(false);
  });
  document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(timer) : !held && run()));
  if (reduced()) setPaused(true);
  show(0);
}

/* ---------- countdown to the next running ---------- */
export function initCountdown(root, iso) {
  const at = Date.parse(iso);
  const f = (k) => root.querySelector(`[data-cd="${k}"]`);
  const pad = (n) => String(n).padStart(2, '0');
  function tick() {
    const ms = at - Date.now();
    if (ms <= 0) {
      root.classList.add('is-past');
      root.querySelector('[data-cd-note]').textContent = 'Race day has come: good luck to everyone on the mountain.';
      return;
    }
    const s = Math.floor(ms / 1000);
    f('d').textContent = String(Math.floor(s / 86400));
    f('h').textContent = pad(Math.floor((s % 86400) / 3600));
    f('m').textContent = pad(Math.floor((s % 3600) / 60));
    f('s').textContent = pad(s % 60);
    setTimeout(tick, 1000 - (Date.now() % 1000));
  }
  tick();
}

/* ---------- counters: decimals, units, counted once when seen ---------- */
export function initCounters(scope = document) {
  const els = [...scope.querySelectorAll('[data-num]')];
  const fmt = (el, v) => {
    if (el.dataset.plain != null) return String(Math.round(v));
    const dec = +(el.dataset.dec || 0);
    return v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  };
  const target = (el) => {
    const v = +el.dataset.num;
    const u = el.dataset.numUnit;
    if (!u || !isMetric()) return v;
    return u === 'mi' ? v * 1.609344 : v * 0.3048;
  };
  for (const el of els) {
    const u = el.dataset.numUnit;
    const label = el.parentElement?.querySelector('[data-num-label]');
    if (u && label) label.textContent = isMetric() ? (u === 'mi' ? 'km' : 'm') : u;
    if (u && isMetric()) el.dataset.dec = u === 'mi' ? '2' : '0';
    el.textContent = fmt(el, reduced() ? target(el) : 0);
  }
  if (reduced()) return;
  const io = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        const el = e.target;
        const to = target(el);
        const t0 = performance.now();
        const step = (now) => {
          const k = Math.min(1, (now - t0) / 1400);
          const ease = 1 - Math.pow(1 - k, 3);
          el.textContent = fmt(el, to * ease);
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    },
    { threshold: 0.4 },
  );
  els.forEach((el) => io.observe(el));
}

/* ---------- rails: card strips that scroll sideways, with buttons ---------- */
export function initRail(root) {
  const track = root.querySelector('[data-rail]');
  const prev = root.querySelector('[data-rail-prev]');
  const next = root.querySelector('[data-rail-next]');
  if (!track) return;
  const step = () => (track.querySelector(':scope > *')?.getBoundingClientRect().width || 280) + 16;
  const sync = () => {
    if (prev) prev.disabled = track.scrollLeft < 4;
    if (next) next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 4;
  };
  prev?.addEventListener('click', () => track.scrollBy({ left: -step() * 2, behavior: reduced() ? 'auto' : 'smooth' }));
  next?.addEventListener('click', () => track.scrollBy({ left: step() * 2, behavior: reduced() ? 'auto' : 'smooth' }));
  track.addEventListener('scroll', sync, { passive: true });
  new ResizeObserver(sync).observe(track);
  sync();
}

export function renderCorners(el, corners) {
  el.innerHTML = corners
    .map(
      ([name, note], i) => `<li class="pk-corner">
      <span class="pk-corner__n mono">${String(i + 1).padStart(2, '0')}</span>
      <h3 class="pk-corner__name">${esc(name)}</h3>
      <p class="pk-corner__note">${esc(note)}</p>
    </li>`,
    )
    .join('');
}

export function renderTimeline(el, items) {
  el.innerHTML = items
    .map((it) => {
      const cls = `pk-ts${it.tag === 'No race' ? ' pk-ts--gap' : ''}${it.tag === 'Next' ? ' pk-ts--next' : ''}${it.t === '7:57.148' ? ' pk-ts--record' : ''}`;
      return `<li class="${cls}${it.ph ? ' pk-ts--ph' : ''}">
        ${it.ph ? `<figure class="pk-ph pk-ts__ph" data-ph="${esc(it.ph)}"><figcaption class="pk-ph__credit mono" data-credit></figcaption></figure>` : ''}
        <p class="pk-ts__year mono">${it.y}${it.tag ? ` <span class="pk-ts__tag">${esc(it.tag)}</span>` : ''}</p>
        ${it.t ? `<p class="pk-ts__time">${esc(it.t)}</p>` : ''}
        ${it.who ? `<p class="pk-ts__who">${esc(it.who)}</p><p class="pk-ts__car mono">${esc(it.car || '')}</p>` : ''}
        ${it.note ? `<p class="pk-ts__note">${esc(it.note)}</p>` : ''}
      </li>`;
    })
    .join('');
}

export function renderKings(el, kings) {
  const max = Math.max(...kings.map((k) => k[1]));
  el.innerHTML = kings
    .map(
      ([name, n, years], i) => `<li class="pk-king" style="--w:${(n / max).toFixed(3)};--i:${i}">
      <span class="pk-king__pos mono">P${i + 1}</span>
      <span class="pk-king__name">${esc(name)}</span>
      <span class="pk-king__bar mono" aria-hidden="true">${'█'.repeat(n)}</span>
      <span class="pk-king__n mono">${n}<span class="sr-only"> titles</span></span>
      <span class="pk-king__yrs mono">${esc(years)}</span>
    </li>`,
    )
    .join('');
}

export function initHall(root, hall) {
  const chips = root.querySelector('[data-hall-chips]');
  const grid = root.querySelector('[data-hall-grid]');
  const count = root.querySelector('[data-hall-count]');
  const years = hall.map((c) => c.y);
  chips.innerHTML = ['all', ...years]
    .map((y) => `<button class="chip" type="button" data-y="${y}" aria-pressed="${y === 'all'}">${y === 'all' ? 'All classes' : y === 2027 ? 'Class of 2027' : y}</button>`)
    .join('');
  let n = 0;
  grid.innerHTML = hall
    .map((c) =>
      c.people
        .map((p) => {
          n++;
          return `<li class="pk-hof" data-y="${c.y}">
          <p class="pk-hof__class mono">${c.y === 2027 ? 'Class of 2027 · announced' : `Inducted ${c.y}`}</p>
          <h3 class="pk-hof__name">${esc(p.n)}</h3>
          ${p.l ? `<p class="pk-hof__life mono">${esc(p.l)}</p>` : ''}
          ${p.note ? `<p class="pk-hof__note">${esc(p.note)}</p>` : ''}
        </li>`;
        })
        .join(''),
    )
    .join('');
  const total = n;
  const apply = (y) => {
    let shown = 0;
    for (const li of grid.children) {
      const on = y === 'all' || li.dataset.y === y;
      li.hidden = !on;
      if (on) shown++;
    }
    for (const b of chips.children) b.setAttribute('aria-pressed', String(b.dataset.y === y));
    count.textContent = y === 'all' ? `${total} members and families, 1997–2027` : `${shown} in ${y === '2027' ? 'the class of 2027' : `the class of ${y}`}`;
  };
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('[data-y]');
    if (b) apply(b.dataset.y);
  });
  apply('all');
}

export function renderTracks(el, tracks) {
  el.innerHTML = tracks
    .map(
      (t, i) => `<li class="pk-track${t.photo ? ' pk-track--ph' : ''}">
      <figure class="pk-track__media${t.photo ? ' pk-ph' : ''}"${t.photo ? ` data-ph="${esc(t.photo)}"` : ''}>
        ${t.map ? `<canvas class="pk-track__map" data-map="${i}" role="img" aria-label="Outline of ${esc(t.name)}, north up"></canvas>` : ''}
        ${t.photo ? '<figcaption class="pk-ph__credit mono" data-credit></figcaption>' : '<figcaption class="pk-ph__credit mono">Outline © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></figcaption>'}
      </figure>
      <p class="pk-track__code mono">CO—${String(i + 1).padStart(2, '0')} · ${esc(t.where)}</p>
      <h3 class="pk-track__name">${esc(t.name)}</h3>
      <p class="pk-track__kind mono">${esc(t.kind)}</p>
      <p class="pk-track__note">${esc(t.note)}</p>
    </li>`,
    )
    .join('');
  for (const c of el.querySelectorAll('[data-map]')) drawTrackMap(c, tracks[+c.dataset.map].map);
}

/* A track outline in characters: north up, the start/finish line as a
   checkered mark, on a faint dot grid. Redrawn when its box changes size. */
export function drawTrackMap(canvas, ways) {
  const ctx = canvas.getContext('2d');
  const pts = ways.flat();
  const minX = Math.min(...pts.map((p) => p[0]));
  const maxX = Math.max(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1]));
  const maxY = Math.max(...pts.map((p) => p[1]));
  const draw = () => {
    const { width: W, height: H } = canvas.getBoundingClientRect();
    if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const fs = W < 200 ? 7 : 9;
    ctx.font = `${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
    ctx.textBaseline = 'top';
    const cw = ctx.measureText('MMMMMMMMMM').width / 10;
    const ch = Math.round(fs * 1.15);
    const cols = Math.floor(W / cw);
    const rows = Math.floor(H / ch);
    const s = Math.min(((cols - 3) * cw) / Math.max(1, maxX - minX), ((rows - 2) * ch) / Math.max(1, maxY - minY));
    const ox = (W - (maxX - minX) * s) / 2;
    const oy = (H - (maxY - minY) * s) / 2;
    const cx = (x) => (ox + (x - minX) * s) / cw;
    const cy = (y) => (oy + (maxY - y) * s) / ch;
    const grid = new Array(cols * rows).fill('');
    for (const w of ways) {
      for (let k = 1; k < w.length; k++) {
        const ax = cx(w[k - 1][0]);
        const ay = cy(w[k - 1][1]);
        const bx = cx(w[k][0]);
        const by = cy(w[k][1]);
        const dx = (bx - ax) * cw;
        const dy = (by - ay) * ch;
        const g = Math.abs(dx) > 2 * Math.abs(dy) ? '─' : Math.abs(dy) > 2 * Math.abs(dx) ? '│' : dx * dy > 0 ? '╲' : '╱';
        const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2) || 1;
        for (let t = 0; t <= n; t++) {
          const x = Math.floor(ax + ((bx - ax) * t) / n);
          const y = Math.floor(ay + ((by - ay) * t) / n);
          if (x >= 0 && y >= 0 && x < cols && y < rows) grid[y * cols + x] = g;
        }
      }
    }
    const cs = getComputedStyle(canvas);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = cs.getPropertyValue('--pk-dim').trim() || 'rgba(255,255,255,0.18)';
    for (let y = 1; y < rows; y += 2) for (let x = 1; x < cols; x += 3) if (!grid[y * cols + x]) ctx.fillText('·', x * cw, y * ch);
    ctx.fillStyle = cs.color;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const g = grid[y * cols + x];
        if (g) ctx.fillText(g, x * cw, y * ch);
      }
    }
    // the start of the first way: a checkered flag
    const sx = Math.floor(cx(ways[0][0][0]));
    const sy = Math.floor(cy(ways[0][0][1]));
    ctx.fillStyle = cs.getPropertyValue('--pk-orange').trim() || '#ff5a1f';
    ctx.fillText('▚', sx * cw, sy * ch);
  };
  new ResizeObserver(draw).observe(canvas);
  document.fonts?.load(`9px "JetBrains Mono"`).then(draw);
  draw();
}

export function renderEvents(el, events) {
  el.innerHTML = events
    .map((e) => `<li><span class="mono">${esc(e.when)}</span><strong>${esc(e.name)}</strong><span>${esc(e.note)}</span></li>`)
    .join('');
}

/* ---------- the video: nothing from YouTube until you press play ---------- */
export function initVideo(root, video) {
  const btn = root.querySelector('[data-play]');
  const frame = root.querySelector('[data-frame]');
  btn?.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.id)}?autoplay=1&rel=0&modestbranding=1`;
    f.title = `${video.title} (YouTube)`;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.allowFullscreen = true;
    frame.replaceChildren(f);
    root.classList.add('is-playing');
    f.focus();
  });
}
