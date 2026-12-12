import { test, ok, eq } from './run.js';
import { initTerminal } from '../../src/terminal/terminal.js';
import { parseListing } from '../../src/terminal/fs.js';

const mem = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function rig({ stored = {}, lockMs = 60, ...opts } = {}) {
  const root = document.createElement('div');
  document.body.append(root);
  const storage = mem(stored);
  const went = [];
  let changes = 0;
  const t = initTerminal(root, {
    now: () => new Date(Date.UTC(2026, 11, 11, 14, 32, 7)),
    storage,
    go: (u) => went.push(u),
    onChange: () => changes++,
    lockMs,
    ...opts,
  });
  const $ = (s) => root.querySelector(s);
  return {
    root, t, storage, went, $,
    changes: () => changes,
    body: () => t.body().map((r) => r.map((s) => s[0]).join('')).join('\n'),
    log: () => $('.term-log').textContent,
    type(sel, v) {
      $(sel).value = v;
      $(sel).dispatchEvent(new Event('input', { bubbles: true }));
    },
    key(sel, key) {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      $(sel).dispatchEvent(e);
      return e;
    },
    submit() {
      $('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    },
    login(u, p) {
      this.type('#termUser', u);
      this.key('#termUser', 'Enter');
      this.type('#termPass', p);
      this.key('#termPass', 'Enter');
    },
    done() {
      t.destroy();
      root.remove();
    },
  };
}

test('flow: real, labelled fields that phones and password managers understand', () => {
  const r = rig();
  try {
    const user = r.$('#termUser'), pass = r.$('#termPass'), cmd = r.$('#termCmd');
    eq(r.$('label[for="termUser"]').textContent.trim(), 'login');
    eq(r.$('label[for="termPass"]').textContent.trim(), 'password');
    eq(r.$('label[for="termCmd"]').textContent.trim(), 'Command');
    eq(user.getAttribute('autocomplete'), 'username');
    eq(pass.type, 'password');
    eq(pass.getAttribute('autocomplete'), 'current-password');
    for (const el of [user, pass, cmd]) {
      eq(el.getAttribute('autocapitalize'), 'off');
      eq(el.getAttribute('autocorrect'), 'off');
      eq(el.getAttribute('spellcheck'), 'false');
    }
    ok(cmd.disabled && cmd.hidden, 'no command field before login');
    eq(r.$('.term-log').getAttribute('role'), 'log');
    eq(r.t.state(), 'login');
    ok(r.body().includes('SECURE TERMINAL v0.1') && r.body().includes('WARNING: AUTHORISED ADMINISTRATORS ONLY'), r.body());
    eq(r.t.input().label, 'login:');
  } finally {
    r.done();
  }
});

test('flow: Enter clicks like a key', () => {
  let ticks = 0;
  const r = rig({ tick: () => ticks++ });
  try {
    r.type('#termUser', 'd');
    eq(ticks, 1, 'typing clicks');
    r.key('#termUser', 'Enter');
    eq(ticks, 2, 'Enter clicks too');
  } finally {
    r.done();
  }
});

test('flow: a wrong login says ACCESS DENIED and asks again', () => {
  const r = rig();
  try {
    r.login('darkxwolf17', 'nope');
    ok(r.body().includes('ACCESS DENIED'), r.body());
    eq(r.$('#termPass').value, '');
    eq(document.activeElement, r.$('#termUser'), 'back to login:');
    eq(r.t.input().label, 'login:');
    ok(r.log().includes('ACCESS DENIED'), r.log());
    ok(!r.log().includes('nope') && !r.body().includes('nope'), 'the password never shows');
    eq(r.t.state(), 'login');
  } finally {
    r.done();
  }
});

test('flow: three wrong tries lock the fields for lockMs', async () => {
  const r = rig({ lockMs: 60 });
  try {
    for (let i = 0; i < 3; i++) r.login('darkxwolf17', 'x' + i);
    eq(r.t.state(), 'locked');
    ok(r.body().includes('TOO MANY ATTEMPTS · RETRY IN'), r.body());
    ok(r.$('#termUser').disabled && r.$('#termPass').disabled, 'fields refuse input');
    await tick(120);
    eq(r.t.state(), 'login');
    ok(!r.$('#termUser').disabled, 'open again');
    r.login('darkxwolf17', 'copper9');
    eq(r.t.state(), 'shell', 'the count starts over');
  } finally {
    r.done();
  }
});

test('flow: darkxwolf17 / copper9 opens the shell and remembers the tab', () => {
  const r = rig();
  try {
    r.login('darkxwolf17', 'copper9');
    eq(r.t.state(), 'shell');
    ok(r.body().includes('ACCESS GRANTED · WELCOME, DARKXWOLF17'), r.body());
    eq(r.storage.getItem('vc-term-session'), 'darkxwolf17');
    eq(r.t.input().label, 'darkxwolf17@copper9:~$');
    eq(r.t.session(), 'darkxwolf17');
    ok(r.$('#termUser').disabled && r.$('#termPass').disabled && !r.$('#termCmd').disabled, 'only the command field');
    ok(r.log().includes('ACCESS GRANTED'), r.log());
  } finally {
    r.done();
  }
});

test('flow: autofilled fields log in with one submit, and typing updates the screen', () => {
  const r = rig();
  try {
    r.type('#termUser', 'la');
    eq(r.t.input().text, 'la');
    ok(r.changes() > 0, 'a redraw');
    r.$('#termUser').value = 'darkxwolf17';
    r.$('#termPass').value = 'copper9';
    r.submit();
    eq(r.t.state(), 'shell');
  } finally {
    r.done();
  }
});

test('flow: the password shows as stars', () => {
  const r = rig();
  try {
    r.type('#termUser', 'darkxwolf17');
    r.key('#termUser', 'Enter');
    eq(r.t.input().label, 'password:');
    r.type('#termPass', 'copper9');
    eq(r.t.input().text, '*******');
    eq(document.activeElement, r.$('#termPass'));
  } finally {
    r.done();
  }
});

test('flow: commands, logout, and a reload that stays logged in', () => {
  const r = rig();
  try {
    r.login('darkxwolf17', 'copper9');
    r.type('#termCmd', 'whoami');
    r.key('#termCmd', 'Enter');
    const lines = r.body().split('\n');
    ok(lines.includes('darkxwolf17@copper9:~$ whoami') && lines.includes('darkxwolf17'), r.body());
    ok(!r.log().includes('whoami'), 'typed commands are not read out again');
    eq(r.$('#termCmd').value, '');
    r.type('#termCmd', 'logout');
    r.key('#termCmd', 'Enter');
    eq(r.t.state(), 'login');
    eq(r.storage.getItem('vc-term-session'), null);
    eq(r.t.session(), 'none');
  } finally {
    r.done();
  }
  const again = rig({ stored: { 'vc-term-session': 'darkxwolf17' } });
  try {
    eq(again.t.state(), 'shell', 'a reload in the same tab');
  } finally {
    again.done();
  }
  const old = rig({ stored: { 'vc-term-session': 'lain' } });
  try {
    eq(old.t.state(), 'login', 'the old name no longer resumes');
  } finally {
    old.done();
  }
});

test('flow: tapping the screen focuses the field', () => {
  const r = rig();
  try {
    r.$('#termUser').blur();
    r.root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    eq(document.activeElement, r.$('#termUser'));
  } finally {
    r.done();
  }
});

test('flow: Esc clears the line, then leaves; exit leaves', () => {
  const r = rig();
  try {
    r.login('darkxwolf17', 'copper9');
    r.type('#termCmd', 'abc');
    r.key('#termCmd', 'Escape');
    eq(r.$('#termCmd').value, '');
    eq(r.went.length, 0, 'not gone yet');
    r.key('#termCmd', 'Escape');
    eq(r.went.join(), './#terminal');
    r.type('#termCmd', 'exit');
    r.key('#termCmd', 'Enter');
    eq(r.went.join(), './#terminal,./#terminal');
  } finally {
    r.done();
  }
});

const BAT = '@echo off\necho CYN // singularity drive online\nstart singularity\n';
const flowFs = (delay = 0) => ({
  list: async () => {
    await tick(delay);
    return parseListing([{ path: 'readme.txt', size: 12 }, { path: 'pics/', size: 0 }, { path: 'cyn.bat', size: BAT.length }]);
  },
  readText: async (p) => ({ text: p === 'cyn.bat' ? BAT : 'hi\n', binary: false }),
  url: (p) => p,
});
const until = async (fn, ms = 1500) => {
  const t0 = performance.now();
  while (!fn() && performance.now() - t0 < ms) await tick(5);
  return fn();
};
const enter = (r, line) => {
  r.type('#termCmd', line);
  r.key('#termCmd', 'Enter');
};

test('flow: file commands run in order, show a busy mark and change folder', async () => {
  const r = rig({ fs: flowFs(50) });
  try {
    r.login('darkxwolf17', 'copper9');
    enter(r, 'ls');
    enter(r, 'whoami');
    eq(r.t.input().label, '…');
    ok(await until(() => r.body().split('\n').includes('darkxwolf17')), r.body());
    const lines = r.body().split('\n');
    ok(lines.findIndex((l) => l.startsWith('readme.txt')) < lines.lastIndexOf('darkxwolf17'), r.body());
    enter(r, 'cd pics');
    ok(await until(() => r.t.input().label === 'darkxwolf17@copper9:~/pics$'), r.t.input().label);
  } finally {
    r.done();
  }
});

test('flow: PageUp scrolls back, typing returns to the bottom', () => {
  const r = rig({ pageRows: () => 10 });
  try {
    r.login('darkxwolf17', 'copper9');
    r.key('#termCmd', 'PageUp');
    eq(r.t.scroll(), 10);
    r.key('#termCmd', 'PageDown');
    eq(r.t.scroll(), 0);
    r.key('#termCmd', 'PageUp');
    r.type('#termCmd', 'x');
    eq(r.t.scroll(), 0, 'typing resets');
    r.$('#termCmd').dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', ctrlKey: true, bubbles: true, cancelable: true }));
    ok(r.t.scroll() > 1000, 'to the top');
    r.t.clampScroll(7);
    eq(r.t.scroll(), 7);
    r.t.scrollBy(-3);
    eq(r.t.scroll(), 4);
    r.t.scrollBy(-10);
    eq(r.t.scroll(), 0);
  } finally {
    r.done();
  }
});

test('flow: run cyn.bat launches once and reports the close', async () => {
  let calls = 0;
  let close;
  const launch = async (name) => {
    calls++;
    eq(name, 'singularity');
    return { ok: true, closed: new Promise((res) => (close = res)) };
  };
  const r = rig({ fs: flowFs(), launch });
  try {
    r.login('darkxwolf17', 'copper9');
    enter(r, 'run cyn.bat');
    enter(r, 'run cyn.bat');
    ok(await until(() => r.t.input().label !== '…' && r.body().split('\n').filter((l) => l === 'CYN // singularity drive online').length === 2), r.body());
    eq(calls, 1, 'one view at a time');
    ok(r.log().includes('singularity: a golden black hole, spinning, pulling rock and dust into its horizon. Press Escape to close.'), r.log());
    ok(!r.body().includes('golden black hole'), 'log only');
    r.$('#termCmd').blur();
    close(null);
    ok(await until(() => r.body().includes('cyn.bat: singularity closed')), r.body());
    eq(document.activeElement, r.$('#termCmd'));
  } finally {
    r.done();
  }
});

test('flow: no WebGL and a lost context are reported', async () => {
  const a = rig({ fs: flowFs(), launch: async () => ({ ok: false, reason: 'nogl' }) });
  try {
    a.login('darkxwolf17', 'copper9');
    enter(a, 'run cyn.bat');
    ok(await until(() => a.body().includes('cyn.bat: the singularity needs WebGL; this browser has none')), a.body());
  } finally {
    a.done();
  }
  const b = rig({ fs: flowFs(), launch: async () => ({ ok: true, closed: Promise.resolve('lost') }) });
  try {
    b.login('darkxwolf17', 'copper9');
    enter(b, 'run cyn.bat');
    ok(await until(() => b.body().includes('cyn.bat: the singularity lost its GPU context')), b.body());
  } finally {
    b.done();
  }
});

test('flow: scrollback keeps the newest 2000 lines', async () => {
  const big = Array.from({ length: 5000 }, (_, i) => `row ${i}`).join('\n');
  const fs = {
    list: async () => parseListing([{ path: 'big.txt', size: big.length }]),
    readText: async () => ({ text: big, binary: false }),
    url: (p) => p,
  };
  const r = rig({ fs });
  try {
    r.login('darkxwolf17', 'copper9');
    enter(r, 'cat big.txt');
    ok(await until(() => r.body().endsWith('row 4999')), 'the file is shown');
    ok(r.t.body().length <= 2000, `${r.t.body().length} lines kept`);
  } finally {
    r.done();
  }
});
