/* World-space ridgeline generator with stylised landmark peaks.
   Altitudes are 0..1 per layer; the renderer maps them to screen rows. */

import { ridged1, fbm2, noise2, hash2, clamp } from './noise.js';

export const LANDMARKS = {
  longs: { name: 'Longs Peak', elev: '14,259 ft', range: 'Front Range, CO', shape: 'table', w: 50, h: 0.97 },
  maroon: { name: 'Maroon Bells', elev: '14,163 ft', range: 'Elk Mountains, CO', shape: 'twin', w: 56, h: 0.97 },
  elbert: { name: 'Mt Elbert', elev: '14,440 ft', range: 'Sawatch Range, CO', shape: 'massif', w: 76, h: 1.0 },
  sneffels: { name: 'Mt Sneffels', elev: '14,150 ft', range: 'San Juan Mountains, CO', shape: 'spire', w: 48, h: 0.96 },
  teton: { name: 'Grand Teton', elev: '13,775 ft', range: 'Teton Range, WY', shape: 'horn', w: 44, h: 1.03 },
  pikes: { name: 'Pikes Peak', elev: '14,115 ft', range: 'Front Range, CO', shape: 'dome', w: 82, h: 0.9 },
  reynolds: { name: 'Mt Reynolds', elev: '9,125 ft', range: 'Glacier NP, MT', shape: 'horn', w: 38, h: 0.92 },
};

export const PANORAMA_SEQUENCE = ['longs', 'maroon', 'elbert', 'sneffels', 'teton', 'pikes', 'reynolds'];

const SHAPES = {
  spire(u) {
    const p = 1 - Math.abs(u);
    return 0.82 * p ** 1.7 + 0.18 * p;
  },
  horn(u) {
    const p = 1 - Math.abs(u);
    return 0.88 * p ** 2.3 + 0.12 * p;
  },
  twin(u) {
    const s = (v, w) => Math.max(0, 1 - Math.abs(v) / w) ** 1.45;
    return Math.max(s(u + 0.34, 0.56), 0.95 * s(u - 0.36, 0.56), 0.56 * (1 - Math.abs(u)) ** 1.1);
  },
  table(u) {
    const a = Math.abs(u);
    const top = 0.16;
    if (a < top) return 1 - a * 0.12;
    const east = u > 0;
    const t = clamp((a - top) / (east ? 0.58 : 0.84));
    return (1 - top * 0.12) * (1 - t) ** (east ? 1 : 1.4);
  },
  dome(u) {
    return Math.cos((u * Math.PI) / 2) ** 1.5;
  },
  massif(u) {
    return (1 - u * u) ** 1.7 * (0.93 + 0.07 * Math.cos(u * 9));
  },
};

/* Layer fields:
   yBase/yAmp: screen fraction of altitude 0 and of a full altitude range.
   freq: ridge frequency per cell. parallax: drift multiplier. scroll: page-scroll sink.
   snow/tree: altitude thresholds. aspen: [lo, hi] altitude band. mist: valley-haze altitude. */
const SCENES = {
  panorama: {
    layers: [
      { kind: 'far', yBase: 0.71, yAmp: 0.52, freq: 0.017, altMin: 0.12, altRange: 0.84, snow: 0.5, tree: 0.14, aspen: null, parallax: 0.3, scroll: 0.03, mist: 0.24, landmarks: true },
      // a second, hazier range between the landmark peaks and the forested ridges
      { kind: 'far', yBase: 0.79, yAmp: 0.42, freq: 0.024, altMin: 0.1, altRange: 0.82, snow: 0.6, tree: 0.2, aspen: null, parallax: 0.44, scroll: 0.05, mist: 0.2 },
      { kind: 'mid', yBase: 0.84, yAmp: 0.34, freq: 0.03, altMin: 0.1, altRange: 0.9, snow: 0.78, tree: 0.42, aspen: [0.12, 0.3], parallax: 0.6, scroll: 0.07, mist: 0.16 },
      { kind: 'near', yBase: 0.95, yAmp: 0.16, freq: 0.055, altMin: 0.12, altRange: 0.88, snow: 2, tree: 1.2, aspen: [0.3, 0.85], parallax: 1, scroll: 0.12, mist: 0 },
    ],
    valley: { type: 'river', row: 0.945, river: 0.972 },
    sun: [0.8, 0.16],
    sequence: true,
  },
  card: {
    layers: [
      { kind: 'far', yBase: 0.8, yAmp: 0.66, freq: 0.03, altMin: 0.1, altRange: 0.62, snow: 0.5, tree: 0.16, aspen: null, parallax: 0.3, scroll: 0, mist: 0.2, landmarks: true },
      { kind: 'mid', yBase: 0.87, yAmp: 0.34, freq: 0.05, altMin: 0.1, altRange: 0.85, snow: 0.9, tree: 0.6, aspen: [0.2, 0.45], parallax: 0.6, scroll: 0, mist: 0.15 },
      { kind: 'near', yBase: 0.97, yAmp: 0.18, freq: 0.08, altMin: 0.1, altRange: 0.9, snow: 2, tree: 1.2, aspen: [0.3, 0.9], parallax: 1, scroll: 0, mist: 0 },
    ],
    valley: { type: 'river', row: 0.9, river: 0.95 },
    sun: [0.82, 0.2],
    sequence: false,
  },
  portrait: {
    layers: [
      { kind: 'far', yBase: 0.72, yAmp: 0.5, freq: 0.03, altMin: 0.12, altRange: 0.62, snow: 0.55, tree: 0.16, aspen: null, parallax: 0.3, scroll: 0, mist: 0.22, landmarks: true },
      { kind: 'mid', yBase: 0.84, yAmp: 0.3, freq: 0.05, altMin: 0.1, altRange: 0.85, snow: 0.9, tree: 0.62, aspen: [0.18, 0.45], parallax: 0.6, scroll: 0, mist: 0.16 },
      { kind: 'near', yBase: 0.94, yAmp: 0.16, freq: 0.08, altMin: 0.1, altRange: 0.9, snow: 2, tree: 1.2, aspen: [0.25, 0.9], parallax: 1, scroll: 0, mist: 0 },
    ],
    valley: { type: 'river', row: 0.93, river: 0.965 },
    sun: [0.78, 0.14],
    sequence: false,
  },
  band: {
    layers: [
      { kind: 'far', yBase: 1.04, yAmp: 0.8, freq: 0.02, altMin: 0.15, altRange: 0.78, snow: 0.6, tree: 0.18, aspen: null, parallax: 0.3, scroll: 0, mist: 0, landmarks: true },
      { kind: 'mid', yBase: 1.1, yAmp: 0.6, freq: 0.035, altMin: 0.1, altRange: 0.85, snow: 0.92, tree: 0.6, aspen: null, parallax: 0.6, scroll: 0, mist: 0 },
    ],
    valley: null,
    sun: [0.86, 0.32],
    sequence: true,
  },
};

