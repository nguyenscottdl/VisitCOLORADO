// A hand at ease: how far each joint is bent at a moment, never quite still, with something small done now and then

// the bend of each finger's joints at rest, the first the straightest, and how far each stands off sideways
const REST = { a: [0.36, 0.5, 0.3], b: [0.58, 0.7, 0.4], c: [0.78, 0.86, 0.5] };
const SPLAY = { a: -0.085, b: -0.01, c: 0.095 };
// how often it does something, and for how long, seconds
const [EVERY, LASTS] = [5.2, 1.9];

const bump = (t) => (t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI) ** 2);
const drift = (s, n) => 0.5 * Math.sin(s * 0.83 + n * 2.1) + 0.32 * Math.sin(s * 1.47 + n * 4.7) + 0.18 * Math.sin(s * 2.6 + n * 1.3);
const chance = (n) => Math.abs(Math.sin(n * 127.1 + 3.7) * 43758.5) % 1;

// s: the moment in seconds; tap: seconds since you pointed at another part; quiet: at rest, for reduced motion
export function atEase(s, { tap = 9, quiet = false } = {}) {
  const live = quiet ? 0 : 1;
  const turn = Math.floor(s / EVERY);
  const at = (s - turn * EVERY) / LASTS;
  // a ripple through the fingers, a stretch, the thumb rubbed along the first finger, or two fingers drummed
  const deed = Math.floor(chance(turn) * 4);
  const fingers = {};
  ['a', 'b', 'c'].forEach((f, i) => {
    let more = 0;
    if (deed === 0) more = 0.5 * bump(at * 1.5 - 0.25 * (2 - i));
    else if (deed === 1) more = -0.36 * bump(at);
    else if (deed === 2) more = (f === 'a' ? 0.3 : 0.12) * bump(at);
    else if (f !== 'c') more = 0.34 * (bump(at * 2.4 - 0.45 * i) + bump(at * 2.4 - 1.1 - 0.45 * i));
    more = live * (more - (f === 'a' ? 0.3 : 0.08) * bump(tap / 0.42));
    fingers[f] = REST[f].map((v, k) => Math.max(0.02, v + more * [1, 0.8, 0.5][k] + live * [0.075, 0.06, 0.045][k] * drift(s, i * 3 + k)));
    fingers[f].splay = SPLAY[f] * (1 + live * (deed === 1 ? 1.1 * bump(at) : 0)) + live * 0.02 * drift(s * 0.8, 11 + i);
  });
  const rub = deed === 2 ? bump(at) * (1 + 0.35 * Math.sin(at * 17)) : 0;
  return {
    ...fingers,
    // how far the thumb is off its closed place, 0..1, and how far it is moved along the finger
    thumb: [0.42 + live * (0.09 * drift(s, 21) + (deed === 1 ? 0.3 * bump(at) : 0) - 0.3 * rub), live * (0.05 * drift(s, 23) + 0.2 * rub)],
    // the wrist: nodding, rolling and turning
    wrist: [live * (0.045 * drift(s * 0.7, 31) + (deed === 1 ? 0.07 * bump(at) : 0)), live * 0.05 * drift(s * 0.6, 33), live * 0.04 * drift(s * 0.65, 35)],
  };
}
