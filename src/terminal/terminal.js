// Terminal controller: form fields, accounts menu, login, register, lockout and shell

import { MAX_TRIES, LOCK_MS } from './login.js';
import { createAuth, safeSession } from './auth.js';
import { run, promptFor } from './shell.js';
import { createFs } from './fs.js';
import { createLink, describe } from './net.js';
import { mountLinkLabel } from './link-label.js';
import { checkNewAccount, PASS_MIN, PASS_MAX } from '../../uzi/pods/logic.js';
import { PUBLIC_GATE } from '../uzi/public-gate.js';

const EXIT = './#terminal';
const FIELD = 'autocapitalize="off" autocorrect="off" spellcheck="false"';
const TOP = 1e9;
const MAX_LINES = 2000;
const HISTORY = 50;
const LOGLINE = 'singularity: a golden black hole, spinning, pulling rock and dust into its horizon. Press Escape to close.';
const MENU = [
  ['login', 'LOG IN'],
  ['register', 'REGISTER'],
];
const REFUSED = {
  'bad-name': 'REGISTER: a name is 3-24 letters, digits, . _ or -',
  'short-password': `REGISTER: a password needs at least ${PASS_MIN} characters`,
  'long-password': `REGISTER: a password can be at most ${PASS_MAX} characters`,
  mismatch: 'REGISTER: the passwords do not match',
  taken: 'REGISTER: that name is taken',
  'register-limit': 'REGISTER: too many new accounts from your connection today',
};
// login refusals that are not a wrong password
const NOT_A_TRY = {
  locked: 'ACCESS DENIED · too many wrong passwords for this name; wait 30 s',
  'local-only': 'ACCESS DENIED · this account logs in only on the PC that runs the cluster',
  'rate-limited': 'ACCESS DENIED · too many tries from your connection; wait a minute',
};
const isP = (v) => !!v && typeof v.then === 'function';
const textOf = (segs) => segs.map((s) => s[0]).join('');
const banner = () => [[['SECURE TERMINAL v0.1', 'bright']], [['WARNING: AUTHORISED ADMINISTRATORS ONLY', 'green']], []];
// the key that skips the login, and where a game without a server lands
const skips = (e) => e.key === '[' || (e.code === 'BracketLeft' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey);
const ALONE = 'Local';
const localPage = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(globalThis.location?.hostname ?? '');

