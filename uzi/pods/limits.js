// Recent hits per key, for the public door's limits

export function createLimits({ now = () => Date.now(), keepMs = 86_400_000 } = {}) {
  const seen = new Map();

  // drops keys with nothing younger than keepMs
  function prune(t) {
    for (const [key, list] of seen) if (!list.length || list[list.length - 1] <= t - keepMs) seen.delete(key);
  }

  return {
    // hits on key inside the last windowMs; older ones are forgotten
    count(key, windowMs) {
      const list = seen.get(key);
      if (!list) return 0;
      const t = now();
      while (list.length && list[0] <= t - windowMs) list.shift();
      return list.length;
    },
    add(key) {
      const t = now();
      if (seen.size > 5000) prune(t);
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key).push(t);
    },
    size: () => seen.size,
  };
}
