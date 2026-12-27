import { test, ok, eq } from './run.js';
import { createVoomClock, createZoomVoom, createCosmos, stepSlices, doorSlices, soleSlices } from '../../src/terminal/cosmos.js';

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
  if (at)
    ctx.suspend(at.t).then(() => {
      try {
        at.run(c);
      } finally {
        ctx.resume();
      }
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

// the samples of a channel after four 100 Hz one-pole low-passes, where the drone lives and the wind does not
function below100(d, rate = 44100) {
  const a = 1 - Math.exp((-2 * Math.PI * 100) / rate);
  const y = [0, 0, 0, 0];
  const out = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) {
    let x = d[i];
    for (let k = 0; k < 4; k++) x = y[k] += a * (x - y[k]);
    out[i] = x;
  }
  return out;
}
const at = (s) => Math.round(44100 * s);

test('cosmos: descend rises to the entry roar', async () => {
  const { buf, c } = await offline(6.5, (c) => ok(c.descend(), 'plays while running'));
  const d = buf.getChannelData(0);
  const early = rms(d, at(0), at(1));
  const entry = rms(d, at(3.8), at(5.0));
  ok(entry > 2 * early, `entry ${entry.toExponential(2)} vs start ${early.toExponential(2)}`);
  ok(rms(d) > 1e-4, `overall ${rms(d).toExponential(2)}`);
  c.stop(0);
  eq(c.descend(), false, 'refused once stopped');
});

test('cosmos: surface brings a wind that surface(false) takes away', async () => {
  const { buf } = await offline(5, (c) => c.surface(true), { t: 3, run: (c) => c.surface(false) });
  const d = buf.getChannelData(0);
  ok(rms(d, at(1), at(2.5)) > 1e-4, `wind ${rms(d, at(1), at(2.5)).toExponential(2)}`);
  ok(rms(d, at(4), at(5)) < 1e-6, `after ${rms(d, at(4), at(5)).toExponential(2)}`);
});

test('cosmos: surface ducks the drone', async () => {
  const { buf } = await offline(5, (c) => c.start(), { t: 2, run: (c) => c.surface(true) });
  const low = below100(buf.getChannelData(0));
  const before = rms(low, at(1), at(2));
  const after = rms(low, at(4), at(5));
  ok(before > 1e-3, `drone ${before.toExponential(2)}`);
  ok(after < 0.3 * before, `after ${after.toExponential(2)} vs before ${before.toExponential(2)}`);
});

test('cosmos: skipDive cuts the dive short, roar and all', async () => {
  const seen = [];
  const { buf, c } = await offline(
    6.5,
    (c) => {
      seen.push(c.skipDive());
      c.descend();
    },
    { t: 1, run: (c) => seen.push(c.skipDive()) },
  );
  eq(seen.join(), 'false,true');
  const d = buf.getChannelData(0);
  ok(rms(d, at(0.5), at(1)) > 1e-4, `dive ${rms(d, at(0.5), at(1)).toExponential(2)}`);
  ok(rms(d, at(4.2), at(6.5)) < 1e-6, `no roar ${rms(d, at(4.2), at(6.5)).toExponential(2)}`);
  eq(c.skipDive(), false, 'nothing left to cut');
});

test('cosmos: a footstep crunches for a moment, then is silent', async () => {
  const { buf, c } = await offline(1, (c) => ok(c.step({ run: false }), 'steps while running'));
  const d = buf.getChannelData(0);
  ok(rms(d, 0, at(0.15)) > 3e-3, `crunch ${rms(d, 0, at(0.15)).toExponential(2)}`);
  ok(rms(d, at(0.5), at(1)) < 1e-6, `after ${rms(d, at(0.5), at(1)).toExponential(2)}`);
  c.stop(0);
  eq(c.step({ run: true }), false, 'refused once stopped');
});

test('cosmos: a running step is louder than a walking one', async () => {
  const walk = rms((await offline(0.5, (c) => c.step({ run: false }))).buf.getChannelData(0), 0, at(0.2));
  const run = rms((await offline(0.5, (c) => c.step({ run: true }))).buf.getChannelData(0), 0, at(0.2));
  ok(run > 1.2 * walk, `run ${run.toExponential(2)} vs walk ${walk.toExponential(2)}`);
});

test('cosmos: the surface wind follows the weather', async () => {
  const blow = async (w) => {
    const seen = [];
    const { buf } = await offline(4, (c) => {
      seen.push(c.weather(w));
      c.surface(true);
      seen.push(c.weather(w));
    });
    eq(seen.join(), 'false,true', 'no wind before the surface');
    return rms(buf.getChannelData(0), at(2.5), at(4));
  };
  const calm = await blow({ wind: 0.1, gust: 0.2 });
  const storm = await blow({ wind: 1, gust: 1 });
  ok(storm > 2 * calm, `storm ${storm.toExponential(2)} vs calm ${calm.toExponential(2)}`);
});

// a 1 s tape: a sine at amp after lead seconds of silence
const tape = (amp, lead = 0, seconds = 1) => {
  const b = new AudioBuffer({ numberOfChannels: 1, length: Math.round(44100 * seconds), sampleRate: 44100 });
  const d = b.getChannelData(0);
  for (let i = Math.round(44100 * lead); i < d.length; i++) d[i] = amp * Math.sin((2 * Math.PI * 330 * i) / 44100);
  return b;
};
// a tape of footsteps 0.5 s apart starting at 0.1 s, a 0.12 s decaying burst each, at the given loudness
const stepTape = (amps) => {
  const b = new AudioBuffer({ numberOfChannels: 1, length: Math.round(44100 * (0.5 * amps.length + 0.3)), sampleRate: 44100 });
  const d = b.getChannelData(0);
  let s = 7;
  amps.forEach((a, k) => {
    const from = Math.round(44100 * (0.1 + 0.5 * k));
    for (let i = 0; i < 44100 * 0.12; i++) {
      s = (s * 16807) % 2147483647;
      d[from + i] = a * (s / 1073741823.5 - 1) * Math.exp(-i / (44100 * 0.04));
    }
  });
  return b;
};
// renders the footfalls at the given times, in seconds
async function stepsAt(times, opts, run = false) {
  const ctx = new OfflineAudioContext(1, at(times.at(-1) + 0.8), 44100);
  const c = createCosmos(ctx, ctx.destination, opts);
  for (const t of times)
    ctx.suspend(t).then(() => {
      c.step({ run });
      ctx.resume();
    });
  return (await ctx.startRendering()).getChannelData(0);
}

test('cosmos: a blizzard tape replaces the synth wind and loops without a gap', async () => {
  const silent = await offline(3, (c) => c.surface(true), null, { wind: tape(0) });
  ok(rms(silent.buf.getChannelData(0), at(1), at(3)) < 1e-5, `no synth wind under a silent tape (${rms(silent.buf.getChannelData(0), at(1), at(3))})`);
  const loud = await offline(4, (c) => c.surface(true), null, { wind: tape(0.5, 0.2) });
  const d = loud.buf.getChannelData(0);
  const all = rms(d, at(1.5), at(4));
  let quiet = Infinity;
  for (let s = at(1.5); s + at(0.02) <= at(4); s += at(0.02)) quiet = Math.min(quiet, rms(d, s, s + at(0.02)));
  ok(all > 1e-3, `the tape plays (${all})`);
  ok(quiet > 0.3 * all, `no silent gap where the tape loops: quietest 20 ms ${quiet.toExponential(2)} vs ${all.toExponential(2)}`);
});

test('cosmos: the blizzard tape follows the weather', async () => {
  const blow = async (w) => rms((await offline(4, (c) => (c.surface(true), c.weather(w)), null, { wind: tape(0.5) })).buf.getChannelData(0), at(2.5), at(4));
  const calm = await blow({ wind: 0.1, gust: 0.2 });
  const storm = await blow({ wind: 1, gust: 1 });
  ok(storm > 3 * calm, `storm ${storm.toExponential(2)} vs calm ${calm.toExponential(2)}`);
});

test('cosmos: stepSlices finds each step on a footsteps tape', () => {
  const s = stepSlices(stepTape([0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]));
  eq(s.length, 8, 'eight steps');
  s.forEach(([a, b], k) => {
    ok(Math.abs(a - (0.1 + 0.5 * k)) < 0.02, `step ${k} starts at ${a.toFixed(3)}`);
    ok(b - a >= 0.12 && b - a <= 0.45, `step ${k} lasts ${(b - a).toFixed(3)} s`);
  });
  eq(stepSlices(tape(0)).length, 0, 'none on silence');
});

test('cosmos: a footsteps tape gives each footfall one step from it, never the same one twice running', async () => {
  const silent = await stepsAt([0.1], { steps: tape(0) });
  ok(rms(silent, 0, silent.length) < 1e-6, `no synth crunch under a silent tape (${rms(silent, 0, silent.length)})`);
  const times = [0.1, 0.8, 1.5, 2.2, 2.9, 3.6];
  const d = await stepsAt(times, { steps: stepTape([0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) });
  const each = times.map((t) => rms(d, at(t), at(t + 0.45)));
  each.forEach((e, k) => ok(e > 1e-3, `footfall ${k} plays (${e.toExponential(2)})`));
  times.forEach((t, k) => ok(rms(d, at(t + 0.5), at(t + 0.68)) < 0.05 * each[k], `footfall ${k} ends before the next`));
  for (let k = 1; k < each.length; k++) ok(Math.abs(each[k] - each[k - 1]) > 0.05 * each[k], `footfalls ${k - 1} and ${k} differ: ${each[k - 1].toExponential(2)} ${each[k].toExponential(2)}`);
  const walk = await stepsAt([0.1], { steps: stepTape([0.5]) });
  const run = await stepsAt([0.1], { steps: stepTape([0.5]) }, true);
  ok(rms(run, 0, at(0.6)) > 1.2 * rms(walk, 0, at(0.6)), 'a running step is louder');
});

// how much of a sound lies above and below: brightness as the share of its sample-to-sample change
const bright = (d) => {
  let [a, b] = [0, 0];
  for (let i = 1; i < d.length; i++) (a += (d[i] - d[i - 1]) ** 2), (b += d[i] ** 2);
  return Math.sqrt(a / b);
};
test('cosmos: deep snow is duller than packed, planks knock low', async () => {
  const steps = stepTape([0.5, 0.5, 0.5, 0.5]);
  const on = async (ground) => bright((await offline(1.6, (c) => { for (let k = 0; k < 1; k++) c.step({ ground }); }, null, { steps })).buf.getChannelData(0));
  const [deep, packed, wood] = [await on('deep'), await on('packed'), await on('wood')];
  ok(deep < 0.8 * packed, `deep ${deep.toFixed(3)}, packed ${packed.toFixed(3)}`);
  ok(wood < 0.8 * packed, `wood ${wood.toFixed(3)}, packed ${packed.toFixed(3)}`);
});

test('cosmos: off the snow a boot rings like metal, ice longest, with hardly a crunch', async () => {
  const on = async (ground, level = 0.5) => (await offline(1.2, (c) => c.step({ ground }), null, { steps: stepTape([level]) })).buf.getChannelData(0);
  for (const ground of ['metal', 'wood', 'stone', 'ice']) {
    const [full, bare] = [await on(ground), await on(ground, 0)];
    ok(rms(bare, 0, at(0.3)) > 0.6 * rms(full, 0, at(0.3)), `${ground}: mostly the ring`);
    const [hit, tail] = [rms(bare, 0, at(0.05)), rms(bare, at(0.08), at(0.16))];
    ok(tail > 0.12 * hit, `${ground} rings on: ${(tail / hit).toFixed(2)}`);
  }
  const long = async (g) => rms(await on(g, 0), at(0.2), at(0.35));
  ok((await long('ice')) > 1.3 * (await long('stone')), 'the sheet carries it');
});

test('cosmos: paused, it falls silent, and comes back as it was', async () => {
  const run = (o) => offline(4, (c) => (c.surface(true), c.weather({ wind: 1, gust: 1 })), o);
  const [on, off] = [await run(null), await run({ t: 2, run: (c) => c.pause(true) })];
  const late = (q) => rms(q.buf.getChannelData(0), at(2.6), at(3.8));
  ok(late(on) > 1e-3 && late(off) < 1e-5, `${late(on).toExponential(1)} then ${late(off).toExponential(1)}`);
  const back = await run({ t: 1, run: (c) => (c.pause(true), c.pause(false)) });
  ok(late(back) > 0.5 * late(on), 'back again');
});

test('cosmos: no two steps sound alike, even from one recording', async () => {
  const d = await stepsAt([0.1, 1.1, 2.1, 3.1], { steps: stepTape([0.5]) });
  const b = [0.1, 1.1, 2.1, 3.1].map((t) => bright(d.slice(at(t), at(t + 0.5))));
  for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) ok(Math.abs(b[i] - b[j]) > 0.004 * b[i], `${b.map((v) => v.toFixed(4))}`);
});

test('cosmos: the recorded footsteps hold well over a hundred steps', async () => {
  const bytes = await (await fetch('/Assets/Sounds/snow-steps.mp3')).arrayBuffer();
  const buf = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes);
  const s = stepSlices(buf);
  ok(s.length >= 100, `${s.length} steps`);
  ok(s.every(([a, b]) => b - a >= 0.08 && b - a <= 0.45), 'each a single step long');
});

