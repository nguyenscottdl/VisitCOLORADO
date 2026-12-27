import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { createWalker, WALK } from '../../src/world/walk.js';
import { createSwings, valleySwings } from '../../src/world/swings.js';
import { SITES, CELLAR, siteSolids, worldToSite, deckAt } from '../../src/world/sites.js';
import { createForge } from '../../src/world/forge.js';
import { pack } from '../../src/world/make.js';
import { lakehouse } from '../../src/world/lakehouse.js';
import * as tiny from '../../src/world/tiny.js';

let land = null;
const valley = async () => (land ??= await loadLand('/Assets/World/land/'));

test('swings: a shut door stops you, E opens it and you walk through, on the lake house’s own doorway', async () => {
  const l = await valley();
  const swings = createSwings(valleySwings(l));
  const [q] = swings.doors;
  const s = SITES.find((k) => k.id === 'tarn');
  const walk = (seconds) => {
    const w = createWalker({ land: l, plan: { solids: siteSolids() }, deck: (a, b) => deckAt(a, b, l.height), under: swings, x: q.x + 2.4 * Math.sin(q.yaw), z: q.z + 2.4 * Math.cos(q.yaw), yaw: q.yaw });
    for (let i = 0; i < 60 * seconds; i++) w.step(1 / 60, { fwd: 1 });
    return worldToSite(s, w.pose.pos[0], w.pose.pos[2]);
  };
  ok(walk(4)[0] > 5.2, 'shut, it holds you');
  const e = swings.offer(q.x + 1.2 * Math.sin(q.yaw), q.z + 1.2 * Math.cos(q.yaw), q.yaw, q.y);
  eq(e?.text, 'open the door');
  e.act();
  for (let i = 0; i < 60; i++) swings.step(1 / 60);
  eq(swings.open(0), 1);
  ok(walk(4)[0] < 3.5, 'open, it lets you by');
  eq(swings.offer(q.x + 1.2 * Math.sin(q.yaw), q.z + 1.2 * Math.cos(q.yaw), q.yaw, q.y).text, 'close the door');
  eq(swings.offer(q.x + 1.2 * Math.sin(q.yaw), q.z + 1.2 * Math.cos(q.yaw), q.yaw + Math.PI, q.y), null);
});

test('lake house: nothing lies on the trapdoor, and no red post box stands by the house', async () => {
  const f = createForge(tiny, 5, { drape: true });
  lakehouse(f, () => 0);
  const { stair } = CELLAR;
  const on = new Set();
  for (const { kind, position: p } of pack(f).parts) for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - stair.x) < stair.w / 2 + 0.04 && p[i + 2] > stair.top - stair.mouth && p[i + 2] < stair.top + 0.1 && p[i + 1] > 0.105 && p[i + 1] < 1.6) on.add(kind);
  eq([...on].join(), '');
  const { planScenery } = await import('../../src/world/scenery.js');
  const post = planScenery(await valley()).tells.find((t) => t.says === 'post');
  const [s, row] = ['tarn', 'row'].map((id) => SITES.find((k) => k.id === id));
  const off = (k) => Math.hypot(post.x - k.x, post.z - k.z);
  ok(off(s) > 40 && off(row) < 32, `${off(s).toFixed(0)} m from the lake house, ${off(row).toFixed(0)} m from Lantern Row`);
});
