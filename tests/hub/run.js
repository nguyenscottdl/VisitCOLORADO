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
  // ?grep=text runs only the tests whose name holds it
  const grep = new URLSearchParams(location.search).get('grep');
  const named = grep ? tests.filter((t) => t.name.includes(grep)) : tests;
  // ?part=1/3 runs the first third, so a long file can run in parts at once
  const [part, parts] = (new URLSearchParams(location.search).get('part') ?? '1/1').split('/').map(Number);
  const list = named.filter((_, i) => i % parts === part - 1);
  for (const e of loadErrors) {
    failed++;
    lines.push(`FAIL load ${e.file}: ${e.message}`);
  }
  for (const t of list) {
    const t0 = performance.now();
    document.title = [`${lines.length}/${list.length} ${t.name}`, ...lines.filter((l) => l.startsWith('FAIL'))].join(' | ').slice(0, 1500);
    try {
      await t.fn();
      lines.push(`ok   ${t.name} (${Math.round(performance.now() - t0)} ms)`);
    } catch (e) {
      failed++;
      lines.push(`FAIL ${t.name}: ${e instanceof Fail ? e.message : e && e.stack ? e.stack.split('\n')[0] : e}`);
    }
  }
  if (!list.length && !failed) {
    failed = 1;
    lines.push('FAIL no tests ran (is the ?only= name right?)');
  }
  const verdict = failed ? `FAIL ${failed}` : `ALL PASS ${list.length}`;
  out.textContent = `${verdict}\n${lines.join('\n')}`;
  // The title carries the failures too, for the headless runner.
  document.title = [verdict, ...lines.filter((l) => l.startsWith('FAIL'))].join(' | ').slice(0, 1500);
  return failed;
}
