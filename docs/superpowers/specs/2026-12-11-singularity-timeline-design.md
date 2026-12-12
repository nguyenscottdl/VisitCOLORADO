# Singularity timeline: the year compass — design

Status: draft for approval (2026-12-11). Builds on `2026-12-11-singularity-v2-design.md`.

## Intent

The game is played in **3050**, when Earth is still whole. `cyn.bat` shows the player their world, and lets them look at the states before and after that year: 1990, 3050, 3090, and the present (the full-grown black hole we already built). A simple compass at the bottom of the view moves between them. Each move plays a transition, forwards or backwards.

The story the eras tell:
- **1990.** Earth as we know it, with the Moon and planets around it.
- **3050.** Earth has frozen into an ice planet, with a huge black crater.
- **3090.** The planet has shattered, and a small young black hole has formed where its core was.
- **Present.** The hole has eaten the debris, the Moon and the near planet, and grown into today's image.

## Goals

- **Four fixed stops:** 1990 · 3050 · 3090 · Present. The view lands on **3050** after the opening.
- **The camera never moves between eras.** It stays where today's view is (16 r_s, the same tilt and roll). Head bob and the player's zoom carry on as now.
- **The only camera move a transition adds** is a slight tremor at the moment of the explosion and the hole's birth.
- **The hole's glowing mass appears after the explosion,** once the hole has formed.
- **Transitions play both ways.** Going backwards plays them in reverse.
- **Real looks:** NASA images for Earth, the Moon and the background planets.
- **The present stop is today's image,** frame for frame.

## Non-goals

- Free scrubbing to in-between years; the stops are fixed buttons.
- Real planet distances or sizes. The layout is staged for the picture, not for astronomy.
- City lights on Earth's night side, and lens flares.
- Remembering the chosen era between visits. Every visit lands on 3050.

## Anti-goals (a failure even if it works)

- A flashy compass. It should be sleek, simple and modern; "nothing wow".
- The camera travelling or swooping between eras.
- A visible seam or jump where the growing hole becomes today's image.
- Copying the reference pictures. Picture 1 is a mood guide only. The crater shape from picture 2 is redrawn from scratch as geometry.
- NASA logos, or anything that suggests NASA endorses the game.

## Constraints

All the standing rules for this project apply:
- **Files:** additive edits only to shared files. No commits. Nothing downloaded without an OK for each file.
- **Accessibility and layout:** contrast ≥ 4.5:1, no sideways scroll at 375 px, and reduced motion turns motion off.
- **Comments:** one-line comments.
- **Tests:** audio stays silent in tests.
- **Picture:** the ASCII filter stays on by default. Switching it off in the mixer applies to every era.
- **Speed:** 60 fps on the reference AMD GPU at 1280×800. The quality scaler from v2 keeps slower GPUs smooth.
- **Credit:** NASA asks to be acknowledged as the source of its images.

## The compass

```
 ‹‹∞ ──── ○ ──────── ● ──────── ○ ──────── ○ ──── ∞››
          1990       3050       3090      Present
```

- **Where:** a thin line inside the glass frame, centred near the bottom edge.
- **Stops:** four point buttons with their labels above. The infinity arrows at both ends are decorative only.
- **The blob:** a soft dot in the view's gold. It stretches slightly while it moves and settles round on a stop.
- **Controls:** click or tap a stop, or press ← / →. Tab reaches the four buttons as part of the view's Tab cycle.
  - Pressing a stop during a transition turns the blob towards it from where it is.
  - A jump across several stops plays each transition in turn, at double speed.
- **Accessibility:** the four buttons sit in a group named "Year". The current one has `aria-pressed="true"`, and arriving at a stop announces it, e.g. "Year 3050".
- **Phone:** each stop is a 44 px touch target, and the compass fits at 375 px.
- **Reduced motion:** the blob jumps, and the scene changes with a 0.3 s fade.

## The eras

The view is the same camera, and the same place on screen, for every era.

| Era | What is on screen |
|---|---|
| **1990** | Earth where the hole is today: NASA surface and clouds, sunlit with a soft blue atmosphere rim. The Moon is lower-left and in front. Saturn with its rings is large, behind and upper-left. Jupiter and Mars are smaller discs further back. The full starfield and Milky Way are visible. |
| **3050** | The same layout. Earth has become an ice planet: white-blue ice over the oceans, following the real coastlines; thin clouds; a cold rim glow. A huge black crater is in the shape of picture 2: a hexagon with three arrow arms, a raised rim and a dark floor. The Moon and Saturn are unchanged. Stars, the Milky Way, Jupiter and Mars are dimmed until barely visible. |
| **3090** | The planet has shattered into a slowly expanding cloud of thousands of rock chunks, coloured from the ice planet's surface. A small young black hole sits where the core was, with a small yellow glowing disk forming from the debris. The Moon and Saturn are still there, and the sky is still dim. |
| **Present** | Today's image, exactly as v2 draws it. |

