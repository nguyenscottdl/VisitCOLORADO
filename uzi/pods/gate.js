// Uzi gate: the one way in; asks Kubernetes whether the kubelet is up before any join

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { SERVERS, resolveServer, kubeletFrom, serverStates, admit, identify, totalPing, allowedOrigin, cleanName, serverAddress, lastGood, forwardedIp, joinReply } from './logic.js';
import { openAccounts } from './accounts.js';
import { localApi, publicApi } from './doors.js';
import { createLimits } from './limits.js';

const env = process.env;
const PORT = Number(env.PORT || 7070);
// the door Tailscale Funnel reaches: players only
const PUBLIC_PORT = Number(env.PUBLIC_PORT || 7071);
// sites besides localhost that may call the public door
const SITES = String(env.UZI_SITES || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const NS = env.UZI_NAMESPACE || 'uzi';
const API = env.KUBE_API || 'https://kubernetes.default.svc';
const SA = '/var/run/secrets/kubernetes.io/serviceaccount';
const REFRESH_MS = Number(env.REFRESH_MS || 2000);
// pod addresses from the last API read; Services would need kube-proxy
const addresses = new Map();
const started = Date.now();
const events = [];
// accounts live on the pod's volume
const accounts = openAccounts(env.UZI_DB || '/data/uzi.db');

let state = { at: 0, api: false, kubelet: kubeletFrom(null), servers: serverStates(), players: [], host: null };

function event(level, text) {
  events.push({ at: Date.now(), level, text });
  if (events.length > 60) events.shift();
  console.log(`${new Date().toISOString()} ${level} ${text}`);
}

const token = () => {
  try {
    return fs.readFileSync(`${SA}/token`, 'utf8').trim();
  } catch {
    return '';
  }
};

// Kubernetes API call with the pod's service account
async function kube(path, { method = 'GET', body, type = 'application/json' } = {}) {
  const what = `kube ${method} ${path.split('?')[0]}`;
  try {
    const r = await fetch(API + path, {
      method,
      body,
      headers: { authorization: `Bearer ${token()}`, accept: 'application/json', ...(body ? { 'content-type': type } : {}) },
      signal: AbortSignal.timeout(2500),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    troubles.delete(what);
    return j;
  } catch (e) {
    trouble(what, e);
    throw e;
  }
}

// Logs a failing call to stderr once until it changes or recovers
const troubles = new Map();
function trouble(what, e) {
  const why = e?.cause?.code ?? e?.name ?? String(e);
  const msg = `${why}: ${e?.message ?? ''}`;
  if (troubles.get(what) === msg) return;
  troubles.set(what, msg);
  console.error(`${new Date().toISOString()} ${what} failed: ${msg}`);
}

// Call to one player server: { code, body } or null when it cannot be reached
async function toServer(id, path, body) {
  try {
    const base = addresses.get(id);
    if (!base) throw new Error('no Running pod address');
    const r = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
      headers: body ? { 'content-type': 'application/json' } : {},
      signal: AbortSignal.timeout(1500),
    });
    troubles.delete(`server ${id} ${path}`);
    return { code: r.status, body: await r.json().catch(() => ({})) };
  } catch (e) {
    trouble(`server ${id} ${path}`, e);
    return null;
  }
}

async function probe(id) {
  const t0 = performance.now();
  const r = await toServer(id, '/status');
  if (!r || r.code !== 200) return null;
  return { ms: performance.now() - t0, players: r.body.players?.length ?? 0, list: r.body.players ?? [], pod: r.body.pod };
}

const sel = encodeURIComponent('uzi/role=server');
let running = null;
const reads = {};

// Reads the node, deployments, pods and host info, then probes the servers
async function refresh() {
  const [n, d, p, h] = await Promise.all([
    kube('/api/v1/nodes').then((j) => j.items, () => null),
    kube(`/apis/apps/v1/namespaces/${NS}/deployments?labelSelector=${sel}`).then((j) => j.items, () => null),
    kube(`/api/v1/namespaces/${NS}/pods?labelSelector=${sel}`).then((j) => j.items, () => null),
    kube(`/api/v1/namespaces/${NS}/configmaps/uzi-host`).then((j) => JSON.parse(j.data?.['host.json'] ?? 'null'), () => null),
  ]);
  // a stalled API keeps its last good answers for a while instead of emptying the cluster
  const now = Date.now();
  const got = { nodes: lastGood(reads, 'nodes', n, now), deps: lastGood(reads, 'deps', d, now), pods: lastGood(reads, 'pods', p, now), host: lastGood(reads, 'host', h, now) };
  const nodes = got.nodes.value;
  const deps = got.deps.value ?? [];
  const pods = got.pods.value ?? [];
  const host = got.host.value;
  const apiAge = Math.max(got.nodes.age ?? 0, got.deps.age ?? 0, got.pods.age ?? 0);
  for (const s of SERVERS) addresses.set(s.id, serverAddress(pods, s.id));
  const found = await Promise.all(SERVERS.map((s) => probe(s.id)));
  const probes = {};
  SERVERS.forEach((s, i) => {
    if (found[i]) probes[s.id] = found[i];
  });
  const kubelet = kubeletFrom(nodes);
  const servers = serverStates({ deployments: deps, pods, probes, nodes: nodes ?? [] });
  const players = SERVERS.flatMap((s) => (probes[s.id]?.list ?? []).map((p) => ({ ...p, server: s.id })));
  if ((nodes === null) !== !state.api || !state.at) {
    if (nodes === null) event('warn', 'Kubernetes API unreachable: every kubelet treated as offline');
    else event('ok', `Kubernetes API answering: ${kubelet.ready}/${kubelet.total} kubelets Ready`);
  }
  for (const n of kubelet.nodes) {
    const was = state.kubelet.nodes.find((v) => v.name === n.name);
    if (was && was.ready !== n.ready) event(n.ready ? 'ok' : 'warn', `kubelet on ${n.name} ${n.ready ? 'is Ready' : 'is not Ready'}`);
  }
  servers.forEach((s, i) => {
    const was = state.servers[i]?.status;
    if (state.at && was !== s.status) event(s.status === 'ready' ? 'ok' : 'warn', `${s.name}: ${was} -> ${s.status}`);
  });
  state = { at: now, api: nodes !== null, apiAge, kubelet, servers, players, host };
}

// One refresh at a time; callers share it
function refreshNow() {
  running ??= refresh()
    .catch((e) => console.error('refresh failed', e))
    .finally(() => {
      running = null;
    });
  return running;
}

function readJson(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (c) => {
      raw += c;
      if (raw.length > 4096) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

const nameOf = (id) => SERVERS.find((s) => s.id === id)?.name ?? id;
const probeOf = (id) => state.servers.find((s) => s.id === id)?.probeMs ?? null;
const gateInfo = () => ({ pod: os.hostname(), uptime: Date.now() - started });

const api = {
  'GET /healthz': async () => [200, { ok: true }],
  'GET /api/health': async () => [200, { ok: state.kubelet.online, kubelet: state.kubelet, api: state.api, gate: gateInfo(), at: state.at }],
  'GET /api/servers': async () => [200, { online: state.kubelet.online, servers: state.servers.map(({ id, name, status, players, max, kubelet }) => ({ id, name, status, players, max, node: kubelet?.name ?? null, kubelet: kubelet ? kubelet.ready : null })) }],
  'GET /api/state': async () => [
    200,
    {
      online: state.kubelet.online,
      api: state.api,
      apiAge: state.apiAge ?? 0,
      kubelet: state.kubelet,
      servers: state.servers,
      players: state.players,
      events: events.slice(-40),
      host: state.host ? { ip: state.host.ip, adapter: state.host.adapter ?? null, at: state.host.at ?? null } : null,
      public: state.host?.public ?? null,
      gate: gateInfo(),
      at: state.at,
      now: Date.now(),
    },
  ],
  'POST /api/join': async (b, req, account) => {
    const user = cleanName(account?.user);
    if (!user) return [200, { ok: false, reason: 'bad-name' }];
    const want = resolveServer(b.server);
    if (want === null) return [200, { ok: false, reason: 'unknown-server' }];
    await refreshNow();
    const r = admit({ kubelet: state.kubelet, servers: state.servers, want });
    if (!r.ok) {
      event('warn', `${user} refused (${r.reason})`);
      return [200, { ok: false, reason: r.reason }];
    }
    const who = req.door === 'public' ? identify(req.client, state.host, { internet: true }) : identify(req.socket.remoteAddress, state.host);
    const sid = /^[\w-]{8,40}$/.test(String(b.sid ?? '')) ? b.sid : crypto.randomUUID();
    const j = await toServer(r.server.id, '/join', { sid, user, ...who });
    if (!j || j.code >= 500) return [200, { ok: false, reason: 'server-down' }];
    if (j.code === 409) return [200, { ok: false, reason: 'full' }];
    if (j.code !== 200) return [200, { ok: false, reason: 'bad-request' }];
    event('info', `${user} joined ${r.server.name} from ${who.ip}`);
    return [200, joinReply({ sid, server: r.server, who, role: account?.role })];
  },
  'POST /api/beat': async (b) => {
    const id = String(b.server ?? '');
    if (!SERVERS.some((s) => s.id === id)) return [200, { ok: false, reason: 'unknown-server' }];
    const own = state.servers.find((s) => s.id === id)?.kubelet;
    if (!state.kubelet.online || (own && !own.ready)) {
      await toServer(id, '/leave', { sid: b.sid });
      return [200, { ok: false, reason: 'kubelet-offline' }];
    }
    const rtt = Number.isFinite(b.rtt) ? b.rtt : null;
    const ping = totalPing(rtt, probeOf(id));
    const j = await toServer(id, '/beat', { sid: b.sid, ping, rtt });
    if (!j || j.code >= 500) return [200, { ok: false, reason: 'server-lost' }];
    if (j.code === 410) return [200, { ok: false, reason: 'kicked' }];
    if (j.code !== 200) return [200, { ok: false, reason: 'gone' }];
    return [200, { ok: true, ping, probeMs: probeOf(id) }];
  },
  'POST /api/leave': async (b) => {
    const id = String(b.server ?? '');
    if (!SERVERS.some((s) => s.id === id)) return [200, { ok: true }];
    const j = await toServer(id, '/leave', { sid: b.sid });
    if (j?.body?.user) event('info', `${j.body.user} left ${nameOf(id)}`);
    return [200, { ok: true }];
  },
  'POST /api/kick': async (b) => {
    const id = String(b.server ?? '');
    if (!SERVERS.some((s) => s.id === id)) return [200, { ok: false, reason: 'unknown-server' }];
    const j = await toServer(id, '/kick', { sid: b.sid });
    if (!j || j.code !== 200) return [200, { ok: false, reason: 'gone' }];
    event('warn', `${j.body.user} was kicked from ${nameOf(id)}`);
    await refreshNow();
    return [200, { ok: true }];
  },
  'POST /api/scale': async (b) => {
    const id = String(b.server ?? '');
    const replicas = Number(b.replicas);
    if (!SERVERS.some((s) => s.id === id) || (replicas !== 0 && replicas !== 1)) return [200, { ok: false, reason: 'bad-request' }];
    try {
      await kube(`/apis/apps/v1/namespaces/${NS}/deployments/${id}/scale`, { method: 'PATCH', body: JSON.stringify({ spec: { replicas } }), type: 'application/merge-patch+json' });
    } catch {
      return [200, { ok: false, reason: 'kube-refused' }];
    }
    event('warn', `${nameOf(id)} ${replicas ? 'started (scaled to 1)' : 'stopped (scaled to 0)'}`);
    await refreshNow();
    return [200, { ok: true }];
  },
};

// logins and new accounts go to the log
function logged(table) {
  for (const name of ['POST /api/register', 'POST /api/login']) {
    const route = table[name];
    table[name] = async (b, req) => {
      const out = await route(b, req);
      const via = req.door === 'public' ? ' from the internet' : '';
      if (out[1].ok && out[1].token) event('info', `${out[1].user} ${name.endsWith('register') ? 'registered' : 'logged in'}${via}`);
      return out;
    };
  }
  return table;
}
const doors = { local: logged(localApi(api, accounts)), public: logged(publicApi(api, accounts, createLimits())) };

// CORS for pages on this machine, and on the public door the listed sites; other origins get nothing
function cors(req, res, sites) {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (!allowedOrigin(origin, sites)) return false;
  res.setHeader('access-control-allow-origin', origin);
  res.setHeader('vary', 'origin');
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type, authorization');
  res.setHeader('access-control-max-age', '600');
  if (req.headers['access-control-request-private-network']) res.setHeader('access-control-allow-private-network', 'true');
  return true;
}

// one handler per door
const handler = (door) => async (req, res) => {
  const send = (code, body) => {
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  try {
    req.door = door;
    if (door === 'public') req.client = forwardedIp(req.headers);
    if (!cors(req, res, door === 'public' ? SITES : [])) return send(403, { ok: false, reason: 'origin' });
    if (req.method === 'OPTIONS') return res.writeHead(204).end();
    const path = new URL(req.url, 'http://gate').pathname;
    const name = `${req.method} ${path}`;
    const route = doors[door][name];
    if (!route) return send(404, { ok: false, reason: 'not-found' });
    const body = req.method === 'POST' ? await readJson(req) : {};
    const [code, out] = await route(body, req);
    send(code, out);
  } catch (e) {
    console.error(e);
    send(500, { ok: false, reason: 'gate-error' });
  }
};

const local = http.createServer(handler('local'));
const open = http.createServer(handler('public'));
// strangers get little time to send a request
open.requestTimeout = 10_000;
open.headersTimeout = 5_000;

local.listen(PORT, () => {
  event('info', `gate ${os.hostname()} listening on :${PORT}`);
  refreshNow();
});
open.listen(PUBLIC_PORT, () => event('info', `public door on :${PUBLIC_PORT}, players only${SITES.length ? `, for ${SITES.join(', ')}` : ''}`));
const timer = setInterval(refreshNow, REFRESH_MS);

function stop() {
  clearInterval(timer);
  open.close();
  local.close(() => {
    accounts.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
