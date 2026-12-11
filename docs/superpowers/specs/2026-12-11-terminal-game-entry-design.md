# Terminal game, phase 1: the way in and the CRT login (design)

## Intent

The user is starting a new game: running a Kubernetes server, played in the browser. Phase 1 covers only two things:
- how you get to the game;
- the screen it plays on.

The Kubernetes part comes later. In the user's words: "lets attack the idea of how to get to the game and the game plays before we get to the kubernetes part".

The look is the site's 8-bit ASCII style, and the green terminal is the game's permanent theme.

## What the user decided

- **The way in:** a small ASCII-art old all-in-one computer, a compact one like the old Macs. It sits on the hub "under the doors just above the wonder text", which means between "The doors" and the "All wonder, one state" footer. Activating it opens the game page.
- **The game page:** a full-screen CRT with a fisheye effect, green text, terminal-looking, in the ASCII 8-bit style.
- **Login:** an admin prompt where username `lain` and password `copper9` are the only correct login.
- **The frame:** for now, a border with basic elements:
  - a clock in "galactic standard" time;
  - the user's 4th image ("JCJenson IN SPAAAACE!!!!") as an ASCII logo at the top right.
- **Playback approved** ("Looks right"):
  - **The way in:** the caption, the zoom into the screen, and a computer that follows the hub's day/night colours.
  - **The page:** it is always green on black. Its name is `Terminal.html`.
  - **Clock:** the GST format below.
  - **Logo:** our own lettering, in three colours.
  - **Login:** the behaviour on success and on failure, and a placeholder prompt after login.
  - **Sound:** it plays only when the page's sound is on.
- **Approach:** I proposed the WebGL screen. The user then asked whether a stronger library would be better, and chose **Three.js** (see Approaches).

## Goals

1. The hub shows the computer in its own band between the doors and the footer. It's a real link to `Terminal.html`, and it works by keyboard and with a screen reader.
2. `Terminal.html` shows the following:
   - A curved CRT screen with a fisheye, scanlines, glow, vignette and a light flicker.
   - A drawn border carrying the GST clock, a status line and the logo at the top right.
   - A login that accepts only `lain` / `copper9`.
3. After you log in, a placeholder prompt shows that the frame works. It has a handful of commands and no game yet.

## Non-goals (phase 1)

- Anything about Kubernetes: no nodes, pods or game state.
- Accounts, a server, or real security. The login is part of the game, checked in the page.
- Saving anything except "logged in" for the current tab.
- Theme or season variants of the terminal.

## Anti-goals (a failure even if it works)

- **A traced or copied logo.** The JC Jenson logo is artwork from the show Murder Drones (GLITCH), so we draw the words in our own ASCII letters.
- **The Getty photo used as an asset.** The user's first image is a watermarked stock photo; it's only a guide to the shape. The ASCII computer is original and has no Apple logo.
- **A fisheye that breaks typing.** Keyboard users, screen readers, password managers and phone keyboards must all still work.
- **A page that looks broken at 375px**, or that scrolls sideways.
- **Motion that ignores reduced motion.**

## Constraints

These carry over from the project:
- Commit nothing and download nothing; that includes fonts. JetBrains Mono is already at `Assets/Fonts/JetBrainsMono-Regular.woff2`.
- Shared files take additive edits only: `src/modules/*`, `src/ascii/*`, `src/walk/*`, `src/three/*`, `tokens.css`, `base.css` and `sections.css`.
- Never write `rm-theme`, `rm-season`, `rm-unit` or `rm-mix`.
- New sounds go through `initSound({ ambience })` or the mixer.
- Text contrast is ≥ 4.5:1, measured on the final picture, after the CRT effects.
- Node and Python aren't installed. The tests run in the browser runner (`tests/hub/`).

## Approaches considered

0. **Three.js (chosen by the user).**
   - This is the same screen as option 1, but the CRT pass runs on Three.js.
   - Three.js is already a dependency (0.187.0, used by the Rockies and Pikes Peak 3D). The page loads it through the same import map, from jsDelivr, so nothing new is downloaded or installed.
   - The renderer is a `WebGLRenderer` with an orthographic camera. A full-screen quad uses a `ShaderMaterial` that samples a `CanvasTexture` of the text canvas.
   - It costs about 700 KB of library for one rectangle. It pays off if the game goes 3D later.
   - The other options weighed: plain WebGL (lightest), PixiJS with its CRT filter (a new download), xterm.js (a real terminal, kept in mind for the Kubernetes phase), and WebGPU (no gain for 2D, and patchier on phones).
