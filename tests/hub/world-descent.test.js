import { test, ok, eq, near } from './run.js';
import { AWAKE, DESCENT, POD, PLANET, bootAt, descentAt, diveCamera, podAt, podCamera, wakeCamera, returnAt, landing, pinAt } from '../../src/world/descent.js';
import { cameraBasis } from '../../src/terminal/view-camera.js';
import { layout } from '../../src/terminal/bodies.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(...a);
const unit = (a) => a.map((x) => x / len(a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, dot(unit(a), unit(b)))));
const CRATER = layout().earth.crater;

test('descent: the dive starts at the orbit camera and ends just above the ice near the crater', () => {
  const home = cameraBasis(16);
  const a = diveCamera(0);
  for (const k of ['pos', 'fwd', 'right', 'up']) for (let i = 0; i < 3; i++) near(a[k][i], home[k][i], 1e-9, `${k}[${i}]`);
  const b = diveCamera(1);
  near(len(b.pos), 4.52, 1e-6, 'radius 4.4 + 0.12');
  near(angle(b.pos, CRATER.dir), 0.75 * 0.55, 0.02, 'three quarters of a crater size from its centre');
  ok(angle(b.pos, home.pos) < angle(CRATER.dir, home.pos), 'on the side towards the home camera');
  const pitch = dot(b.fwd, unit(b.pos));
  ok(pitch >= -0.5 && pitch <= -0.35, `looks about 25° down: ${pitch}`);
  ok(dot(b.fwd, CRATER.dir.map((v, i) => v - unit(b.pos)[i])) > 0, 'faces the crater');
});

test('descent: the camera never goes below the landing height, its radius never grows, and its basis stays square', () => {
  let was = Infinity;
  for (let i = 0; i <= 200; i++) {
    const c = diveCamera(i / 200);
    const r = len(c.pos);
    ok(r <= was + 1e-9, `radius grew at ${i}: ${r} > ${was}`);
    ok(r >= 4.52 - 1e-9, `below the landing height at ${i}: ${r}`);
    was = r;
    near(len(c.fwd), 1, 1e-9);
    near(len(c.up), 1, 1e-9);
    near(dot(c.fwd, c.up), 0, 1e-9);
    const rr = cross(c.fwd, c.up);
    for (let k = 0; k < 3; k++) near(c.right[k], rr[k], 1e-9, `right = fwd × up at ${i}`);
  }
});

test('descent: storm cloud covers the hand-over, thick enough to wait in, and the scene changes only there', () => {
  for (let t = 0; t <= 5.2; t += 0.05) eq(descentAt(t).scene, t < 5 ? 'orbit' : 'town', `scene at ${t.toFixed(2)}`);
  for (const t of [4.999, 5, DESCENT.hold]) eq(descentAt(t).thick, 1, `solid at ${t}`);
  ok(descentAt(3.8).thick === 0 && descentAt(DESCENT.base).thick === 0, 'clear before and after');
  for (let t = 0; t <= 11; t += 0.05) if (t < 3.4 || t > 5.0) eq(descentAt(t).heat, 0, `heat at ${t.toFixed(2)}`);
  ok(descentAt(4.4).heat > 0.9, 'the heat peaks inside the entry');
  ok(descentAt(4.6).cloud > 0.5 && descentAt(5.5).cloud > 0.3, 'cloud streaks around the hand-over');
});

test('descent: the chrome fades in the first 0.6 s', () => {
  eq(descentAt(0).chrome, 1);
  eq(descentAt(0.6).chrome, 0);
  near(descentAt(2.5).u, 0.5, 1e-9, 'the dive runs over 5 s');
});

