import { test, ok, eq } from './run.js';
import { WEATHERS } from '../../src/world/weather.js';
import { SITES, siteToWorld } from '../../src/world/sites.js';
import { loadLand } from '../../src/world/land.js';
import { DOORS, INSIDES } from '../../src/world/rooms.js';
const THREE = await import('three');
const { createTown } = await import('../../src/world/town.js');

const [W, H] = [320, 200];
const night = { ...WEATHERS[0], snow: 0, wind: 0, gust: 0, dir: 0 };
let made = null;
const theTown = () => (made ??= (async () => {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  const land = await loadLand('/Assets/World/land/');
  const town = createTown(THREE, renderer, { land });
  await town.ready;
  town.setSize(W, H);
  return { land, town, canvas };
})());
// flame-coloured pixels and the mean brightness of the snow, looking at (x, z) from d metres to its south
async function glow(x, z, d = 6) {
  const { land, town, canvas } = await theTown();
  for (const t of [0, 400, 800, 1200]) town.render({ pos: [x, land.height(x, z + d) + 1.6, z + d], yaw: 0, pitch: -0.2, t, weather: night, time: 0 });
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(canvas, 0, 0);
  const p = g.getImageData(0, 0, W, H).data;
  let [fire, sum] = [0, 0];
  for (let i = 0; i < W * H * 4; i += 4) {
    // flames only where the fire stands, not the street lamps beside it
    if (Math.abs(((i / 4) % W) / W - 0.5) < 0.12 && p[i] > 190 && p[i] > 1.6 * p[i + 2]) fire++;
    sum += p[i];
  }
  return { fire, light: sum / (W * H) };
}
// open level ground
const CLEAR = [6, 14];

test('fires: only the wreck, the row’s bonfire and the gate’s bowls burn when you come; every hearth is out, three pits wait', async () => {
  const { town } = await theTown();
  const wild = town.hearths.filter((h) => h.wild);
  const at = (id) => wild.filter((h) => Math.hypot(h.x - SITES.find((s) => s.id === id).x, h.z - SITES.find((s) => s.id === id).z) < 26).length;
  ok(wild.length === 2 + at('gate') && at('gate') >= 2 && at('crash') === 1 && at('row') === 1, `${wild.length} burning, ${at('gate')} at the gate`);
  ok(town.stats.places.fires >= town.hearths.filter((h) => !h.door).length + 6, 'and small ones round it');
  const fixed = town.hearths.filter((h) => !h.pit && !h.wild);
  ok(fixed.length >= 4 && fixed.every((h) => h.out), `${fixed.length} hearths`);
  eq(town.hearths.filter((h) => h.pit).length, 3);
  eq(town.stats.places.smokes, 2, 'only the bath house, its boiler and its steam, smokes');
  const [x, z] = siteToWorld(SITES.find((s) => s.id === 'camp'), 0.2, 1.6);
  ok(fixed.some((h) => Math.hypot(h.x - x, h.z - z) < 0.1), 'the camp’s stands where it is drawn');
  ok(town.wood.length >= 3, `${town.wood.length} stacks of firewood`);
});

test('fires: a campfire is small: stones under knee width round, flames knee high', async () => {
  const { createForge } = await import('../../src/world/forge.js');
  const { campfire } = await import('../../src/world/relics.js');
  const f = createForge(THREE, 5);
  campfire(f, 0, 0);
  const box = new THREE.Box3();
  for (const { geometry: g } of f.build()) (g.computeBoundingBox(), box.union(g.boundingBox));
  const s = box.getSize(new THREE.Vector3());
  ok(s.x < 1.25 && s.z < 1.25, `${s.x.toFixed(2)} by ${s.z.toFixed(2)} m`);
  ok(s.y < 0.6, `${s.y.toFixed(2)} m high`);
  ok(f.marks.find((m) => m.name === 'fire').size <= 0.55, 'and small flames');
});

