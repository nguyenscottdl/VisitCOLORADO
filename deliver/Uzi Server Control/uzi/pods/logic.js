// Uzi decisions shared by the gate pod and the browser tests

export const SERVERS = [
  { id: 'made-in-heaven', name: 'Made in Heaven' },
  { id: 'epitaph', name: 'Epitaph' },
  { id: 'c-moon', name: 'C-Moon' },
  { id: 'holy-diver', name: 'Holy Diver' },
];

export const MAX_PLAYERS = 16;

const key = (v) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Typed server name to an id; empty is auto, unknown is null
export function resolveServer(input) {
  const s = key(input);
  if (!s || s === 'auto') return 'auto';
  const exact = SERVERS.find((v) => key(v.id) === s);
  if (exact) return exact.id;
  const some = SERVERS.filter((v) => key(v.id).startsWith(s));
  return s.length >= 3 && some.length === 1 ? some[0].id : null;
}

// A Kubernetes Node to its kubelet state
export function nodeStatus(node) {
  const ready = (node?.status?.conditions ?? []).find((c) => c.type === 'Ready');
  return {
    name: node?.metadata?.name ?? null,
    ready: ready?.status === 'True',
    heartbeat: ready?.lastHeartbeatTime ?? null,
    version: node?.status?.nodeInfo?.kubeletVersion ?? null,
    server: node?.metadata?.labels?.['uzi/server'] ?? null,
  };
}

// Cluster online while the API answers and at least one kubelet is Ready
export function kubeletFrom(nodes) {
  const list = Array.isArray(nodes) ? nodes.map(nodeStatus) : [];
  const ready = list.filter((n) => n.ready).length;
  return { online: ready > 0, nodes: list, ready, total: list.length };
}

const round1 = (n) => Math.round(n * 10) / 10;

// Each server's state from its Deployment, its pod, its node and the gate's probe
export function serverStates({ deployments = [], pods = [], probes = {}, nodes = [], max = MAX_PLAYERS } = {}) {
  return SERVERS.map(({ id, name }) => {
    const dep = deployments.find((d) => d.metadata?.name === id);
    const p = pods.find((v) => v.metadata?.labels?.['uzi/server'] === id && v.status?.phase !== 'Succeeded' && v.status?.phase !== 'Failed');
    const home = nodes.find((n) => n.metadata?.labels?.['uzi/server'] === id) ?? nodes.find((n) => p?.spec?.nodeName && n.metadata?.name === p.spec.nodeName);
    const kubelet = home ? nodeStatus(home) : null;
    const probe = probes[id] ?? null;
    const replicas = dep ? (dep.spec?.replicas ?? 1) : 0;
    const kubeReady = (dep?.status?.readyReplicas ?? 0) > 0;
    let status = 'down';
    if (!dep) status = 'down';
    else if (replicas === 0) status = 'stopped';
    else if (kubeReady && probe) status = 'ready';
    else if (!kubeReady && p) status = 'starting';
    const cs = p?.status?.containerStatuses?.[0];
    return {
      id,
      name,
      status,
      replicas,
      pod: p ? { name: p.metadata.name, ip: p.status?.podIP ?? null, phase: p.status?.phase ?? null, restarts: cs?.restartCount ?? 0, started: p.status?.startTime ?? null } : null,
      probeMs: probe ? round1(probe.ms) : null,
      players: probe?.players ?? 0,
      max,
      kubelet,
    };
  });
}

// A server's running pod address; a ready pod wins over one still starting
export function serverAddress(pods, id, port = 7000) {
  const mine = (pods ?? []).filter((p) => p.metadata?.labels?.['uzi/server'] === id && p.status?.phase === 'Running' && p.status?.podIP);
  const best = mine.find((p) => p.status.containerStatuses?.[0]?.ready) ?? mine[0];
  return best ? `http://${best.status.podIP}:${port}` : null;
}

const kubeletDown = (s) => s.kubelet != null && !s.kubelet.ready;

