/* An open record: its cover face (ASCII, or the photo), the vinyl that slides
   out while it plays, and the album panel under the crate: release line, our
   note, the songs (30-second previews) and the Apple Music link. */

import { esc, safeUrl } from '../modules/util.js';
import { PhotoAscii } from '../ascii/photo.js';
import { art, tracks } from './catalog.js';

let faceMode = 'ascii'; // remembered while the page is open

const mmss = (ms) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function releaseLine(a) {
  const parts = [];
  // a full date only when it is the original one (Apple's 1 January means "some time that year")
  if (a.date && a.date.length === 10 && Number(a.date.slice(0, 4)) === a.year && !a.date.endsWith('-01-01')) {
    const d = new Date(`${a.date}T12:00:00Z`);
    parts.push(`Released ${d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}`);
  } else if (a.year) parts.push(`Released ${a.year}`);
  if (a.label) parts.push(a.label);
  if (a.count) parts.push(`${a.count} tracks`);
  if (a.genre) parts.push(a.genre);
  return parts.join(' · ');
}

function kicker(a) {
  const decade = /^\d{4}s$/.test(a.group || '') ? a.group : '';
  if (a.origin) return `/ ${[decade, a.origin].filter(Boolean).join(' · ')}`;
  if (a.group) return `/ ${a.group}`;
  return a.cc && a.cc !== 'us' ? `/ Apple Music · ${a.cc.toUpperCase()} chart` : '/ from Apple Music';
}

/* ---------- the vinyl: drawn once in characters, turned with CSS ---------- */

