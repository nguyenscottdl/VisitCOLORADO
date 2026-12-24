import { test, ok, eq } from './run.js';
import { layoutUzi, viewBox, WIDE } from '../../src/terminal/uzi-layout.js';
import { toAscii, createAsciiView } from '../../src/terminal/uzi-ascii.js';
import { createUziApp } from '../../src/terminal/uzi-app.js';
import { viewModel } from '../../src/uzi/model.js';
import { TONES } from '../../src/terminal/screen.js';

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 1500) => {
  const t0 = performance.now();
  while (!fn() && performance.now() - t0 < ms) await tick(5);
  return fn();
};
const text = (row) => row.map((s) => s[0]).join('');
const width = (row) => text(row).length;

// A gate state like /api/state answers
const STATE = () => ({
  online: true,
  api: true,
  apiAge: 0,
  now: 1_000_000,
  gate: { pod: 'uzi-gate-b4f4f6fb8-lbfw4' },
  kubelet: { online: true, ready: 4, total: 4 },
  servers: [
    { id: 'made-in-heaven', name: 'Made in Heaven', status: 'ready', players: 2, max: 16, probeMs: 3, replicas: 1, kubelet: { name: 'desktop-control-plane', ready: true }, pod: { name: 'mih-1', ip: '10.244.0.5', restarts: 0 } },
    { id: 'epitaph', name: 'Epitaph', status: 'ready', players: 0, max: 16, probeMs: 4, replicas: 1, kubelet: { name: 'desktop-worker', ready: true }, pod: { name: 'ep-1', ip: '10.244.1.5', restarts: 0 } },
    { id: 'c-moon', name: 'C-Moon', status: 'stopped', players: 0, max: 16, probeMs: null, replicas: 0, kubelet: { name: 'desktop-worker2', ready: true }, pod: null },
    { id: 'holy-diver', name: 'Holy Diver', status: 'down', players: 0, max: 16, probeMs: null, replicas: 1, kubelet: { name: 'desktop-worker3', ready: false }, pod: null },
  ],
  players: [
    { sid: 'sid-aaaaaaaa', user: 'darkxwolf17', server: 'made-in-heaven', ip: '10.22.139.238', mac: '10:6F:D9:9C:83:77', ping: 23, since: 1_000_000 - 134_000 },
    { sid: 'sid-bbbbbbbb', user: 'lain', server: 'made-in-heaven', ip: '10.22.139.238', mac: '10:6F:D9:9C:83:77', ping: null, since: 1_000_000 - 5_000 },
  ],
  events: [
    { at: 999_000, level: 'info', text: 'lain joined Made in Heaven from 10.22.139.238' },
    { at: 998_000, level: 'warn', text: 'C-Moon stopped (scaled to 0)' },
  ],
  host: { ip: '10.22.139.238', mac: '10:6F:D9:9C:83:77' },
});
const UI = (more = {}) => ({ focus: 'servers', server: 'made-in-heaven', player: null, armed: null, status: null, ended: null, ...more });
const model = () => viewModel(STATE(), { gate: 'http://localhost:7070' });
const lay = (cols, rows, ui = UI(), m = model(), view) => layoutUzi({ model: m, ui, cols, rows, clock: '16:42:07', who: 'darkxwolf17 · admin', view });

test('uzi layout: every row is the full width, framed like the terminal', () => {
  for (const [cols, rows] of [[128, 30], [96, 24], [44, 50], [40, 20]]) {
    const out = lay(cols, rows);
    eq(out.length, rows, `${cols}×${rows} rows`);
    out.forEach((r, i) => eq(width(r), cols, `${cols}×${rows} row ${i}: ${text(r)}`));
    ok(text(out[0]).startsWith('╔') && text(out[0]).endsWith('╗'), text(out[0]));
    ok(text(out.at(-1)).startsWith('╚') && text(out.at(-1)).endsWith('╝'), text(out.at(-1)));
    for (const r of out.slice(1, -1)) ok(/^[║╟]/.test(text(r)) && /[║╢]$/.test(text(r)), text(r));
    ok(text(out[0]).includes(cols >= 60 ? 'UZI SERVER CONTROL' : 'UZI'), text(out[0]));
    ok(text(out[0]).includes('16:42:07'), 'the clock');
  }
});

