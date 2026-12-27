import { test, ok, eq } from './run.js';
import { TAPES, prefetchTapes, decodeTapes, terminalScape } from '../../src/terminal/scape.js';

const SR = 44100;
const rms = (d, from = 0, to = d.length) => {
  let s = 0;
  for (let i = from; i < to; i++) s += d[i] * d[i];
  return Math.sqrt(s / Math.max(1, to - from));
};
const at = (s) => Math.round(s * SR);

// a sine (or silent) tape
function tone(AC, seconds, amp = 0.5, f = 440) {
  const b = AC.createBuffer(1, Math.round(SR * seconds), SR);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = amp * Math.sin((2 * Math.PI * f * i) / SR);
  return b;
}
const fake = (bufs) => ({ get: (k) => bufs[k] ?? null, ready: Promise.resolve() });
const none = (AC) => decodeTapes(AC, Promise.resolve(new Map(Object.keys(TAPES).map((k) => [k, null]))));

// renders a scape offline; cues run at their times
async function render(seconds, tapesFor, setup, cues = []) {
  const AC = new OfflineAudioContext(1, at(seconds), SR);
  const scene = AC.createGain();
  scene.connect(AC.destination);
  const ui = AC.createGain();
  ui.connect(AC.destination);
  const tapes = tapesFor(AC);
  const s = terminalScape(AC, { scene, ui }, tapes);
  setup(s);
  await tapes.ready;
  await null;
  for (const [t, fn] of cues) {
    AC.suspend(t).then(() => {
      fn(s);
      AC.resume();
    });
  }
  return (await AC.startRendering()).getChannelData(0);
}

test('scape: the real tapes decode', async () => {
  const tapes = decodeTapes(new OfflineAudioContext(1, 1, SR), prefetchTapes('/Assets/Sounds/'));
  await tapes.ready;
  for (const k of Object.keys(TAPES)) ok(tapes.get(k), `${k} decodes`);
  const len = (k) => tapes.get(k)?.duration ?? 0;
  ok(len('startUp') >= 14 && len('startUp') <= 18, `start-up ${len('startUp')} s`);
  ok(len('loop') >= 50 && len('loop') <= 56, `loop ${len('loop')} s`);
  ok(len('click') > 0 && len('click') < 1, `click ${len('click')} s`);
  ok(len('door') > 3, `door ${len('door')} s`);
  ok(len('planet') >= 50 && len('planet') <= 58, `planet ${len('planet')} s`);
});

test('scape: prefetch never rejects', async () => {
  const get = async (url) => {
    if (url.endsWith(TAPES.click)) return { ok: false };
    if (url.endsWith(TAPES.planet)) throw new Error('offline');
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  };
  const m = await prefetchTapes('x/', get);
  eq(m.get('click'), null);
  eq(m.get('planet'), null);
  ok(m.get('loop') instanceof ArrayBuffer && m.get('startUp') instanceof ArrayBuffer, 'the others arrive');
  const bad = decodeTapes(new OfflineAudioContext(1, 1, SR), Promise.resolve(m));
  await bad.ready;
  eq(bad.get('loop'), null, 'bytes that do not decode give null');
});

test('scape: the loop plays while started, and ducks', async () => {
  const tapes = (AC) => fake({ loop: tone(AC, 0.5) });
  const on = await render(2, tapes, (s) => s.start());
  ok(rms(on, at(1.2), at(2)) > 1e-3, `loop ${rms(on, at(1.2), at(2))}`);
  const ducked = await render(2, tapes, (s) => s.start(), [[0.2, (s) => s.duck(true)]]);
  ok(rms(ducked, at(1.2), at(2)) < 1e-4, `ducked ${rms(ducked, at(1.2), at(2))}`);
  const back = await render(3, tapes, (s) => s.start(), [[0.2, (s) => s.duck(true)], [1, (s) => s.duck(false)]]);
  ok(rms(back, at(2.2), at(3)) > 1e-3, `back after the view closes ${rms(back, at(2.2), at(3))}`);
});

test('scape: start-up plays once per page', async () => {
  const tapes = (AC) => fake({ loop: tone(AC, 0.5, 0), startUp: tone(AC, 3) });
  const first = await render(1, tapes, (s) => {
    s.start();
    s.startUp();
  });
  ok(rms(first, at(0.2), at(1)) > 1e-3, `start-up plays ${rms(first, at(0.2), at(1))}`);
  const again = await render(
    2,
    tapes,
    (s) => {
      s.start();
      s.startUp();
    },
    [
      [0.3, (s) => s.stop()],
      [1, (s) => {
        s.start();
        s.startUp();
      }],
    ],
  );
  ok(rms(again, at(1.2), at(2)) < 1e-4, `not replayed after sound comes back on ${rms(again, at(1.2), at(2))}`);
  const skipped = await render(1, tapes, (s) => {
    s.start();
    s.startUp();
  }, [[0.1, (s) => s.stopStartUp(0.3)]]);
  ok(rms(skipped, at(0.5), at(1)) < 1e-4, `a skip fades it out ${rms(skipped, at(0.5), at(1))}`);
});

test('scape: missing tapes fall back to the hum', async () => {
  const hum = await render(1, none, (s) => s.start());
  ok(rms(hum, at(0.5), at(1)) > 1e-4, `the hum ${rms(hum, at(0.5), at(1))}`);
  const more = await render(1, none, (s) => {
    s.start();
    s.click();
    s.startUp();
  });
  ok(Math.abs(rms(more, at(0.5), at(1)) - rms(hum, at(0.5), at(1))) < 1e-6, 'clicks and the start-up add nothing');
});

test('scape: clicks only while running', async () => {
  const tapes = (AC) => fake({ loop: tone(AC, 0.5, 0), click: tone(AC, 0.1) });
  const off = await render(0.5, tapes, (s) => s.click());
  ok(rms(off) < 1e-6, `silent before start ${rms(off)}`);
  const onClick = await render(0.5, tapes, (s) => {
    s.start();
    s.click();
  });
  ok(rms(onClick, 0, at(0.1)) > 1e-3, `a click while running ${rms(onClick, 0, at(0.1))}`);
});
