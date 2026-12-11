# Hub: a far more detailed map, a perching hawk, a map texture below, and "all wonder, one state"

Date: 2026-12-10 · Builds on: `2026-12-10-visitcolorado-hub-design.md`

## Intent

You asked for four changes to the VisitCOLORADO hub:
- the map behind "VisitCOLORADO" should be "wayy detailed and higher resolution";
- the hawk should sit on the site markers;
- the same map should fill the rest of the page below as a texture;
- "five sites, one state" becomes **"all wonder, one state"**, because more sites are coming.

## Decided by you

- **Detail:** finer characters (approach 1 below), keeping the 8-bit ASCII style.
- **Perch:** the hawk perches on the five map markers (the dot plus name label of each site).
- **Below:** a faded texture of real Colorado terrain, in the same characters, behind everything under the map.
- **Tagline:** "all wonder, one state", in your words. No copy should count the sites any more.

## Approaches for the detail (you picked 1)

1. **Finer characters (picked).** The same ASCII renderer with characters about half the size, about 4× as many, plus stronger shading and more streams. It keeps the style.
2. **Relief image plus characters.** A smooth shaded relief picture underneath, with sparse characters on top. This gives the most detail, but it reads as a shaded map with text over it rather than 8-bit ASCII.
3. **Pure 8-bit pixels.** Dithered blocks, with characters only for labels. Crisp, but it drops the characters.

## Goals, non-goals, anti-goals

**Goals:**
- About 4× the cells on the map.
- Relief that reads at a glance: ridges, valleys, peaks and rivers.
- The hawk perching on the markers.
- The texture below the map.
- The new copy.

**Non-goals:**
- **No new downloads.** The elevation already loaded is about 1 km per sample, finer than the new cells (about 1.6 km per column at 1280 px).
- **No new labels** on the map.
- **No system for adding sites.** Adding one stays as it is: one entry in `geo.js` `PLACES` and one door card. The doors grid already wraps.

**Anti-goals:**
- **The map turning into grey noise.** That was why 7 px characters were rejected before, so shading has to carry the shapes.
- **Freezing when switching theme or season.** 4× the cells would block for a few hundred ms if painted in one go.
- **Text over the map or the texture dropping below 4.5:1 contrast.**
- **The hawk covering a marker's name.**

## Design

### 1. The finer map (`src/hub/map.js`)

**Characters:**
- 5 px on screens at least 640 px wide (was 9 px), 4.5 px on phones (was 7 px).
- Cells are about 3 × 7 px, so 1280 × 800 has about 49k cells (was about 16k).
- The cell cap rises from 40k to 120k; 1920 × 1080 has about 99k cells.

**Shading:**
- Stronger contrast between lit and shaded slopes.
- Tuned by eye in the pane, in day and night and all four seasons.

**Streams:** a lower flow threshold, so smaller rivers show now that cells are thin enough.

**Painting in slices:**
- The base map is rebuilt in bands of rows, during idle time, into a second canvas.
- It is swapped in when complete; the old map stays on screen until then.
- No single task runs longer than 50 ms, and the new look appears within 1 s.
- The animation layer (river glints, cars, night lights) is refreshed at the swap.

**Animation:**
- Cars, snow, leaves and ripples keep their current size on screen; their characters are drawn scaled up.
- The hawk keeps its size. It is no longer tied to the cell height.

**Door maps:** use the same finer characters.

### 2. The hawk perches on the markers (`src/hub/life.js`, `src/hub/places.js`)

**The cycle:**
1. It flies its usual path.
2. Every 20–30 s it picks a marker, never the same one twice in a row.
3. It glides to the marker in about 3 s.
4. It lands on top of the marker's name label, feet on the label's top edge, so it never covers the name.
5. It sits for 5–8 s, with an occasional head turn.
6. It takes off with a few wing beats and rejoins its path.

**Perched sprite:** new original pixel art of a sitting hawk, in the same ink colour.

**Perch points:**
- `places.js` works them out on layout, from each label's top edge.
- They are recomputed on resize only, never every frame.

**Interactions:**
- Hovering over or focusing the marker it sits on makes it take off.
- A double-click dive still works and interrupts a perch.

**Reduced motion:** the hawk sits still on the Rocky Mountains marker.

### 3. The texture below (`src/hub/under.js`, new)

**Where:**
- One canvas behind the doors section and the footer.
- It shows a crop of the real central Colorado mountains in the same characters, sized to fill that area.

**Look:**
- Faded far back, at about 12–20 % strength, tuned so every text passes 4.5:1.
- Door cards and the footer band keep their own backgrounds.
- It follows day/night and the season. It has no animation.

**Painting:** in idle slices, like the door maps, and repainted on resize and look change.

### 4. Copy (`index.html`, `src/hub/radio.js`)

**The tagline** "all wonder, one state" goes in:

| Place | New text |
|---|---|
| Tagline | "all wonder, / one state" |
| Doors kicker and menu kicker | "/ all wonder, one state" |
| Footer title | "All wonder, one state ↑" |
| Page title | "VisitCOLORADO — All wonder, one state" |

**Wording that no longer counts the sites:**

| Place | Was | Becomes |
|---|---|---|
| Skip link | "Skip to the five sites" | "Skip to the sites" |
| Site nav label | "The five sites" | "The sites" |
| Menu link | "All five, side by side" | "All the sites, side by side" |
| Radio subtitle | "live from five places" | "live from across the state" (my call) |
| Meta description | "an independent hub for five Colorado sites" | "an independent hub for Colorado sites" |

## Constraints, unchanged from the hub

- No downloads and no commits.
- Shared files take additive edits only.
- `rm-theme`, `rm-season`, `rm-unit` and `rm-mix` are never written.
- Text contrast is at least 4.5:1.
- Reduced motion is respected.
- Animation frames take under 6 ms at p95.

## Testing

**Map:**
- Cell sizes and the new cap.
- A rebuild never takes a slice over 50 ms, and swaps within 1 s.
- The old map stays visible until the swap.
- `setLook` returns quickly.

**Hawk:**
- It reaches a perch point and sits on a label's top edge.
- It takes off when its marker is hovered.
- It sits still under reduced motion.
- The frame budget still holds.

**Texture:** it paints, repaints on a look change, and never blocks for more than 50 ms.

**Copy:** the new tagline is in all four places, and no visible text says "five".

**By hand:**
- Re-run the contrast script.
- Check in the pane at 1280 and 375 px, in day and night, through the seasons.

## Left to the builder

- The exact shading constants and the stream threshold.
- Perch timing within the ranges above.
- The texture's crop and strength.
- The sitting-hawk pixel art.
