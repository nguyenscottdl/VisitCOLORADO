// What lies open to the sky round the camera: a picture of depth taken from straight above, so falling snow can land on roofs, cars and crates

export const SHELF = { layer: 6, first: 7, span: 48, res: 768, up: 100, deep: 160, step: 4 };

// how high the highest thing over a point stands, needing groundAt(p) and the uniforms below
export const SHELF_GLSL = /* glsl */ `
uniform sampler2D uShelf;
uniform vec4 uShelfAt;
float topAt(vec2 p) {
  float g = groundAt(p);
  vec2 q = vec2(p.x - uShelfAt.x, uShelfAt.y - p.y) / uShelfAt.z + 0.5;
  if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) return g;
  float d = texture2D(uShelf, q).r;
  return d >= 1.0 ? g : max(g, uShelfAt.w - d * ${SHELF.deep.toFixed(1)});
}`;

export function createShelf(THREE, renderer, scene) {
  const { layer, span, res, up, deep, step } = SHELF;
  const depth = new THREE.DepthTexture(res, res, THREE.UnsignedIntType);
  const target = new THREE.WebGLRenderTarget(res, res, { depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const eye = new THREE.OrthographicCamera(-span / 2, span / 2, span / 2, -span / 2, 0, deep);
  eye.rotation.set(-Math.PI / 2, 0, 0);
  eye.layers.set(layer);
  const flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  const uniforms = { uShelf: { value: depth }, uShelfAt: { value: new THREE.Vector4(1e6, 1e6, span, 0) } };
  const at = uniforms.uShelfAt.value;

  let due = true;
  function draw() {
    const was = [scene.overrideMaterial, scene.background, renderer.shadowMap.autoUpdate, renderer.shadowMap.needsUpdate, renderer.getRenderTarget()];
    scene.overrideMaterial = flat;
    scene.background = null;
    renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, eye);
    [scene.overrideMaterial, scene.background, renderer.shadowMap.autoUpdate, renderer.shadowMap.needsUpdate] = was;
    renderer.setRenderTarget(was[4]);
  }
  return {
    uniforms,
    // draws it again next time, whatever has moved
    stale() {
      due = true;
    },
    // draws it when pos has gone a few metres; on a busy frame it waits a little longer
    follow(pos, busy = false) {
      const gone = Math.hypot(pos[0] - at.x, pos[2] - at.y);
      if (busy ? gone < 3 * step : !due && gone < step && Math.abs(pos[1] + up - at.w) < 20) return;
      due = false;
      at.set(pos[0], pos[2], span, pos[1] + up);
      eye.position.set(pos[0], at.w, pos[2]);
      eye.updateMatrixWorld();
      draw();
    },
    // draws one of every sort of thing there is, so none is made ready while you walk
    warm() {
      const sorts = new Map();
      const lamps = [];
      scene.traverse((o) => {
        if (o.isLight) lamps.push(o);
        else if (o.isMesh && o.layers.isEnabled(layer)) sorts.set([o.isInstancedMesh, Boolean(o.instanceColor), ...Object.entries(o.geometry.attributes).map(([k, a]) => k + a.itemSize), ...Object.keys(o.geometry.morphAttributes)].join(), o);
      });
      const set = new Map();
      for (const o of sorts.values()) for (let p = o; p; p = p.parent) set.has(p) || set.set(p, [p.visible, p.frustumCulled]);
      for (const o of set.keys()) (o.visible = true), (o.frustumCulled = false);
      for (const o of [...sorts.values(), ...lamps]) o.layers.enable(SHELF.first);
      eye.layers.set(SHELF.first);
      draw();
      eye.layers.set(layer);
      for (const o of [...sorts.values(), ...lamps]) o.layers.disable(SHELF.first);
      for (const [o, [seen, culled]] of set) (o.visible = seen), (o.frustumCulled = culled);
      due = true;
    },
    dispose() {
      target.dispose();
      depth.dispose();
      flat.dispose();
    },
  };
}
