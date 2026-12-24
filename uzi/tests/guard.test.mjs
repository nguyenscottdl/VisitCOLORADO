// Gate account routes and role guard tests; run with node --test inside node:22-alpine
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openAccounts, ADMIN } from '../pods/accounts.js';
import { bearer, authRoutes, needs } from '../pods/guard.js';

const ADMIN_PASS = 'test-admin-pass-1';
const req = (token) => ({ headers: token ? { authorization: `Bearer ${token}` } : {} });

test('bearer reads only a well-formed Authorization header', () => {
  assert.equal(bearer({ authorization: `Bearer ${'a'.repeat(43)}` }), 'a'.repeat(43));
  assert.equal(bearer({ authorization: 'Basic abc' }), null);
  assert.equal(bearer({ authorization: 'Bearer short' }), null);
  assert.equal(bearer({}), null);
  assert.equal(bearer(undefined), null);
});

test('register, login, me and logout over the gate routes', async () => {
  const db = openAccounts(':memory:');
  await db.setPassword(ADMIN.name, ADMIN_PASS);
  const api = authRoutes(db);
  try {
    const [, reg] = await api['POST /api/register']({ user: ' lain ', pass: 'navi-wired-7' }, req());
    assert.equal(reg.ok, true);
    assert.equal(reg.user, 'lain', 'the name is trimmed');
    assert.equal(reg.role, 'player');
    const [, me] = await api['GET /api/me']({}, req(reg.token));
    assert.deepEqual(me, { ok: true, user: 'lain', role: 'player' });
    const [, bad] = await api['POST /api/login']({ user: 'lain', pass: 'nope-nope' }, req());
    assert.deepEqual(bad, { ok: false, reason: 'bad-login' });
    const [, good] = await api['POST /api/login']({ user: 'darkxwolf17', pass: ADMIN_PASS }, req());
    assert.equal(good.role, 'admin');
    await api['POST /api/logout']({}, req(reg.token));
    const [, gone] = await api['GET /api/me']({}, req(reg.token));
    assert.deepEqual(gone, { ok: false, reason: 'no-session' });
    const [, odd] = await api['POST /api/register']({ user: { x: 1 }, pass: ['a'] }, req());
    assert.equal(odd.reason, 'bad-name', 'odd bodies are refused, not thrown');
  } finally {
    db.close();
  }
});

test('needs: no session, a player, and the admin', async () => {
  const db = openAccounts(':memory:');
  await db.setPassword(ADMIN.name, ADMIN_PASS);
  try {
    const seen = [];
    const route = async (b, r, who) => {
      seen.push(who.user);
      return [200, { ok: true }];
    };
    const admin = needs('admin', route, db);
    const player = needs('player', route, db);
    const p = await db.register('rei', 'ayanami-01');
    const a = await db.login('darkxwolf17', ADMIN_PASS);
    assert.deepEqual((await admin({}, req()))[1], { ok: false, reason: 'no-session' });
    assert.deepEqual((await admin({}, req(p.token)))[1], { ok: false, reason: 'admin-only' });
    assert.deepEqual((await admin({}, req(a.token)))[1], { ok: true });
    assert.deepEqual((await player({}, req(p.token)))[1], { ok: true });
    assert.deepEqual((await player({}, req(a.token)))[1], { ok: true }, 'the admin can play too');
    assert.deepEqual(seen, ['darkxwolf17', 'rei', 'darkxwolf17']);
  } finally {
    db.close();
  }
});
