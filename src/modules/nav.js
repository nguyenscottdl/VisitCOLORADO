/* Nav: hides on scroll down, returns on scroll up; full-screen menu dialog. */

export function initNav({ sound } = {}) {
  const nav = document.getElementById('nav');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastY = window.scrollY;

  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle('is-scrolled', y > 40);
    if (y > lastY + 6 && y > 200) nav.classList.add('is-hidden');
    else if (y < lastY - 6 || y < 200) nav.classList.remove('is-hidden');
    lastY = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  nav.addEventListener('focusin', () => nav.classList.remove('is-hidden'));

  const menu = document.getElementById('menu');
  const openBtn = document.getElementById('menuOpen');
  const closeBtn = document.getElementById('menuClose');
  if (!menu || !openBtn) return;

  openBtn.setAttribute('aria-expanded', 'false');
  openBtn.addEventListener('click', () => {
    menu.showModal();
    openBtn.setAttribute('aria-expanded', 'true');
    sound?.woosh();
  });
  closeBtn?.addEventListener('click', () => menu.close());
  menu.addEventListener('close', () => openBtn.setAttribute('aria-expanded', 'false'));

  menu.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.querySelector(a.getAttribute('href'));
      menu.close();
      requestAnimationFrame(() => {
        target?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        target?.focus?.({ preventScroll: true });
      });
    });
  });
}
