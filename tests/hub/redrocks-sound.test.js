import { test, ok, eq } from './run.js';
import { createAmphitheatre } from '../../src/redrocks/amphitheatre.js';

const SR = 48000;
const ctx = (sec = 4) => new OfflineAudioContext(2, SR * sec, SR);
const db = (v) => 20 * Math.log10(Math.max(v, 1e-12));

/* RMS and peak of both channels between two times, in seconds. */
function level(buf, from = 0, to = buf.duration) {
  let sum = 0;
  let peak = 0;
  let n = 0;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = Math.floor(from * SR); i < Math.min(d.length, Math.floor(to * SR)); i++) {
      sum += d[i] * d[i];
      peak = Math.max(peak, Math.abs(d[i]));
      n++;
    }
  }
  return { rms: db(Math.sqrt(sum / Math.max(1, n))), peak };
}

test('start twice keeps one set of beds', () => {
  const AC = ctx();
  const s = createAmphitheatre(AC, AC.destination);
  s.start();
  s.start();
  eq(s.beds, 2, 'beds');
  eq(s.running, true, 'running');
  s.stop();
});

test('every one-shot plays without throwing', () => {
  const AC = ctx();
  const s = createAmphitheatre(AC, AC.destination);
  s.start();
  for (const kind of ['check', 'applause', 'wren', 'gust', 'crickets']) s.play(kind);
  s.stop();
});

test('it makes sound, at a sane level', async () => {
  const AC = ctx();
  const s = createAmphitheatre(AC, AC.destination);
  s.start();
  s.play('check');
  const buf = await AC.startRendering();
  s.stop();
  const { rms, peak } = level(buf);
  ok(rms > -60 && rms < -20, `rms ${rms.toFixed(1)} dBFS`);
  ok(peak < 0.9, `peak ${peak.toFixed(3)}`);
});

test('stop goes silent', async () => {
  const AC = ctx();
  const s = createAmphitheatre(AC, AC.destination);
  s.start();
  s.play('applause');
  s.stop();
  const buf = await AC.startRendering();
  const { rms } = level(buf, 3, 4);
  ok(rms < -80, `last second ${rms.toFixed(1)} dBFS`);
});

test('ducks while something else plays, and comes back', async () => {
  const quiet = ctx(3);
  const a = createAmphitheatre(quiet, quiet.destination);
  a.start();
  a.setPlace(null);
  const ducked = level(await quiet.startRendering(), 2, 3).rms;
  a.stop();
  const open = ctx(3);
  const b = createAmphitheatre(open, open.destination);
  b.setPlace('amphitheatre');
  b.start();
  const full = level(await open.startRendering(), 2, 3).rms;
  b.stop();
  ok(full - ducked > 6, `open ${full.toFixed(1)} dB, ducked ${ducked.toFixed(1)} dB`);
});

test('channels for the mixer', () => {
  eq(createAmphitheatre.channels.join(), 'scene,wind,wildlife');
  const AC = ctx();
  const made = [];
  const mix = { bus: (name, dest) => { made.push(name); const g = AC.createGain(); g.connect(dest); return g; } };
  const s = createAmphitheatre(AC, AC.destination, mix);
  eq(made.sort().join(), 'scene,wildlife,wind', 'buses asked of the mixer');
  for (const k of ['crowd', 'stage', 'wind', 'wildlife']) ok(s.channels[k] instanceof GainNode, `channel ${k}`);
});
