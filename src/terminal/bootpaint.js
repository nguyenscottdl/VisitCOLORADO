// The boot screen's picture: a console full of lines drawn flat, then shown on a bent tube

import { LENS, LENS_GLSL } from '../world/lens.js';
import { colsOf, createBootLog } from './bootlog.js';
import { KEYS, TYPING } from './bootwords.js';
import { FAMILY } from './dotfont.js';

const FONT = `'${FAMILY}', 'JetBrains Mono', ui-monospace, Consolas, monospace`;
const INK = { text: '#c6d0d3', bright: '#f2fbfd', dim: '#8fa0a6', head: '#7fd8e6', note: '#8fa0a6', plain: '#f2fbfd', warn: '#f0c987', count: '#f2fbfd', logo: '#7fd8e6', OK: '#7fe39a', FAILED: '#ff8f80', DEPEND: '#f0c987', star: '#ff8f80' };
// how a service went, each as wide as the others
const TAG = { OK: '  OK  ', FAILED: ' 失敗 ', DEPEND: ' 保留 ' };
const BACK = '#020405';
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
const FRAG = /* glsl */ `precision highp float;
uniform sampler2D tPage;
uniform vec2 uView;
uniform float uOpen;
uniform float uTime;
uniform float uMove;
uniform float uPx;
${LENS_GLSL}
void main() {
  vec2 seen = gl_FragCoord.xy / uView;
  vec2 at = lensAt(seen);
  // the tube opens from a line and shuts to one
  float open = max(uOpen, 0.0015);
  vec2 q = vec2(0.5 + (at.x - 0.5) / mix(0.35, 1.0, smoothstep(0.0, 0.02, uOpen)), 0.5 + (at.y - 0.5) / open);
  float in1 = step(abs(q.x - 0.5), 0.5) * step(abs(q.y - 0.5), 0.5) * step(0.0005, uOpen);
  vec2 apart = (q - 0.5) * (0.0002 + 0.0014 * lensR2(seen));
  vec3 c = vec3(texture2D(tPage, q + apart).r, texture2D(tPage, q).g, texture2D(tPage, q - apart).b);
  c += 0.3 * texture2D(tPage, q, 3.2).rgb;
  float thin = 1.0 - smoothstep(0.0, 0.3, uOpen);
  c = mix(c, vec3(0.82, 0.97, 1.0), thin * thin);
  float dy = seen.y - (1.0 - fract(uTime / 4.5));
  dy -= floor(dy + 0.5);
  float bar = uMove * exp(-dy * dy / 0.005);
  float scan = 0.93 + 0.07 * cos(gl_FragCoord.y / uPx * 2.0944);
  c *= mix(scan, 1.0, 0.6 * bar) * (1.0 + 0.1 * bar) * (1.0 - 0.02 * uMove * sin(uTime * 53.0));
  c += 0.012 * vec3(0.7, 0.95, 1.0) * (1.0 + bar);
  gl_FragColor = vec4(c * lensRim(seen) * in1, 1.0);
}`;

