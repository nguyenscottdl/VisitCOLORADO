// Accounts database tests; run with node --test inside node:22-alpine
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword, verifyPassword, openAccounts, ADMIN, RETIRED_SEED, SESSION_MS, LOCK_AFTER, LOCK_MS } from '../pods/accounts.js';

const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'uzi-')), 'uzi.db');
const ADMIN_PASS = 'test-admin-pass-1';

// a database whose admin has the test password
async function withAdmin(file = ':memory:', opts) {
  const db = openAccounts(file, opts);
  assert.equal((await db.setPassword(ADMIN.name, ADMIN_PASS)).ok, true);
  return db;
}

test('hashes are salted scrypt and verify only the right password', async () => {
  const a = await hashPassword('correct horse');
  const b = await hashPassword('correct horse');
  assert.match(a, /^scrypt\$16384\$8\$1\$[A-Za-z0-9+/=]{24}\$[A-Za-z0-9+/=]{44}$/);
  assert.notEqual(a, b, 'a new salt each time');
  assert.equal(await verifyPassword('correct horse', a), true);
  assert.equal(await verifyPassword('correct horsE', a), false);
  assert.equal(await verifyPassword('x', 'plain-text'), false);
  assert.equal(await verifyPassword('x', ''), false);
});

test('darkxwolf17 is the only admin, and a new database has no admin password until one is set', async () => {
  assert.deepEqual(ADMIN, { name: 'darkxwolf17' }, 'no password or hash in the code');
  const db = openAccounts(':memory:');
  try {
    assert.equal(db.adminStatus(), 'unset');
    assert.equal((await db.login('darkxwolf17', '')).reason, 'bad-login');
    assert.equal((await db.login('darkxwolf17', 'unset')).reason, 'bad-login');
    assert.equal((await db.setPassword(ADMIN.name, ADMIN_PASS)).ok, true);
    assert.equal(db.adminStatus(), 'set');
    const r = await db.login('darkxwolf17', ADMIN_PASS);
    assert.equal(r.ok, true);
    assert.equal(r.role, 'admin');
    assert.match(r.token, /^[\w-]{43}$/);
    assert.deepEqual(db.session(r.token), { user: 'darkxwolf17', role: 'admin' });
    assert.equal(db.count(), 1);
  } finally {
    db.close();
  }
});

test('setPassword keeps the password rules and ends that account\'s sessions', async () => {
  const db = await withAdmin();
  try {
    const a = await db.login('darkxwolf17', ADMIN_PASS);
    assert.equal((await db.setPassword(ADMIN.name, 'short')).reason, 'short-password');
    assert.equal((await db.setPassword(ADMIN.name, 'p'.repeat(129))).reason, 'long-password');
    assert.equal((await db.setPassword('nobody-here', 'long-enough-1')).reason, 'no-user');
    assert.ok(db.session(a.token), 'a refused change keeps the session');
    assert.equal((await db.setPassword('DARKXWOLF17', 'brand-new-pass-ü')).ok, true, 'any case, any letters');
    assert.equal(db.session(a.token), null, 'old sessions end');
    assert.equal((await db.login('darkxwolf17', ADMIN_PASS)).reason, 'bad-login');
    assert.equal((await db.login('darkxwolf17', 'brand-new-pass-ü')).ok, true);
  } finally {
    db.close();
  }
});

test('the retired seed password shows as retired until it is replaced', async () => {
  const file = tmp();
  const raw = new DatabaseSync(file);
  openAccounts(file).close();
  raw.prepare('UPDATE users SET hash = ? WHERE name = ?').run(RETIRED_SEED, ADMIN.name);
  raw.close();
  const db = openAccounts(file);
  try {
    assert.match(RETIRED_SEED, /^scrypt\$/);
    assert.equal(db.adminStatus(), 'retired');
    await db.setPassword(ADMIN.name, ADMIN_PASS);
    assert.equal(db.adminStatus(), 'set');
  } finally {
    db.close();
  }
});