test('cosmos: a fire crackles beside you, softer far off, and stops with the ground', async () => {
  const burn = (level) => (c) => {
    c.surface(true);
    c.weather({ wind: 0, gust: 0 });
    c.fire(level);
  };
  const loud = async (level) => rms((await offline(3, burn(level), { t: 1.5, run: (c) => c.fire(level) }, { seed: 5 })).buf.getChannelData(0), 44100, 88200);
  const [none, far, near] = [await loud(0), await loud(0.3), await loud(1)];
  ok(near > 1.5 * none && near > far && far > none, [none, far, near].map((v) => v.toFixed(5)).join());
  const { buf } = await offline(3, burn(1), { t: 1, run: (c) => c.surface(false) }, { seed: 5 });
  ok(rms(buf.getChannelData(0), 44100 * 2, 44100 * 3) < 1e-3, 'quiet after');
});

// eleven seconds of the lake, asked four times a second
async function lake(level, weight = 0) {
  const ctx = new OfflineAudioContext(1, at(11), 44100);
  const c = createCosmos(ctx, ctx.destination, { seed: 3 });
  c.surface(true);
  c.weather({ wind: 0, gust: 0 });
  for (let t = 0.25; t < 10; t += 0.25) ctx.suspend(t).then(() => (c.ice(level, weight), ctx.resume()));
  return (await ctx.startRendering()).getChannelData(0);
}
test('cosmos: the lake ice groans and pings near it, silent far off, and cracks under steps', async () => {
  const [far, near, trod] = [await lake(0), await lake(1), await lake(1, 1)];
  const loudest = (d) => Math.max(...Array.from({ length: 20 }, (_, k) => rms(d, at(0.5 * k + 0.5), at(0.5 * k + 1))));
  const ice = loudest(near.map((v, i) => v - far[i]));
  ok(ice > 0.5 * loudest(far), `ice ${ice.toExponential(2)} over ${loudest(far).toExponential(2)}`);
  let n = 0;
  for (let i = 0; i < near.length; i++) n += Math.abs(trod[i] - near[i]);
  ok(n > 1, 'steps add cracks');
});

