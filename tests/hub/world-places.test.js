import { loadLand } from '../../src/world/land.js';
import { test, ok, eq } from './run.js';
import { SITES, SPIRE, TOWERS, OUTER, PROPS, siteSolids } from '../../src/world/sites.js';
import { MONOLITH } from '../../src/world/monolith.js';
import { planTown } from '../../src/world/town.js';
import { behind } from '../../src/world/behind.js';
import { WALK, groundHeight, createWalker } from '../../src/world/walk.js';

const site = (id) => SITES.find((s) => s.id === id);
// world point of a site's local (lx, lz); local +z is the site's front
const toWorld = (s, lx, lz) => [s.x + lx * Math.cos(s.yaw) + lz * Math.sin(s.yaw), s.z - lx * Math.sin(s.yaw) + lz * Math.cos(s.yaw)];
// a site's local point of world (x, z)
const toLocal = (s, x, z) => {
  const dx = x - s.x;
  const dz = z - s.z;
  return [dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw), dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)];
};
// walks from a site's local point, heading along local (hx, hz), for seconds; returns the local point it ends at
function walk(s, from, [hx, hz], seconds) {
  const [x, z] = toWorld(s, ...from);
  const [wx, wz] = [hx * Math.cos(s.yaw) + hz * Math.sin(s.yaw), -hx * Math.sin(s.yaw) + hz * Math.cos(s.yaw)];
  const w = createWalker({ plan: planTown(3050), x, z, yaw: Math.atan2(-wx, -wz) });
  let p = w.pose;
  for (let i = 0; i < seconds * 60; i++) p = w.step(1 / 60, { fwd: 1 });
  return toLocal(s, p.pos[0], p.pos[2]);
}

test('places: eight landmarks of our own, inside the walkable edge, apart and clear of the landing', () => {
  eq(SITES.map((s) => s.id).join(), 'gate,lab,chapel,camp,crash,tarn,row,stacks');
  for (const s of SITES) {
    ok(!/outpost|cabin fever|98\.7|elliott/i.test(s.name), `${s.name} is our own`);
    ok(Math.abs(s.x) + s.r <= WALK.edge.x && s.z - s.r >= WALK.edge.zMin && s.z + s.r <= WALK.edge.zMax, `${s.id} inside the edge`);
    ok(Math.hypot(s.x, s.z) - s.r > 60, `${s.id} clear of the landing`);
    for (const o of SITES) if (o !== s) ok(Math.hypot(s.x - o.x, s.z - o.z) > s.r + o.r, `${s.id} apart from ${o.id}`);
  }
});

test('places: the town keeps clear of every place, and each place stands on level snow', () => {
  const { blocks, rubble } = planTown(3050);
  for (const s of SITES) {
    for (const b of blocks) ok(Math.hypot(b.x - s.x, b.z - s.z) - Math.hypot(b.w, b.d) / 2 >= s.r, `a block stands in ${s.id}`);
    for (const q of rubble) ok(Math.hypot(q.x - s.x, q.z - s.z) >= s.r, `rubble lies in ${s.id}`);
    for (let a = 0; a < 6.28; a += 0.5) for (const f of [0, 0.4, 0.75]) eq(groundHeight(s.x + Math.cos(a) * s.r * f, s.z + Math.sin(a) * s.r * f), 0, `level ground at ${s.id}`);
  }
});

test('places: every wall belongs to a place and the plan carries them for the walker', () => {
  const solids = siteSolids();
  ok(solids.length >= 15, `${solids.length} walls`);
  eq(JSON.stringify(planTown(3050).solids), JSON.stringify(solids));
  for (const b of solids) ok(Math.hypot(b.x - SPIRE.x, b.z - SPIRE.z) < 250 || SITES.some((s) => Math.hypot(b.x - s.x, b.z - s.z) <= s.r + (s.id === 'gate' ? 34 : 6)), `wall at ${b.x.toFixed(1)},${b.z.toFixed(1)} is in a place`);
});

test('places: the chapel tower and the gate’s leaves stop you', () => {
  const [, tz] = walk(site('chapel'), [0, 30], [0, -1], 20);
  ok(tz >= 12.25 + WALK.radius - 0.02, `stopped at the tower: local z ${tz.toFixed(2)}`);
  const [, gz] = walk(site('gate'), [0, 30], [0, -1], 25);
  ok(gz >= -0.87 + WALK.radius, `stopped at the gate: local z ${gz.toFixed(2)}`);
});

