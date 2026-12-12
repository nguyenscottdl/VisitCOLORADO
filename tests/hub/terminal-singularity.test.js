import { test, ok, eq, near } from './run.js';
import { trace, clumps } from '../../src/terminal/hole.js';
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
  const v = await openSingularity({ capture: true, fullscreen: (el) => spy.push(el), size: [320, 200], skySize: 32, intro: false, era: 3, bodiesBase: '/Assets/Space/', ...opts });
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
