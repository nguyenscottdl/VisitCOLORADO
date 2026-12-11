# VisitCOLORADO Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new home page, VisitCOLORADO (`index.html`): a full-screen top-down ASCII map of Colorado with the five sites as places on it, a huge wordmark, a glass "Colorado radio" and five doors. The current Rocky Mountains home moves to `RockyMountains.html`.

**Architecture:**
- **Pure modules:** `src/hub/geo.js` (places, projection) and `src/hub/terrain.js` (fill, flow, classify). Tests run in a small in-browser runner.
- **A worker:** `src/hub/terrain.worker.js` fetches the Terrarium tiles, or builds a fallback relief, and returns elevation and flow.
- **The base painter:** `src/hub/map.js` paints the map once per look into an offscreen canvas, using a glyph-sprite atlas.
- **The moving layers:** `src/hub/life.js` draws them on two canvases, ground (under the wordmark) and air (over it), at 30 fps at most.
- **The rest:** markers (`places.js`), the radio (`radio.js`) and the doors (`doors.js`) sit around that.

**Tech Stack:** plain ES modules, Canvas 2D, Web Worker, Web Audio (through the shared mixer). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-10-visitcolorado-hub-design.md`

**Deviation from the spec:** the map area is the whole state plus a rim (`REGION` in Task 1), not the spec's lat 38.2–40.8 and lon −108.2 to −103.6. Elevation is fetched at Terrarium zoom 7, not zoom 8, which gives about the same 12 tiles and about 1 km per cell. The reason: a portrait phone needs more height than the spec's area has, and the zoomed-out view shows the state's outline.

## Global Constraints
- **No commits and no deploys:** the user said "commit nothing". Leave every change uncommitted. The file move is done with `git mv` but not committed.
- **Fonts:** system fonts only, plus the existing `Assets/Fonts/JetBrainsMono-Regular.woff2`. No Google Fonts link on the hub.
- **Data, fetched at runtime only:**
  - Terrarium `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`;
  - Open-Meteo `https://api.open-meteo.com/v1/forecast`.
  - Nothing is saved into the repo.
- **Shared files** (`src/modules/*`, `src/ascii/*`, `src/walk/*`, `src/three/*`, `tokens.css`, `base.css`, `sections.css`) are imported, never edited.
- **The user's localStorage values are never written by code or tests:** `rm-theme`, `rm-season`, `rm-unit`, `rm-mix`. Only the buttons the user presses change them.
- **Colours** come from `PAL_LIST[paletteIndex(season, theme)]` and the `C`/`B` buckets in `src/ascii/palettes.js`, or from token CSS variables.
- **Footer copy, exactly:** "An independent project, not the official Colorado tourism site."
- **Performance targets** (hidden-pane harness, see memory `hidden-pane-webgl-testing`):
  - frame callback p95 < 6 ms, worst < 30 ms;
  - no long task > 100 ms after first paint;
  - no layout reads (`clientWidth`, `getBoundingClientRect`, `getComputedStyle`) inside the frame loop.
- **Reduced motion:** one still frame (no hawk, clouds or cars), and the place links navigate with no zoom.
- **Browser targets:** desktop at 1280×800 and phone at 375×812, with no sideways scroll; text contrast ≥ 4.5:1.

## Review Focus
1. **Phone portrait (375×812):** all five markers are on screen and their labels don't overlap (Pikes Peak and Colorado Springs are 20 km apart). Test in Task 1 (`makeView` keeps places in margin) and Task 7 (label rects don't intersect).
2. **Tiles blocked or offline:** the hero still shows a relief with rivers and places, never blank or grey. Test in Task 3 (worker falls back, `real: false`).
3. **Changing theme or season while the page is open:** the map, doors and radio re-colour without a reload or a freeze over 100 ms. Test in Task 5 (setLook timing) and Task 9.
4. **Coming back with Back after a zoom:** from bfcache, the hero must not stay scaled or faded. Test in Task 7 (`pageshow` resets the zoom class).
5. **Old links to the Rocky Mountains page:** `./#route=maroon-bells` from Aspen, and bookmarks to `/` that expect the field guide. The route link must open the route on `RockyMountains.html`. Test in Task 4 (link test plus `#route=` open).

---

### Task 1: Test runner and `geo.js`

**Files:**
- Create: `tests/hub/index.html`, `tests/hub/run.js`, `tests/hub/geo.test.js`, `src/hub/geo.js`

