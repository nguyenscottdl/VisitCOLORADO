// Terminal controller: form fields, login, lockout and shell

import { checkLogin, USER, MAX_TRIES, LOCK_MS } from './login.js';
import { run, promptFor } from './shell.js';
import { createFs } from './fs.js';

const KEY = 'vc-term-session';
const EXIT = './#terminal';
const FIELD = 'autocapitalize="off" autocorrect="off" spellcheck="false"';
const TOP = 1e9;
const MAX_LINES = 2000;
const LOGLINE = 'singularity: a golden black hole, spinning, pulling rock and dust into its horizon. Press Escape to close.';
const isP = (v) => !!v && typeof v.then === 'function';
const textOf = (segs) => segs.map((s) => s[0]).join('');
const banner = () => [[['SECURE TERMINAL v0.1', 'bright']], [['WARNING: AUTHORISED ADMINISTRATORS ONLY', 'green']], []];

function memory() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

function safeSession() {
  try {
    const s = window.sessionStorage;
    s.getItem(KEY);
    return s;
  } catch {
    return memory();
  }
}

// Builds the terminal inside root
export function initTerminal(
  root,
  {
    now = () => new Date(),
    storage = safeSession(),
    go = (u) => location.assign(u),
    onChange = () => {},
    tick,
    lockMs = LOCK_MS,
    fs = createFs(),
    cols = () => 76,
    cellAspect = () => 0.5,
    pageRows = () => 20,
    launch = async () => ({ ok: false, reason: 'nogl' }),
  } = {},
) {
  const form = document.createElement('form');
  form.className = 'term-form';
  form.noValidate = true;
  form.innerHTML = `
    <label for="termUser">login</label><input id="termUser" name="username" autocomplete="username" ${FIELD}>
    <label for="termPass">password</label><input id="termPass" name="password" type="password" autocomplete="current-password" ${FIELD}>
    <label for="termCmd">Command</label><input id="termCmd" name="command" autocomplete="off" ${FIELD}>`;
  const log = document.createElement('div');
  log.className = 'term-log';
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');
  root.append(form, log);

  const user = form.querySelector('#termUser');
  const pass = form.querySelector('#termPass');
  const cmd = form.querySelector('#termCmd');
  const label = (el) => form.querySelector(`label[for="${el.id}"]`);
  const fields = { user, pass, cmd };

  let state = 'login';
  let active = 'user';
  let tries = 0;
  let body = banner();
  let lockTimer = 0;
  let countTimer = 0;
  let cwd = '';
  let scroll = 0;
  let busy = false;
  let viewOpen = false;
  let dead = false;
  const queue = [];

  const changed = () => onChange();

  // System line: on screen and in the log
  // Drops the oldest lines past the scrollback limit
  function trim() {
    if (body.length > MAX_LINES) body.splice(0, body.length - MAX_LINES);
  }

  function say(text, tone = 'green') {
    body.push([[text, tone]]);
    trim();
    note(text);
  }

  // Line in the log only
  function note(text) {
    scroll = 0;
    const p = document.createElement('p');
    p.textContent = text;
    log.append(p);
  }

  // Echoes typed input on screen only
  const echo = (segs) => {
    scroll = 0;
    body.push(segs);
    trim();
  };

  // Output line: text, segments, or a no-wrap picture row
  function show(line) {
    if (typeof line === 'string') return say(line);
    echo(line);
    if (!line.nowrap) note(textOf(line));
  }

  function setFields() {
    const login = state === 'login';
    const shell = state === 'shell';
    for (const el of [user, pass]) {
      el.disabled = !login;
      el.hidden = shell;
      label(el).hidden = shell;
    }
    cmd.disabled = !shell;
    cmd.hidden = !shell;
    label(cmd).hidden = !shell;
  }

  function focus() {
    const f = fields[active];
    if (f && !f.disabled) f.focus({ preventScroll: true });
  }

  function enterShell(message) {
    state = 'shell';
    active = 'cmd';
    setFields();
    say(message, 'bright');
    say('type help for commands', 'dim');
    focus();
  }

  function toLogin() {
    state = 'login';
    active = 'user';
    setFields();
    focus();
  }

  function lock() {
    state = 'locked';
    setFields();
    const end = Date.now() + lockMs;
    const line = [['', 'red']];
    const left = () => `TOO MANY ATTEMPTS · RETRY IN ${Math.max(0, Math.ceil((end - Date.now()) / 1000))}`;
    line[0][0] = left();
    body.push(line);
    const p = document.createElement('p');
    p.textContent = line[0][0];
    log.append(p);
    countTimer = setInterval(() => {
      line[0][0] = left();
      changed();
    }, 1000);
    lockTimer = setTimeout(() => {
      clearInterval(countTimer);
      tries = 0;
      toLogin();
      changed();
    }, lockMs);
  }

  function attempt() {
    echo([['password:', 'bright']]);
    const good = checkLogin(user.value, pass.value);
    pass.value = '';
    if (good) {
      tries = 0;
      storage.setItem(KEY, USER);
      enterShell(`ACCESS GRANTED · WELCOME, ${USER.toUpperCase()}`);
      return;
    }
    tries++;
    say('ACCESS DENIED', 'red');
    if (tries >= MAX_TRIES) lock();
    else toLogin();
  }

  // Opens a program's view; the command ends once it is open
  async function start(res) {
    if (viewOpen) return;
    let r;
    try {
      r = await launch(res.start[0]);
    } catch {
      r = { ok: false, reason: 'nogl' };
    }
    if (dead) return;
    if (!r?.ok) return say(`${res.file}: the singularity needs WebGL; this browser has none`);
    viewOpen = true;
    note(LOGLINE);
    r.closed.then((why) => {
      viewOpen = false;
      if (dead) return;
      say(why === 'lost' ? `${res.file}: the singularity lost its GPU context` : `${res.file}: singularity closed`);
      focus();
      changed();
    });
  }

  // Applies one command result
  function apply(res) {
    if (dead || !res) return null;
    for (const o of res.out ?? []) show(o);
    if (res.note) note(res.note);
    if (typeof res.cwd === 'string') cwd = res.cwd;
    if (res.action === 'clear') body = [];
    if (res.action === 'logout') {
      queue.length = 0;
      cwd = '';
      storage.removeItem(KEY);
      user.value = '';
      body = banner();
      toLogin();
    }
    if (res.action === 'exit') {
      queue.length = 0;
      go(EXIT);
    }
    if (res.action === 'start') return start(res);
    return null;
  }

  // Runs one line; a promise while it waits
  function step(line) {
    echo([
      [`${promptFor(USER, cwd)} `, 'bright'],
      [line, 'green'],
    ]);
    let res;
    try {
      res = run(line, { now, user: USER, fs, cwd, cols: cols(), cellAspect: cellAspect() });
    } catch {
      res = { out: [`${line.trim().split(/\s+/)[0]}: failed`] };
    }
    if (isP(res)) return res.catch(() => ({ out: [`${line.trim().split(/\s+/)[0]}: failed`] })).then(apply);
    return apply(res);
  }

  // Runs queued lines one at a time
  function drain() {
    while (queue.length && !busy && !dead && state === 'shell') {
      const p = step(queue.shift());
      if (isP(p)) {
        busy = true;
        p.finally(() => {
          busy = false;
          if (dead) return;
          changed();
          drain();
        });
      }
    }
  }

  function command() {
    queue.push(cmd.value);
    cmd.value = '';
    drain();
  }

  const scrollTo = (n) => {
    scroll = Math.max(0, Math.round(n) || 0);
  };

  function act() {
    if (state === 'locked') return;
    if (state === 'shell') return command();
    if (active === 'user') {
      echo([
        ['login: ', 'bright'],
        [user.value.trim(), 'green'],
      ]);
      if (!user.value.trim()) return;
      if (pass.value) return attempt(); // password manager filled both
      active = 'pass';
      focus();
      return;
    }
    attempt();
  }

  const onSubmit = (e) => {
    e.preventDefault();
    act();
    changed();
  };
  const onKey = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      tick?.();
      act();
      changed();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      const f = fields[active];
      if (f.value) f.value = '';
      else go(EXIT);
      changed();
    } else if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      scrollTo(scroll + (e.key === 'PageUp' ? 1 : -1) * pageRows());
      changed();
    } else if (e.ctrlKey && (e.key === 'Home' || e.key === 'End')) {
      e.preventDefault();
      scrollTo(e.key === 'Home' ? TOP : 0);
      changed();
    }
  };
  const onInput = () => {
    scroll = 0;
    tick?.();
    changed();
  };
  const onFocusIn = (e) => {
    // track the field Tab moved to
    if (state === 'login' && (e.target === user || e.target === pass)) {
      active = e.target === user ? 'user' : 'pass';
      changed();
    }
  };
  const onPoint = () => {
    if (state !== 'locked') focus();
  };

  form.addEventListener('submit', onSubmit);
  form.addEventListener('keydown', onKey);
  form.addEventListener('input', onInput);
  form.addEventListener('focusin', onFocusIn);
  root.addEventListener('pointerdown', onPoint);
  root.addEventListener('click', onPoint);

  for (const segs of body) if (segs.length) log.append(Object.assign(document.createElement('p'), { textContent: segs[0][0] }));
  setFields();
  if (storage.getItem(KEY) === USER) enterShell(`SESSION RESUMED · WELCOME BACK, ${USER.toUpperCase()}`);
  else focus();

  return {
    state: () => state,
    body: () => body,
    // prompt line; null while locked
    input() {
      if (state === 'locked') return null;
      if (state === 'shell') return { label: busy ? '…' : promptFor(USER, cwd), text: cmd.value };
      if (active === 'pass') return { label: 'password:', text: '*'.repeat(pass.value.length) };
      return { label: 'login:', text: user.value };
    },
    session: () => (state === 'shell' ? USER : 'none'),
    focus,
    scroll: () => scroll,
    scrollBy: (n) => scrollTo(scroll + n),
    clampScroll(max) {
      scroll = Math.min(scroll, Math.max(0, max));
    },
    destroy() {
      dead = true;
      queue.length = 0;
      clearTimeout(lockTimer);
      clearInterval(countTimer);
      form.removeEventListener('submit', onSubmit);
      form.removeEventListener('keydown', onKey);
      form.removeEventListener('input', onInput);
      form.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('pointerdown', onPoint);
      root.removeEventListener('click', onPoint);
      form.remove();
      log.remove();
    },
  };
}
