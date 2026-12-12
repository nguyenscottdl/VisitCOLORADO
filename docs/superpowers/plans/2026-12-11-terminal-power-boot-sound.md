# Terminal power-on, boot screen, sounds and CRT refresh: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `Terminal.html` starts in four stages:
1. It opens on a power prompt.
2. The first press plays the user's start-up sound and a 10 s top-to-bottom boot log, which a key or click can skip.
3. The user's background loop, key clicks and planet loop (inside cyn.bat) play through the mixer.
4. A rolling refresh bar and a light flicker run across the terminal screen.

**Architecture:**
- **`src/terminal/boot.js` (new):** the power and boot timing, plus the boot screen's rows. It has no DOM and no audio.
- **`src/terminal/scape.js` (new):** fetches, decodes and plays the four tapes on mixer buses.
- **`src/terminal.js` (the page):** wires the two together. It builds the terminal controller only once the boot is over, so the controller itself barely changes.
- **The refresh bar:** lives in the existing CRT shader.
- **The planet loop:** enters `cosmos.js` as an optional `bed` buffer that replaces the synth drone.

**Tech stack:** vanilla ES modules, Web Audio (AudioBufferSourceNode, gain buses from `src/modules/mixer.js`), Three.js 0.187 ShaderMaterial, and the project's browser test hub (`tests/hub`).

**Spec:** `docs/superpowers/specs/2026-12-11-terminal-power-boot-sound-design.md`

## Global Constraints

