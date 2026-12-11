import { test, ok } from './run.js';
import { bakeSky } from '../../src/terminal/sky.js';

const THREE = await import('three');

// Bakes a small sky and reads faces back as linear RGB
async function withSky(opts, fn) {
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false });
  const sky = bakeSky(THREE, renderer, { size: 64, band: new THREE.Vector3(0, 1, 0), ...opts });
  const face = (i) => {
    const n = 64 * 64 * 4;
    if (opts.float === false) {
      const raw = new Uint8Array(n);
      renderer.readRenderTargetPixels(sky.target, 0, 0, 64, 64, raw, i);
      return Float32Array.from(raw, (v) => ((v / 255) ** 2) * 4);
    }
    const raw = new Uint16Array(n);
    renderer.readRenderTargetPixels(sky.target, 0, 0, 64, 64, raw, i);
    return Float32Array.from(raw, (h) => THREE.DataUtils.fromHalfFloat(h));
  };
  try {
    await fn(face);
  } finally {
    sky.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
const L = (d, i) => 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
const mean = (d, rows = [0, 64]) => {
  let s = 0;
  for (let y = rows[0]; y < rows[1]; y++) for (let x = 0; x < 64; x++) s += L(d, y * 64 + x);
  return s / ((rows[1] - rows[0]) * 64);
};

test('sky: the galaxy band is brighter than its pole', async () => {
  await withSky({}, (face) => {
    const side = mean(face(0), [28, 36]);
    const pole = mean(face(2));
    ok(side > 3 * pole, `band ${side} pole ${pole}`);
  });
});

test('sky: stars, and both warm and cool colours', async () => {
  await withSky({}, (face) => {
    const pole = face(2);
    let max = 0;
    for (let i = 0; i < 64 * 64; i++) max = Math.max(max, L(pole, i));
    ok(max > 5 * mean(pole), `max ${max} mean ${mean(pole)}`);
    let blue = 0;
    let red = 0;
    for (let f = 0; f < 6; f++) {
      const d = face(f);
      for (let i = 0; i < 64 * 64; i++) {
        const [r, , b] = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
        if (r + b < 0.01) continue;
        if (b > 1.2 * r) blue++;
        if (r > 1.2 * b) red++;
      }
    }
    ok(blue > 0 && red > 0, `blue ${blue} red ${red}`);
  });
});

test('sky: an 8-bit bake still draws', async () => {
  await withSky({ float: false }, (face) => {
    ok(mean(face(0)) > 0, `${mean(face(0))}`);
  });
});
