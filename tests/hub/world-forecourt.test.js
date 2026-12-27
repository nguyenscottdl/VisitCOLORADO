import { test, ok, eq } from './run.js';
import { createWalker, WALK } from '../../src/world/walk.js';

const load = async () => ({ ...(await import('../../src/world/forecourt.js')), ...(await import('../../src/world/cave.js')), ...(await import('../../src/world/cathedral.js')) });

test('forecourt: figures, racks, tombs and arches crowd it outside, front and sides', async () => {
  const { STATUES, COURT, CHURCH } = await load();
  const count = (what) => COURT.filter((q) => q.what === what).length;
  ok(STATUES.length > 44, `${STATUES.length} figures`);
  ok(STATUES.filter((s) => s.h > 4).length >= 2 && STATUES.filter((s) => s.z < 64).length > 7, 'two great ones, and some down the steps');
  ok(count('racks') > 7 && count('tomb') > 11 && count('pier') > 24 && count('brazier') > 3, ['racks', 'tomb', 'pier', 'brazier'].map((w) => `${count(w)} ${w}`).join());
  for (const k of [-1, 1]) ok(COURT.filter((q) => q.x * k > 15 && q.z > CHURCH.z + 10).length > 12, `side ${k}`);
});

test('forecourt: nothing of it stands in anything else', async () => {
  const { COURT } = await load();
  const { LEFT, leftSolids } = await import('../../src/world/leavings.js');
  const { churchSolids, CHURCH } = await import('../../src/world/cathedral.js');
  const named = [
    ...COURT.map((q) => ({ ...q, name: `${q.what} ${q.x.toFixed(1)},${q.z.toFixed(1)}`, own: true })),
    ...leftSolids().slice(0, LEFT.length).map((q, i) => ({ ...q, name: `${LEFT[i][0]} ${LEFT[i][1]},${LEFT[i][2]}` })),
    ...churchSolids().map((q) => ({ ...q, z: q.z + CHURCH.z, name: `church ${q.x.toFixed(1)},${(q.z + CHURCH.z).toFixed(1)}` })),
  ];
  const reach = (b, w) => 0.5 * (b.w * Math.abs(Math.cos((b.yaw ?? 0) - w)) + b.d * Math.abs(Math.sin((b.yaw ?? 0) - w)));
  const bad = [];
  named.forEach((a, i) => named.slice(0, i).forEach((b) => {
    if (!(a.own || b.own)) return;
    const turns = [a.yaw ?? 0, (a.yaw ?? 0) + Math.PI / 2, b.yaw ?? 0, (b.yaw ?? 0) + Math.PI / 2];
    if (!turns.some((w) => Math.abs((a.x - b.x) * Math.cos(w) - (a.z - b.z) * Math.sin(w)) > reach(a, w) + reach(b, w) - 0.06)) bad.push(`${a.name} in ${b.name}`);
  }));
  ok(!bad.length, `${bad.length}: ${bad.slice(0, 12).join(' | ')}`);
});

test('forecourt: you still walk up the steps to the computer, in at the door, and all round outside', async () => {
  const { caveLand, caveSolids, caveDeck, TERMINAL, CHURCH } = await load();
  const go = (way) => {
    const w = createWalker({ land: caveLand(), plan: { solids: caveSolids() }, deck: caveDeck, x: way[0][0], z: way[0][1] });
    let [k, p] = [1, w.pose];
    for (let i = 0; i < 9000 && k < way.length; i++) {
      const [dx, dz] = [way[k][0] - p.pos[0], way[k][1] - p.pos[2]];
      if (Math.hypot(dx, dz) < 0.9) k++;
      w.look(-(((Math.atan2(-dx, -dz) - p.yaw + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) / WALK.look, 0);
      p = w.step(1 / 60, { fwd: 1, run: true });
    }
    return k === way.length ? null : p.pos.map((v) => v.toFixed(1)).join();
  };
  eq(go([[0, 20], [0, 30], [0, 66], [TERMINAL.x - 1.1, TERMINAL.z - 1.6]]), null, 'to the computer');
  eq(go([[0, 20], [0, 30], [0, 76], [0, 84]]), null, 'in at the door');
  eq(go([[0, 67.4], [8.5, 67.6], [13, 67.6], [15.6, 74], [20.9, 74.8], [22.2, 79], [22.4, 120], [22.4, 168]]), null, 'along the right');
  eq(go([[0, 67.4], [-8.5, 67.7], [-16.6, 70], [-17.4, 72.8], [-22.2, 75], [-22.4, 120], [-22.4, 168]]), null, 'along the left');
  ok(TERMINAL.z < CHURCH.z && Math.abs(TERMINAL.x) < 6, 'by the door');
});

test('forecourt: nothing of it hangs on nothing', async () => {
  const THREE = await import('three');
  const { createForge } = await import('../../src/world/forge.js');
  const { built, touching } = await import('./touch.js');
  const { pack } = await import('../../src/world/make.js');
  const { forecourt, caveLand, caveDeck, RAISED, CHURCH } = await load();
  const { cathedral } = await import('../../src/world/cathedral.js');
  const { hill } = await import('../../src/world/hill.js');
  const land = caveLand();
  const under = (x, z) => (Math.abs(x) < RAISED.x && z > RAISED.z0 && z < RAISED.z1 ? CHURCH.y : Math.max(land.height(x, z), caveDeck(x, z)));
  const a = built(() => createForge(THREE, 9002, { dry: true }), forecourt, null, ['rubber', 'copper']);
  // the church itself, only as far in as its walls, to hold what hangs on it
  const b = createForge(THREE, 9001, { dry: true });
  cathedral(b);
  const c = createForge(THREE, 9003, { dry: true });
  hill(c, land.height);
  const wall = [...pack(b).parts, ...pack(c).parts].filter((p) => ['gothic', 'lead', 'cavern', 'iron', 'glow:stained'].includes(p.kind)).map(({ position: p, index }) => {
    const keep = [];
    for (let k = 0; k < index.length; k += 3) {
      const [x, z] = [p[index[k] * 3], p[index[k] * 3 + 2]];
      if (z < CHURCH.z + 1.5 || (Math.abs(x) > 14.4 && z < CHURCH.z + 60)) keep.push(index[k], index[k + 1], index[k + 2]);
    }
    return { kind: 'church', position: p, index: Uint32Array.from(keep) };
  });
  const own = pack(a.f).parts.filter((p) => !p.kind.startsWith('glow:wick'));
  const { loose, free } = touching([...own, ...wall], under, a.wires);
  const kinds = new Set(own.map((p) => p.kind));
  // the church's own pieces are looked at elsewhere
  const mine = loose.filter((t) => kinds.has(t.kind));
  const list = [...mine.map((t) => `${t.kind} at ${t.lo.map((v, c) => ((v + t.hi[c]) / 2).toFixed(1))} ${t.hi.map((v, c) => (v - t.lo[c]).toFixed(1)).join('x')}`), ...free.map((w) => `${w.kind} ends at ${w.end.map((v) => v.toFixed(1))}`)];
  ok(!list.length, `${list.length}: ${list.slice(0, 30).join(' | ')}`);
});
