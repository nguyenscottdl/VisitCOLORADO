import { test, ok, eq } from './run.js';
import { viewModel } from '../../src/uzi/model.js';

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 4000) => {
  const t0 = performance.now();
  while (!fn() && performance.now() - t0 < ms) await tick(10);
  return fn();
};

const NOW = Date.UTC(2026, 11, 16, 15, 30, 0);
const node = (name, server, ready = true) => ({ name, ready, heartbeat: '2026-12-16T15:29:58Z', version: 'v1.37.0', server });
const pod = (name, ip) => ({ name, ip, phase: 'Running', restarts: 0, started: '2026-12-16T15:19:00Z' });
function liveState() {
  const nodes = [node('desktop-control-plane', 'made-in-heaven'), node('desktop-worker', 'epitaph'), node('desktop-worker2', 'c-moon'), node('desktop-worker3', 'holy-diver', false)];
  return {
    online: true,
    api: true,
    kubelet: { online: true, nodes, ready: 3, total: 4 },
    servers: [
      { id: 'made-in-heaven', name: 'Made in Heaven', status: 'ready', replicas: 1, pod: pod('made-in-heaven-1', '10.244.0.5'), probeMs: 1.9, players: 0, max: 16, kubelet: nodes[0] },
      { id: 'epitaph', name: 'Epitaph', status: 'ready', replicas: 1, pod: pod('epitaph-1', '10.244.1.2'), probeMs: 2.2, players: 2, max: 16, kubelet: nodes[1] },
      { id: 'c-moon', name: 'C-Moon', status: 'stopped', replicas: 0, pod: null, probeMs: null, players: 0, max: 16, kubelet: nodes[2] },
      { id: 'holy-diver', name: 'Holy Diver', status: 'ready', replicas: 1, pod: pod('holy-diver-1', '10.244.3.3'), probeMs: 3.1, players: 0, max: 16, kubelet: nodes[3] },
    ],
    players: [
      { sid: 'sid-aaaa-0001', user: 'darkxwolf17', server: 'epitaph', ip: '10.22.139.238', mac: '10:6F:D9:9C:83:77', source: 'this PC · port-forward', since: NOW - 125000, ping: 23, rtt: 20.8 },
      { sid: 'sid-aaaa-0002', user: 'darkxwolf17', server: 'epitaph', ip: '127.0.0.1', mac: null, source: 'loopback · run uzi up for the MAC', since: NOW - 4000, ping: null, rtt: null },
    ],
    events: [
      { at: NOW - 60000, level: 'ok', text: 'Kubernetes API answering: 4/4 kubelets Ready' },
      { at: NOW - 5000, level: 'warn', text: 'C-Moon stopped (scaled to 0)' },
    ],
    host: { ip: '10.22.139.238', adapter: 'WiFi', at: '2026-12-16T15:19:00Z' },
    gate: { pod: 'uzi-gate-7c47', uptime: 600000 },
    at: NOW - 1000,
    now: NOW,
  };
}

test('uzi model: no answer from the gate is OFFLINE, four unknown servers, nobody', () => {
  const vm = viewModel(null, { gate: 'http://localhost:7070', now: NOW });
  eq(vm.chip, 'OFFLINE');
  eq(vm.chipState, 'offline');
  eq(vm.reachable, false);
  eq(vm.online, false);
  ok(vm.headline.includes('no answer from the gate at http://localhost:7070'), vm.headline);
  eq(vm.servers.map((s) => s.name).join(), 'Made in Heaven,Epitaph,C-Moon,Holy Diver');
  ok(vm.servers.every((s) => s.status === 'unknown' && s.statusText === 'UNKNOWN' && !s.canStart && !s.canStop), 'unknown');
  eq(vm.players.length, 0);
});

