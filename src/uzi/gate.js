// Uzi gate address and JSON calls to it

import { PUBLIC_GATE } from './public-gate.js';

export const GATE_DEFAULT = 'http://localhost:7070';

const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$/;

// ?gate= when it names this machine or the public door; else localhost on this PC, the public door elsewhere
export function gateUrl(search = globalThis.location?.search ?? '', { host = globalThis.location?.hostname ?? 'localhost', publicGate = PUBLIC_GATE } = {}) {
  let q = '';
  try {
    q = (new URLSearchParams(search).get('gate') ?? '').trim().replace(/\/+$/, '');
  } catch {
    q = '';
  }
  if (LOCAL.test(q) || (publicGate && q === publicGate)) return q;
  return !LOCAL_HOST.test(host) && publicGate ? publicGate : GATE_DEFAULT;
}

// JSON from the gate, or null when it cannot be reached
export async function request(base, path, { method = 'GET', body, fetch = globalThis.fetch?.bind(globalThis), timeout = 3000, token = null } = {}) {
  if (!fetch) return null;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => ctl?.abort(), timeout);
  try {
    const headers = { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) };
    const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', signal: ctl?.signal });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
