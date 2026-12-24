// The places on the surface: each built from the forge's pieces at once, dressed with the asset pack's textures and props when they arrive

import { PROPS, FOOT, propFoot, roomNear } from './sites.js';
import { behind, through } from './behind.js';
import { createStuff, inShade } from './stuff.js';
import { things, standing, makeHere, finish } from './make.js';
import { createFires } from './fires.js';
import { createGlow } from './glow.js';
import { power, awake } from './power.js';
import { drape } from './drape.js';
import { stencil } from './lettering.js';
import { hatch as hatchPlate } from './pod.js';
import { valleyNet } from './holo.js';
import { fittings, joined } from './fittings.js';

export const SIGN = 'HIGHFROST CAMP';
// props that show from as far as the place itself
const BIG = new Set(['covered_car']);
// props no snow is laid on: what hangs, and twigs
const BARE = /light|camera|branches|shelves/;
// props whose fresh paint is dulled to the place's colours
const WORN = { utility_box_02: [0.62, 0.68, 0.66], barrel_03: [0.95, 0.5, 0.3], metal_office_desk: [0.26, 0.28, 0.31], steel_frame_shelves_01: [0.32, 0.33, 0.36] };
// how the asset pack's fittings are toned in each place, by model; inside the lab all of it is dark
const TONES = { lab: { all: 0.42, chemistry_set: 1, modular_airduct_rectangular_01: 0.62, industrial_microscope: 0.6, utility_box_02: 0.34 }, gate: { all: 0.8 } };
// how far past a place's edge its fittings show
const FITTED = 25;
const DETAIL = 60;
const FAR = 450;
// how far small pieces show past a place's edge, and how far a whole place does
const FINE = 45;
const SIGHT = 900;
// the share of light below which a thing in the fog is not drawn
const FAINT = 0.02;
// words on the hanging signs, by their mark
const WORDS = { camp: SIGN, row: 'LANTERN ROW', lab: 'REDLINE 09', 'to-lake': 'STILLWATER', 'to-lab': 'REDLINE 09', 'to-gate': 'SHELTER 12', 'to-stacks': 'THE STACKS', 'to-mine': 'MINE LIFT' };
// how many real lights burn at once
const BURNING = 4;
const UP = { x: 0, y: 1, z: 0 };

