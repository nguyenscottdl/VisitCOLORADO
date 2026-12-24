import { test, ok, eq } from './run.js';
import { GATE_DEFAULT, gateUrl } from '../../src/uzi/gate.js';
import { PUBLIC_GATE } from '../../src/uzi/public-gate.js';
import { createLink, describe } from '../../src/terminal/net.js';
import { labelText, mountLinkLabel } from '../../src/terminal/link-label.js';
import { runBat } from '../../src/terminal/bat.js';
import { run as shellRun } from '../../src/terminal/shell.js';
import { initTerminal } from '../../src/terminal/terminal.js';
import { parseListing } from '../../src/terminal/fs.js';
import { createAuth } from '../../src/terminal/auth.js';
import { fakeAccounts } from './fake-accounts.js';

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 2000) => {
  const t0 = performance.now();
  while (!fn() && performance.now() - t0 < ms) await tick(5);
  return fn();
};

const SERVERS = [
  { id: 'made-in-heaven', name: 'Made in Heaven', status: 'ready', players: 0, max: 16, node: 'desktop-control-plane', kubelet: true },
  { id: 'epitaph', name: 'Epitaph', status: 'ready', players: 2, max: 16, node: 'desktop-worker', kubelet: true },
  { id: 'c-moon', name: 'C-Moon', status: 'stopped', players: 0, max: 16, node: 'desktop-worker2', kubelet: true },
  { id: 'holy-diver', name: 'Holy Diver', status: 'ready', players: 0, max: 16, node: 'desktop-worker3', kubelet: false },
];

// A gate in memory: flip up, kubelet, joinReply and beatReply to script it
function fakeGate() {
  const g = { up: true, kubelet: true, joinReply: null, beatReply: null, calls: [] };
  g.count = (path) => g.calls.filter((c) => c.path === path).length;
  g.last = (path) => g.calls.filter((c) => c.path === path).at(-1);
  g.fetch = async (url, init = {}) => {
    const path = new URL(url).pathname;
    g.calls.push({ url, path, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : null, auth: init.headers?.authorization ?? '' });
    if (!g.up) throw new TypeError('Failed to fetch');
    const json = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
    const body = g.calls.at(-1).body;
    if (path === '/api/health') return json({ ok: g.kubelet, kubelet: { online: g.kubelet, ready: g.kubelet ? 4 : 0, total: 4 } });
    if (path === '/api/servers') return json({ online: g.kubelet, servers: SERVERS });
    if (path === '/api/join') return json(g.joinReply ?? { ok: true, sid: body.sid, server: 'epitaph', name: 'Epitaph', node: 'desktop-worker', ip: '10.22.139.238', mac: '10:6F:D9:9C:83:77', source: 'this PC · port-forward' });
    if (path === '/api/beat') return json(g.beatReply ?? { ok: true, ping: 23 });
    if (path === '/api/leave') return json({ ok: true });
    return new Response('{}', { status: 404 });
  };
  return g;
}
const linkFor = (g, o = {}) => createLink({ base: () => 'http://127.0.0.1:7070', fetch: g.fetch, beatMs: 20, retryMs: 30, ...o });

test('net: the gate is localhost:7070, and ?gate= may only point at this machine', () => {
  eq(GATE_DEFAULT, 'http://localhost:7070');
  eq(gateUrl(''), 'http://localhost:7070');
  eq(gateUrl('?gate=http://127.0.0.1:9/'), 'http://127.0.0.1:9');
  eq(gateUrl('?quick&gate=http%3A%2F%2Flocalhost%3A7171'), 'http://localhost:7171');
  eq(gateUrl('?gate=https://evil.example'), GATE_DEFAULT, 'another host is ignored');
  eq(gateUrl('?gate=javascript:alert(1)'), GATE_DEFAULT);
});

