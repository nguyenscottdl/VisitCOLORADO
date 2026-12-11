// Shell commands: system, files and programs

import { gst } from './gst.js';
import { resolvePath, kindOf, human, suggest } from './fs.js';
import { runBat } from './bat.js';
import { loadPicture } from './picture.js';

const HELP = [
  'commands:',
  '  help          this list',
  '  ls [path]     list files',
  '  cd [path]     change folder',
  '  cat <file>    read a text file',
  '  open <image>  view an image as ASCII',
  '  run <file>    run a .bat file',
  '  date          galactic and local time',
  '  whoami        who is logged in',
  '  clear         clear the screen',
  '  logout        back to the login',
  '  exit          back to VisitCOLORADO',
];

const MAX_TEXT = 262144;
const FILE_CMDS = ['ls', 'cd', 'cat', 'open', 'run'];

// Splits a command line; quotes and "\ " keep spaces, other backslashes are slashes
export function words(line) {
  const s = String(line);
  const out = [];
  let cur = '';
  let has = false;
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') {
      quoted = true;
      has = true;
    } else if (c === '\\') {
      const n = s[i + 1];
      if (n !== undefined && /[\s"\\]/.test(n)) {
        cur += n;
        i++;
      } else cur += '/';
      has = true;
    } else if (/\s/.test(c)) {
      if (has) out.push(cur);
      cur = '';
      has = false;
    } else {
      cur += c;
      has = true;
    }
  }
  if (has) out.push(cur);
  return out;
}

export const promptFor = (user, cwd) => `${user}@copper9:~${cwd ? `/${cwd}` : ''}$`;

const base = (p) => p.slice(p.lastIndexOf('/') + 1);
const parentOf = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');
const width = (line) => line.reduce((n, s) => n + s[0].length, 0);

// Runs one command line; file commands return a promise
export function run(line, ctx) {
  const w = words(line);
  if (!w.length) return { out: [] };
  const cmd = w[0].toLowerCase();
  if (FILE_CMDS.includes(cmd)) return files(cmd, w.slice(1), ctx);
  switch (cmd) {
    case 'help':
      return { out: HELP };
    case 'date': {
      const d = ctx.now();
      return { out: [gst(d), `local: ${d.toLocaleString()}`] };
    }
    case 'whoami':
      return { out: [ctx.user] };
    case 'clear':
      return { out: [], action: 'clear' };
    case 'logout':
      return { out: ['logged out'], action: 'logout' };
    case 'exit':
      return { out: ['connection closed'], action: 'exit' };
    default:
      return { out: [`${w[0]}: command not found`] };
  }
}

// ls, cd, cat, open and run against the home folder
async function files(cmd, args, { fs, cwd = '', cols = 76, cellAspect = 0.5, picture = loadPicture }) {
  let map;
  try {
    map = await fs.list();
  } catch {
    return { out: [`${cmd}: cannot read ~ (no listing)`] };
  }
  const arg = args[0];
  const entry = (p) => (p === '' ? { path: '', size: 0, dir: true } : map.get(p));
  const sized = async (v) => {
    const st = fs.stat ? await fs.stat(v.path) : map.has(v.path) ? { size: v.size ?? 0 } : null;
    return st ? { ...v, size: st.size } : null;
  };
  const missing = (p, what) => {
    const hint = suggest(map, p);
    const rel = hint && cwd && hint.startsWith(`${cwd}/`) ? hint.slice(cwd.length + 1) : hint;
    return { out: [`${cmd}: ${arg}: ${what}${hint ? ` (did you mean ${rel}?)` : ''}`] };
  };

  if (cmd === 'cd') {
    if (!arg) return { out: [], cwd: '' };
    const p = resolvePath(cwd, arg);
    const e = entry(p);
    if (!e) return missing(p, 'No such file or directory');
    if (!e.dir) return { out: [`cd: ${arg}: Not a directory`] };
    return { out: [], cwd: p };
  }

  if (cmd === 'ls') {
    const p = arg ? resolvePath(cwd, arg) : cwd;
    const e = entry(p);
    if (!e) return missing(p, 'No such file or directory');
    const items = e.dir ? [...map.values()].filter((v) => parentOf(v.path) === p) : [e];
    const byName = (a, b) => (base(a.path) < base(b.path) ? -1 : 1);
    const dirs = items.filter((v) => v.dir).sort(byName);
    // sizes no list gave; files that are gone drop out
    const known = await Promise.all(items.filter((v) => !v.dir).map(async (v) => (v.size != null ? v : sized(v))));
    const plain = known.filter(Boolean).sort(byName);
    const pad = Math.max(0, ...plain.map((v) => base(v.path).length)) + 2;
    return {
      out: [...dirs.map((d) => [[`${base(d.path)}/`, 'bright']]), ...plain.map((f) => `${base(f.path).padEnd(pad)}${human(f.size)}`)],
    };
  }

  if (!arg) return { out: [`${cmd}: missing file name`] };
  const p = resolvePath(cwd, arg);
  // unlisted or unsized files are looked up by name
  let e = entry(p);
  if (!e?.dir && e?.size == null) e = await sized(e ?? { path: p, size: null, dir: false });
  if (!e) return missing(p, 'No such file');
  if (e.dir) return { out: [`${cmd}: ${arg}: Is a directory`] };
  const kind = kindOf(p, e);

  if (cmd === 'open') {
    if (kind !== 'image') return { out: [`open: ${arg}: not an image — try: cat ${arg}`] };
    try {
      const rows = await picture(fs.url(p), cols, cellAspect);
      return { out: rows, note: `opened ${arg} (${Math.max(0, ...rows.map(width))}×${rows.length} characters)` };
    } catch {
      return { out: [`open: ${arg}: cannot read image`] };
    }
  }

  if (cmd === 'cat' && kind === 'image') return { out: [`cat: ${arg}: is an image — try: open ${arg}`] };
  if (cmd === 'run' && kind !== 'bat') return { out: [`run: ${arg}: not a program`] };
  if (e.size > MAX_TEXT) return { out: [`${cmd}: ${arg}: too large (over 256 K)`] };
  let read;
  try {
    read = await fs.readText(p);
  } catch {
    return { out: [`${cmd}: ${arg}: cannot read file`] };
  }
  if (read.binary) return { out: [`${cmd}: ${arg}: binary file`] };

  if (cmd === 'run') {
    const { out, start } = runBat(read.text);
    return start.length ? { out, action: 'start', start, file: base(p) } : { out };
  }
  const lines = read.text.replace(/\t/g, '    ').split(/\r?\n/);
  if (lines.length && lines.at(-1) === '') lines.pop();
  return { out: lines };
}
