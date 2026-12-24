// Uzi Server Control view model: the gate's state in words for the panels and the 3D view

import { SERVERS, MAX_PLAYERS } from '../../uzi/pods/logic.js';

const STATUS = { ready: 'READY', starting: 'STARTING', stopped: 'STOPPED', down: 'DOWN', unknown: 'UNKNOWN', kubelet: 'KUBELET DOWN' };
const pad = (n) => String(n).padStart(2, '0');
const clock = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
const span = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  return h ? `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};

const unknown = () =>
  SERVERS.map(({ id, name }) => ({ id, name, status: 'unknown', statusText: STATUS.unknown, players: 0, max: MAX_PLAYERS, load: `0/${MAX_PLAYERS}`, probe: '—', probeMs: null, node: '—', kubeletReady: null, kubeletText: 'kubelet —', pod: '—', restarts: 0, canStart: false, canStop: false }));

// null state means the gate did not answer
export function viewModel(state, { gate = 'http://localhost:7070', now = Date.now() } = {}) {
  if (!state) {
    return { reachable: false, online: false, chip: 'OFFLINE', chipState: 'offline', headline: `no answer from the gate at ${gate}`, servers: unknown(), players: [], events: [], host: null, public: null };
  }
  const k = state.kubelet ?? { ready: 0, total: 0 };
  const online = Boolean(state.online);
  const api = state.api !== false;
  const names = Object.fromEntries(SERVERS.map((s) => [s.id, s.name]));
  const servers = (state.servers ?? []).map((s) => {
    const kOk = s.kubelet ? s.kubelet.ready : null;
    const status = kOk === false && s.status !== 'stopped' ? 'kubelet' : s.status;
    return {
      id: s.id,
      name: s.name,
      status,
      statusText: STATUS[status] ?? String(status).toUpperCase(),
      players: s.players,
      max: s.max,
      load: `${s.players}/${s.max}`,
      probe: s.probeMs == null ? '—' : `${s.probeMs} ms`,
      probeMs: s.probeMs,
      node: s.kubelet?.name ?? '—',
      kubeletReady: kOk,
      kubeletText: kOk == null ? 'kubelet —' : kOk ? 'kubelet Ready' : 'kubelet NOT READY',
      pod: s.pod ? `${s.pod.name} · ${s.pod.ip ?? 'no IP'}` : '—',
      restarts: s.pod?.restarts ?? 0,
      canStop: api && s.replicas > 0,
      canStart: api && s.replicas === 0,
    };
  });
  const at = state.now ?? now;
  const players = (state.players ?? []).map((p) => ({
    sid: p.sid,
    user: p.user,
    server: p.server,
    serverName: names[p.server] ?? p.server,
    ip: p.ip || '—',
    mac: p.mac || (String(p.source).startsWith('internet') ? 'not visible' : '—'),
    source: p.source || '',
    ping: Number.isFinite(p.ping) ? `${p.ping} ms` : 'measuring…',
    pingMs: Number.isFinite(p.ping) ? p.ping : null,
    since: span(at - p.since),
  }));
  const events = (state.events ?? [])
    .slice(-14)
    .reverse()
    .map((e) => ({ time: clock(e.at), level: e.level, text: e.text }));
  return {
    reachable: true,
    online,
    chip: online ? 'ONLINE' : 'KUBELET OFFLINE',
    chipState: online ? 'online' : 'offline',
    // the Funnel address while the game is on the internet, else null
    public: typeof state.public === 'string' && /^https:\/\/[\w.-]+$/.test(state.public) ? state.public : null,
    headline: `${k.ready}/${k.total} kubelets Ready · gate ${state.gate?.pod ?? '?'}${state.apiAge > 0 ? ` · API slow: last answer ${Math.round(state.apiAge / 1000)} s ago` : ''}`,
    servers,
    players,
    events,
    host: state.host ?? null,
  };
}