test('fires: one built on open snow stands there lit, sinks to nothing, and lights again', async () => {
  const { town } = await theTown();
  const i = town.hearths.findIndex((h) => h.pit);
  const none = await glow(...CLEAR);
  town.fire(i, 1, CLEAR);
  const lit = await glow(...CLEAR);
  town.fire(i, 0.3);
  const low = await glow(...CLEAR);
  town.fire(i, 0);
  const out = await glow(...CLEAR);
  town.fire(i, 1);
  const again = await glow(...CLEAR);
  ok(lit.fire > none.fire + 60, `${none.fire}, then ${lit.fire}`);
  ok(low.fire < 0.6 * lit.fire && low.fire > 2, `low ${low.fire}`);
  ok(out.fire < none.fire + 4, `out ${out.fire}`);
  ok(again.fire > 0.7 * lit.fire, `again ${again.fire}`);
  ok(lit.light > none.light + 4 && out.light < none.light + 2, `snow ${none.light.toFixed(1)}, ${lit.light.toFixed(1)}, ${out.light.toFixed(1)}`);
});

test('fires: logs thrown on lie in the ring, embers glow after the flames, charcoal stays when they are cold', async () => {
  const { land, town, canvas } = await theTown();
  const i = town.hearths.findIndex((h) => h.pit);
  let t = 0;
  // the middle of the ring from above: its pixels
  const look = (frames = 2) => {
    for (let k = 0; k < frames; k++) town.render({ pos: [CLEAR[0], land.height(...CLEAR) + 1.5, CLEAR[1] + 0.7], yaw: 0, pitch: -1.1, t: (t += 40), weather: night, time: 0.5 });
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(canvas, 0, 0);
    return g.getImageData(130, 70, 60, 60).data;
  };
  const differ = (a, b) => a.filter((v, k) => k % 4 === 0 && Math.abs(v - b[k]) + Math.abs(a[k + 1] - b[k + 1]) > 14).length / (a.length / 4);
  const red = (d) => d.filter((v, k) => k % 4 === 0 && v > 90 && v > 1.7 * d[k + 2]).length;
  town.fire(i, 0, CLEAR, 0, { wood: 0, heat: 0 });
  const empty = look();
  town.toss(i, 3, [CLEAR[0], land.height(...CLEAR) + 1.2, CLEAR[1] + 1.4]);
  town.fire(i, 0, null, 0, { wood: 270, heat: 0 });
  const logs = look(60);
  ok(differ(empty, logs) > 0.08, `logs over ${differ(empty, logs).toFixed(3)}`);
  town.fire(i, 0, null, 0, { wood: 0, heat: 1 });
  const embers = look(60);
  town.fire(i, 0, null, 0, { wood: 0, heat: 0 });
  const cold = look(8);
  ok(red(embers) > red(cold) + 40, `${red(embers)} glow, then ${red(cold)}`);
  ok(differ(empty, cold) > 0.05, `charcoal over ${differ(empty, cold).toFixed(3)}`);
});

test('fires: you walk round one, not through it', async () => {
  const { town } = await theTown();
  const i = town.hearths.findIndex((h) => h.pit);
  town.fire(i, 1, CLEAR);
  ok(town.trunks.near(...CLEAR, 0.3).some((q) => q.r > 0.5), 'solid');
  eq(town.trunks.near(CLEAR[0] + 3, CLEAR[1], 0.3).filter((q) => q.hearth).length, 0);
});

test('fires: no snow lies on a fire, and round a burning one it melts', async () => {
  const { premake, things } = await import('../../src/world/make.js');
  const land = await loadLand('/Assets/World/land/');
  const made = await premake(land);
  const bad = [];
  things(land).forEach(({ it }, i) => {
    if (it.pit) return;
    for (const m of made.things[i].marks.filter((q) => q.name === 'fire'))
      for (const p of made.things[i].parts.filter((q) => q.kind === 'blanket'))
        for (let k = 0; k < p.deep.length; k++) if (p.deep[k] > 0.02 && Math.hypot(p.position[k * 3] - m.at[12], p.position[k * 3 + 2] - m.at[14]) < 0.6 && Math.abs(p.position[k * 3 + 1] - m.at[13]) < 1) bad.push(it.id);
  });
  ok(!bad.length, `snow on the fires of ${[...new Set(bad)]}`);
  const { town } = await theTown();
  const i = town.hearths.findIndex((h) => h.pit);
  town.fire(i, 1, CLEAR);
  town.melt(600);
  ok(town.thaw(CLEAR[0], CLEAR[1]) > 0.9 && town.thaw(CLEAR[0] + 6, CLEAR[1]) === 0, 'bare ground by it, snow further off');
  town.fire(i, 0);
  town.melt(3600);
  ok(town.thaw(CLEAR[0], CLEAR[1]) < 0.05, 'the snow comes back');
});

