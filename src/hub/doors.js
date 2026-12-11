// VisitCOLORADO hub: the five doors below the map

import { PLACES } from './geo.js';
import { C } from '../ascii/palettes.js';

const KM_ACROSS = 60;
const idle = window.requestIdleCallback
  ? (f) => window.requestIdleCallback(f, { timeout: 150 })
  : (f) => setTimeout(() => f({ didTimeout: true, timeRemaining: () => 0 }), 16);

export function initDoors(list, map) {
  const doors = [...list.querySelectorAll('.vc-door')]
    .map((a) => ({ cv: a.querySelector('.vc-door__map'), p: PLACES.find((q) => q.id === a.dataset.place) }))
    .filter((d) => d.cv && d.p);

  let queue = [];
  let busy = false;
  let sizes = new Map();

  function paint(d) {
    const { w, h } = sizes.get(d) || {};
    if (!w || !h) return;
    const src = map.crop(d.p.lat, d.p.lon, w, h, KM_ACROSS);
    if (d.cv.width !== src.width || d.cv.height !== src.height) {
      d.cv.width = src.width;
      d.cv.height = src.height;
    }
    const g = d.cv.getContext('2d');
    g.drawImage(src, 0, 0);
    // The place, marked like the markers on the big map: a ring around an ink pixel.
    const k = src.width / w, cx = src.width / 2, cy = src.height / 2;
    g.lineWidth = 2 * k;
    g.strokeStyle = map.colour(C.WAKE);
    g.beginPath();
    g.arc(cx, cy, 7 * k, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = map.colour(C.EDGE);
    g.fillRect(cx - 1.5 * k, cy - 1.5 * k, 3 * k, 3 * k);
  }

  // A door takes 2–4 ms: paint as many as the idle slot allows
  function next(deadline) {
    while (queue.length && (deadline.didTimeout || deadline.timeRemaining() > 5)) paint(queue.shift());
    if (queue.length) idle(next);
    else busy = false;
  }

  // Re-paint every door, soon
  function repaint() {
    queue = doors.slice();
    if (!busy) {
      busy = true;
      idle(next);
    }
  }

  const ro = new ResizeObserver((entries) => {
    let changed = false;
    for (const e of entries) {
      const d = doors.find((x) => x.cv === e.target);
      const b = e.contentBoxSize?.[0];
      const w = Math.round(b ? b.inlineSize : e.contentRect.width), h = Math.round(b ? b.blockSize : e.contentRect.height);
      const old = sizes.get(d);
      if (!old || old.w !== w || old.h !== h) {
        sizes.set(d, { w, h });
        changed = true;
      }
    }
    if (changed) repaint();
  });
  for (const d of doors) ro.observe(d.cv);

  return { repaint };
}
