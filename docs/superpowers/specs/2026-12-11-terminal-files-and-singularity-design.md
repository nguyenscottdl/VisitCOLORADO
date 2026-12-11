# Terminal game, phase 2: a files folder, ls/cd/cat/open/run, and cyn.bat (the singularity)

Date: 2026-12-11 · Builds on `2026-12-11-terminal-game-entry-design.md` (phase 1).

## Intent

The admin terminal on `Terminal.html` becomes a small machine with a home folder.
- The user drops any files into a folder in the site's source. The terminal can list them, read text files, view images through an ASCII filter, and run `.bat` files.
- `cyn.bat` launches the game itself. It opens full screen behind a glass frame: a golden, tilted black hole spinning in the galaxy, pulling rock and dust into its horizon, all drawn in ASCII characters.
- The overall goal is still the browser Kubernetes-server game. This phase is the machine and its launch screen; the Kubernetes part comes later.

The user's words: "the function ls and cut and run … a folder in the sites source, where I can create all the files I want … a text reader, a image opener that opens ascii filter images, and a file called cyn.bat that will launch the game opening a full screen with a glass effect border, with a golden yellow tilted black hole spinning in the galaxy … fill almost half of the visible space … spinning and getting things into the horizon". Reference 1 sets the colours: white-gold core, golden yellow, orange, deep red-brown, dark rock against glow. Reference 2 sets the shape: an edge-on disk whose far side bends over and under the hole. The user wants it "a bit tilted towards the screen".

## Goals

- A home folder at `Assets/Terminal/`, inside the site's source. The user creates files and subfolders there; new files show up in `ls` after a reload, with no list to keep by hand.
- Commands: `ls [path]`, `cd [path]`, `cat <file>`, `open <image>`, `run <file.bat>`, plus the phase-1 commands. `help` lists them all.
- Text reader: `cat` prints a text file into the terminal, with scrollback (PageUp/PageDown and the mouse wheel) so long files can be read.
- Image opener: `open` draws a picture in the terminal as ASCII, in the CRT's greens.
- `run cyn.bat` reads the batch file and starts the singularity view: full screen, a glass frame, and an ASCII black hole with real light-bending.

## Non-goals

- Writing files from the terminal (`touch`, `echo >`, an editor). A static site cannot write into its own source folder.
- The Kubernetes game. Sound in the singularity view. A real batch-file language: only the few lines listed below are understood.
- Showing the singularity anywhere but `Terminal.html`.

## Anti-goals (failure even if it "works")

- A photo-real black hole. The user chose ASCII.
- A list file the user has to edit by hand to make `ls` see new files.
- Breaking any phase-1 behaviour:
  - the login;
  - Esc to exit;
  - the CRT and its flat fallback;
  - contrast ≥ 4.5:1 on terminal text, measured on the final WebGL output;
  - reduced motion;
  - no sideways scroll at 375px.

## Constraints (standing rules)

- Commit nothing, deploy nothing, download nothing.
- Python and Node are not installed here, so the Vite parts cannot be run on this machine (see Testing).
- Code comments are one short line saying what the code does.
- Shared files take additive edits only: `src/modules/*`, `src/ascii/*`, `src/walk/*`, `src/three/*`, `tokens.css`, `base.css`, `sections.css`.
- Three.js 0.187 comes from the page's existing import map; no new libraries.
- No copyrighted assets: the two reference pictures are not shipped or traced. The black hole is computed.

## Approaches considered

**How the black hole is drawn.** The user chose ASCII over photo-real.
1. **Picked: a WebGL shader with true light-bending, drawn in characters, through Three.js.**
   - For every character cell, a fragment shader traces the light path around the hole and colours the cell by what the ray hits.
   - A second pass draws each cell as a glyph from a font atlas. This is the same pattern as `src/three/ascii-pass.js`.
   - Three.js is already loaded on the page for the CRT. The user asked for "webgl and threejs for best render system and performance".
   - Tracing once per cell rather than once per pixel is about 40 times less work.
