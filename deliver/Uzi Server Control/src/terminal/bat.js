// Tiny .bat interpreter: echo, rem, start and connect (a Uzi server)

import { resolveServer, SERVERS } from '../../uzi/pods/logic.js';

export const PROGRAMS = ['singularity', 'uzi'];

const unknown = (name) => `'${name}' is not recognized as an internal or external command`;

// %1..%9 are the words after the file name
const expand = (line, args) => line.replace(/%([1-9])/g, (_, n) => args[n - 1] ?? '');

// connect is null with no connect line, 'auto' when no server is named
export function runBat(text, args = []) {
  const out = [];
  const start = [];
  let connect = null;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = expand(raw.trim(), args).trim();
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
    if (low === 'connect' || low.startsWith('connect ')) {
      const name = line.slice(7).trim();
      const id = resolveServer(name);
      if (id === null) {
        out.push(`connect: unknown server '${name}' (${SERVERS.map((s) => s.id).join(', ')})`);
        return { out, start: [], connect: null };
      }
      connect = id;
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
  return { out, start, connect };
}
