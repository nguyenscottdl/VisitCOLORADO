// The surface's CC0 asset pack from Assets/World: tiling textures, glTF props and a sky light

const TEXTURES = {
  snow_02: '2k',
  concrete_layers_02: '1k',
  concrete_floor_damaged_01: '1k',
  rusty_corrugated_iron: '1k',
  rusty_metal_02: '1k',
  container_side: '1k',
  weathered_plank_siding: '1k',
  dark_rock: '1k',
};
const MODELS = ['barrel_03', 'covered_car', 'steel_frame_shelves_01', 'metal_office_desk', 'mounted_fluorescent_lights', 'dry_branches_medium_01', 'security_camera_01', 'portable_generator', 'modular_industrial_pipes_01', 'modular_airduct_rectangular_01', 'modular_electric_cables', 'utility_box_02', 'power_box_01', 'industrial_microscope', 'chemistry_set', 'old_military_compressor', 'old_military_crate'];
const PHONE = new Set(['barrel_03', 'security_camera_01']);
const SKY = 'snow_field_2_puresky';
const MAPS = [
  ['map', 'diff'],
  ['normalMap', 'nor_gl'],
  ['arm', 'arm'],
];

export const KIT = { base: 'Assets/World/', textures: TEXTURES, models: MODELS, phone: [...PHONE], sky: SKY };

const texPath = (id, kind) => `textures/${id}/${id}_${kind}_${TEXTURES[id]}.jpg`;
const modelPath = (id) => `models/${id}/${id}_1k.gltf`;
const SKY_PATH = `sky/${SKY}_1k.hdr`;
const modelsFor = (small) => MODELS.filter((id) => !small || PHONE.has(id));

// every file the loader asks for, relative to the pack's base
export function kitFiles({ small = false } = {}) {
  return [...Object.keys(TEXTURES).flatMap((id) => MAPS.map(([, k]) => texPath(id, k))), ...modelsFor(small).map(modelPath), SKY_PATH];
}

// how many pixels across a stack's sheets are
const SHEET = { map: 1024, normalMap: 1024, arm: 512 };
// textures copied on the graphics card into the sheets of one
function stackOf(THREE, renderer, list, size) {
  const t = Object.assign(new THREE.DataArrayTexture(null, size, size, list.length), { colorSpace: list[0].colorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: list[0].anisotropy, generateMipmaps: true });
  t.source.dataReady = false;
  t.needsUpdate = true;
  renderer.initTexture(t);
  list.forEach((from, i) => {
    renderer.initTexture(from);
    t.generateMipmaps = i === list.length - 1;
    renderer.copyTextureToTexture(from, t, null, new THREE.Vector3(0, 0, i), Math.max(0, Math.round(Math.log2(from.image.width / size))), 0);
  });
  return t;
}

const cache = new Map();

// fetches url once per page; a failure is forgotten so a later load tries again
function once(url, load) {
  if (!cache.has(url)) {
    cache.set(
      url,
      load(url).catch(() => {
        cache.delete(url);
        return null;
      }),
    );
  }
  return cache.get(url);
}

// loads the pack; resolves with what arrived and lists what failed, never throws
export async function loadKit(THREE, renderer, { base = KIT.base, small = false } = {}) {
  let loaders = null;
  try {
    const [g, h] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/HDRLoader.js')]);
    loaders = { gltf: new g.GLTFLoader(), hdr: new h.HDRLoader(), tex: new THREE.TextureLoader() };
  } catch {}
  const failed = [];
  let loaded = 0;
  const get = async (path, load) => {
    const v = loaders ? await once(base + path, load) : null;
    if (v) loaded++;
    else failed.push(path);
    return v;
  };
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const texs = new Map();
  const stacks = new Map();
  const scenes = new Map();
  let sky = null;
  await Promise.all([
    ...Object.keys(TEXTURES).map(async (id) => {
      const set = await Promise.all(
        MAPS.map(([key, kind]) =>
          get(texPath(id, kind), async (url) => {
            const t = await loaders.tex.loadAsync(url);
            t.wrapS = t.wrapT = THREE.RepeatWrapping;
            t.anisotropy = aniso;
            if (key === 'map') t.colorSpace = THREE.SRGBColorSpace;
            return t;
          }),
        ),
      );
      if (set.every(Boolean)) texs.set(id, { map: set[0], normalMap: set[1], arm: set[2] });
    }),
    ...modelsFor(small).map(async (id) => {
      const scene = await get(modelPath(id), async (url) => (await loaders.gltf.loadAsync(url)).scene);
      if (scene) scenes.set(id, scene);
    }),
    get(SKY_PATH, (url) => loaders.hdr.loadAsync(url)).then((t) => (sky = t)),
  ]);
  let env = null;
  if (sky) {
    const pm = new THREE.PMREMGenerator(renderer);
    env = pm.fromEquirectangular(sky).texture;
    pm.dispose();
  }
  return {
    loaded,
    failed,
    env,
    tex: (id) => texs.get(id) ?? null,
    // those sets as three stacks, a sheet for each, or null if any is missing
    stack(ids) {
      const key = ids.join();
      if (!stacks.has(key)) stacks.set(key, ids.every((id) => texs.has(id)) ? Object.fromEntries(Object.entries(SHEET).map(([name, size]) => [name, stackOf(THREE, renderer, ids.map((id) => texs.get(id)[name]), size)])) : null);
      return stacks.get(key);
    },
    // every texture it brought
    textures: () => {
      const all = new Set([...texs.values()].flatMap((s) => Object.values(s)));
      for (const s of scenes.values()) s.traverse((o) => o.isMesh && [o.material].flat().forEach((m) => Object.values(m).forEach((v) => v?.isTexture && all.add(v))));
      return all;
    },
    model: (id) => scenes.get(id)?.clone(true) ?? null,
    // frees this kit's GPU copies; the fetched files stay cached for the next load
    dispose() {
      env?.dispose();
      for (const s of stacks.values()) for (const t of Object.values(s ?? {})) t.dispose();
      stacks.clear();
      for (const set of texs.values()) for (const t of Object.values(set)) t.dispose();
      for (const s of scenes.values())
        s.traverse((o) => {
          if (!o.isMesh) return;
          o.geometry.dispose();
          for (const m of [o.material].flat()) {
            for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
            m.dispose();
          }
        });
    },
  };
}
