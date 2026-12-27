// Christmas trees of three sorts: one that stands in a room, a small one for a desk or a shelf, and the lights and glass on a spruce out in a yard

import { next } from './fitted.js';

const TAU = Math.PI * 2;
const FLAT = [0, 0, 0];
const mix = (a, b, t) => a + (b - a) * t;
const RED = [1.7, 0.26, 0.2];

// how far out a great spruce's boughs come, in thousandths of its height: from its foot up, each row all the way round it
const REACH = `153 190 177 152 12 13 154 142 13 12 151 180 192 12 13 12 162 161 148 13
147 176 165 148 12 129 163 207 163 12 145 166 179 153 12 136 153 156 135 121
184 162 154 136 118 191 156 185 161 122 132 156 167 142 119 127 144 145 129 117
179 148 142 126 176 187 142 171 146 119 126 143 151 136 116 210 134 135 118 170
168 134 130 118 164 174 146 149 135 111 211 133 136 121 185 203 125 128 110 159
158 139 120 131 177 162 139 131 118 185 203 120 124 112 178 189 151 117 129 149
147 129 118 126 164 154 129 119 138 171 182 151 112 137 164 175 146 121 125 157
142 116 116 133 152 141 119 118 125 157 168 137 121 124 149 160 132 119 130 149
132 109 151 128 140 134 125 136 120 136 146 127 111 122 138 146 120 108 126 141
121 138 141 120 135 122 122 128 114 127 132 111 108 116 129 128 110 109 118 133
115 124 132 116 127 113 114 121 108 120 111 105 123 155 123 112 143 165 111 125
107 115 122 110 118 106 107 114 105 114 100 115 128 144 116 106 139 153 117 117
99 105 113 102 110 122 106 106 155 108 115 106 117 133 116 101 127 136 130 109
91 96 103 97 101 109 103 128 144 116 104 98 107 117 104 112 110 119 119 102
85 86 94 92 82 96 92 107 122 103 92 87 97 106 93 101 101 102 115 94
77 116 84 87 71 83 113 91 122 93 82 80 86 95 79 91 97 96 109 82
103 110 91 94 79 101 110 101 118 92 107 122 94 109 76 88 92 89 100 88
89 99 84 87 80 88 98 110 101 85 99 108 89 99 84 81 85 98 89 78
80 86 73 78 69 80 86 106 86 74 86 92 77 95 73 74 79 95 116 69
67 86 109 111 59 67 83 94 86 74 71 87 110 92 80 67 77 86 103 95
70 82 97 103 92 69 75 83 80 73 64 83 98 81 73 65 68 78 91 81
61 67 78 84 78 63 60 71 72 64 58 68 79 71 65 59 60 68 78 68
93 53 61 65 76 82 61 59 62 87 75 53 61 63 94 85 55 59 64 81
90 66 52 62 83 76 60 50 64 84 80 59 49 67 81 79 61 49 57 99
83 63 53 60 71 67 57 53 59 71 67 58 54 58 70 68 56 62 66 89
63 85 63 66 59 80 88 73 76 57 82 89 69 72 59 55 87 61 63 67
78 83 63 61 59 75 79 66 66 59 76 81 67 70 59 80 85 64 57 58
65 70 58 53 54 64 66 56 55 57 64 69 58 57 56 66 71 58 53 56
52 57 47 49 46 50 54 46 52 46 53 56 55 63 46 53 57 48 48 46
34 36 40 44 38 34 36 40 43 38 34 68 43 50 41 35 34 38 41 35
55 70 52 34 29 50 59 48 34 42 56 63 51 36 30 54 65 49 34 28
50 58 50 41 51 46 49 43 39 50 45 51 45 40 43 50 56 49 40 46
39 40 36 36 47 44 39 33 36 41 40 40 33 32 42 40 41 37 34 40
28 24 24 26 31 40 26 24 26 29 29 24 24 26 30 29 24 24 26 30
33 29 25 26 32 37 34 35 27 34 43 34 27 25 28 33 29 29 25 28
26 27 31 26 24 27 27 29 26 26 29 29 34 26 24 27 25 26 24 24
17 19 21 18 16 17 19 20 18 16 17 19 21 18 17 17 19 21 17 16
23 21 17 17 20 24 20 18 18 24 32 26 19 17 20 23 21 17 17 19
18 16 15 17 19 18 16 15 16 17 20 18 16 15 16 18 16 15 18 23
2 2 3 18 19 2 3 17 21 22 3 3 2 23 24 3 2 16 24 26
17 18 16 18 18 15 13 16 19 19 16 14 18 20 20 17 17 17 23 24
15 15 12 11 15 15 12 12 17 18 12 11 17 17 12 11 16 16 12 11`.split('\n').map((l) => l.split(' ').map((v) => +v / 1000));
export function reach(up, a) {
  const n = REACH[0].length;
  const y = Math.min(REACH.length - 1, Math.max(0, Math.floor((up + 0.014) * REACH.length)));
  const q = ((((a / TAU) % 1) + 1) % 1) * n - 0.5 + n;
  const j = Math.floor(q);
  return mix(REACH[y][j % n], REACH[y][(j + 1) % n], q - j);
}

