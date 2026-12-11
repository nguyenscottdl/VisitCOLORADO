// Camera motion: head bob, zoom, render quality

import { SHAPE } from './hole.js';

const TAU = 2 * Math.PI;
const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return v.map((x) => x / l);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, k = 1) => a.map((x, i) => x + k * b[i]);
const scale = (a, k) => a.map((x) => x * k);

// Camera at distance d, 16° above the disk, rolled; bob shifts and rolls it
export function cameraBasis(d, { up = 0, side = 0, roll = 0 } = {}) {
  const inc = (SHAPE.incl * Math.PI) / 180;
  const rl = (SHAPE.roll * Math.PI) / 180 + roll;
  const p0 = [0, Math.sin(inc) * d, -Math.cos(inc) * d];
  const fwd = norm(scale(p0, -1));
  const r0 = norm(cross(fwd, [0, 1, 0]));
  const u0 = norm(cross(r0, fwd));
  return {
    pos: add(add(p0, u0, up), r0, side),
    fwd,
    right: add(scale(r0, Math.cos(rl)), u0, Math.sin(rl)),
    up: add(scale(u0, Math.cos(rl)), r0, -Math.sin(rl)),
  };
}

// Galaxy plane normal: the band runs diagonally just behind the hole
export function bandNormal({ fwd, right, up }) {
  return norm(add(scale(fwd, 0.08), norm(add(scale(right, -0.5), up, 0.87)), -0.997));
}

// Floating sway added to the camera
export function bob(t, d, reduced = false) {
  if (reduced) return { up: 0, side: 0, roll: 0, scale: 1 };
  const w = (period, phase = 0) => Math.sin((TAU * t) / period + phase);
  return {
    up: 0.012 * d * w(4.3),
    side: 0.008 * d * w(9.1, 1.3),
    roll: ((0.5 * Math.PI) / 180) * w(13.7, 0.4),
    scale: 1 + 0.01 * w(6.7, 2.1),
  };
}

// Short shake at the burst, scaled by the era's envelope
export function tremor(t, env, d, reduced = false) {
  if (reduced || !env) return { up: 0, side: 0, roll: 0 };
  return {
    up: 0.006 * d * env * Math.sin(TAU * 23 * t),
    side: 0.006 * d * env * Math.sin(TAU * 17 * t + 0.7),
    roll: ((0.25 * Math.PI) / 180) * env * Math.sin(TAU * 19 * t + 1.9),
  };
}

// Zoom target and eased distance, on a log scale
export function createZoom({ home = 16, min = 6, max = 120, tau = 0.25 } = {}) {
  const clamp = (d) => Math.min(max, Math.max(min, d));
  const z = {
    target: home,
    dist: home,
    wheel(dy) {
      z.target = clamp(z.target * Math.exp(dy * 0.0015));
    },
    key(k) {
      if (k === '+' || k === '=') z.target = clamp(z.target / 1.25);
      else if (k === '-' || k === '_') z.target = clamp(z.target * 1.25);
      else if (k === '0') z.target = home;
      else return false;
      return true;
    },
    pinch(ratio) {
      if (ratio > 0 && Number.isFinite(ratio)) z.target = clamp(z.target / ratio);
    },
    reset() {
      z.target = home;
    },
    set(d) {
      z.dist = d;
    },
    step(dt, reduced = false) {
      if (reduced || Math.abs(Math.log(z.dist / z.target)) < 1e-6) z.dist = z.target;
      else z.dist = Math.exp(Math.log(z.dist) + (Math.log(z.target) - Math.log(z.dist)) * (1 - Math.exp(-dt / tau)));
      return z.dist;
    },
  };
  return z;
}

// Render scale that follows the frame time
export function createQuality({ start = 0.75, min = 0.35, slow = 24, fast = 14, slowFor = 1000, fastFor = 3000, alpha = 0.1 } = {}) {
  let ema = null;
  let slowMs = 0;
  let fastMs = 0;
  const q = {
    scale: start,
    sample(dt) {
      ema = ema == null ? dt : ema + alpha * (dt - ema);
      if (ema > slow) {
        slowMs += dt;
        fastMs = 0;
      } else if (ema < fast) {
        fastMs += dt;
        slowMs = 0;
      } else {
        slowMs = 0;
        fastMs = 0;
      }
      if (slowMs >= slowFor && q.scale > min) {
        q.scale = Math.max(min, q.scale * 0.85);
        slowMs = 0;
      } else if (fastMs >= fastFor && q.scale < start) {
        q.scale = Math.min(start, q.scale * 1.1);
        fastMs = 0;
      }
      return q.scale;
    },
  };
  return q;
}
