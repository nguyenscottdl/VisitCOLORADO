# Hub radio: Denver's top-rated stations, live worldwide (short design)

## Intent

The hub's "Colorado radio" played one local track ("01 · track1"). The user
wants it to be a real radio: "a real station mean all 5 top denver
area/colorado radio". So the radio tunes between the five most-listened
stations in Denver and plays their live broadcasts.

## Revision: stations that stream worldwide (current)

After the first build, the user asked: "use available world wide colorado radios".

**The new list:** the radio now carries the five highest-rated Denver stations whose live streams play from outside the US. They are taken in Nielsen order (November 2026). I checked each one from this computer, which is outside the US: every stream played, and every one sends CORS headers.

| Denver rank | Station | FM | Format | Stream |
|---|---|---|---|---|
| 4= | CPR News (KCFR) | 90.1 | Public radio news | `stream1.cprnetwork.org/cpr1_lo` |
| 4= | KOOL 105 (KXKL) | 105.1 | Classic hits | Triton `KXKLFM` (.mp3, then AAC) |
| 7 | KBCO 97.3 | 97.3 | Adult album alternative | iHeart `stream.revma.ihrhls.com/zc2804` |
| 8= | Altitude 92.5 (KKSE) | 92.5 | Sports talk | Triton `KKSEFM` (.mp3, then AAC) |
| 8= | KOA (850 AM, 94.1 FM) | 94.1 | News, talk & sports | iHeart `stream.revma.ihrhls.com/zc389` |

**Left out (US only):**
- KOSI 101.1, KYGO 98.5 and Alice 105.9: these three were the original list's top three.
- The Mountain 99.5 (No. 6): it's Audacy, which sends listeners outside the US to an "international blackout" stream.

**Next in line:** if one of the five ever goes, The Fox 103.5 (No. 10, iHeart `zc393`) also streams worldwide.

**Wording changes:**
- **Sub line:** "Denver's top-rated · Nielsen, Nov 2026".
- **Failure message:** "Can't reach {name} right now." plus the link. The US-only sentence is gone, since none of these are US-only.
- **Weather line:** drops the word "LIVE", because the ON AIR lamp says that now, so the longer place names fit.

**Live check:** muted, all five came on air in 1.3–7.4 s.

## The stations, first build (superseded): "Denver's exact top 5"

Nielsen Audio PPM, 6+ Mon–Sun 6a–12mid, November 2026 (via Radio Online):

| # | Station | FM | Format | Owner | Stream |
|---|---|---|---|---|---|
| 1 | KOSI 101.1 | 101.1 | Adult contemporary | Bonneville | Triton mount KOSIFM |
| 2 | KYGO 98.5 | 98.5 | Country | Bonneville | Triton mount KYGOFM |
| 3 | Alice 105.9 (KALC) | 105.9 | Hot adult contemporary | Audacy | Audacy (Amperwave) `audacy-kalcfmaac-imc` |
| 4= | CPR News (KCFR) | 90.1 | Public radio, news | Colorado Public Radio | `stream1.cprnetwork.org/cpr1_lo` |
| 4= | KOOL 105 (KXKL) | 105.1 | Classic hits | KSE Radio Ventures | Triton mount KXKLFM |

KCFR and KXKL tie at a 4.7 share.

What was checked, from this computer (outside the US):
- CPR News and KOOL 105 stream, and they send CORS headers.
- Alice 105.9 redirects to Audacy's "international blackout".
- Triton answers 404 for KOSIFM and KYGOFM. Their official web players (ListenLive) use those mounts.

So outside the US only two of the five play. The user chose this list knowing that.

## Approaches considered

1. **Denver's exact top 5. Chosen.** It follows the user's words. Stations that can't be reached say so and link to their own site.
2. The top-rated five that stream worldwide (CPR News, KOOL 105, Altitude 92.5, La Tricolor 96.5, Mix 100). Everything plays, but it isn't the top 5.
3. Five public stations from around Colorado. They play anywhere and feel local, but they aren't "top".

## Design (approved: "Approve, build it")

**The tuner:**
- An FM tuner in the existing glass panel, bottom-left of the hero.
- **Dial:** runs 88–108 with tick marks and a dot at each station. A needle slides to the tuned frequency, or jumps there with reduced motion.
- **Readout:** frequency + name, then format · "No. N in Denver".
- **Presets:** five buttons in rating order, each showing its frequency, with an accessible name of the station and its format. `aria-pressed` marks the tuned one.
- **Controls:**
  - Previous station / Play–Stop / Next station; skipping wraps around the ends.
  - Stop ends the stream. Play always reconnects, so you hear the broadcast as it is now, not from where you stopped.
  - Picking a station while the radio is on switches to it. While it's off, picking only tunes the dial.

**Status and failures:**
- A status line (polite live region) shows "Tuning…", "On air", "Buffering…" or a failure.
- **Failure:**
  - Each station has a list of stream addresses, tried in order.
  - A station has failed when every address errors, or when nothing plays within 15 s.
  - The failure reads: "Can't reach {name} from here. Some stations stream only in the US." plus a link to the station's own site (new tab).
- **Tuning static:** a short burst of noise while a station connects, through the Music slider. It stops when the station plays or fails, or after 3 s at most.

**Audio, memory and the rest of the panel:**
- **Audio:** goes through the mixer's Music channel (`bus(ctx,'music', bus(ctx,'master'))`), using `crossOrigin = 'anonymous'`. Without Web Audio it plays directly.
- **Memory:** the last station picked is kept on this device in `localStorage['vc-radio-station']`, a new key; no `rm-*` key is written.
- **Weather:** the "● LIVE" line and `tempFor` stay as they are.
- **Phones:** a slim bar with the station line and the three buttons. The dial, presets, title and weather line are hidden, and the status line shows only when there's a failure.
- **Local music:** the hub no longer plays `Assets/Music/playlist.json`. The files stay.

## Calls made while building (builder's)

**Panel layout:**
- The first layout (288 × 280 px) covered the wordmark and the Aspen label, so the panel is now 272 × 182 px.
- The skip buttons sit beside the dial. Play shares a row with the presets.
- The status line is visually hidden (still read out) unless a station fails.

**Copy and labels:**
- **Rank line:** the meta line reads "{format} · No. N". The sub line says "Denver's top 5 · Nielsen, Nov 2026", so "in Denver" is not repeated.
- **Lamp:** it reads ON AIR (dark when off, red when on), TUNING (blinking) or NO SIGNAL.

**Placement:**
- On desktop the panel sits at `bottom: 18px`.
- At 641–1199 px wide the hint moves into the space right of the radio, so neither covers the other or a marker.
- A failure hides the sub line and the weather line while it shows.

## Non-goals

- Song titles and now-playing data.
- Station logos: they're trademarks, so we show text only.
- Recording.
- Anything that gets around geo-blocking.

## Constraints

The standing ones still apply:
- Commit nothing and download nothing.
- Shared files take additive edits only.
- No `rm-*` writes.
- Audio stays silent in the pane while testing.
- No personal data in requests.
