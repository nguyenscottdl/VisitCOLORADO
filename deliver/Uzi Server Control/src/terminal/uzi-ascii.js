// Uzi cluster view as ASCII: a small Three.js scene read back into toned characters

import { SERVERS } from '../../uzi/pods/logic.js';

const RAMP = ' .:-=+*#%@';
const RING = 5;
const ANGLES = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
const SHORT = { 'made-in-heaven': 'Heaven', epitaph: 'Epitaph', 'c-moon': 'C-Moon', 'holy-diver': 'Diver' };
const GREEN = 0x3dff7f;
const DIM = 0x1f7a45;
const GREY = 0x8d9893;
const RED = 0xff4a3a;
const GOLD = 0xffd27a;

// Joins neighbouring cells of one tone into segments
function merge(cells) {
  const segs = [];
  for (const [c, tone] of cells) {
    const last = segs.at(-1);
    if (last && last[1] === tone) last[0] += c;
    else segs.push([c, tone]);
  }
  return segs;
}

function toneOf(r, g, b, lum) {
  const hi = Math.max(r, g, b);
  if (r > 1.6 * g && r > 60) return 'red';
  if (r > 150 && g > 120 && b < 0.75 * g && r >= g) return 'gold';
  if (hi - Math.min(r, g, b) < 0.18 * hi && lum > 0.15) return 'grey';
  return lum < 0.45 ? 'dim' : lum < 0.8 ? 'green' : 'bright';
}

// RGBA pixels (bottom row first, as readPixels gives them) to h rows of w toned characters
export function toAscii(px, pw, ph, w, h) {
  const rows = [];
  for (let cy = 0; cy < h; cy++) {
    const y0 = Math.floor((cy * ph) / h);
    const y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * ph) / h));
    const cells = [];
    for (let cx = 0; cx < w; cx++) {
      const x0 = Math.floor((cx * pw) / w);
      const x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * pw) / w));
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = ((ph - 1 - y) * pw + x) * 4;
          r += px[i];
          g += px[i + 1];
          b += px[i + 2];
          n++;
        }
      }
      r /= n;
      g /= n;
      b /= n;
      const lum = Math.max(r, g, b) / 255;
      cells.push(lum < 0.06 ? [' ', 'dim'] : [RAMP[Math.min(RAMP.length - 1, 1 + Math.floor(lum * (RAMP.length - 1)))], toneOf(r, g, b, lum)]);
    }
    rows.push(merge(cells));
  }
  return rows;
}

// Writes text over row y from column x, keeping the row's width
export function stamp(rows, x, y, text, tone) {
  if (y < 0 || y >= rows.length) return;
  const cells = [];
  for (const [t, tn] of rows[y]) for (const c of t) cells.push([c, tn]);
  for (let i = 0; i < text.length; i++) if (x + i >= 0 && x + i < cells.length) cells[x + i] = [text[i], tone];
  rows[y] = merge(cells);
}

// The 3D view; null when this browser has no WebGL
export async function createAsciiView({ reduced = false, cellAspect = () => 0.5, three = () => import('three') } = {}) {
  let THREE;
  try {
    THREE = await three();
  } catch {
    return null;
  }
  const canvas = document.createElement('canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
  });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(4, 9, 6);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

  const ring = new THREE.Mesh(new THREE.RingGeometry(RING - 0.15, RING + 0.15, 64), new THREE.MeshBasicMaterial({ color: DIM, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
  const gate = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), new THREE.MeshLambertMaterial({ color: GREEN }));
  gate.position.y = 1.6;
  scene.add(gate);

  const towers = SERVERS.map((s, i) => {
    const group = new THREE.Group();
    group.position.set(Math.cos(ANGLES[i]) * RING, 0, Math.sin(ANGLES[i]) * RING);
    const floors = [0, 1, 2].map((f) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 1.6), new THREE.MeshLambertMaterial({ color: GREEN }));
      m.position.y = 0.45 + f * 0.95;
      group.add(m);
      return m;
    });
    const orbs = Array.from({ length: 8 }, () => {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshLambertMaterial({ color: GREEN }));
      o.visible = false;
      group.add(o);
      return o;
    });
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([gate.position.clone(), group.position.clone().setY(0.3)]),
      new THREE.LineBasicMaterial({ color: DIM }),
    );
    scene.add(group, line);
    return { id: s.id, name: s.name, group, floors, orbs, line };
  });

  const v = new THREE.Vector3();
  let buf = new Uint8Array(0);
  let angle = 0.6;
  let lastT = null;
  const height = (status) => (status === 'ready' ? 3 : status === 'starting' ? 2 : 1);

  return {
    // h rows of w toned characters, or null once the GPU context is lost
    render(model, selected, w, h, t) {
      if (lost || w < 1 || h < 1) return null;
      const pw = w * 2;
      const ph = h * 4;
      if (canvas.width !== pw || canvas.height !== ph) renderer.setSize(pw, ph, false);
      camera.aspect = (w / h) * cellAspect();
      camera.fov = camera.aspect < 1 ? 62 : 40;
      camera.updateProjectionMatrix();
      if (!reduced && lastT != null) angle += Math.min(0.1, Math.max(0, t - lastT) / 1000) * 0.18;
      lastT = t;
      const dist = camera.aspect < 1 ? 17 : 14;
      camera.position.set(Math.cos(angle) * dist, 8, Math.sin(angle) * dist);
      camera.lookAt(0, 1, 0);
      gate.rotation.y = reduced ? 0 : t / 1400;
      gate.material.color.setHex(model.online ? GREEN : RED);
      for (const tw of towers) {
        const s = model.servers.find((x) => x.id === tw.id);
        const status = s?.status ?? 'unknown';
        const up = height(status);
        const color = status === 'ready' || status === 'starting' ? GREEN : status === 'stopped' || status === 'unknown' ? GREY : RED;
        tw.floors.forEach((f, i) => {
          f.visible = i < up;
          f.material.color.setHex(i === up - 1 && tw.id === selected ? GOLD : color);
        });
        const n = Math.min(tw.orbs.length, s?.players ?? 0);
        tw.orbs.forEach((o, j) => {
          o.visible = j < n;
          const a = (j / Math.max(1, n)) * Math.PI * 2 + (reduced ? 0 : t / 1250);
          o.position.set(Math.cos(a) * 1.5, 0.75 + up * 0.95, Math.sin(a) * 1.5);
        });
        tw.line.material.color.setHex(status === 'ready' ? GREEN : DIM);
      }
      renderer.render(scene, camera);
      const gl = renderer.getContext();
      if (buf.length !== pw * ph * 4) buf = new Uint8Array(pw * ph * 4);
      gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      const rows = toAscii(buf, pw, ph, w, h);
      // server names over the towers
      for (const tw of towers) {
        const s = model.servers.find((x) => x.id === tw.id);
        v.set(tw.group.position.x, 0.45 + height(s?.status) * 0.95 + 1.2, tw.group.position.z).project(camera);
        if (v.z > 1) continue;
        const label = w < 60 ? SHORT[tw.id] : tw.name;
        const x = Math.round((v.x * 0.5 + 0.5) * w - label.length / 2);
        const y = Math.round((0.5 - v.y * 0.5) * h);
        const tone = tw.id === selected ? 'gold' : s?.status === 'down' || s?.status === 'kubelet' ? 'red' : 'bright';
        stamp(rows, Math.max(0, Math.min(w - label.length, x)), y, label, tone);
      }
      return rows;
    },
    dispose() {
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };
}
