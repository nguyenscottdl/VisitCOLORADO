// The survey map on the ground: a hand-drawn sheet of the valley with its roads, lake and places, and an arrow where you stand
import { SITES, SPIRE } from '../world/sites.js';

// the sheet's edges in world metres
const AREA = { x0: -640, x1: 640, z0: -790, z1: 410 };
const [WIDE, HIGH] = [AREA.x1 - AREA.x0, AREA.z1 - AREA.z0];
const SCALE = 0.95;
const STEP = 8;
const PAPER = [206, 212, 200];
const INK = '#22302f';
// a name's side of its mark: right unless it would run into something
const SIDE = { tarn: 'left', row: 'left', lab: 'left', stacks: 'left' };
const NAME = (s) => s.name.replace(/^the /, '').replace(/^./, (c) => c.toUpperCase());

// the place whose ground (x, z) is on, or null; the monolith's clearing belongs to the Stacks
export const placeAt = (x, z) => SITES.find((s) => Math.hypot(x - s.x, z - s.z) < s.r + 4 || (s.id === 'stacks' && Math.hypot(x - SPIRE.x, z - SPIRE.z) < SPIRE.r)) ?? null;

// small ink drawings, about 26 px across, standing on (0, 0)
const MARKS = {
  gate: (g) => (g.rect(-12, -11, 24, 11), g.moveTo(-6, 0), g.lineTo(-6, -7), g.lineTo(6, -7), g.lineTo(6, 0), g.moveTo(-15, -9), g.quadraticCurveTo(0, -24, 15, -9)),
  lab: (g) => (g.rect(-12, -8, 24, 8), g.moveTo(-14, -8), g.lineTo(14, -8), g.moveTo(-4, 0), g.lineTo(-4, -4), g.lineTo(4, -4), g.lineTo(4, 0), g.moveTo(8, -8), g.lineTo(8, -17), g.moveTo(5, -14), g.lineTo(11, -14)),
  chapel: (g) => (g.moveTo(-9, 0), g.lineTo(-9, -9), g.lineTo(-1, -14), g.lineTo(7, -9), g.lineTo(7, 0), g.closePath(), g.moveTo(-12, 0), g.lineTo(-12, -14), g.lineTo(-9, -24), g.lineTo(-6, -14), g.lineTo(-6, -11)),
  camp: (g) => (g.moveTo(-14, 0), g.lineTo(-14, -6), g.lineTo(-8, -12), g.lineTo(-2, -6), g.lineTo(-2, 0), g.closePath(), g.moveTo(2, 0), g.lineTo(2, -5), g.lineTo(8, -10), g.lineTo(14, -5), g.lineTo(14, 0), g.closePath()),
  crash: (g) => (g.ellipse(0, -2, 14, 5, 0, 0, 7), g.moveTo(-3, -3), g.lineTo(4, -17), g.lineTo(9, -15), g.lineTo(3, -2)),
  tarn: (g) => (g.moveTo(-11, 0), g.lineTo(-11, -8), g.lineTo(0, -18), g.lineTo(11, -8), g.lineTo(11, 0), g.closePath(), g.moveTo(-14, -6), g.lineTo(14, -6)),
  row: (g) => { for (const x of [-12, 0, 12]) (g.moveTo(x - 5, 0), g.lineTo(x - 5, -5), g.lineTo(x, -10), g.lineTo(x + 5, -5), g.lineTo(x + 5, 0)); g.moveTo(-17, -13); g.quadraticCurveTo(0, -8, 17, -13); },
  stacks: (g) => { for (const [x, h, w] of [[-12, 17, 6], [-3, 30, 7], [7, 21, 6], [14, 12, 5]]) (g.moveTo(x - w / 2, 0), g.lineTo(x - w / 2, -h), g.lineTo(x, -h + 4), g.lineTo(x + w / 2, -h - 3), g.lineTo(x + w / 2, 0)); },
};

