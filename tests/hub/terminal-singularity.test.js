import { mountLinkLabel } from '../../src/terminal/link-label.js';
import { test, ok, eq, near } from './run.js';
import { trace, clumps, SHAPE } from '../../src/terminal/hole.js';
import { pinAt, DESCENT } from '../../src/world/descent.js';
import { gst } from '../../src/terminal/gst.js';
import { weatherAt, seedOf, describe } from '../../src/world/weather.js';
import { dayTime, emAt } from '../../src/world/sky.js';
import { openSingularity } from '../../src/terminal/singularity.js';
import { BURST_U } from '../../src/terminal/eras.js';
import { INTRO } from '../../src/terminal/intro.js';
import { bob, cameraBasis } from '../../src/terminal/view-camera.js';

test('hole: capture and escape around the critical impact parameter', () => {
  eq(trace([-60, 2.5, 0], [1, 0, 0]).end, 'horizon');
  eq(trace([-60, 2.7, 0], [1, 0, 0]).end, 'escape');
});

test('hole: weak-field bending ≈ 2/b + 15π/16 / b²', () => {
  const r = trace([-1000, 10, 0], [1, 0, 0], { steps: 4000, rEscape: 1000 });
  eq(r.end, 'escape');
  near(Math.atan2(-r.dir[1], r.dir[0]), 0.2 + ((15 * Math.PI) / 16) * 0.01, 0.01);
});

test('hole: a ray aimed at the disk crosses it', () => {
  const r = trace([0, 10, -30], [0, -10 / Math.hypot(10, 23), 23 / Math.hypot(10, 23)]);
  ok(r.crossings.length >= 1 && r.crossings[0].r >= 3 && r.crossings[0].r <= 14, JSON.stringify(r.crossings));
});

test('hole: clumps fall inward and fade', () => {
  const a = clumps(10);
  const b = clumps(10.5);
  let inward = 0;
  for (let i = 0; i < 28; i++) {
    if (b[i * 4] < a[i * 4] || b[i * 4] > 13) inward++;
    ok(a[i * 4] >= 1.5 && a[i * 4] <= 14);
  }
  eq(inward, 28, 'each one falls or has just respawned');
  eq(clumps(10)[0], a[0], 'deterministic');
});

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const within = (p, ms = 4000) => Promise.race([p, tick(ms).then(() => 'timeout')]);
const until = async (fn, ms = 3000) => {
  const end = performance.now() + ms;
  while (!fn() && performance.now() < end) await tick(30);
  return fn();
};
let css = null;
const terminalCss = () =>
  (css ??= new Promise((res) => {
    const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '../../src/styles/terminal.css' });
    l.onload = l.onerror = res;
    document.head.append(l);
  }));
const lum = (d, i) => 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
async function view(opts = {}) {
  await terminalCss();
  const spy = [];
  const v = await openSingularity({ capture: true, fullscreen: (el) => spy.push(el), size: [320, 200], skySize: 32, intro: false, tongue: ENGLISH, era: 3, bodiesBase: '/Assets/Space/', ...opts });
  return { v, spy };
}
async function shut(v) {
  if (!v?.ok) return;
  v.close();
  await within(v.closed);
}
const key = (target, k, more = {}) => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...more });
  target.dispatchEvent(e);
  return e;
};
const pixelDiff = (a, b) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s;
};
const rgba = (s) => (s.match(/[\d.]+/g) || []).map(Number);
const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const relL = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
function overWhite(style) {
  const [r, g, b, a = 1] = rgba(style.backgroundColor);
  const bg = [r, g, b].map((c) => a * c + (1 - a) * 255);
  const fg = rgba(style.color);
  const [hi, lo] = [relL(fg), relL(bg)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('singularity: labels, contrast, Escape and the close button', async () => {
  const { v, spy } = await view();
  ok(v.ok, JSON.stringify(v));
  eq(spy[0], v.el, 'asked for full screen');
  const tag = v.el.querySelector('.term-game__tag');
  const x = v.el.querySelector('.term-game__close');
  eq(tag.textContent, 'CYN // SINGULARITY');
  eq(x.textContent, '✕ esc');
  eq(v.el.getAttribute('role'), 'dialog');
  ok(document.getElementById(v.el.getAttribute('aria-describedby'))?.textContent.includes('zoom'), 'describes zoom');
  for (const el of [tag, x]) ok(overWhite(getComputedStyle(el)) >= 4.5, `${el.className} ${overWhite(getComputedStyle(el))}`);
  let leaked = 0;
  const spyKey = () => leaked++;
  document.addEventListener('keydown', spyKey);
  try {
    key(v.el, 'Escape');
    eq(await within(v.closed), null);
    ok(!v.el.isConnected, 'removed');
    eq(leaked, 0, 'Escape never reaches the page');
  } finally {
    document.removeEventListener('keydown', spyKey);
    await shut(v);
  }
  const w = (await view()).v;
  try {
    w.el.querySelector('.term-game__close').click();
    eq(await within(w.closed), null);
    ok(!w.el.isConnected);
  } finally {
    await shut(w);
  }
});

test('singularity: draws the hole at 16 r_s', async () => {
  const { v } = await view();
  try {
    eq(v.debug.state.dist, 16);
    eq(v.debug.state.phase, 'done');
    const { w, h, data } = v.debug.readTrace();
    ok(lum(data, Math.floor(h / 2) * w + Math.floor(w / 2)) < 0.02, 'dark centre');
    let best = 0;
    for (let i = 0; i < w * h; i++) best = Math.max(best, lum(data, i));
    ok(best > 0.5, `bright disk ${best}`);
  } finally {
    await shut(v);
  }
});

test('singularity: wheel, keys and pinch zoom', async () => {
  const { v } = await view();
  try {
    const e = new WheelEvent('wheel', { deltaY: -500, bubbles: true, cancelable: true });
    v.el.querySelector('canvas').dispatchEvent(e);
    ok(e.defaultPrevented, 'the page does not scroll');
    ok(v.debug.state.target < 16, `wheel ${v.debug.state.target}`);
    key(v.el, '0');
    eq(v.debug.state.target, 16);
    key(v.el, '+');
    ok(v.debug.state.target < 16, `plus ${v.debug.state.target}`);
    key(v.el, '0');
    const c = v.el.querySelector('canvas');
    const p = (type, id, x) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: 100, bubbles: true, isPrimary: id === 1 }));
    p('pointerdown', 1, 100);
    p('pointerdown', 2, 140);
    p('pointermove', 2, 200);
    p('pointerup', 2, 200);
    p('pointerup', 1, 100);
    ok(v.debug.state.target < 16, `pinch ${v.debug.state.target}`);
    v.debug.renderAt(0);
    ok(v.debug.state.dist <= 16, 'eases toward it');
  } finally {
    await shut(v);
  }
});

test('singularity: the opening plays, and a key skips it', async () => {
  const { v } = await view({ intro: true });
  try {
    eq(v.debug.state.phase, 'pull');
    eq(v.el.style.getPropertyValue('--power'), '0.000');
    key(v.el, 'x');
    v.debug.renderAt(100);
    eq(v.debug.state.phase, 'done');
    eq(v.debug.state.target, 16);
    await until(() => v.debug.state.dist < 400);
    ok(v.debug.state.dist < 400, `gliding in ${v.debug.state.dist}`);
    eq(v.el.style.getPropertyValue('--power'), '1.000');
  } finally {
    await shut(v);
  }
  const w = (await view({ intro: true })).v;
  key(w.el, 'Escape');
  eq(await within(w.closed), null, 'Escape closes during the opening');
});

test('singularity: reduced motion is one still frame, no opening', async () => {
  const { v } = await view({ reduced: true, intro: true });
  try {
    eq(v.debug.state.phase, 'done');
    const a = v.debug.screen().data;
    await tick(300);
    const b = v.debug.screen().data;
    eq(pixelDiff(a, b), 0);
    ok(a.some((x, i) => i % 4 !== 3 && x > 40), 'it drew');
  } finally {
    await shut(v);
  }
});

test('singularity: the ASCII switch applies live', async () => {
  const { v } = await view({ ascii: true });
  try {
    eq(v.debug.ascii, true);
    v.debug.renderAt(0);
    const a = v.debug.screen().data;
    window.dispatchEvent(new CustomEvent('rm:setting', { detail: { id: 'ascii', value: false } }));
    eq(v.debug.ascii, false);
    v.debug.renderAt(0);
    const b = v.debug.screen().data;
    ok(pixelDiff(a, b) > 1000, `changed ${pixelDiff(a, b)}`);
    window.dispatchEvent(new CustomEvent('rm:setting', { detail: { id: 'other', value: true } }));
    eq(v.debug.ascii, false, 'other settings are ignored');
  } finally {
    await shut(v);
  }
});

test('singularity: mixer button, Escape and Tab while the mixer is open', async () => {
  const plain = (await view()).v;
  eq(plain.el.querySelector('.term-game__mix'), null, 'no button without a mixer');
  await shut(plain);
  const calls = [];
  let open = false;
  const { v } = await view({ openMixer: (b) => calls.push(b), mixerOpen: () => open });
  try {
    const mix = v.el.querySelector('.term-game__mix');
    const x = v.el.querySelector('.term-game__close');
    eq(mix.getAttribute('aria-haspopup'), 'dialog');
    mix.click();
    eq(calls[0], mix);
    x.focus();
    ok(key(x, 'Tab').defaultPrevented);
    eq(document.activeElement, v.el.querySelector('.term-compass__stop'), 'Tab goes on to the year compass');
    mix.focus();
    key(mix, 'Tab');
    eq(document.activeElement, x, 'and back to close');
    open = true;
    key(v.el, 'Escape');
    eq(await within(v.closed, 300), 'timeout', 'Escape belongs to the mixer');
    ok(!key(v.el, 'Tab').defaultPrevented, 'so does Tab');
    open = false;
    key(v.el, 'Escape');
    eq(await within(v.closed), null);
  } finally {
    await shut(v);
  }
});

test('singularity: keys aimed at the page behind never reach it', async () => {
  const form = document.createElement('form');
  const input = document.createElement('input');
  form.append(input);
  document.body.append(form);
  const seen = [];
  form.addEventListener('keydown', (e) => seen.push(e.key));
  let open = false;
  const { v } = await view({ openMixer: () => {}, mixerOpen: () => open });
  try {
    input.focus();
    const typed = key(input, 'a');
    ok(typed.defaultPrevented, 'no typing into the page behind');
    eq(document.activeElement, v.el, 'focus comes back to the view');
    input.focus();
    key(input, 'Enter');
    open = true;
    input.focus();
    const esc = key(input, 'Escape');
    ok(!esc.defaultPrevented, 'Escape still closes the mixer');
    eq(seen.join(','), '', 'nothing reached the page');
    eq(await within(v.closed, 300), 'timeout', 'the view stays while the mixer closes');
    open = false;
  } finally {
    await shut(v);
    form.remove();
  }
});
test('singularity: sound follows the page sound switch', async () => {
  const ctx = new OfflineAudioContext(2, 44100, 44100);
  let on = false;
  const { v } = await view({ audio: () => (on ? { AC: ctx, out: ctx.destination } : null) });
  try {
    await tick(100);
    eq(v.debug.audio, 'off');
    on = true;
    ok(await until(() => v.debug.audio === 'on'), 'on');
    on = false;
    ok(await until(() => v.debug.audio === 'off'), 'off');
    on = true;
    ok(await until(() => v.debug.audio === 'on'), 'on again');
  } finally {
    await shut(v);
  }
  eq(v.debug.audio, 'off', 'closing stops it');
});

test('singularity: open and close five times', async () => {
  for (let i = 0; i < 5; i++) {
    const { v } = await view();
    ok(v.ok);
    v.close();
    eq(await within(v.closed), null, `close ${i}`);
  }
  eq(document.querySelectorAll('.term-game').length, 0);
  key(window, 'Escape');
  key(window, '+');
});

test('singularity: resize, a lost GPU context, no WebGL', async () => {
  const { v } = await view();
  try {
    v.debug.resize(375, 812);
    eq(JSON.stringify(v.debug.size), JSON.stringify({ w: 375, h: 812 }));
    v.el.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
    eq(await within(v.closed), 'lost');
    ok(!v.el.isConnected);
  } finally {
    await shut(v);
  }
  const none = await openSingularity({ gl: false });
  eq(none.ok, false);
  eq(none.reason, 'nogl');
});

const pressed = (v) => [...v.el.querySelectorAll('.term-compass__stop')].map((b) => b.getAttribute('aria-pressed')).join();

test('singularity: lands on 3050 after the opening', async () => {
  const { v } = await view({ era: undefined, intro: true });
  try {
    eq(v.el.querySelectorAll('.term-compass__stop').length, 4);
    eq(JSON.stringify(v.debug.era()), JSON.stringify({ s: 1, target: 1, stop: '3050' }));
    key(v.el, 'ArrowRight');
    eq(v.debug.era().target, 1, 'the first press only skips the opening');
    ok(await until(() => v.debug.state.phase === 'done'), 'opening skipped');
    key(v.el, 'ArrowRight');
    eq(v.debug.era().target, 2);
  } finally {
    await shut(v);
  }
});

