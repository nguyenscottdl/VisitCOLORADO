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
    .replace('<head>', '<head><base href="/">')
    .replace('<html', '<html data-quick');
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

test('page: the CRT refresh bar rolls down the screen, and rests with reduced motion', () => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:0;top:0;width:320px;height:240px';
  document.body.append(box);
  const src = Object.assign(document.createElement('canvas'), { width: 320, height: 240 });
  const sc = src.getContext('2d');
  sc.fillStyle = TONES.green;
  sc.fillRect(0, 0, 320, 240);
  // green down the middle column, in 3-row means, for y 40..200
  const column = (reduced, t) => {
    const out = document.createElement('canvas');
    box.append(out);
    const crt = createCrt(out, src, { reduced, preserve: true });
    try {
      crt.resize(320, 240, 1);
      crt.update();
      crt.draw(t);
      const read = Object.assign(document.createElement('canvas'), { width: out.width, height: out.height });
      const rc = read.getContext('2d', { willReadFrequently: true });
      rc.drawImage(out, 0, 0);
      const d = rc.getImageData(160, 0, 1, 240).data;
      const g = (y) => d[y * 4 + 1];
      return Array.from({ length: 161 }, (_, i) => (g(40 + i) + g(41 + i) + g(42 + i)) / 3);
    } finally {
      crt.destroy();
      out.remove();
    }
  };
  const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const darkest = (a) => a.indexOf(Math.min(...a));
  try {
    const a = column(false, 650);
    const b = column(false, 1950);
    const ma = median(a);
    ok(Math.min(...a) <= ma * 0.85, `the bar dims the screen by 15% or more (${Math.min(...a).toFixed(1)} vs ${ma})`);
    ok(Math.abs(darkest(a) - darkest(b)) > 60, `the bar moves (${darkest(a) + 40} → ${darkest(b) + 40})`);
    for (const t of [650, 1950]) {
      const r = column(true, t);
      const m = median(r);
      ok(r.every((v) => Math.abs(v - m) <= m * 0.05), `no bar with reduced motion at ${t} ms (${Math.min(...r).toFixed(1)}..${Math.max(...r).toFixed(1)}, median ${m})`);
    }
  } finally {
    box.remove();
  }
});

// A gate inside the page: answers the account calls so no test reaches a real cluster
const FAKE_GATE = `<script>
(() => {
  const real = window.fetch.bind(window);
  const users = { darkxwolf17: { pass: 'test-admin-pass-1', role: 'admin' } };
  const tokens = {};
  const reply = (o) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
  window.fetch = async (url, init = {}) => {
    const u = new URL(String(url), document.baseURI);
    if (u.port !== '7070') return real(url, init);
    const body = init.body ? JSON.parse(init.body) : {};
    const who = tokens[String(init.headers?.authorization || '').slice(7)];
    if (u.pathname === '/api/login') {
      const x = users[body.user];
      if (!x || x.pass !== body.pass) return reply({ ok: false, reason: 'bad-login' });
      const token = 'page' + Math.random().toString(36).slice(2) + 'x'.repeat(30);
      tokens[token] = { user: body.user, role: x.role };
      return reply({ ok: true, token, ...tokens[token] });
    }
    if (u.pathname === '/api/me') return reply(who ? { ok: true, ...who } : { ok: false, reason: 'no-session' });
    if (u.pathname === '/api/state') {
      if (!who) return reply({ ok: false, reason: 'no-session' });
      const k = { name: 'desktop-worker', ready: true };
      const sv = (id, name) => ({ id, name, status: 'ready', players: 0, max: 16, probeMs: 2, replicas: 1, kubelet: k, pod: { name: id, ip: '10.244.1.9', restarts: 0 } });
      return reply({ online: true, api: true, apiAge: 0, now: Date.now(), gate: { pod: 'uzi-gate-page' }, kubelet: { online: true, ready: 4, total: 4 },
        servers: [sv('made-in-heaven', 'Made in Heaven'), sv('epitaph', 'Epitaph'), sv('c-moon', 'C-Moon'), sv('holy-diver', 'Holy Diver')], players: [], events: [], host: null });
    }
    return reply({ ok: false, reason: 'bad-request' });
  };
})();
</script>`;