test('net: a page away from this PC uses the public gate once there is one; this PC keeps localhost', () => {
  const pub = 'https://uzi.tail1234.ts.net';
  const away = { host: 'visitcolorado.example', publicGate: pub };
  eq(gateUrl('', away), pub);
  eq(gateUrl('', { ...away, publicGate: null }), GATE_DEFAULT, 'no public gate yet');
  eq(gateUrl('?gate=https://evil.example', away), pub, 'another host is ignored');
  eq(gateUrl('', { host: 'localhost', publicGate: pub }), GATE_DEFAULT);
  eq(gateUrl('', { host: '127.0.0.1', publicGate: pub }), GATE_DEFAULT);
  eq(gateUrl(`?gate=${encodeURIComponent(pub)}/`, { host: 'localhost', publicGate: pub }), pub, 'this PC may try the public door');
  eq(gateUrl('?gate=https://uzi.other.ts.net', { host: 'localhost', publicGate: pub }), GATE_DEFAULT, 'only that public door');
  ok(PUBLIC_GATE === null || /^https:\/\/[\w.-]+$/.test(PUBLIC_GATE), `PUBLIC_GATE is null or an https origin: ${PUBLIC_GATE}`);
});

test('net: an unreachable gate refuses the join and asks for nothing else', async () => {
  const g = fakeGate();
  g.up = false;
  const link = linkFor(g);
  const r = await link.connect({ user: 'darkxwolf17', server: 'epitaph', retry: false });
  eq(r.ok, false);
  eq(r.reason, 'unreachable');
  eq(link.state().status, 'offline');
  eq(g.count('/api/join'), 0, 'no join sent');
  ok(/cannot be reached/.test(describe('unreachable')), describe('unreachable'));
});

test('net: a kubelet that is not Ready refuses the join', async () => {
  const g = fakeGate();
  g.kubelet = false;
  const link = linkFor(g);
  const r = await link.connect({ user: 'darkxwolf17', server: 'auto', retry: false });
  eq(r.reason, 'kubelet-offline');
  eq(g.count('/api/join'), 0);
  eq(link.state().reason, 'kubelet-offline');
});

test('net: join, then heartbeats carry the measured round trip and bring back the ping', async () => {
  const g = fakeGate();
  const link = linkFor(g);
  try {
    const r = await link.connect({ user: 'darkxwolf17', server: 'epitaph' });
    eq(r.ok, true);
    eq(g.last('/api/join').body.user, 'darkxwolf17');
    eq(g.last('/api/join').body.server, 'epitaph');
    const s = link.state();
    eq(s.status, 'connected');
    eq(s.server.name, 'Epitaph');
    eq(s.ip, '10.22.139.238');
    eq(s.mac, '10:6F:D9:9C:83:77');
    ok(await until(() => g.count('/api/beat') >= 2), 'beats');
    const beat = g.last('/api/beat').body;
    eq(beat.sid, g.last('/api/join').body.sid);
    eq(beat.server, 'epitaph');
    ok(Number.isFinite(beat.rtt) && beat.rtt >= 0, `rtt ${beat.rtt}`);
    ok(await until(() => link.state().ping === 23), 'ping from the gate');
  } finally {
    link.disconnect();
  }
});

test('net: two missed heartbeats drop the link, and it comes back while wanted', async () => {
  const g = fakeGate();
  const link = linkFor(g);
  try {
    await link.connect({ user: 'darkxwolf17', server: 'epitaph' });
    g.up = false;
    ok(await until(() => link.state().status === 'offline'), 'drops');
    eq(link.state().reason, 'link-lost');
    eq(link.state().server, null);
    g.up = true;
    ok(await until(() => link.state().status === 'connected'), 'reconnects');
  } finally {
    link.disconnect();
  }
});

test('net: the gate dropping the player is reported, and a kick is final', async () => {
  const g = fakeGate();
  const link = linkFor(g);
  try {
    await link.connect({ user: 'darkxwolf17', server: 'epitaph' });
    g.beatReply = { ok: false, reason: 'kicked' };
    ok(await until(() => link.state().status === 'offline'), 'dropped');
    eq(link.state().reason, 'kicked');
    const joins = g.count('/api/join');
    await tick(120);
    eq(g.count('/api/join'), joins, 'no rejoin after a kick');
  } finally {
    link.disconnect();
  }
});

test('net: offline at the start keeps trying until the kubelet is back; disconnect leaves', async () => {
  const g = fakeGate();
  g.kubelet = false;
  const link = linkFor(g);
  try {
    const r = await link.connect({ user: 'darkxwolf17', server: 'epitaph' });
    eq(r.reason, 'kubelet-offline');
    g.kubelet = true;
    ok(await until(() => link.state().status === 'connected'), 'joins once the kubelet is Ready');
    const sid = g.last('/api/join').body.sid;
    link.disconnect();
    eq(link.state().status, 'offline');
    ok(await until(() => g.count('/api/leave') === 1), 'leave sent');
    eq(g.last('/api/leave').body.sid, sid);
    eq(g.last('/api/leave').body.server, 'epitaph');
    const n = g.calls.length;
    await tick(100);
    eq(g.calls.length, n, 'quiet after disconnect');
  } finally {
    link.disconnect();
  }
});

