/* Aspen's opera house: the indoor soundscape for Aspen.html, in place of the
   mountain one. sound.js takes it as its `ambience`, so it starts and stops
   with the site's sound button (off by default) and joins the site's mixer
   through the same hook. Everything is synthesised with WebAudio, from
   generated noise and oscillators: no audio files.

   The hall: a long, warm wooden reverb (a convolver on a generated impulse
   whose highs die first), the low hush of the air handling, and the
   audience talking (a babble of synthetic voices, vowels through formants).

   An evening runs in a loop, about three minutes round:
   - house open: people find their seats. Seats creak, programmes rustle,
     coughs (more in winter), steps on the boards, a door, glasses in the
     foyer, and players in the pit warming up in a few keys at once;
   - the foyer chime calls once, twice, three times; the house settles;
   - the oboe gives the A and the orchestra tunes to it (the winds, the
     brass, then the strings in fifths, slightly out and pulling in);
   - applause as the conductor comes in, then the hush of the performance;
   - the interval: the talk comes back, and the chime calls again.

   While a record plays in the library (the player calls setPlace(null)) the
   house keeps quiet and the evening waits: the record is the performance.
   Each cue is announced as `op:cue` on document, so the page can show it. */

const root = document.documentElement;
const season = () => root.dataset.season || 'summer';
const isNight = () => root.dataset.theme === 'night';
const rand = (a, b) => a + Math.random() * (b - a);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const TAU = Math.PI * 2;
const SR = 22050; // the generated voices and hands: plenty for speech and claps

function pick(table) {
  const entries = Object.entries(table).filter(([, w]) => w > 0);
  const total = entries.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of entries) if ((r -= w) <= 0) return k;
  return entries[0]?.[0];
}

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- the evening ---------- */

// [phase, seconds until the next]; after the interval the first call comes round again
const EVENING = [
  ['house', 26],
  ['call1', 18],
  ['call2', 15],
  ['call3', 9],
  ['tuning', 19],
  ['applause', 8],
  ['act', 38],
  ['interval', 32],
];
const LOOP_FROM = 1;

// how loudly the audience talks in each phase (1 = a full house before the show)
const MURMUR = { house: 1, call1: 1, call2: 1.08, call3: 0.14, tuning: 0.05, applause: 0.05, act: 0.025, interval: 1 };

// what else you hear, by phase, and how often (seconds between)
const HOUSE = {
  house: { creak: 4, rustle: 3, cough: 2, steps: 2.5, pit: 5, door: 0.8, clink: 0.8 },
  call1: { creak: 4, rustle: 3, cough: 2, steps: 3, pit: 4, door: 1, clink: 1 },
  call2: { creak: 5, rustle: 3, cough: 2, steps: 3.5, pit: 3, door: 1.2, clink: 0.6 },
  call3: { creak: 6, rustle: 2, cough: 2, steps: 1.5, pit: 1 },
  tuning: { creak: 1, cough: 0.6 },
  applause: { creak: 1 },
  act: { creak: 2, cough: 1.4, rustle: 0.6 },
  interval: { clink: 3, steps: 3, creak: 2, rustle: 2, cough: 1.5, door: 1.2, pit: 0.6 },
};
const GAP = {
  house: [1.2, 3.6],
  call1: [1.2, 3.4],
  call2: [1, 3],
  call3: [0.9, 2.4],
  tuning: [5, 9],
  applause: [6, 9],
  act: [7, 14],
  interval: [1.3, 3.8],
};
// winter fills the house with coughs
const COUGHS = { winter: 2.2, autumn: 1.5, spring: 1.2, summer: 1 };

/* ---------- the orchestra ---------- */

// wave, lowpass (× the note), body resonance [Hz, Q, dB], vibrato depth and rate,
// attack, bow or breath noise, where it sits in the pit, and how loud it plays
const INST = {
  violin: { lo: 55, hi: 88, wave: 'sawtooth', lp: 6, body: [2600, 1.2, 5], vib: 0.0045, vibF: 5.8, attack: 0.05, noise: 0.05, pan: -0.5, peak: 0.012 },
  viola: { lo: 48, hi: 76, wave: 'sawtooth', lp: 5, body: [1600, 1.1, 4], vib: 0.004, vibF: 5.5, attack: 0.06, noise: 0.04, pan: -0.1, peak: 0.012 },
  cello: { lo: 36, hi: 69, wave: 'sawtooth', lp: 5, body: [900, 1, 4], vib: 0.004, vibF: 5.2, attack: 0.07, noise: 0.03, pan: 0.3, peak: 0.014 },
  bass: { lo: 28, hi: 52, wave: 'sawtooth', lp: 4, body: [400, 1, 3], vib: 0.002, vibF: 4.8, attack: 0.09, noise: 0.02, pan: 0.55, peak: 0.018 },
  flute: { lo: 60, hi: 93, wave: 'sine', lp: 8, body: null, vib: 0.004, vibF: 5, attack: 0.05, noise: 0.18, pan: -0.15, peak: 0.016, breath: true },
  oboe: { lo: 58, hi: 86, wave: 'sawtooth', lp: 7, body: [1300, 2.2, 12], vib: 0.003, vibF: 5.2, attack: 0.04, noise: 0.01, pan: 0, peak: 0.008 },
  clarinet: { lo: 50, hi: 86, wave: 'square', lp: 4, body: [1500, 1, 3], vib: 0.0015, vibF: 5, attack: 0.04, noise: 0.02, pan: 0.1, peak: 0.008 },
  bassoon: { lo: 34, hi: 70, wave: 'sawtooth', lp: 4, body: [500, 1.5, 9], vib: 0.002, vibF: 5, attack: 0.05, noise: 0.01, pan: 0.2, peak: 0.011 },
  horn: { lo: 41, hi: 74, wave: 'sawtooth', lp: 2.5, body: [700, 1, 4], vib: 0.0015, vibF: 4.5, attack: 0.09, noise: 0, pan: 0.4, peak: 0.013 },
  trumpet: { lo: 55, hi: 82, wave: 'sawtooth', lp: 7, body: [1500, 1.2, 6], vib: 0.002, vibF: 5.5, attack: 0.03, noise: 0, pan: 0.15, peak: 0.006 },
};
const NOODLERS = { violin: 4, viola: 1.5, cello: 2, bass: 1, flute: 2, oboe: 1, clarinet: 2, bassoon: 1, horn: 1.5, trumpet: 0.8, harp: 1.2, timp: 0.6 };
// warming up in several keys at once: the pit's own dissonance
const KEYS = [
  [62, 'maj'],
  [67, 'maj'],
  [69, 'min'],
  [63, 'maj'],
  [70, 'maj'],
  [64, 'min'],
];
const SCALES = { maj: [0, 2, 4, 5, 7, 9, 11], min: [0, 2, 3, 5, 7, 8, 10] };
const scaleNotes = (key, kind, lo, hi) => {
  const out = [];
  for (let m = lo; m <= hi; m++) if (SCALES[kind].includes((((m - key) % 12) + 12) % 12)) out.push(m);
  return out;
};

