// Red Rocks: an open-air evening between two rocks — crowd, sound check, wind, applause, wren and crickets

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (table) => {
  const keys = Object.keys(table);
  let r = Math.random() * keys.reduce((s, k) => s + table[k], 0);
  for (const k of keys) if ((r -= table[k]) <= 0) return k;
  return keys[0];
};
const theme = () => (document.documentElement.getAttribute('data-theme') === 'night' ? 'night' : 'day');
const season = () => document.documentElement.getAttribute('data-season') || 'summer';
const evening = () => {
  let h = 20;
  try {
    h = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', hour: 'numeric', hourCycle: 'h23' }).format(new Date());
  } catch {
    /* no time zones: assume a show night */
  }
  return h >= 17 || h < 1;
};

export function createAmphitheatre(AC, out, mix) {
  const busOf = (name) => {
    if (mix) return mix.bus(name, out);
    const g = AC.createGain();
    g.connect(out);
    return g;
  };
  const gain = (v, dest) => {
    const g = AC.createGain();
    g.gain.value = v;
    if (dest) g.connect(dest);
    return g;
  };
  const filter = (type, f, q = 0.7) => {
    const b = AC.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };

  // start, stop and the duck act on these
  const fades = [gain(0, busOf('scene')), gain(0, busOf('wind')), gain(0, busOf('wildlife'))];
  const [fScene, fWind, fWild] = fades;
  const channels = { crowd: gain(1, fScene), stage: gain(1, fScene), wind: gain(1, fWind), wildlife: gain(1, fWild) };

  /* ----- noise and the space between the rocks ----- */

  const noise = (sec, brown) => {
    const n = Math.round(AC.sampleRate * sec);
    const buf = AC.createBuffer(1, n, AC.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return buf;
  };
  const white = noise(4);
  const brown = noise(6, true);

  const tailIR = (() => {
    const n = Math.round(AC.sampleRate * 1.2);
    const buf = AC.createBuffer(2, n, AC.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (AC.sampleRate * 0.28));
    }
    return buf;
  })();

  /** A way in that slaps back off Creation Rock and Ship Rock, then fades into the open air. */
  function rocks(dest, wet = 1) {
    const input = gain(1, dest);
    for (const [t, pan, g] of [[0.09, -0.7, 0.3], [0.14, 0.7, 0.22]]) {
      const d = AC.createDelay(1);
      d.delayTime.value = t;
      const lp = filter('lowpass', 2500);
      const p = AC.createStereoPanner();
      p.pan.value = pan;
      input.connect(d);
      d.connect(lp);
      lp.connect(gain(g * wet, p));
      p.connect(dest);
    }
    const conv = AC.createConvolver();
    conv.buffer = tailIR;
    input.connect(gain(0.16 * wet, conv));
    conv.connect(dest);
    return input;
  }
  const stageIn = rocks(channels.stage);
  const crowdIn = rocks(channels.crowd, 0.5);
  const wildIn = rocks(channels.wildlife, 0.6);

  /* ----- the beds: the crowd talking and the wind over the rock ----- */

  let beds = [];
  function startBeds() {
    if (beds.length) return;
    const t = AC.currentTime;
    const crowd = gain(0, crowdIn);
    crowd.gain.setTargetAtTime(evening() ? 0.085 : 0.045, t, 0.8);
    const crowdNodes = [];
    for (const [f, rate, off] of [[320, 3.1, 0], [720, 4.3, 1.3], [1250, 5.7, 2.6]]) {
      const src = AC.createBufferSource();
      src.buffer = white;
      src.loop = true;
      const amp = gain(0.5, crowd);
      const lfo = AC.createOscillator();
      lfo.frequency.value = rate;
      lfo.connect(gain(0.35, amp.gain));
      src.connect(filter('bandpass', f, 1.1)).connect(amp);
      src.start(t, off);
      lfo.start(t);
      crowdNodes.push(src, lfo);
    }
    const swell = AC.createOscillator();
    swell.frequency.value = 0.06;
    swell.connect(gain(0.02, crowd.gain));
    swell.start(t);
    crowdNodes.push(swell);
    beds.push({ out: crowd, nodes: crowdNodes });

    const air = gain(0, channels.wind);
    air.gain.setTargetAtTime(0.032, t, 1.2);
    const src = AC.createBufferSource();
    src.buffer = brown;
    src.loop = true;
    src.connect(filter('bandpass', 380, 0.6)).connect(air);
    const windNodes = [src];
    for (const [f, d] of [[0.05, 0.012], [0.13, 0.008]]) {
      const lfo = AC.createOscillator();
      lfo.frequency.value = f;
      lfo.connect(gain(d, air.gain));
      lfo.start(t);
      windNodes.push(lfo);
    }
    src.start(t);
    beds.push({ out: air, nodes: windNodes });
  }

  function stopBeds() {
    const t = AC.currentTime;
    for (const b of beds) {
      b.out.gain.cancelScheduledValues(t);
      b.out.gain.setTargetAtTime(0, t, 0.15);
      for (const n of b.nodes) {
        try {
          n.stop(t + 1.5);
        } catch {
          /* already stopped */
        }
      }
    }
    beds = [];
  }

  /* ----- one-shots ----- */

  function kick(t, peak) {
    const o = AC.createOscillator();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
    const g = gain(0, stageIn);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.4);
  }

  // the crew checks the kick, three times, then a bass note
  function check() {
    const t = AC.currentTime + 0.05;
    for (let k = 0; k < 3; k++) kick(t + k * 0.55, 0.15);
    const b = AC.createOscillator();
    b.type = 'sawtooth';
    b.frequency.value = 41.2;
    const g = gain(0, stageIn);
    const at = t + 1.9;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.08, at + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
    b.connect(filter('lowpass', 220)).connect(g);
    b.start(at);
    b.stop(at + 1.5);
  }

  // hands clapping: rising, then dying away
  function applause(dur = 4) {
    const n = Math.round(AC.sampleRate * dur);
    const buf = AC.createBuffer(2, n, AC.sampleRate);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);
    const claps = Math.round(dur * 40);
    for (let k = 0; k < claps; k++) {
      const u = Math.random();
      const at = Math.floor(n * (0.15 + 0.85 * Math.sqrt(u) * (1 - 0.6 * u)));
      const len = Math.round(AC.sampleRate * rand(0.004, 0.009));
      const amp = rand(0.3, 1) * Math.sin(Math.PI * (at / n)) ** 0.7;
      const pan = Math.random();
      for (let i = 0; i < len && at + i < n; i++) {
        const v = (Math.random() * 2 - 1) * amp * Math.exp(-i / (len * 0.3));
        L[at + i] += v * (1 - pan);
        R[at + i] += v * pan;
      }
    }
    const src = AC.createBufferSource();
    src.buffer = buf;
    const g = gain(0.09, crowdIn);
    src.connect(filter('highpass', 800)).connect(g);
    src.start(AC.currentTime + 0.05);
  }

  // a canyon wren: clear notes falling down the scale, slowing at the end
  function wren() {
    const p = AC.createStereoPanner();
    p.pan.value = rand(-0.6, 0.6);
    p.connect(wildIn);
    let t = AC.currentTime + 0.05;
    const notes = 8 + Math.floor(Math.random() * 3);
    for (let k = 0; k < notes; k++) {
      const f = 4500 * Math.pow(2000 / 4500, k / (notes - 1));
      const o = AC.createOscillator();
      o.frequency.setValueAtTime(f * 1.08, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
      const g = gain(0, p);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.12);
      t += 0.09 + (k / notes) * 0.08;
    }
  }

  // crickets in the junipers: three quick pulses, again and again
  function crickets(dur = 3) {
    const t0 = AC.currentTime + 0.05;
    const o = AC.createOscillator();
    o.frequency.value = 4600;
    const g = gain(0, wildIn);
    g.gain.setValueAtTime(0, t0);
    for (let c = 0; c < dur / 0.5; c++) {
      for (let k = 0; k < 3; k++) {
        const t = t0 + c * 0.5 + k * 0.045;
        g.gain.setValueAtTime(0.02, t);
        g.gain.setValueAtTime(0, t + 0.025);
      }
    }
    o.connect(g);
    o.start(t0);
    o.stop(t0 + dur);
  }

  // a gust coming down off the rocks
  function gust() {
    const t = AC.currentTime + 0.05;
    const src = AC.createBufferSource();
    src.buffer = brown;
    const bp = filter('bandpass', 300, 0.8);
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.linearRampToValueAtTime(620, t + 1.6);
    bp.frequency.linearRampToValueAtTime(340, t + 3.5);
    const g = gain(0, channels.wind);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.1, t + 1.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    src.connect(bp).connect(g);
    src.start(t, rand(0, 2));
    src.stop(t + 3.6);
  }

  const SOUNDS = { check, applause, wren, crickets, gust };

  /* ----- scheduling ----- */

  let running = false;
  let ducked = false;
  const timers = new Set();
  const later = (ms, fn) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };
  const live = () => running && AC.state === 'running';
  const table = () => {
    if (theme() === 'day') return { check: 2, applause: 1, wren: 2, gust: 2 };
    const warm = season() === 'summer' || season() === 'autumn';
    return { check: 1, applause: 2, gust: 1, ...(warm ? { crickets: 2 } : {}) };
  };
  function next() {
    later(rand(6, 20) * 1000, () => {
      if (!running) return;
      if (live()) SOUNDS[pick(table())]();
      next();
    });
  }
  const fadeTo = (v, tc) => {
    const t = AC.currentTime;
    for (const f of fades) {
      f.gain.cancelScheduledValues(t);
      f.gain.setTargetAtTime(v, t, tc);
    }
  };

  return {
    start() {
      if (running) return;
      running = true;
      startBeds();
      fadeTo(ducked ? 0.3 : 1, 0.5);
      later(1200, () => live() && check());
      next();
    },
    stop() {
      if (!running) return;
      running = false;
      for (const id of timers) clearTimeout(id);
      timers.clear();
      fadeTo(0, 0.15);
      stopBeds();
    },
    /** null while a record or a film plays elsewhere: the rocks go quiet. */
    setPlace(id) {
      ducked = !id;
      if (running) fadeTo(ducked ? 0.3 : 1, 0.4);
    },
    /** For testing and for the page: one sound by name. */
    play(kind) {
      if (running) SOUNDS[kind]?.();
    },
    channels,
    get running() {
      return running;
    },
    get beds() {
      return beds.length;
    },
  };
}

createAmphitheatre.channels = ['scene', 'wind', 'wildlife'];
