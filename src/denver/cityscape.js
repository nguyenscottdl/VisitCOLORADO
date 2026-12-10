/* Denver's city soundscape, for Denver.html in place of the mountain one
   (sound.js takes it as its `ambience`; it starts and stops with the site's
   sound button, off by default). All synthesised with WebAudio, no audio
   files, the same way as ambience.js.

   Beds: the roar of the grid and I-25, the hum of the city, wind, voices on
   the sidewalks and patios, rain on the pavement.
   Events: cars and buses going by (wet tyres in rain and slush), the light
   rail's bell, a freight horn from the rail yards, a far siren, footsteps,
   bike bells, dogs, and the city's birds: black-billed magpies, house
   sparrows, rock pigeons, American crows, robins, house finches, Canada geese.

   Day or night (the site's theme) × the four seasons (the site's season):
   - spring day: robins and finches singing, bike bells, a passing shower
   - summer day: busy patios, cicadas, sprinklers, a mower, afternoon thunder
   - autumn day: leaf blowers, skittering leaves, geese, wind
   - winter day: traffic hushed by snow, shovels scraping, magpies and crows
   - spring night: showers, the last robin, quieter streets
   - summer night: crickets, glasses on the patios, a roar from the ballpark
   - autumn night: geese passing over in the dark, wind, a dog
   - winter night: hushed, a snowplough backing up, a train horn far off
   The traffic also follows Denver's real hour (rush hours, the small hours),
   and the page's own forecast (rain, snow, wind; weather.js caches it in
   sessionStorage) when it has one. A distant bell counts the hour by day. */

const root = document.documentElement;
const isNight = () => root.dataset.theme === 'night';
const season = () => root.dataset.season || 'summer';
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Denver's hour and minute, whatever the visitor's time zone. */
function denverNow() {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
    const get = (t) => Number(parts.find((p) => p.type === t)?.value);
    return { h: get('hour') % 24, m: get('minute') };
  } catch {
    const d = new Date();
    return { h: d.getHours(), m: d.getMinutes() };
  }
}

// how full the streets are at each hour, 0..1: two rush hours, empty small hours
const BUSY = [0.14, 0.09, 0.07, 0.07, 0.12, 0.28, 0.55, 0.9, 0.95, 0.75, 0.66, 0.7, 0.76, 0.72, 0.7, 0.8, 0.95, 1, 0.86, 0.7, 0.56, 0.45, 0.32, 0.2];

/** The page's forecast (src/denver/weather.js caches it), as rain / snow / storm / wind. */
function readSky() {
  try {
    const c = JSON.parse(sessionStorage.getItem('dn-wx-v1') || 'null');
    const cur = c?.wx?.current;
    if (!cur || Date.now() - c.t > 3 * 3600e3) return null;
    const k = cur.weather_code;
    const rain = (k >= 51 && k <= 67) || (k >= 80 && k <= 82) || k >= 95 ? (k === 65 || k === 82 || k >= 95 ? 1 : k >= 61 ? 0.7 : 0.4) : 0;
    const snow = (k >= 71 && k <= 77) || k === 85 || k === 86 ? (k === 75 || k === 86 ? 1 : 0.7) : 0;
    return { rain, snow, storm: k >= 95, wind: clamp(((cur.wind_speed_10m ?? 6) - 4) / 24, 0, 1) };
  } catch {
    return null;
  }
}

/* ---------- what you hear, when ---------- */

// the street: picked by how busy it is; the rest of the city's life below
const TRAFFIC = {
  day: { car: 10, bus: 2.5, rail: 1.2, horn: 0.8, siren: 0.2 },
  night: { car: 10, bus: 1, rail: 0.8, horn: 0.2, siren: 0.5 },
};
const LIFE = {
  day: {
    spring: { robin: 4, finch: 3, sparrow: 3, magpie: 2, pigeon: 2, bikeBell: 2, steps: 2, crow: 1, shower: 0.7 },
    summer: { sparrow: 3, robin: 2, cicadas: 3, sprinkler: 2, mower: 1.5, bikeBell: 2, skateboard: 1.2, steps: 2, magpie: 1, pigeon: 1, clink: 1, thunder: 0.8 },
    autumn: { leafBlower: 1.5, leaves: 3, geese: 3, magpie: 2, crow: 2, sparrow: 1, steps: 2, pigeon: 1 },
    winter: { shovel: 3, magpie: 3, crow: 2, pigeon: 2, geese: 1.5, steps: 2, sparrow: 1, plow: 0.8 },
  },
  night: {
    spring: { robin: 1, dog: 1, trainHorn: 2, steps: 1, shower: 1.4, owl: 0.6 },
    summer: { crickets: 4, clink: 2, ballpark: 1, trainHorn: 2, dog: 1, steps: 1 },
    autumn: { geese: 3, trainHorn: 2, dog: 2, leaves: 2, owl: 1, steps: 0.6 },
    winter: { plow: 3, trainHorn: 3, owl: 2, dog: 1 },
  },
};
// birds go quiet in the rain and the snow
const BIRDS = new Set(['robin', 'finch', 'sparrow', 'magpie', 'pigeon', 'crow', 'geese']);