test('fires: boots leave nothing on the ground a fire has melted, and old prints there are gone', async () => {
  const { land, town, canvas } = await theTown();
  const i = town.hearths.findIndex((h) => h.pit);
  const [x, z] = [CLEAR[0] + 0.95, CLEAR[1]];
  const look = () => {
    for (const t of [0, 400, 800]) town.render({ pos: [x, land.height(x, z) + 1.3, z], yaw: 0, pitch: -Math.PI / 2 + 0.01, t, still: true, weather: night, time: 0.5 });
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(canvas, 0, 0);
    return g.getImageData(110, 40, 100, 120).data;
  };
  const differ = (a, b) => {
    let n = 0;
    for (let k = 0; k < a.length; k += 4) if (Math.abs(a[k] + a[k + 1] + a[k + 2] - b[k] - b[k + 1] - b[k + 2]) > 24) n++;
    return n / (a.length / 4);
  };
  const walk = () => {
    let sunk = 0;
    for (let k = 0; k < 6; k++) {
      const [px, pz, side] = [x + (k % 2 ? 0.1 : -0.1), z + 0.5 - 0.2 * k, k % 2 ? 1 : -1];
      town.wade({ side, x: px, z: pz, yaw: 0, lift: 0.4 }, 1.4);
      sunk = Math.max(sunk, land.height(px, pz) - town.print(px, pz, 0, side).pos[1]);
    }
    return sunk;
  };
  look();
  ok(walk() > 0.02, 'snow takes a print');
  const marked = look();
  town.fire(i, 1, CLEAR);
  town.melt(600);
  const before = look();
  ok(differ(marked, before) > 0.5, 'melted');
  eq(town.underfoot(x, z), 'earth');
  eq(walk(), 0, 'sunk');
  ok(differ(before, look()) < 0.01, `new prints over ${differ(before, look()).toFixed(3)} of it`);
  town.fire(i, 0);
});

test('switch: the one by the door works all the strip lights of a room', async () => {
  const { town } = await theTown();
  const q = DOORS.find((d) => d.inside === 'fuel');
  const all = () => town.fittings(q);
  ok(!all().some((it) => it.what === 'strip light'), 'each by itself');
  const by = all().filter((it) => it.what === 'light').sort((p, o) => Math.hypot(p.x - q.x - INSIDES.fuel.door, p.z - q.z - INSIDES.fuel.d / 2) - Math.hypot(o.x - q.x - INSIDES.fuel.door, o.z - q.z - INSIDES.fuel.d / 2))[0];
  const now = () => all().find((it) => it.id === by.id);
  const was = now().on;
  const rest = () => all().filter((it) => it.id !== by.id).map((it) => it.on).join();
  const others = rest();
  now().flip();
  eq(now().on, !was);
  eq(rest(), others, 'its own room only');
  now().flip();
  ok(Math.abs(now().x - q.x - INSIDES.fuel.door) < 1.1, 'by the door');
});

test('radio station: an electric heater in place of the stove, on when you come, that warms you until you switch it off', async () => {
  const { town } = await theTown();
  const q = DOORS.find((d) => d.inside === 'station');
  ok(!INSIDES.station.things.some(([of]) => of === 'stove' || of === 'wood'), 'no stove, no wood');
  const it = town.fittings(q).find((k) => k.what === 'electric heater');
  ok(it?.on, 'it is on');
  ok(town.heat(it.x + 0.8, it.z) > 0.9 && town.heat(q.x, q.z) >= 0.3, 'warm by it, less far off');
  it.flip();
  eq(town.heat(it.x + 0.8, it.z), 0);
  it.flip();
});

