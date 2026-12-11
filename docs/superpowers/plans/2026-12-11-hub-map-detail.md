# Hub map detail, perching hawk, texture below, new tagline — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the hub's ASCII map about 4× finer without freezing, have the hawk perch on the site markers, fill the area below the map with a faded map texture, and change the tagline to "all wonder, one state".

**Architecture:**
- **The map:** `map.js` keeps its pipeline (classify → sample → overlay → paint), but rebuilds are run as a sliced job into a back canvas that is swapped in when complete. Callers wait on `whenPainted()` or listen with `onPainted()`.
- **The hawk:** `places.js` reports perch points (the top edge of each name label). `life.js` adds a perch cycle to the hawk.
- **The texture:** a new `under.js` paints the faded texture into two canvases, one behind the doors section and one in the footer's `band__art` slot, using `map.crop`.

**Tech Stack:** plain ES modules, Canvas 2D, the in-page test runner in `tests/hub/` (no Node).

**Spec:** `docs/superpowers/specs/2026-12-10-hub-map-detail-design.md` (builds on `2026-12-10-visitcolorado-hub-design.md`).

## Global Constraints

- **Hands off:** download nothing, deploy nothing, commit nothing.
- **Shared files** (`src/modules/*`, `src/ascii/*`, `src/walk/*`, `src/three/*`, `tokens.css`, `base.css`, `sections.css`): additive edits only. Hub files (`src/hub/*`, `hub.css`, `index.html`) are ours.
- **Stored settings:** never write `rm-theme`, `rm-season`, `rm-unit` or `rm-mix` from code or tests.
- **Copy:** "all wonder, one state", verbatim. No visible text counts the sites ("five").
- **Text contrast:** at least 4.5:1 over the map and over the texture.
- **Responsiveness:**
  - No main-thread task over 50 ms caused by a rebuild or a texture paint.
  - A new look is on screen within 1 s.
  - Animation frames stay under 6 ms at p95.
- **Reduced motion:** no loop, and the hawk sits still on the Rocky Mountains marker.
- **Map font:** 5 px at widths of 640 px or more, 4.5 px below 640 px. The cell cap is 120 000.
- **Testing:** test in my own tab ("seed" or tab-1, static server on :5174). When the pane is hidden, use the hidden-pane harness from memory.

## Review Focus

1. **Resizing the window while a rebuild runs:** the old map is shown stretched, never blank, and the final map has the new size. Test in Task 2.
2. **Clicking the season button several times fast:** only the last look ends up painted, with no stale swap after it. Test in Task 2.
3. **Phone width, where labels flip sides:** perch points follow the flipped label, and the hawk never picks a perch outside the screen. Tests in Task 4 and Task 5.
4. **Hovering a marker while the hawk is still flying to it:** the approach is cancelled too. Test in Task 5.
5. **A tall phone page** (doors in one column): the texture never runs off the bottom of the elevation data, so its bottom isn't smeared. Test in Task 6.

---

### Task 1: Copy, "all wonder, one state"

**Files:**
- Modify: `index.html` (title, meta description, skip link, `vc-sites` aria-label, menu kicker and menu link, `.vc-tag`, doors kicker, footer title)
- Modify: `src/hub/radio.js:86`
- Test: `tests/hub/copy.test.js` (new; add `'copy'` to `FILES` in `tests/hub/index.html`), `tests/hub/radio.test.js`

**Interfaces:** none.

- [ ] **Step 1: Write the failing tests.** `copy.test.js` fetches `/`, parses it with `DOMParser`, and checks:
  - `test('the tagline says all wonder, one state everywhere')`:
    - `.vc-tag` textContent with whitespace removed is `'allwonder,onestate'`;
    - the doors kicker and the menu kicker are `'/ all wonder, one state'`;
    - `#bandTitle` textContent, trimmed and with `↑` stripped, is `'All wonder, one state'`;
    - the title is `'VisitCOLORADO — All wonder, one state'`.
  - `test('no visible text counts five sites')`: there is no `/\bfive\b/i` in `body.textContent`, in any `[aria-label]` value, in the title, or in the meta description.

  In `radio.test.js`, add an assertion to the offline-markup test: `.vc-radio__sub` text is `'live from across the state'`.