test('singularity: ← and → walk the stops; the compass follows', async () => {
  const { v } = await view({ era: 1 });
  try {
    eq(pressed(v), 'false,true,false,false');
    const e = key(v.el, 'ArrowRight');
    ok(e.defaultPrevented, 'arrow handled');
    eq(v.debug.era().target, 2);
    ok(await until(() => v.debug.era().s > 1.01, 2000), 'moving forward');
    ok(await until(() => pressed(v) === 'false,false,true,false'), pressed(v));
    for (let i = 0; i < 3; i++) key(v.el, 'ArrowLeft');
    eq(v.debug.era().target, 0, 'clamped at 1990');
    ok(await until(() => pressed(v) === 'true,false,false,false'), pressed(v));
    v.el.querySelectorAll('.term-compass__stop')[3].click();
    eq(v.debug.era().target, 3, 'a stop click goes there');
  } finally {
    await shut(v);
  }
});

test('singularity: arrows and stop clicks do nothing while the mixer is open', async () => {
  const { v } = await view({ era: 1, mixerOpen: () => true });
  try {
    key(v.el, 'ArrowRight');
    v.el.querySelectorAll('.term-compass__stop')[3].click();
    eq(v.debug.era().target, 1);
  } finally {
    await shut(v);
  }
});

test('singularity: the tremor moves the camera only around the burst', async () => {
  const { v } = await view({ era: 1 });
  const { v: r } = await view({ era: 1, reduced: true });
  try {
    const at = (w, s) => {
      w.debug.seek(s);
      w.debug.renderAt(5003);
      return w.debug.cam.pos;
    };
    const b = bob(5.003, 16);
    const calm = cameraBasis(16 * b.scale, b).pos;
    const gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    ok(gap(at(v, 1.2), calm) < 1e-9, 'still before the burst');
    ok(gap(at(v, 2), calm) < 1e-9, 'still at 3090');
    ok(gap(at(v, 1 + BURST_U + 0.05), calm) > 0.02, `shakes at the burst ${gap(at(v, 1 + BURST_U + 0.05), calm)}`);
    ok(gap(at(r, 1 + BURST_U + 0.05), cameraBasis(16).pos) < 1e-9, 'no tremor with reduced motion');
  } finally {
    await shut(v);
    await shut(r);
  }
});

test('singularity: reduced motion fades about 0.3 s, then stops drawing', async () => {
  const { v } = await view({ era: 1, reduced: true });
  try {
    const d0 = v.debug.draws;
    key(v.el, 'ArrowRight');
    await tick(150);
    eq(v.debug.era().s, 2, 'snapped');
    ok(v.debug.draws - d0 >= 3, `fading ${v.debug.draws - d0}`);
    await tick(450);
    const d1 = v.debug.draws;
    await tick(400);
    eq(v.debug.draws, d1, 'settled');
  } finally {
    await shut(v);
  }
});

test('singularity: once the opening has played, the first arrow moves', async () => {
  const { v } = await view({ era: undefined, intro: true });
  try {
    v.debug.renderAt(INTRO.end * 1000 + 500);
    eq(v.debug.state.phase, 'done');
    key(v.el, 'ArrowLeft');
    eq(v.debug.era().target, 0);
  } finally {
    await shut(v);
  }
});

test('singularity: a mixer opened inside the view keeps its own wheel and presses', async () => {
  const { v } = await view({ era: undefined, intro: true });
  try {
    const panel = document.createElement('div');
    panel.className = 'mixer';
    const range = document.createElement('input');
    range.type = 'range';
    panel.append(range);
    v.el.append(panel);
    const before = v.debug.state.target;
    const w = new WheelEvent('wheel', { deltaY: 400, bubbles: true, cancelable: true });
    range.dispatchEvent(w);
    ok(!w.defaultPrevented, 'the panel can scroll');
    eq(v.debug.state.target, before, 'no zoom');
    range.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7 }));
    v.debug.renderAt(100);
    ok(v.debug.state.phase !== 'done', `the opening is not skipped: ${v.debug.state.phase}`);
  } finally {
    await shut(v);
  }
});

// a descent view resting on 3050
const below = (opts = {}) => view({ era: 1, where: () => 'Epitaph', ...opts });
const meanLum = (s) => {
  let L = 0;
  for (let i = 0; i < s.w * s.h; i++) L += lum(s.data, i);
  return L / (s.w * s.h);
};
const visibleButtons = (v) => [...v.el.querySelectorAll('button')].filter((b) => !b.closest('[hidden]') && b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden');
// words that have all turned into English before
const ENGLISH = { stays: 'english', text: (q) => q, knows: () => true, learn() {}, know() {} };
const live = (v) => [...v.el.querySelectorAll('[aria-live]')].map((n) => n.textContent).join(' | ');

test('descend: the button shows only resting on 3050 after the opening, and says offline without a server', async () => {
  let name = 'Epitaph';
  const { v } = await below({ where: () => name });
  try {
    ok(await until(() => !v.debug.button.hidden), 'shown on 3050');
    eq(v.debug.button.textContent, 'DESCEND');
    eq(v.debug.button.getAttribute('aria-label'), 'Descend to Copper 9 (Epitaph server)');
    key(v.el, 'ArrowRight');
    ok(await until(() => v.debug.button.hidden), 'hidden on the way to 3090');
    v.debug.seek(1);
    ok(await until(() => !v.debug.button.hidden), 'back on 3050');
    name = null;
    ok(await until(() => v.debug.button.textContent === 'OFFLINE · NOWHERE TO LAND'), v.debug.button.textContent);
    eq(v.debug.button.getAttribute('aria-disabled'), 'true');
    v.debug.button.click();
    await tick(50);
    eq(v.debug.mode, 'orbit', 'offline goes nowhere');
  } finally {
    await shut(v);
  }
  const w = (await below({ intro: true })).v;
  try {
    w.debug.renderAt(500);
    eq(w.debug.button.hidden, true, 'hidden during the opening');
    w.debug.renderAt(INTRO.end * 1000 + 500);
    eq(w.debug.button.hidden, false, 'shown once it has played');
  } finally {
    await shut(w);
  }
});

test('descend: pressing it dives in the ASCII look, hands over in the storm and lands with the title', async () => {
  const a = (await below({ ascii: true, weatherClock: () => CARD_AT })).v;
  const ascii = (value) => window.dispatchEvent(new CustomEvent('rm:setting', { detail: { id: 'ascii', value } }));
  try {
    a.debug.renderAt(0);
    await a.debug.descend();
    eq(a.debug.mode, 'descent');
    eq(a.el.querySelector('.term-game__veil'), null, 'nothing laid over the dive');
    a.debug.descendAt(2);
    const fa = a.debug.screen().data;
    ascii(false);
    a.debug.descendAt(2);
    const fb = a.debug.screen().data;
    ascii(true);
    ok(pixelDiff(fa, fb) > 1000, 'the dive follows the switch');
    eq(a.debug.title, `COPPER 9 / 3050 / ${gst(new Date(CARD_AT * 1000))}`);
    a.debug.descendAt(5);
    ok(meanLum(a.debug.screen()) > 30 && meanLum(a.debug.screen()) < 200, `storm ${meanLum(a.debug.screen())}`);
    a.debug.descendAt(DESCENT.end);
    eq(a.debug.mode, 'surface');
    const s = a.debug.screen();
    ok(meanLum(s) > 40 && meanLum(s) < 230, `town ${meanLum(s)}`);
    const title = a.el.querySelector('.term-game__place');
    eq(title.querySelector('.term-game__planet').textContent, 'COPPER 9');
    eq(title.querySelector('.term-game__year').textContent, '3050');
    eq(getComputedStyle(title).opacity, '1');
    ok(overWhite(getComputedStyle(title)) >= 4.5, `title contrast ${overWhite(getComputedStyle(title))}`);
    eq(a.el.querySelector('.term-compass').hidden, true, 'compass hidden');
    eq(getComputedStyle(a.el.querySelector('.term-compass')).display, 'none');
    eq(a.debug.button.hidden, true, 'button hidden');
    ok(live(a).includes('Landed on Copper 9, Epitaph server. W A S D or the arrow keys walk, click to hold the mouse and look, hold the right button to look closer, M opens the map, Tab opens the wheel of lights and survival, H empties your hand, Escape pauses.'), live(a));
    ok(live(a).includes('Weather: '), `the weather is told once: ${live(a)}`);
  } finally {
    await shut(a);
  }
});

test('descend: Escape skips to the surface, then pauses; the menu goes back to orbit on 3050; Escape closes there', async () => {
  const { v } = await below();
  try {
    await v.debug.descend();
    key(v.el, 'Escape');
    eq(v.debug.mode, 'surface', 'skipped');
    key(v.el, 'Escape');
    eq(v.debug.mode, 'surface', 'paused on the ground');
    v.el.querySelector('.term-pause__orbit').click();
    eq(v.debug.mode, 'return');
    key(v.el, 'Escape');
    eq(await within(v.closed, 100), 'timeout', 'Escape on the way up does not close');
    ok(await until(() => v.debug.mode === 'orbit'), v.debug.mode);
    eq(v.debug.era().stop, '3050');
    eq(v.el.querySelector('.term-compass').hidden, false, 'compass back');
    ok(await until(() => !v.debug.button.hidden), 'button back');
    eq(getComputedStyle(v.el.querySelector('.term-game__place')).opacity, '0', 'title gone');
    key(v.el, 'Escape');
    eq(await within(v.closed), null, 'closes from orbit');
  } finally {
    await shut(v);
  }
});

test('descend: D presses it; arrows, zoom keys and the wheel do nothing below orbit', async () => {
  const { v } = await below({ world: growing({}) });
  try {
    ok(await until(() => !v.debug.button.hidden));
    ok(key(v.el, 'D').defaultPrevented, 'D is taken');
    ok(await until(() => v.debug.mode === 'descent', 20000), v.debug.mode);
    const try3 = () => {
      const target = v.debug.state.target;
      for (const k of ['ArrowRight', 'ArrowLeft', '+', '-', '0']) ok(key(v.el, k).defaultPrevented, `${k} swallowed`);
      const w = new WheelEvent('wheel', { deltaY: 400, bubbles: true, cancelable: true });
      v.el.dispatchEvent(w);
      ok(w.defaultPrevented, 'wheel swallowed');
      eq(v.debug.era().target, 1, 'no era change');
      eq(v.debug.state.target, target, 'no zoom');
    };
    try3();
    key(v.el, 'Escape');
    ok(await until(() => v.debug.mode === 'surface', 20000), v.debug.mode);
    try3();
  } finally {
    await shut(v);
  }
});

test('descend: a second press during the dive starts nothing new', async () => {
  const { v } = await below();
  try {
    await Promise.all([v.debug.descend(), v.debug.descend()]);
    eq(v.debug.presses, 1, 'one descent while the world loads');
    v.debug.descendAt(2);
    v.debug.button.click();
    key(v.el, 'd');
    await v.debug.descend();
    eq(v.debug.presses, 1, 'none during the dive');
    eq(v.debug.mode, 'descent');
  } finally {
    await shut(v);
  }
});

test('descend: reduced motion fades to a still town and draws no more while you stand', async () => {
  const { v } = await below({ reduced: true, weatherClock: () => 500 });
  try {
    ok(await until(() => !v.debug.button.hidden));
    eq(getComputedStyle(v.debug.button).animationName, 'none', 'no bob');
    await v.debug.descend();
    ok(await until(() => v.debug.mode === 'surface', 3000), v.debug.mode);
    await tick(100);
    const d1 = v.debug.draws;
    await tick(400);
    eq(v.debug.draws, d1, 'settled');
    v.debug.descendAt(DESCENT.end);
    const a = v.debug.screen().data;
    v.debug.descendAt(20);
    eq(pixelDiff(a, v.debug.screen().data), 0, 'snow stands still');
  } finally {
    await shut(v);
  }
});

test('descend: Tab skips hidden buttons', async () => {
  const { v } = await view({ era: 3, where: () => 'Epitaph', openMixer: () => {} });
  try {
    await tick(50);
    eq(v.debug.button.hidden, true);
    v.el.querySelector('.term-game__close').focus();
    for (let i = 0; i < 12; i++) {
      const was = document.activeElement;
      key(was, 'Tab');
      ok(document.activeElement !== was && document.activeElement !== v.debug.button, `Tab ${i} moved on from ${was.className} to ${document.activeElement.className}`);
    }
  } finally {
    await shut(v);
  }
  const { v: w } = await below({ openMixer: () => {} });
  try {
    await w.debug.descend();
    key(w.el, 'Escape');
    eq(w.debug.mode, 'surface');
    w.debug.advance(16);
    eq(visibleButtons(w).length, 0, 'none in the corners on the ground');
    key(w.el, 'Escape');
    const can = visibleButtons(w);
    eq(can.map((b) => b.className.match(/__(\w+)/)[1]).join(), 'resume,mixer,words,orbit,leave');
    for (let i = 0; i < 6; i++) {
      const was = document.activeElement;
      key(was, 'Tab');
      ok(can.includes(document.activeElement) && document.activeElement !== was, `Tab ${i} went to ${document.activeElement?.className}`);
    }
  } finally {
    await shut(w);
  }
});

test('descend: resize mid-descent', async () => {
  const { v } = await below();
  try {
    await v.debug.descend();
    v.debug.descendAt(7);
    v.debug.resize(200, 320);
    const s = v.debug.screen();
    eq(`${s.w}×${s.h}`, '200×320');
    ok(meanLum(s) > 40, `not black: ${meanLum(s)}`);
  } finally {
    await shut(v);
  }
});

test('descend: the link dropping keeps the title; back in orbit the button says offline', async () => {
  let name = 'Epitaph';
  const { v } = await below({ where: () => name, weatherClock: () => CARD_AT });
  try {
    await v.debug.descend();
    name = null;
    v.debug.descendAt(DESCENT.end);
    eq(v.debug.mode, 'surface');
    eq(v.debug.title, `COPPER 9 / 3050 / ${gst(new Date(CARD_AT * 1000))}`);
    upToOrbit(v);
    ok(await until(() => v.debug.mode === 'orbit'), v.debug.mode);
    ok(await until(() => !v.debug.button.hidden && v.debug.button.textContent === 'OFFLINE · NOWHERE TO LAND'), v.debug.button.textContent);
  } finally {
    await shut(v);
  }
});

test('descend: the mixer at the surface keeps its keys; the ASCII switch applies below and in orbit', async () => {
  let open = false;
  const { v } = await below({ ascii: true, openMixer: () => {}, mixerOpen: () => open, weatherClock: () => 500 });
  const ascii = (value) => window.dispatchEvent(new CustomEvent('rm:setting', { detail: { id: 'ascii', value } }));
  try {
    await v.debug.descend();
    v.debug.descendAt(DESCENT.end);
    const a = v.debug.screen().data;
    ascii(false);
    v.debug.descendAt(DESCENT.end);
    ok(pixelDiff(a, v.debug.screen().data) > 1000, 'the flight down follows the switch');
    ascii(true);
    open = true;
    key(v.el, 'Escape');
    eq(v.debug.mode, 'surface', 'Escape belongs to the mixer');
    ok(!key(v.el, 'Tab').defaultPrevented, 'so does Tab');
    open = false;
    upToOrbit(v);
    ok(await until(() => v.debug.mode === 'orbit'), v.debug.mode);
    eq(v.debug.ascii, true);
    v.debug.renderAt(0);
    const on = v.debug.screen().data;
    ascii(false);
    v.debug.renderAt(0);
    ok(pixelDiff(on, v.debug.screen().data) > 1000, 'the switch applies in orbit');
  } finally {
    await shut(v);
  }
});

test('descend: a world that fails to build keeps the view in orbit and says so', async () => {
  const world = {
    createTown() {
      throw new Error('no town');
    },
    createClouds: () => ({ render() {}, dispose() {} }),
  };
  const { v } = await below({ world });
  try {
    await v.debug.descend();
    ok(live(v).includes('The surface could not be drawn.'), live(v));
    ok(await until(() => v.debug.mode === 'orbit'), v.debug.mode);
    ok(await until(() => !v.debug.button.hidden), 'the button stays');
  } finally {
    v.close();
    eq(await within(v.closed), null, 'closes cleanly');
  }
});

// a stand-in world that grows, counting what was asked of it
const growing = (seen, rests = 3, ready = Promise.resolve()) => ({
  async growTown(T, r, o, rest) {
    seen.grown = (seen.grown ?? 0) + 1;
    for (let i = 0; i < rests; i++) await rest();
    seen.done = true;
    return { ready, trunks: null, hearths: [], wood: [], stats: {}, setSize() {}, render() {}, print() {}, dither() {}, fire() {}, dispose: () => (seen.gone = true) };
  },
  createClouds: () => ({ render() {}, dispose() {} }),
});

test('descend: the ground is made ready while the ship rests on 3050', async () => {
  const seen = {};
  const { v } = await below({ world: growing(seen) });
  try {
    ok(await until(() => seen.done), 'built before anyone pressed');
    eq(v.debug.mode, 'orbit');
    await v.debug.descend();
    eq(v.debug.mode, 'descent');
    eq(seen.grown, 1, 'built once');
  } finally {
    await shut(v);
  }
  ok(seen.gone, 'and put away');
});

test('descend: nothing is made while there is nowhere to land', async () => {
  const seen = {};
  const { v } = await below({ world: growing(seen), where: () => null });
  try {
    await tick(300);
    eq(seen.grown, undefined);
  } finally {
    await shut(v);
  }
});

test('descend: pressed too soon, it dives at once and waits inside the storm until the ground is there', async () => {
  const seen = {};
  let go;
  const { v } = await below({ world: growing(seen, 3, new Promise((r) => (go = r))) });
  try {
    ok(await until(() => !v.debug.button.hidden), 'the button shows');
    const pressed = v.debug.descend();
    eq(v.debug.mode, 'descent', 'at once');
    v.debug.descendAt(9);
    ok(await until(() => v.debug.waiting, 2000), 'held in the storm');
    key(v.el, 'Escape');
    eq(v.debug.mode, 'descent', 'nowhere to skip to yet');
    go();
    await pressed;
    eq(v.debug.mode, 'surface', 'the skip is kept');
  } finally {
    await shut(v);
  }
});

// a store where ann's pod is down and she stands by the lantern row
const annsStore = () => {
  const kept = { 'vc-copper9': JSON.stringify({ ann: { x: 3, z: 9, yaw: 1, pitch: 0 } }), 'vc-copper9-pod': JSON.stringify({ ann: { x: 6, y: 0, z: 4, yaw: 0 } }) };
  return { getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) };
};
test('descend: with your body down there already there is no dive: a boot screen loads the ground, then you wake', async () => {
  const seen = {};
  let go;
  const world = growing(seen, 3, new Promise((r) => (go = r)));
  let asked = null;
  const { v } = await below({ world: { ...world, growTown: (T, r, o, rest) => ((asked = o), world.growTown(T, r, o, rest)) }, store: annsStore(), who: () => 'ann' });
  try {
    ok(await until(() => !v.debug.button.hidden), 'the button shows');
    const pressed = v.debug.descend();
    const text = () => v.debug.waking;
    v.debug.descendAt(1);
    ok(/銅九電機工業|Linux version/.test(text()) && !v.el.querySelector('.term-wake').hidden, text());
    const s = v.debug.screen();
    ok(s.data.every((c, i) => i % 4 === 3 || c < 12), 'black behind it');
    ok(await until(() => asked && (v.debug.descendAt(7), v.debug.waiting) && /大地の準備を待っています/.test(text()), 9000), `loading: ${text()}`);
    v.debug.descendAt(9);
    ok(v.debug.waiting && /大地の準備を待っています/.test(text()) && !/制限なし\).*100%/.test(text()), text());
    key(v.el, 'Escape');
    eq(v.debug.mode, 'descent', 'nothing to skip to yet');
    ok(asked.start.x === 3 && asked.start.z === 9, 'the ground is made ready from where you stand');
    go();
    await pressed;
    eq(v.debug.mode, 'surface', 'the skip is kept');
    ok(v.debug.again && Math.hypot(v.debug.walker.pos[0] - 3, v.debug.walker.pos[2] - 9) < 1.5, `${v.debug.walker.pos}`);
  } finally {
    await shut(v);
  }
});

