# Terminal power-on, boot screen, sounds and CRT refresh — design

Approved by the user on 2026-12-11.

## Intent

The admin terminal (`Terminal.html`) should start like an old machine:
- a power-on press;
- a 10-second boot log;
- the user's own sounds: start-up, a background loop, key clicks, and a planet loop inside `cyn.bat`;
- a visible old-CRT refresh effect on the terminal screen.

The user supplied the four sounds in `Downloads/sounmds/`:
- `terminal-start-up.mp3`, 16 s;
- `terminal-background-loop.mp3`, 53 s;
- `click.mp3`, under 1 s;
- `planet-background.mp3`, 54 s.

## Goals

- **Power-on gate.** The page opens on a dark screen with a blinking `[ PRESS ANY KEY OR CLICK TO POWER ON ]`.
  - The first click or key turns the site's sound on (browsers block sound until such a press) and runs the existing CRT switch-on.
  - It plays `terminal-start-up` and starts the boot.
  - Escape, Tab and modifier keys do not power on; Escape still leaves the page.
- **Boot screen, 10 s, on every open of the page.** It runs before the login, and also when a saved session resumes.
  - Lines of a boot log appear one after another from the top down. The screen scrolls once it is full.
  - Any key or click skips straight to the login or shell, and also stops the start-up sound.
  - With reduced motion, the lines appear all at once (no flow); a key or click, or 2 s, moves on.
- **Sounds.** They are decoded with Web Audio and routed through the existing mixer buses, so the sliders apply.
  - `terminal-start-up` plays once at power-on and carries past the boot into the login. A skip stops it. It replaces the synthesized warm-up whine. Bus: Soundscape (`scene`).
  - `terminal-background-loop` loops while the terminal is shown. It replaces the synthesized 60 Hz hum, and fades out while `cyn.bat` is open and back in after. Bus: `scene`.
  - `click` plays on every key typed in the terminal (the boot, login and shell fields). It replaces the synthesized typing tick. Bus: Clicks & chimes (`ui`). The site's usual hover and button sounds stay as they are.
  - `planet-background` loops inside the `cyn.bat` view in place of the synthesized space drone. The vooms, rumble and rise stay on top. Bus: Space (`space`).
- **CRT refresh effect, on the terminal screen only** (power prompt, boot, login, shell).
  - A clearly visible refresh bar rolls down the screen about every 2–3 s, like filming an old CRT.
  - A light flicker is kept far below flash thresholds: under 10% luminance change, so not a flash under WCAG 2.3.1.
  - Both are off with reduced motion. The `cyn.bat` view keeps its own glass look.

## Non-goals

- New shell commands. The user confirmed the commands work.
- Changing the site-wide hover and button sounds.
- Sound before the visitor's first press. Browsers forbid it.

## Constraints

- Shared files take additive edits only: `src/modules/*`, `src/ascii/*`, `src/walk/*`, `src/three/*`, `tokens.css`, `base.css`, `sections.css`, `src/styles/mixer.css`.
- Never write `rm-theme`, `rm-season`, `rm-unit` or `rm-mix` from code or tests. Tests never write `rm-picture`.
- Keep audio silent in tests: OfflineAudioContext or fakes only.
- Contrast ≥ 4.5:1. No sideways scroll at 375 px. Reduced motion turns motion off.
- Code comments are one short line. Nothing is committed. Nothing is downloaded. The sound files are copied from the user's folder only.
- The sounds go in `Assets/Sounds/`, never `Assets/Terminal/` (that folder is the terminal's own file list).

## Approaches

- **Sound.**
  - Chosen: decode with Web Audio into buffers, and play them through the mixer buses.
  - Rejected: `<audio>` elements, which bypass the mixer volumes. Synthesizing, which ignores the user's files.
- **Boot text.**
  - Chosen: draw it in the existing screen pipeline (compose → paint → CRT shader), so the CRT look and the refresh bar cover it.
  - Rejected: a separate DOM overlay, which would miss the CRT effects.
- **Refresh bar.** Chosen: put it in the existing CRT shader (`crt.js`) next to today's faint band.

## Left to the builder

- The boot log's exact wording, within the sketch the user approved: a COPPER-9 / JC JENSON header, BIOS, CPU, memory test, mounting `/home/darkxwolf17`, link, and starting the secure shell.
- Line timing within the 10 s.
- Fade lengths.
- The bar's exact shape and the flicker rate, within the limits above.

## Built (2026-12-12)

Everything above is built and was checked live in headless Edge with audio muted. Full test suite: ALL PASS 254.

**New modules:**
- `src/terminal/boot.js`: the gate and boot timing, plus the boot screen's rows.
- `src/terminal/scape.js`: fetches and decodes the tapes, and plays the start-up, the loop and the clicks.

**Changed:**
- `src/terminal.js`: the gate, the boot, and the terminal starting after the boot.
- `src/terminal/crt.js`: the refresh bar.
- `src/terminal/cosmos.js` and `singularity.js`: the planet bed.
- `src/terminal/terminal.js`: Enter clicks.
- `src/styles/terminal.css`: `.term-boot`.

**Rulings:**
- The refresh bar is applied after the colour clamp. A lit screen is already saturated before the clamp, so dimming there would not show.
- One boot line is red ("planetary core readings unstable"), to tie in the Copper 9 story.
- **Levels keep the files' own balance.** Measured RMS: loop 0.015, start-up 0.019, planet 0.18; the click peaks at 0.22.
  - The loop and the start-up are raised ×2.
  - The click is raised ×1.5.
  - The planet bed is set to 0.4, ranging 0.25–0.6 by distance.
- Before the press, the power screen shows at full brightness. The switch-on line plays at the press.
- During the boot, Escape skips like any other key. On the gate, Escape leaves.
- Held-key repeats never skip the boot. This was found in self-review and is covered by a test.
- `?quick` and `<html data-quick>` skip the gate and the boot. Tests use them so that no real audio starts.

**Deferred minors:**
- If the visitor turns sound off on the power screen, the power press turns it back on.
- The four tapes (about 3 MB) are fetched on every non-quick open, before any press.
- Volumes were set from measurements, not by listening.
- The flat fallback screen (no WebGL) has no refresh bar; it never had the CRT effects.
- Boot text near the top-left corner bends with the existing barrel curve.
