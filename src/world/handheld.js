// Your two hands drawn over the view: the right with a light in it, raised, lit, put out, filled and swung as you walk; the left with the watch, turned up to you

import { createStuff } from './stuff.js';
import { GLOBE, WICK } from './handwork.js';
import { loadHand, createHand } from './hand.js';
import { atEase } from './atease.js';

// where the grip rests in the view, metres right, up and toward you, and the flame from it; for the watch it is the left wrist, metres left
const REST = { lamp: [0.2, -0.112, -0.47], candle: [0.205, -0.205, -0.5], watch: [0.105, -0.232, -0.44] };
const BULB = { lamp: [0, -0.142, 0], candle: [0, 0.105, 0] };
const TINT = { lamp: 0xffb562, candle: 0xffa94e };
const HALO = { lamp: [0.42, 0.42], candle: [0.3, 0.46] };
// the light each throws in the caves
export const WARMTH = { lamp: [2.5, 1.55, 0.72], candle: [2.3, 1.32, 0.58] };
// what each closes on, which way the hand runs back from it and its thumb points, and how the wrist bends
const HOLD = {
  lamp: { grip: 'bail', back: [0.34, -0.66, 0.67], thumb: [-0.9, 0, 0.43], wrist: [0.2, 0, -0.1] },
  candle: { grip: 'candle', back: [0.42, -0.05, 0.9], thumb: [0, 1, 0], wrist: [0.1, 0, -0.62] },
  // the back of the hand toward you, like looking at a watch
  watch: { grip: 'loose', back: [0.86, -0.4, 0.32], thumb: [-0.42, -0.62, 0.66], wrist: [0, 0, 0] },
};

const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// where in the world the light in your hand is, from the eye and the way it looks
export function lightAt([x, y, z], yaw, pitch, item = 'lamp') {
  const [r, u, f] = [REST[item][0], REST[item][1] + BULB[item][1], REST[item][2]];
  const [uy, uz] = [u * Math.cos(pitch) - f * Math.sin(pitch), u * Math.sin(pitch) + f * Math.cos(pitch)];
  return [x + r * Math.cos(yaw) + uz * Math.sin(yaw), y + uy, z - r * Math.sin(yaw) + uz * Math.cos(yaw)];
}

