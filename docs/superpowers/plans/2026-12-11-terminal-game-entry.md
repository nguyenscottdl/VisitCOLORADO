# Terminal game, phase 1: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a small ASCII computer on the VisitCOLORADO hub that opens `Terminal.html`, a fisheye green CRT with a GST clock, a JC Jenson ASCII logo, a lain / copper9 login and a placeholder shell.

**Architecture:**
- **Logic:** pure modules (`gst`, `login`, `shell`, `screen`, `logo`) produce text and rows of coloured segments.
- **Controller:** `initTerminal` owns the real form fields and the state (login, locked, shell).
- **Drawing:** `paint` draws the rows into a 2D canvas, and `createCrt` warps that canvas with a Three.js shader pass (the user's choice), or shows it flat.
- **Hub:** a link with a zoom overlay (`initTermDoor`).

**Tech stack:**
- Vanilla ES modules, Canvas 2D, Three.js 0.187.0 (already a dependency, loaded through the same jsDelivr import map as `RockyMountains.html`), Web Audio through the shared `initSound`.
- Tests run in the browser test page `tests/hub/`.

**Spec:** `docs/superpowers/specs/2026-12-11-terminal-game-entry-design.md`

## Global constraints

- Commit nothing and download nothing; that includes fonts. Use the local `Assets/Fonts/JetBrainsMono-Regular.woff2`.
- Shared files take additive edits only: `src/modules/*`, `src/ascii/*`, `src/walk/*`, `src/three/*`, `tokens.css`, `base.css` and `sections.css`.
- Never write `rm-theme`, `rm-season`, `rm-unit` or `rm-mix`. The terminal stores only `sessionStorage['vc-term-session']`.
- Credentials: the username is trimmed and must equal `lain`; the password must equal `copper9`. Three wrong tries lock input for `5000` ms.
- Copy that is fixed by the spec:
  - `SECURE TERMINAL v0.1`
  - `WARNING: AUTHORISED ADMINISTRATORS ONLY`
  - `ACCESS DENIED`
  - `TOO MANY ATTEMPTS · RETRY IN 5`
  - `ACCESS GRANTED · WELCOME, LAIN`
  - the prompt `lain@copper9:~$`
  - the top border `COPPER-9 ADMIN NODE`
  - the credit `fan-made · JC Jenson and Copper 9 are from Murder Drones (GLITCH)`
  - the hub caption `> admin terminal · a fan-made game`
- **Clock:** `GST <UTC year+10000>.<UTC day of year, 3 digits> · <HH:MM:SS UTC>`.
- **Logo:** original block lettering, with no trace of the artwork.
  - Tones: `red` for "JC", `green` for "Jenson", `grey` for "IN SPAAAACE!!!!".
  - The big logo is used at 70 or more columns, and the 2-row compact logo below that.
- Reduced motion turns off flicker, the rolling band, the power-on effect and the hub zoom, and stops the cursor blinking.
- Text contrast is ≥ 4.5:1, measured on the final WebGL output. There's no sideways scroll at 375px.
- Tests:
  - Run with `bash "$S/run-tests.sh" "?only=<file>&"`, where `$S` is this session's scratchpad (`C:/Users/sotir/AppData/Local/Temp/claude/s/231671404146/scratchpad`).
  - The runner is a copy of the round-3 runner, on its own port, 9353, and its own profile.
  - Full suite: `bash "$S/run-tests.sh"`. It prints `ALL PASS <n>` or the FAIL lines.

## Review focus

1. **Password managers and autofill** set field values without key presses. The screen and the login must follow `input` events and a form `submit` that carries prefilled values. *(test in Task 3)*
2. **Phones:** tapping anywhere on the screen must focus the active field, so the phone keyboard opens. *(test in Task 3)*
3. **Long or pasted input**, such as a 200-character username, shows the tail that fits on the line and never makes a row longer than `cols`. *(test in Task 2)*
4. **The font isn't JetBrains Mono yet**, or its width differs. Layout is driven by the measured character width, and rows stay exactly `cols` long at width ratios 0.55 and 0.62. *(test in Task 2)*
5. **The GPU drops the WebGL context.** `webglcontextlost` on the canvas switches the CRT to flat mode instead of going blank. *(test in Task 4)*

---

### Task 1: The clock and the credentials

**Files:**
- Create: `src/terminal/gst.js`, `src/terminal/login.js`
- Test: `tests/hub/terminal-gst.test.js`, `tests/hub/terminal-login.test.js`
- Modify: `tests/hub/index.html` (FILES += `'terminal-gst', 'terminal-login'`)
- Scratchpad: copy `run-tests.sh` from `C:/Users/sotir/AppData/Local/Temp/claude/s/874385219346/scratchpad/` into `$S`, with `PORT` 9353 and `PROFILE` `$S/edge-headless`. Copy `shot.ps1` the same way, on port 9355 with profile `$S/edge-shot`.

**Interfaces:**
- **Produces:**
  - `gst(date: Date): string`
  - `checkLogin(user: string, pass: string): boolean`
  - `USER = 'lain'`, `MAX_TRIES = 3`, `LOCK_MS = 5000`

- [ ] **Step 1: Write the failing tests**
```js
test('gst: year+10000, UTC day of year, UTC time', () => {
  eq(gst(new Date(Date.UTC(2026, 11, 11, 14, 32, 7))), 'GST 12026.345 · 14:32:07');
  eq(gst(new Date(Date.UTC(2027, 0, 1, 0, 0, 0))), 'GST 12027.001 · 00:00:00');
  eq(gst(new Date(Date.UTC(2028, 11, 31, 23, 59, 59))), 'GST 12028.366 · 23:59:59', 'leap year');
});
test('gst: the same instant reads the same in any time zone', () => {
  const d = new Date('2026-06-30T23:30:00-06:00'); // Denver evening = next day in UTC
  eq(gst(d), 'GST 12026.182 · 05:30:00');
});
test('login: only lain / copper9', () => {
  ok(checkLogin('lain', 'copper9'));
  ok(checkLogin('  lain ', 'copper9'), 'username trimmed');
  for (const [u, p] of [['Lain', 'copper9'], ['lain', 'Copper9'], ['lain', 'copper9 '], ['', 'copper9'], ['copper9', 'lain'], ['lain', '']])
    ok(!checkLogin(u, p), `${u} / ${p}`);
  eq(MAX_TRIES, 3); eq(LOCK_MS, 5000);
});
```
- [ ] **Step 2: Run the tests.** Command: `bash "$S/run-tests.sh" "?only=terminal-gst&"` and `"?only=terminal-login&"`. Expected: FAIL, because the modules don't exist yet.
- [ ] **Step 3: Implement `gst` and `checkLogin`.** Compute the day of the year from `Date.UTC` differences, never from local getters.
- [ ] **Step 4: Run the tests.** Expected: PASS (4).

### Task 2: The screen model, the border and the logo

**Files:**
- Create: `src/terminal/screen.js`, `src/terminal/logo.js`
- Test: `tests/hub/terminal-screen.test.js`
- Modify: `tests/hub/index.html` (FILES += `'terminal-screen'`)

**Interfaces:**
- **Consumes:** nothing.
- **Produces:**
  - `type Tone = 'green' | 'dim' | 'red' | 'grey' | 'bright'`
  - `type Seg = [text: string, tone: Tone]`
  - `type Row = Seg[]`. The texts in a row join to exactly `cols` characters.
  - `TONES: Record<Tone, string>` (CSS colours). The colours are `green #3dff7f`, `dim #2fc463`, `red #ff6b4a`, `grey #b3beb8`, `bright #c8ffd9`, and `BG = '#020a05'`.
  - `grid(w: number, h: number, charW = 0.6): { cols, rows, font: number, cw: number, ch: number }`. `font` is `16` when `w >= 600`, otherwise `13`. `cw = font * charW` and `ch = round(font * 1.25)`. `cols = floor(w / cw)` and `rows = floor(h / ch)`.
  - `LOGO_BIG: Row[]`, `LOGO_SMALL: Row[]`, `pickLogo(cols: number): Row[]`. The big logo is returned when `cols >= 70`.
  - `compose({ cols, rows, clock, session, body }): Row[]`, where `body` is `Row[]` and `session` is `'none' | 'lain'`:
    - row 0 is the top border, with `COPPER-9 ADMIN NODE` on the left and `clock` on the right;
    - the last row is the bottom border, with the longest status that fits;
    - the side columns are `║`;
    - the logo sits right-aligned in rows 1 to n;
    - the body starts on the row after the logo and keeps its **last** lines that fit;
    - a body line longer than the inner width wraps.
  - `fitTail(text: string, width: number): string`. It returns the rightmost `width` characters, for an input line that is longer than the screen.
- **Status strings, longest first:**
  1. `node: copper9-admin · link: ok · session: ${s} · [ESC] exit`
  2. `copper9 · ok · ${s} · ESC`
  3. `ESC`
- When the top title and the clock don't both fit, the title becomes `C9`.

- [ ] **Step 1: Write the failing tests**
  - `screen: grid sizes`:
    - `grid(1280, 800)` gives `font` 16 and `cols` `Math.floor(1280/9.6)` (= 133).
    - `grid(375, 812)` gives `font` 13 and `cols` 48.
  - `screen: every row is exactly cols wide`. Loop over `[[133,40],[48,50],[70,30],[69,30],[30,12]]` × `charW` values `[0.55, 0.6, 0.62]` (via `grid`), compose with body lines of 0, 3 and 200 rows, and assert `row.map(s=>s[0]).join('').length === cols` for every row. *(Review focus 4)*
  - `screen: logo choice`:
    - `pickLogo(70) === LOGO_BIG` and `pickLogo(69) === LOGO_SMALL`.
    - Every logo row's text width is ≤ 46 (big) or ≤ 20 (small).
    - The logo text contains `JC`, `IN SPAAAACE!!!!` and the tones `red`, `green` and `grey`.
  - `screen: borders`:
    - Row 0 includes `COPPER-9 ADMIN NODE` and the clock at `cols` 133.
    - At `cols` 30, row 0 still includes the clock and starts the title as `C9`.
    - The last row includes `session: lain` at 133, `copper9 · ok · lain · ESC` at 48, and `ESC` at 16.
  - `screen: the body keeps its last lines and wraps long ones`:
    - With 200 numbered lines, the last body row before the border reads `line 199`.
    - A line of 300 `x` characters wraps into rows no wider than the inner width.
  - `screen: fitTail`:
    - `fitTail('a'.repeat(200)+'END', 10)` ends with `END` and has length 10.
    - `fitTail('abc', 10) === 'abc'`. *(Review focus 3)*
- [ ] **Step 2: Run the tests.** Command: `"?only=terminal-screen&"`. Expected: FAIL, because the module is missing.
- [ ] **Step 3: Implement `screen.js` and `logo.js`.** Draw the big logo as about 6 rows of block letters (`█ ▀ ▄`), in our own letterforms: "JC" then "Jenson", with "IN SPAAAACE!!!!" spaced underneath. The small logo is `JC Jenson` / `IN SPAAAACE!!!!`.
- [ ] **Step 4: Run the tests.** Expected: PASS (6).

### Task 3: The shell and the terminal controller

**Files:**
- Create: `src/terminal/shell.js`, `src/terminal/terminal.js`
- Test: `tests/hub/terminal-shell.test.js`, `tests/hub/terminal-flow.test.js`
- Modify: `tests/hub/index.html` (FILES += `'terminal-shell', 'terminal-flow'`)

**Interfaces:**
- **Consumes:** `checkLogin`, `MAX_TRIES`, `LOCK_MS` and `gst` from Task 1.
- **Produces:**
  - `run(line: string, ctx: { now: () => Date, user: string }): { out: string[], action?: 'clear' | 'logout' | 'exit' }`
  - `initTerminal(root: HTMLElement, opts: { now?, storage?, go?, onChange?, tick?, lockMs? }): Api`
    - `now` defaults to `() => new Date()`;
    - `storage` defaults to `sessionStorage`;
    - `go` defaults to `(u) => location.assign(u)`;
    - `onChange: () => void` is called on every visible change;
    - `tick?: () => void` is the key-click sound;
    - `lockMs` defaults to `LOCK_MS`.
  - `Api = { state(): 'login' | 'locked' | 'shell', body(): Row[], input(): { label: string, text: string }, session(): 'none' | 'lain', focus(): void, destroy() }`
- **DOM that `initTerminal` builds inside `root`:**
  - `form.term-form` with `label[for=termUser]` "login" and `input#termUser` (autocomplete `username`);
  - `label[for=termPass]` "password" and `input#termPass` (type `password`, autocomplete `current-password`);
  - `label[for=termCmd]` "Command" and `input#termCmd`;
  - all inputs have `autocapitalize=off`, `autocorrect=off` and `spellcheck=false`;
  - `div.term-log[role=log][aria-live=polite]`, visually hidden.
- **Behaviour:**
  - Only the active field is enabled and visible to assistive technology.
  - `pointerdown` on `root` focuses the active field.
  - Esc with text in the field clears it; Esc with the field empty calls `go('./#terminal')`.
  - Session key: `'vc-term-session'`.

- [ ] **Step 1: Write the failing tests**
  - `shell: commands`:
    - `help` lists `help date whoami clear logout exit`.
    - `whoami` → `['lain']`.
    - `date` includes `GST 12026.345` (with a fixed `now`).
    - `clear` → `action:'clear'`, `logout` → `'logout'`, `exit` → `'exit'`.
    - `'  '` → `out: []`.
    - `kubectl get pods` → `['kubectl: command not found']`.
  - `flow: wrong login`:
    - Set `#termUser` to `lain` and `#termPass` to `nope`, then submit the form.
    - `body()` text includes `ACCESS DENIED`.
    - `#termPass.value === ''` and focus is on `#termUser`.
    - The log includes `ACCESS DENIED` and never `nope`.
  - `flow: three wrong tries lock for lockMs`:
    - With `lockMs: 60`, after 3 failures `state()==='locked'`, the body includes `TOO MANY ATTEMPTS · RETRY IN`, and both inputs are disabled.
    - After 80 ms, `state()==='login'`.
  - `flow: right login`:
    - Submitting `lain` / `copper9` gives `state()==='shell'`.
    - The body includes `ACCESS GRANTED · WELCOME, LAIN`.
    - `storage.getItem('vc-term-session')==='lain'` and `input().label==='lain@copper9:~$'`.
  - `flow: autofill`:
    - Set both values with no key events and dispatch a single `submit`; it logs in.
    - Setting `#termUser.value='la'` and dispatching `input` gives `input().text==='la'`. *(Review focus 1)*
  - `flow: the password shows as stars`: typing `copper9` into `#termPass` gives `input().text === '*******'`.
  - `flow: logout and reload`:
    - `logout` returns to `login`, clears the stored session and the session line becomes `none`.
    - A fresh `initTerminal` with `vc-term-session='lain'` already stored starts in `shell`.
  - `flow: tapping the screen focuses the field`: `pointerdown` on `root` moves focus to the active input. *(Review focus 2)*
  - `flow: Esc`:
    - Esc in the command field holding `abc` clears it and doesn't call `go`.
    - Esc in the empty field calls `go('./#terminal')`.
    - The command `exit` calls `go('./#terminal')`.
- [ ] **Step 2: Run the tests.** Command: `"?only=terminal-shell&"` and `"?only=terminal-flow&"`. Expected: FAIL, because the modules are missing.
- [ ] **Step 3: Implement `shell.js` and `terminal.js`.**
  - The body is a list of `Row`s built from `[text, tone]` lines:
    - the banner lines in `bright`;
    - messages in `green`;
    - DENIED and lockout lines in `red`;
    - the prompt line itself is not in the body: `input()` carries it.
  - The lock countdown updates every second.
- [ ] **Step 4: Run the tests.** Expected: PASS (10).

### Task 4: The page, the CRT and the sound

**Files:**
- Create:
  - `Terminal.html`
  - `src/terminal.js` (entry)
  - `src/terminal/paint.js`
  - `src/terminal/crt.js`
  - `src/terminal/hum.js`
  - `src/styles/terminal.css`
- Modify: `vite.config.js` (`terminal: resolve(root, 'Terminal.html')`) and `tests/hub/index.html` (FILES += `'terminal-page'`)
- Test: `tests/hub/terminal-page.test.js`

**Interfaces:**
- **Consumes:**
  - `grid`, `compose`, `pickLogo`, `TONES`, `BG` and `fitTail` from Task 2;
  - `initTerminal` from Task 3;
  - `gst` from Task 1;
  - `initSound({ ambience })` from `src/modules/sound.js`.
- **Produces:**
  - `paint(ctx: CanvasRenderingContext2D, rows: Row[], g: Grid, input: { label, text }, cursorOn: boolean): void`. It draws the prompt line on the first free body row.
  - `createCrt(canvas: HTMLCanvasElement, source: HTMLCanvasElement, { reduced: boolean, gl?: boolean }): { mode: 'gl' | 'flat', draw(t: number): void, resize(): void, destroy(): void }`
    - It's built on Three.js: `new THREE.WebGLRenderer({ canvas })`, an `OrthographicCamera(-1, 1, 1, -1, 0, 1)`, and a `Mesh(PlaneGeometry(2, 2), ShaderMaterial)` sampling `CanvasTexture(source)`.
    - `draw` sets `texture.needsUpdate` when the source changed, then calls `renderer.render`.
    - A failed `WebGLRenderer` constructor (no WebGL) gives the flat mode.
  - **Import map:**
    - `Terminal.html` and `tests/hub/index.html` both carry `<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js"}}</script>`, the same URL as `RockyMountains.html`.
    - The test page needs it because `terminal-page.test.js` imports `crt.js`; that import map is an additive edit.
  - `crtHum(AC: AudioContext, out: AudioNode): { start(), stop(), setPlace() }`
- **Page markup** (`Terminal.html`):
  - `<html data-theme="night">`, without the theme head script;
  - `<main class="term">`, containing `<div class="term__screen" id="termScreen"><canvas id="termCrt" aria-hidden="true"></canvas></div>`;
  - `<footer class="term__panel">`, containing:
    - `<a class="term__exit" href="./#terminal">⏻ Exit</a>`;
    - `<button class="icon-btn sound-btn" id="soundToggle" …>` (copied from `index.html`);
    - `<p class="term__credit mono">` with the credit;
  - stylesheets `tokens.css`, `sections.css` and `terminal.css`;
  - the module `src/terminal.js`;
  - `<title>Admin terminal · VisitCOLORADO</title>`.
- **CRT constants:**
  - barrel distortion `k = 0.12`;
  - scanlines: every 2 device pixels, 18% darker;
  - glow: a 5-tap blur mixed at `0.25`;
  - vignette: the corner multiplier stays ≥ `0.82` inside the logo's box;
  - flicker: ±1.5%;
  - rolling band: 8 s per pass;
  - power-on: 500 ms.
- **Entry behaviour:**
  - The first draw waits for the font, using `document.fonts.load('16px "JetBrains Mono"')` raced against 1.5 s.
  - It measures `charW` with `measureText('M').width / font`.
  - It relayouts on `resize` and `visualViewport.resize`.
  - The loop runs at 30 fps while it isn't reduced motion and the page is visible. Otherwise it draws only on `onChange`.
  - The cursor blinks every 530 ms, and stays on with reduced motion.

- [ ] **Step 1: Write the failing tests**
  - `page: Terminal.html is the terminal`:
    - Fetch and parse the page.
    - `html[data-theme="night"]`, `#termScreen canvas[aria-hidden="true"]`, `a.term__exit[href="./#terminal"]` and `#soundToggle` exist.
    - The credit text equals the spec copy.
    - There is no `<script>` that mentions `rm-theme`.
  - `page: vite builds Terminal.html`: `vite.config.js` matches `/terminal:\s*resolve\(root,\s*'Terminal\.html'\)/`.
  - `page: the CRT falls back to flat`:
    - `createCrt(c, src, {reduced:true, gl:false}).mode === 'flat'`, and `draw(0)` doesn't throw.
    - With WebGL available, `mode === 'gl'`.
    - After `c.dispatchEvent(new Event('webglcontextlost'))`, `mode === 'flat'`. *(Review focus 5)*
  - `page: paint fills the canvas`:
    - Paint a composed 48×20 screen.
    - A pixel inside the first border character isn't `BG`, and the top-left pixel of the canvas is `BG`.
  - `page: the hum`: `crtHum(new OfflineAudioContext(1, 4410, 44100), dest)` returns `start`, `stop` and `setPlace`, and `start()` doesn't throw.
- [ ] **Step 2: Run the tests.** Command: `"?only=terminal-page&"`. Expected: FAIL.
- [ ] **Step 3: Implement the page.** The flat mode copies the source canvas, and CSS adds scanlines and a vignette (`.term__screen.is-flat::after`).
- [ ] **Step 4: Run the tests.** Expected: PASS (5).
- [ ] **Step 5: Look at it.**
  - Capture with `shot.ps1` at 1280×800 and 375×812: the login screen, a wrong login and the shell after logging in.
  - Fix anything that's clipped or that scrolls sideways.
- [ ] **Step 6: Measure contrast on the WebGL output.**
  - Read pixels from the CRT canvas with `preserveDrawingBuffer` in test builds, or read the capture PNG.
  - Measure the border text, the prompt, and each logo tone against the pixels beside it.
  - Expected: every value ≥ 4.5. Otherwise, adjust the vignette or the tones and measure again.

### Task 5: The computer on the hub

**Files:**
- Create: `src/hub/term.js`
- Modify:
  - `index.html`: a new `<section class="vc-term" id="terminal" aria-labelledby="termTitle">` between `</section>` of `#doors` and `<footer class="band vc-band"`;
  - `src/styles/hub.css`: a `.vc-term` block;
  - `src/hub.js`: `initTermDoor(document.querySelector('.vc-term__pc'), { reduced })`;
  - `tests/hub/index.html` (FILES += `'terminal-entry'`).
- Test: `tests/hub/terminal-entry.test.js`

**Interfaces:**
- **Produces:** `initTermDoor(link: HTMLAnchorElement, { reduced: boolean, go?: (href: string) => void, ms?: number }): { destroy() }`. `ms` defaults to `450`. The overlay is a `div.vc-term-zoom[aria-hidden=true]`, appended to `body`.
- **Markup:**
  - `h2#termTitle.sr-only` "Admin terminal";
  - `a.vc-term__pc[href="Terminal.html"][aria-label="Admin terminal, a fan-made game"]`, containing `pre.vc-term__art[aria-hidden=true]` (the original ASCII computer) with `span.vc-term__glass` (the screen, where the cursor blinks);
  - `p.vc-term__cap.mono` with `> admin terminal · a fan-made game`.

- [ ] **Step 1: Write the failing tests**
  - `entry: the computer sits between the doors and the footer`:
    - Parse `index.html`.
    - `#terminal`'s previous element sibling is `#doors`, and its next one is `footer.vc-band`.
    - The link's `href` is `Terminal.html` and its `aria-label` is `Admin terminal, a fan-made game`.
    - The caption text matches the spec.
    - The art has at least 9 lines and at most 16 columns, and doesn't include `apple`.
  - `entry: a plain click zooms, then goes`:
    - With `ms: 30`, dispatch a cancelable click.
    - `defaultPrevented` is true and `.vc-term-zoom` exists.
    - After 60 ms, `go` was called once with `'Terminal.html'`.
  - `entry: reduced motion and modified clicks are left alone`:
    - `reduced: true`: the click isn't prevented and there's no overlay.
    - `ctrlKey`, `metaKey`, `shiftKey` or `button:1`: the click isn't prevented.
- [ ] **Step 2: Run the tests.** Command: `"?only=terminal-entry&"`. Expected: FAIL.
- [ ] **Step 3: Implement the markup, `term.js` and the styles.**
  - The art uses the hub's `--ink` and `--paper` variables. The cursor blinks only under `:hover` / `:focus-visible` and when motion is allowed.
  - The band is centred, with padding similar to the doors section.
- [ ] **Step 4: Run the tests.** Expected: PASS (3).
- [ ] **Step 5: Check the hub didn't move.**
  - Run the round-3 overlap sweep (`radio-geo.ps1`, copied) and the hub contrast run (`contrast-run.ps1`) in all four looks.
  - Expected: no overlap and no sideways scroll, and the new caption is ≥ 4.5.

### Task 6: The whole thing

- [ ] **Step 1: Full suite.** Run `bash "$S/run-tests.sh"`. Expected: `ALL PASS <previous 91 + new>`.
- [ ] **Step 2: Routes.** Load the hub, go to the terminal, then use Exit to go back, in headless Edge. Expected: no console errors, and the hub lands on `#terminal`.
- [ ] **Step 3: Self-review.** Review the whole change against the spec, then report the rulings and deferred minors.
- [ ] **Step 4: Notes.** Add a "Terminal game, phase 1" section to the hand-over note (`visitcolorado-hub.md`), with the files, the decisions and what wasn't checked.