// a bough from the middle of the frame out along x: a wire with needles all round it, thinner to its tip, hanging a little
function bough(f, len, w, droop, gap, tone, sides = 3) {
  const teeth = Math.max(4, Math.round(len / gap));
  for (let s = 0; s < sides; s++) {
    const t = (s / sides) * Math.PI + 0.3;
    const [c, q] = [Math.cos(t), Math.sin(t)];
    f.sheet('vine', (u, v) => {
      const k = Math.round(u * teeth * 2);
      const e = 2 * v - 1;
      const out = Math.abs(e) * w * (1 - 0.72 * u * u) * (k % 2 ? 1 : 0.3);
      // each needle's tip a little off the comb, so it lies over the next one
      const lift = k % 2 ? 0.16 * out : 0;
      return [len * u + (k % 2 ? 0.7 * out : 0), -droop * u * u + Math.sign(e) * out * q - lift * c, Math.sign(e) * out * c + lift * q];
    }, teeth * 2, 2, { w: len, d: w, tone, spread: 0.12, shade: (u, v) => 0.5 + 0.35 * u + 0.4 * Math.abs(2 * v - 1) });
  }
}
// boughs in rings from y0 up to y1, r wide at the foot; gives back the spots at their tips
function crown(f, { y0, y1, r, rings, n, w, gap, tone, sides }) {
  const tips = [];
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const R = mix(r, r * 0.13, t ** 0.92);
    const k = Math.max(4, Math.round(mix(n, 4, t)));
    for (let j = 0; j < k; j++) {
      const a = ((j + 0.5 * (i % 2)) / k) * TAU + f.jit(0.12) + i * 0.4;
      const len = R * (0.88 + 0.2 * f.r());
      const up = mix(-0.08, 0.75, t) + f.jit(0.08);
      const y = mix(y0, y1, t) + f.jit(0.012);
      const droop = len * 0.14 * (1 - t);
      f.within([0, y, 0], [0, -a, up], () => bough(f, len, w, droop, gap, tone, sides));
      const [c, s] = [Math.cos(up), Math.sin(up)];
      const out = len * c + droop * s;
      tips.push({ p: [out * Math.cos(a), y + len * s - droop * c, out * Math.sin(a)], a, t });
    }
  }
  return tips;
}
const star = (R) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; const q = i % 2 ? R * 0.44 : R; return [-q * Math.sin(a), q * Math.cos(a)]; });
const topped = (f, y, R, tone, kind = 'brass') => { for (const a of [0, Math.PI / 2]) f.within([0, y, 0], [0, a, 0], () => f.slab(kind, star(R), R * 0.16, { z: R * 0.08, tone })); };
// one glass ball, its cap and its thread
function ball(f, [x, y, z], s, [kind, tone]) {
  f.stone(kind, [x, y - s * 0.72, z], [s, s, s], FLAT, { round: 1, rough: 0, n: s > 0.03 ? 5 : 3, tone });
  f.tube('brass', [[x, y - s * 0.25, z], [x, y - s * 0.08, z]], s * 0.13, 7, { tone: 1.3 });
}
const GLASS = [['red', 1.6], ['brass', 1.5], ['steel', 2.1], ['paint', [0.14, 0.28, 0.52]], ['red', 1.1]];
// the same out of doors, in one paint
const ENAMEL = [[0.9, 0.09, 0.07], [0.98, 0.6, 0.15], [1.25, 1.28, 1.3], [0.12, 0.27, 0.56], [0.55, 0.05, 0.05]].map((tone) => ['hull', tone]);
// a lead of little lamps wound round it, up from its foot, its bulbs on lamp no's own glass
function lead(f, { y0, y1, r, turns, bulbs, size, colours, no = '', wire = 0.0016 }) {
  const N = bulbs * 2;
  const at = (i) => { const t = i / N; const a = t * TAU * turns; const q = mix(r, r * 0.16, t ** 0.92) * 0.93; return [q * Math.cos(a), mix(y0, y1, t) - (i % 2 ? 0 : size * 1.4), q * Math.sin(a)]; };
  f.tube('rubber', Array.from({ length: N + 1 }, (_, i) => at(i)), wire, 4, { cap: false, tone: [0.3, 0.6, 0.36] });
  for (let i = 1; i < N; i += 2) {
    const p = at(i);
    f.stone(`glow:${colours[((i - 1) / 2) % colours.length]}${no}`, [p[0] * 1.03, p[1] + size * 0.6, p[2] * 1.03], [size, size * 1.7, size], [f.jit(0.6), 0, f.jit(0.6)], { round: 1, rough: 0, n: 2 });
  }
}
// a wrapped box, a ribbon both ways round it
function present(f, x, z, [w, h, d], turn, tone, ribbon) {
  f.within([x, 0, z], [0, turn, 0], () => {
    f.block('paint', [0, h / 2, 0], [w, h, d], FLAT, { bevel: 0.004, tone });
    f.block(ribbon, [0, h / 2 + 0.0008, 0], [0.018, h + 0.003, d + 0.004], FLAT, { bevel: 0.001, tone: 1.5 });
    f.block(ribbon, [0, h / 2 + 0.0008, 0], [w + 0.004, h + 0.003, 0.018], FLAT, { bevel: 0.001, tone: 1.5 });
    for (const k of [-1, 1]) f.tube(ribbon, [[0, h + 0.002, 0], [k * 0.02, h + 0.022, 0.004], [k * 0.038, h + 0.018, 0], [k * 0.028, h + 0.006, -0.004], [0, h + 0.003, 0]], 0.003, 5, { cap: false, tone: 1.5 });
  });
}
const PARTY = ['fairyred', 'fairygold', 'fairygreen', 'fairyblue'];
const GREEN = [0.5, 0.78, 0.6];

