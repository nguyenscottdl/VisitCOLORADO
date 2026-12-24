import { test, ok, eq } from './run.js';
import { buildScene, Scene } from '../../src/redrocks/scene.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const glyphs = (g) => Array.from(g.glyph).join(',') + '|' + Array.from(g.col).join(',');

/* A canvas pinned to the page at a given top, so it has a size and a place. */
function pinned(top) {
  const cv = document.createElement('canvas');
  Object.assign(cv.style, { position: 'fixed', left: '0', top: `${top}px`, width: '320px', height: '200px', pointerEvents: 'none' });
  document.body.append(cv);
  return cv;
}

test('Creation Rock on the left stands taller than Ship Rock on the right', () => {
  const { top } = buildScene(160, 60, { theme: 'night', season: 'summer', seed: 1 });
  ok(top.creation < top.ship, `creation ${top.creation}, ship ${top.ship}`);
  ok(top.creation < 0.6 * 60 && top.ship < 0.6 * 60, `creation ${top.creation}, ship ${top.ship}`);
});

test('the stage sits low and in the middle', () => {
  const { stage } = buildScene(160, 60, { theme: 'night', season: 'summer', seed: 1 });
  ok(stage.r > 0.75 * 60, `row ${stage.r}`);
  ok(stage.c0 > 0.3 * 160 && stage.c1 < 0.7 * 160, `cols ${stage.c0}..${stage.c1}`);
});

test('stars at night, none by day', () => {
  ok(buildScene(160, 60, { theme: 'night', season: 'summer', seed: 1 }).stars.length > 20, 'night stars');
  eq(buildScene(160, 60, { theme: 'day', season: 'summer', seed: 1 }).stars.length, 0, 'day stars');
});

test('the same seed paints the same scene', () => {
  const a = buildScene(120, 40, { theme: 'night', season: 'winter', seed: 7 });
  const b = buildScene(120, 40, { theme: 'night', season: 'winter', seed: 7 });
  ok(glyphs(a.g) === glyphs(b.g), 'two builds differ');
});

test('a theme change repaints', async () => {
  const root = document.documentElement;
  const was = root.getAttribute('data-theme');
  const cv = pinned(0);
  const s = new Scene(cv, { reduced: true });
  try {
    const before = s.frames;
    root.setAttribute('data-theme', was === 'night' ? 'day' : 'night');
    document.dispatchEvent(new CustomEvent('rm:theme'));
    await wait(50);
    ok(s.frames > before, `frames ${before} → ${s.frames}`);
  } finally {
    if (was == null) root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', was);
    s.destroy();
    cv.remove();
  }
});

test('reduced motion paints one still frame', async () => {
  const cv = pinned(0);
  const s = new Scene(cv, { reduced: true });
  try {
    await wait(300);
    eq(s.frames, 1);
  } finally {
    s.destroy();
    cv.remove();
  }
});

test('on screen, the scene animates', async () => {
  const cv = pinned(0);
  const s = new Scene(cv, { theme: 'night', reduced: false });
  try {
    for (let t = 0; t < 2000 && s.frames < 3; t += 100) await wait(100);
    ok(s.frames >= 3, `frames ${s.frames}`);
  } finally {
    s.destroy();
    cv.remove();
  }
});

test('off screen, the scene holds still', async () => {
  const cv = pinned(-2000);
  const s = new Scene(cv, { theme: 'night', reduced: false });
  try {
    await wait(500);
    ok(s.frames <= 1, `frames ${s.frames}`);
  } finally {
    s.destroy();
    cv.remove();
  }
});
