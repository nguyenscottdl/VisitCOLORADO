# Singularity Timeline (Year Compass) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a four-stop year compass (1990 · 3050 · 3090 · Present) to the `cyn.bat` singularity view. It moves the same fixed camera through Earth's story: the real Earth, the ice planet with its crater, the shattered planet with a young hole, and today's black hole. Every transition plays forwards and backwards.

**Architecture:**
- **One number drives everything.** `eras.js` maps a timeline position `s` (0 = 1990 … 3 = Present) to every scene parameter, and steps `s` towards a target. It is pure and needs no GPU to test.
- **Big bodies are traced.** Earth / the ice planet, the Moon and Saturn (with rings) are textured spheres inside the existing light tracer. Jupiter and Mars are far spheres. The hole's mass and disk glow become uniforms. With mass 0 the trace runs straight rays, so it is cheap.
- **Debris is a separate layer.** `debris.js` draws thousands of instanced rocks into their own colour + depth target. The trace shows rocks in front of the hole sharp, and rocks behind it through the bend.
- **The view wires it together.** `compass.js` is the UI. `singularity.js` connects the timeline, compass, keys, tremor and sound.
- **Unchanged:** `intro.js`, because the opening already ends at 16 r_s and the timeline simply starts at 3050. `sky.js`, because dimming is a trace uniform and the far planets are spheres.

**Tech stack:**
- Vanilla ES modules.
- Three.js 0.187 (the existing import map).
- Web Audio.
- The in-browser test runner `tests/hub/index.html` in headless Edge, run through the scratchpad's `run-tests.sh "?only=<file>&"`.

**Spec:** `docs/superpowers/specs/2026-12-11-singularity-timeline-design.md`

## Global Constraints

- **No git:** commit nothing and deploy nothing; there are no commit steps. The seven NASA images are already approved and in `Assets/Space/`; download nothing else.
- **Shared files take additive edits only:** `src/modules/*`, `src/ascii/*`, `src/walk/*`, `src/three/*`, `tokens.css`, `base.css`, `sections.css` and `src/styles/mixer.css`. The files this plan touches are terminal-only.
- **Storage:** never write `rm-theme`, `rm-season`, `rm-unit`, `rm-mix` or `rm-picture` from code or tests.
- **Audio:** stays silent in tests; use `OfflineAudioContext` only.
- **Accessibility and layout:**
  - contrast ≥ 4.5:1;
  - no sideways scroll at 375 px;
  - touch targets ≥ 44 px;
  - reduced motion means no animated transitions and no tremor, only a 0.3 s fade.
- **Comments:** one short line saying what the code does.
- **ASCII:** the filter stays on by default, and its mixer switch applies to every era.
- **Speed:** 60 fps on the reference AMD GPU at 1280×800, with the existing quality scaler.
- **Camera:** it never travels between eras. Head bob and the user's zoom stay. The only addition is the tremor at the burst.
- **Credit:** NASA is credited as the image source (`Assets/Space/CREDITS.txt`, `readme.txt`). No NASA logos.
- **Present stop:** it must render today's v2 image exactly.

## Review Focus

1. **Rapid clicks and reversals across the burst.** A person hammering 3050 ↔ 3090 should not stack rumbles into noise. At most one rumble per second. (Task 5 test.)
2. **Slow or missing textures.** The opening and every era must render with fallback colours before or without the images, then swap the real maps in. (Task 2 and Task 3 tests.)
3. **Zooming at the closest setting.** At d = 6 the camera must never be inside Earth, the Moon or Saturn, at any stop. (Task 2 test.)
4. **Reduced motion.** A stop change fades for about 0.3 s, then the view stops redrawing; it must not loop forever. (Task 7 test.)
5. **Mixer open.** ← / → and stop clicks behind the open mixer must not move time. Keys are ignored, as in v2. (Task 7 test.)

---

### Task 1: Timeline math and tremor

**Files:**
- Create: `src/terminal/eras.js`
- Modify: `src/terminal/view-camera.js` (add `tremor`)
- Test: `tests/hub/terminal-eras.test.js` (new). Add `'terminal-eras'` to `FILES` in `tests/hub/index.html`.