export const FIRS = {
  // the one in a room: on a foot under a red cloth, lamps, glass, wadding for snow, paper rings, what is still wrapped lying under it; it can have been knocked over
  roomfir(f, { high = 1.5, tone = GREEN, colours = PARTY, wadding = true, chain = true, gifts = 3, lit = true, over = false }) {
    const lamp = lit ? next(f) : '';
    const tree = () => {
      const r = 0.36;
      f.tube('steel', [[0, 0, 0], [0, 0.2, 0]], 0.02, 12);
      for (let i = 0; i < 4; i++) { const a = i * (TAU / 4) + 0.4; f.tube('steel', [[0, 0.09, 0], [0.13 * Math.cos(a), 0.03, 0.13 * Math.sin(a)], [0.19 * Math.cos(a), 0.008, 0.19 * Math.sin(a)]], 0.008, 7); }
      f.tube('bark', [[0, 0.17, 0], [0, high * 0.6, 0], [0, high - 0.03, 0]], [0.018, 0.012, 0.005], 8, { tone: 0.8 });
      const tips = crown(f, { y0: 0.27, y1: high - 0.08, r, rings: 14, n: 13, w: 0.05, gap: 0.017, tone });
      lead(f, { y0: 0.27, y1: high - 0.1, r, turns: 6.5, bulbs: 54, size: 0.013, colours, no: lamp });
      tips.forEach(({ p, a, t }, i) => {
        if (i % 3 === 0 && t < 0.95) ball(f, [p[0] * 0.95, p[1] - 0.006, p[2] * 0.95], 0.03 + 0.018 * f.r() * (1 - t * 0.5), GLASS[i % 5]);
        else if (wadding && i % 4 === 1) f.within([p[0] * 0.76, p[1] + 0.022, p[2] * 0.76], [0, -a, 0], () => f.stone('cloth', FLAT, [0.085, 0.022, 0.05], [0, f.jit(0.5), 0], { round: 0.9, rough: 0.12, n: 4, tone: [1.9, 1.9, 1.92] }));
      });
      // rings of coloured paper hooked into each other
      if (chain) {
        const N = 84;
        for (let i = 0; i < N; i++) {
          const t = i / N;
          const a = t * TAU * 3 + 1;
          const q = mix(r, r * 0.2, t) * 0.99;
          f.within([q * Math.cos(a), mix(0.36, high - 0.24, t) - 0.03 * Math.abs(Math.sin(a * 2.5)), q * Math.sin(a)], [i % 2 ? 0 : Math.PI / 2, -a + Math.PI / 2, 0], () => f.sheet('paint', (u, v) => { const b = u * TAU; return [0.019 * Math.cos(b), 0.012 * Math.sin(b), (v - 0.5) * 0.009]; }, 10, 1, { loop: true, both: true, w: 0.1, d: 0.01, tone: [[1.6, 0.4, 0.34], [1.5, 1.2, 0.3], [0.4, 0.9, 0.5], [0.4, 0.6, 1.3], [1.5, 0.7, 0.9]][i % 5] }));
        }
      }
      topped(f, high + 0.035, 0.062, 1.4);
    };
    if (over) f.within([0, 0.17, 0], [Math.PI / 2 - 0.17, 0, 0], () => f.within([0, -0.3, 0], FLAT, tree));
    else {
      tree();
      // the cloth over its foot, lying in folds
      f.sheet('cloth', (u, v) => { const a = u * TAU; const q = 0.03 + 0.24 * v; return [q * Math.cos(a) * (1 + 0.05 * v * Math.sin(a * 5)), 0.105 * (1 - v) ** 1.5 + 0.004 + 0.016 * v * (0.5 + 0.5 * Math.sin(a * 9 + 1)) * Math.sin(v * Math.PI), q * Math.sin(a) * (1 + 0.05 * v * Math.cos(a * 4))]; }, 54, 8, { loop: true, flip: true, w: 1.5, d: 0.3, tone: [0.62, 0.1, 0.09] });
    }
    const at = [[0.26, 0.2, [0.17, 0.1, 0.13], 0.4, [0.5, 0.14, 0.12], 'brass'], [-0.23, 0.24, [0.13, 0.13, 0.13], -0.3, [0.22, 0.44, 0.34], 'red'], [0.05, 0.31, [0.2, 0.06, 0.12], 0.15, [1.1, 1.0, 0.8], 'red']];
    if (!over) for (const [x, z, s, a, t, ribbon] of at.slice(0, gifts)) present(f, x, z, s, a, t, ribbon);
    if (lit) f.mark('light', [0, high * 0.5, 0.42], { colour: colours[0] === 'fairyblue' ? 'fairyblue' : 'fairygold', power: 1.1, reach: 2.6, lamp, what: 'christmas tree' });
    f.mark('fir', [0, 0, 0], { sort: 'room' });
  },
};