test('cosmos: a stick snaps', async () => {
  const { buf } = await offline(1, (c) => ok(c.snap()));
  ok(rms(buf.getChannelData(0), 0, 8000) > 1e-3 && rms(buf.getChannelData(0), 35000) < 1e-3);
});

// some seconds on the ground with call(c) four times a second
async function outside(seconds, call) {
  const ctx = new OfflineAudioContext(1, at(seconds + 1), 44100);
  let wrong = null;
  const c = createCosmos(ctx, ctx.destination, { seed: 4 });
  c.surface(true);
  c.weather({ wind: 0, gust: 0 });
  for (let t = 0.25; t < seconds; t += 0.25) ctx.suspend(t).then(() => {
    try {
      call(c, t);
    } catch (e) {
      wrong ??= e;
    }
    ctx.resume();
  });
  const d = (await ctx.startRendering()).getChannelData(0);
  if (wrong) throw wrong;
  return d;
}
const beyond = (d, quiet) => rms(d.map((v, i) => v - quiet[i]));

test('cosmos: a crow caws, hoarse and in the middle of what you hear, softer from afar', async () => {
  const loud = async (k) => {
    const { buf } = await offline(2.5, (c) => ok(c.caw(k, 3)));
    const d = buf.getChannelData(0);
    let turns = 0;
    for (let i = 1; i < d.length; i++) if (d[i] > 0 !== d[i - 1] > 0) turns++;
    return { rms: Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length), hz: turns / 2 / 2.5 };
  };
  const [near, far] = [await loud(1), await loud(0.3)];
  ok(near.rms > 0.006 && near.rms < 0.12 && far.rms < 0.6 * near.rms, `${near.rms.toFixed(4)}, ${far.rms.toFixed(4)}`);
  ok(near.hz > 350 && near.hz < 3200, `about ${near.hz.toFixed(0)} Hz`);
});

