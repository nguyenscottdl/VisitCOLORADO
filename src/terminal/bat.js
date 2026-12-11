// Tiny .bat interpreter: echo, rem and start

export const PROGRAMS = ['singularity'];

const unknown = (name) => `'${name}' is not recognized as an internal or external command`;

export function runBat(text) {
  const out = [];
  const start = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const low = line.toLowerCase();
    if (/^@?echo\s+(on|off)$/.test(low)) continue;
    if (low === 'rem' || low.startsWith('rem ') || line.startsWith('::')) continue;
    if (low === 'echo.') {
      out.push('');
      continue;
    }
    if (low.startsWith('echo ')) {
      out.push(line.slice(5));
      continue;
    }
    if (low === 'start' || low.startsWith('start ')) {
      const name = line.slice(5).trim().replace(/^""\s*/, '');
      if (PROGRAMS.includes(name.toLowerCase())) start.push(name.toLowerCase());
      else out.push(unknown(name.split(/\s+/)[0] || 'start'));
      continue;
    }
    out.push(unknown(line.split(/\s+/)[0]));
  }
  return { out, start };
}