**Interfaces:**
- Produces:
  - `STOPS = [{ id: '1990', label: '1990' }, { id: '3050', label: '3050' }, { id: '3090', label: '3090' }, { id: 'present', label: 'Present' }]`
  - `SEG = [4, 6, 7]`: seconds for the segments 0→1, 1→2 and 2→3.
  - `HOME_STOP = 1`, `M_YOUNG = 0.12`, `BURST_U = 0.42`, `DIM = 0.15`.
  - `eraAt(s) → { s, planet, ice, clouds, crater, crack, flash, burst, shake, mass, glow, feed, moon: { alpha, swallow }, saturn: { alpha, swallow }, debris, clumps, sky }`, every field a number in 0..1, except `mass`, which runs 0..1 on today's scale.
  - `crossed(prev, s) → string[]`: `'burst'` when the span crosses `1 + BURST_U` (either way); `'feed'` when it crosses `2` upwards.
  - `createTimeline({ start = HOME_STOP } = {}) → { s, target, moving, speed, go(i), step(dt, reduced = false) → s }`; `speed` is the current multiplier (1 or 2).
  - `tremor(t, env, d, reduced = false) → { up, side, roll }`, in the same units as `bob`.

The segment curves (`sm` = smoothstep, `u` = position inside the segment):

| Segment | Curves |
|---|---|
| **A: 1990 → 3050** | ice `sm(0,.8,u)` · clouds `1 − .75·sm(.1,.9,u)` · crater `sm(.4,1,u)` · sky `mix(1, DIM, sm(.2,1,u))` |
| **B: 3050 → 3090** | crack `sm(0,.4,u)` · flash `max(0, 1 − abs(u − BURST_U)/.06)` · planet `u < BURST_U ? 1 : 0` · debris `u ≥ BURST_U ? 1 : 0` · burst `sm(BURST_U,1,u)` · shake `sin(π·(u − BURST_U)/.1)` for u in [BURST_U, BURST_U + .1], else 0 · mass `M_YOUNG·sm(.45,.6,u)` · glow `sm(.62,.95,u)` |
| **C: 3090 → Present** | feed `sm(0,.9,u)` · mass `M_YOUNG^(1−w)` with w = `sm(.05,1,u)` · moon.swallow `sm(.3,.6,u)` · moon.alpha `1 − sm(.5,.6,u)` · saturn.swallow `sm(.55,.85,u)` · saturn.alpha `1 − sm(.78,.85,u)` · debris `1 − feed` · clumps `sm(.8,1,u)` · sky `mix(DIM, 1, sm(.5,1,u))` |

- Fields a segment doesn't name hold their value from the stop before it.
- Timeline speed: one segment per `SEG[k]` seconds; ×2 while `|target − s| > 1`. Reduced motion snaps `s` to the target.
- Tremor: amplitude `0.006·d·env`, using 23 Hz and 17 Hz sines, and a roll of 0.25° × env. All zeros when reduced.

- [ ] **Step 1: Write the failing tests** in `terminal-eras.test.js`:

```js
test('eras: exact stops', () => {
  const at = [0, 1, 2, 3].map(eraAt);
  eq(at.map((e) => e.planet).join(), '1,1,0,0');
  eq(at.map((e) => e.ice).join(), '0,1,1,1');
  eq(at.map((e) => e.mass).join(), `0,0,${M_YOUNG},1`);
  eq(at.map((e) => e.glow).join(), '0,0,1,1');
  eq(at.map((e) => e.sky).join(), `1,${DIM},${DIM},1`);
  eq(at.map((e) => e.debris).join(), '0,0,1,0');
  eq(at.map((e) => e.moon.alpha + e.saturn.alpha).join(), '2,2,2,0');
  eq(at[3].clumps, 1);
});
test('eras: the glow appears only after the hole has formed', () => {
  for (let s = 1; s <= 2; s += 0.001) { const e = eraAt(s); if (e.glow > 0) near(e.mass, M_YOUNG, 1e-9); }
});
test('eras: the tremor is only at the burst', () => {
  for (let s = 0; s <= 3; s += 0.002) {
    const inside = s > 1 + BURST_U && s < 1 + BURST_U + 0.1;
    ok(inside || eraAt(s).shake === 0, `shake at ${s}`);
  }
});
test('eras: every field moves smoothly except the burst switch', () => {
  // all numeric fields change < 0.05 per 0.001 of s, except planet/debris at 1 + BURST_U
});
test('eras: crossed() reports the burst both ways and feed forwards', () => {
  eq(crossed(1.3, 1.5).join(), 'burst'); eq(crossed(1.5, 1.3).join(), 'burst');
  eq(crossed(1.9, 2.1).join(), 'feed'); eq(crossed(2.1, 1.9).join(), '');
});
test('timeline: times, double speed, reversal, reduced', () => {
  // go(0) from 1: 4 s ±1 frame. go(3) from 1: (6 + 7) / 2 = 6.5 s ±1 frame.
  // go(3) then go(1) after 1 s: s turns back without a jump.
  // step(…, true) snaps to the target.
});
test('tremor: zero envelope or reduced gives zeros; bounded by 0.006·d', () => {});
```

