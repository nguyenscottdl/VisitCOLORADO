import { test, ok, eq } from './run.js';
import { initPlaces } from '../../src/hub/places.js';
import { PLACES } from '../../src/hub/geo.js';

/* Loads the real hub page in an iframe of the given size and waits for the markers. */
async function hub(W, H) {
  const frame = Object.assign(document.createElement('iframe'), { width: W, height: H, src: `/?t=${Math.random()}` });
  frame.style.border = '0';
  document.body.append(frame);
  await new Promise((r) => (frame.onload = r));
  const doc = frame.contentDocument;
  for (let k = 0; k < 100; k++) {
    const el = doc.querySelector('.vc-place[data-id="springs"] .vc-place__name');
    if (el && el.getBoundingClientRect().width > 0 && doc.querySelector('.vc-places.is-placed')) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  return { frame, doc, win: frame.contentWindow };
}

const overlap = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);

test('labels of Pikes Peak and Colorado Springs do not overlap, and every label is on screen', async () => {
  for (const [W, H] of [[375, 812], [1280, 800]]) {
    const { frame, doc } = await hub(W, H);
    try {
      const q = (id) => doc.querySelector(`.vc-place[data-id="${id}"] .vc-place__name`).getBoundingClientRect();
      ok(!overlap(q('pikes'), q('springs')), `Pikes and Springs labels overlap @${W}`);
      for (const id of ['rocky', 'denver', 'springs', 'pikes', 'aspen', 'redrocks']) {
        const r = q(id);
        ok(r.left >= 0 && r.right <= W && r.top >= 0 && r.bottom <= H, `${id} label off screen @${W}: ${Math.round(r.left)}–${Math.round(r.right)}`);
      }
    } finally {
      frame.remove();
    }
  }
});

test('the Red Rocks label clears Denver, Pikes Peak and their dots', async () => {
  for (const [W, H] of [[375, 812], [1280, 800]]) {
    const { frame, doc } = await hub(W, H);
    try {
      const name = (id) => doc.querySelector(`.vc-place[data-id="${id}"] .vc-place__name`).getBoundingClientRect();
      const dot = (id) => doc.querySelector(`.vc-place[data-id="${id}"] .vc-place__dot`).getBoundingClientRect();
      const rr = name('redrocks');
      for (const id of ['denver', 'pikes', 'rocky']) {
        ok(!overlap(rr, name(id)), `Red Rocks and ${id} labels overlap @${W}`);
        ok(!overlap(rr, dot(id)), `Red Rocks label covers the ${id} dot @${W}`);
        ok(!overlap(name(id), dot('redrocks')), `${id} label covers the Red Rocks dot @${W}`);
      }
    } finally {
      frame.remove();
    }
  }
});

test('every marker is a link to its site, in tab order', async () => {
  const { frame, doc } = await hub(1280, 800);
  try {
    const links = [...doc.querySelectorAll('.vc-place')];
    eq(links.map((a) => a.getAttribute('href')).join(), 'RockyMountains.html,Denver.html,ColoradoSprings.html,PikesPeak.html,Aspen.html,RedRocks.html');
    ok(links.every((a) => a.tabIndex === 0), 'every marker is in the tab order');
  } finally {
    frame.remove();
  }
});

test('a marker sits on its place on the map', async () => {
  const { frame, doc, win } = await hub(1280, 800);
  try {
    const dot = doc.querySelector('.vc-place[data-id="denver"] .vc-place__dot').getBoundingClientRect();
    const { makeView } = await import('../../src/hub/geo.js');
    const hero = doc.getElementById('top').getBoundingClientRect();
    const v = makeView(Math.round(hero.width), Math.round(hero.height));
    const cx = dot.left + dot.width / 2 - hero.left, cy = dot.top + dot.height / 2 - hero.top;
    ok(Math.abs(cx - v.x(-104.99)) < 2 && Math.abs(cy - v.y(39.739)) < 2, `dot at ${cx.toFixed(1)},${cy.toFixed(1)} vs ${v.x(-104.99).toFixed(1)},${v.y(39.739).toFixed(1)}`);
  } finally {
    frame.remove();
  }
});

test('pageshow clears a finished zoom', async () => {
  const { frame, doc, win } = await hub(1280, 800);
  try {
    const hero = doc.getElementById('top');
    hero.classList.add('is-zooming');
    win.dispatchEvent(new win.PageTransitionEvent('pageshow', { persisted: true }));
    ok(!hero.classList.contains('is-zooming'));
  } finally {
    frame.remove();
  }
});

test('clicking a marker zooms first, then navigates', async () => {
  const { frame, doc, win } = await hub(1280, 800);
  try {
    const a = doc.querySelector('.vc-place[data-id="aspen"]');
    const t0 = performance.now();
    const loaded = new Promise((r) => frame.addEventListener('load', () => r(performance.now() - t0), { once: true }));
    a.click();
    ok(doc.getElementById('top').classList.contains('is-zooming'), 'zooming');
    const ms = await Promise.race([loaded, new Promise((r) => setTimeout(() => r(-1), 4000))]);
    ok(ms > 700, `navigated after the zoom (${Math.round(ms)} ms)`);
    ok(frame.contentWindow.location.pathname.endsWith('/Aspen.html'), frame.contentWindow.location.pathname);
  } finally {
    frame.remove();
  }
});

test('perch points sit on top of each name label, flipped labels included', async () => {
  for (const [W, H] of [[1280, 800], [375, 812]]) {
    const { frame, doc } = await hub(W, H);
    try {
      const hero = doc.getElementById('top');
      const layer = doc.createElement('div');
      layer.className = 'vc-places is-placed';
      hero.append(layer);
      const hr = hero.getBoundingClientRect();
      // Known spots as fractions of the hero; Denver sits 20 px from the right edge.
      const spots = { rocky: [0.3, 0.2], denver: [hr.width - 20, 0.4 * hr.height], springs: [0.6, 0.62], pikes: [0.45, 0.75], aspen: [0.15, 0.5], redrocks: [0.4, 0.45] };
      const toPx = (lat, lon) => {
        const p = PLACES.find((q) => q.lat === lat && q.lon === lon);
        const [x, y] = spots[p.id];
        return [x <= 1 ? x * hr.width : x, y <= 1 ? y * hr.height : y];
      };
      const places = initPlaces(layer, { view: {}, W: hr.width, H: hr.height, toPx });
      places.layout();
      const perches = places.perches();
      eq(perches.map((q) => q.id).join(), PLACES.map((p) => p.id).join(), `ids @${W}`);
      for (const q of perches) {
        const r = layer.querySelector(`.vc-place[data-id="${q.id}"] .vc-place__name`).getBoundingClientRect();
        const cx = r.left - hr.left + r.width / 2, top = r.top - hr.top;
        ok(Math.abs(q.x - cx) <= 1 && Math.abs(q.y - top) <= 1, `${q.id} @${W}: perch ${q.x.toFixed(1)},${q.y.toFixed(1)} vs label ${cx.toFixed(1)},${top.toFixed(1)}`);
      }
      const denver = layer.querySelector('.vc-place[data-id="denver"]');
      ok(denver.classList.contains('vc-place--l'), `Denver flipped left @${W}`);
      ok(perches.find((q) => q.id === 'denver').x < hr.width - 20, `Denver perch left of its dot @${W}`);
    } finally {
      frame.remove();
    }
  }
});