test('places: the lab is shut all round, and by its lift its machines stop you', () => {
  const [, iz] = walk(site('lab'), [0, 14], [0, -1], 8);
  ok(iz >= 7.2 + WALK.radius - 0.02 && iz < 8, `stopped at its glass doors: local z ${iz.toFixed(2)}`);
  const [, bz] = walk(site('lab'), [0, 3], [0, 1], 6);
  ok(bz < 5.75, `and from the lift at the blast door: ${bz.toFixed(2)}`);
  const [tx] = walk(site('lab'), [-3, 1.2], [-1, 0], 4);
  const [rx] = walk(site('lab'), [3, 3], [1, 0], 4);
  ok(tx > -5 && tx < -4 && rx < 5.8 && rx > 4.5, `stopped by a tank at ${tx.toFixed(2)} and the cabinets at ${rx.toFixed(2)}`);
  const [sx] = walk(site('lab'), [15.4, 3.5], [-1, 0], 10);
  ok(sx >= 12 + WALK.radius - 0.02, `stopped at the side wall: local x ${sx.toFixed(2)}`);
});

test('places: the lab is a hospital three storeys high, rows of windows on every side, two steel guard towers and a wall round it', async () => {
  const T = await import('three');
  const { createForge } = await import('../../src/world/forge.js');
  const { lab } = await import('../../src/world/relics.js');
  const f = createForge(T, 3);
  lab(f, () => 0);
  const box = new T.Box3();
  const parts = f.build();
  for (const { kind, geometry: g } of parts) if (kind === 'concrete') (g.computeBoundingBox(), box.union(g.boundingBox));
  ok(box.max.y > 10, `${box.max.y.toFixed(1)} m of concrete`);
  ok(f.marks.filter((m) => m.name === 'beam').length === 2, 'two searchlights');
  const panes = parts.filter((p) => /^glow:(window|dead)/.test(p.kind)).flatMap(({ geometry: g }) => Array.from({ length: g.attributes.position.count }, (_, i) => new T.Vector3().fromBufferAttribute(g.attributes.position, i)));
  for (const [what, on] of [['front', (p) => p.z > 6.8 && p.z < 7.2], ['back', (p) => p.z < -9.7], ['left', (p) => p.x < -11.7], ['right', (p) => p.x > 11.7]]) for (const y of [1.7, 5.2, 8.7]) ok(panes.filter((p) => on(p) && Math.abs(p.y - y) < 1).length >= 20, `${what}: windows at ${y} m`);
  const { POSTS } = await import('../../src/world/labplan.js');
  const { siteSolids } = await import('../../src/world/sites.js');
  const s = site('lab');
  for (const [x, z, h] of POSTS) {
    const near = parts.flatMap(({ kind, geometry: g }) => { const p = g.attributes.position.array; const out = []; for (let i = 0; i < p.length; i += 3) if (Math.max(Math.abs(p[i] - x), Math.abs(p[i + 2] - z)) < (kind === 'concrete' ? 1.3 : 1.95) && p[i + 1] > 1 && p[i + 1] < h - 0.5) out.push(kind); return out; });
    ok(near.length > 400 && near.filter((k) => k === 'steel' || k === 'iron').length > near.length * 0.6 && !near.includes('concrete'), `its legs are ${[...new Set(near)]}`);
    const [wx, wz] = toWorld(s, x, z);
    ok(!siteSolids().some((b) => { const [lx, lz] = toLocal(s, b.x, b.z); return Math.abs(lx - x) < b.w / 2 && Math.abs(lz - z) < b.d / 2; }), `you can walk under it at ${wx.toFixed(0)}, ${wz.toFixed(0)}`);
  }
});

// drawing the places
const THREE = await import('three');
const { createTown } = await import('../../src/world/town.js');
const { WEATHERS } = await import('../../src/world/weather.js');
const KIT = '/Assets/World/';
const PW = 240;
const PH = 150;
const grey = { ...WEATHERS[0], snow: 0, wind: 0, gust: 0, dir: 0 };
// a town on its own canvas, ready to draw
async function townFor(kit, more = {}) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(PW, PH, false);
  const town = createTown(THREE, renderer, { ...(kit ? { kit } : {}), ...more });
  await town.ready;
  town.setSize(PW, PH);
  return { canvas, renderer, town, done: () => (town.dispose(), renderer.dispose(), renderer.forceContextLoss()) };
}
// RGBA bytes of a canvas
function rgba(canvas) {
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(canvas, 0, 0);
  return g.getImageData(0, 0, c.width, c.height).data;
}
// draws from a site's local point at drone height, facing into the site
function view(t, s, [lx, lz], { pitch = 0.05, ms = 0, still = true, weather = grey } = {}) {
  const [x, z] = toWorld(s, lx, lz);
  t.town.render({ pos: [x, groundHeight(x, z) + WALK.eye, z], yaw: s.yaw, pitch, t: ms, still, weather });
  return rgba(t.canvas);
}
const COLOURS = {
  sodium: (r, g, b) => r > 150 && r > 1.2 * g && g > 1.3 * b,
  red: (r, g, b) => r > 90 && r > 2.2 * g && r > 2.2 * b,
  amber: (r, g, b) => r > 150 && g > 70 && r > 1.25 * g && b < 0.55 * r,
  ember: (r, g, b) => r > 150 && g > 0.25 * r && g < 0.7 * r && b < 0.3 * r,
};
const count = (d, test) => {
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (test(d[i], d[i + 1], d[i + 2])) n++;
  return n;
};

