import { test, ok, eq } from './run.js';
import { createVoomClock, createZoomVoom, createCosmos } from '../../src/terminal/cosmos.js';

test('voom clock: one every 7–14 s, seeded', () => {
  const times = (seed) => {
    const c = createVoomClock(seed);
    const out = [];
    for (let t = 0; t <= 120; t += 0.05) if (c.due(t)) out.push(t);
    return out;
  };
  const a = times(3);
  ok(a.length >= 8 && a.length <= 17, `count ${a.length}`);
  ok(a[0] >= 7 - 0.05 && a[0] <= 14 + 0.05, `first ${a[0]}`);
  for (let i = 1; i < a.length; i++) {
    const g = a[i] - a[i - 1];
    ok(g >= 7 - 0.05 && g <= 14 + 0.05, `gap ${g}`);
  }
  eq(times(3).join(), a.join(), 'same seed, same times');
  ok(times(4).join() !== a.join(), 'another seed differs');
});

test('zoom voom: big quick zooms only, with a cooldown', () => {
  const z = createZoomVoom();
  let t = 0;
  for (; t < 1; t += 0.05) eq(z.feed(t, 16), 0, 'steady');
  ok(z.feed(1.0, 16) === 0);
  ok(z.feed(1.2, 16 * Math.exp(-0.3)) > 0, 'zoomed in fast');
  eq(z.feed(1.3, 16 * Math.exp(-0.6)), 0, 'cooling down');
  z.feed(2.4, 16 * Math.exp(-0.6));
  ok(z.feed(2.6, 16 * Math.exp(-0.2)) > 0, 'again after the cooldown');
  const slow = createZoomVoom();
  let d = 16;
  for (let s = 0; s < 3; s += 0.05) {
    d *= Math.exp(0.01);
    eq(slow.feed(s, d), 0, 'slow drift');
  }
});

// Renders an offline (silent) audio context
async function offline(seconds, play, at, opts) {
  const ctx = new OfflineAudioContext(2, Math.ceil(44100 * seconds), 44100);
  const c = createCosmos(ctx, ctx.destination, opts);
  play(c, ctx);
  if (at) ctx.suspend(at.t).then(() => {
    at.run(c);
    ctx.resume();
  });
  const buf = await ctx.startRendering();
  return { buf, c };
}
const rms = (d, a = 0, b = d.length) => {
  let s = 0;
  for (let i = a; i < b; i++) s += d[i] * d[i];
  return Math.sqrt(s / Math.max(1, b - a));
};

test('cosmos: vooms and cues make sound', async () => {
  const { buf } = await offline(3, (c) => {
    c.voom(1, -0.5);
    c.cue('off');
    c.cue('nope');
  });
  ok(rms(buf.getChannelData(0)) > 1e-4, `rms ${rms(buf.getChannelData(0))}`);
  for (const name of ['pull', 'warp', 'arrive']) {
    const { buf: b } = await offline(1.5, (c) => c.cue(name));
    ok(rms(b.getChannelData(1)) > 1e-5, `${name} ${rms(b.getChannelData(1))}`);
  }
});

test('cosmos: one drone, and stop fades to silence', async () => {
  const { buf, c } = await offline(
    2,
    (c) => {
      c.start();
      c.start();
      c.setDist(8);
      ok(c.running);
    },
    { t: 0.5, run: (c) => c.stop(0.4) },
  );
  const d = buf.getChannelData(0);
  ok(rms(d, 4410, 22050) > 1e-4, `drone ${rms(d, 4410, 22050)}`);
  let peak = 0;
  for (let i = Math.floor(1.3 * 44100); i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  ok(peak < 1e-3, `after stop ${peak}`);
  eq(c.running, false);
});

test('cosmos: a bed replaces the synth drone', async () => {
  const bed = (amp) => {
    const b = new AudioBuffer({ numberOfChannels: 1, length: 44100, sampleRate: 44100 });
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = amp * Math.sin((2 * Math.PI * 220 * i) / 44100);
    return b;
  };
  const start = (c) => {
    c.start();
    c.setDist(8);
  };
  const quiet = await offline(2, start, null, { bed: bed(0) });
  ok(rms(quiet.buf.getChannelData(0), 4410, 22050) < 1e-5, `a silent bed is silent: no drone under it (${rms(quiet.buf.getChannelData(0), 4410, 22050)})`);
  const loud = await offline(2, start, null, { bed: bed(0.5) });
  ok(rms(loud.buf.getChannelData(0), 22050, 88200) > 1e-3, `the bed plays and loops past its 1 s (${rms(loud.buf.getChannelData(0), 22050, 88200)})`);
});

test('cosmos: rumble plays, and a second one within 1 s is refused', async () => {
  const seen = [];
  const { buf } = await offline(
    2.5,
    (c) => {
      seen.push(c.rumble());
      seen.push(c.rumble(0.5));
    },
    { t: 1.1, run: (c) => seen.push(c.rumble()) },
  );
  eq(seen.join(), 'true,false,true');
  const d = buf.getChannelData(0);
  ok(rms(d, 0, 44100) > 1e-4, `rumble ${rms(d, 0, 44100)}`);
});

test('cosmos: rise plays over its length and stop() ends it cleanly', async () => {
  let started;
  const { buf, c } = await offline(
    3,
    (c) => {
      started = c.rise(2);
    },
    { t: 1.0, run: (c) => c.stop(0.3) },
  );
  ok(started, 'rise started');
  const d = buf.getChannelData(1);
  ok(rms(d, 22050, 44100) > 1e-4, `rising ${rms(d, 22050, 44100)}`);
  let peak = 0;
  for (let i = Math.floor(1.6 * 44100); i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  ok(peak < 1e-3, `after stop ${peak}`);
  eq(c.rise(1), false, 'nothing after stop');
  eq(c.rumble(), false, 'nothing after stop');
});
