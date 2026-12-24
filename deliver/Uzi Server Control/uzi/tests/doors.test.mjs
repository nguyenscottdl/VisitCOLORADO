// The gate's local and public doors, their limits, and the admin password command; run with node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openAccounts, ADMIN } from '../pods/accounts.js';
import { createLimits } from '../pods/limits.js';
import { localApi, publicApi, ADMIN_ROUTES, PLAYER_ROUTES, LOGIN_PER_MIN, REGISTER_PER_IP_DAY, REGISTER_PER_DAY } from '../pods/doors.js';
import { forwardedIp, identify, allowedOrigin } from '../pods/logic.js';

const ADMIN_PASS = 'test-admin-pass-1';
const MIN = 60_000;
const DAY = 86_400_000;
const req = (token, client = '203.0.113.9') => ({ headers: token ? { authorization: `Bearer ${token}` } : {}, client });

// stand-in routes that only say they ran
function routes() {
  const ran = [];
  const out = {};
  for (const name of ['GET /api/health', 'GET /api/servers', ...ADMIN_ROUTES, ...PLAYER_ROUTES]) {
    out[name] = async (b, r, who) => {
      ran.push(`${name} ${who?.user ?? '-'}`);
      return [200, { ok: true, ran: name }];
    };
  }
  return { out, ran };
}

async function rig(t = { now: 1_000_000 }) {
  const accounts = openAccounts(':memory:', { now: () => t.now });
  await accounts.setPassword(ADMIN.name, ADMIN_PASS);
  const limits = createLimits({ now: () => t.now });
  const r = routes();
  return { accounts, limits, t, ran: r.ran, local: localApi(r.out, accounts), pub: publicApi(r.out, accounts, limits) };
}

test('limits count hits per key inside a window and forget old keys', () => {
  let t = 0;
  const l = createLimits({ now: () => t });
  assert.equal(l.count('a', MIN), 0);
  l.add('a');
  l.add('a');
  l.add('b');
  assert.equal(l.count('a', MIN), 2);
  assert.equal(l.count('b', MIN), 1);
  t += MIN - 1;
  l.add('a');
  assert.equal(l.count('a', MIN), 3);
  t += 2;
  assert.equal(l.count('a', MIN), 1, 'the first two fell out of the minute');
  for (let i = 0; i < 6000; i++) l.add(`k${i}`);
  t += DAY + 1;
  l.add('fresh');
  assert.ok(l.size() < 100, `old keys are dropped (${l.size()})`);
});

test('the local door: admin routes need the admin, play needs an account', async () => {
  const r = await rig();
  try {
    const p = await r.accounts.register('rei', 'ayanami-01');
    const a = await r.accounts.login('darkxwolf17', ADMIN_PASS);
    for (const name of ADMIN_ROUTES) {
      assert.equal((await r.local[name]({}, req()))[1].reason, 'no-session', name);
      assert.equal((await r.local[name]({}, req(p.token)))[1].reason, 'admin-only', name);
      assert.equal((await r.local[name]({}, req(a.token)))[1].ok, true, name);
    }
    for (const name of PLAYER_ROUTES) {
      assert.equal((await r.local[name]({}, req()))[1].reason, 'no-session', `${name} needs a session`);
      assert.equal((await r.local[name]({}, req(p.token)))[1].ok, true, name);
    }
    assert.equal((await r.local['POST /api/login']({ user: 'darkxwolf17', pass: ADMIN_PASS }, req()))[1].ok, true, 'the admin logs in here');
  } finally {
    r.accounts.close();
  }
});

test('the public door: admin routes are local-only, even with the admin\'s token', async () => {
  const r = await rig();
  try {
    const a = await r.accounts.login('darkxwolf17', ADMIN_PASS);
    for (const name of ADMIN_ROUTES) assert.deepEqual((await r.pub[name]({}, req(a.token)))[1], { ok: false, reason: 'local-only' }, name);
    assert.equal(r.ran.length, 0, 'no admin route ran');
    assert.deepEqual((await r.pub['POST /api/login']({ user: 'DarkXwolf17', pass: ADMIN_PASS }, req()))[1], { ok: false, reason: 'local-only' });
    assert.equal(r.pub['GET /healthz'], undefined);
    const p = await r.accounts.register('rei', 'ayanami-01');
    assert.equal((await r.pub['POST /api/join']({}, req(p.token)))[1].ok, true, 'players play');
    assert.equal((await r.pub['POST /api/beat']({}, req()))[1].reason, 'no-session');
    assert.equal((await r.pub['GET /api/servers']({}, req()))[1].ok, true);
  } finally {
    r.accounts.close();
  }
});