test('descend: with reduced motion the boot screen stands still, then the ground is there', async () => {
  const { v } = await below({ world: growing({}), store: annsStore(), who: () => 'ann', reduced: true });
  try {
    ok(await until(() => !v.debug.button.hidden), 'the button shows');
    const pressed = v.debug.descend();
    ok(/大地の準備を待っています/.test(v.debug.waking), 'all of it at once');
    await pressed;
    v.debug.descendAt(0.7);
    eq(v.debug.mode, 'surface');
    ok(v.el.querySelector('.term-wake').hidden, 'and gone');
  } finally {
    await shut(v);
  }
});

test('descend: the sound goes dive, surface wind, then the drone again back in orbit', async () => {
  const ctx = new OfflineAudioContext(2, 44100, 44100);
  const { v } = await below({ audio: () => ({ AC: ctx, out: ctx.destination }) });
  try {
    ok(await until(() => v.debug.audio === 'on'), 'sound on');
    eq(v.debug.sound, 'orbit');
    const down = v.debug.descend();
    ok(await until(() => v.debug.sound === 'dive'), `dive: ${v.debug.sound}`);
    await down;
    key(v.el, 'Escape');
    ok(await until(() => v.debug.sound === 'surface'), `surface: ${v.debug.sound}`);
    upToOrbit(v);
    ok(await until(() => v.debug.mode === 'orbit' && v.debug.sound === 'orbit'), `orbit: ${v.debug.mode} ${v.debug.sound}`);
  } finally {
    await shut(v);
  }
});

test('descend: the surface asks for the asset pack, sized for the screen', async () => {
  const [a, b] = await Promise.all([import('../../src/world/town.js'), import('../../src/world/clouds.js')]);
  const asked = [];
  const world = {
    planTown: a.planTown,
    createClouds: b.createClouds,
    createTown(T, r, o) {
      asked.push(o);
      return a.createTown(T, r, { ...o, kit: o.kit ? '/Assets/World/' : null });
    },
  };
  const { v } = await below({ world });
  try {
    await v.debug.descend();
    ok(await until(() => asked.length > 0), 'the town was built');
    eq(asked[0].kit, true, 'with the pack');
    eq(typeof asked[0].small, 'boolean', 'sized for the screen');
  } finally {
    await shut(v);
  }
});

// a rendering's band below about 100 Hz, where the entry roar lives and the surface wind does not
function lowBand(d, rate = 44100) {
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
const rmsOf = (d, a, b) => {
  let s = 0;
  for (let i = a; i < b; i++) s += d[i] * d[i];
  return Math.sqrt(s / Math.max(1, b - a));
};
// lands on the planet with sound on, then renders what the first 6 s would sound like
async function landingSound(opts, skip) {
  const ctx = new OfflineAudioContext(2, 44100 * 6, 44100);
  const { v } = await below({ audio: () => ({ AC: ctx, out: ctx.destination }), ...opts });
  try {
    ok(await until(() => v.debug.audio === 'on'), 'sound on');
    await v.debug.descend();
    if (skip) {
      ok(await until(() => v.debug.sound === 'dive'), `dive: ${v.debug.sound}`);
      key(v.el, 'Escape');
    }
    ok(await until(() => v.debug.mode === 'surface' && v.debug.sound === 'surface'), `${v.debug.mode} ${v.debug.sound}`);
    const low = lowBand((await ctx.startRendering()).getChannelData(0));
    return rmsOf(low, 4.2 * 44100, 5 * 44100);
  } finally {
    await shut(v);
  }
}

test('descend: Escape during the dive lands without the entry roar', async () => {
  const roar = await landingSound({}, true);
  ok(roar < 1e-2, `low band at 4.2–5 s ${roar.toExponential(2)} (the surface wind alone is about 4e-3, the roar about 4e-2)`);
});

test('descend: reduced motion lands without the dive sound', async () => {
  const roar = await landingSound({ reduced: true }, false);
  ok(roar < 1e-2, `low band at 4.2–5 s ${roar.toExponential(2)} (the surface wind alone is about 4e-3, the roar about 4e-2)`);
});

// a view standing on Copper 9, its walking stepped by hand
async function onSurface(opts = {}) {
  const { v } = await below({ weatherClock: () => 1234, ...opts });
  await v.debug.descend();
  key(v.el, 'Escape');
  v.debug.manual = true;
  return v;
}
// presses or lets go of a key by its code
const hold = (v, code, down = true) => {
  const e = new KeyboardEvent(down ? 'keydown' : 'keyup', { key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code, code, bubbles: true, cancelable: true });
  v.el.dispatchEvent(e);
  return e;
};
// pauses on the ground and picks back to orbit from the menu
const upToOrbit = (v) => {
  key(v.el, 'Escape');
  v.el.querySelector('.term-pause__orbit').click();
};
// how far you walk across the ground in ms of hand-stepped time
const walkFor = (v, ms) => {
  const a = [...v.debug.walker.pos];
  v.debug.advance(ms);
  const b = v.debug.walker.pos;
  return Math.hypot(b[0] - a[0], b[2] - a[2]);
};

test('surface: the pin stands on the projected landing spot and hides when the compass moves', async () => {
  const { v } = await below();
  try {
    ok(await until(() => !v.debug.button.hidden), 'shown on 3050');
    v.debug.renderAt(0);
    const { w, h } = v.debug.size;
    const tx = w >= h ? SHAPE.tanX.wide : SHAPE.tanX.tall;
    const want = pinAt(v.debug.cam, [tx, (tx * h) / w], w, h);
    const at = v.debug.pin;
    ok(want && at, 'the landing spot faces the camera');
    near(at[0], want.x, 0.5, 'x');
    near(at[1], want.y, 0.5, 'y');
    const pin = v.debug.button.closest('.term-pin');
    const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(pin.style.transform);
    near(+m[1], want.x, 0.5, 'drawn x');
    near(+m[2], want.y, 0.5, 'drawn y');
    key(v.el, 'ArrowRight');
    ok(await until(() => v.debug.button.hidden && pin.hidden), 'hidden while the compass moves');
  } finally {
    await shut(v);
  }
});

test('surface: holding W for a second walks about 1.5 m; the arrows walk and turn; keys do nothing during the descent', async () => {
  const v = await onSurface();
  try {
    const p0 = [...v.debug.walker.pos];
    ok(hold(v, 'KeyW').defaultPrevented, 'W is taken');
    v.debug.advance(1000);
    hold(v, 'KeyW', false);
    v.debug.advance(500);
    const p1 = v.debug.walker.pos;
    const d = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    ok(d > 1.35 && d < 1.65, `walked ${d.toFixed(3)} m`);
    ok(p1[2] < p0[2] - 1.3, 'forward is north from the landing spot');
    const yaw = v.debug.walker.yaw;
    ok(hold(v, 'ArrowRight').defaultPrevented, 'ArrowRight is taken');
    v.debug.advance(500);
    hold(v, 'ArrowRight', false);
    near(v.debug.walker.yaw, yaw - 0.9, 0.05, 'ArrowRight turns right');
    hold(v, 'ArrowUp');
    ok(walkFor(v, 1000) > 1.2, 'ArrowUp walks');
    hold(v, 'ArrowUp', false);
    eq(v.debug.era().target, 1, 'no era change');
  } finally {
    await shut(v);
  }
  const { v: w } = await below({ weatherClock: () => 1234 });
  try {
    await w.debug.descend();
    w.debug.manual = true;
    hold(w, 'KeyW');
    hold(w, 'ArrowUp');
    w.debug.descendAt(DESCENT.end);
    eq(w.debug.mode, 'surface');
    eq(walkFor(w, 500), 0, 'keys held through the descent do nothing');
  } finally {
    await shut(w);
  }
});

test('surface: the mixer opening, a blur or leaving the surface stops walking, and nothing sticks', async () => {
  let open = false;
  const v = await onSurface({ openMixer: () => {}, mixerOpen: () => open });
  try {
    hold(v, 'KeyW');
    ok(walkFor(v, 300) > 0.2, 'walking');
    open = true;
    walkFor(v, 400);
    ok(walkFor(v, 500) < 0.01, 'the mixer stops you');
    open = false;
    ok(walkFor(v, 500) < 0.01, 'W does not stick once the mixer closes');
    hold(v, 'KeyW');
    ok(walkFor(v, 300) > 0.2, 'walking again');
    window.dispatchEvent(new Event('blur'));
    walkFor(v, 400);
    ok(walkFor(v, 500) < 0.01, 'a blur stops you');
    key(v.el, 'Escape');
    hold(v, 'KeyW');
    ok(walkFor(v, 300) > 0.2, 'walking after resuming');
    key(v.el, 'Escape');
    v.el.querySelector('.term-pause__orbit').click();
    ok(await until(() => v.debug.mode === 'orbit'), v.debug.mode);
    await v.debug.descend();
    key(v.el, 'Escape');
    eq(v.debug.mode, 'surface');
    eq(v.debug.paused, false, 'not paused on the next visit');
    eq(walkFor(v, 500), 0, 'W held when you left does not walk you on the next visit');
  } finally {
    await shut(v);
  }
});

test('surface: a drag looks around; a touch on the left is a stick that walks', async () => {
  const v = await onSurface();
  const r = v.el.getBoundingClientRect();
  const ptr = (type, x, y, more = {}) => v.el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'mouse', bubbles: true, cancelable: true, clientX: r.left + x, clientY: r.top + y, ...more }));
  try {
    const yaw = v.debug.walker.yaw;
    const pitch = v.debug.walker.pitch;
    ptr('pointerdown', r.width * 0.7, r.height * 0.5, { buttons: 1 });
    ptr('pointermove', r.width * 0.7 + 60, r.height * 0.5 - 20, { buttons: 1 });
    ptr('pointerup', r.width * 0.7 + 60, r.height * 0.5 - 20);
    near(v.debug.walker.yaw, yaw - 0.3, 1e-6, 'dragging right 60 px turns right');
    near(v.debug.walker.pitch, pitch + 0.1, 1e-6, 'dragging up looks up');
    const stick = v.el.querySelector('.term-stick');
    eq(stick.hidden, true, 'no stick until a touch');
    const t = { pointerId: 9, pointerType: 'touch' };
    ptr('pointerdown', r.width * 0.2, r.height * 0.7, t);
    eq(stick.hidden, false, 'the stick shows under the thumb');
    ptr('pointermove', r.width * 0.2, r.height * 0.7 - 50, t);
    const d = walkFor(v, 1000);
    ptr('pointerup', r.width * 0.2, r.height * 0.7 - 50, t);
    ok(d > 1.1, `the stick walked ${d.toFixed(2)} m`);
    eq(stick.hidden, true, 'the stick goes with the thumb');
    near(v.debug.walker.yaw, yaw - 0.3, 1e-6, 'the stick does not turn you');
  } finally {
    await shut(v);
  }
});

