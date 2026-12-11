# Singularity v2: design

Date: 2026-12-11. Follows `2026-12-11-terminal-files-and-singularity-design.md`. That design built the first singularity view (`run cyn.bat`).

## Intent

`run cyn.bat` should feel like a short film you can step into.
- The terminal pulls you in, and you arrive at a big golden black hole.
- It sits in a far more detailed galaxy.
- It glows, the picture is dark and moody, and it sounds deep and spacey.
- The view floats gently, and you can zoom in and out.
- The site's ASCII look stays as a filter on top, and it can be switched off in the mixer.

User's words: "a transition of opening the software into it, a waay detailed stellar background, the black hole to be bigger, cosmic sounds effect like vooms, head bobbing, gloom, change the rendering engine and just add a ascii filter if this doesnt keep up, zooming function for now".

**User's answers:**
- **ASCII:** the filter is on by default and is switched off "in the mixer setting", not by a key.
- **"Gloom":** both bloom (glow) and a gloomy mood.
- **Opening:** "combination of all 3": pulled in, warp, and power-on.

## Goals

- A new renderer that traces light through every pixel, not one ray per character cell. The light still bends for real, on Schwarzschild null geodesics, as now.
- A much more detailed sky: the Milky Way band with dust lanes and a warm core, coloured nebulae, several layers of stars in real star colours, and faint distant galaxies. All of it is bent by the hole.
- A hole about twice as wide on screen. The camera settles at 16 r_s, down from 30, with the same view angles.
- Bloom, and a gloomy grade: a strong vignette, cold lifted shadows, faint haze and film grain.
- An ASCII filter over the finished picture, on by default. A "Picture → ASCII filter" switch in the sound mixer turns it off, and the setting is kept on the device.
- A 3.6 s opening:
  - the terminal text swirls into the centre;
  - the CRT collapses to a line, then a dot;
  - stars streak past in a warp;
  - the camera arrives and the glass frame powers on.
- Cosmic sound: a deep drone, "voom" swells now and then and when you zoom, and cues for each part of the opening. The sounds play through a new **Space** slider in the mixer.
- A slow head bob: rise and fall, sway and a little roll.
- Zoom by mouse wheel, pinch, `+`/`−` and `0` (reset). The range is 6 to 120 r_s, smoothed.

## Non-goals

- Flying around freely, or orbiting with the mouse. Zoom is the only camera control "for now".
- Spin (Kerr) physics: the hole stays Schwarzschild.
- Changing the shared ASCII pass used by the mountain pages.

## Anti-goals

- A slideshow. The view must keep at least 30 fps on a laptop's built-in graphics. The resolution gives way before the frame rate does.
- Sound that starts while the page's sound is off.
- Motion while the device asks for reduced motion.
- A mixer change that alters what other pages show or store.

## Approaches

1. **Chosen: trace every pixel, with the sky drawn once into a sky map.**
   - When the view opens, the galaxy is drawn once into a high-resolution cube map. Each frame, every pixel traces its ray, and rays that escape just look up the map.
   - The detail costs nothing per frame. The tracing load is set by an adaptive resolution.
2. **A precomputed bending table.** The bend depends only on how close a ray passes, so one table could replace the tracing.
   - It is fast, but the disk, the rocks and the Doppler shading need each ray's own path through the disk plane. That means a second, harder table.
   - Ruled out: too complex for the gain.
3. **Keep one ray per cell and just add cells.**
   - Detail stays capped at the cell grid, so the sky can never get much more detailed.
   - Ruled out by "waay detailed".

The renderer stays on WebGL with Three.js 0.187 from the existing import map. The passes are our own shaders; no add-ons are loaded.

## Design

### Rendering pipeline, each frame

1. **Trace** into a float target (16-bit when 32-bit float is not available).
   - The size is the view size × the render scale.
   - Per ray: the same integrator, step rule, disk test and escape test as `hole.js`.
   - An escaping ray samples the sky map. A ray that hits the disk gets the disk colour.
2. **Bloom.**
   - A soft-threshold bright pass at half the trace size.
   - Five levels down and back up, blurred and added together (dual-filter).
3. **Composite and grade** into an 8-bit target the size of the view:
   - exposure, then ACES tone mapping, then bloom added;
   - gloom: vignette `1 − 0.55·smoothstep(0.35, 1.05, r)`, shadows lifted toward `#0b0f16` and half-desaturated below luminance 0.15, film grain ±2.5%;
   - the warp streaks and the opening's swirl and collapse are applied here.