test('uzi layout: wide: the view on the left; servers, players and log on the right', () => {
  const out = lay(128, 30);
  const all = out.map(text).join('\n');
  const box = viewBox(128, 30);
  ok(128 >= WIDE && box.w > 30 && box.w < 70 && box.h === 24, JSON.stringify(box));
  ok(all.includes('● ONLINE · LOCAL ONLY · 4/4 kubelets Ready · gate uzi-gate-b4f4f6fb8-lbfw4'), all);
  ok(all.includes('darkxwolf17 · admin'), all);
  const row = (s) => out.map(text).find((l) => l.includes(s)) ?? '';
  ok(/▶ Made in Heaven\s+READY\s+2\/16\s+3 ms\s+desktop-control-plane/.test(row('Made in Heaven  ')), row('Made in Heaven  '));
  ok(/ {2}C-Moon\s+STOPPED\s+0\/16\s+—\s+desktop-worker2/.test(row('C-Moon ')), row('C-Moon '));
  ok(/Holy Diver\s+KUBELET DOWN/.test(row('Holy Diver')), row('Holy Diver'));
  ok(all.includes('PLAYERS · Made in Heaven (2)'), all);
  ok(/darkxwolf17\s+10\.22\.139\.238\s+10:6F:D9:9C:83:77\s+23 ms\s+02:14/.test(all), all);
  ok(/lain\s+10\.22\.139\.238\s+10:6F:D9:9C:83:77\s+measuring…\s+00:05/.test(all), all);
  ok(all.includes('LOG') && all.includes('lain joined Made in Heaven from 10.22.139.238'), all);
  const tones = Object.fromEntries(out.flat().map((s) => [s[0].trim(), s[1]]));
  eq(tones['▶'], 'gold', 'the selected row is marked in gold');
  eq(tones['KUBELET DOWN'], 'red');
  eq(tones.STOPPED, 'grey');
  ok(text(out.at(-1)).includes('[S] stop') && text(out.at(-1)).includes('[K] kick') && text(out.at(-1)).includes('[ESC] close'), text(out.at(-1)));
  eq(TONES.gold, '#ffd27a', 'gold like the game label');
});

test('uzi layout: the players of the picked server; nobody says so', () => {
  const ep = lay(128, 30, UI({ server: 'epitaph' })).map(text).join('\n');
  ok(ep.includes('PLAYERS · Epitaph (0)') && ep.includes('nobody is connected to Epitaph'), ep);
  ok(!ep.includes('darkxwolf17  '), 'no players from another server');
  const sel = lay(128, 30, UI({ focus: 'players', player: 'sid-bbbbbbbb' }));
  const lain = sel.find((r) => text(r).includes('lain'));
  ok(text(lain).includes('▶ lain'), text(lain));
  ok(text(sel.find((r) => text(r).includes('Made in Heaven  '))).includes('› Made in Heaven'), 'the server stays marked, dimmer');
  const start = lay(128, 30, UI({ server: 'c-moon' }));
  ok(text(start.at(-1)).includes('[S] start'), text(start.at(-1)));
});

test('uzi layout: narrow: stacked, and the address of each player still shows', () => {
  const out = lay(44, 50);
  const all = out.map(text).join('\n');
  const box = viewBox(44, 50);
  eq(box.w, 42);
  ok(box.h >= 8 && box.h <= 20, JSON.stringify(box));
  ok(/▶ Made in Heaven\s+READY\s+2\/16/.test(all), all);
  ok(all.includes('darkxwolf17') && all.includes('10.22.139.238 · 10:6F:D9:9C:83:77'), all);
  ok(/\[S\] stop/.test(text(out.at(-1))) && /\[ESC\]/.test(text(out.at(-1))), text(out.at(-1)));
  const servers = out.findIndex((r) => text(r).includes('SERVERS'));
  ok(servers > box.row + box.h - 1, 'the servers come under the view');
});