// a rendering's band above about 700 Hz, where the footstep crunch lives and the surface wind mostly does not
function highBand(d, rate = 44100) {
  const rc = 1 / (2 * Math.PI * 700);
  const a = rc / (rc + 1 / rate);
  let x = d;
  for (let k = 0; k < 4; k++) {
    const out = new Float32Array(x.length);
    let py = 0;
    let px = 0;
    for (let i = 0; i < x.length; i++) {
      py = a * (py + x[i] - px);
      px = x[i];
      out[i] = py;
    }
    x = out;
  }
  return x;
}
// lands with sound on, lets the pod's own noise die away, then walks or stands for 2 s; how loud that is
async function stepSound(walk, tapes = {}) {
  const LATE = 4;
  const ctx = new OfflineAudioContext(2, (LATE + 1) * 44100, 44100);
  const v = await onSurface({ audio: () => ({ AC: ctx, out: ctx.destination, ...tapes }) });
  try {
    ok(await until(() => v.debug.audio === 'on' && v.debug.sound === 'surface'), 'sound on');
    let wrong = null;
    ctx.suspend(LATE).then(() => {
      try {
        if (walk) hold(v, 'KeyW');
        v.debug.advance(2000);
        hold(v, 'KeyW', false);
      } catch (e) {
        wrong = e;
      }
      ctx.resume();
    });
    const high = highBand((await ctx.startRendering()).getChannelData(0));
    if (wrong) throw wrong;
    return { prints: v.debug.prints, footsteps: v.debug.footsteps, crunch: rmsOf(high, LATE * 44100, (LATE + 0.2) * 44100) };
  } finally {
    await shut(v);
  }
}

test('surface: footfalls leave prints and make the footstep sound', async () => {
  // a silent wind tape, so only the steps are heard
  const calm = { blizzard: new AudioBuffer({ numberOfChannels: 1, length: 44100, sampleRate: 44100 }) };
  const still = await stepSound(false, calm);
  const walked = await stepSound(true, calm);
  eq(still.prints, 0, 'no prints standing still');
  ok(walked.prints >= 3, `${walked.prints} prints`);
  eq(walked.footsteps, walked.prints, 'a crunch for each print');
  ok(walked.crunch > 3 * still.crunch, `crunch band ${walked.crunch.toExponential(2)} walking vs ${still.crunch.toExponential(2)} standing`);
});

test('surface: blizzard and footsteps tapes from the page take over from the made-up wind and crunch', async () => {
  const quiet = new AudioBuffer({ numberOfChannels: 1, length: 44100, sampleRate: 44100 });
  const made = await stepSound(true);
  const taped = await stepSound(true, { blizzard: quiet, steps: quiet });
  ok(taped.footsteps >= 3, `${taped.footsteps} footfalls`);
  ok(taped.crunch < 0.2 * made.crunch, `silent tapes leave no crunch: ${taped.crunch.toExponential(2)} vs ${made.crunch.toExponential(2)}`);
});

// stands in for the browser's pointer lock on the view; browserFrees() is the browser letting go on Escape
function fakeLock(v) {
  let held = null;
  const calls = { asked: 0, freed: 0 };
  const change = () => document.dispatchEvent(new Event('pointerlockchange'));
  v.el.requestPointerLock = function () {
    calls.asked++;
    held = this;
    change();
    return Promise.resolve();
  };
  Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => held });
  document.exitPointerLock = () => {
    calls.freed++;
    if (held) {
      held = null;
      change();
    }
  };
  return {
    calls,
    browserFrees() {
      held = null;
      change();
    },
    undo() {
      delete v.el.requestPointerLock;
      delete document.pointerLockElement;
      delete document.exitPointerLock;
    },
  };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('surface: a click holds the mouse and moving it looks; a touch never holds it', async () => {
  const v = await onSurface();
  const lock = fakeLock(v);
  const r = v.el.getBoundingClientRect();
  const ptr = (type, more = {}) => v.el.dispatchEvent(new PointerEvent(type, { pointerId: 3, pointerType: 'mouse', bubbles: true, cancelable: true, clientX: r.left + r.width * 0.6, clientY: r.top + r.height * 0.5, ...more }));
  try {
    const touch = { pointerId: 4, pointerType: 'touch', clientX: r.left + r.width * 0.8 };
    ptr('pointerdown', touch);
    ptr('pointerup', touch);
    eq(lock.calls.asked, 0, 'a touch never holds the mouse');
    ptr('pointerdown', { buttons: 1 });
    ptr('pointerup');
    eq(lock.calls.asked, 1, 'a click asks for the mouse');
    eq(document.pointerLockElement, v.el, 'held by the view');
    const yaw = v.debug.walker.yaw;
    const pitch = v.debug.walker.pitch;
    ptr('pointermove', { movementX: 60, movementY: -20 });
    near(v.debug.walker.yaw, yaw - 0.3, 1e-6, 'moving right 60 px turns right, no button held');
    near(v.debug.walker.pitch, pitch + 0.1, 1e-6, 'moving up looks up');
    ptr('pointermove', { movementX: 5, movementY: 0 });
    ptr('pointermove', { movementX: 700, movementY: -500 });
    ptr('pointermove', { movementX: 5, movementY: 0 });
    near(v.debug.walker.yaw, yaw - 0.35, 1e-6, 'a wild jump from the browser is ignored');
    ptr('pointerdown', { buttons: 1 });
    ptr('pointerup');
    eq(lock.calls.asked, 1, 'a click while held asks nothing more');
    lock.browserFrees();
    ptr('pointermove', { movementX: 60, movementY: 0 });
    near(v.debug.walker.yaw, yaw - 0.35, 1e-6, 'once free, moving the mouse does not look');
  } finally {
    lock.undo();
    await shut(v);
  }
});

test('surface: Escape pauses and again resumes; nothing walks while paused', async () => {
  const v = await onSurface();
  const lock = fakeLock(v);
  const menu = v.el.querySelector('.term-pause');
  const r = v.el.getBoundingClientRect();
  const click = () => {
    const o = { pointerId: 3, pointerType: 'mouse', bubbles: true, cancelable: true, clientX: r.left + r.width * 0.6, clientY: r.top + r.height * 0.5 };
    v.el.dispatchEvent(new PointerEvent('pointerdown', { ...o, buttons: 1 }));
    v.el.dispatchEvent(new PointerEvent('pointerup', o));
  };
  try {
    eq(menu.hidden, true, 'no menu while walking');
    click();
    key(v.el, 'Escape');
    eq(document.pointerLockElement, null, 'lets the mouse go');
    eq(`${menu.hidden} ${v.debug.paused} ${v.debug.mode}`, 'false true surface', 'paused on the ground');
    eq(document.activeElement, menu.querySelector('.term-pause__resume'), 'resume has focus');
    ok(!/tomorrow|wheel|esc/i.test(menu.textContent), menu.textContent);
    hold(v, 'KeyW');
    const [sky, hour] = [v.debug.sky, v.debug.daylight];
    eq(walkFor(v, 400), 0, 'no walking while paused');
    await wait(1100);
    eq(`${v.debug.sky} ${v.debug.daylight}`, `${sky} ${hour}`, 'and the sky stands still');
    await wait(350);
    key(v.el, 'Escape');
    eq(`${menu.hidden} ${v.debug.paused}`, 'true false', 'Escape resumes');
    click();
    lock.browserFrees();
    eq(menu.hidden, false, 'the browser letting go pauses');
    key(v.el, 'Escape');
    eq(menu.hidden, false, 'the same Escape just after does not resume');
    menu.querySelector('.term-pause__resume').click();
    eq(menu.hidden, true, 'resume hides the menu');
    eq(document.pointerLockElement, v.el, 'and holds the mouse again');
  } finally {
    lock.undo();
    await shut(v);
  }
});

test('surface: the pause menu goes back to orbit or leaves; leaving fullscreen pauses', async () => {
  let full = null;
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => full });
  const v = await onSurface();
  const menu = v.el.querySelector('.term-pause');
  try {
    full = v.el;
    document.dispatchEvent(new Event('fullscreenchange'));
    full = null;
    document.dispatchEvent(new Event('fullscreenchange'));
    eq(await within(v.closed, 100), 'timeout', 'still open');
    eq(menu.hidden, false, 'paused instead');
    menu.querySelector('.term-pause__orbit').click();
    ok(await until(() => v.debug.mode === 'orbit'), v.debug.mode);
    eq(menu.hidden, true, 'menu gone in orbit');
    await v.debug.descend();
    key(v.el, 'Escape');
    key(v.el, 'Escape');
    menu.querySelector('.term-pause__leave').click();
    eq(await within(v.closed), null, 'leave closes');
  } finally {
    delete document.fullscreenElement;
    await shut(v);
  }
});

test('surface: a blur or closing the view lets the mouse go', async () => {
  const v = await onSurface();
  const lock = fakeLock(v);
  const r = v.el.getBoundingClientRect();
  const click = () => {
    const o = { pointerId: 3, pointerType: 'mouse', bubbles: true, cancelable: true, clientX: r.left + r.width * 0.6, clientY: r.top + r.height * 0.5 };
    v.el.dispatchEvent(new PointerEvent('pointerdown', { ...o, buttons: 1 }));
    v.el.dispatchEvent(new PointerEvent('pointerup', o));
  };
  try {
    click();
    window.dispatchEvent(new Event('blur'));
    eq(document.pointerLockElement, null, 'a blur lets go');
    eq(v.debug.paused, true, 'and pauses');
    click();
    eq(v.debug.paused, false, 'a click on the view resumes');
    eq(document.pointerLockElement, v.el, 'and holds again');
    v.close();
    eq(document.pointerLockElement, null, 'closing lets go');
  } finally {
    lock.undo();
    await shut(v);
  }
});

// what the sky circles read for a weather
const degrees = (t) => `${Math.round(t) < 0 ? '−' : ''}${Math.abs(Math.round(t))}°`;
const reads = (out, w) => out.textContent.includes(degrees(w.temp)) && out.textContent.includes(`${Math.round(w.wind)}m/s`);
const SKY = '.term-hud__sky';