4. **ASCII filter**, when on.
   - The graded picture is averaged per cell. Cells stay 4.8 × 9.6 CSS px, with the same ramp ` .,:;-=+*oO#%@` and the same font atlas as now.
   - Glyphs are drawn in the cell's colour.
   - Then a share of the bloom is added back at full resolution, so the glyphs glow like phosphor.
   - When the filter is off, pass 3 goes straight to the screen.

### Sky map

- **Size:** a cube map, 1024² per face (512 on small screens; 64 in tests). It is drawn once at open, in 6 renders of one shader, in the current band frame.
- **Milky Way:**
  - an exponential band with fbm star clouds;
  - dark dust lanes along its centre (domain-warped fbm);
  - a warm golden bulge on one side, and bluer outer arms.
- **Nebulae:** 3–4 patches, reddish-magenta and teal, built from domain-warped fbm.
- **Stars:** three hashed layers at different scales.
  - Brightness follows a power law, so there are many faint stars and few bright ones.
  - Colour comes from a blackbody approximation, from blue-white to orange.
  - Bright stars bloom by themselves.
- **Distant galaxies:** a few faint elliptical smudges.

### The hole and its disk

- **Physics and disk:** physics, disk radii (3–14), Doppler beaming, rocks and dust are kept from v1.
- **Disk colour:** it grows richer: white-gold on the inner edge, deep orange at the outer edge.
- **Streaks:** the streak noise gets finer octaves, now that pixels are small.
- **Settled distance:** 16 r_s, inclination 16°, roll −12°.

### Camera: head bob and zoom

- **Bob:** a pure function `bob(t, d)` returns offsets that add to the camera.
  - Rise and fall ±0.012·d on a 4.3 s period, sway ±0.008·d on 9.1 s, and roll ±0.5° on 13.7 s.
  - The distance breathes ±1%.
  - With reduced motion it is zero.
- **Zoom:** the distance target is kept on a log scale.
  - Wheel: `×exp(deltaY·0.0015)`. Pinch: the ratio of the two fingers' spacing. `+`/`=` and `−`/`_`: ×1/1.25 and ×1.25. `0`: back to 16.
  - The target is clamped to 6–120 r_s.
  - The distance eases toward the target with a 0.25 s time constant. With reduced motion it jumps.
  - Zooming during the opening skips the opening.

### The opening, 3.6 s

A pure function `introAt(t)` returns the phase and amounts for a time t:

| time | phase | what you see | sound |
|---|---|---|---|
| 0–0.8 s | pulled in | the terminal's text image swirls (angle ∝ progress / radius) and shrinks into the centre | a rising suck |
| 0.8–1.2 s | power-off | what is left collapses to a bright line by 1.05 s, then to a dot, with a flash | a low thump |
| 1.2–2.8 s | warp | the camera falls from 400 to 22 r_s; stars streak radially, longer the faster it moves | a rising whoosh |
| 2.8–3.6 s | arrival | the camera eases to 16 r_s and the glass frame flickers on; the tag and buttons fade in | a deep boom with a long tail |

- **Text image:** `src/terminal.js` passes its 2D text canvas to `openSingularity` as `snapshot`. The image is tinted CRT green.
- **Skipping:** a key, a click or a wheel turn jumps to the end of the opening. Escape still closes the view.
- **Reduced motion:** the opening is a 0.3 s fade in from black.

### Sound

- **Source:** when the page's sound is on, the view gets the page's audio context through the Terminal page's ambience wrapper. A new mixer channel `space` ("Space") carries every singularity sound.
  - When sound is off, nothing is made.
  - Turning sound on while the view is open starts the drone.
- **Drone:**
  - two low detuned sines, 41.2 and 55 Hz;
  - brown noise through a 120 Hz low-pass that breathes slowly;
  - it gets lower and louder as you zoom in.
- **Vooms:**
  - a noise band sweeping down from 400 to 60 Hz over a sine falling from 80 to 35 Hz, 1.5–3 s long, panned across;
  - every 7–14 s, seeded;
  - also on a zoom gesture (log-distance change over 0.15 within 0.3 s), at most one every 1.2 s.
- **Reverb:** a made-up 2.8 s reverb tail, generated in code, with no download.
- **Closing:** everything fades out over 0.4 s.

### ASCII switch in the mixer

- **Mixer API:** `src/modules/mixer.js` gets an additive settings API: `declareSetting(id, {label, group, value})`, `setting(id)` and `setSetting(id, v)`.
  - Values are stored under a new key, `rm-picture`. `rm-mix` is untouched.
  - A change fires `rm:setting` on `window` with `{id, value}`.
  - The storage can be swapped for a fake, so tests never write the real one.
