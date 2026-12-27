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

// the horns' two tunes: seconds to a beat, and each note with its beats
const CHIMES = {
  morning: [0.4, [[72, 1], [76, 1], [79, 1.5], [76, 0.5], [74, 1], [76, 1], [72, 2], [69, 1], [72, 1], [74, 1], [67, 1], [72, 3]]],
  evening: [0.62, [[64, 1], [67, 1], [69, 2], [72, 1], [69, 1], [67, 2], [64, 1], [62, 1], [64, 3], [67, 1], [69, 1], [72, 1.5], [74, 0.5], [72, 1], [69, 1], [67, 1], [64, 1], [62, 1.5], [60, 0.5], [60, 3]]],
};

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
  earth: { rate: 0.92, level: 0.16, low: 90, high: 1700, knock: [[84, 0.2, 0.09]], ring: [[620, 0.012, 0.08]] },
  stone: { rate: 1.3, level: 0.06, low: 1400, high: 6500, knock: [[176, 0.2, 0.05]], ring: [[890, 0.075, 0.24], [2040, 0.045, 0.24], [3710, 0.016, 0.14]] },
};

// the tune the manor's instruments know: [note, beats], and its bass by the bar; and the radio station's call
const TUNE = [[62, 1], [65, 1], [69, 1], [73, 1.5], [69, 0.5], [64, 1], [74, 1], [70, 1], [67, 1], [69, 3], [65, 1], [69, 1], [74, 1], [76, 1.5], [73, 0.5], [69, 1], [74, 1], [70, 1], [64, 1], [62, 3]];
const BASS = [[50, 57, 65], [45, 57, 61], [43, 55, 62], [50, 57, 65], [46, 58, 62], [45, 55, 61], [43, 57, 61], [38]];
const CALL = '-.-. .--. ----.';

// floors with a recording of their own, and the beds that go round while you are where they sound: how loud each is played (their RMS: 0.13, 0.11, 0.009, 0.007); the tubes' buzz at half of what it would be
const SOLES = { stone: 'stoneSteps', wood: 'woodSteps' };
const BEDS = { church: 0.34, servers: 0.24, caveWind: 4.5, buzz: 1.4 };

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

// the steps on a floor's recording, each with its loudest moment, without the faint ones: [from, to, peak]
export function soleSlices(buf) {
  const d = mono(buf);
  const all = stepSlices(buf).map(([a, b]) => [a, b, d.subarray(Math.floor(a * buf.sampleRate), Math.floor(b * buf.sampleRate)).reduce((m, v) => Math.max(m, Math.abs(v)), 0)]);
  const mid = all.map((s) => s[2]).sort((a, b) => a - b)[all.length >> 1] ?? 0;
  return all.filter((s) => s[2] > 0.45 * mid);
}

// a door's recording cut at its longest hush: [from, to] in seconds of its opening, and of its falling shut
export function doorSlices(buf) {
  const d = mono(buf);
  const win = Math.round(buf.sampleRate * 0.02);
  const env = [];
  for (let i = 0; i + win <= d.length; i += win) env.push(d.subarray(i, i + win).reduce((m, v) => Math.max(m, Math.abs(v)), 0));
  const peak = Math.max(...env, 0);
  const loud = env.flatMap((v, k) => (v > 0.07 * peak ? [k] : []));
  if (loud.length < 2) return null;
  let cut = 1;
  for (let k = 2; k < loud.length; k++) if (loud[k] - loud[k - 1] > loud[cut] - loud[cut - 1]) cut = k;
  const slam = loud.slice(cut).find((k) => env[k] > 0.3 * peak) ?? loud[cut];
  return { open: [Math.max(0, loud[0] * 0.02 - 0.01), loud[cut - 1] * 0.02 + 0.2], shut: [slam * 0.02 - 0.01, buf.duration] };
}

// how fast and how bright a door's recording plays for what the door is made of
const LEAF = { wood: [1, 9000], metal: [0.84, 12000], great: [0.62, 6400], plastic: [1.2, 2600] };