test('uzi layout: rows and action words can be tapped', () => {
  for (const [cols, rows] of [[128, 30], [44, 50]]) {
    const out = lay(cols, rows);
    const ids = out.hits.map((h) => h.id);
    for (const id of ['server:made-in-heaven', 'server:epitaph', 'server:c-moon', 'server:holy-diver', 'player:sid-aaaaaaaa', 'player:sid-bbbbbbbb', 'act:stop', 'act:kick', 'act:close', 'act:tab']) ok(ids.includes(id), `${cols}: ${id} in ${ids}`);
    for (const h of out.hits) {
      const word = text(out[h.row]).slice(h.col, h.end);
      if (h.id === 'server:epitaph') ok(word.includes('Epitaph'), word);
      if (h.id === 'player:sid-bbbbbbbb') ok(word.includes('lain'), word);
      if (h.id === 'act:close') ok(word.includes('ESC'), word);
      ok(h.end > h.col && h.end <= cols, `${h.id} ${h.col}-${h.end}`);
    }
  }
});

test('uzi layout: the headline says PUBLIC with the address in gold, or LOCAL ONLY, even when narrow', () => {
  const pub = viewModel({ ...STATE(), public: 'https://uzi.tail1234.ts.net' }, { gate: 'http://localhost:7070' });
  eq(pub.public, 'https://uzi.tail1234.ts.net');
  for (const cols of [128, 52]) {
    const head = lay(cols, 30, UI(), pub)[1];
    ok(text(head).includes('● ONLINE · PUBLIC uzi.tail1234.ts.net'), `${cols}: ${text(head)}`);
    eq(head.find((s) => s[0].includes('PUBLIC'))[1], 'gold');
  }
  const local = lay(128, 30)[1];
  eq(model().public, null);
  ok(text(local).includes('● ONLINE · LOCAL ONLY · 4/4 kubelets Ready'), text(local));
  eq(local.find((s) => s[0].includes('LOCAL ONLY'))[1], 'dim');
  ok(!text(lay(128, 30, UI(), viewModel(null))[1]).includes('LOCAL ONLY'), 'nothing to say without the gate');
});

test('uzi layout: a pressed action asks again; offline and ended say why', () => {
  const armed = lay(128, 30, UI({ armed: { action: 'stop', server: 'made-in-heaven', text: 'press S again to stop Made in Heaven · its 2 players drop · Esc cancels' } }));
  const line = armed.at(-2);
  ok(text(line).includes('press S again to stop Made in Heaven · its 2 players drop · Esc cancels'), text(line));
  eq(line.find((s) => s[0].includes('press S'))[1], 'gold');
  const done = lay(128, 30, UI({ status: { text: 'C-Moon started (scaled to 1)', tone: 'bright' } }));
  ok(text(done.at(-2)).includes('C-Moon started (scaled to 1)'), text(done.at(-2)));
  const off = lay(128, 30, UI(), viewModel(null, { gate: 'http://localhost:7070' })).map(text).join('\n');
  ok(off.includes('● OFFLINE · no answer from the gate at http://localhost:7070'), off);
  ok(/Epitaph\s+UNKNOWN/.test(off), off);
  const ended = lay(128, 30, UI({ ended: 'no-session' }));
  const e = ended.map(text).join('\n');
  ok(e.includes('SESSION ENDED') && e.includes('log in again in the terminal'), e);
  ok(!e.includes('Made in Heaven'), 'no cluster data');
  eq(ended.hits.map((h) => h.id).join(), 'act:close');
  ok(lay(128, 30, UI({ ended: 'admin-only' })).map(text).join('\n').includes('ADMIN ONLY'), 'a player token');
});

test('uzi layout: the 3D view rows land in the view box', () => {
  const box = viewBox(128, 30);
  const view = Array.from({ length: box.h }, (_, i) => [[(i === 2 ? '@' : '.').repeat(box.w), i === 2 ? 'bright' : 'dim']]);
  const out = lay(128, 30, UI(), model(), view);
  eq(text(out[box.row + 2]).slice(box.col, box.col + box.w), '@'.repeat(box.w));
  eq(text(out[box.row]).slice(box.col, box.col + box.w), '.'.repeat(box.w));
  eq(text(out[box.row]).charAt(box.col + box.w), '│', 'a rule between the view and the panels');
});