// draws the sheet for a land onto canvas c
function draw(c, land) {
  const g = c.getContext('2d', { willReadFrequently: true });
  const [W, H] = [c.width, c.height];
  let seed = 9;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const X = (x) => (x - AREA.x0) * SCALE;
  const Y = (z) => (z - AREA.z0) * SCALE;
  // washes: light from the upper left over the relief, teal for the ice, a darker wash on cliffs
  const q = 4;
  const [w, h] = [Math.ceil(WIDE / q), Math.ceil(HIGH / q)];
  const wash = c.ownerDocument.createElement('canvas');
  wash.width = w;
  wash.height = h;
  const wg = wash.getContext('2d');
  const img = wg.createImageData(w, h);
  const hs = new Float32Array((w + 1) * (h + 1));
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) hs[j * (w + 1) + i] = land.height(AREA.x0 + i * q, AREA.z0 + j * q);
  const lake = land.lake;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const a = hs[j * (w + 1) + i];
      const dx = (hs[j * (w + 1) + i + 1] - a) / q;
      const dz = (hs[(j + 1) * (w + 1) + i] - a) / q;
      const steep = Math.hypot(dx, dz);
      const lit = (dx * 0.7 + dz * 0.7) / Math.sqrt(1 + steep * steep);
      let k = 1 - 0.3 * Math.max(0, lit) + 0.07 * Math.max(0, -lit) - 0.16 * Math.min(1, Math.max(0, steep - 0.75) / 0.6) + 0.03 * (r() - 0.5);
      const [x, z] = [AREA.x0 + i * q, AREA.z0 + j * q];
      let col = PAPER;
      if (lake && Math.hypot(x - lake.x, z - lake.z) < lake.r) (col = [138, 186, 190]), (k = 0.97 + 0.05 * r());
      const o = (j * w + i) * 4;
      for (let n = 0; n < 3; n++) img.data[o + n] = Math.min(255, col[n] * k);
      img.data[o + 3] = 255;
    }
  wg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(wash, 0, 0, w * q * SCALE, h * q * SCALE);
  // contour lines every 10 m, every fifth heavier
  const [m, n] = [Math.floor(WIDE / STEP), Math.floor(HIGH / STEP)];
  const at = (i, j) => hs[Math.min(h, j * 2) * (w + 1) + Math.min(w, i * 2)];
  const thin = new Path2D();
  const bold = new Path2D();
  for (let j = 0; j < n; j++)
    for (let i = 0; i < m; i++) {
      const v = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const [lo, hi] = [Math.min(...v), Math.max(...v)];
      const wide = hi - lo > 14;
      for (let l = Math.ceil(lo / 10) * 10; l < hi; l += 10) {
        // steep ground keeps only its heavy lines
        if (wide && l % 50) continue;
        const P = [];
        const corner = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        for (let k = 0; k < 4; k++) {
          const [a, b] = [v[k], v[(k + 1) % 4]];
          if (a < l === b < l) continue;
          const t = (l - a) / (b - a);
          const [p, s] = [corner[k], corner[(k + 1) % 4]];
          P.push([(p[0] + (s[0] - p[0]) * t) * STEP * SCALE, (p[1] + (s[1] - p[1]) * t) * STEP * SCALE]);
        }
        const path = l % 50 ? thin : bold;
        for (let k = 0; k + 1 < P.length; k += 2) (path.moveTo(...P[k]), path.lineTo(...P[k + 1]));
      }
    }
  g.strokeStyle = 'rgba(66, 84, 80, 0.38)';
  g.lineWidth = 0.7;
  g.stroke(thin);
  g.strokeStyle = 'rgba(52, 70, 68, 0.6)';
  g.lineWidth = 1.1;
  g.stroke(bold);
  // little firs where the woods are thick
  g.strokeStyle = 'rgba(38, 62, 56, 0.8)';
  g.lineWidth = 1;
  g.beginPath();
  for (let z = AREA.z0 + 14; z < AREA.z1 - 8; z += 21)
    for (let x = AREA.x0 + 14; x < AREA.x1 - 8; x += 19) {
      const [px, pz] = [x + 12 * (r() - 0.5), z + 12 * (r() - 0.5)];
      if (land.mask(px, pz)[2] < 0.34) continue;
      const [a, b, s] = [X(px), Y(pz), 3 + 1.6 * r()];
      g.moveTo(a - s * 0.7, b);
      g.lineTo(a, b - s * 2);
      g.lineTo(a + s * 0.7, b);
      g.moveTo(a, b);
      g.lineTo(a, b + 1.8);
    }
  g.stroke();
  // the shore, and cracks on the ice
  if (lake) {
    g.strokeStyle = '#2d6670';
    g.lineWidth = 1.8;
    g.beginPath();
    for (let a = 0; a <= 72; a++) {
      const t = (a / 72) * Math.PI * 2;
      const d = lake.r + 1.4 * Math.sin(t * 7) + Math.sin(t * 13 + 1);
      g[a ? 'lineTo' : 'moveTo'](X(lake.x + d * Math.cos(t)), Y(lake.z + d * Math.sin(t)));
    }
    g.stroke();
    g.lineWidth = 0.8;
    g.strokeStyle = 'rgba(240, 250, 248, 0.85)';
    g.beginPath();
    for (let k = 0; k < 9; k++) {
      let [x, z, t] = [lake.x + 70 * (r() - 0.5), lake.z + 70 * (r() - 0.5), r() * 6.28];
      g.moveTo(X(x), Y(z));
      for (let s = 0; s < 4; s++) {
        t += (r() - 0.5) * 1.3;
        x += 9 * Math.cos(t);
        z += 9 * Math.sin(t);
        if (Math.hypot(x - lake.x, z - lake.z) < lake.r - 3) g.lineTo(X(x), Y(z));
      }
    }
    g.stroke();
  }
  // roads: a pale bed under broken ink lines
  const road = new Path2D();
  for (const way of land.roads ?? []) way.points.forEach(([x, z], i) => road[i ? 'lineTo' : 'moveTo'](X(x), Y(z)));
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = 'rgba(236, 238, 226, 0.95)';
  g.lineWidth = 5;
  g.stroke(road);
  g.strokeStyle = '#7a3b26';
  g.lineWidth = 1.7;
  g.setLineDash([7, 4]);
  g.stroke(road);
  g.setLineDash([]);
  // the places, drawn twice with a slight shake like a pen going over its line
  for (const s of SITES) {
    g.save();
    g.translate(X(s.x), Y(s.z) + 6);
    g.scale(1.15, 1.15);
    g.beginPath();
    MARKS[s.id]?.(g);
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(226, 230, 218, 0.92)';
    g.stroke();
    g.fillStyle = 'rgba(232, 235, 224, 0.92)';
    g.fill();
    g.strokeStyle = INK;
    for (const [k, a] of [[1.5, 1], [0.7, 0.6]]) {
      g.globalAlpha = a;
      g.lineWidth = k;
      g.translate(0.4, -0.3);
      g.stroke();
    }
    g.restore();
  }
  // a compass rose, a scale bar and the sheet's border
  g.save();
  g.translate(W - 74, 84);
  g.strokeStyle = g.fillStyle = INK;
  g.lineWidth = 1.3;
  for (let k = 0; k < 8; k++) {
    g.rotate(Math.PI / 4);
    const l = k % 2 ? 40 : 24;
    g.beginPath();
    g.moveTo(0, -l);
    g.lineTo(5, -7);
    g.lineTo(0, 0);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(0, -l);
    g.lineTo(-5, -7);
    g.lineTo(0, 0);
    g.closePath();
    g.stroke();
  }
  g.restore();
  g.fillStyle = INK;
  const bar = 200 * SCALE;
  for (let k = 0; k < 4; k++) g[k % 2 ? 'strokeRect' : 'fillRect'](34 + (k * bar) / 4, H - 42, bar / 4, 6);
  g.strokeStyle = INK;
  g.lineWidth = 1.2;
  g.strokeRect(34, H - 42, bar, 6);
  g.lineWidth = 2.4;
  g.strokeRect(12, 12, W - 24, H - 24);
  g.lineWidth = 0.9;
  g.strokeRect(18, 18, W - 36, H - 36);
  // wear: folds, and edges gone dark
  for (const x of [W / 3, (2 * W) / 3]) {
    const f = g.createLinearGradient(x - 7, 0, x + 7, 0);
    f.addColorStop(0, 'rgba(40, 48, 44, 0)');
    f.addColorStop(0.48, 'rgba(40, 48, 44, 0.16)');
    f.addColorStop(0.54, 'rgba(250, 252, 244, 0.22)');
    f.addColorStop(1, 'rgba(250, 252, 244, 0)');
    g.fillStyle = f;
    g.fillRect(x - 7, 0, 14, H);
  }
  const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) * 0.54);
  v.addColorStop(0, 'rgba(48, 50, 38, 0)');
  v.addColorStop(1, 'rgba(48, 50, 38, 0.34)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
}

