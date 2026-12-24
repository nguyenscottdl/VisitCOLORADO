// The brush: overlapping paint strokes with bristles and raised edges, a fine detail on every surface that shows up close

const TAU = Math.PI * 2;
// metres a tile of strokes covers, and where they start and finish fading out
const TILE = 0.42;
const FADE = [1.5, 9];

// n × n pixels of tiling strokes: tone, hue, light on the raised paint, and its height
export function strokeData(n = 512, seed = 11) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const k = n / 512;
  const tone = new Float32Array(n * n).fill(0.5);
  const hue = new Float32Array(n * n).fill(0.5);
  const high = new Float32Array(n * n);
  // the way the strokes swirl, the same at both ends of the tile
  const flow = (x, y) => 0.32 * Math.sin((TAU * (x + 2 * y)) / n + 1.3) + 0.24 * Math.sin((TAU * (2 * x - y)) / n + 4.1);
  const bristle = new Float32Array(48);
  for (let i = 0; i < 1000; i++) {
    const [x0, y0] = [r() * n, r() * n];
    const small = i / 1000;
    const L = (150 - 80 * small) * (0.6 + 0.7 * r()) * k;
    const W = (25 - 13 * small) * (0.65 + 0.6 * r()) * k;
    const bend = (r() - 0.5) * 0.008;
    const dry = 0.45 + 0.5 * r();
    const [t, c] = [r(), r()];
    for (let b = 0; b < 48; b++) bristle[b] = r();
    let [x, y, dir] = [x0, y0, flow(x0, y0) + (r() - 0.5) * 0.5];
    for (let s = 0; s < L; s += 0.7) {
      const f = s / L;
      dir += bend * 0.7;
      x += Math.cos(dir) * 0.7;
      y += Math.sin(dir) * 0.7;
      const round = Math.min(1, f / 0.06) ** 0.5;
      for (let w = -W / 2; w < W / 2; w += 0.7) {
        const e = Math.abs(w) / (W / 2);
        if (e > round) continue;
        const b = bristle[Math.floor(((w / W + 0.5) * W) / (1.5 * k)) % 48];
        if (f > dry && b < (f - dry) / (1 - dry)) continue;
        const px = Math.floor(x - Math.sin(dir) * w + n) % n;
        const py = Math.floor(y + Math.cos(dir) * w + n) % n;
        const j = ((py + n) % n) * n + ((px + n) % n);
        tone[j] = t + 0.16 * (b - 0.5);
        hue[j] = c;
        high[j] = (0.35 + 0.45 * b + 0.35 * e ** 5) * (1 - 0.25 * f);
      }
    }
  }
  const out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const j = y * n + x;
      const up = high[((y + 1) % n) * n + ((x + n - 1) % n)];
      const low = high[((y + n - 1) % n) * n + ((x + 1) % n)];
      out[j * 4] = 255 * Math.min(1, Math.max(0, tone[j]));
      out[j * 4 + 1] = 255 * hue[j];
      out[j * 4 + 2] = 255 * Math.min(1, Math.max(0, 0.5 + 0.55 * (high[j] * 0.4 + low * 0.6 - up)));
      out[j * 4 + 3] = 255 * Math.min(1, high[j]);
    }
  return out;
}

export function createBrush(THREE, ready = null) {
  const n = 512;
  const t = new THREE.DataTexture(ready ?? strokeData(n), n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// brushAt(p, n, dist): the strokes at world point p on a face turned n; brushOn(q, dist): at q metres on a surface's own plane, strokes along q.x. Both give tone, hue, light, height
export const BRUSH_GLSL = /* glsl */ `
uniform sampler2D uBrush;
vec4 brushOn(vec2 q, float dist) {
  float near = 1.0 - smoothstep(${FADE[0].toFixed(1)}, ${FADE[1].toFixed(1)}, dist);
  return mix(vec4(0.5), texture2D(uBrush, q / ${TILE.toFixed(3)}), near);
}
vec4 brushAt(vec3 p, vec3 n, float dist) {
  vec3 a = abs(n);
  return brushOn(a.y > 0.7 ? p.xz : (a.x > a.z ? p.zy : p.xy), dist);
}
// banks of paint as on the clouds and the mountains, at q metres across a face, each about size metres long: how lit its side is, in three soft tones
float brushBanks(vec2 q, float size) {
  q /= size;
  vec2 dab = texture2D(uBrush, q / vec2(1.7, 1.0) + 0.37, 0.5).rg - 0.5;
  vec2 b = mat2(0.94, 0.34, -0.34, 0.94) * q / vec2(5.2, 3.6) + vec2(0.035, 0.02) * dab;
  vec2 n = texture2D(uBrush, b, 2.4).rg;
  vec2 m = texture2D(uBrush, b + vec2(0.012, 0.026), 2.4).rg;
  float s = dot(n - m, vec2(1.5, 1.0)) + 0.42 + 0.3 * dab.x;
  return 0.45 * smoothstep(0.12, 0.26, s) + 0.55 * smoothstep(0.42, 0.62, s);
}`;
