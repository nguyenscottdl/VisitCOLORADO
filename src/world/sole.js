// The boot of the project's character model at its size in the game: how its sole presses, and that sole drawn as a picture

// how long and wide it is, metres
export const SOLE = { long: 0.264, wide: 0.119 };

// half the sole's width at a, -0.5 at the heel to 0.5 at the toe, as a part of the whole width
export function halfWide(a) {
  const u = 0.5 - a;
  if (u <= 0.01 || u >= 0.985) return 0;
  if (u < 0.28) return 0.485 * Math.sqrt(1 - ((0.28 - u) / 0.27) ** 2);
  if (u < 0.44) return 0.485 - 0.05 * ((u - 0.28) / 0.16);
  if (u < 0.72) return 0.435;
  return 0.435 * Math.sqrt(Math.max(0, 1 - ((u - 0.72) / 0.265) ** 2));
}

// how hard the sole presses at (a, b) metres from its middle, a toward the toe: 0 off it, 1 under the lugs round toe and heel, less between
export function pressed(a, b) {
  const t = a / SOLE.long;
  const h = halfWide(t) * SOLE.wide;
  if (Math.abs(b) >= h) return 0;
  // the lugs stand in a band inside the edge, cut into blocks
  const rim = Math.min(h - Math.abs(b), t > 0 ? (0.5 - t) * SOLE.long : (0.5 + t) * SOLE.long);
  const lugged = t > 0.09 || t < -0.27;
  if (!lugged || rim > 0.022 || rim < 0.003) return 0.8;
  const round = t > 0 ? Math.atan2(b, a - 0.06) : Math.atan2(b, -0.075 - a);
  return Math.abs(((round * 2.4 + 100.5) % 1) - 0.5) < 0.085 ? 0.72 : 1;
}

// both soles side by side on a canvas, left then right, toes up: how hard each point presses as grey
export function soleCanvas(doc = document, n = 128) {
  const c = doc.createElement('canvas');
  c.width = n;
  c.height = n;
  const g = c.getContext('2d');
  const im = g.createImageData(n, n);
  const long = SOLE.long * 1.12;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const b = (((i % (n / 2)) + 0.5) / (n / 2) - 0.5) * SOLE.wide * 1.16;
      const v = 255 * pressed((0.5 - (j + 0.5) / n) * long, b);
      im.data.set([v, v, v, 255], 4 * (j * n + i));
    }
  g.putImageData(im, 0, 0);
  return c;
}
