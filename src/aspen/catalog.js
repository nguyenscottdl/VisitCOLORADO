/* The record catalogue: our curated crates (Assets/Data/albums.json) plus
   Apple's public catalogue (iTunes Search API) for track lists, 30-second
   previews, search and the endless rock crate.

   Apple asks for gentle use (about 20 calls a minute), so calls go out one
   at a time, at least 700 ms apart, retry with backoff when Apple says
   "busy" (403/429), and are cached for the session. */

import { fetchJSON } from '../modules/util.js';

const API = 'https://itunes.apple.com';
const CACHE = 'ewf-api:';
const GAP = 700;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let gate = Promise.resolve();
let last = 0;

async function apple(path) {
  const url = API + path;
  try {
    const hit = sessionStorage.getItem(CACHE + url);
    if (hit) return JSON.parse(hit);
  } catch {
    /* no cache */
  }
  const run = gate.then(async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const wait = last + GAP - Date.now();
      if (wait > 0) await sleep(wait);
      last = Date.now();
      const res = await fetch(url);
      if (res.status === 403 || res.status === 429) {
        await sleep(5000 * (attempt + 1));
        continue;
      }
      if (!res.ok) throw new Error(`Apple Music answered ${res.status}`);
      return res.json();
    }
    throw new Error('Apple Music is busy. Try again in a minute.');
  });
  gate = run.catch(() => {});
  const data = await run;
  try {
    sessionStorage.setItem(CACHE + url, JSON.stringify(data));
  } catch {
    /* full or blocked: fine */
  }
  return data;
}

/* ---------- normalising Apple's records ---------- */

// "(2011 Remaster)", "[Deluxe Edition]", "(Expanded)"… are dropped from display titles
const EDITION = /\s*[([][^)\]]*\b(?:remaster(?:ed)?|deluxe|expanded|edition|anniversary|bonus|version|mono|stereo|legacy|reissue)\b[^)\]]*[)\]]/gi;
// compilations, singles and novelty releases stay out of the crates
const SKIP = /greatest|\bbest of\b|very best|essential|collection|anthology|definitive|millennium|\bhits\b|rarities|karaoke|tribute|\bstory\b|\bgold\b|masters|box set|lullaby|hi-five|in concert|live at|live in|\(live\)| - (?:ep|single)$/i;
// albums of someone else's songs: "Piano Dreamers Cover the Lumineers", "MSQ Performs …"
const COVERS = /\bcovers? (?:the |of )|\bperforms?\b|\brenditions?\b|\binterprets?\b|\bplays the (?:music|songs)\b|string quartet|piano (?:dreamers|tribute)|\bin the style of\b|\binspired by\b/i;

export function labelOf(copyright = '') {
  const s = copyright
    .replace(/^[\s℗©]*(?:\(?[pc]\)?\s*)?(?:\d{4}\s*(?:,\s*\d{4}\s*)*)?/i, '')
    .split(/,| under (?:exclusive )?licen[cs]e| a division| distributed| marketed| manufactured|\. /i)[0]
    .trim();
  return s.length > 44 ? `${s.slice(0, 42)}…` : s;
}

export function normalize(r, extra = {}) {
  const date = (r.releaseDate || '').slice(0, 10);
  const name = r.collectionName || '';
  return {
    id: r.collectionId,
    artistId: r.artistId || null,
    artist: r.artistName || '',
    title: name.replace(EDITION, '').trim() || name,
    year: Number(date.slice(0, 4)) || null,
    date,
    label: labelOf(r.copyright),
    genre: r.primaryGenreName || '',
    count: r.trackCount || 0,
    art100: r.artworkUrl100 || '',
    url: r.collectionViewUrl || '',
    ...extra,
  };
}

/** Cover art at any size (Apple serves resized JPEGs from the same path). */
export const art = (a, size) => (a.art100 ? a.art100.replace(/\/\d+x\d+bb\.\w+$/, `/${size}x${size}bb.jpg`) : '');

const fold = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/^the /, '')
    .replace(/[^a-z0-9]/g, '');

/** Same artist + title (any edition) = the same record. */
export const keyOf = (a) => `${fold(a.artist)}|${fold(a.title)}`;

const keep = (r) => r.wrapperType === 'collection' && r.collectionType === 'Album' && !SKIP.test(r.collectionName || '') && (r.trackCount || 0) >= 5 && (r.trackCount || 0) <= 40;

/* ---------- public calls ---------- */

const THUMB = 'https://is1-ssl.mzstatic.com/image/thumb/';

/** The curated crates, with cover and Apple Music links filled in. */
export async function loadCrates() {
  const d = await fetchJSON('Assets/Data/albums.json');
  const fill = (a) => ({
    ...a,
    art100: a.art ? `${THUMB}${a.art}/100x100bb.jpg` : '',
    url: a.url || `https://music.apple.com/us/album/${a.id}`,
    curated: true,
  });
  return { home: (d.home || []).map(fill), rock: (d.rock || []).map(fill) };
}

/** Album details and its songs (with 30-second preview URLs where Apple has them). */
export async function tracks(a) {
  const cc = a.cc && a.cc !== 'us' ? `&country=${a.cc}` : '';
  const d = await apple(`/lookup?id=${a.id}&entity=song&limit=200${cc}`);
  const head = d.results.find((r) => r.wrapperType === 'collection');
  const songs = d.results
    .filter((r) => r.wrapperType === 'track' && r.kind === 'song')
    .map((t) => ({
      n: t.trackNumber,
      disc: t.discNumber || 1,
      discs: t.discCount || 1,
      name: t.trackName,
      artist: t.artistName,
      ms: t.trackTimeMillis || 0,
      preview: t.previewUrl || '',
    }))
    .sort((x, y) => x.disc - y.disc || x.n - y.n);
  return { album: head ? normalize(head) : null, songs };
}

