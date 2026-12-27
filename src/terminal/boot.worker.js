// Paints the boot screen off the page, so it goes on scrolling while the page makes the ground

import { createBootPainter } from './bootpaint.js';
import { loadDotFont } from './dotfont.js';

let paint = null;
let show = null;
let at = 0;
let s = 0;

function frame() {
  if (!show) return;
  // between two words from the page it runs on by itself
  const on = Math.min(6, (performance.now() - at) / 1000);
  s = Math.max(s, show.s + on);
  paint.draw({ ...show, s, end: show.end > 0 ? Math.min(1, show.end + on * (show.rate ?? 0)) : 0 });
  requestAnimationFrame(frame);
}

self.onmessage = ({ data: m }) => {
  if (m.sheet) {
    loadDotFont(self);
    paint = createBootPainter(m.sheet);
  }
  if (m.size) paint.size(...m.size);
  if (m.hide) {
    show = null;
    s = 0;
    paint.rest();
  }
  if (m.show) {
    const first = !show;
    show = m.show;
    at = performance.now();
    if (first) frame();
  }
};
