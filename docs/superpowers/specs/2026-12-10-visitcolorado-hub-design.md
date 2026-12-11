# VisitCOLORADO hub: design

Date: 2026-12-10
Status: waiting for approval
Builder: the next session to touch this repo, after the plan (superpowers:writing-plans).

## Intent
The user wants a **big main hub** for the five existing sites, under the name the repo now carries: **VisitCOLORADO**.
- It becomes the first page at the site root.
- Every other site is one click away from it.

**The look** follows a reference the user shared: the "murk" pond page.
- One full-screen living scene seen from above.
- A huge wordmark, with life moving under and over it.
- A small frosted-glass player, a slim top menu, an italic tagline.
- A few hidden things to play with, with a hint line saying how.

The user asked to **keep the 8-bit ASCII art style** used by every site so far. "Very modern" applies to the layout, type, glass and motion, not to dropping the characters.

## Goals
- **The hero:** a full-screen scene of **Colorado seen from above**, drawn in monospaced characters in the shared palettes. Mountains, plains, rivers, highways and Denver are recognisable.
- **The five places** sit where they really are on that map. Each is a way into its site: hover or focus lights it, and a click zooms into it and opens the site.
- **The wordmark:** "VisitCOLORADO", huge, with cloud shadows passing under it and a hawk gliding over it.
- **"Colorado radio":** a glass widget. It plays the site's music through the mixer and shows live weather cycling through the five places.
- **Below the scene:** five big "doors", one per site, each saying honestly what that site is.
- **Shared settings with the other sites:** day/night (`rm-theme`), season (`rm-season`), units (`rm-unit`), sound and mixer (`rm-mix`). Changing one here carries into every site, and the other way round.
- **Fast:** the user has just complained about slowdowns, so the hub must not stutter (see Performance).

## Non-goals
- No trip planning, booking, accounts or search.
- No new Colorado content beyond a short, true line per site, the place names and live weather.
- No redesign of the five sites. They only get link changes (see Moving the home page).

## Anti-goals
These would make it a failure even if it worked:
- **A copy of the reference:** no koi, no lily pads, no copied layout. Take the feel, make it Colorado.
- **A slow or janky page:** for example, running the five sites' own animations at once.
- **Looking like the official state tourism site** (colorado.com). The footer says "An independent project, not the official Colorado tourism site." The page uses no state logos or slogans.
- **Downloads:** downloaded fonts, new paid or keyed data sources, or files downloaded into the repo.

## Constraints (from the project and the user)
- **Fonts:** system fonts only, plus the JetBrains Mono already in `Assets/Fonts`.
- **Data sources already in use only:**
  - Terrarium elevation tiles: `s3.amazonaws.com/elevation-tiles-prod`, used by `src/walk/geo.js` and route3d.
  - Open-Meteo: weather with no key, used by `src/denver/weather.js` and `src/aspen/town.js`.
  - Both are fetched at runtime. Nothing is saved into the repo.
- **Shared files are edited additively only:** `src/modules/*`, `src/ascii/*`, `src/walk/*`, `src/three/*`, `tokens.css`, `base.css`, `sections.css`. The hub reuses them by import.
- **Sounds:** any new sound goes through `initSound({ ambience })` or the mixer. The radio's music uses the existing `music` mixer channel.
- **The user's settings stay as they are:** never overwrite the localStorage keys they have set.
- **No commits or deploys** unless the user asks.
- **Accessibility:**
  - every control works from the keyboard;
  - text contrast is at least 4.5:1;
  - reduced motion gives a still scene;
  - no sideways scroll at 375 px.

## Approaches
The user picked 1.

1. **Colorado from above (chosen).**
   - A top-down ASCII map of the region, with the five places where they really are.
   - The scene is also the navigation.
   - Trade-off: it needs a new top-down renderer, so it's the most work.
2. **An alpine lake from above.**
   - Trout and floating aspen leaves.
   - Rejected: too close to the reference, and the scene leads nowhere, so the sites would only be in the menu.
3. **A montage of the five sites' own art behind the wordmark.**
   - The cheapest to build.
   - Rejected: five renderers at once bring the slowdowns back, and it reads as a slideshow, not one place.

## The page

