/* The library: two crates (Colorado & Denver; rock and roll of the Americas,
   endless), search, "my crate" and the player, wired together. */

import { esc } from '../modules/util.js';
import { loadCrates, rockFeed, search, keyOf } from './catalog.js';
import { mountCrate } from './crate.js';
import { openAlbum } from './album.js';
import { createPlayer } from './player.js';
import { canStore, myAlbums, inMyCrate, addAlbum, removeAlbum, restoreAlbum } from './mycrate.js';

const MINE = 'rock-mine';
const MINE_LABEL = 'Your picks';
const UNDO_MS = 10000;

function groupsOf(items) {
  const out = [];
  for (const a of items) {
    const last = out[out.length - 1];
    if (last && last.label === a.group) last.items.push(a);
    else out.push({ label: a.group, items: [a] });
  }
  return out;
}

const fold = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export async function initLibrary({ sound, place } = {}) {
  const live = document.getElementById('ewLive');
  const announce = (msg) => {
    live.textContent = '';
    requestAnimationFrame(() => (live.textContent = msg));
  };

  const crates = []; // every mounted crate, for "playing" marks and local search
  const player = createPlayer({
    sound,
    place,
    announce,
    onChange: (cur) => {
      for (const c of crates) c.setPlaying(cur?.playing ? cur.album.id : null);
      const nav = document.getElementById('nowPlaying');
      nav?.setAttribute('aria-label', cur ? `Now playing: ${cur.album.title}. Go to the player` : 'Go to the music library');
      nav?.classList.toggle('is-on', !!cur?.playing);
    },
  });

  document.getElementById('nowPlaying')?.addEventListener('click', () => {
    if (player.visible) player.focus();
    else {
      const lib = document.getElementById('library');
      lib.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      lib.focus({ preventScroll: true });
    }
  });

  let data;
  try {
    data = await loadCrates();
  } catch (err) {
    for (const id of ['crateHomeMount', 'crateRockMount']) {
      document.getElementById(id).innerHTML = `<p class="mono ew-muted">The crates did not load: ${esc(err.message)}</p>`;
    }
    return;
  }

  /* ---------- album panels ---------- */
  let rock = null;
  const view = (kindOf) => (a, ctx) =>
    openAlbum(a, ctx, {
      player,
      kind: kindOf(a),
      inCrate: (x) => inMyCrate(x.id) || !!rock?.has(keyOf(x)),
      onAdd: add,
      onShow: show,
      onRemove: remove,
    });

  /* ---------- the crates ---------- */
  const home = mountCrate(document.getElementById('crateHomeMount'), {
    id: 'home',
    code: 'CO',
    label: 'Colorado & Denver',
    groups: groupsOf(data.home),
    onOpen: view(() => 'curated'),
    announce,
  });
  crates.push(home);

  rock = mountCrate(document.getElementById('crateRockMount'), {
    id: 'rock',
    code: 'AM',
    label: 'Rock & roll of the Americas',
    groups: groupsOf(data.rock),
    feed: rockFeed(data.rock, (k) => home.has(k) || rock.has(k)),
    onOpen: view((a) => (inMyCrate(a.id) ? 'mine' : a.curated ? 'curated' : 'feed')),
    announce,
  });
  crates.push(rock);

  // albums added on this device go in front, newest first
  myAlbums()
    .reverse()
    .forEach((a) => rock.addTo(MINE, MINE_LABEL, { ...a, group: MINE_LABEL }));

  /* ---------- my crate ---------- */
  function add(a, panel) {
    if (!canStore() || !addAlbum(a)) {
      panel?.say('This browser is not letting the page keep anything, so the album can’t be added. Private windows often do this.');
      return;
    }
    rock.addTo(MINE, MINE_LABEL, { ...a, group: MINE_LABEL });
    announce(`Added to your crate: ${a.title}.`);
    panel?.refresh(`Added to the front of “Rock & roll of the Americas”. It stays on this device.`);
  }

  function show(a) {
    const wrap = document.getElementById('crateRock');
    wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    rock.reveal(a.id);
  }

  let undoTimer = 0;
  function remove(a) {
    const rec = removeAlbum(a.id);
    if (!rec) {
      announce('This browser is not letting the page change your crate.');
      return;
    }
    rock.remove(a.id);
    const box = document.getElementById('rockUndo');
    clearTimeout(undoTimer);
    box.hidden = false;
    box.innerHTML = `<span>Removed “${esc(a.title)}” from your crate.</span> <button class="pill pill--sm" type="button">Undo</button>`;
    const btn = box.querySelector('button');
    btn.focus();
    btn.addEventListener('click', () => {
      clearTimeout(undoTimer);
      box.hidden = true;
      if (!restoreAlbum(rec)) return;
      rock.addTo(MINE, MINE_LABEL, { ...rec.album, group: MINE_LABEL });
      rock.reveal(rec.album.id);
      announce(`Put back: ${rec.album.title}.`);
    });
    undoTimer = setTimeout(() => {
      const hadFocus = box.contains(document.activeElement);
      box.hidden = true;
      if (hadFocus) document.querySelector('#crateRockMount .lp__btn[tabindex="0"]')?.focus();
    }, UNDO_MS);
  }

  /* ---------- search ---------- */
  const form = document.getElementById('search');
  const input = document.getElementById('searchInput');
  const found = document.getElementById('found');
  const wrap = document.getElementById('crateSearchWrap');
  const meta = document.getElementById('crateSearchMeta');
  let results = null;
  let seq = 0;
  let timer = 0;

  function clearResults() {
    results?.destroy();
    if (results) crates.splice(crates.indexOf(results), 1);
    results = null;
    wrap.hidden = true;
    found.hidden = true;
    found.innerHTML = '';
  }

  function localMatches(q) {
    const f = fold(q);
    const hits = [];
    for (const [crate, label] of [
      [home, 'Colorado & Denver'],
      [rock, 'Rock & roll of the Americas'],
    ]) {
      for (const a of crate.albums()) {
        if (hits.length >= 6) break;
        if (fold(a.artist).includes(f) || fold(a.title).includes(f)) hits.push({ a, crate, label });
      }
    }
    found.hidden = !hits.length;
    found.innerHTML = hits.length
      ? `<p class="kicker">/ in the crates</p>${hits
          .map((h, i) => `<button class="pill pill--sm" type="button" data-hit="${i}">${esc(h.a.artist)} · ${esc(h.a.title)}</button>`)
          .join('')}`
      : '';
    found.onclick = (e) => {
      const b = e.target.closest('[data-hit]');
      if (!b) return;
      const h = hits[Number(b.dataset.hit)];
      h.crate.list.closest('.ew-crate-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
      h.crate.reveal(h.a.id);
      h.crate.open(h.a.id);
    };
  }

  async function run(q) {
    const my = ++seq;
    localMatches(q);
    wrap.hidden = false;
    meta.textContent = '/ asking Apple Music…';
    try {
      const list = await search(q);
      if (my !== seq) return;
      results?.destroy();
      if (results) crates.splice(crates.indexOf(results), 1);
      results = null;
      if (!list.length) {
        document.getElementById('crateSearch').innerHTML = '<p class="mono ew-muted">No albums found. Try an artist’s name.</p>';
        meta.textContent = '/ nothing found';
        announce(`No albums found for ${q}.`);
        return;
      }
      results = mountCrate(document.getElementById('crateSearch'), {
        id: 'found',
        code: 'SR',
        label: 'Search results',
        groups: [{ label: `“${q}”`, items: list }],
        onOpen: view(() => 'search'),
        announce,
      });
      crates.push(results);
      const cur = player.current();
      if (cur?.playing) results.setPlaying(cur.album.id);
      meta.textContent = `/ ${list.length} album${list.length === 1 ? '' : 's'} from Apple Music`;
      announce(`${list.length} albums found for ${q}.`);
    } catch (err) {
      if (my !== seq) return;
      document.getElementById('crateSearch').innerHTML = `<p class="mono ew-muted">${esc(err.message || 'Search failed.')}</p>`;
      meta.textContent = '/ search failed';
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) {
      seq++;
      clearResults();
      return;
    }
    timer = setTimeout(() => run(q), 350);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && input.value) {
      e.preventDefault();
      input.value = '';
      seq++;
      clearResults();
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length >= 2) run(q);
  });
}
