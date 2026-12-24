// The gate's two doors: this PC gets every route, the internet only what players need

import { authRoutes, needs } from './guard.js';

export const ADMIN_ROUTES = ['GET /api/state', 'POST /api/kick', 'POST /api/scale'];
export const PLAYER_ROUTES = ['POST /api/join', 'POST /api/beat', 'POST /api/leave'];
const OPEN_ROUTES = ['GET /api/health', 'GET /api/servers', 'POST /api/logout', 'GET /api/me'];
export const LOGIN_PER_MIN = 10;
export const REGISTER_PER_IP_DAY = 3;
export const REGISTER_PER_DAY = 50;
const MIN = 60_000;
const DAY = 86_400_000;
const refuse = (reason) => [200, { ok: false, reason }];

// the local door: the controls need the admin, playing needs any account
export function localApi(routes, accounts) {
  const api = { ...routes, ...authRoutes(accounts) };
  for (const name of ADMIN_ROUTES) api[name] = needs('admin', routes[name], accounts);
  for (const name of PLAYER_ROUTES) api[name] = needs('player', routes[name], accounts);
  return api;
}

// the public door: player routes only, admins refused, logins and new accounts limited per connection
export function publicApi(routes, accounts, limits) {
  const local = localApi(routes, accounts);
  const auth = authRoutes(accounts, { admins: false });
  const api = {};
  for (const name of [...OPEN_ROUTES, ...PLAYER_ROUTES]) api[name] = local[name];
  for (const name of ADMIN_ROUTES) api[name] = async () => refuse('local-only');
  const from = (req) => req.client ?? 'unknown';
  api['POST /api/login'] = async (b, req) => {
    const key = `login ${from(req)}`;
    if (limits.count(key, MIN) >= LOGIN_PER_MIN) return refuse('rate-limited');
    limits.add(key);
    return auth['POST /api/login'](b, req);
  };
  api['POST /api/register'] = async (b, req) => {
    const key = `register ${from(req)}`;
    if (limits.count('register', DAY) >= REGISTER_PER_DAY || limits.count(key, DAY) >= REGISTER_PER_IP_DAY) return refuse('register-limit');
    const out = await auth['POST /api/register'](b, req);
    if (out[1].ok) {
      limits.add(key);
      limits.add('register');
    }
    return out;
  };
  return api;
}