### Layout, top to bottom (desktop)
```
┌──────────────────────────────────────────────────────────────────────┐
│ ◈ VisitCOLORADO   • home  rockies  denver  springs  pikes  aspen  ♪ ☾ ❄ ≡│  slim nav
│                                                                      │
│  ^^ ^^^ ~~ ⁂Rocky Mountains   :::::                                  │
│ ^^^^ ^^ ~~~~     ^^^^           ▒▒▒ ⁂Denver ▒▒▒   . . . plains . .  │
│ ┌──────────────┐                                                     │
│ │ Colorado radio│    V i s i t C O L O R A D O     ← huge wordmark   │
│ │ ● LIVE Denver │         (hawk glides over, cloud shadows under)    │
│ │ 41°F clear    │                                                    │
│ │ ⏮  ▶  ⏭      │  ^^^ ⁂Aspen ^^      ⁂Pikes Peak ▲  ⁂Colorado Springs│
│ └──────────────┘                                                     │
│  five sites,                                                         │
│  one state     ← italic tagline                                      │
│  Double-click: send the hawk · Click a river: ripple · ↓ the doors   │  hint line
├──────────────────────────────────────────────────────────────────────┤
│ VC—01 Rocky Mountains   VC—02 Denver   VC—03 Colorado Springs …      │  five doors
│ [map crop] field guide  [map crop] …                                 │
├──────────────────────────────────────────────────────────────────────┤
│ footer band: links, clock, "independent project" note                │
└──────────────────────────────────────────────────────────────────────┘
```
On a phone (375 px):
- the nav becomes the brand plus sound, theme and menu;
- the radio becomes a slim bar above the hint line;
- the wordmark breaks onto two lines ("Visit" / "COLORADO");
- the map is cropped so all five places stay in view.

### The map: what's drawn
- **Area:** about lat 38.2 to 40.8 and lon −108.2 to −103.6, the Front Range and central mountains.
  - The view fits the screen ("cover"), but always keeps the five places inside a safe margin. On narrow screens it crops the edges instead of shrinking the places off screen.
  - Projection: equirectangular with a cos(latitude) correction, as in `makeFrame` in `src/walk/geo.js`.
- **Cells:** JetBrains Mono, about 7 px on desktop and 6 px on a phone, at most about 40,000 cells. Cell size is measured the way `PhotoAscii.layout` does it.
- **Terrain:** Terrarium tiles at zoom 8 for the area (about 12 tiles), decoded as in `geo.js`.
  - Slope and hillshade, with light from the north-west, set the glyph density and shade.
  - Elevation bands set the palette bucket, using `C`/`B` and `PAL_LIST`/`paletteIndex` from `src/ascii/palettes.js`:
    - **plains:** MEADOW / LIME;
    - **foothills:** FOREST;
    - **2,400–3,400 m:** FOREST_DK, with ASPEN gold in autumn;
    - **above the tree line:** ROCK;
    - **snow:** SNOW above a line that depends on the season, lowest in winter and highest in summer.
- **Rivers** come from the elevation itself: flow accumulation over the map grid (D8). Cells above a threshold are drawn as WATER, so the real drainage shows up (South Platte, Arkansas, Colorado, Roaring Fork) without hand-drawn lines.
- **Highways** are polylines through real towns:
  - **I-25:** Fort Collins 40.585,−105.084 → Denver 39.739,−104.990 → Castle Rock 39.372,−104.856 → Colorado Springs 38.834,−104.821 → Pueblo 38.254,−104.609.
  - **I-70:** Denver → Golden 39.756,−105.221 → Idaho Springs 39.743,−105.513 → Silverthorne 39.630,−106.072 → Vail 39.640,−106.374 → Glenwood Springs 39.550,−107.325.
  - They are drawn in EDGE ink.
- **Denver:** a small street grid of block cells around 39.74,−104.99. At night its windows are lit in ASPEN.
- **The five places, true positions:**

| Site | Point | Lat, lon |
|---|---|---|
| Rocky Mountains | Rocky Mountain National Park, Longs Peak | 40.255, −105.615 |
| Denver | City and County Building | 39.739, −104.990 |
| Colorado Springs | downtown | 38.834, −104.821 |
| Pikes Peak | summit | 38.841, −105.044 |
| Aspen | town | 39.191, −106.818 |

  Pikes Peak and Colorado Springs are only about 20 km apart. Their labels must not overlap: offset them, the Pikes label up and to the left and the Springs label down and to the right.
- **If the tiles fail** (offline, or blocked): a generated relief, with ridges along the real range and the same places, rivers and highways. The page never shows a blank hero.