test('surface: the readout shows the weather from the clock, only on the ground', async () => {
  const v = await onSurface();
  const out = v.el.querySelector(SKY);
  try {
    v.debug.advance(16);
    const hud = out.closest('.term-hud');
    eq(hud.hidden, false);
    eq(hud.getAttribute('aria-hidden'), 'true');
    ok(reads(out, weatherAt(1234, seedOf('Epitaph'))), out.textContent);
    for (const o of v.el.querySelectorAll('.term-o')) {
      const c = overWhite(getComputedStyle(o));
      ok(c >= 4.5, `${o.dataset.of} contrast ${c.toFixed(2)}`);
      const [r, g, b] = rgba(getComputedStyle(o).color);
      ok(r > 200 && b >= r && b - r < 30 && getComputedStyle(o).getPropertyValue('--wire').trim(), `${o.dataset.of} is snowy like the wheel: ${[r, g, b]}`);
    }
    eq(v.debug.weather.name, weatherAt(1234, seedOf('Epitaph')).name);
    upToOrbit(v);
    ok(await until(() => v.debug.mode === 'orbit'), v.debug.mode);
    eq(hud.hidden, true, 'gone in orbit');
  } finally {
    await shut(v);
  }
});

test('surface: the title fades 4 s after landing, or at the first step', async () => {
  const v = await onSurface();
  const title = v.el.querySelector('.term-game__place');
  try {
    eq(getComputedStyle(title).opacity, '1');
    v.debug.advance(3000);
    ok(+title.style.opacity > 0.99, `at 3 s ${title.style.opacity}`);
    v.debug.advance(2000);
    eq(+title.style.opacity, 0, 'gone by 5 s');
  } finally {
    await shut(v);
  }
  const w = await onSurface();
  const t2 = w.el.querySelector('.term-game__place');
  try {
    hold(w, 'KeyW');
    w.debug.advance(1500);
    eq(+t2.style.opacity, 0, 'gone soon after the first step');
  } finally {
    await shut(w);
  }
});

test('surface: reduced motion still walks, without the head bob', async () => {
  const v = await onSurface({ reduced: true });
  try {
    hold(v, 'KeyW');
    let bob = 0;
    for (let i = 0; i < 60; i++) {
      v.debug.advance(16);
      bob = Math.max(bob, Math.abs(v.debug.walker.bob));
    }
    hold(v, 'KeyW', false);
    ok(v.debug.walker.pos[2] < -0.8, `walked to z ${v.debug.walker.pos[2].toFixed(2)}`);
    eq(bob, 0, 'no bob');
  } finally {
    await shut(v);
  }
});

test('surface: resizing while walking keeps your place', async () => {
  const v = await onSurface();
  try {
    hold(v, 'KeyW');
    v.debug.advance(500);
    const p = [...v.debug.walker.pos];
    const yaw = v.debug.walker.yaw;
    v.debug.resize(200, 320);
    eq(`${v.debug.walker.pos[0]},${v.debug.walker.pos[2]}`, `${p[0]},${p[2]}`, 'same place');
    eq(v.debug.walker.yaw, yaw, 'same heading');
    const s = v.debug.screen();
    eq(`${s.w}×${s.h}`, '200×320');
    ok(meanLum(s) > 40, `not black: ${meanLum(s)}`);
    ok(walkFor(v, 200) > 0.2, 'still walking');
  } finally {
    await shut(v);
  }
});

test('surface: the link dropping keeps you walking there; back in orbit the pin says offline', async () => {
  let name = 'Epitaph';
  const v = await onSurface({ where: () => name });
  const out = v.el.querySelector(SKY);
  try {
    hold(v, 'KeyW');
    v.debug.advance(300);
    name = null;
    ok(walkFor(v, 300) > 0.3, 'still walking');
    eq(v.debug.mode, 'surface');
    ok(reads(out, weatherAt(1234, seedOf('Epitaph'))), 'the readout keeps going');
    hold(v, 'KeyW', false);
    upToOrbit(v);
    ok(await until(() => v.debug.mode === 'orbit'), v.debug.mode);
    ok(await until(() => !v.debug.button.hidden && v.debug.button.textContent === 'OFFLINE · NOWHERE TO LAND'), v.debug.button.textContent);
  } finally {
    await shut(v);
  }
});

test('surface: the readout clears the buttons and the connection line', async () => {
  const v = await onSurface();
  const label = mountLinkLabel(v.el, { subscribe: (f) => (f({ status: 'connected', server: { name: 'Epitaph' } }), () => {}) });
  try {
    v.debug.advance(16);
    const out = v.el.querySelector(SKY).getBoundingClientRect();
    ok(out.width > 0, 'readout shown');
    for (const sel of ['.term-game__tag', '.term-game__mix', '.term-game__close', '.term-game__link']) {
      const e = v.el.querySelector(sel);
      if (!e || e.hidden || !e.textContent.trim()) continue;
      const r = e.getBoundingClientRect();
      const apart = out.bottom <= r.top || out.top >= r.bottom || out.right <= r.left || out.left >= r.right;
      ok(apart, `readout ${Math.round(out.top)}–${Math.round(out.bottom)} overlaps ${sel} ${Math.round(r.top)}–${Math.round(r.bottom)}`);
    }
  } finally {
    label.dispose();
    await shut(v);
  }
});

test('surface: the connection line stays readable over snow, and goes back to bare text in orbit', async () => {
  const v = await onSurface();
  const label = mountLinkLabel(v.el, { subscribe: (f) => (f({ status: 'connected', server: { name: 'Epitaph' } }), () => {}) });
  try {
    v.debug.advance(16);
    const c = overWhite(getComputedStyle(label.el));
    ok(c >= 4.5, `contrast over white ${c.toFixed(2)}`);
    upToOrbit(v);
    ok(await until(() => v.debug.mode === 'orbit'), v.debug.mode);
    eq(rgba(getComputedStyle(label.el).backgroundColor)[3] ?? 1, 0, 'no backing over space');
  } finally {
    label.dispose();
    await shut(v);
  }
});

// 2026-12-17 01:46:40 UTC, a fixed moment for the title card's clock
const CARD_AT = 1797472000;

test('descend: the title card is COPPER 9, the year and the Galactic Standard Time, big and bold', async () => {
  let at = CARD_AT;
  const { v } = await below({ weatherClock: () => at });
  try {
    await v.debug.descend();
    v.debug.descendAt(DESCENT.end);
    eq(v.debug.mode, 'surface');
    const card = v.el.querySelector('.term-game__place');
    const lines = [...card.children].map((e) => [e.className, e.textContent]);
    eq(JSON.stringify(lines), JSON.stringify([['term-game__planet', 'COPPER 9'], ['term-game__year', '3050'], ['term-game__gst', gst(new Date(CARD_AT * 1000))]]), 'only these three lines');
    const px = (e) => parseFloat(getComputedStyle(e).fontSize);
    const [planet, year, time] = card.children;
    for (const e of card.children) {
      const s = getComputedStyle(e);
      ok(+s.fontWeight >= 700, `${e.className} bold: ${s.fontWeight}`);
      const c = overWhite({ color: s.color, backgroundColor: getComputedStyle(card).backgroundColor });
      ok(c >= 4.5, `${e.className} contrast over white ${c.toFixed(2)}`);
      ok(e.scrollWidth <= e.clientWidth + 1, `${e.className} not cut off`);
    }
    ok(px(planet) >= 40, `COPPER 9 is big: ${px(planet)} px`);
    ok(px(planet) >= 2 * px(year) && px(year) > px(time) * 1.2, `sizes step down: ${px(planet)} / ${px(year)} / ${px(time)}`);
    const r = card.getBoundingClientRect();
    const f = v.el.getBoundingClientRect();
    ok(r.left >= f.left - 0.5 && r.right <= f.right + 0.5, `card inside the view: ${r.left}–${r.right} in ${f.left}–${f.right}`);
    at += 7;
    v.debug.advance(16);
    eq(time.textContent, gst(new Date(at * 1000)), 'the clock ticks while the card shows');
  } finally {
    await shut(v);
  }
});

test('descend: on a 375 px phone the title card still fits, nothing cut off', async () => {
  const { v } = await below({ weatherClock: () => CARD_AT });
  try {
    await v.debug.descend();
    v.debug.descendAt(DESCENT.end);
    v.el.style.width = '375px';
    const card = v.el.querySelector('.term-game__place');
    for (const e of card.children) ok(e.scrollWidth <= e.clientWidth + 1, `${e.className} not cut off: ${e.scrollWidth} in ${e.clientWidth}`);
    ok(parseFloat(getComputedStyle(card.children[0]).fontSize) >= 32, `COPPER 9 still big: ${getComputedStyle(card.children[0]).fontSize}`);
    ok(card.getBoundingClientRect().right <= v.el.getBoundingClientRect().right + 0.5, 'card inside the phone view');
  } finally {
    v.el.style.width = '';
    await shut(v);
  }
});

test('descend: the surface is the mountain valley, and lands on the flat snow when the land fails to load', async () => {
  const [a, b, c, w] = await Promise.all([import('../../src/world/town.js'), import('../../src/world/clouds.js'), import('../../src/world/land.js'), import('../../src/world/walk.js')]);
  const valley = await c.loadLand('/Assets/World/land/');
  const built = [];
  const world = (land) => ({
    planTown: a.planTown,
    createClouds: b.createClouds,
    get land() {
      return land();
    },
    createTown(T, r, o) {
      built.push(o.land ?? null);
      return a.createTown(T, r, { ...o, kit: null });
    },
  });
  for (const [name, load, want] of [
    ['the valley', () => Promise.resolve(valley), valley],
    ['no land', () => Promise.reject(new Error('no land')), null],
  ]) {
    const v = await onSurface({ world: world(load), reduced: true });
    try {
      eq(v.debug.mode, 'surface', name);
      ok(built.at(-1) === want, `${name}: the town is built ${want ? 'on the land' : 'on the flat snow'}`);
      hold(v, 'KeyW');
      hold(v, 'ShiftLeft');
      v.debug.advance(8000);
      hold(v, 'KeyW', false);
      hold(v, 'ShiftLeft', false);
      const p = v.debug.walker.pos;
      ok(p[2] < -25, `${name}: ran north to z ${p[2].toFixed(1)}`);
      ok(Math.abs(valley.height(p[0], p[2]) - w.groundHeight(p[0], p[2])) > 0.2, 'the land and the flat snow differ here');
      const ground = want ? valley.height(p[0], p[2]) : w.groundHeight(p[0], p[2]);
      near(p[1] - ground, w.WALK.eye, 0.02, `${name}: the eye over the ground`);
    } finally {
      await shut(v);
    }
  }
});

test('descend: in the valley the walker bumps into the town\'s tree trunks', async () => {
  const [a, b, c, w] = await Promise.all([import('../../src/world/town.js'), import('../../src/world/clouds.js'), import('../../src/world/land.js'), import('../../src/world/walk.js')]);
  const valley = await c.loadLand('/Assets/World/land/');
  const [sx, sz] = [0, 0];
  const trunk = { i: 0, x: sx - 0.1, z: sz - 4, r: 0.4 };
  let asked = 0;
  const trunks = { count: 1, near: (x, z, r) => (asked++, Math.hypot(trunk.x - x, trunk.z - z) <= r ? [trunk] : []) };
  const world = {
    planTown: a.planTown,
    createClouds: b.createClouds,
    land: Promise.resolve(valley),
    createTown(T, r, o) {
      const town = a.createTown(T, r, { ...o, kit: null });
      return new Proxy(town, { get: (t, k) => (k === 'trunks' ? trunks : t[k]) });
    },
  };
  const v = await onSurface({ world, reduced: true });
  try {
    hold(v, 'KeyW');
    for (let i = 0; i < 60; i++) {
      v.debug.advance(100);
      const p = v.debug.walker.pos;
      ok(Math.hypot(p[0] - trunk.x, p[2] - trunk.z) >= trunk.r + w.WALK.radius - 1e-6, `in the trunk at ${p[0].toFixed(2)}, ${p[2].toFixed(2)}`);
    }
    hold(v, 'KeyW', false);
    ok(asked > 0, 'the walker asked for the trunks near it');
  } finally {
    await shut(v);
  }
});

test("surface: ' opens the dev panel; its presets and time slider steer the sky", async () => {
  const v = await onSurface();
  try {
    const dev = () => v.el.querySelector('.term-dev');
    const readout = () => v.el.querySelector(SKY).textContent;
    ok(dev()?.hidden, 'shut at first');
    const live = readout();
    near(v.debug.time, dayTime(1234), 1e-9);
    key(v.el, "'");
    ok(!dev().hidden && !v.debug.paused, 'open, and not paused');
    dev().querySelector('[data-weather="whiteout"]').click();
    v.debug.advance(16);
    ok(readout().startsWith('−47°'), `whiteout: ${readout()}`);
    const slider = dev().querySelector('input[type="range"]');
    slider.value = '360';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    near(v.debug.time, 0.25, 1e-9);
    ok(dev().textContent.includes('06:00'), 'the clock shows 06:00');
    dev().querySelector('[data-fast]').click();
    v.debug.advance(1000);
    ok(v.debug.time > 0.25 + 0.01, `fast runs the day: ${v.debug.time}`);
    dev().querySelector('[data-weather="live"]').click();
    dev().querySelector('[data-time="live"]').click();
    v.debug.advance(16);
    near(v.debug.time, dayTime(1234), 1e-9);
    eq(readout(), live);
    key(v.el, 'Escape');
    ok(dev().hidden && !v.debug.paused, 'Escape shuts it first');
    key(v.el, "'");
    key(v.el, "'");
    ok(dev().hidden, "' again shuts it");
  } finally {
    await shut(v);
  }
});

