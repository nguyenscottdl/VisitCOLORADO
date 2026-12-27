import { test, ok, eq } from './run.js';
import * as THREE from 'three';
import { RADIANT, SHOWER, strengthAt, glowAt, createShower, createMeteors } from '../../src/world/meteors.js';
import { DAY, skyAt, dayTime } from '../../src/world/sky.js';

const seeded = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647);

test('meteors: they come once ever, on some night, and never again', () => {
  const nights = new Set();
  for (let i = 1; i < 30; i++) {
    let kept = null;
    const s0 = 5000 * DAY + 0.5 * DAY;
    const make = () => createShower({ load: () => kept, save: (v) => (kept = v), random: seeded(i * 7919) });
    let show = make();
    let began = null;
    let runs = 0;
    let was = null;
    for (let s = s0; s < s0 + 12 * DAY; s += 1) {
      // you come and go; what is kept carries on
      if (s % 700 === 0) show = make();
      const t = show.at(s, { out: true });
      if (t !== null && was === null) (runs++, (began ??= s));
      was = t;
    }
    eq(runs, 1, `player ${i}`);
    ok(skyAt(dayTime(began)).stars > 0.9, `in the dark: ${dayTime(began).toFixed(2)}`);
    nights.add(Math.floor((began - s0) / DAY));
  }
  ok(nights.size >= 3, `not all on the same night: ${[...nights]}`);
});

test('meteors: one you were not out for comes another night', () => {
  let kept = null;
  const show = createShower({ load: () => kept, save: (v) => (kept = v), random: seeded(5) });
  let [away, seen, out] = [0, 0, false];
  for (let s = 0; s < 20 * DAY; s++) {
    if (show.at(s, { out }) !== null) out ? seen++ : away++;
    else if (away) out = true;
  }
  ok(away >= SHOWER.long - 2 && seen > SHOWER.long - 5 && seen < SHOWER.long + 5, `${away} s missed, then ${seen} s seen`);
});

test('meteors: a fireball lights the land and dies away', () => {
  let [top, still] = [0, 0];
  for (let t = 0; t < SHOWER.long; t += 0.05) {
    const { k, colour } = glowAt(t);
    ok(k >= 0 && k <= 1 && colour.every((v) => v >= 0 && v <= 1), `${t}: ${k} ${colour}`);
    top = Math.max(top, k);
    if (k < 0.12) still++;
  }
  ok(top > 0.8 && still > 400, `top ${top}, quiet ${still}`);
  eq(glowAt(-1).k + glowAt(SHOWER.long + 1).k + strengthAt(-1) + strengthAt(SHOWER.long + 1), 0);
});

test('meteors: the sky is full of bright streaks of many colours', () => {
  const [W, H] = [480, 320];
  const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  const m = createMeteors(THREE);
  const scene = new THREE.Scene();
  scene.add(m.mesh);
  const cam = new THREE.PerspectiveCamera(76, W / H, 0.1, 9000);
  cam.rotation.set(0.6, 0, 0, 'YXZ');
  const gl = renderer.getContext();
  const px = new Uint8Array(W * H * 4);
  const look = (t) => {
    m.update({ t, pos: [0, 0, 0] });
    renderer.setClearColor(0);
    renderer.render(scene, cam);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const hues = new Set();
    let bright = 0;
    for (let i = 0; i < px.length; i += 4) {
      const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
      const [hi, lo] = [Math.max(r, g, b), Math.min(r, g, b)];
      if (hi > 200) bright++;
      if (hi < 90 || hi - lo < 50) continue;
      const h = hi === r ? ((g - b) / (hi - lo) + 6) % 6 : hi === g ? (b - r) / (hi - lo) + 2 : (r - g) / (hi - lo) + 4;
      hues.add(Math.floor(h * 2));
    }
    return { hues, bright };
  };
  try {
    const all = new Set();
    let bright = 0;
    for (const t of [30, 41, 52, 63, 74]) {
      const v = look(t);
      v.hues.forEach((h) => all.add(h));
      bright += v.bright / 5;
    }
    ok(all.size >= 7, `${all.size} hues of 12`);
    ok(bright > 250, `${bright} bright pixels`);
    eq(look(-1).bright, 0, 'and nothing before');
    ok(!m.mesh.visible);
  } finally {
    m.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
});

test('meteors: every streak fades away; none is cut off', () => {
  const [W, H] = [240, 160];
  const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  const m = createMeteors(THREE);
  const scene = new THREE.Scene();
  scene.add(m.mesh);
  const cam = new THREE.PerspectiveCamera(140, W / H, 0.1, 9000);
  cam.lookAt(...RADIANT);
  const gl = renderer.getContext();
  const px = new Uint8Array(W * H * 4);
  const light = (t) => {
    m.update({ t, pos: [0, 0, 0], px: 0.02 });
    renderer.setClearColor(0);
    renderer.render(scene, cam);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += px[i] + px[i + 1] + px[i + 2];
    return sum;
  };
  try {
    let seen = 0;
    for (let n = 1; n < 40 && seen < 5; n += 3) {
      m.mesh.geometry.instanceCount = n;
      const all = [];
      for (let t = 40; t < 52; t += 1 / 60) all.push(light(t));
      const top = Math.max(...all);
      const cut = Math.max(...all.slice(1).map((v, i) => all[i] - v));
      if (top < 2000) continue;
      seen++;
      ok(cut < 0.14 * top, `${n} of them: ${cut} of ${top} gone in one frame`);
    }
    ok(seen > 2, `${seen} seen`);
  } finally {
    m.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
});
