import { test, ok, eq } from './run.js';
import { initTermDoor } from '../../src/hub/term.js';

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const hub = async () => new DOMParser().parseFromString(await (await fetch('/index.html', { cache: 'no-store' })).text(), 'text/html');

function rig(opts) {
  const a = document.createElement('a');
  a.href = 'Terminal.html';
  a.className = 'vc-term__pc';
  a.innerHTML = '<pre class="vc-term__art" aria-hidden="true"> .--. \n |<span class="vc-term__glass">&gt;_</span>| \n \'--\' </pre>';
  document.body.append(a);
  const went = [];
  const door = initTermDoor(a, { go: (u) => went.push(u), ...opts });
  // After the door has had its say
  let held = null;
  const guard = (e) => {
    held = e.defaultPrevented;
    e.preventDefault();
  };
  window.addEventListener('click', guard);
  const click = (init = {}) => {
    a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init }));
    return { defaultPrevented: held };
  };
  const done = () => {
    window.removeEventListener('click', guard);
    door.destroy();
    a.remove();
    document.querySelectorAll('.vc-term-zoom').forEach((z) => z.remove());
  };
  return { a, went, click, done };
}

test('entry: the computer is tucked under the doors, with no caption', async () => {
  const doc = await hub();
  const a = doc.getElementById('terminal');
  ok(a && a.matches('a.vc-term.vc-term__pc'), 'a.vc-term#terminal');
  eq(a.parentElement.id, 'doors', 'inside the doors section, taking none of its own space');
  ok(a.previousElementSibling.matches('.vc-doors__list'), 'after the five doors');
  ok(!doc.querySelector('section.vc-term, .vc-term__cap, #termTitle'), 'no section, caption or heading of its own');
  ok(!/fan-made/i.test(a.outerHTML), 'no "fan-made game" line');
  eq(a.getAttribute('href'), 'Terminal.html');
  eq(a.getAttribute('aria-label'), 'Admin terminal');
  const art = a.querySelector('pre.vc-term__art[aria-hidden="true"]');
  ok(art.querySelector('span.vc-term__glass'), 'the screen');
  const rows = art.textContent.replace(/^\n|\n$/g, '').split('\n');
  ok(rows.length >= 9, `${rows.length} lines`);
  ok(Math.max(...rows.map((r) => r.length)) <= 16, 'small');
  ok(!/apple/i.test(art.textContent), 'no logo');
});

test('entry: a plain click zooms, then goes', async () => {
  const r = rig({ reduced: false, ms: 30 });
  try {
    const e = r.click();
    ok(e.defaultPrevented, 'the page waits for the zoom');
    const z = document.querySelector('.vc-term-zoom');
    ok(z, 'the zoom');
    eq(z.getAttribute('aria-hidden'), 'true');
    r.click();
    await tick(80);
    eq(r.went.join(), 'Terminal.html', 'goes once');
  } finally {
    r.done();
  }
});

test('entry: reduced motion and modified clicks are left alone', () => {
  const still = rig({ reduced: true, ms: 30 });
  try {
    ok(!still.click().defaultPrevented, 'reduced motion: the link just opens');
    ok(!document.querySelector('.vc-term-zoom'), 'no zoom');
  } finally {
    still.done();
  }
  const r = rig({ reduced: false, ms: 30 });
  try {
    for (const k of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      ok(!r.click(k).defaultPrevented, JSON.stringify(k));
    }
    ok(!document.querySelector('.vc-term-zoom'), 'no zoom');
  } finally {
    r.done();
  }
});