**Interfaces:**
- **Produces** (`src/hub/geo.js`):
  - `REGION = { lat0: 36.8, lat1: 41.2, lon0: -109.3, lon1: -101.8 }`. This is wider than the spec's area so a portrait phone is still covered; the whole state fits.
  - `PLACES: Array<{ id, name, href, lat, lon, code, line, side, vert }>`, in this order:
    - `rocky` · "Rocky Mountains" · `RockyMountains.html` · 40.255, −105.615 · `VC—01` · side `'l'` · vert `'m'`
    - `denver` · "Denver" · `Denver.html` · 39.739, −104.990 · `VC—02` · `'r'` · `'m'`
    - `springs` · "Colorado Springs" · `ColoradoSprings.html` · 38.834, −104.821 · `VC—03` · `'r'` · `'d'`
    - `pikes` · "Pikes Peak" · `PikesPeak.html` · 38.841, −105.044 · `VC—04` · `'l'` · `'u'`
    - `aspen` · "Aspen" · `Aspen.html` · 39.191, −106.818 · `VC—05` · `'l'` · `'m'`
    - `line` is the spec's door line for each place.
    - `side` is which side of the dot the label sits on; `vert` is the label's vertical offset: `'u'` 18 px up, `'d'` 18 px down, `'m'` centred. Pikes Peak and Colorado Springs are 20 km apart, so their labels are kept on different rows.
  - `HIGHWAYS: Array<{ id: 'I-25' | 'I-70', pts: Array<[lat, lon]> }>`, with the spec's waypoints.
  - `STATE = { lat0: 37, lat1: 41, lon0: -109.05, lon1: -102.05 }`: the border, drawn dotted.
  - `makeView(W, H, { margin = 0.12 } = {}) → View`, where `View = { W, H, pxPerKm, x(lon), y(lat), lon(x), lat(y) }`. It uses an equirectangular projection, with `kmLon = 111.32 * cos(lat)` at the places' mid-latitude and `kmLat = 111.13`.
    - Scale = `max(coverScale, fitScale)`.
    - `fitScale` is the largest scale that fits the places' bounding box inside `(1 − 2·margin)` of W and H, so the places spread across the hero, as in the spec's sketch.
    - `coverScale` is the smallest scale at which REGION covers W×H. It is the floor, so the screen never shows blank edges.
    - The centre is the places' bounding-box centre, then clamped so the view stays inside REGION.
    - Worked numbers: about 3.85 px/km at 1280×800, and about 1.66 px/km at 375×812, where the two scales meet.
- **Produces** (`tests/hub/run.js`):
  - `test(name, fn)`, `eq(a, b, msg)`, `ok(v, msg)`, `near(a, b, eps, msg)`;
  - `run()` writes one line per test into `<pre id="out">`, then `ALL PASS` or `FAIL n`, and sets `document.title` to the same.

- [ ] **Step 1: Write the failing tests** in `tests/hub/geo.test.js`
```js
test('places stay inside the margin on desktop and phone', () => {
  for (const [W, H] of [[1280, 800], [375, 812], [1920, 1080]]) {
    const v = makeView(W, H);
    for (const p of PLACES) {
      const x = v.x(p.lon), y = v.y(p.lat);
      ok(x >= W * 0.1 && x <= W * 0.9 && y >= H * 0.1 && y <= H * 0.9, `${p.id} @${W}x${H}`);
    }
  }
});
test('view stays inside REGION on desktop and phone', () => {
  for (const [W, H] of [[1280, 800], [375, 812], [360, 800], [2560, 1080]]) {
    const v = makeView(W, H);
    ok(v.lon(0) >= REGION.lon0 && v.lon(W) <= REGION.lon1 && v.lat(0) <= REGION.lat1 && v.lat(H) >= REGION.lat0, `${W}x${H}`);
  }
});
test('x/lon round-trip', () => { const v = makeView(1280, 800); near(v.lon(v.x(-105)), -105, 1e-9); near(v.lat(v.y(39)), 39, 1e-9); });
test('east is right, north is up', () => { const v = makeView(1280, 800); ok(v.x(-104) > v.x(-105)); ok(v.y(40) < v.y(39)); });
test('five places in spec order', () => eq(PLACES.map((p) => p.id).join(), 'rocky,denver,springs,pikes,aspen'));
```
`tests/hub/index.html` loads `run.js` and every `*.test.js` as modules, then calls `run()`.

- [ ] **Step 2: Run, expect FAIL.** Navigate the pane to `http://localhost:5174/tests/hub/` and use `get_page_text`. Expected: a failure for the missing `../../src/hub/geo.js`.
- [ ] **Step 3: Implement `src/hub/geo.js`** with the interfaces above.
- [ ] **Step 4: Run, expect `ALL PASS`.**

### Task 2: Terrain algorithms (`terrain.js`)

**Files:**
- Create: `src/hub/terrain.js`, `tests/hub/terrain.test.js`

**Interfaces:**
- **Produces:**
  - `fillPits(elev: Float32Array, cols, rows) → Float32Array`: priority-flood with an ε of 1e-3 (algorithm below).
  - `flowAccumulation(filled, cols, rows) → Float32Array`: D8 cell counts, including the cell itself.
  - `SNOWLINE = { winter: 2900, spring: 3300, summer: 3900, autumn: 3600 }` and `TREELINE = 3500` (metres).
  - `classify(elev, acc, cols, rows, { season, cellKm }) → { fg: Uint8Array, bg: Uint8Array, dens: Uint8Array, water: Uint8Array }`:
    - `fg`/`bg` hold `C`/`B` buckets;
    - `dens` is 0–255 glyph density;
    - `water` is 0 none, 1 river, 2 big river.
  - Rules, in order:

| Rule | fg | bg |
|---|---|---|
| `water`: `acc·cellKm² ≥ 4000` → 2; `≥ 400` → 1 | WATER | WATER |
| `elev ≥ SNOWLINE[season]` | SNOW | SNOW |
| `elev ≥ TREELINE` | ROCK | ROCK |
| `elev ≥ 2400` | FOREST_DK | FOREST_DK |
| autumn, 2500–3300, `fbm2(c/24, r/24, 7) > 0.56` | ASPEN | ASPEN |
| `elev ≥ 1900` | FOREST | — |
| otherwise, alternating by `hash2(c, r, 3) < 0.5` | MEADOW or LIME | — |

  - `dens`: hillshade, light from azimuth 315° and altitude 45°, gradients from central differences over `cellKm`, mapped to 40–255; flat plains sit near 60.

**Priority-flood (`fillPits`):**
1. Push every edge cell into a binary min-heap, keyed by height, and mark it.
2. Pop the lowest cell. For each unmarked neighbour (8-connected), set `out[n] = max(elev[n], out[cur] + 1e-3)`, mark it and push it.
3. Repeat until the heap is empty.

**D8 (`flowAccumulation`):**
1. Each cell's receiver is the neighbour with the steepest drop, `(h − hn) / dist`, where dist is 1 or √2. Edge cells with no lower neighbour have none.
2. Process cells in descending `filled` order (sort the indices) and add `acc[i]` to `acc[receiver[i]]`.

- [ ] **Step 1: Write the failing tests**
```js
test('fillPits raises a pit to its spill height', () => {
  // 5×5: edges 10 except (2,0)=5 outlet; centre 0, ring 8
  const e = new Float32Array(25).fill(10); e[2] = 5; e[12] = 0; [6,7,8,11,13,16,17,18].forEach(i => e[i] = 8);
  const f = fillPits(e, 5, 5);
  ok(f[12] >= 8 && f[12] < 8.01, 'centre filled to the ring'); eq(f[0], 10); eq(f[2], 5);
});
test('flow on a plane runs straight down', () => {
  const cols = 4, rows = 6, e = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) e[r * cols + c] = (rows - r) * 10;
  const a = flowAccumulation(fillPits(e, cols, rows), cols, rows);
  for (let c = 1; c < cols - 1; c++) eq(a[(rows - 1) * cols + c], rows);
});
test('snow line follows the season', () => {
  const e = new Float32Array(9).fill(3000), a = new Float32Array(9).fill(1);
  eq(classify(e, a, 3, 3, { season: 'winter', cellKm: 1.2 }).fg[4], C.SNOW);
  eq(classify(e, a, 3, 3, { season: 'summer', cellKm: 1.2 }).fg[4], C.FOREST_DK);
});
test('big flow becomes river', () => {
  const e = new Float32Array(9).fill(1500), a = new Float32Array(9).fill(1); a[4] = 3000;
  const k = classify(e, a, 3, 3, { season: 'summer', cellKm: 1.2 });
  eq(k.water[4], 2); eq(k.fg[4], C.WATER); eq(k.water[0], 0);
});
test('plains are meadow or lime', () => {
  const k = classify(new Float32Array(9).fill(1500), new Float32Array(9).fill(1), 3, 3, { season: 'summer', cellKm: 1.2 });
  ok([C.MEADOW, C.LIME].includes(k.fg[0]));
});
```
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement `src/hub/terrain.js`**, importing `C`, `B` from `../ascii/palettes.js` and `hash2`, `fbm2` from `../ascii/noise.js`.
- [ ] **Step 4: Run, expect `ALL PASS`.**
- [ ] **Step 5: Time it.** Run `fillPits` and `flowAccumulation` on a random 625×367 grid in the runner. Expect under 400 ms together (they run in a worker, so this is only a sanity bound).

### Task 3: Elevation in a worker, with a fallback

**Files:**
- Create: `src/hub/relief.js`, `src/hub/terrain.worker.js`, `tests/hub/relief.test.js`

**Interfaces:**
- **Produces** (`relief.js`):
  - `GRID = { cols: 625, rows: 367 }`, covering REGION, so a cell is 0.012° × 0.012°.
  - `cellKm(lat) → number`: the mean cell size in km at that latitude.
  - `fallbackElevation(region, cols, rows) → Float32Array`:
    - plains rise from 1,100 m at lon −101.8 to 1,800 m at −105;
    - plus Gaussian ridges along polylines, each `[lat, lon]` pair with peak heights, standard deviation of 12 km:
      - Front Range (37.5,−105.4) → (38.84,−105.04) → (39.59,−105.64) → (40.25,−105.62) → (41,−105.8) at 4,200 m;
      - Sawatch (38.5,−106.3) → (39.12,−106.45) → (39.5,−106.4) at 4,300 m;
      - Elk (38.9,−107.1) → (39.1,−106.95) at 4,100 m;
      - Park (40.2,−106.8) → (41,−106.6) at 3,600 m;
      - San Juan (37.6,−108.0) → (38.0,−107.4) → (37.7,−107.0) at 4,200 m;
      - Sangre de Cristo (37.2,−105.4) → (38.3,−105.8) at 4,200 m;
    - plus `fbm2` noise of ±250 m.
  - `loadElevation(region, cols, rows, { zoom = 7, signal }) → Promise<Float32Array | null>`:
    - fetches the covering Terrarium tiles, about 12 at zoom 7, with at most 6 in flight;
    - decodes each with `createImageBitmap` plus a 256×256 `OffscreenCanvas` (`h = R·256 + G + B/256 − 32768`), as `src/walk/geo.js` does;
    - samples bilinearly at each grid point;
    - returns `null` if any tile fails.
