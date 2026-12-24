// Our own trees, one unit tall: conifers in two cuts each, tall bare-trunked spruces, birches, gnarled broadleaf giants and four kinds of dead trunk, sharing one canvas atlas

// where each part sits in the atlas, in uv: the needle fringe above, bark and dead wood in two strips below
export const ATLAS = { needles: [0.27, 0.985], bark: [0.165, 0.25], dead: [0.01, 0.13] };
// the conifers' shapes: crown start, widest tier radius, tiers, segments round a tier, droop, trunk radius, how the crown narrows
const KINDS = [
  { base: 0.04, crown: 0.18, tiers: 11, segs: 4, droop: 1.1, trunk: 0.013, taper: 1.0 },
  { base: 0.08, crown: 0.14, tiers: 12, segs: 4, droop: 1.25, trunk: 0.012, taper: 0.85 },
  { base: 0.28, crown: 0.19, tiers: 8, segs: 5, droop: 1.0, trunk: 0.016, taper: 0.6 },
];
// the models past the first six conifer cuts
export const KIND = { snag: 6, skeleton: 7, tall: 8, birch: 9, giant: 10, wreck: 11 };
// half the width of each model's card, as a part of its height
const SPANS = [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.6, 0.25];
// the twelve models: a kind and seed with its changes for each conifer cut (broken: where the crown snaps off), then the others
const MODELS = [
  [0, 101, {}],
  [0, 523, { tiers: 13, crown: 0.16, droop: 1.2 }],
  [1, 138, {}],
  [1, 761, { broken: 0.8 }],
  [2, 175, {}],
  [2, 349, { tiers: 7, crown: 0.21, taper: 0.5 }],
  ['snag', 977],
  ['skeleton', 613],
  ['tall', 431],
  ['birch', 887],
  ['giant', 1531],
  ['wreck', 269],
];

// a seeded random in 0..1
function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// the atlas: a band of dense needles with a ragged fringe below, a strip of bark and a strip of weathered grey wood
function paintAtlas(n = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  const r = seeded(4111);
  const band = Math.round(n * 0.73);
  const solid = Math.round(band * 0.62);
  g.clearRect(0, 0, n, n);
  const greens = ['#16261d', '#1b2d22', '#213528', '#26402f', '#1a2a21', '#2c4634'];
  // a stroke drawn again one width to each side, so the band wraps round a tier
  const stroke = (x0, y0, x1, y1, w, col) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    for (const o of [-n, 0, n]) {
      g.beginPath();
      g.moveTo(x0 + o, y0);
      g.lineTo(x1 + o, y1);
      g.stroke();
    }
  };
  g.fillStyle = '#18291f';
  g.fillRect(0, 2, n, solid);
  // needles over the solid part, slanting out and down
  for (let i = 0; i < 2600; i++) {
    const x = r() * n;
    const y = 2 + r() * solid;
    const a = Math.PI / 2 + (r() - 0.5) * 1.1;
    const l = 4 + r() * 7;
    stroke(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 1 + r() * 1.2, greens[Math.floor(r() * greens.length)]);
  }
  // the fringe: sprays of needles hanging below the solid part, of uneven length
  for (let i = 0; i < 520; i++) {
    const x = r() * n;
    const y = solid - 6 + r() * 8;
    const len = (band - solid) * (0.25 + 0.75 * r() ** 0.7);
    const a = Math.PI / 2 + (r() - 0.5) * 0.7;
    stroke(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 1.2 + r() * 1.6, greens[Math.floor(r() * greens.length)]);
  }
  // bark: dark grey-brown with long vertical streaks
  const by = band + 2;
  const bh = Math.round(n * 0.105);
  g.fillStyle = '#34312e';
  g.fillRect(0, by, n, bh);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(18,15,13,0.55)' : 'rgba(96,88,78,0.4)';
    g.fillRect(r() * n, by, 1 + r() * 2, bh);
  }
  // dead wood: grey, silvered, with darker cracks
  const dy = by + bh + 4;
  g.fillStyle = '#77706a';
  g.fillRect(0, dy, n, n - dy);
  for (let i = 0; i < 120; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(40,36,33,0.5)' : 'rgba(170,165,158,0.35)';
    g.fillRect(r() * n, dy, 1 + r() * 2, n - dy);
  }
  return c;
}