test('cosmos: the manor’s piano dies away between notes, its organ holds them, and one tune plays at a time', async () => {
  const heard = async (of) => {
    let again = null;
    const { buf } = await offline(6, (c) => (ok(c.tune(of)), (again = c.tune(of))));
    ok(!again, 'not two at once');
    const d = buf.getChannelData(0);
    const loud = Array.from({ length: 60 }, (_, i) => rms(d, i * 4410, (i + 1) * 4410));
    return { all: rms(d, 0, d.length), low: Math.min(...loud.slice(4)), high: Math.max(...loud) };
  };
  const [piano, organ] = [await heard('piano'), await heard('organ')];
  for (const q of [piano, organ]) ok(q.all > 0.005 && q.high < 0.3, JSON.stringify(q));
  ok(organ.low / organ.high > 1.3 * (piano.low / piano.high), `${JSON.stringify(piano)} ${JSON.stringify(organ)}`);
});

test('cosmos: the radio station hums and taps out its call, silent far off', async () => {
  const loud = async (k) => {
    const { buf } = await offline(5, (c) => c.radio(k));
    return rms(buf.getChannelData(0), 22050, 44100 * 5);
  };
  const [near, none] = [await loud(1), await loud(0)];
  ok(near > 0.001 && near > 1.15 * none, `${near.toFixed(4)}, ${none.toFixed(4)}`);
});

