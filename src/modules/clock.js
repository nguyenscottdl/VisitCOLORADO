/* Mountain Time clock + number counters. */

const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Denver',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export const denverTime = (d = new Date()) => fmt.format(d);

export function initClock() {
  const els = document.querySelectorAll('[data-clock]');
  const update = () => {
    const s = denverTime();
    els.forEach((el) => (el.textContent = s));
  };
  update();
  setInterval(update, 15000);
}

export function initCounters() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const els = document.querySelectorAll('[data-count]');
  if (reduced || !('IntersectionObserver' in window)) {
    els.forEach((el) => {
      el.dataset.counted = '1';
      el.textContent = Number(el.dataset.count).toLocaleString('en-US');
    });
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        run(e.target);
      }
    },
    { threshold: 0.4 },
  );
  els.forEach((el) => {
    el.textContent = '0';
    io.observe(el);
  });

  function run(el) {
    const start = performance.now();
    const dur = 1700;
    el.dataset.counted = '1';
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = p === 1 ? 1 : 1 - 2 ** (-10 * p);
      // read every frame: a unit switch mid-count retargets it (units.js)
      el.textContent = Math.round(Number(el.dataset.count) * eased).toLocaleString('en-US');
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
