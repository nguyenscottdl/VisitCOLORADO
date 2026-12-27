// Where the debug panel can take you: every place, and one of each thing that stands between them
import { SITES, SPIRE, siteToWorld } from '../world/sites.js';
import { HIGH } from '../world/highplan.js';
import { LOT } from '../world/carpark.js';
import { DOORS } from '../world/rooms.js';
import { planScenery } from '../world/scenery.js';
import { createWalker } from '../world/walk.js';

const ALSO = { jinja: 'shrine', watch: 'fire watch', halt: 'station', bell: 'temple bell', snowhuts: 'snow huts', icefishing: 'ice fishing', bridge: 'bridge', watertower: 'water tower', shelter: 'rock shelter', car: 'stranded car', line: 'power line', corduroy: 'log road', log: 'fallen tree', road: 'guardrail' };
const FAR_OFF = { watertower: 11, shelter: 11, bridge: 16, jinja: 13, watch: 12, halt: 14, snowhuts: 7, icefishing: 7 };
const NAMES = { gate: 'gate', lab: 'lab', chapel: 'chapel', camp: 'camp', crash: 'crater', tarn: 'lake house', row: 'lantern row', stacks: 'stacks' };

// the parts of the map the places are sorted into, in the order the panel shows them
export const GROUPS = ['the road in', 'the lake', 'the gate', 'the chapel', 'the stacks', 'the manor', 'under the ground', 'indoors', 'things on the way'];
const IN = { gate: 'the gate', chapel: 'the chapel', stacks: 'the stacks', tarn: 'the lake', row: 'the lake' };
// more spots round a place, in its own metres: [id, name, place, x, z, how far off to stand]
const ROUND = [

  ['churchyard', 'churchyard', 'chapel', 0, -27, 2],
  ['carpark', 'chapel car park', 'chapel', LOT.x, LOT.z, 6],
  ['stacks-labs', 'soldiers’ camp', 'stacks', -2, 9, 3],
  ['tower-foot', 'apartment house', 'stacks', HIGH.x - 13, HIGH.z, 4],
];
// the name of the place at (x, z), or ''
export function nameAt(x, z) {
  const [near] = [{ id: 'landing', x: 0, z: 0, r: 20 }, ...SITES].map((s) => ({ id: s.id, d: Math.hypot(s.x - x, s.z - z) - s.r })).sort((a, b) => a.d - b.d);
  return near.d > 40 ? '' : (NAMES[near.id] ?? near.id);
}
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
  const into = (group, q) => q && { ...q, group };
  const out = [{ id: 'landing', name: 'landing', x: 0, z: 60, yaw: 0, group: 'the road in' }, ...SITES.map((s) => into(IN[s.id] ?? 'the road in', by(s.id, NAMES[s.id], s.x, s.z, s.yaw, 0.75 * s.r)))];
  if (land.lake) out.push(into('the lake', by('lake', 'frozen lake', land.lake.x, land.lake.z, 0, 6)));
  for (const [id, name, site, x, z, r] of ROUND) {
    const s = SITES.find((q) => q.id === site);
    out.push(into(IN[site], by(id, name, ...siteToWorld(s, x, z), s.yaw, r)));
  }
  out.push(into('the stacks', by('monolith', 'monolith', SPIRE.x, SPIRE.z, SPIRE.yaw, 20)));
  // the back of the laboratory
  const back = DOORS.find((d) => d.back)?.back;
  if (back) out.push(into('the road in', by('lab-back', 'lab back door', back.at[0], back.at[1], back.turn, 4)));
  for (const [id, name] of Object.entries(ALSO)) {
    const it = planScenery(land).items.find((q) => q.id === id);
    if (it) out.push(into('things on the way', by(id, name, it.x, it.z, it.yaw, FAR_OFF[id] ?? 6)));
  }
  return out.filter(Boolean);
}
// one door to each kind of room, to be stood behind
export const roomStops = () => DOORS.filter((d, i) => DOORS.findIndex((q) => q.name === d.name) === i).map((d) => ({ id: `in-${d.id}`, name: d.name.replace(/^(the|a|an) /, ''), door: d.id, group: 'indoors' }));