test('cosmos: trees creak and crack in a strong wind, and the mountains answer', async () => {
  const [quiet, breeze, open, wood] = await Promise.all([outside(16, () => {}), outside(16, (c) => c.wild({ wind: 0.1, wood: 1 })), outside(16, (c) => c.wild({ wind: 0.9, wood: 0 })), outside(16, (c) => c.wild({ wind: 0.9, wood: 1 }))]);
  ok(beyond(open, quiet) > 1e-3, `mountains ${beyond(open, quiet)}`);
  ok(beyond(wood, quiet) > 1.2 * beyond(open, quiet), `wood ${beyond(wood, quiet)}, open ${beyond(open, quiet)}`);
  ok(beyond(breeze, quiet) < beyond(wood, quiet), 'calmer in a breeze');
});

test('cosmos: the lift rattles as it runs, and the cave hums and drips', async () => {
  const [quiet, stood, runs, cave] = await Promise.all([outside(5, () => {}), outside(5, (c) => c.mine({})), outside(5, (c) => c.mine({ pace: 1 })), outside(5, (c) => c.mine({ below: 1 }))]);
  eq(beyond(stood, quiet), 0, 'silent above');
  ok(beyond(runs, quiet) > 3e-3 && beyond(cave, quiet) > 1e-3, `${beyond(runs, quiet)}, ${beyond(cave, quiet)}`);
  const dug = await outside(5, (c) => c.mine({ dug: 1 }));
  ok(beyond(dug, quiet) > 5e-4, `timber and tubes in a tunnel ${beyond(dug, quiet)}`);
  const { buf } = await offline(1, (c) => ok(c.lift('go') && c.lift('stop')));
  ok(rms(buf.getChannelData(0), 0, 20000) > 3e-3);
});

