/* Ambient soundscape, all synthesised with WebAudio (no audio files):

   - a river: a babbling brook by day; at night a stronger, deeper river
     (more rush, more low end). Spring snowmelt swells it, winter ice quiets it;
   - wind, stronger in winter;
   - birds and animals of the Rocky Mountains, picked for day or night and
     for the season, plus the species of the route that's open in the route
     panel (pikas and ptarmigan on the tundra, sandhill cranes in Jackson Hole,
     loons and varied thrushes in Glacier…).

   Every call is a few oscillators / filtered noise shaped to the real call's
   pitch contour and rhythm, placed at a random spot in the stereo field and at
   a random distance, with a little synthetic mountain reverb. Each call also
   dispatches `rm:critter` so the ASCII sky can show a bird crossing. */

const root = document.documentElement;
const isNight = () => root.dataset.theme === 'night';
const season = () => root.dataset.season || 'summer';

/* ---------- species pools ---------- */

// Where a species is only around (or only calling) in some seasons.
const SEASONAL = {
  hummingbird: ['spring', 'summer'],
  crickets: ['summer'],
  chorusFrog: ['spring'],
  elkBugle: ['autumn'],
  poorwill: ['summer'],
  loon: ['spring', 'summer', 'autumn'],
  sandhillCrane: ['spring', 'summer', 'autumn'],
  variedThrush: ['spring', 'summer', 'autumn'],
  hermitThrush: ['spring', 'summer'],
  aspenRustle: ['spring', 'summer', 'autumn'],
  osprey: ['spring', 'summer'],
  marmot: ['spring', 'summer'],
  hoaryMarmot: ['spring', 'summer'],
  pika: ['spring', 'summer', 'autumn'],
};

// The range in general (the hero is Estes Park / Rocky Mountain NP).
const RANGE = {
  day: {
    winter: { chickadee: 3, nutcracker: 2, raven: 2, stellersJay: 2 },
    spring: { chickadee: 3, hermitThrush: 2, marmot: 1, stellersJay: 1, pika: 1 },
    summer: { chickadee: 2, hummingbird: 2, hermitThrush: 1, pika: 2, marmot: 2, hawk: 1, stellersJay: 1 },
    autumn: { elkBugle: 3, nutcracker: 2, stellersJay: 2, pika: 2, chickadee: 1, raven: 1 },
  },
  night: {
    winter: { greatHornedOwl: 3, coyote: 2, sawWhetOwl: 2 },
    spring: { chorusFrog: 3, sawWhetOwl: 2, greatHornedOwl: 1, coyote: 1 },
    summer: { crickets: 3, poorwill: 2, greatHornedOwl: 1, coyote: 1 },
    autumn: { elkBugle: 4, greatHornedOwl: 2, coyote: 2 },
  },
};

// Route panel open: that place's own residents join (and dominate) the pool.
const PLACES = {
  'trail-ridge-road': { day: { pika: 3, marmot: 2, ptarmigan: 2, raven: 1, elkBugle: 3 }, night: { elkBugle: 4, coyote: 2 } },
  'maroon-bells': { day: { aspenRustle: 3, stellersJay: 2, hummingbird: 2, chickadee: 1 }, night: { greatHornedOwl: 2, sawWhetOwl: 1 } },
  'sky-pond': { day: { pika: 3, marmot: 2, ptarmigan: 1, chickadee: 1 }, night: { sawWhetOwl: 2, greatHornedOwl: 1 } },
  'pikes-peak': { day: { raven: 3, ptarmigan: 1, marmot: 1, hawk: 1 }, night: { coyote: 3, greatHornedOwl: 1 } },
  'mount-elbert': { day: { pika: 2, marmot: 2, ptarmigan: 2, raven: 1 }, night: { coyote: 2, greatHornedOwl: 1 } },
  'san-juan-skyway': { day: { raven: 2, stellersJay: 2, nutcracker: 1, elkBugle: 3 }, night: { coyote: 2, greatHornedOwl: 2, elkBugle: 3 } },
  'cascade-canyon': { day: { sandhillCrane: 2, osprey: 2, marmot: 1, pika: 1 }, night: { greatHornedOwl: 2, coyote: 1, elkBugle: 3 } },
  'going-to-the-sun': { day: { hoaryMarmot: 3, variedThrush: 2, ptarmigan: 1 }, night: { loon: 3, sawWhetOwl: 1, coyote: 1 } },
};

