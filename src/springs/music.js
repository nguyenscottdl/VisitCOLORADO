/* Colorado Springs — music player (Assets/Music/playlist.json, or a directory
   listing as a fallback). Ported from the page's original inline script; the
   player now opens from the nav, under the other round buttons. */

const MUSIC_DIR = 'Assets/Music/';
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|m4a|flac|aac)$/i;
const PLAY = '▶︎';
const PAUSE = '⏸︎';

function displayTrackName(name) {
  return decodeURIComponent(name).replace(AUDIO_EXT_RE, '');
}

async function loadMusicTracks() {
  if (window.location.protocol === 'file:') {
    return { tracks: [], error: "This page is open as a local file (file://) — browsers block scripts from fetching other local files. Serve this folder through a web server (e.g. `npx serve` or `python -m http.server`) and open it via http://localhost instead." };
  }

  try {
    const res = await fetch(MUSIC_DIR + 'playlist.json');
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list) && list.length) {
        return { tracks: list.map((name) => ({ name, url: MUSIC_DIR + name })), error: null };
      }
      return { tracks: [], error: 'playlist.json loaded but was empty or not a list of filenames.' };
    }
    console.error('playlist.json fetch failed:', res.status, res.statusText, MUSIC_DIR + 'playlist.json');
  } catch (e) {
    console.error('playlist.json fetch error:', e, MUSIC_DIR + 'playlist.json');
  }

  try {
    const res = await fetch(MUSIC_DIR);
    if (res.ok) {
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const names = [...doc.querySelectorAll('a')]
        .map((a) => a.getAttribute('href') || '')
        .filter((href) => AUDIO_EXT_RE.test(href))
        .map((href) => href.split('/').pop());
      if (names.length) {
        return { tracks: names.map((name) => ({ name, url: MUSIC_DIR + name })), error: null };
      }
    }
  } catch (e) {
    console.error('Directory listing fetch error:', e, MUSIC_DIR);
  }

  return { tracks: [], error: `Couldn't load ${MUSIC_DIR}playlist.json — check the path/casing is exactly right and it's valid JSON (see the browser console and Network tab for the real error).` };
}

export function initMusic() {
  const musicToggle = document.getElementById('musicToggle');
  const musicPlayer = document.getElementById('musicPlayer');
  const musicClose = document.getElementById('musicClose');
  const musicStatus = document.getElementById('musicStatus');
  const musicControls = document.getElementById('musicControls');
  const musicTrackName = document.getElementById('musicTrackName');
  const musicPrev = document.getElementById('musicPrev');
  const musicPlayPause = document.getElementById('musicPlayPause');
  const musicNext = document.getElementById('musicNext');
  if (!musicToggle || !musicPlayer) return;

  let musicTracks = [];
  let musicIndex = -1;
  let musicIsPlaying = false;
  const musicAudio = new Audio();

  const setPlaying = (playing) => {
    musicIsPlaying = playing;
    musicPlayPause.textContent = playing ? PAUSE : PLAY;
    musicPlayPause.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    musicToggle.classList.toggle('is-playing', playing);
  };

  async function playMusicTrack(index) {
    if (musicTracks.length === 0) return;
    musicIndex = (index + musicTracks.length) % musicTracks.length;
    const track = musicTracks[musicIndex];
    try {
      musicAudio.src = track.url;
      await musicAudio.play();
      setPlaying(true);
      musicTrackName.textContent = displayTrackName(track.name);
    } catch (e) {
      console.error('Music playback error for', track.url, e);
      musicStatus.textContent = `Couldn't play "${track.name}" — ${e.name}: ${e.message}. Check it exists at ${track.url}.`;
    }
  }

  musicAudio.addEventListener('error', () => {
    const err = musicAudio.error;
    const codes = { 1: 'fetch aborted', 2: 'network error', 3: "couldn't decode file", 4: 'format not supported or file not found' };
    const track = musicTracks[musicIndex];
    console.error('Audio element error:', err, 'for', track && track.url);
    musicStatus.textContent = `Audio error: ${err ? codes[err.code] || 'unknown' : 'unknown'} — check ${track ? track.url : 'the file path'} exists and is a valid audio file.`;
  });

  function toggleMusicPlayPause() {
    if (musicTracks.length === 0) return;
    if (musicIndex === -1) {
      playMusicTrack(0);
      return;
    }
    if (musicIsPlaying) {
      musicAudio.pause();
      setPlaying(false);
    } else {
      musicAudio.play();
      setPlaying(true);
    }
  }

  musicAudio.addEventListener('ended', () => playMusicTrack(musicIndex + 1));

  async function initMusicPlayer() {
    const result = await loadMusicTracks();
    musicTracks = result.tracks;
    if (musicTracks.length === 0) {
      musicStatus.textContent = result.error || 'No playlist found.';
      musicControls.hidden = true;
      return;
    }
    musicStatus.textContent = `${musicTracks.length} track${musicTracks.length === 1 ? '' : 's'} loaded.`;
    musicControls.hidden = false;
  }

  const setOpen = (open, { returnFocus = false } = {}) => {
    musicPlayer.hidden = !open;
    musicToggle.setAttribute('aria-expanded', String(open));
    musicToggle.setAttribute('aria-label', open ? 'Close music player' : 'Open music player');
    if (!open && returnFocus) musicToggle.focus();
  };

  musicToggle.addEventListener('click', () => setOpen(musicPlayer.hidden));
  musicClose.addEventListener('click', () => setOpen(false, { returnFocus: true }));
  musicPrev.addEventListener('click', () => playMusicTrack(musicIndex - 1));
  musicNext.addEventListener('click', () => playMusicTrack(musicIndex + 1));
  musicPlayPause.addEventListener('click', toggleMusicPlayPause);

  document.addEventListener('click', (e) => {
    if (!musicPlayer.hidden && !musicPlayer.contains(e.target) && e.target !== musicToggle && !musicToggle.contains(e.target)) {
      setOpen(false);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !musicPlayer.hidden) setOpen(false, { returnFocus: true });
  });

  initMusicPlayer();
}
