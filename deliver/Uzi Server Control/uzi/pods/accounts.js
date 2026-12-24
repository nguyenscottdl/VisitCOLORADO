// Accounts database: SQLite in the gate, scrypt password hashes, hashed session tokens

import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { checkNewAccount, PASS_MIN, PASS_MAX } from './logic.js';

const N = 16384;
const R = 8;
const P = 1;
const KEY = 32;
export const SESSION_MS = 12 * 3600 * 1000;
export const LOCK_AFTER = 5;
export const LOCK_MS = 30000;
// the one admin; its password is set from uzi admin-password
export const ADMIN = { name: 'darkxwolf17' };
const UNSET = 'unset';
// the first seed's hash, whose password is in git history
export const RETIRED_SEED = 'scrypt$16384$8$1$uBRjV9+2SIZcwvCU+ner0g==$IFvQ54Z0lt7pxccKULfo2LGgwdD4zzHdlKwuWKFiC8o=';
// a hash of random bytes, so unknown names take as long as real ones
const DECOY = 'scrypt$16384$8$1$iKzdvFf+ghWqRInwEO2I4w==$o9/+UpETL/IF3kcbglo2Va1hbYSSz3gNGod0ZbJMsIo=';

const scrypt = (pass, salt, n, r, p) =>
  new Promise((resolve, reject) => crypto.scrypt(String(pass), salt, KEY, { N: n, r, p, maxmem: 64 * 1024 * 1024 }, (e, key) => (e ? reject(e) : resolve(key))));

export async function hashPassword(pass) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pass, salt, N, R, P);
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(pass, stored) {
  const m = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(String(stored ?? ''));
  if (!m) return false;
  const want = Buffer.from(m[5], 'base64');
  const got = await scrypt(pass, Buffer.from(m[4], 'base64'), Number(m[1]), Number(m[2]), Number(m[3]));
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

// Opens (or creates) the database at file and seeds the admin once
export function openAccounts(file, { now = () => Date.now() } = {}) {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA temp_store = MEMORY;
    CREATE TABLE IF NOT EXISTS users (
      name TEXT PRIMARY KEY COLLATE NOCASE,
      hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'player')),
      created INTEGER NOT NULL,
      last_login INTEGER
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      name TEXT NOT NULL REFERENCES users (name) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    );`);
  db.prepare('INSERT OR IGNORE INTO users (name, hash, role, created) VALUES (?, ?, ?, ?)').run(ADMIN.name, UNSET, 'admin', now());

  const q = {
    user: db.prepare('SELECT name, hash, role FROM users WHERE name = ?'),
    add: db.prepare('INSERT INTO users (name, hash, role, created) VALUES (?, ?, ?, ?)'),
    seen: db.prepare('UPDATE users SET last_login = ? WHERE name = ?'),
    open: db.prepare('INSERT INTO sessions (token, name, expires) VALUES (?, ?, ?)'),
    find: db.prepare('SELECT u.name, u.role, s.expires FROM sessions s JOIN users u ON u.name = s.name WHERE s.token = ?'),
    drop: db.prepare('DELETE FROM sessions WHERE token = ?'),
    old: db.prepare('DELETE FROM sessions WHERE expires < ?'),
    count: db.prepare('SELECT COUNT(*) AS n FROM users'),
    rehash: db.prepare('UPDATE users SET hash = ? WHERE name = ?'),
    ends: db.prepare('DELETE FROM sessions WHERE name = ?'),
  };
  // failed logins per name: { n, until }
  const fails = new Map();
  function issue(name, role) {
    const token = crypto.randomBytes(32).toString('base64url');
    q.old.run(now());
    q.open.run(sha(token), name, now() + SESSION_MS);
    q.seen.run(now(), name);
    return { ok: true, user: name, role, token };
  }

  return {
    async register(name, pass) {
      const bad = checkNewAccount(name, pass, pass);
      if (bad) return { ok: false, reason: bad };
      if (q.user.get(name)) return { ok: false, reason: 'taken' };
      const hash = await hashPassword(pass);
      try {
        q.add.run(name, hash, 'player', now());
      } catch {
        return { ok: false, reason: 'taken' };
      }
      return issue(name, 'player');
    },
    // admins: false refuses admin accounts before any check, as the public door does
    async login(name, pass, { admins = true } = {}) {
      const row = q.user.get(String(name ?? ''));
      if (!admins && row?.role === 'admin') return { ok: false, reason: 'local-only' };
      const key = String(name ?? '').toLowerCase();
      const f = fails.get(key);
      if (f && f.until > now()) return { ok: false, reason: 'locked' };
      const good = await verifyPassword(pass, row?.hash ?? DECOY);
      if (!row || !good) {
        // a lock that ran out starts the count over
        const n = (!f || (f.until && f.until <= now()) ? 0 : f.n) + 1;
        fails.set(key, { n, until: n >= LOCK_AFTER ? now() + LOCK_MS : 0 });
        return { ok: false, reason: 'bad-login' };
      }
      fails.delete(key);
      return issue(row.name, row.role);
    },
    // { user, role } for a live token, else null
    session(token) {
      if (!token) return null;
      const row = q.find.get(sha(token));
      if (!row || row.expires < now()) return null;
      return { user: row.name, role: row.role };
    },
    logout(token) {
      if (token) q.drop.run(sha(token));
    },
    // a new password for an existing account; its sessions end
    async setPassword(name, pass) {
      const p = String(pass ?? '');
      if (p.length < PASS_MIN) return { ok: false, reason: 'short-password' };
      if (p.length > PASS_MAX) return { ok: false, reason: 'long-password' };
      const row = q.user.get(String(name ?? ''));
      if (!row) return { ok: false, reason: 'no-user' };
      q.rehash.run(await hashPassword(p), row.name);
      q.ends.run(row.name);
      fails.delete(row.name.toLowerCase());
      return { ok: true };
    },
    // unset, retired (the first seed) or set
    adminStatus() {
      const hash = q.user.get(ADMIN.name)?.hash;
      if (!hash || hash === UNSET) return 'unset';
      return hash === RETIRED_SEED ? 'retired' : 'set';
    },
    count: () => Number(q.count.get().n),
    close: () => db.close(),
  };
}
