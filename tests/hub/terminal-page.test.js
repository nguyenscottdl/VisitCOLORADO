import { test, ok, eq } from './run.js';
import { createCrt } from '../../src/terminal/crt.js';
import { paint } from '../../src/terminal/paint.js';
import { crtHum } from '../../src/terminal/hum.js';
import { compose, grid, BG, TONES } from '../../src/terminal/screen.js';

const page = async (f) => new DOMParser().parseFromString(await (await fetch('/' + f, { cache: 'no-store' })).text(), 'text/html');
const hex = (d) => '#' + [...d.slice(0, 3)].map((v) => v.toString(16).padStart(2, '0')).join('');

test('page: Terminal.html is the terminal', async () => {
  const doc = await page('Terminal.html');
  eq(doc.documentElement.dataset.theme, 'night');
  eq(doc.title, 'Admin terminal · VisitCOLORADO');
  ok(doc.querySelector('#termScreen canvas#termCrt[aria-hidden="true"]'), 'the screen');
  ok(doc.querySelector('a.term__exit[href="./#terminal"]'), 'exit');
  ok(doc.querySelector('#soundToggle'), 'sound');
  ok(!doc.querySelector('.term__credit') && !/murder drones|glitch|fan-made/i.test(doc.body.textContent), 'no credit line under the screen');
  ok(![...doc.scripts].some((s) => s.textContent.includes('rm-theme')), 'never reads the site theme');
  ok(doc.querySelector('script[type="importmap"]').textContent.includes('three@0.187.0/build/three.module.js'), 'three from the import map');
  ok(doc.querySelector('script[type="module"][src="src/terminal.js"]'), 'entry');
});

test('page: vite builds Terminal.html', async () => {
  const src = await (await fetch('/vite.config.js', { cache: 'no-store' })).text();
  ok(/terminal:\s*resolve\(root,\s*'Terminal\.html'\)/.test(src));
});

test('page: the CRT runs on Three.js, and falls back to flat', () => {
  const box = document.createElement('div');
  const src = Object.assign(document.createElement('canvas'), { width: 64, height: 48 });
  const c = document.createElement('canvas');
  box.append(c);
  document.body.append(box);
  try {
    const flat = createCrt(c, src, { reduced: true, gl: false });
    eq(flat.mode, 'flat');
    flat.draw(0);
    ok(src.isConnected && c.hidden, 'the flat screen shows the text canvas');
    flat.destroy();
    ok(!src.isConnected && !c.hidden, 'destroy puts it back');

    const c2 = document.createElement('canvas');
    box.append(c2);
    const crt = createCrt(c2, src, { reduced: true });
    eq(crt.mode, 'gl', 'WebGL through Three.js');
    crt.resize(64, 48, 1);
    crt.update();
    crt.draw(0);
    c2.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    eq(crt.mode, 'flat', 'a lost context falls back to flat');
    crt.draw(16);
    crt.destroy();
  } finally {
    box.remove();
  }
});

test('page: paint draws the rows and the cursor on the phosphor background', () => {
  const g = { ...grid(480, 260), dpr: 1, ox: 0, oy: 0 };
  const rows = compose({ cols: g.cols, rows: g.rows, clock: 'GST 12026.345 · 14:32:07', session: 'none', body: [], prompt: { label: 'login:', text: '' } });
  const c = Object.assign(document.createElement('canvas'), { width: Math.ceil(g.cols * g.cw), height: g.rows * g.ch });
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const at = (x, y) => hex(ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data);
  const cur = rows.cursor;
  const cx = (cur.col + 0.5) * g.cw, cy = (cur.row + 0.5) * g.ch;
  paint(ctx, rows, g, false);
  eq(at(0, 0), BG, 'the corner of the canvas');
  eq(at(cx, cy), BG, 'no cursor when it blinks off');
  const band = ctx.getImageData(0, 0, c.width, g.ch).data;
  let lit = 0;
  for (let i = 0; i < band.length; i += 4) if (hex(band.subarray(i, i + 4)) !== BG) lit++;
  ok(lit > c.width, `the top border is drawn (${lit} lit pixels)`);
  paint(ctx, rows, g, true);
  ok(at(cx, cy) !== BG, 'a block cursor');
  // the border's vertical lines meet from row to row (drawn, not font glyphs)
  const edge = ctx.getImageData(0, 2 * g.ch, Math.ceil(g.cw), 1).data;
  let hit = 0;
  for (let i = 0; i < edge.length; i += 4) if (hex(edge.subarray(i, i + 4)) !== BG) hit++;
  ok(hit >= 2, `║ reaches the top edge of its row (${hit} pixels)`);
});