// a geometry builder: positions, normals, uvs, triangle indices, a shade per vertex and how much snow it holds
function builder() {
  const p = [];
  const nm = [];
  const uv = [];
  const idx = [];
  const shade = [];
  const snow = [];
  const vert = (x, y, z, nx, ny, nz, u, v, ao = 1, white = 0) => {
    p.push(x, y, z);
    const l = Math.hypot(nx, ny, nz) || 1;
    nm.push(nx / l, ny / l, nz / l);
    uv.push(u, v);
    shade.push(ao, ao, ao);
    snow.push(white);
    return p.length / 3 - 1;
  };
  return { p, nm, uv, idx, shade, snow, vert };
}

// a tapered trunk from y0 to y1 with sides segments, its uv in the band [v0, v1]
function trunk(b, y0, y1, r0, r1, [v0, v1], sides = 9, rings = 2) {
  const first = b.p.length / 3;
  for (let k = 0; k <= rings; k++) {
    const t = k / rings;
    const y = y0 + (y1 - y0) * t;
    const r = r0 + (r1 - r0) * t;
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      b.vert(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0.15, Math.sin(a), s / sides, v0 + (v1 - v0) * t, 0.6 + 0.4 * t);
    }
  }
  for (let k = 0; k < rings; k++)
    for (let s = 0; s < sides; s++) {
      const a = first + k * (sides + 1) + s;
      const c = a + sides + 1;
      b.idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
}

// one tier: branches spread like a star from the trunk at height y out to radius R, arching and drooping, ragged at the tips; darker within, snow along the top
function tier(b, y, R, droop, branches, phase, r) {
  const [v0, v1] = ATLAS.needles;
  const n = branches * 2;
  // each ring: reach and fall for a branch tip and for the notch between, the atlas row, shade, and snow on tip and notch
  const rings = [
    [0.06, 0.06, 0, 0, v1, 0.4, 1, 1],
    [0.58, 0.4, 0.22, 0.12, v0 + (v1 - v0) * 0.45, 0.75, 0.75, 0.6],
    [1, 0.6, 1, 0.55, v0, 1, 0.05, 0.3],
  ];
  const reach = Array.from({ length: branches }, () => 0.82 + 0.36 * r());
  const sag = Array.from({ length: branches }, () => 0.8 + 0.4 * r());
  const first = b.p.length / 3;
  const from = b.idx.length;
  for (const [fTip, fGap, dTip, dGap, v, ao, sTip, sGap] of rings)
    for (let j = 0; j <= n; j++) {
      const tip = j % 2 === 0;
      const k = Math.floor(j / 2) % branches;
      const a = phase + (j / n) * Math.PI * 2;
      const rad = R * (tip ? fTip * (fTip === 1 ? reach[k] : 1) : fGap);
      const dy = droop * R * (tip ? dTip * (dTip === 1 ? sag[k] : 1) : dGap);
      b.vert(Math.cos(a) * rad, y - dy, Math.sin(a) * rad, 0, 1, 0, (j / n) * Math.max(2, Math.round(R * 18)), v, ao, tip ? sTip : sGap);
    }
  for (let k = 0; k < rings.length - 1; k++)
    for (let j = 0; j < n; j++) {
      const a = first + k * (n + 1) + j;
      const c = a + n + 1;
      b.idx.push(a, a + 1, c, a + 1, c + 1, c);
    }
  smooth(b, first, from);
}

// normals for the vertices from first on, from the faces added since index from, bent out from the trunk so the crown shades round
function smooth(b, first, from) {
  const acc = new Float32Array(b.p.length - first * 3);
  for (let t = from; t < b.idx.length; t += 3) {
    const [i, j, k] = [b.idx[t], b.idx[t + 1], b.idx[t + 2]].map((q) => q * 3);
    const e1 = [b.p[j] - b.p[i], b.p[j + 1] - b.p[i + 1], b.p[j + 2] - b.p[i + 2]];
    const e2 = [b.p[k] - b.p[i], b.p[k + 1] - b.p[i + 1], b.p[k + 2] - b.p[i + 2]];
    const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const q of [i, j, k]) for (let c = 0; c < 3; c++) acc[q - first * 3 + c] += fn[c];
  }
  for (let q = first; q < b.p.length / 3; q++) {
    const o = (q - first) * 3;
    const l = Math.hypot(acc[o], acc[o + 1], acc[o + 2]) || 1;
    const h = Math.hypot(b.p[q * 3], b.p[q * 3 + 2]) || 1;
    const n = [acc[o] / l + (0.6 * b.p[q * 3]) / h, acc[o + 1] / l, acc[o + 2] / l + (0.6 * b.p[q * 3 + 2]) / h];
    const m = Math.hypot(...n);
    b.nm.splice(q * 3, 3, n[0] / m, n[1] / m, n[2] / m);
  }
}