test('places: from 25 m each place shows its light: sodium at the gate, red at the lab, amber at the chapel, embers at the crater', async () => {
  const t = await townFor(KIT);
  try {
    const seen = {};
    for (const [id, colour, at] of [['gate', 'sodium', [0, 28]], ['lab', 'red', [0, 25]], ['chapel', 'amber', [0, 34]], ['crash', 'ember', [0, 25]]]) {
      seen[id] = count(view(t, site(id), at), COLOURS[colour]);
      ok(seen[id] >= (id === 'chapel' ? 18 : 25), `${id}: ${seen[id]} ${colour} pixels`);
    }
    const start = (() => {
      t.town.render({ pos: [0, WALK.eye, 0], yaw: 0, pitch: -0.04, t: 0, still: true, weather: grey });
      return rgba(t.canvas);
    })();
    for (const c of Object.keys(COLOURS)) ok(count(start, COLOURS[c]) < PW * PH * 0.01, `the landing view is not washed in ${c} light: ${count(start, COLOURS[c])}`);
  } finally {
    t.done();
  }
});

test('places: before the kit arrives the places stand and glow, in plain materials', async () => {
  const t = await townFor(null);
  try {
    const glass = count(view(t, site('chapel'), [0, 34]), (r, g, b) => r > 90 && r > 1.2 * g && b < 0.7 * r);
    ok(glass >= 25, `chapel's lights: ${glass}`);
    ok(count(view(t, site('lab'), [0, 25]), COLOURS.red) >= 25, 'lab light');
    eq(t.town.stats.places.props, 0, 'no props yet');
  } finally {
    t.done();
  }
});

test('places: every name on a sign is written in kanji the sheet has, while maps and labels stay English', async () => {
  const { NAMES, WORDS, CHARS, COLS, ROWS, CELL, written } = await import('../../src/world/kanji.js');
  for (const [id, t] of Object.entries(NAMES)) ok(/^[\u4e00-\u9fff\u3041-\u30ff々ヶ]+$/.test(t) && /[\u4e00-\u9fff]/.test(t) && written(t), `${id}: ${t}`);
  ok(WORDS.every((t) => written(t)), 'a word the sheet lacks');
  const sheet = await createImageBitmap(await (await fetch('../../Assets/World/kanji.webp')).blob());
  eq([sheet.width, sheet.height].join(), [COLS * CELL, ROWS * CELL].join(), `${CHARS.length} characters`);
  const { SITES } = await import('../../src/world/sites.js');
  const { HOMES } = await import('../../src/world/homes.js');
  const strange = [...SITES, ...HOMES].flatMap((q) => [q.name, ...(q.houses ?? []).map((h) => h.name)]).filter((n) => n && /[^\x20-\x7e’]/.test(n));
  eq(strange.join(), '', 'names on the map');
});

test('places: the kit dresses them with props, and four lights burn from the start', async () => {
  const t = await townFor(KIT);
  const s = t.town.stats.places;
  t.done();
  ok(s.props >= 8, `${s.props} props`);

  eq(s.lights, 4, 'lights');
  const p = await townFor(KIT, { small: true });
  const phone = p.town.stats.places.props;
  p.done();
  ok(phone > 0 && phone < s.props, `phones get fewer props: ${phone}`);
});

