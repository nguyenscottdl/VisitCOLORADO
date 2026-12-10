/* "My crate": albums the visitor adds from search. Private first: kept in
   this browser's localStorage only, never sent anywhere. */

const KEY = 'ewf-crate';
const FIELDS = ['id', 'artistId', 'artist', 'title', 'year', 'date', 'label', 'genre', 'count', 'art100', 'url', 'cc'];

let usable = true;
let cache = null;

function read() {
  if (cache) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    cache = v && v.v === 1 && Array.isArray(v.adds) ? v : { v: 1, adds: [] };
  } catch {
    usable = false;
    cache = { v: 1, adds: [] };
  }
  return cache;
}

function write(next) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    cache = next;
    return true;
  } catch {
    usable = false;
    return false;
  }
}

/** Can this browser keep the crate? (private windows and blocked storage can't) */
export function canStore() {
  if (!usable) return false;
  try {
    localStorage.setItem(`${KEY}-probe`, '1');
    localStorage.removeItem(`${KEY}-probe`);
    return true;
  } catch {
    usable = false;
    return false;
  }
}

/** Newest first. */
export const myAlbums = () => read().adds.slice();

export const inMyCrate = (id) => read().adds.some((a) => a.id === id);

const slim = (a) => Object.fromEntries(FIELDS.filter((k) => a[k] != null && a[k] !== '').map((k) => [k, a[k]]));

/** Add an album. Returns false when storage is blocked. */
export function addAlbum(a) {
  const cur = read();
  if (cur.adds.some((x) => x.id === a.id)) return true;
  return write({ v: 1, adds: [{ ...slim(a), added: new Date().toISOString() }, ...cur.adds] });
}

/** Remove an album; returns { album, at } so it can be put back. */
export function removeAlbum(id) {
  const cur = read();
  const at = cur.adds.findIndex((a) => a.id === id);
  if (at < 0) return null;
  const adds = cur.adds.slice();
  const [album] = adds.splice(at, 1);
  return write({ v: 1, adds }) ? { album, at } : null;
}

export function restoreAlbum({ album, at }) {
  const cur = read();
  if (cur.adds.some((a) => a.id === album.id)) return true;
  const adds = cur.adds.slice();
  adds.splice(Math.min(at, adds.length), 0, album);
  return write({ v: 1, adds });
}

// another tab changed the crate
window.addEventListener('storage', (e) => {
  if (e.key === KEY) cache = null;
});