- **Produces** (`terrain.worker.js`): a module worker.
  - Input message: `{ cols, rows, offline?: boolean }`. `offline` is for tests only: it skips the fetch.
  - It computes `elev = (await loadElevation(REGION, cols, rows)) ?? fallbackElevation(REGION, cols, rows)`, then `acc = flowAccumulation(fillPits(elev))`.
  - Output: `{ elev, acc, cols, rows, real: boolean }`, with both arrays transferred.
  - The main thread creates it with `new Worker(new URL('./hub/terrain.worker.js', import.meta.url), { type: 'module' })`, the same pattern as `src/ascii/field.js:30`.

- [ ] **Step 1: Write the failing tests**
```js
const at = (e, lat, lon) => e[Math.round((REGION.lat1 - lat) / 0.012) * GRID.cols + Math.round((lon - REGION.lon0) / 0.012)];
test('fallback puts the range where it is', () => {
  const e = fallbackElevation(REGION, GRID.cols, GRID.rows);
  ok(at(e, 40.255, -105.615) > at(e, 39.739, -104.99) + 1500, 'Longs over Denver');
  ok(at(e, 38.841, -105.044) > at(e, 38.834, -104.821) + 1000, 'Pikes over Springs');  // real gap ~2,460 m; the fallback ridge has σ 12 km and ±250 m noise
  ok(at(e, 39.0, -102.2) < 1500, 'eastern plains low');
});
test('worker answers with a relief even offline', async () => {
  const w = new Worker(new URL('../../src/hub/terrain.worker.js', import.meta.url), { type: 'module' });
  const d = await new Promise((r) => { w.onmessage = (e) => r(e.data); w.postMessage({ cols: GRID.cols, rows: GRID.rows }); });
  eq(d.elev.length, GRID.cols * GRID.rows); ok(d.acc.length === d.elev.length); ok(typeof d.real === 'boolean');
});
```
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement `relief.js` and `terrain.worker.js`.**
- [ ] **Step 4: Run, expect `ALL PASS`.** Then check that `d.real === true` online, and that `{ cols, rows, offline: true }` gives `real: false`.

### Task 4: Move Rocky Mountains and repoint links

**Files:**
- Move: `index.html` → `RockyMountains.html` (`git mv`, no commit).
- Modify:
  - `RockyMountains.html`: menu gains a first item `<a href="./"><span class="mono">RM—H</span><span class="menu__label">VisitCOLORADO</span></a>`.
  - `Aspen.html`, `ColoradoSprings.html`, `Denver.html`, `PikesPeak.html`.
  - `src/aspen/town.js:55`.
  - `vite.config.js`.
  - `src/to-city.js` and `src/styles/to-city.css`: comments only.
- Create: `tests/hub/links.test.js`

**Link rules**, applied to every `href="./"` in the four sites:
- **Labelled as the Rocky Mountains page** (nav CTA, menu `—00` item, `menu__sub` "Rocky Mountains", band title "Back to the Rockies"): change to `href="RockyMountains.html"`. Keep `data-zoom="in"` on Denver's.
- **The band's "Rocky Mountains home" pill** becomes `<a class="pill pill--band" href="./">VisitCOLORADO home <span aria-hidden="true">↖</span></a>`.
- **Each site's nav CTA** keeps pointing at Rocky Mountains. The new home link is the band pill, plus a `menu__sub` "VisitCOLORADO" with `href="./"`, added first under `/ main site`.
- **`town.js`:** `href="./#route=…"` becomes `href="RockyMountains.html#route=…"`.
- **`vite.config.js` input:** add `rocky: resolve(root, 'RockyMountains.html')`.

- [ ] **Step 1: Write the failing test.** It fetches each page's HTML and parses it with `DOMParser`.
```js
test('links that say Rocky Mountains go to RockyMountains.html; home pills go to ./', async () => {
  for (const f of ['Aspen.html', 'ColoradoSprings.html', 'Denver.html', 'PikesPeak.html']) {
    const doc = new DOMParser().parseFromString(await (await fetch('/' + f)).text(), 'text/html');
    for (const a of doc.querySelectorAll('a[href]')) {
      const t = a.textContent.replace(/\s+/g, ' ').trim(), h = a.getAttribute('href');
      if (h.startsWith('#')) continue; // the Springs nav brand "· Rocky Mountains" links to #top
      if (/Rocky Mountains(?! home)|Back to the Rockies/.test(t)) eq(h, 'RockyMountains.html', `${f}: ${t}`);
      if (/VisitCOLORADO/.test(t)) eq(h, './', `${f}: ${t}`);
    }
  }
});
test('Rocky Mountains page exists and links home', async () => {
  const r = await fetch('/RockyMountains.html'); ok(r.ok);
  const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
  ok([...doc.querySelectorAll('a[href="./"]')].some((a) => /VisitCOLORADO/.test(a.textContent)));
});
```
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Do the move and the edits.** Use the Edit tool, never PowerShell `Set-Content`, which garbles UTF-8 (memory `powershell-utf8-mojibake`).
- [ ] **Step 4: Run, expect `ALL PASS`.** Then open `http://localhost:5174/RockyMountains.html#route=maroon-bells` and check that the route menu or case for Maroon Bells opens (Review Focus 5).

