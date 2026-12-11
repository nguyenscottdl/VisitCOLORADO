// Colorado Springs — the studio touches

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initStudio() {
  sparkles();
  ribbons();
  cutIn();
  if (!reduced) parallax();
}

/** Stars in the two side margins; none on narrow screens, where there are no margins. */
function sparkles() {
  const host = document.getElementById('sparkles');
  if (!host) return;

  const build = () => {
    host.textContent = '';
    const w = innerWidth;
    if (w < 760) return;
    const n = w > 1400 ? 14 : 10;
    // a fixed sequence, so a resize does not reshuffle them
    let s = 20261;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < n; i++) {
      const el = document.createElement('i');
      el.className = rnd() < 0.3 ? 'sp-spark sp-spark--alt' : 'sp-spark';
      const left = i % 2 === 0;
      const x = left ? 0.6 + rnd() * 4.6 : 94.8 - rnd() * 4.6;
      const y = 8 + (i / n) * 84 + rnd() * 6;
      el.style.cssText =
        `left:${x.toFixed(2)}vw;top:${y.toFixed(2)}vh;` +
        `--s:${(8 + rnd() * 14).toFixed(1)}px;--dur:${(2.8 + rnd() * 3).toFixed(2)}s;--delay:${(-rnd() * 5).toFixed(2)}s`;
      frag.append(el);
    }
    host.append(frag);
  };

  build();
  let t = 0;
  addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(build, 200);
  });
}

function ribbons() {
  const els = document.querySelectorAll('.sp-ribbon');
  if (!els.length) return;
  if (reduced || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-drawn'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-drawn');
        io.unobserve(e.target);
      }
    },
    { threshold: 0.35 },
  );
  els.forEach((el) => io.observe(el));
}

/** Restart the cut-in wipe whenever the picker writes a new episode title. */
function cutIn() {
  const box = document.getElementById('nowPlaying');
  const title = document.getElementById('npTitle');
  if (!box || !title || reduced) return;
  let last = title.textContent;
  new MutationObserver(() => {
    const now = title.textContent;
    if (!now || now === last) return;
    last = now;
    box.classList.remove('is-cut');
    void box.offsetWidth; // restart the animation
    box.classList.add('is-cut');
  }).observe(title, { childList: true, characterData: true, subtree: true });
}

/** The wordmark drifts a few pixels against the pointer, the badge a little more. */
function parallax() {
  const frame = document.querySelector('.sp-kv__frame');
  if (!frame || matchMedia('(pointer: coarse)').matches) return;
  let raf = 0;
  let tx = 0;
  let ty = 0;
  const apply = () => {
    raf = 0;
    frame.style.setProperty('--mx', `${(-tx * 16).toFixed(1)}px`);
    frame.style.setProperty('--my', `${(-ty * 8).toFixed(1)}px`);
  };
  const queue = () => {
    if (!raf) raf = requestAnimationFrame(apply);
  };
  frame.addEventListener('pointermove', (e) => {
    const r = frame.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width - 0.5;
    ty = (e.clientY - r.top) / r.height - 0.5;
    queue();
  });
  frame.addEventListener('pointerleave', () => {
    tx = 0;
    ty = 0;
    queue();
  });
}
