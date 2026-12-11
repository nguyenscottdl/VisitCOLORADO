// Hub computer link: zooms into its screen, then opens Terminal.html

export function initTermDoor(link, { reduced, go = (h) => location.assign(h), ms = 450 }) {
  if (!link) return { destroy() {} };
  let zoom = null;
  let timer = 0;

  function clear() {
    clearTimeout(timer);
    zoom?.remove();
    zoom = null;
  }

  function onClick(e) {
    if (reduced || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (zoom) return; // zoom already running
    const href = link.getAttribute('href');
    // zoom starts from the art's screen rows
    const rects = [...link.querySelectorAll('.vc-term__glass')].map((g) => g.getBoundingClientRect());
    if (!rects.length) rects.push(link.getBoundingClientRect());
    const left = Math.min(...rects.map((q) => q.left));
    const top = Math.min(...rects.map((q) => q.top));
    const r = { left, top, width: Math.max(...rects.map((q) => q.right)) - left, height: Math.max(...rects.map((q) => q.bottom)) - top };
    zoom = document.createElement('div');
    zoom.className = 'vc-term-zoom';
    zoom.setAttribute('aria-hidden', 'true');
    zoom.style.cssText = `--x:${r.left}px;--y:${r.top}px;--w:${r.width}px;--h:${r.height}px;--ms:${ms}ms`;
    document.body.append(zoom);
    zoom.getBoundingClientRect(); // flush styles so the transition runs
    zoom.classList.add('is-on');
    timer = setTimeout(() => go(href), ms);
  }

  // clear the zoom when restored from bfcache
  const onShow = (e) => {
    if (e.persisted) clear();
  };

  link.addEventListener('click', onClick);
  window.addEventListener('pageshow', onShow);
  return {
    destroy() {
      clear();
      link.removeEventListener('click', onClick);
      window.removeEventListener('pageshow', onShow);
    },
  };
}
