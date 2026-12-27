// Terminal soundscape: the user's tapes on the mixer buses

import { crtHum } from './hum.js';

export const TAPES = {
  startUp: 'terminal-start-up.mp3',
  loop: 'terminal-background-loop.mp3',
  click: 'click.mp3',
  planet: 'planet-background.mp3',
  blizzard: 'blizzard.mp3',
  steps: 'snow-steps.mp3',
  door: 'door.mp3',
};

// longer recordings, fetched when they are first wanted: the file, the seconds of it that are kept, the seconds its end is blended into its beginning so that it can go round, and whether both sides are kept
export const LATER = {
  church: ['cathedral-ambience.mp3', 96, 5, true],
  servers: ['cathedral-servers.mp3', 54, 4, false],
  caveWind: ['cave-wind.mp3', 11.5, 2, true],
  buzz: ['tube-buzz.mp3', 24, 2, false],
  tubeStart: ['tube-start.mp3', 10, 0, false],
  stoneSteps: ['stone-steps.mp3', 70, 0, false],
  woodSteps: ['wood-steps.mp3', 5, 0, false],
};

// the first seconds of a recording, its tail faded into its head
export function trimmed(AC, buf, secs, blend = 0, wide = false) {
  const sr = buf.sampleRate;
  const f = Math.floor(blend * sr);
  const n = Math.min(Math.floor(secs * sr), buf.length - f);
  const out = AC.createBuffer(wide ? Math.min(2, buf.numberOfChannels) : 1, n, sr);
  for (let c = 0; c < out.numberOfChannels; c++) {
    const [from, to] = [buf.getChannelData(c), out.getChannelData(c)];
    to.set(from.subarray(0, n));
    for (let i = 0; i < f; i++) to[i] = from[i] * Math.sqrt(i / f) + from[n + i] * Math.sqrt(1 - i / f);
  }
  return out;
}

// gains per tape (measured RMS: loop 0.015, start-up 0.019; click peak 0.22)
const LEVEL = { loop: 2, startUp: 2, click: 1.5 };

// Fetches every tape's bytes; a failed one is null
export function prefetchTapes(base = 'Assets/Sounds/', get = fetch) {
  return Promise.all(
    Object.entries(TAPES).map(async ([k, file]) => {
      try {
        const r = await get(base + file);
        return [k, r.ok ? await r.arrayBuffer() : null];
      } catch {
        return [k, null];
      }
    }),
  ).then((e) => new Map(e));
}

// Decodes the fetched tapes; a failed one is null
export function decodeTapes(AC, bytes, { base = 'Assets/Sounds/', get = (url) => fetch(url) } = {}) {
  const got = new Map();
  const asked = new Set();
  // null until it has come
  const later = (k) => {
    if (LATER[k] && !asked.has(k)) {
      asked.add(k);
      const [file, ...how] = LATER[k];
      get(base + file)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then((b) => AC.decodeAudioData(b))
        .then((b) => got.set(k, trimmed(AC, b, ...how)))
        .catch(() => {});
    }
    return got.get(k) ?? null;
  };
  const ready = Promise.resolve(bytes)
    .then((m) =>
      Promise.all(
        [...m].map(async ([k, b]) => {
          if (!b) return;
          try {
            got.set(k, await AC.decodeAudioData(b));
          } catch {
            // not audio
          }
        }),
      ),
    )
    .catch(() => {})
    .then(() => {});
  return { get: (k) => got.get(k) ?? null, later, ready };
}

// Start-up, background loop and clicks; the old hum if the loop is missing
export function terminalScape(AC, { scene, ui }, tapes) {
  let running = false;
  let played = false;
  let skipped = false;
  let loop = null;
  let hum = null;
  let intro = null;
  const duckGain = AC.createGain();
  duckGain.connect(scene);

  function play(buf, out, level, { repeat = false, fadeIn = 0 } = {}) {
    const src = AC.createBufferSource();
    src.buffer = buf;
    src.loop = repeat;
    const g = AC.createGain();
    const t = AC.currentTime;
    g.gain.setValueAtTime(fadeIn ? 0 : level, t);
    if (fadeIn) g.gain.linearRampToValueAtTime(level, t + fadeIn);
    src.connect(g).connect(out);
    src.start(t);
    return { src, g };
  }

  function fadeOut(v, fade) {
    if (!v) return;
    const t = AC.currentTime;
    v.g.gain.cancelScheduledValues(t);
    v.g.gain.setValueAtTime(v.g.gain.value, t);
    v.g.gain.linearRampToValueAtTime(0, t + fade);
    try {
      v.src.stop(t + fade + 0.02);
    } catch {
      /* already stopped */
    }
  }

  function bed() {
    if (!running || loop || hum) return;
    const buf = tapes.get('loop');
    if (buf) loop = play(buf, duckGain, LEVEL.loop, { repeat: true, fadeIn: 1 });
    else {
      hum = crtHum(AC, duckGain);
      hum.start();
    }
  }

  function playIntro() {
    const buf = tapes.get('startUp');
    if (running && !skipped && buf && !intro) intro = play(buf, scene, LEVEL.startUp);
  }

  return {
    start() {
      if (running) return;
      running = true;
      if (tapes.get('loop')) bed();
      else tapes.ready.then(bed);
    },
    stop() {
      if (!running) return;
      running = false;
      fadeOut(loop, 0.2);
      fadeOut(intro, 0.2);
      hum?.stop();
      loop = hum = intro = null;
    },
    setPlace() {},
    // the start-up tape, once per page
    startUp() {
      if (played || !running) return;
      played = true;
      if (tapes.get('startUp')) playIntro();
      else tapes.ready.then(playIntro);
    },
    stopStartUp(fade = 0.3) {
      skipped = true;
      fadeOut(intro, fade);
      intro = null;
    },
    click() {
      const buf = tapes.get('click');
      if (running && buf) play(buf, ui, LEVEL.click);
    },
    // fades the background out while another view plays
    duck(on) {
      const t = AC.currentTime;
      duckGain.gain.cancelScheduledValues(t);
      duckGain.gain.setValueAtTime(duckGain.gain.value, t);
      duckGain.gain.linearRampToValueAtTime(on ? 0 : 1, t + (on ? 0.6 : 1));
    },
  };
}
