// The wheel and the clock in snowy white wire, drawn for the hologram from your wrist

import { icons, part, PARTS, INNER, OUTER } from './wheel.js';

const TAU = Math.PI * 2;
const [WIRE, PALE, DEEP] = ['#ccd6dd', '#f4f9fc', '#87939c'];
const FONT = "'Copper Dots', 'JetBrains Mono', ui-monospace, Consolas, monospace";
// how wide a line is in half letters, a Japanese one being two
const halves = (s) => [...s].reduce((n, c) => n + (c > '⺀' ? 2 : 1), 0);
const shapes = {};
// an icon's strokes, and its solid parts
const shape = (id) => (shapes[id] ??= [...icons[id].matchAll(/<path([^>]*?) ?d="([^"]+)"/g)].map(([, more, d]) => [new Path2D(d), more.includes('is-solid')]));

function glow(g, colour, wide, blur) {
  g.strokeStyle = g.fillStyle = g.shadowColor = colour;
  g.lineWidth = wide;
  g.shadowBlur = blur;
}
function text(g, words, x, y, size, colour) {
  g.font = `700 ${size}px ${FONT}`;
  g.fillStyle = colour;
  g.fillText(words.toUpperCase(), x, y);
}

// view: the wheel's; it fills canvas c
export function paintWheel(c, { parts, middle }) {
  const g = c.getContext('2d');
  const k = c.width / 332;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2);
  g.textAlign = 'center';
  g.letterSpacing = '1.2px';
  g.lineJoin = g.lineCap = 'round';
  // smoked glass behind the wires, so they read over snow
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(12, 16, 20, 0.74)';
  g.beginPath();
  g.arc(0, 0, OUTER + 3, 0, TAU);
  g.arc(0, 0, INNER - 3, 0, TAU, true);
  g.fill();
  g.fillStyle = 'rgba(12, 16, 20, 0.4)';
  g.beginPath();
  g.arc(0, 0, INNER - 3, 0, TAU);
  g.fill();
  const by = Object.fromEntries(parts.map((p) => [p.i, p]));
  for (let i = 0; i < PARTS; i++) {
    const p = by[i];
    const face = new Path2D(part(i));
    // a net over each part, close on the lit one, wide on the rest
    g.save();
    g.clip(face);
    glow(g, p?.lit ? WIRE : DEEP, p?.lit ? 0.9 : 0.5, 0);
    g.globalAlpha = p?.lit ? 0.75 : p ? 0.5 : 0.28;
    g.beginPath();
    const [rings, rays] = p?.lit ? [7, 8] : p ? [4, 4] : [3, 2];
    for (let q = 1; q < rings; q++) {
      const r = INNER + ((OUTER - INNER) * q) / rings;
      g.moveTo(r, 0);
      g.arc(0, 0, r, 0, TAU);
    }
    for (let q = 0; q <= rays; q++) {
      const a = ((i - 0.5 + q / rays) * TAU) / PARTS;
      g.moveTo(INNER * Math.sin(a), -INNER * Math.cos(a));
      g.lineTo(OUTER * Math.sin(a), -OUTER * Math.cos(a));
    }
    g.stroke();
    // clear round what is written on it
    if (p) {
      const fade = g.createRadialGradient(...p.at, 12, ...p.at, 46);
      fade.addColorStop(0, 'rgba(12, 16, 20, 0.95)');
      fade.addColorStop(0.6, 'rgba(12, 16, 20, 0.8)');
      fade.addColorStop(1, 'rgba(12, 16, 20, 0)');
      g.globalAlpha = 1;
      g.fillStyle = fade;
      g.fillRect(p.at[0] - 46, p.at[1] - 46, 92, 92);
    }
    g.restore();
    glow(g, p?.lit ? PALE : p ? WIRE : DEEP, p?.lit ? 2.4 : p ? 1.3 : 0.7, p?.lit ? 14 : p ? 5 : 0);
    g.stroke(face);
    if (!p) continue;
    g.save();
    g.globalAlpha = p.short ? 0.5 : 1;
    g.translate(p.at[0], p.at[1] - 13);
    g.scale(1.25, 1.25);
    glow(g, p.lit ? PALE : WIRE, 1.3, p.lit ? 12 : 5);
    for (const [d, solid] of shape(p.icon)) solid ? g.fill(d) : g.stroke(d);
    g.restore();
    g.shadowBlur = 0;
    text(g, p.name, p.at[0], p.at[1] + 20, halves(p.name) > 8 ? 14 : 16.5, p.lit ? '#ffffff' : PALE);
    if (p.note) text(g, p.note, p.at[0], p.at[1] + 34, 13, PALE);
  }
  // the rims: a toothed one outside, a fine one within
  glow(g, WIRE, 0.8, 4);
  g.beginPath();
  for (let i = 0; i < 96; i++) {
    const [a, l] = [(i / 96) * TAU, i % 12 ? (i % 4 ? 3 : 5) : 9];
    g.moveTo((OUTER + 4) * Math.sin(a), -(OUTER + 4) * Math.cos(a));
    g.lineTo((OUTER + 4 + l) * Math.sin(a), -(OUTER + 4 + l) * Math.cos(a));
  }
  g.stroke();
  g.lineWidth = 1.2;
  g.beginPath();
  for (const r of [INNER - 4, INNER - 8]) (g.moveTo(r, 0), g.arc(0, 0, r, 0, TAU));
  g.stroke();
  g.shadowBlur = 0;
  if (middle) text(g, middle, 0, 5, halves(middle) > 8 ? 14 : 17, '#ffffff');
}

