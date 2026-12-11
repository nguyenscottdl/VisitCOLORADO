# Singularity v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the `cyn.bat` singularity view with these parts:
- a full-detail renderer;
- a detailed baked sky;
- a bigger hole;
- bloom and gloom;
- an ASCII filter you can switch in the mixer;
- a 3.6 s opening;
- space sound;
- head bob and zoom.

**Architecture:**
- **Pure modules:** the timeline, camera, quality and sound timing are pure modules, tested without a GPU.
- **Renderer:** `space-render.js` owns the WebGL passes, in this order:
  1. trace;
  2. bloom;
  3. composite and grade;
  4. ASCII.
- **Sky:** `sky.js` bakes the sky into a cube map once.
- **View:** `singularity.js` keeps the DOM, lifecycle, input and loop.
- **Mixer:** gains an additive settings API.

**Tech stack:**
- Vanilla ES modules.
- Three.js 0.187, from the existing import map.
- Web Audio.
- Tests run in the in-browser runner `tests/hub/index.html` (headless Edge).

**Spec:** `docs/superpowers/specs/2026-12-11-singularity-v2-design.md`

## Global Constraints

- **No git:** commit nothing, download nothing, deploy nothing. There are no commit steps.
- **Shared files take additive edits only:** `src/modules/*` and `src/styles/mixer.css`.
- **Storage:** never write `rm-theme`, `rm-season`, `rm-unit` or `rm-mix`. Tests never write `rm-picture` either: they use a fake storage.
- **Tests:**
  - Audio stays silent in tests: use `OfflineAudioContext` only.
  - Run one file with `bash "$S/run-tests.sh" "?only=<file>&"`, where `$S` = `C:/Users/sotir/AppData/Local/Temp/claude/s/231671404146/scratchpad`.
  - Run the whole suite with `bash "$S/run-tests.sh"`.
  - It needs the :5174 static server.
- **Code comments:** one short line saying what the code does; no explanations.
- **Text contrast:** ≥ 4.5:1.
- **Narrow screens:** no sideways scroll at 375 px.
- **Reduced motion:** turns off motion.
- **Tools:** no Python or Node. Don't rewrite files with PowerShell 5.1 Get-Content/Set-Content.
- **Physics:** Schwarzschild, r_s = 1, the v1 integrator and step rule (`hole.js`), MAX_STEPS 200, disk 3–14.

## Review Focus

1. **The mixer over the full-screen view:** it must show above it. Esc closes the mixer, not the view, and Tab works inside the mixer. *(Task 6 test)*
2. **Sound switched on or off while the view is open:** one drone, never stacked. Closing mid-voom leaves nothing playing. *(Task 6 test)*
3. **Opening and closing the view 5 times:** every `closed` promise resolves, no `.term-game` is left, and no listeners fire afterwards. *(Task 6 test)*
4. **No float colour buffers:** the 8-bit path still draws the hole. *(Task 5 test)*
5. **Phone, portrait, touch:**
   - a pinch zooms;
   - a tap skips the opening;
   - the page never scrolls;
   - 375 × 812 has no sideways scroll.

   *(Task 6 test, plus the route check in Task 7)*

---

### Task 1: Mixer settings API, "Space" channel and "Picture" group

**Files:**
- Modify (additive): `src/modules/mixer.js`, `src/styles/mixer.css`
- Test: `tests/hub/mixer-settings.test.js` (new; add `'mixer-settings'` to FILES in `tests/hub/index.html`)

**Interfaces:**
- **Produces:**
  - `CHANNELS.space = 'Space'`, placed just before `scene`.
  - `settingsStorage(store)` swaps the storage and re-reads it; `store` has `getItem` and `setItem`.
  - `declareSetting(id, { label, group = 'Picture', value = true })`.
  - `setting(id) → boolean`: the saved value, else the declared default.
  - `setSetting(id, v)`: saves `{ [id]: bool }` under `rm-picture` and dispatches `new CustomEvent('rm:setting', { detail: { id, value } })` on `window`.
- **Panel:**
  - `.mixer__sets`, placed after the slider list.
  - It is hidden when nothing is declared.
  - It holds the group title `.mixer__group` ("Picture").
  - Each row is `<label class="mixer__switch"><input type="checkbox" role="switch" data-set="ascii"> ASCII filter</label>`.

