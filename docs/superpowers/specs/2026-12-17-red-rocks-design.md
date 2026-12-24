# Red Rocks: the seventh page — design

Status: approved in conversation (2026-12-17, "Yes, run with it"). Not committed.

## Intent

VisitCOLORADO gets its last sub-site: **Red Rocks Park and Amphitheatre** in Morrison, the open-air concert venue set between two giant red sandstone rocks. The page lets a visitor feel the place and plan a night there. It is red like the rock, and takes its mood (not its material) from redrocksonline.com: heavy capitals, torn-paper edges between sections, a pale sandstone ground, a big hero with the live weather.

The centrepiece is **the place itself**: the rocks and the amphitheatre drawn in coloured ASCII, with the geology and the history.

## Goals

- A new page `RedRocks.html`, code prefix **RR—**, joined to the hub as **VC—06** (sixth marker, door card, menu, nav, footer).
- **Hero:** the bowl seen from the top rows, looking east: Creation Rock on the left (north), Ship Rock on the right (south), the rows falling to the stage, the plains and Denver's lights beyond. Dusk by day theme, stars and stage light at night. Big heavy capitals. Live Morrison weather in the corner (Open-Meteo), with the sunset time.
- **RR—01 The rocks:** a coloured-ASCII cross-section of the tilted Fountain Formation sandstone (about 300 million years old) against the 1.7-billion-year-old basement, with a few plain facts.
- **RR—02 The amphitheatre:** how it was built and the fast facts, as checked below.
- **RR—03 Famous nights:** a short rail of landmark nights, oldest first.
- **RR—04 Plan a visit:** the free park, the Trading Post Trail, the Visitor Center, getting there, and links to the official calendar for shows and tickets.
- **Sound** through the shared `sound.js` ambience hook, only while the sound button is on: crowd murmur in an open bowl, a sound check slapping back off the rocks, wind over the sandstone, applause rolling round the bowl, a canyon wren by day and crickets on summer nights. Exposed as mixer-ready channels like the Aspen opera house.
- Day and night themes and the four seasons, like every other page. Phone layout at 375 px. Reduced motion respected.

## Non-goals

- A concert calendar or ticket list. There is no open feed, and a hand-kept list goes stale (the user just had that kind of placeholder removed). The page links to the official calendar instead.
- A 3D walk through the venue.
- Real-time crowd, parking or road data.

## Anti-goals (a failure even if it works)

- Looking like the official site, or copying its logo, photos, wording or lettering. The page says it is independent, like the others.
- Made-up facts or numbers. Every figure on the page is checked (list below) or left out.
- Rounded, soft styling: the look is rough-cut and rectangular.
- A sound that plays with the sound button off, or a hero that stalls scrolling.

## Constraints

- No downloads: no new fonts, no photos. Heavy capitals use a system stack: `'Bahnschrift'` (condensed via `font-stretch`), `'DIN Condensed'`, `'Avenir Next Condensed'`, `'Arial Narrow'`, then `'Arial Black'` and `sans-serif`. Body text uses the shared Outfit and JetBrains Mono.
- Shared files (`src/modules/`, `tokens.css`, `base.css`, `sections.css`) are imported, not changed. Edits to the hub, the other five pages, `vite.config.js` and `tests/hub/index.html` are additive; other sessions have uncommitted work in this folder.
- One-line code comments only.
- Node is not installed: tests run in `tests/hub/index.html` on the static server; `vite build` cannot be run here.
- Nothing is committed unless the user asks.

## Approaches considered

1. **The place itself (picked):** the rocks and the amphitheatre in coloured ASCII, with geology, history and how to visit. Fits the site (every page is a drawn place with a story), needs no data feed, and is honest.
2. **Famous nights first:** a timeline of landmark shows as the main event. Good, but thinner, and it leans on a list of performers. Kept as one section.
3. **A 3D walk up the rows**, like the Rockies hike. The most work, and it would compete with the hike. Left out.

## Design

### Page and look

- Palette (iron oxide): rock red `#b3401f`, deep oxide `#5b1d10`, dusk orange `#e8803a`, sandstone paper `#efe2cc`, charcoal `#1c1613`, stage white `#fff3df`, juniper `#4f6b4a` for small accents. Day: sandstone paper, charcoal ink, red accents. Night: charcoal, the red lit warm.
- Torn edges between sections: a jagged mask edge on each section's top, generated once per page with a seeded random so it does not jump.
- Sandstone ground: a procedural speckled tile (canvas → blob URL custom property), like Aspen's wood.
- Buttons are rectangles with a 2 px border; no rounded corners anywhere on the page.
- Headlines: heavy condensed capitals, tight leading. Kickers and data in JetBrains Mono, body in Outfit.

### Hero scene

- One canvas, coloured block mosaic plus glyphs (the technique from `src/denver/mosaic.js` and Aspen's stage painter), cell size snapped to device pixels.
- Layers, back to front: sky (dusk gradient by day theme, night blue with twinkling stars), the plains and Denver's lights on the horizon, Creation Rock (left, taller, leaning out) and Ship Rock (right, a long prow), the stage with its roof at the bottom centre, the rows of seats curving down between the rocks.
- Animation at a low frame rate: stars twinkle, city lights flicker, at night two stage beams sweep slowly. Paused off screen and when the tab is hidden; static with reduced motion.
- The footer band reuses the scene at night.

### Facts (checked 2026-12-17)

- Dedicated **June 15, 1941**; **9,525** seats; **6,450 ft**; park **738 acres**; **193 steps** stage to top plaza; **100 ft** from stage to top row; **National Historic Landmark, 2015** (official history page).
- Built by the Civilian Conservation Corps and other New Deal programmes, Morrison CCC camp **1935–1941**; designed by Denver architect **Burnham Hoyt**; seating in sandstone quarried at **Lyons** (official history, Wikipedia, NPS).
- **1911:** soprano Mary Garden gives the first solo concert there. **1964:** the Beatles play. **1983:** U2's concert film. (Official history; more nights are added only once checked.)
- Rocks: the red sandstone is the **Fountain Formation**, about **300 million years** old, tilted on edge by the uplift of the present Rockies; a plaque marks its contact with **1.7-billion-year-old** basement rock. Creation Rock is to the north, Ship Rock to the south.
- Trading Post Trail: a loop of about **1.4 miles** from the Trading Post; the park is free to enter.
- Anything not on this list (rock heights, park hours, ticket details) stays off the page or links to the official site.

### Hub and other pages

- `src/hub/geo.js`: a sixth place `{ id: 'redrocks', name: 'Red Rocks', href: 'RedRocks.html', lat: 39.665, lon: -105.206, code: 'VC—06', side: 'l' }`.
- `index.html`: nav link, menu item VC—06, a sixth door card, a footer pill. The doors grid becomes 12 columns: the first two cards span 6, the other four span 3.
- The five sub-sites gain Red Rocks in their menu's "/ more sites"; Denver also gets a footer pill (it is the neighbour).
- `vite.config.js`: a `redrocks` input.
- Tests: the hub tests that list five places, links or transitions are updated; new `redrocks-*` tests cover the page, the scene and the sound.

## Left to the builder

- The exact rock silhouettes, glyph ramps and colour steps, as long as the left rock reads as Creation Rock and the right as Ship Rock, and text over the hero keeps at least 4.5:1.
- The sound recipe, within the list above, at levels close to Denver's cityscape (about −40 dB RMS on a muted meter).
- The famous-nights rail layout (Pikes Peak's rail is a model).
- Which hub label side and vertical offset keep the Red Rocks label clear of Denver's and Pikes Peak's.
