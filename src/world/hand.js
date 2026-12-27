// The right hand of the project's character model: its pieces on their joints, and the joints that close it round what it holds

// half a finger's thickness, metres
export const SOLID = 0.0115;
// what it can hold: how thick, how far along the hand and off the palm its middle lies, and how far out the thumb closes over it
export const GRIPS = { candle: { r: 0.029, y: 0.1, thumb: 0.041 }, bail: { r: 0.0075, y: 0.104, thumb: 0.037 }, loose: { r: 0.036, y: 0.092, thumb: 0.05 } };
const BEND = [1.45, 1.75, 1.25];

const bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;

// the file's pieces as arrays, with what lies behind the wrist told apart
export async function loadHand(url = 'Assets/World/models/hand/hand.json') {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`hand ${res.status}`);
  const file = await res.json();
  const parts = [];
  for (const q of file.parts) {
    const position = Float32Array.from(new Int16Array(bytes(q.p)), (v) => v * file.unit);
    const normal = Float32Array.from(new Int8Array(bytes(q.n)), (v) => v / 127);
    const index = new Uint16Array(bytes(q.i));
    if (q.bone !== 'palm') {
      parts.push({ bone: q.bone, kind: q.kind, position, normal, index });
      continue;
    }
    const [palm, arm] = [[], []];
    for (let i = 0; i < index.length; i += 3) {
      const y = (position[index[i] * 3 + 1] + position[index[i + 1] * 3 + 1] + position[index[i + 2] * 3 + 1]) / 3;
      (y < 0.004 || q.kind === 'steel' ? arm : palm).push(index[i], index[i + 1], index[i + 2]);
    }
    for (const [bone, list] of [['palm', palm], ['arm', arm]]) if (list.length) parts.push({ bone, kind: q.kind, position, normal, index: Uint16Array.from(list) });
  }
  return { bones: { ...file.bones, arm: { at: [0, 0, 0], tip: [0, -0.24, 0], up: 'palm' } }, parts };
}

// data: loadHand's; mats: { white, black, steel, glow }. The group's origin is the wrist, fingers along +y, the thumb at +x, the palm facing +z
export function createHand(THREE, data, mats) {
  const bones = {};
  const owned = [];
  const need = (id) => {
    if (bones[id]) return bones[id];
    const { at, up } = data.bones[id];
    const g = (bones[id] = new THREE.Group());
    const over = up ? data.bones[up].at : [0, 0, 0];
    g.position.set(at[0] - over[0], at[1] - over[1], at[2] - over[2]);
    if (up) need(up).add(g);
    return g;
  };
  Object.keys(data.bones).forEach(need);
  for (const q of data.parts) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(q.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(q.normal, 3));
    g.setIndex(new THREE.BufferAttribute(q.index, 1));
    owned.push(g);
    const mesh = new THREE.Mesh(g, mats[q.kind]);
    mesh.frustumCulled = false;
    bones[q.bone].add(mesh);
  }
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const reach = (id) => {
    const { at, tip } = data.bones[id];
    return [tip[0] - at[0], tip[1] - at[1], tip[2] - at[2]];
  };
  const middle = ({ r, y }) => [y, r + SOLID];
  // one finger closing joint by joint until it lies on the thing's skin
  function curl(f, hold) {
    const [cy, cz] = middle(hold);
    const skin = hold.r + SOLID;
    let [y, z] = [data.bones[`${f}1`].at[1], 0];
    let a = 0;
    for (let k = 1; k <= 3; k++) {
      const l = Math.hypot(...reach(`${f}${k}`));
      const at = (q) => [y + l * Math.cos(q), z + l * Math.sin(q)];
      const off = (q) => Math.hypot(at(q)[0] - cy, at(q)[1] - cz);
      const mid = (q) => Math.hypot(y + (l / 2) * Math.cos(q) - cy, z + (l / 2) * Math.sin(q) - cz);
      let best = 0;
      for (let q = 0; q <= BEND[k - 1]; q += 0.01) if (mid(a + q) >= skin * 0.86 && off(a + q) >= skin * 0.96) best = q;
        else if (q > 0.02) break;
      a += best;
      bones[`${f}${k}`].rotation.x = best;
      [y, z] = at(a);
    }
  }
  // the thumb coming round the other way, over the fingers' tips
  function close(hold) {
    const [cy, cz] = middle(hold);
    const w = [[0.05, -0.98, -0.1], [0.05, -0.72, 0.7], [0.042, -0.12, 0.99]].map(([x, u, v]) => [x, cy + u * hold.thumb, cz + v * hold.thumb]);
    const whole = new THREE.Quaternion();
    const base = new THREE.Vector3(...data.bones.t1.at);
    for (let k = 1; k <= 3; k++) {
      const rest = reach(`t${k}`);
      const l = Math.hypot(...rest);
      from.set(...rest).normalize();
      to.set(...w[k - 1]).sub(base).normalize();
      const next = base.clone().addScaledVector(to, l);
      turned.setFromUnitVectors(from, to);
      bones[`t${k}`].quaternion.copy(whole.clone().invert().multiply(turned));
      whole.copy(turned);
      base.copy(next);
    }
  }
  return {
    group: bones.palm,
    bones,
    // closes it on something of GRIPS
    grip(id) {
      for (const f of ['a', 'b', 'c']) curl(f, GRIPS[id]);
      close(GRIPS[id]);
    },
    // where the middle of the thing held lies, from the wrist
    axis(id) {
      const [y, z] = middle(GRIPS[id]);
      return new THREE.Vector3(0, y, z);
    },
    // a point along a joint's length, from the wrist when the hand stands at the origin
    tip: (id, t = 1) => bones[id].localToWorld(new THREE.Vector3(...reach(id).map((v) => v * t))),
    dispose() {
      owned.forEach((g) => g.dispose());
    },
  };
}