2. Rejected: a 2D canvas with hand-faked bending, like the site's other ASCII scenes. It would work without WebGL and be easier to unit-test, but the over-and-under arcs would be drawn by eye and look less convincing.

**How `ls` learns what is in the folder.** A web page cannot list a folder by itself.
1. **Picked: a generated listing at `Assets/Terminal.json`.**
   - The local preview server (`.claude/serve.ps1`) builds it on request.
   - A small Vite plugin serves it in `vite dev` and writes it into `dist/` at build.
   - It sits beside the folder, not inside it, so no user file can collide with it.
2. Rejected: a hand-kept `files.json`. It is the anti-goal.
3. Rejected: a script the user runs after adding files. It is an extra step that's easy to forget.

## Design

### The home folder and its listing

- **Folder:** `Assets/Terminal/` is the terminal's home, `~`. The existing build already copies `Assets/` into `dist/`.
- **Ships with:**
  - `readme.txt`: what the commands do;
  - `cyn.bat`: the launcher, shown below.
- **Listing:** `GET Assets/Terminal.json` returns
  `[{"path":"readme.txt","size":512}, {"path":"pics/","size":0}, {"path":"pics/a.jpg","size":20480}, …]`.
  - All files and folders, recursive, with `/` as the separator. Folders end in `/`.
  - Sorted by path. Hidden files (names starting with `.`) are skipped.
- **Local server:** if a request is for `Assets/Terminal.json` and no such file is on disk, `serve.ps1` builds the listing from the folder on the fly.
- **Vite:** the same listing, from a `terminal-listing` plugin in `vite.config.js`:
  - in `configureServer`, a middleware;
  - in `closeBundle`, after the Assets copy, it writes `dist/Assets/Terminal.json`.
- **Fetching:** the terminal fetches the listing fresh (no cache) on each `ls`/`cd`/`cat`/`open`/`run`, so a file added while the page is open shows up without a reload.
- **Failures:** if the listing can't be fetched (a host with neither the server nor the build), file commands print `ls: cannot read ~ (no listing)`.

### Commands

- **Prompt:** shows the working folder: `lain@copper9:~$`, `lain@copper9:~/pics$`.
- **Paths:** relative or from `~`; `.` and `..` work. Nothing can go above `~`.
- **Names:** matched case-sensitively, like a real shell. A wrong case gets `cat: Readme.txt: No such file (did you mean readme.txt?)`.

| Command | Does | Errors |
|---|---|---|
| `ls [path]` | Folders first (shown as `name/`, in the bright tone), then files with sizes as `512 B`, `20 K`, `1.4 M`, one per line. A file path lists that file. | `ls: x: No such file or directory` |
| `cd [path]` | Changes the folder; `cd` alone goes to `~`. | `cd: x: Not a directory` |
| `cat <file>` | Prints a text file. Files over 256 KB are refused. Binary files (a NUL byte in the first 4 KB) are refused. | `cat: a.jpg: is an image — try: open a.jpg` |
| `open <image>` | Draws `.png .jpg .jpeg .gif .webp .bmp .svg` as ASCII. | `open: notes.txt: not an image — try: cat notes.txt` |
| `run <file>` | Runs a `.bat` file (below). | `run: x.txt: not a program` |

Phase-1 commands stay as they are: help, date, whoami, clear, logout and exit. `help` lists the new ones too.

**Async:** file commands fetch, so `shell.run` may return a promise. The controller waits for it.
- While it waits, the prompt shows a `…` busy mark. Typing keeps working, and lines run in order.

### Text reader and scrollback

- `cat` adds the file's lines to the screen as normal body lines, wrapped at word breaks as today. Tabs become 4 spaces.
- **Scrollback** works for everything on screen:
  - PageUp/PageDown move by one screen;
  - the mouse wheel moves by 3 lines;
  - Ctrl+Home/Ctrl+End jump to the top and the bottom.