export class Terrain {
  /**
   * @param {{seed?:number, scene?:string, landmark?:string|null, valley?:string|null}} o
   */
  constructor(o = {}) {
    this.seed = o.seed ?? 7;
    const preset = SCENES[o.scene] || SCENES.panorama;
    this.sequence = preset.sequence && !o.landmark;
    this.landmarkKey = o.landmark || null;
    this.sun = preset.sun;
    this.layers = preset.layers.map((L, i) => ({ ...L, seed: this.seed * 17 + i * 1013 }));
    let valley = preset.valley ? { ...preset.valley } : null;
    if (o.valley === 'none') valley = null;
    else if (o.valley === 'lake') valley = { type: 'lake', row: 0.8, river: 0 };
    else if (o.valley === 'river' && !valley) valley = { type: 'river', row: 0.9, river: 0.95 };
    this.valley = valley;
    this.cols = 100;
    this.rows = 40;
    this.ws = 1;
    this.k = 1;
  }

  /**
   * @param {number} cols
   * @param {number} rows
   * @param {number} k cells per reference cell: higher k = finer grid, same landscape
   */
  resize(cols, rows, k = 1) {
    this.cols = cols;
    this.rows = rows;
    this.k = k;
    this.ws = clamp(cols / k / 220, 0.45, 1.25);
    this.spacing = Math.round(210 * this.ws * k);
  }

  /** Landmark instances whose span may include world x. */
  landmarksNear(wx) {
    if (this.sequence) {
      const S = this.spacing;
      const j0 = Math.floor(wx / S);
      const out = [];
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const n = PANORAMA_SEQUENCE.length;
        const key = PANORAMA_SEQUENCE[((j % n) + n) % n];
        const lm = LANDMARKS[key];
        const cx = j * S + S * (0.35 + 0.3 * hash2(j, 3, this.seed));
        out.push({ key, lm, cx, w: lm.w * this.ws * this.k });
      }
      return out;
    }
    if (this.landmarkKey && LANDMARKS[this.landmarkKey]) {
      const lm = LANDMARKS[this.landmarkKey];
      return [{ key: this.landmarkKey, lm, cx: this.cols * 0.52, w: Math.min(this.cols * 0.66, 140 * this.k) }];
    }
    return [];
  }

  landmarkAlt(wx, seed) {
    let best = 0;
    for (const inst of this.landmarksNear(wx)) {
      const u = (wx - inst.cx) / (inst.w / 2);
      if (u <= -1 || u >= 1) continue;
      let v = inst.lm.h * SHAPES[inst.lm.shape](u);
      v *= 0.96 + 0.07 * noise2((wx / this.k) * 0.4, 1.3, seed);
      if (v > best) best = v;
    }
    return best;
  }

  /** Altitude 0..~1 of layer li at world column wx. */
  altAt(li, wx) {
    const L = this.layers[li];
    const x = wx / this.k;
    // one extra octave on fine grids so the ridgeline gains real detail
    const r = ridged1(x * L.freq, L.seed, this.k > 1.3 ? 6 : 5);
    const lo = fbm2(x * L.freq * 0.33, 3.7, L.seed + 9, 3);
    // stretch the mix so ridges get real peaks and saddles
    const m = clamp((0.6 * r + 0.4 * lo - 0.2) / 0.58);
    let alt = L.altMin + L.altRange * m * m * (3 - 2 * m);
    if (L.landmarks) alt = Math.max(alt, this.landmarkAlt(wx, L.seed));
    return alt;
  }
}