- [ ] **Step 2: Run** `bash run-tests.sh "index.html?only=copy&"`. Expected: FAIL on the tagline.
- [ ] **Step 3: Change the copy** exactly as in the spec's Copy section:
  - "Skip to the sites", "The sites", "All the sites, side by side";
  - "an independent hub for Colorado sites" (the rest of the description unchanged);
  - the tagline as `all wonder,<br>one state`;
  - the footer as `All wonder, one <span class="nowrap">state …↑</span>`;
  - `radio.js`: `live from across the state`.
- [ ] **Step 4: Run the copy and radio tests.** Expected: ALL PASS.

### Task 2: The finer map, rebuilt in slices

**Files:**
- Modify: `src/hub/map.js`
- Modify: `src/hub.js` (wiring)
- Modify: `tests/hub/map.test.js`, `tests/hub/life.test.js` (make `setup` async and await paint)

**Interfaces:**
- Produces in `createMap`:
  - `whenPainted(): Promise<void>` resolves once no rebuild is pending; it resolves at once when idle.
  - `onPainted(cb: () => void): void` is called after every swap.
  - `draw(ctx)` draws `base` stretched to `ctx.canvas` size when the sizes differ.
  - `resize`, `setTerrain` and `setLook` return at once and schedule a rebuild.
  - `at`, `isWater`, `cityCells` and `waterCells` describe the swapped-in map.
  - `colour()` and `look` change at once on `setLook`.
- Consumes: `classify` from `terrain.js` (unchanged signature).

- [ ] **Step 1: Write the failing tests** (`map.test.js`). Make the existing tests `async`, with `await m.whenPainted()` after `setTerrain`/`setLook`. Then:
  - `test('finer cells: 5 px on desktop, 4.5 px on phones, within the cap')`:
    - at 1280×800, `m.fs === 5` and `m.cols * m.rows >= 45000`;
    - at 375×812, `m.fs === 4.5` and `m.cols * m.rows >= 15000`;
    - at 1920×1080, `m.cols * m.rows <= 120000`;
    - `m.ch >= 6` everywhere.
  - `test('a season change never stalls the page over 50 ms and swaps within 1 s')`:
    - a `setTimeout(0)` ticker records the longest gap while `setLook({theme:'night', season:'autumn'})` runs and `whenPainted()` is awaited;
    - assert the gap is under 50 and the total time is under 1000.
  - `test('the old map stays until the swap')`:
    - copy a pixel of `m.base` after the first paint;
    - call `setLook` to night;
    - synchronously the same pixel is unchanged;
    - after `await whenPainted()` it differs.
  - `test('fast look changes end on the last one')`:
    - call `setLook` with summer, autumn, winter and spring in a row;
    - after `whenPainted()`, `m.look.season === 'spring'`;
    - an `onPainted` counter does not grow over the next 300 ms.
  - `test('resize during a rebuild ends at the new size')`:
    - call `setLook`, then `resize(900, 600)` before awaiting;
    - after `whenPainted()`, `m.base.width === Math.round(900 * m.dpr)` and `m.cols === Math.ceil(900 / m.cw)`.
- [ ] **Step 2: Run the map tests.** Expected: FAIL; `whenPainted` is not a function.
- [ ] **Step 3: Implement** in `map.js`:
  - **Font and cap:** `fs = W < 640 ? 4.5 : 5`; `MAX_CELLS = 120000`. The existing grow-until-under-cap loop is kept.
  - **The job:** a single rebuild job, with a generation number; a newer request abandons the older job at its next slice. Its steps, each run inside slices of at most `SLICE_MS = 10` ms of work:
    1. atlas;
    2. `classes()` (one step);
    3. sample rows in bands, which needs `sample` split into `sampleRows(out, view, cols, r0, r1)` plus the existing `overlay`;
    4. overlay;
    5. paint rows in bands into `back`, which needs `paint` split into `paintRows(cv, cl, cols, r0, r1)`; that fills each band's paper itself;
    6. swap `base`/`back`, then set `cells`, `cityCells`, `waterCells` and `m.base`, call the `onPainted` callbacks, and resolve the waiters.
  - **Reusing cells:** when only the theme changed (same season, size and terrain), the sample step is skipped.
  - **Between slices:** yield with `requestIdleCallback(cb, { timeout: 100 })`, or `setTimeout(cb, 0)` when that's missing.
  - **`crop()`** stays synchronous, using `sampleRows` over all rows and `paintRows`.
