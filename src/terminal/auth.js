// Terminal accounts: logs in against the Uzi gate and keeps the session token for this tab

import { gateUrl, request } from '../uzi/gate.js';

export const KEY = 'vc-term-session';
const TIMEOUT = 8000;

function memory() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

export function safeSession() {
  try {
    const s = window.sessionStorage;
    s.getItem(KEY);
    return s;
  } catch {
    return memory();
  }
}

// The saved token, or null for anything else in the key
function readSaved(storage) {
  try {
    const v = JSON.parse(storage.getItem(KEY));
    return v && typeof v.token === 'string' && v.token ? v.token : null;
  } catch {
    return null;
  }
}

export function createAuth({ base = () => gateUrl(), fetch = globalThis.fetch?.bind(globalThis), storage = safeSession() } = {}) {
  let token = readSaved(storage);
  let me = null;
  const call = (path, body) => request(base(), path, { method: body ? 'POST' : 'GET', body, fetch, token, timeout: TIMEOUT });

  function keep(r) {
    token = r.token;
    me = { user: r.user, role: r.role };
    storage.setItem(KEY, JSON.stringify({ token, user: r.user }));
    return { ok: true, user: r.user, role: r.role };
  }

  function forget() {
    token = null;
    me = null;
    storage.removeItem(KEY);
  }

  async function enter(path, user, pass) {
    const r = await call(path, { user, pass });
    if (!r) return { ok: false, reason: 'unreachable' };
    if (!r.ok || !r.token) return { ok: false, reason: r.reason || 'bad-request' };
    return keep(r);
  }

  return {
    url: () => base(),
    saved: () => token !== null,
    token: () => (me ? token : null),
    user: () => me?.user ?? null,
    role: () => me?.role ?? null,
    isAdmin: () => me?.role === 'admin',
    // Checks the saved token with the gate
    async resume() {
      if (!token) return { ok: false, reason: 'no-session' };
      const r = await call('/api/me');
      if (!r) return { ok: false, reason: 'unreachable' };
      if (!r.ok) {
        forget();
        return { ok: false, reason: r.reason || 'no-session' };
      }
      me = { user: r.user, role: r.role };
      return { ok: true, user: r.user, role: r.role };
    },
    login: (user, pass) => enter('/api/login', user, pass),
    register: (user, pass) => enter('/api/register', user, pass),
    logout() {
      if (token) call('/api/logout', {});
      forget();
    },
  };
}
