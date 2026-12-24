# Mountain valley, phase 1 (land and light): implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the flat white plain and box town with an eroded mountain valley, lit like The Long Dark.

**Architecture:**
- A Node bake script writes a 16-bit heightmap and masks once.
- `land.js` decodes them and answers heights.
- `terrain.js` draws chunked LOD meshes with a snow/rock shader.
- `town.js` swaps its ground, rim, ceiling and blocks for the terrain.
- The walker follows `land.height`.

**Tech:** three 0.187 (CDN importmap), browser test hub (`tests/hub`, headless Edge), Node 22 in Docker for the bake only.

**Spec:** `docs/superpowers/specs/2026-12-17-mountains-design.md`

## Global constraints
- Map 4,096 m square, 1,025² samples. Valley floor at (0, 0) within ±2 m of 0. Peaks at least 800 m over the floor.
- Places keep their `SITES` positions on flat pads (height spread < 0.5 m inside 0.75 r).
- Walk slope limit 38°. The map edge sits inside the ridges.
- Desktop frame p95 < 16.7 ms at 1024×768.
- No new downloads without asking. No commits.
- One-line code comments.
- Reduced motion: still frames.

## Review focus
1. The land fails to load (offline, 404) → the descent still lands, on the old flat snow, and says nothing broke.
2. Standing exactly on a chunk or LOD border → no cracks or holes in the ground, from eye height.
3. Walking into a cliff, then sliding along it → no climbing or jitter, as with walls.
4. Prints and blowing snow on a slope → sit on the snow, not floating or buried.
5. Whiteout → peaks vanish; calm → peaks stand clear, hazier with distance.

---

### Task 1: the bake
**Files:** Create `tools/bake-land.mjs` and `Assets/World/land/{height.png,mask.png,land.json}`, `deliver/unity/copper9-height.r16` + `README.txt`. Test: `tests/hub/world-land.test.js` (new, added to FILES).
- [ ] Write failing tests:
  - `land: the file decodes to the bake's own check points`: decode `height.png`; every `land.json.checks [x, z, h]` within 0.02 m.
  - `land: a valley floor where you land, ridges round it`:
    - |h(0, 0)| < 2;
    - max − h(0, 0) ≥ 800;
    - mean of the outer 400 m band ≥ h(0, 0) + 300.
  - `land: flat pads under the five places`: the spread inside 0.75 r is < 0.5 m.
  - `land: eroded, not noise`:
    - ≥ 1 % of samples steeper than 45°;
    - the mask's flow channel has connected gullies: ≥ 0.5 % of samples over 200, and those have lower heights than their 8 m neighbours on average.
- [ ] Run them: FAIL (404).
- [ ] Write the bake:
  - Stages: seeded ridged fBm, the valley shaping, ~400k droplets of hydraulic erosion, thermal talus passes, the pads, the masks, the PNG writer (zlib from Node), the RAW writer.
  - Run: `MSYS_NO_PATHCONV=1 docker run --rm --pull=never -v "<repo>:/w" -w /w node:22-alpine node tools/bake-land.mjs`.
  - Twice, to show the same bytes.
- [ ] Tests pass.

### Task 2: `land.js`
**Interfaces:** produces:
- `decodePng16(bytes) → { w, h, data: Uint16Array }`;
- `loadLand(base = 'Assets/World/land/') → Promise<Land>`;
- `Land = { size, res, min, max, sun: [x, y, z], height(x, z), normal(x, z) → [nx, ny, nz], slope(x, z), mask(x, z) → [r, g, b, a] 0..1, heights: Float32Array, maskImage: ImageData }`.

Steps:
- [ ] Failing tests in `world-land.test.js`:
  - `height` is bilinear between samples and equals the check points;
  - `slope` of a cliff sample > 0.8 rad;
  - outside the map, the height clamps to the edge.
- [ ] Implement, then make the tests pass.

### Task 3: `terrain.js`
**Interfaces:**
- Consumes `Land`.
- Produces `createTerrain(THREE, land, { fogged, kitSet }) → { group, update(pos), setLook(weather), upgrade(k), stats: { chunks, tris }, heightTexture, dispose() }`.

