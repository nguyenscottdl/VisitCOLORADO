# Copper 9: the mountain valley (design)

## Why
The user judged the surface "a plain white planet, with no real snow, no grass, no trees and low poly random buildings" and "too Roblox". They want a dramatic, mountainous winter wilderness in the style of **The Long Dark** (chosen over Firewatch on 2026-12-17): painterly but close to real, with textured rock, believable deep snow, forests and believable buildings.

## Goals
- A valley between high ridges, with peaks 800–1,500 m above the floor, carved by erosion: gullies, cliffs, scree. No random bumps.
- Snow that reads as real: rock only on steep faces, drifts, sparkle in sun, a trail behind you, ground blizzards.
- The Long Dark light: a low sun, warm light and blue shadows, distant ridges fading in layers into coloured haze, mood set by the existing weather.
- A conifer forest on the slopes, dead trunks and stumps, dry grass through the snow near you.
- The mouse is held while you look (done 2026-12-17).
- Desktop frame p95 under 16.7 ms.

## Non-goals
- Phones: out of scope for this push. They keep working, with no new detail.
- Unity now. The baked land exports a 16-bit RAW heightmap that Unity's terrain imports, so moving later stays possible.
- Multiplayer and gameplay.

## Anti-goals (failure even if it works)
- Boxy or low-poly shapes, flat plains, primitive "Roblox" buildings.
- Copying Murder Drones or The Long Dark assets, maps or images. Everything is original or CC0.

## Constraints
- Download nothing without asking first: name, source and size.
- No subagents unless asked. No commits or deploys.
- Node runs only in Docker (`node:22-alpine`).
- TDD with mutation checks.
- Reduced motion stops all motion.
- Contrast ≥ 4.5:1 on any HUD text.

## Approaches considered

| | Approach | Trade-offs | Picked |
|---|---|---|---|
| A | **Baked land in three.js**: a Node script simulates erosion once and writes a heightmap; the browser draws it with LOD | The script fixes the land, so iteration means re-baking. Fast in the browser. Exports to Unity. | ✔ |
| B | Unity now | Not installed (~10 GB download); would need a WebGL build inside the CRT terminal. A big platform change. | ✘ |
| C | Real elevation data (e.g. a Colorado range) | Needs a download and licence check. Not the fictional Copper 9. | ✘ |

## What gets built

**Phase 1: land and light.** Phases 2 and 3 get their own plans.

### Land
- **The bake.** `tools/bake-land.mjs`, a dependency-free Node script, writes `Assets/World/land/`:
  - `height.png`: 16-bit, 1025², covering 4,096 m (4 m per sample);
  - `mask.png`: 8-bit RGBA: flow/gullies, sky visibility (AO), forest density, sun visibility;
  - `land.json`: size, height range, sun direction, sample check points;
  - `deliver/unity/copper9-height.r16`: the Unity RAW and a note.
- **The shape.**
  - A north–south valley holds today's landing spot (0, 0) and the five places, on a floor within a few metres of 0 m.
  - Ridges either side, peaks behind the gate.
  - Ridged noise first, then hydraulic (droplet) and thermal erosion, then flattened pads for the places and a gentle valley floor.
- **The browser.** `src/world/land.js` decodes the PNG itself, since canvas drops 16-bit, and answers `height(x, z)` exactly as the mesh draws it.
- **The mesh.** `src/world/terrain.js` draws chunked LOD meshes with skirts. Per-pixel normals come from a normal texture computed at load. The material blends snow and rock by slope and mask, with triplanar rock on cliffs, AO and baked mountain shadow.
- **What goes.** The random blocks and rubble, the flat crater-rim strip and the 75 m cloud ceiling. The places stay.
- **Walking.** The walker follows `land.height`. Slopes steeper than about 38° stop you, and so does the map edge, kept well inside the ridges.

### Light
- A fixed low sun (about 20° up), warm, with a shadow map around the player.
- Hemisphere and sky light in blue.
- Two-part fog: thick valley fog that thins with height, plus a thin aerial haze over kilometres, tinted warm toward the sun and blue away from it.
- Weather still drives everything: a whiteout swallows the peaks.

### Phase 2: forest
- Our own conifer generator (no download): trunk, whorls of branch cards, a needle texture painted on canvas, and snow on upward faces.
- Several variants, instanced, with impostor billboards far away. Placed by the mask's forest density and kept off cliffs, pads and the valley path.
- Dead trunks and stumps from Poly Haven, after asking.
- Dry grass tufts near the player that sway with the wind.

### Phase 3: the town
The five places become a small abandoned company town along a road, built from a proper kit: log and plank walls, framed windows, deep snow-loaded roofs, chimneys, porches, power lines and dark interiors.

## Left to the builder
- Noise constants, erosion counts and the exact LOD distances, as long as the tests' bars hold and screenshots read as The Long Dark.
- Texture choices from the existing pack until new downloads are approved.

## Revision, 2026-12-17 evening: after the first live look

The user's notes on the first forest-and-grass screenshots, and the calls made from them.

- **No flat floor.** "There should be no flat plateaus… all should be mountainous." The broad valley floor goes. The whole map is ridges, spurs, gullies and steep flanks. The only level ground is a **frozen lake beside the camp** and its shore.
  - The places stand on small terraces cut into slopes: level out to 1.15 r, then blended into the slope.
  - Logging roads, about 6 m wide and no steeper than about 12°, wind along the slopes from the landing to each place and the lake. They keep every place reachable on foot without being plateaus.
  - Our call: the lake sits west of the camp, about 120 m across, ice with blown snow on it.
- **Snow with depth that gives way.** "The snow should have thickness and move like simulation snow; the footsteps look artificial."
  - Near the player, a fine snow layer sits on the ground with real depth (about 0.3–0.5 m off the roads, less on wind-scoured ground).
  - Walking ploughs a trench down through it, with snow pushed up at the sides. Powder puffs where the boots land.
  - Trenches soften and fill back in under falling and blowing snow.
  - The eye sinks with the depth. This replaces the decal prints.
- **Variety.** "The grass is one simple model repeated, the trees the same."
  - Grass: several tuft models (short tufts, tall stalks with seed heads, sedge, bare twigs), chosen per tuft, with per-tuft lean, size and tint.
  - Trees: several variants of each kind (crown shape, tier count, broken or forked tops, lean, snow load), plus saplings and small firs, with per-tree squash and lean.
- **Buildings.** "I hate the default building you chose." The castle-door and brick kit pieces go. Phase 3 is brought forward as designed: our own generator for an abandoned company town of log and plank cabins, sheds and a chapel, with framed windows, deep snow-loaded roofs, porches, chimneys, power lines and dark interiors.
- **Speed.** The landing view already took 31 ms a frame without trees; the 16.7 ms p95 bar at 1024×768 holds for all of the above.