const SPOT = { pod: { x: 5, z: 8, yaw: 0.6, y: 12 }, out: { x: 5 - 3.4 * Math.sin(0.6), z: 8 - 3.4 * Math.cos(0.6), yaw: 0.6, y: 11.6 } };
test('descent: you come down inside the pod, it rams the ground, stays crooked, and you step out in front of it', () => {
  let was = Infinity;
  for (let t = 5; t <= DESCENT.end; t += 0.05) {
    const { fall } = descentAt(t);
    ok(fall <= was + 1e-9 && fall >= 0, `rose at ${t.toFixed(2)}`);
    was = fall;
  }
  ok(descentAt(5).fall > 300 && descentAt(DESCENT.base).fall > 100, 'from high over the clouds');
  ok(descentAt(DESCENT.land - 0.1).fall > 1.5 && descentAt(DESCENT.land).fall === 0, 'it hits, it does not settle');
  ok(descentAt(DESCENT.land - 0.6).burn > 0.8 && descentAt(6).burn === 0 && descentAt(DESCENT.land + 0.4).burn === 0, 'the engines fire only at the end');
  ok(descentAt(DESCENT.land).jolt > 0.9 && descentAt(DESCENT.land + 1).jolt < 0.05, 'a thud');
  const a = podCamera(descentAt(DESCENT.land + 0.5), SPOT);
  const b = podCamera(descentAt(DESCENT.end), SPOT);
  ok(a.inside && Math.hypot(a.pos[0] - 5, a.pos[2] - 8) < 0.9 && a.pos[1] > 12.9 && a.pos[1] < 13.6, `sitting in it: ${a.pos}`);
  const down = podAt(descentAt(DESCENT.end), SPOT);
  ok(Math.abs(down.roll) > 0.08 && Math.abs(down.lean) > 0.03 && Math.abs(a.roll) > 0.05, 'left leaning');
  eq(b.roll, 0, 'you stand straight');
  ok(!b.inside);
  [SPOT.out.x, SPOT.out.y + 1.1, SPOT.out.z].forEach((v, i) => near(b.pos[i], v, 1e-6, `out ${i}`));
  near(b.yaw, 0.6, 1e-9);
  ok(descentAt(DESCENT.hatch[1]).hatch === 1 && descentAt(DESCENT.land).hatch === 0, 'the hatch opens in between');
});

test('descent: the title comes as you step out; then it is done', () => {
  eq(descentAt(DESCENT.title - 0.01).title, 0);
  const end = descentAt(DESCENT.end);
  eq(end.title, 1);
  eq(descentAt(DESCENT.end - 0.01).done, false);
  eq(end.done, true);
  eq(end.phase, 'done');
  eq(descentAt(1).phase, 'dive');
  eq(descentAt(4).phase, 'clouds');
  eq(descentAt(8).phase, 'below');
});

test('descent: back again you boot up on the ground: text in the dark, the picture on, lost once, sharp, then up on your feet', () => {
  const at = (t) => descentAt(t, { again: true });
  ok(DESCENT.woke < DESCENT.end, 'shorter than the first time');
  const run = Array.from({ length: 1200 }, (_, k) => at(0.01 * k));
  ok(run.every((d) => d.scene === 'town' && !d.cloud && !d.thick && !d.heat && !d.shake && !d.chrome), 'no dive and no clouds');
  ok(run[0].lids === 1 && at(DESCENT.load).lids === 1 && at(DESCENT.load).log > 0.7, 'all dark, and held there while the ground loads');
  const text = run.filter((d) => d.log > 0);
  ok(text.length > 650 && text.every((d) => d.lids === 1), `${text.length / 100} s of text, all of it on black`);
  ok(bootAt(2.9, AWAKE.short).log > 0.9 && bootAt(3.5, AWAKE.short).lids < 0.8, 'passed out, you restart sooner');
  ok(Math.max(...text.map((d) => d.log)) === 1, 'the self-test finishes');
  const on = run.filter((d, k) => k && run[k - 1].lids > 0.5 && d.lids <= 0.5).length;
  eq(on, 2, 'the picture comes on, goes, and comes back');
  const grain = run.filter((d) => d.lids < 1).map((d) => d.grain);
  ok(grain[0] >= 12 && grain.at(-1) === 0 && grain.every((g, k) => !k || g <= grain[k - 1]), 'from big blocks down to a sharp picture');
  eq(descentAt(7).log ?? 0, 0, 'none the first time');
  const pose = { pos: [3, 21.1, 4], yaw: 1, pitch: -0.1 };
  const [low, up] = [wakeCamera(at(0), pose), wakeCamera(at(DESCENT.woke), pose)];
  ok(low.pos[1] < 20.4 && Math.abs(low.roll) > 0.8, 'lying on your side');
  pose.pos.forEach((v, i) => near(up.pos[i], v, 1e-6));
  ok(Math.abs(up.roll) < 1e-6 && Math.abs(up.pitch + 0.1) < 1e-6 && at(DESCENT.woke).done && at(DESCENT.woke).lids === 0, 'standing as you were');
  eq(at(14).fall, 0, 'nothing falls');
});

