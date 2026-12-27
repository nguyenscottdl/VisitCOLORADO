import { test, ok } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { SPIRE, TOWERS, siteToWorld } from '../../src/world/sites.js';
import { inHouse } from '../../src/world/cityplan.js';
import { tentacles } from '../../src/world/tentacles.js';
import { createForge } from '../../src/world/forge.js';
import { pack } from '../../src/world/make.js';
import * as tiny from '../../src/world/tiny.js';

let made = null;
async function grown() {
  if (made) return made;
  const land = await loadLand('/Assets/World/land/');
  const base = land.height(SPIRE.x, SPIRE.z);
  const ground = (x, z) => { const [a, b] = siteToWorld(SPIRE, x, z); return land.height(a, b) - base; };
  const f = createForge(tiny, 3, { drape: true });
  const paths = tentacles(f, ground);
  return (made = { paths, ground, parts: pack(f).parts });
}

test('tentacles: great limbs grow out of the monolith and wind round the towers', async () => {
  const { paths } = await grown();
  const held = paths.filter((p) => p.to !== null);
  ok(held.length >= 9, `${held.length} towers held`);
  for (const { to, pts, rad } of held) {
    const [tx, tz, w, d] = TOWERS[to];
    const from = Math.hypot(pts[0][0], pts[0][2]);
    ok(from < 11 && pts[0][1] > 8, `starts ${from.toFixed(1)} m from its middle`);
    let [turned, last] = [0, null];
    for (const [x, , z] of pts) {
      if (Math.hypot(x - tx, z - tz) > Math.hypot(w, d) / 2 + 12) continue;
      const a = Math.atan2(x - tx, z - tz);
      if (last !== null) turned += Math.atan2(Math.sin(a - last), Math.cos(a - last));
      last = a;
    }
    ok(Math.abs(turned) > 2 * Math.PI, `round tower ${to} by ${(turned / Math.PI / 2).toFixed(1)} turns`);
    ok(rad[0] > 1.4 && rad.at(-1) < 0.5, `${rad[0]} m thick, down to ${rad.at(-1)}`);
  }
});

test('tentacles: more of them creep over the ground, on it and not under it', async () => {
  const { paths, ground } = await grown();
  const low = paths.filter((p) => p.to === null);
  ok(low.length >= 7, `${low.length} on the ground`);
  for (const { pts, rad } of low) {
    ok(Math.hypot(pts.at(-1)[0], pts.at(-1)[2]) > 45, 'a long way out');
    const out = pts.map((p, i) => [p, rad[i]]).filter(([p]) => Math.hypot(p[0], p[2]) > 18);
    ok(out.every(([p, q]) => p[1] - ground(p[0], p[2]) > -q), 'none buried whole');
    ok(out.every(([p]) => !inHouse(p[0], p[2] - 66)), `through a house at ${out.filter(([p]) => inHouse(p[0], p[2] - 66)).slice(0, 3).map(([p]) => p.map(Math.round).join())}`);
    ok(out.filter(([p, q]) => p[1] - ground(p[0], p[2]) < q * 1.3).length > 0.5 * out.length, 'most of it lies on the snow');
  }
});

test('tentacles: lit circuits run the length of them', async () => {
  const { parts, paths } = await grown();
  const gold = parts.find((p) => p.kind === 'glow:circuit');
  ok(gold && gold.index.length / 3 > 1500, `${gold?.index.length / 3} pieces of circuit`);
  // on their skin, everywhere
  const all = paths.flatMap(({ pts, rad }) => pts.map((p, i) => [...p, rad[i]]));
  for (let i = 0; i < gold.position.length; i += 303) {
    const q = [0, 1, 2].map((c) => gold.position[i + c]);
    ok(all.some(([x, y, z, r]) => Math.hypot(q[0] - x, q[1] - y, q[2] - z) < r + 1.4), `circuit in the air at ${q.map(Math.round)}`);
  }
  const tris = parts.reduce((n, p) => n + p.index.length / 3, 0);
  ok(tris < 140000, `${tris} triangles`);
});
