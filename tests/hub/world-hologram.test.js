import { test, ok, near } from './run.js';
import * as THREE from 'three';
import { createHologram } from '../../src/world/hologram.js';
import { lensAt } from '../../src/world/lens.js';

const [W, H] = [400, 300];
const sheet = (w, h, fill) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d');
  g.fillStyle = fill;
  g.fillRect(0, 0, w, h);
  return c;
};

test('hologram: the menu hangs in the middle, the clock at the top left, and the map grows out of it over everything', () => {
  const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  const holo = createHologram(THREE, renderer);
  const gl = renderer.getContext();
  const look = (o) => {
    const { wheel, clock } = o;
    holo.take(() => (renderer.setClearColor(0x00ff00), renderer.clear()), o.grow);
    renderer.setClearColor(0x808080);
    renderer.clear();
    holo.draw({ up: 1, grow: 0, menu: 1, map: true, wheel, clock, mark: [0.2, 0], from: [0.1, -0.35], still: true, ...o });
    const px = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    // u and v from the top left
    return (u, v) => [...px.subarray(4 * (Math.floor((1 - v) * H) * W + Math.floor(u * W))).subarray(0, 3)];
  };
  try {
    const [wheel, clock] = [sheet(64, 64, '#ff0000'), sheet(64, 28, '#0000ff')];
    let at = look({ wheel, clock });
    ok(at(0.5, 0.4)[0] > 180, `the menu: ${at(0.5, 0.4)}`);
    near(at(0.5, 0.3)[0], 128, 6, 'and no bigger than a third of the view');
    ok(at(0.5, 0.5)[1] > at(0.5, 0.5)[0], `the map in its middle: ${at(0.5, 0.5)}`);
    ok(at(0.12, 0.12)[2] > 180, `the clock: ${at(0.12, 0.12)}`);
    near(at(0.3, 0.14)[0], 128, 6, 'which is smaller too');
    near(at(0.95, 0.9)[0], 128, 3, 'and the world everywhere else');
    // bent by the lens afterwards, the clock's side by the border stands the taller, and it hardly leans
    const blue = (x, y) => { const [u, v] = lensAt(x, y, W / H); return at(u, v)[2] > 180; };
    const edge = (x) => { const on = []; for (let y = 0; y < 0.5; y += 1 / 300) if (blue(x, y)) on.push(y); return [on[0], on.at(-1)]; };
    const [a, b] = [edge(0.06), edge(0.19)];
    ok(a[1] - a[0] > 1.04 * (b[1] - b[0]), `tall at the border: ${a} ${b}`);
    ok(b[0] > a[0] - 0.002 && b[1] < a[1] + 0.002, `both edges run in toward the middle: ${a} ${b}`);
    // a plain trapezoid: both edges are straight lines
    const [p, m, q] = [0.05, 0.13, 0.21].map(edge);
    ok([0, 1].every((i) => Math.abs(m[i] - (p[i] + q[i]) / 2) < 0.005), `straight: ${p} | ${m} | ${q}`);
    // it goes with the camera, the wheel and the clock by as much
    const rows = (x, hit) => { const on = []; for (let y = 0; y < 1; y += 1 / 300) if (hit(...lensAt(x, y, W / H))) on.push(y); return on[0]; };
    const tops = () => [rows(0.12, (u, v) => at(u, v)[2] > 180), rows(0.5, (u, v) => at(u, v)[0] > 180)];
    const rest = tops();
    at = look({ wheel, clock, sway: [0, -0.03] });
    tops().forEach((y, i) => near(y - rest[i], 0.03, 0.006, `${i ? 'wheel' : 'clock'} sinks with it`));
    at = look({ wheel, clock, grow: 0.5 });
    ok(at(0.5, 0.25)[1] > 150 && Math.abs(at(0.97, 0.95)[0] - 128) < 20, `growing: ${at(0.5, 0.25)} ${at(0.97, 0.95)}`);
    at = look({ wheel, clock, grow: 1 });
    for (const [u, v] of [[0.02, 0.02], [0.98, 0.98], [0.5, 0.5]]) ok(at(u, v)[1] > 240 && at(u, v)[0] < 12, `over all of it: ${at(u, v)}`);
    at = look({ wheel, clock, menu: 0 });
    near(at(0.5, 0.3)[0], 128, 40, 'the map alone has no menu round it');
  } finally {
    holo.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
});

test('hologram: the manor floor over floor, with its halls, its gardens and you', async () => {
  const { createManorHolo } = await import('../../src/world/manorholo.js');
  const { HATCH, CELLAR } = await import('../../src/world/manorplan.js');
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), preserveDrawingBuffer: true });
  renderer.setSize(320, 240, false);
  const holo = createManorHolo(THREE, renderer);
  try {
    const draw = (pos, more = {}) => Object.fromEntries(holo.render({ you: { pos, yaw: 0 }, aspect: 4 / 3, still: true, turn: 0, ...more }).map((q) => [q.id, q.at]));
    const at = draw([0, 2.3, 24]);
    for (const id of ['you', 'hall', 'throne', 'ballroom', 'banquet', 'theatre', 'maze', 'tombs', 'lodge', 'stable', 'cellar']) ok(at[id] && at[id].every((v) => v > 0.02 && v < 0.98), `${id}: ${at[id]}`);
    ok(at.theatre[0] < at.throne[0] && at.throne[0] < at.banquet[0], 'west to east');
    ok(draw([0, 16.3, 5]).you[1] < draw([0, 2.3, 5]).you[1] - 0.05, 'higher on a higher floor');
    const [down, over] = [draw([CELLAR.x, 1.1, 0]).you, draw([HATCH.x, 2.3, HATCH.z]).you];
    ok(Math.abs(down[0] - over[0]) < 0.12 && down[1] > over[1], `under the hall: ${down} ${over}`);
    const gl = renderer.getContext();
    const px = new Uint8Array(320 * 240 * 4);
    gl.readPixels(0, 0, 320, 240, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let lit = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i] > 60) lit++;
    ok(lit > 1500 && lit < 40000, `${lit} lit`);
  } finally {
    holo.dispose();
    renderer.dispose();
  }
});