### Task 5: The hub page and the base map

**Files:**
- Create: `index.html`, `src/hub.js`, `src/hub/map.js`, `src/styles/hub.css`, `tests/hub/map.test.js`

**`index.html` skeleton:**
- **The head**, copied from `Denver.html` lines 1–40:
  - `<html lang="en" class="vc" data-theme="day">`;
  - the title "VisitCOLORADO — Five sites, one state";
  - the same favicon links and the theme/season script;
  - preconnects to `s3.amazonaws.com` and `api.open-meteo.com`;
  - the JetBrains Mono preload;
  - stylesheets: `tokens.css`, `base.css`, `sections.css`, `hub.css`;
  - **no** Google Fonts link;
  - `<script type="module" src="src/hub.js">`.
- **The skip link** goes to `#doors`.
- **The nav** is copied from `Denver.html:62-82` with the same IDs:
  - the brand is `<span class="nav__name">Visit<b>COLORADO</b></span>` with the mark `VC`;
  - add a `.vc-nav__sites` list of the five links (hidden under 900 px), with the active dot on "home".
- **The menu dialog** is copied from `Denver.html:84-119`, with items `VC—00 Home (#top)` and `VC—01…05` (the five sites, using `PLACES` hrefs).
- **The hero:**
```html
<section class="vc-hero" id="top" aria-labelledby="vcTitle">
  <canvas class="vc-ground" id="vcGround" aria-hidden="true"></canvas>
  <h1 class="vc-mark" id="vcTitle"><span class="vc-mark__visit">Visit</span><span class="vc-mark__co">COLORADO</span></h1>
  <canvas class="vc-air" id="vcAir" aria-hidden="true"></canvas>
  <div class="vc-places" id="vcPlaces"></div>
  <aside class="vc-radio" id="vcRadio" aria-label="Colorado radio"></aside>
  <p class="vc-tag">five sites,<br>one state</p>
  <p class="vc-hint mono">Double-click: send the hawk · Click a river: ripple · ↓ the doors</p>
</section>
<section class="vc-doors" id="doors" aria-labelledby="doorsTitle">…</section>   <!-- Task 9 -->
<footer class="band vc-band">…</footer>                                          <!-- Task 9 -->
```
- **Layering** by `z-index`: ground 0, mark 1, air 2, places 3, radio, tag and hint 4, nav above all.
- **Wordmark type:** `.vc-mark__visit` uses `font: italic 400 clamp(40px,7vw,120px) Georgia, 'Iowan Old Style', 'Palatino Linotype', serif`, and `.vc-mark__co` uses `font: 900 clamp(56px,13vw,240px)/0.9 'Arial Black', 'Segoe UI Black', 'Helvetica Neue', Arial, sans-serif`. Both in `var(--paper)` over a dark map at night and `#fff` with a soft dark shadow by day. Contrast is checked in Task 10.
- **Glass:** `backdrop-filter: blur(14px) saturate(1.2)`, a translucent `rgba(var(--paper-rgb), .55)` fill and a 1 px `var(--line)` border, with no rounding beyond `--radius-card`.

**Interfaces:**
- **Produces** (`src/hub/map.js`): `createMap(ground: HTMLCanvasElement) → HubMap`.
  - `resize(W, H)`:
    - sets `view = makeView(W, H)`;
    - sets cell metrics: font 7 px (6 px under 640 px wide), cell width measured like `PhotoAscii.layout`, height `round(fs·1.3)`, raised in 0.5 px steps until `cols·rows ≤ 40000`;
    - sets canvas sizes, with dpr ≤ 2.
  - `setTerrain({ elev, acc, cols, rows, real })`.
  - `setLook({ theme, season })`: runs `classify` and repaints `base`.
  - `base: HTMLCanvasElement`.
  - `view`, `cw`, `ch`, `cols`, `rows`.
  - `at(col, row) → { fg, bg, water, dens }`.
  - `toPx(lat, lon) → [x, y]`.
  - `isWater(x, y) → boolean`.
  - `crop(lat, lon, w, h, kmAcross) → HTMLCanvasElement`.
  - `draw(ctx)`: copies `base`.
- **Painting `base`:**
  - Build a sprite atlas once per look and cell size: every glyph of `RAMP = ' .,:;-=+*xX#%@'` plus `~≈^∧` in every fg bucket colour.
  - Per screen cell:
    - fill the bg bucket colour if any;
    - `drawImage` the sprite chosen by `dens` (water cells use `~`, or `≈` for big rivers; cells above `TREELINE` with `dens > 180` use `∧`);
    - then overlay highways (`=` or `-` along each segment, EDGE), Denver's grid (cells within 9 km of Denver: `+`/`#` on a 2-cell lattice, ROCK_DK) and the state border (dotted `·` along STATE, EDGE_FAR).
  - Cells outside REGION are paper.
