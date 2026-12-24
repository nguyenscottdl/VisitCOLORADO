// Uzi player server: one of the four game servers; only the gate talks to it

import http from 'node:http';
import os from 'node:os';
import { MAX_PLAYERS } from './logic.js';

const ID = process.env.SERVER_ID || 'server';
const NAME = process.env.SERVER_NAME || ID;
const PORT = Number(process.env.PORT || 7000);
const MAX = Number(process.env.MAX_PLAYERS || MAX_PLAYERS);
const TIMEOUT_MS = Number(process.env.SESSION_TIMEOUT_MS || 10000);
const started = Date.now();
const sessions = new Map();
const kicked = new Map();

const log = (msg) => console.log(`${new Date().toISOString()} ${ID} ${msg}`);

function reply(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

// JSON body up to 4 KB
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

const view = (s) => ({ sid: s.sid, user: s.user, ip: s.ip, mac: s.mac, source: s.source, since: s.since, ping: s.ping, rtt: s.rtt });

const routes = {
  'GET /healthz': () => [200, { ok: true }],
  'GET /status': () => [200, { id: ID, name: NAME, pod: os.hostname(), uptime: Date.now() - started, max: MAX, players: [...sessions.values()].map(view) }],
  'POST /join': (b) => {
    const sid = String(b.sid ?? '');
    if (!/^[\w-]{8,40}$/.test(sid)) return [400, { ok: false, reason: 'bad-request' }];
    if (!sessions.has(sid) && sessions.size >= MAX) return [409, { ok: false, reason: 'full' }];
    const now = Date.now();
    const s = { sid, user: String(b.user ?? '?').slice(0, 24), ip: String(b.ip ?? '').slice(0, 64), mac: b.mac ? String(b.mac).slice(0, 17) : null, source: String(b.source ?? '').slice(0, 64), since: sessions.get(sid)?.since ?? now, seen: now, ping: null, rtt: null };
    sessions.set(sid, s);
    log(`+ ${s.user} ${s.ip} (${sessions.size}/${MAX})`);
    return [200, { ok: true, id: ID, name: NAME, pod: os.hostname() }];
  },
  'POST /beat': (b) => {
    const sid = String(b.sid ?? '');
    if (kicked.has(sid)) {
      kicked.delete(sid);
      return [410, { ok: false, reason: 'kicked' }];
    }
    const s = sessions.get(sid);
    if (!s) return [404, { ok: false, reason: 'gone' }];
    s.seen = Date.now();
    if (Number.isFinite(b.ping)) s.ping = b.ping;
    if (Number.isFinite(b.rtt)) s.rtt = Math.round(b.rtt * 10) / 10;
    return [200, { ok: true }];
  },
  'POST /leave': (b) => {
    const s = sessions.get(String(b.sid ?? ''));
    if (!s) return [200, { ok: true, user: null }];
    sessions.delete(s.sid);
    log(`- ${s.user} left (${sessions.size}/${MAX})`);
    return [200, { ok: true, user: s.user }];
  },
  'POST /kick': (b) => {
    const s = sessions.get(String(b.sid ?? ''));
    if (!s) return [404, { ok: false, reason: 'gone' }];
    sessions.delete(s.sid);
    kicked.set(s.sid, Date.now());
    log(`- ${s.user} kicked (${sessions.size}/${MAX})`);
    return [200, { ok: true, user: s.user }];
  },
};

const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://server').pathname;
  const route = routes[`${req.method} ${path}`];
  if (!route) return reply(res, 404, { ok: false, reason: 'not-found' });
  const body = req.method === 'POST' ? await readJson(req) : {};
  const [code, out] = route(body);
  reply(res, code, out);
});

// Drops players whose heartbeats stopped, and old kick marks
const reaper = setInterval(() => {
  const now = Date.now();
  for (const s of [...sessions.values()]) {
    if (now - s.seen > TIMEOUT_MS) {
      sessions.delete(s.sid);
      log(`- ${s.user} timed out (${sessions.size}/${MAX})`);
    }
  }
  for (const [sid, at] of kicked) if (now - at > 60000) kicked.delete(sid);
}, 2000);

server.listen(PORT, () => log(`${NAME} listening on :${PORT}, max ${MAX} players`));

function stop() {
  clearInterval(reaper);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
