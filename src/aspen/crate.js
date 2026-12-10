/* A crate of vinyl, spine out.

   Records stand on their thin side in a horizontal scroller. Record-store
   dividers split the groups (cities, decades, feed batches) and double as
   jump points; near the middle of the row the spines spread apart (a
   fisheye gap) and tilt a little, so you see the edge of each sleeve.
   Pressing a record turns it 90° onto its face (CSS 3D); the album panel
   opens under the crate.

   Keyboard: one Tab stop per crate (roving tabindex). ←/→ move, Home/End jump
   to the ends, PageUp/PageDown jump between dividers, Enter/Space open,
   Esc closes. Endless crates load the next batch as you near the end. */

import { esc } from '../modules/util.js';
import { art, keyOf } from './catalog.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FLIP_MS = 620;

/* ---------- spine colour: the cover's average, with readable text ---------- */

const DARK = [22, 19, 15];
const LIGHT = [251, 247, 238];
const lin = (c) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = ([r, g, b]) => `rgb(${r} ${g} ${b})`;

/** Spine colour + text colour with at least 4.5:1 contrast. */
export function spineColours(rgb) {
  let c = rgb;
  const useDark = contrast(c, DARK) >= contrast(c, LIGHT);
  const ink = useDark ? DARK : LIGHT;
  for (let i = 0; i < 12 && contrast(c, ink) < 4.6; i++) c = mix(c, useDark ? [255, 255, 255] : [0, 0, 0], 0.12);
  return { bg: css(c), ink: css(ink), rgb: c };
}

const colourCache = new Map();
function sampleColour(url) {
  if (colourCache.has(url)) return colourCache.get(url);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 6;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, 6, 6);
        const d = g.getImageData(0, 0, 6, 6).data;
        // average, leaning toward the more saturated cells so spines aren't all mud
        let [r, gg, b, w] = [0, 0, 0, 0];
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]);
          const mn = Math.min(d[i], d[i + 1], d[i + 2]);
          const k = 1 + (mx - mn) / 64;
          r += d[i] * k;
          gg += d[i + 1] * k;
          b += d[i + 2] * k;
          w += k;
        }
        resolve([r / w, gg / w, b / w].map(Math.round));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
  colourCache.set(url, p);
  return p;
}

/* ---------- divider labels ---------- */

function shortOf(label) {
  // "Charts · US · 2" → "US·2"
  const nth = / · (\d+)$/.exec(label);
  if (nth) return `${shortOf(label.slice(0, nth.index))}·${nth[1]}`;
  const dec = /(\d{2})(\d{2})s$/.exec(label);
  if (dec) return `${/^more/i.test(label) ? '+' : '’'}${dec[2]}s`;
  const part = label.includes('·') ? label.split('·').pop().trim() : label;
  const words = part.split(/\s+/).filter((w) => w && !/^(&|and|the|of)$/i.test(w));
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();
}

/**
 * @param {HTMLElement} host
 * @param {{
 *   id: string, code: string, label: string,
 *   groups?: Array<{label: string, items: Array}>,
 *   feed?: () => Promise<{label: string, items: Array} | null>,
 *   onOpen: (album, ctx) => ({ destroy(): void } | void),
 *   announce?: (msg: string) => void,
 * }} o
 */
