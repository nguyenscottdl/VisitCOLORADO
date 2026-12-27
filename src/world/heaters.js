// Electric heaters of many makes: quartz tubes on a foot, a copper bowl, a tall carbon lamp, two bars and a shelf, fins full of oil, a flat panel

import { next } from './fitted.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const tint = (t, k) => (Array.isArray(t) ? t.map((v) => v * k) : t * k);
const PALE = [1.2, 1.17, 1.06];
const BLACK = [0.24, 0.24, 0.26];
const bk = (f, kind, p, s, tone = 1, o = {}) => f.block(kind, p, s, o.rot ?? FLAT, { bevel: Math.min(0.012, 0.22 * Math.min(...s)), tone, ...o });
const turned = (f, kind, [x, y, z], line, n = 20, o = {}) => f.tube(kind, line.map(([h]) => [x, y + h, z]), line.map(([, r]) => r), n, o);
const ring = (r, z, n = 28) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos((i / n) * TAU), r * Math.sin((i / n) * TAU), z]);
// its lead along the floor to the wall behind it
const lead = (f, [x, y, z], back, side = 1) => {
  f.tube('rubber', [[x, y, z], [x + side * 0.04, 0.03, z - 0.02], [x + side * 0.12, 0.011, mix(z, back, 0.35)], [x + side * 0.05, 0.011, mix(z, back, 0.7)], [x + side * 0.09, 0.02, back + 0.02], [x + side * 0.09, 0.2, back + 0.012]], 0.0055, 6, { tone: 1.2 });
  bk(f, 'leafplastic', [x + side * 0.09, 0.23, back + 0.012], [0.034, 0.05, 0.026], [0.5, 0.5, 0.52]);
};
// a knob on the face z, its mark up
const knob = (f, [x, y, z], r, tone, dial = [1.6, 0.3, 0.2]) => {
  f.tube('leafplastic', [[x, y, z], [x, y, z + 0.018]], [r, r * 0.86], 18, { tone });
  bk(f, 'leafplastic', [x, y + r * 0.45, z + 0.0185], [0.004, r * 0.7, 0.003], dial, { bevel: 0.001 });
};
const glowing = (f, lamp, p, power, reach, hot) => f.mark('light', p, { colour: 'ember', power, reach, lamp, what: 'electric heater', hot });