// a small one in a pot, standing on whatever is at y in the frame; dead: its lamps never come on
export function topFir(f, { high = 0.36, tone = GREEN, colours = ['fairygold', 'fairyred'], pot = RED, over = false, dead = false } = {}) {
  const tree = () => {
    f.tube('leafplastic', [0, 0.006, 0.05, 0.058, 0.05].map((y) => [0, y, 0]), [0.03, 0.034, 0.043, 0.043, 0.036], 18, { tone: pot, capTone: 0.4 });
    f.tube('bark', [[0, 0.045, 0], [0, high - 0.02, 0]], [0.007, 0.0025], 6, { tone: 0.8 });
    const r = high * 0.3;
    const tips = crown(f, { y0: 0.088, y1: high - 0.03, r, rings: 8, n: 9, w: 0.017, gap: 0.0085, tone, sides: 2 });
    lead(f, { y0: 0.09, y1: high - 0.035, r, turns: 4, bulbs: 22, size: 0.0062, colours: dead ? ['dull'] : colours, wire: 0.0009 });
    tips.forEach(({ p, t }, i) => i % 3 === 0 && t < 0.9 && ball(f, [p[0] * 0.95, p[1], p[2] * 0.95], 0.0125 + 0.004 * f.r(), GLASS[i % 5]));
    topped(f, high + 0.006, 0.024, 1.4);
  };
  if (over) f.within([0, 0.043, 0], [Math.PI / 2 - 0.1, 0, 0], () => f.within([0, -high * 0.4, 0], FLAT, tree));
  else tree();
  f.mark('fir', [0, 0, 0], { sort: 'table' });
}

