// The few pieces of three's maths the forge needs, so a worker can build without three

export class Vector3 {
  constructor(x = 0, y = 0, z = 0) {
    this.set(x, y, z);
  }
  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
  normalize() {
    const l = Math.hypot(this.x, this.y, this.z) || 1;
    return this.set(this.x / l, this.y / l, this.z / l);
  }
  applyMatrix4({ elements: e }) {
    const { x, y, z } = this;
    return this.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
  }
  toArray() {
    return [this.x, this.y, this.z];
  }
}

export class Euler {
  constructor(x = 0, y = 0, z = 0) {
    this.set(x, y, z);
  }
  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }
}

export class Quaternion {
  constructor(x = 0, y = 0, z = 0, w = 1) {
    Object.assign(this, { x, y, z, w });
  }
  // always in the order YXZ
  setFromEuler({ x, y, z }) {
    const [c1, c2, c3] = [x, y, z].map((a) => Math.cos(a / 2));
    const [s1, s2, s3] = [x, y, z].map((a) => Math.sin(a / 2));
    return Object.assign(this, { x: s1 * c2 * c3 + c1 * s2 * s3, y: c1 * s2 * c3 - s1 * c2 * s3, z: c1 * c2 * s3 - s1 * s2 * c3, w: c1 * c2 * c3 + s1 * s2 * s3 });
  }
  // turns unit vector a onto unit vector b
  setFromUnitVectors(a, b) {
    let w = a.x * b.x + a.y * b.y + a.z * b.z + 1;
    let v;
    if (w < 1e-8) {
      w = 0;
      v = Math.abs(a.x) > Math.abs(a.z) ? [-a.y, a.x, 0] : [0, -a.z, a.y];
    } else v = [a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x];
    const l = Math.hypot(...v, w);
    return Object.assign(this, { x: v[0] / l, y: v[1] / l, z: v[2] / l, w: w / l });
  }
  // this turn, then q before it
  premultiply(q) {
    const { x: ax, y: ay, z: az, w: aw } = q;
    const { x: bx, y: by, z: bz, w: bw } = this;
    return Object.assign(this, { x: ax * bw + aw * bx + ay * bz - az * by, y: ay * bw + aw * by + az * bx - ax * bz, z: az * bw + aw * bz + ax * by - ay * bx, w: aw * bw - ax * bx - ay * by - az * bz });
  }
}

export class Matrix4 {
  constructor() {
    this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  }
  clone() {
    const m = new Matrix4();
    m.elements = [...this.elements];
    return m;
  }
  multiply({ elements: b }) {
    const a = this.elements;
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    this.elements = o;
    return this;
  }
  makeTranslation(x, y, z) {
    this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
    return this;
  }
  compose(p, { x, y, z, w }, s) {
    const [xx, yy, zz, xy, xz, yz, wx, wy, wz] = [2 * x * x, 2 * y * y, 2 * z * z, 2 * x * y, 2 * x * z, 2 * y * z, 2 * w * x, 2 * w * y, 2 * w * z];
    this.elements = [(1 - yy - zz) * s.x, (xy + wz) * s.x, (xz - wy) * s.x, 0, (xy - wz) * s.y, (1 - xx - zz) * s.y, (yz + wx) * s.y, 0, (xz + wy) * s.z, (yz - wx) * s.z, (1 - xx - yy) * s.z, 0, p.x, p.y, p.z, 1];
    return this;
  }
}

class Attribute {
  constructor(array, itemSize) {
    this.array = array;
    this.itemSize = itemSize;
    this.count = array.length / itemSize;
  }
}
export class Float32BufferAttribute extends Attribute {
  constructor(a, n) {
    super(new Float32Array(a), n);
  }
}
export class Uint32BufferAttribute extends Attribute {
  constructor(a, n) {
    super(new Uint32Array(a), n);
  }
}
export class Uint16BufferAttribute extends Attribute {
  constructor(a, n) {
    super(new Uint16Array(a), n);
  }
}

export class BufferGeometry {
  attributes = {};
  index = null;
  boundingSphere = null;
  setAttribute(name, a) {
    this.attributes[name] = a;
    return this;
  }
  setIndex(a) {
    this.index = a;
    return this;
  }
  computeBoundingSphere() {
    this.boundingSphere = sphereOf(this.attributes.position.array);
  }
}

// the sphere round a list of points, about the middle of their box
export function sphereOf(p) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i++) {
    const k = i % 3;
    if (p[i] < lo[k]) lo[k] = p[i];
    if (p[i] > hi[k]) hi[k] = p[i];
  }
  const center = new Vector3(...lo.map((v, k) => (v + hi[k]) / 2));
  let most = 0;
  for (let i = 0; i < p.length; i += 3) most = Math.max(most, (p[i] - center.x) ** 2 + (p[i + 1] - center.y) ** 2 + (p[i + 2] - center.z) ** 2);
  return { center, radius: Math.sqrt(most) };
}
