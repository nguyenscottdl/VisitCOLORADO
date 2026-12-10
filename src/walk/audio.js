/* Walk mode: sound for the walker, all synthesised with WebAudio (no files),
   and only while the site's sound toggle is on (off by default). The site's
   own ambience (ambience.js: river bed, wind, the route's birds and animals)
   keeps playing underneath; this adds what depends on where you stand:

   - footsteps by surface: trail dirt, road, grass, forest needles, gravel
     and talus, snow (squeaky when it is cold);
   - wind that rises with exposure (above the tree line, on ridges), with a
     needle hiss in the forest;
   - water placed where it is: lake lapping at the nearest shore, a creek in
     the valley bottom below you, waterfalls at the route's falls;
   - birds singing from real trees around you (3D positioned), by day;
   - a chime when you reach a stop, and a longer one at the summit;
   - weather (weather.js): rain on the ground and drips from the trees, wind
     that follows the gusts, snow that muffles everything, thunder;
   - the torch's click on and off;
   - a call for each animal in the checkpoint notes, on request.

   Each kind goes through its slider in the site's sound mixer
   (src/modules/mixer.js): water, wind, birds and animals, footsteps, rain and
   thunder, chimes. A call you ask for plays at the volume of all sound. */

import { bus as mixBus, level as mixLevel, declare } from '../modules/mixer.js';

const rand = (a, b) => a + Math.random() * (b - a);
// footsteps sit well under everything else: you hear them, you don't listen to them
const STEP_TRIM = 0.4;
const THUMP_TRIM = 0.6; // the low heel thump carries most in headphones

