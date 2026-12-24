# Descent to the ice planet — design

Status: approved in chat on 2026-12-16 ("Run with it"). Builds on `2026-12-11-singularity-timeline-design.md`.

## Intent

This is the first piece of the game world. The game is a multiplayer lobby game on a frozen, snowing, ruined planet, where players search together for clues. Its mood comes from the world scenes of Murder Drones: abandoned buildings, broken things, ice and snow.

`run cyn.bat` joins a Uzi server and opens the 3050 view: the frozen Earth with its black crater. The way into the world is a button in that view. Pressing it dives from orbit down to the planet's surface, in full colour rather than ASCII. Later rounds put the lobby and the clue hunt at the bottom of this dive.

## What the user decided

- **The button.**
  - It reads DESCEND (the user wrote "decend") and bobs gently, in the view's gold.
  - It sits centred just above the year compass.
  - It shows only while the compass rests on 3050 and the player is connected to a server. Offline, it reads "offline · nowhere to land" and does nothing.
  - Enter, a tap or the D key presses it. With reduced motion, it doesn't bob.
- **The descent.** About 10 s with no controls; Esc skips to the end.
  1. The ASCII characters dissolve into the full-colour picture, and the compass and button fade away.
  2. The camera dives at the planet. The Moon and Saturn slide out of frame, the ice fills the screen, and a thin blue glow lines the edge of the atmosphere.
  3. Entry: a faint heat shimmer, then thick grey cloud rushes past into a whiteout.
  4. Below the clouds: heavy snow and fog, with dark broken buildings and leaning towers underneath. The camera slows and settles at head height.
  5. The server's name fades in, for example "EPITAPH · 3050".
- **At the bottom.**
  - The player stands in snow at the edge of an abandoned frozen town, with the crater's rim on the horizon.
  - The scene keeps moving (falling snow, drifting fog, wind) and stands in for the lobby for now.
  - Esc takes you back to orbit.
- **Sound.** Wind rises during the dive, a low roar at entry, then muffled wind at the bottom. It all goes through the mixer and stays silent in tests.
- **Reduced motion.** No dive, just a slow fade from orbit to the town.
- **Look.** Original work. Murder Drones sets only the mood (cold, ruined, lonely), and nothing is copied from the show.

## Goals

- The button and descent work by mouse, touch and keyboard, and with a screen reader.
- The descent and the town are drawn in colour, whatever the mixer's ASCII switch says. The switch keeps working in orbit.
- Going back to orbit lands on 3050 with the compass, zoom, mixer and eras all as before.
- 60 fps at 1280×800 on the reference AMD GPU, during the dive and at the surface.

## Non-goals (this round)

- Walking or looking around at the surface.
- Other players, the lobby, clues, or a different town per server.
- Remembering that you landed, between visits.

## Anti-goals (a failure even if it works)

- ASCII characters anywhere in the descent or the town.
- Anything traced or copied from Murder Drones: places, characters, logos, art.
- A visible seam where orbit hands over to the town.
- Motion that ignores reduced motion.
- Breaking the orbit view on the way back up.

## Constraints

The project's standing rules apply:
- Commit nothing; download nothing. Clouds, snow, terrain and ruins are drawn in code; the planet keeps its NASA pictures.
- Shared files take additive edits only. The Terminal's files belong to the crt-terminal session, so I re-read each one before editing it.
- Contrast ≥ 4.5:1; no sideways scroll at 375 px; one-line comments; audio silent in tests; never write rm-theme, rm-season, rm-unit or rm-mix.

## Approaches (how it gets made: my calls)

1. **Carry the orbit renderer down to the ground.** One program, no hand-over. But it is a light-bending ray tracer built for planets seen from space. Snow, fog and buildings are not what it does well, and its planet picture turns blurry close up.
2. **A separate surface scene, with the hand-over hidden in the whiteout.** The orbit view draws the dive until the clouds cover the screen; then a normal three.js scene draws the clouds' underside, the snow and the town. **Chosen**: each part is drawn by the tool that suits it, and the town scene is where the lobby grows later.
3. **A pre-rendered video.** It needs a large file, which breaks the no-download rule, and it can't change per server or react to the player.

## The design

### Timeline (seconds from the press)

| Time | Picture | Sound |
|---|---|---|
| 0–0.8 | The last ASCII frame dissolves cell by cell into the colour picture. The compass and button fade out. | Wind starts low |
| 0–5.0 | The camera dives from its orbit spot to just above the ice near the crater, turning from the planet's centre to the horizon ahead. The Moon and Saturn leave the frame. | Wind rises |
| 3.4–5.0 | Entry: a warm shimmer at the lower edge, a small shake, cloud streaks rushing past, building to a full whiteout | Low roar |
| 5.0 | Hand-over to the town scene, inside the whiteout | |
| 5.0–6.4 | Inside the cloud layer; it thins as the camera drops out of its base | Roar fades |
| 6.4–10.0 | Below the clouds: snow, fog, the town below; the camera eases down to head height, facing the crater rim | Muffled wind |
| 9.0–10.5 | The title fades in: the server's name · 3050 | |
| 10.5 | At the surface | Wind loops; the space drone is ducked |

- **Esc during the descent** jumps to the surface.
- **Esc at the surface** goes back to orbit through a 0.6 s white fade, landing on 3050. The compass and button come back, and the drone returns. Esc in orbit closes the view, as now.
- **Reduced motion:** the press fades through white to the still town in 0.6 s. Snow and fog don't move, and nothing sways.

### My calls

- **Landing spot:** on the ice, about 0.75 crater widths south of the crater's centre, facing it, so its rim lies on the horizon.
- **The dissolve:** a snapshot of the last ASCII frame is laid over the colour picture and cleared cell by cell in a seeded random order.
- **The town:** seeded, so it is the same every time.
  - About 60 dark concrete blocks, with snow on their tops.
  - About 1 in 10 is a leaning tower, and about 1 in 3 has a broken, jagged top. Rubble lies around their bases.
  - A lane straight ahead of the camera stays clear, so the view reaches the crater rim.
  - The crater rim is a jagged dark ridge far ahead, faint in the fog.
- **Snow:** GPU-animated points: about 8000, or 4000 on small screens.
- **Fog:** exponential fog, plus a few slow-drifting fog banks near the ground.
- **Light:** cold and grey, from a sun hidden behind the clouds.
- **The place name** comes from the Terminal's link: the server you're connected to.
- **The button** uses the compass's gold-on-dark pill, so its text keeps the compass's contrast. It bobs 4 px over 2.4 s.
- **On the surface:** arrows and zoom do nothing, and the mixer still opens.
- **Sound:**
  - `descend()` plays the dive.
  - `surface(true)` ducks the drone and loops a muffled wind; `surface(false)` reverses that.
  - All of it goes through the view's existing sound chain (the mixer's space channel).

### Files

- **New:**
  - `src/world/descent.js`: the timeline and both camera paths, as pure functions.
  - `src/world/town.js`: the town plan (pure) and the surface scene.
  - `src/world/clouds.js`: the full-screen cloud and whiteout layer.
  - `src/terminal/descend.js`: the button.
- **Changed:**
  - `src/terminal/singularity.js`: the modes, the dissolve, the keys, the title, and a `where` option.
  - `src/terminal/cosmos.js`: the dive and surface sounds.
  - `src/styles/terminal.css`: the button and the title.
  - `src/terminal.js` and `src/terminal/terminal.js`: pass the connected server's name.
- **Tests:** `tests/hub/world-descent.test.js`, `world-town.test.js` and `terminal-descend.test.js`, plus additions to the singularity and cosmos tests.