test('hands: only what stands in the room you are in is offered', async () => {
  const { town } = await theTown();
  const q = DOORS.find((d) => d.inside === 'station');
  const at = (name) => { const [, x0, z0, x1, z1] = INSIDES.station.rooms.find(([n]) => n === name); return [q.x + (x0 + x1) / 2, 1.7, q.z + (z0 + z1) / 2]; };
  const seen = (name) => town.fittings(q, at(name)).map((it) => it.what);
  ok(seen('control room').some((w) => /radio|desk|broadcast/.test(w)), seen('control room').join());
  ok(!seen('lounge').some((w) => /radio|desk|broadcast/.test(w)), seen('lounge').join());
});

test('clock: its hands stand where the time of day puts them', async () => {
  const { handsAt } = await import('../../src/world/hands.js');
  const deg = (t) => handsAt(t).map((a) => Math.round((a * 180) / Math.PI) % 360).join();
  eq(['0.5', '0.25', String(15.5 / 24)].map((t) => deg(Number(t))).join(' '), '0,0 180,0 105,180');
});

test('stove: its doors take a moment to swing shut and open, at once with reduced motion', async () => {
  const { town } = await theTown();
  const i = town.hearths.findIndex((h) => h.door === 'far');
  const f = town.rooms.fires[i - town.hearths.findIndex((h) => h.door)];
  const q = f.door;
  const at = (t, still = false) => (town.render({ pos: [q.x, 1.1, q.z], yaw: 0, pitch: 0, t, weather: night, time: 0, inside: true, still }), f.gate);
  const stove = town.fittings(q).find((it) => it.what === 'stove');
  eq(at(0), 1, 'open');
  stove.flip();
  const ways = [at(100), at(200), at(300)];
  ok(ways[0] < 1 && ways[0] > ways[1] && ways[1] > ways[2] && ways[2] > 0, `on its way: ${ways.join()}`);
  eq([400, 500, 600, 700, 800].map((t) => at(t)).at(-1), 0, 'shut');
  stove.flip();
  eq(at(850, true), 1, 'at once');
});

test('fires: one behind a door smokes over its own chimney, and shows in the windows less when the stove is shut', async () => {
  const { town } = await theTown();
  const i = town.hearths.findIndex((h) => h.door === 'far');
  const q = town.rooms.fires[i - town.hearths.findIndex((h) => h.door)].door;
  const front = () => town.places.fronts.find((f) => f.id === 'far');
  ok(front().flue && front().panes && front().leaf === 'wood', JSON.stringify(front()));
  eq([front().light, front().smoke].join(), '0,0', 'dark while nothing burns');
  town.fire(i, 1, null, 0, { wood: 200, heat: 1 });
  ok(front().smoke > 0.9 && front().light > 0.9, `lit: ${JSON.stringify(front())}`);
  const stove = town.fittings(q).find((it) => it.what === 'stove');
  stove.flip();
  ok(town.shut(i) && front().light < 0.4 && front().smoke > 0.9, `shut: ${JSON.stringify(front())}`);
  stove.flip();
  town.fire(i, 0, null, 0, { wood: 0, heat: 0 });
  eq([front().light, front().smoke].join(), '0,0', 'out again');
  const lamp = town.fittings(q).find((it) => it.what === 'oil lamp');
  lamp.flip();
  ok(front().light > 0.4, 'a lamp you light shows outside');
  lamp.flip();
  eq(front().light, 0);
});

test('fires: a fallen tree whose wood you took is gone, and you walk where it lay', async () => {
  const { town, land } = await theTown();
  const { woodsOf } = await import('../../src/world/warmth.js');
  const { planScatter } = await import('../../src/world/scatter.js');
  const t = woodsOf(land).find((w) => w.ref.scatter !== undefined && w.n === 3);
  const hit = () => planScatter(land).near(t.x, t.z, 0.2).filter((q) => q.of === t.ref.scatter).length;
  ok(hit() > 0, 'in the way');
  town.wooded(t.ref, 0);
  eq(hit(), 0);
  town.wooded(t.ref, 3);
  ok(hit() > 0, 'back');
});