test('page: the hum starts and stops', () => {
  const AC = new OfflineAudioContext(1, 4410, 44100);
  const hum = crtHum(AC, AC.destination);
  for (const k of ['start', 'stop', 'setPlace']) eq(typeof hum[k], 'function', k);
  hum.start();
  hum.stop();
  hum.setPlace(null);
});

test('page: if Three.js cannot load, the login still works on a flat screen', async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const html = (await (await fetch('/Terminal.html', { cache: 'no-store' })).text())
    .replace('https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js', '/tests/hub/no-such-three.js')
    .replace('<head>', '<head><base href="/">');
  const f = document.createElement('iframe');
  f.style.cssText = 'width:640px;height:400px;border:0';
  f.srcdoc = html;
  document.body.append(f);
  try {
    const doc = () => f.contentDocument;
    let flat = null;
    for (let i = 0; i < 60 && !flat; i++) {
      await wait(100);
      flat = doc()?.querySelector('#termScreen .term__flat');
    }
    ok(flat, 'the flat screen shows');
    ok(doc().querySelector('#termCrt').hidden, 'the GL canvas steps aside');
    ok(doc().querySelector('#termUser') && doc().querySelector('#termPass'), 'the login is there');
    ok(flat.width > 100, `the text is drawn at size (${flat.width})`);
  } finally {
    f.remove();
  }
});

test('page: the CRT glass is lit and lined, not one flat black', () => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:0;top:0;width:320px;height:240px';
  const out = document.createElement('canvas');
  box.append(out);
  document.body.append(box);
  const src = Object.assign(document.createElement('canvas'), { width: 320, height: 240 });
  const sc = src.getContext('2d');
  sc.fillStyle = BG;
  sc.fillRect(0, 0, 320, 240); // an empty screen: only the glass shows
  const crt = createCrt(out, src, { reduced: true, preserve: true });
  try {
    crt.resize(320, 240, 1);
    crt.update();
    crt.draw(0);
    const read = Object.assign(document.createElement('canvas'), { width: out.width, height: out.height });
    const rc = read.getContext('2d', { willReadFrequently: true });
    rc.drawImage(out, 0, 0);
    const g = (x, y) => rc.getImageData(x, y, 1, 1).data[1];
    const column = (x, y0, n) => Array.from({ length: n }, (_, i) => g(x, y0 + i));
    const mid = column(160, 116, 8);
    const rim = column(40, 40, 8);
    const hi = Math.max(...mid);
    ok(hi >= 18, `the middle of the glass glows green (G ${mid.join(',')})`);
    ok(hi - Math.min(...mid) >= 5, `scanlines show across empty glass (G ${mid.join(',')})`);
    ok(hi - Math.max(...rim) >= 5, `brighter in the middle than near the rim (${hi} vs ${Math.max(...rim)})`);
  } finally {
    crt.destroy();
    box.remove();
  }
});

test('page: the CRT effects are plain to see: deep scanlines through the text, and a glow around it', () => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:0;top:0;width:320px;height:240px';
  const out = document.createElement('canvas');
  box.append(out);
  document.body.append(box);
  const src = Object.assign(document.createElement('canvas'), { width: 320, height: 240 });
  const sc = src.getContext('2d');
  sc.fillStyle = BG;
  sc.fillRect(0, 0, 320, 240);
  sc.fillStyle = TONES.green;
  sc.fillRect(130, 110, 60, 20); // a lit block, like a run of bold text
  const crt = createCrt(out, src, { reduced: true, preserve: true });
  try {
    crt.resize(320, 240, 1);
    crt.update();
    crt.draw(0);
    const read = Object.assign(document.createElement('canvas'), { width: out.width, height: out.height });
    const rc = read.getContext('2d', { willReadFrequently: true });
    rc.drawImage(out, 0, 0);
    const g = (x, y) => rc.getImageData(x, y, 1, 1).data[1];
    const lit = Array.from({ length: 6 }, (_, i) => g(160, 117 + i));
    ok(Math.min(...lit) <= Math.max(...lit) * 0.5, `scanlines cut through lit text (G ${lit.join(',')})`);
    const crest = (x) => Math.max(...Array.from({ length: 6 }, (_, i) => g(x, 117 + i)));
    const near = crest(193), far = crest(250); // the block ends at x 189
    ok(near - far >= 8, `the text glows onto the glass around it (4px out: ${near}, far: ${far})`);
  } finally {
    crt.destroy();
    box.remove();
  }
});

