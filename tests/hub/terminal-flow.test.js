import { test, ok, eq } from './run.js';
import { initTerminal } from '../../src/terminal/terminal.js';
import { createAuth, KEY } from '../../src/terminal/auth.js';
import { parseListing } from '../../src/terminal/fs.js';
import { fakeAccounts } from './fake-accounts.js';

const mem = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 1500) => {
  const t0 = performance.now();
  while (!fn() && performance.now() - t0 < ms) await tick(5);
  return fn();
};

function rig({ stored = {}, lockMs = 60, accounts = fakeAccounts(), ...opts } = {}) {
  const root = document.createElement('div');
  document.body.append(root);
  const storage = mem(stored);
  const auth = createAuth({ base: () => 'http://localhost:7070', fetch: accounts.fetch, storage });
  const went = [];
  let changes = 0;
  const t = initTerminal(root, {
    now: () => new Date(Date.UTC(2026, 11, 11, 14, 32, 7)),
    storage,
    auth,
    go: (u) => went.push(u),
    onChange: () => changes++,
    lockMs,
    ...opts,
  });
  const $ = (s) => root.querySelector(s);
  return {
    root, t, storage, accounts, auth, went, $,
    changes: () => changes,
    body: () => t.body().map((r) => r.map((s) => s[0]).join('')).join('\n'),
    log: () => $('.term-log').textContent,
    settled: () => until(() => t.state() !== 'checking'),
    type(sel, v) {
      $(sel).value = v;
      $(sel).dispatchEvent(new Event('input', { bubbles: true }));
    },
    key(sel, key, init = {}) {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      $(sel).dispatchEvent(e);
      return e;
    },
    submit() {
      $('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    },
    async login(u, p) {
      await this.settled();
      if (t.state() === 'menu') this.key('#termLogin', 'Enter');
      this.type('#termUser', u);
      this.key('#termUser', 'Enter');
      this.type('#termPass', p);
      this.key('#termPass', 'Enter');
      await this.settled();
    },
    async register(u, p, again = p) {
      await this.settled();
      if (t.state() === 'menu') this.key('#termRegister', 'Enter');
      this.type('#termUser', u);
      this.key('#termUser', 'Enter');
      this.type('#termPass', p);
      this.key('#termPass', 'Enter');
      this.type('#termPass2', again);
      this.key('#termPass2', 'Enter');
      await this.settled();
    },
    enter(line) {
      this.type('#termCmd', line);
      this.key('#termCmd', 'Enter');
    },
    done() {
      t.destroy();
      root.remove();
    },
  };
}

test('flow: after the boot, a menu: LOG IN or REGISTER', () => {
  const r = rig();
  try {
    eq(r.t.state(), 'menu');
    const login = r.$('#termLogin');
    const reg = r.$('#termRegister');
    eq(login.textContent.trim(), 'LOG IN');
    eq(reg.textContent.trim(), 'REGISTER');
    eq(login.type, 'button');
    eq(document.activeElement, login, 'LOG IN is picked first');
    for (const id of ['#termUser', '#termPass', '#termPass2', '#termCmd']) ok(r.$(id).hidden && r.$(id).disabled, `${id} waits`);
    ok(r.body().includes('SECURE TERMINAL v0.1'), r.body());
    const segs = r.t.input().segs;
    ok(/\[ LOG IN \]\s+REGISTER/.test(segs.map((s) => s[0]).join('')), JSON.stringify(segs));
    eq(segs.find((s) => s[2] === 'login')[1], 'bright');
    eq(segs.find((s) => s[2] === 'register')[1], 'dim');
    eq(r.t.session(), 'none');
  } finally {
    r.done();
  }
});

test('flow: the menu: arrows pick, Enter opens, Esc steps back, then leaves', () => {
  const r = rig();
  try {
    const login = r.$('#termLogin');
    const reg = r.$('#termRegister');
    ok(r.key('#termLogin', 'ArrowRight').defaultPrevented);
    eq(document.activeElement, reg);
    ok(/REGISTER \]/.test(r.t.input().segs.map((s) => s[0]).join('')), 'REGISTER is lit');
    r.key('#termRegister', 'ArrowUp');
    eq(document.activeElement, login);
    r.key('#termLogin', 'ArrowDown');
    eq(document.activeElement, reg);
    r.key('#termRegister', 'ArrowLeft');
    r.key('#termLogin', 'Enter');
    eq(r.t.state(), 'login');
    eq(document.activeElement, r.$('#termUser'));
    eq(r.t.input().label, 'login:');
    r.type('#termUser', 'abc');
    r.key('#termUser', 'Escape');
    eq(r.$('#termUser').value, '');
    eq(r.t.state(), 'login', 'the first Esc clears');
    r.key('#termUser', 'Escape');
    eq(r.t.state(), 'menu');
    eq(document.activeElement, login);
    reg.click();
    eq(r.t.state(), 'register', 'a click opens it too');
    eq(r.t.input().label, 'new login:');
    r.key('#termUser', 'Escape');
    eq(r.t.state(), 'menu');
    eq(document.activeElement, reg, 'back on the same choice');
    eq(r.went.length, 0);
    r.key('#termRegister', 'Escape');
    eq(r.went.join(), './#terminal');
  } finally {
    r.done();
  }
});

test('flow: a tap on a menu word picks it; elsewhere it focuses the field', () => {
  let hit = 'register';
  const r = rig({ hitAt: () => hit });
  try {
    r.root.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    eq(r.t.state(), 'register');
    eq(document.activeElement, r.$('#termUser'));
    hit = null;
    r.$('#termUser').blur();
    r.root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    eq(document.activeElement, r.$('#termUser'));
  } finally {
    r.done();
  }
});

test('flow: real, labelled fields that phones and password managers understand', () => {
  const r = rig();
  try {
    r.key('#termLogin', 'Enter');
    const user = r.$('#termUser'), pass = r.$('#termPass'), again = r.$('#termPass2'), cmd = r.$('#termCmd');
    eq(r.$('label[for="termUser"]').textContent.trim(), 'login');
    eq(r.$('label[for="termPass"]').textContent.trim(), 'password');
    eq(r.$('label[for="termCmd"]').textContent.trim(), 'Command');
    eq(user.getAttribute('autocomplete'), 'username');
    eq(pass.type, 'password');
    eq(pass.getAttribute('autocomplete'), 'current-password');
    ok(again.hidden, 'no repeat field to log in');
    for (const el of [user, pass, again, cmd]) {
      eq(el.getAttribute('autocapitalize'), 'off');
      eq(el.getAttribute('autocorrect'), 'off');
      eq(el.getAttribute('spellcheck'), 'false');
    }
    ok(cmd.disabled && cmd.hidden, 'no command field before login');
    eq(r.$('.term-log').getAttribute('role'), 'log');
    r.key('#termUser', 'Escape');
    r.$('#termRegister').click();
    eq(r.$('label[for="termUser"]').textContent.trim(), 'new login');
    eq(r.$('label[for="termPass"]').textContent.trim(), 'new password');
    eq(r.$('label[for="termPass2"]').textContent.trim(), 'repeat password');
    eq(pass.getAttribute('autocomplete'), 'new-password');
    eq(again.type, 'password');
    eq(again.getAttribute('autocomplete'), 'new-password');
    ok(!again.hidden && !again.disabled, 'the repeat field is there to register');
  } finally {
    r.done();
  }
});

test('flow: Enter clicks like a key', () => {
  let ticks = 0;
  const r = rig({ tick: () => ticks++ });
  try {
    r.key('#termLogin', 'Enter');
    ticks = 0;
    r.type('#termUser', 'd');
    eq(ticks, 1, 'typing clicks');
    r.key('#termUser', 'Enter');
    eq(ticks, 2, 'Enter clicks too');
  } finally {
    r.done();
  }
});

test('flow: a wrong login says ACCESS DENIED and asks again', async () => {
  const r = rig();
  try {
    await r.login('darkxwolf17', 'nope');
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

test('flow: the gate checks the password; the fields wait meanwhile', async () => {
  const accounts = fakeAccounts();
  let release;
  const gate = accounts.fetch;
  accounts.fetch = async (...a) => {
    await new Promise((res) => (release = res));
    return gate(...a);
  };
  const r = rig({ accounts });
  try {
    r.key('#termLogin', 'Enter');
    r.type('#termUser', 'darkxwolf17');
    r.key('#termUser', 'Enter');
    r.type('#termPass', 'test-admin-pass-1');
    r.key('#termPass', 'Enter');
    eq(r.t.state(), 'checking');
    eq(r.t.input().label, 'checking…');
    ok(r.$('#termUser').disabled && r.$('#termPass').disabled, 'no typing while it checks');
    await until(() => release);
    release();
    await r.settled();
    eq(r.t.state(), 'shell');
  } finally {
    r.done();
  }
});

test('flow: three wrong tries lock the fields for lockMs', async () => {
  const r = rig({ lockMs: 60 });
  try {
    for (let i = 0; i < 3; i++) await r.login('darkxwolf17', 'x' + i);
    eq(r.t.state(), 'locked');
    ok(r.body().includes('TOO MANY ATTEMPTS · RETRY IN'), r.body());
    ok(r.$('#termUser').disabled && r.$('#termPass').disabled, 'fields refuse input');
    eq(r.t.input(), null);
    await tick(120);
    eq(r.t.state(), 'login');
    ok(!r.$('#termUser').disabled, 'open again');
    await r.login('darkxwolf17', 'test-admin-pass-1');
    eq(r.t.state(), 'shell', 'the count starts over');
  } finally {
    r.done();
  }
});

test('flow: the gate locking a name says so', async () => {
  const accounts = fakeAccounts();
  accounts.locked = true;
  const r = rig({ accounts });
  try {
    await r.login('darkxwolf17', 'test-admin-pass-1');
    ok(r.body().includes('ACCESS DENIED · too many wrong passwords for this name; wait 30 s'), r.body());
    eq(r.t.state(), 'login');
  } finally {
    r.done();
  }
});

test('flow: no gate: the login says why, and it is not a wrong try', async () => {
  const accounts = fakeAccounts();
  accounts.up = false;
  const r = rig({ accounts, local: true });
  try {
    for (let i = 0; i < 4; i++) await r.login('darkxwolf17', 'test-admin-pass-1');
    eq(r.t.state(), 'login', 'never locked');
    ok(r.body().includes('ACCOUNTS OFFLINE · nothing answers at http://localhost:7070'), r.body());
    ok(r.body().includes('the accounts database runs in the Uzi cluster; start it on this machine with uzi\\uzi.cmd up'), r.body());
    ok(!r.body().includes('ACCESS DENIED'), r.body());
    eq(r.$('#termUser').value, 'darkxwolf17', 'the name stays');
  } finally {
    r.done();
  }
  const away = fakeAccounts();
  away.up = false;
  const v = rig({ accounts: away, local: false });
  try {
    await v.login('darkxwolf17', 'test-admin-pass-1');
    ok(v.body().includes('the accounts database runs in the Uzi cluster; this site is not served by a machine that runs it, so nobody can log in here'), v.body());
  } finally {
    v.done();
  }
});

// a gate that answers path with a refusal and everything else as usual
const refusing = (path, reason) => {
  const a = fakeAccounts();
  const real = a.fetch;
  a.fetch = async (url, init = {}) => {
    if (new URL(url).pathname !== path) return real(url, init);
    a.calls.push({ path });
    return { ok: true, status: 200, json: async () => ({ ok: false, reason }) };
  };
  return a;
};

test('flow: the public door refusing the admin, too many tries or too many new accounts says why and never locks', async () => {
  const cases = [
    ['/api/login', 'local-only', 'ACCESS DENIED · this account logs in only on the PC that runs the cluster'],
    ['/api/login', 'rate-limited', 'ACCESS DENIED · too many tries from your connection; wait a minute'],
  ];
  for (const [path, reason, words] of cases) {
    const r = rig({ accounts: refusing(path, reason) });
    try {
      for (let i = 0; i < 4; i++) await r.login('darkxwolf17', 'test-admin-pass-1');
      eq(r.t.state(), 'login', `${reason}: never locked`);
      ok(r.body().includes(words), r.body());
      ok(!r.body().includes('TOO MANY ATTEMPTS'), r.body());
      eq(r.$('#termUser').value, 'darkxwolf17', 'the name stays');
    } finally {
      r.done();
    }
  }
  const g = rig({ accounts: refusing('/api/register', 'register-limit') });
  try {
    await g.register('far-away', 'snow-snow-1');
    ok(g.body().includes('REGISTER: too many new accounts from your connection today'), g.body());
    eq(g.t.state(), 'register');
  } finally {
    g.done();
  }
});

test('flow: away from this PC with a public gate, no answer says the game is off for now', async () => {
  const accounts = fakeAccounts();
  accounts.up = false;
  const r = rig({ accounts, local: false, publicGate: 'https://uzi.tail1234.ts.net' });
  try {
    await r.login('far-away', 'snow-snow-1');
    ok(r.body().includes('ACCOUNTS OFFLINE · nothing answers at http://localhost:7070'), r.body());
    ok(r.body().includes('the game runs on one PC, and it is not online right now; try again later'), r.body());
    ok(!r.body().includes('uzi\\uzi.cmd') && !r.body().includes('nobody can log in here'), r.body());
  } finally {
    r.done();
  }
});

test('flow: the admin password opens the shell and keeps only a token for this tab', async () => {
  const r = rig();
  try {
    await r.login('darkxwolf17', 'test-admin-pass-1');
    eq(r.t.state(), 'shell');
    ok(r.body().includes('ACCESS GRANTED · WELCOME, DARKXWOLF17'), r.body());
    const saved = r.storage.getItem(KEY);
    ok(saved && !saved.includes('test-admin-pass-1'), saved);
    eq(JSON.parse(saved).user, 'darkxwolf17');
    eq(r.t.input().label, 'darkxwolf17@copper9:~$');
    eq(r.t.session(), 'darkxwolf17');
    ok(r.$('#termUser').disabled && r.$('#termPass').disabled && !r.$('#termCmd').disabled, 'only the command field');
    ok(r.log().includes('ACCESS GRANTED'), r.log());
  } finally {
    r.done();
  }
});

test('flow: autofilled fields log in with one submit, and typing updates the screen', async () => {
  const r = rig();
  try {
    r.key('#termLogin', 'Enter');
    r.type('#termUser', 'la');
    eq(r.t.input().text, 'la');
    ok(r.changes() > 0, 'a redraw');
    r.$('#termUser').value = 'darkxwolf17';
    r.$('#termPass').value = 'test-admin-pass-1';
    r.submit();
    await r.settled();
    eq(r.t.state(), 'shell');
  } finally {
    r.done();
  }
});

test('flow: the password shows as stars', () => {
  const r = rig();
  try {
    r.key('#termLogin', 'Enter');
    r.type('#termUser', 'darkxwolf17');
    r.key('#termUser', 'Enter');
    eq(r.t.input().label, 'password:');
    r.type('#termPass', 'test-admin-pass-1');
    eq(r.t.input().text, '*'.repeat('test-admin-pass-1'.length));
    eq(document.activeElement, r.$('#termPass'));
  } finally {
    r.done();
  }
});

test('flow: register checks the rules first, then the gate; a new account is a player', async () => {
  const r = rig();
  try {
    r.$('#termRegister').click();
    r.type('#termUser', 'a b');
    r.key('#termUser', 'Enter');
    ok(r.body().includes('REGISTER: a name is 3-24 letters, digits, . _ or -'), r.body());
    eq(r.t.input().label, 'new login:');
    r.type('#termUser', 'lain');
    r.key('#termUser', 'Enter');
    eq(r.t.input().label, 'new password:');
    r.type('#termPass', 'short');
    r.key('#termPass', 'Enter');
    ok(r.body().includes('REGISTER: a password needs at least 8 characters'), r.body());
    eq(r.$('#termPass').value, '');
    eq(r.t.input().label, 'new password:');
    r.type('#termPass', 'navi-wired-7');
    r.key('#termPass', 'Enter');
    eq(r.t.input().label, 'repeat password:');
    eq(document.activeElement, r.$('#termPass2'));
    r.type('#termPass2', 'navi-wired-8');
    eq(r.t.input().text, '************');
    r.key('#termPass2', 'Enter');
    ok(r.body().includes('REGISTER: the passwords do not match'), r.body());
    eq(r.$('#termPass').value + r.$('#termPass2').value, '', 'both cleared');
    eq(r.t.input().label, 'new password:');
    eq(r.accounts.count('/api/register'), 0, 'nothing sent yet');
    r.type('#termPass', 'navi-wired-7');
    r.key('#termPass', 'Enter');
    r.type('#termPass2', 'navi-wired-7');
    r.key('#termPass2', 'Enter');
    await r.settled();
    eq(r.t.state(), 'shell');
    ok(r.body().includes('ACCOUNT CREATED · WELCOME, LAIN'), r.body());
    eq(r.t.input().label, 'lain@copper9:~$');
    ok(!r.body().includes('navi-wired') && !r.log().includes('navi-wired'), 'passwords never show');
    r.enter('whoami');
    const lines = r.body().split('\n');
    ok(lines.includes('lain') && lines.includes('role: player'), r.body());
  } finally {
    r.done();
  }
});

test('flow: register: a taken name says so and asks for another', async () => {
  const r = rig();
  try {
    await r.register('DarkXwolf17', 'whatever-123');
    ok(r.body().includes('REGISTER: that name is taken'), r.body());
    eq(r.t.state(), 'register');
    eq(r.t.input().label, 'new login:');
    eq(document.activeElement, r.$('#termUser'));
  } finally {
    r.done();
  }
});

test('flow: commands, logout, and a reload that stays logged in', async () => {
  const accounts = fakeAccounts();
  const r = rig({ accounts });
  let saved;
  try {
    await r.login('darkxwolf17', 'test-admin-pass-1');
    r.enter('whoami');
    const lines = r.body().split('\n');
    ok(lines.includes('darkxwolf17@copper9:~$ whoami') && lines.includes('darkxwolf17') && lines.includes('role: admin'), r.body());
    ok(!r.log().includes('whoami'), 'typed commands are not read out again');
    eq(r.$('#termCmd').value, '');
    saved = r.storage.getItem(KEY);
    r.enter('logout');
    eq(r.t.state(), 'menu');
    eq(r.storage.getItem(KEY), null);
    eq(r.t.session(), 'none');
    eq(accounts.count('/api/logout'), 1, 'the gate ends the session');
  } finally {
    r.done();
  }
  const fresh = rig({ accounts });
  await fresh.login('darkxwolf17', 'test-admin-pass-1');
  const token = fresh.storage.getItem(KEY);
  fresh.done();
  const again = rig({ accounts, stored: { [KEY]: token } });
  try {
    eq(again.t.state(), 'checking', 'asks the gate first');
    await again.settled();
    eq(again.t.state(), 'shell', 'a reload in the same tab');
    ok(again.body().includes('SESSION RESUMED · WELCOME BACK, DARKXWOLF17'), again.body());
  } finally {
    again.done();
  }
  const ended = rig({ accounts, stored: { [KEY]: saved } });
  try {
    await ended.settled();
    eq(ended.t.state(), 'menu', 'a logged-out token does not resume');
    ok(ended.body().includes('SESSION ENDED · log in again'), ended.body());
  } finally {
    ended.done();
  }
  const old = rig({ accounts, stored: { [KEY]: 'darkxwolf17' } });
  try {
    eq(old.t.state(), 'menu', 'the old name no longer resumes');
  } finally {
    old.done();
  }
});

test("flow: Up and Down walk back through this session's commands", async () => {
  const r = rig();
  try {
    await r.login('darkxwolf17', 'test-admin-pass-1');
    r.key('#termCmd', 'ArrowUp');
    eq(r.$('#termCmd').value, '', 'nothing yet');
    for (const c of ['help', 'date', 'whoami']) r.enter(c);
    r.type('#termCmd', 'dra');
    const up = () => r.key('#termCmd', 'ArrowUp');
    const down = () => r.key('#termCmd', 'ArrowDown');
    ok(up().defaultPrevented, 'the caret does not jump');
    eq(r.$('#termCmd').value, 'whoami');
    eq(r.t.input().text, 'whoami', 'on screen too');
    up();
    eq(r.$('#termCmd').value, 'date');
    up();
    up();
    eq(r.$('#termCmd').value, 'help', 'stops at the oldest');
    down();
    eq(r.$('#termCmd').value, 'date');
    down();
    down();
    eq(r.$('#termCmd').value, 'dra', 'the typed line comes back');
    r.type('#termCmd', '');
    r.enter('');
    r.enter('date');
    r.enter('date');
    up();
    eq(r.$('#termCmd').value, 'date');
    up();
    eq(r.$('#termCmd').value, 'whoami', 'blank lines and repeats are not kept');
    for (let i = 0; i < 60; i++) r.enter(`c${i}`);
    r.type('#termCmd', '');
    for (let i = 0; i < 70; i++) up();
    eq(r.$('#termCmd').value, 'c10', 'the last 50');
    r.type('#termCmd', '');
    r.enter('logout');
    await r.login('darkxwolf17', 'test-admin-pass-1');
    up();
    eq(r.$('#termCmd').value, '', 'a new login starts a new history');
  } finally {
    r.done();
  }
});

test('flow: tapping the screen focuses the field', async () => {
  const r = rig();
  try {
    r.$('#termLogin').blur();
    r.root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    eq(document.activeElement, r.$('#termLogin'), 'the menu choice');
    await r.login('darkxwolf17', 'test-admin-pass-1');
    r.$('#termCmd').blur();
    r.root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    eq(document.activeElement, r.$('#termCmd'));
  } finally {
    r.done();
  }
});

test('flow: Esc clears the line, then leaves; exit leaves', async () => {
  const r = rig();
  try {
    await r.login('darkxwolf17', 'test-admin-pass-1');
    r.type('#termCmd', 'abc');
    r.key('#termCmd', 'Escape');
    eq(r.$('#termCmd').value, '');
    eq(r.went.length, 0, 'not gone yet');
    r.key('#termCmd', 'Escape');
    eq(r.went.join(), './#terminal');
    r.enter('exit');
    eq(r.went.join(), './#terminal,./#terminal');
  } finally {
    r.done();
  }
});

const BAT = '@echo off\necho CYN // singularity drive online\nstart singularity\n';
const UZI = '@echo off\nrem uzi.bat\nstart uzi\n';
const flowFs = (delay = 0) => ({
  list: async () => {
    await tick(delay);
    return parseListing([
      { path: 'readme.txt', size: 12 },
      { path: 'pics/', size: 0 },
      { path: 'cyn.bat', size: BAT.length },
      { path: 'uzi.bat', size: UZI.length },
    ]);
  },
  stat: async (p) => (['readme.txt', 'cyn.bat', 'uzi.bat'].includes(p.toLowerCase()) ? { size: 9 } : null),
  readText: async (p) => ({ text: p === 'cyn.bat' ? BAT : p.toLowerCase() === 'uzi.bat' ? UZI : 'hi\n', binary: false }),
  url: (p) => p,
});

test('flow: only the admin sees uzi.bat and can run it', async () => {
  const launched = [];
  const launch = async (name) => {
    launched.push(name);
    return { ok: true, closed: new Promise(() => {}) };
  };
  const p = rig({ fs: flowFs(), launch });
  try {
    await p.register('lain', 'navi-wired-7');
    for (const c of ['ls', 'run uzi.bat', 'cat UZI.BAT', 'run ./uzi.bat', 'help']) p.enter(c);
    ok(await until(() => /help {10}this list/.test(p.body())), p.body());
    const text = p.body();
    ok(text.includes('cyn.bat') && !/^uzi\.bat/m.test(text), text);
    ok(text.includes('run: uzi.bat: No such file'), text);
    ok(text.includes('cat: UZI.BAT: No such file'), text);
    ok(text.includes('run: ./uzi.bat: No such file'), text);
    ok(!/did you mean uzi/.test(text) && !text.includes('run uzi.bat '), 'no trace of it');
    eq(launched.length, 0);
  } finally {
    p.done();
  }
  const a = rig({ fs: flowFs(), launch });
  try {
    await a.login('darkxwolf17', 'test-admin-pass-1');
    a.enter('ls');
    a.enter('help');
    ok(await until(() => /run uzi\.bat/.test(a.body())), a.body());
    ok(/^uzi\.bat/m.test(a.body()), a.body());
    a.enter('run uzi.bat');
    ok(await until(() => launched.length === 1), a.body());
    eq(launched[0], 'uzi');
  } finally {
    a.done();
  }
});

test('flow: file commands run in order, show a busy mark and change folder', async () => {
  const r = rig({ fs: flowFs(50) });
  try {
    await r.login('darkxwolf17', 'test-admin-pass-1');
    r.enter('ls');
    r.enter('whoami');
    eq(r.t.input().label, '…');
    ok(await until(() => r.body().split('\n').includes('darkxwolf17')), r.body());
    const lines = r.body().split('\n');
    ok(lines.findIndex((l) => l.startsWith('readme.txt')) < lines.lastIndexOf('darkxwolf17'), r.body());
    r.enter('cd pics');
    ok(await until(() => r.t.input().label === 'darkxwolf17@copper9:~/pics$'), r.t.input().label);
  } finally {
    r.done();
  }
});

test('flow: PageUp scrolls back, typing returns to the bottom', async () => {
  const r = rig({ pageRows: () => 10 });
  try {
    await r.login('darkxwolf17', 'test-admin-pass-1');
    r.key('#termCmd', 'PageUp');
    eq(r.t.scroll(), 10);
    r.key('#termCmd', 'PageDown');
    eq(r.t.scroll(), 0);
    r.key('#termCmd', 'PageUp');
    r.type('#termCmd', 'x');
    eq(r.t.scroll(), 0, 'typing resets');
    r.key('#termCmd', 'Home', { ctrlKey: true });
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
    await r.login('darkxwolf17', 'test-admin-pass-1');
    r.enter('run cyn.bat');
    r.enter('run cyn.bat');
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
    await a.login('darkxwolf17', 'test-admin-pass-1');
    a.enter('run cyn.bat');
    ok(await until(() => a.body().includes('cyn.bat: the singularity needs WebGL; this browser has none')), a.body());
  } finally {
    a.done();
  }
  const b = rig({ fs: flowFs(), launch: async () => ({ ok: true, closed: Promise.resolve('lost') }) });
  try {
    await b.login('darkxwolf17', 'test-admin-pass-1');
    b.enter('run cyn.bat');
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
    await r.login('darkxwolf17', 'test-admin-pass-1');
    r.enter('cat big.txt');
    ok(await until(() => r.body().endsWith('row 4999')), 'the file is shown');
    ok(r.t.body().length <= 2000, `${r.t.body().length} lines kept`);
  } finally {
    r.done();
  }
});

test('flow: run uzi.bat opens Uzi Server Control with the session; closing it comes back to the prompt', async () => {
  const seen = [];
  let close;
  const launch = async (name, ctx) => {
    seen.push({ name, ctx });
    return { ok: true, closed: new Promise((res) => (close = res)) };
  };
  const r = rig({ fs: flowFs(), launch });
  try {
    await r.login('darkxwolf17', 'test-admin-pass-1');
    r.enter('run uzi.bat');
    ok(await until(() => seen.length === 1), r.body());
    eq(seen[0].name, 'uzi');
    eq(seen[0].ctx.token, r.auth.token());
    eq(seen[0].ctx.user, 'darkxwolf17');
    eq(seen[0].ctx.role, 'admin');
    seen[0].ctx.note('a line for screen readers');
    ok(r.log().includes('a line for screen readers'), r.log());
    ok(!r.log().includes('golden black hole'), 'not the singularity line');
    r.$('#termCmd').blur();
    r.root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    r.root.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    ok(document.activeElement !== r.$('#termCmd'), 'a tap leaves the keys with the open app');
    r.enter('run uzi.bat');
    await tick(20);
    eq(seen.length, 1, 'one app at a time');
    close('closed');
    ok(await until(() => r.body().includes('uzi.bat: Uzi Server Control closed')), r.body());
    eq(document.activeElement, r.$('#termCmd'));
    eq(r.t.state(), 'shell');
    eq(r.went.length, 0, 'no page change');
  } finally {
    r.done();
  }
});

// a view that opens once and stays open until shut
const opening = () => {
  const o = { calls: [], shut: null };
  o.launch = async (name, ctx) => {
    o.calls.push({ name, ...ctx });
    return { ok: true, el: document.createElement('div'), closed: new Promise((res) => (o.shut = res)) };
  };
  return o;
};
const noLink = () => {
  const l = { asked: 0, state: () => ({ status: 'offline' }), url: () => 'x', subscribe: () => () => {}, disconnect() {}, connect: async () => (l.asked++, { ok: false, reason: 'unreachable' }) };
  return l;
};

test('flow: [ skips the login straight into cyn.bat, with the cluster off, and there is somewhere to land', async () => {
  const accounts = fakeAccounts();
  accounts.up = false;
  const [o, link] = [opening(), noLink()];
  const r = rig({ fs: { ...flowFs(), readText: async () => ({ text: 'connect %1\nstart singularity', binary: false }) }, launch: o.launch, link, accounts });
  try {
    eq(r.key('#termLogin', '[').defaultPrevented, true);
    ok(await until(() => o.calls.length === 1), r.body());
    eq(o.calls[0].name, 'singularity');
    eq(o.calls[0].where(), 'Local');
    eq(o.calls[0].token, null);
    eq(r.t.state(), 'shell');
    eq(r.t.session(), 'guest');
    eq(accounts.calls.length + link.asked, 0, 'nothing was asked of the cluster');
    ok(!/OFFLINE/.test(r.body()), r.body());
    r.key('#termCmd', '[', { repeat: true });
    eq(r.$('#termCmd').value, '');
    o.shut(null);
    ok(await until(() => r.body().includes('cyn.bat: singularity closed')), r.body());
    r.enter('logout');
    ok(await until(() => r.t.state() === 'menu'), r.t.state());
  } finally {
    r.done();
  }
});

test('flow: [ skips from the name, but stays a letter in a password', async () => {
  const o = opening();
  const r = rig({ fs: flowFs(), launch: o.launch, link: noLink() });
  try {
    await r.settled();
    r.key('#termLogin', 'Enter');
    r.type('#termUser', 'someone');
    r.key('#termUser', 'Enter');
    eq(r.key('#termPass', '[').defaultPrevented, false);
    eq(r.t.state(), 'login');
    r.$('#termUser').focus();
    r.key('#termUser', '[');
    ok(await until(() => o.calls.length === 1), r.body());
  } finally {
    r.done();
  }
});

test('flow: [ works while the login hangs or is locked, and a late answer changes nothing', async () => {
  const slow = fakeAccounts();
  const real = slow.fetch;
  let answer;
  slow.fetch = async (...a) => (await new Promise((res) => (answer = res)), real(...a));
  const o = opening();
  const r = rig({ fs: flowFs(), launch: o.launch, link: noLink(), accounts: slow });
  try {
    r.key('#termLogin', 'Enter');
    r.type('#termUser', 'darkxwolf17');
    r.key('#termUser', 'Enter');
    r.type('#termPass', 'test-admin-pass-1');
    r.key('#termPass', 'Enter');
    eq(r.t.state(), 'checking');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '[', bubbles: true, cancelable: true }));
    ok(await until(() => o.calls.length === 1), r.body());
    answer();
    await tick(30);
    eq(r.t.session(), 'guest');
    ok(!r.body().includes('ACCESS GRANTED'), r.body());
    r.enter('run uzi.bat');
    await tick(30);
    eq(o.calls.length, 1, 'no admin tools');
  } finally {
    r.done();
  }
  const p = opening();
  const q = rig({ fs: flowFs(), launch: p.launch, link: noLink(), lockMs: 40 });
  try {
    for (let i = 0; i < 3; i++) await q.login('darkxwolf17', 'wrong-password');
    eq(q.t.state(), 'locked');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: '[', bubbles: true, cancelable: true }));
    await tick(80);
    eq(q.t.state(), 'shell', 'the lock running out does not bring the form back');
  } finally {
    q.done();
  }
});