### The map: what moves
- **Cloud shadows:** soft dark patches drifting west to east. They pass *under* the wordmark.
- **A hawk:** a small glyph bird on slow circling arcs, with its shadow offset on the ground. It passes *over* the wordmark, as the koi does in the reference.
- **Cars:** a few dots running along I-25 and I-70.
- **River shimmer:** a few water cells change glyph on each tick.
- **Night:** stars over the plains and lit windows in Denver.
- **The season:** carried by the palette and the snow line, plus a light fall of snow in winter and drifting leaves in autumn.

Layer order, bottom to top:
1. the base map;
2. rivers, cars and the Denver lights;
3. cloud shadows;
4. the wordmark (DOM text);
5. the hawk;
6. the glass widgets and the nav.

### Interactions
- **The place markers** are real links, positioned over the canvas, in tab order.
  - Hover or focus: the place lights up (a ring of WAKE cells) and a small glass label appears, with the site's name, one true line and its live temperature.
  - Click or Enter: **zoom into the place**. The map cells scale up about that point, staying crisp and square (`image-rendering: pixelated`, as in the main page's mountain zoom). The page fades to the paper colour, then opens the site. This takes about 0.9 s.
  - The cross-document View Transition (`@view-transition { navigation: auto; }`) smooths the hand-over where the browser supports it.
- **Hidden toys**, announced by the hint line:
  - **Double-click:** the hawk dives towards that spot and circles it.
  - **Click on water:** a ripple ring.
- **Scrolling** past the hero dims the map behind the doors, the way the other sites dim their art behind content.

### Colorado radio (glass widget)
- **Play, pause and skip** the tracks in `Assets/Music/playlist.json`. Audio goes through the mixer's `music` channel, and the sound button and mixer behave as on the other sites.
- **"● LIVE" weather:** one Open-Meteo call for the five points (current temperature and weather code), with a 15-minute sessionStorage cache (`vc-wx-v1`).
  - It cycles every 5 s: "Denver · 41°F · Clear".
  - It uses `describe` and `temp` from `src/modules/weather.js` and follows °F/°C.
  - Offline, it shows "Weather offline" and the player still works.
- **Style:** frosted glass, a backdrop blur over the map, the site's mono for labels and a heavier face for the title.

### The five doors (below the hero)
Big tiles in a two-and-three grid on desktop, one column on a phone. Each tile has:
- **a code and name:** VC—01 … VC—05;
- **an honest line on what the site is:**
  - **Rocky Mountains:** "Field guide: live conditions, trail news, routes and a walk-through in 3D."
  - **Denver:** "The Mile High City in blocks: places, weather and air, traffic, news."
  - **Colorado Springs:** "A South Park episode picker and watch tracker."
  - **Pikes Peak:** "Racing on America's Mountain since 1916, and a drive up the highway."
  - **Aspen:** "An opera house for records: a vinyl library and the Maroon Bells."
  - The wording is the builder's, but it must stay true to what each site does.
- **a mini map:** the hub's own map, zoomed onto that place and drawn from the same base data. No extra renderers run.
- **an arrow,** and the whole tile is the link.

Each tile hovers with a small lift and a hard offset shadow, matching the blocky style of Denver and Pikes Peak.

### Nav, menu and footer
- **Nav:**
  - the brand "VisitCOLORADO" with a small mark (a peak glyph), linking to the top;
  - the five site links, the active one marked with a dot as in the reference;
  - the sound, mixer, theme and season buttons, using the shared `initNav`, `initTheme`, `initSeason` and `initSound`;
  - a menu button.
- **The menu dialog** follows the other sites' pattern, with items VC—00 to VC—05 and the clock.
- **The footer band:**
  - links to all five sites and the clock;
  - the "independent project" note;
  - the credit lines: "Elevation: Mapzen Terrain Tiles on AWS" and "Weather: Open-Meteo".

### Type
- **The wordmark:** "Visit" in a system italic serif (Georgia / 'Iowan Old Style' / 'Palatino Linotype' stack), and "COLORADO" in a heavy system sans (the Pikes display stack: 'Arial Black', 'Segoe UI Black'). Both are large, light-coloured and tracked tight, with a slight shadow so they read over the map.
- **The tagline** is in the italic serif, and **labels** are in JetBrains Mono.
- No font downloads.

## Moving the home page
- **`index.html` → `RockyMountains.html`**, with `git mv` so the history follows. It stays in the same folder, so every relative path inside it still works.
  - Its own menu gains an item "VC—00 VisitCOLORADO → `./`".
  - Its `#route=` hash links keep working at the new address.
- **The new `index.html`** is the hub.
- **Links in the other four sites, plus one JS file.** Today they use `href="./"` for "Rocky Mountains".
  - **Labelled as Rocky Mountains:** change to `RockyMountains.html`. Denver's `data-zoom="in"` links keep their forest zoom, now ending at `RockyMountains.html`.
  - **"Home" links** (the band's "Rocky Mountains home" pill and the nav CTA): point to `./`, the hub, with a label such as "← VisitCOLORADO". Each site keeps one clear link to Rocky Mountains in its menu.
  - **`src/aspen/town.js`:** `./#route=…` becomes `RockyMountains.html#route=…`.
  - The files: Aspen.html, ColoradoSprings.html, Denver.html, PikesPeak.html and `src/aspen/town.js`.
- **`vite.config.js`:**
  - `main: index.html` stays (now the hub);
  - add `rocky: RockyMountains.html`;
  - `cleanUrls` on Vercel serves `/RockyMountains`.
- **`to-city.js` / `to-city.css`:** only their comments mention index.html. Update the comments, nothing else.

## Performance budget
- **Terrain processing** (decode, hillshade, buckets, flow accumulation) runs once per load, in chunks of 8 ms or less, in idle time or a worker. Until it's ready, the fallback relief shows. Results are kept in memory for the session.
- **The base map** is painted once per (theme, season, size) into an offscreen canvas. Each frame copies it and redraws only the moving layers: hawk, clouds, cars, shimmer, lights. A frame draws no more than about 1,500 glyphs.
- **The scene runs at 30 fps at most**, with device pixel ratio capped at 2. It pauses when the tab is hidden or when the hero is scrolled out of view. The door mini maps are still images cut from the base map.
- **Targets:**
  - in the hidden-pane harness, the frame callback's p95 is under 6 ms and its worst under 30 ms;
  - no long task over 100 ms after the first paint;
  - no layout reads in the frame loop.
- **Reduced motion:** one still frame with no hawk, clouds or cars, and the zoom is skipped (the link opens the site straight away).

## Files
**New:**
- `index.html`: the hub.
- `src/hub.js`: the entry. It starts the shared theme, season, sound, nav, cursor, reveal, clock and units modules, then the hub's own modules.
- `src/hub/`:
  - `terrain.js`: tiles → elevation grid → buckets and rivers, plus the fallback.
  - `map.js`: projection, the base painter and the mini-map crops.
  - `life.js`: hawk, clouds, cars, shimmer and lights, plus the frame loop.
  - `places.js`: the markers, labels and the zoom into a place.
  - `radio.js`: the player and the weather ticker.
  - `doors.js`.
- `src/styles/hub.css`, which uses the token variables.

**Moved:** `index.html` → `RockyMountains.html`.

**Edited:**
- Aspen.html, ColoradoSprings.html, Denver.html and PikesPeak.html: links only;
- `src/aspen/town.js`: one link;
- `vite.config.js`: one input;
- `to-city.js` and `to-city.css`: comments only.

## Testing
In the browser pane at localhost:5174, using the hidden-pane harness where needed:
- desktop at 1280 and a phone at 375×812;
- day and night, and all four seasons, which shows the snow line moving;
- each marker and each door opens the right site, and Back returns to the hub;
- the zoom runs, and reduced motion skips it;
- Rocky Mountains loads at its new address, and the `#route=` link from Aspen opens its route;
- the radio plays through the mixer, the weather shows or falls back offline, and °F/°C follows the unit setting;
- frame timings against the budget, with no console errors;
- contrast is checked by script, the keyboard path through the markers and doors works, and there's no sideways scroll at 375 px.

`vite build` can't run here, because Node isn't installed.

## Left to the builder
- Exact glyphs, timings, the hawk's flight path and the cloud shapes.
- Exact copy, within the facts above.
- Whether terrain processing runs in a worker or in idle chunks, as long as it meets the budget.
- Small layout details, within the sketch.

## Calls made by Claude (please check)
- The hub replaces the home page, and Rocky Mountains moves to `RockyMountains.html`. Proposed twice; no objection.
- The terrain is real (Terrarium tiles at runtime), not invented, with a generated fallback.
- The rivers come from the elevation, not hand-drawn lines.
- The wordmark: "Visit" in an italic serif and "COLORADO" in a heavy sans. Both are system fonts.
- The radio uses the music that's already on the site, plus live weather for the five places.
- The door lines describe Colorado Springs and Aspen as what they really are: an episode picker and a record library.
- The footer notes that this is an independent project.
- The design doc is written but not committed, because the user said earlier to commit nothing.
