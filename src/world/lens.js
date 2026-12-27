// The view's lens: a wide camera whose picture stays straight in the middle and bends toward the screen's borders

// the camera's vertical angle in degrees, and looking closely, how strongly the borders bend, and how much the corners dim
export const LENS = { fov: 76, near: 26, bend: 0.27, rim: 0.26 };

// the angle when zoom 0..1 of the way in, and how much slower a turn sweeps the view then
export const fovAt = (zoom) => LENS.fov + (LENS.near - LENS.fov) * zoom;
export const sweepAt = (zoom) => Math.tan((fovAt(zoom) * Math.PI) / 360) / Math.tan((LENS.fov * Math.PI) / 360);

// where in the drawn frame the screen point (u, v) looks, all in 0..1; corners map to corners
export function lensAt(u, v, aspect, bend = LENS.bend) {
  const x = 2 * u - 1;
  const y = 2 * v - 1;
  const r2 = (x * x * aspect * aspect + y * y) / (aspect * aspect + 1);
  const k = (1 + bend * r2) / (1 + bend);
  return [0.5 + 0.5 * x * k, 0.5 + 0.5 * y * k];
}

// the screen point that shows (u, v) of the drawn frame
export function unlens(u, v, aspect, bend = LENS.bend) {
  let [x, y] = [u, v];
  for (let i = 0; i < 14; i++) {
    const [a, b] = lensAt(x, y, aspect, bend);
    (x += u - a), (y += v - b);
  }
  return [x, y];
}

// the same in GLSL: uLens is (aspect, bend, rim)
export const LENS_GLSL = /* glsl */ `
uniform vec3 uLens;
float lensR2(vec2 uv) {
  vec2 p = 2.0 * uv - 1.0;
  return (p.x * p.x * uLens.x * uLens.x + p.y * p.y) / (uLens.x * uLens.x + 1.0);
}
vec2 lensAt(vec2 uv) {
  return 0.5 + (uv - 0.5) * (1.0 + uLens.y * lensR2(uv)) / (1.0 + uLens.y);
}
float lensRim(vec2 uv) {
  float r2 = lensR2(uv);
  return 1.0 - uLens.z * r2 * r2;
}`;

// drops the browser's wild mouse jumps: steady(dx, dy, now) gives the move to turn by; one that dwarfs those just before it waits until the next bears it out
export function createSteady({ least = 90, times = 6 } = {}) {
  let usual = 0;
  let last = -Infinity;
  let held = null;
  return (dx, dy, now = 0) => {
    const d = Math.hypot(dx, dy);
    if (now - last > 150) usual = 0;
    last = now;
    if (d > Math.max(least, times * usual)) {
      const h = held;
      held = [dx, dy];
      if (!h || h[0] * dx + h[1] * dy < 0.5 * d * Math.hypot(...h)) return [0, 0];
      held = null;
      usual = d;
      return [h[0] + dx, h[1] + dy];
    }
    held = null;
    usual = Math.max(d, 0.8 * usual);
    return [dx, dy];
  };
}