- **Produces** (`src/hub.js`):
  - Boot the same way as `src/denver.js`: `initUnits`; `initSound()` in a try/catch, with the default mountain soundscape; `initTheme`; `initSeason`; `initNav({ sound })`; `initCursor`; `initReveal`; `initClock`.
  - Then `createMap`, start the worker, show the fallback relief first (computed in the worker as well, so the first paint uses `fallbackElevation` on the main thread only if `Worker` is missing), and swap in the real one.
  - `look()` reads `document.documentElement.dataset.theme` and `.season`. Listen to `rm:theme` and `rm:season` and call `map.setLook(look())`.

- [ ] **Step 1: Write the failing tests** (`map.test.js`, run on an offscreen canvas element)
```js
test('cell budget holds at 1920×1080 and 375×812', () => {
  for (const [W, H] of [[1920, 1080], [375, 812]]) { const m = createMap(document.createElement('canvas')); m.resize(W, H); ok(m.cols * m.rows <= 40000, `${W}`); }
});
test('places land on their screen spots', () => {
  const m = createMap(document.createElement('canvas')); m.resize(1280, 800);
  const [x, y] = m.toPx(39.739, -104.99); near(x, m.view.x(-104.99), 0.5); near(y, m.view.y(39.739), 0.5);
});
test('setLook repaints under 100 ms', () => {
  const m = createMap(document.createElement('canvas')); m.resize(1280, 800);
  m.setTerrain({ elev: fallbackElevation(REGION, GRID.cols, GRID.rows), acc: new Float32Array(GRID.cols * GRID.rows).fill(1), ...GRID, real: false });
  const t = performance.now(); m.setLook({ theme: 'night', season: 'winter' }); ok(performance.now() - t < 100, `${Math.round(performance.now() - t)} ms`);
});
```
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement `map.js`, `hub.js` (map part only), `index.html` and `hub.css`** for the hero.
- [ ] **Step 4: Run, expect `ALL PASS`.**
- [ ] **Step 5: Look at it.** Open `http://localhost:5174/?t=1` with the hidden-pane harness and take a `computer` screenshot. Expected:
  - the Front Range runs north–south, with plains east;
  - rivers show (the South Platte through Denver, the Arkansas, the Colorado west);
  - I-25 and I-70 are drawn, and the wordmark is readable.
- [ ] **Step 6: Check the looks.** Switch the theme and season through the page's own buttons, then restore the user's values by pressing the buttons back to where they started, and note the values first. Expect no console errors.

### Task 6: Life layers and the loop (`life.js`)

**Files:**
- Create: `src/hub/life.js`
- Modify: `src/hub.js` (start the loop)

**Interfaces:**
- **Consumes:** `HubMap` (Task 5).
- **Produces:** `createLife(map, ground, air, { reduced }) → Life`, where `Life = { start(), stop(), setActive(on), dive(x, y), ripple(x, y), relook() }`.
- **The loop:** `requestAnimationFrame`, skipping frames when `now − last < 33`; it runs only while active (hero intersecting via IntersectionObserver, and the tab visible).
- **The ground canvas, each frame:**
  1. `map.draw(ctx)`;
  2. shimmer: 60 random water cells re-glyphed from `~≈-`;
  3. cars: 6 on each highway at 0.9–1.4 px per frame along the polyline, drawn as `•` in LABEL (by night, SUN-coloured headlights);
  4. town lights by night: Denver grid cells twinkle (`ASPEN` fg), with 2–3 % changing per tick;
  5. cloud shadows: 5 pre-rendered soft ellipse sprites (dark, alpha 0.18 by day and 0.28 by night) drifting east at 4–9 px/s, wrapping;
  6. the hawk's shadow: the hawk sprite at alpha 0.25, offset (+18, +26) px.
- **The air canvas, each frame:** clear only the previous hawk's rect and any particle rects (no full clear), then draw:
  - the hawk: a 3-cell glyph sprite (`\v/`, wings alternating `\v/` ↔ `-v-` every 8 frames) on a slow lissajous circuit of period 40 s that crosses the wordmark's box;
  - `dive(x, y)` eases it to circle that point for 8 s;
  - season particles: in winter 40 flakes `·*` drifting south-east, in autumn 20 leaves `❦,` in ASPEN; none in spring or summer.
- **`ripple(x, y)`:** a 3-ring ring of WAKE `○o.` cells expanding over 1.2 s.
- **Reduced motion:** `start()` draws one ground frame and no air, and never schedules frames.

- [ ] **Step 1: Wire it in and measure.** Load the hub with the hidden-pane harness, run 20 s, and time each `loop` callback the same way as the walk measurements. Expect p95 < 6 ms and max < 30 ms (Global Constraints).
- [ ] **Step 2: Screenshot** the hawk over the wordmark and the cloud shadows under it.
- [ ] **Step 3: Check that it stops.** Scroll the hero out of view and confirm no loop callbacks for 2 s.
- [ ] **Step 4: Check reduced motion.** Wrap `matchMedia` before load (memory note) and confirm exactly one ground paint and no rAF loop.

