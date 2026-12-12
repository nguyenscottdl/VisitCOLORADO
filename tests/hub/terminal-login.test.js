import { test, ok, eq } from './run.js';
import { checkLogin, USER, MAX_TRIES, LOCK_MS } from '../../src/terminal/login.js';

test('login: only darkxwolf17 / copper9', () => {
  ok(checkLogin('darkxwolf17', 'copper9'));
  ok(checkLogin('  darkxwolf17 ', 'copper9'), 'username trimmed');
  for (const [u, p] of [['lain', 'copper9'], ['Darkxwolf17', 'copper9'], ['DARKXWOLF17', 'copper9'], ['darkxwolf17', 'Copper9'], ['darkxwolf17', 'copper9 '], ['', 'copper9'], ['copper9', 'darkxwolf17'], ['darkxwolf17', '']]) {
    ok(!checkLogin(u, p), `${u} / ${p}`);
  }
  eq(USER, 'darkxwolf17');
  eq(MAX_TRIES, 3);
  eq(LOCK_MS, 5000);
});