// a living conifer of a kind, one unit tall
function conifer(b, kind, seed, more = {}) {
  const K = { ...KINDS[kind], ...more };
  const r = seeded(seed);
  const top = K.broken ?? 0.9;
  trunk(b, -0.02, top, K.trunk, K.trunk * (K.broken ? 0.55 : 0.2), ATLAS.bark);
  if (K.broken) trunk(b, top, top + 0.07, K.trunk * 0.55, K.trunk * 0.15, ATLAS.dead, 4, 1);
  for (let i = 0; i < K.tiers; i++) {
    const t = (i + 0.25 * r()) / K.tiers;
    const y = K.base + (0.97 - K.base) * t;
    if (K.broken && y > top - 0.02) break;
    const R = K.crown * (Math.pow(1 - t, K.taper) * (0.88 + 0.24 * r()) + 0.07);
    tier(b, y + K.droop * R * 0.75, R, K.droop, K.segs, r() * 6.28, r);
  }
  if (!K.broken) tip(b, top, K.crown * 0.09, r);
}
// the leader above the last boughs, up from the trunk's end at y, with two small tufts on it
function tip(b, y, R, r) {
  trunk(b, y - 0.01, 0.995, 0.0036, 0.0014, ATLAS.bark, 5, 1);
  tier(b, 1.0, R, 1.6, 5, r() * 6.28, r);
  tier(b, 0.98, R * 1.35, 1.5, 4, r() * 6.28, r);
}

// one bare stub on the snag: a thin card from the trunk along angle, falling by droop
function stub(b, y, angle, len, droop) {
  const [v0, v1] = ATLAS.dead;
  const d = [Math.cos(angle), Math.sin(angle)];
  const w = 0.006;
  const first = b.p.length / 3;
  for (const t of [0, 1])
    for (const k of [-1, 1]) b.vert(d[0] * len * t - d[1] * w * k, y - droop * len * t + w * k * 0.5, d[1] * len * t + d[0] * w * k, d[0], 0.6, d[1], t, k < 0 ? v0 : v1);
  b.idx.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
}

// the dead snag: a grey trunk with a broken top and a few bare stubs
function snag(b, seed) {
  const r = seeded(seed);
  trunk(b, -0.02, 0.8, 0.016, 0.008, ATLAS.dead);
  trunk(b, 0.8, 0.86, 0.008, 0.002, ATLAS.dead, 4, 1);
  for (let k = 0; k < 14; k++) {
    const y = 0.25 + 0.5 * r();
    stub(b, y, r() * 6.28, 0.03 + 0.06 * r() * (1 - y), 0.4 + 0.4 * r());
  }
}

// a dead spruce: a tall grey trunk snapped near the top, whorls of short bare drooping branches all the way up
function skeleton(b, seed) {
  const r = seeded(seed);
  trunk(b, -0.02, 0.93, 0.014, 0.004, ATLAS.dead, 9, 3);
  for (let w = 0; w < 16; w++) {
    const y = 0.12 + (0.8 * (w + 0.4 * r())) / 16;
    for (let k = 0; k < 3; k++) stub(b, y, r() * 6.28, (0.02 + 0.1 * (1 - y)) * (0.6 + 0.4 * r()), 0.5 + 0.5 * r());
  }
}