function pick(table) {
  const entries = Object.entries(table);
  const total = entries.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of entries) if ((r -= w) <= 0) return k;
  return entries[0]?.[0];
}

/* ---------- the engine ---------- */

export function createCityscape(AC, out) {
  let running = false;
  let nodes = null;
  let trafficTimer = 0;
  let lifeTimer = 0;
  let skyTimer = 0;
  let sky = readSky();
  let shower = 0; // a passing shower (spring and summer), seconds of AC time it lasts until
  let bellHour = -1;

  const bus = AC.createGain();
  bus.gain.value = 0;
  // snow muffles the whole city: everything goes through this
  const muffle = AC.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = 18000;
  muffle.Q.value = 0.5;
  bus.connect(muffle).connect(out);

  // a short street-canyon reverb: walls close by, a quick bright tail
  const verb = AC.createConvolver();
  verb.buffer = impulse(1.5);
  const verbGain = AC.createGain();
  verbGain.gain.value = 0.28;
  verb.connect(verbGain).connect(bus);
  const callBus = AC.createGain();
  callBus.gain.value = 2.4; // the things that happen sit well over the beds
  callBus.connect(bus);
  callBus.connect(verb);

  function impulse(sec) {
    const len = Math.floor(AC.sampleRate * sec);
    const buf = AC.createBuffer(2, len, AC.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const early = i < AC.sampleRate * 0.06 && Math.random() < 0.004 ? 2.5 : 1; // reflections off the buildings
        d[i] = (Math.random() * 2 - 1) * early * (1 - i / len) ** 2.6;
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

  /* ----- beds ----- */

  function startBeds() {
    const t = AC.currentTime;
    const src = (buf) => {
      const s = AC.createBufferSource();
      s.buffer = buf;
      s.loop = true;
      s.start(t, Math.random() * buf.duration);
      return s;
    };
    const lfo = (f, depth, target) => {
      const o = AC.createOscillator();
      o.frequency.value = f;
      const g = gain(depth);
      o.connect(g).connect(target);
      o.start(t);
      return o;
    };
    // the roar: engines and tyres blurred together over blocks of grid
    const roarSrc = src(brown);
    const roarLp = filter('lowpass', 340, 0.5);
    const roarG = gain();
    roarSrc.connect(roarLp).connect(roarG).connect(bus);
    // tyres on the road, louder and brighter when it's wet
    const tyreSrc = src(white);
    const tyreBp = filter('bandpass', 1100, 0.45);
    const tyreG = gain();
    tyreSrc.connect(tyreBp).connect(tyreG).connect(bus);
    const tyreL = lfo(0.06, 0.004, tyreG.gain);
    // the city's hum: rooftop fans, transformers, everything at once
    const humSrc = src(brown);
    const humBp = filter('bandpass', 118, 3);
    const humG = gain();
    humSrc.connect(humBp).connect(humG).connect(bus);
    // wind between the towers
    const windSrc = src(white);
    const windBp = filter('bandpass', 520, 0.5);
    const windG = gain();
    windSrc.connect(windBp).connect(windG).connect(bus);
    const windL = lfo(0.06, 260, windBp.frequency);
    const windL2 = lfo(0.045, 0.006, windG.gain);
    // voices: a murmur with the lilt of speech
    const talkSrc = src(white);
    const talkBp = filter('bandpass', 640, 1.3);
    const talkAm = gain(0.6);
    const talkG = gain();
    talkSrc.connect(talkBp).connect(talkAm).connect(talkG).connect(bus);
    const talkL1 = lfo(3.1, 0.25, talkAm.gain);
    const talkL2 = lfo(5.3, 0.18, talkAm.gain);
    const talkL3 = lfo(0.31, 160, talkBp.frequency);
    // rain on the pavement and the roofs
    const rainSrc = src(white);
    const rainHp = filter('highpass', 2000, 0.5);
    const rainLp = filter('lowpass', 9000, 0.5);
    const rainG = gain();
    rainSrc.connect(rainHp).connect(rainLp).connect(rainG).connect(bus);

    nodes = {
      srcs: [roarSrc, tyreSrc, humSrc, windSrc, talkSrc, rainSrc],
      lfos: [tyreL, windL, windL2, talkL1, talkL2, talkL3],
      roarG, roarLp, tyreG, tyreBp, humG, windG, talkG, rainG,
    };
    mixBeds(2.5);
  }

  /** How full the streets sound: Denver's real hour, leaned towards the theme. */
  function streets() {
    const b = BUSY[denverNow().h];
    return isNight() ? 0.22 + 0.3 * b : 0.5 + 0.5 * b;
  }
  const raining = () => Math.max(sky?.rain || 0, AC.currentTime < shower ? 0.6 : 0);
  const snowing = () => sky?.snow || 0;

  function mixBeds(fade = 2) {
    if (!nodes) return;
    const night = isNight();
    const s = season();
    const k = streets();
    const wet = raining();
    const snow = snowing();
    const winterQuiet = s === 'winter' ? 0.85 : 1;
    const windK = (sky ? 0.4 + sky.wind : 0.6) * (s === 'winter' ? 1.5 : s === 'autumn' ? 1.25 : s === 'spring' ? 1.1 : 0.9);
    const patio = { summer: 1, spring: 0.7, autumn: 0.6, winter: 0.3 }[s];
    const to = (param, v) => param.setTargetAtTime(v, AC.currentTime, fade / 3);
    to(nodes.roarG.gain, 0.065 * k * winterQuiet * (1 - 0.3 * snow));
    to(nodes.roarLp.frequency, snow ? 220 : night ? 300 : 360);
    to(nodes.tyreG.gain, 0.012 * k * (1 + 2.2 * wet) * (1 - 0.5 * snow));
    to(nodes.tyreBp.frequency, wet ? 2300 : 1100);
    to(nodes.humG.gain, night ? 0.05 : 0.03);
    to(nodes.windG.gain, 0.011 * windK);
    to(nodes.talkG.gain, (night ? 0.006 : 0.013) * patio * (1 - 0.6 * wet) * (1 - 0.6 * snow) * (0.5 + k));
    to(nodes.rainG.gain, 0.045 * wet);
    to(muffle.frequency, snow ? 3200 : 18000);
  }

  function stopBeds() {
    if (!nodes) return;
    const t = AC.currentTime + 0.8;
    for (const s of nodes.srcs) s.stop(t);
    for (const o of nodes.lfos) o.stop(t);
    nodes = null;
  }

  /* ----- building blocks ----- */

  /** One sound's output: panned (and moving, for things going by), farther = duller and quieter. */
  function voice(pan, dist, panTo = null, dur = 0) {
    const g = gain(1 - dist * 0.6);
    const lp = filter('lowpass', 13000 - dist * 9500, 0.5);
    g.connect(lp);
    if (AC.createStereoPanner) {
      const p = AC.createStereoPanner();
      const t = AC.currentTime;
      p.pan.setValueAtTime(pan, t);
      if (panTo != null) p.pan.linearRampToValueAtTime(panTo, t + dur);
      lp.connect(p).connect(callBus);
    } else lp.connect(callBus);
    return g;
  }

  function tone(dest, t0, dur, pts, { type = 'sine', peak = 0.05, attack = 0.015, release, vib = 0, vibF = 6 } = {}) {
    const o = AC.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(pts[0][1], t0 + pts[0][0]);
    for (let i = 1; i < pts.length; i++) o.frequency.exponentialRampToValueAtTime(pts[i][1], t0 + pts[i][0]);
    if (vib) {
      const l = AC.createOscillator();
      l.frequency.value = vibF;
      const lg = gain(vib);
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

  function trill(dest, t0, dur, pts, amF, { type = 'sine', peak = 0.04, depth = 1 } = {}) {
    const am = gain(1 - depth / 2);
    const l = AC.createOscillator();
    l.frequency.value = amF;
    const lg = gain(depth / 2);
    l.connect(lg).connect(am.gain);
    l.start(t0);
    l.stop(t0 + dur + 0.05);
    am.connect(dest);
    return tone(am, t0, dur, pts, { type, peak });
  }

  /** A struck bell or a glass: inharmonic partials that ring down. */
  function bell(dest, t0, f, partials, decay, peak) {
    partials.forEach(([ratio, amp], i) => tone(dest, t0, decay * (1 - i * 0.08), [[0, f * ratio], [decay, f * ratio * 0.999]], { peak: peak * amp, attack: 0.004, release: decay * 0.85 }));
  }

  /** A swell: rises over `up`, holds, falls over `down` (engines, crowds, machines). */
  function swell(dest, peak, up, hold, down) {
    const g = AC.createGain();
    const t = AC.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + up);
    g.gain.setValueAtTime(peak, t + up + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + up + hold + down);
    g.connect(dest);
    return g;
  }

  function loopNoise(dest, t0, dur, buf, type, f, q) {
    const s = AC.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    const fl = filter(type, f, q);
    s.connect(fl).connect(dest);
    s.start(t0, Math.random() * buf.duration);
    s.stop(t0 + dur);
    return fl;
  }

  /* ----- the sounds ----- */

  const side = () => (Math.random() < 0.5 ? -1 : 1);

  const SOUNDS = {
    /* --- the street --- */
    // a car going by: tyre roar that swells and passes, the engine underneath
    car() {
      const dur = rand(2.2, 3.8);
      const s = side();
      const dist = rand(0.1, 0.7);
      const d = voice(-0.9 * s, dist, 0.9 * s, dur);
      const t = AC.currentTime + 0.05;
      const wet = raining() > 0.2 || snowing() > 0.2;
      const env = swell(d, 1, dur * 0.48, 0.05, dur * 0.47);
      const f0 = rand(650, 900);
      hiss(env, t, dur, f0, 0.6, wet ? 0.08 : 0.06, { attack: dur * 0.45, freqTo: f0 * 0.62 });
      if (wet) hiss(env, t, dur, 3800, 0.5, 0.05, { attack: dur * 0.45, type: 'highpass' }); // spray off wet tyres
      tone(env, t, dur, [[0, rand(85, 110)], [dur * 0.5, rand(115, 140)], [dur, rand(70, 90)]], { type: 'sawtooth', peak: 0.012, attack: dur * 0.4, release: dur * 0.45 });
    },
    // a city bus: deep diesel, sometimes the sigh of its air brakes
    bus() {
      const dur = rand(4, 5.5);
      const s = side();
      const d = voice(-0.7 * s, rand(0.15, 0.6), 0.7 * s, dur);
      const t = AC.currentTime + 0.05;
      const env = swell(d, 1, dur * 0.45, 0.4, dur * 0.4);
      trill(env, t, dur, [[0, 58], [dur * 0.5, 66], [dur, 52]], 21, { type: 'sawtooth', peak: 0.03, depth: 0.5 });
      hiss(env, t, dur, 520, 0.5, 0.05, { attack: dur * 0.4 });
      if (Math.random() < 0.5) {
        const b = t + dur * 0.5;
        hiss(d, b, 0.9, 3600, 0.7, 0.05, { attack: 0.02, freqTo: 2400 });
        hiss(d, b + 1.1, 0.5, 2800, 0.8, 0.025, { attack: 0.03 });
      }
    },
    // the light rail: two strokes of its bell, the motors winding up, the wheels on the joints
    rail() {
      const dist = rand(0.2, 0.6);
      const s = side();
      const t = AC.currentTime + 0.05;
      const d = voice(0.3 * s, dist);
      const f = rand(930, 990);
      for (let i = 0; i < 2; i++) bell(d, t + i * 0.42, f, [[1, 1], [2.76, 0.45], [5.4, 0.2]], 1.3, 0.018);
      const run = voice(-0.8 * s, dist + 0.1, 0.8 * s, 6);
      tone(run, t + 0.9, 5, [[0, 330], [4, 690], [5, 720]], { peak: 0.007, attack: 1.2, release: 1.5 });
      hiss(run, t + 0.9, 5, 900, 0.5, 0.03, { attack: 2 });
      for (let j = 0; j < 4; j++) {
        const c = t + 1.8 + j * 0.95;
        hiss(run, c, 0.05, 700, 1, 0.05, { attack: 0.004 });
        hiss(run, c + 0.16, 0.05, 700, 1, 0.045, { attack: 0.004 });
      }
    },
    // a car horn, short (one tap, sometimes two)
    horn() {
      const d = voice(rand(-0.8, 0.8), rand(0.3, 0.8));
      const t = AC.currentTime + 0.05;
      const n = Math.random() < 0.35 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const s = t + i * 0.32;
        const len = n === 2 ? 0.18 : rand(0.2, 0.45);
        tone(d, s, len, [[0, 415], [len, 412]], { type: 'square', peak: 0.007, attack: 0.01 });
        tone(d, s, len, [[0, 494], [len, 491]], { type: 'square', peak: 0.007, attack: 0.01 });
      }
    },
    // a siren, many blocks off
    siren() {
      const d = voice(rand(-0.6, 0.6), 0.85);
      const t = AC.currentTime + 0.05;
      const dur = rand(8, 12);
      const env = swell(d, 1, 3, dur - 6, 3);
      const o = AC.createOscillator();
      o.type = 'triangle';
      o.frequency.value = 950;
      const l = AC.createOscillator();
      l.frequency.value = 0.24;
      const lg = gain(330);
      l.connect(lg).connect(o.frequency);
      const g = gain(0.022);
      o.connect(g).connect(env);
      o.start(t);
      l.start(t);
      o.stop(t + dur);
      l.stop(t + dur);
    },

    /* --- the city's birds --- */
    // black-billed magpie: a harsh, rattling "chek-chek-chek"
    magpie() {
      const d = voice(rand(-0.8, 0.8), rand(0.1, 0.6));
      const t = AC.currentTime + 0.05;
      const n = 5 + ((Math.random() * 6) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(0.09, 0.13);
        hiss(d, s, 0.06, 2600, 1.6, 0.045, { attack: 0.005 });
        tone(d, s, 0.05, [[0, 1050], [0.05, 900]], { type: 'sawtooth', peak: 0.008, attack: 0.004 });
      }
    },
    // house sparrow: "chirrup", over and over
    sparrow() {
      const d = voice(rand(-0.8, 0.8), rand(0, 0.5));
      const t = AC.currentTime + 0.05;
      const n = 3 + ((Math.random() * 5) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(0.22, 0.34);
        const f = rand(3100, 3600);
        tone(d, s, 0.1, [[0, f], [0.03, f * 1.28], [0.1, f * 0.9]], { peak: 0.03, attack: 0.006 });
      }
    },
    // rock pigeon: a soft, throaty "coo-roo-c'too"
    pigeon() {
      const d = voice(rand(-0.6, 0.6), rand(0, 0.4));
      const t = AC.currentTime + 0.05;
      trill(d, t, 0.45, [[0, 470], [0.2, 540], [0.45, 450]], 32, { peak: 0.024, depth: 0.7 });
      trill(d, t + 0.55, 0.3, [[0, 500], [0.3, 440]], 32, { peak: 0.02, depth: 0.7 });
      trill(d, t + 0.95, 0.5, [[0, 520], [0.15, 560], [0.5, 430]], 30, { peak: 0.02, depth: 0.7 });
    },
    // American crow: "caw, caw, caw"
    crow() {
      const d = voice(rand(-0.8, 0.8), rand(0.2, 0.7));
      const t = AC.currentTime + 0.05;
      const n = 2 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(0.42, 0.55);
        tone(d, s, 0.3, [[0, 720], [0.08, 760], [0.3, 560]], { type: 'sawtooth', peak: 0.018, attack: 0.02 });
        hiss(d, s, 0.3, 1500, 1.2, 0.035, { attack: 0.02 });
      }
    },
    // American robin: a caroling string of rising and falling phrases
    robin() {
      const d = voice(rand(-0.8, 0.8), rand(0.1, 0.5));
      const t = AC.currentTime + 0.05;
      const n = 4 + ((Math.random() * 5) | 0);
      let s = t;
      for (let i = 0; i < n; i++) {
        const f = rand(2100, 2900);
        tone(d, s, 0.17, [[0, f], [0.07, f * rand(1.1, 1.25)], [0.17, f * rand(0.85, 0.95)]], { peak: 0.02, attack: 0.012 });
        s += i % 3 === 2 ? rand(0.4, 0.6) : rand(0.21, 0.27);
      }
    },
    // house finch: a quick, jumbled warble ending on a buzz
    finch() {
      const d = voice(rand(-0.8, 0.8), rand(0.1, 0.5));
      const t = AC.currentTime + 0.05;
      const n = 9 + ((Math.random() * 6) | 0);
      for (let i = 0; i < n; i++) {
        const f = rand(2600, 4600);
        tone(d, t + i * 0.065, 0.055, [[0, f], [0.055, f * rand(0.8, 1.2)]], { peak: 0.022, attack: 0.006 });
      }
      trill(d, t + n * 0.065 + 0.03, 0.26, [[0, 3600], [0.26, 3100]], 85, { peak: 0.018, depth: 0.9 });
    },
    // Canada geese going over: a ragged chorus of "ah-honk", crossing the sky
    geese() {
      const dur = rand(5, 8);
      const s = side();
      const d = voice(-0.9 * s, rand(0.2, 0.55), 0.9 * s, dur);
      const t = AC.currentTime + 0.05;
      const env = swell(d, 1, dur * 0.4, dur * 0.2, dur * 0.4);
      const n = 10 + ((Math.random() * 10) | 0);
      for (let i = 0; i < n; i++) {
        const h = t + rand(0, dur - 0.4);
        const f = rand(330, 420);
        tone(env, h, 0.09, [[0, f * 0.85], [0.09, f]], { type: 'sawtooth', peak: 0.011, attack: 0.01 });
        tone(env, h + 0.1, 0.16, [[0, f * 1.25], [0.05, f * 1.4], [0.16, f * 1.15]], { type: 'sawtooth', peak: 0.017, attack: 0.01 });
      }
    },
    // a great horned owl in a park's cottonwoods
    owl() {
      const d = voice(rand(-0.7, 0.7), rand(0.4, 0.8));
      const t = AC.currentTime + 0.05;
      const f = rand(290, 330);
      for (const [o, len] of [[0, 0.38], [0.62, 0.18], [0.84, 0.48], [1.45, 0.36], [1.95, 0.42]]) tone(d, t + o, len, [[0, f * 1.04], [len, f * 0.96]], { peak: 0.022, attack: 0.07 });
    },

    /* --- people, machines and weather --- */
    // footsteps going by on the sidewalk (crunching, if there's snow)
    steps() {
      const n = 6 + ((Math.random() * 8) | 0);
      const s = side();
      const d = voice(-0.6 * s, rand(0, 0.35), 0.6 * s, n * 0.5);
      const t = AC.currentTime + 0.05;
      const snowy = season() === 'winter' || snowing() > 0.2;
      for (let i = 0; i < n; i++) {
        const st = t + i * rand(0.46, 0.54);
        const v = Math.sin((i / (n - 1)) * Math.PI) + 0.15;
        if (snowy) hiss(d, st, 0.13, 2400, 0.5, 0.07 * v, { attack: 0.02 });
        else hiss(d, st, 0.05, 1900, 1.4, 0.09 * v, { attack: 0.003 });
      }
    },
    // a bicycle bell, two quick rings
    bikeBell() {
      const d = voice(rand(-0.7, 0.7), rand(0.05, 0.4));
      const t = AC.currentTime + 0.05;
      for (let i = 0; i < 2; i++) bell(d, t + i * 0.16, 3150, [[1, 1], [1.37, 0.5], [2.1, 0.25]], 0.55, 0.018);
    },
    // a dog somewhere down the block
    dog() {
      const d = voice(rand(-0.8, 0.8), rand(0.4, 0.85));
      const t = AC.currentTime + 0.05;
      const n = 2 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(0.3, 0.45);
        tone(d, s, 0.13, [[0, 520], [0.04, 620], [0.13, 380]], { type: 'sawtooth', peak: 0.03, attack: 0.01 });
        hiss(d, s, 0.13, 1300, 1.5, 0.045, { attack: 0.01 });
      }
    },
    // glasses on a patio
    clink() {
      const d = voice(rand(-0.6, 0.6), rand(0.15, 0.5));
      const t = AC.currentTime + 0.05;
      const n = 1 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) bell(d, t + i * rand(0.12, 0.6), rand(2400, 3300), [[1, 1], [1.58, 0.6], [2.31, 0.35]], 0.4, 0.018);
    },
    // a freight horn from the rail yards along the Platte: long, long, short, long
    trainHorn() {
      const d = voice(rand(-0.5, 0.5), rand(0.7, 0.9));
      const t = AC.currentTime + 0.05;
      const chord = [277, 330, 415, 554];
      let s = t;
      for (const len of [1.8, 1.8, 0.7, 2.6]) {
        for (const f of chord) tone(d, s, len, [[0, f], [len, f * 0.995]], { type: 'sawtooth', peak: 0.0085, attack: 0.08, release: 0.25 });
        s += len + 0.35;
      }
    },
    // cicadas in the street trees: a rising, fading electric buzz
    cicadas() {
      const d = voice(rand(-0.8, 0.8), rand(0.2, 0.6));
      const dur = rand(5, 8);
      const env = swell(d, 1, dur * 0.4, dur * 0.3, dur * 0.3);
      const t = AC.currentTime + 0.05;
      const am = gain(0.5);
      const l = AC.createOscillator();
      l.frequency.setValueAtTime(90, t);
      l.frequency.linearRampToValueAtTime(140, t + dur);
      const lg = gain(0.5);
      l.connect(lg).connect(am.gain);
      l.start(t);
      l.stop(t + dur);
      am.connect(env);
      hiss(am, t, dur, 4600, 5, 0.1, { attack: dur * 0.4 });
    },
    // crickets after dark: snowy tree crickets chirping together
    crickets() {
      const d = voice(rand(-0.8, 0.8), rand(0.1, 0.5));
      const t = AC.currentTime + 0.05;
      const f = rand(2700, 2900);
      const every = rand(0.48, 0.6);
      for (let i = 0; i < 16; i++) for (let p = 0; p < 4; p++) tone(d, t + i * every + p * 0.035, 0.022, [[0, f], [0.022, f]], { peak: 0.02, attack: 0.004 });
    },
    // an impact sprinkler: the tick-tick-tick out, the quick rattle back
    sprinkler() {
      const d = voice(rand(-0.8, 0.8), rand(0.2, 0.5));
      const t = AC.currentTime + 0.05;
      let s = t;
      for (let i = 0; i < 20; i++, s += 0.21) hiss(d, s, 0.03, 3200, 2, 0.065, { attack: 0.002 });
      for (let i = 0; i < 18; i++, s += 0.045) hiss(d, s, 0.02, 3400, 2, 0.045, { attack: 0.002 });
      hiss(d, t, s - t, 5000, 0.6, 0.012, { attack: 0.3 });
    },
    // a lawn mower two yards over
    mower() {
      const dur = rand(6, 10);
      const d = voice(rand(-0.8, 0.8), rand(0.5, 0.8));
      const env = swell(d, 1, 1.5, dur - 3.5, 2);
      const t = AC.currentTime + 0.05;
      trill(env, t, dur, [[0, 96], [dur / 2, 104], [dur, 92]], 24, { type: 'sawtooth', peak: 0.022, depth: 0.4 });
      hiss(env, t, dur, 900, 0.6, 0.03, { attack: 1.2 });
    },
    // a leaf blower somewhere down the street
    leafBlower() {
      const dur = rand(5, 9);
      const d = voice(rand(-0.8, 0.8), rand(0.5, 0.85));
      const env = swell(d, 1, 1, dur - 2.5, 1.5);
      const t = AC.currentTime + 0.05;
      tone(env, t, dur, [[0, 175], [dur * 0.3, 210], [dur, 190]], { type: 'sawtooth', peak: 0.011, attack: 0.6, release: 1 });
      hiss(env, t, dur, 1600, 0.7, 0.045, { attack: 0.8 });
    },
    // dry leaves skittering along the gutter in a gust
    leaves() {
      const dur = rand(1.4, 2.4);
      const s = side();
      const d = voice(-0.7 * s, rand(0.05, 0.4), 0.7 * s, dur);
      const t = AC.currentTime + 0.05;
      const n = 14 + ((Math.random() * 14) | 0);
      for (let i = 0; i < n; i++) hiss(d, t + rand(0, dur), 0.03, rand(3000, 6500), 1.5, rand(0.025, 0.065), { attack: 0.003 });
      hiss(d, t, dur, 900, 0.6, 0.025, { attack: dur * 0.4 });
    },
    // a snow shovel on the sidewalk: scrape, scrape, the thump of the snow
    shovel() {
      const d = voice(rand(-0.8, 0.8), rand(0.15, 0.6));
      const t = AC.currentTime + 0.05;
      const n = 2 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const s = t + i * rand(1.4, 2);
        hiss(d, s, 0.7, 1900, 0.9, 0.035, { attack: 0.08, freqTo: 1300 });
        tone(d, s + 0.95, 0.12, [[0, 130], [0.12, 80]], { peak: 0.03, attack: 0.005 });
      }
    },
    // a snowplough: its blade on the road, the engine, the beeper backing up
    plow() {
      const dur = rand(7, 10);
      const s = side();
      const d = voice(-0.6 * s, rand(0.35, 0.7), 0.6 * s, dur);
      const env = swell(d, 1, 2, dur - 4, 2);
      const t = AC.currentTime + 0.05;
      loopNoise(swell(env, 0.07, 1, dur - 2, 1), t, dur, brown, 'lowpass', 160, 0.5);
      loopNoise(swell(env, 0.03, 1.5, dur - 3, 1.5), t, dur, white, 'bandpass', 950, 0.9);
      if (Math.random() < 0.6) {
        const b = voice(0.4 * s, rand(0.4, 0.7));
        for (let i = 0; i < 5; i++) tone(b, t + dur * 0.3 + i * 0.9, 0.45, [[0, 1040], [0.45, 1040]], { type: 'square', peak: 0.004, attack: 0.01 });
      }
    },
    // thunder rolling in off the plains (summer afternoons)
    thunder() {
      const d = voice(rand(-0.6, 0.6), rand(0.5, 0.8));
      const t = AC.currentTime + 0.05;
      const dur = rand(4, 7);
      hiss(d, t, 0.4, 900, 0.5, 0.04, { attack: 0.02, freqTo: 300 });
      hiss(d, t + 0.1, dur, 140, 0.6, 0.18, { attack: 0.6, freqTo: 55, buf: brown });
    },
    // a passing shower: the rain bed swells for a minute (spring, summer)
    shower() {
      if (raining() > 0) return;
      shower = AC.currentTime + rand(40, 75);
      mixBeds(6);
      setTimeout(() => mixBeds(8), (shower - AC.currentTime) * 1000 + 100);
    },
    // a skateboard rolling over the sidewalk joints
    skateboard() {
      const dur = rand(2.5, 3.5);
      const s = side();
      const d = voice(-0.8 * s, rand(0.1, 0.45), 0.8 * s, dur);
      const t = AC.currentTime + 0.05;
      const env = swell(d, 1, 0.6, dur - 1.4, 0.8);
      loopNoise(swell(env, 0.06, 0.3, dur - 0.8, 0.5), t, dur, brown, 'bandpass', 320, 0.8);
      for (let i = 0; i < Math.floor(dur / 0.36); i++) hiss(env, t + i * 0.36, 0.03, 900, 1.5, 0.04, { attack: 0.003 });
    },
    // a roar from the ballpark (summer nights): the crowd swells and settles
    ballpark() {
      const d = voice(rand(-0.4, 0.4), 0.85);
      const t = AC.currentTime + 0.05;
      const env = swell(d, 1, 1.1, 1.6, 2.8);
      hiss(env, t, 5.6, 900, 0.6, 0.05, { attack: 1 });
      hiss(env, t, 5.6, 2200, 0.8, 0.02, { attack: 1 });
    },
  };

  /* ----- the hour bell ----- */

  function hourBell() {
    const { h, m } = denverNow();
    if (m !== 0 || h === bellHour || isNight() || h < 8 || h > 20) return;
    bellHour = h;
    const d = voice(rand(-0.3, 0.3), 0.8);
    const t = AC.currentTime + 0.05;
    const n = h % 12 || 12;
    for (let i = 0; i < n; i++) bell(d, t + i * 2.3, 392, [[0.5, 0.7], [1, 1], [1.19, 0.5], [1.5, 0.35], [2, 0.3], [2.52, 0.15]], 3.2, 0.012);
  }

  /* ----- scheduling ----- */

  const live = () => running && AC.state === 'running';

  function scheduleTraffic() {
    if (!running) return;
    const k = streets();
    trafficTimer = setTimeout(scheduleTraffic, rand(1100, 3800) / k);
    if (!live()) return;
    const kind = pick(TRAFFIC[isNight() ? 'night' : 'day']);
    if (kind === 'car' && Math.random() > k + 0.2) return; // small hours: fewer cars
    SOUNDS[kind]?.();
  }

  function scheduleLife() {
    if (!running) return;
    const night = isNight();
    lifeTimer = setTimeout(scheduleLife, rand(night ? 4500 : 2500, night ? 10000 : 7000));
    if (!live()) return;
    hourBell();
    const kind = pick(LIFE[night ? 'night' : 'day'][season()]);
    if (BIRDS.has(kind) && (raining() > 0.3 || snowing() > 0.5) && Math.random() < 0.7) return;
    SOUNDS[kind]?.();
  }

  function watchSky() {
    if (!running) return;
    skyTimer = setTimeout(watchSky, 60000);
    const next = readSky();
    if (JSON.stringify(next) !== JSON.stringify(sky)) {
      sky = next;
      mixBeds(5);
    }
    mixBeds(20); // the hour moves on
  }

  const onChange = () => mixBeds(3);
  document.addEventListener('rm:theme', onChange);
  document.addEventListener('rm:season', onChange);

  return {
    start() {
      if (running) return;
      running = true;
      sky = readSky();
      startBeds();
      bus.gain.cancelScheduledValues(AC.currentTime);
      bus.gain.setTargetAtTime(1, AC.currentTime, 0.6);
      trafficTimer = setTimeout(scheduleTraffic, 700);
      lifeTimer = setTimeout(scheduleLife, 1600);
      skyTimer = setTimeout(watchSky, 60000);
    },
    stop() {
      if (!running) return;
      running = false;
      clearTimeout(trafficTimer);
      clearTimeout(lifeTimer);
      clearTimeout(skyTimer);
      bus.gain.cancelScheduledValues(AC.currentTime);
      bus.gain.setTargetAtTime(0, AC.currentTime, 0.15);
      stopBeds();
    },
    /** The city has no route panels; kept for sound.js. */
    setPlace() {},
    /** For testing: play one sound by name. */
    play(kind) {
      if (live()) SOUNDS[kind]?.();
    },
  };
}