Tests in `world-terrain.test.js` (new):
- [ ] **No cracks:** a ray straight down at 200 random points within 300 m hits the ground within 0.05 m of `land.height`. Points include chunk borders.
- [ ] **LOD:** chunks within 300 m draw at the finest spacing. The total stays under 900k triangles from the landing spot.
- [ ] **Cliffs:** from (0, 1.1, 0) looking at a known cliff, cliff pixels are greyer and darker than snow pixels; the mean saturation and luma differ.
- [ ] Implement:
  - chunks of 256 m, LOD spacings 4/8/16/32 m by distance, with skirts;
  - `MeshStandardMaterial` with onBeforeCompile: world-UV snow, triplanar rock by slope, normal texture, AO and sun visibility from the mask;
  - cache key 'terrain'.

### Task 4: walking on the land
**Interfaces:** `createWalker({ plan, land, x, z, ... })`; `land` is optional, and without it today's `groundHeight`.

- [ ] Failing tests in `world-walk.test.js`:
  - `walk: on the land the eye stands 1.1 m over it`.
  - `walk: a slope over 38° stops you and you slide along it; a gentle slope you climb`.
  - `walk: the land's edge holds you`.
- [ ] Implement: on each move, reject motion whose rise over run exceeds tan 38°. Keep sliding by trying the x and z components alone.

### Task 5: the town on the land
- [ ] **Tests updated to the new world:**
  - `town: the crater rim …` tests become `town: mountains stand round the valley, clear in calm air, gone in a whiteout`;
  - `town: about 60 blocks` becomes `town: no box blocks or rubble; the five places stand`;
  - the ground tests use `land.height`;
  - `world-places` uses the land.
- [ ] **Failing tests:**
  - `createTown(..., { land })` draws the terrain;
  - prints sit within 0.05 m of the land;
  - the blowing snow rides the land (GLSL samples the height texture).
- [ ] **Implement:**
  - `createTown` takes `land`, drops blocks, rubble, rim and ceiling;
  - `planTown` returns no blocks or rubble;
  - the snow particles' `groundAt` reads the height texture.
- [ ] **Singularity:**
  - `loadWorld` also returns `loadLand`; `buildWorld` awaits it and passes `land` to `createTown` and `createWalker`;
  - a failed land load falls back to the flat snow.
  - Test: `descend: the surface is the mountain valley, and lands even if the land fails to load`.

### Task 6: the light
- [ ] **Failing tests:**
  - sunlit snow is warmer (R−B higher) than snow in mountain shadow;
  - a peak 2 km away is lighter and bluer than near rock in calm air;
  - in a whiteout, the same pixels match the sky within 4 %.
- [ ] **Implement:**
  - the sun at `land.sun`, warm, with a 2048 shadow map over 160 m that follows the player;
  - a cool hemisphere light;
  - aerial haze added to `HEIGHT_FOG` (a second, thin, slow-falling term, tinted toward `uSunCol` by the view·sun angle).

### Task 7: live check
- [ ] Full suite green.
- [ ] Live descent in my own tab:
  - screenshots of the landing view, a ridge, a cliff and the whiteout;
  - frame p95 at 1024×768.
- [ ] Send the screenshots.

## Phase 2: the forest and the grass

Spec: the Phase 2 section of `docs/superpowers/specs/2026-12-17-mountains-design.md`. No downloads: the dead trunks and stumps are our own until Poly Haven's are approved.

### Task 8: where the trees stand
**Files:** create `src/world/forest.js`, `tests/hub/world-forest.test.js`.
- `planForest(land, { seed = 3050 })` returns `{ count, data, near(x, z, r) }`:
  - `data` is a Float32Array of 6 per tree: x, y, z, yaw, height in metres, kind (0–2 living, 3 dead);
  - jittered 5 m grid, kept with probability from the mask's forest density (B);
  - none steeper than 35°, none within 1.15 r of a pad or the landing;
  - y is the land under the trunk, sunk 0.3 m;
  - `near(x, z, r)` lists the trunks within r, from a 32 m grid.
- **Failing tests:** the same seed gives the same forest; 10k–80k trees; dense mask cells hold at least 4× the trees of sparse ones; none on steep ground, pads or the landing; each stands on the land; `near` matches a brute-force search.

### Task 9: the trees drawn, and trunks that stop you
**Files:** create `src/world/trees.js`; modify `src/world/forest.js`, `src/world/town.js`, `src/world/walk.js`, `src/terminal/singularity.js` (additive).
- `makeTrees(THREE)`: three living conifers and one dead snag, our own geometry: a tapered trunk and whorls of drooping branch cards with a needle texture painted on canvas; snow on upward faces in the shader.
- `createForest(THREE, land, plan, { fogged })` returns `{ group, update(pos), stats, dispose }`:
  - within 140 m, instanced meshes per kind, rebuilt only when you cross a 32 m cell;
  - beyond, impostor billboards of every tree, rendered once from the meshes, which dither out inside 140 m.
