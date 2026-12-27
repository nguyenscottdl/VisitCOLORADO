// What the sun and the big body do in the eye: a bloom where they clear the mountains, streaks through it, and faint ghosts across the view

const TAU = Math.PI * 2;
// where a disc is looked at: its middle and two rings, [out, round]
const SPOTS = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [0.5, (i / 6) * TAU]), ...Array.from({ length: 10 }, (_, i) => [0.9, ((i + 0.5) / 10) * TAU])];
const FAR = 2600;
const LAYER = 7;

// whether the land hides the way dir from eye
export function hidden(land, eye, dir) {
  for (let t = 3; t < FAR; t *= 1.055) {
    const y = eye[1] + t * dir[1];
    if (y > land.max && dir[1] >= 0) return false;
    if (land.height(eye[0] + t * dir[0], eye[2] + t * dir[2]) > y) return true;
  }
  return false;
}

// the way to spot i of a disc R radians wide that stands in the way dir
function spotAt(dir, R, i) {
  const side = Math.hypot(dir[0], dir[2]) || 1;
  const [a, b] = [R * SPOTS[i][0] * Math.cos(SPOTS[i][1]), R * SPOTS[i][0] * Math.sin(SPOTS[i][1])];
  return [dir[0] - (a * dir[2] + b * dir[0] * dir[1]) / side, dir[1] + b * side, dir[2] + (a * dir[0] - b * dir[2] * dir[1]) / side];
}

// how much of a disc R radians wide in the way dir shows past the land from eye, 0..1, and the middle of what does; ok(i) says whether anything else hides spot i
export function skySeen(land, eye, dir, R, ok = () => true) {
  const at = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < SPOTS.length; i++) {
    const d = spotAt(dir, R, i);
    if (hidden(land, eye, d) || !ok(i)) continue;
    n++;
    for (let k = 0; k < 3; k++) at[k] += d[k];
  }
  const l = Math.hypot(...at) || 1;
  return { seen: n / SPOTS.length, at: n ? at.map((v) => v / l) : [...dir] };
}

// kinds: 0 bloom with a crown of rays, 1 long streak, 2 soft-edged ghost, 3 thin ring; [along the line through the middle of the view, 1 being the light itself, wide, tall, kind, tint, strength]
const PARTS = [
  [1, 1.9, 1.9, 0, [0.75, 1, 0.9], 0.55],
  [1, 3.2, 0.06, 1, [0.45, 1, 0.85], 0.55],
  [1, 1.05, 1.05, 3, [0.4, 0.95, 0.8], 0.09],
  [0.62, 0.07, 0.07, 2, [0.35, 1, 0.7], 0.3],
  [0.34, 0.16, 0.16, 2, [0.3, 0.75, 1], 0.14],
  [-0.22, 0.09, 0.09, 2, [1, 0.62, 0.4], 0.22],
  [-0.5, 0.3, 0.3, 2, [0.35, 1, 0.65], 0.11],
  [-0.78, 0.12, 0.12, 2, [0.8, 0.5, 1], 0.2],
  [-1.15, 0.5, 0.5, 3, [0.4, 1, 0.75], 0.13],
];