- **The panel:** a "Picture" group with on/off switches appears under the sliders, only on pages that declare a setting. Only the Terminal page declares one: `ascii`, "ASCII filter", on by default.
- **In the view:** the glass frame gets a "mixer" button next to "✕ esc".
  - The mixer opens above the full-screen view.
  - While it is open, Escape and Tab belong to the mixer.
  - Changes apply at once.

### Quality and fallbacks

- **Render scale:** starts at 0.75 of CSS px × min(dpr, 1.5).
  - It is driven by the average frame time (EMA, α 0.1).
  - Above 24 ms for 1 s: ×0.85, down to 0.35. Below 14 ms for 3 s: ×1.1, back up to the start value.
- **With the filter on:** the trace never exceeds 2 × 2 rays per cell, which is cheap.
- **No float targets:** 8-bit targets, with a lower bloom threshold.
- **No WebGL:** the existing "needs WebGL" message.
- **Hidden tab:** paused.
- **Lost context:** closes, as now.

### Accessibility and input

- The dialog, its labels, the Tab trap and Esc to close are as in v1, plus the mixer button.
- A screen-reader line: "Singularity open. Scroll or press plus and minus to zoom. Escape closes."
- The tag and buttons keep #ffd27a on near-black (≥ 4.5:1).
- With reduced motion, a still frame is drawn at t = 0. Zoom redraws it at once.

### Files

- **New:**
  - `src/terminal/space-render.js`: the pipeline and its shaders;
  - `src/terminal/sky.js`: the sky-map shader and bake;
  - `src/terminal/intro.js`: the timeline;
  - `src/terminal/view-camera.js`: bob, zoom and quality;
  - `src/terminal/cosmos.js`: sound.
- **Changed:**
  - `singularity.js`: DOM, lifecycle, input and loop; the old cell-ray passes go;
  - `hole.js`: the settled distance;
  - `src/terminal.js`: snapshot, audio and the setting declared;
  - `terminal.css`: the frame's power-on and the mixer button;
  - shared, additive only: `src/modules/mixer.js` (the `space` channel and the settings API and group) and `src/styles/mixer.css` (switch rows).

### Testing

- **Pure tests:**
  - `introAt` phases and their edges;
  - `bob` bounds, and zero with reduced motion;
  - zoom clamp, keys, wheel, pinch and easing;
  - quality scale steps;
  - voom timing and its zoom trigger;
  - the mixer settings API with a fake storage, and the "Picture" group only where declared.
- **View tests** (WebGL, small sizes, 64² sky):
  - dark shadow at the centre, bright ring, the approaching side brighter;
  - ASCII on and off look different, and the setting event switches it live;
  - zooming in makes the shadow bigger;
  - the opening: phases in order, and a key skips it;
  - reduced motion: no opening and no bob;
  - the mixer button opens the mixer, and Esc closes the mixer first;
  - existing behaviour: nogl, a lost context, the Tab trap and the ✕ button.
- **The page test** still does `ls` → `run cyn.bat` → Esc. All tests stay silent.

## Left to the builder

- The exact noise functions and colours of the sky and disk, within the descriptions above.
- The shader structure.
- The voom's exact sound.
- The bloom kernel.
- How the swirl is drawn.

## Built (2026-12-11)

- Files: `src/terminal/{intro,view-camera,cosmos,sky,space-render}.js` (new), `singularity.js` (rewritten), `hole.js` (camera at 16 r_s), `src/modules/mixer.js` (Picture settings, `space` channel, additive), `src/styles/{mixer,terminal}.css`, `src/terminal.js`.
- Measured on the real page (Edge, AMD Radeon, 1280×800):
  - the view is on screen about 60 ms after `run cyn.bat`, and the first frame is drawn at about 0.7 s;
  - settled at 60 fps, with ASCII on and off;
  - the 1024² sky bakes in about 115 ms.
- Tuning after the live look:
  - exposure 0.55 (0.9 on 8-bit), and a tone map that keeps the gold instead of bleaching it white;
  - bloom threshold 1.2; dimmer galaxies and disk specks; a stronger vignette.
- ASCII filter:
  - up to 4×4 rays per cell, plus a per-cell pass that keeps each cell's average colour and its brightest point, so single stars survive;
  - the glyph floor is 0.16 and rises to 0.46 with the warp streak;
  - no film grain under the glyphs.
- The warp streak samples are jittered per pixel, so the streaks are continuous lines instead of dots.
- Keys are modal: keys aimed at the page behind stop at the view, and the page no longer moves focus back to the terminal while the view is open.
- Not checked: true fullscreen with the mixer open (headless runs use capture mode), and a real phone pinch.
- Known: in true fullscreen the browser's Escape leaves fullscreen first, which closes the view even when the mixer is open. The page then closes the mixer.