// The terminal with the fake gate, logged in as the admin
async function loggedIn(run) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const had = sessionStorage.getItem('vc-term-session');
  sessionStorage.removeItem('vc-term-session');
  const html = (await (await fetch('/Terminal.html', { cache: 'no-store' })).text()).replace('<head>', `<head><base href="/">${FAKE_GATE}`).replace('<html', '<html data-quick');
  const f = document.createElement('iframe');
  f.style.cssText = 'width:900px;height:560px;border:0';
  f.srcdoc = html;
  document.body.append(f);
  const until = async (fn, ms = 8000) => {
    for (let i = 0; i < ms / 50; i++) {
      const v = fn();
      if (v) return v;
      await wait(50);
    }
    return fn();
  };
  const doc = () => f.contentDocument;
  const w = () => f.contentWindow;
  try {
    ok(await until(() => doc()?.querySelector('#termLogin')), 'the terminal loads');
    const type = (sel, v) => {
      const el = doc().querySelector(sel);
      el.value = v;
      el.dispatchEvent(new (w().Event)('input', { bubbles: true }));
    };
    const key = (target, k) => (typeof target === 'string' ? doc().querySelector(target) : target).dispatchEvent(new (w().KeyboardEvent)('keydown', { key: k, bubbles: true, cancelable: true }));
    const logText = () => doc().querySelector('.term-log').textContent;
    key('#termLogin', 'Enter');
    type('#termUser', 'darkxwolf17');
    key('#termUser', 'Enter');
    type('#termPass', 'test-admin-pass-1');
    key('#termPass', 'Enter');
    ok(await until(() => !doc().querySelector('#termCmd').disabled), logText());
    await run({ doc, w, until, wait, type, key, logText });
  } finally {
    f.remove();
    if (had === null) sessionStorage.removeItem('vc-term-session');
    else sessionStorage.setItem('vc-term-session', had);
  }
}

test('page: run uzi.bat opens Uzi Server Control inside the terminal; Esc comes back to the same page', () =>
  loggedIn(async ({ doc, w, until, wait, type, key, logText }) => {
    w().__samePage = 'yes';
    type('#termCmd', 'run uzi.bat');
    key('#termCmd', 'Enter');
    const app = await until(() => doc().querySelector('.term-uzi'));
    ok(app, `the app opens: ${logText()}`);
    eq(doc().activeElement, app, 'the app has the keys');
    ok(await until(() => /Uzi Server Control open/.test(logText())), logText());
    ok(!doc().querySelector('.term-game'), 'no overlay page: it draws in the CRT');
    await wait(1200);
    key(app, 'ArrowDown');
    ok(await until(() => /Epitaph: READY, 0\/16 players/.test(logText())), logText());
    key(app, 'Escape');
    ok(await until(() => !doc().querySelector('.term-uzi') && /uzi\.bat: Uzi Server Control closed/.test(logText())), logText());
    eq(doc().activeElement, doc().querySelector('#termCmd'), 'back at the prompt');
    eq(w().__samePage, 'yes', 'no reload, no page change');
  }));

test('page: ls lists the home folder; run cyn.bat opens the singularity and Esc closes it', async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const had = sessionStorage.getItem('vc-term-session');
  sessionStorage.removeItem('vc-term-session');
  const html = (await (await fetch('/Terminal.html', { cache: 'no-store' })).text()).replace('<head>', `<head><base href="/">${FAKE_GATE}`).replace('<html', '<html data-quick');
  const f = document.createElement('iframe');
  f.style.cssText = 'width:800px;height:500px;border:0';
  f.srcdoc = html;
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
    ok(await until(() => doc()?.querySelector('#termLogin') && doc().querySelector('.term-log')), 'the terminal loads');
    const type = (sel, v) => {
      const el = doc().querySelector(sel);
      el.value = v;
      el.dispatchEvent(new (w().Event)('input', { bubbles: true }));
    };
    const key = (sel, k) => doc().querySelector(sel).dispatchEvent(new (w().KeyboardEvent)('keydown', { key: k, bubbles: true, cancelable: true }));
    const logText = () => doc().querySelector('.term-log').textContent;
    eq(doc().activeElement, doc().querySelector('#termLogin'), 'the menu waits on LOG IN');
    key('#termLogin', 'Enter');
    type('#termUser', 'darkxwolf17');
    key('#termUser', 'Enter');
    type('#termPass', 'test-admin-pass-1');
    key('#termPass', 'Enter');
    ok(await until(() => !doc().querySelector('#termCmd').disabled), logText());
    ok(/ACCESS GRANTED · WELCOME, DARKXWOLF17/.test(logText()), logText());
    type('#termCmd', 'ls');
    key('#termCmd', 'Enter');
    ok(await until(() => /cyn\.bat/.test(logText())), logText());
    type('#termCmd', 'run cyn.bat');
    key('#termCmd', 'Enter');
    const view = await until(() => doc().querySelector('.term-game'));
    ok(view, `the singularity opens: ${logText()}`);
    ok(view.querySelector('.term-game__mix'), 'it has the mixer button');
    const stops = [...view.querySelectorAll('.term-compass__stop')];
    eq(stops.map((b) => b.textContent.trim()).join(), '1990,3050,3090,Present', 'the year compass');
    eq(stops.map((b) => b.getAttribute('aria-pressed')).join(), 'false,true,false,false', 'on 3050');
    view.dispatchEvent(new (w().KeyboardEvent)('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    ok(await until(() => !doc().querySelector('.term-game') && /cyn\.bat: singularity closed/.test(logText())), logText());
  } finally {
    f.remove();
    if (had === null) sessionStorage.removeItem('vc-term-session');
  }
});

