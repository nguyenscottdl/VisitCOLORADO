// Maps a point on the curved CRT glass to a text cell, and a cell to a word

// The CRT shader's barrel curve, in CSS pixels of a w×h screen
export function bend(x, y, w, h) {
  const m = Math.max(1, w, h);
  const ax = w / m;
  const ay = h / m;
  let cx = ((x / w) * 2 - 1) * ax;
  let cy = ((y / h) * 2 - 1) * ay;
  cx *= 1 + 0.12 * cy * cy;
  cy *= 1 + 0.12 * cx * cx;
  return { x: (((cx / ax) * 1.02) * 0.5 + 0.5) * w, y: (((cy / ay) * 1.02) * 0.5 + 0.5) * h };
}

export function cellAt(x, y, g, { w, h, curved = true }) {
  const p = curved ? bend(x, y, w, h) : { x, y };
  return { col: Math.floor((p.x - g.ox) / g.cw), row: Math.floor((p.y - g.oy) / g.ch) };
}

export const hitOf = (hits, cell) => hits?.find((h) => h.row === cell.row && cell.col >= h.col && cell.col < h.end)?.id ?? null;
