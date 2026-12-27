// What an eye meets in a built thing: the surfaces it sees from behind, which a closed thing never shows

import { BOTH } from '../../src/world/stuff.js';

const VERT = 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `precision highp float; varying vec3 vAt; uniform float uKind; uniform vec3 uFrom;
void main() { float d = min(distance(vAt, uFrom) / 90.0, 0.9999) * 255.0; gl_FragColor = vec4(uKind / 255.0, floor(d) / 255.0, fract(d), 1.0); }`;
// kinds that are only ever seen from their front, whatever is behind them
const front = (kind) => kind.startsWith('glow:');

// an eye w × h pixels; show(parts) puts a thing before it, back(pos, aim) gives what it sees from behind: { share, spots: [{ kind, at, n }] }
export function createEye(THREE, { w = 256, h = 192, fov = 74 } = {}) {
  const gl = new THREE.WebGLRenderer({ antialias: false });
  const target = new THREE.WebGLRenderTarget(w, h, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0);
  const cam = new THREE.PerspectiveCamera(fov, w / h, 0.05, 400);
  const from = { value: new THREE.Vector3() };
  const px = new Uint8Array(w * h * 4);
  let kinds = [];
  const clear = () => { for (const m of [...scene.children]) (scene.remove(m), m.geometry.dispose(), m.material.dispose()); };
  return {
    show(parts) {
      clear();
      kinds = [...new Set(parts.map((p) => p.kind))];
      const box = new THREE.Box3();
      for (const p of parts) {
        if (BOTH.has(p.kind) || p.kind === 'glow:ink' || p.kind === 'glow:brush') continue;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
        g.setIndex(new THREE.BufferAttribute(p.index, 1));
        // of two leaves laid back to back only the one that faces the eye counts
        for (const side of front(p.kind) ? [THREE.FrontSide] : [THREE.FrontSide, THREE.BackSide]) {
          const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side, polygonOffset: side === THREE.BackSide, polygonOffsetFactor: 1, polygonOffsetUnits: 8, uniforms: { uKind: { value: side === THREE.BackSide ? kinds.indexOf(p.kind) + 1 : 0 }, uFrom: from } }));
          m.frustumCulled = false;
          scene.add(m);
          box.expandByObject(m);
        }
      }
      return box;
    },
    back(pos, aim) {
      cam.position.set(...pos);
      cam.lookAt(...aim);
      cam.updateMatrixWorld(true);
      from.value.copy(cam.position);
      gl.setRenderTarget(target);
      gl.render(scene, cam);
      gl.readRenderTargetPixels(target, 0, 0, w, h, px);
      const spots = new Map();
      let [n, close] = [0, 0];
      const v = new THREE.Vector3();
      for (let i = 0; i < w * h; i++) {
        if (!px[i * 4]) continue;
        n++;
        const d = ((px[i * 4 + 1] + px[i * 4 + 2] / 255) / 255) * 90;
        if (d < 0.35) close++;
        v.set((((i % w) + 0.5) / w) * 2 - 1, ((Math.floor(i / w) + 0.5) / h) * 2 - 1, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(d).add(cam.position);
        const key = `${px[i * 4]}|${Math.round(v.x)}|${Math.round(v.y)}|${Math.round(v.z)}`;
        const s = spots.get(key);
        if (s) s.n++;
        else spots.set(key, { kind: kinds[px[i * 4] - 1], at: [v.x, v.y, v.z].map((c) => Number(c.toFixed(2))), n: 1 });
      }
      return { share: n / (w * h), close: close / (w * h), spots: [...spots.values()] };
    },
    dispose() {
      clear();
      target.dispose();
      gl.dispose();
      gl.forceContextLoss();
    },
  };
}

// walks round and through a thing and gathers what it shows of its insides, worst first: { kind, at, n of the eye's pixels, from }
export function insides(eye, parts, { high = [1.2], step = 4, out = 4, least = 60, free = () => true, only = null } = {}) {
  const box = eye.show(parts);
  const worst = new Map();
  const keep = (pos, seen) => {
    // an eye inside something solid sees little else, whichever way it turns
    if (seen.filter((q) => q.share > 0.12).length > 2 || seen.some((q) => q.close > 0.03 || q.share > 0.6)) return;
    for (const s of seen.flatMap((q) => q.spots)) if (s.n >= least && Math.hypot(...s.at.map((c, i) => c - pos[i])) > 0.7) {
      const key = `${s.kind}|${s.at.map((c) => Math.round(c / 1.5)).join()}`;
      if (!worst.has(key) || worst.get(key).n < s.n) worst.set(key, { ...s, from: pos.map((c) => Number(c.toFixed(1))) });
    }
  };
  const [a, b] = only ?? [[box.min.x - out, box.min.z - out], [box.max.x + out, box.max.z + out]];
  const [nx, nz] = [0, 1].map((i) => Math.max(1, Math.round((b[i] - a[i]) / step)));
  for (const y of high) for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const pos = [a[0] + ((b[0] - a[0]) * i) / nx, y, a[1] + ((b[1] - a[1]) * j) / nz];
    if (!free(pos)) continue;
    keep(pos, [0, 1, 2, 3, 4].map((k) => eye.back(pos, [pos[0] + Math.cos(k * 1.257 + i), pos[1] + 0.12, pos[2] + Math.sin(k * 1.257 + i)])));
  }
  return [...worst.values()].sort((p, q) => q.n - p.n);
}