- While scrolled back, the status bar shows `[scroll -N]`. Any new output or typing returns to the bottom.

### Image opener

- The image is drawn into an offscreen canvas at the target cell size:
  - width = the body's width (at most 120 columns);
  - height = width × image aspect × (cell width ÷ line height).
- Each cell's luminance picks a glyph from the ramp ` .:-=+*#%@`. Three tones carry it: `dim` (dark third), `green` (middle third) and `bright` (top third). Those tones are the existing phosphor tones, so terminal contrast is unchanged.
- **No wrapping:** image rows are marked so they are cut, not wrapped, if the screen narrows later. The picture is drawn at the width it had when opened.
- The log for screen readers gets `opened a.jpg (64×28 characters)`, not the art.

### `.bat` files and `run`

`run` reads the file and understands only these lines:
- `@echo off` and `rem …` are ignored;
- `echo text` prints the text;
- `start singularity` launches the view.

Anything else prints `'xyz' is not recognized as an internal or external command`, like Windows. A `start` with an unknown name prints the same.

`cyn.bat` ships as:
```
@echo off
rem cyn.bat - launches the singularity
echo CYN // singularity drive online
start singularity
```

### The singularity view

**Opening**
- `start singularity` lazily imports `src/terminal/singularity.js`.
- It adds a fixed full-viewport overlay `.term-game` on top of the terminal and calls `requestFullscreen()` on it.
- The Enter key that ran the command counts as the user gesture.
- If fullscreen is refused or unsupported (iPhone Safari), the overlay still covers the whole viewport.

**Closing**
- Any of these close the view:
  - Esc;
  - the browser leaving fullscreen;
  - the `✕ esc` button in the frame's corner (for touch).
- The view catches Esc first, so it never reaches the terminal and never leaves the page.
- The CRT stops drawing while the view is open and resumes after.
- The overlay is removed, focus returns to the command field, and the terminal prints `cyn.bat: singularity closed`.

**Glass frame**
- A border `clamp(12px, 2.4vmin, 28px)` thick and rounded, laid over the scene, which runs under it to the screen edge.
- The scene shows through it blurred and slightly brighter: `backdrop-filter: blur(6px) brightness(1.15) saturate(1.2)` on a frame element whose middle is cut out with a mask.
- An inner bright hairline, an outer dark rim, and a faint diagonal sheen make it read as thick glass.
- Two small labels sit in the frame: `CYN // SINGULARITY` top left and `✕ esc` bottom right.
- The labels are text, so they need ≥ 4.5:1 on the final output; they get a dark backing plate if needed.
- Where `backdrop-filter` is missing, the frame is a dark-to-light gradient with the same rims.

**Scene: physics.** Units are the Schwarzschild radius, r_s = 1.
- **Rays:** each ray starts at the camera and is stepped through the bending equation for light near a non-spinning hole, a″ = −1.5·h²·x/|x|⁵, about 160 steps.
- **Each ray ends** in one of three ways:
  - inside r = 1: it hit the horizon (black);
  - out past r = 60: it escaped to the background;
  - at each crossing of the disk plane between r = 3 and r = 14: the disk's colour is added there, with translucency, so the far side seen through the near side still shows.
- **Background:** the escape direction picks a procedural starfield and a faint galaxy band. Stars near the hole are bent by the same maths.

**Scene: the disk**
- **Brightness and colour:**
  - brightness ∝ r^-3·(1 − √(3/r)): hot at the inner edge, fading outward;
  - colour ramp from reference 1: white-gold `#fff4c8` → golden yellow `#ffc53d` → orange `#ff8a1f` → red-brown `#a8391a` → dark rust at the outer edge;
  - the side turning toward the camera is brighter and yellower; the side turning away is dimmer and redder (Doppler beaming, factor (1 + 0.5·v·cosθ)³, clamped).