test('cosmos: the lab doors slide with a sigh, and the chamber hisses while it sprays', async () => {
  for (const name of ['slide', 'mist']) {
    const { buf } = await offline(2, (c) => ok(c.glide(name)));
    const d = buf.getChannelData(0);
    const peak = d.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    ok(rms(d, 0, 20000) > 2e-3 && peak < 0.7, `${name} ${rms(d, 0, 20000)} to ${peak}`);
  }
});

test('cosmos: the door recording opens at once, then falls to', async () => {
  const bytes = await (await fetch('/Assets/Sounds/door.mp3')).arrayBuffer();
  const buf = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes);
  const { open, shut } = doorSlices(buf);
  ok(open[1] - open[0] > 0.6 && open[1] < 2.4, `open ${open.map((v) => v.toFixed(2))}`);
  ok(shut[0] > 3.4 && shut[1] - shut[0] > 0.8, `shut ${shut.map((v) => v.toFixed(2))}`);
  const loud = async (name, kind, tape) => {
    const { buf: out } = await offline(1.6, (c) => ok(c.door(name, kind)), null, { door: () => tape });
    const d = out.getChannelData(0);
    const peak = (a, b) => d.slice(44100 * a, 44100 * b).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    return [peak(0, 0.3), peak(0, 1.6)];
  };
  for (const kind of ['wood', 'metal', 'plastic']) for (const name of ['open', 'shut']) {
    const [soon, all] = await loud(name, kind, buf);
    ok(soon > 0.03 && all < 0.7, `${kind} ${name}: ${soon.toFixed(3)} at first, ${all.toFixed(3)} at most`);
  }
  const [, made] = await loud('open', 'wood', null);
  ok(made > 0.01, 'made up when there is no recording');
});

test('cosmos: floors have recorded steps, places recorded beds, tubes a recorded start, and each falls quiet again', async () => {
  const { decodeTapes, LATER } = await import('../../src/terminal/scape.js');
  const AC = new OfflineAudioContext(2, 1, 44100);
  const tapes = decodeTapes(AC, new Map(), { base: '/Assets/Sounds/' });
  for (const k of Object.keys(LATER)) eq(tapes.later(k), null, `${k} is only fetched when it is asked for`);
  for (let i = 0; i < 200 && Object.keys(LATER).some((k) => !tapes.later(k)); i++) await new Promise((go) => setTimeout(go, 50));
  const got = Object.fromEntries(Object.keys(LATER).map((k) => [k, tapes.later(k)]));
  ok(Object.values(got).every(Boolean), `came: ${Object.keys(got).filter((k) => got[k])}`);
  for (const k of ['stoneSteps', 'woodSteps']) ok(soleSlices(got[k]).length >= 6, `${soleSlices(got[k]).length} steps on ${k}`);
  const heard = async (secs, fn, take = (k) => got[k]) => {
    const { buf } = await offline(secs, fn, null, { later: take });
    const d = buf.getChannelData(0);
    return (a, b) => Math.sqrt(d.subarray(44100 * a, 44100 * b).reduce((s, v) => s + v * v, 0) / (44100 * (b - a)));
  };
  for (const ground of ['stone', 'wood']) {
    const asked = [];
    const loud = await heard(0.6, (c) => c.step({ ground }), (k) => (asked.push(k), got[k]));
    ok(asked.includes(`${ground}Steps`) && loud(0, 0.4) > 0.008 && loud(0, 0.4) < 0.2, `${ground}: ${loud(0, 0.4).toFixed(4)}`);
  }
  const bed = {};
  for (const k of ['church', 'servers', 'caveWind', 'buzz']) bed[k] = (await heard(5, (c) => c.beds({ [k]: 1 })))(3, 5);
  ok(bed.church > 0.015 && bed.church < 0.08 && bed.servers > 0.01 && bed.caveWind > 0.01 && bed.buzz > 0.003 && bed.buzz < 0.5 * bed.church, JSON.stringify(bed));
  const start = await heard(3, (c) => c.tubes(true));
  ok(start(0, 1.5) > 0.004, `tubes starting ${start(0, 1.5).toFixed(4)}`);
});
