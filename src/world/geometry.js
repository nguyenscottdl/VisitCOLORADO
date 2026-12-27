// Plain arrays back to a geometry

export function geometryOf(THREE, p) {
  const g = new THREE.BufferGeometry();
  for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['deep', 1], ['low', 1], ['kind', 1]]) if (p[name] && typeof p[name] !== 'string') g.setAttribute({ deep: 'aDeep', low: 'aLow', kind: 'aKind' }[name] ?? name, new THREE.BufferAttribute(p[name], n));
  g.setIndex(new THREE.BufferAttribute(p.index, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...p.sphere.slice(0, 3)), p.sphere[3]);
  return g;
}

// many pieces of one layer as one: their corners one after another, each knowing the number of its kind, and as many coarser cuts as any of them has
export function fused(parts, number) {
  const n = parts.reduce((s, p) => s + p.position.length / 3, 0);
  const out = { position: new Float32Array(3 * n), normal: new Float32Array(3 * n), uv: new Float32Array(2 * n), color: new Float32Array(3 * n).fill(1), kind: new Float32Array(n) };
  const from = [];
  let at = 0;
  for (const p of parts) {
    from.push(at);
    for (const [name, w] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) if (p[name]) out[name].set(p[name], w * at);
    out.kind.fill(number[p.kind], at, at + p.position.length / 3);
    at += p.position.length / 3;
  }
  const join = (pick) => {
    const lists = parts.map(pick);
    const all = new (n > 65535 ? Uint32Array : Uint16Array)(lists.reduce((s, l) => s + l.length, 0));
    let k = 0;
    lists.forEach((l, i) => {
      const base = from[i];
      for (let q = 0; q < l.length; q++) all[k++] = l[q] + base;
    });
    return all;
  };
  out.index = join((p) => p.index);
  if (parts.some((p) => p.far)) Object.assign(out, { mid: join((p) => (p.far && (p.mid ?? p.far)) || p.index), far: join((p) => p.far ?? p.index), away: join((p) => (p.far && (p.away ?? p.far)) || p.index) });
  const [lo, hi] = [Math.min, Math.max].map((pick, s) => [0, 1, 2].map((c) => parts.reduce((v, { sphere: q }) => pick(v, q[c] + (s ? q[3] : -q[3])), s ? -Infinity : Infinity)));
  const mid = lo.map((v, c) => (v + hi[c]) / 2);
  out.sphere = [...mid, Math.min(Math.hypot(...lo.map((v, c) => hi[c] - mid[c])), Math.max(...parts.map(({ sphere: q }) => Math.hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]) + q[3])))];
  return out;
}

// cuts a big piece into squares of ground, so only those in view are drawn and near ones come first
export function cells({ index: I, position: P }, size = 22) {
  const by = new Map();
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [3 * I[i], 3 * I[i + 1], 3 * I[i + 2]];
    const k = Math.floor((P[a] + P[b] + P[c]) / 3 / size) * 4096 + Math.floor((P[a + 2] + P[b + 2] + P[c + 2]) / 3 / size);
    let list = by.get(k);
    if (!list) by.set(k, (list = []));
    list.push(I[i], I[i + 1], I[i + 2]);
  }
  return [...by].map(([key, list]) => {
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const v of list) for (let k = 0, p = 3 * v; k < 3; k++, p++) {
      if (P[p] < box[k]) box[k] = P[p];
      if (P[p] > box[k + 3]) box[k + 3] = P[p];
    }
    return { index: new I.constructor(list), box, key };
  });
}

// the same points under another index
export function sharing(THREE, of, index) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(of.attributes)) g.setAttribute(name, a);
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.boundingSphere = of.boundingSphere;
  return g;
}
