// What can be seen from where in a house: rooms joined by openings, followed from the eye through each opening still in view

// links: { a, b, corners: [[x, y, z] ×4], far } with 'out' for the open air; view: a camera's view-projection matrix as sixteen numbers
export function createPortals(links) {
  const by = new Map();
  for (const l of links) for (const id of [l.a, l.b]) by.set(id, [...(by.get(id) ?? []), l]);
  const mid = (l) => (l.mid ??= [0, 1, 2].map((k) => l.corners.reduce((s, c) => s + c[k] / 4, 0)));
  // the part of the screen an opening fills, within box, or null: [x0, y0, x1, y1] in -1..1
  function through(l, m, box) {
    const clip = l.corners.map(([x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[3] * x + m[7] * y + m[11] * z + m[15]]);
    const kept = [];
    clip.forEach((p, i) => {
      const q = clip[(i + 1) % clip.length];
      if (p[2] > 0.05) kept.push(p);
      if (p[2] > 0.05 !== q[2] > 0.05) kept.push(p.map((v, k) => v + ((q[k] - v) * (0.05 - p[2])) / (q[2] - p[2])));
    });
    if (!kept.length) return null;
    const out = [box[2], box[3], box[0], box[1]];
    for (const [x, y, w] of kept) (out[0] = Math.min(out[0], x / w)), (out[1] = Math.min(out[1], y / w)), (out[2] = Math.max(out[2], x / w)), (out[3] = Math.max(out[3], y / w));
    const cut = [Math.max(out[0], box[0]), Math.max(out[1], box[1]), Math.min(out[2], box[2]), Math.min(out[3], box[3])];
    return cut[2] - cut[0] > 0.002 && cut[3] - cut[1] > 0.002 ? cut : null;
  }
  return {
    // every place seen from pos in place from, as a map to how many openings away it is
    seen(from, pos, view, deepest = 6) {
      const out = new Map([[from, 0]]);
      const boxes = new Map();
      const go = (id, box, n, via) => {
        for (const l of by.get(id) ?? []) {
          if (l === via || l.shut) continue;
          const to = l.a === id ? l.b : l.a;
          const c = mid(l);
          const d = Math.hypot(c[0] - pos[0], c[1] - pos[1], c[2] - pos[2]);
          if (l.far && id === 'out' && d > l.far) continue;
          // right at the opening it fills the view
          const cut = d < l.r + 0.6 && n < 2 ? box : through(l, view, box);
          if (!cut) continue;
          const old = boxes.get(to);
          if (old && old[0] <= cut[0] && old[1] <= cut[1] && old[2] >= cut[2] && old[3] >= cut[3]) continue;
          boxes.set(to, old ? [Math.min(old[0], cut[0]), Math.min(old[1], cut[1]), Math.max(old[2], cut[2]), Math.max(old[3], cut[3])] : cut);
          out.set(to, Math.min(out.get(to) ?? 99, n + 1));
          if (n + 1 < deepest) go(to, cut, n + 1, l);
        }
      };
      go(from, [-1, -1, 1, 1], 0, null);
      return out;
    },
  };
}
