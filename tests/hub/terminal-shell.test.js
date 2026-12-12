import { test, ok, eq } from './run.js';
import { run } from '../../src/terminal/shell.js';

const ctx = { now: () => new Date(Date.UTC(2026, 11, 11, 14, 32, 7)), user: 'darkxwolf17' };

test('shell: commands', () => {
  const help = run('help', ctx).out.join(' ');
  for (const c of ['help', 'date', 'whoami', 'clear', 'logout', 'exit']) ok(help.includes(c), `help lists ${c}: ${help}`);
  eq(run('whoami', ctx).out.join(), 'darkxwolf17');
  ok(run('date', ctx).out.join(' ').includes('GST 12026.345 · 14:32:07'), run('date', ctx).out.join(' '));
  eq(run('clear', ctx).action, 'clear');
  eq(run('logout', ctx).action, 'logout');
  eq(run('exit', ctx).action, 'exit');
  eq(run('  WHOAMI ', ctx).out.join(), 'darkxwolf17', 'trimmed, any case');
  eq(run('  ', ctx).out.length, 0);
  eq(run('', ctx).action, undefined);
  eq(run('kubectl get pods', ctx).out.join(), 'kubectl: command not found');
});
