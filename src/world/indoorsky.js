// The light that comes in at a window: pale by day whatever colour the sky is, green only while an aurora burns at night

import { charge, stirred } from './power.js';

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const DAY = [0.86, 0.95, 1];
const SUN = [1, 0.94, 0.82];
const MOON = [0.8, 0.92, 1];
const AURORA = [0.05, 1, 0.3];

// k: the sky of that time, as skyAt gives it; em: the magnetic weather. glow: the sky at the panes; colour: the sun's or moon's light, both linear; more: how much brighter the panes are for the event; em: as much of the weather as the house feels, none by day
export function roomSky(k, em) {
  const byBody = k.bodyI > k.sunI;
  const air = mix(k.fog.map(linear), k.zenith.map(linear), 0.25);
  const top = Math.max(0.02, ...air);
  const glow = mix(air.map((v) => v / top), DAY, 0.94);
  const dark = 1 - Math.min(1, 5 * k.day);
  const felt = { aurora: em.aurora * dark, surge: em.surge * dark, flash: em.flash * dark };
  const event = stirred(felt) ? charge(felt) : 0;
  return { glow: mix(glow, AURORA, 0.7 * event), colour: mix((byBody ? k.bodyCol : k.sunCol).map(linear), byBody ? MOON : SUN, 0.86), more: event > 0 ? 0.05 * event + 0.5 * event * felt.flash : 0, em: felt };
}
