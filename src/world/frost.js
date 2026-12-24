// Ice ferns creeping over the view: red the cold at which each point freezes (1 first), green the same for the haze between them, blue a soft noise

const TAU = 2 * Math.PI;

// how near the borders (x, y) is, 0 mid-view to 1 at the corners; x and y 0..1
export function rimAt(x, y) {
  const r = (Math.abs(2 * x - 1) ** 3 + Math.abs(2 * y - 1) ** 3) ** (1 / 3);
  return Math.min(1, Math.max(0, (r - 0.22) / 0.95));
}

export function frostMap(w = 1024, h = 576) {
  let seed = 41;
  const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const canvas = (cw, ch) => Object.assign(document.createElement('canvas'), { width: cw, height: ch });
  // the haze and the noise, at a quarter of the size
  const [sw, sh] = [w >> 2, h >> 2];
  const waves = [[3, 0.5], [7, 0.28], [17, 0.22]].map(([n, k]) => ({ n, k, v: Float32Array.from({ length: n * n }, r) }));
  const noise = (x, y) => {
    let s = 0;
    for (const { n, k, v } of waves) {
      const [fx, fy] = [x * n, y * n];
      const [i, j] = [Math.floor(fx) % n, Math.floor(fy) % n];
      const [a, b] = [fx % 1, fy % 1].map((t) => t * t * (3 - 2 * t));
      const [i1, j1] = [(i + 1) % n, (j + 1) % n];
      s += k * ((v[j * n + i] * (1 - a) + v[j * n + i1] * a) * (1 - b) + (v[j1 * n + i] * (1 - a) + v[j1 * n + i1] * a) * b);
    }
    return s;
  };
  const small = canvas(sw, sh);
  const sg = small.getContext('2d');
  const img = sg.createImageData(sw, sh);
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      const n = noise(x / sw, y / sh);
      img.data.set([0, 255 * Math.max(0, rimAt(x / sw, y / sh) - 0.3 * (1 - n)), 255 * n, 255], (y * sw + x) * 4);
    }
  sg.putImageData(img, 0, 0);
  const out = canvas(w, h);
  const g = out.getContext('2d');
  g.drawImage(small, 0, 0, w, h);
  // strokes sorted into 24 shades and 3 widths, so each is one path
  const paths = new Map();
  const line = (x0, y0, x1, y1, wide, more) => {
    const v = Math.round(23 * Math.min(1, Math.max(0, rimAt((x0 + x1) / 2 / w, (y0 + y1) / 2 / h) + more)));
    if (!v) return;
    const key = v * 3 + wide;
    if (!paths.has(key)) paths.set(key, new Path2D());
    paths.get(key).moveTo(x0, y0);
    paths.get(key).lineTo(x1, y1);
  };
  // a frond: a curving stem with side shoots, each feathered again
  const frond = (x, y, a, long, deep) => {
    const step = deep ? 6 : 8;
    const curl = (r() - 0.5) * (deep ? 0.05 : 0.09);
    for (let s = 0; s < long; s += step) {
      const [nx, ny] = [x + Math.cos(a) * step, y + Math.sin(a) * step];
      line(x, y, nx, ny, 2 - deep, 0.05 - 0.05 * deep - 0.06 * r());
      if (deep < 2) for (const side of [-1, 1]) if (r() < 0.9) frond(nx, ny, a + side * (0.85 + 0.25 * r()), (long - s) * (deep ? 0.3 : 0.34) * (0.6 + 0.6 * r()), deep + 1);
      [x, y, a] = [nx, ny, a + curl + 0.05 * (r() - 0.5)];
    }
  };
  for (let i = 0; i < 62; i++) {
    const p = (i + 0.7 * r()) / 62 * 2 * (w + h);
    const [x, y] = p < w ? [p, 0] : p < w + h ? [w, p - w] : p < 2 * w + h ? [2 * w + h - p, h] : [0, 2 * (w + h) - p];
    frond(x, y, Math.atan2(h / 2 - y, w / 2 - x) + (r() - 0.5) * TAU * 0.24, 90 + 190 * r() ** 1.4, 0);
  }
  g.globalCompositeOperation = 'lighten';
  g.lineCap = 'round';
  for (const [key, p] of paths) {
    g.strokeStyle = `rgb(${Math.round((Math.floor(key / 3) / 23) * 255)}, 0, 0)`;
    g.lineWidth = [1.1, 1.7, 2.8][key % 3];
    g.stroke(p);
  }
  return out;
}
