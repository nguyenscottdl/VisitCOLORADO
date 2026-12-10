/* Optional sound: soft UI ticks, snow chimes and the ambient soundscape
   (river, wind, birds and animals: ambience.js). Off by default; nothing plays
   until toggled. The day/night switch is deliberately silent. Every part goes
   through a slider of the sound mixer (mixer.js): all sound, clicks, and the
   soundscape's own channels. */

import { createAmbience } from './ambience.js';
import { bus, declare, initMixer } from './mixer.js';

const SILENT = '#soundToggle, #themeToggle, #mixerToggle';

/**
 * @param {{ambience?: (AC: AudioContext, out: AudioNode, mix?: {bus(name: string, dest: AudioNode): GainNode}) => {start(): void, stop(): void, setPlace(id: string | null): void}}} [o]
 *   another soundscape in place of the mountain one (Denver.html uses the city's, src/denver/cityscape.js).
 *   A soundscape that lists its mixer channels (`factory.channels = ['water', 'wind']`) gets
 *   `mix.bus(name, dest)` to route each part through its slider; one that doesn't is one
 *   "Soundscape" slider (src/modules/mixer.js).
 */
export function initSound({ ambience: makeAmbience = createAmbience } = {}) {
  const btn = document.getElementById('soundToggle');
  let on = false;
  let AC = null;
  let master = null;
  let ui = null;
  let ambience = null;
  let place = null;
  let lastHover = null;
  const channels = Array.isArray(makeAmbience.channels) ? makeAmbience.channels : null;
  declare('master', 'ui', ...(channels || ['scene']));
  initMixer();

  function init() {
    if (AC) return;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain();
      master.gain.value = 0.8;
      master.connect(bus(AC, 'master', AC.destination));
      ui = bus(AC, 'ui', master);
      const mix = { bus: (name, dest) => bus(AC, name, dest) };
      ambience = channels ? makeAmbience(AC, master, mix) : makeAmbience(AC, bus(AC, 'scene', master), mix);
      ambience.setPlace(place);
    } catch {
      AC = null;
    }
  }

  function env(node, peak, dur) {
    const g = AC.createGain();
    const t = AC.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(g);
    g.connect(ui);
    return g;
  }

  function tick() {
    if (!on || !AC) return;
    const o = AC.createOscillator();
    o.type = 'square';
    o.frequency.value = 1900;
    env(o, 0.012, 0.045);
    o.start();
    o.stop(AC.currentTime + 0.06);
  }

  function press() {
    if (!on || !AC) return;
    const o = AC.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(340, AC.currentTime);
    o.frequency.exponentialRampToValueAtTime(120, AC.currentTime + 0.12);
    env(o, 0.06, 0.14);
    o.start();
    o.stop(AC.currentTime + 0.16);
  }

  function woosh() {
    if (!on || !AC) return;
    const len = Math.floor(AC.sampleRate * 0.35);
    const buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = AC.createBufferSource();
    src.buffer = buf;
    const f = AC.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 600;
    f.Q.value = 0.8;
    src.connect(f);
    env(f, 0.07, 0.32);
    src.start();
  }

  function chime() {
    if (!on || !AC) return;
    const notes = [1318.5, 1567.98, 1760, 2093, 2349.3];
    for (let i = 0; i < 4; i++) {
      const start = AC.currentTime + i * 0.07;
      const o = AC.createOscillator();
      o.type = 'sine';
      o.frequency.value = notes[(Math.random() * notes.length) | 0];
      const g = AC.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.025, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      o.connect(g);
      g.connect(ui);
      o.start(start);
      o.stop(start + 1);
    }
  }

  btn?.addEventListener('click', () => {
    on = !on;
    if (on) {
      init();
      AC?.resume();
      ambience?.start();
      press();
    } else {
      ambience?.stop();
    }
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on');
  });

  document.addEventListener('pointerover', (e) => {
    if (!on) return;
    const el = e.target.closest?.('a, button');
    if (el && el !== lastHover && !el.matches(SILENT)) tick();
    lastHover = el;
  });

  document.addEventListener('click', (e) => {
    const el = e.target.closest?.('a, button');
    if (el && !el.matches(SILENT)) press();
  });

  document.addEventListener('visibilitychange', () => {
    if (!AC) return;
    if (document.hidden) AC.suspend();
    else if (on) AC.resume();
  });

  return {
    tick,
    press,
    woosh,
    chime,
    /** The ambience takes on a route's own wildlife while its panel is open. */
    setPlace(id) {
      place = id || null;
      ambience?.setPlace(place);
    },
    get on() {
      return on;
    },
  };
}