export const HEATERS = {
  // two quartz tubes one over the other before a bent reflector, on a wide foot
  quartz(f, { tone = [1.12, 1.06, 0.92] }) {
    const lamp = next(f);
    const [W, H, Y] = [0.44, 0.36, 0.08];
    bk(f, 'leafplastic', [0, 0.02, 0], [0.4, 0.04, 0.24], tint(tone, 0.62), { bevel: 0.012 });
    bk(f, 'leafplastic', [0, 0.06, -0.02], [0.22, 0.05, 0.1], tint(tone, 0.8));
    // its case, open in front
    bk(f, 'leafplastic', [0, Y + H / 2, -0.05], [W, H, 0.05], tone, { bevel: 0.018 });
    for (const k of [-1, 1]) bk(f, 'leafplastic', [k * (W / 2 - 0.014), Y + H / 2, 0.01], [0.028, H, 0.13], tone, { bevel: 0.01 });
    for (const y of [Y + 0.012, Y + H - 0.03]) bk(f, 'leafplastic', [0, y, 0.01], [W, y > 0.2 ? 0.06 : 0.026, 0.13], tone, { bevel: 0.01 });
    f.sheet('brushed', (u, v) => { const t = v * Math.PI * 2; return [mix(-W / 2 + 0.028, W / 2 - 0.028, u), mix(Y + 0.025, Y + H - 0.06, v), -0.022 + 0.026 * Math.cos(t) ** 2]; }, 2, 20, { w: 0.4, d: 0.36, flip: true, tone: 1.1 });
    for (const y of [0.175, 0.31]) {
      f.tube(`glow:ember${lamp}`, [[-0.165, y, 0.022], [0.165, y, 0.022]], 0.0095, 10, { cap: false });
      for (const k of [-1, 1]) f.tube('china', [[k * 0.16, y, 0.022], [k * 0.188, y, 0.022]], 0.015, 10, { tone: 3 });
    }
    for (let i = 0; i < 9; i++) f.tube('brushed', [[-W / 2 + 0.03, Y + 0.04 + i * 0.0325, 0.066], [W / 2 - 0.03, Y + 0.04 + i * 0.0325, 0.066]], 0.0022, 5, { cap: false, tone: 0.9 });
    for (const x of [-0.1, 0.1]) f.tube('brushed', [[x, Y + 0.03, 0.068], [x, Y + H - 0.06, 0.068]], 0.003, 5, { cap: false, tone: 0.9 });
    // two keys and a string to pull on top, a grip behind
    for (const x of [-0.05, 0.02]) bk(f, 'leafplastic', [x, Y + H + 0.004, 0.02], [0.05, 0.014, 0.03], x < 0 ? [1.5, 0.36, 0.2] : [0.7, 0.7, 0.7], { rot: [0.12, 0, 0] });
    f.tube('leafplastic', [[-0.08, Y + H - 0.01, -0.05], [-0.08, Y + H + 0.045, -0.055], [0.08, Y + H + 0.045, -0.055], [0.08, Y + H - 0.01, -0.05]], 0.009, 8, { tone: BLACK });
    lead(f, [0.16, 0.12, -0.075], -0.156);
    glowing(f, lamp, [0, 0.27, 0.3], 3.1, 4.6, 3);
  },
  // a round dish of copper with a coil glowing at its middle behind a cage of wire
  bowl(f, { tone = [0.62, 0.7, 0.66] }) {
    const lamp = next(f);
    turned(f, 'leafplastic', FLAT, [[0, 0.155], [0.014, 0.16], [0.03, 0.12], [0.045, 0.03], [0.06, 0.018]], 28, { tone });
    f.tube('brushed', [[0, 0.05, 0], [0, 0.2, -0.01]], 0.011, 10);
    for (const k of [-1, 1]) f.tube('brushed', [[0, 0.19, -0.01], [k * 0.13, 0.22, -0.01], [k * 0.2, 0.32, -0.01], [k * 0.205, 0.38, -0.005]], 0.007, 8);
    f.within([0, 0.38, 0], [-0.16, 0, 0], () => {
      const deep = (r) => -0.11 * (1 - (r / 0.2) ** 2);
      const dish = (off, o) => f.sheet(o.kind, (u, v) => { const r = 0.012 + 0.188 * v; const a = u * TAU; return [r * Math.cos(a), r * Math.sin(a), deep(r) + off]; }, 34, 9, { w: 1.2, d: 0.2, loop: true, ...o });
      dish(0, { kind: 'copper', tone: 1.7 });
      dish(-0.006, { kind: 'leafplastic', tone, flip: true });
      f.tube('leafplastic', ring(0.202, 0), 0.007, 8, { cap: false, tone });
      for (const k of [-1, 1]) f.tube('leafplastic', [[k * 0.2, 0, 0], [k * 0.225, 0, 0]], 0.018, 12, { tone: BLACK });
      // the coil on its cone of china
      f.tube('bone', [[0, 0, -0.112], [0, 0, -0.06], [0, 0, -0.03], [0, 0, 0.0]], [0.028, 0.024, 0.02, 0.013], 14, { tone: 1.3 });
      f.tube(`glow:ember${lamp}`, Array.from({ length: 61 }, (_, i) => { const t = i / 60; const r = mix(0.029, 0.018, t); return [r * Math.cos(t * TAU * 7), r * Math.sin(t * TAU * 7), mix(-0.075, -0.006, t)]; }), 0.0036, 5, { cap: false });
      // the cage over it
      for (const [r, z] of [[0.06, 0.066], [0.12, 0.048], [0.17, 0.02]]) f.tube('brushed', ring(r, z), 0.002, 5, { cap: false, tone: 1.1 });
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; f.tube('brushed', [[0.2, 0], [0.17, 0.02], [0.12, 0.048], [0.06, 0.066], [0, 0.071]].map(([r, z]) => [r * Math.cos(a), r * Math.sin(a), z]), 0.0022, 5, { cap: false, tone: 1.1 }); }
    });
    bk(f, 'leafplastic', [0.07, 0.034, 0.09], [0.05, 0.014, 0.026], [1.5, 0.36, 0.2], { rot: [0.3, 0, 0] });
    lead(f, [0, 0.03, -0.13], -0.226, -1);
    glowing(f, lamp, [0, 0.4, 0.3], 2.9, 4.6, 3);
  },
  // a slim tower that turns on its foot, one long tube standing behind its bars
  carbon(f, { tone = BLACK }) {
    const lamp = next(f);
    turned(f, 'leafplastic', FLAT, [[0, 0.135], [0.016, 0.14], [0.032, 0.125], [0.04, 0.05], [0.07, 0.045]], 28, { tone: tint(tone, 1.5) });
    f.within([0, 0.07, 0], [0, 0.22, 0], () => {
      const [W, H, R] = [0.17, 0.78, 0.085];
      // its case: a half round back between two caps, open in front
      f.sheet('leafplastic', (u, v) => { const a = Math.PI * (1 + u); return [R * Math.cos(a), v * H, R * Math.sin(a) * 0.9]; }, 18, 1, { w: 0.27, d: H, tone });
      f.sheet('brushed', (u, v) => { const a = Math.PI * (1 + u); return [(R - 0.006) * Math.cos(a), mix(0.03, H - 0.12, v), (R - 0.006) * Math.sin(a) * 0.85]; }, 18, 1, { w: 0.27, d: H, flip: true, tone: 1.2 });
      for (const [y, h] of [[0, 0.04], [H - 0.13, 0.13]]) f.tube('leafplastic', [[0, y, -0.004], [0, y + h, -0.004]], [R + 0.004, R + 0.004], 26, { tone });
      for (const k of [-1, 1]) bk(f, 'leafplastic', [k * (R - 0.004), H / 2, 0.006], [0.012, H, 0.024], tone);
      f.tube(`glow:ember${lamp}`, [[0, 0.07, -0.012], [0, H - 0.17, -0.012]], 0.0085, 10, { cap: false });
      for (const y of [0.055, H - 0.155]) f.tube('china', [[0, y - 0.015, -0.012], [0, y + 0.015, -0.012]], 0.014, 10, { tone: 3 });
      for (let i = 0; i < 17; i++) { const y = 0.065 + i * 0.0355; f.tube('brushed', [-1, -0.5, 0, 0.5, 1].map((k) => [k * (R - 0.006), y, 0.012 + 0.052 * (1 - k * k)]), 0.0019, 5, { cap: false, tone: 1 }); }
      knob(f, [0, H - 0.065, R - 0.004], 0.024, tint(PALE, 0.8));
      bk(f, 'leafplastic', [0, H - 0.02, R - 0.001], [0.07, 0.012, 0.006], tint(PALE, 0.7));
    });
    lead(f, [0.06, 0.03, -0.12], -0.196);
    glowing(f, lamp, [0.05, 0.42, 0.28], 3.2, 4.8, 3.2);
  },
  // the old sort: two bars in a square case of enamel with a shelf over them to keep a kettle warm
  twobar(f, { tone = [0.5, 0.74, 0.7], kettle = true }) {
    const lamp = next(f);
    const [W, H] = [0.5, 0.42];
    for (const x of [-1, 1]) for (const z of [-0.07, 0.08]) turned(f, 'rubber', [x * (W / 2 - 0.04), 0, z], [[0, 0.018], [0.03, 0.014]], 10, { tone: 1.3 });
    bk(f, 'hull', [0, 0.03 + H / 2, -0.085], [W, H, 0.03], tone);
    for (const k of [-1, 1]) bk(f, 'hull', [k * (W / 2 - 0.012), 0.03 + H / 2, 0], [0.024, H, 0.2], tone);
    for (const y of [0.042, 0.03 + H - 0.012]) bk(f, 'hull', [0, y, 0], [W, 0.024, 0.2], tone);
    f.sheet('brushed', (u, v) => [mix(-W / 2 + 0.024, W / 2 - 0.13, u), mix(0.056, 0.03 + H - 0.026, v), -0.066 + 0.05 * (2 * v - 1) ** 2], 2, 14, { w: 0.36, d: 0.4, flip: true, tone: 1 });
    for (const y of [0.165, 0.32]) {
      // a wire wound on a bar of clay
      f.tube('china', [[-0.21, y, 0.01], [0.105, y, 0.01]], 0.0085, 10, { tone: 2 });
      f.tube(`glow:ember${lamp}`, Array.from({ length: 121 }, (_, i) => { const t = i / 120; return [mix(-0.2, 0.095, t), y + 0.0115 * Math.cos(t * TAU * 20), 0.01 + 0.0115 * Math.sin(t * TAU * 20)]; }), 0.0032, 4, { cap: false });
    }
    for (let i = 0; i < 10; i++) f.tube('brushed', [[-W / 2 + 0.022, 0.075 + i * 0.0355, 0.082], [W / 2 - 0.126, 0.075 + i * 0.0355, 0.082]], 0.0025, 5, { cap: false });
    bk(f, 'hull', [W / 2 - 0.074, 0.03 + H / 2, 0.082], [0.1, H - 0.05, 0.022], tint(tone, 0.78));
    knob(f, [W / 2 - 0.074, 0.33, 0.093], 0.028, PALE);
    bk(f, `glow:ember${lamp}`, [W / 2 - 0.074, 0.24, 0.094], [0.012, 0.012, 0.004]);
    for (let i = 0; i < 4; i++) bk(f, 'void', [W / 2 - 0.074, 0.1 + i * 0.022, 0.0935], [0.06, 0.007, 0.002]);
    if (kettle) {
      const [x, y] = [-0.08, 0.03 + H];
      turned(f, 'brushed', [x, y, -0.005], [[0, 0.07], [0.014, 0.084], [0.07, 0.08], [0.105, 0.045], [0.115, 0.03], [0.12, 0.012], [0.135, 0.014]], 20, { tone: 0.95 });
      f.tube('brushed', [[x - 0.07, y + 0.045, -0.005], [x - 0.125, y + 0.095, -0.005]], [0.017, 0.009], 9);
      f.tube('wood', Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [x + 0.066 * Math.cos(a), y + 0.09 + 0.085 * Math.sin(a), -0.005]; }), 0.0065, 7, { cap: false, tone: 0.7 });
    }
    lead(f, [W / 2 - 0.05, 0.1, -0.1], -0.176);
    glowing(f, lamp, [-0.05, 0.28, 0.32], 3.3, 4.8, 3.2);
  },
  // nine fins full of oil on castors, a box of knobs at its end; hardly any light, a deal of warmth
  oilfins(f, { tone = PALE }) {
    const lamp = next(f);
    const [n, H] = [9, 0.52];
    for (let i = 0; i < n; i++) {
      const x = -0.27 + i * 0.056;
      f.within([x, 0.09, 0], [0, 0, 0], () => {
        // each fin pressed from two skins, rounded at its corners
        const line = Array.from({ length: 24 }, (_, k) => { const a = (k / 24) * TAU; const [c, s] = [Math.cos(a), Math.sin(a)]; return [Math.sign(c) * Math.abs(c) ** 0.35 * 0.075, H / 2 + Math.sign(s) * Math.abs(s) ** 0.3 * (H / 2)]; });
        for (const k of [-1, 1]) f.sheet('leafplastic', (u, v) => { const j = u * 24; const [p, q] = [line[Math.floor(j) % 24], line[(Math.floor(j) + 1) % 24]]; const t = j % 1; const [z, y] = [mix(p[0], q[0], t), mix(p[1], q[1], t)]; return [k * (v < 0.99 ? 0.017 * (1 - v ** 3 * 0.82) : 0.003), mix(H / 2, y, v), z * v]; }, 24, 4, { w: 1.1, d: 0.2, loop: true, flip: k > 0, pole: [k, 0, 0], tone });
      });
    }
    // the two pipes they hang on
    for (const y of [0.165, H + 0.015]) f.tube('leafplastic', [[-0.3, y, 0], [0.24, y, 0]], 0.026, 14, { tone: tint(tone, 0.95) });
    bk(f, 'leafplastic', [0.275, 0.09 + H / 2, 0], [0.09, H + 0.02, 0.15], tint(tone, 0.96), { bevel: 0.016 });
    bk(f, 'leafplastic', [0.322, 0.09 + H * 0.62, 0], [0.006, 0.26, 0.11], [0.5, 0.5, 0.54]);
    for (const y of [0.34, 0.44]) f.within([0.325, y, 0], [0, Math.PI / 2, 0], () => knob(f, [0, 0, 0], 0.03, tint(PALE, 0.86)));
    for (const z of [-0.02, 0.02]) bk(f, `glow:ember${lamp}`, [0.326, 0.525, z], [0.004, 0.012, 0.016]);
    // the axles, their wheels, and its lead wound on a hook
    for (const x of [-0.2, 0.19]) {
      f.tube('steel', [[x, 0.055, -0.13], [x, 0.055, 0.13]], 0.007, 8);
      bk(f, 'steel', [x, 0.08, 0], [0.05, 0.03, 0.1], 1.2);
      for (const z of [-0.13, 0.13]) f.tube('rubber', [[x, 0.03, z - 0.012], [x, 0.03, z + 0.012]], 0.03, 16, { tone: 1.5 });
      for (const z of [-0.13, 0.13]) bk(f, 'steel', [x, 0.045, z], [0.02, 0.034, 0.03], 1.2);
    }
    f.tube('leafplastic', [[0.14, 0.09 + H - 0.01, 0], [0.14, 0.09 + H + 0.05, 0], [0.27, 0.09 + H + 0.05, 0], [0.27, 0.09 + H - 0.01, 0]], 0.011, 8, { tone: BLACK });
    lead(f, [0.24, 0.13, -0.075], -0.196);
    glowing(f, lamp, [0.42, 0.5, 0.16], 0.5, 1.8, 3.4);
  },
  // a thin panel on two feet, slots along its top, a dial at its side
  panelheat(f, { tone = PALE }) {
    const lamp = next(f);
    const [W, H] = [0.72, 0.42];
    for (const x of [-0.27, 0.27]) { bk(f, 'leafplastic', [x, 0.018, 0], [0.034, 0.036, 0.25], BLACK, { bevel: 0.01 }); bk(f, 'leafplastic', [x, 0.05, 0], [0.03, 0.05, 0.05], BLACK); }
    bk(f, 'leafplastic', [0, 0.07 + H / 2, 0], [W, H, 0.055], tone, { bevel: 0.018 });
    bk(f, 'leafplastic', [-0.045, 0.07 + H / 2 - 0.01, 0.0285], [W - 0.17, H - 0.09, 0.005], tint(tone, 1.05), { bevel: 0.004 });
    // folds pressed in its face, and the slots the warm air leaves by
    for (let i = 0; i < 11; i++) bk(f, 'leafplastic', [-0.045, 0.125 + i * 0.03, 0.033], [W - 0.21, 0.01, 0.006], tint(tone, 0.93), { bevel: 0.0025 });
    f.fine(() => { for (let i = 0; i < 26; i++) bk(f, 'void', [-0.31 + i * 0.0245, 0.0705 + H, 0], [0.012, 0.0016, 0.03]); });
    knob(f, [W / 2 - 0.05, 0.38, 0.0275], 0.026, tint(PALE, 0.8));
    bk(f, 'leafplastic', [W / 2 - 0.05, 0.29, 0.03], [0.034, 0.05, 0.008], [0.9, 0.24, 0.16], { rot: [0.1, 0, 0] });
    bk(f, `glow:ember${lamp}`, [W / 2 - 0.05, 0.235, 0.029], [0.014, 0.008, 0.003]);
    lead(f, [-0.3, 0.12, -0.03], -0.166, -1);
    glowing(f, lamp, [0.3, 0.3, 0.2], 0.5, 1.8, 3);
  },
};