- The town draws the forest on the land.
- `createWalker({ trunks })` takes `near(x, z, r)`, and a trunk pushes you round it.
- **Failing tests:**
  - a stand of trees near you shows dark green crowns with snow on top;
  - near trees are meshes and far ones impostors, within a triangle budget;
  - a whiteout hides the far forest;
  - dispose frees everything;
  - `walk: a tree trunk stops you and you slide round it`.

### Task 10: dry grass through the snow
**Files:** create `src/world/grass.js`; modify `src/world/town.js`.
- `createGrass(THREE, land, { fogged })`: a fixed grid of tufts snapped round the player out to 45 m, placed and lifted onto the land in the vertex shader from the height texture.
  - Thinned by a hash against the density: none on rock or steep ground; more at forest edges and on gentle slopes.
  - Straw colour; the blade tips sway with the wind.
- **Failing tests:**
  - dry tufts show near you on the valley floor;
  - none on a cliff;
  - they sway in the wind and hold still in a dead calm;
  - none indoors.

### Task 11: live check (was Task 7)

## Phase 3: the user's notes after the first live look

Spec: the design's "Revision, 2026-12-17 evening". Test-first, each with mutations; ledger each task.

### Task 12: mountains everywhere, the lake, the roads
**Files:** `tools/bake-land.mjs`, `src/world/land.js`, `src/world/terrain.js`, `Assets/World/land/*`, `tests/hub/world-land.test.js`, `tests/hub/world-walk.test.js`.
- The valley floor, its smoothing and its floor detail go. Hill-scale eroded ridges (relief about 100–250 m) cover the middle; the high range stays outside.
- `LAKE = { x: -185, z: 240, r: 62 }`: level ice at the local low, a near-level shore out to r + 35 m, then blended into the slopes.
- Roads: an A* path on a 16 m grid from the landing to each place and the lake, cost rising with grade, smoothed; the profile is grade-limited to tan 12° with its ends at the pads; 6 m wide, banks blended over 15 m.
- `land.json` gains `lake: { x, z, r, h }` and `roads: [{ to, points: [[x, z, h], …] }]`; `land.js` exposes `lake` and `roads`.
- Forest density is zero on roads (within 8 m), the lake and its shore; the grass field likewise.
- Terrain draws ice on the lake and packed snow on the roads, from a ways texture rasterised at load.
- Tests: no broad flat ground outside the lake, shore and pads (height range within 24 m under 1.5 m on under 1 % of the rest); the lake is level and at least 100 m across within 300 m of the camp; every road runs from the landing pad to its place, never steeper than 12° along or 5° across; a walker following a road reaches each place; the old landing, peak, pad, water and forest tests hold.

### Task 13: variety in trees and grass
**Files:** `src/world/trees.js`, `src/world/forest.js`, `src/world/grass.js`, tests.
- Four variants per conifer kind and two snags, chosen per tree from its hash; saplings; per-tree squash, lean and snow load.
- Grass: four tuft models (short tuft, tall stalks with seed heads, sedge, bare twigs), chosen per tuft.
- Tests: neighbouring trees of a kind differ in silhouette; at least 12 distinct tree geometries; four tuft models in a meadow frame; budgets hold.

### Task 14: deep snow
**Files:** `src/world/snowpack.js` (new), `src/world/town.js`, `src/world/walk.js`, `src/terminal/singularity.js` (additive), tests.
- A 48 m square of fine snow surface round the player (0.25 m grid) displaced by a deformation texture: depth from the snow cover, trenches where the walker went, berms at their sides; trenches soften and refill with snowfall.
- Puffs of powder at each footfall. The eye sinks by the depth under it. The decal prints go.
- Tests: the snow surface stands about 0.3–0.5 m over the ground off the roads; a walked line leaves a trench deeper than 0.2 m with raised sides; refill over a minute of snowfall; the eye sinks; no prints drawn.

### Task 15: the company town
**Files:** `src/world/cabins.js` (new), `src/world/places.js`, tests.
- Our own generator: log and plank cabins, a shed, a chapel, framed windows, snow-loaded roofs, porches, chimneys, power poles and lines, dark interiors; no castle door or brick pieces.
- Tests: each place has its buildings with walls you cannot walk through; roofs carry snow; no kit castle or brick pieces used.

### Task 16: speed and the live check (was Task 11)
- p95 < 16.7 ms at 1024×768 at the landing, in the forest, at the lake and in a place; the full suite; screenshots; report.
