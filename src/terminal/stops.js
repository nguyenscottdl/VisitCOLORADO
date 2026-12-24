// Where the debug panel can take you: every place, and one of each thing that stands between them
import { SITES } from '../world/sites.js';
import { planScenery } from '../world/scenery.js';
import { createWalker } from '../world/walk.js';

const ALSO = { bridge: 'bridge', watertower: 'water tower', shelter: 'rock shelter', car: 'stranded car', line: 'power line', corduroy: 'log road', log: 'fallen tree', road: 'guardrail' };
const NAMES = { gate: 'gate', lab: 'lab', chapel: 'chapel', camp: 'camp', crash: 'crater', tarn: 'lake house', row: 'lantern row', stacks: 'stacks' };

// each as { id, name, x, z, yaw }: free, gentle ground nearby, looking at it
export function stops(land) {
  if (!land) return [];
  const w = createWalker({ land });
  const flat = (x, z) => land.slope(x, z);
  const by = (id, name, x, z, yaw, r) => {
    let best = null;
    for (const far of [r, r + 3, r + 7, r + 12])
      for (let k = 0; k < 16; k++) {
        const a = yaw + (k * Math.PI) / 8;
        const [px, pz] = [x + far * Math.sin(a), z + far * Math.cos(a)];
        if (!w.fits(px, pz, 0.5)) continue;
        const cost = 4 * flat(px, pz) + 0.25 * Math.min(k, 16 - k) + 0.05 * (far - r) + 0.1 * Math.abs(land.height(px, pz) - land.height(x, z));
        if (!best || cost < best.cost) best = { cost, x: px, z: pz };
      }
    return best && { id, name, x: best.x, z: best.z, yaw: Math.atan2(best.x - x, best.z - z) };
  };
  const out = [{ id: 'landing', name: 'landing', x: 0, z: 60, yaw: 0 }, ...SITES.map((s) => by(s.id, NAMES[s.id], s.x, s.z, s.yaw, 0.75 * s.r))];
  if (land.lake) out.push(by('lake', 'frozen lake', land.lake.x, land.lake.z, 0, 6));
  for (const [id, name] of Object.entries(ALSO)) {
    const it = planScenery(land).items.find((q) => q.id === id);
    if (it) out.push(by(id, name, it.x, it.z, it.yaw, id === 'watertower' || id === 'shelter' ? 11 : id === 'bridge' ? 16 : 6));
  }
  return out.filter(Boolean);
}