function drawDisc(canvas, rgb) {
  const size = canvas.clientWidth || 260;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = Math.round(size * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const R = size / 2;
  g.fillStyle = '#121110';
  g.beginPath();
  g.arc(R, R, R, 0, Math.PI * 2);
  g.fill();
  const fs = Math.max(6, Math.round(size / 40));
  g.font = `${fs}px "JetBrains Mono", ui-monospace, Consolas, monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const cw = fs * 0.62;
  const ch = fs * 1.1;
  const label = rgb ? `rgb(${rgb.join(' ')})` : '#c8553d';
  const GROOVE = ' .:·:.';
  for (let y = ch / 2; y < size; y += ch) {
    for (let x = cw / 2; x < size; x += cw) {
      const dx = x - R;
      const dy = y - R;
      const r = Math.hypot(dx, dy) / R;
      if (r > 0.98 || r < 0.05) continue;
      if (r < 0.34) {
        g.fillStyle = label;
        g.fillRect(x - cw / 2, y - ch / 2, cw + 0.5, ch + 0.5);
        if (r > 0.3) {
          g.fillStyle = 'rgba(0,0,0,.35)';
          g.fillText('·', x, y);
        }
        continue;
      }
      // a band of light catches the grooves, like a lamp over the turntable
      const ang = Math.atan2(dy, dx);
      const shine = Math.max(0, Math.cos((ang + Math.PI / 4) * 2)) ** 6;
      const grey = Math.round(70 + shine * 150);
      g.fillStyle = `rgb(${grey} ${grey} ${grey})`;
      g.fillText(GROOVE[Math.floor(r * 46) % GROOVE.length], x, y);
    }
  }
  g.fillStyle = '#121110';
  g.beginPath();
  g.arc(R, R, size * 0.018, 0, Math.PI * 2);
  g.fill();
}

/**
 * @param {object} a  album
 * @param {{li: HTMLElement, face: HTMLElement, detail: HTMLElement, flipMs: number, close: () => void}} ctx
 * @param {{player: object, kind: 'curated'|'feed'|'search'|'mine', inCrate?: (a) => boolean,
 *          onAdd?: (a, panel) => void, onRemove?: (a) => void, onShow?: (a) => void}} o
 */
export function openAlbum(a, ctx, o) {
  const { li, face, detail } = ctx;
  const { player } = o;
  let alive = true;
  let ascii = null;
  let songs = null;
  const headId = `${detail.id}-t`;

  /* ---------- the face ---------- */
  face.innerHTML = `
    <canvas class="lp__ascii"></canvas>
    <canvas class="lp__photo"></canvas>
    <span class="lp__wait mono">${esc(a.title)}</span>`;
  face.dataset.mode = faceMode;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  const mountFace = () => {
    if (!alive) return;
    ascii = new PhotoAscii(face.querySelector('.lp__ascii'), img, {
      photoCanvas: face.querySelector('.lp__photo'),
      onTaint: () => setFace('photo'),
    });
    img.decode?.().then(
      () => alive && face.classList.add('is-ready'),
      () => alive && face.classList.add('is-ready'),
    );
  };
  img.src = art(a, 600);
  // measure the canvases once the record has turned to face us
  const faceTimer = setTimeout(mountFace, ctx.flipMs);

  const disc = li.querySelector('.lp__disc');
  disc.innerHTML = '<canvas></canvas>';
  requestAnimationFrame(() => alive && drawDisc(disc.querySelector('canvas'), a.rgb));

  function setFace(mode) {
    faceMode = mode;
    face.dataset.mode = mode;
    detail.querySelectorAll('[data-face]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.face === mode)));
  }

  /* ---------- the panel ---------- */
  const actionFor = () => {
    if (o.kind === 'search') {
      return o.inCrate?.(a)
        ? '<button class="pill pill--sm" type="button" data-act="show">In your crate ✓ · show</button>'
        : '<button class="pill pill--sm" type="button" data-act="add">+ Add to my crate</button>';
    }
    if (o.kind === 'mine') return '<button class="pill pill--sm" type="button" data-act="remove">Remove from my crate</button>';
    return '';
  };

  detail.setAttribute('aria-labelledby', headId);
  detail.innerHTML = `
    <div class="ad">
      <div class="ad__head">
        <p class="kicker ad__kicker">${esc(kicker(a))}</p>
        <h4 class="ad__title" id="${headId}">${esc(a.title)}</h4>
        <p class="ad__artist">${esc(a.artist)}</p>
        <p class="mono ad__release" data-release>${esc(releaseLine(a))}</p>
        ${a.blurb ? `<p class="ad__blurb">${esc(a.blurb)}</p>` : ''}
        <div class="ad__actions">
          <button class="pill pill--dark ad__play" type="button" data-act="play" disabled><span aria-hidden="true">▶</span> Play previews</button>
          <div class="ad__face" role="group" aria-label="Cover">
            <button class="pill pill--sm" type="button" data-face="ascii" aria-pressed="${faceMode === 'ascii'}">ASCII</button>
            <button class="pill pill--sm" type="button" data-face="photo" aria-pressed="${faceMode === 'photo'}">Photo</button>
          </div>
          ${a.url ? `<a class="pill pill--sm" href="${safeUrl(a.url)}" target="_blank" rel="noopener noreferrer">Full album on Apple Music <span aria-hidden="true">↗</span></a>` : ''}
          <span data-slot="crate">${actionFor()}</span>
          <button class="pill pill--sm" type="button" data-act="close">Close <span aria-hidden="true">✕</span></button>
        </div>
        <p class="mono ad__msg" data-msg role="status"></p>
      </div>
      <div class="ad__songs">
        <p class="kicker">/ songs · 30-second previews</p>
        <div data-tracks><p class="mono ew-muted"><span class="ew-spin" aria-hidden="true">|</span> reading the sleeve…</p></div>
      </div>
    </div>`;

  const playBtn = detail.querySelector('[data-act="play"]');
  const box = detail.querySelector('[data-tracks]');

  function renderTracks() {
    const discs = Math.max(...songs.map((s) => s.disc));
    let lastDisc = 0;
    const rows = songs
      .map((s, i) => {
        const head = discs > 1 && s.disc !== lastDisc ? `<li class="track__disc mono" aria-hidden="true">Disc ${s.disc}</li>` : '';
        lastDisc = s.disc;
        const say = `${s.n}. ${s.name}${s.artist && s.artist !== a.artist ? `, ${s.artist}` : ''}, ${mmss(s.ms)}`;
        return `${head}<li><button class="track" type="button" data-i="${i}" ${s.preview ? '' : 'disabled'}
            aria-label="${esc(s.preview ? `Play preview: ${say}` : `${say}. No preview`)}">
          <span class="mono track__n" aria-hidden="true">${String(s.n).padStart(2, '0')}</span>
          <span class="track__name">${esc(s.name)}${s.artist && s.artist !== a.artist ? ` <span class="track__feat">· ${esc(s.artist)}</span>` : ''}</span>
          <span class="mono track__len" aria-hidden="true">${mmss(s.ms)}</span>
          <span class="mono track__pv" aria-hidden="true">${s.preview ? '30 s' : '—'}</span>
        </button></li>`;
      })
      .join('');
    box.innerHTML = `<ol class="ad__tracks">${rows}</ol>`;
    playBtn.disabled = !songs.some((s) => s.preview);
    sync();
  }

  async function load() {
    box.innerHTML = '<p class="mono ew-muted"><span class="ew-spin" aria-hidden="true">|</span> reading the sleeve…</p>';
    try {
      const r = await tracks(a);
      if (!alive) return;
      if (r.album) {
        // fill what a chart or search record didn't carry
        for (const k of ['label', 'genre', 'count', 'url', 'date']) if (!a[k] && r.album[k]) a[k] = r.album[k];
        detail.querySelector('[data-release]').textContent = releaseLine(a);
      }
      songs = r.songs;
      if (!songs.length) {
        box.innerHTML = '<p class="mono ew-muted">Apple has no songs listed for this record here.</p>';
        return;
      }
      renderTracks();
    } catch (err) {
      if (!alive) return;
      box.innerHTML = `<p class="mono ew-muted">${esc(err.message || 'The songs did not load.')}</p><button class="pill pill--sm" type="button" data-act="retry">Retry ↻</button>`;
    }
  }
  load();

  /* ---------- playing state ---------- */
  function sync() {
    const cur = player.current();
    const mine = cur && String(cur.album.id) === String(a.id);
    li.classList.toggle('is-playing', !!(mine && cur.playing));
    playBtn.innerHTML = mine && cur.playing ? '<span aria-hidden="true">‖</span> Pause' : '<span aria-hidden="true">▶</span> Play previews';
    detail.querySelectorAll('.track').forEach((b) => {
      const on = mine && Number(b.dataset.i) === cur.songIndex;
      b.toggleAttribute('aria-current', on);
      b.classList.toggle('is-on', on && cur.playing);
    });
  }
  const onPlayer = () => alive && sync();
  document.addEventListener('ewf:player', onPlayer);

  detail.addEventListener('click', onClick);
  function onClick(e) {
    const t = e.target.closest('[data-act], [data-face], .track');
    if (!t) return;
    if (t.matches('.track')) {
      player.play(a, songs, Number(t.dataset.i));
      return;
    }
    if (t.dataset.face) {
      setFace(t.dataset.face);
      return;
    }
    const act = t.dataset.act;
    if (act === 'close') ctx.close();
    else if (act === 'retry') load();
    else if (act === 'play') {
      const cur = player.current();
      if (cur && String(cur.album.id) === String(a.id)) player.toggle();
      else if (songs) player.play(a, songs, Math.max(0, songs.findIndex((s) => s.preview)));
    } else if (act === 'add') o.onAdd?.(a, panelApi);
    else if (act === 'show') o.onShow?.(a);
    else if (act === 'remove') o.onRemove?.(a);
  }

  const panelApi = {
    /** Re-draw the add/remove button and say something in the panel. */
    refresh(msg = '') {
      const slot = detail.querySelector('[data-slot="crate"]');
      if (slot) slot.innerHTML = actionFor();
      detail.querySelector('[data-msg]').textContent = msg;
      slot?.querySelector('button')?.focus();
    },
    say(msg) {
      detail.querySelector('[data-msg]').textContent = msg;
    },
  };

  return {
    panel: panelApi,
    destroy() {
      alive = false;
      clearTimeout(faceTimer);
      ascii?.destroy();
      document.removeEventListener('ewf:player', onPlayer);
      detail.removeEventListener('click', onClick);
      li.classList.remove('is-playing');
      setTimeout(() => {
        if (!li.classList.contains('is-open')) disc.innerHTML = '';
      }, ctx.flipMs);
    },
  };
}
