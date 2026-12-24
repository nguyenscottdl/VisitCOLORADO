// scratch: finds slow frames; deleted after use
import * as THREE from 'three';
import { growTown } from '/src/world/_town.js';
import { loadLand } from '/src/world/land.js';
import { WEATHERS } from '/src/world/weather.js';
export async function make(w = 1024, h = 768) {
  const land = await loadLand('/Assets/World/land/');
  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  const town = await growTown(THREE, renderer, { land, kit: true }, () => new Promise((go) => setTimeout(go, 0)));
  town.setSize(w, h);
  const t0 = performance.now();
  await town.ready;
  return { land, renderer, town, took: performance.now() - t0 };
}
export async function spin(t, spots, { turns = 2, step = 3, time = 0.42, move = 0 } = {}) {
  const gl = t.renderer.getContext();
  const px = new Uint8Array(4);
  const weather = { ...WEATHERS[0], gust: 0.5, dir: 0, snow: 0.15, wind: 4 };
  const rows = [];
  let clock = (t.clock ??= 1000);
  for (const [name, x, z] of spots) {
    for (let k = 0; k < turns; k++) {
      const all = [];
      for (let a = 0; a < 360; a += step) {
        const q = [x + move * Math.sin(a / 57.3), 0, z + move * Math.cos(a / 57.3)];
        q[1] = t.land.height(q[0], q[2]) + 1.1;
        const p0 = t.renderer.info.programs.length;
        const g0 = t.renderer.info.memory.geometries;
        const t0 = performance.now();
        t.town.render({ pos: q, yaw: (a / 57.3), pitch: 0, t: (clock += 16.7), weather, time, em: { aurora: 0, surge: 0, flash: 0, phase: 0 } });
        const t1 = performance.now();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const t2 = performance.now();
        all.push({ a, cpu: t1 - t0, ms: t2 - t0, tris: t.renderer.info.render.triangles, p: t.renderer.info.programs.length - p0, g: t.renderer.info.memory.geometries - g0 });
      }
      const mid = ((Math.atan2(x, z) * 57.3) + 360) % 360;
      const s = all.map((q) => q.ms).sort((a, b) => a - b);
      const bad = all.filter((q) => q.ms > 22).map((q) => `${q.a}:${q.ms.toFixed(0)}(cpu ${q.cpu.toFixed(0)}${q.p ? ` prog+${q.p}` : ''}${q.g ? ` geo+${q.g}` : ''})`);
      rows.push(`${name} turn ${k} centre at ${mid.toFixed(0)}: p50 ${s[s.length >> 1].toFixed(1)} p95 ${s[Math.floor(s.length * 0.95)].toFixed(1)} max ${s.at(-1).toFixed(0)} | ${bad.slice(0, 14).join(' ')}`);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  t.clock = clock;
  return rows.join('\n');
}
export async function parts(t, spots, { step = 3, time = 0.42 } = {}) {
  const weather = { ...WEATHERS[0], gust: 0.5, dir: 0, snow: 0.15, wind: 4 };
  const gl = t.renderer.getContext();
  const px = new Uint8Array(4);
  const rows = [];
  let clock = (t.clock ??= 1000);
  for (const [name, x, z] of spots) {
    const sum = {};
    let [n, most] = [0, {}];
    for (let a = 0; a < 720; a += step) {
      window.__p = Object.assign(window.__p, Object.fromEntries(Object.keys(window.__p).map((k) => [k, 0])));
      const t0 = performance.now();
      t.town.render({ pos: [x, t.land.height(x, z) + 1.1, z], yaw: a / 57.3, pitch: 0, t: (clock += 16.7), weather, time, em: { aurora: 0, surge: 0, flash: 0, phase: 0 } });
      window.__p.all = performance.now() - t0;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      window.__p.total = performance.now() - t0;
      if (a < 360) continue;
      n++;
      for (const k in window.__p) (sum[k] = (sum[k] ?? 0) + window.__p[k]), (most[k] = Math.max(most[k] ?? 0, window.__p[k]));
    }
    rows.push(`${name}: ${Object.keys(sum).map((k) => `${k} ${(sum[k] / n).toFixed(2)}/${most[k].toFixed(1)}`).join(', ')}`);
    await new Promise((r) => setTimeout(r, 0));
  }
  t.clock = clock;
  return rows.join('\n');
}
// walks a line of places looking at the middle, and lists each frame over limit ms with what was new in it
export async function trek(t, path, { pace = 0.6, time = 0.42, limit = 26, look = null, hand = null } = {}) {
  const weather = { ...WEATHERS[0], gust: 0.5, dir: 0, snow: 0.15, wind: 4 };
  const gl = t.renderer.getContext();
  const px = new Uint8Array(4);
  let clock = (t.clock ??= 1000);
  const [all, bad] = [[], []];
  for (let k = 1; k < path.length; k++) {
    const [[x0, z0], [x1, z1]] = [path[k - 1], path[k]];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / pace));
    for (let i = 0; i < n; i++) {
      const [x, z] = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n];
      const yaw = look === null ? Math.atan2(x, z) + 0.5 * Math.sin(i / 40) : look;
      for (const q in window.__p) window.__p[q] = 0;
      const was = new Set(t.renderer.info.programs);
      const g0 = t.renderer.info.memory.geometries;
      const x0t = t.renderer.info.memory.textures;
      const t0 = performance.now();
      t.town.render({ pos: [x, t.land.height(x, z) + 1.1, z], yaw, pitch: 0, t: (clock += 16.7), weather, time, hand, em: { aurora: 0, surge: 0, flash: 0, phase: 0 } });
      const cpu = performance.now() - t0;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const ms = performance.now() - t0;
      all.push(ms);
      if (ms > limit) bad.push(`${x.toFixed(0)},${z.toFixed(0)} ${ms.toFixed(0)} (cpu ${cpu.toFixed(0)}; ${Object.entries(window.__p).filter(([, v]) => v > 3).map(([q, v]) => `${q} ${v.toFixed(0)}`).join(' ')}) geo${t.renderer.info.memory.geometries - g0} tex${t.renderer.info.memory.textures - x0t} ${t.renderer.info.programs.filter((p) => !was.has(p)).map((p) => p.type).join()}`);
      if (i % 30 === 0) await new Promise((r) => setTimeout(r, 0));
    }
  }
  t.clock = clock;
  const s = [...all].sort((a, b) => a - b);
  return `${all.length} frames p50 ${s[s.length >> 1].toFixed(1)} p95 ${s[Math.floor(s.length * 0.95)].toFixed(1)} p99 ${s[Math.floor(s.length * 0.99)].toFixed(1)} max ${s.at(-1).toFixed(0)}; over ${limit}: ${bad.length}\n${bad.slice(0, 40).join('\n')}`;
}
export function start(job) {
  window.__done = 0;
  window.__out = 'working';
  (async () => { try { window.__t ??= await make(); window.__out = await job(window.__t); } catch (e) { window.__out = String(e.stack); } window.__done = 1; })();
}
export const wait = async () => { for (let i = 0; i < 41 && !window.__done; i++) await new Promise((r) => setTimeout(r, 1000)); return window.__out; };
// what each part of the scene costs in one view: median ms with it, and without each piece
export async function cost(t, { x, z, yaw, time = 0.42, n = 14 }) {
  const weather = { ...WEATHERS[0], gust: 0.5, dir: 0, snow: 0.15, wind: 4 };
  const gl = t.renderer.getContext();
  const px = new Uint8Array(4);
  const info = t.renderer.info;
  info.autoReset = false;
  let clock = (t.clock ??= 1000);
  const run = (hide = null) => {
    const [ms, cpu] = [[], []];
    let c = [0, 0];
    for (let i = 0; i < n; i++) {
      info.reset();
      const t0 = performance.now();
      const w = hide?.();
      t.town.render({ pos: [x, t.land.height(x, z) + 1.1, z], yaw: yaw / 57.3 + 0.0001 * i, pitch: 0, t: (clock += 16.7), weather, time, em: { aurora: 0, surge: 0, flash: 0, phase: 0 } });
      cpu.push(performance.now() - t0);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      ms.push(performance.now() - t0);
      c = [info.render.calls, info.render.triangles];
    }
    ms.sort((a, b) => a - b), cpu.sort((a, b) => a - b);
    return { ms: ms[n >> 1], cpu: cpu[n >> 1], calls: c[0], tris: c[1] };
  };
  run();
  const all = run();
  const say = (q) => `${q.ms.toFixed(1)} ms (cpu ${q.cpu.toFixed(1)}) calls ${q.calls} tris ${(q.tris / 1000).toFixed(0)}k`;
  const rows = [`all: ${say(all)}`];
  const scene = window.__scene;
  const parts = scene.children.map((o, i) => [o, `${i} ${o.name || o.type} ${o.children.length ? `[${o.children.length}]` : (o.material?.type ?? '')}`]);
  for (const [o, name] of parts) {
    if (o.isLight || !o.visible) continue;
    const mask = [];
    o.traverse((m) => mask.push([m, m.layers.mask]));
    for (const [m] of mask) m.layers.mask = 0;
    const q = run();
    for (const [m, v] of mask) m.layers.mask = v;
    const [dm, dc, dt] = [all.ms - q.ms, all.calls - q.calls, all.tris - q.tris];
    if (dm > 0.35 || dc > 6 || dt > 20000) rows.push(`- ${name}: ${dm.toFixed(1)} ms (cpu ${(all.cpu - q.cpu).toFixed(1)}) calls ${dc} tris ${(dt / 1000).toFixed(0)}k`);
    await new Promise((r) => setTimeout(r, 0));
  }
  t.clock = clock;
  info.autoReset = true;
  return rows.join('\n');
}
export async function overhead(t, { x, z, yaw }) {
  const gl = t.renderer.getContext();
  const px = new Uint8Array(4);
  const scene = window.__scene, cam = window.__cam;
  const med = (f, n = 25) => { const a = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); f(i); a.push(performance.now() - t0); } return a.sort((p, q) => p - q)[n >> 1].toFixed(2); };
  let [objs, auto, lights] = [0, 0, []];
  scene.traverse((o) => (objs++, o.matrixAutoUpdate && auto++, o.isLight && lights.push(o.type)));
  const rows = [`objects ${objs}, auto ${auto}, lights ${lights.join()}`];
  rows.push('updateMatrixWorld ' + med(() => scene.updateMatrixWorld()));
  const draw = () => (t.renderer.render(scene, cam), gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px));
  rows.push('draw cpu ' + med(() => t.renderer.render(scene, cam)));
  draw();
  rows.push('draw all ' + med(draw));
  t.renderer.shadowMap.needsUpdate = true;
  rows.push('draw with shadows ' + med(() => ((t.renderer.shadowMap.needsUpdate = true), draw()), 9));
  const s = t.renderer.getSize({ set(a, b) { this.x = a; this.y = b; return this; } });
  t.renderer.setSize(512, 384, false);
  draw();
  rows.push('draw all, quarter of the pixels ' + med(draw));
  t.renderer.setSize(1920, 1080, false);
  draw();
  rows.push('draw all, 1920x1080 ' + med(draw));
  t.renderer.setSize(1024, 768, false);
  draw();
  const kids = scene.children.map((o, i) => { let [n, seen] = [0, 0]; o.traverse((m) => m.isMesh && (n++)); return n > 20 ? `${i}:${n}` : ''; }).filter(Boolean);
  rows.push('meshes ' + kids.join(' '));
  return rows.join('\n');
}
// who is drawn from a spot: each piece of the scene by its triangles and draw calls
export function who(t, x, z, yaw, most = 14) {
  t.town.render({ pos: [x, t.land.height(x, z) + 1.1, z], yaw: yaw / 57.2958, pitch: -0.04, t: (t.clock = (t.clock ?? 1000) + 16.7), weather: { ...WEATHERS[0], gust: 0.5, dir: 0, snow: 0.15, wind: 4 }, time: 0.42 });
  const scene = window.__scene, cam = window.__cam;
  const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const by = {};
  let [n0, t0] = [0, 0];
  const top = (o) => { while (o.parent && o.parent !== scene) o = o.parent; return scene.children.indexOf(o); };
  scene.traverseVisible((o) => {
    if (!o.geometry || !o.layers.test(cam.layers) || (o.frustumCulled && !fr.intersectsObject(o))) return;
    const g = o.geometry;
    const n = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
    const c = (o.isPoints || o.isLine ? 0 : Math.min(n, g.drawRange.count) / 3) * (o.isInstancedMesh ? (o.userData.seen ?? o.count) : g.isInstancedBufferGeometry ? g.instanceCount : 1);
    if (!c && !o.isPoints) return;
    const p = o.parent ? new THREE.Vector3().setFromMatrixPosition(scene.children[top(o)].matrixWorld) : null;
    const b = (by[top(o)] ??= { n: 0, tris: 0, at: `${p.x.toFixed(0)},${p.z.toFixed(0)} ${Math.hypot(p.x - x, p.z - z).toFixed(0)}m`, names: {} });
    b.n++, (b.tris += c), n0++, (t0 += c);
    const nm = `${(o.material?.customProgramCacheKey?.() ?? '').split(':').pop().slice(0, 18)}/${o.name || o.material?.name || o.material?.type}`;
    const q = (b.names[nm] ??= [0, 0]);
    q[0]++, (q[1] += c / 1000);
  });
  return `${x},${z} at ${yaw}: ${n0} calls ${(t0 / 1000).toFixed(0)}k\n` + Object.entries(by).sort((a, b) => b[1].tris - a[1].tris + 300 * (b[1].n - a[1].n)).slice(0, most).map(([k, b]) => `  ${k} @${b.at} n${b.n} ${(b.tris / 1000).toFixed(0)}k ${Object.entries(b.names).sort((p, q) => q[1][1] - p[1][1]).slice(0, 4).map(([n, v]) => `${n}=${v[0]}/${v[1].toFixed(0)}k`).join(' ')}`).join('\n');
}
// how much of the picture the monolith and its towers fill from a spot, and whether they are drawn
export function mono(t, x, z, weather = WEATHERS[0], time = 0.42, turn = 0) {
  if (!window.__scene) t.town.render({ pos: [0, 3, 0], yaw: 0, pitch: 0, t: 0, still: true, weather: WEATHERS[0], time: 0.42 });
  const scene = window.__scene;
  const [S, T] = scene.children.filter((o) => o.isGroup && Math.hypot(o.position.x + 178.8, o.position.z + 723.6) < 2);
  const c = t.renderer.domElement;
  const gl = t.renderer.getContext();
  const yaw = Math.atan2(-(-179 - x), -(-724 - z)) + turn;
  const far = Math.hypot(-179 - x, -724 - z);
  const shot = () => {
    t.town.render({ pos: [x, t.land.height(x, z) + 1.7, z], yaw, pitch: Math.min(0.5, Math.atan2(60, far)), t: 1000, still: true, weather: { ...WEATHERS[0], ...weather }, time });
    const b = new Uint8Array(c.width * c.height * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, b);
    return b;
  };
  const out = [];
  for (const G of [S, T]) {
    shot();
    const a = shot();
    G.traverse((o) => o.layers.set(5));
    const b = shot();
    G.traverse((o) => o.layers.set(0));
    let [n, most] = [0, 0];
    for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > 2) n++; most = Math.max(most, d); }
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(window.__cam.projectionMatrix, window.__cam.matrixWorldInverse));
    let [calls, tris] = [0, 0];
    G.traverseVisible((o) => { if (o.isMesh && fr.intersectsObject(o)) calls++, (tris += Math.min(o.geometry.index?.count ?? 0, o.geometry.drawRange.count) / 3000); });
    out.push(`${G === S ? 'spire' : 'towers'} ${n}px max${most} ${calls}c ${tris.toFixed(0)}k`);
  }
  return `${x},${z} ${far.toFixed(0)}m turn${turn}: ${out.join(' | ')}`;
}
export { WEATHERS };
// draw calls from a spot by kind of thing: 'terrain', 'scatter/<material>', or a place's name
export function calls(t, x, z, yaw) {
  who(t, x, z, yaw);
  const scene = window.__scene, cam = window.__cam;
  const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const by = {};
  scene.children.forEach((c, i) => {
    let [n, k] = [0, 0];
    c.traverseVisible((o) => { if (o.geometry && o.layers.test(cam.layers) && (!o.frustumCulled || fr.intersectsObject(o))) n++, (k += (o.geometry.index?.count ?? 0) / 3000 * (o.isInstancedMesh ? o.count : 1)); });
    if (n) by[i] = `${n}@${c.position.x.toFixed(0)},${c.position.z.toFixed(0)}/${Math.hypot(c.position.x - x, c.position.z - z).toFixed(0)}m/${k.toFixed(1)}k`;
  });
  return `${x},${z},${yaw} ` + Object.entries(by).map(([i, v]) => `${i}:${v}`).join(' ');
}