test('places: the lab’s hall is dim with red in it, and the tube only flickers when things move', async () => {
  const t = await townFor(KIT);
  try {
    const lab = site('lab');
    const d = view(t, lab, [0, 1.5], { pitch: -0.1 });
    let L = 0;
    for (let i = 0; i < d.length; i += 4) L += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    L /= PW * PH;
    ok(L > 0.05 && L < 0.42, `dim inside: mean ${L.toFixed(3)}`);
    ok(count(d, COLOURS.red) >= 150, `${count(d, COLOURS.red)} red pixels inside`);
    const a = view(t, lab, [0, 1.5], { ms: 0, still: true });
    const b = view(t, lab, [0, 1.5], { ms: 1730, still: true });
    ok(a.every((v, i) => v === b[i]), 'still frames match');
    const mean = (d) => {
      let s = 0;
      for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
      return s / (d.length * 0.75 * 255);
    };
    const seen = [];
    for (let ms = 0; ms < 4000; ms += 40) seen.push(mean(view(t, lab, [0, 1.5], { ms, still: false })));
    ok(Math.max(...seen) - Math.min(...seen) > 0.01, `the tube flickers when things move: ${(Math.max(...seen) - Math.min(...seen)).toFixed(3)}`);
  } finally {
    t.done();
  }
});

test('places: across a valley each place is drawn as one piece, its lamps and its snow', async () => {
  const land = await loadLand('/Assets/World/land/');
  const t = await townFor(KIT, { land });
  try {
    const s = SITES.find((q) => q.id === 'row');
    const drawn = (d) => {
      t.town.render({ pos: [s.x + s.r + d, land.height(s.x, s.z) + 60, s.z], yaw: Math.PI / 2, pitch: 0, t: 0, still: true, weather: grey });
      return t.town.stats.places.pieces.row;
    };
    const [near, far] = [drawn(60), drawn(170)];
    ok(near > 12 && near < 34 && far <= near, `${near} pieces near, ${far} far`);
  } finally {
    t.done();
  }
});

test('places: a frame stays within its draw budget, and far places leave their props undrawn', async () => {
  const land = await loadLand('/Assets/World/land/');
  const t = await townFor(KIT, { land });
  try {
    // every pass of a frame counts, not only the last
    const { info } = t.renderer;
    info.autoReset = false;
    const over = [];
    for (const [x, z] of [[0, 0], [0, -470], [-70, 178], [150, -290], [230, 60], [-200, 60]])
      for (let q = -1; q < 8; q++) {
        const o = { pos: [x, land.height(x, z) + WALK.eye, z], yaw: (q * Math.PI) / 4, pitch: -0.04, t: 0, still: true, weather: grey };
        info.reset();
        t.town.render(o);
        const { calls, triangles } = info.render;
        if (q < 0) continue;
        if (calls > 360 || triangles > 1_350_000) over.push(`${x},${z} at ${q * 45}: ${calls} calls, ${(triangles / 1000).toFixed(0)}k`);
      }
    info.autoReset = true;
    eq(over.join(' | '), '');
    t.town.render({ pos: [-70, WALK.eye, 290], yaw: Math.PI, pitch: 0, t: 0, still: true, weather: grey });
    eq(t.town.stats.places.drawn.includes('gate'), false, 'the gate props are not drawn from the far camp');

  } finally {
    t.done();
  }
});

test('places: a hill hides what is wholly behind it, never a tower that looks over or a place nearby', () => {
  const hill = (x, z) => 20 * Math.exp(-(((z + 100) / 25) ** 2));
  const eye = [0, 1.7, 0];
  ok(behind(hill, eye, { x: 0, z: -300, r: 15, top: 9 }), 'a hut behind the hill');
  ok(!behind(hill, eye, { x: 0, z: -300, r: 15, top: 70 }), 'a tower looks over');
  ok(!behind(() => 0, eye, { x: 0, z: -300, r: 15, top: 9 }), 'nothing between');
  ok(!behind(hill, eye, { x: 0, z: -130, r: 40, top: 9 }), 'near enough to walk into');
  const gap = (x, z) => hill(x, z) * (Math.abs(x - 12) < 9 ? 0 : 1);
  ok(!behind(gap, eye, { x: 30, z: -300, r: 25, top: 9 }), 'seen through a gap');
});

test('places: what is tall only in its middle hides behind a hill its edges could look over', async () => {
  // a mast on a wide low yard, and a ridge that covers the mast but dips to one side
  const ridge = (x, z) => (Math.abs(z + 150) < 20 ? (Math.abs(x) < 14 ? 60 : 12) : 0);
  const eye = [0, 1.7, 0];
  const yard = { x: 0, z: -300, r: 40, top: 60 };
  ok(!behind(ridge, eye, yard), 'as one block it shows');
  const parts = [{ kind: 'iron', layer: 'main', position: Float32Array.of(-1, 0, 0, 1, 0, 0, 0, 60, 0, -38, 0, 0, 38, 0, 0, 0, 2, 9), index: Uint16Array.of(0, 1, 2, 3, 4, 5) }];
  const at = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -300, 1];
  const cut = (await import('../../src/world/behind.js')).heaps(parts, at, { x: 0, z: -300, r: 38 });
  ok(cut[0].top === 60 && cut.every((c) => behind(ridge, eye, c)), cut.map((c) => `${c.x.toFixed(0)} ${c.top.toFixed(0)}`).join(' | '));
});