- [ ] **Step 2:** Run `?only=terminal-eras&`. Expected: FAIL (the module is not found).
- [ ] **Step 3:** Implement `eras.js` and `tremor` from the table and the values above.
- [ ] **Step 4:** Run `?only=terminal-eras&`, then `?only=terminal-motion&`. Expected: ALL PASS for both.

### Task 2: Bodies, textures and credits

**Files:**
- Create: `src/terminal/bodies.js`, `Assets/Space/CREDITS.txt`
- Modify: `Assets/Terminal/readme.txt` (add a two-line NASA credit)
- Test: `tests/hub/terminal-bodies.test.js` (new). Add it to `FILES`.

**Interfaces:**
- Consumes: `cameraBasis` from `view-camera.js`.
- Produces:
  - `TEXTURES`: `{ earth: 'land_ocean_ice_2048.jpg', clouds: 'cloud_combined_2048.jpg', moon: 'lroc_color_2k.jpg', moonRelief: 'ldem_3_8bit.jpg', jupiter: 'PIA07782.jpg', mars: 'Mars.jpg', saturn: 'Saturn.jpg' }`
  - `FALLBACK`: a colour per key.
  - `layout(home = cameraBasis(16)) → { sun: [x,y,z], earth: { c, r: 4.4, crater: { lat: 15, lon, size: 0.55 } }, moon: { c, r: 1.1 }, saturn: { c, r: 7, ring: [1.24, 2.27], tilt: 22 }, jupiter: { c, r: 9 }, mars: { c, r: 3 } }`, where `c` is in world units with the hole at the origin.
  - `loadBodies(THREE, { base = 'Assets/Space/', load } = {}) → { tex: { [key]: Texture }, ready: Promise<string[]> (the keys that loaded), dispose() }`. Each texture is a 1×1 fallback until its image arrives. `load(url)` defaults to `TextureLoader.loadAsync`. Every texture uses RepeatWrapping in u and ClampToEdge in v.

Start values, relative to `home` (`P` = the camera position, `F`/`R`/`U` = its axes):
- Moon at `P + 9F − 2.6R − 2.0U`.
- Saturn at `45F − 30R + 14U`.
- Jupiter at `300F + 120R + 60U`.
- Mars at `260F − 150R − 40U`.
- The Sun's direction is `normalize(0.8R + 0.45U − 0.35F)`.
- The crater's `lon` faces the camera, slightly left of centre.

- [ ] **Step 1: Write the failing tests:**

```js
test('bodies: Moon lower-left in front of Earth, Saturn upper-left behind', () => {
  // project each centre with the home basis: moon x<0, y<0, closer than 16; saturn x<0, y>0, farther than 16
});
test('bodies: zooming 6..120 never puts the camera inside a body', () => {
  for (let d = 6; d <= 120; d += 0.5) for (const b of ['earth', 'moon', 'saturn']) ok(dist(cameraBasis(d).pos, L[b].c) > L[b].r * (b === 'saturn' ? 2.3 : 1) + 0.5);
});
test('bodies: missing images fall back, and the rest still load', async () => {
  const k = loadBodies(THREE, { load: (u) => (u.includes('Mars') ? Promise.reject(new Error('404')) : realLoad(u)) });
  ok(k.tex.mars.image.width === 1);                    // usable at once
  const got = await k.ready; ok(!got.includes('mars') && got.includes('earth'));
  k.dispose();
});
test('bodies: every NASA file is credited', async () => { /* CREDITS.txt names all seven files and "NASA" */ });
```

- [ ] **Step 2:** Run `?only=terminal-bodies&`. Expected: FAIL.
- [ ] **Step 3:** Implement `bodies.js`. Write `CREDITS.txt` (one line per file: file — what — credit line from the spec table) and the readme credit.
- [ ] **Step 4:** Run `?only=terminal-bodies&`. Expected: ALL PASS.

### Task 3: Tracer: bodies, mass, glow, sky dim

**Files:**
- Modify: `src/terminal/space-render.js`
- Test: `tests/hub/terminal-render.test.js` (add tests)

