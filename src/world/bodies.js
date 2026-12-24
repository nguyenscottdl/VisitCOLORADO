// Worker robots, dead: a domed head with a dark visor, a split shell of a chest, thin jointed limbs; thrown down, hung up or half swallowed

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const SHELL = [['hull', 0.9], ['hull', 0.62], ['hull', 0.78], ['steel', 0.85], ['armour', 0.75], ['rust', 0.8]];
// the giants' shells have burnt black
const BURNT = [['char', 1.5], ['iron', 1.1], ['armour', 0.55], ['obsidian', 1.7]];

// one robot, its middle at p and turned by rot; size 1 is a person's; whole false leaves the chest and up, trailing cable; lit keeps its eye burning; reach is how far its arms are thrown out, 0..1
export function body(f, p, rot, { size = 1, whole = true, lit = false, reach = 0.5 } = {}) {
  const { r, jit } = f;
  const k = size;
  const kinds = k > 3 ? BURNT : SHELL;
  const [shell, tone] = kinds[Math.floor(r() * kinds.length)];
  const s = (...q) => q.map((v) => v * k);
  const big = size > 3;
  f.within(p, rot, () => {
    f.mark('body', [0, 0, 0], { size });
    // chest: two shells round a dark middle, one of them often gone
    f.block('iron', s(0, 0.02, 0), s(0.2, 0.34, 0.13), [0, 0, 0], { bevel: 0.03 * k, tone: 1.3 });
    if (!big) f.stone(shell, s(0, 0.08, 0.02), s(0.36, 0.3, 0.24), [jit(0.1), 0, jit(0.1)], { round: 0.55, n: 3, rough: 0.03, tone });
    else {
      // a giant's chest has burst: ribs bent open round what still burns in it
      for (const q of [-1, 1]) for (let i = 0; i < 6; i++) {
        const y = 0.2 - i * 0.062;
        const w = 0.21 - 0.012 * Math.abs(i - 2);
        f.tube(i % 3 ? shell : 'steel', [s(0, y + 0.02, -0.1), s(q * w * 0.8, y + 0.03, -0.06), s(q * w, y, 0.05), s(q * (w * 0.75 + 0.05 * r()), y - 0.03 + jit(0.02), 0.15 + 0.06 * r())], [0.03 * k, 0.034 * k, 0.026 * k, 0.012 * k], 8, { tone });
      }
      f.stone(shell, s(-0.02, 0.17, -0.06), s(0.46, 0.2, 0.2), [0, 0, jit(0.1)], { round: 0.4, n: 6, rough: 0.08, tone });
      for (let i = 0; i < 6; i++) f.within(s(jit(0.1), 0.02 + jit(0.12), 0.072), [0, 0, jit(1.5)], () => f.flat(r() < 0.75 ? 'glow:vein' : 'glow:circuit', [[-0.05 * k, -0.007 * k], [0.05 * k, -0.007 * k], [0.05 * k, 0.007 * k], [-0.05 * k, 0.007 * k]], { id: r(), run: (c) => c[0] }));
      for (let i = 0; i < 9; i++) f.tube(i % 4 ? 'rubber' : 'copper', [s(jit(0.1), 0.05 + jit(0.1), 0.06), s(jit(0.2), -0.12, 0.2 + 0.1 * r()), s(jit(0.26), -0.4 - 0.5 * r(), 0.1 + 0.1 * r())], [0.014 * k, 0.012 * k, 0.008 * k], 6, { cap: false, tone: 1.3 });
    }
    if (!big && r() < 0.6) f.stone(shell, s(0, -0.13, 0.03), s(0.27, 0.16, 0.19), [jit(0.3), 0, jit(0.2)], { round: 0.5, n: big ? 5 : 2, rough: 0.05, tone: tone * 0.85 });
    if (r() < 0.45) for (let i = 0; i < 3; i++) f.tube('rubber', [s(jit(0.08), 0.02, 0.1), s(jit(0.16), -0.1 - 0.1 * r(), 0.2 + 0.08 * r()), s(jit(0.22), -0.3 - 0.2 * r(), 0.14)], 0.013 * k, 5, { cap: false, tone: 1.4 });
    // head, dropped to one side
    const nod = [jit(0.7) + 0.25, jit(0.8), jit(0.6)];
    f.tube('rubber', [s(0, 0.2, 0), s(0, 0.3, 0.01)], 0.042 * k, 7);
    f.within(s(0, 0.3, 0.01), nod, () => {
      if (!big) f.stone(shell, s(0, 0.14, 0), s(0.29, 0.28, 0.29), [0, 0, 0], { round: 0.92, n: 4, rough: 0.015, tone: tone * 1.1 });
      else {
        // the shell of its head is broken away to the machine under it
        const hole = [r() * TAU, 0.5 + 0.5 * r()];
        for (const flip of [false, true]) f.sheet(shell, (u, v) => {
          const [a, b] = [u * TAU, v * Math.PI];
          const q = (flip ? 0.138 : 0.146) * k;
          return [q * Math.sin(b) * Math.sin(a), 0.14 * k + q * Math.cos(b), q * Math.sin(b) * Math.cos(a) * 1.02];
        }, 26, 18, { w: 0.9 * k, d: 0.45 * k, flip, tone: tone * 1.15, skip: (u, v) => {
          const [a, b] = [u * TAU, v * Math.PI];
          return Math.hypot(Math.sin(a - hole[0]) * Math.sin(b) + (Math.cos(a - hole[0]) < 0 ? 2 : 0), b - hole[1] - 0.3) < 0.5 + 0.13 * Math.sin(a * 5 + b * 7) || (Math.cos(a) > 0.45 && Math.abs(b - 1.72) < 0.34);
        } });
        f.stone('iron', s(0, 0.13, -0.005), s(0.22, 0.22, 0.23), [0, 0, 0], { round: 0.7, n: 6, rough: 0.09, tone: 1.4 });
        for (let i = 0; i < 6; i++) f.tube('copper', Array.from({ length: 5 }, (_, j) => s(jit(0.1), 0.06 + j * 0.045, 0.09 + jit(0.03))), 0.006 * k, 5, { cap: false });
      }
      f.stone('obsidian', s(0, 0.125, 0.055), s(0.25, 0.15, 0.2), [0, 0, 0], { round: 0.8, n: big ? 6 : 3, rough: 0.01, tone: 1.3 });
      for (const q of [-1, 1]) f.tube('steel', [s(q * 0.13, 0.13, 0), s(q * 0.165, 0.13, 0)], 0.055 * k, 8, { tone: 0.8 });
      // what is left of its eyes
      if (lit) {
        const [w, h] = [0.056 * k, 0.012 * k];
        for (const q of [-1, 1]) if (q > 0 || r() < 0.6) f.within(s(q * 0.055, 0.13, 0.158), [0, q * 0.25, jit(0.3)], () => f.flat('glow:vein', [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], { id: r(), run: (c) => c[0] }));
      }
    });
    // limbs: shoulder or hip, joint, end
    const limb = (from, way, l, fat, hand) => {
      const [a, b] = [way, [way[0] * 0.4 + jit(0.9), way[1] * 0.5 + jit(0.7), way[2] * 0.4 + jit(0.9)]].map((v) => {
        const m = Math.hypot(...v) || 1;
        return v.map((c) => c / m);
      });
      const mid = from.map((c, i) => c + a[i] * l * 0.5);
      const end = mid.map((c, i) => c + b[i] * l * 0.5);
      f.stone('iron', s(...from), s(fat * 2.7, fat * 2.7, fat * 2.7), [0, 0, 0], { round: 1, n: 2, tone: 1.3 });
      f.tube(shell, [s(...from), s(...mid)], [fat * k, fat * 0.72 * k], big ? 9 : 6, { tone });
      f.stone('iron', s(...mid), s(fat * 2.3, fat * 2.3, fat * 2.3), [0, 0, 0], { round: 1, n: 2, tone: 1.2 });
      f.tube(r() < 0.3 ? 'iron' : shell, [s(...mid), s(...mid.map((c, i) => mix(c, end[i], 0.4))), s(...end)], [fat * 0.7 * k, fat * 0.95 * k, fat * 0.62 * k], big ? 9 : 6, { tone: tone * 0.92 });
      if (!hand) return f.stone('iron', s(...end.map((c, i) => c + b[i] * 0.02)), s(0.1, 0.08, 0.16), [b[1], Math.atan2(b[0], b[2]), 0], { round: 0.4, n: 2, tone: 1.4 });
      for (let i = 0; i < 4; i++) {
        const w = b.map((c) => c + jit(0.55));
        const u = b.map((c) => c * 0.8 + jit(0.9));
        const q = end.map((c, j) => c + w[j] * 0.055);
        f.tube('iron', [s(...end), s(...q), s(...q.map((c, j) => c + u[j] * 0.05))], [0.016 * k, 0.014 * k, 0.006 * k], 5, { tone: 1.7 });
      }
    };
    for (const q of [-1, 1]) if (r() < 0.93) limb([q * 0.2, 0.17, 0], [q * mix(0.35, 1, reach) + jit(0.3), mix(-1, 0.9, reach * r()) + jit(0.3), 0.2 + jit(0.7)], 0.56, 0.034, true);
    if (whole) {
      f.block('steel', s(0, -0.24, 0), s(0.22, 0.12, 0.15), [0, 0, jit(0.2)], { bevel: 0.03 * k, tone: 0.8 });
      for (const q of [-1, 1]) if (r() < 0.93) limb([q * 0.09, -0.29, 0], [q * 0.25 + jit(0.45), -1 + 0.8 * r(), jit(0.9)], 0.66, 0.042, false);
    } else for (let i = 0; i < 7; i++) {
      const [x, z] = [jit(0.08), jit(0.06)];
      f.tube(i % 2 ? 'rubber' : 'copper', [s(x, -0.12, z), s(x + jit(0.1), -0.32, z + jit(0.1)), s(x + jit(0.25), -0.5 - 0.35 * r(), z + jit(0.25))], [0.018 * k, 0.014 * k, 0.008 * k], 5, { tone: 1.2 });
    }
  });
}

