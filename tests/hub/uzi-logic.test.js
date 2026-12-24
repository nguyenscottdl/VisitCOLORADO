import { test, ok, eq } from './run.js';
import { SERVERS, MAX_PLAYERS, resolveServer, nodeStatus, kubeletFrom, serverStates, admit, identify, totalPing, allowedOrigin, cleanName, serverAddress, lastGood, API_GRACE_MS, checkNewAccount, PASS_MIN, PASS_MAX, joinReply } from '../../uzi/pods/logic.js';

const node = (ready, extra = {}, name = 'docker-desktop', server) => ({
  metadata: { name, labels: server ? { 'uzi/server': server } : {} },
  status: {
    nodeInfo: { kubeletVersion: 'v1.34.1' },
    conditions: [
      { type: 'MemoryPressure', status: 'False' },
      { type: 'Ready', status: ready, lastHeartbeatTime: '2026-12-16T17:00:00Z' },
    ],
  },
  ...extra,
});
const up = { online: true };
const srv = (id, status, players = 0, probeMs = 2) => ({ id, name: SERVERS.find((s) => s.id === id).name, status, players, max: MAX_PLAYERS, probeMs });
const all = (status = 'ready') => SERVERS.map((s) => srv(s.id, status));

test('uzi logic: the four servers, in order', () => {
  eq(SERVERS.map((s) => s.id).join(), 'made-in-heaven,epitaph,c-moon,holy-diver');
  eq(SERVERS.map((s) => s.name).join(), 'Made in Heaven,Epitaph,C-Moon,Holy Diver');
  eq(MAX_PLAYERS, 16);
});

test('uzi logic: server names resolve loosely', () => {
  eq(resolveServer('Epitaph'), 'epitaph');
  eq(resolveServer('holy diver'), 'holy-diver');
  eq(resolveServer('C_Moon'), 'c-moon');
  eq(resolveServer('made'), 'made-in-heaven');
  eq(resolveServer(''), 'auto');
  eq(resolveServer(undefined), 'auto');
  eq(resolveServer('auto'), 'auto');
  eq(resolveServer('ep'), null, 'too short to guess');
  eq(resolveServer('doom'), null);
});

test('uzi logic: node Ready is the kubelet heartbeat', () => {
  const s = nodeStatus(node('True'));
  eq(s.name, 'docker-desktop');
  eq(s.ready, true);
  eq(s.version, 'v1.34.1');
  eq(s.heartbeat, '2026-12-16T17:00:00Z');
  eq(nodeStatus(node('False')).ready, false);
  eq(nodeStatus(node('Unknown')).ready, false);
  eq(nodeStatus({ metadata: { name: 'x' }, status: {} }).ready, false, 'no conditions');
  eq(nodeStatus(node('True', {}, 'desktop-worker', 'epitaph')).server, 'epitaph');
  eq(nodeStatus(node('True')).server, null);
});

test('uzi logic: the cluster is online while its API answers and a kubelet is Ready', () => {
  const k = kubeletFrom([node('True', {}, 'desktop-control-plane', 'made-in-heaven'), node('Unknown', {}, 'desktop-worker', 'epitaph')]);
  eq(k.online, true);
  eq(k.nodes.map((n) => `${n.name}:${n.ready}`).join(), 'desktop-control-plane:true,desktop-worker:false');
  eq(k.ready, 1);
  eq(k.total, 2);
  eq(kubeletFrom([node('Unknown')]).online, false, 'no Ready kubelet');
  eq(kubeletFrom([]).online, false, 'no node');
  eq(kubeletFrom(null).online, false, 'API unreachable');
  eq(kubeletFrom(null).nodes.length, 0);
});

test('uzi logic: server states from deployments, pods and probes', () => {
  const deployments = [
    { metadata: { name: 'epitaph' }, spec: { replicas: 1 }, status: { readyReplicas: 1 } },
    { metadata: { name: 'c-moon' }, spec: { replicas: 0 }, status: {} },
    { metadata: { name: 'holy-diver' }, spec: { replicas: 1 }, status: {} },
  ];
  const pods = [
    {
      metadata: { name: 'epitaph-7d9-abc', labels: { 'uzi/server': 'epitaph' } },
      status: { phase: 'Running', podIP: '10.1.0.12', startTime: '2026-12-16T16:00:00Z', containerStatuses: [{ ready: true, restartCount: 2 }] },
    },
    { metadata: { name: 'holy-diver-1-x', labels: { 'uzi/server': 'holy-diver' } }, status: { phase: 'Pending', containerStatuses: [{ ready: false, restartCount: 0 }] } },
  ];
  const probes = { epitaph: { ms: 1.42, players: 3 } };
  const s = serverStates({ deployments, pods, probes });
  eq(s.map((v) => v.id).join(), 'made-in-heaven,epitaph,c-moon,holy-diver');
  eq(s.map((v) => v.status).join(), 'down,ready,stopped,starting');
  eq(s[1].pod.name, 'epitaph-7d9-abc');
  eq(s[1].pod.ip, '10.1.0.12');
  eq(s[1].pod.restarts, 2);
  eq(s[1].probeMs, 1.4);
  eq(s[1].players, 3);
  eq(s[1].max, MAX_PLAYERS);
  eq(s[2].replicas, 0);
  eq(s[0].pod, null, 'no deployment, no pod');
  eq(s[3].probeMs, null, 'not probed');
  eq(serverStates({ deployments, pods, probes: {} })[1].status, 'down', 'ready in Kubernetes but the probe failed');
});