export function createAudio({ reduced = false, car = false } = {}) {
  // the car has its own slider (and no footsteps)
  const undeclare = car ? declare('master', 'water', 'wind', 'wildlife', 'engine', 'weather', 'ui') : declare('master', 'water', 'wind', 'wildlife', 'steps', 'weather', 'ui');
  let eng = null; // the car's engine: { o1, o2, lp, g, rum }
  let AC = null;
  let master = null;
  let ch = null; // the mixer's channels: GainNodes into master
  let verb = null;
  let white = null;
  let brown = null;
  let beds = null;
  let enabled = false;
  let lastBird = 0;
  let stepSide = 1;
  let fallsList = [];
  let lantern = false;
  let lastDrip = 0;
  let muffle = null;

  function noise(sec, isBrown) {
    const len = Math.floor(AC.sampleRate * sec);
    const buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (isBrown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
    return buf;
  }

  function impulse(sec) {
    const len = Math.floor(AC.sampleRate * sec);
    const buf = AC.createBuffer(2, len, AC.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    return buf;
  }

  const filter = (type, f, q = 0.7) => {
    const n = AC.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    return n;
  };
  const gain = (v = 0) => {
    const g = AC.createGain();
    g.gain.value = v;
    return g;
  };
  const loop = (buf) => {
    const s = AC.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.start(0, Math.random() * buf.duration);
    return s;
  };
  const panner = (ref = 20, roll = 1) => {
    const p = AC.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = ref;
    p.maxDistance = 6000;
    p.rolloffFactor = roll;
    return p;
  };
  const place = (p, x, y, z) => {
    const t = AC.currentTime;
    if (p.positionX) {
      p.positionX.setTargetAtTime(x, t, 0.08);
      p.positionY.setTargetAtTime(y, t, 0.08);
      p.positionZ.setTargetAtTime(z, t, 0.08);
    } else p.setPosition(x, y, z);
  };

  function init() {
    if (AC) return true;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    master = gain(0);
    const comp = AC.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    // falling snow muffles the world
    muffle = filter('lowpass', 16000, 0.5);
    master.connect(muffle).connect(comp).connect(mixBus(AC, 'master', AC.destination));
    ch = {};
    for (const n of ['water', 'wind', 'wildlife', 'steps', 'weather', 'ui']) ch[n] = mixBus(AC, n, master);
    ch.stepOut = gain(STEP_TRIM);
    ch.stepOut.connect(ch.steps);
    verb = AC.createConvolver();
    verb.buffer = impulse(2.6);
    const verbG = gain(0.28);
    verb.connect(verbG).connect(master);
    white = noise(4, false);
    brown = noise(6, true);
    if (car) {
      // the engine: a sawtooth and a square an octave down (the firing pulses),
      // through a low-pass the throttle opens, plus tyre and wind roar from brown
      // noise (so after the noise buffers exist)
      ch.engine = mixBus(AC, 'engine', master);
      const o1 = AC.createOscillator();
      const o2 = AC.createOscillator();
      o1.type = 'sawtooth';
      o2.type = 'square';
      const sub = gain(0.45);
      const lp = filter('lowpass', 500, 2.2);
      const g = gain(0);
      o1.connect(lp);
      o2.connect(sub).connect(lp);
      lp.connect(g).connect(ch.engine);
      o1.start();
      o2.start();
      const rumBp = filter('bandpass', 160, 0.5);
      const rum = gain(0);
      loop(brown).connect(rumBp).connect(rum).connect(ch.engine);
      eng = { o1, o2, lp, g, rum, rumBp };
    }

    // wind: band-passed noise whose band and level wander (gusts)
    const windBp = filter('bandpass', 380, 0.6);
    const windG = gain(0);
    loop(white).connect(windBp).connect(windG).connect(ch.wind);
    // needles: the same wind, high and thin, in the forest
    const needleHp = filter('highpass', 4200, 0.5);
    const needleG = gain(0);
    loop(white).connect(needleHp).connect(needleG).connect(ch.wind);
    // lake: slow lapping at the nearest shore
    const lakeP = panner(25, 1.1);
    const lakeLp = filter('lowpass', 520, 0.6);
    const lakeG = gain(0);
    const lapAm = gain(0.65); // 0.65 ± 0.35: the lapping swell
    const lap = AC.createOscillator();
    lap.frequency.value = 0.55;
    const lapG = gain(0.35);
    lap.connect(lapG).connect(lapAm.gain);
    lap.start();
    loop(brown).connect(lakeLp).connect(lapAm).connect(lakeG).connect(lakeP).connect(ch.water);
    // creek: bright babble plus body, in the valley bottom below the walker
    const creekP = panner(18, 1.2);
    const creekBp = filter('bandpass', 1700, 0.55);
    const creekG = gain(0);
    loop(white).connect(creekBp).connect(creekG);
    const creekLp = filter('lowpass', 650, 0.5);
    loop(brown).connect(creekLp).connect(creekG);
    creekG.connect(creekP).connect(ch.water);
    // rain: a fine hiss on the ground, a softer patter on leaves and needles
    const rainHp = filter('highpass', 1400, 0.5);
    const rainLp = filter('lowpass', 7500, 0.5);
    const rainG = gain(0);
    loop(white).connect(rainHp).connect(rainLp).connect(rainG).connect(ch.weather);
    const patterBp = filter('bandpass', 2600, 0.9);
    const patterG = gain(0);
    loop(white).connect(patterBp).connect(patterG).connect(ch.weather);
    beds = { windBp, windG, needleHp, needleG, lakeP, lakeG, creekP, creekG, rainG, patterG, falls: [] };
    buildFalls();
    return true;
  }

  /** Waterfalls: one loud positional source each. */
  function setFalls(list) {
    fallsList = list;
    if (AC) buildFalls();
  }
  function buildFalls() {
    if (beds.falls.length) return;
    for (const f of fallsList) {
      const p = panner(40, 1.3);
      const lp = filter('lowpass', 2600, 0.4);
      const g = gain(0);
      loop(white).connect(lp).connect(g);
      const body = filter('lowpass', 400, 0.5);
      loop(brown).connect(body).connect(g);
      g.connect(p).connect(ch.water);
      place(p, f.x, f.y + 5, f.z);
      beds.falls.push({ g, f });
    }
  }

  function env(node, peak, a, d, t0 = AC.currentTime, dest = master) {
    const g = AC.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
    node.connect(g).connect(dest);
    return g;
  }

  function burst(t0, dur, type, f, q, peak, a, dest) {
    const s = AC.createBufferSource();
    s.buffer = white;
    const fl = filter(type, f, q);
    s.connect(fl);
    env(fl, peak, a, dur, t0, dest);
    s.start(t0, Math.random() * (white.duration - dur - 0.2));
    s.stop(t0 + a + dur + 0.05);
  }

  function thump(t0, f0, peak, dest) {
    const o = AC.createOscillator();
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.55, t0 + 0.07);
    env(o, peak, 0.004, 0.08, t0, dest);
    o.start(t0);
    o.stop(t0 + 0.12);
  }

  /** One footstep. surface: path | road | grass | needles | gravel | snow | ice */
  function step(surface, run = false, cold = false) {
    if (!enabled || !AC) return;
    const t = AC.currentTime + 0.005;
    const pan = AC.createStereoPanner ? AC.createStereoPanner() : null;
    stepSide = -stepSide;
    let dest = ch.stepOut;
    if (pan) {
      pan.pan.value = 0.12 * stepSide;
      pan.connect(ch.stepOut);
      dest = pan;
    }
    const k = (run ? 1.15 : 1) * rand(0.85, 1.05);
    const kt = k * THUMP_TRIM;
    switch (surface) {
      case 'road':
        burst(t, 0.03, 'highpass', 1800, 0.7, 0.05 * k, 0.002, dest);
        thump(t, 95, 0.09 * kt, dest);
        break;
      case 'grass':
        burst(t, 0.13, 'highpass', 1400, 0.5, 0.035 * k, 0.02, dest);
        thump(t, 70, 0.04 * kt, dest);
        break;
      case 'needles':
        burst(t, 0.1, 'bandpass', 1100, 0.8, 0.05 * k, 0.012, dest);
        thump(t, 75, 0.05 * kt, dest);
        break;
      case 'gravel':
        for (let i = 0; i < 5; i++) burst(t + i * rand(0.012, 0.022), 0.02, 'bandpass', rand(2400, 4200), 1.4, 0.04 * k, 0.002, dest);
        thump(t, 85, 0.05 * kt, dest);
        break;
      case 'snow':
        burst(t, 0.16, 'bandpass', 1300, 1.8, 0.06 * k, 0.05, dest);
        if (cold) {
          const o = AC.createOscillator();
          o.type = 'triangle';
          o.frequency.setValueAtTime(rand(900, 1100), t + 0.03);
          o.frequency.exponentialRampToValueAtTime(rand(1300, 1600), t + 0.12);
          env(o, 0.008 * k, 0.03, 0.1, t + 0.02, dest);
          o.start(t);
          o.stop(t + 0.2);
        }
        break;
      case 'ice':
        burst(t, 0.04, 'highpass', 2500, 0.7, 0.04 * k, 0.002, dest);
        break;
      case 'wet': // mud and puddles: a soft squelch
        burst(t, 0.12, 'lowpass', 700, 1.2, 0.07 * k, 0.01, dest);
        burst(t + 0.04, 0.06, 'bandpass', 1800, 2.5, 0.02 * k, 0.005, dest);
        thump(t, 65, 0.05 * kt, dest);
        break;
      default: // trail dirt
        burst(t, 0.07, 'lowpass', 900, 0.7, 0.07 * k, 0.006, dest);
        for (let i = 0; i < 2; i++) burst(t + rand(0.01, 0.05), 0.015, 'bandpass', rand(2600, 3600), 1.5, 0.02 * k, 0.002, dest);
        thump(t, 80, 0.07 * kt, dest);
    }
  }

  /** Thunder after a flash: a crack if it was close, then a long rumble. */
  function thunder(delay, k) {
    if (!enabled || !AC) return;
    const t = AC.currentTime + delay;
    if (k > 0.75) {
      const crack = gain(mixLevel('weather'));
      crack.connect(verb);
      burst(t, 0.35, 'bandpass', 1300, 0.6, 0.12 * k, 0.005, crack);
    }
    const s = AC.createBufferSource();
    s.buffer = brown;
    const lp = filter('lowpass', 160, 0.6);
    lp.frequency.setValueAtTime(220, t);
    lp.frequency.exponentialRampToValueAtTime(70, t + 6);
    s.connect(lp);
    const g = AC.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55 * k, t + 0.35);
    g.gain.setTargetAtTime(0.2 * k, t + 0.9, 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 7);
    lp.connect(g).connect(ch.weather);
    s.start(t, Math.random() * 2);
    s.stop(t + 7.2);
  }

  /** A drop off a branch: a tiny tick. */
  function drip(x, y, z) {
    const p = panner(6, 1.2);
    place(p, x, y, z);
    p.connect(ch.weather);
    const t = AC.currentTime + 0.01;
    const o = AC.createOscillator();
    o.frequency.setValueAtTime(rand(1800, 3200), t);
    o.frequency.exponentialRampToValueAtTime(rand(900, 1400), t + 0.03);
    env(o, rand(0.01, 0.025), 0.002, 0.04, t, p);
    o.start(t);
    o.stop(t + 0.06);
  }

  /* Three original songs, short and simple; none is meant as a real species. */
  function bird(x, y, z) {
    if (!enabled || !AC) return;
    const p = panner(12, 1.1);
    place(p, x, y, z);
    const out = gain(mixLevel('wildlife')); // its echo too follows the slider
    out.connect(p).connect(master);
    out.connect(verb);
    const t = AC.currentTime + 0.05;
    const tone = (t0, dur, f0, f1, peak, type = 'sine') => {
      const o = AC.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      env(o, peak, 0.012, dur, t0, out);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    };
    const r = Math.random();
    if (r < 0.4) {
      // two clear notes, the second lower, sometimes repeated
      const f = rand(2900, 3600);
      tone(t, 0.26, f, f * 0.98, 0.05);
      tone(t + 0.32, 0.2, f * 0.82, f * 0.8, 0.045);
      if (Math.random() < 0.5) tone(t + 0.58, 0.2, f * 0.82, f * 0.8, 0.04);
    } else if (r < 0.75) {
      // a quick trill
      const f = rand(4200, 5200);
      const n = 8 + ((Math.random() * 8) | 0);
      for (let i = 0; i < n; i++) tone(t + i * 0.055, 0.04, f, f * 1.06, 0.03);
    } else {
      // a short warble that climbs
      const f = rand(2200, 2800);
      for (let i = 0; i < 5; i++) tone(t + i * 0.11, 0.09, f * (1 + i * 0.08), f * (1.12 + i * 0.08), 0.035);
    }
  }

  /* Animal calls for the checkpoint notes: rough synthesised sketches of each
     call's rhythm and pitch, to give an idea of what to listen for. */
  function call(id) {
    if (!enabled || !AC) return false;
    const out = gain(1);
    out.connect(master);
    const wet = gain(0.45);
    out.connect(wet).connect(verb);
    const t = AC.currentTime + 0.06;
    // one voice: a pitch glide (through mid), optional buzz (am), vibrato, band-pass and a held body
    const v = (t0, dur, f0, f1, peak, o = {}) => {
      const T0 = t + t0;
      const osc = AC.createOscillator();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(f0, T0);
      if (o.mid) osc.frequency.linearRampToValueAtTime(o.mid, T0 + dur * 0.4);
      osc.frequency.exponentialRampToValueAtTime(f1, T0 + dur);
      let node = osc;
      if (o.bp) {
        const b = filter('bandpass', o.bp, o.q || 1.5);
        node.connect(b);
        node = b;
      }
      const lfos = [];
      if (o.am) {
        const am = gain(0.5);
        const lfo = AC.createOscillator();
        lfo.type = o.amType || 'sine';
        lfo.frequency.value = o.am;
        lfo.connect(gain(0.5)).connect(am.gain);
        node.connect(am);
        node = am;
        lfos.push(lfo);
      }
      if (o.vib) {
        const lfo = AC.createOscillator();
        lfo.frequency.value = o.vib[0];
        lfo.connect(gain(o.vib[1])).connect(osc.frequency);
        lfos.push(lfo);
      }
      const a = o.a || 0.01;
      const g = AC.createGain();
      g.gain.setValueAtTime(0.0001, T0);
      g.gain.exponentialRampToValueAtTime(peak, T0 + a);
      if (o.hold) g.gain.setValueAtTime(peak, T0 + Math.max(a, dur - 0.07));
      g.gain.exponentialRampToValueAtTime(0.0001, T0 + dur);
      node.connect(g).connect(out);
      for (const n of [osc, ...lfos]) {
        n.start(T0);
        n.stop(T0 + dur + 0.05);
      }
    };
    const C = {
      pika: () => [0, 0.6].forEach((s) => v(s, 0.13, 2900, 2450, 0.06, { type: 'square', bp: 3000, q: 1.2, hold: true })),
      marmot: () => [0, 0.42, 0.84].forEach((s) => v(s, 0.15, 2500, 2700, 0.07, { mid: 3150, hold: true })),
      hoaryMarmot: () => v(0, 1.1, 3000, 2850, 0.07, { hold: true, a: 0.03 }),
      ptarmigan: () => {
        for (let i = 0; i < 5; i++) v(i * 0.13, 0.07, 620, 520, 0.06, { type: 'sawtooth', bp: 900, q: 2 });
        v(0.8, 0.55, 700, 600, 0.04, { type: 'sawtooth', bp: 800, am: 18, hold: true });
      },
      elkBugle: () => {
        v(0, 0.5, 650, 1500, 0.06, { type: 'triangle', hold: true, a: 0.1 });
        v(0.48, 1.1, 1500, 1350, 0.06, { hold: true, vib: [6, 25] });
        for (let i = 0; i < 3; i++) v(1.8 + i * 0.28, 0.16, 140, 110, 0.08, { type: 'sawtooth', bp: 400, q: 1 });
      },
      chickaree: () => v(0, 1.6, 3400, 2600, 0.045, { type: 'square', bp: 3200, q: 1.5, am: 22, amType: 'square', hold: true }),
      nutcracker: () => [0, 0.6].forEach((s) => v(s, 0.4, 760, 640, 0.05, { type: 'sawtooth', bp: 1400, q: 0.8, am: 90, hold: true })),
      stellersJay: () => {
        for (let i = 0; i < 5; i++) v(i * 0.2, 0.12, 1000, 760, 0.05, { type: 'sawtooth', bp: 1500, q: 1, hold: true });
      },
      chickadee: () => {
        v(0, 0.38, 3950, 3900, 0.045, { hold: true, a: 0.03 });
        v(0.46, 0.2, 3350, 3300, 0.04, { hold: true });
        v(0.72, 0.2, 3350, 3300, 0.035, { hold: true });
      },
      hummingbird: () => {
        v(0, 1.2, 4200, 4000, 0.025, { am: 45, amType: 'square', hold: true, a: 0.12 });
        [1.45, 1.6, 1.72].forEach((s) => v(s, 0.04, 5200, 5000, 0.025));
      },
      hermitThrush: () => {
        v(0, 0.42, 2350, 2330, 0.045, { hold: true, a: 0.04 });
        [3100, 3500, 3900, 3600, 4200, 3800, 4400].forEach((f, i) => v(0.5 + i * 0.07, 0.09, f, f * 1.03, 0.03));
      },
      raven: () => [0, 0.62].forEach((s) => v(s, 0.32, 340, 260, 0.08, { type: 'sawtooth', bp: 850, q: 1.2, hold: true, vib: [30, 15] })),
      dipper: () => {
        for (let i = 0; i < 14; i++) {
          const f = [4200, 5000, 3800, 4600][i % 4];
          v(i * 0.09, 0.06, f, f * 1.05, 0.035);
        }
      },
      beaver: () => {
        burst(t, 0.05, 'lowpass', 1800, 0.7, 0.18, 0.001, out);
        thump(t, 70, 0.14, out);
        burst(t + 0.03, 0.7, 'highpass', 1500, 0.5, 0.04, 0.02, out);
      },
      chorusFrog: () => {
        for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) v(r * 0.9 + i * 0.04, 0.02, 2600 + i * 60, 2700 + i * 60, 0.035, { type: 'square', bp: 2900, q: 2 });
      },
      sandhillCrane: () => [0, 1.2].forEach((s) => v(s, 0.9, 820, 700, 0.06, { type: 'sawtooth', bp: 1100, q: 1.2, am: 24, hold: true, a: 0.05 })),
      loon: () => v(0, 2.4, 620, 830, 0.05, { mid: 1040, hold: true, a: 0.25, vib: [5, 12] }),
      variedThrush: () => {
        v(0, 1.3, 3300, 3250, 0.035, { am: 65, hold: true, a: 0.15 });
        v(1.9, 1.2, 2450, 2400, 0.03, { am: 65, hold: true, a: 0.15 });
      },
      greatHornedOwl: () => [[0, 0.35], [0.65, 0.12], [0.8, 0.42], [1.45, 0.32], [1.95, 0.34]].forEach(([s, d]) => v(s, d, 330, 300, 0.09, { hold: true, a: 0.05 })),
      sawWhetOwl: () => {
        for (let i = 0; i < 7; i++) v(i * 0.45, 0.11, 1120, 1080, 0.05, { hold: true });
      },
      coyote: () => {
        for (let i = 0; i < 4; i++) v(i * 0.18, 0.1, 900 + i * 80, 1300, 0.045, { type: 'triangle' });
        v(0.9, 1.6, 500, 760, 0.05, { mid: 1150, type: 'triangle', hold: true, a: 0.12, vib: [6, 20] });
      },
    };
    if (!C[id]) return false;
    C[id]();
    return true;
  }

  function chime(notes, gap, peak, decay) {
    if (!enabled || !AC) return;
    const dest = gain(mixLevel('ui'));
    dest.connect(master);
    dest.connect(verb);
    notes.forEach((f, i) => {
      const t0 = AC.currentTime + 0.05 + i * gap;
      for (const [type, k] of [['sine', 1], ['triangle', 0.25]]) {
        const o = AC.createOscillator();
        o.type = type;
        o.frequency.value = f * (type === 'triangle' ? 2 : 1);
        env(o, peak * k, 0.015, decay, t0, dest);
        o.start(t0);
        o.stop(t0 + decay + 0.1);
      }
    });
  }

  return {
    get on() {
      return enabled;
    },
    setEnabled(on) {
      if (on === enabled) return;
      if (on && !init()) return;
      enabled = on;
      if (!AC) return;
      const t = AC.currentTime;
      master.gain.cancelScheduledValues(t);
      if (on) {
        AC.resume();
        master.gain.setTargetAtTime(0.9, t, 0.4);
      } else {
        master.gain.setTargetAtTime(0, t, 0.12);
        setTimeout(() => !enabled && AC?.suspend(), 600);
      }
    },
    pause(hidden) {
      if (!AC) return;
      if (hidden) AC.suspend();
      else if (enabled) AC.resume();
    },
    setFalls,
    /**
     * s: { x, y, z, fx, fz (forward, unit), exposure 0..1, forest 0..1, season,
     *      lake: {x, y, z, d} | null, creek: {x, y, z, k} | null, now (s) }
     */
    update(s) {
      if (!enabled || !AC) return;
      const t = AC.currentTime;
      const L = AC.listener;
      if (L.positionX) {
        L.positionX.setTargetAtTime(s.x, t, 0.05);
        L.positionY.setTargetAtTime(s.y, t, 0.05);
        L.positionZ.setTargetAtTime(s.z, t, 0.05);
        L.forwardX.setTargetAtTime(s.fx, t, 0.05);
        L.forwardY.setTargetAtTime(0, t, 0.05);
        L.forwardZ.setTargetAtTime(s.fz, t, 0.05);
        L.upX.value = 0;
        L.upY.value = 1;
        L.upZ.value = 0;
      } else {
        L.setPosition(s.x, s.y, s.z);
        L.setOrientation(s.fx, 0, s.fz, 0, 1, 0);
      }
      const winter = s.season === 'winter' ? 1.6 : s.season === 'autumn' ? 1.2 : 1;
      const w = s.wind ?? 0.3; // the weather's wind, with its gusts
      const gust = 0.6 + 0.4 * Math.sin(s.now * 0.31) * Math.sin(s.now * 0.13 + 1.7);
      const wk = 0.45 + 1.8 * w;
      beds.windG.gain.setTargetAtTime((0.008 + 0.05 * (0.35 + s.exposure) * gust) * winter * wk * 0.75, t, 0.6);
      beds.windBp.frequency.setTargetAtTime(280 + 420 * Math.min(1, s.exposure * gust + w * 0.5), t, 0.8);
      beds.needleG.gain.setTargetAtTime(0.006 * s.forest * (0.5 + gust) * wk, t, 0.8);
      const rain = s.rain || 0;
      beds.rainG.gain.setTargetAtTime(0.055 * rain * (1 - 0.35 * s.forest), t, 1);
      beds.patterG.gain.setTargetAtTime(0.03 * rain * s.forest, t, 1);
      muffle.frequency.setTargetAtTime(16000 - 11500 * Math.min(1, s.snow || 0), t, 1.5);
      // drips from the branches overhead after rain
      if ((rain > 0.1 || (s.wet || 0) > 0.4) && s.forest > 0.25 && s.now - lastDrip > rand(0.25, 1.2) / Math.max(0.3, rain + 0.3)) {
        lastDrip = s.now;
        drip(s.x + rand(-5, 5), s.y + rand(1, 4), s.z + rand(-5, 5));
      }
      if (s.lake) {
        place(beds.lakeP, s.lake.x, s.lake.y, s.lake.z);
        beds.lakeG.gain.setTargetAtTime(s.season === 'winter' ? 0 : 0.09, t, 0.8);
      } else beds.lakeG.gain.setTargetAtTime(0, t, 0.8);
      if (s.creek) {
        place(beds.creekP, s.creek.x, s.creek.y, s.creek.z);
        const flow = s.season === 'spring' ? 1.5 : s.season === 'winter' ? 0.3 : s.season === 'autumn' ? 0.8 : 1;
        beds.creekG.gain.setTargetAtTime(0.05 * s.creek.k * flow, t, 1.2);
      } else beds.creekG.gain.setTargetAtTime(0, t, 1.2);
      for (const f of beds.falls) {
        const d = Math.hypot(f.f.x - s.x, f.f.z - s.z);
        f.g.gain.setTargetAtTime(d < 2500 ? (s.season === 'winter' ? 0.05 : 0.22) : 0, t, 0.8);
      }
      // birds by day, in the trees around you (quiet in rain, snow and storms)
      if (!s.night && s.birdAt && rain < 0.4 && (s.snow || 0) < 0.5 && s.now - lastBird > rand(5, 12)) {
        lastBird = s.now;
        const b = s.birdAt();
        if (b) bird(b.x, b.y, b.z);
      }
    },
    step,
    /**
     * The car's engine, each frame. rpm: crank speed; load 0..1 (throttle);
     * spd: road speed (m/s) for the tyre and wind roar.
     */
    engine(rpm, load, spd) {
      if (!enabled || !AC || !eng) return;
      const t = AC.currentTime;
      const f = Math.max(18, (rpm / 60) * 2); // a four: two firings a turn
      eng.o1.frequency.setTargetAtTime(f, t, 0.05);
      eng.o2.frequency.setTargetAtTime(f / 2, t, 0.05);
      eng.lp.frequency.setTargetAtTime(260 + f * (2.2 + 4 * load), t, 0.08);
      eng.g.gain.setTargetAtTime(0.018 + 0.05 * load + 0.012 * Math.min(1, rpm / 7000), t, 0.08);
      eng.rum.gain.setTargetAtTime(Math.min(0.12, 0.0035 * spd), t, 0.3);
      eng.rumBp.frequency.setTargetAtTime(120 + spd * 9, t, 0.3);
    },
    thunder,
    /** Play an animal's call (an id from lore.js); false when sound is off. */
    call,
    /** The torch on or off: a switch's click. */
    setLantern(on) {
      if (on === lantern) return;
      lantern = on;
      if (!enabled || !AC) return;
      const t = AC.currentTime + 0.01;
      burst(t, 0.02, 'bandpass', on ? 3200 : 2400, 3, 0.04, 0.001, ch.ui);
    },
    /** A stop reached. */
    found() {
      chime([1046.5, 1568], 0.12, 0.04, 0.9);
    },
    /** The summit (or the trail's end). */
    summit() {
      chime([523.25, 659.25, 783.99, 1046.5, 1318.5], reduced ? 0.16 : 0.22, 0.05, 2.4);
    },
    dispose() {
      enabled = false;
      AC?.close();
      AC = null;
      undeclare(); // the walk's sliders leave the mixer with it
    },
  };
}
