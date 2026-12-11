// Draws composed rows into the text canvas

import { TONES, BG } from './screen.js';

const BOX = new Set('═║╔╗╚╝');
const BLOCK = new Set('█▀▄');

// Draws one box or block character as rectangles
function glyph(ctx, c, x, y, w, h, t) {
  const r = (x0, y0, x1, y1) => ctx.fillRect(Math.round(x0), Math.round(y0), Math.max(1, Math.round(x1) - Math.round(x0)), Math.max(1, Math.round(y1) - Math.round(y0)));
  const cx = x + w / 2;
  const cy = y + h / 2;
  const gx = Math.max(1.5, w * 0.18);
  const gy = Math.max(2, h * 0.12);
  const hl = (yy, x0, x1) => r(x0, yy - t / 2, x1, yy + t / 2); // horizontal line
  const vl = (xx, y0, y1) => r(xx - t / 2, y0, xx + t / 2, y1); // vertical line
  const R = x + w;
  const B = y + h;
  switch (c) {
    case '█': return r(x, y, R, B);
    case '▀': return r(x, y, R, cy);
    case '▄': return r(x, cy, R, B);
    case '═': hl(cy - gy, x, R); return hl(cy + gy, x, R);
    case '║': vl(cx - gx, y, B); return vl(cx + gx, y, B);
    case '╔':
      hl(cy - gy, cx - gx, R); vl(cx - gx, cy - gy, B);
      hl(cy + gy, cx + gx, R); return vl(cx + gx, cy + gy, B);
    case '╗':
      hl(cy - gy, x, cx + gx); vl(cx + gx, cy - gy, B);
      hl(cy + gy, x, cx - gx); return vl(cx - gx, cy + gy, B);
    case '╚':
      vl(cx - gx, y, cy + gy); hl(cy + gy, cx - gx, R);
      vl(cx + gx, y, cy - gy); return hl(cy - gy, cx + gx, R);
    case '╝':
      vl(cx + gx, y, cy + gy); hl(cy + gy, x, cx + gx);
      vl(cx - gx, y, cy - gy); return hl(cy - gy, x, cx - gx);
  }
}

// Paints rows and the cursor
export function paint(ctx, rows, g, cursorOn) {
  const { cw, ch, font } = g;
  const dpr = g.dpr || 1;
  const ox = g.ox || 0;
  const oy = g.oy || 0;
  const t = Math.max(1, Math.round(font / 14));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = `${font}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  rows.forEach((segs, row) => {
    const y = oy + row * ch;
    let col = 0;
    for (const [text, tone] of segs) {
      ctx.fillStyle = TONES[tone] || TONES.green;
      let run = '';
      let runAt = col;
      const flush = () => {
        if (run.trim()) ctx.fillText(run, ox + runAt * cw, y + ch / 2);
        run = '';
      };
      for (const c of text) {
        if (BOX.has(c) || BLOCK.has(c)) {
          flush();
          glyph(ctx, c, ox + col * cw, y, cw, ch, t);
          runAt = col + 1;
        } else {
          if (!run) runAt = col;
          run += c;
        }
        col++;
      }
      flush();
    }
  });

  const cur = rows.cursor;
  if (cursorOn && cur) {
    ctx.fillStyle = TONES.green;
    ctx.fillRect(ox + cur.col * cw, oy + cur.row * ch + 1, cw, ch - 2);
  }
}