- **Shared files take additive edits only:** `src/modules/*`, `src/ascii/*`, `src/walk/*`, `src/three/*`, `tokens.css`, `base.css`, `sections.css`, `src/styles/mixer.css`. This plan edits none of them.
- **Storage keys:** never write `rm-theme`, `rm-season`, `rm-unit` or `rm-mix` from code or tests. Tests never write `rm-picture`.
- **Silent tests:** OfflineAudioContext or fakes only. A page test that presses the power gate first removes `#soundToggle` from the frame, so no real AudioContext starts.
- **Accessibility:** contrast ≥ 4.5:1, no sideways scroll at 375 px, and reduced motion turns motion off. The flicker stays under a 10% luminance change.
- **Code comments:** one short line saying what the code does.
- **Hands off:** nothing is committed and nothing is downloaded.
- **Sound files:** copied from `C:\Users\sotir\Downloads\sounmds\` into `Assets/Sounds/`, never into `Assets/Terminal/`.
- **Test runner:** `bash "C:/Users/sotir/AppData/Local/Temp/claude/s/231671404146/scratchpad/run-tests.sh" "?only=<file>&"`; with no argument it runs the full suite. It needs the static server on :5174 (`preview_start {name:"static"}`).
- **Login:** darkxwolf17 / copper9.

## Review Focus

1. **Bottom-bar controls on the power screen:** the sound, mixer and EXIT controls must work normally. Pressing them must not power on, and must not toggle sound twice. → Task 5 test "power gate ignores the bottom bar".
2. **The skip key:** it must not type into the login field that appears under it. → Task 5 test "the skipping key never reaches the login".
3. **Sound toggled during the boot:** turning sound off stops the start-up sound. Turning it back on later must not replay the start-up sound. → Task 3 test "start-up plays once per page".
4. **Tapes that fail to load (404 or a bad decode):** no throw. The background falls back to the old hum, and clicks stay silent. → Task 3 test "missing tapes fall back to the hum".
5. **Narrow screens and resizes during the boot:** boot rows are cut to the grid's width and height, and they scroll. → Task 2 test "boot rows fit any grid".

---

### Task 1: CRT refresh bar and flicker

**Files:**
- Modify: `src/terminal/crt.js`, the FRAG section "flicker and rolling band" (lines 65–67)
- Test: `tests/hub/terminal-page.test.js`

**Interfaces:**
- Consumes: `createCrt(canvas, source, { reduced, preserve })`, `crt.resize/update/draw(t)`; `flicker` is 1, or 0 with reduced motion.
- Produces: no API change. The roll period is 2600 ms. The bar is a dark band about 12% of the screen tall, dimming the screen by at least 15%, with a thin bright leading edge. Flicker is at most 3%.

- [ ] **Step 1: Write the failing test** `page: the CRT refresh bar rolls down the screen, and rests with reduced motion`.
  - Setup: a 320×240 source filled evenly with `TONES.green`; `createCrt(out, src, { reduced: false, preserve: true })`.
  - For each case, take the green channel down column x=160, averaged over 3-row windows (this evens out the scanlines).
  - Assertions:
    - At `draw(650)`, the darkest window is at least 15% below the column's median.
    - The darkest window's y at `draw(650)` differs from its y at `draw(1950)` by more than 60 px.
    - With `{ reduced: true }` at `draw(650)` and `draw(1950)`, every window is within 3% of the median.
- [ ] **Step 2: Run it.** `run-tests.sh "?only=terminal-page&"`. Expected: FAIL on the 15% depth check (today's band brightens by 7% every 7 s).
- [ ] **Step 3: Implement.** Replace the band with a roll bar:
  - position `fract(time / 2600.0)` from the top of the screen (in uv space, the top is y = 1);
  - a soft dark body about 0.12 tall at `1 - 0.25 * flicker`;
  - a bright leading edge at `+ 0.06 * flicker`;
  - flicker `0.03 * flicker * sin(time * 0.06)`.
- [ ] **Step 4: Run it.** Expected: PASS, and the other CRT tests in the file still pass (the glass and scanline tests use `reduced: true`).

### Task 2: Boot timing and boot screen

**Files:**
- Create: `src/terminal/boot.js`
- Test: `tests/hub/terminal-boot.test.js` (new), and add `'terminal-boot'` to `FILES` in `tests/hub/index.html`

**Interfaces:**
- Produces:
  - `export const BOOT_MS = 10000`, `export const REDUCED_MS = 2000`.
  - `export const PROMPT = '[ PRESS ANY KEY OR CLICK TO POWER ON ]'`.
  - `export const BOOT_LINES`: an array of `{ at: ms, text: string, tone: 'green'|'bright'|'dim' }`, `at` ascending. The last `at` is ≤ 9400. The lines follow the approved sketch:
    - `COPPER-9 ADMIN NODE · JC JENSON SYSTEMS` (bright) as the first line;
    - BIOS, CPU, a memory test, `mounting /home/darkxwolf17`, a link line;
    - `starting secure shell …` as the last line;
    - about 24–32 lines in all.
  - `export function bootRows(cols, rows, t, { reduced = false, blink = true } = {})`. It returns an array of `rows` segment rows (`[[text, tone], …]`), each exactly `cols` characters, with `.cursor` (`{row, col}` or `null`), `.scroll = 0` and `.maxScroll = 0`. This is the shape `paint()` takes.
    - `t === null` → the power screen: blank rows with `PROMPT` centred on the middle row when `blink` is true (all blank when false); no cursor. If `cols` is narrower than `PROMPT`, the prompt is cut.
    - Otherwise → the lines with `at <= t` (all of them when `reduced`), starting at row 0. Once there are more lines than `rows - 1`, only the last `rows - 1` are kept, so the screen scrolls. The cursor sits at col 0 of the row after the last line.
  - `export function createBoot({ reduced = false, now = () => performance.now(), onPower = () => {}, onDone = () => {}, setTimer = setTimeout, clearTimer = clearTimeout } = {})` → `{ phase(): 'power'|'boot'|'done', elapsed(): number|null, press(): void, destroy(): void }`.
    - `press()` in 'power' → 'boot': it records the start, calls `onPower()`, and sets a timer for `reduced ? REDUCED_MS : BOOT_MS`.
    - `press()` in 'boot' → 'done': it clears the timer and calls `onDone({ skipped: true })`.
    - The timer firing → 'done' and `onDone({ skipped: false })`.
    - `press()` in 'done' does nothing.
    - `elapsed()` is null unless the phase is 'boot'.
    - `destroy()` clears the timer.

- [ ] **Step 1: Write the failing tests** (fake `now`, and fake `setTimer`/`clearTimer` that record the callback):
  - `boot: lines flow top to bottom over 10 s`:
    - `BOOT_LINES` is ascending and its last `at` is ≤ 9400.
    - `bootRows(80, 40, 0)` shows only lines with `at <= 0`.
    - `bootRows(80, 40, 5000)` shows strictly more lines than `t = 0` and strictly fewer than `t = 9999`.
    - Row 0 text starts with `COPPER-9 ADMIN NODE`.
    - Every row is 80 characters long.
  - `boot: boot rows fit any grid`:
    - `bootRows(20, 6, 9999)` has 6 rows of 20 characters.
    - The last line shown is the last `BOOT_LINES` text, cut to 20 characters.
    - The cursor row is ≤ 5.
  - `boot: the power screen shows the prompt, blinking`:
    - `bootRows(80, 24, null, { blink: true })` has one row containing `PROMPT`, on row 11 or 12.
    - With `blink: false` every row is blank.
    - `.cursor === null`.
  - `boot: reduced motion shows every line at once`: `bootRows(80, 60, 0, { reduced: true })` contains every `BOOT_LINES` text.
  - `boot: power, then the timer ends the boot`:
    - Before any press, the phase is 'power'.
    - The first `press()` → 'boot'; `onPower` is called once; the timer ms is 10000.
    - Firing the timer → 'done' and `onDone({ skipped: false })`.
    - A further `press()` calls nothing.
  - `boot: a second press skips`:
    - `press()`, `press()` → `onDone` with `{ skipped: true }`; the timer is cleared.
    - Firing the old callback afterwards calls `onDone` no more times.
  - `boot: reduced motion ends after 2 s`: the timer ms is 2000.
- [ ] **Step 2: Run it.** `run-tests.sh "?only=terminal-boot&"`. Expected: FAIL; the file errors on the missing module.
- [ ] **Step 3: Implement `src/terminal/boot.js`** to the interface above.
- [ ] **Step 4: Run it.** Expected: PASS (7 tests).

### Task 3: Tapes and the terminal soundscape

**Files:**
- Copy (no edits): from `C:\Users\sotir\Downloads\sounmds\` the files `terminal-start-up.mp3`, `terminal-background-loop.mp3`, `click.mp3` and `planet-background.mp3`, into `Assets/Sounds/`. Use `cp`; run nothing from that folder.
- Create: `src/terminal/scape.js`
- Test: `tests/hub/terminal-scape.test.js` (new), and add `'terminal-scape'` to `FILES`

**Interfaces:**
- Consumes: `crtHum(AC, out)` from `src/terminal/hum.js`, the fallback.
- Produces:
  - `export const TAPES = { startUp: 'terminal-start-up.mp3', loop: 'terminal-background-loop.mp3', click: 'click.mp3', planet: 'planet-background.mp3' }`.
  - `export function prefetchTapes(base = 'Assets/Sounds/', get = fetch)` → `Promise<Map<key, ArrayBuffer|null>>`. It never rejects. A failed or non-ok fetch gives `null`.
  - `export function decodeTapes(AC, bytes)` → `{ get(key): AudioBuffer|null, ready: Promise<void> }`. `bytes` is the promise above. `ready` never rejects, and a failed decode gives `null`.
  - `export function terminalScape(AC, { scene, ui }, tapes)` → `{ start(), stop(), setPlace(), startUp(), stopStartUp(fade = 0.3), click(), duck(on) }`. The object is the page's ambience.
    - `start()` loops `loop` on `scene`, fading in over 1 s. If the loop tape is null once `ready` settles, `crtHum(AC, scene)` plays instead.
    - `stop()` fades out and stops everything over 0.2 s, including a playing start-up.
    - `startUp()` plays `startUp` once per scape: on `scene`, after `ready` if needed, and only if the scape is still running.
    - `stopStartUp(fade)` fades out only the start-up.
    - `click()` plays `click` on `ui` when running and loaded.
    - `duck(true)` ramps the loop to 0 over 0.6 s; `duck(false)` brings it back over 1 s.
  - Levels: constants at the top of the file. Set them from each decoded file's measured RMS (measured live in Step 5) so that:
    - the loop sits at about 0.08 RMS;
    - the start-up at about 0.12;
    - the click peaks near 0.3.

- [ ] **Step 1: Write the failing tests** (`OfflineAudioContext(2, 44100 * s, 44100)`; fake tapes from `AC.createBuffer` filled with a 440 Hz sine; `rms` helper as in `terminal-cosmos.test.js`):
  - `scape: the real tapes decode`:
    - `decodeTapes(new OfflineAudioContext(1, 1, 44100), prefetchTapes())` gives `get` non-null for all four keys.
    - Durations:
      - `startUp` 14–18 s;
      - `loop` 50–56 s;
      - `click` under 1 s;
      - `planet` 50–58 s.
  - `scape: prefetch never rejects`: with `get` → a `{ ok: false }` response for one name and a throw for another, both are `null` and the others are buffers.
  - `scape: the loop plays while started, and ducks`:
    - Render 2 s after `start()`: the RMS between 1.2–2 s is above 1e-3.
    - A second render with `start()` and then `duck(true)` scheduled at 0.2 s: the RMS between 1.2–2 s is below 1e-4.
  - `scape: start-up plays once per page`:
    - `start(); startUp(); stop()` at 0.3 s, then `start(); startUp()` at 1 s, with a silent loop tape and a sine start-up tape.
    - The RMS between 1.2–2 s is below 1e-4.
  - `scape: missing tapes fall back to the hum`:
    - `decodeTapes` over a map of nulls → `start()` renders above 1e-4 (the hum).
    - `click()` and `startUp()` neither throw nor add sound beyond the hum.
  - `scape: clicks only while running`: `click()` before `start()` renders silent.
- [ ] **Step 2: Run it.** `run-tests.sh "?only=terminal-scape&"`. Expected: FAIL; the module is missing.
- [ ] **Step 3: Copy the four files, then implement `src/terminal/scape.js`.**
- [ ] **Step 4: Run it.** Expected: PASS (6 tests).
- [ ] **Step 5: Measure and set the levels.** In the pane, decode each tape and compute its RMS (and the click's peak). Set the level constants and ledger the measured values. Rerun the Step 4 command. Expected: PASS.

### Task 4: Planet loop as the singularity's bed

**Files:**
- Modify: `src/terminal/cosmos.js` (`createCosmos` options, `start`, `setDist`)
- Modify: `src/terminal/singularity.js:193` (`createCosmos(a.AC, a.out, { bed: a.bed })`)
- Test: `tests/hub/terminal-cosmos.test.js`

**Interfaces:**
- Produces: `createCosmos(AC, out, { seed = 1, bed = null })`.
  - When `bed` is an AudioBuffer, `start()` loops it through the drone gain (target 0.5, 0.8 s attack, sent to the reverb at 0.3) instead of the oscillators and noise.
  - `setDist(d)` then only scales that gain within 0.3–0.7 (closer is louder).
  - `stop()` is unchanged.
  - The page's `space` object gains a `bed` getter (wired in Task 5).
- [ ] **Step 1: Write the failing test** `cosmos: a bed replaces the synth drone`. Use the file's `offline` helper, passing `{ bed }` through to `createCosmos` (extend the helper with that argument):
  - With a silent 1 s `bed`, `start()` then render 2 s: the RMS between 0.1–0.5 s is below 1e-5.
  - With a sine `bed`: above 1e-3.
  - Without a bed, the existing drone test still passes.
- [ ] **Step 2: Run it.** `run-tests.sh "?only=terminal-cosmos&"`. Expected: FAIL on the silent-bed check (the drone sounds).
- [ ] **Step 3: Implement** the bed branch, and pass `a.bed` in `singularity.js`.
- [ ] **Step 4: Run it.** `?only=terminal-cosmos&`, then `?only=terminal-singularity&`. Expected: both PASS.

### Task 5: Page wiring: gate, boot, sounds, ducking, clicks

**Files:**
- Modify: `src/terminal.js`
- Modify: `src/terminal/terminal.js` (`onKey`, Enter branch: call `tick?.()`)
- Modify: `src/styles/terminal.css` (add `.term-boot`, visually hidden like `.term-log`)
- Test:
  - `tests/hub/terminal-page.test.js`: frame URLs become `/Terminal.html?capture&quick`, the srcdoc test adds `data-quick` to `<html`, and there are new tests.
  - `tests/hub/terminal-flow.test.js`: the Enter tick.

**Interfaces:**
- Consumes: Task 2 `createBoot`, `bootRows`, `PROMPT`; Task 3 `prefetchTapes`, `decodeTapes`, `terminalScape`; Task 4 `space.bed`.
- Produces (page behaviour):
  - `quick = URLSearchParams(location.search).has('quick') || root.hasAttribute('data-quick')`. Quick skips the gate and boot: the terminal starts at once and the CRT ramps at load, as today.
  - The controller is created by a `startTerminal()` function: at once in quick mode, otherwise from `onDone`. Every use of `term` copes with it being null until then (`term?.`).
  - **Gate and boot input:** a window `keydown` and a window `pointerdown`, removed in `onDone`.
    - Ignored keys: Tab, Shift, Control, Alt, Meta and CapsLock, and any key with Ctrl, Meta or Alt held.
    - Escape on the power screen → `location.assign('./#terminal')`. Escape during the boot skips, like any other key.
    - Every handled key is `preventDefault()`ed.
    - Pointer presses inside `a, button, input, .mixer` are ignored.
  - **`onPower`:**
    - `if (sound && !sound.on) document.getElementById('soundToggle')?.click()`;
    - `scape?.startUp()`;
    - restart the CRT switch-on (power ramps 0→1 over 500 ms from the next frame).
    - Before the press, the power is 1 and the screen shows only the power rows.
  - **`onDone({ skipped })`:** if skipped, `scape?.stopStartUp()`; remove the listeners and `.term-boot`; `startTerminal()`.
  - **`.term-boot`:** a `<p class="term-boot" role="status">` in `#termScreen`, with the text `Press any key or click to power on`, then `Booting. Press any key or click to skip.`
  - **`render()`:** while `boot.phase() !== 'done'` it paints `bootRows(g.cols, g.rows, phase === 'power' ? null : boot.elapsed(), { reduced, blink: cursorOn })`, re-rendered every drawn frame while booting.
  - **Ambience:** builds `tapes = decodeTapes(AC, bytes ?? prefetchTapes())` (the page prefetches at load unless quick), `space = { AC, out: mix.bus('space', master), get bed() { return tapes.get('planet'); } }`, and `scape = terminalScape(AC, { scene: mix.bus('scene', master), ui: mix.bus('ui', master) }, tapes)`. It returns `scape`; `channels` stay `['scene', 'space']`.
  - **Typing:** the controller's `tick` becomes `() => scape?.click()`.
  - **cyn.bat:** `launch()` calls `scape?.duck(true)` once the view is open, and `scape?.duck(false)` when it closes.