test('uzi ascii: pixels become characters by brightness, with red and gold kept', () => {
  // 4×2 cells from an 8×4 RGBA buffer, bottom row first like readPixels
  const pw = 8, ph = 4;
  const px = new Uint8Array(pw * ph * 4);
  const fill = (cx, cy, rgb) => {
    for (let y = cy * 2; y < cy * 2 + 2; y++)
      for (let x = cx * 2; x < cx * 2 + 2; x++) {
        const i = ((ph - 1 - y) * pw + x) * 4;
        px.set([...rgb, 255], i);
      }
  };
  fill(1, 0, [0, 90, 30]);
  fill(2, 0, [40, 255, 120]);
  fill(3, 0, [255, 40, 30]);
  fill(0, 1, [255, 210, 122]);
  const rows = toAscii(px, pw, ph, 4, 2);
  eq(rows.length, 2);
  rows.forEach((r) => eq(width(r), 4));
  const cell = (x, y) => {
    let at = 0;
    for (const [t, tone] of rows[y]) {
      if (x < at + t.length) return [t[x - at], tone];
      at += t.length;
    }
    return null;
  };
  eq(cell(0, 0)[0], ' ', 'black is empty');
  ok(cell(1, 0)[0] !== ' ' && cell(1, 0)[1] === 'dim', JSON.stringify(cell(1, 0)));
  eq(cell(2, 0)[1], 'bright');
  ok('#%@'.includes(cell(2, 0)[0]), cell(2, 0)[0]);
  eq(cell(3, 0)[1], 'red');
  eq(cell(0, 1)[1], 'gold');
});

// A gate for the app: /api/state, /api/kick and /api/scale, recording each call
function appGate() {
  const g = { state: STATE(), calls: [], reply: null, up: true };
  g.request = async (base, path, opts = {}) => {
    g.calls.push({ base, path, ...opts });
    if (!g.up) return null;
    if (g.reply) return g.reply;
    if (path === '/api/state') return g.state;
    return { ok: true };
  };
  g.count = (p) => g.calls.filter((c) => c.path === p).length;
  g.last = (p) => g.calls.filter((c) => c.path === p).at(-1);
  return g;
}
function appRig(more = {}) {
  const root = document.createElement('div');
  document.body.append(root);
  const g = appGate();
  const notes = [];
  const app = createUziApp({ root, token: 'tok-admin', base: () => 'http://localhost:7070', request: g.request, note: (t) => notes.push(t), pollMs: 30, view: null, ...more });
  const key = (k, init = {}) => {
    const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
    app.el.dispatchEvent(e);
    return e;
  };
  const screen = (cols = 128, rows = 30) => app.rows(cols, rows).map(text).join('\n');
  return { root, g, app, notes, key, screen, done: () => (app.close(), root.remove()) };
}

test('uzi app: asks the gate with the token, and shows what it says', async () => {
  const r = appRig();
  try {
    ok(await until(() => r.g.count('/api/state') >= 2), 'it keeps asking');
    eq(r.g.last('/api/state').token, 'tok-admin');
    eq(r.g.last('/api/state').base, 'http://localhost:7070');
    ok(await until(() => r.screen().includes('PLAYERS · Made in Heaven (2)')), r.screen());
    eq(document.activeElement, r.app.el, 'the app has the keys');
    eq(r.app.el.getAttribute('aria-label').startsWith('Uzi Server Control'), true);
    ok(r.notes[0].startsWith('Uzi Server Control open'), r.notes.join('|'));
  } finally {
    r.done();
  }
});