test('uzi logic: the gate reaches a server at its running pod, not through kube-proxy', () => {
  const pod = (name, phase, ip, ready, server = 'c-moon') => ({ metadata: { name, labels: { 'uzi/server': server } }, status: { phase, podIP: ip, containerStatuses: [{ ready }] } });
  eq(serverAddress([pod('a', 'Running', '10.244.2.3', true)], 'c-moon'), 'http://10.244.2.3:7000');
  eq(serverAddress([pod('old', 'Running', '10.244.2.2', false), pod('new', 'Running', '10.244.2.9', true)], 'c-moon'), 'http://10.244.2.9:7000', 'the ready one first');
  eq(serverAddress([pod('a', 'Pending', null, false)], 'c-moon'), null, 'no IP yet');
  eq(serverAddress([pod('a', 'Running', '10.244.1.2', true, 'epitaph')], 'c-moon'), null, 'another server');
  eq(serverAddress([], 'c-moon'), null);
});

test('uzi logic: each server carries the kubelet of its own node', () => {
  const nodes = [node('True', {}, 'desktop-worker', 'epitaph'), node('False', {}, 'desktop-worker2', 'c-moon'), node('True', {}, 'desktop-worker3')];
  const pods = [{ metadata: { name: 'holy-diver-1', labels: { 'uzi/server': 'holy-diver' } }, spec: { nodeName: 'desktop-worker3' }, status: { phase: 'Running' } }];
  const s = serverStates({ nodes, pods });
  eq(s[1].kubelet.name, 'desktop-worker', 'by the node label');
  eq(s[1].kubelet.ready, true);
  eq(s[2].kubelet.ready, false);
  eq(s[3].kubelet.name, 'desktop-worker3', 'by where its pod runs');
  eq(s[0].kubelet, null, 'no node for it');
});

test('uzi logic: no join while the kubelet is offline, whatever the server', () => {
  for (const want of ['auto', 'epitaph', 'doom']) {
    const r = admit({ kubelet: { online: false }, servers: all(), want });
    eq(r.ok, false);
    eq(r.reason, 'kubelet-offline', want);
  }
});

test('uzi logic: join refusals', () => {
  eq(admit({ kubelet: up, servers: all(), want: 'doom' }).reason, 'unknown-server');
  const s = all();
  s[1] = srv('epitaph', 'stopped');
  eq(admit({ kubelet: up, servers: s, want: 'epitaph' }).reason, 'stopped');
  s[1] = srv('epitaph', 'down');
  eq(admit({ kubelet: up, servers: s, want: 'epitaph' }).reason, 'server-down');
  s[1] = srv('epitaph', 'starting');
  eq(admit({ kubelet: up, servers: s, want: 'epitaph' }).reason, 'server-down');
  s[1] = srv('epitaph', 'ready', MAX_PLAYERS);
  eq(admit({ kubelet: up, servers: s, want: 'epitaph' }).reason, 'full');
  eq(admit({ kubelet: up, servers: all('down'), want: 'auto' }).reason, 'no-server');
  const r = admit({ kubelet: up, servers: all(), want: 'c-moon' });
  eq(r.ok, true);
  eq(r.server.id, 'c-moon');
});

test('uzi logic: no join to a server whose own kubelet is not Ready', () => {
  const s = all();
  s[1] = { ...s[1], kubelet: { name: 'desktop-worker', ready: false } };
  s[2] = { ...s[2], kubelet: { name: 'desktop-worker2', ready: true } };
  eq(admit({ kubelet: up, servers: s, want: 'epitaph' }).reason, 'kubelet-offline');
  eq(admit({ kubelet: up, servers: s, want: 'c-moon' }).ok, true);
  const only = [{ ...srv('epitaph', 'ready'), kubelet: { ready: false } }];
  eq(admit({ kubelet: up, servers: only, want: 'auto' }).reason, 'no-server', 'auto skips it');
});

test('uzi logic: auto picks the emptiest ready server, then the fastest', () => {
  const s = [srv('made-in-heaven', 'ready', 4, 1), srv('epitaph', 'ready', 1, 9), srv('c-moon', 'ready', 1, 3), srv('holy-diver', 'down', 0, 0)];
  eq(admit({ kubelet: up, servers: s, want: 'auto' }).server.id, 'c-moon');
});