**Interfaces:**
- Consumes: `eraAt`, `M_YOUNG` (Task 1); `layout`, `loadBodies` (Task 2).
- Produces:
  - `createSpaceRenderer(THREE, renderer, { sky, atlas, float, bodies = null })`, where `bodies` is the `loadBodies` result or null.
  - `render({ …v2 fields, era = eraAt(3) })`. The default keeps every existing caller on the Present image.
- New trace uniforms:
  - `uMass`, `uGlow`, `uSkyDim`, `uNear` (0/1: any near body visible).
  - Body centres and radii, already divided by the mass when it is above 0.
  - `uSun`; the Earth parameters `uIce`, `uClouds`, `uCrater`, `uCrack`, `uFlash`, `uPlanet`.
  - Moon and Saturn `alpha` and `swallow`.
  - Seven texture samplers.
- **Mass 0:** straight rays: bodies, then sky, with no disk.
- **Mass > 0:**
  - Positions are scaled by `1/mass` into hole units; the disk keeps its hole-unit radii, so it grows with the hole.
  - Body hits are tested on three legs: the straight leg to the `R_ESC` sphere, each step segment (only when `uNear = 1`), and the escaped leg.
  - The disk's emission is multiplied by `uGlow`, and `uClumps` by `era.clumps`.
- **Shading:**
  - Earth: equirectangular surface. Ice covers the ocean, detected by colour, plus a front from the poles moving with `uIce`. Clouds drift 1°/s and are scaled by `uClouds`.
  - The crater: the hexagon-with-three-arrows shape as a signed-distance field in the tangent plane at `crater.lat/lon`. A dark floor, a lit rim, and the size scaled by `uCrater`.
  - Cracks: red-gold, from fbm noise around the crater, scaled by `uCrack`. The flash adds white over the planet.
  - Lighting: Lambert from `uSun`, ambient 0.02, and a fresnel rim going from blue to icy white with `uIce`.
  - The Moon gets its colour plus bump shading from its relief map. Swallowing stretches it toward the hole (an ellipsoid along the radial direction, up to 4× at `swallow = 1`) and moves it in along a spiral.
  - Saturn's map is desaturated 60% toward pale gold. The ring is a procedural annulus with bands.
  - The sky and far planets are multiplied by `uSkyDim`.

- [ ] **Step 1: Write the failing tests** (W×H 240×150, real `loadBodies` awaited; `frame(16, { era })`):

```js
test('render: Present with era equals the v2 image', async () => { /* render(frame(16)) vs render(frame(16,{era: eraAt(3)})) on screen(): max channel diff ≤ 1 */ });
test('render: 1990 has a blue Earth in the middle', async () => { /* centre 9×9 mean: b > r and lum > 0.08 */ });
test('render: 1990 without images still draws a planet', async () => { /* bodies with every load rejected: centre lum > 0.05 */ });
test('render: 3050 is whiter, with a dark crater', async () => { /* centre saturation < 1990's; projected crater centre lum < 0.3 × its surroundings */ });
test('render: 3090 shows a small shadow, no planet', async () => { /* centre lum < 0.02, ring at 3 × the shadow radius lit; disk present */ });
test('render: the swallowed Moon is gone by Present', async () => { /* the Moon's projected pixel at s=0 vs s=3: lit vs sky-level */ });
```

- [ ] **Step 2:** Run `?only=terminal-render&`. Expected: the new tests FAIL; the v2 tests pass.
- [ ] **Step 3:** Implement as above.
- [ ] **Step 4:** Run `?only=terminal-render&`. Expected: ALL PASS. Then run `?only=terminal-singularity&`. Expected: ALL PASS (the default era is Present).

### Task 4: Debris layer through the lens

**Files:**
- Create: `src/terminal/debris.js`
- Modify: `src/terminal/space-render.js` (owns one `createDebris`, draws it when `era.debris > 0`, and composites it in the trace)
- Test: `tests/hub/terminal-debris.test.js` (new). Add it to `FILES`. Add a render test in `terminal-render.test.js`.