- [ ] **Step 1: Write the failing tests.**
  - `mixer settings: default, saved, event`:
    - with a fake store, `declareSetting('t1', {label:'T one', value:true})`, then `setting('t1') === true`;
    - `setSetting('t1', false)` makes the fake hold `rm-picture` = `{"t1":false}`, and one `rm:setting` event fires with `{id:'t1', value:false}`;
    - a fresh `settingsStorage(fake)` reads `false` back.
  - `mixer settings: rm-mix untouched`: after the calls above, the fake was never asked for the key `rm-mix`.
  - `mixer settings: Picture group only when declared`:
    - `openMixer()` shows `.mixer__sets` with a `role="switch"` input whose label is "T one", `checked` from `setting`;
    - clicking it calls `setSetting` (the fake changes);
    - then `closeMixer()`.
  - `mixer: Space channel`: `CHANNELS.space === 'Space'`, and its key sits before `scene`.
- [ ] **Step 2:** Run `?only=mixer-settings&`. Expected: FAIL (`settingsStorage` is not a function).
- [ ] **Step 3:** Implement the API, the panel group (rendered in `render()`), a `change` listener and the switch-row CSS (≥ 44 px hit area, a visible focus ring, matching the mixer's tokens).
- [ ] **Step 4:** Run `?only=mixer-settings&`, then `?only=radio&` (an existing mixer user). Expected: ALL PASS.

### Task 2: Pure motion: opening timeline, bob, zoom, quality

**Files:**
- Create: `src/terminal/intro.js`, `src/terminal/view-camera.js`
- Modify: `src/terminal/hole.js` (`SHAPE.camDist` 30 → 16; add `SHAPE.tanX = { wide: 14/30/0.55, tall: 14/30/0.92 }`, which keeps v1's view angles)
- Test: `tests/hub/terminal-motion.test.js` (new; add to FILES)

**Interfaces:**
- **Produces:**
  - `INTRO = { pull: 0.8, line: 1.05, off: 1.2, warp: 2.8, end: 3.6, far: 400, near: 22 }`.
  - `introAt(t, { home = 16, reduced = false }) → { phase, pull, sx, sy, flash, snap, scene, dist, streak, power }`:
    - `phase` is one of `'pull' | 'off' | 'warp' | 'arrive' | 'done'`, from the boundaries above;
    - `pull` is 0..1 over 0–0.8 s;
    - `sy` falls to ≤ 0.01 by 1.05 s, then `sx` falls to ≤ 0.02 by 1.2 s;
    - `flash` peaks at 1.05 s;
    - `snap` is 1 before 1.2 s, else 0;
    - `scene` ramps from 0 to 1 over 1.2–1.5 s;
    - `dist`: 400 until 1.2 s, then eased log-down to 22 at 2.8 s, then eased to `home` at 3.6 s;
    - `streak` is `sin(π·w)^1.5` during the warp, else 0;
    - `power` is 0 before 2.8 s, a deterministic flicker up to 1 by 3.6 s, then 1;
    - `reduced` → always the `'done'` values.
  - `bob(t, d, reduced) → { up, side, roll, scale }`:
    - `up` 0.012·d on a 4.3 s period;
    - `side` 0.008·d on 9.1 s;
    - `roll` 0.5° (in radians) on 13.7 s;
    - `scale` 1 ± 0.01 on 6.7 s;
    - zero, and `scale` 1, when `reduced`.
  - `createZoom({ home = 16, min = 6, max = 120, tau = 0.25 }) → { target, dist, wheel(dy), key(k) → bool, pinch(ratio), reset(), set(d), step(dt, reduced) → dist }`:
    - `wheel` multiplies by `exp(dy·0.0015)`;
    - `'+'`/`'='` ÷1.25, `'-'`/`'_'` ×1.25, `'0'` back to home;
    - `pinch` divides by the ratio;
    - the target is clamped;
    - `step` eases in log space by `1 − exp(−dt/tau)`, and jumps when `reduced`.
  - `createQuality({ start = 0.75, min = 0.35, slow = 24, fast = 14, slowFor = 1000, fastFor = 3000, alpha = 0.1 }) → { scale, sample(dtMs) → scale }`:
    - EMA of the frame time;
    - ×0.85 after `slowFor` ms above `slow`, ×1.1 after `fastFor` ms below `fast`;
    - clamped to [min, start];
    - the timers reset after each change.

- [ ] **Step 1: Write the failing tests.**
  - `intro: phases` at t = 0.1 / 0.9 / 1.5 / 3.0 / 4 → pull / off / warp / arrive / done.
  - `intro: distance`:
    - `dist(0)` = `dist(1.2)` = 400;
    - `near(dist(2.8), 22, 0.5)`;
    - `dist(3.6)` = 16;
    - non-increasing over 1.2–3.6 s, sampled every 0.01 s.
  - `intro: collapse and streak`:
    - `sy(1.05) ≤ 0.01` and `sx(1.2) ≤ 0.02`;
    - `streak(2.0) > 0.9`, and `streak` is 0 at 0.5 and at 3.2.
  - `intro: frame power`: 0 at 0–2.79 s, 1 at ≥ 3.6 s, always in [0, 1].
  - `intro: reduced` → phase `'done'`, dist 16 and power 1 at t = 0.
  - `bob: bounds and reduced`: over 0–60 s, |up| ≤ 0.012·d + 1e-9 and the values vary; with reduced, all zero and scale 1.
  - `zoom: wheel, keys, clamp, ease`:
    - `wheel(100)` → target ≈ 16·e^0.15 (±1e-6);
    - `wheel(1e5)` → 120, and `wheel(−1e5)` → 6;
    - `key('+')` ÷1.25, and `key('0')` → 16;
    - `key('x')` is false;
    - `pinch(2)` halves the target;
    - `step(0.25)` covers 1 − e^−1 of the log gap (±1e-6);
    - `step(0.016, true)` jumps.
  - `quality: steps down and up`:
    - 30 ms frames for 1.1 s → 0.6375;
    - after enough slow frames it stays at 0.35 or above;
    - 10 ms frames → back up to 0.75 and never above.
- [ ] **Step 2:** Run `?only=terminal-motion&`. Expected: FAIL (the module is not found).
- [ ] **Step 3:** Implement `intro.js` and `view-camera.js`, and change `hole.js`.
- [ ] **Step 4:** Run `?only=terminal-motion&`. Expected: ALL PASS. Then run `?only=terminal-singularity&`. Expected: the four `hole:` tests still pass; the old view tests may fail until Task 6.

### Task 3: Space sound

**Files:**
- Create: `src/terminal/cosmos.js`
- Test: `tests/hub/terminal-cosmos.test.js` (new; add to FILES)

**Interfaces:**
- **Produces:**
  - `createVoomClock(seed) → { due(t) → bool }`. The first voom comes 7–14 s in; after that the gaps are seeded within [7, 14].
  - `createZoomVoom({ window = 0.3, jump = 0.15, cooldown = 1.2 }) → { feed(t, dist) → strength }`. Strength is 0..1 when the log-distance changes by more than `jump` within `window`; otherwise, or during the cooldown, it is 0.
  - `createCosmos(AC, out, { seed = 1 }) → { start(), setDist(d), voom(strength = 1, pan = 0), cue(name), stop(fade = 0.4), get running }`:
    - `start` begins the drone (detuned 41.2 / 55 Hz sines plus brown noise through a breathing 120 Hz low-pass), and does nothing if it is already running;
    - `cue` takes `'pull' | 'off' | 'warp' | 'arrive'` and ignores any other name;
    - a 2.8 s reverb is generated in code;
    - `stop` fades out and then disconnects everything.
- [ ] **Step 1: Write the failing tests.**
  - `voom clock: spacing`: from 0 to 120 s in 0.05 s steps, the count is between 8 and 17, every gap is in [7, 14] (±0.05), and the same seed gives the same times.
  - `zoom voom`:
    - a steady distance gives 0;
    - a log change of 0.3 within 0.2 s gives > 0;
    - an immediate repeat gives 0;
    - after 1.3 s, a repeat gives > 0.
  - `cosmos: voom and cues make sound` (offline, 2 ch, 44100 Hz, 3 s): `voom(1, -0.5)` and `cue('off')` at 0 → the output RMS > 1e-4; an unknown cue does not throw.
  - `cosmos: one drone, stops`:
    - `start()` twice, then `running === true`;
    - suspend at 0.5 s, `stop(0.4)`, resume;
    - the samples after 1.3 s have |x| max < 1e-3;
    - `running === false`.
- [ ] **Step 2:** Run `?only=terminal-cosmos&`. Expected: FAIL.
- [ ] **Step 3:** Implement `cosmos.js`.
- [ ] **Step 4:** Run `?only=terminal-cosmos&`. Expected: ALL PASS, and the run is silent.

### Task 4: Baked sky

**Files:**
- Create: `src/terminal/sky.js`
- Test: `tests/hub/terminal-sky.test.js` (new; add to FILES)

**Interfaces:**
- **Produces:**
  - `bakeSky(THREE, renderer, { size = 1024, band, float = true }) → { texture, target, dispose() }`.
  - `target` is a `WebGLCubeRenderTarget`: HalfFloat when `float`, else UnsignedByte; with mipmaps.
  - It is drawn by a `CubeCamera` inside a `BackSide` sphere whose shader colours each world direction.
- **What the shader draws:**
  - the Milky Way band (normal `band`): an exponential profile, fbm clouds, domain-warped dust lanes, a warm bulge and bluish arms;
  - 3–4 nebula patches;
  - three hashed star layers, with power-law brightness and blackbody colours (bright stars > 1.0 in float);
  - a few faint galaxies.
- [ ] **Step 1: Write the failing tests.** Bake with `size: 64, band: (0, 1, 0)` and read the faces with `readRenderTargetPixels(target, …, faceIndex)`.
  - `sky: band brighter than its pole`: the mean luminance of the +X face's middle 8 rows > 3 × the mean of the +Y face.
  - `sky: stars and colour`: the +Y face max > 5 × its mean; some texels have b > 1.2·r and some r > 1.2·b.
  - `sky: 8-bit bake works`: with `float: false`, the +X face mean > 0.
- [ ] **Step 2:** Run `?only=terminal-sky&`. Expected: FAIL.
- [ ] **Step 3:** Implement `sky.js`.
- [ ] **Step 4:** Run `?only=terminal-sky&`. Expected: ALL PASS.

### Task 5: The render pipeline

**Files:**
- Create: `src/terminal/space-render.js`
- Test: `tests/hub/terminal-render.test.js` (new; add to FILES)

**Interfaces:**
- **Consumes:** `bakeSky` (Task 4); `SHAPE`, `STEP`, `MAX_STEPS`, `SPIN`, `clumps` (`hole.js`); and an `IntroState` (Task 2).
- **Produces:** `createSpaceRenderer(THREE, renderer, { sky, atlas, float = true }) → { setSize(w, h, dpr), setScale(s), get traceSize, render(frame), readTrace(), dispose() }`:
  - **`frame`** = `{ t, cam: { pos, fwd, right, up }, tan: [tx, ty], clumps, ascii, intro, snap }`.
  - **`traceSize`** = `ceil(w·min(dpr, 1.5)·scale)` × the same for h. With ASCII on, it is capped at `2·cols` × `2·rows`, where cols = `ceil(w / 4.8)` and rows = `ceil(h / 9.6)`.
  - **`readTrace()`** returns `{ w, h, data: Float32Array }` of the linear HDR trace, top row first.
  - **The passes:**
    - **Trace:** the v1 integrator; escaping rays sample the sky cube; the disk ramp goes from white-gold to deep orange, with 4-octave streaks; clumps and dust as in v1.
    - **Bloom:** a soft-knee bright pass at ½ size, then 5 levels down and 4 up (dual-filter).
    - **Composite:** exposure, ACES, bloom, vignette `1 − 0.55·smoothstep(0.35, 1.05, r)`, cold lifted shadows toward `#0b0f16`, half desaturation below L 0.15, and ±2.5 % grain. It also draws the opening: the swirled snapshot (`pull`), the line and dot collapse (`sx`, `sy`, `flash`), the radial streak (`streak`) and the scene fade (`scene`).
    - **ASCII:** a cell average from the graded picture (linear sampling at the cell centre); the ramp ` .,:;-=+*oO#%@` from the `atlas`; the glyph tinted with the cell colour; bloom added back ×0.35. It is used only when `ascii` is on and `intro.phase` is not `'pull'` or `'off'`.
- [ ] **Step 1: Write the failing tests.** Use a 240 × 150 canvas with its own WebGLRenderer, `preserveDrawingBuffer: true`, a 32 sky, and the camera from `SHAPE` at distance 16 (the v1 basis).
  - `render: shadow, ring, approaching side`:
    - the trace centre luminance < 0.02;
    - the maximum in a band just above the shadow, where the shadow radius ≈ (2.6/16)/ty × h/2, is > 0.15;
    - the left third's total luminance > 1.3 × the right third's.
  - `render: zooming in makes the shadow bigger`: dark pixels (< 0.01) along the centre row at distance 8 > 1.5 × at distance 16.
  - `render: ASCII on and off differ`: the canvas pixels differ (sum |Δ| > 1000), and with ASCII on the trace size is capped at 2 × cells.
  - `render: scale`: `setScale(0.5)` halves `traceSize` (±1).
  - `render: 8-bit targets`: with `float: false` (and an 8-bit sky), the centre is dark and the ring is > 0.1.
  - `render: opening frames`: at intro t = 0.4 with a snapshot texture, the centre region differs from t = 3.6; at t = 1.05 the middle row is brighter than the rows ±20 % away.
- [ ] **Step 2:** Run `?only=terminal-render&`. Expected: FAIL.
- [ ] **Step 3:** Implement `space-render.js`.
- [ ] **Step 4:** Run `?only=terminal-render&`. Expected: ALL PASS.

### Task 6: The view: lifecycle, input, opening, sound and the mixer button

**Files:**
- Modify (rewrite): `src/terminal/singularity.js`, keeping only the DOM, lifecycle and loop. The v1 TRACE and GLYPHS shaders go; the atlas builder stays and is shared with the renderer.
- Modify: `src/styles/terminal.css`:
  - `--power` drives the opacity and glow of the glass, tag and buttons;
  - `.term-game__mix` gets the same look as close;
  - `touch-action: none` on `.term-game`;
  - with reduced motion, `.term-game` fades in over 0.3 s.
- Test: `tests/hub/terminal-singularity.test.js`: the four `hole:` tests stay; the view tests are rewritten.

**Interfaces:**
- **Consumes:** Tasks 2–5.
- **Produces:**
  - **The function:** `openSingularity({ reduced, gl, capture, fullscreen, root, snapshot = null, audio = () => null, ascii = true, intro = true, skySize, size = null, float, openMixer = null, mixerOpen = () => false })`.
    - **`audio()`** returns `{ AC, out }` or null. It is polled each frame: non-null starts the drone, null stops it.
    - **`window` `rm:setting`** with `id: 'ascii'` switches the filter live.
    - **The mixer button** `button.term-game__mix` ("mixer", `aria-haspopup="dialog"`) is shown only when `openMixer` is given, and calls it with the button.
    - **Keys:**
      - Escape is ignored while `mixerOpen()` and closes the view otherwise.
      - Tab cycles between the view's buttons, unless focus is inside `#soundMixer`.
      - `+ = - _ 0` zoom.
      - Any other non-modifier key during the opening skips it.
    - **Pointer:** wheel zooms (non-passive, with `preventDefault`); two pointers pinch; a pointerdown during the opening skips it.
    - **The opening cues** the sound at each phase start. `--power` is set on `el`.
    - **The screen-reader line** `p.sr-only` is linked by `aria-describedby`.
  - **`debug`:**
    - `size`, `ascii`, `state` (`{ phase, dist, target, scale }`);
    - `audio` (`'on' | 'off'`);
    - `renderAt(ms)`, `resize(w, h)`;
    - `screen()` (`{ w, h, data }` read from the canvas);
    - `readTrace()`.
- [ ] **Step 1: Write the failing tests.** All use `{ capture: true, fullscreen: spy, size: [320, 200], skySize: 32 }`.
  - `singularity: labels, contrast, Escape, ✕` (kept from v1), with `intro: false`.
  - `singularity: draws the hole`: with `intro: false`, `debug.readTrace()` has a dark centre and `debug.state.dist === 16`.
  - `singularity: wheel, keys and pinch zoom`:
    - a `wheel` with deltaY −500 → target < 16, and the event's `defaultPrevented`;
    - `+` → target smaller; `0` → 16;
    - two pointerdowns at x = 100 and 140, then one pointermove to 200 → target smaller.
  - `singularity: the opening plays and a key skips it`:
    - with `intro: true`, the phase is `'pull'` at the start;
    - a keydown of `'x'` → `'done'`, with dist going toward 16;
    - Escape during the opening closes the view.
  - `singularity: reduced motion`: there is no opening (`'done'`), two `screen()` reads 300 ms apart are equal, and it drew something.
  - `singularity: ASCII setting live`: dispatching `rm:setting` `{ id: 'ascii', value: false }` → `debug.ascii === false`, and the screen changes.
  - `singularity: mixer button and Escape`:
    - the button exists only with `openMixer`; a click calls the spy with the button;
    - with `mixerOpen = () => true`, Escape leaves the view open;
    - Tab from close goes to mixer and back.
  - `singularity: sound follows audio()`:
    - a provider switching between null and `{ AC: OfflineAudioContext, out: destination }` → `debug.audio` goes `'off'`, `'on'`, `'off'`;
    - closing while on leaves `'off'`.
  - `singularity: open and close five times`: every `closed` resolves, no `.term-game` remains, and a later keydown throws nothing.
  - `singularity: a lost context and no WebGL` (kept from v1).
- [ ] **Step 2:** Run `?only=terminal-singularity&`. Expected: the new tests FAIL.
- [ ] **Step 3:** Rewrite `singularity.js` and add the CSS.
- [ ] **Step 4:** Run `?only=terminal-singularity&`, then `?only=terminal-flow&`. Expected: ALL PASS.

### Task 7: Page wiring and the real-page check

**Files:**
- Modify: `src/terminal.js`
  - **Ambience wrapper:** with `channels = ['scene', 'space']`, it keeps `{ AC, out: mix.bus('space', master) }` and returns `crtHum(AC, mix.bus('scene', master))`.
  - **Setting:** `declareSetting('ascii', { label: 'ASCII filter', group: 'Picture', value: true })`.
  - **`launch`** passes:
    - `snapshot: source`;
    - `audio: () => (sound?.on ? space : null)`;
    - `ascii: setting('ascii')`;
    - `openMixer`;
    - `mixerOpen`.
- Test: `tests/hub/terminal-page.test.js`
  - The existing iframe test still runs `ls` → `run cyn.bat` → `.term-game` → Esc during the opening → closed.
  - New: in the iframe, clicking `#mixerToggle` shows a checked "ASCII filter" switch. The test reads it but never clicks it.
- [ ] **Step 1:** Write the new page test. Run `?only=terminal-page&`. Expected: FAIL (there is no switch yet).
- [ ] **Step 2:** Wire `src/terminal.js`. Run `?only=terminal-page&`. Expected: ALL PASS.
- [ ] **Step 3:** Run the whole suite. Expected: ALL PASS.
- [ ] **Step 4: Real-page route on :5174** (`route.ps1`, `shot.ps1`):
  - **Route:** log in, `run cyn.bat`, capture during the pull, the warp and the settled view; wheel zoom; the mixer button opens the mixer above the view; switch ASCII off, capture, switch it back; Esc closes the mixer, then the view.
  - **Sizes:** 1280 × 800 and 375 × 812 (dpr 2).
  - **Checks:**
    - no console problems;
    - no sideways scroll;
    - tag and button contrast ≥ 4.5 by script;
    - an rAF timing sample reports the settled scale and frame time.
- [ ] **Step 5: Docs:**
  - the spec gets a "Built" section;
  - the hand-over note gets the singularity v2 summary;
  - the ledger lines go in `.superpowers/sdd/2026-12-11-singularity-v2/progress.md`.
