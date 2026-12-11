import { test, ok, eq } from './run.js';
import { checkLogin, USER, MAX_TRIES, LOCK_MS } from '../../src/terminal/login.js';

test('login: only lain / copper9', () => {
  ok(checkLogin('lain', 'copper9'));
  ok(checkLogin('  lain ', 'copper9'), 'username trimmed');
  for (const [u, p] of [['Lain', 'copper9'], ['lain', 'Copper9'], ['lain', 'copper9 '], ['', 'copper9'], ['copper9', 'lain'], ['lain', '']]) {
    ok(!checkLogin(u, p), `${u} / ${p}`);
  }
  eq(USER, 'lain');
  eq(MAX_TRIES, 3);
  eq(LOCK_MS, 5000);
});