- [ ] **Step 1: Write the failing tests.**
  - `flow: Enter clicks like a key`: in a `rig({ tick })` counting calls, pressing Enter in `#termUser` raises the count by 1.
  - `page: power gate, boot, then the login`:
    - Load `/Terminal.html?capture` in a frame. Once `.term-boot` exists, remove the frame's `#soundToggle`.
    - Before any press: `.term-boot` says "Press any key", and there is no `#termUser`.
    - Dispatch keydown `x` on the frame's window: the status says "Booting".
    - Dispatch keydown `y`:
      - `#termUser` exists and is the active element;
      - `.term-boot` is gone;
      - the `y` keydown's `defaultPrevented` is true;
      - `#termUser.value === ''` (Review Focus 2: "the skipping key never reaches the login").
  - `page: power gate ignores the bottom bar`:
    - Same frame setup, sound button removed.
    - A `pointerdown` on `#mixerToggle` leaves the status at "Press any key".
    - Close the mixer if it opened.
  - `page: quick opens straight on the login`: `/Terminal.html?capture&quick` → `#termUser` exists within 4 s, and there is no `.term-boot`.
  - Switch the existing iframe tests to `?capture&quick` and the srcdoc test to `<html data-quick`.
- [ ] **Step 2: Run them.** `?only=terminal-flow&`, then `?only=terminal-page&`. Expected:
  - the flow test FAILS (count 0);
  - the gate tests FAIL (the login exists at once, and there is no `.term-boot`);
  - the quick test passes trivially (accepted: it guards against regressions later).