test("surface: the dev panel's sky row sets the electromagnetic weather", async () => {
  const v = await onSurface();
  try {
    key(v.el, "'");
    const dev = v.el.querySelector('.term-dev');
    const pick = (name) => dev.querySelector(`[data-em="${name}"]`).click();
    eq(JSON.stringify(v.debug.em), JSON.stringify(emAt(1234)));
    dev.querySelector('[data-weather="overcast"]').click();
    v.debug.advance(16);
    const under = { ...v.debug.weather };
    pick('storm');
    eq(v.debug.em.aurora, 1);
    v.debug.advance(16);
    ok(v.debug.weather.cloud < 0.5 * under.cloud, `a magnetic storm clears the sky: ${v.debug.weather.cloud} of ${under.cloud}`);
    pick('quiet');
    eq(v.debug.em.aurora + v.debug.em.flash, 0);
    pick('aurora');
    eq(v.debug.em.aurora, 0.75);
    pick('live');
    eq(JSON.stringify(v.debug.em), JSON.stringify(emAt(1234)));
  } finally {
    await shut(v);
  }
});

test('surface: by the last lorry before the Stacks their song plays once, and O in Tab tells whose it is', async () => {
  const kept = {};
  const store = { getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) };
  const ctx = new OfflineAudioContext(2, 44100, 44100);
  ctx.createMediaElementSource = () => ctx.createGain();
  const songs = { load: (src) => src, makeAudio: () => Object.assign(new EventTarget(), { currentTime: 0, duration: 100, play: () => Promise.resolve(), pause() {}, removeAttribute() {}, load() {} }) };
  const v = await onSurface({ world: await valleyWorld(), store, who: () => 'tester', audio: () => ({ AC: ctx, out: ctx.destination, music: ctx.destination, songs }) });
  const note = v.el.querySelector('.term-song');
  try {
    ok(await until(() => v.debug.score?.voices.length === 1), 'the ambience plays');
    v.debug.stand(105, -441, 0);
    v.debug.advance(50);
    ok(await until(() => v.debug.score.now, 15000), 'the song starts');
    eq(v.debug.score.now.name, 'Dapper Cadaver');
    eq(JSON.parse(kept['vc-copper9-days']).tester.heard.join(), 'stacks');
    key(v.el, 'o', { code: 'KeyO' });
    ok(note.hidden && !note.classList.contains('is-open'), 'nothing without Tab');
    key(v.el, 'Tab', { code: 'Tab' });
    v.debug.advance(50);
    ok(!note.hidden && !note.classList.contains('is-open'), 'a note');
    const [a, b] = [note.getBoundingClientRect(), v.el.getBoundingClientRect()];
    ok(a.width < 50 && b.right - a.right < 40 && a.top - b.top < 40, `small, in the corner: ${a.width}, ${(b.right - a.right).toFixed(0)}, ${(a.top - b.top).toFixed(0)}`);
    key(v.el, 'o', { code: 'KeyO' });
    ok(note.classList.contains('is-open') && /Dapper Cadaver.*Valve Studio Orchestra/.test(note.textContent), note.textContent);
    key(v.el, 'Tab', { code: 'Tab' });
    v.debug.advance(50);
    ok(note.hidden, 'shut with Tab');
  } finally {
    await shut(v);
  }
});

test('surface: the lift of the apartment house takes you up, and its doors and bell sound without a fault', async () => {
  const { HIGH, LIFT } = await import('../../src/world/highplan.js');
  const { SITES, siteToWorld } = await import('../../src/world/sites.js');
  const v = await onSurface({ world: await valleyWorld() });
  const faults = [];
  const note = (e) => (e.preventDefault(), faults.push(e.message));
  addEventListener('error', note);
  try {
    const s = SITES.find((q) => q.id === HIGH.site);
    const [x, z] = siteToWorld(s, HIGH.x, HIGH.z);
    const yaw = s.yaw + HIGH.turn;
    const [a, b] = [LIFT.x, LIFT.z + 0.1];
    v.debug.stand(x + a * Math.cos(yaw) + b * Math.sin(yaw), z - a * Math.sin(yaw) + b * Math.cos(yaw), yaw - Math.PI / 2);
    v.debug.advance(300);
    const foot = v.debug.walker.pos[1];
    key(v.el, 'e', { code: 'KeyE' });
    v.debug.advance(30000);
    ok(v.debug.walker.pos[1] - foot > 2, `up ${(v.debug.walker.pos[1] - foot).toFixed(1)} m`);
    eq(faults.join(), '');
  } finally {
    removeEventListener('error', note);
    await shut(v);
  }
});

test('surface: a while after landing the day and its weather cross the view', async () => {
  const v = await onSurface({ weatherClock: () => 1440 * 40 + 700 });
  try {
    v.debug.advance(3000);
    const line = v.el.querySelector('.term-arrive');
    ok(!/day/i.test(line.textContent), 'not over the title');
    for (let i = 0; i < 4; i++) v.debug.advance(1000);
    ok(/^Day \d+\. .*(sky|skies|cloud)/i.test(line.textContent) && line.classList.contains('is-on'), line.textContent);
  } finally {
    await shut(v);
  }
});

test('surface: M opens the gold map and shuts it; Escape shuts it without pausing', async () => {
  const [a, b, c] = await Promise.all([import('../../src/world/town.js'), import('../../src/world/clouds.js'), import('../../src/world/land.js')]);
  const land = c.loadLand('/Assets/World/land/');
  const v = await onSurface({ reduced: true, world: { planTown: a.planTown, createClouds: b.createClouds, land, createTown: (T, r, o) => a.createTown(T, r, { ...o, kit: null }) } });
  try {
    const map = () => v.el.querySelector('.term-gold');
    const press = (k) => (key(v.el, k, { code: k === 'm' ? 'KeyM' : k }), v.debug.advance(32));
    ok(map()?.hidden, 'shut at first');
    press('m');
    ok(!map().hidden && !v.debug.paused, 'open, and not paused');
    ok(!map().querySelector('[data-id="you"]').hidden, 'you are on it');
    press('Escape');
    ok(map().hidden && !v.debug.paused, 'Escape shuts it first');
    press('m');
    press('m');
    ok(map().hidden, 'M again shuts it');
    press('m');
    press("'");
    ok(map().hidden && !v.el.querySelector('.term-dev').hidden, 'the dev panel takes its place');
    press('Escape');
    press('m');
    document.dispatchEvent(new Event('pointerlockchange'));
    press('Escape');
    ok(map().hidden && !v.debug.paused, 'one press that frees the mouse only shuts the map');
    await new Promise((go) => setTimeout(go, 350));
    press('Escape');
    ok(v.debug.paused, 'the next pauses');
    press('m');
    ok(!map().hidden && !v.debug.paused, 'M carries on with the map open');
  } finally {
    await shut(v);
  }
});

test('surface: the cold shows, and freezing you wake by a real fire', async () => {
  const [a, b, c] = await Promise.all([import('../../src/world/town.js'), import('../../src/world/clouds.js'), import('../../src/world/land.js')]);
  const land = c.loadLand('/Assets/World/land/');
  const v = await onSurface({ world: { planTown: a.planTown, createClouds: b.createClouds, land, createTown: (T, r, o) => a.createTown(T, r, { ...o, kit: null }) } });
  const { keep } = v.debug;
  try {
    ok(/E picks up sticks/.test(live(v)), live(v));
    v.debug.advance(500);
    const [warm, use] = ['.term-hud', '.term-use'].map((q) => v.el.querySelector(q));
    eq(warm.querySelector('[data-of="warmth"]').dataset.state, 'warm');
    // see-through, so a solid dark edge round its letters is what reads over snow
    const edge = getComputedStyle(use).textShadow.match(/rgb\((\d+), (\d+), (\d+)\)/g) ?? [];
    ok(edge.length >= 2 && edge.every((q) => q.match(/\d+/g).every((n) => +n < 50)), `readable: ${edge}`);
    keep.heat = 0.0001;
    const p0 = v.debug.walker.pos;
    hold(v, 'KeyW');
    v.debug.advance(4200);
    const boot = v.el.querySelector('.term-wake');
    ok(!boot.hidden && /第1日|day 1/.test(v.debug.waking) && /°C|℃/.test(v.debug.waking), `starting up: ${v.debug.waking}`);
    v.debug.advance(3300);
    hold(v, 'KeyW', false);
    ok(boot.hidden, 'and done');
    const p1 = v.debug.walker.pos;
    ok(Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) > 20, `woke at ${p1.map((q) => q.toFixed(0))}`);
    ok(keep.lit().some((f) => Math.hypot(f.x - p1[0], f.z - p1[2]) < 9), 'by a fire');
    ok(keep.heat > 0.3, `${keep.heat}`);
    ok(hold(v, 'KeyF').defaultPrevented, 'F is taken');
    ok(/3 sticks/.test(live(v)), live(v));
    const h = keep.heat;
    key(v.el, 'Escape');
    v.debug.advance(3000);
    eq(keep.heat, h, 'paused, nothing cools');
    ok(!/e use|f fire/.test(v.el.querySelector('.term-pause').textContent), 'no tips on the menu');
    v.el.querySelector('.term-pause__orbit').click();
    ok(warm.hidden && use.hidden, 'gone in orbit');
  } finally {
    await shut(v);
  }
});

test('surface: holding the right mouse button looks closer, and turning slows with it', async () => {
  const v = await onSurface();
  const mouse = (type, more = {}) => v.el.dispatchEvent(new MouseEvent(type, { button: 2, bubbles: true, cancelable: true, ...more }));
  const turned = () => {
    const y = v.debug.walker.yaw;
    drag(v, 50);
    return Math.abs(v.debug.walker.yaw - y);
  };
  const drag = (view, dx) => {
    const p = (type, x) => view.el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'pen', clientX: x, clientY: 200, bubbles: true }));
    p('pointerdown', 500);
    p('pointermove', 500 + dx);
    p('pointerup', 500 + dx);
  };
  try {
    v.debug.advance(16);
    eq(v.debug.zoomed, 0);
    const wide = turned();
    mouse('mousedown');
    v.debug.advance(800);
    ok(v.debug.zoomed > 0.98, `${v.debug.zoomed}`);
    ok(turned() < 0.5 * wide, 'slower');
    ok(!mouse('contextmenu'), 'no browser menu');
    mouse('mouseup');
    v.debug.advance(800);
    ok(v.debug.zoomed < 0.02, `${v.debug.zoomed}`);
    mouse('mousedown');
    v.debug.advance(400);
    key(v.el, 'Escape');
    key(v.el, 'Escape');
    v.debug.advance(800);
    ok(v.debug.zoomed < 0.02, 'pausing lets go');
  } finally {
    await shut(v);
  }
});

test('surface: running tires you, and the reticle grows by something to use', async () => {
  const v = await onSurface();
  try {
    hold(v, 'ShiftLeft');
    hold(v, 'KeyW');
    v.debug.advance(3000);
    ok(v.debug.stamina < 0.95 && v.debug.walker.speed > 2, `${v.debug.stamina}`);
    for (let i = 0; i < 10 && v.debug.stamina > 0; i++) v.debug.advance(3000);
    v.debug.advance(500);
    ok(v.debug.walker.speed < 2, `spent, you walk: ${v.debug.walker.speed}`);
    const dot = v.el.querySelector('.term-dot');
    ok(dot && !dot.closest('[hidden]'), 'reticle');
    const [r, view] = [dot.getBoundingClientRect(), v.el.getBoundingClientRect()];
    ok(Math.abs(r.x + r.width / 2 - view.x - view.width / 2) < 1 && Math.abs(r.y + r.height / 2 - view.y - view.height / 2) < 1 && r.width <= 14, 'small, in the middle');
  } finally {
    await shut(v);
  }
});

test('surface: the debug panel takes you to any place', async () => {
  const w = await import('../../src/world/town.js');
  const [b, c] = await Promise.all([import('../../src/world/clouds.js'), import('../../src/world/land.js')]);
  const land = c.loadLand('/Assets/World/land/');
  const v = await onSurface({ world: { planTown: w.planTown, createClouds: b.createClouds, land, createTown: (T, r, o) => w.createTown(T, r, { ...o, kit: null }) } });
  try {
    key(v.el, "'");
    const go = [...v.el.querySelectorAll('[data-go]')];
    ok(go.length > 12, `${go.length} places`);
    go.find((q) => q.dataset.go === 'chapel').click();
    v.debug.advance(50);
    const p = v.debug.walker.pos;
    ok(Math.hypot(p[0] - 150, p[2] + 330) < 45, `${p}`);
  } finally {
    await shut(v);
  }
});

test('surface: a place says its name only when the landing title has gone', async () => {
  const v = await onSurface({ world: await valleyWorld() });
  try {
    const [line, title] = ['.term-arrive', '.term-game__place'].map((q) => v.el.querySelector(q));
    key(v.el, "'");
    [...v.el.querySelectorAll('[data-go]')].find((q) => q.dataset.go === 'chapel').click();
    let [over, seen] = [0, 0];
    for (let i = 0; i < 80; i++) {
      v.debug.advance(100);
      if (!/chapel/i.test(line.textContent) || !line.classList.contains('is-on')) continue;
      seen++;
      if (+title.style.opacity > 0.3) over++;
    }
    ok(seen > 25, `its name stood for ${seen} tenths`);
    eq(over, 0, 'tenths under the title');
  } finally {
    await shut(v);
  }
});

