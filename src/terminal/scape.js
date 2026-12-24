// Terminal soundscape: the user's tapes on the mixer buses

import { crtHum } from './hum.js';

export const TAPES = {
  startUp: 'terminal-start-up.mp3',
  loop: 'terminal-background-loop.mp3',
  click: 'click.mp3',
  planet: 'planet-background.mp3',
  blizzard: 'blizzard.mp3',
  steps: 'snow-steps.mp3',
};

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
export function decodeTapes(AC, bytes) {
  const got = new Map();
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
  return { get: (k) => got.get(k) ?? null, ready };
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
