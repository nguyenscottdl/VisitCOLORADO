// An accounts gate in memory for the Terminal tests; set up = false to take it offline
export function fakeAccounts({ users = { darkxwolf17: { pass: 'test-admin-pass-1', role: 'admin' } } } = {}) {
  const a = { up: true, locked: false, calls: [], users: new Map(), tokens: new Map(), extra: null };
  for (const [name, u] of Object.entries(users)) a.users.set(name.toLowerCase(), { name, ...u });
  let next = 0;
  const reply = (body) => ({ ok: true, status: 200, json: async () => body });
  const issue = (u) => {
    const token = `tok${++next}-${'x'.repeat(40)}`;
    a.tokens.set(token, u);
    return { ok: true, user: u.name, role: u.role, token };
  };
  a.count = (path) => a.calls.filter((c) => c.path === path).length;
  a.fetch = async (url, init = {}) => {
    const path = new URL(url).pathname;
    const body = init.body ? JSON.parse(init.body) : {};
    const auth = init.headers?.authorization ?? '';
    a.calls.push({ path, body, auth });
    if (!a.up) throw new TypeError('Failed to fetch');
    const who = a.tokens.get(auth.replace(/^Bearer /, '')) ?? null;
    if (path === '/api/login') {
      if (a.locked) return reply({ ok: false, reason: 'locked' });
      const u = a.users.get(String(body.user).toLowerCase());
      return reply(u && u.pass === body.pass ? issue(u) : { ok: false, reason: 'bad-login' });
    }
    if (path === '/api/register') {
      if (a.users.has(String(body.user).toLowerCase())) return reply({ ok: false, reason: 'taken' });
      const u = { name: body.user, pass: body.pass, role: 'player' };
      a.users.set(u.name.toLowerCase(), u);
      return reply(issue(u));
    }
    if (path === '/api/me') return reply(who ? { ok: true, user: who.name, role: who.role } : { ok: false, reason: 'no-session' });
    if (path === '/api/logout') {
      a.tokens.delete(auth.replace(/^Bearer /, ''));
      return reply({ ok: true });
    }
    if (a.extra) return reply(await a.extra(path, body, who));
    return reply({ ok: false, reason: 'bad-request' });
  };
  return a;
}