// a drift of them against something at the origin's middle: n heaped from r0 out to r1 metres, high metres up it, with the scrap between; skip(x, z) leaves the way free
export function heap(f, { n, r0, r1, high, skip = () => false }) {
  const { r, jit } = f;
  const lie = (q) => high * Math.max(0, 1 - (q - r0) / (r1 - r0)) ** 1.6;
  const spot = () => {
    const a = r() * TAU;
    const q = r0 - 0.6 + (r1 - r0) * r() ** 1.5;
    return [q * Math.sin(a), q, q * Math.cos(a), a];
  };
  // what they lie on: a bank of crushed metal
  f.sheet('scrap', (u, v) => {
    const [a, q] = [u * TAU, r0 - 1.5 + v * (r1 - r0 + 2)];
    const [x, z] = [q * Math.sin(a), q * Math.cos(a)];
    // crumpled: every patch at a height of its own
    const step = Math.sin(Math.floor(x * 1.1 + 0.6 * z) * 12.9 + Math.floor(z * 1.2 - 0.5 * x) * 7.7);
    const y = lie(q) * (0.45 + 0.75 * f.lump(x * 0.6 + 40, z * 0.6 + 40)) + (0.32 * step + 0.6 * f.lump(x * 1.7 + 9, z * 1.7 + 9)) * Math.min(1, lie(q)) - 0.12 - 0.3 * v ** 6;
    return [x, y, z];
  }, 190, 20, { w: 60, d: r1 - r0, tone: 1.6, skip: (u, v) => skip((r0 + v * (r1 - r0)) * Math.sin(u * TAU), (r0 + v * (r1 - r0)) * Math.cos(u * TAU)) });
  for (let i = 0; i < n; i++) {
    const [x, q, z, a] = spot();
    if (skip(x, z)) continue;
    body(f, [x, lie(q) + 0.16 + 0.25 * r(), z], [-1.2 + jit(0.9), a + jit(2.4), jit(1.2)], { whole: r() < 0.72, lit: r() < 0.22, reach: r(), size: 0.92 + 0.3 * r() });
  }
  for (let i = 0; i < n * 5; i++) {
    const [x, q, z] = spot();
    if (skip(x, z)) continue;
    const y = lie(q) + 0.05;
    const t = r();
    if (t < 0.4) f.block(['iron', 'steel', 'rust', 'char'][Math.floor(r() * 4)], [x, y + 0.1, z], [0.3 + 0.9 * r(), 0.2 + 0.5 * r(), 0.3 + 0.7 * r()], [jit(0.9), r() * 6, jit(0.9)], { bevel: 0.03, tone: 1 + jit(0.4) });
    else if (t < 0.6) f.within([x, y + 0.05, z], [jit(1.1), r() * 6, jit(0.9)], () => f.block(r() < 0.5 ? 'scrap' : 'iron', [0, 0, 0], [0.6 + 1.3 * r(), 0.07, 0.5 + 0.9 * r()], [0, 0, 0], { bevel: 0.02, wear: 0.1, tone: 1.2 + jit(0.5) }));
    else if (t < 0.75) f.tube(r() < 0.5 ? 'rust' : 'steel', [[x, y, z], [x + jit(1), y + 0.5 + r(), z + jit(1)], [x + jit(1.8), y + 0.3 + 1.6 * r(), z + jit(1.8)]], 0.03 + 0.07 * r(), 6);
    else f.sheet(r() < 0.5 ? 'rust' : 'steel', (u, v) => [x + (u - 0.5) * 1.2, y + 0.15 + 0.35 * Math.sin(v * 2.4 + i) + 0.12 * Math.sin(u * 6 + i), z + (v - 0.5) * 1.1], 5, 5, { w: 1.2, d: 1.1, flip: i % 2 > 0 });
  }
}