- **Spin:** the texture is streaky procedural noise in (r, φ − ω(r)·t) with ω ∝ r^-1.5, so the inner disk visibly turns faster.
- **Infall:**
  - 28 rocks and dust clumps on inward spirals in the disk plane; their positions are worked out on the CPU each frame and passed as uniforms;
  - each clump shows as dark rock against the glow, with lit `@#%` edges on the hole's side;
  - near the inner edge a clump stretches along its orbit, reddens and fades at r ≈ 1.5, then respawns at the outer edge;
  - a fine dust term adds speckle across the disk, like the grain in reference 1.

**Composition**
- **Camera:** 30 r_s out, 16° above the disk plane, "a bit tilted towards the screen" compared with reference 2's near edge-on view. Rolled −12°, so the disk runs from upper left to lower right as in reference 2.
- **Size:**
  - landscape: field of view set so the outer disk spans about 55% of the screen width, and the hole plus disk fill about half of what is visible;
  - portrait: the disk spans about 92% of the width.

**Characters**
- **Pass 1:** traces one ray per cell into a small float render target (cols × rows), storing RGB and luminance.
- **Pass 2:**
  - draws each screen cell's glyph from a JetBrains Mono atlas;
  - the glyph is picked by luminance from ` .,:;-=+*oO#%@`, the photon ring and inner edge use the dense end, the shadow is space;
  - the glyph is tinted with the cell's colour on black.
- **Cell size:** about 8 CSS px font (cell ≈ 4.8 × 9.6 px). That is roughly 400 × 110 cells on a 1920 × 1080 screen, enough to resolve the thin ring.
- **Brightness and glow:** gamma, plus a soft glow from pass 1's luminance, so the core blooms like reference 1.

**Motion and performance**
- **Timing:** requestAnimationFrame, capped at 60 fps. The pixel ratio is capped at 2. Time pauses when the tab is hidden.
- **Reduced motion:** one still frame, no spin and no infall. The rest of the frame, the labels and closing work the same.
- **Fallback:** without WebGL or float render targets (`EXT_color_buffer_float`, or half-float), `run` prints `cyn.bat: the singularity needs WebGL; this browser has none`, and the terminal goes on.

### Accessibility

- The overlay is `role="dialog"` with `aria-label="Singularity"`, and focus moves to it.
- When it opens, the log gets `singularity: a golden black hole, spinning, pulling rock and dust into its horizon. Press Escape to close.`
- The ASCII art is `aria-hidden`.

## Testing

All tests run in the in-browser runner `tests/hub/index.html`, with three new test files:
- `terminal-fs`:
  - listing parse;
  - path resolution: `..`, `~`, no climbing above home, case hints;
  - type detection: text, image, binary.
- `terminal-commands`:
  - each command's output and errors, against a fake listing and fake files;
  - the async ordering;
  - scrollback keys;
  - the `.bat` interpreter;
  - image to ASCII on a generated canvas image (known luminance gives known glyphs, and the width rule).
- `terminal-singularity`:
  - a JS copy of the ray step: rays with impact parameter 2.5 fall in and 2.7 escape (critical 3√3/2 ≈ 2.598); at 10 they leave bent by about 0.23 rad (2 r_s/b + (15π/16)(r_s/b)², the second-order value, within 0.01 rad); a ray aimed at the disk crosses it;
  - WebGL readback of the real view: the centre cells are black (the shadow); bright cells sit above the shadow (the far disk bent over the top); the approaching side is brighter than the receding side; two frames 0.5 s apart differ (spin) and are equal under reduced motion; the labels clear 4.5:1;
  - fullscreen is requested; Esc and `✕` close the view and refocus the terminal;
  - no WebGL gives the message.