My calls, for the user to correct:
- The "near planet" that gets eaten is Saturn, shown large and near for the picture.
- Planet sizes on screen: Earth's diameter is about ⅓ of the view's width, similar to picture 1.

## The transitions (the same animation reversed going backwards)

| From → to | Length | What happens |
|---|---|---|
| 1990 → 3050 | ≈ 4 s | Ice spreads from the poles over the oceans and land, and the clouds thin. The crater darkens into place, growing from a point. Stars and the far planets dim. |
| 3050 → 3090 | ≈ 6 s | The crater glows deep red-gold, and cracks race out from it across the surface. A flash, the planet bursts outward, and the **tremor** starts (≈ 0.6 s, small). The small hole forms where the core was, bending the light behind it. **After that**, the glowing disk lights up out of the debris over ≈ 2 s. |
| 3090 → Present | ≈ 7 s | Time speeds up. Debris spirals in and feeds the disk. The Moon is stretched into a stream and swallowed, then Saturn. The hole's mass grows until the picture is exactly today's image. |

The whole scene is a function of a single position `s` from 0 (1990) to 3 (Present). A transition moves `s` towards its target; going backwards moves it back. This is why reversing, interrupting and multi-stop jumps all work the same way.

## Sound

- The existing drone continues.
- Each transition starts with a voom.
- The explosion adds a deep rumble with the tremor.
- The 3090 → Present run builds a rising voom as the hole feeds.
- All of it uses the mixer's `space` channel.

## Approaches

1. **Everything inside the light-bending program.**
   - Good: exact bending.
   - Bad: only a few dozen debris chunks, so a thin explosion.
2. **A separate 3D scene that hands over to the black hole at the end.**
   - Good: simple, and a rich explosion.
   - Bad: no bending of debris or Moon, and a seam at the climax.
3. **A 3D scene seen through the hole's lens.**
   - Good: rich, with one continuous picture.
   - Bad: approximate bending beside the hole.

**Chosen: a mix, by the user.** Each kind of object goes where it renders best:
- **Big bodies** (Earth / ice planet, Moon, Saturn and its rings) are textured spheres inside the light-bending program. Their light bends exactly once the hole exists, and the Moon's stretching and swallowing is drawn there.
- **The debris** is thousands of small instanced rocks in a normal 3D scene, drawn into its own layer with depth. Rocks behind the hole are seen through its lens; rocks in front are drawn sharp on top.
- **The far planets** (Jupiter, Mars) are textured discs in the background layer, along with the stars and Milky Way. Each era sets how bright they are.
- **The hole:**
  - It is today's hole with its mass as a parameter: zero in 1990 and 3050, small in 3090, and today's value at the present stop.
  - With no hole, rays run straight and the trace is skipped, so the early eras are cheap.
  - The glowing disk's brightness is its own parameter, so it can appear after the hole forms.

## NASA images (each downloaded only after the user's OK)

All of them go into `Assets/Space/`. Sizes were confirmed from the servers' headers.

| File | What | Source | Size | Credit |
|---|---|---|---|---|
| `land_ocean_ice_2048.jpg` | Earth surface (Blue Marble 2002) | assets.science.nasa.gov … `/bluemarble/images/land_ocean_ice_2048.jpg` | 260 KB | NASA Goddard Space Flight Center (Reto Stöckli) |
| `cloud_combined_2048.jpg` | Earth clouds (Blue Marble 2002) | assets.science.nasa.gov … `/bluemarble/images/cloud_combined_2048.jpg` | 810 KB | NASA Goddard Space Flight Center |
| `lroc_color_2k.jpg` | Moon colour (CGI Moon Kit) | svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_2k.jpg | 447 KB | NASA's Scientific Visualization Studio |
| `ldem_3_8bit.jpg` | Moon relief, for crater shading | svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_3_8bit.jpg | 109 KB | NASA's Scientific Visualization Studio |
| `PIA07782.jpg` | Jupiter map (Cassini) | assets.science.nasa.gov … `/photojournal/pia/pia07/pia07782/PIA07782.jpg` | 431 KB | NASA/JPL/Space Science Institute |
| `Mars.jpg` | Mars map (Viking) | assets.science.nasa.gov/content/dam/science/cds/3d/resources/image/mars/Mars.jpg | 950 KB | NASA/JPL-Caltech (Viking images processed at USGS) |
| `Saturn.jpg` | Saturn globe map | assets.science.nasa.gov/content/dam/science/cds/3d/resources/image/saturn/Saturn.jpg | 269 KB | NASA/JPL-Caltech (NASA 3D Resources) |