test('label: gold text reads offline or connected to the server', () => {
  eq(labelText({ status: 'offline' }), 'offline');
  eq(labelText({ status: 'connecting' }), 'connecting…');
  eq(labelText({ status: 'connected', server: { id: 'c-moon', name: 'C-Moon' } }), 'connected to C-Moon');
});

test('label: follows the link inside the view and goes away', async () => {
  const g = fakeGate();
  const link = linkFor(g);
  const view = document.createElement('div');
  const label = mountLinkLabel(view, link);
  try {
    const el = view.querySelector('.term-game__link');
    ok(el, 'mounted');
    eq(el.getAttribute('role'), 'status');
    eq(el.textContent, 'offline');
    await link.connect({ user: 'darkxwolf17', server: 'epitaph' });
    eq(el.textContent, 'connected to Epitaph');
    eq(el.dataset.state, 'connected');
    link.disconnect();
    eq(el.textContent, 'offline');
  } finally {
    label.dispose();
    link.disconnect();
  }
  ok(!view.querySelector('.term-game__link'), 'removed');
});

test('bat: connect %1 takes the word after the file name', () => {
  const bat = '@echo off\necho CYN // singularity drive online\nconnect %1\nstart singularity\n';
  const a = runBat(bat, ['holy']);
  eq(a.connect, 'holy-diver');
  eq(a.start.join(), 'singularity');
  eq(runBat(bat, []).connect, 'auto');
  eq(runBat(bat).connect, 'auto');
  const bad = runBat(bat, ['doom']);
  eq(bad.connect, null);
  eq(bad.start.length, 0, 'an unknown server stops the bat');
  ok(bad.out.some((l) => l.startsWith("connect: unknown server 'doom'")), bad.out.join('|'));
  eq(runBat('start singularity').connect, null, 'no connect line, no connection');
});

const BAT = '@echo off\r\necho CYN // singularity drive online\r\nconnect %1\r\nstart singularity\r\n';
const fs = {
  list: async () => parseListing([{ path: 'cyn.bat', size: BAT.length }]),
  readText: async () => ({ text: BAT, binary: false }),
  url: (p) => p,
};
const text = (r) => r.out.map((l) => (typeof l === 'string' ? l : l.map((s) => s[0]).join('')));

test('shell: run cyn.bat <server> asks for that server', async () => {
  const r = await shellRun('run cyn.bat epitaph', { user: 'darkxwolf17', fs, cwd: '' });
  eq(r.action, 'start');
  eq(r.connect, 'epitaph');
  eq((await shellRun('run cyn.bat', { user: 'darkxwolf17', fs, cwd: '' })).connect, 'auto');
});

test('shell: servers lists the four with their kubelets, or says offline', async () => {
  const g = fakeGate();
  const net = linkFor(g);
  const on = text(await shellRun('servers', { user: 'darkxwolf17', net }));
  const all = on.join('\n');
  for (const id of ['made-in-heaven', 'epitaph', 'c-moon', 'holy-diver']) ok(all.includes(id), `${id}: ${all}`);
  ok(on.some((l) => /epitaph\s+ready\s+2\/16\s+desktop-worker\b/.test(l)), all);
  ok(on.some((l) => /c-moon\s+stopped/.test(l)), all);
  ok(on.some((l) => /holy-diver\s+ready.*kubelet not Ready/.test(l)), all);
  g.up = false;
  const off = text(await shellRun('servers', { user: 'darkxwolf17', net }));
  ok(/OFFLINE/.test(off[0]), off.join('|'));
  ok(off.includes('no player can connect while the kubelet is offline'), off.join('|'));
});

test('shell: Uzi Server Control is run uzi.bat now; help lists it for the admin only', () => {
  eq(shellRun('uzi', { user: 'darkxwolf17', role: 'admin' }).out.join(), 'uzi: command not found');
  const admin = shellRun('help', { user: 'darkxwolf17', role: 'admin' }).out.join('\n');
  ok(/\n {2}servers /.test(admin), admin);
  ok(admin.includes('run cyn.bat [server]'), admin);
  ok(admin.includes('  run uzi.bat   Uzi Server Control (admin)'), admin);
  const player = shellRun('help', { user: 'lain', role: 'player' }).out.join('\n');
  ok(!player.includes('uzi'), player);
  ok(player.includes('run cyn.bat [server]'), player);
});