const BIRDS = new Set([
  'chickadee', 'nutcracker', 'raven', 'stellersJay', 'hermitThrush', 'hummingbird', 'hawk',
  'ptarmigan', 'sandhillCrane', 'osprey', 'variedThrush',
]);

function pool(place) {
  const tod = isNight() ? 'night' : 'day';
  const s = season();
  const ok = (k) => !SEASONAL[k] || SEASONAL[k].includes(s);
  const local = PLACES[place]?.[tod];
  const entries = [];
  if (local) for (const [k, w] of Object.entries(local)) if (ok(k)) entries.push([k, w * 2]);
  for (const [k, w] of Object.entries(RANGE[tod][s])) if (ok(k)) entries.push([k, local ? w * 0.5 : w]);
  return entries;
}

function pick(entries) {
  const total = entries.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of entries) if ((r -= w) <= 0) return k;
  return entries[0]?.[0];
}

const rand = (a, b) => a + Math.random() * (b - a);

/* ---------- the engine ---------- */

/**
 * @param {AudioContext} AC
 * @param {AudioNode} out
 * @param {{bus(name: string, dest: AudioNode): GainNode}} [mix] the sound mixer's channels (sound.js)
 */
export function createAmbience(AC, out, mix) {
  let running = false;
  let place = null;
  let callTimer = 0;
  let bubbleTimer = 0;
  let nodes = null;

  const bus = AC.createGain(); // everything ambient: fades in and out with the sound toggle
  bus.gain.value = 0;
  bus.connect(out);
  // the mixer's sliders: the river, the wind, the birds and animals
  const channel = (name) => (mix ? mix.bus(name, bus) : bus);
  const water = channel('water');
  const wind = channel('wind');
  const wild = channel('wildlife');

  // a short synthetic "mountain air" reverb for the calls
  const verb = AC.createConvolver();
  verb.buffer = impulse(2.2);
  const verbGain = AC.createGain();
  verbGain.gain.value = 0.32;
  verb.connect(verbGain);
  verbGain.connect(wild);

  const callBus = AC.createGain();
  callBus.gain.value = 1;
  callBus.connect(wild);
  callBus.connect(verb);

  function impulse(sec) {
    const len = Math.floor(AC.sampleRate * sec);
    const buf = AC.createBuffer(2, len, AC.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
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

  /* ----- beds: river + wind ----- */

  function startBeds() {
    const t = AC.currentTime;
    const src = (buf) => {
      const s = AC.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.loopStart = Math.random();
      s.start(t, Math.random() * buf.duration);
      return s;
    };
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
    const lfo = (f, depth, target) => {
      const o = AC.createOscillator();
      o.frequency.value = f;
      const g = gain(depth);
      o.connect(g);
      g.connect(target);
      o.start(t);
      return o;
    };

    // brook: bright, fast babble
    const brookSrc = src(white);
    const brookBp = filter('bandpass', 1500, 0.6);
    const brookHs = filter('highshelf', 3500);
    brookHs.gain.value = -6;
    const brookG = gain();
    brookSrc.connect(brookBp).connect(brookHs).connect(brookG).connect(water);
    const brookL1 = lfo(0.23, 0.0025, brookG.gain);
    const brookL2 = lfo(0.71, 0.004, brookBp.frequency);

    // rush: the body of the river — the night river leans on this
    const rushSrc = src(brown);
    const rushLp = filter('lowpass', 700, 0.5);
    const rushG = gain();
    rushSrc.connect(rushLp).connect(rushG).connect(water);
    const rushL = lfo(0.09, 0.005, rushG.gain);

    // rumble: deep current, night only
    const rumbleSrc = src(brown);
    const rumbleLp = filter('lowpass', 170, 0.4);
    const rumbleG = gain();
    rumbleSrc.connect(rumbleLp).connect(rumbleG).connect(water);

    // wind through the pines
    const windSrc = src(white);
    const windBp = filter('bandpass', 420, 0.55);
    const windG = gain();
    windSrc.connect(windBp).connect(windG).connect(wind);
    const windL = lfo(0.07, 220, windBp.frequency);
    const windL2 = lfo(0.05, 0.008, windG.gain);

    nodes = {
      srcs: [brookSrc, rushSrc, rumbleSrc, windSrc],
      lfos: [brookL1, brookL2, rushL, windL, windL2],
      brookG, rushG, rumbleG, windG, rushLp,
    };
    mixBeds(2.5);
  }

  /** Day: a babbling brook. Night: a stronger, deeper river. Both kept well
      under the birds (about 8 dB lower than at first: the river was too loud). */
  function mixBeds(fade = 2) {
    if (!nodes) return;
    const night = isNight();
    const s = season();
    const flow = s === 'spring' ? 1.3 : s === 'winter' ? 0.45 : s === 'autumn' ? 0.85 : 1;
    const windK = s === 'winter' ? 1.8 : s === 'autumn' ? 1.2 : 1;
    const to = (param, v) => param.setTargetAtTime(v, AC.currentTime, fade / 3);
    to(nodes.brookG.gain, (night ? 0.018 : 0.013) * flow);
    to(nodes.rushG.gain, (night ? 0.055 : 0.014) * flow);
    to(nodes.rumbleG.gain, (night ? 0.042 : 0) * flow);
    to(nodes.rushLp.frequency, night ? 1100 : 650);
    to(nodes.windG.gain, (night ? 0.016 : 0.022) * windK);
  }

  function stopBeds() {
    if (!nodes) return;
    const t = AC.currentTime + 0.8;
    for (const s of nodes.srcs) s.stop(t);
    for (const o of nodes.lfos) o.stop(t);
    nodes = null;
  }

  // daytime brook: little bubbles over the babble
  function bubble() {
    if (!running) return;
    bubbleTimer = setTimeout(bubble, rand(90, 420) * (isNight() ? 2.5 : 1));
    if (season() === 'winter' && Math.random() < 0.7) return; // mostly iced over
    const t = AC.currentTime;
    const o = AC.createOscillator();
    const g = AC.createGain();
    const f = rand(380, 1250);
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * rand(1.4, 2.2), t + 0.045);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(rand(0.001, 0.0035), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g).connect(water);
    o.start(t);
    o.stop(t + 0.08);
  }

  /* ----- call building blocks ----- */

  /** A voice: panned, distance-filtered output for one call. */
  function voice(pan, dist) {
    const g = AC.createGain();
    g.gain.value = 1 - dist * 0.65;
    const lp = AC.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 12000 - dist * 8500;
    g.connect(lp);
    if (AC.createStereoPanner) {
      const p = AC.createStereoPanner();
      p.pan.value = pan;
      lp.connect(p).connect(callBus);
    } else lp.connect(callBus);
    return g;
  }

  /** Tone with a pitch contour: pts = [[time, freq], ...] relative to t0. */
  function tone(dest, t0, dur, pts, { type = 'sine', peak = 0.05, attack = 0.015, vib = 0, vibF = 6, release } = {}) {
    const o = AC.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(pts[0][1], t0 + pts[0][0]);
    for (let i = 1; i < pts.length; i++) o.frequency.exponentialRampToValueAtTime(pts[i][1], t0 + pts[i][0]);
    if (vib) {
      const l = AC.createOscillator();
      l.frequency.value = vibF;
      const lg = AC.createGain();
      lg.gain.value = vib;
      l.connect(lg).connect(o.frequency);
      l.start(t0);
      l.stop(t0 + dur + 0.05);
    }
    const g = AC.createGain();
    const rel = release ?? Math.min(0.08, dur * 0.4);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.setValueAtTime(peak, t0 + Math.max(attack, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(dest);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
    return o;
  }

  /** Band-passed noise burst (rasps, croaks, wingbeats). */
  function hiss(dest, t0, dur, freq, q, peak, { attack = 0.01, freqTo } = {}) {
    const s = AC.createBufferSource();
    s.buffer = white;
    const bp = AC.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, t0);
    if (freqTo) bp.frequency.exponentialRampToValueAtTime(freqTo, t0 + dur);
    bp.Q.value = q;
    const g = AC.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(bp).connect(g).connect(dest);
    s.start(t0, Math.random() * Math.max(0, white.duration - dur - 0.1));
    s.stop(t0 + dur + 0.05);
  }

  /** Amplitude-modulated tone: trills, rasps, tremolo. */
  function trill(dest, t0, dur, pts, amF, { type = 'sine', peak = 0.04, depth = 1 } = {}) {
    const am = AC.createGain();
    am.gain.value = 1 - depth / 2;
    const l = AC.createOscillator();
    l.frequency.value = amF;
    const lg = AC.createGain();
    lg.gain.value = depth / 2;
    l.connect(lg).connect(am.gain);
    l.start(t0);
    l.stop(t0 + dur + 0.05);
    am.connect(dest);
    return tone(am, t0, dur, pts, { type, peak });
  }

  /* ----- the calls ----- */

  const CALLS = {
    // Mountain chickadee: a clear "fee-bee-bee", the top note highest
    chickadee(d, t) {
      tone(d, t, 0.3, [[0, 3950], [0.3, 3820]], { peak: 0.05 });
      tone(d, t + 0.36, 0.2, [[0, 3320], [0.2, 3260]], { peak: 0.045 });
      if (Math.random() < 0.7) tone(d, t + 0.62, 0.2, [[0, 3320], [0.2, 3240]], { peak: 0.04 });
    },
    // Steller's jay: harsh "shook-shook-shook"
    stellersJay(d, t) {
      const n = 3 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * 0.22;
        hiss(d, s, 0.13, 2300, 2.5, 0.05);
        tone(d, s, 0.12, [[0, 900], [0.12, 760]], { type: 'sawtooth', peak: 0.012 });
      }
    },
    // Clark's nutcracker: a grating, drawn-out "kraaa"
    nutcracker(d, t) {
      for (let i = 0; i < (Math.random() < 0.5 ? 1 : 2); i++) {
        const s = t + i * 0.75;
        trill(d, s, 0.55, [[0, 1150], [0.55, 1020]], 70, { type: 'sawtooth', peak: 0.03, depth: 0.9 });
        hiss(d, s, 0.55, 1700, 1.2, 0.02);
      }
    },
    // Common raven: deep, hollow croaks
    raven(d, t) {
      const n = 2 + ((Math.random() * 2) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * 0.55;
        trill(d, s, 0.32, [[0, 430], [0.12, 470], [0.32, 360]], 38, { type: 'sawtooth', peak: 0.05, depth: 0.8 });
      }
    },
    // American pika: a short, nasal "eeep!"
    pika(d, t) {
      const n = 1 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(0.35, 0.6);
        tone(d, s, 0.13, [[0, 2750], [0.04, 2900], [0.13, 2350]], { type: 'triangle', peak: 0.045, attack: 0.008 });
      }
    },
    // Yellow-bellied marmot: sharp alarm chirps
    marmot(d, t) {
      const n = 1 + ((Math.random() * 4) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(0.5, 0.8);
        tone(d, s, 0.12, [[0, 2600], [0.03, 3400], [0.12, 2900]], { peak: 0.05, attack: 0.005 });
      }
    },
    // Hoary marmot ("the whistler", Glacier): one long piercing whistle
    hoaryMarmot(d, t) {
      tone(d, t, 0.75, [[0, 2550], [0.08, 2700], [0.75, 2600]], { peak: 0.04, vib: 12, vibF: 9 });
    },
    // Red-tailed hawk: the descending, hoarse "kee-eeeer"
    hawk(d, t) {
      tone(d, t, 1.5, [[0, 3100], [0.25, 3000], [1.5, 2050]], { type: 'sawtooth', peak: 0.012, attack: 0.05, release: 0.6 });
      hiss(d, t, 1.5, 2800, 3, 0.03, { attack: 0.05, freqTo: 2000 });
    },
    // Broad-tailed hummingbird: the male's metallic wing trill, flying past
    hummingbird(d, t) {
      trill(d, t, 1.2, [[0, 6200], [0.6, 6600], [1.2, 6000]], 42, { type: 'square', peak: 0.012, depth: 1 });
      hiss(d, t, 1.2, 6500, 6, 0.02, { attack: 0.3 });
    },
    // Hermit thrush: a pure held note, then a fluty cascade
    hermitThrush(d, t) {
      const base = rand(2100, 2600);
      tone(d, t, 0.38, [[0, base], [0.38, base * 0.99]], { peak: 0.035 });
      for (let i = 0; i < 6; i++) {
        const f = base * (1.25 + i * 0.12 + Math.random() * 0.15);
        tone(d, t + 0.42 + i * 0.07, 0.08, [[0, f], [0.08, f * 1.08]], { peak: 0.022, attack: 0.006 });
      }
    },
    // Bull elk bugle: a rising whistle into a scream, then grunts (autumn rut)
    elkBugle(d, t) {
      tone(d, t, 1.9, [[0, 420], [0.5, 1350], [1.1, 2150], [1.6, 1900], [1.9, 1250]], { peak: 0.03, attack: 0.15, release: 0.35, vib: 18, vibF: 7 });
      tone(d, t, 1.9, [[0, 840], [0.5, 2700], [1.1, 4300], [1.9, 2500]], { type: 'triangle', peak: 0.008, attack: 0.2 });
      for (let i = 0; i < 3; i++) trill(d, t + 2.1 + i * 0.32, 0.18, [[0, 130], [0.18, 105]], 30, { type: 'sawtooth', peak: 0.03 });
    },
    // Great horned owl: "hoo, h'HOO, hoo, hoo"
    greatHornedOwl(d, t) {
      const f = rand(290, 330);
      const beats = [[0, 0.38], [0.62, 0.18], [0.84, 0.48], [1.45, 0.36], [1.95, 0.42]];
      for (const [o, len] of beats) {
        tone(d, t + o, len, [[0, f * 1.04], [len, f * 0.96]], { peak: 0.07, attack: 0.07 });
        hiss(d, t + o, len, f * 2, 2, 0.006, { attack: 0.06 });
      }
    },
    // Northern saw-whet owl: a long, even series of "toots"
    sawWhetOwl(d, t) {
      const n = 8 + ((Math.random() * 8) | 0);
      const f = rand(1050, 1150);
      for (let i = 0; i < n; i++) tone(d, t + i * 0.42, 0.09, [[0, f], [0.09, f * 0.98]], { peak: 0.028, attack: 0.01 });
    },
    // Coyotes: a howl that breaks into yips, sometimes a second voice
    coyote(d, t) {
      tone(d, t, 1.9, [[0, 520], [0.5, 1050], [1.3, 980], [1.9, 650]], { type: 'triangle', peak: 0.02, attack: 0.2, release: 0.5, vib: 25, vibF: 6 });
      for (let i = 0; i < 6; i++) {
        const s = t + 1.7 + i * rand(0.1, 0.16);
        tone(d, s, 0.08, [[0, 850], [0.04, 1350], [0.08, 900]], { type: 'triangle', peak: 0.014, attack: 0.005 });
      }
      if (Math.random() < 0.6) tone(d, t + 0.6, 1.6, [[0, 650], [0.6, 1250], [1.6, 820]], { type: 'triangle', peak: 0.012, attack: 0.2, vib: 30, vibF: 7 });
    },
    // Field crickets on a summer night: several chirping for a while
    crickets(d, t) {
      for (let c = 0; c < 3; c++) {
        const f = rand(4300, 4700);
        const every = rand(0.42, 0.6);
        const off = rand(0, 0.4);
        for (let i = 0; i < 14; i++) {
          for (let p = 0; p < 3; p++) {
            const s = t + off + i * every + p * 0.03;
            tone(d, s, 0.018, [[0, f], [0.018, f]], { peak: 0.012, attack: 0.003 });
          }
        }
      }
    },
    // Boreal chorus frogs: rising "crreeek" like a thumb run along a comb
    chorusFrog(d, t) {
      for (let fr = 0; fr < 3; fr++) {
        const f0 = rand(2100, 2500);
        const start = t + rand(0, 0.8);
        for (let r = 0; r < 5; r++) {
          const s = start + r * rand(0.9, 1.3);
          for (let i = 0; i < 12; i++) {
            const f = f0 * (1 + i * 0.025);
            tone(d, s + i * 0.035, 0.015, [[0, f], [0.015, f]], { type: 'square', peak: 0.008, attack: 0.002 });
          }
        }
      }
    },
    // Common poorwill: "poor-WILL", repeated
    poorwill(d, t) {
      const n = 3 + ((Math.random() * 4) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * 1.1;
        tone(d, s, 0.12, [[0, 1750], [0.12, 1700]], { peak: 0.03 });
        tone(d, s + 0.2, 0.26, [[0, 2200], [0.08, 2500], [0.26, 2250]], { peak: 0.035 });
      }
    },
    // White-tailed ptarmigan: low clucks from the tundra
    ptarmigan(d, t) {
      const n = 4 + ((Math.random() * 5) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(0.12, 0.2);
        trill(d, s, 0.07, [[0, 560], [0.07, 470]], 60, { type: 'square', peak: 0.03 });
      }
    },
    // Sandhill cranes (Jackson Hole): rolling, bugling "garoo-a-a"
    sandhillCrane(d, t) {
      for (let b = 0; b < 2; b++) {
        const s = t + b * rand(0.4, 0.9);
        trill(d, s, 0.9, [[0, 720], [0.3, 820], [0.9, 690]], 24, { type: 'sawtooth', peak: 0.022, depth: 0.95 });
      }
    },
    // Osprey: a series of whistled "cheep" notes
    osprey(d, t) {
      const n = 5 + ((Math.random() * 4) | 0);
      for (let i = 0; i < n; i++) tone(d, t + i * 0.2, 0.12, [[0, 2600], [0.05, 3100], [0.12, 2800]], { peak: 0.03, attack: 0.008 });
    },
    // Varied thrush (Glacier): a long, buzzy whistle on one pitch, then another
    variedThrush(d, t) {
      tone(d, t, 1.4, [[0, rand(2800, 3300)], [1.4, rand(2700, 3200)]], { peak: 0.025, attack: 0.2, release: 0.5, vib: 40, vibF: 38 });
      tone(d, t + 2.4, 1.2, [[0, rand(2000, 2400)], [1.2, rand(1950, 2350)]], { peak: 0.02, attack: 0.2, release: 0.45, vib: 40, vibF: 38 });
    },
    // Common loon (Glacier lakes at night): the long, wavering wail
    loon(d, t) {
      tone(d, t, 2.6, [[0, 880], [0.6, 1320], [1.8, 1250], [2.6, 990]], { peak: 0.026, attack: 0.25, release: 0.8, vib: 14, vibF: 5 });
      if (Math.random() < 0.5) tone(d, t + 3, 2.1, [[0, 990], [0.5, 1480], [2.1, 1100]], { peak: 0.02, attack: 0.25, release: 0.7, vib: 18, vibF: 5 });
    },
    // Wind through an aspen stand: leaves trembling
    aspenRustle(d, t) {
      hiss(d, t, 2.4, 4200, 0.8, 0.03, { attack: 0.8 });
      hiss(d, t + 0.6, 1.6, 6000, 1.2, 0.015, { attack: 0.5 });
    },
  };

  function scheduleCall() {
    if (!running) return;
    const night = isNight();
    callTimer = setTimeout(scheduleCall, rand(night ? 5000 : 3500, night ? 12000 : 9000));
    const kind = pick(pool(place));
    if (!kind || !CALLS[kind]) return;
    const pan = rand(-0.85, 0.85);
    const dist = Math.random() ** 1.4 * 0.85;
    CALLS[kind](voice(pan, dist), AC.currentTime + 0.05);
    document.dispatchEvent(new CustomEvent('rm:critter', { detail: { kind, pan, bird: BIRDS.has(kind) && !night } }));
  }

  const onChange = () => mixBeds(3);
  document.addEventListener('rm:theme', onChange);
  document.addEventListener('rm:season', onChange);

  return {
    start() {
      if (running) return;
      running = true;
      startBeds();
      bus.gain.cancelScheduledValues(AC.currentTime);
      bus.gain.setTargetAtTime(1, AC.currentTime, 0.6);
      bubbleTimer = setTimeout(bubble, 600);
      callTimer = setTimeout(scheduleCall, 1800);
    },
    stop() {
      if (!running) return;
      running = false;
      clearTimeout(callTimer);
      clearTimeout(bubbleTimer);
      bus.gain.cancelScheduledValues(AC.currentTime);
      bus.gain.setTargetAtTime(0, AC.currentTime, 0.15);
      stopBeds();
    },
    /** Route id while its panel is open, null for the range in general. */
    setPlace(id) {
      if (id === place) return;
      place = id;
      if (!running) return;
      // greet the new place soon rather than after a long gap
      clearTimeout(callTimer);
      callTimer = setTimeout(scheduleCall, 1200);
    },
  };
}

/** Its sliders in the sound mixer (sound.js routes each through mix.bus). */
createAmbience.channels = ['water', 'wind', 'wildlife'];