test('uzi app: arrows pick servers, Tab moves to their players, Esc closes', async () => {
  const r = appRig();
  try {
    await until(() => r.screen().includes('PLAYERS'));
    ok(r.key('ArrowDown').defaultPrevented);
    ok(r.screen().includes('▶ Epitaph'), r.screen());
    ok(r.notes.some((n) => n.startsWith('Epitaph: READY, 0/16 players')), r.notes.join('|'));
    r.key('ArrowDown');
    r.key('ArrowDown');
    r.key('ArrowDown');
    ok(r.screen().includes('▶ Holy Diver'), 'stops at the last');
    r.key('Home');
    ok(r.screen().includes('▶ Made in Heaven'), 'Home goes to the first');
    r.key('Tab');
    ok(r.screen().includes('▶ darkxwolf17'), r.screen());
    r.key('ArrowDown');
    ok(r.screen().includes('▶ lain'), r.screen());
    r.key('Tab', { shiftKey: true });
    ok(r.screen().includes('▶ Made in Heaven'), 'back to the servers');
    r.g.state = { ...STATE(), players: STATE().players.slice(0, 1) };
    r.key('Tab');
    r.key('ArrowDown');
    await until(() => !r.screen().includes('lain  '));
    ok(r.screen().includes('▶ darkxwolf17'), 'a player who left drops the pick to one who is there');
    let closed = null;
    r.app.closed.then((w) => (closed = w));
    r.key('Escape');
    await until(() => closed);
    eq(closed, 'closed');
    ok(!r.root.querySelector('.term-uzi'), 'its key target is gone');
    const n = r.g.count('/api/state');
    await tick(100);
    eq(r.g.count('/api/state'), n, 'no more asking');
  } finally {
    r.done();
  }
});

test('uzi app: the stop warning counts players in words; an empty server warns of nobody', async () => {
  const r = appRig();
  try {
    await until(() => r.screen().includes('PLAYERS'));
    r.key('ArrowDown');
    r.key('s');
    ok(r.screen().includes('press S again to stop Epitaph · nobody is on it · Esc cancels'), r.screen());
    r.key('Escape');
    r.g.state = { ...STATE(), players: STATE().players.slice(0, 1), servers: STATE().servers.map((s) => (s.id === 'made-in-heaven' ? { ...s, players: 1 } : s)) };
    r.key('ArrowUp');
    await until(() => !r.screen().includes('lain'));
    r.key('s');
    ok(r.screen().includes('press S again to stop Made in Heaven · its 1 player drops · Esc cancels'), r.screen());
  } finally {
    r.done();
  }
});

test('uzi app: S asks first, S again stops or starts the server, with the token', async () => {
  const r = appRig();
  try {
    await until(() => r.screen().includes('PLAYERS'));
    r.key('s');
    ok(r.screen().includes('press S again to stop Made in Heaven · its 2 players drop · Esc cancels'), r.screen());
    eq(r.g.count('/api/scale'), 0, 'nothing yet');
    r.key('Escape');
    ok(!r.screen().includes('press S again'), 'Esc cancels and stays open');
    r.key('S');
    r.key('S');
    ok(await until(() => r.g.count('/api/scale') === 1));
    const call = r.g.last('/api/scale');
    eq(JSON.stringify(call.body), JSON.stringify({ server: 'made-in-heaven', replicas: 0 }));
    eq(call.method, 'POST');
    eq(call.token, 'tok-admin');
    ok(await until(() => r.screen().includes('Made in Heaven stopping (scaled to 0)')), r.screen());
    r.key('ArrowDown');
    r.key('ArrowDown');
    r.key('s');
    r.key('s');
    ok(await until(() => r.g.count('/api/scale') === 2));
    eq(r.g.last('/api/scale').body.replicas, 1, 'a stopped server starts');
    r.key('ArrowDown');
    r.key('s');
    ok(r.screen().includes('Holy Diver cannot be stopped or started right now') || r.screen().includes('press S again to stop Holy Diver'), r.screen());
  } finally {
    r.done();
  }
});

test('uzi app: K on a player asks first, K again kicks; a refusal is shown', async () => {
  const r = appRig();
  try {
    await until(() => r.screen().includes('PLAYERS'));
    r.key('k');
    ok(r.screen().includes('pick a player first: Tab moves to the players'), r.screen());
    r.key('Tab');
    r.key('ArrowDown');
    r.key('k');
    ok(r.screen().includes('press K again to kick lain from Made in Heaven · Esc cancels'), r.screen());
    r.key('k');
    ok(await until(() => r.g.count('/api/kick') === 1));
    eq(JSON.stringify(r.g.last('/api/kick').body), JSON.stringify({ server: 'made-in-heaven', sid: 'sid-bbbbbbbb' }));
    eq(r.g.last('/api/kick').token, 'tok-admin');
    ok(await until(() => r.screen().includes('lain was kicked from Made in Heaven')), r.screen());
    r.g.reply = { ok: false, reason: 'gone' };
    r.key('k');
    r.key('k');
    ok(await until(() => r.screen().includes('kick refused: the server no longer knows this player')), r.screen());
  } finally {
    r.done();
  }
});