### Task 7: Place markers, labels and the zoom (`places.js`)

**Files:**
- Create: `src/hub/places.js`, `tests/hub/places.test.js`
- Modify: `src/hub.js`, `src/styles/hub.css`

**Interfaces:**
- **Consumes:** `PLACES`, `HubMap.toPx`, `Life.dive/ripple`.
- **Produces:**
  - `initPlaces(layer, map, { reduced, tempFor: (id) => string | null }) → { layout() }`.
    - It renders `<a class="vc-place vc-place--l|r" href data-id style="--x;--y">`, with `.vc-place__dot` (a ring of WAKE colour) and `.vc-place__name`, plus a `.vc-place__card` (name, line, `tempFor(id)`) shown on `:hover` and `:focus-visible`.
    - `layout()` repositions from `toPx`. It's called on resize, never per frame.
    - Labels use `side` and `vert` from PLACES. A label that would cross the hero's edge (8 px inset) flips to the other side and keeps its `vert`. On a phone, Colorado Springs (x ≈ 88 % of 375 px) flips left and still sits below Pikes Peak's label.
  - `zoomInto(hero, x, y, href, { reduced })`:
    - adds `.is-zooming` to the hero, with `--zx`/`--zy` set to the point;
    - `.vc-ground`/`.vc-air` get `transform: scale(6)` over 900 ms `cubic-bezier(.6,0,.2,1)` with `transform-origin: var(--zx) var(--zy)` and `image-rendering: pixelated`;
    - a `::after` paper veil fades in over the last 300 ms;
    - then `location.assign(href)`.
    - Reduced motion: `location.assign` straight away.
  - A `pageshow` listener removes `.is-zooming`.
- **Hero events, ignoring `.vc-place`, `.vc-radio` and the nav:**
  - `dblclick` → `life.dive(x, y)`;
  - `click` where `map.isWater(x, y)` → `life.ripple(x, y)`.

- [ ] **Step 1: Write the failing tests**
```js
test('labels of Pikes Peak and Colorado Springs do not overlap at 375×812 and 1280×800', async () => {
  for (const [W, H] of [[375, 812], [1280, 800]]) {
    const frame = Object.assign(document.createElement('iframe'), { width: W, height: H, src: '/?t=test' });
    document.body.append(frame); await new Promise((r) => frame.onload = r); await new Promise((r) => setTimeout(r, 800));
    const q = (id) => frame.contentDocument.querySelector(`.vc-place[data-id="${id}"] .vc-place__name`).getBoundingClientRect();
    const a = q('pikes'), b = q('springs');
    ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, `${W}`);
    for (const id of ['rocky', 'denver', 'springs', 'pikes', 'aspen']) {
      const r = q(id); ok(r.left >= 0 && r.right <= W && r.top >= 0 && r.bottom <= H, `${id} label on screen @${W}`);
    }
    frame.remove();
  }
});
test('pageshow clears a finished zoom', async () => { /* set .is-zooming on hero in an iframe, dispatch pageshow, expect class gone */ });
```
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement `places.js` and the CSS.**
- [ ] **Step 4: Run, expect `ALL PASS`.**
- [ ] **Step 5: Check navigation.** Clicking each marker opens its site. With the pane shown, Back returns to an un-zoomed hero. Tab reaches all five markers in PLACES order.

### Task 8: Colorado radio (`radio.js`)

**Files:**
- Create: `src/hub/radio.js`, `tests/hub/radio.test.js`
- Modify: `src/hub.js`, `src/styles/hub.css`

**Interfaces:**
- **Produces:**
  - `fetchWeather(places, { fetchImpl = fetch, now = Date.now(), storage = sessionStorage }) → Promise<Array<{ id, tempF, code }> | null>`.
    - One request: `https://api.open-meteo.com/v1/forecast?latitude=<5 lats>&longitude=<5 lons>&current=temperature_2m,weather_code&temperature_unit=fahrenheit&timezone=America%2FDenver`. The response is an array in input order.
    - Cache key `vc-wx-v1`, `{ t, data }`, kept for 15 minutes.
    - Returns `null` on any failure.
  - `formatTemp(tempF, unit) → string`, giving `'41°F'` or `'5°C'`. The unit comes from `localStorage 'rm-unit'` (`'c'` | `'f'`, default `'f'`), read only.
  - `weatherLine(place, w, unit) → string`, giving `'Denver · 41°F · Clear sky'`, using `describe(code)[0]` from `src/modules/weather.js`.
  - `initRadio(el, { places }) → { tempFor(id) }`.
    - The markup is a title "Colorado radio", a sub "live from five places", the `● LIVE` line cycling every 5 s, and prev, play/pause and next buttons with `aria-label`s.
    - Audio follows `src/aspen/player.js:33-58`: an `Audio` element, the playlist from `Assets/Music/playlist.json`, and on first play an `AudioContext` → `createMediaElementSource` → `bus(ctx, 'music', bus(ctx, 'master', ctx.destination))`, with `declare('music')` from `src/modules/mixer.js`.
    - When offline, the line shows `Weather offline` and the player still works.