// a crooked limb through points [x, y, z, radius], round the way it runs; shade(k, s) tints each vertex and snow(k) covers its upper side
function limb(b, pts, band, sides, shade, snow = () => 0) {
  const [v0, v1] = band;
  const first = b.p.length / 3;
  const unit = (v) => {
    const l = Math.hypot(...v) || 1;
    return v.map((c) => c / l);
  };
  let e = [1, 0, 0];
  pts.forEach(([x, y, z, rad], k) => {
    const a = pts[Math.max(0, k - 1)];
    const c = pts[Math.min(pts.length - 1, k + 1)];
    const d = unit([c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    // the frame carried along, so the limb never twists
    const along = e[0] * d[0] + e[1] * d[1] + e[2] * d[2];
    e = [0, 1, 2].map((q) => e[q] - d[q] * along);
    e = Math.hypot(...e) < 0.05 ? unit([d[2], 0.01, -d[0]]) : unit(e);
    const f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
    for (let s = 0; s <= sides; s++) {
      const t = (s / sides) * Math.PI * 2;
      const n = [0, 1, 2].map((q) => Math.cos(t) * e[q] + Math.sin(t) * f[q]);
      const [cr, cg, cb] = shade(k, s % sides);
      const i = b.vert(x + n[0] * rad, k === 0 && Math.abs(d[1]) > 0.7 ? y : y + n[1] * rad, z + n[2] * rad, n[0], n[1] + 0.15, n[2], s / sides, k % 2 ? v1 : v0, 1, Math.min(1, snow(k) * Math.max(0, n[1] * 1.6)));
      b.shade.splice(i * 3, 3, cr, cg, cb);
    }
  });
  for (let k = 0; k < pts.length - 1; k++)
    for (let s = 0; s < sides; s++) {
      const a = first + k * (sides + 1) + s;
      const c = a + sides + 1;
      b.idx.push(a, a + 1, c, a + 1, c + 1, c);
    }
}

// a pointed twig from p along d, len long and w wide at its foot
function twig(b, p, d, len, w, col, snow = 0) {
  const side = Math.hypot(d[0], d[2]) > 0.2 ? [-d[2], 0, d[0]] : [1, 0, 0];
  const v = (ATLAS.dead[0] + ATLAS.dead[1]) / 2;
  const at = [-1, 1].map((k) => b.vert(p[0] + side[0] * w * k, p[1], p[2] + side[2] * w * k, side[0] * k * 0.4, 1, side[2] * k * 0.4, 0.2, v, 1, snow));
  at.push(b.vert(p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len, 0, 1, 0, 0.8, v, 1, 0));
  for (const i of at) b.shade.splice(i * 3, 3, ...col);
  b.idx.push(...at);
}

// the dead-wood strip lifted to snow white
const SNOWY = [2.9, 3.2, 3.6];

// snow blown up the foot of a trunk, running on under the ground so no side of it hangs over a slope
function skirt(b, rad, h, r) {
  const first = b.p.length / 3;
  const n = 9;
  for (let s = 0; s <= n; s++) {
    const t = (s / n) * Math.PI * 2;
    b.vert(Math.cos(t) * rad * 2.7, -rad * 1.3, Math.sin(t) * rad * 2.7, Math.cos(t) * 0.5, 1, Math.sin(t) * 0.5, 0, ATLAS.dead[0], 1, 0);
  }
  const ups = Array.from({ length: n }, () => h * (0.35 + 0.65 * r()));
  for (let s = 0; s <= n; s++) {
    const t = (s / n) * Math.PI * 2;
    b.vert(Math.cos(t) * rad * 1.02, ups[s % n], Math.sin(t) * rad * 1.02, Math.cos(t) * 0.8, 0.8, Math.sin(t) * 0.8, 0, ATLAS.dead[0], 1, 0);
  }
  for (let i = first; i < b.p.length / 3; i++) b.shade.splice(i * 3, 3, ...SNOWY);
  for (let s = 0; s < n; s++) b.idx.push(first + s, first + s + n + 1, first + s + 1, first + s + 1, first + s + n + 1, first + s + n + 2);
}

// a tall spruce of the deep woods: a thick straight dark trunk, bare but for dead stubs, a narrow crown high up
function tallSpruce(b, seed) {
  const r = seeded(seed);
  trunk(b, -0.02, 0.93, 0.0185, 0.004, ATLAS.bark, 9, 3);
  skirt(b, 0.0185, 0.05, r);
  for (let k = 0; k < 44; k++) {
    const y = 0.12 + 0.5 * r();
    const a = r() * 6.28;
    const up = -0.35 + 0.5 * r();
    twig(b, [Math.cos(a) * 0.012, y, Math.sin(a) * 0.012], [Math.cos(a), up, Math.sin(a)], (0.035 + 0.09 * r()) * (0.5 + y), 0.0058, [0.45, 0.42, 0.4], 0);
  }
  for (let i = 0; i < 8; i++) {
    const t = (i + 0.3 * r()) / 8;
    const R = 0.125 * (Math.pow(1 - t, 0.7) * (0.8 + 0.35 * r()) + 0.1);
    tier(b, 0.55 + 0.42 * t + R * 0.8, R, 1.15, 4, r() * 6.28, r);
  }
  tip(b, 0.93, 0.014, r);
}

// a birch: a slim white trunk crossed by dark dashes, thin limbs reaching up in a haze of reddish twigs
function birch(b, seed) {
  const r = seeded(seed);
  const WHITE = [4.4, 4.6, 4.7];
  const rings = [];
  const mark = [];
  const sides = 8;
  let [x, z] = [0, 0];
  const bend = r() * 6.28;
  for (let k = 0; k < 10; k++) {
    const y = -0.02 + (0.86 * k ** 1.15) / 9 ** 1.15;
    const rad = 0.0135 * (1 - 0.8 * (y / 0.9));
    rings.push([x, y, z, rad]);
    mark.push(null);
    if (k && k < 9) {
      // a dash: dark over a few sides, a thin lens at one height
      rings.push([x, y + 0.004 + 0.004 * r(), z, rad]);
      mark.push([Math.floor(r() * sides), 2 + Math.floor(r() * 4)]);
      rings.push([x, y + 0.015 + 0.01 * r(), z, rad]);
      mark.push(null);
    }
    x += Math.cos(bend) * 0.004 + (r() - 0.5) * 0.004;
    z += Math.sin(bend) * 0.004 + (r() - 0.5) * 0.004;
  }
  limb(b, rings, ATLAS.dead, sides, (k, s) => {
    const m = mark[k];
    if (m && (s - m[0] + sides) % sides < m[1]) return [0.16, 0.15, 0.15];
    return k < 3 ? [1.6, 1.55, 1.5] : WHITE;
  });
  skirt(b, 0.0135, 0.035, r);
  const haze = () => {
    const k = 0.8 + 0.3 * r();
    return [1.7 * k, 0.86 * k, 0.8 * k];
  };
  for (let k = 0; k < 17; k++) {
    const y = 0.3 + (0.56 * (k + r() * 0.7)) / 17;
    const at = rings[Math.min(rings.length - 1, Math.round(((y + 0.02) / 0.86) * (rings.length - 1)))];
    const a = k * 2.4 + r();
    const len = 0.2 * (1.05 - y) + 0.07;
    const up = 0.75 + 0.5 * r();
    const pts = [[at[0], y, at[2], 0.0042 * (1.25 - y)]];
    for (let q = 1; q <= 3; q++) pts.push([at[0] + (Math.cos(a) * len * q) / 3, y + ((up * len * q) / 3) * (1 - 0.1 * q), at[2] + (Math.sin(a) * len * q) / 3, 0.0042 * (1.25 - y) * (1 - 0.27 * q)]);
    limb(b, pts, ATLAS.dead, 3, (q) => (q < 1 ? [3, 3, 3] : [1.1, 0.7, 0.66]), () => 0.5);
    for (let q = 0; q < 17; q++) {
      const s = 0.3 + 0.7 * r();
      const i = Math.min(2, Math.floor(s * 3));
      const f = s * 3 - i;
      const p = [0, 1, 2].map((c) => pts[i][c] + (pts[i + 1][c] - pts[i][c]) * f);
      const t = a + (r() - 0.5) * 2.4;
      const w = 0.35 + 0.8 * r();
      twig(b, p, [Math.cos(t), w, Math.sin(t)].map((c) => c / Math.hypot(1, w)), 0.045 + 0.06 * r(), 0.0027, haze());
    }
  }
}

// a bare broadleaf giant: a short twisted trunk forking again and again into crooked limbs
function giant(b, seed) {
  const r = seeded(seed);
  const BARK = [0.62, 0.55, 0.5];
  const tone = (k) => BARK.map((c) => c * k);
  const grow = (p, d, len, rad, depth) => {
    const steps = depth === 0 ? 5 : 3;
    const pts = [[...p, rad * (depth === 0 ? 1.35 : 1)]];
    let q = p;
    for (let k = 1; k <= steps; k++) {
      const kink = depth === 0 ? 0.24 : 0.8;
      d = [d[0] + (r() - 0.5) * kink, d[1] + (r() - 0.5) * kink * 0.7 + 0.08, d[2] + (r() - 0.5) * kink];
      const l = Math.hypot(...d);
      d = d.map((c) => c / l);
      q = q.map((c, i) => c + (d[i] * len) / steps);
      pts.push([...q, rad * (1 - ((depth === 3 ? 0.88 : 0.42) * k) / steps)]);
      if (depth > 0 && depth < 3 && k === 2 && r() < 0.65) grow(q, fork(d, 0.9), len * 0.62, rad * 0.45, depth + 1);
    }
    limb(b, pts, ATLAS.dead, [10, 6, 4, 3][depth], (k, s) => tone(0.72 + 0.5 * (((s * 7 + k * 3) % 5) / 5)), () => 0.95);
    if (depth === 3) {
      for (let k = 0; k < 11; k++) twig(b, pts[1 + (k % (pts.length - 1))].slice(0, 3), fork(d, 1.1), 0.03 + 0.045 * r(), 0.003, tone(0.8), 0.3);
      return;
    }
    const n = depth === 0 ? 4 : 2;
    for (let k = 0; k < n; k++) grow(q, fork(d, depth === 0 ? 1 : 0.65, depth === 0 ? (k / n) * 6.28 + r() : null), len * (0.72 + 0.2 * r()), rad * (depth === 0 ? 0.5 : 0.52), depth + 1);
  };
  // a new heading off d, turned out by spread, toward the heading a when given
  const fork = (d, spread, a = r() * 6.28) => {
    const v = [d[0] * 0.9 + Math.cos(a) * spread, d[1] * 0.75 + 0.25 * r(), d[2] * 0.9 + Math.sin(a) * spread];
    const l = Math.hypot(...v);
    return v.map((c) => c / l);
  };
  grow([0, -0.03, 0], [0.04, 1, 0.02], 0.34, 0.06, 0);
  skirt(b, 0.07, 0.07, r);
  // a unit tall whatever the limbs did
  let top = 0;
  for (let i = 1; i < b.p.length; i += 3) top = Math.max(top, b.p[i]);
  for (let i = 0; i < b.p.length; i++) b.p[i] /= top;
}

// a thick trunk snapped off half-way: a splintered top, a few stubs
function wreck(b, seed) {
  const r = seeded(seed);
  const pts = [];
  for (let k = 0; k <= 4; k++) pts.push([0.012 * k * k * 0.25, -0.03 + 0.145 * k, 0.006 * k, 0.04 - 0.0035 * k]);
  limb(b, pts, ATLAS.dead, 9, (k, s) => [0.75, 0.72, 0.7].map((c) => c * (0.65 + 0.5 * (((s * 5 + k) % 4) / 4))));
  const top = pts[4];
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * 6.28;
    const p = [top[0] + Math.cos(a) * 0.02, top[1] - 0.004, top[2] + Math.sin(a) * 0.02];
    twig(b, p, [Math.cos(a) * 0.12, 1, Math.sin(a) * 0.12], 0.02 + 0.05 * r() + 0.13 * Math.max(0, Math.cos(a - 0.7)) ** 2, 0.011, [1.5, 1.25, 1]);
  }
  for (let k = 0; k < 9; k++) {
    const y = 0.18 + 0.33 * r();
    const a = r() * 6.28;
    twig(b, [Math.cos(a) * 0.03, y, Math.sin(a) * 0.03], [Math.cos(a), -0.1 + 0.5 * r(), Math.sin(a)], 0.05 + 0.09 * r(), 0.006, [0.7, 0.66, 0.62], 0.8);
  }
  skirt(b, 0.04, 0.07, r);
}

const MAKE = { snag, skeleton, tall: tallSpruce, birch, giant, wreck };

// the trees as BufferGeometry, how wide each one's card is, and the shared atlas canvas
export function makeTrees(THREE) {
  const geometries = MODELS.map(([kind, seed, more]) => {
    const b = builder();
    if (MAKE[kind]) MAKE[kind](b, seed);
    else conifer(b, kind, seed, more);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.shade, 3));
    g.setAttribute('aSnow', new THREE.Float32BufferAttribute(b.snow, 1));
    g.setIndex(b.idx);
    g.computeBoundingSphere();
    return g;
  });
  return { geometries, spans: SPANS, atlas: paintAtlas() };
}