test('descent: back again with reduced motion the text stands still, then the ground is there', () => {
  const at = (t) => descentAt(t, { reduced: true, again: true });
  const [a, b, end] = [at(0), at(0.3), at(0.6)];
  ok(a.lids === 1 && b.lids === 1 && a.log === b.log && a.log > 0.7 && a.scene === 'town', 'one still page');
  ok(at(0.31).lids === 0 && at(0.31).white === 0 && at(0.31).log === 0, 'no fade');
  ok(end.done && end.rise === 1);
});

test('descent: reduced motion is a 0.6 s fade through white, with no dive', () => {
  for (let t = 0; t <= 0.7; t += 0.05) eq(descentAt(t, { reduced: true }).u, 0, `no dive at ${t}`);
  eq(descentAt(0.29, { reduced: true }).scene, 'orbit');
  eq(descentAt(0.3, { reduced: true }).scene, 'town');
  ok(descentAt(0.3, { reduced: true }).white > 0.95, 'white at the switch');
  const end = descentAt(0.6, { reduced: true });
  eq(end.done, true);
  eq(end.out, 1);
  eq(end.fall, 0);
  eq(end.title, 1);
  eq(end.white, 0);
  eq(descentAt(0.59, { reduced: true }).done, false);
});

test('descent: going back up is a white fade that switches to orbit half-way', () => {
  eq(returnAt(0).white, 0);
  eq(returnAt(0).scene, 'town');
  eq(returnAt(0.29).scene, 'town');
  eq(returnAt(0.3).scene, 'orbit');
  ok(returnAt(0.3).white > 0.95);
  eq(returnAt(0.6).done, true);
  eq(returnAt(0.6).white, 0);
  eq(returnAt(0.59).done, false);
});

const TAN = [0.7, 0.4375];
// where the ray through screen point (x, y) first meets the planet, or null
function hitFrom(cam, x, y, W, H) {
  const nx = (x / W) * 2 - 1;
  const ny = 1 - (y / H) * 2;
  const d = [0, 1, 2].map((i) => cam.fwd[i] + nx * TAN[0] * cam.right[i] + ny * TAN[1] * cam.up[i]);
  const l = Math.hypot(...d);
  const u = d.map((v) => v / l);
  const b = cam.pos[0] * u[0] + cam.pos[1] * u[1] + cam.pos[2] * u[2];
  const c = cam.pos[0] ** 2 + cam.pos[1] ** 2 + cam.pos[2] ** 2 - 4.4 * 4.4;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return cam.pos.map((p, i) => p + t * u[i]);
}

test('pin: the planet is Copper 9', () => {
  eq(PLANET, 'Copper 9');
});

test('pin: from orbit it sits in the frame, exactly where its ray meets the landing spot', () => {
  const cam = cameraBasis(16);
  const p = pinAt(cam, TAN, 1280, 800);
  ok(p && p.x > 0 && p.x < 1280 && p.y > 0 && p.y < 800, JSON.stringify(p));
  const hit = hitFrom(cam, p.x, p.y, 1280, 800);
  const want = landing().dir.map((v) => v * 4.4);
  ok(hit && Math.hypot(...hit.map((v, i) => v - want[i])) < 0.01, `hit ${hit} vs ${want}`);
  const small = pinAt(cam, [TAN[0], (TAN[0] * 812) / 375], 375, 812);
  ok(small && small.x > 0 && small.x < 375, `phone: ${JSON.stringify(small)}`);
});

test('pin: none when the spot faces away, is behind the camera, or is off the frame', () => {
  const home = cameraBasis(16);
  const far = { pos: home.pos.map((v) => -v), fwd: home.fwd.map((v) => -v), right: home.right.map((v) => -v), up: home.up };
  eq(pinAt(far, TAN, 1280, 800), null, 'the far side');
  const away = { pos: home.pos, fwd: home.fwd.map((v) => -v), right: home.right.map((v) => -v), up: home.up };
  eq(pinAt(away, TAN, 1280, 800), null, 'looking away');
  eq(pinAt(home, [0.01, 0.01], 1280, 800), null, 'zoomed so tight the spot leaves the frame');
});
