import { test, ok, near } from './run.js';
import * as THREE from 'three';
import { loadHand, createHand, GRIPS, SOLID } from '../../src/world/hand.js';
import { createHandheld } from '../../src/world/handheld.js';
import { deepThing } from '../../src/world/make.js';
import { createBrush } from '../../src/world/brush.js';

const mats = () => Object.fromEntries(['white', 'black', 'steel', 'glow'].map((k) => [k, new THREE.MeshBasicMaterial()]));
const data = loadHand('../../Assets/World/models/hand/hand.json');

test('hand: the model comes with a palm, three fingers, a thumb and its forearm', async () => {
  const hand = createHand(THREE, await data, mats());
  for (const b of ['arm', 'palm', 'a1', 'a2', 'a3', 'b3', 'c3', 't1', 't2', 't3']) ok(hand.bones[b]?.children.some((o) => o.isMesh), b);
  hand.group.updateMatrixWorld(true);
  near(hand.tip('b3').y, 0.197, 0.004, 'wrist to fingertip');
  near(hand.bones.b1.getWorldPosition(new THREE.Vector3()).y, 0.0957, 0.002);
});

test('hand: every finger closes on what it holds and none goes into it', async () => {
  const hand = createHand(THREE, await data, mats());
  for (const [id, { r, thumb }] of Object.entries(GRIPS)) {
    hand.grip(id);
    hand.group.updateMatrixWorld(true);
    const c = hand.axis(id);
    const off = (b, t = 1) => {
      const p = hand.tip(b, t);
      return Math.hypot(p.y - c.y, p.z - c.z);
    };
    for (const f of ['a', 'b', 'c']) {
      ok(off(`${f}3`) < Math.max(r, 0.012) + SOLID + 0.014, `${id} ${f}: tip ${off(`${f}3`).toFixed(4)} from the middle of r ${r}`);
      for (const k of [1, 2, 3]) for (const t of [0.5, 1]) ok(off(`${f}${k}`, t) > r + 0.4 * SOLID, `${id} ${f}${k} is ${off(`${f}${k}`, t).toFixed(4)} from the middle`);
    }
    ok(off('t3') < thumb + 0.02, `${id} thumb ${off('t3').toFixed(4)}`);
  }
});

test('hand: the left wrist comes up while the right hand keeps its lamp', async () => {
  const [W, H] = [320, 200];
  const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  const deep = Object.fromEntries(['handlamp', 'handcandle', 'handflame'].map((id) => [id, deepThing(THREE, id)]));
  const both = createHandheld(THREE, { deep, paint: { head: '', grade: '' }, brush: { value: createBrush(THREE) }, painted: false, hands: data });
  await both.ready;
  const gl = renderer.getContext();
  const air = { sky: new THREE.Color(0.6, 0.7, 0.8), ground: new THREE.Color(0.3, 0.3, 0.3), level: 2 };
  const lamp = { item: 'lamp', up: 1, on: true, level: 1, filling: 0, since: 9, speed: 0 };
  const sides = (o) => {
    renderer.setClearColor(0x00ff00);
    renderer.clear();
    const from = both.draw(renderer, { aspect: W / H, fov: 76, s: 1, still: true, air, ...o });
    const px = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const n = [0, 0];
    for (let i = 0; i < px.length; i += 4) if (!(px[i] === 0 && px[i + 1] === 255 && px[i + 2] === 0)) n[(i / 4) % W < W / 2 ? 0 : 1]++;
    return { n, from };
  };
  try {
    const alone = sides({ hand: lamp });
    ok(alone.n[1] > 400 && alone.n[0] < 0.2 * alone.n[1] && !alone.from, `the lamp at the right: ${alone.n}`);
    const two = sides({ hand: lamp, wrist: 1 });
    ok(two.n[0] > alone.n[0] + 400 && two.n[1] > 0.95 * alone.n[1], `both: ${two.n} of ${alone.n}`);
    ok(two.from[0] < 0, `the light from the left wrist: ${two.from}`);
    const bare = sides({ hand: null, wrist: 1 });
    ok(bare.n[0] > 400 && bare.n[1] < 0.6 * bare.n[0], `and with nothing in the right: ${bare.n}`);
  } finally {
    both.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
});

test('hand: the one with the watch is at ease: no two fingers alike, never frozen, leaning to what you point at', async () => {
  const renderer = new THREE.WebGLRenderer();
  renderer.setSize(32, 32, false);
  const deep = Object.fromEntries(['handlamp', 'handcandle', 'handflame'].map((id) => [id, deepThing(THREE, id)]));
  const both = createHandheld(THREE, { deep, paint: { head: '', grade: '' }, brush: { value: createBrush(THREE) }, painted: false, hands: data });
  await both.ready;
  const air = { sky: new THREE.Color(1, 1, 1), ground: new THREE.Color(1, 1, 1), level: 1 };
  const names = ['a', 'b', 'c', 't'].flatMap((f) => [1, 2, 3].map((k) => f + k));
  const film = (from, to, o = {}) => {
    const shots = [];
    for (let s = from; s < to; s += 1 / 30) {
      both.draw(renderer, { hand: null, wrist: 1, aspect: 1, fov: 60, s, air, ...o });
      shots.push(Object.fromEntries([...names, 'arm'].map((n) => [n, both.left.bones[n].quaternion.clone()])));
    }
    return shots;
  };
  const turn = (p, q) => 2 * Math.acos(Math.min(1, Math.abs(p.dot(q))));
  try {
    const shots = film(1, 21);
    const bent = (f) => shots.reduce((n, q) => n + [1, 2, 3].reduce((m, k) => m + turn(q[f + k], new THREE.Quaternion()), 0), 0) / shots.length;
    const [a, b, c] = ['a', 'b', 'c'].map(bent);
    ok(b - a > 0.2 && c - b > 0.15 && c < 3, `bent by ${a.toFixed(2)}, ${b.toFixed(2)}, ${c.toFixed(2)}`);
    for (const n of names) ok(shots.some((q) => turn(q[n], shots[0][n]) > 0.05), `${n} never moves`);
    for (let i = 0; i + 240 <= shots.length; i += 60) ok(['a1', 'b1', 'c1', 't1'].some((n) => shots.slice(i, i + 240).some((q) => turn(q[n], shots[i][n]) > 0.2)), `eight seconds from ${i / 30} s with nothing done`);
    for (let i = 1; i < shots.length; i++) for (const n of names) ok(turn(shots[i][n], shots[i - 1][n]) < 0.17, `${n} jumps at ${(i / 30).toFixed(1)} s`);
    const [l, r] = [[-0.16, 0], [0.16, 0]].map((mark) => film(30, 32, { mark }).at(-1).arm);
    ok(turn(l, r) > 0.05, `pointing left or right turns the wrist by ${turn(l, r).toFixed(3)}`);
    const quiet = film(40, 48, { still: true });
    ok(names.every((n) => turn(quiet[0][n], quiet.at(-1)[n]) < 1e-3), 'moves with reduced motion');
  } finally {
    both.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
});