- [ ] **Step 4: Wire `hub.js`.**
  - `map.onPainted(() => show())`.
  - `relook` and `fit` no longer call `show()` directly.
  - `life.test.js`: `setup` becomes `async` and awaits `map.whenPainted()`; the callers `await setup()`.
- [ ] **Step 5: Run the full suite.** Expected: ALL PASS, including `life`, `places` and `map`.

### Task 3: Shading and streams for the finer cells

**Files:**
- Modify: `src/hub/terrain.js:133-135`, `:158`
- Modify: `src/hub/map.js` (`shadeCell` dither)
- Test: `tests/hub/terrain.test.js`

**Interfaces:** none new.

- [ ] **Step 1: Write the failing tests:**
  - `test('a creek of 150 km² drainage shows as water')`: a column with `acc` such that the area is 150 km² gives `water[i] === 1`.
  - `test('shaded faces are denser than lit faces by a wider margin')`: on a synthetic ridge (east-west slope pair), `dens(shaded) - dens(lit) >= 120`. Today it is about 90; measure it before changing anything, and record the measured value in the ledger.
- [ ] **Step 2: Run the terrain tests.** Expected: FAIL on both.
- [ ] **Step 3: Implement:**
  - small-river threshold `area >= 150` (big rivers stay `>= 4000`);
  - in `terrain.js`, density weight `(LZ − shade) * 420`;
  - in `map.js` `shadeCell`, dither `± 0.12` instead of `± 0.2`.
- [ ] **Step 4: Run the full suite** (expected: ALL PASS). Then look in the pane at 1280×800, in day/summer, night/winter and day/autumn, and take screenshots. Ridges and valleys must read as shapes, not noise. If they don't, adjust only the two constants above and record the ruling.

### Task 4: Perch points on the markers

**Files:**
- Modify: `src/hub/places.js`
- Test: `tests/hub/places.test.js`

**Interfaces:**
- Produces: in the object returned by `initPlaces`, `perches(): Array<{ id: string, x: number, y: number }>`:
  - in hero CSS px, in `PLACES` order, recomputed in `layout()` only;
  - `x` is the label's horizontal centre, `y` its top edge;
  - the label geometry, relative to the marker point, comes from `name.offsetWidth` and `offsetHeight` and the classes:
    - x: side `l` gives `-14 - w/2`; side `r` gives `14 + w/2`;
    - top: vert `m` gives `-h/2`; `u` gives `-h - 6`; `d` gives `6`.

- [ ] **Step 1: Write the failing test.** `test('perch points sit on top of each name label, flipped labels included')`:
  - Load the real hub in an iframe at 1280×800 and 375×812, so `hub.css` applies.
  - Append a fixture `div.vc-places.is-placed` to its `#top` hero.
  - Call `initPlaces` (imported in the test page) on that layer with a stub map `{ view: {}, W, H, toPx }`. `toPx` places each marker at a known point, with one of them 20 px from the right edge.
  - For each perch, the matching fixture `.vc-place__name` bounding rect, relative to the hero rect, has `|x − (left + width/2)| <= 1` and `|y − top| <= 1`.
  - The marker near the right edge has flipped to `vc-place--l`, and its perch x is left of its dot.
- [ ] **Step 2: Run the places tests.** Expected: FAIL; `perches` is not a function.
- [ ] **Step 3: Implement** `perches()` as specified in the Interfaces block.
- [ ] **Step 4: Run the places tests.** Expected: ALL PASS.

### Task 5: The hawk perches (and the moving sprites keep their size)

**Files:**
- Modify: `src/hub/life.js`
- Modify: `src/hub.js` (pass `perches`; startle on `pointerover` and `focusin` in `#vcPlaces`)
- Test: `tests/hub/life.test.js`

