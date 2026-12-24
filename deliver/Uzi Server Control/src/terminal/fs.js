// Home folder: listing, paths, file kinds and reads

export const HOME = 'Assets/Terminal/';
export const LISTING = 'Assets/Terminal.json';
export const LIST_FILE = 'files.txt';

// Files that ship with the site, so they list on any server
export const SHIPPED = ['readme.txt', 'cyn.bat', 'uzi.bat'];

const DEPTH = 3;
const MAX = 300;

const IMAGES = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg'];

// Adds listing items to map; a known size or a folder flag wins over an unknown one
function addEntries(map, items) {
  for (const item of items) {
    const raw = String(item?.path ?? '');
    const dir = raw.endsWith('/');
    const key = raw.replace(/^\/+|\/+$/g, '');
    if (!key) continue;
    const parts = key.split('/');
    for (let i = 1; i < parts.length; i++) {
      const p = parts.slice(0, i).join('/');
      const had = map.get(p);
      if (!had || !had.dir) map.set(p, { path: p, size: 0, dir: true });
    }
    const had = map.get(key);
    const size = dir ? 0 : item.size == null ? null : Number(item.size) || 0;
    if (had?.dir) continue;
    if (had && !dir && size == null) continue;
    map.set(key, { path: key, size, dir });
  }
  return map;
}

// Listing array to a Map of home-relative paths
export function parseListing(json) {
  if (!Array.isArray(json)) throw new TypeError('listing must be an array');
  return addEntries(new Map(), json);
}

// Resolves arg against cwd; never above home
export function resolvePath(cwd, arg) {
  let s = String(arg ?? '');
  let out = [];
  if (s === '~' || s.startsWith('~/')) s = s.slice(1);
  else if (!s.startsWith('/')) out = cwd ? cwd.split('/') : [];
  for (const seg of s.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') out.pop();
    else out.push(seg);
  }
  return out.join('/');
}

export function kindOf(path, entry) {
  if (entry?.dir) return 'dir';
  const name = String(path).toLowerCase();
  const dot = name.lastIndexOf('.');
  const ext = dot > name.lastIndexOf('/') ? name.slice(dot) : '';
  if (IMAGES.includes(ext)) return 'image';
  if (ext === '.bat') return 'bat';
  return 'text';
}

export function human(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} K`;
  return `${(size / (1024 * 1024)).toFixed(1)} M`;
}

// Entry that differs only in case
export function suggest(map, path) {
  const lower = String(path).toLowerCase();
  for (const key of map.keys()) if (key !== path && key.toLowerCase() === lower) return key;
  return null;
}

export function createFs({ fetch = globalThis.fetch.bind(globalThis), base = './' } = {}) {
  const enc = (path) => String(path).split('/').map(encodeURIComponent).join('/');
  const url = (path) => base + HOME + enc(path);
  const dirUrl = (path) => base + HOME + (path ? `${enc(path)}/` : '');
  // a fresh 2xx response, or null
  const get = async (u) => {
    try {
      const r = await fetch(u, { cache: 'no-store' });
      return r.ok ? r : null;
    } catch {
      return null;
    }
  };
  // server features this server lacks are not asked again this visit
  const lacks = new Set();
  const optional = async (u) => {
    if (lacks.has(u)) return null;
    const r = await get(u);
    if (!r) lacks.add(u);
    return r;
  };

  // Assets/Terminal.json from the Vite dev server or build
  async function fromJson() {
    const r = await optional(base + LISTING);
    try {
      const j = r && (await r.json());
      return Array.isArray(j) ? j : [];
    } catch {
      return [];
    }
  }

  // the server's own folder pages, read a few levels deep
  async function fromPages() {
    const out = [];
    const seen = new Set();
    const walk = async (path, depth) => {
      if (depth > DEPTH || out.length >= MAX) return;
      const r = await (path ? get : optional)(dirUrl(path));
      if (!r || !/html/i.test(r.headers.get('content-type') || '')) return;
      const page = new URL(dirUrl(path), location.href);
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      const subs = [];
      for (const a of doc.querySelectorAll('a[href]')) {
        let rest;
        try {
          const u = new URL(a.getAttribute('href'), page);
          if (u.origin !== page.origin || u.search || !u.pathname.startsWith(page.pathname)) continue;
          rest = decodeURIComponent(u.pathname.slice(page.pathname.length));
        } catch {
          continue;
        }
        const name = rest.replace(/\/$/, '');
        if (!name || name.startsWith('.') || name.includes('/')) continue;
        const rel = path ? `${path}/${name}` : name;
        if (seen.has(rel)) continue;
        seen.add(rel);
        if (rest.endsWith('/')) {
          out.push({ path: `${rel}/` });
          subs.push(rel);
        } else out.push({ path: rel });
        if (out.length >= MAX) break;
      }
      for (const s of subs) await walk(s, depth + 1);
    };
    await walk('', 1);
    return out;
  }

  // files.txt: one path per line, folders end in /, # starts a comment line
  async function fromFile() {
    const r = await get(url(LIST_FILE));
    if (!r) return [];
    const lines = (await r.text()).split(/\r?\n/).map((l) => l.trim());
    return [{ path: LIST_FILE }, ...lines.filter((l) => l && !l.startsWith('#')).map((l) => ({ path: l.replace(/^\.\//, '') }))];
  }

  return {
    url,
    // every source merged; the shipped files are always there
    async list() {
      const [json, pages, file] = await Promise.all([fromJson(), fromPages(), fromFile()]);
      const map = addEntries(new Map(), SHIPPED.map((path) => ({ path })));
      for (const items of [json, pages, file]) addEntries(map, items);
      return map;
    },
    // { size } of a file, or null when it is not there
    async stat(path) {
      const r = await get(url(path));
      if (!r) return null;
      const n = r.headers.get('content-length');
      if (n !== null && Number.isFinite(Number(n))) {
        r.body?.cancel().catch(() => {});
        return { size: Number(n) };
      }
      return { size: (await r.arrayBuffer()).byteLength };
    },
    async readText(path) {
      const res = await fetch(url(path), { cache: 'no-store' });
      if (!res.ok) throw new Error(`read ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      const binary = bytes.subarray(0, 4096).includes(0);
      return { text: binary ? '' : new TextDecoder('utf-8').decode(bytes), binary };
    },
  };
}