test('page: ls lists the home folder; run cyn.bat opens the singularity and Esc closes it', async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const had = sessionStorage.getItem('vc-term-session');
  const f = document.createElement('iframe');
  f.style.cssText = 'width:800px;height:500px;border:0';
  f.src = '/Terminal.html?capture';
  document.body.append(f);
  const until = async (fn, ms = 8000) => {
    for (let i = 0; i < ms / 50; i++) {
      const v = fn();
      if (v) return v;
      await wait(50);
    }
    return fn();
  };
  try {
    const doc = () => f.contentDocument;
    const w = () => f.contentWindow;
    ok(await until(() => doc()?.querySelector('#termCmd') && doc().querySelector('.term-log')), 'the terminal loads');
    const type = (sel, v) => {
      const el = doc().querySelector(sel);
      el.value = v;
      el.dispatchEvent(new (w().Event)('input', { bubbles: true }));
    };
    const key = (sel, k) => doc().querySelector(sel).dispatchEvent(new (w().KeyboardEvent)('keydown', { key: k, bubbles: true, cancelable: true }));
    const logText = () => doc().querySelector('.term-log').textContent;
    if (doc().querySelector('#termCmd').disabled) {
      type('#termUser', 'lain');
      key('#termUser', 'Enter');
      type('#termPass', 'copper9');
      key('#termPass', 'Enter');
    }
    type('#termCmd', 'ls');
    key('#termCmd', 'Enter');
    ok(await until(() => /readme\.txt/.test(logText()) && /cyn\.bat/.test(logText())), logText());
    type('#termCmd', 'run cyn.bat');
    key('#termCmd', 'Enter');
    const view = await until(() => doc().querySelector('.term-game'));
    ok(view, `the singularity opens: ${logText()}`);
    ok(view.querySelector('.term-game__mix'), 'it has the mixer button');
    view.dispatchEvent(new (w().KeyboardEvent)('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    ok(await until(() => !doc().querySelector('.term-game') && /cyn\.bat: singularity closed/.test(logText())), logText());
  } finally {
    f.remove();
    if (had === null) sessionStorage.removeItem('vc-term-session');
  }
});

test('page: the mixer has a Picture switch for the ASCII filter', async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const f = document.createElement('iframe');
  f.style.cssText = 'width:800px;height:500px;border:0';
  f.src = '/Terminal.html?capture';
  document.body.append(f);
  try {
    let btn = null;
    for (let i = 0; i < 160 && !btn; i++) {
      btn = f.contentDocument?.querySelector('#mixerToggle');
      if (!btn) await wait(50);
    }
    ok(btn, 'the mixer button is on the page');
    btn.click();
    const sw = f.contentDocument.querySelector('#soundMixer .mixer__sets input[data-set="ascii"]');
    ok(sw, 'the switch is in the mixer');
    eq(sw.getAttribute('role'), 'switch');
    ok(sw.closest('label').textContent.includes('ASCII filter'));
    let saved = true;
    try {
      const v = JSON.parse(localStorage.getItem('rm-picture') || '{}').ascii;
      if (typeof v === 'boolean') saved = v;
    } catch {
      // nothing saved
    }
    eq(sw.checked, saved, 'it shows the saved choice, on by default');
    eq(f.contentDocument.querySelector('#soundMixer .mixer__group').textContent, 'Picture');
    ok([...f.contentDocument.querySelectorAll('#soundMixer [data-ch]')].some((r) => r.dataset.ch === 'space'), 'a Space slider');
  } finally {
    f.remove();
  }
});
