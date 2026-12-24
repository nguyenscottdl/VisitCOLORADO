// Your right hand and the light in it, drawn over the view: raised, lit, put out, filled, and swung as you walk

import { createStuff } from './stuff.js';
import { GLOBE, WICK } from './handwork.js';
import { loadHand, createHand } from './hand.js';

// where the grip rests in the view, metres right, up and toward you, and the flame from it
const REST = { lamp: [0.225, -0.045, -0.53], candle: [0.205, -0.205, -0.5] };
const BULB = { lamp: [0, -0.142, 0], candle: [0, 0.105, 0] };
const TINT = { lamp: 0xffb562, candle: 0xffa94e };
const HALO = { lamp: [0.42, 0.42], candle: [0.3, 0.46] };
// the light each throws in the caves
export const WARMTH = { lamp: [2.5, 1.55, 0.72], candle: [2.3, 1.32, 0.58] };
// what each closes on, which way the hand runs back from it and its thumb points, and how the wrist bends
const HOLD = {
  lamp: { grip: 'bail', back: [0.4, -0.36, 0.84], thumb: [-0.9, 0, 0.43], wrist: [0.24, 0, -0.12] },
  candle: { grip: 'candle', back: [0.42, -0.05, 0.9], thumb: [0, 1, 0], wrist: [0.1, 0, -0.62] },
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
  scene.add(hemi, key, bulb);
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
  const rigs = { lamp: new THREE.Group(), candle: new THREE.Group() };
  rigs.lamp.add(hung);
  rigs.candle.add(candle);
  scene.add(rigs.lamp, rigs.candle);
  // the hand itself, once its file is here
  const skin = {
    white: keep(coat(new THREE.MeshStandardMaterial({ color: 0xb9bcc4, roughness: 0.46 }), 'white')),
    black: keep(coat(new THREE.MeshStandardMaterial({ color: 0x17181d, roughness: 0.62 }), 'black')),
    steel: keep(coat(new THREE.MeshStandardMaterial({ color: 0x4a4e57, roughness: 0.42, metalness: 0.55 }), 'steel')),
    glow: keep(new THREE.MeshBasicMaterial({ color: 0x9a55ff })),
  };
  let hand = null;
  let holds = null;
  const ready = Promise.resolve(hands).then((data) => {
    hand = createHand(THREE, data, skin);
    owned.push(hand);
    still(hand.group);
  }, () => {});
  const off = new THREE.Vector3();
  // closes the hand on one of them
  function close(item) {
    if (!hand || holds === item) return;
    holds = item;
    const { grip, back, thumb, wrist } = HOLD[item];
    hand.grip(grip);
    const y = new THREE.Vector3(...back).negate().normalize();
    const x = new THREE.Vector3(...thumb).addScaledVector(y, -y.dot(new THREE.Vector3(...thumb))).normalize();
    hand.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
    hand.bones.arm.rotation.set(...wrist);
    off.copy(hand.axis(grip)).applyQuaternion(hand.group.quaternion);
    hand.group.position.copy(off).negate();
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
  return {
    scene,
    camera,
    ready,
    get hand() {
      return hand;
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
    draw(renderer, { hand: now, aspect, fov, yaw = 0, pitch = 0, s = 0, still: rest = false, air }) {
      if (!now?.item || now.up <= 0) return void (sway.yaw = null);
      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, s - last));
      last = s;
      const { item, level = 0, filling = 0, on } = now;
      close(item);
      // the hand trails the way you turn, and rises and falls with your steps
      const turn = sway.yaw === null || !dt ? 0 : Math.atan2(Math.sin(yaw - sway.yaw), Math.cos(yaw - sway.yaw)) / dt;
      const k = 1 - Math.exp(-dt * 7);
      sway.x += (Math.max(-1, Math.min(1, turn / 4)) - sway.x) * k;
      sway.y += (Math.max(-1, Math.min(1, pitch)) - sway.y) * k;
      sway.yaw = yaw;
      const pace = sway.pace;
      sway.pace += (Math.min(1.6, (now.speed ?? 0) / 1.6) - sway.pace) * k;
      sway.walk += dt * (4.6 + 2.2 * sway.pace) * Math.min(1, sway.pace * 3);
      const away = 1 - ease(now.up);
      for (const [id, g] of Object.entries(rigs)) g.visible = id === item;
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
      skin.glow.color.setHex(0x9a55ff).multiplyScalar(0.85);
      hemi.color.copy(air.sky);
      hemi.groundColor.copy(air.ground);
      hemi.intensity = air.level;
      key.intensity = air.strength ?? 0;
      if (key.intensity) {
        key.color.copy(air.sun);
        // the sun as it stands to the eye
        const [c, n] = [Math.cos(yaw), Math.sin(yaw)];
        key.position.set(air.from.x * c - air.from.z * n, air.from.y, air.from.x * n + air.from.z * c);
      }
      camera.aspect = aspect;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      const kept = [renderer.autoClear, renderer.shadowMap.needsUpdate];
      renderer.autoClear = false;
      renderer.shadowMap.needsUpdate = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      [renderer.autoClear, renderer.shadowMap.needsUpdate] = kept;
    },
    dispose() {
      owned.forEach((x) => x.dispose());
    },
  };
}