test('uzi logic: a player behind the port-forward is this PC', () => {
  const host = { ip: '192.168.1.20', mac: 'a4-bb-6d-01-02-03', adapter: 'Ethernet' };
  const a = identify('127.0.0.1', host);
  eq(a.ip, '192.168.1.20');
  eq(a.mac, 'A4:BB:6D:01:02:03');
  eq(a.source, 'this PC · port-forward');
  eq(identify('::ffff:127.0.0.1', host).ip, '192.168.1.20');
  eq(identify('::1', host).mac, 'A4:BB:6D:01:02:03');
  const b = identify('127.0.0.1', null);
  eq(b.ip, '127.0.0.1');
  eq(b.mac, null);
  eq(b.source, 'loopback · run uzi up for the MAC');
  const c = identify('::ffff:10.1.0.9', host);
  eq(c.ip, '10.1.0.9');
  eq(c.mac, null, 'a routed address has no MAC the pod can see');
  eq(c.source, 'routed · MAC not visible');
});

test('uzi logic: ping, origins and names', () => {
  eq(totalPing(20.4, 1.3), 22);
  eq(totalPing(null, 1.3), null);
  eq(totalPing(5, null), 5);
  for (const o of ['http://localhost:5173', 'http://127.0.0.1:5174', 'https://localhost', 'http://[::1]:8080']) ok(allowedOrigin(o), o);
  for (const o of ['https://evil.example', 'http://localhost.evil.example', 'null', '', undefined, 'http://192.168.1.4:5173']) ok(!allowedOrigin(o), String(o));
  eq(cleanName('lain'), 'lain');
  eq(cleanName(' lain '), 'lain');
  eq(cleanName('<script>'), null);
  eq(cleanName('x'.repeat(25)), null);
});

test('uzi logic: a failed API read keeps the last good answer for a short while', () => {
  eq(API_GRACE_MS, 15000);
  const cache = {};
  const t = 1_000_000;
  const fresh = lastGood(cache, 'pods', ['a', 'b'], t);
  eq(fresh.value.join(), 'a,b');
  eq(fresh.age, 0);
  const blip = lastGood(cache, 'pods', null, t + 4000);
  eq(blip.value.join(), 'a,b', 'a stall does not empty the list');
  eq(blip.age, 4000);
  const late = lastGood(cache, 'pods', null, t + 15001);
  eq(late.value, null, 'past the grace the read counts as failed');
  eq(late.age, 15001);
  eq(lastGood({}, 'nodes', null, t).value, null, 'never read: nothing to keep');
  eq(lastGood({}, 'nodes', null, t).age, null);
  eq(lastGood(cache, 'pods', [], t + 16000).value.length, 0, 'an empty answer is an answer');
  eq(lastGood(cache, 'pods', null, t + 17000).value.length, 0);
});

test('uzi logic: new accounts: 3-24 plain characters, 8-128 character passwords typed twice', () => {
  eq(PASS_MIN, 8);
  eq(PASS_MAX, 128);
  eq(checkNewAccount('lain', 'navi-wired', 'navi-wired'), null);
  eq(checkNewAccount('a.b_c-9', '12345678', '12345678'), null);
  for (const bad of ['ab', 'x'.repeat(25), 'has space', 'émile', 'semi;colon', '', null]) eq(checkNewAccount(bad, '12345678', '12345678'), 'bad-name', String(bad));
  eq(checkNewAccount('lain', '1234567', '1234567'), 'short-password');
  eq(checkNewAccount('lain', 'p'.repeat(129), 'p'.repeat(129)), 'long-password');
  eq(checkNewAccount('lain', 'navi-wired', 'navi-wireD'), 'mismatch');
});

test('uzi logic: a player is told only the server; the admin also sees node, address and MAC', () => {
  const server = { id: 'epitaph', name: 'Epitaph', kubelet: { name: 'desktop-worker' } };
  const who = { ip: '10.22.139.238', mac: '10:6F:D9:9C:83:77', source: 'this PC · port-forward' };
  eq(JSON.stringify(joinReply({ sid: 's-1', server, who, role: 'player' })), JSON.stringify({ ok: true, sid: 's-1', server: 'epitaph', name: 'Epitaph' }));
  eq(JSON.stringify(joinReply({ sid: 's-1', server, who, role: undefined })), JSON.stringify({ ok: true, sid: 's-1', server: 'epitaph', name: 'Epitaph' }), 'no role is a player');
  eq(JSON.stringify(joinReply({ sid: 's-1', server, who, role: 'admin' })), JSON.stringify({ ok: true, sid: 's-1', server: 'epitaph', name: 'Epitaph', node: 'desktop-worker', ...who }));
});