// seconds of silence before a tape's sound begins
function lead(buf) {
  const d = buf.getChannelData(0);
  let peak = 0;
  for (const v of d) peak = Math.max(peak, Math.abs(v));
  if (!peak) return 0;
  const i = d.findIndex((v) => Math.abs(v) > 0.05 * peak);
  return Math.max(0, i) / buf.sampleRate;
}

export function createCosmos(AC, out, { seed = 1, bed = null, wind: windTape = null, steps: stepsTape = null, door: doorTape = null, later = () => null } = {}) {
  const r = rng(seed);
  // a tape given as a buffer or as a function that returns one
  const tapeOf = (x) => (typeof x === 'function' ? x() : x) ?? null;
  let sliced = null;
  let hinged = null;
  // the last few recorded steps played, so none comes back soon
  const lately = [];
  // the floors' recordings cut into steps, the beds that sound now, and the tubes that are starting
  const soles = new Map();
  const beds = new Map();
  let starting = null;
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
  let station = null;
  let tuneTill = 0;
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
    // the pod: 'burn' its engines braking, 'thud' its touchdown, 'hatch' the bolts and hiss of its door; 'boot' you starting up: a relay, a high beep and a low one, and a rising hum; 'picture' your eyes switching on; false when stopped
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
        for (const [at, hz, long] of [[0.3, 2000, 0.09], [0.41, 1000, 0.17]]) sweep(t0 + at, hz, hz, long, 0.045, 0.004, bus);
        sweep(t0 + 0.6, 48, 190, 2.4, 0.12, 0.9, bus);
      } else if (name === 'picture') {
        whoosh(t0, 5200, 900, 0.3, 0.16, 0.01, bus, 0.8);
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
      if (station) {
        station.g.gain.cancelScheduledValues(t0);
        station.g.gain.setTargetAtTime(0, t0, 0.15);
        for (const s of station.parts) s.stop(t0 + 0.9);
        station = null;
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
      const own = SOLES[ground] && later(SOLES[ground]);
      if (own) {
        const cut = soles.get(own) ?? soles.set(own, { steps: soleSlices(own), last: [] }).get(own);
        if (cut.steps.length) {
          let k = Math.floor(r() * cut.steps.length);
          for (let n = 0; n < cut.steps.length && cut.last.includes(k); n++) k = (k + 1) % cut.steps.length;
          cut.last.push(k);
          while (cut.last.length > Math.min(6, cut.steps.length - 2)) cut.last.shift();
          const [a, b, peak] = cut.steps[k];
          const s = src(own, false);
          s.playbackRate.value = (run ? 1.07 : 1) * (0.94 + 0.12 * r());
          const end = t0 + (b - a) / s.playbackRate.value;
          const g = AC.createGain();
          g.gain.setValueAtTime((0.3 * strong) / peak, t0);
          g.gain.setValueAtTime((0.3 * strong) / peak, Math.max(t0, end - 0.05));
          g.gain.linearRampToValueAtTime(0, end);
          const pan = side && AC.createStereoPanner ? AC.createStereoPanner() : null;
          if (pan) (pan.pan.value = 0.16 * side), s.connect(g).connect(pan).connect(dry);
          else s.connect(g).connect(dry);
          play(s, t0, end + 0.01, a);
          return true;
        }
      }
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
      pit.buzz.gain.setTargetAtTime(beds.has('buzz') ? 0 : 0.0045 * dug, t0, 0.6);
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
    // the recorded beds of where you are, each 0..1, for as long as it is called: the cathedral, its servers, the wind in the cave, tubes that burn near you
    beds(levels = {}) {
      if (!running) return false;
      const t0 = AC.currentTime;
      for (const [name, loud] of Object.entries(BEDS)) {
        const k = Math.min(1, Math.max(0, levels[name] ?? 0));
        let b = beds.get(name);
        if (!b) {
          const tape = k > 0.01 ? later(name) : null;
          if (!tape) continue;
          const g = AC.createGain();
          g.gain.value = 0;
          const s = src(tape);
          s.connect(g).connect(dry);
          beds.set(name, (b = { g, s: play(s, t0), still: null }));
        }
        b.g.gain.setTargetAtTime(loud * k, t0, name === 'buzz' ? 0.25 : 1.1);
        b.still = k > 0.01 ? null : (b.still ?? t0);
        // long silent, it is let go
        if (b.still !== null && t0 - b.still > 9) (b.s.stop(), b.g.disconnect(), beds.delete(name));
      }
      return true;
    },
    // strip lights switched on, flickering as they catch, or off
    tubes(on) {
      if (!running) return false;
      const t0 = AC.currentTime + 0.005;
      if (starting) starting.g.gain.setTargetAtTime(0, t0, 0.03), (starting = null);
      const tape = on ? later('tubeStart') : null;
      if (!tape) return true;
      const g = AC.createGain();
      const long = Math.min(9, tape.duration - 0.1);
      g.gain.setValueAtTime(2.6, t0);
      g.gain.setValueAtTime(2.6, t0 + long - 3);
      g.gain.linearRampToValueAtTime(0, t0 + long);
      const s = src(tape, false);
      s.connect(g).connect(dry);
      play(s, t0, t0 + long + 0.02);
      starting = { g };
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
    // the manor's piano or organ: a short slow waltz in a minor key; false while one is still playing
    tune(of = 'piano') {
      if (!running || AC.currentTime < tuneTill) return false;
      const beat = of === 'organ' ? 0.56 : 0.47;
      const t0 = AC.currentTime + 0.05;
      const out = send(AC.createGain(), of === 'organ' ? 1.5 : 0.8);
      const note = (n, from, long, k) => {
        const f = 440 * 2 ** ((n - 69) / 12);
        const t = t0 + from * beat;
        const dur = of === 'organ' ? long * beat + 0.12 : Math.max(1.3, long * beat * 1.7) * (n < 55 ? 1.5 : 1);
        for (const [m, a] of of === 'organ' ? [[0.5, 0.5], [1, 1], [2, 0.6], [3, 0.24], [4, 0.3], [8, 0.08]] : [[1, 1], [2.002, 0.5], [3.007, 0.26], [4.015, 0.14], [5.03, 0.07], [7.05, 0.03]]) {
          const o = osc('sine', f * m);
          const g = AC.createGain();
          g.gain.setValueAtTime(0, t);
          if (of === 'organ') {
            g.gain.linearRampToValueAtTime(0.05 * k * a, t + 0.05);
            g.gain.setValueAtTime(0.05 * k * a, t + dur - 0.1);
            g.gain.linearRampToValueAtTime(0, t + dur);
          } else {
            g.gain.linearRampToValueAtTime(0.12 * k * a, t + 0.006);
            g.gain.setTargetAtTime(0, t + 0.006, (0.3 * dur) / m ** 0.5);
          }
          o.connect(g).connect(out);
          play(o, t, t + dur + 0.05);
        }
        if (of !== 'organ') whoosh(t, 1900, 700, 0.03, 0.03 * k, 0.003, out, 0.8);
      };
      let at = 0;
      for (const [n, long] of TUNE) (n && note(n, at, long, 1), (at += long));
      BASS.forEach(([a, b, c], i) => (note(a, 3 * i, of === 'organ' ? 3 : 1, 0.75), b && (note(b, 3 * i + 1, 1, 0.32), note(c, 3 * i + 1, 1, 0.32), note(b, 3 * i + 2, 1, 0.26), note(c, 3 * i + 2, 1, 0.26))));
      tuneTill = t0 + at * beat;
      return true;
    },
    // the little radio station, level 0..1 by how near you are, for as long as it is called: its hum, its hiss, and its call tapped out over and over
    radio(level = 0) {
      if (!running) return false;
      const t0 = AC.currentTime;
      if (!station) {
        if (level < 0.01) return true;
        const g = AC.createGain();
        g.gain.value = 0;
        const hiss = src(white);
        const bp = AC.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2300;
        bp.Q.value = 0.9;
        const k = AC.createGain();
        k.gain.value = 0.016;
        hiss.connect(bp).connect(k).connect(g);
        const parts = [play(hiss, t0)];
        for (const [hz, a] of [[100, 0.012], [200, 0.007], [301, 0.004]]) {
          const o = osc('sine', hz);
          const h = AC.createGain();
          h.gain.value = a;
          o.connect(h).connect(g);
          parts.push(play(o, t0));
        }
        g.connect(dry);
        station = { g, parts, next: t0 + 0.4, quiet: null };
      }
      station.g.gain.setTargetAtTime(level, t0, 0.25);
      if (level > 0.01 && t0 > station.next) {
        let t = t0 + 0.05;
        for (const c of CALL) {
          if (c !== ' ') {
            const o = osc('sine', 640);
            const e = AC.createGain();
            const long = c === '-' ? 0.24 : 0.08;
            e.gain.setValueAtTime(0, t);
            e.gain.linearRampToValueAtTime(0.028, t + 0.008);
            e.gain.setValueAtTime(0.028, t + long);
            e.gain.linearRampToValueAtTime(0, t + long + 0.01);
            o.connect(e).connect(station.g);
            play(o, t, t + long + 0.03);
            t += long;
          }
          t += c === ' ' ? 0.24 : 0.08;
        }
        station.next = t + 2.6;
      }
      station.quiet = level > 0.01 ? null : (station.quiet ?? t0);
      if (station.quiet !== null && t0 - station.quiet > 4) (station.parts.forEach((p) => p.stop()), station.g.disconnect(), (station = null));
      return true;
    },
    // a crow, up to n caws one after another, near 1 or far off towards 0; false when stopped
    caw(near = 1, n = 3) {
      if (!running) return false;
      const p = AC.createStereoPanner();
      p.pan.value = 1.5 * r() - 0.75;
      send(p, 0.5 + 1.1 * (1 - near));
      const low = 0.88 + 0.24 * r();
      for (let i = 0, t = AC.currentTime + 0.02 + 0.2 * r(); i < 1 + Math.floor((n - 0.01) * (0.4 + 0.6 * r())); i++, t += 0.42 + 0.3 * r()) {
        const dur = 0.24 + 0.12 * r();
        const f = low * (430 + 50 * r());
        const o = osc('sawtooth', f);
        o.frequency.setValueAtTime(0.82 * f, t);
        o.frequency.linearRampToValueAtTime(1.12 * f, t + 0.06);
        o.frequency.linearRampToValueAtTime(0.74 * f, t + dur);
        // its rasp: the throat opening and shutting many times a second
        const rasp = AC.createGain();
        rasp.gain.value = 0.55;
        const beat = osc('triangle', 62 + 16 * r());
        const deep = AC.createGain();
        deep.gain.value = 0.45;
        beat.connect(deep).connect(rasp.gain);
        const e = env(t, 1.5 * (0.1 + 0.9 * near), 0.03, dur);
        for (const [hz, q, k] of [[1150 * low, 5, 1], [1750 * low, 7, 0.7], [2900 * low, 8, 0.22 * near]]) {
          const bp = AC.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = q;
          bp.frequency.value = hz;
          const g = AC.createGain();
          g.gain.value = k;
          rasp.connect(bp).connect(g).connect(e);
        }
        o.connect(rasp);
        e.connect(p);
        play(o, t, t + dur + 0.05);
        play(beat, t, t + dur + 0.05);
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
    // a switch, a match or a stove's door: false when stopped
    click(what) {
      if (!running) return false;
      const t0 = AC.currentTime + 0.005;
      if (what === 'lever') for (const [d, k, q] of [[0, 0.3, 1500], [0.12, 0.22, 900], [0.36, 0.7, 260], [0.38, 0.5, 700], [0.46, 0.24, 1900]]) crack(t0 + d, k, q, 0.07, dry);
      else if (what === 'button') for (const [d, k, q] of [[0, 0.3, 2600], [0.05, 0.16, 1500], [0.18, 0.12, 3400]]) crack(t0 + d, k, q, 0.012, dry);
      else if (what === 'stove') for (const [d, k, q] of [[0, 0.5, 420], [0.05, 0.4, 1300], [0.2, 0.3, 800]]) crack(t0 + d, k, q, 0.05, dry);
      else if (what === 'candle' || what === 'oil lamp') for (let i = 0; i < 5; i++) crack(t0 + 0.022 * i, 0.14, 3200 + 900 * r(), 0.02, dry);
      else for (const [d, k] of [[0, 0.4], [0.03, 0.22]]) crack(t0 + d, k, 2300, 0.012, dry);
      return true;
    },
    // the laboratory: 'slide' a pair of doors run by air, 'mist' the sprays of the chamber; 'bell' an apartment lift as it comes
    glide(name) {
      if (!running) return false;
      const t0 = AC.currentTime + 0.01;
      const out = send(AC.createGain(), 0.35);
      if (name === 'mist') {
        whoosh(t0, 5200, 3600, 1.9, 0.2, 0.25, out, 0.4);
        whoosh(t0 + 0.05, 1500, 1100, 1.6, 0.08, 0.3, out, 0.6);
        crack(t0, 0.25, 1900, 0.02, out);
      } else if (name === 'bell') {
        for (const [d, hz] of [[0, 1175], [0.34, 932]]) (sweep(t0 + d, hz, hz * 0.998, 0.9, 0.11, 0.004, out), sweep(t0 + d, hz * 2.01, hz * 2, 0.4, 0.03, 0.003, out));
      } else {
        whoosh(t0, 2600, 900, 0.34, 0.2, 0.02, out, 0.6);
        sweep(t0 + 0.02, 96, 148, 0.42, 0.13, 0.05, out);
        crack(t0 + 0.44, 0.3, 700, 0.03, out);
      }
      return true;
    },
    // your hands at the shrine and the bells: 'bell' two claps and a rattle on its rope, 'lots' sticks shaken in a box, 'strike' the great bronze bell, 'drum' the big drum
    rite(name) {
      if (!running) return false;
      const t0 = AC.currentTime + 0.01;
      const out = send(AC.createGain(), name === 'drum' ? 0.4 : 0.7);
      if (name === 'bell') {
        for (let i = 0; i < 15; i++) { const [t, k] = [t0 + 0.075 * i + 0.03 * r(), 0.1 * (1 - i / 17)]; crack(t, 0.9 * k, 2300 + 500 * r(), 0.03, out); for (const [hz, a] of [[1240, 0.5], [1985, 0.35], [3130, 0.2]]) sweep(t, hz * (0.99 + 0.02 * r()), hz * 0.985, 0.24, a * k, 0.002, out); }
        for (const d of [1.7, 2.35]) (crack(t0 + d, 0.8, 1150, 0.035, out), crack(t0 + d + 0.004, 0.5, 2400, 0.02, out));
      } else if (name === 'lots') {
        for (let i = 0; i < 16; i++) crack(t0 + 0.07 * i + 0.03 * r(), 0.16 + 0.12 * r(), 1500 + 1500 * r(), 0.02, out);
        for (const [d, hz] of [[1.35, 1900], [1.43, 1250]]) crack(t0 + d, 0.4, hz, 0.025, out);
      } else if (name === 'strike') {
        crack(t0, 0.6, 320, 0.06, out);
        // its low partials beat against each other and hum on long after the blow
        for (const [hz, k, l] of [[86, 0.42, 9], [87.3, 0.3, 8.5], [172, 0.26, 6], [208, 0.2, 4.6], [262, 0.13, 3.4], [377, 0.09, 2.2], [521, 0.05, 1.3]]) sweep(t0, hz, hz * 0.997, l, k, 0.006, out);
      } else {
        sweep(t0, 112, 58, 0.62, 0.8, 0.003, out);
        sweep(t0, 196, 120, 0.24, 0.24, 0.002, out);
        crack(t0, 0.5, 420, 0.05, out);
      }
      return true;
    },
    // the tune the horns play over the valley, 'morning' or 'evening', heard from so many metres off, coming back from the hills
    chime(name, far = 0) {
      if (!running) return false;
      const t0 = AC.currentTime + 0.1 + Math.min(1.2, far / 340);
      const near = 0.055 / (1 + far / 110) + 0.006;
      const band = AC.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1150;
      band.Q.value = 0.45;
      send(band, 0.9);
      const beat = CHIMES[name][0];
      let at = 0;
      for (const [note, long] of CHIMES[name][1]) {
        const hz = 440 * 2 ** ((note - 69) / 12);
        for (const [d, k] of [[0, 1], [0.43, 0.36], [0.97, 0.18]]) for (const [m, a, l] of [[1, 1, 1.5], [2.004, 0.42, 0.9], [3.01, 0.2, 0.5]]) sweep(t0 + at + d, hz * m, hz * m * 0.999, l + 0.4 * long * beat, near * k * a, 0.012, band);
        at += long * beat;
      }
      return true;
    },
    // a door of wood, metal or plastic: 'open' lifts its latch and swings it, 'shut' lets it fall to behind you
    door(name, kind = 'wood') {
      if (!running) return false;
      const t0 = AC.currentTime + 0.01;
      const out = send(AC.createGain(), 0.35);
      const tape = tapeOf(doorTape);
      if (tape && hinged?.tape !== tape) hinged = { tape, cut: doorSlices(tape) };
      if (tape && hinged.cut) {
        const [a, b] = hinged.cut[name === 'open' ? 'open' : 'shut'];
        const [rate, high] = LEAF[kind] ?? LEAF.wood;
        const s = src(tape, false);
        s.playbackRate.value = rate * (0.97 + 0.06 * r());
        const end = t0 + (b - a) / s.playbackRate.value;
        const lp = AC.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = high;
        const g = AC.createGain();
        g.gain.setValueAtTime(name === 'open' ? 0.7 : 0.36, t0);
        g.gain.setValueAtTime(name === 'open' ? 0.7 : 0.36, end - 0.15);
        g.gain.linearRampToValueAtTime(0, end);
        s.connect(lp).connect(g).connect(out);
        play(s, t0, end + 0.01, a);
        return true;
      }
      if (kind === 'metal') {
        // a lever's clank and a hinge that groans low; shut, a boom that rings on
        for (const [d, k, q] of name === 'open' ? [[0, 0.6, 1250], [0.05, 0.4, 2600], [0.1, 0.3, 780]] : [[0, 0.9, 340], [0.02, 0.6, 1100], [0.12, 0.35, 2100]]) crack(t0 + d, k, q, 0.05, out);
        if (name === 'open') sweep(t0 + 0.18, 170, 235, 0.09, 0.5, 0.05, out);
        else for (const [hz, k, l] of [[78, 0.6, 0.5], [212, 0.16, 0.9], [347, 0.09, 1.1]]) sweep(t0, hz, hz * 0.985, k, l, 0.004, out);
      } else if (kind === 'plastic') {
        // a seal that lets go with a pop; shut, a soft thud and a click
        if (name === 'open') crack(t0, 0.35, 2400, 0.012, out), sweep(t0 + 0.09, 190, 90, 0.3, 0.09, 0.004, out), whoosh(t0 + 0.12, 700, 300, 0.3, 0.06, 0.05, out, 0.5);
        else sweep(t0, 105, 62, 0.45, 0.16, 0.006, out), crack(t0 + 0.05, 0.3, 2600, 0.012, out);
      } else if (name === 'open') {
        crack(t0, 0.5, 1700, 0.02, out);
        crack(t0 + 0.07, 0.35, 900, 0.03, out);
        for (let i = 0, t = t0 + 0.16; i < 9; i++, t += 0.035 + 0.03 * r()) sweep(t, 330 + 26 * i + 60 * r(), 300 + 30 * i, 0.06, 0.07, 0.008, out);
      } else {
        sweep(t0, 120, 48, 0.6, 0.3, 0.004, out);
        crack(t0, 0.7, 520, 0.05, out);
        crack(t0 + 0.09, 0.4, 1900, 0.02, out);
      }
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