test('register makes players; names are taken whatever their case', async () => {
  const db = openAccounts(':memory:');
  try {
    const r = await db.register('lain', 'navi-wired-7');
    assert.deepEqual({ ok: r.ok, user: r.user, role: r.role }, { ok: true, user: 'lain', role: 'player' });
    assert.deepEqual(db.session(r.token), { user: 'lain', role: 'player' });
    assert.equal((await db.login('LAIN', 'navi-wired-7')).user, 'lain', 'login ignores case and keeps the stored name');
    assert.equal((await db.register('Lain', 'another-pass')).reason, 'taken');
    assert.equal((await db.register('DarkXwolf17', 'another-pass')).reason, 'taken');
    assert.equal((await db.register('ab', 'long-enough')).reason, 'bad-name');
    assert.equal((await db.register('has space', 'long-enough')).reason, 'bad-name');
    assert.equal((await db.register('x'.repeat(25), 'long-enough')).reason, 'bad-name');
    assert.equal((await db.register('newbie', '1234567')).reason, 'short-password');
    assert.equal((await db.register('newbie', 'p'.repeat(129))).reason, 'long-password');
    assert.equal(db.count(), 2);
  } finally {
    db.close();
  }
});

test('wrong passwords say the same as unknown names, and lock the name for a while', async () => {
  let t = 1_000_000;
  const db = await withAdmin(':memory:', { now: () => t });
  try {
    assert.equal((await db.login('nobody', 'whatever1')).reason, 'bad-login');
    for (let i = 0; i < LOCK_AFTER; i++) assert.equal((await db.login('darkxwolf17', `wrong-${i}`)).reason, 'bad-login');
    assert.equal((await db.login('darkxwolf17', ADMIN_PASS)).reason, 'locked', 'even the right password waits');
    t += LOCK_MS + 1;
    assert.equal((await db.login('darkxwolf17', ADMIN_PASS)).ok, true);
  } finally {
    db.close();
  }
});

test('login without admins refuses the admin as local-only, checks nothing and counts nothing', async () => {
  const db = await withAdmin();
  try {
    await db.register('rei', 'ayanami-01');
    for (let i = 0; i < LOCK_AFTER + 3; i++) assert.deepEqual(await db.login('DarkXwolf17', `guess-${i}`, { admins: false }), { ok: false, reason: 'local-only' });
    assert.deepEqual(await db.login('darkxwolf17', ADMIN_PASS, { admins: false }), { ok: false, reason: 'local-only' }, 'not even the right password');
    assert.equal((await db.login('darkxwolf17', ADMIN_PASS)).ok, true, 'the admin is not locked out by them');
    assert.equal((await db.login('rei', 'ayanami-01', { admins: false })).ok, true, 'players log in as usual');
  } finally {
    db.close();
  }
});

test('sessions end on logout and after SESSION_MS', async () => {
  let t = 5_000_000;
  const db = await withAdmin(':memory:', { now: () => t });
  try {
    const a = await db.login('darkxwolf17', ADMIN_PASS);
    const b = await db.login('darkxwolf17', ADMIN_PASS);
    db.logout(a.token);
    assert.equal(db.session(a.token), null);
    assert.ok(db.session(b.token), 'other sessions stay');
    t += SESSION_MS + 1;
    assert.equal(db.session(b.token), null);
    assert.equal(db.session('made-up-token'), null);
    assert.equal(db.session(''), null);
  } finally {
    db.close();
  }
});

test('the database file keeps accounts across restarts, with no password or token in it', async () => {
  const file = tmp();
  const one = await withAdmin(file);
  const r = await one.register('rei', 'ayanami-01');
  one.close();
  const raw = fs.readFileSync(file).toString('latin1');
  assert.ok(!raw.includes('ayanami-01') && !raw.includes(ADMIN_PASS), 'no plain passwords');
  assert.ok(!raw.includes(r.token), 'tokens are stored hashed');
  const two = openAccounts(file);
  try {
    assert.equal((await two.login('rei', 'ayanami-01')).ok, true);
    assert.equal((await two.login('darkxwolf17', ADMIN_PASS)).ok, true, 'the admin password survives too');
    assert.equal(two.count(), 2, 'the admin is not seeded twice');
    assert.deepEqual(two.session(r.token), { user: 'rei', role: 'player' }, 'sessions survive a gate restart');
  } finally {
    two.close();
  }
});