- [ ] **Step 1: Write the failing tests**
```js
const fake = (body, ok = true) => async () => ({ ok, json: async () => body });
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
test('parses five places in order', async () => {
  const body = PLACES.map((p, i) => ({ current: { temperature_2m: 40 + i, weather_code: 0 } }));
  const d = await fetchWeather(PLACES, { fetchImpl: fake(body), storage: mem() });
  eq(d.map((x) => x.id).join(), PLACES.map((p) => p.id).join()); eq(d[1].tempF, 41);
});
test('uses the cache inside 15 minutes', async () => {
  const s = mem(); const body = PLACES.map(() => ({ current: { temperature_2m: 50, weather_code: 3 } }));
  await fetchWeather(PLACES, { fetchImpl: fake(body), storage: s, now: 0 });
  const d = await fetchWeather(PLACES, { fetchImpl: async () => { throw new Error('no net'); }, storage: s, now: 14 * 60e3 });
  eq(d[0].tempF, 50);
});
test('null when offline and no cache', async () => eq(await fetchWeather(PLACES, { fetchImpl: async () => { throw 0; }, storage: mem() }), null));
test('formats °C', () => { eq(formatTemp(41, 'c'), '5°C'); eq(formatTemp(41, 'f'), '41°F'); });
test('weather line', () => eq(weatherLine(PLACES[1], { tempF: 41, code: 0 }, 'f'), 'Denver · 41°F · Clear sky'));
```
Before writing the last assertion, check what `describe(0)[0]` returns and use that exact text.
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement `radio.js`, its CSS and the hook in `hub.js`.** Pass `tempFor` to `initPlaces`.
- [ ] **Step 4: Run, expect `ALL PASS`.**
- [ ] **Step 5: Check the sound.** In the page, press play. The mixer shows a "Music" slider and the slider changes the volume. No console errors.

### Task 9: Doors, footer band and scroll dim (`doors.js`)

**Files:**
- Create: `src/hub/doors.js`
- Modify: `index.html` (the doors section and the footer band), `src/hub.js`, `src/styles/hub.css`

**Interfaces:**
- **Consumes:** `HubMap.crop`, `PLACES`.
- **Produces:** `initDoors(list, map) → { repaint() }`. It paints every `.vc-door__map` canvas from `map.crop(p.lat, p.lon, w, h, 60)`, and runs again on terrain swap and on look change (in idle time).
- **Doors markup** is static in `index.html`, so it works without JS. A `<ul class="vc-doors__list">` holds five `<li><a class="vc-door" href="…" data-place="id">`, each with:
  - `<canvas class="vc-door__map" aria-hidden="true">`;
  - `<span class="mono">VC—0n</span>`;
  - `<h3>` with the name;
  - `<p>` with the spec's line;
  - `<span class="vc-door__arrow" aria-hidden="true">↗</span>`.
- **Door layout:** a 6-column grid on desktop, with the first two doors spanning 3 columns and the last three spanning 2; one column under 720 px. On hover or focus: `translate(-3px,-3px)` with a `6px 6px 0 var(--ink)` hard shadow.
- **The footer band** is copied from `Denver.html:292-316`, with the art canvas removed and these contents:
  - the title "Five sites, one state";
  - `band__links` to the five sites;
  - the clock;
  - the independent-project line (exact copy);
  - the credits "Elevation: Mapzen Terrain Tiles on AWS · Weather: Open-Meteo".
- **Scroll dim:** in `hub.js`, a passive scroll listener sets `--vc-dim` on the hero to `min(1, scrollY / innerHeight)`, read from `scrollY` and a cached `innerHeight` only. The CSS fades the map to 0.25 opacity as `--vc-dim` reaches 1.

- [ ] **Step 1: Implement**, then screenshot the doors at 1280 and 375 wide in day and night.
- [ ] **Step 2: Check a look change.** Change the season with the button and confirm the door maps re-colour within 1 s with no long task over 100 ms (PerformanceObserver `longtask`). Restore the user's season afterwards.

### Task 10: Full check and hand-over

- [ ] **Step 1: Run the tests.** Open `http://localhost:5174/tests/hub/` and expect `ALL PASS`.
- [ ] **Step 2: Measure** the hub, a drive and a hike for regressions (the drive and hike at about the 1.2 ms p50 found earlier).
- [ ] **Step 3: Contrast check by script**, in day and night: the wordmark, tagline, hint, radio text, door text and marker names. Each is ≥ 4.5:1 against its sampled background (for the wordmark, the darkest map pixel behind it). Expect no failures.
- [ ] **Step 4: Check 375×812.** `document.documentElement.scrollWidth === 375`; the nav fits; the radio is a slim bar; all markers are visible.
- [ ] **Step 5: Check every site.** Each site's "Rocky Mountains" links open `RockyMountains.html`, and each "VisitCOLORADO home" opens the hub. No console errors on any page.
- [ ] **Step 6: Write the hand-over.** Add a `visitcolorado-hub.md` note in the shared notes folder: what moved, the new files, the link changes per site, the test runner, the measurements and what's not checked (`vite build`, and real devices).