export function createFieldMap(doc) {
  const el = doc.createElement('div');
  el.className = 'term-map';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Map');
  el.hidden = true;
  const point = (x, z) => [(x - AREA.x0) / WIDE, (z - AREA.z0) / HIGH];
  const css = (x, z) => point(x, z).map((v) => `${(v * 100).toFixed(2)}%`);
  const label = (text, x, z, more = '') => {
    const [l, t] = css(x, z);
    return `<span class="term-map__name ${more}" style="left:${l};top:${t}">${text}</span>`;
  };
  el.innerHTML = `<div class="term-map__sheet" style="aspect-ratio:${WIDE}/${HIGH}"><canvas width="${Math.round(WIDE * SCALE)}" height="${Math.round(HIGH * SCALE)}" aria-hidden="true"></canvas>
${SITES.map((s) => label(NAME(s), s.x, s.z, `${SIDE[s.id] === 'left' ? 'is-left' : ''}" data-place="${s.id}`)).join('')}
${label('✕ pod', 0, 0, 'is-small is-pod')}<span class="term-map__name is-lake"></span><span class="term-map__scale">200 m</span><span class="term-map__you" aria-hidden="true"></span></div><p class="term-map__hint mono">M shuts</p>`;
  const you = el.querySelector('.term-map__you');
  const canvas = el.querySelector('canvas');
  let land = null;
  let drawn = false;
  const sheet = el.querySelector('.term-map__sheet');
  let burning = '';
  let inside = null;
  return {
    el,
    point,
    get open() {
      return !el.hidden;
    },
    // the land to draw; the sheet is drawn the first time it is opened
    setLand(l) {
      land = l;
      drawn = false;
      const name = el.querySelector('.is-lake');
      name.hidden = !l?.lake;
      if (l?.lake) {
        name.textContent = 'frozen lake';
        [name.style.left, name.style.top] = css(l.lake.x, l.lake.z);
      }
    },
    // where the pod stands
    setPod({ x, z }) {
      const s = el.querySelector('.is-pod').style;
      [s.left, s.top] = css(x, z);
    },
    show(on) {
      if (on && land && !drawn) {
        draw(canvas, land);
        drawn = true;
      }
      el.hidden = !on;
    },
    update({ pos, yaw }) {
      if (el.hidden) return;
      const [l, t] = css(Math.min(AREA.x1, Math.max(AREA.x0, pos[0])), Math.min(AREA.z1, Math.max(AREA.z0, pos[2])));
      you.style.left = l;
      you.style.top = t;
      you.style.transform = `translate(-50%, -50%) rotate(${((-yaw * 180) / Math.PI).toFixed(1)}deg)`;
    },
    // a small flame where each of these fires burns
    fires(list) {
      const key = list.map((f) => `${f.x.toFixed(0)},${f.z.toFixed(0)}`).join();
      if (key === burning) return;
      burning = key;
      for (const old of el.querySelectorAll('.term-map__fire')) old.remove();
      for (const f of list) {
        const mark = Object.assign(doc.createElement('span'), { className: 'term-map__fire' });
        [mark.style.left, mark.style.top] = css(f.x, f.z);
        sheet.insertBefore(mark, you);
      }
    },
    // marks the place at (x, z) as seen; returns it on arrival, once each time you come
    visit(x, z) {
      const s = placeAt(x, z);
      if (s?.id === inside) return null;
      inside = s?.id;
      if (!s) return null;
      el.querySelector(`[data-place="${s.id}"]`).classList.add('is-seen');
      return s;
    },
  };
}