test('surface: a place is named in Japanese the first time only, then in English', async () => {
  const kept = {};
  const store = { getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) };
  const v = await onSurface({ world: await valleyWorld(), store, who: () => 'ann', tongue: null });
  try {
    const line = v.el.querySelector('.term-arrive');
    ok([...v.el.querySelectorAll('.term-bearing text')].some((t) => t.textContent === '北'), 'the compass too');
    key(v.el, 'Escape');
    ok(/再開/.test(v.el.querySelector('.term-pause').textContent), v.el.querySelector('.term-pause').textContent);
    v.el.querySelector('.term-pause__words').click();
    ok(/japanese/.test(kept['vc-copper9-words']), 'the choice is kept');
    v.el.querySelector('.term-pause__words').click();
    v.el.querySelector('.term-pause__resume').click();
    key(v.el, "'");
    // goes there, and tells the line's words and its Japanese
    const go = (id, name) => {
      [...v.el.querySelectorAll('[data-go]')].find((q) => q.dataset.go === id).click();
      for (let i = 0; i < 150; i++) {
        v.debug.advance(100);
        if (name.test(line.textContent) && line.classList.contains('is-on')) return v.debug.named;
      }
      return 'never named';
    };
    v.debug.advance(8000);
    eq(go('chapel', /chapel/i), '嶺雪寺');
    eq(go('stacks', /stacks/i), '塔ヶ原');
    eq(go('chapel', /chapel/i), '', 'the second time');
    ok(/chapel/i.test(kept['vc-copper9-days']), 'kept for the next visit');
  } finally {
    await shut(v);
  }
});

// the valley without its asset pack
async function valleyWorld() {
  const [a, b, c] = await Promise.all([import('../../src/world/town.js'), import('../../src/world/clouds.js'), import('../../src/world/land.js')]);
  const land = await c.loadLand('/Assets/World/land/');
  return { planTown: a.planTown, createClouds: b.createClouds, land, createTown: (T, r, o) => a.createTown(T, r, { ...o, kit: null }) };
}

test('surface: the pod comes down once and stays; after that you wake where you last stood, each player their own', async () => {
  const kept = {};
  const store = { getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) };
  const world = await valleyWorld();
  const as = (who) => onSurface({ reduced: true, world, store, who: () => who });
  const far = (p, x, z) => Math.hypot(p[0] - x, p[2] - z);
  const a = await as('ann');
  const pod = a.debug.pod;
  ok(!a.debug.again && Math.hypot(pod.x, pod.z) < 30, 'the first time she falls by the crater');
  a.debug.stand(-70, 178, 1);
  a.debug.advance(32);
  await shut(a);
  const b = await as('ann');
  const [p, was] = [b.debug.walker.pos, b.debug.pod];
  ok(b.debug.again && far(p, -70, 178) < 1.5, `ann wakes at ${p.map((q) => q.toFixed(1))}`);
  ok(Math.hypot(was.x - pod.x, was.z - pod.z) < 0.1, 'the pod is where it hit');
  await shut(b);
  const c = await as('bob');
  ok(!c.debug.again && far(c.debug.walker.pos, 0, 0) < 30, 'bob falls for himself');
  await shut(c);
});

test('surface: in the pod E lights the gold map, and E or Escape puts it out', async () => {
  const v = await onSurface({ reduced: true, world: await valleyWorld() });
  try {
    const gold = () => v.el.querySelector('.term-gold');
    v.debug.advance(32);
    key(v.el, 'e', { code: 'KeyE' });
    ok(gold().hidden, 'not from outside');
    const p = v.debug.pod;
    v.debug.stand(p.x, p.z, p.yaw - 1.2);
    v.debug.advance(32);
    ok(/map/i.test(v.el.querySelector('.term-use').textContent) && !v.el.querySelector('.term-use').hidden, v.el.querySelector('.term-use').textContent);
    key(v.el, 'e', { code: 'KeyE' });
    ok(!gold().hidden, 'lit');
    v.debug.descendAt(20);
    const s = v.debug.screen();
    let [n, r, b] = [0, 0, 0];
    for (let i = 0; i < s.data.length; i += 4) if (s.data[i] > 60) (n++, (r += s.data[i]), (b += s.data[i + 2]));
    ok(n > 0.02 * s.w * s.h && b >= 0.9 * r && b < 1.6 * r, `snowy lines: ${n} px, red ${(r / n).toFixed(0)} blue ${(b / n).toFixed(0)}`);
    ok(gold().querySelectorAll('.term-gold__name').length >= 8, 'the places are named');
    hold(v, 'KeyW');
    const at = [...v.debug.walker.pos];
    v.debug.advance(500);
    near(v.debug.walker.pos[2], at[2], 1e-6, 'you stand still while reading');
    hold(v, 'KeyW', false);
    key(v.el, 'Escape');
    ok(gold().hidden && !v.debug.paused, 'Escape only puts it out');
  } finally {
    await shut(v);
  }
});

test('surface: the meteor shower comes on its night, clears the sky, and is kept as seen', async () => {
  const kept = {};
  const store = { getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) };
  let clock = 1440 * 7000 + 0.87 * 1440;
  kept['vc-copper9-days'] = JSON.stringify({ ann: { first: 7000, shower: clock + 6 } });
  const v = await onSurface({ reduced: true, world: await valleyWorld(), store, who: () => 'ann', weatherClock: () => clock });
  let told = '';
  const go = (s, by = 1) => { for (let i = 0; i < s; i += by) ((clock += by), v.debug.advance(1000 * by), (told += v.el.querySelector('.term-arrive').textContent + live(v))); };
  const own = () => JSON.parse(kept['vc-copper9-days']).ann.shower;
  try {
    v.debug.stand(20, 40, 0);
    eq(v.debug.shower, null, 'not yet');
    go(20);
    ok(v.debug.shower > 8, `${v.debug.shower} s in`);
    ok(/meteor/i.test(told), 'told');
    ok(v.debug.weather.fog < 0.25 && v.debug.weather.cloud < 0.3, JSON.stringify(v.debug.weather));
    go(124, 4);
    eq(v.debug.shower, null, 'over');
    eq(own(), 0, 'never again');
  } finally {
    await shut(v);
  }
});

test('surface: the mixer opens from the pause menu, and you are still paused when it shuts', async () => {
  const calls = [];
  let open = false;
  const v = await onSurface({ openMixer: (b) => (calls.push(b.className), (open = true)), mixerOpen: () => open });
  try {
    key(v.el, 'Escape');
    const mix = v.el.querySelector('.term-pause__mixer');
    eq(mix.getAttribute('aria-haspopup'), 'dialog');
    mix.click();
    eq(calls.join(), 'term-pause__mixer mono');
    key(v.el, 'Escape');
    key(v.el, 'Tab');
    ok(v.debug.paused && v.el.querySelector('.term-wheel').hidden, 'keys are the mixer’s');
    open = false;
    ok(v.debug.paused, 'still paused');
  } finally {
    await shut(v);
  }
});

test('surface: Tab opens the wheel, the view stays put, and the lamp lights the ground', async () => {
  const v = await onSurface({ world: await valleyWorld() });
  const glide = (y) => {
    const r = v.el.getBoundingClientRect();
    v.el.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, pointerType: 'mouse', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 + y, bubbles: true }));
  };
  const ground = () => {
    const { data, w, h } = v.debug.screen();
    let [n, k] = [0, 0];
    for (let y = Math.floor(0.62 * h); y < 0.8 * h; y++) for (let x = Math.floor(0.3 * w); x < 0.5 * w; x++, k++) n += data[4 * (y * w + x)] + data[4 * (y * w + x) + 1] + data[4 * (y * w + x) + 2];
    return n / k / 3;
  };
  try {
    key(v.el, "'");
    const slider = v.el.querySelector('.term-dev__slider');
    slider.value = '60';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    key(v.el, "'");
    v.debug.stand(-60, 185, 200 / 57.3);
    v.debug.advance(200);
    const dark = ground();
    const { yaw, pitch } = v.debug.walker;
    const wheel = v.el.querySelector('.term-wheel');
    key(v.el, '1', { code: 'Digit1' });
    ok(wheel.hidden, '1 does nothing now');
    key(v.el, 'Tab', { code: 'Tab' });
    ok(!wheel.hidden, 'open');
    key(v.el, 'Tab', { code: 'Tab', shiftKey: true });
    ok(wheel.hidden, 'shut, running or not');
    key(v.el, 'Tab', { code: 'Tab' });
    const snowy = () => {
      const { data, w, h } = v.debug.screen();
      let [n, k] = [0, 0];
      for (let y = Math.floor(0.24 * h); y < 0.76 * h; y += 2) for (let x = Math.floor(0.5 * w - 0.26 * h); x < 0.5 * w + 0.26 * h; x += 2, k++) if (data[4 * (y * w + x)] > 110 && data[4 * (y * w + x) + 2] > 0.95 * data[4 * (y * w + x)] && data[4 * (y * w + x) + 2] < 1.4 * data[4 * (y * w + x)]) n++;
      return n / k;
    };
    const plain = snowy();
    v.debug.advance(1200);
    ok(plain < 0.01 && snowy() > 0.02, `the wheel in white wire: ${plain.toFixed(3)}, ${snowy().toFixed(3)}`);
    const press = () => ['pointerdown', 'pointerup'].forEach((q) => v.el.dispatchEvent(new PointerEvent(q, { pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true })));
    glide(-120);
    ok(!/lamp/i.test(wheel.textContent), 'gliding opens nothing');
    press();
    ok(/lamp/i.test(wheel.textContent), wheel.textContent);
    glide(-80);
    press();
    ok(wheel.hidden && v.debug.walker.yaw === yaw && v.debug.walker.pitch === pitch, 'shut, and you still look the same way');
    v.debug.advance(2500);
    eq(v.debug.held.now.item, 'lamp');
    ok(ground() > dark + 6, `${dark.toFixed(1)} to ${ground().toFixed(1)}`);
    v.debug.held.click();
    v.debug.advance(1200);
    ok(ground() < dark + 4, `off: ${ground().toFixed(1)}`);
    key(v.el, 'h', { code: 'KeyH' });
    v.debug.advance(1200);
    eq(v.debug.held.now.item, null, 'H puts it away');
    // nine o'clock is the map, and the wrist stays up as it grows
    key(v.el, 'Tab', { code: 'Tab' });
    v.debug.advance(1000);
    key(v.el, 'ArrowLeft', { code: 'ArrowLeft' });
    key(v.el, 'Enter', { code: 'Enter' });
    ok(wheel.hidden, 'taken');
    v.debug.advance(300);
    ok(v.el.querySelector('.term-gold').hidden && v.debug.wrist.up === 1 && v.debug.wrist.grow > 0, 'growing from the same wrist');
    v.debug.advance(1500);
    ok(!v.el.querySelector('.term-gold').hidden, 'the map is over all of it');
    key(v.el, 'Tab', { code: 'Tab' });
    v.debug.advance(1500);
    ok(v.el.querySelector('.term-gold').hidden && !v.debug.wrist.open, 'and away');
  } finally {
    await shut(v);
  }
});

test('surface: R by a burning fire lets the night go by, and the day clock keeps it', async () => {
  const v = await onSurface({ world: await valleyWorld() });
  try {
    const [f] = v.debug.keep.lit();
    const use = () => v.el.querySelector('.term-use').textContent;
    // round the fire, facing it, to where the ground is no higher than it
    for (let k = 0; k < 16 && !/rest/.test(use()); k++) {
      const a = (k * Math.PI) / 8;
      v.debug.stand(f.x + 2 * Math.sin(a), f.z + 2 * Math.cos(a), a);
      v.debug.advance(300);
    }
    ok(/rest until (dawn|dusk)/.test(use()), use());
    const [was, until] = [v.debug.daylight, use().match(/dawn|dusk/)[0]];
    key(v.el, 'r', { code: 'KeyR' });
    v.debug.advance(4200);
    const now = v.debug.daylight;
    ok(Math.abs(now - (until === 'dawn' ? 0.26 : 0.76)) < 0.02 && now !== was, `${was} to ${now}`);
  } finally {
    await shut(v);
  }
});

test('surface: with the mouse held, a click on the lift\'s lever sets it off, and one past it does not', async () => {
  const world = await valleyWorld();
  const { SITES, SHAFT, siteToWorld } = await import('../../src/world/sites.js');
  const s = SITES.find((q) => q.id === SHAFT.site);
  const v = await onSurface({ world });
  const lock = fakeLock(v);
  const r = v.el.getBoundingClientRect();
  const click = () => {
    const o = { pointerId: 3, pointerType: 'mouse', bubbles: true, cancelable: true, clientX: r.left + r.width * 0.6, clientY: r.top + r.height * 0.5 };
    v.el.dispatchEvent(new PointerEvent('pointerdown', { ...o, buttons: 1 }));
    v.el.dispatchEvent(new PointerEvent('pointerup', o));
  };
  try {
    const [x, z] = siteToWorld(s, SHAFT.x, SHAFT.z);
    const feet = world.land.height(s.x, s.z) + SHAFT.floor;
    click();
    v.debug.stand(x, z, s.yaw + Math.PI / 2, feet);
    v.debug.advance(100);
    click();
    ok(!v.debug.mine.lift.moving, 'nothing on that side');
    v.debug.stand(x, z, s.yaw - Math.PI / 2, feet);
    v.debug.advance(100);
    ok(/pull the lever/.test(v.el.querySelector('.term-use').textContent), v.el.querySelector('.term-use').textContent);
    click();
    v.debug.advance(100);
    ok(v.debug.mine.lift.moving, 'off it goes');
  } finally {
    lock.undo();
    await shut(v);
  }
});