test('uzi model: a live cluster', () => {
  const vm = viewModel(liveState(), { now: NOW });
  eq(vm.chip, 'ONLINE');
  eq(vm.chipState, 'online');
  eq(vm.headline, '3/4 kubelets Ready · gate uzi-gate-7c47');
  const [mih, ep, cm, hd] = vm.servers;
  eq(ep.statusText, 'READY');
  eq(ep.load, '2/16');
  eq(ep.probe, '2.2 ms');
  eq(ep.node, 'desktop-worker');
  eq(ep.kubeletText, 'kubelet Ready');
  eq(ep.pod, 'epitaph-1 · 10.244.1.2');
  eq(ep.canStop, true);
  eq(ep.canStart, false);
  eq(cm.statusText, 'STOPPED');
  eq(cm.canStart, true);
  eq(cm.probe, '—');
  eq(hd.statusText, 'KUBELET DOWN', 'its node is not Ready');
  eq(hd.kubeletText, 'kubelet NOT READY');
  eq(mih.node, 'desktop-control-plane');
  const [a, b] = vm.players;
  eq(a.user, 'darkxwolf17');
  eq(a.serverName, 'Epitaph');
  eq(a.ip, '10.22.139.238');
  eq(a.mac, '10:6F:D9:9C:83:77');
  eq(a.source, 'this PC · port-forward');
  eq(a.ping, '23 ms');
  eq(a.since, '02:05');
  eq(b.ping, 'measuring…', 'no round trip yet');
  eq(b.mac, '—');
  eq(vm.events[0].text, 'C-Moon stopped (scaled to 0)', 'newest first');
  eq(vm.events[0].level, 'warn');
  ok(/^\d\d:\d\d:\d\d$/.test(vm.events[0].time), vm.events[0].time);
});

test('uzi model: says when the API answer is not fresh', () => {
  const s = liveState();
  s.apiAge = 6400;
  eq(viewModel(s, { now: NOW }).headline, '3/4 kubelets Ready · gate uzi-gate-7c47 · API slow: last answer 6 s ago');
  s.apiAge = 0;
  eq(viewModel(s, { now: NOW }).headline, '3/4 kubelets Ready · gate uzi-gate-7c47');
});

test('uzi model: a player from the internet shows a public IP and a MAC that is not visible; a bad public address is dropped', () => {
  const s = liveState();
  s.players.push({ sid: 'sid-aaaa-0003', user: 'far-away', server: 'epitaph', ip: '198.51.100.23', mac: null, source: 'internet · MAC not visible', since: NOW - 1000, ping: 80 });
  s.public = 'https://uzi.tail1234.ts.net';
  const vm = viewModel(s, { now: NOW });
  const far = vm.players.find((p) => p.user === 'far-away');
  eq(far.ip, '198.51.100.23');
  eq(far.mac, 'not visible');
  eq(vm.players.find((p) => p.sid === 'sid-aaaa-0002').mac, '—', 'a local player without a MAC stays a dash');
  eq(vm.public, 'https://uzi.tail1234.ts.net');
  for (const bad of ['javascript:alert(1)', 'http://uzi.example', 'https://a b', 42]) {
    s.public = bad;
    eq(viewModel(s, { now: NOW }).public, null, String(bad));
  }
});

test('uzi model: the gate answers but no kubelet is Ready', () => {
  const s = liveState();
  s.online = false;
  s.kubelet = { online: false, nodes: [], ready: 0, total: 4 };
  const vm = viewModel(s, { now: NOW });
  eq(vm.chip, 'KUBELET OFFLINE');
  eq(vm.chipState, 'offline');
  eq(vm.reachable, true);
  eq(vm.online, false);
});

test('uzi: Uzi Server Control lives in the terminal; the separate page is gone', async () => {
  for (const gone of ['/UziServerControl.html', '/src/uzi.js', '/src/uzi/api.js', '/src/uzi/panels.js', '/src/uzi/scene.js', '/src/styles/uzi.css']) {
    const r = await fetch(gone, { cache: 'no-store' });
    ok(r.status === 404 || !(await r.text()).trim(), `${gone} is gone`);
  }
  const vite = await (await fetch('/vite.config.js', { cache: 'no-store' })).text();
  ok(!vite.includes('UziServerControl'), 'vite builds no manager page');
  const ps = await (await fetch('/uzi/uzi.ps1', { cache: 'no-store' })).text();
  ok(ps.includes("'http://localhost:5173/Terminal.html'"), 'uzi open opens the terminal');
  ok(!ps.includes('UziServerControl'), 'and never the old page');
});
