/* Colorado Springs — South Park episode picker.

   Ported from the inline script the page used to carry: the same episode data
   (TVmaze), picking rules, blocked episodes, movie order and prerequisites,
   story arcs, 18-minute watch timer, storage keys and Documents-folder backup.
   Only the markup it renders changed, for the Rocky Mountains design system.
   Season and story colours are CSS variables (see springs.css), so they follow
   day/night and any seasonal palette. */

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const SHARE_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L7.04 9.81C6.5 9.31 5.79 9 5 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.91-2.92-2.91z"/></svg>';
const THUMB_UP = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.1-.23.14-.47.14-.73v-2z"/></svg>';
const THUMB_DOWN = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z"/></svg>';

const pad2 = (n) => String(n).padStart(2, '0');

export function initPicker() {
  const SEASON_COLORS = ['var(--pine)', 'var(--sp-rock)', 'var(--moss)', 'var(--aspen)', 'var(--sp-water)', 'var(--sp-berry)'];
  const STORAGE_KEY = 'sp-rewatch-seen-v1';
  const LOG_KEY = 'sp-rewatch-log-v1';

  const statusEl = document.getElementById('status');
  const errorBox = document.getElementById('errorBox');
  const mainContent = document.getElementById('mainContent');
  const searchCardWrap = document.getElementById('searchCardWrap');
  const randomBtn = document.getElementById('randomBtn');
  const pickerSub = document.getElementById('pickerSub');
  const nowPlaying = document.getElementById('nowPlaying');
  const npTag = document.getElementById('npTag');
  const npTitle = document.getElementById('npTitle');
  const npMeta = document.getElementById('npMeta');
  const npSummary = document.getElementById('npSummary');
  const npSeries = document.getElementById('npSeries');
  const npWatch = document.getElementById('npWatch');
  const npStatus = document.getElementById('npStatus');
  const seasonGroupsEl = document.getElementById('seasonGroups');
  const searchInput = document.getElementById('searchInput');
  const overallCountEl = document.getElementById('overallCount');
  const overallOfEl = document.getElementById('overallOf');
  const seasonBarsEl = document.getElementById('seasonBars');
  const watchLogEl = document.getElementById('watchLog');
  const resetBtn = document.getElementById('resetBtn');
  const folderBtn = document.getElementById('folderBtn');
  const syncBtn = document.getElementById('syncBtn');
  const folderStatus = document.getElementById('folderStatus');
  const logToggleWrap = document.getElementById('logToggleWrap');
  const logToggleArrow = document.getElementById('logToggleArrow');
  const logBody = document.getElementById('logBody');
  const logCount = document.getElementById('logCount');

  let episodes = []; // full episode list from the API
  let bySeason = new Map(); // season number -> [episodes]
  const openSeasons = new Set();
  const openMovies = new Set();
  let searchQuery = '';
  let nextInSeries = new Map(); // episode id -> the episode that continues its story
  let prevInSeries = new Map(); // episode id -> the episode it continues from
  let storyColor = new Map(); // episode id -> accent color, only set for multi-part stories
  const STORY_COLORS = ['var(--sp-rock)', 'var(--moss)', 'var(--sp-water)', 'var(--aspen)', 'var(--sp-berry)', 'var(--warn)', 'var(--pine)', 'var(--snow)'];
  let seenIds = new Set(loadSeen());
  let savedIds = new Set();
  let log = loadLog();
  let currentEpisode = null;
  const pendingWatch = new Map();
  const WATCH_THRESHOLD_MS = 18 * 60 * 1000;

  const BLOCKED_EPISODES = [
    { s: 5, n: 3 }, // Super Best Friends
    { s: 10, n: 3 }, // Cartoon Wars Part I
    { s: 10, n: 4 }, // Cartoon Wars Part II
    { s: 14, n: 5 }, // 200
    { s: 14, n: 6 }, // 201
  ];
  const blockedIds = new Set();

  const MOVIES = [
    { key: 'blu', name: 'South Park: Bigger, Longer & Uncut', year: 1999,
      afterSeason: 3, afterLabel: 'Between Season 3 and Season 4',
      requireSeasonsRange: [1, 3], requireMovies: [] },
    { key: 'postcovid', name: 'South Park: Post COVID', year: 2021,
      afterSeason: 24, afterLabel: 'Between Season 24 and Season 25',
      requireSeasonsRange: [23, 24], requireMovies: [] },
    { key: 'returncovid', name: 'South Park: Post COVID: The Return of COVID', year: 2021,
      afterSeason: 24, afterLabel: 'Between Season 24 and Season 25',
      requireSeasonsRange: [23, 24], requireMovies: ['postcovid'] },
    { key: 'streamingwars1', name: 'South Park: The Streaming Wars', year: 2022,
      afterSeason: 25, afterLabel: 'Between Season 25 and Season 26',
      requireSeasonsRange: [23, 25], requireMovies: ['blu', 'postcovid', 'returncovid'] },
    { key: 'streamingwars2', name: 'South Park: The Streaming Wars Part 2', year: 2022,
      afterSeason: 25, afterLabel: 'Between Season 25 and Season 26',
      requireSeasonsRange: [23, 25], requireMovies: ['streamingwars1'] },
    { key: 'panderverse', name: 'South Park: Joining the Panderverse', year: 2023,
      afterSeason: 26, afterLabel: 'Between Season 26 and Season 27',
      requireSeasonsRange: [1, 26], requireMovies: ['blu', 'postcovid', 'returncovid', 'streamingwars1', 'streamingwars2'] },
    { key: 'notsuitable', name: 'South Park (Not Suitable for Children)', year: 2023,
      afterSeason: 26, afterLabel: 'Between Season 26 and Season 27',
      requireSeasonsRange: [1, 26], requireMovies: ['panderverse'] },
    { key: 'endobesity', name: 'South Park: The End of Obesity', year: 2024,
      afterSeason: 26, afterLabel: 'Between Season 26 and Season 27',
      requireSeasonsRange: [1, 26], requireMovies: ['notsuitable'] },
  ];
  const movieByEpId = new Map();
  const movieByKey = new Map();

  function loadSeen() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch (e) { return []; }
  }
  function loadLog() {
    try { return JSON.parse(localStorage.getItem(LOG_KEY)) || []; }
    catch (e) { return []; }
  }
  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...seenIds]));
    localStorage.setItem(LOG_KEY, JSON.stringify(log));
  }

  /* ---------- Documents-folder backup (File System Access API) ---------- */

  const FS_SUPPORTED = 'showDirectoryPicker' in window;
  const DB_NAME = 'sp-rewatch-db';
  const STORE_NAME = 'handles';
  let dirHandle = null;
  let fileHandle = null;

  function idbOpen() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbSet(key, value) {
    const db = await idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  async function idbGet(key) {
    const db = await idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function ensureFileHandle() {
    if (fileHandle) return fileHandle;
    if (!dirHandle) return null;
    fileHandle = await dirHandle.getFileHandle('episodes-watched.json', { create: true });
    return fileHandle;
  }

  async function writeFile() {
    try {
      const fh = await ensureFileHandle();
      if (!fh) return;
      const writable = await fh.createWritable();
      await writable.write(JSON.stringify({ seenIds: [...seenIds], log }, null, 2));
      await writable.close();
      savedIds = new Set(log.map((entry) => entry.id));
      renderLog();
      folderBtn.textContent = 'Import';
      folderStatus.textContent = 'Connected — saving to Documents/SouthPark Episodes Count.';
    } catch (e) {
      console.error(e);
      if (dirHandle) {
        fileHandle = null;
        folderBtn.textContent = 'Reconnect folder';
        folderStatus.textContent = '⚠️ Lost access to your folder — click "Reconnect folder" to resume backing up. Nothing is lost, your count is still saved locally.';
      }
    }
  }

  let syncIntervalId = null;
  const SYNC_INTERVAL_MS = 5 * 60 * 1000;

  function startAutoSync() {
    if (syncIntervalId) return;
    syncIntervalId = setInterval(() => {
      if (dirHandle) writeFile();
    }, SYNC_INTERVAL_MS);
  }

  async function handleSyncBtn() {
    if (!dirHandle) {
      await connectFolder();
      if (!dirHandle) return;
    }
    await writeFile();
    startAutoSync();
    syncBtn.textContent = 'Auto-sync on';
    syncBtn.disabled = true;
  }

  async function connectFolder() {
    if (!FS_SUPPORTED) {
      folderStatus.textContent = "This browser can't save outside the page (needs Chrome or Edge). Your count still saves locally.";
      return;
    }
    try {
      const root = await window.showDirectoryPicker({ startIn: 'documents' });
      dirHandle = await root.getDirectoryHandle('SouthPark Episodes Count', { create: true });
      await ensureFileHandle();
      await idbSet('dirHandle', dirHandle);
      folderBtn.textContent = 'Import';
      folderStatus.textContent = 'Connected — saving to Documents/SouthPark Episodes Count.';
      await writeFile();
    } catch (err) {
      if (err.name !== 'AbortError') console.error(err);
    }
  }

  async function importFromFolder() {
    const fh = await ensureFileHandle();
    if (!fh) { await connectFolder(); return; }
    try {
      const file = await fh.getFile();
      const text = await file.text();
      if (!text.trim()) {
        folderStatus.textContent = 'Folder connected — saved file is empty.';
        return;
      }
      const data = JSON.parse(text);
      seenIds = new Set(data.seenIds || []);
      log = data.log || [];
      savedIds = new Set(log.map((entry) => entry.id));
      persist();
      renderAll();
      updateNowPlayingStatus();
      folderStatus.textContent = 'Imported from Documents/SouthPark Episodes Count.';
    } catch (e) {
      console.error(e);
      folderStatus.textContent = "Couldn't read the saved file.";
    }
  }

  async function tryReconnect() {
    if (!FS_SUPPORTED) {
      folderBtn.disabled = true;
      folderStatus.textContent = "This browser can't save outside the page (needs Chrome or Edge).";
      return;
    }
    const saved = await idbGet('dirHandle');
    if (!saved) return;
    const perm = await saved.queryPermission({ mode: 'readwrite' });
    if (perm === 'granted') {
      dirHandle = saved;
      await ensureFileHandle();
      folderBtn.textContent = 'Import';
      folderStatus.textContent = 'Connected — saving to Documents/SouthPark Episodes Count.';
      writeFile();
    } else {
      dirHandle = saved;
      folderBtn.textContent = 'Reconnect folder';
      folderStatus.textContent = 'Click to restore access to your saved folder.';
    }
  }

  async function handleFolderBtn() {
    if (dirHandle && !fileHandle) {
      try {
        const perm = await dirHandle.requestPermission({ mode: 'readwrite' });
        if (perm === 'granted') {
          await ensureFileHandle();
          folderBtn.textContent = 'Import';
          folderStatus.textContent = 'Connected — saving to Documents/SouthPark Episodes Count.';
        }
      } catch (e) { console.error(e); }
      return;
    }
    if (dirHandle && fileHandle) {
      importFromFolder();
      return;
    }
    connectFolder();
  }

  /* ---------- helpers ---------- */

  function seasonColor(season) {
    return SEASON_COLORS[(season - 1) % SEASON_COLORS.length];
  }

  function fallbackSearchUrl(ep) {
    const query = `site:southparkstudios.com "${ep.name}" South Park season ${ep.season}`;
    return `https://www.bing.com/search?q=${encodeURIComponent(query)}`;
  }

  async function resolveEpisodeUrl(ep) {
    try {
      const searchRes = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(ep.name + ' South Park episode')}&format=json&origin=*`);
      const searchData = await searchRes.json();
      const page = searchData?.query?.search?.[0];
      if (!page) return null;

      const linksRes = await fetch(`https://en.wikipedia.org/w/api.php?action=query&prop=extlinks&titles=${encodeURIComponent(page.title)}&ellimit=500&format=json&origin=*`);
      const linksData = await linksRes.json();
      const pageObj = Object.values(linksData?.query?.pages || {})[0];
      const links = (pageObj?.extlinks || []).map((l) => l['*']);

      const direct = links.find((l) => /^https?:\/\/(www\.)?southparkstudios\.com/i.test(l));
      if (direct) return direct;

      const archived = links.find((l) => l.includes('southparkstudios.com'));
      if (archived) {
        const unwrapped = archived.match(/https?:\/\/(www\.)?southparkstudios\.com\S*/i);
        if (unwrapped) return unwrapped[0].replace(/["')\].,]+$/, '');
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getRequiredContentProgress(def) {
    let reqEpsTotal = 0;
    let reqEpsSeen = 0;
    const seasonDetails = [];

    if (def.requireSeasonsRange) {
      const [minS, maxS] = def.requireSeasonsRange;
      for (let s = minS; s <= maxS; s++) {
        const epsInSeason = bySeason.get(s) || [];
        const seenInSeason = epsInSeason.filter((e) => seenIds.has(e.id)).length;
        reqEpsTotal += epsInSeason.length;
        reqEpsSeen += seenInSeason;
        seasonDetails.push({
          season: s,
          seen: seenInSeason,
          total: epsInSeason.length,
          pct: epsInSeason.length ? Math.round((seenInSeason / epsInSeason.length) * 100) : 100,
        });
      }
    }

    const movieDetails = [];
    const reqMoviesTotal = (def.requireMovies || []).length;
    let reqMoviesSeen = 0;
    for (const reqKey of def.requireMovies || []) {
      const reqDef = movieByKey.get(reqKey);
      if (reqDef) {
        const isSeen = reqDef.episode && seenIds.has(reqDef.episode.id);
        if (isSeen) reqMoviesSeen++;
        movieDetails.push({ key: reqKey, name: reqDef.name, seen: isSeen });
      }
    }

    const totalItems = reqEpsTotal + reqMoviesTotal;
    const seenItems = reqEpsSeen + reqMoviesSeen;
    const overallPct = totalItems > 0 ? Math.round((seenItems / totalItems) * 100) : 100;

    return {
      reqEpsTotal,
      reqEpsSeen,
      seasonDetails,
      reqMoviesTotal,
      reqMoviesSeen,
      movieDetails,
      totalItems,
      seenItems,
      overallPct,
      isComplete: totalItems > 0 ? seenItems === totalItems : true,
    };
  }

  function openWatchWindow(ep) {
    const win = window.open('', 'sp-watch-window', 'width=1000,height=650,menubar=no,toolbar=no,location=yes');
    if (win && !win.closed) {
      win.document.write(`<!DOCTYPE html><html><head><title>Loading — S${ep.season}E${pad2(ep.number)}</title>
        <style>body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;
        background:#0b140f;color:#e4eee3;font-family:ui-monospace,Consolas,monospace;font-size:13px;letter-spacing:.14em;text-transform:uppercase;}</style></head>
        <body>Looking up “${escapeHtml(ep.name)}”…</body></html>`);
      win.document.close();
    }

    resolveEpisodeUrl(ep).then((realUrl) => {
      const target = realUrl || fallbackSearchUrl(ep);
      if (win && !win.closed) {
        win.location.href = target;
      } else {
        window.open(target, '_blank', 'noopener');
      }
    });

    return win;
  }

  function stripHtml(str) {
    if (!str) return '';
    const d = document.createElement('div');
    d.innerHTML = str;
    return d.textContent || d.innerText || '';
  }

  async function fetchEpisodes() {
    const searchRes = await fetch('https://api.tvmaze.com/singlesearch/shows?q=south%20park');
    if (!searchRes.ok) throw new Error('Could not find the show on TVMaze.');
    const show = await searchRes.json();

    const epRes = await fetch(`https://api.tvmaze.com/shows/${show.id}/episodes?specials=1`);
    if (!epRes.ok) throw new Error('Could not load the episode list.');
    const data = await epRes.json();

    let s24EpisodeNumber = 1;
    return data
      .filter((e) => (e.season && e.number) || e.season === 24)
      .map((e) => ({
        id: e.id,
        season: e.season,
        number: e.number || (e.season === 24 ? s24EpisodeNumber++ : 1),
        name: e.name || `Episode ${e.number || s24EpisodeNumber - 1}`,
        airdate: e.airdate || '',
        summary: stripHtml(e.summary),
      }));
  }

  function buildSeasonMap() {
    bySeason = new Map();
    episodes.forEach((ep) => {
      if (ep.isMovie) return;
      if (!bySeason.has(ep.season)) bySeason.set(ep.season, []);
      bySeason.get(ep.season).push(ep);
    });
    bySeason.forEach((list) => list.sort((a, b) => a.number - b.number));
    buildSeriesLinks();
  }

  function seriesStem(title) {
    return title
      .replace(/[:,]?\s*(part|episode)\s+([ivxlcdm]+|\d+)\s*$/i, '')
      .replace(/\s+\d+\s*(:.*)?$/, '')
      .replace(/^the\s+/i, '')
      .trim()
      .toLowerCase();
  }

  function buildSeriesLinks() {
    nextInSeries = new Map();
    prevInSeries = new Map();

    const ordered = [...episodes].filter((e) => !e.isMovie).sort((a, b) => a.season - b.season || a.number - b.number);

    const byStem = new Map();
    ordered.forEach((ep) => {
      const stem = seriesStem(ep.name);
      if (stem.length < 3) return;
      if (!byStem.has(stem)) byStem.set(stem, []);
      byStem.get(stem).push(ep);
    });
    byStem.forEach((group) => {
      if (group.length < 2) return;
      for (let i = 0; i < group.length - 1; i++) {
        nextInSeries.set(group[i].id, group[i + 1]);
        prevInSeries.set(group[i + 1].id, group[i]);
      }
    });

    for (let i = 0; i < ordered.length - 1; i++) {
      const a = ordered[i];
      const b = ordered[i + 1];
      if (
        /^\d+$/.test(a.name.trim()) &&
        /^\d+$/.test(b.name.trim()) &&
        Number(b.name.trim()) === Number(a.name.trim()) + 1 &&
        !nextInSeries.has(a.id)
      ) {
        nextInSeries.set(a.id, b);
        prevInSeries.set(b.id, a);
      }
    }

    applyCuratedArcs();
    assignStoryColors();
  }

  const CURATED_ARCS = [
    [{ s: 1, n: 13 }, { s: 2, n: 2 }], // Cartman's Mom Is a/Still a Dirty Slut
    [{ s: 4, n: 9 }, { s: 4, n: 10 }], // Do the Handicapped Go to Hell? / Probably
    [{ s: 10, n: 3 }, { s: 10, n: 4 }], // Cartoon Wars Part I/II
    [{ s: 10, n: 12 }, { s: 10, n: 13 }], // Go God Go / Go God Go XII
    [{ s: 12, n: 10 }, { s: 12, n: 11 }], // Pandemic / Pandemic 2
    [{ s: 14, n: 5 }, { s: 14, n: 6 }], // 200 / 201
    [{ s: 15, n: 7 }, { s: 15, n: 8 }], // You're Getting Old / Ass Burgers
    [{ s: 18, n: 1 }, { s: 18, n: 2 }], // Go Fund Yourself / Gluten Free Ebola
    [{ s: 18, n: 8 }, { s: 18, n: 9 }], // #REHASH / #HappyHolograms
    [{ s: 22, n: 6 }, { s: 22, n: 7 }], // Time to Get Cereal / Nobody Got Cereal?
    [{ s: 22, n: 9 }, { s: 22, n: 10 }], // Unfulfilled / Bike Parade
    [{ s: 3, n: 7 }, { s: 3, n: 8 }, { s: 3, n: 9 }], // Meteor shower trilogy
    [{ s: 11, n: 10 }, { s: 11, n: 11 }, { s: 11, n: 12 }], // Imaginationland trilogy
    [{ s: 13, n: 2 }, { s: 14, n: 11 }, { s: 14, n: 12 }, { s: 14, n: 13 }], // Coon & Friends arc
    [{ s: 17, n: 7 }, { s: 17, n: 8 }, { s: 17, n: 9 }], // Black Friday trilogy
    [{ s: 19, n: 8 }, { s: 19, n: 9 }, { s: 19, n: 10 }, { s: 19, n: 11 }], // PC Principal / Advertisements arc
  ];

  const CURATED_TITLE_ARCS = [['The Pandemic Special', 'South ParQ Vaccination Special']];

  function parseSearchQuery(q) {
    const m = q.trim().match(/^s(\d+)(?:e(\d+))?$/i);
    if (!m) return null;
    return { season: parseInt(m[1], 10), number: m[2] !== undefined ? parseInt(m[2], 10) : null };
  }

  function episodeMatchesSearch(ep, query) {
    const q = query.trim();
    if (!q) return true;
    const parsed = parseSearchQuery(q);
    if (parsed) {
      if (parsed.number !== null) return ep.season === parsed.season && ep.number === parsed.number;
      return ep.season === parsed.season;
    }
    return ep.name.toLowerCase().includes(q.toLowerCase());
  }

  function buildShareUrl(ep) {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('ep', `s${ep.season}e${ep.number}`);
    return url.toString();
  }

  async function shareEpisode(ep, btn) {
    const url = buildShareUrl(ep);
    try {
      await navigator.clipboard.writeText(url);
      if (btn) {
        const original = btn.getAttribute('title');
        btn.classList.add('copied');
        btn.setAttribute('title', 'Link copied!');
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.setAttribute('title', original);
        }, 1500);
      }
    } catch (e) {
      console.error(e);
    }
  }

  function findEp(season, number) {
    return episodes.find((e) => e.season === season && e.number === number) || null;
  }
  function findEpByName(name) {
    const target = name.trim().toLowerCase();
    return episodes.find((e) => e.name.trim().toLowerCase() === target) || null;
  }

  function linkChain(chain) {
    for (let i = 0; i < chain.length - 1; i++) {
      nextInSeries.set(chain[i].id, chain[i + 1]);
      prevInSeries.set(chain[i + 1].id, chain[i]);
    }
  }

  function applyCuratedArcs() {
    CURATED_ARCS.forEach((arc) => {
      const chain = arc.map(({ s, n }) => findEp(s, n)).filter(Boolean);
      if (chain.length > 1) linkChain(chain);
    });
    CURATED_TITLE_ARCS.forEach((arc) => {
      const chain = arc.map(findEpByName).filter(Boolean);
      if (chain.length > 1) linkChain(chain);
    });

    const season20 = episodes.filter((e) => e.season === 20).sort((a, b) => a.number - b.number);
    if (season20.length > 1) linkChain(season20);
  }

  function setupBlocked() {
    blockedIds.clear();
    BLOCKED_EPISODES.forEach(({ s, n }) => {
      const ep = findEp(s, n);
      if (ep) blockedIds.add(ep.id);
    });
  }

  function isBlocked(ep) {
    return blockedIds.has(ep.id);
  }

  function setupMovies() {
    MOVIES.forEach((def) => {
      let ep = findEpByName(def.name);
      if (!ep) {
        ep = {
          id: 'movie-' + def.key,
          season: null,
          number: null,
          name: def.name,
          airdate: def.year ? String(def.year) : '',
          summary: '',
          isMovie: true,
        };
        episodes.push(ep);
      } else {
        ep.isMovie = true;
      }
      def.episode = ep;
      movieByEpId.set(ep.id, def);
      movieByKey.set(def.key, def);
    });
  }

  function movieStatus(def) {
    for (const reqKey of def.requireMovies) {
      const reqDef = movieByKey.get(reqKey);
      if (reqDef && !seenIds.has(reqDef.episode.id)) {
        return { locked: true, reason: `Watch "${reqDef.name}" first` };
      }
    }
    if (def.requireSeasonsRange) {
      const [minS, maxS] = def.requireSeasonsRange;
      const unseen = episodes.some((e) => !e.isMovie && e.season >= minS && e.season <= maxS && !seenIds.has(e.id));
      if (unseen) {
        return { locked: true, reason: minS === maxS ? `Watch all of Season ${minS} first` : `Watch all of Season ${minS}–${maxS} first` };
      }
    }
    return { locked: false, reason: '' };
  }

  function assignStoryColors() {
    storyColor = new Map();
    const heads = [...nextInSeries.keys()].filter((id) => !prevInSeries.has(id));
    heads.forEach((headId, i) => {
      const color = STORY_COLORS[i % STORY_COLORS.length];
      let curId = headId;
      while (curId !== undefined) {
        storyColor.set(curId, color);
        const nxt = nextInSeries.get(curId);
        curId = nxt ? nxt.id : undefined;
      }
    });
  }

  function getStoryColor(ep) {
    return storyColor.get(ep.id) || null;
  }

  /* ---------- rendering ---------- */

  function thumbsHtml(epId, lockedUp) {
    return `
      <span class="ep-thumbs">
        <button class="thumb thumb-up" type="button" data-ep-id="${epId}" title="Mark watched" aria-label="Mark watched"${lockedUp ? ' disabled' : ''}>${THUMB_UP}</button>
        <button class="thumb thumb-down" type="button" data-ep-id="${epId}" title="Remove from watched" aria-label="Remove from watched">${THUMB_DOWN}</button>
      </span>`;
  }

  function renderBrowseList() {
    seasonGroupsEl.innerHTML = '';
    const seasons = [...bySeason.keys()].sort((a, b) => a - b);
    const placedMovieKeys = new Set();
    const hasSearch = searchQuery.trim() !== '';
    let firstMatchEl = null;

    seasons.forEach((season) => {
      const eps = bySeason.get(season);
      const seenCount = eps.filter((e) => seenIds.has(e.id)).length;
      const matchingEps = eps.filter((ep) => episodeMatchesSearch(ep, searchQuery));
      const seasonMatches = !hasSearch || matchingEps.length > 0;

      if (season === 20) {
        const breakText = 'contextual changes and characters are important to understand the following contents';
        const breakMatches = !hasSearch || seasonMatches || breakText.toLowerCase().includes(searchQuery.toLowerCase());
        const breakEl = document.createElement('div');
        breakEl.className = 'season-break' + (!breakMatches ? ' dimmed' : '');
        breakEl.innerHTML = `<span>${breakText}</span>`;
        seasonGroupsEl.appendChild(breakEl);
      }

      const group = document.createElement('div');
      const isOpen = openSeasons.has(season) || (hasSearch && seasonMatches);
      group.className = 'season-group' + (hasSearch && !seasonMatches ? ' dimmed' : '') + (isOpen ? ' open' : '');

      const listId = `season-list-${season}`;
      const toggle = document.createElement('button');
      toggle.className = 'season-toggle';
      toggle.type = 'button';
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.setAttribute('aria-controls', listId);
      const textureUrl = `Assets/Textures/button_s${pad2(season)}.png`;
      toggle.innerHTML = `<span class="season-texture" style="background-image:url('${textureUrl}')"></span><span class="mono season-code">S${pad2(season)}</span><span class="season-name">Season ${season}</span><span class="mono count" data-role="count">${seenCount}/${eps.length} seen</span><span class="season-plus" aria-hidden="true">+</span>`;

      const list = document.createElement('div');
      list.className = 'episode-list' + (isOpen ? ' open' : '');
      list.id = listId;
      list.dataset.season = season;

      eps.forEach((ep) => {
        const isSeen = seenIds.has(ep.id);
        const isPending = pendingWatch.has(ep.id);
        const blocked = isBlocked(ep);
        const color = getStoryColor(ep);
        const isHit = hasSearch && episodeMatchesSearch(ep, searchQuery);
        const row = document.createElement('div');
        row.className = 'episode-row' + (isSeen ? ' watched' : isPending ? ' pending' : '') + (blocked ? ' blocked' : '') + (isHit ? ' search-hit' : '');
        row.dataset.epId = ep.id;
        if (color) row.style.borderLeftColor = color;
        const status = isSeen
          ? '<span class="mono ep-check">✓ seen</span>'
          : isPending
            ? '<span class="mono ep-check pending">watching</span>'
            : '';
        const shareBtn = isSeen
          ? `<button class="ep-share" type="button" data-ep-id="${ep.id}" title="Share this episode" aria-label="Share this episode">${SHARE_ICON}</button>`
          : '';
        const dot = color ? `<span class="story-dot" style="background:${color}" title="Part of a multi-episode story"></span>` : '';
        const watchControl = blocked
          ? '<span class="mono ep-unavailable">Not available</span>'
          : `<button class="pill pill--sm ep-watch" type="button" data-ep-id="${ep.id}">Watch <span aria-hidden="true">↗</span></button>`;
        row.innerHTML = `
          ${thumbsHtml(ep.id, false)}
          <span class="ep-name">${dot}<span class="mono ep-code">S${ep.season}E${pad2(ep.number)}</span><span class="ep-title">${escapeHtml(ep.name)}</span></span>
          <span class="ep-actions">
            ${watchControl}
            ${status}
            ${shareBtn}
          </span>`;
        list.appendChild(row);
      });

      toggle.addEventListener('click', () => {
        list.classList.toggle('open');
        const open = list.classList.contains('open');
        group.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', String(open));
        if (open) openSeasons.add(season);
        else openSeasons.delete(season);
      });

      group.appendChild(toggle);
      group.appendChild(list);
      seasonGroupsEl.appendChild(group);

      if (hasSearch && seasonMatches && !firstMatchEl) firstMatchEl = group;

      MOVIES.filter((def) => def.afterSeason === season).forEach((def) => {
        const movieHit = !hasSearch || episodeMatchesSearch(def.episode, searchQuery);
        const row = buildMovieRow(def, hasSearch, movieHit);
        if (row) {
          if (hasSearch && !movieHit) row.classList.add('dimmed');
          else if (hasSearch && !firstMatchEl) firstMatchEl = row;
          seasonGroupsEl.appendChild(row);
          placedMovieKeys.add(def.key);
        }
      });
    });

    MOVIES.filter((def) => !placedMovieKeys.has(def.key)).forEach((def) => {
      const movieHit = !hasSearch || episodeMatchesSearch(def.episode, searchQuery);
      const row = buildMovieRow(def, hasSearch, movieHit);
      if (row) {
        if (hasSearch && !movieHit) row.classList.add('dimmed');
        seasonGroupsEl.appendChild(row);
      }
    });

    if (firstMatchEl) {
      firstMatchEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    }
  }

  function buildMovieRow(def, hasSearch, movieHit) {
    const ep = def.episode;
    if (!ep) return null;
    const isSeen = seenIds.has(ep.id);
    const isPending = pendingWatch.has(ep.id);
    const status = movieStatus(def);
    const locked = status.locked;
    const progress = getRequiredContentProgress(def);
    const isOpen = openMovies.has(def.key) || (hasSearch && movieHit);

    const group = document.createElement('div');
    group.className = 'movie-group' + (isSeen ? ' watched' : isPending ? ' pending' : locked ? ' locked' : '') + (isOpen ? ' open' : '');
    group.dataset.movieKey = def.key;

    const badge = isSeen
      ? '<span class="mono ep-check">✓ counted</span>'
      : isPending
        ? '<span class="mono ep-check pending">watching</span>'
        : '';
    const subLine = locked ? `${def.afterLabel} — ${status.reason}` : def.afterLabel;
    const isHit = hasSearch && movieHit;
    const panelId = `movie-panel-${def.key}`;

    let reqItemsHtml = '';
    if (progress.seasonDetails.length > 0) {
      const [minS, maxS] = def.requireSeasonsRange;
      const rangeLabel = minS === maxS ? `Season ${minS}` : `Seasons ${minS}–${maxS}`;
      const isRangeDone = progress.reqEpsSeen === progress.reqEpsTotal;
      reqItemsHtml += `
        <div class="movie-req-item ${isRangeDone ? 'done' : ''}">
          <span>${isRangeDone ? '✓' : '·'} ${rangeLabel}</span>
          <span class="mono">${progress.reqEpsSeen}/${progress.reqEpsTotal} episodes</span>
        </div>`;
    }
    progress.movieDetails.forEach((m) => {
      reqItemsHtml += `
        <div class="movie-req-item ${m.seen ? 'done' : ''}">
          <span>${m.seen ? '✓' : '·'} Movie: ${escapeHtml(m.name)}</span>
          <span class="mono">${m.seen ? 'Watched' : 'Not watched'}</span>
        </div>`;
    });
    if (!reqItemsHtml) {
      reqItemsHtml = '<div class="movie-req-item done"><span>✓ No prerequisites required</span></div>';
    }

    group.innerHTML = `
      <div class="episode-row movie-banner movie-toggle${isHit ? ' search-hit' : ''}" data-ep-id="${ep.id}" data-movie-key="${def.key}">
        ${thumbsHtml(ep.id, locked)}
        <span class="ep-name"><span class="mono movie-icon">Film</span><span class="ep-title">${escapeHtml(def.name)}<span class="movie-sub">${escapeHtml(subLine)}</span></span></span>
        <span class="ep-actions">
          ${locked ? '<span class="mono ep-unavailable">Locked</span>' : ''}
          ${badge}
          <button class="movie-chevron" type="button" aria-expanded="${isOpen}" aria-controls="${panelId}" aria-label="Required watch progress for ${escapeHtml(def.name)}"><span aria-hidden="true">+</span></button>
        </span>
      </div>
      <div class="movie-expanded ${isOpen ? 'open' : ''}" id="${panelId}">
        <div class="movie-expanded-grid">
          <div class="movie-progress-box">
            <div class="movie-progress-head mono">
              <span>Required watch progress</span>
              <span>${progress.seenItems}/${progress.totalItems} (${progress.overallPct}%)</span>
            </div>
            <div class="bar-track movie-bar">
              <div class="bar-fill" style="width:${progress.overallPct}%; background:var(--aspen);"></div>
            </div>
            <div class="movie-req-list">
              ${reqItemsHtml}
            </div>
          </div>
        </div>
      </div>`;

    const toggle = group.querySelector('.movie-toggle');
    const expandedEl = group.querySelector('.movie-expanded');
    const chevron = group.querySelector('.movie-chevron');
    toggle.addEventListener('click', (e) => {
      if (e.target.closest('.thumb')) return;
      const willBeOpen = !group.classList.contains('open');
      group.classList.toggle('open', willBeOpen);
      expandedEl.classList.toggle('open', willBeOpen);
      chevron.setAttribute('aria-expanded', String(willBeOpen));
      if (willBeOpen) {
        openMovies.add(def.key);
      } else {
        openMovies.delete(def.key);
      }
    });

    return group;
  }

  function renderSeasonBars() {
    seasonBarsEl.innerHTML = '';
    const seasons = [...bySeason.keys()].sort((a, b) => a - b);
    seasons.forEach((season) => {
      const eps = bySeason.get(season);
      const seenCount = eps.filter((e) => seenIds.has(e.id)).length;
      const pct = eps.length ? Math.round((seenCount / eps.length) * 100) : 0;

      const row = document.createElement('div');
      row.className = 'season-bar-row' + (pct === 100 ? ' is-done' : '');
      row.innerHTML = `
        <div class="labels mono"><span>Season ${season}</span><span>${seenCount}/${eps.length}</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${pct}%; background:${seasonColor(season)}"></div></div>`;
      seasonBarsEl.appendChild(row);
    });
  }

  function renderOverall() {
    overallCountEl.textContent = seenIds.size;
    overallOfEl.textContent = `of ${episodes.length} episodes seen`;
  }

  function renderLog() {
    watchLogEl.innerHTML = '';
    logCount.textContent = log.length ? `${log.length} logged` : '';
    if (log.length === 0) {
      watchLogEl.innerHTML = '<li class="empty">No episodes picked yet.</li>';
      return;
    }
    [...log].reverse().forEach((entry) => {
      const li = document.createElement('li');
      const unsaved = !savedIds.has(entry.id);
      li.innerHTML = `<span class="ep-title-row">
          <span class="ep-title${unsaved ? ' unsaved-text' : ''}"><span class="mono ep-code">S${entry.season}E${pad2(entry.number)}</span> ${escapeHtml(entry.name)}</span>
          ${unsaved ? '<span class="mono not-saved-tag">Not saved</span>' : ''}
        </span>
        <span class="mono ep-sub">${escapeHtml(entry.airdate || '')}</span>`;
      watchLogEl.appendChild(li);
    });
  }

  function renderNowPlaying(ep) {
    npTag.textContent = `Season ${ep.season}, Episode ${ep.number}`;
    npTag.style.setProperty('--tag', seasonColor(ep.season));
    npTitle.textContent = ep.name;
    npMeta.textContent = ep.airdate ? `Aired ${ep.airdate}` : '';
    npSummary.textContent = ep.summary || '';
    const blocked = isBlocked(ep);
    npWatch.disabled = blocked;
    npWatch.textContent = blocked ? 'Not available' : 'Watch episode page';
    npWatch.onclick = blocked ? null : () => handleWatchClick(ep);
    nowPlaying.classList.add('show');

    const prev = prevInSeries.get(ep.id);
    const next = nextInSeries.get(ep.id);
    const color = getStoryColor(ep);
    npSeries.style.color = color || '';
    if (prev && seenIds.has(prev.id)) {
      npSeries.textContent = `Continues the story from "${prev.name}".`;
    } else if (next) {
      npSeries.textContent = `Sets up "${next.name}" — hitting random again will prioritize it.`;
    } else {
      npSeries.textContent = '';
    }

    updateNowPlayingStatus();
  }

  function updateNowPlayingStatus() {
    npStatus.className = 'mono np-status';
    if (!currentEpisode) {
      npStatus.textContent = '';
      return;
    }
    if (seenIds.has(currentEpisode.id)) {
      npStatus.textContent = '✓ Logged as watched.';
      npStatus.classList.add('watched');
    } else if (pendingWatch.has(currentEpisode.id)) {
      npStatus.textContent = 'Counts as watched in about 19 minutes — leave the episode running.';
      npStatus.classList.add('pending');
    } else {
      npStatus.textContent = '';
    }
  }

  function updateButtonState() {
    const remaining = episodes.length - seenIds.size - pendingWatch.size;
    if (remaining <= 0) {
      randomBtn.disabled = true;
      pickerSub.textContent = "You've seen every episode. Start over to pick again.";
    } else {
      randomBtn.disabled = false;
      pickerSub.textContent = `${remaining} episode${remaining === 1 ? '' : 's'} left in the pool.`;
    }
  }

  function renderAll() {
    renderBrowseList();
    renderSeasonBars();
    renderOverall();
    renderLog();
    updateButtonState();
  }

  /* ---------- picking & watching ---------- */

  function pickRandom() {
    const pool = episodes.filter((e) => !e.isMovie && !seenIds.has(e.id) && !pendingWatch.has(e.id));
    if (pool.length === 0) return;

    const unlockedSequels = pool.filter((e) => {
      const prev = prevInSeries.get(e.id);
      return prev && seenIds.has(prev.id);
    });
    const chosenFrom = unlockedSequels.length > 0 ? unlockedSequels : pool;

    let ep = chosenFrom[Math.floor(Math.random() * chosenFrom.length)];

    if (ep.season === 20) {
      const s20e1 = findEp(20, 1);
      if (s20e1 && ep.id !== s20e1.id && !seenIds.has(s20e1.id) && !pendingWatch.has(s20e1.id)) {
        ep = s20e1;
      }
    }

    currentEpisode = ep;
    renderNowPlaying(ep);
    renderAll();
  }

  function handleWatchClick(ep) {
    if (isBlocked(ep)) return;
    if (ep.isMovie) return;
    const win = openWatchWindow(ep);
    startWatchTimer(ep, win);
  }

  const WATCH_LOG_STYLES = {
    start: 'background:#1CA7E0;color:#fff;padding:2px 7px;border-radius:3px;font-weight:bold;',
    tick: 'background:#5B6E7A;color:#fff;padding:2px 7px;border-radius:3px;font-weight:bold;',
    cancel: 'background:#E03A3E;color:#fff;padding:2px 7px;border-radius:3px;font-weight:bold;',
    complete: 'background:#3C9F4B;color:#fff;padding:2px 7px;border-radius:3px;font-weight:bold;',
    manual: 'background:#F26522;color:#fff;padding:2px 7px;border-radius:3px;font-weight:bold;',
  };
  const WATCH_LOG_LABELS = {
    start: '▶ WATCH STARTED',
    cancel: '✕ CANCELLED',
    complete: '✓ COMPLETE',
    manual: '⚡ MANUAL',
  };
  function watchLog(type, ep, extra) {
    const title = `S${ep.season}E${pad2(ep.number)} — ${ep.name}`;
    console.log(
      `%c${WATCH_LOG_LABELS[type]}%c ${title}${extra ? '  (' + extra + ')' : ''}`,
      WATCH_LOG_STYLES[type],
      'font-weight:normal;color:inherit;',
    );
  }
  function formatDuration(ms) {
    const totalSec = Math.round(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}m ${pad2(s)}s`;
  }

  function startWatchTimer(ep, win) {
    if (seenIds.has(ep.id) || pendingWatch.has(ep.id)) return;
    const timeoutId = setTimeout(() => markSeen(ep), WATCH_THRESHOLD_MS);
    let watchIntervalId = null;
    if (win) {
      watchIntervalId = setInterval(() => {
        if (win.closed) {
          clearInterval(watchIntervalId);
          const entry = pendingWatch.get(ep.id);
          if (entry) {
            clearTimeout(entry.timeoutId);
            pendingWatch.delete(ep.id);
            watchLog('cancel', ep, `window closed after ${formatDuration(Date.now() - entry.startedAt)}`);
            renderAll();
            updateNowPlayingStatus();
          }
        }
      }, 1000);
    }
    pendingWatch.set(ep.id, { timeoutId, watchIntervalId, startedAt: Date.now() });
    watchLog('start', ep, `counts as watched in ${formatDuration(WATCH_THRESHOLD_MS)}`);
    renderAll();
    updateNowPlayingStatus();
  }

  function markSeen(ep, options) {
    const manual = !!(options && options.manual);
    const entry = pendingWatch.get(ep.id);
    if (entry && entry.watchIntervalId) clearInterval(entry.watchIntervalId);
    pendingWatch.delete(ep.id);
    if (seenIds.has(ep.id)) return;
    if (manual) {
      watchLog('manual', ep, 'marked watched without waiting for the timer');
    } else {
      const elapsed = entry ? formatDuration(Date.now() - entry.startedAt) : formatDuration(WATCH_THRESHOLD_MS);
      watchLog('complete', ep, `window stayed open for ${elapsed}`);
    }
    seenIds.add(ep.id);
    log.push({ id: ep.id, season: ep.season, number: ep.number, name: ep.name, airdate: ep.airdate });
    persist();
    writeFile();
    renderAll();
    updateNowPlayingStatus();
  }

  function manualMarkSeen(ep) {
    if (seenIds.has(ep.id)) return;
    if (pendingWatch.has(ep.id)) {
      const entry = pendingWatch.get(ep.id);
      clearTimeout(entry.timeoutId);
      if (entry.watchIntervalId) clearInterval(entry.watchIntervalId);
      pendingWatch.delete(ep.id);
    }
    markSeen(ep, { manual: true });
  }

  function manualUnmark(ep) {
    if (!seenIds.has(ep.id)) return;
    seenIds.delete(ep.id);
    log = log.filter((entry) => entry.id !== ep.id);
    persist();
    writeFile();
    renderAll();
    updateNowPlayingStatus();
  }

  function resetProgress() {
    if (!confirm('Clear your watch log and start over?')) return;
    if (pendingWatch.size > 0) {
      console.log(`%c✕ CANCELLED%c ${pendingWatch.size} pending watch timer${pendingWatch.size === 1 ? '' : 's'} cleared by reset`, WATCH_LOG_STYLES.cancel, 'font-weight:normal;color:inherit;');
    }
    pendingWatch.forEach((entry) => {
      clearTimeout(entry.timeoutId);
      if (entry.watchIntervalId) clearInterval(entry.watchIntervalId);
    });
    pendingWatch.clear();
    seenIds = new Set();
    log = [];
    currentEpisode = null;
    persist();
    writeFile();
    nowPlaying.classList.remove('show');
    renderAll();
  }

  /* ---------- wiring ---------- */

  randomBtn.addEventListener('click', pickRandom);
  resetBtn.addEventListener('click', resetProgress);
  folderBtn.addEventListener('click', handleFolderBtn);
  syncBtn.addEventListener('click', handleSyncBtn);
  logToggleArrow.addEventListener('click', () => {
    const isOpen = logBody.classList.toggle('open');
    logToggleWrap.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    logToggleArrow.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    logToggleArrow.setAttribute('aria-label', isOpen ? 'Collapse watch log' : 'Expand watch log');
  });

  function handleEpisodeListClick(e) {
    const watchBtn = e.target.closest('.ep-watch');
    if (watchBtn) {
      const ep = episodes.find((e2) => String(e2.id) === watchBtn.dataset.epId);
      if (ep) handleWatchClick(ep);
      return;
    }
    const upBtn = e.target.closest('.thumb-up');
    if (upBtn) {
      const ep = episodes.find((e2) => String(e2.id) === upBtn.dataset.epId);
      if (ep) manualMarkSeen(ep);
      return;
    }
    const downBtn = e.target.closest('.thumb-down');
    if (downBtn) {
      const ep = episodes.find((e2) => String(e2.id) === downBtn.dataset.epId);
      if (ep) manualUnmark(ep);
      return;
    }
    const shareBtn = e.target.closest('.ep-share');
    if (shareBtn) {
      const ep = episodes.find((e2) => String(e2.id) === shareBtn.dataset.epId);
      if (ep) shareEpisode(ep, shareBtn);
    }
  }
  seasonGroupsEl.addEventListener('click', handleEpisodeListClick);
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    renderBrowseList();
  });

  tryReconnect();

  fetchEpisodes()
    .then((data) => {
      episodes = data;
      setupMovies();
      setupBlocked();
      buildSeasonMap();
      statusEl.hidden = true;
      mainContent.hidden = false;
      searchCardWrap.hidden = false;

      const sharedEp = new URLSearchParams(window.location.search).get('ep');
      if (sharedEp) {
        searchInput.value = sharedEp;
        searchQuery = sharedEp;
      }

      renderAll();
    })
    .catch((err) => {
      statusEl.hidden = true;
      errorBox.innerHTML = `<div class="error-box">
        <p class="kicker">/ episode list unavailable</p>
        <p>Couldn't load the episode list (${escapeHtml(err.message)}). Check your connection and try again.</p>
        <button class="pill pill--sm" id="retryBtn" type="button">Retry</button>
      </div>`;
      document.getElementById('retryBtn').addEventListener('click', () => location.reload());
    });
}
