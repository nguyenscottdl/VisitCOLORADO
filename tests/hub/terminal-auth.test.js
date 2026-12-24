import { test, ok, eq } from './run.js';
import { createAuth, KEY } from '../../src/terminal/auth.js';
import { request } from '../../src/uzi/gate.js';
import { fakeAccounts } from './fake-accounts.js';

const mem = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};
const make = (accounts = fakeAccounts(), storage = mem()) => ({ accounts, storage, auth: createAuth({ base: () => 'http://localhost:7070', fetch: accounts.fetch, storage }) });

test('auth: the session lives in vc-term-session, never under the rm- keys', () => {
  eq(KEY, 'vc-term-session');
});

test('auth: login keeps a token, never the password; logout forgets it and tells the gate', async () => {
  const { auth, storage, accounts } = make();
  eq(auth.saved(), false);
  const r = await auth.login('darkxwolf17', 'test-admin-pass-1');
  eq(r.ok, true);
  eq(auth.user(), 'darkxwolf17');
  eq(auth.role(), 'admin');
  eq(auth.isAdmin(), true);
  ok(auth.token(), 'a token');
  const raw = storage.getItem(KEY);
  ok(raw && !raw.includes('test-admin-pass-1'), raw);
  eq(JSON.parse(raw).user, 'darkxwolf17');
  auth.logout();
  eq(storage.getItem(KEY), null);
  eq(auth.user(), null);
  eq(auth.token(), null);
  eq(auth.isAdmin(), false);
  eq(accounts.count('/api/logout'), 1);
  eq(accounts.calls.at(-1).auth.startsWith('Bearer tok'), true, 'the gate ends that session');
});

test('auth: register makes a player; refusals come back as reasons', async () => {
  const { auth } = make();
  const r = await auth.register('lain', 'navi-wired-7');
  eq(r.ok, true);
  eq(auth.user(), 'lain');
  eq(auth.role(), 'player');
  eq(auth.isAdmin(), false);
  const again = await createAuth({ base: () => 'http://localhost:7070', fetch: fakeAccounts({ users: { lain: { pass: 'x', role: 'player' } } }).fetch, storage: mem() }).register('Lain', 'navi-wired-7');
  eq(again.reason, 'taken');
  const bad = await make().auth.login('darkxwolf17', 'nope');
  eq(bad.reason, 'bad-login');
});

test('auth: an unreachable gate is a reason, not a throw', async () => {
  const accounts = fakeAccounts();
  accounts.up = false;
  const { auth } = make(accounts);
  eq((await auth.login('darkxwolf17', 'test-admin-pass-1')).reason, 'unreachable');
  eq((await auth.register('lain', 'navi-wired-7')).reason, 'unreachable');
  eq(auth.user(), null);
});

test('auth: resume asks the gate; an ended session is forgotten, an unreachable gate keeps it', async () => {
  const accounts = fakeAccounts();
  const storage = mem();
  const first = createAuth({ base: () => 'http://localhost:7070', fetch: accounts.fetch, storage });
  await first.login('darkxwolf17', 'test-admin-pass-1');
  const second = createAuth({ base: () => 'http://localhost:7070', fetch: accounts.fetch, storage });
  eq(second.saved(), true);
  eq(second.user(), null, 'not trusted until the gate says so');
  const r = await second.resume();
  eq(r.ok, true);
  eq(second.user(), 'darkxwolf17');
  eq(second.role(), 'admin');
  accounts.up = false;
  const third = createAuth({ base: () => 'http://localhost:7070', fetch: accounts.fetch, storage });
  eq((await third.resume()).reason, 'unreachable');
  ok(storage.getItem(KEY), 'kept for when the gate is back');
  accounts.up = true;
  accounts.tokens.clear();
  eq((await third.resume()).reason, 'no-session');
  eq(storage.getItem(KEY), null, 'an ended session is dropped');
  eq((await third.resume()).reason, 'no-session', 'nothing saved');
  for (const odd of ['darkxwolf17', '{', '{"token":5}', '[]']) {
    const a = createAuth({ base: () => 'http://localhost:7070', fetch: accounts.fetch, storage: mem({ [KEY]: odd }) });
    eq(a.saved(), false, odd);
  }
});

test('auth: request sends the token as a Bearer header, and only when there is one', async () => {
  const seen = [];
  const fetch = async (url, init) => {
    seen.push(init.headers);
    return { ok: true, json: async () => ({ ok: true }) };
  };
  await request('http://localhost:7070', '/api/me', { fetch, token: 'abc' });
  await request('http://localhost:7070', '/api/servers', { fetch });
  eq(seen[0].authorization, 'Bearer abc');
  eq('authorization' in seen[1], false);
});

test('auth: the Terminal ships no password', async () => {
  for (const f of ['/src/terminal/login.js', '/src/terminal/terminal.js', '/src/terminal/auth.js']) {
    const src = await (await fetch(f, { cache: 'no-store' })).text();
    ok(!src.includes('copper9'), `${f} has no password`);
  }
});
