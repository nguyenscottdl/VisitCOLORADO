# Hub radio stations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (chosen: native, in this session). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Turn the hub's one-track radio into an FM tuner that plays Denver's five most-listened stations live.

**Architecture:**
- The station data lives in `src/hub/stations.js`.
- `initRadio` in `src/hub/radio.js` swaps its playlist player for a tuner state machine (off → tuning → on air / failed) driving one `<audio>` element. That element goes through the mixer's Music bus.
- Tests inject a fake audio element.

**Tech Stack:** vanilla ES modules, Web Audio, the in-page test runner (`tests/hub/index.html`).

**Spec:** `docs/superpowers/specs/2026-12-11-hub-radio-stations-design.md`

## Global Constraints

- Commit nothing; download nothing.
- No `rm-*` writes.
- Shared files take additive edits only (this plan touches none).
- Audio stays silent while testing: headless Edge with `--mute-audio`, and never press Play in the pane.
- The new storage key is `vc-radio-station`.
- Station order, names, frequencies, formats and streams are exactly as in the spec's table.
- The failure copy is exactly: "Can't reach {name} from here. Some stations stream only in the US."

## Review Focus

1. **Clicking fast:** a quick double click on Play, or skipping while a station is still tuning, must leave exactly one stream playing. Late events from the old stream must not change the new one's status.
2. **A station that never answers** (blocked, no `error`): after 15 s it shows the failure, not "Tuning…" forever.
3. **A stored station id that no longer exists:** start on station 1.
4. **Autoplay refused** (`play()` rejects with NotAllowedError): back to off, with no failure message.
5. **Phones:** the panel must not cover the hint line or spill sideways at 375 px.

---

### Task 1: Station data

**Files:** Create `src/hub/stations.js`; Test `tests/hub/stations.test.js`; add `'stations'` to FILES in `tests/hub/index.html`.

**Produces:**
- `STATIONS: {id, call, name, freq, format, rank, site, streams: string[]}[]`, in rating order;
- `RATED = 'Nielsen, November 2026'`;
- `dialPos(freq) → 0..1` over 88–108.

- [ ] Write the tests:
  - ids are `kosi,kygo,alice,cpr,kool`;
  - each has at least one https stream and an https site;
  - frequencies are inside 88–108;
  - ranks are 1, 2, 3, 4, 4;
  - `dialPos(88) = 0` and `dialPos(108) = 1`;
  - `dialPos(98) = 0.5`.
- [ ] Run `?only=stations`. Expected: FAIL (module missing).
- [ ] Write `stations.js`.
- [ ] Run again. Expected: ALL PASS.

### Task 2: The tuner

**Files:** Modify `src/hub/radio.js`; Test `tests/hub/radio.test.js`.

**Consumes:** Task 1.

**Produces:**
- `initRadio(el, { places, fetchImpl, storage, onWeather, stations = STATIONS, makeAudio = () => new Audio(), local = localStorage, timeoutMs = 15000 })` → `{ tempFor, ready, tune(i), play(), stop(), state() → 'off'|'tuning'|'on'|'failed', index() , destroy() }`;
- `nextIndex(i, d, n)`;
- `savedIndex(stations, local)`.

- [ ] Replace the old player tests. The new tests cover:
  - Buttons named "Previous station", "Play" and "Next station", plus five presets in a "Stations" group, each `aria-pressed` and one of them pressed.
  - `tune(2)` shows "105.9" and "Alice 105.9" and presses preset 3.
  - `play()` sets the fake audio's src to the first stream, and the state becomes 'tuning'.
  - A `playing` event sets the state to 'on', the status to "On air" and adds `is-playing`.
  - An `error` moves to the next stream; when there are no more, the state is 'failed', the status holds the exact copy, and a link points to the station's site.
  - The timeout gives 'failed'.
  - `stop()` gives 'off' and clears the src.
  - Skipping while on starts the new station, and a stale event from the old src is ignored.
  - `nextIndex` wraps at both ends.
  - The choice is saved to and read from `vc-radio-station`; an unknown id gives 0.
  - A rejected `play()` (NotAllowedError) goes back to 'off'.
  - Keep: "Weather offline" and `tempFor`.
- [ ] Run `?only=radio`. Expected: FAIL.
- [ ] Implement:
  - markup, dial, presets, the state machine and the 15 s timer;
  - a source list per station;
  - a token per connection, so late events from an old stream are ignored;
  - static through the music bus for at most 3 s.
- [ ] Run `?only=radio`, then the whole suite. Expected: ALL PASS.

### Task 3: Look and fit

**Files:** Modify `src/styles/hub.css` (the radio block only).

- [ ] Style the parts:
  - the dial: ticks, station dots, a needle with `transition: left` (none under reduced motion);
  - the readout, the presets (≥ 28 px tall) and the ON AIR lamp;
  - the phone bar.
- [ ] Check in headless Edge, muted:
  - **Sizes:** 1280×800, 1280×720 and 375×812, in day and night.
  - **Screenshots:** of the panel.
  - **Overlap:** the panel doesn't cover any marker label or the hint line.
  - **Contrast:** ≥ 4.5 for the panel's text.
  - **No sideways scroll** at 375 px.
- [ ] Live check (muted): play KOOL 105 and CPR News and reach 'on'. KOSI fails within 15 s with the link.
- [ ] Whole suite plus the route checks (`vt-hub.ps1`, `vt-sites.ps1`). Expected: ALL PASS and clean.
