import { test, ok } from './run.js';
import { strokeData, createBrush, BRUSH_GLSL } from '../../src/world/brush.js';

const THREE = await import('three');
// mean length of runs above or below average, along x and along y
function runs(v, w, h) {
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  let [cx, cy] = [0, 0];
  for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) if (v[y * w + x] > mean !== v[y * w + x - 1] > mean) cx++;
  for (let x = 0; x < w; x++) for (let y = 1; y < h; y++) if (v[y * w + x] > mean !== v[(y - 1) * w + x] > mean) cy++;
  return [(w * h) / cx, (w * h) / cy];
}

test('brush: strokes are long, thin and tile without a seam', () => {
  const n = 256;
  const d = strokeData(n);
  const tone = Array.from({ length: n * n }, (_, i) => d[i * 4]);
  const [x, y] = runs(tone, n, n);
  ok(x > 1.7 * y, `runs ${x.toFixed(1)} along, ${y.toFixed(1)} across`);
  const step = (a, b) => {
    let s = 0;
    for (let j = 0; j < n; j++) s += Math.abs(tone[j * n + a] - tone[j * n + b]);
    return s / n;
  };
  ok(step(n - 1, 0) < 2.2 * step(100, 101) + 2, `seam ${step(n - 1, 0).toFixed(1)}, inside ${step(100, 101).toFixed(1)}`);
});

test('brush: fine strokes up close, none far off', () => {
  const N = 256;
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), preserveDrawingBuffer: true });
  renderer.setSize(N, N, false);
  const tex = createBrush(THREE);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uBrush: { value: tex } },
    vertexShader: 'varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
    fragmentShader: `varying vec3 vW;\n${BRUSH_GLSL}\nvoid main() { gl_FragColor = vec4(vec3(brushAt(vW, vec3(0.0, 0.0, 1.0), length(vW - cameraPosition)).r), 1.0); }`,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), mat));
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 5000);
  const [near, far] = [2, 40].map((d) => {
    cam.position.set(3, 2, d);
    renderer.render(scene, cam);
    const px = new Uint8Array(N * N * 4);
    renderer.getContext().readPixels(0, 0, N, N, 6408, 5121, px);
    const v = Array.from({ length: N * N }, (_, i) => px[i * 4]);
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    return { width: runs(v, N, N)[1], spread: Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length) };
  });
  renderer.dispose();
  renderer.forceContextLoss();
  ok(near.spread > 20 && near.width < 14, `near: spread ${near.spread.toFixed(1)}, ${near.width.toFixed(1)} px wide`);
  ok(far.spread < 2, `far: spread ${far.spread.toFixed(1)}`);
});

test('brush: banks of paint fall in three tones, broader than a stroke, and settle far off', () => {
  const N = 256;
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), preserveDrawingBuffer: true });
  renderer.setSize(N, N, false);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uBrush: { value: createBrush(THREE) } },
    vertexShader: 'varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
    fragmentShader: `varying vec3 vW;\n${BRUSH_GLSL}\nvoid main() { gl_FragColor = vec4(vec3(brushBanks(vW.xy, 1.0)), 1.0); }`,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), mat));
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 5000);
  const [near, far] = [4, 400].map((d) => {
    cam.position.set(3, 2, d);
    renderer.render(scene, cam);
    const px = new Uint8Array(N * N * 4);
    renderer.getContext().readPixels(0, 0, N, N, 6408, 5121, px);
    const v = Array.from({ length: N * N }, (_, i) => px[i * 4] / 255);
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    return { v, mean, width: (runs(v, N, N)[1] * 2 * d * Math.tan(Math.PI / 6)) / N, spread: Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length) };
  });
  renderer.dispose();
  renderer.forceContextLoss();
  const at = (t) => near.v.filter((q) => Math.abs(q - t) < 0.06).length / near.v.length;
  ok(at(0) > 0.08 && at(0.45) > 0.08 && at(1) > 0.08 && at(0) + at(0.45) + at(1) > 0.6, `dark ${at(0).toFixed(2)}, middle ${at(0.45).toFixed(2)}, light ${at(1).toFixed(2)}`);
  ok(near.width > 0.09, `${near.width.toFixed(2)} m across`);
  ok(far.spread < 0.06, `far: spread ${far.spread.toFixed(3)}`);
});