export function createFlare(THREE, renderer) {
  const uniforms = { uAt: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uGlare: { value: new THREE.Color() }, uTime: { value: 0 } };
  const geometry = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2));
  geometry.setAttribute('aPart', new THREE.InstancedBufferAttribute(new Float32Array(PARTS.flatMap(([along, w, h, kind]) => [along, w, h, kind])), 4));
  geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(PARTS.flatMap(([, , , , tint, k]) => tint.map((v) => v * k))), 3));
  geometry.instanceCount = PARTS.length;
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
attribute vec4 aPart;
attribute vec3 aTint;
uniform vec2 uAt;
uniform float uAspect;
uniform vec3 uGlare;
varying vec2 vP;
varying vec3 vCol;
varying float vKind;
void main() {
  vP = position.xy;
  vKind = aPart.w;
  // the ghosts fade as the light nears the edge of the view
  float edge = 1.0 - smoothstep(0.75, 1.5, max(abs(uAt.x), abs(uAt.y)));
  vCol = aTint * uGlare * mix(1.0, edge, step(1.5, aPart.w));
  gl_Position = vec4(uAt * aPart.x + position.xy * aPart.yz * vec2(1.0 / uAspect, 1.0), 0.0, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform float uTime;
varying vec2 vP;
varying vec3 vCol;
varying float vKind;
void main() {
  float r = length(vP);
  float a;
  if (vKind < 0.5) {
    float t = atan(vP.y, vP.x);
    float rays = pow(0.5 + 0.5 * cos(6.0 * t + 0.5), 14.0) + 0.45 * pow(0.5 + 0.5 * sin(17.0 * t + 0.08 * sin(uTime)), 6.0) + 0.3 * pow(0.5 + 0.5 * sin(41.0 * t + 1.7), 3.0);
    a = 0.7 * exp(-r * 9.0) + 0.3 * exp(-r * 3.4) + 0.75 * rays * exp(-r * 4.2) * smoothstep(0.02, 0.14, r);
    a *= smoothstep(1.0, 0.6, r);
  } else if (vKind < 1.5) a = exp(-abs(vP.x) * 4.0) * exp(-vP.y * vP.y * 7.0) * smoothstep(1.0, 0.7, abs(vP.x));
  else if (vKind < 2.5) {
    // the iris: six soft sides, brighter at its rim
    vec2 q = abs(vP);
    float six = max(q.x * 0.866 + q.y * 0.5, q.y);
    a = smoothstep(0.86, 0.74, six) * (0.55 + 0.45 * smoothstep(0.3, 0.8, six));
  } else a = exp(-pow((r - 0.86) / 0.035, 2.0));
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol * a, 1.0);
}`,
  });
  const quad = new THREE.Mesh(geometry, material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const flat = new THREE.Camera();

  // specks far off in the light's disc, each counted by the card, so trees, walls and roofs hide it too
  const gl = renderer.getContext();
  const canAsk = typeof gl.createQuery === 'function';
  const specks = new THREE.Group();
  const dot = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const blank = new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = 2.0; }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }', colorWrite: false, depthWrite: false, transparent: true });
  const asks = canAsk ? SPOTS.map(() => ({ q: gl.createQuery(), asked: false, open: false, clear: true })) : [];
  asks.forEach((a) => {
    const p = new THREE.Points(dot, blank);
    p.frustumCulled = false;
    p.renderOrder = 9;
    p.layers.set(LAYER);
    p.onBeforeRender = (_, __, by) => {
      if (by !== asker) return;
      if (a.asked && gl.getQueryParameter(a.q, gl.QUERY_RESULT_AVAILABLE)) {
        a.clear = gl.getQueryParameter(a.q, gl.QUERY_RESULT) > 0;
        a.asked = false;
      }
      if (a.asked) return;
      gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, a.q);
      a.open = true;
    };
    p.onAfterRender = () => {
      if (!a.open) return;
      gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
      a.open = false;
      a.asked = true;
    };
    specks.add(p);
  });
  const ahead = new THREE.Vector3();
  const want = new THREE.Vector3();
  let shown = null;
  let asker = null;
  let level = 0;
  return {
    specks,
    layer: LAYER,
    // looks for the light in the way dir, R radians wide, and returns { seen, at }, what the eye has of it eased over a few frames
    look({ land, camera, dir, R, dt = 0 }) {
      const eye = camera.position;
      asker = camera;
      // only what the land leaves open, and only in view, is asked after
      const open = camera.getWorldDirection(ahead).dot(want.fromArray(dir)) > 0.4;
      specks.children.forEach((p, i) => ((p.visible = false), open || (asks[i].clear = false)));
      const now = skySeen(land, eye.toArray(), dir, R, (i) => {
        if (open && asks[i]) specks.children[i].visible = true;
        return asks[i]?.clear ?? true;
      });
      shown = shown === null || !dt ? now.seen : shown + (now.seen - shown) * (1 - Math.exp(-dt / 0.12));
      specks.children.forEach((p, i) => p.position.fromArray(spotAt(dir, R, i)).multiplyScalar(6500).add(eye));
      return { seen: shown, at: now.at };
    },
    // draws it over the frame: at the way it stands, k 0..1 how strong, tint its colour as drawn
    draw({ camera, at, k, tint, s = 0 }) {
      level = 0;
      ahead.set(...at).multiplyScalar(1000).add(camera.position).project(camera);
      if (k < 0.01 || ahead.z > 1 || Math.max(Math.abs(ahead.x), Math.abs(ahead.y)) > 1.6) return;
      level = k;
      uniforms.uAt.value.set(ahead.x, ahead.y);
      uniforms.uAspect.value = camera.aspect;
      uniforms.uGlare.value.setRGB(tint[0] * k, tint[1] * k, tint[2] * k);
      uniforms.uTime.value = s;
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(scene, flat);
      renderer.autoClear = auto;
    },
    compile: () => renderer.compileAsync(scene, flat),
    get level() {
      return level;
    },
    // how many specks are asked after now
    get asking() {
      return specks.children.filter((p) => p.visible).length;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      dot.dispose();
      blank.dispose();
      for (const a of asks) gl.deleteQuery(a.q);
    },
  };
}