1. **WebGL screen (first proposal).**
   - The terminal (text, border, logo, clock) is drawn into a hidden 2D canvas.
   - A WebGL fragment shader bends it with barrel distortion and adds scanlines, glow, vignette and flicker.
   - Real form fields sit over the screen invisibly, and take typing, screen readers and password managers.
   - It's the only option where the text itself curves, and it matches how the hub draws its ASCII map on canvas.
2. **SVG displacement filter on normal page text.** Less code, but warped text goes blurry, Safari handles it poorly, and the caret and clicks stop lining up with the picture.
3. **CSS only:** a rounded screen with shadows and scanline stripes. It's crisp and cheap, but nothing bends, so it isn't a fisheye.

## The design

### 1. The computer on the hub

**Where:** a new band in `index.html` between `</section>` (the doors) and the footer band. It is a `<section class="vc-term" id="terminal" aria-labelledby="termTitle">`, with a visually hidden heading "Admin terminal".

**What it shows:**
- One link, `<a class="vc-term__pc" href="Terminal.html">`, containing an original ASCII drawing in a `<pre aria-hidden="true">`. The drawing is a compact all-in-one: about 14 columns by 11 rows, with the screen, the floppy slot, the base, a keyboard below and a mouse on a cord. I'll draw it from scratch.
- The link's text for screen readers is "Admin terminal, a fan-made game".
- A visible caption below: `> admin terminal · a fan-made game`.

**Look:**
- It's drawn in the hub's ink on paper, so it follows day/night and season through the hub's existing CSS variables, like the rest of the hub.
- The screen area of the drawing is a `<span>` that shows a blinking `_` cursor when the link is hovered or focused. With reduced motion the cursor shows but stays still.
- The faded map texture (`vc-under`) continues behind it, as it does behind the doors.

**Click:**
- A plain left click (no modifier keys, no middle click) plays the zoom: a fixed overlay starts at the screen rectangle of the drawing and grows to fill the window over about 450 ms. It goes from black, to a thin green power-on line, to full. Then it navigates.
- Reduced motion, or a click with a modifier key, uses the normal link.
- The overlay is `aria-hidden`.
- Module: `src/hub/term.js`, which exports `initTermDoor(link, { reduced, go })`. `go` defaults to `location.assign` and is injected in tests.

### 2. The page, `Terminal.html`

**Structure:**
- The page is a dark casing that fills the window, holding the curved screen and a thin front panel below it, like a monitor's chin.
- **The screen** is a `<canvas>`, `aria-hidden`, showing the WebGL output. Under it, in the same box, is a form layer (see the Accessibility section).
- **The front panel** holds real HTML controls, which are not curved:
  - "⏻ Exit" (a link to `./#terminal`);
  - the sound toggle (`#soundToggle`; the shared mixer adds its button beside it);
  - the credit: "fan-made · JC Jenson and Copper 9 are from Murder Drones (GLITCH)".
- **Styles:**
  - `tokens.css` and `sections.css` load for the shared buttons and the mixer dialog. The page's `<html>` is fixed at `data-theme="night"` and never reads `rm-theme`.
  - The page's own styles are in `src/styles/terminal.css`.
  - The entry is `src/terminal.js`, added to `vite.config.js` as `terminal: resolve(root, 'Terminal.html')`.
- **Title:** "Admin terminal · VisitCOLORADO".

**The text grid** (`src/terminal/screen.js`):
- It's a fixed-pitch grid in JetBrains Mono.
- The cell size comes from the screen size: about 16px tall on desktop and about 13px at 375px wide. Columns and rows are whatever fits.
- It redraws only when something changes: a clock tick, the cursor blinking, typing, or a resize.

**The border** is drawn into the grid with box characters:
- **Top edge:** `COPPER-9 ADMIN NODE` on the left and `GST 12026.345 · 14:32:07` on the right.
- **Bottom edge:** `node: copper9-admin · link: ok · session: none|lain · [ESC] exit`. It shortens to fit when there are fewer columns.

