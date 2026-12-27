// The electricity: every place, car and stretch of road is a circuit that the aurora disturbs, and dead ones wake while it storms

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const sm = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// smooth noise 0..1 along x
const wave = (x, seed) => {
  const i = Math.floor(x);
  const [a, b] = [hash(i + seed * 57), hash(i + 1 + seed * 57)];
  return a + (b - a) * sm(0, 1, x - i);
};
// how charged the air is, 0..1
export const charge = (em) => Math.min(1, 0.5 * (em?.aurora ?? 0) + 0.6 * (em?.surge ?? 0) + (em?.flash ?? 0));

// the magnetic weather as far as a house feels it: nothing until there is a real event
export function stirred(em) {
  const k = sm(0.42, 0.62, charge(em));
  return k > 0 ? { aurora: em.aurora * k, surge: em.surge * k, flash: em.flash * k } : null;
}

// how brightly a circuit burns at clock second s, 1 as usual: it swells and sinks with the aurora, and drops out in a surge
export function power(seed, s, em) {
  const c = charge(em);
  if (c <= 0) return 1;
  // bouts of trouble, a few seconds each, longer and closer in a surge
  const bout = sm(0.72 - 0.42 * c, 0.8 - 0.3 * c, wave(s / 2.6, seed + 3));
  const drop = hash(Math.floor(s * 14) + seed * 91) < 0.55 * bout * c ? 0.12 + 0.3 * hash(Math.floor(s * 14) + seed) : 1;
  return (1 + 0.6 * c * (wave(s * 1.9, seed) - 0.25)) * drop;
}

// how far dead lamps have woken, 0..1
export const awake = (em) => sm(0.42, 0.8, charge(em));
