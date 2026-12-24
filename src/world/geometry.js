// Plain arrays back to a geometry

export function geometryOf(THREE, p) {
  const g = new THREE.BufferGeometry();
  for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['deep', 1], ['low', 1]]) if (p[name]) g.setAttribute({ deep: 'aDeep', low: 'aLow' }[name] ?? name, new THREE.BufferAttribute(p[name], n));
  g.setIndex(new THREE.BufferAttribute(p.index, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...p.sphere.slice(0, 3)), p.sphere[3]);
  return g;
}

// the same points under another index
export function sharing(THREE, of, index) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(of.attributes)) g.setAttribute(name, a);
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.boundingSphere = of.boundingSphere;
  return g;
}
