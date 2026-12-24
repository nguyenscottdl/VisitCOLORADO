import { test, eq } from './run.js';
import * as login from '../../src/terminal/login.js';

test('login: three wrong tries lock the fields for 5 s; no names or passwords in the client', () => {
  eq(login.MAX_TRIES, 3);
  eq(login.LOCK_MS, 5000);
  eq('checkLogin' in login, false);
  eq('USER' in login, false);
});