// Whether a player may join; the kubelets are checked first
export function admit({ kubelet, servers, want }) {
  if (!kubelet?.online) return { ok: false, reason: 'kubelet-offline' };
  if (want === 'auto') {
    const open = servers.filter((s) => s.status === 'ready' && !kubeletDown(s) && s.players < s.max);
    if (!open.length) return { ok: false, reason: 'no-server' };
    const order = (s) => servers.indexOf(s);
    open.sort((a, b) => a.players - b.players || (a.probeMs ?? 999) - (b.probeMs ?? 999) || order(a) - order(b));
    return { ok: true, server: open[0] };
  }
  const s = servers.find((v) => v.id === want);
  if (!s) return { ok: false, reason: 'unknown-server' };
  if (kubeletDown(s)) return { ok: false, reason: 'kubelet-offline' };
  if (s.status === 'stopped') return { ok: false, reason: 'stopped' };
  if (s.status !== 'ready') return { ok: false, reason: 'server-down' };
  if (s.players >= s.max) return { ok: false, reason: 'full' };
  return { ok: true, server: s };
}

const macOf = (m) => (m ? String(m).toUpperCase().replace(/-/g, ':') : null);
const cleanIp = (ip) => {
  const s = String(ip ?? '').trim();
  return s.startsWith('::ffff:') ? s.slice(7) : s;
};

// The player's address from the last X-Forwarded-For entry (the one our proxy wrote), or null
export function forwardedIp(headers) {
  const last = String(headers?.['x-forwarded-for'] ?? '').split(',').at(-1).trim();
  return /^[0-9A-Fa-f:.]{2,45}$/.test(last) ? cleanIp(last) : null;
}

// The address the pod saw to the player's IP and MAC, and where they came from
export function identify(seenIp, host, { internet = false } = {}) {
  if (internet) return { ip: cleanIp(seenIp) || 'unknown', mac: null, source: 'internet · MAC not visible' };
  const ip = cleanIp(seenIp);
  if (ip === '::1' || ip.startsWith('127.')) {
    if (host?.ip && host?.mac) return { ip: host.ip, mac: macOf(host.mac), source: 'this PC · port-forward' };
    return { ip: '127.0.0.1', mac: null, source: 'loopback · run uzi up for the MAC' };
  }
  return { ip, mac: null, source: 'routed · MAC not visible' };
}

// The answer to a join: players get the server only; the admin also gets node, address and MAC
export function joinReply({ sid, server, who, role }) {
  const base = { ok: true, sid, server: server.id, name: server.name };
  return role === 'admin' ? { ...base, node: server.kubelet?.name ?? null, ...who } : base;
}

// Player ping: heartbeat round trip plus the gate's probe of the server
export function totalPing(rtt, probeMs) {
  if (rtt == null || !Number.isFinite(rtt)) return null;
  return Math.round(rtt + (probeMs ?? 0));
}

// Pages on this machine, plus the listed sites for the public door
export function allowedOrigin(origin, sites = []) {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/.test(String(origin ?? '')) || sites.includes(origin);
}

export function cleanName(user) {
  const s = String(user ?? '').trim();
  return /^[\w.-]{1,24}$/.test(s) ? s : null;
}

// How long a failed API read may fall back on its last good answer
export const API_GRACE_MS = 15000;

// A read's value, or its last good value while younger than the grace; age is how old the answer is
export function lastGood(cache, key, value, now, graceMs = API_GRACE_MS) {
  if (value !== null && value !== undefined) {
    cache[key] = { value, at: now };
    return { value, age: 0 };
  }
  const c = cache[key];
  if (!c) return { value: null, age: null };
  const age = now - c.at;
  return { value: age <= graceMs ? c.value : null, age };
}

export const PASS_MIN = 8;
export const PASS_MAX = 128;
const ACCOUNT_NAME = /^[A-Za-z0-9._-]{3,24}$/;

// What is wrong with a new account, or null when it is fine
export function checkNewAccount(name, pass, again) {
  if (!ACCOUNT_NAME.test(String(name ?? ''))) return 'bad-name';
  const p = String(pass ?? '');
  if (p.length < PASS_MIN) return 'short-password';
  if (p.length > PASS_MAX) return 'long-password';
  if (p !== String(again ?? '')) return 'mismatch';
  return null;
}