test('places: on the real land a place behind a hill is not drawn, and is again once in sight', async () => {
  const land = await loadLand('/Assets/World/land/');
  const t = await townFor(null, { land });
  try {
    const from = (x, z, weather = grey) => {
      t.town.render({ pos: [x, land.height(x, z) + WALK.eye, z], yaw: 0, pitch: 0, t: 0, still: true, weather });
      return t.town.stats.places.hid;
    };
    const camp = from(-70, 150);
    ok(['gate', 'lab', 'chapel', 'crash', 'spire'].every((id) => camp.includes(id)), `hidden from the camp: ${camp}`);
    const landing = from(0, 0);
    ok(!landing.includes('lab') && landing.includes('chapel'), `hidden from the landing: ${landing}`);
    ok(!from(60, -290).includes('chapel'), 'the chapel in sight again');
    // the monolith and its towers go too, however tall, and come back over the hills or out of the fog
    const tall = (ids) => ['spire', 'towers'].map((id) => (ids.includes(id) ? '-' : id)).join();
    eq([from(230, 60), from(-95, -80), from(-200, 60)].map(tall).join(' '), '-,- -,- -,-', 'behind the peaks');
    eq([landing, from(0, -470), from(-126, -640)].map(tall).join(' '), '-,- spire,towers spire,towers', 'in sight');
    const thick = from(0, 0, { ...grey, fog: 0.8 });
    eq(tall(thick), '-,-', 'lost in thick fog');
    ok(!from(0, -470, { ...grey, fog: 0.8 }).includes('towers'), 'near enough to show through it');
  } finally {
    t.done();
  }
});

test('places: under the lab roof and in its glass room no snow falls or blows, while it does at the door', async () => {
  const t = await townFor(null);
  try {
    const storm = { ...grey, snow: 1, wind: 9, gust: 1 };
    view(t, site('lab'), [0, 0], { weather: storm, still: false, ms: 0 });
    eq(`${t.town.stats.snow},${t.town.stats.near},${t.town.stats.blow}`, '0,0,0', 'indoors');
    view(t, site('lab'), [0, 9], { weather: storm, still: false, ms: 8 });
    eq(`${t.town.stats.snow},${t.town.stats.blow}`, '0,0', 'glass room');
    view(t, site('lab'), [0, 11.5], { weather: storm, still: false, ms: 16 });
    ok(t.town.stats.snow > 0 && t.town.stats.blow > 0, `outdoors: ${t.town.stats.snow} ${t.town.stats.blow}`);
  } finally {
    t.done();
  }
});

test('places: log houses under snow', async () => {
  const t = await townFor(null);
  const p = t.town.stats.places.parts;
  t.done();
  ok(p.log >= 400, `${p.log} logs`);

  ok(p.snow >= 60, `${p.snow} snow caps`);
  eq(Object.values(PROPS).flat().some(([m]) => m === 'large_castle_door'), false, 'castle door');
});

test('places: no glass pass', async () => {
  const t = await townFor(KIT);
  const set = t.renderer.setRenderTarget.bind(t.renderer);
  let off = 0;
  // the lamps' small map is not one
  t.renderer.setRenderTarget = (rt, ...a) => (rt?.width > 256 && off++, set(rt, ...a));
  view(t, site('lab'), [0, 25]);
  t.done();
  eq(off, 0, 'offscreen passes');
});

test('places: no first-draw stutter', async () => {
  const t = await townFor(KIT);
  const n = t.renderer.info.programs.length;
  view(t, site('lab'), [0, 25]);
  const m = t.renderer.info.programs.length;
  t.done();
  eq(m - n, 0, 'programs compiled at first draw');
});

