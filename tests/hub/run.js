// A tiny in-browser test runner for the VisitCOLORADO hub

const tests = [];

export function test(name, fn) {
  tests.push({ name, fn });
}

class Fail extends Error {}

export function ok(v, msg = 'expected truthy') {
  if (!v) throw new Fail(msg);
}

export function eq(a, b, msg = '') {
  if (a !== b) throw new Fail(`${msg ? msg + ': ' : ''}expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

export function near(a, b, eps, msg = '') {
  if (!(Math.abs(a - b) <= eps)) throw new Fail(`${msg ? msg + ': ' : ''}expected ${b} ± ${eps}, got ${a}`);
}

export async function run(loadErrors = []) {
  const out = document.getElementById('out');
  const lines = [];
  let failed = 0;
  for (const e of loadErrors) {
    failed++;
    lines.push(`FAIL load ${e.file}: ${e.message}`);
  }
  for (const t of tests) {
    const t0 = performance.now();
    try {
      await t.fn();
      lines.push(`ok   ${t.name} (${Math.round(performance.now() - t0)} ms)`);
    } catch (e) {
      failed++;
      lines.push(`FAIL ${t.name}: ${e instanceof Fail ? e.message : e && e.stack ? e.stack.split('\n')[0] : e}`);
    }
  }
  if (!tests.length && !failed) {
    failed = 1;
    lines.push('FAIL no tests ran (is the ?only= name right?)');
  }
  const verdict = failed ? `FAIL ${failed}` : `ALL PASS ${tests.length}`;
  out.textContent = `${verdict}\n${lines.join('\n')}`;
  // The title carries the failures too, for the headless runner.
  document.title = [verdict, ...lines.filter((l) => l.startsWith('FAIL'))].join(' | ').slice(0, 1500);
  return failed;
}
