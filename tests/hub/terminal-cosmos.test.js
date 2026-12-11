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
async function offline(seconds, play, at) {
  const ctx = new OfflineAudioContext(2, Math.ceil(44100 * seconds), 44100);
  const c = createCosmos(ctx, ctx.destination);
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