test('net: every call carries the session token; an ended session is final', async () => {
  const g = fakeGate();
  let token = 'tok-abc';
  const link = linkFor(g, { token: () => token });
  await link.connect({ user: 'lain', server: 'epitaph' });
  ok(await until(() => g.count('/api/beat') >= 1), 'beats');
  for (const c of g.calls) eq(c.auth, 'Bearer tok-abc', c.path);
  link.disconnect();
  g.joinReply = { ok: false, reason: 'no-session' };
  token = null;
  const r = await link.connect({ user: 'lain', server: 'epitaph' });
  eq(r.reason, 'no-session');
  eq(g.last('/api/join').auth, '', 'no token, no header');
  ok(/log in again/.test(describe('no-session')), describe('no-session'));
  await tick(80);
  eq(g.count('/api/join'), 2, 'no retry once the session has ended');
  link.disconnect();
});

async function rig(opts = {}) {
  const root = document.createElement('div');
  document.body.append(root);
  const went = [];
  const accounts = fakeAccounts();
  const storage = { getItem: () => null, setItem() {}, removeItem() {} };
  const auth = createAuth({ base: () => 'http://localhost:7070', fetch: accounts.fetch, storage });
  const t = initTerminal(root, { storage, auth, go: (u) => went.push(u), fs, ...opts });
  const $ = (s) => root.querySelector(s);
  const type = (sel, v) => {
    $(sel).value = v;
    $(sel).dispatchEvent(new Event('input', { bubbles: true }));
  };
  const key = (sel, k) => $(sel).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  key('#termLogin', 'Enter');
  type('#termUser', 'darkxwolf17');
  key('#termUser', 'Enter');
  type('#termPass', 'test-admin-pass-1');
  key('#termPass', 'Enter');
  await until(() => t.state() === 'shell');
  return {
    t,
    went,
    enter(line) {
      type('#termCmd', line);
      key('#termCmd', 'Enter');
    },
    body: () => t.body().map((r) => r.map((s) => s[0]).join('')).join('\n'),
    done() {
      t.destroy();
      root.remove();
    },
  };
}
const viewRig = () => {
  const v = { el: document.createElement('div') };
  v.closed = new Promise((res) => (v.close = res));
  return v;
};

test('flow: run cyn.bat joins the server and the game shows it in gold', async () => {
  const g = fakeGate();
  const link = linkFor(g);
  const v = viewRig();
  const r = await rig({ link, launch: async () => ({ ok: true, el: v.el, closed: v.closed }) });
  try {
    r.enter('run cyn.bat epitaph');
    ok(await until(() => v.el.querySelector('.term-game__link')?.textContent === 'connected to Epitaph'), v.el.textContent);
    ok(await until(() => r.body().includes('cyn: connected to Epitaph on desktop-worker · ip 10.22.139.238 · mac 10:6F:D9:9C:83:77')), r.body());
    v.close(null);
    ok(await until(() => g.count('/api/leave') === 1), 'leaves when the game closes');
    ok(await until(() => r.body().includes('cyn: left Epitaph')), r.body());
    ok(!v.el.querySelector('.term-game__link'), 'label removed');
  } finally {
    r.done();
    link.disconnect();
  }
});

test('flow: kubelet offline: the game opens, the label says offline, nobody joins', async () => {
  const g = fakeGate();
  g.up = false;
  const link = linkFor(g);
  const v = viewRig();
  const r = await rig({ link, launch: async () => ({ ok: true, el: v.el, closed: v.closed }) });
  try {
    r.enter('run cyn.bat');
    ok(await until(() => r.body().includes('cyn: OFFLINE · the kubelet cannot be reached · not connected to any server')), r.body());
    eq(v.el.querySelector('.term-game__link').textContent, 'offline');
    eq(g.count('/api/join'), 0);
    v.close(null);
    ok(await until(() => r.body().includes('cyn.bat: singularity closed')), r.body());
  } finally {
    r.done();
    link.disconnect();
  }
});

