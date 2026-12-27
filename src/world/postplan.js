// The measures of the army's steel guard towers, for the builders and for the walker

// half the width of a tower's deck, and how much wider it stands at the foot
export const POST = { half: 1.55, foot: 0.42 };
// how far a leg stands from the middle at height v of h
export const lean = (v, h) => POST.half + POST.foot * (1 - v / h);
// what of it stands in your way, [x, z, w, d]: the legs, and the ladder's foot
export const postSolids = (x, z, h) => [
  ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => [x + i * lean(0.6, h), z + k * lean(0.6, h), 0.5, 0.5]),
  [x, z - lean(0, h) - 0.14, 0.7, 0.4],
];