Route check on the real page, through the local server:
- log in;
- `ls` shows `readme.txt` and `cyn.bat`;
- a file added to the folder appears without a reload;
- `cat readme.txt`;
- `open` an image added for the check, then removed;
- `run cyn.bat` opens the view, and Esc returns;
- no console errors.

The Vite plugin cannot be run here (no Node). It mirrors the server's listing code. Its listing format is covered by the same parse tests, and it is flagged for a check once Node is available.

## Left to the builder

The exact shader constants (step size, disk noise, Doppler clamp, glow strength), the atlas layout, how clumps are scheduled, and file names inside `src/terminal/`, within the numbers above.

## Calls made in this design (not asked of the user)

- "cut" is read as `cat`, the text reader. `cd` is added because the folder can have subfolders.
- The folder is `Assets/Terminal/`, and the listing lives beside it at `Assets/Terminal.json`.
- `open` draws images inside the terminal in the CRT's greens, rather than in a separate window.
- `.bat` files are tiny scripts: `run` understands `echo`, `rem` and `start singularity`. This means the user can write more launchers.
- The camera sits 16° above the disk with a −12° roll, and the disk spans about 55% of the width.
- Reduced motion shows one still frame.
- No sample image ships. Site photos are third-party race shots with credits, so they are not copied into the folder.

## Built (2026-12-11)

- **Shipped:** all of the above, test-first.
  - New files: `src/terminal/fs.js`, `bat.js`, `picture.js`, `hole.js` and `singularity.js`.
  - Changed: `shell.js`, `terminal.js`, `screen.js` and `src/terminal.js`.
  - Glass-frame rules added to `terminal.css`.
  - The home folder is `Assets/Terminal/` (`readme.txt`, `cyn.bat`).
- **Listing:**
  - Superseded: see "Change: the folder works on any web server" below. The Windows script and the `serve.ps1` patch were removed.
  - The Vite plugin `terminal-listing` follows the same rules. It is untested here (no Node).
- **Changed from the numbers above:**
  - Each ray takes up to 200 steps, not 160. Rays near the photon ring need about 200 from r = 60.
  - The galaxy band runs diagonally just behind the hole.
  - Glyphs start above a small dark floor, so empty sky stays empty.
  - Clumps are 0.35–0.9 r_s and fade in at birth.
- **Tests:** 25 new; the full suite gives ALL PASS 148 (with the listing present).

## Change (2026-12-11): the folder works on any web server

**Why.** The user wants `ls`, `run` and the rest to work on any web server, with no Windows scripts. A browser cannot list a server folder by itself, so `ls` merges every source it can find. The user chose this ("Automatic") over keeping files in the browser.

- **`ls` sources, merged, each one optional:**
  1. **Shipped files:** the files that ship with the site (`readme.txt`, `cyn.bat`), named in `fs.js`. `run cyn.bat` therefore works everywhere.
  2. **`Assets/Terminal.json`:** made by the Vite plugin in dev and at build.
  3. **The folder page `Assets/Terminal/`:** used when the server shows one (python http.server, nginx/Apache autoindex, `npx serve` and similar). Only links to children of the folder count. Subfolders are read up to 3 levels deep, 300 entries at most.
  4. **`Assets/Terminal/files.txt`:** ships with a comment header and is edited by hand. One path per line, folders end in `/`, `#` starts a comment. It is read on every command.
- **Asking once.** A server feature that answers 404 (the Vite list or the folder page) is not asked again during that visit. Each visit costs at most those two 404 lines in the console.
- **Sizes and missing files.** Where no source gives a size, `ls` fetches the file to learn it. Listed files that answer 404 are left out of `ls`.
- **Open by name.** `cat`, `open` and `run` fetch any named file directly, even if no source lists it. Only a 404 gives "No such file".
- **What goes away.** The `serve.ps1` patch and `tools/terminal-listing.ps1` are no longer needed and are removed.
- **Limit.** On a server with no folder page, no build and no `files.txt`, a new file opens by name but does not appear in `ls`.
