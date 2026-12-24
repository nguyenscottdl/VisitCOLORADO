import { test, ok, eq } from './run.js';
import { loadLand } from '../../src/world/land.js';
import { SITES, SPIRE } from '../../src/world/sites.js';
import { createFieldMap, placeAt } from '../../src/terminal/fieldmap.js';

let landP = null;
const theLand = () => (landP ??= loadLand('/Assets/World/land/'));
const made = async () => {
  const map = createFieldMap(document);
  document.body.append(map.el);
  map.setLand(await theLand());
  return map;
};

test('map: shows every place, the lake and you', async () => {
  const map = await made();
  try {
    ok(map.el.hidden, 'shut at first');
    map.show(true);
    map.update({ pos: [0, 0, 20], yaw: 0 });
    const text = map.el.textContent.toLowerCase();
    for (const s of SITES) ok(text.includes(s.name.replace(/^the /, '').toLowerCase()), s.name);
    ok(/lake/i.test(text), 'the lake');
    // a drawn sheet: many tones, and the lake cooler than the paper
    const c = map.el.querySelector('canvas');
    const g = c.getContext('2d');
    const at = (x, z) => {
      const [px, py] = map.point(x, z);
      return [...g.getImageData(Math.round(px * c.width), Math.round(py * c.height), 1, 1).data];
    };
    const land = await theLand();
    const ice = at(land.lake.x + 12, land.lake.z + 9);
    ok(ice[2] > ice[0] + 15, `ice ${ice}`);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const tones = new Set();
    for (let i = 0; i < d.length; i += 400) tones.add((d[i] >> 3) * 1024 + (d[i + 1] >> 3) * 32 + (d[i + 2] >> 3));
    ok(tones.size > 60, `${tones.size} tones`);
  } finally {
    map.el.remove();
  }
});

test('map: the arrow follows you and turns with you', async () => {
  const map = await made();
  try {
    map.show(true);
    map.update({ pos: [0, 0, 0], yaw: 0 });
    const you = map.el.querySelector('.term-map__you');
    const a = [parseFloat(you.style.left), parseFloat(you.style.top)];
    map.update({ pos: [200, 0, -100], yaw: Math.PI / 2 });
    const b = [parseFloat(you.style.left), parseFloat(you.style.top)];
    ok(b[0] > a[0] + 5 && b[1] < a[1] - 5, `moved ${a} to ${b}`);
    ok(/rotate\(-90/.test(you.style.transform), you.style.transform);
  } finally {
    map.el.remove();
  }
});

test('map: a place is marked once you have been there', async () => {
  const map = await made();
  try {
    const chapel = SITES.find((s) => s.id === 'chapel');
    eq(placeAt(0, 0), null, 'the landing is no place');
    eq(placeAt(chapel.x, chapel.z)?.id, 'chapel');
    eq(placeAt(SPIRE.x, SPIRE.z)?.id, 'stacks', 'the monolith is in the Stacks');
    const mark = () => map.el.querySelector('[data-place="chapel"]').classList.contains('is-seen');
    ok(!mark(), 'unseen');
    eq(map.visit(chapel.x + 5, chapel.z)?.id, 'chapel', 'arriving names it');
    ok(mark(), 'seen');
    eq(map.visit(chapel.x + 6, chapel.z), null, 'named once per arrival');
    map.visit(0, 0);
    eq(map.visit(chapel.x, chapel.z)?.id, 'chapel', 'named again on coming back');
  } finally {
    map.el.remove();
  }
});

test('map: burning fires are marked where they stand', async () => {
  const map = await made();
  try {
    map.show(true);
    map.fires([{ x: 100, z: -200 }, { x: 0, z: 0 }]);
    const marks = [...map.el.querySelectorAll('.term-map__fire')];
    eq(marks.length, 2);
    eq(parseFloat(marks[0].style.left).toFixed(1), (map.point(100, -200)[0] * 100).toFixed(1));
    map.fires([]);
    eq(map.el.querySelectorAll('.term-map__fire').length, 0);
  } finally {
    map.el.remove();
  }
});
