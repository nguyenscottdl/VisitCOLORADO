// The caves' plan as a console prints it: a page of letters, typed out again and again on the computer by the cathedral

import * as plan from './caveplan.js';

export const COLS = 56;
export const ROWS = 24;
// the plan's own part of the page: its first column and row, how many of each, and the names of its lifts
const MAP = { x: 1, y: 2, w: 39, h: 20 };
const NAMES = { stacks: 'THE STACKS', lab: 'RED LINE', tarn: 'LAKE HOUSE', gate: 'RAVEN GATE' };

// the page's lines, each COLS letters long; here is where the computer stands, [x, z] in the cave's metres
export function pageLines(here = null) {
  const page = Array.from({ length: ROWS }, () => Array(COLS).fill(' '));
  const put = (x, y, text) => [...text].forEach((c, i) => x + i < COLS && (page[y][x + i] = c));
  const all = [plan.EDGE, ...plan.WAYS_OUT.map((t) => t.points), ...plan.WALLS].flat();
  const [xs, zs] = [all.map((p) => p[0]), all.map((p) => p[1])];
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  // ahead of whoever comes down the steps is up, so their right hand is the page's right
  const at = ([x, z]) => [MAP.x + Math.round(((x1 - x) / (x1 - x0)) * (MAP.w - 1)), MAP.y + Math.round(((z1 - z) / (z1 - z0)) * (MAP.h - 1))];
  const draw = (line, c) => line.slice(1).forEach((q, i) => {
    const p = line[i];
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3) || 1;
    for (let k = 0; k <= n; k++) {
      const [x, y] = at([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
      page[y][x] = c;
    }
  });
  draw(plan.EDGE, '.');
  for (const t of plan.WAYS_OUT) draw(t.points, '=');
  for (const w of plan.WALLS) draw(w, '#');
  put(1, 0, '> print map --caves');
  put(43, 2, 'LIFTS');
  plan.LIFTS.forEach((l, i) => {
    const [x, y] = at([l.x, l.z]);
    page[y][x] = String(i + 1);
    put(43, 4 + i, `${i + 1} ${NAMES[l.id] ?? l.id.toUpperCase()}`);
  });
  put(43, 10, '# CATHEDRAL');
  put(43, 11, '= TUNNEL');
  put(43, 12, '. ROCK');
  if (here) {
    const [x, y] = at(here);
    page[y][x] = '@';
    put(43, 14, '@ YOU');
  }
  put(1, ROWS - 1, '> E  take a copy');
  return page.map((l) => l.join(''));
}

// the page as a texture, white on black
export function consolePage(THREE, here) {
  const [w, h] = [18, 32];
  const canvas = Object.assign(document.createElement('canvas'), { width: COLS * w, height: ROWS * h });
  const g = canvas.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#fff';
  g.font = '700 27px ui-monospace, Consolas, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  pageLines(here).forEach((l, y) => [...l].forEach((c, x) => c !== ' ' && g.fillText(c, (x + 0.5) * w, (y + 0.53) * h)));
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = 8;
  return t;
}

// types the first line, then prints the rest row by row, and rests before it starts again; vPane is the page, uPulse the seconds
export const TYPED = /* glsl */ `  vec2 ci = floor(vec2(vPane.x * ${COLS}.0, (1.0 - vPane.y) * ${ROWS}.0));
  float ct = mod(uPulse + 14.0, 27.0);
  float cr = 1.0 + max(0.0, ct - 2.6) / 0.33;
  float shown = ci.y < 0.5 ? step(ci.x, ct * 8.0) : step(ci.y + ci.x / ${COLS}.0, cr) * step(2.6, ct);
  vec2 cur = ct < 2.6 ? vec2(min(20.0, floor(ct * 8.0) + 1.0), 0.0) : cr < ${ROWS}.0 ? vec2(floor(fract(cr) * ${COLS}.0), floor(cr)) : vec2(18.0, ${ROWS - 1}.0);
  float block = step(abs(ci.x - cur.x) + abs(ci.y - cur.y), 0.1) * step(0.45, fract(uPulse * 1.3) + step(cr, ${ROWS}.0) * step(2.6, ct));
  float ink = max(texture2D(uPage, vPane).r * shown, block);
  vec2 cq = vPane - 0.5;
  float line = 0.86 + 0.14 * step(0.5, fract(vPane.y * ${ROWS * 4}.0));
  diffuseColor.rgb *= (0.035 + 0.05 * exp(-dot(cq, cq) * 5.0) + 0.95 * ink * line) * (0.97 + 0.03 * sin(uPulse * 11.0));`;
