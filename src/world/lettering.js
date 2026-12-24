// Faded stencil words for the world's boards and walls

const FACE = '"Bahnschrift Condensed", Bahnschrift, "DIN Condensed", "Roboto Condensed", "Arial Narrow", sans-serif';
// letters whose insides a stencil has to hold in place
const HELD = /[ABDOPQR04689]/;

// a seeded random 0..1
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// paints text small in the middle of a w × h canvas, spaced wide, bridged and worn; size: its height as a share of h
export function stencil(g, w, h, text, { seed = 5, size = 0.46, ink = '#aaa699', wear = 1 } = {}) {
  const r = rng(seed);
  const px = Math.round(h * size);
  const gap = 0.24 * px;
  g.save();
  g.font = `600 ${px}px ${FACE}`;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillStyle = ink;
  const wide = [...text].map((ch) => g.measureText(ch).width);
  const long = wide.reduce((a, b) => a + b + gap, -gap);
  const k = Math.min(1, (0.92 * w) / long);
  g.translate(w / 2, h / 2);
  g.scale(k, k);
  let x = -long / 2;
  const bars = [];
  [...text].forEach((ch, i) => {
    g.globalAlpha = 0.84 + 0.16 * r();
    g.fillText(ch, x, 0.04 * px + (r() - 0.5) * 0.03 * px);
    if (HELD.test(ch)) bars.push(x + wide[i] * 0.5);
    x += wide[i] + gap;
  });
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'destination-out';
  for (const b of bars) g.fillRect(b - 0.03 * px, -px, 0.06 * px, 2 * px);
  // scratches, flaked patches and whole letters gone thin
  for (let i = 0; i < (wear * long) / 5; i++) g.fillRect((r() - 0.5) * long, (r() - 0.5) * px, 1 + 0.5 * px * r() ** 4, 1 + 1.6 * r());
  for (let i = 0; i < (wear * long) / 22; i++) {
    g.globalAlpha = 0.3 + 0.7 * r();
    g.beginPath();
    g.ellipse((r() - 0.5) * long, (r() - 0.5) * px, 0.02 * px + 0.13 * px * r() ** 2, 0.02 * px + 0.07 * px * r() ** 2, 3 * r(), 0, 7);
    g.fill();
  }
  g.restore();
}