test('surface: E rides the mine lift down from the lake house into the cave, and next time you wake there', async () => {
  const kept = {};
  const store = { getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) };
  const world = await valleyWorld();
  const { SITES, SHAFT, siteToWorld } = await import('../../src/world/sites.js');
  const s = SITES.find((q) => q.id === SHAFT.site);
  const mean = (v) => {
    const { data } = v.debug.screen();
    let n = 0;
    for (let i = 0; i < data.length; i += 4) n += data[i] + data[i + 1] + data[i + 2];
    return n / (data.length * 0.75);
  };
  let v = await onSurface({ world, store, who: () => 'tester' });
  try {
    const [x, z] = siteToWorld(s, SHAFT.x, SHAFT.z);
    const use = v.el.querySelector('.term-use');
    v.debug.stand(x, z, s.yaw);
    v.debug.advance(100);
    ok(!/ride down/.test(use.textContent) || use.hidden, 'nothing from the room over it');
    v.debug.stand(x, z, s.yaw + Math.PI, world.land.height(s.x, s.z) + SHAFT.floor);
    v.debug.advance(100);
    ok(!use.hidden && /ride down/.test(use.textContent), use.textContent);
    hold(v, 'KeyE');
    hold(v, 'KeyE', false);
    v.debug.advance(1500);
    ok(v.debug.mine.lift.moving && use.hidden, 'on its way');
    for (let i = 0; i < 2000 && v.debug.mine.lift.depth < 125; i++) v.debug.mine.lift.step(1 / 60);
    v.debug.advance(5000);
    eq(v.debug.mine.where, 'below');
    hold(v, 'KeyW');
    v.debug.advance(3000);
    hold(v, 'KeyW', false);
    const { FEET } = await import('../../src/world/cave.js');
    const foot = FEET.find((q) => q.id === 'tarn');
    const out = Math.hypot(v.debug.walker.pos[0] - foot.x, v.debug.walker.pos[2] - foot.z);
    ok(out > 3, `walked out: ${out.toFixed(1)} m`);
    ok(mean(v) > 6, `drawn: ${mean(v).toFixed(1)}`);
    eq(v.debug.mine.tunnel, 'tarn');
    ok(/tunnel/i.test(v.el.querySelector('.term-arrive').textContent));
    key(v.el, 'm', { code: 'KeyM' });
    ok(/no map/i.test(live(v)), live(v));
    window.dispatchEvent(new Event('pagehide'));
  } finally {
    await shut(v);
  }
  const p = JSON.parse(kept['vc-copper9']).tester;
  ok(p.below, JSON.stringify(p));
  v = await onSurface({ world, store, who: () => 'tester' });
  try {
    eq(v.debug.mine.where, 'below');
    ok(Math.hypot(v.debug.walker.pos[0] - p.x, v.debug.walker.pos[2] - p.z) < 0.5, `woke at ${v.debug.walker.pos}`);
  } finally {
    await shut(v);
  }
});

test('surface: E at a cabin door takes you in, and out again where you stood, even after a reload', async () => {
  const kept = {};
  const store = { getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) };
  const { DOORS, INSIDES } = await import('../../src/world/rooms.js');
  const world = await valleyWorld();
  const q = DOORS.find((d) => d.id === 'camp-3');
  const tap = (v) => (hold(v, 'KeyE'), hold(v, 'KeyE', false));
  const use = (v) => (v.debug.advance(100), v.el.querySelector('.term-use'));
  const spot = [q.out.x + 0.3 * Math.cos(q.out.yaw), q.out.z - 0.3 * Math.sin(q.out.yaw)];
  let v = await onSurface({ world, store, who: () => 'tester' });
  try {
    v.debug.stand(...spot, q.out.yaw + Math.PI);
    ok(/go into/.test(use(v).textContent), use(v).textContent);
    const [sx, , sz] = v.debug.walker.pos;
    tap(v);
    v.debug.advance(450);
    ok(v.debug.doors.dark > 0.99, `black: ${v.debug.doors.dark}`);
    v.debug.advance(1600);
    eq(v.debug.doors.room?.id, 'camp-3');
    ok(v.debug.doors.dark === 0 && v.debug.walker.pos[0] > 3000, 'inside');
    const o = v.debug.doors.outside();
    ok(Math.hypot(o.x - sx, o.z - sz) < 0.05, 'the map still has you at the door');
    window.dispatchEvent(new Event('pagehide'));
    await shut(v);
    v = await onSurface({ world, store, who: () => 'tester' });
    eq(v.debug.doors.room?.id, 'camp-3', 'you wake in the room');
    v.debug.stand(q.x + INSIDES[q.inside].door, q.z + INSIDES[q.inside].d / 2 - 0.7, Math.PI);
    ok(/outside/.test(use(v).textContent), use(v).textContent);
    tap(v);
    v.debug.advance(2500);
    const p = v.debug.walker;
    ok(Math.hypot(p.pos[0] - sx, p.pos[2] - sz) < 0.1, `out at ${p.pos}, not ${[sx, sz]}`);
    ok(Math.cos(p.yaw - q.out.yaw) > 0.99, 'facing away from the door');
  } finally {
    await shut(v);
  }
});

test('surface: the computer by the cathedral gives you the map of the caves', async () => {
  const kept = {};
  const store = { getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) };
  const { TERMINAL } = await import('../../src/world/forecourt.js');
  const v = await onSurface({ reduced: true, world: await valleyWorld(), store, who: () => 'tester' });
  const tap = (code) => (hold(v, code), hold(v, code, false));
  try {
    v.debug.mine.enter({ x: 0, z: 40, yaw: Math.PI, pitch: 0 });
    v.debug.advance(100);
    key(v.el, 'm', { code: 'KeyM' });
    ok(/no map/i.test(live(v)), live(v));
    v.debug.stand(TERMINAL.x - 0.4, TERMINAL.z - 1.3, Math.PI + 0.3);
    v.debug.advance(100);
    const use = v.el.querySelector('.term-use');
    ok(!use.hidden && /map/i.test(use.textContent), use.textContent);
    tap('KeyE');
    v.debug.advance(200);
    ok(/cave/i.test(live(v)), live(v));
    key(v.el, 'm', { code: 'KeyM' });
    v.debug.advance(2500);
    const gold = v.el.querySelector('.term-gold');
    ok(!gold.hidden && [...gold.querySelectorAll('.term-gold__name')].some((n) => !n.hidden && /cathedral/i.test(n.textContent)), 'over the whole view');
    key(v.el, 'm', { code: 'KeyM' });
    v.debug.advance(1500);
    ok(gold.hidden);
    ok(JSON.parse(kept['vc-copper9-days']).tester.chart);
  } finally {
    await shut(v);
  }
});

test('surface: the computer under the manor gives you the manor’s own map', async () => {
  const kept = {};
  const store = { getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) };
  const { DESK } = await import('../../src/world/manorplan.js');
  const v = await onSurface({ reduced: true, world: await valleyWorld(), store, who: () => 'tester' });
  const tap = (code) => (hold(v, code), hold(v, code, false));
  try {
    v.debug.mine.enter({ manor: true, x: 0, z: 24, yaw: 0, pitch: 0, feet: 1.2 });
    v.debug.advance(100);
    key(v.el, 'm', { code: 'KeyM' });
    ok(/no map/i.test(live(v)), live(v));
    v.debug.mine.enter({ manor: true, x: DESK.x, z: DESK.z + 1.2, yaw: 0, pitch: 0, feet: 0 });
    v.debug.advance(100);
    const use = v.el.querySelector('.term-use');
    ok(!use.hidden && /map of the manor/i.test(use.textContent), use.textContent);
    tap('KeyE');
    v.debug.advance(200);
    ok(/manor/i.test(live(v)), live(v));
    v.debug.mine.enter({ manor: true, x: 0, z: 24, yaw: 0, pitch: 0, feet: 1.2 });
    v.debug.advance(100);
    key(v.el, 'm', { code: 'KeyM' });
    v.debug.advance(2500);
    const gold = v.el.querySelector('.term-gold');
    ok(!gold.hidden && [...gold.querySelectorAll('.term-gold__name')].some((n) => !n.hidden && /throne/i.test(n.textContent)), 'over the whole view');
    ok(/manor/i.test(gold.querySelector('.term-gold__head').textContent));
    key(v.el, 'm', { code: 'KeyM' });
    v.debug.advance(1500);
    const day = JSON.parse(kept['vc-copper9-days']).tester;
    ok(day.plan && !day.chart, 'the manor’s, not the caves’');
  } finally {
    await shut(v);
  }
});

test('surface: the lab lift goes down to its own tunnel, and riding up is kept as the lab', async () => {
  const kept = {};
  const store = { getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) };
  const { SITES, SHAFTS, siteToWorld } = await import('../../src/world/sites.js');
  const [s, shaft] = [SITES.find((q) => q.id === 'lab'), SHAFTS.find((q) => q.site === 'lab')];
  const v = await onSurface({ world: await valleyWorld(), store, who: () => 'tester' });
  const ride = (end) => {
    const from = v.debug.mine.where;
    hold(v, 'KeyE');
    hold(v, 'KeyE', false);
    v.debug.advance(1500);
    ok(v.debug.mine.lift.moving, `${from}: ${v.el.querySelector('.term-use').textContent}`);
    if (end === 'above') window.dispatchEvent(new Event('pagehide'));
    for (let i = 0; i < 2000 && (end === 'below' ? v.debug.mine.lift.depth < 90 : v.debug.mine.lift.depth > 5); i++) v.debug.mine.lift.step(1 / 60);
    v.debug.advance(5000);
    eq(v.debug.mine.where, end);
  };
  try {
    const [x, z] = siteToWorld(s, shaft.x, shaft.z);
    v.debug.stand(x, z, s.yaw);
    v.debug.advance(100);
    ride('below');
    eq(v.debug.mine.tunnel, 'lab');
    ok(/tunnel/i.test(v.el.querySelector('.term-arrive').textContent), v.el.querySelector('.term-arrive').textContent);
    ride('above');
    const p = JSON.parse(kept['vc-copper9']).tester;
    ok(!p.below && Math.hypot(p.x - x, p.z - z) < 1.5, JSON.stringify(p));
    ok(/lab/i.test(live(v)), live(v));
    ok(Math.hypot(v.debug.walker.pos[0] - x, v.debug.walker.pos[2] - z) < 1.5, 'out at the lab');
  } finally {
    await shut(v);
  }
});

test('manor: in by the small door, a teleport to the throne, warm air, and you wake there', async () => {
  const kept = {};
  const store = { getItem: (k) => kept[k] ?? null, setItem: (k, s) => void (kept[k] = s) };
  const world = await valleyWorld();
  const mean = (v) => {
    const { data } = v.debug.screen();
    let n = 0;
    for (let i = 0; i < data.length; i += 4) n += data[i] + data[i + 1] + data[i + 2];
    return n / (data.length * 0.75);
  };
  // the manor is made in the meantime
  const until = async (v, done) => {
    for (let i = 0; i < 400 && !done(); i++) (v.debug.advance(100), await new Promise((go) => setTimeout(go, 100)));
    v.debug.advance(1500);
  };
  let v = await onSurface({ world, store, who: () => 'tester' });
  try {
    const use = v.el.querySelector('.term-use');
    v.debug.stand(2.62, -557.6, 0);
    v.debug.advance(100);
    ok(!use.hidden && /open the small door/.test(use.textContent), use.textContent);
    hold(v, 'KeyE');
    hold(v, 'KeyE', false);
    await until(v, () => v.debug.mine.where === 'tunnel');
    eq(v.debug.mine.where, 'tunnel');
    ok(mean(v) > 1.2, `the tunnel is drawn: ${mean(v).toFixed(1)}`);
    ok(!/tunnel/i.test(v.el.querySelector('.term-arrive').textContent), v.el.querySelector('.term-arrive').textContent);
    key(v.el, 'm', { code: 'KeyM' });
    ok(/no map/i.test(live(v)), live(v));
    key(v.el, "'");
    v.el.querySelector('[data-go="manor-throne"]').click();
    key(v.el, "'");
    await until(v, () => v.debug.mine.where === 'manor');
    eq(v.debug.mine.where, 'manor');
    ok(mean(v) > 1.2, `the throne room is drawn: ${mean(v).toFixed(1)}`);
    ok(!/throne/i.test(v.el.querySelector('.term-arrive').textContent), v.el.querySelector('.term-arrive').textContent);
    ok(/throne/i.test(live(v)), live(v));
    const air = v.el.querySelector('.term-hud').textContent.match(/(-?\d+)\s*°/);
    ok(air && +air[1] > 10, `warm: ${v.el.querySelector('.term-hud').textContent}`);
    window.dispatchEvent(new Event('pagehide'));
  } finally {
    await shut(v);
  }
  const p = JSON.parse(kept['vc-copper9']).tester;
  ok(p.manor && p.feet > 1, JSON.stringify(p));
  v = await onSurface({ world, store, who: () => 'tester' });
  try {
    eq(v.debug.mine.where, 'manor');
    ok(Math.hypot(v.debug.walker.pos[0] - p.x, v.debug.walker.pos[2] - p.z) < 0.5, `woke at ${v.debug.walker.pos}`);
    ok(mean(v) > 5, `drawn as you wake: ${mean(v).toFixed(1)}`);
  } finally {
    await shut(v);
  }
});