**Interfaces:**
- Produces:
  - `ROCKS = 2000` (1200 when the view's shorter side is under 700 px).
  - `debrisAt(i, era, t) → { pos: [x,y,z], scale, spin: [x,y,z], heat }`: pure and seeded by `i`, in world units.
  - `createDebris(THREE, renderer, { count }) → { draw(cam, tan, era, t, w, h) → { color, depth, near, far }, dispose() }`.
- **Rock life:**
  - Before the burst: scale 0.
  - Burst `b`: from inside the planet out to a rest radius of `R·[1.1, 2.6]`, eased out.
  - At rest: a slow, bounded drift.
  - Feed `f`: each rock waits a delay in [0, 0.7], then spirals into the disk plane down to the horizon, shrinks to 0 and heats up.
- **Look:** sizes 0.03–0.35, plus 12 big chunks of 0.5–0.9. Colours are 70% ice, 20% grey rock and 10% dark crater rock.
- **Drawing:** an InstancedMesh of a jittered icosahedron, lit by the Sun, drawn into a HalfFloat target with a DepthTexture (8-bit when float is off).
- **Composite in the trace:**
  - A rock in front, with linear depth below the hole distance, goes over the final colour, unbent.
  - Where a ray escapes, the escaped direction is projected into the debris camera. A rock found there with depth at or beyond the hole distance replaces that sky sample.
  - With mass 0 there is no bending: debris is ordered against the first body hit by depth.

- [ ] **Step 1: Write the failing tests:**

```js
test('debris: hidden before the burst, outside the planet after', () => { /* era at s=1.3: every scale 0; at s=2: every |pos| > 4.4 */ });
test('debris: at rest it stays within 1.1..2.8 × R for 60 s', () => {});
test('debris: feeding pulls every rock in and gone by Present', () => { /* |pos| non-increasing in feed per rock after its delay; s=3: every scale 0 */ });
test('render: 3090 shows lit debris around the young hole', async () => { /* > 150 lit pixels outside the shadow, and rocks drawn over the shadow edge */ });
```

- [ ] **Step 2:** Run `?only=terminal-debris&`, then `?only=terminal-render&`. Expected: FAIL.
- [ ] **Step 3:** Implement as above.
- [ ] **Step 4:** Run both again. Expected: ALL PASS. The "Present equals v2" test still passes.

### Task 5: Sound for the eras

**Files:**
- Modify: `src/terminal/cosmos.js`
- Test: `tests/hub/terminal-cosmos.test.js` (add tests)

**Interfaces:**
- Produces, on the object `createCosmos` returns:
  - `rumble(strength = 1) → boolean`: noise lowpassed to 25–60 Hz, 2.5 s decay. Returns false, and plays nothing, within 1.0 s of the last rumble.
  - `rise(seconds) → boolean`: a 30→70 Hz sweep plus noise over `seconds`.
  - The existing `voom` is used for every move start.

- [ ] **Step 1: Write the failing tests** (OfflineAudioContext, silent):

```js
test('cosmos: rumble plays, and a second one within 1 s is refused', () => { ok(c.rumble()); ok(!c.rumble()); /* after advancing currentTime-based clock 1.1 s: ok(c.rumble()) */ });
test('cosmos: rise schedules and stop() ends it cleanly', () => {});
```

- [ ] **Step 2:** Run `?only=terminal-cosmos&`. Expected: FAIL.
- [ ] **Step 3:** Implement. Use the AudioContext's time for the 1 s rule.
- [ ] **Step 4:** Run `?only=terminal-cosmos&`. Expected: ALL PASS, and silent.

### Task 6: The compass

**Files:**
- Create: `src/terminal/compass.js`
- Modify: `src/styles/terminal.css` (append the `.term-compass*` rules)
- Test: `tests/hub/terminal-compass.test.js` (new). Add it to `FILES`.

**Interfaces:**
- Consumes: `STOPS` (Task 1).
- Produces:
  - `createCompass({ stops = STOPS, onGo = () => {} } = {}) → { el, set({ s, target, moving }), dispose() }`.
- **DOM**, in order:
  - `div.term-compass[role=group][aria-label="Year"]`.
  - `span.term-compass__inf[aria-hidden]`, reading "‹‹∞".
  - `div.term-compass__track`, holding `div.term-compass__line`, `div.term-compass__blob[aria-hidden]`, and four `button.term-compass__stop[type=button][data-i][aria-label="Year 1990"…]`. Each button holds `span.term-compass__year` and `span.term-compass__dot[aria-hidden]`.
  - A second `span.term-compass__inf`, reading "∞››".
  - `p.sr-only[aria-live=polite]`.
- **`set()`:**
  - writes `--s` on `el`;
  - toggles `term-compass--moving`;
  - sets `aria-pressed="true"` on the target's button only;
  - announces "Year 3050" (or "Year Present") once on each arrival.
- **Styles:**
  - Position: inside the glass, centred at `bottom: calc(var(--glass) * 1.6 + 8px)`, width `min(560px, 100% - var(--glass) * 4)`.
  - A dark translucent pill, `rgba(4, 3, 2, 0.72)`, with labels in `#ffd27a`, mono 12 px.
  - Stop hit areas are 44×44 px with an 8 px dot. The blob is a 14 px gold dot with a soft glow, at `left` derived from `--s`.
  - While moving, the blob gets `scaleX(1.35)`, except under reduced motion.
  - `:focus-visible` gets an outline.

- [ ] **Step 1: Write the failing tests:**

```js
test('compass: four labelled stops in a Year group, one pressed', () => {});
test('compass: a click calls onGo with the stop index', () => {});
test('compass: set() moves the blob and announces arrival once', () => {});
test('compass: label contrast ≥ 4.5 over its pill; fits 375 px without overflow; hit areas ≥ 44 px', () => {});
```

- [ ] **Step 2:** Run `?only=terminal-compass&`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `?only=terminal-compass&`. Expected: ALL PASS.

### Task 7: Wire the view

**Files:**
- Modify: `src/terminal/singularity.js`
- Modify: `tests/hub/terminal-singularity.test.js`. The `view()` helper passes `era: 3` unless a test sets it, so the existing hole tests keep looking at the hole.
- Test: new tests in `terminal-singularity.test.js`; `terminal-page.test.js` checks the compass on the real page.

**Interfaces:**
- Consumes: Tasks 1–6.
- Produces:
  - `openSingularity({ …v2 options, era = HOME_STOP })`.
  - `debug.era() → { s, target, stop }` and `debug.go(i)`.
- **Loop:**
  - `timeline.step`, then `eraAt`, then `compass.set`.
  - The camera is `cameraBasis(d·b.scale, bob + tremor(t, e.shake, d, reduced))`.
  - `space.render({ …, era: e })`.
  - `crossed(prev, s)` events fire `cosmos.rumble()` (burst) and `cosmos.rise(SEG[2] / speed)` (feed); `go()` fires a `voom`.
- **Keys:**
  - ← / → go to the target ± 1, clamped. During the opening, the first press only skips it.
  - Keys stay ignored while `mixerOpen()`.
- **Textures:** `loadBodies` starts at open, alongside the sky bake. Its `ready` sets `needs = true`.
- **Reduced motion:** a stop change snaps, then redraws for 0.3 s with `intro.scene` ramping 0→1, then stops.

- [ ] **Step 1: Write the failing tests:**

```js
test('singularity: lands on 3050 after the opening', async () => {});
test('singularity: ← and → walk the stops; the compass follows', async () => {});
test('singularity: arrows and stop clicks do nothing while the mixer is open', async () => {});
test('singularity: the tremor moves the camera only around the burst', async () => {});
test('singularity: reduced motion fades about 0.3 s, then stops drawing', async () => { /* count draws via debug.renderAt hook over 1 s: > 0 and settles */ });
test('page: cyn.bat shows the compass with four stops', async () => {}); // terminal-page.test.js
```

- [ ] **Step 2:** Run `?only=terminal-singularity&` and `?only=terminal-page&`. Expected: FAIL.
- [ ] **Step 3:** Implement as above.
- [ ] **Step 4:** Run both. Expected: ALL PASS. Then run the full suite. Expected: ALL PASS.

### Task 8: Live check, tuning, docs

**Files:**
- Modify (only if tuning needs it): Tasks 2–6 files.
- Docs: the spec's "Built" section, the hand-over note, and the ledger.

- [ ] **Step 1:** On `:5174` at 1280×800, capture each stop settled, with ASCII on and off. Capture each transition at two moments, forwards and back. Expected:
  - 1990 reads as Earth, with the Moon lower-left and Saturn upper-left;
  - 3050 is an ice planet with a clear crater;
  - 3090 shows debris, a small hole, and its glow lighting up after the hole;
  - Present matches v2.
- [ ] **Step 2:** Measure fps at each stop and during 3090 → Present. Expected: about 60 on the AMD GPU. If it is lower, reduce `ROCKS` or the near-body step tests first.
- [ ] **Step 3:** Check at 375×812 (dpr 2): the compass fits, with no sideways scroll. Press real ← / → keys, then a real Escape with the mixer open. Expected: the mixer closes first. The console stays clean.
- [ ] **Step 4:** Write the docs and the ledger line. Then do the final self-review (no subagents) and fix its findings test-first.