**Interfaces:**
- Consumes: `perches()` from Task 4; `whenPainted()` from Task 2.
- Produces:
  - `createLife(map, ground, air, { reduced = false, perches = () => [] } = {})`;
  - a new method, `startle(id: string): void`.

**Values:**
- Hawk pixel size `hawkPx = map.W < 640 ? 3 : 4`, no longer derived from `map.ch`.
- Moving glyphs are drawn at `scale = LIFE_FS / map.fs`, with `LIFE_FS = map.W < 640 ? 7 : 9`:
  - cars, flakes (× 1.5 as now), and ripples;
  - cloud bitmaps: each bitmap pixel spans `scale` cells.
- River glints and city lights stay cell-sized.

**The perch cycle:**
- **State:** `fly | approach | perched | leave`.
- **Fly:** every `PERCH_EVERY = [20000, 30000]` ms (random in that range), pick a perch:
  - inside `[16, W−16] × [40, H−16]`;
  - not the last perch it used.
- **Approach:** `PERCH_FLY_MS = 3000`, with smoothstep from the current position. The ground shadow's offset shrinks to 0.
- **Perched:** for `PERCH_SIT = [5000, 8000]` ms, draw `PERCH_FRAMES`:
  - two original frames, 9 wide × 11 tall, head forward and head turned; facing west, mirrored when the perch is west of the hero's centre;
  - at `hawkPx − 1`, with the bottom row's lowest ink pixel at `y − 1`;
  - no shadow.
- **Leave:** `PERCH_LEAVE_MS = 1500` back onto the flight path, with flapping frames.
- **Interrupts:** `startle(id)` during `approach` or `perched` on that id goes straight to `leave`. A dive does too, whatever the id.
- **Reduced motion:** `still()` draws the perched hawk on the perch with id `'rocky'` (or the first one).

- [ ] **Step 1: Write the failing tests.** Use the summer look, so there are no flakes on the air canvas; perches are `[{id:'rocky', x:400, y:300}, {id:'denver', x:900, y:500}]`. Frames are driven from the rAF queue with `now += 33`.
  - `test('the hawk lands on a perch within 35 s and sits at least 4 s')`: find a run of at least 120 consecutive frames with ink in the box `[x−16, y−40, 32, 39]` of one perch and no ink in `[x−16, y, 32, 8]`.
  - `test('hovering its marker sends it off')`:
    - once it is perched on some id, call `startle(id)`;
    - within 60 frames, the box above that perch is empty.
  - `test('never perches outside the screen')`: add a third perch, `{id:'far', x: 5000, y: 300}`. Over 120 s of frames:
    - every frame has hawk ink somewhere on the air canvas, because a trip to `far` would leave frames with none;
    - there are at least 3 perch runs (as above), each on `rocky` or `denver`.
  - `test('reduced motion: the hawk sits still on Rocky Mountains')`: after `start()`, there is ink in the box above `rocky` and `queue.length === 0`.
  - The existing budget test runs with these perches: p95 < 6 ms.
- [ ] **Step 2: Run the life tests.** Expected: FAIL.
- [ ] **Step 3: Implement** in `life.js` as specified. In `hub.js`:
  - `createLife(..., { reduced, perches: () => places?.perches() ?? [] })`;
  - on `#vcPlaces`, listen for `pointerover` and `focusin` and call `life.startle(e.target.closest('.vc-place')?.dataset.id)` when a marker is found.
- [ ] **Step 4: Run the full suite** (expected: ALL PASS). Then, in the pane with the harness, watch it perch on two markers and screenshot it perched. It must sit above the label and never over the name.

### Task 6: The faded map texture below

**Files:**
- Create: `src/hub/under.js`
- Modify:
  - `index.html`: `<canvas class="vc-under" aria-hidden="true"></canvas>` as the first child of `section.vc-doors`, and `<canvas class="band__art vc-band__art" aria-hidden="true"></canvas>` as the first child of `footer.vc-band`;
  - `src/styles/hub.css`;
  - `src/hub/map.js` (`crop` options);
  - `src/hub.js`.