export async function search(q) {
  const d = await apple(`/search?entity=album&limit=40&country=us&term=${encodeURIComponent(q)}`);
  const seen = new Set();
  const out = [];
  const asked = fold(q);
  for (const r of d.results) {
    if (!keep(r)) continue;
    const a = normalize(r);
    // a cover album only when the cover artist is who was asked for
    if (COVERS.test(a.title) && !fold(a.artist).includes(asked)) continue;
    const k = keyOf(a);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(a);
  }
  return out;
}

/* ---------- the endless rock crate ---------- */

const CHARTS = [
  ['us', 'US'],
  ['ca', 'Canada'],
  ['mx', 'Mexico'],
  ['br', 'Brazil'],
  ['ar', 'Argentina'],
  ['cl', 'Chile'],
  ['co', 'Colombia'],
];

function fromChart(e, cc) {
  const imgs = e['im:image'] || [];
  return {
    id: Number(e.id?.attributes?.['im:id']) || null,
    artistId: null,
    artist: e['im:artist']?.label || '',
    title: (e['im:name']?.label || '').replace(EDITION, '').trim(),
    year: Number((e['im:releaseDate']?.label || '').slice(0, 4)) || null,
    date: (e['im:releaseDate']?.label || '').slice(0, 10),
    label: labelOf(e.rights?.label),
    genre: e.category?.attributes?.label || '',
    count: Number(e['im:itemCount']?.label) || 0,
    art100: (imgs[imgs.length - 1]?.label || '').replace(/\/\d+x\d+bb\.\w+$/, '/100x100bb.jpg'),
    url: e.link?.attributes?.href || '',
    cc,
  };
}

/**
 * Batches for the rock crate after the curated seeds: more albums by the
 * seed artists (decade by decade), alternating with Apple's current rock
 * charts across the Americas. next() → { label, items } or null when spent.
 * @param {Array} seeds  the curated albums (with artistId and group)
 * @param {(key: string) => boolean} has  already in the crate?
 */
export function rockFeed(seeds, has) {
  // seed artists, grouped by their decade divider, four per call
  const calls = [];
  const byGroup = new Map();
  for (const a of seeds) {
    if (!a.artistId) continue;
    const list = byGroup.get(a.group) || [];
    if (!list.some((x) => x.artistId === a.artistId)) list.push(a);
    byGroup.set(a.group, list);
  }
  for (const [group, list] of byGroup) {
    for (let i = 0; i < list.length; i += 4) calls.push({ group, ids: list.slice(i, i + 4).map((a) => a.artistId) });
  }
  // the charts take turns, one country per batch, so the row travels the Americas
  const charts = CHARTS.map(([cc, name]) => ({ cc, name, items: null, at: 0 }));
  let ci = 0;
  let turn = 0;
  // a label seen before gets a number: "Charts · US · 2"
  const labels = new Map();
  const unique = (label) => {
    const n = (labels.get(label) || 0) + 1;
    labels.set(label, n);
    return n > 1 ? `${label} · ${n}` : label;
  };

  async function moreFromArtists() {
    const c = calls.shift();
    if (!c) return null;
    let d;
    try {
      d = await apple(`/lookup?id=${c.ids.join(',')}&entity=album&limit=25`);
    } catch (err) {
      calls.unshift(c); // the Retry spine asks again
      throw err;
    }
    const perArtist = new Map();
    for (const r of d.results) {
      if (!keep(r)) continue;
      const a = normalize(r);
      const k = keyOf(a);
      if (has(k)) continue;
      const got = perArtist.get(a.artistId) || [];
      if (got.length >= 3 || got.some((x) => keyOf(x) === k)) continue;
      got.push(a);
      perArtist.set(a.artistId, got);
    }
    const items = [...perArtist.values()].flat();
    return { label: unique(`More · ${c.group}`), items };
  }

  async function fromCharts() {
    while (charts.length) {
      ci %= charts.length;
      const ch = charts[ci];
      if (!ch.items) {
        const d = await apple(`/${ch.cc}/rss/topalbums/limit=100/genre=21/json`);
        ch.items = (d.feed?.entry || []).map((e) => fromChart(e, ch.cc)).filter((a) => a.id && !SKIP.test(a.title) && !COVERS.test(a.title));
      }
      const items = [];
      while (ch.at < ch.items.length && items.length < 12) {
        const a = ch.items[ch.at++];
        const k = keyOf(a);
        if (!has(k) && !items.some((x) => keyOf(x) === k)) items.push(a);
      }
      if (ch.at >= ch.items.length) charts.splice(ci, 1); // spent: the next country slides into its turn
      else ci++;
      if (items.length) return { label: unique(`Charts · ${ch.name}`), items };
    }
    return null;
  }

  return async function next() {
    // alternate sources; skip a source that is spent or came back empty
    for (let tries = 0; tries < 8; tries++) {
      const useArtists = calls.length && (turn % 2 === 0 || !charts.length);
      turn++;
      const batch = useArtists ? await moreFromArtists() : await fromCharts();
      if (batch?.items.length) return batch;
      if (!calls.length && !charts.length) return null;
    }
    return null;
  };
}