test('places: every shader fits the graphics card', async () => {
  const land = await loadLand('/Assets/World/land/');
  const t = await townFor(null, { land });
  const s = site('lab');
  const [x, z] = toWorld(s, 0, -26);
  for (const snow of [0, 1]) t.town.render({ pos: [x, land.height(x, z) + 1.1, z], yaw: s.yaw + Math.PI, pitch: 0, t: 1000 + snow, still: true, weather: { ...grey, snow } });
  const gl = t.renderer.getContext();
  const all = [...t.renderer.info.programs];
  const bad = all.filter((p) => !gl.getProgramParameter(p.program, gl.LINK_STATUS)).map((p) => `${p.name}: ${gl.getProgramInfoLog(p.program)}`);
  t.done();
  ok(all.length > 20, `${all.length} shaders`);
  eq(bad.join(' | ').slice(0, 300), '', 'left undrawn');
});

test('places: no clutter lies about outside, and no old lanterns hang', () => {
  const loose = /barrel|crate|tyre|propane|generator|street_lamp|industrial_lamp/;
  const bad = Object.entries(PROPS).flatMap(([id, all]) => all.filter(([m]) => loose.test(m) && !(id === 'hall' && /barrel|generator/.test(m))).map(([m]) => `${id} ${m}`));
  ok(!bad.length, bad.join());
});

test('places: the landed pod stands on a thawed ring; you can walk in at its hatch and nowhere else', async () => {
  const { createWalker } = await import('../../src/world/walk.js');
  const { createTown } = await import('../../src/world/town.js');
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas });
  renderer.setSize(200, 120, false);
  const land = await loadLand('/Assets/World/land/');
  const town = createTown(THREE, renderer, { land });
  town.pod({ x: 4, z: 9, yaw: 0, fall: 0, hatch: 1, burn: 0 });
  ok(town.thaw(4, 9) > 0.5, 'thawed');
  const go = (x, z, yaw) => {
    const w = createWalker({ land, trunks: town.trunks, deck: town.deck, x, z, yaw });
    for (let i = 0; i < 300; i++) w.step(0.016, { fwd: 1 });
    return w.pose.pos;
  };
  const into = go(4, 4.5, Math.PI);
  ok(Math.hypot(into[0] - 4, into[2] - 9) < 1.4 && into[1] > land.height(4, 9) + 0.95, `in at the hatch: ${into.map((v) => v.toFixed(2))}`);
  const back = go(4, 13.5, 0);
  ok(back[2] > 10.9 || Math.abs(back[0] - 4) > 1.5, `not through its back: ${back.map((v) => v.toFixed(2))}`);
  ok(town.console && Math.hypot(town.console.x - 4, town.console.z - 9) < 1.6, 'a terminal inside');
  town.render({ pos: [4, land.height(4, 5) + 1.1, 5], yaw: Math.PI, pitch: 0 });
  eq(town.stats.places.pod, true);
  town.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
});

test('places: Highfrost lies wrecked by weather: a fence round it, torn canopies and old canoes', async () => {
  const { things, makeThing } = await import('../../src/world/make.js');
  const made = makeThing(THREE, things(await loadLand('/Assets/World/land/')).find((q) => q.it.id === 'camp'));

  const cloth = made.parts.find((p) => p.kind === 'cloth');
  ok(cloth.index.length / 3 > 4000, 'canvas and canoes');
  // all round but for the gate and the runs that are down
  const camp = site('camp');
  const out = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 2 * Math.PI;
    const [x, z] = walk(camp, [36 * Math.sin(a), 36 * Math.cos(a)], [-Math.sin(a), -Math.cos(a)], 7);
    if (Math.hypot(x, z) > 27.5) out.push(i);
  }
  ok(out.length >= 15 && out.length < 24, `${out.length} of 24 ways in are fenced`);
  const [x, z] = walk(camp, [-12.2, 34], [0.35, -0.94], 12);
  ok(Math.hypot(x, z) < 26, `in at the gate: ${x.toFixed(1)}, ${z.toFixed(1)}`);
});

const spireMade = async () => {
  const { things, makeThing } = await import('../../src/world/make.js');
  const made = makeThing(THREE, things(await loadLand('/Assets/World/land/')).find((q) => q.it.id === 'spire'));
  const points = (kind) => made.parts.filter((p) => p.kind === kind).flatMap((p) => Array.from({ length: p.position.length / 3 }, (_, i) => [...p.position.slice(i * 3, i * 3 + 3), ...p.normal.slice(i * 3, i * 3 + 3)]));
  return { made, points };
};