- Test: `tests/hub/under.test.js` (new; add `'under'` to `FILES`), plus a `crop` options test in `map.test.js`.

**Interfaces:**
- `map.crop(lat, lon, w, h, kmAcross, { theme, glyphsOnly = false } = {})`:
  - `theme` overrides the palette (`PAL_LIST[paletteIndex(look.season, theme)]`);
  - `glyphsOnly` skips the paper fill and the background tints (transparent background).
- `initUnder(doorsCanvas: HTMLCanvasElement, bandCanvas: HTMLCanvasElement|null, map) → { repaint(): void, ready(): Promise<void> }`.

**Values:**
- **The strip:**
  - `TOP = { lat: 39.75, lon: -106.2 }`;
  - `pxPerKm = Math.max(5.8, totalH / ((TOP.lat - REGION.lat0 - 0.1) * KM_LAT))`, where `totalH` is the strip height from the top of the doors section to the bottom of the footer;
  - each canvas crops the part of that strip at its own offset from the doors top.
- **Sizes** come from a ResizeObserver; the doors-to-band offset is read on resize only.
- **Painting:** bands about 120 px tall, one `crop` per idle slice (≤ 10 ms target), drawn into the canvas. A new `repaint` abandons the old one.
- **Doors canvas:**
  - the current theme, `glyphsOnly`;
  - CSS: absolute, `inset: 0`, `z-index: 0`, `opacity: .16` by day and `.22` at night, `pointer-events: none`;
  - the doors content gets `position: relative; z-index: 1`.
- **Band canvas:** `theme: 'night'` (the band is always dark), `glyphsOnly`, CSS `opacity: .5`. It sits under the shared `band__art` mask.
- **Contrast:** opacities are tuned down if a contrast check falls below 4.5:1, and each change is recorded as a ruling.

- [ ] **Step 1: Write the failing tests:**
  - `under.test.js`:
    - `test('the texture paints glyphs on a transparent canvas')`: there are some opaque pixels and some transparent ones.
    - `test('a repaint never stalls the page over 50 ms')`: same ticker as Task 2.
    - `test('a tall phone page never runs off the elevation data')`: with `totalH = 3000` and `W = 375`, the computed bottom latitude is `>= REGION.lat0`. Export `stripScale(W, totalH) → { pxPerKm, bottomLat }` from `under.js`; it is the module's own geometry, not a test hook.
  - `map.test.js`: `test('crop can paint glyphs only, in another theme')`: the corner pixel of `crop(..., { glyphsOnly: true })` is transparent; with `theme: 'night'` the glyph colours differ from day.
- [ ] **Step 2: Run the under and map tests.** Expected: FAIL.
- [ ] **Step 3: Implement** `under.js`, the `crop` options, the markup and CSS. In `hub.js`:
  - `const under = initUnder(...)`;
  - call `under.repaint()` in `relook` and `terrainReady`.
- [ ] **Step 4: Run the full suite** (expected: ALL PASS). Then screenshot the doors and footer in the pane in day/winter and night/summer.

### Task 7: Check everything and hand over

**Files:**
- Modify: the hand-over note `visitcolorado-hub.md` in the shared notes folder.
- Test: none new.

- [ ] **Step 1: Contrast check.** Re-run the contrast script (scratchpad copy) over the hero at 1280 and 375, in day and night. Add an in-page check of the doors title, kicker and footer texts over the texture pixels. Expected: everything ≥ 4.5:1.
- [ ] **Step 2: Performance in the pane, with the harness:**
  - frame p95 < 6 ms over 20 s;
  - a season change, measured with a long-task observer, has no task over 50 ms;
  - the new look appears in under 1 s.
- [ ] **Step 3: Phone check at 375×812:**
  - no sideways scroll;
  - markers on screen;
  - the hawk perches on a phone-width label.
- [ ] **Step 4: Navigation.** Run the crossfade route check (`vt-hub.ps1` in the scratchpad). Expected: no console errors.
- [ ] **Step 5: Update the hand-over note** with the new copy, the finer map, the slicing API, the perch cycle, the texture, and the measurements.
- [ ] **Step 6: Full suite.** Expected: ALL PASS.