- [ ] **Step 3: Implement** the page wiring, the Enter tick and the `.term-boot` CSS.
- [ ] **Step 4: Run them.** Run both files, then the full suite. Expected: PASS everywhere (count previously 235, plus the new tests).
- [ ] **Step 5: Live check** in the pane at `http://localhost:5174/Terminal.html`:
  - the prompt blinks;
  - a click on the screen turns sound on, the CRT switches on and the lines flow (screenshot mid-boot);
  - after 10 s the login appears;
  - a skip mid-boot works;
  - `run cyn.bat` ducks the loop and plays the planet bed (`debug.audio === 'on'`, `space.bed` non-null);
  - the console shows only the two known 404s;
  - at 375×812, `scrollWidth` is 375.
  - **Also:** update the scratch `era-live.js` login URL to add `quick`.

### Task 6: Hand-over

- [ ] Add a "Built" section to the spec, listing rulings and deferred minors.
- [ ] Add a short paragraph to the hand-over note (`side-session-notes/local_332c0f00-…/visitcolorado-hub.md`): power gate, boot, `?quick`, `Assets/Sounds` tapes (user-supplied), `scape.js`, `boot.js`.
- [ ] Self-review the diff against this plan's Review Focus. Ledger at `.superpowers/sdd/2026-12-11-terminal-power-boot-sound/progress.md`.
