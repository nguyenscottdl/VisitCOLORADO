# Copper 9 surface: the landing pin, walking, and reactive weather — design

Status: approved. The user approved the pin, title, walking and snow design ("Run with it"), then asked to add reactive weather, fog, snow and footprints, to plan everything the game needs, and to accept the plan without stopping ("auto accept it, I will let this overnight").

## Intent

The 3050 view gets a real way down. A pin stands on the planet where you'll land, and you land on Copper 9, the world the whole project is about. On the ground you can walk around a frozen town whose weather lives and changes: snow, wind, fog and footprints all answer to it. The lobby, other players and clues come later, so this is the ground they will stand on.

## Goals

- **The pin:** a gold map pin stands on the ice where the descent lands, and moves with the planet as the camera sways or zooms. Its head bobs and a ring pulses under it.
  - DESCEND sits in a pill above it. Click, Enter or D descends.
  - Offline, it turns grey and reads `OFFLINE · NOWHERE TO LAND`.
  - It shows only resting on 3050, and hides when the spot faces away or leaves the frame.
- **The title** on landing: `COPPER 9` large, with `Epitaph server · 3050` small underneath (the server's real name). It fades 4 s after landing, or at the first step.
- **Walking**
  - Keyboard: W/S or ↑/↓ walk, A/D step sideways, ←/→ turn, Shift runs (1.5 m/s walking, 4 m/s running).
  - Mouse: drag to look.
  - Touch: a stick under the left thumb (left 45 % of the screen); a drag elsewhere looks.
  - You follow the drifts' height. Buildings and rubble block you, and the storm stops you about 700 m out, before the crater rim.
  - Head bob, crunching footsteps, and footprints that fill with snow.
  - Esc goes back to orbit. Your position is not sent anywhere yet.
- **Reactive weather:** one weather for everyone on a server. It is worked out from the wall clock and the server's name, so later every player on that server sees the same sky.
  - It drifts between calm, snowfall, storm, whiteout and clearing over about 20 minutes, with gusts on top.
  - Everything answers to it: how much snow falls and at what angle; blowing snow on the ground; fog density and colour; fog banks; light; the wind's sound; how fast footprints fill.
  - It also answers to where you stand: in a building's lee the wind and blowing snow drop.
  - A small readout shows it, e.g. `−41 °C · wind 14 m/s NW · heavy snow`.
- **Fog:** height fog, thick near the ground and thinner above, so buildings fade bottom-first, in a storm-dependent colour, with drifting banks.
- **Snow that looks real:** soft, uneven flakes of different sizes that fall at about 1 m/s, flutter, and ride the gusts. Three depths: fine far haze, ordinary flakes, and a few big blurred ones close by. Blowing snow snakes along the ground in gusts, and the snow glints when you face the light.

## Non-goals (this round)

Other players, the lobby, clues, server-held positions, building interiors, day and night, survival rules. They are listed in the plan's roadmap.

## Anti-goals

- A frame rate that drops below 60 fps at 1280×800 on the surface.
- Weather that flickers or jumps: every change is smooth.
- Controls that steal keys from the mixer, or that work during the descent or the way up.
- Any sound in tests. Any write to `rm-theme`, `rm-season`, `rm-unit` or `rm-mix`.

## Constraints

Carried from the descent: no commits, no downloads, no deploys. Every texture is drawn in code. Comments are one short line. Contrast is at least 4.5:1, there is no sideways scroll at 375 px, and reduced motion turns motion off. `src/terminal/*` and `terminal.css` belong to the crt-terminal session (idle): re-read before editing.

## Approaches

1. **Pin as a DOM overlay projected from the planet (chosen).** The 3050 era has no hole mass, so rays are straight, and projecting the landing point with the view's camera and field of view is exact. It stays crisp in ASCII mode, is a real button for keyboards and screen readers, and costs nothing.
   - *Alternative:* draw the pin in the ray tracer. It would be lensed and ASCII-ised like the planet, harder to click and to make accessible, and it means touching the crt-terminal session's shader.
2. **Weather as a pure function of time and seed (chosen).** It is deterministic, testable, shared across players with no server change, and ready to become server-held later.
   - *Alternative:* a random walk in the browser. Every player would see different weather and tests couldn't pin it.
3. **Snow as GPU points with shaped flakes and closed-form motion (chosen),** plus a near layer and a ground layer.
   - *Alternative:* instanced quads, for streaks and rotation. Points with shaped, spinning fragments give most of that look at a fraction of the cost; streaks are left out.
4. **Height fog by patching each town material's fog code (chosen).**
   - *Alternative:* a post-process pass. That needs depth textures and a second target; patching is cheaper and keeps the current pipeline.

## Decided by the user

The pin replaces the button above the compass, the planet is named Copper 9 on landing, you can walk, the snow should be realistic, and the weather, fog, snow and footprints should react. The plan is accepted ahead of time.

## Left to the builder (my calls, ledgered)

- Exact speeds, sizes, timings and weather cycle values.
- The readout's place: top right, under the link label.
- Reduced motion:
  - the snow stands still;
  - no head bob, no pin bob, no ring pulse;
  - the weather picture refreshes at most every 2 s;
  - walking still works.
- Temperatures are shown in °C (`rm-unit` is read-only for this view; using it is a roadmap item).
