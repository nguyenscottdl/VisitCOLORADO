/* Ring + "+" cursor for fine pointers. Elements with data-cursor="Label"
   show a filled ring with that label; links and buttons enlarge the ring. */

export function initCursor() {
  const fine = matchMedia('(pointer: fine)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = document.getElementById('cursor');
  if (!fine || reduced || !el) return;

  const ring = el.querySelector('.cursor__ring');
  const dot = el.querySelector('.cursor__dot');
  const label = el.querySelector('.cursor__label');
  document.documentElement.classList.add('cursored');

  let x = -100;
  let y = -100;
  let rx = x;
  let ry = y;
  let moving = false;

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX;
      y = e.clientY;
      el.classList.remove('is-hidden');
      if (!moving) {
        moving = true;
        requestAnimationFrame(frame);
      }
    },
    { passive: true },
  );

  document.documentElement.addEventListener('pointerleave', () => el.classList.add('is-hidden'));

  function frame() {
    rx += (x - rx) * 0.2;
    ry += (y - ry) * 0.2;
    ring.style.transform = `translate(${rx}px, ${ry}px)`;
    label.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
    dot.style.transform = `translate(${x}px, ${y}px)`;
    if (Math.abs(x - rx) + Math.abs(y - ry) > 0.3) requestAnimationFrame(frame);
    else moving = false;
  }

  document.addEventListener('pointerover', (e) => {
    const labelled = e.target.closest?.('[data-cursor]');
    const link = e.target.closest?.('a, button, [role="button"], summary, label');
    if (labelled) {
      label.textContent = labelled.dataset.cursor;
      el.classList.add('has-label');
      el.classList.remove('is-link');
    } else {
      el.classList.remove('has-label');
      el.classList.toggle('is-link', !!link);
    }
  });
}
