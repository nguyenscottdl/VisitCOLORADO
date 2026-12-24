// Gate account routes and the role guard; answers are 200 with ok and a reason, like every gate route

// Token from an Authorization: Bearer header, or null
export function bearer(headers) {
  const m = /^Bearer ([\w-]{20,100})$/.exec(String(headers?.authorization ?? ''));
  return m ? m[1] : null;
}

const text = (v) => (typeof v === 'string' ? v : '');

// register, login, logout and me; admins: false keeps admin accounts out
export function authRoutes(accounts, { admins = true } = {}) {
  return {
    'POST /api/register': async (b) => [200, await accounts.register(text(b.user).trim(), text(b.pass))],
    'POST /api/login': async (b) => [200, await accounts.login(text(b.user).trim(), text(b.pass), { admins })],
    'POST /api/logout': async (b, req) => {
      accounts.logout(bearer(req.headers));
      return [200, { ok: true }];
    },
    'GET /api/me': async (b, req) => {
      const who = accounts.session(bearer(req.headers));
      return [200, who ? { ok: true, ...who } : { ok: false, reason: 'no-session' }];
    },
  };
}

// Runs route only for a live session; 'admin' also needs the admin role
export function needs(role, route, accounts) {
  return async (b, req) => {
    const who = accounts.session(bearer(req.headers));
    if (!who) return [200, { ok: false, reason: 'no-session' }];
    if (role === 'admin' && who.role !== 'admin') return [200, { ok: false, reason: 'admin-only' }];
    return route(b, req, who);
  };
}