// Builds the terminal inside root
export function initTerminal(
  root,
  {
    now = () => new Date(),
    storage = safeSession(),
    auth = createAuth({ storage }),
    go = (u) => location.assign(u),
    onChange = () => {},
    tick,
    lockMs = LOCK_MS,
    fs = createFs(),
    cols = () => 76,
    cellAspect = () => 0.5,
    pageRows = () => 20,
    launch = async () => ({ ok: false, reason: 'nogl' }),
    link = createLink({ token: () => auth.token() }),
    hitAt = () => null,
    local = localPage(),
    publicGate = PUBLIC_GATE,
  } = {},
) {
  const form = document.createElement('form');
  form.className = 'term-form';
  form.noValidate = true;
  form.innerHTML = `
    <button type="button" id="termLogin">LOG IN</button><button type="button" id="termRegister">REGISTER</button>
    <label for="termUser">login</label><input id="termUser" name="username" autocomplete="username" ${FIELD}>
    <label for="termPass">password</label><input id="termPass" name="password" type="password" autocomplete="current-password" ${FIELD}>
    <label for="termPass2">repeat password</label><input id="termPass2" name="password2" type="password" autocomplete="new-password" ${FIELD}>
    <label for="termCmd">Command</label><input id="termCmd" name="command" autocomplete="off" ${FIELD}>`;
  const log = document.createElement('div');
  log.className = 'term-log';
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');
  root.append(form, log);

  const loginBtn = form.querySelector('#termLogin');
  const regBtn = form.querySelector('#termRegister');
  const user = form.querySelector('#termUser');
  const pass = form.querySelector('#termPass');
  const again = form.querySelector('#termPass2');
  const cmd = form.querySelector('#termCmd');
  const label = (el) => form.querySelector(`label[for="${el.id}"]`);
  const fields = { login: loginBtn, register: regBtn, user, pass, again, cmd };

  // menu | login | register | checking | locked | shell
  let state = 'menu';
  // the form a check or a lock returns to
  let mode = 'login';
  let active = 'login';
  let choice = 0;
  let tries = 0;
  let body = banner();
  let lockTimer = 0;
  let countTimer = 0;
  let cwd = '';
  let scroll = 0;
  let busy = false;
  let viewOpen = false;
  // true after the login was skipped: no account, no server
  let guest = false;
  // counts the checks, so an answer that comes too late is dropped
  let asked = 0;
  let dead = false;
  const queue = [];
  const history = [];
  let hpos = 0;
  let draft = '';

  const changed = () => onChange();
  const who = () => (guest ? 'guest' : auth.user());
  const role = () => (guest ? 'player' : auth.role());

  // Drops the oldest lines past the scrollback limit
  function trim() {
    if (body.length > MAX_LINES) body.splice(0, body.length - MAX_LINES);
  }

  // System line: on screen and in the log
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
    const menu = state === 'menu';
    const shell = state === 'shell';
    const typing = state === 'login' || state === 'register';
    const reg = mode === 'register';
    const put = (el, shown, on = shown) => {
      el.hidden = !shown;
      el.disabled = !on;
      const l = label(el);
      if (l) l.hidden = !shown;
    };
    put(loginBtn, menu);
    put(regBtn, menu);
    put(user, !menu && !shell, typing);
    put(pass, !menu && !shell, typing);
    put(again, !menu && !shell && reg, typing && reg);
    put(cmd, shell);
    label(user).textContent = reg ? 'new login' : 'login';
    label(pass).textContent = reg ? 'new password' : 'password';
    pass.setAttribute('autocomplete', reg ? 'new-password' : 'current-password');
  }

  function focus() {
    const f = fields[active];
    if (f && !f.disabled) f.focus({ preventScroll: true });
  }

  function enterShell(message) {
    state = 'shell';
    active = 'cmd';
    tries = 0;
    history.length = 0;
    hpos = 0;
    draft = '';
    setFields();
    say(message, 'bright');
    say('type help for commands', 'dim');
    focus();
  }

  function toMenu() {
    state = 'menu';
    active = MENU[choice][0];
    user.value = '';
    pass.value = '';
    again.value = '';
    setFields();
    focus();
  }

  // Opens the login or register form from the menu
  function pick(id) {
    const i = MENU.findIndex((m) => m[0] === id);
    if (state !== 'menu' || i < 0) return;
    choice = i;
    mode = id;
    state = id;
    active = 'user';
    setFields();
    focus();
  }

  // Back to the open form at one of its fields
  function toForm(field) {
    state = mode;
    active = field;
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
      toForm('user');
      changed();
    }, lockMs);
  }

  // The gate cannot be reached: say where the accounts live
  function offline() {
    say(`ACCOUNTS OFFLINE · nothing answers at ${auth.url()}`, 'red');
    say(
      local
        ? 'the accounts database runs in the Uzi cluster; start it on this machine with uzi\\uzi.cmd up'
        : publicGate
          ? 'the game runs on one PC, and it is not online right now; try again later'
          : 'the accounts database runs in the Uzi cluster; this site is not served by a machine that runs it, so nobody can log in here',
      'dim',
    );
  }

  // Waits on the gate with the fields closed
  function check(promise, done) {
    state = 'checking';
    setFields();
    const mine = ++asked;
    promise.then((r) => {
      if (dead || mine !== asked) return;
      done(r);
      changed();
    });
  }

  function attempt() {
    echo([['password:', 'bright']]);
    const name = user.value.trim();
    const secret = pass.value;
    pass.value = '';
    check(auth.login(name, secret), (r) => {
      if (r.ok) return enterShell(`ACCESS GRANTED · WELCOME, ${r.user.toUpperCase()}`);
      if (r.reason === 'unreachable') {
        offline();
        return toForm('user');
      }
      if (NOT_A_TRY[r.reason]) {
        say(NOT_A_TRY[r.reason], 'red');
        return toForm('user');
      }
      tries++;
      say('ACCESS DENIED', 'red');
      if (tries >= MAX_TRIES) lock();
      else toForm('user');
    });
  }

  // Register: name, password, the password again, then the gate
  function registerStep() {
    const name = user.value.trim();
    if (active === 'user') {
      echo([
        ['new login: ', 'bright'],
        [name, 'green'],
      ]);
      if (!name) return;
      if (checkNewAccount(name, 'x'.repeat(PASS_MIN), 'x'.repeat(PASS_MIN))) return say(REFUSED['bad-name'], 'red');
      active = 'pass';
      if (!pass.value) return focus();
    }
    if (active === 'pass') {
      echo([['new password:', 'bright']]);
      const bad = checkNewAccount(name, pass.value, pass.value);
      if (bad) {
        pass.value = '';
        again.value = '';
        return say(REFUSED[bad], 'red');
      }
      active = 'again';
      if (!again.value) return focus();
    }
    echo([['repeat password:', 'bright']]);
    const bad = checkNewAccount(name, pass.value, again.value);
    const secret = pass.value;
    pass.value = '';
    again.value = '';
    if (bad) {
      say(REFUSED[bad], 'red');
      active = 'pass';
      return focus();
    }
    check(auth.register(name, secret), (r) => {
      if (r.ok) return enterShell(`ACCOUNT CREATED · WELCOME, ${r.user.toUpperCase()}`);
      if (r.reason === 'unreachable') offline();
      else say(REFUSED[r.reason] ?? `REGISTER: refused (${r.reason})`, 'red');
      toForm(r.reason === 'taken' || r.reason === 'bad-name' ? 'user' : 'pass');
    });
  }

  // Past the login with no account and no cluster, straight into cyn.bat
  function skipLogin() {
    asked++;
    clearTimeout(lockTimer);
    clearInterval(countTimer);
    guest = true;
    user.value = pass.value = again.value = '';
    enterShell('LOGIN SKIPPED · playing on this computer only');
    cmd.value = 'run cyn.bat';
    command();
  }

  // The name of the server the link is connected to, or null
  function where() {
    if (guest) return ALONE;
    const s = link.state();
    return s.status === 'connected' ? (s.server?.name ?? null) : null;
  }

  // Joins a Uzi server; an offline kubelet means no server at all
  async function join(want) {
    say(`cyn: asking the kubelet at ${link.url()} …`, 'dim');
    const r = await link.connect({ user: auth.user(), server: want });
    if (dead || r.ok || r.reason === 'cancelled') return;
    if (r.reason === 'unreachable' || r.reason === 'kubelet-offline') say(`cyn: OFFLINE · ${describe(r.reason)} · not connected to any server`, 'red');
    else say(`cyn: ${want === 'auto' ? 'no server' : want} refused the join: ${describe(r.reason)}`, 'red');
    changed();
  }

  // Reports the link coming up and going down while the game is open
  function watch() {
    let was = link.state().status;
    return link.subscribe((s) => {
      if (s.status === was) return;
      const prev = was;
      was = s.status;
      if (dead) return;
      if (s.status === 'connected') say(s.ip ? `cyn: connected to ${s.server.name} on ${s.node ?? '?'} · ip ${s.ip} · mac ${s.mac ?? s.source}` : `cyn: connected to ${s.server.name}`, 'bright');
      else if (s.status === 'offline' && prev === 'connected') say(`cyn: link lost: ${describe(s.reason)}${s.reason === 'kicked' ? '' : ' · retrying'}`, 'red');
      changed();
    });
  }

  // Opens a program's view; the command ends once it is open
  async function start(res) {
    if (viewOpen) return;
    const uzi = res.start[0] === 'uzi';
    const what = uzi ? 'Uzi Server Control' : 'singularity';
    if (uzi && (guest || !auth.isAdmin())) return say(`${res.file}: only the admin may run Uzi Server Control`, 'red');
    viewOpen = true;
    let r;
    try {
      r = await launch(res.start[0], { token: guest ? null : auth.token(), user: who(), role: role(), note, where });
    } catch {
      r = { ok: false, reason: 'nogl' };
    }
    if (dead) return;
    if (!r?.ok) {
      viewOpen = false;
      return say(uzi ? `${res.file}: Uzi Server Control could not open` : `${res.file}: the singularity needs WebGL; this browser has none`);
    }
    if (!uzi) note(LOGLINE);
    const joins = res.connect != null && !guest;
    const label = joins && r.el ? mountLinkLabel(r.el, link) : null;
    const unwatch = joins ? watch() : () => {};
    if (joins) join(res.connect);
    r.closed.then((why) => {
      viewOpen = false;
      unwatch();
      label?.dispose();
      if (joins) {
        const at = link.state();
        link.disconnect();
        if (!dead && at.status === 'connected') say(`cyn: left ${at.server.name}`, 'dim');
      }
      if (dead) return;
      say(why === 'lost' ? `${res.file}: the ${what} lost its GPU context` : `${res.file}: ${what} closed`);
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
      link.disconnect();
      if (!guest) auth.logout();
      guest = false;
      cwd = '';
      body = banner();
      choice = 0;
      toMenu();
    }
    if (res.action === 'exit') {
      queue.length = 0;
      link.disconnect();
      go(EXIT);
    }
    if (res.action === 'start') return start(res);
    return null;
  }

  // Runs one line; a promise while it waits
  function step(line) {
    echo([
      [`${promptFor(who(), cwd)} `, 'bright'],
      [line, 'green'],
    ]);
    let res;
    try {
      res = run(line, { now, user: who(), role: role(), fs, cwd, cols: cols(), cellAspect: cellAspect(), net: link });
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
    const line = cmd.value;
    if (line.trim() && history.at(-1) !== line) {
      history.push(line);
      if (history.length > HISTORY) history.shift();
    }
    hpos = history.length;
    draft = '';
    queue.push(line);
    cmd.value = '';
    drain();
  }

  // Up and Down through this session's commands; past the newest is the typed line
  function recall(dir) {
    if (!history.length) return;
    if (hpos === history.length) draft = cmd.value;
    hpos = Math.max(0, Math.min(history.length, hpos + dir));
    cmd.value = hpos === history.length ? draft : history[hpos];
    const n = cmd.value.length;
    cmd.setSelectionRange?.(n, n);
  }

  const scrollTo = (n) => {
    scroll = Math.max(0, Math.round(n) || 0);
  };

  function act(target) {
    if (state === 'menu') return pick(target === regBtn ? 'register' : target === loginBtn ? 'login' : MENU[choice][0]);
    if (state === 'shell') return command();
    if (state === 'register') return registerStep();
    if (state !== 'login') return;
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
  const ARROWS = { ArrowLeft: 0, ArrowUp: 0, ArrowRight: 1, ArrowDown: 1 };
  const onKey = (e) => {
    if (state === 'menu' && e.key in ARROWS) {
      e.preventDefault();
      choice = ARROWS[e.key];
      active = MENU[choice][0];
      tick?.();
      focus();
      changed();
    } else if (state === 'shell' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      recall(e.key === 'ArrowUp' ? -1 : 1);
      changed();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      tick?.();
      act(e.target);
      changed();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      const f = fields[active];
      if (f?.value && f.tagName === 'INPUT') f.value = '';
      else if (state === 'login' || state === 'register') toMenu();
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
  // [ skips the login from anywhere but a password being typed, even while a check hangs
  const onSkip = (e) => {
    if (dead || viewOpen || !skips(e)) return;
    if (state === 'shell') {
      if (guest && e.repeat) e.preventDefault();
      return;
    }
    if (e.target === pass || e.target === again) return;
    e.preventDefault();
    tick?.();
    skipLogin();
    changed();
  };
  const onInput = () => {
    scroll = 0;
    tick?.();
    changed();
  };
  const onFocusIn = (e) => {
    // track the control Tab moved to
    const id = Object.keys(fields).find((k) => fields[k] === e.target);
    if (!id) return;
    if (state === 'menu' && (id === 'login' || id === 'register')) {
      choice = MENU.findIndex((m) => m[0] === id);
      active = id;
      changed();
    } else if ((state === 'login' || state === 'register') && ['user', 'pass', 'again'].includes(id)) {
      active = id;
      changed();
    }
  };
  // an open view keeps the keys
  const onPoint = () => {
    if (state !== 'locked' && !viewOpen) focus();
  };
  const onClick = (e) => {
    const id = state === 'menu' ? hitAt(e) : null;
    if (id) {
      pick(id);
      changed();
    } else onPoint();
  };
  const onLoginBtn = () => {
    pick('login');
    changed();
  };
  const onRegBtn = () => {
    pick('register');
    changed();
  };

  form.addEventListener('submit', onSubmit);
  form.addEventListener('keydown', onKey);
  form.addEventListener('input', onInput);
  document.addEventListener('keydown', onSkip);
  form.addEventListener('focusin', onFocusIn);
  loginBtn.addEventListener('click', onLoginBtn);
  regBtn.addEventListener('click', onRegBtn);
  root.addEventListener('pointerdown', onPoint);
  root.addEventListener('click', onClick);

  for (const segs of body) if (segs.length) log.append(Object.assign(document.createElement('p'), { textContent: segs[0][0] }));
  setFields();
  if (auth.saved()) {
    check(auth.resume(), (r) => {
      if (r.ok) return enterShell(`SESSION RESUMED · WELCOME BACK, ${r.user.toUpperCase()}`);
      if (r.reason === 'unreachable') offline();
      else say('SESSION ENDED · log in again', 'dim');
      toMenu();
    });
  } else toMenu();

  // the menu as one line: the lit choice in brackets
  const menuSegs = () => [
    ...MENU.flatMap(([id, name], i) => [...(i ? [['   ', 'green']] : []), i === choice ? [`[ ${name} ]`, 'bright', id] : [`  ${name}  `, 'dim', id]]),
    ['   ← → Enter', 'dim'],
  ];
  const stars = (el) => '*'.repeat(el.value.length);

  return {
    state: () => state,
    body: () => body,
    // prompt line; null while locked
    input() {
      if (state === 'locked') return null;
      if (state === 'checking') return { label: 'checking…', text: '' };
      if (state === 'menu') return { label: '', text: '', segs: menuSegs() };
      if (state === 'shell') return { label: busy ? '…' : promptFor(who(), cwd), text: cmd.value };
      const reg = mode === 'register';
      if (active === 'pass') return { label: reg ? 'new password:' : 'password:', text: stars(pass) };
      if (active === 'again') return { label: 'repeat password:', text: stars(again) };
      return { label: reg ? 'new login:' : 'login:', text: user.value };
    },
    session: () => (state === 'shell' ? who() : 'none'),
    focus,
    scroll: () => scroll,
    scrollBy: (n) => scrollTo(scroll + n),
    clampScroll(max) {
      scroll = Math.min(scroll, Math.max(0, max));
    },
    destroy() {
      dead = true;
      queue.length = 0;
      link.disconnect();
      clearTimeout(lockTimer);
      clearInterval(countTimer);
      form.removeEventListener('submit', onSubmit);
      form.removeEventListener('keydown', onKey);
      form.removeEventListener('input', onInput);
      document.removeEventListener('keydown', onSkip);
      form.removeEventListener('focusin', onFocusIn);
      loginBtn.removeEventListener('click', onLoginBtn);
      regBtn.removeEventListener('click', onRegBtn);
      root.removeEventListener('pointerdown', onPoint);
      root.removeEventListener('click', onClick);
      form.remove();
      log.remove();
    },
  };
}
