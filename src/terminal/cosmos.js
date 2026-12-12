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
function noise(AC, seconds, brown) {
  const len = Math.ceil(AC.sampleRate * seconds);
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

export function createCosmos(AC, out, { seed = 1, bed = null } = {}) {
  const r = rng(seed);
  const master = AC.createGain();
  master.connect(out);
  const dry = AC.createGain();
  dry.connect(master);
  const verb = AC.createConvolver();
  verb.buffer = impulse(AC);
  const wet = AC.createGain();
  wet.gain.value = 0.55;
  wet.connect(verb).connect(master);
  const brown = noise(AC, 4, true);
  const white = noise(AC, 2, false);
  const live = new Set();
  let running = true;
  let drone = null;
  let lastRumble = -Infinity;

  // Starts a source now and forgets it when it ends
  const play = (src, at, until) => {
    live.add(src);
    src.onended = () => live.delete(src);
    src.start(at);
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
    // fades out, then stops everything
    stop(fade = 0.4) {
      if (!running) return;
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