test('places: the monolith is over four times its old size, high over the town round it', async () => {
  const { points } = await spireMade();
  const near = points('obsidian').concat(points('char')).filter((p) => Math.hypot(p[0], p[2]) < 24);
  const top = near.reduce((m, p) => Math.max(m, p[1]), 0);
  ok(top > 4 * 44, `${top.toFixed(0)} m tall`);
  const foot = near.filter((p) => p[1] > 2 && p[1] < 14).map((p) => Math.hypot(p[0], p[2])).sort((a, b) => b - a);
  ok(foot[Math.floor(foot.length * 0.1)] > 11, `${foot[Math.floor(foot.length * 0.1)].toFixed(1)} m from its middle to its side`);
  ok(TOWERS.length + OUTER.length >= 20 && TOWERS.every((t) => t[4] < 0.8 * top), 'the town round it stands lower');
  // round every side of it but the way in
  for (let a = 0; a < 6; a++) {
    const way = (a / 6) * 2 * Math.PI;
    ok(TOWERS.some(([x, z]) => Math.cos(Math.atan2(x, z) - way) > (a ? 0.8 : 0.4) && Math.hypot(x, z) < 125), `a tower toward ${a * 60} degrees`);
  }
});

test('places: it is a rough heap of machines and robots, gold and red links running up it at random', async () => {
  const { made, points } = await spireMade();
  const [gold, red] = [points('glow:circuit'), points('glow:vein')];
  ok(gold.length > 4000 && red.length > 2000, `${gold.length} points of gold, ${red.length} of red`);
  for (const q of [gold, red]) ok(Math.max(...q.slice(0, 60000).map((p) => p[1])) > 120, 'far up it');
  // no two links keep step: heights where they turn are spread evenly
  const steps = new Set(gold.map((p) => ((p[1] % 1) + 1) % 1).map((v) => Math.floor(v * 20)));
  eq(steps.size, 20, 'turning at every height');
  const bodies = made.marks.filter((m) => m.name === 'body');
  ok(bodies.length > 70 && bodies.some((m) => m.size > 5), `${bodies.length} robots, the largest ${Math.max(...bodies.map((m) => m.size)).toFixed(1)} times life`);
  ok(bodies.filter((m) => m.at[13] < 9).length > 40, 'most of them heaped at its foot');
  const bank = points('scrap').filter((p) => Math.hypot(p[0], p[2]) > 13 && Math.hypot(p[0], p[2]) < 18 && p[1] < 4);
  ok(bank.filter((p) => p[4] > 0.3).length > 0.6 * bank.length, 'on a bank of scrap that faces up');
  const black = points('obsidian').filter((p) => Math.hypot(p[0], p[2]) < 20);
  ok(new Set(black.map((p) => p.slice(3).map((v) => v.toFixed(1)).join())).size > 300, 'faces every way');
  const mid = Array.from({ length: 8 }, (_, i) => black.filter((p) => p[1] > 10 + i * 20 && p[1] < 30 + i * 20)).map((q) => q.reduce((m, p) => m + p[0] / q.length, 0));
  ok(Math.max(...mid) - Math.min(...mid) > 1.5, `it wanders ${mid.map((v) => v.toFixed(1))}`);
  const ooze = points('glow:ooze').map((p) => p[1]);
  ok(Math.max(...ooze) > 25 && Math.min(...ooze) < 0.3, 'ooze from high up down to the ground');
  ok(made.marks.filter((m) => m.beat && m.colour === 'vein').length >= 4, 'red light beats with it');
});

test('places: the sign lies round its foot, a hexagon with three arrows', async () => {
  const { points } = await spireMade();
  const ground = points('glow:circuit').filter((p) => p[1] < 0.4 && p[4] > 0.9);
  const R = MONOLITH.sign;
  const off = (p) => Math.min(...[0, 1, 2].map((k) => Math.abs(Math.atan2(Math.sin(Math.atan2(p[0], p[2]) - (k * 2 * Math.PI) / 3), Math.cos(Math.atan2(p[0], p[2]) - (k * 2 * Math.PI) / 3)))));
  const far = ground.filter((p) => Math.hypot(p[0], p[2]) > 0.62 * R);
  ok(far.length > 20 && far.every((p) => off(p) < 0.24), 'only three arrows reach out');
  for (const k of [0, 1, 2]) ok(far.some((p) => Math.hypot(p[0] - R * Math.sin((k * 2 * Math.PI) / 3), p[2] - R * Math.cos((k * 2 * Math.PI) / 3)) < 1.2), `arrow ${k} has its tip`);
  ok(ground.some((p) => Math.hypot(p[0], p[2]) > 0.24 * R && Math.hypot(p[0], p[2]) < 0.29 * R && off(p) > 0.95), 'a hexagon, a corner to each arrow');
});