// Opens the terminal at its power gate, with its sound button removed so nothing plays
async function gated(run) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const had = sessionStorage.getItem('vc-term-session');
  sessionStorage.removeItem('vc-term-session');
  const f = document.createElement('iframe');
  f.style.cssText = 'width:800px;height:500px;border:0';
  f.src = '/Terminal.html?capture';
  document.body.append(f);
  const until = async (fn, ms = 6000) => {
    for (let i = 0; i < ms / 50; i++) {
      const v = fn();
      if (v) return v;
      await wait(50);
    }
    return fn();
  };
  const doc = () => f.contentDocument;
  const w = () => f.contentWindow;
  try {
    ok(await until(() => doc()?.querySelector('.term-boot')), 'the power gate shows');
    doc().querySelector('#soundToggle')?.remove();
    const press = (k, repeat = false) => {
      const e = new (w().KeyboardEvent)('keydown', { key: k, repeat, bubbles: true, cancelable: true });
      doc().body.dispatchEvent(e);
      return e;
    };
    const status = () => doc().querySelector('.term-boot')?.textContent ?? '';
    await run({ doc, w, until, wait, press, status });
  } finally {
    f.remove();
    if (had === null) sessionStorage.removeItem('vc-term-session');
    else sessionStorage.setItem('vc-term-session', had);
  }
}

test('page: power gate, boot, then the accounts menu', () =>
  gated(async ({ doc, until, press, status }) => {
    ok(/press any key or click to power on/i.test(status()), status());
    ok(!doc().querySelector('#termUser'), 'no login before the power is on');
    press('Tab');
    press('Shift');
    ok(/power on/i.test(status()), 'Tab and Shift do not power on');
    press('x');
    ok(/booting/i.test(status()), `the boot runs: ${status()}`);
    press('x', true);
    ok(/booting/i.test(status()), 'a held key does not skip the boot');
    ok(!doc().querySelector('#termUser'), 'no login during the boot');
    const skip = press('y');
    const menu = await until(() => doc().querySelector('#termLogin'));
    ok(menu, 'a second key skips to the menu');
    eq(doc().activeElement, menu, 'LOG IN has focus');
    const user = doc().querySelector('#termUser');
    ok(!doc().querySelector('.term-boot'), 'the boot status is gone');
    ok(skip.defaultPrevented, 'the skipping key is used up');
    eq(user.value, '', 'the skipping key never reaches the login');
  }));

test('page: power gate ignores the bottom bar', () =>
  gated(async ({ doc, w, wait, status }) => {
    const btn = doc().querySelector('#mixerToggle');
    ok(btn, 'the mixer button');
    btn.dispatchEvent(new (w().PointerEvent)('pointerdown', { bubbles: true }));
    btn.click();
    doc().querySelector('a.term__exit').dispatchEvent(new (w().PointerEvent)('pointerdown', { bubbles: true }));
    await wait(100);
    ok(/power on/i.test(status()), `still at the power gate: ${status()}`);
    ok(!doc().querySelector('#termUser'), 'no login');
  }));

test('page: quick opens straight on the accounts menu', async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const f = document.createElement('iframe');
  f.style.cssText = 'width:800px;height:500px;border:0';
  f.src = '/Terminal.html?capture&quick';
  document.body.append(f);
  try {
    let field = null;
    for (let i = 0; i < 80 && !field; i++) {
      await wait(50);
      field = f.contentDocument?.querySelector('#termLogin');
    }
    ok(field, 'the menu is there');
    ok(f.contentDocument.querySelector('#termRegister'), 'with REGISTER');
    ok(!f.contentDocument.querySelector('.term-boot'), 'no power gate');
  } finally {
    f.remove();
  }
});

test('page: the mixer has a Picture switch for the ASCII filter', async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const f = document.createElement('iframe');
  f.style.cssText = 'width:800px;height:500px;border:0';
  f.src = '/Terminal.html?capture&quick';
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
