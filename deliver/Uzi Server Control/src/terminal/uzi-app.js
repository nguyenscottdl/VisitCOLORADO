// Uzi Server Control as a terminal app: polls the gate with the admin's token, keys and taps act on the cluster

import { gateUrl, request as gateRequest } from '../uzi/gate.js';
import { viewModel } from '../uzi/model.js';
import { SERVERS } from '../../uzi/pods/logic.js';
import { layoutUzi, viewBox } from './uzi-layout.js';
import { describe } from './net.js';

const ARM_MS = 5000;
const pad = (n) => String(n).padStart(2, '0');
const clockOf = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const HELP = 'Uzi Server Control open. Arrows pick a server, Tab moves to its players, S stops or starts it, K kicks a player, Escape closes.';
const ENDED = {
  'no-session': 'SESSION ENDED · log in again in the terminal',
  'admin-only': 'ADMIN ONLY · Uzi Server Control answers only to the admin account',
  'local-only': 'THIS PC ONLY · Uzi Server Control works only on the PC that runs the cluster',
};

export function createUziApp({
  root,
  token,
  base = () => gateUrl(),
  request = gateRequest,
  note = () => {},
  onChange = () => {},
  tick,
  pollMs = 1000,
  view = null,
  now = () => new Date(),
  who = '',
}) {
  const el = document.createElement('div');
  el.className = 'term-uzi';
  el.tabIndex = 0;
  el.setAttribute('role', 'application');
  el.setAttribute('aria-label', `Uzi Server Control: arrows pick a server, Tab moves to its players, S stops or starts, K kicks, Escape closes`);
  root.append(el);

  let model = { ...viewModel(null, { gate: base() }), chip: 'CONNECTING', headline: `asking the gate at ${base()} …` };
  const ui = { focus: 'servers', server: SERVERS[0].id, player: null, armed: null, status: null, ended: null };
  let last = null;
  let done = false;
  let inflight = false;
  let armTimer = 0;
  let finish;
  const closed = new Promise((res) => (finish = res));

  const changed = () => onChange();
  const server = () => model.servers.find((s) => s.id === ui.server) ?? null;
  const playersOf = () => model.players.filter((p) => p.server === ui.server);
  const player = () => playersOf().find((p) => p.sid === ui.player) ?? null;

  // keeps the picks on things that still exist
  function settle() {
    if (!model.servers.some((s) => s.id === ui.server)) ui.server = model.servers[0]?.id ?? SERVERS[0].id;
    const ps = playersOf();
    if (ui.focus === 'players') {
      if (!ps.length) {
        ui.focus = 'servers';
        ui.player = null;
      } else if (!ps.some((p) => p.sid === ui.player)) ui.player = ps[0].sid;
    }
  }

  async function poll() {
    if (done || inflight) return;
    inflight = true;
    const r = await request(base(), '/api/state', { token, timeout: 2500 });
    inflight = false;
    if (done) return;
    if (r && r.ok === false) {
      const ended = ENDED[r.reason] ? r.reason : null;
      if (ended && ui.ended !== ended) {
        ui.armed = null;
        note(ENDED[ended]);
      }
      if (ended) ui.ended = ended;
    } else {
      ui.ended = null;
      model = viewModel(r, { gate: base(), now: now().getTime() });
      settle();
    }
    changed();
  }

  function disarm() {
    ui.armed = null;
    clearTimeout(armTimer);
  }

  function arm(armed) {
    disarm();
    ui.armed = armed;
    note(armed.text);
    armTimer = setTimeout(() => {
      ui.armed = null;
      changed();
    }, ARM_MS);
  }

  function say(text, tone) {
    ui.status = { text, tone };
    note(text);
  }

  function announce() {
    if (ui.focus === 'servers') {
      const s = server();
      if (s) note(`${s.name}: ${s.statusText}, ${s.load} players`);
    } else {
      const p = player();
      if (p) note(`${p.user} on ${p.serverName}: ${p.ip}, ${p.mac}, ${p.ping}`);
    }
  }

  function move(to) {
    disarm();
    ui.status = null;
    if (ui.focus === 'servers') {
      const ids = model.servers.map((s) => s.id);
      const i = ids.indexOf(ui.server);
      ui.server = ids[Math.max(0, Math.min(ids.length - 1, to(i, ids.length)))] ?? ui.server;
    } else {
      const ids = playersOf().map((p) => p.sid);
      const i = ids.indexOf(ui.player);
      ui.player = ids[Math.max(0, Math.min(ids.length - 1, to(i, ids.length)))] ?? ui.player;
    }
    announce();
  }

  function swap() {
    disarm();
    if (ui.focus === 'players') {
      ui.focus = 'servers';
      ui.player = null;
    } else {
      const ps = playersOf();
      if (!ps.length) return say(`nobody is connected to ${server()?.name ?? 'this server'}`, 'dim');
      ui.focus = 'players';
      ui.player = ps[0].sid;
      ui.status = null;
    }
    announce();
  }

  async function scale(s, replicas) {
    say(`${replicas ? 'starting' : 'stopping'} ${s.name} …`, 'dim');
    changed();
    const r = await request(base(), '/api/scale', { method: 'POST', body: { server: s.id, replicas }, token, timeout: 8000 });
    if (done) return;
    if (r?.ok) say(`${s.name} ${replicas ? 'starting (scaled to 1)' : 'stopping (scaled to 0)'}`, 'bright');
    else say(`${replicas ? 'start' : 'stop'} refused: ${r ? describe(r.reason) : 'the gate cannot be reached'}`, 'red');
    changed();
    poll();
  }

  async function kick(p) {
    say(`kicking ${p.user} …`, 'dim');
    changed();
    const r = await request(base(), '/api/kick', { method: 'POST', body: { server: p.server, sid: p.sid }, token, timeout: 4000 });
    if (done) return;
    if (r?.ok) say(`${p.user} was kicked from ${p.serverName}`, 'bright');
    else say(`kick refused: ${r ? describe(r.reason) : 'the gate cannot be reached'}`, 'red');
    changed();
    poll();
  }

  // S: stop a running server or start a stopped one, after a second press
  function pressS() {
    if (ui.ended) return;
    const s = server();
    if (!s || (!s.canStop && !s.canStart)) return say(`${s?.name ?? 'that server'} cannot be stopped or started right now`, 'red');
    const replicas = s.canStop ? 0 : 1;
    if (ui.armed?.action === 'scale' && ui.armed.server === s.id) {
      disarm();
      return scale(s, replicas);
    }
    const drop = s.players === 1 ? 'its 1 player drops' : s.players ? `its ${s.players} players drop` : 'nobody is on it';
    arm({ action: 'scale', server: s.id, text: replicas ? `press S again to start ${s.name} · Esc cancels` : `press S again to stop ${s.name} · ${drop} · Esc cancels` });
  }

  // K: kick the picked player, after a second press
  function pressK() {
    if (ui.ended) return;
    const p = ui.focus === 'players' ? player() : null;
    if (!p) return say('pick a player first: Tab moves to the players', 'dim');
    if (ui.armed?.action === 'kick' && ui.armed.sid === p.sid) {
      disarm();
      return kick(p);
    }
    arm({ action: 'kick', sid: p.sid, text: `press K again to kick ${p.user} from ${p.serverName} · Esc cancels` });
  }

  function close() {
    if (done) return;
    done = true;
    clearInterval(timer);
    disarm();
    el.removeEventListener('keydown', onKey);
    el.remove();
    finish('closed');
  }

  const KEYS = {
    ArrowUp: () => move((i) => i - 1),
    ArrowDown: () => move((i) => i + 1),
    Home: () => move(() => 0),
    End: () => move((i, n) => n - 1),
    Tab: swap,
    s: pressS,
    S: pressS,
    k: pressK,
    K: pressK,
    Escape: () => (ui.armed ? disarm() : close()),
  };
  function onKey(e) {
    const fn = KEYS[e.key];
    if (!fn || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    tick?.();
    fn();
    changed();
  }
  el.addEventListener('keydown', onKey);

  const timer = setInterval(poll, pollMs);
  poll();
  el.focus({ preventScroll: true });
  note(HELP);

  // a dim line where the 3D view would be
  const placeholder = (w, h) => Array.from({ length: h }, (_, i) => (i === Math.floor(h / 2) ? [[' cluster view: no WebGL here'.slice(0, w), 'dim']] : []));

  return {
    el,
    closed,
    rows(cols, rows) {
      const box = viewBox(cols, rows);
      let v = null;
      if (!ui.ended && box.w > 0 && box.h > 0) v = (view && view.render(model, ui.server, box.w, box.h, performance.now())) || placeholder(box.w, box.h);
      last = layoutUzi({ model, ui, cols, rows, clock: clockOf(now()), who, view: v });
      return last;
    },
    hits: () => last?.hits ?? [],
    tap(id) {
      tick?.();
      const [kind, value] = String(id).split(':');
      if (kind === 'server' && !ui.ended) {
        disarm();
        ui.focus = 'servers';
        ui.server = value;
        ui.player = null;
        ui.status = null;
        announce();
      } else if (kind === 'player' && !ui.ended) {
        disarm();
        ui.focus = 'players';
        ui.player = value;
        ui.status = null;
        announce();
      } else if (id === 'act:stop') pressS();
      else if (id === 'act:kick') pressK();
      else if (id === 'act:tab') swap();
      else if (id === 'act:close') close();
      changed();
    },
    focus: () => el.focus({ preventScroll: true }),
    close,
  };
}