// deep: the made pieces; paint: the town's stroke shaders { head, grade }, brush its texture
export function createHandheld(THREE, { deep, paint, brush, painted = true, hands = loadHand() }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.02, 4);
  const owned = [];
  const keep = (x) => (owned.push(x), x);
  const U = { uBrush: brush, uFall: { value: 0 }, uFrom: { value: new THREE.Vector3() } };
  const coats = new Set();
  const coat = (m, tag) => {
    coats.add(m);
    if (painted) m.defines = { ...m.defines, PAINT: '' };
    m.fog = false;
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      before?.call(m, s, r);
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFogW;').replace('#include <fog_vertex>', '#include <fog_vertex>\n  vFogW = (modelMatrix * vec4(position, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFogW;\n${paint.head}`).replace('#include <fog_fragment>', paint.grade);
    };
    m.customProgramCacheKey = () => `hand:${m.type}:${tag}`;
    return m;
  };
  const stuff = createStuff(THREE, { fogged: coat, keep, flick: { value: 1 }, insideGlow: (m) => m, dry: true, small: 0.16 });
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
  const key = new THREE.DirectionalLight(0xffffff, 0);
  const bulb = new THREE.PointLight(0xffffff, 0, 1.6, 2);
  // the hologram's own light on the left arm
  const gleam = new THREE.PointLight(0xffb347, 0, 1.6, 2);
  scene.add(hemi, key, bulb, gleam);
  const still = (g) => (g.traverse((o) => Object.assign(o, { frustumCulled: false, castShadow: false, receiveShadow: false })), g);
  const piece = (id) => {
    const g = new THREE.Group();
    const { main, fine } = stuff.make(deep[id]);
    g.add(main, fine);
    return still(g);
  };
  const [lamp, candle, flame] = ['handlamp', 'handcandle', 'handflame'].map(piece);
  // the glass: clear in the middle, bright at its edges, sooty near the top
  const glass = keep(new THREE.ShaderMaterial({
    uniforms: { uLit: { value: 0 }, uAir: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vN;\nvarying vec3 vV;\nvarying float vY;\nvoid main() {\n  vec4 p = modelViewMatrix * vec4(position, 1.0);\n  vN = normalize(normalMatrix * normal);\n  vV = normalize(-p.xyz);\n  vY = position.y;\n  gl_Position = projectionMatrix * p;\n}',
    fragmentShader: 'varying vec3 vN;\nvarying vec3 vV;\nvarying float vY;\nuniform float uLit;\nuniform vec3 uAir;\nvoid main() {\n  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);\n  float soot = smoothstep(-0.135, -0.1, vY);\n  vec3 warm = vec3(1.0, 0.62, 0.26) * uLit;\n  float shine = smoothstep(0.93, 0.98, dot(normalize(vN), normalize(vec3(-0.45, 0.35, 0.82))));\n  gl_FragColor = vec4(uAir * (0.5 * rim + 0.7 * shine) + warm * (0.12 + 0.5 * rim), 0.08 + 0.42 * rim + 0.3 * soot + 0.35 * shine);\n}',
    transparent: true,
    depthWrite: false,
  }));
  const globe = new THREE.Mesh(keep(new THREE.LatheGeometry([...GLOBE].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 40)), glass);
  globe.renderOrder = 3;
  // light soaking down into the wax under its flame
  const soak = keep(new THREE.ShaderMaterial({
    uniforms: { uLit: { value: 0 } },
    vertexShader: 'varying float vY;\nvarying float vRim;\nvoid main() {\n  vec4 p = modelViewMatrix * vec4(position, 1.0);\n  vY = position.y;\n  vRim = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz)));\n  gl_Position = projectionMatrix * p;\n}',
    fragmentShader: 'varying float vY;\nvarying float vRim;\nuniform float uLit;\nvoid main() {\n  float k = exp((vY - 0.082) * 22.0);\n  gl_FragColor = vec4(mix(vec3(0.62, 0.2, 0.03), vec3(1.0, 0.62, 0.24), k) * k * (0.45 + 0.55 * vRim) * 0.8 * uLit, 1.0);\n}',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  const wax = still(new THREE.Mesh(keep(new THREE.LatheGeometry([[0.0302, -0.08], [0.0302, 0.03], [0.03, 0.062], [0.0304, 0.0757], [0.028, 0.0822], [0.0232, 0.0785], [0.003, 0.0705]].map(([r, y]) => new THREE.Vector2(r, y)), 40)), soak));
  wax.renderOrder = 2;
  candle.add(wax);
  // the lamp hangs from the bail in your fist, the candle stands in it
  const hung = new THREE.Group();
  hung.add(lamp, still(globe));
  const rigs = { lamp: new THREE.Group(), candle: new THREE.Group(), watch: new THREE.Group() };
  rigs.lamp.add(hung);
  rigs.candle.add(candle);
  // the left hand is the right one mirrored
  const mirror = new THREE.Group();
  mirror.scale.x = -1;
  mirror.add(rigs.watch);
  scene.add(rigs.lamp, rigs.candle, mirror);
  // the hand itself, once its file is here
  const skin = {
    white: keep(coat(new THREE.MeshStandardMaterial({ color: 0xb9bcc4, roughness: 0.46 }), 'white')),
    black: keep(coat(new THREE.MeshStandardMaterial({ color: 0x17181d, roughness: 0.62 }), 'black')),
    steel: keep(coat(new THREE.MeshStandardMaterial({ color: 0x4a4e57, roughness: 0.42, metalness: 0.55 }), 'steel')),
    glow: keep(new THREE.MeshBasicMaterial({ color: 0x9a55ff })),
  };
  // the band on your wrist: a pale steel ring, and on the back of it the glass the hologram comes from
  const band = new THREE.Group();
  const [brass, dark, lens] = [keep(coat(new THREE.MeshStandardMaterial({ color: 0x9aa5ad, roughness: 0.34, metalness: 0.75 }), 'steel')), skin.black, keep(new THREE.MeshBasicMaterial({ color: 0xe6f0f6 }))];
  const turnedOn = (pts, mat, n = 40) => new THREE.Mesh(keep(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n)), mat);
  const puck = new THREE.Group();
  puck.add(
    turnedOn([[0, 0], [0.0165, 0], [0.0178, 0.0016], [0.0178, 0.0052], [0.0162, 0.0072], [0.0138, 0.0078], [0.0132, 0.0068]], brass),
    turnedOn([[0.0133, 0.0069], [0.0104, 0.0062], [0.0101, 0.0052], [0.0066, 0.0052]], dark),
    turnedOn([[0.0104, 0.0066], [0.0098, 0.0066]], lens),
    turnedOn([[0.0066, 0.0052], [0.0062, 0.0068], [0.004, 0.0084], [0, 0.009]], lens),
  );
  for (let i = 0; i < 12; i++) {
    const tick = new THREE.Mesh(keep(new THREE.BoxGeometry(0.0009, 0.0006, i % 3 ? 0.0016 : 0.0028)), lens);
    const a = (i / 12) * 2 * Math.PI;
    tick.position.set(0.0119 * Math.sin(a), 0.0067, 0.0119 * Math.cos(a));
    tick.rotation.y = a;
    puck.add(tick);
  }
  puck.rotation.x = -Math.PI / 2;
  puck.position.z = -0.0235;
  band.add(turnedOn([[0.0215, -0.0145], [0.0238, -0.0135], [0.0244, -0.011], [0.0238, -0.009], [0.0238, 0.009], [0.0244, 0.011], [0.0238, 0.0135], [0.0215, 0.0145]], dark), turnedOn([[0.0239, -0.0062], [0.0252, -0.005], [0.0252, -0.0034], [0.0239, -0.0024]], brass), turnedOn([[0.0239, 0.0024], [0.0252, 0.0034], [0.0252, 0.005], [0.0239, 0.0062]], brass), puck);
  band.position.set(-0.0005, -0.042, -0.002);
  still(band);
  let [hand, left] = [null, null];
  let holds = null;
  const off = new THREE.Vector3();
  const ready = Promise.resolve(hands).then((data) => {
    [hand, left] = [0, 1].map(() => createHand(THREE, data, skin));
    owned.push(hand, left);
    still(hand.group);
    still(left.group);
    fit(left, 'watch');
    thumb = [1, 2, 3].map((k) => left.bones[`t${k}`].quaternion.clone());
    left.bones.arm.add(band);
  }, () => {});
  // closes the right hand on one of them
  function close(item) {
    if (!hand || holds === item) return;
    holds = item;
    fit(hand, item);
  }
  // bends a hand round what it holds and stands it there
  function fit(hand, item) {
    const { grip, back, thumb, wrist } = HOLD[item];
    hand.grip(grip);
    const y = new THREE.Vector3(...back).negate().normalize();
    const x = new THREE.Vector3(...thumb).addScaledVector(y, -y.dot(new THREE.Vector3(...thumb))).normalize();
    hand.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
    hand.bones.arm.rotation.set(...wrist);
    off.copy(hand.axis(grip)).applyQuaternion(hand.group.quaternion);
    hand.group.position.copy(off).multiplyScalar(item === 'watch' ? 0 : -1);
    rigs[item].add(hand.group);
  }
  // soft lights drawn over it: the glow in the air, and a wisp of smoke when it goes out
  const veil = (fragment, blending) => {
    const m = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(1, 1)),
      keep(new THREE.ShaderMaterial({
        uniforms: { uTint: { value: new THREE.Color() }, uAge: { value: 0 } },
        vertexShader: 'varying vec2 vP;\nvoid main() {\n  vP = position.xy * 2.0;\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}',
        fragmentShader: `varying vec2 vP;\nuniform vec3 uTint;\nuniform float uAge;\nvoid main() {\n${fragment}\n}`,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending,
      })),
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    scene.add(m);
    return m;
  };
  const halo = veil('  float a = max(0.0, 1.0 - length(vP));\n  gl_FragColor = vec4(uTint * (0.75 * pow(a, 3.0) + 0.25 * a * a), 1.0);', THREE.AdditiveBlending);
  const smoke = veil('  float t = vP.y * 0.5 + 0.5;\n  float x = vP.x - 0.5 * t * sin(t * 6.0 - uAge * 4.0);\n  float w = 0.05 + 0.32 * t;\n  float a = exp(-x * x / (w * w)) * smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.35, 1.0, t)) * smoothstep(0.0, 0.25, uAge * 1.6 - t * 0.5);\n  gl_FragColor = vec4(uTint, 0.4 * a * (1.0 - uAge));', THREE.NormalBlending);
  const tint = new THREE.Color();
  const sway = { yaw: null, x: 0, y: 0, walk: 0, pace: 0 };
  // how far the lamp swings on its bail, across and along, and how fast
  const swing = { x: 0, z: 0, vx: 0, vz: 0 };
  let last = null;
  let was = 0;
  let puffed = 9;
  const axis = new THREE.Vector3(...HOLD.watch.back).normalize();
  const glint = new THREE.Vector3();
  const lean = new THREE.Quaternion();
  const AHEAD = new THREE.Vector3(1, 0, 0);
  // the left thumb closed, what you point at on the hologram, and how long ago you went to another part of it
  let thumb = [];
  const aim = { x: 0, y: 0, part: null, tap: 9 };
  const open = new THREE.Quaternion();
  const twist = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  function point(mark, dt) {
    const k = 1 - Math.exp(-dt * 6);
    const [x, y] = (mark ?? [0, 0]).map((v) => Math.max(-1, Math.min(1, v / 0.17)));
    aim.x += (x - aim.x) * k;
    aim.y += (y - aim.y) * k;
    const part = Math.hypot(x, y) < 0.35 ? null : Math.round(Math.atan2(y, x) / (Math.PI / 4));
    aim.tap = part !== null && part !== aim.part ? 0 : aim.tap + dt;
    aim.part = part;
  }
  // the light round you, on the hand; then all of it over the view
  function light(air, yaw) {
    skin.glow.color.setHex(0x9a55ff).multiplyScalar(0.85);
    hemi.color.copy(air.sky);
    hemi.groundColor.copy(air.ground);
    hemi.intensity = air.level;
    key.intensity = air.strength ?? 0;
    if (!key.intensity) return;
    key.color.copy(air.sun);
    // the sun as it stands to the eye
    const [c, n] = [Math.cos(yaw), Math.sin(yaw)];
    key.position.set(air.from.x * c - air.from.z * n, air.from.y, air.from.x * n + air.from.z * c);
  }
  function show(renderer, aspect, fov) {
    camera.aspect = aspect;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    const kept = [renderer.autoClear, renderer.shadowMap.needsUpdate];
    renderer.autoClear = false;
    renderer.shadowMap.needsUpdate = false;
    renderer.clearDepth();
    renderer.render(scene, camera);
    [renderer.autoClear, renderer.shadowMap.needsUpdate] = kept;
  }
  // the left wrist turned up to you: k 0..1 of the way; where its light comes from, from the middle of the view in parts of its height
  function look(k, s, rest) {
    const g = rigs.watch;
    const away = 1 - k;
    const [x, y, z] = REST.watch;
    const drift = rest ? 0 : 1;
    // the arm swings up from below and out, a little toward you on the way
    const mid = Math.sin(k * Math.PI);
    const step = Math.sin(sway.walk);
    g.position.set(
      x + 0.17 * away ** 1.4 - drift * (0.022 * sway.x + 0.004 * sway.pace * step) + drift * (0.0022 * Math.sin(s * 0.83) + 0.0011 * Math.sin(s * 2.1)),
      y - 0.36 * away + 0.012 * mid + drift * (0.003 * Math.sin(s * 1.27) + 0.012 * sway.y - 0.007 * sway.pace * Math.abs(Math.cos(sway.walk))),
      z + 0.13 * away + 0.035 * mid,
    );
    // the forearm rolls over after it, a touch too far, and settles
    const late = clamp01((k - 0.22) / 0.78);
    const roll = -1.7 * (1 - ease(late)) + 0.09 * Math.sin(late * Math.PI) * late;
    g.quaternion.setFromAxisAngle(axis, roll + drift * (0.016 * Math.sin(s * 0.7) + 0.03 * sway.x));
    g.quaternion.multiply(lean.setFromAxisAngle(AHEAD, 0.34 * away * away + drift * 0.01 * Math.sin(s * 1.05)));
    // the hand hangs from the wrist until it is up, and the fingers are never quite still
    if (left) {
      const now = atEase(s, { tap: aim.tap, quiet: rest });
      const [nod, twisted, bend] = now.wrist;
      left.bones.arm.rotation.set(0.42 * away - 0.05 * mid + nod - drift * 0.05 * aim.y, twisted + drift * 0.03 * aim.x, 0.12 * away + bend + drift * 0.075 * aim.x);
      // on the way up the fingers fall open, the last ones later
      for (const [i, f] of ['a', 'b', 'c'].entries()) now[f].forEach((v, j) => left.bones[`${f}${j + 1}`].rotation.set(Math.max(0.02, v - (0.3 - 0.05 * i) * mid * (j ? 0.5 : 1)), 0, j ? 0 : now[f].splay));
      thumb.forEach((q, j) => left.bones[`t${j + 1}`].quaternion.copy(q).slerp(open, now.thumb[0]).multiply(twist.setFromAxisAngle(j ? AHEAD : UP, now.thumb[1] * (j ? 0.6 : 1))));
    }
    mirror.updateMatrixWorld(true);
    glint.set(0, 0, -0.034).applyMatrix4(band.parent ? band.matrixWorld : g.matrixWorld);
    gleam.position.copy(glint).add(off.set(0.01, 0.045, 0.02));
    gleam.intensity = 0.045 * k;
    lens.color.setHex(0xffca66).multiplyScalar(0.35 + 0.65 * k);
  }
  return {
    scene,
    camera,
    ready,
    get hand() {
      return hand;
    },
    get left() {
      return left;
    },
    swing,
    upgrade(kit) {
      stuff.upgrade(kit);
      scene.environment = kit.env;
      scene.environmentIntensity = 0.12;
    },
    setPaint(on) {
      for (const m of coats) {
        m.defines ??= {};
        if (on) m.defines.PAINT = '';
        else delete m.defines.PAINT;
        m.needsUpdate = true;
      }
    },
    // draws it over what is on the canvas; hand: { item, up, on, level, filling, since, speed }, air: the light round you { sky, ground, level, sun, from, strength }
    // wrist: 0..1, how far your left wrist is raised to you; then it returns where its light comes from; mark: where you point on its hologram
    draw(renderer, { hand: now, wrist = 0, mark = null, aspect, fov, yaw = 0, pitch = 0, s = 0, still: rest = false, air }) {
      const full = Boolean(now?.item) && now.up > 0;
      if (!full && wrist <= 0) return void (sway.yaw = null);
      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, s - last));
      last = s;
      const { item, level = 0, filling = 0, on } = now ?? {};
      if (full) close(item);
      // the hand trails the way you turn, and rises and falls with your steps
      const turn = sway.yaw === null || !dt ? 0 : Math.atan2(Math.sin(yaw - sway.yaw), Math.cos(yaw - sway.yaw)) / dt;
      const k = 1 - Math.exp(-dt * 7);
      sway.x += (Math.max(-1, Math.min(1, turn / 4)) - sway.x) * k;
      sway.y += (Math.max(-1, Math.min(1, pitch)) - sway.y) * k;
      sway.yaw = yaw;
      const pace = sway.pace;
      sway.pace += (Math.min(1.6, (now?.speed ?? 0) / 1.6) - sway.pace) * k;
      sway.walk += dt * (4.6 + 2.2 * sway.pace) * Math.min(1, sway.pace * 3);
      light(air, yaw);
      for (const [id, g] of Object.entries(rigs)) g.visible = id === 'watch' ? wrist > 0 : full && id === item;
      gleam.intensity = 0;
      point(mark, dt);
      if (wrist > 0) look(wrist, s, rest);
      const seen = () => {
        show(renderer, aspect, fov);
        if (wrist <= 0) return null;
        glint.project(camera);
        return [(glint.x * aspect) / 2, glint.y / 2];
      };
      if (!full) {
        flame.visible = halo.visible = smoke.visible = false;
        bulb.intensity = 0;
        return seen();
      }
      const away = 1 - ease(now.up);
      const g = rigs[item];
      const [x, y, z] = REST[item];
      const shift = rest ? 0 : 1;
      // lit or put out, it comes up to you and goes back
      const near = now.since < 0.9 && now.up === 1 && !filling ? Math.sin((now.since / 0.9) * Math.PI) ** 2 : 0;
      // filled, it goes down out of sight and comes back heavy
      const low = filling > 0 ? ease(clamp01(Math.min(filling, 1 - filling) * 5)) : 0;
      g.position.set(
        x + shift * (0.03 * sway.x + 0.008 * sway.pace * Math.sin(sway.walk)) - 0.05 * near,
        y - 0.5 * away - 0.46 * low + shift * (0.0035 * Math.sin(s * 1.5) - 0.012 * sway.pace * Math.abs(Math.cos(sway.walk)) + 0.02 * sway.y) + 0.045 * near + 0.006 * low * Math.sin(s * 17),
        z + 0.12 * away + 0.07 * near,
      );
      const lean = item === 'lamp' ? 0.4 : 1;
      g.rotation.set(lean * (-0.05 + 0.75 * away) + shift * 0.02 * Math.sin(s * 1.1), 0.1 * near, lean * (-0.06 - 0.5 * away) + shift * (0.09 * sway.x + 0.02 * sway.pace * Math.sin(sway.walk)), 'YXZ');
      // the lamp's own weight swings it, whatever the hand does
      if (rest) Object.assign(swing, { x: 0, z: 0, vx: 0, vz: 0 });
      else {
        const n = Math.max(1, Math.ceil(dt / 0.02));
        for (let i = 0; i < n; i++) {
          const h = dt / n;
          swing.vx += h * (-58 * swing.x - 2.6 * swing.vx + 9 * sway.x * 0.6 + 5.5 * sway.pace * Math.sin(sway.walk));
          swing.vz += h * (-58 * swing.z - 2.6 * swing.vz + 3.4 * sway.pace * Math.cos(2 * sway.walk) + (dt ? (1.4 * (sway.pace - pace)) / dt : 0) + 14 * away);
          swing.x += h * swing.vx;
          swing.z += h * swing.vz;
        }
      }
      hung.rotation.set(-g.rotation.x + swing.z, 0.445, -g.rotation.z + swing.x, 'XZY');
      const rig = item === 'lamp' ? hung : candle;
      if (flame.parent !== rig) rig.add(flame);
      flame.position.set(...WICK[item]);
      g.updateMatrixWorld(true);
      bulb.position.set(...BULB[item]).applyMatrix4(rig.matrixWorld);
      bulb.color.setHex(TINT[item]);
      bulb.intensity = (item === 'lamp' ? 0.055 : 0.04) * level;
      const breath = item === 'candle' && !on ? near : 0;
      flame.visible = level > 0.02;
      const big = item === 'lamp' ? 0.8 : 1;
      flame.scale.set(big * (0.8 + 0.25 * level), big * (0.25 + 0.8 * level) * (rest ? 1 : 1 + 0.06 * Math.sin(s * 13) * Math.sin(s * 7.7)), 0.8 + 0.2 * level);
      flame.rotation.z = rest ? 0 : item === 'lamp' ? 0.03 * Math.sin(s * 3.1) : 0.09 * Math.sin(s * 3.1) + 0.5 * sway.x + 1.1 * breath;
      glass.uniforms.uLit.value = level;
      soak.uniforms.uLit.value = level;
      glass.uniforms.uAir.value.copy(air.sky).multiplyScalar(0.5 * air.level + 0.1);
      const [wide, strong] = HALO[item];
      halo.visible = level > 0.02;
      halo.position.copy(bulb.position);
      halo.scale.setScalar(wide);
      halo.material.uniforms.uTint.value.copy(tint.setHex(TINT[item])).multiplyScalar(strong * level * 0.6);
      // a wisp when the flame dies
      puffed = was > 0.12 && level <= 0.12 && now.up > 0.9 ? 0 : puffed + dt / 1.9;
      was = level;
      smoke.visible = !rest && puffed < 1;
      if (smoke.visible) {
        smoke.scale.set(0.09, 0.24, 1);
        smoke.position.set(0, item === 'lamp' ? 0.115 : -0.012, 0.01).add(bulb.position);
        smoke.material.uniforms.uAge.value = puffed;
        smoke.material.uniforms.uTint.value.copy(air.sky).multiplyScalar(0.35 * air.level + 0.1);
      }
      return seen();
    },
    dispose() {
      owned.forEach((x) => x.dispose());
    },
  };
}