test('flow: no WebGL means no game and no join', async () => {
  const g = fakeGate();
  const link = linkFor(g);
  const r = await rig({ link, launch: async () => ({ ok: false, reason: 'nogl' }) });
  try {
    r.enter('run cyn.bat epitaph');
    ok(await until(() => r.body().includes('cyn.bat: the singularity needs WebGL; this browser has none')), r.body());
    await tick(50);
    eq(g.count('/api/join'), 0);
  } finally {
    r.done();
  }
});

test('flow: closing the terminal leaves the server', async () => {
  const g = fakeGate();
  const link = linkFor(g);
  const v = viewRig();
  const r = await rig({ link, launch: async () => ({ ok: true, el: v.el, closed: v.closed }) });
  r.enter('run cyn.bat epitaph');
  ok(await until(() => link.state().status === 'connected'), 'connected');
  r.done();
  ok(await until(() => g.count('/api/leave') === 1), 'leave on destroy');
});

test('page: the shipped cyn.bat joins the named server and starts the game', async () => {
  const bat = await (await fetch('/Assets/Terminal/cyn.bat', { cache: 'no-store' })).text();
  const r = runBat(bat, ['c-moon']);
  eq(r.connect, 'c-moon');
  eq(r.start.join(), 'singularity');
  eq(r.out[0], 'CYN // singularity drive online');
  eq(runBat(bat, []).connect, 'auto');
});

test('page: the gold label sits in the top right of the game, under the close button', async () => {
  const f = document.createElement('iframe');
  f.style.cssText = 'width:800px;height:500px;border:0';
  f.src = '/Terminal.html?quick&gate=http://127.0.0.1:9';
  document.body.append(f);
  try {
    ok(await until(() => f.contentDocument?.querySelector('#termCmd'), 8000), 'the terminal loads');
    const doc = f.contentDocument;
    const game = doc.createElement('div');
    game.className = 'term-game';
    game.innerHTML = '<button type="button" class="term-game__close mono">✕ esc</button><p class="term-game__link mono">connected to Holy Diver</p>';
    doc.body.append(game);
    const label = game.querySelector('.term-game__link');
    const cs = f.contentWindow.getComputedStyle(label);
    eq(cs.color, 'rgb(255, 210, 122)', 'gold');
    eq(cs.position, 'absolute');
    const r = label.getBoundingClientRect();
    const close = game.querySelector('.term-game__close').getBoundingClientRect();
    ok(r.right > 800 - 80 && r.right <= 800, `right edge ${r.right}`);
    ok(r.top >= close.bottom, `below the close button: ${r.top} vs ${close.bottom}`);
    ok(r.top < 90, `near the top: ${r.top}`);
    game.remove();
  } finally {
    f.remove();
  }
});

test('flow: the view learns the connected server name through where()', async () => {
  const g = fakeGate();
  const link = linkFor(g);
  const v = viewRig();
  let ctx = null;
  let first;
  const r = await rig({
    link,
    launch: async (name, c) => {
      ctx = c;
      first = c.where?.();
      return { ok: true, el: v.el, closed: v.closed };
    },
  });
  try {
    r.enter('run cyn.bat epitaph');
    ok(await until(() => ctx), 'launched');
    eq(typeof ctx.where, 'function');
    eq(first, null, 'nobody is connected while the view opens');
    ok(await until(() => ctx.where() === 'Epitaph'), `where() ${ctx.where()}`);
    v.close(null);
    ok(await until(() => g.count('/api/leave') === 1), 'left');
    eq(ctx.where(), null, 'null once left');
  } finally {
    r.done();
    link.disconnect();
  }
});

test('flow: a player connecting sees no address, MAC or node', async () => {
  const g = fakeGate();
  g.joinReply = { ok: true, sid: 'p-1', server: 'epitaph', name: 'Epitaph' };
  const link = linkFor(g);
  const v = viewRig();
  const r = await rig({ link, launch: async () => ({ ok: true, el: v.el, closed: v.closed }) });
  try {
    r.enter('run cyn.bat epitaph');
    ok(await until(() => r.body().includes('cyn: connected to Epitaph')), r.body());
    const line = r.body().split('\n').find((l) => l.includes('cyn: connected to Epitaph')) ?? '';
    ok(!/ ip |mac|desktop-worker|\?/.test(line), line);
    v.close(null);
  } finally {
    r.done();
    link.disconnect();
  }
});