test('places: the lake house stands high on a steep bank; you walk in at its door and across to the torn corner', async () => {
  const { deckAt } = await import('../../src/world/sites.js');
  const land = await loadLand('/Assets/World/land/');
  const s = site('tarn');
  const high = land.height(s.x, s.z) - land.lake.h;
  const foot = toWorld(s, 0, 17);
  ok(high > 8 && high < 14, `${high.toFixed(1)} m over the ice`);
  ok(land.height(...foot) - land.lake.h < 1.5, `the bank falls to ${(land.height(...foot) - land.lake.h).toFixed(1)} m within 17 m`);
  const [x, z] = toWorld(s, 9, 1.6);
  const [wx, wz] = [-Math.cos(s.yaw), Math.sin(s.yaw)];
  const w = createWalker({ land, plan: { solids: siteSolids() }, deck: (a, b) => deckAt(a, b, land.height), x, z, yaw: Math.atan2(-wx, -wz) });
  let p = w.pose;
  let floor = 0;
  for (let i = 0; i < 60 * 11 && toLocal(s, p.pos[0], p.pos[2])[0] > -3.9; i++) {
    p = w.step(1 / 60, { fwd: 1 });
    if (toLocal(s, p.pos[0], p.pos[2])[0] < 4) floor = Math.max(floor, p.pos[1] - WALK.eye - land.height(p.pos[0], p.pos[2]));
  }
  const [ex, ez] = toLocal(s, p.pos[0], p.pos[2]);
  ok(ex < -3.8 && Math.abs(ez - 1.6) < 1.6, `walked to ${ex.toFixed(1)}, ${ez.toFixed(1)}`);
  ok(floor > 0.08 && floor < 0.3, `on its boards, ${floor.toFixed(2)} m up`);
});

test('places: inside the lake house you see out at the torn corner only', async () => {
  const THREE = await import('three');
  const { things, makeThing } = await import('../../src/world/make.js');
  const made = makeThing(THREE, things(null).find((q) => q.it.id === 'tarn'));
  const meshes = made.parts.filter((p) => p.layer === 'main' && p.kind !== 'blanket').map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
    g.setIndex(new THREE.BufferAttribute(p.index, 1));
    return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  });
  const eye = new THREE.Vector3(0.4, 1.6, 1.9).applyAxisAngle(new THREE.Vector3(0, 1, 0), site('tarn').yaw).add(new THREE.Vector3(site('tarn').x, 0, site('tarn').z));
  const home = new THREE.Matrix4().copy(new THREE.Matrix4().makeRotationY(site('tarn').yaw).setPosition(site('tarn').x, 0, site('tarn').z)).invert();
  eye.applyMatrix4(home);
  // of rays fanned level round the room, which get out
  const out = [];
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const hit = new THREE.Raycaster(eye, new THREE.Vector3(Math.sin(a), 0.03, Math.cos(a)), 0, 16).intersectObjects(meshes);
    if (!hit.length) out.push(Math.round((a * 180) / Math.PI));
  }
  const corner = out.filter((a) => a > 270 && a < 345);
  ok(corner.length >= 6, `open toward the corner at ${corner}`);
  ok(out.length - corner.length <= 6, `and hardly elsewhere: ${out}`);
});

test('places: the lake house is a small place crammed with things', async () => {
  const { things, makeThing } = await import('../../src/world/make.js');
  const { HOUSE } = await import('../../src/world/lakehouse.js');
  const THREE = await import('three');
  ok(2 * HOUSE.X < 11 && HOUSE.Z1 - HOUSE.Z0 < 9.5, `${2 * HOUSE.X} by ${HOUSE.Z1 - HOUSE.Z0} m`);
  const made = makeThing(THREE, things(null).find((q) => q.it.id === 'tarn'));
  // how much of the floor has something on it between ankle and head height
  const cell = 0.25;
  const full = new Set();
  for (const p of made.parts.filter((q) => q.kind !== 'blanket')) for (let i = 0; i < p.position.length; i += 3) {
    const [x, y, z] = [p.position[i], p.position[i + 1], p.position[i + 2]];
    if (y > 0.16 && y < 1.7 && Math.abs(x) < HOUSE.X - 0.3 && z > HOUSE.Z0 + 0.3 && z < HOUSE.Z1 - 0.3) full.add(`${Math.floor(x / cell)},${Math.floor(z / cell)}`);
  }
  const share = (full.size * cell * cell) / ((2 * HOUSE.X - 0.6) * (HOUSE.Z1 - HOUSE.Z0 - 0.6));
  ok(share > 0.3, `${(100 * share).toFixed(0)}% of it`);
});