const two = (n) => String(n).padStart(2, '0');
// the clock's canvas, across and down
export const DIAL = [640, 336];
// time: of the day 0..1; the words it drew
export function paintClock(c, { time, day, word, read = (text) => text }) {
  const g = c.getContext('2d');
  const [W, H] = DIAL;
  const s = c.width / W;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.setTransform(s, 0, 0, s, 0, 0);
  g.textAlign = 'left';
  const minutes = Math.floor(time * 1440 + 1e-6) % 1440;
  const now = `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(12, 16, 20, 0.88)';
  g.fillRect(8, 8, W - 16, H - 16);
  g.lineJoin = 'miter';
  glow(g, WIRE, 4, 10);
  g.strokeRect(8, 8, W - 16, H - 16);
  g.shadowBlur = 0;
  g.letterSpacing = '8px';
  g.font = `800 168px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.shadowColor = WIRE;
  g.shadowBlur = 14;
  g.fillText(now, 34, 160, W - 68);
  // the day as a line, and where you are along it
  const [a, b] = [36, W - 36];
  glow(g, WIRE, 4, 5);
  g.beginPath();
  g.moveTo(a, 190);
  g.lineTo(b, 190);
  g.stroke();
  g.lineWidth = 3;
  g.beginPath();
  for (let i = 0; i <= 24; i += 3) (g.moveTo(a + ((b - a) * i) / 24, 190), g.lineTo(a + ((b - a) * i) / 24, 190 - (i % 6 ? 8 : 14)));
  g.stroke();
  g.fillStyle = PALE;
  g.beginPath();
  g.arc(a + (b - a) * time, 190, 10, 0, TAU);
  g.fill();
  g.shadowBlur = 0;
  g.letterSpacing = '3px';
  g.font = `800 50px ${FONT}`;
  g.fillStyle = '#ffffff';
  g.fillText(read(`day ${day}`).toUpperCase(), 36, 254, W - 72);
  g.fillStyle = PALE;
  // a long word is written smaller, never squeezed
  if (word) {
    word = read(word);
    const long = g.measureText(word.toUpperCase()).width;
    if (long > W - 72) {
      g.letterSpacing = '1px';
      g.font = `800 ${Math.max(24, Math.floor((50 * (W - 72)) / long) + 1)}px ${FONT}`;
    }
    g.fillText(word.toUpperCase(), 36, 306, W - 72);
  }
  return `${now} ${[`day ${day}`, word].filter(Boolean).join(' ').toUpperCase()}`;
}