test('hologram: the caves in white wire, with the cathedral, every lift and you', async () => {
  const { createCaveHolo } = await import('../../src/world/caveholo.js');
  const { FEET } = await import('../../src/world/cave.js');
  const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), preserveDrawingBuffer: true });
  renderer.setSize(320, 240, false);
  const holo = createCaveHolo(THREE, renderer);
  try {
    const draw = (pos, more = {}) => Object.fromEntries(holo.render({ you: { pos, yaw: 0 }, aspect: 4 / 3, still: true, turn: 0, ...more }).map((q) => [q.id, q.at]));
    const at = draw([0, 0, 0]);
    for (const id of ['cathedral', 'you', ...FEET.map((q) => q.id)]) ok(at[id] && at[id].every((v) => v > 0.02 && v < 0.98), `${id}: ${at[id]}`);
    ok(at.lab[0] < at.tarn[0] && at.tarn[0] < at.gate[0], 'the lab at its left, the shelter at its right');
    const far = draw([FEET[1].x, 0, FEET[1].z]);
    ok(Math.abs(far.you[0] - at.you[0]) > 0.1, 'you move over it');
    const gl = renderer.getContext();
    const px = new Uint8Array(320 * 240 * 4);
    gl.readPixels(0, 0, 320, 240, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let [lit, white] = [0, 0];
    for (let i = 0; i < px.length; i += 4) if (px[i] > 50) (lit++, (white += px[i + 2] >= px[i] && px[i + 2] < 1.35 * px[i] + 6));
    ok(lit > 4000 && white > 0.9 * lit, `${lit} lit, ${white} white`);
  } finally {
    holo.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
});
