// scratch: pictures and timings; deleted after use
import * as THREE from 'three';
import { createTown } from '/src/world/town.js';
import { loadLand } from '/src/world/land.js';
import { WEATHERS } from '/src/world/weather.js';
import * as sites from '/src/world/sites.js';
import * as drifts from '/src/world/drifts.js';
import * as cave from '/src/world/cave.js';
import * as cathedral from '/src/world/cathedral.js';
import * as making from '/src/world/make.js';
export const q = { ...sites, ...drifts, ...cave };
export { making, THREE };
const { SITES, SHAFTS, siteToWorld } = sites;
const deg = (d) => (d * Math.PI) / 180;
export const land = async () => (window.__land ??= await loadLand('/Assets/World/land/'));
export async function townOn(w, h, keep = false, antialias = false) {
  const l = await land();
  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias, preserveDrawingBuffer: keep });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  const town = createTown(THREE, renderer, { land: l, kit: true });
  await town.ready;
  town.setSize(w, h);
  return { land: l, canvas, renderer, town, done: () => (town.dispose(), renderer.dispose(), renderer.forceContextLoss(), canvas.remove()) };
}
const say = (e) => (window.__out = String(e?.stack ?? e));
export async function sheet(views, { w = 640, h = 480, cols = 2, weather = null } = {}) {
  window.__out = 'working';
  try {
    const t = await townOn(w, h, true, true);
    const W = weather ?? { ...WEATHERS[0], snow: 0.15, wind: 2, gust: 0.3, dir: 0 };
    const out = document.createElement('canvas');
    out.width = w * cols;
    out.height = h * Math.ceil(views.length / cols);
    const g = out.getContext('2d');
    views.forEach((v, i) => {
      const pos = v.pos ?? [v.at[0], t.land.height(v.at[0], v.at[1]) + (v.up ?? 1.2), v.at[1]];
      v.before?.(t, pos);
      if (v.cage) t.town.cage(...v.cage);
      for (let f = 0; f < (v.frames ?? 4); f++) {
        const o = { pos, yaw: deg((v.yaw ?? 0) + (v.turn ?? 0) * (f - (v.frames ?? 4) + 1)), pitch: deg(v.pitch ?? 0), t: (v.t ?? 60000) + f * 16.7, still: v.still ?? false, hand: v.hand, ascii: v.ascii, zoom: v.zoom ?? 0 };
        if (v.deep) t.town.below({ ...o, lift: v.lift ?? 'tarn', depth: v.depth ?? null, time: v.time ?? 0.5, weather: { ...W, ...v.weather } });
        else t.town.render({ ...o, weather: { ...W, ...v.weather }, time: v.time ?? 0.42, em: v.em, inside: v.inside });
        if (f === 0) v.after?.(t, pos);
      }
      g.drawImage(t.canvas, (i % cols) * w, Math.floor(i / cols) * h);
      if (v.name) (g.fillStyle = '#ff0', (g.font = '16px monospace'), g.fillText(v.name, (i % cols) * w + 8, Math.floor(i / cols) * h + 20));
    });
    t.done();
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    await fetch('http://localhost:5199/save/preview.png', { method: 'POST', body: await blob.arrayBuffer() });
    say('saved');
  } catch (e) { say(e); }
}
export async function speed(views, { w = 1024, h = 768, frames = 60 } = {}) {
  window.__out = 'working';
  try {
    const t = await townOn(w, h);
    const gl = t.renderer.getContext();
    const px = new Uint8Array(4);
    const weather = { ...WEATHERS[0], gust: 0.5, dir: 0, snow: 0.15, wind: 4 };
    const out = [];
    for (const [name, v] of Object.entries(views)) {
      const times = [];
      let [tris, calls] = [0, 0];
      for (let f = 0; f < frames + 12; f++) {
        const pos = v.pos ?? [v.at[0], t.land.height(v.at[0], v.at[1]) + (v.up ?? 1.1), v.at[1]];
        const t0 = performance.now();
        const o = { pos, yaw: deg((v.yaw ?? 0) + (f - frames / 2) * 0.4), pitch: deg(v.pitch ?? 0), t: 1000 + f * 16.7, hand: v.hand };
        v.deep ? t.town.below({ ...o, lift: v.lift ?? 'tarn', time: 0.5, weather }) : t.town.render({ ...o, weather, time: v.time ?? 0.42 });
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (f >= 12) times.push(performance.now() - t0);
        tris = Math.max(tris, t.renderer.info.render.triangles);
        calls = Math.max(calls, t.renderer.info.render.calls);
      }
      times.sort((a, b) => a - b);
      out.push(`${name}: p50 ${times[times.length >> 1].toFixed(1)} p95 ${times[Math.floor(times.length * 0.95)].toFixed(1)} tris ${tris} calls ${calls}`);
    }
    t.done();
    say(out.join('\n'));
  } catch (e) { say(e); }
}
// in a site's own metres; the cave's; the cathedral's; the monolith's; a lift's cage depth down in its house
export const at = (id, x, z, yaw = 0, pitch = 0, more = {}) => { const s = SITES.find((k) => k.id === id); return { at: siteToWorld(s, x, z), yaw: s.yaw * 57.2958 + yaw, pitch, inside: true, ...more }; };
export const cv = (x, z, yaw = 0, pitch = 0, more = {}) => ({ pos: [x, cave.caveLand().height(x, z) + 1.1 + (more.up ?? 0), z], yaw: 180 + yaw, pitch, deep: true, ...more });
export const ch = (x, z, yaw = 0, pitch = 0, more = {}) => ({ pos: [x, cathedral.CHURCH.y + 0.12 + 1.1 + (more.up ?? 0), 78 + z], yaw: 180 + yaw, pitch, deep: true, ...more });
export const mine = (t, s, yaw = 0, pitch = 0, more = {}) => { const T = drifts.TUNNELS.find((k) => k.id === t); const p = drifts.at(T, s); return { pos: [p.x, cave.wayFloor({ t: T, s }) + 1.1, p.z], yaw: p.yaw * 57.2958 + yaw, pitch, deep: true, lift: t, ...more }; };
export const cage = (id, depth, yaw = 0, pitch = 0, more = {}) => { const S = SHAFTS.find((k) => k.site === id); const s = SITES.find((k) => k.id === id); const [x, z] = siteToWorld(s, S.x, S.z); const l = window.__land; return { pos: [x, l.height(s.x, s.z) + S.floor - depth + 1.1, z], yaw: s.yaw * 57.2958 + yaw, pitch, cage: [depth, [0, 0], id], inside: true, ...more }; };
export const sp = (x, z, yaw = 0, pitch = 0, more = {}) => { const s = q.SPIRE; return { at: siteToWorld(s, x, z), yaw: s.yaw * 57.2958 + yaw, pitch, ...more }; };
export const lamp = { item: 'lamp', up: 1, on: true, oil: 1, level: 1, filling: 0, since: 9, speed: 0, light: { colour: 'oil', power: 8, reach: 17, level: 1 } };
