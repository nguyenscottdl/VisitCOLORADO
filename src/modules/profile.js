/* Elevation profile panel: an ASCII chart of the route's height, its numbers,
   and a scrubber that moves a marker along the route in the 3D view. */

import { esc } from './util.js';
import { routeLines, project } from './routes.js';
import { routeProfile, eleOn, fmtHours } from './elevation.js';
import { elev, isMetric } from './units.js';

const FT = 3.28084;

/** Short distance from metres, in the page's units. */
export function dist(m) {
  const v = isMetric() ? m / 1000 : m / 1609.344;
  return `${v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1)} ${isMetric() ? 'km' : 'mi'}`;
}
const height = (metres) => elev(metres * FT);

const isDrive = (t) => /drive|byway/i.test(t.type || '');
// a road or a boat crossing, not a footpath
const notOnFoot = (name) => /highway|road|\b(US|CO) \d|boat/i.test(name || '');

/**
 * @param {HTMLElement} el panel to fill
 * @param {object} t tours.json entry
 * @param {{onScrub?: (at: {line: number, p: number}) => void}} [o]
 */
export function mountProfile(el, t, o = {}) {
  el.innerHTML = `<p class="profile__status mono" role="status">Reading terrain along the route…</p>`;
  let data = null;
  let lineAt = 0; // position in data.lines
  let pos = 0; // 0..1 along the current line
  let ticks = []; // waypoints on the current line: { name, p }
  let wps = []; // all waypoints, projected: { name, line, p }
  let destroyed = false;
  let chart = null;

  const line = () => data.lines[lineAt];

  function render() {
    const lines = data.lines;
    const drive = isDrive(t);
    el.innerHTML = `
      ${
        lines.length > 1
          ? `<div class="profile__lines" role="group" aria-label="Section">${lines
              .map(
                (l, i) =>
                  `<button class="pill pill--sm" type="button" data-line="${i}" aria-pressed="${i === lineAt}">${esc(l.name || `Section ${i + 1}`)}</button>`,
              )
              .join('')}</div>`
          : ''
      }
      <dl class="profile__stats mono"></dl>
      <div class="profile__chart">
        <canvas aria-hidden="true"></canvas>
        <span class="profile__cursor" aria-hidden="true"><b></b></span>
        <div class="profile__scrub" role="slider" tabindex="0" aria-label="Position along ${esc(line().name || t.title)}"
             aria-valuemin="0" aria-valuemax="100" data-cursor="Scrub"></div>
      </div>
      <p class="profile__read mono" aria-hidden="true"></p>
      <p class="profile__note mono">Our own figures from open terrain data (USGS 3DEP, SRTM; ~30 m grid) along the OpenStreetMap line${
        drive ? '' : '; times use Tobler’s hiking function, moving time only, no breaks'
      }. For planning, not a survey.</p>`;
    chart = el.querySelector('.profile__chart');
    stats();
    placeTicks();
    draw();
    scrubTo(pos, false);
  }

  function stats() {
    const l = line();
    // walking times only for walking lines: not a road or a boat crossing
    const drive = isDrive(t) || notOnFoot(l.name);
    const rows = [
      ['Length', `${dist(l.length)}${l.loop ? ' loop' : ' one way'}`],
      ['Climb', height(l.gain)],
      ['Descent', height(l.loss)],
      ['Lowest', height(l.min)],
      ['Highest', height(l.max)],
    ];
    if (!drive) {
      if (l.loop) rows.push(['Moving time', `≈ ${fmtHours(l.hoursOut)}`]);
      else rows.push(['Out', `≈ ${fmtHours(l.hoursOut)}`], ['Back', `≈ ${fmtHours(l.hoursBack)}`]);
    }
    el.querySelector('.profile__stats').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
  }

  function placeTicks() {
    const idx = line().index;
    ticks = wps.filter((w) => w.line === idx).sort((a, b) => a.p - b.p);
  }

  /* ---- the chart: one glyph per column on the surface, dotted fill below ---- */
  function draw() {
    const c = chart?.querySelector('canvas');
    if (!c) return;
    const W = chart.clientWidth;
    const H = chart.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const ctx = c.getContext('2d');
    const cs = getComputedStyle(el);
    const ink = cs.getPropertyValue('--ink').trim() || '#13201a';
    const soft = cs.getPropertyValue('--graphite').trim() || '#5a685f';
    const accent = cs.getPropertyValue('--accent').trim() || '#1e4d33';
    const fs = (W < 480 ? 10 : 11) * dpr;
    ctx.font = `${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
    ctx.textBaseline = 'middle';
    const cw = ctx.measureText('M').width;
    const ch = fs * 1.25;

    const l = line();
    const lo = l.min - (l.max - l.min) * 0.06;
    const hi = l.max + (l.max - l.min) * 0.1 + 1;
    const labelW = Math.ceil(ctx.measureText('14,440 ft').width + cw);
    const x0 = labelW;
    const cols = Math.max(8, Math.floor((c.width - x0) / cw));
    const rows = Math.max(4, Math.floor((c.height - ch * 1.6) / ch));
    const top = ch * 0.3;
    const rowY = (r) => top + (rows - 1 - r) * ch + ch / 2; // r = 0 is the bottom row
    chart.style.setProperty('--plot-l', `${x0 / dpr}px`);
    chart.style.setProperty('--plot-w', `${(cols * cw) / dpr}px`);

    // y grid + labels: low, middle, high
    ctx.textAlign = 'right';
    for (const f of [0, 0.5, 1]) {
      const r = Math.round(f * (rows - 1));
      const e = lo + (r / (rows - 1)) * (hi - lo);
      ctx.fillStyle = soft;
      ctx.fillText(height(e), x0 - cw * 0.6, rowY(r));
      ctx.globalAlpha = 0.35;
      for (let k = 0; k < cols; k += 2) ctx.fillText('·', x0 + k * cw + cw * 0.75, rowY(r));
      ctx.globalAlpha = 1;
    }

    // surface, the classic way: '_' on the flats, '/' where the next column is
    // higher, '\' where the last one was (stacked for steep steps)
    const clampR = (r) => Math.max(0, Math.min(rows - 1, Math.round(r)));
    const ri = Array.from({ length: cols }, (_, k) => clampR(((eleOn(l, (k + 0.5) / cols) - lo) / (hi - lo)) * (rows - 1)));
    ctx.textAlign = 'center';
    for (let k = 0; k < cols; k++) {
      const r = ri[k];
      const up = k < cols - 1 ? ri[k + 1] - r : 0;
      const down = k > 0 ? ri[k - 1] - r : 0;
      const x = x0 + k * cw + cw / 2;
      // fill: ':' just under the surface, a sparse '.' further down
      ctx.fillStyle = accent;
      for (let rr = 0; rr < r; rr++) {
        const near = r - rr <= 2;
        if (!near && (k + rr) % 2) continue;
        ctx.globalAlpha = near ? 0.6 : 0.35;
        ctx.fillText(near ? ':' : '.', x, rowY(rr));
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = ink;
      if (up > 0 && down > 0) ctx.fillText('v', x, rowY(r));
      else if (up > 0) for (let s = 0; s < up; s++) ctx.fillText('/', x, rowY(r + s));
      else if (down > 0) for (let s = 0; s < down; s++) ctx.fillText('\\', x, rowY(r + s));
      else ctx.fillText('_', x, rowY(r));
    }

    // waypoints: '+' over the surface
    ctx.fillStyle = accent;
    for (const w of ticks) {
      const k = Math.max(0, Math.min(cols - 1, Math.floor(w.p * cols)));
      ctx.fillText('+', x0 + k * cw + cw / 2, rowY(Math.min(rows - 1, ri[k] + 1)));
    }

    // x labels: start, middle, end
    ctx.fillStyle = soft;
    const yx = rowY(0) + ch * 1.15;
    ctx.textAlign = 'left';
    ctx.fillText(dist(0), x0, yx);
    ctx.textAlign = 'center';
    ctx.fillText(dist(l.length / 2), x0 + (cols * cw) / 2, yx);
    ctx.textAlign = 'right';
    ctx.fillText(dist(l.length), x0 + cols * cw, yx);
  }

  /* ---- scrubbing ---- */
  function readout() {
    const l = line();
    const e = eleOn(l, pos);
    const m = pos * l.length;
    const next = ticks.find((w) => w.p > pos + 0.004);
    const here = ticks.find((w) => Math.abs(w.p - pos) <= 0.012);
    const where = here ? ` · at ${here.name}` : next ? ` · next: ${next.name}` : '';
    return `${dist(m)} · ${height(e)}${where}`;
  }

  let touched = false; // a marker is out there (scrubbed, or set from the 3D view or the trail)
  function scrubTo(p, notify = true) {
    pos = Math.max(0, Math.min(1, p));
    if (notify) touched = true;
    if (!chart) return;
    chart.style.setProperty('--at', String(pos));
    const s = chart.querySelector('.profile__scrub');
    const text = readout();
    s.setAttribute('aria-valuenow', String(Math.round(pos * 100)));
    s.setAttribute('aria-valuetext', text);
    const read = el.querySelector('.profile__read');
    if (read) read.textContent = text;
    if (notify) o.onScrub?.({ line: line().index, p: pos, label: text.split(' · ').slice(0, 2).join(' · ') });
    return text;
  }

  function fromPointer(e) {
    const r = chart.getBoundingClientRect();
    const l = parseFloat(chart.style.getPropertyValue('--plot-l')) || 0;
    const w = parseFloat(chart.style.getPropertyValue('--plot-w')) || r.width;
    scrubTo((e.clientX - r.left - l) / w);
  }

  let dragging = false;
  el.addEventListener('pointerdown', (e) => {
    const s = e.target.closest('.profile__scrub');
    if (!s) return;
    dragging = true;
    s.setPointerCapture?.(e.pointerId);
    fromPointer(e);
  });
  el.addEventListener('pointermove', (e) => {
    if (!e.target.closest('.profile__scrub')) return;
    if (dragging || e.pointerType === 'mouse') fromPointer(e);
  });
  const stop = () => (dragging = false);
  el.addEventListener('pointerup', stop);
  el.addEventListener('pointercancel', stop);
  el.addEventListener('keydown', (e) => {
    if (!e.target.closest('.profile__scrub')) return;
    const big = e.shiftKey ? 0.1 : 0.01;
    const step = { ArrowRight: big, ArrowUp: big, ArrowLeft: -big, ArrowDown: -big, PageUp: 0.1, PageDown: -0.1 }[e.key];
    if (step != null) scrubTo(pos + step);
    else if (e.key === 'Home') scrubTo(0);
    else if (e.key === 'End') scrubTo(1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-line]');
    if (!b) return;
    lineAt = Number(b.dataset.line);
    pos = 0;
    render();
    scrubTo(0);
  });

  const ro = new ResizeObserver(() => draw());
  ro.observe(el);
  const redraw = () => {
    if (!data) return;
    stats();
    draw();
    scrubTo(pos, touched); // a shown marker relabels in the new units
  };
  document.addEventListener('rm:theme', redraw);
  document.addEventListener('rm:season', redraw);
  document.addEventListener('rm:unit', redraw);

  function load() {
    Promise.all([routeProfile(t.id), routeLines(t.id)]).then(([prof, r]) => {
      if (destroyed) return;
      if (!prof) {
        el.innerHTML = `<p class="profile__status mono" role="status">Terrain data is unavailable right now. <button class="pill" type="button" data-retry>Try again</button></p>`;
        el.querySelector('[data-retry]').addEventListener('click', () => {
          el.innerHTML = `<p class="profile__status mono" role="status">Reading terrain along the route…</p>`;
          load();
        });
        return;
      }
      data = prof;
      // a hike opens on its footpath (Barr Trail, not the highway; the canyon, not the boat)
      if (!isDrive(t)) lineAt = Math.max(0, data.lines.findIndex((l) => !notOnFoot(l.name)));
      wps = (t.waypoints || [])
        .map((w) => ({ name: w.name, ...project(r.lines, w.lat, w.lon) }))
        .filter((w) => w.line != null && w.dist < 600);
      render();
    });
  }
  load();

  return {
    /** Move the scrubber to a point picked elsewhere (no echo back); returns its short label. */
    set(lineIndex, p) {
      if (!data) return '';
      const i = data.lines.findIndex((l) => l.index === lineIndex);
      if (i < 0) return '';
      if (i !== lineAt) {
        lineAt = i;
        render();
      }
      touched = true;
      return scrubTo(p, false)?.split(' · ').slice(0, 2).join(' · ') || '';
    },
    /** Current marker, for the 3D view when it arrives after the panel. */
    get at() {
      return data ? { line: line().index, p: pos } : null;
    },
    /** Elevation in metres at a line index and share, for the GPX export. */
    eleAt(lineIndex, p) {
      const l = data?.lines.find((x) => x.index === lineIndex);
      return l ? eleOn(l, p) : null;
    },
    destroy() {
      destroyed = true;
      ro.disconnect();
      document.removeEventListener('rm:theme', redraw);
      document.removeEventListener('rm:season', redraw);
      document.removeEventListener('rm:unit', redraw);
    },
  };
}
