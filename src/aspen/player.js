/* The record player: a bar along the bottom of the page that plays an
   album's 30-second previews in order. ASCII progress bar (a keyboard
   slider), an ASCII spectrum from the WebAudio analyser, a tiny ASCII cover,
   and the system media keys (Media Session). The page's ambient soundscape
   steps aside while a record plays. */

import { PhotoAscii } from '../ascii/photo.js';
import { bus, declare } from '../modules/mixer.js';
import { art } from './catalog.js';

const CELLS = 26;
const BARS = '▁▂▃▄▅▆▇█';
const EQ_N = 16;
const EQ_IDLE = '▁'.repeat(EQ_N);

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * @param {{ sound?: object, place?: string, announce?: (msg: string) => void }} o
 */
export function createPlayer(o = {}) {
  const bar = document.getElementById('player');
  const $ = (id) => document.getElementById(id);
  const track = $('playerTrack');
  const artist = $('playerArtist');
  const playBtn = $('playerPlay');
  const seek = $('playerSeek');
  const time = $('playerTime');
  const eq = $('playerEq');
  const thumb = $('playerArt');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const audio = new Audio();
  audio.crossOrigin = 'anonymous'; // Apple sends CORS headers, so the analyser can read it
  audio.preload = 'auto';

  let q = null; // { album, songs (with previews), map: index in album songs → queue index, i }
  let ctx = null;
  let analyser = null;
  let bins = null;
  let raf = 0;
  let lastEq = 0;
  let thumbArt = null;

  declare('music'); // a "Music" slider in the site's sound mixer

  function wireAnalyser() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = ctx.createMediaElementSource(audio);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.7;
      bins = new Uint8Array(analyser.frequencyBinCount);
      src.connect(analyser);
      // the spectrum reads the record as pressed; the Music and All sound sliders set how loud it plays
      analyser.connect(bus(ctx, 'music', bus(ctx, 'master', ctx.destination)));
    } catch {
      analyser = null; // plays fine without the spectrum
    }
  }

  const playing = () => !audio.paused && !audio.ended;

  function emit() {
    const cur = current();
    document.dispatchEvent(new CustomEvent('ewf:player', { detail: cur }));
    o.onChange?.(cur);
  }

  /** { album, songIndex (index in the album's song list), playing } or null. */
  function current() {
    if (!q) return null;
    return { album: q.album, songIndex: q.songs[q.i].at, playing: playing() };
  }

  function show() {
    if (!bar.hidden) return;
    bar.hidden = false;
    document.documentElement.classList.add('has-player');
  }

  function drawBar() {
    const d = audio.duration && Number.isFinite(audio.duration) ? audio.duration : 30;
    const t = Math.min(d, audio.currentTime || 0);
    const k = Math.round((t / d) * CELLS);
    const text = `[${'='.repeat(Math.max(0, k - 1))}${k > 0 ? '>' : ''}${'·'.repeat(CELLS - Math.max(k, 0))}]`;
    seek.textContent = text;
    seek.setAttribute('aria-valuemax', String(Math.round(d)));
    seek.setAttribute('aria-valuenow', String(Math.round(t)));
    seek.setAttribute('aria-valuetext', `${mmss(t)} of ${mmss(d)}`);
    time.textContent = `${mmss(t)} / ${mmss(d)}`;
  }

  function drawEq(now) {
    raf = requestAnimationFrame(drawEq);
    if (now - lastEq < 50) return; // ~20 fps is plenty for text
    lastEq = now;
    if (!analyser || !playing()) {
      eq.textContent = EQ_IDLE;
      return;
    }
    analyser.getByteFrequencyData(bins);
    let s = '';
    for (let i = 0; i < EQ_N; i++) {
      const v = bins[Math.min(bins.length - 1, Math.round(i * 1.6))] / 255;
      s += BARS[Math.min(BARS.length - 1, Math.floor(v * BARS.length))];
    }
    eq.textContent = s;
  }

  function syncButton() {
    const on = playing();
    playBtn.textContent = on ? '⏸︎' : '▶︎';
    playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
    if (reduced) eq.textContent = on ? '▃▅▂▆▃▄▂▅▃▆▂▄▃▅▂▃' : EQ_IDLE;
    else if (on && !raf) raf = requestAnimationFrame(drawEq);
    else if (!on && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      eq.textContent = EQ_IDLE;
    }
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
  }

  function setThumb(album) {
    thumbArt?.destroy();
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = art(album, 100);
    thumbArt = new PhotoAscii(thumb, img, {});
  }

  function media(song) {
    if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.name,
      artist: song.artist || q.album.artist,
      album: q.album.title,
      artwork: [{ src: art(q.album, 600), sizes: '600x600', type: 'image/jpeg' }],
    });
  }

  function load(i, autoplay = true) {
    q.i = i;
    const s = q.songs[i];
    audio.src = s.preview;
    track.textContent = `${String(s.n).padStart(2, '0')} · ${s.name}`;
    artist.textContent = `${s.artist || q.album.artist} — ${q.album.title}`;
    media(s);
    drawBar();
    if (autoplay) {
      wireAnalyser();
      ctx?.resume?.();
      audio.play().catch(() => syncButton());
    }
    o.announce?.(`Playing a preview: ${s.name}, ${s.artist || q.album.artist}.`);
    emit();
  }

  /** Play an album's previews from one of its songs (index in the album's list). */
  function play(album, songs, index = 0) {
    const list = songs.map((s, at) => ({ ...s, at })).filter((s) => s.preview);
    if (!list.length) return;
    const start = Math.max(0, list.findIndex((s) => s.at >= index));
    const same = q && String(q.album.id) === String(album.id);
    q = { album, songs: list, i: start };
    if (!same) setThumb(album);
    show();
    load(start);
  }

  function toggle() {
    if (!q) return;
    if (playing()) audio.pause();
    else {
      wireAnalyser();
      ctx?.resume?.();
      if (audio.ended) audio.currentTime = 0;
      audio.play().catch(() => {});
    }
  }

  function next() {
    if (!q) return;
    if (q.i < q.songs.length - 1) load(q.i + 1);
    else {
      audio.pause();
      audio.currentTime = 0;
    }
  }

  function prev() {
    if (!q) return;
    if (audio.currentTime > 3 || q.i === 0) audio.currentTime = 0;
    else load(q.i - 1);
  }

  function stop() {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    q = null;
    thumbArt?.destroy();
    thumbArt = null;
    bar.hidden = true;
    document.documentElement.classList.remove('has-player');
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
    emit();
  }

  /* ---------- the ambient soundscape steps aside ---------- */
  audio.addEventListener('play', () => {
    o.sound?.setPlace?.(null);
    syncButton();
    emit();
  });
  audio.addEventListener('pause', () => {
    o.sound?.setPlace?.(o.place || null);
    syncButton();
    emit();
  });
  audio.addEventListener('timeupdate', drawBar);
  audio.addEventListener('loadedmetadata', drawBar);
  audio.addEventListener('ended', () => {
    if (q && q.i < q.songs.length - 1) load(q.i + 1);
    else {
      syncButton();
      emit();
    }
  });
  audio.addEventListener('error', () => {
    if (!q) return;
    o.announce?.('That preview did not load.');
    syncButton();
  });

  /* ---------- controls ---------- */
  playBtn.addEventListener('click', toggle);
  $('playerNext').addEventListener('click', next);
  $('playerPrev').addEventListener('click', prev);
  $('playerClose').addEventListener('click', () => {
    stop();
    document.getElementById('nowPlaying')?.focus();
  });

  // seek: the same keys as the elevation scrubber on the main site
  const seekTo = (t) => {
    const d = audio.duration && Number.isFinite(audio.duration) ? audio.duration : 30;
    audio.currentTime = Math.max(0, Math.min(d - 0.05, t));
    drawBar();
  };
  seek.addEventListener('keydown', (e) => {
    const d = audio.duration || 30;
    const step = e.shiftKey ? 5 : 1;
    const t = audio.currentTime;
    const to = {
      ArrowRight: t + step,
      ArrowUp: t + step,
      ArrowLeft: t - step,
      ArrowDown: t - step,
      PageUp: t + 5,
      PageDown: t - 5,
      Home: 0,
      End: d - 0.5,
    }[e.key];
    if (to == null) return;
    e.preventDefault();
    seekTo(to);
  });
  const fromPointer = (e) => {
    const r = seek.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    seekTo(f * (audio.duration || 30));
  };
  seek.addEventListener('pointerdown', (e) => {
    seek.setPointerCapture(e.pointerId);
    fromPointer(e);
    const move = (ev) => fromPointer(ev);
    const up = () => {
      seek.removeEventListener('pointermove', move);
      seek.removeEventListener('pointerup', up);
      seek.removeEventListener('pointercancel', up);
    };
    seek.addEventListener('pointermove', move);
    seek.addEventListener('pointerup', up);
    seek.addEventListener('pointercancel', up);
  });

  if ('mediaSession' in navigator) {
    const ms = navigator.mediaSession;
    const set = (a, fn) => {
      try {
        ms.setActionHandler(a, fn);
      } catch {
        /* action not supported */
      }
    };
    set('play', toggle);
    set('pause', toggle);
    set('nexttrack', next);
    set('previoustrack', prev);
    set('seekto', (d) => seekTo(d.seekTime));
  }

  eq.textContent = EQ_IDLE;

  return {
    play,
    toggle,
    next,
    prev,
    stop,
    current,
    get visible() {
      return !bar.hidden;
    },
    focus() {
      playBtn.focus();
    },
  };
}
