/* Scroll reveals + ASCII text-scramble for headings. */

const GLYPHS = '/\\|_-=+*#<>^~:';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let io = null;

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** Wrap text so screen readers get the real text while the visible copy scrambles. */
function prepScramble(el) {
  if (el.dataset.scramblePrepped) return;
  el.dataset.scramblePrepped = '1';
  const text = el.textContent.trim();
  el.dataset.text = text;
  el.setAttribute('aria-label', text);
  el.innerHTML = `<span class="sr-only">${escapeHtml(text)}</span><span class="scr" aria-hidden="true">${escapeHtml(text)}</span>`;
}

export function scramble(el, duration = 900) {
  const span = el.querySelector('.scr');
  const text = el.dataset.text;
  if (!span || !text || reduced) return;
  const start = performance.now();
  const order = Array.from(text, () => Math.random() * 0.45);
  const step = (now) => {
    const p = Math.min(1, (now - start) / duration);
    let out = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const threshold = (i / text.length) * 0.55 + order[i];
      if (ch === ' ' || p >= threshold) out += ch;
      else out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
    }
    span.textContent = out;
    if (p < 1) requestAnimationFrame(step);
    else span.textContent = text;
  };
  requestAnimationFrame(step);
}

export function observe(el) {
  if (!io) return;
  io.observe(el);
}

export function initReveal() {
  document.querySelectorAll('[data-scramble]').forEach(prepScramble);

  if (!('IntersectionObserver' in window)) {
    document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-in'));
    return;
  }

  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target;
        io.unobserve(el);
        el.classList.add('is-in');
        if (el.hasAttribute('data-scramble')) scramble(el);
        el.querySelectorAll('[data-scramble]').forEach((s) => scramble(s));
        el.dispatchEvent(new CustomEvent('rm:reveal'));
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
  );

  document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));
  // scramble headings that are not inside a reveal wrapper
  document.querySelectorAll('[data-scramble]').forEach((el) => {
    if (!el.closest('[data-reveal]')) io.observe(el);
  });
}