// canvas: the visible one, on the page or handed to a worker
export function createBootPainter(canvas) {
  const page = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(16, 16);
  const g = page.getContext('2d', { alpha: false });
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  const flat = gl ? null : canvas.getContext('2d');
  let at = null;
  let tex = null;
  let ratio = 1;
  if (gl) {
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`boot screen: ${gl.getProgramInfoLog(program)}`);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    at = Object.fromEntries(['uView', 'uOpen', 'uTime', 'uMove', 'uPx', 'uLens'].map((n) => [n, gl.getUniformLocation(program, n)]));
  }
  let drawnAt = -1;
  let log = null;

  // one line as the pieces it is drawn in: [words, ink]
  const pieces = (r) => {
    if (r.mark !== undefined) return [['[', INK.text], [r.mark, INK.star], ['] ', INK.text], [r.text, INK.bright]];
    if (r.tag) return [[`${r.text} `, INK.text]];
    if (r.at !== undefined) return [[`[${r.at.toFixed(6).padStart(12)}] `, INK.dim], [r.text, INK.text]];
    return [[r.text, INK[r.kind] ?? INK.bright]];
  };
  // as much of a text as fits in so many columns, what is left of it, and how wide the first part is
  const cut = (text, cols) => {
    let [n, i] = [0, 0];
    for (const c of text) {
      const w = colsOf(c);
      if (n + w > cols) break;
      n += w;
      i += c.length;
    }
    return [text.slice(0, i), text.slice(i), n];
  };

  function drawPage(state) {
    const [w, h] = [page.width, page.height];
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = BACK;
    g.fillRect(0, 0, w, h);
    // as many rows as an old machine's screen had, never smaller than can be read
    const px = Math.max(h / 46, (15 * w) / Math.max(1, canvas.width / ratio));
    const step = px * 1.2;
    g.font = `400 ${px}px ${FONT}`;
    const cw = px / 2;
    const [x0, y0] = [w * 0.062, h * 0.115];
    const cols = Math.floor((w * 0.885) / cw);
    const fit = Math.floor((h * 0.775) / step) - 2;
    // the newest rows that fit, a long line carried over onto the next row
    const list = [...log.rows, ...(log.status ? [log.status] : [])].slice(-fit);
    const out = [];
    for (const r of list) {
      if (r.kind === 'logo') {
        out.push([[r.text, 0, INK.logo, 4]], [], [], [], []);
        continue;
      }
      let row = [];
      let at = 0;
      const put = (words, ink) => {
        for (let left = words; ; ) {
          const [now, then, wide] = cut(left, cols - at);
          row.push([now, at, ink]);
          at += wide;
          if (!then) return;
          out.push(row);
          [row, at, left] = [[], 0, then];
        }
      };
      for (const [words, ink] of pieces(r)) put(words, ink);
      if (r.tag) {
        // dots out to the right edge, where it says how that went
        if (at > cols - 9) (out.push(row), ([row, at] = [[], 0]));
        put('.'.repeat(cols - 9 - at), INK.dim);
        for (const [words, ink] of [[' [', INK.text], [TAG[r.tag], INK[r.tag]], [']', INK.text]]) put(words, ink);
      }
      row.end = at;
      out.push(row);
    }
    const shown = out.slice(-fit);
    shown.forEach((row, i) => {
      for (const [words, col, ink, big] of row) {
        g.fillStyle = ink;
        if (big) g.font = `400 ${px * big}px ${FONT}`;
        g.fillText(words, x0 + col * cw, y0 + (i + (big ?? 0.95) * 0.86) * step);
        if (big) g.font = `400 ${px}px ${FONT}`;
      }
    });
    if (state.still || state.s % 0.9 < 0.5) {
      g.fillStyle = INK.bright;
      const last = shown.at(-1);
      g.fillRect(x0 + Math.min(cols - 1, (last?.end ?? 0) + 0.3) * cw, y0 + (shown.length - 1 + 0.02) * step, cw, px);
    }
    // along the bottom: its ten keys, and how you would type
    const base = y0 + (fit + 1) * step;
    const each = Math.min(11, Math.floor((cols - 11) / KEYS.length));
    KEYS.forEach((name, i) => {
      const x = x0 + i * each * cw;
      g.fillStyle = INK.text;
      g.fillRect(x, base, (each - 1) * cw, step);
      g.fillStyle = BACK;
      const words = each < 9 ? name : `F${i + 1} ${name}`;
      g.fillText(words, x + ((each - 1 - colsOf(words)) / 2) * cw, base + 0.86 * step);
    });
    g.fillStyle = INK.head;
    g.fillText(TYPING, x0 + (cols - colsOf(TYPING)) * cw, base + 0.86 * step);
  }

  return {
    size(w, h, dpr = 1) {
      const k = Math.min(1, Math.sqrt(3.2e6 / Math.max(1, w * h * dpr * dpr)));
      canvas.width = Math.max(1, Math.round(w * dpr * k));
      canvas.height = Math.max(1, Math.round(h * dpr * k));
      ratio = dpr * k;
      page.width = Math.min(2304, Math.round(canvas.width * 1.25));
      page.height = Math.max(1, Math.round((page.width * h) / w));
      drawnAt = -1;
    },
    // state: { s, hold, end, short, still, facts }
    draw(told) {
      const state = told.still ? { ...told, s: told.hold } : told;
      if (!log) {
        log = createBootLog(state);
        // coming in late, it has said the rest already
        for (let s = 0; s < state.s; s += 0.1) log.step({ s, hold: state.hold }, state.facts);
      }
      // the page thirty times a second, the tube every frame
      const fresh = drawnAt < 0 || Math.abs(state.s - drawnAt) >= 0.03 || state.still;
      if (fresh) {
        log.step(state, state.facts);
        drawPage(state);
        drawnAt = state.s;
      }
      if (!gl) return flat?.drawImage(page, 0, 0, canvas.width, canvas.height);
      if (fresh) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at.uView, canvas.width, canvas.height);
      gl.uniform1f(at.uOpen, state.still ? 1 : Math.min(sm(0.05, 0.42, state.s), 1 - sm(0.82, 0.98, state.end)));
      gl.uniform1f(at.uTime, state.still ? 0 : state.s);
      gl.uniform1f(at.uMove, state.still ? 0 : 1);
      gl.uniform1f(at.uPx, Math.max(1, ratio));
      gl.uniform3f(at.uLens, canvas.width / canvas.height, LENS.bend, LENS.rim);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    // put away: the next time starts anew
    rest() {
      drawnAt = -1;
      log = null;
    },
    dispose() {
      gl?.deleteTexture(tex);
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
