// Singularity sound: deep drone, vooms, opening cues

// Seeded random numbers, 0..1
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A voom every 7–14 s
export function createVoomClock(seed = 1) {
  const r = rng(seed);
  let next = 7 + 7 * r();
  return {
    due(t) {
      if (t < next) return false;
      next = t + 7 + 7 * r();
      return true;
    },
  };
}

// Strength of a voom for a quick zoom, or 0
export function createZoomVoom({ window = 0.3, jump = 0.15, cooldown = 1.2 } = {}) {
  const hist = [];
  let last = -Infinity;
  return {
    feed(t, dist) {
      const L = Math.log(dist);
      hist.push([t, L]);
      while (hist[0][0] < t - window) hist.shift();
      if (t - last < cooldown) return 0;
      let span = 0;
      for (const [, l] of hist) span = Math.max(span, Math.abs(L - l));
      if (span <= jump) return 0;
      last = t;
      hist.length = 0;
      hist.push([t, L]);
      return Math.min(1, span / 0.6);
    },
  };
}

// Noise buffers: brown for rumble, white for whooshes
function noise(AC, seconds, brown, r) {
  const len = Math.ceil(AC.sampleRate * seconds);
  const buf = AC.createBuffer(1, len, AC.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = r() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = w;
  }
  return buf;
}

// Made-up 2.8 s space reverb
function impulse(AC, seconds = 2.8) {
  const len = Math.ceil(AC.sampleRate * seconds);
  const buf = AC.createBuffer(2, len, AC.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-3.5 * i) / AC.sampleRate);
  }
  return buf;
}

// planet tape gain (its RMS is 0.18)
const BED = 0.4;
// blizzard tape gain (its RMS is 0.024) and footsteps tape gain (a step peaks near 0.06)
const BLIZZARD = 8;
const STEPS = 5;

// how a step sounds by what is underfoot: speed, loudness and band of the crunch, the sinking after it, and [Hz, loudness, seconds] of whatever knocks beneath; steel soles ring on anything hard
const UNDER = {
  packed: { rate: 1.04, level: 1, low: 60, high: 15000 },
  deep: { rate: 0.86, level: 0.95, low: 30, high: 2600, sink: 0.4 },
  ice: { rate: 1.25, level: 0.07, low: 3200, high: 18000, knock: [[96, 0.16, 0.07]], ring: [[742, 0.075, 0.34], [1690, 0.05, 0.5], [2870, 0.03, 0.56], [4630, 0.012, 0.36]] },
  metal: { rate: 1.3, level: 0.05, low: 1800, high: 9000, knock: [[142, 0.24, 0.07]], ring: [[415, 0.1, 0.3], [1065, 0.075, 0.4], [2190, 0.03, 0.3], [3480, 0.012, 0.17]] },
  wood: { rate: 0.95, level: 0.05, low: 300, high: 2200, knock: [[118, 0.3, 0.12], [290, 0.1, 0.07]], ring: [[640, 0.1, 0.28], [1480, 0.055, 0.28], [2650, 0.016, 0.2]] },
  road: { rate: 1.22, level: 0.11, low: 900, high: 5200, knock: [[152, 0.24, 0.05]], ring: [[760, 0.05, 0.12], [1720, 0.028, 0.12], [3050, 0.01, 0.08]] },
  stone: { rate: 1.3, level: 0.06, low: 1400, high: 6500, knock: [[176, 0.2, 0.05]], ring: [[890, 0.075, 0.24], [2040, 0.045, 0.24], [3710, 0.016, 0.14]] },
};

// a tape's sound mixed down to one channel
function mono(buf) {
  const d = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const x = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] += x[i] / buf.numberOfChannels;
  }
  return d;
}

// where each step starts and ends on a footsteps tape, in seconds
export function stepSlices(buf) {
  const d = mono(buf);
  const sr = buf.sampleRate;
  const win = Math.round(sr * 0.01);
  const env = [];
  for (let i = 0; i + win <= d.length; i += win) {
    let s = 0;
    for (let j = i; j < i + win; j++) s += d[j] * d[j];
    env.push(Math.sqrt(s / win));
  }
  const sorted = [...env].sort((a, b) => a - b);
  const thr = Math.max(3 * (sorted[Math.floor(sorted.length / 2)] ?? 0), 0.08 * (sorted.at(-1) ?? 0), 1e-4);
  const starts = [];
  for (let k = 1; k < env.length; k++) {
    const t = k * 0.01;
    if (env[k] > thr && env[k - 1] <= thr && (!starts.length || t - starts.at(-1) > 0.15)) starts.push(t);
  }
  return starts
    .map((t, k) => [Math.max(0, t - 0.01), Math.min(t + 0.4, (starts[k + 1] ?? Infinity) - 0.015, buf.duration)])
    .filter(([a, b]) => b - a >= 0.08);
}

// seconds of silence before a tape's sound begins
function lead(buf) {
  const d = buf.getChannelData(0);
  let peak = 0;
  for (const v of d) peak = Math.max(peak, Math.abs(v));
  if (!peak) return 0;
  const i = d.findIndex((v) => Math.abs(v) > 0.05 * peak);
  return Math.max(0, i) / buf.sampleRate;
}