// vowel formants [F1, F2] for the talk in the stalls
const VOWELS = [
  [730, 1090],
  [270, 2290],
  [530, 1840],
  [660, 1720],
  [300, 870],
  [640, 1190],
  [490, 1350],
  [390, 1990],
];

/* ---------- the engine ---------- */

export function createOperaHouse(AC, out) {
  let running = false;
  let performing = false; // a record is playing in the library
  let nodes = null;
  let idx = 0;
  let phase = 'house';
  let stoppedAt = 0;
  const timers = new Set();

  const later = (ms, fn) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };
  const clearAll = () => {
    for (const id of timers) clearTimeout(id);
    timers.clear();
  };

  const gain = (v = 0) => {
    const g = AC.createGain();
    g.gain.value = v;
    return g;
  };
  const filter = (type, f, q = 0.7) => {
    const n = AC.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    return n;
  };
  const panner = (p) => {
    if (!AC.createStereoPanner) return gain(1);
    const n = AC.createStereoPanner();
    n.pan.value = Math.max(-1, Math.min(1, p));
    return n;
  };

  /* ----- the hall ----- */

  const bus = gain(0); // the house's master: fades in and out with the sound button
  bus.connect(out);
  // everything ducks when a record plays
  const duck = gain(1);
  duck.connect(bus);

  // a long, warm reverb: boxes, boards and velvet soak up the highs first
  const pre = AC.createDelay(0.2);
  pre.delayTime.value = 0.028;
  const verb = AC.createConvolver();
  verb.buffer = hallImpulse(3.4, 2.1);
  const verbOut = gain(0.55);
  pre.connect(verb).connect(verbOut).connect(duck);

  // channels for the site's mixer: each goes dry to the house and through the hall
  const channels = {
    murmur: gain(1), // the audience talking, and the air handling
    pit: gain(1), // the orchestra warming up and tuning
    bells: gain(1), // the foyer chime
    house: gain(1), // seats, steps, coughs, programmes, doors, glasses, applause
  };
  const SENDS = { murmur: 0.75, pit: 0.95, bells: 0.9, house: 0.55 };
  for (const [k, ch] of Object.entries(channels)) {
    ch.connect(duck);
    ch.connect(gain(SENDS[k])).connect(pre);
  }
  // the pit is sunk below the stage: a little duller than the stalls
  const pitIn = filter('lowpass', 8500, 0.5);
  pitIn.connect(channels.pit);
  // the chime rings out in the foyer, through the open doors
  const bellIn = filter('lowpass', 5200, 0.5);
  bellIn.connect(panner(-0.45)).connect(channels.bells);

  function hallImpulse(sec, rt) {
    const sr = AC.sampleRate;
    const n = Math.floor(sr * sec);
    const buf = AC.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let y = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const k = 0.07 + 0.78 * Math.exp(-t / 0.32);
        y += k * (Math.random() * 2 - 1 - y);
        d[i] = y * Math.exp((-6.9 * t) / rt) * (t < 0.01 ? t / 0.01 : 1);
      }
      // early reflections off the boxes, the boards and the proscenium
      for (let j = 0; j < 16; j++) {
        const at = Math.floor(sr * (0.006 + Math.random() * 0.085));
        d[at] += (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.5) * Math.exp(-at / sr / 0.1);
      }
    }
    return buf;
  }

  function noise(sec, brown = false) {
    const len = Math.floor(AC.sampleRate * sec);
    const buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return buf;
  }
  const white = noise(4);
  const brown = noise(6, true);

  const peakOf = (chans) => chans.reduce((m, d) => d.reduce((a, v) => Math.max(a, Math.abs(v)), m), 0);
  function normalise(chans, to) {
    const p = peakOf(chans) || 1;
    for (const d of chans) for (let i = 0; i < d.length; i++) d[i] *= to / p;
  }

  /** A crowd talking: synthetic voices, a buzz through two vowel formants,
   *  syllable by syllable with pauses between phrases. Loops seamlessly. */
  function babble(sec, talkers, seed) {
    const rnd = mulberry32(seed);
    const n = Math.floor(sec * SR);
    const xf = Math.floor(0.8 * SR);
    const L = new Float32Array(n + xf);
    const R = new Float32Array(n + xf);
    const reson = (F, bw) => {
      const r = Math.exp((-Math.PI * bw) / SR);
      const th = (TAU * F) / SR;
      return { b1: 2 * r * Math.cos(th), b2: r * r, g: (1 - r * r) * Math.sin(th) };
    };
    // a syllable's swell, looked up rather than computed per sample
    const ENV = Float32Array.from({ length: 257 }, (_, i) => Math.sin((Math.PI * i) / 256) ** 0.7);
    for (let k = 0; k < talkers; k++) {
      const high = rnd() < 0.5;
      const f0b = high ? 170 + rnd() * 70 : 92 + rnd() * 50;
      const fs = high ? 1.16 : 1;
      const pan = rnd();
      const gl = Math.cos((pan * Math.PI) / 2);
      const gr = Math.sin((pan * Math.PI) / 2);
      const level = 0.3 + rnd() * 0.7; // near and far seats
      let y1a = 0;
      let y2a = 0;
      let y1b = 0;
      let y2b = 0;
      let ph = 0;
      let t = Math.floor(rnd() * SR * 1.5);
      while (t < n + xf) {
        const syl = 3 + Math.floor(rnd() * 9);
        const lift = 0.9 + rnd() * 0.25;
        for (let s = 0; s < syl && t < n + xf; s++) {
          const dur = Math.floor((0.08 + rnd() * 0.16) * SR);
          const [F1, F2] = VOWELS[Math.floor(rnd() * VOWELS.length)];
          const a = reson(F1 * fs, 90);
          const b = reson(F2 * fs, 140);
          const f0 = f0b * lift * (1 - (0.14 * s) / syl) * (0.95 + rnd() * 0.1);
          const cons = rnd() < 0.55; // a consonant: a breath of noise at the start
          for (let i = 0; i < dur && t + i < n + xf; i++) {
            const u = i / dur;
            const env = ENV[(u * 256) | 0];
            ph += f0 / SR;
            if (ph >= 1) ph -= 1;
            let ex = (2 * ph - 1) * env;
            if (cons && u < 0.18) ex += (rnd() * 2 - 1) * 0.8 * (1 - u / 0.18);
            const va = a.g * ex + a.b1 * y1a - a.b2 * y2a;
            y2a = y1a;
            y1a = va;
            const vb = b.g * ex + b.b1 * y1b - b.b2 * y2b;
            y2b = y1b;
            y1b = vb;
            const v = (va + 0.7 * vb) * level;
            L[t + i] += v * gl;
            R[t + i] += v * gr;
          }
          t += dur + Math.floor(rnd() * 0.035 * SR);
        }
        t += Math.floor((0.15 + rnd() * 0.95) * SR);
      }
    }
    // fold the tail into the head (equal power), so the loop has no seam
    for (let i = 0; i < xf; i++) {
      const w = (i / xf) * (Math.PI / 2);
      L[i] = L[i] * Math.sin(w) + L[n + i] * Math.cos(w);
      R[i] = R[i] * Math.sin(w) + R[n + i] * Math.cos(w);
    }
    const buf = AC.createBuffer(2, n, SR);
    buf.copyToChannel(L.subarray(0, n), 0);
    buf.copyToChannel(R.subarray(0, n), 1);
    normalise([buf.getChannelData(0), buf.getChannelData(1)], 0.9);
    return buf;
  }

  /** Hands: each person claps at their own pace and pitch; they join over the
   *  rise and stop over the fall. */
  const clapCache = new Map();
  function applauseBuffer(sec, people) {
    const key = `${sec}:${people}`;
    if (clapCache.has(key)) return clapCache.get(key);
    const rnd = mulberry32(people * 31 + Math.round(sec * 10));
    const n = Math.floor(sec * SR);
    const buf = AC.createBuffer(2, n, SR);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);
    const rise = Math.min(0.9, sec * 0.18);
    const fall = sec * 0.4;
    for (let p = 0; p < people; p++) {
      const rate = 3.2 + rnd() * 2.6;
      const pan = rnd();
      const gl = Math.cos((pan * Math.PI) / 2);
      const gr = Math.sin((pan * Math.PI) / 2);
      const amp = 0.25 + rnd() * 0.75;
      const tau = (0.004 + rnd() * 0.006) * SR;
      const len = Math.floor(tau * 5);
      const bright = 0.25 + rnd() * 0.6;
      let t = rnd() * (0.15 + rise) * SR;
      const stop = n - rnd() * fall * 0.85 * SR;
      while (t < stop) {
        const at = Math.floor(t);
        const a = amp * (0.7 + rnd() * 0.3);
        let y = 0;
        for (let i = 0; i < len && at + i < n; i++) {
          const x = (rnd() * 2 - 1) * Math.exp(-i / tau);
          y += bright * (x - y);
          const v = (y + 0.35 * x) * a;
          L[at + i] += v * gl;
          R[at + i] += v * gr;
        }
        t += (SR / rate) * (0.85 + rnd() * 0.3);
      }
    }
    for (let i = 0; i < n; i++) {
      const s = i / SR;
      const e = Math.min(1, s / rise) * Math.min(1, (sec - s) / fall);
      L[i] *= e;
      R[i] *= e;
    }
    normalise([L, R], 0.9);
    clapCache.set(key, buf);
    return buf;
  }

  /** A wooden seat: stick-slip clicks that speed up or slow down, rung through
   *  two resonances of the frame. */
  function creakBuffer(sec) {
    const n = Math.floor(sec * SR);
    const buf = AC.createBuffer(1, n, SR);
    const d = buf.getChannelData(0);
    const rate = rand(22, 60);
    const drift = rand(-0.6, 0.9);
    let t = 0;
    while (t < n - 2) {
      const at = Math.floor(t);
      const a = rand(0.5, 1) * Math.sin((Math.PI * t) / n) ** 0.5;
      d[at] = a;
      d[at + 1] = -a * 0.6;
      t += (SR / (rate * (1 + (drift * t) / n))) * rand(0.8, 1.25);
    }
    return buf;
  }

  /* ----- beds ----- */

  let crowd = null;

  function startBeds() {
    const t = AC.currentTime;
    if (!crowd) crowd = [babble(10, 14, 11), babble(13, 12, 23)];
    const murLp = filter('lowpass', 3200, 0.6);
    const breath = gain(1); // conversations swell and drop
    const murG = gain(0);
    murLp.connect(breath).connect(murG).connect(channels.murmur);
    const srcs = crowd.map((buf, i) => {
      const s = AC.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.playbackRate.value = i ? 0.97 : 1.02;
      s.connect(murLp);
      s.start(t, Math.random() * buf.duration);
      return s;
    });
    const sw = AC.createOscillator();
    sw.frequency.value = 0.045;
    const swG = gain(0.16);
    sw.connect(swG).connect(breath.gain);
    sw.start(t);
    // the air handling and the hall's own hush, under everything
    const room = AC.createBufferSource();
    room.buffer = brown;
    room.loop = true;
    const roomLp = filter('lowpass', 150, 0.5);
    const roomG = gain(0);
    room.connect(roomLp).connect(roomG).connect(channels.murmur);
    room.start(t, Math.random() * brown.duration);
    nodes = { srcs: [...srcs, room], lfos: [sw], murG, murLp, roomG };
    mix(2.5);
  }

  function stopBeds() {
    if (!nodes) return;
    const t = AC.currentTime + 0.8;
    for (const s of nodes.srcs) s.stop(t);
    for (const o of nodes.lfos) o.stop(t);
    nodes = null;
  }

  function mix(fade = 2) {
    const to = (param, v) => param.setTargetAtTime(v, AC.currentTime, fade / 3);
    to(duck.gain, performing ? 0.3 : 1);
    if (!nodes) return;
    const m = performing ? Math.min(MURMUR[phase], 0.03) : MURMUR[phase];
    to(nodes.murG.gain, 0.05 * m * (isNight() ? 1.1 : 0.95));
    to(nodes.murLp.frequency, 800 + 2600 * Math.min(1, m)); // a hush is whispered, and dull
    to(nodes.roomG.gain, 0.03);
  }

  /* ----- building blocks ----- */

  /** One sound in the stalls: panned (and moving), farther = duller, quieter and wetter. */
  function spot(pan, dist, panTo = null, dur = 0) {
    const g = gain(1 - dist * 0.5);
    const lp = filter('lowpass', 11000 - dist * 7500, 0.5);
    g.connect(lp);
    let p;
    if (AC.createStereoPanner) {
      p = AC.createStereoPanner();
      const t = AC.currentTime;
      p.pan.setValueAtTime(pan, t);
      if (panTo != null) p.pan.linearRampToValueAtTime(panTo, t + dur);
    } else p = gain(1);
    lp.connect(p).connect(channels.house);
    lp.connect(gain(dist * 0.6)).connect(pre);
    return g;
  }

  function tone(dest, t0, dur, pts, { type = 'sine', peak = 0.05, attack = 0.015, release } = {}) {
    const o = AC.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(pts[0][1], t0 + pts[0][0]);
    for (let i = 1; i < pts.length; i++) o.frequency.exponentialRampToValueAtTime(pts[i][1], t0 + pts[i][0]);
    const g = AC.createGain();
    const rel = release ?? Math.min(0.08, dur * 0.4);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.setValueAtTime(peak, t0 + Math.max(attack, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(dest);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function hiss(dest, t0, dur, freq, q, peak, { attack = 0.01, freqTo, buf = white, type = 'bandpass' } = {}) {
    const s = AC.createBufferSource();
    s.buffer = buf;
    const bp = filter(type, freq, q);
    bp.frequency.setValueAtTime(freq, t0);
    if (freqTo) bp.frequency.exponentialRampToValueAtTime(freqTo, t0 + dur);
    const g = AC.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(attack, dur * 0.9));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(bp).connect(g).connect(dest);
    s.start(t0, Math.random() * Math.max(0, buf.duration - dur - 0.1));
    s.stop(t0 + dur + 0.05);
  }

  /** A struck chime: inharmonic partials that ring down, the low ones longest. */
  function chimeTone(dest, t0, f, peak) {
    const parts = [
      [0.5, 0.3, 1.6],
      [1, 1, 1],
      [1.19, 0.32, 0.6],
      [1.5, 0.2, 0.55],
      [2, 0.42, 0.5],
      [2.52, 0.16, 0.35],
      [3.01, 0.1, 0.25],
    ];
    for (const [ratio, amp, k] of parts) {
      const o = AC.createOscillator();
      o.frequency.value = f * ratio;
      const g = AC.createGain();
      const D = 3.4 * k;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak * amp, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + D);
      o.connect(g).connect(dest);
      o.start(t0);
      o.stop(t0 + D + 0.05);
    }
  }

  /**
   * One player: a phrase of notes on one voice (the pitch steps or slides,
   * the bow or breath dips between notes), so a whole run costs a few nodes.
   * @param {string} name  INST key
   * @param {number} t0
   * @param {Array<[number, number]>} seq  [midi, seconds]
   * @param {{peak?: number, pan?: number, detune?: number, detuneTo?: number, glide?: number, cresc?: number, release?: number, legato?: number}} o
   */
  function phrase(name, t0, seq, o = {}) {
    const I = INST[name];
    const total = seq.reduce((a, s) => a + s[1], 0);
    const end = t0 + total;
    const peak = o.peak ?? I.peak;
    // the release starts inside the last note, after its own articulation
    const rel = o.release ?? Math.min(0.3, seq[seq.length - 1][1] * 0.6, total * 0.25);
    const env = gain(0);
    env.connect(panner(o.pan ?? I.pan + rand(-0.12, 0.12))).connect(pitIn);
    const lp = filter('lowpass', Math.min(15000, hz(seq[0][0]) * I.lp), 0.7);
    let head = lp;
    if (I.body) {
      const pk = AC.createBiquadFilter();
      pk.type = 'peaking';
      [pk.frequency.value, pk.Q.value, pk.gain.value] = I.body;
      lp.connect(pk);
      head = pk;
    }
    head.connect(env);
    const spread = I.wave === 'sawtooth' ? [-5, 5] : [0];
    const oscs = spread.map((d) => {
      const osc = AC.createOscillator();
      osc.type = I.wave;
      osc.detune.setValueAtTime((o.detune ?? 0) + d, t0);
      if (o.detuneTo != null) osc.detune.setTargetAtTime(o.detuneTo + d, t0 + 0.35, o.glide ?? 0.7);
      osc.connect(lp);
      return osc;
    });
    const legato = o.legato ?? 0.025;
    let t = t0;
    let fPrev = 0;
    seq.forEach(([m, d], i) => {
      const f = hz(m);
      for (const osc of oscs) {
        if (i === 0) osc.frequency.setValueAtTime(f, t);
        else {
          osc.frequency.setValueAtTime(fPrev, t - legato);
          osc.frequency.exponentialRampToValueAtTime(f, t);
        }
      }
      lp.frequency.setValueAtTime(Math.min(15000, f * I.lp), t);
      if (i === 0) {
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.exponentialRampToValueAtTime(peak, t0 + I.attack);
        if (o.cresc) env.gain.linearRampToValueAtTime(peak * o.cresc, end - rel);
      } else if (d >= 0.06 && t - 0.03 > t0 + I.attack) {
        env.gain.setTargetAtTime(peak * 0.45, t - 0.03, 0.008);
        env.gain.setTargetAtTime(peak, t, 0.012);
      }
      fPrev = f;
      t += d;
    });
    env.gain.setTargetAtTime(0.0001, end - rel, rel / 3);
    // vibrato, growing in after the attack
    if (I.vib) {
      const l = AC.createOscillator();
      l.frequency.value = I.vibF * rand(0.93, 1.07);
      const lg = gain(0);
      lg.gain.setValueAtTime(0, t0);
      lg.gain.linearRampToValueAtTime(hz(seq[0][0]) * I.vib, t0 + Math.min(0.45, total * 0.5));
      l.connect(lg);
      for (const osc of oscs) lg.connect(osc.frequency);
      l.start(t0);
      l.stop(end + 0.4);
    }
    // the bow on the string, or the breath across the flute
    if (I.noise) {
      const s = AC.createBufferSource();
      s.buffer = white;
      s.loop = true;
      const bp = filter('bandpass', I.breath ? hz(seq[0][0]) * 2 : 3000, I.breath ? 2 : 0.8);
      const ng = gain(I.noise * (I.breath ? 1 : 0.4));
      s.connect(bp).connect(ng).connect(env);
      s.start(t0, Math.random() * 3);
      s.stop(end + 0.4);
    }
    for (const osc of oscs) {
      osc.start(t0);
      osc.stop(end + 0.4);
    }
  }

  /** A plucked string: the harp, or a pizzicato. */
  function pluck(t0, midi, { peak = 0.03, decay = 1.1, pan = 0 } = {}) {
    const f = hz(midi);
    const osc = AC.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = f;
    const lp = filter('lowpass', f * 10, 0.8);
    lp.frequency.setValueAtTime(f * 10, t0);
    lp.frequency.exponentialRampToValueAtTime(f * 1.5, t0 + decay);
    const g = AC.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
    osc.connect(lp).connect(g).connect(panner(pan)).connect(pitIn);
    osc.start(t0);
    osc.stop(t0 + decay + 0.05);
  }

  /** A timpani stroke: the skin's pitch settles, a soft thump under it. */
  function timp(t0, midi, peak = 0.06) {
    const f = hz(midi);
    const p = panner(0.6);
    p.connect(pitIn);
    tone(p, t0, 1.9, [[0, f * 1.05], [0.09, f], [1.9, f * 0.99]], { peak, attack: 0.004, release: 1.7 });
    tone(p, t0, 1.2, [[0, f * 1.5], [1.2, f * 1.49]], { peak: peak * 0.3, attack: 0.004, release: 1.1 });
    hiss(p, t0, 0.14, 200, 0.7, peak * 0.9, { attack: 0.003, buf: brown, type: 'lowpass' });
  }

  /** Someone in the pit tries a passage: a run, an arpeggio, a trill, a long
   *  note, a horn call, plucks, a harp glissando or the timpani. */
  function noodle(t0 = AC.currentTime + 0.05, loud = 1) {
    const name = pick(NOODLERS);
    const [key, kind] = KEYS[(Math.random() * KEYS.length) | 0];
    if (name === 'harp') {
      const notes = scaleNotes(key, kind, 48, 91);
      const from = (Math.random() * 8) | 0;
      const run = notes.slice(from, from + 12 + ((Math.random() * 12) | 0));
      if (Math.random() < 0.3) run.reverse();
      run.forEach((m, i) => pluck(t0 + i * 0.045, m, { peak: 0.016 * loud, decay: 1.5, pan: -0.35 }));
      return;
    }
    if (name === 'timp') {
      const m = Math.random() < 0.5 ? 45 : 50;
      const n = 2 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) timp(t0 + i * rand(0.3, 0.5), m, 0.045 * loud * (1 - i * 0.15));
      return;
    }
    const I = INST[name];
    const notes = scaleNotes(key, kind, I.lo, I.hi);
    const at = (k) => notes[Math.max(0, Math.min(notes.length - 1, k))];
    const brass = name === 'horn' || name === 'trumpet';
    const way = pick(brass ? { call: 3, long: 2, run: 0.5 } : name === 'bass' ? { pizz: 2, long: 1.5, run: 0.6 } : name === 'cello' ? { long: 2, run: 2, pizz: 0.8, arp: 1 } : { run: 3, arp: 2, long: 1.4, trill: 1.2 });
    const start = (Math.random() * Math.max(1, notes.length - 10)) | 0;
    let seq;
    if (way === 'run') {
      const n = 6 + ((Math.random() * 9) | 0);
      const step = rand(0.075, 0.13);
      const down = Math.random() < 0.35;
      seq = Array.from({ length: n }, (_, i) => [at(down ? start + n - i : start + i), step]);
      seq[n - 1][1] = step * 4;
    } else if (way === 'arp') {
      const k = [0, 2, 4, 7, 9, 11, 14];
      const step = rand(0.09, 0.15);
      seq = k.map((d) => [at(start + d), step]);
      seq.push([at(start + 14), step * 4]);
    } else if (way === 'trill') {
      const n = 10 + ((Math.random() * 8) | 0);
      seq = Array.from({ length: n }, (_, i) => [at(start + (i % 2)), 0.066]);
      seq.push([at(start + 2), 0.6]);
    } else if (way === 'call') {
      const base = I.lo + 7 + ((Math.random() * 10) | 0);
      seq = [
        [base, rand(0.25, 0.4)],
        [base + 7, rand(0.25, 0.4)],
        [base + 12, rand(0.4, 0.7)],
        [base + 7, rand(0.6, 1)],
      ];
    } else if (way === 'pizz') {
      const n = 3 + ((Math.random() * 4) | 0);
      for (let i = 0; i < n; i++) pluck(t0 + i * rand(0.26, 0.36), at(start + ((Math.random() * 5) | 0)), { peak: 0.035 * loud, decay: 0.7, pan: I.pan });
      return;
    } else {
      seq = Array.from({ length: 2 + ((Math.random() * 2) | 0) }, () => [at(start + ((Math.random() * 6) | 0)), rand(0.7, 1.6)]);
    }
    phrase(name, t0, seq, { peak: I.peak * loud });
  }

  /* ----- the big moments ----- */

  /** The foyer chime: its three falling notes, once for each call. */
  function callBell(n) {
    const t = AC.currentTime + 0.1;
    const motif = [79, 76, 72];
    for (let k = 0; k < n; k++) motif.forEach((m, i) => chimeTone(bellIn, t + k * 2.7 + i * 0.45, hz(m), 0.03));
  }

  function applause(sec, people, level, t0 = AC.currentTime + 0.05) {
    const src = AC.createBufferSource();
    src.buffer = applauseBuffer(sec, people);
    const hp = filter('highpass', 320, 0.6);
    const lp = filter('lowpass', 7500, 0.6);
    const g = gain(level);
    src.connect(hp).connect(lp).connect(g).connect(channels.house);
    g.connect(gain(0.45)).connect(pre); // a full hall rings with it
    src.start(t0);
  }

  /** The oboe gives the A; the winds, the brass and then the strings tune to
   *  it, a little out at first and pulling in; then everyone tries a
   *  passage at once, and stops. */
  function tuning() {
    const t = AC.currentTime + 0.1;
    applause(2.8, 26, 0.05, t); // the leader of the orchestra stands
    const A = t + 3.4;
    const out = () => rand(8, 22) * (Math.random() < 0.5 ? -1 : 1);
    const inTune = () => rand(-2.5, 2.5);
    phrase('oboe', A, [[69, 8.4]], { peak: 0.012, cresc: 1.4, pan: 0, release: 0.6 });
    const w = A + 2.4;
    phrase('clarinet', w, [[69, 6.2]], { peak: 0.006, detune: out(), detuneTo: inTune(), release: 0.5 });
    phrase('flute', w + 0.3, [[81, 5.9]], { peak: 0.012, detune: out(), detuneTo: inTune(), release: 0.5 });
    phrase('bassoon', w + 0.5, [[45, 5.7]], { peak: 0.01, detune: out(), detuneTo: inTune(), release: 0.5 });
    phrase('horn', w + 1.2, [[57, 5]], { peak: 0.011, detune: out(), detuneTo: inTune(), release: 0.5 });
    phrase('horn', w + 1.5, [[57, 4.7]], { peak: 0.01, detune: out(), detuneTo: inTune(), pan: 0.5, release: 0.5 });
    phrase('trumpet', w + 1.9, [[69, 4.2]], { peak: 0.005, detune: out(), detuneTo: inTune(), release: 0.4 });
    const S = A + 5.2;
    for (let i = 0; i < 3; i++) phrase('violin', S + rand(0, 0.5), [[69, rand(6.4, 7.2)]], { peak: 0.008, detune: out(), detuneTo: inTune(), pan: rand(-0.75, -0.3), release: 0.6 });
    for (let i = 0; i < 2; i++) phrase('violin', S + 1.6 + rand(0, 0.4), [[76, rand(4.4, 5)]], { peak: 0.006, detune: out(), detuneTo: inTune(), pan: rand(-0.6, -0.2), release: 0.5 });
    phrase('violin', S + 2.8, [[62, 3]], { peak: 0.006, pan: -0.45, release: 0.5 });
    phrase('viola', S + 0.4, [[57, 6.6]], { peak: 0.009, detune: out(), detuneTo: inTune(), release: 0.6 });
    phrase('viola', S + 2.3, [[62, 4.4]], { peak: 0.007, release: 0.5 });
    phrase('cello', S + 0.5, [[45, 6.5]], { peak: 0.012, detune: out(), detuneTo: inTune(), release: 0.6 });
    phrase('cello', S + 2.4, [[50, 4.4]], { peak: 0.009, release: 0.5 });
    phrase('cello', S + 3.5, [[43, 3.2]], { peak: 0.008, release: 0.5 });
    phrase('bass', S + 0.8, [[33, 6]], { peak: 0.015, detune: out(), detuneTo: inTune(), release: 0.6 });
    phrase('bass', S + 2.9, [[38, 3.6]], { peak: 0.011, release: 0.5 });
    for (let i = 0; i < 9; i++) noodle(S + 2 + rand(0, 4.4), 0.8);
    timp(S + 3.1, 45, 0.04);
    timp(S + 3.45, 45, 0.036);
    timp(S + 4.6, 50, 0.032);
  }

  /* ----- the house ----- */

  const side = () => (Math.random() < 0.5 ? -1 : 1);

  const SOUNDS = {
    // a cough somewhere in the stalls, sometimes two or three
    cough() {
      const d = spot(rand(-0.9, 0.9), rand(0.15, 0.85));
      const t = AC.currentTime + 0.05;
      const n = 1 + (Math.random() < 0.6 ? 1 : 0) + (Math.random() < 0.25 ? 1 : 0);
      const f = rand(380, 700);
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(0.24, 0.36);
        hiss(d, s, rand(0.16, 0.26), f * rand(1.4, 1.8), 0.9, 0.11 * (1 - i * 0.2), { attack: 0.008, freqTo: f });
        tone(d, s, 0.12, [[0, f * 0.32], [0.12, f * 0.26]], { type: 'sawtooth', peak: 0.012, attack: 0.006 });
      }
    },
    // a wooden seat taking someone's weight
    creak() {
      const d = spot(rand(-0.9, 0.9), rand(0.05, 0.7));
      const t = AC.currentTime + 0.05;
      const src = AC.createBufferSource();
      src.buffer = creakBuffer(rand(0.25, 0.7));
      const f = rand(380, 950);
      const g = gain(rand(0.5, 0.9));
      src.connect(filter('bandpass', f, 14)).connect(g);
      src.connect(filter('bandpass', f * rand(2.3, 2.9), 11)).connect(g);
      g.connect(d);
      src.start(t);
    },
    // a programme: paper crackling, a page turned
    rustle() {
      const d = spot(rand(-0.9, 0.9), rand(0.05, 0.6));
      const t = AC.currentTime + 0.05;
      const dur = rand(0.5, 1.4);
      const nz = AC.createBufferSource();
      nz.buffer = white;
      const g = gain(0);
      nz.connect(filter('highpass', 2600, 0.7)).connect(g).connect(d);
      const k = 18 + ((Math.random() * 30) | 0);
      const times = Array.from({ length: k }, () => t + Math.random() * dur).sort((a, b) => a - b);
      for (const s of times) {
        g.gain.setValueAtTime(rand(0.01, 0.05), s);
        g.gain.setTargetAtTime(0, s + 0.002, rand(0.004, 0.015));
      }
      hiss(d, t + dur * rand(0.2, 0.6), 0.28, 900, 0.7, 0.03, { attack: 0.1, freqTo: 2400 });
      nz.start(t, Math.random() * 2);
      nz.stop(t + dur + 0.2);
    },
    // someone walking down the aisle: heels on the boards, the boards answering
    steps() {
      const n = 5 + ((Math.random() * 7) | 0);
      const s = side();
      const d = spot(-0.7 * s, rand(0.1, 0.6), 0.7 * s, n * 0.52);
      const t = AC.currentTime + 0.05;
      const heel = AC.createOscillator();
      heel.frequency.value = 90;
      const hg = gain(0);
      heel.connect(hg).connect(d);
      const nz = AC.createBufferSource();
      nz.buffer = white;
      nz.loop = true;
      const ng = gain(0);
      nz.connect(filter('bandpass', 2100, 1.4)).connect(ng).connect(d);
      const bg = gain(0);
      nz.connect(filter('bandpass', rand(180, 260), 7)).connect(bg).connect(d);
      let st = t;
      for (let i = 0; i < n; i++) {
        const v = Math.sin(((i + 0.5) / n) * Math.PI) * 0.8 + 0.2;
        hg.gain.setValueAtTime(0.07 * v, st);
        hg.gain.setTargetAtTime(0.0001, st + 0.005, 0.03);
        heel.frequency.setValueAtTime(110, st);
        heel.frequency.exponentialRampToValueAtTime(58, st + 0.07);
        ng.gain.setValueAtTime(0.05 * v, st + 0.012);
        ng.gain.setTargetAtTime(0.0001, st + 0.015, 0.008);
        bg.gain.setValueAtTime(0.25 * v, st);
        bg.gain.setTargetAtTime(0.0001, st + 0.01, 0.05);
        st += rand(0.46, 0.56);
      }
      heel.start(t);
      nz.start(t, Math.random() * 2);
      heel.stop(st + 0.4);
      nz.stop(st + 0.4);
    },
    // a heavy door at the back of the stalls swings shut
    door() {
      const d = spot(rand(-0.9, 0.9), rand(0.55, 0.9));
      const t = AC.currentTime + 0.05;
      tone(d, t, 0.35, [[0, 75], [0.35, 42]], { peak: 0.09, attack: 0.006, release: 0.3 });
      hiss(d, t, 0.18, 260, 0.8, 0.08, { attack: 0.005, buf: brown, type: 'lowpass' });
      hiss(d, t + 0.09, 0.03, 3200, 2, 0.03, { attack: 0.002 });
    },
    // glasses at the foyer bar, through the doors
    clink() {
      const d = spot(rand(-0.9, -0.4), 0.85);
      const muff = filter('lowpass', 2600, 0.5);
      muff.connect(d);
      const t = AC.currentTime + 0.05;
      const n = 1 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const f = rand(2400, 3300);
        const s = t + i * rand(0.12, 0.6);
        for (const [r, a] of [
          [1, 1],
          [1.58, 0.6],
          [2.31, 0.35],
        ]) {
          tone(muff, s, 0.45, [[0, f * r], [0.45, f * r * 0.999]], { peak: 0.016 * a, attack: 0.003, release: 0.4 });
        }
      }
    },
    // someone in the pit tries a passage
    pit() {
      noodle();
    },
  };

  const CUES = {
    call1: () => callBell(1),
    call2: () => callBell(2),
    call3: () => callBell(3),
    tuning,
    applause: () => applause(6.5, 130, 0.085),
  };

  /* ----- scheduling ----- */

  const live = () => running && AC.state === 'running';
  const cue = (name) => document.dispatchEvent(new CustomEvent('op:cue', { detail: { cue: name, performing } }));

  function enter(i) {
    idx = i;
    phase = EVENING[i][0];
    mix(phase === 'call3' ? 7 : phase === 'interval' || phase === 'house' ? 5 : 2.5);
    if (live()) CUES[phase]?.();
    cue(phase);
    later(EVENING[i][1] * 1000, advance);
  }

  function advance() {
    if (!running) return;
    if (performing) {
      later(4000, advance); // the record is the performance: the evening waits
      return;
    }
    enter(idx + 1 < EVENING.length ? idx + 1 : LOOP_FROM);
  }

  function scheduleHouse() {
    if (!running) return;
    const [a, b] = performing ? [16, 34] : GAP[phase];
    later(rand(a, b) * 1000, scheduleHouse);
    if (!live()) return;
    const table = performing ? { creak: 2, cough: 1 } : { ...HOUSE[phase] };
    if (table.cough) table.cough *= COUGHS[season()] || 1;
    SOUNDS[pick(table)]?.();
  }

  const onChange = () => mix(3);
  document.addEventListener('rm:theme', onChange);

  return {
    start() {
      if (running) return;
      running = true;
      if (Date.now() - stoppedAt > 60000) idx = 0;
      startBeds();
      bus.gain.cancelScheduledValues(AC.currentTime);
      bus.gain.setTargetAtTime(1, AC.currentTime, 0.7);
      enter(idx);
      later(900, scheduleHouse);
      // the pit is already warming up, so the house is recognisable at once
      later(700, () => live() && !performing && MURMUR[phase] > 0.5 && noodle());
      // get the big applause ready while nothing much is happening
      later(6000, () => running && applauseBuffer(6.5, 130));
    },
    stop() {
      if (!running) return;
      running = false;
      stoppedAt = Date.now();
      clearAll();
      bus.gain.cancelScheduledValues(AC.currentTime);
      bus.gain.setTargetAtTime(0, AC.currentTime, 0.15);
      stopBeds();
      cue(null);
    },
    /** null while a record plays in the library: the house keeps quiet. */
    setPlace(id) {
      const next = !id;
      if (next === performing) return;
      performing = next;
      mix(performing ? 1.2 : 4);
      if (running) cue(phase);
    },
    /** The site mixer's handles: murmur, pit, bells, house (GainNodes, 1 = as designed). */
    channels,
    setLevel(name, v) {
      channels[name]?.gain.setTargetAtTime(Math.max(0, v), AC.currentTime, 0.1);
    },
    get phase() {
      return running ? phase : null;
    },
    /** For testing: play one sound by name, or jump to a phase of the evening. */
    play(kind) {
      if (!live()) return;
      if (SOUNDS[kind]) SOUNDS[kind]();
      else if (CUES[kind]) CUES[kind]();
    },
    cue(name) {
      const i = EVENING.findIndex(([p]) => p === name);
      if (!running || i < 0) return;
      clearAll();
      enter(i);
      later(900, scheduleHouse);
    },
  };
}