export function mountCrate(host, o) {
  const { id, code } = o;
  const announce = o.announce || (() => {});
  const albums = new Map(); // id → album
  const keys = new Set();
  let n = 0; // running catalogue number
  let open = null; // { id, li, handle }
  let active = null; // album id holding the Tab stop
  let loading = false;
  let done = !o.feed;
  let divN = 0;

  host.innerHTML = `
    <div class="crate-ui">
      <nav class="crate__jump" aria-label="${esc(o.label)}: jump to a section"></nav>
      <div class="crate__frame">
        <ul class="crate" aria-label="${esc(o.label)} records">
          <li class="crate__pad" aria-hidden="true"></li>
          ${o.feed ? '<li class="crate__more" data-sentinel><span class="mono"><span class="ew-spin" aria-hidden="true">|</span> digging…</span></li>' : ''}
          <li class="crate__pad" aria-hidden="true"></li>
        </ul>
      </div>
      <section class="crate__detail" id="${id}-detail" aria-label="Album" hidden></section>
    </div>`;
  const jump = host.querySelector('.crate__jump');
  const list = host.querySelector('.crate');
  const detail = host.querySelector('.crate__detail');
  const sentinel = list.querySelector('[data-sentinel]');
  const endPad = list.lastElementChild;
  const startPad = list.firstElementChild;

  const buttons = () => [...list.querySelectorAll('.lp__btn')];
  const liOf = (albumId) => list.querySelector(`.lp[data-id="${albumId}"]`);

  /* ---------- building ---------- */

  function dividerEl(label, count, dId) {
    const li = document.createElement('li');
    li.className = 'crate__divider';
    li.id = dId;
    li.dataset.label = label;
    li.innerHTML = `<span class="crate__tab mono" aria-hidden="true">${esc(shortOf(label))}</span><span class="crate__name">${esc(label)}</span><span class="crate__count mono">${count}</span>`;
    seen.observe(li); // dividers take part in the fisheye too, so nothing overlaps
    return li;
  }

  function jumpChip(label, dId, before = null) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pill pill--sm crate__chip';
    b.dataset.jump = dId;
    b.textContent = label;
    jump.insertBefore(b, before);
    return b;
  }

  function recordEl(a) {
    n += 1;
    const li = document.createElement('li');
    li.className = 'lp';
    li.dataset.id = a.id;
    const year = a.year ? `, ${a.year}` : '';
    li.innerHTML = `
      <button class="lp__btn" type="button" tabindex="-1" aria-expanded="false" aria-controls="${id}-detail"
        aria-label="${esc(a.artist)}: ${esc(a.title)}${year}" data-cursor="Flip">
        <span class="lp__body">
          <span class="lp__spine" aria-hidden="true">
            <span class="lp__code mono">≡ ${code}·${String(n).padStart(3, '0')}</span>
            <span class="lp__name"><b>${esc(a.artist)}</b> · ${esc(a.title)}</span>
            <span class="lp__eq"><i></i><i></i><i></i></span>
            <span class="lp__year mono">${a.year || '····'}</span>
          </span>
          <span class="lp__face" aria-hidden="true"></span>
        </span>
      </button>
      <span class="lp__disc" aria-hidden="true"></span>`;
    albums.set(String(a.id), a);
    keys.add(keyOf(a));
    colourObs.observe(li);
    seen.observe(li);
    return li;
  }

  /** Append a group (divider + records) before the end of the crate. */
  function addGroup(label, items, { at = 'end', dId = `${id}-d${divN++}` } = {}) {
    const fresh = items.filter((a) => a && a.id && !albums.has(String(a.id)) && !keys.has(keyOf(a)));
    if (!fresh.length) return 0;
    fresh.forEach((a) => {
      if (!a.group) a.group = label;
    });
    const frag = document.createDocumentFragment();
    frag.append(dividerEl(label, fresh.length, dId));
    fresh.forEach((a) => frag.append(recordEl(a)));
    const before = at === 'start' ? startPad.nextSibling : sentinel || endPad;
    list.insertBefore(frag, before);
    jumpChip(label, dId, at === 'start' ? jump.firstChild : null);
    if (active == null) setActive(fresh[0].id);
    queueFx();
    return fresh.length;
  }

  /** Put one record into a named group (created at the start if missing). */
  function addTo(groupId, label, a) {
    if (albums.has(String(a.id))) return false;
    let div = list.querySelector(`#${groupId}`);
    if (!div) {
      addGroup(label, [a], { at: 'start', dId: groupId });
      return true;
    }
    div.after(recordEl(a));
    countIn(div);
    if (active == null) setActive(a.id);
    queueFx();
    return true;
  }

  function countIn(div) {
    let c = 0;
    for (let el = div.nextElementSibling; el && el.classList.contains('lp'); el = el.nextElementSibling) c++;
    div.querySelector('.crate__count').textContent = c;
    return c;
  }

  function removeRecord(albumId) {
    const li = liOf(albumId);
    if (!li) return;
    if (open?.id === String(albumId)) close(false);
    const div = (() => {
      let el = li.previousElementSibling;
      while (el && !el.classList.contains('crate__divider')) el = el.previousElementSibling;
      return el;
    })();
    const next = li.nextElementSibling?.querySelector?.('.lp__btn') || li.previousElementSibling?.querySelector?.('.lp__btn');
    const a = albums.get(String(albumId));
    albums.delete(String(albumId));
    if (a) keys.delete(keyOf(a));
    colourObs.unobserve(li);
    seen.unobserve(li);
    li.remove();
    if (div && !countIn(div)) {
      jump.querySelector(`[data-jump="${div.id}"]`)?.remove();
      seen.unobserve(div);
      visible.delete(div);
      div.remove();
    }
    visible.delete(li);
    if (active === String(albumId)) setActive(next ? next.closest('.lp').dataset.id : buttons()[0]?.closest('.lp').dataset.id ?? null);
    queueFx();
  }

  /* ---------- lazy spine colours ---------- */

  const colourObs = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        colourObs.unobserve(e.target);
        const a = albums.get(e.target.dataset.id);
        if (!a?.art100) continue;
        sampleColour(art(a, 100)).then((rgb) => {
          if (!rgb) return;
          const c = spineColours(rgb);
          e.target.style.setProperty('--spine', c.bg);
          e.target.style.setProperty('--spine-ink', c.ink);
          a.rgb = c.rgb;
        });
      }
    },
    { root: list, rootMargin: '0px 600px' },
  );

  /* ---------- fisheye spacer + tilt ---------- */

  const visible = new Set();
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target));
    },
    { root: list, rootMargin: '0px 120px' },
  );
  let fxQueued = false;
  function queueFx() {
    if (fxQueued) return;
    fxQueued = true;
    requestAnimationFrame(applyFx);
  }
  function applyFx() {
    fxQueued = false;
    if (reduced()) return;
    const box = list.getBoundingClientRect();
    const mid = box.left + box.width / 2;
    const A = Math.min(22, box.width * 0.025);
    const w = Math.max(50, box.width * 0.07);
    for (const li of visible) {
      if (li.classList.contains('is-open')) {
        li.style.removeProperty('--fx');
        li.style.removeProperty('--tilt');
        continue;
      }
      const r = li.getBoundingClientRect();
      const d = r.left + r.width / 2 - mid;
      const fx = Math.sign(d) * A * (1 - Math.exp(-Math.abs(d) / w));
      const tilt = Math.max(-1, Math.min(1, d / (box.width * 0.6))) * -26;
      li.style.setProperty('--fx', `${fx.toFixed(1)}px`);
      li.style.setProperty('--tilt', `${tilt.toFixed(1)}deg`);
    }
  }
  list.addEventListener('scroll', () => {
    queueFx();
    nearEnd();
  }, { passive: true });
  const ro = new ResizeObserver(queueFx);
  ro.observe(list);

  /* ---------- open / close ---------- */

  function setActive(albumId) {
    active = albumId == null ? null : String(albumId);
    for (const b of buttons()) b.tabIndex = b.closest('.lp').dataset.id === active ? 0 : -1;
  }

  function centre(li, width) {
    const target = li.offsetLeft + width / 2 - list.clientWidth / 2;
    list.scrollTo({ left: Math.max(0, target), behavior: reduced() ? 'auto' : 'smooth' });
  }

  function openRecord(albumId) {
    const key = String(albumId);
    const li = liOf(key);
    const a = albums.get(key);
    if (!li || !a) return;
    if (open?.id === key) return;
    if (open) close(false);
    li.classList.add('is-open');
    li.style.removeProperty('--fx');
    li.style.removeProperty('--tilt');
    const btn = li.querySelector('.lp__btn');
    btn.setAttribute('aria-expanded', 'true');
    setActive(key);
    detail.hidden = false;
    const face = li.querySelector('.lp__face');
    // the face's used width is the open record's width (transforms don't change it)
    const W = parseFloat(getComputedStyle(face).width) || 300;
    centre(li, W);
    const handle = o.onOpen?.(a, { li, face, detail, btn, flipMs: reduced() ? 0 : FLIP_MS, close: () => close(true) }) || null;
    open = { id: key, li, handle };
    queueFx();
  }

  function close(focus = true) {
    if (!open) return;
    const { li, handle } = open;
    open = null;
    li.classList.remove('is-open');
    const btn = li.querySelector('.lp__btn');
    btn.setAttribute('aria-expanded', 'false');
    handle?.destroy?.();
    detail.hidden = true;
    detail.innerHTML = '';
    if (focus) btn.focus({ preventScroll: true });
    // the face empties once it has turned away
    setTimeout(() => {
      if (!li.classList.contains('is-open')) li.querySelector('.lp__face').innerHTML = '';
    }, reduced() ? 0 : FLIP_MS);
    queueFx();
  }

  list.addEventListener('click', (e) => {
    const retry = e.target.closest('[data-retry]');
    if (retry) {
      more();
      return;
    }
    const btn = e.target.closest('.lp__btn');
    if (!btn) return;
    const albumId = btn.closest('.lp').dataset.id;
    if (open?.id === albumId) close(true);
    else openRecord(albumId);
  });

  list.addEventListener('focusin', (e) => {
    const lp = e.target.closest('.lp');
    if (lp) setActive(lp.dataset.id);
  });

  jump.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-jump]');
    if (!chip) return;
    const div = list.querySelector(`#${chip.dataset.jump}`);
    if (!div) return;
    list.scrollTo({ left: Math.max(0, div.offsetLeft - 24), behavior: reduced() ? 'auto' : 'smooth' });
    const first = div.nextElementSibling?.querySelector?.('.lp__btn');
    if (first) {
      setActive(first.closest('.lp').dataset.id);
      first.focus({ preventScroll: true });
    }
  });

  list.addEventListener('keydown', (e) => {
    const btn = e.target.closest('.lp__btn');
    if (!btn) return;
    const all = buttons();
    const i = all.indexOf(btn);
    let to = null;
    if (e.key === 'ArrowRight') to = i + 1;
    else if (e.key === 'ArrowLeft') to = i - 1;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = all.length - 1;
    else if (e.key === 'PageDown' || e.key === 'PageUp') {
      const divs = [...list.querySelectorAll('.crate__divider')];
      const li = btn.closest('.lp');
      const pos = (d) => d.compareDocumentPosition(li) & Node.DOCUMENT_POSITION_FOLLOWING; // li after divider
      const cur = divs.filter(pos).pop();
      const k = divs.indexOf(cur) + (e.key === 'PageDown' ? 1 : -1);
      const div = divs[Math.max(0, Math.min(divs.length - 1, k))];
      const first = div?.nextElementSibling?.querySelector?.('.lp__btn');
      if (first) to = all.indexOf(first);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      close(true);
      return;
    }
    if (to == null) return;
    e.preventDefault();
    const target = all[Math.max(0, Math.min(all.length - 1, to))];
    if (!target) return;
    setActive(target.closest('.lp').dataset.id);
    target.focus({ preventScroll: true });
    target.closest('.lp').scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    if (all.length - all.indexOf(target) <= 5) more();
  });

  // Esc inside the album panel closes the record too
  detail.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open && !e.target.closest('input, textarea')) {
      e.preventDefault();
      close(true);
    }
  });

  /* ---------- endless loading ---------- */

  function nearEnd() {
    if (done || loading || !sentinel) return;
    const box = list.getBoundingClientRect();
    if (sentinel.getBoundingClientRect().left < box.right + 900) more();
  }

  async function more() {
    if (done || loading || !o.feed) return;
    loading = true;
    sentinel.innerHTML = '<span class="mono"><span class="ew-spin" aria-hidden="true">|</span> digging…</span>';
    try {
      const batch = await o.feed();
      if (!batch) {
        done = true;
        sentinel.classList.add('is-end');
        sentinel.innerHTML = '<span class="mono">That’s the whole crate. Search to add more.</span>';
        announce(`${o.label}: that's the whole crate.`);
      } else {
        const got = addGroup(batch.label, batch.items);
        if (got) announce(`${got} more records in ${o.label}: ${batch.label}.`);
      }
    } catch (err) {
      sentinel.innerHTML = `<span class="mono">${esc(err.message || 'The crate stuck.')}</span><button class="pill pill--sm" type="button" data-retry>Retry ↻</button>`;
      loading = false;
      return;
    }
    loading = false;
    requestAnimationFrame(nearEnd); // still in view? keep digging
  }

  if (sentinel) {
    new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && more(), { root: list, rootMargin: '0px 900px' }).observe(sentinel);
  }

  /* ---------- first fill ---------- */

  for (const g of o.groups || []) addGroup(g.label, g.items);
  setActive(buttons()[0]?.closest('.lp').dataset.id ?? null);
  queueFx();

  return {
    list,
    has: (k) => keys.has(k),
    albums: () => [...albums.values()],
    addGroup,
    addTo,
    remove: removeRecord,
    open: openRecord,
    close,
    get openId() {
      return open?.id ?? null;
    },
    /** Scroll to a record, give it the Tab stop and focus it. */
    reveal(albumId) {
      const li = liOf(albumId);
      if (!li) return false;
      setActive(albumId);
      li.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduced() ? 'auto' : 'smooth' });
      li.querySelector('.lp__btn').focus({ preventScroll: true });
      return true;
    },
    setPlaying(albumId) {
      list.querySelectorAll('.lp.is-playing').forEach((li) => li.classList.remove('is-playing'));
      if (albumId != null) liOf(albumId)?.classList.add('is-playing');
    },
    destroy() {
      close(false);
      colourObs.disconnect();
      seen.disconnect();
      ro.disconnect();
      host.innerHTML = '';
    },
  };
}