export function createCosmos(AC, out, { seed = 1, bed = null, wind: windTape = null, steps: stepsTape = null } = {}) {
  const r = rng(seed);
  // a tape given as a buffer or as a function that returns one
  const tapeOf = (x) => (typeof x === 'function' ? x() : x) ?? null;
  let sliced = null;
  // the last few recorded steps played, so none comes back soon
  const lately = [];
  const master = AC.createGain();
  master.connect(out);
  // a clock that can stand still, and whether it does
  const real = typeof AudioContext !== 'undefined' && AC instanceof AudioContext;
  let held = false;
  const dry = AC.createGain();
  dry.connect(master);
  const verb = AC.createConvolver();
  verb.buffer = impulse(AC);
  const wet = AC.createGain();
  wet.gain.value = 0.55;
  wet.connect(verb).connect(master);
  const brown = noise(AC, 4, true, rng(seed + 11));
  const white = noise(AC, 2, false, rng(seed + 12));
  const live = new Set();
  let running = true;
  let drone = null;
  let lastRumble = -Infinity;
  let wind = null;
  let hearth = null;
  // when the lake's ice next speaks
  let nextIce = 0;
  // when a tree next creaks and the mountains next sound, and the mine's own sounds while it has any
  let nextTree = 0;
  let nextFar = 0;
  let pit = null;
  let dive = null;

  // Starts a source now and forgets it when it ends
  const play = (src, at, until, offset) => {
    live.add(src);
    src.onended = () => live.delete(src);
    if (offset) src.start(at, offset);
    else src.start(at);
    if (until != null) src.stop(until);
    return src;
  };
  const osc = (type, f) => {
    const o = AC.createOscillator();
    o.type = type;
    o.frequency.value = f;
    return o;
  };
  const src = (buf, loop = true) => {
    const s = AC.createBufferSource();
    s.buffer = buf;
    s.loop = loop;
    return s;
  };
  // gain with an attack-and-fade envelope
  const env = (t0, peak, attack, dur) => {
    const g = AC.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    return g;
  };
  // sends a node to the dry and reverb paths
  const send = (node, wetAmount = 1) => {
    node.connect(dry);
    if (wetAmount === 1) node.connect(wet);
    else {
      const w = AC.createGain();
      w.gain.value = wetAmount;
      node.connect(w).connect(wet);
    }
    return node;
  };
  // a falling or rising sine
  const sweep = (t0, f0, f1, dur, peak, attack, dest) => {
    const o = osc('sine', f0);
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    o.connect(env(t0, peak, attack, dur)).connect(dest);
    play(o, t0, t0 + dur + 0.05);
  };
  // a noise band sweeping between two frequencies
  const whoosh = (t0, f0, f1, dur, peak, attack, dest, q = 1.2) => {
    const s = src(white);
    const bp = AC.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, t0);
    bp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    s.connect(bp).connect(env(t0, peak, attack, dur)).connect(dest);
    play(s, t0, t0 + dur + 0.05);
  };

  // one short dry crack around f Hz
  const crack = (t0, peak, f, dur, dest) => {
    const s = src(white, false);
    const bp = AC.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f;
    bp.Q.value = 1.4;
    s.connect(bp).connect(env(t0, peak, 0.001, dur)).connect(dest);
    play(s, t0, t0 + dur + 0.02, r() * 1.5);
  };

  return {
    get running() {
      return running;
    },
    // deep drone that breathes
    start() {
      if (!running || drone) return;
      const t0 = AC.currentTime;
      const g = AC.createGain();
      g.gain.setValueAtTime(0, t0);
      // the planet tape loops in place of the synth drone
      if (bed) {
        g.gain.setTargetAtTime(BED, t0, 0.8);
        send(g, 0.3);
        play(src(bed), t0).connect(g);
        drone = { g, bed: true };
        return;
      }
      g.gain.setTargetAtTime(0.16, t0, 0.8);
      send(g, 0.6);
      const o1 = osc('sine', 41.2);
      const o2 = osc('sine', 55);
      o2.detune.value = 6;
      const og = AC.createGain();
      og.gain.value = 0.5;
      o1.connect(og);
      o2.connect(og);
      og.connect(g);
      const n = src(brown);
      const lp = AC.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 120;
      lp.Q.value = 0.7;
      n.connect(lp).connect(g);
      const lfo = osc('sine', 0.11);
      const depth = AC.createGain();
      depth.gain.value = 40;
      lfo.connect(depth).connect(lp.frequency);
      [o1, o2, n, lfo].forEach((s) => play(s, t0));
      drone = { g, o1, o2 };
    },
    // closer is lower and louder
    setDist(d) {
      if (!drone) return;
      const t0 = AC.currentTime;
      if (drone.bed) {
        drone.g.gain.setTargetAtTime(Math.min(0.6, Math.max(0.25, BED * (16 / d) ** 0.3)), t0, 0.3);
        return;
      }
      const f = Math.min(1.3, Math.max(0.8, (d / 16) ** 0.15));
      drone.o1.frequency.setTargetAtTime(41.2 * f, t0, 0.3);
      drone.o2.frequency.setTargetAtTime(55 * f, t0, 0.3);
      drone.g.gain.setTargetAtTime(Math.min(0.3, Math.max(0.06, 0.16 * (16 / d) ** 0.3)), t0, 0.3);
    },
    // a deep passing whoosh
    voom(strength = 1, pan = 0) {
      if (!running) return;
      const t0 = AC.currentTime;
      const s = Math.min(1, Math.max(0.2, strength));
      const dur = 1.5 + 1.5 * s * (0.7 + 0.3 * r());
      const p = AC.createStereoPanner();
      p.pan.setValueAtTime(pan, t0);
      p.pan.linearRampToValueAtTime(-pan, t0 + dur);
      send(p);
      whoosh(t0, 400, 60, dur, 0.5 * s, dur * 0.35, p);
      sweep(t0, 80, 35, dur, 0.35 * s, dur * 0.3, p);
    },
    // sound for each part of the opening
    cue(name) {
      if (!running) return;
      const t0 = AC.currentTime;
      const bus = send(AC.createGain());
      if (name === 'pull') {
        whoosh(t0, 150, 1800, 0.8, 0.35, 0.75, bus, 0.9);
        sweep(t0, 60, 120, 0.8, 0.25, 0.7, bus);
      } else if (name === 'off') {
        sweep(t0, 90, 30, 0.5, 0.6, 0.01, bus);
        whoosh(t0, 3000, 2000, 0.04, 0.3, 0.003, bus, 0.7);
      } else if (name === 'warp') {
        whoosh(t0, 200, 2500, 1.6, 0.3, 1.0, bus);
        sweep(t0, 50, 160, 1.6, 0.2, 1.1, bus);
      } else if (name === 'arrive') {
        sweep(t0, 55, 28, 2.5, 0.7, 0.02, bus);
        whoosh(t0, 200, 60, 1.2, 0.4, 0.02, bus, 0.6);
      }
    },
    // deep rumble for the burst; false within 1 s of the last one
    rumble(strength = 1) {
      if (!running) return false;
      const t0 = AC.currentTime;
      if (t0 - lastRumble < 1) return false;
      lastRumble = t0;
      const s = Math.min(1, Math.max(0.2, strength));
      const n = src(brown);
      const lp = AC.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.4;
      lp.frequency.setValueAtTime(60, t0);
      lp.frequency.exponentialRampToValueAtTime(25, t0 + 2.5);
      n.connect(lp).connect(env(t0, 0.9 * s, 0.03, 2.5)).connect(send(AC.createGain(), 0.5));
      play(n, t0, t0 + 2.55);
      sweep(t0, 48, 26, 2.5, 0.5 * s, 0.02, send(AC.createGain(), 0.5));
      return true;
    },
    // a slow rising swell over the given seconds
    rise(seconds) {
      if (!running) return false;
      const t0 = AC.currentTime;
      const dur = Math.max(0.5, seconds);
      const bus = send(AC.createGain(), 0.8);
      sweep(t0, 30, 70, dur, 0.3, dur * 0.8, bus);
      whoosh(t0, 80, 600, dur, 0.18, dur * 0.85, bus, 0.8);
      return true;
    },
    // the dive: wind rising for 5 s, then the roar of entry peaking at 4.4 s; false when stopped
    descend() {
      if (!running) return false;
      const t0 = AC.currentTime;
      const w = src(white);
      const bp = AC.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(200, t0);
      bp.frequency.exponentialRampToValueAtTime(1400, t0 + 5);
      const wg = AC.createGain();
      wg.gain.setValueAtTime(0.0001, t0);
      wg.gain.exponentialRampToValueAtTime(0.05, t0 + 1.2);
      wg.gain.exponentialRampToValueAtTime(0.32, t0 + 5);
      wg.gain.exponentialRampToValueAtTime(0.0001, t0 + 6.4);
      w.connect(bp).connect(wg).connect(send(AC.createGain(), 0.4));
      play(w, t0, t0 + 6.5);
      const n = src(brown);
      const lp = AC.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.1;
      lp.frequency.setValueAtTime(70, t0 + 2.8);
      lp.frequency.exponentialRampToValueAtTime(180, t0 + 4.4);
      const ng = AC.createGain();
      ng.gain.setValueAtTime(0.0001, t0);
      ng.gain.setValueAtTime(0.0001, t0 + 2.8);
      ng.gain.exponentialRampToValueAtTime(0.9, t0 + 4.4);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 6.4);
      n.connect(lp).connect(ng).connect(send(AC.createGain(), 0.5));
      play(n, t0 + 2.8, t0 + 6.5);
      dive = { gains: [wg, ng], parts: [w, n], until: t0 + 6.5 };
      return true;
    },
    // fades out what is left of the dive in 0.3 s; false when none is playing
    skipDive() {
      if (!running || !dive || AC.currentTime >= dive.until) return false;
      const t0 = AC.currentTime;
      for (const g of dive.gains) {
        g.gain.cancelScheduledValues(t0);
        g.gain.setValueAtTime(g.gain.value, t0);
        g.gain.linearRampToValueAtTime(0, t0 + 0.3);
      }
      for (const s of dive.parts) s.stop(t0 + 0.35);
      dive = null;
      return true;
    },
    // the pod: 'burn' its engines braking, 'thud' its touchdown, 'hatch' the bolts and hiss of its door; 'boot' you starting up: a relay, two beeps and a rising hum; false when stopped
    pod(name) {
      if (!running) return false;
      const t0 = AC.currentTime + 0.01;
      const bus = send(AC.createGain(), 0.25);
      if (name === 'burn') {
        sweep(t0, 46, 62, 2.4, 0.42, 0.7, bus);
        whoosh(t0, 160, 520, 2.4, 0.5, 0.9, bus, 0.5);
        whoosh(t0, 1400, 2600, 2.3, 0.09, 1, bus, 0.7);
      } else if (name === 'thud') {
        sweep(t0, 82, 26, 0.9, 0.8, 0.02, bus);
        whoosh(t0, 900, 90, 0.5, 0.5, 0.02, bus, 0.6);
        whoosh(t0 + 0.12, 2400, 500, 1.6, 0.06, 0.2, bus, 0.5);
      } else if (name === 'boot') {
        whoosh(t0, 1800, 700, 0.05, 0.22, 0.005, bus, 3);
        for (const at of [0.3, 0.46]) sweep(t0 + at, 880, 880, 0.09, 0.07, 0.006, bus);
        sweep(t0 + 0.6, 48, 190, 2.4, 0.12, 0.9, bus);
        whoosh(t0 + 3.12, 5200, 900, 0.3, 0.16, 0.01, bus, 0.8);
      } else {
        for (const at of [0, 0.16, 0.31]) whoosh(t0 + at, 2100, 700, 0.07, 0.3, 0.008, bus, 3);
        whoosh(t0 + 0.4, 5200, 2600, 1.1, 0.12, 0.08, bus, 0.6);
        sweep(t0 + 0.45, 70, 120, 1.2, 0.16, 0.5, bus);
        sweep(t0 + 1.62, 95, 40, 0.35, 0.4, 0.01, bus);
      }
      return true;
    },
    // on the ground: the drone ducks and a muffled wind blows; false brings the wind away
    surface(on) {
      if (!running) return;
      const t0 = AC.currentTime;
      if (on) {
        if (drone) {
          drone.g.gain.cancelScheduledValues(t0);
          drone.g.gain.setValueAtTime(drone.g.gain.value, t0);
          drone.g.gain.linearRampToValueAtTime(0, t0 + 1);
        }
        if (wind) return;
        // the blizzard tape loops past its silent start, in place of the made-up wind
        const tape = tapeOf(windTape);
        if (tape) {
          const s = src(tape);
          const from = lead(tape);
          s.loopStart = from;
          s.loopEnd = tape.duration;
          const lp = AC.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 3000;
          const g = AC.createGain();
          g.gain.setValueAtTime(0, t0);
          g.gain.setTargetAtTime(BLIZZARD * 0.25, t0, 0.5);
          s.connect(lp).connect(g).connect(dry);
          wind = { g, lp, tape: true, parts: [play(s, t0, null, from)] };
          return;
        }
        const n = src(brown);
        const hp = AC.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 150;
        const hp2 = AC.createBiquadFilter();
        hp2.type = 'highpass';
        hp2.frequency.value = 150;
        const lp = AC.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 420;
        const swell = AC.createGain();
        const lfo = osc('sine', 0.07);
        const depth = AC.createGain();
        depth.gain.value = 0.35;
        lfo.connect(depth).connect(swell.gain);
        const g = AC.createGain();
        g.gain.setValueAtTime(0, t0);
        g.gain.setTargetAtTime(0.28, t0, 0.5);
        n.connect(hp).connect(hp2).connect(lp).connect(swell).connect(g).connect(dry);
        wind = { g, lp, parts: [play(n, t0), play(lfo, t0)] };
        return;
      }
      if (hearth) {
        hearth.g.gain.cancelScheduledValues(t0);
        hearth.g.gain.setTargetAtTime(0, t0, 0.15);
        hearth.bed.stop(t0 + 0.9);
        hearth = null;
      }
      if (pit) {
        for (const g of [pit.hum, pit.rails, pit.buzz]) g.gain.cancelScheduledValues(t0), g.gain.setTargetAtTime(0, t0, 0.15);
        for (const s of pit.parts) s.stop(t0 + 0.9);
        pit = null;
      }
      if (!wind) return;
      const { g, parts } = wind;
      wind = null;
      g.gain.cancelScheduledValues(t0);
      g.gain.setValueAtTime(g.gain.value, t0);
      g.gain.linearRampToValueAtTime(0, t0 + 0.6);
      for (const s of parts) s.stop(t0 + 0.65);
    },
    // the surface wind follows the weather: wind and gust 0..1 set its loudness and brightness; false when there is no wind
    weather({ wind: w = 0, gust = 0 } = {}) {
      if (!running || !wind) return false;
      const t0 = AC.currentTime;
      const wv = Math.min(1, Math.max(0, w));
      const gv = Math.min(1, Math.max(0, gust));
      if (wind.tape) {
        wind.g.gain.setTargetAtTime(BLIZZARD * (0.05 + 0.5 * wv), t0, 0.8);
        wind.lp.frequency.setTargetAtTime(1500 + 6500 * gv, t0, 0.5);
        return true;
      }
      wind.g.gain.setTargetAtTime(0.12 + 0.3 * wv, t0, 0.8);
      wind.lp.frequency.setTargetAtTime(300 + 900 * gv, t0, 0.5);
      return true;
    },
    // a footstep on deep or packed snow, ice or wood: one step from the footsteps tape, or squeaky noise grains near 1.2 kHz over the thump of the boot; side -1 is the left foot; false when stopped
    step({ run = false, ground = 'packed', side = 0 } = {}) {
      if (!running) return false;
      const t0 = AC.currentTime + 0.005;
      const u = UNDER[ground] ?? UNDER.packed;
      const strong = (run ? 1.5 : 1) * (0.91 + 0.18 * r());
      if (u.knock) {
        // what lies under the snow answers the boot
        for (const [f, level, dur] of u.knock) {
          const hz = f * (0.92 + 0.16 * r());
          const o = osc('sine', hz);
          o.frequency.setValueAtTime(hz, t0);
          o.frequency.exponentialRampToValueAtTime(hz * 0.72, t0 + dur);
          o.connect(env(t0, level * strong, 0.003, dur)).connect(dry);
          play(o, t0, t0 + dur + 0.02);
        }
        // the steel of the sole, heel then toe
        const pitch = 0.94 + 0.12 * r();
        for (const [late, part] of [[0, 1], [run ? 0.035 : 0.06, 0.45]])
          for (const [f, level, dur] of u.ring) {
            const o = osc('sine', f * pitch * (0.985 + 0.03 * r()));
            const e = env(t0 + late, level * strong * part * (0.75 + 0.5 * r()), 0.0015, dur);
            const pan = side && AC.createStereoPanner ? AC.createStereoPanner() : null;
            o.connect(e);
            if (pan) (pan.pan.value = 0.16 * side), e.connect(pan).connect(dry);
            else e.connect(dry);
            play(o, t0 + late, t0 + late + dur + 0.02);
          }
      }
      const tape = tapeOf(stepsTape);
      if (tape) {
        if (sliced?.tape !== tape) sliced = { tape, slices: stepSlices(tape) };
        const { slices } = sliced;
        if (!slices.length) return true;
        let k = Math.floor(r() * slices.length);
        for (let n = 0; n < slices.length && lately.includes(k); n++) k = (k + 1) % slices.length;
        lately.push(k);
        while (lately.length > Math.min(6, slices.length - 1)) lately.shift();
        const [a, b] = slices[k];
        // the crunch, and in deep snow a softer sinking after it
        const layer = (at, level, rate, low, high) => {
          const s = src(tape, false);
          s.playbackRate.value = rate;
          const dur = (b - a) / rate;
          const g = AC.createGain();
          g.gain.setValueAtTime(0, at);
          g.gain.linearRampToValueAtTime(level, at + 0.004);
          g.gain.setValueAtTime(level, at + Math.max(0.005, dur - 0.04));
          g.gain.linearRampToValueAtTime(0, at + dur);
          const hp = AC.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = low;
          const lp = AC.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = high;
          s.connect(hp).connect(lp).connect(g);
          const pan = side && AC.createStereoPanner ? AC.createStereoPanner() : null;
          if (pan) (pan.pan.value = 0.16 * side), g.connect(pan).connect(dry);
          else g.connect(dry);
          play(s, at, at + dur + 0.01, a);
        };
        const rate = (run ? 1.05 : 0.97) * u.rate * (0.92 + 0.16 * r());
        const top = u.high * (0.8 + 0.45 * r());
        layer(t0, STEPS * strong * u.level, rate, u.low, top);
        if (u.sink) layer(t0 + 0.02 + 0.03 * r(), STEPS * strong * u.sink * (0.7 + 0.6 * r()), rate * 0.8, 30, 0.5 * top);
        return true;
      }
      if (u.ring) return true;
      const bus = AC.createGain();
      bus.gain.value = run ? 1.5 : 1;
      bus.connect(dry);
      const grains = 6 + Math.floor(r() * 4);
      for (let i = 0; i < grains; i++) {
        const at = t0 + r() * (run ? 0.08 : 0.11);
        const s = src(white, false);
        const bp = AC.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 900 + 700 * r();
        bp.Q.value = 2 + 4 * r();
        s.connect(bp).connect(env(at, 0.25 + 0.35 * r(), 0.002, 0.012 + 0.02 * r())).connect(bus);
        play(s, at, at + 0.05, r() * 1.5);
      }
      const o = osc('sine', 110);
      o.frequency.setValueAtTime(110, t0);
      o.frequency.exponentialRampToValueAtTime(60, t0 + 0.09);
      o.connect(env(t0, 0.35, 0.004, 0.1)).connect(bus);
      play(o, t0, t0 + 0.13);
      return true;
    },
    // the lake's ice, level 0..1 by how near it is: groans, pings and far booms now and then as long as it is called, and cracks under a step of some weight; false when stopped
    ice(level = 0, weight = 0) {
      if (!running) return false;
      const k = Math.min(1, Math.max(0, level));
      const t0 = AC.currentTime + 0.01;
      if (k < 0.01) {
        nextIce = 0;
        return true;
      }
      // the bend of a sheet, high to low, and its echoes from the far shore
      const ping = (at, peak, hz, out) => {
        for (let i = 0; i < 4; i++) {
          const o = osc('sine', hz);
          const from = at + i * (0.13 + 0.05 * r()) * (i ? 1 : 0);
          const dur = 0.16 + 0.1 * i;
          o.frequency.setValueAtTime(hz * (1 - 0.12 * i), from);
          o.frequency.exponentialRampToValueAtTime(hz * 0.09, from + dur);
          o.connect(env(from, peak * 0.42 ** i, 0.002, dur)).connect(out);
          play(o, from, from + dur + 0.02);
        }
      };
      if (weight > 0 && r() < 0.3 * weight) {
        crack(t0, 0.35 * weight, 2600 + 2600 * r(), 0.02, dry);
        crack(t0 + 0.03 + 0.05 * r(), 0.2 * weight, 1500 + 1500 * r(), 0.03, dry);
        if (r() < 0.4) ping(t0 + 0.05, 0.05 * weight, 1500 + 900 * r(), send(AC.createGain()));
      }
      if (!nextIce) nextIce = t0 + 1 + 3 * r();
      if (t0 < nextIce) return true;
      nextIce = t0 + 5 + 15 * r() ** 1.5;
      const p = AC.createStereoPanner();
      p.pan.value = 1.6 * r() - 0.8;
      send(p, 1.4);
      const kind = r();
      if (kind < 0.42) ping(t0, 0.34 * k, 1900 + 1500 * r(), p);
      else if (kind < 0.78) {
        // a long groan: a rough low voice that slides and catches
        const dur = 1.6 + 1.8 * r();
        const f = 62 + 40 * r();
        const o = osc('sawtooth', f);
        o.frequency.setValueAtTime(f, t0);
        for (let i = 1; i <= 7; i++) o.frequency.linearRampToValueAtTime(f * (0.72 + 0.5 * r()), t0 + (dur * i) / 7);
        const bp = AC.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 5;
        bp.frequency.setValueAtTime(190 + 120 * r(), t0);
        bp.frequency.linearRampToValueAtTime(120 + 60 * r(), t0 + dur);
        o.connect(bp).connect(env(t0, 0.75 * k, dur * 0.3, dur)).connect(p);
        play(o, t0, t0 + dur + 0.05);
      } else {
        // a split running across the lake
        crack(t0, 0.3 * k, 900 + 500 * r(), 0.05, p);
        sweep(t0, 92, 30, 1.5, 0.8 * k, 0.012, p);
        whoosh(t0 + 0.02, 700, 90, 1.1, 0.12 * k, 0.03, p);
        ping(t0 + 0.12, 0.16 * k, 1500 + 600 * r(), p);
      }
      return true;
    },
    // a fire beside you, level 0..1 by how near it is: a low flutter, and crackles as long as it is called; false when stopped
    fire(level = 0) {
      if (!running) return false;
      const k = Math.min(1, Math.max(0, level));
      if (!hearth && k < 0.01) return true;
      const t0 = AC.currentTime;
      if (!hearth) {
        const g = AC.createGain();
        g.gain.value = 0;
        g.connect(dry);
        const lp = AC.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 380;
        const bed = src(brown);
        const flutter = AC.createGain();
        flutter.gain.value = 0.5;
        bed.connect(lp).connect(flutter).connect(g);
        hearth = { g, bed: play(bed, t0), next: t0 };
      }
      hearth.g.gain.setTargetAtTime(0.5 * k * k, t0, 0.3);
      // crackles are laid down half a second ahead
      while (k >= 0.01 && hearth.next < t0 + 0.5) {
        const at = Math.max(hearth.next, t0) + 0.01;
        const big = r() < 0.14;
        crack(at, (big ? 0.9 : 0.12 + 0.3 * r()), 1400 + 4200 * r(), big ? 0.05 : 0.008 + 0.018 * r(), hearth.g);
        hearth.next = at + 0.02 + 0.34 * r() ** 2.4;
      }
      return true;
    },
    // the wild round you, wind and wood (how close the trees stand) 0..1, for as long as it is called: trees creak and crack in a strong wind, and the mountains howl, rumble and let go of rock and snow; false when stopped
    wild({ wind: w = 0, wood = 0 } = {}) {
      if (!running) return false;
      const t0 = AC.currentTime + 0.01;
      const blow = Math.min(1, Math.max(0, (w - 0.2) / 0.55));
      if (!nextFar) (nextTree = t0 + 0.4 + 1.5 * r()), (nextFar = t0 + 6 + 5 * r());
      const spread = (wide) => {
        const p = AC.createStereoPanner();
        p.pan.value = wide * (2 * r() - 1);
        return p;
      };
      if (blow * wood > 0.02 && t0 >= nextTree) {
        nextTree = t0 + (0.5 + 4 * r() ** 1.7) / (0.35 + blow);
        const k = wood * (0.35 + 0.65 * blow);
        const p = send(spread(0.9), 0.35);
        if (r() < 0.08 + 0.3 * blow) {
          // a limb gives way, and drops its snow
          const n = 2 + Math.floor(4 * r());
          for (let i = 0, d = 0; i < n; i++, d += 0.02 + 0.09 * r()) crack(t0 + d, 0.75 * k * 0.7 ** i, 650 + 1500 * r(), 0.03 + 0.03 * r(), p);
          if (r() < 0.5) whoosh(t0 + 0.25, 1800, 300, 0.9, 0.16 * k, 0.3, p, 0.7), sweep(t0 + 1.05, 74, 38, 0.3, 0.3 * k, 0.01, p);
        } else {
          // a trunk working in the wind: wood that catches and slips, faster and slower
          const dur = 0.6 + 1.3 * r();
          const f = 15 + 16 * r();
          const o = osc('sawtooth', f);
          o.frequency.setValueAtTime(f, t0);
          for (let i = 1; i <= 5; i++) o.frequency.linearRampToValueAtTime(f * (0.7 + 1.7 * r()), t0 + (dur * i) / 5);
          const e = env(t0, 2.6 * k, 0.35 * dur, dur);
          e.connect(p);
          for (const hz of [330 + 160 * r(), 860 + 420 * r()]) {
            const bp = AC.createBiquadFilter();
            bp.type = 'bandpass';
            bp.Q.value = 9;
            bp.frequency.value = hz;
            o.connect(bp).connect(e);
          }
          play(o, t0, t0 + dur + 0.05);
        }
      }
      if (t0 < nextFar) return true;
      nextFar = t0 + (8 + 24 * r()) / (0.7 + 0.9 * w);
      const p = send(spread(0.8), 1.3);
      const k = 0.5 + 0.5 * w;
      const kind = r();
      if (kind < 0.3 + 0.35 * blow) {
        // the wind in a high pass
        const dur = 3.5 + 3 * r();
        const s = src(brown);
        const bp = AC.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 13;
        const f = 240 + 170 * r();
        bp.frequency.setValueAtTime(f, t0);
        bp.frequency.linearRampToValueAtTime(f * (1.5 + 0.6 * r()), t0 + 0.45 * dur);
        bp.frequency.linearRampToValueAtTime(f * 0.85, t0 + dur);
        s.connect(bp).connect(env(t0, 1.5 * k, 0.45 * dur, dur)).connect(p);
        play(s, t0, t0 + dur + 0.05);
      } else {
        // rock coming down a face, or a slab of snow letting go
        const rock = kind < 0.8;
        const dur = rock ? 2.6 + 2 * r() : 4 + 2 * r();
        const s = src(brown);
        const lp = AC.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(rock ? 170 : 90, t0);
        lp.frequency.linearRampToValueAtTime(rock ? 80 : 240, t0 + 0.6 * dur);
        s.connect(lp).connect(env(t0, 0.85 * k, rock ? 0.12 : 0.4 * dur, dur)).connect(p);
        play(s, t0, t0 + dur + 0.05);
        if (rock) for (let i = 0; i < 14; i++) crack(t0 + 0.75 * dur * r() ** 1.6, (0.05 + 0.13 * r()) * k, 260 + 700 * r(), 0.03 + 0.05 * r(), p);
        else sweep(t0, 58, 27, 1.1, 0.5 * k, 0.02, p);
      }
      return true;
    },
    // the old mine, for as long as it is called: its lift's chain and rails by pace, the cave's hum and drips by below, the cathedral's bell by church, and a tunnel's timber and tubes by dug, each 0..1; false when stopped
    mine({ pace = 0, below = 0, church = 0, dug = 0 } = {}) {
      if (!running) return false;
      if (!pit && pace < 0.01 && below < 0.01 && dug < 0.01) return true;
      const t0 = AC.currentTime;
      if (!pit) {
        const quiet = () => {
          const g = AC.createGain();
          g.gain.value = 0;
          return g;
        };
        const [hum, rails, buzz] = [quiet(), quiet(), quiet()];
        const parts = [];
        for (const [hz, k] of [[41, 1], [61.7, 0.45], [82.6, 0.2]]) {
          const o = osc('sine', hz);
          const g = AC.createGain();
          g.gain.value = k;
          o.connect(g).connect(hum);
          parts.push(play(o, t0));
        }
        for (const [hz, k] of [[120, 1], [240.6, 0.5], [361, 0.16]]) {
          const o = osc('triangle', hz);
          const g = AC.createGain();
          g.gain.value = k;
          o.connect(g).connect(buzz);
          parts.push(play(o, t0));
        }
        buzz.connect(dry);
        const bp = AC.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 0.8;
        bp.frequency.value = 200;
        const bed = src(brown);
        bed.connect(bp).connect(rails);
        parts.push(play(bed, t0));
        hum.connect(dry);
        send(rails, 0.5);
        pit = { hum, rails, buzz, bp, parts, link: t0, drip: t0 + 0.3, bell: t0 + 9 + 12 * r(), groan: t0 + 2 + 3 * r() };
      }
      pit.hum.gain.setTargetAtTime(0.09 * below + 0.05 * church, t0, 0.8);
      pit.buzz.gain.setTargetAtTime(0.0045 * dug, t0, 0.6);
      // the rock leaning on the timber: a long low groan, a tick or two, grit running down
      if (dug > 0.1 && t0 > pit.groan) {
        pit.groan = t0 + 9 + 22 * r();
        const out = send(AC.createGain(), 1.2);
        const f = 62 + 50 * r();
        sweep(t0 + 0.02, f, f * (0.72 + 0.2 * r()), 1.6 + 1.4 * r(), 0.12 * dug, 0.25, out);
        for (let i = 0; i < 2 + 3 * r(); i++) crack(t0 + 0.2 + 1.5 * r(), (0.05 + 0.1 * r()) * dug, 700 + 900 * r(), 0.02, out);
        if (r() < 0.5) for (let i = 0; i < 9; i++) crack(t0 + 1.2 + 0.08 * i + 0.05 * r(), 0.03 * dug * r(), 2600 + 2400 * r(), 0.012, out);
      }
      pit.rails.gain.setTargetAtTime(0.75 * pace, t0, 0.12);
      pit.bp.frequency.setTargetAtTime(130 + 260 * pace, t0, 0.2);
      // the links over the wheel, and the shoes knocking on the rails
      while (pace > 0.03 && pit.link < t0 + 0.5) {
        const at = Math.max(pit.link, t0) + 0.005;
        const out = send(AC.createGain(), 0.4);
        crack(at, 0.09 + 0.16 * r(), 2300 + 2200 * r(), 0.014, out);
        if (r() < 0.45) sweep(at, 1750 + 900 * r(), 1500, 0.07, 0.03, 0.002, out);
        if (r() < 0.16) sweep(at, 150, 62, 0.12, 0.3, 0.004, out), crack(at, 0.2, 520, 0.03, out);
        pit.link = at + (0.05 + 0.05 * r()) / (0.25 + 0.75 * pace);
      }
      // water falling from the roof into pools
      while (below > 0.1 && pit.drip < t0 + 0.5) {
        const at = Math.max(pit.drip, t0) + 0.005;
        const p = AC.createStereoPanner();
        p.pan.value = 1.8 * r() - 0.9;
        send(p, 1.6);
        const f = 700 + 900 * r();
        sweep(at, f, f * 1.9, 0.07, (0.03 + 0.08 * r()) * below, 0.004, p);
        if (r() < 0.4) sweep(at + 0.09, f * 1.3, f * 2.1, 0.05, 0.03 * below, 0.004, p);
        pit.drip = at + 0.15 + 2.4 * r() ** 2;
      }
      if (below > 0.1 && t0 > pit.bell) {
        pit.bell = t0 + 38 + 34 * r();
        const out = send(AC.createGain(), 1.8);
        const k = 0.35 + 0.65 * church;
        for (const [part, level, dur] of [[0.5, 0.5, 7], [1, 0.42, 5.5], [1.19, 0.3, 4], [1.5, 0.18, 3], [2, 0.2, 2.6], [2.74, 0.1, 1.4]]) sweep(t0 + 0.01, 104 * part, 103.6 * part, dur, 0.4 * k * level, 0.006, out);
      }
      return true;
    },
    // the cage setting off ('go') or landing ('stop'); false when stopped
    lift(name) {
      if (!running) return false;
      const t0 = AC.currentTime + 0.01;
      const out = send(AC.createGain(), 0.7);
      if (name === 'go') {
        crack(t0, 0.7, 1900, 0.03, out);
        sweep(t0, 640, 590, 0.35, 0.12, 0.002, out);
        sweep(t0 + 0.28, 120, 46, 0.4, 0.6, 0.008, out);
        for (let i = 0; i < 7; i++) crack(t0 + 0.3 + 0.05 * i + 0.04 * r(), 0.4 * 0.8 ** i, 2100 + 1600 * r(), 0.02, out);
      } else {
        sweep(t0, 96, 31, 0.7, 0.9, 0.006, out);
        crack(t0, 0.6, 420, 0.07, out);
        for (let i = 0; i < 6; i++) crack(t0 + 0.08 + 0.09 * i + 0.05 * r(), 0.3 * 0.7 ** i, 1700 + 1500 * r(), 0.02, out);
        whoosh(t0 + 0.05, 900, 200, 0.9, 0.1, 0.05, out, 0.6);
      }
      return true;
    },
    // dry wood breaking; false when stopped
    snap() {
      if (!running) return false;
      const t0 = AC.currentTime + 0.005;
      for (const [d, k] of [[0, 0.5], [0.028 + 0.02 * r(), 0.3], [0.11 + 0.05 * r(), 0.16]]) crack(t0 + d, k, 1100 + 1500 * r(), 0.03, dry);
      return true;
    },
    // holds every sound where it is, or lets them go on
    pause(on) {
      if (!running || held === on) return;
      held = on;
      const t0 = AC.currentTime;
      master.gain.cancelScheduledValues(t0);
      if (on) {
        master.gain.setTargetAtTime(0, t0, 0.03);
        if (real) setTimeout(() => held && AC.suspend().catch(() => {}), 160);
      } else {
        if (real) AC.resume().catch(() => {});
        master.gain.setTargetAtTime(1, t0, 0.05);
      }
    },
    // fades out, then stops everything
    stop(fade = 0.4) {
      if (!running) return;
      this.pause(false);
      running = false;
      const t0 = AC.currentTime;
      master.gain.cancelScheduledValues(t0);
      master.gain.setValueAtTime(master.gain.value, t0);
      master.gain.linearRampToValueAtTime(0, t0 + fade);
      for (const s of live) {
        try {
          s.stop(t0 + fade + 0.05);
        } catch {
          /* already stopped */
        }
      }
      setTimeout(() => master.disconnect(), (fade + 0.3) * 1000);
    },
  };
}