**The logo, top right** (`src/terminal/logo.js`):
- It's our own block lettering of "JC Jenson", with "IN SPAAAACE!!!!" under it.
- "JC" is rust red, "Jenson" is bright green, and "IN SPAAAACE!!!!" is dim chrome grey.
- There are two sizes:
  - a big one (block letters, about 6 rows);
  - a compact one (2 rows of plain letters), used when the grid has fewer than about 70 columns.
- All three colours must reach ≥ 4.5:1 on the final picture.

**The clock** (`src/terminal/gst.js`):
- `gst(date)` returns `GST <year+10000>.<day of year, 3 digits> · <HH:MM:SS UTC>`.
- It uses UTC everywhere, so it shows the same time for everyone. For example, 11 Dec 2026 14:32:07 UTC is `GST 12026.345 · 14:32:07`, and in a leap year 31 December is day 366.
- It ticks every second.

**The CRT** (`src/terminal/crt.js`), a Three.js `ShaderMaterial` pass over the text canvas:
- **Barrel distortion:** about 0.12, with a rounded black mask outside the curved edge.
- **Scanlines:** one dark line every 2 device pixels, about 18% darker.
- **Glow:** a cheap blur of the text, added on top at low strength.
- **Vignette:** dark corners. It's kept light enough that the top-right logo still passes contrast.
- **Flicker:** brightness wobbles by about ±1.5%, and a faint bright band rolls slowly down the screen. Both are off with reduced motion, which leaves a still, curved screen.
- **Rendering:** about 30 fps while flicker runs (it pauses when the tab is hidden). With reduced motion it renders only on change.
- **Without WebGL:** the text canvas shows flat, with CSS scanlines and a vignette on top.
- **Power-on on arrival:** a 500 ms CRT turn-on (a dot, then a line, then the full screen), unless reduced motion is on.

### 3. The login

**Screen text:**
```
SECURE TERMINAL v0.1
WARNING: AUTHORISED ADMINISTRATORS ONLY

login: _
password: _
```

**The form layer:**
- A real `<form>` with `<input id="termUser" autocomplete="username">` and `<input id="termPass" type="password" autocomplete="current-password">`.
- Both have `<label>`s, `autocapitalize="off"`, `autocorrect="off"` and `spellcheck="false"`.
- The fields are transparent (opacity 0) and sit over the screen. Clicking or tapping anywhere on the screen focuses the active field, and on phones that brings up the keyboard. The font size is 16px so iOS doesn't zoom.
- What you type is drawn on the screen with a block cursor. The password is drawn as `*` characters.

**How it checks** (`src/terminal/login.js`, `checkLogin(user, pass)`):
- The username is trimmed and must equal `lain` exactly. The password must equal `copper9` exactly.
- Enter on the username moves to the password. Enter on the password submits.