// what hangs on a spruce h high in a yard: a few leads of lamps thrown round it, glass, straw and red ribbon; the spruce itself is the forest's
export function yardFir(f, [x, y, z], h, turn = 0) {
  const { r, jit } = f;
  f.within([x, y, z], [0, turn, 0], () => {
    const at = (t, a, out = 0.02) => { const q = h * reach(t, a) + out; return [q * Math.cos(a), h * t, q * Math.sin(a)]; };
    const N = 176;
    // evenly spaced along the line, so most of them hang on the wide boughs below
    const line = Array.from({ length: N + 1 }, (_, i) => { const t = 1 - Math.sqrt(1 - i / (N + 1)); return at(mix(0.07, 0.95, t) - 0.012 * Math.abs(Math.sin(i * 0.9)), t * TAU * 8.6 + 0.6, 0.05 - 0.02 * t); });
    f.tube('iron', line, 0.004, 4, { cap: false });
    line.forEach((p, i) => i % 2 && f.stone(`glow:${['fairygold', 'fairyred', 'fairygold', 'fairygreen'][((i - 1) / 2) % 4]}`, [p[0] + jit(0.01), p[1] - 0.026, p[2] + jit(0.01)], [0.037, 0.056, 0.037], [jit(0.5), 0, jit(0.5)], { round: 1, rough: 0, n: 2 }));
    for (let i = 0; i < 30; i++) {
      const t = 0.1 + 0.78 * (1 - Math.sqrt(1 - (i + 0.5) / 30));
      const [p, s] = [at(t, i * 2.39996 + jit(0.2), 0.01), 0.055 + 0.04 * r()];
      f.tube('iron', [p, [p[0], p[1] - 0.05, p[2]]], 0.0018, 4, { cap: false });
      ball(f, [p[0], p[1] - 0.05, p[2]], s, ENAMEL[i % 5]);
    }
    // a star of straw and gilt, wired to its top
    f.tube('iron', [[0, h * 0.95, 0], [0, h + 0.14, 0]], 0.007, 6);
    topped(f, h + 0.16, 0.15, [1.1, 0.74, 0.2], 'hull');
    f.mark('light', at(0.3, 0.9, 0.5), { colour: 'fairygold', power: 5, reach: 9, night: true });
    f.mark('fir', [0, 0, 0], { sort: 'yard' });
  });
}