// a seeded random 0..1
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// paints a canvas and returns it as a texture
function painted(THREE, w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// the places on the surface, all at once
export const createPlaces = (...a) => finish(placesInSteps(...a));

// the same in steps: adds them to scene, standing on ground(x, z); upgrade(kit) dresses them, update() each frame
export function* placesInSteps(THREE, scene, { fogged, keep, seed = 3050, ground = () => 0, land = null, fogU = null, shade = null }) {
  const r = rng(seed + 12);
  const flick = { value: 1 };
  const stuff = createStuff(THREE, { fogged, keep, flick, insideGlow, shade });
  const { GLOW, glows } = stuff;
  // the cellar's lamp, seen only from the cellar or down its open trapdoor
  const cellarLit = { level: 0 };
  const lit = keep(fogged(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), 'place-lit'));
  const boxGeo = keep(new THREE.BoxGeometry(1, 1, 1));
  const standMat = keep(fogged(new THREE.MeshStandardMaterial({ color: 0x6a4a3a, roughness: 0.92 }), 'place-lit'));
  // every lamp, window, fire and chimney, in world metres
  const lamps = [];
  const fires = [];
  // flames that only burn: too small to warm anyone
  const flares = [];
  const smokes = [];
  // where the ground lies bare for good
  const bare = [];
  const signs = [];
  const wood = [];
  // one electric circuit for each thing that has any lights
  const circuits = [];
  // stands a thing on the ground, lying along its slope if it lies
  const stand = (group, it) => {
    standing(THREE, it, ground).decompose(group.position, group.quaternion, group.scale);
    group.updateMatrixWorld(true);
  };
  const made = yield* makeHere(land);
  const all = things(land);
  // what throws the pod's engine light
  const thrust = { level: 0 };
  const aboard = [];
  // the monolith's beat
  const beat = { level: 0.8 };
  // puts one thing up where it stands
  const raise = (it, i) => {
    const group = new THREE.Group();
    stand(group, it);
    const circuit = { seed: i + 1, glass: new Map(), level: 1, lab: it.id === 'lab' };
    const { main, fine } = stuff.make(made.things[i], circuit);
    circuits.push(circuit);
    const marks = made.things[i].marks.map((m) => ({ ...m, matrix: new THREE.Matrix4().fromArray(m.at) }));
    group.add(main, fine);
    const spot = (m) => new THREE.Vector3().setFromMatrixPosition(m.matrix).applyMatrix4(group.matrixWorld);
    // hearths wait to be lit; a wreck's fires burn on their own
    const hot = marks.filter((m) => m.name === 'fire').map((m) => ({ it, group, at: spot(m), size: m.size, wild: Boolean(m.wild), decor: Boolean(m.decor), level: m.wild ? 1 : 0, embers: m.wild ? [] : [...main.children, ...fine.children].filter((c) => c.material === glows.ember) }));
    for (const f of hot) (f.decor ? flares : fires).push(f);
    const by = (at) => hot.reduce((a, b) => (a && a.at.distanceTo(at) <= b.at.distanceTo(at) ? a : b), null);
    for (const m of marks) {
      const at = spot(m);
      if (m.name === 'light') lamps.push({ at, colour: m.colour, power: m.power, reach: m.reach, fire: m.fire, spread: 0, from: m.cellar ? cellarLit : m.fire ? by(at) : m.beat ? beat : null, circuit: m.cellar || m.fire || m.beat ? null : circuit });
      else if (m.name === 'lamp') lamps.push({ at, colour: m.colour, power: m.power ?? 15, reach: m.reach ?? 16, halo: m.halo ?? 0, glass: at.clone().add(new THREE.Vector3(0, m.up ?? 0, 0)), cone: m.down ? { dir: new THREE.Vector3(0, -1, 0), long: m.down, wide: m.down * 0.62 } : null, sleeps: m.sleeps, from: m.beat ? beat : null, circuit: m.beat ? null : circuit });
      else if (m.name === 'window') lamps.push({ at, colour: m.colour, power: 6, reach: 7, circuit });
      else if (m.name === 'beam') {
        const dir = new THREE.Vector3(...(m.aim ?? [0, -0.1, -1])).applyQuaternion(group.quaternion.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(m.matrix))).normalize();
        lamps.push({ at, colour: m.colour, power: 0, reach: 0, beam: m.strength ?? (m.pair ? 0.6 : 1), dir, halo: m.long ? 3.4 : 1.5, cone: { dir, long: m.long ?? 13, wide: m.wide ?? 3 }, sweep: m.sweep ? { by: m.sweep, from: dir.clone() } : null, sleeps: m.sleeps, circuit });
      }
      else if (m.name === 'wood') wood.push({ x: at.x, z: at.z });
      else if (m.name === 'smoke') smokes.push({ at });
      else if (m.name === 'fume') smokes.push({ at, k: m.k, dark: 1 });
      else if (m.name === 'thaw') bare.push({ x: at.x, z: at.z, r: m.reach });
      else if (WORDS[m.name]) signs.push({ ...m, group });
    }
    if (it.craft) for (const l of lamps) if (l.circuit === circuit) (l.craft = true), aboard.push({ l, home: l.at.clone().applyMatrix4(group.matrixWorld.clone().invert()) });
    scene.add(group);
    return { group, main, fine, heaps: made.things[i].heaps };
  };
  const sites = [];
  const extras = [];
  // the fires you build yourself, out of sight until you do
  const pits = [];
  // the pod and its hatch
  const craft = [];
  const furnish = (s, { group, main, fine, heaps }, roofed) => {
    const detail = new THREE.Group();
    const big = new THREE.Group();
    const fitted = new THREE.Group();
    group.add(detail, big, fitted);
    // stand-ins for the solid props until their models arrive
    const solid = PROPS[s.id].filter(([m]) => FOOT[m]);
    const stand = new THREE.InstancedMesh(boxGeo, standMat, Math.max(1, solid.length));
    stand.count = solid.length;
    const box = new THREE.Matrix4();
    solid.forEach((p, i) => {
      const [x, z, w, d, yaw] = propFoot(p);
      const h = FOOT[p[0]][2] * (p[4] ?? 1);
      stand.setMatrixAt(i, box.compose(new THREE.Vector3(x, (p[5] ?? 0) + h / 2, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(w, h, d)));
    });
    stand.computeBoundingSphere();
    stand.castShadow = stand.receiveShadow = true;
    detail.add(stand);
    return { s, group, main, fine, heaps, detail, big, fitted, stand, solid, roofed, snowy: [] };
  };
  for (const [i, { it }] of all.entries()) {
    const up = raise(it, i);
    if (PROPS[it.id]) sites.push(furnish(it, up, made.things[i].roofed ?? []));
    else if (it.pit) (up.group.visible = false), pits.push({ s: it, ...up });
    else if (it.craft) (up.group.visible = false), craft.push({ s: it, ...up });
    else extras.push({ s: it, ...up });
    yield;
  }
  const at = Object.fromEntries(sites.map((x) => [x.s.id, x]));
  lamps.push({ at: new THREE.Vector3(), colour: 'beam', power: 30, reach: 34, spread: 0, from: thrust, circuit: null, craft: true });
  const jets = Array.from({ length: 8 }, (_, i) => {
    const m = new THREE.Mesh(keep(new THREE.ConeGeometry(i < 4 ? 0.22 : 0.1, 1, 14, 1, true).translate(0, -0.5, 0).rotateX(Math.PI)), glows[i < 4 ? 'ember' : 'beam']);
    m.rotation.x = Math.PI;
    m.position.set(0.54 * Math.cos((i * Math.PI) / 2), 0.08, 0.54 * Math.sin((i * Math.PI) / 2));
    m.visible = false;
    craft[0].group.add(m);
    return m;
  });
  const lampOf = lamps.at(-1);
  // the oil lamp in the mine cage, wherever the cage hangs
  const oil = { at: new THREE.Vector3(), colour: 'candle', power: 11, reach: 11, spread: 0, from: { level: 0 }, circuit: null, craft: true };
  lamps.push(oil);
  // what you hold in your hand, always one of the lights that burn
  const held = Object.fromEntries([['oil', 8, 17], ['candle', 3.1, 9]].map(([colour, power, reach]) => [colour, { at: new THREE.Vector3(), colour, power, reach, spread: 0, from: { level: 0 }, circuit: null, craft: true, first: true }]));
  lamps.push(...Object.values(held));
  // a small gold valley hangs over the pod's map terminal
  if (land) {
    const net = valleyNet(THREE, land, 32);
    keep(net.fill);
    const wire = new THREE.LineSegments(keep(net.wire), keep(new THREE.LineBasicMaterial({ color: GLOW.gold, toneMapped: false })));
    wire.scale.setScalar(0.48 / 1280);
    wire.position.set(0.72, 1.53, -0.28);
    wire.rotation.set(0.12, -0.85, 0, 'YXZ');
    craft[0].group.add(wire);
  }
  const blaze = createFires(THREE, { fires: [...fires, ...flares], smokes, keep, fogU });
  scene.add(blaze.group);
  for (const f of fires) for (const e of f.embers) e.visible = f.level > 0;
  // the real lights, moved to whatever burns nearest
  const burning = Array.from({ length: BURNING }, () => {
    const light = new THREE.PointLight(0xffffff, 0, 10, 2);
    scene.add(light);
    return { light, on: null, level: 0 };
  });
  // the one real headlight beam, given to the nearest car whose lamps burn
  const beam = new THREE.SpotLight(GLOW.beam, 0, 42, 0.44, 0.75, 1.5);
  scene.add(beam, beam.target);
  for (const l of lamps) Object.assign(l, { tint: new THREE.Color(GLOW[l.colour]), level: 1, share: 0 });
  const main = land?.roads?.find((r) => r.to === 'gate')?.points ?? [];
  const glow = createGlow(THREE, { lamps: lamps.filter((l) => !l.craft), ground, keep, fogU, tar: (x, z) => (main.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3.8) ? 1 : 0) });
  scene.add(glow.group);

  // the gate's stencilled name and hazard paint, the crater's scorch
  const gateSign = keep(painted(THREE, 1024, 160, (g, w, h) => stencil(g, w, h, 'SHELTER 12', { seed: 12, size: 0.56 })));
  const hazard = keep(
    painted(THREE, 512, 48, (g, w, h) => {
      for (let x = -h; x < w + h; x += 48) {
        g.fillStyle = '#b8901f';
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x + 24, h);
        g.lineTo(x + 24 + h, 0);
        g.lineTo(x + h, 0);
        g.fill();
      }
    }),
  );
  const plane = keep(new THREE.PlaneGeometry(1, 1));
  // worn painted words on a hanging board, both sides
  const lettered = (name) =>
    keep(
      painted(THREE, 1024, 160, (g, w, h) => stencil(g, w, h, WORDS[name], { seed, ...(name === 'camp' && { wear: 5, size: 0.62 }) })),
    );
  for (const m of signs) {
    const words = lettered(m.name);
    const mat = keep(fogged(new THREE.MeshStandardMaterial({ map: words, transparent: true, depthWrite: false, roughness: 0.95 }), 'place-lit'));
    for (const back of [0, 1]) {
      // a sign torn in two shows on each piece the part of its words that was there
      const [a, b] = back ? (m.part ?? [0, 1]).map((v) => 1 - v).reverse() : m.part ?? [0, 1];
      const piece = m.part ? keep(plane.clone()) : plane;
      if (m.part) for (let i = 0; i < 4; i++) piece.attributes.uv.setX(i, a + (b - a) * plane.attributes.uv.getX(i));
      const wide = m.part ? (m.long * 0.84 * 160) / 1024 : (m.w * 0.84 * 160) / 1024;
      const board = new THREE.Mesh(piece, mat);
      board.matrixAutoUpdate = false;
      board.matrix.copy(m.matrix).multiply(new THREE.Matrix4().compose(new THREE.Vector3(0, 0, back ? -0.075 : 0.006), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), back * Math.PI), new THREE.Vector3(m.w * 0.84, wide, 1)));
      m.group.add(board);
    }
  }
  const decal = (site, mat, p, s, ry = 0, rx = 0) => {
    const m = new THREE.Mesh(plane, mat);
    m.position.set(...p);
    m.scale.set(s[0], s[1], 1);
    m.rotation.set(rx, ry, 0, 'YXZ');
    at[site].group.add(m);
    return m;
  };
  decal('gate', keep(fogged(new THREE.MeshStandardMaterial({ map: gateSign, transparent: true, depthWrite: false, roughness: 0.95 }), 'place-lit')), [0, 7.2, 2.03], [5.4, 0.84]);
  decal('gate', keep(fogged(new THREE.MeshStandardMaterial({ map: hazard, transparent: true, roughness: 0.9 }), 'place-lit')), [0, 5.9, 2.02], [14.4, 0.3]);
  // over the wreck: sparks off every fire, and ash and dust that never quite settle
  const [SPARKS, ASH] = [170, 260];
  const wild = [...fires, ...flares].filter((f) => f.wild);
  const heat = wild.reduce((n, f) => n + f.size, 0) || 1;
  const spark = [];
  for (const f of wild) for (let i = 0; i < Math.round((SPARKS * f.size) / heat); i++) spark.push([f.at, r(), 0.5 + 0.9 * r(), r() * Math.PI * 2, 0.25 * f.size * (0.4 + r()), 1.6 + 1.9 * f.size]);
  const ash = Array.from({ length: ASH }, () => [(r() - 0.5) * 30, r(), (r() - 0.5) * 30, 0.02 + 0.03 * r(), r() * 6.28]);
  const cloud = (n, name, o) => {
    const g = keep(new THREE.BufferGeometry());
    const at3 = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(at3, 3));
    const points = new THREE.Points(g, keep(fogged(new THREE.PointsMaterial(o), name)));
    points.frustumCulled = false;
    scene.add(points);
    return { points, at3, g };
  };
  const sparks = cloud(spark.length, 'place-sparks', { color: GLOW.ember, size: 0.055 });
  const dust = cloud(ASH, 'place-ash', { color: 0x4a4b4e, size: 0.045, transparent: true, opacity: 0.8 });
  const crater = at.crash.group.position;

  // the kit's props, with this town's own fogged copies of their materials
  const copies = new Map();
  const tubes = [];
  const glass = (m, id) => {
    // see-through glass without three's transmission pass, which draws the whole scene twice
    if (m.transmission > 0) {
      m.transmission = 0;
      m.transparent = true;
      m.opacity = Math.min(m.opacity, 0.35);
      m.depthWrite = false;
    }
    if (/fluorescent_lights_glass/.test(m.name)) {
      m.emissive.set(GLOW.tube);
      tubes.push(m);
    }
    return m;
  };
  // a kit piece in the same banks of paint as what is built here, its photograph blurred under them
  const brushed = (m) => {
    m.defines = { ...m.defines, BANKED: '0.9' };
    if (m.normalScale) m.normalScale.multiplyScalar(0.6);
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#if defined(USE_MAP) && defined(PAINT)\n  diffuseColor *= texture2D(map, vMapUv, 1.6);\n#else\n#include <map_fragment>\n#endif');
    };
    return m;
  };
  const copy = (m, id, tone = null) => {
    const key = `${id}|${m.uuid}|${tone}`;
    if (!copies.has(key)) copies.set(key, keep(fogged(inShade(THREE, glass(brushed(m.clone()), id), shade), 'prop')));
    if (tone) copies.get(key).color.setRGB(...[tone].flat().concat(tone, tone).slice(0, 3));
    else if (WORN[id]) copies.get(key).color.setRGB(...WORN[id]);
    return copies.get(key);
  };
  let props = 0;
  const fit = fittings(THREE);
  // a place's fittings, one mesh for each of their materials
  function fitOut(k, site) {
    const tones = TONES[site.s.id];
    const under = site.s.id === 'lab';
    for (const { model, material, geometry } of joined(THREE, k, fit[site.s.id] ?? [])) {
      const m = new THREE.Mesh(keep(geometry), copy(material, model, tones[model] ?? tones.all));
      m.receiveShadow = true;
      m.castShadow = !under && !material.transparent;
      site.fitted.add(m);
    }
  }
  function upgrade(k) {
    stuff.upgrade(k);
    for (const site of sites) {
      fitOut(k, site);
      const hide = new THREE.Matrix4().makeScale(0, 0, 0);
      for (const p of PROPS[site.s.id]) {
        const [id, x, z, yaw = 0, scale = 1, y = 0, tilt = 0] = p;
        const o = k.model(id);
        if (!o) continue;
        o.position.set(x, y, z);
        o.rotation.set(tilt, yaw, 0, 'YXZ');
        o.scale.setScalar(scale);
        o.userData.prop = id;
        o.userData.site = site.s.id;
        o.traverse((m) => {
          if (m.isMesh) (m.material = copy(m.material, id)), (m.castShadow = m.receiveShadow = true);
        });
        (BIG.has(id) ? site.big : site.detail).add(o);
        if (!site.roofed[PROPS[site.s.id].indexOf(p)] && !BARE.test(id)) site.snowy.push(o);
        const i = site.solid.indexOf(p);
        if (i >= 0) site.stand.setMatrixAt(i, hide);
        props++;
      }
      site.stand.instanceMatrix.needsUpdate = true;
    }
  }

  // lays snow on the props that stand open to the sky, one heap of them at a time
  function* settleOnProps() {
    for (const site of sites) {
      const laid = [];
      const left = [...site.snowy];
      const home = new THREE.Matrix4().copy(site.group.matrixWorld).invert();
      const under = (a, b) => {
        const p = new THREE.Vector3(a, 0, b).applyMatrix4(site.group.matrixWorld);
        return ground(p.x, p.z) - site.group.position.y;
      };
      while (left.length) {
        const heap = [left.pop()];
        for (let i = 0; i < heap.length; i++) for (let j = left.length - 1; j >= 0; j--) if (heap[i].position.distanceTo(left[j].position) < 1.4) heap.push(...left.splice(j, 1));
        const parts = [];
        for (const o of heap) {
          o.updateWorldMatrix(true, true);
          o.traverse((m) => {
            if (!m.isMesh || m.material.transparent) return;
            const g = m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(home, m.matrixWorld));
            const p = g.attributes.position;
            const position = p.array instanceof Float32Array && !p.isInterleavedBufferAttribute ? p.array : Float32Array.from({ length: p.count * 3 }, (_, i) => [p.getX, p.getY, p.getZ][i % 3].call(p, Math.floor(i / 3)));
            parts.push({ layer: 'main', kind: 'prop', position, index: g.index?.array ?? Uint32Array.from({ length: p.count }, (_, i) => i) });
            g.dispose();
          });
        }
        const snow = drape(parts, { ground: under, seed: laid.length * 7 });
        if (snow) laid.push(snow);
        yield;
      }
      if (!laid.length) continue;
      const join = (key, Kind) => {
        const out = new Kind(laid.reduce((n, l) => n + l[key].length, 0));
        let at = 0;
        let base = 0;
        for (const l of laid) {
          out.set(key === 'index' ? l.index.map((v) => v + base) : l[key], at);
          at += l[key].length;
          base += l.deep.length;
        }
        return out;
      };
      const part = { layer: 'main', kind: 'blanket', position: join('position', Float32Array), normal: join('normal', Float32Array), uv: join('uv', Float32Array), deep: join('deep', Float32Array), low: join('low', Float32Array), index: join('index', Uint32Array), sphere: [0, 0, 0, site.s.r * 1.6] };
      for (const m of [...stuff.make({ parts: [part], count: {} }).main.children]) site.detail.add(m);
      yield;
    }
  }
  // lets everything snow can lie on be drawn from above, on that layer
  function tops(layer) {
    for (const x of [...sites, ...extras, ...pits, ...craft])
      x.group.traverse((m) => {
        if (m.isMesh && m.castShadow && !m.material.transparent) m.layers.enable(layer);
      });
  }

  // moves the four real lights to whatever burns brightest from pos, fading a light out before it moves
  let last = null;
  const near = [];
  function shine(pos, s, still, pulse) {
    const dt = last === null || still ? 9 : Math.min(0.1, Math.max(0, s - last));
    last = s;
    near.length = 0;
    let [lead, best] = [null, 0];
    for (const l of lamps) {
      const d = Math.hypot(l.at.x - pos[0], l.at.z - pos[2]);
      const k = l.level;
      l.share = 0;
      if (l.beam) {
        const v = (l.beam * k) / (d + 12);
        if (d < 150 && v > best) [lead, best] = [l, v];
        continue;
      }
      if (d < 130 + l.reach && k > 0.02) near.push([l.first ? Infinity : (l.power * k) / (d + 6) ** 1.6, l]);
    }
    near.sort((a, b) => b[0] - a[0]);
    const want = new Set(near.slice(0, BURNING).map((n) => n[1]));
    for (const b of burning) if (want.has(b.on)) want.delete(b.on);
    const chosen = new Set(near.slice(0, BURNING).map((n) => n[1]));
    for (const b of burning) {
      if (!chosen.has(b.on)) {
        b.level = Math.max(0, b.level - dt * 4);
        if (b.level > 0 && b.on) {
          b.light.intensity = b.on.power * b.level * b.on.level;
          continue;
        }
        const [next] = want;
        b.on = next ?? null;
        if (!next) {
          b.light.intensity = 0;
          continue;
        }
        want.delete(next);
        b.light.color.setHex(GLOW[next.colour]);
        b.light.position.copy(next.at);
        b.light.distance = next.reach;
      }
      b.level = Math.min(1, b.level + dt * 3);
      const waver = still ? 1 : 0.84 + 0.1 * Math.sin(s * 11 + b.on.at.x) + 0.08 * Math.sin(s * 17.3 + b.on.at.z);
      b.light.position.copy(b.on.at);
      b.light.intensity = b.on.power * b.level * b.on.level * (b.on.fire ? waver * pulse : 1);
    }
    for (const b of burning) if (b.on) b.on.share = b.level;
    beam.intensity = lead ? 150 * lead.beam * lead.level * Math.min(1, (150 - Math.hypot(lead.at.x - pos[0], lead.at.z - pos[2])) / 25) : 0;
    if (lead) {
      beam.color.copy(lead.tint);
      beam.position.copy(lead.at);
      beam.target.position.copy(lead.at).add(lead.dir);
      beam.target.updateMatrixWorld();
    }
  }

  const drawn = [];
  // draws a structure's big pieces as fine as its distance d from its edge asks for
  // what a hill stands before is not drawn: a few things looked at each frame, all of them after a jump
  const hiding = { turn: 0, at: null, list: [...sites, ...extras] };
  // the heap that showed last is looked at first
  function hidden(x, pos) {
    for (let i = -1; i < x.heaps.length; i++) {
      const h = i < 0 ? x.shown : x.heaps[i];
      if (!h || behind(land.height, pos, h, { lift: 2 })) continue;
      x.shown = h;
      return false;
    }
    return true;
  }
  // too far into the fog for its brightest lamp to come through
  function lost(x, pos, air) {
    const d = Math.hypot(pos[0] - x.s.x, pos[2] - x.s.z) - x.s.r;
    return d > 60 && Math.max(through(pos[1], x.group.position.y, d, air), through(pos[1], x.heaps[0].top, d, air)) < FAINT;
  }
  function hide(pos, air) {
    if (!land) return;
    const { list, at } = hiding;
    const all = !at || Math.hypot(pos[0] - at[0], pos[2] - at[2]) > 8;
    hiding.at = [...pos];
    for (let n = all ? list.length : Math.ceil(list.length / 24); n > 0; n--) {
      const x = list[hiding.turn++ % list.length];
      x.hid = hidden(x, pos);
    }
    for (const x of list) x.group.visible = !x.hid && !(air && lost(x, pos, air));
  }
  const detail = (x, d) => {
    const n = d < 45 ? 0 : d < 130 ? 1 : d < 330 ? 2 : 3;
    if (x.lod === n) return;
    x.lod = n;
    for (const m of x.main.children) {
      if (m.userData.lod) m.geometry = m.userData.lod[n];
      // dark glass is lost on dark walls from across a valley
      if (m.userData.unlit) m.visible = n < 3;
    }
  };
  return {
    stuff,
    lettered,
    // hangs the mine cage's burning lamp at p, or puts it out
    // stands the light in your hand at [x, y, z]: { colour, power, reach, level }, or none
    hold(light, at) {
      for (const [colour, l] of Object.entries(held)) {
        const on = light?.colour === colour;
        l.from.level = on ? light.level : 0;
        if (on) (Object.assign(l, { power: light.power, reach: light.reach }), l.at.set(...at));
      }
    },
    oil(p = null, level = 1) {
      oil.from.level = p ? level : 0;
      if (p) oil.at.copy(p);
    },
    // how much of the cellar's lamplight gets out to where you are, 0..1
    cellar(level) {
      cellarLit.level = level;
    },
    upgrade,
    settleOnProps,
    tops,
    // the pod: { x, z, yaw } on the ground, how high it still is, how far it leans forward and sideways, how far its hatch is down and its engines burn; null puts it away
    pod(o) {
      const [body, plate, bed] = craft;
      body.group.visible = plate.group.visible = Boolean(o);
      bed.group.visible = Boolean(o) && !o.fall;
      thrust.level = o?.burn ?? 0;
      if (!o) return;
      bed.group.position.set(o.x, ground(o.x, o.z) - 0.04, o.z);
      bed.group.rotation.set(0, o.yaw, 0);
      bed.group.updateMatrixWorld(true);
      body.group.position.set(o.x, o.y + (o.fall ?? 0), o.z);
      body.group.rotation.set(-(o.lean ?? 0), o.yaw, o.roll ?? 0, 'YXZ');
      body.group.updateMatrixWorld(true);
      plate.group.matrixAutoUpdate = false;
      plate.group.matrix.copy(body.group.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(...hatchPlate.hinge())).multiply(new THREE.Matrix4().makeRotationX(-1.72 * (o.hatch ?? 0)));
      plate.group.updateMatrixWorld(true);
      for (const a of aboard) a.l.at.copy(a.home).applyMatrix4(body.group.matrixWorld);
      lampOf.at.set(o.x, o.y + (o.fall ?? 0) - 6, o.z);
      jets.forEach((j, i) => {
        j.visible = thrust.level > 0.02;
        j.scale.set(1, (i < 4 ? 2.6 : 1.5) * thrust.level * (0.8 + 0.3 * r()), 1);
      });
    },
    // every fire: where it stands, and whether it starts out or waits to be built
    hearths: fires.map((f) => ({ x: f.at.x, z: f.at.z, wild: f.wild, out: !f.wild && !f.it.pit, pit: Boolean(f.it.pit) })),
    // ground that has thawed for good: [{ x, z, r }]
    bare,
    // the stacks of firewood
    wood,
    // sets how high fire i burns, 0 out to 1; to stands it at a new [x, z]; gone 0..1: how far the snow has taken its ashes
    fire(i, level, to = null, gone = 0) {
      const f = fires[i];
      if (f.it.pit && gone !== (f.gone ?? 0) && !to) {
        f.group.position.y -= 0.4 * (gone - (f.gone ?? 0));
        f.group.visible = gone < 1;
        f.group.updateMatrixWorld(true);
      }
      f.gone = gone;
      if (to) {
        Object.assign(f.it, { x: to[0], z: to[1] });
        const was = f.group.matrixWorld.clone().invert();
        stand(f.group, f.it);
        const move = was.premultiply(f.group.matrixWorld);
        for (const l of lamps) if (l.from === f) l.at.applyMatrix4(move);
        f.at.applyMatrix4(move);
        f.group.visible = true;
      } else if (Math.abs(level - f.level) < 0.004 && level > 0 === f.level > 0) return;
      f.level = level;
      for (const e of f.embers) e.visible = level > 0;
      blaze.refresh();
    },
    get stats() {
      return { props, fitted: sites.reduce((n, x) => n + (x.fitted.visible ? x.fitted.children.length : 0), 0), sign: SIGN, lights: burning.length, pod: craft[0].group.visible, lamps: lamps.length, fires: fires.length + flares.length, smokes: smokes.filter((q) => !q.dark).length, extras: extras.length, parts: { ...stuff.count }, drawn: [...drawn], hid: hiding.list.filter((x) => !x.group.visible).map((x) => x.s.id), floor: sites.map((x) => x.group.position.y) };
    },
    // per frame: near places show their props; the lab's power stutters and the pod smoulders unless still
    update(pos, s, still, em, go = null, { night = 1, thick = 0.3, fresh = 1, closer = 1, air = null } = {}) {
      drawn.length = 0;
      hide(pos, air);
      stuff.shelter(roomNear(pos[0], pos[2], ground));
      for (const site of sites) {
        const d = Math.hypot(pos[0] - site.s.x, pos[2] - site.s.z);
        site.detail.visible = d < site.s.r + DETAIL;
        site.big.visible = d < FAR;
        site.fitted.visible = d < site.s.r + FITTED;
        site.fine.visible = d < site.s.r + FINE;
        site.main.visible = d < SIGHT;
        detail(site, (d - site.s.r) / closer);
        if (site.detail.visible) drawn.push(site.s.id);
      }
      for (const x of craft) (x.fine.visible = true), detail(x, Math.hypot(pos[0] - x.group.position.x, pos[2] - x.group.position.z) / closer);
      for (const x of [...extras, ...pits]) {
        const d = Math.hypot(pos[0] - x.s.x, pos[2] - x.s.z);
        x.fine.visible = d < x.s.r + FINE;
        x.main.visible = d < (x.s.tall ? 1100 : x.s.r < 9 ? 300 : 420) + x.s.r;
        detail(x, (d - x.s.r + (x.s.coarse ?? 0)) / closer);
      }
      const f = still ? 1 : stutter(s);
      const woken = still ? 0 : awake(em);
      for (const c of circuits) {
        c.level = still ? 1 : power(c.seed, s, em) * (c.lab ? f : 1);
        stuff.glaze(c, c.level, woken);
        if (c.lab) flick.value = Math.min(1.3, c.level);
      }
      // the searchlights turn slowly from side to side
      if (!still) for (const l of lamps) if (l.sweep) l.dir.copy(l.sweep.from).applyAxisAngle(UP, l.sweep.by * Math.sin(s * 0.23 + l.at.x));
      stuff.pulse.value = still ? 0.9 : s % 6283;
      beat.level = still ? 0.85 : 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(s * 1.5 - 0.5)) ** 2;
      for (const l of lamps) l.level = (l.from?.level ?? 1) * (l.circuit?.level ?? 1) * (l.sleeps ? woken : 1);
      for (const m of tubes) m.emissiveIntensity = flick.value < 0.8 ? 0.1 : 1.2;
      const pulse = still ? 1 : 0.8 + 0.2 * Math.sin(s * 2.1) * Math.sin(s * 3.3 + 1);
      shine(pos, s, still, pulse);
      glow.update(night, thick, fresh);
      blaze.update(s, still, go);
      glows.ember.color.setHex(GLOW.ember).multiplyScalar(0.85 + 0.15 * pulse);
      const by = Math.hypot(pos[0] - crater.x, pos[2] - crater.z) < 160;
      sparks.points.visible = dust.points.visible = by;
      if (by) {
        const [gx, gz] = go ?? [0, 0];
        spark.forEach(([o, a, v, t, w, high], i) => {
          const k = (a + s * v * 0.3) % 1;
          sparks.at3.set([o.x + Math.cos(t + k * 4) * w * (0.3 + k) + gx * k * k * 0.8, o.y + 0.2 + k * high, o.z + Math.sin(t + k * 5) * w * (0.3 + k) + gz * k * k * 0.8], i * 3);
        });
        ash.forEach(([x, a, z, v, t], i) => {
          const k = (a + s * v) % 1;
          const [px, pz] = [(((x + gx * s * 0.25 + Math.sin(s * 0.4 + t)) % 30) + 45) % 30, (((z + gz * s * 0.25 + Math.cos(s * 0.33 + t)) % 30) + 45) % 30];
          dust.at3.set([crater.x + px - 15, crater.y + 7 * (1 - k), crater.z + pz - 15], i * 3);
        });
        sparks.g.attributes.position.needsUpdate = dust.g.attributes.position.needsUpdate = true;
      }
    },
    dispose() {
      sites.forEach((x) => {
        x.group.traverse((m) => m.isInstancedMesh && m.dispose());
        scene.remove(x.group);
      });
      [...extras, ...pits, ...craft].forEach((x) => scene.remove(x.group));
      burning.forEach((b) => scene.remove(b.light));
      scene.remove(beam, beam.target, glow.group);
      glow.dispose();
      scene.remove(blaze.group, sparks.points, dust.points);
    },
  };
}

// the lab's failing power: steady, with a stuttering burst every few seconds
function stutter(s) {
  if (s % 3.7 > 0.5) return 1;
  const k = Math.floor(s * 14);
  return Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1 < 0.55 ? 0.25 : 1;
}

// the lab's inner walls: lit only by the red line, brightest at its height
function insideGlow(material, flick, much = 1) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (sh, r) => {
    before?.call(material, sh, r);
    sh.uniforms.uFlick = flick;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vHigh = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHigh;\nuniform float uFlick;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  float grain = 0.35 + 0.65 * (diffuseColor.r / max(diffuse.r, 1e-4));\n  totalEmissiveRadiance += vec3(1.0, 0.012, 0.004) * (0.42 * exp(-abs(vHigh - 1.0) * 2.4) + 0.025) * grain * uFlick * ${much.toFixed(3)};`);
  };
  return material;
}