test('uzi app: an ended session or a player token says why, and acts on nothing', async () => {
  const r = appRig();
  try {
    r.g.reply = { ok: false, reason: 'no-session' };
    ok(await until(() => r.screen().includes('SESSION ENDED')), r.screen());
    r.key('s');
    r.key('s');
    eq(r.g.count('/api/scale'), 0);
    ok(r.notes.some((n) => n.includes('SESSION ENDED')), r.notes.join('|'));
  } finally {
    r.done();
  }
  const p = appRig();
  try {
    p.g.reply = { ok: false, reason: 'admin-only' };
    ok(await until(() => p.screen().includes('ADMIN ONLY')), p.screen());
  } finally {
    p.done();
  }
  const l = appRig();
  try {
    l.g.reply = { ok: false, reason: 'local-only' };
    ok(await until(() => l.screen().includes('THIS PC ONLY')), l.screen());
    ok(l.screen().includes('Uzi Server Control works only on the PC that runs the cluster'), l.screen());
    ok(l.notes.some((n) => n.includes('THIS PC ONLY')), l.notes.join('|'));
  } finally {
    l.done();
  }
  const o = appRig();
  try {
    o.g.up = false;
    ok(await until(() => o.screen().includes('● OFFLINE')), o.screen());
  } finally {
    o.done();
  }
});

test('uzi app: taps pick rows, and the action words work like their keys', async () => {
  const r = appRig();
  try {
    await until(() => r.screen().includes('PLAYERS'));
    r.app.tap('server:c-moon');
    ok(r.screen().includes('▶ C-Moon'), r.screen());
    r.app.tap('act:stop');
    ok(r.screen().includes('press S again to start C-Moon'), r.screen());
    r.app.tap('act:stop');
    ok(await until(() => r.g.count('/api/scale') === 1));
    r.app.tap('server:made-in-heaven');
    r.app.tap('player:sid-aaaaaaaa');
    ok(r.screen().includes('▶ darkxwolf17'), r.screen());
    r.app.tap('act:kick');
    ok(r.screen().includes('press K again to kick darkxwolf17'), r.screen());
    let closed = null;
    r.app.closed.then((w) => (closed = w));
    r.app.tap('act:close');
    ok(await until(() => closed === 'closed'), 'ESC closes');
  } finally {
    r.done();
  }
});

test('uzi ascii: the cluster in 3D, drawn in characters, with the server names over their towers', async () => {
  const view = await createAsciiView({ reduced: true, cellAspect: () => 0.48 });
  ok(view, 'this browser has WebGL');
  try {
    const m = model();
    const rows = view.render(m, 'epitaph', 60, 22, 1000);
    eq(rows.length, 22);
    rows.forEach((r, i) => eq(width(r), 60, `row ${i}`));
    const all = rows.map(text).join('\n');
    const ink = all.replace(/\s/g, '').length;
    ok(ink > 120, `enough drawn: ${ink} characters\n${all}`);
    for (const name of ['Heaven', 'Epitaph', 'C-Moon', 'Diver']) ok(all.includes(name), `${name}\n${all}`);
    const tones = new Set(rows.flat().map((s) => s[1]));
    ok(tones.has('red'), 'the down server is red');
    ok(tones.has('gold'), 'the picked server is gold');
    ok(tones.has('grey'), 'the stopped server is grey');
    const label = rows.flat().find((s) => s[0].includes('Epitaph'));
    eq(label[1], 'gold', 'the picked name');
    const wide = view.render(m, 'epitaph', 52, 24, 1040);
    ok(wide.map(text).join('').includes('Made in Heaven') || wide.map(text).join('').includes('Heaven'), 'names fit any width');
  } finally {
    view.dispose();
  }
  eq(await createAsciiView({ three: async () => { throw new Error('no three'); } }), null, 'no Three.js, no view');
});