- **Total:** about 3.3 MB.
- **Saturn's rings:** drawn procedurally; NASA offers no ring texture on that page.
- **Credits:** go in `Assets/Space/CREDITS.txt` and in the terminal's `readme.txt`, which the player can `cat`.
- **Loading:** textures load when `cyn.bat` starts, and the 3.6 s opening covers the wait. If any of them fails to load, that body falls back to a plain colour and the view still works.

## Files (expected)

- **New:**
  - `src/terminal/eras.js`: the timeline. `eraAt(s)` returns every era parameter, and the stepping of `s` towards a target is a pure function, unit-tested like `introAt`.
  - `src/terminal/bodies.js`: the planet, Moon and Saturn layout, their texture loading, and fallbacks.
  - `src/terminal/debris.js`: the instanced rock scene.
  - `src/terminal/compass.js`: the compass UI.
  - `Assets/Space/*`.
- **Changed:**
  - `space-render.js`: bodies in the trace, the mass parameter, the debris layer, disk brightness.
  - `singularity.js`: compass wiring, era state, tremor, keys.
  - `intro.js`: the arrival lands on 3050.
  - `cosmos.js`: rumble and feeding voom.
  - `sky.js`: dimming and the far-planet discs.
  - `terminal.css`: compass styles.
  - `readme.txt`: credits.
- **Tests:**
  - era timeline;
  - compass (buttons, keys, ARIA, reduced motion);
  - rendering checks per era: a blue Earth at centre in 1990; a whiter planet and a dark crater in 3050; debris and a small shadow in 3090; Present pixel-matching today's frame;
  - texture fallbacks;
  - sound stays silent in tests.

## Also settled (builder read-through, my calls)

- **Lighting:** one fixed Sun, off-screen upper right, lights every body in every era.
- **Zoom:** stays 6–120 in today's units. Bodies are placed so that zooming in along the view axis never enters one. Earth's radius is ≈ 4.4, so it spans ⅓ of the width at 16.
- **Resting at 3090:** the debris drifts in a slow loop around a fixed size, so it doesn't fly away while you watch.
- **3090 → Present:** the sky brightens back to today's full Milky Way during the run.
- **Picture pipeline:** every layer (bodies, debris, hole, sky) goes through the same bloom, composite and ASCII filter as today.
- **Keys:** ← / → during the opening skip it first. While the mixer is open, the compass keys are ignored, as all view keys are now.
- **Reduced motion:** no tremor.
- **Present check:** the Present stop must match a frame rendered by today's v2 path within a small pixel tolerance, set in the test.

## Left to the builder

- Exact colours, the ice and crack patterns, rock shapes and counts (within the 60 fps budget), and the sound design.
- Timings within ±30 % of the table above.
- Placement details of the Moon, Saturn, Jupiter and Mars, keeping picture 1's arrangement in spirit.

## Built (2026-12-11)

- **Files:** `eras.js` (timeline), `bodies.js` (layout and NASA textures), `debris.js` (instanced rocks), `compass.js` (the control); `space-render.js`, `singularity.js`, `view-camera.js` (`tremor`), `cosmos.js` (`rumble`, `rise`) and `terminal.css` changed. `intro.js` and `sky.js` are unchanged: the view starts on 3050 through `eraAt`, and the sky dimming and far planets live in the trace.
- **Credits:** `Assets/Space/CREDITS.txt` names each NASA file and says NASA does not endorse the site. `Assets/Terminal/readme.txt` was removed in the user's commit "Pop", so the credit lives in `CREDITS.txt` only.
- **Timings:** 1990→3050 4 s, 3050→3090 6 s (burst at 42 %), 3090→Present 7 s. A jump of more than one stop runs at double speed.
- **Keys:** ← / → move one stop. During the opening the first press only skips it. Arrows and stop clicks do nothing while the mixer is open. Tab runs mixer → close → 1990 … Present.
- **Live (1280×800, AMD GPU):** 60 fps at every stop, ASCII on and off. 55–60 fps during the 3090→Present feed with ASCII off, after the bending steps stopped testing bodies that cannot be reached. At 375 px the compass fits (stops 63×48 px) with no sideways scroll.
- **Tests:** 41 new (eras 11, bodies 5, debris 6, compass 4, render +7, singularity +6, cosmos +2). Full suite green. Nothing committed.