**Wrong login:**
- The screen shows `ACCESS DENIED`. The password is cleared and focus goes back to `login:`.
- After 3 wrong tries in a row, the screen shows `TOO MANY ATTEMPTS · RETRY IN 5` and counts down, and the fields refuse input for those 5 seconds. *(my call: it's in keeping with a secure terminal and costs little)*

**Right login:**
- The screen shows `ACCESS GRANTED · WELCOME, LAIN`. The session line becomes `session: lain`, and the shell prompt appears.
- `sessionStorage['vc-term-session'] = 'lain'`, so a reload in the same tab stays logged in.
- `logout` clears it.

### 4. The placeholder shell

- **Prompt:** `lain@copper9:~$`. The command field is a real `<input aria-label="Command">`.
- **Commands** (`src/terminal/shell.js`, `run(line, ctx)` returns output lines):
  - `help` lists the commands;
  - `date` shows GST and local time;
  - `whoami` prints `lain`;
  - `clear` clears the screen;
  - `logout` goes back to the login;
  - `exit` goes to the hub.
- Anything else prints `<cmd>: command not found`.
- The output scrolls, keeping only the most recent lines that fit.

### 5. Keyboard, screen readers and phones

- **Screen readers:**
  - A visually hidden `role="log"` region mirrors each new screen line: the banner, `ACCESS DENIED`, `ACCESS GRANTED`, and command output.
  - The clock isn't announced every second. It's in the hidden text once, as "Galactic Standard Time", and updates silently.
  - What you type isn't mirrored to the log (the fields speak for themselves), and the password never is. *(my call)*
- **Font loading:** the first draw waits for JetBrains Mono, for at most 1.5 s, as the hub does, so the grid isn't measured with a fallback font. *(my call)*
- **Esc:** with text in the field, Esc clears the field. With the field empty, Esc exits to the hub. *(my call, so a reflex Esc doesn't throw you out mid-typing)*
- **Focus:** the active field always has focus while the page is in front. The front panel's controls come after it in tab order.
- **Phones:** when the on-screen keyboard opens, the screen relayouts to the smaller viewport (`visualViewport`), so the prompt stays visible.
- **No sideways scroll** at 375px. The compact logo and the short status line apply when there are fewer than about 70 columns.

### 6. Sound

- **Setup:** `src/terminal.js` calls `initSound({ ambience: crtHum })`.
- **`crtHum`** (`src/terminal/hum.js`) is a quiet mains hum plus a short rising whine when sound turns on. It goes through the mixer's "Soundscape" slider.
- **Key clicks** use the shared `sound.tick()` on the "Clicks & chimes" slider.
- **Defaults:** sound is off until the panel's sound button is pressed, as on every other page. Tests use `makeContext`-style injection and stay silent.

### 7. Tests (browser runner)

These are new files in `tests/hub/`, added to FILES:
- **`terminal-gst`:** the example date, zero-padding (day 001, 00:00:00), the leap-year day 366, and that it uses UTC rather than local time.
- **`terminal-login`:**
  - `checkLogin` accepts the right pair and a username with spaces around it.
  - It refuses `Lain`, `lain `+wrong, an empty username, `copper9 ` with a trailing space, and a swapped pair.
  - With the page controller driven through its fields (no WebGL, an injected clock and storage): a wrong login shows ACCESS DENIED and clears the password; three wrong tries lock for 5 s; a right login shows ACCESS GRANTED, stores the session and shows the prompt; `logout` returns to the login and clears the session; a reload with the session goes straight to the prompt.
- **`terminal-shell`:** each command's output, an unknown command, `clear`, and output trimming.
- **`terminal-layout`:**
  - The grid size at 1280×800 and 375×812.
  - The big logo above about 70 columns and the compact one below.
  - Every border line exactly fits the column count.
  - The status line shortens.
- **`terminal-entry`:**
  - `index.html` has `a.vc-term__pc[href="Terminal.html"]` between `#doors` and the footer, with a screen-reader name.
  - `initTermDoor` plays the zoom and then calls `go` on a plain click. With reduced motion or a modifier key it leaves the click alone.
  - `vite.config.js` has the terminal input.

**Checks outside the tests:**
- headless captures at 1280×800 and 375×812;
- contrast measured on the WebGL output (border text, prompt and the three logo colours);
- no console errors;
- no sideways scroll;
- the hub's overlap sweep, so the new band doesn't disturb the doors or the footer.

## Left to the builder

- The exact ASCII art for the computer and the logo, within the rules above.
- Shader constants, as long as contrast holds.
- Exact cell sizes and the column breakpoint.

## Changes after the first look (2026-12-11, from the user)

- **Hub computer:** the caption ("> admin terminal · a fan-made game"), the sr-only heading and the section are gone.
  - The computer is now `a.vc-term#terminal` inside `#doors`, after the list, with the label "Admin terminal".
  - It is absolutely placed on the right of the empty band under the doors (the doors' bottom padding plus the footer's `--sec-space` margin) and centred in it, so the page is exactly as long as before.
  - The art is 6–9px, sized from that band.
  - `scroll-margin-block: 45vh`, so Exit (`./#terminal`) lands with it mid-screen.
- **Terminal screen:** no longer one flat black. The shader adds:
  - a dim green lit-phosphor glow, strongest in the middle;
  - scanlines every 3 CSS px across the whole glass;
  - a faint grain, which holds still with reduced motion;
  - a soft glass reflection at the top left;
  - a dark bezel outside the curve.
  The flat fallback gets the same in CSS. Red became `#ff876a` to keep 4.5:1 on the lit glass.
- **Second look (same day):**
  - The hub computer sits in a small square framed like the door cards, on the right edge of the doors' column.
  - The CRT effects are made plainly visible: dark scanlines through the letters, a phosphor glow, a colour fringe toward the edges, and a stronger rolling band.
  - The credit line under the terminal ("fan-made · JC Jenson and Copper 9 are from Murder Drones (GLITCH)") is removed at the user's request.