test('the public door limits logins per connection per minute', async () => {
  const r = await rig();
  try {
    await r.accounts.register('rei', 'ayanami-01');
    for (let i = 0; i < LOGIN_PER_MIN; i++) assert.equal((await r.pub['POST /api/login']({ user: 'rei', pass: `nope-${i}` }, req(null, '198.51.100.1')))[1].reason, i < 5 ? 'bad-login' : 'locked');
    assert.deepEqual((await r.pub['POST /api/login']({ user: 'rei', pass: 'ayanami-01' }, req(null, '198.51.100.1')))[1], { ok: false, reason: 'rate-limited' });
    r.t.now += 31_000;
    assert.equal((await r.pub['POST /api/login']({ user: 'rei', pass: 'ayanami-01' }, req(null, '198.51.100.2')))[1].ok, true, 'another connection is not held back');
    r.t.now += MIN;
    assert.equal((await r.pub['POST /api/login']({ user: 'rei', pass: 'ayanami-01' }, req(null, '198.51.100.1')))[1].ok, true, 'a minute later it may try again');
  } finally {
    r.accounts.close();
  }
});

test('the public door limits new accounts per connection and per day; refused tries do not count', async () => {
  const r = await rig();
  try {
    const reg = (user, client = '198.51.100.7', pass = 'long-enough-1') => r.pub['POST /api/register']({ user, pass }, req(null, client)).then((x) => x[1]);
    assert.equal((await reg('x')).reason, 'bad-name');
    assert.equal((await reg('darkxwolf17')).reason, 'taken');
    for (let i = 0; i < REGISTER_PER_IP_DAY; i++) assert.equal((await reg(`p${i}-one`)).ok, true);
    assert.deepEqual(await reg('one-more'), { ok: false, reason: 'register-limit' });
    let made = REGISTER_PER_IP_DAY;
    for (let c = 0; made < REGISTER_PER_DAY; c++) {
      for (let i = 0; i < REGISTER_PER_IP_DAY && made < REGISTER_PER_DAY; i++, made++) assert.equal((await reg(`n${c}-${i}`, `192.0.2.${c}`)).ok, true);
    }
    assert.deepEqual(await reg('late-comer', '192.0.2.250'), { ok: false, reason: 'register-limit' }, 'the day is full for everyone');
    r.t.now += DAY + 1;
    assert.equal((await reg('next-day')).ok, true);
  } finally {
    r.accounts.close();
  }
});

test('the client address is the last X-Forwarded-For entry, the one our own proxy wrote; earlier ones can be made up', () => {
  assert.equal(forwardedIp({ 'x-forwarded-for': '1.2.3.4, 203.0.113.9' }), '203.0.113.9');
  assert.equal(forwardedIp({ 'x-forwarded-for': '1.2.3.4,203.0.113.9 ' }), '203.0.113.9');
  assert.equal(forwardedIp({ 'x-forwarded-for': '1.2.3.4, <script>' }), null, 'a bad last entry is not swapped for an earlier one');
  assert.equal(forwardedIp({ 'x-forwarded-for': '203.0.113.9' }), '203.0.113.9');
  assert.equal(forwardedIp({ 'x-forwarded-for': ' 2001:db8::7 ' }), '2001:db8::7');
  assert.equal(forwardedIp({ 'x-forwarded-for': '<script>' }), null);
  assert.equal(forwardedIp({ 'x-forwarded-for': '' }), null);
  assert.equal(forwardedIp({}), null);
  assert.deepEqual(identify('203.0.113.9', { ip: '10.0.0.5', mac: '10-6F-D9-9C-83-77' }, { internet: true }), { ip: '203.0.113.9', mac: null, source: 'internet · MAC not visible' });
  assert.equal(identify(null, null, { internet: true }).ip, 'unknown');
  assert.equal(identify('127.0.0.1', { ip: '10.0.0.5', mac: '10-6F-D9-9C-83-77' }).mac, '10:6F:D9:9C:83:77', 'this PC as before');
});

test('the public door takes only this machine and the listed sites', () => {
  const sites = ['https://visit-colorado.vercel.app'];
  assert.equal(allowedOrigin('https://visit-colorado.vercel.app', sites), true);
  assert.equal(allowedOrigin('http://localhost:5173', sites), true);
  assert.equal(allowedOrigin('https://evil.vercel.app', sites), false);
  assert.equal(allowedOrigin('https://visit-colorado.vercel.app/', sites), false);
  assert.equal(allowedOrigin('https://visit-colorado.vercel.app'), false, 'no sites, no strangers');
});

test('admin.js: status, then set reads the password from stdin', () => {
  const db = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'uzi-')), 'uzi.db');
  const script = fileURLToPath(new URL('../pods/admin.js', import.meta.url));
  const run = (args, input) => execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', script, ...args], { env: { ...process.env, UZI_DB: db }, input, encoding: 'utf8' }).trim();
  assert.equal(run(['status']), 'unset');
  assert.throws(() => run(['set'], 'short\r\n'), /refused: short-password/);
  assert.equal(run(['set'], '﻿snow-falls-on-copper ü\r\n'), 'admin password set');
  assert.equal(run(['status']), 'set');
  const check = openAccounts(db);
  return check.login('darkxwolf17', 'snow-falls-on-copper ü').then((r) => {
    check.close();
    assert.equal(r.ok, true, 'the newline and a BOM are dropped, the rest is kept');
  });
});
