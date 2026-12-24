// Kubelet link: joins a Uzi server through the gate, never while the kubelet is offline

import { gateUrl, request } from '../uzi/gate.js';

export const REASONS = {
  unreachable: 'the kubelet cannot be reached',
  'kubelet-offline': 'the kubelet is not Ready',
  'unknown-server': 'no such server',
  stopped: 'the server is stopped',
  'server-down': 'the server is not ready',
  full: 'the server is full',
  'no-server': 'no server is open right now',
  'bad-name': 'that player name is not allowed',
  'bad-request': 'the gate did not understand the request',
  kicked: 'kicked by Uzi Server Control',
  gone: 'the server no longer knows this player',
  'server-lost': 'the server went down',
  'link-lost': 'the link to the gate was lost',
  'no-session': 'your session has ended; log in again',
  'admin-only': 'only the admin may do that',
  'kube-refused': 'Kubernetes refused the change',
};
export const describe = (reason) => REASONS[reason] ?? String(reason || 'unknown reason');

// reasons a retry cannot fix
const FINAL = new Set(['kicked', 'bad-name', 'unknown-server', 'bad-request', 'no-session', 'admin-only']);
const newSid = () => globalThis.crypto?.randomUUID?.() ?? `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const BLANK = { status: 'offline', server: null, ping: null, reason: '', ip: '', mac: null, source: '', node: null };

// One player's link; listeners hear every state change
export function createLink({ base = () => gateUrl(), token = () => null, fetch = globalThis.fetch?.bind(globalThis), clock = () => performance.now(), beatMs = 2000, retryMs = 5000 } = {}) {
  let state = { ...BLANK };
  let want = null;
  let session = null;
  let gen = 0;
  let timer = 0;
  let misses = 0;
  let rtt = null;
  const listeners = new Set();
  const call = (path, body) => request(base(), path, { method: body ? 'POST' : 'GET', body, fetch, token: token() });

  function set(patch) {
    state = { ...state, ...patch };
    for (const fn of [...listeners]) fn({ ...state });
  }

  function schedule(fn, ms, me) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (me === gen) fn(me);
    }, ms);
  }

  // Health first, then the join; a kubelet that is not Ready never gets a join
  async function attempt(me) {
    const h = await call('/api/health');
    if (me !== gen) return { ok: false, reason: 'cancelled' };
    if (!h) return { ok: false, reason: 'unreachable' };
    if (!h.ok) return { ok: false, reason: 'kubelet-offline' };
    const sid = newSid();
    const j = await call('/api/join', { user: want.user, server: want.server, sid });
    if (me !== gen) {
      if (j?.ok) call('/api/leave', { sid, server: j.server });
      return { ok: false, reason: 'cancelled' };
    }
    if (!j) return { ok: false, reason: 'unreachable' };
    if (!j.ok) return { ok: false, reason: j.reason };
    const got = { server: { id: j.server, name: j.name }, ip: j.ip ?? '', mac: j.mac ?? null, source: j.source ?? '', node: j.node ?? null };
    session = { sid, server: j.server };
    misses = 0;
    rtt = null;
    set({ ...BLANK, status: 'connected', ...got });
    schedule(beat, beatMs, me);
    return { ok: true, sid, name: j.name, ...got };
  }

  // Heartbeat; its round trip goes out with the next one
  async function beat(me) {
    const t0 = clock();
    const r = await call('/api/beat', { sid: session.sid, server: session.server, rtt });
    if (me !== gen) return;
    if (!r) {
      misses++;
      if (misses >= 2) return drop('link-lost', me);
      return schedule(beat, beatMs, me);
    }
    if (!r.ok) return drop(r.reason, me);
    misses = 0;
    rtt = Math.round((clock() - t0) * 10) / 10;
    set({ ping: Number.isFinite(r.ping) ? r.ping : Math.round(rtt) });
    schedule(beat, beatMs, me);
  }

  // Offline, then retry while the player still wants the server
  function drop(reason, me) {
    session = null;
    set({ ...BLANK, reason });
    if (want?.retry && !FINAL.has(reason)) schedule(retry, retryMs, me);
  }

  async function retry(me) {
    const r = await attempt(me);
    if (me !== gen || r.ok) return;
    set({ ...BLANK, reason: r.reason });
    if (want?.retry && !FINAL.has(r.reason)) schedule(retry, retryMs, me);
  }

  function disconnect(quiet = false) {
    gen++;
    want = null;
    clearTimeout(timer);
    if (session) call('/api/leave', session);
    session = null;
    if (!quiet) set({ ...BLANK });
  }

  return {
    state: () => ({ ...state }),
    url: () => base(),
    subscribe(fn) {
      listeners.add(fn);
      fn({ ...state });
      return () => listeners.delete(fn);
    },
    // Joins a server ("auto" lets the gate pick); keeps trying unless retry is false
    async connect({ user, server = 'auto', retry: again = true }) {
      disconnect(true);
      const me = ++gen;
      want = { user, server, retry: again };
      set({ ...BLANK, status: 'connecting' });
      const r = await attempt(me);
      if (me !== gen || r.ok) return r;
      set({ ...BLANK, reason: r.reason });
      if (again && !FINAL.has(r.reason)) schedule(retry, retryMs, me);
      return r;
    },
    disconnect,
    // The four servers as the gate sees them
    async servers() {
      const r = await call('/api/servers');
      return r && Array.isArray(r.servers) ? { online: Boolean(r.online), servers: r.servers } : { online: false, servers: null };
    },
  };
}
